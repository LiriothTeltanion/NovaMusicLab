import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  AROUND_MIDNIGHT, AWKWARD_NAMES, ONE_SONG, SHARED_TASTE, enterWithOwnArchive, kevinsFigures,
} from './support/archives';
import { expectNoNewFaults } from './support/faults';
import {
  SCREENS, moveToScreen, openScreen, prepareVisit, readStrings, stayOffline, wakeWholePage, watchProblems, type Screen,
} from './support/museum';
import { ONLY_BEFORE_A_RELEASE, WHOLE_ROUND } from './support/tier';

const onPhone = (testInfo: TestInfo) => testInfo.project.name === 'mobile-chromium';

const BROKEN_VALUE = /\b(?:undefined|NaN|Infinity|Invalid Date)\b|\[object \w+\]|\[native code\]/;

/** This room exists to put Kevin's public museum next to the visitor's, and says so. */
const SHOWS_KEVIN_ON_PURPOSE: ReadonlySet<Screen> = new Set(['museums']);

/** The list of past versions talks about Kevin's museum openly, so a visitor cannot take it for theirs. */
async function withoutReleaseHistory(page: Page) {
  await page.evaluate(() => document.querySelectorAll('.nova-release-story').forEach(story => story.remove()));
}

/** Sentences that are only true of Kevin's eleven years. */
const KEVINS_STORY = /2015\s*(?:[-–—]|to|a|through|until)\s*2026|\b11 (?:years|años)\b|11 שנים|Lirioth|Novareign|Teltanion/i;

/** "Explore Kevin's museum or build yours" says whose it is. */
const NAMES_KEVIN = /\bKevin\b|^(?:✧ )?LIRIOTH TELTANION(?: ✧)?$|signature/i;

test('a visitor never reads Kevin\'s numbers as their own', async ({ page }, testInfo) => {
  test.skip(onPhone(testInfo) && !WHOLE_ROUND, ONLY_BEFORE_A_RELEASE);
  testInfo.setTimeout(240_000);
  await stayOffline(page);
  await enterWithOwnArchive(page, SHARED_TASTE);
  const figures = kevinsFigures();
  const numbers: string[] = [];
  const story: string[] = [];
  const views: [Screen, string][] = SCREENS.map(screen => [screen, '']);
  views.push(
    ['top', '?view=artists&artist=Bring+Me+the+Horizon'],
    ['top', '?view=albums'],
    ['top', '?view=tracks'],
    ['top', '?view=genres'],
    ['top', '?view=years'],
    ['artist', '?artist=Deafheaven'],
  );
  for (const [screen, view] of views) {
    if (SHOWS_KEVIN_ON_PURPOSE.has(screen)) continue;
    await moveToScreen(page, screen, view);
    await wakeWholePage(page);
    await withoutReleaseHistory(page);
    for (const { text } of await readStrings(page, '#root')) {
      const figure = figures.find(({ written }) => written.some(value =>
        new RegExp(`(?<![\\d.,])${value.replace('.', '\\.')}(?![\\d]|[.,]\\d)`).test(text)));
      if (figure) numbers.push(`${screen}${view}: ${figure.meaning} in "${text.slice(0, 120)}"`);
      if (KEVINS_STORY.test(text) && !NAMES_KEVIN.test(text)) story.push(`${screen}${view}: "${text.slice(0, 140)}"`);
    }
    // A card can say "11" in one line and "years" in the next.
    const wholeText = (await page.locator('#root').innerText()).replace(/\s+/g, ' ');
    const split = wholeText.match(/.{0,40}\b11 years\b.{0,40}/gi) ?? [];
    split.forEach(text => story.push(`${screen}${view}: "${text.trim()}"`));
  }
  expectNoNewFaults(testInfo, 'visitor', {
    'shows Kevin\'s figure': [...new Set(numbers)],
    'tells Kevin\'s story': [...new Set(story)],
  });
});

test('correcting a genre does not turn Kevin\'s archive into the visitor\'s', async ({ page }, testInfo) => {
  await stayOffline(page);
  await prepareVisit(page, { depth: 'deep-dive' });
  await openScreen(page, 'quality');
  const studio = page.getByTestId('genre-tagging-studio');
  const candidate = studio.getByTestId('genre-candidate-list').getByRole('button').first();
  const artist = await candidate.innerText();
  await candidate.click();
  await studio.locator('#genre-primary-family').selectOption({ index: 1 });
  await studio.getByRole('button', { name: 'Save local correction' }).click();
  // The list starts with the artists that need a genre, so a corrected one leaves it.
  await expect(candidate).not.toHaveText(artist, { useInnerText: true });

  await moveToScreen(page, 'hero');
  await wakeWholePage(page);
  const claims = (await readStrings(page, '#root')).map(({ text }) => text)
    .filter(text => /\byour archive\b|\bpersonal archive\b/i.test(text));
  expectNoNewFaults(testInfo, 'hero', { 'tells Kevin\'s story': claims.map(text => `after a genre correction: "${text.slice(0, 120)}"`) });
});

