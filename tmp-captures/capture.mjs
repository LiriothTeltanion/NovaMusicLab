/* Temporary: takes the pictures used to review the rooms side by side. */
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const out = 'tmp-captures/out';
fs.mkdirSync(out, { recursive: true });
const shots = JSON.parse(fs.readFileSync('tmp-captures/shots.json', 'utf8'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const log = [];

/** Runs in the page: the numbers a reviewer needs when the pictures cannot be opened. */
function measure() {
  const width = window.innerWidth;
  const root = document.querySelector('main') ?? document.body;
  const shown = [...root.querySelectorAll('*')].filter(node => node.childNodes.length && [...node.childNodes].some(child => child.nodeType === 3 && child.textContent.trim()));
  const small = new Map();
  let outside = 0;
  let clipped = 0;
  const samples = [];
  for (const node of shown) {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    if (!box.width || !box.height || style.visibility === 'hidden' || node.closest('.sr-only, [aria-hidden="true"]')) continue;
    const size = parseFloat(style.fontSize);
    if (size < 12) { small.set(size, (small.get(size) ?? 0) + 1); if (samples.length < 2) samples.push(`small ${node.className} ${node.textContent.trim().slice(0, 30)}`); }
    if (box.left < -1 || box.right > width + 1) { outside += 1; if (samples.length < 5) samples.push(`out ${node.className} ${node.textContent.trim().slice(0, 30)}`); }
    if (style.overflowX === 'hidden' && node.scrollWidth > node.clientWidth + 1) { clipped += 1; if (samples.length < 5) samples.push(`cut ${node.className} ${node.textContent.trim().slice(0, 30)}`); }
  }
  const stage = document.querySelector('[data-testid="neopolis-stage"]');
  const heading = root.querySelector('h3')?.getBoundingClientRect();
  return {
    page: [document.documentElement.scrollWidth, width, document.documentElement.scrollHeight],
    overflow: document.documentElement.scrollWidth > width + 1,
    small: [...small], outside, clipped, samples,
    live: stage?.dataset.live ?? null,
    names: stage ? [...stage.querySelectorAll('.np-name')].filter(node => node.style.visibility !== 'hidden').length : null,
    heading: heading ? [Math.round(heading.left), Math.round(heading.top), Math.round(heading.width), Math.round(heading.height)] : null,
    photos: [...document.images].filter(image => image.complete && image.naturalWidth === 0).length,
  };
}

async function take(shot) {
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: shot.scale ?? 1,
    reducedMotion: shot.motion ?? 'no-preference',
    serviceWorkers: 'block',
  });
  await context.addInitScript(values => {
    for (const [key, value] of Object.entries(values)) window.localStorage.setItem(key, value);
  }, { nml_tour_seen: 'true', ...shot.storage });
  if (shot.gl) {
    // The app refuses slow software renderers on purpose; this machine has nothing else to draw with.
    await context.addInitScript(() => {
      const open = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        return open.call(this, kind, options ? { ...options, failIfMajorPerformanceCaveat: false } : options);
      };
      const read = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (name) {
        return name === 37446 || name === 7937 ? 'Review GPU' : read.call(this, name);
      };
    });
  }
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error).slice(0, 300)));
  page.on('console', message => { if (message.type() === 'error' && /webgl|shader|glsl|THREE|scene/i.test(message.text())) errors.push(message.text().slice(0, 300)); });
  try {
    await page.goto(shot.url, { waitUntil: 'load', timeout: 60_000 });
    if (shot.wait) await page.waitForSelector(shot.wait, { timeout: 30_000 });
    await page.waitForTimeout(shot.settle ?? 3500);
    if (shot.full) {
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += 600) {
        await page.evaluate(top => window.scrollTo(0, top), y);
        await page.waitForTimeout(250);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(1200);
    }
    await page.screenshot({ path: `${out}/${shot.name}.jpg`, type: 'jpeg', quality: 82, fullPage: Boolean(shot.full) });
    const facts = await page.evaluate(measure);
    const stage = page.locator('[data-testid="neopolis-stage"]');
    if (await stage.count()) {
      const shotOfStage = (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64');
      facts.tones = await page.evaluate(async source => {
        const image = new Image();
        image.src = `data:image/jpeg;base64,${source}`;
        await image.decode();
        const copy = document.createElement('canvas');
        copy.width = 96; copy.height = 60;
        const ink = copy.getContext('2d');
        ink.drawImage(image, 0, 0, 96, 60);
        const { data } = ink.getImageData(0, 0, 96, 60);
        const tones = new Set();
        const bands = [0, 0, 0];
        for (let i = 0; i < data.length; i += 4) {
          tones.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4));
          bands[Math.floor(i / data.length * 3)] += (data[i] + data[i + 1] + data[i + 2]) / 3;
        }
        return { different: tones.size, brightness: bands.map(value => Math.round(value / (data.length / 12))) };
      }, shotOfStage);
    }
    const axe = shot.axe ? await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze() : { violations: [] };
    log.push({ name: shot.name, ...facts, axe: axe.violations.map(item => `${item.id} x${item.nodes.length} ${item.nodes[0].target.join(' ').slice(0, 80)}`), errors });
  } catch (error) {
    log.push({ name: shot.name, failed: String(error).slice(0, 300), errors });
  }
  await context.close();
}
const queue = [...shots];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await take(queue.shift()); }));
await browser.close();
log.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(`${out}/log.json`, JSON.stringify(log, null, 1));
// A step may report ten notes at most, so the rooms travel in groups.
const size = Math.ceil(log.length / 9);
for (let start = 0; start < log.length; start += size) {
  const group = JSON.stringify(log.slice(start, start + size), (key, value) => (['tones', 'names', 'heading'].includes(key) ? undefined : value));
  process.stdout.write(`::notice title=rooms ${start + 1}::${group.replace(/%/g, '%25')}\n`);
}
