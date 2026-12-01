// Story narration system — structured scenes (event arc + interaction),
// the unified anti-stacking overlay queue, structured battle outros, and
// up-next/dispatch preview parity. Guards the unification foundation so a
// later session can't silently regress it.
//
// Surface under test: window.__narrationTest (exposed only under the jsdom
// harness). See battle.html `_playSceneActs` / `_renderNarrativeOverlay` /
// `_canonTrainerForUpcomingBattle`.

import { test, before } from 'node:test';
import assert from 'node:assert';
import { loadEngine } from '../helpers/load-engine.js';

let nt, document, browserWindow;

before(async () => {
  const { window } = await loadEngine();
  browserWindow = window;
  nt = window.__narrationTest;
  document = window.document;
  const storage = new Map();
  Object.defineProperty(window, 'localStorage', { configurable: true, value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
  } });
  assert.ok(nt, 'window.__narrationTest must be exposed under the harness');
});

// ── Schema: the converted Team Rocket arc ───────────────────────────────────
test('rocket arc events carry the structured `acts` schema', () => {
  const S = nt.STORY_SCENES;
  for (const key of ['villain.rocket.event1', 'villain.rocket.event2',
                     'villain.rocket.event3', 'villain.rocket.event6',
                     'villain.rocket.ending']) {
    const sc = S[key];
    assert.ok(sc, `${key} exists`);
    assert.ok(Array.isArray(sc.acts) && sc.acts.length >= 2, `${key} has acts`);
    // Legacy flat body retained as a fallback for any unconverted path.
    assert.ok(typeof sc.body === 'string' && sc.body.length, `${key} keeps body`);
  }
});

test('rocket boss has a pre-fight arc AND a structured win outro', () => {
  const boss = nt.STORY_SCENES['villain.rocket.boss'];
  assert.ok(Array.isArray(boss.acts) && boss.acts.length, 'boss has pre-fight acts');
  assert.ok(boss.outro && Array.isArray(boss.outro.win) && boss.outro.win.length,
    'boss has outro.win');
  // The mechanic/spoiler markers stay only in the legacy body, not the acts.
  const actText = JSON.stringify(boss.acts);
  assert.ok(!/Phase 3 at 25%|CALLED IN/.test(actText),
    'pre-fight acts must not leak boss-mechanic telegraph text');
});

test('rollout complete: every scene is structured AND keeps a legacy body', () => {
  // The rollout is 100%: every scene now carries an `acts` arc, and every one
  // also retains its original flat `body`. That retained body keeps
  // _playStoryBeatScene's legacy single-overlay fallback valid for old saves or
  // any future flat scene, and locks the conversion against silent regression.
  const S = nt.STORY_SCENES;
  const keys = Object.keys(S);
  assert.ok(keys.length >= 100, `STORY_SCENES populated (${keys.length})`);
  const missingActs = keys.filter(k => !(Array.isArray(S[k].acts) && S[k].acts.length));
  assert.deepEqual(missingActs, [], `scenes missing acts: ${missingActs.join(', ')}`);
  const missingBody = keys.filter(k => !(typeof S[k].body === 'string' && S[k].body.length));
  assert.deepEqual(missingBody, [], `scenes missing a legacy body: ${missingBody.join(', ')}`);
});

// ── Branching text (cross-event callback) ───────────────────────────────────
test('event3 development branches on the event2 choice', () => {
  const dev = nt.STORY_SCENES['villain.rocket.event3'].acts
    .find(a => Array.isArray(a.branches));
  assert.ok(dev, 'event3 has a branching act');

  nt.sm = { storyChoices: { 'villain.rocket.driver': 'leaned' } };
  const leaned = nt.resolveActLines(dev).join(' ');
  assert.match(leaned, /thread pulled/i, 'leaned branch references the pulled thread');

  nt.sm = { storyChoices: { 'villain.rocket.driver': 'freed' } };
  const freed = nt.resolveActLines(dev).join(' ');
  assert.match(freed, /no thread to pull/i, 'freed branch references no thread');

  // No prior choice → the when-less default branch.
  nt.sm = { storyChoices: {} };
  const def = nt.resolveActLines(dev).join(' ');
  assert.ok(def.length && def !== leaned && def !== freed, 'default branch differs');
});

test('resolveActChoices maps a choice act onto the overlay contract', () => {
  const climax = nt.STORY_SCENES['villain.rocket.event2'].acts
    .find(a => a.choice);
  assert.ok(climax, 'event2 has a choice act');
  const choices = nt.resolveActChoices(climax);
  assert.equal(choices.length, 2, 'two options');
  for (const c of choices) {
    assert.equal(c.persistKey, 'villain.rocket.driver', 'persistKey propagated');
    assert.ok(typeof c.label === 'string' && c.label.length, 'has label');
    assert.ok(Array.isArray(c.reply) && c.reply.length, 'has reply lines');
    assert.ok(['leaned', 'freed'].includes(c.value), 'has a defined value');
  }
});

