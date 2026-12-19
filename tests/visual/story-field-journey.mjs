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
    await ctx.addInitScript(() => { window.__testHarness = true; });
    await ctx.route('**/*', r => new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(45000);
    page.setDefaultNavigationTimeout(180000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url.href, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.__testReady);
    await page.evaluate(async () => { await window.__testReady; });
    assert.ok(await page.evaluate(() => !!window.FieldJourney), 'Field journey loaded');
    await page.locator('#app-loading-text').waitFor({state:'hidden'});
    const capture = async name => out && page.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
    const root = page.locator('.field-road');
    const action = id => root.locator('[data-field-action="'+id+'"]');
    const act = async id => {await action(id).tap();};
    const walk = async (city, fresh = false) => page.evaluate(({city,fresh}) => {
        const story = window.__storyTest;
        const rows = story.STORY_EVENTS_RAW;
        const eventIndex = rows.findIndex(row => row[0] === [null,1,7,14,12,26,33,39,48,56][city]);
        if (fresh) {
            story.sm = {...story.sm,active:true,runSeed:42,storyDifficulty:'normal',settings:{enabledGens:[1,2]},
                fieldJourney:window.FieldJourney.start(42),version:window.__STORY_SAVE_VER,
                storyChoices:{},citiesArrived:{},routeShown:{},team:[{name:'Eevee',id:'a',build:window.makeBuild('Eevee')}],
                balls:{poke:2,master:1},inventory:{potion:0},pcBox:[],scenesShown:{},wanderByEventIdx:{},_strngState:12345};
        }
        story.sm.eventIndex=eventIndex;
        if(city===9) story.sm.roamingLegendary={pending:{name:'Suicune',slot:'gym8'},encountered:{}};
        window.fieldCount=0;
        return story.maybeShowRouteInterstitial(rows[eventIndex],()=>{window.fieldCount++;});
    },{city,fresh});
    const state = () => page.evaluate(()=>JSON.parse(localStorage.getItem('pbs_story_save')));
    assert.equal(await walk(1,true),true);
    await capture('coast');
    assert.ok(await action('lamp').evaluate(el=>!getComputedStyle(el).fontFamily.toLowerCase().includes('press start')));
    await act('pipe');
    await act('follow');
    await page.keyboard.press('Escape');
    await act('back');
    await act('lamp');
    await capture('shutter');
    await act('aim-2');
    assert.match(await root.innerText(),/wet stone/);
    const beforeCrossing = await state();
    assert.equal(beforeCrossing.fieldJourney.approach.aim,2);
    assert.equal(beforeCrossing.storyChoices['road.discovery.1'],undefined);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.__testReady);
    await page.evaluate(async () => { await window.__testReady; });
    await page.evaluate(run => {
        window.__storyTest.sm = {...run, fieldJourney:window.FieldJourney.restore(run.fieldJourney)};
    },beforeCrossing);
    assert.equal(await walk(1),true);
    assert.match(await root.innerText(),/wet stone/);
    await act('assist');
    await capture('signal-found');
    await act('help');
    await page.evaluate(()=>{window.__storyExternalSave=true;});
    await act('commit');
    assert.match(await root.innerText(),/save|reload/i);
    assert.deepEqual(await page.evaluate(()=>[window.__storyTest.sm.balls.poke,window.fieldCount]),[2,0]);
    await page.evaluate(()=>{window.__storyExternalSave=false;});
    await act('commit');
    const first = await state();
    assert.equal(first.balls.poke,3);
    assert.equal(first.inventory.potion,1);
    assert.equal(first.storyChoices['road.discovery.1'],'help');
    assert.equal(first.fieldJourney.approach,undefined);
    assert.equal(first._strngState,12345);
    assert.equal(await walk(1),false);
    assert.equal((await state()).balls.poke,3);
    for(const city of [2,3,4,5,6,7,8,9]){
        if(city===5) await page.setViewportSize({width:568,height:260});
        if(city===6) await page.setViewportSize({width:1280,height:800});
        assert.equal(await walk(city),true);
        await root.waitFor();
        await capture('road-'+city);
        assert.equal(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        if (city===5) assert.ok(await action('pass').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight-10),
            'Both travel choices fit in short landscape');
        const detours = {
            2:['lower','scout'],3:['pods','help'],4:['brush','scout'],5:['listen','board','help'],
            6:['gate','scout'],7:['voice','help'],8:['reflect','scout'],9:['help'],
        };
        await act('inspect');
        for(const id of detours[city]) await act(id);
        assert.ok(await action('commit').isVisible());
        await act('back');
        if(city===9){
            await act('trail');
            await act('track-correct');
            await capture('tracks');
            await act('resume');
        }
        await act('pass');
        assert.equal(await page.evaluate(()=>window.fieldCount),1);
    }
    const last=await state();
    assert.equal(last.fieldJourney.trail.located,true);
    assert.equal(last._strngState,12345);
    assert.equal(last.storyChoices['road.discovery.9'],'pass');
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(() => {
        const story = window.__storyTest;
        const eventIndex = story.STORY_EVENTS_RAW.findIndex(row => row[2] === 'City1');
        const gym = story.STORY_EVENTS_RAW.find(row => row[2] === 'Gym Leader 1');
        Object.assign(story.sm, {eventIndex, badges:0, trainerAssignments:{[gym[0]]:'Brock'},
            trainerProfile:{name:'Traveler',sprite:'Youngster'}, storyEventsFired:{}, citiesArrived:{},
            campByEventIdx:{},gymCleared:{},errands:{},gold:3000,roamingLegendary:null});
        window.StoryMode.enterCity();
    });
    await page.locator('[data-arrival-dismiss]:visible').tap();
    const okay = page.locator('#modal-game-alert:visible').getByRole('button',{name:'OK'});
    for(let i=0;i<5 && await okay.isVisible();i++) await okay.tap();
    await page.locator('.field-return').tap();
    await act('rub');
    await act('record');
    assert.equal((await state()).fieldJourney.visits[1].returned,true);
    await page.locator('.field-return').tap();
    assert.equal(await action('rub').count(),0);
    await act('town');
    await page.locator('.field-lesson').tap();
    await capture('move-lesson');
    await act('guess-0');
    assert.match(await root.innerText(),/damage/i);
    await act('town');
    assert.equal((await state()).balls.poke,3);
    await page.evaluate(() => {
        const run = window.__storyTest.sm;
        run.team[0].name='Vaporeon';
        run.eventIndex = window.__storyTest.STORY_EVENTS_RAW.findIndex(row => row[1] === 'Hall of Fame');
        window.__storyTest.showFieldHall();
    });
    await page.locator('.story-hof-inscription').waitFor();
    assert.match(await page.locator('.story-hof-inscription').innerText(),/Vaporeon.*Two taps/);
    assert.deepEqual(errors,[]);
    console.log('Nine departures and investigations, reload, denied save, RNG, trail, return, lesson and Hall memory passed.');
} finally { await browser.close(); }
