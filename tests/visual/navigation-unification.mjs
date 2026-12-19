import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });
const context = await browser.newContext({ viewport: { width: 320, height: 568 }, serviceWorkers: 'block' });
await context.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
try {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('pbs_settings', JSON.stringify({
      displayMode: 'desktop', battleLogDock: true, soundEnabled: false, musicEnabled: false,
    }));
  });
  await page.goto(url.href);
  const home = page.locator('#screen-menu');
  const settings = page.locator('#modal-settings');
  await home.getByRole('button', { name: 'Settings', exact: true }).click();
  assert.equal(await page.locator('body').evaluate(body => body.classList.contains('is-mobile')), true);
  assert.equal(await settings.locator('#setting-display-mode').inputValue(), 'desktop');
  await settings.getByRole('button', { name: 'Play', exact: true }).click();
  assert.equal(await settings.getByRole('switch', { name: 'Battle log at the side' }).isDisabled(), true);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForFunction(() => !document.body.classList.contains('is-mobile'));
  assert.equal(await settings.getByRole('switch', { name: 'Battle log at the side' }).isDisabled(), false);
  assert.match(await page.locator('#screen-battle').getAttribute('class'), /battle-log-dock/);
  await page.setViewportSize({ width: 568, height: 260 });
  await page.waitForFunction(() => document.body.classList.contains('is-mobile'));
  await settings.getByRole('button', { name: 'Data', exact: true }).click();
  assert.equal(await settings.getByRole('button', { name: 'Force Continue' }).isVisible(), false);
  await settings.getByRole('button', { name: 'Close settings' }).click();

  // Route changes cancel unanswered prompts and drop the previous view's focus trap.
  await page.evaluate(() => {
    window.pendingNavigationConfirm = window.showGameConfirm('Leave the route?');
    window.showScreen('screen-menu');
  });
  assert.equal(await page.evaluate(() => window.pendingNavigationConfirm), false);
  assert.equal(await home.getAttribute('inert'), null);
  assert.equal(await page.locator('#modal-game-confirm').isVisible(), false);

  const storyMenu = page.locator('#screen-story-menu');
  const trainerSetup = page.locator('#screen-story-trainercreate');
  await home.getByRole('button', { name: 'Story Mode', exact: true }).click();
  for (const back of [
    () => page.goBack(),
    () => trainerSetup.getByRole('button', { name: 'Back to story menu' }).click(),
  ]) {
    await storyMenu.getByRole('button', { name: 'New Adventure' }).click();
    await trainerSetup.waitFor();
    await back();
    await storyMenu.waitFor({ timeout: 3000 });
  }
  await storyMenu.getByRole('button', { name: 'Back to Main Menu' }).click();

  const caught = await page.evaluate(async () => {
    await window.prepareGameData();
    window.StoryMode._markDexCaught('Horsea', false, true);
    window.StoryMode._markDexCaught('Pikachu', false, true);
    window.StoryMode.openCollection('pokedex');
    window.StoryMode.pokedexSetSearch('horse');
    window.StoryMode.closeCollection();
    window.showScreen('screen-story-catch');
    const button = document.createElement('button');
    button.textContent = 'View in Pokédex';
    button.onclick = () => window.StoryMode.pokedexOpenEntry('Pikachu', false);
    document.getElementById('screen-story-catch').append(button);
    return 'Pikachu';
  });
  const dex = page.locator('#screen-collection');
  const encounter = page.locator('#screen-story-catch');
  const entry = encounter.getByRole('button', { name: 'View in Pokédex', exact: true }).last();
  const goBack = [
    () => dex.getByRole('button', { name: '← Back to Catch', exact: true }).click(),
    () => page.keyboard.press('Escape'),
    () => page.goBack(),
  ];
  for (const returnToCatch of goBack) {
    await entry.click();
    await dex.getByRole('heading', { name: caught, exact: true }).waitFor();
    await returnToCatch();
    await entry.waitFor();
    assert.equal(await entry.evaluate(button => document.activeElement === button), true);
  }
  assert.equal(await page.evaluate(() => {
    window.StoryMode.openCollection('pokedex');
    return document.getElementById('pdex-search').value;
  }), 'horse', 'Catch-origin entry preserves the independent Pokédex search');
  assert.deepEqual(errors, []);

  for (const viewport of [{ width: 390, height: 844 }, { width: 568, height: 260 }]) {
    const fresh = await browser.newContext({ viewport, hasTouch: true, serviceWorkers: 'block' });
    try {
      await fresh.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
      const player = await fresh.newPage();
      const title = new URL('./index.html', url);
      await player.goto(title.href);
      await player.getByRole('link', { name: 'Story Mode', exact: true }).tap();
      const story = player.locator('#screen-story-menu');
      const setup = player.locator('#screen-story-trainercreate');
      for (let visit = 0; visit < 3; visit++) {
        await story.getByRole('button', { name: 'New Adventure' }).tap();
        await setup.getByRole('button', { name: 'Back to story menu' }).tap();
      }
      await player.goBack();
      await player.locator('#screen-menu').waitFor();
      await player.goBack();
      await player.waitForURL(title.href, { timeout: 5000 });
    } finally {
      await fresh.close();
    }
  }

  const archiveCheckpoint = new URL(url);
  archiveCheckpoint.searchParams.set('testmega', '1');
  await page.goto(archiveCheckpoint.href);
  const city = page.locator('#screen-story-city');
  await city.waitFor();
  await page.evaluate(() => {
    const run = window.StoryMode.state;
    run.eventIndex = window.STORY_EVENTS_RAW.findLastIndex(row => row[1] === 'City' && row[2] === 'City1');
    run.citiesArrived = {0: true, 1: true};
    run.storyCityVisit = 1;
    run.roadDiscoveriesEnabled = false;
    run.badges = 1;
    window.StoryMode.upgrades.save();
    window.StoryMode.enterCity();
  });
  const notebookButton = city.getByRole('button', { name: 'Trainer’s Notebook', exact: true });
  const advance = page.locator(':is(.story-tutorial-continue,[data-arrival-dismiss],[data-narr-continue],#modal-game-alert button):visible');
  while (await advance.count()) await advance.last().click({ timeout: 3000 });
  await city.locator('#scene-menu').click();
  await notebookButton.click();
  const notebook = page.getByRole('dialog', { name: 'Trainer’s Notebook', exact: true });
  const journal = notebook.getByRole('button', { name: 'Journal', exact: true });
  await journal.click();
  const archiveShortcut = notebook.getByRole('button', { name: 'Open the Field Archive', exact: true });
  const archiveDialog = page.getByRole('dialog', { name: 'Field Archive', exact: true });
  const saveBeforeArchive = await page.evaluate(() => localStorage.getItem('pbs_story_save'));
  for (const closeArchive of [
    () => page.goBack(),
    () => page.keyboard.press('Escape'),
    () => archiveDialog.getByRole('button', { name: 'Close', exact: true }).click(),
  ]) {
    await archiveShortcut.click();
    await archiveDialog.waitFor();
    assert.equal(await page.locator('.upgrade-dialog--notebook[inert]').count(), 1,
      'Field Archive opens above the existing Notebook');
    await closeArchive();
    await archiveDialog.waitFor({ state: 'hidden' });
    await notebook.waitFor({ timeout: 3000 });
    assert.equal(await journal.getAttribute('aria-current'), 'page');
    assert.equal(await archiveShortcut.evaluate(button => document.activeElement === button), true);
    assert.equal(await page.evaluate(() => localStorage.getItem('pbs_story_save')), saveBeforeArchive);
  }
  await notebook.getByRole('button', { name: 'Close', exact: true }).click();
  assert.equal(await notebookButton.evaluate(button => document.activeElement === button), true);
  await city.locator('#scene-back').click();
  await city.locator('#scene-town').click();
  await city.locator('[data-place-view="stories"]').click();
  const townArchive = city.getByRole('button', { name: 'Field Archive', exact: true });
  await townArchive.click();
  await archiveDialog.waitFor();
  await archiveDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await archiveDialog.waitFor({ state: 'detached' });
  assert.equal(await townArchive.evaluate(button => document.activeElement === button), true);
  assert.deepEqual(errors, []);
  console.log('Field Archive returns to the exact Journal or town launcher.');

  console.log('Responsive layout, modal cancellation, trainer setup Back, catch returns and Back from Home passed.');
} finally {
  await context.close();
  await browser.close();
}
