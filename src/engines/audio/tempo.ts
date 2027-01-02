/**
 * Tempo and beat grid from the onset envelope.
 *
 * 1. Onset envelope: mel bands brought to a common level, log-compressed,
 *    half-wave rectified difference between consecutive frames summed over
 *    bands (spectral flux), minus a local average, blurred over five frames.
 *    The levelling makes the reading independent of how loud the file is.
 * 2. Attacks: a normalised autocorrelation has no scale. Mains hum, vibrato,
 *    tremolo or two detuned strings repeat perfectly, so they used to read as
 *    a clear tempo although nothing is struck. The peaks of the envelope are
 *    therefore measured first: they must be strong enough and short enough to
 *    be attacks, and weak ones lower the confidence. Without attacks there is
 *    no tempo, however regular the ripple.
 * 3. Periodicity: unbiased, normalised autocorrelation of the envelope. Lags
 *    never straddle two runs of audio, so sampled segments pool cleanly.
 * 4. Candidates: autocorrelation peaks between `maxBpm` and `minBpm`, each
 *    refined with its multiples (a peak at 2T, 3T and 4T pins T down to a
 *    fraction of a frame) and scored by a comb over those multiples.
 * 5. Octave resolution. A period 2T (or 3T) always scores as well as T, so a
 *    slower reading only counts for what it adds. Each candidate gets an
 *    "accent": one minus the strength of the positions it would skip (odd
 *    multiples of T/2 for a duple reading, the thirds of T for a triple one)
 *    relative to its own comb. A click track gives its half-tempo reading an
 *    accent of zero, because nothing marks every other click. The duple test
 *    is waived when the faster pulse lies outside the tempo range; the triple
 *    test is not, because grouping in twos is the default reading. The score
 *    is comb x accent weight x a broad preference curve centred on moderate
 *    tempi, and the best score is reported.
 * 6. Confidence combines the pulse clarity (comb of the chosen period) with
 *    the score of the strongest rival level and the strength of the attacks.
 *    The mappings were fitted on synthetic signals; the preference curve and
 *    the accent threshold were then set on finished songs with a known tempo.
 * 7. Beat grid: a constant-tempo grid fitted by folding the envelope at
 *    periods around the estimate; it is reported only when the onsets
 *    actually pile up on it.
 */
import type { MelSpectrogram } from './mel';
import type { BeatGridValue, TempoAlternative, TempoRelation } from './types';

export interface TempoOptions {
  /** Slowest tempo considered. Default 40. */
  minBpm?: number;
  /** Fastest tempo considered. Default 240. */
  maxBpm?: number;
  /** Centre of the tempo preference curve. Default 118. */
  preferredBpm?: number;
  /** Width of the preference curve in octaves (standard deviation). Default 0.7. */
  preferenceOctaves?: number;
}

export const TEMPO_DEFAULTS = {
  minBpm: 40,
  maxBpm: 240,
  preferredBpm: 118,
  preferenceOctaves: 0.7,
} as const;

/** Magnitude compression before the flux: `log(1 + c · magnitude)`. */
export const ONSET_COMPRESSION = 100;
/**
 * Level the loud frames of every run are brought to before compression: the
 * 95th percentile of the frame magnitude measured on finished songs.
 */
export const ONSET_REFERENCE_LEVEL = 0.44;
/** Largest gain of that levelling (60 dB). Quieter than that is noise floor. */
export const ONSET_MAX_GAIN = 1000;
/** Attacks weaker than this (log units averaged over the bands) carry no beat. */
export const MIN_ATTACK_STRENGTH = 0.018;
/** Attack strength from which the confidence is no longer reduced. */
export const FULL_ATTACK_STRENGTH = 0.045;
/** Rises up to this long (seconds) count as struck, plucked or hit. */
export const SHARP_RISE_SECONDS = 0.02;
/** Rises from this length on are swells: vibrato, tremolo, bowing, a fade. */
export const SLOW_RISE_SECONDS = 0.032;
/** Width at half height that the blur alone gives an instant attack, in frames. */
const BLUR_WIDTH_FRAMES = 2.8;
/** Half width of the local average removed from the flux, in seconds. */
export const ONSET_LOCAL_MEAN_SECONDS = 0.2;
/** Number of period multiples the comb reads. */
export const COMB_MULTIPLES = 4;
/** Accent at which a slower level counts fully when the reported level is chosen. */
export const FULL_ACCENT = 0.05;
/** Accent at which a slower level counts fully as a rival for the confidence. */
export const RIVAL_ACCENT = 0.08;
/** Pulse clarity below this value is reported as "no stable pulse". */
export const MIN_PULSE_CLARITY = 0.18;
/** The floor rises to this factor over sqrt(frames x comb multiples) on short excerpts. */
export const CHANCE_CLARITY_FACTOR = 8;
/** Pulse clarity at which the clarity term of the confidence saturates. */
export const FULL_PULSE_CLARITY = 0.6;
/** Confidence lost when another level scores as high as the chosen one. */
export const RIVAL_PENALTY = 0.6;
/**
 * Rivals are judged with a broader preference curve than the choice itself:
 * an unusual tempo loses the vote sooner than it stops being a doubt.
 */
