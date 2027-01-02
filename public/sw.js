/*
 * Nova Music Lab service worker.
 * The app is fully static and client-side, so offline support is simple:
 * - navigations: network-first (deploys show up), cached shell offline
 * - hashed Vite assets: cache-first (their filenames are immutable), kept in a
 *   cache that belongs to one build
 * - public files without hashes: network-first so CV, icons and artwork update
 * - cross-origin (fonts, art CDNs): never intercepted or cached here
 *
 * The promise behind it is that a page that has opened once opens again
 * without a connection. So the cached shell only ever changes to a build whose
 * files are already stored, and an older build is retired only once the files
 * both builds share have been carried over.
 *
 * This file is copied to the site unchanged, so it is byte-identical from one
 * deploy to the next and the browser has no reason to reinstall it. The build
 * identity is therefore read from the application shell: the hashed asset
 * names index.html references change whenever the build does.
 */
const CACHE_PREFIX = 'nova-music-lab-';
// Holds the application shell and the unhashed public files.
const CACHE = `${CACHE_PREFIX}v5-shell`;
// One cache of hashed assets per build; see retireCaches().
const ASSET_CACHE_PREFIX = `${CACHE_PREFIX}v5-assets-`;
const SCOPE_URL = new URL(self.registration.scope).href;
const SHELL_URL = new URL('index.html', self.registration.scope).href;

// Ceilings, not targets. One build ships far fewer files than this; the limits
// exist so a cache can never grow without bound on the visitor's device, where
// it shares the origin's storage quota with their own listening archive.
const MAX_ASSET_ENTRIES = 400;
const MAX_PUBLIC_ENTRIES = 120;

// How long to wait, each time, before looking again for the files the first
// page was still downloading when this worker took over. They add up to less
// than the thirty seconds browsers leave an idle worker running.
const CATCH_UP_PAUSES_MS = [2_000, 4_000, 8_000, 13_000];

