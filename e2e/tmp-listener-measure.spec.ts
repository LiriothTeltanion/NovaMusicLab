// Temporary: narrow phones, paper and the lively motion mode. Removed before hand-over.
import AxeBuilder from '@axe-core/playwright';
import { test } from '@playwright/test';
import { openScreen, prepareVisit, stayOffline, wakeWholePage, watchProblems, type Lang, type Screen } from './support/museum';

const ROOMS = ['dashboard', 'personality', 'cultural', 'insights', 'report'] as Screen[];
const say = (line: string) => process.stdout.write(`\nBOX | ${line}`);

const sideways = () => {
  const width = document.documentElement.clientWidth;
  const out = [`page ${document.documentElement.scrollWidth} of ${width}`];
  document.querySelectorAll('[data-testid="museum-room-main"] *').forEach(el => {
    const r = el.getBoundingClientRect();
    if (!r.width || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    if ((r.right > width + 1 || r.left < -1) && !el.closest('.overflow-x-auto, [aria-hidden="true"], svg, .sr-only')) out.push(`OUT ${el.className.toString().slice(0, 50)} ${Math.round(r.left)}..${Math.round(r.right)}`);
  });
  return out.slice(0, 8);
};

for (const room of ROOMS) {
  for (const lang of ['es', 'he'] as Lang[]) {
    for (const width of [320, 360, 768, 1024, 1920]) {
      test(`${room} ${lang} ${width}`, async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop-chromium');
        await page.setViewportSize({ width, height: 800 });
        await stayOffline(page);
        await prepareVisit(page, { lang, motion: 'static' });
        await openScreen(page, room);
        await wakeWholePage(page);
        say(`${room} ${lang} ${width} | ${(await page.evaluate(sideways)).join(' ; ')}`);
      });
    }
  }
  test(`${room} lively`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium');
    const problems = watchProblems(page);
    await stayOffline(page);
    await prepareVisit(page, { lang: 'es', motion: 'expressive' });
    await openScreen(page, room);
    await wakeWholePage(page);
    await page.waitForTimeout(2500);
    const hidden = await page.evaluate(() => [...document.querySelectorAll('.lst *')].filter(el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent?.trim()) && !el.closest('[aria-hidden="true"], svg, .sr-only') && Number(getComputedStyle(el).opacity) < 0.9).map(el => el.textContent?.trim().slice(0, 50)).slice(0, 8));
    const loops = await page.evaluate(() => document.getAnimations().filter(a => a.effect?.getTiming().iterations === Infinity && (a.effect as KeyframeEffect).target?.closest('.lst')).length);
    say(`${room} lively | problems ${JSON.stringify(problems.slice(0, 5))} | faint text ${JSON.stringify(hidden)} | endless loops in the room ${loops}`);
  });
  test(`${room} on paper`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium');
    await stayOffline(page);
    await prepareVisit(page, { lang: 'es', motion: 'calm' });
    await openScreen(page, room);
    await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(800);
    const axe = await new AxeBuilder({ page }).include('.lst').withRules(['color-contrast']).analyze();
    const look = await page.evaluate(() => {
      const body = getComputedStyle(document.body).backgroundColor;
      const p = document.querySelector('.lst .studio-body');
      const covers = [...document.querySelectorAll<HTMLElement>('.lst .lst-cover')].filter(el => el.checkVisibility()).length;
      const gone = [...document.querySelectorAll('.lst h2, .lst h3, .lst h4, .lst p')].filter(el => !el.checkVisibility({ opacityProperty: true })).length;
      return `page background ${body}, text ${p ? getComputedStyle(p).color : '-'}, covers ${covers}, hidden headings and paragraphs ${gone}, header ${document.querySelector('header')?.checkVisibility()}`;
    });
    say(`${room} on paper | ${look} | low contrast ${axe.violations.flatMap(v => v.nodes).length} ${axe.violations.flatMap(v => v.nodes).slice(0, 4).map(n => `${n.target} ${n.any[0]?.message.slice(0, 120)}`).join(' ; ')}`);
  });
}
