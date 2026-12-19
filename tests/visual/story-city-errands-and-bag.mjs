import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });
const context = await browser.newContext({ viewport: { width: 390, height: 844 },
    hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
await context.addInitScript(() => { window.__testHarness = true; });
await context.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));

const button = (name, host = page) => host.getByRole('button', { name, exact: typeof name === 'string' });
const offer = page.locator('#town-errand button[onclick*="showErrandOffer"]');
const openStories = async () => {
    if (await page.locator('#scene-back').isVisible()) await page.locator('#scene-back').click();
    await page.locator('#scene-town').click();
    await page.locator('[data-place-view="stories"]').click();
};
const scene = page.locator('.story-narr-root:visible');
const bag = page.locator('#modal-story-bag');
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('pbs_story_save')));

async function setCheckpoint(city, fresh = false) {
    // Fixture only establishes a visited hub. All offer, recovery and Bag
    // interactions below use the controls shown on the actual game screens.
    await page.evaluate(({ city, fresh }) => {
        const key = 'pbs_story_save';
        const rows = window.STORY_EVENTS_RAW;
        const eventIndex = rows.findIndex(row => row[1] === 'City' && row[2] === `City${city}`);
        const makeMon = (name, id, atk) => {
            const build = window.makeBuild(name);
            return { name, id, build: { ...build, ivs: { ...build.ivs, atk } } };
        };
        const state = fresh ? {
            ...window.__storyTest.sm, active: true, storyDifficulty: 'normal', runSeed: 484,
            trainerProfile: { name: 'Collector', sprite: 'Youngster' }, version: window.__STORY_SAVE_VER,
            badges: 0, settings: { enabledGens: [1] },
            team: [makeMon('Eevee', 'starter', 2), makeMon('Pikachu', 'maxed', 31)],
            pcBox: [makeMon('Squirtle', 'stored', 5)],
            trainerAssignments: { [rows.find(row => row[2] === 'Gym Leader 1')[0]]: 'Fantina' },
            storyEventsFired: {}, citiesArrived: { 1: true, 2: true, 4: true, 5: true },
            facilityIntros: { bag: true }, storyChoices: {}, errands: {}, npcsMet: {},
            balls: { poke: 1, great: 2, ultra: 0, master: 0 }, gold: 3000,
            inventory: city === 1 ? { protein: 1, calcium: 1 } : {},
        } : JSON.parse(localStorage.getItem(key));
        state.eventIndex = eventIndex;
        window.__storyTest.sm = state;
        if (!window.StoryMode.upgrades.save()) throw Error('Could not save the arrived fixture');
    }, { city, fresh });
}

async function openStoryMenu() {
    await page.locator('#app-loading-overlay').waitFor({ state: 'hidden', timeout: 28000 });
    await button('Story Mode').click();
    await button('Continue Run').waitFor();
}

async function continueRun() {
    await button('Continue Run').click();
    const alert = button('OK', page.locator('#modal-game-alert'));
    if (await alert.isVisible()) await alert.click();
}

async function reloadToStoryMenu() {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await openStoryMenu();
}

