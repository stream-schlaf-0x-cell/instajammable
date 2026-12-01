import { SYNTH_VOICE_ENGINES, type AmbientSynthParams, type DrumVoiceParams, type EffectsParams, type StepContext, type MusicalScale, type SynthVoiceEngine } from '../../types';
import { TIMBRES, CHORD_PATTERNS, CHORD_PACES, CHORD_TEXTURES, DRUM_MODELS, DRONE_STYLES, MELODY_STYLES, BASS_STYLES, RHYTHM_ALGORITHMS, VOICING_FAMILIES, MIDI_FEEL_MODES, type ChaosMode, type DrumModel, type DroneStyle, type MelodyStyle, type BassStyle, type RhythmAlgorithm, type VoicingFamily, type MidiFeelMode, type ChordPattern, type ChordPace, type ChordLoopMode, type ChordTexture, type MidiInputMode, type CustomMotifNote, type JamEvent, type JamLayer, type JamPosition, type JamSession, type LayerSettings, type MacroName, type MidiClip, type ClipTempo, type ClipRawEvent, type ArrangementSection, type DrumVoice, type SequenceBlock, type SequencerPosition, type Timbre, type CustomMacro, type CustomMacroTarget, type EffectChainMode, type EffectChainSettings, type EffectModuleId, type EffectModuleConfig, type AtmosphereKind, type JamStyle } from '../../types/jam';
import { MasterAudio } from '../audio/audioContext';
import { AmbientSynth } from '../audio/ambientSynth';
import { DrumSynth } from '../audio/drumSynth';
import { EffectsRack } from '../audio/effects';
import { StereoEnsemble } from '../audio/ensemble';
import { MixConsole } from '../audio/mixConsole';
import { AtmosphereBed } from '../audio/atmosphere';
import { AudioRecorder } from '../audio/recorder';
import { MusicalClock } from '../clock';
import { WebMidiManager } from '../midi/webMidi';
import { isNativePlugin, onHostLoadState, onHostTransport, registerSessionStateProvider, sendNativeSessionState, type HostTransportState } from '../../native/nativeBridge';
import { PRNG } from '../prng';
import { ModulationMatrix, type ModulationOffsets, type ModulationSources } from '../modulation/modMatrix';
import { mergeAudioPatch, sanitizeAtmosphere, sanitizeAudioPatch, sanitizeDrumPatch, sanitizeEffectsPatch, sanitizeFlow, sanitizeModRoutes, sanitizePinnedParams, EFFECT_PATCH_RANGES } from './sound';
import { createSession, getSceneEffects } from './scenes';
import { validateClip } from './storage';
import { JamComposer, captureNotes, chordSuffix, clamp, clipEventsAtStep, harmonySlotAt, scaleNote, SCALE_INTERVALS, streamSeed, type Harmony, type PlannedNote } from './music';
import { findRhythmPreset } from './rhythms';
import { createDefaultSequence, createSceneSequence, findSequenceTemplate, SEQUENCE_TEMPLATES } from './sequencer';
import { findSoundscapePreset, SOUNDSCAPE_PRESETS } from './soundscapes';
import { DEFAULT_EFFECT_MODULES, DEFAULT_WORKSPACE_MODULES, INITIAL_CUSTOM_MACROS, TARGET_PARAM_OPTIONS, WORKSPACE_PRESETS, findParamOption, EQ_PRESETS } from './customMacros';
import {
  INSTRUMENT_PRESETS,
  getInstrumentPresets,
  getInstrumentPresetById,
  detectActiveInstrumentPreset,
  applyInstrumentPreset as applyPresetToSession,
  cycleInstrumentPreset as cyclePresetInSession,
  randomizeInstrumentPreset as randomizePresetInSession,
  type InstrumentPreset
} from './instrumentPresets';
export { SCENES } from './scenes';
export { SOUNDSCAPE_PRESETS, findSoundscapePreset };
export { SEQUENCE_TEMPLATES, findSequenceTemplate, createDefaultSequence, createSceneSequence };
export { DEFAULT_EFFECT_MODULES, DEFAULT_WORKSPACE_MODULES, INITIAL_CUSTOM_MACROS, TARGET_PARAM_OPTIONS, WORKSPACE_PRESETS, findParamOption, EQ_PRESETS };
export { INSTRUMENT_PRESETS, getInstrumentPresets, getInstrumentPresetById, detectActiveInstrumentPreset, type InstrumentPreset };

interface TimingAnchor { beat: number; audioTime: number; bpm: number; harmony: Harmony }
const clone = <T>(value: T): T => structuredClone(value);
const nowPerf = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
const drumLayer = (note: number): string => [35, 36].includes(note) ? 'kick' : [38, 40].includes(note) ? 'snare' : [42, 44, 46].includes(note) ? 'hihat' : 'perc';
const id = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const rootPitchName = (midi: number) => NOTE_NAMES[((Math.round(midi) % 12) + 12) % 12];
export const DRUM_LAYER_IDS = new Set(['kick', 'snare', 'hihat', 'perc']);
export interface ArrangementMixEntry {
  gain: number;
  targetGain: number;
  densityOffset: number;
}
const ARRANGEMENT_SECTION_MIX: Record<ArrangementSection, Record<string, { targetGain: number; densityOffset: number }>> = {
  chorus: {
    kick: { targetGain: 1.0, densityOffset: 0 },
    snare: { targetGain: 1.0, densityOffset: 0 },
    hihat: { targetGain: 1.0, densityOffset: 0 },
    perc: { targetGain: 1.0, densityOffset: 0 },
    bass: { targetGain: 1.0, densityOffset: 0 },
    chords: { targetGain: 1.0, densityOffset: 0.18 },
    melody: { targetGain: 1.0, densityOffset: 0.20 },
    drone: { targetGain: 0.90, densityOffset: 0 },
  },
  buildup: {
    kick: { targetGain: 0, densityOffset: 0 },
    snare: { targetGain: 1.0, densityOffset: 0.20 },
    hihat: { targetGain: 1.0, densityOffset: 0.25 },
    perc: { targetGain: 1.0, densityOffset: 0.25 },
    bass: { targetGain: 0.70, densityOffset: 0 },
    chords: { targetGain: 0.85, densityOffset: 0 },
    melody: { targetGain: 0, densityOffset: 0 },
    drone: { targetGain: 0.80, densityOffset: 0 },
  },
  groove: {
    kick: { targetGain: 1.0, densityOffset: 0 },
    snare: { targetGain: 1.0, densityOffset: 0 },
    hihat: { targetGain: 1.0, densityOffset: 0 },
    perc: { targetGain: 0.80, densityOffset: 0 },
    bass: { targetGain: 1.0, densityOffset: 0 },
    chords: { targetGain: 0.90, densityOffset: 0 },
    melody: { targetGain: 0.80, densityOffset: -0.08 },
    drone: { targetGain: 0.85, densityOffset: 0 },
  },
  breakdown: {
    kick: { targetGain: 0, densityOffset: 0 },
    snare: { targetGain: 0, densityOffset: 0 },
    hihat: { targetGain: 0.30, densityOffset: -0.35 },
    perc: { targetGain: 0.40, densityOffset: -0.30 },
    bass: { targetGain: 0.50, densityOffset: -0.25 },
    chords: { targetGain: 1.0, densityOffset: 0 },
    melody: { targetGain: 0.60, densityOffset: -0.25 },
    drone: { targetGain: 1.0, densityOffset: 0 },
  },
  silent: {
    kick: { targetGain: 0, densityOffset: 0 },
    snare: { targetGain: 0, densityOffset: 0 },
    hihat: { targetGain: 0, densityOffset: 0 },
    perc: { targetGain: 0, densityOffset: 0 },
    bass: { targetGain: 0, densityOffset: 0 },
    chords: { targetGain: 0.45, densityOffset: -0.45 },
    melody: { targetGain: 0, densityOffset: 0 },
    drone: { targetGain: 1.0, densityOffset: 0 },
  },
};
export const DEFAULT_LAYER_CHANNELS: Record<string, number> = {
  drone: 1, chords: 2, bass: 3, melody: 4, kick: 5, snare: 6, hihat: 7, perc: 8,
};
export const LEGACY_LAYER_CHANNELS: Record<string, number> = {
  drone: 1, chords: 1, bass: 3, melody: 2, kick: 10, snare: 10, hihat: 10, perc: 10,
};

function defaultVoiceEngineFor(role: JamLayer['role'], timbre: Timbre): SynthVoiceEngine {
  if (role === 'bass') return 'pureSubMono';
  if (timbre === 'celeste') return 'feltKeys';
  if (timbre === 'keys' || timbre === 'bell' || timbre === 'glass') return 'fmTine';
  if (timbre === 'strings') return 'bowedFormant';
  return 'analogEnsemble';
}

export function ambientPatch(layer: JamLayer, session: JamSession, beat = 0, cutoffOffset = 0, timbreOverride?: Timbre): AmbientSynthParams {
  const timbre = timbreOverride || layer.settings.timbre; const bass = layer.role === 'bass'; const pluck = timbre === 'keys' || timbre === 'bell' || timbre === 'celeste';
  const movement = layer.locked || layer.frozen ? 0 : session.macros.movement;
  const drift = session.evolving ? Math.sin(beat / 37 + layer.id.length + (timbreOverride ? 1.7 : 0)) * movement : 0;
  const warmth = session.macros.warmth;
  const defaultVoiceEngine = defaultVoiceEngineFor(layer.role, timbre);
  const base: AmbientSynthParams = { rootNote: session.root, scale: session.scale,
    voiceEngine: defaultVoiceEngine,
    osc1Wave: timbre === 'strings' || timbre === 'solina' ? 'sawtooth' : timbre === 'bell' ? 'sine' : timbre === 'keys' || timbre === 'celeste' ? 'triangle' : 'sine',
    osc2Wave: timbre === 'strings' || timbre === 'solina' ? 'sawtooth' : 'triangle', osc3Wave: timbre === 'air' || timbre === 'bell' || timbre === 'shimmer' ? 'sine' : 'triangle',
    detuneSpread: bass ? 2.5 : timbre === 'strings' || timbre === 'solina' ? 14 : timbre === 'air' || timbre === 'shimmer' ? 10 : 4 + movement * 4,
    subLevel: bass ? 0.38 : timbre === 'warm' ? 0.14 : 0,
    filterCutoff: bass ? 260 : clamp((timbre === 'air' ? 3400 : timbre === 'bell' ? 5200 : timbre === 'shimmer' ? 3800 : 2500) * (1 - warmth * 0.65) * (1 + drift * 0.35), 180, 6000),
    filterResonance: 0.72, filterEnvAmount: pluck ? 0.28 : 0.08,
    attack: bass ? 0.010 : pluck ? 0.015 : timbre === 'air' ? 0.65 : 1.1,
    decay: pluck ? 0.75 : 2.1, sustain: bass ? 0.78 : pluck ? 0.25 : 0.74,
    release: bass ? 0.24 : pluck ? 0.75 : 1.5 + session.macros.space * 1.2,
    lfoRate: bass ? 0.25 : 0.065 + movement * 0.09, lfoDepth: bass ? 0.05 : 0.07 + movement * 0.12,
    driftAmount: bass ? 0.12 : movement * 0.12, voiceSpread: bass ? 0 : layer.role === 'melody' ? 0.38 : 0.65,
    volume: bass ? 0.78 : timbre === 'bell' ? 0.45 : 0.48,
  };

  if (bass) {
    if (session.style === 'lofi') {
      // Warm, subby lo-fi bass: smooth triangle fundamental, sine body & sub weight without mid buzz
      Object.assign(base, {
        osc1Wave: 'triangle', osc2Wave: 'sine', osc3Wave: 'sine',
        detuneSpread: 1.8, subLevel: 0.42 + warmth * 0.08,
        filterCutoff: clamp(275 * (1 - warmth * 0.22) * (1 + drift * 0.14), 135, 300),
        filterResonance: 0.92, filterEnvAmount: 0.18,
        attack: 0.012, decay: 0.55, sustain: 0.82, release: 0.28,
        lfoRate: 0.25 + movement * 0.12, lfoDepth: 0.04 + movement * 0.04,
        driftAmount: 0.12, voiceSpread: 0, volume: 0.78,
      });
    } else if (session.style === 'techno') {
      Object.assign(base, {
        osc1Wave: 'triangle', osc2Wave: 'sine', osc3Wave: 'sine',
        detuneSpread: 1.4, subLevel: 0.40,
        filterCutoff: clamp(245 * (1 - warmth * 0.24) * (1 + drift * 0.16), 125, 295),
        filterResonance: 0.90, filterEnvAmount: 0.16,
        attack: 0.010, decay: 0.40, sustain: 0.72, release: 0.18,
        lfoRate: 0, lfoDepth: 0, driftAmount: 0.04, voiceSpread: 0, volume: 0.76,
      });
    } else {
      // Deep organic ambient sub-bass
      Object.assign(base, {
        osc1Wave: 'sine', osc2Wave: 'triangle', osc3Wave: 'sine',
        detuneSpread: 1.0, subLevel: 0.40,
        filterCutoff: clamp(240 * (1 - warmth * 0.25) * (1 + drift * 0.14), 120, 290),
        filterResonance: 0.78, filterEnvAmount: 0.08,
        attack: 0.026, decay: 1.2, sustain: 0.86, release: 0.48,
        lfoRate: 0.12 + movement * 0.08, lfoDepth: 0.03 + movement * 0.04,
        driftAmount: 0.07, voiceSpread: 0, volume: 0.76,
      });
    }
  } else if (timbre === 'warm') {
    // Juno-60 / Prophet-5 warm analog poly-pad (CBL / Aes Dana foundation)
    Object.assign(base, {
      osc1Wave: 'sawtooth', osc2Wave: 'triangle', osc3Wave: 'sine',
      detuneSpread: 11 + movement * 4, subLevel: 0.14,
      filterCutoff: clamp(1950 * (1 - warmth * 0.45) * (1 + drift * 0.22), 320, 4400),
      filterResonance: 0.78, filterEnvAmount: 0.20,
      attack: 1.35, decay: 2.6, sustain: 0.84, release: 4.4 + session.macros.space * 2.6,
      lfoRate: 0.11 + movement * 0.08, lfoDepth: 0.13 + movement * 0.09,
      driftAmount: 0.18 + movement * 0.10, voiceSpread: 0.86, volume: 0.44
    });
  } else if (timbre === 'keys') {
    // Fender Rhodes Mark I & warm felt electric piano
    Object.assign(base, {
      osc1Wave: 'triangle', osc2Wave: 'sine', osc3Wave: 'sine',
      detuneSpread: 4.5 + movement * 2.0, subLevel: 0.10,
      filterCutoff: clamp(1750 * (1 - warmth * 0.42) * (1 + drift * 0.18), 420, 3800),
      filterResonance: 0.70, filterEnvAmount: 0.26,
      attack: 0.012, decay: 1.85, sustain: 0.38, release: 2.2 + session.macros.space * 1.6,
      lfoRate: 0.16 + movement * 0.10, lfoDepth: 0.09 + movement * 0.07,
      driftAmount: 0.14, voiceSpread: 0.74, volume: 0.46
    });
  } else if (timbre === 'bell') {
    // Crystalline CBL / S1gns Of L1fe glass marimba & ethereal bell
    Object.assign(base, {
      osc1Wave: 'sine', osc2Wave: 'triangle', osc3Wave: 'sine',
      detuneSpread: 7 + movement * 3, subLevel: 0.04,
      filterCutoff: clamp(3900 * (1 - warmth * 0.40) * (1 + drift * 0.22), 680, 6200),
      filterResonance: 0.76, filterEnvAmount: 0.36,
      attack: 0.014, decay: 2.2, sustain: 0.28, release: 3.6 + session.macros.space * 2.4,
      lfoRate: 0.10 + movement * 0.07, lfoDepth: 0.10 + movement * 0.08,
      driftAmount: 0.16, voiceSpread: 0.78, volume: 0.40
    });
  } else if (timbre === 'solina') {
    // 70s Solina String Ensemble / Eminent 310 Unique (Cell / Asura / CBL aesthetic):
    // Sawtooth waveforms, bucket-brigade chorus detune, tape warmth, silky roll-off.
    Object.assign(base, {
      osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', osc3Wave: 'triangle',
      detuneSpread: 16 + movement * 5, subLevel: 0.12,
      filterCutoff: clamp(2200 * (1 - warmth * 0.45) * (1 + drift * 0.20), 380, 4800),
      filterResonance: 0.78, filterEnvAmount: 0.22,
      attack: 1.4, decay: 2.8, sustain: 0.88, release: 4.8 + session.macros.space * 2.8,
      lfoRate: 0.18 + movement * 0.10, lfoDepth: 0.14 + movement * 0.10,
      driftAmount: 0.22 + movement * 0.12, voiceSpread: 0.95, volume: 0.44
    });
  } else if (timbre === 'shimmer') {
    // Upper-register crystalline shimmer pad with wide stereo breath (S1gns Of L1fe / Spotify Ambient)
    Object.assign(base, {
      osc1Wave: 'sine', osc2Wave: 'triangle', osc3Wave: 'sawtooth',
      detuneSpread: 14 + movement * 6, subLevel: 0.03,
      filterCutoff: clamp(3800 * (1 - warmth * 0.35) * (1 + drift * 0.25), 650, 7200),
      filterResonance: 0.75, filterEnvAmount: 0.26,
      attack: 1.2, decay: 2.6, sustain: 0.82, release: 5.6 + session.macros.space * 3.6,
      lfoRate: 0.09 + movement * 0.08, lfoDepth: 0.16 + movement * 0.10,
      driftAmount: 0.25 + movement * 0.15, voiceSpread: 0.96, volume: 0.40
    });
  } else if (timbre === 'celeste') {
    // Warm felt acoustic piano / celesta hybrid: tactile pluck, warm bell sustain (Kupla / Ólafur Arnalds)
    Object.assign(base, {
      osc1Wave: 'triangle', osc2Wave: 'sine', osc3Wave: 'triangle',
      detuneSpread: 6, subLevel: 0.06,
      filterCutoff: clamp(2600 * (1 - warmth * 0.45) * (1 + drift * 0.20), 450, 4600),
      filterResonance: 0.72, filterEnvAmount: 0.32,
      attack: 0.016, decay: 2.4, sustain: 0.42, release: 4.2 + session.macros.space * 2.4,
      lfoRate: 0.08, lfoDepth: 0.08 + movement * 0.06,
      driftAmount: 0.16, voiceSpread: 0.82, volume: 0.42
    });
  } else if (timbre === 'strings') {
    Object.assign(base, {
      osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', osc3Wave: 'triangle',
      detuneSpread: 18 + movement * 6, subLevel: 0.14,
      filterCutoff: clamp(3000 * (1 - warmth * 0.48) * (1 + drift * 0.22), 400, 5600),
      filterResonance: 0.82, filterEnvAmount: 0.28, attack: 2.2, decay: 3.2, sustain: 0.88,
      release: 5.5 + session.macros.space * 3.5,
      lfoRate: 0.14 + movement * 0.08, lfoDepth: 0.16 + movement * 0.10,
      driftAmount: 0.26 + movement * 0.15, voiceSpread: 0.95, volume: 0.46
    });
  } else if (!bass && timbre === 'wash') Object.assign(base, { osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', osc3Wave: 'triangle', detuneSpread: 12 + movement * 5, subLevel: 0.08,
    filterCutoff: clamp(1750 * (1 - warmth * 0.55) * (1 + drift * 0.25), 280, 4200), filterResonance: 0.74, filterEnvAmount: 0.22, attack: 2.1, decay: 2.6, sustain: 0.84, release: 4.8 + session.macros.space * 2.4,
    lfoRate: 0.06 + movement * 0.06, lfoDepth: 0.15 + movement * 0.12, driftAmount: 0.20 + movement * 0.12, voiceSpread: 0.88, volume: 0.38 });
  else if (!bass && timbre === 'air') Object.assign(base, {
    osc1Wave: 'sine', osc2Wave: 'triangle', osc3Wave: 'sine', detuneSpread: 11 + movement * 5, subLevel: 0.04,
    filterCutoff: clamp(3100 * (1 - warmth * 0.4) * (1 + drift * 0.25), 450, 5800), filterResonance: 0.74, filterEnvAmount: 0.16, attack: 1.8, decay: 2.8, sustain: 0.80, release: 5.0 + session.macros.space * 3,
    lfoRate: 0.07, lfoDepth: 0.12 + movement * 0.08, driftAmount: 0.18, voiceSpread: 0.90, volume: 0.40
  });
  else if (!bass && timbre === 'dub') Object.assign(base, { osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', osc3Wave: 'triangle', detuneSpread: 8, subLevel: 0.12,
    filterCutoff: clamp(860 * (1 - warmth * 0.38) * (1 + drift * 0.28), 240, 2200), filterResonance: 1.48, filterEnvAmount: 0.76, attack: 0.007, decay: 0.34, sustain: 0.10, release: 2.8 + session.macros.space * 1.5,
    lfoRate: 0, lfoDepth: 0, driftAmount: 0.1, voiceSpread: 0.75, volume: 0.46 });
  else if (!bass && timbre === 'root') Object.assign(base, { osc1Wave: 'sawtooth', osc2Wave: 'triangle', osc3Wave: 'sine', detuneSpread: 6 + movement * 3, subLevel: 0.36,
    filterCutoff: clamp(1050 * (1 - warmth * 0.35) * (1 + drift * 0.18), 240, 2400), filterResonance: 0.78, filterEnvAmount: 0.14, attack: 2.6, decay: 3.0, sustain: 0.92, release: 5.5 + session.macros.space * 2.5,
    lfoRate: 0.05 + movement * 0.05, lfoDepth: 0.12 + movement * 0.08, driftAmount: 0.14, voiceSpread: 0.55, volume: 0.48 });
  else if (!bass && timbre === 'glass') Object.assign(base, { osc1Wave: 'sine', osc2Wave: 'triangle', osc3Wave: 'sine', detuneSpread: 11, subLevel: 0,
    filterCutoff: clamp(3200 * (1 - warmth * 0.5) * (1 + drift * 0.25), 650, 5200), filterResonance: 0.76, filterEnvAmount: 0.35, attack: 0.6, decay: 1.6, sustain: 0.55, release: 4.5 + session.macros.space * 2,
    lfoRate: 0.07, lfoDepth: 0.08 + movement * 0.08, driftAmount: 0.2, voiceSpread: 0.84, volume: 0.38 });
  else if (!bass && timbre === 'organ') Object.assign(base, { osc1Wave: 'sine', osc2Wave: 'triangle', osc3Wave: 'triangle', detuneSpread: 5, subLevel: 0.14,
    filterCutoff: clamp(1600 * (1 - warmth * 0.45) * (1 + drift * 0.2), 350, 4000), filterResonance: 0.78, filterEnvAmount: 0.1, attack: 0.12, decay: 0.3, sustain: 0.85, release: 1.4 + session.macros.space,
    lfoRate: 0.12, lfoDepth: 0.08 + movement * 0.08, driftAmount: 0.15, voiceSpread: 0.5, volume: 0.32 });
  const useCustomPatch = !timbreOverride || timbreOverride === layer.settings.timbre;
  const patch = useCustomPatch ? mergeAudioPatch(base, layer.settings.audioPatch) : base;
  if (!patch.voiceEngine || !(SYNTH_VOICE_ENGINES as readonly string[]).includes(patch.voiceEngine)) {
    patch.voiceEngine = defaultVoiceEngine;
  }
  if (useCustomPatch && layer.settings.audioPatch?.filterCutoff !== undefined) {
    const breathFactor = (1 - (warmth - 0.5) * 0.32) * (1 + drift * 0.20);
    patch.filterCutoff = clamp(layer.settings.audioPatch.filterCutoff * breathFactor + cutoffOffset, 20, 18000);
  } else {
    patch.filterCutoff = clamp(patch.filterCutoff + cutoffOffset, 20, 18000);
  }
  return patch;
}
/** Which timbres Evolve may rotate a layer through. Layers whose current timbre is not listed here are left as the user set them. */
export const TIMBRE_PALETTES: Record<'chords' | 'melody', Record<JamSession['style'], JamLayer['settings']['timbre'][]>> = {
  chords: {
    ambient: ['wash', 'glass', 'air', 'organ', 'solina', 'shimmer', 'celeste'],
    techno: ['dub', 'wash', 'glass', 'solina'],
    lofi: ['keys', 'organ', 'wash', 'celeste', 'solina']
  },
  melody: {
    ambient: ['bell', 'keys', 'glass', 'air', 'celeste', 'shimmer'],
    techno: ['bell', 'keys', 'glass', 'shimmer'],
    lofi: ['bell', 'keys', 'glass', 'celeste']
  },
};
export function drumPatch(voice: NonNullable<JamLayer['drumVoice']>, session: JamSession, layer?: JamLayer): DrumVoiceParams {
  const warmth = session.macros.warmth; const lofi = session.style === 'lofi'; const techno = session.style === 'techno';
  const values: Record<typeof voice, DrumVoiceParams> = {
    kick: { pitch: lofi ? 48 : techno ? 46 : 44, decay: lofi ? 0.36 : techno ? 0.5 : 0.4, tone: lofi ? 0.12 : 0.17, drive: lofi ? 0.22 : 0.08, volume: lofi ? 0.84 : 0.75, pan: 0, midiNote: 36 },
    snare: { pitch: lofi ? 168 : 175, decay: lofi ? 0.20 : 0.11, tone: lofi ? 0.26 : 0.22, drive: lofi ? 0.14 : 0, volume: lofi ? 0.64 : 0.52, pan: -0.08, midiNote: 38 },
    hihat: { pitch: lofi ? 38 : 40, decay: lofi ? 0.038 : 0.045, tone: lofi ? 0.06 : 0.08, drive: 0, volume: lofi ? 0.28 : 0.25, pan: 0.2, midiNote: 42 },
    perc: { pitch: lofi ? 54 : 57, decay: lofi ? 0.14 : 0.11, tone: lofi ? 0.18 : 0.25, drive: lofi ? 0.10 : 0, volume: lofi ? 0.44 : 0.42, pan: -0.25, midiNote: 37 },
  };
  const patch = values[voice]; patch.tone *= 1 - warmth * 0.45;
  const custom = layer?.settings.drumPatch; return custom ? { ...patch, ...sanitizeDrumPatch(custom, voice) } : patch;
}

