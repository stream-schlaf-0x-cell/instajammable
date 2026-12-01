import type { AtmosphereSettings, ChordPattern, MacroName, Timbre, VoicingFamily } from '../../types/jam';
import type { EffectsParams, MusicalScale } from '../../types';

export interface SoundscapePreset {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  chordTimbre: Timbre;
  secondaryTimbre?: Timbre;
  secondaryVolume?: number;
  secondaryPattern?: ChordPattern;
  scale?: MusicalScale;
  progressions?: number[][];
  voicingFamily?: VoicingFamily;
  ensemble?: number;
  hallAmount: number; // 0..1 (boosts space, reverbDecay and reverbMix)
  atmosphere: AtmosphereSettings;
  effects?: Partial<EffectsParams>;
  macros?: Partial<Record<MacroName, number>>;
  tags: string[];
}

export const SOUNDSCAPE_PRESETS: SoundscapePreset[] = [
  {
    id: 'symphonic-strings',
    name: 'Großes Streichorchester',
    subtitle: 'Symphonischer Bogenstrich & Kathedralen-Hall',
    description: 'Vielstimmiges Streicherensemble (Chord A) gepaart mit ätherischer Shimmer-Obertonwolke (Chord B) im großen Konzertsaal-Hall.',
    chordTimbre: 'strings',
    secondaryTimbre: 'shimmer',
    secondaryVolume: 0.56,
    secondaryPattern: 'wave',
    scale: 'aeolian',
    progressions: [[0, 2, 5, 6], [0, 6, 5, 4]],
    voicingFamily: 'triad',
    ensemble: 0.65,
    hallAmount: 0.90,
    atmosphere: { kind: 'air', level: 0, tone: 0.58, movement: 0.48 },
    macros: { space: 0.88, warmth: 0.68, density: 0.44, movement: 0.36 },
    effects: { reverbSize: 0.95, reverbDecay: 7.8, reverbMix: 0.52, reverbDamping: 0.46 },
    tags: ['Orchester', 'Dual-Pad', 'Viel Hall', 'Atmosphärisch']
  },
  {
    id: 'cbl-wash',
    name: 'Hydroponic Horizon',
    subtitle: 'Analog Wash Dual-Pad & Tape-Delay',
    description: 'Schwebendes Analog-Wash-Pad (Chord A) verwoben mit 70s String-Ensemble (Chord B) und getapptem Analog-Delay.',
    chordTimbre: 'wash',
    secondaryTimbre: 'solina',
    secondaryVolume: 0.58,
    secondaryPattern: 'broken',
    scale: 'aeolian',
    progressions: [[0, 5, 6, 4], [0, 3, 5, 6]],
    voicingFamily: 'sus',
    ensemble: 0.60,
    hallAmount: 0.82,
    atmosphere: { kind: 'tape', level: 0, tone: 0.50, movement: 0.45 },
    macros: { space: 0.82, warmth: 0.68, density: 0.48, movement: 0.45 },
    effects: { reverbSize: 0.86, reverbDecay: 6.4, reverbMix: 0.44, delayFeedback: 0.54, delayFlutter: 0.14 },
    tags: ['Psybient', 'Dual-Chord', 'Analog', 'Tape']
  },
  {
    id: 's1gns-nebula',
    name: 'Deep Space Nebula',
    subtitle: 'Ätherischer Shimmer-Schleier & Deep Space',
    description: 'Feinste kristalline Shimmer-Fläche (Chord A) mit atmendem Air-Chor (Chord B) in unendlicher kosmischer Weite.',
    chordTimbre: 'shimmer',
    secondaryTimbre: 'air',
    secondaryVolume: 0.62,
    secondaryPattern: 'wave',
    scale: 'lydian',
    progressions: [[0, 1, 4, 1], [0, 2, 1, 4]],
    voicingFamily: 'open9',
    ensemble: 0.75,
    hallAmount: 0.94,
    atmosphere: { kind: 'air', level: 0, tone: 0.64, movement: 0.46 },
    macros: { space: 0.92, warmth: 0.58, density: 0.40, movement: 0.42 },
    effects: { reverbSize: 0.96, reverbDecay: 8.8, reverbMix: 0.54, delayFeedback: 0.52 },
    tags: ['Ätherisch', 'Shimmer', 'Space Ambient']
  },
  {
    id: 'asura-monolith',
    name: 'Obsidian Power Monolith',
    subtitle: 'Mächtige Quint-Drones & String-Ensemble',
    description: 'Dronig-mächtiges Analog-Fundament (Root + Ensemble) mit reinen Quinten, tiefem Sub-Druck und majestätischem Dom-Raum.',
    chordTimbre: 'solina',
    secondaryTimbre: 'root',
    secondaryVolume: 0.65,
    secondaryPattern: 'pad',
    scale: 'phrygian',
    progressions: [[0, 1, 0, 6]],
    voicingFamily: 'power',
    ensemble: 0.55,
    hallAmount: 0.86,
    atmosphere: { kind: 'tape', level: 0, tone: 0.44, movement: 0.40 },
    macros: { space: 0.85, warmth: 0.76, density: 0.52, movement: 0.34 },
    effects: { reverbSize: 0.90, reverbDecay: 7.2, reverbMix: 0.46, masterDrive: 0.14 },
    tags: ['Dronig & Mächtig', 'Quint-Drone', 'Deep']
  },
  {
    id: 'crystal-glass',
    name: 'Kristalliner Glas-Raum',
    subtitle: 'Luminöse Obertöne & Celeste-Tropfen',
    description: 'Schimmernde Glasharmonik (Chord A) mit zarten Filz-Celeste-Arpeggien (Chord B) für lichtdurchflutete Ambient-Welten.',
    chordTimbre: 'glass',
    secondaryTimbre: 'celeste',
    secondaryVolume: 0.52,
    secondaryPattern: 'broken',
    scale: 'lydian',
    progressions: [[0, 1, 0, 4], [0, 4, 1, 5]],
    voicingFamily: 'sus',
    ensemble: 0.70,
    hallAmount: 0.86,
    atmosphere: { kind: 'air', level: 0, tone: 0.66, movement: 0.40 },
    macros: { space: 0.86, warmth: 0.50, density: 0.38, movement: 0.40 },
    effects: { reverbSize: 0.90, reverbDecay: 7.5, reverbMix: 0.48 },
    tags: ['Kristallin', 'Ambient', 'Celeste', 'Fein']
  },
  {
    id: 'solina-vintage',
    name: 'Vintage 70s String Ensemble',
    subtitle: 'Analoger BBD-Schmelz & Warmer Pad-Teppich',
    description: 'Klassische 70s String-Machine (Chord A) mit warmem Analog-Pad (Chord B), sanfter Bandsättigung und seidigem Höhen-Roll-Off.',
    chordTimbre: 'solina',
    secondaryTimbre: 'warm',
    secondaryVolume: 0.55,
    secondaryPattern: 'wave',
    scale: 'aeolian',
    progressions: [[0, 2, 5, 4], [0, 5, 2, 6]],
    voicingFamily: 'open9',
    ensemble: 0.60,
    hallAmount: 0.74,
    atmosphere: { kind: 'vinyl', level: 0, tone: 0.45, movement: 0.35 },
    macros: { space: 0.74, warmth: 0.80, density: 0.50, movement: 0.34 },
    effects: { reverbSize: 0.80, reverbDecay: 5.6, reverbMix: 0.40, masterDrive: 0.14 },
    tags: ['String-Machine', 'Tape', 'Warm', 'Analog']
  },
  {
    id: 'rainy-rhodes',
    name: 'Rainy Warm Keys',
    subtitle: 'Warmes Filz-Piano, E-Piano & Shimmer-Bett',
    description: 'Intime Chillhop-Septakkorde auf warmen Keys (Chord A), unterlegt von einem hauchzarten Celeste/Air-Teppich (Chord B) bei sanftem Fensterregen.',
    chordTimbre: 'keys',
    secondaryTimbre: 'celeste',
    secondaryVolume: 0.50,
    secondaryPattern: 'wave',
    scale: 'aeolian',
    progressions: [[0, 3, 4, 5], [0, 5, 6, 4]],
    voicingFamily: 'jazz',
    ensemble: 0.35,
    hallAmount: 0.56,
    atmosphere: { kind: 'rain', level: 0, tone: 0.52, movement: 0.35 },
    macros: { space: 0.56, warmth: 0.76, density: 0.52, movement: 0.38 },
    effects: { reverbSize: 0.64, reverbDecay: 3.8, reverbMix: 0.32, delayFlutter: 0.16 },
    tags: ['Chillhop', 'Cozy', 'Keys', 'Rain']
  },
  {
    id: 'aes-dana-dub',
    name: 'Deep Dub Chamber',
    subtitle: 'Gefilterte Dub-Chords & Schwebender Air-Pad-Hintergrund',
    description: 'Gefilterte Moll-Stabs (Chord A) in endlosen rhythmischen Tape-Echos, getragen von einer feinen Air-Fläche (Chord B).',
    chordTimbre: 'dub',
    secondaryTimbre: 'air',
    secondaryVolume: 0.54,
    secondaryPattern: 'pad',
    scale: 'aeolian',
    progressions: [[0, 0, 5, 3], [0, 3, 0, 5]],
    voicingFamily: 'quartal',
    ensemble: 0.45,
    hallAmount: 0.78,
    atmosphere: { kind: 'tape', level: 0, tone: 0.40, movement: 0.42 },
    macros: { space: 0.78, warmth: 0.68, density: 0.56, movement: 0.42 },
    effects: { reverbSize: 0.86, reverbDecay: 5.8, reverbMix: 0.40, delayFeedback: 0.58 },
    tags: ['Deep Dub', 'Echo', 'Tape', 'Techno']
  },
  {
    id: 'sacral-choir',
    name: 'Sakraler Chor & Kathedrale',
    subtitle: 'Großer Dom, Formant-Luft & Streicher-Halo',
    description: 'Sanfte vokale Formanten (Chord A) verschmelzen mit langsamen symphonischen Streichern (Chord B) zu einer erhabenen Kathedralen-Fläche.',
    chordTimbre: 'air',
    secondaryTimbre: 'strings',
    secondaryVolume: 0.58,
    secondaryPattern: 'cluster',
    scale: 'lydian',
    progressions: [[0, 1, 4, 1], [0, 2, 1, 4]],
    voicingFamily: 'open9',
    ensemble: 0.75,
    hallAmount: 0.94,
    atmosphere: { kind: 'air', level: 0, tone: 0.60, movement: 0.48 },
    macros: { space: 0.92, warmth: 0.64, density: 0.36, movement: 0.42 },
    effects: { reverbSize: 0.98, reverbDecay: 8.8, reverbMix: 0.54 },
    tags: ['Chor', 'Sakral', 'Riesiger Hall', 'Meditativ']
  }
];

export function findSoundscapePreset(id: string): SoundscapePreset | undefined {
  return SOUNDSCAPE_PRESETS.find(p => p.id === id);
}
