import type { AtmosphereSettings, BassStyle, DroneStyle, DrumModel, FlowSettings, JamLayer, JamSession, MacroName, MelodyStyle, SceneDefinition, VoicingFamily } from '../../types/jam';
import type { EffectsParams } from '../../types';
import { getInstrumentPresetById } from './instrumentPresets';

/**
 * Curated 16-scene catalogue organized into 4 stylistic families (4 x 4).
 */
export const SCENES: SceneDefinition[] = [
  // Family 1: Psybient & Analog Space (4)
  {
    id: 'subterranean-pulse',
    name: 'Subterranean Pulse',
    description: 'Rolling analog sub bass, 7/8 polymetric shakers, and interwoven dual-pad space textures.',
    style: 'ambient',
    bpm: 86,
    root: 50,
    scale: 'aeolian',
    mood: 'Psybient · 7/8 Groove',
  },
  {
    id: 'amber-sequencer',
    name: 'Amber Sequencer',
    description: 'Luminous Lydian analog horizon pads over an 8th-note sub sequence and gentle 16th-note pulse.',
    style: 'ambient',
    bpm: 78,
    root: 53,
    scale: 'lydian',
    mood: 'Space · Analog Sequence',
  },
  {
    id: 'biosphere-bloom',
    name: 'Biosphere Bloom',
    description: 'Pendulum arpeggios, sweeping filter waves, and a driving analog sub sequence.',
    style: 'ambient',
    bpm: 90,
    root: 45,
    scale: 'aeolian',
    mood: 'Psybient · Filter Wave',
  },
  {
    id: 'orbital-echoes',
    name: 'Orbital Echoes',
    description: 'Wide 70s string ensemble and shimmer dual pads floating over a slow half-time pulse and drifting bells.',
    style: 'ambient',
    bpm: 82,
    root: 52,
    scale: 'dorian',
    mood: 'Space Pulse · Half-Time',
  },

  // Family 2: Cozy & Rainy Lo-Fi (4)
  {
    id: 'velvet-rain',
    name: 'Velvet Rain',
    description: 'Soft felt voicings, velvet sine sub pocket, and dusty rain-soaked beats.',
    style: 'lofi',
    bpm: 70,
    root: 43,
    scale: 'aeolian',
    mood: 'Lo-Fi · Rainy Pocket',
  },
  {
    id: 'midnight-lanterns',
    name: 'Midnight Lanterns',
    description: 'Warm electric piano chords, deep woody upright walking bass, and a laid-back chillhop boom-bap groove.',
    style: 'lofi',
    bpm: 76,
    root: 50,
    scale: 'dorian',
    mood: 'Lo-Fi · Warm Electric Piano',
  },
  {
    id: 'autumn-platform',
    name: 'Autumn Platform',
    description: 'Spacious lo-fi 7th chords, flatwound sub pocket, warm pluck hooks, and brushed dust groove.',
    style: 'lofi',
    bpm: 73,
    root: 48,
    scale: 'aeolian',
    mood: 'Lo-Fi · Late Evening',
  },
  {
    id: 'harbor-dusk',
    name: 'Harbor Dusk',
    description: 'No drums. Broken felted celesta chords, breathing velvet sub, and steady window rain.',
    style: 'lofi',
    bpm: 66,
    root: 46,
    scale: 'lydian',
    mood: 'Lo-Fi · Rainy Calm',
  },

  // Family 3: Deep Dub & Hypnotic Techno (4)
  {
    id: 'echo-chamber',
    name: 'Echo Chamber',
    description: 'Deep 4/4 sub kick, offbeat dub chord stabs in stereo tape delay, offbeat hats, and subtle rim echoes.',
    style: 'techno',
    bpm: 112,
    root: 45,
    scale: 'aeolian',
    mood: 'Deep Dub · Tape Echo',
  },
  {
    id: 'submerged-transit',
    name: 'Submerged Transit',
    description: 'Heavy Phrygian sub drops, dark fifth monoliths, offbeat echoes, and a broken dub stepper.',
    style: 'techno',
    bpm: 104,
    root: 43,
    scale: 'phrygian',
    mood: 'Deep Dub · Sparse Phrygian',
  },
  {
    id: 'fog-harbor-4am',
    name: 'Fog Harbor 4AM',
    description: 'Hypnotic late-night dub techno with Euclidean chord stabs, rolling sub bass, and 16th shaker flow.',
    style: 'techno',
    bpm: 118,
    root: 53,
    scale: 'aeolian',
    mood: 'Hypnotic Dub · 4AM Pulse',
  },
  {
    id: 'magnetic-horizon',
    name: 'Magnetic Horizon',
    description: 'Broken dub rhythms, warm analog sub bass, delayed string stabs, and intricate counter-melodies.',
    style: 'techno',
    bpm: 98,
    root: 50,
    scale: 'dorian',
    mood: 'Broken Dub · Deep Groove',
  },

  // Family 4: Pure Drones, Sacred Space & Neo-Classical (4)
  {
    id: 'obsidian-monolith',
    name: 'Obsidian Monolith',
    description: 'No drums. Massive Phrygian power drones, eternal pads, and an immovable sub pedal.',
    style: 'ambient',
    bpm: 58,
    root: 45,
    scale: 'phrygian',
    mood: 'Sacred Drone · Deep Space',
  },
  {
    id: 'zero-gravity-veil',
    name: 'Zero Gravity Veil',
    description: 'No drums. Weightless Lydian shimmer horizons, crystalline halo drones, and infinite cathedral space.',
    style: 'ambient',
    bpm: 52,
    root: 52,
    scale: 'lydian',
    mood: 'Deep Space · Weightless',
  },
  {
    id: 'glacier-chapel',
    name: 'Glacier Chapel',
    description: 'Symphonic bowed string ensemble, evolving fifth drones, cinematic melody arcs, and soft brush reflections.',
    style: 'ambient',
    bpm: 64,
    root: 50,
    scale: 'aeolian',
    mood: 'Orchestral · Sacred Hall',
  },
  {
    id: 'tidal-sanctuary',
    name: 'Tidal Sanctuary',
    description: 'No drums. Binaural breathing bowls, warm gliding sub, rippling Lydian chords, and gentle 7-step streams.',
    style: 'ambient',
    bpm: 60,
    root: 48,
    scale: 'lydian',
    mood: 'Sacred · Calm Water',
  },
];

