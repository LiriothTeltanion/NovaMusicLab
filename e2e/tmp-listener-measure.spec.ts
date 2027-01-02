// Temporary: writes where things land in the five rooms. Removed before hand-over.
import { test } from '@playwright/test';
import { openScreen, prepareVisit, stayOffline, wakeWholePage, type Lang, type Screen } from './support/museum';

const ROOMS = ['dashboard', 'personality', 'cultural', 'insights', 'report'] as Screen[];
const WATCH = [
  'main h1', '.lst h2, .lst h3, .lst h4', '.studio-headline', '.lst-picture', '.lst-picture__photo', '.lst-picture__record',
  '.lst-facts', '.studio-panel', '.lst-shelf', '.lst-number', '.studio-number__value', '.recharts-wrapper',
  '.mixer-desk', '.mixer-channel', '.mixer-channel__slot', '.mixer-proof', '.mixer-proof > li', '.mixer-wall', '.mixer-trio', '.mixer-advice',
  '.dial-set', '.dial-band', '.dial-needle', '.dial-station__name', '.dial-step', '.dial-shelf', '.dial-shelf > li', '.dial-card', '[data-testid="interactive-globe-canvas"]', '[data-testid="country-dossier"]', '.studio-meter', '.dial-places',
  '.finding-piles', '.finding-pile', '.finding-pile__stack', '.finding-mix__part', '.finding-disc', '.finding-disc__label', '.finding-songs', '.finding-songs li', '.finding-dial', '.finding-dial__value',
  '.liner-stats', '.liner-stats > div', '.liner-print', '.liner-side', '.liner-deck', '.liner-track', '.liner-chapter', '.liner-quote', '.liner-inline', '.liner-strip', '.liner-thanks',
];

for (const room of ROOMS) {
  for (const lang of ['es', 'he'] as Lang[]) {
    test(`${room} ${lang} measures`, async ({ page }, info) => {
      await stayOffline(page);
      await prepareVisit(page, { lang, motion: 'static', theme: lang === 'he' ? 'daylight' : undefined });
      await openScreen(page, room);
      await wakeWholePage(page);
      const lines = await page.evaluate(selectors => {
        const out: string[] = [];
        const box = (el: Element) => {
          const r = el.getBoundingClientRect();
          return `${Math.round(r.left)},${Math.round(r.top + window.scrollY)} ${Math.round(r.width)}x${Math.round(r.height)}`;
        };
        for (const selector of selectors) {
          const found = [...document.querySelectorAll(selector)];
          found.slice(0, 8).forEach(el => {
            const style = getComputedStyle(el);
            const text = (el.children.length < 3 ? el.textContent ?? '' : '').replace(/\s+/g, ' ').trim().slice(0, 70);
            out.push(`${selector} | ${box(el)} | ${style.display} ${style.fontSize} ${style.color}${text ? ` | ${text}` : ''}`);
          });
          if (found.length > 8) out.push(`${selector} | ... ${found.length} in all`);
        }
        // Text drawn over other text, which is never wanted.
        const texts = [...document.querySelectorAll('.lst *')].filter(el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent?.trim())
          && !el.closest('[aria-hidden="true"], svg, .sr-only') && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
        const rects = texts.map(el => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect(); });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
          if (texts[i].contains(texts[j]) || texts[j].contains(texts[i])) continue;
          const a = rects[i], b = rects[j];
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          const inline = getComputedStyle(texts[i]).display === 'inline' && getComputedStyle(texts[j]).display === 'inline';
          if (w > 3 && h > 3 && !inline) out.push(`OVERLAP | ${box(texts[i])} "${texts[i].textContent?.trim().slice(0, 40)}" with ${box(texts[j])} "${texts[j].textContent?.trim().slice(0, 40)}"`);
        }
        const main = document.querySelector('[data-testid="museum-room-main"]');
        out.push(`PAGE | main ${main ? box(main) : ''} | height ${document.documentElement.scrollHeight}`);
        return out;
      }, WATCH);
      lines.slice(0, 260).forEach(line => process.stdout.write(`\nBOX | ${info.project.name} ${room} ${lang} | ${line}`));
    });
  }
}
