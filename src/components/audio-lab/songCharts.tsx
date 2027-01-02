/** Small pictures of one reading each. Every figure they show is also written in the table of the room. */
import { useEffect, useRef, type CSSProperties } from 'react';
import type { KeyMode, LoudnessCurve, SpectralRegionDifference, SpectralRegionShare, StereoScope } from '../../engines/audio';
import type { Lang } from '../../utils/i18n';
import { figuresFor, noteName, regionLimits, regionName, STREAMING_LUFS } from './audioLabWords';
import { scopePixels, type SongPalette } from './songPainters';

/* ── Notes: twelve columns of light standing on the keys of a piano ─────── */

const WHITE_KEYS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_KEYS = [1, 3, 6, 8, 10];
/** Centre of every key along the octave, in widths of a white key. */
const KEY_CENTER = [0.5, 1, 1.5, 2, 2.5, 3.5, 4, 4.5, 5, 5.5, 6, 6.5];
const along = (pitchClass: number) => `${((100 * KEY_CENTER[pitchClass]) / 7).toFixed(2)}%`;

interface NoteKeysProps {
  /** How much each note sounds, from C up; the twelve shares sum 1. */
  chroma: number[];
  /** Notes of the scale from its tonic up; empty when no key was read. */
  scale: number[];
  mode: KeyMode;
  lang: Lang;
}

export function NoteKeys({ chroma, scale, mode, lang }: NoteKeysProps) {
  const { percent, list } = figuresFor(lang);
  const most = Math.max(...chroma);
  const spoken = list(chroma.map((share, pitchClass) => `${noteName(pitchClass, mode, lang)} ${percent(share)}`));
  const key = (pitchClass: number, color: 'white' | 'black') => (
    <span
      key={pitchClass}
      className={`audio-lab__key audio-lab__key--${color}`}
      data-in-scale={scale.includes(pitchClass) || undefined}
      data-tonic={scale[0] === pitchClass || undefined}
      style={color === 'black' ? { left: along(pitchClass) } : undefined}
    >
      <bdi>{noteName(pitchClass, mode, lang, true)}</bdi>
    </span>
  );
  return (
    <div className="audio-lab__notes" dir="ltr" role="img" aria-label={spoken}>
      <div className="audio-lab__note-bars">
        {chroma.map((share, pitchClass) => (
          <span
            key={KEY_CENTER[pitchClass]}
            data-in-scale={scale.length === 0 || scale.includes(pitchClass) || undefined}
            style={{ left: along(pitchClass), '--level': (share / most).toFixed(3) } as CSSProperties}
          />
        ))}
      </div>
      <div className="audio-lab__keyboard">
        {WHITE_KEYS.map((pitchClass) => key(pitchClass, 'white'))}
        {BLACK_KEYS.map((pitchClass) => key(pitchClass, 'black'))}
      </div>
    </div>
  );
}

/* ── Loudness over the song ─────────────────────────────────────────────── */

const QUIETEST_LUFS = -60;

interface LoudnessLineProps {
  curve: LoudnessCurve;
  seconds: number;
  average: number | null;
  averageLabel: string;
  streamingLabel: string;
  description: string;
  lang: Lang;
}

