import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../helpers/load-engine.js';

const { window: game } = await loadEngine();
const story = game.__storyTest;
const weight = (format, generation = 9, extra = {}) =>
    story.storyReferenceSetWeight({ _format: format, _gen: generation, _category: 'singles', ...extra });

test('Story values compatible singles sources according to fit and age', () => {
    assert.equal(weight('ou'), weight('zu'));
    assert.ok(weight('battlestadiumsingles') > weight('ou', 4));
    assert.ok(weight('nationaldex') > weight('lc'));
    for (const format of ['1v1', 'monotype', 'nationaldexmonotype', 'almostanyability', 'balancedhackmons', 'vgc2025', '']) {
        assert.equal(weight(format), 0, format);
    }
    assert.equal(weight('ou', 9, { _category: 'doubles' }), 0);
    assert.equal(weight('ou', 9, { _illegal: true }), 0);
});

test('a form with only doubles references gets its own learned build', () => {
    const name = 'Hatterene-Gmax';
    for (let draw = 0; draw < 12; draw++) {
        const build = game.__rivalTest.makeBuild(name, { forceGimmick: 'STANDARD', storySingles: true });
        assert.ok(build?.m.length > 0);
        assert.equal(build._format, undefined);
        assert.ok(!build.m.some(move => ['Helping Hand', 'Rage Powder', 'Follow Me'].includes(move)));
    }
});
