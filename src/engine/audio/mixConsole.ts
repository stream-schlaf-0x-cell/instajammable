// 5-Bus Studio Mix Console: frequency-carved stem routing, split-band drone foundation,
// selective reverb/delay aux sends (0% wet on Kick & Sub-Bass), and transparent kick-to-bass pocket ducking.

import type { EffectsRack } from './effects';
import type { StereoEnsemble } from './ensemble';

const SMOOTH = 0.09;
// Flat Butterworth Q in dB for Web Audio lowpass/highpass filters (prevents resonant bump at cutoff).
const FLAT_Q = -3.01;

export type MixStemRole = 'drone' | 'chords' | 'bass' | 'melody' | 'drum' | 'atmosphere';
export type MixDrumVoice = 'kick' | 'snare' | 'hihat' | 'perc';

export interface MixConsoleState {
  style: 'ambient' | 'lofi' | 'techno';
  mixClarity: number;
  chordTimbre?: string;
  space?: number;
  warmth?: number;
  ensemble?: number;
}

export interface StemSendLevels {
  reverb: number;
  delay: number;
}

export interface MixConsoleSendSnapshot {
  kick: StemSendLevels;
  bass: StemSendLevels;
  drumBody: StemSendLevels;
  drumHat: StemSendLevels;
  droneLow: StemSendLevels;
  droneHigh: StemSendLevels;
  chords: StemSendLevels;
  melody: StemSendLevels;
  atmosphere: StemSendLevels;
}

