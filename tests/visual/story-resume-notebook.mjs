import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://127.0.0.1:5173/battle.html');
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await ctx.addInitScript(() => { window.__testHarness = true; });
  await ctx.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(120000);
  const shot = async name => {
    if (process.env.BATTLE_PLAYTEST_OUT) await page.screenshot({
      path: join(process.env.BATTLE_PLAYTEST_OUT, 'veteran-' + name + '.png'), animations: 'disabled',
    });
  };
  const boot = async () => {
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__testReady);
    await page.evaluate(async () => { await window.__testReady; window.__testHarness = false; });
    await page.locator('#app-loading-overlay').waitFor({ state: 'hidden' });
  };
  await boot();
  // A town save with two discovered story threads and no newer walking records.
  const title = await page.evaluate(() => {
    const st = window.__storyTest;
    Object.assign(st.sm, {
      active: true, version: window.__STORY_SAVE_VER, runSeed: 67, storyDifficulty: 'normal',
      eventIndex: st.STORY_EVENTS_RAW.findIndex(row => row[0] === 28), badges: 4, storyCityVisit: 5,
      settings: { ...st.sm.settings, enabledGens: [1, 2] }, storyMilestoneTips: { m4: true },
      citiesArrived: { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true },
      storyChoices: { 'road.discovery.5': 'help' }, gymCleared: { 1: true, 2: true, 3: true, 4: true },
      storyEventsFired: { 'main.event1': true, 'main.event2': true, 'villain.rocket.event1': true },
      tracks: { main: 'classic_v2', villain: 'rocket', extra: 'cubone' },
      trainerProfile: { name: 'Mira', sprite: 'Youngster' }, gold: 11450, _strngState: 12345,
      // Include the existing shiny roll so the old-save migration has no work to do.
      team: [{ name: 'Blastoise', nickname: 'Rain', id: 'lead', build: { ...window.makeBuild('Blastoise'), _isShiny: false } }],
      pcBox: [], balls: { poke: 2, great: 3 }, inventory: {}, facilityIntros: { mart: true, center: true },
    });
    window.showScreen('screen-story-city');
    window.StoryMode.enterCity();
    return st.STORY_SCENES['main.event2'].title;
  });
  const city = page.locator('#screen-story-city');
  const menu = city.locator('#scene-menu');
  const objective = city.locator('.story-city-objective');
  const snapshot = () => page.evaluate(() => {
    const s = window.StoryMode.state;
    return [s.eventIndex, s.badges, s.gold, s._strngState, s.team.map(t => t.id), s.storyEventsFired, s.storyChoices];
  });
  const save = async () => {
    await menu.tap();
    await city.locator('.story-hud-savequit').tap();
    await page.locator('#story-continue-btn').waitFor();
  };
  const resume = async button => {
    await button.tap();
    await page.locator('#screen-story-city:visible, .story-narr-root:visible').first().waitFor();
    assert.equal(await page.locator('.story-narr-root:visible').count(), 0, 'Continue goes straight to the saved town');
    assert.match(await objective.innerText(), /Gym/);
    assert.equal(await city.getAttribute('data-view'), 'main');
  };
  const before = await snapshot();
  await save();
  await boot();
  await resume(page.locator('.menu-btn-quickplay--continue'));
  const guidance = await city.locator('#story-city-primary .journey-reason').innerText();
  await city.locator('#story-city-identity .world-scene-plate').evaluate(img => img.decode());
  await city.locator('.scene-figure').evaluate(img => img.decode());
  await shot('direct-return');
  await menu.tap();
  await city.getByRole('button', { name: 'Trainer’s Notebook' }).tap();
  const notebook = page.getByRole('dialog', { name: 'Trainer’s Notebook' });
  assert.ok((await notebook.innerText()).includes(guidance));
  const last = notebook.locator('summary').filter({ hasText: /^Last time$/ });
  assert.equal(await last.count(), 1);
  assert.ok(!(await notebook.innerText()).includes(title));
  await last.tap();
  const text = await notebook.innerText();
  assert.ok(text.includes(title));
  assert.match(text, /Glasswater City/);
  assert.match(text, /Rain/);
  assert.match(text, /Rocket/);
  assert.doesNotMatch(text, /beats seen|Cubone/);
  await shot('last-time');
  await last.tap();
  await notebook.getByRole('button', { name: 'Close', exact: true }).tap();
  await city.locator('#scene-back').tap();
  assert.deepEqual(await snapshot(), before);
  await save();
  await resume(page.locator('#story-continue-btn'));
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(errors, []);
  console.log('Home Continue and Story Continue restored Glasswater directly. Notebook recap matched recorded chapters without changing the run.');
} finally {
  await browser.close();
}