export function effectiveEffects(session: JamSession, offsets?: Partial<ModulationOffsets>): EffectsParams {
  const space = session.macros.space, warmth = session.macros.warmth; const techno = session.style === 'techno', ambient = session.style === 'ambient';
  const chordsLayer = session.layers?.find(l => l.role === 'chords');
  const isStrings = chordsLayer?.settings.timbre === 'strings' || chordsLayer?.settings.timbre === 'solina';
  const base: EffectsParams = { delayTime: clamp(60 / session.bpm, 0.04, 2),
    delayFeedback: techno ? 0.34 + space * 0.34 : ambient ? 0.26 + space * 0.32 : 0.2 + space * 0.3,
    delayMix: space * (techno ? 0.36 : ambient ? 0.24 : 0.14), delayFlutter: warmth * 0.12 + (session.style === 'lofi' ? 0.06 : 0),
    reverbSize: isStrings ? 0.55 + space * 0.42 : 0.4 + space * 0.5,
    reverbDecay: isStrings ? 3.2 + space * 6.5 : (techno ? 2.2 + space * 4.2 : ambient ? 2.4 + space * 5.6 : 1.6 + space * 3.5),
    reverbMix: isStrings ? space * 0.48 : (space * (techno ? 0.3 : ambient ? 0.4 : 0.18)),
    masterDrive: warmth * 0.12 + (session.style === 'lofi' ? 0.04 : 0),
    reverbDamping: isStrings ? 0.45 : (techno ? 0.66 : ambient ? 0.55 : 0.5),
    delayTone: techno ? 0.34 : session.style === 'lofi' ? 0.42 : 0.45 };
  const sceneEffects = getSceneEffects(session.sceneId);
  const withScene = sceneEffects ? { ...base, ...sanitizeEffectsPatch(sceneEffects) } : base;
  const patch = session.effectsPatch ? { ...withScene, ...sanitizeEffectsPatch(session.effectsPatch) } : withScene;
  patch.delayFeedback = clamp(patch.delayFeedback + (offsets?.delayFeedbackOffset || 0), ...EFFECT_PATCH_RANGES.delayFeedback);
  patch.reverbMix = clamp(patch.reverbMix + (offsets?.reverbMixOffset || 0), ...EFFECT_PATCH_RANGES.reverbMix);
  return patch;
}
export function modulationAt(session: JamSession, recent: JamEvent[], beat: number): ModulationOffsets {
  if (!session.modRoutes?.some(route => route.enabled)) return { ambientCutoffOffset: 0, delayFeedbackOffset: 0, reverbMixOffset: 0, drumProbabilityOffset: 0, accentLikelihoodOffset: 0 };
  const drums = recent.filter(e => e.startBeat < beat && e.startBeat >= beat - 4 && session.layers.find(l => l.id === e.layerId)?.role === 'drum');
  const lastDrum = drums.reduce<JamEvent | null>((latest, e) => !latest || e.startBeat > latest.startBeat ? e : latest, null);
  const melodic = session.layers.filter(l => l.role !== 'drum' && !l.muted);
  const soundingNotes = recent.filter(e => e.startBeat <= beat && e.startBeat + e.durationBeats > beat && melodic.some(l => l.id === e.layerId));
  const brightness = melodic.length ? melodic.reduce((sum, layer) => sum + ambientPatch(layer, session, beat).filterCutoff, 0) / melodic.length / 8000 : 0;
  const lastMutation = [...session.changes].reverse().find(c => c.label.startsWith('Variation'));
  const sources: ModulationSources = { drumDensity: clamp(drums.length / 16, 0, 1), rhythmicAccent: lastDrum ? lastDrum.velocity / 127 * Math.exp(-Math.max(0, beat - lastDrum.startBeat) / 0.75) : 0,
    ambientBrightness: clamp(brightness * Math.min(1, soundingNotes.length / 3), 0, 1),
    globalChaos: clamp(Math.max(session.evolving ? session.macros.movement : 0, lastMutation ? Math.exp(-Math.max(0, beat - lastMutation.beat) / 4) : 0), 0, 1) };
  return new ModulationMatrix(session.modRoutes || []).process(sources);
}

export const ROLE_GAIN = {
  drone: 0.90,
  chords: 1.05,
  chords_b: 0.74,
  bass: 1.12,
  melody: 1.18,
  kick: 1.18,
  snare: 1.02,
  hihat: 0.90,
  perc: 0.92,
} as const;

/** Sounding / releasing voice limits. Releasing is generous for pads: cutting a long tail early is audible. */
export function voiceBudget(layer: JamLayer, lowResource: boolean): [number, number] {
  const nativeCap = isNativePlugin();
  const sounding = nativeCap
    ? (layer.role === 'chords' ? 8 : layer.role === 'drone' ? 4 : layer.role === 'bass' ? 2 : 4)
    : (layer.role === 'chords' ? 16 : layer.role === 'drone' ? 6 : layer.role === 'bass' ? 2 : 5);
  const releasing = nativeCap
    ? (layer.role === 'chords' ? 8 : layer.role === 'drone' ? 5 : layer.role === 'bass' ? 3 : 5)
    : (layer.role === 'chords' ? 18 : layer.role === 'drone' ? 8 : 6);
  return lowResource ? [Math.min(sounding, layer.role === 'chords' ? 5 : 3), Math.min(releasing, 4)] : [sounding, releasing];
}

/** Runtime coordinating one musical timeline, bounded generators, audio and MIDI. */
export class JamEngine {
  private static instance: JamEngine | null = null;
  static getInstance(): JamEngine { return this.instance ||= new JamEngine(createSession('subterranean-pulse')); }
  public readonly midi = new WebMidiManager();
  public readonly recorder: AudioRecorder;
  private state: JamSession;
  private audio = MasterAudio.getInstance();
  private clock: MusicalClock | null = null;
  private rack: EffectsRack | null = null;
  private drums: DrumSynth | null = null;
  private mixConsole: MixConsole | null = null;
  private padBus: GainNode | null = null; private ensemble: StereoEnsemble | null = null; private bed: AtmosphereBed | null = null; private lastAtmosphereKey = '';
  private pendingEvolve = false; private pendingBarEvolve = false; private primeLayers: Set<string> | null = null; private primeSoft = false;
  private nextChordCache: { key: string; name: string } | null = null;
  // Flow: runtime-only, never persisted. Offsets are added on top of whatever the user set, then relaxed back.
  private flow = { offset: { movement: 0, density: 0, warmth: 0, space: 0 } as Record<MacroName, number>, target: { movement: 0, density: 0, warmth: 0, space: 0 } as Record<MacroName, number>, drums: 1, drumsTarget: 1, section: -1 };
  private arrangement = {
    current: 'groove' as ArrangementSection,
    auto: false,
    autoBars: 16,
    buildupBarsLeft: 0,
    targetDropBar: 0,
    lastAutoBar: -1,
    sequencerEnabled: true,
    sequencerBlocks: [] as SequenceBlock[],
    sequencerIndex: 0,
    sequencerBarInBlock: 0,
    lastSequencerBar: -1,
  };
  private arrangementMix: Record<string, ArrangementMixEntry> = {};
  private pads = new Map<string, AmbientSynth>();
  private secondaryPads = new Map<string, AmbientSynth>();
  private composer = new JamComposer();
  private events: JamEvent[] = [];
  private tempos: ClipTempo[] = [];
  private controllers: Array<ClipRawEvent & { audioTime: number }> = [];
  private anchors: TimingAnchor[] = [];
  private timeline: TimingAnchor[] = [];
  private eventEnds = new Map<string, number>();
  private listeners = new Set<(state: JamSession) => void>();
  private eventListeners = new Set<(event: JamEvent) => void>();
  private history: JamSession[] = []; private historyIndex = 0;
  private lastHistoryGroup = ''; private lastHistoryAt = 0;
  private running = false; private stoppedBeat = 0; private stepOffset = 0;
  private nextStep = 0; private initialized: Promise<void> | null = null; private startPromise: Promise<void> | null = null;
  private lastNotifySection = -1;
  private override: { clip: MidiClip; originBeat: number } | null = null;
  private pendingOverride: MidiClip | null = null;
  private previewTimer: ReturnType<typeof setInterval> | null = null;
  private previewEndTimer: ReturnType<typeof setTimeout> | null = null;
  private previewActive = false;
  private previewListeners = new Set<(previewing: boolean) => void>();
  private previewDrums: DrumSynth | null = null;
  private previewPads = new Map<string, AmbientSynth>();
  private previewSecondaryPads = new Map<string, AmbientSynth>();
  private auditionSynth: AmbientSynth | null = null;
  private chaosPhase = 0; private lastChaosNotifyAt = 0; private chaosDragging = false;
  private fxBypassSnapshot = new Set<EffectModuleId>();
  private changeCounter = 0; private transportToken = 0; private primeAtNextStep = false; private resumeNotes: PlannedNote[] = [];
  private activeInputNotes = new Map<number, number>();
  private lastHostPlaying: boolean | null = null;

  constructor(initial: JamSession = createSession()) {
    this.state = validateSession(initial);
    if (this.state.midiInputMode === undefined) {
      this.state.midiInputMode = isNativePlugin() ? 'followHarmony' : 'off';
    }
    if (this.state.midiInputPortId === undefined) {
      this.state.midiInputPortId = isNativePlugin() ? 'native-in' : 'all-inputs';
    }
    if (this.state.midiInputTargetLayerId === undefined) {
      this.state.midiInputTargetLayerId = 'chords';
    }
    if (this.state.hostSyncEnabled === undefined) {
      this.state.hostSyncEnabled = true;
    }
    if (isNativePlugin()) {
      this.midi.selectInput(this.state.midiInputPortId ?? 'native-in');
      if (!this.state.globalOutputId) {
        this.state.globalOutputId = 'all-native';
        this.midi.selectOutput('all-native');
      }
    } else {
      this.midi.selectInput(this.state.midiInputPortId ?? 'all-inputs');
    }
    this.composer.harmonyAt(0, this.state);
    this.recorder = new AudioRecorder(() => this.audio.streamDest, () => this.audio.ctx, () => this.audio.analyser);
    if (this.state.sequence && this.state.sequence.length > 0) {
      this.arrangement.sequencerBlocks = clone(this.state.sequence);
    } else {
      this.arrangement.sequencerBlocks = createSceneSequence(this.state.sceneId, this.state.style);
      this.state.sequence = clone(this.arrangement.sequencerBlocks);
    }
    this.arrangement.sequencerEnabled = this.state.sequencerEnabled !== undefined ? !!this.state.sequencerEnabled : true;
    this.state.sequencerEnabled = this.arrangement.sequencerEnabled;
    this.history = [this.snapshot(false)];
    this.midi.onMidiMessage((status, data1, data2) => this.handleIncomingMidiMessage(status, data1, data2));
    onHostTransport((transport) => this.handleHostTransport(transport));
    onHostLoadState((json) => {
      try {
        this.loadSession(JSON.parse(json));
      } catch {
        // Ignore invalid host state payload
      }
    });
    registerSessionStateProvider(() => JSON.stringify(this.saveSession()));
  }
  getState(): JamSession { return clone(this.state); }
  subscribe(listener: (state: JamSession) => void): () => void { this.listeners.add(listener); listener(this.getState()); return () => this.listeners.delete(listener); }
  onPreviewChange(listener: (previewing: boolean) => void): () => void { this.previewListeners.add(listener); listener(this.previewActive); return () => this.previewListeners.delete(listener); }
  private notifyPreview(previewing: boolean): void {
    if (this.previewActive === previewing) return;
    this.previewActive = previewing;
    for (const listener of this.previewListeners) listener(previewing);
  }
  onEvent(listener: (event: JamEvent) => void): () => void { this.eventListeners.add(listener); return () => this.eventListeners.delete(listener); }
  private notify(): void {
    const s = this.getState();
    for (const listener of this.listeners) listener(s);
    if (isNativePlugin()) {
      sendNativeSessionState(() => JSON.stringify(this.saveSession()));
    }
  }
  private addChange(label: string, beat = this.getPosition().beat): void {
    this.state.changes.push({ id: `change-${++this.changeCounter}`, beat, label });
    if (this.state.changes.length > 30) this.state.changes.shift();
  }
  private remember(group = ''): void {
    const now = nowPerf(); const coalesce = group && group === this.lastHistoryGroup && now - this.lastHistoryAt < 400 && this.historyIndex === this.history.length - 1 && this.history.length > 1;
    this.history = this.history.slice(0, this.historyIndex + 1); if (coalesce) this.history[this.historyIndex] = this.snapshot(false); else this.history.push(this.snapshot(false));
    if (this.history.length > 60) this.history.shift(); this.historyIndex = this.history.length - 1; this.lastHistoryGroup = group; this.lastHistoryAt = now;
  }
  private currentAnchor(): TimingAnchor | undefined {
    const time = this.audio.getTime(); let anchor: TimingAnchor | undefined;
    for (const a of this.anchors) if (a.audioTime <= time) anchor = a; else break;
    return anchor;
  }
  getPosition(): JamPosition {
    const anchor = this.currentAnchor(); let beat = this.stoppedBeat;
    if (this.running && anchor) beat = Math.max(this.stoppedBeat, anchor.beat + Math.max(0, this.audio.getTime() - anchor.audioTime) * anchor.bpm / 60);
    const h = anchor?.harmony || this.composer.getHarmony();
    let firstPerformed = Infinity; const now = this.audio.getTime(); for (const e of this.events) if (e.audioTime <= now && e.startBeat <= beat) firstPerformed = Math.min(firstPerformed, e.startBeat);
    let voices = 0;
    for (const synth of this.pads.values()) { const v = synth.getActiveVoiceCount(); voices += v.sounding + v.releasing; }
    for (const synth of this.secondaryPads.values()) { const v = synth.getActiveVoiceCount(); voices += v.sounding + v.releasing; }
    const chordLayer = this.state.layers.find(l => l.role === 'chords');
    const slot = harmonySlotAt(beat, this.state.style, chordLayer?.settings?.chordPace, true);
    const hold = slot.holdBars;
    const loopMode: ChordLoopMode = this.state.chordLoopMode || 'ABCD';
    const manualDeg = this.state.manualHarmonyDegree ?? 'auto';
    const stepOffset = this.composer.getRuntime().chordStepOffset ?? 0;
    const key = `${slot.index}:${h.degree}:${this.state.root}:${this.state.scale}:${this.state.style}:${this.state.seed}:${chordLayer?.settings?.chordPace || 'def'}:${loopMode}:${manualDeg}:${stepOffset}`;
    if (this.nextChordCache?.key !== key) this.nextChordCache = { key, name: this.composer.peekNext(slot.slotStartStep, this.state).name };

    const blocks = this.arrangement.sequencerBlocks.length > 0 ? this.arrangement.sequencerBlocks : (this.state.sequence && this.state.sequence.length > 0 ? this.state.sequence : []);
    const activeBlock = blocks[this.arrangement.sequencerIndex] || blocks[0];
    const nextBlock = blocks[(this.arrangement.sequencerIndex + 1) % (blocks.length || 1)];
    const barsUntilNextBlock = Math.max(0, (activeBlock ? activeBlock.bars : 4) - this.arrangement.sequencerBarInBlock);
    const sequencer: SequencerPosition = {
      enabled: this.arrangement.sequencerEnabled,
      activeBlockIndex: this.arrangement.sequencerIndex,
      totalBlocks: blocks.length,
      blockBarProgress: this.arrangement.sequencerBarInBlock,
      totalBlockBars: activeBlock ? activeBlock.bars : 4,
      currentSection: this.arrangement.sequencerEnabled && activeBlock ? activeBlock.section : this.arrangement.current,
      currentBlockLabel: this.arrangement.sequencerEnabled ? activeBlock?.label : undefined,
      nextSection: nextBlock?.section,
      nextBlockLabel: nextBlock?.label,
      barsUntilNextBlock,
    };

    return { beat, bar: Math.floor(beat / 4), playing: this.running, chord: h.name, chordNotes: [...h.notes], voices,
      capturedBars: Number.isFinite(firstPerformed) ? Math.min(128, Math.max(0, beat - Math.max(0, firstPerformed)) / 4) : 0, clipOverride: this.override !== null || this.pendingOverride !== null,
      chordRoot: h.root, chordHoldBars: hold, chordBarsLeft: slot.barsLeft, nextChord: this.nextChordCache.name,
      chordLoopMode: loopMode, evolvePending: this.pendingBarEvolve,
      arrangementSection: this.arrangement.current,
      buildupCountdown: this.arrangement.buildupBarsLeft > 0 ? this.arrangement.buildupBarsLeft : undefined,
      autoArrangement: this.arrangement.auto,
      sequencer };
  }
  private beatAtAudio(time: number): number {
    let anchor: TimingAnchor | undefined;
    for (const a of this.timeline) if (a.audioTime <= time) anchor = a; else break;
    return anchor ? anchor.beat + (time - anchor.audioTime) * anchor.bpm / 60 : 0;
  }
  getRecentEvents(lastBeats = 32): JamEvent[] {
    const beat = this.getPosition().beat; const now = this.audio.getTime();
    return this.events.filter(e => e.audioTime <= now && e.startBeat <= beat).map(e => {
      const endAudio = this.eventEnds.get(e.id);
      const durationBeats = endAudio !== undefined && endAudio <= now ? Math.max(0, this.beatAtAudio(endAudio) - e.startBeat) : Math.max(e.durationBeats, beat - e.startBeat);
      return { ...e, durationBeats };
    }).filter(e => e.startBeat + e.durationBeats >= beat - lastBeats);
  }
  private applyRouting(strict = false): void {
    const outputs = this.midi.getAvailableOutputs(); const target = this.state.globalOutputId; const explicit = new Set(this.state.layers.filter(l => l.outputId !== null).map(l => l.id));
    if (target === null) { this.midi.selectOff(explicit); return; }
    if (target !== undefined) {
      if (!outputs.some(port => port.id === target && port.state !== 'disconnected')) { this.midi.selectOutput(target, explicit); if (strict) throw new Error('Der gespeicherte MIDI-Port ist nicht verbunden. Bitte wähle einen verfügbaren Ausgang.'); return; }
      this.midi.selectOutput(target, explicit);
    } else if (!this.midi.getSelectedOutputId() && outputs.length) {
      const candidate = outputs.find(port => port.name.toLowerCase().includes('iac')) || outputs[0]; this.midi.selectOutput(candidate.id, explicit);
    }
    if (target === undefined && this.midi.getSelectedOutputId()) { const selected = this.midi.getSelectedOutputId()!; this.state.globalOutputId = selected; if (strict && !outputs.some(port => port.id === selected && port.state !== 'disconnected')) throw new Error('Der gewählte MIDI-Port ist nicht verbunden. Bitte wähle einen verfügbaren Ausgang.'); }
    if (strict && target === undefined && !outputs.length) throw new Error('Kein MIDI-Ausgang verbunden. Aktiviere den IAC-Treiber oder wähle interne Klänge.');
    if (strict) for (const layer of this.state.layers) if (!layer.muted && layer.outputId && !outputs.some(port => port.id === layer.outputId && port.state !== 'disconnected')) throw new Error(`${layer.name}: Der gespeicherte MIDI-Port ist nicht verbunden.`);
  }
  async reconnectMidi(options?: { targetOutputMode?: JamSession['outputMode']; preferredOutputId?: string | null }): Promise<{ ok: boolean; portId: string | null; portName: string | null }> {
    const ok = await this.midi.init();
    const explicit = new Set(this.state.layers.filter(l => l.outputId !== null).map(l => l.id));
    const chosenId = ok ? this.midi.selectBestAvailableOutput(options?.preferredOutputId ?? this.state.globalOutputId, explicit) : null;
    if (chosenId) {
      this.state.globalOutputId = chosenId;
    }
    const prevMode = this.state.outputMode;
    if (options?.targetOutputMode) {
      this.state.outputMode = options.targetOutputMode;
    } else if (this.state.outputMode === 'internal' && chosenId !== null) {
      this.state.outputMode = 'both';
    }
    if (this.state.outputMode === 'midi') {
      for (const synth of this.pads.values()) synth.stopAllVoices();
      for (const synth of this.secondaryPads.values()) synth.stopAllVoices();
      this.drums?.stopAllVoices();
      this.rack?.killTail();
      this.bed?.setActive(false);
    }
    this.applyRouting(false);
    if (this.running && this.state.midiClockEnabled && prevMode === 'internal' && this.state.outputMode !== 'internal') {
      this.midi.sendRealtime(0xfa, this.state.globalOutputId);
    }
    this.applySound();
    this.remember();
    this.notify();
    const portName = chosenId ? (this.midi.getAvailableOutputs().find(p => p.id === chosenId)?.name ?? null) : null;
    return { ok, portId: chosenId, portName };
  }
  private async init(): Promise<void> {
    if (this.initialized) return this.initialized;
    this.initialized = (async () => {
      const ctx = await this.audio.init();
      this.rack = new EffectsRack(ctx, this.audio.masterGain!);
      this.ensemble = new StereoEnsemble(ctx);
      this.mixConsole = new MixConsole(ctx, this.rack, this.ensemble);
      this.padBus = this.mixConsole.getPadDuckGain();
      if (AtmosphereBed.supported(ctx)) this.bed = new AtmosphereBed(ctx, this.mixConsole.atmosphereInput);
      this.drums = new DrumSynth(ctx, this.mixConsole.drumBodyInput, new PRNG(streamSeed(this.state.seed, 'drum-audio')));
      this.drums.setVoiceOutputs({
        kick: this.mixConsole.kickInput,
        snare: this.mixConsole.drumBodyInput,
        hihat: this.mixConsole.drumHatInput,
        perc: this.mixConsole.drumBodyInput,
      });
      this.clock = new MusicalClock(ctx); this.clock.setCallbacks(c => this.processStep(c)); this.clock.setBpm(this.state.bpm); this.clock.setSwing(this.state.swing);
      this.applySound();
    })().catch(error => { this.initialized = null; throw error; });
    return this.initialized;
  }
  async start(): Promise<void> {
    if (this.running) return; if (this.startPromise) return this.startPromise;
    const token = ++this.transportToken;
    this.startPromise = (async () => {
      this.stopPreview(); await this.init(); await this.audio.ctx?.resume(); if (token !== this.transportToken) return;
      if (this.state.outputMode !== 'internal' && (this.state.globalOutputId !== null || this.state.layers.some(l => !l.muted && l.outputId !== null))) {
        try {
          const ready = await this.midi.init();
          if (token !== this.transportToken) return;
          if (!ready) {
            if (this.state.outputMode === 'midi') {
              throw new Error(this.midi.getErrorMessage() || 'MIDI konnte nicht aktiviert werden. Wähle interne Klänge oder erlaube MIDI im Browser.');
            }
          } else {
            const avail = this.midi.getAvailableOutputs();
            if (avail.length > 0 && (!this.state.globalOutputId || !avail.some(p => p.id === this.state.globalOutputId && p.state !== 'disconnected'))) {
              const best = this.midi.selectBestAvailableOutput();
              if (best) this.state.globalOutputId = best;
            }
            // Strict checking only if outputMode is purely 'midi' (no internal audio).
            // In 'both' mode, an unavailable or disconnected MIDI device must NEVER stop internal audio from playing!
            this.applyRouting(this.state.outputMode === 'midi');
          }
        } catch (error) {
          if (this.state.outputMode === 'midi') {
            throw error;
          }
          console.warn('MIDI-Port konnte nicht initialisiert werden; Audio intern spielt weiter:', error);
        }
      }
      this.stepOffset = Math.ceil(this.stoppedBeat * 4); this.nextStep = this.stepOffset;
      this.anchors = []; this.clock!.reset(); this.clock!.setBpm(this.state.bpm); this.clock!.setSwing(this.state.swing);
      this.running = true; this.primeAtNextStep = true; this.resetFlow(); this.applySound(); this.clock!.start();
      if ((this.state.outputMode === 'midi' || this.state.outputMode === 'both') && this.state.midiClockEnabled) {
        if (this.stepOffset === 0) this.midi.sendSongPositionZero(this.state.globalOutputId);
        this.midi.sendRealtime(0xfa, this.state.globalOutputId);
      }
      this.notify();
    })().finally(() => { this.startPromise = null; });
    return this.startPromise;
  }
  private remainingNotes(): PlannedNote[] {
    const now = this.audio.getTime(); const remaining = new Map<string, PlannedNote>();
    for (const e of this.events) { const layer = this.state.layers.find(l => l.id === e.layerId); const end = this.eventEnds.get(e.id);
      if (!layer || layer.role === 'drum' || e.audioTime > now || end === undefined || end <= now) continue;
      remaining.set(`${layer.id}:${e.note}:${e.channel}`, { layerId: layer.id, note: e.note, velocity: e.velocity, channel: e.channel, durationBeats: clamp((end - now) * this.state.bpm / 60, 0.01, 64), microMs: 0 });
    }
    return [...remaining.values()];
  }
  private truncatePerformed(layers?: Set<string>): void {
    const now = this.audio.getTime(); const beat = this.getPosition().beat;
    this.events = this.events.filter(e => !layers || layers.has(e.layerId) ? e.audioTime <= now : true).map(e => {
      if (layers && !layers.has(e.layerId)) return e;
      const end = this.eventEnds.get(e.id); if (end !== undefined && end > now) { this.eventEnds.set(e.id, now); return { ...e, durationBeats: Math.max(0, beat - e.startBeat) }; }
      return e;
    });
    this.controllers = this.controllers.filter(c => !layers || layers.has(c.layerId) ? c.audioTime <= now : true);
    const retained = new Set(this.events.map(e => e.id)); for (const eventId of this.eventEnds.keys()) if (!retained.has(eventId)) this.eventEnds.delete(eventId);
  }
  stop(): void {
    this.transportToken++; if (this.running) this.resumeNotes = this.remainingNotes(); this.stoppedBeat = this.getPosition().beat; this.running = false; this.clock?.stop(); this.midi.panic();
    if (this.state.midiClockEnabled && this.state.outputMode !== 'internal') this.midi.sendRealtime(0xfc, this.state.globalOutputId);
    this.bed?.setActive(false);
    for (const synth of this.pads.values()) synth.stopAllVoices(true);
    for (const synth of this.secondaryPads.values()) synth.stopAllVoices(true);
    this.drums?.stopAllVoices();
    // Keep performed material and terminate long notes at the actual stop position.
    const now = this.audio.getTime(); this.controllers = this.controllers.filter(c => c.audioTime <= now); this.events = this.getRecentEvents(512).filter(e => e.audioTime <= now && e.startBeat < this.stoppedBeat)
      .map(e => ({ ...e, durationBeats: Math.min(e.durationBeats, Math.max(0, this.stoppedBeat - e.startBeat)) }));
    for (const e of this.events) this.eventEnds.set(e.id, Math.min(this.eventEnds.get(e.id) ?? now, now));
    this.notify();
  }
  panic(): void { this.stop(); this.bed?.stopNow(); this.stopPreview(); this.auditionSynth?.stopAllVoices(); this.rack?.killTail(); this.addChange('Panic · Stimmen und MIDI gestoppt'); this.notify(); }
  private modulation(): ModulationOffsets { return modulationAt(this.state, this.events, this.getPosition().beat); }
  private applySound(offsets = this.modulation()): void {
    this.audio.setVolume(this.state.volume);
    if (this.bed) { this.bed.setActive(this.running && this.state.outputMode !== 'midi'); const settings = this.state.atmosphere ?? { kind: 'off', level: 0, tone: 0.5, movement: 0 }; const key = JSON.stringify(settings); if (key !== this.lastAtmosphereKey) { this.lastAtmosphereKey = key; this.bed.configure(settings); } }
    if (this.rack && this.state.effectChain) {
      this.rack.setRoutingMode(this.state.effectChain.mode);
      for (const mod of this.state.effectChain.modules) {
        this.rack.setBypass(mod.id, mod.bypassed);
      }
    }
    this.rack?.updateParams(effectiveEffects(this.state, offsets));
    const ensembleAmount = this.state.ensemble ?? (this.state.style === 'lofi' ? 0.35 : this.state.style === 'techno' ? 0.45 : 0.6);
    this.ensemble?.setAmount(ensembleAmount);
    this.mixConsole?.updateMix({
      style: this.state.style,
      mixClarity: this.state.mixClarity ?? 0.75,
      chordTimbre: this.state.layers.find(l => l.role === 'chords')?.settings.timbre,
      space: this.state.macros.space,
      warmth: this.state.macros.warmth,
      ensemble: ensembleAmount,
    });
    const beat = this.getPosition().beat;
    for (const layer of this.state.layers) {
      const arrGain = (layer.locked || layer.frozen) ? 1 : (this.arrangementMix[layer.id]?.gain ?? 1);
      const roleMult = ROLE_GAIN[layer.role === 'drum' ? (layer.drumVoice || 'perc') : layer.role] ?? 1;
      this.pads.get(layer.id)?.updateParams(ambientPatch(layer, this.state, beat, offsets.ambientCutoffOffset), layer.volume * roleMult * arrGain);
      if (layer.role === 'chords') {
        const secTimbre = layer.settings.secondaryTimbre || 'shimmer';
        const secVol = layer.volume * clamp(layer.settings.secondaryVolume ?? 0.55, 0, 1) * ROLE_GAIN.chords_b * arrGain;
        this.secondaryPads.get(layer.id)?.updateParams(ambientPatch(layer, this.state, beat, offsets.ambientCutoffOffset, secTimbre), secVol);
      }
    }
  }
  getPeakDb(): number { return this.audio.getPeakDb(); }
  private synthFor(layer: JamLayer, preview = false): AmbientSynth {
    const map = preview ? this.previewPads : this.pads;
    let synth = map.get(layer.id);
    if (!synth) {
      const [sounding, releasing] = voiceBudget(layer, this.state.lowResource);
      const targetNode = this.mixConsole?.getStemInput(layer.role, layer.drumVoice) || this.rack!.inputNode;
      synth = new AmbientSynth(this.audio.ctx!, targetNode, sounding, releasing,
        new PRNG(streamSeed(this.state.seed, `${preview ? 'preview-' : ''}${layer.id}-audio`)));
      map.set(layer.id, synth);
    }
    return synth;
  }
  private secondarySynthFor(layer: JamLayer, preview = false): AmbientSynth {
    const map = preview ? this.previewSecondaryPads : this.secondaryPads;
    let synth = map.get(layer.id);
    if (!synth) {
      const [sounding, releasing] = voiceBudget(layer, this.state.lowResource);
      const targetNode = this.mixConsole?.chordInput || this.padBus || this.rack!.inputNode;
      synth = new AmbientSynth(this.audio.ctx!, targetNode, Math.max(4, Math.round(sounding * 0.75)), Math.max(4, Math.round(releasing * 0.75)),
        new PRNG(streamSeed(this.state.seed, `${preview ? 'preview-' : ''}${layer.id}-sec-audio`)));
      map.set(layer.id, synth);
    }
    return synth;
  }
  private playNote(note: PlannedNote, time: number, perfTime: number, session = this.state, preview = false): void {
    const layer = session.layers.find(l => l.id === note.layerId); if (!layer) return;
    const arrGain = (!preview && !layer.locked && !layer.frozen) ? (this.arrangementMix[layer.id]?.gain ?? 1) : 1;
    const duration = note.durationBeats * 60 / session.bpm;
    if (preview || session.outputMode === 'internal' || session.outputMode === 'both') {
      if (layer.role === 'drum') {
        const voice = layer.drumVoice || 'perc'; const params = drumPatch(voice, session, layer); if (!preview && voice === 'kick') this.duck(time);
        if (preview && !this.previewDrums) {
          this.previewDrums = new DrumSynth(
            this.audio.ctx!,
            this.mixConsole?.drumBodyInput || this.rack!.inputNode,
            new PRNG(streamSeed(session.seed, 'preview-drums')),
          );
          if (this.mixConsole) {
            this.previewDrums.setVoiceOutputs({
              kick: this.mixConsole.kickInput,
              snare: this.mixConsole.drumBodyInput,
              hihat: this.mixConsole.drumHatInput,
              perc: this.mixConsole.drumBodyInput,
            });
          }
        }
        const drums = preview ? this.previewDrums : this.drums;
        const drumVol = layer.volume * (ROLE_GAIN[voice] ?? 1) * arrGain;
        if (voice === 'kick') drums?.triggerKick(time, note.velocity, params, drumVol);
        else if (voice === 'snare') drums?.triggerSnare(time, note.velocity, params, drumVol, layer.settings.drumModel);
        else if (voice === 'hihat') drums?.triggerHiHat(time, note.velocity, params, drumVol, layer.settings.drumModel);
        else drums?.triggerPerc(time, note.velocity, params, drumVol, layer.settings.drumModel);
      } else if (note.subLayer === 'chords_b') {
        const secTimbre = layer.settings.secondaryTimbre || 'shimmer';
        const secVol = layer.volume * clamp(layer.settings.secondaryVolume ?? 0.55, 0, 1) * ROLE_GAIN.chords_b * arrGain;
        const patch = ambientPatch(layer, session, this.getPosition().beat, preview ? 0 : this.modulation().ambientCutoffOffset, secTimbre);
        if (note.soft) patch.attack = Math.min(patch.attack, 0.45);
        this.secondarySynthFor(layer, preview).triggerNote(time, note.note, note.velocity, duration, patch, secVol);
      } else {
        const patch = ambientPatch(layer, session, this.getPosition().beat, preview ? 0 : this.modulation().ambientCutoffOffset);
        if (note.soft) patch.attack = Math.min(patch.attack, 0.4);
        const roleMult = ROLE_GAIN[layer.role] ?? 1;
        this.synthFor(layer, preview).triggerNote(time, note.note, note.velocity, duration, patch, layer.volume * roleMult * arrGain);
      }
    }
    if (!preview && note.subLayer !== 'chords_b' && (session.outputMode === 'midi' || session.outputMode === 'both')) {
      const midiOnly = session.outputMode === 'midi';
      const arrVelScale = arrGain < 0.99 ? (0.35 + 0.65 * arrGain) : 1;
      const velScale = (midiOnly ? (0.65 + layer.volume * 0.50) : 1) * arrVelScale;
      const warmthOffset = midiOnly ? (session.macros.warmth - 0.5) * 18 : 0;
      const midiVelocity = clamp(Math.round(note.velocity * velScale + warmthOffset), 32, 127);
      const s = layer.settings;
      const isSeamlessAnchor =
        layer.role === 'drone' ||
        (layer.role === 'bass' && [
          'pedal', 'infiniteDrone', 'breathingSub', 'fifthPendulum', 'octaveGlide', 'tresilloSub', 'ukGarageSub',
          'lofiPocket', 'warmGlide', 'dubSubDrop',
        ].includes(s.bassStyle || 'pedal')) ||
        (layer.role === 'chords' && [
          'eternalDrone', 'analogHorizon', 'fifthDronePad', 'feltVoicing', 'lofiSpread',
        ].includes(s.chordPattern || ''));
      const feel: MidiFeelMode = session.midiFeel || 'human';
      let gateMult = midiOnly && layer.role !== 'drum' && !isSeamlessAnchor
        ? clamp(0.30 + session.macros.space * 0.70, 0.25, 1.0)
        : 1;
      if (layer.role !== 'drum') {
        if (feel === 'legato') {
          gateMult = 1.04;
        } else if (feel === 'tight' && !isSeamlessAnchor) {
          gateMult = clamp(gateMult * 0.84, 0.2, 1.0);
        } else if (feel === 'laidBack') {
          gateMult = isSeamlessAnchor ? 1.02 : clamp(gateMult * 1.15, 0.45, 1.02);
        }
      }
      this.midi.scheduleNote(note.channel ?? layer.channel, note.note, midiVelocity, perfTime, duration * gateMult * 1000, layer.id, layer.outputId ?? undefined);
    }
  }
  private resetFlow(): void {
    this.flow = { offset: { movement: 0, density: 0, warmth: 0, space: 0 }, target: { movement: 0, density: 0, warmth: 0, space: 0 }, drums: 1, drumsTarget: 1, section: -1 };
  }
  private resetArrangementRuntime(currentSection: ArrangementSection = 'groove'): void {
    this.arrangement.current = currentSection;
    this.arrangement.buildupBarsLeft = 0;
    this.arrangement.targetDropBar = 0;
    this.arrangement.lastAutoBar = -1;
    this.arrangement.sequencerIndex = 0;
    this.arrangement.sequencerBarInBlock = 0;
    this.arrangement.lastSequencerBar = -1;
    this.arrangementMix = {};
  }
  getArrangementMix(): Record<string, ArrangementMixEntry> {
    const out: Record<string, ArrangementMixEntry> = {};
    for (const layer of this.state.layers) {
      const entry = this.arrangementMix[layer.id];
      out[layer.id] = entry && !layer.locked && !layer.frozen
        ? { gain: entry.gain, targetGain: entry.targetGain, densityOffset: entry.densityOffset }
        : { gain: 1, targetGain: 1, densityOffset: 0 };
    }
    return out;
  }
  private arrangementTick(step: number): void {
    if (step % 4 !== 0) return;
    let changed = false;
    for (const layer of this.state.layers) {
      if (layer.locked || layer.frozen) continue;
      const entry = this.arrangementMix[layer.id];
      if (!entry) continue;
      const diff = entry.targetGain - entry.gain;
      if (Math.abs(diff) < 0.015) {
        if (entry.gain !== entry.targetGain) {
          entry.gain = entry.targetGain;
          changed = true;
        }
      } else {
        entry.gain = clamp(entry.gain + diff * 0.28, 0, 1);
        changed = true;
      }
    }
    if (changed) this.applySound();
  }
  private syncVoiceBudgets(): void {
    for (const layer of this.state.layers) {
      const [sounding, releasing] = voiceBudget(layer, this.state.lowResource);
      const pad = this.pads.get(layer.id);
      if (typeof pad?.setVoiceBudget === 'function') pad.setVoiceBudget(sounding, releasing);
      const secondaryPad = this.secondaryPads.get(layer.id);
      if (typeof secondaryPad?.setVoiceBudget === 'function') {
        secondaryPad.setVoiceBudget(Math.max(4, Math.round(sounding * 0.75)), Math.max(4, Math.round(releasing * 0.75)));
      }
    }
  }
  /** Kick-triggered ducking of pads, atmosphere and kick-to-bass pocket. Scheduled on the audio clock; smooth in and out, never a hard gate. */
  private duck(time: number): void {
    const pumpBypassed = !!this.state.effectChain?.modules.find(m => m.id === 'pump')?.bypassed;
    const depth = this.state.pump ?? 0;
    if (this.mixConsole) {
      this.mixConsole.duckKick(time, depth, this.state.mixClarity ?? 0.75, pumpBypassed);
      return;
    }
    const gain = this.padBus?.gain;
    if (!gain || depth <= 0 || pumpBypassed) return;
    gain.cancelScheduledValues?.(time);
    gain.setTargetAtTime(1 - depth * 0.55, time, 0.014);
    gain.setTargetAtTime(1, time + 0.07, 0.17);
  }
  /**
   * Flow: every N bars choose one gentle move (bloom, darken, brighten, breathe, strip back, return).
   * Each beat the macros approach their targets by a few percent, so changes arrive over several bars.
   */
  private flowTick(step: number, baseBeat: number): void {
    const settings = this.state.flow; const f = this.flow;
    if (!settings?.enabled || this.override) { // relax back to the user's own values when Flow is switched off
      for (const name of Object.keys(f.target) as MacroName[]) f.target[name] = 0; f.drumsTarget = 1;
    } else {
      const bars = Math.max(4, Math.round(settings.bars)); const section = Math.floor(step / 16 / bars);
      if (step % 16 === 0 && section !== f.section) {
        const first = f.section < 0; f.section = section;
        if (!first) this.flowMove(section, settings.depth, baseBeat);
      }
    }
    const ease = step % 4 === 0 ? 0.12 : 0; if (!ease) return;
    let changed = false;
    for (const name of Object.keys(f.offset) as MacroName[]) {
      const diff = f.target[name] - f.offset[name]; if (Math.abs(diff) < 0.002) continue;
      const delta = diff * ease; const before = this.state.macros[name]; this.state.macros[name] = clamp(before + delta, 0, 1); f.offset[name] += this.state.macros[name] - before; changed = true;
    }
    const drumDiff = f.drumsTarget - f.drums; if (Math.abs(drumDiff) > 0.004) { f.drums += drumDiff * 0.25; changed = true; } else if (drumDiff !== 0) { f.drums = f.drumsTarget; changed = true; }
    if (changed) { this.applySound(); if (step % 16 === 0) this.notify(); }
  }
  private flowMove(section: number, depth: number, beat: number): void {
    const f = this.flow; const rng = new PRNG(streamSeed(this.state.seed, 'flow', section)); const d = clamp(depth, 0, 1);
    const set = (offsets: Partial<Record<MacroName, number>>) => { for (const name of Object.keys(f.target) as MacroName[]) f.target[name] = (offsets[name] ?? 0) * d; };
    const hasDrums = this.state.layers.some(l => l.role === 'drum' && !l.muted);
    const stripped = f.drumsTarget < 1;
    let label: string;
    if (stripped) { set({ density: 0.05 }); f.drumsTarget = 1; label = 'Zurück zum vollen Groove'; }
    else {
      const move = rng.pick(['bloom', 'darken', 'brighten', 'breathe', hasDrums ? 'strip' : 'bloom', 'refresh']);
      if (move === 'bloom') { set({ space: 0.22, warmth: 0.05 }); label = 'Raum öffnet sich'; }
      else if (move === 'darken') { set({ warmth: 0.2, space: 0.08, movement: -0.05 }); label = 'Klang wird dunkler'; }
      else if (move === 'brighten') { set({ warmth: -0.18, movement: 0.12 }); label = 'Klang öffnet sich'; }
      else if (move === 'breathe') { set({ density: -0.12, movement: 0.1, space: 0.1 }); label = 'Das Ensemble atmet'; }
      else if (move === 'strip') { set({ density: -0.1, space: 0.18 }); f.drumsTarget = clamp(1 - d * 0.8, 0.15, 1); label = 'Drums treten zurück'; }
      else { set({ movement: 0.1 }); this.composer.vary(); label = 'Neue Motive, gleiche Harmonie'; }
    }
    this.addChange(`Übergang · ${label}`, beat); this.notify();
  }
  /** Rewind playback cleanly to Beat 1.1.1 (bar 0), preserving all sound/rhythm/octave settings, and emit SPP 0 + MIDI Start for Ableton sync. */
  async restartFromBarOne(): Promise<void> {
    if (this.running) {
      await this.stop();
    }
    this.stoppedBeat = 0;
    this.stepOffset = 0;
    this.nextStep = 0;
    this.pendingBarEvolve = false;
    this.pendingEvolve = false;
    this.composer.clearPlans();
    this.composer.harmonyAt(0, this.state);
    this.nextChordCache = null;
    this.arrangement.sequencerIndex = 0;
    this.arrangement.sequencerBarInBlock = 0;
    this.arrangement.lastSequencerBar = -1;
    await this.start();
  }

