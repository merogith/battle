import test from 'node:test';
import assert from 'node:assert/strict';
import {start,step,enter,complete,goal,landmarks,loadState} from '../../data/story/first-badge/journey.js';
import {capacity,load} from '../../data/story/first-badge/night.js';
import {starters,recruits} from '../../data/story/first-badge/combat.js';

const reload=s=>loadState(JSON.stringify(s));
function oldEnding(seed){
  const party=[starters(seed)[0],'Drilbur',recruits(seed)[0]].map(name=>({name,item:'',style:'swift'}));
  // Original version-1 saves have just Kit, Dena and Mara attempt counts.
  return reload({...start('Rey',seed,1),party,zone:2,page:'ending',fight:2,attempts:[1,2,3],
    badge:true,decision:'send',memories:['rescue'],route:'rescue',rival:true,trainer:true,last:{won:true,turns:9}});
}
function beyond(seed){
  const s=oldEnding(seed);
  step(s,'pass');
  assert.equal(s.zone,3);
  assert.equal(s.page,'nightfall');
  step(s,'map');
  return s;
}

test('A previous first-badge save continues once and retains both attempts and replay history',()=>{
  const s=oldEnding(24);
  assert.deepEqual(s.attempts,[1,2,3,0,0,0]);
  step(s,'pass');step(s,'pass');
  assert.equal(s.log.length,1);
  assert.equal(reload(s).page,'nightfall');
  const next=start('Rey',42,3,s);
  assert.deepEqual(next.memories,['rescue']);
  assert.equal(next.zone,0);
  assert.equal(next.badge,undefined);
  assert.equal(next.party.length,0);
  const fresh=start('Rey',1,1);
  step(fresh,'pass');
  assert.equal(fresh.zone,0);
});

test('All six counterweights are solvable on either layout with or without help, preserving partial work',()=>{
  const targets=new Set();
  for(let seed=0;seed<128;seed++){
    let s=beyond(seed);
    assert.equal(goal(s)[0],'A');
    enter(s,'lift');step(s,'raise');
    enter(s,'town');step(s,'town');
    assert.equal(s.zone,3);
    assert.equal(s.lift,undefined);
    enter(s,'scales');
    step(s,'balance');
    assert.equal(s.balanced,undefined);
    targets.add(capacity(s));
    if(seed%2)step(s,'balance','assist');
    else{
      const answer=Array.from({length:15},(_,i)=>i+1).find(n=>load({cargo:n})===capacity(s));
      for(let i=0;i<4;i++)if(answer&(1<<i)){
        step(s,'crate',i);
        s=reload(s);
      }
      step(s,'balance');
    }
    assert.equal(load(s),capacity(s));
    assert.equal(goal(s)[0],'B');
    enter(s,'lift');step(s,'raise');
    assert.equal(goal(s)[0],'E');
    enter(s,'town');step(s,'town');
    assert.equal(s.zone,4);
    assert.equal(goal(s)[0],'A');
  }
  assert.equal(targets.size,6);
});

test('The bakery has a retry checkpoint, two common departures and one token and phone payoff',()=>{
  for(const raid of [false,true])for(const phone of [false,true])for(const outcome of ['crew','proof','mail']){
    const s=beyond(43);
    s.raid=raid;
    assert.ok(!landmarks(s).some(p=>p.key==='phone'));
    if(phone){
      enter(s,'tin');
      assert.ok(landmarks(s).some(p=>p.key==='phone'));
      enter(s,'phone');
    }
    enter(s,'scales');step(s,'balance','assist');
    enter(s,'lift');step(s,'raise');
    enter(s,'town');step(s,'town');
    enter(s,'train');step(s,'depart','crew');
    assert.equal(s.departed,undefined);
    enter(s,'baker');assert.equal(s.page,'baker');
    enter(s,'cafe');step(s,'pour',raid?'asa':'wren');step(s,'pour',raid?'wren':'asa');
    assert.equal(s.tea,raid?'asa':'wren');
    enter(s,'baker');assert.equal(s.fight,5);
    complete(s,false,'try again',5);
    assert.equal(reload(s).page,'loss');
    step(s,'scout');assert.equal(s.page,'scout');
    assert.equal(s.baker,undefined);
    complete(s,true,'',9);
    enter(s,'train');step(s,'depart',outcome);
    if(outcome==='mail'&&!(raid&&phone)){
      assert.equal(s.page,'train');assert.equal(s.departed,undefined);
      continue;
    }
    assert.equal(reload(s).page,'credits');
    step(s,'map');enter(s,'train');step(s,'depart','proof');step(s,'review');
    assert.equal(s.page,'credits');
    assert.equal(s.departed,outcome);
  }
});

test('After the verdict the Gym becomes a lift. A missed token can be recovered without losing the badge or repeating the scales',()=>{
  let s=oldEnding(1);
  step(s,'map');
  assert.equal(landmarks(s).find(l=>l.key==='gym').label,'Mine lift');
  enter(s,'gym');
  assert.equal(s.page,'lowerLift');
  step(s,'pass');
  enter(s,'tin');enter(s,'scales');step(s,'balance','assist');
  enter(s,'lift');step(s,'raise');enter(s,'phone');
  assert.ok(!landmarks(s).find(l=>l.key==='phone').done);
  assert.ok(s.missedCall);
  s=reload({...s,phone:true});
  assert.ok(!s.phone);
  step(s,'rewind');
  assert.equal(s.zone,2);
  assert.equal(goal(s)[0],'X');
  enter(s,'raid');step(s,'challenge');complete(s,false,'try again',3);
  step(s,'map');enter(s,'gym');step(s,'pass');
  assert.equal(s.page,'phone');
  assert.equal(s.zone,3);
  step(s,'rewind');
  enter(s,'raid');step(s,'challenge');complete(s,true,'',6);
  assert.equal(goal(s)[0],'E');
  step(s,'map');enter(s,'gym');step(s,'pass');
  s=reload(s);
  assert.equal(s.zone,3);
  assert.equal(s.page,'phone');
  assert.ok(s.phone&&s.raid&&s.lift&&s.balanced&&s.badge);
  assert.equal(s.decision,'send');
  assert.equal(s.log.filter(l=>l.startsWith('Dialed 11.')).length,1);
  assert.equal(s.log.filter(l=>l.startsWith('Token 11 connected')).length,1);
  step(s,'rewind');assert.equal(s.zone,3);
});
