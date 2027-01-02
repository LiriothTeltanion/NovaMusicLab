export type DiscoveryInputErrorCode =
  | 'invalid-events'
  | 'too-many-events'
  | 'invalid-time-zone'
  | 'invalid-option'
  | 'invalid-graph'
  | 'invalid-seed'
  | 'invalid-reference-date';

/**
 * Thrown for caller mistakes (a bad option, a malformed graph), with a stable
 * `code` a room can translate. Malformed rows never throw: they are counted in
 * the ingest report instead.
 */
export class DiscoveryInputError extends Error {
  code: DiscoveryInputErrorCode;

  constructor(code: DiscoveryInputErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'DiscoveryInputError';
  }
}
