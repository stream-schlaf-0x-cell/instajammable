import test from 'node:test';
import assert from 'node:assert/strict';
import { holdBarsFor, JamComposer } from '../engine/jam/music';
import { createSession, SCENES } from '../engine/jam/scenes';
import { detectActiveInstrumentPreset, INSTRUMENT_PRESETS } from '../engine/jam/instrumentPresets';
import { BASS_STYLES, CHORD_PATTERNS, DRONE_STYLES, MELODY_STYLES, RHYTHM_ALGORITHMS } from '../types/jam';
import { JamEngine } from '../engine/jam/JamEngine';

test('Phase 6: all 24 scenes have unique Sound-Bibel DNA tuples', () => {
  const tuples = new Map<string, string>();
  for (const scene of SCENES) {
    const s = createSession(scene.id, 142857);
    const chords = s.layers.find(l => l.role === 'chords')!.settings;
    const drone = s.layers.find(l => l.role === 'drone')!.settings;
    const bass = s.layers.find(l => l.role === 'bass')!.settings;
    const melody = s.layers.find(l => l.role === 'melody')!.settings;
    const perc = s.layers.find(l => l.id === 'perc')!.settings;
    const tuple = [
      chords.timbre,
      chords.secondaryTimbre ?? 'none',
      chords.chordPattern ?? 'def',
      chords.secondaryPattern ?? 'def',
      drone.droneStyle ?? 'rootFifth',
      bass.bassStyle ?? 'pedal',
      melody.melodyStyle ?? 'motif',
      perc.drumModel ?? 'woodblock',
    ].join('|');
    assert.ok(!tuples.has(tuple), `Duplicate DNA tuple between ${tuples.get(tuple)} and ${scene.id}: ${tuple}`);
    tuples.set(tuple, scene.id);
  }
});

test('Phase 3 & 6: woodblock used in <= 2 scenes, no perc model > 4 scenes, unique drum model combos', () => {
  const percCounts = new Map<string, number>();
  const activeDrumCombos = new Map<string, string>();
  for (const scene of SCENES) {
    const s = createSession(scene.id, 142857);
    const perc = s.layers.find(l => l.id === 'perc')!;
    const hat = s.layers.find(l => l.id === 'hihat')!;
    const snare = s.layers.find(l => l.id === 'snare')!;
    const percModel = perc.settings.drumModel ?? 'woodblock';
    percCounts.set(percModel, (percCounts.get(percModel) ?? 0) + 1);
    if (!perc.muted || !hat.muted || !snare.muted) {
      const combo = `${perc.muted ? 'muted' : percModel}|${hat.muted ? 'muted' : hat.settings.drumModel ?? 'closedHat'}|${snare.muted ? 'muted' : snare.settings.drumModel ?? 'rim'}`;
      assert.ok(!activeDrumCombos.has(combo), `Duplicate drum model combo between ${activeDrumCombos.get(combo)} and ${scene.id}: ${combo}`);
      activeDrumCombos.set(combo, scene.id);
    }
  }
  assert.ok((percCounts.get('woodblock') ?? 0) <= 2, `woodblock used ${percCounts.get('woodblock')} times`);
  for (const [model, count] of percCounts) {
    assert.ok(count <= 4, `perc model ${model} used in ${count} scenes (> 4)`);
  }
});

const ATMOSPHERIC_NAMED_SCENES = new Set([
  'tidal-glass',
  'still-water',
  'rain-window',
  'dusty-keys',
  'late-train',
  'streamlight',
  'cbl-interloper',
  'cbl-carbon-oasis',
  'nils-felt-hall',
  'tokyo-midnight-rain',
]);

