// Screen a fixed challenge with two simple team policies in the shipped simulator.
// This is a relative check, never an estimate of a human clear rate.
import {chromium} from 'playwright';
import {Dex} from '@pkmn/sim';
import {ClassicSimulation} from '../competitive/classic-simulation.mjs';
import assert from 'node:assert/strict';

const url=new URL(process.env.BATTLE_TEST_URL||'http://127.0.0.1:5173/battle.html');
url.searchParams.set('testmega','1');
const browser=await chromium.launch({executablePath:process.env.BATTLE_TEST_CHROMIUM});
const entries=[];
try {
    const page=await browser.newPage({serviceWorkers:'block'});
    await page.addInitScript(()=>{window.__testHarness=true;});
    await page.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__testReady,{},{timeout:120000});
    await page.evaluate(async()=>{await window.__testReady;});
    await page.locator('#screen-story-city').waitFor({timeout:90000});
    await page.locator('#app-loading-overlay').waitFor({state:'hidden',timeout:90000});
    const masks=Array.from({length:9},(_,i)=>[i+1]);
    masks.push(masks.flat());
    for(const gens of masks) {
        const sample=await page.evaluate(gens=>{
            const story=window.__storyTest;
            const source=story.midnightTeams(gens);
            const identical=JSON.stringify(source)===JSON.stringify(story.midnightTeams(gens));
            const pack=(party,trained=true)=>party.map(({name,build})=>{
                const kit=structuredClone(build);
                if(!trained) { kit.i='';kit.evs={hp:0,def:0,spd:0,atk:0,spa:0,spe:0};kit.n='Hardy'; }
                const m=window.buildPokemon(name,kit,()=>0.5);
                return {name,stats:m.stats,ability:m.ability,item:m.item,maxHp:m.maxHp,currentHp:m.maxHp,
                    moves:m.moves.map(({name,pp,maxPp})=>({name,pp,maxPp}))};
            });
            const rosters=[0,1,2,3,4,5].map(offset=>{
                const seen=new Set(), lineup=[];
                for(let i=0;i<6;i++) {
                    for(let n=0;n<3;n++) {
                        const slot=source[(i*(offset<3?1:2)+offset+n)%3][i];
                        if(slot && !seen.has(slot.name)){seen.add(slot.name);lineup.push(slot);break;}
                    }
                }
                if(offset>=3) lineup.reverse();
                return {trained:pack(lineup),basic:pack(lineup,false)};
            });
            return {source,identical,parties:source.map(p=>pack(p)),rosters};
        },gens);
        assert.ok(sample.identical,'stable sets for '+gens);
        for(const [i,party] of sample.source.entries()){
            assert.equal(new Set(party.map(m=>m.name)).size,6,'six legal slots for '+gens+' round '+(i+1));
            const ev=[416,468,508][i];
            for(const mon of party){
                assert.ok(gens.includes(Dex.species.get(mon.name).gen),mon.name+' generation');
                assert.equal(mon.build.m.length,4);
                assert.equal(Object.values(mon.build.evs).reduce((a,b)=>a+b,0),ev);
                assert.ok(Object.values(mon.build.evs).every(v=>v<=252 && v%4===0));
                assert.ok(mon.build.m.every(m=>Dex.moves.get(m).exists),mon.name+' move names');
            }
        }
        console.log('Gen',gens.join(','),sample.source.map(p=>p.map(m=>m.name).join(' / ')).join(' | '));
        entries.push(sample);
    }
} finally {await browser.close();}
function score(mon,foe,move) {
    const data=Dex.moves.get(move.id||move.name);
    if(data.category==='Status'||!Dex.getImmunity(data.type,foe.types))return 0;
    const value=data.category==='Physical'?mon.stats.atk/foe.stats.def:mon.stats.spa/foe.stats.spd;
    return value*(data.basePower||50)*2**Dex.getEffectiveness(data.type,foe.types)
        *(mon.types.includes(data.type)?1.5:1)*(data.accuracy===true?1:data.accuracy/100);
}
function pick(view,p1,prepared){
    const req=p1?view.requests.p1:view.requests.p2;
    if(req.phase==='wait'||req.phase==='ended')return null;
    const party=p1?view.player:view.foe;
    const mon=party.find(m=>m.active),foe=(p1?view.foe:view.player).find(m=>m.active);
    const strength=i=>Math.max(...party[i].moves.map(m=>score(party[i],foe,m)));
    if(req.phase==='replace'){
        const [slot]=prepared&&foe?[...req.switches].sort((a,b)=>strength(b)-strength(a)):req.switches;
        return {kind:'switch',slot};
    }
    const moves=req.moves.filter(m=>!m.disabled);
    if(!moves.length)return null;
    const best=moves.sort((a,b)=>score(mon,foe,b)-score(mon,foe,a))[0];
    return {kind:'move',slot:best.slot};
}
const totals=[];
for(let round=0;round<3;round++) {
    for(const trained of [false,true]) {
        let wins=0,stalls=0,n=0,turns=0;
        const byGen=[];
        for(const {parties,rosters} of entries) {
            const previous=wins;
            for(const team of rosters) {
                assert.equal(team.trained.length,6);
                for(const seed of [17,253,412,910]) {
                    const session=new ClassicSimulation({seed,playerParty:structuredClone(trained?team.trained:team.basic),foeParty:structuredClone(parties[round])});
                    let view=session.view();
                    for(let step=0;step<140 && view.phase!=='ended';step++) {
                        const p1=pick(view,true,trained),p2=pick(view,false,true);
                        if(p1)view=session.choose('p1',p1);
                        if(p2)view=session.choose('p2',p2);
                    }
                    n++;turns+=view.turn;
                    if(view.winner==='p1')wins++;
                    if(!view.winner)stalls++;
                }
            }
            byGen.push(wins-previous);
        }
        totals.push({round:round+1,trained,wins,n,stalls,meanTurns:Math.round(10*turns/n)/10,byGen:byGen.join(',')});
    }
}
console.table(totals);
