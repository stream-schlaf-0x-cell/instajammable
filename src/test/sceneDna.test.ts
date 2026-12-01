import test from 'node:test';
import assert from 'node:assert/strict';
import { holdBarsFor, JamComposer } from '../engine/jam/music';
import { createSession, LEGACY_SCENE_ALIASES, SCENES } from '../engine/jam/scenes';
import { detectActiveInstrumentPreset, INSTRUMENT_PRESETS } from '../engine/jam/instrumentPresets';
import { SOUNDSCAPE_PRESETS } from '../engine/jam/soundscapes';
import { RHYTHM_POOL } from '../engine/jam/rhythms';
import { SEQUENCE_TEMPLATES } from '../engine/jam/sequencer';
import {
  getInstrumentPresetDisplay,
  getPresetCategoryDisplay,
  getRhythmDisplay,
  getSceneDisplay,
  getSequenceBlockLabel,
  getSequenceTemplateDisplay,
  getSoundscapeDisplay,
} from '../engine/jam/minimalCatalog';
import {
  BASS_STYLES,
  CHORD_PATTERNS,
  DRONE_STYLES,
  MELODY_STYLES,
  MIDI_FEEL_MODES,
  RHYTHM_ALGORITHMS,
  VOICING_FAMILIES,
} from '../types/jam';
import { ambientPatch, generatePreview, JamEngine, validateSession } from '../engine/jam/JamEngine';

const SCENE_FAMILIES = {
  psybientSpace: ['subterranean-pulse', 'amber-sequencer', 'biosphere-bloom', 'orbital-echoes'],
  lofiCozy: ['velvet-rain', 'midnight-lanterns', 'autumn-platform', 'harbor-dusk'],
  deepDubTechno: ['echo-chamber', 'submerged-transit', 'fog-harbor-4am', 'magnetic-horizon'],
  pureDronesNeoClassical: ['obsidian-monolith', 'zero-gravity-veil', 'glacier-chapel', 'tidal-sanctuary'],
} as const;

const FORBIDDEN_ARTIST_NAMES =
  /\b(cbl|carbon\s+based|ascendant|kupla|no\s+spirit|aes\s+dana|ultimae|asura|s1gns|solar\s+fields|brian\s+eno|eno|jon\s+hopkins|max\s+cooper|nils|frahm|cell|spotify|dilla|chilledcow|steve\s+reich|autechre|jaco|motown|vangelis|koan|olafur|ólafur|arnalds)\b/i;

test('Curated 16 scenes (4 families x 4) have unique Sound-Bibel DNA tuples and 24 legacy aliases resolve', () => {
  assert.equal(SCENES.length, 16, 'Expected exactly 16 curated scenes');

  const expectedIds = Object.values(SCENE_FAMILIES).flat();
  const expectedIdSet = new Set<string>(expectedIds);
  assert.equal(expectedIds.length, 16);
  assert.deepEqual(new Set(SCENES.map(s => s.id)), expectedIdSet, 'All 4 families x 4 scenes must be present');

  for (const id of SCENE_FAMILIES.psybientSpace) {
    assert.equal(SCENES.find(s => s.id === id)?.style, 'ambient');
  }
  for (const id of SCENE_FAMILIES.lofiCozy) {
    assert.equal(SCENES.find(s => s.id === id)?.style, 'lofi');
  }
  for (const id of SCENE_FAMILIES.deepDubTechno) {
    assert.equal(SCENES.find(s => s.id === id)?.style, 'techno');
  }
  for (const id of SCENE_FAMILIES.pureDronesNeoClassical) {
    assert.equal(SCENES.find(s => s.id === id)?.style, 'ambient');
  }

  const aliasEntries = Object.entries(LEGACY_SCENE_ALIASES);
  assert.equal(aliasEntries.length, 24, 'Expected all 24 legacy scene IDs mapped in LEGACY_SCENE_ALIASES');
  for (const [legacyId, targetId] of aliasEntries) {
    assert.ok(expectedIdSet.has(targetId), `Legacy alias ${legacyId} must target one of the 16 scenes (got ${targetId})`);
    const resolved = createSession(legacyId, 142857);
    assert.equal(resolved.sceneId, targetId, `createSession(${legacyId}) must resolve to ${targetId}`);
  }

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
  'velvet-rain',
  'midnight-lanterns',
  'autumn-platform',
  'harbor-dusk',
  'tidal-sanctuary',
]);

test('Phase 6: every scene produces >= 3 distinct chord names in 32 bars and unique ambient 4-hold sequences', () => {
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
    assert.ok(names32.size >= 3, `${scene.id} only produced ${names32.size} distinct chords: ${[...names32].join(', ')}`);
    if (scene.style === 'ambient') {
      const seqKey = first4.join(' -> ');
      assert.ok(!ambientSeqs.has(seqKey), `Ambient scenes ${ambientSeqs.get(seqKey)} and ${scene.id} share first 4 hold chords: ${seqKey}`);
      ambientSeqs.set(seqKey, scene.id);
    }
  }
});

