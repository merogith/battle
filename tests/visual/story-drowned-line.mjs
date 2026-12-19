/* global state -- the browser battle engine inside page.evaluate */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = new URL(process.env.BATTLE_TEST_URL || 'http://127.0.0.1:5173/battle.html');
const fixture = new URL(base);
fixture.searchParams.set('testmega','1');
const out=process.env.BATTLE_PLAYTEST_OUT;
if(out) await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.BATTLE_TEST_CHROMIUM});
try {
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
        reducedMotion:process.env.LINE_MOTION?'no-preference':'reduce',serviceWorkers:'block'});
    await context.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    page.on('console',e=>{if(/Frontier|failed to load|Error:/.test(e.text()))console.log(e.text().slice(0,300));});
    page.setDefaultTimeout(60000);
    page.setDefaultNavigationTimeout(120000);
    const shot=async label=>{ if(out) await page.screenshot({path:out+'/line-'+label+'.png',animations:'disabled'}); };
    const game=()=>page.evaluate(()=>window.StoryMode.state.drownedLine);
    const root=page.locator('.rail-world');
    const click=async selector=>page.locator(selector).first().click();
    const visit=async mark=>{
        await click('[data-stop="'+mark+'"]');
        await page.locator('.rail-world[aria-busy="true"]').waitFor({state:'hidden'});
    };
    const hub=async()=>{
        if(await page.locator('#scene-town').isVisible()){
            await click('#scene-town');
            await click('[data-place-view="stories"]');
        }
        await click('.rail-entry:visible');
    };
    const travel=async map=>{await visit('T');await click('[data-station="'+map+'"]');};
    const choose=async answer=>{
        await visit('W');
        await click('[data-rail="skip"]');
        await click('[data-answer="'+answer+'"]');
        await click('[data-rail="back"]');
    };
    await page.goto(fixture.href,{waitUntil:'domcontentloaded'});
    await page.locator('#screen-story-city').waitFor({timeout:90000});
    await page.locator('#app-loading-overlay').waitFor({state:'hidden',timeout:60000});
    assert.ok(await page.evaluate(()=>!!window.DrownedLine),'Drowned Line loaded');
    await page.evaluate(()=>{
        const story=window.StoryMode, s=story.state;
        s.runSeed=3107;
        s.eventIndex=window.STORY_EVENTS_RAW.findIndex(r=>r[2]==='City1');
        s.citiesArrived={1:true};
        s.storyChoices={'road.discovery.1':'pass'};
        s.badges=0;
        story.enterCity();
    });
    const closeTips=async()=>{
        for(let i=0;i<5;i++){
            const ok=page.locator('#modal-game-alert:visible button:visible').first();
            if(!await ok.isVisible()) break;
            await ok.click();
        }
    };
    await closeTips();
    await hub();
    await root.waitFor();
    // Seed 3107 mirrors the entrance. North is a wall and west follows the track.
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(()=>window.StoryMode.state.drownedLine?.pos===117);
    await shot('quarry');
    assert.ok(await root.evaluate(el=>el.clientWidth>=el.scrollWidth-1));
    await visit('?');
    await visit('T');
    assert.equal(await page.locator('[data-station="2"]:disabled').count(),1);
    assert.equal(await page.locator('[data-station="2"]:enabled').count(),0);
    await click('[data-rail="back"]');
    await page.evaluate(()=>{window.__storyExternalSave=true;});
    await visit('A');
    assert.equal(!!(await game())?.flags.plate,false);
    await page.evaluate(()=>{window.__storyExternalSave=false;});
    await visit('A'); await visit('D'); await visit('F');
    assert.equal((await game()).flags.fuse,true);
    await shot('mine');
    await visit('B');
    await visit('W');
    await shot('wren');
    await click('[data-rail="next"]');
    await click('[data-rail="skip"]');
    await click('[data-answer="sign"]');
    await click('[data-rail="back"]');
    const first=await game();
    assert.equal(first.choices[0],'sign');
    await page.keyboard.press('Escape');
    await root.waitFor({state:'hidden'});
    await page.evaluate(()=>{
        const story=window.StoryMode,s=story.state;
        Object.assign(s,{atCrucible:true,postHofMysteryClimaxDone:true,badges:8,_strngState:12345});
        s.storyChoices['main.loop.remember']='remember';
        s.loopChoiceCommittedAt=Date.now();
        Object.assign(s.settings,{enabledGens:[1],minGen:1,maxGen:1,megaOn:false,teraOn:false,dynaOn:false,zOn:false});
        story.upgrades.save();
    });
    await page.goto(base.href,{waitUntil:'domcontentloaded'});
    await page.locator('#app-loading-overlay').waitFor({state:'hidden',timeout:60000});
    await click('.menu-btn-quickplay--continue');
    await page.locator('#screen-story-crucible').waitFor();
    await closeTips();
    assert.deepEqual(await game(),first);
    const cursor=()=>page.evaluate(()=>window.StoryMode.state._strngState);
    const beforeLine=await cursor();
    console.log('World cursor on entry after Continue',beforeLine);
    await hub();
    await travel(2);
    await page.setViewportSize({width:568,height:280});
    await visit('V'); await shot('tide'); await visit('?'); await visit('U');
    await click('[data-rail="hint"]');
    assert.match(await page.locator('.rail-hint').innerText(),/afloat/);
    await visit('D');
    await page.setViewportSize({width:900,height:700});
    await visit('K'); await choose('divert');
    await visit('R');
    const boxes=()=>page.evaluate(()=>window.StoryMode.state.pcBox?.length||0);
    const count=await boxes();
    assert.equal(await cursor(),beforeLine,'walking and solving use no battle rolls');
    await click('[data-rail="adopt"]');
    assert.equal(await cursor(),beforeLine,'adoption uses its own rolls');
    assert.equal(await boxes(),count+1);
    await visit('R');
    assert.equal(await page.locator('[data-rail="adopt"]').count(),0);
    await travel(4);
    await shot('bells');
    await visit('?');
    const order=await page.evaluate(()=>window.DrownedLine.order(window.StoryMode.state.drownedLine));
    for(const bell of order) await visit(bell);
    await visit('D'); await visit('P'); await choose('cut');
    await travel(6); await shot('platform'); await visit('?');
    assert.equal(await page.locator('[data-rail="reunion"]').count(),0);
    await click('[data-rail="exit"]');
    await page.evaluate(()=>{
        const s=window.StoryMode.state;
        const guest=s.pcBox.pop();
        if(!guest.id || guest.id!==s.drownedLine.passengerId) throw Error('missing rescue');
        guest.nickname='Mica';
        s.pcBox.push(s.team.shift());
        s.team.push(guest);
    });
    await hub();
    await page.getByRole('button',{name:'Follow Mica'}).click();
    await click('[data-rail="next"]');await click('[data-rail="next"]');
    assert.match(await page.locator('.rail-info').innerText(),/Mica/);
    await shot('reunion');
    await click('[data-rail="back"]');
    await choose('return');
    assert.ok((await game()).choices.every(Boolean));
    assert.match(await page.evaluate(()=>JSON.parse(localStorage.getItem('pbs_story_meta')).drownedEcho),/journey home/);
    assert.equal(await cursor(),beforeLine,'entering the last platform leaves the campaign stream alone');
    await click('[data-rail="exit"]');
    await page.locator('#screen-story-crucible').getByRole('button',{name:/Battle Frontier/}).click();
    await closeTips();
    const frontier=page.locator('#screen-story-frontier');
    const train=frontier.getByRole('button',{name:'Choose Midnight Express'});
    assert.ok(await train.isVisible());
    await click('.rail-scout > summary');
    await page.locator('.rail-scout .rail-brief').first().waitFor();
    assert.equal(await page.locator('.rail-scout li').count(),18);
    assert.equal(await cursor(),beforeLine);
    await click('.rail-scout > summary');
    await shot('frontier');
    await page.evaluate(()=>{
        const s=window.StoryMode.state;
        s.team=['Charizard','Blastoise','Venusaur','Gengar','Snorlax','Alakazam'].map((name,i)=>({id:'s'+i,name,build:window.makeBuild(name)}));
        // Avoid randomly opening on a pivot that needs a replacement before the turn resolves.
        Object.assign(s.team[0].build,{m:['Flamethrower','Air Slash','Dragon Pulse','Roost'],a:'Blaze',i:'Leftovers',gimmick:'STANDARD'});
    });
    await train.click();
    await page.getByRole('button',{name:'OK',exact:true}).filter({visible:true}).first().click();
    await frontier.getByRole('button',{name:'Begin Round 1'}).waitFor();
    const series=await page.evaluate(()=>window.StoryMode.state.frontier.challenge);
    assert.equal(series.id,'frontier-midnight');
    for(const party of series.opponents) {
        assert.equal(new Set(party.map(slot=>slot.name)).size,6);
        for(const slot of party) assert.ok(slot.build.m.length>=2);
    }
    await shot('review');
    await frontier.getByRole('button',{name:'Begin Round 1'}).click();
    await click('[data-wait-train]');
    assert.equal(await page.evaluate(()=>window.StoryMode.state.frontier.challenge.status),'ready');
    await frontier.getByRole('button',{name:'Begin Round 1'}).click();
    await page.locator('.midnight-departure').waitFor();
    if(process.env.LINE_MOTION) {
        const panel=page.locator('.midnight-departure canvas');
        const opening=await panel.evaluate(el=>el.toDataURL());
        await page.waitForFunction(image=>document.querySelector('.midnight-departure canvas').toDataURL()!==image,opening);
    }
    await shot('departure');
    await click('[data-board-train]');
    const fight=page.locator('#screen-battle[data-battle-engine="showdown"] #command-menu [data-cmd="fight"]');
    await fight.waitFor().catch(async e=>{
        await shot('fight-problem');
        console.log(await page.evaluate(()=>[state.mode,window.StoryMode.state.frontier.challenge.status,document.body.innerText.slice(-520)]));
        throw e;
    });
    const turn=await page.evaluate(()=>state.turnNumber);
    console.log('Native commands open on turn',turn);
    await fight.click();
    await click('#move-menu .battle-btn-move:enabled');
    console.log('Opening move selected');
    // A faster lead can KO the fixture before the turn counter advances.
    await page.waitForFunction(prior=>state.turnNumber>prior || state.isOver ||
        document.body.innerText.includes('Send in a replacement.'),turn,{timeout:90000});
    if(await page.getByText('Send in a replacement.',{exact:true}).isVisible()) {
        await page.getByRole('button',{name:'Switch',exact:true,disabled:false}).first().click();
    }
    await page.waitForFunction(prior=>state.turnNumber>prior||state.isOver,turn,{timeout:90000}).catch(async e=>{
        await shot('turn-problem');
        console.log(await page.evaluate(()=>[state.turnNumber,state.isLocked,document.body.innerText.slice(-600)]));
        throw e;
    });
    await shot('native');
    console.log('Opening turn resolved');
    await page.waitForFunction(()=>!state.isLocked || state.isOver);
    for(let i=1;i<=3;i++){
        if(i>1){
            await frontier.getByRole('button',{name:'Begin Round '+i}).click();
            await page.locator('.midnight-departure').waitFor();
            await shot('departure-'+i);
            await click('[data-board-train]');
            await page.locator('#screen-battle[data-battle-engine="showdown"] #command-menu [data-cmd="fight"]').waitFor();
        }
        assert.equal(await page.evaluate(()=>state.frontierRules.difficulty),i===1?'hard':'challenge');
        // Isolate progression and payout from the separately tested native turn.
        assert.equal(await page.evaluate(()=>window.__devAutoWinBattle()),true);
        await frontier.waitFor();
        console.log('Recorded round',i);
    }
    await frontier.locator('.rail-finale').waitFor();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pbs_story_meta')).frontierChallengeRecords['frontier-midnight/v1'].bestRound),3);
    await shot('afterword');
    assert.deepEqual(errors,[]);
    console.log('Town and postgame, refused save, reload, seven maps, four witnesses, one adoption and a native Midnight turn passed.');
} finally { await browser.close(); }
