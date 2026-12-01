// 0-KB-Sample Lean Procedural Multi-Synthesis Helpers (PeriodicWave Banks, Exciter Buffer & Engine Resolver)

import type { AmbientSynthParams, SynthVoiceEngine } from '../../types';

export type ResolvedVoiceEngine = Exclude<SynthVoiceEngine, 'auto'>;

export interface WaveBank {
  /** Band-limited Juno/Prophet-style warm sawtooth (16 harmonics, smooth 1/k^1.18 rolloff with even-harmonic warmth). */
  warmAnalogSaw: PeriodicWave;
  /** Lush string ensemble harmonic series (18 harmonics with rich odd/even shimmer and rolled-off top). */
  solinaString: PeriodicWave;
  /** Deep phase-clean sub wave (k=1..4) with audible headphone weight and zero harsh mids/highs. */
  velvetSub: PeriodicWave;
  /** Warm electric-piano fundamental body (k=1..4). */
  rhodesBody: PeriodicWave;
  /** Soft damped acoustic piano string (k=1..5). */
  feltString: PeriodicWave;
}

const waveBankCache = new WeakMap<AudioContext, WaveBank>();
const exciterBufferCache = new WeakMap<AudioContext, AudioBuffer>();

function createWave(ctx: AudioContext, real: Float32Array, imag: Float32Array): PeriodicWave {
  return ctx.createPeriodicWave(
    real as Float32Array<ArrayBuffer>,
    imag as Float32Array<ArrayBuffer>,
  );
}

function buildWarmAnalogSaw(ctx: AudioContext): PeriodicWave {
  const harmonics = 16;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let k = 1; k <= harmonics; k++) {
    const sign = k % 2 === 1 ? 1 : -1;
    const evenWarmth = k % 2 === 0 ? 1.1 : 1.0;
    const topTaper = k > 12 ? 1 - ((k - 12) / 5) * 0.36 : 1.0;
    imag[k] = sign * (evenWarmth / Math.pow(k, 1.18)) * topTaper;
  }
  return createWave(ctx, real, imag);
}

function buildSolinaString(ctx: AudioContext): PeriodicWave {
  const harmonics = 18;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let k = 1; k <= harmonics; k++) {
    const base = 1 / Math.pow(k, 1.12);
    const shimmer = k >= 3 && k <= 9 ? (k % 2 === 1 ? 1.16 : 1.08) : k === 2 ? 1.06 : 1.0;
    const topRoll = k > 11 ? Math.pow(Math.max(0.05, 1 - (k - 11) / 8), 1.35) : 1.0;
    const mag = base * shimmer * topRoll;
    const phase = k * 0.37;
    real[k] = mag * Math.sin(phase) * 0.24;
    imag[k] = mag * Math.cos(phase);
  }
  return createWave(ctx, real, imag);
}

function buildVelvetSub(ctx: AudioContext): PeriodicWave {
  const real = new Float32Array(5);
  const imag = new Float32Array([0, 1.0, 0.18, 0.045, 0.015]);
  return createWave(ctx, real, imag);
}

function buildRhodesBody(ctx: AudioContext): PeriodicWave {
  const real = new Float32Array(5);
  const imag = new Float32Array([0, 1.0, 0.24, 0.08, 0.02]);
  return createWave(ctx, real, imag);
}

function buildFeltString(ctx: AudioContext): PeriodicWave {
  const real = new Float32Array(6);
  const imag = new Float32Array([0, 1.0, 0.34, 0.14, 0.06, 0.025]);
  return createWave(ctx, real, imag);
}

/**
 * Returns the per-AudioContext cached procedural PeriodicWave bank, or `null`
 * in headless/mock contexts that do not implement `createPeriodicWave`.
 */
export function getWaveBank(ctx: AudioContext): WaveBank | null {
  if (!ctx || typeof ctx.createPeriodicWave !== 'function') return null;
  const cached = waveBankCache.get(ctx);
  if (cached) return cached;
  try {
    const bank: WaveBank = {
      warmAnalogSaw: buildWarmAnalogSaw(ctx),
      solinaString: buildSolinaString(ctx),
      velvetSub: buildVelvetSub(ctx),
      rhodesBody: buildRhodesBody(ctx),
      feltString: buildFeltString(ctx),
    };
    waveBankCache.set(ctx, bank);
    return bank;
  } catch {
    return null;
  }
}

