import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/**
 * Behavioural tests for public/sw.js.
 *
 * The worker is a plain script, so it is executed here inside a small stand-in
 * for the service-worker environment. Four details of that stand-in matter:
 *
 * - opening a cache takes a real turn of the event loop, as it does in a
 *   browser, and the "page" reads each response body the moment it receives
 *   it. A worker that clones a response only after a cache has been opened
 *   therefore finds the body already in use and never stores it;
 * - a response refuses clone() and text() once its body has been read, the way
 *   the Fetch specification requires;
 * - the browser has an HTTP cache of its own, which holds what the page loaded
 *   before the worker existed and answers according to the request's mode;
 * - the worker's timers only move when a test says so.
 */

const source = readFileSync(resolve(process.cwd(), 'public', 'sw.js'), 'utf8');

const ORIGIN = 'https://museum.example';
const SCOPE = `${ORIGIN}/NovaMusicLab/`;
const SHELL = `${SCOPE}index.html`;
const SHELL_CACHE = 'nova-music-lab-v5-shell';
const ASSET_CACHE_PREFIX = 'nova-music-lab-v5-assets-';

const assetUrl = (name) => `${SCOPE}assets/${name}`;
const shellHtml = (...assets) => [
  '<!doctype html><html><head>',
  ...assets.map((name) => `<script type="module" src="./assets/${name}"></script>`),
  '</head><body><div id="root"></div></body></html>',
].join('');

const ASSETS_A = ['index-AAAAaaaa1111.js', 'index-AAAAaaaa2222.css'];
const ASSETS_B = ['index-BBBBbbbb1111.js', 'index-BBBBbbbb2222.css'];
const BUILD_A = shellHtml(...ASSETS_A);
const BUILD_B = shellHtml(...ASSETS_B);
const STARTUP_A = ASSETS_A.map(assetUrl);
const STARTUP_B = ASSETS_B.map(assetUrl);

const turn = () => new Promise((done) => { setImmediate(done); });

class FakeResponse {
  constructor(body, { status = 200, type = 'basic', redirected = false } = {}) {
    this.body = body;
    this.status = status;
    this.type = type;
    this.redirected = redirected;
    this.bodyUsed = false;
  }

  get ok() {
    return this.status >= 200 && this.status < 300;
  }

  clone() {
    if (this.bodyUsed) throw new TypeError('Response body is already used');
    return new FakeResponse(this.body, { status: this.status, type: this.type, redirected: this.redirected });
  }

  async text() {
    if (this.bodyUsed) throw new TypeError('Response body is already used');
    this.bodyUsed = true;
    return this.body;
  }
}

const keyOf = (request) => (typeof request === 'string' ? request : request.url);

