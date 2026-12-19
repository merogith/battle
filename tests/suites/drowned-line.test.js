import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const host={};
const file='data/story/drowned-line.js';
if (existsSync(file)) runInNewContext(readFileSync(file,'utf8'),host);
const game=host.DrownedLine;
const enter=(seed=0,city=8)=>game.restore(null,seed,city);
function doAt(s,mark,choice,city=8) {
    const target=game.locate(s,mark);
    assert.ok(target>=0,mark+' exists on '+s.map);
    const path=game.path(s,target);
    assert.ok(path,mark+' reachable from '+s.pos+' on '+s.map);
    for(const to of path) s=game.act(s,{type:'step',to},city).state;
    return game.act(s,{type:'use',choice},city).state;
}
const travel=(s,map,city=8)=>game.act(s,{type:'travel',map},city).state;
function solve(seed,answer='sign'){
    let s=enter(seed);
    assert.equal(game.path(s,game.locate(s,'D')),null);
    s=doAt(s,'A'); s=doAt(s,'D');
    assert.equal(s.map,1);
    assert.equal(game.path(s,game.locate(s,'W')),null);
    s=doAt(s,'F'); s=doAt(s,'B'); s=doAt(s,'W',answer);
    assert.equal(s.choices[0],answer);
    s=doAt(s,'T'); s=travel(s,2);
    assert.equal(s.map,2);
    assert.equal(game.path(s,game.locate(s,'D')),null);
    s=doAt(s,'V'); s=doAt(s,'U'); s=doAt(s,'D');
    assert.equal(s.map,3);
    s=doAt(s,'K'); s=doAt(s,'W','open');
    s=doAt(s,'T'); s=travel(s,4);
    assert.equal(s.map,4);
    const order=game.order(s);
    s=doAt(s,order[1]); assert.equal(s.sequence,'');
    for(const mark of order) s=doAt(s,mark);
    s=doAt(s,'D'); assert.equal(s.map,5);
    assert.equal(game.path(s,game.locate(s,'W')),null);
    s=doAt(s,'P'); s=doAt(s,'W','keep');
    assert.equal(game.seals(s),3);
    s=doAt(s,'T'); s=travel(s,6);
    assert.equal(s.map,6);
    s=doAt(s,'W','return');
    assert.ok(game.unlocked(s));
    return s;
}
test('all reflected layouts and bell orders can be solved without a particular roster',()=>{
    assert.ok(game,'the exploration engine loads');
    const orders=new Set();
    // Bits 0–6 mirror the seven boards, and seed modulo six chooses the bells.
    // 384 consecutive seeds cover the full joint period of both rules.
    for(let i=0;i<384;i++) {
        const s=solve(i);
        orders.add(game.order(s));
        assert.deepEqual(game.restore(JSON.parse(JSON.stringify(s)),i,9),s);
        assert.equal(doAt(s,'W','burn').choices[3],'return');
    }
    assert.equal(orders.size,6);
});
test('unvisited exits, sealed areas, walls and invalid positions cannot skip progression',()=>{
    const s=enter(5,1);
    for(const map of [1,2,3,4,5,6,42]) assert.equal(travel(s,map,1).map,0);
    assert.equal(game.act(s,{type:'step',to:0},1).state.pos,s.pos);
    assert.equal(game.act(s,{type:'step',to:game.locate(s,'T')},1).state.pos,s.pos);
    const recovered=game.restore({...s,map:5,pos:-2,choices:['fake','bad','other','return'],sequence:'12323'},5,1);
    assert.equal(recovered.map,0);
    assert.equal(game.seals(recovered),0);
    assert.ok(!game.unlocked(recovered));
    assert.deepEqual(s,enter(5,1));
});
test('the tide can be reversed, return trips and clues cannot overwrite a decision',()=>{
    let s=enter(41);
    s=doAt(s,'T'); s=travel(s,2);
    s=doAt(s,'V'); s=doAt(s,'U'); s=doAt(s,'U'); s=doAt(s,'V');
    assert.equal(s.low,false);
    s=doAt(s,'T'); s=travel(s,0);
    s=doAt(s,'A'); s=doAt(s,'D'); s=doAt(s,'F'); s=doAt(s,'B');
    const before=s;
    s=doAt(s,'W','sign');
    assert.equal(before.choices[0],null);
    assert.equal(doAt(s,'W','hide').choices[0],'sign');
    assert.equal(doAt(s,'S').map,0);
    assert.equal(game.seals(s),1);
});
test('out-of-order discoveries retain the original testimony in the casebook',()=>{
    let s=enter(8);
    s=travel(doAt(s,'T'),2);
    s=doAt(s,'V');s=doAt(s,'U');s=doAt(s,'D');s=doAt(s,'K');s=doAt(s,'W','open');
    const observed=game.scene(s,1).lines[0];
    s=travel(doAt(s,'T'),0);
    s=doAt(s,'A');s=doAt(s,'D');s=doAt(s,'F');s=doAt(s,'B');s=doAt(s,'W','sign');
    assert.equal(game.scene(game.restore(s,8,8),1).lines[0],observed);
});

test('lost property opens the return scene only for the actual rescued passenger, even after evolving',()=>{
    let s=solve(18);
    const guest={id:'m_1234',name:'Older traveller'};
    s.recruited='Traveller';s.passengerId=guest.id;
    for(const map of [0,2,4,6]) {
        s=travel(doAt(s,'T'),map);
        if(map===2) s=doAt(s,'V');
        assert.equal(game.homecoming(s,[guest]),null);
        s=doAt(s,'?');
        if(map===2) s=doAt(s,'V');
    }
    s=game.restore(JSON.parse(JSON.stringify(s)),18,8);
    assert.equal(game.homecoming(s,[{id:'m_other',name:s.recruited}]),null);
    assert.equal(game.homecoming(s,[{...guest,isEgg:true}]),null);
    assert.equal(game.homecoming(s,[{id:'starter'},guest]),guest);
    assert.equal(game.homecoming(travel(doAt(s,'T'),0),[guest]),null);
    assert.equal(game.homecoming(game.restore(s,22,8),[guest]),null);
});

test('different actions change later testimony and the next universe',()=>{
    const signed=solve(7), hidden=solve(7,'hide');
    assert.notEqual(game.scene(signed,1).lines.join(),game.scene(hidden,1).lines.join());
    assert.notEqual(game.echo(signed,'remember'),game.echo(signed,'forget'));
    assert.equal(game.echo(enter(2),'remember'),'');
});
