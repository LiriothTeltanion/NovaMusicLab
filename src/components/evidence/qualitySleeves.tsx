import type { CSSProperties } from 'react';
import { useApp } from '../../context/AppContext';
import { CoverTile, useOpenArtist } from './kit';
import { otherSleeves, playsLabel, roomLabels, sleevesCount } from './qualityCopy';
import type { BareSleeves } from './qualityReport';
import { useArrival } from './useArrival';
import './quality.css';

/** One cool ink per place on the wall, so no two neighbours share a colour. */
const SLEEVE_HUES = [214, 190, 236, 172, 250];

/** Letters of the longest word of a name, which decide how large it can be set. */
const longestWord = (name: string) => Math.max(1, ...name.split(/\s+/).map(word => Array.from(word).length));

/**
 * The artists the catalog cannot describe, as records in blank sleeves. The
 * record slides out because the plays are real; the sleeve only carries a name
 * because nothing else is on file.
 */
export function BlankSleeves({ sleeves }: { sleeves: BareSleeves }) {
  const { lang } = useApp();
  const openArtist = useOpenArtist();
  const [ref, arrived] = useArrival<HTMLElement>(0.25);
  const labels = roomLabels(lang);

  return (
    <figure ref={ref} data-arrived={arrived} data-count={sleeves.sleeves.length} className="qual-wall">
      <ul className="qual-wall__list" role="list">
        {sleeves.sleeves.map((artist, index) => {
          const plays = playsLabel(artist.plays, lang);
          return (
            <li key={artist.name}>
              <button
                type="button"
                className="qual-sleeve"
                aria-label={labels.openSleeve(artist.name, plays)}
                onClick={() => openArtist(artist.name)}
              >
                <span className="ev-disc qual-sleeve__disc" aria-hidden="true" />
                {/* A tile prints a title over a line: here, the artist over the plays. */}
                <CoverTile
                  className="qual-sleeve__cover"
                  title={artist.name}
                  artist={plays}
                  size={index ? 200 : 420}
                  decorative
                  style={{
                    '--ev-hue': SLEEVE_HUES[index % SLEEVE_HUES.length],
                    '--qual-letters': longestWord(artist.name),
                  } as CSSProperties}
                />
              </button>
            </li>
          );
        })}
      </ul>
      <figcaption className="ev-note qual-wall__caption">
        {sleevesCount(sleeves, lang)}{' '}
        {otherSleeves(sleeves.others, lang).map((part, index) => ('artist' in part ? (
          <button
            key={part.artist}
            type="button"
            className="ev-link"
            aria-label={labels.open(part.artist)}
            onClick={() => openArtist(part.artist)}
          >
            <bdi>{part.artist}</bdi>
          </button>
        ) : <span key={`${index}-${part.text}`}>{part.text}</span>))}
      </figcaption>
    </figure>
  );
}
