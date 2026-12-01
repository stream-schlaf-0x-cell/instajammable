import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { EffectsRack, generateVelvetHallPCM } from '../engine/audio/effects';
import { StereoEnsemble } from '../engine/audio/ensemble';
import { MixConsole } from '../engine/audio/mixConsole';
import { getExciterBuffer, getWaveBank, resolveVoiceEngine } from '../engine/audio/synthVoices';
import { AmbientSynth } from '../engine/audio/ambientSynth';
import { DrumSynth } from '../engine/audio/drumSynth';
import {
  holdBarsFor,
  JamComposer,
  MusicalConductor,
  SCALE_INTERVALS,
  voiceLead,
} from '../engine/jam/music';
import {
  ambientPatch,
  drumPatch,
  generatePreview,
  JamEngine,
  ROLE_GAIN,
  validateSession,
} from '../engine/jam/JamEngine';
import { sanitizeAudioPatch, sanitizePinnedParams } from '../engine/jam/sound';
import { INSTRUMENT_PRESETS } from '../engine/jam/instrumentPresets';
import { createSession, SCENES } from '../engine/jam/scenes';
import { PRNG } from '../engine/prng';
import { SYNTH_VOICE_ENGINES, type AmbientSynthParams } from '../types';
import { DRUM_MODELS, type MelodyStyle, type Timbre } from '../types/jam';

// ── Deterministic Web Audio Mock Helpers ──────────────────────────────────────

interface ParamEvent {
  owner: string;
  param: string;
  op: 'set' | 'target' | 'linear' | 'exp' | 'cancel';
  args: number[];
}

interface MockAudioNode {
  id: string;
  kind: string;
  type: string;
  connections: MockAudioNode[];
  disconnected: boolean;
  channelCount: number;
  channelCountMode: ChannelCountMode;
  channelInterpretation: ChannelInterpretation;
  gain: MockAudioParam;
  frequency: MockAudioParam;
  Q: MockAudioParam;
  detune: MockAudioParam;
  delayTime: MockAudioParam;
  pan: MockAudioParam;
  started: boolean;
  startTime?: number;
  stopped: boolean;
  stopTime?: number;
  onended: null | (() => void);
  periodicWave?: unknown;
  buffer?: unknown;
  normalize?: boolean;
  normalizeSetBeforeBuffer?: boolean;
  curve?: Float32Array | null;
  oversample?: OverSampleType;
  max?: number;
  connect(dest: unknown): unknown;
  disconnect(dest?: unknown): void;
  start(when?: number, offset?: number): void;
  stop(when?: number): void;
  setPeriodicWave?: (wave: unknown) => void;
}

interface MockAudioParam {
  value: number;
  events: ParamEvent[];
  setValueAtTime(v: number, t: number): void;
  setTargetAtTime(v: number, t: number, tau: number): void;
  linearRampToValueAtTime(v: number, t: number): void;
  exponentialRampToValueAtTime(v: number, t: number): void;
  cancelScheduledValues(t: number): void;
}

interface MockAudioContextOptions {
  sampleRate?: number;
  currentTime?: number;
  withConvolver?: boolean;
  withPeriodicWave?: boolean;
  withBuffers?: boolean;
  withPanner?: boolean;
  withWaveShaper?: boolean;
  withOscillator?: boolean;
}

function createMockAudioContext(opts: MockAudioContextOptions = {}) {
  const {
    sampleRate = 44100,
    currentTime = 0.5,
    withConvolver = true,
    withPeriodicWave = true,
    withBuffers = true,
    withPanner = true,
    withWaveShaper = true,
    withOscillator = true,
  } = opts;

  const nodes: MockAudioNode[] = [];
  const allParamEvents: ParamEvent[] = [];
  const createdBuffers: Array<{ numberOfChannels: number; length: number; sampleRate: number; duration: number; channels: Float32Array[] }> = [];
  let seq = 0;

  const makeParam = (owner: string, param: string): MockAudioParam => {
    const events: ParamEvent[] = [];
    const record = (op: ParamEvent['op'], args: number[]) => {
      for (const a of args) {
        assert.ok(Number.isFinite(a), `Non-finite AudioParam argument on ${owner}.${param}.${op}: ${args.join(', ')}`);
      }
      if (op === 'target') assert.ok(args[2] > 0, `Non-positive timeConstant on ${owner}.${param}`);
      if (op === 'exp') assert.ok(args[0] > 0, `Non-positive exponential target on ${owner}.${param}`);
      const ev: ParamEvent = { owner, param, op, args };
      events.push(ev);
      allParamEvents.push(ev);
    };
    return {
      value: 1,
      events,
      setValueAtTime(v, t) { this.value = v; record('set', [v, t]); },
      setTargetAtTime(v, t, tau) { this.value = v; record('target', [v, t, tau]); },
      linearRampToValueAtTime(v, t) { this.value = v; record('linear', [v, t]); },
      exponentialRampToValueAtTime(v, t) { this.value = v; record('exp', [v, t]); },
      cancelScheduledValues(t) { record('cancel', [t]); },
    };
  };

  const makeNode = (kind: string, extra: Record<string, unknown> = {}): MockAudioNode => {
    const id = `${kind}#${++seq}`;
    const node: MockAudioNode = {
      id,
      kind,
      type: '',
      connections: [],
      disconnected: false,
      channelCount: 2,
      channelCountMode: 'max',
      channelInterpretation: 'speakers',
      gain: makeParam(id, 'gain'),
      frequency: makeParam(id, 'frequency'),
      Q: makeParam(id, 'Q'),
      detune: makeParam(id, 'detune'),
      delayTime: makeParam(id, 'delayTime'),
      pan: makeParam(id, 'pan'),
      started: false,
      stopped: false,
      onended: null,
      connect(dest: unknown) {
        node.connections.push(dest as MockAudioNode);
        return dest;
      },
      disconnect(dest?: unknown) {
        if (dest) {
          node.connections = node.connections.filter(c => c !== dest);
        } else {
          node.connections = [];
          node.disconnected = true;
        }
      },
      start(when?: number) {
        node.started = true;
        node.startTime = when;
      },
      stop(when?: number) {
        node.stopped = true;
        node.stopTime = when;
      },
      ...(withPeriodicWave ? { setPeriodicWave(wave: unknown) { node.periodicWave = wave; } } : {}),
      ...extra,
    };
    nodes.push(node);
    return node;
  };

  const ctx: Record<string, unknown> = {
    currentTime,
    sampleRate,
    state: 'running',
    destination: makeNode('destination'),
    nodes,
    allParamEvents,
    createdBuffers,
    createGain: () => makeNode('gain'),
    createBiquadFilter: () => makeNode('biquad'),
    createDelay: (max = 1) => makeNode('delay', { max }),
    resume: async () => {},
  };

  if (withOscillator) {
    ctx.createOscillator = () => makeNode('osc');
  }
  if (withPanner) {
    ctx.createStereoPanner = () => makeNode('panner');
  }
  if (withWaveShaper) {
    ctx.createWaveShaper = () => makeNode('shaper', { curve: null, oversample: 'none' });
  }
  if (withPeriodicWave) {
    ctx.createPeriodicWave = (real: Float32Array, imag: Float32Array) => ({
      real: new Float32Array(real),
      imag: new Float32Array(imag),
    });
  }
  if (withBuffers) {
    ctx.createBuffer = (numberOfChannels: number, length: number, sr: number) => {
      const channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      const entry = { numberOfChannels, length, sampleRate: sr, duration: length / sr, channels };
      createdBuffers.push(entry);
      return {
        numberOfChannels,
        length,
        sampleRate: sr,
        duration: length / sr,
        getChannelData(index: number) {
          return channels[index];
        },
      };
    };
    ctx.createBufferSource = () => makeNode('bufsrc', { buffer: null, loop: false, loopStart: 0, loopEnd: 0 });
  }
  if (withConvolver) {
    ctx.createConvolver = () => {
      const conv = makeNode('convolver');
      let norm = true;
      let buf: unknown = null;
      Object.defineProperty(conv, 'normalize', {
        get: () => norm,
        set: (v: boolean) => { norm = v; },
        enumerable: true,
      });
      Object.defineProperty(conv, 'buffer', {
        get: () => buf,
        set: (v: unknown) => {
          conv.normalizeSetBeforeBuffer = norm === false;
          buf = v;
        },
        enumerable: true,
      });
      return conv;
    };
  }

  return {
    ctx: ctx as unknown as AudioContext,
    nodes,
    allParamEvents,
    createdBuffers,
  };
}

function reachableFrom(start: unknown): Set<unknown> {
  const seen = new Set<unknown>();
  const queue: unknown[] = [start];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur || seen.has(cur)) continue;
    seen.add(cur);
    const conns = (cur as MockAudioNode).connections;
    if (Array.isArray(conns)) {
      for (const next of conns) queue.push(next);
    }
  }
  return seen;
}

function pearsonCorrelation(a: Float32Array, b: Float32Array): number {
  const n = Math.min(a.length, b.length);
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < n; i++) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= n;
  meanB /= n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  return denA > 0 && denB > 0 ? num / Math.sqrt(denA * denB) : 0;
}

// ── PILLAR 1: 5-Bus Studio MixConsole & Velvet-Noise Convolution Reverb ──────

