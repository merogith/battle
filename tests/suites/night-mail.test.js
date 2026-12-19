import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const world = {};
const load = name => runInNewContext(readFileSync('data/story/'+name+'.js','utf8'),world);
load('overworld');
for (const region of ['coast','lake','summit']) load('moments-'+region);
load('night-mail');
const mail=world.NightMail;
const maps=world.Overworld;

test('the last post office works alone and can leave three different traces',()=>{
    for (const mark of ['light','song','letter']) {
        const s=mail.start(42);
        const first=mail.move(s,18,'knock','Eve');
        assert.equal(s.entries.length,0);
        const restored=mail.restore(JSON.parse(JSON.stringify(first)),42);
        assert.equal(mail.view(restored,18).path.length,1);
        assert.equal(mail.view(restored,18).lead,'Eve');
        assert.deepEqual(JSON.stringify(mail.move(restored,18,null)),JSON.stringify(s));
        const sent=mail.move(restored,18,mark);
        assert.equal(mail.trace(sent),mark);
        assert.equal(mail.view(sent,18).done,mark);
        assert.equal(mail.move(sent,18,'knock'),null);
        assert.equal(mail.move(sent,18,null),null);
        assert.equal(mail.trace(mail.restore(sent,43)),'');
        assert.equal(mail.start(7,mail.trace(sent)).echo,mark);
    }
});
test('unearned shortcuts, corrupt choices and stale records are ignored',()=>{
    const s=mail.start(0,'invented');
    assert.equal(s.echo,'');
    assert.equal(mail.move(s,18,'lamp'),null);
    assert.equal(mail.move(s,18,'letter'),null);
    assert.equal(mail.move(s,19,'start'),null);
    const entries=[{id:18,path:['lamp','letter'],done:'letter'},{id:18,path:['knock','hacked']},{id:'18',path:['knock','light']}];
    assert.equal(mail.restore({...s,entries},0).entries.length,0);
    assert.equal(mail.restore(null,44).seed,44);
});
test('a partner can reveal a hidden path without claiming the letter or superseding a fork',()=>{
    const s=maps.restore(null,42);
    assert.equal(maps.assist(s,0).changed,false);
    const opened=maps.assist(s,0,true);
    assert.ok(opened.changed);
    assert.equal(maps.count(opened.state),0);
    assert.equal(maps.assist(opened.state,0,true).changed,false);
    assert.equal(maps.assist(s,4,true).changed,false);
    const found=maps.act(opened.state,0,maps.point(opened.state,0,'?'),'my-lead');
    assert.equal(maps.count(found.state),1);
    assert.equal(found.state.places[0].partner,'my-lead');
});

function finish(state,id,road='pass',shortcut=true){
    for(let i=0;i<6;i++){
        const step=mail.view(state,id,'Pip',road);
        assert.ok(step.choices.length<=4);
        const action=shortcut&&step.earned?.length?step.earned[0]:step.choices[0][0];
        state=mail.move(state,id,action,'Pip',road);
        const restored=mail.restore(JSON.parse(JSON.stringify(state)),state.seed);
        assert.equal(JSON.stringify(restored),JSON.stringify(state),'round trip at '+id);
        if(mail.view(state,id).done)return state;
    }
    assert.fail('no ending at '+id);
}
test('all nineteen stops can stand alone, or carry a visible clue and a new action to the next stop',()=>{
    for(const seed of [0,42,4294967295]){
        let state=mail.start(seed);
        for(let id=0;id<19;id++){
            const solo=mail.start(seed);
            assert.ok(finish(solo,id).entries[0].done);
            if(id){
                assert.notEqual(mail.glimpse(state,id),mail.glimpse(solo,id),'sign at '+id);
                assert.ok(mail.view(state,id).earned.length,'handoff at '+id);
            }
            state=finish(state,id);
            assert.equal(state.entries.length,id+1);
        }
        assert.match(mail.view(state,18).text,/badge over/);
        for(const echo of ['letter','song','light']){
            const replay=mail.start(26,echo);
            assert.ok(mail.view(replay,0).earned.includes('memory'));
            assert.notEqual(mail.glimpse(replay,0),mail.glimpse(mail.start(26),0));
            assert.equal(replay.entries.length,0);
        }
    }
});
test('helping and scouting provide alternatives in each Gym town, even on runs with no earlier letters',()=>{
    for(let id=2;id<=16;id+=2){
        const state=mail.start(id);
        assert.equal(mail.view(state,id,'Pip','pass').earned.length,0);
        for(const road of ['help','scout']){
            const step=mail.view(state,id,'Pip',road);
            assert.equal(step.earned.length,1);
            const next=finish(state,id,road);
            assert.equal(next.entries[0].path[0],step.earned[0]);
            assert.equal(next.entries[0].road,road);
        }
    }
});
test('late completion, even of a previously started scene, never rewrites another stop',()=>{
    let s=mail.move(mail.start(4),0,'rail','Pip');
    s=mail.move(s,1,'left','Fern');
    const frozen=JSON.stringify(mail.view(s,1));
    s=finish(s,0);
    assert.equal(JSON.stringify(mail.view(mail.restore(s,4),1)),frozen);
    s=mail.move(s,1,null);
    assert.ok(mail.view(s,1).earned.includes('pull'));
    const forged=JSON.parse(JSON.stringify(s));
    forged.entries[0].done='glider';
    assert.equal(mail.restore(forged,4).entries[0].done,'boat');
});
