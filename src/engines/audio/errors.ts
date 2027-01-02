export type AudioInputErrorCode =
  | 'invalid-sample-rate'
  | 'invalid-channels'
  | 'invalid-segment'
  | 'invalid-option'
  | 'result-too-large';

/**
 * Thrown for caller mistakes (a bad option, mismatched channels), with a
 * stable `code` a room can translate. A signal that simply cannot support a
 * claim never throws: the claim comes back as `unavailable` with a reason.
 */
export class AudioInputError extends Error {
  code: AudioInputErrorCode;

  constructor(code: AudioInputErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'AudioInputError';
  }
}
