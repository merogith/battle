import {harbor} from './harbor.js';
import {sound} from './sounds.js';
import {sideStep} from './side.js';
import {slot,start,loadState,goal,places,enter,step,complete,walkTo,knocks,equip} from './journey.js';
import {difficulty,levels,createBattle,restoreBattle,resolve,coaching,starters} from './combat.js';
import {esc,btn,primary,sprite,backdrop,placesArt} from './ui.js';
import {keyboard,mapView,paint,walk,tileAt} from './map.js';
import {builder,scout,arena,journalEvents,roster,playTurn} from './arena.js';
import {scene} from './story.js';

const root=document.querySelector('#game'),panel=document.querySelector('#panel'),notice=document.querySelector('#notice');
const read=async file=>{
  const response=await fetch(file);
  if(!response.ok)throw Error('Missing '+file);
  return response.json();
};
const [species,moves,chart,campaign]=await Promise.all(
  ['../../species.json','../../moves.json','../../type-chart.json','../campaign.json'].map(read)
);
const data={species:species[9],moves:moves[9],chart,campaign};
let audioOn=false;
let s=null,title=true,busy=false,current=0,mode='',raw=null,broken=false;
try{
  audioOn=localStorage.getItem(slot+'_effects')==='1';
  raw=localStorage.getItem(slot);
  s=loadState(raw);
}catch{broken=true;}
function save(next) {
  if(localStorage.getItem(slot)!==raw)throw Error('Your save changed in another tab. Reload to continue.');
  const serialized=JSON.stringify(next);
  localStorage.setItem(slot,serialized);
  raw=serialized;
  s=next;
}
function effects(){
  const wave=audioOn?'<path d="M15 7q5 5 0 10M18 4q8 8 0 16"/>':'<path d="m16 9 6 6m-6 0 6-6"/>';
  return `<button class="audio" data-go="audio" aria-label="Sound effects" title="Sound effects" aria-pressed="${audioOn}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M2 9h4l6-5v16l-6-5H2Z"/>${wave}</svg></button>`;
}
function titleView(){
  const offered=s?.party.length?s.party.map(p=>p.name):starters(5);
  return `<section class="pane cover">
    <div class="coverArt">
      <canvas id="harbor" aria-hidden="true"></canvas>
      <div class="mast"><div class="micro">Pallet • 23:17</div>
        <h1>North<span>Road</span></h1>
        <p>The missing shift</p>
      </div>
      <div class="partners">${offered.map(n=>sprite(n)).join('')}</div>
    </div>
    <div class="launch">
      <div class="actions">${s?primary('Continue','resume'):''}${btn(s?'New run':'Start the journey','new','',s?'':'gold')}</div>
      ${s?`<p><b>${esc(s.name)}</b> &nbsp; / &nbsp; ${places[s.zone]} &nbsp; / &nbsp; ${difficulty[s.difficulty]}</p><small>${goal(s)[1]}</small>`:
        '<p>A light flashes twice from a ferry that sank six years ago.</p>'}
      <small>${broken?'The chapter save could not be read. New run will replace it.':'Separate save • Autosaves on this device'}</small>
    </div>
    <a class="exit" href="../../../index.html">‹ Arena menu</a>
    ${effects()}
  </section>`;
}
function header(){
  const team=!s.party.length||s.page==='fight'?'':btn('Team','team');
  return `<header class="spread"><div><div class="micro">${s.zone>2?'Night shift':'North Road'}</div>
      <small>${esc(s.name)} · ${difficulty[s.difficulty]}${s.bond?' ♥':''}</small></div>
    <nav class="actions">${team}${btn('Journal','journal')}${btn('Title','title')}${effects()}</nav></header>`;
}
function render(reset=true){
  notice.textContent='';
  document.body.style.setProperty('--vista',backdrop(placesArt[title?0:s.zone]));
  root.innerHTML=title?titleView():header()+(s.page==='map'?mapView(s):
    s.page==='scout'?scout(s,data):s.page==='fight'?arena(s,data):scene(s,data));
  if(title)harbor(document.querySelector('#harbor'));
  if(!title&&s.page==='map'){
    paint(s);
    document.querySelector('.map canvas').onclick=e=>{
      const target=tileAt(e);
      act(typeof target==='string'?'visit':'walk',target);
    };
  }
  if(reset)window.scrollTo(0,0);
}
function modal(name,body,kind=''){
  mode=kind;
  panel.innerHTML=`<div class="spread modalHead"><h2 id="modal-heading">${name}</h2>${btn('Done','close')}</div>${body}`;
  if(!panel.open)panel.showModal();
}
function newRun(){
  modal('New run',`<form>
    <label>Trainer name <input name="name" maxlength="14" value="${s?esc(s.name):'Rey'}" placeholder="Rey"></label>
    <fieldset><legend>Challenge</legend>
      ${difficulty.map((name,i)=>`<label class="rating"><input type="radio" name="level" value="${i}" ${(s?.difficulty??1)===i?'checked':''}><span>${name}<small>${levels[i]}</small></span></label>`).join('')}
    </fieldset>
    <label>Run seed <input type="number" name="seed" placeholder="Random" min="0" max="4294967295" step="1"></label>
    <small>Same seed, same starters, encounters and rolls. Leave blank for a fresh route.</small>
    ${s?'<button type="button" data-go="same-seed">Use last seed · '+s.seed+'</button>':''}
    ${s||broken?'<p>Starting again replaces the North Road save. Completed crossings are remembered.</p>':''}
    <button class="gold" type="submit">Begin in Pallet</button>
  </form>`,'new');
}
function edit(){
  const pos=panel.scrollTop;
  modal('Team',builder(s,data,current),'team');
  panel.scrollTop=pos;
}
function journal(){
  modal('Field journal',`<p>Seed ${s.seed} • ${difficulty[s.difficulty]} • ${s.steps} steps</p>
    <p class="objective">${goal(s)[1]}</p>
    ${s.party.length?'<div class="row">'+sprite(s.party[0].name)+'<div><b>'+s.party[0].name+'</b><small>'+(s.bond?'♥ Learned your private signal at Day Care.':'Your first partner. Answers the pier signal.')+'</small></div></div>':''}
    ${s.board&&!s.rescued?'<p>Tunnel code • '+knocks(s).join(' → ')+'</p>':''}
    <ol>${[...s.log].reverse().map(line=>'<li>'+esc(line)+'</li>').join('')}</ol>
    <small>Crossings cleared • ${s.memories.length}/2</small>
    ${s.lastLog?'<details><summary>Last match</summary>'+journalEvents(s.lastLog)+'</details>':''}`);
}
function command(n,action,value){
  if(action.startsWith('side:')){sideStep(n,action,value);return;}
  switch(action){
    case 'visit':enter(n,value);break;
    case 'walk':walkTo(n,value);break;
    case 'lead':n.lead=Number(value);break;
    case 'train':n.party[current].style=value;break;
    case 'alternate':n.party[current].alternate=!n.party[current].alternate;break;
    case 'item':equip(n,current,value);break;
    case 'retreat':delete n.battle;n.page='scout';break;
    case 'battle':
      if(!['scout','loss'].includes(n.page))return;
      n.battle=createBattle(n,n.fight,data).snapshot();
      n.attempts[n.fight]++;n.since=0;n.page='fight';break;
    case 'move':
    case 'switch':{
      const sim=restoreBattle(n.battle);
      n.since=(sim.view().events.at(-1)?.index??-1)+1;
      const view=resolve(sim,{kind:action,slot:Number(value)},n,n.fight,data);
      if(view.phase==='ended'){
        n.lastLog=view.events.map(({tag,text})=>({tag,text}));
        complete(n,view.winner==='p1',coaching(view,n),view.turn);
      }else n.battle=sim.snapshot();
      return view.events.filter(e=>e.index>=n.since);
    }
    default:step(n,action,value);
  }
}
function warn(e){
  console.error(e);
  const target=panel.open?panel:notice;
  const text=e.name==='QuotaExceededError'?'Out of save space. Free some browser storage and try again.':e.message;
  if(target===panel){
    const p=document.createElement('p');p.textContent=text;panel.append(p);
  }else notice.textContent=text;
}
async function act(action,value=''){
  if(busy)return;
  busy=true;
  try{
    if(action==='audio'){
      audioOn=!audioOn;localStorage.setItem(slot+'_effects',audioOn?'1':'0');
      document.querySelector('.audio').outerHTML=effects();
      sound(action,audioOn);return;
    }
    if(action!=='walk')sound(action,audioOn);
    switch(action){
      case 'close':panel.close();return;
      case 'title':title=true;render();return;
      case 'resume':title=false;render();return;
      case 'new':newRun();return;
      case 'same-seed':panel.querySelector('[name=seed]').value=s.seed;return;
      case 'journal':journal();return;
      case 'edit':current=Number(value);edit();return;
      case 'team':current=s.lead;edit();return;
      case 'inspect':{
        const v=restoreBattle(s.battle).view();
        modal('Matchup',`<h3>Opposing team</h3>${roster(v.foe)}<h3>Your team</h3>${roster(v.player)}
          <h3>Move effects</h3>${v.requests.p1.moves.map(m=>'<p><b>'+m.name+'</b> '+esc(data.moves[m.id]?.shortDesc||'')+'</p>').join('')}`);
        return;
      }
      case 'log':modal('Battle log',journalEvents(restoreBattle(s.battle).view().events));panel.scrollTop=panel.scrollHeight;return;
      case 'retry':modal('Retry this battle?',`<p>Return to team preview with full health. Only this battle will restart.</p>${primary('Return to preview','retreat')}`);return;
    }
    if(action==='visit')root.inert=true;
    if(['walk','visit'].includes(action)&&(s.page!=='map'||!await walk(s,value)))return;
    const next=structuredClone(s);
    const events=command(next,action,value);
    const same=s.page===next.page;
    save(next);
    if(events){
      root.inert=true;
      try{await playTurn(events,data);}catch(e){console.warn('Skipped turn presentation',e);}finally{root.inert=false;}
    }
    if(panel.open&&mode==='team'){edit();return;}
    if(panel.open)panel.close();
    render(!same);
    if(action==='side:heat'||action==='crate'){
      document.querySelector('[data-go="'+action+'"][data-v="'+Number(value)+'"]')?.focus({preventScroll:true});
    }
  }catch(e){warn(e);}finally{root.inert=false;busy=false;}
}