for (const [name, csv] of [['one song', ONE_SONG], ['awkward names', AWKWARD_NAMES]] as const) {
  test(`every screen opens with an archive of ${name}`, async ({ page }, testInfo) => {
    test.skip(onPhone(testInfo), 'What a room does with the data does not depend on the window size.');
    test.skip(name === 'one song' && !WHOLE_ROUND, ONLY_BEFORE_A_RELEASE);
    testInfo.setTimeout(180_000);
    await stayOffline(page);
    await enterWithOwnArchive(page, csv);
    const faults: string[] = [];
    for (const screen of SCREENS) {
      const problems = watchProblems(page);
      const opened = await moveToScreen(page, screen, '', 3_000).then(() => true, () => false);
      if (!opened) {
        faults.push(`${screen}: does not open`);
        // The archive is saved in the browser, so a fresh start keeps it.
        await page.goto('about:blank');
        await openScreen(page, 'upload').catch(() => undefined);
      } else {
        await wakeWholePage(page);
        const strings = await readStrings(page, '#root');
        strings.filter(({ text }) => BROKEN_VALUE.test(text))
          .forEach(({ text }) => faults.push(`${screen}: shows "${text.slice(0, 100)}"`));
      }
      problems.filter(problem => problem.startsWith('crash') || problem.includes('ErrorBoundary'))
        .slice(0, 1).forEach(problem => faults.push(`${screen}: ${problem.slice(0, 200)}`));
    }
    expectNoNewFaults(testInfo, name, { 'room breaks': [...new Set(faults)] });
  });
}

test('a play has the date it had where the visitor lives', async ({ browser }, testInfo) => {
  test.skip(onPhone(testInfo) && !WHOLE_ROUND, ONLY_BEFORE_A_RELEASE);
  testInfo.setTimeout(120_000);
  const wrong: string[] = [];
  let datesSeen = 0;
  for (const timezoneId of ['Asia/Jerusalem', 'America/Los_Angeles', 'Pacific/Auckland']) {
    const context = await browser.newContext({ timezoneId, serviceWorkers: 'block' });
    const page = await context.newPage();
    await stayOffline(page);
    await enterWithOwnArchive(page, AROUND_MIDNIGHT);
    const inThisPlace = new Intl.DateTimeFormat('en-US', { timeZone: timezoneId, day: 'numeric' });
    const days = [Date.UTC(2024, 2, 15, 0, 10), Date.UTC(2024, 2, 15, 23, 50)].map(moment => inThisPlace.format(moment));
    for (const screen of ['dashboard', 'pulse', 'obsessions', 'achievements', 'timecapsule'] as const) {
      await moveToScreen(page, screen);
      await wakeWholePage(page);
      const dates = new Set((await readStrings(page, '#root')).flatMap(({ text }) =>
        text.match(/\b(?:Mar(?:ch)? \d{1,2}(?:, 2024)?|2024-03-\d{2})\b/g) ?? []));
      datesSeen += dates.size;
      for (const date of dates) {
        const day = String(Number(date.replace(/,? ?2024-?(03-)?/, '').match(/\d+/)?.[0]));
        if (!days.includes(day)) wrong.push(`${screen}: says ${date} in ${timezoneId}, where the plays are from March ${days.join(' and ')}`);
      }
    }
    await context.close();
  }
  expectNoNewFaults(testInfo, 'dates', { 'wrong date': wrong });
  expect(datesSeen, 'the museum shows the dates of the plays').toBeGreaterThan(0);
});

test.describe('without a connection', () => {
  test.use({ serviceWorkers: 'allow' });

  test('the museum opens again after one visit', async ({ page, context }, testInfo) => {
    await prepareVisit(page);
    await openScreen(page, 'dashboard');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await openScreen(page, 'dashboard');
    await page.waitForTimeout(1_000);

    await context.setOffline(true);
    const reopened = await page.reload()
      .then(() => expect(page.locator('h1').first()).toBeVisible({ timeout: 8_000 }))
      .then(() => [], (error: Error) => [`the page stays empty: ${error.message.split('\n')[0]}`]);
    expectNoNewFaults(testInfo, 'offline', { 'does not open offline': reopened });
  });
});
