import { expect, test } from '@playwright/test';

test('the studio viewer supports comparison, pause, keyboard close and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('nml_lang', 'en');
    localStorage.setItem('nml_tour_seen', 'true');
  });
  await page.goto('/?media=local&motion=expressive#/artist-identity');
  const opener = page.getByRole('button', { name: /Inspect artwork/ });
  await opener.click();
  const dialog = page.getByRole('dialog').filter({ has: page.locator('.nml-case__stage') });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.nml-dial')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(dialog).toHaveAttribute('data-pause', 'true');
  await expect.poll(() => dialog.locator('svg').first().evaluate(el =>
    el.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length,
  )).toBe(0);
  await dialog.getByRole('button', { name: 'Original drawing' }).click();
  await expect(page.locator('.nml-case')).toHaveAttribute('data-design', 'classic');
  await dialog.getByRole('button', { name: 'Studio', exact: true }).click();
  await expect(page.locator('.nml-case')).toHaveAttribute('data-design', 'studio');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await opener.click();
  await expect(dialog.locator('.nml-case__pause')).not.toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).not.toBeVisible();
});
