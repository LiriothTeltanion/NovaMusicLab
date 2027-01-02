import { expect, test } from '@playwright/test';
import { prepareVisit, stayOffline } from './support/museum';

// Temporary: what is on the page when a room does not open.
const describePage = () => {
  const main = document.querySelector('[data-testid="museum-room-main"]');
  return JSON.stringify({
    hash: window.location.hash, room: document.querySelector('.nova-app-root')?.getAttribute('data-room'),
    h1: [...document.querySelectorAll('h1')].map(item => item.textContent), children: main?.children.length,
    styles: [...(main?.children ?? [])].map(item => `${item.tagName}.${item.className}|${item.getAttribute('style')}|${(item.textContent ?? '').slice(0, 90)}`),
  });
};
for (const motion of ['static', 'calm'] as const) {
  for (let round = 0; round < 12; round += 1) {
    test(`${motion} ${round}`, async ({ page }, testInfo) => {
      await stayOffline(page);
      await prepareVisit(page, { motion });
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      // Kevin's own archive, with no import at all: open one room and leave it as soon as it shows.
      await page.goto('/#/dashboard');
      await page.getByTestId('museum-room-main').waitFor();
      await page.evaluate(() => { window.location.hash = '#/compare-museums'; });
      const heading = page.getByRole('heading', { name: 'Parallel Museums' });
      const arrived = await heading.waitFor({ timeout: 8_000 }).then(() => true, () => false);
      process.stdout.write(`\nSWITCH | ${testInfo.project.name} | ${motion} | ${round} | ${arrived ? 'fine' : `STUCK ${await page.evaluate(describePage)} ${errors.join(';')}`}`);
      if (!arrived) {
        await page.evaluate(() => { window.location.hash = '#/eras'; });
        await page.waitForTimeout(3_000);
        process.stdout.write(`\nSWITCH | after another room | ${await page.evaluate(describePage)}`);
      }
      expect(arrived).toBe(true);
    });
  }
}
