import { useState } from 'react';
import type { TopTrack } from '../../types';
import type { Lang } from '../../utils/i18n';
import { grooveBands } from './findings';
import { playsOf } from './listenerCopy';
import Sleeve from './Sleeve';
import './findingRoom.css';

interface GrooveRecordProps {
  tracks: readonly TopTrack[];
  lang: Lang;
  label: string;
}

const trackKey = (track: TopTrack) => `${track.artist}|||${track.title}`;

/**
 * One record that holds the most played songs. Pointing at a song, or moving
 * to it with the keyboard, lights its grooves and puts its cover on the label.
 */
export default function GrooveRecord({ tracks, lang, label }: GrooveRecordProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const bands = grooveBands(tracks);
  const active = bands.find(band => trackKey(band.track) === activeKey) ?? bands[0];
  if (!active) return null;

  return (
    <div className="finding-groove">
      <div className="finding-disc" aria-hidden="true">
        <svg viewBox="-1 -1 2 2">
          {bands.map(({ track, outer, inner }) => (
            <g key={trackKey(track)} onPointerEnter={() => setActiveKey(trackKey(track))}>
              <circle
                className="finding-disc__band"
                data-active={track === active.track}
                r={(outer + inner) / 2}
                strokeWidth={Math.max(0.004, outer - inner - 0.012)}
              />
              <circle className="finding-disc__gap" r={inner} />
            </g>
          ))}
        </svg>
        <span className="finding-disc__label">
          <Sleeve key={trackKey(active.track)} artist={active.track.artist} title={active.track.title} kind="track" pixels={220} decorative />
        </span>
      </div>
      <ol className="finding-songs" aria-label={label}>
        {bands.map(({ track }) => (
          <li key={trackKey(track)}>
            <button
              type="button"
              aria-pressed={track === active.track}
              onClick={() => setActiveKey(trackKey(track))}
              onFocus={() => setActiveKey(trackKey(track))}
              onPointerEnter={() => setActiveKey(trackKey(track))}
            >
              <Sleeve artist={track.artist} title={track.title} kind="track" pixels={64} decorative />
              <span className="min-w-0">
                <bdi dir="auto" className="lst-name block">{track.title}</bdi>
                <bdi dir="auto" className="lst-small block">{track.artist}</bdi>
              </span>
              <span className="lst-small finding-songs__plays">{playsOf(track.plays, lang)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