export const LEGACY_SCENE_ALIASES: Record<string, string> = {
  'dorian-dawn': 'amber-sequencer',
  'tidal-glass': 'tidal-sanctuary',
  'night-orbit': 'obsidian-monolith',
  'moss-pulse': 'subterranean-pulse',
  'ultimae-drift': 'orbital-echoes',
  'still-water': 'tidal-sanctuary',
  'rain-window': 'harbor-dusk',
  'deep-dub': 'echo-chamber',
  'night-rumble': 'submerged-transit',
  'dusty-keys': 'midnight-lanterns',
  'late-train': 'autumn-platform',
  'blue-hour': 'velvet-rain',
  'streamlight': 'velvet-rain',
  'cbl-hydroponic': 'subterranean-pulse',
  'cbl-interloper': 'biosphere-bloom',
  'symphonic-dawn': 'glacier-chapel',
  'cbl-carbon-oasis': 'amber-sequencer',
  'nils-felt-hall': 'harbor-dusk',
  'solar-fields-orbit': 'biosphere-bloom',
  'berlin-dub-techno': 'fog-harbor-4am',
  'jon-hopkins-pulse': 'magnetic-horizon',
  'eno-apollo-zero': 'zero-gravity-veil',
  'tokyo-midnight-rain': 'midnight-lanterns',
  'cathedral-adagio': 'glacier-chapel',
};

export function resolveSceneId(sceneId: string): string {
  return LEGACY_SCENE_ALIASES[sceneId] || sceneId;
}

const COLORS = ['#9bbba7', '#e4be76', '#9dadd5', '#d39cac', '#db9d76', '#c8be93', '#93c2c6', '#b2a5cf'];

interface LayerTuning {
  instrumentPresetId?: string;
  volume?: number;
  density?: number;
  muted?: boolean;
  timbre?: JamLayer['settings']['timbre'];
  velocityMax?: number;
  humanizeMs?: number;
  audioPatch?: JamLayer['settings']['audioPatch'];
  drumPatch?: JamLayer['settings']['drumPatch'];
  drumModel?: DrumModel;
  droneStyle?: DroneStyle;
  melodyStyle?: MelodyStyle;
  bassStyle?: BassStyle;
  rhythmAlgorithm?: JamLayer['settings']['rhythmAlgorithm'];
  chordPattern?: JamLayer['settings']['chordPattern'];
  chordPace?: JamLayer['settings']['chordPace'];
  chordTexture?: JamLayer['settings']['chordTexture'];
  secondaryEnabled?: boolean;
  secondaryTimbre?: JamLayer['settings']['timbre'];
  secondaryVolume?: number;
  secondaryPattern?: JamLayer['settings']['chordPattern'];
}

interface Tuning {
  macros?: Partial<Record<MacroName, number>>;
  swing?: number;
  atmosphere?: AtmosphereSettings;
  pump?: number;
  ensemble?: number;
  ensembleGlue?: number;
  mixClarity?: number;
  flow?: FlowSettings;
  progressions?: number[][];
  voicingFamily?: VoicingFamily;
  effectsPatch?: JamSession['effectsPatch'];
  layers?: Partial<Record<string, LayerTuning>>;
}

const bed = (kind: AtmosphereSettings['kind'], level: number, tone = 0.5, movement = 0.4): AtmosphereSettings => ({
  kind,
  level: Math.max(0, Math.min(0.10, level)),
  tone,
  movement,
});