export function LoudnessLine({ curve, seconds, average, averageLabel, streamingLabel, description, lang }: LoudnessLineProps) {
  const { number, clock } = figuresFor(lang);
  const loudest = curve.values.reduce((most, value) => Math.max(most, value), STREAMING_LUFS);
  const top = Math.min(0, 5 * Math.ceil((loudest + 1) / 5));
  const bottom = Math.max(QUIETEST_LUFS, 10 * Math.floor(((average ?? loudest) - 14) / 10));
  const heightOf = (lufs: number) => (100 * (top - Math.min(top, Math.max(bottom, lufs)))) / (top - bottom);
  const points = Array.from(curve.values, (value, index) => {
    const at = curve.startSeconds + index * curve.stepSeconds;
    return `${((100 * at) / seconds).toFixed(2)},${heightOf(value).toFixed(2)}`;
  });
  const first = points[0].split(',')[0];
  const last = points[points.length - 1].split(',')[0];
  const grid: number[] = [];
  for (let lufs = 10 * Math.floor(top / 10); lufs >= bottom; lufs -= 10) grid.push(lufs);
  return (
    <div className="audio-lab__loudness" dir="ltr" role="img" aria-label={description}>
      <div className="audio-lab__loudness-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path className="audio-lab__loudness-field" d={`M${first},100L${points.join('L')}L${last},100Z`} />
          <path className="audio-lab__loudness-halo" d={`M${points.join('L')}`} />
          <path className="audio-lab__loudness-line" d={`M${points.join('L')}`} />
        </svg>
        {grid.map((lufs) => (
          <span key={lufs} className="audio-lab__level" style={{ top: `${heightOf(lufs)}%` }}>
            <i>{number(lufs)}</i>
          </span>
        ))}
        <span className="audio-lab__level audio-lab__level--streaming" style={{ top: `${heightOf(STREAMING_LUFS)}%` }}>
          <b>{`${streamingLabel} ${number(STREAMING_LUFS)}`}</b>
        </span>
        {average !== null && average > bottom && (
          <span className="audio-lab__level audio-lab__level--average" style={{ top: `${heightOf(average)}%` }}>
            <b>{`${averageLabel} ${number(average, 1)}`}</b>
          </span>
        )}
      </div>
      <div className="audio-lab__times">
        {[0, 0.5, 1].map((share) => (
          <span key={share}>{clock(share * seconds)}</span>
        ))}
      </div>
    </div>
  );
}

/* ── Oscilloscope ───────────────────────────────────────────────────────── */

export function StereoScreen({ scope, palette, description }: { scope: StereoScope; palette: SongPalette; description: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    target.width = scope.size;
    target.height = scope.size;
    target.getContext('2d')?.putImageData(new ImageData(scopePixels(scope, palette), scope.size, scope.size), 0, 0);
  }, [scope, palette]);
  return (
    <div className="audio-lab__scope" role="img" aria-label={description}>
      <div className="audio-lab__scope-glass">
        <canvas ref={canvas} />
      </div>
    </div>
  );
}

/* ── Spectrum by region ─────────────────────────────────────────────────── */

export function BalanceMeters({ balance, lang }: { balance: SpectralRegionShare[]; lang: Lang }) {
  const { percent } = figuresFor(lang);
  const most = Math.max(...balance.map(({ share }) => share));
  return (
    <ul className="audio-lab__meters">
      {balance.map((region) => (
        <li key={region.id}>
          <span>{regionName(region.id, lang)}</span>
          <small>{regionLimits(region, lang)}</small>
          <strong>{percent(region.share)}</strong>
          <span className="audio-lab__meter" aria-hidden="true">
            <i style={{ inlineSize: `${(100 * region.share) / most}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Most of a region that the two-sided meter can show, in dB. */
const WIDEST_DB = 12;

export function DifferenceMeters({ differences, lang }: { differences: SpectralRegionDifference[]; lang: Lang }) {
  const { amount } = figuresFor(lang);
  return (
    <ul className="audio-lab__meters">
      {differences.map((region) => {
        const reach = (50 * Math.min(WIDEST_DB, Math.abs(region.differenceDb))) / WIDEST_DB;
        return (
          <li key={region.id}>
            <span>{regionName(region.id, lang)}</span>
            <small>{regionLimits(region, lang)}</small>
            <strong>{amount(region.differenceDb, 1, 'dB', true)}</strong>
            <span className="audio-lab__meter audio-lab__meter--centred" aria-hidden="true">
              <i style={{ inlineSize: `${reach}%`, insetInlineStart: region.differenceDb < 0 ? `${50 - reach}%` : '50%' }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
