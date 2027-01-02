/** Finds which artist a sentence is talking about. */

function fold(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase();
}

/** Words a question is made of. Alone, they are never taken for an artist. */
const QUESTION_WORDS = new Set([
  'a', 'after', 'again', 'an', 'and', 'artist', 'artists', 'asleep', 'band', 'connected', 'does', 'for', 'forgotten',
  'from', 'go', 'goes', 'in', 'list', 'listen', 'me', 'music', 'my', 'next', 'of', 'play', 'playlist', 'set', 'song',
  'songs', 'the', 'to', 'top', 'what', 'who', 'with', 'year', 'years', 'yes',
  'artista', 'artistas', 'banda', 'cancion', 'canciones', 'como', 'con', 'cual', 'de', 'del', 'desde', 'dormidos',
  'el', 'en', 'la', 'las', 'lista', 'los', 'mi', 'mis', 'musica', 'que', 'quien', 'si', 'un', 'una', 'va', 'y', 'yo',
]);

interface SearchName {
  key: string;
  folded: string;
}

/**
 * Prepares a list of names, most played first. A name matches as whole words
 * only, and the longest one wins, so "Paper Lanterns" beats "Paper".
 */
export function createNameSearch(names: ReadonlyArray<{ key: string; name: string }>): (text: string) => string | null {
  const searchable: SearchName[] = names
    .map(({ key, name }) => ({ key, folded: fold(name).trim() }))
    .filter(({ folded }) => folded.length > 1 && !QUESTION_WORDS.has(folded));
  const isLetter = (character: string | undefined) => character !== undefined && /[\p{L}\p{N}]/u.test(character);

  return text => {
    const sentence = fold(text);
    let best: SearchName | null = null;
    for (const candidate of searchable) {
      if (best && candidate.folded.length <= best.folded.length) continue;
      let at = sentence.indexOf(candidate.folded);
      while (at !== -1) {
        if (!isLetter(sentence[at - 1]) && !isLetter(sentence[at + candidate.folded.length])) {
          best = candidate;
          break;
        }
        at = sentence.indexOf(candidate.folded, at + 1);
      }
    }
    return best?.key ?? null;
  };
}
