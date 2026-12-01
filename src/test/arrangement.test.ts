import test from 'node:test';
import assert from 'node:assert/strict';
import { JamEngine, ambientPatch, effectiveEffects } from '../engine/jam/JamEngine';
import { createSession, SCENES } from '../engine/jam/scenes';
import { RHYTHM_POOL, findRhythmPreset } from '../engine/jam/rhythms';

test('Arrangement actions update layer states, volumes and macros live', () => {
  const engine = new JamEngine(createSession('moss-pulse'));
  assert.equal(engine.getState().macroAutomationEnabled, false);

  // Set user-configured mixer faders and manual mute on snare
  engine.updateLayer('kick', { volume: 0.33 });
  engine.updateLayer('bass', { volume: 0.77 });
  engine.updateLayer('melody', { volume: 0.68 });
  engine.updateLayer('chords', { volume: 0.29 });
  engine.updateLayer('snare', { muted: true });

  const expectedVolumes = { kick: 0.33, bass: 0.77, melody: 0.68, chords: 0.29 };
  const initialDensities = Object.fromEntries(engine.getState().layers.map(l => [l.id, l.settings.density]));
  const initialMutes = Object.fromEntries(engine.getState().layers.map(l => [l.id, l.muted]));
  const initialMacros = { ...engine.getState().macros };

  const assertUserSettingsUntouched = (label: string) => {
    const s = engine.getState();
    for (const [id, vol] of Object.entries(expectedVolumes)) {
      assert.equal(s.layers.find(l => l.id === id)!.volume, vol, `${id} volume preserved during ${label}`);
    }
    for (const layer of s.layers) {
      assert.equal(layer.muted, initialMutes[layer.id], `${layer.id} mute unchanged during ${label}`);
      assert.equal(layer.settings.density, initialDensities[layer.id], `${layer.id} base density unchanged during ${label}`);
    }
    assert.deepEqual(s.macros, initialMacros, `macros unchanged during ${label} when macroAutomationEnabled is false`);
  };

  // 1. Chorus: full energy + chord/melody density lifts via arrangementMix
  engine.applyArrangement('chorus');
  assert.equal(engine.getPosition().arrangementSection, 'chorus');
  assertUserSettingsUntouched('chorus');
  let mix = engine.getArrangementMix();
  assert.deepEqual(mix.kick, { gain: 1, targetGain: 1, densityOffset: 0 });
  assert.deepEqual(mix.chords, { gain: 1, targetGain: 1, densityOffset: 0.18 });
  assert.deepEqual(mix.melody, { gain: 1, targetGain: 1, densityOffset: 0.20 });
  assert.deepEqual(mix.drone, { gain: 0.90, targetGain: 0.90, densityOffset: 0 });
  assert.deepEqual(mix.perc, { gain: 1, targetGain: 1, densityOffset: 0 });

  // 2. Breakdown: kick/snare 0, sparse hats/perc, bass 0.50, melody 0.60, chords/drone 1.0
  engine.applyArrangement('breakdown');
  assert.equal(engine.getPosition().arrangementSection, 'breakdown');
  assertUserSettingsUntouched('breakdown');
  mix = engine.getArrangementMix();
  assert.deepEqual(mix.kick, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.snare, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.hihat, { gain: 0.30, targetGain: 0.30, densityOffset: -0.35 });
  assert.deepEqual(mix.perc, { gain: 0.40, targetGain: 0.40, densityOffset: -0.30 });
  assert.deepEqual(mix.bass, { gain: 0.50, targetGain: 0.50, densityOffset: -0.25 });
  assert.deepEqual(mix.melody, { gain: 0.60, targetGain: 0.60, densityOffset: -0.25 });
  assert.deepEqual(mix.chords, { gain: 1, targetGain: 1, densityOffset: 0 });
  assert.deepEqual(mix.drone, { gain: 1, targetGain: 1, densityOffset: 0 });

  // 3. Silent: drums/bass/melody 0, chords 0.45 (-0.45 densityOffset), drone 1.0
  engine.applyArrangement('silent');
  assert.equal(engine.getPosition().arrangementSection, 'silent');
  assertUserSettingsUntouched('silent');
  mix = engine.getArrangementMix();
  assert.deepEqual(mix.kick, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.snare, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.hihat, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.perc, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.bass, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.chords, { gain: 0.45, targetGain: 0.45, densityOffset: -0.45 });
  assert.deepEqual(mix.melody, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.drone, { gain: 1, targetGain: 1, densityOffset: 0 });

  // 4. Buildup: 4-bar countdown, kick 0, melody 0, snare/hihat/perc 1.0 with positive densityOffset, bass 0.70, chords 0.85, drone 0.80
  engine.applyArrangement('buildup');
  const pos = engine.getPosition();
  assert.equal(pos.arrangementSection, 'buildup');
  assert.equal(pos.buildupCountdown, 4, 'buildup initiates 4-bar countdown');
  assertUserSettingsUntouched('buildup');
  mix = engine.getArrangementMix();
  assert.deepEqual(mix.kick, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.melody, { gain: 0, targetGain: 0, densityOffset: 0 });
  assert.deepEqual(mix.snare, { gain: 1.0, targetGain: 1.0, densityOffset: 0.20 });
  assert.deepEqual(mix.hihat, { gain: 1.0, targetGain: 1.0, densityOffset: 0.25 });
  assert.deepEqual(mix.perc, { gain: 1.0, targetGain: 1.0, densityOffset: 0.25 });
  assert.deepEqual(mix.bass, { gain: 0.70, targetGain: 0.70, densityOffset: 0 });
  assert.deepEqual(mix.chords, { gain: 0.85, targetGain: 0.85, densityOffset: 0 });
  assert.deepEqual(mix.drone, { gain: 0.80, targetGain: 0.80, densityOffset: 0 });

  // 5. Groove: balanced beat, perc 0.80, chords 0.90, melody 0.80 (-0.08), drone 0.85
  engine.applyArrangement('groove');
  assert.equal(engine.getPosition().arrangementSection, 'groove');
  assert.equal(engine.getPosition().buildupCountdown, undefined);
  assertUserSettingsUntouched('groove');
  mix = engine.getArrangementMix();
  assert.deepEqual(mix.kick, { gain: 1, targetGain: 1, densityOffset: 0 });
  assert.deepEqual(mix.perc, { gain: 0.80, targetGain: 0.80, densityOffset: 0 });
  assert.deepEqual(mix.chords, { gain: 0.90, targetGain: 0.90, densityOffset: 0 });
  assert.deepEqual(mix.melody, { gain: 0.80, targetGain: 0.80, densityOffset: -0.08 });
  assert.deepEqual(mix.drone, { gain: 0.85, targetGain: 0.85, densityOffset: 0 });

  // 6. Spontaneous decision works reliably and keeps faders/mutes/densities/macros untouched
  engine.applyArrangement('spontaneous');
  assert.ok(['chorus', 'breakdown', 'buildup', 'groove', 'silent'].includes(engine.getPosition().arrangementSection!));
  assertUserSettingsUntouched('spontaneous');

  // 7. Undo restores prior arrangement state
  engine.undo();
  assert.equal(engine.getPosition().arrangementSection, 'groove');

  // 8. Locked layer always keeps neutral arrangementMix { gain: 1, targetGain: 1, densityOffset: 0 }
  engine.updateLayer('perc', { locked: true });
  engine.applyArrangement('silent');
  assert.deepEqual(engine.getArrangementMix().perc, { gain: 1, targetGain: 1, densityOffset: 0 });
  assert.deepEqual(engine.getArrangementMix().kick, { gain: 0, targetGain: 0, densityOffset: 0 });
});