test('progress dots mark arc position, blank for single-act scenes', () => {
  assert.equal(nt.sceneProgressDots(0, 4), '●◦◦◦');
  assert.equal(nt.sceneProgressDots(2, 4), '◦◦●◦');
  assert.equal(nt.sceneProgressDots(3, 4), '◦◦◦●');
  assert.equal(nt.sceneProgressDots(0, 1), '');
});

// ── Anti-stacking overlay queue ─────────────────────────────────────────────
test('overlays serialize: a second request queues until the first dismisses', () => {
  nt.sm = { storyChoices: {} };
  assert.equal(nt.isNarrationLive(), false, 'clean stage to start');

  const ov1 = nt.renderNarrativeOverlay({ lines: ['first'], onDone: () => {} });
  assert.equal(ov1.parentNode, document.body, 'first overlay mounts immediately');
  assert.equal(nt.isNarrationLive(), true);
  assert.equal(nt.narrationQueueDepth(), 0);

  const ov2 = nt.renderNarrativeOverlay({ lines: ['second'], onDone: () => {} });
  assert.equal(ov2.parentNode, null, 'second overlay is NOT mounted (queued)');
  assert.equal(nt.narrationQueueDepth(), 1, 'second overlay is queued');

  // Dismiss the first → the second flushes in.
  ov1.querySelector('button[data-narr-continue="1"]').click();
  assert.equal(ov1.parentNode, null, 'first overlay removed on dismiss');
  assert.equal(ov2.parentNode, document.body, 'queued overlay mounted after dismiss');
  assert.equal(nt.narrationQueueDepth(), 0);

  ov2.querySelector('button[data-narr-continue="1"]').click();
  assert.equal(nt.isNarrationLive(), false, 'stage clear after both dismiss');
});

// ── Interactive choice persistence ──────────────────────────────────────────
test('picking a choice persists to sm.storyChoices for later callbacks', () => {
  nt.sm = { storyChoices: {} };
  const climax = nt.STORY_SCENES['villain.rocket.event2'].acts.find(a => a.choice);
  const choices = nt.resolveActChoices(climax);

  let doneFired = false;
  const ov = nt.renderNarrativeOverlay({
    lines: ['situation'], choices, metaKey: null, onDone: () => { doneFired = true; },
  });
  // Pick option 0 ("leaned").
  ov.querySelector('button[data-narr-choice-idx="0"]').click();
  assert.equal(nt.sm.storyChoices['villain.rocket.driver'], 'leaned',
    'choice value persisted under the act persistKey');

  // After a pick the choice row is replaced by a single Continue.
  const cont = ov.querySelector('button[data-narr-continue="1"]');
  assert.ok(cont, 'continue button replaces the choice row after a pick');
  cont.click();
  assert.equal(doneFired, true, 'onDone fires after the reply is dismissed');
  assert.equal(nt.isNarrationLive(), false);
});

test('an interrupted paid or declined toll resumes its saved reply and never charges again', () => {
  const paid = nt.STORY_SCENES['villain.rocket.battle1'].acts.find(act => act.choice).choice.options[0];
  for (const { startingGold, afterPick, reply, skip } of [
    { startingGold: 300, afterPick: 0, reply: paid.reply[0], skip: true },
    { startingGold: 900, afterPick: 600, reply: paid.reply[0], skip: true },
    { startingGold: 299, afterPick: 299, reply: paid.lockedReply[0], skip: undefined },
    { startingGold: 0, afterPick: 0, reply: paid.lockedReply[0], skip: undefined },
  ]) {
    nt.sm = { eventIndex: 20, storyChoices: {}, scenesShown: {}, flags: {}, gold: startingGold };
    let finished = false;
    nt.playStoryBeatScene('villain.rocket.battle1', () => { finished = true; });
    document.querySelector('.story-narr-root [data-narr-continue]').click();
    document.querySelector('.story-narr-root [data-narr-choice-idx="0"]').click();
    assert.ok(document.querySelector('.story-narr-root [data-narr-body]').textContent.includes(reply));
    assert.equal(nt.sm.gold, afterPick);
    assert.equal(nt.sm.flags['mgSkipBattle:20'], skip);
    const expectedJournal = skip ? 'Pay to pass' : 'Could not pay 300G. The grunts challenged you.';
    assert.ok(browserWindow._journalRenderHTML().includes(expectedJournal));
    assert.equal(finished, false);

    const saved = JSON.stringify(nt.sm);
    for (const legacy of [false, true]) {
      nt.narrationForceClear();
      nt.sm = JSON.parse(saved);
      nt.sm.gold += 1200;
      if (legacy) delete nt.sm.storyChoices['rocket.battle1.toll:locked'];
      assert.ok(browserWindow._journalRenderHTML().includes(expectedJournal));
      finished = false;
      nt.playStoryBeatScene('villain.rocket.battle1', () => { finished = true; });
      const resumed = document.querySelector('.story-narr-root');
      assert.equal(resumed.querySelector('[data-narr-choice-idx]'), null);
      assert.ok(resumed.querySelector('[data-narr-body]').textContent.includes(reply));
      resumed.querySelector('[data-narr-continue]').click();
      assert.equal(nt.sm.gold, afterPick + 1200);
      assert.equal(nt.sm.flags['mgSkipBattle:20'], skip);
      assert.equal(finished, true);
    }
  }
});

