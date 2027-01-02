import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { TrackListening } from '../../engines/audio';
import { useContinuousMotion } from '../../hooks/useContinuousMotion';
import type { Playhead } from './playhead';
import { drawWaveform, spectrumPixels, type SongPalette } from './songPainters';

const MAX_COLUMNS = 2048;
const SHORT_STEP_SECONDS = 5;
const LONG_STEP_SECONDS = 30;
/** Frequencies written beside the spectrum. */
const MARKS_HZ = [100, 1000, 10_000];

interface SongTapeProps {
  listening: TrackListening;
  seconds: number;
  palette: SongPalette;
  playhead: Playhead;
  /** Name of the control that moves the needle. */
  label: string;
  positionOf: (at: string, total: string) => string;
  formatTime: (seconds: number) => string;
  formatHertz: (hertz: number) => string;
  onSeek: (seconds: number) => void;
}

/** The whole song from left to right: its spectrum, its waveform and the needle, which also moves from the keyboard. */
export default function SongTape({ listening, seconds, palette, playhead, label, positionOf, formatTime, formatHertz, onSeek }: SongTapeProps) {
  const { picture, outline, groove } = listening;
  const tape = useRef<HTMLDivElement>(null);
  const spectrum = useRef<HTMLCanvasElement>(null);
  const wave = useRef<HTMLCanvasElement>(null);
  const needle = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  const inView = useContinuousMotion(tape);

  useEffect(() => {
    if (inView && tape.current) tape.current.dataset.scanned = '';
  }, [inView]);

  useEffect(() => {
    const target = tape.current;
    if (!target || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => setWidth(target.clientWidth));
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const target = spectrum.current;
    if (!target || width === 0) return;
    const image = spectrumPixels(picture, Math.min(MAX_COLUMNS, Math.round(width * Math.min(2, window.devicePixelRatio))), palette);
    target.width = image.width;
    target.height = image.height;
    target.getContext('2d')?.putImageData(new ImageData(image.pixels, image.width, image.height), 0, 0);
  }, [picture, palette, width]);

  useEffect(() => {
    const target = wave.current;
    if (!target || width === 0) return;
    const ratio = Math.min(2, window.devicePixelRatio);
    target.width = Math.round(width * ratio);
    target.height = Math.round(target.clientHeight * ratio);
    const context = target.getContext('2d');
    if (context) drawWaveform(context, target.width, target.height, outline, groove, palette);
  }, [outline, groove, palette, width]);

  useEffect(() => {
    let spoken = -1;
    return playhead.follow((at) => {
      needle.current?.style.setProperty('translate', `${((100 * at) / seconds).toFixed(3)}%`);
      const whole = Math.round(at);
      if (whole === spoken) return;
      spoken = whole;
      tape.current?.setAttribute('aria-valuenow', String(whole));
      tape.current?.setAttribute('aria-valuetext', positionOf(formatTime(at), formatTime(seconds)));
    });
  }, [playhead, seconds, positionOf, formatTime]);

  const seekTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onSeek(((event.clientX - box.left) / box.width) * seconds);
  };
  const seekByKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = playhead.seconds();
    const target = {
      ArrowRight: at + SHORT_STEP_SECONDS,
      ArrowUp: at + SHORT_STEP_SECONDS,
      ArrowLeft: at - SHORT_STEP_SECONDS,
      ArrowDown: at - SHORT_STEP_SECONDS,
      PageUp: at + LONG_STEP_SECONDS,
      PageDown: at - LONG_STEP_SECONDS,
      Home: 0,
      End: seconds,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    onSeek(target);
  };

  return (
    <div className="audio-lab__tape" dir="ltr">
      <div
        ref={tape}
        className="audio-lab__screen audio-lab__strip"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={Math.round(seconds)}
        aria-valuenow={0}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          seekTo(event);
        }}
        onPointerMove={(event) => {
          if (event.buttons === 1) seekTo(event);
        }}
        onKeyDown={seekByKey}
      >
        <div className="audio-lab__spectrum">
          <canvas ref={spectrum} />
          {MARKS_HZ.map((hertz) => {
            const semitone = 69 + 12 * Math.log2(hertz / 440) - picture.lowestMidi + 0.5;
            return (
              <span key={hertz} className="audio-lab__mark" aria-hidden="true" style={{ bottom: `${(100 * semitone) / picture.bands}%` }}>
                {formatHertz(hertz)}
              </span>
            );
          })}
        </div>
        <canvas ref={wave} className="audio-lab__wave" />
        <span className="audio-lab__beam" aria-hidden="true" />
        <span ref={needle} className="audio-lab__now" aria-hidden="true" />
      </div>
      <div className="audio-lab__times" aria-hidden="true">
        {[0, 0.25, 0.5, 0.75, 1].map((share) => (
          <span key={share}>{formatTime(share * seconds)}</span>
        ))}
      </div>
    </div>
  );
}