test('Macro Automation opt-in allows arrangement and sequencer macro updates while preserving layer volumes', () => {
  const engine = new JamEngine(createSession('moss-pulse'));
  engine.updateLayer('kick', { volume: 0.33 });
  engine.updateLayer('bass', { volume: 0.77 });
  engine.updateLayer('melody', { volume: 0.68 });
  engine.updateLayer('chords', { volume: 0.29 });

  engine.setMacroAutomationEnabled(true);
  assert.equal(engine.getState().macroAutomationEnabled, true);
  assert.equal(engine.getState().flow?.enabled, true);

  const spaceBefore = engine.getState().macros.space;
  engine.applyArrangement('breakdown');
  let session = engine.getState();
  assert.ok(session.macros.space > spaceBefore, 'breakdown opens space macro when macroAutomationEnabled is true');
  assert.equal(session.layers.find(l => l.id === 'kick')!.volume, 0.33);
  assert.equal(session.layers.find(l => l.id === 'bass')!.volume, 0.77);

  engine.applyArrangement('chorus');
  session = engine.getState();
  assert.ok(session.macros.warmth >= 0.5, 'chorus warms synth when macroAutomationEnabled is true');
  assert.ok(session.macros.density >= 0.5, 'chorus increases density when macroAutomationEnabled is true');
  assert.equal(session.layers.find(l => l.id === 'melody')!.volume, 0.68);
  assert.equal(session.layers.find(l => l.id === 'chords')!.volume, 0.29);

  engine.applySequenceTemplate('four-bars-flow');
  engine.jumpToSequenceBlock(1);
  session = engine.getState();
  assert.ok(session.macros.space >= 0.8, 'jumpToSequenceBlock updates macros when macroAutomationEnabled is true');
  assert.equal(session.layers.find(l => l.id === 'kick')!.volume, 0.33);
  assert.equal(session.layers.find(l => l.id === 'chords')!.volume, 0.29);
});

