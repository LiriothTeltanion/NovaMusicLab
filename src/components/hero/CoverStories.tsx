import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { MusicDnaData } from '../../types';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import { getOpenKnowledgeArtistImageUrl } from '../ArtistAvatar';
import { buildCoverIssue, type CoverHeadline, type CoverStory } from './coverIssue';
import './CoverStories.css';

interface PortraitFacts { credit: string; license: string; licenseUrl: string | null; page: string; members?: string[] }
type FactsIndex = Record<string, PortraitFacts>;

const isolate = (value: string | number) => `\u2068${value}\u2069`;

const COPY = {
  en: {
    headline: (line: CoverHeadline) => {
      switch (line.kind) {
        case 'alone': return `This archive belongs to ${isolate(line.artist)}.`;
        case 'split': return `${isolate(line.artist)} tops the archive. The most-played song belongs to ${isolate(line.trackArtist)}.`;
        case 'double': return `${isolate(line.artist)} tops the archive, and has its most-played song too.`;
        default: return `${isolate(line.artist)} tops the archive. ${isolate(line.next)} comes next.`;
      }
    },
    deck: (count: number, plays: string, share: string | null) => count === 1
      ? `${plays} plays${share ? `, ${share} of everything here` : ''}.`
      : `The ${count} most-played artists add up to ${plays} plays${share ? `, ${share} of everything here` : ''}.`,
    list: 'Most-played artists', plays: 'plays',
    track: (title: string, plays: string) => `Most-played song: “${isolate(title)}”, ${plays} plays.`,
    album: (title: string, plays: string) => `Most-played album: “${isolate(title)}”, ${plays} plays.`,
    led: (years: string) => `Artist of the year in ${years}.`,
    members: (names: string) => `Line-up according to MusicBrainz: ${names}.`,
    open: (artist: string) => `Read the profile of ${isolate(artist)}`,
    photo: 'Photo', noPhoto: 'No reviewed photo with a free licence yet',
  },
  es: {
    headline: (line: CoverHeadline) => {
      switch (line.kind) {
        case 'alone': return `Este archivo es de ${isolate(line.artist)}.`;
        case 'split': return `${isolate(line.artist)} encabeza el archivo. La canción más escuchada es de ${isolate(line.trackArtist)}.`;
        case 'double': return `${isolate(line.artist)} encabeza el archivo y también tiene la canción más escuchada.`;
        default: return `${isolate(line.artist)} encabeza el archivo. Le sigue ${isolate(line.next)}.`;
      }
    },
    deck: (count: number, plays: string, share: string | null) => count === 1
      ? `${plays} reproducciones${share ? `, el ${share} de todo lo que hay aquí` : ''}.`
      : `Los ${count} artistas más escuchados suman ${plays} reproducciones${share ? `, el ${share} de todo lo que hay aquí` : ''}.`,
    list: 'Artistas más escuchados', plays: 'reproducciones',
    track: (title: string, plays: string) => `La canción más escuchada: «${isolate(title)}», ${plays} reproducciones.`,
    album: (title: string, plays: string) => `El disco más escuchado: «${isolate(title)}», ${plays} reproducciones.`,
    led: (years: string) => `Artista del año en ${years}.`,
    members: (names: string) => `Formación según MusicBrainz: ${names}.`,
    open: (artist: string) => `Leer el perfil de ${isolate(artist)}`,
    photo: 'Foto', noPhoto: 'Aún no hay una foto revisada con licencia libre',
  },
  he: {
    headline: (line: CoverHeadline) => {
      switch (line.kind) {
        case 'alone': return `הארכיון הזה שייך ל־${isolate(line.artist)}.`;
        case 'split': return `${isolate(line.artist)} בראש הארכיון. השיר המושמע ביותר הוא של ${isolate(line.trackArtist)}.`;
        case 'double': return `${isolate(line.artist)} בראש הארכיון, וגם השיר המושמע ביותר שם.`;
        default: return `${isolate(line.artist)} בראש הארכיון. אחריו ${isolate(line.next)}.`;
      }
    },
    deck: (count: number, plays: string, share: string | null) => count === 1
      ? `${isolate(plays)} השמעות${share ? `, ${isolate(share)} מכל מה שיש כאן` : ''}.`
      : `${isolate(count)} האמנים המושמעים ביותר מצטברים ל־${isolate(plays)} השמעות${share ? `, ${isolate(share)} מכל מה שיש כאן` : ''}.`,
    list: 'האמנים המושמעים ביותר', plays: 'השמעות',
    track: (title: string, plays: string) => `השיר המושמע ביותר: „${isolate(title)}”, ${isolate(plays)} השמעות.`,
    album: (title: string, plays: string) => `האלבום המושמע ביותר: „${isolate(title)}”, ${isolate(plays)} השמעות.`,
    led: (years: string) => `אמן השנה ב־${years}.`,
    members: (names: string) => `ההרכב לפי MusicBrainz: ${names}.`,
    open: (artist: string) => `לקריאת הפרופיל של ${isolate(artist)}`,
    photo: 'צילום', noPhoto: 'עדיין אין תצלום שנבדק עם רישיון חופשי',
  },
} satisfies Record<Lang, unknown>;

