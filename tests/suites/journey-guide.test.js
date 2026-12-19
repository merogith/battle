import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const host={};
runInNewContext(readFileSync('data/story/journey-guide.js','utf8'),host);
const guide=host.JourneyGuide;
test('one town view at a time with a predictable way back',()=>{
    assert.equal(guide.parentOf('menu'),'main');
    assert.equal(guide.parentOf('town'),'main');
    for(const view of ['services','stories','walk','prep'])assert.equal(guide.parentOf(view),'town');
    assert.equal(guide.parentOf('unknown'),'main');
    const starter=guide.explain({city:0,starter:true});
    assert.match(starter.goal,/Oak/);
    assert.match(starter.reason,/lab/i);
    assert.match(guide.explain({city:0,rival:true}).reason,/heal/i);
    assert.match(guide.explain({city:1,gym:true,visitor:'Rock'}).reason,/third/i);
});
test('the current action explains its real gate before mentioning a future destination',()=>{
    const stop={city:1,gate:'center',gym:true,visitor:'Rock'};
    assert.match(guide.explain(stop).reason,/before.*Gym/i);
    assert.match(guide.explain({...stop,gate:'mart'}).reason,/buy/i);
    assert.match(guide.explain({...stop,starter:true}).reason,/partner/);
    assert.match(guide.explain({...stop,camp:true}).reason,/camp/i);
    assert.match(guide.explain({...stop,resume:true}).reason,/round/);
    assert.match(guide.explain({...stop,gate:null}).reason,/Rock/);
    assert.match(guide.explain({city:8,victory:true}).reason,/League/);
    assert.match(guide.explain({city:9,league:true}).reason,/Elite Four/);
    assert.match(guide.explain({city:9,ending:true}).reason,/Hall/);
    assert.match(guide.explain({city:3,road:'Warden’s Track',destination:'Reedmarket City',rival:true}).reason,/Reedmarket/);
    assert.match(guide.explain({city:4,road:'Lakeside Road',wild:true}).reason,/wild/i);
    assert.doesNotMatch(guide.explain({city:4,road:'Lakeside Road'}).reason,/wild/i);
});
test('road guidance distinguishes the crossing from local exploration',()=>{
    for(let i=1;i<=9;i++){
        const info=guide.crossing(i,'Destination',i===9);
        assert.match(info.skip,/^Skip .+ this run$/);
        assert.match(info.action,/Destination/);
        assert.match(info.detail,/optional/i);
        if(i===9)assert.match(info.detail,/spring/);
        else assert.match(info.detail,/before leaving/);
    }
});
