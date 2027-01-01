import { useEffect, useState, type RefObject } from 'react';

/**
 * Turns true the first time an element is on screen and stays true. Spreads
 * use it to play their one explanatory movement when it can be seen; the text
 * never depends on it, so nothing is hidden if the observer never fires.
 */
export function useSeenOnce(ref: RefObject<Element | null>, threshold = 0.25) {
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const target = ref.current;
    if (!target || seen) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return undefined;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setSeen(true);
    }, { threshold });
    observer.observe(target);
    return () => observer.disconnect();
  }, [ref, seen, threshold]);

  return seen;
}
