import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {start,loadState,landmarks,enter,step,knocks,equip,complete} from '../../data/story/first-badge/journey.js';
import {createBattle,restoreBattle,resolve,starters,recruits,plan,front} from '../../data/story/first-badge/combat.js';

const read=file=>JSON.parse(readFileSync('data/'+file+'.json','utf8'));
const data={species:read('species')[9],chart:read('type-chart')};
const reload=s=>loadState(JSON.stringify(s));
function crossing(seed,path,difficulty=1){
  const s=start('Rey',seed,difficulty);
  step(s,'map');
  enter(s,'gate');
  step(s,'travel');
  assert.equal(s.zone,0);
  enter(s,'lab');
  step(s,'starter',starters(seed)[1]);
  enter(s,'lamp');
  step(s,'answer');
  enter(s,'gate');
  step(s,'travel');
  enter(s,path);
  step(s,'choose');
  step(s,'catch');
  assert.equal(s.route,path);
  return reload(s);
}
test('Both map orientations keep side paths, gates and rewards reachable once',()=>{
  for(let seed=0;seed<8;seed++){
    const s=crossing(seed,seed&1?'rescue':'sluice');
    assert.deepEqual(landmarks(s).map(l=>l.key),['rescue','sluice','gauge','stranger','rival']);
    enter(s,'gauge');
    assert.deepEqual(landmarks(reload(s)).map(l=>l.key),['rescue','sluice','gauge','buoy','stranger','rival']);
    enter(s,'buoy');
    enter(s,'buoy');
    assert.equal(s.log.filter(line=>line.includes('Gym channel')).length,1);
    enter(s,'rival');
    complete(s,false,'test',2);
    step(s,'forward');
    step(s,'travel');
    enter(s,'gym');
    assert.equal(s.page,'gym');
    enter(s,'board');
    enter(s,'tunnel');
    for(const beat of knocks(s))step(s,'knock',beat);
    assert.ok(s.rescued);
    enter(s,'grass');
    step(s,'catch',recruits(seed)[0]);
    equip(s,2,'Focus Sash');
    assert.deepEqual(s.party.map(p=>p.item),['Sitrus Berry','Expert Belt','Focus Sash']);
    enter(s,'gym');
    assert.equal(s.page,'scout');
    assert.equal(s.fight,1);
    complete(s,true,'',4);
    step(s,'scout');
    assert.equal(s.fight,2);
    complete(s,true,'',4);
    step(s,'verdict','send');
    const replay=start('Rey',seed,2,reload(s));
    assert.deepEqual(replay.memories,[s.route]);
    assert.equal(replay.party.length,0);
  }
});
test('Both Electric switch-ins block the real opener, including after reload',()=>{
  for(const path of ['rescue','sluice']){
    const s=crossing(1,path,3);
    const sim=createBattle(s,0,data);
    const v=resolve(sim,{kind:'switch',slot:1},s,0,data);
    const m=front(v.player);
    assert.equal(m.hp,m.maxHp);
    assert.equal(m.stages.spa,path==='rescue'?0:1);
    const restored=restoreBattle(sim.snapshot());
    const action={kind:'move',slot:path==='rescue'?0:2};
    const continued=resolve(restored,action,s,0,data);
    const direct=resolve(sim,action,s,0,data);
    assert.deepEqual(continued.requests,direct.requests);
    assert.deepEqual(continued.player,direct.player);
    assert.deepEqual(continued.foe,direct.foe);
  }
});
test('The rescue changes the Kaizo leader opening without reading player input',()=>{
  const s=crossing(1,'rescue',3);
  s.lead=1;
  const v=createBattle(s,2,data).view();
  assert.equal(plan(v,s,2,data).name,'Thunderbolt');
  assert.equal(plan(v,{...s,route:'sluice'},2,data).name,'Flash Cannon');
  const next=resolve(createBattle(s,2,data),{kind:'move',slot:3},s,2,data);
  assert.equal(plan(next,s,2,data).kind,'switch');
});
test('Corrupt or unknown chapter saves never enter a run',()=>{
  const s=crossing(0,'rescue');
  s.party[0].name='Unknown';
  assert.throws(()=>reload(s));
  assert.throws(()=>loadState('{"version":2}'));
});
