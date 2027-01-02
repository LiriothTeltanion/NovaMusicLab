/**
 * Key and scale from a log-frequency chromagram.
 *
 * 1. The mix is low-passed and decimated to about 11 kHz, then read with long
 *    frames (about 0.37 s), which separates semitones down to the second
 *    octave.
 * 2. In each frame only spectral peaks that stand clear of their surroundings
 *    count (a peak must exceed the median of the bins around it by
 *    `PEAK_PROMINENCE_DB`). A frame is "tonal" when those peaks hold a
 *    meaningful share of the energy in the analysed band. Noise and drums
 *    fail this test, which is what keeps them from getting a key.
 * 3. Each peak's frequency is interpolated and turned into a fractional pitch
 *    on a log-frequency axis. The deviation of all pitches from the equal-
 *    tempered grid gives the tuning (circular mean), and the grid is shifted
 *    by it before pitches are folded into the twelve pitch classes.
 * 4. Peaks that sit on the third or fifth harmonic of another peak of the
 *    same frame are halved, so overtones do not pass for chord notes.
 * 5. The summed chroma is correlated (Pearson) with the 24 rotations of a
 *    major and a minor key profile, the method of Krumhansl and Schmuckler.
 * 6. A key is reported only when the reading is tonal and its confidence
 *    reaches `minConfidence`; otherwise the result names the reason.
 */
import { SILENT_FRAME_DBFS, frameMeanSquare } from './descriptors';
import { nearestPowerOfTwo } from './fft';
import { decimateMix, type SignalSource } from './signal';
import { forEachStftFrame } from './stft';
import type { KeyCandidate, KeyMode, KeyRelation, PitchClassName } from './types';

export type KeyProfileName = 'temperley-kostka-payne' | 'krumhansl-kessler';

/**
 * Key profiles, tonic first. `krumhansl-kessler` are the probe-tone ratings of
 * Krumhansl and Kessler (1982). `temperley-kostka-payne` are the pitch-class
 * distributions David Temperley derived from the Kostka-Payne corpus; they
 * weigh the triad notes more and work better on audio chroma, so they are the
 * default.
 */
export const KEY_PROFILES: Record<KeyProfileName, { major: number[]; minor: number[] }> = {
  'temperley-kostka-payne': {
    major: [0.748, 0.06, 0.488, 0.082, 0.67, 0.46, 0.096, 0.715, 0.104, 0.366, 0.057, 0.4],
    minor: [0.712, 0.084, 0.474, 0.618, 0.049, 0.46, 0.105, 0.747, 0.404, 0.067, 0.133, 0.33],
  },
  'krumhansl-kessler': {
    major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
  },
};