panel.addEventListener('close',()=>{if(mode==='team')render(false);mode='';});
panel.addEventListener('change',e=>{if(e.target.matches('select'))act('item',e.target.value);});
panel.addEventListener('submit',e=>{
  e.preventDefault();
  const values=new FormData(e.target);
  const seed=values.get('seed')||crypto.getRandomValues(new Uint32Array(1))[0];
  try{
    save(start(values.get('name'),Number(seed),Number(values.get('level')),s));
    broken=false;panel.close();title=false;render();
  }catch(error){warn(error);}
});
document.addEventListener('click',event=>{
  const b=event.target.closest('button[data-go]');
  if(b&&!b.disabled){event.preventDefault();act(b.dataset.go,b.dataset.v);}
});
document.addEventListener('keydown',e=>{
  if(title||panel.open||e.altKey||e.ctrlKey||e.metaKey||busy)return;
  const key=e.key.toLowerCase();
  if(s.page==='fight'&&/^[1-4]$/.test(key)&&!e.repeat){
    document.querySelector('button[data-go="move"][data-v="'+(Number(key)-1)+'"]')?.click();
  }
  if(s.page!=='map'||key==='enter'&&e.target.closest('button'))return;
  const place=keyboard(s,key);
  if(place!==undefined){e.preventDefault();act(typeof place==='number'?'walk':'visit',place);}
});
render();
