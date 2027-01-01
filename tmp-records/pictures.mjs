/* Temporary: opens the built museum, follows the steps of shots.json and keeps one picture per shot. */
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const base = 'http://127.0.0.1:4173/';
const out = 'tmp-records/out';
fs.mkdirSync(out, { recursive: true });
const shots = JSON.parse(fs.readFileSync('tmp-records/shots.json', 'utf8'));
const browser = await chromium.launch({ args: ['--mute-audio'] });
const log = [];

const measure = () => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const small = new Set();
  let texts = 0;
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement;
    if (!walker.currentNode.data.trim() || !element.getBoundingClientRect().width) continue;
    texts += 1;
    if (parseFloat(getComputedStyle(element).fontSize) < 12) small.add(String(element.className).slice(0, 60));
  }
  const running = document.getAnimations().filter(animation => animation.playState === 'running');
  return {
    route: location.hash,
    height: document.documentElement.scrollHeight,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    texts,
    under12: [...small].slice(0, 12),
    running: running.length,
    endless: [...new Set(running
      .filter(animation => animation.effect?.getComputedTiming().iterations === Infinity)
      .map(animation => `${animation.animationName ?? 'script'} ${String(animation.effect?.target?.className?.baseVal ?? animation.effect?.target?.className ?? '').slice(0, 50)}`))].slice(0, 12),
  };
};

for (const shot of shots) {
  const context = await browser.newContext({
    viewport: { width: shot.w ?? 1440, height: shot.h ?? 900 },
    deviceScaleFactor: shot.scale ?? (shot.mobile ? 2 : 1),
    isMobile: Boolean(shot.mobile),
    hasTouch: Boolean(shot.mobile),
    colorScheme: 'dark',
    reducedMotion: shot.reduced ? 'reduce' : 'no-preference',
    serviceWorkers: 'block',
  });
  await context.addInitScript(values => {
    for (const [key, value] of Object.entries(values)) window.localStorage.setItem(key, value);
  }, {
    nml_tour_seen: 'true',
    nml_lang: shot.lang ?? 'en',
    nml_theme: shot.theme ?? 'cyber',
    nml_motion_mode: shot.motion ?? 'calm',
    ...(shot.depth ? { nml_experience_depth: shot.depth } : {}),
  });
  const page = await context.newPage();
  const errors = [];
  const evals = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text().slice(0, 240)); });
  page.on('pageerror', error => errors.push(`PAGE ${String(error).slice(0, 300)}`));
  const keep = async (name, clip) => {
    const options = { path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 };
    if (clip) await page.locator(clip).first().screenshot(options);
    else await page.screenshot({ ...options, fullPage: Boolean(shot.full) });
  };
  try {
    await page.goto(`${base}#${shot.path ?? '/'}`, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForTimeout(shot.wait ?? 3500);
    for (const step of shot.steps ?? []) {
      if (step.click) await page.locator(step.click).first().click({ timeout: 8000 });
      if (step.hover) await page.locator(step.hover).first().hover({ timeout: 8000, force: Boolean(step.force) });
      if (step.focus) await page.locator(step.focus).first().focus();
      if (step.type) await page.keyboard.type(step.type);
      if (step.key) for (let times = step.times ?? 1; times > 0; times -= 1) await page.keyboard.press(step.key);
      if (step.mouse) await page.mouse.move(step.mouse[0], step.mouse[1], { steps: 8 });
      if (step.drag) {
        const [x1, y1, x2, y2] = step.drag;
        await page.mouse.move(x1, y1);
        await page.mouse.down();
        await page.mouse.move(x2, y2, { steps: 12 });
        if (step.held) await page.waitForTimeout(step.held);
        if (!step.keepDown) await page.mouse.up();
      }
      if (step.scrollTo) {
        await page.locator(step.scrollTo).first().evaluate((element, top) => {
          window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - top);
        }, step.top ?? 110);
      }
      if (step.scrollBy != null) await page.evaluate(y => window.scrollBy(0, y), step.scrollBy);
      if (step.eval) evals.push(await page.evaluate(step.eval));
      if (step.wait) await page.waitForTimeout(step.wait);
      if (step.shot) await keep(step.shot, step.clip);
    }
    if (shot.full) {
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += 700) {
        await page.evaluate(top => window.scrollTo(0, top), y);
        await page.waitForTimeout(220);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(900);
    }
    if (!shot.stepsOnly) await keep(shot.name, shot.clip);
    log.push({ name: shot.name, ...(await page.evaluate(measure)), ...(evals.length ? { evals } : {}), errors: [...new Set(errors)].slice(0, 6) });
  } catch (error) {
    log.push({ name: shot.name, failed: String(error).slice(0, 400), errors: errors.slice(0, 6) });
    await keep(`${shot.name}_failed`).catch(() => {});
  }
  await context.close();
}
await browser.close();
fs.writeFileSync(`${out}/log.json`, JSON.stringify(log, null, 1));
process.stdout.write(`${JSON.stringify(log, null, 1)}\n`);