test('Pillar 1: MixConsole enforces 0% wet on bass & kick, mono bass collapse, split-band drone, EQ clarity scaling & dub delay boost', () => {
  const { ctx } = createMockAudioContext();
  const dest = ctx.createGain();
  const rack = new EffectsRack(ctx, dest, () => {});
  const ensemble = new StereoEnsemble(ctx);
  const mix = new MixConsole(ctx, rack, ensemble);

  // Ensemble must route into rack.dryMasterInput + chordReverbSend, NEVER rack.inputNode
  const ensembleOutConns = (ensemble.output as unknown as MockAudioNode).connections;
  assert.equal(ensembleOutConns.includes(rack.inputNode as unknown as MockAudioNode), false, 'ensemble.output must not connect to rack.inputNode');
  assert.equal(ensembleOutConns.includes(rack.dryMasterInput as unknown as MockAudioNode), true, 'ensemble.output must feed rack.dryMasterInput');

  // Bass stem: 0% wet (no path to reverb/delay), strict mono collapse, 28 Hz HPF
  const bassReach = reachableFrom(mix.bassInput);
  assert.ok(bassReach.has(rack.dryMasterInput), 'bassInput must reach dryMasterInput');
  assert.equal(bassReach.has(rack.reverbSendInput), false, 'bassInput must have 0% reverb send');
  assert.equal(bassReach.has(rack.reverbInput), false, 'bassInput must never reach reverbInput');
  assert.equal(bassReach.has(rack.delaySendInput), false, 'bassInput must have 0% delay send');
  assert.equal(bassReach.has(rack.delayInput), false, 'bassInput must never reach delayInput');
  assert.equal(mix.bassMono.channelCount, 1, 'bassMono collapses to 1 channel');
  assert.equal(mix.bassMono.channelCountMode, 'explicit', 'bassMono uses explicit channelCountMode');
  assert.equal(mix.bassMono.channelInterpretation, 'speakers', 'bassMono uses speakers interpretation');
  assert.equal(mix.getSendGains().bass.reverb, 0);
  assert.equal(mix.getSendGains().bass.delay, 0);

  // Kick stem: 0% wet, direct dry punch
  const kickReach = reachableFrom(mix.kickInput);
  assert.ok(kickReach.has(rack.dryMasterInput), 'kickInput must reach dryMasterInput');
  assert.equal(kickReach.has(rack.reverbSendInput), false, 'kickInput must have 0% reverb send');
  assert.equal(kickReach.has(rack.delaySendInput), false, 'kickInput must have 0% delay send');
  assert.equal(mix.getSendGains().kick.reverb, 0);
  assert.equal(mix.getSendGains().kick.delay, 0);

  // Hi-hat stem: dry + subtle room reverb, 0% delay
  const hatReach = reachableFrom(mix.drumHatInput);
  assert.ok(hatReach.has(rack.dryMasterInput), 'drumHatInput reaches dryMasterInput');
  assert.ok(hatReach.has(rack.reverbSendInput), 'drumHatInput reaches room reverb');
  assert.equal(hatReach.has(rack.delaySendInput), false, 'drumHatInput must have 0% delay send');
  assert.equal(mix.getSendGains().drumHat.delay, 0);

  // Split-band droneInput: <145 Hz LPF mono dry (isolated from ensemble/wet), >160 Hz HPF -> ensemble -> wet hall
  const droneLowReach = reachableFrom(mix.droneLowLpf);
  assert.ok(droneLowReach.has(rack.dryMasterInput), 'drone low band feeds dryMasterInput');
  assert.equal(droneLowReach.has(ensemble.input), false, 'drone low band must bypass StereoEnsemble');
  assert.equal(droneLowReach.has(rack.reverbSendInput), false, 'drone low band must bypass reverb');
  assert.equal(droneLowReach.has(rack.delaySendInput), false, 'drone low band must bypass delay');
  assert.equal(mix.droneLowMono.channelCount, 1, 'drone low band collapses to mono');

  const droneHighReach = reachableFrom(mix.droneHighHpf);
  assert.ok(droneHighReach.has(ensemble.input), 'drone high band feeds StereoEnsemble');
  assert.ok(droneHighReach.has(rack.reverbSendInput), 'drone high band reaches velvet hall reverb');
  assert.equal(droneHighReach.has(rack.delaySendInput), false, 'drone high band has 0% delay');
  assert.equal(mix.getFilterSnapshot().droneLowLpfHz, 145);
  assert.equal(mix.getFilterSnapshot().droneHighHpfHz, 160);

  // Mix Clarity scaling on chordInput & melodyInput HPF/EQ
  mix.updateMix({ style: 'ambient', mixClarity: 0, chordTimbre: 'warm', space: 0.5 });
  const lowClarity = mix.getFilterSnapshot();
  assert.equal(lowClarity.chordHpfHz, 45);
  assert.equal(lowClarity.chordAntiMudDb, 0);
  assert.equal(lowClarity.chordAirDb, 0);
  assert.equal(lowClarity.melodyHpfHz, 60);
  assert.equal(lowClarity.melodyPresenceDb, 0);

  mix.updateMix({ style: 'ambient', mixClarity: 1, chordTimbre: 'warm', space: 0.5 });
  const highClarity = mix.getFilterSnapshot();
  assert.equal(highClarity.chordHpfHz, 165);
  assert.ok(Math.abs(highClarity.chordAntiMudDb - -2.8) < 1e-6);
  assert.ok(Math.abs(highClarity.chordAirDb - 1.6) < 1e-6);
  assert.equal(highClarity.melodyHpfHz, 220);
  assert.ok(Math.abs(highClarity.melodyPresenceDb - 2.2) < 1e-6);

  // Verify actual BiquadFilter AudioParam targets match clarity scaling
  const chordHpfParam = mix.chordHpf.frequency as unknown as MockAudioParam;
  const melodyPresParam = mix.melodyPresence.gain as unknown as MockAudioParam;
  assert.equal(chordHpfParam.events.at(-1)?.args[0], 165);
  assert.ok(Math.abs((melodyPresParam.events.at(-1)?.args[0] ?? 0) - 2.2) < 1e-6);

  // Dub chord delay send boost
  mix.updateMix({ style: 'techno', mixClarity: 0.85, chordTimbre: 'solina', space: 0.5 });
  const normalDelaySend = mix.getSendGains().chords.delay;
  mix.updateMix({ style: 'techno', mixClarity: 0.85, chordTimbre: 'dub', space: 0.5 });
  const dubDelaySend = mix.getSendGains().chords.delay;
  assert.ok(dubDelaySend >= 0.74, `dub chord delay send expected >= 0.74, got ${dubDelaySend}`);
  assert.ok(dubDelaySend - normalDelaySend >= 0.35, `dub chord delay boost too small: ${normalDelaySend} -> ${dubDelaySend}`);

  // duckKick() ducks BOTH bassDuckGain & padDuckGain cleanly on the audio clock
  const bassGain = mix.bassDuckGain.gain as unknown as MockAudioParam;
  const padGain = mix.padDuckGain.gain as unknown as MockAudioParam;
  const bassBefore = bassGain.events.length;
  const padBefore = padGain.events.length;
  mix.duckKick(1.25, 0.5, 0.8, false);
  const bassAfter = bassGain.events.slice(bassBefore);
  const padAfter = padGain.events.slice(padBefore);
  assert.ok(bassAfter.some(e => e.op === 'cancel' && e.args[0] === 1.25));
  assert.ok(bassAfter.some(e => e.op === 'target' && e.args[0] < 0.7 && e.args[2] === 0.004), 'fast 4 ms kick-to-bass duck');
  assert.ok(bassAfter.some(e => e.op === 'target' && e.args[0] === 1 && e.args[2] === 0.048), '48 ms bass recovery');
  assert.ok(padAfter.some(e => e.op === 'target' && Math.abs(e.args[0] - (1 - 0.5 * 0.52)) < 1e-6), 'pad ducks by pumpDepth * 0.52');
  assert.ok(padAfter.some(e => e.op === 'target' && e.args[0] === 1), 'pad recovers to 1');

  // Pump bypass stops pad pumping while keeping transparent kick-to-bass clarity pocket active
  const padMark = padGain.events.length;
  const bassMark = bassGain.events.length;
  mix.duckKick(2.0, 0.6, 0.8, true);
  assert.equal(padGain.events.length, padMark, 'bypassed pump does not duck padDuckGain');
  assert.ok(bassGain.events.length > bassMark, 'kick-to-bass pocket still ducks when pump is bypassed');

  mix.destroy();
  assert.equal((mix.bassInput as unknown as MockAudioNode).disconnected, true);
});

