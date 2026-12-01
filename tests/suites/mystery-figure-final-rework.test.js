// Mystery Figure — post-HoF climax rework (2026-07, Part B).
//
// The final encounter keeps its mirror-self mechanics (HoF-snapshot team, +30%
// mult, main.mfBattle boss config) and gains:
//   • Result-branching dialogue keyed on the City-8 first encounter
//     (sm.mfEncounter1): row-67 cold-open extra line + VS-splash callback line.
//   • A third no-punishment loss option: "Accept the Loss" → sm.mfFinalResult =
//     'accepted_loss', climax marked done, endgame opens, gold untouched, and
//     the MASK STAYS ON (main.mfReveal unfired — the reveal is the prize for a
//     later Crucible-encore win, which upgrades the result to 'won').
//   • Free retreat from the pending climax on every difficulty.
//   • A result-keyed coda on the post-HoF Oak epilogue.
//
// Run: node --test tests/suites/mystery-figure-final-rework.test.js

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, installWritableStorage } from '../helpers/load-engine.js';

let W, ST, SER, mysteryRowIdx;
before(async () => {
    ({ window: W } = await loadEngine());
    installWritableStorage(W);
    ST = W.__storyTest;
    SER = ST.STORY_EVENTS_RAW;
    mysteryRowIdx = SER.findIndex(r => Array.isArray(r) && r[1] === 'Battle' && String(r[2]) === 'Mystery Figure');
    assert.ok(mysteryRowIdx >= 0, 'Mystery Figure battle row exists');
});

function seedClimaxLoss(extra = {}) {
    ST.sm = Object.assign(ST.sm, {
        active: true, badges: 8, gold: 9000, runSeed: 7, eventIndex: mysteryRowIdx,
        team: [{ name: 'Pikachu', build: { m: ['Thunderbolt'], evs: {} }, id: 'm_x' }],
        settings: { enabledGens: [1, 2, 3, 4, 5, 6, 7, 8, 9], megaOn: true, zOn: true, dynaOn: true, teraOn: true },
        storyDifficulty: 'normal', postHofMysteryClimaxDone: false, mfFinalResult: null,
        mfEncounter1: null, storyChoices: {}, storyEventsFired: {}, inventory: {},
        currentEnemyLock: null, crucibleBattleSource: null, pits: {},
        hofPartySnapshot: [{ name: 'Pikachu', build: { m: ['Thunderbolt'] } }],
    }, extra);
    return ST.sm;
}

function clearOverlays() {
    W.document.querySelectorAll('body > div[style*="position:fixed"], body > div[style*="position: fixed"]')
        .forEach(el => { try { el.remove(); } catch (e) {} });
}

function readStored(key) {
    return JSON.parse(W.localStorage.getItem(key));
}

function denyWritesTo(key) {
    const storage = W.localStorage;
    const write = storage.setItem;
    storage.setItem = (name, value) => {
        if (name === key) throw new W.DOMException('Fixture storage limit', 'QuotaExceededError');
        write(name, value);
    };
    return () => { storage.setItem = write; };
}

// ── Accept the Loss ──────────────────────────────────────────────────────────

test('accept-loss: climax resolves, endgame opens, gold untouched, mask stays on', () => {
    seedClimaxLoss();
    const goldBefore = ST.sm.gold;
    W.StoryMode.acceptMysteryLossAndContinue();
    assert.equal(ST.sm.postHofMysteryClimaxDone, true, 'climax marked done — endgame opens');
    assert.equal(ST.sm.mfFinalResult, 'accepted_loss', 'outcome recorded');
    assert.equal(ST.sm.gold, goldBefore, 'no gold penalty (unlike rival concede)');
    assert.ok(!(ST.sm.storyEventsFired || {})['main.mfReveal'],
        'main.mfReveal NOT fired — the mask stays on until a real win');
    clearOverlays();
});

test('accept-loss guard: refuses when not standing on a pending Mystery loss', () => {
    seedClimaxLoss({ postHofMysteryClimaxDone: true, mfFinalResult: 'won' });
    W.StoryMode.acceptMysteryLossAndContinue();
    assert.equal(ST.sm.mfFinalResult, 'won', 'already-resolved climax is untouched');
    clearOverlays();
});

test('a failed concession preserves the pending defeat and retry heals the party once', () => {
    const run = seedClimaxLoss({ inventory: { potion: 2 }, storyRetryInventorySnapshot: { potion: 3 } });
    run.team[0].currentHp = 0;
    assert.equal(W.StoryMode.upgrades.save(), true);
    const restoreWrites = denyWritesTo('pbs_story_save');
    try {
        W.StoryMode.acceptMysteryLossAndContinue();
        assert.equal(run.mfFinalResult, null);
        assert.equal(run.postHofMysteryClimaxDone, false);
        assert.equal(run.team[0].currentHp, 0);
        assert.equal(run.inventory.potion, 2);
        assert.equal(readStored('pbs_story_save').mfFinalResult, null);
        assert.equal(W.document.querySelector('.story-narr-root'), null);
    } finally {
        restoreWrites();
    }
    W.StoryMode.acceptMysteryLossAndContinue();
    const saved = readStored('pbs_story_save');
    assert.equal(saved.mfFinalResult, 'accepted_loss');
    assert.equal(saved.team[0].currentHp, null);
    assert.equal(saved.inventory.potion, 3);
    assert.equal(saved.gold, 9000);
    clearOverlays();
});