export const RIVAL_PREFERENCE_OCTAVES = 1;
/** Tempo confidence below this value is reported as "no stable pulse". */
export const MIN_TEMPO_CONFIDENCE = 0.1;
/** Shortest analysed length that can carry a tempo, in seconds. */
export const MIN_TEMPO_SECONDS = 5;
/** Mean onset strength on the grid over the overall mean needed to report a grid. */
export const MIN_GRID_ALIGNMENT = 3;
/** The grid period is searched within this share of the tempo estimate. */
export const GRID_SEARCH_SPAN = 0.02;
const MAX_GRID_TRIALS = 4000;
/** Share of grid lines that must carry an onset of their own. */
export const MIN_GRID_HIT_SHARE = 0.6;

export interface OnsetRun {
  /** Position of frame 0 inside the source, in seconds. */
  startSeconds: number;
  framesPerSecond: number;
  /** Non-negative onset strength per frame. */
  envelope: Float32Array;
}

/** Gain that brings the loud frames of a run to `ONSET_REFERENCE_LEVEL`. */
function levellingGain(mel: MelSpectrogram): number {
  const { data, frameCount, bandCount } = mel;
  const levels = new Float64Array(frameCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    let power = 0;
    const offset = frame * bandCount;
    for (let band = 0; band < bandCount; band += 1) power += data[offset + band];
    levels[frame] = power;
  }
  levels.sort();
  const loud = frameCount > 0 ? Math.sqrt(levels[Math.floor(0.95 * (frameCount - 1))]) : 0;
  return loud > 0 ? Math.min(ONSET_MAX_GAIN, ONSET_REFERENCE_LEVEL / loud) : 1;
}

/** Spectral-flux onset envelope of one mel spectrogram. */
export function onsetEnvelope(mel: MelSpectrogram): Float32Array {
  const { data, frameCount, bandCount, framesPerSecond } = mel;
  const compression = ONSET_COMPRESSION * levellingGain(mel);
  const flux = new Float64Array(frameCount);
  const previous = new Float64Array(bandCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    let rise = 0;
    const offset = frame * bandCount;
    for (let band = 0; band < bandCount; band += 1) {
      const value = Math.log1p(compression * Math.sqrt(data[offset + band]));
      const difference = value - previous[band];
      if (difference > 0) rise += difference;
      previous[band] = value;
    }
    // Frame 0 has no predecessor: the jump from nothing is not an onset.
    flux[frame] = frame === 0 ? 0 : rise / bandCount;
  }

  const half = Math.max(1, Math.round(ONSET_LOCAL_MEAN_SECONDS * framesPerSecond));
  const prefix = new Float64Array(frameCount + 1);
  for (let frame = 0; frame < frameCount; frame += 1) prefix[frame + 1] = prefix[frame] + flux[frame];
  const peaks = new Float64Array(frameCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    const from = Math.max(0, frame - half);
    const to = Math.min(frameCount, frame + half + 1);
    const local = (prefix[to] - prefix[from]) / (to - from);
    const value = flux[frame] - local;
    peaks[frame] = value > 0 ? value : 0;
  }
  // A five-point binomial blur: a pulse a few frames wide keeps the
  // autocorrelation readable at periods that are not a whole number of frames.
  const envelope = new Float32Array(frameCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    let value = 6 * peaks[frame];
    if (frame > 0) value += 4 * peaks[frame - 1];
    if (frame > 1) value += peaks[frame - 2];
    if (frame + 1 < frameCount) value += 4 * peaks[frame + 1];
    if (frame + 2 < frameCount) value += peaks[frame + 2];
    envelope[frame] = value / 16;
  }
  return envelope;
}

