import type { DrumVoice, JamLayer, JamSession, LayerRole, LayerSettings } from '../../types/jam';

export interface InstrumentPreset {
  id: string;
  name: string;
  role: LayerRole;
  drumVoice?: DrumVoice;
  category: string;
  description: string;
  settings: Partial<LayerSettings>;
  volume?: number;
}

/**
 * Creative Instrument Presets Catalog for all 8 Studio Channels.
 * Provides instant sound morphing in the Mischpult.
 */
export const INSTRUMENT_PRESETS: InstrumentPreset[] = [
  // =========================================================================
  // BASS PRESETS (role: 'bass')
  // =========================================================================
  {
    id: 'bass-woody-upright',
    name: 'Woody Upright',
    role: 'bass',
    category: 'Acoustic & Jazz',
    description: 'Akustischer Kontrabass: warmer Korpus, perkussiver Zupf-Attack und feine analoge Bandbewegung.',
    volume: 0.82,
    settings: {
      timbre: 'warm',
      density: 0.85,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'triangle',
        osc2Wave: 'sawtooth',
        osc3Wave: 'sine',
        attack: 0.010,
        decay: 0.55,
        sustain: 0.80,
        release: 0.95,
        filterCutoff: 380,
        filterResonance: 1.25,
        filterEnvAmount: 0.32,
        driftAmount: 0.14,
        subLevel: 0.18,
        detuneSpread: 4
      }
    }
  },
  {
    id: 'bass-deep-sub-808',
    name: 'Sub 808',
    role: 'bass',
    category: 'Sub & Trap',
    description: 'Reiner Sinus-Sub (35–55 Hz): massiver Druck im Tiefbass ohne Buzz oder Mitten-Matsch.',
    volume: 0.85,
    settings: {
      timbre: 'root',
      density: 0.75,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sine',
        attack: 0.020,
        decay: 0.85,
        sustain: 0.95,
        release: 1.40,
        filterCutoff: 170,
        filterResonance: 0.25,
        filterEnvAmount: 0.06,
        subLevel: 0.40,
        driftAmount: 0.02,
        detuneSpread: 2
      }
    }
  },
  {
    id: 'bass-velvet-sine-sub',
    name: 'Velvet Sine Sub',
    role: 'bass',
    category: 'Sub & Space',
    description: 'Ultracleaner Sinus-Subbass ohne harsche Mitten oder Höhen — samtig rundes Tiefen-Fundament.',
    volume: 0.78,
    settings: {
      timbre: 'root',
      density: 0.75,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'sine',
        osc2Wave: 'sine',
        osc3Wave: 'triangle',
        attack: 0.025,
        decay: 1.10,
        sustain: 0.90,
        release: 0.65,
        filterCutoff: 195,
        filterResonance: 0.35,
        filterEnvAmount: 0.08,
        subLevel: 0.42,
        driftAmount: 0.03,
        detuneSpread: 1.5
      }
    }
  },
  {
    id: 'bass-warm-analog-sub',
    name: 'Warm Analog Sub',
    role: 'bass',
    category: 'Sub & Analog',
    description: 'Warmer Dreieck-Sinus-Subbass mit weichem Lowpass-Roll-Off und tragendem Sub-Gewicht.',
    volume: 0.78,
    settings: {
      timbre: 'warm',
      density: 0.78,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'sine',
        attack: 0.018,
        decay: 0.85,
        sustain: 0.86,
        release: 0.55,
        filterCutoff: 245,
        filterResonance: 0.55,
        filterEnvAmount: 0.14,
        subLevel: 0.38,
        driftAmount: 0.05,
        detuneSpread: 2
      }
    }
  },
  {
    id: 'bass-acid-303',
    name: 'Acid 303 Reso',
    role: 'bass',
    category: 'Synthesizer & Punch',
    description: 'Resonanter Dioden-Filter-Squelch: gummiger Envelope-Abfall und aggressiver Biss.',
    volume: 0.72,
    settings: {
      timbre: 'dub',
      density: 0.70,
      rhythmAlgorithm: 'euclidean',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        attack: 0.008,
        decay: 0.35,
        sustain: 0.30,
        release: 0.42,
        filterCutoff: 950,
        filterResonance: 2.20,
        filterEnvAmount: 0.65,
        detuneSpread: 6,
        subLevel: 0.10
      }
    }
  },
  {
    id: 'bass-moog-24db',
    name: '24dB Ladder Sub',
    role: 'bass',
    category: 'Analog Classic',
    description: 'Fetter doppelter Sägezahn durch 24dB Kaskadenfilter mit analoger Sättigung.',
    volume: 0.78,
    settings: {
      timbre: 'warm',
      density: 0.80,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        attack: 0.012,
        decay: 0.45,
        sustain: 0.70,
        release: 0.60,
        filterCutoff: 650,
        filterResonance: 1.40,
        filterEnvAmount: 0.45,
        detuneSpread: 8,
        subLevel: 0.15
      }
    }
  },
  {
    id: 'bass-jaco-fretless',
    name: 'Fretless Sing',
    role: 'bass',
    category: 'Acoustic & Jazz',
    description: 'Singender Bundlos-Steg-Klang mit sanftem Vibrato und weitem Ausklang.',
    volume: 0.76,
    settings: {
      timbre: 'warm',
      density: 0.68,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'triangle',
        osc2Wave: 'sawtooth',
        osc3Wave: 'sine',
        attack: 0.025,
        decay: 0.60,
        sustain: 0.85,
        release: 1.20,
        filterCutoff: 820,
        filterResonance: 1.10,
        filterEnvAmount: 0.25,
        lfoRate: 3.5,
        lfoDepth: 0.08,
        driftAmount: 0.18
      }
    }
  },
  {
    id: 'bass-motown-flatwound',
    name: 'Flatwound Vintage',
    role: 'bass',
    category: 'Vintage Soul',
    description: 'Gedämpfter Vintage-Flatwound-Bass: runder Punch, kurzer trockener Thump.',
    volume: 0.80,
    settings: {
      timbre: 'keys',
      density: 0.82,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'triangle',
        attack: 0.008,
        decay: 0.32,
        sustain: 0.40,
        release: 0.35,
        filterCutoff: 320,
        filterResonance: 0.60,
        filterEnvAmount: 0.20,
        subLevel: 0.15
      }
    }
  },
  {
    id: 'bass-dub-roller',
    name: 'Dub Techno Roller',
    role: 'bass',
    category: 'Deep Techno & Dub',
    description: 'Tiefer rollender Off-Beat Subbass für dunkle Keller und endlose Bandecho-Räume.',
    volume: 0.75,
    settings: {
      timbre: 'dub',
      density: 0.65,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sawtooth',
        attack: 0.040,
        decay: 0.70,
        sustain: 0.80,
        release: 1.60,
        filterCutoff: 280,
        filterResonance: 0.80,
        filterEnvAmount: 0.15,
        driftAmount: 0.10
      }
    }
  },
  {
    id: 'bass-reese-dark',
    name: 'Dark Unison Drift',
    role: 'bass',
    category: 'Cinematic & Space',
    description: 'Schwebende gegeneinander verstimmte Sägezähne: düsterer Subbass mit Stereo-Tiefe.',
    volume: 0.70,
    settings: {
      timbre: 'wash',
      density: 0.55,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        attack: 0.080,
        decay: 1.20,
        sustain: 0.90,
        release: 2.20,
        filterCutoff: 480,
        filterResonance: 0.90,
        filterEnvAmount: 0.18,
        detuneSpread: 10,
        voiceSpread: 0.90
      }
    }
  },
  {
    id: 'bass-funk-pluck',
    name: 'Funk Slap Thumb',
    role: 'bass',
    category: 'Vintage Soul',
    description: 'Perkussiver Daumen-Slap mit offenem Filter-Pluck und trockenem Punch.',
    volume: 0.74,
    settings: {
      timbre: 'keys',
      density: 0.75,
      rhythmAlgorithm: 'euclidean',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'triangle',
        osc2Wave: 'sawtooth',
        osc3Wave: 'sine',
        attack: 0.005,
        decay: 0.28,
        sustain: 0.25,
        release: 0.30,
        filterCutoff: 1200,
        filterResonance: 1.50,
        filterEnvAmount: 0.55
      }
    }
  },
  {
    id: 'bass-ambient-pedal',
    name: 'Ambient Pedal Sub',
    role: 'bass',
    category: 'Cinematic & Space',
    description: 'Schwereloser, unendlicher Orgel-Pedalton ohne perkussiven Anschlagklick.',
    volume: 0.68,
    settings: {
      timbre: 'root',
      density: 0.45,
      rhythmAlgorithm: 'composed',
      audioPatch: {
        voiceEngine: 'pureSubMono',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sine',
        attack: 0.600,
        decay: 2.00,
        sustain: 0.95,
        release: 3.50,
        filterCutoff: 220,
        filterResonance: 0.50,
        lfoRate: 0.08,
        lfoDepth: 0.12
      }
    }
  },

  // =========================================================================
  // KICK DRUM PRESETS (role: 'drum', drumVoice: 'kick')
  // =========================================================================
  {
    id: 'kick-sp404-pillow',
    name: 'Warm Pillow Kick',
    role: 'drum',
    drumVoice: 'kick',
    category: 'Lo-Fi Chill',
    description: '48Hz Subbass mit 0.36s samtigem Ausklang und warmer Bandsättigung.',
    volume: 0.88,
    settings: {
      drumPatch: { pitch: 48, decay: 0.36, tone: 0.12, drive: 0.22, volume: 0.88 }
    }
  },
  {
    id: 'kick-berlin-909',
    name: 'Berlin 909 Punch',
    role: 'drum',
    drumVoice: 'kick',
    category: 'Deep Techno',
    description: '46Hz Wucht mit 0.52s Decay und trockenem Transienten-Klick für druckvolle Techno-Clubs.',
    volume: 0.92,
    settings: {
      drumPatch: { pitch: 46, decay: 0.52, tone: 0.18, drive: 0.14, volume: 0.92 }
    }
  },
  {
    id: 'kick-sub-808-boom',
    name: 'Sub 808 Boom',
    role: 'drum',
    drumVoice: 'kick',
    category: 'Sub & Trap',
    description: '41Hz tiefer Sinus-Sub-Boom mit 0.68s Nachhall, ideal für Hip-Hop und Dub.',
    volume: 0.86,
    settings: {
      drumPatch: { pitch: 41, decay: 0.68, tone: 0.08, drive: 0.06, volume: 0.86 }
    }
  },
  {
    id: 'kick-acoustic-felt',
    name: 'Acoustic Felt',
    role: 'drum',
    drumVoice: 'kick',
    category: 'Acoustic & Jazz',
    description: '52Hz gefilzter Holz-Schlegel: natürlicher akustischer Kick-Sound mit rundem Punch.',
    volume: 0.82,
    settings: {
      drumPatch: { pitch: 52, decay: 0.26, tone: 0.22, drive: 0.04, volume: 0.82 }
    }
  },
  {
    id: 'kick-punch-click',
    name: 'Punch Click',
    role: 'drum',
    drumVoice: 'kick',
    category: 'Modern Electro',
    description: '50Hz schneller Klick-Kick mit 0.22s straffem Punch für dichte elektronische Grooves.',
    volume: 0.86,
    settings: {
      drumPatch: { pitch: 50, decay: 0.22, tone: 0.30, drive: 0.16, volume: 0.86 }
    }
  },
  {
    id: 'kick-ambient-heartbeat',
    name: 'Ambient Heartbeat',
    role: 'drum',
    drumVoice: 'kick',
    category: 'Cinematic & Space',
    description: '43Hz organischer Herzschlag-Puls ohne Klick für meditative und ruhige Sessions.',
    volume: 0.76,
    settings: {
      drumPatch: { pitch: 43, decay: 0.42, tone: 0.04, drive: 0.00, volume: 0.76 }
    }
  },
  {
    id: 'kick-industrial-crunch',
    name: 'Industrial Crunch',
    role: 'drum',
    drumVoice: 'kick',
    category: 'Heavy Distortion',
    description: '45Hz satt übersteuerter Industrial-Kick mit kräftiger Bandsättigung und Schmutz.',
    volume: 0.90,
    settings: {
      drumPatch: { pitch: 45, decay: 0.48, tone: 0.25, drive: 0.38, volume: 0.90 }
    }
  },

  // =========================================================================
  // SNARE DRUM PRESETS (role: 'drum', drumVoice: 'snare')
  // =========================================================================
  {
    id: 'snare-sp404-thwack',
    name: 'Wood Body Thwack',
    role: 'drum',
    drumVoice: 'snare',
    category: 'Lo-Fi Chill',
    description: '168Hz Holz-Korpus mit 0.20s Decay und Tape-Drive: warmer Slap, der lowkey sitzt.',
    volume: 0.68,
    settings: {
      drumPatch: { pitch: 168, decay: 0.20, tone: 0.26, drive: 0.14, volume: 0.68 }
    }
  },
  {
    id: 'snare-crisp-rimshot',
    name: 'Crisp Rimshot',
    role: 'drum',
    drumVoice: 'snare',
    category: 'Acoustic & Jazz',
    description: '198Hz trockener Rimshot-Knall mit 0.11s kurzem Decay für schnittige Backbeats.',
    volume: 0.62,
    settings: {
      drumModel: 'rim',
      drumPatch: { pitch: 198, decay: 0.11, tone: 0.35, drive: 0.08, volume: 0.62 }
    }
  },
  {
    id: 'snare-dusty-paper',
    name: 'Dusty Paper',
    role: 'drum',
    drumVoice: 'snare',
    category: 'Lo-Fi Chill',
    description: '152Hz tiefer Thud mit Papier-Rauschen und Vinyl-Textur.',
    volume: 0.66,
    settings: {
      drumPatch: { pitch: 152, decay: 0.18, tone: 0.20, drive: 0.18, volume: 0.66 }
    }
  },
  {
    id: 'snare-dub-echo-clap',
    name: 'Dub Echo Clap',
    role: 'drum',
    drumVoice: 'snare',
    category: 'Deep Techno',
    description: '175Hz breiter Stereo-Handclap mit 0.28s Ausklang und weitem Bandecho-Charakter.',
    volume: 0.64,
    settings: {
      drumModel: 'clap',
      drumPatch: { pitch: 175, decay: 0.28, tone: 0.28, drive: 0.10, volume: 0.64 }
    }
  },
  {
    id: 'snare-tea-towel-70s',
    name: '70s Tea Towel',
    role: 'drum',
    drumVoice: 'snare',
    category: 'Vintage Soul',
    description: '160Hz mit Handtuch gedämpfte Vintage-Snare: trockener, organischer 70er Jahre Schlag.',
    volume: 0.65,
    settings: {
      drumPatch: { pitch: 160, decay: 0.13, tone: 0.18, drive: 0.06, volume: 0.65 }
    }
  },
  {
    id: 'snare-ghost-brush',
    name: 'Ghosted Brush',
    role: 'drum',
    drumVoice: 'snare',
    category: 'Acoustic & Jazz',
    description: '142Hz feiner Besen-Wischsound für subtile Jazz- und Ambient-Grooves.',
    volume: 0.54,
    settings: {
      drumModel: 'brush',
      drumPatch: { pitch: 142, decay: 0.22, tone: 0.12, drive: 0.02, volume: 0.54 }
    }
  },
  {
    id: 'snare-909-snappy',
    name: '909 Snappy',
    role: 'drum',
    drumVoice: 'snare',
    category: 'Deep Techno',
    description: '185Hz analoger Snare-Wire Snapp mit straffer elektronischer Durchsetzungskraft.',
    volume: 0.70,
    settings: {
      drumPatch: { pitch: 185, decay: 0.15, tone: 0.32, drive: 0.12, volume: 0.70 }
    }
  },

  // =========================================================================
  // HI-HAT PRESETS (role: 'drum', drumVoice: 'hihat')
  // =========================================================================
  {
    id: 'hat-tape-sizzle',
    name: 'Tape Sizzle',
    role: 'drum',
    drumVoice: 'hihat',
    category: 'Lo-Fi Chill',
    description: 'Warme analoge Bandsättigung mit samtigen Höhen ohne metallisches Klingeln.',
    volume: 0.36,
    settings: {
      drumModel: 'closedHat',
      drumPatch: { pitch: 38, decay: 0.040, tone: 0.08, drive: 0.08, volume: 0.36 }
    }
  },
  {
    id: 'hat-808-metallic',
    name: '808 Metallic',
    role: 'drum',
    drumVoice: 'hihat',
    category: 'Sub & Trap',
    description: 'Präziser metallischer 808-Transistor-Tick mit 0.035s kurzer Hüllkurve.',
    volume: 0.32,
    settings: {
      drumPatch: { pitch: 42, decay: 0.035, tone: 0.12, drive: 0.00, volume: 0.32 }
    }
  },
  {
    id: 'hat-organic-shaker',
    name: 'Organic Shaker',
    role: 'drum',
    drumVoice: 'hihat',
    category: 'Acoustic & Jazz',
    description: 'Weiche Shaker-Korn-Textur mit natürlicher Anschlagsdynamik.',
    volume: 0.34,
    settings: {
      drumModel: 'shakerHat',
      drumPatch: { pitch: 36, decay: 0.055, tone: 0.06, drive: 0.00, volume: 0.34 }
    }
  },
  {
    id: 'hat-909-crisp',
    name: '909 Sizzle Open',
    role: 'drum',
    drumVoice: 'hihat',
    category: 'Deep Techno',
    description: 'Helles, treibendes 909-Becken mit feinem Obertonglanz für Techno-Pulse.',
    volume: 0.38,
    settings: {
      drumPatch: { pitch: 40, decay: 0.065, tone: 0.15, drive: 0.04, volume: 0.38 }
    }
  },
  {
    id: 'hat-dark-felt-tick',
    name: 'Dark Felt Tick',
    role: 'drum',
    drumVoice: 'hihat',
    category: 'Cinematic & Space',
    description: 'Gefilterter dunkler Tick (0.028s) für unaufdringliche, intime Begleitung.',
    volume: 0.28,
    settings: {
      drumPatch: { pitch: 34, decay: 0.028, tone: 0.03, drive: 0.00, volume: 0.28 }
    }
  },
  {
    id: 'hat-polyrhythm',
    name: 'Polyrhythm 7/8',
    role: 'drum',
    drumVoice: 'hihat',
    category: 'Modern Electro',
    description: 'Polymetrische Phrasierung mit dynamischen Akzent-Verschiebungen.',
    volume: 0.35,
    settings: {
      rhythmAlgorithm: 'polymetric',
      drumPatch: { pitch: 39, decay: 0.042, tone: 0.09, drive: 0.02, volume: 0.35 }
    }
  },

  // =========================================================================
  // PERCUSSION PRESETS (role: 'drum', drumVoice: 'perc')
  // =========================================================================
  {
    id: 'perc-woodblock-pop',
    name: 'Woodblock Pop',
    role: 'drum',
    drumVoice: 'perc',
    category: 'Acoustic & Organic',
    description: '58Hz hölzerner Plop mit 0.12s Decay: organische Percussion-Wärme.',
    volume: 0.44,
    settings: {
      drumModel: 'woodblock',
      drumPatch: { pitch: 58, decay: 0.12, tone: 0.22, drive: 0.04, volume: 0.44 }
    }
  },
  {
    id: 'perc-modular-glitch',
    name: '808 Tick & Glitch',
    role: 'drum',
    drumVoice: 'perc',
    category: 'Modern IDM',
    description: '72Hz 808-Pulse-Burst durch Bandpass für moderne IDM- und Techno-Farben.',
    volume: 0.40,
    settings: {
      drumModel: 'tick808',
      drumPatch: { pitch: 72, decay: 0.05, tone: 0.34, drive: 0.14, volume: 0.40 }
    }
  },
  {
    id: 'perc-dub-conga',
    name: 'Dub Conga',
    role: 'drum',
    drumVoice: 'perc',
    category: 'Deep Techno',
    description: '46Hz resonante Handtrommel mit Pitch-Drop und weitem Bandecho-Raum.',
    volume: 0.46,
    settings: {
      drumModel: 'conga',
      drumPatch: { pitch: 46, decay: 0.22, tone: 0.18, drive: 0.08, volume: 0.46 }
    }
  },
  {
    id: 'perc-metal-rim-ping',
    name: 'Rimshot & Clave',
    role: 'drum',
    drumVoice: 'perc',
    category: 'Acoustic & Organic',
    description: 'Trockener Dual-Sinus Rim-Klick mit schnellem Transienten.',
    volume: 0.38,
    settings: {
      drumModel: 'rim',
      drumPatch: { pitch: 64, decay: 0.04, tone: 0.28, drive: 0.06, volume: 0.38 }
    }
  },
  {
    id: 'perc-foley-raindrop',
    name: 'Glass Raindrop',
    role: 'drum',
    drumVoice: 'perc',
    category: 'Cinematic & Space',
    description: 'Kristalliner inharmonischer Glastropfen für Ambient- und Space-Texturen.',
    volume: 0.32,
    settings: {
      drumModel: 'glassDrop',
      drumPatch: { pitch: 52, decay: 0.35, tone: 0.14, drive: 0.02, volume: 0.32 }
    }
  },
  {
    id: 'perc-analog-cowbell',
    name: 'Tabla & Shaker',
    role: 'drum',
    drumVoice: 'perc',
    category: 'Psybient & Organic',
    description: 'Organischer Tabla-Tick mit Aufwärts-Pitch-Modulation für Psybient-Grooves.',
    volume: 0.42,
    settings: {
      drumModel: 'tablaTick',
      drumPatch: { pitch: 50, decay: 0.12, tone: 0.30, drive: 0.06, volume: 0.42 }
    }
  },

  // =========================================================================
  // CHORDS PRESETS (role: 'chords')
  // =========================================================================
  {
    id: 'chords-cell-solina',
    name: '70s String Ensemble',
    role: 'chords',
    category: 'Analog & Space',
    description: '70er BBD-Streicher-Ensemble (A) + ätherischer Shimmer-Schleier (B) mit breiter Stereo-Bühne.',
    volume: 0.58,
    settings: {
      timbre: 'solina',
      chordPattern: 'pulse',
      chordPace: '4-bars',
      chordTexture: 'shimmer',
      secondaryEnabled: true,
      secondaryTimbre: 'shimmer',
      secondaryVolume: 0.56,
      secondaryPattern: 'wave',
      density: 0.82,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        detuneSpread: 9,
        subLevel: 0.14,
        filterCutoff: 2350,
        filterResonance: 0.82,
        filterEnvAmount: 0.24,
        attack: 1.35,
        decay: 2.8,
        sustain: 0.88,
        release: 5.4,
        lfoRate: 0.22,
        lfoDepth: 0.18,
        driftAmount: 0.24,
        voiceSpread: 0.96
      }
    }
  },
  {
    id: 'chords-s1gns-ethereal',
    name: 'Ethereal Shimmer Veil',
    role: 'chords',
    category: 'Ambient & Ethereal',
    description: 'Sehr fein & ätherisch: Kristalline Shimmer-Obertöne (A) verwoben mit atmendem Air-Chor (B).',
    volume: 0.56,
    settings: {
      timbre: 'shimmer',
      chordPattern: 'wave',
      chordPace: '4-bars',
      chordTexture: 'shimmer',
      secondaryEnabled: true,
      secondaryTimbre: 'air',
      secondaryVolume: 0.62,
      secondaryPattern: 'cluster',
      density: 0.80,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sawtooth',
        detuneSpread: 7,
        subLevel: 0.05,
        filterCutoff: 3950,
        filterResonance: 0.76,
        filterEnvAmount: 0.28,
        attack: 1.45,
        decay: 3.0,
        sustain: 0.84,
        release: 6.8,
        lfoRate: 0.12,
        lfoDepth: 0.20,
        driftAmount: 0.28,
        voiceSpread: 0.98
      }
    }
  },
  {
    id: 'chords-asura-monolith',
    name: 'Power Monolith',
    role: 'chords',
    category: 'Drone & Mighty',
    description: 'Dronig & mächtig: Analoges Quint-Fundament (Root) gepaart mit breitem String-Ensemble.',
    volume: 0.62,
    settings: {
      timbre: 'root',
      chordPattern: 'pad',
      chordPace: '4-bars',
      chordTexture: 'sub5th',
      secondaryEnabled: true,
      secondaryTimbre: 'solina',
      secondaryVolume: 0.66,
      secondaryPattern: 'wave',
      density: 0.86,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'sine',
        detuneSpread: 11,
        subLevel: 0.38,
        filterCutoff: 1380,
        filterResonance: 0.92,
        filterEnvAmount: 0.22,
        attack: 2.2,
        decay: 3.2,
        sustain: 0.92,
        release: 6.0,
        lfoRate: 0.09,
        lfoDepth: 0.15,
        driftAmount: 0.18,
        voiceSpread: 0.82
      }
    }
  },
  {
    id: 'chords-cbl-hydroponic',
    name: 'Hydroponic Dual Pad',
    role: 'chords',
    category: 'Analog & Space',
    description: 'Psybient Dual-Fläche: Warmes Analog-Wash (A) + 70s String-Ensemble (B).',
    volume: 0.58,
    settings: {
      timbre: 'wash',
      chordPattern: 'pulse',
      chordPace: '4-bars',
      chordTexture: 'shimmer',
      secondaryEnabled: true,
      secondaryTimbre: 'solina',
      secondaryVolume: 0.58,
      secondaryPattern: 'broken',
      density: 0.84,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sawtooth',
        osc2Wave: 'triangle',
        osc3Wave: 'sawtooth',
        detuneSpread: 6,
        subLevel: 0.14,
        filterCutoff: 2150,
        filterResonance: 0.84,
        filterEnvAmount: 0.26,
        attack: 1.65,
        decay: 2.8,
        sustain: 0.86,
        release: 5.6,
        lfoRate: 0.14,
        lfoDepth: 0.18,
        driftAmount: 0.22,
        voiceSpread: 0.92
      }
    }
  },
  {
    id: 'chords-kupla-cozy',
    name: 'Cozy Felt 7th Keys',
    role: 'chords',
    category: 'Lo-Fi Chill',
    description: 'Intime Chillhop-Septakkorde auf warmem Filz-E-Piano (A) über einem sanften Celeste/Air-Pad (B).',
    volume: 0.64,
    settings: {
      timbre: 'keys',
      chordPattern: 'wave',
      chordPace: '2-bars',
      chordTexture: 'shimmer',
      secondaryEnabled: true,
      secondaryTimbre: 'celeste',
      secondaryVolume: 0.52,
      secondaryPattern: 'broken',
      density: 0.84,
      audioPatch: {
        voiceEngine: 'feltKeys',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'sine',
        detuneSpread: 6,
        subLevel: 0.12,
        filterCutoff: 2250,
        filterResonance: 0.76,
        filterEnvAmount: 0.36,
        attack: 0.012,
        decay: 1.95,
        sustain: 0.42,
        release: 2.8,
        lfoRate: 0.24,
        lfoDepth: 0.11,
        driftAmount: 0.16,
        voiceSpread: 0.78
      }
    }
  },
  {
    id: 'chords-dusty-rhodes',
    name: 'Dusty Electric Piano',
    role: 'chords',
    category: 'Lo-Fi Chill',
    description: 'Warme E-Piano-Tines mit dezentem Tremolo-Flutter (A) und weichem Analog-Pad-Bett (B).',
    volume: 0.64,
    settings: {
      timbre: 'keys',
      chordPattern: 'broken',
      chordPace: '2-bars',
      chordTexture: 'octave',
      secondaryEnabled: true,
      secondaryTimbre: 'warm',
      secondaryVolume: 0.48,
      secondaryPattern: 'pad',
      density: 0.85,
      audioPatch: {
        voiceEngine: 'fmTine',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'triangle',
        detuneSpread: 7.5,
        subLevel: 0.14,
        filterCutoff: 1980,
        filterResonance: 0.82,
        filterEnvAmount: 0.38,
        attack: 0.010,
        decay: 1.75,
        sustain: 0.38,
        release: 2.5,
        lfoRate: 0.32,
        lfoDepth: 0.14,
        driftAmount: 0.20,
        voiceSpread: 0.76
      }
    }
  },
  {
    id: 'chords-celeste-hall',
    name: 'Felted Celeste',
    role: 'chords',
    category: 'Neo-Classical',
    description: 'Gefilztes Klavier trifft Celesta-Glocken (A) mit schwebendem Shimmer-Halo (B).',
    volume: 0.60,
    settings: {
      timbre: 'celeste',
      chordPattern: 'wave',
      chordPace: '4-bars',
      chordTexture: 'shimmer',
      secondaryEnabled: true,
      secondaryTimbre: 'shimmer',
      secondaryVolume: 0.50,
      secondaryPattern: 'pad',
      density: 0.80,
      audioPatch: {
        voiceEngine: 'feltKeys',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'triangle',
        detuneSpread: 6.5,
        subLevel: 0.08,
        filterCutoff: 2680,
        filterResonance: 0.74,
        filterEnvAmount: 0.34,
        attack: 0.015,
        decay: 2.4,
        sustain: 0.44,
        release: 4.6,
        lfoRate: 0.10,
        lfoDepth: 0.10,
        driftAmount: 0.16,
        voiceSpread: 0.84
      }
    }
  },
  {
    id: 'chords-ambient-wash',
    name: 'Ambient Wash Cloud',
    role: 'chords',
    category: 'Cinematic & Space',
    description: 'Endlos schwebendes Pad (A) mit langsamer Streicher-Gegenbewegung (B) im Kathedralen-Hall.',
    volume: 0.54,
    settings: {
      timbre: 'wash',
      chordPattern: 'pad',
      chordPace: '4-bars',
      chordTexture: 'shimmer',
      secondaryEnabled: true,
      secondaryTimbre: 'strings',
      secondaryVolume: 0.54,
      secondaryPattern: 'wave',
      density: 0.78,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        detuneSpread: 7,
        subLevel: 0.12,
        filterCutoff: 1850,
        filterResonance: 0.78,
        filterEnvAmount: 0.22,
        attack: 2.2,
        decay: 3.0,
        sustain: 0.86,
        release: 6.4,
        lfoRate: 0.08,
        lfoDepth: 0.18,
        driftAmount: 0.24,
        voiceSpread: 0.94
      }
    }
  },
  {
    id: 'chords-dub-stabs',
    name: 'Deep Dub Stabs',
    role: 'chords',
    category: 'Deep Techno',
    description: 'Gefilterte Moll-Akkord-Stabs (A) mit schwebender Air-Hintergrundfläche (B) im Bandecho.',
    volume: 0.62,
    settings: {
      timbre: 'dub',
      chordPattern: 'syncopated',
      chordPace: '4-bars',
      chordTexture: 'off',
      secondaryEnabled: true,
      secondaryTimbre: 'air',
      secondaryVolume: 0.46,
      secondaryPattern: 'pad',
      density: 0.82,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        detuneSpread: 10,
        subLevel: 0.15,
        filterCutoff: 880,
        filterResonance: 1.55,
        filterEnvAmount: 0.76,
        attack: 0.008,
        decay: 0.44,
        sustain: 0.16,
        release: 3.2,
        lfoRate: 0.14,
        lfoDepth: 0.08,
        driftAmount: 0.12,
        voiceSpread: 0.80
      }
    }
  },
  {
    id: 'chords-shimmer-cathedral',
    name: 'Shimmer Cathedral',
    role: 'chords',
    category: 'Ambient & Space',
    description: 'Kristalline Oktav-Begleitstimmen (+12st) mit Glas-Arpeggien und schimmerndem Mikro-Delay.',
    volume: 0.56,
    settings: {
      timbre: 'shimmer',
      chordPattern: 'wave',
      chordPace: '4-bars',
      chordTexture: 'shimmer',
      secondaryEnabled: true,
      secondaryTimbre: 'glass',
      secondaryVolume: 0.54,
      secondaryPattern: 'broken',
      density: 0.80,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sine',
        osc2Wave: 'sawtooth',
        osc3Wave: 'sawtooth',
        detuneSpread: 10,
        subLevel: 0.06,
        filterCutoff: 4300,
        filterResonance: 0.80,
        filterEnvAmount: 0.30,
        attack: 1.15,
        decay: 2.8,
        sustain: 0.84,
        release: 7.2,
        lfoRate: 0.15,
        lfoDepth: 0.22,
        driftAmount: 0.30,
        voiceSpread: 0.98
      }
    }
  },
  {
    id: 'chords-nils-felt',
    name: 'Nordic Felt Hall',
    role: 'chords',
    category: 'Neo-Classical',
    description: 'Intimer Filz-Klavier-Anschlag (A) gepaart mit warmem Streicher-Atem (B) im weiten Raum.',
    volume: 0.58,
    settings: {
      timbre: 'keys',
      chordPattern: 'broken',
      chordPace: '4-bars',
      chordTexture: 'sub5th',
      secondaryEnabled: true,
      secondaryTimbre: 'strings',
      secondaryVolume: 0.48,
      secondaryPattern: 'wave',
      density: 0.76,
      audioPatch: {
        voiceEngine: 'feltKeys',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'sine',
        detuneSpread: 4.5,
        subLevel: 0.14,
        filterCutoff: 1620,
        filterResonance: 0.72,
        filterEnvAmount: 0.28,
        attack: 0.016,
        decay: 2.2,
        sustain: 0.36,
        release: 3.8,
        lfoRate: 0.09,
        lfoDepth: 0.07,
        driftAmount: 0.15,
        voiceSpread: 0.72
      }
    }
  },
  {
    id: 'chords-church-organ',
    name: 'Warm Pipe Organ',
    role: 'chords',
    category: 'Cinematic & Space',
    description: 'Sanfte Kirchenorgel-Flöten (A) mit sakralem Air-Chor (B) und tragendem Fundament.',
    volume: 0.52,
    settings: {
      timbre: 'organ',
      chordPattern: 'pad',
      chordPace: '4-bars',
      chordTexture: 'octave',
      secondaryEnabled: true,
      secondaryTimbre: 'air',
      secondaryVolume: 0.52,
      secondaryPattern: 'wave',
      density: 0.75,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'triangle',
        detuneSpread: 6,
        subLevel: 0.24,
        filterCutoff: 1680,
        filterResonance: 0.78,
        filterEnvAmount: 0.12,
        attack: 0.18,
        decay: 0.6,
        sustain: 0.90,
        release: 3.2,
        lfoRate: 0.14,
        lfoDepth: 0.10,
        driftAmount: 0.14,
        voiceSpread: 0.68
      }
    }
  },

  // =========================================================================
  // MELODY PRESETS (role: 'melody')
  // =========================================================================
  {
    id: 'melody-celesta-bells',
    name: 'Celesta Bells',
    role: 'melody',
    category: 'Ambient & Space',
    description: 'Luminöse Kristallglocken mit weitem Stereofeld und samtigem Obertonglanz.',
    volume: 0.42,
    settings: {
      timbre: 'celeste',
      density: 0.38,
      audioPatch: {
        voiceEngine: 'fmTine',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'triangle',
        detuneSpread: 7,
        subLevel: 0.06,
        filterCutoff: 2950,
        filterResonance: 0.76,
        filterEnvAmount: 0.38,
        attack: 0.012,
        decay: 2.3,
        sustain: 0.36,
        release: 4.4,
        lfoRate: 0.12,
        lfoDepth: 0.10,
        driftAmount: 0.16,
        voiceSpread: 0.76
      }
    }
  },
  {
    id: 'melody-glass-kalimba',
    name: 'Glass Kalimba',
    role: 'melody',
    category: 'Acoustic & Organic',
    description: 'Kristalline gezupfte Tines mit gläsernem Transienten-Attack und Luftigkeit.',
    volume: 0.40,
    settings: {
      timbre: 'glass',
      density: 0.42,
      audioPatch: {
        voiceEngine: 'fmTine',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sine',
        detuneSpread: 9,
        subLevel: 0.05,
        filterCutoff: 3600,
        filterResonance: 0.84,
        filterEnvAmount: 0.44,
        attack: 0.008,
        decay: 1.5,
        sustain: 0.24,
        release: 3.6,
        lfoRate: 0.14,
        lfoDepth: 0.09,
        driftAmount: 0.14,
        voiceSpread: 0.72
      }
    }
  },
  {
    id: 'melody-tape-flute',
    name: 'Analog Tape Flute',
    role: 'melody',
    category: 'Vintage Soul',
    description: 'Analoge Bandflöte mit feinem Tonhöhen-Drift und nostalgischer Melancholie.',
    volume: 0.38,
    settings: {
      timbre: 'air',
      density: 0.32,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'sawtooth',
        detuneSpread: 11,
        subLevel: 0.08,
        filterCutoff: 2250,
        filterResonance: 0.88,
        filterEnvAmount: 0.22,
        attack: 0.16,
        decay: 1.8,
        sustain: 0.78,
        release: 3.2,
        lfoRate: 0.38,
        lfoDepth: 0.16,
        driftAmount: 0.28,
        voiceSpread: 0.62
      }
    }
  },
  {
    id: 'melody-pure-sine',
    name: 'Pure Sine Whistle',
    role: 'melody',
    category: 'Lo-Fi Chill',
    description: 'Geschmeidiger Sinus-Lead mit sanftem Portamento-Feeling für soulige Soli.',
    volume: 0.36,
    settings: {
      timbre: 'bell',
      density: 0.35,
      audioPatch: {
        voiceEngine: 'fmTine',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sine',
        detuneSpread: 5,
        subLevel: 0.12,
        filterCutoff: 2600,
        filterResonance: 0.78,
        filterEnvAmount: 0.26,
        attack: 0.028,
        decay: 1.9,
        sustain: 0.55,
        release: 3.0,
        lfoRate: 0.28,
        lfoDepth: 0.12,
        driftAmount: 0.18,
        voiceSpread: 0.58
      }
    }
  },
  {
    id: 'melody-apollo-chime',
    name: 'Deep Space Chime',
    role: 'melody',
    category: 'Cinematic & Space',
    description: 'Ätherischer Space Ambient: schwebende Glockensplitter im unendlichen Nachhall.',
    volume: 0.34,
    settings: {
      timbre: 'shimmer',
      density: 0.28,
      audioPatch: {
        voiceEngine: 'fmTine',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sawtooth',
        detuneSpread: 10,
        subLevel: 0.04,
        filterCutoff: 4200,
        filterResonance: 0.76,
        filterEnvAmount: 0.36,
        attack: 0.022,
        decay: 2.8,
        sustain: 0.42,
        release: 6.4,
        lfoRate: 0.10,
        lfoDepth: 0.16,
        driftAmount: 0.24,
        voiceSpread: 0.90
      }
    }
  },
  {
    id: 'melody-nordic-felt',
    name: 'Nordic Felt Motif',
    role: 'melody',
    category: 'Neo-Classical',
    description: 'Sanfte melodische Klaviernoten mit menschlicher Velocity-Dynamik.',
    volume: 0.38,
    settings: {
      timbre: 'keys',
      density: 0.36,
      audioPatch: {
        voiceEngine: 'feltKeys',
        osc1Wave: 'triangle',
        osc2Wave: 'sine',
        osc3Wave: 'sine',
        detuneSpread: 4.5,
        subLevel: 0.12,
        filterCutoff: 1850,
        filterResonance: 0.72,
        filterEnvAmount: 0.32,
        attack: 0.014,
        decay: 2.0,
        sustain: 0.34,
        release: 3.4,
        lfoRate: 0.12,
        lfoDepth: 0.08,
        driftAmount: 0.14,
        voiceSpread: 0.65
      }
    }
  },
  {
    id: 'melody-analog-pluck',
    name: 'Analog Pluck Arp',
    role: 'melody',
    category: 'Modern IDM',
    description: 'Knackiger 24dB Filter-Pluck mit schnellem Zupf-Envelope für treibende Motive.',
    volume: 0.44,
    settings: {
      timbre: 'warm',
      density: 0.48,
      audioPatch: {
        voiceEngine: 'pluckedMallet',
        osc1Wave: 'sawtooth',
        osc2Wave: 'triangle',
        osc3Wave: 'sawtooth',
        detuneSpread: 10,
        subLevel: 0.14,
        filterCutoff: 1450,
        filterResonance: 1.35,
        filterEnvAmount: 0.62,
        attack: 0.008,
        decay: 0.58,
        sustain: 0.22,
        release: 1.6,
        lfoRate: 0.18,
        lfoDepth: 0.12,
        driftAmount: 0.16,
        voiceSpread: 0.74
      }
    }
  },

  // =========================================================================
  // DRONE PRESETS (role: 'drone')
  // =========================================================================
  {
    id: 'drone-deep-earth-root',
    name: 'Deep Earth Root',
    role: 'drone',
    category: 'Grounding & Sub',
    description: 'Fester Grundton-Anker mit reiner Quinte: verleiht dem gesamten Mix erhabene Stabilität.',
    volume: 0.54,
    settings: {
      timbre: 'root',
      ambientAlgorithm: 'harmonicDrone',
      density: 0.95,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sawtooth',
        osc2Wave: 'triangle',
        osc3Wave: 'sine',
        subLevel: 0.36,
        filterCutoff: 960,
        filterResonance: 0.78,
        filterEnvAmount: 0.14,
        attack: 2.5,
        decay: 3.0,
        sustain: 0.92,
        release: 5.8,
        detuneSpread: 7,
        lfoRate: 0.07,
        lfoDepth: 0.12,
        driftAmount: 0.14,
        voiceSpread: 0.58
      }
    }
  },
  {
    id: 'drone-asura-fifth',
    name: 'Cathedral Fifth Drone',
    role: 'drone',
    category: 'Drone & Mighty',
    description: 'Dronig & mächtig: Analoger Sub-Kathedralen-Monolith mit reiner Quinte (+702 ct) und tiefer Wärme.',
    volume: 0.58,
    settings: {
      timbre: 'root',
      ambientAlgorithm: 'harmonicDrone',
      density: 0.96,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        subLevel: 0.42,
        filterCutoff: 1220,
        filterResonance: 0.92,
        filterEnvAmount: 0.20,
        attack: 2.8,
        decay: 3.4,
        sustain: 0.94,
        release: 6.5,
        detuneSpread: 11,
        lfoRate: 0.08,
        lfoDepth: 0.16,
        driftAmount: 0.18,
        voiceSpread: 0.76
      }
    }
  },
  {
    id: 'drone-s1gns-aether',
    name: 'Ethereal Overtone Veil',
    role: 'drone',
    category: 'Ambient & Ethereal',
    description: 'Sehr fein & ätherisch: Schwereloser Oberton-Schleier für unendliche Space-Ambient-Räume.',
    volume: 0.48,
    settings: {
      timbre: 'shimmer',
      ambientAlgorithm: 'granularDrift',
      density: 0.88,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sawtooth',
        subLevel: 0.08,
        filterCutoff: 3650,
        filterResonance: 0.75,
        filterEnvAmount: 0.24,
        attack: 2.2,
        decay: 3.0,
        sustain: 0.86,
        release: 7.0,
        detuneSpread: 7,
        lfoRate: 0.11,
        lfoDepth: 0.18,
        driftAmount: 0.26,
        voiceSpread: 0.95
      }
    }
  },
  {
    id: 'drone-granular-cloud',
    name: 'Granular Drift Cloud',
    role: 'drone',
    category: 'Cinematic & Space',
    description: 'Sanft wogender Granular-Nebel mit subtilen Obertönen und organischem Fluss.',
    volume: 0.48,
    settings: {
      timbre: 'air',
      ambientAlgorithm: 'granularDrift',
      density: 0.90,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sine',
        subLevel: 0.10,
        filterCutoff: 2850,
        filterResonance: 0.74,
        filterEnvAmount: 0.18,
        attack: 2.0,
        decay: 2.8,
        sustain: 0.84,
        release: 6.2,
        detuneSpread: 9,
        lfoRate: 0.09,
        lfoDepth: 0.15,
        driftAmount: 0.22,
        voiceSpread: 0.90
      }
    }
  },
  {
    id: 'drone-cathedral-cello',
    name: 'Cathedral Bowed Cello',
    role: 'drone',
    category: 'Neo-Classical',
    description: 'Bogenstrich eines tiefen Streicher-Ensembles im sakralen Kathedralen-Raum.',
    volume: 0.50,
    settings: {
      timbre: 'strings',
      ambientAlgorithm: 'harmonicDrone',
      density: 0.88,
      audioPatch: {
        voiceEngine: 'bowedFormant',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        subLevel: 0.22,
        filterCutoff: 2150,
        filterResonance: 0.84,
        filterEnvAmount: 0.26,
        attack: 2.4,
        decay: 3.2,
        sustain: 0.90,
        release: 6.4,
        detuneSpread: 8,
        lfoRate: 0.15,
        lfoDepth: 0.16,
        driftAmount: 0.24,
        voiceSpread: 0.92
      }
    }
  },
  {
    id: 'drone-analog-swarm',
    name: 'Analog Swarm Pad',
    role: 'drone',
    category: 'Analog & Space',
    description: 'Dreifach verstimmte Analog-Sägezahn-Schwebung mit sanfter Phasen-Verschiebung.',
    volume: 0.48,
    settings: {
      timbre: 'solina',
      ambientAlgorithm: 'harmonicDrone',
      density: 0.90,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sawtooth',
        osc2Wave: 'sawtooth',
        osc3Wave: 'sawtooth',
        subLevel: 0.18,
        filterCutoff: 1950,
        filterResonance: 0.82,
        filterEnvAmount: 0.22,
        attack: 2.1,
        decay: 2.8,
        sustain: 0.88,
        release: 5.8,
        detuneSpread: 7,
        lfoRate: 0.19,
        lfoDepth: 0.20,
        driftAmount: 0.28,
        voiceSpread: 0.96
      }
    }
  },
  {
    id: 'drone-singing-bowl',
    name: 'Tibetan Singing Bowl',
    role: 'drone',
    category: 'Acoustic & Organic',
    description: 'Metallisch warmer Klangschalen-Grundton für tiefe Entspannung und Meditation.',
    volume: 0.44,
    settings: {
      timbre: 'glass',
      ambientAlgorithm: 'granularDrift',
      density: 0.82,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sine',
        osc2Wave: 'triangle',
        osc3Wave: 'sine',
        subLevel: 0.16,
        filterCutoff: 2650,
        filterResonance: 0.90,
        filterEnvAmount: 0.30,
        attack: 0.85,
        decay: 2.6,
        sustain: 0.72,
        release: 6.5,
        detuneSpread: 8,
        lfoRate: 0.12,
        lfoDepth: 0.14,
        driftAmount: 0.18,
        voiceSpread: 0.82
      }
    }
  },
  {
    id: 'drone-abyssal-sub',
    name: 'Abyssal Deep Sub',
    role: 'drone',
    category: 'Grounding & Sub',
    description: 'Subharmonischer Abgrund-Ton: phrygische Schwere und erhabene analoge Tiefe.',
    volume: 0.54,
    settings: {
      timbre: 'warm',
      ambientAlgorithm: 'harmonicDrone',
      density: 0.92,
      audioPatch: {
        voiceEngine: 'analogEnsemble',
        osc1Wave: 'sine',
        osc2Wave: 'sawtooth',
        osc3Wave: 'triangle',
        subLevel: 0.45,
        filterCutoff: 540,
        filterResonance: 0.86,
        filterEnvAmount: 0.12,
        attack: 3.0,
        decay: 3.5,
        sustain: 0.95,
        release: 6.8,
        detuneSpread: 9,
        lfoRate: 0.06,
        lfoDepth: 0.12,
        driftAmount: 0.16,
        voiceSpread: 0.60
      }
    }
  }
];

