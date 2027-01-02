import type { Page } from '@playwright/test';

/** Watches the page for a second and names whatever keeps moving without the visitor touching it. */
export async function whatMoves(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const name = (element: Element | null | undefined) => {
      if (!element) return 'the page';
      const classes = (element.getAttribute('class') ?? '').trim().split(/\s+/).slice(0, 3).join('.');
      const owner = element.closest('[data-testid]')?.getAttribute('data-testid');
      return `${element.tagName.toLowerCase()}${classes ? `.${classes}` : ''}${owner ? ` in ${owner}` : ''}`;
    };
    const moving = new Map<string, number>();
    const observer = new MutationObserver(records => {
      for (const record of records) {
        const key = `${name(record.target as Element)} changes its ${record.attributeName}`;
        moving.set(key, (moving.get(key) ?? 0) + 1);
      }
    });
    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['style', 'transform', 'd', 'cx', 'cy', 'r', 'x', 'y', 'points', 'stroke-dashoffset'],
    });
    let frames = 0;
    const realRequest = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => {
      frames += 1;
      return realRequest(callback);
    };
    await new Promise(resolve => window.setTimeout(resolve, 1_000));
    window.requestAnimationFrame = realRequest;
    observer.disconnect();

    const endless = document.getAnimations()
      .filter(animation => animation.playState === 'running'
        && animation.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY)
      .map(animation => {
        const effect = animation.effect as KeyframeEffect;
        const label = animation instanceof CSSAnimation ? animation.animationName : 'script animation';
        return `${name(effect.target)}${effect.pseudoElement ?? ''} repeats ${label}`;
      });
    const changing = [...moving].filter(([, times]) => times > 3).map(([key]) => key);
    // Two or three frames can be a late layout. Ten in a second is a loop.
    return [...new Set([...endless, ...changing, ...(frames > 10 ? [`a drawing loop runs (${frames} frames in a second)`] : [])])];
  });
}

/** Charts draw themselves once and bars fill up once. Only what never comes to rest is a fault. */
export async function whatNeverRests(page: Page): Promise<string[]> {
  let moving: string[] = [];
  for (let look = 0; look < 4; look += 1) {
    moving = await whatMoves(page);
    if (moving.length === 0) break;
  }
  return moving;
}
