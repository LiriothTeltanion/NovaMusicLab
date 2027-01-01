/**
 * Discovery engine: listening graph, recommendations and local playlists.
 * Pure, deterministic and offline. See `types.ts` for the contracts.
 */
export { DiscoveryInputError, type DiscoveryInputErrorCode } from './errors';
export { localDateInTimeZone } from './timeZone';
export { normalizeListeningEvents, type EventNormalizerOptions } from './normalizeEvents';
export { assertListeningGraphV1, buildListeningGraph, LISTENING_GRAPH_SCHEMA } from './listeningGraph';
export { createDiscoveryIndex, type DiscoveryIndex, type DiscoveryIndexOptions } from './discoveryIndex';
export { DEFAULT_SIGNAL_WEIGHTS, DISCOVERY_MODES, recommend } from './recommend';
export { buildPlaylist } from './playlist';
export type * from './types';
export {
  archiveFingerprint,
  decodeDiscoveryArchive,
  DISCOVERY_ARCHIVE_SCHEMA,
  encodeDiscoveryArchive,
  type DiscoveryArchiveV1,
  type FingerprintSource,
} from './archive';
export { createSessionSource } from './session';
export { readQuestion, type DiscoveryQuestion } from './questions';
export type * from './model';
