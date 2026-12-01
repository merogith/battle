import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium, firefox, webkit } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const engine = process.env.BATTLE_TEST_ENGINE || 'chromium';
const browserType = { chromium, firefox, webkit }[engine];
assert.ok(browserType, `Unsupported browser engine ${engine}`);
const executablePath = {
  chromium: process.env.BATTLE_TEST_CHROMIUM,
  firefox: process.env.BATTLE_TEST_FIREFOX,
  webkit: process.env.BATTLE_TEST_WEBKIT,
}[engine];
const { values } = parseArgs({ options: {
  baseline: { type: 'string' },
  'baseline-dist': { type: 'string' },
  'download-timeout-ms': { type: 'string', default: '360000' },
  'legacy-only': { type: 'boolean' },
  dist: { type: 'string', default: 'dist' },
  out: { type: 'string', default: 'agent-state/playthrough/implementation-installed-upgrade' },
  rollback: { type: 'boolean' },
} });
assert.ok(!(values.baseline && values['baseline-dist']), 'Use either --baseline or --baseline-dist');
const baselineRef = values.baseline || '540e6cd9981dc6ca0ed1f2ad8e57c780b1a2689e';
const baselineDist = values['baseline-dist'] && resolve(root, values['baseline-dist']);
const downloadTimeout = Number(values['download-timeout-ms']);
assert.ok(Number.isSafeInteger(downloadTimeout) && downloadTimeout > 0, 'Use a positive download timeout in milliseconds');
const dist = resolve(root, values.dist);
const out = resolve(root, values.out);
await mkdir(out, { recursive: true });

function baselineFile(name) {
  return execFileSync('git', ['show', baselineRef + ':' + name], {
    cwd: root, maxBuffer: 100 * 1024 * 1024,
  });
}
const baselineManifest = baselineDist
  ? readFileSync(resolve(baselineDist, 'offline-assets.json'))
  : baselineFile('offline-assets.json');
const older = JSON.parse(baselineManifest);
const newer = JSON.parse(readFileSync(resolve(dist, 'offline-assets.json')));
assert.notEqual(older.version, newer.version, 'The installed releases must differ');
const previous = new Map(older.files.map(file => [decodeURI(file.u), file]));
const current = new Map(newer.files.map(file => [decodeURI(file.u), file]));
const candidateBattle = current.get('battle.html');
assert.ok(candidateBattle, 'Candidate manifest lists the battle page');
if (values.rollback) assert.ok(previous.get('battle.html'), 'Baseline manifest lists the rollback battle page');
const oldFiles = new Map([['offline-assets.json', baselineManifest]]);
if (!baselineDist) {
  for (const [name, file] of previous) {
    if (current.get(name)?.h !== file.h) oldFiles.set(name, baselineFile(name));
  }
}

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.gif': 'image/gif',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
};
let isBaseline = true;
let phase = 'baseline-install';
const transfers = [];
const offlineNetworkAttempts = [];
const server = createServer((request, response) => {
  const name = decodeURI(new URL(request.url, 'http://localhost').pathname.slice(1)) || 'index.html';
  if (phase === 'offline-continue' || phase === 'offline-rollback' || phase === 'offline-cold-arena') {
    // Chromium may still check for service worker updates outside the emulated
    // page connection. Drop every connection here to simulate a real outage.
    offlineNetworkAttempts.push({ phase, path: name });
    request.socket.destroy();
    return;
  }
  const buffer = isBaseline && !baselineDist ? oldFiles.get(name) : undefined;
  const packageDir = (isBaseline && baselineDist) || dist;
  const path = resolve(packageDir, name);
  if (!path.startsWith(packageDir + sep)) { response.writeHead(400).end(); return; }
  let size;
  try {
    if (!buffer && isBaseline && !baselineDist && !previous.has(name)) throw new Error('Missing historical asset');
    size = buffer?.byteLength ?? statSync(path).size;
  } catch {
    response.writeHead(404).end();
    return;
  }
  const entry = { phase, path: name, bytes: size };
  response.once('finish', () => transfers.push(entry));
  response.writeHead(200, {
    'Content-Type': types[extname(name)] || 'application/octet-stream',
    'Content-Length': size,
    'Cache-Control': 'no-store',
  });
  if (buffer) response.end(buffer);
  else {
    const stream = createReadStream(path);
    response.on('close', () => stream.destroy());
    stream.on('error', () => response.destroy());
    stream.pipe(response);
  }
});
await new Promise((resolveListen, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolveListen));
const origin = 'http://127.0.0.1:' + server.address().port;
const report = {
  status: 'started', baseline: older.version, candidate: newer.version,
  baselineSource: baselineDist ? 'packaged artifact' : 'git tree', engine, snapshots: [], errors: [], offlineUpdateWarnings: [],
};

