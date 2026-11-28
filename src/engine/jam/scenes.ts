import type { AtmosphereSettings, BassStyle, DroneStyle, DrumModel, FlowSettings, JamLayer, JamSession, MacroName, MelodyStyle, SceneDefinition, VoicingFamily } from '../../types/jam';
import type { EffectsParams } from '../../types';
import { getInstrumentPresetById } from './instrumentPresets';
/**
 * Scene catalogue. To add a scene: append one entry here and, if it needs its own character,
 * one entry in SCENE_TUNING below. Everything else (UI list, preview, validation) picks it up.
 */
export const SCENES: SceneDefinition[] = [
  { id: 'dorian-dawn', name: 'Dorian Dawn', description: 'Warm, open chords with an ethereal shimmer halo. Quiet motifs. Room for your keys.', style: 'ambient', bpm: 76, root: 50, scale: 'aeolian', mood: 'Ambient · S1gns Of L1fe' },
  { id: 'tidal-glass', name: 'Tidal Glass', description: 'Luminous suspended harmony, crystalline glass pads and bell-like fragments.', style: 'ambient', bpm: 72, root: 48, scale: 'lydian', mood: 'Ambient · Spotify' },
  { id: 'night-orbit', name: 'Night Orbit', description: 'Deep cathedral fifth-drones, minor dual-pads and a slow cosmic pulse.', style: 'ambient', bpm: 64, root: 45, scale: 'aeolian', mood: 'Ambient · Asura' },
  { id: 'moss-pulse', name: 'Moss Pulse', description: 'A repeating organic groove underneath interwoven CBL pads.', style: 'ambient', bpm: 92, root: 55, scale: 'aeolian', mood: 'Groove · CBL' },
  { id: 'ultimae-drift', name: 'Ultimae Drift', description: 'Deep, wide Solina & Shimmer dual-pads over a slow half-time pulse. Bells drift on top.', style: 'ambient', bpm: 84, root: 45, scale: 'aeolian', mood: 'Ultimae · Aes Dana' },
  { id: 'still-water', name: 'Still Water', description: 'No drums. A held root, slow breathing dual-pads and long silences.', style: 'ambient', bpm: 56, root: 48, scale: 'lydian', mood: 'Calm · Spotify' },
  { id: 'rain-window', name: 'Rain Window', description: 'Soft minor felt keys & celeste overtones under steady rain. Nothing hurries.', style: 'ambient', bpm: 62, root: 43, scale: 'aeolian', mood: 'Calm · Kupla' },
  { id: 'deep-dub', name: 'Deep Dub', description: 'Slow deep techno: sub kick, Aes Dana dub chord stabs and airy tape echoes.', style: 'techno', bpm: 116, root: 45, scale: 'aeolian', mood: 'Deep Techno · Aes Dana' },
  { id: 'night-rumble', name: 'Night Rumble', description: 'Heavy, hypnotic and sparse. Phrygian bass under dark Asura power-drones.', style: 'techno', bpm: 108, root: 43, scale: 'phrygian', mood: 'Deep Techno · Asura' },
  { id: 'dusty-keys', name: 'Dusty Keys', description: 'Warm Rhodes 7th/9th chords, celeste halo, jazz bass and a thick backbeat.', style: 'lofi', bpm: 82, root: 50, scale: 'dorian', mood: 'Lo-Fi · Chillhop' },
  { id: 'late-train', name: 'Late Train', description: 'No Spirit & Kupla vibes: Minor felt keys, warm pad bed and a lightly swung groove.', style: 'lofi', bpm: 74, root: 48, scale: 'aeolian', mood: 'Lo-Fi · No Spirit' },
  { id: 'blue-hour', name: 'Blue Hour', description: 'Atmospheric lo-fi that breathes with the kick and shifts gently every few bars.', style: 'lofi', bpm: 78, root: 50, scale: 'aeolian', mood: 'Lo-Fi · Kupla' },
  { id: 'streamlight', name: 'Streamlight', description: 'Rainy lo-fi made for long improvised sessions. Felt celeste & warm shimmer pads.', style: 'lofi', bpm: 70, root: 46, scale: 'aeolian', mood: 'Lo-Fi · Chillhop' },
  { id: 'cbl-hydroponic', name: 'Hydroponic Drift', description: 'Carbon Based Lifeforms vibes. Rolling sub, 7/8 polymetric shakers and lush dual-pads.', style: 'ambient', bpm: 86, root: 50, scale: 'aeolian', mood: 'Psybient · CBL' },
  { id: 'cbl-interloper', name: 'Interloper Sky', description: 'Deep psybient downtempo. Resonant warm bass, Solina + Shimmer pads and wide tape delays.', style: 'ambient', bpm: 90, root: 45, scale: 'aeolian', mood: 'Psybient · CBL' },
  { id: 'symphonic-dawn', name: 'Symphonic Strings', description: 'Großes Streichorchester mit Solina-Ensemble, Kathedralen-Hall und sanft atmender Atmosphäre.', style: 'ambient', bpm: 70, root: 50, scale: 'aeolian', mood: 'Orchestral' },
  { id: 'cbl-carbon-oasis', name: 'Carbon Oasis', description: 'CBL Psybient: polymetrische Shaker, warmer Subbass und Solina/Shimmer Dual-Pads in endlosen Delays.', style: 'ambient', bpm: 88, root: 50, scale: 'lydian', mood: 'Psybient · CBL' },
  { id: 'nils-felt-hall', name: 'Nordic Felt Hall', description: 'Gefilzte Klaviertöne mit ätherischem Air-Teppich, weiter Kathedralen-Raum und warmer Kontrabass.', style: 'ambient', bpm: 68, root: 48, scale: 'aeolian', mood: 'Neo-Classical' },
  { id: 'solar-fields-orbit', name: 'Solar Fields Orbit', description: 'Ultimae Downtempo: 16tel Sub-Arpeggio, luminöse Glas- & Shimmer-Flächen und weite Stereo-Echos.', style: 'ambient', bpm: 94, root: 45, scale: 'lydian', mood: 'Psybient · Ultimae' },
  { id: 'berlin-dub-techno', name: 'Berlin 4AM Dub', description: 'Hypnotischer Dub-Techno: Sub-schwere Kick, gefilterte Moll-Akkorde, Air-Wash und analoges Band-Echo.', style: 'techno', bpm: 118, root: 43, scale: 'aeolian', mood: 'Deep Techno' },
  { id: 'jon-hopkins-pulse', name: 'Singularity Pulse', description: 'Organische IDM: Lebendige Glockenmuster, Shimmer/Solina Dual-Flächen und warmer Bass-Puls.', style: 'ambient', bpm: 84, root: 46, scale: 'aeolian', mood: 'Organic IDM' },
  { id: 'eno-apollo-zero', name: 'Apollo Zero Gravity', description: 'S1gns Of L1fe & Eno Space Ambient: Unendlicher Hall, schwebende Lydische Dual-Flächen, Schwerelosigkeit.', style: 'ambient', bpm: 52, root: 52, scale: 'lydian', mood: 'Deep Space' },
  { id: 'tokyo-midnight-rain', name: 'Tokyo Midnight Rain', description: 'Kupla & Chillhop Flow: Warme Rhodes mit Celeste/Shimmer-Pad, Fensterregen, dicke Drums und Jazz-Bass.', style: 'lofi', bpm: 72, root: 50, scale: 'aeolian', mood: 'Lo-Fi Chill' },
  { id: 'cathedral-adagio', name: 'Cathedral Adagio', description: 'Großes Streicher-Adagio: butterweicher Bogenstrich (Solina + Strings), sakrale Weite und mächtige Drones.', style: 'ambient', bpm: 60, root: 45, scale: 'aeolian', mood: 'Orchestral · Asura' },
];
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
  macros?: Partial<Record<MacroName, number>>; swing?: number; atmosphere?: AtmosphereSettings; pump?: number; ensemble?: number; flow?: FlowSettings;
  progressions?: number[][];
  voicingFamily?: VoicingFamily;
  effectsPatch?: JamSession['effectsPatch'];
  layers?: Partial<Record<string, LayerTuning>>;
}
const bed = (kind: AtmosphereSettings['kind'], level: number, tone = 0.5, movement = 0.4): AtmosphereSettings => {
  return { kind, level: Math.max(0, Math.min(0.10, level)), tone, movement };
};
const SCENE_TUNING: Record<string, Tuning> = {
  'symphonic-dawn': {
    atmosphere: bed('air', 0, 0.58, 0.45),
    ensemble: 0.6,
    progressions: [[0, 2, 5, 6], [0, 6, 5, 4]],
    voicingFamily: 'triad',
    effectsPatch: { reverbSize: 0.92, reverbDecay: 7.4, reverbMix: 0.48, delayFeedback: 0.42 },
    macros: { space: 0.88, warmth: 0.68, movement: 0.36, density: 0.44 },
    layers: {
      drone: { instrumentPresetId: 'drone-cathedral-cello', volume: 0.50, droneStyle: 'angelicTriad' },
      chords: {
        instrumentPresetId: 'chords-shimmer-cathedral',
        timbre: 'strings', volume: 0.58, density: 0.82, chordPattern: 'cathedralChoir', chordPace: '4-bars', chordTexture: 'octave',
        audioPatch: { osc1Wave: 'sawtooth', osc2Wave: 'sawtooth', osc3Wave: 'triangle', detuneSpread: 18, subLevel: 0.14, attack: 2.2, release: 5.5, voiceSpread: 0.95, filterCutoff: 2950 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.58, secondaryPattern: 'pad'
      },
      bass: { instrumentPresetId: 'bass-ambient-pedal', bassStyle: 'pedal', volume: 0.42 },
      melody: { instrumentPresetId: 'melody-tape-flute', volume: 0.35, density: 0.36, melodyStyle: 'cinematicArc' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', muted: true, volume: 0.20, density: 0.30, rhythmAlgorithm: 'minimalClick' },
      snare: { instrumentPresetId: 'snare-ghost-brush', volume: 0.18, density: 0.30, drumModel: 'brush', rhythmAlgorithm: 'minimalClick' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', muted: true, volume: 0.18, density: 0.30, drumModel: 'shakerHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', volume: 0.22, density: 0.28, drumModel: 'glassDrop', rhythmAlgorithm: 'minimalClick' },
    }
  },
  'dorian-dawn': {
    atmosphere: bed('tape', 0, 0.46),
    ensemble: 0.65,
    progressions: [[0, 5, 2, 6], [0, 5, 3, 4]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.88, reverbDecay: 7.2, reverbMix: 0.46, delayFeedback: 0.45 },
    macros: { space: 0.78, warmth: 0.66, movement: 0.38, density: 0.44 },
    layers: {
      drone: { instrumentPresetId: 'drone-s1gns-aether', volume: 0.54, droneStyle: 'rootFifth' },
      chords: {
        instrumentPresetId: 'chords-s1gns-ethereal', volume: 0.54, chordPattern: 'pad', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2700 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.55, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-ambient-pedal', bassStyle: 'breathingSub', volume: 0.46 },
      melody: { instrumentPresetId: 'melody-glass-kalimba', density: 0.38, melodyStyle: 'motif' },
      kick: { instrumentPresetId: 'kick-ambient-heartbeat', volume: 0.22, density: 0.28, rhythmAlgorithm: 'minimalClick' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, volume: 0.14, drumModel: 'brush', rhythmAlgorithm: 'minimalClick' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, volume: 0.14, drumModel: 'closedHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', volume: 0.20, density: 0.28, drumModel: 'glassDrop', rhythmAlgorithm: 'minimalClick' },
    }
  },
  'tidal-glass': {
    atmosphere: bed('air', 0.05, 0.60, 0.52),
    ensemble: 0.7,
    progressions: [[0, 1, 0, 4], [0, 4, 1, 5]],
    voicingFamily: 'sus',
    effectsPatch: { reverbSize: 0.92, reverbDecay: 8.2, reverbMix: 0.50, delayFeedback: 0.48 },
    macros: { space: 0.84, warmth: 0.48, movement: 0.40, density: 0.40 },
    layers: {
      drone: { instrumentPresetId: 'drone-singing-bowl', volume: 0.54, droneStyle: 'angelicTriad' },
      chords: {
        instrumentPresetId: 'chords-shimmer-cathedral', volume: 0.54, chordPattern: 'risingArp', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2850 },
        secondaryEnabled: true, secondaryTimbre: 'celeste', secondaryVolume: 0.52, secondaryPattern: 'broken'
      },
      bass: { instrumentPresetId: 'bass-ambient-pedal', bassStyle: 'fifthPendulum', volume: 0.42 },
      melody: { instrumentPresetId: 'melody-apollo-chime', density: 0.34, melodyStyle: 'bellDrops' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', volume: 0.20, density: 0.30, rhythmAlgorithm: 'probabilistic' },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', muted: true, volume: 0.14, drumModel: 'rim', rhythmAlgorithm: 'probabilistic' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', volume: 0.18, density: 0.35, drumModel: 'shakerHat', rhythmAlgorithm: 'probabilistic' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', volume: 0.24, density: 0.32, drumModel: 'glassDrop', rhythmAlgorithm: 'probabilistic' },
    }
  },
  'night-orbit': {
    atmosphere: bed('air', 0, 0.38, 0.32),
    ensemble: 0.6,
    progressions: [[0, 0, 5, 5, 3, 3, 6, 6]],
    voicingFamily: 'power',
    effectsPatch: { reverbSize: 0.94, reverbDecay: 8.6, reverbMix: 0.50, delayFeedback: 0.50 },
    macros: { space: 0.86, warmth: 0.72, movement: 0.34, density: 0.42 },
    layers: {
      drone: { instrumentPresetId: 'drone-asura-fifth', volume: 0.62, droneStyle: 'subCatharsis' },
      chords: {
        instrumentPresetId: 'chords-asura-monolith', volume: 0.54, chordPattern: 'eternalDrone', chordPace: '4-bars', chordTexture: 'sub5th',
        audioPatch: { filterCutoff: 960 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.60, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-reese-dark', bassStyle: 'infiniteDrone', volume: 0.48 },
      melody: { instrumentPresetId: 'melody-pure-sine', muted: true, density: 0.30, melodyStyle: 'cinematicArc' },
      kick: { instrumentPresetId: 'kick-sub-808-boom', muted: true, rhythmAlgorithm: 'halftime' },
      snare: { instrumentPresetId: 'snare-dusty-paper', muted: true, drumModel: 'rim', rhythmAlgorithm: 'halftime' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, drumModel: 'closedHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-metal-rim-ping', muted: true, drumModel: 'clave', rhythmAlgorithm: 'minimalClick' },
    }
  },
  'moss-pulse': {
    atmosphere: bed('tape', 0, 0.50),
    pump: 0.20,
    ensemble: 0.55,
    progressions: [[0, 5, 3, 6]],
    voicingFamily: 'sus',
    effectsPatch: { reverbSize: 0.82, reverbDecay: 5.2, reverbMix: 0.36, delayFeedback: 0.52 },
    flow: { enabled: true, bars: 16, depth: 0.5 },
    layers: {
      drone: { instrumentPresetId: 'drone-granular-cloud', volume: 0.52, droneStyle: 'shiftingFifth' },
      chords: {
        instrumentPresetId: 'chords-cbl-hydroponic', volume: 0.54, chordPattern: 'pulse', chordPace: '4-bars', chordTexture: 'sub5th',
        audioPatch: { filterCutoff: 2050 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.52, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-moog-24db', bassStyle: 'psyRoll', volume: 0.62, density: 0.82 },
      melody: { instrumentPresetId: 'melody-analog-pluck', density: 0.48, melodyStyle: 'ostinato' },
      kick: { instrumentPresetId: 'kick-punch-click', rhythmAlgorithm: 'tribalPoly' },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', drumModel: 'rim', rhythmAlgorithm: 'tribalPoly' },
      hihat: { instrumentPresetId: 'hat-909-crisp', drumModel: 'closedHat', rhythmAlgorithm: 'tribalPoly' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', drumModel: 'shaker', rhythmAlgorithm: 'tribalPoly' },
    }
  },
  'ultimae-drift': {
    atmosphere: bed('air', 0, 0.52, 0.50),
    pump: 0.22,
    ensemble: 0.6,
    progressions: [[0, 2, 5, 4], [0, 5, 2, 6]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.86, reverbDecay: 5.8, reverbMix: 0.38, delayFeedback: 0.54 },
    macros: { space: 0.84, warmth: 0.68, movement: 0.46, density: 0.48 },
    flow: { enabled: true, bars: 16, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-deep-earth-root', volume: 0.60, droneStyle: 'infiniteRibbon' },
      chords: {
        instrumentPresetId: 'chords-cell-solina', timbre: 'solina', volume: 0.56, density: 0.82, chordPattern: 'pulse', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2450 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.56, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-dub-roller', bassStyle: 'pulse8', volume: 0.62, density: 0.72 },
      melody: { instrumentPresetId: 'melody-apollo-chime', timbre: 'bell', density: 0.44, melodyStyle: 'motif' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', volume: 0.42, density: 0.55, rhythmAlgorithm: 'halftime' },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', volume: 0.24, density: 0.50, drumModel: 'rim', rhythmAlgorithm: 'halftime' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', volume: 0.24, density: 0.45, drumModel: 'shakerHat', rhythmAlgorithm: 'halftime' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', volume: 0.36, density: 0.45, drumModel: 'tablaTick', rhythmAlgorithm: 'halftime' }
    }
  },
  'still-water': {
    atmosphere: bed('air', 0.05, 0.42, 0.35),
    ensemble: 0.7,
    progressions: [[0, 4, 0, 1]],
    voicingFamily: 'sus',
    effectsPatch: { reverbSize: 0.94, reverbDecay: 9.2, reverbMix: 0.52, delayFeedback: 0.40 },
    macros: { space: 0.88, warmth: 0.56, movement: 0.26, density: 0.30 },
    layers: {
      drone: { instrumentPresetId: 'drone-s1gns-aether', volume: 0.56, droneStyle: 'binauralBreath' },
      chords: {
        instrumentPresetId: 'chords-ambient-wash', volume: 0.52, chordPattern: 'wave', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 1950 },
        secondaryEnabled: true, secondaryTimbre: 'air', secondaryVolume: 0.58, secondaryPattern: 'pad'
      },
      bass: { instrumentPresetId: 'bass-deep-sub-808', bassStyle: 'infiniteDrone', volume: 0.34, density: 0.32 },
      melody: { instrumentPresetId: 'melody-tape-flute', muted: true, density: 0.30, melodyStyle: 'pentatonicFlow' },
      kick: { instrumentPresetId: 'kick-ambient-heartbeat', muted: true, rhythmAlgorithm: 'minimalClick' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, drumModel: 'brush', rhythmAlgorithm: 'minimalClick' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, drumModel: 'shakerHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-woodblock-pop', muted: true, drumModel: 'vinylTick', rhythmAlgorithm: 'minimalClick' },
    }
  },
  'rain-window': {
    atmosphere: bed('rain', 0.05, 0.54, 0.30),
    ensemble: 0.4,
    progressions: [[0, 3, 5, 4]],
    voicingFamily: 'triad',
    effectsPatch: { reverbSize: 0.80, reverbDecay: 4.8, reverbMix: 0.36, delayFeedback: 0.36 },
    macros: { space: 0.80, warmth: 0.68, movement: 0.28, density: 0.32 },
    layers: {
      drone: { instrumentPresetId: 'drone-cathedral-cello', volume: 0.50, droneStyle: 'rootFifth' },
      chords: {
        instrumentPresetId: 'chords-nils-felt', volume: 0.54, chordPattern: 'broken', chordPace: '4-bars', chordTexture: 'octave',
        audioPatch: { filterCutoff: 2150 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.50, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-jaco-fretless', bassStyle: 'pedal', volume: 0.34, density: 0.34 },
      melody: { instrumentPresetId: 'melody-nordic-felt', density: 0.36, velocityMax: 72, melodyStyle: 'callResponse' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', muted: true, rhythmAlgorithm: 'composed' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, drumModel: 'brush', rhythmAlgorithm: 'composed' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', muted: true, drumModel: 'shakerHat', rhythmAlgorithm: 'composed' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', muted: true, drumModel: 'shaker', rhythmAlgorithm: 'composed' },
    }
  },
  'deep-dub': {
    swing: 0.10,
    atmosphere: bed('tape', 0, 0.48, 0.35),
    pump: 0.42,
    ensemble: 0.45,
    progressions: [[0, 0, 5, 3]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.78, reverbDecay: 4.2, reverbMix: 0.34, delayFeedback: 0.58 },
    macros: { space: 0.72, warmth: 0.64, movement: 0.42, density: 0.60 },
    flow: { enabled: true, bars: 16, depth: 0.6 },
    layers: {
      drone: { instrumentPresetId: 'drone-abyssal-sub', volume: 0.40, density: 0.82, droneStyle: 'subCatharsis' },
      chords: {
        instrumentPresetId: 'chords-dub-stabs', volume: 0.60, density: 0.85, chordPattern: 'offbeatEcho', chordPace: '4-bars',
        audioPatch: { filterCutoff: 920 },
        secondaryEnabled: true, secondaryTimbre: 'air', secondaryVolume: 0.48, secondaryPattern: 'pad'
      },
      bass: { instrumentPresetId: 'bass-dub-roller', volume: 0.72, density: 0.90, bassStyle: 'dubOffbeat' },
      melody: { instrumentPresetId: 'melody-glass-kalimba', volume: 0.30, density: 0.24, melodyStyle: 'bellDrops' },
      kick: { instrumentPresetId: 'kick-berlin-909', volume: 0.90, density: 0.95, rhythmAlgorithm: 'fourOnFloor', drumPatch: { pitch: 46, decay: 0.55, tone: 0.10, drive: 0.12 } },
      snare: { instrumentPresetId: 'snare-dub-echo-clap', volume: 0.40, density: 0.55, drumModel: 'clap', rhythmAlgorithm: 'fourOnFloor', drumPatch: { decay: 0.20, tone: 0.18 } },
      hihat: { instrumentPresetId: 'hat-808-metallic', volume: 0.34, density: 0.70, drumModel: 'closedHat', rhythmAlgorithm: 'fourOnFloor', drumPatch: { tone: 0.0, decay: 0.05 } },
      perc: { instrumentPresetId: 'perc-dub-conga', volume: 0.44, density: 0.55, drumModel: 'rim', rhythmAlgorithm: 'fourOnFloor', drumPatch: { pitch: 48, decay: 0.16 } }
    }
  },
  'night-rumble': {
    swing: 0.06,
    atmosphere: bed('air', 0, 0.32, 0.40),
    pump: 0.50,
    ensemble: 0.4,
    progressions: [[0, 1, 0, 6]],
    voicingFamily: 'power',
    effectsPatch: { reverbSize: 0.76, reverbDecay: 3.6, reverbMix: 0.32, delayFeedback: 0.55, masterDrive: 0.14 },
    macros: { space: 0.78, warmth: 0.72, movement: 0.35, density: 0.50 },
    flow: { enabled: true, bars: 32, depth: 0.6 },
    layers: {
      drone: { instrumentPresetId: 'drone-asura-fifth', volume: 0.54, density: 0.90, droneStyle: 'pedalTonic' },
      chords: {
        instrumentPresetId: 'chords-asura-monolith', volume: 0.50, density: 0.52, chordPattern: 'euclidean', chordPace: '4-bars',
        audioPatch: { filterCutoff: 640 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.52, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-acid-303', volume: 0.75, density: 0.95, bassStyle: 'dubOffbeat' },
      melody: { instrumentPresetId: 'melody-pure-sine', muted: true, melodyStyle: 'off' },
      kick: { instrumentPresetId: 'kick-industrial-crunch', volume: 0.95, density: 1, rhythmAlgorithm: 'fourOnFloor', drumPatch: { pitch: 42, decay: 0.70, tone: 0.06, drive: 0.18 } },
      snare: { instrumentPresetId: 'snare-909-snappy', volume: 0.30, density: 0.30, drumModel: 'rim', rhythmAlgorithm: 'fourOnFloor', drumPatch: { decay: 0.24, tone: 0.12 } },
      hihat: { instrumentPresetId: 'hat-808-metallic', volume: 0.26, density: 0.45, drumModel: 'closedHat', rhythmAlgorithm: 'fourOnFloor', drumPatch: { tone: 0.0, decay: 0.05 } },
      perc: { instrumentPresetId: 'perc-modular-glitch', volume: 0.32, density: 0.40, drumModel: 'tick808', rhythmAlgorithm: 'fourOnFloor', drumPatch: { pitch: 44, decay: 0.20 } }
    }
  },
  'dusty-keys': {
    atmosphere: bed('vinyl', 0.05, 0.52, 0.30),
    pump: 0.28,
    swing: 0.38,
    ensemble: 0.35,
    voicingFamily: 'jazz',
    effectsPatch: { reverbSize: 0.56, reverbDecay: 2.2, reverbMix: 0.22, masterDrive: 0.15 },
    macros: { space: 0.56, warmth: 0.78, movement: 0.42, density: 0.62 },
    flow: { enabled: true, bars: 8, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-analog-swarm', volume: 0.22, droneStyle: 'rootFifth' },
      chords: {
        instrumentPresetId: 'chords-dusty-rhodes', volume: 0.64, density: 0.85, chordPattern: 'pad', chordPace: '2-bars',
        audioPatch: { filterCutoff: 1450 },
        secondaryEnabled: true, secondaryTimbre: 'celeste', secondaryVolume: 0.30, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-woody-upright', volume: 0.82, density: 0.88, bassStyle: 'jazzWalk' },
      melody: { instrumentPresetId: 'melody-tape-flute', density: 0.34, melodyStyle: 'lofiHook' },
      kick: { instrumentPresetId: 'kick-sp404-pillow', volume: 0.88, density: 0.75, rhythmAlgorithm: 'composed' },
      snare: { instrumentPresetId: 'snare-tea-towel-70s', volume: 0.68, density: 0.55, drumModel: 'brush', rhythmAlgorithm: 'composed' },
      hihat: { instrumentPresetId: 'hat-tape-sizzle', volume: 0.34, density: 0.65, drumModel: 'closedHat', rhythmAlgorithm: 'composed' },
      perc: { instrumentPresetId: 'perc-woodblock-pop', volume: 0.28, density: 0.45, drumModel: 'vinylTick', rhythmAlgorithm: 'composed' }
    }
  },
  'late-train': {
    atmosphere: bed('vinyl', 0.05, 0.48, 0.30),
    pump: 0.26,
    swing: 0.36,
    ensemble: 0.35,
    progressions: [[0, 5, 3, 4], [0, 3, 6, 2]],
    voicingFamily: 'jazz',
    effectsPatch: { reverbSize: 0.58, reverbDecay: 2.4, reverbMix: 0.24, masterDrive: 0.14 },
    macros: { space: 0.58, warmth: 0.76, movement: 0.45, density: 0.60 },
    flow: { enabled: true, bars: 8, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-abyssal-sub', volume: 0.22, droneStyle: 'pedalTonic' },
      chords: {
        instrumentPresetId: 'chords-kupla-cozy', volume: 0.62, density: 0.82, chordPattern: 'syncopated', chordPace: '2-bars',
        audioPatch: { filterCutoff: 1350 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.32, secondaryPattern: 'pad'
      },
      bass: { instrumentPresetId: 'bass-motown-flatwound', volume: 0.80, density: 0.85, bassStyle: 'tresilloSub' },
      melody: { instrumentPresetId: 'melody-celesta-bells', muted: true, density: 0.32, melodyStyle: 'callResponse' },
      kick: { instrumentPresetId: 'kick-sp404-pillow', volume: 0.86, density: 0.72, rhythmAlgorithm: 'twoStep' },
      snare: { instrumentPresetId: 'snare-sp404-thwack', volume: 0.66, density: 0.54, drumModel: 'clap', rhythmAlgorithm: 'twoStep' },
      hihat: { instrumentPresetId: 'hat-tape-sizzle', volume: 0.34, density: 0.62, drumModel: 'closedHat', rhythmAlgorithm: 'twoStep' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', volume: 0.26, density: 0.42, drumModel: 'shaker', rhythmAlgorithm: 'twoStep' }
    }
  },
  'blue-hour': {
    swing: 0.40,
    atmosphere: bed('vinyl', 0, 0.50, 0.45),
    pump: 0.28,
    ensemble: 0.35,
    progressions: [[0, 2, 5, 4]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.60, reverbDecay: 2.6, reverbMix: 0.24, masterDrive: 0.12 },
    macros: { space: 0.60, warmth: 0.76, movement: 0.50, density: 0.58 },
    flow: { enabled: true, bars: 8, depth: 0.6 },
    layers: {
      drone: { instrumentPresetId: 'drone-deep-earth-root', volume: 0.24, density: 0.80, droneStyle: 'quartalStack' },
      chords: {
        instrumentPresetId: 'chords-church-organ', volume: 0.64, chordPattern: 'tripletFlow', chordPace: '2-bars', chordTexture: 'octave',
        audioPatch: { filterCutoff: 1500 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.34, secondaryPattern: 'broken'
      },
      bass: { instrumentPresetId: 'bass-jaco-fretless', volume: 0.82, density: 0.88, bassStyle: 'syncopatedGroove' },
      melody: { instrumentPresetId: 'melody-tape-flute', density: 0.32, melodyStyle: 'pentatonicFlow' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', volume: 0.88, density: 0.74, rhythmAlgorithm: 'halftime' },
      snare: { instrumentPresetId: 'snare-ghost-brush', volume: 0.66, density: 0.52, drumModel: 'brush', rhythmAlgorithm: 'halftime' },
      hihat: { instrumentPresetId: 'hat-tape-sizzle', volume: 0.34, drumModel: 'closedHat', rhythmAlgorithm: 'halftime' },
      perc: { instrumentPresetId: 'perc-dub-conga', volume: 0.28, density: 0.42, drumModel: 'conga', rhythmAlgorithm: 'halftime' }
    }
  },
  'streamlight': {
    swing: 0.34,
    atmosphere: bed('rain', 0.05, 0.50, 0.40),
    pump: 0.24,
    ensemble: 0.35,
    progressions: [[0, 6, 5, 4]],
    voicingFamily: 'jazz',
    effectsPatch: { reverbSize: 0.56, reverbDecay: 2.0, reverbMix: 0.22, masterDrive: 0.13 },
    macros: { space: 0.64, warmth: 0.76, movement: 0.45, density: 0.54 },
    flow: { enabled: true, bars: 8, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-granular-cloud', volume: 0.22, density: 0.80, droneStyle: 'binauralBreath' },
      chords: {
        instrumentPresetId: 'chords-celeste-hall', volume: 0.60, chordPattern: 'fallingArp', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 1600 },
        secondaryEnabled: true, secondaryTimbre: 'warm', secondaryVolume: 0.36, secondaryPattern: 'pad'
      },
      bass: { instrumentPresetId: 'bass-funk-pluck', volume: 0.76, density: 0.68, bassStyle: 'ukGarageSub' },
      melody: { instrumentPresetId: 'melody-nordic-felt', density: 0.32, melodyStyle: 'motif' },
      kick: { instrumentPresetId: 'kick-sp404-pillow', volume: 0.84, density: 0.70, rhythmAlgorithm: 'twoStep' },
      snare: { instrumentPresetId: 'snare-dusty-paper', volume: 0.64, density: 0.50, drumModel: 'brush', rhythmAlgorithm: 'twoStep' },
      hihat: { instrumentPresetId: 'hat-organic-shaker', volume: 0.30, density: 0.55, drumModel: 'shakerHat', rhythmAlgorithm: 'twoStep' },
      perc: { instrumentPresetId: 'perc-woodblock-pop', volume: 0.26, drumModel: 'woodblock', rhythmAlgorithm: 'twoStep' }
    }
  },
  'cbl-hydroponic': {
    swing: 0.14,
    atmosphere: bed('air', 0, 0.52, 0.45),
    pump: 0.24,
    ensemble: 0.6,
    progressions: [[0, 5, 6, 4], [0, 3, 5, 6]],
    voicingFamily: 'sus',
    effectsPatch: { reverbSize: 0.84, reverbDecay: 5.5, reverbMix: 0.38, delayFeedback: 0.54 },
    macros: { space: 0.80, warmth: 0.68, movement: 0.48, density: 0.50 },
    flow: { enabled: true, bars: 16, depth: 0.5 },
    layers: {
      drone: { instrumentPresetId: 'drone-analog-swarm', volume: 0.54, droneStyle: 'shiftingFifth' },
      chords: {
        instrumentPresetId: 'chords-cbl-hydroponic', volume: 0.56, density: 0.82, chordPattern: 'pulse', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2550 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.58, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-moog-24db', volume: 0.70, density: 0.88, bassStyle: 'minimalArp' },
      melody: { instrumentPresetId: 'melody-analog-pluck', density: 0.48, melodyStyle: 'arpCascade' },
      kick: { instrumentPresetId: 'kick-punch-click', rhythmAlgorithm: 'composed' },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', volume: 0.28, density: 0.40, drumModel: 'rim', rhythmAlgorithm: 'composed' },
      hihat: { instrumentPresetId: 'hat-polyrhythm', volume: 0.34, density: 0.58, rhythmAlgorithm: 'polymetric', drumModel: 'shakerHat' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', volume: 0.35, density: 0.52, rhythmAlgorithm: 'densityBurst', drumModel: 'shaker' }
    }
  },
  'cbl-interloper': {
    swing: 0.12,
    atmosphere: bed('tape', 0.05, 0.48, 0.50),
    pump: 0.22,
    ensemble: 0.55,
    progressions: [[0, 6, 5, 3]],
    voicingFamily: 'power',
    effectsPatch: { reverbSize: 0.84, reverbDecay: 5.2, reverbMix: 0.36, delayFeedback: 0.52 },
    macros: { space: 0.80, warmth: 0.70, movement: 0.52, density: 0.54 },
    flow: { enabled: true, bars: 16, depth: 0.55 },
    layers: {
      drone: { instrumentPresetId: 'drone-asura-fifth', volume: 0.52, droneStyle: 'rootFifth' },
      chords: {
        instrumentPresetId: 'chords-cell-solina', volume: 0.56, density: 0.78, chordPattern: 'pendulumArp', chordPace: '4-bars', chordTexture: 'sub5th',
        audioPatch: { filterCutoff: 2200 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.55, secondaryPattern: 'broken'
      },
      bass: { instrumentPresetId: 'bass-reese-dark', volume: 0.72, density: 0.90, bassStyle: 'berlinSequence' },
      melody: { instrumentPresetId: 'melody-glass-kalimba', density: 0.42, melodyStyle: 'berlinLead' },
      kick: { instrumentPresetId: 'kick-berlin-909', volume: 0.80, density: 0.65, rhythmAlgorithm: 'euclidean' },
      snare: { instrumentPresetId: 'snare-dub-echo-clap', volume: 0.34, density: 0.40, drumModel: 'clap', rhythmAlgorithm: 'euclidean' },
      hihat: { instrumentPresetId: 'hat-909-crisp', volume: 0.34, density: 0.60, rhythmAlgorithm: 'euclidean', drumModel: 'closedHat' },
      perc: { instrumentPresetId: 'perc-dub-conga', volume: 0.40, density: 0.52, rhythmAlgorithm: 'markov', drumModel: 'conga' }
    }
  },
  'cbl-carbon-oasis': {
    swing: 0.12,
    atmosphere: bed('tape', 0.05, 0.48, 0.50),
    pump: 0.22,
    ensemble: 0.6,
    progressions: [[0, 1, 4, 5], [0, 4, 5, 1]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.86, reverbDecay: 5.8, reverbMix: 0.38, delayFeedback: 0.54 },
    flow: { enabled: true, bars: 16, depth: 0.55 },
    macros: { space: 0.82, warmth: 0.72, movement: 0.48, density: 0.52 },
    layers: {
      drone: { instrumentPresetId: 'drone-s1gns-aether', volume: 0.52, density: 0.85, droneStyle: 'rootOctave' },
      chords: {
        instrumentPresetId: 'chords-cell-solina', volume: 0.56, density: 0.82, chordPattern: 'risingArp', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2600 },
        secondaryEnabled: true, secondaryTimbre: 'air', secondaryVolume: 0.56, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-deep-sub-808', volume: 0.70, density: 0.90, bassStyle: 'octaveGlide' },
      melody: { instrumentPresetId: 'melody-apollo-chime', volume: 0.40, density: 0.46, melodyStyle: 'endlessStream' },
      kick: { instrumentPresetId: 'kick-sub-808-boom', volume: 0.78, density: 0.62, rhythmAlgorithm: 'rolling16' },
      snare: { instrumentPresetId: 'snare-crisp-rimshot', volume: 0.32, density: 0.40, drumModel: 'rim', rhythmAlgorithm: 'rolling16' },
      hihat: { instrumentPresetId: 'hat-polyrhythm', volume: 0.34, density: 0.62, rhythmAlgorithm: 'polymetric', drumModel: 'closedHat' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', volume: 0.38, density: 0.55, rhythmAlgorithm: 'densityBurst', drumModel: 'tablaTick' }
    }
  },
  'nils-felt-hall': {
    atmosphere: bed('rain', 0.05, 0.55, 0.35),
    ensemble: 0.4,
    progressions: [[0, 5, 2, 6], [0, 3, 4, 0]],
    voicingFamily: 'triad',
    effectsPatch: { reverbSize: 0.90, reverbDecay: 6.4, reverbMix: 0.42, delayFeedback: 0.35 },
    macros: { space: 0.88, warmth: 0.84, movement: 0.32, density: 0.38 },
    layers: {
      drone: { instrumentPresetId: 'drone-cathedral-cello', volume: 0.48, droneStyle: 'rootOctave' },
      chords: {
        instrumentPresetId: 'chords-nils-felt', volume: 0.62, density: 0.80, chordPattern: 'broken', chordPace: '4-bars', chordTexture: 'octave',
        audioPatch: { filterCutoff: 2250 },
        secondaryEnabled: true, secondaryTimbre: 'air', secondaryVolume: 0.54, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-woody-upright', volume: 0.50, density: 0.45, bassStyle: 'fifthPendulum' },
      melody: { instrumentPresetId: 'melody-nordic-felt', volume: 0.42, density: 0.38, velocityMax: 78, melodyStyle: 'neoclassical' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', muted: true, volume: 0.1, rhythmAlgorithm: 'probabilistic' },
      snare: { instrumentPresetId: 'snare-dusty-paper', muted: true, volume: 0.1, drumModel: 'rim', rhythmAlgorithm: 'probabilistic' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, volume: 0.1, drumModel: 'shakerHat', rhythmAlgorithm: 'probabilistic' },
      perc: { instrumentPresetId: 'perc-modular-glitch', volume: 0.20, density: 0.25, rhythmAlgorithm: 'probabilistic', drumModel: 'vinylTick' }
    }
  },
  'solar-fields-orbit': {
    atmosphere: bed('air', 0, 0.62, 0.52),
    pump: 0.25,
    ensemble: 0.65,
    progressions: [[0, 4, 5, 1]],
    voicingFamily: 'sus',
    effectsPatch: { reverbSize: 0.88, reverbDecay: 6.0, reverbMix: 0.40, delayFeedback: 0.56 },
    flow: { enabled: true, bars: 16, depth: 0.5 },
    macros: { space: 0.84, warmth: 0.66, movement: 0.52, density: 0.54 },
    layers: {
      drone: { instrumentPresetId: 'drone-granular-cloud', volume: 0.54, droneStyle: 'quartalStack' },
      chords: {
        instrumentPresetId: 'chords-ambient-wash', volume: 0.54, density: 0.78, chordPattern: 'cluster', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2600 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.56, secondaryPattern: 'broken'
      },
      bass: { instrumentPresetId: 'bass-moog-24db', volume: 0.72, density: 0.92, bassStyle: 'poly5Bass' },
      melody: { instrumentPresetId: 'melody-analog-pluck', volume: 0.38, density: 0.58, melodyStyle: 'arpCascade' },
      kick: { instrumentPresetId: 'kick-punch-click', volume: 0.82, density: 0.68, rhythmAlgorithm: 'rolling16' },
      snare: { instrumentPresetId: 'snare-909-snappy', volume: 0.34, density: 0.45, drumModel: 'rim', rhythmAlgorithm: 'rolling16' },
      hihat: { instrumentPresetId: 'hat-909-crisp', volume: 0.36, density: 0.68, rhythmAlgorithm: 'rolling16', drumModel: 'shakerHat' },
      perc: { instrumentPresetId: 'perc-modular-glitch', volume: 0.40, density: 0.58, rhythmAlgorithm: 'markov', drumModel: 'tick808' }
    }
  },
  'berlin-dub-techno': {
    swing: 0.08,
    atmosphere: bed('tape', 0, 0.42, 0.38),
    pump: 0.48,
    ensemble: 0.45,
    progressions: [[0, 3, 0, 5]],
    voicingFamily: 'quartal',
    effectsPatch: { reverbSize: 0.82, reverbDecay: 4.8, reverbMix: 0.38, delayFeedback: 0.62, masterDrive: 0.14 },
    flow: { enabled: true, bars: 16, depth: 0.62 },
    layers: {
      drone: { instrumentPresetId: 'drone-abyssal-sub', volume: 0.42, density: 0.85, droneStyle: 'shiftingFifth' },
      chords: {
        instrumentPresetId: 'chords-dub-stabs', volume: 0.64, density: 0.88, chordPattern: 'syncopated', chordPace: '4-bars',
        audioPatch: { filterCutoff: 1080 },
        secondaryEnabled: true, secondaryTimbre: 'wash', secondaryVolume: 0.50, secondaryPattern: 'pad'
      },
      bass: { instrumentPresetId: 'bass-dub-roller', volume: 0.72, density: 0.94, bassStyle: 'psyRoll' },
      melody: { instrumentPresetId: 'melody-analog-pluck', muted: true, volume: 0.28, density: 0.24, melodyStyle: 'berlinLead' },
      kick: { instrumentPresetId: 'kick-berlin-909', volume: 0.94, density: 0.96, rhythmAlgorithm: 'fourOnFloor', drumPatch: { pitch: 44, decay: 0.65, tone: 0.08, drive: 0.16 } },
      snare: { instrumentPresetId: 'snare-dub-echo-clap', volume: 0.36, density: 0.52, drumModel: 'clap', rhythmAlgorithm: 'fourOnFloor', drumPatch: { decay: 0.22, tone: 0.15 } },
      hihat: { instrumentPresetId: 'hat-808-metallic', volume: 0.34, density: 0.72, drumModel: 'shakerHat', rhythmAlgorithm: 'fourOnFloor', drumPatch: { tone: 0.0, decay: 0.06 } },
      perc: { instrumentPresetId: 'perc-metal-rim-ping', volume: 0.42, density: 0.58, drumModel: 'clave', rhythmAlgorithm: 'fourOnFloor', drumPatch: { pitch: 46, decay: 0.18 } }
    }
  },
  'jon-hopkins-pulse': {
    swing: 0.06,
    atmosphere: bed('tape', 0, 0.50, 0.45),
    pump: 0.28,
    ensemble: 0.5,
    progressions: [[0, 3, 5, 2], [0, 5, 3, 6]],
    voicingFamily: 'quartal',
    effectsPatch: { reverbSize: 0.84, reverbDecay: 5.0, reverbMix: 0.36, delayFeedback: 0.50, masterDrive: 0.12 },
    flow: { enabled: true, bars: 16, depth: 0.5 },
    macros: { space: 0.80, warmth: 0.72, movement: 0.55, density: 0.56 },
    layers: {
      drone: { instrumentPresetId: 'drone-analog-swarm', volume: 0.50, droneStyle: 'cluster' },
      chords: {
        instrumentPresetId: 'chords-shimmer-cathedral', volume: 0.54, density: 0.80, chordPattern: 'euclidean', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2550 },
        secondaryEnabled: true, secondaryTimbre: 'solina', secondaryVolume: 0.54, secondaryPattern: 'pulse'
      },
      bass: { instrumentPresetId: 'bass-acid-303', volume: 0.68, density: 0.88, bassStyle: 'acidLine' },
      melody: { instrumentPresetId: 'melody-celesta-bells', volume: 0.44, density: 0.50, melodyStyle: 'ostinato' },
      kick: { instrumentPresetId: 'kick-industrial-crunch', volume: 0.84, density: 0.60, rhythmAlgorithm: 'tribalPoly' },
      snare: { instrumentPresetId: 'snare-909-snappy', volume: 0.36, density: 0.45, drumModel: 'clap', rhythmAlgorithm: 'tribalPoly' },
      hihat: { instrumentPresetId: 'hat-polyrhythm', volume: 0.34, density: 0.64, rhythmAlgorithm: 'probabilistic', drumModel: 'shakerHat' },
      perc: { instrumentPresetId: 'perc-dub-conga', volume: 0.44, density: 0.62, rhythmAlgorithm: 'densityBurst', drumModel: 'conga' }
    }
  },
  'eno-apollo-zero': {
    atmosphere: bed('air', 0, 0.64, 0.40),
    ensemble: 0.75,
    progressions: [[0, 1, 4, 1], [0, 2, 1, 4]],
    voicingFamily: 'open9',
    effectsPatch: { reverbSize: 0.98, reverbDecay: 9.8, reverbMix: 0.55, delayFeedback: 0.48 },
    macros: { space: 0.95, warmth: 0.60, movement: 0.24, density: 0.28 },
    layers: {
      drone: { instrumentPresetId: 'drone-singing-bowl', volume: 0.58, droneStyle: 'infiniteRibbon' },
      chords: {
        instrumentPresetId: 'chords-s1gns-ethereal', volume: 0.62, density: 0.85, chordPattern: 'eternalDrone', chordPace: '4-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 2650 },
        secondaryEnabled: true, secondaryTimbre: 'shimmer', secondaryVolume: 0.62, secondaryPattern: 'cluster'
      },
      bass: { instrumentPresetId: 'bass-deep-sub-808', bassStyle: 'breathingSub', volume: 0.30, density: 0.28 },
      melody: { instrumentPresetId: 'melody-apollo-chime', muted: true, volume: 0.32, density: 0.28, melodyStyle: 'cinematicArc' },
      kick: { instrumentPresetId: 'kick-ambient-heartbeat', muted: true, rhythmAlgorithm: 'minimalClick' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, drumModel: 'brush', rhythmAlgorithm: 'minimalClick' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, drumModel: 'shakerHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-foley-raindrop', muted: true, drumModel: 'glassDrop', rhythmAlgorithm: 'minimalClick' },
    }
  },
  'tokyo-midnight-rain': {
    swing: 0.38,
    atmosphere: bed('rain', 0.05, 0.52, 0.38),
    pump: 0.30,
    ensemble: 0.35,
    progressions: [[0, 3, 4, 5], [0, 5, 6, 4]],
    voicingFamily: 'jazz',
    effectsPatch: { reverbSize: 0.62, reverbDecay: 2.8, reverbMix: 0.24, masterDrive: 0.14 },
    flow: { enabled: true, bars: 8, depth: 0.55 },
    macros: { space: 0.60, warmth: 0.80, movement: 0.44, density: 0.56 },
    layers: {
      drone: { instrumentPresetId: 'drone-deep-earth-root', volume: 0.24, density: 0.80, droneStyle: 'rootFifth' },
      chords: {
        instrumentPresetId: 'chords-dusty-rhodes', volume: 0.64, density: 0.84, chordPattern: 'tripletFlow', chordPace: '2-bars', chordTexture: 'shimmer',
        audioPatch: { filterCutoff: 1480 },
        secondaryEnabled: true, secondaryTimbre: 'celeste', secondaryVolume: 0.32, secondaryPattern: 'wave'
      },
      bass: { instrumentPresetId: 'bass-motown-flatwound', volume: 0.82, density: 0.88, bassStyle: 'jazzWalk' },
      melody: { instrumentPresetId: 'melody-celesta-bells', volume: 0.36, density: 0.34, velocityMax: 76, melodyStyle: 'lofiHook' },
      kick: { instrumentPresetId: 'kick-sp404-pillow', volume: 0.88, density: 0.72, rhythmAlgorithm: 'twoStep' },
      snare: { instrumentPresetId: 'snare-tea-towel-70s', volume: 0.68, density: 0.55, drumModel: 'brush', rhythmAlgorithm: 'twoStep' },
      hihat: { instrumentPresetId: 'hat-tape-sizzle', volume: 0.36, density: 0.60, drumModel: 'closedHat', rhythmAlgorithm: 'twoStep' },
      perc: { instrumentPresetId: 'perc-metal-rim-ping', volume: 0.30, density: 0.40, drumModel: 'clave', rhythmAlgorithm: 'twoStep' }
    }
  },
  'cathedral-adagio': {
    atmosphere: bed('air', 0, 0.56, 0.42),
    ensemble: 0.6,
    progressions: [[0, 5, 3, 4], [0, 3, 6, 2]],
    voicingFamily: 'triad',
    effectsPatch: { reverbSize: 0.96, reverbDecay: 9.0, reverbMix: 0.52, delayFeedback: 0.42 },
    macros: { space: 0.94, warmth: 0.75, movement: 0.32, density: 0.46 },
    layers: {
      drone: { instrumentPresetId: 'drone-cathedral-cello', volume: 0.56, droneStyle: 'subCatharsis' },
      chords: {
        instrumentPresetId: 'chords-church-organ', volume: 0.66, density: 0.90, chordPattern: 'cathedralChoir', chordPace: '4-bars', chordTexture: 'octave',
        audioPatch: { filterCutoff: 2500 },
        secondaryEnabled: true, secondaryTimbre: 'strings', secondaryVolume: 0.64, secondaryPattern: 'pad'
      },
      bass: { instrumentPresetId: 'bass-ambient-pedal', volume: 0.58, density: 0.45, bassStyle: 'pedal' },
      melody: { instrumentPresetId: 'melody-tape-flute', muted: true, volume: 0.40, density: 0.34, melodyStyle: 'neoclassical' },
      kick: { instrumentPresetId: 'kick-acoustic-felt', muted: true, rhythmAlgorithm: 'minimalClick' },
      snare: { instrumentPresetId: 'snare-ghost-brush', muted: true, drumModel: 'brush', rhythmAlgorithm: 'minimalClick' },
      hihat: { instrumentPresetId: 'hat-dark-felt-tick', muted: true, drumModel: 'shakerHat', rhythmAlgorithm: 'minimalClick' },
      perc: { instrumentPresetId: 'perc-analog-cowbell', muted: true, drumModel: 'tablaTick', rhythmAlgorithm: 'minimalClick' },
    }
  },
};
export function getSceneEffects(sceneId: string): Partial<EffectsParams> | undefined {
  return SCENE_TUNING[sceneId]?.effectsPatch;
}
export function createSession(sceneId = 'dorian-dawn', seed = 142857): JamSession {
  const scene = SCENES.find(s => s.id === sceneId) || SCENES[0]; const lofi = scene.style === 'lofi'; const root = scene.root; const tuning = SCENE_TUNING[scene.id] || {};
  const definitions: Array<[string, string, JamLayer['role'], number, number, number, number, JamLayer['settings']['timbre']]> = [
    ['drone', 'Texture', 'drone', 1, root - 12, root + 12, lofi ? 0.24 : 0.58, scene.id === 'tidal-glass' ? 'air' : 'warm'],
    ['chords', 'Chords', 'chords', 2, root, root + 25, lofi ? 0.63 : 0.52, lofi ? 'keys' : 'warm'],
    ['bass', 'Bass', 'bass', 3, root - 24, root - 8, lofi ? 0.74 : 0.44, 'warm'],
    ['melody', 'Melody', 'melody', 4, root + 12, root + 31, lofi ? 0.42 : 0.32, scene.id === 'tidal-glass' ? 'bell' : 'keys'],
    ['kick', 'Kick', 'drum', 5, 36, 36, lofi ? 0.82 : 0.24, 'warm'],
    ['snare', 'Snare / Rim', 'drum', 6, 38, 38, lofi ? 0.64 : 0.16, 'warm'],
    ['hihat', 'Hi-hat', 'drum', 7, 42, 42, lofi ? 0.36 : 0.17, 'warm'],
    ['perc', 'Percussion', 'drum', 8, 37, 37, lofi ? 0.28 : 0.31, 'bell'],
  ];
  const layers = definitions.map(([id, name, role, channel, minNote, maxNote, volume, timbre], index): JamLayer => ({
    id, name, role, channel, color: COLORS[index], volume, muted: scene.id === 'night-orbit' && role === 'drum', solo: false,
    locked: false, frozen: false, outputId: null, ...(role === 'drum' ? { drumVoice: id as JamLayer['drumVoice'] } : {}),
    settings: {
      density: role === 'drone' ? 0.86 : role === 'chords' ? 0.84 : role === 'bass' ? (lofi ? 0.82 : 0.46) : role === 'melody' ? 0.36 : (lofi ? 0.74 : 0.34),
      minNote, maxNote, phraseBars: role === 'drone' || role === 'chords' ? (lofi ? 2 : 4) : 4,
      humanizeMs: role === 'drum' ? (lofi ? 9 : 4) : role === 'melody' ? 8 : 0,
      velocityMin: role === 'drum' ? 42 : 44, velocityMax: role === 'drum' ? 99 : 83, timbre,
      ...(role === 'chords' ? {
        secondaryEnabled: true,
        secondaryTimbre: lofi ? 'celeste' : 'shimmer',
        secondaryVolume: lofi ? 0.48 : 0.55,
        secondaryPattern: 'wave',
      } : {}),
    },
  }));
  if (scene.id === 'moss-pulse') layers.filter(l => l.role === 'drum').forEach(l => { l.volume *= 1.65; l.settings.density = 0.66; });
  if (scene.id === 'tidal-glass') { layers[1].settings.timbre = 'air'; layers[3].settings.density = 0.24; }
  if (scene.id === 'cbl-hydroponic') { const h = layers.find(l => l.id === 'hihat'); if (h) h.settings.rhythmAlgorithm = 'polymetric'; const p = layers.find(l => l.id === 'perc'); if (p) p.settings.rhythmAlgorithm = 'densityBurst'; }
  if (scene.id === 'cbl-interloper') { const h = layers.find(l => l.id === 'hihat'); if (h) h.settings.rhythmAlgorithm = 'euclidean'; const p = layers.find(l => l.id === 'perc'); if (p) p.settings.rhythmAlgorithm = 'markov'; }
  for (const layer of layers) {
    const t = tuning.layers?.[layer.id]; if (!t) continue;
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
    if (t.volume !== undefined) layer.volume = t.volume; if (t.muted !== undefined) layer.muted = t.muted;
    if (t.density !== undefined) layer.settings.density = t.density; if (t.timbre) layer.settings.timbre = t.timbre;
    if (t.velocityMax !== undefined) layer.settings.velocityMax = t.velocityMax; if (t.humanizeMs !== undefined) layer.settings.humanizeMs = t.humanizeMs;
    if (t.audioPatch) layer.settings.audioPatch = (scene.id === 'ultimae-drift' && layer.id === 'chords') ? { ...t.audioPatch } : { ...(layer.settings.audioPatch || {}), ...t.audioPatch };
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
  const macros = { movement: lofi ? 0.42 : 0.35, density: lofi ? 0.6 : 0.4, warmth: 0.62, space: lofi ? 0.32 : 0.65, ...tuning.macros };
  return {
    version: 2, id: `jam-${scene.id}`, name: scene.name, sceneId: scene.id, style: scene.style, root, scale: scene.scale,
    bpm: scene.bpm, swing: tuning.swing ?? (lofi ? 0.36 : 0.08), seed: seed >>> 0, evolving: true, outputMode: 'internal', midiClockEnabled: true, chordLoopMode: 'ABCD', sequencerEnabled: true, macroAutomationEnabled: false, volume: 0.9,
    lowResource: false, deepMindEnabled: false, deepMindChannel: 1, pinned: ['movement', 'density', 'warmth', 'space'],
    macros, layers, changes: [],
    ...(tuning.atmosphere ? { atmosphere: { ...tuning.atmosphere } } : {}), ...(tuning.pump ? { pump: tuning.pump } : {}),
    ensemble: tuning.ensemble ?? (lofi ? 0.35 : scene.style === 'techno' ? 0.45 : 0.6),
    ...(tuning.progressions ? { progressions: tuning.progressions.map(p => [...p]) } : {}),
    ...(tuning.voicingFamily ? { voicingFamily: tuning.voicingFamily } : {}),
    ...(tuning.flow ? { flow: { ...tuning.flow, enabled: false } } : {}),
  };
}
