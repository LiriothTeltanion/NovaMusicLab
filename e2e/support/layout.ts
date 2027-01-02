import type { Page } from '@playwright/test';

export interface SmallText {
  /** The header and menus that every room shares, or the room itself. */
  area: 'shell' | 'room';
  size: number;
  example: string;
}

export interface LayoutFaults {
  /** Pixels the page is wider than the window. */
  overflow: number;
  /** Each kind of visible text drawn under 12 pixels, with one example. */
  tiny: SmallText[];
  /** Visible text whose end (or start, in Hebrew) is cut off with no way to read the rest. */
  cut: string[];
}

/** Measures what a visitor cannot read: text that is too small, cut off, or pushes the page sideways. */
export async function measureLayout(page: Page): Promise<LayoutFaults> {
  // A phone zooms out to fit a page that is too wide, and then `innerWidth` says the page's own width.
  const screenWidth = page.viewportSize()?.width ?? 0;
  return page.evaluate(windowWidth => {
    const tiny = new Map<string, { area: 'shell' | 'room'; size: number; example: string }>();
    const cut = new Set<string>();
    const label = (element: Element) => {
      const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
      return text;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!element || seen.has(element) || !(node.textContent ?? '').trim()) continue;
      seen.add(element);
      if (element.closest('script,style,noscript,template,option,[aria-hidden="true"]')) continue;
      if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const box = element.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;

      const style = getComputedStyle(element);
      // Text inside a drawing is scaled with it, so its real size is the drawn one.
      const scale = element instanceof SVGGraphicsElement ? Math.abs(element.getScreenCTM()?.a ?? 1) : 1;
      const size = Number.parseFloat(style.fontSize) * scale;
      if (size > 0 && size < 11.9) {
        // Fifty rows of one list are one fault, so text is counted by its style and not by its words.
        const styled = element.closest('[class]');
        const area = element.closest('main, [data-testid="hero-first-viewport"]') ? 'room' : 'shell';
        const kind = `${area} ${element.tagName} ${styled?.getAttribute('class') ?? ''}`;
        if (!tiny.has(kind)) tiny.set(kind, { area, size: Math.round(size * 10) / 10, example: label(element) });
      }

      for (let holder: Element | null = element; holder && holder !== document.body; holder = holder.parentElement) {
        const holderStyle = getComputedStyle(holder);
        if (holderStyle.overflowX === 'visible' && holderStyle.textOverflow !== 'ellipsis') {
          if (holderStyle.display !== 'inline') break;
          continue;
        }
        if (holderStyle.overflowX === 'auto' || holderStyle.overflowX === 'scroll') break;
        if (holderStyle.textOverflow === 'ellipsis' && holder.scrollWidth > holder.clientWidth + 1) {
          const readable = holder.closest('[title]')?.getAttribute('title') ?? '';
          const text = label(holder);
          if (!readable.includes(text.slice(0, 12))) {
            const wrongSide = holderStyle.direction === 'rtl' && /^[\p{P}\p{S}\s\d]*\p{Script=Latin}/u.test(text);
            cut.add(`${text}${wrongSide ? ' (cut at its beginning)' : ''}`);
          }
        }
        break;
      }
    }
    const pageWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    return { overflow: Math.max(0, pageWidth - (windowWidth || window.innerWidth) - 1), tiny: [...tiny.values()], cut: [...cut] };
  }, screenWidth);
}