  private processStep(context: StepContext): void {
    if (!this.running) return;
    const step = context.step + this.stepOffset; this.nextStep = step + 1;
    const baseBeat = step / 4; const bpm = context.bpm; const actualBeat = baseBeat + context.swingOffset * bpm / 60;
    if (step % 16 === 0 && this.pendingBarEvolve) {
      this.pendingBarEvolve = false;
      this.mutate(true);
    }
    if (step % 16 === 0 && this.pendingOverride) { for (const track of this.pendingOverride.tracks) { this.midi.releaseNotesForLayer(track.id); this.pads.get(track.id)?.stopAllVoices(); } this.override = { clip: this.pendingOverride, originBeat: baseBeat }; this.pendingOverride = null; this.addChange('Bearbeitete Phrase übernommen', baseBeat); this.notify(); }
    const harmony = this.composer.harmonyAt(step, this.state);
    this.flowTick(step, baseBeat);
    if (this.arrangement.buildupBarsLeft > 0 && step % 16 === 0) {
      const currentBar = Math.floor(baseBeat / 4);
      const remaining = Math.max(0, this.arrangement.targetDropBar - currentBar);
      this.arrangement.buildupBarsLeft = remaining;
      if (remaining === 0) {
        this.applyArrangement('groove');
      }
    }
    if (this.arrangement.sequencerEnabled && step % 16 === 0) {
      const currentBar = Math.floor(baseBeat / 4);
      if (currentBar !== this.arrangement.lastSequencerBar) {
        const isFirstBar = this.arrangement.lastSequencerBar === -1;
        this.arrangement.lastSequencerBar = currentBar;
        const blocks = this.arrangement.sequencerBlocks.length > 0 ? this.arrangement.sequencerBlocks : (this.state.sequence && this.state.sequence.length > 0 ? this.state.sequence : []);
        if (blocks.length > 0) {
          if (this.arrangement.sequencerIndex >= blocks.length) this.arrangement.sequencerIndex = 0;
          let currentBlock = blocks[this.arrangement.sequencerIndex];
          if (currentBlock) {
            let transitioned = false;
            if (!isFirstBar) {
              this.arrangement.sequencerBarInBlock++;
              if (this.arrangement.sequencerBarInBlock >= currentBlock.bars) {
                const nextIndex = (this.arrangement.sequencerIndex + 1) % blocks.length;
                this.arrangement.sequencerIndex = nextIndex;
                this.arrangement.sequencerBarInBlock = 0;
                currentBlock = blocks[nextIndex];
                if (currentBlock) {
                  this.applyArrangement(currentBlock.section, false);
                  this.addChange(`Sequencer: [${currentBlock.label || currentBlock.section}] (${currentBlock.bars} Takte)`, baseBeat);
                }
                transitioned = true;
              }
            }
            let changedMacros = false;
            if (this.state.macroAutomationEnabled && currentBlock && (currentBar > 0 || transitioned) && currentBlock.macroTargets) {
              for (const [name, targetVal] of Object.entries(currentBlock.macroTargets) as [MacroName, number][]) {
                if (targetVal !== undefined) {
                  const cur = this.state.macros[name];
                  const diff = targetVal - cur;
                  if (Math.abs(diff) > 0.005) {
                    this.state.macros[name] = clamp(cur + diff * 0.28, 0, 1);
                    changedMacros = true;
                  }
                }
              }
              if (changedMacros) this.applySound();
            }
            if (!transitioned || changedMacros) this.notify();
          }
        }
      }
    } else if (this.arrangement.auto && step % 16 === 0) {
      const currentBar = Math.floor(baseBeat / 4);
      if (currentBar > 0 && currentBar % this.arrangement.autoBars === 0 && currentBar !== this.arrangement.lastAutoBar) {
        this.arrangement.lastAutoBar = currentBar;
        this.applyArrangement('spontaneous');
      }
    }
    this.arrangementTick(step);
    if (this.pendingEvolve) { this.pendingEvolve = false; this.evolveTransition(context.time, actualBeat); }
    const anchor = { beat: actualBeat, audioTime: context.time, bpm, harmony };
    this.anchors.push(anchor);
    if (!this.timeline.length || this.timeline.at(-1)!.bpm !== bpm || context.step === 0) this.timeline.push(anchor);
    if (this.anchors.length > 64) this.anchors.splice(0, this.anchors.length - 64);
    if (!this.tempos.length || this.tempos.at(-1)!.bpm !== bpm) this.tempos.push({ beat: actualBeat, bpm });
    const offsets = modulationAt(this.state, this.events, baseBeat);
    const isBreakdown = this.arrangement.current === 'breakdown';
    const hasArrangementMods = isBreakdown || Object.values(this.arrangementMix).some(e => e.densityOffset !== 0);
    const generationState = (offsets.drumProbabilityOffset || hasArrangementMods)
      ? {
          ...this.state,
          layers: this.state.layers.map(l => {
            if (l.locked || l.frozen) return l;
            const drumOffset = l.role === 'drum' ? offsets.drumProbabilityOffset : 0;
            const arrOffset = this.arrangementMix[l.id]?.densityOffset ?? 0;
            const totalOffset = drumOffset + arrOffset;
            const needsBassPedal = isBreakdown && l.role === 'bass' && !['pedal', 'breathingSub', 'infiniteDrone', 'warmGlide'].includes(l.settings.bassStyle || '');
            if (!totalOffset && !needsBassPedal) return l;
            let nextDensity = l.settings.density;
            if (arrOffset !== 0 && l.settings.density > 0) {
              const minD = Math.min(Math.max(l.settings.mutationDensityMin ?? 0, 0.08), l.settings.mutationDensityMax ?? 1);
              const maxD = l.settings.mutationDensityMax ?? 1;
              nextDensity = clamp(l.settings.density + totalOffset, minD, maxD);
            } else if (drumOffset !== 0) {
              nextDensity = clamp(l.settings.density + drumOffset, l.settings.mutationDensityMin ?? 0, l.settings.mutationDensityMax ?? 1);
            }
            return {
              ...l,
              settings: {
                ...l.settings,
                density: nextDensity,
                ...(needsBassPedal ? { bassStyle: 'pedal' as const } : {}),
              },
            };
          }),
        }
      : this.state;
    const generated = this.composer.planStep(step, generationState).map(n => {
      const layer = this.state.layers.find(l => l.id === n.layerId)!;
      if (layer.role !== 'drum' || layer.locked || layer.frozen || !offsets.accentLikelihoodOffset) return n;
      const rng = new PRNG(streamSeed(this.state.seed, `${layer.id}-accent-mod`, step));
      return rng.chance(Math.abs(offsets.accentLikelihoodOffset)) ? { ...n, velocity: offsets.accentLikelihoodOffset > 0 ? layer.settings.velocityMax : Math.round((layer.settings.velocityMin + layer.settings.velocityMax) / 2) } : n;
    });
    if (this.state.modRoutes?.some(route => route.enabled)) this.applySound(offsets);
    const overrideIds = new Set(this.override?.clip.tracks.map(t => t.id));
    const replacedLayerId = this.state.midiInputMode === 'layerReplace' ? (this.state.midiInputTargetLayerId || 'chords') : null;
    const notes: Array<PlannedNote & { offsetBeats?: number }> = generated.filter(n => !overrideIds.has(n.layerId) && n.layerId !== replacedLayerId);
    if (this.override) notes.push(...clipEventsAtStep(this.override.clip, this.override.originBeat, baseBeat));
    if (this.primeAtNextStep) {
      this.primeAtNextStep = false;
      const primed = this.resumeNotes.length ? this.resumeNotes : this.composer.heldNotesAtStep(step, this.state);
      const taken = new Set(notes.map(n => `${n.layerId}:${n.note}:${n.channel || this.state.layers.find(l => l.id === n.layerId)?.channel}`));
      const only = this.primeLayers; const soft = this.primeSoft; this.primeLayers = null; this.primeSoft = false;
      for (const n of primed) if (!overrideIds.has(n.layerId) && (!only || only.has(n.layerId)) && !taken.has(`${n.layerId}:${n.note}:${n.channel || this.state.layers.find(l => l.id === n.layerId)?.channel}`)) notes.push(soft ? { ...n, soft: true } : n);
      if (this.override) {
        const clip = this.override.clip; const length = Math.max(0.25, clip.lengthBeats); const phase = ((baseBeat - this.override.originBeat) % length + length) % length;
        for (const n of clip.notes) if (n.startBeat < phase && n.startBeat + n.durationBeats > phase && !taken.has(`${n.layerId}:${n.note}:${n.channel}`)) notes.push({ ...n, durationBeats: n.startBeat + n.durationBeats - phase, microMs: 0 });
      }
      this.resumeNotes = [];
    }
    if (this.flow.drums < 0.995) { // Flow strip-back: soften drums, and let snare/percussion drop out first. Copies, because planned notes are cached.
      for (let i = notes.length - 1; i >= 0; i--) {
        const drum = this.state.layers.find(l => l.id === notes[i].layerId); if (drum?.role !== 'drum') continue;
        if (this.flow.drums < 0.5 && (drum.drumVoice === 'snare' || drum.drumVoice === 'perc')) notes.splice(i, 1);
        else notes[i] = { ...notes[i], velocity: Math.max(1, Math.round(notes[i].velocity * (0.2 + 0.8 * this.flow.drums))) };
      }
    }
    for (const note of notes) {
      const layer = this.state.layers.find(l => l.id === note.layerId); if (!layer) continue;
      if (!layer.locked && !layer.frozen && (this.arrangementMix[layer.id]?.targetGain ?? 1) <= 0) continue;
      const soloed = this.state.layers.some(l => l.solo); if (layer.muted || (soloed && !layer.solo)) continue;
      const offset = note.offsetBeats !== undefined ? note.offsetBeats * 60 / bpm : note.microMs / 1000;
      const audioTime = Math.max(this.audio.getTime() + 0.001, context.time + offset - (note.offsetBeats !== undefined ? context.swingOffset : 0)); const perfTime = nowPerf() + (audioTime - this.audio.getTime()) * 1000;
      const rawStartBeat = actualBeat + (audioTime - context.time) * bpm / 60;
      const startBeat = this.stoppedBeat > 0 ? Math.max(this.stoppedBeat, rawStartBeat) : Math.max(0, rawStartBeat);
      const event: JamEvent = { id: `${step}-${layer.id}-${note.note}-${this.events.length}`, layerId: layer.id, note: note.note,
        velocity: note.velocity, channel: note.channel ?? layer.channel, startBeat, durationBeats: note.durationBeats, audioTime, performanceTime: perfTime, bpm };
      this.events.push(event); this.eventEnds.set(event.id, audioTime + note.durationBeats * 60 / bpm); this.playNote(note, audioTime, perfTime);
      for (const listener of this.eventListeners) listener(clone(event));
    }
    if (this.state.midiClockEnabled && (this.state.outputMode === 'midi' || this.state.outputMode === 'both')) {
      this.midi.scheduleClockStep(context.perfTime, 15000 / bpm, this.state.globalOutputId);
    }
    const keepFrom = baseBeat - 512;
    if (step % 16 === 0) {
      this.events = this.events.filter(e => { const endTime = this.eventEnds.get(e.id); return (endTime !== undefined ? this.beatAtAudio(endTime) : e.startBeat + e.durationBeats) >= keepFrom; });
      const keptIds = new Set(this.events.map(e => e.id)); for (const eventId of this.eventEnds.keys()) if (!keptIds.has(eventId)) this.eventEnds.delete(eventId);
      const oldestAudio = this.events.length ? Math.min(...this.events.map(e => e.audioTime)) : this.audio.getTime();
      const priorAnchor = [...this.timeline].reverse().find(a => a.audioTime <= oldestAudio);
      this.timeline = this.timeline.filter(a => a.audioTime > oldestAudio); if (priorAnchor) this.timeline.unshift(priorAnchor);
      const firstTempo = [...this.tempos].reverse().find(t => t.beat <= keepFrom);
      this.tempos = this.tempos.filter(t => t.beat > keepFrom); if (firstTempo) this.tempos.unshift(firstTempo);
      const priorControllers = new Map<string, ClipRawEvent & { audioTime: number }>(); for (const c of this.controllers) if (c.beat < keepFrom) priorControllers.set(`${c.layerId}:${c.bytes[0]}:${c.bytes[1]}`, c);
      this.controllers = [...priorControllers.values(), ...this.controllers.filter(c => c.beat >= keepFrom)];
      this.applySound();
      if (this.state.deepMindEnabled && this.state.outputMode !== 'internal') {
        const cutoff = Math.round(26 + (1 - this.state.macros.warmth) * 62);
        this.midi.sendCC(this.state.deepMindChannel, 29, cutoff, context.perfTime);
        this.midi.sendCC(this.state.deepMindChannel, 30, 12, context.perfTime);
        this.controllers.push({ layerId: 'chords', beat: actualBeat, audioTime: context.time, bytes: [0xb0 | (this.state.deepMindChannel - 1), 29, cutoff] }, { layerId: 'chords', beat: actualBeat, audioTime: context.time, bytes: [0xb0 | (this.state.deepMindChannel - 1), 30, 12] });
      }
    }
    const section = Math.floor(step / 128);
    if (this.state.evolving && section !== this.lastNotifySection) { this.lastNotifySection = section; if (section > 0) this.addChange(section % 2 ? 'Neue Motivvariation · sanfte Klangbewegung' : 'Neue Phrase · Harmonie und Groove', baseBeat); this.notify(); }
  }
  updateSession(patch: Partial<JamSession>): void {
    const old = this.state; const rootDelta = patch.root !== undefined ? Math.round(patch.root) - old.root : 0;
    const layers = patch.layers || (rootDelta ? old.layers.map(l => l.role === 'drum' || l.locked || l.frozen ? l : { ...l, settings: { ...l.settings, minNote: l.settings.minNote + rootDelta, maxNote: l.settings.maxNote + rootDelta } }) : old.layers);
    this.state = validateSession({ ...old, ...patch, layers, macros: { ...old.macros, ...patch.macros } });
    if (patch.seed !== undefined && patch.seed !== old.seed) {
      this.state.latchedHarmony = null;
      this.composer.reset();
    }
    if (patch.root !== undefined || patch.scale !== undefined || patch.seed !== undefined) {
      this.resumeNotes = [];
      if (this.state.chordLoopMode === 'A') {
        this.state.latchedHarmony = null;
        this.composer.setLatchedHarmony(null);
      }
      const currentStep = Math.floor(this.getPosition().beat * 4);
      const updatedHarmony = this.composer.harmonyAt(currentStep, this.state);
      if (this.state.chordLoopMode === 'A') {
        this.state.latchedHarmony = { degree: updatedHarmony.degree, root: updatedHarmony.root, notes: [...updatedHarmony.notes], name: updatedHarmony.name };
        this.composer.setLatchedHarmony(updatedHarmony);
      }
      if (this.anchors.length) {
        this.anchors[this.anchors.length - 1].harmony = updatedHarmony;
      }
      this.nextChordCache = null;
    }
    if (Object.hasOwn(patch, 'globalOutputId')) {
      if (patch.globalOutputId !== old.globalOutputId) {
        const defaults = new Set(this.state.layers.filter(l => l.outputId === null).map(l => l.id));
        for (const layerId of defaults) this.midi.releaseNotesForLayer(layerId);
        if (this.state.outputMode === 'midi') this.truncatePerformed(defaults);
      }
      if (typeof patch.globalOutputId === 'string' && patch.globalOutputId.length > 0 && this.state.outputMode === 'internal' && !Object.hasOwn(patch, 'outputMode')) {
        this.state.outputMode = 'both';
      }
      this.applyRouting();
    }
    if (patch.bpm !== undefined) this.clock?.setBpm(this.state.bpm); if (patch.swing !== undefined) this.clock?.setSwing(this.state.swing);
    if (patch.outputMode && patch.outputMode !== old.outputMode) {
      if (this.state.midiClockEnabled && old.outputMode !== 'internal' && patch.outputMode === 'internal') {
        this.midi.sendRealtime(0xfc, this.state.globalOutputId);
      }
      this.midi.panic();
      if (patch.outputMode === 'midi') { for (const synth of this.pads.values()) synth.stopAllVoices(); for (const synth of this.secondaryPads.values()) synth.stopAllVoices(); this.drums?.stopAllVoices(); this.rack?.killTail(); }
      if ((patch.outputMode === 'midi' || patch.outputMode === 'both')) {
        if (this.midi.getStatus() === 'ready') {
          const outputs = this.midi.getAvailableOutputs();
          if (!this.state.globalOutputId || !outputs.some(p => p.id === this.state.globalOutputId)) {
            const best = this.midi.selectBestAvailableOutput();
            if (best) this.state.globalOutputId = best;
          }
        }
        this.applyRouting(false);
      }
      if (this.running && this.state.midiClockEnabled && old.outputMode === 'internal' && (patch.outputMode === 'midi' || patch.outputMode === 'both')) {
        this.midi.sendRealtime(0xfa, this.state.globalOutputId);
      }
    }
    if (patch.midiClockEnabled === false && old.midiClockEnabled) {
      this.midi.sendRealtime(0xfc, this.state.globalOutputId);
      this.midi.stopClock(this.state.globalOutputId);
    } else if (patch.midiClockEnabled === true && !old.midiClockEnabled && this.running && this.state.outputMode !== 'internal') {
      this.midi.sendRealtime(0xfa, this.state.globalOutputId);
    }
    if (patch.ensembleGlue !== undefined && this.state.ensembleGlue !== old.ensembleGlue) {
      this.composer.clearPlans();
    }
    const continuous = ['bpm', 'swing', 'volume', 'macros', 'atmosphere', 'pump', 'ensemble', 'ensembleGlue', 'mixClarity', 'flow']; const keys = Object.keys(patch);
    let historyGroup = keys.every(k => continuous.includes(k)) ? `session:${keys.join(',')}` : '';
    if (keys.length === 1 && patch.effectsPatch) { const changed = [...new Set([...Object.keys(old.effectsPatch || {}), ...Object.keys(patch.effectsPatch)])].filter(key => (old.effectsPatch as Record<string, number> | undefined)?.[key] !== (patch.effectsPatch as Record<string, number>)[key]); if (changed.length === 1 && Object.hasOwn(patch.effectsPatch, changed[0])) historyGroup = `fx:${changed[0]}`; }
    if (keys.length === 1 && patch.modRoutes && old.modRoutes?.length === patch.modRoutes.length) { const changed = patch.modRoutes.filter(route => JSON.stringify(route) !== JSON.stringify(old.modRoutes!.find(r => r.id === route.id))); if (changed.length === 1) { const route = changed[0]; const prior = old.modRoutes.find(r => r.id === route.id); if (prior && prior.depth !== route.depth && prior.source === route.source && prior.destination === route.destination && prior.enabled === route.enabled) historyGroup = `mod:${route.id}:depth`; } }
    if (patch.lowResource !== undefined) this.syncVoiceBudgets();
    if (patch.macroAutomationEnabled !== undefined && patch.flow === undefined) {
      const curFlow = this.state.flow ?? { enabled: false, bars: 16, depth: 0.5 };
      this.state.flow = { ...curFlow, enabled: !!this.state.macroAutomationEnabled };
    }
    this.applySound(); this.remember(historyGroup); this.notify();
  }
  updateLayer(layerId: string, patch: Partial<JamLayer>): void {
    const layer = this.state.layers.find(l => l.id === layerId); if (!layer) return;
    if (patch.locked === true || patch.frozen === true) {
      this.arrangementMix[layerId] = { gain: 1, targetGain: 1, densityOffset: 0 };
    }
    if ((patch.outputId !== undefined && patch.outputId !== layer.outputId) || (patch.channel !== undefined && patch.channel !== layer.channel) || patch.muted === true) this.midi.releaseNotesForLayer(layerId);
    if (patch.frozen && !layer.frozen) {
      const beat = this.getPosition().beat; const start = Math.max(0, beat - 16);
      const notes = captureNotes(this.getRecentEvents(32).filter(e => e.layerId === layerId), start, beat);
      if (notes.length) this.composer.setFrozen(layerId, notes, Math.ceil(beat / 4) * 4);
      else {
        const preview = this.previewScene(this.state.sceneId, 4); const previewNotes = preview.notes.filter(n => n.layerId === layerId);
        this.composer.setFrozen(layerId, previewNotes, Math.ceil(beat / 4) * 4); this.addChange('Freeze · Vorschauphrase (noch kein gespieltes Material)');
      }
    }
    if (patch.frozen === false) this.composer.clearFrozen(layerId);
    if (patch.muted === true) { this.pads.get(layerId)?.stopAllVoices(true); this.secondaryPads.get(layerId)?.stopAllVoices(true); }
    if (patch.settings?.secondaryEnabled === false) this.secondaryPads.get(layerId)?.stopAllVoices(true);
    if (patch.settings?.minNote !== undefined || patch.settings?.maxNote !== undefined) this.resumeNotes = [];
    const anySoloBefore = this.state.layers.some(l => l.solo);
    const prevHidden = new Set(this.state.layers.filter(l => l.muted || (anySoloBefore && !l.solo)).map(l => l.id));
    this.state.layers = this.state.layers.map(l => l.id === layerId ? normalizeLayer({ ...l, ...patch, settings: { ...l.settings, ...patch.settings } }, l) : l);
    const edited = this.state.layers.find(l => l.id === layerId)!;
    if (edited.role !== 'drum') { let allowed = false; for (let n = edited.settings.minNote; n <= edited.settings.maxNote; n++) if (SCALE_INTERVALS[this.state.scale].includes(((n - this.state.root) % 12 + 12) % 12)) allowed = true; if (!allowed) this.addChange(`${edited.name} · Register enthält keinen Skalenton; Layer bleibt stumm`); }
    const anySolo = this.state.layers.some(l => l.solo); const hidden = new Set(this.state.layers.filter(l => l.muted || (anySolo && !l.solo)).map(l => l.id));
    this.truncatePerformed(hidden);
    for (const l of this.state.layers) if (!prevHidden.has(l.id) && hidden.has(l.id)) { this.midi.releaseNotesForLayer(l.id); this.pads.get(l.id)?.stopAllVoices(true); this.secondaryPads.get(l.id)?.stopAllVoices(true); if (l.drumVoice) this.drums?.stopVoiceKind(l.drumVoice); }
    this.applySound(); this.remember(patch.volume !== undefined ? `layer:${layerId}:volume` : patch.settings ? layerSettingsGroup(layerId, layer.settings, patch.settings) : ''); this.notify();
  }
  setLayerSettings(layerId: string, settings: Partial<LayerSettings>): void {
    const layer = this.state.layers.find(l => l.id === layerId); if (!layer) return;
    const clearPresetId = settings.timbre !== undefined && settings.instrumentPresetId === undefined && settings.timbre !== layer.settings.timbre;
    const nextSettings: LayerSettings = { ...layer.settings, ...settings };
    if (clearPresetId) delete nextSettings.instrumentPresetId;
    this.updateLayer(layerId, { settings: nextSettings });
  }
  applyInstrumentPreset(layerId: string, presetId: string): void {
    const nextSession = applyPresetToSession(this.state, layerId, presetId);
    const layer = nextSession.layers.find(l => l.id === layerId);
    if (!layer) return;
    this.updateLayer(layerId, {
      volume: layer.volume,
      settings: layer.settings
    });
    const preset = getInstrumentPresetById(presetId);
    if (preset) {
      this.addChange(`${layer.name} Preset · ${preset.name}`);
    }
  }
  cycleInstrumentPreset(layerId: string, direction: 1 | -1): InstrumentPreset | null {
    const result = cyclePresetInSession(this.state, layerId, direction);
    if (!result) return null;
    const layer = result.session.layers.find(l => l.id === layerId);
    if (!layer) return null;
    this.updateLayer(layerId, {
      volume: layer.volume,
      settings: layer.settings
    });
    this.addChange(`${layer.name} Preset · ${result.preset.name}`);
    return result.preset;
  }
  randomizeInstrumentPreset(layerId: string): InstrumentPreset | null {
    const result = randomizePresetInSession(this.state, layerId);
    if (!result) return null;
    const layer = result.session.layers.find(l => l.id === layerId);
    if (!layer) return null;
    this.updateLayer(layerId, {
      volume: layer.volume,
      settings: layer.settings
    });
    this.addChange(`${layer.name} Zufalls-Sound · ${result.preset.name}`);
    return result.preset;
  }
  applyMidiChannelPreset(preset: 'separate-1-8' | 'gm-drums-10' | 'ableton-classic'): void {
    this.midi.panic();
    this.state.layers = this.state.layers.map(layer => {
      if (preset === 'ableton-classic') {
        return { ...layer, channel: LEGACY_LAYER_CHANNELS[layer.id] ?? layer.channel };
      }
      if (preset === 'gm-drums-10') {
        const channel = DRUM_LAYER_IDS.has(layer.id) ? 10 : (DEFAULT_LAYER_CHANNELS[layer.id] ?? layer.channel);
        return { ...layer, channel };
      }
      return { ...layer, channel: DEFAULT_LAYER_CHANNELS[layer.id] ?? layer.channel };
    });
    this.addChange(
      preset === 'ableton-classic'
        ? 'MIDI Channels · Classic Ableton (1/2/3/10)'
        : preset === 'separate-1-8'
          ? 'MIDI Channels · Ch 1–8 Getrennt'
          : 'MIDI Channels · Melodic 1–4 + Drums Ch 10',
    );
    this.remember();
    this.notify();
  }
  randomizeLayerRhythm(layerId: string): void {
    const layer = this.state.layers.find(l => l.id === layerId);
    if (!layer) return;
    const rng = new PRNG(Math.floor(nowPerf()) ^ this.state.seed ^ layer.id.length * 97);
    const pickOther = <T extends string>(pool: readonly T[], current: T | undefined): T => {
      const candidates = pool.filter(item => item !== current);
      return candidates.length ? rng.pick(candidates) : pool[0];
    };
    const s = layer.settings;
    let label = '';
    if (layer.role === 'bass') {
      const next = pickOther(BASS_STYLES, s.bassStyle);
      this.setLayerSettings(layerId, { bassStyle: next });
      label = next;
    } else if (layer.role === 'chords') {
      const next = pickOther(CHORD_PATTERNS, s.chordPattern);
      this.setLayerSettings(layerId, { chordPattern: next });
      label = next;
    } else if (layer.role === 'melody') {
      const activeMelodies = MELODY_STYLES.filter(m => m !== 'off');
      const next = pickOther(activeMelodies, s.melodyStyle);
      this.setLayerSettings(layerId, { melodyStyle: next, ...(s.density < 0.15 ? { density: 0.42 } : {}) });
      label = next;
    } else if (layer.role === 'drone') {
      const next = pickOther(DRONE_STYLES, s.droneStyle);
      this.setLayerSettings(layerId, { droneStyle: next });
      label = next;
    } else {
      const next = pickOther(RHYTHM_ALGORITHMS, s.rhythmAlgorithm);
      this.setLayerSettings(layerId, { rhythmAlgorithm: next, ...(s.density < 0.18 ? { density: 0.48 } : {}) });
      label = next;
    }
    this.addChange(`${layer.name} Rhythmus · ${label}`);
  }
  shiftLayerOctave(layerId: string, delta: -1 | 1): void {
    const layer = this.state.layers.find(l => l.id === layerId);
    if (!layer) return;
    this.midi.releaseNotesForLayer(layerId);
    const fadeTime = this.audio?.getTime() ?? 0;
    this.pads.get(layerId)?.fadeOutAll(fadeTime, 0.12);
    this.secondaryPads.get(layerId)?.fadeOutAll(fadeTime, 0.12);
    if (layer.role === 'drum') {
      const current = clamp(layer.settings.minNote, 24, 96);
      const nextNote = clamp(current + delta, 24, 96);
      this.setLayerSettings(layerId, { minNote: nextNote, maxNote: nextNote });
      this.addChange(`${layer.name} MIDI Note · ${nextNote}`);
      return;
    }
    const span = Math.max(0, layer.settings.maxNote - layer.settings.minNote);
    const minNote = clamp(layer.settings.minNote + delta * 12, 12, Math.max(12, 108 - span));
    const maxNote = clamp(minNote + span, minNote, 108);
    this.setLayerSettings(layerId, { minNote, maxNote });
    if (layer.role === 'chords' && this.state.chordLoopMode === 'A') {
      this.state.latchedHarmony = null;
      this.composer.setLatchedHarmony(null);
      const updated = this.composer.harmonyAt(Math.floor(this.getPosition().beat * 4), this.state);
      this.state.latchedHarmony = { degree: updated.degree, root: updated.root, notes: [...updated.notes], name: updated.name };
      this.composer.setLatchedHarmony(updated);
      this.nextChordCache = null;
    } else {
      this.composer.clearPlans();
    }
    if (this.running) {
      (this.primeLayers ??= new Set()).add(layerId);
      this.primeSoft = true;
    }
    this.addChange(`${layer.name} Register · ${delta > 0 ? '+1 Oktave' : '-1 Oktave'}`);
  }
  setMacro(name: MacroName, value: number): void {
    this.state.macros[name] = clamp(value, 0, 1); this.applySound(); this.remember(`macro:${name}`); this.notify();
  }
  /** Set MusicalConductor ensemble cohesion (0..1, default 0.78). Clears composer plans so new pocket/voicing rules apply immediately. */
  setEnsembleGlue(value: number): void {
    this.state.ensembleGlue = clamp(Number.isFinite(value) ? value : (this.state.ensembleGlue ?? 0.78), 0, 1);
    this.composer.clearPlans();
    this.remember('session:ensembleGlue');
    this.notify();
  }
  /** Set 5-Bus Studio Mix Clarity (0..1, default 0.75). Continuous audio-only bus EQ carving, kick-to-bass pocket, and stem send balance. */
  setMixClarity(value: number): void {
    this.state.mixClarity = clamp(Number.isFinite(value) ? value : (this.state.mixClarity ?? 0.75), 0, 1);
    this.applySound();
    this.remember('session:mixClarity');
    this.notify();
  }
  async loadScene(sceneId: string): Promise<void> {
    const wasRunning = this.running; this.panic();
    const previous = this.state; this.state = createSession(sceneId, previous.seed);
    this.state.outputMode = previous.outputMode; this.state.globalOutputId = previous.globalOutputId; this.state.lowResource = previous.lowResource; this.state.pinned = previous.pinned; if (previous.pinnedParams) this.state.pinnedParams = sanitizePinnedParams(previous.pinnedParams, this.state);
    if (!this.state.midiFeel) this.state.midiFeel = previous.midiFeel || 'human';
    if (this.state.ensembleGlue === undefined) this.state.ensembleGlue = previous.ensembleGlue ?? 0.78;
    if (this.state.mixClarity === undefined) this.state.mixClarity = previous.mixClarity ?? 0.75;
    this.state.sequencerEnabled = previous.sequencerEnabled ?? true;
    const prevMacroAuto = previous.macroAutomationEnabled ?? false;
    this.state.macroAutomationEnabled = prevMacroAuto;
    if (this.state.flow) {
      this.state.flow = { ...this.state.flow, enabled: prevMacroAuto };
    } else if (prevMacroAuto) {
      this.state.flow = { enabled: true, bars: 16, depth: 0.5 };
    }
    this.arrangement.sequencerEnabled = this.state.sequencerEnabled;
    this.arrangement.sequencerBlocks = createSceneSequence(this.state.sceneId, this.state.style);
    this.state.sequence = clone(this.arrangement.sequencerBlocks);
    for (const layer of this.state.layers) { const route = previous.layers.find(l => l.id === layer.id); if (route) { layer.outputId = route.outputId; layer.channel = route.channel; } }
    this.composer.reset(); this.composer.harmonyAt(0, this.state); this.events = []; this.controllers = []; this.eventEnds.clear(); this.timeline = []; this.tempos = []; this.anchors = []; this.stoppedBeat = 0; this.nextStep = 0; this.resumeNotes = []; this.override = null; this.pendingOverride = null;
    this.resetArrangementRuntime('groove'); this.lastNotifySection = -1;
    this.resetFlow(); this.lastAtmosphereKey = ''; this.remember(); this.applySound(); this.notify(); if (wasRunning) await this.start();
  }
  /**
   * Estimates aggregate perceived acoustic energy across sounding layers.
   * Considers timbre spectral density, volume, and generation density.
   */
  calculatePerceivedLoudness(): number {
    const timbreWeights: Record<string, number> = {
      strings: 1.15, solina: 1.12, shimmer: 0.90, celeste: 0.88, dub: 1.25, wash: 0.95, air: 0.85, keys: 1.0,
      bell: 0.9, root: 1.05, glass: 0.92, organ: 0.82, warm: 1.0,
    };
    let energy = 0;
    for (const layer of this.state.layers) {
      if (layer.muted) continue;
      const tw = timbreWeights[layer.settings.timbre] ?? 1.0;
      const densityWeight = 0.45 + 0.55 * clamp(layer.settings.density, 0, 1);
      energy += Math.pow(layer.volume, 1.4) * tw * densityWeight;
    }
    return Math.max(0.05, energy);
  }

