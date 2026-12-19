import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const out = process.env.BATTLE_PLAYTEST_OUT;
if (out) await mkdir(out, { recursive:true });
const browser = await chromium.launch({executablePath:process.env.BATTLE_TEST_CHROMIUM});
try {
    const ctx = await browser.newContext({ viewport:{width:390,height:844}, hasTouch:true,
        isMobile:true, reducedMotion:'reduce', serviceWorkers:'block' });
    await ctx.addInitScript(()=>{ window.__testHarness = true; });
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
    const page=await ctx.newPage(), errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(45000);
    page.setDefaultNavigationTimeout(120000);
    const shot=async label=>{
        if (label !== 'camp') {
            const encounter = page.locator('#story-catch-stage-host .storyfx-mon');
            await encounter.waitFor();
            await encounter.evaluate(async img => { await img.decode(); });
            await page.waitForFunction(()=>!document.querySelector('#story-catch-stage-host .storyfx-mon.enter'));
        }
        if(out) await page.screenshot({path:out+'/crossing-'+label+'.png', animations:'disabled'});
    };
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__testReady);
    await page.evaluate(async()=>{ await window.__testReady; });
    await page.locator('#app-loading-overlay').waitFor({state:'hidden',timeout:85000});
    // A won starter duel. From here the normal road, catch and camp dispatchers run.
    const preview=await page.evaluate(()=>{
        const t=window.__storyTest;
        const index=t.STORY_EVENTS_RAW.findIndex(r=>r[0]===1);
        Object.assign(t.sm,{active:true,eventIndex:index,runSeed:42,storyDifficulty:'normal',
            settings:{enabledGens:[1,2]},fieldJourney:window.FieldJourney.start(42),version:window.__STORY_SAVE_VER,
            team:[{name:'Eevee',id:'a',build:window.makeBuild('Eevee'),starter:true}],badges:0,
            balls:{poke:5,great:1,master:1,ultra:0},inventory:{},pcBox:[],scenesShown:{},storyChoices:{},
            citiesArrived:{},routeShown:{},storyEventsFired:{},trainerAssignments:{},flags:{},catchTutorialDone:false,
            campByEventIdx:{},wanderByEventIdx:{},_strngState:12345});
        const text=t.nextStoryStop('postVictory')?.text;
        const cursor=t.sm._strngState;
        t.enterBattleEvent(t.STORY_EVENTS_RAW[index]);
        return [text,cursor];
    });
    assert.deepEqual(preview,['Breakwater Road',12345]);
    const act=async id=>page.locator('[data-field-action="'+id+'"]').tap();
    await act('investigate');
    await act('lamp');
    await act('assist');
    await act('escort');
    const screen=page.locator('#screen-story-catch');
    const poke=screen.locator('[data-ball-type="poke"]');
    await poke.waitFor();
    assert.equal(await screen.locator('[data-ball-type]:visible').count(),1);
    assert.equal(await page.locator('.story-tutorial-overlay:visible').count(),0);
    assert.match(await screen.innerText(),/guaranteed/i);
    await shot('first-catch');
    await poke.tap();
    await screen.locator('[data-catch-continue]').tap();
    await page.locator('#story-catch-run-btn:visible').waitFor();
    assert.match(await screen.innerText(),/Camp/);
    await shot('next-camp');
    await page.locator('#story-catch-run-btn').tap();
    await page.locator('.camp-lead-line').waitFor();
    assert.match(await page.locator('.camp-lead-line').innerText(),/Iona/);
    await shot('camp');
    assert.deepEqual(await page.evaluate(()=>{
        const s=window.__storyTest.sm;
        return [s.catchTutorialDone,s.balls.poke,s.balls.master,s.team.length,s.storyChoices['road.discovery.1']];
    }),[true,5,1,2,'help']);
    assert.deepEqual(errors,[]);
    console.log('After the rival, Breakwater preview, rescue, guaranteed catch, second wild and camp matched the actual stops.');
} finally { await browser.close(); }
