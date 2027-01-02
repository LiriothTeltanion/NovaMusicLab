import { test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { expectNoNewFaults } from './support/faults';
import { INVENTORY_KINDS, takeInventory, type Inventory } from './support/inventory';
import { SCREENS, openScreen, prepareVisit, stayOffline, wakeWholePage, type Screen } from './support/museum';

/**
 * Everything the rooms of 223c921 showed, the last 1.6 before the redesign. Four
 * links are left out on purpose: they led to a singer who only shares part of
 * his name with a member of Bring Me the Horizon.
 */
const BASELINE = new URL('./baseline/museum-1.6.json', import.meta.url);
const before: Record<string, Inventory> = existsSync(BASELINE)
  ? JSON.parse(readFileSync(BASELINE, 'utf8')) as Record<string, Inventory>
  : {};

const VIEWS: [Screen, string][] = SCREENS.flatMap((screen): [Screen, string][] => screen === 'top'
  ? ['artists', 'albums', 'tracks', 'genres', 'years'].map(view => [screen, `?view=${view}`])
  : [[screen, '']]);

for (const [screen, view] of VIEWS) {
  const place = `${screen}${view}`;
  test(`${place} keeps everything version 1.6 had`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'The content is the same in every window size.');
    await stayOffline(page);
    await page.clock.setFixedTime(new Date('2026-11-03T12:00:00'));
    await prepareVisit(page, { depth: 'deep-dive' });
    await openScreen(page, screen, view);
    await wakeWholePage(page);
    const now = await takeInventory(page, screen === 'hero' ? '#root' : '[data-testid="museum-room-main"]');

    if (process.env.NML_E2E_INVENTORY === 'print') {
      for (const kind of INVENTORY_KINDS) {
        now[kind].forEach(value => process.stdout.write(`\nINVENTORY\t${place}\t${kind}\t${value}`));
      }
      return;
    }
    // "10.1" and "10.1%" are one figure: the sign can be a word of its own on the page.
    const same = (value: string) => value.replace(/%$/, '');
    const lost = (kind: keyof Inventory) => {
      const present = new Set(now[kind].map(same));
      return (before[place]?.[kind] ?? []).filter(value => !present.has(same(value)));
    };
    expectNoNewFaults(testInfo, place, {
      'lost figure': lost('figures'),
      'lost name': lost('names'),
      'lost link': lost('links'),
      'lost control': lost('controls'),
    });
  });
}
