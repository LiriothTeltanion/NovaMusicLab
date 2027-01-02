/**
 * Data to draw a track, not to measure it.
 *
 * The evidence record holds medians and totals; a picture needs to know what
 * happened when. This file keeps four small things:
 *
 * - the spectrum over time, one row per moment and one band per semitone;
 * - the groove: how loud bass, middle and treble were a hundred times a second;
 * - the peak outline of the waveform;
 * - the stereo figure an oscilloscope draws with one channel on each axis.
 *
 * Levels are relative to the loudest moment of the same track, so a quiet
 * master draws as bright as a loud one. That makes a picture comparable within
 * a track and not between tracks; `loudness` is the value for that. A
 * ten-minute stereo file draws from less than one megabyte.
 */
import { powerToDecibels } from './signal';
import { defaultFrameSize, forEachStftFrame } from './stft';

/** Nine octaves of semitones, from C1. Band `k` is the note MIDI `24 + k`. */
export const PICTURE_BANDS = 108;
export const PICTURE_LOWEST_MIDI = 24;
/** Level range drawn, in dB below the loudest band of the track. */
export const PICTURE_RANGE_DB = 60;
/** Lift per octave. Music loses about this much, so cymbals stay visible next to the bass. */
export const PICTURE_TILT_DB_PER_OCTAVE = 3;
export const PICTURE_MAX_ROWS = 4096;

export const GROOVE_STEPS_PER_SECOND = 100;
/** Borders of the three bands of the groove. */
export const GROOVE_LOW_HZ = 200;
export const GROOVE_HIGH_HZ = 2500;
export const GROOVE_RANGE_DB = 42;
/** A band that is quieter than the others is lifted by at most this much. */
const GROOVE_MAX_LIFT_DB = 14;

export const OUTLINE_COLUMNS = 1600;

export const SCOPE_SIZE = 121;
const SCOPE_POINTS = 400_000;
/** The edge of the scope, in standard deviations of the louder axis. */
const SCOPE_REACH = 3;

export interface TrackPicture {
  bands: number;
  lowestMidi: number;
  rows: number;
  rowSeconds: number;
  /** `rows` rows of `bands` bytes, low to high. 0 is `PICTURE_RANGE_DB` below the loudest band, 255 the loudest. */
  levels: Uint8Array;
}

export interface GrooveTrace {
  stepSeconds: number;
  steps: number;
  /** One byte a step and band: 0 is `GROOVE_RANGE_DB` or more below the loudest step, 255 the loudest. */
  low: Uint8Array;
  mid: Uint8Array;
  high: Uint8Array;
}

export interface WaveformOutline {
  columns: number;
  /** Largest absolute sample of each column, 0..1 and above for clipped floats. */
  left: Float32Array;
  right: Float32Array;
}

export interface StereoScope {
  size: number;
  /**
   * `size * size` bytes, top row first. Up is both channels together, sideways
   * is the difference between them, so mono draws a vertical line. 0 is never
   * visited, 255 the most visited point, on a logarithmic scale.
   */
  density: Uint8Array;
}

interface BandReader {
  centerBin: number;
  fromBin: number;
  toBin: number;
  liftDb: number;
}

function bandReaders(binHz: number, binCount: number): BandReader[] {
  return Array.from({ length: PICTURE_BANDS }, (_unused, band) => {
    const center = 440 * 2 ** ((PICTURE_LOWEST_MIDI + band - 69) / 12);
    return {
      centerBin: center / binHz,
      fromBin: Math.ceil((center * 2 ** (-1 / 24)) / binHz),
      toBin: Math.min(binCount - 1, Math.floor((center * 2 ** (1 / 24)) / binHz)),
      liftDb: PICTURE_TILT_DB_PER_OCTAVE * Math.log2(center / 1000),
    };
  });
}

/** Power of one band: the sum of its bins, or the spectrum read between two bins when it is narrower than one. */
function bandPower(magnitude: Float64Array, reader: BandReader): number {
  const lower = Math.floor(reader.centerBin);
  if (lower + 1 >= magnitude.length) return 0;
  const share = reader.centerBin - lower;
  const between = magnitude[lower] * (1 - share) + magnitude[lower + 1] * share;
  let power = between * between;
  if (reader.toBin > reader.fromBin) {
    let sum = 0;
    for (let bin = reader.fromBin; bin <= reader.toBin; bin += 1) sum += magnitude[bin] * magnitude[bin];
    // A Hann main lobe spreads one tone over 1.5 bins of power.
    power = Math.max(power, sum / 1.5);
  }
  return power;
}

/** Spectrum over time of one decoded track, adding the energy of its channels. `onProgress` is called with 0..1. */
export function drawTrackPicture(
  channels: Float32Array[],
  sampleRate: number,
  onProgress?: (share: number) => void,
): TrackPicture {
  const length = channels[0].length;
  const frameSize = 2 * defaultFrameSize(sampleRate);
  const hopSize = frameSize >> 1;
  const frameCount = 1 + Math.floor(length / hopSize);
  const framesPerRow = Math.ceil(frameCount / PICTURE_MAX_ROWS);
  const rows = Math.ceil(frameCount / framesPerRow);
  const readers = bandReaders(sampleRate / frameSize, frameSize / 2 + 1);
  const values = new Float32Array(rows * PICTURE_BANDS);
  const sides = channels.slice(0, 2);

  sides.forEach((samples, side) => {
    forEachStftFrame(samples, sampleRate, { frameSize, hopSize, center: true }, (magnitude, frame) => {
      const offset = Math.floor(frame / framesPerRow) * PICTURE_BANDS;
      for (let band = 0; band < PICTURE_BANDS; band += 1) values[offset + band] += bandPower(magnitude, readers[band]);
      if (onProgress && frame % 256 === 0) onProgress((side + frame / frameCount) / sides.length);
    });
  });

  let loudest = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < values.length; index += 1) {
    const db = powerToDecibels(values[index]) + readers[index % PICTURE_BANDS].liftDb;
    values[index] = db;
    if (db > loudest) loudest = db;
  }
  const levels = new Uint8Array(values.length);
  if (Number.isFinite(loudest)) {
    const floor = loudest - PICTURE_RANGE_DB;
    for (let index = 0; index < values.length; index += 1) {
      levels[index] = Math.round((255 * Math.max(0, values[index] - floor)) / PICTURE_RANGE_DB);
    }
  }
  onProgress?.(1);
  return {
    bands: PICTURE_BANDS,
    lowestMidi: PICTURE_LOWEST_MIDI,
    rows,
    rowSeconds: (framesPerRow * hopSize) / sampleRate,
    levels,
  };
}