export const PITCH_CLASSES: PitchClassName[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface KeyOptions {
  profile?: KeyProfileName;
  /** A key is reported only at or above this confidence. Default 0.35. */
  minConfidence?: number;
}

/** Lowest note analysed (C2) as a MIDI number. */
export const KEY_LOWEST_MIDI = 36;
/** Octaves analysed above the lowest note; every pitch class gets the same number. */
export const KEY_OCTAVES = 5;
/** Sample rate the key analysis aims for after decimation. */
export const KEY_TARGET_SAMPLE_RATE = 11_025;
/** Analysis frame length in seconds (rounded to a power of two in samples). */
export const KEY_FRAME_SECONDS = 0.372;
/** A peak must exceed the median of its surroundings by this much. */
export const PEAK_PROMINENCE_DB = 12;
/** Peaks more than this far below the strongest peak of the frame are ignored. */
export const PEAK_RANGE_DB = 40;
/** Share of band energy the peaks must hold for a frame to count as tonal. */
export const TONAL_ENERGY_SHARE = 0.15;
/** Share of audible frames that must be tonal before a key is considered. */
export const MIN_TONAL_FRAME_SHARE = 0.2;
/** Width of the window that spreads a peak over neighbouring pitch classes, in semitones. */
export const CHROMA_WINDOW_SEMITONES = 4 / 3;
/** Weight applied to a peak on the third or fifth harmonic of another peak. */
export const HARMONIC_DISCOUNT = 0.5;
export const DEFAULT_MIN_KEY_CONFIDENCE = 0.35;

const MAX_PEAKS_PER_FRAME = 40;
const NEIGHBOUR_REACH = 14;
const NEIGHBOUR_SKIP = 3;

class GrowableFloats {
  values = new Float32Array(4096);
  length = 0;

  push(value: number): void {
    if (this.length === this.values.length) {
      const next = new Float32Array(this.values.length * 2);
      next.set(this.values);
      this.values = next;
    }
    this.values[this.length] = value;
    this.length += 1;
  }
}

export interface KeyRun {
  startSeconds: number;
  framesPerSecond: number;
  firstFrame: number;
  frameCount: number;
}

export interface KeyAccumulator {
  options: Required<KeyOptions>;
  /** Fractional MIDI pitch of every kept peak (A4 = 69 at 440 Hz). */
  pitches: GrowableFloats;
  /** Weight of every kept peak (amplitude after the harmonic discount). */
  weights: GrowableFloats;
  /** Global frame index of every kept peak. */
  frames: GrowableFloats;
  runs: KeyRun[];
  frameCount: number;
  audibleFrames: number;
  tonalFrames: number;
}

export function createKeyAccumulator(options: KeyOptions = {}): KeyAccumulator {
  return {
    options: {
      profile: options.profile ?? 'temperley-kostka-payne',
      minConfidence: options.minConfidence ?? DEFAULT_MIN_KEY_CONFIDENCE,
    },
    pitches: new GrowableFloats(),
    weights: new GrowableFloats(),
    frames: new GrowableFloats(),
    runs: [],
    frameCount: 0,
    audibleFrames: 0,
    tonalFrames: 0,
  };
}

function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}

function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Decimation factor and frame size used for a given sample rate. */
export function keyAnalysisLayout(sampleRate: number): { factor: number; sampleRate: number; frameSize: number; hopSize: number } {
  const factor = Math.max(1, Math.round(sampleRate / KEY_TARGET_SAMPLE_RATE));
  const rate = sampleRate / factor;
  const frameSize = Math.max(1024, nearestPowerOfTwo(rate * KEY_FRAME_SECONDS));
  return { factor, sampleRate: rate, frameSize, hopSize: frameSize >> 1 };
}