const HASHED_ASSET_PATH = /\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+$/;
const HASHED_ASSET_REFERENCE = /assets\/[^"'\s<>()]+-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+/g;
// Inside a chunk, the other chunks it can load appear as "./Name-hash.js".
const SIBLING_REFERENCE = /\.\/([^"'`\s<>()/]+-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+)/g;
const UNKNOWN_BUILD = 'unversioned';

// ── Which build is which ────────────────────────────────────────────────────

/** The hashed assets a shell document loads to start: the entry, its chunks, its styles. */
function startupUrls(html) {
  const references = [...new Set(html.match(HASHED_ASSET_REFERENCE) ?? [])].sort();
  return references.map((reference) => new URL(reference, SHELL_URL).href);
}

/** A short, stable fingerprint of a shell, or null for a page that is not one. */
function buildIdFromShell(html) {
  const urls = startupUrls(html);
  if (!urls.length) return null;
  let hash = 0x811c9dc5;
  for (const character of urls.join('|')) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

async function keptShellHtml() {
  const shell = await (await caches.open(CACHE)).match(SHELL_URL);
  return shell ? shell.text() : '';
}

// A worker is stopped and restarted at will, so the build id is not kept in
// memory alone: it is recomputed from the cached shell whenever it is missing.
let buildId = null;

function currentBuildId() {
  buildId ??= keptShellHtml()
    .then((html) => buildIdFromShell(html) ?? UNKNOWN_BUILD)
    .catch(() => UNKNOWN_BUILD);
  return buildId;
}

function assetCacheName(id) {
  return `${ASSET_CACHE_PREFIX}${id}`;
}

async function currentAssetCache() {
  return caches.open(assetCacheName(await currentBuildId()));
}

// ── Keeping files ───────────────────────────────────────────────────────────

/** Only complete, same-origin, non-redirected responses are worth keeping. */
function isCacheable(response) {
  return response.status === 200 && response.type === 'basic' && !response.redirected;
}

/**
 * Downloads a file whose name changes with its content. Whatever the browser
 * already holds for it is right however old it is, so its own HTTP cache may
 * answer without asking the network - including for files it fetched before
 * this worker existed. An error page is the exception: a chunk requested in
 * the middle of a deploy can leave a 404 behind, and that is never reused.
 */
async function fetchImmutable(request) {
  const response = await fetch(request, { cache: 'force-cache' });
  return response.ok ? response : fetch(request, { cache: 'reload' });
}

/**
 * Stores a response and trims the cache back under its ceiling, oldest entry
 * first. A full disk or an evicted cache must never break the response that
 * is already on its way to the page, so every failure here is swallowed.
 */
async function store(cacheName, key, copy, maxEntries) {
  try {
    const cache = await caches.open(await cacheName);
    await cache.put(key, copy);
    const removable = (await cache.keys()).filter((entry) => entry.url !== SHELL_URL);
    const overflow = Math.max(0, removable.length - maxEntries);
    await Promise.all(removable.slice(0, overflow).map((entry) => cache.delete(entry)));
  } catch { /* the page already has its response */ }
}

function storePublicFile(request, copy) {
  return store(CACHE, request, copy, MAX_PUBLIC_ENTRIES);
}

function storeAsset(request, copy) {
  return store(currentBuildId().then(assetCacheName), request, copy, MAX_ASSET_ENTRIES);
}

/**
 * Finds a kept asset, first in the current build and then in any other: the
 * name fixes the content, so an older copy is the same file, and an open page
 * may still belong to the build before. `carried` marks a copy that only
 * another build holds and that would be lost with it.
 */
async function findAsset(request) {
  const own = await (await currentAssetCache()).match(request, { ignoreVary: true });
  if (own) return { response: own, carried: false };
  const other = await caches.match(request, { ignoreVary: true });
  return other ? { response: other, carried: true } : null;
}

/**
 * Keeps every file a shell needs to start. Rejects when one of them cannot be
 * kept, so a caller can tell a build that will paint offline from one that
 * would open a blank page.
 */
async function keepStartupAssets(html) {
  const cache = await caches.open(assetCacheName(buildIdFromShell(html) ?? UNKNOWN_BUILD));
  await Promise.all(startupUrls(html).map(async (url) => {
    if (await cache.match(url)) return;
    const response = (await caches.match(url)) ?? (await fetchImmutable(url));
    if (!isCacheable(response)) throw new TypeError(`Not a usable asset: ${url}`);
    await cache.put(url, response);
  }));
}

/**
 * Copies into `cache` a file this visitor already holds, in another build's
 * cache or in the browser's own. `only-if-cached` lets the HTTP cache answer or
 * nobody, so nothing is downloaded on the visitor's behalf. Null when nobody
 * has it.
 */
async function keepIfHeld(cache, url) {
  const kept = await cache.match(url);
  if (kept) return kept;
  const held = (await caches.match(url))
    ?? (await fetch(url, { cache: 'only-if-cached', mode: 'same-origin' }).catch(() => null));
  if (!held || !isCacheable(held)) return null;
  await cache.put(url, held.clone());
  return held;
}

/**
 * Completes the current build with everything this visitor already holds: what
 * the page loaded before this worker existed, and what an older build's cache
 * shares with this one. The names written inside each kept chunk lead to the
 * next ones. A file nobody has yet may still be on its way to the page, so each
 * pause is followed by another look at the ones that were missing.
 */
async function keepAlreadyDownloaded(pauses = []) {
  const cache = await currentAssetCache();
  const named = new Set(startupUrls(await keptShellHtml()));
  let pending = [...named];
  for (const pause of [0, ...pauses]) {
    if (pause) await new Promise((resolve) => { setTimeout(resolve, pause); });
    const missing = [];
    while (pending.length) {
      const sources = await Promise.all(pending.map(async (url) => {
        const kept = await keepIfHeld(cache, url);
        if (!kept) missing.push(url);
        return kept && url.endsWith('.js') ? kept.text() : '';
      }));
      const siblings = sources.flatMap((source) => (
        [...source.matchAll(SIBLING_REFERENCE)].map((match) => new URL(`assets/${match[1]}`, SHELL_URL).href)
      ));
      pending = [...new Set(siblings)].filter((url) => !named.has(url));
      pending.forEach((url) => named.add(url));
    }
    pending = missing;
  }
}

// ── Moving from one build to the next ───────────────────────────────────────

/** Retires older namespaces of this worker and every asset cache but the named builds'. */
async function retireCaches(...builds) {
  const wanted = builds.map(assetCacheName);
  const keys = await caches.keys();
  // GitHub Pages projects share one origin. Never remove another app's cache.
  await Promise.all(keys
    .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE && !wanted.includes(key))
    .map((key) => caches.delete(key)));
}

async function holdsOtherBuilds(id) {
  return (await caches.keys()).some((key) => (
    key.startsWith(CACHE_PREFIX) && key !== CACHE && key !== assetCacheName(id)
  ));
}

/**
 * A fresh shell arrived from the network.
 *
 * A build seen for the first time: its startup files are stored and only then
 * does the cached shell change, so a connection that drops half way through a
 * deploy leaves the previous build able to open instead of a shell that names
 * files nobody has. The previous build stays one visit longer, because a
 * browser may hand the page an unchanged chunk from memory without this
 * worker ever seeing the request.
 *
 * The build that is already kept: it has had a whole visit to settle, so what
 * it shares with an older one is carried over and the older one goes.
 */
async function adoptShell(incoming, forCache) {
  const html = await incoming;
  const id = buildIdFromShell(html);
  // A page that names no hashed assets is not a build of this app - a
  // maintenance notice, a parked host. It is shown, never kept.
  if (!id) return;

  const before = buildIdFromShell(await keptShellHtml());
  if (id !== before) await keepStartupAssets(html);
  await (await caches.open(CACHE)).put(SHELL_URL, forCache);
  if (id !== before) {
    await retireCaches(id, before ?? id);
  } else if (await holdsOtherBuilds(id)) {
    await keepAlreadyDownloaded();
    await retireCaches(id);
  }
}

function receiveShell(response) {
  const forCache = response.clone();
  const incoming = response.clone().text();
  // Replaced at once, as a promise: the assets the new page is about to
  // request must already land in the new build's cache.
  const previous = currentBuildId();
  buildId = incoming
    .then((html) => buildIdFromShell(html) ?? previous)
    .catch(() => previous);
  return adoptShell(incoming, forCache).catch(() => {
    // Not adopted: whatever the cached shell says is still the current build.
    buildId = null;
  });
}

function isShellNavigation(url) {
  const withoutQuery = `${url.origin}${url.pathname}`;
  return withoutQuery === SCOPE_URL || withoutQuery === SHELL_URL;
}

// ── Events ──────────────────────────────────────────────────────────────────

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // A shell that is already here belongs to a build whose files are here
      // too. Only the very first install has to fetch one.
      .then((cache) => cache.match(SHELL_URL).then((kept) => kept ?? cache.add(SHELL_URL)))
      // The first visit downloads the app before this worker can see it, so
      // those files would never reach the cache by themselves and a reload
      // without a connection would open an empty page. They normally come out
      // of the browser's HTTP cache; missing one must not stop the install.
      .then(() => keptShellHtml().then(keepStartupAssets).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

// Copying what the open page had already loaded must not delay the install
// (the page keeps loading chunks nobody would see) nor the activation (its
// requests would queue up behind it). It starts once the page is claimed, and
// every request that arrives meanwhile keeps the worker alive until it is done.
let catchingUp = null;

self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.clients.claim().then(() => {
      // Caches from an older version of this worker stay until the next visit
      // finds this build settled; see adoptShell().
      catchingUp = keepAlreadyDownloaded(CATCH_UP_PAUSES_MS)
        .catch(() => undefined)
        .then(() => { catchingUp = null; });
    }),
  );
});

self.addEventListener('fetch', (event) => {
  if (catchingUp) event.waitUntil(catchingUp);
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Partial responses cannot be cached; let the browser handle ranges itself.
  if (request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((resp) => {
          if (!isCacheable(resp)) return resp;
          // Every copy is taken here, synchronously, before the response is
          // handed to the page. Cloning later - once a cache has been opened -
          // races the page reading the body, and clone() throws on a body that
          // is already in use, which silently skipped the cache write.
          // The shell is stored under one key, so query strings on the entry
          // URL cannot multiply copies of the same document.
          event.waitUntil(isShellNavigation(url)
            ? receiveShell(resp)
            : storePublicFile(request, resp.clone()));
          return resp;
        })
        .catch(async () => {
          // The current shell first: a cache left by an older version of this
          // worker may still hold a page whose files are long gone.
          const kept = await caches.open(CACHE);
          return (await kept.match(request)) ?? (await kept.match(SHELL_URL)) ?? caches.match(SHELL_URL);
        }),
    );
    return;
  }

  if (HASHED_ASSET_PATH.test(url.pathname)) {
    event.respondWith(
      findAsset(request)
        // Storage can be unavailable (private windows, exhausted quota). The
        // asset must still load from the network in that case.
        .catch(() => null)
        .then((found) => {
          if (found && !found.carried) return found.response;
          const response = found ? Promise.resolve(found.response) : fetchImmutable(request);
          return response.then((resp) => {
            if (isCacheable(resp)) event.waitUntil(storeAsset(request, resp.clone()));
            return resp;
          });
        }),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((resp) => {
        if (isCacheable(resp)) event.waitUntil(storePublicFile(request, resp.clone()));
        return resp;
      })
      .catch(() => caches.match(request)),
  );
});
