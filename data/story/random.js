/* Stable unsigned 32-bit Story random streams. Saved cursors use these exact steps. */
(function (global) {
    'use strict';
    const range = 0x100000000;
    const salt = 0x9e3779b9;

    function advance(cursor) {
        return (Math.imul(cursor, 1664525) + 1013904223) >>> 0;
    }

    function fraction(cursor) {
        return (cursor >>> 0) / range;
    }

    function worldCursor(runSeed) {
        return (runSeed ^ salt) >>> 0;
    }

    function encounterSeed(runSeed, eventIndex) {
        let hash = ((runSeed ?? 0x12345678) ^ Math.imul((eventIndex | 0) + 1, salt)) >>> 0;
        hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0;
        hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
        return (hash ^ (hash >>> 16)) >>> 0;
    }

    function create(seed) {
        let cursor = seed >>> 0;
        return () => {
            cursor = advance(cursor);
            return fraction(cursor);
        };
    }

    function parseSeed(value) {
        const text = String(value ?? '').trim();
        if (!text) return null;
        const seed = Number(text);
        return /^\d{1,10}$/.test(text) && seed < range ? seed : undefined;
    }

    global.StoryRandom = Object.freeze({ advance, fraction, worldCursor, encounterSeed, create, parseSeed });
})(globalThis);