  /**
   * Evolve. Re-rolls the composer (progression, voicing, rhythm, melodic character), nudges densities and may rotate the
   * chord and melody timbres. Loudness-Safe normalization stabilizes overall acoustic loudness so the mix never spikes or drops.
   */
  mutate(_loudnessSafe = true): void {
    this.composer.vary(); const rng = new PRNG(streamSeed(this.state.seed, 'mutation', this.history.length)); const notes: string[] = [];
    let resolvedChordTimbre: Timbre = this.state.layers.find(l => l.role === 'chords')?.settings.timbre ?? 'warm';
    this.state.layers = this.state.layers.map(layer => {
      if (layer.locked || layer.frozen) return layer;
      let timbre = layer.settings.timbre; const palette = layer.role === 'chords' || layer.role === 'melody' ? TIMBRE_PALETTES[layer.role][this.state.style] : undefined;
      let timbreChanged = false;
      if (palette && palette.includes(timbre) && rng.chance(0.55)) {
        let options = palette.filter(t => t !== timbre);
        if (layer.role === 'melody') {
          const complementary = options.filter(t => t !== resolvedChordTimbre);
          if (complementary.length) options = complementary;
        }
        timbre = rng.pick(options);
        timbreChanged = true;
        notes.push(`${layer.name}: ${timbre}`);
      }
      if (layer.role === 'chords') resolvedChordTimbre = timbre;
      const nextAudioPatch = timbreChanged && layer.settings.audioPatch?.voiceEngine
        ? { ...layer.settings.audioPatch, voiceEngine: defaultVoiceEngineFor(layer.role, timbre) }
        : layer.settings.audioPatch;
      return {
        ...layer,
        settings: {
          ...layer.settings,
          timbre,
          ...(nextAudioPatch !== undefined ? { audioPatch: nextAudioPatch } : {}),
          density: clamp(layer.settings.density + rng.range(-0.1, 0.1) * this.state.macros.movement, layer.settings.mutationDensityMin ?? 0, layer.settings.mutationDensityMax ?? 1),
        },
      };
    });

    if (this.running) this.pendingEvolve = true;
    this.addChange('Variation · Motive und Groove' + (notes.length ? ` · ${notes.join(', ')}` : '')); this.remember(); this.applySound(); this.notify();
  }

  /** Queue Evolve cleanly for the next bar downbeat when mid-bar, or apply immediately when stopped / at bar 1. */
  triggerEvolve(immediate = false): void {
    if (!immediate && this.running && this.nextStep % 16 !== 0) {
      this.pendingBarEvolve = true;
      this.addChange('Evolve zum nächsten Takt vorgemerkt', this.getPosition().beat);
      this.notify();
      return;
    }
    this.pendingBarEvolve = false;
    this.mutate(true);
  }

  /** Evolve alias for loud-safe musical mutation (bar-quantized during mid-bar playback). */
  evolve(): void {
    this.triggerEvolve(false);
  }

