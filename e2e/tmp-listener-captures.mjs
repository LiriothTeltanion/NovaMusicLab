// Temporary: pictures of the five rooms for review. Removed before hand-over.
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { TAB_ROUTES } from '../src/utils/deepLinks.ts';

const out = 'captures'; fs.mkdirSync(out, { recursive: true });
const label = process.env.LABEL;
const VIEWS = [
  ['desktop-es', 1440, 900, 'es', 'cyber', 'calm'], ['phone-es', 390, 844, 'es', 'cyber', 'calm'],
  ['desktop-he', 1440, 900, 'he', 'midnight', 'calm'], ['phone-he', 390, 844, 'he', 'cyber', 'static'],
  ['desktop-light-en', 1440, 900, 'en', 'daylight', 'calm'],
];
const browser = await chromium.launch();
for (const room of ['dashboard', 'personality', 'cultural', 'insights', 'report']) for (const [id, width, height, lang, theme, motion] of VIEWS) {
  if (label === 'before' && !id.endsWith('-es')) continue;
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: motion === 'static' ? 'reduce' : 'no-preference' });
  await context.addInitScript(v => Object.entries(v).forEach(([k, x]) => localStorage.setItem(k, x)), { nml_tour_seen: 'true', nml_lang: lang, nml_theme: theme, nml_motion_mode: motion });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:4173/#${TAB_ROUTES[room]}`);
  await page.getByTestId('museum-room-main').waitFor();
  await page.waitForTimeout(2500);
  await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 250)); } scrollTo(0, 0); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${room}-${id}-${label}.jpg`, type: 'jpeg', quality: 82, fullPage: true });
  const images = await page.evaluate(() => [...document.querySelectorAll('main img, [data-testid="museum-room-main"] img')].reduce((n, i) => ({ all: n.all + 1, broken: n.broken + (i.complete && !i.naturalWidth ? 1 : 0), waiting: n.waiting + (i.complete ? 0 : 1) }), { all: 0, broken: 0, waiting: 0 }));
  console.log('SHOT', room, id, label, JSON.stringify(images));
  await context.close();
}
await browser.close();
