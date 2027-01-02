import { test, type Page } from '@playwright/test';
import { expectNoNewFaults } from './support/faults';
import { SCREENS, openScreen, prepareVisit, stayOffline, wakeWholePage } from './support/museum';

const MOST_STOPS = 900;

interface KeyboardWalk {
  /** Controls that show nothing when the keyboard reaches them. */
  invisible: string[];
  /** Where the walk ended, when it never came out at the end of the page. */
  trapped: string[];
  /** Controls the Tab key skips. */
  unreached: string[];
}

/** Presses Tab from the top of the page to the end, as someone without a mouse does. */
async function walkWithTab(page: Page): Promise<KeyboardWalk> {
  await page.evaluate(() => {
    const look = (element: Element) => {
      const style = getComputedStyle(element);
      return [style.outlineStyle === 'none' ? '' : `${style.outlineWidth} ${style.outlineColor}`, style.boxShadow,
        style.borderColor, style.backgroundColor, style.color, style.textDecorationLine, style.opacity].join('|');
    };
    const stops = [...document.querySelectorAll<HTMLElement>(
      'a[href],button,input,select,textarea,summary,iframe,[tabindex]',
    )].filter(element => element.tabIndex >= 0 && !(element as HTMLButtonElement).disabled
      && !element.closest('[inert]') && element.checkVisibility({ visibilityProperty: true }));
    const before = new Map(stops.map(element => [element as Element, look(element)]));
    Object.assign(window, { __walk: { before, look, left: new Set(stops as Element[]) } });
    // The next Tab starts from where the focus last was, even after it is gone.
    const top = document.createElement('span');
    top.tabIndex = -1;
    document.body.prepend(top);
    top.focus();
    top.remove();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  const invisible = new Set<string>();
  let previous = '';
  let repeats = 0;
  let ended = false;
  for (let stop = 0; stop < MOST_STOPS && !ended; stop += 1) {
    await page.keyboard.press('Tab');
    const here = await page.evaluate(() => {
      const { __walk: walk } = window as unknown as {
        __walk: { before: Map<Element, string>; look: (element: Element) => string; left: Set<Element> };
      };
      const element = document.activeElement;
      if (!element || element === document.body || element === document.documentElement) return null;
      walk.left.delete(element);
      const label = (element.getAttribute('aria-label') ?? element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
      const key = `${element.tagName.toLowerCase()}.${(element.getAttribute('class') ?? '').split(/\s+/)[0]} "${label}"`;
      const known = walk.before.get(element);
      // A ring can be drawn on a child or on the box around the control.
      const around = [element, element.parentElement].some(item => item?.matches(':focus-within')
        && getComputedStyle(item).outlineStyle !== 'none' && Number.parseFloat(getComputedStyle(item).outlineWidth) > 0);
      // The browser itself marks the day, month or year that is being edited.
      const marksItself = element.tagName === 'IFRAME' || (element instanceof HTMLInputElement && element.type === 'date');
      return { key, quiet: !marksItself && !around && known !== undefined && walk.look(element) === known };
    });
    if (!here) {
      ended = true;
      break;
    }
    if (here.quiet) invisible.add(here.key);
    repeats = here.key === previous ? repeats + 1 : 0;
    previous = here.key;
    if (repeats > 20) break;
  }
  const unreached = await page.evaluate(() => {
    const { __walk: walk } = window as unknown as { __walk: { left: Set<Element> } };
    return [...walk.left].filter(element => element.isConnected && (element as HTMLElement).tabIndex >= 0
      && element.checkVisibility({ visibilityProperty: true })
      // One Tab stop per group of radio buttons is how browsers work.
      && !(element instanceof HTMLInputElement && element.type === 'radio'))
      .map(element => `${element.tagName.toLowerCase()}.${(element.getAttribute('class') ?? '').split(/\s+/)[0]} "${
        (element.getAttribute('aria-label') ?? element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50)}"`);
  });
  return { invisible: [...invisible], trapped: ended ? [] : [previous], unreached: ended ? unreached : [] };
}

/** Things that look clickable to a mouse and do not exist for a keyboard. */
async function mouseOnlyControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const control = 'a[href],button,input,select,textarea,label,summary,iframe,option,[tabindex],[role="button"],[role="link"]';
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter(element => getComputedStyle(element).cursor === 'pointer'
        && (!element.parentElement || getComputedStyle(element.parentElement).cursor !== 'pointer')
        && element.checkVisibility({ visibilityProperty: true })
        && !element.closest(control) && !element.querySelector(control))
      .map(element => `${element.tagName.toLowerCase()}.${(element.getAttribute('class') ?? '').split(/\s+/).slice(0, 2).join('.')} "${
        (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50)}"`);
  });
}

for (const screen of SCREENS) {
  test(`${screen} works without a mouse`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'A phone has no Tab key.');
    testInfo.setTimeout(90_000);
    await stayOffline(page);
    await prepareVisit(page, { depth: 'deep-dive' });
    await openScreen(page, screen);
    await wakeWholePage(page);

    const mouseOnly = await mouseOnlyControls(page);
    const walk = await walkWithTab(page);
    expectNoNewFaults(testInfo, screen, {
      'only works with a mouse': mouseOnly,
      'focus cannot be seen': walk.invisible,
      'keyboard gets stuck': walk.trapped,
      'keyboard cannot reach': walk.unreached,
    });
  });
}
