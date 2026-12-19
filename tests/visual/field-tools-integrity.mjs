/* global state, settings */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });

async function assertControlReachable(control, description, { allowScroll = false } = {}) {
  await control.waitFor();
  if (allowScroll) await control.scrollIntoViewIfNeeded();
  const target = await control.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const hits = [0.25, 0.5, 0.75].map(fraction =>
      document.elementFromPoint(rect.x + rect.width * fraction, rect.y + rect.height / 2));
    return {
      inViewport: rect.width > 0 && rect.height > 0 && rect.left >= -1 && rect.top >= -1
        && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1,
      obstructions: hits.filter(hit => !element.contains(hit))
        .map(hit => hit?.id || hit?.getAttribute('class') || hit?.tagName || 'outside viewport'),
    };
  });
  assert.ok(target.inViewport, `${description} fits the viewport`);
  assert.deepEqual(target.obstructions, [], `${description} receives input across the middle of the control`);
}

async function dragByTouch(page, origin, destination, marker, finish) {
  await origin.scrollIntoViewIfNeeded();
  await destination.scrollIntoViewIfNeeded();
  const start = await origin.boundingBox();
  const end = await destination.boundingBox();
  const from = { x: start.x + start.width / 2, y: start.y + start.height / 2 };
  const to = { x: end.x + end.width * 0.75, y: end.y + end.height * 0.75 };
  const session = await page.context().newCDPSession(page);
  const touch = (type, point) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: point ? [{ ...point, id: 0 }] : [],
  });
  try {
    await touch('touchStart', from);
    for (let step = 1; step <= 6; step++) {
      await touch('touchMove', { x: from.x + (to.x - from.x) * step / 6, y: from.y + (to.y - from.y) * step / 6 });
    }
    await marker.waitFor({ timeout: 3000 });
    await touch(finish);
  } finally {
    await session.detach();
  }
}

