import type { ImportProgress } from '../../workers/listeningImport/types';

/**
 * Carries progress from the background reader to its panel. It lives outside
 * React state, so ten reports a second redraw one panel and not the whole room.
 */
export interface ProgressFeed {
  publish: (progress: ImportProgress | null) => void;
  read: () => ImportProgress | null;
  subscribe: (listener: () => void) => () => void;
}

export function createProgressFeed(): ProgressFeed {
  const listeners = new Set<() => void>();
  let current: ImportProgress | null = null;
  return {
    publish(progress) {
      current = progress;
      for (const listener of listeners) listener();
    },
    read: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
