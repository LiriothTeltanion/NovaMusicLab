import { useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { MusicDnaData } from '../../types';
import { pickLanguage, type Lang } from '../../utils/i18n';
import ArtistFactSheet from './ArtistFactSheet';
import ArtistRecord from './ArtistRecord';
import { buildArtistStory, pickArtistHeadline, type ArtistStory } from './artistStory';
import { formatShare, isolate, playsOf, wordArtistHeadline } from './listenerCopy';
import Portrait, { hasPortrait } from './Portrait';
import { useSeenOnce } from './useSeenOnce';
import './dashboardRoom.css';

const SHELF_SIZE = 5;

interface DashboardOpeningProps {
  data: MusicDnaData;
  lang: Lang;
  titleId: string;
  title: string;
  note: string;
  openArtistLabel: (name: string) => string;
  onOpenArtist: (name: string) => void;
}

const copyFor = (lang: Lang) => pickLanguage(lang, {
  en: {
    shelf: 'The five artists played most',
    show: (rank: number, name: string) => `Show number ${rank}: ${name}`,
    rim: (artist: string, share: string) => `The lit rim is this record's share of ${artist}: ${share}.`,
    more: 'More about this artist',
  },
  es: {
    shelf: 'Los cinco artistas más escuchados',
    show: (rank: number, name: string) => `Mostrar el número ${rank}: ${name}`,
    rim: (artist: string, share: string) => `El borde encendido es la parte de ${artist} que sale de este disco: ${share}.`,
    more: 'Más sobre este artista',
  },
  he: {
    shelf: 'חמשת האמנים המושמעים ביותר',
    show: (rank: number, name: string) => `הצגת מקום ${rank}: ${name}`,
    rim: (artist: string, share: string) => `השוליים המוארים הם חלקו של האלבום הזה בהשמעות של ${artist}: ${share}.`,
    more: 'עוד על האמן',
  },
});

/**
 * The room opens with a person, not with a panel of figures: the most played
 * artist, the record that explains them, and the next four waiting on a shelf.
 */
export default function DashboardOpening({
  data, lang, titleId, title, note, openArtistLabel, onOpenArtist,
}: DashboardOpeningProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const seen = useSeenOnce(stageRef);
  const copy = copyFor(lang);
  const stories = useMemo(
    () => data.top_artists.slice(0, SHELF_SIZE)
      .map(artist => buildArtistStory(data, artist.name))
      .filter((story): story is ArtistStory => story !== null),
    [data],
  );
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const story = stories.find(row => row.name === selectedName) ?? stories[0];

  const standfirst = (
    <p className="studio-body">
      <strong id={titleId} className="lst-runin">{title}</strong>{' '}{note}
    </p>
  );
  if (!story) return standfirst;

  const showsPerson = hasPortrait(story.name);

  return (
    <div ref={stageRef} data-seen={seen} className="lst-opening">
      <div className="lst-opening__copy">
        <h2 className="studio-headline lst-headline lst-headline--lead" aria-live="polite">
          {wordArtistHeadline(pickArtistHeadline(story, data.top_tracks.length), lang)}
        </h2>
        {standfirst}
      </div>

      <div key={story.name} className="lst-opening__picture" data-person={showsPerson}>
        <Portrait name={story.name} lang={lang} pixels={560} priority={story.rank === 1} className="lst-opening__portrait" />
        <div className="lst-opening__record">
          <ArtistRecord story={story} pixels={showsPerson ? 300 : 560} disc="out" showShare priority={story.rank === 1} />
        </div>
        {story.record && (
          <p className="lst-small lst-opening__rim">
            {copy.rim(isolate(story.name), formatShare(story.record.share, lang))}
          </p>
        )}
      </div>

      <div className="lst-opening__facts">
        <ArtistFactSheet story={story} lang={lang} />
        <button type="button" className="lst-button" onClick={() => onOpenArtist(story.name)} aria-label={openArtistLabel(story.name)}>
          <span>{copy.more}</span>
          <ArrowUpRight className="nova-mirror-rtl h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      <ol className="lst-shelf" aria-label={copy.shelf}>
        {stories.map((row, index) => (
          <li key={row.name} style={{ transitionDelay: `${index * 70}ms` }}>
            <button
              type="button"
              className="lst-shelf__item"
              aria-pressed={row.name === story.name}
              aria-label={`${copy.show(row.rank, row.name)}, ${playsOf(row.plays, lang)}`}
              onClick={() => setSelectedName(row.name)}
            >
              <ArtistRecord story={row} pixels={230} disc="peek" />
              <span className="lst-shelf__text">
                <bdi dir="auto" className="lst-name">{row.name}</bdi>
                <span className="lst-small">{playsOf(row.plays, lang)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
