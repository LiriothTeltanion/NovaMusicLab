import type { EmotionalMoodKey } from '../../engines/emotionalEngine';

/**
 * Words that send an artist to each family, the same ones `classifyMoodKey`
 * looks for. The room shows the word it found, so "why is it here" has an
 * answer that can be checked. `moodRule.test.ts` keeps both lists in step.
 */
const HEAVY_WORDS = ['metalcore', 'post-hardcore', 'hardcore', 'death', 'metal', 'bad omens', 'bring me', 'falling in reverse'];

export const MOOD_WORDS: Record<EmotionalMoodKey, readonly string[]> = {
  futurismo: ['synth', 'wave', 'cyber', 'darksynth', 'retro', 'electronic', 'industrial', 'future'],
  romanticismo: ['romantic', 'ballad', 'love', 'tokio hotel', 'holding absence', 'emarosa'],
  melancolia: ['blackgaze', 'shoegaze', 'ambient', 'post-rock', 'slowcore', 'hammock', 'alcest', 'deafheaven'],
  rebeldia: HEAVY_WORDS,
  energia: HEAVY_WORDS,
  dopamina: ['pop punk', 'emo-groove', 'funk', 'dance', 'latin', 'reggaeton', 'bilmuri', 'magnolia park'],
  calma: [],
  nostalgia: [],
};

export interface MoodEvidence {
  /** Whole word or name that matched, or null when no word decided it. */
  word: string | null;
  where: 'genre' | 'name' | 'notes' | 'balance';
}

/** Grows a match to the whole word it belongs to. */
function wholeWord(text: string, start: number, length: number): string {
  const letter = /[\p{L}\p{N}'’-]/u;
  let from = start;
  let to = start + length;
  while (from > 0 && letter.test(text[from - 1])) from -= 1;
  while (to < text.length && letter.test(text[to])) to += 1;
  return text.slice(from, to).replace(/^[-'’]+|[-'’]+$/g, '');
}

/** The first word that put an artist in its family, and where it was read. */
export function readMoodEvidence(moodKey: string, genre: string, name: string, notes: string): MoodEvidence {
  const words = MOOD_WORDS[moodKey as EmotionalMoodKey] ?? [];
  if (words.length === 0) return { word: null, where: 'balance' };
  const pattern = new RegExp(words.join('|'), 'i');
  for (const [where, text] of [['genre', genre], ['name', name], ['notes', notes]] as const) {
    const match = pattern.exec(text);
    if (match) return { word: wholeWord(text, match.index, match[0].length), where };
  }
  return { word: null, where: 'balance' };
}
