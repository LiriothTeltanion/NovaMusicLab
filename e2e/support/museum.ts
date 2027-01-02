import { expect, type Page } from '@playwright/test';
import { APP_TABS, TAB_ROUTES, type AppTab } from '../../src/utils/deepLinks';

export type Lang = 'en' | 'es' | 'he';
export type MotionMode = 'expressive' | 'calm' | 'static';

export const LANGS: readonly Lang[] = ['en', 'es', 'he'];

/** Read from the router itself, so a new room is covered the day it is added. */
export const SCREENS: readonly AppTab[] = APP_TABS;
export type Screen = AppTab;

interface Visit {
  lang?: Lang;
  motion?: MotionMode;
  theme?: string;
  depth?: 'guided' | 'explore' | 'deep-dive';
}

/** Saves the visitor's choices before the page starts, the way a returning visitor has them. */
export async function prepareVisit(page: Page, { lang = 'en', motion = 'static', theme, depth }: Visit = {}) {
  await page.addInitScript(choices => {
    for (const [key, value] of Object.entries(choices)) {
      if (value !== undefined && window.localStorage.getItem(key) === null) {
        window.localStorage.setItem(key, value);
      }
    }
  }, {
    nml_lang: lang,
    nml_motion_mode: motion,
    nml_tour_seen: 'true',
    nml_theme: theme,
    nml_experience_depth: depth,
  });
}

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/**
 * Answers every request that leaves the site with a one-pixel picture or an
 * empty page. Photo servers can be slow or down, and that is not a fault of
 * the museum. Returns the hosts the page tried to reach.
 */
export async function stayOffline(page: Page): Promise<Set<string>> {
  const hosts = new Set<string>();
  await page.route(url => url.protocol.startsWith('http') && url.hostname !== '127.0.0.1', route => {
    const request = route.request();
    hosts.add(new URL(request.url()).hostname);
    return request.resourceType() === 'image'
      ? route.fulfill({ contentType: 'image/png', body: PIXEL })
      : route.fulfill({ contentType: 'text/html', body: '' });
  });
  return hosts;
}

/** Collects what a visitor never sees but the browser reports: crashes, error logs, missing files. */
export function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(`crash: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') problems.push(`console: ${message.text().slice(0, 300)}`);
  });
  page.on('response', response => {
    if (response.status() >= 400) problems.push(`missing file: ${new URL(response.url()).pathname}`);
  });
  return problems;
}

/**
 * Waits until nothing has changed on the page for a moment. Rooms deal their
 * sections in one after another, so a section that is still transparent is
 * not there yet for a visitor either.
 */
export async function waitForQuiet(page: Page, quietMs = 250, limitMs = 4_000) {
  await page.evaluate(([quiet, limit]) => new Promise<void>(resolve => {
    let timer = 0;
    const finish = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      window.clearTimeout(cap);
      resolve();
    };
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(finish, quiet);
    };
    const observer = new MutationObserver(restart);
    const cap = window.setTimeout(finish, limit);
    observer.observe(document.body, {
      childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style'],
    });
    restart();
  }), [quietMs, limitMs] as const);
}

export function screenRoot(page: Page, screen: Screen) {
  return screen === 'hero' ? page.getByTestId('hero-first-viewport') : page.getByTestId('museum-room-main');
}

/**
 * Scrolls through the page once, because charts and pictures wait until they are near the window.
 * The browser reports what came near once per drawn frame, so each stop lasts two frames.
 */
export async function wakeWholePage(page: Page) {
  await page.evaluate(async () => {
    const step = Math.max(400, window.innerHeight * 0.8);
    for (let top = 0; top < document.documentElement.scrollHeight && top < 40_000; top += step) {
      window.scrollTo({ top, behavior: 'instant' });
      await new Promise(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await waitForQuiet(page);
}

export async function waitForScreen(page: Page, screen: Screen, timeout = 10_000) {
  await expect(page.locator('.nova-app-root')).toHaveAttribute('data-room', screen, { timeout });
  await expect(screenRoot(page, screen)).toBeVisible({ timeout });
  // Every screen has its one main title. It arrives with the room's own code.
  await expect(page.locator('h1').first()).toBeVisible({ timeout });
  await waitForQuiet(page);
}

export async function openScreen(page: Page, screen: Screen, query = '') {
  await page.goto(`/#${TAB_ROUTES[screen]}${query}`);
  await waitForScreen(page, screen);
}

/** Moves to another screen without reloading, as a visitor does with the menu. */
export async function moveToScreen(page: Page, screen: Screen, query = '', timeout?: number) {
  await page.evaluate(hash => { window.location.hash = hash; }, `${TAB_ROUTES[screen]}${query}`);
  await waitForScreen(page, screen, timeout);
}

export interface PageString {
  text: string;
  /** Where a visitor meets it: on the page, or read aloud from an attribute. */
  from: 'text' | 'aria-label' | 'alt' | 'title' | 'placeholder';
  /** Whether it reaches the visitor at all, drawn on the page or read aloud. */
  visible: boolean;
}

/** Every string on the page, each text node apart, including what only a screen reader says. */
export async function readStrings(page: Page, selector = 'body'): Promise<PageString[]> {
  return page.evaluate(rootSelector => {
    const found: { text: string; from: 'text' | 'aria-label' | 'alt' | 'title' | 'placeholder'; visible: boolean }[] = [];
    const root = document.querySelector(rootSelector);
    if (!root) return found;
    const isVisible = (element: Element) => element.checkVisibility({ visibilityProperty: true })
      && !element.closest('[aria-hidden="true"]');
    // A button, a link or a picture with its own name is read as that name alone, never as what it holds.
    const namedHolder = ':is(button,a,[role="button"],[role="link"],[role="img"])[aria-label]';
    const isRead = (element: Element) => isVisible(element) && !element.parentElement?.closest(namedHolder);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!parent || !text || parent.closest('script,style,noscript,template')) continue;
      found.push({ text, from: 'text', visible: isVisible(parent) });
    }
    for (const name of ['aria-label', 'alt', 'title', 'placeholder'] as const) {
      root.querySelectorAll(`[${name}]`).forEach(element => {
        const text = (element.getAttribute(name) ?? '').replace(/\s+/g, ' ').trim();
        const reaches = name === 'aria-label' || name === 'alt' ? isRead(element) : isVisible(element);
        if (text) found.push({ text, from: name, visible: reaches });
      });
    }
    return found;
  }, selector);
}