test('Pillar 1: generateVelvetHallPCM produces finite, Parseval-normalized, uncorrelated stereo IR & EffectsRack convolver survives killTail()', () => {
  for (const sr of [44100, 48000]) {
    const pcm = generateVelvetHallPCM(sr);
    assert.equal(pcm.left.length, Math.round(sr * 3.4));
    assert.equal(pcm.right.length, pcm.left.length);
    assert.equal(pcm.left[0], 0, 'zero-click fade-in start L');
    assert.equal(pcm.right[0], 0, 'zero-click fade-in start R');
    assert.equal(pcm.left[pcm.left.length - 1], 0, 'zero-click fade-out end L');
    assert.equal(pcm.right[pcm.right.length - 1], 0, 'zero-click fade-out end R');

    let energyL = 0;
    let energyR = 0;
    let peak = 0;
    for (let i = 0; i < pcm.left.length; i++) {
      const l = pcm.left[i];
      const r = pcm.right[i];
      assert.ok(Number.isFinite(l) && Number.isFinite(r), `Non-finite IR sample at ${i}`);
      energyL += l * l;
      energyR += r * r;
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
    }
    const avgEnergy = 0.5 * (energyL + energyR);
    assert.ok(avgEnergy > 0.35 && avgEnergy < 0.50, `Expected Parseval energy ~0.42 at ${sr} Hz, got ${avgEnergy}`);
    assert.ok(peak <= 0.9001, `IR peak must stay <= 0.9, got ${peak}`);

    const corr = Math.abs(pearsonCorrelation(pcm.left, pcm.right));
    assert.ok(corr < 0.08, `Stereo IR channels should be uncorrelated (|r|=${corr.toFixed(4)})`);

    // Cache hit returns identical object
    assert.equal(generateVelvetHallPCM(sr), pcm);
  }

  // EffectsRack with ConvolverNode active + killTail() rewiring
  const { ctx, nodes } = createMockAudioContext({ withConvolver: true, withBuffers: true });
  const rack = new EffectsRack(ctx, ctx.createGain(), () => {});
  assert.equal(rack.isConvolverActive(), true);
  const firstConv = nodes.find(n => n.kind === 'convolver');
  assert.ok(firstConv, 'ConvolverNode created');
  assert.equal(firstConv.normalizeSetBeforeBuffer, true, 'convolver.normalize=false must be set BEFORE assigning buffer');
  assert.ok(firstConv.buffer, 'convolver.buffer assigned');

  const oldReverbInput = rack.reverbInput;
  const oldDelayInput = rack.delayInput;
  rack.updateParams({
    delayTime: 0.375,
    delayFeedback: 0.45,
    delayMix: 0.28,
    delayFlutter: 0.12,
    reverbSize: 0.82,
    reverbDecay: 5.5,
    reverbMix: 0.38,
    masterDrive: 0.12,
  });

  rack.killTail();
  assert.equal(rack.isConvolverActive(), true, 'Convolver recreated after killTail()');
  assert.notEqual(rack.reverbInput, oldReverbInput, 'reverbInput replaced on killTail()');
  assert.notEqual(rack.delayInput, oldDelayInput, 'delayInput replaced on killTail()');
  assert.equal(firstConv.disconnected, true, 'old ConvolverNode disconnected on killTail()');

  const revSendConns = (rack.reverbSendInput as unknown as MockAudioNode).connections;
  const delSendConns = (rack.delaySendInput as unknown as MockAudioNode).connections;
  const dryConns = (rack.dryMasterInput as unknown as MockAudioNode).connections;
  assert.equal(revSendConns.includes(rack.reverbInput as unknown as MockAudioNode), true, 'reverbSendInput rewired to new reverbInput');
  assert.equal(delSendConns.includes(rack.delayInput as unknown as MockAudioNode), true, 'delaySendInput rewired to new delayInput');
  assert.equal(dryConns.includes(rack.eqMasterBus as unknown as MockAudioNode), true, 'dryMasterInput remains connected to eqMasterBus');

  // Graceful fallback when createConvolver is unavailable
  const fallback = createMockAudioContext({ withConvolver: false, withBuffers: false });
  const fallbackRack = new EffectsRack(fallback.ctx, fallback.ctx.createGain(), () => {});
  assert.equal(fallbackRack.isConvolverActive(), false);
  fallbackRack.killTail();
  assert.equal(fallbackRack.isConvolverActive(), false);
});

// ── PILLAR 2: Procedural SynthVoices, AmbientSynth & DrumSynth v2 ────────────

