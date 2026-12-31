import {id,partners,supplies,trainers,kit,team,createBattle,restoreBattle,front,speed,plan,multiplier} from './combat.js';
import {esc,btn,primary,sprite,person,backdrop,placesArt,pokemon,types} from './ui.js';

const frames=['“If you can beat my Shinx, you can get past the first relay. I’m throwing Electric first.”',
  '“Keep the relay live until the motor catches. If you drop, we’ll run it again.”',
  '“What you do with those names is your business. First, make the meter move.”'];

export function roster(mons) {
  return mons.map(m=>`<div class="row">${sprite(m.name)}<div>
    <b>${m.name}</b> ${types(m.types)}<small>${m.ability}${m.item?' • '+m.item:''} • Speed ${speed(m,{})}</small>
    <small>${m.moves.map(a=>a.name).join(' / ')}</small></div></div>`).join('');
}
function leadList(s) {
  return `<div class="actions leads">${s.party.map((m,i)=>btn(
    `${sprite(m.name)}<span>${s.lead===i?'★ ':''}${m.name}<small>${m.item||'No item'}</small></span>`,'lead',i,s.lead===i?'chosen':'' )).join('')}</div>`;
}
export function builder(s,data,index){
  const list=team(s), m=list[index],p=s.party[index],profile=partners[m.name];
  const moves=m.moves.map(n=>data.moves[id(n)]);
  const mon=createBattle(s,s.fight||0,data).view().player[index];
  return `<div class="actions leads">${list.map((x,i)=>btn(sprite(x.name)+x.name,'edit',i,i===index?'chosen':'' )).join('')}</div>
    <div class="spread"><div>${pokemon(m.name,data)}<small>Lv. 50 • ${m.ability} • ${profile.role}</small></div>
      ${btn(index===s.lead?'★ Lead':'Set lead','lead',index,index===s.lead?'chosen':'')}</div>
    <div class="stats">HP ${mon.maxHp} • Atk ${mon.stats.atk} • Def ${mon.stats.def} • SpA ${mon.stats.spa} • SpD ${mon.stats.spd} • Speed ${speed(mon,{})}</div>
    <div class="actions">${['swift','solid'].map((style,i)=>btn(i?'Power + HP':'Power + Speed','train',style,p.style===style?'chosen':'')).join('')}</div>
    <label class="equip">Item <select data-slot="${index}">${['',...kit(s)].map(item=>{
      const donor=s.party.find(x=>item&&x.item===item&&x!==p);
      return `<option ${item===p.item?'selected':''} value="${item}">${item||'None'}${donor?' ↔ '+donor.name:''}</option>`;
    }).join('')}</select></label>
    <small>${supplies[m.item]||'Choose an item above.'} Held items swap between partners.</small>
    ${moves.map(m=>`<div class="moveinfo">${types([m.type])} <b>${m.name}</b> • ${m.category} ${m.basePower||''}<small>${esc(m.shortDesc||m.desc||'')}</small></div>`).join('')}
    ${btn('Swap '+m.moves[3]+' for '+(p.alternate?profile.moves[3]:profile.alternate),'alternate')}`;
}
export function scout(s,data){
  const t=trainers[s.fight], v=createBattle(s,s.fight,data).view();
  const advice=s.fight===2&&s.route==='rescue'?'Drilbur’s Mold Breaker bypasses Sturdy. Bulldoze hits Magnemite for 4× damage. Be ready for a switch or revenge attack.':s.fight===1&&!s.difficulty?'Voltorb opens with Thunder Shock. Block it with your second partner.':t.plan;
  const intel=s.fight===2?(s.route==='rescue'?'Iona jams the relay. The first call is Electric.':'The wiring diagram marks Steel coverage. Electrike resists it. '):'';
  return `<section class="pane scout">
    <div class="rival">${person(t.sprite)}<div><div class="micro">${t.title}</div><h2>${t.name}</h2><p>${frames[s.fight]}</p></div></div>
    <div class="duo"><div><h3>Opposing team</h3>${roster(v.foe)}</div>
    <div class="notes"><h3>Field notes</h3><p>${advice}</p>
    ${intel?'<p>'+intel+'</p>':''}${s.buoy&&s.fight?'<b>Radio on • Two calls audible</b>':''}</div></div>
    <div class="spread"><h3>Pick your lead</h3>${btn('Moves & items','team')}</div>
    ${leadList(s)}
    <div class="actions">${primary('Battle '+t.name,'battle')}${btn('Back to map','map')}</div>
    <small>Level 50 singles • Full heal after every match • Free retries</small>
  </section>`;
}