async function snapshot(page, name) {
  await page.screenshot({ path: resolve(out, name + '.png'), timeout: 10000 });
  report.snapshots.push(name + '.png');
}

async function install(page, version, { replaces } = {}) {
  const deadline = Date.now() + 45000;
  // Playwright's waitForFunction considers an async predicate's Promise truthy.
  // Await the boolean explicitly before deciding whether the worker took control.
  while (Date.now() < deadline) {
    try {
      const installed = await page.evaluate(async ({ version, replaces }) => {
        const { serviceWorker } = navigator;
        const registration = await serviceWorker.getRegistration();
        if (!registration || registration.waiting || registration.installing) return false;
        const prefix = `battle:${encodeURIComponent(new URL(registration.scope).pathname)}:`;
        const scoped = await caches.match('battle.html', { cacheName: `${prefix}${version}-shell` });
        const legacy = await caches.match('battle.html', { cacheName: `${version}-shell` });
        if (!scoped && !legacy) return false;
        // The historical worker has no knowledge of the newer cache namespace.
        if (replaces && scoped && (await caches.match('battle.html', { cacheName: `${prefix}${replaces}-shell` })
          || await caches.match('battle.html', { cacheName: `${replaces}-shell` }))) return false;
        const active = registration?.active;
        return active?.state === 'activated' && serviceWorker.controller === active;
      }, { version, replaces });
      if (installed) return;
    } catch (error) {
      // The game may reload by itself when the new worker takes control.
      if (!/Execution context was destroyed|Cannot find context/i.test(error.message)) throw error;
    }
    await delay(150);
  }
  assert.fail(`Service worker ${version} did not take control`);
}

async function confirmPackageDocument(page, { file, version, replaces, navigations }) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      // A handoff from town can already be opening Story. Let that entry settle
      // before opening the title used for the pack check.
      await page.waitForLoadState('load');
      await page.locator('#app-loading-overlay').waitFor({ state: 'hidden' });
      const response = await page.goto(origin + '/battle.html', { waitUntil: 'load' });
      const bytes = await response.body();
      const hash = createHash('sha1').update(bytes).digest('hex').slice(0, 16);
      const controlled = response.fromServiceWorker();
      navigations.push({ hash, controlled });
      if (controlled && hash === file.h) return hash;
    } catch (error) {
      if (!/NS_BINDING_ABORTED|net::ERR_ABORTED|interrupted by another navigation/i.test(error.message)) throw error;
      // The game's own handoff navigation can replace a reload already in progress.
      navigations.push({ interrupted: true });
    }
    // Inspect the served document again once the new controller has taken over.
    await delay(600);
    await install(page, version, { replaces });
  }
  assert.fail(`The activated worker did not serve the verified ${version} battle page`);
}

async function downloaded(page, manifest) {
  const storage = await page.evaluate(async () => {
    const cache = await caches.open('battle-assets');
    const files = (await cache.match('__OFFLINE_MANIFEST__'));
    const metadata = files ? await files.json() : null;
    const settings = JSON.parse(localStorage.getItem('pbs_settings'));
    return { files: metadata?.files.length || 0, cached: (await cache.keys()).length,
      profile: metadata?.profile ?? 'full', digest: metadata?.digest, settings: settings.offlineDownload };
  });
  assert.ok(['compact', 'full'].includes(storage.profile));
  assert.equal(storage.settings.profile ?? 'full', storage.profile);
  const digest = storage.profile === 'compact' ? `${manifest.digest}:compact` : manifest.digest;
  assert.equal(storage.digest, digest);
  assert.equal(storage.settings.digest, digest);
  assert.equal(storage.settings.completed, true);
  assert.ok(storage.files > 0 && storage.files <= manifest.fileCount);
  assert.ok(storage.cached >= storage.files);
  return storage;
}