test('Zero-artist-name guard across Classic DE and Minimal EN catalogs', () => {
  const assertNoArtistNames = (label: string, values: Array<string | undefined>) => {
    for (const value of values) {
      if (!value) continue;
      assert.equal(FORBIDDEN_ARTIST_NAMES.test(value), false, `${label} contains forbidden artist/brand reference: "${value}"`);
    }
  };

  assert.equal(SCENES.length, 16);
  for (const s of SCENES) {
    assertNoArtistNames(`classic scene:${s.id}`, [s.name, s.mood, s.description]);
    const min = getSceneDisplay(s, 'minimal');
    assertNoArtistNames(`minimal scene:${s.id}`, [min.name, min.mood, min.description]);
  }

  assert.equal(INSTRUMENT_PRESETS.length, 65, 'Expected 65 instrument presets');
  for (const p of INSTRUMENT_PRESETS) {
    assertNoArtistNames(`classic preset:${p.id}`, [p.name, p.category, p.description]);
    const min = getInstrumentPresetDisplay(p, 'minimal');
    assertNoArtistNames(`minimal preset:${p.id}`, [min.name, min.description, getPresetCategoryDisplay(p.category, 'minimal')]);
  }

  for (const sc of SOUNDSCAPE_PRESETS) {
    assertNoArtistNames(`classic soundscape:${sc.id}`, [sc.name, sc.subtitle, sc.description, ...sc.tags]);
    const min = getSoundscapeDisplay(sc, 'minimal');
    assertNoArtistNames(`minimal soundscape:${sc.id}`, [min.name, min.subtitle, min.description, ...min.tags]);
  }

  assert.equal(RHYTHM_POOL.length, 12, 'Expected 12 curated rhythm presets');
  for (const r of RHYTHM_POOL) {
    assertNoArtistNames(`classic rhythm:${r.id}`, [r.name, r.genre, r.artistInspiration, r.description, r.explanation]);
    const min = getRhythmDisplay(r, 'minimal');
    assertNoArtistNames(`minimal rhythm:${r.id}`, [min.name, min.genre, min.description, min.artistInspiration]);
  }

  for (const t of SEQUENCE_TEMPLATES) {
    assertNoArtistNames(`classic sequence:${t.id}`, [t.name, t.description, ...t.blocks.map(b => b.label)]);
    const min = getSequenceTemplateDisplay(t, 'minimal');
    assertNoArtistNames(`minimal sequence:${t.id}`, [
      min.name,
      min.description,
      ...t.blocks.map(b => getSequenceBlockLabel(b.label, 'minimal')),
    ]);
  }
});

test('Subby Bass Guard: all 16 scenes use subby sine/triangle bass with cutoff <= 310 Hz', () => {
  for (const scene of SCENES) {
    const s = createSession(scene.id, 142857);
    const bass = s.layers.find(l => l.role === 'bass')!;
    assert.ok(bass, `${scene.id} must have a bass layer`);
    assert.notEqual(bass.settings.instrumentPresetId, 'bass-acid-303', `${scene.id} must never use bass-acid-303`);
    assert.notEqual(bass.settings.instrumentPresetId, 'bass-funk-pluck', `${scene.id} must never use bass-funk-pluck`);

    const rawPatch = bass.settings.audioPatch;
    assert.ok(rawPatch, `${scene.id} bass must define audioPatch`);
    assert.ok(
      rawPatch.osc1Wave === 'sine' || rawPatch.osc1Wave === 'triangle',
      `${scene.id} bass raw osc1Wave must be sine or triangle (got ${rawPatch.osc1Wave})`,
    );
    assert.ok(
      typeof rawPatch.filterCutoff === 'number' && rawPatch.filterCutoff <= 310,
      `${scene.id} bass raw filterCutoff must be <= 310 Hz (got ${rawPatch.filterCutoff})`,
    );

    const renderedPatch = ambientPatch(bass, s, 0);
    assert.ok(
      renderedPatch.osc1Wave === 'sine' || renderedPatch.osc1Wave === 'triangle',
      `${scene.id} rendered bass osc1Wave must be sine or triangle (got ${renderedPatch.osc1Wave})`,
    );
    assert.ok(
      renderedPatch.filterCutoff <= 310,
      `${scene.id} rendered bass filterCutoff must be <= 310 Hz (got ${renderedPatch.filterCutoff})`,
    );
  }
});

