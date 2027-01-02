// The chapter authors the encounters. ClassicSimulation owns order, damage,
// fainting, items, ability triggers and the exact native prompt on reload.
import { ClassicSimulation } from '../../../competitive/classic-simulation.js';
import '../random.js';

export const difficulty = ['Story','Normal','Hard','Kaizo'];
export const levels = [
  'See incoming moves. Shorter Gym battles and a gentle first shift.',
  'Scout the next threat. Full teams at the leader, free retries.',
  'Coverage moves, held items and tactical switches. Scout their sets.',
  'Optimized sets, pivots and priority. Both teams play at level 50.'
];

export const id = name => name.toLowerCase().replace(/[^a-z0-9]/g,'');
const profile = (ability, role, moves, alternate) => ({ability, role, moves:moves.split('|'),alternate});
export const partners = {
  Quaxly: profile('Torrent','Finish with priority','Aqua Jet|Wing Attack|Low Kick|Work Up','Water Pulse'),
  Piplup: profile('Torrent','Slow fast attackers','Water Pulse|Icy Wind|Peck|Charm','Grass Knot'),
  Tepig: profile('Thick Fat','Build up Speed','Flame Charge|Bulldoze|Arm Thrust|Defense Curl','Rock Tomb'),
  Litten: profile('Intimidate','Soften physical threats','Fire Fang|Bite|Fake Out|Growl','Flame Charge'),
  Treecko: profile('Overgrow','Outrun and recover','Giga Drain|Quick Attack|Rock Tomb|Agility','Dragon Breath'),
  Chikorita: profile('Overgrow','Shield the party','Giga Drain|Body Slam|Reflect|Poison Powder','Light Screen'),
  Drilbur: profile('Mold Breaker','Immune to Electric','Bulldoze|Rock Tomb|Metal Claw|Swords Dance','Rapid Spin'),
  Electrike: profile('Lightning Rod','Absorb Electric to raise Sp. Atk','Shock Wave|Snarl|Flamethrower|Thunder Wave','Light Screen'),
  Taillow: profile('Guts','Finish Grass types','Wing Attack|Quick Attack|Focus Energy|Double Team','Tailwind'),
  Mankey: profile('Defiant','Punish Intimidate','Brick Break|Rock Tomb|Low Kick|Focus Energy','Bulk Up'),
  Starly: profile('Keen Eye','Fast Flying pressure','Wing Attack|Quick Attack|Endeavor|Growl','Double Team'),
  Croagunk: profile('Dry Skin','Block Water and strike first','Fake Out|Drain Punch|Poison Jab|Sucker Punch','Bulk Up'),
};
export const supplies = {
  'Sitrus Berry':'Recover 25% HP at half health or below.',
  'Focus Sash':'At full HP, survive a single lethal hit with 1 HP.',
  'Eviolite':'Boost both defenses by 50% while able to evolve.',
  'Expert Belt':'Boost super-effective attacks by 20%.',
  'Choice Scarf':'Gain 50% Speed but lock the first move until switching.',
  'Leftovers':'Recover a little HP every turn.',
  'Macho Brace':'Halve Speed. Slower partners move first during Trick Room.',
  'Air Balloon':'Float above Ground moves until hit by a damaging move.',
};
export const trainers = [
  {name:'Kit',sprite:'Backpacker',title:'Sea wall • Rival',plan:'Kit leads with an Electric attack. Your new partner can take it for free. Watch for a second attacker.'},
  {name:'Dena Pike',sprite:'Worker',title:'Relay floor • Gym trainer',plan:'Dena pairs an Electric opener with Grass coverage. Save a Fire or Flying attack for the second half.'},
  {name:'Mara Venn',sprite:'Veteran~F',title:'Quarry switchyard • Gym Leader',plan:'Magnemite can survive a knockout from full HP with Sturdy. Luxio drops your Attack on entry. Special moves ignore that drop.'},
  {name:'Nell',sprite:'Nurse',title:'Day Care • Practice duel',plan:'Only your lead enters. Tail Whip lowers Defense. Use the free turn to attack, boost or set a shield. Watch for Quick Attack at low HP.'},
  {name:'Drifloon',sprite:'Veteran~F',title:'Solo raid • The last anchor',plan:'Ground, Normal and Fighting attacks pass right through. Try Rock, Electric or Dark. The first hit makes Drifloon guard that damage category next turn.'},
  {name:'Asa Pell',sprite:'Baker',title:'Kettlestone • After hours',plan:'Bronzor sets Trick Room. Slower partners move first for the next four turns. Priority still works. Train for HP or use Eviolite to outlast the clock.'}
];

