/**
 * Deterministic test signals. Everything is generated from closed-form
 * expressions or a seeded generator, so a test always sees the same samples.
 * Not exported from the engine index: tests, benchmarks and the demo track
 * import it directly.
 */
import type { KeyMode, PitchClassName } from './types';

/** Small seeded generator (mulberry32) returning values in [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal values from a seeded generator (Box-Muller). */
export function seededGaussian(seed: number): () => number {
  const random = seededRandom(seed);
  return () => {
    const radius = Math.sqrt(-2 * Math.log(1 - random()));
    return radius * Math.cos(2 * Math.PI * random());
  };
}

export function silence(seconds: number, sampleRate: number): Float32Array {
  return new Float32Array(Math.round(seconds * sampleRate));
}

export function sine(
  frequency: number,
  seconds: number,
  sampleRate: number,
  amplitude = 1,
  phaseRadians = 0,
): Float32Array {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const step = (2 * Math.PI * frequency) / sampleRate;
  for (let index = 0; index < out.length; index += 1) out[index] = amplitude * Math.sin(step * index + phaseRadians);
  return out;
}

/** Gaussian white noise with the given root-mean-square level. */
export function whiteNoise(seconds: number, sampleRate: number, rms = 0.1, seed = 1): Float32Array {
  const gaussian = seededGaussian(seed);
  const out = new Float32Array(Math.round(seconds * sampleRate));
  for (let index = 0; index < out.length; index += 1) out[index] = rms * gaussian();
  return out;
}

/** Pink (1/f) noise: white noise through Paul Kellet's filter, scaled to `rms`. */
export function pinkNoise(seconds: number, sampleRate: number, rms = 0.1, seed = 2): Float32Array {
  const gaussian = seededGaussian(seed);
  const out = new Float32Array(Math.round(seconds * sampleRate));
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let sumSquares = 0;
  for (let index = 0; index < out.length; index += 1) {
    const white = gaussian();
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const value = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    out[index] = value;
    sumSquares += value * value;
  }
  const scale = out.length > 0 && sumSquares > 0 ? rms / Math.sqrt(sumSquares / out.length) : 0;
  for (let index = 0; index < out.length; index += 1) out[index] *= scale;
  return out;
}

export function mixInto(target: Float32Array, source: Float32Array, gain = 1): Float32Array {
  const length = Math.min(target.length, source.length);
  for (let index = 0; index < length; index += 1) target[index] += source[index] * gain;
  return target;
}

export function scaled(source: Float32Array, gain: number): Float32Array {
  const out = new Float32Array(source.length);
  for (let index = 0; index < source.length; index += 1) out[index] = source[index] * gain;
  return out;
}

/** Raised-cosine fades at both ends, so a test tone starts and stops without a step. */
export function withFades(source: Float32Array, sampleRate: number, fadeSeconds = 0.05): Float32Array {
  const out = Float32Array.from(source);
  const fade = Math.min(out.length >> 1, Math.round(fadeSeconds * sampleRate));
  for (let index = 0; index < fade; index += 1) {
    const gain = 0.5 - 0.5 * Math.cos((Math.PI * index) / fade);
    out[index] *= gain;
    out[out.length - 1 - index] *= gain;
  }
  return out;
}

