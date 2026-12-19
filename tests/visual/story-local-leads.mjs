import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const url = new URL(process.env.BATTLE_TEST_URL || 'http://localhost:5173/battle.html');
const out = process.env.BATTLE_PLAYTEST_OUT;
if (out) await mkdir(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.BATTLE_TEST_CHROMIUM });
try {
    const ctx = await browser.newContext({ viewport:{width:814,height:688}, hasTouch:true,
        isMobile:true, reducedMotion:'reduce', serviceWorkers:'block' });
    await ctx.addInitScript(()=>{ window.__testHarness = true; });
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
    const page=await ctx.newPage(), errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(120000);
    const shot=async label=>{ if(out) await page.screenshot({path:out+'/flintreach-'+label+'.png', animations:'disabled'}); };
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__testReady);
    await page.evaluate(async()=>{ await window.__testReady; });
    await page.locator('#app-loading-overlay').waitFor({state:'hidden',timeout:85000});
    // A previous visit to Bell Quarry and the culvert, plus a recorded chapter.
    await page.evaluate(()=>{
        const t=window.__storyTest;
        const idx=t.STORY_EVENTS_RAW.findIndex(r=>r[2]==='City1');
        const gym=t.STORY_EVENTS_RAW.find(r=>r[2]==='Gym Leader 1');
        const lead={name:'Zubat',id:'wings',build:{a:'Inner Focus',n:'Hardy',m:['Bite','Astonish'],_isShiny:false}};
        Object.assign(t.sm,{active:true,eventIndex:idx,runSeed:42,storyDifficulty:'normal',
            settings:{enabledGens:[1,2,3,4,5,6]},version:window.__STORY_SAVE_VER,
            trainerProfile:{name:'Traveler',sprite:'Youngster'},team:[lead],badges:0,gold:3000,
            balls:{poke:5},inventory:{},pcBox:[],scenesShown:{'what-is-a-gym':true},
            storyChoices:{'road.discovery.1':'scout','adventure.chapter-1':'listen'},
            citiesArrived:{1:true},storyCityVisit:1,facilityIntros:{mart:true,center:true},
            drownedLine:window.DrownedLine.restore(null,42,1),
            trainerAssignments:{[gym[0]]:'Olympia'},storyEventsFired:{},flags:{},errands:{},gymCleared:{},
            fieldJourney:window.FieldJourney.arrive({fieldJourney:window.FieldJourney.start(42)},1,'scout',{aligned:false},lead),
            campByEventIdx:{},wanderByEventIdx:{},_strngState:12345});
        window.StoryMode.enterCity();
    });
    const city=page.locator('#screen-story-city');
    const go=async view=>city.locator('[data-place-view="'+view+'"]').tap();
    const back=city.locator('#scene-back');
    const state=()=>page.evaluate(()=>{
        const s=window.__storyTest.sm;
        return [s.eventIndex,s._strngState,s.inventory,s.gold,s.team,s.storyChoices,s.drownedLine];
    });
    const start=await state();
    await go('town');
    await go('stories');
    await city.locator('.chapter-landscape').evaluate(img=>img.decode());
    const stories=city.locator('#town-stories');
    assert.match(await stories.innerText(),/The Empty Circle/);
    assert.match(await stories.innerText(),/Bell Quarry/);
    assert.match(await stories.innerText(),/culvert/);
    assert.doesNotMatch(await stories.innerText(),/Gym|Practice|Scout report|Mentor|Tutor/i);
    await shot('stories');
    await back.tap();
    assert.match(await city.locator('#scene-story-lead').innerText(),/Compare records/);
    await go('prep');
    const prep=city.locator('#town-prep');
    const copy=await prep.innerText();
    assert.match(copy,/Olympia/);
    assert.match(copy,/Zubat already knows Bite/);
    assert.match(copy,/Practice a move matchup/);
    assert.doesNotMatch(copy,/Drowned|Empty Circle|culvert/);
    await shot('prep');
    await back.tap();
    await go('stories');
    for (const [width,height] of [[320,568],[568,260],[390,844]]){
        await page.setViewportSize({width,height});
        assert.ok(await city.locator('#story-city-actions').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await shot('stories-'+width);
    }
    await back.tap();
    await back.tap();
    assert.equal(await city.getAttribute('data-view'),'main');
    assert.deepEqual(await state(),start);
    assert.deepEqual(errors,[]);
    console.log('Flintreach saved chapter, quarry, scout and Olympia checks passed at four sizes with no change to progression or RNG.');
} finally { await browser.close(); }