test('either Road 4 reply gives one Heart Scale and resumes as narration', () => {
  for (const answer of [0, 1]) {
    nt.sm = { eventIndex: 25, inventory: { heartScale: 2 }, storyChoices: {}, scenesShown: {}, flags: {} };
    nt.playStoryBeatScene('main.event3', () => {});
    for (let i = 0; i < 2; i++) document.querySelector('.story-narr-root [data-narr-continue]').click();
    const choice = document.querySelector('.story-narr-root');
    const plate = choice.querySelector('.story-dialog-nameplate');
    assert.ok(plate.hidden);
    choice.querySelector(`[data-narr-choice-idx="${answer}"]`).click();
    assert.ok(plate.hidden);
    assert.match(choice.querySelector('[data-narr-body]').textContent, /Received a Heart Scale/);
    assert.equal(nt.sm.inventory.heartScale, 3);
    const saved = JSON.stringify(nt.sm);
    nt.narrationForceClear();
    nt.sm = JSON.parse(saved);
    nt.playStoryBeatScene('main.event3', () => {});
    assert.equal(document.querySelector('.story-narr-root [data-narr-choice-idx]'), null);
    assert.equal(nt.sm.inventory.heartScale, 3);
    document.querySelector('.story-narr-root [data-narr-continue]').click();
  }
});

