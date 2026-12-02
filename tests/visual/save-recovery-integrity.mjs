/* global AudioSystem */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const game = new URL(process.env.BATTLE_TEST_URL || 'http://127.0.0.1:5173/battle.html');
const title = new URL('index.html', game);
const store = { save: 'pbs_story_save', settings: 'pbs_settings', prefs: 'pbs_accessibility' };
const run = {
  version: 28, active: true, trainerProfile: { name: 'Rin' }, eventIndex: 0,
  badges: 0, gold: 4500, team: [{ name: 'Pikachu', build: { m: ['Quick Attack'] } }],
};
const put = (page, key, value) => page.evaluate(([name, data]) => localStorage.setItem(name, JSON.stringify(data)), [key, value]);
const get = (page, key) => page.evaluate(name => JSON.parse(localStorage.getItem(name)), key);
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === game.origin ? route.continue() : route.abort());
  const classic = await context.newPage();
  const publicTitle = await context.newPage();
  const errors = [];
  for (const page of [classic, publicTitle]) page.on('pageerror', error => errors.push(error.message));
  await classic.goto(game.href);
  await put(classic, store.save, run);
  await publicTitle.goto(title.href);
  await publicTitle.locator('#title-continue').waitFor();

  const newer = { ...run, version: 999 };
  await classic.evaluate(([save, settings, original, partial]) => {
    localStorage.setItem('pbs_restore_pending', JSON.stringify({ [save]: JSON.stringify(original), [settings]: null }));
    localStorage.setItem(save, JSON.stringify(partial));
    localStorage.setItem(settings, JSON.stringify({ battleSpeed: 'fast' }));
  }, [store.save, store.settings, run, newer]);
  await publicTitle.addInitScript(key => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key && sessionStorage.getItem('denyJournalRecovery')) throw new Error('Test recovery rejection');
      return write.call(this, name, value);
    };
  }, store.save);
  await publicTitle.evaluate(() => sessionStorage.setItem('denyJournalRecovery', '1'));
  await publicTitle.reload();
  assert.equal(await publicTitle.locator('#title-continue').isVisible(), false);
  assert.match(await publicTitle.locator('#title-save-issue').textContent(), /interrupted restore/i);
  assert.ok(await get(publicTitle, 'pbs_restore_pending'), 'a denied rollback preserves the original data for retry');

  const recovery = await context.newPage();
  recovery.on('pageerror', error => errors.push(error.message));
  await recovery.setViewportSize({ width: 568, height: 260 });
  await recovery.addInitScript(key => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key && this.getItem('pbs_restore_pending')) throw new Error('Test recovery rejection');
      return write.call(this, name, value);
    };
  }, store.save);
  await recovery.goto(new URL('battle.html?entry=recovery', game).href);
  const download = recovery.waitForEvent('download');
  await recovery.getByRole('button', { name: 'Download complete backup' }).click();
  const exported = JSON.parse(await readFile(await (await download).path(), 'utf8')).entries;
  assert.deepEqual(exported[store.save], run, 'export during blocked rollback uses the prior run');
  assert.equal(exported[store.settings], undefined, 'settings created by the partial restore do not leak into the export');
  assert.deepEqual(await get(recovery, store.save), newer, 'export does not modify the pending restoration');
  await recovery.close();

  await publicTitle.evaluate(() => sessionStorage.removeItem('denyJournalRecovery'));
  await publicTitle.reload();
  assert.equal(await publicTitle.locator('#title-continue').isVisible(), true, 'the public title recovers an interrupted restore before offering Continue');
  assert.match(await publicTitle.locator('#title-save').textContent(), /Rin/);
  assert.deepEqual(await get(publicTitle, store.save), run);
  assert.equal(await get(publicTitle, store.settings), null);
  assert.equal(await get(publicTitle, 'pbs_restore_pending'), null);

  await put(classic, store.save, newer);
  await publicTitle.locator('#title-continue').waitFor({ state: 'hidden' });
  assert.match(await publicTitle.locator('#title-save-issue').textContent(), /newer game version/);
  await publicTitle.getByRole('link', { name: 'Save & recovery' }).click();
  await publicTitle.getByRole('heading', { name: 'Save & recovery' }).waitFor();
  assert.deepEqual(await get(publicTitle, store.save), newer);
  await classic.goto(new URL('battle.html?entry=continue', game).href);
  await classic.getByRole('heading', { name: 'Save & recovery' }).waitFor();
  assert.match(await classic.locator('.upgrade-dialog').innerText(), /newer game version/);
  assert.equal(await classic.locator('#menu-continue-slot button').isVisible(), false);
  assert.deepEqual(await get(classic, store.save), newer);

  await put(publicTitle, store.save, run);
  const selector = '#upgrade-backup-file';
  const selectedFile = data => ({ name: 'review.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await classic.locator(selector).setInputFiles(selectedFile({ format: 'battle-backup', version: 1, entries: { pbs_settings: { battleSpeed: 'fast' } } }));
  await classic.getByRole('heading', { name: 'Review restoration' }).waitFor();
  assert.equal(await classic.getByRole('heading', { name: 'Incoming backup' }).count(), 0);
  assert.equal(await classic.getByText('game settings', { exact: true }).count(), 1);
  await classic.keyboard.press('Escape');
  assert.equal(await classic.evaluate(() => document.activeElement.id), 'upgrade-backup-file');

  const incoming = { ...run, trainerProfile: { name: 'Backup' }, gold: 1700 };
  await classic.locator(selector).setInputFiles(selectedFile(incoming));
  await classic.getByRole('heading', { name: 'Review restoration' }).waitFor();
  assert.match(await classic.locator('.upgrade-restore-summary').last().innerText(), /Rin/);
  const external = { ...run, trainerProfile: { name: 'From other tab' }, gold: 3200, badges: 2 };
  await put(publicTitle, store.save, external);
  await classic.getByRole('button', { name: 'Restore this backup' }).click();
  assert.deepEqual(await get(classic, store.save), external);
  assert.match(await classic.locator('.upgrade-dialog .upgrade-error').first().innerText(), /local data changed/);
  assert.match(await classic.locator('.upgrade-restore-summary').last().innerText(), /From other tab/);
  await Promise.all([
    classic.waitForEvent('framenavigated'),
    classic.getByRole('button', { name: 'Restore this backup' }).click(),
  ]);
  await classic.waitForLoadState('load');
  await classic.waitForFunction(() => typeof window._registerAppDialog === 'function');
  assert.deepEqual(await get(classic, store.save), incoming);

  await classic.evaluate(() => {
    window.GameUpgrades.openPreferences();
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'pbs_accessibility' && window.rejectReading) throw new Error('Test storage rejection');
      return write.call(this, key, value);
    };
    window.rejectReading = true;
  });
  const reading = classic.getByRole('checkbox', { name: 'Use a readable interface font' });
  await reading.focus();
  await reading.press('Space');
  assert.equal(await reading.isChecked(), false);
  assert.equal(await classic.locator('body.upgrade-readable').count(), 0);
  assert.match(await classic.locator('.upgrade-dialog [role="status"]').innerText(), /could not be saved/);
  await classic.evaluate(() => { window.rejectReading = false; });
  await reading.press('Space');
  assert.equal(await reading.isChecked(), true);
  assert.equal(await classic.locator('body.upgrade-readable').count(), 1);
  const arena = await context.newPage();
  arena.on('pageerror', error => errors.push(error.message));
  await put(publicTitle, store.prefs, { readable: true, reducedMotion: true });
  await arena.goto(new URL('competitive/index.html', game).href);
  await arena.locator('#match[data-motion="false"]').waitFor({ state: 'attached' });
  await arena.getByRole('button', { name: 'Start battle' }).click();
  await arena.getByRole('button', { name: /Great Tusk.*Lead/ }).click();
  await arena.locator('#moves button:enabled').first().waitFor();
  assert.equal(await arena.locator('#match').getAttribute('data-motion'), 'false');
  await put(publicTitle, store.prefs, { readable: false, reducedMotion: false });
  await classic.locator('body:not(.upgrade-readable)').waitFor({ state: 'attached' });
  assert.equal(await reading.isChecked(), false);
  await arena.locator('#match[data-motion="true"]').waitFor({ state: 'attached' });
  await arena.getByLabel('Battle speed').selectOption('instant');
  await classic.waitForFunction(() => document.getElementById('setting-battle-speed').value === 'instant');
  await classic.evaluate(() => {
    window.applySettingSwitch('weatherAnimation', false);
    AudioSystem.setSoundVolume(0.37);
    window.persistMiscSettings('soundVol');
  });
  const prefs = await get(classic, store.settings);
  assert.equal(prefs.battleSpeed, 'instant');
  assert.equal(prefs.weatherAnimation, false);
  assert.equal(prefs.soundVol, 0.37);
  await arena.waitForFunction(key => {
    const latest = JSON.parse(localStorage.getItem(key));
    return latest?.battleSpeed === 'instant' && latest.weatherAnimation === false && latest.soundVol === 0.37;
  }, store.settings);
  await arena.locator('#match[data-motion="false"]').waitFor({ state: 'attached' });

  await classic.goto(new URL('battle.html?entry=story', game).href);
  await classic.getByRole('button', { name: 'New Adventure', exact: true }).click();
  await classic.getByRole('textbox', { name: 'Trainer name', exact: true }).fill('Another Run');
  const begin = classic.locator('#story-create-begin');
  const warning = classic.locator('#story-create-warning');
  const confirmOverwrite = classic.locator('#modal-game-confirm').getByRole('button', { name: 'OK', exact: true });
  await begin.click();
  await confirmOverwrite.waitFor();
  await put(publicTitle, store.save, external);
  await confirmOverwrite.click();
  assert.deepEqual(await get(classic, store.save), external, 'confirmation only authorizes the run that was reviewed');
  assert.match(await warning.innerText(), /save changed/i);
  assert.equal(await begin.isVisible(), true);
  await classic.evaluate(key => {
    const write = Storage.prototype.setItem;
    window.rejectStartSave = true;
    Storage.prototype.setItem = function (name, value) {
      if (name === key && window.rejectStartSave) throw new Error('Test save rejection');
      return write.call(this, name, value);
    };
  }, store.save);
  await begin.click();
  await confirmOverwrite.click();
  assert.match(await warning.innerText(), /could not save the new adventure/i);
  assert.equal(await begin.isVisible(), true);
  assert.deepEqual(await get(classic, store.save), external);
  assert.equal(await classic.evaluate(() => window.StoryMode.state.trainerProfile.name), incoming.trainerProfile.name);
  await classic.evaluate(() => { window.rejectStartSave = false; });
  await begin.click();
  await confirmOverwrite.click();
  await classic.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.trainerProfile?.name === 'Another Run', store.save);
  await classic.getByRole('button', { name: 'Begin →', exact: true }).waitFor();
  await put(publicTitle, store.save, incoming);
  await classic.reload();

  const backupPeer = await context.newPage();
  backupPeer.on('pageerror', error => errors.push(error.message));
  const recoveryUrl = new URL('battle.html?entry=recovery', game).href;
  const slotKey = 'pbs_slot_2';
  const slot = page => page.locator('.upgrade-card').filter({ has: page.getByRole('heading', { name: 'Save slot 2', exact: true }) });
  const slotChanged = slot(classic).getByRole('status');
  const reviewSlot = slot(classic).getByRole('button', { name: 'Review and load' });
  const replaceSlot = page => slot(page).getByRole('button', { name: 'Replace this slot' }).click();
  const confirmSlot = page => page.locator('#modal-game-confirm').getByRole('button', { name: 'OK', exact: true }).click();
  await Promise.all([classic.goto(recoveryUrl), backupPeer.goto(recoveryUrl)]);
  await slot(backupPeer).getByRole('button', { name: 'Save here' }).click();
  const firstSlot = await get(backupPeer, slotKey);
  await slot(classic).getByRole('button', { name: 'Save here' }).click();
  await slotChanged.waitFor();
  assert.deepEqual(await get(classic, slotKey), firstSlot, 'a stale empty card cannot replace a new backup');
  assert.ok(await reviewSlot.evaluate(el => el === document.activeElement), 'stale empty card focuses the new backup review action');
  await replaceSlot(classic);
  await replaceSlot(backupPeer);
  await confirmSlot(backupPeer);
  const newerSlot = await get(backupPeer, slotKey);
  assert.notDeepEqual(newerSlot, firstSlot);
  await confirmSlot(classic);
  await slotChanged.waitFor();
  assert.deepEqual(await get(classic, slotKey), newerSlot, 'a stale confirmation cannot replace the latest backup');
  assert.ok(await reviewSlot.evaluate(el => el === document.activeElement), 'stale confirmation keeps focus on the refreshed slot');
  const review = classic.getByRole('dialog', { name: 'Review restoration' });
  for (const cancel of [() => classic.keyboard.press('Escape'), () => review.getByRole('button', { name: 'Cancel', exact: true }).click()]) {
    await reviewSlot.press('Enter');
    await review.waitFor();
    await cancel();
    assert.ok(await reviewSlot.evaluate(el => el === document.activeElement), 'returning from a review keeps the pane and its launcher');
    assert.deepEqual(await get(classic, store.save), incoming);
  }
  await classic.evaluate(key => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new Error('Test slot write rejection');
      return write.call(this, name, value);
    };
  }, slotKey);
  await replaceSlot(classic);
  await confirmSlot(classic);
  await classic.getByRole('status').filter({ hasText: 'Could not save to this slot.' }).waitFor();
  assert.deepEqual(await get(classic, slotKey), newerSlot, 'quota denial leaves the saved backup intact');
  await backupPeer.close();

  const openDelete = async () => {
    await classic.goto(new URL('battle.html?entry=story', game).href);
    const menu = classic.locator('#screen-story-menu');
    await menu.getByText('Manage run', { exact: true }).click();
    await menu.getByRole('button', { name: 'Delete Run', exact: true }).click();
    const dialog = classic.getByRole('dialog', { name: 'Delete this run?' });
    await dialog.waitFor();
    return dialog;
  };
  let deletion = await openDelete();
  await deletion.getByRole('button', { name: 'Keep this run' }).click();
  assert.deepEqual(await get(classic, store.save), incoming);
  deletion = await openDelete();
  await put(publicTitle, store.save, external);
  await deletion.getByRole('button', { name: 'Delete Run', exact: true }).click();
  await classic.getByText(/This run could not be deleted/).waitFor();
  assert.deepEqual(await get(classic, store.save), external);
  await put(publicTitle, 'pbs_slot_1', { marker: 'separate backup in this disposable profile' });
  deletion = await openDelete();
  await deletion.getByRole('button', { name: 'Delete Run', exact: true }).click();
  await publicTitle.locator('#title-continue').waitFor({ state: 'hidden' });
  assert.equal(await get(classic, store.save), null);
  assert.deepEqual(await get(classic, 'pbs_slot_1'), { marker: 'separate backup in this disposable profile' });
  assert.deepEqual(await get(classic, store.settings), prefs);
  assert.deepEqual(errors, []);
  await context.close();
  console.log('Verified interrupted restoration and export, newer saves, stale two-tab restore, overwrite and deletion, backup slot concurrency, denied writes and live Arena settings.');
} finally {
  await browser.close();
}
