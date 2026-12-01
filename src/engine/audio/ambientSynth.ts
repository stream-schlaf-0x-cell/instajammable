import type { AmbientSynthParams } from '../../types';
import { MasterAudio } from './audioContext';
import { getExciterBuffer, getWaveBank, resolveVoiceEngine, type ResolvedVoiceEngine } from './synthVoices';

interface Voice {
  id: string;
  note: number;
  engine: ResolvedVoiceEngine;
  start: number;
  releaseAt: number;
  end: number;
  oscillators: OscillatorNode[];
  customWaveFlags: boolean[];
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  gain: GainNode;
  level: GainNode;
  layerVolume: number;
  pan: StereoPannerNode | null;
  driftUnits: number[];
  osc3IntervalCents: number;
  subOsc: OscillatorNode | null;
  subGain: GainNode | null;
  filters: BiquadFilterNode[];
  lfo: OscillatorNode | null;
  lfoGain: GainNode | null;
  fading?: boolean;
  attackEnd: number;
  attackPeak: number;
  decayTau: number;
  sustain: number;
  releaseStart: number;
  origReleaseEnd: number;
  fadeStart?: number;
  fadeFrom?: number;
  fadeTau?: number;
}

/** Native bounded polyphony with 0-KB procedural multi-synthesis voice archetypes. Oscillator onended owns graph cleanup; no per-note timers. */
export class AmbientSynth {
  private voices = new Map<string, Voice>();
  private counter = 0;
  private static analogCurve: Float32Array | null = null;
  private static getAnalogCurve(): Float32Array {
    if (!this.analogCurve) {
      this.analogCurve = MasterAudio.createWideSoftClipCurve(4097, 4.0, 0.52);
    }
    return this.analogCurve;
  }

  constructor(
    private ctx: AudioContext,
    private outputNode: AudioNode,
    private maxSoundingVoices = 6,
    private maxReleasingVoices = 6,
    private random: { next(): number } = { next: Math.random },
  ) {}

  static midiToFreq(note: number, detuneCents = 0): number {
    return 440 * Math.pow(2, (note - 69 + detuneCents / 100) / 12);
  }

  private static computeOsc3IntervalCents(params: AmbientSynthParams): number {
    const isBass = params.filterCutoff < 980 && params.subLevel >= 0.25 && params.attack < 0.1;
    if (isBass) {
      // Fretless / Funk / Ladder upper harmonic presence when filter is open
      return params.filterCutoff >= 620 && params.filterEnvAmount >= 0.24 ? 1200 : 0;
    }
    // Powerful drone / deep root foundation: pure fifth (+702 cents)
    if (params.subLevel >= 0.22 && params.attack >= 1.2) return 702;
    // Bright crystal bell pluck: octave + 5th harmonic tine overtone (+1902 cents)
    if (params.attack <= 0.08 && params.filterCutoff >= 3300) {
      return 1902;
    }
    // Warm electric piano / felt celesta pluck: pure octave overtone (+1200 cents) without fifth-clash on 7th/9th chords
    if (params.attack <= 0.08 && params.filterCutoff >= 900) {
      return 1200;
    }
    // Ethereal shimmer / glass / air / Solina / strings ensemble: octave halo (+1200 cents)
    if (
      (params.osc1Wave === 'sine' && params.osc3Wave === 'sawtooth') ||
      (params.osc1Wave === 'sawtooth' && params.osc2Wave === 'sawtooth' && params.attack >= 0.6) ||
      (params.filterCutoff >= 2400 && params.attack >= 0.45)
    ) {
      return 1200;
    }
    return 0;
  }

  private computePan(note: number, voiceSpread: number, isBass: boolean): number {
    if (isBass || voiceSpread <= 0.001) return 0;
    const raw = (note % 12) / 6 - 1;
    const scale = voiceSpread < 0.5 || this.maxSoundingVoices <= 5 ? 0.28 : 1.0;
    return Math.max(-1, Math.min(1, raw * voiceSpread * scale));
  }

  private applyWave(osc: OscillatorNode, customWave: PeriodicWave | null, fallback: OscillatorType): boolean {
    if (customWave && typeof osc.setPeriodicWave === 'function') {
      try {
        osc.setPeriodicWave(customWave);
        return true;
      } catch {
        /* fallback to built-in oscillator waveform */
      }
    }
    osc.type = fallback;
    return false;
  }

