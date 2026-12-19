import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const world={};
for(const name of ['field-journey','journey-guide'])runInNewContext(readFileSync('data/story/'+name+'.js','utf8'),world);
const field=world.FieldJourney,guide=world.JourneyGuide;
const make=(id,...m)=>({id,name:'Moss',build:{m}});

test('field moves use the current party, respect legal moves, and give the correct helper credit',()=>{
    for(const [i,move] of ['Flash','Strength','Gust','Quick Attack','Surf','Cut','Thunder Shock','Ember','Fly'].entries()){
        const city=i+1;
        const party=[{...make('egg',move),isEgg:true},make('lead','Splash'),make('friend',move)];
        const plan=field.technique(city,party,()=>true);
        assert.equal(plan.slot.id,'friend');
        assert.equal(plan.move,move);
        assert.equal(field.technique(city,party,()=>false),null);
        assert.equal(field.technique(city,party.slice(0,2),()=>true),null);
        const run={fieldJourney:field.start(42)};
        const next=field.arrive(run,city,'help',{aligned:true,move},plan.slot);
        const restored=field.restore(JSON.parse(JSON.stringify(next)));
        assert.equal(restored.visits[city].partner,'friend');
        assert.equal(restored.visits[city].move,move);
        assert.ok(field.memory(restored,party[2],true).includes(move));
        assert.ok(!field.memory(restored,party[1],true));
    }
});
test('road consequences speak once per arrival and keep real gates, matches and goals visible',()=>{
    const seen=new Set();
    for(let city=1;city<10;city++){
        for(const choice of ['scout','help']){
            const run={fieldJourney:field.arrive({fieldJourney:field.start(19)},city,choice,{aligned:true},make('lead'))};
            const input={city,run,gym:city<9,league:city===9,visitor:'Fire'};
            const briefing=guide.explain(input);
            assert.match(briefing.reason,city===9?/Elite Four/:/Fire/);
            assert.ok(briefing.reason.length<=165);
            assert.ok(!seen.has(briefing.reason));
            seen.add(briefing.reason);
            assert.match(guide.explain({...input,resume:true}).reason,/round/);
            assert.match(guide.explain({...input,gate:'center'}).reason,/Center/);
        }
    }
});
test('no bonded credit for a bypass and forged moves cannot become Hall memories',()=>{
    const lead=make('lead','Flash');
    const f=field.arrive({fieldJourney:field.start(2)},1,'pass',{aligned:true,move:'Flash'},lead);
    assert.ok(!f.visits[1].move);
    assert.equal(f.visits[1].solved,false);
    f.visits[1].move='forged';
    assert.ok(!field.restore(f).visits[1].move);
    assert.equal(field.bond(1,'pass'),null);
    assert.equal(field.bond(5,'help'),'nurture');
    assert.equal(field.bond(2,'scout'),'discipline');
});
