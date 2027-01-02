import { expect, test } from '@playwright/test';
import { measureLayout } from './support/layout';
import { openScreen, prepareVisit, stayOffline, wakeWholePage } from './support/museum';

// Temporary: finds out what the page is doing when it stops answering.
const SCREEN = (process.env.HANG_SCREEN ?? 'quality') as 'quality';
const LANG = (process.env.HANG_LANG ?? 'he') as 'he';
for (let round = 0; round < 24; round += 1) {
  test(`round ${round}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium');
    test.setTimeout(70_000);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Debugger.enable');
    const scripts = new Map<string, string>();
    cdp.on('Debugger.scriptParsed', ({ scriptId, url }) => scripts.set(scriptId, url.split('/').pop() ?? ''));
    await stayOffline(page);
    await prepareVisit(page, { lang: LANG, depth: 'deep-dive', theme: LANG === 'he' ? 'daylight' : undefined });
    await openScreen(page, SCREEN);
    const started = Date.now();
    const done = wakeWholePage(page).then(() => true, () => false);
    const finished = await Promise.race([done, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 20_000))]);
    process.stdout.write(`\nHANG | ${round} | ${finished ? 'fine' : 'STUCK'} | ${Date.now() - started} ms`);
    if (finished) { await measureLayout(page); return; }
    for (let sample = 0; sample < 4; sample += 1) {
      const paused = new Promise<string>(resolve => {
        cdp.once('Debugger.paused', ({ callFrames }) => resolve(callFrames.slice(0, 12).map(frame =>
          `${frame.functionName || '(anonymous)'}@${scripts.get(frame.location.scriptId) ?? ''}:${frame.location.lineNumber + 1}:${frame.location.columnNumber ?? 0}`).join(' < ')));
      });
      void cdp.send('Debugger.pause').catch(() => undefined);
      const stack = await Promise.race([paused, new Promise<string>(resolve => setTimeout(() => resolve('no answer: not in a script'), 5_000))]);
      process.stdout.write(`\nHANG | ${round} | sample ${sample} | ${stack}`);
      await Promise.race([cdp.send('Debugger.resume').catch(() => undefined), new Promise(resolve => setTimeout(resolve, 1_500))]);
    }
    const where = await Promise.race([page.evaluate(() => `${window.scrollY} of ${document.documentElement.scrollHeight}, ${document.visibilityState}`), new Promise<string>(resolve => setTimeout(() => resolve('no answer'), 4_000))]);
    process.stdout.write(`\nHANG | ${round} | at ${where}`);
    expect(finished).toBe(true);
  });
}
