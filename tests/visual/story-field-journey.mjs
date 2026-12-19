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
    const capture = async name => {
        await page.locator('.field-landscape').evaluate(image=>image.decode());
        if(out)await page.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
    };
    const root = page.locator('.field-road');
    const action = id => root.locator('[data-field-action="'+id+'"]');
    const act = async id => {await action(id).tap();};
    const fits = async id => assert.ok(await action(id).evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.height>=44 && r.top>=0 && r.bottom<=innerHeight+1 && r.left>=0 && r.right<=innerWidth+1 &&
            el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }),id+' fits and receives touch');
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
    assert.equal(await root.locator('.overworld').count(),0);
    assert.equal(await action('lamp').count(),0);
    assert.ok(await action('investigate').evaluate(el=>el.classList.contains('field-primary')));
    for (const [width,height] of [[320,568],[568,260],[820,1180],[1280,790],[390,844]]){
        await page.setViewportSize({width,height});
        await capture('coast-'+width);
        for(const id of ['investigate','pass','walk'])await fits(id);
    }
    await act('walk');
    await root.locator('.walk-canvas').waitFor();
    await capture('walk');
    await act('leave-walk');
    assert.equal(await root.locator('.overworld').count(),0);
    assert.equal(await page.evaluate(()=>window.fieldCount),0);
    await act('investigate');
    await capture('washout');
    assert.ok(await action('lamp').evaluate(el=>!getComputedStyle(el).fontFamily.toLowerCase().includes('press start')));
    await act('pipe');
    await act('follow');
    await page.keyboard.press('Escape');
    await act('back');
    await act('investigate');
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
    assert.match(await action('escort').innerText(),/Poké Ball/);
    await page.evaluate(()=>{window.__storyExternalSave=true;});
    await act('escort');
    assert.match(await root.innerText(),/save|reload/i);
    assert.deepEqual(await page.evaluate(()=>[window.__storyTest.sm.balls.poke,window.fieldCount]),[2,0]);
    await page.evaluate(()=>{window.__storyExternalSave=false;});
    await act('escort');
    const first = await state();
    assert.equal(first.balls.poke,3);
    assert.equal(first.inventory.potion,1);
    assert.equal(first.team[0].bonds.devotion,2,'a single step toward the Camp bond for the rescue');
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
        await fits('pass');
        await fits('inspect');
        await fits('walk');
        if(city===9)await fits('trail');
        if([3,5,7,9].includes(city)){
            const previous=page.viewportSize();
            await page.setViewportSize({width:568,height:260});
            await capture('road-'+city+'-short');
            for(const id of ['pass','inspect','walk'])await fits(id);
            if(city===9)await fits('trail');
            await page.setViewportSize(previous);
        }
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
    const townStop = async (selector,view)=>{
        if(!await page.locator(selector).isVisible()){
            if(await page.locator('#scene-town').isVisible())await page.locator('#scene-town').tap();
            const destination=page.locator('[data-place-view="'+view+'"]');
            if(!await destination.isVisible())await page.locator('#scene-back').tap();
            await destination.tap();
        }
        assert.equal(await page.locator('#screen-story-city').getAttribute('data-view'),view);
        await page.locator(selector).tap();
    };
    await townStop('.field-return','stories');
    await act('rub');
    await act('record');
    assert.equal((await state()).fieldJourney.visits[1].returned,true);
    assert.match(await page.locator('.field-return').innerText(),/Mineshaft Pass/);
    await townStop('.field-return','stories');
    assert.equal(await action('rub').count(),0);
    await act('town');
    await townStop('.field-lesson','prep');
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
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__testReady);
    await page.evaluate(async()=>{
        await window.__testReady;
        const story=window.__storyTest;
        story.sm={...story.sm,active:true,runSeed:42,storyDifficulty:'normal',settings:{enabledGens:[1,2]},
            fieldJourney:window.FieldJourney.start(42),version:window.__STORY_SAVE_VER,
            storyChoices:{},citiesArrived:{},routeShown:{},team:[
                {name:'Eevee',id:'lead',build:{...window.makeBuild('Eevee'),m:['Tackle']}},
                {name:'Charmeleon',nickname:'Cinder',id:'helper',build:{...window.makeBuild('Charmeleon'),m:['Ember']}}],
            balls:{poke:2,master:1},inventory:{},pcBox:[],scenesShown:{},wanderByEventIdx:{},_strngState:12345};
    });
    await page.setViewportSize({width:390,height:844});
    assert.equal(await walk(1),true);
    await act('investigate');
    assert.match(await action('partner').innerText(),/Cinder.*Ember/);
    await capture('offer-move');
    await act('partner');
    assert.match(await root.innerText(),/Cinder used Ember/);
    await root.locator('.field-companion').evaluate(img=>img.decode());
    assert.ok(await root.locator('.field-signal').isVisible());
    assert.equal((await state()).fieldJourney.approach.move,'Ember');
    assert.match(await action('escort').innerText(),/Devotion \+1/);
    await capture('partner-rescue');
    await page.evaluate(()=>window.__storyExternalSave=true);
    await act('escort');
    assert.equal(await page.evaluate(()=>window.__storyTest.sm.team[1].bonds?.devotion),undefined);
    await page.evaluate(()=>window.__storyExternalSave=false);
    await act('escort');
    const earned=await state();
    assert.equal(earned.fieldJourney.visits[1].move,'Ember');
    assert.equal(earned.fieldJourney.visits[1].partner,'helper');
    assert.equal(earned.team[1].bonds.devotion,2);
    assert.ok(!earned.team[0].bonds);
    assert.equal(earned._strngState,12345);
    assert.deepEqual(errors,[]);
    console.log('Nine departures and investigations, reload, denied save, RNG, trail, return, lesson and Hall memory passed.');
} finally { await browser.close(); }