export function concatenate(parts: Float32Array[]): Float32Array {
  let length = 0;
  for (const part of parts) length += part.length;
  const out = new Float32Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export interface BurstOptions {
  /** Carrier frequency of the burst. Default 1000 Hz. */
  frequency?: number;
  /** Time for the burst to decay by a factor e, in seconds. Default 0.012. */
  decaySeconds?: number;
  amplitude?: number;
}

/** Adds a decaying sine burst that starts exactly at `timeSeconds` (sub-sample accurate). */
export function addBurst(target: Float32Array, sampleRate: number, timeSeconds: number, options: BurstOptions = {}): void {
  const frequency = options.frequency ?? 1000;
  const decay = options.decaySeconds ?? 0.012;
  const amplitude = options.amplitude ?? 0.8;
  const first = Math.max(0, Math.ceil(timeSeconds * sampleRate));
  const last = Math.min(target.length, Math.ceil((timeSeconds + decay * 8) * sampleRate));
  for (let index = first; index < last; index += 1) {
    const elapsed = index / sampleRate - timeSeconds;
    target[index] += amplitude * Math.exp(-elapsed / decay) * Math.sin(2 * Math.PI * frequency * elapsed);
  }
}

export interface ClickTrackOptions extends BurstOptions {
  /** Time of the first click. Default 0.1 s. */
  firstClickSeconds?: number;
  /** Standard deviation of the timing error per click, in seconds. Default 0. */
  jitterSeconds?: number;
  /** Seed for the timing error. */
  seed?: number;
}

/** A click on every beat at a constant tempo. Returns the samples and the click times. */
export function clickTrack(
  bpm: number,
  seconds: number,
  sampleRate: number,
  options: ClickTrackOptions = {},
): { samples: Float32Array; clickTimes: number[] } {
  const samples = new Float32Array(Math.round(seconds * sampleRate));
  const period = 60 / bpm;
  const gaussian = seededGaussian(options.seed ?? 7);
  const jitter = options.jitterSeconds ?? 0;
  const clickTimes: number[] = [];
  for (let time = options.firstClickSeconds ?? 0.1; time < seconds - 0.05; time += period) {
    const actual = jitter > 0 ? Math.max(0, time + jitter * gaussian()) : time;
    clickTimes.push(actual);
    addBurst(samples, sampleRate, actual, options);
  }
  return { samples, clickTimes };
}

export interface DrumPatternOptions {
  /** Steps per beat. Default 4 (sixteenth notes). */
  stepsPerBeat?: number;
  /** Steps (inside one bar) that carry a low drum. */
  kick: number[];
  /** Steps that carry a mid drum. */
  snare: number[];
  /** Steps that carry a short high sound. */
  hat: number[];
  /** Steps per bar. Default 16. */
  stepsPerBar?: number;
}

/** A looped three-voice drum pattern at a constant tempo. */
export function drumPattern(bpm: number, seconds: number, sampleRate: number, pattern: DrumPatternOptions): Float32Array {
  const samples = new Float32Array(Math.round(seconds * sampleRate));
  const stepsPerBeat = pattern.stepsPerBeat ?? 4;
  const stepsPerBar = pattern.stepsPerBar ?? 16;
  const stepSeconds = 60 / bpm / stepsPerBeat;
  for (let step = 0; step * stepSeconds < seconds - 0.05; step += 1) {
    const time = 0.05 + step * stepSeconds;
    const inBar = step % stepsPerBar;
    if (pattern.kick.includes(inBar)) addBurst(samples, sampleRate, time, { frequency: 60, decaySeconds: 0.06, amplitude: 0.9 });
    if (pattern.snare.includes(inBar)) addBurst(samples, sampleRate, time, { frequency: 220, decaySeconds: 0.04, amplitude: 0.6 });
    if (pattern.hat.includes(inBar)) addBurst(samples, sampleRate, time, { frequency: 7000, decaySeconds: 0.008, amplitude: 0.25 });
  }
  return samples;
}

export const PITCH_CLASS_NAMES: PitchClassName[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Frequency of a MIDI note number for a given concert pitch offset in cents. */
export function midiToHz(midi: number, tuningCents = 0): number {
  return 440 * 2 ** ((midi - 69) / 12 + tuningCents / 1200);
}

export interface ToneOptions {
  /** Number of partials; partial `h` has amplitude `1 / h`. Default 4. */
  harmonics?: number;
  amplitude?: number;
  tuningCents?: number;
}

/** A sustained note with harmonics. */
export function harmonicTone(midi: number, seconds: number, sampleRate: number, options: ToneOptions = {}): Float32Array {
  const harmonics = options.harmonics ?? 4;
  const amplitude = options.amplitude ?? 0.1;
  const fundamental = midiToHz(midi, options.tuningCents ?? 0);
  const out = new Float32Array(Math.round(seconds * sampleRate));
  for (let harmonic = 1; harmonic <= harmonics; harmonic += 1) {
    const frequency = fundamental * harmonic;
    if (frequency >= sampleRate / 2) break;
    const step = (2 * Math.PI * frequency) / sampleRate;
    const gain = amplitude / harmonic;
    // A fixed, harmonic-dependent phase keeps the partials from all peaking together.
    const phase = harmonic * 0.7 + midi * 0.3;
    for (let index = 0; index < out.length; index += 1) out[index] += gain * Math.sin(step * index + phase);
  }
  return out;
}

/**
 * A root-position triad with harmonics. The root sits in the octave that
 * starts at `baseMidi` (default 48, C3), as a pianist would voice it.
 */
export function triad(
  tonicIndex: number,
  mode: KeyMode,
  seconds: number,
  sampleRate: number,
  options: ToneOptions & { baseMidi?: number } = {},
): Float32Array {
  const root = (options.baseMidi ?? 48) + tonicIndex;
  const third = root + (mode === 'major' ? 4 : 3);
  const fifth = root + 7;
  const out = harmonicTone(root, seconds, sampleRate, options);
  mixInto(out, harmonicTone(third, seconds, sampleRate, options));
  mixInto(out, harmonicTone(fifth, seconds, sampleRate, options));
  return out;
}

/** Notes of a chord progression, one chord per `chordSeconds`. Each chord lists MIDI notes. */
export function chordProgression(
  chords: number[][],
  chordSeconds: number,
  sampleRate: number,
  options: ToneOptions = {},
): Float32Array {
  const parts = chords.map((notes) => {
    const part = new Float32Array(Math.round(chordSeconds * sampleRate));
    for (const note of notes) mixInto(part, harmonicTone(note, chordSeconds, sampleRate, options));
    // Short fades keep chord changes from clicking.
    const fade = Math.min(part.length >> 1, Math.round(0.01 * sampleRate));
    for (let index = 0; index < fade; index += 1) {
      const gain = index / fade;
      part[index] *= gain;
      part[part.length - 1 - index] *= gain;
    }
    return part;
  });
  return concatenate(parts);
}

/** Tone whose level wobbles `rate` times a second: a regular ripple that nobody strikes. */
export function tremoloTone(midi: number, rate: number, depth: number, seconds: number, sampleRate: number): Float32Array {
  const out = harmonicTone(midi, seconds, sampleRate, { harmonics: 8, amplitude: 0.2 });
  const step = (2 * Math.PI * rate) / sampleRate;
  for (let index = 0; index < out.length; index += 1) out[index] *= 1 - depth / 2 + (depth / 2) * Math.sin(step * index);
  return out;
}

/** Tone whose pitch swings by `semitones`, `rate` times a second: a sung vibrato or a siren. */
export function vibratoTone(midi: number, rate: number, semitones: number, seconds: number, sampleRate: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  let phase = 0;
  for (let index = 0; index < out.length; index += 1) {
    const pitch = midi + semitones * Math.sin((2 * Math.PI * rate * index) / sampleRate);
    phase += (2 * Math.PI * midiToHz(pitch)) / sampleRate;
    for (let harmonic = 1; harmonic < 10; harmonic += 1) out[index] += (0.06 / harmonic) * Math.sin(harmonic * phase);
  }
  return out;
}

/** Long notes with slow edges and a little vibrato, each starting whenever it likes. */
export function bowedNotes(seconds: number, sampleRate: number, seed = 1): Float32Array {
  const random = seededRandom(seed);
  const out = new Float32Array(Math.round(seconds * sampleRate));
  let start = 0;
  while (start < seconds - 1.5) {
    const length = 0.9 + 2.2 * random();
    const step = (2 * Math.PI * midiToHz(48 + Math.floor(20 * random()))) / sampleRate;
    const first = Math.round(start * sampleRate);
    const last = Math.min(out.length, Math.round((start + length) * sampleRate));
    for (let index = first; index < last; index += 1) {
      const time = (index - first) / sampleRate;
      const level = Math.min(1, time / 0.18) * Math.min(1, (length - time) / 0.25);
      const bend = 1 + 0.004 * Math.sin(2 * Math.PI * 5.3 * time);
      for (let harmonic = 1; harmonic < 9; harmonic += 1) {
        out[index] += (0.05 / harmonic) * level * Math.sin(step * harmonic * bend * (index - first));
      }
    }
    start += 0.95 * length;
  }
  return out;
}

/**
 * Chords whose partials start at random phases. Two takes with different seeds
 * are a double-tracked synth: the same notes on both sides, nothing in phase.
 */
export function widePad(seconds: number, sampleRate: number, seed: number, midis = [45, 52, 57, 60, 64]): Float32Array {
  const random = seededRandom(seed);
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const shifts = [0, -4, 3, -2];
  const length = 3;
  for (let chord = 0; chord * length < seconds; chord += 1) {
    const first = Math.round(chord * length * sampleRate);
    const last = Math.min(out.length, Math.round((chord + 1) * length * sampleRate));
    for (const midi of midis) {
      const frequency = midiToHz(midi + shifts[chord % shifts.length] + 0.12 * (random() - 0.5));
      for (let harmonic = 1; harmonic <= 8; harmonic += 1) {
        const phase = 2 * Math.PI * random();
        const step = (2 * Math.PI * frequency * harmonic) / sampleRate;
        for (let index = first; index < last; index += 1) {
          const place = (index - first) / (length * sampleRate);
          out[index] += (0.04 / harmonic) * Math.min(1, 8 * place, 8 * (1 - place)) * Math.sin(step * index + phase);
        }
      }
    }
  }
  return out;
}
