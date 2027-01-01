import { useCallback, useEffect, useRef, useState } from 'react';
import { ListenError, listenToDemo, listenToFile, type ListenOptions, type ListenProgress, type ListenResult } from './listenClient';

export type ListeningPhase =
  | { status: 'idle' }
  | { status: 'working'; progress: ListenProgress }
  | { status: 'ready'; result: ListenResult }
  | { status: 'failed'; error: ListenError };

export interface Listening {
  phase: ListeningPhase;
  listen: (file: File) => void;
  listenDemo: () => void;
  /** Stops the work in progress, or forgets the last reading. */
  clear: () => void;
}

/** One track at a time: a new one, clearing or leaving the room cancels the one before. */
export function useListening(): Listening {
  const [phase, setPhase] = useState<ListeningPhase>({ status: 'idle' });
  const job = useRef<AbortController | null>(null);

  const start = useCallback((work: (options: ListenOptions) => Promise<ListenResult>) => {
    job.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    job.current = controller;
    setPhase({ status: 'working', progress: { work: 'opening', share: 0 } });
    const onProgress = (progress: ListenProgress) => {
      if (!signal.aborted) setPhase({ status: 'working', progress });
    };
    void work({ signal, onProgress }).then(
      (result) => {
        if (!signal.aborted) setPhase({ status: 'ready', result });
      },
      (error: unknown) => {
        if (!signal.aborted) setPhase({ status: 'failed', error: error instanceof ListenError ? error : new ListenError('failed') });
      },
    );
  }, []);

  const listen = useCallback((file: File) => start((options) => listenToFile(file, options)), [start]);
  const listenDemo = useCallback(() => start(listenToDemo), [start]);
  const clear = useCallback(() => {
    job.current?.abort();
    setPhase({ status: 'idle' });
  }, []);

  useEffect(() => () => job.current?.abort(), []);

  return { phase, listen, listenDemo, clear };
}