test('final victory saves the run before career credit and retries the same reward once', () => {
    installWritableStorage(W);
    seedClimaxLoss({ crucibleBattleSource: 'postHofMystery', atCrucible: false,
        storyEventsFired: { 'main.mfReveal': true, 'main.ending': true },
        staticDrops: {}, postgameBattleCredits: {}, storyRetryInventorySnapshot: null });
    assert.equal(W.StoryMode.upgrades.save(), true);
    const restoreWrites = denyWritesTo('pbs_story_save');
    try {
        W.StoryMode.onBattleEnd(true, 'Victory', '');
        assert.equal(readStored('pbs_story_save').mfFinalResult, null);
        assert.equal(readStored('pbs_story_save').gold, 9000);
        assert.equal(readStored('pbs_story_meta')?.achievements?.r_mystery, undefined);
        assert.ok(W.document.getElementById('story-battle-save-retry'));
    } finally {
        restoreWrites();
    }
    const restoreCareer = denyWritesTo('pbs_story_meta');
    try {
        W.document.querySelector('#story-battle-save-retry .story-victory-v2-continue').click();
        assert.equal(readStored('pbs_story_save').mfFinalResult, 'won');
        assert.equal(readStored('pbs_story_save').gold, 14000);
        assert.equal(readStored('pbs_story_save').inventory.protein, 3);
        assert.equal(readStored('pbs_story_meta')?.achievements?.r_mystery, undefined);
        assert.ok(W.document.getElementById('story-battle-save-retry'));
    } finally {
        restoreCareer();
    }
    W.document.querySelector('#story-battle-save-retry .story-victory-v2-continue').click();
    assert.equal(readStored('pbs_story_meta').achievements.r_mystery.currentRank, 1);
    assert.equal(readStored('pbs_story_meta').achievements.mystery_defeats.progress, 1);
    assert.equal(readStored('pbs_story_save').gold, 14000);
    clearOverlays();
});

test('first rematch victory grants the one-time supplies and each distinct victory counts', () => {
    installWritableStorage(W);
    const run = seedClimaxLoss({ crucibleBattleSource: 'mystery', atCrucible: true, mfFinalResult: 'accepted_loss',
        postHofMysteryClimaxDone: true, storyEventsFired: { 'main.mfReveal': true, 'main.ending': true },
        staticDrops: {}, postgameBattleCredits: {}, storyRetryInventorySnapshot: null });
    W.StoryMode.onBattleEnd(true, 'Victory', '');
    assert.equal(readStored('pbs_story_save').gold, 14000);
    assert.equal(readStored('pbs_story_meta').achievements.r_mystery.currentRank, 1);
    assert.equal(readStored('pbs_story_meta').achievements.mystery_defeats.progress, 1);
    W.StoryMode.continueRun();
    assert.equal(readStored('pbs_story_meta').achievements.mystery_defeats.progress, 1);
    run.crucibleBattleSource = 'mystery';
    W.StoryMode.onBattleEnd(true, 'Victory', '');
    assert.equal(readStored('pbs_story_save').gold, 14000);
    assert.equal(readStored('pbs_story_save').inventory.protein, 3);
    assert.equal(readStored('pbs_story_meta').achievements.mystery_defeats.progress, 2);
    clearOverlays();
});

test('Continue repairs a committed climax victory whose career write failed', () => {
    installWritableStorage(W);
    seedClimaxLoss({ version: W.__STORY_SAVE_VER, crucibleBattleSource: 'postHofMystery', atCrucible: false,
        storyEventsFired: { 'main.mfReveal': true, 'main.ending': true },
        staticDrops: {}, postgameBattleCredits: {}, storyRetryInventorySnapshot: null });
    const restoreCareer = denyWritesTo('pbs_story_meta');
    try {
        W.StoryMode.onBattleEnd(true, 'Victory', '');
        assert.equal(readStored('pbs_story_save').mfFinalResult, 'won');
        assert.equal(readStored('pbs_story_meta')?.achievements?.mystery_defeats, undefined);
        assert.ok(W.document.getElementById('story-battle-save-retry'));
    } finally {
        restoreCareer();
    }
    clearOverlays();
    W.StoryMode.continueRun();
    assert.equal(readStored('pbs_story_meta').achievements.mystery_defeats.progress, 1);
    assert.equal(readStored('pbs_story_save').gold, 14000);
    W.StoryMode.continueRun();
    assert.equal(readStored('pbs_story_meta').achievements.mystery_defeats.progress, 1);
    clearOverlays();
});

// ── Game-over UI ─────────────────────────────────────────────────────────────