test('Phase 6: every scene produces >= 3 distinct chord names in 32 bars (night-rumble/night-orbit >= 2) and unique ambient 4-hold sequences', () => {
  const ambientSeqs = new Map<string, string>();
  for (const scene of SCENES) {
    const s = createSession(scene.id, 142857);
    const expectedAtmos = ATMOSPHERIC_NAMED_SCENES.has(scene.id) ? 0.05 : 0;
    assert.equal(s.atmosphere?.level ?? 0, expectedAtmos, `${scene.id} atmosphere.level must default to ${expectedAtmos}`);
    const composer = new JamComposer();
    const names32 = new Set<string>();
    const first4: string[] = [];
    const holdBars = holdBarsFor(s.style, s.layers.find(l => l.role === 'chords')?.settings.chordPace);
    for (let bar = 0; bar < 32; bar += holdBars) {
      const h = composer.harmonyAt(bar * 16, s);
      names32.add(h.name);
      if (first4.length < 4) first4.push(h.name);
    }
    const minDistinct = scene.id === 'night-rumble' || scene.id === 'night-orbit' ? 2 : 3;
    assert.ok(names32.size >= minDistinct, `${scene.id} only produced ${names32.size} distinct chords: ${[...names32].join(', ')}`);
    if (scene.style === 'ambient') {
      const seqKey = first4.join(' -> ');
      assert.ok(!ambientSeqs.has(seqKey), `Ambient scenes ${ambientSeqs.get(seqKey)} and ${scene.id} share first 4 hold chords: ${seqKey}`);
      ambientSeqs.set(seqKey, scene.id);
    }
  }
});

test('Scene diversity: all 63 instrument presets and all bass/chord/melody/drone/drum styles are represented across 24 scenes, and loadScene switches instruments', async () => {
  const usedPresets = new Set<string>();
  const usedBassStyles = new Set<string>();
  const usedChordPatterns = new Set<string>();
  const usedMelodyStyles = new Set<string>();
  const usedDroneStyles = new Set<string>();
  const usedDrumAlgos = new Set<string>();

  for (const scene of SCENES) {
    const s = createSession(scene.id, 142857);
    for (const l of s.layers) {
      const active = detectActiveInstrumentPreset(l);
      assert.ok(active, `${scene.id}:${l.id} must resolve an instrument preset`);
      assert.equal(active!.id, l.settings.instrumentPresetId, `${scene.id}:${l.id} detected preset must match scene assignment`);
      usedPresets.add(active!.id);
      if (l.role === 'bass' && l.settings.bassStyle) usedBassStyles.add(l.settings.bassStyle);
      if (l.role === 'chords' && l.settings.chordPattern) usedChordPatterns.add(l.settings.chordPattern);
      if (l.role === 'melody' && l.settings.melodyStyle) usedMelodyStyles.add(l.settings.melodyStyle);
      if (l.role === 'drone' && l.settings.droneStyle) usedDroneStyles.add(l.settings.droneStyle);
      if (l.role === 'drum' && l.settings.rhythmAlgorithm) usedDrumAlgos.add(l.settings.rhythmAlgorithm);
    }
  }

  for (const p of INSTRUMENT_PRESETS) assert.ok(usedPresets.has(p.id), `Instrument preset ${p.id} is unused across all 24 scenes`);
  for (const st of BASS_STYLES) assert.ok(usedBassStyles.has(st), `Bass style ${st} is unused across all 24 scenes`);
  for (const st of CHORD_PATTERNS) assert.ok(usedChordPatterns.has(st), `Chord pattern ${st} is unused across all 24 scenes`);
  for (const st of MELODY_STYLES) assert.ok(usedMelodyStyles.has(st), `Melody style ${st} is unused across all 24 scenes`);
  for (const st of DRONE_STYLES) assert.ok(usedDroneStyles.has(st), `Drone style ${st} is unused across all 24 scenes`);
  for (const st of RHYTHM_ALGORITHMS) assert.ok(usedDrumAlgos.has(st), `Drum rhythm ${st} is unused across all 24 scenes`);

  // Verify loadScene genuinely switches instruments & patterns across tracks
  const engine = new JamEngine(createSession('dusty-keys', 142857));
  const before = Object.fromEntries(engine.getState().layers.map(l => [l.id, detectActiveInstrumentPreset(l)?.id]));
  await engine.loadScene('berlin-dub-techno');
  const after = Object.fromEntries(engine.getState().layers.map(l => [l.id, detectActiveInstrumentPreset(l)?.id]));
  let changedTracks = 0;
  for (const id of Object.keys(before)) {
    if (before[id] !== after[id]) changedTracks++;
  }
  assert.ok(changedTracks >= 7, `Expected >= 7 tracks to change instruments when switching dusty-keys -> berlin-dub-techno (got ${changedTracks})`);
});
