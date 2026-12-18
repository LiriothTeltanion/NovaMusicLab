import type { Page, TestInfo } from '@playwright/test';

/**
 * Optional, local-only diagnostic timeline for the guest import/reload journey
 * (issue #74).
 *
 * Why this exists: when the guest journey regresses, native assertions and the
 * Playwright Trace show *that* something changed, but not always whether the
 * record persisted before reload differs from what the UI restored after it.
 * This helper captures a small, redacted summary of the persisted record at
 * named checkpoints so the two moments can be compared side by side.
 *
 * Safety contract:
 * - Disabled unless `NML_DIAGNOSTIC_REPORT=1` is set explicitly.
 * - Synthetic fixtures only: never enable it against a real listening export.
 * - It records shape, not content: top-level keys, array lengths, an
 *   approximate byte size and whether the read was available at all. Track,
 *   artist and album values are never copied into the report.
 * - The report is attached to the local Playwright result only. Nothing is
 *   uploaded, and no production code, storage schema or visitor UI changes.
 */

export interface DiagnosticCheckpoint {
  label: string;
  capturedAt: string;
  url: string;
  /** `unavailable` is distinct from a successful read of an empty record. */
  readState: 'ok' | 'missing' | 'unavailable';
  recordKeys: string[];
  arrayLengths: Record<string, number>;
  approxBytes: number | null;
}

const ENABLED = process.env.NML_DIAGNOSTIC_REPORT === '1';

export function diagnosticReportEnabled(): boolean {
  return ENABLED;
}

async function readPersistedSummary(
  page: Page,
): Promise<Omit<DiagnosticCheckpoint, 'label' | 'capturedAt' | 'url'>> {
  return page.evaluate(async () => {
    const unavailable = {
      readState: 'unavailable' as const,
      recordKeys: [] as string[],
      arrayLengths: {} as Record<string, number>,
      approxBytes: null,
    };
    try {
      const record = await new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open('nova-music-lab');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains('datasets')) {
            db.close();
            resolve(undefined);
            return;
          }
          const request = db
            .transaction('datasets', 'readonly')
            .objectStore('datasets')
            .get('active');
          request.onerror = () => {
            db.close();
            reject(request.error);
          };
          request.onsuccess = () => {
            const value = request.result as unknown;
            db.close();
            resolve(value);
          };
        };
      });

      if (record === undefined || record === null) {
        return { ...unavailable, readState: 'missing' as const };
      }
      if (typeof record !== 'object') {
        return { ...unavailable, readState: 'ok' as const };
      }

      const entries = Object.entries(record as Record<string, unknown>);
      const arrayLengths: Record<string, number> = {};
      for (const [key, value] of entries) {
        if (Array.isArray(value)) arrayLengths[key] = value.length;
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          for (const [nestedKey, nestedValue] of Object.entries(
            value as Record<string, unknown>,
          )) {
            if (Array.isArray(nestedValue)) {
              arrayLengths[`${key}.${nestedKey}`] = nestedValue.length;
            }
          }
        }
      }

      let approxBytes: number | null = null;
      try {
        approxBytes = new TextEncoder().encode(JSON.stringify(record)).length;
      } catch {
        approxBytes = null;
      }

      return {
        readState: 'ok' as const,
        recordKeys: entries.map(([key]) => key).sort(),
        arrayLengths,
        approxBytes,
      };
    } catch {
      return unavailable;
    }
  });
}

/**
 * Collects checkpoints during a journey and attaches one JSON timeline (plus
 * an optional screenshot per checkpoint) to the local test result.
 */
export class DiagnosticTimeline {
  private readonly checkpoints: DiagnosticCheckpoint[] = [];

  constructor(private readonly testInfo: TestInfo) {}

  async checkpoint(page: Page, label: string): Promise<void> {
    if (!ENABLED) return;
    const summary = await readPersistedSummary(page);
    this.checkpoints.push({
      label,
      capturedAt: new Date().toISOString(),
      url: page.url(),
      ...summary,
    });
    await this.testInfo.attach(`diagnostic-${label}`, {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
  }

  async attachReport(): Promise<void> {
    if (!ENABLED) return;
    await this.testInfo.attach('diagnostic-timeline', {
      body: JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          note: 'Local-only, synthetic-fixture diagnostic. Shape summary only; no listening content. Native assertions and Trace remain the baseline.',
          checkpoints: this.checkpoints,
        },
        null,
        2,
      ),
      contentType: 'application/json',
    });
  }
}
