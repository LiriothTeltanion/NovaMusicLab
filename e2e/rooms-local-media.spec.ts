import { expect, test } from '@playwright/test';

test('local media starts before the museum, survives reload, and allows local portraits', async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nml_lang', 'en');
    localStorage.setItem('nml_tour_seen', 'true');
    document.addEventListener('securitypolicyviolation', event => {
      document.documentElement.dataset.cspViolation = event.blockedURI;
    });
  });
  const thirdParty: string[] = [];
  await page.route('**/*', async route => {
    const url = route.request().url();
    if (/^https?:/.test(url) && new URL(url).origin !== new URL(baseURL!).origin) {
      thirdParty.push(url);
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.goto('/?media=local');
  await expect(page.locator('html')).toHaveAttribute('data-media-policy', 'local');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /frame-src 'none'/);
  await expect(page.getByTestId('hero-first-viewport')).toBeVisible();

  await expect.poll(() => page.locator('.nova-hero__satellite img, .nova-hero__portrait img').evaluateAll(images =>
    images.filter(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0).length,
  )).toBe(5);

  expect(await page.locator('html').getAttribute('data-csp-violation')).toBeNull();
  // A direct CDN URL is rejected before a network request is sent.
  const blocked = await page.evaluate(async () => {
    try { await fetch('https://example.test/probe'); return false; } catch { return true; }
  });
  expect(blocked).toBe(true);

  await page.goto('/#/eras');
  await expect(page.locator('html')).toHaveAttribute('data-media-policy', 'local');
  await expect(page.getByTestId('era-issue')).toBeVisible();
  await expect(page.getByTestId('era-poster')).toBeVisible();
  await expect(page.locator('.artist-record').first()).toBeVisible();
  expect(thirdParty).toEqual([]);
  await page.waitForTimeout(300);
  expect(await page.locator('html').getAttribute('data-csp-violation')).toBeNull();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1);
});

test('audio lab retains the local file boundary and synthetic comparison controls', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nml_lang', 'en');
    localStorage.setItem('nml_tour_seen', 'true');
  });
  await page.goto('/?media=local#/audio-lab');
  await expect(page.getByText('Not run')).toHaveCount(4);
  await expect(page.getByText('The file is not uploaded', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try a synthetic track' })).toBeVisible();
  await expect(page.locator('button').filter({ hasText: 'Choose audio' })).toBeVisible();
  await page.getByRole('button', { name: 'Try a synthetic track' }).click();
  await expect(page.getByRole('heading', { name: 'Synthetic track', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Put another track beside it' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Clear file' })).toBeVisible();
  // A deterministic, non-musical PCM test tone; no remote or licensed music.
  const rate = 22_050;
  const frames = rate * 2;
  const wav = Buffer.alloc(44 + frames * 2);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(frames * 2, 40);
  for (let index = 0; index < frames; index++) {
    wav.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * index / rate) * 3_000), 44 + index * 2);
  }
  await page.locator('.audio-lab__comparison input[type=file]').setInputFiles({
    name: 'synthetic-reference-with-a-long-name.wav',
    mimeType: 'audio/wav',
    buffer: wav,
  });
  const measured = page.locator('.audio-lab__comparison tbody tr');
  await expect.poll(() => measured.count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, window.innerWidth))).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1);
});

test('restoring a synthetic visitor archive keeps the notice within the real viewport', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nml_lang', 'he');
    localStorage.setItem('nml_tour_seen', 'true');
    localStorage.setItem('nml_experience_depth', 'deep-dive');
  });
  await page.goto('/?media=local#/upload');
  const fixture = 'Lantern Harbor,Low Tide Signals,Breakwater,01 Mar 2024 10:00\nPaper Satellites,Orbit Drafts,Fold One,02 Mar 2024 11:00';
  await page.locator('input[type="file"][accept*=".csv"]').first().setInputFiles({
    name: 'visitor-layout-fixture.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(fixture),
  });
  await expect(page.getByTestId('persistence-notice')).toHaveAttribute('data-notice-tone', 'success');
  await page.goto('/?media=local&restored=1#/dashboard');
  const toast = page.locator('.nova-restore-toast').first();
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCSS('position', 'fixed');
  expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, window.innerWidth))).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1);
  await page.goto('/?media=local&restored=2#/spotify-vs-lastfm');
  await expect(page.getByTestId('source-reconciliation-waterfall')).toBeVisible();
  expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, window.innerWidth))).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1);
});