try {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 568, height: 260 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.addInitScript(() => { window.__testHarness = true; });
    await context.route('**/*', route =>
      new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
    await context.route(/\/sprites\/gen5ani-shiny\/horsea\.gif$/, route => route.fulfill({ status: 404 }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url.href);
    await page.evaluate(async () => {
      await window.__testReady;
      await window.prepareGameData();
      const run = window.StoryMode.state;
      Object.assign(run, {
        active: true, runSeed: 63, _strngState: 123,
        // Revisit the first Gym town after earning its badge.
        eventIndex: window.STORY_EVENTS_RAW.findLastIndex(row => row[1] === 'City' && row[2] === 'City1'),
        badges: 1,
        citiesArrived: { 1: true },
        roadDiscoveriesEnabled: false,
        team: [
          { name: 'Pikachu', id: 'pilot', build: { m: ['Thunderbolt'], a: 'Static', evTrainFocus: ['atk'], _isShiny: false } },
          { name: 'Eevee', id: 'bench', build: { m: ['Tackle'], a: 'Run Away', _isShiny: false } },
        ],
        settings: { enabledGens: [1] },
        facilityIntros: { party: true },
        facilitiesSeen: { 1: { party: true } },
      });
      window.StoryMode.upgrades.save();
      window.StoryMode.enterCity();
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'pbs_story_save' && window.denyFieldToolSave) throw new Error('Save denied in test');
        return write.call(this, key, value);
      };
    });
    const city = page.locator('#screen-story-city');
    const openParty = city.locator('#story-city-field-tools [data-action-key="party"]');
    const party = page.locator('#modal-story-party');
    const partyClose = party.getByRole('button', { name: 'Close', exact: true });
    const summary = page.locator('#modal-summary');
    const summaryClose = summary.getByRole('button', { name: /^Close(?: summary)?$/ });
    const overview = summary.getByRole('tab', { name: 'Overview', exact: true });
    const inspector = party.locator('[data-action-key="party-member-pilot"]');
    const focusDetails = summary.locator('#sum-training-details > summary');
    const speedChip = summary.locator('[data-ev-focus="spe"]');
    const reorder = summary.getByRole('button', { name: 'Move down in party' });
    const isFocused = locator => locator.evaluate(control => control === document.activeElement);
    const assertSummaryInFrontOf = async underlying => {
      assert.equal(await underlying.getAttribute('inert'), '');
      const topDialog = await summary.getByRole('tab', { name: 'Overview' }).evaluate((tab, underlyingId) => {
        const parent = document.getElementById(underlyingId);
        const rect = tab.getBoundingClientRect();
        // Hit testing skips inert elements even when they are painted over the child.
        parent.inert = false;
        try {
          return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('.modal')?.id;
        } finally {
          parent.inert = true;
        }
      }, await underlying.getAttribute('id'));
      assert.equal(topDialog, 'modal-summary', 'Summary is painted in front of the Party dialog');
    };
    const snapshot = () => page.evaluate(() => {
      const run = window.StoryMode.state;
      const keys = team => team.map(slot => [slot.id, slot.build.evTrainFocus || []]);
      return {
        rng: run._strngState, live: keys(run.team),
        saved: keys(JSON.parse(localStorage.getItem('pbs_story_save')).team),
        legacyGender: run.team.find(slot => slot.id === 'pilot').build._gender ?? null,
      };
    });
    const readOnlySnapshot = () => page.evaluate(() => {
      const run = window.StoryMode.state;
      return { party: run.team, rng: run._strngState, save: localStorage.getItem('pbs_story_save') };
    });
    await city.locator('#scene-menu').tap();
    await openParty.waitFor();
    let inspectionBaseline = await readOnlySnapshot();
    const assertPartyActive = async () => {
      await party.waitFor();
      assert.equal(await city.getAttribute('inert'), '');
      assert.equal(await party.getAttribute('inert'), null);
      assert.equal(await summary.isVisible(), false);
      assert.equal(await party.evaluate(dialog => dialog.contains(document.activeElement)), true);
      assert.deepEqual(await readOnlySnapshot(), inspectionBaseline, 'opening or returning to Party is read-only');
    };
    const assertSummaryActive = async () => {
      await summary.waitFor();
      await assertSummaryInFrontOf(party);
      assert.equal(await summary.getAttribute('inert'), null);
      assert.match(await summary.locator('#sum-header-name').textContent(), /Pikachu/);
      assert.equal(await overview.getAttribute('aria-selected'), 'true');
      assert.equal(await isFocused(overview), true);
      await assertControlReachable(overview, 'Summary Overview tab on open');
      await assertControlReachable(summaryClose, 'Summary Close on open');
      assert.deepEqual(await readOnlySnapshot(), inspectionBaseline, 'opening Pokémon Details is read-only');
    };
    const tap = async (control, name, reachability) => {
      await assertControlReachable(control, name, reachability);
      await control.tap();
    };
    const enter = async (control, name, reachability) => {
      await assertControlReachable(control, name, reachability);
      assert.equal(await isFocused(control), true, `${name} has keyboard focus`);
      await page.keyboard.press('Enter');
    };

    await tap(openParty, 'Town Party button', { allowScroll: true });
    await assertPartyActive();

    const arrange = party.getByRole('button', { name: 'Arrange party' });
    await arrange.tap();
    for (const action of await party.locator(':is(.party-lead-btn,.party-sort-btn):enabled').all()) {
      const { width, height } = await action.boundingBox();
      assert.ok(width >= 44 && height >= 44, 'Party arrangement buttons have 44px touch targets');
    }
    if (viewport.width === 390) {
      const untouched = await snapshot();
      const source = party.locator('.party-drag-handle').first();
      const target = party.locator('.party-row').last();
      const marker = party.locator('.drop-after');
      await dragByTouch(page, source, target, marker, 'touchCancel');
      assert.deepEqual(await snapshot(), untouched, 'a canceled Party drag keeps live and saved order');
      await marker.waitFor({ state: 'hidden' });
      await dragByTouch(page, source, target, marker, 'touchEnd');
      assert.deepEqual((await snapshot()).saved, untouched.saved.slice().reverse(), 'a completed touch drop saves the new Party order');
      await party.locator('.party-row').first().getByRole('button', { name: 'Move down', exact: true }).click();
      assert.deepEqual(await snapshot(), untouched);
    }
    await party.getByRole('button', { name: 'Done arranging' }).tap();
    const starting = await snapshot();
    inspectionBaseline = await readOnlySnapshot();
    for (const action of ['Open', 'Reopen']) {
      await tap(inspector, `${action} Pokémon Details by touch`, { allowScroll: true });
      await assertSummaryActive();
      await tap(summaryClose, 'Close Pokémon Details by touch');
      await assertPartyActive();
      assert.equal(await isFocused(inspector), true, 'closing Details restores the same Party member');
    }
    await tap(partyClose, 'Close Party by touch', { allowScroll: true });
    await party.waitFor({ state: 'hidden' });
    assert.equal(await city.getAttribute('inert'), null);
    assert.equal(await isFocused(openParty), true);
    assert.deepEqual(await readOnlySnapshot(), inspectionBaseline);

    await enter(openParty, 'Town Party button', { allowScroll: true });
    await assertPartyActive();
    for (let tabs = 0; tabs < 10 && !await isFocused(inspector); tabs++) await page.keyboard.press('Tab');
    await enter(inspector, 'Open Pokémon Details by keyboard', { allowScroll: true });
    await assertSummaryActive();
    await page.keyboard.press('Escape');
    await assertPartyActive();
    assert.equal(await isFocused(inspector), true, 'Escape restores the same Party member');
    await enter(inspector, 'Reopen Pokémon Details by keyboard', { allowScroll: true });
    await assertSummaryActive();
    const slotNav = summary.locator('#sum-nav-down');
    await slotNav.click();
    await summary.locator('#sum-nav-up').click();
    assert.deepEqual(await snapshot(), starting, 'browsing the party leaves the encounter seed alone');
    await focusDetails.click();
    await page.evaluate(() => { window.denyFieldToolSave = true; });
    await speedChip.click();
    assert.equal(await speedChip.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await snapshot(), starting, 'denied EV-focus edit changes neither live nor saved state');
    assert.equal(await isFocused(speedChip), true);
    const saveAlert = page.locator('#upgrade-save-alert');
    assert.equal(await summary.locator('#upgrade-save-alert').count(), 1);
    await reorder.click();
    assert.deepEqual(await snapshot(), starting, 'denied party edit leaves the stored and live order identical');
    await page.keyboard.press('Escape');
    assert.equal(await isFocused(inspector), true);
    assert.equal(await saveAlert.evaluate(alert => alert.parentElement === document.body), true);
    await inspector.click();
    assert.equal(await summary.locator('#upgrade-save-alert').count(), 1);

    await page.evaluate(() => { window.denyFieldToolSave = false; });
    await summary.getByRole('tab', { name: 'Overview' }).focus();
    await page.keyboard.press('Tab');
    assert.equal(await isFocused(saveAlert.getByRole('button', { name: 'Back up now' })), true);
    await page.keyboard.press('Tab');
    assert.equal(await isFocused(saveAlert.getByRole('button', { name: 'Retry' })), true);
    await page.keyboard.press('Enter');
    await saveAlert.waitFor({ state: 'hidden' });
    await focusDetails.click();
    await speedChip.click();
    assert.equal(await isFocused(speedChip), true);
    await slotNav.click();
    await summary.locator('#sum-nav-up').click();
    assert.equal(await speedChip.getAttribute('aria-pressed'), 'true');
    await reorder.click();
    const updated = await snapshot();
    assert.deepEqual(updated.live, [['bench', []], ['pilot', ['atk', 'spe']]]);
    assert.deepEqual(updated.saved, updated.live);
    await page.keyboard.press('Escape');
    assert.equal(await summary.isVisible(), false);
    assert.equal(await party.getAttribute('inert'), null);
    assert.equal(await isFocused(inspector), true, 'Summary returns to the same Pokémon after the Party rows repaint');
    await page.keyboard.press('Escape');
    await party.waitFor({ state: 'hidden' });
    assert.equal(await city.getAttribute('inert'), null);
    assert.equal(await isFocused(openParty), true, 'closing Party restores the town control');

    await page.evaluate(() => {
      const run = window.StoryMode.state;
      run.badges = 1;
      run.scenesShown = { 'tutorial-first-pokemon-center': true };
      run.pcBox = [
        { name: 'Horsea', id: 'mint', build: { m: ['Bubble'], a: 'Swift Swim', _isShiny: true } },
        { name: 'Pichu', id: 'volt', unsellable: true, build: { m: ['Thunder Shock'], a: 'Static', _isShiny: false } },
        { name: 'Abra', id: 'spare', build: { m: ['Teleport'], a: 'Synchronize', _isShiny: false } },
      ];
      window.StoryMode.upgrades.save();
      window.StoryMode.enterPokemonCenter();
    });
    const center = page.locator('#screen-story-pokemoncenter');
    const box = center.locator('#story-pc-box-grid');
    const horsea = box.locator('[data-pc-id="mint"]');
    const search = center.getByRole('searchbox');
    const type = center.getByRole('combobox', { name: 'Filter by type' });
    const shiny = center.getByRole('button', { name: 'Shinies only' });
    await horsea.waitFor();
    await horsea.locator('img[src="sprites/gen5ani/horsea.gif"]').waitFor();
    const bound = box.locator('[data-pc-id="volt"]');
    await bound.getByText('This partner is protected by the story.').waitFor();
    assert.equal(await bound.getByRole('button', { name: 'Release', exact: true }).count(), 0);
    const spare = box.locator('[data-pc-id="spare"]');
    const release = spare.getByRole('button', { name: 'Release', exact: true });
    const releaseConfirm = page.locator('#modal-game-confirm');
    const beforeRelease = await page.evaluate(() => localStorage.getItem('pbs_story_save'));
    await release.press('Enter');
    await releaseConfirm.getByRole('button', { name: 'Cancel', exact: true }).click();
    assert.equal(await isFocused(release), true);
    assert.equal(await page.evaluate(() => localStorage.getItem('pbs_story_save')), beforeRelease);
    await page.keyboard.press('Enter');
    await page.evaluate(() => { window.denyFieldToolSave = true; });
    await releaseConfirm.getByRole('button', { name: 'OK', exact: true }).click();
    await saveAlert.waitFor();
    assert.equal(await isFocused(release), true);
    assert.equal(await page.evaluate(() => localStorage.getItem('pbs_story_save')), beforeRelease);
    await page.evaluate(() => { window.denyFieldToolSave = false; });
    await page.keyboard.press('Enter');
    await releaseConfirm.getByRole('button', { name: 'OK', exact: true }).click();
    await spare.waitFor({ state: 'hidden' });
    assert.equal(await isFocused(center.locator('#story-pc-tab-storage-btn')), true, 'Release returns focus to the Storage control');
    await center.locator('#story-pc-live').getByText('Released Abra.', { exact: true }).waitFor();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')).pcBox.map(slot => slot.id)), ['mint', 'volt']);
    if (viewport.width === 390) {
      await page.setViewportSize({ width: 820, height: 1180 });
      const roster = () => page.evaluate(() => ['team', 'pcBox'].map(zone => [
        window.StoryMode.state[zone].map(slot => slot.id),
        JSON.parse(localStorage.getItem('pbs_story_save'))[zone].map(slot => slot.id),
      ]));
      const original = await roster();
      const source = center.locator('[data-pc-zone="team"] [data-pc-id="pilot"] .pc-drag-handle');
      const marker = box.locator('.pc-drop-before,.pc-drop-after').first();
      await dragByTouch(page, source, bound, marker, 'touchCancel');
      assert.deepEqual(await roster(), original, 'a canceled PC touch drag preserves both live and saved rosters');
      await marker.waitFor({ state: 'hidden' });
      await dragByTouch(page, source, bound, marker, 'touchEnd');
      const deposited = box.locator('[data-pc-id="pilot"]');
      await deposited.getByRole('button', { name: 'Withdraw', exact: true }).click();
      assert.deepEqual(await roster(), original, 'a completed PC touch drop deposits the Pokémon, which can be withdrawn');
      await page.setViewportSize(viewport);
    }
    await center.locator('.pc-box-tools > summary').click();
    await shiny.press('Enter');
    assert.equal(await shiny.getAttribute('aria-pressed'), 'true');
    assert.equal(await isFocused(shiny), true);
    assert.equal(await box.locator('[data-pc-id="volt"]').count(), 0);
    await search.fill('missing');
    await box.getByRole('button', { name: 'Clear filters' }).click();
    assert.equal(await isFocused(search), true);
    assert.equal(await search.inputValue(), '');
    assert.equal(await shiny.getAttribute('aria-pressed'), 'false');
    await type.selectOption('Water');
    assert.equal(await box.locator('[data-pc-id="volt"]').count(), 0);
    await horsea.getByRole('button', { name: 'Withdraw' }).click();
    assert.equal(await type.inputValue(), '');
    await box.locator('[data-pc-id="volt"]').waitFor();
    assert.deepEqual(await page.evaluate(() => window.StoryMode.state.pcBox.map(slot => slot.id)), ['volt']);

    await page.evaluate(async () => {
      settings.animations = false;
      settings.battleSpeed = 'instant';
      state.mode = 'pve';
      state.p1Draft = [
        { name: 'Pikachu', build: { a: 'Static', m: ['Thunderbolt'] } },
        { name: 'Raichu', build: { a: 'Static', m: ['Thunderbolt'] } },
      ];
      state.p2Draft = [{ name: 'Blissey', build: { a: 'Natural Cure', m: ['Seismic Toss'] } }];
      await window.startBattle();
    });
    const battle = page.locator('#screen-battle');
    const battleParty = page.locator('#modal-party');
    const switchCommand = battle.locator('[data-cmd="party"]');
    const firstSummary = battleParty.locator('[data-action-key="summary-0"]');
    await switchCommand.focus();
    await page.keyboard.press('Enter');
    await battleParty.waitFor();
    assert.equal(await battle.getAttribute('inert'), '');
    assert.equal(await isFocused(firstSummary), true);
    await page.keyboard.press('Enter');
    await summary.waitFor();
    await assertSummaryInFrontOf(battleParty);
    await page.keyboard.press('Escape');
    assert.equal(await isFocused(firstSummary), true);
    await page.keyboard.press('Escape');
    await battleParty.waitFor({ state: 'hidden' });
    assert.equal(await battle.getAttribute('inert'), null);
    assert.equal(await isFocused(switchCommand), true);

    // Exercise the compatibility presentation of a mandatory replacement. The
    // separate classic-native-pivot browser suite plays the simulator's real KO.
    await page.evaluate(() => {
      state.battleEngine = 'compatibility';
      state.pActive.currentHp = 0;
      window.openParty(true);
    });
    await battleParty.waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await battleParty.isVisible(), true);
    assert.equal(await battleParty.locator('#btn-cancel-party').isDisabled(), true);
    assert.equal(await battleParty.locator('[data-action-key="switch-0"]').isDisabled(), true);
    assert.equal(await battleParty.locator('[data-action-key="switch-1"]').isEnabled(), true);
    await firstSummary.tap({ timeout: 3000 });
    await summary.waitFor();
    await assertSummaryInFrontOf(battleParty);
    await page.keyboard.press('Escape');
    assert.equal(await isFocused(firstSummary), true);
    await page.evaluate(() => window.showScreen('screen-menu'));
    await battleParty.waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#screen-menu').getAttribute('inert'), null);
    assert.deepEqual(errors, []);
    console.log(`Field and battle tools passed at ${viewport.width}×${viewport.height}.`);
    await context.close();
  }
} finally {
  await browser.close();
}
