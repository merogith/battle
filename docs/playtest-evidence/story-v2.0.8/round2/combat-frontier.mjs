// Run against a locally served release. No Story save is imported or uploaded.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://127.0.0.1:5177/dist/battle.html');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });
try {
  const context = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  await context.addInitScript(() => { window.__testHarness = true; });
  await context.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__testReady);
  const sample = await page.evaluate(() => {
    const story = window.__storyTest;
    const team = ['Pikachu', 'Eevee', 'Snorlax', 'Dragonite', 'Venusaur', 'Arcanine'].map(name => ({
      name, build: { m: ['Tackle'], n: 'Hardy', evs: {} },
    }));
    Object.assign(story.sm, { active: true, atCrucible: true, badges: 8, eventIndex: 1,
      settings: { enabledGens: [1] }, team, frontier: { active: true, currentRound: 9, currentStreak: 8, highscores: [] }, pits: {} });
    window.StoryMode.enterFrontierHub();
    // Close each normal six-mon draft before its battle begins. Allow the first
    // short draft to complete the unmodified launch from the hub's real button.
    const previous = Object.getOwnPropertyDescriptor(state, 'p2Draft');
    const button = Array.from(document.querySelectorAll('#screen-story-frontier button'))
      .find(element => element.textContent.trim() === 'Begin Round 9');
    const stop = Error('normal draft captured');
    const original = window.StoryMode.frontierStartNext;
    let short;
    window.StoryMode.frontierStartNext = (...args) => {
      try { return original(...args); } catch (error) { if (error !== stop) throw error; }
    };
    Object.defineProperty(state, 'p2Draft', { configurable: true, get: () => previous.value,
      set(value) {
        if (value.length === 6) throw stop;
        Object.defineProperty(state, 'p2Draft', previous);
        state.p2Draft = value;
        short = value.map(slot => slot.name);
      } });
    try {
      for (let seed = 1; seed <= 2000; seed++) {
        Object.assign(story.sm, { runSeed: seed, _strngState: null, crucibleBattleSource: null });
        button.click();
        if (short) return { seed, expected: short };
      }
      throw Error('Candidate scan found no short roster in this generation');
    } finally {
      if (!short) Object.defineProperty(state, 'p2Draft', previous);
      window.StoryMode.frontierStartNext = original;
    }
  });
  await page.waitForFunction(() => state.mode === 'story' && state.p2Draft?.length);
  const draft = await page.evaluate(() => ({ player: state.p1Draft.map(mon => mon.name), opponent: state.p2Draft.map(mon => mon.name) }));
  console.log(JSON.stringify({ ...sample, draft }, null, 2));
  assert.equal(draft.player.length, 6);
  assert.deepEqual(draft.opponent, sample.expected);
  assert.ok(draft.opponent.length > 0 && draft.opponent.length < 6);
} finally {
  await browser.close();
}
