import {
  SILENT_FRAME_DBFS,
  frameMeanSquare,
  spectralCentroid,
  spectralFlatness,
  spectralFlux,
  spectralRolloff,
} from './descriptors';
import { applyMelFilterBank, createMelFilterBank, type MelSpectrogram } from './mel';
import { toMixSource, type SignalSource } from './signal';
import { defaultFrameSize, forEachStftFrame, stftLayout, type StftLayout } from './stft';

export interface SpectralPassOptions {
  /** Defaults to about 46 ms (`defaultFrameSize`). */
  frameSize?: number;
  /** Defaults to a quarter of the frame. */
  hopSize?: number;
  /** Mel bands kept per frame. Default 64; a room may ask for 128. */
  melBands?: number;
  melMinHz?: number;
  melMaxHz?: number;
  /** Share of spectral energy that defines the roll-off. Default 0.85. */
  rolloffShare?: number;
}

/** Per-frame descriptors. A silent frame holds `NaN`, never a default. */
export interface SpectralDescriptorFrames {
  centroidHz: Float32Array;
  rolloffHz: Float32Array;
  flatness: Float32Array;
  flux: Float32Array;
  /** Frame level in dBFS (RMS of the windowed frame); `-Infinity` for digital silence. */
  levelDb: Float32Array;
}

export interface SpectralPassResult {
  layout: StftLayout;
  mel: MelSpectrogram;
  descriptors: SpectralDescriptorFrames;
  /** Frames above the silence gate. */
  activeFrames: number;
}

export const DEFAULT_MEL_BANDS = 64;

/**
 * One pass over the signal that keeps a mel spectrogram and the per-frame
 * descriptors and discards the full spectrum, so memory stays near
 * `frames × melBands` values whatever the length.
 */
export function runSpectralPass(signal: SignalSource, sampleRate: number, options: SpectralPassOptions = {}): SpectralPassResult {
  const frameSize = options.frameSize ?? defaultFrameSize(sampleRate);
  const hopSize = options.hopSize ?? Math.max(1, frameSize >> 2);
  const bandCount = options.melBands ?? DEFAULT_MEL_BANDS;
  const rolloffShare = options.rolloffShare ?? 0.85;
  const stftOptions = { frameSize, hopSize, center: true };
  const layout = stftLayout(toMixSource(signal).length, sampleRate, stftOptions);
  const bank = createMelFilterBank(sampleRate, frameSize, bandCount, options.melMinHz, options.melMaxHz);

  const frames = layout.frameCount;
  const data = new Float32Array(frames * bandCount);
  const centroidHz = new Float32Array(frames).fill(Number.NaN);
  const rolloffHz = new Float32Array(frames).fill(Number.NaN);
  const flatness = new Float32Array(frames).fill(Number.NaN);
  const flux = new Float32Array(frames).fill(Number.NaN);
  const levelDb = new Float32Array(frames).fill(Number.NEGATIVE_INFINITY);
  const previous = new Float64Array(layout.binCount);
  const silentMeanSquare = 10 ** (SILENT_FRAME_DBFS / 10);
  let previousActive = false;
  let activeFrames = 0;

  forEachStftFrame(signal, sampleRate, stftOptions, (magnitude, frame) => {
    applyMelFilterBank(bank, magnitude, data, frame * bandCount);
    const meanSquare = frameMeanSquare(magnitude);
    levelDb[frame] = meanSquare > 0 ? 10 * Math.log10(meanSquare) : Number.NEGATIVE_INFINITY;
    const active = meanSquare > silentMeanSquare;
    if (active) {
      activeFrames += 1;
      centroidHz[frame] = spectralCentroid(magnitude, layout.binHz);
      rolloffHz[frame] = spectralRolloff(magnitude, layout.binHz, rolloffShare);
      flatness[frame] = spectralFlatness(magnitude);
      if (previousActive) flux[frame] = spectralFlux(previous, magnitude);
      previous.set(magnitude);
    }
    previousActive = active;
  });

  return {
    layout,
    mel: {
      data,
      frameCount: frames,
      bandCount,
      framesPerSecond: layout.framesPerSecond,
      frameSize,
      hopSize,
      sampleRate,
      centerHz: bank.centerHz,
    },
    descriptors: { centroidHz, rolloffHz, flatness, flux, levelDb },
    activeFrames,
  };
}
