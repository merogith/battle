import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const target = new URL(process.env.BATTLE_TEST_URL || 'http://127.0.0.1:5254/dist/battle.html');
assert.ok(['localhost', '127.0.0.1'].includes(target.hostname));
target.searchParams.set('testmega', '1');
const laps = Number(process.env.STORY_PROBE_LAPS || 16);
assert.ok(Number.isInteger(laps) && laps > 1 && laps <= 250);
const cpuRate = Number(process.env.STORY_PROBE_CPU_RATE || 1);
assert.ok(Number.isFinite(cpuRate) && cpuRate >= 1 && cpuRate <= 8);
const browser = await chromium.launch({ executablePath: process.env.BATTLE_TEST_CHROMIUM });
const [width,height] = (process.env.STORY_PROBE_VIEWPORT || '390x844').split('x').map(Number);
const evidence = { browser: browser.version(), viewport: `${width}x${height}`, laps, cpuRate, errors: [], samples: [], focus: [] };
try {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true,
    reducedMotion: 'no-preference', serviceWorkers: 'block' });
  await ctx.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => evidence.errors.push(error.message));
  const client = await ctx.newCDPSession(page);
  if (cpuRate > 1) await client.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
  await page.addInitScript(() => {
    const probe = window.venueProbe = { lap: null, clicks: [], tasks: [] };
    document.addEventListener('click', event => {
      if (!event.isTrusted || probe.lap === null) return;
      const lap = probe.lap, start = event.timeStamp;
      requestAnimationFrame(() => requestAnimationFrame(now => probe.clicks.push([lap, now - start])));
    }, true);
    new PerformanceObserver(list => {
      if (probe.lap !== null) for (const entry of list.getEntries()) probe.tasks.push([probe.lap, entry.duration]);
    }).observe({type: 'longtask', buffered: false});
  });
  if (process.env.STORY_PROBE_REUSE_THEME === '1' || process.env.STORY_PROBE_TRACE_THEME === '1') {
    await page.addInitScript(reuse => {
      const matchMedia = window.matchMedia.bind(window);
      const seen = window.venueThemeQueries = [];
      let cached;
      window.matchMedia = query => {
        if (query !== '(prefers-color-scheme: dark)') return matchMedia(query);
        if (reuse && cached) return cached;
        const media = matchMedia(query);
        seen.push(new WeakRef(media));
        if (reuse) cached = media;
        return media;
      };
    },process.env.STORY_PROBE_REUSE_THEME === '1');
  }
  await page.goto(target.href, { waitUntil: 'domcontentloaded' });
  await page.locator('#app-loading-overlay').waitFor({state:'hidden'});
  const city = page.locator('#screen-story-city');
  await city.waitFor();
  await client.send('Performance.enable');
  const tick = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const dismissTutorials = async () => {
    const dismiss = page.locator('.story-tutorial-overlay .story-tutorial-continue:visible, [data-narr-continue="1"]:visible, #modal-game-alert:not(.hidden) button:visible').last();
    for (let i=0; i<12 && await dismiss.isVisible(); i++) await dismiss.click();
  };
  const venues = {mart:'shop',center:'pokemoncenter',tutor:'tutor',evtrainer:'evtrainer'};
  const cycle = async (lap, keyboard = false) => {
    await page.evaluate(lap => { window.venueProbe.lap = lap; },lap);
    for (const [key,screen] of Object.entries(venues)) {
      await dismissTutorials();
      const opener = city.locator('button[data-action-key="' + key + '"]');
      const open = async control => keyboard ? control.press('Enter') : control.tap();
      await open(opener);
      const area = page.locator('#screen-story-' + screen);
      await area.waitFor();
      await tick();
      await dismissTutorials();
      if (key === 'tutor') {
        const filters = area.getByRole('button',{name:/^Filters/});
        if (await filters.isVisible()) {
          await open(filters);
          await open(filters);
        }
      }
      await open(area.locator('.story-shop-back-btn').first());
      await city.waitFor();
      await tick();
      if (keyboard) {
        const focus = await opener.evaluate(el => ({
          venue: el.dataset.actionKey, returned: document.activeElement === el,
          focus: document.activeElement?.id || document.activeElement?.outerHTML.split('>').shift().slice(0,130)
        }));
        if (process.env.STORY_PROBE_FOCUS === '1') {
          let tabs = 0;
          while (tabs < 90 && !await opener.evaluate(el => el === document.activeElement)) {
            await page.keyboard.press('Tab');
            tabs++;
          }
          focus.tabPresses = tabs;
          focus.reached = await opener.evaluate(el => el === document.activeElement);
        }
        evidence.focus.push(focus);
      }
    }
  };
  async function measure(lap) {
    await client.send('HeapProfiler.collectGarbage');
    const counts = await client.send('Memory.getDOMCounters');
    const metrics = Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map(m => [m.name,m.value]));
    const detached = {};
    await client.send('DOM.enable');
    try {
      for (const item of (await client.send('DOM.getDetachedDomNodes')).detachedNodes) {
        const root = item.treeNode;
        const attrs = root.attributes || [];
        const key = [root.nodeName, ...['id','class','src'].map(attr => {
          const index = attrs.indexOf(attr);
          return index < 0 ? '' : attrs[index+1].slice(0,90);
        })].filter(Boolean).join(' ');
        detached[key] = (detached[key] || 0) + 1;
      }
    } finally {
      // Release the inspector's references before the next collection sample.
      await client.send('DOM.disable');
    }
    const theme = (await client.send('Runtime.evaluate', { expression:
      'window.venueThemeQueries?.map(ref => ref.deref()).filter(Boolean).reduce((n,query) => n + (getEventListeners(query).change || []).length,0)',
      includeCommandLineAPI: true, returnByValue: true })).result.value;
    evidence.samples.push({lap,detached,theme,usedHeapMiB:+(metrics.JSHeapUsedSize/1048576).toFixed(2), ...counts,
      connectedNodes: await page.evaluate(() => document.querySelectorAll('*').length)});
  }
  await dismissTutorials();
  if (process.env.STORY_PROBE_PARTICLES === 'off') {
    await page.evaluate(() => {
      settings.ambientParticles = false;
      window._syncFacilityAmbient('screen-story-city');
    });
  }
  await cycle(null);
  await cycle(null, true);
  evidence.settings = await page.evaluate(() => ({
    animations:settings.animations, ambientParticles:settings.ambientParticles,
    music:settings.musicEnabled, sound:settings.soundEnabled, battleSpeed:settings.battleSpeed,
    userAgent:navigator.userAgent
  }));
  await measure(0);
  const start = Date.now();
  for (let lap=1; lap<=laps; lap++) {
    await cycle(lap);
    if (lap % 4 === 0 || lap === laps) await measure(lap);
    if (lap % 4 === 0) console.log('Completed lap', lap, evidence.samples.at(-1));
  }
  await tick();
  evidence.elapsedSeconds = +((Date.now()-start)/1000).toFixed(1);
  await page.evaluate(() => { window.venueProbe.lap = null; });
  await page.waitForTimeout(15000);
  await measure('idle15s');
  const timings = await page.evaluate(() => window.venueProbe);
  function interval(startLap,endLap) {
    const select = arr => arr.filter(([lap])=>lap>=startLap && lap<=endLap).map(([,value])=>value).sort((a,b)=>a-b);
    const clicks = select(timings.clicks), tasks=select(timings.tasks);
    const pick = pct => Math.round(clicks[Math.ceil(clicks.length*pct)-1]);
    return {startLap,endLap,clicks:clicks.length,medianMs:pick(.5),p95Ms:pick(.95),maxMs:pick(1),
      longTasks:tasks.length,longestTaskMs:tasks.at(-1) || 0};
  }
  evidence.timings = Array.from({length:Math.ceil(laps/4)},(_,i)=>interval(1+i*4,Math.min(laps,4+i*4)));
  console.log(JSON.stringify(evidence,null,2));
  if (process.env.STORY_PROBE_RESULT) await writeFile(process.env.STORY_PROBE_RESULT,JSON.stringify(evidence,null,2)+'\n');
  assert.deepEqual(evidence.errors, []);
} finally { await browser.close(); }
