// The Day Care, Breakwater and the café are optional. Derive their contents from
// distinct event seeds so visiting in any order leaves encounter rolls untouched.
import '../random.js';
import {backdrop,btn,esc,person,primary,sprite} from './ui.js';

const back=btn('Back to map','map');
const partner=s=>esc(s.party[0]?.name||'Your partner');
const side=(label,action,value='')=>btn(label,'side:'+action,value);
const special=(label,action,value='')=>primary(label,'side:'+action,value);

function frame(art,label,heading,text,actions,cast='',style=''){
  return `<section class="pane scene ${style}">
    <div class="picture" style="--art:${backdrop(art)}">${cast}</div>
    <div class="dialogue"><div class="micro">${label}</div><h2>${heading}</h2>
      <p>${text}</p><div class="actions">${actions}${back}</div>
    </div></section>`;
}

// A lit pad represents warmth. Save the parity of the remaining button presses,
// which gives a legal next hint for any board reached, even after a reload.
const full=0b111111111;
const crosses=Array.from({length:9},(_,i)=>
  (1<<i)|(i%3?1<<(i-1):0)|(i%3<2?1<<(i+1):0)|(i>=3?1<<(i-3):0)|(i<6?1<<(i+3):0));
function initial(seed){
  const next=StoryRandom.create(StoryRandom.encounterSeed(seed,1701));
  const buttons=Array.from({length:9},(_,i)=>i);
  let presses=0;
  for(let n=0,count=2+Math.floor(next()*2);n<count;n++){
    const [cell]=buttons.splice(Math.floor(next()*buttons.length),1);
    presses|=1<<cell;
  }
  return presses;
}
const remaining=s=>Number.isInteger(s.nest)&&s.nest>0&&s.nest<=full?s.nest:initial(s.seed);

// Each lamp repeats one pad so the warm count remains readable without motion.
function fosterEgg(lit){
  const lamps=crosses.map((_,i)=>'<rect x="'+(8+i*3)+'" y="31" width="2" height="2" fill="'+
    (lit&(1<<i)?'#ffcd67':'#5f7c95')+'"/>').join('');
  return `<svg viewBox="0 0 42 36" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#142339" d="M17 2h8v2h3v3h3v5h2v5h2v7h4v6h-2v5H5v-5H3v-6h4v-7h2v-5h2V7h3V4h3Z"/>
    <path fill="#d2a467" d="M18 4h6v2h3v3h2v4h2v5h2v7H9v-7h2v-5h2V9h2V6h3Z"/>
    <path fill="#fff3cd" d="M18 4h6v2h2v3h2v5h2v5h-2v3H12v-2h-1v-6h2V9h2V6h3Z"/>
    <path fill="#c56c45" d="M18 7h3v2h-3zm6 6h3v2h-3zm-9 4h3v2h-3zm12 3h4v2h-4Z"/>
    <path fill="#885138" d="M5 23h7v2h17v-2h8v6H5Z"/>
    <path fill="#edb178" d="M5 23h7v2H5zm9 3h13v2H14zm15-3h8v2h-8Z"/>${lamps}</svg>`;
}

function incubator(s){
  const presses=remaining(s);
  const lit=crosses.reduce((board,mask,i)=>presses&(1<<i)?board^mask:board,full);
  const hint=s.eggHint?crosses.findIndex((_,i)=>presses&(1<<i)):-1;
  const cells=crosses.map((_,i)=>{
    const warm=!!(lit&(1<<i)),state=warm?'Warm':'Cold';
    return `<button type="button" class="egg-cell ${warm?'warm':''} ${i===hint?'hint':''}" data-go="side:heat" data-v="${i}"
      aria-label="Pad ${i+1}, ${state}${i===hint?', suggested':''}" aria-pressed="${warm}">${i+1} ${state}</button>`;
  }).join('');
  const count=lit.toString(2).split('1').length-1;
  const line=hint<0?'':` ${partner(s)} points at pad ${hint+1}.`;
  return frame('daycare-warm-room','Day Care • Incubator','Warm all nine pads',
    'Tap a pad to flip it and its neighbors above, below, left and right. Tap again to undo.'+
    `<small aria-live="polite">${count} of 9 warm.${line}</small>`,
    `<div class="nest" role="group" aria-label="Incubator pads">${cells}</div>`+
    side('Ask '+partner(s),'hint')+side('Reset','reset')+side('Use a blanket','quiet')+side('Leave the nest','leave'),
    fosterEgg(lit),'incubator');
}

