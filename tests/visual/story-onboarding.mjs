import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const out = process.env.BATTLE_ONBOARDING_OUT;
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });

async function tapInView(page, target, label) {
  await target.waitFor({ state: 'visible' });
  const geometry = await target.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const hit = document.elementFromPoint(x, y);
    const clippingPanel = element.closest('#story-prof-body, #story-shop-grid, #story-create-fields')?.getBoundingClientRect();
    const notice = element.closest('.screen')?.querySelector('.story-toast-dock .toast-item')?.getBoundingClientRect();
    return {
      x, y, height: bounds.height,
      inView: bounds.left >= 0 && bounds.right <= innerWidth + 1 && bounds.top >= 0 && bounds.bottom <= innerHeight + 1,
      hit: element.contains(hit), interceptor: element.contains(hit) ? undefined : (hit?.id || hit?.className),
      unclipped: !clippingPanel || (bounds.top >= clippingPanel.top - 1 && bounds.bottom <= clippingPanel.bottom + 1),
      unblocked: !notice || notice.height === 0 || bounds.bottom <= notice.top + 1,
    };
  });
  assert.ok(geometry.inView && geometry.hit && geometry.unclipped && geometry.unblocked && geometry.height >= 44, `${label} fits and receives touch ${JSON.stringify(geometry)}`);
  await page.touchscreen.tap(geometry.x, geometry.y);
}

async function showSaved(page, screen) {
  await page.locator('#toast-host .story-save-toast').waitFor({ state: 'detached' });
  await page.evaluate(() => window.showToast('💾 Saved', 5000, { saved: true }));
  await screen.locator('.story-toast-dock .story-save-toast').waitFor();
}

async function swipeUp(context, page, viewport) {
  const cdp = await context.newCDPSession(page);
  const x = Math.round(viewport.width / 2);
  const from = Math.round(viewport.height * 0.65);
  const to = Math.round(viewport.height * 0.28);
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] });
    for (let step = 1; step <= 8; step++) {
      const y = from + (to - from) * step / 8;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // Let inertial scrolling finish. A tap during a fling only stops the scroll.
    await page.locator('#story-prof-body').evaluate(body => new Promise(resolve => {
      let previous = body.scrollTop;
      let steady = 0;
      function measure() {
        steady = previous === body.scrollTop ? steady + 1 : 0;
        previous = body.scrollTop;
        if (steady >= 4) resolve();
        else requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    }));
  } finally {
    await cdp.detach();
  }
}

