export interface KnownFault {
  /** The check that reports it, for example `another language`. */
  check: string;
  /** Limits the entry to some screens. Leave it out when the fault is everywhere. */
  where?: RegExp;
  detail: RegExp;
  /** How many of these one page may have. One more than that is a new fault. */
  atMost?: number;
  /** What a visitor sees, and where the cause is. */
  seen: string;
}

/**
 * Faults that were already in the museum when these tests were written. Each
 * one was seen in a real browser. Delete an entry as soon as its fault is
 * fixed: from then on the tests protect the fix.
 */
export const KNOWN_FAULTS: readonly KnownFault[] = [];
