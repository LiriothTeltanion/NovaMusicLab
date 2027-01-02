import { expect, test, type Page } from '@playwright/test';
import { expectNoNewFaults } from './support/faults';
import { SCREENS, openScreen, prepareVisit, stayOffline, wakeWholePage, waitForScreen } from './support/museum';

test.use({ reducedMotion: 'no-preference' });

/** Watches the page for a second and names whatever keeps moving without the visitor touching it. */
async function whatMoves(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const name = (element: Element | null | undefined) => {
      if (!element) return 'the page';
      const classes = (element.getAttribute('class') ?? '').trim().split(/\s+/).slice(0, 3).join('.');
      const owner = element.closest('[data-testid]')?.getAttribute('data-testid');
      return `${element.tagName.toLowerCase()}${classes ? `.${classes}` : ''}${owner ? ` in ${owner}` : ''}`;
    };
    const moving = new Map<string, number>();
    const observer = new MutationObserver(records => {
      for (const record of records) {
        const key = `${name(record.target as Element)} changes its ${record.attributeName}`;
        moving.set(key, (moving.get(key) ?? 0) + 1);
      }
    });
    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['style', 'transform', 'd', 'cx', 'cy', 'r', 'x', 'y', 'points', 'stroke-dashoffset'],
    });
    let frames = 0;
    const realRequest = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => {
      frames += 1;
      return realRequest(callback);
    };
    await new Promise(resolve => window.setTimeout(resolve, 1_000));
    window.requestAnimationFrame = realRequest;
    observer.disconnect();

    const endless = document.getAnimations()
      .filter(animation => animation.playState === 'running'
        && animation.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY)
      .map(animation => {
        const effect = animation.effect as KeyframeEffect;
        const label = animation instanceof CSSAnimation ? animation.animationName : 'script animation';
        return `${name(effect.target)}${effect.pseudoElement ?? ''} repeats ${label}`;
      });
    const changing = [...moving].filter(([, times]) => times > 3).map(([key]) => key);
    // Two or three frames can be a late layout. Ten in a second is a loop.
    return [...new Set([...endless, ...changing, ...(frames > 10 ? [`a drawing loop runs (${frames} frames in a second)`] : [])])];
  });
}

/** Charts draw themselves once and bars fill up once. Only what never comes to rest is a fault. */
async function whatNeverRests(page: Page): Promise<string[]> {
  let moving: string[] = [];
  for (let look = 0; look < 4; look += 1) {
    moving = await whatMoves(page);
    if (moving.length === 0) break;
  }
  return moving;
}

for (const screen of SCREENS) {
  test(`${screen} is a still picture when the visitor asks for no motion`, async ({ page }, testInfo) => {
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
