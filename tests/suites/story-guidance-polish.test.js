// Source guard for the 2026-06 story-guidance polish pass.
//
// Pins three correctness facts so a future edit can't silently regress them:
//  1. The removed Pokédex-milestone reward path no longer appears in player text
//     (vouchers now come from Gym Leaders + big Casino wins — see the removal note
//     near `_storyRewardItemSummary`).
//  2. The Help modal's BAG line is Story-accurate — Story Mode has a working
//     in-battle bag, so it must not claim "No items in competitive format".
//  3. Tutorial scenes keep cues in dialogue and battle Help points to live field details.
//
// Source-level guard. Run: node --test tests/suites/story-guidance-polish.test.js

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installWritableStorage, loadEngine } from '../helpers/load-engine.js';

const HTML = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'battle.html'),
  'utf8'
);

test('removed Pokédex-milestone reward path is gone from player-facing text', () => {
  assert.ok(!/Pokédex milestone/.test(HTML),
    'no "Pokédex milestone" reward references should remain');
  assert.ok(!/dex milestones/.test(HTML),
    'no "dex milestones" reward references should remain');
});

test('Help BAG line reflects the Story-mode in-battle bag', () => {
  assert.ok(!/BAG<\/b> — No items in competitive format/.test(HTML),
    'the stale "No items in competitive format" BAG line must be replaced');
  assert.ok(HTML.includes("story ? '<dt>Bag</dt><dd>Use an item if the fight allows it."),
    'Battle Help should explain when the Story bag is available');
});

test('Help explains the current objective without stacking introductory popups', () => {
  assert.ok(!HTML.includes('🎯 Next:</b> chip'),
    'Help must not reference the removed "🎯 Next:" chip');
  assert.ok(!HTML.includes('🎯 Next chip'),
    'the welcome tip must not reference the removed "🎯 Next chip"');
  assert.match(HTML.match(/story: `<p>In each town,[^<]*/)?.[0] || '', /objective|goal|destination|action/i,
    'Help should point to the town objective');
  assert.equal(/_storyShowOneTimeTip\('(welcome|prof-overview-v3|what-is-a-gym)'/.test(HTML), false);
});

test('a passive town lead stays in the Notebook and notification history without appearing over the next action', async t => {
  const { window: W } = await loadEngine();
  installWritableStorage(W);
  const st = W.__storyTest;
  const run = st.sm;
  const showAlert = W.showGameAlert;
  const toast = W.showToast;
  const visible = [];
  W.showToast = (msg, ms, options) => {
    if (!options?.historyOnly) visible.push(msg);
    toast(msg, ms, options);
  };
  t.after(() => { st.sm = run; W.showGameAlert = showAlert; W.showToast = toast; });
  st.sm = { ...run, active: true, runSeed: 17, eventIndex: 0, flags: {}, profUsed: { 0: true },
    team: [{ id: 'm', name: 'Eevee', build: { m: ['Tackle'] } }] };
  let history = '';
  W.showGameAlert = text => { history = text; };
  for (let i = 0; i < 2; i++) assert.doesNotMatch(W.__renderCityActionsForTest(0), /^ERR:/);
  W.openNotificationHistory();
  assert.equal(history.match(/Relic Keeper/g)?.length, 1);
  assert.match(st.journalRenderHTML(), /Relic Keeper/);
  assert.doesNotMatch(visible.join(' '), /Relic Keeper/);
});

test('the returning Diviner grants the favor once and waits for an explicit retry after a refused write', async t => {
  const { window: W } = await loadEngine();
  installWritableStorage(W);
  const st = W.__storyTest;
  const run = st.sm;
  t.after(() => { st.sm = run; });
  const eventIndex = st.STORY_EVENTS_RAW.findIndex(row => row[1] === 'City' && row[2] === 'City3');
  st.sm = { ...run, active: true, runSeed: 18, eventIndex, storyCityVisit: 3, scenesShown: {}, flags: {},
    citiesArrived: { 0: true, 1: true, 2: true }, wanderByEventIdx: { [eventIndex]: { done: true } },
    storyChoices: { 'road.discovery.3': 'pass' }, team: [{ id: 'm', name: 'Eevee', build: { m: ['Tackle'] } }] };
  W.localStorage.setItem('pbs_story_meta', JSON.stringify({ tutorialsSeen: { 'tutorial-hidden-power-mentor': true } }));
  const write = W.localStorage.setItem;
  let attempts = 0;
  W.localStorage.setItem = (key, value) => {
    if (key === 'pbs_story_save' && ++attempts === 1) throw Error('Save refused');
    write(key, value);
  };
  W.StoryMode.enterCity();
  assert.equal(attempts, 1);
  assert.equal(W.document.querySelector('.story-city-arrival'), null);
  assert.ok(!st.sm.hiddenPowerChoosePending);
  W.document.querySelector('#story-battle-save-retry button').click();
  assert.equal(st.sm.hiddenPowerChoosePending, true);
  assert.equal(W.document.querySelectorAll('.story-city-arrival').length, 1);
  assert.equal(W.document.querySelector('.story-tutorial-overlay'), null);
});

test('tutorial scenes no longer carry the separate action-cue block', () => {
  // The white-dialogue + gold-cue "two block" look read as cluttered; the cue
  // was folded back into the dialogue. Guard the removal so it does not return.
  const start = HTML.indexOf('const STORY_TUTORIAL_SCENES = {');
  const end = HTML.indexOf('function _showStoryTutorialScene', start);
  assert.ok(start >= 0 && end > start, 'STORY_TUTORIAL_SCENES block must be locatable');
  const block = HTML.slice(start, end);
  assert.equal((block.match(/\bcue: '/g) || []).length, 0,
    'no scene should define a separate `cue` field');
});

test('battle Help points to live field effects', () => {
  assert.ok(HTML.includes('<summary>Read the battlefield</summary>'));
  assert.ok(HTML.includes('Open a weather or field label to see its effect and remaining turns.'));
});