test('Pillar 2: SynthVoices WaveBank/Exciter caching, all 6 archetypes, loudness balance, mono-legato bass & mock safety', () => {
  const { ctx, nodes } = createMockAudioContext();
  const bank1 = getWaveBank(ctx);
  const bank2 = getWaveBank(ctx);
  assert.ok(bank1, 'WaveBank built on full AudioContext');
  assert.equal(bank1, bank2, 'WaveBank is WeakMap-cached per AudioContext');
  assert.ok(bank1.warmAnalogSaw && bank1.solinaString && bank1.velvetSub && bank1.rhodesBody && bank1.feltString);

  const exc1 = getExciterBuffer(ctx);
  const exc2 = getExciterBuffer(ctx);
  assert.ok(exc1, 'Exciter buffer built on full AudioContext');
  assert.equal(exc1, exc2, 'Exciter buffer is WeakMap-cached per AudioContext');
  const excData = exc1.getChannelData(0);
  let excPeak = 0;
  let excSum = 0;
  for (let i = 0; i < excData.length; i++) {
    assert.ok(Number.isFinite(excData[i]));
    excPeak = Math.max(excPeak, Math.abs(excData[i]));
    excSum += excData[i];
  }
  assert.ok(excPeak > 0.7 && excPeak <= 0.86, `Exciter peak expected ~0.85, got ${excPeak}`);
  assert.ok(Math.abs(excSum / excData.length) < 0.02, 'Exciter buffer DC offset removed');

  // Base patch template
  const session = createSession('subterranean-pulse', 42);
  const basePatch = ambientPatch(session.layers.find(l => l.role === 'chords')!, session, 0);

  // Explicit voiceEngine resolution for all 6 archetypes
  const explicitEngines = SYNTH_VOICE_ENGINES.filter(e => e !== 'auto');
  assert.equal(explicitEngines.length, 6);
  for (const engine of explicitEngines) {
    assert.equal(resolveVoiceEngine({ ...basePatch, voiceEngine: engine }), engine);
  }
  // Auto inference checks
  assert.equal(resolveVoiceEngine({ ...basePatch, voiceEngine: 'auto', filterCutoff: 240, subLevel: 0.4, attack: 0.02 }), 'pureSubMono');
  assert.equal(resolveVoiceEngine({ ...basePatch, voiceEngine: 'auto', osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', attack: 2.0, filterCutoff: 2800 }), 'bowedFormant');
  assert.equal(resolveVoiceEngine({ ...basePatch, voiceEngine: 'auto', osc1Wave: 'triangle', osc2Wave: 'sine', attack: 0.01, decay: 0.4, sustain: 0.1, filterCutoff: 1800, subLevel: 0 }), 'pluckedMallet');
  assert.equal(resolveVoiceEngine({ ...basePatch, voiceEngine: 'auto', osc1Wave: 'triangle', osc2Wave: 'sine', osc3Wave: 'triangle', attack: 0.015, decay: 2.2, sustain: 0.35, filterCutoff: 1800, subLevel: 0 }), 'feltKeys');
  assert.equal(resolveVoiceEngine({ ...basePatch, voiceEngine: 'auto', osc1Wave: 'sine', osc2Wave: 'triangle', attack: 0.01, decay: 1.5, sustain: 0.3, filterCutoff: 3600, subLevel: 0 }), 'fmTine');
  assert.equal(resolveVoiceEngine({ ...basePatch, voiceEngine: 'auto', osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', attack: 0.9, filterCutoff: 1900, subLevel: 0.1 }), 'analogEnsemble');

  // Trigger all 6 archetypes & verify distinctive DSP structures + zero node leaks
  const out = ctx.createGain();
  const synth = new AmbientSynth(ctx, out, 6, 6);

  const inspectArchetype = (patch: AmbientSynthParams) => {
    const startIdx = nodes.length;
    synth.triggerNote(0.5, 60, 100, 0.5, patch, 1);
    const created = nodes.slice(startIdx);
    return created;
  };

  // 1) feltKeys: feltString PeriodicWave + 2-op FM + felt-hammer buffer exciter
  const feltNodes = inspectArchetype({ ...basePatch, voiceEngine: 'feltKeys', subLevel: 0, lfoDepth: 0 });
  assert.ok(feltNodes.some(n => n.kind === 'osc' && n.periodicWave === bank1.feltString), 'feltKeys uses feltString wave');
  assert.ok(feltNodes.some(n => n.kind === 'bufsrc' && n.buffer === exc1), 'feltKeys triggers velvet exciter');
  assert.equal(feltNodes.filter(n => n.kind === 'osc').length, 4, 'feltKeys has 3 voice oscs + 1 FM mod osc');

  // 2) fmTine: rhodesBody PeriodicWave + FM ratio 2.0 (keys) vs 7.0 (bell >= 3000 Hz)
  const tineKeysNodes = inspectArchetype({ ...basePatch, voiceEngine: 'fmTine', filterCutoff: 2000, subLevel: 0, lfoDepth: 0 });
  assert.ok(tineKeysNodes.some(n => n.kind === 'osc' && n.periodicWave === bank1.rhodesBody), 'fmTine uses rhodesBody wave');
  const note60Freq = AmbientSynth.midiToFreq(60);
  const tineKeysFm = tineKeysNodes.filter(n => n.kind === 'osc')[3];
  assert.ok(Math.abs(tineKeysFm.frequency.events[0].args[0] - note60Freq * 2.0) < 0.1, 'fmTine uses 2.0 FM ratio below 3000 Hz');

  const tineBellNodes = inspectArchetype({ ...basePatch, voiceEngine: 'fmTine', filterCutoff: 3600, subLevel: 0, lfoDepth: 0 });
  const tineBellFm = tineBellNodes.filter(n => n.kind === 'osc')[3];
  assert.ok(Math.abs(tineBellFm.frequency.events[0].args[0] - note60Freq * 7.0) < 0.1, 'fmTine uses 7.0 FM ratio at >= 3000 Hz');

  // 3) analogEnsemble: warmAnalogSaw / solinaString on sawtooth oscillators
  const analogNodes = inspectArchetype({ ...basePatch, voiceEngine: 'analogEnsemble', osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', attack: 1.0, subLevel: 0, lfoDepth: 0 });
  assert.ok(analogNodes.some(n => n.kind === 'osc' && n.periodicWave === bank1.solinaString), 'analogEnsemble dual-saw pad uses solinaString');

  // 4) bowedFormant: solinaString + parallel 460 Hz wood & 1280 Hz air peaking formants
  const bowedNodes = inspectArchetype({ ...basePatch, voiceEngine: 'bowedFormant', subLevel: 0, lfoDepth: 0 });
  const peaking = bowedNodes.filter(n => n.kind === 'biquad' && n.type === 'peaking');
  assert.equal(peaking.length, 2, 'bowedFormant creates 2 parallel peaking formant filters');
  assert.deepEqual(peaking.map(f => f.frequency.events[0].args[0]).sort((a, b) => a - b), [460, 1280]);

  // 5) pluckedMallet: pitch-tracking bandpass exciter
  const pluckNodes = inspectArchetype({ ...basePatch, voiceEngine: 'pluckedMallet', subLevel: 0, lfoDepth: 0 });
  assert.ok(pluckNodes.some(n => n.kind === 'bufsrc' && n.buffer === exc1), 'pluckedMallet uses exciter buffer');
  assert.ok(pluckNodes.some(n => n.kind === 'biquad' && n.type === 'bandpass'), 'pluckedMallet shapes transient with bandpass');

  // 6) pureSubMono: velvetSub + centered pan (0) + mono-legato glide & 28 ms overlap crossfade
  synth.stopAllVoices(false);
  const bassSynth = new AmbientSynth(ctx, out, 2, 2);
  const bassPatch: AmbientSynthParams = {
    ...basePatch,
    voiceEngine: 'pureSubMono',
    osc1Wave: 'sine',
    osc2Wave: 'triangle',
    osc3Wave: 'sine',
    filterCutoff: 220,
    subLevel: 0.4,
    attack: 0.015,
    voiceSpread: 0.8, // must still pan to 0 on bass
    lfoDepth: 0,
  };
  const bStart1 = nodes.length;
  bassSynth.triggerNote(0.5, 45, 100, 1.0, bassPatch, 1);
  const bNodes1 = nodes.slice(bStart1);
  assert.ok(bNodes1.some(n => n.kind === 'osc' && n.periodicWave === bank1.velvetSub), 'pureSubMono uses velvetSub PeriodicWave');
  const bassPanner = bNodes1.find(n => n.kind === 'panner');
  assert.equal(bassPanner?.pan.events[0].args[0], 0, 'pureSubMono forces center pan (0)');

  // Overlapping legato note within 12 semitones triggers exponential glide on new oscs + target glide on prev oscs + ~28ms release
  const bStart2 = nodes.length;
  bassSynth.triggerNote(0.7, 48, 100, 1.0, bassPatch, 1);
  const bNodes2 = nodes.slice(bStart2);
  const prevOsc0 = bNodes1.filter(n => n.kind === 'osc')[0];
  const newOsc0 = bNodes2.filter(n => n.kind === 'osc')[0];
  assert.ok(prevOsc0.frequency.events.some(e => e.op === 'target' && Math.abs(e.args[0] - AmbientSynth.midiToFreq(48)) < 0.05), 'previous bass osc glides toward new pitch');
  assert.ok(newOsc0.frequency.events.some(e => e.op === 'exp' && Math.abs(e.args[0] - AmbientSynth.midiToFreq(48)) < 0.05), 'new bass osc starts at previous pitch and glides exponentially');

  // updateParams must NOT clobber custom PeriodicWave osc.type mid-note
  bassSynth.updateParams({ ...bassPatch, osc1Wave: 'square' });
  assert.equal(newOsc0.periodicWave, bank1.velvetSub);

  // Calibrated Bass / Melody / Chords loudness balance at velocity 100
  const measurePeakGain = (maxVoices: number, patch: AmbientSynthParams): number => {
    const m = createMockAudioContext();
    const s = new AmbientSynth(m.ctx, m.ctx.createGain(), maxVoices, maxVoices);
    s.triggerNote(0.5, 60, 100, 1.0, patch, 1);
    const ampGain = m.nodes.find(n => n.kind === 'gain' && n.gain.events.some(e => e.op === 'linear'));
    assert.ok(ampGain, 'amplitude envelope gain node present');
    return ampGain.gain.events.find(e => e.op === 'linear')!.args[0];
  };
  const bassPeak = measurePeakGain(2, { ...bassPatch, attack: 0.01 });
  const melodyPeak = measurePeakGain(5, { ...basePatch, voiceEngine: 'fmTine', attack: 0.01, subLevel: 0 });
  const chordPeak = measurePeakGain(6, { ...basePatch, voiceEngine: 'analogEnsemble', attack: 0.05, subLevel: 0 });
  assert.ok(Math.abs(bassPeak - 0.300) < 0.01, `Bass peak expected ~0.300, got ${bassPeak}`);
  assert.ok(Math.abs(melodyPeak - 0.289) < 0.01, `Melody peak expected ~0.289, got ${melodyPeak}`);
  assert.ok(Math.abs(chordPeak - 0.264) < 0.01, `Chords peak expected ~0.264, got ${chordPeak}`);

  // Clean disconnect of all voices (zero node leaks)
  bassSynth.stopAllVoices(false);
  synth.stopAllVoices(false);
  for (const n of nodes.slice(bStart1)) {
    assert.equal(n.disconnected, true, `Leaked node ${n.id}`);
  }

  // Headless minimal mock-context fallback (no PeriodicWave, no Buffer, no BufferSource, no Panner, no Shaper)
  const minimal = createMockAudioContext({
    withConvolver: false,
    withPeriodicWave: false,
    withBuffers: false,
    withPanner: false,
    withWaveShaper: false,
  });
  assert.equal(getWaveBank(minimal.ctx), null);
  assert.equal(getExciterBuffer(minimal.ctx), null);
  const minSynth = new AmbientSynth(minimal.ctx, minimal.ctx.createGain(), 4, 4);
  for (const ve of explicitEngines) {
    assert.doesNotThrow(() => minSynth.triggerNote(0.5, 60, 100, 0.3, { ...basePatch, voiceEngine: ve }, 1));
  }
  minSynth.stopAllVoices(false);
});

test('Pillar 2: DrumSynth v2 per-voice outputs, 6-partial metallic hi-hat cluster, shared noise buffer & 18 ms choking', () => {
  const { ctx, nodes, createdBuffers } = createMockAudioContext();
  const defaultOut = ctx.createGain();
  const kickOut = ctx.createGain();
  const snareOut = ctx.createGain();
  const hatOut = ctx.createGain();
  const percOut = ctx.createGain();

  const drums = new DrumSynth(ctx, defaultOut, new PRNG(7));
  drums.setVoiceOutputs({ kick: kickOut, snare: snareOut, hihat: hatOut, perc: percOut });

  const session = createSession('echo-chamber', 7);
  const kickParams = drumPatch('kick', session, session.layers.find(l => l.id === 'kick')!);
  const snareParams = drumPatch('snare', session, session.layers.find(l => l.id === 'snare')!);
  const hatParams = drumPatch('hihat', session, session.layers.find(l => l.id === 'hihat')!);
  const percParams = drumPatch('perc', session, session.layers.find(l => l.id === 'perc')!);

  const verifyRoute = (triggerFn: () => void, expectedDest: AudioNode, label: string) => {
    const start = nodes.length;
    triggerFn();
    const created = nodes.slice(start);
    const hitsDest = created.some(n => n.connections.includes(expectedDest as unknown as MockAudioNode));
    assert.equal(hitsDest, true, `${label} must route to its dedicated stem output`);
    assert.equal(created.some(n => n.connections.includes(defaultOut as unknown as MockAudioNode)), false, `${label} should not fall back to defaultOut`);
    return created;
  };

  verifyRoute(() => drums.triggerKick(0.5, 110, kickParams, 1), kickOut, 'kick');
  verifyRoute(() => drums.triggerSnare(0.5, 100, snareParams, 1, 'rim'), snareOut, 'snare(rim)');
  verifyRoute(() => drums.triggerSnare(0.5, 100, snareParams, 1, 'brush'), snareOut, 'snare(brush)');
  verifyRoute(() => drums.triggerSnare(0.5, 100, snareParams, 1, 'clap'), snareOut, 'snare(clap)');
  verifyRoute(() => drums.triggerSnare(0.5, 100, snareParams, 1), snareOut, 'snare(default)');
  verifyRoute(() => drums.triggerPerc(0.5, 95, percParams, 1, 'rim'), percOut, 'perc(rim)');

  // 6-partial metallic hi-hat cluster verification
  const openHatNodes = verifyRoute(
    () => drums.triggerHiHat(0.5, 105, { ...hatParams, pitch: 40, decay: 0.36 }, 1, 'closedHat'),
    hatOut,
    'hihat(open)',
  );
  const hatOscs = openHatNodes.filter(n => n.kind === 'osc');
  assert.equal(hatOscs.length, 6, 'Hi-hat must synthesize 6 metallic inharmonic partials');
  const freqs = hatOscs.map(o => o.frequency.events[0].args[0]);
  const expectedRatios = [1, 1.342, 1.618, 2.083, 2.517, 3.194];
  for (let i = 1; i < expectedRatios.length; i++) {
    const actualRatio = freqs[i] / freqs[0];
    assert.ok(Math.abs(actualRatio - expectedRatios[i]) < 0.01, `Partial ${i} ratio expected ${expectedRatios[i]}, got ${actualRatio}`);
  }

  // 18 ms True Hi-Hat Choking when a short/closed hat triggers while an open hat rings
  const openChokeGain = openHatNodes.find(
    n => n.kind === 'gain' && n.gain.events.length === 1 && n.gain.events[0].op === 'set' && n.gain.events[0].args[0] === 1,
  );
  assert.ok(openChokeGain, 'Open hi-hat has dedicated chokeGain initialized to 1');

  drums.triggerHiHat(0.62, 100, { ...hatParams, decay: 0.05 }, 1, 'closedHat');
  const chokeRamp = openChokeGain.gain.events.find(e => e.op === 'linear' && e.args[0] === 0);
  assert.ok(chokeRamp, 'Closed hi-hat schedules linear ramp to 0 on ringing open hi-hat chokeGain');
  assert.ok(Math.abs(chokeRamp.args[1] - (0.62 + 0.018)) < 1e-6, `Expected 18 ms choke end (${0.638}), got ${chokeRamp.args[1]}`);
  assert.ok(hatOscs.every(o => o.stopTime !== undefined && Math.abs(o.stopTime - (0.62 + 0.022)) < 1e-6), 'Choked hat sources stop right after 18 ms fade');

  // Shared 2s white noise buffer reused across all noise-based drum hits
  for (const model of DRUM_MODELS) {
    if (['clap', 'brush', 'closedHat', 'shakerHat'].includes(model)) continue;
    drums.triggerPerc(0.7, 90, percParams, 1, model);
  }
  assert.equal(createdBuffers.length, 1, 'DrumSynth must allocate a single shared white-noise AudioBuffer');

  // Omitted voice output falls back to defaultOut cleanly
  drums.setVoiceOutputs({ kick: kickOut });
  const fbStart = nodes.length;
  drums.triggerPerc(0.8, 90, percParams, 1, 'clave');
  assert.equal(nodes.slice(fbStart).some(n => n.connections.includes(defaultOut as unknown as MockAudioNode)), true, 'omitted voice falls back to default outputNode');

  drums.stopAllVoices();
  assert.equal(drums.getActiveVoiceCount(), 0);
});

// ── PILLAR 3: MusicalConductor & Strict Causal DAG ───────────────────────────

test('Pillar 3: voiceLead retains common tones, peekNext has zero side effects, and Markov cadences shape epoch > 0', () => {
  // Smooth common-tone voice leading: Dm [50, 57, 65] -> Gm [55, 58, 62] retains D(50) & avoids big soprano jumps
  const dm = [50, 57, 65];
  const gmVoiced = voiceLead([55, 58, 62], dm, 48, 76);
  assert.equal(gmVoiced.length, 3);
  assert.ok(gmVoiced.includes(50), `voiceLead should retain common tone D (50), got ${JSON.stringify(gmVoiced)}`);
  const topJump = Math.abs(gmVoiced[gmVoiced.length - 1] - dm[dm.length - 1]);
  assert.ok(topJump <= 5, `Top voice leap should stay small (<=5 st), got ${topJump} st`);
  assert.ok(gmVoiced[1] - gmVoiced[0] > 2 || gmVoiced[0] >= 55, 'Avoids muddy minor/major 2nd below MIDI 55');

  // Zero-side-effect peekNext()
  const session = createSession('velvet-rain', 77);
  const composer = new JamComposer();
  const h0 = composer.harmonyAt(0, session);
  const runtimeBefore = JSON.stringify(composer.getRuntime());
  const nextH = composer.peekNext(0, session);
  const runtimeAfter = JSON.stringify(composer.getRuntime());
  assert.equal(runtimeAfter, runtimeBefore, 'peekNext() must not mutate composer runtime state');
  assert.deepEqual(composer.getHarmony(), h0, 'peekNext() must not mutate active harmony');
  assert.notEqual(nextH.index, h0.index, 'peekNext() returns the upcoming harmony slot');

  // Modal-functional Markov progression at epoch > 0
  for (const style of ['ambient', 'lofi', 'techno'] as const) {
    let tonicStarts = 0;
    const runs = 30;
    for (let i = 0; i < runs; i++) {
      const prog = MusicalConductor.generateMarkovProgression(style, 7, new PRNG(1000 + i), i);
      assert.equal(prog.length, 4);
      if (prog[0] === 0) tonicStarts++;
      for (let p = 1; p < prog.length; p++) {
        assert.notEqual(prog[p], prog[p - 1], `Markov ${style} run ${i} repeated adjacent degree ${prog[p]}`);
      }
      assert.ok([3, 4, 5, 6].includes(prog[3]), `Markov ${style} run ${i} pos 3 must be cadential tension (got ${prog[3]})`);
    }
    assert.ok(tonicStarts >= Math.floor(runs * 0.65), `Markov ${style} expected strong tonic gravity at pos 0 (${tonicStarts}/${runs})`);
  }

  // Verify JamComposer.harmonyAt engages Markov progression when epoch > 0 and no custom progressions exist
  const markovSession = createSession('subterranean-pulse', 123);
  delete markovSession.progressions;
  const mc = new JamComposer();
  const e0Degs = [0, 64, 128, 192].map(step => mc.harmonyAt(step, markovSession).degree);
  mc.vary();
  const e1Degs = [0, 64, 128, 192].map(step => mc.harmonyAt(step, markovSession).degree);
  assert.equal(e1Degs.length, 4);
  for (let i = 1; i < e1Degs.length; i++) {
    assert.notEqual(e1Degs[i], e1Degs[i - 1], 'Markov progression in harmonyAt has no adjacent repeats');
  }
  assert.ok(e0Degs.join(',') !== e1Degs.join(',') || e1Degs[3] >= 3);
});

test('Pillar 3: Bass leading-tone pickup, complementary density thinning, register lift & live cache invalidation', () => {
  // 1) Bass leading-tone pickup into nextHarmony on final bar before chord change
  const bassSession = createSession('midnight-lanterns', 19);
  bassSession.ensembleGlue = 0.9;
  const bassLayer = bassSession.layers.find(l => l.role === 'bass')!;
  bassLayer.settings.bassStyle = 'breathingSub';
  bassLayer.settings.density = 0.75;
  const composer = new JamComposer();
  const holdBars = holdBarsFor(bassSession.style, bassSession.layers.find(l => l.role === 'chords')!.settings.chordPace);
  const slotEndStep = holdBars * 16;
  const h0 = composer.harmonyAt(0, bassSession);
  const h1 = composer.peekNext(0, bassSession);
  assert.notEqual(h1.root, h0.root, 'midnight-lanterns changes harmony on slot 1');

  const bassPickupNotes: Array<{ step: number; note: number }> = [];
  for (let step = 0; step < slotEndStep; step++) {
    for (const n of composer.planStep(step, bassSession)) {
      if (n.layerId === 'bass' && step >= slotEndStep - 2) {
        bassPickupNotes.push({ step, note: n.note });
      }
    }
  }
  assert.ok(bassPickupNotes.length >= 1, 'Expected bass leading-tone pickup on pos 14/15 before chord change');
  const scale = SCALE_INTERVALS[bassSession.scale];
  for (const p of bassPickupNotes) {
    assert.ok(scale.includes(((p.note - bassSession.root) % 12 + 12) % 12), 'Bass pickup must be strictly in-scale');
    assert.ok(p.note >= bassLayer.settings.minNote && p.note <= bassLayer.settings.maxNote, 'Bass pickup within [minNote, maxNote]');
  }

  // 2) Complementary density thinning when chords are busy (>= 10 notes/bar) + ostinato preservation
  const denseSession = createSession('amber-sequencer', 21);
  const chordLayer = denseSession.layers.find(l => l.role === 'chords')!;
  const melLayer = denseSession.layers.find(l => l.role === 'melody')!;
  chordLayer.muted = false;
  chordLayer.settings.chordPattern = 'euclidean';
  chordLayer.settings.density = 0.95;
  melLayer.muted = false;
  melLayer.settings.melodyStyle = 'arpCascade';
  melLayer.settings.density = 0.9;

  const inspectMel = (glue: number, styleOverride?: MelodyStyle) => {
    const s = structuredClone(denseSession);
    s.ensembleGlue = glue;
    if (styleOverride) s.layers.find(l => l.role === 'melody')!.settings.melodyStyle = styleOverride;
    const c = new JamComposer();
    const notes: Array<{ durationBeats: number }> = [];
    for (let step = 0; step < 64; step++) {
      for (const n of c.planStep(step, s)) {
        if (n.layerId === 'melody') notes.push({ durationBeats: n.durationBeats });
      }
    }
    const avgDur = notes.reduce((sum, n) => sum + n.durationBeats, 0) / Math.max(1, notes.length);
    return { count: notes.length, avgDur };
  };
  const melDry = inspectMel(0);
  const melGlued = inspectMel(0.95);
  assert.ok(melGlued.count < melDry.count, `Expected busy chords to thin melody (${melDry.count} -> ${melGlued.count})`);
  assert.ok(melGlued.count >= 8, `Thinned melody must keep >= 2 notes/bar across 4 bars (got ${melGlued.count})`);
  assert.ok(melGlued.avgDur > melDry.avgDur, `Thinned melody should extend lyrical arc durations (${melDry.avgDur.toFixed(2)} -> ${melGlued.avgDur.toFixed(2)})`);

  // Ostinato preserves its rhythmic grid even against busy chords
  const ostDry = inspectMel(0, 'ostinato');
  const ostGlued = inspectMel(0.95, 'ostinato');
  assert.equal(ostGlued.count, ostDry.count, 'Ostinato melody must not be rhythmically thinned');

  // 3) Register separation above chordCeiling (strictly inside [minNote, maxNote])
  const regSession = createSession('velvet-rain', 33);
  const regMel = regSession.layers.find(l => l.role === 'melody')!;
  regMel.muted = false;
  regMel.settings.minNote = 55;
  regMel.settings.maxNote = 88;
  regMel.settings.melodyStyle = 'motif';

  const avgMelPitch = (glue: number) => {
    const s = structuredClone(regSession);
    s.ensembleGlue = glue;
    const c = new JamComposer();
    const pitches: number[] = [];
    for (let step = 0; step < 64; step++) {
      for (const n of c.planStep(step, s)) {
        if (n.layerId === 'melody') {
          assert.ok(n.note >= regMel.settings.minNote && n.note <= regMel.settings.maxNote);
          pitches.push(n.note);
        }
      }
    }
    return pitches.reduce((a, b) => a + b, 0) / pitches.length;
  };
  const avgLowGlue = avgMelPitch(0);
  const avgHighGlue = avgMelPitch(0.9);
  assert.ok(avgHighGlue >= avgLowGlue + 4, `Expected melody register separation lift over chordCeiling (${avgLowGlue.toFixed(1)} -> ${avgHighGlue.toFixed(1)})`);

  // 4) Live cache invalidation when muting snare or switching chord pattern (and bounded plans.size <= 8)
  const liveSession = createSession('midnight-lanterns', 55);
  liveSession.ensembleGlue = 0.9;
  const liveComposer = new JamComposer();
  const collectLayer = (layerId: string) => {
    const out: Array<{ step: number; note: number; velocity: number }> = [];
    for (let step = 0; step < 32; step++) {
      for (const n of liveComposer.planStep(step, liveSession)) {
        if (n.layerId === layerId) out.push({ step, note: n.note, velocity: n.velocity });
      }
    }
    return out;
  };
  const hatWithSnare = collectLayer('hihat');
  assert.ok(((liveComposer as unknown as { plans: Map<string, unknown> }).plans).size <= 8, 'Composer plan cache bounded to <= 8 layers');

  liveSession.layers.find(l => l.id === 'snare')!.muted = true;
  const hatWithoutSnare = collectLayer('hihat');
  assert.notDeepEqual(hatWithoutSnare, hatWithSnare, 'Muting snare must invalidate hi-hat plan cache live');

  // Switching chords from calm pad -> busy euclidean invalidates melody cache live
  const chordCacheSession = structuredClone(denseSession);
  chordCacheSession.ensembleGlue = 0.95;
  chordCacheSession.layers.find(l => l.role === 'chords')!.settings.chordPattern = 'pad';
  const cacheComposer = new JamComposer();
  const countLiveMel = () => {
    let total = 0;
    for (let step = 0; step < 64; step++) {
      total += cacheComposer.planStep(step, chordCacheSession).filter(n => n.layerId === 'melody').length;
    }
    return total;
  };
  const melOnPad = countLiveMel();
  chordCacheSession.layers.find(l => l.role === 'chords')!.settings.chordPattern = 'euclidean';
  const melOnEuclidean = countLiveMel();
  assert.ok(melOnEuclidean < melOnPad, `Switching chord pattern pad -> euclidean must invalidate melody cache live (${melOnPad} -> ${melOnEuclidean})`);
});

test('Pillar 3: Zero strong/sustained b9 clashes, strict in-scale/range, strict Causal DAG & seed=0 determinism across ALL 16 scenes', () => {
  for (const scene of SCENES) {
    const s1 = createSession(scene.id, 0);
    const s2 = createSession(scene.id, 0);
    const sMelMutated = createSession(scene.id, 0);

    const mel = sMelMutated.layers.find(l => l.role === 'melody')!;
    mel.muted = !mel.muted;
    mel.settings.melodyStyle = mel.settings.melodyStyle === 'ostinato' ? 'cinematicArc' : 'ostinato';
    mel.settings.density = 0.95;

    const c1 = new JamComposer();
    const c2 = new JamComposer();
    const cMel = new JamComposer();
    const scale = SCALE_INTERVALS[s1.scale];
    const layerMap = Object.fromEntries(s1.layers.map(l => [l.id, l]));

    const chordSpans: Array<{ start: number; end: number; note: number }> = [];
    const melodyHits: Array<{ step: number; note: number; durationBeats: number; harmonyNotes: number[]; harmonyRoot: number }> = [];

    for (let step = 0; step < 128; step++) {
      const n1 = c1.planStep(step, s1);
      const n2 = c2.planStep(step, s2);
      const nMut = cMel.planStep(step, sMelMutated);

      assert.deepEqual(n1, n2, `${scene.id}: seed=0 must be deterministic at step ${step}`);

      // Strict Causal DAG: changing/muting melody NEVER alters any other tier
      assert.deepEqual(
        n1.filter(n => n.layerId !== 'melody'),
        nMut.filter(n => n.layerId !== 'melody'),
        `${scene.id}: Causal DAG broken at step ${step}`,
      );

      const h = c1.getHarmony();
      for (const n of n1) {
        const layer = layerMap[n.layerId];
        if (layer.role !== 'drum') {
          const pc = ((n.note - s1.root) % 12 + 12) % 12;
          assert.ok(scale.includes(pc), `${scene.id}:${n.layerId} step ${step} note ${n.note} out of scale ${s1.scale}`);
          if (layer.role === 'bass' || layer.role === 'melody' || layer.role === 'drone') {
            assert.ok(
              n.note >= layer.settings.minNote && n.note <= layer.settings.maxNote,
              `${scene.id}:${n.layerId} step ${step} note ${n.note} outside [${layer.settings.minNote}, ${layer.settings.maxNote}]`,
            );
          }
        }
        if (n.layerId === 'chords') {
          chordSpans.push({ start: step, end: step + Math.ceil(n.durationBeats * 4), note: n.note });
        } else if (n.layerId === 'melody') {
          melodyHits.push({ step, note: n.note, durationBeats: n.durationBeats, harmonyNotes: h.notes, harmonyRoot: h.root });
        }
      }
    }

    // Zero strong/sustained b9 clashes across all 16 scenes
    for (const hit of melodyHits) {
      const pos = hit.step % 16;
      if (!(pos === 0 || pos === 8 || hit.durationBeats >= 0.5)) continue;
      const activeChords = chordSpans.filter(cs => cs.start <= hit.step && cs.end > hit.step).map(cs => cs.note);
      const chordPitches = [...activeChords, ...hit.harmonyNotes];
      const harmonyPcs = new Set(hit.harmonyNotes.map(p => ((p % 12) + 12) % 12));
      const rootPc = ((hit.harmonyRoot % 12) + 12) % 12;
      const pc = ((hit.note % 12) + 12) % 12;
      let hasClash = false;
      if (harmonyPcs.has(pc)) {
        if (pc !== rootPc && chordPitches.some(cn => Math.abs(hit.note - cn) === 1)) hasClash = true;
      } else {
        for (const cn of chordPitches) {
          const cpc = ((cn % 12) + 12) % 12;
          if (((pc - cpc + 12) % 12) === 1 || Math.abs(hit.note - cn) === 1) {
            hasClash = true;
            break;
          }
        }
      }
      assert.equal(hasClash, false, `${scene.id}: strong/sustained b9 clash at step ${hit.step} (melody ${hit.note} vs chords ${JSON.stringify(chordPitches)})`);
    }
  }
});

// ── PILLAR 4: JamEngine Wiring, Presets, Scenes, Randomizer & Minimal EN UI ──

test('Pillar 4: JamEngine wires 5-Bus MixConsole cleanly, clamps/roundtrips ensembleGlue & mixClarity, and sanitizes voiceEngine', async () => {
  const { ctx } = createMockAudioContext();
  const masterGain = ctx.createGain();
  const engine = new JamEngine(createSession('echo-chamber', 42));
  const internal = engine as unknown as {
    audio: { init: () => Promise<AudioContext>; ctx: AudioContext; masterGain: GainNode; getTime: () => number; setVolume: (v: number) => void };
    init: () => Promise<void>;
    rack: EffectsRack;
    ensemble: StereoEnsemble;
    mixConsole: MixConsole;
    padBus: GainNode;
    drums: DrumSynth;
    duck: (time: number) => void;
    synthFor: (layer: ReturnType<typeof createSession>['layers'][number], preview?: boolean) => AmbientSynth;
    secondarySynthFor: (layer: ReturnType<typeof createSession>['layers'][number], preview?: boolean) => AmbientSynth;
  };
  internal.audio = {
    init: async () => ctx,
    ctx,
    masterGain,
    getTime: () => ctx.currentTime,
    setVolume: () => {},
  };

  await internal.init();
  assert.ok(internal.mixConsole instanceof MixConsole, 'JamEngine.init() constructs MixConsole');
  assert.equal(internal.padBus, internal.mixConsole.getPadDuckGain(), 'padBus binds to mixConsole.getPadDuckGain()');
  assert.equal(
    (internal.ensemble.output as unknown as MockAudioNode).connections.includes(internal.rack.inputNode as unknown as MockAudioNode),
    false,
    'JamEngine must NEVER connect ensemble.output directly to rack.inputNode',
  );
  assert.equal(
    (internal.ensemble.output as unknown as MockAudioNode).connections.includes(internal.rack.dryMasterInput as unknown as MockAudioNode),
    true,
    'ensemble.output routes to rack.dryMasterInput via MixConsole',
  );

  // Verify synthFor() & secondarySynthFor() route each role to its dedicated MixConsole stem
  const state = engine.getState();
  const bassSynth = internal.synthFor(state.layers.find(l => l.role === 'bass')!) as unknown as { outputNode: AudioNode };
  const droneSynth = internal.synthFor(state.layers.find(l => l.role === 'drone')!) as unknown as { outputNode: AudioNode };
  const chordSynth = internal.synthFor(state.layers.find(l => l.role === 'chords')!) as unknown as { outputNode: AudioNode };
  const chordBSynth = internal.secondarySynthFor(state.layers.find(l => l.role === 'chords')!) as unknown as { outputNode: AudioNode };
  const melSynth = internal.synthFor(state.layers.find(l => l.role === 'melody')!) as unknown as { outputNode: AudioNode };
  assert.equal(bassSynth.outputNode, internal.mixConsole.bassInput);
  assert.equal(droneSynth.outputNode, internal.mixConsole.droneInput);
  assert.equal(chordSynth.outputNode, internal.mixConsole.chordInput);
  assert.equal(chordBSynth.outputNode, internal.mixConsole.chordInput);
  assert.equal(melSynth.outputNode, internal.mixConsole.melodyInput);

  // Verify JamEngine.duck() drives MixConsole.duckKick() (both bass & pads)
  const bassGain = internal.mixConsole.bassDuckGain.gain as unknown as MockAudioParam;
  const padGain = internal.mixConsole.padDuckGain.gain as unknown as MockAudioParam;
  const bassCount = bassGain.events.length;
  const padCount = padGain.events.length;
  internal.duck(1.5);
  assert.ok(bassGain.events.length > bassCount, 'JamEngine.duck() ducks bassDuckGain');
  assert.ok(padGain.events.length > padCount, 'JamEngine.duck() ducks padDuckGain');

  // setEnsembleGlue & setMixClarity clamping + validateSession roundtrip
  engine.setEnsembleGlue(1.8);
  assert.equal(engine.getState().ensembleGlue, 1);
  engine.setEnsembleGlue(-0.4);
  assert.equal(engine.getState().ensembleGlue, 0);
  engine.setEnsembleGlue(0.64);
  assert.equal(engine.getState().ensembleGlue, 0.64);

  engine.setMixClarity(2.2);
  assert.equal(engine.getState().mixClarity, 1);
  engine.setMixClarity(-1);
  assert.equal(engine.getState().mixClarity, 0);
  engine.setMixClarity(0.83);
  assert.equal(engine.getState().mixClarity, 0.83);
  assert.equal(internal.mixConsole.getState().mixClarity, 0.83, 'setMixClarity updates MixConsole live');

  const roundtripped = validateSession(engine.saveSession());
  assert.equal(roundtripped.ensembleGlue, 0.64);
  assert.equal(roundtripped.mixClarity, 0.83);

  // Legacy session without ensembleGlue / mixClarity receives scene defaults
  const legacy = createSession('subterranean-pulse', 9);
  delete (legacy as Partial<typeof legacy>).ensembleGlue;
  delete (legacy as Partial<typeof legacy>).mixClarity;
  const upgraded = validateSession(legacy);
  assert.ok(upgraded.ensembleGlue !== undefined && upgraded.ensembleGlue >= 0.7 && upgraded.ensembleGlue <= 0.95);
  assert.ok(upgraded.mixClarity !== undefined && upgraded.mixClarity >= 0.65 && upgraded.mixClarity <= 0.95);

  // Calibrated ROLE_GAIN sanity
  assert.equal(ROLE_GAIN.bass, 1.12);
  assert.equal(ROLE_GAIN.melody, 1.18);
  assert.equal(ROLE_GAIN.chords, 1.05);
  assert.equal(ROLE_GAIN.chords_b, 0.74);

  // sanitizeAudioPatch & sanitizePinnedParams with 'voiceEngine'
  for (const ve of SYNTH_VOICE_ENGINES) {
    assert.equal(sanitizeAudioPatch({ voiceEngine: ve }).voiceEngine, ve);
  }
  assert.throws(() => sanitizeAudioPatch({ voiceEngine: 'invalidEngine' }), /Ungültige Klang-Engine/);

  const pins = sanitizePinnedParams(
    ['sound:chords:voiceEngine', 'sound:bass:voiceEngine', 'drum:kick:voiceEngine', 'sound:melody:voiceEngine'],
    state,
  );
  assert.deepEqual(pins, ['sound:chords:voiceEngine', 'sound:bass:voiceEngine', 'sound:melody:voiceEngine']);
});

test('Pillar 4: All 39 tonal presets tagged with valid voiceEngine & all 16 scenes tuned with subby bass and zero artist names', () => {
  assert.equal(INSTRUMENT_PRESETS.length, 65);
  const tonalPresets = INSTRUMENT_PRESETS.filter(p => p.role !== 'drum');
  assert.equal(tonalPresets.length, 39, 'Expected 39 tonal instrument presets');

  for (const preset of tonalPresets) {
    const ve = preset.settings.audioPatch?.voiceEngine;
    assert.ok(
      ve && (SYNTH_VOICE_ENGINES as readonly string[]).includes(ve) && ve !== 'auto',
      `Tonal preset ${preset.id} must specify an explicit non-auto voiceEngine (got ${ve})`,
    );
    if (preset.role === 'bass') {
      assert.equal(ve, 'pureSubMono', `Bass preset ${preset.id} must use pureSubMono`);
    }
  }

  const FORBIDDEN_ARTIST_BRAND =
    /\b(rhodes|fender|juno|prophet|moog|roland|cbl|carbon\s+based|ascendant|kupla|no\s+spirit|aes\s+dana|ultimae|asura|s1gns|solar\s+fields|brian\s+eno|eno|jon\s+hopkins|max\s+cooper|nils|frahm|cell|spotify|dilla|chilledcow|steve\s+reich|autechre|jaco|motown|vangelis|koan|olafur|ólafur|arnalds)\b/i;

  assert.equal(SCENES.length, 16);
  for (const scene of SCENES) {
    assert.equal(FORBIDDEN_ARTIST_BRAND.test(scene.name), false, `Scene name brand/artist leak: ${scene.name}`);
    assert.equal(FORBIDDEN_ARTIST_BRAND.test(scene.description), false, `Scene description brand/artist leak: ${scene.description}`);

    const s = createSession(scene.id, 142857);
    assert.ok(typeof s.ensembleGlue === 'number' && s.ensembleGlue >= 0.72 && s.ensembleGlue <= 0.92, `${scene.id} ensembleGlue=${s.ensembleGlue}`);
    assert.ok(typeof s.mixClarity === 'number' && s.mixClarity >= 0.65 && s.mixClarity <= 0.90, `${scene.id} mixClarity=${s.mixClarity}`);

    const bass = s.layers.find(l => l.role === 'bass')!;
    const renderedBass = ambientPatch(bass, s, 0);
    assert.equal(renderedBass.voiceEngine, 'pureSubMono', `${scene.id} bass must resolve to pureSubMono`);
    assert.ok(renderedBass.osc1Wave === 'sine' || renderedBass.osc1Wave === 'triangle', `${scene.id} bass wave must be sine/triangle`);
    assert.ok(renderedBass.filterCutoff <= 310, `${scene.id} bass cutoff must be <= 310 Hz (got ${renderedBass.filterCutoff})`);
  }

  // glacier-chapel showcases bowedFormant strings & cello
  const glacier = createSession('glacier-chapel', 142857);
  assert.equal(ambientPatch(glacier.layers.find(l => l.role === 'chords')!, glacier, 0).voiceEngine, 'bowedFormant');
  assert.equal(ambientPatch(glacier.layers.find(l => l.role === 'drone')!, glacier, 0).voiceEngine, 'bowedFormant');
});

test('Pillar 4: 30-run radicalRandomize() coherence stress test (unified groove, complementary timbres, subby mono bass)', () => {
  const engine = new JamEngine(createSession('subterranean-pulse', 101));
  const padChordTimbres = new Set<Timbre>(['warm', 'wash', 'solina', 'strings', 'shimmer', 'dub', 'root', 'organ', 'air']);

  for (let run = 0; run < 30; run++) {
    engine.radicalRandomize();
    const st = engine.getState();

    // Session validates cleanly
    const validated = validateSession(structuredClone(st));
    assert.equal(validated.ensembleGlue, st.ensembleGlue);
    assert.equal(validated.mixClarity, st.mixClarity);

    // Coherent studio intelligence ranges & atmosphere loudness cap
    assert.ok((st.ensembleGlue ?? 0) >= 0.72 && (st.ensembleGlue ?? 0) <= 0.92, `run ${run} ensembleGlue=${st.ensembleGlue}`);
    assert.ok((st.mixClarity ?? 0) >= 0.68 && (st.mixClarity ?? 0) <= 0.88, `run ${run} mixClarity=${st.mixClarity}`);
    assert.ok((st.atmosphere?.level ?? 0) <= 0.10, `run ${run} atmosphere level <= 0.10`);

    // Unified groove family across all drum tracks (optional single ambient polymetric accent)
    const drumLayers = st.layers.filter(l => l.role === 'drum');
    const algos = drumLayers.map(d => d.settings.rhythmAlgorithm);
    const uniqueAlgos = new Set(algos);
    if (st.style === 'ambient') {
      assert.ok(uniqueAlgos.size <= 2, `run ${run} ambient drums fragmented: ${[...uniqueAlgos].join(', ')}`);
      if (uniqueAlgos.size === 2) {
        assert.ok(uniqueAlgos.has('polymetric'), `run ${run} ambient 2nd algo must be polymetric accent`);
        assert.equal(algos.filter(a => a === 'polymetric').length, 1, `run ${run} at most one polymetric accent drum`);
      }
    } else {
      assert.equal(uniqueAlgos.size, 1, `run ${run} ${st.style} drums must share 1 unified groove family (got ${[...uniqueAlgos].join(', ')})`);
    }

    // Spectrally complementary chord & melody timbres
    const chords = st.layers.find(l => l.role === 'chords')!;
    const melody = st.layers.find(l => l.role === 'melody')!;
    assert.notEqual(chords.settings.timbre, melody.settings.timbre, `run ${run} chord & melody must not share timbre ${chords.settings.timbre}`);
    if (padChordTimbres.has(chords.settings.timbre)) {
      assert.ok(
        (['bell', 'glass', 'keys', 'celeste'] as Timbre[]).includes(melody.settings.timbre),
        `run ${run} pad chord (${chords.settings.timbre}) should pair with articulate melody (got ${melody.settings.timbre})`,
      );
    }

    // Guaranteed subby mono bass
    const bass = st.layers.find(l => l.role === 'bass')!;
    assert.equal(bass.settings.audioPatch?.voiceEngine, 'pureSubMono', `run ${run} bass must use pureSubMono`);
    assert.ok(
      bass.settings.audioPatch?.osc1Wave === 'sine' || bass.settings.audioPatch?.osc1Wave === 'triangle',
      `run ${run} bass osc1Wave must be sine/triangle`,
    );
    assert.ok((bass.settings.audioPatch?.filterCutoff ?? 999) <= 285, `run ${run} raw bass cutoff <= 285 Hz`);
    assert.equal(bass.settings.audioPatch?.voiceSpread, 0, `run ${run} bass voiceSpread must be 0 (mono)`);
    const renderedBass = ambientPatch(bass, st, 0);
    assert.ok(renderedBass.filterCutoff <= 310, `run ${run} rendered bass cutoff <= 310 Hz (got ${renderedBass.filterCutoff})`);

    // Generates valid preview notes with zero crashes
    const preview = generatePreview(st, 4);
    assert.ok(preview.notes.length > 0, `run ${run} preview must produce notes`);
  }
});

test('Pillar 4: Studio Intelligence & Voice Engine Minimal EN labels have zero German leaks and zero artist/brand names', () => {
  const FORBIDDEN_EN =
    /[äöüÄÖÜß]|\b(rhodes|fender|juno|prophet|moog|roland|cbl|carbon\s+based|ascendant|s1gns|asura|aes\s+dana|kupla|no\s+spirit|ultimae|frahm|hopkins|solar\s+fields|brian\s+eno|eno|max\s+cooper|nils|autechre|steve\s+reich|dilla|chilledcow|spotify|vangelis|koan|olafur|ólafur|arnalds|intelligenz|klarheit|steuert|schwebend|klangwelt|takte|und|mit|für|auf|aus|einem|einer|eine|klang|makro|spur|spuren|effekte|filzklavier|streicher|zupf)\b/i;
  const FORBIDDEN_BRAND_ANYWHERE = /\b(rhodes|fender|juno|prophet|moog|roland|korg|yamaha|steinway)\b/i;

  const testDir = path.dirname(fileURLToPath(import.meta.url));

  // 1) LayoutShared.tsx: StudioIntelligenceControls defaults & Minimal EN meta
  const layoutSharedSrc = fs.readFileSync(path.resolve(testDir, '../components/layouts/LayoutShared.tsx'), 'utf8');
  assert.match(layoutSharedSrc, /export const DEFAULT_ENSEMBLE_GLUE = 0\.78;/);
  assert.match(layoutSharedSrc, /export const DEFAULT_MIX_CLARITY = 0\.75;/);
  const metaMatch = layoutSharedSrc.match(/export function getStudioIntelligenceMeta[\s\S]*?return \{([\s\S]*?)\n  \};/);
  assert.ok(metaMatch, 'Expected getStudioIntelligenceMeta in LayoutShared.tsx');
  const enMetaStrings = [...metaMatch[1].matchAll(/min\s*\?\s*'([^']+)'/g)].map(m => m[1]);
  assert.ok(enMetaStrings.includes('Ensemble Glue'), 'Expected Minimal EN label "Ensemble Glue"');
  assert.ok(enMetaStrings.includes('Mix Clarity'), 'Expected Minimal EN label "Mix Clarity"');
  assert.ok(enMetaStrings.length >= 4, 'Expected Minimal EN labels & tooltips for both Studio Intelligence sliders');
  for (const text of enMetaStrings) {
    assert.equal(FORBIDDEN_EN.test(text), false, `LayoutShared Minimal EN leaked German/brand term: "${text}"`);
  }
  const studioGroupLabels = [...layoutSharedSrc.matchAll(/aria-label=\{min \? '([^']+)'/g)].map(m => m[1]);
  assert.ok(studioGroupLabels.length >= 2, 'Expected Minimal EN aria-labels on StudioIntelligenceControls');
  for (const text of studioGroupLabels) {
    assert.equal(FORBIDDEN_EN.test(text), false, `LayoutShared aria-label leaked German/brand term: "${text}"`);
  }

  // 2) EssentialMasterBar.tsx: Studio controls wired in both Audio/Both & MIDI strips with clean EN aria-label
  const masterBarSrc = fs.readFileSync(path.resolve(testDir, '../components/jam/EssentialMasterBar.tsx'), 'utf8');
  assert.ok(masterBarSrc.includes('<StudioIntelligenceControls session={session} edition={uiEdition} variant="bar" hideMixClarity />'));
  assert.ok(masterBarSrc.includes('<StudioIntelligenceControls session={session} edition={uiEdition} variant="bar" />'));
  assert.ok(masterBarSrc.includes("uiEdition === 'minimal' ? 'Master Volume & Studio Controls'"));
  assert.equal(FORBIDDEN_EN.test('Master Volume & Studio Controls'), false);

  // 3) SoundLab.tsx: VOICE_ENGINE_LABELS & Voice Engine spec have zero German leaks in EN and zero brand names anywhere
  const soundLabSrc = fs.readFileSync(path.resolve(testDir, '../components/jam/SoundLab.tsx'), 'utf8');
  const labelsMatch = soundLabSrc.match(/const VOICE_ENGINE_LABELS[\s\S]*?=\s*\{([\s\S]*?)\};/);
  assert.ok(labelsMatch, 'Expected VOICE_ENGINE_LABELS definition in SoundLab.tsx');
  assert.ok(soundLabSrc.includes("{ key: 'voiceEngine', label: 'Synthese-Engine', enLabel: 'Voice Engine' }"));

  const enValues = [...labelsMatch[1].matchAll(/en:\s*'([^']+)'/g)].map(m => m[1]);
  const deValues = [...labelsMatch[1].matchAll(/de:\s*'([^']+)'/g)].map(m => m[1]);
  assert.equal(enValues.length, SYNTH_VOICE_ENGINES.length, 'Every SynthVoiceEngine must define an EN label');
  assert.equal(deValues.length, SYNTH_VOICE_ENGINES.length, 'Every SynthVoiceEngine must define a DE label');

  for (const label of enValues) {
    assert.equal(FORBIDDEN_EN.test(label), false, `SoundLab VOICE_ENGINE_LABELS EN leaked German/brand term: "${label}"`);
  }
  for (const label of deValues) {
    assert.equal(FORBIDDEN_BRAND_ANYWHERE.test(label), false, `SoundLab VOICE_ENGINE_LABELS DE leaked brand name: "${label}"`);
  }
});