  /**
   * Radical Random — Coherent Ensemble Curator.
   * Re-composes key, style, tempo, unified groove family, complementary chord/melody timbres,
   * subby mono bass, voicing family, MIDI feel, and studio cohesion controls while preserving
   * loudness safety, locked/frozen layers, and strict atmosphere <= 0.10.
   */
  radicalRandomize(options: { keepBpm?: boolean; keepKey?: boolean } = {}): void {
    const rng = new PRNG(Math.floor(nowPerf()) ^ this.state.seed ^ Math.floor(Math.random() * 1000000));
    const notes: string[] = [];

    // 1. Style, Tempo & Swing
    const styles: JamStyle[] = ['ambient', 'lofi', 'techno'];
    const chosenStyle = rng.pick(styles);
    this.state.style = chosenStyle;

    // 2. Musical Scale & Root (style-coherent)
    const roots = [43, 45, 46, 48, 50, 52, 53, 55]; // G1..G2 range (sub-bass / drone sweetspot)
    const scalesByStyle: Record<JamStyle, MusicalScale[]> = {
      lofi: ['dorian', 'aeolian', 'lydian', 'majorPentatonic', 'minorPentatonic'],
      techno: ['aeolian', 'phrygian', 'dorian', 'minorPentatonic'],
      ambient: ['dorian', 'aeolian', 'lydian', 'phrygian', 'majorPentatonic', 'minorPentatonic', 'hirajoshi'],
    };
    if (!options.keepKey) {
      this.state.root = rng.pick(roots);
      this.state.scale = rng.pick(scalesByStyle[chosenStyle]);
      notes.push(`${rootPitchName(this.state.root)} ${this.state.scale}`);
    }

    if (!options.keepBpm) {
      const tempos = chosenStyle === 'techno'
        ? [104, 108, 112, 114, 116, 118, 120]
        : chosenStyle === 'lofi'
        ? [68, 70, 72, 74, 76, 78, 82]
        : [56, 60, 66, 72, 78, 82, 86, 90];
      const newBpm = rng.pick(tempos);
      this.state.bpm = newBpm;
      this.clock?.setBpm(newBpm);
      notes.push(`${newBpm} BPM`);
    }

    this.state.swing = chosenStyle === 'lofi'
      ? Number(rng.range(0.26, 0.40).toFixed(2))
      : chosenStyle === 'techno'
      ? (rng.chance(0.45) ? Number(rng.range(0.06, 0.14).toFixed(2)) : 0)
      : (rng.chance(0.5) ? Number(rng.range(0.04, 0.14).toFixed(2)) : 0);
    this.clock?.setSwing(this.state.swing);

    // 3. Style-coherent Voicing Family, MIDI Feel, Harmony & Studio Intelligence
    const voicingPool: Record<JamStyle, VoicingFamily[]> = {
      lofi: ['lofiOpen', 'jazz', 'open9'],
      techno: ['quartal', 'sus', 'power', 'open9'],
      ambient: ['open9', 'sus', 'quartal', 'triad', 'power'],
    };
    const feelPool: Record<JamStyle, MidiFeelMode[]> = {
      lofi: ['laidBack', 'human'],
      techno: ['tight', 'human'],
      ambient: ['legato', 'human', 'laidBack'],
    };
    const progPool: Record<JamStyle, number[][][]> = {
      lofi: [
        [[0, 3, 5, 4], [0, 5, 3, 6]],
        [[0, 3, 1, 4], [0, 5, 3, 4]],
        [[0, 5, 3, 4], [0, 3, 6, 2]],
      ],
      techno: [
        [[0, 0, 5, 3], [0, 3, 5, 4]],
        [[0, 3, 0, 5], [0, 5, 3, 4]],
        [[0, 2, 4, 3], [0, 4, 5, 2]],
      ],
      ambient: [
        [[0, 5, 6, 4], [0, 3, 5, 6]],
        [[0, 1, 4, 2], [0, 4, 1, 5]],
        [[0, 2, 5, 4], [0, 5, 2, 6]],
      ],
    };
    this.state.voicingFamily = rng.pick(voicingPool[chosenStyle]);
    this.state.midiFeel = rng.pick(feelPool[chosenStyle]);
    this.state.progressions = rng.pick(progPool[chosenStyle]).map(p => [...p]);
    this.state.ensembleGlue = Number(rng.range(0.72, 0.92).toFixed(2));
    this.state.mixClarity = Number(rng.range(0.68, 0.88).toFixed(2));
    this.state.ensemble = Number((
      chosenStyle === 'lofi' ? rng.range(0.28, 0.42)
      : chosenStyle === 'techno' ? rng.range(0.36, 0.54)
      : rng.range(0.52, 0.74)
    ).toFixed(2));
    this.state.pump = Number((
      chosenStyle === 'techno' ? rng.range(0.34, 0.48)
      : chosenStyle === 'lofi' ? rng.range(0.20, 0.32)
      : rng.range(0.14, 0.26)
    ).toFixed(2));

    // Reset and vary composer for the new harmonic structure
    this.composer.reset();
    this.composer.vary();

    // 4. Macro Values (style-matched)
    this.state.macros = {
      movement: clamp(rng.range(0.30, 0.68), 0.1, 1),
      density: clamp(rng.range(0.38, 0.72), 0.1, 1),
      warmth: clamp(chosenStyle === 'lofi' ? rng.range(0.64, 0.84) : rng.range(0.52, 0.78), 0.1, 1),
      space: clamp(chosenStyle === 'lofi' ? rng.range(0.45, 0.72) : rng.range(0.66, 0.92), 0.1, 1),
    };

    // 5. Coherent Ensemble Curation (Unified Groove Family + Complementary Timbres + Subby Bass)
    const groovePools: Record<JamStyle, RhythmAlgorithm[]> = {
      lofi: ['chillhopBoomBap', 'softDustBeat', 'composed'],
      techno: ['deepDubPulse', 'brokenDub', 'shakerFlow16', 'fourOnFloor'],
      ambient: ['psybientGroove', 'cinematicHeart', 'halftime', 'organicFoley', 'minimalClick'],
    };
    const grooveFamily = rng.pick(groovePools[chosenStyle]);
    const allowPolyAccent = chosenStyle === 'ambient' && ['psybientGroove', 'halftime', 'cinematicHeart'].includes(grooveFamily);
    const polyTarget: 'hihat' | 'perc' | null = allowPolyAccent && rng.chance(0.42) ? rng.pick(['hihat', 'perc']) : null;

    const chordPools: Record<JamStyle, Timbre[]> = {
      lofi: ['keys', 'celeste', 'warm', 'organ', 'wash'],
      techno: ['dub', 'solina', 'wash', 'root', 'glass'],
      ambient: ['wash', 'solina', 'shimmer', 'strings', 'warm', 'celeste', 'glass', 'keys', 'root'],
    };
    const existingChords = this.state.layers.find(l => l.role === 'chords');
    const chosenChordTimbre: Timbre = (existingChords?.locked || existingChords?.frozen)
      ? existingChords.settings.timbre
      : rng.pick(chordPools[chosenStyle]);

    const padChordTimbres = new Set<Timbre>(['warm', 'wash', 'solina', 'strings', 'shimmer', 'dub', 'root', 'organ', 'air']);
    const melodyCandidates: Timbre[] = padChordTimbres.has(chosenChordTimbre)
      ? ['bell', 'glass', 'keys', 'celeste']
      : (chosenChordTimbre === 'keys' || chosenChordTimbre === 'celeste')
        ? ['air', 'bell', 'glass']
        : ['bell', 'keys', 'celeste', 'air'];
    const filteredMelody = melodyCandidates.filter(t => t !== chosenChordTimbre);
    const chosenMelodyTimbre: Timbre = rng.pick(filteredMelody.length ? filteredMelody : melodyCandidates);

    const droneTimbres: Timbre[] = chosenStyle === 'lofi'
      ? ['warm', 'air', 'root']
      : chosenStyle === 'techno'
      ? ['root', 'warm', 'solina']
      : ['root', 'air', 'warm', 'solina', 'strings', 'shimmer'];
    const bassTimbres: Timbre[] = ['warm', 'root', 'dub'];

    const bassStylesByStyle: Record<JamStyle, BassStyle[]> = {
      lofi: ['lofiPocket', 'jazzWalk', 'breathingSub', 'warmGlide'],
      techno: ['dubOffbeat', 'psyRoll', 'dubSubDrop', 'brokenSub', 'pulse8'],
      ambient: ['psybientRolling', 'analogSeq8', 'berlinSequence', 'breathingSub', 'warmGlide', 'pedal', 'pulse8'],
    };
    const chordPatternsByStyle: Record<JamStyle, ChordPattern[]> = {
      lofi: ['feltVoicing', 'lofiSpread', 'broken', 'wave', 'pad'],
      techno: ['dubStabDelay', 'offbeatEcho', 'euclidean', 'syncopated', 'pulse'],
      ambient: ['analogHorizon', 'pulse', 'pendulumArp', 'wave', 'pad', 'broken', 'cathedralChoir', 'sequencerRipple'],
    };
    const chordPacesByStyle: Record<JamStyle, ChordPace[]> = {
      lofi: ['2-bars', '4-bars'],
      techno: ['4-bars', '2-bars'],
      ambient: ['4-bars', '8-bars', '2-bars'],
    };
    const melodyStylesByStyle: Record<JamStyle, MelodyStyle[]> = {
      lofi: ['lofiHook', 'feltPhrase', 'warmPluckHook', 'callResponse', 'motif'],
      techno: ['dubDelayArp', 'berlinLead', 'counterMelody', 'analogSeq16', 'motif'],
      ambient: ['arpCascade', 'analogSeq16', 'filterWaveSeq', 'cinematicArc', 'glassHarmonics', 'poly7Stream', 'motif', 'bellDrops'],
    };
    const droneStylesByStyle: Record<JamStyle, DroneStyle[]> = {
      lofi: ['warmSubBed', 'rootFifth', 'pedalTonic', 'rootOctave'],
      techno: ['subCatharsis', 'darkMonolith', 'shiftingFifth', 'rootOctave'],
      ambient: ['shiftingFifth', 'rootFifth', 'quartalStack', 'infiniteRibbon', 'evolvingFifths', 'crystallineHalo', 'binauralBreath'],
    };
    const snareModelsByStyle: Record<JamStyle, DrumModel[]> = {
      lofi: ['brush', 'rim'],
      techno: ['rim', 'clap'],
      ambient: ['brush', 'rim', 'clap'],
    };
    const hatModelsByStyle: Record<JamStyle, DrumModel[]> = {
      lofi: ['shakerHat', 'closedHat'],
      techno: ['closedHat', 'shakerHat', 'tick808'],
      ambient: ['shakerHat', 'closedHat'],
    };
    const percModelsByStyle: Record<JamStyle, DrumModel[]> = {
      lofi: ['woodblock', 'vinylTick', 'shaker'],
      techno: ['conga', 'clave', 'tick808'],
      ambient: ['glassDrop', 'tablaTick', 'shaker', 'conga'],
    };

    let chordPick = '';
    let melodyPick = '';

    this.state.layers = this.state.layers.map(layer => {
      if (layer.locked || layer.frozen) return layer;

      let timbre = layer.settings.timbre;
      let density = layer.settings.density;
      let rhythmAlgorithm = layer.settings.rhythmAlgorithm;
      let drumPatch = layer.settings.drumPatch ? { ...layer.settings.drumPatch } : undefined;
      let drumModel = layer.settings.drumModel;
      let audioPatch = layer.settings.audioPatch;
      let bassStyle = layer.settings.bassStyle;
      let melodyStyle = layer.settings.melodyStyle;
      let droneStyle = layer.settings.droneStyle;
      let chordPattern = layer.settings.chordPattern;
      let chordPace = layer.settings.chordPace;
      let secondaryTimbre = layer.settings.secondaryTimbre;
      let secondaryPattern = layer.settings.secondaryPattern;
      let secondaryVolume = layer.settings.secondaryVolume;
      let secondaryEnabled = layer.settings.secondaryEnabled;

      if (layer.role === 'chords') {
        timbre = chosenChordTimbre;
        chordPick = timbre;
        density = rng.range(0.68, 0.90);
        chordPattern = rng.pick(chordPatternsByStyle[chosenStyle]);
        chordPace = rng.pick(chordPacesByStyle[chosenStyle]);
        const secPool: Timbre[] = (['shimmer', 'air', 'solina', 'glass', 'celeste', 'strings', 'wash'] as Timbre[]).filter(t => t !== timbre);
        secondaryEnabled = true;
        secondaryTimbre = rng.pick(secPool);
        secondaryPattern = rng.pick(['wave', 'pad', 'broken', 'pulse', 'cluster'] as ChordPattern[]);
        secondaryVolume = Number(rng.range(0.38, 0.62).toFixed(2));
        const chordEngine: SynthVoiceEngine =
          timbre === 'keys' && chosenStyle === 'lofi'
            ? rng.pick(['feltKeys', 'fmTine'])
            : defaultVoiceEngineFor('chords', timbre);
        audioPatch = { voiceEngine: chordEngine };
      } else if (layer.role === 'melody') {
        timbre = chosenMelodyTimbre;
        melodyPick = timbre;
        density = rng.range(0.28, 0.50);
        melodyStyle = rng.pick(melodyStylesByStyle[chosenStyle]);
        const isPluckStyle = ['arpCascade', 'warmPluckHook', 'analogSeq16', 'dubDelayArp'].includes(melodyStyle);
        const melodyEngine: SynthVoiceEngine =
          isPluckStyle && rng.chance(0.55)
            ? 'pluckedMallet'
            : timbre === 'keys' && chosenStyle === 'lofi'
            ? rng.pick(['feltKeys', 'fmTine'])
            : defaultVoiceEngineFor('melody', timbre);
        audioPatch = { voiceEngine: melodyEngine };
      } else if (layer.role === 'drone') {
        timbre = rng.pick(droneTimbres);
        density = rng.range(0.74, 0.94);
        droneStyle = rng.pick(droneStylesByStyle[chosenStyle]);
        audioPatch = { voiceEngine: defaultVoiceEngineFor('drone', timbre) };
      } else if (layer.role === 'bass') {
        timbre = rng.pick(bassTimbres);
        density = rng.range(0.52, 0.90);
        bassStyle = rng.pick(bassStylesByStyle[chosenStyle]);
        const bassOsc1: OscillatorType = rng.pick(['sine', 'triangle']);
        const bassCutoff = Math.round(rng.range(165, 280)); // strictly <= 285 Hz subby bass
        audioPatch = {
          voiceEngine: 'pureSubMono',
          osc1Wave: bassOsc1,
          osc2Wave: bassOsc1 === 'sine' ? 'triangle' : 'sine',
          osc3Wave: 'sine',
          filterCutoff: bassCutoff,
          filterResonance: Number(rng.range(0.55, 1.05).toFixed(2)),
          filterEnvAmount: Number(rng.range(0.08, 0.22).toFixed(2)),
          subLevel: Number(rng.range(0.34, 0.44).toFixed(2)),
          attack: Number(rng.range(0.010, 0.026).toFixed(3)),
          decay: Number(rng.range(0.45, 1.05).toFixed(2)),
          sustain: Number(rng.range(0.76, 0.90).toFixed(2)),
          release: Number(rng.range(0.22, 0.60).toFixed(2)),
          detuneSpread: Number(rng.range(1.0, 2.4).toFixed(1)),
          voiceSpread: 0,
        };
      } else if (layer.role === 'drum') {
        rhythmAlgorithm = (layer.id === polyTarget) ? 'polymetric' : grooveFamily;
        density = rng.range(0.42, 0.78);
        if (layer.id === 'kick') {
          drumPatch = {
            pitch: rng.pick([41, 44, 46, 48]),
            decay: Number(rng.range(0.32, 0.62).toFixed(2)),
            tone: Number(rng.range(0.06, 0.20).toFixed(2)),
            drive: Number(rng.range(0.06, 0.22).toFixed(2)),
          };
        } else if (layer.id === 'snare') {
          drumModel = rng.pick(snareModelsByStyle[chosenStyle]);
          drumPatch = {
            decay: Number(rng.range(0.12, 0.28).toFixed(2)),
            tone: Number(rng.range(0.12, 0.28).toFixed(2)),
          };
        } else if (layer.id === 'hihat') {
          drumModel = rng.pick(hatModelsByStyle[chosenStyle]);
        } else if (layer.id === 'perc') {
          drumModel = rng.pick(percModelsByStyle[chosenStyle]);
        }
      }

      let muted = layer.muted;
      if (layer.role === 'drum') {
        if (chosenStyle === 'ambient' && rng.chance(0.18)) muted = true;
        else if (layer.muted && rng.chance(0.75)) muted = false;
      }

      const nextSettings: LayerSettings = {
        ...layer.settings,
        timbre,
        density: clamp(density, layer.settings.mutationDensityMin ?? 0.1, layer.settings.mutationDensityMax ?? 1),
        rhythmAlgorithm,
        ...(audioPatch !== undefined ? { audioPatch } : {}),
        ...(bassStyle ? { bassStyle } : {}),
        ...(melodyStyle ? { melodyStyle } : {}),
        ...(droneStyle ? { droneStyle } : {}),
        ...(chordPattern ? { chordPattern } : {}),
        ...(chordPace ? { chordPace } : {}),
        ...(secondaryEnabled !== undefined ? { secondaryEnabled } : {}),
        ...(secondaryTimbre ? { secondaryTimbre } : {}),
        ...(secondaryPattern ? { secondaryPattern } : {}),
        ...(secondaryVolume !== undefined ? { secondaryVolume } : {}),
        ...(drumModel ? { drumModel } : {}),
        ...(drumPatch ? { drumPatch } : {}),
      };
      delete nextSettings.instrumentPresetId;

      return {
        ...layer,
        muted,
        settings: nextSettings,
      };
    });

    notes.push(`${grooveFamily}`);
    if (chordPick) notes.push(`Chords: ${chordPick}`);
    if (melodyPick) notes.push(`Melody: ${melodyPick}`);

    // 6. Atmosphere Settings (silent by default so preset switches never trigger white/pink noise bursts)
    const atmoKinds: AtmosphereKind[] = chosenStyle === 'lofi' ? ['rain', 'vinyl', 'tape'] : ['air', 'tape', 'rain'];
    const chosenAtmoKind = rng.pick(atmoKinds);
    this.state.atmosphere = {
      kind: chosenAtmoKind,
      level: 0,
      tone: Number(rng.range(0.40, 0.65).toFixed(2)),
      movement: Number(rng.range(0.35, 0.55).toFixed(2)),
    };

    // 7. Dynamic FX Chain & Routing (style-coherent)
    const chainModes: EffectChainMode[] = chosenStyle === 'lofi'
      ? ['parallel', 'delay-into-reverb']
      : ['parallel', 'delay-into-reverb', 'reverb-into-delay'];
    if (this.state.effectChain) {
      this.state.effectChain.mode = rng.pick(chainModes);
    }
    this.state.effectsPatch = chosenStyle === 'lofi'
      ? {
          reverbSize: Number(rng.range(0.54, 0.74).toFixed(2)),
          reverbDecay: Number(rng.range(2.2, 4.2).toFixed(1)),
          reverbMix: Number(rng.range(0.20, 0.34).toFixed(2)),
          reverbDamping: Number(rng.range(0.48, 0.66).toFixed(2)),
          delayTime: Number(rng.range(0.28, 0.50).toFixed(2)),
          delayFeedback: Number(rng.range(0.28, 0.46).toFixed(2)),
          delayMix: Number(rng.range(0.14, 0.28).toFixed(2)),
          delayFlutter: Number(rng.range(0.10, 0.26).toFixed(2)),
          masterDrive: Number(rng.range(0.08, 0.16).toFixed(2)),
        }
      : {
          reverbSize: Number(rng.range(0.74, 0.94).toFixed(2)),
          reverbDecay: Number(rng.range(4.2, 8.2).toFixed(1)),
          reverbMix: Number(rng.range(0.32, 0.50).toFixed(2)),
          reverbDamping: Number(rng.range(0.38, 0.62).toFixed(2)),
          delayTime: Number(rng.range(0.28, 0.55).toFixed(2)),
          delayFeedback: Number(rng.range(0.38, 0.62).toFixed(2)),
          delayMix: Number(rng.range(0.22, 0.40).toFixed(2)),
          delayFlutter: Number(rng.range(0.06, 0.22).toFixed(2)),
          masterDrive: Number(rng.range(0.06, 0.16).toFixed(2)),
        };

    // 8. Smooth audio crossfade for active voices
    if (this.running) {
      this.pendingEvolve = true;
      this.evolveTransition(this.audio.getTime() + 0.01, this.getPosition().beat);
    }

    this.addChange(`🎲 Radical Random · ${notes.join(' · ')}`);
    this.remember();
    this.applyRouting();
    this.applySound();
    this.notify();
  }
  /**
   * Called at the first step after Evolve. Chords, bass and melody that are still ringing fade out over ~0.3 s starting at this
   * step's time, and the rearranged versions of whatever should be sounding now enter with a short attack at the same instant.
   * The drone stays: it is the root the rest moves around. Locked, frozen and clip-driven layers are never touched.
   */
  private evolveTransition(time: number, beat: number): void {
    const clipTracks = new Set(this.override?.clip.tracks.map(t => t.id));
    const affected = new Set(this.state.layers.filter(l => l.role !== 'drum' && l.role !== 'drone' && !l.locked && !l.frozen && !l.muted && !clipTracks.has(l.id)).map(l => l.id));
    if (!affected.size) return;
    for (const id of affected) {
      this.pads.get(id)?.fadeOutAll(time, 0.42);
      this.secondaryPads.get(id)?.fadeOutAll(time, 0.42);
      this.midi.releaseNotesForLayer(id);
    }
    for (const e of this.events) {
      if (!affected.has(e.layerId) || e.audioTime > time) continue; const end = this.eventEnds.get(e.id);
      if (end !== undefined && end > time) { this.eventEnds.set(e.id, time); e.durationBeats = Math.max(0, beat - e.startBeat); }
    }
    this.primeAtNextStep = true; this.primeLayers = affected; this.primeSoft = true; this.resumeNotes = [];
  }
  undo(): void { if (this.historyIndex > 0) { this.historyIndex--; this.restore(this.history[this.historyIndex]); } }
  redo(): void { if (this.historyIndex < this.history.length - 1) { this.historyIndex++; this.restore(this.history[this.historyIndex]); } }
  private restore(session: JamSession): void {
    this.lastHistoryGroup = ''; this.pendingEvolve = false; this.truncatePerformed(); this.midi.panic();
    for (const synth of this.pads.values()) synth.stopAllVoices();
    for (const synth of this.secondaryPads.values()) synth.stopAllVoices();
    this.drums?.stopAllVoices();
    this.state = validateSession(clone({ ...session, runtime: undefined })); this.composer.restore(session.runtime?.composer);
    this.resetArrangementRuntime(this.state.arrangement || 'groove');
    this.arrangement.sequencerBlocks = this.state.sequence && this.state.sequence.length > 0 ? clone(this.state.sequence) : createDefaultSequence();
    this.arrangement.sequencerEnabled = this.state.sequencerEnabled !== undefined ? !!this.state.sequencerEnabled : true;
    this.restoreClipRuntime(session.runtime); this.syncVoiceBudgets(); this.lastAtmosphereKey = ''; this.applyRouting();
    this.clock?.setBpm(this.state.bpm); this.clock?.setSwing(this.state.swing); this.resetFlow(); this.applySound(); this.notify();
  }
  createClip(bars = 8): MidiClip {
    const end = this.getPosition().beat; const start = Math.max(0, end - clamp(Math.round(bars), 1, 128) * 4);
    const notes = captureNotes(this.getRecentEvents(512), start, end);
    const priorTempo = [...this.tempos].reverse().find(t => t.beat <= start);
    const tempos = [{ beat: 0, bpm: priorTempo?.bpm ?? this.state.bpm }, ...this.tempos.filter(t => t.beat > start && t.beat < end).map(t => ({ beat: t.beat - start, bpm: t.bpm }))];
    const ccBefore = new Map<string, ClipRawEvent>();
    for (const c of this.controllers) if (c.audioTime <= this.audio.getTime() && c.beat <= start) ccBefore.set(`${c.layerId}:${c.bytes[0]}:${c.bytes[1]}`, { layerId: c.layerId, beat: 0, bytes: [...c.bytes] });
    const extraEvents: ClipRawEvent[] = [...ccBefore.values(), ...this.controllers.filter(c => c.audioTime <= this.audio.getTime() && c.beat > start && c.beat < end).map(c => ({ layerId: c.layerId, beat: c.beat - start, bytes: [...c.bytes] }))];
    return { version: 1, id: id('clip'), name: `${this.state.name} · ${((end - start) / 4).toFixed(1)} Takte`, createdAt: Date.now(),
      style: this.state.style, root: this.state.root, scale: this.state.scale, bpm: tempos[0].bpm, lengthBeats: end - start, notes, tempos, extraEvents,
      tracks: this.state.layers.map(l => ({ id: l.id, name: l.name, channel: l.channel, color: l.color })) };
  }
  /**
   * Export an Ableton Live ready Multitrack MIDI Clip (Type 1 SMF).
   * If currently playing and captured material exists, exports the live captured take.
   * Otherwise, renders a deterministic, pristine multi-track phrase for the current scene/state.
   */
  exportAbletonClip(bars = 8): MidiClip {
    const isPlaying = this.getPosition().playing;
    const captured = this.getPosition().capturedBars;
    if (isPlaying && captured >= 1) {
      return this.createClip(Math.min(bars, captured));
    }
    return generatePreview(this.saveSession(), bars);
  }
  previewScene(sceneId: string, bars = 8): MidiClip {
    const session = sceneId === this.state.sceneId ? this.saveSession() : createSession(sceneId, this.state.seed); return generatePreview(session, bars);
  }
  setClipOverride(clip: MidiClip): void {
    const copy = validateClip(clip); copy.lengthBeats = Math.max(0.25, copy.lengthBeats);
    // Imported tracks can map by role/name; unknown tracks use the melody layer explicitly.
    const ids = new Set(this.state.layers.map(l => l.id)); const remap = new Map<string, string>();
    copy.tracks.forEach(track => {
      if (ids.has(track.id)) remap.set(track.id, track.id);
      else { const byChannel = this.state.layers.find(l => l.channel === track.channel); const name = track.name.toLowerCase();
        const role = /bass/.test(name) ? 'bass' : /chord|pad/.test(name) ? 'chords' : /drum|kick|snare|hat/.test(name) ? 'drum' : 'melody';
        remap.set(track.id, this.state.layers.find(l => l.role === role)?.id || byChannel?.id || 'melody'); }
    });
    copy.notes = copy.notes.map(n => ({ ...n, layerId: !ids.has(n.layerId) && n.channel === 10 ? drumLayer(n.note) : remap.get(n.layerId) || (ids.has(n.layerId) ? n.layerId : 'melody') }));
    copy.extraEvents = copy.extraEvents.map(e => ({ ...e, layerId: remap.get(e.layerId) || (ids.has(e.layerId) ? e.layerId : 'melody') }));
    copy.tracks = [...new Set([...remap.values(), ...copy.notes.map(n => n.layerId), ...copy.extraEvents.map(e => e.layerId)])].map(layerId => { const l = this.state.layers.find(v => v.id === layerId)!; return { id: l.id, name: l.name, color: l.color, channel: l.channel }; });
    this.pendingOverride = copy; this.remember(); this.notify();
  }
  clearClipOverride(): void { this.override = null; this.pendingOverride = null; this.remember(); this.notify(); }

