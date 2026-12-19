import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';

const base=new URL(process.env.BATTLE_TEST_URL||'http://127.0.0.1:5173/battle.html');
const out=process.env.BATTLE_PLAYTEST_OUT;
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.BATTLE_TEST_CHROMIUM});
try {
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
        reducedMotion:'reduce',serviceWorkers:'block'});
    await ctx.addInitScript(()=>{window.__testHarness=true;});
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
    page.setDefaultNavigationTimeout(120000);
    page.setDefaultTimeout(7500);
    const shot=async label=>{
        if(out)await page.screenshot({path:out+'/mail-'+label+'.png',animations:'disabled'});
    };
    await page.goto(base.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__testReady,null,{timeout:85000});
    await page.evaluate(async()=>{await window.__testReady;});
    await page.locator('#app-loading-overlay').waitFor({state:'hidden',timeout:85000});
    const town=page.locator('#screen-story-city'),road=page.locator('.field-road'),scene=page.locator('.mail-scene');
    const cmd=k=>scene.locator('[data-mail="'+k+'"]');
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('pbs_story_save')).nightMail);
    const snapshot=()=>page.evaluate(()=>{
        const s=window.__storyTest.sm;
        return [s.eventIndex,s._strngState,s.balls,s.gold,s.badges,s.storyChoices,s.team.map(t=>t.id)];
    });
    const check=async (button,label)=>{
        const failure=await button.evaluate(el=>{
            const r=el.getBoundingClientRect();
            const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
            if(r.height<43||r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1||!el.contains(top))
                return [el.outerHTML.slice(0,160),r.toJSON(),top?.outerHTML.slice(0,140)];
        });
        if(failure)await shot('bad-'+label);
        assert.equal(failure,undefined,label+' '+JSON.stringify(failure));
    };
    const stop=async id=>{
        const blocker=await page.evaluate(id=>{
            const st=window.__storyTest,rows=st.STORY_EVENTS_RAW,s=st.sm;
            if(id===0)Object.assign(s,{active:true,runSeed:42,storyDifficulty:'normal',settings:{...s.settings,enabledGens:[1,2]},
                fieldJourney:window.FieldJourney.start(42),version:window.__STORY_SAVE_VER,
                storyChoices:{},citiesArrived:{},routeShown:{},team:[{id:'p1',name:'Eevee',nickname:'Mica',build:window.makeBuild('Eevee')}],
                balls:{poke:2,master:1,great:0},inventory:{},pcBox:[],scenesShown:{'city0-coldopen':true,welcome:true,'what-is-a-gym':true},
                wanderByEventIdx:{},_strngState:12345,trainerAssignments:{},flags:{},storyEventsFired:{},profUsed:{0:true},
                trainerProfile:{name:'Traveler',sprite:'Youngster'},campByEventIdx:{},gymCleared:{},errands:{},gold:3000});
            const city=Math.ceil(id/2);
            if(id%2){
                s.eventIndex=rows.findIndex(r=>r[0]===[null,1,7,14,12,26,33,39,48,56][city]);
                if(city===9)s.roamingLegendary={pending:{name:'Suicune',slot:'gym8'},encountered:{}};
                return st.maybeShowRouteInterstitial(rows[s.eventIndex],()=>{});
            }
            s.eventIndex=rows.findIndex(r=>r[1]==='City'&&r[2]==='City'+city);
            s.badges=Math.min(8,Math.max(0,city-1));
            s.storyCityVisit=city;
            s.citiesArrived[city]=true;
            window.StoryMode.enterCity();
            return true;
        },id);
        assert.ok(blocker);
        if(id%2)return;
        const diviner=page.getByRole('dialog',{name:'Wandering Diviner'});
        if(await diviner.isVisible())await diviner.locator('.story-tutorial-continue').click();
        const okay=page.locator('#modal-game-alert:visible button:visible').first();
        for(let i=0;i<5 && await okay.isVisible();i++)await okay.click();
    };
    for(let id=0;id<19;id++){
        await stop(id);
        const host=id%2?road:town,pin=host.locator('[data-mail-pin="'+id+'"]');
        const main=id%2?road.locator('[data-field-action="pass"]'):town.locator('.story-city-objective');
        await pin.waitFor({state:'attached'});
        if(id<=1)for(const [width,height] of [[320,568],[568,260],[1280,790],[390,844]]){
            await page.setViewportSize({width,height});
            await shot('approach-'+id+'-'+width);
            await check(main,'main-'+id+'-'+width);
            if(height>300||id===1)await check(pin,'pin-'+id+'-'+width);
        }
        await check(main,'main-'+id);
        const before=await snapshot();
        await pin.tap();
        await scene.waitFor();
        if(id===0){
            await page.evaluate(()=>window.__storyExternalSave=true);
            await scene.locator('.mail-choices button').first().tap();
            assert.match(await scene.locator('.mail-error').innerText(),/reload|save/i);
            assert.ok(await page.evaluate(()=>!window.__storyTest.sm.nightMail?.entries.length));
            await page.evaluate(()=>window.__storyExternalSave=false);
            await scene.locator('.mail-choices button').first().tap();
            const partial=await saved();
            assert.equal(partial.entries[0].path.length,1);
            await page.keyboard.press('Escape');
            await scene.waitFor({state:'hidden'});
            await pin.tap();
            await cmd('undo').tap();
            assert.equal((await saved()).entries.length,0);
        }
        const controls=scene.locator('.mail-choices button');
        if(id!==0)assert.ok(await scene.locator('.mail-earned').count(),'earned choice at '+id);
        for(let i=0;i<=6;i++){
            assert.ok(await scene.locator('svg').isVisible());
            assert.ok(!(await scene.locator('.mail-error').innerText()));
            if(i===0||await cmd('return').count())await shot('stop-'+id+'-'+i);
            if(id===0&&i===1||id===10&&i===0||id===18&&i===1)for(const [width,height] of [[320,568],[568,260],[1280,790],[390,844]]){
                await page.setViewportSize({width,height});
                await shot('detail-'+id+'-'+width);
                assert.ok(await scene.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
                await check(controls.first(),'first-'+id+'-'+width);
            }
            if(await cmd('return').count())break;
            if(id===18&&i===1)await cmd('song').tap();
            else if(i===0&&id>0&&id%2)await scene.locator('.mail-earned').first().tap();
            else await controls.first().tap();
        }
        if(id===1||id===2){
            await cmd('follow').tap();
            assert.ok(await host.locator('[data-walk="?"]').isVisible());
            assert.match(await host.locator('.walk-hint').innerText(),id===1?/sea wall/:/time clock/);
            assert.equal(await page.evaluate(()=>window.Overworld.count(window.__storyTest.sm.overworld)),1);
            if(id===1)await road.locator('[data-field-action="leave-walk"]').tap();
            else {
                await town.locator('#scene-back').tap();
                await town.locator('#scene-back').tap();
            }
        }else await cmd('return').tap();
        assert.equal(await pin.count(),0);
        assert.deepEqual(await snapshot(),before);
        const entry=(await saved()).entries[id];
        console.log(id,entry.done,entry.path.join(' '));
        assert.ok(entry.done);
        if(id===0||id===18){
            await town.locator('#scene-town').tap();
            await town.locator('[data-place-view="walk"]').tap();
            if(id===0){
                await town.locator('.walk-title').tap();
                await town.locator('[data-walk="trail"]').tap();
                await town.locator('[data-walk="?"]').tap();
                await town.locator('.overworld[aria-busy=true]').waitFor({state:'hidden'});
                assert.ok(await town.locator('.walk-log').isVisible());
            }else{
                assert.equal(entry.done,'song');
                await town.locator('.walk-travel').selectOption('0');
                await town.locator('[data-walk="mail"]').tap();
                assert.ok(await cmd('return').isVisible());
                await cmd('close').tap();
            }
            await town.locator('#scene-back').tap();
            await town.locator('#scene-back').tap();
        }
        if(id%2)await main.tap();
    }
    const recap=await page.evaluate(()=>window.__storyTest.journalRenderHTML());
    assert.match(recap,/Night mail/);
    assert.match(recap,/badge over/);
    const previous=await saved();
    // Resume at the capstone decision, exercising the real load path and
    // meta write without having to play all the preceding trainer battles.
    await page.evaluate(()=>{
        const s=window.StoryMode.state;
        s.storyChoices['main.loop.remember']='forget';
        s.loopChoiceCommittedAt=Date.now();
        window.StoryMode.upgrades.save();
    });
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__testReady,null,{timeout:85000});
    await page.evaluate(async()=>{await window.__testReady;await window.StoryMode.continueRun();});
    await page.waitForFunction(()=>window.StoryMode.state.nightMail?.entries.length===19);
    assert.deepEqual(await page.evaluate(()=>window.StoryMode.state.nightMail),previous);
    assert.deepEqual(await page.evaluate(()=>{
        const meta=JSON.parse(localStorage.getItem('pbs_story_meta'));
        const s=window.StoryMode.state;
        return [s.storyChoices['main.loop.remember'],window.NightMail.trace(s.nightMail),meta.lastLoopChoice,meta.nightMailEcho];
    }),['forget','song','forget','song']);
    const meta=await page.evaluate(()=>localStorage.getItem('pbs_story_meta'));
    const replay=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
        reducedMotion:'reduce',serviceWorkers:'block'});
    await replay.addInitScript(savedMeta=>localStorage.setItem('pbs_story_meta',savedMeta),meta);
    await replay.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    const fresh=await replay.newPage();
    fresh.on('pageerror',e=>errors.push(e.message));
    await fresh.goto(base.href,{waitUntil:'domcontentloaded',timeout:85000});
    await fresh.locator('#app-loading-overlay').waitFor({state:'hidden',timeout:85000});
    await fresh.locator('#screen-menu').getByRole('button',{name:/Story Mode/}).tap();
    await fresh.getByRole('button',{name:/New Adventure/}).tap();
    await fresh.getByRole('textbox',{name:'Trainer name',exact:true}).fill('Traveler');
    await fresh.locator('#story-create-begin').tap();
    await fresh.getByRole('button',{name:'Begin →',exact:true}).tap();
    await fresh.locator('#story-city-tips .story-city-objective').waitFor();
    assert.equal(await fresh.locator('[data-mail-pin]').count(),0);
    assert.deepEqual(await fresh.evaluate(()=>{
        const m=window.StoryMode.state.nightMail;
        return [m.echo,m.entries.length,window.NightMail.glimpse(m,0)];
    }),['song',0,'Someone is humming your tune.']);
    assert.deepEqual(errors,[]);
    console.log('All 19 discoveries persisted, with optional shortcut and return visit.');
} finally { await browser.close(); }