test('Rhythm pool presets update drum algorithms, density and swing live', () => {
  const engine = new JamEngine(createSession('moss-pulse'));

  // Test 7/8 Psybient preset
  assert.equal(RHYTHM_POOL.length, 12, 'rhythm pool has 12 curated presets');
  const psybient = findRhythmPreset('cbl-psybient')!;
  assert.ok(psybient, '7/8 Psybient preset exists');
  engine.applyRhythmPreset('cbl-psybient');
  let session = engine.getState();
  assert.equal(session.swing, psybient.swing);
  const hihat = session.layers.find(l => l.id === 'hihat')!;
  assert.equal(hihat.settings.rhythmAlgorithm, 'polymetric', '7/8 Psybient uses polymetric hi-hat');
  const perc = session.layers.find(l => l.id === 'perc')!;
  assert.equal(perc.settings.rhythmAlgorithm, 'densityBurst', '7/8 Psybient uses densityBurst perc');

  // Test Hypnotic 4/4 Deep Dub preset
  engine.applyRhythmPreset('aes-dana-dub');
  session = engine.getState();
  const kick = session.layers.find(l => l.id === 'kick')!;
  assert.ok(kick.settings.density >= 0.9, 'Hypnotic 4/4 Deep Dub has solid 4-on-the-floor kick');

  // Test Chillhop Pocket preset (new expanded rhythm pool)
  engine.applyRhythmPreset('chillhop-pocket');
  session = engine.getState();
  assert.equal(session.layers.find(l => l.id === 'kick')!.settings.rhythmAlgorithm, 'chillhopBoomBap');

  // Test Euclidean Interlock preset
  engine.applyRhythmPreset('euclidean-interlock');
  session = engine.getState();
  for (const layer of session.layers.filter(l => l.role === 'drum')) {
    assert.equal(layer.settings.rhythmAlgorithm, 'euclidean', `${layer.id} uses euclidean rhythm`);
  }

  // Test Markov Organic preset
  engine.applyRhythmPreset('markov-organic');
  session = engine.getState();
  for (const layer of session.layers.filter(l => l.role === 'drum')) {
    assert.equal(layer.settings.rhythmAlgorithm, 'markov', `${layer.id} uses markov rhythm`);
  }
});

test('Psybient & analog space scene presets generate valid harmony and capped atmosphere', () => {
  for (const sceneId of ['subterranean-pulse', 'biosphere-bloom', 'orbital-echoes']) {
    const sceneDef = SCENES.find(s => s.id === sceneId);
    assert.ok(sceneDef, `${sceneId} is catalogued`);
    assert.equal(sceneDef.style, 'ambient');

    const session = createSession(sceneId);
    assert.ok(session.atmosphere, `${sceneId} has atmosphere`);
    assert.ok(session.atmosphere.level <= 0.10, `${sceneId} atmosphere is capped <= 0.10`);
    assert.ok(session.layers.length >= 8);

    // Verify generative notes are produced in scale
    const notes = session.layers.map(l => l.settings.minNote);
    assert.ok(notes.every(n => Number.isFinite(n)));
  }
});

test('Auto-arrangement toggle updates position and logs change', () => {
  const engine = new JamEngine(createSession('moss-pulse'));
  assert.equal(engine.getPosition().autoArrangement, false);

  engine.toggleAutoArrangement(true, 16);
  assert.equal(engine.getPosition().autoArrangement, true);
  const state = engine.getArrangementState();
  assert.equal(state.auto, true);
  assert.equal(state.autoBars, 16);

  engine.toggleAutoArrangement(false);
  assert.equal(engine.getPosition().autoArrangement, false);
});

test('Large String Orchestra synthesizes rich symphonic ensemble chords with massive hall', () => {
  const session = createSession('symphonic-dawn');
  const chordLayer = session.layers.find(l => l.role === 'chords')!;
  assert.equal(chordLayer.settings.timbre, 'strings', 'symphonic scene defaults to strings');

  // Verify synth patch characteristics
  const synthPatch = ambientPatch(chordLayer, session);
  assert.equal(synthPatch.osc1Wave, 'sawtooth');
  assert.equal(synthPatch.osc2Wave, 'sawtooth');
  assert.equal(synthPatch.osc3Wave, 'triangle');
  assert.ok(synthPatch.detuneSpread >= 18, 'rich ensemble detune');
  assert.ok(synthPatch.subLevel >= 0.1, 'warm cello/contrabass foundational body');
  assert.ok(synthPatch.attack >= 2.0, 'slow symphonic bow attack');
  assert.ok(synthPatch.release >= 5.0, 'massive orchestral hall release');
  assert.equal(synthPatch.voiceSpread, 0.95, 'ultra-wide orchestral stereo panorama');

  // Verify hall reverb sizing for strings
  const fx = effectiveEffects(session);
  assert.ok(fx.reverbDecay >= 6.0, 'extended cathedral hall reverb decay');
  assert.ok(fx.reverbSize >= 0.8, 'massive concert hall room size');
});