  applyArrangement(action: ArrangementSection | 'spontaneous', logChange = true): void {
    let target = action;
    if (target === 'spontaneous') {
      const choices: Record<ArrangementSection, ArrangementSection[]> = {
        groove: ['breakdown', 'chorus', 'buildup'],
        chorus: ['breakdown', 'groove'],
        breakdown: ['buildup', 'silent', 'groove'],
        buildup: ['groove', 'chorus'],
        silent: ['buildup', 'breakdown', 'groove'],
      };
      const list = choices[this.arrangement.current] || ['groove', 'breakdown', 'chorus', 'buildup'];
      const rng = new PRNG(Math.floor(nowPerf()) ^ this.state.seed);
      target = rng.pick(list);
    }

    const beat = this.getPosition().beat;
    const currentBar = Math.floor(beat / 4);
    const matrix = ARRANGEMENT_SECTION_MIX[target];

    for (const layer of this.state.layers) {
      if (layer.locked || layer.frozen) {
        this.arrangementMix[layer.id] = { gain: 1, targetGain: 1, densityOffset: 0 };
        continue;
      }
      const spec = matrix[layer.id] ?? matrix[layer.role] ?? { targetGain: 1, densityOffset: 0 };
      const prevGain = this.arrangementMix[layer.id]?.gain ?? 1;
      this.arrangementMix[layer.id] = {
        gain: this.running ? prevGain : spec.targetGain,
        targetGain: spec.targetGain,
        densityOffset: spec.densityOffset,
      };
    }

    if (target === 'buildup') {
      this.arrangement.current = 'buildup';
      this.arrangement.buildupBarsLeft = 4;
      this.arrangement.targetDropBar = currentBar + 4;
      if (this.state.macroAutomationEnabled) {
        this.state.macros.movement = clamp(this.state.macros.movement + 0.15, 0, 1);
        this.state.macros.warmth = clamp(this.state.macros.warmth + 0.1, 0, 1);
      }
      if (logChange) this.addChange('Arrangement: ⚡ Buildup gestartet (Drop in 4 Takten)', beat);
    } else if (target === 'breakdown') {
      this.arrangement.current = 'breakdown';
      this.arrangement.buildupBarsLeft = 0;
      if (this.state.macroAutomationEnabled) {
        this.state.macros.space = clamp(this.state.macros.space + 0.2, 0, 1);
      }
      if (logChange) this.addChange('Arrangement: 💥 Breakdown · Kick & Snare raus, Pads & Textur schweben', beat);
    } else if (target === 'chorus') {
      this.arrangement.current = 'chorus';
      this.arrangement.buildupBarsLeft = 0;
      if (this.state.macroAutomationEnabled) {
        this.state.macros.warmth = clamp(this.state.macros.warmth + 0.15, 0, 1);
        this.state.macros.density = clamp(this.state.macros.density + 0.18, 0, 1);
      }
      if (logChange) this.addChange('Arrangement: 🌟 Chorus / Peak · Volle Klangdichte', beat);
    } else if (target === 'silent') {
      this.arrangement.current = 'silent';
      this.arrangement.buildupBarsLeft = 0;
      if (this.state.macroAutomationEnabled) {
        this.state.macros.density = clamp(this.state.macros.density - 0.2, 0.1, 0.4);
        this.state.macros.space = clamp(this.state.macros.space + 0.15, 0, 1);
      }
      if (logChange) this.addChange('Arrangement: 🤫 Stille · Intimer Ambient-Teil', beat);
    } else {
      this.arrangement.current = 'groove';
      this.arrangement.buildupBarsLeft = 0;
      if (logChange) this.addChange('Arrangement: 🌊 Voller Beat (Drop In)', beat);
    }

    this.state.arrangement = target;
    this.applySound();
    this.remember('arrangement');
    this.notify();
  }

  applyRhythmPreset(presetId: string): void {
    const preset = findRhythmPreset(presetId);
    if (!preset) return;
    this.state.layers = this.state.layers.map(layer => {
      if (layer.role !== 'drum' || layer.locked || layer.frozen) return layer;
      const voice = layer.drumVoice || (layer.id as DrumVoice);
      const conf = preset.drumLayers[voice];
      if (!conf) return layer;
      const { muted, volume: _ignoredVolume, ...settingsPatch } = conf;
      return {
        ...layer,
        ...(muted !== undefined ? { muted } : {}),
        settings: { ...layer.settings, ...settingsPatch },
      };
    });
    if (preset.swing !== undefined) {
      this.state.swing = preset.swing;
      this.clock?.setSwing(preset.swing);
    }
    this.addChange(`Rhythmus: ${preset.name} (${preset.artistInspiration})`);
    this.remember('rhythm');
    this.notify();
  }

  toggleAutoArrangement(enabled?: boolean, autoBars = 16): void {
    this.arrangement.auto = enabled ?? !this.arrangement.auto;
    this.arrangement.autoBars = autoBars;
    this.addChange(this.arrangement.auto ? `Spontanes Arrangement: Aktiv (alle ${autoBars} Takte)` : 'Spontanes Arrangement: Deaktiviert');
    this.notify();
  }

  getArrangementState(): { current: ArrangementSection; auto: boolean; autoBars: number; buildupBarsLeft: number } {
    return { ...this.arrangement };
  }

  toggleSequencer(enabled?: boolean): void {
    const next = enabled !== undefined ? enabled : !this.arrangement.sequencerEnabled;
    this.arrangement.sequencerEnabled = next;
    this.state.sequencerEnabled = next;
    if (next) {
      this.arrangement.auto = false;
      this.arrangement.lastSequencerBar = this.running ? Math.floor(this.getPosition().beat / 4) : -1;
      this.state.sequence = clone(this.arrangement.sequencerBlocks);
      const currentBlock = this.arrangement.sequencerBlocks[this.arrangement.sequencerIndex] || this.arrangement.sequencerBlocks[0];
      if (currentBlock) {
        if (this.arrangement.sequencerBarInBlock >= currentBlock.bars) {
          this.arrangement.sequencerBarInBlock = 0;
        }
        this.applyArrangement(currentBlock.section, false);
      }
    }
    this.addChange(next ? 'Arrangement-Sequencer: Aktiviert' : 'Arrangement-Sequencer: Deaktiviert');
    this.remember('sequencer:toggle');
    this.notify();
  }

  setMacroAutomationEnabled(enabled: boolean): void {
    this.state.macroAutomationEnabled = enabled;
    const curFlow = this.state.flow ?? { enabled: false, bars: 16, depth: 0.5 };
    this.state.flow = { ...curFlow, enabled };
    this.addChange(enabled ? 'Makro-Automation: Aktiviert' : 'Makro-Automation: Aus (Werte bleiben fest)');
    this.remember('macroAutomation:toggle');
    this.applySound();
    this.notify();
  }

  getSequencerState(): { enabled: boolean; blocks: SequenceBlock[]; activeIndex: number; barInBlock: number } {
    return {
      enabled: this.arrangement.sequencerEnabled,
      blocks: clone(this.arrangement.sequencerBlocks),
      activeIndex: this.arrangement.sequencerIndex,
      barInBlock: this.arrangement.sequencerBarInBlock,
    };
  }

  setSequence(blocks: SequenceBlock[]): void {
    if (!blocks.length) return;
    this.arrangement.sequencerBlocks = clone(blocks);
    this.state.sequence = clone(blocks);
    this.state.sequencerEnabled = this.arrangement.sequencerEnabled;
    if (this.arrangement.sequencerIndex >= blocks.length) {
      this.arrangement.sequencerIndex = 0;
      this.arrangement.sequencerBarInBlock = 0;
    }
    this.remember('sequencer:blocks');
    this.notify();
  }

  updateSequenceBlock(blockId: string, patch: Partial<SequenceBlock>): void {
    this.arrangement.sequencerBlocks = this.arrangement.sequencerBlocks.map(b => b.id === blockId ? { ...b, ...patch } : b);
    this.state.sequence = clone(this.arrangement.sequencerBlocks);
    this.state.sequencerEnabled = this.arrangement.sequencerEnabled;
    const active = this.arrangement.sequencerBlocks[this.arrangement.sequencerIndex];
    if (active && this.arrangement.sequencerBarInBlock >= active.bars) {
      this.arrangement.sequencerBarInBlock = Math.max(0, active.bars - 1);
    }
    this.remember('sequencer:blockEdit');
    this.notify();
  }

  addSequenceBlock(section: ArrangementSection = 'groove', bars = 4): void {
    const newBlock: SequenceBlock = {
      id: `block-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      section,
      bars,
      label: `${bars}T ${section === 'chorus' ? 'Chorus' : section === 'breakdown' ? 'Breakdown' : section === 'buildup' ? 'Buildup' : section === 'silent' ? 'Stille' : 'Beat'}`,
      macroTargets: {
        space: section === 'breakdown' || section === 'silent' ? 0.85 : 0.55,
        warmth: 0.68,
        density: section === 'silent' ? 0.22 : section === 'chorus' ? 0.80 : 0.50,
        movement: section === 'buildup' ? 0.65 : 0.35,
      }
    };
    this.arrangement.sequencerBlocks.push(newBlock);
    this.state.sequence = clone(this.arrangement.sequencerBlocks);
    this.remember('sequencer:add');
    this.notify();
  }

  removeSequenceBlock(blockId: string): void {
    if (this.arrangement.sequencerBlocks.length <= 1) return;
    this.arrangement.sequencerBlocks = this.arrangement.sequencerBlocks.filter(b => b.id !== blockId);
    this.state.sequence = clone(this.arrangement.sequencerBlocks);
    if (this.arrangement.sequencerIndex >= this.arrangement.sequencerBlocks.length) {
      this.arrangement.sequencerIndex = 0;
      this.arrangement.sequencerBarInBlock = 0;
    }
    this.remember('sequencer:remove');
    this.notify();
  }

  jumpToSequenceBlock(index: number): void {
    const blocks = this.arrangement.sequencerBlocks;
    if (index < 0 || index >= blocks.length) return;
    const wasEnabled = this.arrangement.sequencerEnabled;
    this.arrangement.auto = false;
    this.arrangement.sequencerIndex = index;
    this.arrangement.sequencerBarInBlock = 0;
    this.arrangement.lastSequencerBar = wasEnabled && this.running ? Math.floor(this.getPosition().beat / 4) : -1;
    const block = blocks[index];
    this.applyArrangement(block.section, false);
    if (this.state.macroAutomationEnabled && block.macroTargets) {
      for (const [name, targetVal] of Object.entries(block.macroTargets) as [MacroName, number][]) {
        if (targetVal !== undefined) this.state.macros[name] = clamp(targetVal, 0, 1);
      }
      this.applySound();
    }
    this.addChange(`Sequencer: Zu [${block.label || block.section}] gesprungen`, this.getPosition().beat);
    this.notify();
  }

  applySequenceTemplate(templateId: string): void {
    const template = findSequenceTemplate(templateId);
    if (!template) return;
    const blocks: SequenceBlock[] = template.blocks.map((b, i) => ({
      id: `block-${Date.now()}-${i + 1}`,
      ...b,
    }));
    const wasEnabled = this.arrangement.sequencerEnabled;
    this.arrangement.auto = false;
    this.arrangement.lastSequencerBar = wasEnabled && this.running ? Math.floor(this.getPosition().beat / 4) : -1;
    this.setSequence(blocks);
    if (blocks[0]) {
      this.arrangement.sequencerIndex = 0;
      this.arrangement.sequencerBarInBlock = 0;
      this.applyArrangement(blocks[0].section, false);
    }
    this.addChange(`Sequencer-Vorlage: ${template.name}`, this.getPosition().beat);
  }

  /** Transpose the session root on the fly by a semitone delta (e.g. -1 or +1). */
  transposeRoot(semitones: number): void {
    const nextRoot = Math.max(24, Math.min(84, this.state.root + semitones));
    this.updateSession({ root: nextRoot });
    this.addChange(`Grundton: ${rootPitchName(nextRoot)} (${semitones > 0 ? '+' : ''}${semitones})`, this.getPosition().beat);
  }

  /** Set the session root directly to a specific MIDI note (clamped 24-84). */
  setRoot(root: number): void {
    const nextRoot = Math.max(24, Math.min(84, Math.round(root)));
    this.updateSession({ root: nextRoot });
    this.addChange(`Grundton: ${rootPitchName(nextRoot)}`, this.getPosition().beat);
  }

  /** Nudge an individual sounding chord tone up or down by semitones on the fly. */
  nudgeChordNote(index: number, semitones: number): void {
    const h = this.composer.nudgeChordNote(index, semitones);
    if (this.state.chordLoopMode === 'A') {
      this.state.latchedHarmony = { degree: h.degree, root: h.root, notes: [...h.notes], name: h.name };
      this.composer.setLatchedHarmony(h);
    }
    if (this.anchors.length) {
      this.anchors[this.anchors.length - 1].harmony = h;
    }
    const nudged = h.notes[index];
    if (nudged !== undefined) {
      void this.auditionNote(nudged);
      this.addChange(`Akkordnote #${index + 1}: ${rootPitchName(nudged)} (${semitones > 0 ? '+' : ''}${semitones})`, this.getPosition().beat);
    }
    this.notify();
  }

  /** Cycle current chord degree backward (-1) or forward (+1) on the fly. */
  cycleChord(direction: 1 | -1): void {
    const step = Math.floor(this.getPosition().beat * 4);
    const h = this.composer.stepChord(direction, step, this.state);
    if (this.state.chordLoopMode === 'A') {
      this.state.manualHarmonyDegree = h.degree;
      this.state.latchedHarmony = { degree: h.degree, root: h.root, notes: [...h.notes], name: h.name };
      this.composer.setLatchedHarmony(h);
    }
    if (this.anchors.length) {
      this.anchors[this.anchors.length - 1].harmony = h;
    }
    this.nextChordCache = null;
    if (this.running) {
      const fadeTime = this.audio?.getTime() ?? 0;
      for (const layerId of ['chords', 'bass', 'drone']) {
        this.midi.releaseNotesForLayer(layerId);
        this.pads.get(layerId)?.fadeOutAll(fadeTime, 0.14);
        this.secondaryPads.get(layerId)?.fadeOutAll(fadeTime, 0.14);
        (this.primeLayers ??= new Set()).add(layerId);
      }
      this.primeSoft = true;
    }
    void this.auditionNote(h.root + 12);
    this.addChange(`Akkord gewechselt: ${h.name}`, this.getPosition().beat);
    this.notify();
  }

  /** Set generative chord pattern ('pad' | 'pulse' | 'broken' | 'syncopated' | 'euclidean' | 'wave' | 'cluster'). */
  setChordPattern(pattern: ChordPattern): void {
    const chordLayer = this.state.layers.find(l => l.role === 'chords');
    if (!chordLayer) return;
    this.setLayerSettings(chordLayer.id, { chordPattern: pattern });
    this.addChange(`Akkordmuster: ${pattern}`, this.getPosition().beat);
    this.remember('chordPattern');
    this.notify();
  }

  /** Set chord harmonic pace ('1-bar' | '2-bars' | '4-bars' | 'dynamic'). */
  setChordPace(pace: ChordPace): void {
    const chordLayer = this.state.layers.find(l => l.role === 'chords');
    if (!chordLayer) return;
    this.setLayerSettings(chordLayer.id, { chordPace: pace });
    this.composer.clearPlans();
    this.composer.harmonyAt(Math.floor(this.getPosition().beat * 4), this.state);
    this.nextChordCache = null;
    if (this.running) {
      const fadeTime = this.audio?.getTime() ?? 0;
      this.midi.releaseNotesForLayer(chordLayer.id);
      this.pads.get(chordLayer.id)?.fadeOutAll(fadeTime, 0.16);
      this.secondaryPads.get(chordLayer.id)?.fadeOutAll(fadeTime, 0.16);
      (this.primeLayers ??= new Set()).add(chordLayer.id);
      this.primeSoft = true;
    }
    this.addChange(`Harmoniewechsel: ${pace}`, this.getPosition().beat);
    this.remember('chordPace');
    this.notify();
  }

  /** Choose how many chords cycle in the progression: 'A' (hold single chord), 'AB', 'ABC', or 'ABCD'. */
  setChordLoopMode(mode: ChordLoopMode): void {
    const step = Math.floor(this.getPosition().beat * 4);
    const current = this.currentAnchor()?.harmony || this.composer.getHarmony();
    this.state.chordLoopMode = mode;
    if (mode === 'A') {
      const latched = { degree: current.degree, root: current.root, notes: [...current.notes], name: current.name };
      this.state.manualHarmonyDegree = latched.degree;
      this.state.latchedHarmony = latched;
      this.composer.setLatchedHarmony(current);
    } else {
      this.state.manualHarmonyDegree = null;
      this.state.latchedHarmony = null;
      this.composer.setLatchedHarmony(null);
    }
    this.composer.clearPlans();
    const h = this.composer.harmonyAt(step, this.state);
    if (this.anchors.length) {
      this.anchors[this.anchors.length - 1].harmony = h;
    }
    this.nextChordCache = null;
    if (this.running) {
      const fadeTime = this.audio?.getTime() ?? 0;
      for (const layerId of ['chords', 'bass']) {
        this.midi.releaseNotesForLayer(layerId);
        this.pads.get(layerId)?.fadeOutAll(fadeTime, 0.16);
        this.secondaryPads.get(layerId)?.fadeOutAll(fadeTime, 0.16);
        (this.primeLayers ??= new Set()).add(layerId);
      }
      this.primeSoft = true;
    }
    const labelMap: Record<ChordLoopMode, string> = {
      A: `Hold A (${h.name})`,
      AB: 'Loop A–B (2 Akkorde)',
      ABC: 'Loop A–B–C (3 Akkorde)',
      ABCD: 'Loop A–B–C–D (4 Akkorde)',
    };
    this.addChange(`Akkord-Loop: ${labelMap[mode]}`, this.getPosition().beat);
    this.remember('chordLoopMode');
    this.notify();
  }

  /** Set harmonic chord voicing family ('triad' | 'sus' | 'open9' | 'lofiOpen' | 'quartal' | 'power' | 'jazz'). */
  setVoicingFamily(family: VoicingFamily): void {
    if (!(VOICING_FAMILIES as readonly string[]).includes(family)) return;
    this.state.voicingFamily = family;
    if (this.state.chordLoopMode === 'A') {
      this.state.latchedHarmony = null;
      this.composer.setLatchedHarmony(null);
    }
    this.composer.clearPlans();
    const updatedHarmony = this.composer.harmonyAt(Math.floor(this.getPosition().beat * 4), this.state);
    if (this.state.chordLoopMode === 'A') {
      this.state.latchedHarmony = { degree: updatedHarmony.degree, root: updatedHarmony.root, notes: [...updatedHarmony.notes], name: updatedHarmony.name };
      this.composer.setLatchedHarmony(updatedHarmony);
    }
    if (this.anchors.length) {
      this.anchors[this.anchors.length - 1].harmony = updatedHarmony;
    }
    this.nextChordCache = null;
    if (this.running) {
      const fadeTime = this.audio?.getTime() ?? 0;
      const chordLayer = this.state.layers.find(l => l.role === 'chords');
      if (chordLayer && !chordLayer.locked && !chordLayer.frozen && !chordLayer.muted) {
        this.midi.releaseNotesForLayer(chordLayer.id);
        this.pads.get(chordLayer.id)?.fadeOutAll(fadeTime, 0.16);
        this.secondaryPads.get(chordLayer.id)?.fadeOutAll(fadeTime, 0.16);
        (this.primeLayers ??= new Set()).add(chordLayer.id);
        this.primeSoft = true;
        this.primeAtNextStep = true;
      }
    }
    this.addChange(`Voicing: ${family}`, this.getPosition().beat);
    this.remember('voicingFamily');
    this.notify();
  }

  /** Set MIDI articulation feel ('human' | 'tight' | 'laidBack' | 'legato'). */
  setMidiFeel(feel: MidiFeelMode): void {
    if (!(MIDI_FEEL_MODES as readonly string[]).includes(feel)) return;
    this.state.midiFeel = feel;
    this.composer.clearPlans();
    this.addChange(`MIDI Feel: ${feel}`, this.getPosition().beat);
    this.remember('midiFeel');
    this.notify();
  }

  /** Set MIDI Input Follower mode ('off' | 'followHarmony' | 'captureMotif' | 'layerReplace'). */
  setMidiInputMode(mode: MidiInputMode): void {
    this.activeInputNotes.clear();
    this.state.midiInputMode = mode;
    const labels: Record<MidiInputMode, string> = {
      off: 'MIDI Input Aus',
      followHarmony: 'MIDI Input: Follow Harmony / Chords',
      captureMotif: 'MIDI Input: Capture Melody Motif',
      layerReplace: `MIDI Input: Live Track (${this.state.midiInputTargetLayerId || 'chords'})`,
    };
    this.addChange(labels[mode], this.getPosition().beat);
    this.notify();
  }

  setMidiInputPort(portId: string | null): void {
    this.state.midiInputPortId = portId;
    this.midi.selectInput(portId);
    this.notify();
  }

  setMidiInputTargetLayer(layerId: string): void {
    if (!this.state.layers.some(l => l.id === layerId)) return;
    this.state.midiInputTargetLayerId = layerId;
    this.notify();
  }

  clearCustomMotif(): void {
    this.state.customMotifNotes = [];
    this.composer.clearPlans();
    this.addChange('Eingefangenes MIDI-Motiv gelöscht', this.getPosition().beat);
    this.notify();
  }

  setHostSyncEnabled(enabled: boolean): void {
    this.state.hostSyncEnabled = enabled;
    this.notify();
  }

  handleHostTransport(transport: HostTransportState): void {
    if (this.state.hostSyncEnabled === false) return;
    if (Number.isFinite(transport.bpm) && transport.bpm >= 40 && transport.bpm <= 180) {
      if (Math.abs(transport.bpm - this.state.bpm) > 0.05) {
        this.state.bpm = Math.round(transport.bpm * 100) / 100;
        this.clock?.setBpm(this.state.bpm);
        this.notify();
      }
    }
    if (this.lastHostPlaying !== null && transport.playing !== this.lastHostPlaying) {
      if (transport.playing && !this.running) {
        if (transport.ppqPosition < 0.25) {
          void this.restartFromBarOne();
        } else {
          void this.start();
        }
      } else if (!transport.playing && this.running) {
        this.stop();
      }
    }
    this.lastHostPlaying = transport.playing;
  }

  handleIncomingMidiMessage(status: number, data1: number, data2: number): void {
    if (status === 0xfa && this.state.hostSyncEnabled !== false) {
      void this.restartFromBarOne();
      return;
    }
    if (status === 0xfc && this.state.hostSyncEnabled !== false) {
      this.stop();
      return;
    }

    const cmd = status & 0xf0;
    const isNoteOn = cmd === 0x90 && data2 > 0;
    const isNoteOff = cmd === 0x80 || (cmd === 0x90 && data2 === 0);
    if (!isNoteOn && !isNoteOff) return;

    const midiNote = Math.round(clamp(data1, 0, 127));
    const velocity = Math.round(clamp(data2, 0, 127));
    if (isNoteOn) {
      this.activeInputNotes.set(midiNote, velocity);
    } else {
      this.activeInputNotes.delete(midiNote);
    }

    const mode = this.state.midiInputMode || 'off';
    if (mode === 'off') return;

    if (mode === 'followHarmony' && isNoteOn) {
      const held = [...this.activeInputNotes.keys()].sort((a, b) => a - b);
      const effectiveHeld = held.length ? held : [midiNote];
      const bassNote = effectiveHeld[0];
      const bassPc = ((bassNote % 12) + 12) % 12;
      const rootMidi = 48 + bassPc;
      const scale = SCALE_INTERVALS[this.state.scale] || SCALE_INTERVALS.dorian;

      let matchedDeg = 0;
      let exactInScale = false;
      for (let d = 0; d < scale.length; d++) {
        if (((this.state.root + scale[d]) % 12 + 12) % 12 === bassPc) {
          matchedDeg = d;
          exactInScale = true;
          break;
        }
      }

      const fitToChordReg = (n: number): number => {
        let p = Math.round(n);
        while (p < 50) p += 12;
        while (p > 79) p -= 12;
        return p;
      };

      let voicing: number[];
      let chordName: string;
      if (effectiveHeld.length >= 3) {
        voicing = [...new Set(effectiveHeld.map(fitToChordReg))].sort((a, b) => a - b);
        const intervals = effectiveHeld.slice(1).map(n => ((n - effectiveHeld[0]) % 12 + 12) % 12);
        chordName = `${rootPitchName(effectiveHeld[0])}${chordSuffix(intervals)}`;
      } else {
        voicing = exactInScale
          ? [0, 2, 4].map(off => fitToChordReg(scaleNote(this.state.root, this.state.scale, matchedDeg + off)))
          : [0, 3, 7].map(iv => fitToChordReg(rootMidi + iv));
        voicing = [...new Set(voicing)].sort((a, b) => a - b);
        const intervals = voicing.slice(1).map(n => ((n - voicing[0]) % 12 + 12) % 12);
        chordName = `${rootPitchName(bassNote)}${chordSuffix(intervals)}`;
      }

      const nextIndex = this.composer.getHarmony().index;
      const harmonyObj: Harmony = { degree: matchedDeg, root: rootMidi, notes: voicing, index: nextIndex, name: chordName };
      this.state.chordLoopMode = 'A';
      this.state.manualHarmonyDegree = matchedDeg;
      this.state.latchedHarmony = { degree: matchedDeg, root: rootMidi, notes: [...voicing], name: chordName };
      this.composer.setLatchedHarmony(harmonyObj);
      this.composer.clearPlans();
      if (this.anchors.length) {
        this.anchors[this.anchors.length - 1].harmony = harmonyObj;
      }
      this.nextChordCache = null;
      if (this.running) {
        const fadeTime = this.audio?.getTime() ?? 0;
        for (const layerId of ['chords', 'bass', 'drone']) {
          this.midi.releaseNotesForLayer(layerId);
          this.pads.get(layerId)?.fadeOutAll(fadeTime, 0.14);
          this.secondaryPads.get(layerId)?.fadeOutAll(fadeTime, 0.14);
          (this.primeLayers ??= new Set()).add(layerId);
        }
        this.primeSoft = true;
      }
      this.addChange(`MIDI Follow: ${chordName}`, this.getPosition().beat);
      this.notify();
      return;
    }

    if (mode === 'captureMotif' && isNoteOn) {
      const pos = this.running
        ? ((Math.floor(this.getPosition().beat * 4) % 16) + 16) % 16
        : ((this.state.customMotifNotes?.length ?? 0) * 4) % 16;
      const baseDeg = this.composer.getHarmony().degree;
      let bestOffset = 0;
      let bestDist = Infinity;
      for (let off = -7; off <= 14; off++) {
        const candidate = scaleNote(this.state.root + 12, this.state.scale, baseDeg + off);
        const dist = Math.abs(candidate - midiNote);
        if (dist < bestDist) {
          bestDist = dist;
          bestOffset = off;
        }
      }
      const nextMotif: CustomMotifNote[] = [
        ...(this.state.customMotifNotes ?? []),
        {
          pos,
          degreeOffset: bestOffset,
          durationBeats: 0.5,
          velocity: Math.max(0.45, Math.min(1, velocity / 127)),
          midiNote,
        },
      ].slice(-8);
      this.state.customMotifNotes = nextMotif;
      this.composer.clearPlans();
      this.notify();
      return;
    }

    if (mode === 'layerReplace' && isNoteOn) {
      const targetLayerId = this.state.midiInputTargetLayerId || 'chords';
      const targetLayer = this.state.layers.find(l => l.id === targetLayerId);
      if (!targetLayer || targetLayer.muted) return;
      const planned: PlannedNote = {
        layerId: targetLayerId,
        note: midiNote,
        velocity,
        durationBeats: targetLayer.role === 'drum' ? 0.25 : 2.0,
        microMs: 0,
        channel: targetLayer.channel,
      };
      if (this.state.outputMode !== 'midi' && !this.audio.ctx) {
        void this.init().then(() => {
          this.playNote(planned, this.audio.getTime() + 0.005, nowPerf());
        });
      } else {
        this.playNote(planned, (this.audio.getTime() || 0) + 0.005, nowPerf());
      }
    }
  }