/** Reads one contiguous run of audio and stores its tonal peaks. */
export function accumulateKey(accumulator: KeyAccumulator, source: SignalSource, sampleRate: number, startSeconds = 0): void {
  const layout = keyAnalysisLayout(sampleRate);
  // Half a semitone of margin on each side leaves room for the tuning shift.
  const lowHz = midiToHz(KEY_LOWEST_MIDI - 1);
  const highHz = Math.min(midiToHz(KEY_LOWEST_MIDI + 12 * KEY_OCTAVES), layout.sampleRate * 0.45);
  const decimated = decimateMix(source, sampleRate, layout.factor, Math.min(highHz * 1.07, layout.sampleRate * 0.47));
  const binHz = layout.sampleRate / layout.frameSize;
  const lowBin = Math.max(NEIGHBOUR_REACH + 1, Math.ceil(lowHz / binHz));
  const highBin = Math.min(layout.frameSize / 2 - NEIGHBOUR_REACH - 1, Math.floor(highHz / binHz));
  const silentMeanSquare = 10 ** (SILENT_FRAME_DBFS / 10);
  const prominence = 10 ** (PEAK_PROMINENCE_DB / 20);
  const rangeFloor = 10 ** (-PEAK_RANGE_DB / 20);
  const neighbours = new Float64Array(2 * (NEIGHBOUR_REACH - NEIGHBOUR_SKIP + 1));
  const peakHz = new Float64Array(MAX_PEAKS_PER_FRAME);
  const peakAmplitude = new Float64Array(MAX_PEAKS_PER_FRAME);
  const firstFrame = accumulator.frameCount;

  const frameLayout = forEachStftFrame(
    decimated.samples,
    layout.sampleRate,
    { frameSize: layout.frameSize, hopSize: layout.hopSize, center: true },
    (magnitude, frame) => {
      if (!(frameMeanSquare(magnitude) > silentMeanSquare)) return;
      accumulator.audibleFrames += 1;
      if (highBin <= lowBin) return;
      let bandEnergy = 0;
      let strongest = 0;
      for (let bin = lowBin; bin <= highBin; bin += 1) {
        const value = magnitude[bin];
        bandEnergy += value * value;
        if (value > strongest) strongest = value;
      }
      if (!(strongest > 0)) return;

      const floor = strongest * rangeFloor;
      let peakCount = 0;
      let weakest = 0;
      for (let bin = lowBin; bin <= highBin; bin += 1) {
        const value = magnitude[bin];
        if (value < floor || !(value > magnitude[bin - 1]) || value < magnitude[bin + 1]) continue;
        // Median of the bins around the peak, leaving out its own main lobe.
        let count = 0;
        for (let offset = NEIGHBOUR_SKIP; offset <= NEIGHBOUR_REACH; offset += 1) {
          for (let side = -1; side <= 1; side += 2) {
            const neighbour = magnitude[bin + side * offset];
            let slot = count;
            while (slot > 0 && neighbours[slot - 1] > neighbour) {
              neighbours[slot] = neighbours[slot - 1];
              slot -= 1;
            }
            neighbours[slot] = neighbour;
            count += 1;
          }
        }
        const median = 0.5 * (neighbours[(count >> 1) - 1] + neighbours[count >> 1]);
        if (!(value >= median * prominence)) continue;

        // Parabolic interpolation on log magnitudes gives frequency and amplitude.
        const before = Math.log(Math.max(magnitude[bin - 1], 1e-30));
        const at = Math.log(value);
        const after = Math.log(Math.max(magnitude[bin + 1], 1e-30));
        const curvature = before - 2 * at + after;
        const shift = curvature < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (before - after)) / curvature)) : 0;
        const hz = (bin + shift) * binHz;
        const amplitude = Math.exp(at - 0.25 * (before - after) * shift);

        let slot = peakCount;
        if (peakCount === MAX_PEAKS_PER_FRAME) {
          if (amplitude <= peakAmplitude[weakest]) continue;
          slot = weakest;
        } else {
          peakCount += 1;
        }
        peakHz[slot] = hz;
        peakAmplitude[slot] = amplitude;
        if (peakCount === MAX_PEAKS_PER_FRAME) {
          weakest = 0;
          for (let index = 1; index < peakCount; index += 1) {
            if (peakAmplitude[index] < peakAmplitude[weakest]) weakest = index;
          }
        }
      }
      if (peakCount === 0) return;

      let peakEnergy = 0;
      for (let index = 0; index < peakCount; index += 1) peakEnergy += peakAmplitude[index] * peakAmplitude[index];
      // A steady sine of amplitude a leaves 1.5·a² in the bins of its main lobe.
      if (!((1.5 * peakEnergy) / bandEnergy >= TONAL_ENERGY_SHARE)) return;
      accumulator.tonalFrames += 1;

      for (let index = 0; index < peakCount; index += 1) {
        let weight = peakAmplitude[index];
        for (let harmonic = 3; harmonic <= 5; harmonic += 2) {
          const target = peakHz[index] / harmonic;
          for (let other = 0; other < peakCount; other += 1) {
            if (other === index) continue;
            // Within a third of a semitone of the expected fundamental.
            if (Math.abs(peakHz[other] / target - 1) < 0.02 && peakAmplitude[other] >= 0.5 * peakAmplitude[index]) {
              weight *= HARMONIC_DISCOUNT;
              break;
            }
          }
        }
        accumulator.pitches.push(hzToMidi(peakHz[index]));
        accumulator.weights.push(weight);
        accumulator.frames.push(firstFrame + frame);
      }
    },
  );
  accumulator.runs.push({
    startSeconds,
    framesPerSecond: frameLayout.framesPerSecond,
    firstFrame,
    frameCount: frameLayout.frameCount,
  });
  accumulator.frameCount += frameLayout.frameCount;
}

export interface TuningEstimate {
  /** Offset of the pitch grid from A4 = 440 Hz, in cents, within -50..+50. */
  cents: number;
  /** 0..1: how tightly the pitches gather around one grid (mean resultant length). */
  concentration: number;
}

export type KeyState = 'ok' | 'silence' | 'not-tonal' | 'ambiguous-key';

