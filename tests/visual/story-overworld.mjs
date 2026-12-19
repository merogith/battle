import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';

const base=new URL(process.env.BATTLE_TEST_URL||'http://127.0.0.1:5173/battle.html');
const out=process.env.BATTLE_PLAYTEST_OUT;
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.BATTLE_TEST_CHROMIUM});
try {
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
        reducedMotion:process.env.WALK_MOTION?'no-preference':'reduce',serviceWorkers:'block'});
    await ctx.addInitScript(()=>{window.__testHarness=true;});
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
    page.setDefaultNavigationTimeout(120000);
    page.setDefaultTimeout(50000);
    const shot=async label=>{
        if(!out)return;
        await page.evaluate(async()=>{
            const art=document.querySelectorAll('.world-scene-plate,.scene-figure,.field-landscape,.field-companion');
            await Promise.all([...art].filter(node=>node.getClientRects().length).map(img=>img.decode().catch(()=>{})));
        });
        await page.screenshot({path:out+'/journey-'+label+'.png',animations:'disabled'});
    };
    const boot=async()=>{
        await page.goto(base.href,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.__testReady);
        await page.evaluate(async()=>{await window.__testReady;});
        await page.locator('#app-loading-overlay').waitFor({state:'hidden',timeout:85000});
    };
    await boot();
    const town=page.locator('#screen-story-city');
    const objective=town.locator('.story-city-objective');
    const panel=page.locator('.field-road');
    const snapshot=()=>page.evaluate(()=>{
        const s=window.__storyTest.sm;
        return [s.eventIndex,s._strngState,s.balls.great,window.Overworld.count(window.Overworld.restore(s.overworld,s.runSeed))];
    });
    const checkGoal=async()=>{
        assert.equal(await objective.count(),1);
        assert.equal(await town.getAttribute('data-view'),'main');
        assert.equal(await town.locator('#story-action-buttons:visible,#town-stories:visible,#town-walk:visible,#story-hud:visible').count(),0);
        assert.ok(await objective.evaluate(b=>{
            const r=b.getBoundingClientRect();
            const top=document.querySelector('#story-city-actions').getBoundingClientRect().top;
            return r.top>=top-1 && r.bottom<=innerHeight+1 && r.width<=innerWidth &&
                b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }),'main goal visible and tappable');
        assert.ok(await town.locator('#story-city-actions').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'town width');
    };
    const city=async (n,first=false,after=false)=>{
        await page.evaluate(({n,first,after})=>{
            const st=window.__storyTest,rows=st.STORY_EVENTS_RAW;
            const idx=rows.map((r,i)=>[r,i]).filter(([r])=>r[1]==='City'&&r[2]==='City'+n)[after?1:0][1];
            if(first)Object.assign(st.sm,{active:true,runSeed:42,storyDifficulty:'normal',settings:{...st.sm.settings,enabledGens:[1,2]},
                fieldJourney:window.FieldJourney.start(42),version:window.__STORY_SAVE_VER,
                storyChoices:{},citiesArrived:{},routeShown:{},team:[],
                balls:{poke:2,master:1,great:0},inventory:{},pcBox:[],scenesShown:{'city0-coldopen':true,welcome:true,'what-is-a-gym':true},
                wanderByEventIdx:{},_strngState:12345,trainerAssignments:{},flags:{},storyEventsFired:{},
                trainerProfile:{name:'Traveler',sprite:'Youngster'},campByEventIdx:{},gymCleared:{},errands:{},gold:3000});
            Object.assign(st.sm,{eventIndex:idx,badges:Math.min(8,Math.max(0,n-(after?0:1))),storyCityVisit:n});
            if(after)st.sm.gymCleared[n]=true;
            st.sm.citiesArrived[n]=true;
            window.StoryMode.enterCity();
        },{n,first,after});
        const diviner=page.getByRole('dialog',{name:'Wandering Diviner'});
        if(await diviner.isVisible())await diviner.locator('.story-tutorial-continue').click();
        await town.waitFor();
        const okay=page.locator('#modal-game-alert:visible button:visible').first();
        for(let i=0;i<5 && await okay.isVisible();i++)await okay.click();
        await checkGoal().catch(async e=>{
            await shot('goal-problem');
            console.log('Blocked goal',n,await page.evaluate(()=>[document.getElementById('story-city-actions').scrollTop,document.body.innerText.slice(-390)]));
            throw e;
        });
    };
    const walk=async (host,mark)=>{
        const closed=host.locator('.walk-search:not([open]) summary');
        if(await closed.count())await closed.tap();
        await host.locator('[data-walk="'+mark+'"]').tap();
        await host.locator('.overworld[aria-busy="true"]').waitFor({state:'hidden'});
    };
    const tapTile=async (host,id,mark)=>{
        const board=host.locator('.walk-canvas');
        await board.scrollIntoViewIfNeeded();
        const box=await board.boundingBox();
        const p=await page.evaluate(({id,mark})=>{
            const s=window.__storyTest.sm,w=window.Overworld,state=w.restore(s.overworld,s.runSeed);
            return mark==='!'?w.waypoint(state,id):w.point(state,id,mark);
        },{id,mark});
        await board.tap({position:{x:(p%17+.5)*box.width/17,y:(Math.floor(p/17)+.5)*box.height/9}});
        await host.locator('.overworld[aria-busy="true"]').waitFor({state:'hidden'});
    };
    const solve=async (host,id)=>{
        const code=await page.evaluate(id=>{
            const s=window.__storyTest.sm;
            return window.Overworld.solution(window.Overworld.restore(s.overworld,s.runSeed),id);
        },id);
        for(const letter of code)await walk(host,letter);
        await walk(host,'?');
        assert.ok(await host.locator('.walk-log').isVisible());
    };
    const around=async view=>{
        await town.locator('#scene-town').tap();
        await town.locator('[data-place-view="'+view+'"]').tap();
        assert.equal(await town.getAttribute('data-view'),view);
        assert.ok(!await objective.isVisible());
    };
    const back=async()=>town.locator('#scene-back').tap();
    const openWalk=async()=>around('walk');
    await city(0,true);
    await page.waitForFunction(()=>document.querySelector('#story-city-identity .world-scene-plate')?.naturalWidth>0);
    await shot('pallet');
    assert.match(await objective.innerText(),/starter/i);
    assert.equal(await town.locator('button:visible').count(),2,'Only the starter and menu are visible');
    await page.setViewportSize({width:1280,height:800});
    await shot('pallet-wide');
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>{
        const s=window.__storyTest.sm;
        s.team=[{id:'p1',name:'Eevee',nickname:'Mica',build:window.makeBuild('Eevee')}];
        s.profUsed={0:true};
    });
    await city(0);
    assert.match(await town.locator('.journey-reason').innerText(),/buy/);
    await shot('supplies');
    await openWalk();
    assert.ok(!await town.locator('.walk-hint').isVisible());
    await town.locator('.walk-canvas').press('ArrowRight');
    await town.locator('.overworld[aria-busy="true"]').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>window.__storyTest.sm.overworld.places[0].pos),5*17+2);
    await tapTile(town,0,'E');
    assert.ok(await objective.evaluate(b=>b===document.activeElement));
    await openWalk();
    await tapTile(town,0,'A');
    assert.ok(await town.locator('.walk-hint').isVisible());
    await solve(town,0);
    await back();await back();
    await page.evaluate(()=>window.__storyTest.sm.facilityIntros={mart:true});
    await city(0);
    assert.match(await town.locator('.journey-reason').innerText(),/pier/);
    assert.equal((await town.locator('.obj-label').innerText()).trim(),'Battle your rival');
    for(let i=1;i<=9;i++){
        const here=2*i;
        const beforeRoad=await snapshot();
        const opened=await page.evaluate(i=>{
            const story=window.__storyTest;
            const index=story.STORY_EVENTS_RAW.findIndex(r=>r[0]===[0,1,7,14,12,26,33,39,48,56][i]);
            story.sm.eventIndex=index;
            window.roadCommits=0;
            return story.maybeShowRouteInterstitial(story.STORY_EVENTS_RAW[index],()=>window.roadCommits++);
        },i);
        assert.ok(opened);
        await panel.waitFor();
        const next=panel.locator('[data-field-action="pass"]');
        assert.equal(await panel.locator('.field-primary').count(),1);
        assert.ok(!await next.evaluate(el=>el.classList.contains('field-primary')));
        assert.match(await panel.locator('.field-primary').getAttribute('data-field-action'),/^(investigate|inspect|trail)$/);
        assert.match(await next.innerText(),/^Go straight to .+/);
        if(i===1)await shot('breakwater');
        const toWalk=panel.locator('[data-field-action="walk"]');
        await toWalk.tap();
        if(i===1){
            await tapTile(panel,1,'!');
            await panel.locator('.walk-stop').tap();
            await panel.locator('[data-field-action="pass"]').waitFor({state:'hidden'});
            await page.keyboard.press('Escape');
            if(!await next.isVisible())await page.keyboard.press('Escape');
            await next.waitFor();
            await toWalk.tap();
            await walk(panel,'link');await walk(panel,'?');
        }else await solve(panel,here-1);
        assert.equal((await snapshot())[1],beforeRoad[1]);
        await panel.locator('[data-field-action="leave-walk"]').tap();
        await next.tap();
        assert.equal(await page.evaluate(()=>window.roadCommits),1);
        await city(i);
        const before=await snapshot();
        assert.equal(before[3],here,'letters entering '+i);
        if(i===1){
            assert.match(await objective.innerText(),/Center/);
            await shot('flintreach');
            await openWalk();
            await page.evaluate(()=>window.__storyExternalSave=true);
            await walk(town,'link');
            assert.match(await town.locator('.walk-hint').innerText(),/reload|save/i);
            assert.deepEqual(await snapshot(),before);
            await page.evaluate(()=>window.__storyExternalSave=false);
            await walk(town,'link');
            await page.evaluate(()=>window.__storyExternalSave=true);
            await walk(town,'?');
            assert.deepEqual(await snapshot(),before,'refused prize save');
            await page.evaluate(()=>window.__storyExternalSave=false);
            await walk(town,'?');
            await page.evaluate(()=>window.__storyTest.sm.facilityIntros.center=true);
            await city(1);
            assert.match(await objective.innerText(),/Gym/);
            await shot('gym');
            const prior=await snapshot();
            await boot();
            await page.evaluate(()=>{
                const st=window.__storyTest;
                st.sm=JSON.parse(localStorage.getItem('pbs_story_save'));
            });
            await city(1);
            assert.deepEqual(await snapshot(),prior);
            await openWalk();
            await town.locator('.walk-travel').selectOption('0');
            assert.match(await town.locator('.walk-hint').innerText(),/postmark/);
            await walk(town,'home');
            assert.deepEqual(await snapshot(),prior);
            await back();await shot('around');await back();
            for(const view of ['services','stories','prep']){
                await around(view);
                const panel=town.locator(view==='services'?'#story-action-buttons':'#town-'+view);
                assert.ok(await panel.isVisible());
                if(view==='stories'){
                    await town.locator('[data-adventure-open]').waitFor();
                    assert.equal(await town.locator('.field-lesson:visible,#story-city-visitor:visible,.story-city-prep-tip:visible').count(),0);
                }
                if(view==='prep'){
                    assert.equal(await town.locator('.field-lesson:visible').count(),1);
                    assert.equal(await town.locator('#story-world-city:visible,#story-adventure-city:visible').count(),0);
                }
                await shot(view);
                await page.keyboard.press('Escape');await page.keyboard.press('Escape');
                await checkGoal();
            }
        } else {
            if(i===2) {
                for(const [width,height] of [[320,568],[568,260],[820,1180],[1280,790],[390,844]]){
                    await page.setViewportSize({width,height});
                    await town.locator('#story-city-actions').evaluate(el=>el.scrollTop=0);
                    await shot('cafe-'+width);
                    await checkGoal();
                    await town.locator('#scene-menu').tap();
                    await shot('menu-'+width);
                    await back();
                }
                await openWalk();
                await tapTile(town,4,'!');
                assert.ok(await town.locator('.walk-stop').isVisible());
                await tapTile(town,4,'B');
                assert.equal(await page.evaluate(()=>window.__storyTest.sm.overworld.places[4].open),false,'read the dilemma before choosing');
            }
            if([4,5,7,8,9].includes(i))await shot('town-'+i);
            if(i!==2)await openWalk();
            await solve(town,here);
        }
        const current=await snapshot();
        assert.equal(current[0],before[0]);
        assert.equal(current[1],before[1]);
        assert.equal(current[2],Math.floor((here+1)/3));
        assert.equal(current[3],here+1);
        console.log('Town',i,'and incoming road passed',current);
        if(i<9){
            await city(i,false,true);
            if(i===2)await shot('depart');
        }
    }
    await shot('complete');
    const journal=await page.evaluate(()=>window.__storyTest.journalRenderHTML());
    assert.match(journal,/19 \/ 19/);
    assert.match(journal,/postmark/);
    assert.match(journal,/tomorrow’s post/);
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('pbs_story_save')).overworld);
    await boot();
    await page.evaluate(()=>window.StoryMode.continueRun());
    await page.waitForFunction(()=>window.StoryMode.state.overworld?.places?.[18]?.found);
    assert.deepEqual(await page.evaluate(()=>window.StoryMode.state.overworld),saved,'Continue hydrates the actual walking save');
    assert.deepEqual(errors,[]);
    console.log('All 19 maps, main gates, five screen sizes, shortcuts, letters, save denial and all six prizes passed.');
} finally {await browser.close();}