const habits={
  Piplup:'Piplup insists on the first watch. Within a minute it’s asleep on your shoe.',
  Quaxly:'Quaxly carefully smooths every crease out of the blanket. Now it’s your hair’s turn.',
  Tepig:'Tepig sneezes a single spark. For a moment the room smells like toast.',
  Litten:'Litten leaves you a whole inch of blanket. You get two when you stop moving.',
  Chikorita:'Chikorita lays its leaf over your eyes. Apparently, you’re on the next shift.',
  Treecko:'Treecko tests the blanket with one toe, then disappears inside it.'
};
const notice='“Private lessons after closing. On the second knock, wait.”';
function daycare(s){
  const room=(title,line,buttons='',cast=person('Nurse'))=>frame('daycare-warm-room','Pallet Day Care • Nell',title,line,buttons,cast);
  if(!s.party.length)return room('A warm room','“Watch your ankles. Patch interviews everybody who walks in. Come back with a partner from the lab.”');
  const name=partner(s), starter=sprite(s.party[0].name);
  if(!s.bond&&s.sideView==='nest')return incubator(s);
  if(!s.bond&&s.sideView==='quiet')return room('Kitchen duty',
    'Nell hands you a blanket, warm from the dryer. “You two keep the Egg company. I’ll mind the kettle.”',
    special('Share the blanket','share')+side('Back to Nell','leave'),starter);
  const duel=btn(s.practice?'Rematch Patch':'Spar with Patch','practice');
  if(s.bond){
    const moment=s.care==='quiet'?habits[s.party[0].name]:`The last pad lights up. ${name} taps twice. The Egg taps back.`;
    return room(s.justPracticed?'Practice won • '+s.last.turns+' turns':'A private signal',(s.justPracticed?'Patch drops a damp sparring card at your feet. Nell stamps it twice. “Again?”':moment)+'<br><br><b>Bond formed.</b> At the Breakwater, follow '+name+'’s lead.'+
      '<br><small>Staff notice at the Kettlestone café • '+notice+'</small>',duel,starter);
  }
  const task=s.nest?'Resume incubator':'Warm the Egg';
  return room(s.justPracticed?'Practice won • '+s.last.turns+' turns':'Night nurse',
    '“The tide took our power again. Can you two look after this foster Egg? It’s due to hatch in Kettlestone.”'+
    '<br><small>Both kinds of care build a bond. For a practice battle, try Nell’s Eevee. Patch opens with Tail Whip.</small>',
    special(task,'nest')+side('Keep watch together','quiet')+duel,
    s.practice?sprite('Eevee'):person('Nurse'));
}

