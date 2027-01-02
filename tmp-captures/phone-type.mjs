/* Temporary, second pass: finds the labels that the 12px floor on phones cuts, by measuring each room with and without it. */
import { chromium } from '@playwright/test';

const routes = ['', 'dashboard', 'eras', 'top', 'personality', 'emotions', 'obsessions', 'culture', 'inner-world', 'artist-identity', 'insights',
  'spotify-vs-lastfm', 'compare-museums', 'platforms', 'data-quality', 'stats-pro', 'achievements', 'time-capsule', 'on-this-day', 'wrapped',
  'recent-pulse', 'report', 'upload', 'assistant', 'share-feedback', 'audio-lab'];
const views = [['es', 390, 'explore'], ['en', 360, 'explore'], ['he', 360, 'explore'], ['es', 360, 'deep-dive'], ['en', 390, 'deep-dive']];
const browser = await chromium.launch();

function measure() {
  const found = {};
  const add = (kind, holder, text) => {
    const key = `${kind}|${text.replace(/\s+/g, ' ').trim().slice(0, 40)}`;
    found[key] ??= String(holder.getAttribute('class') ?? holder.tagName).slice(0, 90);
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!element || seen.has(element) || !node.textContent.trim()) continue;
    seen.add(element);
    if (element.closest('script,style,noscript,template,option,[aria-hidden="true"],.sr-only')) continue;
    if (!element.checkVisibility({ visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(element);
    const ink = range.getBoundingClientRect();
    if (ink.width < 2 || ink.height < 2) continue;
    for (let holder = element; holder && holder !== document.body; holder = holder.parentElement) {
      const style = getComputedStyle(holder);
      if (['auto', 'scroll'].includes(style.overflowX)) break;
      const box = holder.getBoundingClientRect();
      if (style.overflowX !== 'visible') {
        if (holder === element && holder.scrollWidth > holder.clientWidth + 1) { add('dots', holder, element.textContent); break; }
        if (ink.right > box.right + 2 || ink.left < box.left - 2) { add('side', holder, element.textContent); break; }
      }
      if (['hidden', 'clip'].includes(style.overflowY) && box.height > 2 && (ink.bottom > box.bottom + 3 || ink.top < box.top - 3)) { add('tall', holder, element.textContent); break; }
      if ((style.borderTopWidth !== '0px' || style.backgroundColor !== 'rgba(0, 0, 0, 0)') && holder !== element && style.display !== 'inline') {
        if (ink.right > box.right + 2 || ink.left < box.left - 2) add('spill', holder, element.textContent);
        break;
      }
    }
  }
  return { found, wide: document.documentElement.scrollWidth - window.innerWidth, height: document.documentElement.scrollHeight };
}

function dropFloor() {
  let dropped = 0;
  const clean = owner => {
    for (let index = owner.cssRules.length - 1; index >= 0; index -= 1) {
      const rule = owner.cssRules[index];
      if (/class~=.?text-\[7px\]|grid-cols-5 >/.test(rule.selectorText ?? '')) { owner.deleteRule(index); dropped += 1; }
      else if (rule.cssRules?.length) clean(rule);
    }
  };
  for (const sheet of document.styleSheets) { try { clean(sheet); } catch { /* another site's sheet */ } }
  return dropped;
}

const lines = [];
const totals = [];
async function look(route, lang, width, depth) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.addInitScript(value => {
    for (const [key, entry] of Object.entries({ nml_tour_seen: 'true', nml_lang: value[0], nml_experience_depth: value[1], nml_motion_mode: 'static', nml_theme: 'cyber' })) localStorage.setItem(key, entry);
  }, [lang, depth]);
  const page = await context.newPage();
  const name = `${route || 'cover'} ${lang}${width}${depth === 'explore' ? '' : 'd'}`;
  try {
    await page.goto(`http://127.0.0.1:5173/#/${route}`, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForTimeout(3500);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 700) { await page.evaluate(top => window.scrollTo(0, top), y); await page.waitForTimeout(120); }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(700);
    const after = await page.evaluate(measure);
    const dropped = await page.evaluate(dropFloor);
    await page.waitForTimeout(300);
    const before = await page.evaluate(measure);
    const fresh = Object.entries(after.found).filter(([key]) => !(key in before.found));
    totals.push(`${name}: ${Object.keys(before.found).length}>${Object.keys(after.found).length} new${fresh.length} wide${after.wide} rules${dropped} gone${Object.keys(before.found).filter(key => !(key in after.found)).length} tall${Math.round(100 * after.height / before.height)}`);
    for (const [key, where] of fresh) lines.push(`${name}|${key}|${where}`);
  } catch (error) { totals.push(`${name}: failed ${String(error).slice(0, 80)}`); }
  await context.close();
}

const queue = routes.flatMap(route => views.map(view => [route, ...view]));
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await look(...queue.shift()); }));
await browser.close();
const all = `${totals.length} views, ${lines.length} new\n${totals.filter(line => !/new0 wide-?0 rules[1-9]\d* gone\d+ tall(9\d|10\d)$/.test(line)).sort().join('\n')}\n#\n${lines.sort().join('\n')}`;
for (let part = 0; part < 9 && part * 3600 < all.length; part += 1) {
  process.stdout.write(`::notice title=type ${part}::${all.slice(part * 3600, (part + 1) * 3600).replace(/%/g, '%25').replace(/\r?\n/g, '%0A')}\n`);
}
