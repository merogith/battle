import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.BATTLE_TEST_URL || 'http://127.0.0.1:5173/battle.html');
const output = resolve(process.env.BATTLE_PLAYTEST_OUT || 'agent-state/playthrough/side-activities/focus');
const fixture = new URL(base);
fixture.searchParams.set('testmega', '1');
await mkdir(output, { recursive: true });
const engine = process.env.BATTLE_TEST_ENGINE || 'chromium';
const browserType = { chromium, webkit }[engine];
assert.ok(browserType, `Unsupported browser engine ${engine}`);
const browser = await browserType.launch({
  executablePath: engine === 'webkit' ? process.env.BATTLE_TEST_WEBKIT : process.env.BATTLE_TEST_CHROMIUM,
});
const results = { findings: [], trace: [], fixture: 'Visited hub debug saves. Payments, wagers, choices, navigation, and Fight Club team selection use game controls. Fight Club defeat uses the developer control after a played turn.' };

async function record(page, name, details = {}) {
  const screenshot = `${name}.png`;
  await page.screenshot({ path: join(output, screenshot), animations: 'disabled' });
  results.trace.push({ name, screenshot, ...details });
  console.log(name);
}

async function advance(page, target) {
  const next = page.locator(':is(.story-tutorial-continue,[data-arrival-dismiss],[data-narr-continue],[data-vs2-battle],#modal-game-alert button):visible');
  for (let step = 0; step < 30; step++) {
    if (await next.count() && await next.last().click({ timeout: 750 }).then(() => true, () => false)) continue;
    if (await target.click({ trial: true, timeout: 500 }).then(() => true, () => false)) return;
  }
  assert.fail(`Could not reach ${target}`);
}

async function findService(page, target) {
  const city = page.locator('#screen-story-city');
  await city.waitFor();
  if (await city.getAttribute('data-view') === 'main') {
    const explore = city.locator('#scene-town');
    await advance(page, explore);
    await explore.click();
  }
  if (await city.getAttribute('data-view') === 'town') {
    const services = city.locator('[data-place-view="services"]');
    await advance(page, services);
    await services.click();
  }
  await advance(page, target);
}

async function checkpoint(page, city, changes, afterGym = false) {
  await page.evaluate(({ city, changes, afterGym }) => {
    const run = window.StoryMode.state;
    const rowMatches = row => row[1] === 'City' && row[2] === `City${city}`;
    run.eventIndex = afterGym ? window.STORY_EVENTS_RAW.findLastIndex(rowMatches) : window.STORY_EVENTS_RAW.findIndex(rowMatches);
    run.citiesArrived[city] = true;
    run.roadDiscoveriesEnabled = false;
    Object.assign(run, changes);
    run.team.forEach((slot, index) => { slot.id ||= `side-team-${index}`; });
    window.StoryMode.upgrades.save();
    window.StoryMode.enterCity();
  }, { city, changes, afterGym });
}

async function reloadAndContinue(page) {
  await page.goto(base.href, { waitUntil: 'domcontentloaded' });
  await page.locator('#app-loading-overlay').waitFor({ state: 'hidden', timeout: 25000 });
  await page.locator('.menu-btn-quickplay--continue').click();
}

const live = (page, ...keys) => page.evaluate(fields => Object.fromEntries(fields.map(key => [key, window.StoryMode.state[key]])), keys);
const paidSafari = page => page.locator('#screen-story-catch [onclick*="catchThrow(\'safari\')"]');
const safSession = async page => (await live(page, 'safari')).safari.session;
const action = (page, name) => page.locator(`#screen-story-city [data-action-key="${name}"]`);
const confirmButton = (page, name) => page.locator('#modal-game-confirm').getByRole('button', { name, exact: true });

async function denyStoryWrite(page, check) {
  const original = await page.evaluateHandle(() => Storage.prototype.setItem);
  try {
    await page.evaluate(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'pbs_story_save') throw new DOMException('Read-only test save', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
    });
    await check();
  } finally {
    await page.evaluate(setItem => { Storage.prototype.setItem = setItem; }, original);
    await original.dispose();
  }
}

async function caseRun(name, viewport, run, reducedMotion = 'reduce') {
  if (process.env.BATTLE_SIDE_PHASE && process.env.BATTLE_SIDE_PHASE !== name) return;
  const context = await browser.newContext({ viewport, reducedMotion, serviceWorkers: 'block', hasTouch: name.startsWith('safari') });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    page.setDefaultNavigationTimeout(30000);
    page.on('pageerror', error => results.findings.push({ name, message: error.message }));
    await page.goto(fixture.href, { waitUntil: 'domcontentloaded' });
    await page.locator('#screen-story-city:visible').waitFor({ timeout: 25000 });
    await run(page);
  } catch (error) {
    results.findings.push({ name, message: error.message });
    console.error(name, error.stack);
    const page = context.pages()[0];
    if (page) await record(page, `${name}-issue`).catch(() => {});
  } finally {
    await context.close();
  }
}

