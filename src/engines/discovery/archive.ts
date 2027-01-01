/**
 * The listening graph as it is kept between visits: one opaque buffer, tied to
 * the archive it was derived from. It holds counts and local dates only, the
 * same as the graph itself, and it never leaves the visitor's browser.
 */
import { DiscoveryInputError } from './errors';
import { assertListeningGraphV1 } from './listeningGraph';
import type { ListeningGraphV1 } from './types';

export const DISCOVERY_ARCHIVE_SCHEMA = 'nova-discovery-archive-v1';

export interface DiscoveryArchiveV1 {
  schema: typeof DISCOVERY_ARCHIVE_SCHEMA;
  /** See `archiveFingerprint`. A map is never shown for another archive. */
  fingerprint: string;
  graph: ListeningGraphV1;
  /** Style tags per artist key, from the bundled catalogue. */
  tags: Array<[artist: string, tags: string[]]>;
}

/** The part of a museum that identifies which import it came from. */
export interface FingerprintSource {
  generated_at: string;
  core_metrics: { total_plays: number; unique_artists: number; unique_tracks: number };
}

export function archiveFingerprint(source: FingerprintSource): string {
  const { total_plays: plays, unique_artists: artists, unique_tracks: tracks } = source.core_metrics;
  return [source.generated_at, plays, artists, tracks].join('|');
}

export function encodeDiscoveryArchive(archive: DiscoveryArchiveV1): ArrayBuffer {
  const bytes = new TextEncoder().encode(JSON.stringify(archive));
  // A fresh, exactly sized buffer: it can be transferred without its slack.
  return bytes.slice().buffer;
}

function isTagList(value: unknown): value is Array<[string, string[]]> {
  return Array.isArray(value) && value.every(entry => Array.isArray(entry)
    && entry.length === 2
    && typeof entry[0] === 'string'
    && Array.isArray(entry[1])
    && entry[1].every(tag => typeof tag === 'string'));
}

/** Throws a `DiscoveryInputError` for anything that is not a whole, valid archive. */
export function decodeDiscoveryArchive(buffer: ArrayBuffer): DiscoveryArchiveV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(buffer));
  } catch {
    throw new DiscoveryInputError('invalid-graph', 'The stored listening map could not be read.');
  }
  const archive = parsed as Partial<DiscoveryArchiveV1> | null;
  if (typeof archive !== 'object' || archive === null
    || archive.schema !== DISCOVERY_ARCHIVE_SCHEMA
    || typeof archive.fingerprint !== 'string'
    || !isTagList(archive.tags)) {
    throw new DiscoveryInputError('invalid-graph', 'The stored listening map has an unknown shape.');
  }
  assertListeningGraphV1(archive.graph);
  return archive as DiscoveryArchiveV1;
}