// Every branch has a small road result, a later encounter and a journal line.
// None of the replies can take away a route, fighter, item or badge.
const travelers=[
  {
    name:'Dory',portrait:'Sailor',title:'One more weather report',
    line:'“My husband read the forecast on this boat for thirty years. I’ve got his last recording. Think the harbor wants to hear it?”',
    open:['Use the loudspeaker','“Light airs, good visibility.” A foghorn answers. Dory laughs so hard he has to sit down.',
      'A radio at the counter clicks on. Dory reads the midnight forecast. At the end he plays a second of his husband clearing his throat.',
      'Dory’s forecast has two voices again.'],
    keep:['Listen together','Dory shares one earbud. At the end, a very ordinary voice asks him to bring milk.',
      'Two bottles stand by Dory’s elbow. “Bought the usual again. Fancy a coffee?”',
      'Dory set a bottle of milk aside for you.'],
    follow:['Follow the tapping','Your partner paws at the rewind key. Before the forecast comes a whispered “Dory, love, is this thing on?”',
      'Dory has found thirty years of mic checks. “Gives me something to do when I can’t sleep.”',
      'Dory kept the pauses before each forecast.']
  },
  {
    name:'Ada',portrait:'Worker',title:'A coat six sizes too big',
    line:'Ada lays a miner’s coat on the rail. “His boy wants something of his dad’s. I could cut it down to fit.”',
    open:['Take up the sleeves','You hold the tape. Ada leaves the old cuffs inside, in case the kid shoots up.',
      'A boy in a borrowed coat asks Ada for deeper pockets. He has discovered stones.',
      'Ada kept the old cuffs inside the sleeves.'],
    keep:['Leave the coat whole','Ada turns the collar up. “He’ll remember how big his dad was.”',
      'The coat covers two sleeping children in a booth. A spoon falls. Neither so much as twitches.',
      'Ada found a second use for an old coat.'],
    follow:['Check the lining','Your partner noses a lump under the hem. A folded bus ticket. Two fares to the coast.',
      'Ada holds up a freshly punched ticket. “We went. He spent the whole day throwing rocks at the sea.” The date on it is tomorrow.',
      'Ada and the boy made the trip to the coast.']
  },
  {
    name:'Fenn',portrait:'Nurse',title:'The bill for the flowers',
    line:'“The company sends lilies to every widow. They take the cost out of her pension.” Fenn has a crate full of tonight’s deliveries.',
    open:['Return them to the office','You fill the director’s car with lilies. The dashboard disappears first.',
      'Fenn slides you tomorrow’s paper. The director’s car has won third prize in the flower parade.',
      'Fenn entered the director’s car in a flower parade.'],
    keep:['Deliver them with receipts','Fenn slips the invoices inside the cards. One window lights up. Then another.',
      'Twelve women are passing around a pencil. The total on their napkin could buy a house.',
      'The widows are comparing receipts.'],
    follow:['Follow the scent','Your partner slips behind the crate. Every stalk has a plastic stem. “Oh, that is cheap.”',
      'Fenn holds a lily over the kettle. A rental stamp comes away in the steam. “They billed her for the same flowers twice.”',
      'Fenn found a rental stamp on the lilies.']
  }
];
const guest=s=>travelers[StoryRandom.encounterSeed(s.seed,1702)%travelers.length];
const reply=s=>['open','keep','follow'].includes(s.stranger)?guest(s)[s.stranger]:null;
function stranger(s){
  const g=guest(s),answer=reply(s);
  const actions=answer?'':special(g.open[0],'reply','open')+side(g.keep[0],'reply','keep')+
    (s.bond?side('♥ '+partner(s)+' • '+g.follow[0],'reply','follow'):'');
  return frame('route1-unlit-signal','Breakwater • '+g.name,g.title,
    answer?answer[1]+'<br><small>“If you’re ever in Kettlestone, I’m usually at the café.”</small>':g.line,
    actions,answer===g.follow?sprite(s.party[0].name):person(g.portrait));
}

function visitor(s){
  if(s.sideView==='stairs')return stairs(s);
  const g=guest(s),answer=reply(s);
  const seated=answer?answer[2]:'Someone has scratched eleven little lines into the table. The groove under your thumb is fresh.';
  const hatch=s.bond?`<br><br>Nell brought the foster Egg up from Pallet. It hatched into a Starly. ${partner(s)} taps twice. Starly drops a crumb in your lap.`:'';
  const noticeHint=s.bond?notice:'Someone knocks twice at the back door. A long pause. A bolt slides back.';
  return frame('kettlestone-workshop','Kettlestone café • '+(answer?g.name:'Window seat'),
    s.visitor?'Room for one more':answer?'A familiar face':'A seat by the window',
    s.visitor?seated+hatch+'<br><small>'+noticeHint+'</small>':
      (answer?g.name+' has been saving you a seat.':'The last empty chair wobbles. Someone’s folded a betting slip under one leg.'),
    s.visitor?side('Back stairs','stairs'):special('Sit down','sit'),
    s.visitor&&s.bond?sprite('Starly'):answer?person(g.portrait):'');
}

