import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const out = process.env.BATTLE_PLAYTEST_OUT;
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });

try {
  for (const [width, height, touch] of [[320, 568, true], [568, 320, true], [1280, 800, false]]) {
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block',
    });
    try {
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
        window.__testHarness = false;
        const story = window.__storyTest;
        const partner = (name, id, a, m, i = '') => ({ name, id,
          build: { a, m, i, n: 'Hardy', evs: {}, ivs: {}, _isShiny: false } });
        Object.assign(story.sm, { active: true, runSeed: 11, badges: 0, gold: 35000,
          flags: {}, scenesShown: { 'city0-coldopen': true, 'tutorial-first-pokemon-center': true },
          profUsed: { 0: true }, citiesArrived: { 0: true, 2: true, 6: true, 7: true }, storyCityVisit: 0,
          npcStageSeen: { tutor: 2, dojo: 3 }, inventory: {}, storyChoices: {},
          team: [partner('Garchomp', 'garchomp', 'Rough Skin', ['Earthquake', 'Swords Dance'], 'Assault Vest'),
            partner('Alakazam', 'alakazam', 'Synchronize', ['Psychic']),
            partner('Blastoise', 'blastoise', 'Torrent', ['Surf'])],
          pcBox: [partner('Eevee', 'eevee', 'Adaptability', ['Tackle'])],
          settings: { ...story.sm.settings, enabledGens: [1, 4] },
        });
        window.showScreen('screen-story-city');
        window.__renderCityActionsForTest(0);
        const quote = document.querySelector('#story-city-quote');
        window.townQuoteProbe = { text: quote.textContent, node: quote.firstChild, changes: 0 };
        new MutationObserver(records => { window.townQuoteProbe.changes += records.length; })
          .observe(quote, { childList: true, subtree: true, characterData: true });
      });
      const city = page.locator('#screen-story-city');
      const currentView = () => city.getAttribute('data-view');
      const use = button => touch ? button.tap() : button.click();
      const go = async view => {
        await use(city.locator('[data-place-view="' + view + '"]'));
        assert.equal(await currentView(), view);
      };
      const back = async view => {
        await use(city.locator('#scene-back'));
        assert.equal(await currentView(), view);
      };
      const openStories = async () => {
        if (await currentView() === 'main') await go('town');
        if (await currentView() === 'town') await go('stories');
        assert.equal(await currentView(), 'stories');
      };
      const field = city.getByRole('group', { name: 'Field tools' });
      assert.equal(await currentView(), 'main');
      assert.equal(await field.isVisible(), false, 'the town opens on the objective');
      assert.equal(await page.locator('#toast-host .toast-item').filter({ hasText: /Relic Keeper/i }).count(), 0);
      await go('menu');
      for (const label of ['Party', 'Bag', 'Trainer’s Notebook']) {
        const control = field.getByRole('button', { name: label, exact: true });
        await control.click({ trial: true });
        assert.ok(await control.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return rect.width >= 44 && rect.height >= 44 && rect.left >= 0 && rect.right <= innerWidth + 1;
        }), `${label} is in reach from the town menu`);
      }
      const quote = city.locator('#story-city-quote');
      const notebook = page.getByRole('dialog', { name: 'Trainer’s Notebook' });
      const storyFlags = () => page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')).flags);
      const openNotebook = async () => {
        await city.getByRole('button', { name: /Trainer’s Notebook/ }).click();
        await notebook.waitFor();
        assert.equal(await notebook.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      };
      const isFocused = control => control.evaluate(element => element === document.activeElement);
      const closeFits = control => control.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth
          && rect.height >= 44 && element.contains(hit);
      });
      if (width === 568) await page.setViewportSize({ width, height: 260 });
      const more = city.getByText('More', { exact: true });
      const runInfo = city.getByRole('button', { name: 'Run settings and info', exact: true });
      const runSummary = page.getByRole('dialog', { name: 'Run Summary', exact: true });
      const runRules = runSummary.getByRole('region', { name: 'Run rules and relics', exact: true });
      const runClose = runSummary.getByRole('button', { name: 'Close', exact: true });
      await more.click();
      await runInfo.click();
      await runSummary.waitFor();
      assert.equal(await closeFits(runClose), true, 'Run Info opens with a reachable Close');
      assert.equal(await isFocused(runClose), true);
      await page.keyboard.press('Tab');
      assert.equal(await isFocused(runRules), true, 'Tab reaches the scrolling rules');
      await page.keyboard.press('PageDown');
      await page.waitForFunction(() => document.getElementById('story-run-summary-body').scrollTop > 0);
      assert.equal(await closeFits(runClose), true, 'Close stays reachable while reading rules');
      await page.keyboard.press('Escape');
      assert.equal(await isFocused(runInfo), true);
      await runInfo.press('Enter');
      assert.equal(await runRules.evaluate(element => element.scrollTop), 0, 'reopened Run Info begins at the top');
      if (touch) await runClose.tap();
      else await runClose.click();
      assert.equal(await isFocused(runInfo), true);
      await page.keyboard.press('Escape');
      assert.equal(await currentView(), 'menu');
      assert.ok(await isFocused(more));

      await openNotebook();
      const services = notebook.getByText('Services in this town', { exact: true });
      const openAtlas = notebook.getByRole('button', { name: 'Journey Atlas', exact: true });
      await services.click();
      await openAtlas.scrollIntoViewIfNeeded();
      const notebookScroll = await notebook.evaluate(element => element.scrollTop);
      const atlas = page.getByRole('dialog', { name: 'Journey Atlas', exact: true });
      await openAtlas.press('Enter');
      const atlasBack = atlas.getByRole('button', { name: 'Back', exact: true });
      assert.equal(await isFocused(atlasBack), true);
      assert.equal(await page.locator('.upgrade-dialog--notebook').getAttribute('inert'), '');
      await atlasBack.click({ trial: true });
      if (touch) await atlasBack.tap();
      else await atlasBack.click();
      assert.equal(await isFocused(openAtlas), true, 'Atlas Back returns to its Notebook launcher');
      assert.equal(await services.evaluate(element => element.parentElement.open), true);
      assert.equal(await notebook.evaluate(element => element.scrollTop), notebookScroll);
      await notebook.getByRole('button', { name: 'Close', exact: true }).click();
      assert.equal(await isFocused(field.getByRole('button', { name: 'Trainer’s Notebook', exact: true })), true);
      if (width === 568) await page.setViewportSize({ width, height });

      await page.keyboard.press('Escape');
      assert.equal(await currentView(), 'main');
      assert.ok(await isFocused(city.locator('#scene-menu')), 'Escape returns focus to Menu');
      const objective = await city.locator('.story-city-objective .obj-label').innerText();
      await go('town');
      const guide = city.locator('#story-city-guide');
      assert.equal(await quote.isVisible(), false, 'guide dialogue is optional on an ordinary town visit');
      await guide.locator('summary').click();
      await quote.waitFor();
      assert.equal((await storyFlags())['heard:relic'], true);
      await back('main');
      await go('menu');
      await openNotebook();
      assert.match(await notebook.innerText(), /rel(?:ic|ics)/i);
      await notebook.getByRole('button', { name: objective, exact: true }).waitFor();
      assert.deepEqual(await notebook.locator('.upgrade-tabs button').allTextContents(), ['What next?', 'My team', 'Journal']);
      await notebook.getByRole('button', { name: 'My team', exact: true }).click();
      const teamCards = await notebook.locator('.upgrade-grid .upgrade-card > p').evaluateAll(cards => cards.map(card => card.textContent));
      const actual = await page.evaluate(() => window.StoryMode.upgrades.snapshot().team.map(mon =>
        ({ total: mon.hp + Object.values(mon.stats).reduce((sum, stat) => sum + stat, 0), style: mon.attackStyle })));
      assert.deepEqual(actual.map(mon => mon.style), ['Physical', 'Special', 'Hybrid']);
      for (const [index, mon] of actual.entries()) assert.ok(teamCards[index].endsWith(`Stats ${mon.total} · ${mon.style}`));
      await notebook.getByRole('button', { name: 'Journal', exact: true }).click();
      assert.match(await notebook.innerText(), /Heard in town/);
      if (out) await page.screenshot({ path: join(out, `notebook-${width}.png`) });
      await notebook.getByRole('button', { name: 'Close', exact: true }).click();

      // Re-enter from the Pokémart. A stale typewriter used to reset the guide and move the buttons.
      await back('main');
      await go('town');
      await go('services');
      await city.locator('button[data-action-key="mart"]').click();
      const tutorial = page.locator('.story-tutorial-overlay .story-tutorial-continue');
      const shop = page.locator('#screen-story-shop');
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      const alert = page.locator('#modal-game-alert:visible');
      if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
      const clerk = shop.locator('summary[aria-label="Talk to Mart Clerk"]');
      const clerkLine = shop.locator('.story-npc-quote');
      assert.equal(await clerkLine.isVisible(), false);
      await clerk.press('Enter');
      assert.ok((await clerkLine.innerText()).trim().length > 20);
      await clerk.press('Escape');
      assert.equal(await clerkLine.isVisible(), false);
      await shop.getByRole('button', { name: /Back/ }).first().click();
      await city.waitFor();
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      assert.equal(await currentView(), 'main', 'a new goal after the first Mart visit returns to the town scene');
      assert.notEqual(await city.locator('.story-city-objective .obj-label').innerText(), objective);
      await go('town');
      assert.equal(await quote.isVisible(), true, 'returning from a facility keeps the guide open');
      assert.deepEqual(await quote.evaluate(el => {
        const probe = window.townQuoteProbe;
        return [el.textContent === probe.text, el.firstChild === probe.node, probe.changes];
      }), [true, true, 0]);

      // On repeat visits the goal stays the same, so the player remains in the directory.
      await go('services');
      await city.locator('button[data-action-key="mart"]').click();
      await shop.getByRole('button', { name: /Back/ }).first().click();
      await city.waitFor();
      assert.equal(await currentView(), 'services');
      await back('town');
      await back('main');

      const town = (cityNumber, badges, extra = {}) => page.evaluate(({ cityNumber, badges, extra }) => {
        const story = window.__storyTest;
        const index = story.STORY_EVENTS_RAW.findIndex(row => row[1] === 'City' && row[2] === 'City' + cityNumber);
        Object.assign(story.sm, { badges, eventIndex: index, storyCityVisit: cityNumber, ...extra });
        window.showScreen('screen-story-city');
        window.__renderCityActionsForTest(index);
      }, { cityNumber, badges, extra });
      await town(1, 0, { facilityIntros: { center: true, mart: true } });
      await openStories();
      const mentorShortcut = city.getByRole('button', { name: 'Ask the Battle Mentor · Free advice', exact: true });
      await mentorShortcut.click();
      const mentorIntro = page.locator('#screen-story-mentor');
      await mentorIntro.waitFor();
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      await town(1, 0);
      await openStories();
      assert.equal(await mentorShortcut.count(), 0, 'the town introduces the Mentor once');
      await city.locator('#story-city-milestone button').waitFor();

      await page.evaluate(() => {
        const run = window.StoryMode.state;
        run.team.push({ id: 'fern', name: 'Bulbasaur', build: { m: ['Vine Whip'], n: 'Hardy', a: 'Overgrow' } });
        run.inventory.rareCandy = 1;
      });
      await town(2, 1);
      await openStories();
      await city.getByRole('button', { name: 'Evolve Bulbasaur · 1 Rare Candy', exact: true }).click();
      await page.locator('#screen-story-evolab').waitFor();
      assert.equal(await page.evaluate(() => window.StoryMode.state.inventory.rareCandy), 1, 'opening the evolution preview spends nothing');
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      await page.evaluate(() => {
        const run = window.StoryMode.state;
        run.team.pop();
        delete run.inventory.rareCandy;
      });
      await town(2, 1, { daycare: { unlocked: true } });
      await town(2, 1);
      assert.equal((await storyFlags())['heard:underground'], true);
      assert.equal((await storyFlags())['heard:egg'], true);
      const tutor = page.locator('#screen-story-tutor');
      const checkToxic = async starter => {
        await page.evaluate(starter => {
          const slot = window.StoryMode.state.team[0];
          slot.starter = starter;
          slot.build.starter = starter;
          return window.StoryMode.enterTutor('moves', { partnerId: 'garchomp', move: 'Toxic' });
        }, starter);
        const card = tutor.locator('[data-card-kind="move"][data-card-value="Toxic"]:visible');
        await card.waitFor();
        for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
        if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
        assert.equal(await card.isEnabled(), starter);
        assert.match(await card.innerText(), starter ? /Starter bond/ : /Opens in/);
        assert.match(await tutor.locator('.tx-move-tier-note').innerText(), starter ? /Starter bond through Tier 3/ : /Lessons through Tier 2/);
        if (!starter) {
          await tutor.getByRole('button', { name: 'Filters', exact: true }).click();
          await tutor.getByRole('button', { name: 'Can learn now', exact: true }).click();
          assert.equal(await card.count(), 0);
          assert.match(await tutor.locator('.tx-grid-empty').innerText(), /No moves match/);
        }
      };
      await checkToxic(false);
      await checkToxic(true);
      await page.evaluate(() => {
        const slot = window.StoryMode.state.team[0];
        delete slot.starter;
        delete slot.build.starter;
        window.StoryMode.state.team.push({ id: 'ninetales', name: 'Ninetales',
          build: { a: 'Flash Fire', m: ['Ember'], n: 'Hardy' } });
      });
      const checkMasterGear = async city => {
        await town(city, city - 1);
        const open = dojoTab => page.evaluate(dojoTab =>
          window.StoryMode.enterTutor('loadout', { partnerId: 'ninetales', dojoTab }), dojoTab);
        await open('ability');
        const ability = tutor.locator('[data-card-kind="ability"][data-card-value="Drought"]');
        await ability.waitFor();
        for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
        if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
        assert.equal(await ability.isEnabled(), city >= 6);
        if (city < 6) assert.match(await ability.innerText(), /Master/);
        await open('item');
        await tutor.getByRole('searchbox', { name: 'Search items' }).fill('Focus Sash');
        const item = tutor.locator('[data-card-kind="item"][data-card-value="Focus Sash"]');
        await item.waitFor();
        assert.equal(await item.isEnabled(), city >= 6);
        if (city < 6) assert.match(await item.innerText(), /Master/);
      };
      await checkMasterGear(4);
      await checkMasterGear(6);
      await page.evaluate(() => window.StoryMode.state.team.pop());
      await town(6, 6);
      assert.equal((await storyFlags())['heard:matron'], true);
      await go('town');
      await go('services');
      assert.equal(await city.locator('[data-action-key="daycare"]').getAttribute('aria-description'), 'Speak to the matron');

      await town(7, 6);
      await page.evaluate(() => window.StoryMode.enterTutor('moves', { partnerId: 'garchomp' }));
      const moves = tutor.locator('.tx-card[data-card-kind="move"]:visible');
      await moves.first().waitFor();
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
      const sort = tutor.getByRole('combobox', { name: 'Sort' });
      await sort.selectOption('name');
      const names = async () => moves.evaluateAll(cards => cards.map(card => card.dataset.cardValue));
      const all = await names();
      assert.deepEqual(all, all.slice().sort((a, b) => a.localeCompare(b)));
      const filters = tutor.getByRole('button', { name: /^Filters/ });
      const search = tutor.getByRole('searchbox', { name: 'Search moves' });
      assert.equal(await filters.getAttribute('aria-expanded'), 'false');
      const toolbar = tutor.locator('.tx-toolbar--moves');
      const cardDetails = moves.first().locator('.tx-card-stats');
      const detailsToggle = tutor.getByRole('button', { name: 'Details', exact: true });
      assert.equal(await cardDetails.isVisible(), false);
      await detailsToggle.press('Enter');
      assert.equal(await detailsToggle.getAttribute('aria-pressed'), 'true');
      assert.equal(await cardDetails.isVisible(), true);
      await detailsToggle.press('Enter');
      assert.equal(await cardDetails.isVisible(), false);
      assert.ok(await toolbar.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      assert.ok(await tutor.locator('.tx-slot-name').evaluateAll(labels =>
        labels.every(label => label.scrollWidth <= label.clientWidth + 1)));
      if (touch) {
        for (const control of [search, filters, sort]) {
          assert.ok(await control.evaluate(element => element.offsetHeight >= 44));
        }
      }
      if (out) {
        await toolbar.scrollIntoViewIfNeeded();
        await page.screenshot({ path: join(out, `move-tutor-${width}.png`) });
      }
      await filters.press('Enter');
      assert.equal(await filters.evaluate(el => el === document.activeElement), true);
      const advanced = tutor.locator('[data-move-advanced]');
      const popular = advanced.locator('[data-filter-kind="recOnly"][data-filter-value="moves"]');
      assert.equal(await popular.isVisible(), false);
      await advanced.locator('summary').press('Enter');
      assert.equal(await popular.isVisible(), true);
      await popular.press('Enter');
      assert.equal(await popular.getAttribute('aria-pressed'), 'true');
      assert.equal(await popular.isVisible(), true);
      await popular.press('Enter');
      assert.deepEqual(await names(), all);
      await advanced.locator('summary').press('Enter');
      const types = tutor.getByRole('button', { name: /^Choose types/ });
      await types.press('Enter');
      assert.equal(await types.evaluate(el => el === document.activeElement), true);
      const ground = tutor.getByRole('group', { name: 'Filter by move type' }).getByRole('button', { name: 'Ground', exact: true });
      await ground.press('Enter');
      assert.equal(await ground.getAttribute('aria-pressed'), 'true');
      assert.equal(await ground.evaluate(el => el === document.activeElement), true);
      assert.ok(await moves.count() > 0);
      assert.ok(await moves.evaluateAll(cards => cards.every(card => card.querySelector('.tx-card-head .type-Ground'))));
      await filters.press('Enter');
      await tutor.getByRole('button', { name: 'Remove Ground filter', exact: true }).press('Enter');
      assert.equal(await filters.evaluate(el => el === document.activeElement), true);
      assert.deepEqual(await names(), all);
      await filters.press('Enter');
      const special = tutor.getByRole('group', { name: 'Move category' }).getByRole('button', { name: 'Special', exact: true });
      await special.press('Enter');
      assert.ok(await moves.count() > 0);
      assert.deepEqual(await moves.locator('.tx-pill--cat-Special').count(), await moves.count());
      await tutor.locator('[data-filter-kind="quick"][data-filter-value="status"]').click();
      assert.ok(await moves.count() < all.length);
      assert.ok((await names()).every(name => !['Earthquake', 'Dragon Claw'].includes(name)));
      await search.fill('Earthquake');
      assert.equal(await moves.count(), 0, 'search respects the active Status filter and hidden cards stay hidden');
      await tutor.getByRole('button', { name: 'Clear', exact: true }).press('Enter');
      assert.equal(await sort.inputValue(), 'name');
      assert.equal(await search.evaluate(el => el === document.activeElement), true);
      await sort.selectOption('tier');
      const tiers = async () => moves.evaluateAll(cards => cards.map(card => Number(card.dataset.stage)));
      const orderedTiers = await tiers();
      assert.deepEqual(orderedTiers, orderedTiers.slice().sort((a, b) => a - b));
      await tutor.locator('[data-tier-kind="moves"][data-filter-value="3"]').click();
      assert.ok((await tiers()).includes(3));
      assert.ok((await tiers()).every(tier => tier === 3));
      await tutor.getByRole('button', { name: 'Clear', exact: true }).click();
      await tutor.locator('.tx-suggest-summary').click();
      const plan = await page.evaluate(() => window._txBuildFastBuildPlan(0));
      const suggestedLesson = tutor.locator('[data-tutor-suggestion]');
      assert.equal(await suggestedLesson.getAttribute('data-card-value'), plan.moveSteps[0].move);
      assert.equal(Number(await suggestedLesson.getAttribute('data-rec-slot')), plan.moveSteps[0].slot);
      assert.match(await suggestedLesson.innerText(), plan.moveSteps[0].replaces ? /Replaces/ : /Open slot/);
      const suggestions = await tutor.locator('.tx-suggest [data-rec-slot]').evaluateAll(rows =>
        rows.map(row => ({ move: row.dataset.cardValue, slot: Number(row.dataset.recSlot) })));
      assert.deepEqual(suggestions, plan.moveSteps.map(step => ({ move: step.move, slot: step.slot })));
      await suggestedLesson.press('Enter');
      assert.equal(await suggestedLesson.getAttribute('aria-pressed'), 'true');
      const purchase = tutor.locator('.tx-confirm-bar:has([data-action="move"])');
      await purchase.waitFor();
      assert.ok((await purchase.innerText()).includes(plan.moveSteps[0].move));
      await purchase.getByRole('button', { name: 'Cancel', exact: true }).click();
      assert.equal(await suggestedLesson.getAttribute('aria-pressed'), 'false');
      const itemPart = plan.parts.find(part => part.kind === 'item');
      const nature = plan.parts.find(part => part.kind === 'nature');
      const evs = plan.parts.find(part => part.kind === 'evs');
      assert.ok(itemPart && nature && evs, 'there is compatible advice for each upgrade');
      assert.ok(!['Assault Vest', 'Choice Band', 'Choice Specs', 'Choice Scarf'].includes(itemPart.to));

      await page.evaluate(() => window.StoryMode.enterTutor('loadout', { partnerId: 'garchomp' }));
      const firstItem = tutor.locator('.tx-rec-row[data-card-kind="item"]').first();
      await firstItem.waitFor();
      assert.equal(await firstItem.getAttribute('data-card-value'), itemPart.to);
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
      assert.equal(await tutor.locator('.tx-rec-row[data-card-kind="item"]:visible').count(), 1);
      const abilityTab = tutor.getByRole('tab', { name: /^Ability/ });
      const lockedCount = abilityTab.locator('.tx-tab-badge');
      await (await lockedCount.count() ? lockedCount : abilityTab).click();
      assert.equal(await abilityTab.getAttribute('aria-selected'), 'true', `Ability tab activates. Browser errors: ${errors.join(' | ')}`);
      const abilityPick = tutor.locator('.tx-rec-row[data-card-kind="ability"]').first();
      await abilityPick.waitFor();
      const ability = plan.parts.find(part => part.kind === 'ability');
      assert.equal(await abilityPick.getAttribute('data-card-value'), ability?.to || 'Rough Skin');

      await page.evaluate(() => window.StoryMode.enterTutor('nature', { partnerId: 'garchomp' }));
      const naturePick = tutor.locator('.tx-rec-row[data-card-kind="nature"]');
      assert.equal(await naturePick.getAttribute('data-card-value'), nature.to);
      assert.match(await naturePick.innerText(), /Raises Attack by 10%/);
      assert.equal(await tutor.locator('.tx-nature-grid').isVisible(), false);
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
      await naturePick.click();
      const attack = await tutor.locator('.tx-nature-preview .tx-stat-row-val').first().innerText();
      const expectedAttack = await page.evaluate(target => {
        const story = window.StoryMode.state;
        const previous = story.team[0].build.n;
        const before = window.StoryMode.upgrades.snapshot().team[0].stats.atk;
        story.team[0].build.n = target;
        const after = window.StoryMode.upgrades.snapshot().team[0].stats.atk;
        story.team[0].build.n = previous;
        const delta = after - before;
        return delta ? `${after} (${delta > 0 ? '+' : ''}${delta})` : String(after);
      }, nature.to);
      assert.equal(attack, expectedAttack);

      await page.evaluate(() => window.StoryMode.enterEVTrainer('garchomp'));
      const trainer = page.locator('#screen-story-evtrainer');
      const recommended = trainer.getByRole('button', { name: 'Recommended', exact: true });
      await recommended.waitFor();
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
      await recommended.click();
      assert.deepEqual(await page.evaluate(() => window._evTrainerRecPreset('Garchomp').evs), evs.evs);
      await trainer.getByRole('button', { name: 'Review changes · 5,000G', exact: true }).waitFor();
      assert.match(await trainer.locator('[data-ev-budget]').innerText(), /508 \/ 510 EVs/);
      assert.equal(await trainer.getByRole('combobox', { name: 'Choose an EV preset' }).isVisible(), true);
      const editedStat = trainer.getByRole('spinbutton', { name: 'Attack EVs', exact: true });
      assert.ok((await editedStat.boundingBox()).height >= 44);

      await page.evaluate(() => window.StoryMode.enterMentor());
      const mentor = page.locator('#screen-story-mentor');
      const preview = mentor.locator('[data-fastbuild-open="0"]');
      await preview.waitFor();
      for (let i = 0; i < 8 && await tutorial.count(); i++) await tutorial.click();
      if (await alert.count()) await alert.getByRole('button', { name: 'OK', exact: true }).click();
      await preview.click();
      assert.equal(await mentor.locator('.tx-fb-row').count(), 1);
      const assertMentorPriceFits = async () => {
        const apply = mentor.locator('[data-fastbuild-apply]');
        const label = await apply.evaluate(async button => {
          await document.fonts.ready;
          const buttonRect = button.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(button);
          const lines = [...range.getClientRects()].filter(rect => rect.width);
          return {
            height: buttonRect.height,
            lineCount: lines.length,
            within: lines.every(rect => rect.left >= buttonRect.left && rect.right <= buttonRect.right
              && rect.top >= buttonRect.top && rect.bottom <= buttonRect.bottom),
            separated: lines.every((rect, index) => index === 0 || rect.top - lines[index - 1].bottom >= 3),
          };
        });
        assert.ok(label.height >= 44, 'Mentor Apply is at least 44px high');
        if (width === 320) assert.ok(label.lineCount >= 2, 'The compact Mentor fixture wraps the Apply label');
        assert.ok(label.within && label.separated, 'The Mentor Apply label fits with room between wrapped lines');
      };
      await assertMentorPriceFits();
      await mentor.getByRole('button', { name: 'Review full build' }).click();
      assert.ok(await mentor.locator('.tx-fb-row').count() > 1);
      await assertMentorPriceFits();
      await mentor.getByRole('button', { name: 'Cancel', exact: true }).click();
      assert.equal(await preview.evaluate(el => el === document.activeElement), true);

      if (width === 320) {
        await page.evaluate(() => {
          const run = window.StoryMode.state;
          run.inventory.heartScale = 4;
          run.gold = 0;
          return window.StoryMode.enterTutor('moves', { partnerId: 'garchomp' });
        });
        await tutor.locator('.tx-suggest-summary').click();
        const bulk = tutor.getByRole('button', { name: /Teach \d+ moves · \d+ Heart Scales/ });
        await bulk.waitFor();
        const steps = await page.evaluate(() => window._txBuildFastBuildPlan(0).moveSteps);
        await bulk.click();
        const confirm = page.locator('#modal-game-confirm');
        await confirm.getByRole('button', { name: 'OK', exact: true }).click();
        const trained = await page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')));
        assert.equal(trained.gold, 0);
        assert.equal(trained.inventory.heartScale || 0, 4 - steps.length);
        for (const step of steps) assert.ok(trained.team[0].build.m.includes(step.move));
      }

      await town(1, 0);
      await page.evaluate(() => {
        const run = window.StoryMode.state;
        delete run.citiesArrived[1];
        run.wanderByEventIdx = { [run.eventIndex]: { done: true } };
        run.storyChoices['road.discovery.1'] = 'scout';
        window.StoryMode.enterCity();
      });
      const arrival = page.getByRole('dialog', { name: /Now Arriving.*Flintreach Town/ });
      await arrival.waitFor();
      await arrival.getByText('Shift Worker', { exact: true }).waitFor();
      const roadNotes = arrival.locator('.story-city-road-notes');
      const notesToggle = roadNotes.locator('summary');
      assert.equal(await roadNotes.locator('p').first().isVisible(), false);
      await notesToggle.press('Enter');
      assert.equal(await roadNotes.evaluate(el => el.open), true);
      assert.ok(await roadNotes.locator('p').first().isVisible());
      await notesToggle.press('Enter');
      assert.equal(await roadNotes.evaluate(el => el.open), false);
      assert.ok(await arrival.locator('.story-city-arrival-title').evaluate(el =>
        el.getBoundingClientRect().top >= el.parentElement.getBoundingClientRect().top - 1), 'the town name fits when road notes are closed');
      if (out) await page.screenshot({ path: join(out, `arrival-${width}.png`) });
      const enter = arrival.getByRole('button', { name: 'Enter Flintreach Town', exact: true });
      await enter.press('Tab');
      assert.ok(await arrival.evaluate(el => el.contains(document.activeElement)), 'focus stays in arrival');
      await enter.click();
      await arrival.waitFor({ state: 'hidden' });

      const gymRow = await page.evaluate(() => window.STORY_EVENTS_RAW.find(row => row[2] === 'Gym Trainer 1')?.[0]
        ?? window.STORY_EVENTS_RAW.find(row => row[2] === 'Gym Trainer')[0]);
      await town(1, 0, {
        team: [{ id: 'ply', name: 'Nickit', build: { m: ['Quick Attack'], n: 'Hardy' } }],
        pcBox: [{ id: 'pc-answer', name: 'Gastly', build: { m: ['Lick'], n: 'Timid' } }],
        storyRetreatBattleRowId: gymRow,
        storyDefeatObservation: { rowId: gymRow, observation: { kind: 'setup', subject: 'Crabrawler', move: 'Power-Up Punch', effect: 'atk' } },
      });
      const gold = () => page.evaluate(() => window.StoryMode.state.gold);
      const before = await gold();
      assert.equal(await currentView(),'main','specific rematch advice is beside the main action');
      await city.getByRole('button', { name: 'Check Gastly in the PC · Free', exact: true }).click();
      const reserve = page.locator('#story-pc-body [data-pc-id="pc-answer"]');
      await reserve.locator('.pc-card-btn--withdraw').click();
      assert.equal(await gold(), before, 'the recommended preparation is free');
      assert.deepEqual(await page.evaluate(() => window.StoryMode.state.team.map(slot => slot.name)), ['Nickit', 'Gastly']);
      assert.deepEqual(errors, []);
      console.log(`${width}×${height} · guide, Notebook, saved clues, visible filters, and matching Mentor advice verified`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
