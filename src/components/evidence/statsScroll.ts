import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Brings the item marked with `data-centre="true"` to the middle of a row that
 * scrolls sideways, at once and without moving the page. It runs when the room
 * opens and each time `mark` changes; a row that fits stays where it is.
 */
export function useCentred<Row extends HTMLElement>(mark: number | string | null): RefObject<Row | null> {
  const ref = useRef<Row>(null);

  useLayoutEffect(() => {
    const row = ref.current;
    const item = row?.querySelector<HTMLElement>('[data-centre="true"]');
    if (!row || !item || row.scrollWidth <= row.clientWidth) return;
    const offset = item.getBoundingClientRect().left - row.getBoundingClientRect().left;
    row.scrollLeft += offset - (row.clientWidth - item.offsetWidth) / 2;
  }, [mark]);

  return ref;
}
