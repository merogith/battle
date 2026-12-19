import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { chromium } from 'playwright';

const base = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5177/battle.html');
const output = process.env.BATTLE_PLAYTEST_OUT || '/tmp/battle-facilities-playtest';
const compact = process.env.BATTLE_FACILITY_SHORT === '1';
const fixture = new URL(base);
fixture.searchParams.set('testmega', '1');
const report = {
  status: 'passed',
  fixture: 'City 7 debug save with six badges and 50,000 gold. Party IDs, a Vulpix, and one HP Up are seeded for facility checks.',
  viewport: compact ? { width: 568, height: 260 }
    : process.env.BATTLE_FACILITY_NARROW === '1' ? { width: 320, height: 568 }
      : { width: 390, height: 844 },
  findings: [],
  observations: [],
  trace: [],
};

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });
const context = await browser.newContext({
  viewport: report.viewport,
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
});
const page = await context.newPage();
page.setDefaultTimeout(7000);
const externalHosts = new Set();
await page.route('**/*', route => {
  const url = new URL(route.request().url());
  if (url.origin === base.origin || url.protocol === 'data:') return route.continue();
  externalHosts.add(url.host);
  return route.abort();
});
page.on('pageerror', error => report.findings.push({ area: 'browser', message: error.message }));

const city = page.locator('#screen-story-city');
const explore = page.locator('#screen-story-city [data-action-key]');
const closedTutorial = '.story-tutorial-overlay .story-tutorial-continue:visible, ' +
  'button[data-narr-continue="1"]:visible, #modal-game-alert:not(.hidden) button:visible';
const confirm = page.locator('#modal-game-confirm');
let current;

async function uiState() {
  return page.evaluate(() => ({
    screens: [...document.querySelectorAll('.screen:not(.hidden)')].map(el => el.id),
    dialogs: [...document.querySelectorAll('.modal:not(.hidden), .story-tutorial-overlay')]
      .map(el => el.id || el.querySelector('.story-dialog-nameplate')?.textContent || el.className),
  }));
}

async function ready(target) {
  let seenUnobstructed = false;
  for (let i = 0; i < 45; i++) {
    const overlay = page.locator(closedTutorial).filter({ visible: true }).last();
    if (await overlay.count()) {
      const label = await overlay.evaluate(button => {
        const dialog = button.closest('.story-tutorial-overlay, .modal, .story-narrative-overlay');
        return (dialog || button).innerText.trim();
      });
      if (current) current.dialogs.push(label);
      await overlay.click();
      seenUnobstructed = false;
      continue;
    }
    const unobstructed = await target.isVisible();
    if (unobstructed && seenUnobstructed) return;
    seenUnobstructed = unobstructed;
    await page.waitForTimeout(150);
  }
  assert.fail(`Could not reach ${target} | ${JSON.stringify(await uiState())}`);
}

async function loadGame(tab, url) {
  await tab.goto(url.href, { waitUntil: 'commit', timeout: 35000 });
  await tab.locator('#app-loading-overlay').waitFor({ state: 'attached', timeout: 35000 });
  await tab.locator('#app-loading-overlay').waitFor({ state: 'hidden', timeout: 35000 });
}

async function openServices(tab) {
  const hub = tab.locator('#screen-story-city');
  if (await hub.getAttribute('data-view') === 'services') return;
  if (await hub.getAttribute('data-view') === 'menu') await hub.locator('#scene-back').click();
  await hub.locator('#scene-town').click();
  await hub.locator('[data-place-view="services"]').click();
}

async function visit(key) {
  await ready(city);
  if (key === 'bag' || key === 'party') {
    while (['services','town'].includes(await city.getAttribute('data-view'))) await city.locator('#scene-back').click();
    if (await city.getAttribute('data-view') !== 'menu') await city.locator('#scene-menu').click();
  } else await openServices(page);
  const control = city.locator(`[data-action-key="${key}"]`);
  await ready(control);
  await control.click();
}

async function assertGoldIsClear(goldSelector) {
  const [gold, gear] = await Promise.all([
    page.locator(goldSelector).boundingBox(),
    page.locator('button.icon-btn.settings-btn').boundingBox(),
  ]);
  assert.ok(gold && gear, 'Gold and Settings must both be visible');
  assert.ok(gold.x + gold.width <= gear.x, 'Settings must leave the gold total readable');
}

async function assertHeaderFits(facility) {
  const layout = await facility.evaluate(screen => {
    const headers = screen.querySelectorAll('.story-shop-header-row, .story-link-header-row');
    const header = [...headers].find(el => el.getBoundingClientRect().height);
    if (!header) return null;
    const title = header.querySelector('.story-screen-head-text');
    const back = header.querySelector('.story-shop-back-btn');
    const gear = document.querySelector('button.icon-btn.settings-btn');
    const talk = header.querySelector('.story-npc-dialog > summary');
    const gold = header.querySelector('.story-gold-inline');
    const titleText = document.createRange();
    titleText.selectNodeContents(title);
    const labels = [
      ...[...titleText.getClientRects()].map(box => ['title', box]),
      ...[back, gear, talk, gold].filter(Boolean).map(el => [el.textContent.trim() || el.getAttribute('aria-label'), el.getBoundingClientRect()]),
    ].filter(([, box]) => box.width > 0 && box.height > 0);
    const overlap = labels.flatMap(([label, box], i) => labels.slice(i + 1).filter(([otherLabel, other]) => label !== otherLabel
      && Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1
      && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 1)
      .map(([otherLabel]) => [label, otherLabel]));
    const frame = header.getBoundingClientRect();
    return {
      clipped: labels.filter(([, box]) => box.left < frame.left - 1 || box.right > frame.right + 1).map(([label]) => label),
      overlap,
      back: [back.getBoundingClientRect().width, back.getBoundingClientRect().height],
      font: getComputedStyle(title).fontFamily,
    };
  });
  assert.ok(layout, 'the facility header is visible');
  assert.deepEqual(layout.overlap, [], 'facility title, Back, Talk, Gold and Settings must not cross');
  assert.deepEqual(layout.clipped, [], 'facility header labels must remain in its frame');
  assert.ok(layout.back.every(size => size >= 43), 'facility Back has a touch-sized target');
  assert.match(layout.font, /system-ui/);
  return layout;
}

