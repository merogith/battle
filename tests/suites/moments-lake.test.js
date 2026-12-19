import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const game = {};
vm.runInNewContext(readFileSync(new URL('../../data/story/moments-lake.js', import.meta.url), 'utf8'), game);
const stops = game.LakeMoments;
const handoffs = {
  5: ['seal'], 6: ['mirror'], 7: ['spool'], 8: ['lamp', 'bun', 'both'],
  9: ['line', 'ring'], 10: ['jack'], 11: ['clip', 'whistle']
};

function visit(id, prior = '', path = [], seed = 0) {
  const ctx = Object.freeze({ id, prior: Object.freeze(prior ? { [id - 1]: prior } : {}),
    seed, lead: '<script>bad()</script>', echo: '', road: '' });
  return stops[id].play(ctx, Object.freeze(path));
}

test('every Lake path is bounded, replayable and illustrated, including arrivals without earlier mail', () => {
  assert.deepEqual(Object.keys(stops), Object.keys(handoffs).slice(1));
  for (const [stop, moment] of Object.entries(stops)) {
    const id = Number(stop);
    assert.ok(moment.cue.length <= 48 && moment.title.length > 0);
    for (const seed of [0, 1, 2, 3, 0xffffffff]) {
      const results = new Set();
      for (const prior of ['', ...handoffs[id - 1]]) {
        function walk(path, previous) {
          const frame = visit(id, prior, path, seed);
          const where = [id, prior, seed, ...path].join(' ');
          assert.deepEqual(frame, visit(id, prior, path, seed), where);
          assert.ok(frame.text && frame.art && path.length <= 4, where);
          assert.notEqual(frame.art, previous, where);
          assert.doesNotMatch(frame.art, /<(?:script|svg|image|foreignObject|text)|(?:href|on\w+)=|NaN|undefined|Infinity/i, where);
          if (frame.done) {
            assert.ok(path.length >= 2 && !frame.choices, where);
            results.add(frame.done);
            return;
          }
          assert.ok(frame.choices.length && frame.choices.length <= 4, where);
          const unique = new Set();
          for (const [key, label] of frame.choices) {
            assert.match(key, /^[a-z][a-z0-9]*$/, where);
            assert.ok(label && label.length <= 28 && !unique.has(key), where);
            unique.add(key);
            walk([...path, key], frame.art);
          }
        }
        walk([], '');
      }
      assert.deepEqual(results, new Set(handoffs[id]), String(id));
    }
  }
});

test('each earlier delivery unlocks a real action, including all three market purchases', () => {
  for (let id = 6; id < 12; id++) {
    const usual = new Set(visit(id).choices.map(([key]) => key));
    for (const prior of handoffs[id - 1]) {
      assert.ok(visit(id, prior).choices.some(([key]) => !usual.has(key)), id + ' after ' + prior);
    }
  }
});

function finish(id, prior, ...path) {
  let frame = visit(id, prior);
  for (const [n, key] of path.entries()) {
    assert.ok(frame.choices.some(([k]) => k === key), id + ' missing ' + key);
    frame = visit(id, prior, path.slice(0, n + 1));
  }
  return frame.done;
}

test('a courier can carry an advantage all the way from Canopy Mile to Brasslock', () => {
  const mirror = finish(6, 'seal', 'seal', 'peel');
  const spool = finish(7, mirror, 'flash', 'follow');
  const both = finish(8, spool, 'mend', 'both');
  assert.equal(both, 'both');
  const line = finish(9, both, 'picnic', 'loosen');
  const jack = finish(10, line, 'guide', 'haul');
  assert.equal(finish(11, jack, 'jack', 'clip'), 'clip');
  assert.equal(finish(11, jack, 'jack', 'whistle'), 'whistle');
});

test('changing the wind changes the rescue throw, and a miss offers local recovery', () => {
  const a = visit(10, '', ['throw'], 0);
  const b = visit(10, '', ['throw'], 1);
  assert.notEqual(a.text, b.text);
  assert.notEqual(a.art, b.art);
  assert.equal(finish(10, '', 'throw', 'middle', 'swing', 'haul'), 'jack');
});

test('the darkroom, chase and hillside offer local clues after a mistake', () => {
  assert.equal(finish(6, '', 'light', 'middle', 'swap', 'peel'), 'mirror');
  assert.equal(finish(7, '', 'right', 'still', 'left', 'free'), 'spool');
  assert.equal(finish(11, '', 'left', 'wedge', 'raise', 'clip'), 'clip');
});

test('bait brings the diver up, light reveals a ring and the wide ring forgives wind drift', () => {
  assert.equal(finish(9, 'bun', 'bun', 'loosen'), 'line');
  assert.equal(finish(9, 'lamp', 'lamp', 'float'), 'ring');
  assert.equal(finish(10, 'ring', 'ring', 'middle', 'haul'), 'jack');
  assert.equal(finish(9, '', 'reach', 'pull', 'lift', 'loosen'), 'line');
});
