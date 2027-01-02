import { expect, test } from '@playwright/test';
import { expectNoNewFaults } from './support/faults';
import { whatMoves, whatNeverRests } from './support/motion';
import { ONLY_BEFORE_A_RELEASE, WHOLE_ROUND } from './support/tier';
import { SCREENS, openScreen, prepareVisit, stayOffline, wakeWholePage, waitForScreen } from './support/museum';

test.use({ reducedMotion: 'no-preference' });

for (const screen of SCREENS) {
  test(`${screen} is a still picture when the visitor asks for no motion`, async ({ page }, testInfo) => {
    test.skip(!WHOLE_ROUND, ONLY_BEFORE_A_RELEASE);
    test.skip(testInfo.project.name !== 'desktop-chromium', 'The motion rules do not depend on the window size.');
    testInfo.setTimeout(75_000);
    await stayOffline(page);

    // Switching off what is already moving is harder than starting still.
    await prepareVisit(page, { motion: 'expressive' });
    await openScreen(page, screen);
    await wakeWholePage(page);
    const root = page.locator('.nova-app-root');
    const control = page.getByTestId('motion-mode-control');
    for (let press = 0; press < 2 && await root.getAttribute('data-motion') !== 'static'; press += 1) {
      await control.evaluate(element => (element as HTMLButtonElement).click());
    }
    await expect(root).toHaveAttribute('data-motion', 'static');
    const afterSwitching = await whatNeverRests(page);

    await page.reload();
    await waitForScreen(page, screen);
    await expect(root).toHaveAttribute('data-motion', 'static');
    await wakeWholePage(page);
    await page.waitForTimeout(600);
    const withStaticMode = await whatNeverRests(page);

    // The system setting wins over a saved lively mode.
    await page.evaluate(() => window.localStorage.setItem('nml_motion_mode', 'expressive'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await waitForScreen(page, screen);
    await expect(page.locator('.nova-app-root')).toHaveAttribute('data-motion', 'static');
    await wakeWholePage(page);
    await page.waitForTimeout(600);
    const withSystemSetting = await whatNeverRests(page);

    expectNoNewFaults(testInfo, screen, {
      'keeps moving after switching to static': afterSwitching,
      'moves in static mode': withStaticMode,
      'moves with reduced motion': withSystemSetting,
    });
  });
}

test('the three motion modes are three different experiences', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'The motion rules do not depend on the window size.');
  await stayOffline(page);
  await prepareVisit(page, { motion: 'expressive' });
  await openScreen(page, 'dashboard');
  const control = page.getByTestId('motion-mode-control');
  const root = page.locator('.nova-app-root');

  await expect(root).toHaveAttribute('data-motion', 'expressive');
  expect(await whatMoves(page), 'expressive mode should be alive').not.toEqual([]);

  const modes = new Set<string | null>(['expressive']);
  for (let press = 0; press < 2; press += 1) {
    await control.evaluate(element => (element as HTMLButtonElement).click());
    modes.add(await root.getAttribute('data-motion'));
  }
  expect([...modes].sort()).toEqual(['calm', 'expressive', 'static']);
});