test('game-over screen offers Accept the Loss only on a pending Mystery climax loss', () => {
    seedClimaxLoss();
    ST.refreshStoryGameOverRetreatUI();
    const btn = W.document.getElementById('story-gameover-btn-mystery-accept');
    assert.ok(btn, 'button exists in the game-over markup');
    assert.equal(btn.style.display, 'block', 'shown on a pending Mystery climax loss');
    assert.ok(/no cost/i.test(btn.innerHTML), 'button copy promises no cost');
    const hint = W.document.getElementById('story-gameover-center-hint');
    assert.ok(/all free/i.test(hint.textContent), 'hint spells out the free options');

    // Not shown once resolved, nor on an ordinary loss row.
    seedClimaxLoss({ postHofMysteryClimaxDone: true });
    ST.refreshStoryGameOverRetreatUI();
    assert.equal(btn.style.display, 'none', 'hidden once the climax is resolved');
    const basicRowIdx = SER.findIndex(r => Array.isArray(r) && r[1] === 'Battle' && String(r[2]) !== 'Mystery Figure');
    seedClimaxLoss({ eventIndex: basicRowIdx });
    ST.refreshStoryGameOverRetreatUI();
    assert.equal(btn.style.display, 'none', 'hidden on ordinary losses');
});

// ── Free retreat from the pending climax ─────────────────────────────────────

test('retreating from the pending climax is free on every difficulty', () => {
    seedClimaxLoss({ storyDifficulty: 'hard', gold: 8000 });
    ST.applyRetreatToCity();
    assert.equal(ST.sm.gold, 8000, 'no retreat fee on the Mystery Figure row (hard difficulty)');
    assert.ok(ST.sm.eventIndex < mysteryRowIdx, 'warped back to the last city row');
});

test('control: a non-Mystery retreat on hard difficulty still charges', () => {
    const basicRowIdx = SER.findIndex(r => Array.isArray(r) && r[1] === 'Battle' && String(r[2]) !== 'Mystery Figure');
    seedClimaxLoss({ storyDifficulty: 'hard', gold: 8000, eventIndex: basicRowIdx });
    ST.applyRetreatToCity();
    assert.ok(ST.sm.gold < 8000, 'ordinary retreats keep their fee on hard');
});

// ── Result-branching dialogue data ───────────────────────────────────────────

test('row-67 cold-open carries the trial framing and a line per first-encounter result', () => {
    const scene = ST.MYSTERY67_BY_VARIANT.classic;
    assert.ok(scene.lines.some(l => /showed me I’m wrong/.test(l)), 'the figure challenges the player’s leading choice');
    const byResult = scene.lineByFirstEncounter || {};
    for (const key of ['won', 'lost', 'declined']) {
        assert.ok(typeof byResult[key] === 'string' && byResult[key].length > 10, `callback line for '${key}'`);
    }
});

test('main.mfSpare scene: branches on the first-encounter result + default, mask never comes off', () => {
    const scene = ST.STORY_SCENES['main.mfSpare'];
    assert.ok(scene, 'main.mfSpare exists');
    const branchAct = (scene.acts || []).find(a => Array.isArray(a.branches));
    assert.ok(branchAct, 'spare scene branches');
    const keys = [...branchAct.branches.filter(b => b.when).map(b => `${b.when.key}=${b.when.eq}`)].sort();
    assert.deepEqual(keys,
        ['main.mfFirst.result=declined', 'main.mfFirst.result=lost', 'main.mfFirst.result=won'],
        'all three first-encounter results branch');
    assert.ok(branchAct.branches.some(b => !b.when), 'default branch present');
    const closure = scene.acts.find(act => act.phase === 'outro');
    assert.match(closure.lines.join(' '), /pull it down against the draft/i, 'the cap stays on in the spare scene');
    assert.ok(scene.acts.every(act => act.gallery !== 'face'), 'accepting the loss has no face reveal');
});

test('mfReveal shows the trainer and the divergent roads with per-result branches', () => {
    const scene = ST.STORY_SCENES['main.mfReveal'];
    const reveal = scene.acts.find(act => act.gallery === 'face');
    assert.match(reveal.lines.join(' '), /the face under it is yours/i);
    const branchAct = scene.acts.find(act => Array.isArray(act.branches));
    const results = [...branchAct.branches].filter(branch => branch.when?.key === 'main.mfFirst.result')
        .map(branch => branch.when.eq).sort();
    assert.deepEqual(results, ['declined', 'lost', 'won']);
    assert.ok(branchAct.branches.some(branch => !branch.when), 'default branch present');
    const turn = scene.acts.find(act => act.phase === 'turn');
    assert.match(turn.lines.join(' '), /goes into another world/i, 'starting again opens a different road');
});

test('post-HoF Oak epilogue carries a coda per final result', () => {
    const entry = ST.POSTHOF_EPILOGUE_BY_VARIANT.classic;
    assert.ok(entry.lineByFinalResult, 'coda map present');
    assert.ok(typeof entry.lineByFinalResult.won === 'string', 'won coda');
    assert.ok(typeof entry.lineByFinalResult.accepted_loss === 'string', 'accepted-loss coda');
});
