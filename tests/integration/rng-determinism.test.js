import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installWritableStorage, loadEngine } from '../helpers/load-engine.js';

test('Story randomness is explicit and independent of general gameplay and presentation', async () => {
  const { window, seedRng, teardown } = await loadEngine();
  const story = window.__storyTest.sm;
  try {
    Object.assign(story, { active: true, runSeed: 0, _strngState: null });
    seedRng(481);
    const first = window.storyRngNext();
    const cursor = story._strngState;
    for (let i = 0; i < 25; i++) window.Math.random();
    window.makeBuild('Pikachu');
    assert.equal(story._strngState, cursor, 'Quick Build and UI rolls leave the saved run stream alone');
    const next = window.storyRngNext();
    assert.equal(story._strngState, window.StoryRandom.advance(cursor));
    Object.assign(story, { runSeed: 0, _strngState: null });
    assert.equal(window.storyRngNext(), first, 'manual seed zero is a real run seed');
    assert.equal(window.storyRngNext(), next);
    Object.assign(story, { runSeed: 1, _strngState: null });
    assert.notEqual(window.storyRngNext(), first);
    Object.assign(story, { runSeed: null, _strngState: null });
    assert.ok(window.storyRngNext() >= 0 && story._strngState === null);
  } finally { teardown(); }
});

test('seed parsing and unsigned cursor states preserve the save contract', async () => {
  const { window, teardown } = await loadEngine();
  try {
    const random = window.StoryRandom;
    assert.equal(random.parseSeed(''), null);
    assert.equal(random.parseSeed(' 000 '), 0);
    assert.equal(random.parseSeed('4294967295'), 0xffffffff);
    for (const invalid of ['4294967296', '-1', '1.0', '1e2', '0x10', 'text']) assert.equal(random.parseSeed(invalid), undefined);
    assert.equal(random.advance(0), 1013904223);
    assert.equal(random.advance(0xffffffff), 1012239698);
    assert.equal(random.encounterSeed(-1, 65), random.encounterSeed(0xffffffff, 65));
    assert.notEqual(random.encounterSeed(0, 65), random.encounterSeed(0, 66));
  } finally { teardown(); }
});

test('starting a new adventure rolls the story tracks from its own seed', async () => {
  const { window, seedRng, nextFloat } = await loadEngine();
  installWritableStorage(window);
  const story = window.StoryMode;
  const storyTest = window.__storyTest;
  const previousRun = { ...storyTest.sm, active: true, runSeed: 314159, _strngState: 913 };
  storyTest.sm = previousRun;
  seedRng(90210);
  const expectedRunSeed = (nextFloat() * 0x100000000) | 0;
  seedRng(90210);

  const original = window.storyRngNext;
  const draws = [];
  window.storyRngNext = () => {
    const roll = original();
    draws.push({ seed: story.state.runSeed, roll });
    return roll;
  };
  try {
    story.startNewRun();
  } finally {
    window.storyRngNext = original;
  }

  assert.equal(story.state.runSeed, expectedRunSeed);
  assert.equal(previousRun._strngState, 913, 'starting a new story leaves the previous stream untouched');
  assert.deepEqual(draws.slice(0, 2).map(draw => draw.seed), [expectedRunSeed, expectedRunSeed]);
  assert.deepEqual(
    [story.state.tracks.villain, story.state.tracks.extra],
    [storyTest.VILLAIN_TRACKS[Math.floor(draws[0].roll * storyTest.VILLAIN_TRACKS.length)],
      storyTest.EXTRA_TRACKS[Math.floor(draws[1].roll * storyTest.EXTRA_TRACKS.length)]],
  );
});

test('a timeline rematch rewinds combat rolls without rewinding world or presentation randomness', async () => {
  const { window, engine, reset, logs } = await loadEngine();
  const testStory = window.__storyTest;
  const eventIndex = testStory.STORY_EVENTS_RAW.findIndex(row => row[0] === 1);
  const rowId = testStory.STORY_EVENTS_RAW[eventIndex][0];
  const makeSlot = (name, move) => ({
    name, build: { m: [move], n: 'Hardy', a: 'None', _isShiny: false },
  });
  const run = {
    ...testStory.sm,
    active: true,
    runSeed: 65432,
    _strngState: 775,
    eventIndex,
    inventory: {},
    team: [makeSlot('Pikachu', 'Thunderbolt')],
    stats: { battlesLost: 0, rivalBattlesLost: 0 },
  };
  testStory.sm = run;

  async function firstTurn(presentationDraws) {
    reset();
    const worldCursor = run._strngState;
    await testStory.launchBattle([makeSlot('Eevee', 'Tackle')], rowId);
    assert.equal(engine.state.mode, 'story');
    assert.equal(run._strngState, worldCursor, 'battle setup leaves the world stream alone');
    const cursor = engine.state.storyBattleRng.cursor;
    for (let i = 0; i < presentationDraws; i++) window.Math.random();
    assert.equal(engine.state.storyBattleRng.cursor, cursor, 'effects cannot consume the encounter stream');
    logs.length = 0;
    await window.playTurn(0, null);
    assert.equal(run._strngState, worldCursor, 'turn resolution leaves the world stream alone');
    return {
      hp: [engine.state.pActive.currentHp, engine.state.fActive.currentHp],
      pp: [engine.state.pActive.moves[0].pp, engine.state.fActive.moves[0].pp],
      cursor: engine.state.storyBattleRng.cursor,
      logs: logs.map(entry => entry.text),
    };
  }

  const first = await firstTurn(0);
  assert.ok(first.logs.length);
  window.StoryMode.onBattleEnd(false, 'Defeat', '');
  assert.equal(engine.state.storyBattleRng, null);
  for (let i = 0; i < 8; i++) window.storyRngNext();
  assert.notEqual(run._strngState, 775);
  assert.deepEqual(await firstTurn(80), first);
});
