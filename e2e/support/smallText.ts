import { existsSync, readFileSync } from 'node:fs';
import type { SmallText } from './layout';

const FILE = new URL('../baseline/small-text.json', import.meta.url);

/** How many kinds of text under 12 pixels each place had when this was written. It may only go down. */
const allowed: Record<string, number> = existsSync(FILE)
  ? JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, number>
  : {};

/** One line per area with more small text than it is allowed, or nothing. */
export function newSmallText(place: string, lang: string, found: readonly SmallText[]): string[] {
  const limitFor = (key: string) => process.env.NML_E2E_STRICT === '1' ? 0 : allowed[key] ?? 0;
  return (['shell', 'room'] as const).flatMap(area => {
    const key = `${place} ${area}`;
    const here = found.filter(text => text.area === area).sort((left, right) => left.size - right.size);
    if (process.env.NML_E2E_INVENTORY === 'print') {
      process.stdout.write(`\nSMALLTEXT\t${key}\t${lang}\t${here.length}\t${here.map(({ example }) => example.slice(0, 24)).join(' | ')}`);
    }
    if (here.length <= limitFor(key)) return [];
    const examples = here.slice(0, 6).map(({ example, size }) => `"${example}" ${size}px`).join(', ');
    return [`${key}: ${here.length} kinds of text under 12px, ${limitFor(key)} allowed. Smallest: ${examples}`];
  });
}