function createWorker({ existingCaches = {}, holdClock = false } = {}) {
  const listeners = {};
  /** `requests` lists what really went to the network; `held` is the browser's HTTP cache. */
  const network = { online: true, routes: new Map(), requests: [], held: new Map() };
  const storage = { available: true, stores: new Map() };
  const clock = { held: holdClock, waiting: [] };
  let activity = 0;

  const step = () => {
    activity += 1;
    return turn();
  };

  const fetchFromNetwork = async (request, { cache = 'default' } = {}) => {
    const url = keyOf(request);
    await step();
    const held = network.held.get(url);
    if (cache === 'only-if-cached') {
      if (!held) throw new TypeError('Failed to fetch');
      return held.clone();
    }
    if (cache === 'force-cache' && held) return held.clone();
    network.requests.push(url);
    if (!network.online) throw new TypeError('Failed to fetch');
    const route = network.routes.get(url) ?? network.routes.get(url.split('?')[0]);
    return route ? route() : new FakeResponse('not found', { status: 404 });
  };

  class FakeCache {
    constructor() {
      this.entries = new Map();
    }

    async match(request) {
      await step();
      return this.entries.get(keyOf(request))?.clone();
    }

    async put(request, response) {
      await step();
      if (response.bodyUsed) throw new TypeError('Cannot cache a response whose body is already used');
      if (response.status === 206) throw new TypeError('Partial responses cannot be cached');
      // A rewritten entry moves to the end, as in the Cache specification.
      this.entries.delete(keyOf(request));
      this.entries.set(keyOf(request), response);
    }

    async add(url) {
      const response = await fetchFromNetwork(url);
      if (!response.ok) throw new TypeError('Request failed');
      await this.put(url, response);
    }

    async keys() {
      await step();
      return [...this.entries.keys()].map((url) => ({ url }));
    }

    async delete(request) {
      await step();
      return this.entries.delete(keyOf(request));
    }
  }

  for (const [name, entries] of Object.entries(existingCaches)) {
    const cache = new FakeCache();
    const pairs = Array.isArray(entries) ? entries.map((url) => [url, `stale ${url}`]) : Object.entries(entries);
    pairs.forEach(([url, body]) => cache.entries.set(url, new FakeResponse(body)));
    storage.stores.set(name, cache);
  }

  const caches = {
    async open(name) {
      await step();
      if (!storage.available) throw new DOMException('Storage is unavailable', 'SecurityError');
      if (!storage.stores.has(name)) storage.stores.set(name, new FakeCache());
      return storage.stores.get(name);
    },
    async keys() {
      await step();
      return [...storage.stores.keys()];
    },
    async delete(name) {
      await step();
      return storage.stores.delete(name);
    },
    async match(request) {
      await step();
      if (!storage.available) throw new DOMException('Storage is unavailable', 'SecurityError');
      for (const cache of storage.stores.values()) {
        const hit = cache.entries.get(keyOf(request));
        if (hit) return hit.clone();
      }
      return undefined;
    },
  };

  const self = {
    registration: { scope: SCOPE },
    location: { origin: ORIGIN },
    clients: { claimed: 0, claim: async () => { self.clients.claimed += 1; } },
    skipped: 0,
    skipWaiting: async () => { self.skipped += 1; },
    addEventListener: (type, listener) => { listeners[type] = listener; },
  };

  runInNewContext(source, {
    self,
    caches,
    fetch: fetchFromNetwork,
    URL,
    setTimeout: (callback, delay) => { clock.waiting.push({ callback, delay }); },
  });

  /** Runs the worker until it has nothing left to do; a held clock keeps its pauses pending. */
  const settle = async () => {
    for (let still = 0, seen = activity; still < 6;) {
      if (!clock.held && clock.waiting.length) {
        clock.waiting.shift().callback();
        still = 0;
      } else if (activity !== seen) {
        seen = activity;
        still = 0;
      } else {
        still += 1;
      }
      await turn();
    }
  };

  /** Ends the pause the worker is in, and lets it look again. */
  const passPause = async () => {
    const pause = clock.waiting.shift();
    pause?.callback();
    await settle();
    return pause?.delay;
  };

  const lifecycle = async (type) => {
    const pending = [];
    listeners[type]({ waitUntil: (work) => pending.push(work) });
    await Promise.all(pending);
    await settle();
  };

  /**
   * Dispatches a fetch event the way a page experiences it: the body is read
   * as soon as the response arrives, before the worker's background work ends.
   */
  const request = async (url, { mode = 'no-cors', method = 'GET', headers = {} } = {}) => {
    let responded;
    let extended = 0;
    listeners.fetch({
      request: { url, mode, method, headers: new Headers(headers) },
      respondWith: (response) => { responded = Promise.resolve(response); },
      waitUntil: () => { extended += 1; },
    });
    if (!responded) return { intercepted: false, extended };

    let response;
    let body;
    let failure;
    try {
      response = await responded;
      body = response ? await response.text() : undefined;
    } catch (error) {
      failure = error;
    }
    await settle();
    return { intercepted: true, response, body, failure, extended };
  };

  const cacheNames = () => [...storage.stores.keys()].sort();
  const cached = (name) => [...(storage.stores.get(name)?.entries.keys() ?? [])];
  const assetCaches = () => cacheNames().filter((name) => name.startsWith(ASSET_CACHE_PREFIX));
  const keptShell = () => storage.stores.get(SHELL_CACHE)?.entries.get(SHELL)?.body;

  return {
    self, network, storage, clock, lifecycle, request, passPause, cacheNames, cached, assetCaches, keptShell,
  };
}

/** Publishes a build: its shell on both entry URLs and the files the shell names. */
function publish(worker, shell, startupUrls, chunks = {}) {
  worker.network.routes.set(SHELL, () => new FakeResponse(shell));
  worker.network.routes.set(SCOPE, () => new FakeResponse(shell));
  startupUrls.forEach((url) => worker.network.routes.set(url, () => new FakeResponse(`code of ${url}`)));
  Object.entries(chunks).forEach(([url, body]) => worker.network.routes.set(url, () => new FakeResponse(body)));
}

