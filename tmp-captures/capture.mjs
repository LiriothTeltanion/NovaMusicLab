/* Temporary: photographs the six rooms and reports what a reviewer needs to know. */
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const out = 'tmp-captures/out';
fs.mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL ?? 'http://127.0.0.1:4180';
const rooms = ['spotify-vs-lastfm', 'compare-museums', 'platforms', 'data-quality', 'stats-pro', 'share-feedback'];
const screens = [
  { id: 'en-1440', width: 1440, height: 900, lang: 'en', theme: 'cyber', motion: 'calm', depth: 'deep-dive' },
  { id: 'es-390', width: 390, height: 844, lang: 'es', theme: 'cyber', motion: 'calm', depth: 'deep-dive' },
  { id: 'es-360', width: 360, height: 780, lang: 'es', theme: 'cyber', motion: 'calm', depth: 'explore' },
  { id: 'es-768', width: 768, height: 1024, lang: 'es', theme: 'cyber', motion: 'calm', depth: 'deep-dive' },
  { id: 'he-360-light', width: 360, height: 780, lang: 'he', theme: 'daylight', motion: 'calm', depth: 'deep-dive' },
  { id: 'he-1440', width: 1440, height: 900, lang: 'he', theme: 'cyber', motion: 'calm' },
  { id: 'en-1440-light-still', width: 1440, height: 900, lang: 'en', theme: 'daylight', motion: 'static', reduced: true },
];

/** Runs in the page. */
function measure() {
  const width = window.innerWidth;
  const root = document.querySelector('.ev-room') ?? document.querySelector('main') ?? document.body;
  const name = node => `${node.tagName.toLowerCase()}.${String(node.className?.baseVal ?? node.className).split(' ')[0]} "${node.textContent.trim().slice(0, 24)}"`;
  const texts = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const owner = node.parentElement;
    if (!node.textContent.trim() || owner.closest('.sr-only, [hidden], svg')) continue;
    const style = getComputedStyle(owner);
    if (style.visibility === 'hidden' || style.opacity === '0') continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const box of range.getClientRects()) {
      if (box.width > 1 && box.height > 1) texts.push({ owner, box, size: parseFloat(style.fontSize) });
    }
  }
  const unique = list => [...new Set(list)].slice(0, 4);
  const small = unique(texts.filter(text => text.size < 12).map(text => `${text.size} ${name(text.owner)}`));
  const outside = unique(texts.filter(({ box }) => box.left < -1 || box.right > width + 1).map(text => name(text.owner)));
  const cut = unique(texts.filter(({ owner, box }) => {
    for (let node = owner; node && node !== root; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.clipPath !== 'none') return false;
      if (!/hidden|clip/.test(`${style.overflowX} ${style.overflowY}`)) continue;
      const edge = node.getBoundingClientRect();
      if (box.left < edge.left - 2 || box.right > edge.right + 2 || box.top < edge.top - 6 || box.bottom > edge.bottom + 6) return true;
    }
    return false;
  }).map(text => name(text.owner)));
  const overlaps = [];
  for (let a = 0; a < texts.length; a += 1) {
    for (let b = a + 1; b < texts.length; b += 1) {
      if (texts[a].owner === texts[b].owner) continue;
      const one = texts[a].box;
      const two = texts[b].box;
      const wide = Math.min(one.right, two.right) - Math.max(one.left, two.left);
      const high = Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top);
      if (wide > 3 && high > 0.35 * Math.min(one.height, two.height)) overlaps.push(`${name(texts[a].owner)} x ${name(texts[b].owner)}`);
    }
  }
  const spreads = [...root.children].map(node => {
    const box = node.getBoundingClientRect();
    const media = node.querySelector('.studio-spread__media')?.getBoundingClientRect();
    const title = node.querySelector('.studio-headline');
    const style = title && getComputedStyle(title);
    const lines = title && Math.round(title.getBoundingClientRect().height / parseFloat(style.lineHeight));
    return [Math.round(box.height), media ? `${Math.round(media.width)}x${Math.round(media.height)}` : '-', title ? `${Math.round(parseFloat(style.fontSize))}px/${lines}` : '-'].join(' ');
  });
  const images = [...root.querySelectorAll('img')];
  return {
    over: document.documentElement.scrollWidth - width,
    small, outside, cut, overlaps: unique(overlaps), spreads,
    img: [images.length, images.filter(image => image.complete && image.naturalWidth === 0).length],
  };
}

const browser = await chromium.launch();
const log = [];
async function take({ room, screen }) {
  const context = await browser.newContext({
    viewport: { width: screen.width, height: screen.height },
    reducedMotion: screen.reduced ? 'reduce' : 'no-preference',
    serviceWorkers: 'block',
  });
  await context.addInitScript(values => {
    for (const [key, value] of Object.entries(values)) window.localStorage.setItem(key, value);
  }, { nml_tour_seen: 'true', nml_lang: screen.lang, nml_theme: screen.theme, nml_motion_mode: screen.motion, nml_experience_depth: screen.depth ?? 'explore' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error).slice(0, 200)));
  const id = `${room}-${screen.id}`;
  try {
    await page.goto(`${base}/#/${room}`, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForSelector('.ev-room', { timeout: 30_000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${id}-first.jpg`, type: 'jpeg', quality: 84 });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 600) {
      await page.evaluate(top => window.scrollTo(0, top), y);
      await page.waitForTimeout(200);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${id}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    const facts = await page.evaluate(measure);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    log.push({
      id, ...facts, errors,
      axe: axe.violations.map(item => `${item.id} x${item.nodes.length} ${item.nodes.slice(0, 3).map(node => `${node.target.join(' ').slice(-90)} ${(node.any[0]?.message ?? '').slice(0, 150)}`).join(' | ')}`),
    });
  } catch (error) {
    log.push({ id, failed: String(error).slice(0, 300), errors });
  }
  await context.close();
}
const queue = rooms.flatMap(room => screens.map(screen => ({ room, screen })));
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await take(queue.shift()); }));
await browser.close();
fs.writeFileSync(`${out}/log.json`, JSON.stringify(log, null, 1));
for (const entry of log) process.stdout.write(`ROOM ${JSON.stringify(entry)}\n`);
