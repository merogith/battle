import '../overworld.js';
import {nightGoal,nightStep,nightEnter} from './night.js';
import {starters, recruits, kit} from './combat.js';

const world=globalThis.Overworld;
export const slot='pbs_north_road_first_badge_v1';
export function start(name,seed,difficulty,previous) {
  return {version:1,name:name.trim().slice(0,14)||'Rey',seed,difficulty,
    zone:0,walk:world.restore(null,seed),page:'intro',party:[],lead:0,route:null,
    log:[],memories:[...(previous?.memories||[])],attempts:[0,0,0,0,0,0],steps:0};
}

export const places=['Pallet Town','Breakwater Road','Flintreach Town','Mineshaft Pass','Kettlestone'];
export function goal(s) {
  if(s.zone>=3)return nightGoal(s);
  if(s.badge&&s.rewind&&!s.raid)return ['X','Win token 11 at the raid or take the Mine lift.'];
  if(s.badge)return ['E',s.decision?'Take the Mine lift to Mineshaft Pass.':'You earned the Relay Badge.'];
  if(!s.party.length)return ['A','Meet your first partner at the lab.'];
  if(!s.lamp)return ['B','Answer the signal at the pier lamp.'];
  if(!s.zone)return ['E','Take the road gate to Breakwater Road.'];
  if(!s.route)return ['A','Choose the rope bridge or the spillway to reach Iona.'];
  if(!s.rival)return ['E','Meet Kit at the sea wall. Try your new partner.'];
  if(s.zone===1)return ['E','Cross the sea wall to Flintreach.'];
  if(!s.board)return ['A','Read the night shift register.'];
  if(s.party.length<3)return ['B','Recruit one more partner in the quarry grass.'];
  if(!s.trainer)return ['E','Beat the Gym trainer to start the pump.'];
  return ['E','Defeat Mara for the Relay Badge.'];
}
export function landmarks(s) {
  const extra=[[3,4],[4,5],[12,4]][s.zone];
  const pos=mark=>{
    if(mark==='X'){
      const [x,y]=extra;
      return (world.point(s.walk,s.zone,'S')%17>8?16-x:x)+17*y;
    }
    return mark==='W'?world.waypoint(s.walk,s.zone):world.point(s.walk,s.zone,mark);
  };
  const target=goal(s)[0];
  const records=[
    [['A','Lab','lab',s.party.length>0],['B','Pier lamp','lamp',s.lamp],['W','Keeper','keeper',s.keeper],['?','Lost mail','letter',s.scarf],['X','Day Care','daycare',s.bond],['E','Road gate','gate']],
    [['A','Rope bridge','rescue',s.route==='rescue'],['B','Spillway','sluice',s.route==='sluice'],['W','Gauge','gauge',s.gauge],['?','Buoy','buoy',s.buoy],['X','Stranger','stranger',s.stranger],['E',s.rival?'Flintreach':'Kit','rival',s.rival]],
    [['A','Shift board','board',s.board],['B','Tall grass','grass',s.party.length===3],['W','Clinic','clinic',s.clinic],['?','Tunnel','tunnel',s.rescued],['X','Raid','raid',s.raid],['E',s.decision?'Mine lift':s.trainer?'Leader':'Gym','gym']],
    [['A','Scales','scales',s.balanced],['B','Lift','lift',s.lift],['W','Lunch tin','tin',s.tin],['?','Phone','phone',s.phone],['E','Kettlestone','town']],
    [['A','Café','cafe',s.tea],['B','Baker','baker',s.baker],['W','Table','visitor',s.visitor],['?','Back stairs','stairs',s.pits],['E','Last train','train',s.departed]]
  ][s.zone];
  return records.filter(([mark])=>world.walkable(s.walk,s.zone,pos(mark))).map(([mark,label,key,done])=>({
    mark,pos:pos(mark),key,label,done:!!done,main:target===mark||(!s.route&&s.zone===1&&mark==='B')
  }));
}
function member(name,item='') {
  return {name,style:'swift',alternate:false,item};
}
function openPath(s) {
  const record=world.local(s.walk,s.zone);
  s.walk.places[s.zone]={...record,open:true};
}
export function walkTo(s,pos) {
  const path=world.path(s.walk,s.zone,pos);
  if(!path)return false;
  if(path.length)s.trail=path.at(-2)??world.local(s.walk,s.zone).pos;
  s.steps+=path.length;
  s.walk.places[s.zone]={...world.local(s.walk,s.zone),pos};
  return true;
}
export function enter(s,key){
  const node=landmarks(s).find(l=>l.key===key);
  if(!node||!walkTo(s,node.pos))return;
  delete s.sideView;
  s.page=key;
  if(s.zone>=3)nightEnter(s,key,openPath);
  switch(key){
    case 'keeper':
      if(s.keeper)s.keeperReturn=true;
      if(!s.keeper){s.keeper=true;openPath(s);s.log.push('The keeper marked Lost mail in Pallet. Use the key before leaving.');}
      break;
    case 'letter':
      if(!s.scarf){s.scarf=true;s.log.push('Iona’s red scarf was inside tomorrow’s mail. Choice Scarf unlocked.');}
      break;
    case 'gauge':
      if(!s.gauge){s.gauge=true;openPath(s);s.log.push('A buoy marks a submerged radio.');}
      break;
    case 'buoy':
      if(!s.buoy){s.buoy=true;s.log.push('Kit’s radio still picks up the Gym channel.');}
      break;
    case 'board':
      if(!s.board){
        s.board=true;openPath(s);
        s.log.push('Wren Moss signed for overtime on the day of his funeral. The tunnel is open.');
      }
      break;
    case 'clinic':s.clinic=true;break;
    case 'gym':
      if(s.decision&&s.badge)s.page='lowerLift';
      else if(s.board&&s.party.length===3){s.fight=s.trainer?2:1;s.page='scout';}
      break;
    case 'rival':if(s.route&&!s.rival){s.fight=0;s.page='scout';}break;
  }
}
export function step(s,action,value){
  const page=s.page;
  if(nightStep(s,action,value))return;
  switch(action){
    case 'map':delete s.sideView;delete s.justPracticed;s.page='map';break;
    case 'practice':
      if(page==='daycare'&&s.party.length){delete s.sideView;s.fight=3;s.page='scout';}
      break;
    case 'challenge':
      if(page==='raid'&&s.party.length===3){s.fight=4;s.page='scout';}
      break;
    case 'starter':
      if(page!=='lab'||s.party.length||!starters(s.seed).includes(value))return;
      s.party.push(member(value,'Sitrus Berry'));
      s.log.push(value+' answered the two flashes before you did.');
      s.page='joined';break;
    case 'answer':
      if(page!=='lamp'||!s.party.length||s.lamp)return;
      s.lamp=true;
      s.log.push('A double flash from the night courier. The last ferry left six years ago.');
      s.page='signal';break;
    case 'travel':
      if(!((page==='gate'&&s.lamp)||(['rival','rivalOut'].includes(page)&&s.rival)))return;
      s.zone++;delete s.trail;s.page='arrival';break;
    case 'choose':
      if(s.route||!['rescue','sluice'].includes(page))return;
      s.pending=page;s.page='crossing';break;
    case 'catch':
      if(page==='crossing'&&!s.route){
        s.route=s.pending;delete s.pending;
        const help=s.route==='rescue';
        s.party.push(member(help?'Drilbur':'Electrike','Focus Sash'));
        s.log.push(help?'Pulled Iona up. The mail is gone, but she can jam the Gym relay.':
          'Drained the spillway. Found a duplicate payroll and the Gym wiring diagram.');
        if(!help)s.scarf=true;
      }else if(page==='grass'&&s.party.length===2&&recruits(s.seed).includes(value)){
        s.party.push(member(value,'Expert Belt'));
        s.log.push(value+' joined in the quarry grass.');
      }else return;
      s.page='caught';break;
    case 'knock':
      if(page!=='tunnel'||!s.board||s.rescued)return;
      if(value===knocks(s)[s.rhythm||0]){
        s.rhythm=(s.rhythm||0)+1;
        s.wrong=false;
        if(s.rhythm===3){
          s.rescued=true;s.log.push('Wren answered the wall. He passed you Leftovers through the grate.');
        }
      }else{s.rhythm=0;s.wrong=true;}
      break;
    case 'forward':
      if(page!=='loss'||s.fight!==0)return;
      s.rival=true;s.log.push('Kit won the spar and handed over the training kit.');s.page='rivalOut';break;
    case 'scout':if(['loss','trainerOut','scout'].includes(page)){s.page='scout';if(page==='trainerOut')s.fight=2;}break;
    case 'verdict':
      if(page!=='verdict'||!['send','hide'].includes(value))return;
      s.decision=value;s.page='ending';
      if(!s.memories.includes(s.route))s.memories.push(s.route);
      s.log.push(value==='send'?'Sent the names over the emergency band.':'Sealed the register in Iona’s bag.');
      break;
  }
}
export function complete(s,won,reason,turns){
  delete s.battle;
  s.last={won,reason,turns};
  if(!won){s.page='loss';return;}
  if(s.fight===3){
    if(!s.practice)s.log.push('Nell stamped the Day Care sparring card. '+s.party[s.lead].name+' wants a rematch.');
    s.practice=true;s.justPracticed=true;delete s.sideView;s.page='daycare';
  }else if(s.fight===4){
    if(!s.raid)s.log.push('The quarry Drifloon carried a brass token stamped 11. It fits a payphone.');
    s.raid=true;s.page='raidOut';
  }else if(s.fight===5){
    if(!s.baker)s.log.push('Asa stopped the kitchen clock. A train appeared on the empty platform.');
    s.baker=true;s.page='bakerOut';
  }else if(s.fight===0){
    s.rival=true;s.log.push('Won the sea wall spar. Kit gave you Eviolite and an Expert Belt.');s.page='rivalOut';
  }else if(s.fight===1){
    s.trainer=true;s.log.push('Reset the quarry pump. The leader’s circuit is live.');s.page='trainerOut';
  }else{
    s.badge=true;s.log.push('Won the Relay Badge. Power returned to the lower lift.');s.page='verdict';
  }
}
export function equip(s,index,item){
  if(s.page==='fight'||!s.party[index]||(!kit(s).includes(item)&&item!==''))return;
  const old=s.party[index].item;
  const donor=item&&s.party.find(x=>x.item===item);
  if(donor)donor.item=old;
  s.party[index].item=item;
}
export function knocks(s){
  return s.seed&1?['bell','rail','bell']:['rail','bell','rail'];
}
export function loadState(raw){
  if(!raw)return null;
  const s=JSON.parse(raw);
  if(s.version!==1||!Number.isInteger(s.seed)||s.seed<0||s.seed>0xffffffff||
    ![0,1,2,3,4].includes(s.zone)||![0,1,2,3].includes(s.difficulty)||!Array.isArray(s.party)||
    s.party.length>3||!Array.isArray(s.log)||!Array.isArray(s.memories)||typeof s.name!=='string')throw Error('Unreadable chapter save');
  const possible=[starters(s.seed),['Drilbur','Electrike'],recruits(s.seed)];
  if(s.party.some((p,i)=>!possible[i].includes(p.name)||!['solid','swift'].includes(p.style)||
    (p.item&&!kit(s).includes(p.item))))throw Error('Unknown team in chapter save');
  if(!Array.isArray(s.attempts)||!Number.isInteger(s.lead)||s.lead<0||s.lead>=Math.max(1,s.party.length))throw Error('Unreadable chapter team');
  s.attempts=Array.from({length:6},(_,i)=>Number.isInteger(s.attempts[i])?s.attempts[i]:0);
  // Earlier snapshots marked the phone as complete even without the token.
  if(s.phone&&!s.raid){delete s.phone;s.missedCall=true;}
  s.walk=world.restore(s.walk,s.seed);
  return s;
}