async function installedWorker(options = {}) {
  const worker = createWorker(options);
  publish(worker, BUILD_A, STARTUP_A);
  Object.entries(options.held ?? {}).forEach(([url, body]) => worker.network.held.set(url, new FakeResponse(body)));
  await worker.lifecycle('install');
  await worker.lifecycle('activate');
  return worker;
}

describe('service worker: the first visit', () => {
  it('keeps the shell and the files it starts from, and takes control', async () => {
    const worker = await installedWorker();

    expect(worker.cached(SHELL_CACHE)).toEqual([SHELL]);
    const [assetCache] = worker.assetCaches();
    expect(worker.cached(assetCache).sort()).toEqual([...STARTUP_A].sort());
    expect(worker.self.skipped).toBe(1);
    expect(worker.self.clients.claimed).toBe(1);
  });

  it('copies what the page had already loaded without downloading anything twice', async () => {
    const room = assetUrl('Room-AAAAaaaa9999.js');
    const data = assetUrl('dataset-AAAAaaaa8888.js');
    const never = assetUrl('Never-AAAAaaaa7777.js');
    const worker = await installedWorker({
      held: {
        // The entry names two rooms; the open room names the dataset.
        [STARTUP_A[0]]: 'import("./Room-AAAAaaaa9999.js"); import("./Never-AAAAaaaa7777.js")',
        [STARTUP_A[1]]: 'body{}',
        [room]: 'import"./dataset-AAAAaaaa8888.js"',
        [data]: 'export default {}',
      },
    });

    const [assetCache] = worker.assetCaches();
    expect(worker.cached(assetCache).sort()).toEqual([...STARTUP_A, room, data].sort());
    expect(worker.cached(assetCache)).not.toContain(never);
    // Only the shell itself was asked for again.
    expect(worker.network.requests).toEqual([SHELL]);

    worker.network.online = false;
    worker.network.held.clear();
    expect((await worker.request(SCOPE, { mode: 'navigate' })).body).toBe(BUILD_A);
    for (const url of [...STARTUP_A, room, data]) {
      expect((await worker.request(url)).failure, url).toBeUndefined();
    }
  });

  it('comes back for a file that was still downloading when it took control', async () => {
    const room = assetUrl('Room-AAAAaaaa9999.js');
    const data = assetUrl('dataset-AAAAaaaa8888.js');
    const worker = await installedWorker({
      holdClock: true,
      held: { [STARTUP_A[0]]: 'import("./Room-AAAAaaaa9999.js")', [STARTUP_A[1]]: 'body{}' },
    });
    const [assetCache] = worker.assetCaches();
    expect(worker.cached(assetCache)).not.toContain(room);

    // While it waits, any request from the page keeps the worker running.
    expect((await worker.request('https://fonts.example/font.woff2')).extended).toBe(1);

    worker.network.held.set(room, new FakeResponse('import"./dataset-AAAAaaaa8888.js"'));
    await worker.passPause();
    expect(worker.cached(assetCache)).toContain(room);
    expect(worker.cached(assetCache)).not.toContain(data);

    worker.network.held.set(data, new FakeResponse('export default {}'));
    await worker.passPause();
    expect(worker.cached(assetCache)).toContain(data);
  });

  it('gives up on missing files before a browser would stop an idle worker', async () => {
    const worker = await installedWorker({
      holdClock: true,
      held: { [STARTUP_A[0]]: 'import("./Never-AAAAaaaa7777.js")', [STARTUP_A[1]]: 'body{}' },
    });

    let waited = 0;
    while (worker.clock.waiting.length) waited += await worker.passPause();

    expect(waited).toBeGreaterThan(10_000);
    expect(waited).toBeLessThan(30_000);
    expect((await worker.request('https://fonts.example/font.woff2')).extended).toBe(0);
    expect(worker.network.requests).toEqual([SHELL]);
  });

  it('installs even when a startup file cannot be fetched', async () => {
    const worker = createWorker();
    worker.network.routes.set(SHELL, () => new FakeResponse(BUILD_A));
    await worker.lifecycle('install');
    await worker.lifecycle('activate');

    expect(worker.self.skipped).toBe(1);
    expect(worker.cached(SHELL_CACHE)).toEqual([SHELL]);
    expect(worker.assetCaches().flatMap((name) => worker.cached(name))).toEqual([]);
  });
});

