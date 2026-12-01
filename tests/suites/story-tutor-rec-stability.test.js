// A repeated visit should show the same useful changes. Already equipped moves
// belong to the current set, so they should never be offered as paid lessons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, openTutorMon } from '../helpers/load-engine.js';

const eng = await loadEngine();
const w = eng.window;
const ST = w.__storyTest;
const doc = w.document;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function moveRecRows(city, monName, build) {
  ST.sm.active = true; ST.sm.runSeed = 1; ST.sm._strngState = null;
  ST.sm.settings = { enabledGens: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
  ST.sm.badges = Math.max(0, city - 1); ST.sm.gold = 99999; ST.sm.inventory = ST.sm.inventory || {};
  let idx = 0;
  for (let ei = 0; ei <= 140; ei++) { let c = -1; try { c = ST.cityIndexFromEventIndex(ei) | 0; } catch (e) {} if (c === city) { idx = ei; break; } }
  ST.sm.eventIndex = idx;
  ST.sm.team = [{ name: monName, build }];
  await w.StoryMode.enterTutor('moves');
  await openTutorMon(doc); // screen starts all-closed — open the first mon
  for (let i = 0; i < 30; i++) { await wait(40); if (doc.querySelector('.tx-grid')) break; }
  return [...doc.getElementById('story-tutor-team').querySelectorAll('.tx-rec-row[data-card-value]')]
    .map((r) => ({ move: r.getAttribute('data-card-value'), equipped: !!r.querySelector('.tx-rec-equipped'), inert: r.getAttribute('data-disabled') === '1' }));
}

test('the same partner and budget get the same suggestions on repeat visits', async () => {
  const visit = () => moveRecRows(6, 'Garchomp', { m: ['Earthquake', 'Swords Dance'], n: 'Jolly', a: 'Rough Skin' });
  const first = await visit();
  assert.ok(first.length > 0, 'there are suggestions for the open slots');
  assert.deepEqual(await visit(), first);
});

test('strong equipped moves stay in the kit and taught upgrades are not offered again', async () => {
  const build = { m: ['Earthquake', 'Swords Dance'], n: 'Jolly', a: 'Rough Skin' };
  const rows = await moveRecRows(6, 'Garchomp', build);
  assert.ok(rows.length && rows.every(row => !row.inert && !build.m.includes(row.move)));
  assert.ok(ST.txBuildApplySetPlan(0).steps.every(step => !build.m.includes(step.replaces)));
  const next = rows[0].move;
  const after = await moveRecRows(6, 'Garchomp', { ...build, m: [...build.m, next] });
  assert.ok(after.every(row => row.move !== next));
});

test('item recommender is stable: the held item is marked, never dropped', () => {
  const mon = ST.buildPokemon('Garchomp', { n: 'Jolly', a: 'Rough Skin' });
  const pool = ['Choice Band', 'Life Orb', 'Leftovers', 'Rocky Helmet', 'Lum Berry', 'Yache Berry'];
  const withNone = ST.txItemRecsByPurpose(pool, mon, { i: '(none)' }, 'Garchomp');
  const withCB = ST.txItemRecsByPurpose(pool, mon, { i: 'Choice Band' }, 'Garchomp');
  assert.deepEqual(withCB.map((e) => e.item), withNone.map((e) => e.item),
    'the recommended item set is identical regardless of held item (stable)');
  const cb = withCB.find((e) => e.item === 'Choice Band');
  assert.ok(cb, 'a top-role held item (Choice Band) is included, not dropped');
  assert.equal(cb.equipped, true, 'the held item is marked equipped');
  assert.ok(withNone.find((e) => e.item === 'Choice Band' && !e.equipped), 'when not held it is a normal pick');
});