test('Expanded style coverage (22/20/19/14/20), voicing/MIDI feel persistence, and loadScene instrument switching', async () => {
  assert.equal(BASS_STYLES.length, 22);
  assert.equal(CHORD_PATTERNS.length, 20);
  assert.equal(MELODY_STYLES.length, 20);
  assert.equal(DRONE_STYLES.length, 14);
  assert.equal(RHYTHM_ALGORITHMS.length, 20);
  assert.equal(VOICING_FAMILIES.length, 7);
  assert.equal(MIDI_FEEL_MODES.length, 4);

  const usedPresets = new Set<string>();
  for (const scene of SCENES) {
    const s = createSession(scene.id, 142857);
    for (const l of s.layers) {
      const active = detectActiveInstrumentPreset(l);
      assert.ok(active, `${scene.id}:${l.id} must resolve an instrument preset`);
      assert.equal(active!.id, l.settings.instrumentPresetId, `${scene.id}:${l.id} detected preset must match scene assignment`);
      usedPresets.add(active!.id);
    }
    const preview = generatePreview(s, 4);
    assert.ok(preview.notes.length > 0, `${scene.id} must generate valid notes`);
  }
  assert.ok(usedPresets.size >= 12, `Expected >= 12 distinct instrument presets across 16 scenes (got ${usedPresets.size})`);

  // Verify ALL 22 bass, 20 chord, 19 active melody, 14 drone, 20 drum styles produce valid notes in planStep()
  const composer = new JamComposer();
  const checkStyleProducesNotes = (
    layerId: string,
    label: string,
    configure: (s: ReturnType<typeof createSession>) => void,
  ) => {
    const session = createSession('subterranean-pulse', 142857);
    configure(session);
    const notes: Array<{ note: number; durationBeats: number }> = [];
    for (let step = 0; step < 64; step++) {
      for (const n of composer.planStep(step, session)) {
        if (n.layerId === layerId) notes.push(n);
      }
    }
    assert.ok(notes.length > 0, `Expected JamComposer.planStep() to emit notes for ${label}`);
    for (const n of notes) {
      assert.ok(Number.isInteger(n.note) && n.note >= 0 && n.note <= 127, `${label} note out of MIDI range: ${n.note}`);
      assert.ok(n.durationBeats > 0, `${label} durationBeats must be > 0`);
    }
  };

  for (const bs of BASS_STYLES) {
    checkStyleProducesNotes('bass', `bass:${bs}`, s => {
      const l = s.layers.find(x => x.id === 'bass')!;
      l.muted = false;
      l.settings.density = 0.8;
      l.settings.bassStyle = bs;
    });
  }
  for (const cp of CHORD_PATTERNS) {
    checkStyleProducesNotes('chords', `chords:${cp}`, s => {
      const l = s.layers.find(x => x.id === 'chords')!;
      l.muted = false;
      l.settings.density = 0.8;
      l.settings.chordPattern = cp;
    });
  }
  for (const ms of MELODY_STYLES.filter(m => m !== 'off')) {
    checkStyleProducesNotes('melody', `melody:${ms}`, s => {
      const l = s.layers.find(x => x.id === 'melody')!;
      l.muted = false;
      l.settings.density = 0.8;
      l.settings.melodyStyle = ms;
    });
  }
  for (const ds of DRONE_STYLES) {
    checkStyleProducesNotes('drone', `drone:${ds}`, s => {
      const l = s.layers.find(x => x.id === 'drone')!;
      l.muted = false;
      l.settings.density = 0.85;
      l.settings.droneStyle = ds;
    });
  }
  for (const ra of RHYTHM_ALGORITHMS) {
    checkStyleProducesNotes('kick', `drum:${ra}`, s => {
      const l = s.layers.find(x => x.id === 'kick')!;
      l.muted = false;
      l.settings.density = 0.8;
      l.settings.rhythmAlgorithm = ra;
    });
  }

  // Verify setVoicingFamily('lofiOpen') and setMidiFeel('legato') work and persist across save/validate/load
  const feelEngine = new JamEngine(createSession('velvet-rain', 142857));
  feelEngine.setVoicingFamily('power');
  feelEngine.setVoicingFamily('lofiOpen');
  assert.equal(feelEngine.getState().voicingFamily, 'lofiOpen');
  feelEngine.setMidiFeel('legato');
  assert.equal(feelEngine.getState().midiFeel, 'legato');

  const saved = validateSession(feelEngine.saveSession());
  assert.equal(saved.voicingFamily, 'lofiOpen');
  assert.equal(saved.midiFeel, 'legato');

  const restored = new JamEngine(saved);
  assert.equal(restored.getState().voicingFamily, 'lofiOpen');
  assert.equal(restored.getState().midiFeel, 'legato');
  assert.ok(restored.getPosition().chordNotes.length >= 3);

  feelEngine.undo();
  assert.equal(feelEngine.getState().midiFeel, 'human');

  // Verify loadScene genuinely switches instruments & patterns across tracks
  const engine = new JamEngine(createSession('midnight-lanterns', 142857));
  const before = Object.fromEntries(engine.getState().layers.map(l => [l.id, detectActiveInstrumentPreset(l)?.id]));
  await engine.loadScene('fog-harbor-4am');
  const after = Object.fromEntries(engine.getState().layers.map(l => [l.id, detectActiveInstrumentPreset(l)?.id]));
  let changedTracks = 0;
  for (const id of Object.keys(before)) {
    if (before[id] !== after[id]) changedTracks++;
  }
  assert.ok(changedTracks >= 7, `Expected >= 7 tracks to change instruments when switching midnight-lanterns -> fog-harbor-4am (got ${changedTracks})`);
});