/**
 * Filter presets for a specific channel strip.
 */
export function getInstrumentPresets(role: LayerRole, drumVoice?: DrumVoice): InstrumentPreset[] {
  if (role === 'drum') {
    return INSTRUMENT_PRESETS.filter(p => p.role === 'drum' && p.drumVoice === drumVoice);
  }
  return INSTRUMENT_PRESETS.filter(p => p.role === role);
}

/**
 * Lookup a preset by its unique ID.
 */
export function getInstrumentPresetById(id: string): InstrumentPreset | undefined {
  return INSTRUMENT_PRESETS.find(p => p.id === id);
}

/**
 * Detect which preset currently matches the layer settings most closely.
 */
export function detectActiveInstrumentPreset(layer: JamLayer): InstrumentPreset | undefined {
  const presets = getInstrumentPresets(layer.role, layer.drumVoice);
  if (presets.length === 0) return undefined;

  if (layer.settings.instrumentPresetId) {
    const byId = presets.find(p => p.id === layer.settings.instrumentPresetId);
    if (byId) return byId;
  }

  if (layer.role === 'drum') {
    const exactDrum = presets.find(p => {
      const pPitch = p.settings.drumPatch?.pitch;
      const lPitch = layer.settings.drumPatch?.pitch;
      const pDecay = p.settings.drumPatch?.decay;
      const lDecay = layer.settings.drumPatch?.decay;
      return pPitch !== undefined && lPitch !== undefined && pPitch === lPitch &&
             pDecay !== undefined && lDecay !== undefined && Math.abs(pDecay - lDecay) < 0.005;
    });
    if (exactDrum) return exactDrum;

    return presets.find(p => {
      const pPitch = p.settings.drumPatch?.pitch;
      const lPitch = layer.settings.drumPatch?.pitch;
      return pPitch !== undefined && lPitch !== undefined && Math.abs(pPitch - lPitch) <= 2;
    }) || presets[0];
  }

  if (layer.settings.audioPatch?.filterCutoff !== undefined) {
    const exactPatch = presets.find(
      p => p.settings.timbre === layer.settings.timbre &&
           p.settings.audioPatch?.filterCutoff === layer.settings.audioPatch?.filterCutoff &&
           (!layer.settings.secondaryTimbre || p.settings.secondaryTimbre === layer.settings.secondaryTimbre)
    );
    if (exactPatch) return exactPatch;

    const cutoffPatch = presets.find(
      p => p.settings.timbre === layer.settings.timbre &&
           p.settings.audioPatch?.filterCutoff === layer.settings.audioPatch?.filterCutoff
    );
    if (cutoffPatch) return cutoffPatch;
  }

  if (layer.role === 'chords') {
    const exactDual = presets.find(
      p => p.settings.timbre === layer.settings.timbre &&
           p.settings.secondaryTimbre === layer.settings.secondaryTimbre &&
           p.settings.chordPattern === layer.settings.chordPattern
    );
    if (exactDual) return exactDual;
    const matchDual = presets.find(
      p => p.settings.timbre === layer.settings.timbre &&
           p.settings.secondaryTimbre === layer.settings.secondaryTimbre
    );
    if (matchDual) return matchDual;
  }

  return presets.find(p => p.settings.timbre === layer.settings.timbre) || presets[0];
}

