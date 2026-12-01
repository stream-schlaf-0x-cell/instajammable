import { useEffect, useRef, useState } from 'react';
import { Sparkles, Dice5, Dices, Volume2, LockKeyhole, Snowflake, SkipForward, SlidersHorizontal } from 'lucide-react';
import { JamEngine, SCENES } from '../../engine/jam/JamEngine';
import { getInstrumentPresets, detectActiveInstrumentPreset } from '../../engine/jam/instrumentPresets';
import {
  getSceneDisplay,
  MINIMAL_MACROS,
  getInstrumentPresetDisplay,
  getTimbreDisplayName,
  getDrumModelDisplayName,
} from '../../engine/jam/minimalCatalog';
import { SoundscapeDeck, SequencerDeck, RhythmPoolDeck } from '../jam/ArrangementHub';
import { EqualizerDeck } from '../jam/EqualizerDeck';
import { EffectChainDeck } from '../jam/EffectChainDeck';
import { ChaosModulatorDeck } from '../jam/ChaosModulatorDeck';
import { AtmosphereFlow } from '../jam/AtmosphereFlow';
import { CustomMacroDeck } from '../jam/CustomMacroDeck';
import { noteName } from '../jam/PianoRoll';
import type {
  BassStyle,
  ChordLoopMode,
  ChordPace,
  ChordPattern,
  DroneStyle,
  JamLayer,
  JamPosition,
  JamSession,
  LayerSettings,
  MacroName,
  MelodyStyle,
  MidiFeelMode,
  RhythmAlgorithm,
  VoicingFamily,
} from '../../types/jam';
import type { MusicalScale } from '../../types';
import type { UiEdition } from '../../types/ui';

const engine = JamEngine.getInstance();
const pitch = (n: number) => noteName(n).replace(/-?\d+$/, '');

export function isMidiOnlyMode(session: JamSession): boolean {
  return session.outputMode === 'midi';
}

export function getMacroLabelInfo(
  id: MacroName,
  midiMode: boolean,
  min: boolean,
): { name: string; text: string } {
  if (midiMode) {
    if (id === 'warmth') {
      return min
        ? { name: 'Dynamics', text: 'MIDI velocity curve & accent expression' }
        : { name: 'MIDI Dynamik', text: 'Velocity-Ausdruck & Akzentstärke für Ableton' };
    }
    if (id === 'space') {
      return min
        ? { name: 'Note Gate', text: 'MIDI note sustain & gate duration in DAW' }
        : { name: 'Note Gate', text: 'Notenlänge & Gate-Sustain in Ableton' };
    }
  }
  return min ? MINIMAL_MACROS[id] : CLASSIC_MACROS[id];
}

export interface RhythmControlSpec {
  field: keyof LayerSettings;
  value: string;
  options: Array<{ value: string; label: string }>;
}

export const VOICING_FAMILY_OPTIONS: Array<{ value: VoicingFamily; label: string }> = [
  { value: 'triad', label: 'Triad' },
  { value: 'sus', label: 'Sus2/Sus4' },
  { value: 'open9', label: 'Open 9th' },
  { value: 'lofiOpen', label: 'Lo-Fi Open' },
  { value: 'quartal', label: 'Quartal' },
  { value: 'power', label: 'Power 5th' },
  { value: 'jazz', label: 'Jazz 7/9' },
];

export const MIDI_FEEL_OPTIONS: Array<{ value: MidiFeelMode; label: string }> = [
  { value: 'human', label: 'Human' },
  { value: 'tight', label: 'Tight Gate' },
  { value: 'laidBack', label: 'Laid-Back' },
  { value: 'legato', label: 'Legato Overlap' },
];

export function getBassStyleOptions(min = false): Array<{ value: BassStyle; label: string }> {
  return [
    { value: 'pedal', label: 'Pedal Sub (Legato)' },
    { value: 'infiniteDrone', label: min ? 'Infinite Drone' : 'Infinite Drone (Endlos)' },
    { value: 'breathingSub', label: 'Breathing Sub (Legato)' },
    { value: 'warmGlide', label: 'Warm Glide (Legato)' },
    { value: 'lofiPocket', label: min ? 'Lo-Fi Pocket' : 'Lo-Fi Pocket (Frei)' },
    { value: 'psybientRolling', label: min ? 'Psybient 16th Roll' : 'Psybient 16tel Roll' },
    { value: 'analogSeq8', label: min ? 'Analog Seq 1/8' : 'Analog-Sequenz 1/8' },
    { value: 'dubSubDrop', label: min ? 'Dub Sub Drop' : 'Dub Sub-Drop' },
    { value: 'brokenSub', label: min ? 'Broken Sub' : 'Broken Sub (Synkopiert)' },
    { value: 'fifthPendulum', label: min ? '5th Pendulum' : 'Quinten-Pendel' },
    { value: 'octaveGlide', label: min ? 'Octave Glide' : 'Oktav-Wechsel' },
    { value: 'dubOffbeat', label: 'Dub Offbeat' },
    { value: 'jazzWalk', label: 'Jazz Walk' },
    { value: 'syncopatedGroove', label: min ? 'Syncopated' : 'Synkopiert' },
    { value: 'minimalArp', label: 'Minimal Arp' },
    { value: 'pulse8', label: '1/8 Pulse' },
    { value: 'psyRoll', label: '1/16 Roll' },
    { value: 'berlinSequence', label: min ? 'Analog 16th Seq' : 'Berlin Sequence' },
    { value: 'tresilloSub', label: 'Tresillo Sub (3+3+2)' },
    { value: 'acidLine', label: 'Acid 16th Line' },
    { value: 'ukGarageSub', label: 'UK 2-Step Sub' },
    { value: 'poly5Bass', label: min ? 'Poly-5 Bass' : 'Polymetrisch 5er' },
  ];
}

