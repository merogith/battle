import test from 'node:test';
import assert from 'node:assert/strict';
import {starters,recruits} from '../../data/story/first-badge/combat.js';
import {start,enter,step,complete,loadState,landmarks} from '../../data/story/first-badge/journey.js';
import {sideStep,sideEcho,sideScene} from '../../data/story/first-badge/side.js';

const reload=s=>loadState(JSON.stringify(s));
function visit(s,key){
  step(s,'map');
  assert.ok(landmarks(s).some(l=>l.key===key),'Reachable '+key);
  enter(s,key);
}
function play(s,action,value){
  assert.ok(sideStep(s,'side:'+action,value),action);
}
function arrive(seed=0,pick=0){
  const s=start('Rey',seed,1);
  visit(s,'lab');
  step(s,'starter',starters(seed)[pick]);
  visit(s,'daycare');
  return s;
}
function road(s){
  visit(s,'lamp');
  step(s,'answer');
  visit(s,'gate');
  step(s,'travel');
  visit(s,'stranger');
}
// Battle results are fixtures in this narrative suite. Use first-badge.mjs for visible play.
function kettle(s){
  visit(s,'rescue');
  step(s,'choose');
  step(s,'catch');
  visit(s,'rival');
  complete(s,true,'',2);
  step(s,'travel');
  visit(s,'board');
  visit(s,'grass');
  step(s,'catch',recruits(s.seed)[0]);
  visit(s,'gym');
  complete(s,true,'',4);
  step(s,'scout');
  complete(s,true,'',5);
  step(s,'verdict','send');
  step(s,'pass');
  visit(s,'scales');
  step(s,'balance','assist');
  visit(s,'lift');
  step(s,'raise');
  visit(s,'town');
  step(s,'town');
  visit(s,'visitor');
  assert.equal(s.zone,4);
}

test('Day Care is optional, waits for a partner and offers practice independently of bonding',()=>{
  const empty=start('Rey',0,1);
  visit(empty,'daycare');
  assert.doesNotMatch(sideScene(empty),/data-go="practice"/);
  assert.equal(sideStep(empty,'side:nest'),false);
  step(empty,'practice');
  assert.equal(empty.page,'daycare');
  const s=arrive();
  step(s,'practice');
  assert.equal(s.page,'scout');
  assert.equal(s.fight,3);
  complete(s,true,'',3);
  assert.equal(s.page,'daycare');
  assert.equal(s.practice,true);
  assert.match(sideScene(s),/Rematch Patch/);
  assert.ok(!s.bond);
});

test('Incubator taps flip only the right pads, undo, survive revisit and cannot be forged outside the game',()=>{
  const s=arrive(1);
  assert.equal(sideStep(s,'side:heat','3'),false);
  play(s,'nest');
  const pads=()=>Array.from(sideScene(s).matchAll(/aria-pressed="(true|false)"/g),m=>m[1]);
  const initial=pads();
  assert.equal(initial.length,9);
  for(const key of ['','9','-1','1.5','-0'])assert.equal(sideStep(s,'side:heat',key),false);
  for(const [index,flips] of [['0',[0,1,3]],['4',[1,3,4,5,7]],['8',[5,7,8]]]){
    play(s,'heat',index);
    assert.deepEqual(pads().flatMap((p,i)=>p!==initial[i]?[i]:[]),flips);
    play(s,'heat',index);
    assert.deepEqual(pads(),initial);
  }
  play(s,'heat','2');
  const board=sideScene(s);
  visit(s,'daycare');
  play(s,'nest');
  assert.equal(sideScene(reload(s)),board);
  play(s,'reset');
  assert.deepEqual(pads(),initial);
});

test('Seeds 0 through 127 offer a solvable two or three tap incubator with hints after reload',()=>{
  const offers=new Set();
  for(let seed=0;seed<128;seed++){
    let s=arrive(seed);
    play(s,'nest');
    offers.add(s.nest);
    let moves=0;
    while(!s.bond&&moves<3){
      play(s,'hint');
      s=reload(s);
      const cell=sideScene(s).match(/aria-label="Pad (\d), (Warm|Cold), suggested"/);
      assert.ok(cell);
      play(s,'heat',String(Number(cell[1])-1));
      moves++;
    }
    assert.ok(s.bond&&moves>=2,'Seed '+seed);
    assert.equal(s.care,'nest');
    assert.match(sideScene(s),/On the second knock, wait/);
    assert.equal(sideStep(s,'side:share'),false);
  }
  assert.ok(offers.size>20);
});

test('Quiet care and the game earn the same option, with all six starter responses and no changes to team stats',()=>{
  const responses=new Set();
  for(const seed of [0,7])for(let i=0;i<3;i++){
    const s=arrive(seed,i),team=structuredClone(s.party);
    play(s,'quiet');
    play(s,'leave');
    assert.equal(sideStep(s,'side:share'),false);
    play(s,'quiet');
    play(s,'share');
    assert.equal(s.care,'quiet');
    assert.equal(s.bond,true);
    assert.deepEqual(s.party,team);
    const line=sideScene(s).match(/<p>(.*?)<br>/)[1];
    assert.ok(line.includes(s.party[0].name));
    responses.add(line);
    road(s);
    assert.match(sideScene(s),/data-v="follow"/);
  }
  assert.equal(responses.size,6);
});

test('All nine traveler endings survive the ferry, Gym and train ride. A side choice never changes the roster.',()=>{
  const visits=new Set();
  for(const seed of [0,1,2])for(const answer of ['open','keep','follow']){
    let s=arrive(seed);
    if(answer==='follow'){play(s,'quiet');play(s,'share');}
    road(s);
    if(answer!=='follow'){
      assert.doesNotMatch(sideScene(s),/data-v="follow"/);
      assert.equal(sideStep(s,'side:reply','follow'),false);
    }
    play(s,'reply',answer);
    assert.equal(sideStep(s,'side:reply','open'),false);
    assert.equal(sideScene(s),sideScene(reload(s)));
    kettle(s);
    s=reload(s);
    const roster=structuredClone(s.party);
    play(s,'sit');
    visits.add(sideScene(s));
    assert.deepEqual(s.party,roster);
    assert.equal(sideStep(s,'side:sit'),false);
    assert.equal(s.visitor,true);
    assert.equal(sideScene(s).includes('Starly drops'),answer==='follow');
  }
  assert.equal(visits.size,9);
});

test('Either café entrance reaches a recoverable, once-only Pits decision, even without earlier secrets',()=>{
  const echoes=new Set();
  for(const path of ['gate','bell']){
    let s=arrive();
    road(s);
    kettle(s);
    if(path==='bell'){
      visit(s,'cafe');
      visit(s,'stairs');
    }else{
      play(s,'sit');
      play(s,'stairs');
    }
    assert.equal(sideStep(s,'side:pit',path),false);
    play(s,'wait');
    assert.match(sideScene(s),/Two taps/);
    for(let i=0;i<3;i++)play(s,'knock');
    assert.ok(!s.pits);
    for(let i=0;i<2;i++)play(s,'knock');
    s=reload(s);
    play(s,'wait');
    assert.equal(s.pits,true);
    assert.match(sideScene({...s,baker:true}),/kitchen timer/);
    const before=s.log.length;
    play(s,'pit',path);
    assert.equal(sideStep(s,'side:pit',path==='bell'?'gate':'bell'),false);
    assert.equal(s.log.length,before+1);
    echoes.add(sideEcho(reload(s)));
  }
  assert.equal(echoes.size,2);
});
