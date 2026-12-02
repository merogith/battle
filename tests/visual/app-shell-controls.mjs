import assert from 'node:assert/strict';
import { appendFile, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
await context.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());

const focused = locator => locator.evaluate(element => document.activeElement === element);

async function assertInView(locator) {
  assert.ok(await locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    return rect.width > 4 && rect.height > 4 && rect.top >= 0 && rect.bottom <= innerHeight &&
      rect.left >= 0 && rect.right <= innerWidth &&
      [rect.left + 2, rect.left + rect.width / 2, rect.right - 2]
        .every(x => element.contains(document.elementFromPoint(x, y)));
  }), 'control is fully inside the viewport and hit-testable at both edges');
}

async function verifyHelpAndPractice(viewport) {
  const scope = await browser.newContext({ viewport, serviceWorkers: 'block' });
  let tracePath;
  try {
    await scope.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
    const page = await scope.newPage();
    page.setDefaultTimeout(10_000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    const output = process.env.BATTLE_QA_OUT;
    const name = `help-practice-${viewport.width}x${viewport.height}`;
    let attemptDir;
    let log;
    if (output) {
      await mkdir(output, { recursive: true });
      attemptDir = await mkdtemp(join(output, `${name}-`));
      log = join(attemptDir, 'steps.jsonl');
      const response = await page.request.get(new URL('release.json', url).href);
      const release = response.ok() ? await response.json() : null;
      const metadata = {
        type: 'session', goal: 'QA-I04', name, release, viewport, browser: `Chromium ${browser.version()}`,
        entry: new URL('.', url).href, lane: 'scripted-visible', input: 'pointer and keyboard', freshContext: true,
      };
      await writeFile(log, JSON.stringify(metadata) + '\n');
      await scope.tracing.start({ screenshots: true, snapshots: true });
      tracePath = join(attemptDir, 'trace.zip');
    }
    let number = 0;
    async function step(action, expected, verify) {
      const record = { type: 'step', step: ++number, action, expected, at: new Date().toISOString() };
      try {
        record.observed = await verify() ?? expected;
        assert.deepEqual(pageErrors, []);
        record.result = 'pass';
      } catch (error) {
        record.result = 'fail';
        record.observed = error.message;
        if (attemptDir) {
          const frame = join(attemptDir, `step-${number}.png`);
          await page.screenshot({ path: frame }).then(() => { record.frame = frame; }, () => {});
          await appendFile(log, JSON.stringify(record) + '\n');
        }
        throw new Error(`${name}, step ${number}: ${action}. Expected: ${expected}`, { cause: error });
      }
      if (log) await appendFile(log, JSON.stringify(record) + '\n');
    }

    const settings = page.locator('#modal-settings');
    const helpTab = settings.getByRole('button', { name: 'Help', exact: true });
    const help = settings.getByRole('button', { name: 'Help & controls', exact: true });
    const guide = page.getByRole('dialog', { name: 'Help Guide', exact: true });
    const topics = guide.locator('#help-text');
    const practiceButton = settings.getByRole('button', { name: 'Practice lessons', exact: true });
    const practice = page.getByRole('dialog', { name: 'Practice lessons', exact: true });
    const topic = practice.getByRole('combobox', { name: 'Topic', exact: true });
    const feedback = practice.getByRole('status');
    const save = () => page.evaluate(() => [localStorage.getItem('pbs_story_save'), localStorage.getItem('pbs_story_meta')]);
    let before;
    await step('Load the public title', 'Settings is available and there is no active run', async () => {
      await page.goto(new URL('.', url).href);
      await page.getByRole('link', { name: 'Settings', exact: true }).waitFor();
      before = await save();
      assert.equal(before[0], null);
    });
    await step('Click Settings', 'Settings opens on the game page with its Help tab available', async () => {
      await page.getByRole('link', { name: 'Settings', exact: true }).click();
      await settings.waitFor();
      await helpTab.waitFor();
    });
    await step('Select the Help tab', 'Help & controls and Practice lessons are available in Settings', async () => {
      await helpTab.click();
      await help.waitFor();
      assert.ok(await practiceButton.isVisible());
    });
    await step('Open Help & controls with Enter', 'Help Guide opens at the beginning and focuses its fully visible Close button', async () => {
      await help.press('Enter');
      await guide.waitFor();
      const close = guide.getByRole('button', { name: 'Close guide', exact: true });
      assert.equal(await focused(close), true);
      await assertInView(close);
      assert.equal(await topics.evaluate(element => element.scrollTop), 0);
    });
    await step('Press Tab', 'Focus enters the Help topics, which overflow in short landscape', async () => {
      await page.keyboard.press('Tab');
      assert.equal(await focused(topics), true);
      const scrollRange = await topics.evaluate(element => element.scrollHeight - element.clientHeight);
      if (viewport.height === 260) assert.ok(scrollRange > 0);
      return { topicRegionFocused: true, scrollRange };
    });
    await step('Press End', 'The last Help topics are in view and the region keeps focus', async () => {
      await page.keyboard.press('End');
      await page.waitForFunction(() => {
        const element = document.getElementById('help-text');
        return element.scrollHeight - element.clientHeight - element.scrollTop <= 1;
      });
      assert.equal(await focused(topics), true);
      return { scrollTop: await topics.evaluate(element => element.scrollTop) };
    });
    await step('Press Home', 'The topic region returns to the start and keeps focus', async () => {
      await page.keyboard.press('Home');
      await page.waitForFunction(() => document.getElementById('help-text').scrollTop === 0);
      assert.equal(await focused(topics), true);
    });
    await step('Press Escape in Help Guide', 'Help closes and its Settings launcher regains focus', async () => {
      await page.keyboard.press('Escape');
      await guide.waitFor({ state: 'hidden' });
      assert.equal(await focused(help), true);
    });
    await step('Click Practice lessons', 'Type matchups is the first topic and feedback is still hidden', async () => {
      await practiceButton.click();
      await practice.getByRole('heading', { name: 'Type matchups', exact: true }).waitFor();
      assert.equal(await topic.inputValue(), '0');
      assert.equal(await feedback.isVisible(), false);
    });
    async function verifyAnswer(name, prefix) {
      await practice.getByRole('button', { name, exact: true }).press('Enter');
      const message = await feedback.innerText();
      assert.ok(message.startsWith(prefix));
      assert.match(message, /2 × 2 = 4/);
      assert.equal(await topic.inputValue(), '0');
      assert.equal(await focused(feedback), true);
      assert.ok(await feedback.evaluate(element => {
        const dialog = element.closest('.upgrade-dialog');
        const panel = dialog.getBoundingClientRect();
        const header = dialog.querySelector('.upgrade-header').getBoundingClientRect();
        const bounds = element.getBoundingClientRect();
        return header.top <= panel.top + 2 && bounds.top >= header.bottom - 1 && bounds.bottom <= panel.bottom + 1;
      }), 'explanation is fully visible below the sticky dialog header');
      assert.deepEqual(await save(), before);
      return { feedback: message, storyStorageUnchanged: true };
    }
    await step('Submit the wrong answer', 'An explanation is visible and focused, and the topic and Story storage stay intact', () =>
      verifyAnswer('It is resisted', 'Try another approach.'));
    await step('Submit the correct answer', 'Correct feedback is visible and focused, with the same lesson and Story state', () =>
      verifyAnswer('It is four times effective', 'Correct.'));
    const next = practice.getByRole('button', { name: 'Next lesson', exact: true });
    await step('Press Tab from the explanation', 'Next lesson receives visible, unobstructed focus', async () => {
      await page.keyboard.press('Tab');
      assert.equal(await focused(next), true);
      await assertInView(next);
    });
    await step('Press Enter on Next lesson', 'Switch with a purpose opens without the previous explanation', async () => {
      await page.keyboard.press('Enter');
      await practice.getByRole('heading', { name: 'Switch with a purpose', exact: true }).waitFor();
      assert.equal(await topic.inputValue(), '1');
      assert.equal(await feedback.isVisible(), false);
    });
    await step('Press Escape in Practice lessons', 'Practice closes, its Settings launcher regains focus and Story storage stays intact', async () => {
      await page.keyboard.press('Escape');
      await practice.waitFor({ state: 'hidden' });
      assert.equal(await focused(practiceButton), true);
      assert.deepEqual(await save(), before);
    });
    console.log(`${name}: ${number} steps passed.`);
  } finally {
    try {
      if (tracePath) await scope.tracing.stop({ path: tracePath });
    } finally {
      await scope.close();
    }
  }
}

try {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url.href);
  await page.evaluate(() => {
    window.OnlineBattle.getServiceClient = async () => ({
      from: () => ({
        select: () => ({
          order: () => ({
            limit: () => new Promise(resolve => { window.finishScores = resolve; }),
          }),
        }),
      }),
    });
  });

  const home = page.locator('#screen-menu');
  await page.locator('#menu-more-play-summary').click();
  const opener = home.getByRole('button', { name: 'Gauntlet scores' });
  const leaderboard = page.getByRole('dialog', { name: 'Gauntlet leaderboard' });
  const scores = leaderboard.getByRole('region', { name: 'Scores' });
  const close = leaderboard.getByRole('button', { name: 'Close', exact: true });
  await opener.focus();
  await page.keyboard.press('Enter');
  await leaderboard.waitFor();
  assert.equal(await home.evaluate(element => element.inert), true);
  assert.equal(await close.evaluate(element => element === document.activeElement), true);
  assert.equal(await leaderboard.locator('#gauntlet-lb-scroll').getAttribute('aria-busy'), 'true');

  await page.waitForFunction(() => typeof window.finishScores === 'function');
  await page.evaluate(() => {
    window.finishScores({ data: Array.from({ length: 100 }, (_, index) => ({
      display_name: index === 0 ? '<Trainer>' : 'MarineTrainer'.repeat(3),
      rounds_cleared: 100 - index,
      final_party: index === 0 ? [{ name: 'Pikachu' }] : [],
    })) });
  });
  await scores.getByText('<Trainer>', { exact: true }).waitFor();
  const partySprite = scores.getByRole('img', { name: 'Pikachu' });
  assert.equal(await partySprite.getAttribute('loading'), 'lazy');
  assert.deepEqual(await partySprite.evaluate(element => [element.clientWidth, element.clientHeight]), [28, 28]);
  for (const [width, height] of [[320, 568], [568, 260], [768, 1024], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    assert.equal(await scores.evaluate(element => element.scrollHeight > element.clientHeight), true);
    const headingBounds = await leaderboard.getByRole('heading').boundingBox();
    const closeBounds = await close.boundingBox();
    assert.ok(headingBounds && headingBounds.x >= 0 && headingBounds.y >= 0, `heading fits ${width}×${height}`);
    assert.ok(closeBounds && closeBounds.y + closeBounds.height <= height, `close fits ${width}×${height}`);
  }
  await page.keyboard.press('Tab');
  assert.equal(await scores.evaluate(element => element === document.activeElement), true);
  await page.goBack();
  await leaderboard.waitFor({ state: 'hidden' });
  assert.equal(await home.evaluate(element => element.inert), false);
  assert.equal(await opener.evaluate(element => element === document.activeElement), true);

  await page.evaluate(() => {
    window.OnlineBattle.getServiceClient = async () => null;
  });
  await opener.click();
  await leaderboard.getByText('Leaderboard unavailable. Try again when you’re online.').waitFor();
  await page.keyboard.press('Escape');
  await leaderboard.waitFor({ state: 'hidden' });
  assert.equal(await opener.evaluate(element => element === document.activeElement), true);

  await page.evaluate(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: false });
    document.documentElement.webkitRequestFullscreen = undefined;
  });
  const settings = page.locator('#modal-settings');
  await home.getByRole('button', { name: 'Settings', exact: true }).click();
  await settings.getByRole('button', { name: 'Play', exact: true }).click();
  const fullscreen = settings.locator('#toggle-fs-btn');
  assert.equal(await fullscreen.isDisabled(), true);
  assert.equal(await fullscreen.getAttribute('aria-label'), 'Fullscreen unavailable');

  await page.evaluate(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    document.documentElement.requestFullscreen = () => Promise.reject(new Error('Access denied'));
    document.dispatchEvent(new Event('fullscreenchange'));
  });
  await fullscreen.click();
  const alert = page.locator('#modal-game-alert');
  await alert.getByText('Fullscreen is unavailable in this window.').waitFor();
  await page.keyboard.press('Escape');
  await alert.waitFor({ state: 'hidden' });
  assert.equal(await fullscreen.evaluate(element => element === document.activeElement), true);

  await page.evaluate(() => {
    const root = document.documentElement;
    let element = null;
    root.requestFullscreen = undefined;
    document.exitFullscreen = undefined;
    Object.defineProperty(document, 'webkitFullscreenElement', { configurable: true, get: () => element });
    root.webkitRequestFullscreen = function () {
      element = this;
      document.dispatchEvent(new Event('webkitfullscreenchange'));
    };
    document.webkitExitFullscreen = function () {
      element = null;
      document.dispatchEvent(new Event('webkitfullscreenchange'));
    };
  });
  await fullscreen.click();
  assert.equal(await fullscreen.getAttribute('aria-label'), 'Exit fullscreen');
  await fullscreen.click();
  assert.equal(await fullscreen.getAttribute('aria-label'), 'Enter fullscreen');

  assert.deepEqual(errors, []);
  const results = await Promise.allSettled([
    verifyHelpAndPractice({ width: 568, height: 260 }),
    verifyHelpAndPractice({ width: 320, height: 568 }),
  ]);
  const failures = results.filter(result => result.status === 'rejected').map(result => result.reason);
  if (failures.length) throw new AggregateError(failures, 'Help and Practice step checks failed');
  console.log('Gauntlet scores, fullscreen fallbacks, Help keyboard scrolling, and Practice feedback passed.');
} finally {
  await context.close();
  await browser.close();
}
