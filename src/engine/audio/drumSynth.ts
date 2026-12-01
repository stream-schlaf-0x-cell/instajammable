// Native Drum Synthesis Engine v2 (Kick, Snare, Hi-Hat with 6-Partial Shimmer & Choking, Perc) with Per-Voice Studio Stem Routing

import type { DrumVoiceParams } from '../../types';
import type { DrumModel } from '../../types/jam';
import { MasterAudio } from './audioContext';

export type DrumVoiceKind = 'kick' | 'snare' | 'hihat' | 'perc';

export interface DrumVoiceOutputs {
  kick?: AudioNode;
  snare?: AudioNode;
  hihat?: AudioNode;
  perc?: AudioNode;
}

interface TrackedDrumVoice {
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  kind: DrumVoiceKind;
  chokeGain?: GainNode;
  startTime?: number;
  endTime?: number;
  decay?: number;
  choked?: boolean;
}

export class DrumSynth {
  private ctx: AudioContext;
  private outputNode: AudioNode;
  private voiceOutputs: DrumVoiceOutputs = {};
  private random: { next(): number };
  private voices = new Set<TrackedDrumVoice>();
  private static satCurves = new Map<number, Float32Array>();
  /** Classic 6-partial inharmonic metallic cymbal/808 harmonic ratios. */
  private static readonly HIHAT_PARTIAL_RATIOS = [1, 1.342, 1.618, 2.083, 2.517, 3.194] as const;
  private sharedNoiseBuffer: { sampleRate: number; buffer: AudioBuffer } | null = null;

  constructor(ctx: AudioContext, outputNode: AudioNode, random: { next(): number } = { next: Math.random }) {
    this.ctx = ctx;
    this.outputNode = outputNode;
    this.random = random;
  }

  /**
   * Routes individual drum stems to dedicated MixConsole buses (e.g. Kick 100% dry,
   * Snare/Perc -> drumBodyInput, Hi-Hat -> drumHatInput). Any omitted voice falls back
   * to the default `outputNode`.
   */
  public setVoiceOutputs(outputs: DrumVoiceOutputs): void {
    this.voiceOutputs = { ...outputs };
  }

  private outputFor(kind: DrumVoiceKind): AudioNode {
    return this.voiceOutputs[kind] ?? this.outputNode;
  }

  /** Returns a randomized safe start offset inside the shared 2s noise buffer to avoid repetitive grain. */
  private noiseStartOffset(duration: number): number {
    return duration < 1.8 ? this.random.next() * Math.max(0, 1.85 - duration) : 0;
  }

  /** Ramps from 0 over ~1ms before decaying so drum transients never create sample-step clicks. */
  private scheduleStrike(param: AudioParam, start: number, peak: number, end: number, attack = 0.001): void {
    const clampedPeak = Math.max(0.0002, peak);
    const attackEnd = Math.min(end - 0.001, start + attack);
    param.setValueAtTime(0, start);
    param.linearRampToValueAtTime(clampedPeak, attackEnd);
    param.exponentialRampToValueAtTime(0.0001, Math.max(attackEnd + 0.002, end));
  }

  /** Smoothly fades out any longer ringing hi-hat voices over 18 ms (click-free choking). */
  private chokeRingingHiHats(time: number): void {
    const chokeStart = Math.max(this.ctx.currentTime, time);
    const chokeEnd = chokeStart + 0.018;
    for (const voice of this.voices) {
      if (voice.kind !== 'hihat' || voice.choked || !voice.chokeGain) continue;
      if ((voice.startTime ?? 0) > time) continue;
      if ((voice.endTime ?? 0) <= chokeEnd) continue;
      voice.choked = true;
      voice.endTime = chokeEnd;
      try {
        voice.chokeGain.gain.cancelScheduledValues(chokeStart);
        voice.chokeGain.gain.setValueAtTime(1, chokeStart);
        voice.chokeGain.gain.linearRampToValueAtTime(0, chokeEnd);
      } catch {
        /* already ended */
      }
      for (const source of voice.sources) {
        try {
          source.stop(chokeEnd + 0.004);
        } catch {
          /* already stopped */
        }
      }
    }
  }

