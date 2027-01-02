import { useEffect, useState, type RefObject } from 'react';

/** Index of the chapter that crosses the middle of the screen. */
export function useActiveChapter(rootRef: RefObject<HTMLElement | null>, selector: string) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const chapters = [...(rootRef.current?.querySelectorAll(selector) ?? [])];
    if (chapters.length === 0 || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(entries => {
      const entering = entries.find(entry => entry.isIntersecting);
      if (entering) setActive(chapters.indexOf(entering.target));
    }, { rootMargin: '-45% 0px -50% 0px' });
    chapters.forEach(chapter => observer.observe(chapter));
    return () => observer.disconnect();
  }, [rootRef, selector]);

  return active;
}
