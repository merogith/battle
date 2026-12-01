// Role-anchored nature + EV-spread recommendations (Feature 3).
//
// The best-fit archetype (deterministic, highest-weight eligible) drives:
//   • the top "Recommended" nature in the Nature Rater, matching the role chip
//   • the "Recommended · <role>" spread card in the EV Trainer
// Both reuse the same _txBestArchetypeFor basis as the Fast-Build, so a mon's
// surfaced role, recommended nature, and recommended EVs always agree.
//
//   node --test tests/suites/story-tutor-nature-ev-rec.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installWritableStorage, loadEngine } from '../helpers/load-engine.js';

const eng = await loadEngine();
const w = eng.window;
const ST = w.__storyTest;

const has = (n) => ST.baseStats && ST.baseStats[n];
const PHYS_FAST = ['Garchomp', 'Dragapult', 'Weavile'].find(has); // physical, fast → sweeper-ish
const SPEC = ['Alakazam', 'Gengar', 'Chandelure'].find(has);      // special attacker

test('best-fit archetype: physical fast mon → physical nature + offense/speed EVs', () => {
  assert.ok(PHYS_FAST, 'have a physical-fast fixture');
  const ba = w._txBestArchetypeFor(PHYS_FAST, null);
  assert.ok(ba && ba.archetype, 'an archetype was chosen');
  assert.equal(ba.physical, true, 'classified physical');
  // physical natures raise Atk
  const mods = ST.natureModifiers();
  assert.equal(mods[ba.nature] && mods[ba.nature].up, 'atk', `${ba.nature} raises Atk`);
  // max_offense_speed spread → 252 Atk, 252 Spe
  assert.equal(ba.evs.atk, 252, 'Atk maxed');
  assert.equal(ba.evs.spe, 252, 'Spe maxed');
});

test('best-fit archetype is deterministic (same answer twice)', () => {
  const a = w._txBestArchetypeFor(PHYS_FAST, null);
  const b = w._txBestArchetypeFor(PHYS_FAST, null);
  assert.equal(a.nature, b.nature);
  assert.equal(a.evShape, b.evShape);
});

test('special attacker gets a special nature (raises SpA, not Atk)', () => {
  assert.ok(SPEC, 'have a special fixture');
  const ba = w._txBestArchetypeFor(SPEC, null);
  const mods = ST.natureModifiers();
  assert.equal(mods[ba.nature] && mods[ba.nature].up, 'spa', `${ba.nature} raises SpA`);
});

test('Nature Rater surfaces the role-anchored nature FIRST as "Recommended"', () => {
  const mon = { type1: 'Dragon', type2: 'Ground', stats: { atk: 130, def: 95, spa: 80, spd: 85, spe: 102 } };
  const build = { m: [], n: 'Hardy', a: 'Rough Skin' }; // Hardy = neutral, so a rec exists
  const nats = Object.keys(ST.natureModifiers());
  const recs = ST.txNatureRecsByPurpose(nats, mon, build, PHYS_FAST);
  assert.ok(recs.length, 'nature recs returned');
  assert.equal(recs[0].purpose, 'Recommended', 'first rec is the role-anchored one');
  const ba = w._txBestArchetypeFor(PHYS_FAST, mon);
  assert.equal(recs[0].nature, ba.nature, 'recommended nature matches the best-fit archetype');
});

test('EV Trainer recommended preset carries the role label + archetype spread', () => {
  const preset = w._evTrainerRecPreset(PHYS_FAST);
  assert.ok(preset && preset.id === 'rec-role', 'a recommended preset exists');
  assert.match(preset.label, /Recommended/, 'labelled Recommended');
  const ba = w._txBestArchetypeFor(PHYS_FAST, null);
  assert.deepEqual(
    { hp: preset.evs.hp | 0, atk: preset.evs.atk | 0, def: preset.evs.def | 0, spa: preset.evs.spa | 0, spd: preset.evs.spd | 0, spe: preset.evs.spe | 0 },
    { hp: ba.evs.hp | 0, atk: ba.evs.atk | 0, def: ba.evs.def | 0, spa: ba.evs.spa | 0, spd: ba.evs.spd | 0, spe: ba.evs.spe | 0 },
    'preset spread == archetype spread',
  );
});

test('the actual Huge Power build gets Attack and HP on both training surfaces', () => {
  const build = { a: 'Huge Power', m: ['Aqua Jet', 'Play Rough'] };
  const advice = w._txBestArchetypeFor('Azumarill', null, build);
  const preset = w._evTrainerRecPreset('Azumarill', build);
  assert.equal(advice.nature, 'Adamant');
  assert.equal(advice.evs.atk, 252);
  assert.equal(advice.evs.hp, 252);
  assert.equal(advice.evs.spe, 0);
  assert.deepEqual(preset.evs, advice.evs);
});

test('the recommended EV preview fits earned points early and can still fit them after full training unlocks', async () => {
  installWritableStorage(w);
  const run = ST.sm;
  const document = w.document;
  run.active = true;
  run.runSeed = 5;
  run.gold = 20000;
  run.inventory = { vitamin: 1 };
  run.settings = { enabledGens: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
  run.team = [{ id: 'partner', name: PHYS_FAST, build: { m: ['Tackle'], evs: { hp: 24 } } }];
  const eventAt = city => Array.from({ length: 141 }, (_, i) => i).find(i => ST.cityIndexFromEventIndex(i) === city);
  run.badges = 2;
  run.eventIndex = eventAt(3);
  w.StoryMode.enterEVTrainer('partner');
  const form = () => document.querySelector('[data-ev-manual="0"]');
  const recommend = () => form().querySelector('[data-ev-recommended]').click();
  const total = () => [...form().querySelectorAll('[data-ev-stat]')].reduce((sum, input) => sum + Number(input.value), 0);
  const gold = () => form().querySelector('[data-ev-manual-gold]');
  const voucher = () => form().querySelector('[data-ev-manual-voucher]');
  recommend();
  assert.equal(total(), 24);
  assert.match(gold().textContent, /1,000G/);
  assert.equal(voucher().hidden, true);
  assert.deepEqual(run.team[0].build.evs, { hp: 24 }, 'a preview never changes the saved spread');

  run.team[0].build.evs = { atk: 12, spe: 12 };
  w.StoryMode.enterEVTrainer('partner');
  recommend();
  assert.equal(gold().disabled, true, 'the saved spread costs nothing to preview');

  run.team[0].build.evs = { hp: 25 };
  w.StoryMode.enterEVTrainer('partner');
  recommend();
  assert.equal(total(), 25, 'early recommendations spend every earned EV');
  assert.equal(gold().disabled, false);

  run.badges = 6;
  run.eventIndex = eventAt(7);
  w.StoryMode.enterEVTrainer('partner');
  recommend();
  assert.equal(total(), 508);
  assert.match(gold().textContent, /5,000G/);
  assert.equal(voucher().hidden, false);
  form().querySelector('[data-ev-fit]').click();
  assert.equal(total(), 25);
  assert.match(gold().textContent, /1,000G/);
  assert.equal(voucher().hidden, true);
  w.showGameConfirm = async () => true;
  await w.StoryMode.evTrainerApplyPresetWithVitamin(0, 'rec-role');
  assert.equal(run.inventory.vitamin, undefined);
  assert.deepEqual(run.team[0].build.evs, w._evTrainerRecPreset(PHYS_FAST).evs);
  const saved = JSON.parse(w.localStorage.getItem('pbs_story_save'));
  assert.equal(saved.inventory.vitamin, undefined);
  assert.deepEqual(saved.team[0].build.evs, { ...run.team[0].build.evs });
});