/**
 * Apply a preset to a layer within a session, returning an updated session immutably.
 */
export function applyInstrumentPreset(
  session: JamSession,
  layerId: string,
  presetId: string,
  preserveVolume = true
): JamSession {
  const preset = getInstrumentPresetById(presetId);
  if (!preset) return session;

  const layers = session.layers.map(layer => {
    if (layer.id !== layerId) return layer;

    const mergedSettings: LayerSettings = {
      ...layer.settings,
      ...preset.settings,
      instrumentPresetId: preset.id,
      audioPatch: preset.settings.audioPatch
        ? { ...preset.settings.audioPatch }
        : layer.settings.audioPatch,
      drumPatch: preset.settings.drumPatch
        ? { ...preset.settings.drumPatch }
        : layer.settings.drumPatch
    };

    return {
      ...layer,
      volume: preserveVolume ? layer.volume : (preset.volume !== undefined ? preset.volume : layer.volume),
      settings: mergedSettings
    };
  });

  return {
    ...session,
    layers
  };
}

/**
 * Fast cycle to next/previous preset for a channel strip.
 */
export function cycleInstrumentPreset(
  session: JamSession,
  layerId: string,
  direction: 1 | -1
): { session: JamSession; preset: InstrumentPreset } | null {
  const layer = session.layers.find(l => l.id === layerId);
  if (!layer) return null;

  const presets = getInstrumentPresets(layer.role, layer.drumVoice);
  if (presets.length === 0) return null;

  const active = detectActiveInstrumentPreset(layer);
  let currentIndex = active ? presets.findIndex(p => p.id === active.id) : 0;
  if (currentIndex === -1) currentIndex = 0;

  const nextIndex = (currentIndex + direction + presets.length) % presets.length;
  const targetPreset = presets[nextIndex];

  return {
    session: applyInstrumentPreset(session, layerId, targetPreset.id),
    preset: targetPreset
  };
}

/**
 * Pick a random preset for a specific channel strip.
 */
export function randomizeInstrumentPreset(
  session: JamSession,
  layerId: string
): { session: JamSession; preset: InstrumentPreset } | null {
  const layer = session.layers.find(l => l.id === layerId);
  if (!layer) return null;

  const presets = getInstrumentPresets(layer.role, layer.drumVoice);
  if (presets.length === 0) return null;

  const randomIndex = Math.floor(Math.random() * presets.length);
  const targetPreset = presets[randomIndex];

  return {
    session: applyInstrumentPreset(session, layerId, targetPreset.id),
    preset: targetPreset
  };
}