export interface KeyEstimate {
  state: KeyState;
  /** Best reading; set when `state` is `ok`. */
  key: { tonicIndex: number; tonic: PitchClassName; mode: KeyMode } | null;
  /** Heuristic confidence in [0, 1]; `null` when no reading was attempted. */
  confidence: number | null;
  /** Best readings, strongest first (up to three). */
  candidates: KeyCandidate[];
  tuning: TuningEstimate | null;
  /** Pitch-class salience C…B normalised to sum 1; `null` without tonal peaks. */
  chroma: number[] | null;
  /** Share of audible frames that were tonal. */
  tonalFrameShare: number;
  /** 0..1: 0 for a flat chroma, 1 when one pitch class holds everything. */
  chromaContrast: number | null;
  /** Per-frame chroma for display: `frameCount` rows of 12 values (not normalised). */
  chromagram: Float32Array;
  runs: KeyRun[];
}

function relationOf(tonicIndex: number, mode: KeyMode, best: { tonicIndex: number; mode: KeyMode }): KeyRelation {
  if (tonicIndex === best.tonicIndex && mode === best.mode) return 'best';
  if (tonicIndex === best.tonicIndex) return 'parallel';
  const interval = (tonicIndex - best.tonicIndex + 12) % 12;
  if (mode !== best.mode) {
    // The relative minor lies nine semitones above a major tonic; the relative major three above a minor one.
    if (best.mode === 'major' && interval === 9) return 'relative';
    if (best.mode === 'minor' && interval === 3) return 'relative';
    return 'other';
  }
  if (interval === 7) return 'dominant';
  if (interval === 5) return 'subdominant';
  return 'other';
}

function pearson(chroma: number[], profile: number[], rotation: number): number {
  let chromaMean = 0;
  let profileMean = 0;
  for (let index = 0; index < 12; index += 1) {
    chromaMean += chroma[index];
    profileMean += profile[index];
  }
  chromaMean /= 12;
  profileMean /= 12;
  let cross = 0;
  let chromaSquares = 0;
  let profileSquares = 0;
  for (let index = 0; index < 12; index += 1) {
    const chromaValue = chroma[(index + rotation) % 12] - chromaMean;
    const profileValue = profile[index] - profileMean;
    cross += chromaValue * profileValue;
    chromaSquares += chromaValue * chromaValue;
    profileSquares += profileValue * profileValue;
  }
  const scale = Math.sqrt(chromaSquares * profileSquares);
  return scale > 0 ? cross / scale : 0;
}

/** Correlates a chroma vector with the 24 keys of a profile, strongest first. */
export function rankKeys(chroma: number[], profileName: KeyProfileName = 'temperley-kostka-payne'): KeyCandidate[] {
  const profile = KEY_PROFILES[profileName];
  const scored: Array<{ tonicIndex: number; mode: KeyMode; correlation: number }> = [];
  for (let tonicIndex = 0; tonicIndex < 12; tonicIndex += 1) {
    scored.push({ tonicIndex, mode: 'major', correlation: pearson(chroma, profile.major, tonicIndex) });
    scored.push({ tonicIndex, mode: 'minor', correlation: pearson(chroma, profile.minor, tonicIndex) });
  }
  scored.sort((first, second) => second.correlation - first.correlation || first.tonicIndex - second.tonicIndex);
  const best = scored[0];
  return scored.map((entry) => ({
    tonicIndex: entry.tonicIndex,
    tonic: PITCH_CLASSES[entry.tonicIndex],
    mode: entry.mode,
    correlation: entry.correlation,
    relation: relationOf(entry.tonicIndex, entry.mode, best),
  }));
}

/** Correlation at which the strength term of the confidence starts and saturates. */
export const KEY_CORRELATION_FLOOR = 0.5;
export const KEY_CORRELATION_FULL = 0.85;
/** Lead over the runner-up at which the separation term saturates. */
export const KEY_SEPARATION_FULL = 0.2;

/**
 * Heuristic confidence in [0, 1], not a probability: the correlation of the
 * best key, scaled by its lead over the runner-up and by the share of tonal
 * frames. Without any lead the value cannot pass a quarter, so two keys that
 * fit equally well (one note, a bare fifth) are never reported as a key.
 */
