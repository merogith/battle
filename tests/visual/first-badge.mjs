// Run npm start, then node tests/visual/first-badge.mjs (or set BASE_URL).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
const base=process.env.BASE_URL||'http://localhost:5173/';
const p=await browser.newPage({hasTouch:!!process.env.TOUCH,isMobile:!!process.env.TOUCH,viewport:{width:1240,height:840},reducedMotion:'reduce',serviceWorkers:'block'});
const problems=[];
p.setDefaultTimeout(5000);
p.on('pageerror',err=>problems.push(err.message));
p.on('console',msg=>{if(msg.type()==='error')problems.push(msg.text());});
p.on('response',r=>{if(!r.ok()&&r.status()>=400)problems.push(r.url());});
const visible=()=>p.locator('body').innerText();
const shot=async label=>{
  if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'n'+label+'.png'),fullPage:true});
};
async function press(...list) {
  for(const item of list){
    const [key,v]=item.split('.');
    const action=key==='m'?'move':key==='s'?'switch':key;
    const target=p.locator('button[data-go="'+action+'"]'+(v?'[data-v="'+v+'"]':'')).first();
    if(process.env.TOUCH)await target.tap();
    else await target.click();
    await p.waitForSelector('main:not([inert])');
    assert.equal(await p.locator('#notice').innerText(),'');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false,item);
  }
}
async function checkMap(){
  const errors=await p.locator('.map').evaluate(map=>{
    const pins=Array.from(map.querySelectorAll('.pin'),b=>b.getBoundingClientRect());
    const rect=map.getBoundingClientRect();
    return pins.filter((b,i)=>b.top<rect.top||b.bottom>rect.bottom||
      pins.slice(i+1).some(a=>a.top<b.bottom&&b.top<a.bottom&&a.left<b.right&&b.left<a.right)).length;
  });
  assert.equal(errors,0);
}
async function reload(){
  const before=await visible();
  await p.reload();
  await press('resume');
  assert.equal(await visible(),before);
}
async function run(rope){
  await press('new');
  await p.fill('input[name=name]','Lee');
  if(rope)await p.fill('input[name=seed]','1');
  else{
    await press('same-seed');
    assert.equal(await p.inputValue('input[name=seed]'),'1');
  }
  await p.check('input[value="'+(rope?1:3)+'"][name=level]');
  await p.click('form button[type=submit]');
  await press('map','visit.gate');
  assert.match(await visible(),/locked/);
  await press('map','visit.keeper','map','visit.letter','map','visit.lab','starter.Tepig','map');
  await checkMap();
  await shot('starter');
  await press('visit.keeper');
  assert.match(await visible(),/knot in the wool/i);
  await press('map');
  if(rope){
    await press('visit.daycare','side:nest','side:heat.0');
    await reload();
    await press('side:heat.3','side:heat.5','practice','battle','m.0','m.0','m.0');
    await shot('practice');
    await press('map');
  }
  await press('team','train.solid','alternate');
  await p.selectOption('select','Choice Scarf');
  assert.match(await visible(),/until switching/);
  await p.selectOption('select','Sitrus Berry');
  await press('train.swift','alternate','close','visit.lamp','answer','map','visit.gate','travel','map','visit.gauge','map');
  await checkMap();
  await shot('road');
  if(rope)await press('visit.stranger','side:reply.follow','map');
  await press('visit.buoy','map',rope?'visit.rescue':'visit.sluice','choose','catch','map','visit.rival','battle','s.1');
  await reload();
  await press('log','close','retry','retreat','lead.1','battle');
  await press(...(rope?['m.0','m.1']:['m.2','m.2','m.0']));
  assert.match(await visible(),/Spar won/i);
  await press('travel','map','visit.board','map','visit.tunnel','knock.rail');
  assert.match(await visible(),/Try again/);
  await press('knock.bell','knock.rail','knock.bell');
  assert.match(await visible(),/Leftovers unlocked/);
  await press('map','visit.grass','catch.Mankey','map');
  await checkMap();
  await shot('quarry');
  if(rope){
    await press('visit.raid','challenge','battle','m.1');
    await shot('raid');
    await reload();
    await press('m.1','m.1','s.0','m.0','m.0','m.0','s.2','m.1');
    assert.match(await visible(),/Token 11/i);
    await press('map');
  }
  await press('visit.gym','battle');
  assert.match(await visible(),/Incoming/);
  await press(...(rope?['m.0','m.1','m.1','s.0','m.0']:['m.2','m.2','m.2','m.2','s.0','m.1','m.0','s.2','m.0','m.0']));
  assert.match(await visible(),/pump catches/);
  await press('scout');
  await shot('mara');
  await press('battle');
  if(rope){
    for(let i=0;i<20&&await p.locator('.battle').count();i++){
      const move=p.locator('.move:enabled').last();
      if(await move.count())await move.click();
      else await p.locator('[data-go=switch]').first().click();
      await p.waitForSelector("main:not([inert])");
    }
    assert.match(await visible(),/One adjustment/);
    await shot('lost');
    await press('battle');
    await reload();
  }
  await press(...(rope?['m.0','m.1','m.1','s.0','m.0','m.0','m.1','m.1','s.2','m.0']:
    ['m.2','m.2','m.2','m.2','s.0','m.0','m.1','m.1','s.2','m.0']));
  assert.match(await visible(),/Relay Badge earned/);
  await shot('badge');
  await press(rope?'verdict.send':'verdict.hide');
  assert.match(await visible(),rope?/town answers/:/Both crossings remembered/);
  await reload();
  await shot('end');
  if(rope){
    await press('map','visit.gym','pass','map','visit.tin','map');
    await checkMap();
    await shot('pass');
    await press('visit.phone','map','visit.scales','crate.0','crate.2','balance','map','visit.lift','raise','map','visit.town','town','map','visit.cafe','pour.asa','map');
    await checkMap();
    await shot('kettlestone');
    await press('team');
    await p.selectOption('select','Air Balloon');
    assert.match(await visible(),/Float above Ground moves/);
    await p.selectOption('select','Focus Sash');
    await press('close');
    await press('visit.visitor','side:sit');
    assert.match(await visible(),/Starly/);
    await press('map','visit.stairs','side:knock','side:knock','side:wait','side:pit.bell','map','visit.baker','battle');
    await shot('bakery');
    await press('m.0','m.0','m.0','m.0','s.0','m.0','m.0','m.0','s.2','m.0','map','visit.train','depart.mail');
    assert.match(await visible(),/Postage paid/);
    await reload();
    await shot('credits');
  }else{
    await press('pass','map','visit.tin','map','visit.scales','balance.assist','map','visit.phone','rewind');
    await checkMap();
    await reload();
    await press('visit.raid','challenge','battle','m.1','m.1','m.0','m.0','s.0','m.0','m.0','s.2','m.1','m.1','map','visit.gym','pass');
    assert.match(await visible(),/A call from tomorrow/);
    await press('map','visit.lift','raise','map','visit.town','town','map','visit.cafe','pour.wren','map','visit.baker');
    await press('lead.0','team','train.solid','edit.1','train.solid','edit.2','train.solid','close','battle');
    await press('m.1','m.1','m.1','m.1','m.0','m.0','m.0','s.1','m.2','s.2','m.0','map','visit.train','depart.crew');
    assert.match(await visible(),/Twelve seats/);
  }
  console.log(rope?'Normal, bridge, loss, retry, raid, Day Care and mail train passed':'Kaizo, spillway, rewind, recovered raid and crew train passed');
}
try{
  await p.goto(base);
  if(process.env.STANDALONE)assert.equal(await p.locator('.exit').count(),0);
  if(!process.env.STANDALONE)await p.click('#title-north-road');
  if(!process.env.QUICK)await p.emulateMedia({reducedMotion:'no-preference'});
  if(process.env.PHONE)await p.setViewportSize({width:360,height:740});
  await press('audio');
  assert.equal(await p.getByRole('button',{name:'Sound effects'}).getAttribute('aria-pressed'),'true');
  await press('audio');
  await run(true);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.setViewportSize({width:375,height:812});
  await run(false);
  assert.deepEqual(problems,[]);
}catch(e){
  console.error((await visible()).slice(0,800),problems.slice(0,6));
  throw e;
}finally{await browser.close();}