/**
 * Returns a tiny 0.5-second procedural velvet/pink exciter AudioBuffer cached per
 * AudioContext (~44-88 KB RAM, 0 KB bundle size), or `null` if `createBuffer` is absent.
 * Used for realistic felt-hammer thumps and plucked mallet transients.
 */
export function getExciterBuffer(ctx: AudioContext): AudioBuffer | null {
  if (!ctx || typeof ctx.createBuffer !== 'function') return null;
  const cached = exciterBufferCache.get(ctx);
  if (cached) return cached;
  try {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(256, Math.round(sampleRate * 0.5));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Deterministic Mulberry32 PRNG (fixed seed for reproducible exciter coloration)
    let state = 0x5f3759df;
    const nextRand = (): number => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Paul Kellet pink-noise filter blended with soft velvet density modulation
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let sum = 0;
    for (let i = 0; i < length; i++) {
      const white = nextRand() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      // Soft velvet micro-grain keeps hammer transients tactile and organic
      const velvetGate = 0.65 + 0.35 * Math.sin(i * 0.173);
      const sample = pink * velvetGate;
      data[i] = sample;
      sum += sample;
    }

    // Remove DC offset and normalize peak to 0.85
    const mean = sum / length;
    let peak = 0;
    for (let i = 0; i < length; i++) {
      data[i] -= mean;
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
    }
    const scale = peak > 1e-6 ? 0.85 / peak : 1;
    const edgeSamples = Math.min(Math.floor(length * 0.05), Math.max(16, Math.round(sampleRate * 0.002)));
    for (let i = 0; i < length; i++) {
      let env = 1;
      if (i < edgeSamples) env = 0.5 - 0.5 * Math.cos((Math.PI * i) / edgeSamples);
      else if (i >= length - edgeSamples) env = 0.5 - 0.5 * Math.cos((Math.PI * (length - 1 - i)) / edgeSamples);
      data[i] *= scale * env;
    }

    exciterBufferCache.set(ctx, buffer);
    return buffer;
  } catch {
    return null;
  }
}

/**
 * Resolves the active procedural synthesis voice engine from `AmbientSynthParams`.
 * Honors any explicit non-'auto' `params.voiceEngine`, otherwise infers the ideal
 * acoustic/analog archetype directly from the patch parameters.
 */
export function resolveVoiceEngine(params: AmbientSynthParams): ResolvedVoiceEngine {
  if (params.voiceEngine && params.voiceEngine !== 'auto') {
    return params.voiceEngine;
  }

  // 1. Sub / Bass foundation -> pureSubMono
  if (params.filterCutoff < 980 && params.subLevel >= 0.25 && params.attack < 0.1) {
    return 'pureSubMono';
  }

  // 2. Lush bowed strings / cello / choir -> bowedFormant
  if (
    params.osc1Wave === 'sawtooth' &&
    params.osc2Wave === 'sawtooth' &&
    params.attack >= 1.5 &&
    params.filterCutoff >= 2400
  ) {
    return 'bowedFormant';
  }

  // 3. Short damped plucked mallet / harp / kalimba pluck (excluding dual-sawtooth dub stabs)
  if (
    params.attack <= 0.02 &&
    params.decay < 0.9 &&
    params.sustain <= 0.25 &&
    params.filterCutoff >= 600 &&
    !(params.osc1Wave === 'sawtooth' && params.osc2Wave === 'sawtooth')
  ) {
    return 'pluckedMallet';
  }

  // 4. Intimate felt piano & celeste -> feltKeys
  if (
    params.attack <= 0.04 &&
    params.filterCutoff >= 800 &&
    params.osc1Wave === 'triangle' &&
    (params.osc3Wave === 'triangle' ||
      (params.osc2Wave === 'sine' &&
        params.decay >= 1.9 &&
        params.sustain <= 0.48 &&
        params.filterCutoff < 2800))
  ) {
    return 'feltKeys';
  }

  // 5. Electric piano Rhodes tines, crystalline bells & kalimba -> fmTine
  if (
    params.attack <= 0.04 &&
    (params.filterCutoff >= 2800 ||
      (params.osc1Wave === 'sine' && params.osc2Wave === 'triangle') ||
      (params.osc1Wave === 'triangle' &&
        params.osc2Wave === 'sine' &&
        params.decay >= 1.2 &&
        params.sustain <= 0.48))
  ) {
    return 'fmTine';
  }

  // 6. Pads, drones, washes, dub chords, Solina, shimmer -> analogEnsemble
  return 'analogEnsemble';
}