/** Portrait facts are a small separate file, fetched only when this spread mounts. */
function usePortraitFacts() {
  const [facts, setFacts] = useState<FactsIndex>({});
  useEffect(() => {
    let active = true;
    import('../../data/cover_artist_facts.json')
      .then(module => { if (active) setFacts(module.default as FactsIndex); })
      .catch(() => { /* the spread still reads well without line-ups; photos wait for their credit */ });
    return () => { active = false; };
  }, []);
  return facts;
}

interface CoverStoriesProps {
  data: MusicDnaData;
  lang: Lang;
  onOpenArtist?: (artistName: string) => void;
}

/** The cover story: the leading artists as a contents page, one of them open with a full portrait. */
export default function CoverStories({ data, lang, onOpenArtist }: CoverStoriesProps) {
  const copy = pickLanguage(lang, COPY);
  const locale = localeFor(lang);
  const facts = usePortraitFacts();
  const issue = useMemo(() => buildCoverIssue(data), [data]);
  const [chosen, setChosen] = useState(0);
  const active = Math.min(chosen, issue.stories.length - 1);
  const story = issue.stories[active];
  if (!story || !issue.headline) return null;

  const number = (value: number) => value.toLocaleString(locale);
  const share = issue.share === null
    ? null
    : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: issue.share < 10 ? 1 : 0 }).format(issue.share / 100);
  const list = (values: readonly string[]) => new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(values.map(isolate));
  const factsOf = (name: string): PortraitFacts | undefined => facts[name.normalize('NFC').trim().toLowerCase()];

  const details = (item: CoverStory): ReactNode => {
    const members = factsOf(item.name)?.members;
    return (
      <>
        {item.genre ? <p><bdi>{item.genre}</bdi></p> : null}
        {item.yearsLed.length > 0 ? <p>{copy.led(list(item.yearsLed.map(String)))}</p> : null}
        {item.topTrack ? <p>{copy.track(item.topTrack.title, number(item.topTrack.plays))}</p> : null}
        {item.topAlbum ? <p>{copy.album(item.topAlbum.title, number(item.topAlbum.plays))}</p> : null}
        {members ? <p>{copy.members(list(members))}</p> : null}
      </>
    );
  };

  // A portrait is only shown together with its author and licence.
  const portrait = factsOf(story.name);
  const photo = portrait ? getOpenKnowledgeArtistImageUrl(story.name, 600) : null;

  return (
    <section className="nova-cover" aria-labelledby="nova-cover-title" data-testid="hero-cover-stories">
      <header className="nova-cover__header">
        <h2 id="nova-cover-title">{copy.headline(issue.headline)}</h2>
        <p>{copy.deck(issue.stories.length, number(issue.plays), share)}</p>
      </header>

      <figure className="nova-cover__figure">
        <div className="nova-cover__frame">
          <span className="nova-cover__name-plate" aria-hidden="true"><bdi dir="auto">{story.name}</bdi></span>
          {photo ? (
            <img key={photo} src={photo} alt={story.name} width={960} height={1200} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          ) : null}
        </div>
        <figcaption>
          {photo && portrait ? (
            <>
              {copy.photo}: <a href={portrait.page} target="_blank" rel="noreferrer"><bdi>{portrait.credit}</bdi></a>
              {' · '}
              {portrait.licenseUrl ? <a href={portrait.licenseUrl} target="_blank" rel="noreferrer"><bdi dir="ltr">{portrait.license}</bdi></a> : <bdi dir="ltr">{portrait.license}</bdi>}
            </>
          ) : copy.noPhoto}
        </figcaption>
      </figure>

      <ol className="nova-cover__contents" aria-label={copy.list}>
        {issue.stories.map((item, index) => {
          const open = index === active;
          return (
            <li key={item.name} data-open={open}>
              <button type="button" aria-expanded={open} aria-controls={`nova-cover-story-${index}`} onClick={() => setChosen(index)}>
                <bdi dir="auto" className="nova-cover__artist">{item.name}</bdi>
                <span className="nova-cover__plays"><bdi dir="ltr">{number(item.plays)}</bdi> <small>{copy.plays}</small></span>
              </button>
              <div id={`nova-cover-story-${index}`} className="nova-cover__story" inert={!open}>
                <div>
                  {details(item)}
                  {onOpenArtist ? (
                    <button type="button" className="nova-cover__open" onClick={() => onOpenArtist(item.name)}>
                      {copy.open(item.name)}
                      <ArrowUpRight className="nova-mirror-rtl h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