export const starters = seed => [
  seed&1?'Quaxly':'Piplup', seed&2?'Litten':'Tepig', seed&4?'Treecko':'Chikorita'
];
export const recruits = seed => [seed&8?'Starly':'Taillow',seed&16?'Croagunk':'Mankey'];
export function kit(run) {
  return ['Sitrus Berry','Focus Sash',...(run.rival?['Eviolite','Expert Belt']:[]),
    ...(run.scarf?['Choice Scarf']:[]), ...(run.rescued?['Leftovers']:[]),
    ...(run.tea==='wren'?['Macho Brace']:run.tea==='asa'?['Air Balloon']:[])];
}

export function team(run) {
  return run.party.map(p=>{
    const set=partners[p.name], moves=set.moves.slice();
    if(p.alternate)moves[3]=set.alternate;
    return {name:p.name, ability:set.ability, item:p.item, moves};
  });
}
function foe(name,ability,moves,item=''){
  return {name,ability,moves:moves.split('|'),item};
}
// Adapt the Drifloon anomaly from the original boss catalog. The simulator
// queues each tell, applies the ward and serializes the phase on reload.
function raidRules(difficulty) {
  const phases=[
    {id:'tailwindTell',trigger:{kind:'turn',completed:1},
      effect:{kind:'move',moves:['tailwind']},cue:'THE STRING LIFTS'},
    {id:'mirror',trigger:{kind:'firstHit'},
      effect:{kind:'categoryWard',fallbackCategory:'Physical',completedTurns:1,reductionPercent:[25,50,60,65][difficulty]},cue:'KNOT IN THE LINE'},
    {id:'anchor',trigger:{kind:'turn',completed:2},
      effect:{kind:'move',moves:['shadowball']},cue:'THE LAST ANCHOR'}
  ];
  return {boss:{profile:{schema:1,sceneKey:'northRoad.drifloon',revision:1,foeSlot:0,phases}}};
}
export function lineUp(run, fight) {
  const d=run.difficulty, hard=d>=2, expert=d===3;
  if(fight===0)return [
    foe('Shinx','Rivalry',hard?'Spark|Bite|Double Kick':'Thunder Shock|Tackle|Leer'),
    run.seed&32 ? foe('Wingull','Keen Eye','Water Gun|Wing Attack|Growl') :
      foe('Starly','Keen Eye','Wing Attack|Quick Attack|Growl')
  ];
  if(fight===1)return [
    foe('Voltorb','Soundproof',hard?'Shock Wave|Swift|Light Screen|Charge Beam':'Thunder Shock|Swift|Charge',hard&&(run.seed&128)?'Air Balloon':''),
    ...(d===0?[]:[foe('Nuzleaf','Chlorophyll',hard?'Fake Out|Razor Leaf|Feint Attack|Rock Tomb':'Razor Leaf|Feint Attack|Growth',expert?'Focus Sash':'')])
  ];
  if(fight===3)return [foe('Eevee','Run Away','Tail Whip|Tackle|Quick Attack')];
  if(fight===4)return [{
    ...foe('Drifloon','Aftermath',hard?'Air Cutter|Shadow Ball|Tailwind|Clear Smog':'Gust|Shadow Ball|Tailwind|Clear Smog'),
    maxHp:[285,575,605,630][d]
  }];
  if(fight===5)return [
    foe('Bronzor','Heatproof','Trick Room|Gyro Ball|Psybeam|Reflect'),
    ...(d===0?[]:[foe('Foongus','Regenerator',hard?'Giga Drain|Sludge Bomb|Clear Smog':'Mega Drain|Clear Smog')]),
    foe('Cubone','Rock Head',hard?'Bonemerang|Rock Tomb|Brick Break':'Bulldoze|Rock Tomb|Headbutt',expert?'Thick Club':'')
  ];
  const berry=d===1?'Occa Berry':'';
  const cover=run.seed&64
    ? foe('Roselia','Natural Cure',hard?'Giga Drain|Sludge Bomb|Stun Spore':'Mega Drain|Poison Sting|Growth',expert?'Eviolite':berry)
    : foe('Grovyle','Overgrow',hard?'Leaf Blade|Quick Attack|Rock Tomb|Swords Dance':'Mega Drain|Quick Attack|Pound',expert?'Focus Sash':berry);
  return [
    foe('Magnemite','Sturdy',hard?'Thunderbolt|Flash Cannon|Light Screen|Thunder Wave':'Shock Wave|Mirror Shot|Tackle',expert?'Berry Juice':''),
    ...(d===0?[]:[cover]),
    foe('Luxio','Intimidate',hard?'Spark|Bite|Ice Fang|Quick Attack':d===0?'Thunder Shock|Tackle':'Spark|Bite|Leer',hard?'Sitrus Berry':'')
  ];
}
function slot(set, species, style){
  const stats=species[id(set.name)].baseStats;
  const physical=stats.atk>=stats.spa&&set.name!=='Foongus';
  const power=physical?'atk':'spa';
  const builds={
    normal:{n:'Hardy',evs:{}},
    trained:{n:'Hardy',evs:{[power]:172,hp:84,spe:100}},
    swift:{n:physical?'Jolly':'Timid',evs:{[power]:252,spe:252,hp:4}},
    solid:{n:physical?'Adamant':'Modest',evs:{[power]:252,hp:252,spd:4}},
    // Thick Club already doubles Attack. Keep the low Speed that rewards Trick Room.
    club:{n:'Brave',evs:{},ivs:{spe:0}},
    slow:{n:physical?'Brave':'Quiet',evs:{[power]:252,hp:252,spd:4},ivs:{spe:0}}
  };
  return {...set,level:50,buildData:builds[style],moves:set.moves.map(name=>({name}))};
}
export function createBattle(run, fight, data) {
  const types=['normal','normal','trained','swift'];
  const style=set=>{
    if(fight===3)return 'normal';
    if(fight===4&&run.difficulty===1)return 'trained';
    if(fight===5&&run.difficulty===3&&set.name==='Cubone')return 'club';
    if(fight===5&&run.difficulty===3&&set.name==='Foongus')return 'slow';
    if(fight===5&&run.difficulty>=2)return 'trained';
    if(run.difficulty===3&&['Luxio','Magnemite','Roselia'].includes(set.name))return 'solid';
    return types[run.difficulty];
  };
  const party=team(run).map((set,i)=>slot(set,data.species,run.party[i].style));
  return new ClassicSimulation({
    seed:StoryRandom.encounterSeed(run.seed,[68,4,5,71,72,73][fight]),
    playerParty:fight===3?[party[run.lead]]:party,
    foeParty:lineUp(run,fight).map(set=>slot(set,data.species,style(set))),
    leadSlots:[fight===3?0:run.lead,0],
    rules:fight===4?raidRules(run.difficulty):{}
  });
}
export const restoreBattle = saved => ClassicSimulation.fromSnapshot(saved);
export const front = side => side.find(m=>m.active);
export function multiplier(move, mon, data){
  if(move.category==='Status')return 1;
  if(move.type==='Electric' && mon.ability==='Lightning Rod')return 0;
  if(move.type==='Water' && mon.ability==='Dry Skin')return 0;
  if(move.type==='Ground'&&mon.item==='Air Balloon')return 0;
  if(move.type==='Fire'&&mon.ability==='Heatproof')return 1;
  return mon.types.reduce((x,t)=>x*(data.chart[move.type]?.[t]??1),1);
}
export function speed(mon, side){
  const n=mon.stages.spe;
  const value=Math.floor(mon.stats.spe*(n>=0?(2+n)/2:2/(2-n)));
  return Math.floor(value*(mon.status==='PAR'?.5:1)*(mon.item==='Choice Scarf'?1.5:mon.item==='Macho Brace'?0.5:1)*(side.tailwind?2:1));
}

