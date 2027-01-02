import {nightScene} from './night.js';
import {sideEcho,sideScene} from './side.js';
import {starters,recruits,trainers,partners} from './combat.js';
import {knocks,places} from './journey.js';
import {esc,btn,primary,sprite,person,backdrop,placesArt,choices} from './ui.js';

const badge=`<svg role="img" aria-label="Relay Badge" viewBox="0 0 100 110" width="92">
  <path fill="#d8953b" stroke="#ffe697" stroke-width="5" d="M50 4 91 24V74L50 105 9 74V24Z"/>
  <path fill="#163847" stroke="#673e31" stroke-width="4" d="M50 15 81 30V68L50 92 19 68V30Z"/>
  <path fill="#7adacc" d="M27 37H46L35 53H27ZM56 59H73V73H45Z"/>
  <path fill="#ffe794" d="M55 23H72L52 48H68L33 84 46 56H31Z"/></svg>`;
export function scene(s,data) {
  const who=esc(s.name), starter=s.party[0]?.name;
  const rope=s.route==='rescue', next=primary('Back to the map','map'), back=btn('Back to map','map');
  const arrived=s.zone===1;
  const art=placesArt[s.zone];
  const frame=(label,title,copy,actions=next,cast='',pic=art)=>`<section class="pane scene">
    <div class="picture" style="--art:${backdrop(pic)}">${cast}</div>
    <div class="dialogue"><div class="micro">${label}</div><h2>${title}</h2><p>${copy}</p>
    <div class="actions">${actions}</div></div></section>`;
  const extra=sideScene(s)||nightScene(s,frame,sideEcho(s));
  if(extra)return extra;
  switch(s.page){
    case 'intro':return frame('Pallet Town • 23:17','Two flashes out at sea',
      'The night ferry sank six years ago. Every anniversary, Pallet goes dark for a minute. Tonight, halfway through the silence, a lamp answers from the wreck.<br><br>Kit is already pulling on a coat. “That’s my brother’s signal. Get a partner from the lab. I’ll meet you at the sea wall.”',
      primary('Step outside','map'),person('Backpacker'));
    case 'lab':return starter?
      frame('Harbor lab • Oak','A strange habit',starter+' keeps tapping twice against the glass. The pier lamp has a switch just outside.',next,sprite(starter)):
      frame('Harbor lab • Oak','Who goes with you?',
        '“The road is under water. Pick one who’ll get you home.”<br>Each partner starts at level 50 with four moves. You can change their training for free.',
        choices(starters(s.seed),'starter',data)+back,person('Oak'),'evolution-lab');
    case 'joined':return frame('Partner registered',starter+' chose you, too',
      'Two knocks on the lab window. '+starter+' is already answering the light. Oak slips you a Sitrus Berry. “Nell at Day Care will spar with you, if you want to practice.”',
      primary('Head outside','map'),sprite(starter));
    case 'lamp':return frame('Pallet pier','The signal lever',
      !starter?'The lever is stuck. Find a partner at the lab to help.':s.lamp?'Two short flashes. The red lens points along Breakwater Road.':'The tide is up to your knees. '+starter+' braces against the lever. You can just make out a woman in a postal coat.',
      starter&&!s.lamp?primary('Flash twice','answer')+back:next,starter?sprite(starter):'');
    case 'signal':return frame('Incoming dispatch • Iona','“There are people down there.”',
      'A voice crackles out of the lamp. “They took the mine lift off the grid. The Gym is the only thing still drawing power.” A wave cuts her off.<br><br>The road gate clicks open. The keeper is waving from the fork.',
      next,sprite(starter));
    case 'keeper':
      if(s.scarf)return frame('Lightkeeper','The knot in the wool',
        'The keeper touches the fringe of the red scarf. “I taught Iona that knot. Can’t undo it with cold hands, though.” He turns his palms to the lamp.',next,person('Sailor'));
      if(s.keeperReturn)return frame('Lightkeeper','A spare key',
        '“Try the locker marked Lost mail. I’ll keep the light on for you.”',next,person('Sailor'));
      return frame('Lightkeeper','The mail for tomorrow',
      '“I kept signing for her bag after the funeral. Seemed rude to stop.” He hands you a brass key. A trail of wet footprints leads away from the pier.<br><br>Look for <b>Lost mail</b> on the Pallet map. The key fits the locker there.',next,person('Sailor'));
    case 'letter':return frame('Lost mail • Choice Scarf','Postmarked tomorrow',
      'A scarf, still warm. A note sewn into the hem reads “If I miss the ferry, let my brother light the way.”<br><br>Equip the Choice Scarf in Team for extra Speed. It locks you into one move until you switch.',next);
    case 'gate':return frame('Pallet Town','Northbound',
      s.lamp?'The road is disappearing under the tide. Once you leave, the gate will close behind you.'+(s.keeper&&!s.scarf?'<br><br>You still have the key to <b>Lost mail</b>.':''):'The sluice is locked. The keeper points you to the pier lamp.',
      s.lamp?primary('Leave Pallet','travel')+back:next);
    case 'arrival':return arrived?
      frame(places[1],'One rope left',
        'Iona’s bag is caught in the pump. She’s tied herself to it. You can pull her clear from the bridge or drain the spillway and reach the bag first. Check the gauge if you have time.',
        primary('Explore the breakwater','map'),sprite(starter)):
      frame(places[2],'The bell below the street',
        'Kit stops outside the Gym. From under the pavement come two knocks. “That’s Wren. I buried an empty coffin.”<br><br>Find his name on the shift board. You’ll need three partners to challenge the Gym.',primary('Explore Flintreach','map'),person('Backpacker'));
    case 'gauge':return frame('Pump gauge','A live wire',
      'The needle swings every time the Gym sends a pulse. A Ground type can stand in its path. A Pokémon with Lightning Rod can feed on it.<br><br>Something is broadcasting under the buoy. A walkway slides into place.',next);
    case 'buoy':return frame('Recovered radio • Gym channel','You can hear their calls',
      '“Ground type on the line? Send the reserve.” The receiver still works. During the Gym battles you’ll hear the opponent’s first two calls before they act.',next);
    case 'rescue':
    case 'sluice':{
      const help=s.page==='rescue';
      if(s.route)return frame(places[1],'Low tide',rope?'The rope hangs empty. The dispatch bag is somewhere out at sea.':'The pump has gone quiet. Two sets of footprints climb the bank.');
      const name=help?'Drilbur':'Electrike';
      return frame('Choose a crossing • The other path will close',help?'Pull Iona clear':'Drain the spillway',
        help?'Drilbur digs in beside you. Cut the bag loose and save Iona’s hands. She can jam the leader’s first relay to force an Electric opening.<br><br><b>Drilbur</b> joins you. Ground typing blocks Electric attacks.':
        'Electrike can short the pump, saving the payroll and a Choice Scarf. Iona will have to hold the line alone until the water drops.<br><br><b>Electrike</b> joins you. Lightning Rod turns incoming Electric moves into a Special Attack boost.',
        primary(help?'Cut the bag loose':'Trip the pump','choose')+back,sprite(name));
    }
    case 'crossing':{
      const help=s.pending==='rescue',name=help?'Drilbur':'Electrike';
      return frame('Wild encounter',name+' waits on the bank',
        (help?'Iona takes a breath. “You threw six years of records into the sea.” Then she hugs you, hard.':'Iona winds a bandage around her palm. “Hope those names were worth it.” You mark the broken culvert on her map.')+
        ' '+name+' bumps an empty Poké Ball on your belt. One throw will do it.',
        primary('Throw a Poké Ball','catch'),sprite(name));
    }
    case 'caught':{
      const p=s.party.at(-1);
      return frame('Caught • Level 50',p.name+' joined your team',
        partners[p.name].role+'. Equipped with '+p.item+'. '+(s.zone===1?'Kit is waiting at the sea wall. Try switching into the first Electric move.':'The Gym gates are open. A balloon tugs at a line by the quarry. There’s time for a raid if you want one.'),next,sprite(p.name));
    }
    case 'rival':return s.rival?
      frame('Sea wall','Last train to Flintreach','Kit holds the door. You can still follow the side paths before you board.',primary('Board the train','travel')+back,person('Backpacker')):
      frame('Sea wall • Kit','“Did you get her out?”','Iona needs help. Check the rope bridge or the spillway first.',next,person('Backpacker'));
    case 'rivalOut':return frame(s.last.won?'Spar won':'Spar complete','“You’ll need these more than me.”',
      'Kit hands you Eviolite and an Expert Belt. “If the League asks, you won in three turns. I’ve got a train to catch.”<br><br>Everyone is fully healed. Equip your new items in Team.',
      primary('Ride to Flintreach','travel')+back,person('Backpacker'));
    case 'board':{
      const post=data.campaign.roads['1'][rope?'help':'scout'];
      return frame('Shift board • '+post.title,'Two entries for Wren Moss',
        post.copy+'<br><br><b>Overtime approved, 23:17.</b> The same date appears under funerals. A loose page gives the tunnel knock code. A hatch opens by the tracks.',next,person('Worker'),post.image.replace('.webp',''));
    }
    case 'grass':return s.party.length===3?
      frame('Quarry grass','The grass falls still',s.party[2].name+' found a home on your team.',next,sprite(s.party[2].name)):
      frame('Wild encounter • Pick one','A rustle in the grass',
        'A Flying attack can cover a Grass switch. Fighting pressure can break Steel. Your last ball is a guaranteed catch.',
        choices(recruits(s.seed),'catch',data)+back,'','camp-clearing');
    case 'tunnel':return s.rescued?
      frame('Service tunnel • Leftovers','A lunch tin slides through',
        '“Tell Kit I never got on that ferry. They sent us underground for one last shift.” Wren’s fingers disappear behind the grate.<br><br>Leftovers unlocked. Restore a little HP every turn.',next,'','mineshaft-pass'):
      frame('Service tunnel • Knock back','Someone is listening',
        'The page says <b>'+knocks(s).join(' → ')+'</b>.<br>'+(s.wrong?'The echo fades. Try again.':(s.rhythm||0)+' of 3 knocks answered.'),
        primary('Strike rail','knock','rail')+primary('Ring bell','knock','bell')+back,'','mineshaft-pass');
    case 'clinic':return frame('Clinic • Team fully healed','“We don’t charge the night shift.”',
      'Change your lead, training, moves and held items in Team. Battles restore everything, even on a loss.<br><br>Give Eviolite to a partner who needs to take a hit. Try a Focus Sash on a fragile attacker.',btn('Train team','team')+back,person('Nurse'),'recovery-clinic');
    case 'gym':return frame('Flintreach Gym','The circuit is closed',
      !s.board?'Dena needs a name from the shift board to open the relay floor.':'Bring a team of three. There’s tall grass behind the quarry.',next,person('Worker'));
    case 'trainerOut':return frame('Relay floor • Won in '+s.last.turns+' turns','The pump catches',
      'Water drops below the lift doors. Mara puts one hand on the breaker. “If I divert the power, they’ll see the meter move. I need a public reason to run this lift. Give me a badge match.”<br><br>Your team is fully restored.',
      primary('Scout Mara','scout')+back,person('Veteran~F'));
    case 'loss':return frame('Defeat • '+trainers[s.fight].name,'One adjustment',
      esc(s.last.reason)+'<br><br>Full health, items restored. The same seed gives you another shot.',
      primary('Change plan','scout')+btn('Retry now','battle')+(s.fight===0?btn('Continue with Kit','forward'):'')+back,s.fight===4?sprite('Drifloon'):person(trainers[s.fight].sprite));
    case 'verdict':return frame('Gym cleared • Flintreach','Relay Badge earned',
      'The lift opens. Kit grabs Wren before he can step out. '+(s.rescued?'He asks if you liked his lunch.':'He blinks at the streetlights.')+' Behind him stand eleven more people whose funerals you attended.<br><br>'+
      (rope?'Iona has only her memory and the names on the shift board.':'You have both copies of the payroll. One carries the League seal.')+' Send the names now and the whole region will hear. The company will hear, too.',
      primary('Broadcast the names','verdict','send')+btn('Seal the register','verdict','hide'),badge);
    case 'ending':return frame('First badge • '+(rope?'Rope bridge':'Spillway'),s.decision==='send'?'The town answers':'One more delivery',
      (s.decision==='send'?(rope?'Half the town comes to the station to identify the survivors. The company calls it a hoax.':'By morning the payroll is on every door in town. A company van waits outside Kit’s house.'):
      (rope?'Iona leads the crew out through the culvert. She asks you to carry the only list of the survivors.':'You hide one copy inside Wren’s lunch tin. The second leaves town inside a red scarf.'))+
      (s.memories.length===2?'<br><br><b>Both crossings remembered.</b> Hold the payroll against the light. The next shift is in your handwriting, '+who+'. It starts tomorrow.':'<br><br>Try the other crossing to uncover the last line of the register.')+
      (s.stranger||s.bond?'<br><br>'+esc(sideEcho(s)):'')+'<br><br>Seed '+s.seed+' • '+s.steps+' steps • '+s.attempts.reduce((x,y)=>x+y,0)+' battles • '+s.last.turns+' turns against Mara',
      primary('Continue to Mineshaft Pass','pass')+btn('Stay in Flintreach','map')+btn('New run','new')+btn('Read journal','journal'),badge);
    default:throw Error('Unknown chapter page');
  }
}
