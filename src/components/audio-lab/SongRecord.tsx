import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { GrooveTrace, WaveformOutline } from '../../engines/audio';
import type { Playhead } from './playhead';
import {
  ARM_REST_DEGREES,
  GROOVE_INNER,
  GROOVE_OUTER,
  armDegrees,
  planCut,
  platterDegrees,
  radiusAt,
  secondsAtRadius,
} from './recordGeometry';
import { paintRecordRows, type SongPalette } from './songPainters';

/** The whole deck in hundredths of the record's radius, with the spindle at the origin. */
const DECK_VIEW = '-104 -117 234 221';
/** The record is painted larger than it is shown, so its grooves stay fine on any screen. */
const OVERSAMPLING = 1.6;
const SIZE_STEP = 200;
const MAX_SIZE = 1400;
/** Time a frame may spend painting, in milliseconds. */
const PAINT_BUDGET_MS = 8;
/** Level at the bottom of the meter. */
const METER_FLOOR_DB = -42;

export interface SongOnRecord {
  groove: GrooveTrace;
  outline: WaveformOutline;
  seconds: number;
}

interface SongRecordProps {
  /** `null` without a song: blank vinyl. */
  song: SongOnRecord | null;
  /** 0..1 while the engine listens, and the arm goes with it. */
  progress: number | null;
  palette: SongPalette;
  playhead: Playhead;
  playing: boolean;
  /** `false` keeps the platter still. */
  moves: boolean;
  /** Lines of the paper label: the mark above the hole, the rest under it. */
  label: string[];
  formatTime: (seconds: number) => string;
  onSeek: (seconds: number) => void;
}

const meterLevel = (amplitude: number) => (amplitude > 0 ? Math.max(0, 1 - (20 * Math.log10(amplitude)) / METER_FLOOR_DB) : 0);

/**
 * A turntable with the song cut on its record. Whatever lies under the needle
 * is the moment that sounds. It is a picture: every figure is also in the text
 * of the room, and the tape below moves the needle from the keyboard.
 */
