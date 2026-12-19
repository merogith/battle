import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const host = {};
runInNewContext(readFileSync(new URL('../../data/story/moments-summit.js', import.meta.url), 'utf8'), host);
const stops = host.SummitMoments;
const endings = {
    11: ['clip', 'whistle'], 12: ['lamp', 'salt'], 13: ['cell'], 14: ['amber', 'blue'],
    15: ['seal'], 16: ['pulley', 'line'], 17: ['wait', 'follow']
};

for (let id = 12; id <= 17; id++) {
    test('Summit stop ' + id + ' is solvable from every branch and honors each handoff', () => {
        const { cue, title, play } = stops[id];
        assert.ok(title && cue && cue.length <= 48);
        for (const seed of [0, 1, 2, 16, 32, 64, 128, 0xffffffff]) {
            const normalActions = new Set();
            for (const gift of ['', ...endings[id - 1]]) {
                const ctx = Object.freeze({ id, seed, lead: '<script>test</script>',
                    prior: Object.freeze(gift ? { [id - 1]: gift } : {}), road: '', echo: '' });
                const actions = new Set();
                const outcomes = new Set();
                function visit(path, previous) {
                    const state = play(ctx, Object.freeze(path));
                    assert.deepEqual(state, play(ctx, path));
                    assert.ok(state.text && state.text.length <= 135 && state.art);
                    assert.notEqual(state.art, previous, path.join(' '));
                    assert.doesNotMatch(state.art, /<svg|<script|onload|href|undefined|NaN|Infinity/i);
                    if (state.done) {
                        assert.ok(path.length >= 2 && !state.choices);
                        outcomes.add(state.done);
                        return;
                    }
                    assert.ok(path.length < 6, path.join(' '));
                    assert.ok(state.choices.length && state.choices.length <= 4);
                    const unique = new Set();
                    for (const [action, label] of state.choices) {
                        assert.ok(label && label.length < 29);
                        assert.ok(action && !unique.has(action));
                        unique.add(action);
                        actions.add(action);
                        visit([...path, action], state.art);
                    }
                }
                visit([]);
                assert.deepEqual(outcomes, new Set(endings[id]));
                if (!gift) for (const action of actions) normalActions.add(action);
                else assert.ok([...actions].some(action => !normalActions.has(action)), gift + ' should unlock an action');
            }
        }
    });
}

test('Night mail carries both signals to the summit through actual earned actions', () => {
    for (const [gift, cargo, lens, gear, message] of [
        ['clip', 'lamp', 'amber', 'line', 'wait'],
        ['whistle', 'salt', 'blue', 'pulley', 'follow']
    ]) {
        const prior = { 11: gift };
        const route = [
            [gift, cargo],
            [cargo, 'lift'],
            ['cell', 'mr', lens],
            [lens, 'wax'],
            ['seal', gear],
            [gear, 'cross', message]
        ];
        for (const [i, actions] of route.entries()) {
            const id = 12 + i;
            const ctx = { id, seed: 0, prior, lead: 'Pip' };
            const path = [];
            for (const key of actions) {
                assert.ok(stops[id].play(ctx, path).choices.some(([option]) => option === key),
                    'Could not use ' + key + ' at stop ' + id);
                path.push(key);
            }
            const result = stops[id].play(ctx, path);
            assert.equal(result.done, [cargo, 'cell', lens, 'seal', gear, message][i]);
            prior[id] = result.done;
        }
    }
});