  /** Set companion chord texture voice ('off' | 'shimmer' | 'octave' | 'sub5th'). */
  setChordTexture(texture: ChordTexture): void {
    const chordLayer = this.state.layers.find(l => l.role === 'chords');
    if (!chordLayer) return;
    this.setLayerSettings(chordLayer.id, { chordTexture: texture });
    this.addChange(`Akkord-Begleittextur: ${texture}`, this.getPosition().beat);
    this.remember('chordTexture');
    this.notify();
  }

  /** Configure Dual-Chord Layer B (Chord B mixer, timbre, pattern, enable) on the chords track. */
  setSecondaryChord(patch: { enabled?: boolean; timbre?: Timbre; volume?: number; pattern?: ChordPattern }): void {
    const chordLayer = this.state.layers.find(l => l.role === 'chords');
    if (!chordLayer) return;
    const nextSettings: Partial<LayerSettings> = {};
    if (patch.enabled !== undefined) nextSettings.secondaryEnabled = patch.enabled;
    if (patch.timbre !== undefined) nextSettings.secondaryTimbre = patch.timbre;
    if (patch.volume !== undefined) nextSettings.secondaryVolume = clamp(patch.volume, 0, 1);
    if (patch.pattern !== undefined) nextSettings.secondaryPattern = patch.pattern;
    this.setLayerSettings(chordLayer.id, nextSettings);
    if (patch.timbre || patch.pattern || patch.enabled !== undefined) {
      this.addChange(`Chord Layer B: ${patch.enabled === false ? 'Aus' : `${patch.timbre || chordLayer.settings.secondaryTimbre || 'shimmer'} (${patch.pattern || chordLayer.settings.secondaryPattern || 'wave'})`}`, this.getPosition().beat);
    }
  }

  /** Move a sequence block left/earlier or right/later in the arrangement order. */
  moveSequenceBlock(blockId: string, direction: 'left' | 'right' | 'up' | 'down'): void {
    const blocks = [...this.arrangement.sequencerBlocks];
    const idx = blocks.findIndex(b => b.id === blockId);
    if (idx === -1) return;
    const targetIdx = (direction === 'left' || direction === 'up') ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= blocks.length) return;
    const [moved] = blocks.splice(idx, 1);
    blocks.splice(targetIdx, 0, moved);
    this.setSequence(blocks);
    this.addChange(`Sequenz: Block #${idx + 1} verschoben nach #${targetIdx + 1}`, this.getPosition().beat);
  }

  /** Step duration of a sequence block like tempo settings (2, 4, 8, 16, 32 bars) without forcing sequencer ON when OFF. */
  stepBlockBars(blockId: string, delta: number): void {
    const block = this.arrangement.sequencerBlocks.find(b => b.id === blockId);
    if (!block) return;
    const BARS = [2, 4, 8, 16, 32];
    const curIdx = BARS.indexOf(block.bars);
    let nextBars = block.bars;
    if (curIdx !== -1) {
      const nextIdx = Math.max(0, Math.min(BARS.length - 1, curIdx + delta));
      nextBars = BARS[nextIdx];
    } else {
      nextBars = Math.max(1, Math.min(64, block.bars + (delta > 0 ? 4 : -4)));
    }
    this.updateSequenceBlock(blockId, { bars: nextBars, label: `${nextBars}T ${block.section.toUpperCase()}` });
    this.addChange(`Sequenz: Block-Dauer auf ${nextBars} Takte geändert`, this.getPosition().beat);
  }

  private getArrangementEnergyProfile(energy: 'high' | 'up' | 'groove' | 'down' | 'low') {
    const map: Record<'high' | 'up' | 'groove' | 'down' | 'low', { section: ArrangementSection; label: string; space: number; density: number; movement: number }> = {
      high: { section: 'chorus', label: 'Chorus (Peak)', space: 0.72, density: 0.85, movement: 0.55 },
      up: { section: 'buildup', label: 'Buildup (Spannung)', space: 0.60, density: 0.75, movement: 0.70 },
      groove: { section: 'groove', label: 'Voller Groove', space: 0.55, density: 0.55, movement: 0.38 },
      down: { section: 'breakdown', label: 'Breakdown (Drums aus)', space: 0.86, density: 0.30, movement: 0.25 },
      low: { section: 'silent', label: 'Stille (Minimal)', space: 0.90, density: 0.20, movement: 0.20 },
    };
    return map[energy];
  }

  /** Set arrangement section & macro profile directly without re-enabling sequencer/auto when user switched sequencer OFF. */
  setManualArrangementByEnergy(energy: 'high' | 'up' | 'groove' | 'down' | 'low'): void {
    const target = this.getArrangementEnergyProfile(energy);
    if (!target) return;
    this.arrangement.auto = false;
    if (this.state.macroAutomationEnabled) {
      this.state.macros.space = target.space;
      this.state.macros.warmth = 0.68;
      this.state.macros.density = target.density;
      this.state.macros.movement = target.movement;
    }
    this.applyArrangement(target.section, false);
    this.addChange(`Arrangement: ${target.label} (manuell)`, this.getPosition().beat);
    this.notify();
  }

  /** Set a sequence block's arrangement energy and macro profile while preserving whether Sequencer is ON or OFF. */
  setBlockSectionByEnergy(blockId: string, energy: 'high' | 'up' | 'groove' | 'down' | 'low'): void {
    const target = this.getArrangementEnergyProfile(energy);
    if (!target) return;
    const blockIdx = this.arrangement.sequencerBlocks.findIndex(b => b.id === blockId);
    const block = blockIdx >= 0 ? this.arrangement.sequencerBlocks[blockIdx] : undefined;
    const bars = block?.bars || 4;
    const wasEnabled = this.arrangement.sequencerEnabled;
    this.arrangement.auto = false;
    this.updateSequenceBlock(blockId, {
      section: target.section,
      label: `${bars}T ${target.label}`,
      macroTargets: {
        space: target.space,
        warmth: 0.68,
        density: target.density,
        movement: target.movement,
      }
    });
    if (blockIdx >= 0) {
      this.arrangement.sequencerIndex = blockIdx;
      this.arrangement.sequencerBarInBlock = 0;
      this.arrangement.lastSequencerBar = wasEnabled && this.running ? Math.floor(this.getPosition().beat / 4) : -1;
    }
    if (!wasEnabled && this.state.macroAutomationEnabled) {
      this.state.macros.space = target.space;
      this.state.macros.warmth = 0.68;
      this.state.macros.density = target.density;
      this.state.macros.movement = target.movement;
    }
    this.applyArrangement(target.section, false);
    this.addChange(`Sequenz: Block auf [${target.label}] (${energy.toUpperCase()}) gesetzt`, this.getPosition().beat);
  }

  applySoundscapePreset(presetId: string): void {
    const preset = findSoundscapePreset(presetId);
    if (!preset) return;
    const chordsLayer = this.state.layers.find(l => l.role === 'chords');
    if (chordsLayer) {
      chordsLayer.settings.timbre = preset.chordTimbre;
      if (preset.secondaryTimbre) {
        chordsLayer.settings.secondaryEnabled = true;
        chordsLayer.settings.secondaryTimbre = preset.secondaryTimbre;
        chordsLayer.settings.secondaryVolume = preset.secondaryVolume ?? 0.55;
        if (preset.secondaryPattern) chordsLayer.settings.secondaryPattern = preset.secondaryPattern;
      }
    }
    this.state.atmosphere = { ...preset.atmosphere, level: Math.min(0.10, preset.atmosphere.level) };
    if (preset.scale) {
      this.state.scale = preset.scale;
    }
    if (preset.macros) {
      for (const [k, v] of Object.entries(preset.macros) as [MacroName, number][]) {
        if (v !== undefined) this.state.macros[k] = clamp(v, 0, 1);
      }
    }
    if (preset.effects) {
      this.state.effectsPatch = { ...(this.state.effectsPatch || {}), ...preset.effects };
    }
    this.addChange(`Klangwelt: 🎻 ${preset.name} (${preset.subtitle})`, this.getPosition().beat);
    this.applySound();
    this.remember('soundscape');
    this.notify();
  }

  setChordTimbre(timbre: Timbre, matchAtmosphere = true): void {
    const chordsLayer = this.state.layers.find(l => l.role === 'chords');
    if (!chordsLayer) return;
    chordsLayer.settings.timbre = timbre;
    if (matchAtmosphere) {
      const currentLevel = this.state.atmosphere?.level ?? 0;
      if (timbre === 'strings' || timbre === 'solina') {
        this.state.atmosphere = { kind: 'air', level: currentLevel, tone: 0.58, movement: 0.48 };
        this.state.macros.space = Math.max(this.state.macros.space, 0.84);
        this.state.macros.warmth = Math.max(this.state.macros.warmth, 0.68);
      } else if (timbre === 'shimmer' || timbre === 'air') {
        this.state.atmosphere = { kind: 'air', level: currentLevel, tone: 0.64, movement: 0.44 };
        this.state.macros.space = Math.max(this.state.macros.space, 0.86);
      } else if (timbre === 'wash') {
        this.state.atmosphere = { kind: 'tape', level: currentLevel, tone: 0.50, movement: 0.45 };
        this.state.macros.space = Math.max(this.state.macros.space, 0.78);
      } else if (timbre === 'glass' || timbre === 'celeste') {
        this.state.atmosphere = { kind: 'air', level: currentLevel, tone: 0.62, movement: 0.40 };
        this.state.macros.space = Math.max(this.state.macros.space, 0.82);
      } else if (timbre === 'keys') {
        this.state.atmosphere = { kind: 'rain', level: currentLevel, tone: 0.52, movement: 0.35 };
        this.state.macros.space = 0.54;
      } else if (timbre === 'dub' || timbre === 'root') {
        this.state.atmosphere = { kind: 'tape', level: currentLevel, tone: 0.38, movement: 0.42 };
      }
    }
    this.addChange(`Akkord-Klang: ${timbre === 'strings' ? 'Großes Streichorchester' : timbre}`);
    this.applySound();
    this.remember('chordTimbre');
    this.notify();
  }

  setChordHall(hallAmount: number): void {
    const space = clamp(hallAmount, 0, 1);
    this.state.macros.space = space;
    this.state.effectsPatch = {
      ...(this.state.effectsPatch || {}),
      reverbSize: clamp(0.4 + space * 0.55, 0, 1),
      reverbDecay: clamp(1.8 + space * 8.2, 0.2, 14),
      reverbMix: clamp(space * 0.55, 0, 1),
    };
    this.applySound();
    this.remember('chordHall');
    this.notify();
  }

  getCustomMacros(): CustomMacro[] {
    return this.state.customMacros || [];
  }

  private sanitizeMacroTarget(target: CustomMacroTarget): CustomMacroTarget {
    const fxRange = target.param.startsWith('fx:')
      ? EFFECT_PATCH_RANGES[target.param.slice(3) as keyof EffectsParams]
      : undefined;
    const [lo, hi] = fxRange ?? [-100, 100];
    const defaultMin = fxRange ? fxRange[0] : 0;
    const defaultMax = fxRange ? fxRange[1] : 1;
    const min = clamp(Number.isFinite(target.min) ? target.min : defaultMin, lo, hi);
    const max = clamp(Number.isFinite(target.max) ? target.max : defaultMax, lo, hi);
    return {
      ...target,
      min,
      max,
    };
  }

  setCustomMacrosEnabled(enabled: boolean): void {
    this.state.customMacrosEnabled = enabled;
    this.addChange(enabled ? 'Eigene Makros: Aktiviert' : 'Eigene Makros: Bypassed');
    this.remember('customMacros:toggle');
    this.notify();
  }

  setCustomMacro(macroId: string, value: number): void {
    if (this.state.customMacrosEnabled === false) return;
    const macros = this.state.customMacros || [];
    const macro = macros.find(m => m.id === macroId);
    if (!macro) return;
    const v = clamp(value, 0, 1);
    macro.value = v;

    for (const rawTarget of macro.targets) {
      const target = this.sanitizeMacroTarget(rawTarget);
      const rawVal = target.inverted
        ? target.max - v * (target.max - target.min)
        : target.min + v * (target.max - target.min);
      if (!Number.isFinite(rawVal)) continue;

      if (target.param.startsWith('macro:')) {
        const name = target.param.slice(6) as MacroName;
        if (['space', 'warmth', 'density', 'movement'].includes(name)) {
          this.state.macros[name] = clamp(rawVal, 0, 1);
        }
      } else if (target.param.startsWith('fx:')) {
        const key = target.param.slice(3) as keyof EffectsParams;
        const range = EFFECT_PATCH_RANGES[key];
        this.state.effectsPatch = {
          ...(this.state.effectsPatch || {}),
          [key]: range ? clamp(rawVal, range[0], range[1]) : rawVal,
        };
      } else if (target.param === 'atmo:level') {
        const level = Math.min(0.10, Math.max(0, rawVal));
        const cur = this.state.atmosphere || { kind: 'off' as const, level: 0.06, tone: 0.5, movement: 0.4 };
        this.state.atmosphere = {
          ...cur,
          kind: cur.kind === 'off' && level > 0.005 ? 'air' : cur.kind,
          level,
        };
      } else if (target.param === 'pump') {
        this.state.pump = clamp(rawVal, 0, 1);
      } else if (target.param.startsWith('layer:')) {
        const parts = target.param.split(':');
        const layerId = parts[1];
        const prop = parts[2];
        const layer = this.state.layers.find(l => l.id === layerId);
        if (layer) {
          if (prop === 'volume') layer.volume = clamp(rawVal, 0, 1);
          else if (prop === 'density') layer.settings.density = clamp(rawVal, 0, 1);
        }
      }
    }

    this.applySound();
    this.remember(`customMacro:${macro.name}`);
    this.notify();
  }

  addCustomMacro(macro: CustomMacro): void {
    const cleanMacro: CustomMacro = {
      ...macro,
      value: clamp(macro.value, 0, 1),
      targets: macro.targets.map(t => this.sanitizeMacroTarget(t)),
    };
    const current = this.state.customMacros || [];
    this.state.customMacros = [...current, cleanMacro];
    if (this.state.customMacrosEnabled !== false) {
      this.setCustomMacro(cleanMacro.id, cleanMacro.value);
    } else {
      this.remember('customMacro:add');
      this.notify();
    }
    this.addChange(`Neues Makro erstellt: ${cleanMacro.name}`);
    this.notify();
  }

  updateCustomMacro(macroId: string, patch: Partial<CustomMacro>): void {
    const current = this.state.customMacros || [];
    this.state.customMacros = current.map(m => {
      if (m.id !== macroId) return m;
      const nextTargets = patch.targets ? patch.targets.map(t => this.sanitizeMacroTarget(t)) : m.targets;
      return {
        ...m,
        ...patch,
        ...(patch.value !== undefined ? { value: clamp(patch.value, 0, 1) } : {}),
        targets: nextTargets,
      };
    });
    const updated = this.state.customMacros.find(m => m.id === macroId);
    if (updated && this.state.customMacrosEnabled !== false && (patch.value !== undefined || patch.targets !== undefined)) {
      this.setCustomMacro(macroId, updated.value);
    } else {
      this.remember('customMacro:edit');
      this.notify();
    }
  }

  deleteCustomMacro(macroId: string): void {
    const current = this.state.customMacros || [];
    this.state.customMacros = current.filter(m => m.id !== macroId);
    this.remember('customMacro:delete');
    this.notify();
  }

  getEffectChain(): EffectChainSettings {
    return this.state.effectChain || { mode: 'parallel', modules: DEFAULT_EFFECT_MODULES };
  }

  setEffectChainMode(mode: EffectChainMode): void {
    const current = this.getEffectChain();
    this.state.effectChain = { ...current, mode };
    this.addChange(`Effekt-Kette: Modus ${mode === 'delay-into-reverb' ? 'Delay ➔ Reverb (Psybient Wash)' : mode === 'reverb-into-delay' ? 'Reverb ➔ Delay (Echo-Wash)' : 'Parallel'}`);
    this.applySound();
    this.remember('effectChain:mode');
    this.notify();
  }

  toggleEffectBypass(effectId: EffectModuleId): void {
    const current = this.getEffectChain();
    const modules = current.modules.map(mod => mod.id === effectId ? { ...mod, bypassed: !mod.bypassed } : mod);
    this.state.effectChain = { ...current, modules };
    this.applySound();
    this.remember(`effectChain:bypass:${effectId}`);
    this.notify();
  }

  isFxChainActive(): boolean {
    return this.getEffectChain().modules.some(m => m.id !== 'eq' && !m.bypassed);
  }

  toggleFxChainActive(): void {
    const current = this.getEffectChain();
    const active = this.isFxChainActive();
    let modules: EffectModuleConfig[];
    if (active) {
      this.fxBypassSnapshot = new Set(current.modules.filter(m => m.id !== 'eq' && m.bypassed).map(m => m.id));
      modules = current.modules.map(mod => mod.id === 'eq' ? mod : { ...mod, bypassed: true });
    } else {
      modules = current.modules.map(mod => {
        if (mod.id === 'eq') return mod;
        const keepBypassed = this.fxBypassSnapshot.size > 0 && this.fxBypassSnapshot.has(mod.id);
        return { ...mod, bypassed: keepBypassed };
      });
    }
    this.state.effectChain = { ...current, modules };
    this.applySound();
    this.remember('effectChain:masterBypass');
    this.notify();
  }

  reorderEffectChain(newOrder: EffectModuleId[]): void {
    const current = this.getEffectChain();
    const map = new Map(current.modules.map(m => [m.id, m]));
    const reordered: EffectModuleConfig[] = [];
    for (const id of newOrder) {
      const found = map.get(id);
      if (found) reordered.push(found);
    }
    for (const m of current.modules) {
      if (!reordered.some(r => r.id === m.id)) reordered.push(m);
    }
    this.state.effectChain = { ...current, modules: reordered };
    this.applySound();
    this.remember('effectChain:reorder');
    this.notify();
  }

  setEq(patch: { low?: number; mid?: number; midFreq?: number; midQ?: number; high?: number; highpass?: number }): void {
    const cur = this.state.effectsPatch || {};
    this.state.effectsPatch = {
      ...cur,
      ...(patch.low !== undefined ? { eqLow: clamp(patch.low, -14, 14) } : {}),
      ...(patch.mid !== undefined ? { eqMid: clamp(patch.mid, -14, 14) } : {}),
      ...(patch.midFreq !== undefined ? { eqMidFreq: clamp(patch.midFreq, 200, 6000) } : {}),
      ...(patch.midQ !== undefined ? { eqMidQ: clamp(patch.midQ, 0.3, 4.0) } : {}),
      ...(patch.high !== undefined ? { eqHigh: clamp(patch.high, -14, 14) } : {}),
      ...(patch.highpass !== undefined ? { eqHighpass: clamp(patch.highpass, 20, 400) } : {}),
    };
    this.applySound();
    this.remember('eq');
    this.notify();
  }

  getWorkspaceModules(): string[] {
    return this.state.workspaceModules || DEFAULT_WORKSPACE_MODULES;
  }

  setWorkspaceModules(modules: string[]): void {
    this.state.workspaceModules = [...modules];
    this.notify();
  }

  toggleWorkspaceModule(moduleId: string): void {
    const current = this.getWorkspaceModules();
    if (current.includes(moduleId)) {
      this.state.workspaceModules = current.filter(id => id !== moduleId);
    } else {
      this.state.workspaceModules = [...current, moduleId];
    }
    this.notify();
  }

  setChaosEnabled(enabled: boolean): void {
    this.state.chaosEnabled = enabled;
    if (enabled && !this.state.chaosMode) this.state.chaosMode = 'calm';
    this.addChange(enabled ? 'Organischer Attraktor: Aktiviert' : 'Organischer Attraktor: Aus');
    this.remember('chaos:toggle');
    this.notify();
  }

  setChaosMode(mode: ChaosMode): void {
    this.state.chaosMode = mode;
    this.state.chaosEnabled = true;
    this.remember('chaos:mode');
    this.notify();
  }

  setChaosDragging(dragging: boolean): void {
    this.chaosDragging = dragging;
  }

  stepChaosDrift(dtSec: number): void {
    if (!this.state.chaosEnabled || this.chaosDragging) return;
    const mode = this.state.chaosMode || 'calm';
    if (mode === 'manual') return;
    const dt = clamp(dtSec, 0, 0.25);
    const speed = mode === 'calm' ? 0.35 : mode === 'pulse' ? 0.8 : 1.7;
    this.chaosPhase += dt * speed;
    const t = this.chaosPhase;
    const targetX = 0.5 + 0.38 * Math.sin(t * 1.1) + 0.12 * Math.cos(t * 2.7);
    const targetY = 0.5 + 0.38 * Math.cos(t * 0.9) + 0.12 * Math.sin(t * 2.3);
    const lerp = Math.min(1, dt * 2.5);
    const x = this.state.macros.movement + (targetX - this.state.macros.movement) * lerp;
    const y = this.state.macros.space + (targetY - this.state.macros.space) * lerp;
    this.setChaosDrift(x, y, false);
  }

  applyChaosImpulse(): void {
    const deltaX = (Math.random() - 0.5) * 0.25;
    const deltaY = (Math.random() - 0.5) * 0.25;
    this.state.macros.movement = clamp(this.state.macros.movement + deltaX, 0.1, 0.9);
    this.state.macros.space = clamp(this.state.macros.space + deltaY, 0.2, 0.95);
    this.addChange('⚡ Chaotischer Impuls (Organischer Timbre-Drift)', this.getPosition().beat);
    this.applySound();
    this.remember('chaos');
    this.notify();
  }

  setChaosDrift(x: number, y: number, forceNotify = true): void {
    this.state.macros.movement = clamp(Number.isFinite(x) ? x : this.state.macros.movement, 0, 1);
    this.state.macros.space = clamp(Number.isFinite(y) ? y : this.state.macros.space, 0, 1);
    this.applySound();
    const now = nowPerf();
    if (forceNotify || now - this.lastChaosNotifyAt >= 150) {
      this.lastChaosNotifyAt = now;
      this.notify();
    }
  }
  async previewClip(clip: MidiClip): Promise<void> {
    this.stopPreview(); await this.init(); await this.audio.ctx?.resume();
    this.notifyPreview(true);
    const session = clone(this.state); session.bpm = clip.bpm; session.root = clip.root; session.scale = clip.scale;
    const origin = this.audio.getTime() + 0.04;
    const secondsAt = (beat: number) => {
      const tempos = [...clip.tempos].sort((a, b) => a.beat - b.beat); let seconds = 0; let cursor = 0; let bpm = clip.bpm;
      for (const t of tempos) { if (t.beat > beat) break; seconds += Math.max(0, t.beat - cursor) * 60 / bpm; cursor = t.beat; bpm = t.bpm; }
      return seconds + (beat - cursor) * 60 / bpm;
    };
    // Only a 100ms window is scheduled: a large imported clip does not create one timer per note.
    const scheduled = clip.notes.map(note => ({ note, at: origin + secondsAt(note.startBeat), durationSec: secondsAt(note.startBeat + note.durationBeats) - secondsAt(note.startBeat) })).sort((a, b) => a.at - b.at);
    const maxEndAt = scheduled.reduce((max, item) => Math.max(max, item.at + item.durationSec), origin);
    let cursor = 0;
    const scheduleDoneTimer = () => {
      if (this.previewEndTimer) clearTimeout(this.previewEndTimer);
      const remainingMs = Math.max(50, Math.ceil((maxEndAt - this.audio.getTime()) * 1000) + 120);
      this.previewEndTimer = setTimeout(() => { this.previewEndTimer = null; this.notifyPreview(false); }, remainingMs);
    };
    const tick = () => {
      const now = this.audio.getTime();
      while (cursor < scheduled.length && scheduled[cursor].at < now + 0.1) {
        const { note, at, durationSec } = scheduled[cursor++];
        if (at + durationSec < now) continue; // Suspended/backgrounded audition does not produce a catch-up burst.
        const layerId = session.layers.some(l => l.id === note.layerId) ? note.layerId : note.channel === 10 ? drumLayer(note.note) : 'melody';
        this.playNote({ ...note, layerId, microMs: 0, durationBeats: durationSec * session.bpm / 60 }, Math.max(at, now + 0.001), nowPerf(), session, true);
      }
      if (cursor >= scheduled.length) {
        if (this.previewTimer) { clearInterval(this.previewTimer); this.previewTimer = null; }
        scheduleDoneTimer();
      }
    };
    tick(); if (cursor < scheduled.length) this.previewTimer = setInterval(tick, 25);
  }
  stopPreview(): void {
    if (this.previewTimer) clearInterval(this.previewTimer); this.previewTimer = null;
    if (this.previewEndTimer) clearTimeout(this.previewEndTimer); this.previewEndTimer = null;
    for (const synth of this.previewPads.values()) synth.stopAllVoices(); this.previewPads.clear();
    for (const synth of this.previewSecondaryPads.values()) synth.stopAllVoices(); this.previewSecondaryPads.clear();
    this.previewDrums?.stopAllVoices(); this.previewDrums = null;
    this.notifyPreview(false);
  }
  async auditionNote(note: number, velocity = 90): Promise<void> {
    if (typeof window === 'undefined') return;
    await this.init(); await this.audio.ctx?.resume(); const layer = this.state.layers.find(l => l.role === 'melody')!;
    if (!this.auditionSynth) this.auditionSynth = new AmbientSynth(this.audio.ctx!, this.mixConsole?.melodyInput || this.rack!.inputNode, 3, 3, new PRNG(streamSeed(this.state.seed, 'audition')));
    this.auditionSynth.triggerNote(this.audio.getTime() + 0.005, Math.round(clamp(note, 0, 127)), velocity, 0.7, ambientPatch(layer, this.state), 0.75);
  }
  private snapshot(detachedClip: boolean): JamSession {
    return { ...this.getState(), sequence: clone(this.arrangement.sequencerBlocks), sequencerEnabled: this.arrangement.sequencerEnabled, runtime: { composer: this.composer.getRuntime(), step: this.nextStep, positionBeat: this.getPosition().beat, resumeNotes: this.running ? this.remainingNotes() : clone(this.resumeNotes),
      ...(this.override ? { clipOverride: detachedClip ? clone(this.override) : this.override } : {}),
      ...(this.pendingOverride ? { pendingOverride: detachedClip ? clone(this.pendingOverride) : this.pendingOverride } : {}) } };
  }
  saveSession(): JamSession { return this.snapshot(true); }
  private restoreClipRuntime(runtime: JamSession['runtime']): void {
    this.resumeNotes = Array.isArray(runtime?.resumeNotes) ? (runtime.resumeNotes as PlannedNote[]).map(n => ({ layerId: n.layerId, note: n.note, velocity: n.velocity, channel: n.channel, durationBeats: n.durationBeats, microMs: 0 })) : [];
    const override = runtime?.clipOverride as { clip: MidiClip; originBeat: number } | undefined;
    this.override = override ? { clip: clone(override.clip), originBeat: override.originBeat } : null;
    this.pendingOverride = runtime?.pendingOverride ? clone(runtime.pendingOverride as MidiClip) : null;
  }
  loadSession(raw: unknown): void {
    const session = migrateSession(raw); this.panic(); this.state = session; this.composer.reset(); this.composer.restore(session.runtime?.composer);
    this.stoppedBeat = typeof session.runtime?.positionBeat === 'number' ? Math.max(0, session.runtime.positionBeat) : 0;
    this.nextStep = typeof session.runtime?.step === 'number' ? Math.floor(session.runtime.step) : Math.ceil(this.stoppedBeat * 4);
    this.resetArrangementRuntime(session.arrangement || 'groove');
    this.arrangement.sequencerBlocks = session.sequence && session.sequence.length > 0 ? clone(session.sequence) : createDefaultSequence();
    this.arrangement.sequencerEnabled = session.sequencerEnabled !== undefined ? !!session.sequencerEnabled : true;
    this.state.sequencerEnabled = this.arrangement.sequencerEnabled;
    this.lastAtmosphereKey = ''; this.lastNotifySection = -1;
    this.events = []; this.controllers = []; this.eventEnds.clear(); this.timeline = []; this.tempos = []; this.anchors = []; this.restoreClipRuntime(session.runtime); this.syncVoiceBudgets(); this.applyRouting();
    this.midi.selectInput(this.state.midiInputPortId ?? (isNativePlugin() ? 'native-in' : 'all-inputs'));
    this.clock?.setBpm(this.state.bpm); this.clock?.setSwing(this.state.swing);
    this.resetFlow(); this.applySound(); this.remember(); this.notify();
  }
  /** Decodes a user-chosen audio file into the atmosphere loop. Runs entirely in the browser; the file is not stored. */
  async loadAtmosphereSample(data: ArrayBuffer, name: string): Promise<void> {
    await this.init(); await this.audio.ctx?.resume(); if (!this.bed) throw new Error('Dieser Browser kann keine Samples dekodieren.');
    await this.bed.loadSample(data, name); const current = this.state.atmosphere ?? { kind: 'sample' as const, level: 0.08, tone: 0.6, movement: 0.3 };
    this.updateSession({ atmosphere: { ...current, kind: 'sample', sampleName: name.slice(0, 120), level: current.kind === 'off' ? 0.08 : Math.min(0.10, current.level) } });
  }
  getAtmosphereSampleName(): string | null { return this.bed?.getSampleName() ?? null; }
}

