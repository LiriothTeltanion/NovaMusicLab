/**
 * A short synthwave piece written in code, for trying the room without a file.
 *
 * Its tempo and key are known because they are written here, so a visitor can
 * compare what the engine reads with the truth. It is rendered from oscillators
 * and a seeded noise source: the same samples every time, nothing downloaded
 * and nobody's recording.
 */
import { seededRandom } from './syntheticSignals';
import type { KeyMode, PitchClassName } from './types';

export const DEMO_SCORE: { bpm: number; tonic: PitchClassName; tonicIndex: number; mode: KeyMode; bars: number } = {
  bpm: 96,
  tonic: 'A',
  tonicIndex: 9,
  mode: 'minor',
  bars: 16,
};
const TAIL_SECONDS = 2;
const BEAT = 60 / DEMO_SCORE.bpm;
const BAR = 4 * BEAT;
export const DEMO_SECONDS = DEMO_SCORE.bars * BAR + TAIL_SECONDS;

/** One chord a bar: i, VI, iv, V. The G sharp of the last one is what makes it A minor and not C major. */
const CHORDS = [
  { root: 33, pad: [57, 60, 64, 67] },
  { root: 29, pad: [57, 60, 65, 67] },
  { root: 38, pad: [57, 62, 65, 69] },
  { root: 28, pad: [56, 59, 64, 68] },
];
/** [bar, beat, length in beats, MIDI note] */
const LEAD: Array<[number, number, number, number]> = [
  [8, 0, 1.5, 76], [8, 1.5, 0.5, 74], [8, 2, 2, 72],
  [9, 0, 1.5, 77], [9, 1.5, 0.5, 76], [9, 2, 2, 72],
  [10, 0, 1, 74], [10, 1, 1, 77], [10, 2, 1.5, 81], [10, 3.5, 0.5, 79],
  [11, 0, 1.5, 80], [11, 1.5, 0.5, 76], [11, 2, 2, 71],
  [12, 0, 3.5, 69],
  [14, 0, 1, 74], [14, 1, 1, 77], [14, 2, 2, 81],
  [15, 0, 1, 80], [15, 1, 1, 76], [15, 2, 1.5, 68], [15, 3.5, 0.5, 71],
  [16, 0, 2.4, 69],
];
const hasDrums = (bar: number) => (bar >= 4 && bar < 12) || bar >= 14;
const hasKick = (bar: number) => bar >= 2 && (bar < 12 || bar >= 14);

type Stereo = [Float32Array, Float32Array];

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Residue that rounds the jump of a sawtooth, so high notes do not alias. */
function smoothStep(phase: number, step: number): number {
  if (phase < step) {
    const place = phase / step;
    return place + place - place * place - 1;
  }
  if (phase > 1 - step) {
    const place = (phase - 1) / step;
    return place * place + place + place + 1;
  }
  return 0;
}

interface Voice {
  start: number;
  seconds: number;
  midi: number;
  gain: number;
  /** -1 left … 1 right */
  pan: number;
  attack: number;
  release: number;
  /** Resting cutoff of the low-pass, and how far above it the note opens. */
  cutoff: number;
  sweep: number;
  sweepSeconds: number;
  damping: number;
  vibrato?: number;
}

/** One sawtooth note through a two-pole low-pass that closes as it rings. */
function addVoice(out: Stereo, sampleRate: number, voice: Voice, phase: number): void {
  const first = Math.round(voice.start * sampleRate);
  const total = Math.round((voice.seconds + voice.release) * sampleRate);
  const left = voice.gain * Math.cos(((voice.pan + 1) * Math.PI) / 4);
  const right = voice.gain * Math.sin(((voice.pan + 1) * Math.PI) / 4);
  const base = hertz(voice.midi) / sampleRate;
  let low = 0;
  let band = 0;
  let g = 0;
  let step = base;
  let position = phase;
  for (let index = 0; index < total && first + index < out[0].length; index += 1) {
    const time = index / sampleRate;
    if (index % 32 === 0) {
      const cutoff = voice.cutoff + voice.sweep * Math.exp(-time / voice.sweepSeconds);
      g = Math.tan((Math.PI * Math.min(cutoff, sampleRate * 0.45)) / sampleRate);
      if (voice.vibrato) step = base * (1 + voice.vibrato * Math.min(1, time / 0.5) * Math.sin(2 * Math.PI * 5.2 * time));
    }
    const saw = 2 * position - 1 - smoothStep(position, step);
    position += step;
    if (position >= 1) position -= 1;
    const high = (saw - (voice.damping + g) * band - low) / (1 + g * (g + voice.damping));
    const bandNow = g * high + band;
    const lowNow = g * bandNow + low;
    band = g * high + bandNow;
    low = g * bandNow + lowNow;
    const level = Math.min(1, time / voice.attack) * Math.min(1, Math.max(0, (total - index) / (voice.release * sampleRate)));
    out[0][first + index] += left * level * lowNow;
    out[1][first + index] += right * level * lowNow;
  }
}

