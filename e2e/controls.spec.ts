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

test('the night owl medal is a percentage', async ({ page }, testInfo) => {
  await stayOffline(page);
  await prepareVisit(page);
  await openScreen(page, 'achievements');
  await wakeWholePage(page);
  const medal = (await page.getByText('Night Owl', { exact: true }).locator('xpath=following-sibling::*[1]').innerText()).trim();
  expectNoNewFaults(testInfo, 'achievements', { 'wrong figure': /^\d+%$/.test(medal) ? [] : [`Night Owl says "${medal}" without %`] });
});