export function getChordPatternOptions(min = false): Array<{ value: ChordPattern; label: string }> {
  return [
    { value: 'pad', label: 'Pad Sustain (Legato)' },
    { value: 'eternalDrone', label: min ? 'Eternal Drone (Unbroken)' : 'Eternal Drone (Endlos)' },
    { value: 'fifthDronePad', label: min ? 'Fifth Drone Pad' : 'Quinten-Drone-Pad' },
    { value: 'wave', label: min ? 'Breathing Wave' : 'Atmende Welle' },
    { value: 'cathedralChoir', label: min ? 'Cathedral Choir' : 'Kathedral-Chor' },
    { value: 'feltVoicing', label: min ? 'Felt Voicing' : 'Filz-Voicing (Sanft)' },
    { value: 'lofiSpread', label: min ? 'Lo-Fi Open Spread' : 'Lo-Fi Weit (Offen)' },
    { value: 'analogHorizon', label: min ? 'Analog Horizon' : 'Analog-Horizont' },
    { value: 'sequencerRipple', label: min ? 'Sequencer Ripple' : 'Sequencer-Welle' },
    { value: 'broken', label: 'Broken Arp' },
    { value: 'risingArp', label: min ? 'Rising Arp' : 'Aufwärts-Arp' },
    { value: 'fallingArp', label: min ? 'Falling Arp' : 'Abwärts-Arp' },
    { value: 'pendulumArp', label: min ? 'Pendulum Arp' : 'Pendel-Arp' },
    { value: 'pulse', label: 'Gate Pulse' },
    { value: 'syncopated', label: min ? 'Syncopated' : 'Synkopiert' },
    { value: 'offbeatEcho', label: 'Offbeat Echo' },
    { value: 'dubStabDelay', label: min ? 'Dub Stab & Echo' : 'Dub Stab + Echo' },
    { value: 'euclidean', label: min ? 'Euclidean' : 'Euklidisch' },
    { value: 'tripletFlow', label: min ? 'Triplet Flow' : 'Triolen-Fluss' },
    { value: 'cluster', label: 'Cluster Swell' },
  ];
}

export function getMelodyStyleOptions(min = false): Array<{ value: MelodyStyle; label: string }> {
  return [
    { value: 'motif', label: min ? 'Motif' : 'Motiv (Konstant)' },
    { value: 'endlessStream', label: min ? 'Endless Stream' : 'Endlos-Melodie' },
    { value: 'cinematicArc', label: min ? 'Cinematic Arc' : 'Langer Gesangsbogen' },
    { value: 'pentatonicFlow', label: 'Pentatonic Flow' },
    { value: 'arpCascade', label: min ? 'Arp Cascade' : 'Arpeggio-Kaskade' },
    { value: 'callResponse', label: min ? 'Call & Response' : 'Frage & Antwort' },
    { value: 'berlinLead', label: 'Berlin Lead' },
    { value: 'ostinato', label: 'Ostinato' },
    { value: 'bellDrops', label: 'Bell Drops' },
    { value: 'neoclassical', label: 'Neoclassical' },
    { value: 'lofiHook', label: 'Lo-Fi Hook' },
    { value: 'feltPhrase', label: min ? 'Felt Phrase' : 'Filz-Phrase' },
    { value: 'warmPluckHook', label: min ? 'Warm Pluck Hook' : 'Warmer Pluck-Hook' },
    { value: 'analogSeq16', label: min ? 'Analog Seq 1/16' : 'Analog-Seq 1/16' },
    { value: 'filterWaveSeq', label: min ? 'Filter Wave Seq' : 'Filter-Wellen-Seq' },
    { value: 'dubDelayArp', label: min ? 'Dub Delay Arp' : 'Dub-Delay-Arp' },
    { value: 'glassHarmonics', label: min ? 'Glass Harmonics' : 'Glas-Obertöne' },
    { value: 'counterMelody', label: min ? 'Counter Melody' : 'Gegenmelodie' },
    { value: 'poly7Stream', label: min ? 'Poly-7 Stream' : 'Poly-7-Fluss' },
    { value: 'off', label: min ? 'Off' : 'Aus' },
  ];
}

export function getDroneStyleOptions(min = false): Array<{ value: DroneStyle; label: string }> {
  return [
    { value: 'rootFifth', label: min ? 'Root + 5th' : 'Grundton + Quinte' },
    { value: 'rootOctave', label: min ? 'Root + Oct' : 'Grundton + Oktave' },
    { value: 'pedalTonic', label: 'Pedal Tonic' },
    { value: 'shiftingFifth', label: 'Shifting 5th' },
    { value: 'cluster', label: 'Open Cluster' },
    { value: 'infiniteRibbon', label: min ? 'Infinite Ribbon' : 'Endlos-Band' },
    { value: 'angelicTriad', label: min ? 'Angelic Triad' : 'Sphären-Dreiklang' },
    { value: 'subCatharsis', label: 'Sub Catharsis (9th)' },
    { value: 'quartalStack', label: min ? 'Quartal Stack' : 'Quarten-Stapel' },
    { value: 'binauralBreath', label: min ? 'Binaural Breath' : 'Binaurales Atmen' },
    { value: 'evolvingFifths', label: min ? 'Evolving Fifths' : 'Wandelnde Quinten' },
    { value: 'warmSubBed', label: min ? 'Warm Sub Bed' : 'Warmes Sub-Bett' },
    { value: 'crystallineHalo', label: min ? 'Crystalline Halo' : 'Kristalliner Halo' },
    { value: 'darkMonolith', label: min ? 'Dark Monolith' : 'Dunkler Monolith' },
  ];
}

