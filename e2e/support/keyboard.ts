import type { Page } from '@playwright/test';

const MOST_STOPS = 900;

export interface KeyboardWalk {
  /** Controls that show nothing when the keyboard reaches them. */
  invisible: string[];
  /** Where the walk ended, when it never came out at the end of the page. */
  trapped: string[];
  /** Controls the Tab key skips. */
  unreached: string[];
}

/** Presses Tab from the top of the page to the end, as someone without a mouse does. */
export async function walkWithTab(page: Page): Promise<KeyboardWalk> {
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
export async function mouseOnlyControls(page: Page): Promise<string[]> {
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

const MOST_CONTROLS = 30;

/** Buttons that open, choose or switch something without leaving the page. One of each style is enough. */
const CHANGES_IN_PLACE = ['[aria-expanded]', '[aria-pressed]', '[aria-selected]', '[aria-haspopup]']
  .map(state => `button${state}:not([disabled]), [role="button"]${state}, [role="tab"]${state}`).join(', ');

/** In the header every panel floats over the page, so Escape has to close it. Inside a room most of them unfold in place. */
export async function pressEachControl(page: Page, area: string, panelsFloat = false) {
  const marked = await page.evaluate(([scope, selector, most]) => {
    const kinds = new Set<string>();
    let count = 0;
    for (const element of document.querySelectorAll(scope)) {
      for (const control of element.querySelectorAll<HTMLElement>(selector)) {
        const kind = `${control.tagName} ${control.getAttribute('class')}`;
        if (count >= Number(most) || kinds.has(kind) || control.tabIndex < 0
          || !control.checkVisibility({ visibilityProperty: true })) continue;
        kinds.add(kind);
        control.setAttribute('data-e2e-control', String(count));
        count += 1;
      }
    }
    return count;
  }, [area, CHANGES_IN_PLACE, MOST_CONTROLS] as const);

  let pressed = 0;
  const losesFocus: string[] = [];
  const staysOpen: string[] = [];
  for (let index = 0; index < marked; index += 1) {
    const control = page.locator(`[data-e2e-control="${index}"]`);
    // An earlier press can have closed the part this one was in.
    if (await control.count() === 0 || !await control.isVisible()) continue;
    const name = (await control.evaluate(element => element.getAttribute('aria-label') ?? element.textContent ?? ''))
      .replace(/\s+/g, ' ').trim().slice(0, 60);
    const opensOverPage = await control.getAttribute('aria-haspopup') !== null
      || (panelsFloat && await control.getAttribute('aria-expanded') !== null);
    await control.focus();
    await page.keyboard.press('Enter');
    pressed += 1;
    await page.waitForTimeout(200);
    if (await page.evaluate(() => document.activeElement === document.body || document.activeElement === null)) {
      losesFocus.push(`"${name}" after pressing it`);
    }
    if (!opensOverPage || await control.getAttribute('aria-expanded').catch(() => null) !== 'true') continue;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    if (await control.getAttribute('aria-expanded') === 'true') {
      staysOpen.push(`"${name}"`);
      await control.press('Enter');
    } else if (!await control.evaluate(element => element === document.activeElement)) {
      losesFocus.push(`"${name}" after Escape closes it`);
    }
  }
  return { pressed, losesFocus, staysOpen };
}