test('a legacy Road 4 choice receives the missing gift once across subsequent loads', () => {
  const story = browserWindow.__storyTest;
  const saveKey = 'pbs_story_save';
  const currentRun = nt.sm;
  const previousBytes = browserWindow.localStorage.getItem(saveKey);
  const legacy = {
    version: browserWindow.__STORY_SAVE_VER, active: true, storyLine: 'classic', eventIndex: 25, badges: 3,
    team: [], inventory: { heartScale: 2 }, flags: {}, storyChoices: { 'main.stranger.ask': 'silent' },
    settings: { enabledGens: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  };
  try {
    nt.sm = { ...currentRun };
    browserWindow.localStorage.setItem(saveKey, JSON.stringify(legacy));
    assert.equal(story.loadSaveForTest(), true);
    assert.equal(nt.sm.inventory.heartScale, 3);
    assert.equal(nt.sm.flags['main.stranger.scale'], true);
    browserWindow.localStorage.setItem(saveKey, JSON.stringify({
      ...legacy, inventory: { heartScale: 2 }, flags: nt.sm.flags,
    }));
    assert.equal(story.loadSaveForTest(), true);
    assert.equal(nt.sm.inventory.heartScale, 2, 'spending the gift does not make it reappear');
  } finally {
    nt.sm = currentRun;
    if (previousBytes === null) browserWindow.localStorage.removeItem(saveKey);
    else browserWindow.localStorage.setItem(saveKey, previousBytes);
  }
});

test('the masked trainer’s first and repeat meetings have their own Journal entries', () => {
  const eventIndex = nt.STORY_EVENTS_RAW.findIndex(row => row[0] === 55);
  nt.sm = {
    ...nt.sm, active: true, eventIndex, badges: 8, storyChoices: {}, scenesShown: {},
    mfEncounter1: null, citiesArrived: { 8: true }, roadDiscoveriesEnabled: false,
  };
  const walkPast = () => {
    browserWindow.__storyTest.mfFirstApproach();
    const choiceSelector = '.story-narr-root [data-narr-choice-idx="1"]';
    for (let i = 0; i < 3 && !document.querySelector(choiceSelector); i++) {
      document.querySelector('.story-narr-root [data-narr-continue]').click();
    }
    document.querySelector(choiceSelector).click();
    document.querySelector('.story-narr-root [data-narr-continue]').click();
    nt.narrationForceClear();
  };

  walkPast();
  let journal = browserWindow._journalRenderHTML();
  assert.match(journal, /The Figure at the Edge.*Who are you to sort anyone\?/s);
  assert.doesNotMatch(journal, /Still at the Edge/);
  walkPast();
  nt.sm = JSON.parse(JSON.stringify(nt.sm));
  journal = browserWindow._journalRenderHTML();
  assert.match(journal, /The Figure at the Edge.*Who are you to sort anyone\?/s);
  assert.match(journal, /Still at the Edge.*Not today/s);
  assert.equal(nt.sm.storyChoices['main.mfFirst.approach'], 'walk');
});

test('a mini-game lead-in saved without a result still plays, and a completed game does not pay twice', async () => {
  const key = 'main.event2';
  const lastAct = nt.STORY_SCENES[key].acts.length - 1;
  const marks = Object.fromEntries(Array.from({ length: lastAct + 1 }, (_, index) => [`beat-${key}-${index}`, true]));
  nt.sm = { eventIndex: 20, storyChoices: {}, scenesShown: marks, flags: {}, gold: 800 };
  const games = browserWindow.StoryMiniGames;
  const play = games.playAndApply;
  let launches = 0;
  games.playAndApply = (spec, opts) => {
    launches++;
    return play(spec, { ...opts, forceOutcome: 'win' });
  };
  try {
    const finished = new Promise(resolve => nt.playStoryBeatScene(key, resolve));
    const begin = document.querySelector('.story-narr-root [data-narr-continue]');
    assert.ok(begin, 'A legacy marker without an outcome keeps the mini-game available');
    begin.click();
    await finished;
    assert.equal(nt.sm.storyChoices['main.echo'], 'win');
    assert.equal(nt.sm.flags['main.echo.heard'], true);
    assert.equal(launches, 1);
    nt.sm = JSON.parse(JSON.stringify(nt.sm));
    await new Promise(resolve => nt.playStoryBeatScene(key, resolve));
    assert.equal(launches, 1, 'A completed game resumes at the next act');
  } finally {
    games.playAndApply = play;
  }
});

test('focus stays in narration and returns to the opener after dismissal', () => {
  nt.sm = { storyChoices: {} };
  const opening = document.createElement('button');
  opening.className = 'settings-btn';
  document.querySelector('#game-stage').append(opening);
  opening.focus();
  const overlay = nt.renderNarrativeOverlay({ nameplate: 'Night watch', lines: ['A lamp flickers.'], typewriter: false });
  assert.equal(overlay.getAttribute('role'), 'dialog');
  assert.equal(overlay.getAttribute('aria-modal'), 'true');
  assert.equal(document.activeElement, overlay);
  assert.equal(opening.hasAttribute('inert'), true);
  document.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  assert.equal(document.activeElement, overlay.querySelector('[data-narr-continue]'));
  document.dispatchEvent(new browserWindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(overlay.isConnected, false);
  assert.equal(opening.hasAttribute('inert'), false);
  assert.equal(document.activeElement, opening);
  opening.remove();
});

test('Story text reveal Off wins over an authored typewriter cue', async () => {
  const field = document.querySelector('#sw-story-typewriter');
  field.checked = false;
  field.dispatchEvent(new browserWindow.Event('change'));
  const text = 'An entire line should remain visible while the cinematic mounts.';
  const overlay = nt.renderNarrativeOverlay({ lines: [text], typewriter: true });
  await new Promise(resolve => browserWindow.requestAnimationFrame(resolve));
  assert.equal(overlay.querySelector('[data-narr-body]').textContent, text);
  overlay.querySelector('[data-narr-continue]').click();
  assert.equal(overlay.isConnected, false);
  field.checked = true;
  field.dispatchEvent(new browserWindow.Event('change'));
});

// ── Structured battle outro ─────────────────────────────────────────────────
test('playPostBattleScene prefers the structured outro.win', () => {
  nt.sm = { storyChoices: {} };
  let done = false;
  const fired = nt.playPostBattleScene('villain.rocket.boss', () => { done = true; });
  assert.equal(fired, true, 'structured outro fired');
  const ov = document.querySelector('button[data-narr-continue="1"]');
  assert.ok(ov, 'an outro overlay mounted');
  // The aftermath text comes from outro.win, not the regex-scraped body.
  const body = document.querySelector('[data-narr-body="1"]');
  assert.match(body.textContent, /Cleanup money/i, 'outro renders authored aftermath');
  ov.click();
  assert.equal(done, true, 'outro onDone fires on dismiss');
});

// ── Preview/dispatch parity (the up-next desync fix) ─────────────────────────
test('BEAT_CANON_TRAINER maps the rocket boss to Giovanni', () => {
  assert.equal(nt.BEAT_CANON_TRAINER['villain.rocket.boss'], 'Giovanni');
});

test('up-next previews the canon boss the dispatcher will actually swap in', () => {
  const RAW = nt.STORY_EVENTS_RAW;
  let road7Battle = -1;
  for (let i = 0; i < RAW.length; i++) {
    if (nt.roadForArrayIdx(i) === 'road7' && RAW[i][1] === 'Battle') { road7Battle = i; break; }
  }
  assert.ok(road7Battle >= 0, 'found a road7 battle row');

  // Stand on road 7 with the rocket arc active. Forward-spill hosts the EARLIEST
  // unfired inject, so to isolate the villain boss we mark every earlier inject
  // (rocket battle1/battle2/miniBoss + main battle1/battle2) as already spent —
  // the realistic state once the player has worked roads 4–6. The boss is then
  // the only remaining inject at the road7 route row.
  const ordOf = (anchor) => { const m = /^road([1-8])$/.exec(String(anchor || '')); return m ? +m[1] : (anchor === 'league' ? 9 : 0); };
  const firedInjects = {};
  for (const tbl of [nt.MAIN_STORY_BEATS, nt.VILLAIN_STORY_BEATS.rocket]) {
    for (const slot of Object.values(tbl)) {
      if (!slot || !/^(battle|miniBoss|boss|miniRaid|raid)$/.test(slot.kind || '')) continue;
      if (slot.sceneKey === 'villain.rocket.boss') continue;
      if (ordOf(slot.roadAnchor) <= 7) firedInjects[slot.sceneKey] = true;
    }
  }
  nt.sm = {
    tracks: { villain: 'rocket', extra: null },
    storyEventsFired: firedInjects,
    eventIndex: road7Battle,
    trainerAssignments: {},
  };
  const beat = nt.activeBattleBeatForCurrentRow();
  assert.equal(beat && beat.sceneKey, 'villain.rocket.boss',
    'rocket boss is the active battle beat');
  assert.equal(nt.canonTrainerForUpcomingBattle(), 'Giovanni',
    'canon resolver matches the dispatcher override');

  const up = nt.storyEventRowToUpNext(RAW[road7Battle]);
  assert.ok(up && /Giovanni/.test(up.text),
    `up-next should preview Giovanni, got: ${up && up.text}`);
});

test('canonTrainerForUpcomingBattle returns null when no boss beat is active', () => {
  nt.sm = { tracks: { villain: null, extra: null }, storyEventsFired: {}, eventIndex: 0 };
  assert.equal(nt.canonTrainerForUpcomingBattle(), null);
});

// ── Converted villain arcs (rollout) ────────────────────────────────────────
const CONVERTED_VILLAIN = ['rocket', 'magma', 'aqua', 'galactic', 'plasma', 'flare',
                          'skull', 'yell', 'macroCosmos', 'star'];
// All ten villain arcs are now fully structured: every event1..6 + ending + the
// three battles (battle1/battle2/miniBoss) + boss carry an `acts` arc.
const FULLY_CONVERTED = CONVERTED_VILLAIN;

test('fully converted arcs have event1-6 arcs', () => {
  const S = nt.STORY_SCENES;
  for (const track of FULLY_CONVERTED) {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const sc = S[`villain.${track}.event${n}`];
      assert.ok(sc && Array.isArray(sc.acts) && sc.acts.length,
        `villain.${track}.event${n} has acts`);
    }
  }
});

test('every converted arc has an ending arc + a boss with outro.win', () => {
  const S = nt.STORY_SCENES;
  for (const track of CONVERTED_VILLAIN) {
    const ending = S[`villain.${track}.ending`];
    assert.ok(ending && Array.isArray(ending.acts) && ending.acts.length,
      `villain.${track}.ending has acts`);
    const boss = S[`villain.${track}.boss`];
    assert.ok(boss && boss.outro && Array.isArray(boss.outro.win) && boss.outro.win.length,
      `villain.${track}.boss has outro.win`);
  }
});

test('every villain mid-battle (battle1/battle2/miniBoss) is structured', () => {
  const S = nt.STORY_SCENES;
  for (const track of CONVERTED_VILLAIN) {
    for (const beat of ['battle1', 'battle2', 'miniBoss']) {
      const sc = S[`villain.${track}.${beat}`];
      assert.ok(sc && Array.isArray(sc.acts) && sc.acts.length,
        `villain.${track}.${beat} has acts`);
      // Pre-fight acts must not leak roster meta or in-battle mechanic text.
      const text = sc.acts.flatMap(a => a.lines || []).join(' ');
      assert.ok(!/\bLead -|Phase (change|mechanic)|Field (locked|mechanic)|\bHP -|\+1 priority/i.test(text),
        `villain.${track}.${beat} acts are clean of roster/mechanic meta`);
    }
  }
});

test('each converted arc has exactly one persisted choice with a unique key', () => {
  const S = nt.STORY_SCENES;
  const seenKeys = new Set();
  for (const track of CONVERTED_VILLAIN) {
    let choiceCount = 0;
    let persistKey = null;
    for (const n of [1, 2, 3, 4, 5, 6]) {
      for (const act of (S[`villain.${track}.event${n}`].acts || [])) {
        // Count only the CANONICAL choice — framing-injected flavor choices
        // (tagged flavor:true) are a separate, no-payoff modernization layer.
        if (act.choice && !act.choice.flavor) { choiceCount++; persistKey = act.choice.persistKey; }
      }
    }
    assert.equal(choiceCount, 1, `villain.${track} has exactly one canonical choice`);
    assert.ok(persistKey && persistKey.startsWith(`villain.${track}.`),
      `villain.${track} choice key is namespaced`);
    assert.ok(!seenKeys.has(persistKey), `persistKey ${persistKey} is unique`);
    seenKeys.add(persistKey);
  }
});

test('arc choices drive a later branch payoff (magma / aqua / galactic)', () => {
  const S = nt.STORY_SCENES;
  // magma.water → event4 development branch reacts to "took".
  const magmaDev = S['villain.magma.event4'].acts.find(a => a.branches);
  nt.sm = { storyChoices: { 'villain.magma.water': 'took' } };
  assert.match(nt.resolveActLines(magmaDev).join(' '), /can't take this too/i);
  nt.sm = { storyChoices: {} };
  const magmaDefault = nt.resolveActLines(magmaDev).join(' ');
  assert.ok(magmaDefault.length && !/can't take this too/i.test(magmaDefault));

  // aqua.chart → event4 intro branch reacts to "warned".
  const aquaIntro = S['villain.aqua.event4'].acts.find(a => a.branches);
  nt.sm = { storyChoices: { 'villain.aqua.chart': 'warned' } };
  assert.match(nt.resolveActLines(aquaIntro).join(' '), /the one you warned/i);

  // galactic.keeper → ending branch distinguishes stayed vs told.
  const galDev = S['villain.galactic.ending'].acts.find(a => a.branches);
  nt.sm = { storyChoices: { 'villain.galactic.keeper': 'stayed' } };
  const stayed = nt.resolveActLines(galDev).join(' ');
  nt.sm = { storyChoices: { 'villain.galactic.keeper': 'told' } };
  const told = nt.resolveActLines(galDev).join(' ');
  assert.ok(stayed.length && told.length && stayed !== told,
    'galactic ending branches differ by keeper choice');
});

test('converted arc endings branch on their arc choice', () => {
  const S = nt.STORY_SCENES;
  const cases = [
    { key: 'villain.plasma.ending',      choice: 'villain.plasma.n',           a: 'uncaged',    b: 'ball' },
    { key: 'villain.flare.ending',       choice: 'villain.flare.sticker',      a: 'kept',       b: 'peeled' },
    { key: 'villain.skull.ending',       choice: 'villain.skull.kids',         a: 'gave',       b: 'straight' },
    { key: 'villain.yell.ending',        choice: 'villain.yell.proof',         a: 'leaked',     b: 'marnie' },
    { key: 'villain.macroCosmos.ending', choice: 'villain.macroCosmos.drone',  a: 'smashed',    b: 'ignored' },
    { key: 'villain.star.ending',        choice: 'villain.star.bullies',       a: 'confronted', b: 'walked' },
  ];
  for (const c of cases) {
    const branchAct = S[c.key].acts.find(a => a.branches);
    assert.ok(branchAct, `${c.key} has a branching act`);
    nt.sm = { storyChoices: { [c.choice]: c.a } };
    const a = nt.resolveActLines(branchAct).join(' ');
    nt.sm = { storyChoices: { [c.choice]: c.b } };
    const b = nt.resolveActLines(branchAct).join(' ');
    nt.sm = { storyChoices: {} };
    const def = nt.resolveActLines(branchAct).join(' ');
    assert.ok(a.length && b.length && a !== b, `${c.key}: branches differ`);
    assert.ok(def.length, `${c.key}: has a default branch`);
  }
});

// ── Main spine (the loop / Mystery Figure) ──────────────────────────────────
const MAIN_SCENES = ['event1', 'event2', 'event3', 'battle1', 'event4', 'battle2',
                     'event5', 'event6', 'event7', 'event8', 'event9', 'mfBattle',
                     'mfReveal', 'ending'];

test('every main-spine scene is structured', () => {
  const S = nt.STORY_SCENES;
  for (const k of MAIN_SCENES) {
    const sc = S[`main.${k}`];
    assert.ok(sc && Array.isArray(sc.acts) && sc.acts.length, `main.${k} has acts`);
  }
});

test('main-spine battles carry a win outro; the reveal is a full multi-act build', () => {
  const S = nt.STORY_SCENES;
  for (const k of ['battle1', 'battle2', 'mfBattle']) {
    const o = S[`main.${k}`].outro;
    assert.ok(o && Array.isArray(o.win) && o.win.length, `main.${k} has outro.win`);
  }
  assert.ok(S['main.mfReveal'].acts.length >= 4, 'mfReveal builds across >=4 acts');
});

test('the ending offers the loop choice (remember vs forget)', () => {
  const ending = nt.STORY_SCENES['main.ending'];
  const choiceAct = ending.acts.find(a => a.choice);
  assert.ok(choiceAct, 'ending has a choice act');
  assert.equal(choiceAct.choice.persistKey, 'main.loop.remember');
  const vals = choiceAct.choice.options.map(o => o.value).sort();
  assert.deepEqual(vals, ['forget', 'remember']);
  for (const o of choiceAct.choice.options) {
    assert.ok(Array.isArray(o.reply) && o.reply.length, `ending option ${o.value} has a reply`);
  }
});

// ── Extra (horror) arcs ─────────────────────────────────────────────────────
const CONVERTED_EXTRA = ['cubone', 'mewtwo', 'yamask', 'hypno', 'phantump',
                         'mimikyu', 'drifloon', 'parasect'];

test('converted extra arcs have structured events + a raid with outro.win', () => {
  const S = nt.STORY_SCENES;
  for (const track of CONVERTED_EXTRA) {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const sc = S[`extra.${track}.event${n}`];
      assert.ok(sc && Array.isArray(sc.acts) && sc.acts.length, `extra.${track}.event${n} has acts`);
    }
    const ending = S[`extra.${track}.ending`];
    assert.ok(ending && Array.isArray(ending.acts) && ending.acts.length, `extra.${track}.ending has acts`);
    const raid = S[`extra.${track}.raid`];
    assert.ok(raid && raid.outro && Array.isArray(raid.outro.win) && raid.outro.win.length,
      `extra.${track}.raid has outro.win`);
  }
});

test('every extra mid-raid (miniRaid/miniRaid2) is structured + clean of meta', () => {
  const S = nt.STORY_SCENES;
  for (const track of CONVERTED_EXTRA) {
    for (const beat of ['miniRaid', 'miniRaid2']) {
      const sc = S[`extra.${track}.${beat}`];
      assert.ok(sc && Array.isArray(sc.acts) && sc.acts.length, `extra.${track}.${beat} has acts`);
      const text = sc.acts.flatMap(a => a.lines || []).join(' ');
      assert.ok(!/\bAt \d+%|\bHP\b|\+\d+ priority|priority-locked|immunity round|telegraph|Terrain locked|Sp\.\s?(Atk|Def)/i.test(text),
        `extra.${track}.${beat} acts are clean of raid-mechanic meta`);
    }
  }
});

test('extra-arc choices are unique and pay off in the ending', () => {
  const S = nt.STORY_SCENES;
  const cases = [
    { key: 'extra.cubone.burial',   a: 'accepted', b: 'declined' },
    { key: 'extra.mewtwo.drawing',  a: 'took',     b: 'left' },
    { key: 'extra.yamask.mirror',     a: 'looked',     b: 'away' },
    { key: 'extra.hypno.pendulum',    a: 'kept',       b: 'left' },
    { key: 'extra.phantump.song',     a: 'stopped',    b: 'sang' },
    { key: 'extra.mimikyu.seen',      a: 'seen',       b: 'away' },
    { key: 'extra.drifloon.crossing', a: 'intervened', b: 'trusted' },
    { key: 'extra.parasect.trainer',  a: 'stayed',     b: 'left' },
  ];
  for (const c of cases) {
    const track = c.key.split('.')[1];
    let choiceCount = 0;
    for (const n of [1, 2, 3, 4, 5, 6]) {
      // Canonical choices only; framing flavor choices (flavor:true) don't count.
      for (const act of (S[`extra.${track}.event${n}`].acts || [])) if (act.choice && !act.choice.flavor) choiceCount++;
    }
    assert.equal(choiceCount, 1, `extra.${track} has exactly one canonical choice`);
    const branchAct = S[`extra.${track}.ending`].acts.find(a => a.branches);
    assert.ok(branchAct, `extra.${track}.ending branches`);
    nt.sm = { storyChoices: { [c.key]: c.a } };
    const a = nt.resolveActLines(branchAct).join(' ');
    nt.sm = { storyChoices: { [c.key]: c.b } };
    const b = nt.resolveActLines(branchAct).join(' ');
    nt.sm = { storyChoices: {} };
    const def = nt.resolveActLines(branchAct).join(' ');
    assert.ok(a.length && b.length && a !== b && def.length, `extra.${track}: branches differ + default`);
  }
});

// ── End-to-end DOM render + interaction ─────────────────────────────────────
// Drives a real scene through the live overlay machinery (not just the
// resolvers): acts paginate, the choice renders buttons, the pick persists,
// the body swaps to the reply, the overlay clears, and a later scene's branch
// reacts to the stored pick. This is the layer the unit tests can't reach.
const _body = () => { const b = document.querySelector('[data-narr-body="1"]'); return b ? b.textContent.trim() : ''; };
const _choiceBtns = () => [...document.querySelectorAll('button[data-narr-choice-idx]')];
const _drainStage = () => { // clear any overlay a prior test left live
  let g = 0;
  while (nt.isNarrationLive() && g++ < 50) {
    const choice = document.querySelector('button[data-narr-choice-idx]');
    if (choice) { choice.click(); continue; } // swaps to reply, exposes Continue
    const cont = document.querySelector('button[data-narr-continue="1"]');
    if (cont) { cont.click(); continue; }
    break;
  }
};
const _clickContinue = () => {
  const b = document.querySelector('button[data-narr-continue="1"]');
  assert.ok(b, `a Continue button is present to advance (body="${_body().slice(0, 40)}")`);
  b.click();
};

test('e2e: a scene plays acts → choice → persistence → branch → cleared overlay', () => {
  _drainStage();
  nt.sm = { storyChoices: {} };
  let done = false;
  nt.playStoryBeatScene('villain.rocket.event2', () => { done = true; });

  // intro act is in the live overlay DOM, with a progress banner
  assert.match(_body(), /Three Rattata/i, 'intro act rendered into the overlay');
  assert.ok((document.querySelector('.story-narr-progress') || {}).textContent,
    'progress dots banner present');

  // advance to the climax choice
  let guard = 0;
  while (!_choiceBtns().length && !done && guard++ < 12) _clickContinue();
  assert.equal(_choiceBtns().length, 2, 'reached the choice act with two options');

  // pick → persists + swaps body to the reply
  _choiceBtns()[0].click();
  assert.equal(nt.sm.storyChoices['villain.rocket.driver'], 'leaned',
    'pick persisted to sm.storyChoices');
  const saved = JSON.parse(browserWindow.localStorage.getItem('pbs_story_save'));
  assert.equal(saved.storyChoices['villain.rocket.driver'], 'leaned', 'reply follows a durable write');
  assert.match(_body(), /gives you a name|drop-point/i, 'body swapped to the chosen reply');

  // finish; overlay clears
  guard = 0;
  while (!done && guard++ < 12) _clickContinue();
  assert.ok(done, 'scene reached onDone');
  assert.equal(document.querySelector('[data-narr-body="1"]'), null, 'overlay cleared after the scene');

  // cross-scene branch payoff
  const drive = (key) => {
    let fin = false, text = '';
    nt.playStoryBeatScene(key, () => { fin = true; });
    let g = 0;
    while (!fin && g++ < 16) {
      text += ' ' + _body();
      // A scene act may now carry a flavor choice — pick one (swaps to its reply
      // + a Continue) the way a player would, then keep advancing.
      const choice = document.querySelector('button[data-narr-choice-idx]');
      if (choice) { choice.click(); continue; }
      try { _clickContinue(); } catch (e) { break; }
    }
    return text + ' ' + _body();
  };
  assert.match(drive('villain.rocket.event4'), /trucker traded|thread you started|grave at the other end/i,
    'event4 rendered the leaned branch');
  nt.sm = { storyChoices: { 'villain.rocket.driver': 'freed' } };
  assert.match(drive('villain.rocket.event4'), /three Rattata|arithmetic of a road/i,
    'event4 rendered the freed branch on the alternate pick');

  assert.ok(document.querySelectorAll('[data-narr-body="1"]').length <= 1, 'no overlay stacking');
});

test('e2e: a structured boss outro renders post-battle', () => {
  _drainStage();
  nt.sm = { storyChoices: {} };
  let done = false;
  const fired = nt.playPostBattleScene('villain.rocket.boss', () => { done = true; });
  assert.ok(fired, 'playPostBattleScene used the structured outro.win');
  assert.ok(_body().length > 0, 'boss aftermath rendered into the overlay');
  _drainStage(); // clean up
});

// §6 overlay unification (PR1: z-index tokenization). The live canonical
// overlay must sit on the --sn-z-overlay token, never a hard-coded literal —
// this is what keeps it from colliding with the spotlight / toast tiers. The
// source-level token contract is locked in tests/suites/overlay-zindex-tokens.
test('e2e: the live canonical overlay carries the --sn-z-overlay token, no literal', () => {
  _drainStage();
  assert.equal(nt.isNarrationLive(), false, 'clean stage to start');
  const ov = nt.renderNarrativeOverlay({ name: 'Prof. Oak', lines: ['Layer check.'] });
  assert.ok(ov, 'overlay element returned');
  assert.ok(nt.isNarrationLive(), 'overlay went live on a clear stage');
  assert.match(ov.style.cssText, /z-index:\s*var\(--sn-z-overlay\)/,
    'overlay z-index resolves through the --sn-z-overlay token');
  assert.ok(!/z-index:\s*\d{3,}/.test(ov.style.cssText),
    'overlay carries no hard-coded high z-index literal');
  // dismisses cleanly, leaves nothing stacked
  const cont = ov.querySelector('button[data-narr-continue="1"]');
  assert.ok(cont, 'continue button present');
  cont.click();
  assert.equal(nt.isNarrationLive(), false, 'stage clear after dismiss');
  assert.equal(document.querySelector('[data-narr-body="1"]'), null, 'overlay removed from the DOM');
});