export function getDrumRhythmOptions(min = false): Array<{ value: RhythmAlgorithm; label: string }> {
  return [
    { value: 'composed', label: min ? 'Composed' : 'Komponiert' },
    { value: 'euclidean', label: min ? 'Euclidean' : 'Euklidisch' },
    { value: 'probabilistic', label: min ? 'Probabilistic' : 'Wahrscheinlichkeit' },
    { value: 'polymetric', label: min ? 'Polymetric' : 'Polymetrisch' },
    { value: 'markov', label: 'Markov' },
    { value: 'densityBurst', label: 'Density Burst' },
    { value: 'fourOnFloor', label: '4-on-Floor' },
    { value: 'twoStep', label: 'Two-Step UKG' },
    { value: 'halftime', label: 'Halftime' },
    { value: 'tribalPoly', label: 'Tribal Poly' },
    { value: 'minimalClick', label: 'Minimal Click' },
    { value: 'rolling16', label: 'Rolling 1/16' },
    { value: 'chillhopBoomBap', label: 'Chillhop Boom-Bap' },
    { value: 'softDustBeat', label: min ? 'Soft Dust Beat' : 'Weicher Dust-Beat' },
    { value: 'deepDubPulse', label: min ? 'Deep Dub Pulse' : 'Deep-Dub-Puls' },
    { value: 'brokenDub', label: 'Broken Dub' },
    { value: 'psybientGroove', label: min ? 'Psybient Groove' : 'Psybient-Groove' },
    { value: 'cinematicHeart', label: min ? 'Cinematic Heartbeat' : 'Kino-Herzschlag' },
    { value: 'shakerFlow16', label: min ? 'Shaker Flow 1/16' : 'Shaker-Fluss 1/16' },
    { value: 'organicFoley', label: min ? 'Organic Foley' : 'Organische Foley' },
  ];
}

export function getLayerRhythmOptions(layer: JamLayer, min = false): RhythmControlSpec {
  const s = layer.settings;
  if (layer.role === 'bass') {
    return { field: 'bassStyle', value: s.bassStyle || 'pedal', options: getBassStyleOptions(min) };
  }
  if (layer.role === 'chords') {
    return { field: 'chordPattern', value: s.chordPattern || 'pad', options: getChordPatternOptions(min) };
  }
  if (layer.role === 'melody') {
    return { field: 'melodyStyle', value: s.melodyStyle || 'motif', options: getMelodyStyleOptions(min) };
  }
  if (layer.role === 'drone') {
    return { field: 'droneStyle', value: s.droneStyle || 'rootFifth', options: getDroneStyleOptions(min) };
  }
  return { field: 'rhythmAlgorithm', value: s.rhythmAlgorithm || 'composed', options: getDrumRhythmOptions(min) };
}

