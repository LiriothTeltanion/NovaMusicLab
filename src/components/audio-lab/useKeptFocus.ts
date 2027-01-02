import { useEffect, useRef, type RefObject } from 'react';

/**
 * A control that vanishes takes the focus with it and leaves keyboard visitors
 * at the top of the page. When that happens after a change of `status`, the
 * focus goes to the element marked `data-focus-next` inside `scope`.
 */
export function useKeptFocus(scope: RefObject<HTMLElement | null>, status: string): void {
  const last = useRef(status);
  useEffect(() => {
    if (last.current === status) return;
    last.current = status;
    if (document.activeElement && document.activeElement !== document.body) return;
    scope.current?.querySelector<HTMLElement>('[data-focus-next]')?.focus({ preventScroll: true });
  }, [scope, status]);
}