async function download(page) {
  await page.locator('#menu-offline-entry').click();
  const button = page.locator('#offline-dl-start');
  await page.waitForFunction(() => {
    const text = document.getElementById('offline-dl-size')?.textContent || '';
    const action = document.getElementById('offline-dl-start');
    return /pack · |\bfiles?\b|Up to date|full offline pack|available without internet/.test(text) &&
      action && !action.disabled && action.textContent !== 'Check again';
  }, null, { timeout: 25000 });
  const plan = (await page.locator('#offline-dl-size').innerText()).trim();
  console.log('Offline pack plan:', plan);
  if (!/^(Ready to play offline|Done)/.test(await page.locator('#offline-dl-status').innerText())) {
    await button.click();
  }
  await page.waitForFunction(() => /^(Done|Ready to play offline|Download incomplete|Download stalled)/.test(
    document.getElementById('offline-dl-status')?.textContent || ''
  ), null, { polling: 250, timeout: downloadTimeout });
  const result = (await page.locator('#offline-dl-status').innerText()).trim();
  assert.match(result, /^(Done|Ready to play offline)/);
  assert.doesNotMatch(result, /[1-9]\d* failed/);
  await page.getByRole('button', { name: 'Close settings' }).click();
  return { plan, result };
}

function readSave() {
  const data = JSON.parse(localStorage.getItem('pbs_story_save') || 'null');
  if (!data) return null;
  return {
    active: data.active, name: data.trainerProfile?.name, seed: data.seed ?? data.runSeed,
    team: (data.team || []).map(mon => mon.name),
    badges: data.badges || 0, eventIndex: data.eventIndex,
  };
}

function save(page) {
  return page.evaluate(readSave);
}

async function continueOffline(page) {
  const response = await page.goto(origin + '/battle.html', { waitUntil: 'domcontentloaded' });
  assert.equal(response.fromServiceWorker(), true);
  await page.locator('.menu-btn-quickplay--continue').click();
  await page.locator('#screen-story-city').waitFor({ state: 'visible' });
  const persisted = await page.waitForFunction(readSave);
  try { return await persisted.jsonValue(); }
  finally { await persisted.dispose(); }
}

async function startStory(page) {
  await page.locator('.menu-btn-quickplay--story').click();
  await page.locator('.story-menu-btn--new').click();
  await page.locator('#story-create-name').fill('Upgrade Run');
  await page.locator('#story-create-begin').click();
  const town = page.locator('#screen-story-city:not([inert]):visible');
  const steps = [
    '#modal-game-alert:visible button:last-of-type',
    '.story-tutorial-overlay:visible .story-tutorial-continue',
    '.story-narr-root:visible [data-narr-continue]',
    '[data-scene-cont]:visible',
    '#prof-accept-btn:enabled:visible',
    '#story-prof-rolled-card .prof-pick-card .mini-sprite:visible',
    '#story-prof-buttons button:visible',
    '#screen-story-professor:has(#story-prof-status:has-text("joined your team")) .story-shop-back-btn:visible',
    '[data-arrival-dismiss]:visible',
    '#story-city-tips .story-city-objective:enabled:visible',
    '#screen-story-city button[onclick*="Professor"]:visible',
  ];
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    const progress = await save(page);
    if (progress?.active && progress.team.length && await town.isVisible()) return progress;
    const begin = page.getByRole('button', { name: /^Begin →$/ });
    if (await begin.isVisible()) {
      await begin.click();
      continue;
    }
    let acted = false;
    for (const selector of steps) {
      const button = page.locator(selector).first();
      if (!await button.isVisible()) continue;
      try {
        await button.click({ timeout: 2000 });
        acted = true;
        break;
      } catch (error) {
        if (error.name !== 'TimeoutError') throw error;
      }
    }
    if (!acted) await page.waitForTimeout(100);
  }
  await snapshot(page, 'baseline-story-blocked');
  throw new Error('Could not finish the starter welcome and reach town using earlier-release controls');
}

