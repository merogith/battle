import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('saving the captive keeps the transfer mystery solvable without a weigh-slip', () => {
    const [lake, yard] = JSON.parse(readFileSync(new URL('../../data/story/adventure-middle.json', import.meta.url)));
    const rescue = lake.choices.find(choice => choice.id === 'act');
    assert.match(rescue.clue || '', /L-06/);
    assert.match(rescue.reply, /clasp/);
    assert.deepEqual(yard.secret.requires, [lake.id]);
    for (const chapter of [lake, yard]) {
        assert.match(chapter.secret.rescueText, /clasp/i);
        assert.doesNotMatch(chapter.secret.rescueText, /slip/i);
        assert.notEqual(chapter.secret.rescueText, chapter.secret.text);
    }
});