describe('service worker: caches it may and may not remove', () => {
  const existingCaches = {
    'nova-music-lab-v4': [SHELL, assetUrl('Room-OLDoldold111.js')],
    'nova-music-lab-v5-assets-deadbeef': [assetUrl('index-OLDoldold222.js')],
    'another-pages-app-v1': [`${ORIGIN}/OtherApp/index.html`],
    'nova-other-project': [`${ORIGIN}/OtherProject/index.html`],
  };

  it('retires its own older caches on the next visit and leaves every other cache alone', async () => {
    const worker = await installedWorker({ existingCaches });
    await worker.request(SCOPE, { mode: 'navigate' });

    const [assetCache] = worker.assetCaches();
    expect(worker.cacheNames())
      .toEqual(['another-pages-app-v1', assetCache, SHELL_CACHE, 'nova-other-project'].sort());
    expect(worker.cached(assetCache).sort()).toEqual([...STARTUP_A].sort());
  });

  it('never opens with a shell that an older version of the worker had kept', async () => {
    const worker = await installedWorker({
      existingCaches: { 'nova-music-lab-v4': { [SHELL]: 'ancient shell', [SCOPE]: 'ancient shell' } },
    });
    worker.network.online = false;

    expect((await worker.request(SCOPE, { mode: 'navigate' })).body).toBe(BUILD_A);
    expect((await worker.request(SHELL, { mode: 'navigate' })).body).toBe(BUILD_A);
  });
});

describe('service worker: responses are copied before the page reads them', () => {
  it('caches a hashed asset even though the page consumes its body at once', async () => {
    const worker = await installedWorker();
    const url = assetUrl('Room-CHUNKchunk01.js');
    worker.network.routes.set(url, () => new FakeResponse('room code'));

    const first = await worker.request(url);
    expect(first.body).toBe('room code');
    expect(first.failure).toBeUndefined();

    const [assetCache] = worker.assetCaches();
    expect(worker.cached(assetCache)).toContain(url);

    // Cache-first from now on: the network is not asked again, even offline.
    worker.network.requests.length = 0;
    worker.network.online = false;
    const second = await worker.request(url);
    expect(second.body).toBe('room code');
    expect(worker.network.requests).toEqual([]);
  });

  it('caches an unhashed public file that the page consumes at once, for offline use', async () => {
    const worker = await installedWorker();
    const url = `${SCOPE}manifest.webmanifest`;
    worker.network.routes.set(url, () => new FakeResponse('{"name":"Nova Music Lab"}'));

    expect((await worker.request(url)).body).toBe('{"name":"Nova Music Lab"}');
    expect(worker.cached(SHELL_CACHE)).toContain(url);

    // Network-first: a newer copy replaces the cached one...
    worker.network.routes.set(url, () => new FakeResponse('{"name":"Nova Music Lab","v":2}'));
    expect((await worker.request(url)).body).toBe('{"name":"Nova Music Lab","v":2}');
    // ...and the cached copy answers when the network is gone.
    worker.network.online = false;
    expect((await worker.request(url)).body).toBe('{"name":"Nova Music Lab","v":2}');
  });

  it('keeps one shell entry however the entry URL is decorated', async () => {
    const worker = await installedWorker();

    for (const entry of [SCOPE, `${SCOPE}?utm_source=share`, `${SHELL}?v=2`, `${SCOPE}?share=abc`]) {
      const result = await worker.request(entry, { mode: 'navigate' });
      expect(result.body).toBe(BUILD_A);
    }

    expect(worker.cached(SHELL_CACHE)).toEqual([SHELL]);
  });

  it('serves the cached shell for any in-scope navigation when offline', async () => {
    const worker = await installedWorker();
    worker.network.online = false;

    const result = await worker.request(`${SCOPE}?share=abc`, { mode: 'navigate' });
    expect(result.body).toBe(BUILD_A);
  });
});