function score(move, attacker, target, data) {
  if(move.name==='Fake Out'&&!attacker.fakeOutOk)return -1;
  if(!move.power)return 0;
  const special=move.category==='Special';
  const strength=special?attacker.stats.spa:attacker.stats.atk;
  const defense=special?target.stats.spd:target.stats.def;
  const base=move.power*multiplier(move,target,data)*(attacker.types.includes(move.type)?1.5:1);
  const priority=move.priority>0 && target.hp<=target.maxHp*.26 ? 120:0;
  return base*strength/defense + priority + (move.name==='Fake Out'?130:0);
}

// Plan from the public board before looking at the player's command.
export function plan(view,run,fight,data) {
  const req=view.requests.p2;
  if(req.phase==='wait')return null;
  if(req.phase==='replace')return {kind:'switch',slot:req.switches[0]};
  const self=front(view.foe), other=front(view.player);
  const moves=req.moves.filter(m=>!m.disabled);
  if(!self||!other||!moves.length)throw Error('Missing combatant or legal move');
  const choose=m=>({kind:'move',slot:m.slot,name:m.name});
  const byId=id=>moves.find(m=>m.id===id);
  const announced=view.boss?.phases.find(p=>p.kind==='move'&&p.status==='pending');
  if(announced&&byId(announced.moveId))return choose(byId(announced.moveId));
  if(fight===3){
    const move=byId(view.turn===1?'tailwhip':other.hp<other.maxHp*.25?'quickattack':'tackle');
    return choose(move||moves[0]);
  }
  if(fight===5&&self.name==='Bronzor'){
    if(!view.field.trickRoom&&byId('trickroom'))return choose(byId('trickroom'));
    if(run.difficulty>=2&&!view.sides.p2.reflect&&other.stats.atk>=other.stats.spa&&byId('reflect'))return choose(byId('reflect'));
  }
  if(fight===4){
    const wind=byId('gust')||byId('aircutter');
    if(view.turn===1&&wind)return choose(wind);
    if((other.stages.atk>1||other.stages.spa>1)&&byId('clearsmog'))return choose(byId('clearsmog'));
    if(view.turn<=2&&wind)return choose(wind);
  }
  // Kit demonstrates the immunity. At the Gym, a safe switch into Electric
  // earns the boost. Leading with a visible immunity draws coverage instead.
  const jammed=run.route==='rescue'&&fight===2;
  const telegraph=run.difficulty===1&&(![1,2].includes(fight)||multiplier(moves[0],other,data)>0);
  if(view.turn===1&&(fight===0||run.difficulty===0||jammed||telegraph))return choose(moves[0]);
  const ranked=moves.slice().sort((a,b)=>score(b,self,other,data)-score(a,self,other,data));
  if(run.difficulty>=2 && fight===2 && self.name==='Magnemite' && other.name==='Drilbur' && view.turn>1){
    const grass=req.switches.find(i=>view.foe[i].types.includes('Grass'));
    if(grass!==undefined && self.hp>1)return {kind:'switch',slot:grass,name:view.foe[grass].name};
  }
  if(run.difficulty===0 && view.turn%3===0)return choose(moves.find(m=>!m.power)||ranked.at(-1));
  if(run.difficulty>=2 && self.turnCount===1 && !view.sides.p2.lightScreen && other.stats.spa>other.stats.atk){
    const screen=moves.find(m=>m.name==='Light Screen');
    if(screen)return choose(screen);
  }
  return choose(ranked[0]);
}