const pitResults={
  bell:['Sound the fire bell','The audience spills into the street. A dozen phone cameras catch the referee shredding the register. This time even he’s in the picture.',
    'The referee’s face is on every phone in town.'],
  gate:['Slip them out to Nell','You lift the latch behind the benches. Nell is waiting with a van. The bell rings for another round. This time the ring stays empty.',
    'Nell’s van left with every fighter aboard.']
};
const pitResult=s=>Object.hasOwn(pitResults,s.pitChoice)?pitResults[s.pitChoice]:null;
function stairs(s){
  const result=pitResult(s);
  const ring=s.baker?
    'Asa stopped the clock. Rows of bet slips with the same time and torn edge cover the floor. An Eevee limps into the ring. The referee reaches for a kitchen timer.':
    'The same Eevee is sent out twice. The same bet slips tear twice. The clock slips back eleven minutes.<br><br>The cut on the little fighter’s paw is deeper this time.';
  if(s.pits)return frame('mineshaft-pass','After hours • The Pits',result?'The empty ring':'Eleven minutes a round',
    result?result[1]:ring,
    result?'':special(pitResults.bell[0],'pit','bell')+side(pitResults.gate[0],'pit','gate'),result?'':sprite('Eevee'));
  const sounds=['A brass sign says “Private lessons.” Two dents in the wood.','One knock. A chair scrapes.','Two knocks. A sliver of light appears.'];
  const line=s.doorMiss?'A voice whispers, “Two taps. Give me a second to get up.”':sounds[s.taps||0];
  return frame('mineshaft-pass','Kettlestone • Back stairs','Behind the pantry',line+
    (s.bond?'<br><small>Nell’s staff notice • '+notice+'</small>':''),
    side('Knock','knock')+side('Wait','wait'));
}

export function sideScene(s){
  switch(s.page){
    case 'daycare':return daycare(s);
    case 'stranger':return stranger(s);
    case 'visitor':return visitor(s);
    case 'stairs':return stairs(s);
    default:return null;
  }
}
export function sideEcho(s){
  if(pitResult(s))return pitResult(s)[2];
  if(s.visitor&&s.bond)return 'The Starly in Nell’s arms answers two taps with two of its own.';
  if(reply(s))return s.visitor?reply(s)[3]:guest(s).name+' is saving you a seat at the Kettlestone café.';
  return s.bond?'Nell sends a photograph. A hairline crack in the shell.':'';
}
function bond(s,care){
  delete s.justPracticed;
  s.bond=true;
  s.care=care;
  delete s.nest;
  delete s.eggHint;
  delete s.sideView;
  s.log.push(s.party[0].name+' learned your signal. Kettlestone café • '+notice);
}

export function sideStep(s,action,value){
  if(s.page==='daycare'&&s.zone===0&&s.party.length&&!s.bond){
    switch(action){
      case 'side:leave':delete s.sideView;return true;
      case 'side:quiet':s.sideView='quiet';return true;
      case 'side:share':
        if(s.sideView!=='quiet')return false;
        bond(s,'quiet');return true;
      case 'side:nest':s.sideView='nest';s.nest=remaining(s);return true;
    }
    if(s.sideView!=='nest')return false;
    switch(action){
      case 'side:hint':s.eggHint=true;return true;
      case 'side:reset':s.nest=initial(s.seed);delete s.eggHint;return true;
      case 'side:heat':
        if(!/^[0-8]$/.test(value))return false;
        s.nest=remaining(s)^(1<<Number(value));
        delete s.eggHint;
        if(!s.nest)bond(s,'nest');
        return true;
    }
  }
  if(s.page==='stranger'&&s.zone===1&&!s.stranger&&action==='side:reply'){
    if(!['open','keep'].includes(value)&&!(value==='follow'&&s.bond))return false;
    s.stranger=value;
    s.log.push(guest(s).name+' • '+reply(s)[0]+'. Meet again at the Kettlestone café.');
    return true;
  }
  if(s.page==='visitor'&&s.zone===4){
    if(action==='side:sit'&&!s.visitor){
      s.visitor=true;
      if(reply(s))s.log.push(reply(s)[3]);
      if(s.bond)s.log.push('Nell’s foster Egg hatched into a Starly at the café.');
      return true;
    }
    if(action==='side:stairs'&&s.visitor){s.sideView='stairs';return true;}
  }
  if(s.zone!==4||!(s.page==='stairs'||s.page==='visitor'&&s.sideView==='stairs'))return false;
  if(s.pits){
    if(action!=='side:pit'||s.pitChoice||!Object.hasOwn(pitResults,value))return false;
    s.pitChoice=value;
    s.log.push(pitResult(s)[2]);
    return true;
  }
  if(action==='side:wait'&&s.taps===2){
    s.pits=true;
    s.log.push('Behind the café, the Pits sold bets on the same eleven minutes over and over.');
    return true;
  }
  if(!['side:knock','side:wait'].includes(action))return false;
  s.doorMiss=action==='side:wait'||s.taps===2;
  s.taps=s.doorMiss?0:(s.taps||0)+1;
  return true;
}
