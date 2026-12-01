// ⚡ Auto-Build — selective (cherry-pick) apply.
//
// The Battle Mentor's Auto-Build lets the player opt OUT of individual
// components (item / ability / nature / EVs) and individual suggested moves
// (keyed by target slot) before applying. Locks:
//   • the quote drops the gold + any voucher for opted-out parts
//   • a per-move opt-out drops that move's gold and re-bases the Heart-Scale waive
//   • commit applies ONLY the included work; the excluded parts are untouched
//   • opting everything out yields an empty selection (commit is a no-op)
//
//   node --test tests/suites/story-mentor-selective-build.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, installWritableStorage } from '../helpers/load-engine.js';

const eng = await loadEngine();
installWritableStorage(eng.window);
const w = eng.window;
const ST = w.__storyTest;
const doc = w.document;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function prime(city, build, gold, inventory, species = 'Garchomp') {
  ST.sm.active = true; ST.sm.runSeed = 1; ST.sm._strngState = null;
  ST.sm.settings = { enabledGens: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
  ST.sm.badges = Math.max(0, city - 1); ST.sm.gold = gold; ST.sm.inventory = inventory || {};
  let idx = 0;
  for (let ei = 0; ei <= 140; ei++) { let c = -1; try { c = ST.cityIndexFromEventIndex(ei) | 0; } catch (e) {} if (c === city) { idx = ei; break; } }
  ST.sm.eventIndex = idx;
  ST.sm.facilityIntros = {}; ST.sm.facilitiesSeen = {}; ST.sm.scenesShown = {};
  ST.sm.team = [{ name: species, build }];
  w.StoryMode.enterMentor();
  for (let i = 0; i < 40; i++) { await wait(40); if (doc.querySelector('#story-mentor-team [data-fastbuild-open], #story-mentor-team .tx-fastbuild-bar--done')) break; }
}

test('quote: opting a part out removes its gold from the total', async () => {
  await prime(7, { m: ['Tackle'], n: 'Hardy', a: 'Rough Skin', evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, 999999);
  const plan = ST.txBuildFastBuildPlan(0);
  const nature = plan.parts.find((p) => p.kind === 'nature');
  assert.ok(nature, 'nature part present at C7');
  const base = ST.txFastBuildQuote(plan, {});
  const off = ST.txFastBuildQuote(plan, { partOff: { nature: true } });
  assert.equal(off.gold, base.gold - (nature.cost | 0), 'nature gold dropped when opted out');
});

test('quote: an opted-out part does not consume its voucher', async () => {
  await prime(7, { m: ['Tackle'], n: 'Hardy', a: 'Rough Skin' }, 999999, { mint: 1 });
  const plan = ST.txBuildFastBuildPlan(0);
  if (!plan.parts.some((p) => p.kind === 'nature')) return;
  const q = ST.txFastBuildQuote(plan, { mint: true, partOff: { nature: true } });
  assert.equal(q.spend.mint, 0, 'no Mint spent on an opted-out nature');
});

test('quote: opting a move out drops its gold and re-bases the Heart-Scale waive', async () => {
  await prime(7, { m: ['Tackle'], n: 'Hardy', a: 'Rough Skin' }, 999999, { heartScale: 1 });
  const plan = ST.txBuildFastBuildPlan(0);
  assert.ok(plan.moveSteps.length >= 2, 'multiple move steps');
  // Opt out the single priciest move.
  const priciest = plan.moveSteps.slice().sort((a, b) => (b.cost | 0) - (a.cost | 0))[0];
  const base = ST.txFastBuildQuote(plan, {});
  const off = ST.txFastBuildQuote(plan, { moveOff: { [priciest.slot]: true } });
  assert.equal(off.gold, base.gold - (priciest.cost | 0), 'priciest move gold removed');
  // With that move gone, a Heart Scale now waives the *next* priciest.
  const remaining = plan.moveSteps.filter((s) => s.slot !== priciest.slot).map((s) => s.cost | 0).sort((a, b) => b - a);
  const withHs = ST.txFastBuildQuote(plan, { moveOff: { [priciest.slot]: true }, heartScale: 1 });
  assert.equal(withHs.gold, off.gold - (remaining[0] | 0), 'Heart Scale waives the next-priciest included move');
});

test('commit: applies only the included parts, leaves the rest untouched', async () => {
  await prime(7, { m: ['Tackle'], n: 'Hardy', a: 'Rough Skin', evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, 999999);
  const plan = ST.txBuildFastBuildPlan(0);
  const hasNature = plan.parts.some((p) => p.kind === 'nature');
  const hasItem = plan.parts.some((p) => p.kind === 'item');
  assert.ok(hasNature && hasItem, 'both a nature and item change are on offer');
  // Keep everything EXCEPT nature.
  const sel = ST.txFastBuildSel(); sel.open = 0;
  sel.sel = { emblemHonor: false, abilityCapsule: false, mint: false, vitamin: false, heartScale: 0, partOff: { nature: true }, moveOff: {} };
  w.showGameConfirm = async () => true;
  await ST.tutorApplyFastBuild(0);
  const b = ST.sm.team[0].build;
  assert.equal(b.n, 'Hardy', 'nature was NOT changed (opted out)');
  assert.notEqual(b.i, undefined, 'item WAS applied');
  const item = plan.parts.find((p) => p.kind === 'item');
  if (item) assert.equal(b.i, item.to, 'item set to the recommended item');
});

test('commit: an all-off selection is a no-op (no gold spent)', async () => {
  await prime(7, { m: ['Tackle'], n: 'Hardy', a: 'Rough Skin', evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, 999999);
  const plan = ST.txBuildFastBuildPlan(0);
  const partOff = {}; for (const p of plan.parts) partOff[p.kind] = true;
  const moveOff = {}; for (const s of plan.moveSteps) moveOff[s.slot] = true;
  const sel = ST.txFastBuildSel(); sel.open = 0;
  sel.sel = { emblemHonor: false, abilityCapsule: false, mint: false, vitamin: false, heartScale: 0, partOff, moveOff };
  const goldBefore = ST.sm.gold;
  let alerted = false; w.showGameAlert = () => { alerted = true; };
  w.showGameConfirm = async () => true;
  await ST.tutorApplyFastBuild(0);
  assert.equal(ST.sm.gold, goldBefore, 'no gold spent on an empty selection');
  assert.ok(alerted, 'the player is told to choose at least one change');
});

// ── Move-target re-aim: choose WHICH current move a suggestion replaces ──────

test('picker: a replacing move exposes a target dropdown of the current moves', async () => {
  // 3 strong + 1 junk ⇒ one replacing step with free targets to re-aim at.
  await prime(7, { m: ['Earthquake', 'Outrage', 'Stone Edge', 'Splash'], n: 'Adamant', a: 'Rough Skin', evs: { hp: 0, atk: 252, def: 0, spa: 0, spd: 4, spe: 252 } }, 999999);
  const doc = w.document;
  doc.querySelector('#story-mentor-team [data-fastbuild-open]').click();
  doc.querySelector('#story-mentor-team [data-fb-advanced]').click();
  doc.querySelector('#story-mentor-team [data-fb-all]')?.click();
  await wait(60);
  const selects = doc.querySelectorAll('#story-mentor-team select[data-fb-move-target]');
  assert.ok(selects.length >= 1, 'at least one target dropdown rendered for a replacing move');
  const opts = [...selects[0].options].map((o) => o.text);
  for (const mv of ['Earthquake', 'Outrage', 'Stone Edge', 'Splash']) assert.ok(opts.includes(mv), `picker lists current move ${mv}`);
});

test('re-aim: overriding moveTarget drops the chosen current move, keeps the planner default', async () => {
  await prime(7, { m: ['Earthquake', 'Outrage', 'Stone Edge', 'Splash'], n: 'Adamant', a: 'Rough Skin', evs: { hp: 0, atk: 252, def: 0, spa: 0, spd: 4, spe: 252 } }, 999999);
  const plan = ST.txBuildFastBuildPlan(0);
  const rep = plan.moveSteps.find((s) => s.replaces);
  assert.ok(rep, 'a replacing step exists');
  const before = ST.sm.team[0].build.m.slice();
  const defaultDrop = before[rep.slot]; // what the planner would have dropped
  // Re-aim onto a different current move (index 0 unless that IS the default).
  const aimAt = rep.slot === 0 ? 1 : 0;
  const chosenDrop = before[aimAt];
  const sel = ST.txFastBuildSel(); sel.open = 0;
  sel.sel = { emblemHonor: false, abilityCapsule: false, mint: false, vitamin: false, heartScale: 0, partOff: {}, moveOff: {}, moveTarget: { [rep.slot]: aimAt } };
  // keep only this one move, drop every other part/move so the assertion is clean
  for (const p of plan.parts) sel.sel.partOff[p.kind] = true;
  for (const s of plan.moveSteps) if (s.slot !== rep.slot) sel.sel.moveOff[s.slot] = true;
  w.showGameConfirm = async () => true;
  await ST.tutorApplyFastBuild(0);
  const after = ST.sm.team[0].build.m;
  assert.ok(!after.includes(chosenDrop), `the re-aimed current move (${chosenDrop}) was dropped`);
  assert.ok(after.includes(defaultDrop), `the planner's default target (${defaultDrop}) was kept`);
  assert.ok(after.includes(rep.move.split('/')[0]), 'the suggested move was taught');
  assert.equal(new Set(after).size, after.length, 'no duplicate moves after re-aim');
});

test('re-aim: an out-of-range override safely falls back to the planner slot', async () => {
  await prime(7, { m: ['Earthquake', 'Outrage', 'Stone Edge', 'Splash'], n: 'Adamant', a: 'Rough Skin', evs: { hp: 0, atk: 252, def: 0, spa: 0, spd: 4, spe: 252 } }, 999999);
  const plan = ST.txBuildFastBuildPlan(0);
  const rep = plan.moveSteps.find((s) => s.replaces);
  const before = ST.sm.team[0].build.m.slice();
  const sel = ST.txFastBuildSel(); sel.open = 0;
  sel.sel = { emblemHonor: false, abilityCapsule: false, mint: false, vitamin: false, heartScale: 0, partOff: {}, moveOff: {}, moveTarget: { [rep.slot]: 99 } };
  for (const p of plan.parts) sel.sel.partOff[p.kind] = true;
  for (const s of plan.moveSteps) if (s.slot !== rep.slot) sel.sel.moveOff[s.slot] = true;
  w.showGameConfirm = async () => true;
  await ST.tutorApplyFastBuild(0);
  const after = ST.sm.team[0].build.m;
  assert.ok(!after.includes(before[rep.slot]), 'the planner default slot was replaced (override ignored)');
  assert.equal(new Set(after).size, after.length, 'no duplicate moves');
});

test('the first Mentor action previews one affordable upgrade using an owned voucher', async () => {
  await prime(7, { m: ['Tackle'], n: 'Hardy', a: 'Rough Skin' }, 0, { heartScale: 1 });
  const host = doc.querySelector('#story-mentor-team');
  const open = host.querySelector('[data-fastbuild-open]');
  assert.match(open.textContent, /Teach .+ · 1 Heart Scale/);
  open.click();
  assert.equal(host.querySelectorAll('.tx-fb-row').length, 1);
  assert.match(host.querySelector('[data-fb-heading]').textContent, /Suggested upgrade for Garchomp/);
  assert.equal(host.querySelector('[data-fastbuild-apply]').disabled, false);
  assert.match(host.querySelector('[data-fastbuild-apply]').textContent, /Apply upgrade · 1 Heart Scale/);
  assert.ok(host.querySelector('[data-fb-advanced]'), 'full build remains available');
});

test('the Mentor keeps gold as the default payment when the lesson is affordable', async () => {
  await prime(7, { m: ['Tackle'], n: 'Hardy', a: 'Rough Skin' }, 40000, { heartScale: 1 });
  const host = doc.querySelector('#story-mentor-team');
  host.querySelector('[data-fastbuild-open]').click();
  assert.equal(host.querySelector('[data-fb-vouch="heartScale"]').checked, false);
  assert.match(host.querySelector('[data-fastbuild-apply]').textContent, /G$/);
  host.querySelector('[data-fb-vouch="heartScale"]').click();
  assert.match(host.querySelector('[data-fastbuild-apply]').textContent, /1 Heart Scale$/);
});

test('the Mentor preserves itemless Acrobatics for both empty held item representations', async () => {
  for (const i of [undefined, '(none)']) {
    await prime(7, { m: ['Acrobatics', 'Flying Press'], n: 'Adamant', a: 'Unburden', i }, 40000, {}, 'Hawlucha');
    const plan = ST.txBuildFastBuildPlan(0);
    assert.ok(plan);
    assert.equal(plan.parts.some(part => part.kind === 'item'), false);
  }
});

test('two re-aimed suggestions cannot purchase a fifth move or consume vouchers', async () => {
  await prime(7, { m: ['Tackle', 'Growl', 'Splash', 'Leer'], n: 'Adamant', a: 'Rough Skin' }, 40000, { heartScale: 1 });
  const plan = ST.txBuildFastBuildPlan(0);
  const replacing = plan.moveSteps.filter(step => step.replaces);
  assert.ok(replacing.length >= 2);
  const sel = ST.txFastBuildSel();
  sel.sel = { heartScale: 1, moveTarget: { [replacing[0].slot]: 0, [replacing[1].slot]: 0 } };
  const before = JSON.stringify(ST.sm.team[0].build);
  let alert;
  w.showGameAlert = value => { alert = value; };
  w.showGameConfirm = async () => assert.fail('conflict must be rejected before confirmation');
  await ST.tutorApplyFastBuild(0);
  assert.match(alert, /same move/);
  assert.equal(ST.sm.gold, 40000);
  assert.equal(ST.sm.inventory.heartScale, 1);
  assert.equal(JSON.stringify(ST.sm.team[0].build), before);
});

test('re-aiming away the last matching attack cannot strand a Z-Crystal', async () => {
  await prime(7, { m: ['Tackle', 'Growl', 'Splash', 'Leer'], a: 'Rough Skin', i: 'Normalium Z', gimmick: 'ZMOVE' }, 40000);
  const plan = ST.txBuildFastBuildPlan(0);
  assert.equal(plan.parts.some(part => part.kind === 'item'), false);
  const powered = plan.moveSteps.find(step => step.replaces === 'Tackle');
  if (powered) assert.equal(eng.engine.movesDB[powered.move]?.type, 'Normal', 'a replacement preserves the crystal’s attack type');
  const replacement = plan.moveSteps.find(step => step.replaces && eng.engine.movesDB[step.move]?.type !== 'Normal');
  assert.ok(replacement);
  const sel = ST.txFastBuildSel();
  sel.sel = {
    moveTarget: { [replacement.slot]: 0 },
    moveOff: Object.fromEntries(plan.moveSteps.map(step => [step.slot, step !== replacement])),
    partOff: Object.fromEntries(plan.parts.map(part => [part.kind, true])),
  };
  let alert;
  w.showGameAlert = message => { alert = message; };
  w.showGameConfirm = async () => assert.fail('broken battle form must be rejected before confirmation');
  await ST.tutorApplyFastBuild(0);
  assert.match(alert, /battle form/);
  assert.equal(ST.sm.team[0].build.m[0], 'Tackle');
  assert.equal(ST.sm.gold, 40000);
});

test('the Mentor rejects payment that changed while confirmation was open', async () => {
  await prime(7, { m: ['Tackle'], a: 'Rough Skin' }, 40000, { heartScale: 1 });
  const plan = ST.txBuildFastBuildPlan(0);
  const step = plan.moveSteps[0];
  ST.txFastBuildSel().sel = {
    heartScale: 1,
    moveOff: Object.fromEntries(plan.moveSteps.map(move => [move.slot, move !== step])),
    partOff: Object.fromEntries(plan.parts.map(part => [part.kind, true])),
  };
  let alert;
  w.showGameAlert = message => { alert = message; };
  w.showGameConfirm = async () => { delete ST.sm.inventory.heartScale; return true; };
  await ST.tutorApplyFastBuild(0);
  assert.match(alert, /payment changed/);
  assert.deepEqual(ST.sm.team[0].build.m, ['Tackle']);
  assert.equal(ST.sm.gold, 40000);
});

test('the Tutor and Mentor keep stable roles and replace the weak same-type attack', async () => {
  await prime(7, { m: ['Sand Tomb', 'Dragon Claw', 'Fire Fang', 'Swords Dance'], n: 'Adamant', a: 'Rough Skin' }, 8000);
  const tutor = ST.txBuildApplySetPlan(0);
  const mentor = ST.txBuildFastBuildPlan(0);
  const primary = mentor.moveSteps.find(step => step.replaces === 'Sand Tomb');
  assert.ok(primary, 'the weak Ground attack is a reasonable paid upgrade');
  assert.equal(eng.engine.movesDB[primary.move]?.type, 'Ground');
  assert.equal(eng.engine.movesDB[primary.move]?.cat, 'Physical');
  assert.deepEqual(mentor.moveSteps, tutor.steps);
  assert.ok(!tutor.steps.some(step => step.replaces === 'Swords Dance'), 'a usable setup slot stays');
});

test('Rest and Sleep Talk stay together, including when the player owns just Rest', async () => {
  for (const moves of [['Rest', 'Sleep Talk', 'Body Slam', 'Tackle'], ['Rest', 'Body Slam', 'Tackle', 'Growl']]) {
    await prime(7, { m: moves, n: 'Careful', a: 'Thick Fat' }, 10000, {}, 'Snorlax');
    const { moveSteps } = ST.txBuildFastBuildPlan(0);
    for (const step of moveSteps) {
      if (moves.includes('Sleep Talk')) assert.ok(!['Sleep Talk', 'Rest'].includes(step.replaces));
      if (step.move === 'Sleep Talk') assert.notEqual(step.replaces, 'Rest');
    }
  }
});

test('a workable cheap lesson takes priority over a locked or unaffordable upgrade', async () => {
  await prime(7, { m: ['Tackle'], n: 'Hardy', a: 'Rough Skin' }, 1000);
  const { moveSteps } = ST.txBuildFastBuildPlan(0);
  assert.ok(moveSteps[0]);
  assert.equal(moveSteps[0].cost, 1000);
  assert.equal(moveSteps[0].replaces, null);
  assert.equal(ST.moveTagForSpecies('Garchomp', moveSteps[0].move), 'natural');
});

test('mixed and Body Press partners train the stats their attacks use', async () => {
  const fire = { m: ['Close Combat', 'Flamethrower'], n: 'Hardy', a: 'Blaze' };
  const mixed = w._txBestArchetypeFor('Infernape', null, fire);
  assert.equal(mixed.role.mixed, true);
  assert.equal(mixed.nature, 'Hardy');
  assert.ok(mixed.evs.atk && mixed.evs.spa && mixed.evs.spe);
  assert.equal(Object.values(mixed.evs).reduce((total, value) => total + value, 0), 508);
  const steel = w._txBestArchetypeFor('Corviknight', null, { m: ['Body Press', 'Roost'], a: 'Pressure' });
  assert.equal(steel.evs.def, 252);
});
