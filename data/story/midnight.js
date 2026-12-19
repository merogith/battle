// The last shift uses legal singles moves and ordinary training budgets.
// Draft against a fixed pool rather than reading a player's team or input.
(function(root) {
    'use strict';
    const shifts=[
        {name:'Wren · The points',style:'balanced',difficulty:'hard',ev:416,max:540,
            roles:['rocks','scout','wall','breaker','scout','priority'],
            hint:'Wren wants you to switch through entry hazards. Try Rapid Spin or Defog, or give a frequent switch Heavy-Duty Boots.'},
        {name:'Mara · Undertow',style:'stall',difficulty:'challenge',ev:468,max:570,
            roles:['burn','wall','scout','breaker','wall','priority'],
            hint:'Mara draws physical attackers into status and recovery. Bring special damage, Taunt or a way to cure burns.'},
        {name:'Ivo · Last departure',style:'aggro',difficulty:'challenge',ev:508,max:600,
            roles:['screens','scout','breaker','priority','setup','setup'],
            hint:'Ivo saves sweepers for the last stretch. Preserve a priority move, Haze or a sturdy answer to boosted attacks.'},
    ];
    const jobs={
        rocks:['Stealth Rock','Spikes','Sticky Web','Toxic Spikes'],
        burn:['Will-O-Wisp','Thunder Wave','Toxic'],
        wall:['Recover','Roost','Slack Off','Synthesis','Soft-Boiled','Morning Sun','Strength Sap'],
        scout:['U-turn','Volt Switch','Flip Turn','Parting Shot'],
        screens:['Reflect','Light Screen','Thunder Wave'],
        breaker:['Knock Off','Close Combat','Earthquake','Ice Beam','Thunderbolt','Flamethrower'],
        priority:['Extreme Speed','Bullet Punch','Mach Punch','Aqua Jet','Ice Shard','Quick Attack','Vacuum Wave','Shadow Sneak'],
        setup:['Dragon Dance','Quiver Dance','Swords Dance','Nasty Plot','Calm Mind','Bulk Up'],
    };
    const physical=['Dragon Dance','Swords Dance','Bulk Up'];
    const special=['Quiver Dance','Nasty Plot','Calm Mind'];
    const abilityOrder=['Multiscale','Intimidate','Regenerator','Magic Guard','Technician','Unaware','Adaptability','Levitate',
        'Sturdy','Natural Cure','Flash Fire','Water Absorb','Volt Absorb','Clear Body','Poison Point','Inner Focus'];
    const items={rocks:'Focus Sash',wall:'Leftovers',scout:'Heavy-Duty Boots',burn:'Rocky Helmet',screens:'Light Clay',
        breaker:'Life Orb',setup:'Lum Berry',priority:'Expert Belt'};
    function draft(round,names,tools,rng,excluded) {
        const shift=shifts[round];
        const used=new Set(),types=new Map(),team=[];
        const candidates=names.map(name=>{
            const b=tools.base(name);
            const total=b.hp+b.atk+b.spa+b.def+b.spd+b.spe;
            return {name,b,total,key:b.baseSpecies||name,tiebreak:rng()};
        }).filter(c=>c.total>=380 && c.total<=shift.max && c.b.hp>1);
        for(const role of shift.roles) {
            const defensive=['burn','rocks','screens','wall'].includes(role);
            const score=({b,total,key,tiebreak})=>total*.35+tiebreak*18+
                (defensive ? b.hp*.85+(b.spd+b.def)*.47 : Math.max(b.atk,b.spa)+b.spe*.79)
                -85*(types.get(b.t1)||0)-55*(types.get(b.t2)||0)-(excluded.has(key)?65:0);
            const pool=candidates.filter(c=>!used.has(c.key)).sort((a,b)=>score(b)-score(a));
            let chosen=null;
            for(const candidate of pool) {
                const {b,name}=candidate;
                const legal=tools.moves(name);
                if(!legal.length)continue;
                const main=b.atk>=b.spa?'Physical':'Special';
                const keyMove=jobs[role].find(m=>legal.includes(m) &&
                    !(main==='Physical'?special:physical).includes(m));
                if(chosen && !keyMove)continue;
                const moves=legal.filter(tools.attack);
                const weight=m=>{
                    const data=tools.info(m);
                    return data.pow*(Math.min(100,Number(data.acc)||100)/100)*
                        (data.type===b.t1||data.type===b.t2?1.5:1)*(data.cat===main?1:.73);
                };
                const offense=moves.filter(m=>{
                    const data=tools.info(m);
                    return data.pow>=40 && data.pow<=130 && !['Self-Destruct','Explosion','Steel Beam','Misty Explosion','Final Gambit',
                        'Hyper Beam','Giga Impact','Frenzy Plant','Blast Burn','Hydro Cannon','Focus Punch','Solar Beam','Solar Blade',
                        'Future Sight','Doom Desire','Dream Eater','Synchronoise','Belch','Last Resort','Tera Blast','Skull Bash',
                        'Meteor Beam','Sky Attack','Razor Wind','Electro Shot','Freeze Shock','Ice Burn','Poltergeist'].includes(m);
                }).sort((a,b)=>weight(b)-weight(a));
                const moveList=new Set(keyMove?[keyMove]:[]);
                const covered=new Set();
                for(const m of offense) {
                    const type=tools.info(m).type;
                    if(!covered.has(type)) { covered.add(type);moveList.add(m); }
                    if(moveList.size===4)break;
                }
                for(const m of offense) {if(moveList.size===4)break;moveList.add(m);}
                if(moveList.size<4)continue;
                const abilities=Object.values(b.abilities||{}).filter(Boolean);
                const a=abilityOrder.find(v=>abilities.includes(v))||abilities[0]||'None';
                if(['Truant','Slow Start','Defeatist'].includes(a))continue;
                const atk=main==='Physical'?'atk':'spa';
                const evs={hp:0,def:0,spd:0,atk:0,spa:0,spe:0};
                const best=defensive?'hp':atk;
                evs[best]=Math.min(252,shift.ev/2&~3);
                evs[defensive?(b.def<b.spd?'def':'spd'):'spe']=Math.min(252,shift.ev-evs[best]);
                evs[defensive?atk:'hp']=Math.max(0,shift.ev-504);
                const n=defensive?(main==='Physical'?'Careful':'Bold'):(main==='Physical'?'Jolly':'Timid');
                const build={m:[...moveList],a,n,evs,ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},
                    gimmick:'STANDARD',teraType:null,_isShiny:false,i:''};
                build.i=[items[role],'Sitrus Berry','Leftovers'].find(item=>tools.item(name,build,item))||'';
                if(!build.m.every(m=>tools.fits(m,build)))continue;
                chosen={name,build,key:candidate.key,b};
                if(keyMove)break;
            }
            if(!chosen)return [];
            used.add(chosen.key);
            for(const t of [chosen.b.t1,chosen.b.t2]) if(t)types.set(t,(types.get(t)||0)+1);
            team.push({name:chosen.name,build:chosen.build});
        }
        for(const key of used)excluded.add(key);
        return team;
    }
    root.MidnightExpress=Object.freeze({draft,shifts});
})(globalThis);