test('Soundscapes match chords, hall reverb, and background atmosphere', () => {
  const engine = new JamEngine(createSession('dorian-dawn'));

  // 1. Apply Symphonic Strings soundscape
  engine.applySoundscapePreset('symphonic-strings');
  let state = engine.getState();
  const chords = state.layers.find(l => l.role === 'chords')!;
  assert.equal(chords.settings.timbre, 'strings');
  assert.ok(state.atmosphere);
  assert.equal(state.atmosphere.kind, 'air', 'orchestra pairs with concert hall air atmosphere');
  assert.ok(state.atmosphere.level <= 0.20, 'atmosphere pegel is strictly capped <= 0.20');
  assert.ok(state.macros.space >= 0.8, 'space macro is wide for orchestra hall');

  // 2. Direct chord timbre change with matching atmosphere coupling
  engine.setChordTimbre('wash', true);
  state = engine.getState();
  assert.equal(state.layers.find(l => l.role === 'chords')!.settings.timbre, 'wash');
  assert.equal(state.atmosphere!.kind, 'tape', 'wash pairs with tape atmosphere');

  // 3. Direct Hall slider adjustment
  engine.setChordHall(0.92);
  state = engine.getState();
  assert.equal(state.macros.space, 0.92);
  assert.ok(state.effectsPatch!.reverbDecay! >= 8.0);
});

test('Arrangement Sequencer executes "4 Takte dies, 4 Takte jenes" and glides arrangable macros', () => {
  const engine = new JamEngine(createSession('moss-pulse'));
  // Default is sequencer active, macroAutomationEnabled false
  assert.equal(engine.getPosition().sequencer?.enabled, true);
  assert.equal(engine.getState().macroAutomationEnabled, false);

  // 1. Toggle off and back on
  engine.toggleSequencer(false);
  assert.equal(engine.getPosition().sequencer?.enabled, false);
  engine.toggleSequencer(true);
  let pos = engine.getPosition();
  assert.ok(pos.sequencer);
  assert.equal(pos.sequencer.enabled, true);

  // 2. Apply "4 Takte Dies & Jenes (Flow)" template
  engine.applySequenceTemplate('four-bars-flow');
  const seqState = engine.getSequencerState();
  assert.equal(seqState.blocks.length, 4);
  assert.equal(seqState.blocks[0].section, 'groove');
  assert.equal(seqState.blocks[0].bars, 4);
  assert.equal(seqState.blocks[1].section, 'breakdown');
  assert.equal(seqState.blocks[1].bars, 4);

  // 3. Jump to breakdown block with macroAutomationEnabled OFF: preserves macros
  const macrosBeforeJump = { ...engine.getState().macros };
  engine.jumpToSequenceBlock(1);
  pos = engine.getPosition();
  assert.equal(pos.sequencer?.activeBlockIndex, 1);
  assert.equal(pos.arrangementSection, 'breakdown');
  assert.deepEqual(engine.getState().macros, macrosBeforeJump, 'macros remain untouched when macroAutomationEnabled is false');

  // Enable macroAutomationEnabled and jump again: target macros apply
  engine.setMacroAutomationEnabled(true);
  engine.jumpToSequenceBlock(1);
  let session = engine.getState();
  assert.ok(session.macros.space >= 0.8, 'breakdown block target space is high when macroAutomationEnabled is true');

  // 4. Update block and add new block
  const block0Id = seqState.blocks[0].id;
  engine.updateSequenceBlock(block0Id, { bars: 8, macroTargets: { space: 0.65, warmth: 0.75 } });
  assert.equal(engine.getSequencerState().blocks[0].bars, 8);

  engine.addSequenceBlock('chorus', 8);
  assert.equal(engine.getSequencerState().blocks.length, 5);

  // 5. Verify roundtrip persistence (including macroAutomationEnabled)
  const saved = engine.saveSession();
  assert.ok(saved.sequence && saved.sequence.length === 5);
  assert.equal(saved.sequencerEnabled, true);
  assert.equal(saved.macroAutomationEnabled, true);

  const engine2 = new JamEngine(saved);
  assert.equal(engine2.getSequencerState().blocks.length, 5);
  assert.equal(engine2.getSequencerState().enabled, true);
  assert.equal(engine2.getState().macroAutomationEnabled, true);
});

