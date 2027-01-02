import type { Page } from '@playwright/test';
import { namesPattern } from './languages';
import { readStrings } from './museum';

/** What a screen tells or lets a visitor do, apart from how it looks. */
export interface Inventory {
  /** Numbers of three digits or more, and percentages, without separators. */
  figures: string[];
  /** Artists, songs, albums, band members and genres. */
  names: string[];
  /** Addresses outside the museum: sources, photo credits, official pages. */
  links: string[];
  /** What can be pressed, chosen or filled in. */
  controls: string[];
}

export const INVENTORY_KINDS = ['figures', 'names', 'links', 'controls'] as const;

const FIGURE = /\d+(?:,\d{3})+(?:\.\d+)?|\d+\.\d+%?|\d{3,}|\d+%/g;
const YEAR = /^(?:19|20)\d{2}$/;

/** Icons, counters and spacing around a control change with the design; its name does not. */
function controlName(text: string) {
  return text.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/\d[\d.,]*/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
}

export async function takeInventory(page: Page, root: string): Promise<Inventory> {
  const strings = (await readStrings(page, root)).map(({ text }) => text);
  const figures = strings.flatMap(text => text.match(FIGURE) ?? [])
    .map(figure => figure.replaceAll(',', '')).filter(figure => !YEAR.test(figure));
  const names = strings.flatMap(text => text.match(namesPattern()) ?? []).map(name => name.toLowerCase());
  const { links, controls } = await page.evaluate(selector => {
    const scope = document.querySelector(selector) ?? document.body;
    return {
      links: [...scope.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')].map(link => link.href),
      controls: [...scope.querySelectorAll('button,a[href],select,input,textarea,summary,[role="button"]')]
        .map(control => control.getAttribute('aria-label') ?? control.textContent ?? ''),
    };
  }, root);
  const tidy = (list: string[]) => [...new Set(list.filter(Boolean))].sort();
  return { figures: tidy(figures), names: tidy(names), links: tidy(links), controls: tidy(controls.map(controlName)) };
}
