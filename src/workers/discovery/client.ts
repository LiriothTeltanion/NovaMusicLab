import type { DiscoveryBasis, DiscoverySource } from '../../engines/discovery/model';
import { supportsModuleWorkers } from '../moduleWorkers';
import {
  answerCall,
  type DiscoveryCall,
  type DiscoveryCalls,
  type DiscoveryRequest,
  type DiscoveryResponse,
} from './protocol';

/** An open archive, wherever its answers are computed. */
export interface DiscoveryClient {
  readonly basis: DiscoveryBasis;
  call<Call extends DiscoveryCall>(
    call: Call,
    ...value: DiscoveryCalls[Call]['ask'] extends undefined ? [] : [DiscoveryCalls[Call]['ask']]
  ): Promise<DiscoveryCalls[Call]['reply']>;
  close(): void;
}

export interface DiscoveryWorkerLike {
  onmessage: ((event: MessageEvent<DiscoveryResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(request: DiscoveryRequest): void;
  postMessage(request: DiscoveryRequest, transfer: Transferable[]): void;
  terminate: () => void;
}

/** Answers on the page, for totals and for browsers without module workers. */
export function createPageClient(source: DiscoverySource): DiscoveryClient {
  return {
    basis: source.basis,
    call: (call, ...value) => new Promise(resolve => {
      resolve(answerCall(source, call, value[0] as DiscoveryCalls[typeof call]['ask']));
    }),
    close: () => {},
  };
}

function defaultWorkerFactory(): DiscoveryWorkerLike {
  return new Worker(
    new URL('../discovery.worker.ts', import.meta.url),
    { type: 'module', name: 'nova-discovery' },
  );
}

interface Waiting {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

function openInWorker(archive: ArrayBuffer, worker: DiscoveryWorkerLike): Promise<DiscoveryClient> {
  const waiting = new Map<number, Waiting>();
  let nextId = 0;
  let broken: Error | null = null;

  const shutDown = (reason: Error) => {
    broken = reason;
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
    for (const { reject } of waiting.values()) reject(reason);
    waiting.clear();
  };

  const client: DiscoveryClient = {
    basis: 'sessions',
    call: (call, ...value) => new Promise((resolve, reject) => {
      if (broken) {
        reject(broken);
        return;
      }
      const id = nextId;
      nextId += 1;
      // The reply type follows from the call; see `DiscoveryCalls`.
      waiting.set(id, { resolve: resolve as Waiting['resolve'], reject });
      worker.postMessage({ type: 'call', id, call, value: value[0] });
    }),
    close: () => shutDown(new Error('The listening archive was closed.')),
  };

  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.type === 'opened') {
        resolve(client);
        return;
      }
      if (data.type === 'failed' && data.id === null) {
        const error = new Error(data.message);
        shutDown(error);
        reject(error);
        return;
      }
      const id = data.id as number;
      const request = waiting.get(id);
      waiting.delete(id);
      if (data.type === 'reply') request?.resolve(data.value);
      else request?.reject(new Error(data.message));
    };
    worker.onerror = event => {
      event.preventDefault();
      const error = new Error('The discovery worker stopped.');
      shutDown(error);
      reject(error);
    };
    worker.postMessage({ type: 'open', archive }, [archive]);
  });
}

/** Opens a stored listening archive. The buffer given is left untouched. */
export async function openDiscoveryArchive(
  archive: ArrayBuffer,
  workerFactory?: () => DiscoveryWorkerLike,
): Promise<DiscoveryClient> {
  if (workerFactory || supportsModuleWorkers()) {
    try {
      return await openInWorker(archive.slice(0), (workerFactory ?? defaultWorkerFactory)());
    } catch {
      // A worker that cannot start leaves the page to do the same work.
    }
  }
  const { createSessionSource, decodeDiscoveryArchive } = await import('../../engines/discovery');
  return createPageClient(createSessionSource(decodeDiscoveryArchive(archive)));
}