try {
  // Seed 75 puts the long, dual-type Voltorb-Hisui first in the short Lab layout.
  for (const [width, height, journeySeed] of [[320, 568], [568, 260, 75], [390, 844]]) {
    const viewport = { width, height };
    const profile = `${width}x${height}`;
    const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(90000);
    page.setDefaultTimeout(40000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const capture = state => out && page.screenshot({ path: join(out, `${profile}-${state}.png`), animations: 'disabled' });
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.locator('#screen-menu').getByRole('button', { name: /Story Mode/ }).tap();
    await page.getByRole('button', { name: /New Adventure/ }).waitFor();
    await page.getByRole('button', { name: 'Settings', exact: true }).tap();
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
    await settings.getByRole('button', { name: 'Data', exact: true }).tap();
    assert.equal(await settings.getByRole('button', { name: 'Force Continue', exact: true }).isVisible(), false, 'idle Settings hides battle recovery');
    await settings.getByRole('button', { name: 'Close settings', exact: true }).tap();
    await page.getByRole('button', { name: /New Adventure/ }).tap();

    const heading = page.getByRole('heading', { name: 'New Adventure', exact: true });
    const name = page.getByRole('textbox', { name: 'Trainer name', exact: true });
    const begin = page.locator('#story-create-begin');
    await heading.waitFor();
    assert.equal(await name.evaluate(el => el === document.activeElement), false, `${profile} opens without focusing the input`);
    assert.equal(await page.locator('#story-create-fields').evaluate(el => el.scrollTop), 0);
    const avatar = page.locator('#story-create-sprite');
    const normal = page.getByRole('radio', { name: 'Normal', exact: true });
    const hard = page.getByRole('radio', { name: 'Hard', exact: true });
    const difficultyNote = page.locator('#story-create-difficulty-note');
    assert.equal(await normal.getAttribute('aria-checked'), 'true');
    assert.equal(await hard.getAttribute('tabindex'), '-1');
    await normal.press('ArrowRight');
    assert.equal(await hard.getAttribute('aria-checked'), 'true');
    assert.ok(await hard.evaluate(el => el === document.activeElement));
    assert.match(await difficultyNote.innerText(), /Stronger opponents/);
    await hard.press('ArrowLeft');
    assert.equal(await normal.getAttribute('aria-checked'), 'true');
    assert.match(await difficultyNote.innerText(), /Standard battle/);
    const advanced = page.locator('.story-create-advanced');
    assert.equal(await advanced.getAttribute('open'), null);
    assert.equal(await page.locator('#story-create-rules-summary').innerText(), 'All generations');
    await advanced.locator('summary').press('Enter');
    const generations = advanced.getByRole('radiogroup', { name: 'Generation preset' });
    const allGens = generations.getByRole('radio', { name: 'All Gens' });
    await allGens.press('ArrowRight');
    const kanto = generations.getByRole('radio', { name: 'Kanto only' });
    assert.equal(await kanto.getAttribute('aria-checked'), 'true');
    assert.equal(await page.locator('#story-gen-cb-2').isChecked(), false);
    await kanto.press('ArrowLeft');
    assert.equal(await allGens.getAttribute('aria-checked'), 'true');
    assert.equal(await page.locator('#story-gen-cb-2').isChecked(), true);
    await advanced.locator('summary').press('Enter');
    await page.locator('#story-create-fields').evaluate(el => { el.scrollTop = 0; });
    await capture('trainer');
    for (const label of ['Previous sprite', /Random/, 'Next sprite']) {
      const before = await avatar.getAttribute('src');
      const beforeLabel = await avatar.getAttribute('alt');
      await tapInView(page, page.getByRole('button', { name: label }), `${profile} ${label}`);
      assert.notEqual(await avatar.getAttribute('src'), before);
      assert.notEqual(await avatar.getAttribute('alt'), beforeLabel);
    }
    await tapInView(page, begin, `${profile} Begin before name`);
    assert.equal(await name.getAttribute('aria-invalid'), 'true');
    assert.match(await page.locator('#story-create-name-error').innerText(), /trainer name/);
    await name.fill('@');
    assert.equal(await name.getAttribute('aria-invalid'), 'true');
    await name.fill('Field Tester');
    assert.equal(await name.getAttribute('aria-invalid'), null);
    assert.equal(await page.locator('#story-create-name-error').textContent(), '');
    if (journeySeed) {
      await page.locator('.story-create-advanced summary').tap();
      await page.locator('#story-create-seed').fill(String(journeySeed));
    }
    await tapInView(page, begin, `${profile} Begin after correction`);

    await tapInView(page, page.getByRole('button', { name: 'Begin →', exact: true }), `${profile} Pallet cinematic Begin`);
    const alert = page.locator('#modal-game-alert');
    const city = page.getByRole('region', { name: 'City', exact: true });
    const objective = page.locator('#story-city-tips .story-city-objective');
    await objective.waitFor();
    assert.equal(await alert.isVisible(), false, 'the introduction leads straight to Oak');
    assert.match(await city.locator('#story-city-primary').innerText(), /Oak[\s\S]*lab[\s\S]*partner/i);
    assert.equal(await city.locator('#scene-town').isVisible(), false, 'no competing town errands before choosing a partner');
    assert.equal(await city.locator('[data-action-key="mart"]').isVisible(), false);
    await capture('welcome');
    const savedOverlap = await objective.evaluate(el => {
      const toast = document.querySelector('.story-save-toast');
      if (!toast || !toast.getClientRects().length) return false;
      const objective = el.getBoundingClientRect();
      const saved = toast.getBoundingClientRect();
      return objective.left < saved.right && objective.right > saved.left && objective.top < saved.bottom && objective.bottom > saved.top;
    });
    assert.equal(savedOverlap, false, `${profile} Saved pill clears the city objective`);
    await tapInView(page, objective, `${profile} Lab objective`);

    const lab = page.getByRole('region', { name: "Professor's Lab" });
    const choose = lab.locator('.prof-pick-choice');
    const accept = lab.locator('#prof-accept-btn');
    const back = lab.getByRole('button', { name: 'Back to City', exact: true });
    await choose.first().waitFor();
    assert.equal(await alert.isVisible(), false, 'the lab opens directly on the starter choices');
    assert.equal(await back.count(), 1);
    assert.equal(await accept.isDisabled(), true);
    assert.equal(await lab.locator('.prof-pick-moves:visible').count(),0,'meet the partners before inspecting moves');
    assert.ok(await lab.locator('#story-prof-quote').evaluate(el=>!el.textContent.includes('build')));
    await showSaved(page, lab);
    await capture('lab');
    const summary = page.locator('#modal-summary');
    const closeSummary = summary.getByRole('button', { name: /^Close(?: summary)?$/ });
    const inspectFirst = async label => {
      await tapInView(page, lab.locator('.prof-pick-summary').first(), `${profile} ${label}`);
      await summary.waitFor({ state: 'visible' });
      assert.equal(await accept.isDisabled(), true, 'Inspecting a starter leaves it unselected');
      if (journeySeed) {
        const spritePath = await summary.locator('.sum-header-sprite').evaluate(async image => {
          await image.decode();
          return new URL(image.currentSrc).pathname;
        });
        assert.match(spritePath, /\/sprites\/gen5ani(?:-shiny)?\/voltorb-hisui\.gif$/);
      }
      await closeSummary.tap();
      await summary.waitFor({ state: 'hidden' });
    };
    if (journeySeed) assert.equal(await choose.first().getAttribute('aria-label'), 'Choose Hisuian Voltorb');
    await inspectFirst('first starter detail');
    if (journeySeed) {
      const nameSize = () => choose.first().locator('.prof-pick-title strong').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      const standardSize = await nameSize();
      await page.evaluate(() => document.body.classList.add('upgrade-large-text'));
      await page.waitForFunction(size => {
        const name = document.querySelector('#story-prof-rolled-card .prof-pick-title strong');
        return name && parseFloat(getComputedStyle(name).fontSize) > size;
      }, standardSize);
      await capture('lab-large');
      await inspectFirst('first starter detail with enlarged text');
    }
    await tapInView(page, choose.first(), `${profile} first starter selection`);
    assert.equal(await choose.first().getAttribute('aria-pressed'), 'true');
    if(height>=500)assert.equal(await lab.locator('.prof-pick-moves:visible').count(),1);
    await swipeUp(context, page, viewport);
    const longestChoice = (await choose.evaluateAll(options => options.map((el, index) => ({ index, length: el.textContent.trim().length }))))
      .sort((a, b) => b.length - a.length)[0].index;
    const currentChoice = choose.nth(longestChoice);
    const card = lab.locator('.prof-pick-card').nth(longestChoice);
    await card.locator('.prof-pick-summary').tap();
    await summary.waitFor({ state: 'visible' });
    assert.equal(await choose.first().getAttribute('aria-pressed'), 'true', 'Full summary leaves selection alone');
    await closeSummary.tap();
    await summary.waitFor({ state: 'hidden' });
    await currentChoice.scrollIntoViewIfNeeded();
    await tapInView(page, currentChoice, `${profile} longest starter selection`);
    const species = (await currentChoice.getAttribute('aria-label')).slice('Choose '.length);
    assert.equal(await accept.innerText(), `Take ${species}`);
    await capture('confirmation');
    await tapInView(page, accept, `${profile} confirm starter`);
    await page.waitForFunction(() => document.getElementById('story-prof-status').textContent.includes('joined your team'));
    const bondScene = page.getByRole('dialog').filter({ hasText: 'Your first partner' });
    await bondScene.waitFor();
    assert.doesNotMatch(await bondScene.innerText(), /tier|Move Tutor/i, 'the first lesson is taught at the Tutor');
    assert.ok((await bondScene.innerText()).includes(species));
    assert.ok(await bondScene.locator('img').count() > 0);
    const closeBond = bondScene.getByRole('button', { name: 'Continue to Pallet Town', exact: true });
    assert.match(await bondScene.innerText(), /Mart/);
    await capture('starter-bond');
    await tapInView(page, closeBond, `${profile} Starter bond scene`);
    await lab.waitFor({state:'hidden'});

    assert.equal(await city.getAttribute('data-view'), 'main');
    assert.match(await city.locator('#story-city-primary').innerText(), /buy/i);
    assert.equal(await city.locator('.toast-item').filter({ hasText: /Relic Keeper/ }).count(), 0);
    const gold = await city.locator('#story-hud-gold').textContent();
    await tapInView(page, objective, `${profile} Pokémart objective`);
    const clerk = page.getByRole('dialog', { name: 'Mart Clerk', exact: true });
    const pier = clerk.getByRole('button', { name: 'Head to the pier', exact: true });
    const browse = clerk.getByRole('button', { name: 'Browse supplies', exact: true });
    await pier.waitFor();
    assert.match(await clerk.innerText(), /five Poké Balls/);
    assert.ok(await clerk.locator('.story-tutorial-scene').evaluate(reader =>
      reader.scrollHeight <= reader.clientHeight + 1), 'read the whole welcome before choosing a destination');
    await capture('clerk');
    const straightThrough = width === 390;
    await tapInView(page, straightThrough ? pier : browse, `${profile} first stop at the Mart`);
    const savedRun = () => page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')));
    await clerk.waitFor({state:'hidden'});
    assert.equal((await savedRun()).balls.poke, 5);
    assert.equal(await alert.isVisible(), false, 'the gift has no second alert');
    const shop = page.locator('#screen-story-shop');
    const cityBack = shop.getByRole('button', { name: /^Back to (?:Pallet(?: Town)?|City|Town services)$/i }).first();
    if (straightThrough) {
      await objective.waitFor();
      assert.equal(await shop.isVisible(),false);
      assert.equal(await city.locator('#story-hud-gold').textContent(),gold,'heading to the pier spends nothing');
    } else {
      const item = page.locator('#story-shop-grid .story-shop-item').first();
      const quantity = item.locator('.story-shop-item-qty');
      assert.equal(await quantity.innerText(), '×5');
      await showSaved(page, shop);
      await capture('mart');
      await tapInView(page, item.getByRole('button', { name: 'Buy', exact: true }), `${profile} first Buy`);
      assert.equal(await quantity.innerText(), '×6');
      assert.match(await cityBack.innerText(),/Pallet/);
      await cityBack.press('Enter');
    }
    await objective.waitFor();
    assert.equal(await city.getAttribute('data-view'), 'main');
    assert.match(await city.locator('#story-city-primary').innerText(), /rival[\s\S]*heal/i);
    assert.equal(await city.locator('#story-city-actions').evaluate(el => el.scrollTop), 0);
    await capture('rival');

    if (height === 260) {
      const mart = city.locator('[data-action-key="mart"]');
      const menu = city.locator('#scene-menu');
      const backToTown = city.locator('#scene-back');
      const openShops = async () => {
        await city.locator('#scene-town').press('Enter');
        await city.locator('[data-place-view="services"]').press('Enter');
        await mart.waitFor();
      };
      const openMenuFromShops = async () => {
        await backToTown.press('Enter');
        assert.equal(await city.getAttribute('data-view'), 'town');
        await backToTown.press('Enter');
        assert.equal(await city.getAttribute('data-view'), 'main');
        await menu.press('Enter');
      };
      const actions = city.locator('#story-city-actions');
      const townScroll = () => actions.evaluate(element => element.scrollTop);
      const nextObjective = await objective.innerText();
      const saveAndQuit = city.getByRole('button', { name: 'Save and quit to Story menu' });
      const party = city.getByRole('button', { name: 'Party', exact: true });
      const storyMenu = page.getByRole('region', { name: 'Story menu', exact: true });
      const home = page.locator('#screen-menu');
      const assertTownArrival = async (label, screenshot) => {
        await city.waitFor();
        const resumedScroll = await townScroll();
        await capture(screenshot);
        assert.equal(resumedScroll, 0, `${label} opens at the top of town after quitting from Shops`);
        assert.equal(await objective.innerText(), nextObjective, 'Continue restores the current Story objective');
        assert.equal(await city.getAttribute('data-view'), 'main');
        assert.equal(await party.isVisible(), false);
        for (const control of [objective, menu]) {
          assert.ok(await control.evaluate(element => {
            const rect = element.getBoundingClientRect();
            return element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
          }), 'the next objective and Menu are hittable on arrival');
        }
        await menu.press('Enter');
        await party.click({ trial: true });
        await backToTown.press('Enter');
      };

      // A visit from the Shops section should return to that section and its launcher.
      await openShops();
      await mart.press('Enter');
      await cityBack.waitFor();
      await cityBack.press('Enter');
      assert.equal(await mart.evaluate(element => element === document.activeElement), true);
      assert.equal(await city.getAttribute('data-view'), 'services');
      await capture('town-facility-return');

      await openMenuFromShops();
      await saveAndQuit.press('Enter');
      await storyMenu.getByRole('button', { name: 'Back to Main Menu' }).press('Enter');
      await home.getByRole('button', { name: /Story Mode/ }).press('Enter');
      await storyMenu.getByRole('button', { name: 'Continue Run', exact: true }).press('Enter');
      await assertTownArrival('Continue Run', 'town-continue');

      await openShops();
      await mart.focus();
      await openMenuFromShops();
      await saveAndQuit.press('Enter');
      await storyMenu.getByRole('button', { name: 'Back to Main Menu' }).press('Enter');
      await home.getByRole('button', { name: /^Continue / }).press('Enter');
      await assertTownArrival('Home Continue', 'town-home-continue');
    }
    assert.deepEqual(errors, []);
    console.log(`Fresh touch onboarding passed at ${profile}`);
    await context.close();
  }
} finally {
  await browser.close();
}
