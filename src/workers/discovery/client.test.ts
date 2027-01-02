import { describe, expect, it, vi } from 'vitest';
import {
  buildListeningGraph,
  createSessionSource,
  decodeDiscoveryArchive,
  DISCOVERY_ARCHIVE_SCHEMA,
  encodeDiscoveryArchive,
} from '../../engines/discovery';
import { syntheticArchive } from '../../engines/discovery/discoveryFixtures';
import { openDiscoveryArchive, type DiscoveryWorkerLike } from './client';
import { createDiscoveryHandler } from './handler';
import type { DiscoveryRequest, DiscoveryResponse } from './protocol';

const { graph } = buildListeningGraph(syntheticArchive(3_000, 3), { analysisTimeZone: 'UTC' });
const archive = encodeDiscoveryArchive({ schema: DISCOVERY_ARCHIVE_SCHEMA, fingerprint: 'test', graph, tags: [] });
const expected = createSessionSource(decodeDiscoveryArchive(archive)).overview();

/** Runs the real handler behind a message channel that copies like a browser. */
class InlineWorker implements DiscoveryWorkerLike {
  onmessage: DiscoveryWorkerLike['onmessage'] = null;
  onerror: DiscoveryWorkerLike['onerror'] = null;
  terminate = vi.fn();
  private handle = createDiscoveryHandler((response: DiscoveryResponse) => {
    const data = structuredClone(response);
    queueMicrotask(() => this.onmessage?.({ data } as MessageEvent<DiscoveryResponse>));
  });

  postMessage(request: DiscoveryRequest, transfer: Transferable[] = []): void {
    this.handle(structuredClone(request, { transfer }));
  }
}

describe('discovery client', () => {
  it('gives the same answers from a worker as on the page', async () => {
    const client = await openDiscoveryArchive(archive, () => new InlineWorker());
    expect(await client.call('overview')).toEqual(expected);
    const [artist] = expected.suggestions;
    expect((await client.call('focus', artist.artist.key))?.artist).toEqual(artist.artist);
    expect(await client.call('ask', `What goes with ${artist.artist.name}?`)).toMatchObject({ kind: 'companions' });
    // The stored copy is not handed over to the worker.
    expect(archive.byteLength).toBeGreaterThan(0);
  });

  it('works on the page when a worker cannot start', async () => {
    const client = await openDiscoveryArchive(archive, () => {
      const worker = new InlineWorker();
      worker.postMessage = () => worker.onerror?.({ preventDefault() {} } as ErrorEvent);
      return worker;
    });
    expect(await client.call('overview')).toEqual(expected);
  });

  it('rejects what was waiting when it is closed', async () => {
    const worker = new InlineWorker();
    const client = await openDiscoveryArchive(archive, () => worker);
    const waiting = client.call('overview');
    client.close();
    await expect(waiting).rejects.toThrow('closed');
    expect(worker.terminate).toHaveBeenCalledOnce();
    await expect(client.call('overview')).rejects.toThrow('closed');
  });

  it('reports a damaged archive instead of waiting for ever', async () => {
    await expect(openDiscoveryArchive(new ArrayBuffer(8), () => new InlineWorker())).rejects.toThrow();
  });
});
