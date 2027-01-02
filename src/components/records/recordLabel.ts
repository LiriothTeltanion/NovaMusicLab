import { hashSeed } from '../../utils/seededRandom';

export interface LabelColours { paper: string; ink: string }

/** Paper and ink of the centre label. Every pair keeps the printed name above 7:1. */
export const LABEL_COLOURS: readonly LabelColours[] = [
  { paper: '#45d4ea', ink: '#04202a' },
  { paper: '#82e0cf', ink: '#06261f' },
  { paper: '#8fb6ff', ink: '#07183a' },
  { paper: '#f0c35a', ink: '#2b1d02' },
  { paper: '#f2a07f', ink: '#2e0f05' },
  { paper: '#c3b4ff', ink: '#170c36' },
  { paper: '#e3ebf5', ink: '#101a29' },
];

/** One artist always gets the same label, in every room and on every visit. */
export function labelColours(name: string): LabelColours {
  return LABEL_COLOURS[hashSeed(name.normalize('NFC').trim().toLowerCase()) % LABEL_COLOURS.length];
}

/** Width of one character in ems for the condensed display face, slightly generous on purpose. */
function advance(character: string): number {
  if (/\s/.test(character)) return 0.2;
  if (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]/.test(character)) return 1.02;
  if (/[\u0590-\u06ff]/.test(character)) return 0.58;
  if (/[.,'’!|:;iljI()[\]]/.test(character)) return 0.27;
  if (/[mwMW@&%]/.test(character)) return 0.74;
  if (/\p{Lu}|\d/u.test(character)) return 0.55;
  return 0.46;
}

const widthOf = (text: string) => Array.from(text).reduce((sum, character) => sum + advance(character), 0);

const LEADING = 1.02;
const MAX_LINES = 5;
/** Paper left free between the text and the edge of the label, in label diameters. */
const MARGIN = 0.045;

/** Every way to cut the words into `count` lines without changing their order. */
function cuts(words: readonly string[], count: number): string[][] {
  if (count === 1) return [[words.join(' ')]];
  const result: string[][] = [];
  for (let first = 1; first <= words.length - count + 1; first += 1) {
    const head = words.slice(0, first).join(' ');
    for (const tail of cuts(words.slice(first), count - 1)) result.push([head, ...tail]);
  }
  return result;
}

/** Largest text, in label diameters, whose every line stays inside the circle. */
function largestSize(lines: readonly string[]): number {
  const widths = lines.map(widthOf);
  const fits = (size: number) => widths.every((width, index) => {
    const centre = Math.abs(index - (lines.length - 1) / 2) * LEADING * size;
    const edge = centre + size / 2;
    return edge < 0.5 && Math.sqrt(0.25 - edge * edge) >= (width * size) / 2 + MARGIN;
  });
  let low = 0;
  let high = 0.5;
  for (let step = 0; step < 18; step += 1) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}

export interface FittedName {
  lines: string[];
  /** Font size as a fraction of the diameter of the label. */
  size: number;
}

/** Sets a full name in a round label: the cut and the size that read best. Never abbreviates. */
export function fitName(name: string): FittedName {
  const words = name.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [], size: 0 };
  // A very long name is cut in even groups first, so the search stays small.
  const groups = words.length <= 9
    ? words
    : Array.from({ length: 9 }, (_, index) => (
      words.slice(Math.floor((index * words.length) / 9), Math.floor(((index + 1) * words.length) / 9)).join(' ')
    ));
  let best: FittedName = { lines: [words.join(' ')], size: 0 };
  for (let count = 1; count <= Math.min(MAX_LINES, groups.length); count += 1) {
    for (const lines of cuts(groups, count)) {
      const size = largestSize(lines);
      if (size > best.size + 0.0005) best = { lines, size };
    }
  }
  return best;
}
