import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { expectNoNewFaults } from './support/faults';
import { foreignStrings } from './support/languages';
import { measureLayout } from './support/layout';
import { newSmallText } from './support/smallText';
import { ONLY_BEFORE_A_RELEASE, WHOLE_ROUND } from './support/tier';
import {
  LANGS, SCREENS, openScreen, prepareVisit, readStrings, stayOffline, wakeWholePage, watchProblems,
} from './support/museum';

const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Words a program prints by mistake when a value is missing. */
const BROKEN_VALUE = /\b(?:undefined|NaN|Infinity|Invalid Date|null)\b|\[object \w+\]|\[native code\]/;

async function accessibilityFaults(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA_TAGS).analyze();
  return violations.map(({ id, help, nodes }) => `${id}: ${help} (${nodes.length}, first ${nodes[0].target.join(' ')})`);
}

/** The number in the room menu and the one in the room header name the same chapter. */
async function chapterNumberFaults(page: Page) {
  const numbers = await page.evaluate(() => {
    const menu = document.querySelector('[data-testid="museum-sidebar"] [aria-current="page"] [data-ordinal]');
    const header = document.querySelector('[data-testid="museum-chapter"] .museum-chapter__footer bdi');
    return {
      menu: menu ? Number(menu.getAttribute('data-ordinal')) : null,
      header: header ? Number.parseInt(header.textContent ?? '', 10) : null,
    };
  });
  return numbers.menu !== null && numbers.header !== null && numbers.menu !== numbers.header
    ? [`the menu says ${numbers.menu} and the header says ${numbers.header}`]
    : [];
}

/** 360 pixels is still the most common narrow phone. Nothing may stick out there either. */
async function onNarrowPhone(page: Page, project: string): Promise<Record<string, string[]>> {
  if (project !== 'mobile-chromium') return {};
  await page.setViewportSize({ width: 360, height: 780 });
  await page.waitForTimeout(150);
  const { overflow } = await measureLayout(page);
  return { 'wider than a 360 pixel phone': overflow > 0 ? [`${overflow}px`] : [] };
}

for (const [index, screen] of SCREENS.entries()) {
  for (const lang of LANGS) {
    test(`${screen} reads well in ${lang}`, async ({ page }, testInfo) => {
      const turn = testInfo.project.name === 'mobile-chromium' ? index + 1 : index;
      test.skip(!WHOLE_ROUND && lang !== LANGS[turn % LANGS.length], ONLY_BEFORE_A_RELEASE);
      // Hebrew visits in a light theme, so every screen is seen dark and light.
      const theme = lang === 'he' ? 'daylight' : undefined;
      const problems = watchProblems(page);
      await stayOffline(page);
      await prepareVisit(page, { lang, theme, depth: 'deep-dive' });
      await openScreen(page, screen);

      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'he' ? 'rtl' : 'ltr');
      await expect(page.locator('h1')).toHaveCount(1);

      await wakeWholePage(page);
      const strings = await readStrings(page);
      const layout = await measureLayout(page);

      expectNoNewFaults(testInfo, `${screen} ${lang}`, {
        'browser problem': problems,
        'broken value': strings.filter(({ text }) => BROKEN_VALUE.test(text)).map(({ text }) => text.slice(0, 120)),
        'another language': foreignStrings(strings, lang),
        'wider than the window': layout.overflow > 0 ? [`${layout.overflow}px`] : [],
        'text too small': newSmallText(`${testInfo.project.name} ${screen}`, lang, layout.tiny),
        'text cut off': layout.cut,
        ...await onNarrowPhone(page, testInfo.project.name),
        'chapter number': await chapterNumberFaults(page),
        accessibility: lang === 'es' ? [] : await accessibilityFaults(page),
      });
    });
  }
}
