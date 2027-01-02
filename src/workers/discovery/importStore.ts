/**
 * Keeps the receipt and the listening map of the last import next to the saved
 * museum, in this browser only. Both carry the fingerprint of the museum they
 * came from, so they are never shown beside another one.
 */
import type { NovaMusicDatabase } from '../../db/database';
import { NOVA_PARSER_VERSION } from '../../db/schema';
import { archiveFingerprint } from '../../engines/discovery/archive';
import type { MusicDnaData } from '../../types';
import type { ImportReceipt } from '../listeningImport/types';

const RECORD_ID = 'last-listening-import';
const RECORD_KIND = 'listening-import';

export interface StoredListeningImport {
  receipt: ImportReceipt;
  /** Null when the history was read but its listening map could not be built. */
  archive: ArrayBuffer | null;
}

type OpenDatabase = () => Promise<NovaMusicDatabase>;

const openBrowserDatabase: OpenDatabase = async () => (
  (await import('../../db/database')).getNovaMusicDatabase()
);

/** Also covers browsers that refuse to store anything: it lasts for the visit. */
let remembered: { fingerprint: string; value: StoredListeningImport } | null = null;

export async function keepListeningImport(
  museum: MusicDnaData,
  value: StoredListeningImport,
  open: OpenDatabase = openBrowserDatabase,
): Promise<void> {
  const fingerprint = archiveFingerprint(museum);
  remembered = { fingerprint, value };
  try {
    const database = await open();
    await database.insights.put({
      id: RECORD_ID,
      museumId: fingerprint,
      kind: RECORD_KIND,
      value,
      provenance: 'observed',
      confidence: null,
      evidenceIds: [],
      parserVersion: NOVA_PARSER_VERSION,
      generatedAt: value.receipt.completedAt,
    });
  } catch {
    // The copy in memory still serves this visit.
  }
}

export async function findListeningImport(
  museum: MusicDnaData,
  open: OpenDatabase = openBrowserDatabase,
): Promise<StoredListeningImport | null> {
  const fingerprint = archiveFingerprint(museum);
  if (remembered?.fingerprint === fingerprint) return remembered.value;
  try {
    const database = await open();
    const record = await database.insights.get(RECORD_ID);
    if (record?.museumId !== fingerprint) return null;
    const value = record.value as StoredListeningImport;
    remembered = { fingerprint, value };
    return value;
  } catch {
    return null;
  }
}

export async function forgetListeningImport(open: OpenDatabase = openBrowserDatabase): Promise<void> {
  remembered = null;
  try {
    const database = await open();
    await database.insights.delete(RECORD_ID);
  } catch {
    // Nothing could be stored either.
  }
}
