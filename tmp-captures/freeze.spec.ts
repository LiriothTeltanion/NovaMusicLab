import { test } from '@playwright/test';
import { openScreen, prepareVisit, stayOffline } from './support/museum';

// Temporary: which of the two line-breaking styles freezes the room in Hebrew on a light theme.
const style = process.env.FREEZE_STYLE ?? '';
for (let round = 0; round < 40; round += 1) {
  test(`round ${round}`, async ({ page }) => {
    test.setTimeout(60_000);
    await stayOffline(page);
    await prepareVisit(page, { lang: 'he', depth: 'deep-dive', theme: 'daylight' });
    await openScreen(page, 'quality');
    if (style) await page.addStyleTag({ content: style });
    const walk = page.evaluate(async () => {
      for (let top = 0; top < document.documentElement.scrollHeight && top < 40_000; top += 675) {
        window.scrollTo({ top, behavior: 'instant' });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
    }).then(() => true, () => false);
    const finished = await Promise.race([walk, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 12_000))]);
    process.stdout.write(`\nFAULT | freeze | ${finished ? 'fine' : 'STUCK'}`);
  });
}
