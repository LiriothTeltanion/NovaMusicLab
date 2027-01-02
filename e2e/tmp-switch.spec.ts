import { test } from '@playwright/test';

// Temporary: what is on the page when a room does not open after an import and a reload.
const describePage = () => {
  const main = document.querySelector('[data-testid="museum-room-main"]');
  return JSON.stringify({
    hash: window.location.hash, room: document.querySelector('.nova-app-root')?.getAttribute('data-room'),
    h1: [...document.querySelectorAll('h1')].map(item => item.textContent),
    parts: [...(main?.children ?? [])].map(item => `${item.tagName}|${item.getAttribute('style')}|${item.children.length}|${(item.textContent ?? '').slice(0, 120)}`),
    dialogs: [...document.querySelectorAll('[role="dialog"]')].map(item => item.getAttribute('aria-label')),
  });
};
for (let round = 0; round < 24; round += 1) {
  test(`journey ${round}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(`page: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text().slice(0, 200)); });
    page.on('requestfailed', request => errors.push(`failed: ${request.url().slice(-60)} ${request.failure()?.errorText}`));
    await page.addInitScript(() => {
      window.localStorage.setItem('nml_lang', 'en');
      window.localStorage.setItem('nml_tour_seen', 'true');
      window.localStorage.setItem('nml_motion_mode', 'static');
    });
    await page.goto('/#/upload');
    await page.getByRole('textbox', { name: 'Museum name' }).fill('Danny Muse');
    await page.locator('input[type="file"][accept*=".csv"]').first().setInputFiles({
      name: 'danny-lastfm.csv', mimeType: 'text/csv',
      buffer: Buffer.from('Bring Me The Horizon,Sempiternal,Shadow Moses,01 Jan 2026 10:00\nSleep Token,Take Me Back to Eden,The Summoning,02 Jan 2026 11:00\nThe Midnight,Endless Summer,Sunset,03 Jan 2026 12:00'),
    });
    await page.waitForURL(/#\/dashboard$/);
    await page.getByText('Archive saved locally in this browser.').waitFor();
    await page.reload();
    await page.getByText(/last analysis was restored automatically/i).waitFor();
    errors.length = 0;
    await page.goto('/#/compare-museums');
    const arrived = await page.getByRole('heading', { name: 'Parallel Museums' }).waitFor({ timeout: 7_000 }).then(() => true, () => false);
    process.stdout.write(`\nSWITCH | ${round} | ${arrived ? 'fine' : `STUCK ${await page.evaluate(describePage)} ERRORS ${errors.join(' ; ')}`}`);
    if (!arrived) {
      await page.evaluate(() => { window.location.hash = '#/eras'; });
      await page.waitForTimeout(3_000);
      process.stdout.write(`\nSWITCH | then eras | ${await page.evaluate(describePage)}`);
    }
  });
}
