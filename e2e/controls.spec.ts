import { test, type Page } from '@playwright/test';
import { expectNoNewFaults } from './support/faults';
import { SCREENS, openScreen, prepareVisit, stayOffline, wakeWholePage } from './support/museum';

const MOST_CONTROLS = 30;

/** Buttons that open, choose or switch something without leaving the page. One of each style is enough. */
const CHANGES_IN_PLACE = ['[aria-expanded]', '[aria-pressed]', '[aria-selected]', '[aria-haspopup]']
  .map(state => `button${state}:not([disabled]), [role="button"]${state}, [role="tab"]${state}`).join(', ');

/** In the header every panel floats over the page, so Escape has to close it. Inside a room most of them unfold in place. */
async function pressEachControl(page: Page, area: string, panelsFloat = false) {
  const marked = await page.evaluate(([scope, selector, most]) => {
    const kinds = new Set<string>();
    let count = 0;
    for (const element of document.querySelectorAll(scope)) {
      for (const control of element.querySelectorAll<HTMLElement>(selector)) {
        const kind = `${control.tagName} ${control.getAttribute('class')}`;
        if (count >= Number(most) || kinds.has(kind) || control.tabIndex < 0
          || !control.checkVisibility({ visibilityProperty: true })) continue;
        kinds.add(kind);
        control.setAttribute('data-e2e-control', String(count));
        count += 1;
      }
    }
    return count;
  }, [area, CHANGES_IN_PLACE, MOST_CONTROLS] as const);

  const losesFocus: string[] = [];
  const staysOpen: string[] = [];
  for (let index = 0; index < marked; index += 1) {
    const control = page.locator(`[data-e2e-control="${index}"]`);
    // An earlier press can have closed the part this one was in.
    if (await control.count() === 0 || !await control.isVisible()) continue;
    const name = (await control.evaluate(element => element.getAttribute('aria-label') ?? element.textContent ?? ''))
      .replace(/\s+/g, ' ').trim().slice(0, 60);
    const opensOverPage = await control.getAttribute('aria-haspopup') !== null
      || (panelsFloat && await control.getAttribute('aria-expanded') !== null);
    await control.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    if (await page.evaluate(() => document.activeElement === document.body || document.activeElement === null)) {
      losesFocus.push(`"${name}" after pressing it`);
    }
    if (!opensOverPage || await control.getAttribute('aria-expanded').catch(() => null) !== 'true') continue;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    if (await control.getAttribute('aria-expanded') === 'true') {
      staysOpen.push(`"${name}"`);
      await control.press('Enter');
    } else if (!await control.evaluate(element => element === document.activeElement)) {
      losesFocus.push(`"${name}" after Escape closes it`);
    }
  }
  return { losesFocus, staysOpen };
}

for (const screen of SCREENS) {
  test(`${screen} keeps its place when a control is pressed with the keyboard`, async ({ page }, testInfo) => {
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
  const { losesFocus, staysOpen } = await pressEachControl(
    page, '[data-testid="museum-app-header"], [data-testid="expedition-console"]', true,
  );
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