function addKick(out: Stereo, sampleRate: number, start: number): void {
  const first = Math.round(start * sampleRate);
  let phase = 0;
  for (let index = 0; index < 0.32 * sampleRate && first + index < out[0].length; index += 1) {
    const time = index / sampleRate;
    phase += (46 + 150 * Math.exp(-time / 0.028)) / sampleRate;
    const value = 0.85 * Math.exp(-time / 0.11) * Math.sin(2 * Math.PI * phase) + 0.25 * Math.exp(-time / 0.0015);
    out[0][first + index] += value;
    out[1][first + index] += value;
  }
}

/** Noise hit, different on both sides. `hold` keeps it up before it closes, the gated snare of the eighties. */
function addNoise(
  out: Stereo,
  sampleRate: number,
  start: number,
  options: { gain: number; hold: number; decay: number; highPass: number; pan?: number },
  random: () => number,
): void {
  const first = Math.round(start * sampleRate);
  const keep = Math.exp((-2 * Math.PI * options.highPass) / sampleRate);
  const pan = options.pan ?? 0;
  for (let side = 0; side < 2; side += 1) {
    const gain = options.gain * (1 + (side === 0 ? -pan : pan));
    let low = 0;
    for (let index = 0; index < (options.hold + 6 * options.decay) * sampleRate && first + index < out[0].length; index += 1) {
      const time = index / sampleRate;
      const white = 2 * random() - 1;
      low = white + keep * (low - white);
      out[side][first + index] += gain * (white - low) * Math.exp(-Math.max(0, time - options.hold) / options.decay);
    }
  }
}

/** Echo that swaps sides on every repeat. */
function addEcho(bus: Stereo, sampleRate: number, seconds: number, feedback: number): void {
  const gap = Math.round(seconds * sampleRate);
  const [left, right] = bus;
  for (let index = gap; index < left.length; index += 1) {
    const fromLeft = left[index - gap];
    left[index] += feedback * right[index - gap];
    right[index] += feedback * fromLeft;
  }
}

/** Small room: four damped combs a side, tuned apart so the tail is wide. */
function addRoom(source: Stereo, out: Stereo, sampleRate: number, gain: number): void {
  const lengths = [
    [0.0297, 0.0371, 0.0411, 0.0437],
    [0.0305, 0.0363, 0.0419, 0.0451],
  ];
  for (let side = 0; side < 2; side += 1) {
    for (const seconds of lengths[side]) {
      const line = new Float32Array(Math.round(seconds * sampleRate));
      let cursor = 0;
      let damped = 0;
      for (let index = 0; index < out[side].length; index += 1) {
        const value = line[cursor];
        damped = value + 0.35 * (damped - value);
        line[cursor] = source[side][index] + 0.8 * damped;
        out[side][index] += gain * value;
        cursor += 1;
        if (cursor === line.length) cursor = 0;
      }
    }
  }
}