export function generatePreview(session: JamSession, bars = 8): MidiClip {
  const composer = new JamComposer();
  if (session.runtime?.composer) { const runtime = clone(session.runtime.composer) as { frozenStarts?: Record<string, number> }; if (runtime.frozenStarts) for (const key of Object.keys(runtime.frozenStarts)) runtime.frozenStarts[key] = 0; composer.restore(runtime); }
  const length = Math.max(1, Math.min(128, Math.round(bars))) * 4; const notes: MidiClip['notes'] = []; const noteIds = new Map<string, number>();
  for (let step = 0; step < length * 4; step++) {
    const swingBeats = step % 2 ? session.swing * 0.1 : 0;
    for (const n of composer.planStep(step, session)) { const l = session.layers.find(layer => layer.id === n.layerId)!;
      const startBeat = Math.max(0, step / 4 + swingBeats + n.microMs * session.bpm / 60000);
      const baseId = `preview-${step}-${n.layerId}-${n.note}`; const ordinal = noteIds.get(baseId) || 0; noteIds.set(baseId, ordinal + 1);
      notes.push({ id: `${baseId}-${ordinal}`, layerId: n.layerId, note: n.note, velocity: n.velocity, channel: l.channel, startBeat,
        durationBeats: Math.min(n.durationBeats, length - startBeat) });
    }
  }
  return { version: 1, id: `preview-${session.sceneId}-${session.seed}`, name: `${session.name} · Vorschau`, createdAt: 0, style: session.style,
    root: session.root, scale: session.scale, bpm: session.bpm, lengthBeats: length, notes, tempos: [{ beat: 0, bpm: session.bpm }], extraEvents: [],
    tracks: session.layers.map(l => ({ id: l.id, name: l.name, channel: l.channel, color: l.color })) };
}

function layerSettingsGroup(layerId: string, old: LayerSettings, requested: LayerSettings): string {
  const keys = Object.keys(requested).filter(key => JSON.stringify((old as unknown as Record<string, unknown>)[key]) !== JSON.stringify((requested as unknown as Record<string, unknown>)[key]));
  if (keys.length !== 1) return '';
  const key = keys[0];
  if (key === 'audioPatch' || key === 'drumPatch') {
    const patch = requested[key] as Record<string, unknown> | undefined; const previous = old[key] as Record<string, unknown> | undefined;
    if (!patch) return '';
    const changes = [...new Set([...Object.keys(previous || {}), ...Object.keys(patch)])].filter(k => previous?.[k] !== patch[k]);
    return changes.length === 1 && typeof patch[changes[0]] === 'number' ? `${key}:${layerId}:${changes[0]}` : '';
  }
  return typeof (requested as unknown as Record<string, unknown>)[key] === 'number' ? `settings:${layerId}:${key}` : '';
}
function normalizeLayer(raw: JamLayer, fallback: JamLayer): JamLayer {
  if (raw.name !== undefined && (typeof raw.name !== 'string' || raw.name.length > 80)) throw new Error('Ungültiger Layername.');
  for (const key of ['muted', 'solo', 'locked', 'frozen'] as const) if (raw[key] !== undefined && typeof raw[key] !== 'boolean') throw new Error('Ungültiger Layer-Schalter.');
  const s = { ...fallback.settings, ...raw.settings }; const min = Math.round(clamp(s.minNote, 0, 126));
  const max = Math.round(clamp(s.maxNote, min, 127));
  const densityMin = clamp(s.mutationDensityMin ?? 0, 0, 1); const densityMax = clamp(s.mutationDensityMax ?? 1, densityMin, 1);
  const velocityMin = Math.round(clamp(s.velocityMin, 1, 127)); const velocityMax = Math.round(clamp(s.velocityMax, velocityMin, 127));
  return { ...fallback, ...raw, id: fallback.id, role: fallback.role, drumVoice: fallback.drumVoice,
    name: typeof raw.name === 'string' ? raw.name.slice(0, 80) : fallback.name, color: /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : fallback.color,
    volume: clamp(raw.volume ?? fallback.volume, 0, 1), channel: Math.round(clamp(raw.channel ?? fallback.channel, 1, 16)), outputId: typeof raw.outputId === 'string' ? raw.outputId : null,
    muted: !!raw.muted, solo: !!raw.solo, locked: !!raw.locked, frozen: !!raw.frozen,
    settings: { ...s, density: clamp(s.density, densityMin, densityMax), mutationDensityMin: densityMin, mutationDensityMax: densityMax,
      ...(typeof s.instrumentPresetId === 'string' && s.instrumentPresetId.length > 0 && s.instrumentPresetId.length <= 80 ? { instrumentPresetId: s.instrumentPresetId } : { instrumentPresetId: undefined }),
      ...(s.audioPatch !== undefined ? { audioPatch: sanitizeAudioPatch(s.audioPatch) } : {}), ...(s.drumPatch !== undefined ? { drumPatch: sanitizeDrumPatch(s.drumPatch, fallback.drumVoice || 'perc') } : {}),
      ...(s.drumModel !== undefined && (DRUM_MODELS as readonly string[]).includes(s.drumModel) ? { drumModel: s.drumModel as DrumModel } : {}),
      ...(s.droneStyle !== undefined && (DRONE_STYLES as readonly string[]).includes(s.droneStyle) ? { droneStyle: s.droneStyle as DroneStyle } : {}),
      ...(s.melodyStyle !== undefined && (MELODY_STYLES as readonly string[]).includes(s.melodyStyle) ? { melodyStyle: s.melodyStyle as MelodyStyle } : {}),
      ...(s.bassStyle !== undefined && (BASS_STYLES as readonly string[]).includes(s.bassStyle) ? { bassStyle: s.bassStyle as BassStyle } : {}),
      ...(s.ambientAlgorithm !== undefined ? { ambientAlgorithm: s.ambientAlgorithm === 'granularDrift' ? 'granularDrift' : 'harmonicDrone' } : {}),
      rhythmAlgorithm: (RHYTHM_ALGORITHMS as readonly string[]).includes(s.rhythmAlgorithm || '') ? s.rhythmAlgorithm : 'composed', minNote: min, maxNote: max, phraseBars: Math.round(clamp(s.phraseBars, 1, 16)),
      humanizeMs: clamp(s.humanizeMs, 0, 30), velocityMin, velocityMax,
      ...(s.chordPattern !== undefined && (CHORD_PATTERNS as readonly string[]).includes(s.chordPattern) ? { chordPattern: s.chordPattern } : {}),
      ...(s.chordPace !== undefined && (CHORD_PACES as readonly string[]).includes(s.chordPace) ? { chordPace: s.chordPace } : {}),
      ...(s.chordTexture !== undefined && (CHORD_TEXTURES as readonly string[]).includes(s.chordTexture) ? { chordTexture: s.chordTexture } : {}),
      ...(s.secondaryEnabled !== undefined ? { secondaryEnabled: !!s.secondaryEnabled } : {}),
      ...(s.secondaryTimbre !== undefined && (TIMBRES as readonly string[]).includes(s.secondaryTimbre) ? { secondaryTimbre: s.secondaryTimbre } : {}),
      ...(s.secondaryVolume !== undefined ? { secondaryVolume: clamp(Number(s.secondaryVolume), 0, 1) } : {}),
      ...(s.secondaryPattern !== undefined && (CHORD_PATTERNS as readonly string[]).includes(s.secondaryPattern) ? { secondaryPattern: s.secondaryPattern } : {}),
      timbre: (TIMBRES as readonly string[]).includes(s.timbre) ? s.timbre : 'warm' } };
}
export function validateSession(raw: JamSession): JamSession {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Ungültige Session.');
  for (const key of ['name', 'id', 'sceneId'] as const) if (raw[key] !== undefined && (typeof raw[key] !== 'string' || raw[key].length > 120)) throw new Error('Ungültige Session-Beschriftung.');
  for (const key of ['evolving', 'lowResource', 'deepMindEnabled', 'midiClockEnabled', 'macroAutomationEnabled'] as const) if (raw[key] !== undefined && typeof raw[key] !== 'boolean') throw new Error('Ungültiger Session-Schalter.');
  if (raw.layers !== undefined && (!Array.isArray(raw.layers) || raw.layers.length > 32 || !raw.layers.every(l => l && typeof l === 'object' && typeof l.id === 'string' && (!l.settings || (typeof l.settings === 'object' && !Array.isArray(l.settings)))))) throw new Error('Ungültige Layer in Session.');
  if (raw.macros !== undefined && (!raw.macros || typeof raw.macros !== 'object' || Array.isArray(raw.macros))) throw new Error('Ungültige Jam-Regler.');
  if (raw.runtime !== undefined) {
    if (!raw.runtime || typeof raw.runtime !== 'object' || Array.isArray(raw.runtime)) throw new Error('Ungültiger Wiedergabezustand.');
    for (const name of ['step', 'positionBeat']) { const value = raw.runtime[name]; if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e9)) throw new Error('Ungültige Wiedergabeposition.'); }
    const composer = new JamComposer(); composer.restore(raw.runtime.composer);
    if (raw.runtime.resumeNotes !== undefined) { const notes = raw.runtime.resumeNotes; if (!Array.isArray(notes) || notes.length > 64 || !notes.every(n => n && typeof n === 'object' && ['drone', 'chords', 'bass', 'melody'].includes(n.layerId) && Number.isInteger(n.note) && n.note >= 0 && n.note <= 127 && Number.isInteger(n.velocity) && n.velocity >= 1 && n.velocity <= 127 && typeof n.durationBeats === 'number' && Number.isFinite(n.durationBeats) && n.durationBeats > 0 && n.durationBeats <= 64 && (n.channel === undefined || Number.isInteger(n.channel) && n.channel >= 1 && n.channel <= 16))) throw new Error('Ungültige gehaltene Noten.'); }
    if (raw.runtime.clipOverride !== undefined) { const override = raw.runtime.clipOverride as { clip?: unknown; originBeat?: unknown }; if (!override || typeof override !== 'object' || typeof override.originBeat !== 'number' || !Number.isFinite(override.originBeat) || override.originBeat < 0 || override.originBeat > 1e9) throw new Error('Ungültige Clip-Position.'); validateClip(override.clip); }
    if (raw.runtime.pendingOverride !== undefined) validateClip(raw.runtime.pendingOverride);
  }
  const sceneId = typeof raw.sceneId === 'string' ? raw.sceneId : 'subterranean-pulse';
  const base = createSession(sceneId, raw.seed); const macros = { ...base.macros };
  for (const name of Object.keys(macros) as MacroName[]) macros[name] = clamp(raw.macros?.[name] ?? macros[name], 0, 1);
  const macroAutomationEnabled = raw.macroAutomationEnabled === true;
  const sanitizedFlow = raw.flow !== undefined ? sanitizeFlow(raw.flow) : base.flow ? { ...base.flow } : undefined;
  if (sanitizedFlow && raw.macroAutomationEnabled === undefined) {
    sanitizedFlow.enabled = false;
  }
  return { ...base, ...raw, version: 2, id: typeof raw.id === 'string' ? raw.id.slice(0, 100) : base.id,
    name: typeof raw.name === 'string' ? raw.name.slice(0, 120) : base.name, sceneId,
    style: raw.style === 'lofi' || raw.style === 'techno' ? raw.style : 'ambient', bpm: clamp(raw.bpm ?? base.bpm, 40, 180), swing: clamp(raw.swing ?? base.swing, 0, 0.75),
    root: Math.round(clamp(raw.root ?? base.root, 24, 84)), scale: typeof raw.scale === 'string' && Object.hasOwn(SCALE_INTERVALS, raw.scale) && raw.scale !== 'microtonal' ? raw.scale : 'dorian', seed: Number.isFinite(raw.seed) ? raw.seed >>> 0 : base.seed,
    evolving: typeof raw.evolving === 'boolean' ? raw.evolving : base.evolving, lowResource: !!raw.lowResource, deepMindEnabled: !!raw.deepMindEnabled,
    macroAutomationEnabled,
    ...(raw.atmosphere !== undefined ? { atmosphere: sanitizeAtmosphere(raw.atmosphere) } : base.atmosphere ? { atmosphere: base.atmosphere } : {}),
    ...(sanitizedFlow ? { flow: sanitizedFlow } : {}),
    ...(raw.pump !== undefined ? { pump: clamp(Number(raw.pump), 0, 1) } : base.pump !== undefined ? { pump: base.pump } : {}),
    ...(raw.ensemble !== undefined ? { ensemble: clamp(Number(raw.ensemble), 0, 1) } : base.ensemble !== undefined ? { ensemble: base.ensemble } : {}),
    ensembleGlue: raw.ensembleGlue !== undefined && Number.isFinite(Number(raw.ensembleGlue))
      ? clamp(Number(raw.ensembleGlue), 0, 1)
      : (base.ensembleGlue !== undefined ? clamp(base.ensembleGlue, 0, 1) : 0.78),
    mixClarity: raw.mixClarity !== undefined && Number.isFinite(Number(raw.mixClarity))
      ? clamp(Number(raw.mixClarity), 0, 1)
      : (base.mixClarity !== undefined ? clamp(base.mixClarity, 0, 1) : 0.75),
    ...(Array.isArray(raw.progressions) ? {
      progressions: raw.progressions
        .filter((p): p is number[] => Array.isArray(p) && p.length > 0)
        .slice(0, 8)
        .map(p => p.slice(0, 8).map(d => Math.round(clamp(Number(d) || 0, 0, 6))))
    } : base.progressions ? { progressions: base.progressions } : {}),
    ...(typeof raw.voicingFamily === 'string' && (VOICING_FAMILIES as readonly string[]).includes(raw.voicingFamily)
      ? { voicingFamily: raw.voicingFamily as VoicingFamily }
      : base.voicingFamily ? { voicingFamily: base.voicingFamily } : {}),
    midiFeel: typeof raw.midiFeel === 'string' && (MIDI_FEEL_MODES as readonly string[]).includes(raw.midiFeel)
      ? (raw.midiFeel as MidiFeelMode)
      : (base.midiFeel && (MIDI_FEEL_MODES as readonly string[]).includes(base.midiFeel) ? base.midiFeel : 'human'),
    ...(raw.effectsPatch !== undefined ? { effectsPatch: sanitizeEffectsPatch(raw.effectsPatch) } : {}),
    ...(raw.modRoutes !== undefined ? { modRoutes: sanitizeModRoutes(raw.modRoutes) } : {}),
    ...(raw.pinnedParams !== undefined ? { pinnedParams: sanitizePinnedParams(raw.pinnedParams, base) } : {}),
    ...(raw.globalOutputId !== undefined ? { globalOutputId: raw.globalOutputId === null ? null : typeof raw.globalOutputId === 'string' && raw.globalOutputId.length <= 512 ? raw.globalOutputId : (() => { throw new Error('Ungültiger globaler MIDI-Port.'); })() } : {}),
    ...(raw.midiClockEnabled !== undefined ? { midiClockEnabled: !!raw.midiClockEnabled } : {}),
    ...(raw.midiInputMode !== undefined && (['off', 'followHarmony', 'captureMotif', 'layerReplace'] as const).includes(raw.midiInputMode) ? { midiInputMode: raw.midiInputMode } : base.midiInputMode !== undefined ? { midiInputMode: base.midiInputMode } : {}),
    ...(raw.midiInputPortId !== undefined ? { midiInputPortId: raw.midiInputPortId === null ? null : typeof raw.midiInputPortId === 'string' ? raw.midiInputPortId.slice(0, 512) : null } : {}),
    ...(typeof raw.midiInputTargetLayerId === 'string' ? { midiInputTargetLayerId: raw.midiInputTargetLayerId.slice(0, 40) } : {}),
    ...(raw.hostSyncEnabled !== undefined ? { hostSyncEnabled: !!raw.hostSyncEnabled } : {}),
    ...(Array.isArray(raw.customMotifNotes) ? {
      customMotifNotes: raw.customMotifNotes
        .filter(n => n && typeof n === 'object' && typeof n.pos === 'number' && typeof n.degreeOffset === 'number')
        .slice(-8)
        .map(n => ({
          pos: Math.round(clamp(n.pos, 0, 15)),
          degreeOffset: Math.round(clamp(n.degreeOffset, -7, 14)),
          durationBeats: clamp(Number(n.durationBeats ?? 0.5), 0.1, 8),
          velocity: clamp(Number(n.velocity ?? 0.7), 0.1, 1),
          ...(typeof n.midiNote === 'number' && Number.isFinite(n.midiNote) ? { midiNote: Math.round(clamp(n.midiNote, 0, 127)) } : {}),
        }))
    } : {}),
    ...(raw.chordLoopMode !== undefined && (['A', 'AB', 'ABC', 'ABCD'] as const).includes(raw.chordLoopMode) ? { chordLoopMode: raw.chordLoopMode } : base.chordLoopMode ? { chordLoopMode: base.chordLoopMode } : {}),
    ...(raw.manualHarmonyDegree === null ? { manualHarmonyDegree: null } : typeof raw.manualHarmonyDegree === 'number' && Number.isFinite(raw.manualHarmonyDegree) ? { manualHarmonyDegree: Math.round(clamp(raw.manualHarmonyDegree, 0, 12)) } : {}),
    ...(raw.latchedHarmony && typeof raw.latchedHarmony === 'object' && Array.isArray(raw.latchedHarmony.notes) && raw.latchedHarmony.notes.length > 0 && raw.latchedHarmony.notes.length <= 8 && typeof raw.latchedHarmony.root === 'number' && Number.isFinite(raw.latchedHarmony.root) && typeof raw.latchedHarmony.degree === 'number' && Number.isFinite(raw.latchedHarmony.degree) && typeof raw.latchedHarmony.name === 'string'
      ? { latchedHarmony: { degree: Math.round(clamp(raw.latchedHarmony.degree, 0, 12)), root: Math.round(clamp(raw.latchedHarmony.root, 0, 127)), notes: raw.latchedHarmony.notes.map(n => Math.round(clamp(Number(n) || 0, 0, 127))), name: raw.latchedHarmony.name.slice(0, 30) } }
      : { latchedHarmony: null }),
    volume: clamp(raw.volume ?? base.volume, 0, 1), outputMode: ['internal', 'midi', 'both'].includes(raw.outputMode) ? raw.outputMode : 'internal',
    pinned: Array.isArray(raw.pinned) ? [...new Set(raw.pinned.filter(p => ['movement', 'density', 'warmth', 'space'].includes(p)))] : base.pinned,
    ...(raw.arrangement !== undefined && ['groove', 'chorus', 'breakdown', 'buildup', 'silent'].includes(raw.arrangement) ? { arrangement: raw.arrangement } : {}),
    ...(Array.isArray(raw.sequence) ? { sequence: raw.sequence.map((b, i) => ({ id: typeof b.id === 'string' ? b.id : `seq-${i}`, section: ['groove', 'chorus', 'breakdown', 'buildup', 'silent'].includes(b.section) ? b.section : 'groove', bars: Math.round(clamp(b.bars ?? 4, 1, 64)), label: typeof b.label === 'string' ? b.label.slice(0, 80) : undefined, ...(b.macroTargets && typeof b.macroTargets === 'object' ? { macroTargets: b.macroTargets } : {}) })) } : {}),
    sequencerEnabled: raw.sequencerEnabled !== undefined ? !!raw.sequencerEnabled : (base.sequencerEnabled ?? true),
    ...(raw.customMacrosEnabled !== undefined ? { customMacrosEnabled: !!raw.customMacrosEnabled } : {}),
    ...(raw.chaosEnabled !== undefined ? { chaosEnabled: !!raw.chaosEnabled } : {}),
    ...(raw.chaosMode !== undefined && (['manual', 'calm', 'pulse', 'wild'] as const).includes(raw.chaosMode) ? { chaosMode: raw.chaosMode } : {}),
    ...(Array.isArray(raw.customMacros) ? {
      customMacros: raw.customMacros.map(m => ({
        id: typeof m.id === 'string' ? m.id : `macro-${Date.now()}`,
        name: typeof m.name === 'string' ? m.name.slice(0, 50) : 'Neues Makro',
        color: typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#f59e0b',
        value: clamp(Number(m.value ?? 0.5), 0, 1),
        targets: Array.isArray(m.targets) ? m.targets.map(t => {
          const targetObj: CustomMacroTarget = {
            id: typeof t.id === 'string' ? t.id : `t-${Date.now()}`,
            param: typeof t.param === 'string' ? t.param : 'macro:space',
            min: clamp(Number(t.min ?? 0), -100, 100),
            max: clamp(Number(t.max ?? 1), -100, 100),
          };
          if (typeof t.label === 'string' && t.label.trim()) {
            targetObj.label = t.label.slice(0, 60);
          }
          if (t.inverted) {
            targetObj.inverted = true;
          }
          return targetObj;
        }) : []
      }))
    } : { customMacros: clone(INITIAL_CUSTOM_MACROS) }),
    ...(raw.effectChain && typeof raw.effectChain === 'object' ? {
      effectChain: {
        mode: (['parallel', 'delay-into-reverb', 'reverb-into-delay'] as const).includes(raw.effectChain.mode) ? raw.effectChain.mode : 'parallel',
        modules: Array.isArray(raw.effectChain.modules) ? raw.effectChain.modules.map(mod => ({
          id: (['eq', 'warmth', 'flutter', 'delay', 'reverb', 'pump'] as const).includes(mod.id) ? mod.id : 'delay',
          name: typeof mod.name === 'string' ? mod.name : mod.id,
          bypassed: !!mod.bypassed
        })) : DEFAULT_EFFECT_MODULES
      }
    } : { effectChain: { mode: 'parallel', modules: DEFAULT_EFFECT_MODULES } }),
    ...(Array.isArray(raw.workspaceModules) ? {
      workspaceModules: raw.workspaceModules.map(String)
    } : { workspaceModules: DEFAULT_WORKSPACE_MODULES }),
    macros, layers: base.layers.map(l => normalizeLayer(raw.layers?.find(r => r.id === l.id) || l, l)),
    changes: Array.isArray(raw.changes) ? raw.changes.filter(c => c && typeof c.label === 'string' && typeof c.beat === 'number' && Number.isFinite(c.beat)).slice(-30) : [],
    deepMindChannel: Math.round(clamp(raw.deepMindChannel ?? 1, 1, 16)) };
}
export function migrateSession(raw: unknown): JamSession {
  if (!raw || typeof raw !== 'object') throw new Error('Keine gültige Sessiondatei.');
  const r = raw as Record<string, unknown>;
  if (r.version === 2 && Array.isArray(r.layers)) return validateSession(r as unknown as JamSession);
  if (typeof r.bpm === 'number' && Array.isArray(r.layers) && r.ambientParams && typeof r.ambientParams === 'object') {
    const ambient = r.ambientParams as Partial<AmbientSynthParams>; const session = createSession();
    session.name = typeof r.name === 'string' ? r.name : 'Importierte ECHO GARDEN Session'; session.bpm = r.bpm;
    session.root = ambient.rootNote ?? 50; session.scale = ambient.scale || 'dorian'; session.seed = typeof r.seed === 'number' ? r.seed : session.seed;
    session.swing = typeof r.swing === 'number' ? r.swing : 0; session.evolving = !!r.globalEvolveActive; session.lowResource = !!r.lowResourceMode;
    for (const old of r.layers as Array<Record<string, unknown>>) {
      const layer = session.layers.find(l => old.type === 'drum' ? l.drumVoice === old.drumVoice : l.role === 'drone'); if (!layer) continue;
      if (typeof old.volume === 'number') layer.volume = old.volume; layer.muted = !!old.muted; layer.solo = !!old.solo; layer.locked = !!old.locked;
      if (typeof old.midiChannel === 'number') layer.channel = old.midiChannel;
      if (layer.role === 'drone') { const { rootNote: _root, scale: _scale, ...patch } = ambient; layer.settings.audioPatch = sanitizeAudioPatch(patch); if (old.algorithmType === 'granularDrift') layer.settings.ambientAlgorithm = 'granularDrift'; }
      if (layer.drumVoice && r.drumParams && typeof r.drumParams === 'object') { const patch = (r.drumParams as Record<string, unknown>)[layer.drumVoice]; if (patch) layer.settings.drumPatch = sanitizeDrumPatch(patch, layer.drumVoice); }
    }
    if (r.effectsParams) session.effectsPatch = sanitizeEffectsPatch(r.effectsParams);
    if (r.modRoutes) session.modRoutes = sanitizeModRoutes(r.modRoutes);
    return validateSession(session);
  }
  throw new Error('Unbekanntes Sessionformat. Erwartet instajammable v2 oder ein ECHO GARDEN Projekt.');
}