/**
 * Level of bass, middle and treble every hundredth of a second, the way a
 * cutting lathe would see the track. Two gentle filters a channel split the
 * sound; the three parts add up to the original.
 */
export function cutGroove(channels: Float32Array[], sampleRate: number): GrooveTrace {
  const length = channels[0].length;
  const perStep = sampleRate / GROOVE_STEPS_PER_SECOND;
  const steps = Math.max(1, Math.ceil(length / perStep));
  const energy = [new Float64Array(steps), new Float64Array(steps), new Float64Array(steps)];
  const keepLow = 1 - Math.exp((-2 * Math.PI * GROOVE_LOW_HZ) / sampleRate);
  const keepHigh = 1 - Math.exp((-2 * Math.PI * GROOVE_HIGH_HZ) / sampleRate);

  for (const samples of channels.slice(0, 2)) {
    let lowFirst = 0;
    let low = 0;
    let bodyFirst = 0;
    let body = 0;
    for (let step = 0; step < steps; step += 1) {
      const to = Math.min(length, Math.floor((step + 1) * perStep));
      let lowSum = 0;
      let midSum = 0;
      let highSum = 0;
      for (let index = Math.floor(step * perStep); index < to; index += 1) {
        const sample = samples[index];
        lowFirst += keepLow * (sample - lowFirst);
        low += keepLow * (lowFirst - low);
        bodyFirst += keepHigh * (sample - bodyFirst);
        body += keepHigh * (bodyFirst - body);
        const mid = body - low;
        const high = sample - body;
        lowSum += low * low;
        midSum += mid * mid;
        highSum += high * high;
      }
      energy[0][step] += lowSum;
      energy[1][step] += midSum;
      energy[2][step] += highSum;
    }
  }

  const peaks = energy.map((values) => {
    let peak = 0;
    for (const value of values) if (value > peak) peak = value;
    return powerToDecibels(peak);
  });
  const loudest = Math.max(...peaks);
  const [low, mid, high] = energy.map((values, band) => {
    const bytes = new Uint8Array(steps);
    if (!Number.isFinite(peaks[band])) return bytes;
    const lift = Math.min(GROOVE_MAX_LIFT_DB, loudest - peaks[band]);
    for (let step = 0; step < steps; step += 1) {
      const below = loudest - lift - powerToDecibels(values[step]);
      bytes[step] = Math.round(255 * Math.min(1, Math.max(0, 1 - below / GROOVE_RANGE_DB)));
    }
    return bytes;
  });
  return { stepSeconds: 1 / GROOVE_STEPS_PER_SECOND, steps, low, mid, high };
}

/** Peak outline of both channels in at most `columns` columns. */
export function waveformOutline(channels: Float32Array[], columns = OUTLINE_COLUMNS): WaveformOutline {
  const length = channels[0].length;
  const count = Math.max(1, Math.min(columns, length));
  const read = (samples: Float32Array) => {
    const peaks = new Float32Array(count);
    for (let column = 0; column < count; column += 1) {
      const from = Math.floor((column * length) / count);
      const to = Math.floor(((column + 1) * length) / count);
      let peak = 0;
      for (let index = from; index < to; index += 1) {
        const value = Math.abs(samples[index]);
        if (value > peak) peak = value;
      }
      peaks[column] = peak;
    }
    return peaks;
  };
  const left = read(channels[0]);
  return { columns: count, left, right: channels.length > 1 ? read(channels[1]) : left };
}

/** The figure an oscilloscope draws with one channel on each axis. `null` for a single channel or silence. */
export function stereoScope(channels: Float32Array[], size = SCOPE_SIZE): StereoScope | null {
  if (channels.length < 2) return null;
  const [left, right] = channels;
  const step = Math.max(1, Math.floor(left.length / SCOPE_POINTS));
  let mid = 0;
  let side = 0;
  let points = 0;
  for (let index = 0; index < left.length; index += step) {
    mid += (left[index] + right[index]) ** 2;
    side += (right[index] - left[index]) ** 2;
    points += 1;
  }
  const spread = Math.sqrt(Math.max(mid, side) / points);
  if (!(spread > 0)) return null;

  const counts = new Uint32Array(size * size);
  const center = (size - 1) / 2;
  const scale = center / (SCOPE_REACH * spread);
  let most = 0;
  for (let index = 0; index < left.length; index += step) {
    const x = Math.round(center + scale * (right[index] - left[index]));
    const y = Math.round(center - scale * (left[index] + right[index]));
    if (x < 0 || y < 0 || x >= size || y >= size) continue;
    const cell = y * size + x;
    counts[cell] += 1;
    if (counts[cell] > most) most = counts[cell];
  }
  const density = new Uint8Array(size * size);
  const full = Math.log1p(most);
  for (let cell = 0; cell < counts.length; cell += 1) density[cell] = Math.round((255 * Math.log1p(counts[cell])) / full);
  return { size, density };
}
