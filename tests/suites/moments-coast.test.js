import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const host={};
runInNewContext(readFileSync(new URL('../../data/story/moments-coast.js',import.meta.url),'utf8'),host);
const coast=host.CoastMoments;
const tags=[['boat','glider'],['ticket'],['key'],['roast','steam'],['syrup','brittle'],['seal']];
const make=(id,tag,seed=1,echo='')=>Object.freeze({
    id,seed,echo,road:'',lead:'<unsafe-name>',prior:Object.freeze(tag?{[id-1]:tag}:{}),
});
const play=(ctx,path=[])=>coast[ctx.id].play(ctx,Object.freeze(path));
const ids=frame=>Array.from(frame.choices,c=>c[0]);

function explore(ctx,path=[],previous='') {
    const frame=play(ctx,path);
    const at=ctx.id+' '+path.join('/');
    assert.deepEqual(frame,play(ctx,path),'deterministic '+at);
    assert.ok(frame.text.trim().length,at);
    assert.match(frame.art,/<path /);
    assert.doesNotMatch(frame.art,/<(?:svg|script|image|text|foreignObject|unsafe-name)|(?:href|on\w+)=|NaN|undefined|Infinity/i,at);
    assert.notEqual(frame.art,previous,'visible change '+at);
    if(frame.done){
        assert.ok(path.length>=2&&path.length<=6,at);
        assert.equal(frame.choices,undefined);
        return [frame.done];
    }
    assert.ok(path.length<6,at);
    assert.ok(frame.choices.length>=1&&frame.choices.length<=4,at);
    assert.equal(new Set(ids(frame)).size,frame.choices.length,at);
    return frame.choices.flatMap(([id,label])=>{
        assert.match(id,/^[a-z][a-z0-9]*$/);
        assert.ok(label.length<=32&&label.length>0,at+' '+label);
        return explore(ctx,[...path,id],frame.art);
    });
}

test('every coast route finishes, with or without a previous discovery',()=>{
    assert.deepEqual(Object.keys(coast),['0','1','2','3','4','5']);
    for(let id=0;id<6;id++){
        assert.ok(coast[id].cue.length<=48);
        for(const seed of [0,1,2,7,0xffffffff]){
            for(const tag of [null,...(tags[id-1]||[])]) {
                const seen=new Set(explore(make(id,tag,seed)));
                assert.deepEqual(seen,new Set(tags[id]),'stop '+id+' after '+tag);
            }
        }
    }
});

test('each remembered ending offers a different way to start folding',()=>{
    const plain=play(make(0));
    const echoes=['light','letter','song'].map(echo=>{
        const ctx=make(0,null,5,echo);
        const first=play(ctx);
        assert.notEqual(first.text,plain.text);
        assert.ok(first.choices.length>plain.choices.length);
        assert.deepEqual(new Set(explore(ctx)),new Set(tags[0]));
        return first.text;
    });
    assert.equal(new Set(echoes).size,3);
});

test('every result unlocks a usable action at the following stop',()=>{
    for(let id=1;id<=5;id++){
        const standard=ids(play(make(id)));
        for(const tag of tags[id-1]){
            const ctx=make(id,tag);
            const extra=ids(play(ctx)).find(key=>!standard.includes(key));
            assert.ok(extra,'action for '+tag);
            assert.ok(explore(ctx,[extra]).length,'complete using '+tag);
        }
    }
});

test('Wren’s card bypasses both punches and his key controls the two kitchen outcomes',()=>{
    assert.ok(!ids(play(make(2))).includes('card'));
    const flint=make(2,'ticket');
    assert.deepEqual(ids(play(flint,['card'])),['out']);
    for(const path of [['card'],['blank','left','right'],['blank','right','left']]){
        assert.equal(play(flint,[...path,'out']).done,'key');
    }
    for(const [rail,heat,dish,bait] of [['up','roast','brittle','crumb'],['down','steam','syrup','drop']]){
        assert.equal(play(make(3,'key'),['key',rail]).done,heat);
        assert.equal(play(make(4,heat),[heat,'pour']).done,dish);
        assert.deepEqual(ids(play(make(5,dish),[bait])),['gold','red']);
    }
});

test('local guidance recovers the missed hook and crossed cords on either seed',()=>{
    for(const [seed,wrong,bottom,top] of [[0,'right','gold','red'],[9,'left','red','gold']]){
        const road=make(1,null,seed);
        assert.deepEqual(ids(play(road,[wrong])),['swing']);
        assert.equal(play(road,[wrong,'swing','sink','haul']).done,'ticket');
        const wood=make(5,null,seed);
        const path=['shelter','quiet',bottom];
        assert.deepEqual(ids(play(wood,path)),[top]);
        assert.equal(play(wood,[...path,top,'free']).done,'seal');
    }
});

test('one continuous delivery leaves the bird seal for the Lindenbell light table',()=>{
    const prior={};
    for(let id=0;id<=5;id++){
        const ctx={...make(id),prior,lead:'Pip',road:'help'};
        const path=[];
        let frame=play(ctx,[...path]);
        while(!frame.done){
            assert.ok(path.length<6);
            const known=ids(play(make(id)));
            path.push(ids(frame).find(key=>!known.includes(key))||ids(frame)[0]);
            frame=play(ctx,[...path]);
        }
        prior[id]=frame.done;
        if(id===5){
            assert.match(frame.text,/bird/i);
            assert.match(frame.text,/Lindenbell/);
        }
    }
    assert.equal(prior[5],'seal');
});