// A player replacement is a genuine simulator prompt, including after a double KO.
export function resolve(sim,action,run,fight,data){
  const enemy=plan(sim.view(),run,fight,data);
  let view=sim.choose('p1',action);
  if(enemy)view=sim.choose('p2',enemy);
  while(view.phase==='replace'&&view.requests.p1.phase==='wait'){
    view=sim.choose('p2',plan(view,run,fight,data));
  }
  return view;
}
export function coaching(view,run){
  const first=view.events.findIndex(e=>e.tag==='faint'&&e.side==='p1');
  const ko=view.events[first];
  const attack=view.events.slice(0,first).reverse().find(e=>e.tag==='move'&&e.side==='p2');
  if(!ko||!attack)return 'Review the opposing sets. Try changing your lead or moving the Focus Sash.';
  const label=ko.subject+' fell after '+attack.subject+' used '+attack.detail+'. ';
  if(run.fight===3)return label+'Train for HP, keep a Sitrus Berry on your lead and use the free opening turn.';
  if(run.fight===4)return label+'Use a support move while the guard is up. Snarl softens attacks. A Normal type ignores Shadow Ball.';
  if(run.fight===5)return label+'Try Eviolite and HP training. Save a Water or Grass attack for Cubone.';
  const receive=run.route==='rescue'?'Drilbur':'Electrike';
  if(['Shock Wave','Thunderbolt','Spark','Thunder Shock'].includes(attack.detail))
    return label+'Try switching '+receive+' into the Electric move before it lands.';
  if(['Mega Drain','Giga Drain','Razor Leaf','Leaf Blade'].includes(attack.detail))
    return label+'Keep a Grass resistance in reserve and switch it in before this attack.';
  if(ko.subject==='Drilbur'&&attack.detail==='Ice Fang')return label+'Try the Focus Sash on Drilbur, then slow Luxio with Bulldoze.';
  return label+'Compare their Speed. A faster lead, priority or the Focus Sash can buy another turn.';
}
