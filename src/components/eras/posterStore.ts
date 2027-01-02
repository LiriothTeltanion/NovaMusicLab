import type { EraIssue } from './issues';

/**
 * Painted covers of this visit. A cover is drawn once, in the visitor's own
 * browser, and kept in memory only; nothing is uploaded or stored.
 */
const painted = new Map<string, string>();
const failed = new Set<string>();
const waiting: EraIssue[] = [];
const listeners = new Set<() => void>();
let busy = false;
let version = 0;

export const COVER_PIXELS = { width: 720, height: 1080 } as const;

export function subscribeCovers(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const coversVersion = () => version;
export const paintedCover = (fingerprint: string) => painted.get(fingerprint) ?? null;

async function paint(issue: EraIssue): Promise<string> {
  const { paintWorld } = await import('./paint');
  const canvas = document.createElement('canvas');
  canvas.width = COVER_PIXELS.width;
  canvas.height = COVER_PIXELS.height;
  await paintWorld(canvas, { world: issue.place.world, variant: issue.place.variant, seed: String(issue.year), numbers: issue.numbers });
  const blob = await new Promise<Blob | null>(resolve => { canvas.toBlob(resolve, 'image/webp', 0.9); });
  if (!blob) throw new Error('The cover could not be kept.');
  return URL.createObjectURL(blob);
}

async function work(): Promise<void> {
  if (busy) return;
  busy = true;
  for (let issue = waiting.shift(); issue; issue = waiting.shift()) {
    if (painted.has(issue.fingerprint) || failed.has(issue.fingerprint)) continue;
    try {
      painted.set(issue.fingerprint, await paint(issue));
      version += 1;
      for (const listener of listeners) listener();
    } catch {
      // Without a 2D canvas the cover keeps its flat inks, type and ridge.
      failed.add(issue.fingerprint);
    }
  }
  busy = false;
}

/** Asks for a cover. Urgent ones are painted before the rest of the shelf. */
export function requestCover(issue: EraIssue, urgent = false): void {
  if (painted.has(issue.fingerprint) || failed.has(issue.fingerprint)) return;
  const at = waiting.findIndex(item => item.fingerprint === issue.fingerprint);
  if (at >= 0) {
    if (!urgent) return;
    waiting.splice(at, 1);
  }
  if (urgent) waiting.unshift(issue);
  else waiting.push(issue);
  void work();
}