  getActiveVoiceCount(): { sounding: number; releasing: number } {
    let sounding = 0;
    let releasing = 0;
    const time = this.ctx.currentTime;
    for (const voice of this.voices.values()) {
      if (time < voice.start) continue;
      if (time >= voice.end) {
        this.kill(voice.id);
        continue;
      }
      if (voice.fading) continue;
      if (time >= voice.releaseAt) releasing++;
      else sounding++;
    }
    return { sounding, releasing };
  }

  setVoiceBudget(sounding: number, releasing: number): void {
    this.maxSoundingVoices = Math.max(1, Math.round(sounding));
    this.maxReleasingVoices = Math.max(0, Math.round(releasing));
    const now = this.ctx.currentTime;
    const active = [...this.voices.values()].filter(v => v.releaseAt > now).sort((a, b) => a.start - b.start);
    while (active.length > this.maxSoundingVoices) this.release(active.shift()!, now, 0.04);
    const tails = [...this.voices.values()].filter(v => v.releaseAt <= now && !v.fading).sort((a, b) => a.start - b.start);
    while (tails.length > this.maxReleasingVoices) this.fade(tails.shift()!);
  }

  triggerNote(time: number, note: number, velocity: number, duration: number, params: AmbientSynthParams, layerVolume = 1): string {
    time = Math.max(this.ctx.currentTime, time);
    duration = Math.max(0.04, duration);
    if (params.volume <= 0 || layerVolume <= 0 || velocity <= 0) return `silent-${++this.counter}`;

    const engine = resolveVoiceEngine(params);
    const isBass = engine === 'pureSubMono' || (params.filterCutoff < 980 && params.subLevel >= 0.25 && params.attack < 0.1);
    const isPluck = engine === 'pluckedMallet';
    const freq = AmbientSynth.midiToFreq(note);

    const sounding = [...this.voices.values()].filter(v => v.releaseAt > time && !v.fading).sort((a, b) => a.start - b.start);
    let glideFromFreq: number | null = null;
    if (engine === 'pureSubMono' && this.maxSoundingVoices <= 3 && sounding.length > 0) {
      // True Mono-Legato Glide & ~28 ms seamless overlap crossfade so bass never pops or leaves breaks
      const prevVoice = sounding[sounding.length - 1];
      if (prevVoice.note !== note && Math.abs(prevVoice.note - note) <= 12) {
        glideFromFreq = AmbientSynth.midiToFreq(prevVoice.note);
        for (const osc of prevVoice.oscillators) {
          try { osc.frequency.setTargetAtTime(freq, time, 0.012); } catch { /* ended */ }
        }
        if (prevVoice.subOsc) {
          try { prevVoice.subOsc.frequency.setTargetAtTime(freq * 0.5, time, 0.012); } catch { /* ended */ }
        }
      }
      for (const activeVoice of sounding) {
        this.release(activeVoice, time, 0.028);
      }
    } else if (sounding.length >= this.maxSoundingVoices) {
      this.release(sounding[0], time, 0.045);
    }

    const releasing = [...this.voices.values()].filter(v => v.releaseAt <= time && !v.fading).sort((a, b) => a.start - b.start);
    while (releasing.length > this.maxReleasingVoices) this.fade(releasing.shift()!);

    const id = `voice-${++this.counter}`;
    const nodes: AudioNode[] = [];
    const filter1 = this.ctx.createBiquadFilter();
    const filter2 = this.ctx.createBiquadFilter();
    nodes.push(filter1, filter2);

    const velNorm = Math.max(0, Math.min(127, velocity)) / 127;
    const velFilterScale = 0.74 + 0.26 * velNorm;
    const keyTrack = Math.pow(2, Math.max(-0.32, Math.min(0.32, (note - 60) / 54)));
    const baseCutoff = Math.max(20, Math.min(18000, params.filterCutoff * velFilterScale * keyTrack));
    const requestedAttack = Math.max(0.006, params.attack);
    const attack = Math.min(duration, requestedAttack);
    const attackFraction = Math.min(1, duration / requestedAttack);
    const userRes = Math.max(0.5, Math.min(15, params.filterResonance));

    const filter2Ratio = isBass ? 1.05 : isPluck ? 0.92 : 0.78;
    const envScale1 = isBass ? 1.25 : isPluck ? 1.35 : 0.75;
    const envScale2 = isBass ? 1.15 : isPluck ? 1.15 : 0.65;
    const filterDecay = isPluck ? Math.max(0.08, Math.min(0.45, params.decay * 0.65)) : Math.max(0.18, params.decay);

    filter1.type = 'lowpass';
    filter1.frequency.setValueAtTime(baseCutoff, time);
    filter1.Q.setValueAtTime(
      isBass ? Math.min(2.2, userRes * 0.58) : isPluck ? Math.min(2.2, userRes * 0.68) : Math.min(1.25, userRes * 0.45),
      time,
    );
    filter1.frequency.linearRampToValueAtTime(Math.min(18000, baseCutoff * (1 + params.filterEnvAmount * envScale1 * attackFraction)), time + attack);
    filter1.frequency.setTargetAtTime(baseCutoff, time + attack, filterDecay);

    filter2.type = 'lowpass';
    filter2.frequency.setValueAtTime(baseCutoff * filter2Ratio, time);
    filter2.Q.setValueAtTime(0.48, time); // Critically damped 2nd stage: warm 24dB/oct analog roll-off without nasal reed formants
    filter2.frequency.linearRampToValueAtTime(Math.min(18000, baseCutoff * filter2Ratio * (1 + params.filterEnvAmount * envScale2 * attackFraction)), time + attack);
    filter2.frequency.setTargetAtTime(baseCutoff * filter2Ratio, time + attack, filterDecay);

    if (this.ctx.createWaveShaper && isBass) {
      const shaperPre = this.ctx.createGain();
      shaperPre.gain.setValueAtTime(0.25, time);
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = AmbientSynth.getAnalogCurve() as Float32Array<ArrayBuffer>;
      if ('oversample' in shaper) shaper.oversample = 'none';
      nodes.push(shaperPre, shaper);
      filter1.connect(shaperPre);
      shaperPre.connect(shaper);
      shaper.connect(filter2);
    } else {
      filter1.connect(filter2);
    }

    const gain = this.ctx.createGain();
    nodes.push(gain);

    if (engine === 'bowedFormant') {
      // Parallel Formant Body Resonance: gentle 460 Hz wood-body + 1280 Hz vocal/bow air, low Q, unity passband
      const formantWood = this.ctx.createBiquadFilter();
      formantWood.type = 'peaking';
      formantWood.frequency.setValueAtTime(460, time);
      formantWood.Q.setValueAtTime(1.0, time);
      formantWood.gain.setValueAtTime(3.6, time);

      const formantAir = this.ctx.createBiquadFilter();
      formantAir.type = 'peaking';
      formantAir.frequency.setValueAtTime(1280, time);
      formantAir.Q.setValueAtTime(1.1, time);
      formantAir.gain.setValueAtTime(3.0, time);

      const formantMix = this.ctx.createGain();
      formantMix.gain.setValueAtTime(0.5, time);

      nodes.push(formantWood, formantAir, formantMix);
      filter2.connect(formantWood);
      filter2.connect(formantAir);
      formantWood.connect(formantMix);
      formantAir.connect(formantMix);
      formantMix.connect(gain);
    } else {
      filter2.connect(gain);
    }

    // Balanced studio loudness normalization across Bass, Melody, Drone, and Chords
    const normDiv = isBass ? 2.15 : Math.sqrt(Math.min(6, Math.max(2.2, this.maxSoundingVoices)));
    const peak = Math.max(0.0001, (velNorm * 0.82) / normDiv);
    const attackPeak = Math.max(0.0001, peak * attackFraction);
    const sustain = Math.max(0.0001, duration < requestedAttack ? attackPeak : peak * params.sustain);
    const release = Math.max(0.08, Math.min(12, params.release));
    const end = time + duration + release;
    const decayTau = Math.max(0.08, Math.min(duration * 0.45, params.decay));
    const decayElapsed = Math.max(0, duration - attack);
    // Compute the exact instantaneous envelope value at note-off so transition to release never step-clicks.
    const releaseStart = Math.max(0.0001, sustain + (attackPeak - sustain) * Math.exp(-decayElapsed / decayTau));
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(attackPeak, time + attack);
    if (decayElapsed > 0.0005) {
      gain.gain.setTargetAtTime(sustain, time + attack, decayTau);
    }
    gain.gain.setValueAtTime(releaseStart, time + duration);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    const level = this.ctx.createGain();
    nodes.push(level);
    level.gain.setValueAtTime(Math.max(0, params.volume * layerVolume), time);
    gain.connect(level);

    const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (pan) {
      nodes.push(pan);
      pan.pan.setValueAtTime(this.computePan(note, params.voiceSpread, isBass), time);
      level.connect(pan);
      pan.connect(this.outputNode);
    } else {
      level.connect(this.outputNode);
    }

    const waveBank = getWaveBank(this.ctx);
    const exciterBuf = engine === 'feltKeys' || engine === 'pluckedMallet' ? getExciterBuffer(this.ctx) : null;
    const oscillators: OscillatorNode[] = [];
    const customWaveFlags: boolean[] = [];
    const sources: AudioScheduledSourceNode[] = [];
    const driftUnits: number[] = [];
    const osc3IntervalCents = AmbientSynth.computeOsc3IntervalCents(params);
    const isPluckOvertone = !isBass && params.attack <= 0.08 && (osc3IntervalCents === 1902 || osc3IntervalCents === 1200);
    const isDualSawPad = !isBass && params.osc1Wave === 'sawtooth' && params.osc2Wave === 'sawtooth';
    const isSolinaPad = engine === 'analogEnsemble' && isDualSawPad && params.attack >= 0.8;

    let oscWeights: [number, number, number];
    switch (engine) {
      case 'pureSubMono':
        oscWeights = [0.56, 0.24, 0.14];
        break;
      case 'feltKeys':
        oscWeights = [0.54, 0.28, 0.10];
        break;
      case 'fmTine':
        oscWeights = [0.52, 0.26, 0.11];
        break;
      case 'bowedFormant':
        oscWeights = [0.42, 0.22, osc3IntervalCents === 1200 ? 0.18 : 0.20];
        break;
      case 'pluckedMallet':
        oscWeights = [0.52, 0.28, 0.12];
        break;
      case 'analogEnsemble':
      default:
        oscWeights = isDualSawPad
          ? [0.42, 0.20, osc3IntervalCents === 1200 ? 0.16 : 0.20]
          : [0.48, 0.27, isPluckOvertone ? (osc3IntervalCents === 1902 ? 0.13 : 0.10) : osc3IntervalCents === 1200 ? 0.16 : osc3IntervalCents === 702 ? 0.24 : 0.18];
        break;
    }

    const effectiveSpread = isBass ? Math.min(1.8, params.detuneSpread * 0.14) : Math.min(3.4, params.detuneSpread * 0.17);
    const effectiveDrift = params.driftAmount * 1.1;
    const glideDur = Math.min(0.024, duration * 0.45);
    const rawWaves: [OscillatorType, OscillatorType, OscillatorType] = [params.osc1Wave, params.osc2Wave, params.osc3Wave];

    rawWaves.forEach((wave, index) => {
      const osc = this.ctx.createOscillator();
      let customWave: PeriodicWave | null = null;
      let fallbackWave: OscillatorType = wave;

      if (engine === 'pureSubMono') {
        if (index === 0) customWave = waveBank?.velvetSub ?? null;
        else if (wave === 'sawtooth') customWave = waveBank?.warmAnalogSaw ?? null;
      } else if (engine === 'feltKeys') {
        if (index === 0) customWave = waveBank?.feltString ?? null;
        else if (index === 1) fallbackWave = 'sine';
        else customWave = waveBank?.feltString ?? null;
      } else if (engine === 'fmTine') {
        if (index === 0) customWave = waveBank?.rhodesBody ?? null;
        else if (index === 1) fallbackWave = 'sine';
        else if (wave === 'sawtooth') customWave = waveBank?.warmAnalogSaw ?? null;
      } else if (engine === 'bowedFormant') {
        if (index < 2) customWave = waveBank?.solinaString ?? null;
        else if (wave === 'sawtooth') customWave = waveBank?.warmAnalogSaw ?? null;
      } else if (engine === 'pluckedMallet') {
        if (index === 0 && wave === 'triangle') customWave = waveBank?.feltString ?? null;
        else if (wave === 'sawtooth') customWave = waveBank?.warmAnalogSaw ?? null;
      } else if (wave === 'sawtooth') {
        customWave = (isSolinaPad && index < 2 ? waveBank?.solinaString : waveBank?.warmAnalogSaw) ?? null;
      }

      const usedCustom = this.applyWave(osc, customWave, fallbackWave);
      customWaveFlags.push(usedCustom);

      const oscGain = this.ctx.createGain();
      nodes.push(oscGain);
      oscGain.gain.setValueAtTime(oscWeights[index], time);
      if (index === 2 && (isPluckOvertone || engine === 'feltKeys' || engine === 'fmTine' || engine === 'pluckedMallet')) {
        const overtoneTau = engine === 'pluckedMallet' ? 0.08 : engine === 'feltKeys' ? 0.14 : 0.11;
        oscGain.gain.setTargetAtTime(0.012, time + 0.01, overtoneTau);
      }

      const driftUnit = this.random.next() * 2 - 1;
      driftUnits.push(driftUnit);
      const intervalCents = index === 2 ? osc3IntervalCents : 0;
      const detuneCents =
        intervalCents +
        (index === 1 ? -1 : index === 2 ? 0.82 : -0.12) * effectiveSpread +
        driftUnit * effectiveDrift;

      if (glideFromFreq !== null) {
        osc.frequency.setValueAtTime(glideFromFreq, time);
        osc.frequency.exponentialRampToValueAtTime(freq, time + glideDur);
      } else {
        osc.frequency.setValueAtTime(freq, time);
      }
      osc.detune.setValueAtTime(detuneCents, time);
      osc.connect(oscGain);
      oscGain.connect(filter1);
      osc.start(time);
      osc.stop(end + 0.03);
      oscillators.push(osc);
      sources.push(osc);
    });

    // Archetype-specific 2-op FM modulators & tactile 0-KB velvet exciter transients
    if (engine === 'feltKeys') {
      // Subtle warm 2-op FM (ratio 2.0, low index decaying over ~90 ms)
      const fmMod = this.ctx.createOscillator();
      const fmGain = this.ctx.createGain();
      nodes.push(fmGain);
      fmMod.type = 'sine';
      fmMod.frequency.setValueAtTime(Math.min(18000, freq * 2.0), time);
      const fmDepth = Math.min(2400, freq * (0.12 + velNorm * 0.22));
      fmGain.gain.setValueAtTime(Math.max(0.001, fmDepth), time);
      fmGain.gain.setTargetAtTime(0.0001, time + 0.004, 0.03);
      fmMod.connect(fmGain);
      fmGain.connect(oscillators[0].frequency);
      fmMod.start(time);
      fmMod.stop(Math.min(end + 0.03, time + 0.28));
      sources.push(fmMod);

      // Tactile 14 ms felt-hammer wooden thump transient (360..600 Hz bandpass)
      if (exciterBuf && typeof this.ctx.createBufferSource === 'function') {
        const hammerSrc = this.ctx.createBufferSource();
        hammerSrc.buffer = exciterBuf;
        const hammerBp = this.ctx.createBiquadFilter();
        hammerBp.type = 'bandpass';
        hammerBp.frequency.setValueAtTime(360 + velNorm * 240, time);
        hammerBp.Q.setValueAtTime(1.4, time);
        const hammerGain = this.ctx.createGain();
        hammerGain.gain.setValueAtTime(0.0001, time);
        hammerGain.gain.linearRampToValueAtTime(0.32 + velNorm * 0.32, time + 0.0025);
        hammerGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.016);
        nodes.push(hammerBp, hammerGain);
        hammerSrc.connect(hammerBp);
        hammerBp.connect(hammerGain);
        hammerGain.connect(filter1);
        const maxOffset = Math.max(0, (exciterBuf.duration || 0.5) - 0.03);
        hammerSrc.start(time, this.random.next() * maxOffset);
        hammerSrc.stop(time + 0.024);
        sources.push(hammerSrc);
      }
    } else if (engine === 'fmTine') {
      // Velocity-sensitive 2-op FM tine bark (Rhodes ratio 2.0 / crystalline Bell & Kalimba ratio 7.0)
      const isBell = params.filterCutoff >= 3000;
      const fmRatio = isBell ? 7.0 : 2.0;
      const fmDecay = isBell ? 0.12 + velNorm * 0.10 : 0.06 + velNorm * 0.12;
      const fmDepth = Math.min(freq * (0.35 + velNorm * 1.15), isBell ? 5200 : 3200);
      const fmMod = this.ctx.createOscillator();
      const fmGain = this.ctx.createGain();
      nodes.push(fmGain);
      fmMod.type = 'sine';
      fmMod.frequency.setValueAtTime(Math.min(18000, freq * fmRatio), time);
      fmGain.gain.setValueAtTime(Math.max(0.001, fmDepth), time);
      fmGain.gain.exponentialRampToValueAtTime(Math.max(0.001, fmDepth * 0.015), time + fmDecay);
      fmGain.gain.setTargetAtTime(0.0001, time + fmDecay, 0.04);
      fmMod.connect(fmGain);
      fmGain.connect(oscillators[0].frequency);
      fmMod.start(time);
      fmMod.stop(Math.min(end + 0.03, time + fmDecay + 0.25));
      sources.push(fmMod);
    } else if (engine === 'pluckedMallet') {
      // Crisp 10 ms damped mallet/pick bandpass exciter tracking note pitch
      if (exciterBuf && typeof this.ctx.createBufferSource === 'function') {
        const pluckSrc = this.ctx.createBufferSource();
        pluckSrc.buffer = exciterBuf;
        const pluckBp = this.ctx.createBiquadFilter();
        pluckBp.type = 'bandpass';
        pluckBp.frequency.setValueAtTime(Math.max(450, Math.min(4800, freq * 2.6 + velNorm * 600)), time);
        pluckBp.Q.setValueAtTime(1.8, time);
        const pluckGain = this.ctx.createGain();
        pluckGain.gain.setValueAtTime(0.0001, time);
        pluckGain.gain.linearRampToValueAtTime(0.28 + velNorm * 0.32, time + 0.0018);
        pluckGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.011);
        nodes.push(pluckBp, pluckGain);
        pluckSrc.connect(pluckBp);
        pluckBp.connect(pluckGain);
        pluckGain.connect(filter1);
        const maxOffset = Math.max(0, (exciterBuf.duration || 0.5) - 0.025);
        pluckSrc.start(time, this.random.next() * maxOffset);
        pluckSrc.stop(time + 0.018);
        sources.push(pluckSrc);
      }
    }

    let subOsc: OscillatorNode | null = null;
    let subGain: GainNode | null = null;
    if (params.subLevel > 0.01) {
      subOsc = this.ctx.createOscillator();
      subGain = this.ctx.createGain();
      nodes.push(subGain);
      subOsc.type = 'sine';
      if (glideFromFreq !== null) {
        subOsc.frequency.setValueAtTime(glideFromFreq * 0.5, time);
        subOsc.frequency.exponentialRampToValueAtTime(freq * 0.5, time + glideDur);
      } else {
        subOsc.frequency.setValueAtTime(freq * 0.5, time);
      }
      subGain.gain.setValueAtTime(params.subLevel * 0.52, time);
      subOsc.connect(subGain);
      subGain.connect(filter1);
      subOsc.start(time);
      subOsc.stop(end + 0.03);
      sources.push(subOsc);
    }

    let lfo: OscillatorNode | null = null;
    let lfoGain: GainNode | null = null;
    if (params.lfoDepth > 0.001 && params.lfoRate > 0) {
      lfo = this.ctx.createOscillator();
      lfoGain = this.ctx.createGain();
      nodes.push(lfoGain);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(params.lfoRate, time);
      lfoGain.gain.setValueAtTime(baseCutoff * Math.max(0, Math.min(0.45, params.lfoDepth * 0.65)), time);
      lfo.connect(lfoGain);
      lfoGain.connect(filter1.frequency);
      lfo.start(time);
      lfo.stop(end + 0.03);
      sources.push(lfo);
    }

    const voice: Voice = {
      id,
      note,
      engine,
      start: time,
      releaseAt: time + duration,
      end,
      oscillators,
      customWaveFlags,
      sources,
      nodes,
      gain,
      level,
      layerVolume,
      pan,
      driftUnits,
      osc3IntervalCents,
      subOsc,
      subGain,
      filters: [filter1, filter2],
      lfo,
      lfoGain,
      attackEnd: time + attack,
      attackPeak,
      decayTau,
      sustain,
      releaseStart,
      origReleaseEnd: end,
    };
    this.voices.set(id, voice);
    oscillators[0].onended = () => this.kill(id);
    return id;
  }

  updateParams(params: AmbientSynthParams, layerVolume?: number): void {
    const now = this.ctx.currentTime;
    const engine = resolveVoiceEngine(params);
    const isBass = engine === 'pureSubMono' || (params.filterCutoff < 980 && params.subLevel >= 0.25 && params.attack < 0.1);
    const isPluck = engine === 'pluckedMallet';
    const filter2Ratio = isBass ? 1.05 : isPluck ? 0.92 : 0.78;
    const effectiveSpread = isBass ? Math.min(1.8, params.detuneSpread * 0.14) : Math.min(3.4, params.detuneSpread * 0.17);
    const effectiveDrift = params.driftAmount * 1.1;

    for (const v of this.voices.values()) {
      if (now >= v.end) continue;
      const paramTime = Math.max(now, v.start);
      const filterTime = Math.max(now, v.attackEnd);
      if (layerVolume !== undefined) v.layerVolume = layerVolume;
      v.level.gain.setTargetAtTime(Math.max(0, params.volume * v.layerVolume), paramTime, 0.09);

      const userRes = Math.max(0.5, Math.min(15, params.filterResonance));
      const keyTrack = Math.pow(2, Math.max(-0.32, Math.min(0.32, (v.note - 60) / 54)));
      const targetCutoff = Math.max(20, Math.min(18000, params.filterCutoff * keyTrack));
      v.filters[0]?.frequency.setTargetAtTime(targetCutoff, filterTime, 0.7);
      v.filters[0]?.Q.setTargetAtTime(
        isBass ? Math.min(2.2, userRes * 0.58) : isPluck ? Math.min(2.2, userRes * 0.68) : Math.min(1.25, userRes * 0.45),
        paramTime,
        0.15,
      );
      v.filters[1]?.frequency.setTargetAtTime(Math.min(18000, targetCutoff * filter2Ratio), filterTime, 0.7);
      v.filters[1]?.Q.setTargetAtTime(0.48, paramTime, 0.15);
      v.pan?.pan.setTargetAtTime(this.computePan(v.note, params.voiceSpread, isBass), paramTime, 0.2);

      [params.osc1Wave, params.osc2Wave, params.osc3Wave].forEach((wave, i) => {
        const osc = v.oscillators[i];
        if (!osc) return;
        // Guard custom PeriodicWave oscillators safely and never reassign mid-note (prevents wavetable rebuild clicks)
        if (now < v.start && !v.customWaveFlags[i] && osc.type !== wave) {
          osc.type = wave;
        }
        const intervalCents = i === 2 ? v.osc3IntervalCents : 0;
        osc.detune.setTargetAtTime(
          intervalCents + (i === 1 ? -1 : i === 2 ? 0.82 : -0.12) * effectiveSpread + v.driftUnits[i] * effectiveDrift,
          paramTime,
          0.2,
        );
      });

      if (!v.subGain && params.subLevel > 0.01 && paramTime < v.releaseAt) {
        const sub = this.ctx.createOscillator();
        v.subOsc = sub;
        v.subGain = this.ctx.createGain();
        v.nodes.push(v.subGain);
        sub.type = 'sine';
        sub.frequency.setValueAtTime(AmbientSynth.midiToFreq(v.note) * 0.5, paramTime);
        v.subGain.gain.setValueAtTime(0, paramTime);
        sub.connect(v.subGain);
        v.subGain.connect(v.filters[0]);
        sub.start(paramTime);
        sub.stop(v.end + 0.03);
        v.sources.push(sub);
      }
      v.subGain?.gain.setTargetAtTime(Math.max(0, params.subLevel) * 0.44, paramTime, 0.1);

      if (!v.lfo && params.lfoDepth > 0.001 && params.lfoRate > 0 && paramTime < v.releaseAt) {
        v.lfo = this.ctx.createOscillator();
        v.lfoGain = this.ctx.createGain();
        v.nodes.push(v.lfoGain);
        v.lfo.type = 'sine';
        v.lfoGain.gain.setValueAtTime(0, paramTime);
        v.lfo.connect(v.lfoGain);
        v.lfoGain.connect(v.filters[0].frequency);
        v.lfoGain.connect(v.filters[1].frequency);
        v.lfo.start(paramTime);
        v.lfo.stop(v.end + 0.03);
        v.sources.push(v.lfo);
      }
      v.lfo?.frequency.setTargetAtTime(Math.max(0.001, Math.min(12, params.lfoRate)), paramTime, 1);
      v.lfoGain?.gain.setTargetAtTime(
        params.lfoRate <= 0 ? 0 : targetCutoff * Math.max(0, Math.min(0.45, params.lfoDepth * 0.65)),
        paramTime,
        0.7,
      );
    }
  }

  private envelopeAt(v: Voice, t: number): number {
    if (t <= v.start) return 0.0001;
    if (v.fadeStart !== undefined && v.fadeFrom !== undefined && v.fadeTau !== undefined && t >= v.fadeStart) {
      return Math.max(0.0001, 0.0001 + (v.fadeFrom - 0.0001) * Math.exp(-(t - v.fadeStart) / Math.max(0.001, v.fadeTau)));
    }
    if (t < v.attackEnd) {
      const frac = (t - v.start) / Math.max(0.0001, v.attackEnd - v.start);
      return Math.max(0.0001, 0.0001 + (v.attackPeak - 0.0001) * Math.max(0, Math.min(1, frac)));
    }
    if (t < v.releaseAt) {
      const dt = Math.max(0, t - v.attackEnd);
      return Math.max(0.0001, v.sustain + (v.attackPeak - v.sustain) * Math.exp(-dt / Math.max(0.001, v.decayTau)));
    }
    if (t < v.origReleaseEnd) {
      const relDur = Math.max(0.001, v.origReleaseEnd - v.releaseAt);
      const frac = Math.max(0, Math.min(1, (t - v.releaseAt) / relDur));
      return Math.max(0.0001, v.releaseStart * Math.pow(0.0001 / Math.max(0.0001, v.releaseStart), frac));
    }
    return 0.0001;
  }

  /** Cancels pending gain events without ramp-deletion step clicks, then decays smoothly to zero before stopping sources. */
  private scheduleFade(voice: Voice, time: number, tau: number, stopTime: number): void {
    const amp = this.envelopeAt(voice, time);
    const safeTau = Math.max(0.003, tau);
    voice.fadeStart = time;
    voice.fadeFrom = amp;
    voice.fadeTau = safeTau;
    const rampStart = Math.max(time + 0.002, stopTime - 0.014);
    const rampEnd = Math.max(rampStart + 0.002, stopTime - 0.002);
    const tailAmp = Math.max(0.0001, 0.0001 + (amp - 0.0001) * Math.exp(-(rampStart - time) / safeTau));
    try {
      voice.gain.gain.cancelScheduledValues(time);
      voice.gain.gain.setValueAtTime(amp, time);
      voice.gain.gain.setTargetAtTime(0.0001, time, safeTau);
      voice.gain.gain.setValueAtTime(tailAmp, rampStart);
      voice.gain.gain.linearRampToValueAtTime(0, rampEnd);
    } catch {
      /* already ended */
    }
    for (const source of voice.sources) {
      try {
        source.stop(stopTime);
      } catch {
        /* already ended */
      }
    }
  }

  private release(voice: Voice, time: number, duration: number): void {
    this.scheduleFade(voice, time, duration / 5, time + duration + 0.03);
    voice.releaseAt = time;
    voice.end = time + duration;
  }

  /**
   * Crossfade support for Evolve: every voice that is already sounding (or scheduled to start before `at`) fades out starting
   * at `at`, so a rearranged phrase can enter at the same moment without a cut. Voices created afterwards are untouched.
   */
  fadeOutAll(at: number, seconds = 0.28): void {
    const time = Math.max(this.ctx.currentTime, at);
    for (const voice of this.voices.values()) {
      if (voice.fading || voice.start > time) continue;
      this.scheduleFade(voice, time, seconds / 4, time + seconds + 0.05);
      voice.fading = true;
      voice.releaseAt = Math.min(voice.releaseAt, time);
      voice.end = Math.min(voice.end, time + seconds + 0.05);
    }
  }

  /** Short fade-out for voices that must go early. Cutting a long release tail instantly is audible as a click. */
  private fade(voice: Voice, seconds = 0.06): void {
    if (voice.fading) return;
    const now = this.ctx.currentTime;
    this.scheduleFade(voice, now, seconds / 4, now + seconds + 0.02);
    voice.fading = true;
    voice.end = Math.min(voice.end, now + seconds);
  }

  private kill(id: string): void {
    const v = this.voices.get(id);
    if (!v) return;
    this.voices.delete(id);
    try {
      v.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      v.gain.gain.setValueAtTime(0, this.ctx.currentTime);
    } catch {
      /* graph ended */
    }
    for (const source of v.sources) {
      source.onended = null;
      try {
        source.stop(this.ctx.currentTime);
      } catch {
        /* stopped */
      }
      try {
        source.disconnect();
      } catch {
        /* disconnected */
      }
    }
    for (const node of v.nodes) {
      try {
        node.disconnect();
      } catch {
        /* disconnected */
      }
    }
  }

  stopAllVoices(fade = false): void {
    for (const [id, voice] of [...this.voices.entries()]) {
      if (fade) this.fade(voice);
      else this.kill(id);
    }
  }
}
