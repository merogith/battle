import {id,partners,supplies,trainers,kit,team,createBattle,restoreBattle,front,speed,plan,multiplier} from './combat.js';
import {esc,btn,primary,sprite,person,backdrop,placesArt,pokemon,types} from './ui.js';

const frames=['“If you can beat my Shinx, you can get past the first relay. I’m throwing Electric first.”',
  '“Keep the relay live until the motor catches. If you drop, we’ll run it again.”',
  '“What you do with those names is your business. First, make the meter move.”',
  '“Keep your eyes on Patch’s tail. One wag and your defenses are down.”',
  'The line goes taut. The token on its string rings twice against the rail.',
  '“Eleven minutes back. Just until the whistle blows. One of these nights my boy will be on that train.”'];
const radio=s=>s.buoy&&(s.fight===1||s.fight===2);

function advice(s,foe) {
  if(s.fight===2&&s.route==='rescue')return 'Drilbur’s Mold Breaker bypasses Sturdy. Bulldoze hits Magnemite for 4× damage. Be ready for a switch or revenge attack.';
  if(s.fight===1&&!s.difficulty)return 'Voltorb opens with Thunder Shock. Block it with your second partner.';
  if(s.difficulty===1&&[1,2].includes(s.fight)&&s.route==='sluice')return 'They can spot Lightning Rod. Lead with another partner, then switch Electrike into the Electric move to raise its Sp. Atk.';
  if(s.fight===1&&s.difficulty===1)return 'Voltorb uses Swift if it sees Drilbur. Switch Drilbur into a Thunder Shock to get in for free.';
  if(foe[0].item==='Air Balloon')return 'Voltorb floats above Ground attacks. Pop its Air Balloon with another hit first. Keep a Grass answer in reserve.';
  if(s.fight===5&&s.difficulty>=2)return 'Trick Room lets the slowest move first. Switch to HP training. Brick Break clears Reflect. Bonemerang hits twice through a Focus Sash.';
  return trainers[s.fight].plan;
}