const labels={atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe',acc:'Acc',eva:'Eva'};
function hud(side,field,mine) {
  // On a replacement prompt the active slot can have just been vacated.
  const mon=front(side)||side.find(m=>m.fainted);
  if(!mon)return '';
  const hp=100*mon.hp/mon.maxHp;
  const states=[mon.status,...Object.entries(mon.stages).filter(([,n])=>n).map(([k,n])=>labels[k]+(n>0?'+':'')+n),
    ...['reflect','lightScreen','tailwind'].filter(k=>field[k]).map(k=>k+' '+field[k])].filter(Boolean).join(' • ');
  return `<div class="fighter ${mine?'mine':'theirs'}">
    ${mon.hp?sprite(mon.name,mine):''}
    <div class="hud"><div class="spread"><b>${mon.name}</b><span>${side.map(m=>m.hp?'●':'○').join(' ')}</span></div>
      <div class="health"><div style="width:${hp}%;background:${hp<=25?'#fa7077':hp<=50?'#ffcd68':'#66dbaf'}"></div></div>
      <small>${mon.hp}/${mon.maxHp} HP • Speed ${speed(mon,field)}</small>
      <small>${mon.types.join('/')} • ${mon.ability}${mon.item?' • '+mon.item:''}</small>
      ${states?'<strong>'+states+'</strong>':''}
    </div></div>`;
}

function attack(m,mon,target,data){
  const eff=multiplier(m,target,data);
  const desc=esc(data.moves[m.id]?.shortDesc||'');
  const status=m.category==='Status', late=m.id==='fakeout'&&!mon.fakeOutOk;
  const tip=late?'Only works on entry':status?desc:(m.power||'Var.')+' '+m.category+' • '+(m.accuracy===true?'Always hits':m.accuracy+'% hit');
  const impact=late?'Fails':status?'':eff===0?'Immune':eff+'×';
  return btn(`<span class="spread"><b>${m.name}</b><strong>${impact}</strong></span>
    <span>${types([m.type])} ${m.priority>0?'Priority • ':''}${m.pp??'–'} PP</span>
    <small>${tip}</small>`,'move',m.slot,'move '+(eff>1?'effective':eff<1||late?'weak':''),m.disabled);
}
export function journalEvents(events){
  return events.map(e=>e.tag==='turn'?`<h3>${esc(e.text)}</h3>`:`<div>${esc(e.text)}</div>`).join('');
}
export function arena(s,data){
  const v=restoreBattle(s.battle).view(),req=v.requests.p1,foe=front(v.foe),me=front(v.player);
  const t=trainers[s.fight],change=req.phase==='replace';
  const actions=req.moves.map(m=>attack(m,me,foe,data)).join('');
  const bench=req.switches.map(i=>{
    const m=v.player[i];
    return btn(`${sprite(m.name)}<span>${m.name} • ${m.hp}/${m.maxHp}<small>${m.types.join('/')} • ${m.ability}</small></span>`,'switch',i,change?'chosen':'');
  }).join('');
  const calls=!s.difficulty||(s.buoy&&s.fight&&v.turn<=2);
  const enemy=!change&&calls?plan(v,s,s.fight,data):null;
  const hint=change?'Choose your next partner.':enemy?.name?'Incoming • '+(enemy.kind==='switch'?'Switch to ':'')+enemy.name:
    v.turn===1&&(!s.fight||s.fight===2&&s.route==='rescue')?'Electric opening • '+s.party[1].name+' can block it.':'Choose a move or switch.';
  const lines=v.events.filter(e=>e.index>=s.since&&e.tag!=='turn');
  return `<section class="pane battle">
    <div class="spread"><h3>${t.name} • Turn ${v.turn}</h3>
      <div class="actions">${btn('Inspect','inspect')}${btn('Log','log')}${btn('Retry','retry')}</div></div>
    <div class="arena" style="--art:${backdrop(placesArt[s.zone])}">
      ${hud(v.foe,v.sides.p2,false)}${hud(v.player,v.sides.p1,true)}
    </div>
    <div class="latest" aria-live="polite">${lines.map(e=>esc(e.text)).join(' ')}</div>
    <p class="objective"><b>◆</b> ${hint}</p>
    <div class="moves">${actions}</div>
    ${bench?`<h3>${change?'Send out':'Switch'}</h3><div class="actions leads">${bench}</div>`:''}
  </section>`;
}

// Present the committed turn in simulator order. This never drives battle state.
export async function playTurn(events,data) {
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const field=document.querySelector('.arena');
  if(!field)return;
  const actor=side=>field.querySelector(side==='p1'?'.mine':'.theirs');
  const message=document.querySelector('.latest');
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let color='';
  for(const event of events){
    const {tag,side,subject,detail,text}=event;
    if(!side)continue;
    const container=actor(side),image=container.querySelector('img');
    if(tag==='switch'){
      if(image)image.remove();
      container.insertAdjacentHTML('beforeend',sprite(subject,side==='p1'));
      container.querySelector('.hud').style.visibility='hidden';
      message.textContent=text;
      await delay(190);
    }else if(tag==='move'){
      message.textContent=text;
      color=data.moves[id(detail)]?.type||'Normal';
      const x=side==='p1'?1:-1;
      image?.animate([{translate:'0px'},{translate:x*21+'px '+(-x*9)+'px'},{translate:'0px'}],{duration:270,easing:'ease-out'});
      await delay(145);
    }else if(tag==='-damage'||tag==='-heal'){
      const hit=tag==='-damage';
      const burst=document.createElement('span');
      burst.className='burst '+(hit?color:'Grass');
      container.append(burst);
      image?.animate([{filter:'brightness(2)'},{filter:'brightness(1)'}],{duration:240});
      const [hp,max]=detail.split('/').map(n=>Number.parseInt(n,10));
      const bar=container.querySelector('.health div');
      if(max||hp===0)bar.style.width=(max?100*hp/max:0)+'%';
      message.textContent+=' '+text;
      await delay(205);
      burst.remove();
    }else if(tag==='faint'){
      if(image)image.style.opacity=0;
      message.textContent=text;
      await delay(215);
    }else if(['-immune','-miss','-fail','-activate','-ability','-boost','-unboost','-status'].includes(tag)){
      message.textContent+=' '+text;
      await delay(140);
    }
  }
}