try {
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__testReady));
    await setCheckpoint(1, true);
    await openStoryMenu();
    assert.equal(await page.locator('#story-menu-resume-meta').innerText(), 'Flintreach Town · 0/8 badges');
    await continueRun();
    await page.getByRole('heading', { name: 'Flintreach Town', exact: true }).waitFor();

    const tools = page.getByRole('group', { name: 'Field tools' });
    const openBag = tools.getByRole('button', { name: 'Bag', exact: true });
    await page.locator('#scene-menu').click();
    await openBag.click();
    const calcium = bag.locator('.story-bag-item').filter({ hasText: 'Calcium' });
    const itemName = calcium.locator('.name');
    const nameSize = () => itemName.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    const standardNameSize = await nameSize();
    const preferences = page.getByRole('dialog', { name: 'Reading & accessibility' });
    const largeText = preferences.getByRole('checkbox', { name: 'Larger story and field tool text' });
    const bagClose = button('Close', bag);
    await bagClose.click();
    await page.setViewportSize({ width: 568, height: 260 });
    await page.evaluate(() => window.GameUpgrades.openPreferences());
    await largeText.check();
    await button('Close', preferences).click();
    await openBag.click();
    assert.ok(await nameSize() > standardNameSize, 'the reading setting increases field item text');
    const calciumUse = button('Use', calcium);
    await calciumUse.scrollIntoViewIfNeeded();
    assert.equal(await calciumUse.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return height >= 44 && [y + 2, y + height - 2].every(edge =>
            el.contains(document.elementFromPoint(x + width / 2, edge)));
    }), true, 'short landscape leaves the full action clear of the pocket tabs and footer');
    await bagClose.click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.GameUpgrades.openPreferences());
    await largeText.uncheck();
    await button('Close', preferences).click();
    await openBag.click();
    assert.equal(await calcium.locator('.eff').isVisible(), false);
    await calcium.locator('summary').press('Enter');
    assert.match(await calcium.innerText(), /Sp\. Atk IV by 3 \(cap 31\)\./);
    await calcium.locator('summary').press('Enter');
    assert.equal(await calcium.locator('.eff').isVisible(), false);
    const protein = bag.locator('.story-bag-item').filter({ hasText: 'Protein' });
    await protein.locator('summary').click();
    assert.doesNotMatch(await protein.innerText(), /31\)\.\./);
    await button('Use', protein).press('Enter');
    assert.equal(await page.locator(':focus').innerText(), '← Back to Bag');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('aria-label'), 'Apply Protein to Eevee in your party, Atk IV 2 to 5');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('aria-label'), 'Apply Protein to Squirtle in PC storage, Atk IV 5 to 8');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await bag.getByRole('heading', { name: 'Your Bag' }).waitFor();
    assert.equal((await saved()).team[0].build.ivs.atk, 5);
    assert.equal((await saved()).inventory.protein, undefined);
    await button('Sell 250G', bag.locator('.story-bag-item').filter({ hasText: 'Poké Ball' })).click();
    await button('Close', bag).click();
    assert.equal(await tools.getByRole('button', { name: 'Bag', exact: true }).evaluate(el => el === document.activeElement), true);

    await openStories();
    assert.match(await offer.innerText(), /Talk to Mine Foreman/);
    assert.match(await offer.innerText(), /Sealed Ledger.*Kettlestone/);
    await offer.click();
    assert.match(await scene.innerText(), /Mine Foreman/i);
    assert.match(await scene.innerText(), /Flintreach Town/i);
    await button(/Keep walking/, scene).click();
    assert.equal(await scene.locator('[data-narr-body]').evaluate(node => node === document.activeElement), true);
    await button('Continue →', scene).click();
    await offer.waitFor();
    assert.equal(await offer.evaluate(node => node === document.activeElement), true);
    assert.equal((await saved()).errands.deliver_route_ledger, undefined);
    await offer.click();
    await button(/Take the job/, scene).click();
    assert.equal((await saved()).errands.deliver_route_ledger.state, 'active');
    await reloadToStoryMenu();
    await continueRun();
    await page.getByRole('heading', { name: 'Flintreach Town', exact: true }).waitFor();
    await openStories();
    assert.equal(await offer.count(), 0);
    await setCheckpoint(2);
    await reloadToStoryMenu();
    await continueRun();
    const ledger = button(/Hand over Sealed Ledger/);
    await openStories();
    const gold = (await saved()).gold;
    await ledger.click();
    assert.match(await scene.innerText(), /Reward: 1,200 G/);
    await button('Continue →', scene).click();
    assert.equal((await saved()).gold, gold + 1200);
    assert.equal(await ledger.count(), 0);

    await setCheckpoint(4, true);
    await reloadToStoryMenu();
    await continueRun();
    await openStories();
    await offer.click();
    await button(/Take the job/, scene).click();
    await button('Continue →', scene).click();
    const pouch = button(/Hand over Warden’s Pouch/);
    assert.equal(await pouch.count(), 0);
    assert.equal((await saved()).errands.recover_trail_pouch.recovered, undefined);
    await setCheckpoint(5);
    await reloadToStoryMenu();
    await continueRun();
    await button(/Take it to the ranger station/, scene).click();
    assert.equal((await saved()).errands.recover_trail_pouch.recovered, true);
    await reloadToStoryMenu();
    await continueRun();
    await openStories();
    await pouch.click();
    await button('Continue →', scene).click();
    assert.equal((await saved()).errands.recover_trail_pouch.state, 'done');
    assert.equal((await saved()).balls.ultra, 1);
    assert.equal(await pouch.count(), 0);

    // Seed only the acquired rewards. The real Bag owns every action below.
    await page.evaluate(() => {
        const run = window.StoryMode.state;
        for (const item of window.STONE_SHOP_ITEMS) run.inventory[item.id] = 1;
        Object.assign(run.inventory, { expShareVoucher: 1, evResetCharm: 1, heartScale: 1, protein: 3, rareCandy: 1, stoneToken: 2 });
        run.team[0].build.evs = { atk: 48 };
        run.scenesShown['tutorial-first-move-tutor'] = true;
        run.scenesShown['tutorial-first-stone-sage'] = true;
        run.scenesShown['tutorial-first-stone-shop'] = true;
        window.StoryMode.upgrades.save();
        window.StoryMode.enterCity();
    });
    while (await page.locator('#scene-back').isVisible()) await page.locator('#scene-back').click();
    await page.locator('#scene-menu').click();
    await openBag.click();
    await button('Training', bag).click();
    assert.equal(await bag.locator('[data-bag-item="ultra"]').isVisible(), false);
    await button('Use', bag.locator('[data-bag-item="expShareVoucher"]')).press('Enter');
    await page.keyboard.press('Tab');
    assert.match(await page.locator(':focus').getAttribute('aria-label'), /Eevee.*Lv\. 50 → 51/);
    await page.keyboard.press('Enter');
    assert.equal((await saved()).inventory.expShareVoucher, 0);
    assert.equal((await saved()).team[0].build.expShareLevels, 1);
    await button('Use', bag.locator('[data-bag-item="evResetCharm"]')).press('Enter');
    await page.keyboard.press('Tab');
    const confirm = page.locator('#modal-game-confirm');
    await page.keyboard.press('Enter');
    await button('Cancel', confirm).click();
    assert.equal((await saved()).team[0].build.evs.atk, 48);
    assert.equal((await saved()).inventory.evResetCharm, 1);
    const resetTarget = button(/Eevee.*48\/510 EV/, bag);
    assert.equal(await resetTarget.evaluate(node => node === document.activeElement), true);
    await resetTarget.press('Enter');
    await button('OK', confirm).click();
    assert.equal((await saved()).team[0].build.evs.atk, 0);
    assert.equal((await saved()).inventory.evResetCharm, undefined);

    const proteinSale = bag.locator('[data-bag-item="protein"] [data-bag-sell]');
    const beforeSale = await saved();
    await proteinSale.press('Enter');
    assert.equal(await proteinSale.evaluate(node => node === document.activeElement), true);
    await page.keyboard.press('Enter');
    assert.equal((await saved()).inventory.protein, 1);
    assert.equal((await saved()).gold, beforeSale.gold + 300);
    await page.keyboard.press('Enter');
    assert.equal((await saved()).inventory.protein, undefined);
    assert.equal(await page.locator(':focus').getAttribute('data-bag-filter'), 'all');

    await button('Key items', bag).click();
    const candy = bag.locator('[data-bag-item="rareCandy"]');
    const candyDetails = candy.locator('summary');
    if (await candyDetails.isVisible()) await candyDetails.click();
    assert.match(await candy.innerText(), /Covers one available evolution at the Evolution Tutor, including its required item/);
    const stoneCatalog = await page.evaluate(() => window.STONE_SHOP_ITEMS.map(({ id, price }) => ({ id, price })));
    assert.ok(stoneCatalog.length > 0);
    for (const { id, price } of stoneCatalog) {
        const item = bag.locator(`[data-bag-item="${id}"][data-bag-pocket="key"]`);
        assert.equal(await item.isVisible(), true, id);
        assert.match(await item.locator('[data-bag-sell]').innerText(), new RegExp(`${Math.floor(price / 2)}G`));
        assert.equal(await button('Visit Evolution Tutor with this item', item).count(), 1);
    }
    const tradeItem = bag.locator('[data-bag-item="metalCoat"]');
    assert.match(await tradeItem.innerText(), /Cable Link first/);
    const tradeSale = tradeItem.locator('[data-bag-sell]');
    const beforeTradeSale = await saved();
    await tradeSale.click();
    assert.equal((await saved()).gold, beforeTradeSale.gold + 250);
    assert.equal((await saved()).inventory.metalCoat, undefined);
    assert.equal(await button('Key items', bag).evaluate(node => node === document.activeElement), true);

    await button('Visit Move Tutor with this voucher', bag).press('Enter');
    const tutor = page.locator('#screen-story-tutor');
    await tutor.waitFor();
    for (const control of await page.locator('.story-tutorial-overlay .story-tutorial-continue:visible, #modal-game-alert:not(.hidden) button').all()) {
        await control.click();
    }
    const voucherUnits = (await saved()).inventory.heartScale;
    assert.ok(voucherUnits >= 1, 'visiting a service does not redeem the linked voucher');
    await tutor.locator('.story-shop-back-btn').click();
    await bag.waitFor();
    assert.equal(await button('Key items', bag).getAttribute('aria-pressed'), 'true');
    assert.equal(await button('Visit Move Tutor with this voucher', bag).evaluate(el => el === document.activeElement), true);
    assert.equal((await saved()).inventory.heartScale, voucherUnits);
    await button('Close', bag).click();
    assert.equal(await openBag.evaluate(el => el === document.activeElement), true, 'Close restores the original town Bag launcher after a service');

    await openBag.press('Enter');
    const stoneVoucher = button('Visit Stones and Beyond with this voucher', bag);
    await stoneVoucher.click();
    const stoneShop = page.locator('#screen-story-stone-shop');
    const stone = stoneShop.locator('[data-stone-item="fireStone"]');
    const redeem = button('Redeem Token', stone);
    const beforeRedemption = await saved();
    await redeem.press('Enter');
    await button('Cancel', confirm).click();
    assert.deepEqual(await saved(), beforeRedemption);
    assert.equal(await redeem.evaluate(el => el === document.activeElement), true);
    for (const remaining of [1, 0]) {
        await page.keyboard.press('Enter');
        await button('OK', confirm).click();
        const after = await saved();
        assert.equal(after.inventory.stoneToken, remaining);
        assert.equal(after.inventory.fireStone, beforeRedemption.inventory.fireStone + (2 - remaining));
        assert.equal(after.gold, beforeRedemption.gold);
        const target = remaining ? redeem : stone.getByRole('heading', { name: 'Fire Stone', exact: true });
        assert.equal(await target.evaluate(el => el === document.activeElement), true);
    }
    await button('Back to Bag', stoneShop).first().click();
    assert.equal(await button('Key items', bag).evaluate(el => el === document.activeElement), true);
    await button('Close', bag).click();
    assert.equal(await openBag.evaluate(el => el === document.activeElement), true);

    assert.deepEqual(errors, []);
    console.log('Passed city summary, keyboard training and sales, evolution items, service return, and errands across reloads.');
} catch (error) {
    console.error((await page.locator('body').ariaSnapshot()).slice(0, 6500));
    throw error;
} finally {
    await browser.close();
}