export function keyConfidence(best: number, runnerUp: number, tonalFrameShare: number): number {
  const strength = Math.max(0, Math.min(1, (best - KEY_CORRELATION_FLOOR) / (KEY_CORRELATION_FULL - KEY_CORRELATION_FLOOR)));
  const separation = Math.max(0, Math.min(1, (best - runnerUp) / KEY_SEPARATION_FULL));
  const tonal = Math.max(0, Math.min(1, tonalFrameShare / 0.6));
  return strength * (0.25 + 0.75 * separation) * tonal;
}

export function finishKey(accumulator: KeyAccumulator): KeyEstimate {
  const { pitches, weights, frames, options } = accumulator;
  const chromagram = new Float32Array(accumulator.frameCount * 12);
  const tonalFrameShare = accumulator.audibleFrames > 0 ? accumulator.tonalFrames / accumulator.audibleFrames : 0;
  const base: KeyEstimate = {
    state: 'silence',
    key: null,
    confidence: null,
    candidates: [],
    tuning: null,
    chroma: null,
    tonalFrameShare,
    chromaContrast: null,
    chromagram,
    runs: accumulator.runs,
  };
  if (accumulator.audibleFrames === 0) return base;
  if (pitches.length === 0) return { ...base, state: 'not-tonal' };

  let real = 0;
  let imaginary = 0;
  let totalWeight = 0;
  for (let index = 0; index < pitches.length; index += 1) {
    const angle = 2 * Math.PI * pitches.values[index];
    real += weights.values[index] * Math.cos(angle);
    imaginary += weights.values[index] * Math.sin(angle);
    totalWeight += weights.values[index];
  }
  const tuning: TuningEstimate = {
    cents: (Math.atan2(imaginary, real) / (2 * Math.PI)) * 100,
    concentration: totalWeight > 0 ? Math.hypot(real, imaginary) / totalWeight : 0,
  };

  const chroma = new Array<number>(12).fill(0);
  const halfWindow = CHROMA_WINDOW_SEMITONES / 2;
  const highest = KEY_LOWEST_MIDI + 12 * KEY_OCTAVES - 1;
  const shift = tuning.cents / 100;
  for (let index = 0; index < pitches.length; index += 1) {
    const pitch = pitches.values[index] - shift;
    const lower = Math.floor(pitch);
    for (let note = lower; note <= lower + 1; note += 1) {
      if (note < KEY_LOWEST_MIDI || note > highest) continue;
      const distance = Math.abs(pitch - note);
      if (distance > halfWindow) continue;
      const taper = Math.cos((Math.PI / 2) * (distance / halfWindow));
      const value = weights.values[index] * taper * taper;
      const pitchClass = ((note % 12) + 12) % 12;
      chroma[pitchClass] += value;
      chromagram[frames.values[index] * 12 + pitchClass] += value;
    }
  }
  let chromaSum = 0;
  for (const value of chroma) chromaSum += value;
  if (!(chromaSum > 0)) return { ...base, state: 'not-tonal', tuning };
  let entropy = 0;
  for (let index = 0; index < 12; index += 1) {
    chroma[index] /= chromaSum;
    if (chroma[index] > 0) entropy -= chroma[index] * Math.log(chroma[index]);
  }
  const chromaContrast = 1 - entropy / Math.log(12);

  const ranked = rankKeys(chroma, options.profile);
  const candidates = ranked.slice(0, 3);
  const filled: KeyEstimate = { ...base, tuning, chroma, chromaContrast, candidates };
  if (tonalFrameShare < MIN_TONAL_FRAME_SHARE) return { ...filled, state: 'not-tonal' };

  const confidence = keyConfidence(ranked[0].correlation, ranked[1].correlation, tonalFrameShare);
  if (confidence < options.minConfidence) return { ...filled, state: 'ambiguous-key', confidence };
  const { tonicIndex, tonic, mode } = ranked[0];
  return { ...filled, state: 'ok', key: { tonicIndex, tonic, mode }, confidence };
}

/** Key of one contiguous signal. */
export function estimateKey(source: SignalSource, sampleRate: number, options: KeyOptions = {}): KeyEstimate {
  const accumulator = createKeyAccumulator(options);
  accumulateKey(accumulator, source, sampleRate);
  return finishKey(accumulator);
}
