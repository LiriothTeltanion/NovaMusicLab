import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** True when the visitor, or their system, asked for a still museum. */
function prefersStill(target: Element): boolean {
  const mode = target.closest<HTMLElement>('[data-motion]')?.dataset.motion;
  return mode === 'static'
    || (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
}

/**
 * Tells a figure when to play its one entrance. It turns true the first time
 * the figure is in view and never goes back, so nothing replays on scroll. In
 * static mode and under reduced motion it is true before the first paint: the
 * finished picture is simply there.
 */
export function useArrival<Target extends Element>(
  threshold = 0.25,
): [RefObject<Target | null>, boolean] {
  const ref = useRef<Target>(null);
  const [arrived, setArrived] = useState(false);

  useLayoutEffect(() => {
    const target = ref.current;
    if (!target) return undefined;
    if (prefersStill(target) || typeof IntersectionObserver === 'undefined') {
      setArrived(true);
      return undefined;
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      setArrived(true);
      observer.disconnect();
    }, { threshold });
    observer.observe(target);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, arrived];
}
