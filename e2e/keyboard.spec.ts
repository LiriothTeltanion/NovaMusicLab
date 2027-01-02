import { test } from '@playwright/test';
import { expectNoNewFaults } from './support/faults';
import { mouseOnlyControls, walkWithTab } from './support/keyboard';
import { ONLY_BEFORE_A_RELEASE, WHOLE_ROUND } from './support/tier';
import { SCREENS, openScreen, prepareVisit, stayOffline, wakeWholePage } from './support/museum';

for (const screen of SCREENS) {
  test(`${screen} works without a mouse`, async ({ page }, testInfo) => {
    test.skip(!WHOLE_ROUND, ONLY_BEFORE_A_RELEASE);
    test.skip(testInfo.project.name !== 'desktop-chromium', 'A phone has no Tab key.');
    testInfo.setTimeout(90_000);
    await stayOffline(page);
    await prepareVisit(page, { depth: 'deep-dive' });
    await openScreen(page, screen);
    await wakeWholePage(page);

    const mouseOnly = await mouseOnlyControls(page);
    const walk = await walkWithTab(page);
    expectNoNewFaults(testInfo, screen, {
      'only works with a mouse': mouseOnly,
      'focus cannot be seen': walk.invisible,
      'keyboard gets stuck': walk.trapped,
      'keyboard cannot reach': walk.unreached,
    });
  });
}