try {
  await caseRun('safari', { width: 430, height: 850 }, async page => {
    await checkpoint(page, 5, { badges: 4, gold: 35000, safari: { freeEntryUsed: true }, runSeed: 1, _strngState: null });
    await findService(page, action(page, 'safari'));
    await action(page, 'safari').click();
    await confirmButton(page, 'Cancel').click();
    assert.equal((await live(page, 'gold')).gold, 35000);
    await action(page, 'safari').click();
    await confirmButton(page, 'OK').click();
    await advance(page, paidSafari(page));
    const admission = await safSession(page);
    assert.equal((await live(page, 'gold')).gold, 25000);
    assert.equal(admission.ballsLeft, 10);
    assert.equal(admission.encountersUsed, 1);
    await reloadAndContinue(page);
    await advance(page, paidSafari(page));
    assert.equal((await safSession(page)).encounter.id, admission.encounter.id);
    assert.equal((await live(page, 'gold')).gold, 25000);
    await record(page, 'safari-resumed-ticket', { encounter: admission.encounter.name });

    const catchScreen = page.locator('#screen-story-catch');
    const next = catchScreen.locator('[data-catch-continue]');
    await catchScreen.getByRole('button', { name: /Bait/ }).click();
    const baited = await safSession(page);
    assert.equal(baited.baitCount, 1);
    await reloadAndContinue(page);
    if (baited.resolved) await next.waitFor();
    else await advance(page, paidSafari(page));
    assert.equal((await safSession(page)).baitCount, 1);
    assert.equal((await safSession(page)).message, baited.message);
    if (baited.resolved) { await next.click(); await advance(page, paidSafari(page)); }
    await catchScreen.getByRole('button', { name: /Rock/ }).click();
    assert.equal((await safSession(page)).rockCount, 1);
    if ((await safSession(page)).resolved) { await next.click(); await advance(page, paidSafari(page)); }
    const beforeSkip = await safSession(page);
    await catchScreen.getByRole('button', { name: /Next encounter|Skip/ }).click();
    await advance(page, paidSafari(page));
    assert.equal((await safSession(page)).encountersUsed, beforeSkip.encountersUsed + 1);

    // Pause only the presentation so Back runs while the real throw is settling.
    const animation = await page.evaluateHandle(() => {
      const original = window.StoryFx.throwBall;
      let finish;
      window.StoryFx.throwBall = () => new Promise(resolve => { finish = resolve; });
      return { release: () => { window.StoryFx.throwBall = original; finish(); } };
    });
    const ballsBeforeThrow = (await safSession(page)).ballsLeft;
    await paidSafari(page).click();
    const encounterBody = catchScreen.locator('#story-catch-body');
    assert.equal(await encounterBody.getAttribute('aria-busy'), 'true');
    await page.goBack();
    assert.equal(await catchScreen.isVisible(), true, 'Back keeps the in-flight throw on its encounter');
    assert.equal(await encounterBody.getAttribute('aria-busy'), 'true');
    assert.equal((await safSession(page)).ballsLeft, ballsBeforeThrow - 1);
    await animation.evaluate(held => held.release());
    await page.locator('#story-catch-body:not([aria-busy])').waitFor();
    const sendToPc = catchScreen.getByRole('button', { name: /Send .* to PC/ });
    if (await sendToPc.isVisible()) {
      await page.goBack();
      assert.equal(await sendToPc.isVisible(), true, 'Back preserves an unresolved placement');
      await sendToPc.click();
    }
    if (await next.isVisible()) {
      await page.goBack();
      assert.equal(await next.isVisible(), true, 'Back preserves the encounter result');
      await next.click();
    }
    await advance(page, paidSafari(page));

    const leave = catchScreen.getByRole('button', { name: /Leave Safari/ });
    const beforeExit = await safSession(page);
    const beforeExitSave = await page.evaluate(() => localStorage.getItem('pbs_story_save'));
    const ordinaryStock = (await live(page, 'balls')).balls;
    const confirmation = page.locator('#modal-game-confirm');
    const exitReceipt = page.getByRole('dialog').filter({ hasText: /warden takes back your unused Safari Balls/i });
    await leave.focus();
    await page.goBack();
    await confirmation.getByText(/unused Safari Balls expire/i).waitFor();
    await page.goBack();
    await confirmation.waitFor({ state: 'hidden' });
    assert.deepEqual(await safSession(page), beforeExit);
    assert.equal(await leave.evaluate(button => button === document.activeElement), true, 'cancelling Back restores encounter focus');

    await leave.tap();
    await confirmation.getByText(/unused Safari Balls expire/i).waitFor();
    await confirmButton(page, 'Cancel').tap();
    await confirmation.waitFor({ state: 'hidden' });
    assert.equal(await leave.isVisible(), true, 'cancelling the visible exit keeps the encounter playable');
    assert.deepEqual(await safSession(page), beforeExit);
    assert.equal(await page.evaluate(() => localStorage.getItem('pbs_story_save')), beforeExitSave);
    assert.equal(await leave.evaluate(button => button === document.activeElement), true, 'cancelling the visible exit restores focus');
    await record(page, 'safari-visible-leave-cancelled');

    await page.goBack();
    await confirmation.getByText(/unused Safari Balls expire/i).waitFor();
    await denyStoryWrite(page, async () => {
      await confirmButton(page, 'OK').click();
      assert.equal(await leave.isVisible(), true, 'the current Safari encounter is still playable');
      assert.equal(await exitReceipt.isVisible(), false, 'a denied leave does not announce a completed visit');
      assert.deepEqual(await safSession(page), beforeExit);
      assert.equal(await page.evaluate(() => localStorage.getItem('pbs_story_save')), beforeExitSave);
      await record(page, 'safari-leave-write-denied');
    });
    await leave.tap();
    await confirmation.getByText(/unused Safari Balls expire/i).waitFor();
    await confirmButton(page, 'OK').tap();
    await exitReceipt.waitFor();
    await findService(page, action(page, 'safari'));
    await reloadAndContinue(page);
    await findService(page, action(page, 'safari'));
    assert.equal(await safSession(page), undefined);
    assert.deepEqual((await live(page, 'balls')).balls, ordinaryStock);
    await record(page, 'safari-left-and-reloaded');
  });

  await caseRun('safari-warden', { width: 568, height: 260 }, async page => {
    await checkpoint(page, 5, { badges: 4, safari: {}, runSeed: 5, scenesShown: {} });
    await findService(page, action(page, 'safari'));
    await action(page, 'safari').tap();
    const lesson = page.getByRole('dialog', { name: 'Safari Warden', exact: true });
    const reader = lesson.getByRole('group', { name: 'Tutorial text' });
    const hint = lesson.getByText('Scroll for more', { exact: true });
    const proceed = lesson.getByRole('button', { name: /Continue/ });
    for (const [index, title] of ['Safari Zone', 'Safari Rules'].entries()) {
      await lesson.locator('.story-dialog-nameplate').getByText(title, { exact: true }).waitFor();
      await hint.waitFor({ timeout: 3500 });
      await page.waitForFunction(() => document.activeElement?.classList.contains('story-tutorial-scene'));
      assert.ok(await reader.evaluate(element => element.scrollHeight > element.clientHeight));
      assert.ok(await proceed.evaluate(element => {
        const box = element.getBoundingClientRect();
        return box.height >= 44 && box.top >= 0 && box.bottom <= innerHeight &&
          element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }), 'Continue stays tappable while the tutorial asks the player to scroll');
      await record(page, `safari-warden-${index + 1}-scroll-cue`);
      await page.keyboard.press('End');
      await hint.waitFor({ state: 'hidden' });
      assert.ok(await reader.evaluate(element => element.scrollTop > 0));
      await page.keyboard.press('Home');
      await hint.waitFor();
      if (index === 1) {
        await page.setViewportSize({ width: 390, height: 844 });
        await hint.waitFor({ state: 'hidden' });
        assert.ok(await reader.evaluate(element => element.scrollHeight <= element.clientHeight + 1));
        await page.setViewportSize({ width: 568, height: 260 });
        await hint.waitFor();
      }
      await page.keyboard.press('Tab');
      assert.equal(await proceed.evaluate(element => element === document.activeElement), true);
      await page.keyboard.press('Enter');
    }
    await lesson.waitFor({ state: 'hidden' });
    await paidSafari(page).waitFor();
    await record(page, 'safari-warden-continued');
  });

  await caseRun('roulette', { width: 844, height: 390 }, async page => {
    await checkpoint(page, 5, { badges: 4, gold: 35000 });
    await findService(page, action(page, 'casino'));
    await action(page, 'casino').click();
    const roulette = page.locator('#story-casino-tab-roulette');
    await advance(page, roulette);
    await roulette.click();
    const board = page.locator('#story-casino-roul-board button');
    assert.equal(await board.count(), 12);
    for (const cell of await board.all()) await cell.click();
    const result = page.locator('#story-casino-roul-result');
    await page.locator('#story-casino-roul-spin').click();
    await page.waitForFunction(() => window.StoryMode.state.casinoStats?.roul?.spins === 1);
    await page.waitForFunction(() => document.getElementById('story-casino-roul-result').textContent.includes('−50G net'));
    const stats = (await live(page, 'casinoStats')).casinoStats.roul;
    assert.equal(stats.wins || 0, 0);
    assert.equal(stats.prizesEarned || 0, 0);
    assert.equal(stats.lost, 50);
    assert.match(await result.innerText(), /−50G net/);
    await advance(page, board.first());
    await record(page, 'roulette-net-loss', { stats });
    await board.first().click();
    assert.equal(await page.locator('#story-casino-roul-repeat').isDisabled(), true);
    await page.locator('[onclick*="casinoRoulClear()"]').click();
    assert.equal(await page.locator('#story-casino-roul-repeat').isEnabled(), true);
  });

  await caseRun('casino-reload', { width: 844, height: 390 }, async page => {
    await checkpoint(page, 5, { badges: 4, gold: 35000 });
    const casino = action(page, 'casino');
    const tables = [
      { game: 'flip', tab: 'flip', button: 'flip-go', seed: 123456789, gold: 35000, expected: 35050 },
      { game: 'slots', tab: 'slots', button: 'slots-spin', seed: 6413, gold: 50, expected: 0 },
      { game: 'roul', tab: 'roulette', button: 'roul-spin', seed: 1, gold: 35000, expected: 35500 },
    ];
    const readCommitted = game => page.evaluate(game => {
      const run = JSON.parse(localStorage.getItem('pbs_story_save'));
      return { gold: run.gold, rng: run._strngState, stats: run.casinoStats?.[game] || {}, inventory: run.inventory, result: run.casinoLastResults?.[game], replay: run.casinoSlotsReplay };
    }, game);
    const openTable = async tab => {
      await findService(page, casino);
      await casino.click();
      const control = page.locator(`#story-casino-tab-${tab}`);
      await advance(page, control);
      await control.click();
    };
    for (const table of tables) {
      await openTable(table.tab);
      await page.evaluate(({ seed, gold }) => {
        const run = window.StoryMode.state;
        run.gold = gold;
        run._strngState = seed;
        run.inventory.casinoChip500 = 0;
        window.StoryMode.upgrades.save();
      }, table);
      if (table.game === 'roul') await page.locator('#story-casino-roul-board button').nth(2).click();
      const before = await readCommitted(table.game);
      const spin = page.locator(`#story-casino-${table.button}`);
      const result = page.locator(`#story-casino-${table.game}-result`);
      await spin.click();
      assert.match(await result.getAttribute('class'), /\bempty\b/, 'the normal-speed animation has not revealed the result');
      const committed = await readCommitted(table.game);
      assert.equal(committed.gold, table.expected);
      assert.equal(committed.stats.spins, (before.stats.spins || 0) + 1);
      assert.notEqual(committed.rng, before.rng);
      if (table.game === 'roul') {
        assert.equal(committed.stats.prizesEarned, 1);
        assert.notDeepEqual(committed.inventory, before.inventory);
      }
      await page.goto(base.href, { waitUntil: 'domcontentloaded' });
      await page.locator('#app-loading-overlay').waitFor({ state: 'hidden', timeout: 25000 });
      assert.deepEqual(await readCommitted(table.game), committed, 'reload persists the entire settled wager once');
      await page.locator('.menu-btn-quickplay--continue').click();
      await openTable(table.tab);
      assert.match(await result.innerText(), /^Last spin/);
      assert.ok((await result.innerText()).includes(committed.result.text));
      await record(page, `casino-${table.game}-resume`, { gold: committed.gold, stats: committed.stats });
      if (table.game === 'slots') {
        const hold = page.locator('#story-casino-slots-hold-0');
        assert.equal(committed.replay.tier, 1);
        assert.equal(await spin.isEnabled(), true, 'the free play can be redeemed with no gold');
        assert.equal(await page.locator('#story-casino-slots-coins-3').isDisabled(), true, 'free play is locked to the wager that earned it');
        await page.evaluate(() => { window.StoryMode.state._strngState = 123456789; });
        await hold.click();
        await spin.click();
        await page.waitForFunction(() => document.getElementById('story-casino-slots-result').textContent.includes('Your re-spin was free'));
        assert.equal(await page.locator('#story-casino-slots-reels .casino-slots-symbol').first().textContent(), '↻', 'the held reel stayed in place');
        const replayed = await readCommitted('slots');
        assert.equal(replayed.stats.spins, committed.stats.spins + 1);
        assert.equal(replayed.stats.lost || 0, committed.stats.lost || 0);
      }
      await page.locator('#screen-story-casino').getByRole('button', { name: 'Back to City' }).click();
    }
  }, 'no-preference');

  await caseRun('casino-credit', { width: 320, height: 568 }, async page => {
    const casino = action(page, 'casino');
    await checkpoint(page, 5, { badges: 4, gold: 0, inventory: {} });
    for (const table of [
      { tab: 'flip', game: 'flip', button: 'flip-go', seed: 123456789, goldAfter: 550 },
      { tab: 'slots', game: 'slots', button: 'slots-spin', seed: 6413, goldAfter: 450 },
      { tab: 'roulette', game: 'roul', button: 'roul-spin', seed: 1, goldAfter: 450 },
    ]) {
      // The first table receives the chip from the real welcome tutorial. The
      // next tables start from the same funded-at-zero state in the same town.
      if (table.tab !== 'flip') await checkpoint(page, 5, { gold: 0, badges: 4, inventory: { casinoChip500: 1 } });
      await findService(page, casino);
      await casino.click();
      const tab = page.locator(`#story-casino-tab-${table.tab}`);
      await advance(page, tab);
      await tab.click();
      const credit = page.locator('#story-casino-chip-credit');
      await credit.waitFor();
      const outcome = page.locator(`#story-casino-${table.game}-result`);
      const spin = page.locator(`#story-casino-${table.button}`);
      const balance = () => live(page, 'gold', 'inventory', 'casinoStats', '_strngState');
      if (table.tab === 'flip') {
        const before = await balance();
        await page.evaluate(() => {
          document.getElementById('story-casino-flip-bet').value = '0';
          return window.StoryMode.casinoFlipSpin();
        });
        assert.match(await outcome.innerText(), /Bet at least 50G/);
        assert.deepEqual(await balance(), before, 'an invalid bet leaves the chip unspent');
        await page.locator('#story-casino-flip-bet').fill('50');
      } else if (table.tab === 'roulette') {
        await page.locator('#story-casino-roul-board button').first().click();
        assert.equal(await page.locator('#story-casino-roul-staked').innerText(), '50G');
      }
      assert.equal(await spin.isEnabled(), true, 'the chip makes the first wager affordable');
      await page.evaluate(seed => { window.StoryMode.state._strngState = seed; }, table.seed);
      const before = await balance();
      assert.equal(before.gold, 0);
      assert.equal(before.inventory.casinoChip500, 1);
      await denyStoryWrite(page, async () => {
        await spin.click();
        const alert = page.locator('#modal-game-alert');
        assert.match(await alert.innerText(), /gold and items were restored/);
        assert.deepEqual(await balance(), before, 'the denied wager rolls back the chip, RNG and result');
        await alert.getByRole('button', { name: 'OK' }).click();
      });
      await spin.click();
      await outcome.getByText(/Lucky Chip \+500G/).waitFor();
      const after = await page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')));
      assert.equal(after.gold, table.goldAfter);
      assert.equal(after.inventory.casinoChip500 || 0, 0);
      assert.equal(after.casinoStats[table.game].spins, (before.casinoStats[table.game]?.spins || 0) + 1);
      assert.equal(await credit.isVisible(), false);
      await record(page, `casino-${table.game}-chip-spent`, { gold: after.gold });
    }
  });

  await caseRun('casino-streak', { width: 390, height: 844 }, async page => {
    await checkpoint(page, 5, { badges: 4, gold: 5000 });
    const casino = action(page, 'casino');
    const flip = page.locator('#story-casino-flip-go');
    const streak = page.locator('#story-casino-flip-streak');
    const openFlip = async () => {
      await findService(page, casino);
      await casino.click();
      await advance(page, flip);
    };
    const flipAtSeed = async (seed, side) => {
      await page.locator(`#story-casino-flip-pick-${side}`).click();
      await page.evaluate(value => { window.StoryMode.state._strngState = value; }, seed);
      await flip.click();
    };
    await openFlip();
    await flipAtSeed(123456789, 'heads');
    await streak.getByText('1 win on heads').waitFor();
    await advance(page, flip);
    await flipAtSeed(123456789, 'heads');
    await streak.getByText('2 wins on heads').waitFor();
    await reloadAndContinue(page);
    await openFlip();
    assert.match(await streak.innerText(), /2 wins on heads/);
    await flipAtSeed(123456789, 'heads');
    await streak.getByText('3 in a row — prizes upgraded!').waitFor();
    assert.equal((await live(page, 'casinoStats')).casinoStats.flip.longestStreak, 3);
    await record(page, 'casino-flip-streak-resumed');
    await advance(page, flip);
    await flipAtSeed(123456789, 'tails');
    await streak.getByText('1 win on tails').waitFor();
    await advance(page, flip);
    await page.evaluate(() => { window.storyRngNext = () => 0.95; });
    await flip.click();
    await streak.waitFor({ state: 'hidden' });
    assert.equal((await live(page, 'casinoFlipStreak')).casinoFlipStreak, null);
  });

  await caseRun('daycare', { width: 390, height: 844 }, async page => {
    const daycare = action(page, 'daycare');
    const scene = page.locator('#story-daycare-scene');
    const secret = page.locator('#story-daycare-secret');
    await checkpoint(page, 2, { badges: 1, daycare: { unlocked: true, freeEggClaimed: false, eggEventDone: false } });
    await findService(page, daycare);
    const numEggs = async () => {
      const { team, pcBox } = await live(page, 'team', 'pcBox');
      return [...team, ...pcBox].filter(slot => slot.isEgg).length;
    };
    const before = await numEggs();
    await daycare.click();
    const intro = page.getByRole('dialog', { name: 'Daycare Matron' });
    await intro.getByRole('button', { name: 'Continue →' }).waitFor();
    await page.goBack();
    await intro.waitFor({ state: 'hidden', timeout: 3000 });
    assert.equal(await page.locator('#screen-story-city').isVisible(), true, 'Browser Back leaves the underlying town open');
    await scene.locator('[data-scene-cont]').waitFor();
    assert.equal(await numEggs(), before + 1);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')).daycare.freeEggClaimed), true);
    await record(page, 'daycare-free-egg');
    await page.keyboard.press('Escape');
    await scene.waitFor({ state: 'hidden' });
    assert.equal(await numEggs(), before + 1, 'Closing a committed receipt keeps exactly one Egg');

    await page.evaluate(() => {
      window.StoryMode.state.pcBox.push({ id: 'daycare-pc-reserve', name: 'Rattata', build: window.makeBuild('Rattata') });
    });
    const picker = page.getByRole('dialog', { name: 'Daycare Inn' });
    await findService(page, daycare);
    await daycare.click();
    assert.ok(await picker.getByText('The trade is permanent.').isVisible());
    const partyTrade = picker.locator('[data-daycare-drop]:enabled').first();
    const pcTrade = picker.getByRole('button', { name: 'Trade Rattata for an Egg', exact: true }).and(picker.locator('[data-daycare-drop="daycare-pc-reserve"]'));
    const clue = picker.getByText(/On the second knock, wait/);
    assert.equal(await pcTrade.isVisible(), false, 'Stored Pokémon begin collapsed');
    assert.equal(await clue.isVisible(), false, 'Staff notice is optional');
    await record(page, 'daycare-picker');
    await partyTrade.click();
    assert.match(await page.locator('#modal-game-confirm-text').innerText(), /permanently/);
    await confirmButton(page, 'Cancel').click();
    assert.equal(await numEggs(), before + 1);
    assert.equal(await partyTrade.evaluate(button => button === document.activeElement), true);
    await picker.getByText('Read the staff notice', { exact: true }).click();
    assert.ok(await clue.isVisible());
    await picker.getByText(/Pokémon in PC/).first().click();
    await pcTrade.click();
    await confirmButton(page, 'OK').click();
    assert.equal(await numEggs(), before + 2);
    const { pcBox } = await live(page, 'pcBox');
    assert.equal(pcBox.some(slot => slot.id === 'daycare-pc-reserve'), false);
    assert.ok(pcBox.some(slot => slot.isEgg));
    await scene.locator('[data-scene-cont]').click();
    await scene.getByRole('button', { name: /Wait.*going/ }).click();
    await scene.getByRole('button', { name: /A career/ }).click();
    await scene.getByRole('button', { name: /back/ }).click();
    await record(page, 'daycare-went-looking');
    await scene.getByRole('button', { name: /take the egg and go/i }).click();
    await scene.locator('[data-scene-cont]').click();

    const beforeHatch = await live(page, 'team', 'pcBox');
    const eggIds = new Set([...beforeHatch.team, ...beforeHatch.pcBox].filter(slot => slot.isEgg).map(slot => slot.id));
    await checkpoint(page, 6, { badges: 6, pits: { fightClubUnlocked: false } }, true);
    const hatch = page.locator('#story-hatch-scene');
    await hatch.waitFor({ state: 'visible' });
    assert.match(await hatch.innerText(), /Your Eggs Hatched!/i);
    assert.equal(await hatch.locator('.story-egg-hatch-mon').count(), 2);
    const afterHatch = await live(page, 'team', 'pcBox');
    const destinations = [
      ...afterHatch.team.filter(slot => eggIds.has(slot.id)).map(() => 'Party'),
      ...afterHatch.pcBox.filter(slot => eggIds.has(slot.id)).map(() => 'PC'),
    ];
    assert.deepEqual((await hatch.locator('.story-daycare-hatchling > span').allTextContents()).sort(), destinations.sort());
    await record(page, 'daycare-two-eggs-hatched');
    await hatch.locator('[data-scene-cont]').click();
    await findService(page, daycare);
    await daycare.click();
    await secret.getByRole('button', { name: /No thanks/ }).click();
    assert.equal((await live(page, 'pits')).pits.fightClubUnlocked, false);
    await daycare.click();
    await secret.getByRole('button', { name: /Tell me/ }).click();
    await secret.locator('[data-scene-cont]').click();
    await secret.getByRole('button', { name: /down the stairs/ }).click();
    await record(page, 'daycare-underground-door');
    await secret.getByRole('button', { name: /Go back upstairs/ }).click();
    assert.equal((await live(page, 'pits')).pits.fightClubUnlocked, false);
    await daycare.click();
    await secret.getByRole('button', { name: /Tell me/ }).click();
    await secret.locator('[data-scene-cont]').click();
    await secret.getByRole('button', { name: /down the stairs/ }).click();
    await secret.getByRole('button', { name: /Step inside/ }).click();
    assert.equal((await live(page, 'pits')).pits.fightClubUnlocked, true);
  });

  await caseRun('daycare-hatch-recovery', { width: 568, height: 260 }, async page => {
    const center = action(page, 'center');
    const back = page.locator('#screen-story-pokemoncenter').getByRole('button', { name: 'Back to City' });
    const hatch = page.locator('#story-hatch-scene');
    const egg = { id: 'side-hatch-recovery', name: 'Togepi', isEgg: true, eggSpecies: 'Togepi', eggLaidAtCity: 3 };
    const visitCenter = async () => {
      await findService(page, center);
      await center.click();
      await advance(page, back);
    };
    await checkpoint(page, 5, { badges: 4, pcBox: [] });
    await visitCenter();
    await page.evaluate(egg => {
      const run = window.StoryMode.state;
      run.settings.enabledGens = [1, 2];
      run.pcBox.push(egg);
      run.pokedex.caught = run.pokedex.caught.filter(name => name !== egg.name);
      const meta = JSON.parse(localStorage.getItem('pbs_story_meta') || '{}');
      if (meta.pokedex) delete meta.pokedex[egg.name];
      localStorage.setItem('pbs_story_meta', JSON.stringify(meta));
      if (!window.StoryMode.upgrades.save()) throw new Error('Could not save the hatch fixture');
      const write = Storage.prototype.setItem;
      window.__hatchDenial = 'run';
      window.__hatchDenials = 0;
      Storage.prototype.setItem = function (key, value) {
        const denied = (window.__hatchDenial === 'run' && key === 'pbs_story_save' &&
            JSON.parse(value).pcBox.some(slot => slot.id === egg.id && !slot.isEgg)) ||
          (window.__hatchDenial === 'meta' && key === 'pbs_story_meta' &&
            JSON.parse(value).pokedex?.[egg.name]?.acquisition === 'hatch');
        if (denied) {
          window.__hatchDenials++;
          throw new DOMException('Fixture denied the hatch write', 'QuotaExceededError');
        }
        return write.call(this, key, value);
      };
    }, egg);
    const snapshot = () => page.evaluate(egg => {
      const read = key => JSON.parse(localStorage.getItem(key) || '{}');
      const saved = read('pbs_story_save');
      const live = window.StoryMode.state;
      const stamp = run => ({
        slot: run.pcBox.find(slot => slot.id === egg.id), rng: run._strngState,
        caught: run.pokedex.caught.includes(egg.name), pending: run.pendingHatchDex || [],
        size: run.pcBox.length,
      });
      const meta = read('pbs_story_meta');
      return { saved: stamp(saved), live: stamp(live), dex: meta.pokedex?.[egg.name] || null };
    }, egg);

    const before = await snapshot();
    await back.click();
    await page.waitForFunction(() => window.__hatchDenials === 1);
    assert.deepEqual(await snapshot(), before, 'a denied hatch save keeps the Egg, Pokédex, and seeded roll');
    assert.equal(await hatch.isVisible(), false);

    await visitCenter();
    await page.evaluate(() => { window.__hatchDenial = 'meta'; });
    await back.click();
    await hatch.waitFor();
    assert.match(await hatch.innerText(), /Togepi/);
    const committed = await snapshot();
    assert.equal(committed.dex, null, 'only the lifetime collection write was denied');
    assert.equal(committed.saved.slot.isEgg, undefined);
    assert.equal(committed.saved.size, before.saved.size);
    assert.equal(committed.saved.caught, true);
    assert.deepEqual(committed.saved, committed.live);
    await hatch.locator('[data-scene-cont]').click();
    await visitCenter();
    await back.click();
    assert.deepEqual(await snapshot(), committed, 'another denied indexing attempt never hatches the Egg twice');
    assert.equal(await hatch.isVisible(), false);

    await reloadAndContinue(page);
    await findService(page, center);
    const recovered = await snapshot();
    assert.equal(recovered.dex?.caught, true);
    assert.equal(recovered.dex?.acquisition, 'hatch');
    assert.equal(!!recovered.dex?.shinyCaught, !!committed.saved.slot.build._isShiny);
    assert.deepEqual(recovered.saved.slot, committed.saved.slot);
    assert.deepEqual(recovered.saved.pending, []);
    assert.equal(await hatch.isVisible(), false);
    await visitCenter();
    await back.click();
    assert.deepEqual(await snapshot(), recovered, 'reentering town does not replay a recovered hatch');
    await record(page, 'daycare-hatch-collection-recovered');
  });

  await caseRun('crucible', { width: 768, height: 1024 }, async page => {
    const hub = page.locator('#screen-story-crucible');
    const club = hub.getByRole('button', { name: /Fight Club/ });
    await checkpoint(page, 9, { badges: 8, atCrucible: true, postHofMysteryClimaxDone: true, pcBox: [], pits: { championSnapshot: { badges: 8 } } });
    await page.evaluate(() => {
      const run = window.StoryMode.state;
      run.team = run.team.filter(slot => slot.build && !slot.isEgg).slice(0, 3);
      window.StoryMode.enterCrucible();
    });
    await advance(page, club);
    for (const label of ['Battle Mentor', 'Pokémon Fan Club', 'Stones and Beyond']) assert.equal(await hub.getByRole('button', { name: new RegExp(label) }).count(), 1);
    const saved = await live(page, 'eventIndex', 'team');
    assert.equal(saved.team.length, 3);
    await club.click();
    const alert = page.locator('#modal-game-alert');
    assert.match(await alert.innerText(), /Keep one extra fighter/);
    await alert.getByRole('button', { name: 'OK' }).click();
    await page.evaluate(() => {
      const run = window.StoryMode.state;
      run.pcBox = [{ ...structuredClone(run.team[0]), id: 'side-reserve' }];
    });
    await club.click();
    const picker = page.getByRole('dialog', { name: 'Fight Club' });
    const picks = picker.locator('[data-pits-pick]');
    await picks.first().focus();
    await page.keyboard.press('Enter');
    assert.equal(await picks.first().getAttribute('aria-pressed'), 'true');
    assert.equal(await picks.first().evaluate(button => button === document.activeElement), true);
    await picks.nth(1).click();
    await picks.nth(2).click();
    const start = picker.locator('#pits-start-btn');
    const runBeforeDraft = await page.evaluate(() => {
      const run = window.StoryMode.state;
      run.team[0].currentHp = 1;
      run.team[0].status = 'Burned';
      return { team: run.team, rng: run._strngState, picks: run.pits._pendingPicks, save: localStorage.getItem('pbs_story_save') };
    });
    await denyStoryWrite(page, async () => {
      await start.click();
      assert.equal(await picker.isVisible(), true, 'a denied bracket setup leaves roster selection open');
      assert.equal(await start.evaluate(button => button === document.activeElement), true);
      assert.equal(await picker.getByRole('status').getByText(/fighters are still here/i).isVisible(), true);
      const afterDenied = await live(page, 'team', '_strngState', 'pits');
      assert.deepEqual(afterDenied.team, runBeforeDraft.team, 'the uncommitted heal was rolled back');
      assert.equal(afterDenied._strngState, runBeforeDraft.rng, 'the uncommitted opponent roll did not advance RNG');
      assert.deepEqual(afterDenied.pits._pendingPicks, runBeforeDraft.picks);
      assert.equal(afterDenied.pits._activePickIds, undefined);
      assert.equal(await page.evaluate(() => localStorage.getItem('pbs_story_save')), runBeforeDraft.save);
      await record(page, 'fight-club-draft-write-denied');
    });
    await start.click();
    const draft = page.locator('#story-pits-draft-overlay');
    const house = draft.getByRole('list', { name: 'House team' });
    const reserves = draft.getByRole('list', { name: 'House reserves' });
    assert.equal(await house.getByRole('listitem').count(), 3);
    assert.equal(await reserves.count(), 0);
    await draft.getByText('House reserves', { exact: true }).click();
    assert.equal(await reserves.getByRole('listitem').count(), 3);
    await draft.getByText('House reserves', { exact: true }).click();
    assert.ok(await house.locator('img').evaluateAll(images => images.length === 3 && images.every(image => {
      const sprite = image.getBoundingClientRect();
      const card = image.parentElement.getBoundingClientRect();
      return sprite.width <= card.width && sprite.height <= 41;
    })), 'house sprites stay within their cards');
    await record(page, 'fight-club-house-draft');
    await draft.locator('#pits-draft-go').click();
    const fight = page.locator('#command-menu [data-cmd="fight"]');
    await advance(page, fight);
    await fight.click();
    const move = page.locator('#move-menu .battle-btn-move:enabled').first();
    await record(page, 'fight-club-real-battle');
    const switches = page.locator('#modal-party button:enabled:visible').and(page.getByRole('button', { name: 'Switch', exact: true }));
    await move.click();
    await fight.or(switches.first()).first().waitFor({ state: 'visible' });
    if (await switches.count()) await switches.first().click();
    await page.locator('#screen-battle').getByRole('button', { name: 'Settings', exact: true }).click();
    await page.locator('#modal-settings').getByRole('button', { name: 'Data', exact: true }).click();
    const dev = page.locator('#modal-settings details').filter({ hasText: 'Developer / Story tools' });
    if (await dev.getAttribute('open') === null) await dev.locator('summary').click();
    await dev.getByRole('button', { name: 'Dev: Auto-lose battle' }).click();
    const forfeit = page.locator('#pits-defeat-forfeit');
    await advance(page, forfeit);
    await forfeit.click();
    const confirmation = page.locator('#modal-game-confirm');
    const confirmationText = await confirmation.innerText();
    for (const fighter of saved.team) assert.ok(confirmationText.includes(fighter.nickname || fighter.name));
    await record(page, 'fight-club-forfeit-warning');
    await confirmButton(page, 'Cancel').click();
    assert.equal((await live(page, 'pits')).pits._activePickIds.length, 3);
    const beforeFailure = await page.evaluate(() => localStorage.getItem('pbs_story_save'));
    await forfeit.click();
    await denyStoryWrite(page, async () => {
      await confirmButton(page, 'OK').click();
      await page.locator('#pits-forfeit-status').getByText(/fighters are still here/).waitFor();
      assert.equal(await forfeit.evaluate(button => button === document.activeElement), true);
      assert.equal(await page.evaluate(() => localStorage.getItem('pbs_story_save')), beforeFailure);
      assert.equal((await live(page, 'pits')).pits._activePickIds.length, 3);
      assert.equal((await live(page, 'memorial')).memorial?.totalFallen || 0, 0);
      await record(page, 'fight-club-forfeit-write-denied');
    });
    await forfeit.click();
    await confirmButton(page, 'OK').click();
    await alert.getByText(/joined your party from the PC/).waitFor();
    await alert.getByRole('button', { name: 'OK' }).click();
    await advance(page, club);
    const after = await live(page, 'team', 'pcBox');
    assert.deepEqual(after.team.map(slot => slot.id), ['side-reserve']);
    assert.equal(after.pcBox.length, 0);

    const rematch = hub.getByRole('button', { name: /Random Gym Rematch/ });
    await rematch.click();
    await advance(page, fight);
    await reloadAndContinue(page);
    await advance(page, club);
    assert.equal((await live(page, 'eventIndex')).eventIndex, saved.eventIndex);
    await record(page, 'crucible-resumed-after-rematch');

    const safari = hub.getByRole('button', { name: /Safari Zone/ });
    await safari.click();
    await advance(page, paidSafari(page));
    await page.goBack();
    await confirmButton(page, 'OK').click();
    await alert.getByText(/warden takes back your unused Safari Balls/i).waitFor();
    assert.equal(await safSession(page), undefined);
    await record(page, 'crucible-safari-exit');
    await alert.getByRole('button', { name: 'OK' }).click();
    await advance(page, safari);

    const wild = hub.getByRole('button', { name: 'Wild Encounter', exact: true });
    const wildRun = page.locator('#story-catch-run-btn');
    const stocks = (await live(page, 'balls')).balls;
    await wild.click();
    await advance(page, wildRun);
    await page.goBack();
    await advance(page, wild);
    assert.deepEqual((await live(page, 'balls')).balls, stocks);
    await record(page, 'crucible-wild-back');

    await hub.getByRole('button', { name: /Save and quit to Story menu/ }).click();
    await page.locator('.story-menu-btn--collection').click();
    await page.getByRole('tab', { name: 'Memorial' }).click();
    const memorial = page.locator('#screen-collection [role="listitem"]');
    assert.equal(await memorial.count(), 3);
    await record(page, 'fight-club-memorial');
  });
} finally {
  await browser.close();
  results.status = results.findings.length ? 'failed' : 'passed';
  await writeFile(join(output, 'report.json'), JSON.stringify(results, null, 2));
  if (results.findings.length) process.exitCode = 1;
}
