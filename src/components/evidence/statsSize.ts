import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * Width of a box in pixels, kept up to date while the page is resized. Before
 * the first measure, and where nothing can be measured, it is `fallback`.
 */
export function useBoxWidth<Box extends HTMLElement>(fallback: number): [RefObject<Box | null>, number] {
  const ref = useRef<Box>(null);
  const [width, setWidth] = useState(fallback);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    const measure = () => {
      const next = Math.round(box.clientWidth);
      if (next > 0) setWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}