export interface MixConsoleFilterSnapshot {
  bassHpfHz: number;
  hatHpfHz: number;
  hatAirDb: number;
  droneLowLpfHz: number;
  droneHighHpfHz: number;
  chordHpfHz: number;
  chordAntiMudDb: number;
  chordAirDb: number;
  melodyHpfHz: number;
  melodyPresenceDb: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export class MixConsole {
  // Public stem entry points
  public readonly bassInput: GainNode;
  public readonly kickInput: GainNode;
  public readonly drumBodyInput: GainNode;
  public readonly drumHatInput: GainNode;
  public readonly droneInput: GainNode;
  public readonly chordInput: GainNode;
  public readonly melodyInput: GainNode;
  public readonly atmosphereInput: GainNode;

  // Public ducking & trim buses (inspectable for tests & auditioning)
  public readonly padDuckGain: GainNode;
  public readonly bassDuckGain: GainNode;
  public readonly kickTrimGain: GainNode;

  // Public per-stem sculpting filters
  public readonly bassHpf: BiquadFilterNode;
  public readonly bassMono: GainNode;
  public readonly hatHpf: BiquadFilterNode;
  public readonly hatAirShelf: BiquadFilterNode;
  public readonly droneLowLpf: BiquadFilterNode;
  public readonly droneLowMono: GainNode;
  public readonly droneHighHpf: BiquadFilterNode;
  public readonly chordHpf: BiquadFilterNode;
  public readonly chordAntiMud: BiquadFilterNode;
  public readonly chordAirShelf: BiquadFilterNode;
  public readonly melodyHpf: BiquadFilterNode;
  public readonly melodyPresence: BiquadFilterNode;

  // Public aux send gain nodes
  public readonly drumReverbSend: GainNode;
  public readonly drumDelaySend: GainNode;
  public readonly hatReverbSend: GainNode;
  public readonly chordReverbSend: GainNode;
  public readonly chordDelaySend: GainNode;
  public readonly melodyReverbSend: GainNode;
  public readonly melodyDelaySend: GainNode;
  public readonly atmoReverbSend: GainNode;

  // Internal isolated ducking mirrors for drone splits & atmosphere so sub/atmo never bleed into ensemble or dub delay
  private readonly droneLowDuckGain: GainNode;
  private readonly droneHighDuckGain: GainNode;
  private readonly atmoDuckGain: GainNode;
  private readonly nodes: AudioNode[] = [];
  private state: MixConsoleState = {
    style: 'ambient',
    mixClarity: 0.79,
    space: 0.5,
    warmth: 0.5,
  };
  private sendSnapshot: MixConsoleSendSnapshot = {
    kick: { reverb: 0, delay: 0 },
    bass: { reverb: 0, delay: 0 },
    drumBody: { reverb: 0.16, delay: 0.14 },
    drumHat: { reverb: 0.06, delay: 0 },
    droneLow: { reverb: 0, delay: 0 },
    droneHigh: { reverb: 0.81, delay: 0 },
    chords: { reverb: 0.81, delay: 0.32 },
    melody: { reverb: 0.60, delay: 0.49 },
    atmosphere: { reverb: 0.22, delay: 0 },
  };
  private filterSnapshot: MixConsoleFilterSnapshot = {
    bassHpfHz: 28,
    hatHpfHz: 280,
    hatAirDb: 1.5 * 0.79,
    droneLowLpfHz: 145,
    droneHighHpfHz: 160,
    chordHpfHz: 45 + 0.79 * 120,
    chordAntiMudDb: -2.8 * 0.79,
    chordAirDb: 1.6 * 0.79,
    melodyHpfHz: 60 + 0.79 * 160,
    melodyPresenceDb: 2.2 * 0.79,
  };

  constructor(
    private readonly ctx: AudioContext,
    private readonly rack: EffectsRack,
    private readonly ensemble: StereoEnsemble,
  ) {
    const now = ctx.currentTime;

    // ── 1. SUB-BASS BUS (28 Hz HPF -> strict mono -> kick-to-bass duck -> 100% dry master) ──
    this.bassInput = this.track(ctx.createGain());
    this.bassInput.gain.setValueAtTime(1, now);

    this.bassHpf = this.track(ctx.createBiquadFilter());
    this.bassHpf.type = 'highpass';
    this.bassHpf.frequency.setValueAtTime(28, now);
    this.bassHpf.Q.setValueAtTime(FLAT_Q, now);

    this.bassMono = this.track(ctx.createGain());
    this.bassMono.gain.setValueAtTime(1, now);
    this.forceMono(this.bassMono);

    this.bassDuckGain = this.track(ctx.createGain());
    this.bassDuckGain.gain.setValueAtTime(1, now);

    this.bassInput.connect(this.bassHpf);
    this.bassHpf.connect(this.bassMono);
    this.bassMono.connect(this.bassDuckGain);
    this.bassDuckGain.connect(this.rack.dryMasterInput);

    // ── 2. KICK BUS (gentle punch trim -> 100% dry master; 0% reverb, 0% delay) ──
    this.kickInput = this.track(ctx.createGain());
    this.kickInput.gain.setValueAtTime(1, now);

    this.kickTrimGain = this.track(ctx.createGain());
    this.kickTrimGain.gain.setValueAtTime(0.94, now);

    this.kickInput.connect(this.kickTrimGain);
    this.kickTrimGain.connect(this.rack.dryMasterInput);

    // ── 3. DRUM BODY BUS (Snare / Rim / Clap / Perc -> dry + tasteful room + selective dub delay) ──
    this.drumBodyInput = this.track(ctx.createGain());
    this.drumBodyInput.gain.setValueAtTime(1, now);

    this.drumReverbSend = this.track(ctx.createGain());
    this.drumDelaySend = this.track(ctx.createGain());

    this.drumBodyInput.connect(this.rack.dryMasterInput);
    this.drumBodyInput.connect(this.drumReverbSend);
    this.drumReverbSend.connect(this.rack.reverbSendInput);
    this.drumBodyInput.connect(this.drumDelaySend);
    this.drumDelaySend.connect(this.rack.delaySendInput);

    // ── 4. HI-HAT BUS (280 Hz HPF + airy 8.5 kHz shelf -> dry + subtle room, 0% delay) ──
    this.drumHatInput = this.track(ctx.createGain());
    this.drumHatInput.gain.setValueAtTime(1, now);

    this.hatHpf = this.track(ctx.createBiquadFilter());
    this.hatHpf.type = 'highpass';
    this.hatHpf.frequency.setValueAtTime(280, now);
    this.hatHpf.Q.setValueAtTime(FLAT_Q, now);

    this.hatAirShelf = this.track(ctx.createBiquadFilter());
    this.hatAirShelf.type = 'highshelf';
    this.hatAirShelf.frequency.setValueAtTime(8500, now);

    this.hatReverbSend = this.track(ctx.createGain());

    this.drumHatInput.connect(this.hatHpf);
    this.hatHpf.connect(this.hatAirShelf);
    this.hatAirShelf.connect(this.rack.dryMasterInput);
    this.hatAirShelf.connect(this.hatReverbSend);
    this.hatReverbSend.connect(this.rack.reverbSendInput);

    // ── 5. DRONE BUS (Split-Band Foundation: <145 Hz mono dry, >160 Hz stereo ensemble + hall) ──
    this.droneInput = this.track(ctx.createGain());
    this.droneInput.gain.setValueAtTime(1, now);

    this.droneLowLpf = this.track(ctx.createBiquadFilter());
    this.droneLowLpf.type = 'lowpass';
    this.droneLowLpf.frequency.setValueAtTime(145, now);
    this.droneLowLpf.Q.setValueAtTime(FLAT_Q, now);

    this.droneLowMono = this.track(ctx.createGain());
    this.droneLowMono.gain.setValueAtTime(1, now);
    this.forceMono(this.droneLowMono);

    this.droneLowDuckGain = this.track(ctx.createGain());
    this.droneLowDuckGain.gain.setValueAtTime(1, now);

    this.droneInput.connect(this.droneLowLpf);
    this.droneLowLpf.connect(this.droneLowMono);
    this.droneLowMono.connect(this.droneLowDuckGain);
    this.droneLowDuckGain.connect(this.rack.dryMasterInput);

    this.droneHighHpf = this.track(ctx.createBiquadFilter());
    this.droneHighHpf.type = 'highpass';
    this.droneHighHpf.frequency.setValueAtTime(160, now);
    this.droneHighHpf.Q.setValueAtTime(FLAT_Q, now);

    this.droneHighDuckGain = this.track(ctx.createGain());
    this.droneHighDuckGain.gain.setValueAtTime(1, now);

    this.droneInput.connect(this.droneHighHpf);
    this.droneHighHpf.connect(this.droneHighDuckGain);
    this.droneHighDuckGain.connect(this.ensemble.input);

    // ── 6. CHORD BUS (Carved Lush Width: HPF -> 275 Hz anti-mud -> 6.8 kHz air -> padDuck -> ensemble + sends) ──
    this.chordInput = this.track(ctx.createGain());
    this.chordInput.gain.setValueAtTime(1, now);

    this.chordHpf = this.track(ctx.createBiquadFilter());
    this.chordHpf.type = 'highpass';
    this.chordHpf.Q.setValueAtTime(FLAT_Q, now);

    this.chordAntiMud = this.track(ctx.createBiquadFilter());
    this.chordAntiMud.type = 'peaking';
    this.chordAntiMud.frequency.setValueAtTime(275, now);
    this.chordAntiMud.Q.setValueAtTime(1.1, now);

    this.chordAirShelf = this.track(ctx.createBiquadFilter());
    this.chordAirShelf.type = 'highshelf';
    this.chordAirShelf.frequency.setValueAtTime(6800, now);

    this.padDuckGain = this.track(ctx.createGain());
    this.padDuckGain.gain.setValueAtTime(1, now);

    this.chordReverbSend = this.track(ctx.createGain());
    this.chordDelaySend = this.track(ctx.createGain());

    this.chordInput.connect(this.chordHpf);
    this.chordHpf.connect(this.chordAntiMud);
    this.chordAntiMud.connect(this.chordAirShelf);
    this.chordAirShelf.connect(this.padDuckGain);

    // Ensemble carries both carved chords & upper drone halo into dry master + lush velvet hall
    this.padDuckGain.connect(this.ensemble.input);
    this.ensemble.output.connect(this.rack.dryMasterInput);
    this.ensemble.output.connect(this.chordReverbSend);
    this.chordReverbSend.connect(this.rack.reverbSendInput);

    // Chord delay send taps directly post-EQ / post-duck so dub chord stabs echo cleanly without BBD smear
    this.padDuckGain.connect(this.chordDelaySend);
    this.chordDelaySend.connect(this.rack.delaySendInput);

    // ── 7. MELODY BUS (Singing Spotlight: HPF 60..220 Hz -> 2.8 kHz presence -> dry + delay + reverb) ──
    this.melodyInput = this.track(ctx.createGain());
    this.melodyInput.gain.setValueAtTime(1, now);

    this.melodyHpf = this.track(ctx.createBiquadFilter());
    this.melodyHpf.type = 'highpass';
    this.melodyHpf.Q.setValueAtTime(FLAT_Q, now);

    this.melodyPresence = this.track(ctx.createBiquadFilter());
    this.melodyPresence.type = 'peaking';
    this.melodyPresence.frequency.setValueAtTime(2800, now);
    this.melodyPresence.Q.setValueAtTime(0.9, now);

    this.melodyDelaySend = this.track(ctx.createGain());
    this.melodyReverbSend = this.track(ctx.createGain());

    this.melodyInput.connect(this.melodyHpf);
    this.melodyHpf.connect(this.melodyPresence);
    this.melodyPresence.connect(this.rack.dryMasterInput);
    this.melodyPresence.connect(this.melodyDelaySend);
    this.melodyDelaySend.connect(this.rack.delaySendInput);
    this.melodyPresence.connect(this.melodyReverbSend);
    this.melodyReverbSend.connect(this.rack.reverbSendInput);

    // ── 8. ATMOSPHERE BUS (clean, duckable dry + gentle room glue; 0% chorus, 0% delay) ──
    this.atmosphereInput = this.track(ctx.createGain());
    this.atmosphereInput.gain.setValueAtTime(1, now);

    this.atmoDuckGain = this.track(ctx.createGain());
    this.atmoDuckGain.gain.setValueAtTime(1, now);

    this.atmoReverbSend = this.track(ctx.createGain());

    this.atmosphereInput.connect(this.atmoDuckGain);
    this.atmoDuckGain.connect(this.rack.dryMasterInput);
    this.atmoDuckGain.connect(this.atmoReverbSend);
    this.atmoReverbSend.connect(this.rack.reverbSendInput);

    // Apply initial mix state immediately at t=now (zero startup zipper)
    this.applyMix(this.state, true);
  }

  private track<T extends AudioNode>(node: T): T {
    this.nodes.push(node);
    return node;
  }

  private forceMono(node: GainNode): void {
    try {
      if ('channelCount' in node) node.channelCount = 1;
      if ('channelCountMode' in node) node.channelCountMode = 'explicit';
      if ('channelInterpretation' in node) node.channelInterpretation = 'speakers';
    } catch {
      // Headless mock AudioNode without writable channel layout properties
    }
  }

  public getStemInput(role: MixStemRole, drumVoice?: MixDrumVoice): GainNode {
    switch (role) {
      case 'bass':
        return this.bassInput;
      case 'drone':
        return this.droneInput;
      case 'chords':
        return this.chordInput;
      case 'melody':
        return this.melodyInput;
      case 'atmosphere':
        return this.atmosphereInput;
      case 'drum':
        if (drumVoice === 'kick') return this.kickInput;
        if (drumVoice === 'hihat') return this.drumHatInput;
        return this.drumBodyInput;
    }
  }

  public getPadDuckGain(): GainNode {
    return this.padDuckGain;
  }

  /**
   * Kick-triggered sidechain dynamics on the audio clock:
   *  - Smooth harmonic pump ducking on padDuckGain (+ drone splits & atmosphere) when pumpDepth > 0 & not bypassed
   *  - Fast, transparent Kick-to-Bass pocket duck on bassDuckGain so kick punch & sub-bass never collide
   */
  public duckKick(time: number, pumpDepth: number, mixClarity: number, pumpBypassed = false): void {
    const t = Number.isFinite(time) ? time : this.ctx.currentTime;
    const safePump = clamp(pumpDepth, 0, 1);
    const safeClarity = clamp(mixClarity, 0, 1);

    if (!pumpBypassed && safePump > 0) {
      const padFloor = Math.max(0.35, 1 - safePump * 0.52);
      const duckTargets = [
        this.padDuckGain,
        this.droneLowDuckGain,
        this.droneHighDuckGain,
        this.atmoDuckGain,
      ];
      for (const bus of duckTargets) {
        const g = bus.gain;
        g.cancelScheduledValues?.(t);
        g.setTargetAtTime(padFloor, t, 0.014);
        g.setTargetAtTime(1, t + 0.068, 0.165);
      }
    }

    // Transparent Kick-to-Bass pocket duck (4ms attack, 48ms fast recovery tau)
    const bassDepth = 0.12 + safeClarity * 0.34;
    const bassFloor = Math.max(0.4, 1 - bassDepth);
    const bassGain = this.bassDuckGain.gain;
    bassGain.cancelScheduledValues?.(t);
    bassGain.setTargetAtTime(bassFloor, t, 0.004);
    bassGain.setTargetAtTime(1, t + 0.022, 0.048);
  }

  public updateMix(state: MixConsoleState): void {
    this.state = {
      ...state,
      mixClarity: clamp(state.mixClarity, 0, 1),
      space: state.space !== undefined ? clamp(state.space, 0, 1) : this.state.space,
      warmth: state.warmth !== undefined ? clamp(state.warmth, 0, 1) : this.state.warmth,
      ensemble: state.ensemble !== undefined ? clamp(state.ensemble, 0, 1) : this.state.ensemble,
    };
    this.applyMix(this.state, false);
  }

  private applyMix(state: MixConsoleState, immediate: boolean): void {
    const now = this.ctx.currentTime;
    const clarity = clamp(state.mixClarity, 0, 1);
    const space = clamp(state.space ?? 0.5, 0, 1);
    const style = state.style;
    const isDubChord = state.chordTimbre === 'dub';

    const setParam = (param: AudioParam, value: number, tau = SMOOTH) => {
      if (immediate) param.setValueAtTime(value, now);
      else param.setTargetAtTime(value, now, tau);
    };

    // ── Stem EQ Carving ──
    const chordHpfHz = 45 + clarity * 120;         // 45 Hz (clarity=0) -> 165 Hz (clarity=1), ~140 Hz default
    const chordAntiMudDb = clarity === 0 ? 0 : -2.8 * clarity; // 275 Hz mud dip (avoid -0)
    const chordAirDb = 1.6 * clarity;              // 6.8 kHz silky top-end
    const melodyHpfHz = 60 + clarity * 160;        // 60 Hz -> 220 Hz
    const melodyPresenceDb = 2.2 * clarity;        // 2.8 kHz vocal spotlight
    const hatAirDb = 1.5 * clarity;                // 8.5 kHz hat air

    setParam(this.chordHpf.frequency, chordHpfHz, 0.11);
    setParam(this.chordAntiMud.gain, chordAntiMudDb, SMOOTH);
    setParam(this.chordAirShelf.gain, chordAirDb, SMOOTH);
    setParam(this.melodyHpf.frequency, melodyHpfHz, 0.11);
    setParam(this.melodyPresence.gain, melodyPresenceDb, SMOOTH);
    setParam(this.hatAirShelf.gain, hatAirDb, SMOOTH);

    this.filterSnapshot = {
      bassHpfHz: 28,
      hatHpfHz: 280,
      hatAirDb,
      droneLowLpfHz: 145,
      droneHighHpfHz: 160,
      chordHpfHz,
      chordAntiMudDb,
      chordAirDb,
      melodyHpfHz,
      melodyPresenceDb,
    };

    // ── Selective Studio Aux Sends (Kick & Bass are NEVER connected to reverb/delay!) ──
    const drumReverb =
      style === 'ambient' ? 0.15 + space * 0.03
      : style === 'techno' ? 0.11 + space * 0.04
      : 0.08 + space * 0.03;

    const drumDelay =
      style === 'techno' ? 0.18 + space * 0.10
      : style === 'ambient' ? 0.10 + space * 0.08
      : 0.03 + space * 0.02;

    const hatReverb =
      style === 'ambient' ? 0.07
      : style === 'techno' ? 0.06
      : 0.05;

    const chordReverb =
      style === 'ambient' ? 0.78 + space * 0.07
      : style === 'techno' ? 0.66 + space * 0.12
      : 0.62 + space * 0.08;

    const chordDelay = isDubChord
      ? 0.74 + space * 0.08
      : style === 'techno' ? 0.32 + space * 0.08
      : style === 'ambient' ? 0.28 + space * 0.08
      : 0.22 + space * 0.06;

    const melodyDelay =
      style === 'techno' ? 0.50 + space * 0.08
      : style === 'ambient' ? 0.44 + space * 0.10
      : 0.38 + space * 0.08;

    const melodyReverb =
      style === 'ambient' ? 0.56 + space * 0.09
      : style === 'techno' ? 0.46 + space * 0.10
      : 0.42 + space * 0.08;

    const atmoReverb =
      style === 'ambient' ? 0.22
      : style === 'techno' ? 0.18
      : 0.14;

    setParam(this.drumReverbSend.gain, drumReverb);
    setParam(this.drumDelaySend.gain, drumDelay);
    setParam(this.hatReverbSend.gain, hatReverb);
    setParam(this.chordReverbSend.gain, chordReverb);
    setParam(this.chordDelaySend.gain, chordDelay);
    setParam(this.melodyDelaySend.gain, melodyDelay);
    setParam(this.melodyReverbSend.gain, melodyReverb);
    setParam(this.atmoReverbSend.gain, atmoReverb);

    if (state.ensemble !== undefined && typeof this.ensemble.setAmount === 'function') {
      this.ensemble.setAmount(clamp(state.ensemble, 0, 1));
    }

    this.sendSnapshot = {
      kick: { reverb: 0, delay: 0 },
      bass: { reverb: 0, delay: 0 },
      drumBody: { reverb: drumReverb, delay: drumDelay },
      drumHat: { reverb: hatReverb, delay: 0 },
      droneLow: { reverb: 0, delay: 0 },
      droneHigh: { reverb: chordReverb, delay: 0 },
      chords: { reverb: chordReverb, delay: chordDelay },
      melody: { reverb: melodyReverb, delay: melodyDelay },
      atmosphere: { reverb: atmoReverb, delay: 0 },
    };
  }

  public getSendGains(): MixConsoleSendSnapshot {
    return {
      kick: { ...this.sendSnapshot.kick },
      bass: { ...this.sendSnapshot.bass },
      drumBody: { ...this.sendSnapshot.drumBody },
      drumHat: { ...this.sendSnapshot.drumHat },
      droneLow: { ...this.sendSnapshot.droneLow },
      droneHigh: { ...this.sendSnapshot.droneHigh },
      chords: { ...this.sendSnapshot.chords },
      melody: { ...this.sendSnapshot.melody },
      atmosphere: { ...this.sendSnapshot.atmosphere },
    };
  }

  public getFilterSnapshot(): MixConsoleFilterSnapshot {
    return { ...this.filterSnapshot };
  }

  public getState(): Readonly<MixConsoleState> {
    return { ...this.state };
  }

  public destroy(): void {
    try { this.ensemble.output.disconnect(this.rack.dryMasterInput); } catch { /* detached */ }
    try { this.ensemble.output.disconnect(this.chordReverbSend); } catch { /* detached */ }
    for (const node of this.nodes) {
      try { node.disconnect(); } catch { /* detached */ }
    }
    this.nodes.length = 0;
  }
}