export function TrackRhythmControls({
  layer,
  edition,
  compact = false,
}: {
  layer: JamLayer;
  edition: UiEdition;
  compact?: boolean;
}) {
  const min = edition === 'minimal';
  const spec = getLayerRhythmOptions(layer, min);
  return (
    <div
      className={`track-rhythm-bar ${compact ? 'is-compact' : ''}`}
      onClick={e => e.stopPropagation()}
    >
      <select
        className="track-rhythm-select"
        aria-label={`${layer.name} ${min ? 'rhythm pattern' : 'Rhythmus-Muster'}`}
        title={min ? 'Change rhythm pattern' : 'Rhythmus / Spielmuster wechseln'}
        value={spec.value}
        onChange={e => engine.setLayerSettings(layer.id, { [spec.field]: e.target.value } as Partial<LayerSettings>)}
      >
        {spec.options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <button
        type="button"
        className="mini-toggle mini-rhythm-dice-btn"
        onClick={e => { e.stopPropagation(); engine.randomizeLayerRhythm(layer.id); }}
        title={min ? 'Randomize rhythm pattern' : 'Neuen Rhythmus für diese Spur würfeln'}
        aria-label={`${layer.name} ${min ? 'randomize rhythm' : 'Rhythmus würfeln'}`}
      >
        <Dices size={12} />
      </button>
    </div>
  );
}

export function ChordLoopControls({
  session,
  edition,
  compact = false,
}: {
  session: JamSession;
  edition: UiEdition;
  compact?: boolean;
}) {
  const min = edition === 'minimal';
  const loopMode: ChordLoopMode = session.chordLoopMode || 'ABCD';
  return (
    <div
      className={`chord-loop-segmented chord-loop-controls ${compact ? 'is-compact' : ''}`}
      role="group"
      aria-label={min ? 'Chord loop / hold A' : 'Akkord-Loop / Akkord halten'}
      onClick={e => e.stopPropagation()}
    >
      {(['A', 'AB', 'ABC', 'ABCD'] as ChordLoopMode[]).map(mode => {
        const isHold = mode === 'A';
        const active = loopMode === mode;
        return (
          <button
            key={mode}
            type="button"
            className={`chord-loop-btn ${active ? 'is-active' : ''} ${isHold && active ? 'is-hold-active' : ''}`}
            onClick={() => engine.setChordLoopMode(mode)}
            title={
              isHold
                ? (min ? 'Hold A: Freeze current chord endlessly (jam on 1 chord)' : 'Hold A: Aktuellen Akkord einfrieren & dauerhaft darauf jammen')
                : (min ? `Loop ${mode.length} chords (${mode})` : `${mode.length}-Akkord-Loop (${mode})`)
            }
          >
            {isHold ? (active ? (min ? 'Hold A' : 'Hold A') : 'A') : mode}
          </button>
        );
      })}
    </div>
  );
}

export function TrackOctaveControls({
  layer,
  edition,
  compact = false,
  includeDrums = false,
  bare = false,
}: {
  layer: JamLayer;
  edition: UiEdition;
  compact?: boolean;
  includeDrums?: boolean;
  bare?: boolean;
}) {
  const min = edition === 'minimal';
  const isDrum = layer.role === 'drum';
  if (isDrum && !includeDrums) return null;
  const rangeLabel = isDrum
    ? (compact ? `${noteName(layer.settings.minNote)}·${layer.settings.minNote}` : `${noteName(layer.settings.minNote)} (${layer.settings.minNote})`)
    : `${noteName(layer.settings.minNote)}–${noteName(layer.settings.maxNote)}`;

  const group = (
    <div
      className="track-midi-oct-group"
      title={isDrum ? (min ? 'Drum trigger note −/+1' : 'Drum MIDI-Note −/+1') : (min ? 'Shift register −/+1 octave' : 'Oktave −/+1 verschieben')}
    >
      <button
        type="button"
        className="mini-toggle mini-oct-btn"
        onClick={e => { e.stopPropagation(); engine.shiftLayerOctave(layer.id, -1); }}
        aria-label={`${layer.name} ${isDrum ? 'note down' : 'octave down'}`}
      >
        −
      </button>
      <span className="track-midi-range-tag">{rangeLabel}</span>
      <button
        type="button"
        className="mini-toggle mini-oct-btn"
        onClick={e => { e.stopPropagation(); engine.shiftLayerOctave(layer.id, 1); }}
        aria-label={`${layer.name} ${isDrum ? 'note up' : 'octave up'}`}
      >
        +
      </button>
    </div>
  );

  if (bare) return group;

  return (
    <div
      className={`track-octave-controls ${compact ? 'is-compact' : ''}`}
      onClick={e => e.stopPropagation()}
    >
      <span className="track-oct-tag">{min ? 'Oct' : 'Okt'}</span>
      {group}
    </div>
  );
}

export function TrackMidiControls({
  layer,
  edition,
  compact = false,
}: {
  layer: JamLayer;
  edition: UiEdition;
  compact?: boolean;
}) {
  const min = edition === 'minimal';

  return (
    <div
      className={`track-midi-bar ${compact ? 'is-compact' : ''}`}
      onClick={e => e.stopPropagation()}
    >
      <label className="track-midi-ch-field" title={min ? 'MIDI Channel (1–16)' : 'MIDI-Kanal (1–16) für Ableton'}>
        <span>Ch</span>
        <select
          aria-label={`${layer.name} MIDI Channel`}
          value={layer.channel}
          onChange={e => engine.updateLayer(layer.id, { channel: Number(e.target.value) })}
        >
          {Array.from({ length: 16 }, (_, i) => i + 1).map(ch => (
            <option key={ch} value={ch}>{ch}</option>
          ))}
        </select>
      </label>
      <TrackOctaveControls layer={layer} edition={edition} compact={compact} includeDrums bare />
    </div>
  );
}

export const SCALES_LIST: [MusicalScale, string][] = [
  ['dorian', 'Dorian'],
  ['aeolian', 'Natural Minor'],
  ['lydian', 'Lydian'],
  ['phrygian', 'Phrygian'],
  ['majorPentatonic', 'Major Pentatonic'],
  ['minorPentatonic', 'Minor Pentatonic'],
  ['hirajoshi', 'Hirajoshi'],
];

const CLASSIC_MACROS: Record<MacroName, { name: string; text: string }> = {
  movement: { name: 'Bewegung', text: 'Wie weit Motive und Voicings wandern.' },
  density: { name: 'Dichte', text: 'Mehr Noten, ohne den Raum zu verlieren.' },
  warmth: { name: 'Wärme', text: 'Klangfarbe des internen Instruments.' },
  space: { name: 'Raum', text: 'Weite, Delay und Nachklang.' },
};

export function useSmoothBeat(position: JamPosition, lowResource = false, bpm?: number): number {
  const [beat, setBeat] = useState(() => position.beat || 0);
  const anchorRef = useRef({ beat: position.beat || 0, time: performance.now(), rateBps: (bpm && bpm > 0 ? bpm : 80) / 60 });

  useEffect(() => {
    const now = performance.now();
    const baseBeat = position.beat || 0;
    const prev = anchorRef.current;
    let nextRateBps = bpm && bpm > 0 ? bpm / 60 : prev.rateBps;
    if (!bpm && position.playing && baseBeat > prev.beat) {
      const measuredDt = (now - prev.time) / 1000;
      if (measuredDt >= 0.03 && measuredDt <= 0.35) {
        const measuredRate = (baseBeat - prev.beat) / measuredDt;
        if (measuredRate >= 0.4 && measuredRate <= 4.5) {
          nextRateBps = measuredRate;
        }
      }
    }
    anchorRef.current = { beat: baseBeat, time: now, rateBps: nextRateBps };
    setBeat(baseBeat);
    if (!position.playing) return;

    let raf = 0;
    let lastPaint = 0;
    const minFrameMs = lowResource ? 32 : 0;

    const tick = (frameNow: number) => {
      if (minFrameMs > 0 && frameNow - lastPaint < minFrameMs) {
        raf = requestAnimationFrame(tick);
        return;
      }
      lastPaint = frameNow;
      const dtSec = Math.min(0.16, Math.max(0, (frameNow - anchorRef.current.time) / 1000));
      setBeat(anchorRef.current.beat + dtSec * anchorRef.current.rateBps);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [position.beat, position.playing, lowResource, bpm]);

  return position.playing ? beat : position.beat || 0;
}

export function ChordBarStepMeter({
  position,
  edition,
}: {
  position: JamPosition;
  edition: UiEdition;
}) {
  const min = edition === 'minimal';
  const smoothBeat = useSmoothBeat(position);
  const holdBars = Math.max(1, Math.round(position.chordHoldBars || 4));
  const rawLeft = Number.isFinite(position.chordBarsLeft) ? position.chordBarsLeft : holdBars;
  const dtBars = position.playing ? Math.max(0, (smoothBeat - (position.beat || 0)) / 4) : 0;
  const smoothLeft = Math.max(0, rawLeft - dtBars);
  const elapsedBars = position.playing
    ? Math.max(0, Math.min(holdBars - 0.0001, holdBars - smoothLeft))
    : 0;
  const currentBarInChord = position.playing ? Math.min(holdBars, Math.floor(elapsedBars) + 1) : 1;
  const barFillPct = position.playing
    ? Math.round((elapsedBars - Math.floor(elapsedBars)) * 1000) / 10
    : 0;
  const stepInBar = position.playing ? ((Math.floor(smoothBeat * 4) % 16) + 16) % 16 : 0;
  const beatInBar = Math.floor(stepInBar / 4);

  return (
    <div className="harmony-meter-wrap">
      <div className="harmony-segmented-bars" aria-hidden="true">
        {Array.from({ length: holdBars }, (_, idx) => {
          const fillPct = !position.playing
            ? 0
            : idx < currentBarInChord - 1
              ? 100
              : idx === currentBarInChord - 1
                ? barFillPct
                : 0;
          const isCurrent = position.playing && idx === currentBarInChord - 1;
          return (
            <div key={idx} className={`harmony-bar-seg ${isCurrent ? 'is-current' : ''}`}>
              <div className="harmony-bar-seg-fill" style={{ width: `${fillPct}%` }} />
            </div>
          );
        })}
      </div>
      <div className="harmony-step-strip" aria-hidden="true">
        {Array.from({ length: 16 }, (_, idx) => {
          const isBeatStart = idx % 4 === 0;
          const isNow = position.playing && idx === stepInBar;
          const isPassed = position.playing && idx < stepInBar;
          return (
            <span
              key={idx}
              className={`harmony-step-dot ${isBeatStart ? 'is-beat-start' : ''} ${isNow ? 'is-step-now' : ''} ${isPassed ? 'is-step-passed' : ''}`}
            />
          );
        })}
      </div>
      <span className="harmony-submeta">
        {position.playing
          ? (min
              ? `Bar ${currentBarInChord}/${holdBars} · Beat ${beatInBar + 1}/4 · Step ${String(stepInBar + 1).padStart(2, '0')}/16`
              : `Takt ${currentBarInChord}/${holdBars} · Schlag ${beatInBar + 1}/4 · Step ${String(stepInBar + 1).padStart(2, '0')}/16`)
          : (min
              ? `${holdBars} ${holdBars === 1 ? 'bar' : 'bars'} · Ready`
              : `${holdBars} ${holdBars === 1 ? 'Takt' : 'Takte'} · Bereit`)}
      </span>
    </div>
  );
}

export const DEFAULT_ENSEMBLE_GLUE = 0.78;
export const DEFAULT_MIX_CLARITY = 0.75;

export function getStudioIntelligenceMeta(min: boolean) {
  return {
    ensembleGlue: {
      label: min ? 'Ensemble Glue' : 'Ensemble-Intelligenz',
      tooltip: min
        ? 'Ensemble Glue (0–100%): Controls harmonic consonance (b9 guard), chord/melody breathing, bass-kick pocket lock, percussion hocketing, and next-chord approach notes. Double-click to reset.'
        : 'Ensemble-Intelligenz (0–100 %): Steuert harmonische Konsonanz (b9-Schutz), Akkord-/Melodie-Atmung, Bass-Kick-Pocket-Lock, Percussion-Hocketing und Übergangsnoten zum nächsten Akkord. Doppelklick = Standard.',
      defaultValue: DEFAULT_ENSEMBLE_GLUE,
    },
    mixClarity: {
      label: min ? 'Mix Clarity' : 'Studio-Klarheit',
      tooltip: min
        ? 'Mix Clarity (0–100%): Controls 5-bus EQ carving, kick-to-bass pocket ducking, dry/wet stem separation, and presence sheen. Double-click to reset.'
        : 'Studio-Klarheit (0–100 %): Steuert 5-Bus-EQ-Carving, Kick-zu-Bass-Pocket-Ducking, Dry/Wet-Stem-Trennung und Präsenz-Glanz. Doppelklick = Standard.',
      defaultValue: DEFAULT_MIX_CLARITY,
    },
  };
}

export function StudioIntelligenceControls({
  session,
  edition,
  variant = 'card',
  hideMixClarity = false,
}: {
  session: JamSession;
  edition: UiEdition;
  variant?: 'card' | 'bar';
  hideMixClarity?: boolean;
}) {
  const min = edition === 'minimal';
  const meta = getStudioIntelligenceMeta(min);
  const ensembleGlue = session.ensembleGlue ?? DEFAULT_ENSEMBLE_GLUE;
  const mixClarity = session.mixClarity ?? DEFAULT_MIX_CLARITY;

  if (variant === 'bar') {
    return (
      <div
        className="studio-intel-bar-group"
        role="group"
        aria-label={min ? 'Studio Intelligence & Mix Controls' : 'Studio-Intelligenz & Mix-Steuerung'}
        onClick={e => e.stopPropagation()}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '6px 10px',
          minWidth: 0,
          flex: hideMixClarity ? '0 1 260px' : '1.35 1 380px',
        }}
      >
        <label
          className="studio-intel-bar-item"
          title={meta.ensembleGlue.tooltip}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            flex: '1 1 200px',
            minWidth: 0,
            padding: '3px 9px',
            borderRadius: '5px',
            background: 'var(--surface-inset, #131a1b)',
            border: '1px solid var(--line, #2e3b3b)',
            minHeight: '32px',
            cursor: 'pointer',
          }}
        >
          <Sparkles size={12} style={{ color: 'var(--amber)', flexShrink: 0 }} aria-hidden="true" />
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '0.02em',
              color: 'var(--muted)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              minWidth: 0,
            }}
          >
            {meta.ensembleGlue.label}
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={ensembleGlue}
            aria-label={meta.ensembleGlue.label}
            aria-valuetext={`${Math.round(ensembleGlue * 100)}%`}
            style={{ flex: '1 1 56px', minWidth: '48px', height: '24px' }}
            onChange={e => engine.setEnsembleGlue(Number(e.target.value))}
            onDoubleClick={() => engine.setEnsembleGlue(DEFAULT_ENSEMBLE_GLUE)}
          />
          <output
            style={{
              fontFamily: 'var(--mono)',
              fontSize: '11.5px',
              fontWeight: 600,
              color: 'var(--text)',
              minWidth: '32px',
              textAlign: 'right',
              flexShrink: 0,
            }}
          >
            {Math.round(ensembleGlue * 100)}%
          </output>
        </label>

        {!hideMixClarity && (
          <label
            className="studio-intel-bar-item"
            title={meta.mixClarity.tooltip}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              flex: '1 1 185px',
              minWidth: 0,
              padding: '3px 9px',
              borderRadius: '5px',
              background: 'var(--surface-inset, #131a1b)',
              border: '1px solid var(--line, #2e3b3b)',
              minHeight: '32px',
              cursor: 'pointer',
            }}
          >
            <SlidersHorizontal size={12} style={{ color: 'var(--amber)', flexShrink: 0 }} aria-hidden="true" />
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                letterSpacing: '0.02em',
                color: 'var(--muted)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
              }}
            >
              {meta.mixClarity.label}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={mixClarity}
              aria-label={meta.mixClarity.label}
              aria-valuetext={`${Math.round(mixClarity * 100)}%`}
              style={{ flex: '1 1 56px', minWidth: '48px', height: '24px' }}
              onChange={e => engine.setMixClarity(Number(e.target.value))}
              onDoubleClick={() => engine.setMixClarity(DEFAULT_MIX_CLARITY)}
            />
            <output
              style={{
                fontFamily: 'var(--mono)',
                fontSize: '11.5px',
                fontWeight: 600,
                color: 'var(--text)',
                minWidth: '32px',
                textAlign: 'right',
                flexShrink: 0,
              }}
            >
              {Math.round(mixClarity * 100)}%
            </output>
          </label>
        )}
      </div>
    );
  }

  return (
    <div
      className="studio-intel-card-row"
      role="group"
      aria-label={min ? 'Studio Intelligence & Mix Controls' : 'Studio-Intelligenz & Mix-Steuerung'}
      onClick={e => e.stopPropagation()}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '10px',
        minWidth: 0,
        marginTop: '10px',
      }}
    >
      <label
        className="studio-intel-tile"
        title={meta.ensembleGlue.tooltip}
        style={{
          flex: '1 1 170px',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          padding: '7px 10px',
          borderRadius: '7px',
          background: 'var(--surface-inset, #131a1b)',
          border: '1px solid var(--line, #2e3b3b)',
          cursor: 'pointer',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            minWidth: 0,
            fontSize: '11px',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontWeight: 500,
              color: 'var(--text, #f1ebd8)',
            }}
          >
            <Sparkles size={11} style={{ color: 'var(--amber)', flexShrink: 0 }} aria-hidden="true" />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{meta.ensembleGlue.label}</span>
          </span>
          <output
            style={{
              fontFamily: 'var(--mono)',
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--amber)',
              flexShrink: 0,
            }}
          >
            {Math.round(ensembleGlue * 100)}%
          </output>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={ensembleGlue}
          aria-label={meta.ensembleGlue.label}
          aria-valuetext={`${Math.round(ensembleGlue * 100)}%`}
          style={{ width: '100%', minWidth: 0 }}
          onChange={e => engine.setEnsembleGlue(Number(e.target.value))}
          onDoubleClick={() => engine.setEnsembleGlue(DEFAULT_ENSEMBLE_GLUE)}
        />
      </label>

      {!hideMixClarity && (
        <label
          className="studio-intel-tile"
          title={meta.mixClarity.tooltip}
          style={{
            flex: '1 1 170px',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            padding: '7px 10px',
            borderRadius: '7px',
            background: 'var(--surface-inset, #131a1b)',
            border: '1px solid var(--line, #2e3b3b)',
            cursor: 'pointer',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              minWidth: 0,
              fontSize: '11px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontWeight: 500,
                color: 'var(--text, #f1ebd8)',
              }}
            >
              <SlidersHorizontal size={11} style={{ color: 'var(--amber)', flexShrink: 0 }} aria-hidden="true" />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{meta.mixClarity.label}</span>
            </span>
            <output
              style={{
                fontFamily: 'var(--mono)',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--amber)',
                flexShrink: 0,
              }}
            >
              {Math.round(mixClarity * 100)}%
            </output>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={mixClarity}
            aria-label={meta.mixClarity.label}
            aria-valuetext={`${Math.round(mixClarity * 100)}%`}
            style={{ width: '100%', minWidth: 0 }}
            onChange={e => engine.setMixClarity(Number(e.target.value))}
            onDoubleClick={() => engine.setMixClarity(DEFAULT_MIX_CLARITY)}
          />
        </label>
      )}
    </div>
  );
}

