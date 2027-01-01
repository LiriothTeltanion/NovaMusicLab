/* Temporary: takes the pictures used to review the rooms side by side. */
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const out = 'tmp-captures/out';
fs.mkdirSync(out, { recursive: true });
const shots = JSON.parse(fs.readFileSync('tmp-captures/shots.json', 'utf8'));
const browser = await chromium.launch();
const log = [];
for (const shot of shots) {
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: shot.scale ?? 1,
    reducedMotion: shot.motion ?? 'no-preference',
    serviceWorkers: 'block',
  });
  await context.addInitScript(values => {
    for (const [key, value] of Object.entries(values)) window.localStorage.setItem(key, value);
  }, { nml_tour_seen: 'true', ...shot.storage });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error).slice(0, 300)));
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
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth, document.documentElement.scrollHeight]);
    log.push({ name: shot.name, size, overflow: size[0] > size[1] + 1, errors });
  } catch (error) {
    log.push({ name: shot.name, failed: String(error).slice(0, 300), errors });
  }
  await context.close();
}
await browser.close();
fs.writeFileSync(`${out}/log.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify(log, null, 1));
