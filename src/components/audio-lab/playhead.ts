/** Position in the song, shared by every picture without rendering React sixty times a second. */
export interface Playhead {
  seconds: () => number;
  move: (seconds: number) => void;
  /** Calls `listener` now and after every move. Returns the way to stop. */
  follow: (listener: (seconds: number) => void) => () => void;
}

export function createPlayhead(): Playhead {
  let current = 0;
  const listeners = new Set<(seconds: number) => void>();
  return {
    seconds: () => current,
    move: (seconds) => {
      current = seconds;
      for (const listener of listeners) listener(seconds);
    },
    follow: (listener) => {
      listeners.add(listener);
      listener(current);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
