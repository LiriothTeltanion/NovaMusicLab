import { describe, expect, it, vi } from 'vitest';
import { importListeningFiles, type ListeningImportWorkerLike } from './client';
import { handleListeningImport } from './handler';
import { lastfmCsv, syntheticListens, textFile } from './listeningImportFixtures';
import type { ListeningImportMessage, ListeningImportRequest } from './protocol';
import type { ImportProgress } from './types';

/** Runs the worker's own code in this thread, with cloned messages. */
class InProcessWorker implements ListeningImportWorkerLike {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  terminated = false;
  messages: ListeningImportMessage[] = [];

  postMessage(request: ListeningImportRequest): void {
    void handleListeningImport(request, message => {
      if (this.terminated) return;
      this.messages.push(message);
      this.onmessage?.({ data: message } as MessageEvent);
    });
  }

  terminate(): void {
    this.terminated = true;
  }
}

/** A worker that answers with whatever the test sends. */
class ScriptedWorker extends InProcessWorker {
  requests: ListeningImportRequest[] = [];

  override postMessage(request: ListeningImportRequest): void {
    this.requests.push(request);
  }

  say(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent);
  }

  crash(): void {
    this.onerror?.(new ErrorEvent('error', { cancelable: true }));
  }
}

const files = () => [textFile('scrobbles.csv', lastfmCsv(syntheticListens(300, 1)))];
const progress = { stage: 'reading' } as ImportProgress;

describe('listening import client', () => {
  it('resolves with the outcome, forwards progress and ends the worker', async () => {
    const worker = new InProcessWorker();
    const onProgress = vi.fn();
    const outcome = await importListeningFiles(files(), { workerFactory: () => worker, onProgress });
    expect(outcome.data?.core_metrics.total_plays).toBe(300);
    expect(onProgress).toHaveBeenCalled();
    expect(worker.terminated).toBe(true);
  });

  it('rebuilds the failure and its account on the page', async () => {
    const worker = new InProcessWorker();
    const attempt = importListeningFiles([textFile('a.csv', 'x,y\n1,2')], { workerFactory: () => worker });
    await expect(attempt).rejects.toMatchObject({
      name: 'ListeningImportFailure',
      code: 'NO_VALID_ROWS',
      receipt: { rowsRead: 2, skipped: { 'too-few-columns': 2 } },
    });
  });

  it('cancels by ending the worker at once', async () => {
    const worker = new ScriptedWorker();
    const controller = new AbortController();
    const attempt = importListeningFiles(files(), { workerFactory: () => worker, signal: controller.signal });
    worker.say({ type: 'progress', progress });
    controller.abort();
    await expect(attempt).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker.terminated).toBe(true);
    expect(worker.onmessage).toBeNull();
  });

  it('refuses to start when it is already cancelled', async () => {
    const workerFactory = vi.fn();
    const attempt = importListeningFiles(files(), { workerFactory, signal: AbortSignal.abort() });
    await expect(attempt).rejects.toMatchObject({ name: 'AbortError' });
    expect(workerFactory).not.toHaveBeenCalled();
  });

  it.each([
    ['cannot load', (worker: ScriptedWorker) => worker.crash()],
    ['speaks another protocol', (worker: ScriptedWorker) => worker.say({ ok: true })],
    ['lacks a browser feature', (worker: ScriptedWorker) => worker.say({ type: 'unsupported' })],
  ])('runs on the page when the worker %s', async (_, respond) => {
    const worker = new ScriptedWorker();
    const attempt = importListeningFiles(files(), { workerFactory: () => worker });
    respond(worker);
    expect((await attempt).data?.core_metrics.total_plays).toBe(300);
    expect(worker.terminated).toBe(true);
  });

  it('runs on the page when a worker cannot be created', async () => {
    const outcome = await importListeningFiles(files(), {
      workerFactory: () => { throw new Error('blocked'); },
    });
    expect(outcome.receipt.countedPlays).toBe(300);
  });

  it('does not start over on the page when a running worker dies', async () => {
    const worker = new ScriptedWorker();
    const attempt = importListeningFiles(files(), { workerFactory: () => worker });
    worker.say({ type: 'progress', progress });
    worker.crash();
    await expect(attempt).rejects.toMatchObject({ code: 'WORKER_FAILED' });
  });

  it('starts no worker for a drop that only holds a MusicBee library', async () => {
    const workerFactory = vi.fn();
    const outcome = await importListeningFiles([textFile('library.xml', '<plist/>')], { workerFactory });
    expect(outcome.xmlFiles).toHaveLength(1);
    expect(workerFactory).not.toHaveBeenCalled();
  });
});
