/* global settings, state */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const league = process.env.BATTLE_COACH_LEAGUE === '1';
const eventId = league ? 60 : 4;
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.addInitScript(() => { window.__testHarness = true; });
  await context.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(90000);
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const prepareTestEngine = async () => {
    await page.waitForFunction(() => window.__testReady);
    await page.evaluate(async () => {
      await window.__testReady;
      window.__classicSimulationModule = await import('./competitive/classic-simulation.js');
    });
  };
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await prepareTestEngine();
  // Legal fixtures guarantee the type-chart/ability conflict without depending on the rolled opponent.
  const startGym = (withReserve = false) => page.evaluate(({ withReserve, eventId, league }) => {
    const story = window.__storyTest;
    settings.animations = false;
    settings.battleSpeed = 'instant';
    const eventIndex = story.STORY_EVENTS_RAW.findIndex(row => row[0] === eventId);
    const partner = { id: 'burrow', nickname: 'Burrow', name: 'Diglett', build: {
      a: 'Sand Veil', m: ['Mud-Slap'], n: 'Hardy',
    } };
    const foes = [{ name: 'Bronzor', build: { a: 'Levitate', m: ['Tackle'], n: 'Hardy' } }];
    const reserve = { id: 'brook', nickname: 'Brook', name: 'Squirtle', build: {
      a: 'Torrent', m: ['Water Gun'], n: 'Hardy',
    } };
    const party = league && withReserve ? [partner, ...['Sandshrew', 'Geodude', 'Rhydon', 'Gible', 'Hippopotas'].map(name => ({
      id: name.toLowerCase(), name, build: { m: ['Mud-Slap'], n: 'Hardy' },
    }))] : [partner];
    Object.assign(story.sm, {
      active: true, badges: league ? 8 : 0, runSeed: 93, eventIndex, storyDifficulty: 'normal',
      settings: { enabledGens: [1, 4, 9], classicMode: true }, gold: withReserve ? 0 : 4000, inventory: {},
      team: party, pcBox: withReserve ? [reserve] : [], trainerAssignments: { [eventId]: league ? 'Elite Four' : 'Gym Trainer' },
      citiesArrived: { 0: true, 1: true, ...(league ? { 9: true } : {}) }, facilityIntros: { tutor: true, center: true },
      facilitiesSeen: { tutor: true }, storyChoices: { 'road.discovery.1': 'pass' },
      stats: { battlesLost: 0 }, currentEnemyLock: { eventIdx: eventIndex, team: foes },
    });
    story.launchBattle(foes, eventId);
  }, { withReserve, eventId, league });
  await startGym();
  const ready = () => page.waitForFunction(() => state.battleEngine === 'showdown' && !state.isLocked && !state.isOver);
  await ready();
  const fight = page.locator('#command-menu [data-cmd="fight"]');
  const detail = page.getByRole('button', { name: 'Mud-Slap details' });
  const tooltip = page.locator('#move-tooltip');
  const stateView = () => page.evaluate(() => [state.turnNumber, state.pActive.moves[0].pp]);
  const pristine = await stateView();
  await fight.tap();
  await detail.tap();
  assert.match(await tooltip.innerText(), /Basic type chart/);
  assert.doesNotMatch(await tooltip.innerText(), /Levitate/);
  assert.deepEqual(await stateView(), pristine, 'inspecting a move never consumes PP');
  await detail.press('Escape');
  await page.locator('#move-menu .battle-btn-move').first().tap();
  await page.waitForFunction(turn => state.turnNumber > turn && !state.isLocked, pristine[0]);
  await ready();
  assert.match(await page.locator('#battle-log').innerText(), /Bronzor was immune/);
  await fight.tap();
  await detail.tap();
  assert.match(await tooltip.innerText(), /Observed earlier: Bronzor’s Levitate blocked Mud-Slap/);
  await detail.press('Escape');
  await page.locator('#move-menu .move-menu-back').tap();
  await page.locator('#command-menu [data-cmd="run"]').tap();
  await page.locator('#modal-game-confirm').getByRole('button', { name: 'OK', exact: true }).tap();

  const coach = page.locator('#story-defeat-coach');
  assert.match(await coach.innerText(), /Levitate blocked Mud-Slap/);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await prepareTestEngine();
  await page.locator('#app-loading-overlay').waitFor({ state: 'hidden' });
  await page.locator('.menu-btn-quickplay--story').tap();
  await page.locator('#story-continue-btn').tap();
  await coach.waitFor({ state: 'visible' });
  assert.match(await coach.innerText(), /Levitate blocked Mud-Slap/);

  await page.locator('#story-gameover-btn-center').tap();
  const tip = page.getByRole('button', { name: /Preview .* for Burrow · Move Tutor/ });
  await tip.waitFor({ state: 'visible' });
  const prompts = page.locator('#modal-game-alert:visible button, .story-tutorial-overlay:visible .story-tutorial-continue');
  const finishIntroductions = async target => {
    for (let beat = 0; beat < 12; beat++) {
      if (await prompts.count()) await prompts.last().tap();
      else if (await target.tap({ trial: true, timeout: 500 }).then(() => true, () => false)) return;
    }
  };
  await finishIntroductions(tip);
  const label = await tip.innerText();
  const selected = label.match(/^Preview (.+) for Burrow/)?.[1];
  assert.ok(selected, label);
  await tip.tap();
  const tutor = page.locator('#screen-story-tutor');
  assert.equal(await tutor.getByRole('searchbox', { name: 'Search moves' }).inputValue(), selected);
  const lesson = tutor.locator(`#tx-move-catalog .tx-card[data-card-kind="move"][data-card-value=${JSON.stringify(selected)}]:enabled`);
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')));
  await lesson.waitFor();
  assert.equal(await tutor.locator('[data-tutor-suggestion]:visible').count(), 0, 'a targeted catalog preview keeps shortcut suggestions out of the way');
  await finishIntroductions(lesson);
  const run = await save();
  assert.equal(run.gold, 4000, 'nothing was purchased by inspecting, retreating on Normal or previewing a lesson');
  assert.deepEqual(run.team[0].build.m, ['Mud-Slap']);

  await lesson.tap();
  await tutor.locator('.tx-confirm-bar [data-action="move"]').tap();
  const purchase = page.locator('#modal-game-confirm');
  const charge = Number((await purchase.innerText()).match(/([\d,]+)\s*G\b/)?.[1].replaceAll(',', ''));
  assert.ok(Number.isInteger(charge) && charge > 0);
  await purchase.getByRole('button', { name: 'OK', exact: true }).tap();
  await page.waitForFunction(move => JSON.parse(localStorage.getItem('pbs_story_save')).team[0].build.m.includes(move), selected);
  const trained = await save();
  assert.deepEqual(trained.team[0].build.m, ['Mud-Slap', selected]);
  assert.equal(trained.gold, run.gold - charge);

  // Hold the earned build fixed and change the opponent. Both species have
  // Levitate. The move choice and damage resolve through the ordinary UI.
  await page.evaluate(eventId => {
    const story = window.__storyTest;
    const eventIndex = story.STORY_EVENTS_RAW.findIndex(row => row[0] === eventId);
    const foes = [{ name: 'Baltoy', build: { a: 'Levitate', m: ['Tackle'], n: 'Hardy' } }];
    Object.assign(story.sm, { eventIndex, currentEnemyLock: { eventIdx: eventIndex, team: foes } });
    story.launchBattle(foes, eventId);
  }, eventId);
  await ready();
  const foe = () => page.evaluate(() => ({ name: state.fActive.name, hp: state.fActive.currentHp, turn: state.turnNumber }));
  const before = await foe();
  assert.match(before.name, /Baltoy/);
  await fight.tap();
  const moveButton = page.locator('#move-menu .battle-btn-move').filter({ hasText: selected });
  await moveButton.tap();
  await page.waitForFunction(turn => state.isOver || (state.turnNumber > turn && !state.isLocked), before.turn);
  assert.ok((await page.locator('#battle-log').innerText()).includes(`used ${selected}`));
  assert.ok((await foe()).hp < before.hp, `${selected} hits the new opponent where Mud-Slap was blocked`);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await prepareTestEngine();
  await startGym(true);
  await ready();
  const reserveTurn = (await foe()).turn;
  await fight.tap();
  await page.locator('#move-menu .battle-btn-move').first().tap();
  await page.waitForFunction(turn => state.turnNumber > turn && !state.isLocked, reserveTurn);
  await page.locator('#command-menu [data-cmd="run"]').tap();
  await page.locator('#modal-game-confirm').getByRole('button', { name: 'OK', exact: true }).tap();
  assert.match(await coach.innerText(), league ? /deposit one partner, then withdraw Brook for free/ : /withdraw Brook from PC Storage to try Water Gun/);
  await page.locator('#story-gameover-btn-center').tap();
  const pcTip = page.getByRole('button', { name: `${league ? 'Make room' : 'Open PC'} for Brook · Water Gun · Free` });
  await finishIntroductions(pcTip);
  assert.ok(await pcTip.isVisible(), await page.evaluate(() => ({
    town: document.querySelector('#story-city-identity-name')?.innerText,
    advice: document.querySelector('#story-city-secondary')?.innerText,
    eventIndex: window.StoryMode.state.eventIndex,
    visibleScreens: [...document.querySelectorAll('[id^="screen-"]')].filter(el => el.offsetWidth).map(el => el.id),
    retryRow: window.StoryMode.state.storyRetreatBattleRowId,
    observation: window.StoryMode.state.storyDefeatObservation,
  })).then(JSON.stringify));
  await pcTip.tap();
  if (league) {
    const deposit = page.locator('#screen-story-pokemoncenter [data-pc-id="hippopotas"]')
      .getByRole('button', { name: 'Deposit', exact: true });
    await finishIntroductions(deposit);
    await deposit.tap();
  }
  const withdraw = page.locator('#screen-story-pokemoncenter [data-pc-id="brook"][data-pc-row="pc"]')
    .getByRole('button', { name: 'Withdraw', exact: true });
  await finishIntroductions(withdraw);
  await withdraw.tap();
  const restocked = await save();
  assert.equal(restocked.gold, 0);
  assert.deepEqual(restocked.team.map(slot => slot.id), league ? ['burrow', 'sandshrew', 'geodude', 'rhydon', 'gible', 'brook'] : ['burrow', 'brook']);
  assert.deepEqual(restocked.pcBox.map(slot => slot.id), league ? ['hippopotas'] : []);
  assert.deepEqual(errors, []);
  console.log(`${league ? 'League' : 'Gym'} coaching verified native disclosed immunity, reload, a ${charge}G legal Tutor purchase, ${selected} damage to a second opponent, and a free ${league ? 'PC swap with a full party' : 'PC withdrawal'} with no gold.`);
} finally {
  await browser.close();
}