function summarize(name) {
  const requests = transfers.filter(entry => entry.phase === name);
  return { requests: requests.length, bytes: requests.reduce((n, entry) => n + entry.bytes, 0) };
}

let browser;
let page;
function trackPageErrors(target) {
  target.on('pageerror', ({ message }) => {
    // WebKit can report the old shell's caught background pack check when
    // this server drops its connection. Keep that diagnostic with the report.
    const legacyManifestCheck = phase === 'offline-rollback' && engine === 'webkit'
      && message.endsWith(`${new URL(origin).host}/offline-assets.json due to access control checks.`);
    (legacyManifestCheck ? report.offlineUpdateWarnings : report.errors).push({ phase, message });
  });
}
try {
  browser = await browserType.launch({ executablePath });
  if (!values['legacy-only']) {
    phase = 'cold-title-check';
    isBaseline = false;
    const cold = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    try {
      const title = await cold.newPage();
      trackPageErrors(title);
      const initial = await title.goto(origin + '/', { waitUntil: 'load' });
      assert.equal(initial.fromServiceWorker(), false);
      assert.equal(await title.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration())), false);
      const check = title.getByRole('button', { name: 'Check for updates', exact: true });
      await cold.setOffline(true);
      await check.click();
      await title.getByText('Connect to the internet and try again.', { exact: true }).waitFor();
      await cold.setOffline(false);
      await check.click();
      const ready = 'The game is up to date.';
      await title.getByText(ready, { exact: true }).waitFor({ timeout: 60000 });
      report.coldTitle = await title.evaluate(async ({ version, ready }) => ({
        status: document.getElementById('title-update-status')?.textContent,
        controlled: Boolean(navigator.serviceWorker.controller),
        shell: (await caches.keys()).some(name => name.endsWith(`${version}-shell`)),
        optionalPack: (await caches.keys()).includes('battle-assets'),
        ready,
      }), { version: newer.version, ready });
      assert.deepEqual(report.coldTitle, { status: ready, controlled: true, shell: true, optionalPack: false, ready });
      phase = 'offline-cold-arena';
      // WebKit's offline emulation can block a navigation before its worker
      // sees it. The server rejects connections throughout every offline phase.
      if (engine === 'chromium') await cold.setOffline(true);
      await title.locator('#menu-more-play-summary').click();
      await title.getByRole('link', { name: 'Competitive Arena', exact: true }).click();
      await title.getByRole('button', { name: 'Start battle' }).click();
      await title.getByRole('heading', { name: 'Choose your lead' }).waitFor();
      await title.getByRole('button', { name: /Great Tusk.*Lead/ }).click();
      await title.waitForFunction(() => {
        const sprites = [...document.querySelectorAll('.combatant[data-occupied="true"] .sprite-stage img')];
        return sprites.length === 2 && sprites.every(image => !image.hidden && image.naturalWidth > 0);
      });
      await title.locator('#moves button:enabled').first().click();
      await title.waitForFunction(() => !document.getElementById('result')?.hidden
        || document.getElementById('actions')?.dataset.phase === 'replace'
        || document.getElementById('turn')?.textContent === 'Turn 2');
      assert.deepEqual(report.errors, []);
      report.coldOfflineArena = true;
    } finally {
      await cold.close();
    }
  }
  phase = 'baseline-install';
  isBaseline = true;
  const context = await browser.newContext({ viewport: { width: 430, height: 880 },
    hasTouch: true, isMobile: engine !== 'firefox', reducedMotion: 'reduce' });
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.addInitScript(() => {
    if (!localStorage.getItem('pbs_settings')) {
      localStorage.setItem('pbs_settings', JSON.stringify({ musicEnabled: false, soundEnabled: false, storyTypewriter: false }));
    }
    window.__offlineTestMessages = [];
    navigator.serviceWorker?.addEventListener('message', ({ data }) => {
      if (!['CACHE_STATE', 'SYNC_PLAN', 'SYNC_PROGRESS', 'SYNC_DONE'].includes(data?.type)) return;
      const { type, status, batchId, complete, applied, failed, fetchCount, digest } = data;
      window.__offlineTestMessages.push({ type, status, batchId, complete, applied, failed, fetchCount, digest });
      if (window.__offlineTestMessages.length > 50) window.__offlineTestMessages.shift();
    });
  });
  page = await context.newPage();
  trackPageErrors(page);
  await page.goto(origin + '/battle.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#menu-offline-entry').click();
  if (!await page.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration()))) {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.locator('#title-update').click();
  }
  await install(page, older.version);
  await page.goto(origin + '/battle.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#app-loading-overlay').waitFor({ state: 'hidden' });

  phase = 'baseline-download';
  console.log('Downloading earlier release', older.version, older.fileCount, older.totalBytes);
  report.originalDownload = await download(page);
  report.originalStorage = await downloaded(page, older);
  await snapshot(page, 'baseline-installed');

  phase = 'baseline-story';
  report.saveBeforeUpgrade = await startStory(page);
  assert.equal(report.saveBeforeUpgrade.name, 'Upgrade Run');
  assert.ok(Number.isInteger(report.saveBeforeUpgrade.seed), 'The baseline run has its own seed');
  await snapshot(page, 'baseline-campaign-saved');

  phase = 'candidate-activate';
  isBaseline = false;
  // An installed release waits for the new worker to verify its shell before taking control.
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    registration.update().catch(console.warn);
  });
  const handoffDeadline = Date.now() + 45000;
  while (Date.now() < handoffDeadline) {
    const handoff = await page.evaluate(async version => {
      const names = await caches.keys();
      if (!names.some(name => name.endsWith(`${version}-shell`))) return null;
      const registration = await navigator.serviceWorker.getRegistration();
      return registration?.waiting ? 'close' : registration?.active?.state === 'activated' && !registration.installing ? 'active' : null;
    }, newer.version).catch(() => null);
    if (handoff === 'close') {
      // The prior build has no safe-handoff protocol. Close its last controlled
      // page so activation happens naturally with the saved run still on device.
      await page.close();
      page = await context.newPage();
      trackPageErrors(page);
      await page.goto(origin + '/battle.html', { waitUntil: 'domcontentloaded' });
      break;
    }
    if (handoff === 'active') break;
    await delay(150);
  }
  await install(page, newer.version, { replaces: older.version });
  report.candidateNavigations = [];
  report.activatedBattleHash = await confirmPackageDocument(page, {
    file: candidateBattle, version: newer.version, replaces: older.version, navigations: report.candidateNavigations,
  });
  await page.locator('#app-loading-overlay').waitFor({ state: 'hidden' });
  report.saveAfterActivation = await save(page);
  assert.deepEqual(report.saveAfterActivation, report.saveBeforeUpgrade);
  await snapshot(page, 'updated-home');

  phase = 'candidate-download';
  console.log('Updating installed media', newer.version);
  report.deltaDownload = await download(page);
  report.updatedStorage = await downloaded(page, newer);
  assert.equal(report.updatedStorage.profile, report.originalStorage.profile);
  report.unchangedOptionalTransfers = transfers.filter(entry => entry.phase === phase &&
    current.has(entry.path) && previous.get(entry.path)?.h === current.get(entry.path)?.h).map(entry => entry.path);
  assert.deepEqual(report.unchangedOptionalTransfers, []);
  await snapshot(page, 'updated-pack');

  phase = 'offline-continue';
  if (engine === 'chromium') await context.setOffline(true);
  report.saveAfterContinue = await continueOffline(page);
  assert.deepEqual(report.saveAfterContinue, report.saveBeforeUpgrade);
  assert.deepEqual(report.errors, []);
  await snapshot(page, 'updated-campaign-offline');
  assert.equal(summarize('offline-continue').bytes, 0);
  if (values.rollback) {
    phase = 'rollback-activate';
    isBaseline = true;
    await context.setOffline(false);
    // A registration check alone only stages the older shell. Exercise the
    // same explicit handoff a player uses from Settings while their game is open.
    await page.evaluate(() => window.openOfflineSettings());
    await Promise.all([
      page.waitForEvent('framenavigated', { timeout: 45000, predicate: frame => frame === page.mainFrame()
        && new URL(frame.url()).searchParams.get('entry') === 'continue' }),
      page.getByRole('button', { name: 'Check for updates', exact: true }).click({ timeout: 45000 }),
    ]);
    await install(page, older.version, { replaces: newer.version });
    // These surfaces appear after Continue has loaded the Story data. Navigating
    // to the title before then aborts the retiring document's fetches in WebKit.
    await page.locator('#screen-story-city:visible, .story-narr-root:visible, [data-scene-cont]:visible, .story-tutorial-overlay:visible')
      .first().waitFor({ timeout: 45000 });
    report.saveAfterRollbackHandoff = await save(page);
    assert.deepEqual(report.saveAfterRollbackHandoff, report.saveBeforeUpgrade);
    report.rollbackNavigations = [];
    report.rollbackBattleHash = await confirmPackageDocument(page, {
      file: previous.get('battle.html'), version: older.version, replaces: newer.version, navigations: report.rollbackNavigations,
    });
    assert.deepEqual(await save(page), report.saveBeforeUpgrade);
    await snapshot(page, 'rollback-home');
    // A successful pack update removes superseded media. Restore the matching
    // pack for the older release while the download is still reachable.
    phase = 'rollback-download';
    await page.locator('#app-loading-overlay').waitFor({ state: 'hidden' });
    report.rollbackDownload = await download(page);
    report.rollbackStorage = await downloaded(page, older);
    assert.equal(report.rollbackStorage.profile, report.originalStorage.profile);
    phase = 'offline-rollback';
    if (engine === 'chromium') await context.setOffline(true);
    report.saveAfterRollback = await continueOffline(page);
    assert.deepEqual(report.saveAfterRollback, report.saveBeforeUpgrade);
    await page.close();
    page = await context.newPage();
    trackPageErrors(page);
    report.saveAfterOfflineReopen = await continueOffline(page);
    assert.deepEqual(report.saveAfterOfflineReopen, report.saveBeforeUpgrade);
    assert.equal(summarize('offline-rollback').bytes, 0);
    assert.deepEqual(report.errors, []);
    await snapshot(page, 'rollback-campaign-offline');
  }
  report.status = 'passed';
} catch (error) {
  report.status = 'failed';
  report.failure = error.stack;
  report.failedPhase = phase;
  if (page) {
    report.visibleAtFailure = await page.locator('body').innerText({ timeout: 1000 }).then(text => text.slice(-600)).catch(() => null);
    report.offlinePanelAtFailure = await page.locator('#offline-dl-panel').innerText({ timeout: 1000 }).catch(() => null);
    report.offlineMessagesAtFailure = await page.evaluate(() => window.__offlineTestMessages).catch(() => null);
    await snapshot(page, `failed-${phase}`).catch(() => {});
  }
  throw error;
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolveClose => server.close(resolveClose));
  report.transfers = Object.fromEntries(
    ['cold-title-check', 'offline-cold-arena', 'baseline-install', 'baseline-download', 'baseline-story',
      'candidate-activate', 'candidate-download', 'offline-continue',
      ...(values.rollback ? ['rollback-activate', 'rollback-download', 'offline-rollback'] : [])]
      .map(name => [name, summarize(name)])
  );
  report.candidateRequests = transfers.filter(entry => entry.phase.startsWith('candidate'));
  const media = transfers.filter(entry => entry.phase === 'candidate-download' && entry.path !== 'sw.js');
  report.mediaDelta = { requests: media.length, bytes: media.reduce((n, entry) => n + entry.bytes, 0) };
  report.offlineNetworkAttempts = offlineNetworkAttempts;
  await writeFile(resolve(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(report.status, JSON.stringify(report.transfers));
}