async function mark(label, detail) {
  const state = await uiState();
  const screenshot = `${String(report.trace.length + 1).padStart(2, '0')}-${label}.png`;
  await page.screenshot({ path: join(output, screenshot), animations: 'disabled' });
  report.trace.push({
    step: label,
    ...state,
    dialogs: [...(current?.dialogs || []), ...state.dialogs],
    screenshot,
    detail,
  });
  if (current) current.dialogs.length = 0;
}

async function saved() {
  return page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')));
}

async function decide(label, evidence) {
  await confirm.waitFor({ state: 'visible' });
  const message = await confirm.locator('p').innerText();
  current.dialogs.push(message);
  if (evidence) await mark(evidence, { selection: label });
  await confirm.getByRole('button', { name: label, exact: true }).click();
  await confirm.waitFor({ state: 'hidden' });
  return message;
}

async function back(screen, origin) {
  const control = page.locator(`#${screen} .story-shop-back-btn`);
  await ready(control);
  await assertHeaderFits(page.locator(`#${screen}`));
  if (origin) await control.press('Enter');
  else await control.click();
  await ready(city);
  if (origin) {
    const entry = city.locator(`[data-action-key="${origin}"]`);
    assert.equal(await entry.evaluate(node => node === document.activeElement), true, `Back from ${screen} restores focus to ${origin}`);
  }
}

async function resumeCity() {
  await loadGame(page, base);
  const start = page.locator('.menu-btn-quickplay--story');
  await ready(start);
  await start.click();
  const resume = page.getByRole('button', { name: /Continue Run/ });
  await ready(resume);
  await resume.click();
  await ready(city);
}

async function step(name, action) {
  current = { name, dialogs: [] };
  try {
    await action();
    console.log(`PASS ${name}`);
  } catch (error) {
    report.status = 'failed';
    const message = stripVTControlCharacters(error.message);
    report.findings.push({ area: name, message });
    console.error(`FAIL ${name} ${message}`);
    await mark(`${name}-error`).catch(() => {});
    if (await confirm.isVisible()) await decide('Cancel').catch(() => {});
    const exit = page.locator('.screen:not(.hidden) .story-shop-back-btn:visible').first();
    if (await exit.isVisible()) {
      await ready(exit).then(() => exit.click()).catch(() => {});
    }
  } finally {
    current = null;
  }
}