export function HarmonyHeroCard({
  session,
  position,
  edition,
  compact = false,
}: {
  session: JamSession;
  position: JamPosition;
  edition: UiEdition;
  compact?: boolean;
}) {
  const min = edition === 'minimal';
  const scene = SCENES.find(s => s.id === session.sceneId) || SCENES[0];
  const sceneMeta = getSceneDisplay(scene, edition);
  const chordLayer = session.layers.find(l => l.role === 'chords');
  const currentPace: ChordPace = chordLayer?.settings?.chordPace ?? '4-bars';
  const loopMode: ChordLoopMode = session.chordLoopMode || 'ABCD';
  const evolvePending = !!position.evolvePending;

  return (
    <section className={`plugin-card harmony-hero-card ${compact ? 'is-compact' : ''}`} aria-label={min ? 'Harmony & Tempo' : 'Harmonie & Tempo'}>
      <header className="plugin-card-head">
        <div>
          <span className="plugin-eyebrow">{sceneMeta.mood}</span>
          <h2 className="plugin-card-title">{sceneMeta.name}</h2>
        </div>
        <div className="hero-actions-inline">
          <button
            type="button"
            className={`plugin-chip-btn is-accent ${evolvePending ? 'is-armed' : ''}`}
            onClick={() => engine.evolve()}
            title={min ? 'Evolve harmony & phrasing (quantized to next bar)' : 'Harmonie & Phrasierung sanft entwickeln (zum nächsten Takt)'}
          >
            <Sparkles size={13} />
            <span>{evolvePending ? (min ? 'Next Bar…' : 'Nächst. Takt…') : (min ? 'Evolve' : 'Variieren')}</span>
          </button>
          <button
            type="button"
            className="plugin-chip-btn"
            onClick={() => engine.updateSession({ seed: ((session.seed + 1) * 1664525 + 1013904223) >>> 0 })}
            title={min ? 'Generate new melodic seed' : 'Neuen Seed würfeln'}
          >
            <Dice5 size={13} />
            <span>{min ? 'New Seed' : 'Neuer Seed'}</span>
          </button>
        </div>
      </header>

      <div className="harmony-stage-display">
        <div className="harmony-now-block">
          <span className="harmony-tag">{loopMode === 'A' ? (min ? 'HOLDING A' : 'AKKORD GEHALTEN (A)') : (min ? 'CURRENT CHORD' : 'AKTUELLER AKKORD')}</span>
          <strong className="harmony-chord-big">{position.chord || `${pitch(session.root)} ${session.scale}`}</strong>
          <ChordBarStepMeter position={position} edition={edition} />
        </div>

        <div className="harmony-next-block">
          <span className="harmony-tag">{loopMode === 'A' ? 'HOLD A' : (min ? 'NEXT' : 'NÄCHSTER')}</span>
          <strong className="harmony-chord-next">{loopMode === 'A' ? (position.chord || '—') : (position.nextChord || '—')}</strong>
          <button
            type="button"
            className="plugin-chip-btn"
            onClick={() => engine.cycleChord(1)}
            title={min ? 'Step to next chord' : 'Zum nächsten Akkord springen'}
          >
            <SkipForward size={12} />
            <span>{min ? 'Step' : 'Weiter'}</span>
          </button>
        </div>
      </div>

      <div className="harmony-controls-row">
        <label className="plugin-inline-field">
          <span>{min ? 'Key' : 'Grundton'}</span>
          <select
            aria-label={min ? 'Root Key' : 'Grundton'}
            value={((session.root % 12) + 12) % 12}
            onChange={e => engine.setRoot(Math.floor(session.root / 12) * 12 + Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, pc) => (
              <option key={pc} value={pc}>{pitch(pc)}</option>
            ))}
          </select>
        </label>

        <label className="plugin-inline-field">
          <span>{min ? 'Scale' : 'Tonleiter'}</span>
          <select
            aria-label={min ? 'Scale' : 'Tonleiter'}
            value={session.scale}
            onChange={e => engine.updateSession({ scale: e.target.value as MusicalScale })}
          >
            {SCALES_LIST.map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>

        <label className="plugin-inline-field">
          <span>{min ? 'Pace' : 'Taktart'}</span>
          <select
            aria-label={min ? 'Harmony Pace' : 'Harmoniewechsel'}
            value={currentPace}
            onChange={e => engine.setChordPace(e.target.value as ChordPace)}
          >
            <option value="1-bar">{min ? '1 Bar' : '1 Takt'}</option>
            <option value="2-bars">{min ? '2 Bars' : '2 Takte'}</option>
            <option value="4-bars">{min ? '4 Bars' : '4 Takte'}</option>
            <option value="8-bars">{min ? '8 Bars' : '8 Takte'}</option>
            <option value="dynamic">{min ? 'Dynamic (1·2·1·4)' : 'Dynamisch'}</option>
          </select>
        </label>

        <label className="plugin-inline-field">
          <span>Voicing</span>
          <select
            aria-label={min ? 'Voicing Family' : 'Akkord-Voicing'}
            value={session.voicingFamily || 'open9'}
            onChange={e => engine.setVoicingFamily(e.target.value as VoicingFamily)}
          >
            {VOICING_FAMILY_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </label>

        <label className="plugin-inline-field">
          <span>{min ? 'MIDI Feel' : 'MIDI-Feel'}</span>
          <select
            aria-label={min ? 'MIDI Feel' : 'MIDI-Spielgefühl'}
            value={session.midiFeel || 'human'}
            onChange={e => engine.setMidiFeel(e.target.value as MidiFeelMode)}
          >
            {MIDI_FEEL_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </label>

        <div className="plugin-inline-field" role="group" aria-label={min ? 'Chord Loop' : 'Akkord-Loop'}>
          <span>{min ? 'Loop' : 'Loop'}</span>
          <ChordLoopControls session={session} edition={edition} />
        </div>

        <label className="plugin-inline-field">
          <span>BPM</span>
          <input
            type="number"
            min={40}
            max={180}
            value={session.bpm}
            onChange={e => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) engine.updateSession({ bpm: Math.max(40, Math.min(180, Math.round(v))) });
            }}
          />
        </label>
      </div>

      <StudioIntelligenceControls session={session} edition={edition} variant="card" />
    </section>
  );
}

