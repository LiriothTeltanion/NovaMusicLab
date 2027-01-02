import { expect, type TestInfo } from '@playwright/test';
import { KNOWN_FAULTS, type KnownFault } from './knownFaults';

/** What went wrong, grouped by the kind of check that found it. */
export type Findings = Record<string, readonly string[]>;

/** With NML_E2E_STRICT=1 (release day) a known fault fails too: nothing is forgiven. */
const STRICT = process.env.NML_E2E_STRICT === '1';

/**
 * Fails when a screen has a fault that is not already written down in
 * `knownFaults.ts`. Known ones are attached to the report instead, so they
 * stay in sight without blocking work that has nothing to do with them.
 */
export function expectNoNewFaults(testInfo: TestInfo, where: string, findings: Findings) {
  const fresh: string[] = [];
  const forgiven = new Map<KnownFault, number>();
  for (const [check, details] of Object.entries(findings)) {
    for (const detail of details) {
      const known = KNOWN_FAULTS.find(fault => fault.check === check
        && (fault.where === undefined || fault.where.test(where))
        && fault.detail.test(detail));
      const line = `${check} | ${where} | ${detail}`;
      const times = known ? (forgiven.get(known) ?? 0) + 1 : 0;
      if (known) {
        forgiven.set(known, times);
        testInfo.annotations.push({ type: 'known fault', description: `${line} | ${known.seen}` });
      }
      if (!known || STRICT) fresh.push(line);
      else if (times > (known.atMost ?? Number.POSITIVE_INFINITY)) fresh.push(`${line} | more than the ${known.atMost} already known here`);
    }
  }
  if (process.env.NML_E2E_SURVEY === '1') {
    fresh.forEach(line => process.stdout.write(`\nFAULT | ${testInfo.project.name} | ${line}`));
    return;
  }
  expect(fresh, 'faults a visitor would meet here').toEqual([]);
}
