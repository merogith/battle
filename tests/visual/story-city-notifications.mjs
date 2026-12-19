import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const out = process.env.BATTLE_CITY_OUT;
if (out) await mkdir(out, { recursive: true });
const profiles = [
  { touch: true, sizes: [[320, 568], [568, 260], [568, 320], [390, 844], [844, 390], [820, 1180], [1180, 820]] },
  { touch: false, sizes: [[1024, 600], [1600, 900]] },
];
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });

try {
  for (const { touch, sizes } of profiles) {
    const [width, height] = sizes[0];
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    await context.addInitScript(() => { window.__testHarness = true; });
    await context.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(120000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__testReady, null, { timeout: 90000 });
    await page.evaluate(async () => {
      await window.__testReady;
      Object.assign(window.__storyTest.sm, { active: true, runSeed: 1 });
      window.__renderCityActionsForTest(0);
      window.StoryMode.enterCity();
    });
    const begin = page.getByRole('button', { name: 'Begin →', exact: true });
    if (await begin.isVisible()) await begin.click();
    const alert = page.locator('#modal-game-alert:visible');
    if (await alert.isVisible()) await alert.getByRole('button', { name: 'OK', exact: true }).click();

    const city = page.locator('#screen-story-city');
    const goal = city.locator('.story-city-objective').first();
    const menu = city.locator('#scene-menu');
    const explore = city.locator('#scene-town');
    const use = button => touch ? button.tap() : button.click();
    const view = () => city.getAttribute('data-view');
    const more = city.locator('.story-hud-more summary');
    const notices = city.getByRole('button', { name: 'Notifications', exact: true });
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      assert.equal(await view(), 'main');
      assert.equal(await explore.isVisible(), false, 'Pallet shows only the lab before choosing a partner');
      assert.equal(await more.isVisible(), false);
      await goal.click({ trial: true, timeout: 5000 });
      assert.match(await goal.innerText(), /Pick your starter/);
      const fit = await goal.evaluate(element => {
        const scroller = element.closest('#story-city-actions');
        const box = element.getBoundingClientRect();
        return box.left >= 0 && box.top >= 0 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1 &&
          scroller.scrollWidth <= scroller.clientWidth + 1;
      });
      assert.ok(fit, `Objective fits ${width} × ${height}`);
      await use(menu);
      assert.equal(await view(), 'menu');
      assert.equal(await goal.isVisible(), false);
      await use(more);
      const clippedMenuActions = await city.locator('.story-hud-menu button').evaluateAll(buttons => buttons.filter(button => {
        const { x, y, width, height, right, bottom } = button.getBoundingClientRect();
        const hit = document.elementFromPoint(x + width / 2, y + height / 2);
        return x < 0 || y < 0 || right > innerWidth + 1 || bottom > innerHeight + 1 || !button.contains(hit);
      }).map(button => button.textContent.trim()));
      assert.deepEqual(clippedMenuActions, [], `More actions fit and receive input at ${width}×${height}`);
      await notices.click({ trial: true, timeout: 5000 });
      if (height === 260) {
        await more.focus();
        for (let step = 0; step < 4; step++) await page.keyboard.press('Tab');
        const deleteRun = city.getByRole('button', { name: 'Delete this run', exact: true });
        assert.ok(await deleteRun.evaluate(button => button === document.activeElement &&
          button.getBoundingClientRect().bottom <= innerHeight), 'Tab reaches the full Delete Run target');
      }
      await page.keyboard.press('Escape');
      assert.equal(await notices.isVisible(), false);
      assert.equal(await view(), 'menu', 'Escape closes only the open More menu');
      await use(city.locator('#scene-back'));
      assert.equal(await view(), 'main');
      console.log(`City ${width} × ${height}`);
    }

    if (touch) {
      await page.setViewportSize({ width: 430, height: 880 });
      const item = page.locator('#toast-host .toast-item');
      await item.waitFor({ state: 'detached' });
      await page.evaluate(() => window.showToast('Before the raid', 1000));
      await item.waitFor({ state: 'visible' });
      await page.evaluate(() => {
        window.__storyTest.showRaidEncounterIntro('Paras', 'extra.parasect.miniRaid', () => {});
        window.showToast('First raid achievement', 360);
        window.showToast('Second raid achievement', 360);
        window.showToast('💾 Saved', 360, { saved: true });
      });
      const raid = page.locator('.story-legend-sighting');
      await raid.waitFor({ state: 'visible' });
      await item.waitFor({ state: 'hidden' });
      assert.equal(await item.count(), 1);
      await page.waitForTimeout(1100);
      assert.equal(await item.innerText(), 'Before the raid');
      await page.setViewportSize({ width: 568, height: 320 });
      await raid.getByRole('button', { name: 'Stand your ground →' }).click();
      for (const text of ['Before the raid', 'First raid achievement', 'Second raid achievement', '💾 Saved']) {
        await page.waitForFunction(text => document.querySelector('#toast-host .toast-item')?.textContent === text, text);
        assert.equal(await item.count(), 1);
        await item.waitFor({ state: 'visible' });
      }
      await use(menu);
      await more.click();
      await notices.click();
      const history = await alert.locator('#modal-game-alert-text').innerText();
      assert.ok(history.includes('First raid achievement') && history.includes('Second raid achievement'));
      assert.equal(await item.isVisible(), false);
      await alert.getByRole('button', { name: 'OK', exact: true }).click();
      if (await notices.isVisible()) await more.press('Escape');
      await use(city.locator('#scene-back'));
      console.log('Paras reveal and notification history');

      await page.setViewportSize({ width: 430, height: 880 });
      await page.evaluate(() => {
        const eventIndex = window.STORY_EVENTS_RAW.findIndex(row => row[1] === 'City' && row[2] === 'City1');
        Object.assign(window.__storyTest.sm, { eventIndex, citiesArrived: { 1: true }, storyCityVisit: 1,
          team: [{ id: 'toast-dragon', name: 'Dratini', build: { a: 'Shed Skin', m: ['Wrap', 'Twister'] } }] });
        document.getElementById('story-city-actions').scrollTop = 0;
        window.StoryMode.enterCity();
      });
      if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
      const invitation = city.locator('#story-adventure-city');
      const openChapter = invitation.getByRole('button', { name: 'The Empty Circle', exact: true });
      const archive = invitation.getByRole('button', { name: 'Field Archive', exact: true });
      assert.equal(await view(), 'main');
      assert.ok(await goal.isVisible());
      assert.equal(await openChapter.isVisible(), false, 'a new chapter does not interrupt the next objective');
      await use(explore);
      assert.equal(await view(), 'town');
      await use(city.locator('[data-place-view="stories"]'));
      assert.equal(await view(), 'stories');
      await openChapter.waitFor();
      assert.equal(await goal.isVisible(), false, 'only the chosen local stories are shown');
      assert.match(await invitation.innerText(), /Optional story/);
      assert.match(await invitation.innerText(), /Field relay/);
      const landscape = invitation.locator('.chapter-landscape');
      await landscape.evaluate(image=>image.decode());
      assert.equal(await invitation.evaluate(el => {
        const prep = document.getElementById('story-city-secondary');
        return Boolean(el.compareDocumentPosition(prep) & Node.DOCUMENT_POSITION_FOLLOWING);
      }), true, 'The chapter precedes other local guidance');
      await item.waitFor({ state: 'detached' });
      await page.evaluate(() => window.showToast('🏅 First Catch — Capture your first wild Pokémon.', 5000));
      const docked = city.locator('.story-toast-dock .toast-item');
      await docked.waitFor();
      for (const [width, height] of [[430, 880], [568, 260], [844, 390]]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height,
          [width, height]);
        assert.equal(await view(), 'stories', 'rotation preserves the chosen view');
        await invitation.scrollIntoViewIfNeeded();
        assert.ok(await invitation.evaluate(el=>el.scrollWidth<=el.clientWidth+1), 'chapter stays inside the panel');
        if (out) await page.screenshot({ path: join(out, `${width}x${height}-chapter-city.png`), animations: 'disabled' });
        for (const action of [openChapter, archive]) {
          const geometry = await action.evaluate(el => {
            const box = el.getBoundingClientRect();
            const area = document.getElementById('story-city-actions').getBoundingClientRect();
            const notice = document.querySelector('#screen-story-city .story-toast-dock .toast-item').getBoundingClientRect();
            const center = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            return { top: box.top, bottom: box.bottom, panelTop: area.top, panelBottom: area.bottom, noticeTop: notice.top, hit: el.contains(center) };
          });
          assert.ok(geometry.top >= geometry.panelTop && geometry.bottom <= geometry.panelBottom && geometry.bottom <= geometry.noticeTop && geometry.hit,
            `${width} × ${height} chapter actions fit above the notice ${JSON.stringify(geometry)}`);
        }
      }
      const chapterBox = await openChapter.boundingBox();
      await page.touchscreen.tap(chapterBox.x + chapterBox.width / 2, chapterBox.y + chapterBox.height / 2);
      const dialog = page.getByRole('dialog', { name: 'The Empty Circle', exact: true });
      await dialog.waitFor();
      assert.equal(await docked.isVisible(), false, 'The chapter pauses the city notice');
      await dialog.getByRole('button', { name: 'Close', exact: true }).tap();
      await dialog.waitFor({ state: 'hidden' });
      await docked.waitFor({ state: 'visible' });
      console.log('First chapter invitation and docked city notice');

      await page.evaluate(() => window.showScreen('screen-story-casino'));
      await item.waitFor({ state: 'hidden' });
      await page.evaluate(() => window.showScreen('screen-story-city'));
      await docked.waitFor({ state: 'visible' });
      console.log('Global notice pauses across the Casino screen and resumes in the city');

      await item.waitFor({ state: 'detached' });
      await page.setViewportSize({ width:390, height:844 });
      await openChapter.tap();
      await dialog.locator('[data-adventure-next]').tap();
      await dialog.locator('[data-adventure-next]').tap();
      await dialog.locator('[data-adventure-pick="listen"]').tap();
      await dialog.locator('[data-adventure-done]').tap();
      const readAgain = invitation.getByRole('button', { name:'Read The Empty Circle again', exact:true });
      await readAgain.waitFor();
      assert.match(await invitation.innerText(), /New lead/);
      assert.match(await invitation.innerText(), /Compare records/);
      assert.doesNotMatch(await invitation.innerText(), /Gate-token rubbing|Optional story/);
      if (out) await page.screenshot({path:join(out,'chapter-followup.png')});
      await readAgain.tap();
      await dialog.locator('[data-adventure-secret]').tap();
      const discovery = page.getByRole('dialog',{name:'Under the Dent',exact:true});
      await discovery.locator('[data-adventure-done]').tap();
      await invitation.getByText('Discovery found', {exact:false}).waitFor();
      assert.doesNotMatch(await invitation.innerText(), /Compare records/);
      await archive.tap();
      const archivePanel = page.getByRole('dialog',{name:'Field Archive',exact:true});
      await archivePanel.getByRole('button',{name:'Close',exact:true}).tap();
      await archivePanel.waitFor({state:'hidden'});
      assert.equal(await view(),'stories');
      console.log('Chapter choice, saved clue, discovery and Archive return');
      await page.evaluate(() => {
        window.showToast('A local lead from town', 5000, { townOnly: true });
        window.showToast('A second local lead', 5000, { townOnly: true });
      });
      await docked.filter({ hasText: 'A local lead from town' }).waitFor();
      await page.evaluate(() => {
        window.showScreen('screen-story-tutor');
        window.showToast('Lesson complete', 1000);
      });
      await item.filter({ hasText: 'Lesson complete' }).waitFor();
      await page.evaluate(() => window.openNotificationHistory());
      assert.match(await alert.locator('#modal-game-alert-text').innerText(), /A second local lead[\s\S]*A local lead from town/);
      await alert.getByRole('button', { name: 'OK', exact: true }).click();
      console.log('Town leads stay in history and clear from the Tutor');

      await item.waitFor({ state: 'detached' });
      await page.setViewportSize({ width: 390, height: 844 });
      const achievement = '🏅 First Catch — Capture your first wild Pokémon.';
      await page.evaluate(async achievement => {
        window.__classicSimulationModule = await import('./competitive/classic-simulation.js');
        settings.animations = false;
        settings.battleSpeed = 'instant';
        const story = window.__storyTest;
        const eventIndex = story.STORY_EVENTS_RAW.findIndex(row => row[2] === 'Basic Trainer');
        Object.assign(story.sm, { eventIndex, inventory: { potion: 1 },
          team: [{ id: 'toast-dragon', name: 'Dratini', build: { a: 'Shed Skin', m: ['Wrap', 'Twister'] } }] });
        window.showToast(achievement, 10000);
        await story.launchBattle([{ name: 'Snover', build: { a: 'Snow Warning', m: ['Powder Snow'] } }],
          story.STORY_EVENTS_RAW[eventIndex][0]);
      }, achievement);
      const battle = page.locator('#screen-battle[data-battle-engine="showdown"]');
      const fight = battle.locator('#command-menu [data-cmd="fight"]');
      const notice = item.filter({ hasText: achievement });
      await fight.waitFor();
      await notice.waitFor();
      const clearOfControls = (controls, viewport) => controls.evaluateAll((elements, viewport) => {
        const toast = document.querySelector('#toast-host .toast-item').getBoundingClientRect();
        const covered = elements.filter(el => {
          const control = el.getBoundingClientRect();
          return control.top < toast.bottom && control.bottom > toast.top &&
            control.left < toast.right && control.right > toast.left;
        }).map(el => el.textContent.trim());
        const screen = document.getElementById('screen-battle').getBoundingClientRect();
        return { covered, fits: toast.width > 0 && toast.height > 0 &&
          toast.top >= screen.top && toast.bottom <= viewport[1] &&
          toast.left >= screen.left && toast.right <= screen.right };
      }, viewport);
      for (const viewport of [[390, 844], [568, 260], [844, 390]]) {
        const [width, height] = viewport;
        await page.setViewportSize({ width, height });
        // The layout mode can update a frame before the battle's viewport units do.
        await page.waitForFunction(([width, height]) => {
          const screen = document.getElementById('screen-battle');
          const bounds = screen.getBoundingClientRect();
          return screen.dataset.battleLayout === (height > width ? 'stack' : 'arena') &&
            Math.round(bounds.width) === width && Math.round(bounds.height) === height;
        }, viewport, { timeout: 5000 });
        const labels = battle.locator('#command-menu .battle-cmd-label:visible');
        assert.equal(await labels.count(), 4);
        assert.deepEqual(await clearOfControls(labels, viewport), { covered: [], fits: true },
          `The achievement remains visible and clears all four commands at ${width}×${height}`);
        await fight.tap({ trial: true });
      }
      await fight.tap();
      const moveMenu = battle.locator('#move-menu');
      await moveMenu.waitFor();
      assert.deepEqual(await clearOfControls(moveMenu.locator('button:visible'), [844, 390]),
        { covered: [], fits: true }, 'The achievement also clears the move buttons and their Back action');
      await moveMenu.locator('.move-menu-back').tap();
      const settings = battle.getByRole('button', { name: 'Settings', exact: true });
      await settings.tap();
      await notice.waitFor({ state: 'hidden' });
      await page.keyboard.press('Escape');
      await notice.waitFor({ state: 'visible' });
      console.log('Battle notification leaves commands visible and pauses behind Settings');
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
} finally {
  await browser.close();
}
