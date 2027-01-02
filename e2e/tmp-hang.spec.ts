import { expect, test } from '@playwright/test';
import { measureLayout } from './support/layout';
import { openScreen, prepareVisit, stayOffline } from './support/museum';

// Temporary: finds out what the page is doing when it stops answering.
const SCREEN = 'quality';
const [LANG, THEME, HIDE] = (process.env.HANG ?? 'he:daylight').split(':') as ['he', string, string | undefined];
for (let round = 0; round < 24; round += 1) {
  test(`round ${round}`, async ({ page }) => {
    test.setTimeout(70_000);
    await stayOffline(page);
    await prepareVisit(page, { lang: LANG, depth: 'deep-dive', theme: THEME || undefined });
    await openScreen(page, SCREEN);
    if (HIDE) await page.addStyleTag({ content: HIDE });
    let last = '';
    page.on('console', message => { if (message.text().startsWith('AT ')) last = message.text(); });
    const started = Date.now();
    const done = page.evaluate(async () => {
      for (let top = 0; top < document.documentElement.scrollHeight && top < 40_000; top += 675) {
        const near = [...document.querySelectorAll('[data-testid="museum-room-main"] section, [data-testid="museum-room-main"] table, [data-testid="museum-room-main"] h2, [data-testid="museum-room-main"] h3')]
          .filter(item => { const box = item.getBoundingClientRect(); return box.bottom > 0 && box.top < window.innerHeight; }).map(item => `${item.tagName}:${(item.textContent ?? '').slice(0, 24)}`).slice(-4).join(' / ');
        console.log(`AT ${top} of ${document.documentElement.scrollHeight} ${near}`);
        window.scrollTo({ top, behavior: 'instant' });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
    }).then(() => true, () => false);
    const finished = await Promise.race([done, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 12_000))]);
    process.stdout.write(`\nHANG | ${round} | ${finished ? 'fine' : 'STUCK'} | ${Date.now() - started} ms`);
    if (finished) { await measureLayout(page); return; }
    process.stdout.write(`\nHANG | ${round} | last ${last}`);
    expect(finished).toBe(true);
  });
}