describe('service worker: moving from one build to the next', () => {
  const shared = assetUrl('vendor-SAMEsame0000.js');
  const oldRoom = assetUrl('Room-AAAAaaaa9999.js');
  const newRoom = assetUrl('Room-BBBBbbbb9999.js');

  async function visitedWorker() {
    const worker = await installedWorker({
      existingCaches: { 'another-pages-app-v1': [`${ORIGIN}/OtherApp/index.html`] },
    });
    worker.network.routes.set(shared, () => new FakeResponse('shared library'));
    worker.network.routes.set(oldRoom, () => new FakeResponse('old room'));
    await worker.request(shared);
    await worker.request(oldRoom);
    return worker;
  }

  it('keeps the new build whole before its shell replaces the old one', async () => {
    const worker = await visitedWorker();
    const [buildA] = worker.assetCaches();

    publish(worker, BUILD_B, STARTUP_B, { [newRoom]: 'new room' });
    const navigation = await worker.request(SCOPE, { mode: 'navigate' });
    expect(navigation.body).toBe(BUILD_B);
    expect(worker.keptShell()).toBe(BUILD_B);
    await worker.request(newRoom);

    const buildB = worker.assetCaches().find((name) => name !== buildA);
    expect(worker.cached(buildB).sort()).toEqual([...STARTUP_B, newRoom].sort());
    // The previous build stays one visit longer: an open page may still need it.
    expect(worker.assetCaches()).toContain(buildA);
  });

  it('carries over what both builds share, then retires the old one', async () => {
    const worker = await visitedWorker();
    const [buildA] = worker.assetCaches();
    publish(worker, BUILD_B, STARTUP_B, {
      [STARTUP_B[0]]: 'import"./vendor-SAMEsame0000.js";import("./Room-BBBBbbbb9999.js")',
      [newRoom]: 'new room',
    });

    // First visit: the page gets the shared file from memory, so this worker
    // never sees a request for it. Second visit: the build has settled.
    await worker.request(SCOPE, { mode: 'navigate' });
    await worker.request(SCOPE, { mode: 'navigate' });

    const [buildB, ...others] = worker.assetCaches();
    expect(others).toEqual([]);
    expect(buildB).not.toBe(buildA);
    expect(worker.cached(buildB)).toContain(shared);
    expect(worker.cached(buildB)).not.toContain(oldRoom);
    expect(worker.cacheNames()).toEqual(['another-pages-app-v1', buildB, SHELL_CACHE].sort());

    worker.network.online = false;
    expect((await worker.request(shared)).body).toBe('shared library');
  });

  it('copies a shared file into the new build as soon as the page asks for it', async () => {
    const worker = await visitedWorker();
    const [buildA] = worker.assetCaches();
    publish(worker, BUILD_B, STARTUP_B);
    await worker.request(SCOPE, { mode: 'navigate' });

    worker.network.requests.length = 0;
    expect((await worker.request(shared)).body).toBe('shared library');
    const buildB = worker.assetCaches().find((name) => name !== buildA);
    expect(worker.cached(buildB)).toContain(shared);
    expect(worker.network.requests).toEqual([]);
  });

  it('can still open the previous build when the connection drops in the middle of a deploy', async () => {
    const worker = await visitedWorker();
    const before = worker.assetCaches();

    // The new page arrives; none of its files do.
    worker.network.routes.set(SCOPE, () => {
      worker.network.online = false;
      return new FakeResponse(BUILD_B);
    });
    await worker.request(SCOPE, { mode: 'navigate' });
    expect(worker.keptShell()).toBe(BUILD_A);

    const reload = await worker.request(SCOPE, { mode: 'navigate' });
    expect(reload.body).toBe(BUILD_A);
    for (const url of [...STARTUP_A, shared, oldRoom]) {
      expect((await worker.request(url)).failure, url).toBeUndefined();
    }
    expect(worker.assetCaches()).toEqual(expect.arrayContaining(before));
  });

  it('keeps the current build cache when the same shell is served again', async () => {
    const worker = await visitedWorker();
    const before = worker.assetCaches();
    const files = worker.cached(before[0]);

    await worker.request(SCOPE, { mode: 'navigate' });
    await worker.request(`${SCOPE}?again=1`, { mode: 'navigate' });

    expect(worker.assetCaches()).toEqual(before);
    expect(worker.cached(before[0])).toEqual(files);
  });

  it('shows a page that names no hashed assets but never keeps it as the shell', async () => {
    const worker = await visitedWorker();
    const before = worker.assetCaches();

    worker.network.routes.set(SCOPE, () => new FakeResponse('<html><body>maintenance</body></html>'));
    const notice = await worker.request(SCOPE, { mode: 'navigate' });
    expect(notice.body).toContain('maintenance');

    expect(worker.assetCaches()).toEqual(before);
    worker.network.online = false;
    expect((await worker.request(SCOPE, { mode: 'navigate' })).body).toBe(BUILD_A);
  });

  it('recovers the build id from the cached shell after the worker restarts', async () => {
    const first = await visitedWorker();
    const [buildCache] = first.assetCaches();

    // A restarted worker has no memory; it only has what the caches hold.
    const restarted = createWorker({
      existingCaches: { [SHELL_CACHE]: { [SHELL]: BUILD_A }, [buildCache]: [oldRoom] },
    });
    restarted.network.online = false;

    const offline = await restarted.request(oldRoom);
    expect(offline.body).toBe(`stale ${oldRoom}`);
    expect(restarted.assetCaches()).toEqual([buildCache]);
  });
});

