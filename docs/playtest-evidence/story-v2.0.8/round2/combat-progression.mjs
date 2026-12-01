// Node evidence collector for the 2.0.8 release. Run this file from the repository.
import { loadEngine, installWritableStorage } from '../../../../tests/helpers/load-engine.js';

const harness = await loadEngine();
const { window: game, engine } = harness;
const story = game.__storyTest;
const species = game.__rivalTest.baseStats;
const stats = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const statSpread = value => Object.fromEntries(stats.map(stat => [stat, value]));

function finalStats(name, bonus) {
  const mon = engine.buildPokemon(name, {
    m: ['Tackle'], n: 'Hardy', ivs: statSpread(31), evs: statSpread(0), bonus: statSpread(bonus),
  });
  return [mon.maxHp, ...stats.slice(1).map(stat => mon.stats[stat])];
}

try {
  for (const name of ['Garchomp', 'Shedinja']) {
    console.log(JSON.stringify({ test: 'pit', name, before: finalStats(name, 0), after: finalStats(name, 10) }));
  }
  const mechanics = { megaOn: true, zOn: true, dynaOn: true, teraOn: true };
  for (let gen = 1; gen <= 9; gen++) {
    const { rows, error } = story.simulateStoryRunTeams({ seed: 7, enabledGens: [gen], difficulty: 'normal', partySize: 1, mechanics });
    const issues = [];
    let slots = 0;
    for (const { eid, partySize, team } of rows) {
      if (partySize !== team.length) issues.push([eid, 'size', partySize, team.length]);
      if (new Set(team.map(slot => slot.name)).size !== team.length) issues.push([eid, 'duplicate']);
      for (const { name, build } of team) {
        slots++;
        if (species[name]?.gen !== gen) issues.push([eid, 'generation', name]);
        if (!build.m?.length) issues.push([eid, 'empty moves', name]);
        if (Object.values(build.evs || {}).reduce((sum, value) => sum + value, 0) > 510) issues.push([eid, 'EV total', name]);
      }
    }
    console.log(JSON.stringify({ test: 'trainers', gen, rows: rows.length, slots, error, issues }));
  }

  // Each branch gets a fresh save. The last rematch uses the completed climax save.
  for (const [source, prior] of [['mystery', 'accepted_loss'], ['postHofMystery', null], ['mystery', 'won']]) {
    if (prior !== 'won') {
      installWritableStorage(game);
      Object.assign(story.sm, {
        active: true, badges: 8, gold: 9000, runSeed: 7, eventIndex: story.STORY_EVENTS_RAW.findIndex(row => row[0] === 67),
        team: [{ name: 'Pikachu', build: { m: ['Thunderbolt'], evs: {} }, id: 'p' }],
        settings: { enabledGens: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, storyDifficulty: 'normal',
        postHofMysteryClimaxDone: prior !== null, mfEncounter1: null, storyChoices: {}, storyEventsFired: {},
        inventory: {}, currentEnemyLock: null, pits: {}, staticDrops: {}, hofPartySnapshot: [],
      });
    }
    Object.assign(story.sm, { mfFinalResult: prior, crucibleBattleSource: source });
    game.StoryMode.onBattleEnd(true, 'Victory', 'Audit');
    const earned = JSON.parse(game.localStorage.getItem('pbs_story_meta') || '{}').achievements || {};
    console.log(JSON.stringify({
      test: 'mystery', source, prior, result: story.sm.mfFinalResult, gold: story.sm.gold,
      mysterySolved: earned.r_mystery?.progress || 0, unmasker: earned.mystery_defeats?.progress || 0,
    }));
  }
  // Force only the main save to fail while leaving career/achievement storage
  // available. Control the failure after the game writes a genuine pre-battle save.
  installWritableStorage(game);
  Object.assign(story.sm, {
    mfFinalResult: null, postHofMysteryClimaxDone: false, atCrucible: false, gold: 9000,
    staticDrops: {}, inventory: {}, storyEventsFired: {}, crucibleBattleSource: 'postHofMystery',
  });
  const saved = game.StoryMode.upgrades.save();
  if (!saved) throw Error('Unable to create control save');
  const storage = game.localStorage;
  const originalWrite = storage.setItem;
  let failures = 0;
  storage.setItem = (key, value) => {
    if (key !== 'pbs_story_save') return originalWrite(key, value);
    failures++;
    throw new game.DOMException('Audit quota failure', 'QuotaExceededError');
  };
  game.StoryMode.onBattleEnd(true, 'Victory', 'Audit');
  const durable = JSON.parse(storage.getItem('pbs_story_save'));
  const earned = JSON.parse(storage.getItem('pbs_story_meta') || '{}').achievements || {};
  console.log(JSON.stringify({
    test: 'mystery save failure', failures, liveResult: story.sm.mfFinalResult, liveGold: story.sm.gold,
    savedResult: durable.mfFinalResult, savedGold: durable.gold, durableAchievement: earned.r_mystery?.progress || 0,
    retryReceipt: Boolean(game.document.getElementById('story-battle-save-retry')),
  }));
} finally {
  harness.teardown();
}