export function roster(mons) {
  return mons.map(m=>`<div class="row">${sprite(m.name)}<div>
    <b>${m.name}</b> ${types(m.types)}${m.fainted?' · Fainted':m.status?' · '+m.status:''}<small>${m.ability}${m.item?' • '+m.item:''} • Speed ${speed(m,{})}</small>
    <small>${m.moves.map(a=>a.name).join(' / ')}</small></div></div>`).join('');
}
function leadList(s) {
  return `<div class="actions leads">${s.party.map((m,i)=>btn(
    `${sprite(m.name)}<span>${s.lead===i?'★ ':''}${m.name}<small>${m.item||'No item'}</small></span>`,'lead',i,s.lead===i?'chosen':'' )).join('')}</div>`;
}
export function builder(s,data,index){
  const list=team(s), m=list[index],p=s.party[index],profile=partners[m.name];
  const moves=m.moves.map(n=>data.moves[id(n)]);
  // Practice only fields the selected lead. The builder still shows everyone.
  const mon=createBattle(s,0,data).view().player[index];
  const changeSpeed=m.item==='Macho Brace'||m.item==='Choice Scarf';
  return `<div class="actions leads">${list.map((x,i)=>btn(sprite(x.name)+x.name,'edit',i,i===index?'chosen':'' )).join('')}</div>
    <div class="spread"><div>${pokemon(m.name,data)}<small>Lv. 50 • ${m.ability} • ${profile.role}</small></div>
      ${btn(index===s.lead?'★ Lead':'Set lead','lead',index,index===s.lead?'chosen':'')}</div>
    <div class="stats">HP ${mon.maxHp} • Atk ${mon.stats.atk} • Def ${mon.stats.def} • SpA ${mon.stats.spa} • SpD ${mon.stats.spd} • Speed ${speed(mon,{})}${changeSpeed?' (held item)':''}</div>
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
  const raid=s.fight===4,practice=s.fight===3;
  const intel=s.fight===2?(s.route==='rescue'?'Iona jams the relay. The first call is Electric.':'The wiring diagram marks Steel coverage. Electrike resists it.'):'';
  const warning=v.foe.some(m=>m.item==='Occa Berry')?'The Occa Berry halves the first super-effective Fire hit.':'';
  const line=practice&&s.bond?'“Patch usually hides when the eggs hatch. Look at that. He trusts you.”':frames[s.fight];
  return `<section class="pane scout${raid?' scout-raid':''}">
    <div class="rival">${raid?'<div class="raid-avatar">'+sprite('Drifloon')+'</div>':person(t.sprite)}<div><div class="micro">${t.title}</div><h2>${t.name}</h2><p>${line}</p></div></div>
    <div class="duo"><div><h3>${raid?'Raid target • '+v.foe[0].maxHp+' HP':'Opposing team'}</h3>${roster(v.foe)}</div>
    <div class="notes"><h3>Field notes</h3><p>${advice(s,v.foe)}</p>
    ${intel?'<p>'+intel+' '+warning+'</p>':''}${radio(s)?'<b>Radio on • Two calls audible</b>':''}</div></div>
    <div class="spread"><h3>${practice?'Pick one partner':'Pick your lead'}</h3>${btn('Moves & items','team')}</div>
    ${leadList(s)}
    <div class="actions">${primary(raid?'Begin raid':practice?'Practice with Nell':'Battle '+t.name,'battle')}${btn('Back to map','map')}</div>
    <small>Level 50 singles • Full heal after every match • Free retries</small>
  </section>`;
}

const labels={atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe',acc:'Acc',eva:'Eva'};
function hud(side,field,mine,events) {
  // On a replacement prompt the active slot can have just been vacated.
  const mon=front(side)||side.find(m=>m.name===events.findLast(e=>e.tag==='faint'&&e.side===(mine?'p1':'p2'))?.subject);
  if(!mon)return '';
  const hp=100*mon.hp/mon.maxHp;
  const states=[mon.status,...Object.entries(mon.stages).filter(([,n])=>n).map(([k,n])=>labels[k]+(n>0?'+':'')+n),
    ...Object.entries({reflect:'Reflect',lightScreen:'Light Screen',tailwind:'Tailwind'}).filter(([k])=>field[k]).map(([k,label])=>label+' '+field[k])].filter(Boolean).join(' • ');
  return `<div class="fighter ${mine?'mine':'theirs'}">
    ${mon.hp?sprite(mon.name,mine):''}
    <div class="hud"><div class="spread"><b>${mon.name}</b><span>${side.map(m=>m.hp?'●':'○').join(' ')}</span></div>
      <div class="health"><div style="width:${hp}%;background:${hp<=25?'#fa7077':hp<=50?'#ffcd68':'#66dbaf'}"></div></div>
      <small>${mon.hp}/${mon.maxHp} HP • Speed ${speed(mon,field)}</small>
      <small>${mon.types.join('/')} • ${mon.ability}${mon.item?' • '+mon.item:''}</small>
      ${states?'<strong>'+states+'</strong>':''}
    </div></div>`;
}

function attack(m,mon,target,data,ward){
  const eff=multiplier(m,target,data);
  const desc=esc(data.moves[m.id]?.shortDesc||'');
  const status=m.category==='Status', late=m.id==='fakeout'&&!mon.fakeOutOk;
  const tip=late?'Only works on entry':status?desc:(m.power||'Var.')+' '+m.category+' • '+(m.accuracy===true?'Always hits':m.accuracy+'% hit');
  const guarded=ward===m.category&&eff;
  const berry=target.item==='Occa Berry'&&m.type==='Fire'&&eff>1;
  const impact=late?'Fails':status?'':eff===0?'Immune':guarded?'Guard':berry?'Berry':eff+'×';
  return btn(`<span class="spread"><b>${m.name}</b><strong>${impact}</strong></span>
    <span>${types([m.type])} ${m.priority>0?'Priority • ':''}${m.pp??'–'} PP</span>
    <small>${tip}</small>`,'move',m.slot,'move '+m.type+' '+(guarded?'warded':eff>1&&!berry?'effective':eff<1||late?'weak':''),m.disabled);
}
function eventText(e) {
  // The simulator's generic field-start fallback can expose a raw [of] tag.
  return e.tag==='-fieldstart'&&e.text.startsWith('[of]')?'The clock runs backwards.':esc(e.text);
}
export function journalEvents(events){
  return events.map(e=>e.tag==='turn'?`<h3>${eventText(e)}</h3>`:`<div>${eventText(e)}</div>`).join('');
}
export function arena(s,data){
  const v=restoreBattle(s.battle).view(),req=v.requests.p1,foe=front(v.foe),me=front(v.player);
  const t=trainers[s.fight],change=req.phase==='replace';
  const ward=v.boss?.phases.find(x=>x.kind==='categoryWard');
  const announced=v.boss?.phases.find(x=>x.kind==='move'&&x.status==='pending');
  const actions=req.moves.map(m=>attack(m,me,foe,data,ward?.category)).join('');
  const bench=req.switches.map(i=>{
    const m=v.player[i];
    return btn(`${sprite(m.name)}<span>${m.name} • ${m.hp}/${m.maxHp}<small>${m.types.join('/')} • ${m.ability}</small></span>`,'switch',i,change?'chosen':'');
  }).join('');
  const calls=!s.difficulty||s.fight===3||announced||(radio(s)&&v.turn<=2);
  const enemy=!change&&calls?plan(v,s,s.fight,data):null;
  const hint=change?'Choose your next partner.':enemy?.name?'Incoming • '+(enemy.kind==='switch'?'Switch to ':'')+enemy.name:
    v.turn===1&&(!s.fight||s.fight===2&&s.route==='rescue')?'Electric opening • '+s.party[1].name+' can block it.':'Choose a move or switch.';
  const clock=v.field.trickRoom;
  const cues=[
    clock?'Trick Room • Slowest first • '+clock+' turn'+(clock===1?'':'s')+' left':'',
    ward?ward.category+' guard −'+ward.reductionPercent+'% • Try a setup move':'',
    announced?.moveId==='shadowball'&&v.player.some(m=>!m.fainted&&m.types.includes('Normal'))?'Normal types ignore Shadow Ball':'',
    foe?.item==='Air Balloon'?'Air Balloon • Ground immunity':''
  ].filter(Boolean);
  const lines=v.events.filter(e=>e.index>=s.since&&e.tag!=='turn'&&e.tag!=='boss-phase');
  const scene=({3:'daycare-warm-room',4:'mineshaft-pass',5:'kettlestone-workshop'})[s.fight]||placesArt[s.zone];
  return `<section class="pane battle">
    <div class="spread"><h3>${t.name} • Turn ${v.turn}</h3>
      <div class="actions">${btn('Inspect','inspect')}${btn('Log','log')}${btn('Retry','retry')}</div></div>
    <div class="arena" style="--art:${backdrop(scene)}">
      ${hud(v.foe,v.sides.p2,false,v.events)}${hud(v.player,v.sides.p1,true,v.events)}
    </div>
    <div class="latest" tabindex="0" role="log" aria-label="Last turn. Open Log for all events." aria-live="polite">${lines.map(eventText).join(' ')}</div>
    <p class="objective"><b>◆</b> ${hint}${cues.map(c=>'<small class="battle-cue'+(clock?' field-clock':'')+'">'+c+'</small>').join('')}</p>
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