export interface AttackReading {
  /**
   * 90th percentile of the envelope peaks: how hard the louder attacks hit, in
   * natural-log units of band magnitude averaged over the bands.
   */
  strength: number;
  /** Median rise time of the strong peaks, in seconds, without the blur of the envelope. */
  riseSeconds: number;
  /** Strong peaks per second of audio. */
  ratePerSecond: number;
}

/** Strength that counts as an attack: the measured one, less the slower it rises. */
function struckStrength(attacks: AttackReading): number {
  return attacks.strength * clamp01((SLOW_RISE_SECONDS - attacks.riseSeconds) / (SLOW_RISE_SECONDS - SHARP_RISE_SECONDS));
}

function quantile(values: number[], share: number): number {
  const sorted = Float64Array.from(values).sort();
  return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))];
}

/** How strong and how short the onsets of the runs are; `null` when nothing rises. */
export function measureAttacks(runs: OnsetRun[]): AttackReading | null {
  const heights: number[] = [];
  const places: Array<{ envelope: Float32Array; frame: number }> = [];
  let frames = 0;
  for (const { envelope } of runs) {
    frames += envelope.length;
    for (let frame = 1; frame + 1 < envelope.length; frame += 1) {
      const value = envelope[frame];
      if (value > 0 && value > envelope[frame - 1] && value >= envelope[frame + 1]) {
        heights.push(value);
        places.push({ envelope, frame });
      }
    }
  }
  if (heights.length === 0) return null;
  const strength = quantile(heights, 0.9);
  const widths: number[] = [];
  for (let index = 0; index < places.length; index += 1) {
    if (heights[index] < 0.5 * strength) continue;
    const { envelope, frame } = places[index];
    const half = heights[index] / 2;
    // Linear interpolation of both half-height crossings, so the width does
    // not jump by whole frames.
    let left = frame;
    while (left > 0 && envelope[left - 1] > half) left -= 1;
    let right = frame;
    while (right + 1 < envelope.length && envelope[right + 1] > half) right += 1;
    const before = left > 0 ? envelope[left - 1] : 0;
    const after = right + 1 < envelope.length ? envelope[right + 1] : 0;
    widths.push(
      right - left + (envelope[left] - half) / (envelope[left] - before) + (envelope[right] - half) / (envelope[right] - after),
    );
  }
  const { framesPerSecond } = runs[0];
  const width = quantile(widths, 0.5);
  return {
    strength,
    // The blur and the rise add up like independent spreads: as squares.
    riseSeconds: Math.sqrt(Math.max(0, width * width - BLUR_WIDTH_FRAMES * BLUR_WIDTH_FRAMES)) / framesPerSecond,
    ratePerSecond: (widths.length * framesPerSecond) / frames,
  };
}

export interface Autocorrelation {
  /** Normalised autocorrelation for lags `0..values.length - 1`. */
  values: Float64Array;
  /** Largest lag backed by at least three periods of audio. */
  usableLag: number;
}

