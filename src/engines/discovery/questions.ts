/**
 * Turns a question into something the archive can answer. Plain word rules in
 * three languages: nothing is guessed, and anything else stays `unknown`.
 */
export type DiscoveryQuestion =
  | { kind: 'companions'; artist: string }
  | { kind: 'artist'; artist: string }
  | { kind: 'set-list'; artist: string | null; wake: boolean }
  | { kind: 'wake' }
  | { kind: 'deeper' }
  | { kind: 'next' }
  | { kind: 'year'; year: number }
  | { kind: 'unknown' };

const SET_LIST = /\b(play\s?lists?|set\s?lists?|mix|queue|listas?)\b|פלייליסט|רשימת השמעה|סט\s?ליסט/iu;
const WAKE = /\b(asleep|forgot(?:ten)?|rediscover(?:y|ies)?|abandoned|used to|come back|go back|dormid[oa]s?|olvid\w*|redescub\w*|abandon\w*|volver a|antes escuchaba)\b|נרד[מם]|ישנים|שכחתי|נשכח|לגלות מחדש|לחזור ל/iu;
const DEEPER = /\b(barely|hidden|rare|gems?|deep(?:er)? cuts?|little known|apenas|poco escuchad\w*|joyas?|escondid\w*)\b|בקושי|כמעט לא|פנינ/iu;
const COMPANIONS = /\b(with|goes|together|similar|like|next to|alongside|connected|around|con|junto|juntos|parecid\w*|similares|conectad\w*|va bien|alrededor)\b|יחד|ביחד|הולך עם|דומ|מחובר|סביב|\sעם\s/iu;
const NEXT = /\b(recommend\w*|suggest\w*|what should i|what next|what now|discover|recomiend\w*|recomend\w*|suger\w*|que escucho|qué escucho|descubr\w*)\b|המל[צץ]|תמלי[צץ]|מה לשמוע|לגלות/iu;
const YEAR = /(?<!\d)(20\d{2})(?!\d)/u;

export function readQuestion(text: string, findArtist: (text: string) => string | null): DiscoveryQuestion {
  const artist = findArtist(text);
  const wake = WAKE.test(text);
  if (SET_LIST.test(text)) return { kind: 'set-list', artist, wake };
  if (wake) return { kind: 'wake' };
  if (artist) return COMPANIONS.test(text) ? { kind: 'companions', artist } : { kind: 'artist', artist };
  const year = YEAR.exec(text);
  if (year) return { kind: 'year', year: Number(year[1]) };
  if (DEEPER.test(text)) return { kind: 'deeper' };
  if (NEXT.test(text)) return { kind: 'next' };
  return { kind: 'unknown' };
}