const SCENE_TUNING: Record<string, Tuning> = {
  // =========================================================================
  // FAMILY 1: PSYBIENT & ANALOG SPACE
  // =========================================================================
  'subterranean-pulse': {
    swing: 0.14,
    atmosphere: bed('air', 0, 0.52, 0.45),
    pump: 0.24,
    ensemble: 0.60,
    ensembleGlue: 0.84,
    mixClarity: 0.80,
    progressions: [[0, 5, 6, 4], [0, 3, 5, 6]],
    voicingFamily: 'sus',
    effectsPatch: { reverbSize: 0.85, reverbDecay: 5.8, reverbMix: 0.40, delayFeedback: 0.54 },
    macros: { space: 0.80, warmth: 0.68, movement: 0.48, density: 0.50 },
    flow: { enabled: true, bars: 16, depth: 0.50 },
    layers: {
      drone: { instrumentPresetId: 'drone-analog-swarm', volume: 0.52, droneStyle: 'shiftingFifth' },
      chords: {
        instrumentPresetId: 'chords-cbl-hydroponic',
        timbre: 'wash', volume: 0.56, density: 0.82, chordPattern: 'pulse', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2550 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.56, secondaryPattern: 'wave',
      },
      bass: { instrumentPresetId: 'bass-warm-analog-sub', volume: 0.72, density: 0.88, bassStyle: 'psybientRolling' },
      melody: { instrumentPresetId: 'melody-analog-pluck', timbre: 'warm', volume: 0.42, density: 0.48, melodyStyle: 'arpCascade' },
      kick: { instrumentPresetId: 'kick-punch-click', volume: 0.76, density: 0.65, rhythmAlgorithm: 'psybientGroove' },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', volume: 0.26, density: 0.40, drumModel: 'rim', rhythmAlgorithm: 'psybientGroove' },
      hihat: { instrumentPresetId: 'hat-polyrhythm', volume: 0.32, density: 0.62, drumModel: 'shakerHat', rhythmAlgorithm: 'polymetric' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', volume: 0.34, density: 0.52, drumModel: 'shaker', rhythmAlgorithm: 'psybientGroove' },
    },
  },

  'amber-sequencer': {
    swing: 0.08,
    atmosphere: bed('tape', 0, 0.48, 0.44),
    pump: 0.18,
    ensemble: 0.65,
    ensembleGlue: 0.82,
    mixClarity: 0.82,
    progressions: [[0, 1, 4, 2], [0, 4, 1, 5]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.88, reverbDecay: 6.8, reverbMix: 0.44, delayFeedback: 0.48 },
    macros: { space: 0.80, warmth: 0.68, movement: 0.44, density: 0.48 },
    flow: { enabled: true, bars: 16, depth: 0.50 },
    layers: {
      drone: { instrumentPresetId: 'drone-deep-earth-root', volume: 0.52, droneStyle: 'rootFifth' },
      chords: {
        instrumentPresetId: 'chords-ambient-wash',
        timbre: 'wash', volume: 0.54, density: 0.80, chordPattern: 'analogHorizon', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2450 },
        secondaryEnabled: true, secondaryTimbre: 'air', secondaryVolume: 0.52, secondaryPattern: 'pad',
      },
      bass: { instrumentPresetId: 'bass-deep-sub-808', volume: 0.66, density: 0.78, bassStyle: 'analogSeq8', audioPatch: { filterCutoff: 185 } },
      melody: { instrumentPresetId: 'melody-glass-kalimba', timbre: 'glass', volume: 0.40, density: 0.46, melodyStyle: 'analogSeq16' },
      kick: { instrumentPresetId: 'kick-ambient-heartbeat', volume: 0.46, density: 0.48, rhythmAlgorithm: 'cinematicHeart' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, volume: 0.16, density: 0.28, drumModel: 'brush', rhythmAlgorithm: 'cinematicHeart' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', volume: 0.22, density: 0.42, drumModel: 'shakerHat', rhythmAlgorithm: 'cinematicHeart' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', volume: 0.28, density: 0.38, drumModel: 'glassDrop', rhythmAlgorithm: 'cinematicHeart' },
    },
  },

  'biosphere-bloom': {
    swing: 0.10,
    atmosphere: bed('air', 0, 0.56, 0.48),
    pump: 0.24,
    ensemble: 0.62,
    ensembleGlue: 0.86,
    mixClarity: 0.84,
    progressions: [[0, 6, 5, 3], [0, 3, 2, 5]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.86, reverbDecay: 6.2, reverbMix: 0.42, delayFeedback: 0.54 },
    macros: { space: 0.82, warmth: 0.70, movement: 0.54, density: 0.54 },
    flow: { enabled: true, bars: 16, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-granular-cloud', volume: 0.50, droneStyle: 'quartalStack' },
      chords: {
        instrumentPresetId: 'chords-shimmer-cathedral',
        timbre: 'shimmer', volume: 0.54, density: 0.80, chordPattern: 'pendulumArp', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2750 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.52, secondaryPattern: 'broken',
      },
      bass: { instrumentPresetId: 'bass-warm-analog-sub', volume: 0.72, density: 0.88, bassStyle: 'berlinSequence', audioPatch: { filterCutoff: 260 } },
      melody: { instrumentPresetId: 'melody-celesta-bells', timbre: 'celeste', volume: 0.42, density: 0.52, melodyStyle: 'filterWaveSeq' },
      kick: { instrumentPresetId: 'kick-sub-808-boom', volume: 0.76, density: 0.65, rhythmAlgorithm: 'psybientGroove' },
      snare: { instrumentPresetId: 'snare-dub-echo-clap', volume: 0.28, density: 0.42, drumModel: 'clap', rhythmAlgorithm: 'psybientGroove' },
      hihat: { instrumentPresetId: 'hat-909-crisp', volume: 0.30, density: 0.64, drumModel: 'closedHat', rhythmAlgorithm: 'psybientGroove' },
      perc: { instrumentPresetId: 'perc-dub-conga', volume: 0.36, density: 0.54, drumModel: 'conga', rhythmAlgorithm: 'markov' },
    },
  },

  'orbital-echoes': {
    swing: 0.08,
    atmosphere: bed('air', 0, 0.52, 0.50),
    pump: 0.22,
    ensemble: 0.60,
    ensembleGlue: 0.80,
    mixClarity: 0.78,
    progressions: [[0, 2, 5, 4], [0, 5, 2, 6]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.88, reverbDecay: 6.2, reverbMix: 0.40, delayFeedback: 0.54 },
    macros: { space: 0.84, warmth: 0.68, movement: 0.46, density: 0.48 },
    flow: { enabled: true, bars: 16, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-deep-earth-root', volume: 0.58, droneStyle: 'infiniteRibbon' },
      chords: {
        instrumentPresetId: 'chords-cell-solina',
        timbre: 'solina', volume: 0.56, density: 0.82, chordPattern: 'pulse', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { voiceEngine: 'analogEnsemble', filterCutoff: 2450 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.56, secondaryPattern: 'wave',
      },
      bass: { instrumentPresetId: 'bass-dub-roller', volume: 0.64, density: 0.72, bassStyle: 'pulse8', audioPatch: { filterCutoff: 265 } },
      melody: { instrumentPresetId: 'melody-apollo-chime', timbre: 'bell', volume: 0.38, density: 0.44, melodyStyle: 'motif' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', volume: 0.42, density: 0.55, rhythmAlgorithm: 'halftime' },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', volume: 0.24, density: 0.50, drumModel: 'rim', rhythmAlgorithm: 'halftime' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', volume: 0.24, density: 0.45, drumModel: 'shakerHat', rhythmAlgorithm: 'halftime' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', volume: 0.36, density: 0.45, drumModel: 'tablaTick', rhythmAlgorithm: 'halftime' },
    },
  },

  // =========================================================================
  // FAMILY 2: COZY & RAINY LO-FI
  // =========================================================================
  'velvet-rain': {
    swing: 0.34,
    atmosphere: bed('rain', 0.05, 0.50, 0.35),
    pump: 0.24,
    ensemble: 0.35,
    ensembleGlue: 0.85,
    mixClarity: 0.76,
    progressions: [[0, 3, 5, 4], [0, 5, 3, 6]],
    voicingFamily: 'lofiOpen',
    effectsPatch: { reverbSize: 0.62, reverbDecay: 2.8, reverbMix: 0.26, masterDrive: 0.10 },
    macros: { space: 0.62, warmth: 0.78, movement: 0.42, density: 0.54 },
    flow: { enabled: true, bars: 8, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-granular-cloud', volume: 0.20, density: 0.78, droneStyle: 'warmSubBed' },
      chords: {
        instrumentPresetId: 'chords-nils-felt',
        timbre: 'keys', volume: 0.62, density: 0.82, chordPattern: 'feltVoicing', chordPace: '2-bars', chordTexture: 'octave',
        audioPatch: { filterCutoff: 1620 },
        secondaryEnabled: true, secondaryTimbre: 'warm', secondaryVolume: 0.36, secondaryPattern: 'wave',
      },
      bass: { instrumentPresetId: 'bass-velvet-sine-sub', volume: 0.80, density: 0.84, bassStyle: 'lofiPocket' },
      melody: { instrumentPresetId: 'melody-nordic-felt', timbre: 'keys', volume: 0.38, density: 0.38, velocityMax: 76, melodyStyle: 'feltPhrase' },
      kick: { instrumentPresetId: 'kick-sp404-pillow', volume: 0.82, density: 0.68, rhythmAlgorithm: 'softDustBeat' },
      snare: { instrumentPresetId: 'snare-ghost-brush', volume: 0.56, density: 0.50, drumModel: 'brush', rhythmAlgorithm: 'softDustBeat' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', volume: 0.28, density: 0.58, drumModel: 'shakerHat', rhythmAlgorithm: 'softDustBeat' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', volume: 0.24, density: 0.38, drumModel: 'vinylTick', rhythmAlgorithm: 'softDustBeat' },
    },
  },

  'midnight-lanterns': {
    swing: 0.38,
    atmosphere: bed('vinyl', 0.05, 0.52, 0.30),
    pump: 0.28,
    ensemble: 0.35,
    ensembleGlue: 0.88,
    mixClarity: 0.78,
    progressions: [[0, 3, 1, 4], [0, 5, 3, 4]],
    voicingFamily: 'lofiOpen',
    effectsPatch: { reverbSize: 0.56, reverbDecay: 2.2, reverbMix: 0.22, masterDrive: 0.14 },
    macros: { space: 0.56, warmth: 0.78, movement: 0.42, density: 0.62 },
    flow: { enabled: true, bars: 8, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-analog-swarm', volume: 0.20, droneStyle: 'rootFifth' },
      chords: {
        instrumentPresetId: 'chords-dusty-rhodes',
        timbre: 'keys', volume: 0.64, density: 0.85, chordPattern: 'lofiSpread', chordPace: '2-bars', chordTexture: 'octave',
        audioPatch: { filterCutoff: 1550 },
        secondaryEnabled: true, secondaryTimbre: 'celeste', secondaryVolume: 0.32, secondaryPattern: 'wave',
      },
      bass: { instrumentPresetId: 'bass-woody-upright', volume: 0.82, density: 0.88, bassStyle: 'jazzWalk', audioPatch: { filterCutoff: 285 } },
      melody: { instrumentPresetId: 'melody-tape-flute', timbre: 'air', volume: 0.38, density: 0.36, melodyStyle: 'lofiHook' },
      kick: { instrumentPresetId: 'kick-sp404-pillow', volume: 0.88, density: 0.75, rhythmAlgorithm: 'chillhopBoomBap' },
      snare: { instrumentPresetId: 'snare-tea-towel-70s', volume: 0.66, density: 0.56, drumModel: 'brush', rhythmAlgorithm: 'chillhopBoomBap' },
      hihat: { instrumentPresetId: 'hat-tape-sizzle', volume: 0.34, density: 0.66, drumModel: 'closedHat', rhythmAlgorithm: 'chillhopBoomBap' },
      perc: { instrumentPresetId: 'perc-woodblock-pop', volume: 0.26, density: 0.44, drumModel: 'woodblock', rhythmAlgorithm: 'chillhopBoomBap' },
    },
  },

  'autumn-platform': {
    swing: 0.36,
    atmosphere: bed('vinyl', 0.05, 0.48, 0.32),
    pump: 0.26,
    ensemble: 0.35,
    ensembleGlue: 0.86,
    mixClarity: 0.80,
    progressions: [[0, 5, 3, 4], [0, 3, 6, 2]],
    voicingFamily: 'lofiOpen',
    effectsPatch: { reverbSize: 0.58, reverbDecay: 2.4, reverbMix: 0.24, masterDrive: 0.13 },
    macros: { space: 0.58, warmth: 0.76, movement: 0.45, density: 0.60 },
    flow: { enabled: true, bars: 8, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-abyssal-sub', volume: 0.20, droneStyle: 'pedalTonic' },
      chords: {
        instrumentPresetId: 'chords-kupla-cozy',
        timbre: 'keys', volume: 0.62, density: 0.82, chordPattern: 'lofiSpread', chordPace: '2-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 1450 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.34, secondaryPattern: 'pad',
      },
      bass: { instrumentPresetId: 'bass-motown-flatwound', volume: 0.80, density: 0.85, bassStyle: 'lofiPocket', audioPatch: { filterCutoff: 270 } },
      melody: { instrumentPresetId: 'melody-pure-sine', timbre: 'bell', volume: 0.38, density: 0.36, melodyStyle: 'warmPluckHook' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', volume: 0.84, density: 0.70, rhythmAlgorithm: 'softDustBeat' },
      snare: { instrumentPresetId: 'snare-sp404-thwack', volume: 0.62, density: 0.52, drumModel: 'clap', rhythmAlgorithm: 'softDustBeat' },
      hihat: { instrumentPresetId: 'hat-tape-sizzle', volume: 0.32, density: 0.62, drumModel: 'closedHat', rhythmAlgorithm: 'softDustBeat' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', volume: 0.26, density: 0.42, drumModel: 'shaker', rhythmAlgorithm: 'softDustBeat' },
    },
  },

  'harbor-dusk': {
    swing: 0.28,
    atmosphere: bed('rain', 0.05, 0.54, 0.30),
    ensemble: 0.40,
    ensembleGlue: 0.82,
    mixClarity: 0.72,
    progressions: [[0, 4, 2, 5], [0, 2, 4, 1]],
    voicingFamily: 'lofiOpen',
    effectsPatch: { reverbSize: 0.80, reverbDecay: 4.8, reverbMix: 0.36, delayFeedback: 0.36 },
    macros: { space: 0.80, warmth: 0.68, movement: 0.28, density: 0.34 },
    layers: {
      drone: { instrumentPresetId: 'drone-cathedral-cello', volume: 0.44, droneStyle: 'rootOctave' },
      chords: {
        instrumentPresetId: 'chords-celeste-hall',
        timbre: 'celeste', volume: 0.58, density: 0.80, chordPattern: 'broken', chordPace: '4-bars', chordTexture: 'octave',
        audioPatch: { filterCutoff: 2150 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.50, secondaryPattern: 'wave',
      },
      bass: { instrumentPresetId: 'bass-velvet-sine-sub', volume: 0.46, density: 0.42, bassStyle: 'breathingSub' },
      melody: { instrumentPresetId: 'melody-nordic-felt', timbre: 'keys', volume: 0.40, density: 0.38, velocityMax: 72, melodyStyle: 'callResponse' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', muted: true, rhythmAlgorithm: 'softDustBeat' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, drumModel: 'brush', rhythmAlgorithm: 'softDustBeat' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', muted: true, drumModel: 'shakerHat', rhythmAlgorithm: 'softDustBeat' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', muted: true, drumModel: 'glassDrop', rhythmAlgorithm: 'softDustBeat' },
    },
  },

  // =========================================================================
  // FAMILY 3: DEEP DUB & HYPNOTIC TECHNO
  // =========================================================================
  'echo-chamber': {
    swing: 0.10,
    atmosphere: bed('tape', 0, 0.48, 0.35),
    pump: 0.44,
    ensemble: 0.45,
    ensembleGlue: 0.88,
    mixClarity: 0.86,
    progressions: [[0, 0, 5, 3], [0, 3, 5, 4]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.78, reverbDecay: 4.2, reverbMix: 0.34, delayFeedback: 0.58 },
    macros: { space: 0.72, warmth: 0.64, movement: 0.42, density: 0.60 },
    flow: { enabled: true, bars: 16, depth: 0.60 },
    layers: {
      drone: { instrumentPresetId: 'drone-abyssal-sub', volume: 0.38, density: 0.82, droneStyle: 'subCatharsis' },
      chords: {
        instrumentPresetId: 'chords-dub-stabs',
        timbre: 'dub', volume: 0.60, density: 0.85, chordPattern: 'dubStabDelay', chordPace: '4-bars',
        audioPatch: { filterCutoff: 920 },
        secondaryEnabled: true, secondaryTimbre: 'air', secondaryVolume: 0.48, secondaryPattern: 'pad',
      },
      bass: { instrumentPresetId: 'bass-dub-roller', volume: 0.74, density: 0.90, bassStyle: 'dubOffbeat', audioPatch: { filterCutoff: 235 } },
      melody: { instrumentPresetId: 'melody-glass-kalimba', timbre: 'glass', volume: 0.32, density: 0.28, melodyStyle: 'dubDelayArp' },
      kick: { instrumentPresetId: 'kick-berlin-909', volume: 0.90, density: 0.95, rhythmAlgorithm: 'deepDubPulse', drumPatch: { pitch: 46, decay: 0.55, tone: 0.10, drive: 0.12 } },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', volume: 0.24, density: 0.38, drumModel: 'rim', rhythmAlgorithm: 'deepDubPulse', drumPatch: { pitch: 182, decay: 0.12, tone: 0.16 } },
      hihat: { instrumentPresetId: 'hat-808-metallic', volume: 0.34, density: 0.72, drumModel: 'closedHat', rhythmAlgorithm: 'deepDubPulse', drumPatch: { tone: 0.0, decay: 0.05 } },
      perc: { instrumentPresetId: 'perc-dub-conga', volume: 0.40, density: 0.52, drumModel: 'conga', rhythmAlgorithm: 'deepDubPulse', drumPatch: { pitch: 48, decay: 0.16 } },
    },
  },

  'submerged-transit': {
    swing: 0.06,
    atmosphere: bed('air', 0, 0.32, 0.40),
    pump: 0.48,
    ensemble: 0.40,
    ensembleGlue: 0.86,
    mixClarity: 0.84,
    progressions: [[0, 1, 0, 6]],
    voicingFamily: 'power',
    effectsPatch: { reverbSize: 0.76, reverbDecay: 3.6, reverbMix: 0.32, delayFeedback: 0.55, masterDrive: 0.14 },
    macros: { space: 0.78, warmth: 0.72, movement: 0.35, density: 0.50 },
    flow: { enabled: true, bars: 32, depth: 0.60 },
    layers: {
      drone: { instrumentPresetId: 'drone-asura-fifth', volume: 0.52, density: 0.90, droneStyle: 'darkMonolith' },
      chords: {
        instrumentPresetId: 'chords-asura-monolith',
        timbre: 'root', volume: 0.50, density: 0.56, chordPattern: 'offbeatEcho', chordPace: '4-bars',
        audioPatch: { filterCutoff: 640 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.52, secondaryPattern: 'wave',
      },
      bass: { instrumentPresetId: 'bass-deep-sub-808', volume: 0.78, density: 0.92, bassStyle: 'dubSubDrop', audioPatch: { filterCutoff: 185 } },
      melody: { instrumentPresetId: 'melody-pure-sine', muted: true, melodyStyle: 'off' },
      kick: { instrumentPresetId: 'kick-industrial-crunch', volume: 0.94, density: 0.95, rhythmAlgorithm: 'brokenDub', drumPatch: { pitch: 42, decay: 0.68, tone: 0.06, drive: 0.16 } },
      snare: { instrumentPresetId: 'snare-dusty-paper', volume: 0.28, density: 0.34, drumModel: 'rim', rhythmAlgorithm: 'brokenDub', drumPatch: { decay: 0.20, tone: 0.12 } },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', volume: 0.26, density: 0.48, drumModel: 'tick808', rhythmAlgorithm: 'brokenDub' },
      perc: { instrumentPresetId: 'perc-modular-glitch', volume: 0.32, density: 0.42, drumModel: 'tick808', rhythmAlgorithm: 'brokenDub', drumPatch: { pitch: 44, decay: 0.18 } },
    },
  },

  'fog-harbor-4am': {
    swing: 0.08,
    atmosphere: bed('tape', 0, 0.42, 0.38),
    pump: 0.46,
    ensemble: 0.45,
    ensembleGlue: 0.90,
    mixClarity: 0.88,
    progressions: [[0, 3, 0, 5], [0, 5, 3, 4]],
    voicingFamily: 'quartal',
    effectsPatch: { reverbSize: 0.82, reverbDecay: 4.8, reverbMix: 0.38, delayFeedback: 0.62, masterDrive: 0.14 },
    macros: { space: 0.76, warmth: 0.68, movement: 0.44, density: 0.58 },
    flow: { enabled: true, bars: 16, depth: 0.62 },
    layers: {
      drone: { instrumentPresetId: 'drone-abyssal-sub', volume: 0.40, density: 0.85, droneStyle: 'shiftingFifth' },
      chords: {
        instrumentPresetId: 'chords-dub-stabs',
        timbre: 'dub', volume: 0.62, density: 0.88, chordPattern: 'euclidean', chordPace: '4-bars',
        audioPatch: { filterCutoff: 1080 },
        secondaryEnabled: true, secondaryTimbre: 'wash', secondaryVolume: 0.50, secondaryPattern: 'pad',
      },
      bass: { instrumentPresetId: 'bass-dub-roller', volume: 0.72, density: 0.94, bassStyle: 'psyRoll', audioPatch: { filterCutoff: 235 } },
      melody: { instrumentPresetId: 'melody-analog-pluck', muted: true, volume: 0.28, density: 0.28, melodyStyle: 'berlinLead' },
      kick: { instrumentPresetId: 'kick-berlin-909', volume: 0.94, density: 0.96, rhythmAlgorithm: 'deepDubPulse', drumPatch: { pitch: 44, decay: 0.62, tone: 0.08, drive: 0.16 } },
      snare: { instrumentPresetId: 'snare-dub-echo-clap', volume: 0.30, density: 0.46, drumModel: 'clap', rhythmAlgorithm: 'deepDubPulse', drumPatch: { decay: 0.22, tone: 0.15 } },
      hihat: { instrumentPresetId: 'hat-808-metallic', volume: 0.34, density: 0.76, drumModel: 'shakerHat', rhythmAlgorithm: 'shakerFlow16', drumPatch: { tone: 0.0, decay: 0.06 } },
      perc: { instrumentPresetId: 'perc-metal-rim-ping', volume: 0.38, density: 0.56, drumModel: 'clave', rhythmAlgorithm: 'shakerFlow16', drumPatch: { pitch: 46, decay: 0.16 } },
    },
  },

  'magnetic-horizon': {
    swing: 0.14,
    atmosphere: bed('tape', 0, 0.46, 0.40),
    pump: 0.38,
    ensemble: 0.50,
    ensembleGlue: 0.84,
    mixClarity: 0.82,
    progressions: [[0, 2, 4, 3], [0, 4, 5, 2]],
    voicingFamily: 'sus',
    effectsPatch: { reverbSize: 0.80, reverbDecay: 4.5, reverbMix: 0.35, delayFeedback: 0.56 },
    macros: { space: 0.74, warmth: 0.70, movement: 0.46, density: 0.54 },
    flow: { enabled: true, bars: 16, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-deep-earth-root', volume: 0.42, density: 0.84, droneStyle: 'rootOctave' },
      chords: {
        instrumentPresetId: 'chords-cell-solina',
        timbre: 'solina', volume: 0.56, density: 0.80, chordPattern: 'dubStabDelay', chordPace: '4-bars',
        audioPatch: { filterCutoff: 1380 },
        secondaryEnabled: true, secondaryTimbre: 'glass', secondaryVolume: 0.46, secondaryPattern: 'broken',
      },
      bass: { instrumentPresetId: 'bass-warm-analog-sub', volume: 0.76, density: 0.88, bassStyle: 'brokenSub', audioPatch: { filterCutoff: 230 } },
      melody: { instrumentPresetId: 'melody-glass-kalimba', timbre: 'glass', volume: 0.34, density: 0.38, melodyStyle: 'counterMelody' },
      kick: { instrumentPresetId: 'kick-sub-808-boom', volume: 0.88, density: 0.88, rhythmAlgorithm: 'brokenDub' },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', volume: 0.28, density: 0.42, drumModel: 'rim', rhythmAlgorithm: 'brokenDub' },
      hihat: { instrumentPresetId: 'hat-909-crisp', volume: 0.30, density: 0.64, drumModel: 'closedHat', rhythmAlgorithm: 'shakerFlow16' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', volume: 0.34, density: 0.48, drumModel: 'tablaTick', rhythmAlgorithm: 'brokenDub' },
    },
  },

  // =========================================================================
  // FAMILY 4: PURE DRONES, SACRED SPACE & NEO-CLASSICAL
  // =========================================================================
  'obsidian-monolith': {
    swing: 0.04,
    atmosphere: bed('air', 0, 0.38, 0.32),
    ensemble: 0.60,
    ensembleGlue: 0.76,
    mixClarity: 0.72,
    progressions: [[0, 1, 0, 6], [0, 5, 1, 0]],
    voicingFamily: 'power',
    effectsPatch: { reverbSize: 0.94, reverbDecay: 8.8, reverbMix: 0.50, delayFeedback: 0.50 },
    macros: { space: 0.86, warmth: 0.72, movement: 0.34, density: 0.42 },
    layers: {
      drone: { instrumentPresetId: 'drone-asura-fifth', volume: 0.60, droneStyle: 'darkMonolith' },
      chords: {
        instrumentPresetId: 'chords-asura-monolith',
        timbre: 'root', volume: 0.54, density: 0.86, chordPattern: 'eternalDrone', chordPace: '4-bars', chordTexture: 'sub5th',
        audioPatch: { filterCutoff: 960 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.60, secondaryPattern: 'wave',
      },
      bass: { instrumentPresetId: 'bass-ambient-pedal', volume: 0.48, density: 0.42, bassStyle: 'infiniteDrone', audioPatch: { filterCutoff: 190 } },
      melody: { instrumentPresetId: 'melody-apollo-chime', timbre: 'shimmer', muted: true, density: 0.30, melodyStyle: 'glassHarmonics' },
      kick: { instrumentPresetId: 'kick-sub-808-boom', muted: true, rhythmAlgorithm: 'halftime' },
      snare: { instrumentPresetId: 'snare-dusty-paper', muted: true, drumModel: 'rim', rhythmAlgorithm: 'halftime' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, drumModel: 'closedHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-metal-rim-ping', muted: true, drumModel: 'clave', rhythmAlgorithm: 'minimalClick' },
    },
  },

  'zero-gravity-veil': {
    swing: 0.04,
    atmosphere: bed('air', 0, 0.64, 0.40),
    ensemble: 0.75,
    ensembleGlue: 0.74,
    mixClarity: 0.68,
    progressions: [[0, 1, 4, 2], [0, 2, 1, 4]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.98, reverbDecay: 10.0, reverbMix: 0.55, delayFeedback: 0.48 },
    macros: { space: 0.95, warmth: 0.60, movement: 0.24, density: 0.28 },
    layers: {
      drone: { instrumentPresetId: 'drone-s1gns-aether', volume: 0.56, droneStyle: 'crystallineHalo' },
      chords: {
        instrumentPresetId: 'chords-s1gns-ethereal',
        timbre: 'shimmer', volume: 0.60, density: 0.85, chordPattern: 'analogHorizon', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2650 },
        secondaryEnabled: true, secondaryTimbre: 'air', secondaryVolume: 0.60, secondaryPattern: 'cluster',
      },
      bass: { instrumentPresetId: 'bass-velvet-sine-sub', volume: 0.34, density: 0.30, bassStyle: 'breathingSub', audioPatch: { filterCutoff: 180 } },
      melody: { instrumentPresetId: 'melody-pure-sine', timbre: 'bell', muted: true, volume: 0.30, density: 0.28, melodyStyle: 'glassHarmonics' },
      kick: { instrumentPresetId: 'kick-ambient-heartbeat', muted: true, rhythmAlgorithm: 'minimalClick' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, drumModel: 'brush', rhythmAlgorithm: 'minimalClick' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, drumModel: 'shakerHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', muted: true, drumModel: 'glassDrop', rhythmAlgorithm: 'minimalClick' },
    },
  },

  'glacier-chapel': {
    swing: 0.04,
    atmosphere: bed('air', 0, 0.58, 0.45),
    ensemble: 0.60,
    ensembleGlue: 0.82,
    mixClarity: 0.78,
    progressions: [[0, 2, 5, 6], [0, 6, 5, 4]],
    voicingFamily: 'triad',
    effectsPatch: { reverbSize: 0.93, reverbDecay: 7.8, reverbMix: 0.48, delayFeedback: 0.42 },
    macros: { space: 0.88, warmth: 0.68, movement: 0.36, density: 0.44 },
    layers: {
      drone: { instrumentPresetId: 'drone-cathedral-cello', volume: 0.50, droneStyle: 'evolvingFifths' },
      chords: {
        instrumentPresetId: 'chords-shimmer-cathedral',
        timbre: 'strings', volume: 0.58, density: 0.82, chordPattern: 'cathedralChoir', chordPace: '4-bars', chordTexture: 'octave',
        audioPatch: { voiceEngine: 'bowedFormant', osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', osc3Wave: 'triangle', detuneSpread: 18, subLevel: 0.14, attack: 2.2, release: 5.5, voiceSpread: 0.95, filterCutoff: 2950 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.58, secondaryPattern: 'pad',
      },
      bass: { instrumentPresetId: 'bass-ambient-pedal', volume: 0.44, density: 0.46, bassStyle: 'pedal', audioPatch: { filterCutoff: 210 } },
      melody: { instrumentPresetId: 'melody-tape-flute', timbre: 'air', volume: 0.35, density: 0.36, melodyStyle: 'cinematicArc' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', muted: true, volume: 0.20, density: 0.30, rhythmAlgorithm: 'minimalClick' },
      snare: { instrumentPresetId: 'snare-ghost-brush', volume: 0.18, density: 0.30, drumModel: 'brush', rhythmAlgorithm: 'minimalClick' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', muted: true, volume: 0.18, density: 0.30, drumModel: 'shakerHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', volume: 0.22, density: 0.28, drumModel: 'glassDrop', rhythmAlgorithm: 'minimalClick' },
    },
  },

  'tidal-sanctuary': {
    swing: 0.04,
    atmosphere: bed('air', 0.05, 0.46, 0.38),
    ensemble: 0.70,
    ensembleGlue: 0.78,
    mixClarity: 0.74,
    progressions: [[0, 4, 1, 5], [0, 1, 4, 2]],
    voicingFamily: 'sus',
    effectsPatch: { reverbSize: 0.94, reverbDecay: 9.2, reverbMix: 0.52, delayFeedback: 0.40 },
    macros: { space: 0.88, warmth: 0.56, movement: 0.26, density: 0.32 },
    layers: {
      drone: { instrumentPresetId: 'drone-singing-bowl', volume: 0.54, droneStyle: 'binauralBreath' },
      chords: {
        instrumentPresetId: 'chords-ambient-wash',
        timbre: 'wash', volume: 0.52, density: 0.78, chordPattern: 'sequencerRipple', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 1950 },
        secondaryEnabled: true, secondaryTimbre: 'celeste', secondaryVolume: 0.52, secondaryPattern: 'wave',
      },
      bass: { instrumentPresetId: 'bass-velvet-sine-sub', volume: 0.42, density: 0.44, bassStyle: 'warmGlide', audioPatch: { filterCutoff: 195 } },
      melody: { instrumentPresetId: 'melody-tape-flute', timbre: 'air', volume: 0.30, density: 0.30, melodyStyle: 'poly7Stream' },
      kick: { instrumentPresetId: 'kick-ambient-heartbeat', muted: true, rhythmAlgorithm: 'minimalClick' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, drumModel: 'brush', rhythmAlgorithm: 'minimalClick' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, drumModel: 'shakerHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-woodblock-pop', muted: true, drumModel: 'vinylTick', rhythmAlgorithm: 'minimalClick' },
    },
  },
};

export function getSceneEffects(sceneId: string): Partial<EffectsParams> | undefined {
  return SCENE_TUNING[resolveSceneId(sceneId)]?.effectsPatch;
}

export function createSession(sceneId = 'subterranean-pulse', seed = 142857): JamSession {
  const resolvedId = resolveSceneId(sceneId);
  const scene = SCENES.find(s => s.id === resolvedId) || SCENES[0];
  const lofi = scene.style === 'lofi';
  const root = scene.root;
  const tuning = SCENE_TUNING[scene.id] || {};
  const definitions: Array<[string, string, JamLayer['role'], number, number, number, number, JamLayer['settings']['timbre']]> = [
    ['drone', 'Texture', 'drone', 1, root - 12, root + 12, lofi ? 0.24 : 0.58, 'warm'],
    ['chords', 'Chords', 'chords', 2, root, root + 25, lofi ? 0.63 : 0.52, lofi ? 'keys' : 'warm'],
    ['bass', 'Bass', 'bass', 3, root - 24, root - 8, lofi ? 0.74 : 0.44, 'warm'],
    ['melody', 'Melody', 'melody', 4, root + 12, root + 31, lofi ? 0.42 : 0.32, 'keys'],
    ['kick', 'Kick', 'drum', 5, 36, 36, lofi ? 0.82 : 0.24, 'warm'],
    ['snare', 'Snare / Rim', 'drum', 6, 38, 38, lofi ? 0.64 : 0.16, 'warm'],
    ['hihat', 'Hi-hat', 'drum', 7, 42, 42, lofi ? 0.36 : 0.17, 'warm'],
    ['perc', 'Percussion', 'drum', 8, 37, 37, lofi ? 0.28 : 0.31, 'bell'],
  ];

  const layers = definitions.map(([id, name, role, channel, minNote, maxNote, volume, timbre], index): JamLayer => ({
    id,
    name,
    role,
    channel,
    color: COLORS[index],
    volume,
    muted: false,
    solo: false,
    locked: false,
    frozen: false,
    outputId: null,
    ...(role === 'drum' ? { drumVoice: id as JamLayer['drumVoice'] } : {}),
    settings: {
      density: role === 'drone' ? 0.86 : role === 'chords' ? 0.84 : role === 'bass' ? (lofi ? 0.82 : 0.46) : role === 'melody' ? 0.36 : (lofi ? 0.74 : 0.34),
      minNote,
      maxNote,
      phraseBars: role === 'drone' || role === 'chords' ? (lofi ? 2 : 4) : 4,
      humanizeMs: role === 'drum' ? (lofi ? 9 : 4) : role === 'melody' ? 8 : 0,
      velocityMin: role === 'drum' ? 42 : 44,
      velocityMax: role === 'drum' ? 99 : 83,
      timbre,
      ...(role === 'chords' ? {
        secondaryEnabled: true,
        secondaryTimbre: lofi ? 'celeste' : 'shimmer',
        secondaryVolume: lofi ? 0.48 : 0.55,
        secondaryPattern: 'wave',
      } : {}),
    },
  }));

  for (const layer of layers) {
    const t = tuning.layers?.[layer.id];
    if (!t) continue;
    if (t.instrumentPresetId) {
      const preset = getInstrumentPresetById(t.instrumentPresetId);
      if (preset) {
        if (preset.settings.timbre) layer.settings.timbre = preset.settings.timbre;
        if (preset.settings.audioPatch) layer.settings.audioPatch = { ...preset.settings.audioPatch };
        if (preset.settings.drumPatch) layer.settings.drumPatch = { ...preset.settings.drumPatch };
        if (preset.settings.drumModel) layer.settings.drumModel = preset.settings.drumModel;
        if (preset.settings.rhythmAlgorithm) layer.settings.rhythmAlgorithm = preset.settings.rhythmAlgorithm;
        if (preset.settings.chordPattern) layer.settings.chordPattern = preset.settings.chordPattern;
        if (preset.settings.chordTexture) layer.settings.chordTexture = preset.settings.chordTexture;
        if (preset.settings.secondaryEnabled !== undefined) layer.settings.secondaryEnabled = preset.settings.secondaryEnabled;
        if (preset.settings.secondaryTimbre) layer.settings.secondaryTimbre = preset.settings.secondaryTimbre;
        if (preset.settings.secondaryVolume !== undefined) layer.settings.secondaryVolume = preset.settings.secondaryVolume;
        if (preset.settings.secondaryPattern) layer.settings.secondaryPattern = preset.settings.secondaryPattern;
        layer.settings.instrumentPresetId = preset.id;
      }
    }
    if (t.volume !== undefined) layer.volume = t.volume;
    if (t.muted !== undefined) layer.muted = t.muted;
    if (t.density !== undefined) layer.settings.density = t.density;
    if (t.timbre) layer.settings.timbre = t.timbre;
    if (t.velocityMax !== undefined) layer.settings.velocityMax = t.velocityMax;
    if (t.humanizeMs !== undefined) layer.settings.humanizeMs = t.humanizeMs;
    if (t.audioPatch) layer.settings.audioPatch = (scene.id === 'orbital-echoes' && layer.id === 'chords') ? { ...t.audioPatch } : { ...(layer.settings.audioPatch || {}), ...t.audioPatch };
    if (t.drumPatch) layer.settings.drumPatch = { ...(layer.settings.drumPatch || {}), ...t.drumPatch };
    if (t.drumModel) layer.settings.drumModel = t.drumModel;
    if (t.droneStyle) layer.settings.droneStyle = t.droneStyle;
    if (t.melodyStyle) layer.settings.melodyStyle = t.melodyStyle;
    if (t.bassStyle) layer.settings.bassStyle = t.bassStyle;
    if (t.rhythmAlgorithm) layer.settings.rhythmAlgorithm = t.rhythmAlgorithm;
    if (t.chordPattern) layer.settings.chordPattern = t.chordPattern;
    if (t.chordPace) layer.settings.chordPace = t.chordPace;
    if (t.chordTexture) layer.settings.chordTexture = t.chordTexture;
    if (t.secondaryEnabled !== undefined) layer.settings.secondaryEnabled = t.secondaryEnabled;
    if (t.secondaryTimbre) layer.settings.secondaryTimbre = t.secondaryTimbre;
    if (t.secondaryVolume !== undefined) layer.settings.secondaryVolume = t.secondaryVolume;
    if (t.secondaryPattern) layer.settings.secondaryPattern = t.secondaryPattern;
  }

  const macros = {
    movement: lofi ? 0.42 : 0.35,
    density: lofi ? 0.6 : 0.4,
    warmth: 0.62,
    space: lofi ? 0.32 : 0.65,
    ...tuning.macros,
  };

  return {
    version: 2,
    id: `jam-${scene.id}`,
    name: scene.name,
    sceneId: scene.id,
    style: scene.style,
    root,
    scale: scene.scale,
    bpm: scene.bpm,
    swing: tuning.swing ?? (lofi ? 0.36 : 0.08),
    seed: seed >>> 0,
    evolving: true,
    outputMode: 'internal',
    midiClockEnabled: true,
    chordLoopMode: 'ABCD',
    sequencerEnabled: true,
    macroAutomationEnabled: false,
    volume: 0.9,
    lowResource: false,
    deepMindEnabled: false,
    deepMindChannel: 1,
    pinned: ['movement', 'density', 'warmth', 'space'],
    macros,
    layers,
    changes: [],
    ...(tuning.atmosphere ? { atmosphere: { ...tuning.atmosphere } } : {}),
    ...(tuning.pump ? { pump: tuning.pump } : {}),
    ensemble: tuning.ensemble ?? (lofi ? 0.35 : scene.style === 'techno' ? 0.45 : 0.6),
    ensembleGlue: tuning.ensembleGlue ?? 0.78,
    mixClarity: tuning.mixClarity ?? 0.75,
    ...(tuning.progressions ? { progressions: tuning.progressions.map(p => [...p]) } : {}),
    ...(tuning.voicingFamily ? { voicingFamily: tuning.voicingFamily } : {}),
    ...(tuning.flow ? { flow: { ...tuning.flow, enabled: false } } : {}),
  };
}
