// PR-D: post-battle scene auto-extraction from CSV "Post-fight - ..." markers.
// Verifies the builder finds the expected key beats + the playback helper
// behaves correctly for present / missing scenes.
// Run: node --test tests/suites/story-post-scenes-v22.test.js

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadEngine } from '../helpers/load-engine.js';

const eng = await loadEngine();
const W = eng.window;
const ST = W.__storyTest;

test('STORY_POST_SCENES is built and has entries for major boss fights', () => {
    const post = ST.STORY_POST_SCENES;
    assert.ok(post, 'STORY_POST_SCENES should be exposed');
    // CSV explicitly has Post-fight markers on villain bosses, so at least
    // some boss keys should have post entries.
    const postKeys = Object.keys(post);
    assert.ok(postKeys.length >= 5, `expected >= 5 post-scenes; got ${postKeys.length}`);
    // Spot-check: villain.rocket.boss has "Post-fight - he wires you ..." in CSV.
    assert.ok(post['villain.rocket.boss'], 'villain.rocket.boss should have a post-scene');
});

test('post-scene title includes "Aftermath" suffix', () => {
    const post = ST.STORY_POST_SCENES;
    for (const key of Object.keys(post)) {
        assert.match(post[key].title, /Aftermath/i, `${key} title missing Aftermath suffix`);
    }
});

test('post-scene body is non-empty and reasonable length', () => {
    const post = ST.STORY_POST_SCENES;
    for (const key of Object.keys(post)) {
        const body = post[key].body;
        assert.ok(body && body.length > 8, `${key} body too short: "${body}"`);
        assert.ok(body.length < 1500, `${key} body suspiciously long: ${body.length} chars`);
    }
});

test('playPostBattleScene calls onDone synchronously when no post-scene exists', async () => {
    let called = false;
    const ev = [99, 'fake'];  // bogus key
    ST.playPostBattleScene('not.a.real.key', () => { called = true; });
    // Should call onDone in the same tick.
    await new Promise(r => setTimeout(r, 50));
    assert.equal(called, true, 'onDone should fire even when no post-scene exists');
});

test('playPostBattleScene returns boolean indicating whether a scene fired', () => {
    const post = ST.STORY_POST_SCENES;
    const presentKey = Object.keys(post)[0];
    const presentResult = ST.playPostBattleScene(presentKey, () => {});
    assert.equal(presentResult, true, 'should return true when post-scene exists');
    const absentResult = ST.playPostBattleScene('definitely.not.real', () => {});
    assert.equal(absentResult, false, 'should return false when no scene');
});

test('post-scene auto-extractor keeps the bundled fallback after narrative revisions load', async () => {
    const post = ST.STORY_POST_SCENES;
    const html = await readFile(new URL('../../battle.html', import.meta.url), 'utf8');
    const bundled = html.slice(html.indexOf('const STORY_SCENES = {'), html.indexOf('const STORY_POST_SCENES ='));
    const records = bundled.matchAll(/"([^"]+)": \{\s*"title": "(?:\\.|[^"\\])*",\s*"body": ("(?:\\.|[^"\\])*")/g);
    const bodies = new Map(Array.from(records, ([, key, body]) => [key, JSON.parse(body)]));
    for (const [key, { body }] of Object.entries(post)) {
        const sourceBody = bodies.get(key);
        assert.ok(sourceBody, `bundled source scene ${key} missing`);
        const marker = sourceBody.search(/Post-(fight|raid)/i);
        assert.ok(marker >= 0, `bundled source ${key} missing its aftermath marker`);
        assert.ok(sourceBody.slice(marker).includes(body), `${key} fallback differs from the bundled aftermath`);
    }
});

test('intermediate factions and raids have a concise authored consequence', () => {
    for (const tables of [ST.VILLAIN_STORY_BEATS, ST.EXTRA_STORY_BEATS]) {
        const intermediate = Object.values(tables).flatMap(track => Object.values(track))
            .filter(beat => beat.kind === 'miniBoss' || beat.kind === 'miniRaid');
        for (const beat of intermediate) {
            const scene = ST.STORY_SCENES[beat.sceneKey];
            assert.ok(scene.outro?.win?.length || (scene.winDetail && scene.winDetail.length < 160),
                `${beat.sceneKey} needs an outcome that fits the existing result screen`);
        }
    }
});

test('an intermediate raid renders its consequence inside the victory card', () => {
    const sceneKey = 'extra.cubone.miniRaid';
    ST.sm.gold = 950;
    W.__victoryInputArmMs = 0;
    ST.showVictoryOverlay('Victory', 450, false, () => {}, 'Basic Trainer', null, [], { result: { id: 'receipt-test', sceneKey } });
    const card = W.document.querySelector('[data-story-result-id="receipt-test"]');
    try {
        assert.equal(card.querySelector('.story-victory-scene').textContent, ST.STORY_SCENES[sceneKey].winDetail);
    } finally {
        card.querySelector('.story-victory-v2-continue').click();
        delete W.__victoryInputArmMs;
    }
});
