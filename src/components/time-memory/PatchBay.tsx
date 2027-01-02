import type { CSSProperties } from 'react';
import ArtistAvatar, { getArtistPrimaryImageCandidate } from '../ArtistAvatar';
import { useApp } from '../../context/AppContext';
import { pulseCopy } from './pulseCopy';

export interface PatchedArtist {
  name: string;
  /** Picture saved with the snapshot, for artists the museum has no photo of. */
  image: string;
  /** Position in the whole archive, or `null` outside its ranking. */
  rank: number | null;
  plays: number | null;
}

/** Height of one socket in the drawing. Only the proportion matters. */
const ROW = 100;

/** Cable between two sockets: it leaves straight, sags across and arrives straight. */
export function cablePath(from: number, to: number): string {
  const start = from * ROW + ROW / 2;
  const end = to * ROW + ROW / 2;
  return `M0 ${start} C45 ${start} 55 ${end} 100 ${end}`;
}

/** Order of a day on the left, order of the archive on the right, one cable each. */
export default function PatchBay({ artists, onOpen }: {
  artists: readonly PatchedArtist[];
  onOpen: (name: string) => void;
}) {
  const { t, lang } = useApp();
  const copy = pulseCopy(lang);
  const ranked = artists
    .filter(artist => artist.rank !== null)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const fresh = artists.filter(artist => artist.rank === null);
  const archiveOrder = [...ranked, ...fresh];

  return (
    <div className="pu-patch" style={{ '--pu-rows': artists.length } as CSSProperties}>
      <h3 className="pu-patch__head">{copy.nowColumn}</h3>
      <h3 className="pu-patch__head pu-patch__head--archive">{copy.archiveColumn}</h3>

      <ol className="pu-patch__now">
        {artists.map((artist, index) => (
          <li key={artist.name}>
            <button
              type="button"
              className="tm-focus"
              aria-label={copy.openTop(artist.name)}
              onClick={() => onOpen(artist.name)}
            >
              <span className="pu-patch__order" aria-hidden="true">{index + 1}</span>
              <ArtistAvatar
                name={artist.name}
                size={72}
                tooltip={false}
                decorative
                overrideSrc={getArtistPrimaryImageCandidate(artist.name) ? undefined : artist.image || undefined}
              />
              <bdi>{artist.name}</bdi>
            </button>
            <span className="pu-patch__socket" aria-hidden="true" />
          </li>
        ))}
      </ol>

      <svg
        className="pu-patch__cables"
        viewBox={`0 0 100 ${artists.length * ROW}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {artists.map((artist, index) => (artist.rank === null ? null : (
          <g key={artist.name} style={{ '--pu-order': index } as CSSProperties} data-lead={index === 0 || undefined}>
            <path className="pu-patch__shadow" d={cablePath(index, archiveOrder.indexOf(artist))} />
            <path className="pu-patch__cable" d={cablePath(index, archiveOrder.indexOf(artist))} />
          </g>
        )))}
      </svg>

      <ol className="pu-patch__archive">
        {archiveOrder.map(artist => (
          <li key={artist.name} data-fresh={artist.rank === null || undefined}>
            <span className="pu-patch__socket" aria-hidden="true" />
            <div>
              {artist.rank !== null ? <p className="pu-patch__rank">{artist.rank}</p> : null}
              <p><bdi>{artist.name}</bdi></p>
              {artist.plays !== null ? <p>{copy.plays(artist.plays)}</p> : null}
              <p className="pu-patch__tag">{artist.rank !== null ? t.pulse.stillReigning : t.pulse.newBlood}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