try {
  await loadGame(page, fixture);
  await ready(city);
  await page.evaluate(() => {
    const run = window.StoryMode.state;
    // The debug route builds a party without the IDs normally set by catches.
    run.team.forEach((slot, index) => { slot.id ||= `facility-fixture-${index}`; });
    const last = run.team.length - 1;
    run.team[last] = { ...run.team[last], name: 'Vulpix', build: window.makeBuild('Vulpix') };
    const charizard = run.team.find(slot => slot.name === 'Charizard');
    charizard.build.ivs = { ...charizard.build.ivs, hp: 18 };
    run.inventory.hpUp = 1;
    for (const id of ['protein', 'iron', 'calcium', 'zinc', 'carbos']) run.inventory[id] = 1200;
    window.StoryMode.upgrades.save();
  });
  const initial = await saved();
  assert.equal(initial.badges, 6);
  assert.ok(initial.team.find(slot => slot.name === 'Charizard'));
  await mark('city-7-hub', { actions: await explore.allInnerTexts() });

  await step('pokemart', async () => {
    await visit('mart');
    const card = page.locator('#story-shop-grid [data-item-id="pokeBall"]');
    const buy = card.getByRole('button', { name: 'Buy' });
    await ready(buy);
    const before = await saved();
    const ballCount = await page.evaluate(() => window.StoryMode.state.balls?.poke || 0);
    if (ballCount !== (before.balls?.poke || 0)) {
      report.observations.push({
        area: 'first Mart visit',
        message: `The welcome gift was displayed and added to the live bag (${ballCount}), but the primary save still contained ${before.balls?.poke || 0} until another save occurred.`,
      });
    }
    const price = Number((await card.locator('.price').innerText()).replace(/[^0-9]/g, ''));
    assert.ok(price > 0);
    await buy.click();
    await page.waitForFunction(gold => JSON.parse(localStorage.getItem('pbs_story_save')).gold === gold, before.gold - price);
    const after = await saved();
    assert.equal(after.gold, before.gold - price);
    assert.equal(after.balls.poke, ballCount + 1);
    await mark('pokemart-purchase', { item: 'Poké Ball', price, before: ballCount, after: after.balls.poke });
    await back('screen-story-shop', 'mart');
  });

  await step('pokemon-center', async () => {
    await visit('center');
    const center = page.locator('#screen-story-pokemoncenter');
    const member = center.locator('.pc-card[data-pc-row="party"]').filter({ hasText: 'Lucario' });
    const deposit = member.getByRole('button', { name: 'Deposit' });
    await ready(deposit);
    await deposit.click();
    const stored = center.locator('.pc-card[data-pc-row="pc"]').filter({ hasText: 'Lucario' });
    const withdraw = stored.getByRole('button', { name: 'Withdraw' });
    await ready(withdraw);
    assert.ok((await saved()).pcBox.some(slot => slot.name === 'Lucario'));
    const boxTools = center.locator('.pc-box-tools');
    const shiny = boxTools.getByRole('button', { name: 'Shinies only' });
    assert.equal(await boxTools.evaluate(details => details.open), false);
    await boxTools.locator('summary').click();
    await shiny.press('Enter');
    assert.equal(await shiny.getAttribute('aria-pressed'), 'true');
    assert.equal(await shiny.evaluate(button => button === document.activeElement), true);
    await shiny.press('Enter');
    await boxTools.locator('summary').click();
    const search = center.getByRole('searchbox', { name: 'Search PC box by name' });
    await search.fill('Lucario');
    await mark('pc-lucario-deposited');
    await withdraw.click();
    await ready(deposit);
    const run = await saved();
    assert.ok(run.team.some(slot => slot.name === 'Lucario'));
    assert.ok(!run.pcBox.some(slot => slot.name === 'Lucario'));
    await mark('pc-lucario-withdrawn');
    await back('screen-story-pokemoncenter', 'center');
  });

  /**
   * All three training facilities use the same governed confirm flow.
   * Check that cancel changes neither cash nor build, then buy the same preview.
   */
  async function train(key, kind, optionSelector, attr, field) {
    await visit(key);
    const facility = page.locator('#screen-story-tutor');
    const partner = facility.locator('.story-tutor-mon-toggle').filter({ hasText: 'Charizard' });
    await ready(partner);
    await assertGoldIsClear('#story-tutor-gold');
    if (kind === 'move') {
      const info = facility.getByRole('button', { name: 'Summary for Charizard', exact: true });
      await partner.focus();
      await page.keyboard.press('Tab');
      assert.equal(await info.evaluate(button => button === document.activeElement), true, 'Summary follows the expansion control in tab order');
      assert.ok(await info.evaluate(button => {
        const rect = button.getBoundingClientRect();
        return rect.width >= 43 && rect.height >= 43 && button.previousElementSibling.classList.contains('story-tutor-mon-toggle');
      }));
      const expanded = await partner.getAttribute('aria-expanded');
      const summary = page.locator('#modal-summary');
      for (const key of ['Enter', 'Space']) {
        await page.keyboard.press(key);
        await summary.waitFor({ state: 'visible' });
        assert.match(await summary.locator('#sum-header-name').innerText(), /Charizard/);
        await page.keyboard.press('Escape');
        await summary.waitFor({ state: 'hidden' });
        await page.waitForFunction(() => document.activeElement?.matches('.story-mon-info-btn'));
        assert.equal(await info.evaluate(button => button === document.activeElement), true);
        assert.equal(await partner.getAttribute('aria-expanded'), expanded, 'Inspecting never changes the expanded card');
      }
    }
    await partner.tap();
    if (kind === 'nature') await facility.getByText('Compare all natures', { exact: true }).tap();
    const option = facility.locator(optionSelector).first();
    await ready(option);
    const selection = await option.getAttribute(attr);
    assert.ok(selection);
    const before = await saved();
    const beforeBuild = before.team.find(slot => slot.name === 'Charizard').build;
    await option.tap();
    const apply = facility.locator(`.tx-confirm-bar-btn[data-action="${kind}"]:enabled`);
    await ready(apply);
    const confirmation = await apply.innerText();
    assert.match(confirmation, /Confirm/i);
    if (key === 'tutor') {
      await page.evaluate(() => window.showToast('💾 Saved', 1100, { saved: true }));
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      assert.ok(await apply.evaluate(button => {
        const bar = button.closest('.tx-confirm-bar').getBoundingClientRect();
        return [...document.querySelectorAll('.story-save-toast')].every(toast => {
          const box = toast.getBoundingClientRect();
          return getComputedStyle(toast).visibility === 'hidden' || !box.width || !box.height
            || box.bottom <= bar.top || box.top >= bar.bottom || box.right <= bar.left || box.left >= bar.right;
        });
      }), 'a routine save receipt must leave the lesson price and replacement readable');
    }
    await mark(`${key}-preview`, { selection });
    await apply.tap();
    const text = await decide('Cancel', key === 'tutor' ? 'tutor-purchase-confirmation' : undefined);
    const cancelled = await saved();
    assert.equal(cancelled.gold, before.gold);
    assert.deepEqual(cancelled.team.find(slot => slot.name === 'Charizard').build, beforeBuild);
    if (!(await apply.isVisible())) await option.tap();
    await apply.tap();
    await decide('OK');
    await page.waitForFunction(({ field, selection }) => {
      const run = JSON.parse(localStorage.getItem('pbs_story_save'));
      const value = run.team.find(slot => slot.name === 'Charizard').build[field];
      return Array.isArray(value) ? value.includes(selection) : value === selection;
    }, { field, selection });
    const after = await saved();
    assert.ok(after.gold < before.gold);
    await mark(`${key}-committed`, { selection, cost: before.gold - after.gold, confirmation: text });
    await back('screen-story-tutor', key);
  }

  await step('move-tutor', () => train('tutor', 'move',
    'button.tx-card[data-card-kind="move"]:not([data-disabled="1"]):not([data-equipped="1"]):not([disabled]):visible',
    'data-card-value', 'm'));
  await step('battle-dojo', () => train('dojo', 'item',
    'button.tx-card[data-card-kind="item"]:not([data-disabled="1"]):not([data-equipped="1"]):not([data-card-value="None"]):not([data-active="1"]):not([disabled]):visible',
    'data-card-value', 'i'));
  await step('nature-rater', () => train('nature', 'nature',
    'button.tx-nature-cell[data-nature]:not([disabled]):visible', 'data-nature', 'n'));

  await step('ev-trainer', async () => {
    await visit('evtrainer');
    const facility = page.locator('#screen-story-evtrainer');
    const partner = facility.locator('.story-tutor-mon-toggle').filter({ hasText: 'Charizard' });
    await ready(partner);
    await assertGoldIsClear('#story-evtrainer-gold');
    if (await partner.getAttribute('aria-expanded') !== 'true') await partner.tap();
    const editor = facility.getByRole('form', { name: 'Manual EV allocation' });
    const plans = editor.getByRole('combobox', { name: 'Choose an EV preset' });
    const hp = editor.getByRole('spinbutton', { name: 'HP EVs', exact: true });
    const speed = editor.getByRole('spinbutton', { name: 'Speed EVs', exact: true });
    const fillHP = editor.getByRole('button', { name: 'Fill HP', exact: true });
    const expectPreview = (spread) => page.waitForFunction(expected => {
      const form = document.querySelector('#screen-story-evtrainer [data-ev-manual]');
      return Object.entries(expected).every(([stat, value]) => form?.elements.namedItem(stat)?.value === String(value));
    }, spread, { timeout: 2_000 });
    assert.equal(await editor.getByRole('spinbutton').count(), 6);
    assert.equal(await editor.getByRole('button', { name: 'Recommended' }).isVisible(), true);
    for (const control of [hp, fillHP, plans]) {
      assert.match(await control.evaluate(el => getComputedStyle(el).fontFamily), /system-ui/);
      assert.ok((await control.boundingBox()).height >= 44, `${control} has a touch-sized target`);
    }

    const before = await saved();
    await plans.selectOption('equal');
    assert.equal(await hp.inputValue(), '84');
    assert.equal((await saved()).gold, before.gold, 'previewing a preset does not spend Gold');
    const buy = editor.getByRole('button', { name: 'Review changes · 5,000G', exact: true });
    await buy.tap();
    await decide('OK');
    await page.waitForFunction(gold => JSON.parse(localStorage.getItem('pbs_story_save')).gold === gold, before.gold - 5000);
    const after = await saved();
    assert.deepEqual(after.team.find(slot => slot.name === 'Charizard').build.evs,
      { hp: 84, atk: 84, def: 84, spa: 84, spd: 84, spe: 84 });
    await mark('ev-trainer-equal-spread', { cost: before.gold - after.gold, totalEVs: 504 });

    await fillHP.tap();
    assert.equal(await hp.inputValue(), '90', 'Fill spends only the six EVs available');
    await speed.fill('99');
    assert.match(await editor.locator('[data-ev-manual-status]').innerText(), /Remove 15 EVs/);
    assert.equal(await editor.locator('[data-ev-manual-gold]').isEnabled(), false);
    await hp.fill('76');
    await speed.fill('92');
    assert.equal(await editor.getByRole('button', { name: 'Fill Speed', exact: true }).isVisible(), true);
    assert.match(await editor.locator('[data-ev-row="spe"] [data-ev-delta]').innerText(), /^\+/);
    await speed.scrollIntoViewIfNeeded();
    assert.match(await facility.locator('[data-ev-budget]').innerText(), /504 \/ 510 EVs/);
    assert.equal(await facility.locator('[data-ev-budget]').evaluate(el => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    }), true, 'the budget stays visible while editing the last row');
    await mark('ev-trainer-live-preview', { totalEVs: 504 });
    const review = editor.getByRole('button', { name: 'Review changes · 1,000G', exact: true });
    await review.tap();
    await decide('Cancel');
    assert.equal((await saved()).gold, after.gold);
    assert.equal(await hp.inputValue(), '76');
    await review.tap();
    await decide('OK');
    await page.waitForFunction(gold => JSON.parse(localStorage.getItem('pbs_story_save')).gold === gold, after.gold - 1000);
    const paidSpread = { hp: 76, atk: 84, def: 84, spa: 84, spd: 84, spe: 92 };
    assert.deepEqual((await saved()).team.find(slot => slot.name === 'Charizard').build.evs, paidSpread);
    assert.equal(await hp.inputValue(), '76');
    await mark('ev-trainer-manual-distribution', { cost: 1000, totalEVs: 504 });
    await editor.getByRole('button', { name: 'Clear', exact: true }).tap();
    await expectPreview({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
    assert.deepEqual((await saved()).team.find(slot => slot.name === 'Charizard').build.evs, paidSpread);
    await editor.getByRole('button', { name: 'Undo', exact: true }).tap();
    await expectPreview(paidSpread);
    assert.deepEqual((await saved()).team.find(slot => slot.name === 'Charizard').build.evs, paidSpread);
    await back('screen-story-evtrainer', 'evtrainer');
  });

  await step('colress', async () => {
    await visit('colress');
    if (compact) {
      const lesson = page.getByRole('dialog', { name: 'Colress', exact: true });
      const reader = lesson.getByRole('group', { name: 'Tutorial text' });
      const proceed = lesson.getByRole('button', { name: /Continue/ });
      await reader.waitFor();
      await page.waitForFunction(() => document.activeElement.classList.contains('story-tutorial-scene'));
      const readingStart = await reader.evaluate(el => ({
        scrollTop: el.scrollTop,
        pageTop: el.querySelector('.story-dialog-text').getBoundingClientRect().top,
        bottom: el.getBoundingClientRect().bottom,
      }));
      assert.equal(readingStart.scrollTop, 0);
      assert.ok(readingStart.pageTop >= 0 && readingStart.pageTop < readingStart.bottom, 'Lesson starts on its first paragraph');
      const footer = await proceed.boundingBox();
      assert.ok(footer.y >= 0 && footer.y + footer.height <= report.viewport.height && footer.height >= 44, 'Continue fits while reading');
      await mark('colress-lesson-start', readingStart);
      await page.keyboard.press('End');
      await page.waitForFunction(() => document.querySelector('.story-tutorial-scene').scrollTop > 0);
      await page.keyboard.press('Tab');
      assert.ok(await proceed.evaluate(el => document.activeElement === el));
      await page.keyboard.press('Shift+Tab');
      assert.ok(await reader.evaluate(el => document.activeElement === el));
      await mark('colress-lesson-end');
      await proceed.tap();
    }
    const facility = page.locator('#screen-story-colress');
    const partner = facility.locator('.story-tutor-mon-toggle').filter({ hasText: 'Charizard' });
    await ready(partner);
    await assertGoldIsClear('#story-colress-gold');
    await partner.tap();
    const type = facility.locator('.tx-tera-grid [data-tera-type]:not([data-current="1"])').first();
    await ready(type);
    const types = await facility.locator('[data-tera-type]').evaluateAll(buttons => buttons.map(button => button.dataset.teraType));
    assert.equal(types.length, 18, 'all ordinary Tera types are present');
    assert.equal(new Set(types).size, 18, 'each Tera type is a single action');
    const suggested = facility.locator('[data-tera-recommended]');
    assert.ok(await suggested.count(), 'Charizard has a suggested type');
    assert.match(await suggested.first().getAttribute('aria-label'), /suggested/);
    const selection = await type.getAttribute('data-tera-type');
    const before = await saved();
    await type.tap();
    await decide('OK');
    await page.waitForFunction(gold => JSON.parse(localStorage.getItem('pbs_story_save')).gold === gold, before.gold - 5000);
    const after = await saved();
    const build = after.team.find(slot => slot.name === 'Charizard').build;
    assert.equal(build.gimmick, 'TERA');
    assert.equal(build.teraType, selection);
    assert.equal(build.i, before.team.find(slot => slot.name === 'Charizard').build.i);
    await mark('colress-tera-purchase', { type: selection, cost: before.gold - after.gold, item: build.i });
    const voucher = facility.getByRole('checkbox', { name: /Use a Wishing Piece/ });
    await voucher.tap();
    assert.equal(await voucher.isChecked(), true);
    const alternative = facility.locator('.tx-tera-grid [data-tera-type]:not([data-current="1"])').first();
    const voucherType = await alternative.getAttribute('data-tera-type');
    await alternative.tap();
    await confirm.waitFor({ state: 'visible' });
    assert.match(await confirm.innerText(), /Uses one Wishing Piece/);
    await decide('OK');
    const paidWithVoucher = await saved();
    assert.equal(paidWithVoucher.team.find(slot => slot.name === 'Charizard').build.teraType, voucherType);
    assert.equal(paidWithVoucher.gold, after.gold);
    assert.equal(paidWithVoucher.inventory.wishingPiece || 0, after.inventory.wishingPiece - 1);
    await mark('colress-tera-voucher', { type: voucherType, voucherCost: 1 });
    await back('screen-story-colress');
  });

  await step('battle-mentor', async () => {
    await visit('mentor');
    const facility = page.locator('#screen-story-mentor');
    const build = facility.locator('.story-tutor-mon').filter({ hasText: 'Charizard' }).locator('[data-fastbuild-open]');
    await ready(build);
    await build.click();
    const apply = facility.locator('[data-fastbuild-apply]:enabled');
    await ready(apply);
    const before = await saved();
    const price = (await apply.innerText()).match(/([\d,]+)G/);
    assert.ok(price, 'The mentor must show a priced plan before applying it');
    const cost = Number(price[1].replaceAll(',', ''));
    await mark('mentor-priced-plan', { cost });
    await apply.click();
    await decide('OK');
    await page.waitForFunction(gold => JSON.parse(localStorage.getItem('pbs_story_save')).gold === gold, before.gold - cost);
    const after = await saved();
    assert.notDeepEqual(after.team[0].build, before.team[0].build);
    await mark('mentor-build-applied', { cost });
    await back('screen-story-mentor');
  });

  await step('fan-club', async () => {
    await visit('fanclub');
    const facility = page.locator('#screen-story-fanclub');
    await ready(facility);
    const header = await assertHeaderFits(facility);
    const partner = facility.locator('.story-tutor-mon-toggle').filter({ hasText: 'Charizard' });
    await ready(partner);
    await partner.click();
    assert.equal(await facility.locator('.fanclub-stat-stock').count(), 6);
    assert.ok(await facility.locator('.fanclub-stat').evaluateAll(rows => rows.every(row => {
      const bounds = row.getBoundingClientRect();
      const stock = row.querySelector('.fanclub-stat-stock').getBoundingClientRect();
      const lower = row.querySelector('button').getBoundingClientRect();
      const add = row.querySelector('.fanclub-add').getBoundingClientRect();
      return stock.right <= lower.left && lower.right <= add.left && add.right <= bounds.right
        && add.width >= 43 && add.height >= 43;
    })), 'large vitamin counts remain beside each stat and clear of the actions');
    await mark('fan-club-stock-layout', header);
    const use = facility.locator('button[onclick*="applyPermBoost(\'hpUp\'"]:enabled');
    await ready(use);
    const before = await saved();
    await use.click();
    await page.waitForFunction(hp => JSON.parse(localStorage.getItem('pbs_story_save')).team[0].build.ivs.hp === hp,
      before.team[0].build.ivs.hp + 3);
    const after = await saved();
    assert.equal(after.inventory.hpUp || 0, before.inventory.hpUp - 1);
    assert.equal(after.gold, before.gold);
    await mark('fan-club-hp-up', { hpIVBefore: before.team[0].build.ivs.hp, hpIVAfter: after.team[0].build.ivs.hp });
    await back('screen-story-fanclub');
  });

  await step('stone-shop', async () => {
    await visit('stoneShop');
    const card = page.locator('#story-stone-shop-grid .story-shop-card').filter({ has: page.getByRole('heading', { name: 'Fire Stone', exact: true }) });
    const buy = card.getByRole('button', { name: /Buy/ });
    await ready(buy);
    const before = await saved();
    await buy.click();
    await decide('OK');
    await page.waitForFunction(gold => JSON.parse(localStorage.getItem('pbs_story_save')).gold === gold, before.gold - 500);
    const after = await saved();
    assert.equal(after.inventory.fireStone, (before.inventory.fireStone || 0) + 1);
    await mark('fire-stone-purchase', { cost: 500 });
    const coating = page.locator('#story-stone-shop-grid .story-shop-card').filter({ has: page.getByRole('heading', { name: 'Metal Coat', exact: true }) });
    await coating.getByRole('button', { name: /Buy/ }).click();
    await decide('OK');
    assert.equal((await saved()).inventory.metalCoat, (after.inventory.metalCoat || 0) + 1);
    await back('screen-story-stone-shop', 'stoneShop');
    await visit('bag');
    const bag = page.locator('#modal-story-bag');
    await bag.getByRole('button', { name: 'Key items', exact: true }).click();
    const metalCoat = bag.locator('[data-bag-item="metalCoat"]');
    assert.match(await metalCoat.innerText(), /Cable Link first/);
    await metalCoat.locator('[data-bag-sell]').click();
    assert.equal((await saved()).gold, after.gold - 250);
    assert.equal((await saved()).inventory.metalCoat || 0, after.inventory.metalCoat || 0);
    await bag.getByRole('button', { name: 'Close', exact: true }).click();
  });

  await step('evolution-tutor', async () => {
    await visit('bag');
    const bag = page.locator('#modal-story-bag');
    await bag.locator('[data-bag-item="fireStone"]').getByRole('button', { name: 'Visit Evolution Tutor with this item' }).click();
    const facility = page.locator('#screen-story-evolab');
    const partner = facility.locator('.story-tutor-mon-toggle').filter({ hasText: 'Vulpix' });
    await ready(partner);
    await partner.click();
    const evolve = facility.locator('button[onclick*="evoLabEvolve("]:enabled').filter({ hasText: /Evolve/ });
    await ready(evolve);
    const before = await saved();
    const id = before.team.find(slot => slot.name === 'Vulpix').id;
    await evolve.click();
    await decide('OK');
    await page.waitForFunction(id => JSON.parse(localStorage.getItem('pbs_story_save')).team
      .some(slot => slot.id === id && slot.name === 'Ninetales'), id);
    const after = await saved();
    assert.equal(after.inventory.fireStone || 0, before.inventory.fireStone - 1);
    assert.ok(after.gold < before.gold);
    const owned = await page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_meta')).pokedex.Ninetales.caught);
    assert.equal(owned, true);
    await mark('vulpix-evolved', { cost: before.gold - after.gold, id, fireStoneConsumed: true });
    const returnToBag = facility.getByRole('button', { name: 'Back to Bag', exact: true }).first();
    await ready(returnToBag);
    await returnToBag.click();
    await bag.waitFor();
    assert.equal(await bag.locator('[data-bag-item="fireStone"]').count(), (after.inventory.fireStone || 0) > 0 ? 1 : 0);
    await bag.getByRole('button', { name: 'Close', exact: true }).click();
  });

  await step('cable-link', async () => {
    await visit('link');
    const facility = page.locator('#screen-story-link');
    const partner = facility.locator('.story-tutor-mon-toggle').filter({ hasText: 'Rattata' }).first();
    await ready(partner);
    const index = Number(await partner.getAttribute('data-team'));
    if (compact) {
      await partner.scrollIntoViewIfNeeded();
      assert.ok(await partner.evaluate(el => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      }), 'The switcher clears the Cable Link card touch target');
      await mark('cable-link-card-target');
      await partner.tap();
    } else {
      await partner.click();
    }
    const trade = facility.getByRole('button', { name: /Same Tier Swap \(/ });
    await ready(trade);
    const before = await saved();
    await trade.click();
    await decide('OK');
    await page.waitForFunction(index => JSON.parse(localStorage.getItem('pbs_story_save')).team[index].name !== 'Rattata', index);
    const after = await saved();
    assert.ok(after.gold < before.gold);
    const received = after.team[index].name;
    const owned = await page.evaluate(name => JSON.parse(localStorage.getItem('pbs_story_meta')).pokedex[name].caught, received);
    assert.equal(owned, true);
    await mark('cable-link-trade', { from: 'Rattata', to: received, cost: before.gold - after.gold });
    await back('screen-story-link');
  });

  await step('reload-progress', async () => {
    const before = await saved();
    await resumeCity();
    const after = await saved();
    for (const field of ['gold', 'badges', 'eventIndex', 'balls']) assert.deepEqual(after[field], before[field]);
    const party = run => run.team.map(({ name, build }) =>
      [name, build.m, build.i, build.n, build.evs, build.gimmick, build.teraType]);
    assert.deepEqual(party(after), party(before));
    await mark('reload-progress', { badges: after.badges, gold: after.gold });
  });

  await step('relics-annex', async () => {
    // City 7 only offers Relic management. Use this fixture's own save as a
    // snapshot of the just-cleared City 6 to exercise the Annex purchase.
    const eventIndex = await page.evaluate(() => {
      const snapshot = JSON.parse(localStorage.getItem('pbs_story_save'));
      snapshot.eventIndex = window.STORY_EVENTS_RAW.findIndex(row => row[0] === 40);
      snapshot.artifactShopOffersByCity = { ...snapshot.artifactShopOffersByCity, 6: ['typeAmplifier', 'tricksterWatch', 'vampiricFangs'] };
      snapshot.deptArtifactTypesByCity = { ...snapshot.deptArtifactTypesByCity, 6: { typeAmplifier: 'Electric' } };
      window.StoryMode.state.active = false; // stop the old fixture from writing on pagehide
      localStorage.setItem('pbs_story_save', JSON.stringify(snapshot));
      return snapshot.eventIndex;
    });
    assert.ok(eventIndex > 0);
    await resumeCity();
    assert.equal((await saved()).eventIndex, eventIndex);
    await visit('relic');
    const shop = page.locator('#screen-story-artifact-shop');
    const buy = shop.locator('.story-artifact-card').filter({ hasText: 'Electric Plate Shard' }).locator('.story-shop-buy-btn:enabled');
    await ready(buy);
    const before = await saved();
    await buy.click();
    await decide('OK', 'relic-claim-confirmation');
    await page.waitForFunction(gold => JSON.parse(localStorage.getItem('pbs_story_save')).gold === gold, before.gold - 5000);
    const bought = await saved();
    const id = bought.artifacts.find(artifact => !before.artifacts.includes(artifact));
    assert.equal(id, 'typeAmplifier');
    assert.equal(bought.artifactTypeById[id], 'Electric');
    assert.ok(bought.artifactsDisabled.includes(id));
    assert.equal(bought.artifactShopPurchasedByCity['6'], id);
    assert.equal(await shop.locator('.story-artifact-card .story-shop-buy-btn:enabled').count(), 0);
    await mark('relic-claimed-inactive', { id, cost: 5000 });

    const manage = shop.getByRole('button', { name: 'Manage', exact: true });
    await manage.press('Enter');
    const hall = page.locator('#screen-story-artifacts');
    const enable = hall.getByRole('button', { name: 'Enable Relic' });
    await ready(enable);
    const activeTab = hall.getByRole('button', { name: 'Manage', exact: true, pressed: true });
    assert.equal(await activeTab.evaluate(button => button === document.activeElement), true, 'Relic section navigation transfers focus');
    await hall.getByRole('button', { name: 'Browse', exact: true }).press('Enter');
    const browse = shop.getByRole('button', { name: 'Browse', exact: true, pressed: true });
    assert.equal(await browse.evaluate(button => button === document.activeElement), true);
    await manage.press('Enter');
    await ready(enable);
    await hall.getByText('Electric Plate Shard', { exact: true }).waitFor();
    assert.match(await hall.locator('.relic-rule').innerText(), /Electric-type moves deal 30% more damage/);
    await enable.click();
    assert.ok(!(await saved()).artifactsDisabled.includes(id));
    await mark('relic-enabled', { id });
    await hall.getByRole('button', { name: 'Disable Relic' }).click();
    assert.ok((await saved()).artifactsDisabled.includes(id));
    await back('screen-story-artifacts');
  });

  await step('department-store', async () => {
    await visit('dept');
    const shop = page.locator('#screen-story-shop');
    const card = shop.locator('.story-featured-section [data-item-id^="mega_"], .story-featured-section [data-item-id^="ultra_"]').first();
    const buy = card.locator('.story-shop-buy-btn:enabled');
    await ready(buy);
    const id = await card.getAttribute('data-item-id');
    const price = Number((await card.locator('.price').innerText()).replace(/[^0-9]/g, ''));
    assert.ok(price > 0);
    const before = await saved();
    await buy.click();
    await decide('OK');
    await page.waitForFunction(gold => JSON.parse(localStorage.getItem('pbs_story_save')).gold === gold, before.gold - price);
    const after = await saved();
    if (id === 'ultra_ball') assert.equal(after.balls.ultra, (before.balls.ultra || 0) + 1);
    else assert.equal(after.inventory[id], (before.inventory[id] || 0) + 1);
    assert.equal(after.deptShopPurchasedByCity['6'][id], true);
    assert.equal(await card.getByRole('button', { name: /Claimed/ }).isDisabled(), true);
    await mark('department-featured-purchase', { id, price, secondPurchaseLocked: true });
    await back('screen-story-shop', 'dept');

    // Resume with an empty wallet and no saved featured roll.
    await page.evaluate(() => {
      const key = 'pbs_story_save';
      const checkpoint = JSON.parse(localStorage.getItem(key));
      checkpoint.gold = 0;
      delete checkpoint.deptItemOffersByCity['6'];
      window.StoryMode.state.active = false;
      localStorage.setItem(key, JSON.stringify(checkpoint));
    });
    await resumeCity();
    const checkpoint = await saved();
    const featureControls = shop.locator('.story-featured-section');
    const retry = featureControls.getByRole('button', { name: 'Retry featured stock' });
    const stockHeading = featureControls.getByRole('heading', { name: /Featured Items/ });
    const stockCards = featureControls.locator('[data-item-id]');
    const writes = await page.evaluateHandle(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'pbs_story_save' && JSON.parse(value).deptItemOffersByCity?.['6']) {
          throw new DOMException('Could not save featured stock', 'QuotaExceededError');
        }
        return original.call(this, key, value);
      };
      return original;
    });
    try {
      await visit('dept');
      await ready(retry);
      await retry.press('Enter');
      assert.equal(await retry.evaluate(el => el === document.activeElement), true);
      assert.equal(await stockCards.count(), 0);
      assert.equal((await saved())._strngState, checkpoint._strngState);
    } finally {
      await writes.evaluate(original => { Storage.prototype.setItem = original; });
      await writes.dispose();
    }
    await page.keyboard.press('Enter');
    await stockHeading.waitFor();
    assert.equal(await stockCards.count(), 3);
    assert.equal(await stockCards.locator('button:enabled').count(), 0);
    assert.equal((await saved()).deptItemOffersByCity['6'].length, 3);
    assert.equal((await saved()).gold, 0);
    assert.equal(await stockHeading.evaluate(el => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return el === document.activeElement
        && el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    }), true, 'Recovering unaffordable stock puts keyboard focus on the visible featured heading');
    await mark('department-featured-stock-recovered', { offers: 3, gold: 0 });
    await back('screen-story-shop', 'dept');
  });

  await step('interrupted-mart-welcome', async () => {
    const isolated = await browser.newContext({
      viewport: report.viewport,
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    const second = await isolated.newPage();
    await second.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    try {
      const mart = second.locator('#screen-story-city [data-action-key="mart"]');
      const welcome = second.locator('.story-tutorial-overlay').filter({ hasText: 'five Poké Balls' });
      const giftState = () => second.evaluate(() => {
        const run = JSON.parse(localStorage.getItem('pbs_story_save'));
        return {
          marked: !!run?.scenesShown?.['tutorial-first-mart'],
          balls: window.StoryMode.state.balls?.poke || 0,
        };
      });
      await loadGame(second, fixture);
      await openServices(second);
      await mart.click();
      await welcome.waitFor({ state: 'visible' });
      const interrupted = await giftState();
      const screenshot = 'interrupted-mart-before-reload.png';
      await second.screenshot({ path: join(output, screenshot), animations: 'disabled' });
      report.trace.push({
        step: 'mart-welcome-before-reload',
        screens: ['screen-story-shop'],
        dialogs: [await welcome.innerText()],
        screenshot,
        detail: interrupted,
      });

      await loadGame(second, base);
      await second.locator('.menu-btn-quickplay--story').click();
      await second.getByRole('button', { name: /Continue Run/ }).click();
      await openServices(second);
      await mart.click();
      const returned = await welcome.waitFor({ state: 'visible', timeout: 1200 }).then(() => true, () => false);
      if (returned) {
        await welcome.locator('.story-tutorial-continue').click();
        await welcome.waitFor({ state: 'hidden' });
      }
      const resumed = await giftState();
      const resumedScreenshot = 'interrupted-mart-after-reload.png';
      await second.screenshot({ path: join(output, resumedScreenshot), animations: 'disabled' });
      report.trace.push({
        step: 'mart-welcome-after-reload',
        screens: ['screen-story-shop'],
        dialogs: [],
        screenshot: resumedScreenshot,
        detail: { returned, ...resumed },
      });
      assert.equal(resumed.balls, 5, 'Leaving before the Mart welcome finishes must not permanently remove the five-ball gift');
      assert.equal(resumed.marked, true, 'The completed welcome must be saved with the gift');
      assert.equal(await second.locator('#modal-game-alert').isVisible(), false, 'The gift needs only one confirmation');
    } finally {
      await isolated.close();
    }
  });
} catch (error) {
  report.status = 'failed';
  report.findings.push({ area: 'setup', message: error.message });
  console.error(error);
  await mark('setup-error').catch(() => {});
} finally {
  if (report.findings.length) report.status = 'failed';
  report.externalHostsBlocked = [...externalHosts].sort();
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`Facility playtest ${report.status} · ${join(output, 'report.json')}`);
  await browser.close();
}
process.exitCode = report.status === 'passed' ? 0 : 1;
