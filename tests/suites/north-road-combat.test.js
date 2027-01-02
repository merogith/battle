import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBattle,restoreBattle,resolve,plan,front,multiplier,speed,kit} from '../../data/story/first-badge/combat.js';
import {arena,builder,scout} from '../../data/story/first-badge/arena.js';

const read=file=>JSON.parse(readFileSync('data/'+file+'.json','utf8'));
const data={species:read('species')[9],chart:read('type-chart'),moves:read('moves')[9]};
function run(fight,difficulty=1,route='rescue'){
  const names=['Tepig',route==='rescue'?'Drilbur':'Electrike','Mankey'];
  const party=names.map((name,i)=>({name,style:'swift',item:['Sitrus Berry','Focus Sash','Expert Belt'][i]}));
  return {fight,difficulty,route,seed:1,lead:1,zone:2,rival:true,party,buoy:true,since:0};
}
const build=s=>createBattle(s,s.fight,data);
const command=(game,s,slot,kind='move')=>resolve(game,{kind,slot},s,s.fight,data);
const reboot=game=>restoreBattle(JSON.parse(JSON.stringify(game.snapshot())));

test('Day Care fields the selected partner only, while team edits still reach every reserve',()=>{
  const s=run(3);
  const sim=build(s), v=sim.view();
  assert.deepEqual(v.player.map(m=>m.name),['Drilbur']);
  assert.deepEqual(v.requests.p1.switches,[]);
  assert.equal(front(v.foe).name,'Eevee');
  assert.equal(plan(v,s,3,data).name,'Tail Whip');
  assert.equal(command(sim,s,3).player[0].stages.def,-1);
  assert.match(builder(s,data,2),/Brick Break/);
  assert.match(scout(s,data),/Pick one partner/);
});

test('The raid telegraphs real simulator actions and keeps its ward across exact-turn restore',()=>{
  const s=run(4);
  const sim=build(s);
  const afterHit=command(sim,s,1);
  const ward=afterHit.boss.phases.find(p=>p.kind==='categoryWard');
  assert.equal(ward.category,'Physical');
  assert.equal(plan(afterHit,s,4,data).name,'Tailwind');
  assert.match(arena({...s,battle:sim.snapshot()},data),/Physical guard −50%/);
  const restored=reboot(sim);
  const uninterrupted=command(sim,s,3), afterRestore=command(restored,s,3);
  assert.deepEqual(afterRestore.boss,uninterrupted.boss);
  assert.deepEqual(afterRestore.foe,uninterrupted.foe);
  assert.equal(afterRestore.sides.p2.tailwind,3);
  assert.ok(!afterRestore.boss.phases.some(p=>p.kind==='categoryWard'));
  assert.equal(plan(afterRestore,s,4,data).name,'Shadow Ball');
  assert.match(arena({...s,battle:sim.snapshot()},data),/Incoming • Shadow Ball/);
  assert.ok(command(reboot(restored),s,1).events.some(e=>e.side==='p2'&&e.detail==='Shadow Ball'));
});

test('Both crossing rewards can beat the raid on Normal with a planned build',()=>{
  for(const route of ['rescue','sluice']){
    const s=run(4,1,route);
    s.party[1].style='solid';
    s.party[1].item='Eviolite';
    const game=build(s);
    for(const slot of route==='rescue'?[1,3,1,1,1]:[1,1,0,0,0]){
      if(game.view().phase==='ended')break;
      command(game,s,slot);
    }
    assert.equal(game.view().winner,'p1',route);
  }
});

test('The bakery reverses speed with a native Trick Room and one less opponent on Story',()=>{
  const s=run(5);
  const game=build(s);
  assert.equal(game.view().foe.length,3);
  assert.equal(build(run(5,0)).view().foe.length,2);
  assert.equal(command(game,s,0).field.trickRoom,4);
  assert.match(arena({...s,battle:game.snapshot()},data),/Trick Room .* 4 turns left/);
  const next=command(reboot(game),s,0);
  assert.equal(next.field.trickRoom,3);
  const secondTurn=next.events.slice(next.events.findIndex(e=>e.text==='Turn 2'));
  assert.equal(secondTurn.find(e=>e.tag==='move').side,'p2');
});

test('Hard Voltorb variant shows Air Balloon until an actual hit pops it',()=>{
  const s={...run(1,2),seed:128};
  const game=build(s),v=game.view();
  const ground=v.requests.p1.moves[0];
  assert.equal(multiplier(ground,front(v.foe),data),0);
  assert.match(scout(s,data),/Pop its Air Balloon/);
  const next=command(game,s,1);
  assert.equal(multiplier(ground,front(next.foe),data),2);
});

test('A seeded Kaizo bakery win is possible on either crossing without rerolling',()=>{
  for(const route of ['rescue','sluice']){
    const s=run(5,3,route), bridge=route==='rescue';
    if(!bridge)s.party[0].name='Quaxly';
    s.lead=bridge?0:1;
    s.party.forEach((p,i)=>{
      p.item=['Eviolite','Expert Belt','Focus Sash'][i];
      p.style='solid';
    });
    let game=build(s);
    const script=bridge?'1111000b00':'1112a110c0';
    // Digits select zero-based moves and letters select team slots a, b and c.
    for(const entry of script){
      const swap=['a','b','c'].indexOf(entry);
      command(game,s,swap<0?Number(entry):swap,swap<0?'move':'switch');
      if(game.view().phase!=='ended')game=reboot(game);
    }
    assert.equal(game.view().winner,'p1',route);
  }
});

test('Normal Gym coverage punishes a visible immunity but rewards switching into a telegraphed Electric move',()=>{
  for(const fight of [1,2]){
    const s=run(fight,1,'sluice');
    assert.equal(plan(build(s).view(),s,fight,data).name,fight===1?'Swift':'Mirror Shot');
    s.lead=0;
    const sim=build(s);
    assert.equal(plan(sim.view(),s,fight,data).name,fight===1?'Thunder Shock':'Shock Wave');
    const lead=front(command(sim,s,1,'switch').player);
    assert.equal(lead.name,'Electrike');
    assert.equal(lead.stages.spa,1);
    assert.equal(lead.hp,lead.maxHp);
  }
});

test('Tea choices unlock mutually exclusive items with real simulator effects',()=>{
  const s=run(5);
  s.tea='wren';
  assert.ok(kit(s).includes('Macho Brace')&&!kit(s).includes('Air Balloon'));
  const regular=front(build(s).view().player);
  s.party[1].item='Macho Brace';
  const sim=build(s), slow=front(sim.view().player);
  assert.equal(speed(slow,{}),Math.floor(speed(regular,{})/2));
  assert.equal(slow.item,'Macho Brace');
  assert.match(builder(s,data,1),/Halve Speed/);
  const v=command(sim,s,0);
  assert.ok(v.field.trickRoom>0);
  s.tea='asa';
  assert.ok(kit(s).includes('Air Balloon')&&!kit(s).includes('Macho Brace'));
  s.party[1].item='Air Balloon';
  const airborne=front(build(s).view().player);
  assert.equal(airborne.item,'Air Balloon');
  assert.equal(multiplier({type:'Ground',category:'Physical'},airborne,data),0);
});