export default function SongRecord({ song, progress, palette, playhead, playing, moves, label, formatTime, onSeek }: SongRecordProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const platter = useRef<HTMLDivElement>(null);
  const arm = useRef<SVGSVGElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  const [cutSong, setCutSong] = useState<SongOnRecord | null>(null);
  const [aim, setAim] = useState<number | null>(null);
  const cut = useMemo(() => (song ? planCut(song.seconds) : null), [song]);

  useEffect(() => {
    const target = canvas.current;
    if (!target || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      const wanted = target.clientWidth * Math.max(OVERSAMPLING, Math.min(2, window.devicePixelRatio));
      setSize(Math.min(MAX_SIZE, Math.ceil(wanted / SIZE_STEP) * SIZE_STEP));
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const target = canvas.current;
    if (!song || !cut || !target || size === 0) return undefined;
    target.width = size;
    target.height = size;
    const context = target.getContext('2d');
    if (!context) return undefined;
    const image = context.createImageData(size, size);
    let row = 0;
    let frame = 0;
    const paint = () => {
      const until = performance.now() + PAINT_BUDGET_MS;
      const from = row;
      while (row < size && performance.now() < until) {
        const to = Math.min(size, row + 8);
        paintRecordRows(image.data, size, row, to, palette, cut, song.groove);
        row = to;
      }
      context.putImageData(image, 0, 0, 0, from, size, row - from);
      if (row < size) frame = requestAnimationFrame(paint);
      else setCutSong(song);
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [song, cut, palette, size]);

  useEffect(() => {
    if (!song || !cut) return undefined;
    return playhead.follow((seconds) => {
      if (arm.current) arm.current.style.rotate = `${armDegrees(radiusAt(cut, seconds)).toFixed(3)}deg`;
      if (platter.current && moves) platter.current.style.rotate = `${(platterDegrees(cut, seconds) % 360).toFixed(2)}deg`;
      const column = Math.min(song.outline.columns - 1, Math.floor((seconds / song.seconds) * song.outline.columns));
      meter.current?.style.setProperty('--left', playing ? meterLevel(song.outline.left[column]).toFixed(3) : '0');
      meter.current?.style.setProperty('--right', playing ? meterLevel(song.outline.right[column]).toFixed(3) : '0');
    });
  }, [song, cut, playhead, playing, moves]);

  const radiusUnder = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const radius = Math.hypot(((event.clientX - box.left) * 2) / box.width - 1, ((event.clientY - box.top) * 2) / box.height - 1);
    return song && radius >= GROOVE_INNER && radius <= GROOVE_OUTER ? radius : null;
  };
  const dropNeedle = (event: PointerEvent<HTMLDivElement>) => {
    const radius = radiusUnder(event);
    if (cut && radius !== null) onSeek(secondsAtRadius(cut, radius));
  };

  const restDegrees = progress === null ? ARM_REST_DEGREES : armDegrees(GROOVE_OUTER - progress * (GROOVE_OUTER - GROOVE_INNER));
  const listening = progress !== null && moves;

  return (
    <div
      className="audio-lab__deck"
      dir="ltr"
      aria-hidden="true"
      data-listening={listening || undefined}
      data-turning={listening || (playing && moves) || undefined}
    >
      <svg className="audio-lab__deck-art" viewBox={DECK_VIEW}>
        <defs>
          <linearGradient id="audio-lab-steel" x1="0" x2="1">
            <stop offset="0" stopColor="#3b4a5f" />
            <stop offset="0.32" stopColor="#e3ebf5" />
            <stop offset="0.6" stopColor="#93a4ba" />
            <stop offset="1" stopColor="#3b4a5f" />
          </linearGradient>
          <radialGradient id="audio-lab-dome" cx="0.36" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#f4f8fd" />
            <stop offset="0.45" stopColor="#93a4ba" />
            <stop offset="1" stopColor="#2b3646" />
          </radialGradient>
        </defs>
        {/* Well of the arm, its rest and the lamp that lights the dots of the rim. */}
        <circle cx="106" cy="-94" r="19.5" fill="#0a111d" stroke="#3b4a5f" strokeWidth="0.8" />
        <circle cx="106" cy="-94" r="15.5" fill="url(#audio-lab-dome)" opacity="0.5" />
        <rect x="104.2" y="-10.5" width="10" height="7" rx="2" fill="url(#audio-lab-steel)" />
        <circle cx="-83" cy="83" r="6.4" fill="url(#audio-lab-dome)" />
        <circle className="audio-lab__lamp" cx="-83" cy="83" r="3" />
      </svg>

      <div
        className="audio-lab__disc"
        data-aimed={aim !== null || undefined}
        onPointerMove={(event) => setAim(radiusUnder(event))}
        onPointerLeave={() => setAim(null)}
        onClick={dropNeedle}
      >
        <div ref={platter} className="audio-lab__platter">
          <span className="audio-lab__rim" />
          <span className="audio-lab__vinyl" />
          <canvas ref={canvas} className="audio-lab__grooves" data-cut={(song !== null && cutSong === song) || undefined} />
          <span className="audio-lab__label">
            {label.map((line) => (
              <bdi key={line}>{line}</bdi>
            ))}
          </span>
        </div>
        <span className="audio-lab__light" />
        <span className="audio-lab__spindle" />
        {aim !== null && cut && (
          <span className="audio-lab__aim" style={{ '--aim': aim } as CSSProperties}>
            <b>{formatTime(secondsAtRadius(cut, aim))}</b>
          </span>
        )}
      </div>

      <div ref={meter} className="audio-lab__vu">
        <span />
        <span />
      </div>

      <svg ref={arm} className="audio-lab__arm" viewBox={DECK_VIEW} style={song ? undefined : { rotate: `${restDegrees.toFixed(3)}deg` }}>
        <g transform="translate(106 -94)">
          <rect x="-7.5" y="-21" width="15" height="13.5" rx="2.4" fill="url(#audio-lab-steel)" />
          <path d="M-7.5 -17.2H7.5M-7.5 -14.4H7.5M-7.5 -11.6H7.5" stroke="#1b2534" strokeWidth="0.7" />
          <path d="M0 -6V58C0 82 3.8 90 3.8 109" fill="none" stroke="#3b4a5f" strokeWidth="4.4" />
          <path d="M0 -6V58C0 82 3.8 90 3.8 109" fill="none" stroke="#b9c7d9" strokeWidth="3.2" />
          <path d="M-0.7 -6V58C-0.7 82 3.1 90 3.1 109" fill="none" stroke="#fff" strokeWidth="0.9" />
          <circle r="9.2" fill="url(#audio-lab-dome)" stroke="#2b3646" strokeWidth="0.6" />
          <circle r="2.4" fill="#1b2534" />
          <g transform="translate(0 131) rotate(10)">
            <path d="M4 -17.5H10.5" stroke="#e3ebf5" strokeWidth="1.3" strokeLinecap="round" />
            <path
              d="M-4.6 -4.5V-18Q-4.6 -23.5 0 -23.5T4.6 -18V-4.5Q4.6 -2 2.6 -2H-2.6Q-4.6 -2 -4.6 -4.5Z"
              fill="#121a28"
              stroke="#93a4ba"
              strokeWidth="0.8"
            />
            <rect className="audio-lab__cartridge" x="-3" y="-11.5" width="6" height="8.5" rx="1" />
            <path d="M0 -2V0" stroke="#fff" strokeWidth="1" />
            <circle className="audio-lab__needle" r="1.5" />
          </g>
        </g>
      </svg>
    </div>
  );
}