describe('service worker: caches have a ceiling', () => {
  const ceiling = (name) => Number(source.match(new RegExp(`const ${name} = (\\d+);`))?.[1]);

  it('never holds more hashed assets than the ceiling and evicts the oldest first', async () => {
    const limit = ceiling('MAX_ASSET_ENTRIES');
    expect(limit).toBeGreaterThan(0);

    const worker = await installedWorker();
    const urls = Array.from({ length: limit + 5 }, (_unused, index) => (
      assetUrl(`Chunk${index}-HASHhash${String(index).padStart(4, '0')}.js`)
    ));
    urls.forEach((url) => worker.network.routes.set(url, () => new FakeResponse(url)));

    for (const url of urls) await worker.request(url);

    const [assetCache] = worker.assetCaches();
    expect(worker.cached(assetCache)).toEqual(urls.slice(5));
  }, 30_000);

  it('never holds more public files than the ceiling and never evicts the shell', async () => {
    const limit = ceiling('MAX_PUBLIC_ENTRIES');
    expect(limit).toBeGreaterThan(0);

    const worker = await installedWorker();
    const urls = Array.from({ length: limit + 3 }, (_unused, index) => `${SCOPE}visuals/plate-${index}.png`);
    urls.forEach((url) => worker.network.routes.set(url, () => new FakeResponse(url)));

    for (const url of urls) await worker.request(url);

    expect(worker.cached(SHELL_CACHE)).toEqual([SHELL, ...urls.slice(3)]);
  }, 30_000);
});

describe('service worker: what it refuses to touch or keep', () => {
  it('ignores other origins, non-GET requests and range requests', async () => {
    const worker = await installedWorker();

    expect((await worker.request('https://fonts.example/font.woff2')).intercepted).toBe(false);
    expect((await worker.request(`${SCOPE}api`, { method: 'POST' })).intercepted).toBe(false);
    expect((await worker.request(`${SCOPE}visuals/clip.mp4`, { headers: { range: 'bytes=0-' } })).intercepted)
      .toBe(false);
  });

  it('asks again when the browser remembers an error for a file that now exists', async () => {
    const worker = await installedWorker();
    const url = assetUrl('Room-CHUNKchunk01.js');
    // Requested in the middle of a deploy, when the file was not there yet.
    worker.network.held.set(url, new FakeResponse('not found', { status: 404 }));
    worker.network.routes.set(url, () => new FakeResponse('room code'));

    expect((await worker.request(url)).body).toBe('room code');
    const [assetCache] = worker.assetCaches();
    expect(worker.cached(assetCache)).toContain(url);
  });

  it('stores nothing for failed, partial, opaque or redirected responses', async () => {
    const worker = await installedWorker();
    const cases = [
      [assetUrl('Missing-HASHhash0001.js'), new FakeResponse('nope', { status: 404 })],
      [assetUrl('Partial-HASHhash0002.js'), new FakeResponse('part', { status: 206 })],
      [assetUrl('Opaque-HASHhash0003.js'), new FakeResponse('', { status: 0, type: 'opaque' })],
      [assetUrl('Moved-HASHhash0004.js'), new FakeResponse('moved', { redirected: true })],
      [`${SCOPE}visuals/missing.png`, new FakeResponse('nope', { status: 404 })],
    ];

    for (const [url, response] of cases) {
      worker.network.routes.set(url, () => response.clone());
      const result = await worker.request(url);
      expect(result.failure, url).toBeUndefined();
    }

    const [assetCache] = worker.assetCaches();
    expect(worker.cached(assetCache).sort()).toEqual([...STARTUP_A].sort());
    expect(worker.cached(SHELL_CACHE)).toEqual([SHELL]);
  });

  it('still serves assets from the network when storage is unavailable', async () => {
    const worker = await installedWorker();
    const url = assetUrl('Room-CHUNKchunk01.js');
    worker.network.routes.set(url, () => new FakeResponse('room code'));
    worker.storage.available = false;

    const result = await worker.request(url);
    expect(result.failure).toBeUndefined();
    expect(result.body).toBe('room code');

    const publicFile = `${SCOPE}manifest.webmanifest`;
    worker.network.routes.set(publicFile, () => new FakeResponse('{}'));
    expect((await worker.request(publicFile)).body).toBe('{}');
  });
});