/** Renders the whole piece. `onProgress` is called with 0..1. */
export function renderDemoTrack(sampleRate = 44_100, onProgress?: (share: number) => void): Stereo {
  const length = Math.round(DEMO_SECONDS * sampleRate);
  const bus = (): Stereo => [new Float32Array(length), new Float32Array(length)];
  const random = seededRandom(1984);
  const pads = bus();
  const plucks = bus();
  const melody = bus();
  const bass = bus();
  const drums = bus();
  const kicks: number[] = [];

  for (let bar = 0; bar < DEMO_SCORE.bars; bar += 1) {
    const chord = CHORDS[bar % 4];
    const start = bar * BAR;
    for (const midi of chord.pad) {
      for (const [detune, pan] of [[-0.09, -0.85], [0.08, 0.85], [0.01, 0]]) {
        addVoice(pads, sampleRate, {
          start, seconds: BAR - 0.1, midi: midi + detune, gain: 0.05, pan, attack: 0.18, release: 0.35,
          cutoff: 700 + 90 * bar, sweep: 500, sweepSeconds: 0.9, damping: 1.1,
        }, random());
      }
    }
    for (let step = 0; step < 16; step += 1) {
      const order = [0, 2, 1, 3, 2, 1, 3, 2];
      addVoice(plucks, sampleRate, {
        start: start + (step * BEAT) / 4, seconds: 0.09, midi: chord.pad[order[step % 8]] + 12, gain: step % 4 === 0 ? 0.1 : 0.07,
        pan: step % 2 === 0 ? -0.35 : 0.35, attack: 0.002, release: 0.1,
        cutoff: 500, sweep: 1400 + 260 * Math.min(bar, 11), sweepSeconds: 0.05, damping: 0.7,
      }, random());
    }
    for (let beat = 0; beat < 4; beat += 1) {
      const time = start + beat * BEAT;
      if (hasKick(bar)) {
        addKick(drums, sampleRate, time);
        kicks.push(time);
        for (const [offset, octave] of [[0, 0], [BEAT / 2, 12]]) {
          addVoice(bass, sampleRate, {
            start: time + offset, seconds: BEAT * 0.38, midi: chord.root + octave, gain: 0.34, pan: 0, attack: 0.003, release: 0.05,
            cutoff: 220, sweep: 900, sweepSeconds: 0.07, damping: 0.8,
          }, 0);
        }
      }
      if (hasDrums(bar)) {
        if (beat % 2 === 1) {
          addNoise(drums, sampleRate, time, { gain: 0.3, hold: 0.11, decay: 0.03, highPass: 900 }, random);
          const snare = Math.round(time * sampleRate);
          for (let index = 0; index < 0.12 * sampleRate; index += 1) {
            const tone = 0.3 * Math.exp(-index / (0.04 * sampleRate)) * Math.sin((2 * Math.PI * 187 * index) / sampleRate);
            drums[0][snare + index] += tone;
            drums[1][snare + index] += tone;
          }
        }
        for (let half = 0; half < 2; half += 1) {
          addNoise(drums, sampleRate, time + (half * BEAT) / 2, { gain: half ? 0.13 : 0.09, hold: 0, decay: half ? 0.05 : 0.018, highPass: 7000, pan: half ? 0.3 : -0.2 }, random);
        }
      }
    }
    onProgress?.((0.6 * (bar + 1)) / DEMO_SCORE.bars);
  }
  for (const [bar, beat, beats, midi] of LEAD) {
    for (const detune of [-0.05, 0.05]) {
      addVoice(melody, sampleRate, {
        start: bar * BAR + beat * BEAT, seconds: beats * BEAT * 0.9, midi: midi + detune, gain: 0.1, pan: detune * 5, attack: 0.02, release: 0.18,
        cutoff: 1500, sweep: 2200, sweepSeconds: 0.25, damping: 0.9, vibrato: 0.006,
      }, random());
    }
  }
  // A last chord and a last kick, so the piece ends instead of stopping.
  for (const [index, midi] of [45, 57, 60, 64, 69].entries()) {
    addVoice(pads, sampleRate, {
      start: DEMO_SCORE.bars * BAR, seconds: 0.7, midi, gain: 0.09, pan: (index - 2) * 0.4, attack: 0.004, release: 1.2,
      cutoff: 600, sweep: 2600, sweepSeconds: 0.5, damping: 1,
    }, random());
  }
  addKick(drums, sampleRate, DEMO_SCORE.bars * BAR);
  kicks.push(DEMO_SCORE.bars * BAR);

  // The pads breathe with the kick.
  for (const time of kicks) {
    const first = Math.round(time * sampleRate);
    for (let index = 0; index < 0.5 * BEAT * sampleRate && first + index < length; index += 1) {
      const gain = 1 - 0.6 * Math.exp(-index / (0.1 * sampleRate));
      for (const target of [pads, plucks]) {
        target[0][first + index] *= gain;
        target[1][first + index] *= gain;
      }
    }
  }
  addEcho(plucks, sampleRate, 0.75 * BEAT, 0.34);
  addEcho(melody, sampleRate, 0.75 * BEAT, 0.3);
  onProgress?.(0.75);

  const out = bus();
  const send = bus();
  for (let side = 0; side < 2; side += 1) {
    for (let index = 0; index < length; index += 1) {
      send[side][index] = 0.5 * pads[side][index] + 0.6 * plucks[side][index] + 0.9 * melody[side][index] + 0.25 * drums[side][index];
      out[side][index] = pads[side][index] + plucks[side][index] + melody[side][index] + bass[side][index] + drums[side][index];
    }
  }
  addRoom(send, out, sampleRate, 0.07);
  let peak = 0;
  for (const samples of out) {
    for (let index = 0; index < length; index += 1) {
      const value = Math.tanh(1.1 * samples[index]);
      samples[index] = value;
      if (Math.abs(value) > peak) peak = Math.abs(value);
    }
  }
  const gain = peak > 0 ? 0.84 / peak : 1;
  const fade = Math.round(0.4 * sampleRate);
  for (const samples of out) {
    for (let index = 0; index < length; index += 1) samples[index] *= gain * Math.min(1, (length - index) / fade);
  }
  onProgress?.(1);
  return out;
}
