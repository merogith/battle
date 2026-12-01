// Generated opponents and the Move Tutor share the city's ordinary lessons.
// The highest move tier still validates the exact species and the singles kit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../helpers/load-engine.js';
import { ClassicSimulation } from '../../scripts/competitive/classic-simulation.mjs';

const eng = await loadEngine();
const ST = eng.window.__storyTest;

function cityRowIdx(targetCity) {
  // Return the ROW ID (ev[0]) of the target city's hub row — that is what
  // storyGateFoeMovesByCity expects (it resolves row id → city via
  // _cityIndexForStoryRow). Returning the bare array index mis-resolves cities
  // in the reordered mid-rival region (e.g. C3) to a lower stage.
  for (let ei = 0; ei <= 120; ei++) {
    let c = -1;
    try { c = ST.cityIndexFromEventIndex(ei) | 0; } catch (e) {}
    if (c === targetCity) { const row = ST.STORY_EVENTS_RAW && ST.STORY_EVENTS_RAW[ei]; return row ? (row[0] | 0) : ei; }
  }
  return 0;
}

function primeStory() {
  ST.sm.active = true;
  ST.sm.runSeed = 1;
  ST.sm._strngState = null;
  if (!ST.sm.settings) ST.sm.settings = {};
  ST.sm.settings.enabledGens = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  ST.sm.badges = 0;
}
test('the final move tier preserves a complete legal singles set', async () => {
  primeStory();
  const moves = ['Earthquake', 'Outrage', 'Stone Edge', 'Swords Dance'];
  const team = [{ name: 'Garchomp', build: { m: moves.slice() } }];
  await ST.storyGateFoeMovesByCity(team, cityRowIdx(8));
  assert.deepEqual(Array.from(team[0].build.m), moves);
});

test('an early foe with a status-only build keeps its utility and gains a legal attack', async () => {
  primeStory();
  const team = [{ name: 'Poochyena', build: { m: ['Howl'] } }];
  await ST.storyGateFoeMovesByCity(team, cityRowIdx(0));
    const [utility, attack] = team[0].build.m;
    const learn = await ST.tutorFetchLearnsetMoveNames('Poochyena');
    assert.equal(utility, 'Howl');
    assert.ok([...learn.natural, ...learn.learnt].includes(attack));
    assert.notEqual(attack, 'Snore');

    const player = ST.buildPokemon('Mew', { m: ['Splash'] });
    const foe = ST.buildPokemon(team[0].name, team[0].build);
    const session = new ClassicSimulation({
      seed: 12, playerParty: [player], foeParty: [foe], rules: { scenario: { caps: { p2: [40] } } },
    });
    session.choose('p1', { kind: 'move', slot: 0 });
    const next = session.choose('p2', { kind: 'move', slot: 1 });
    assert.ok(next.player[0].hp < player.maxHp, 'the prepared attack works from the opening turn');
});

test('generated foes use the same ordinary move lessons at every city', async () => {
  primeStory();
  const moveList = ['Toxic', 'Swords Dance', 'Outrage', 'Earthquake'];
  for (const city of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const build = { m: [...moveList] };
    const team = [{ name: 'Garchomp', build }];
    const rowId = cityRowIdx(city);
    ST.sm.eventIndex = ST.STORY_EVENTS_RAW.findIndex(row => row[0] === rowId);
    const playerPool = await ST.tutorGetStagedMovePool('Garchomp', []);
    await ST.storyGateFoeMovesByCity(team, rowId);
    assert.ok(build.m.length >= 1);
    assert.ok(build.m.every(move => playerPool.includes(move)), `City ${city}: ${build.m}`);
    assert.equal(build.m.includes('Earthquake'), city >= 5, `Earthquake, City ${city}`);
    assert.equal(build.m.includes('Outrage'), city >= 7, `Outrage, City ${city}`);
  }
});
