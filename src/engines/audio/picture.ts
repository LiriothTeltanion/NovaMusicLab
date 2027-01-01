/**
 * Data to draw a track, not to measure it.
 *
 * The evidence record holds medians and totals; a picture needs to know what
 * happened when. This pass keeps two small things: how loud each of 48
 * constant-width pitch bands was in each channel about twenty times a second,
 * and the peak outline of the waveform. Both are bytes or a few thousand
 * floats, so a ten-minute stereo file draws from less than two megabytes.
 *
 * Bands are equally wide in pitch (constant Q), so every octave gets the same
 * room, and levels are relative to the loudest band of the same track: a quiet
 * master draws as tall as a loud one. That makes the picture comparable within
 * a track, and not between tracks; `loudness` is the value for that.
 */
import { powerToDecibels } from './signal';
import { defaultFrameSize, forEachStftFrame } from './stft';

export const PICTURE_BANDS = 48;
export const PICTURE_LOW_HZ = 40;
export const PICTURE_HIGH_HZ = 16_000;
/** Level range drawn, in dB below the loudest band of the track. */
export const PICTURE_RANGE_DB = 60;
/** Lift applied per octave, so cymbals and air are not lost next to the bass. */
export const PICTURE_TILT_DB_PER_OCTAVE = 1.5;
/** A band falls no faster than this, which turns separate hits into slopes. */
export const PICTURE_DECAY_DB_PER_SECOND = 90;
/** Rows are merged until the picture has at most this many (a safe texture height). */
export const PICTURE_MAX_ROWS = 8192;
export const PICTURE_ROWS_PER_SECOND = 21;
export const OUTLINE_COLUMNS = 1600;

export interface TrackPicture {
  bands: number;
  rows: number;
  rowSeconds: number;
  lowHz: number;
  highHz: number;
  /**
   * `rows` rows of `2 * bands` bytes: the left channel from low to high, then
   * the right channel. 0 is `PICTURE_RANGE_DB` below the loudest band, 255 the
   * loudest. A mono track holds the same values on both sides.
   */
  levels: Uint8Array;
}

export interface WaveformOutline {
  columns: number;
  /** Largest absolute sample of each column, 0..1 and above for clipped floats. */
  left: Float32Array;
  right: Float32Array;
}

interface BandReader {
  centerBin: number;
  fromBin: number;
  toBin: number;
  liftDb: number;
}

function bandReaders(binHz: number, binCount: number): BandReader[] {
  const readers: BandReader[] = [];
  const octaves = Math.log2(PICTURE_HIGH_HZ / PICTURE_LOW_HZ);
  for (let band = 0; band < PICTURE_BANDS; band += 1) {
    const from = PICTURE_LOW_HZ * 2 ** ((octaves * band) / PICTURE_BANDS);
    const to = PICTURE_LOW_HZ * 2 ** ((octaves * (band + 1)) / PICTURE_BANDS);
    const center = Math.sqrt(from * to);
    readers.push({
      centerBin: center / binHz,
      fromBin: Math.ceil(from / binHz),
      toBin: Math.min(binCount - 1, Math.floor(to / binHz)),
      liftDb: PICTURE_TILT_DB_PER_OCTAVE * Math.log2(center / 1000),
    });
  }
  return readers;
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

/** Reads the picture of one decoded track. `onProgress` is called with 0..1. */
export function drawTrackPicture(
  channels: Float32Array[],
  sampleRate: number,
  onProgress?: (share: number) => void,
): TrackPicture {
  const length = channels[0].length;
  const seconds = length / sampleRate;
  const frameSize = defaultFrameSize(sampleRate);
  const hopSize = frameSize >> 1;
  const wanted = Math.min(PICTURE_ROWS_PER_SECOND, PICTURE_MAX_ROWS / Math.max(seconds, 1e-9));
  const framesPerRow = Math.max(1, Math.ceil(sampleRate / hopSize / wanted - 1e-9));
  const rowSeconds = (framesPerRow * hopSize) / sampleRate;
  const frameCount = 1 + Math.floor(length / hopSize);
  const rows = Math.ceil(frameCount / framesPerRow);
  const width = 2 * PICTURE_BANDS;
  const power = new Float32Array(rows * width);

  channels.slice(0, 2).forEach((samples, side) => {
    let readers: BandReader[] | null = null;
    forEachStftFrame(samples, sampleRate, { frameSize, hopSize, center: true }, (magnitude, frame) => {
      readers ??= bandReaders(sampleRate / frameSize, magnitude.length);
      const offset = Math.floor(frame / framesPerRow) * width + side * PICTURE_BANDS;
      for (let band = 0; band < PICTURE_BANDS; band += 1) {
        const value = bandPower(magnitude, readers[band]);
        if (value > power[offset + band]) power[offset + band] = value;
      }
      if (onProgress && frame % 512 === 0) onProgress((side + frame / frameCount) / Math.min(2, channels.length));
    });
  });
  if (channels.length === 1) {
    for (let row = 0; row < rows; row += 1) {
      power.copyWithin(row * width + PICTURE_BANDS, row * width, row * width + PICTURE_BANDS);
    }
  }

  const readers = bandReaders(sampleRate / frameSize, frameSize / 2 + 1);
  let loudest = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < power.length; index += 1) {
    const db = powerToDecibels(power[index]) + readers[index % PICTURE_BANDS].liftDb;
    power[index] = db;
    if (db > loudest) loudest = db;
  }

  const levels = new Uint8Array(rows * width);
  if (Number.isFinite(loudest)) {
    const decay = PICTURE_DECAY_DB_PER_SECOND * rowSeconds;
    const floor = loudest - PICTURE_RANGE_DB;
    for (let column = 0; column < width; column += 1) {
      let held = floor;
      for (let row = 0; row < rows; row += 1) {
        held = Math.max(floor, power[row * width + column], held - decay);
        levels[row * width + column] = Math.round((255 * (held - floor)) / PICTURE_RANGE_DB);
      }
    }
  }
  onProgress?.(1);
  return { bands: PICTURE_BANDS, rows, rowSeconds, lowHz: PICTURE_LOW_HZ, highHz: PICTURE_HIGH_HZ, levels };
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

/** Start of the `seconds`-long passage whose picture holds the most, to pose a still. */
export function fullestPassage(picture: TrackPicture, seconds: number): number {
  const { rows, rowSeconds, levels, bands } = picture;
  const width = 2 * bands;
  const span = Math.min(rows, Math.max(1, Math.round(seconds / rowSeconds)));
  const totals = new Float64Array(rows);
  for (let row = 0; row < rows; row += 1) {
    let sum = 0;
    for (let column = 0; column < width; column += 1) sum += levels[row * width + column];
    totals[row] = sum;
  }
  let sum = 0;
  for (let row = 0; row < span; row += 1) sum += totals[row];
  let best = sum;
  let start = 0;
  for (let row = span; row < rows; row += 1) {
    sum += totals[row] - totals[row - span];
    if (sum > best) {
      best = sum;
      start = row - span + 1;
    }
  }
  return start * rowSeconds;
}