/** Unbiased normalised autocorrelation pooled over runs; `null` for a flat envelope. */
export function envelopeAutocorrelation(envelopes: Float32Array[], maxLag: number): Autocorrelation | null {
  let count = 0;
  let sum = 0;
  let longest = 0;
  for (const envelope of envelopes) {
    count += envelope.length;
    if (envelope.length > longest) longest = envelope.length;
    for (let index = 0; index < envelope.length; index += 1) sum += envelope[index];
  }
  if (count === 0) return null;
  const mean = sum / count;
  let variance = 0;
  const centred = envelopes.map((envelope) => {
    const copy = new Float64Array(envelope.length);
    for (let index = 0; index < envelope.length; index += 1) {
      copy[index] = envelope[index] - mean;
      variance += copy[index] * copy[index];
    }
    return copy;
  });
  variance /= count;
  if (!(variance > 0)) return null;

  const usableLag = Math.max(0, Math.min(maxLag, Math.floor(longest / 3)));
  const values = new Float64Array(usableLag + 1);
  values[0] = 1;
  for (let lag = 1; lag <= usableLag; lag += 1) {
    let total = 0;
    let pairs = 0;
    for (const run of centred) {
      const limit = run.length - lag;
      if (limit <= 0) continue;
      let partial = 0;
      for (let index = 0; index < limit; index += 1) partial += run[index] * run[index + lag];
      total += partial;
      pairs += limit;
    }
    values[lag] = pairs > 0 ? total / pairs / variance : 0;
  }
  return { values, usableLag };
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/**
 * Autocorrelation near a fractional lag: the larger of the two neighbouring
 * values, raised to the vertex of the parabola through it when it is a local
 * peak. 0 outside the usable range.
 */
function supportNear(acf: Autocorrelation, lag: number): number {
  const low = Math.floor(lag);
  const high = Math.ceil(lag);
  if (low < 1 || high > acf.usableLag) return 0;
  const { values, usableLag } = acf;
  const index = values[high] > values[low] ? high : low;
  let value = values[index];
  if (index > 1 && index < usableLag) {
    const before = values[index - 1];
    const after = values[index + 1];
    const curvature = before - 2 * value + after;
    if (before <= value && after <= value && curvature < 0) {
      const shift = (0.5 * (before - after)) / curvature;
      value -= 0.25 * (before - after) * shift;
    }
  }
  return value > 0 ? value : 0;
}

/** Parabolic refinement of an integer peak position. */
function refinePeak(values: Float64Array, index: number, last: number): number {
  if (index <= 1 || index >= last) return index;
  const before = values[index - 1];
  const at = values[index];
  const after = values[index + 1];
  const curvature = before - 2 * at + after;
  if (!(curvature < 0)) return index;
  const shift = (0.5 * (before - after)) / curvature;
  return index + Math.max(-0.5, Math.min(0.5, shift));
}

/** Refines a period with the peaks found near its multiples (least squares on `k·T`). */
function refinePeriod(acf: Autocorrelation, period: number): number {
  let numerator = period;
  let denominator = 1;
  let estimate = period;
  const reference = supportNear(acf, period);
  for (let multiple = 2; multiple <= COMB_MULTIPLES; multiple += 1) {
    const target = estimate * multiple;
    const tolerance = 1 + 0.02 * target;
    const from = Math.max(2, Math.floor(target - tolerance));
    const to = Math.min(acf.usableLag - 1, Math.ceil(target + tolerance));
    if (to <= from) break;
    let best = from;
    for (let lag = from + 1; lag <= to; lag += 1) if (acf.values[lag] > acf.values[best]) best = lag;
    if (!(acf.values[best] >= 0.5 * reference)) break;
    const refined = refinePeak(acf.values, best, acf.usableLag);
    numerator += multiple * refined;
    denominator += multiple * multiple;
    estimate = numerator / denominator;
  }
  return estimate;
}

function meanSupport(acf: Autocorrelation, lags: number[]): { mean: number; count: number } {
  let total = 0;
  let count = 0;
  for (const lag of lags) {
    if (lag < 1 || lag > acf.usableLag) continue;
    total += supportNear(acf, lag);
    count += 1;
  }
  return { mean: count > 0 ? total / count : 0, count };
}

export interface PulseCandidate {
  bpm: number;
  periodFrames: number;
  /** Autocorrelation at the period itself. */
  support: number;
  /** Mean autocorrelation over the period and its multiples. */
  comb: number;
  /** How many multiples of the period the comb could read. */
  combCount: number;
  /** Mean autocorrelation at the positions a duple reading of the period skips. */
  dupleSubdivision: number;
  /** Mean autocorrelation at the positions a triple reading of the period skips. */
  tripleSubdivision: number;
  /**
   * 0..1: how much the level adds over a faster pulse. 0 means the skipped
   * positions are as strong as the beats (the level is only a multiple).
   */
  accent: number;
  /** Comb x accent weight x tempo preference. */
  score: number;
}

export interface TempoEstimate {
  state: 'ok' | 'silence' | 'too-short' | 'no-stable-pulse';
  bpm: number | null;
  periodSeconds: number | null;
  confidence: number | null;
  /** Comb value of the chosen period; `null` without a pulse. */
  pulseClarity: number | null;
  alternatives: TempoAlternative[];
  candidates: PulseCandidate[];
  framesPerSecond: number | null;
  /** What the onsets look like; `null` when nothing rises or the audio is too short. */
  attacks: AttackReading | null;
}

function tempoPreference(bpm: number, options: Required<TempoOptions>): number {
  const octaves = Math.log2(bpm / options.preferredBpm) / options.preferenceOctaves;
  return Math.exp(-0.5 * octaves * octaves);
}

function emptyEstimate(
  state: TempoEstimate['state'],
  framesPerSecond: number | null,
  attacks: AttackReading | null = null,
): TempoEstimate {
  return {
    state,
    bpm: null,
    periodSeconds: null,
    confidence: null,
    pulseClarity: null,
    alternatives: [],
    candidates: [],
    framesPerSecond,
    attacks,
  };
}

/** Tempo of one or more runs that share a frame rate. */
export function estimateTempo(runs: OnsetRun[], tempoOptions: TempoOptions = {}): TempoEstimate {
  const options: Required<TempoOptions> = { ...TEMPO_DEFAULTS, ...tempoOptions };
  if (runs.length === 0) return emptyEstimate('too-short', null);
  const framesPerSecond = runs[0].framesPerSecond;
  let frames = 0;
  for (const run of runs) frames += run.envelope.length;
  if (frames / framesPerSecond < MIN_TEMPO_SECONDS) return emptyEstimate('too-short', framesPerSecond);
  const attacks = measureAttacks(runs);
  const struck = attacks ? struckStrength(attacks) : 0;
  if (attacks && struck < MIN_ATTACK_STRENGTH) return emptyEstimate('no-stable-pulse', framesPerSecond, attacks);

  const shortestLag = (60 / options.maxBpm) * framesPerSecond;
  const longestLag = (60 / options.minBpm) * framesPerSecond;
  const acf = envelopeAutocorrelation(
    runs.map((run) => run.envelope),
    Math.ceil(longestLag * COMB_MULTIPLES) + 2,
  );
  if (!acf || !attacks) return emptyEstimate('silence', framesPerSecond);
  const lastCandidateLag = Math.min(Math.floor(longestLag), acf.usableLag - 1);
  const firstCandidateLag = Math.max(2, Math.ceil(shortestLag));
  if (lastCandidateLag <= firstCandidateLag) return emptyEstimate('too-short', framesPerSecond, attacks);

  let strongest = 0;
  const peakLags: number[] = [];
  for (let lag = firstCandidateLag; lag <= lastCandidateLag; lag += 1) {
    const value = acf.values[lag];
    if (value > acf.values[lag - 1] && value >= acf.values[lag + 1] && value > 0) {
      peakLags.push(lag);
      if (value > strongest) strongest = value;
    }
  }
  if (peakLags.length === 0) return emptyEstimate('no-stable-pulse', framesPerSecond, attacks);

  const candidates: PulseCandidate[] = [];
  for (const lag of peakLags) {
    if (acf.values[lag] < 0.3 * strongest) continue;
    const period = refinePeriod(acf, refinePeak(acf.values, lag, acf.usableLag));
    if (candidates.some((candidate) => Math.abs(candidate.periodFrames - period) < 1)) continue;
    const multiples: number[] = [];
    const halves: number[] = [];
    for (let multiple = 1; multiple <= COMB_MULTIPLES; multiple += 1) {
      multiples.push(period * multiple);
      halves.push(period * (multiple - 0.5));
    }
    const thirds = [period / 3, (2 * period) / 3, (4 * period) / 3, (5 * period) / 3];
    const combRead = meanSupport(acf, multiples);
    const comb = clamp01(combRead.mean);
    if (!(comb > 0)) continue;
    const duple = meanSupport(acf, halves);
    const triple = meanSupport(acf, thirds);
    const dupleAccent = period / 2 >= shortestLag * 0.98 && duple.count >= 2 ? 1 - duple.mean / comb : 1;
    const tripleAccent = triple.count >= 2 ? 1 - triple.mean / comb : 1;
    const accent = clamp01(Math.min(dupleAccent, tripleAccent));
    const bpm = (60 * framesPerSecond) / period;
    candidates.push({
      bpm,
      periodFrames: period,
      support: clamp01(supportNear(acf, period)),
      comb,
      combCount: combRead.count,
      dupleSubdivision: clamp01(duple.mean),
      tripleSubdivision: clamp01(triple.mean),
      accent,
      score: comb * tempoPreference(bpm, options) * clamp01(accent / FULL_ACCENT),
    });
  }
  if (candidates.length === 0) return emptyEstimate('no-stable-pulse', framesPerSecond, attacks);

  let best = candidates[0];
  for (const candidate of candidates) if (candidate.score > best.score) best = candidate;
  if (!(best.score > 0)) {
    // Every level is a plain multiple of something faster: keep the fastest.
    for (const candidate of candidates) if (candidate.bpm > best.bpm) best = candidate;
  }
  let rival = 0;
  const doubt = { ...options, preferenceOctaves: Math.max(options.preferenceOctaves, RIVAL_PREFERENCE_OCTAVES) };
  for (const candidate of candidates) {
    if (candidate === best) continue;
    const rivalScore = candidate.comb * tempoPreference(candidate.bpm, doubt) * clamp01(candidate.accent / RIVAL_ACCENT);
    if (rivalScore > rival) rival = rivalScore;
  }
  const bestRivalScale = best.comb * tempoPreference(best.bpm, doubt);

  // Chance alone produces autocorrelation peaks of about 1/sqrt(frames); a
  // short excerpt, or a slow period with few multiples, needs a clearer pulse.
  const clarity = best.comb;
  const clarityFloor = Math.max(MIN_PULSE_CLARITY, CHANCE_CLARITY_FACTOR / Math.sqrt(frames * best.combCount));
  if (clarity < clarityFloor) {
    return { ...emptyEstimate('no-stable-pulse', framesPerSecond, attacks), candidates };
  }
  const clarityTerm = clamp01((clarity - clarityFloor) / (FULL_PULSE_CLARITY - clarityFloor));
  const rivalShare = bestRivalScale > 0 ? clamp01(rival / bestRivalScale) : 1;
  const attackTerm = clamp01((struck - MIN_ATTACK_STRENGTH) / (FULL_ATTACK_STRENGTH - MIN_ATTACK_STRENGTH));
  const confidence = clamp01(clarityTerm * (1 - RIVAL_PENALTY * rivalShare * rivalShare) * attackTerm);
  if (confidence < MIN_TEMPO_CONFIDENCE) {
    return { ...emptyEstimate('no-stable-pulse', framesPerSecond, attacks), candidates };
  }

  const alternatives: TempoAlternative[] = [];
  const relations: Array<{ relation: TempoRelation; factor: number; always: boolean }> = [
    { relation: 'half', factor: 2, always: true },
    { relation: 'double', factor: 0.5, always: true },
    { relation: 'third', factor: 3, always: false },
    { relation: 'triple', factor: 1 / 3, always: false },
  ];
  for (const { relation, factor, always } of relations) {
    const period = best.periodFrames * factor;
    const bpm = (60 * framesPerSecond) / period;
    if (bpm < 30 || bpm > 320) continue;
    const support = clamp01(supportNear(acf, period));
    if (!always && support < 0.5 * best.support) continue;
    alternatives.push({ bpm, relation, support });
  }

  return {
    state: 'ok',
    bpm: best.bpm,
    periodSeconds: best.periodFrames / framesPerSecond,
    confidence,
    pulseClarity: clarity,
    alternatives,
    candidates,
    framesPerSecond,
    attacks,
  };
}

export interface BeatGridFit {
  grid: BeatGridValue;
  /** Heuristic confidence in [0, 1] from the alignment. */
  confidence: number;
}

/**
 * Fits a constant-tempo grid to one contiguous run. Returns `null` when the
 * onsets do not gather on any grid near `periodSeconds`.
 *
 * `onsetLeadSeconds` is the time by which the envelope peak precedes the
 * sound it marks (the analysis frame sees an attack before the attack reaches
 * its centre); it is added back to the beat times.
 */
export function fitBeatGrid(run: OnsetRun, periodSeconds: number, onsetLeadSeconds = 0): BeatGridFit | null {
  const { envelope, framesPerSecond } = run;
  const frames = envelope.length;
  const estimate = periodSeconds * framesPerSecond;
  if (!(estimate >= 2) || frames < estimate * 4) return null;

  const positions: number[] = [];
  const strengths: number[] = [];
  let total = 0;
  for (let frame = 0; frame < frames; frame += 1) {
    const value = envelope[frame];
    if (value > 0) {
      positions.push(frame);
      strengths.push(value);
      total += value;
    }
  }
  if (!(total > 0)) return null;

  const beats = frames / estimate;
  const span = estimate * GRID_SEARCH_SPAN;
  // Half a frame of drift over the whole run, but never more than a few
  // thousand trial periods however long the run is.
  const step = Math.max(0.5 / beats, (2 * span) / MAX_GRID_TRIALS);
  const bins = new Float64Array(Math.ceil(estimate + span) + 2);
  let bestPeriod = estimate;
  let bestScore = -1;
  let bestBin = 0;
  for (let period = estimate - span; period <= estimate + span; period += step) {
    const binCount = Math.ceil(period);
    bins.fill(0, 0, binCount);
    for (let index = 0; index < positions.length; index += 1) {
      const position = positions[index];
      const phase = position - period * Math.floor(position / period);
      bins[Math.min(binCount - 1, Math.floor(phase))] += strengths[index];
    }
    for (let bin = 0; bin < binCount; bin += 1) {
      const score = bins[bin] + bins[bin + 1 < binCount ? bin + 1 : 0];
      if (score > bestScore) {
        bestScore = score;
        bestPeriod = period;
        bestBin = bin;
      }
    }
  }

  // Phase: strength-weighted mean position of the onsets near the winning
  // window, re-centred twice so the result does not depend on bin edges.
  const binCount = Math.ceil(bestPeriod);
  let phase = bestBin + 1 < binCount ? bestBin + 1 : bestBin + 0.5;
  for (let pass = 0; pass < 3; pass += 1) {
    let weighted = 0;
    let weight = 0;
    for (let index = 0; index < positions.length; index += 1) {
      const position = positions[index];
      let offset = position - phase;
      offset -= bestPeriod * Math.round(offset / bestPeriod);
      if (offset < -2.5 || offset > 2.5) continue;
      weighted += offset * strengths[index];
      weight += strengths[index];
    }
    if (!(weight > 0)) break;
    phase += weighted / weight;
  }
  phase -= bestPeriod * Math.floor(phase / bestPeriod);

  let onGrid = 0;
  let beatCount = 0;
  for (let position = phase; position <= frames - 1; position += bestPeriod) {
    const nearest = Math.round(position);
    let strength = envelope[nearest];
    if (nearest > 0 && envelope[nearest - 1] > strength) strength = envelope[nearest - 1];
    if (nearest + 1 < frames && envelope[nearest + 1] > strength) strength = envelope[nearest + 1];
    onGrid += strength;
    beatCount += 1;
  }
  if (beatCount < 4) return null;
  const mean = total / frames;
  const alignment = onGrid / beatCount / mean;
  if (alignment < MIN_GRID_ALIGNMENT) return null;
  // A grid at three quarters or two thirds of the real period also scores a
  // high average because some of its lines hit hard. Most lines must carry an
  // onset of their own.
  let hits = 0;
  for (let position = phase; position <= frames - 1; position += bestPeriod) {
    const nearest = Math.round(position);
    let strength = envelope[nearest];
    if (nearest > 0 && envelope[nearest - 1] > strength) strength = envelope[nearest - 1];
    if (nearest + 1 < frames && envelope[nearest + 1] > strength) strength = envelope[nearest + 1];
    if (strength >= 0.5 * MIN_GRID_ALIGNMENT * mean) hits += 1;
  }
  if (hits < MIN_GRID_HIT_SHARE * beatCount) return null;

  const gridPeriodSeconds = bestPeriod / framesPerSecond;
  let firstBeatSeconds = phase / framesPerSecond + onsetLeadSeconds;
  while (firstBeatSeconds >= gridPeriodSeconds) firstBeatSeconds -= gridPeriodSeconds;
  while (firstBeatSeconds < 0) firstBeatSeconds += gridPeriodSeconds;
  const runSeconds = frames / framesPerSecond;
  return {
    grid: {
      firstBeatSeconds: run.startSeconds + firstBeatSeconds,
      periodSeconds: gridPeriodSeconds,
      beatCount: Math.max(0, Math.floor((runSeconds - firstBeatSeconds) / gridPeriodSeconds) + 1),
      alignment,
    },
    confidence: clamp01((alignment - MIN_GRID_ALIGNMENT) / (3 * MIN_GRID_ALIGNMENT)),
  };
}