export function MacroAutoToggle({
  session,
  edition,
  compact = false,
}: {
  session: JamSession;
  edition: UiEdition;
  compact?: boolean;
}) {
  const enabled = Boolean(session.macroAutomationEnabled);
  const min = edition === 'minimal';
  const label = min
    ? (compact ? 'Auto Macros' : 'Auto-move macros')
    : (compact ? 'Auto-Makros' : 'Makros automatisch bewegen');
  const tooltip = min
    ? 'When enabled, arrangement and flow automatically modulate Movement, Density, Warmth, and Space. Off by default.'
    : 'Wenn aktiv, verändern Arrangement und Flow laufend Bewegung, Dichte, Wärme und Raum. Standard: Aus.';

  return (
    <label
      className={`macro-auto-toggle ${compact ? 'is-compact' : ''} ${enabled ? 'is-active' : ''}`}
      title={tooltip}
      onClick={e => e.stopPropagation()}
    >
      <input
        type="checkbox"
        checked={enabled}
        onChange={e => engine.setMacroAutomationEnabled(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

export function MacroDeckCard({
  session,
  edition,
}: {
  session: JamSession;
  edition: UiEdition;
}) {
  const min = edition === 'minimal';
  const midiMode = isMidiOnlyMode(session);
  const macroIds: MacroName[] = ['movement', 'density', 'warmth', 'space'];

  return (
    <section className={`plugin-card macro-deck-card ${midiMode ? 'is-midi-mode' : ''}`} aria-label={min ? 'Sound Macros' : 'Klang-Makros'}>
      <header className="plugin-card-head">
        <div>
          <span className="plugin-eyebrow">{midiMode ? 'MIDI EXPRESSION' : (min ? 'EXPRESSION' : 'AUSDRUCK')}</span>
          <h3 className="plugin-card-title">{midiMode ? (min ? 'MIDI Controls' : 'MIDI-Makros (Ableton)') : (min ? 'Core Macros' : 'Kern-Makros')}</h3>
        </div>
        <MacroAutoToggle session={session} edition={edition} compact />
      </header>
      <div className="macro-deck-grid">
        {macroIds.map(id => {
          const info = getMacroLabelInfo(id, midiMode, min);
          const val = session.macros[id];
          return (
            <label key={id} className="plugin-macro-tile">
              <div className="plugin-macro-top">
                <strong>{info.name}</strong>
                <output>{Math.round(val * 100)}%</output>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={val}
                aria-label={info.name}
                onChange={e => engine.setMacro(id, Number(e.target.value))}
              />
              <small>{info.text}</small>
            </label>
          );
        })}
      </div>
    </section>
  );
}

export function CompactTrackMatrix({
  session,
  edition,
  selectedLayerId,
  onSelectLayer,
}: {
  session: JamSession;
  edition: UiEdition;
  selectedLayerId?: string;
  onSelectLayer?: (layerId: string) => void;
}) {
  const min = edition === 'minimal';
  const midiMode = isMidiOnlyMode(session);
  return (
    <div className={`compact-track-matrix ${midiMode ? 'is-midi-mode' : ''}`} role="list" aria-label={min ? 'Tracks' : 'Spuren'}>
      {session.layers.map((layer: JamLayer) => {
        const selected = selectedLayerId === layer.id;
        const presets = getInstrumentPresets(layer.role, layer.drumVoice);
        const activePreset = detectActiveInstrumentPreset(layer);
        const fallbackLabel = layer.role === 'drum'
          ? getDrumModelDisplayName(layer.settings.drumModel || layer.drumVoice, edition)
          : getTimbreDisplayName(layer.settings.timbre, edition);
        return (
          <div
            key={layer.id}
            role="listitem"
            className={`compact-track-pill ${layer.muted ? 'is-muted' : ''} ${selected ? 'is-selected' : ''}`}
            style={{ '--track-color': layer.color } as React.CSSProperties}
            onClick={() => onSelectLayer?.(layer.id)}
          >
            <div className="compact-track-top">
              <span className="track-led" />
              <strong className="compact-track-name">{layer.name}</strong>
              {midiMode && <span className="track-midi-ch-badge">Ch {layer.channel}</span>}
              <div className="compact-track-btns">
                {!midiMode && (
                  <button
                    type="button"
                    className="mini-toggle mini-dice-btn"
                    onClick={e => { e.stopPropagation(); engine.randomizeInstrumentPreset(layer.id); }}
                    title={min ? 'Randomize track instrument' : 'Instrument für diese Spur würfeln'}
                    aria-label={`${layer.name} ${min ? 'random instrument' : 'Instrument würfeln'}`}
                  >
                    <Dices size={12} />
                  </button>
                )}
                <button
                  type="button"
                  className={`mini-toggle ${layer.muted ? 'is-active-mute' : ''}`}
                  onClick={e => { e.stopPropagation(); engine.updateLayer(layer.id, { muted: !layer.muted }); }}
                  title={min ? 'Mute track' : 'Spur stummschalten'}
                >
                  M
                </button>
                <button
                  type="button"
                  className={`mini-toggle ${layer.solo ? 'is-active-solo' : ''}`}
                  onClick={e => { e.stopPropagation(); engine.updateLayer(layer.id, { solo: !layer.solo }); }}
                  title={min ? 'Solo track' : 'Spur solo'}
                >
                  S
                </button>
                {layer.locked && <LockKeyhole size={11} className="track-flag-icon" />}
                {layer.frozen && <Snowflake size={11} className="track-flag-icon" />}
              </div>
            </div>
            {midiMode ? (
              <TrackMidiControls layer={layer} edition={edition} compact />
            ) : (
              <div className="compact-track-preset-row" onClick={e => e.stopPropagation()}>
                <select
                  className="compact-track-preset-select"
                  aria-label={`${layer.name} ${min ? 'instrument preset' : 'Instrumenten-Preset'}`}
                  value={activePreset?.id || ''}
                  onChange={e => {
                    if (e.target.value) engine.applyInstrumentPreset(layer.id, e.target.value);
                  }}
                >
                  {!activePreset && (
                    <option value="">{fallbackLabel}</option>
                  )}
                  {presets.map(p => (
                    <option key={p.id} value={p.id}>
                      {getInstrumentPresetDisplay(p, edition).name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {!midiMode && <TrackOctaveControls layer={layer} edition={edition} compact />}
            <TrackRhythmControls layer={layer} edition={edition} compact />
            <div className="compact-track-vol">
              {midiMode ? <SlidersHorizontal size={12} /> : <Volume2 size={12} />}
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={layer.volume}
                aria-label={`${layer.name} ${midiMode ? 'MIDI velocity' : 'volume'}`}
                onClick={e => e.stopPropagation()}
                onChange={e => engine.updateLayer(layer.id, { volume: Number(e.target.value) })}
              />
              <span>{midiMode ? `Vel ${Math.round(35 + layer.volume * 85)}` : Math.round(layer.volume * 100)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export type ToolId = 'soundscape' | 'sequencer' | 'rhythms' | 'eq' | 'fxchain' | 'chaos' | 'atmosphere' | 'custommacros';

export function ToolDrawerContent({
  tool,
  session,
  position,
  onClose,
}: {
  tool: ToolId;
  session: JamSession;
  position: JamPosition;
  onClose?: () => void;
}) {
  if (tool === 'soundscape') return <SoundscapeDeck session={session} position={position} onClose={onClose} />;
  if (tool === 'sequencer') return <SequencerDeck session={session} position={position} onClose={onClose} />;
  if (tool === 'rhythms') return <RhythmPoolDeck session={session} position={position} onClose={onClose} />;
  if (tool === 'eq') return <EqualizerDeck session={session} onClose={onClose} />;
  if (tool === 'fxchain') return <EffectChainDeck session={session} />;
  if (tool === 'chaos') {
    return (
      <ChaosModulatorDeck
        session={session}
        enabled={!!session.chaosEnabled}
        onToggleEnabled={next => engine.setChaosEnabled(next)}
      />
    );
  }
  if (tool === 'atmosphere') return <AtmosphereFlow session={session} />;
  return <CustomMacroDeck session={session} enabled={session.customMacrosEnabled !== false} />;
}
