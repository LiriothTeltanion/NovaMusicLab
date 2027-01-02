import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { expectNoNewFaults } from './support/faults';
import { pressEachControl } from './support/keyboard';
import { ONLY_BEFORE_A_RELEASE, WHOLE_ROUND } from './support/tier';
import { SCREENS, openScreen, prepareVisit, stayOffline, wakeWholePage } from './support/museum';

for (const screen of SCREENS) {
  test(`${screen} keeps its place when a control is pressed with the keyboard`, async ({ page }, testInfo) => {
    test.skip(!WHOLE_ROUND, ONLY_BEFORE_A_RELEASE);
    test.skip(testInfo.project.name !== 'desktop-chromium', 'A phone has no keyboard.');
    await stayOffline(page);
    await prepareVisit(page, { depth: 'deep-dive' });
    await openScreen(page, screen);
    await wakeWholePage(page);
    const { losesFocus, staysOpen } = await pressEachControl(page, 'main');
    expectNoNewFaults(testInfo, screen, { 'keyboard loses its place': losesFocus, 'Escape does not close': staysOpen });
  });
}

test('the header keeps its place when a control is pressed with the keyboard', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'A phone has no keyboard.');
  await stayOffline(page);
  await prepareVisit(page, { depth: 'deep-dive' });
  await openScreen(page, 'dashboard');
  const { pressed, losesFocus, staysOpen } = await pressEachControl(
    page, '[data-testid="museum-app-header"], [data-testid="expedition-console"]', true,
  );
  expect(pressed, 'the header has controls to press').toBeGreaterThan(5);
  expectNoNewFaults(testInfo, 'header', { 'keyboard loses its place': losesFocus, 'Escape does not close': staysOpen });
});

test('the medals say what the archive says', async ({ page }, testInfo) => {
  await stayOffline(page);
  await prepareVisit(page);
  await openScreen(page, 'achievements');
  await wakeWholePage(page);
  const medal = async (name: string) => (await page.locator('main :is(article, li, button)')
    .filter({ has: page.getByText(name, { exact: true }) }).first().innerText()).replace(/\s+/g, ' ');
  const nightOwl = await medal('Night Owl');
  const origins = await medal('Global Citizen');
  const { artist_origin_countries: countries } = JSON.parse(
    readFileSync(new URL('../src/data/music_dna_compiled.json', import.meta.url), 'utf8'),
  ) as { artist_origin_countries: unknown[] };
  expectNoNewFaults(testInfo, 'achievements', {
    'wrong figure': [
      ...(/\d ?%/.test(nightOwl) ? [] : [`Night Owl has no %: "${nightOwl}"`]),
      ...(new RegExp(`\\b${countries.length}\\b`).test(origins) ? [] : [`Global Citizen does not say ${countries.length}: "${origins}"`]),
    ],
  });
});
