import { expect, test, type Page } from '@playwright/test';

async function visit(page: Page, route: string, lang = 'en', motion = 'static') {
  await page.route(url => url.protocol.startsWith('http') && url.hostname !== '127.0.0.1', route => route.abort());
  await page.addInitScript(({ lang, motion }) => {
    window.localStorage.setItem('nml_lang', lang);
    window.localStorage.setItem('nml_tour_seen', 'true');
    window.localStorage.setItem('nml_experience_depth', 'explore');
    if (motion && !window.localStorage.getItem('nml_motion_mode')) window.localStorage.setItem('nml_motion_mode', motion);
  }, { lang, motion });
  await page.goto('/#/' + route);
  await expect(page.locator('h1').first()).toBeVisible();
}

for (const lang of ['es', 'en', 'he'] as const) {
  test('one museum entrance in the first viewport · ' + lang, async ({ page }) => {
    await visit(page, '', lang);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const enter = page.locator('.nova-hero__cta--primary');
    await expect(enter).toHaveCount(1);
    await expect(enter).toBeInViewport({ ratio: 0.99 });
    await enter.click();
    await expect(page.locator('.nova-app-root')).toHaveAttribute('data-room', 'dashboard');
  });
}

test('the record starts once in calm, keeps its expressive loop and obeys static', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, 'eras', 'en', 'calm');
  const record = page.locator('.museum-chapter__turntable .museum-chapter__spin');
  await expect(record).toHaveCSS('animation-name', 'museum-chapter-spin');
  await expect(record).toHaveCSS('animation-iteration-count', '1');
  await page.evaluate(() => window.localStorage.setItem('nml_motion_mode', 'expressive'));
  await page.reload();
  await expect(record).toHaveCSS('animation-iteration-count', 'infinite');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(record).toHaveCSS('animation-name', 'none');
});

test('all five portraits survive blocked third-party images, with expressive motion by default', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '', 'es', '');
  const root = page.locator('.nova-app-root');
  await expect(root).toHaveAttribute('data-motion', 'expressive');
  const portraits = page.locator('.nova-hero__satellite img, .nova-hero__portrait img');
  await expect(portraits).toHaveCount(5);
  await expect.poll(() => portraits.evaluateAll(photos => photos.filter(node => {
    const image = node as HTMLImageElement;
    return image.complete && image.naturalWidth > 0 && new URL(image.currentSrc).origin === location.origin
      && getComputedStyle(image).opacity === '1';
  }).length)).toBe(5);
  await page.getByRole('link', { name: 'Créditos de las fotos' }).click();
  // Preserve the eighteen existing band/artist credit rows, and verify
  // the separate, additive section for the three reviewed musicians.
  const artists = page.locator('main > ul').nth(0);
  const members = page.locator('main > ul').nth(1);
  await expect(artists.locator('li')).toHaveCount(18);
  await expect(artists.locator('a[href^="https://creativecommons.org/licenses/"]')).toHaveCount(18);
  await expect(artists.locator('a[href^="https://commons.wikimedia.org/wiki/File:"]')).toHaveCount(18);
  await expect(members.locator('li')).toHaveCount(3);
  await expect(members.locator('li')).toContainText(['George Clarke', 'Winterhalter', 'Johnny Franck']);
  await expect(members.locator('a[href^="https://creativecommons.org/licenses/"]')).toHaveCount(3);
  await expect(members.locator('a[href^="https://commons.wikimedia.org/wiki/File:"]')).toHaveCount(3);
});

test('the expressive preview respects a stored Static choice and leaves saved Calm unchanged', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '', 'en', 'calm');
  const root = page.locator('.nova-app-root');
  await expect(root).toHaveAttribute('data-motion', 'calm');
  await page.goto('/?motion=expressive');
  await expect(root).toHaveAttribute('data-motion', 'expressive');
  expect(await page.evaluate(() => localStorage.getItem('nml_motion_mode'))).toBe('calm');
  await page.evaluate(() => localStorage.setItem('nml_motion_mode', 'static'));
  await page.reload();
  await expect(root).toHaveAttribute('data-motion', 'static');
});