  // Trigger synthesized kick drum: focused low-end sub tail + smooth wooden/felt beater snap
  public triggerKick(time: number, velocity: number, params: DrumVoiceParams, layerVolume: number = 1.0): void {
    if (params.volume <= 0 || layerVolume <= 0 || velocity <= 0) return;
    const vel = velocity / 127.0;
    const baseFreq = Math.max(25, params.pitch ?? 55);
    const decay = Math.max(0.06, params.decay ?? 0.35);
    const tone = params.tone ?? 0.5;
    const drive = params.drive ?? 0.12;
    const dest = this.outputFor('kick');

    // Sub/Body Oscillator
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const bodyFocus = this.ctx.createBiquadFilter();
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

    // Tight 3-stage analog pitch envelope: beater punch -> locked fundamental -> focused clean sub tail
    osc.type = 'sine';
    const startFreq = baseFreq * (2.65 + drive * 1.35);
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.22, time + 0.018);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, time + Math.min(decay * 0.38, 0.062));
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, baseFreq * 0.90), time + decay);

    // Amplitude Envelope with balanced kick headroom (avoids flat-clipping downstream)
    const peakGain = (params.volume ?? 0.8) * layerVolume * vel * 1.15;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    // Smooth Wooden / Felt Beater Snap (warm band-shaped knock, never a harsh digital chirp)
    const clickOsc = this.ctx.createOscillator();
    const clickBody = this.ctx.createBiquadFilter();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(baseFreq * 2.45, time);
    clickOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, time + 0.013);
    clickBody.type = 'bandpass';
    clickBody.frequency.setValueAtTime(260 + tone * 680, time);
    clickBody.Q.setValueAtTime(0.85, time);
    this.scheduleStrike(clickGain.gain, time, peakGain * (0.22 + tone * 0.34), time + 0.015, 0.0012);

    // Focused low-end rolloff prevents upper-harmonic beater chirp from leaking into vocal/melody mids
    bodyFocus.type = 'lowpass';
    bodyFocus.frequency.setValueAtTime(Math.min(4800, 950 + tone * 2600 + drive * 1200), time);
    bodyFocus.Q.setValueAtTime(0.65, time);

    clickOsc.connect(clickBody);
    clickBody.connect(clickGain);
    clickGain.connect(gain);
    osc.connect(gain);
    gain.connect(bodyFocus);

    // Analog tape/tube saturation on the kick body
    const kickDrive = this.saturate(bodyFocus, drive);

    if (panner) {
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? 0)), time);
      kickDrive.output.connect(panner);
      panner.connect(dest);
    } else {
      kickDrive.output.connect(dest);
    }

    osc.start(time);
    clickOsc.start(time);
    osc.stop(time + decay + 0.05);
    clickOsc.stop(time + 0.02);
    this.track(
      [osc, clickOsc],
      [gain, clickBody, clickGain, bodyFocus, ...kickDrive.nodes, ...(panner ? [panner] : [])],
      osc,
      'kick',
    );
  }

  // Trigger synthesized snare drum: dual inharmonic 1.0x + 1.59x shell modal oscillators + warm shaped wire/brush tail
  public triggerSnare(time: number, velocity: number, params: DrumVoiceParams, layerVolume: number = 1.0, model?: DrumModel): void {
    if (params.volume <= 0 || layerVolume <= 0 || velocity <= 0) return;
    const vel = velocity / 127.0;
    const basePitch = Math.max(100, params.pitch ?? 185);
    const decay = Math.max(0.06, params.decay ?? 0.22);
    const peakGain = (params.volume ?? 0.8) * layerVolume * vel * 0.85;
    const tone = params.tone ?? 0.5;
    const dest = this.outputFor('snare');

    if (model === 'clap') {
      const clapDecay = Math.max(0.12, decay);
      const noiseBuffer = this.generateWhiteNoiseBuffer(clapDecay + 0.08);
      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350 + tone * 520, time);
      bp.Q.setValueAtTime(1.05, time);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(4800 + tone * 2400, time);
      lp.Q.setValueAtTime(0.6, time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, time);
      for (const offset of [0, 0.010, 0.022, 0.034]) {
        gain.gain.linearRampToValueAtTime(peakGain * (offset === 0.034 ? 0.95 : 0.72), time + offset + 0.0008);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain * 0.14), time + offset + 0.008);
      }
      gain.gain.exponentialRampToValueAtTime(0.0001, time + clapDecay);
      noiseSource.connect(bp);
      bp.connect(lp);
      lp.connect(gain);
      const drive = this.saturate(gain, params.drive);
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? 0)), time);
        drive.output.connect(panner);
        panner.connect(dest);
      } else {
        drive.output.connect(dest);
      }
      noiseSource.start(time, this.noiseStartOffset(clapDecay + 0.08));
      noiseSource.stop(time + clapDecay + 0.05);
      this.track([noiseSource], [bp, lp, gain, ...drive.nodes, ...(panner ? [panner] : [])], noiseSource, 'snare');
      return;
    }

    if (model === 'rim') {
      this.triggerRimVoice(time, velocity, { ...params, pitch: 58, decay: Math.min(0.055, decay * 0.45) }, layerVolume, 'snare');
      return;
    }

    if (model === 'brush') {
      const brushDecay = Math.max(0.14, decay);
      // Dual inharmonic muted drum-shell resonance (1.0x + 1.59x)
      const bodyOsc = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      const shellPitch = Math.min(175, basePitch * 0.92);
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(shellPitch * 1.18, time);
      bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(92, shellPitch * 0.85), time + 0.032);
      const shellEnd = time + Math.min(0.085, brushDecay * 0.55);
      this.scheduleStrike(bodyGain.gain, time, peakGain * 0.48, shellEnd, 0.0015);

      const modalOsc = this.ctx.createOscillator();
      const modalGain = this.ctx.createGain();
      modalOsc.type = 'sine';
      modalOsc.frequency.setValueAtTime(shellPitch * 1.59, time);
      const modalEnd = time + Math.min(0.055, brushDecay * 0.35);
      this.scheduleStrike(modalGain.gain, time, peakGain * 0.20, modalEnd, 0.0015);

      // Softly highpass/lowpass shaped brush swish tail
      const noiseBuffer = this.generateWhiteNoiseBuffer(brushDecay + 0.05);
      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(950 + tone * 900, time);
      hp.Q.setValueAtTime(0.6, time);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(4000 + tone * 3000, time);
      lp.Q.setValueAtTime(0.55, time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(peakGain * 0.54, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + brushDecay);

      const masterBrushGain = this.ctx.createGain();
      noiseSource.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(masterBrushGain);
      bodyOsc.connect(bodyGain);
      bodyGain.connect(masterBrushGain);
      modalOsc.connect(modalGain);
      modalGain.connect(masterBrushGain);

      const drive = this.saturate(masterBrushGain, params.drive);
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? 0)), time);
        drive.output.connect(panner);
        panner.connect(dest);
      } else {
        drive.output.connect(dest);
      }
      bodyOsc.start(time);
      modalOsc.start(time);
      bodyOsc.stop(shellEnd + 0.02);
      modalOsc.stop(modalEnd + 0.02);
      noiseSource.start(time, this.noiseStartOffset(brushDecay + 0.05));
      noiseSource.stop(time + brushDecay + 0.05);
      this.track(
        [noiseSource, bodyOsc, modalOsc],
        [hp, lp, gain, bodyGain, modalGain, masterBrushGain, ...drive.nodes, ...(panner ? [panner] : [])],
        noiseSource,
        'snare',
      );
      return;
    }

    // 1. Dual Inharmonic Drum-Shell Modal Oscillators (1.0x Fundamental Shell + 1.59x Circular Membrane Mode)
    const bodyOsc = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(basePitch * 1.44, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(basePitch, time + 0.030);
    this.scheduleStrike(bodyGain.gain, time, peakGain * (0.86 - tone * 0.28), time + decay * 0.68, 0.001);

    const modalOsc = this.ctx.createOscillator();
    const modalGain = this.ctx.createGain();
    modalOsc.type = 'sine';
    modalOsc.frequency.setValueAtTime(basePitch * 2.15, time);
    modalOsc.frequency.exponentialRampToValueAtTime(basePitch * 1.59, time + 0.022);
    const modalDecay = Math.min(decay * 0.52, 0.068);
    this.scheduleStrike(modalGain.gain, time, peakGain * (0.30 + tone * 0.30), time + modalDecay, 0.001);

    // 2. Warm Shaped Snare Wire Tail (Soft Highpass + Analog Lowpass Roll-Off)
    const noiseBuffer = this.generateWhiteNoiseBuffer(decay + 0.05);
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.setValueAtTime(580 + tone * 1600, time);
    noiseFilter.Q.setValueAtTime(0.7, time);

    const noiseLowpass = this.ctx.createBiquadFilter();
    noiseLowpass.type = 'lowpass';
    noiseLowpass.frequency.setValueAtTime(3200 + tone * 4200, time);
    noiseLowpass.Q.setValueAtTime(0.62, time);

    const noiseGain = this.ctx.createGain();
    this.scheduleStrike(noiseGain.gain, time, peakGain * (0.44 + tone * 0.48), time + decay, 0.001);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseLowpass);
    noiseLowpass.connect(noiseGain);

    const masterSnareGain = this.ctx.createGain();
    const snareDrive = this.saturate(masterSnareGain, params.drive);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(masterSnareGain);
    modalOsc.connect(modalGain);
    modalGain.connect(masterSnareGain);
    noiseGain.connect(masterSnareGain);

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? 0)), time);
      snareDrive.output.connect(panner);
      panner.connect(dest);
    } else {
      snareDrive.output.connect(dest);
    }

    bodyOsc.start(time);
    modalOsc.start(time);
    noiseSource.start(time, this.noiseStartOffset(decay + 0.05));
    bodyOsc.stop(time + decay + 0.05);
    modalOsc.stop(time + modalDecay + 0.02);
    noiseSource.stop(time + decay + 0.05);
    this.track(
      [bodyOsc, modalOsc, noiseSource],
      [bodyGain, modalGain, noiseFilter, noiseLowpass, noiseGain, masterSnareGain, ...snareDrive.nodes, ...(panner ? [panner] : [])],
      noiseSource,
      'snare',
    );
  }

  /** Dual-modal 1.0x + 1.59x acoustic rimshot / cross-stick shared by snare and perc stems. */
  private triggerRimVoice(
    time: number,
    velocity: number,
    params: DrumVoiceParams,
    layerVolume: number,
    kind: 'snare' | 'perc',
  ): void {
    const vel = velocity / 127.0;
    const peakGain = (params.volume ?? 0.8) * layerVolume * vel * 0.82;
    const tone = params.tone ?? 0.28;
    const dest = this.outputFor(kind);

    // Dual inharmonic rim-shell modal oscillators (1.0x + 1.59x)
    const rimBase = 440 + Math.max(0, Math.min(100, params.pitch ?? 58)) * 1.4;
    const shellOsc1 = this.ctx.createOscillator();
    const shellOsc2 = this.ctx.createOscillator();
    const shellGain = this.ctx.createGain();
    shellOsc1.type = 'triangle';
    shellOsc2.type = 'sine';
    shellOsc1.frequency.setValueAtTime(rimBase, time);
    shellOsc2.frequency.setValueAtTime(rimBase * 1.59, time);
    this.scheduleStrike(shellGain.gain, time, peakGain * 0.72, time + 0.036, 0.001);

    // Woody cross-stick transient ping
    const stickOsc = this.ctx.createOscillator();
    const stickGain = this.ctx.createGain();
    stickOsc.type = 'sine';
    stickOsc.frequency.setValueAtTime(1680 + tone * 340, time);
    this.scheduleStrike(stickGain.gain, time, peakGain * 0.44, time + 0.018, 0.001);

    // Softly bandpass-shaped stick click noise
    const clickBuf = this.generateWhiteNoiseBuffer(0.02);
    const clickSrc = this.ctx.createBufferSource();
    clickSrc.buffer = clickBuf;
    const clickBp = this.ctx.createBiquadFilter();
    clickBp.type = 'bandpass';
    clickBp.frequency.setValueAtTime(2200 + tone * 1400, time);
    clickBp.Q.setValueAtTime(1.2, time);
    const clickGain = this.ctx.createGain();
    this.scheduleStrike(clickGain.gain, time, peakGain * 0.42, time + 0.008, 0.001);

    const sum = this.ctx.createGain();
    shellOsc1.connect(shellGain);
    shellOsc2.connect(shellGain);
    shellGain.connect(sum);
    stickOsc.connect(stickGain);
    stickGain.connect(sum);
    clickSrc.connect(clickBp);
    clickBp.connect(clickGain);
    clickGain.connect(sum);

    const drive = this.saturate(sum, params.drive);
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? (kind === 'perc' ? -0.2 : 0))), time);
      drive.output.connect(panner);
      panner.connect(dest);
    } else {
      drive.output.connect(dest);
    }

    shellOsc1.start(time);
    shellOsc2.start(time);
    stickOsc.start(time);
    clickSrc.start(time, this.noiseStartOffset(0.02));
    shellOsc1.stop(time + 0.048);
    shellOsc2.stop(time + 0.048);
    stickOsc.stop(time + 0.026);
    clickSrc.stop(time + 0.014);
    this.track(
      [shellOsc1, shellOsc2, stickOsc, clickSrc],
      [shellGain, stickGain, clickBp, clickGain, sum, ...drive.nodes, ...(panner ? [panner] : [])],
      shellOsc1,
      kind,
    );
  }

  // Trigger synthesized Hi-Hat: 6-partial inharmonic metallic shimmer + velvet-shaped noise + True Hi-Hat Choking
  public triggerHiHat(time: number, velocity: number, params: DrumVoiceParams, layerVolume: number = 1.0, model: DrumModel = 'closedHat'): void {
    if (params.volume <= 0 || layerVolume <= 0 || velocity <= 0) return;
    const vel = velocity / 127.0;
    const decay = Math.max(0.03, params.decay ?? 0.07);
    const peakGain = (params.volume ?? 0.75) * layerVolume * vel * 0.72;
    const pitchVal = params.pitch ?? 40;
    const toneVal = params.tone ?? 0.1;
    const dest = this.outputFor('hihat');

    // True Hi-Hat Choking: short/closed hat smoothly fades out any longer ringing hi-hat over 18 ms
    if (decay < 0.12 || model === 'closedHat') {
      this.chokeRingingHiHats(time);
    }

    if (model === 'shakerHat') {
      const shDecay = Math.max(0.055, decay * 1.45);
      const noiseBuffer = this.generateWhiteNoiseBuffer(shDecay + 0.05);
      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      const silkLp = this.ctx.createBiquadFilter();
      silkLp.type = 'lowpass';
      silkLp.frequency.setValueAtTime(10500 + toneVal * 3200, time);
      silkLp.Q.setValueAtTime(0.55, time);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(6200 + (pitchVal - 36) * 140, time);
      bp.Q.setValueAtTime(1.15, time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(peakGain * 0.85, time + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + shDecay);
      const chokeGain = this.ctx.createGain();
      chokeGain.gain.setValueAtTime(1, time);

      noiseSource.connect(silkLp);
      silkLp.connect(bp);
      bp.connect(gain);
      gain.connect(chokeGain);
      const hatDrive = this.saturate(chokeGain, params.drive);
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? 0.2)), time);
        hatDrive.output.connect(panner);
        panner.connect(dest);
      } else {
        hatDrive.output.connect(dest);
      }
      noiseSource.start(time, this.noiseStartOffset(shDecay + 0.05));
      noiseSource.stop(time + shDecay + 0.05);
      this.track(
        [noiseSource],
        [silkLp, bp, gain, chokeGain, ...hatDrive.nodes, ...(panner ? [panner] : [])],
        noiseSource,
        'hihat',
        { chokeGain, startTime: time, endTime: time + shDecay, decay: shDecay },
      );
      return;
    }

    const noiseBuffer = this.generateWhiteNoiseBuffer(decay + 0.05);
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    // 6-Partial Inharmonic Metallic Harmonic Cluster (ratios [1, 1.342, 1.618, 2.083, 2.517, 3.194])
    const metalBase = Math.max(1600, Math.min(3900, 2250 + (pitchVal - 36) * 32));
    const metalGain = this.ctx.createGain();
    this.scheduleStrike(metalGain.gain, time, peakGain * (0.14 + toneVal * 0.24), time + decay * 0.85, 0.001);
    const metalOscs: OscillatorNode[] = DrumSynth.HIHAT_PARTIAL_RATIOS.map((ratio, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx < 3 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(Math.min(16000, metalBase * ratio), time);
      osc.connect(metalGain);
      osc.start(time);
      osc.stop(time + decay + 0.03);
      return osc;
    });

    // Velvet-shaped noise silk filter (rolls off harsh Nyquist fizz while preserving cymbal air)
    const noiseSilk = this.ctx.createBiquadFilter();
    noiseSilk.type = 'lowpass';
    noiseSilk.frequency.setValueAtTime(11000 + toneVal * 4200, time);
    noiseSilk.Q.setValueAtTime(0.55, time);

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(5000 + toneVal * 3600, time);

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    const centerFreq = 7600 + (pitchVal - 60) * 110;
    bandpass.frequency.setValueAtTime(Math.max(2200, Math.min(14500, centerFreq)), time);
    bandpass.Q.setValueAtTime(1.55, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    const chokeGain = this.ctx.createGain();
    chokeGain.gain.setValueAtTime(1, time);

    metalGain.connect(highpass);
    noiseSource.connect(noiseSilk);
    noiseSilk.connect(highpass);
    highpass.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(chokeGain);
    const hatDrive = this.saturate(chokeGain, params.drive);

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? 0.2)), time);
      hatDrive.output.connect(panner);
      panner.connect(dest);
    } else {
      hatDrive.output.connect(dest);
    }

    noiseSource.start(time, this.noiseStartOffset(decay + 0.05));
    noiseSource.stop(time + decay + 0.05);
    this.track(
      [noiseSource, ...metalOscs],
      [metalGain, noiseSilk, highpass, bandpass, gain, chokeGain, ...hatDrive.nodes, ...(panner ? [panner] : [])],
      noiseSource,
      'hihat',
      { chokeGain, startTime: time, endTime: time + decay, decay },
    );
  }

  // Trigger Percussion with distinct acoustic/electronic synthesis models
  public triggerPerc(time: number, velocity: number, params: DrumVoiceParams, layerVolume: number = 1.0, model: DrumModel = 'woodblock'): void {
    if (params.volume <= 0 || layerVolume <= 0 || velocity <= 0) return;
    const vel = velocity / 127.0;
    const baseFreq = params.pitch ? params.pitch * 6.5 : 420;
    const decay = Math.max(0.03, params.decay ?? 0.12);
    const peakGain = (params.volume ?? 0.8) * layerVolume * vel * 0.8;
    const toneVal = params.tone ?? 0.25;
    const dest = this.outputFor('perc');

    const routePerc = (out: AudioNode, sources: AudioScheduledSourceNode[], nodes: AudioNode[], last: AudioScheduledSourceNode) => {
      const percDrive = this.saturate(out, params.drive);
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? -0.2)), time);
        percDrive.output.connect(panner);
        panner.connect(dest);
      } else {
        percDrive.output.connect(dest);
      }
      this.track(sources, [...nodes, ...percDrive.nodes, ...(panner ? [panner] : [])], last, 'perc');
    };

    switch (model) {
      case 'shaker': {
        const shDecay = Math.max(0.06, Math.min(0.11, decay));
        const buf = this.generateWhiteNoiseBuffer(shDecay + 0.05);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(6000 + toneVal * 3000, time);
        bp.Q.setValueAtTime(1.2, time);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(peakGain * 0.8, time + 0.008);
        gain.gain.linearRampToValueAtTime(peakGain * 0.8 * 0.35, time + 0.012);
        gain.gain.linearRampToValueAtTime(peakGain * 0.28, time + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + shDecay);
        src.connect(bp);
        bp.connect(gain);
        src.start(time, this.noiseStartOffset(shDecay + 0.05));
        src.stop(time + shDecay + 0.04);
        routePerc(gain, [src], [bp, gain], src);
        return;
      }
      case 'rim': {
        this.triggerRimVoice(time, velocity, params, layerVolume, 'perc');
        return;
      }
      case 'conga': {
        const cDecay = Math.max(0.18, Math.min(0.26, decay * 1.4));
        const osc = this.ctx.createOscillator();
        const bp = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const cFreq = Math.max(150, Math.min(340, baseFreq * 0.65));
        osc.frequency.setValueAtTime(cFreq * 1.35, time);
        osc.frequency.exponentialRampToValueAtTime(cFreq, time + 0.03);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(cFreq * 1.4, time);
        bp.Q.setValueAtTime(0.9, time);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(peakGain * 0.95, time + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + cDecay);
        osc.connect(bp);
        bp.connect(gain);
        osc.start(time);
        osc.stop(time + cDecay + 0.04);
        routePerc(gain, [osc], [bp, gain], osc);
        return;
      }
      case 'clave': {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2500, time);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(peakGain * 0.72, time + 0.0015);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
        osc.connect(gain);
        osc.start(time);
        osc.stop(time + 0.06);
        routePerc(gain, [osc], [gain], osc);
        return;
      }
      case 'glassDrop': {
        const gDecay = Math.max(0.32, Math.min(0.45, decay * 2.4));
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const g1 = this.ctx.createGain();
        const g2 = this.ctx.createGain();
        const sum = this.ctx.createGain();
        const f = Math.max(520, baseFreq * 1.8);
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(f, time);
        osc2.frequency.setValueAtTime(f * 2.76, time);
        g1.gain.setValueAtTime(0, time);
        g1.gain.linearRampToValueAtTime(peakGain * 0.45, time + 0.003);
        g1.gain.exponentialRampToValueAtTime(0.0001, time + gDecay);
        g2.gain.setValueAtTime(0, time);
        g2.gain.linearRampToValueAtTime(peakGain * 0.22, time + 0.002);
        g2.gain.exponentialRampToValueAtTime(0.0001, time + gDecay * 0.55);
        osc1.connect(g1);
        osc2.connect(g2);
        g1.connect(sum);
        g2.connect(sum);
        osc1.start(time);
        osc2.start(time);
        osc1.stop(time + gDecay + 0.04);
        osc2.stop(time + gDecay * 0.6);
        routePerc(sum, [osc1, osc2], [g1, g2, sum], osc1);
        return;
      }
      case 'tablaTick': {
        const tDecay = 0.12;
        const osc = this.ctx.createOscillator();
        const bp = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        const f = Math.max(220, Math.min(480, baseFreq * 0.9));
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, time);
        osc.frequency.exponentialRampToValueAtTime(f * 1.3, time + 0.035);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900, time);
        bp.Q.setValueAtTime(1.5, time);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(peakGain * 0.85, time + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + tDecay);
        osc.connect(bp);
        bp.connect(gain);
        osc.start(time);
        osc.stop(time + tDecay + 0.03);
        routePerc(gain, [osc], [bp, gain], osc);
        return;
      }
      case 'vinylTick': {
        const buf = this.generateWhiteNoiseBuffer(0.02);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2200, time);
        bp.Q.setValueAtTime(1.1, time);
        const gain = this.ctx.createGain();
        const randScale = 0.4 + this.random.next() * 0.6;
        this.scheduleStrike(gain.gain, time, peakGain * 0.24 * randScale, time + 0.008, 0.0015);
        src.connect(bp);
        bp.connect(gain);
        src.start(time, this.noiseStartOffset(0.02));
        src.stop(time + 0.015);
        routePerc(gain, [src], [bp, gain], src);
        return;
      }
      case 'tick808': {
        const osc = this.ctx.createOscillator();
        const bp = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1250 + toneVal * 800, time);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3200, time);
        bp.Q.setValueAtTime(1.8, time);
        this.scheduleStrike(gain.gain, time, peakGain * 0.62, time + 0.016, 0.001);
        osc.connect(bp);
        bp.connect(gain);
        osc.start(time);
        osc.stop(time + 0.022);
        routePerc(gain, [osc], [bp, gain], osc);
        return;
      }
      case 'woodblock':
      default:
        break;
    }

    const carrier = this.ctx.createOscillator();
    const modulator = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const percFilter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(baseFreq, time);
    carrier.frequency.exponentialRampToValueAtTime(baseFreq * 0.89, time + decay);

    modulator.type = 'triangle';
    modulator.frequency.setValueAtTime(baseFreq * 1.48, time);

    const modIndex = baseFreq * (0.75 + toneVal * 1.45);
    modGain.gain.setValueAtTime(modIndex, time);
    modGain.gain.exponentialRampToValueAtTime(1, time + decay * 0.5);

    modulator.connect(modGain);
    modGain.connect(carrier.frequency);

    // Warm resonant cavity filter for natural wood/conga/drop body
    percFilter.type = 'lowpass';
    percFilter.frequency.setValueAtTime(Math.min(12000, baseFreq * (2.6 + toneVal * 4.2)), time);
    percFilter.Q.setValueAtTime(1.2, time);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    carrier.connect(percFilter);
    percFilter.connect(gain);
    const percDrive = this.saturate(gain, params.drive);

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan ?? -0.2)), time);
      percDrive.output.connect(panner);
      panner.connect(dest);
    } else {
      percDrive.output.connect(dest);
    }

    carrier.start(time);
    modulator.start(time);
    carrier.stop(time + decay + 0.05);
    modulator.stop(time + decay + 0.05);
    this.track(
      [carrier, modulator],
      [modGain, percFilter, gain, ...percDrive.nodes, ...(panner ? [panner] : [])],
      carrier,
      'perc',
    );
  }

  private saturate(input: AudioNode, drive: number): { output: AudioNode; nodes: AudioNode[] } {
    if (!drive || drive <= 0.001 || !this.ctx.createWaveShaper) return { output: input, nodes: [] };
    const clamped = Math.max(0, Math.min(1, drive));
    const bucket = Math.round(clamped * 20);
    let curve = DrumSynth.satCurves.get(bucket);
    if (!curve) {
      curve = MasterAudio.createWideSoftClipCurve(4097, 4.0, 0.28 + (bucket / 20) * 0.68);
      DrumSynth.satCurves.set(bucket, curve);
    }
    const prePad = this.ctx.createGain();
    prePad.gain.setValueAtTime(0.25, this.ctx.currentTime);
    const shape = this.ctx.createWaveShaper();
    shape.curve = curve as Float32Array<ArrayBuffer>;
    if ('oversample' in shape) shape.oversample = 'none';
    input.connect(prePad);
    prePad.connect(shape);
    return { output: shape, nodes: [prePad, shape] };
  }

  private track(
    sources: AudioScheduledSourceNode[],
    nodes: AudioNode[],
    last: AudioScheduledSourceNode,
    kind: DrumVoiceKind,
    meta?: { chokeGain?: GainNode; startTime?: number; endTime?: number; decay?: number },
  ): void {
    const voice: TrackedDrumVoice = { sources, nodes, kind, ...meta };
    this.voices.add(voice);
    last.onended = () => this.cleanup(voice);
    if (this.voices.size > 64) this.cleanup(this.voices.values().next().value!);
  }

  private cleanup(voice: TrackedDrumVoice): void {
    this.voices.delete(voice);
    for (const source of voice.sources) {
      source.onended = null;
      try { source.stop(this.ctx.currentTime); } catch { /* stopped */ }
      try { source.disconnect(); } catch { /* disconnected */ }
    }
    for (const node of voice.nodes) {
      try { node.disconnect(); } catch { /* disconnected */ }
    }
  }

  public stopVoiceKind(kind: DrumVoiceKind): void {
    for (const voice of [...this.voices]) if (voice.kind === kind) this.cleanup(voice);
  }

  public stopAllVoices(): void {
    for (const voice of [...this.voices]) this.cleanup(voice);
  }

  public getActiveVoiceCount(): number {
    return this.voices.size;
  }

  private generateWhiteNoiseBuffer(duration: number): AudioBuffer {
    const sr = this.ctx.sampleRate || 44100;
    if (duration <= 2.0) {
      if (!this.sharedNoiseBuffer || this.sharedNoiseBuffer.sampleRate !== sr) {
        const length = Math.ceil(sr * 2.0);
        const buffer = this.ctx.createBuffer(1, length, sr);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = this.random.next() * 2 - 1;
        }
        this.sharedNoiseBuffer = { sampleRate: sr, buffer };
      }
      return this.sharedNoiseBuffer.buffer;
    }
    const length = Math.ceil(sr * duration);
    const buffer = this.ctx.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = this.random.next() * 2 - 1;
    }
    return buffer;
  }
}
