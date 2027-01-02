import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import musicDnaMock from '../../data/music_dna_mock.json';
import { createNovaMusicDatabase, type NovaMusicDatabase } from '../../db/database';
import type { MusicDnaData } from '../../types';
import type { ImportReceipt } from '../listeningImport/types';

const museum = musicDnaMock as unknown as MusicDnaData;
const otherMuseum = { ...museum, generated_at: '2020-01-01T00:00:00.000Z' };
const receipt = { schema: 'nova-import-receipt-v1', completedAt: '2026-12-01T12:00:00.000Z' } as ImportReceipt;

describe('last listening import', () => {
  let database: NovaMusicDatabase;
  const open = async () => database;

  /** A fresh module has nothing in memory, like a new visit. */
  const nextVisit = async () => {
    vi.resetModules();
    return import('./importStore');
  };

  beforeEach(() => {
    database = createNovaMusicDatabase({ indexedDB: new IDBFactory(), IDBKeyRange, name: 'import-store-test' });
  });
  afterEach(() => database.close());

  it('comes back on the next visit, for the same museum only', async () => {
    const archive = new Uint8Array([1, 2, 3]).buffer;
    await (await nextVisit()).keepListeningImport(museum, { receipt, archive }, open);

    const { findListeningImport } = await nextVisit();
    expect(await findListeningImport(otherMuseum, open)).toBeNull();
    const found = await findListeningImport(museum, open);
    expect(found?.receipt).toEqual(receipt);
    expect(new Uint8Array(found!.archive!)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('is gone once it is forgotten', async () => {
    const store = await nextVisit();
    await store.keepListeningImport(museum, { receipt, archive: null }, open);
    await store.forgetListeningImport(open);
    expect(await store.findListeningImport(museum, open)).toBeNull();
    expect(await (await nextVisit()).findListeningImport(museum, open)).toBeNull();
  });

  it('still serves the visit when the browser refuses to store', async () => {
    const blocked = () => Promise.reject(new Error('blocked'));
    const store = await nextVisit();
    await store.keepListeningImport(museum, { receipt, archive: null }, blocked);
    expect((await store.findListeningImport(museum, blocked))?.receipt).toEqual(receipt);
    expect(await store.findListeningImport(otherMuseum, blocked)).toBeNull();
  });
});
