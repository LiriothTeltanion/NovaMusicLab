import { readFileSync } from 'node:fs';
import type { Lang, PageString } from './museum';

const NAME_FIELDS = new Set([
  'name', 'artist', 'title', 'track', 'top_artist', 'top_track', 'genre', 'canonicalName',
  'topTracks', 'topAlbums', 'members', 'recordLabels',
]);

function readData(file: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../src/data/${file}`, import.meta.url), 'utf8'));
}

function collectNames(value: unknown, field: string, into: Set<string>) {
  if (Array.isArray(value)) value.forEach(item => collectNames(item, field, into));
  else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => collectNames(item, key, into));
  } else if (typeof value === 'string' && NAME_FIELDS.has(field) && value.trim().length > 2) {
    into.add(value.trim());
  }
}

let knownNames: RegExp | null = null;

/** Artists, songs, albums, members, labels and genres keep their own name in every language. */
export function namesPattern(): RegExp {
  if (knownNames) return knownNames;
  const names = new Set<string>();
  ['music_dna_compiled.json', 'offline_artist_knowledge.json', 'artist_enrichment.json', 'recent_pulse.json']
    .forEach(file => collectNames(readData(file), '', names));
  const ontology = readData('genre_ontology.v1.json') as { terms: { canonicalName: string }[] };
  ontology.terms.forEach(term => names.add(term.canonicalName));
  const escaped = [...names]
    .sort((left, right) => right.length - left.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  knownNames = new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  return knownNames;
}

const words = (list: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list})(?![\\p{L}\\p{N}])`, 'iu');

const BRANDS = /\b(?:nova|music lab|kevin|cusnir|lirioth|teltanion|neopolis|spotify|last\.fm|youtube|apple|listenbrainz|musicbee|musicbrainz|wikidata|wikipedia|wikimedia|commons|deezer|gemini|google|whatsapp|github|linkedin|android|windows|chromecast)\b|\bCC (?:BY|BY-SA|BY-ND|0)\b/giu;

const SPANISH = words(
  'era de|noche|tarde|madrugada|mañana|datos|importados|canci[oó]n|canciones|escuchas?|reproducciones|'
  + 'año|años|según|también|artistas|álbum|archivo|melancol[ií]a|rebeld[ií]a|romanticismo|futurismo|'
  + 'de la|de los|de las|en el|en la|para|con el|con la|una|que',
);
const ENGLISH = words(
  'the|and|of|with|from|your|this|these|is|are|was|by|plays|listens|listening|hours|years?|artists|tracks|albums|'
  + 'melancholy|catharsis|cathartic|brightness|vocals|drums|keyboard|'
  + 'United Kingdom|United States|Germany|France|Sweden|Finland|Norway|Denmark|Netherlands|Switzerland|Ireland|'
  + 'Iceland|Italy|Spain|Poland|Russia|Brazil|Japan|New Zealand|South Korea|South Africa',
);

/** Words Spanish-speaking listeners use as they are. ListenBrainz calls what it exports "listens". */
const SPANISH_LOANWORDS = /(?<![\p{L}])(?:plays|listens)(?![\p{L}])/giu;

/** The strings a visitor meets in a language they did not choose, each with the first word that gives it away. */
export function foreignStrings(strings: PageString[], lang: Lang): string[] {
  const unique = new Map(strings.filter(item => item.visible).map(item => [item.text, item]));
  return [...unique.values()].flatMap(({ text, from }) => {
    const rest = text.replace(namesPattern(), ' ').replace(BRANDS, ' ');
    const word = lang === 'en' ? SPANISH.exec(rest)
      : lang === 'es' ? ENGLISH.exec(rest.replace(SPANISH_LOANWORDS, ' '))
        : ENGLISH.exec(rest) ?? SPANISH.exec(rest);
    return word ? [`${from === 'text' ? '' : `[${from}] `}${text.slice(0, 120)} <${word[0]}>`] : [];
  });
}
