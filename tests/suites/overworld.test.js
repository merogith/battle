import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const host={};
runInNewContext(readFileSync('data/story/overworld.js','utf8'),host);
const world=host.Overworld;
const visit=(s,id,mark)=>world.act(s,id,world.point(s,id,mark),'lead');
function solve(s,id) {
    const place=world.places[id];
    let result;
    const steps=world.solution(s,id);
    for(const mark of steps) {
        result=visit(s,id,mark);
        assert.ok(result.changed,place.name+' '+mark);
        s=result.state;
    }
    assert.ok(s.places[id].open,place.name+' '+steps);
    assert.ok(world.path(s,id,world.point(s,id,'?')));
    result=visit(s,id,'?');
    assert.equal(result.found,true);
    assert.equal(result.state.places[id].partner,'lead');
    assert.equal(visit(result.state,id,'?').found,false);
    return result;
}
test('every town and route has its own walkable terrain and an always-open main path',()=>{
    assert.equal(world.places.length,19);
    assert.equal(new Set(world.places.map(p=>p.name)).size,19);
    assert.equal(new Set(world.places.map(p=>p.tiles.join(''))).size,19);
    for(const seed of [0,1,2,3,7,9,13,16,24,52,81,1234567,-1]){
        let s=world.restore(null,seed);
        let rewards=0;
        for(let id=0;id<19;id++){
            for(const mark of 'EAB')assert.ok(world.path(s,id,world.point(s,id,mark)),id+' '+mark);
            assert.equal(world.path(s,id,world.point(s,id,'?')),null);
            assert.equal(visit(s,id,'?').changed,false);
            const before=JSON.stringify(s);
            const result=solve(s,id);
            assert.equal(JSON.stringify(s),before);
            if(result.reward)rewards++;
            s=result.state;
            assert.deepEqual(world.restore(JSON.parse(JSON.stringify(s)),seed),s);
        }
        assert.equal(rewards,6);
        assert.equal(world.count(s),19);
        assert.equal(world.count(world.restore(s,seed+1)),0);
    }
});
test('backtracking only reaches discovered places, and a linked discovery opens a shortcut',()=>{
    let s=world.restore(null,3);
    assert.equal(world.permitted(1,2),false);
    assert.equal(world.permitted(9,3),true);
    assert.equal(world.permitted(18,19),false);
    assert.equal(world.permitted(17,-1),false);
    const id=1;
    assert.equal(world.assist(s,id).changed,false);
    s=solve(s,0).state;
    s=world.assist(s,id).state;
    assert.equal(s.places[id].open,true);
    assert.equal(world.count(s),1);
    assert.equal(visit(s,id,'?').found,true);
    assert.equal(world.act(s,id,-1,'bad').changed,false);
    const cleaned=world.restore({...s,places:{1:{pos:999,n:-1,open:false,found:true}}},3);
    assert.equal(world.count(cleaned),0);
    assert.ok(world.path(cleaned,id,world.point(cleaned,id,'E')));
});
test('local stops sit on the open path and distant letters offer a way back',()=>{
    for(let id=0;id<19;id++){
        for(const seed of [0,0xffffffff]){
            const s=world.restore(null,seed);
            const stop=world.waypoint(s,id);
            assert.equal(world.tile(s,id,stop),'.');
            assert.ok(world.path(s,id,world.point(s,id,'E')).includes(stop));
        }
    }
    let s=solve(world.restore(null,2),12).state;
    assert.ok(world.assist(s,3).changed,'the intercom reveals the old lift');
    assert.equal(world.assist(s,4).changed,false,'personal choices still need a decision');
    s=world.restore({version:1,seed:2,places:{0:{n:4}}},2);
    assert.equal(s.places[0].n,0);
    assert.equal(world.act(s,0,world.point(s,0,'B')).message.includes(world.places[0].hook),false);
});
test('two different choices leave a legible record in the journal',()=>{
    const saved=world.restore(null,4);
    const record=mark=>world.letters(visit(visit(saved,4,mark).state,4,'?').state);
    assert.equal(record('A').length,1);
    assert.equal(record('B')[0].name,world.places[4].name);
    assert.match(record('A')[0].text,/cook/);
    assert.match(record('B')[0].text,/stranger/);
    assert.deepEqual([...world.letters(saved)],[]);
});
test('a later letter answers the café decision, even if the player took the roads out of order',()=>{
    const later=solve(world.restore(null,11),6).state;
    const read=mark=>world.describe(visit(later,4,mark).state,6);
    assert.notEqual(read('A'),read('B'));
    assert.match(read('B'),/second cup/);
    assert.doesNotMatch(world.describe(later,6),/second cup/);
});
