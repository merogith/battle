// The original mine counterweight and two teas continue the courier's story.
import {btn, primary, person, sprite, esc} from './ui.js';

const weights=[1,2,3,5];
export const capacity=s=>4+((s.seed>>>4)%6);
export const load=s=>weights.reduce((sum,w,i)=>sum+((s.cargo||0)&(1<<i)?w:0),0);

export function nightGoal(s){
  if(s.zone===3){
    if(!s.balanced)return ['A','Balance the empty cage at the scales.'];
    if(!s.lift)return ['B','Send the lift up.'];
    return ['E','Take the footbridge to Kettlestone.'];
  }
  if(!s.tea)return ['A','Ask for Wren’s usual at the café.'];
  if(!s.baker)return ['B','Challenge Asa to stop the clock.'];
  return ['E',s.departed?'Revisit the last platform.':'Decide who gets the last train.'];
}

export function nightEnter(s,key,openPath){
  if(key==='tin'&&!s.tin){
    s.tin=true;openPath(s);
    s.log.push('Wren ordered two teas every night. Find the Phone on the Mineshaft Pass map before crossing to Kettlestone.');
  }
  if(key==='phone'&&!s.phone){
    if(s.raid){
      s.phone=true;
      s.log.push('Token 11 connected a call from tomorrow. The workers ride in the mail car.');
    }else if(!s.missedCall){
      s.missedCall=true;
      s.log.push('Dial 11 on the phone in the Pass to return to the quarry raid. The lift brings you back.');
    }
  }
  if(key==='cafe'&&!s.cafe){
    s.cafe=true;openPath(s);
  }
  if(key==='baker'&&s.tea){s.page='scout';s.fight=5;}
}
export function nightStep(s,action,value){
  switch(action){
    case 'rewind':
      if(s.page==='phone'&&s.zone===3&&s.missedCall&&!s.raid&&s.badge&&s.decision){
        if(!s.rewind)s.log.push('Dialed 11. Back at the quarry, eleven minutes earlier. The badge is still in my pocket.');
        s.rewind=true;s.zone=2;s.page='map';delete s.trail;
      }
      break;
    case 'pass':
      if(['ending','lowerLift'].includes(s.page)&&s.zone===2&&s.badge&&s.decision){
        s.zone=3;delete s.trail;
        if(s.rewind){
          s.page='phone';nightEnter(s,'phone');
        }else{
          s.page='nightfall';
          s.log.push('The lift clock is eleven minutes slow.');
        }
      }
      break;
    case 'crate':{
      const k=Number(value);
      if(s.page!=='scales'||s.balanced||!Number.isInteger(k)||k<0||k>=weights.length)break;
      s.cargo=(s.cargo||0)^(1<<k);break;
    }
    case 'balance':
      if(s.page==='scales'&&!s.balanced&&(load(s)===capacity(s)||value==='assist')){
        if(value==='assist')for(let i=1;i<=15;i++){
          if(load({cargo:i})===capacity(s)){s.cargo=i;break;}
        }
        s.balanced=true;
        s.log.push('The lift brake released. The dial reads '+capacity(s)+' tonnes.');
      }
      break;
    case 'raise':
      if(s.page==='lift'&&s.balanced&&!s.lift){
        s.lift=true;
        s.log.push('A second copy of the train ticket came up on the empty lift.');
      }
      break;
    case 'town':
      if(s.page==='town'&&s.zone===3&&s.lift){
        s.zone=4;s.page='counter';delete s.trail;
      }
      break;
    case 'pour':
      if(s.page==='cafe'&&!s.tea&&['wren','asa'].includes(value)){
        s.tea=value;
        s.log.push(value==='wren'?'Wren left his Macho Brace. Equip it in Team to halve Speed in Trick Room.':'Asa left an Air Balloon. Equip it in Team to dodge Ground moves until hit.');
      }
      break;
    case 'depart':
      if(s.page==='train'&&s.baker&&!s.departed&&
        (['crew','proof'].includes(value)||value==='mail'&&s.raid&&s.phone)){
        s.departed=value;s.page='credits';
        s.log.push({crew:'The crew took the last train.',proof:'The payroll reached the inquiry.',mail:'The crew hid in the mail car. The payroll rode first class.'}[value]);
      }
      break;
    case 'review':
      if(s.page==='train'&&s.departed)s.page='credits';
      break;
    default:return false;
  }
  return true;
}

export function nightScene(s,frame,echo){
  const next=primary('Back to map','map'),back=btn('Back to map','map');
  const lead=s.party[0]?.name;
  switch(s.page){
    case 'raid':return frame('Quarry • Solo raid',s.raid?'One more round?':'A light in the spoil heap',
      s.raid?'Drifloon taps the brass token against your badge case. The phone number is scratched off.':
      'A Drifloon is tangled in the emergency line. The siren winds up whenever you get close. A brass token hangs from the cord.'+
      (s.party.length<3?'<br><br>Bring three partners. There’s tall grass by the quarry.':'<br><br>Read its warnings and break through its changing defenses. You can try again for free.'),
      s.party.length===3?primary('Scout raid','challenge')+back:next,sprite('Drifloon'));
    case 'raidOut':return frame('Raid cleared • Token 11','It was holding the line',
      'When the siren cuts out, the balloon drifts up. The far end of its cord is tied around a miner’s wrist. He lets go. “Clever little thing. Kept the whole line above water.”<br><br>Keep the token for a payphone beyond the Gym.',
      next,sprite('Drifloon'));
    case 'lowerLift':return frame('Flintreach • Lower lift',s.rewind?'Eleven minutes to spare':'Doors closing',
      s.rewind?(s.raid?'The brass token is warm in your hand. The phone is ringing at the bottom of the shaft.':'The call can wait. Take the lift back to the Pass or try the raid for token 11.'):
        'Kit holds the door. “Ready? Wren says he can get us to the station.”',
      primary(s.rewind?'Return to the phone':'Descend to the Pass','pass')+back,person('Backpacker'));
    case 'nightfall':return frame('Episode 02 • Mineshaft Pass','Eleven missing minutes',
      'The lift descends. Wren checks his watch. “Three minutes past one.” The station clock reads 00:52.<br><br>He presses a single ticket into your palm. “At one the baker starts this shift over. We’ve been missing that train for six years.”',
      primary('Follow the tracks','map'),person('Worker'));
    case 'scales':{
      if(s.balanced)return frame('Freight lift • Brake released','A clean balance',
        'The scale settles at '+capacity(s)+' tonnes. '+lead+' steps off the plate, very pleased to have helped.',next,sprite(lead));
      const mass=load(s),target=capacity(s);
      const crates=weights.map((w,i)=>btn((s.cargo&(1<<i)?'✓ ':'+ ')+w+' t','crate',i,(s.cargo&(1<<i))?'chosen':'')).join('');
      return frame('Freight lift • Counterweight','Balance the cage',
        'Tap a crate to add or remove it. Match <b>'+target+' tonnes</b> to release the brake.'+
        `<span class="dial"><i style="left:${100*target/11}%"></i><span style="width:${100*mass/11}%"></span></span><b aria-live="polite">${mass} / ${target} t</b> · ${mass===target?'Balanced':mass<target?'Too light':'Too heavy'}`,
        '<div class="actions crates">'+crates+'</div>'+(mass===target?primary('Release the brake','balance'):btn('Ask '+lead+' for help','balance','assist'))+back,sprite(lead));
    }
    case 'tin':return frame('Lunch tin • Phone unlocked','Two teas. Count me in.',
      (s.rescued?'The tin Wren gave you rattles.':'A lunch tin sits in a pool of machine oil.')+' There’s a number under the lid and a receipt from Kettlestone. Two teas, paid for every night. The second cup is always returned full.'+
      '<br><br>Look for <b>Phone</b> on the Mineshaft Pass map before you cross the footbridge.'+
      (s.raid?' Your brass token fits the slot.':''),next);
    case 'phone':return frame('Service phone',s.raid?'A call from tomorrow':'Please deposit token 11',
      s.raid?'Your own voice. Out of breath. “Listen. The guard checks tickets at the front. I got twelve people into the mail car. Tell them to lie down.” The line clicks. You hear yourself dial.':
      'A voice repeats “Eleven.” You turn the dial. In the receiver you hear the quarry siren, eleven minutes ago.<br><br><b>Dial 11</b> to return to Flintreach for the Drifloon raid. Your badge and puzzle progress stay with you. Take the Mine lift back. The call is optional.',
      s.raid?next:primary('Dial 11 • Go back','rewind')+btn('Stay in the Pass','map'));
    case 'lift':return frame('Lift cage',s.lift?'One ticket, twice':'An empty cage',
      s.lift?'As the cage rises, a second ticket floats out. Same number. Same little crescent where Wren bit the corner. The footbridge swings down.':
        s.balanced?'The weight holds. A time card in the cage bears today’s date and a six-year streak of perfect attendance.':'The brake is on. Balance the scales on the other side of the shaft.',
      s.balanced&&!s.lift?primary('Raise the cage','raise')+back:next);
    case 'town':return frame('Footbridge','Kettlestone, one mile',
      s.lift?'You smell fresh bread. The bridge will swing shut when you cross.'+(s.tin&&!s.phone&&!s.missedCall?' You haven’t tried the phone in the Pass yet.':''):'The bridge is still up. Raise the lift first.',
      s.lift?primary('Cross over','town')+back:next);
    case 'counter':return frame('Kettlestone • 00:52','The usual?',
      'A woman in a floury apron shouts from the bakery. “Tell Wren his tea’s getting cold.”<br><br>On the platform a conductor tears a ticket in half, sticks the halves together and tears it again.',
      primary('Enter Kettlestone','map'),person('Baker'));
    case 'cafe':return s.tea?frame('The Night Kitchen',s.tea==='wren'?'A regular customer':'Eleven minutes off',
      s.tea==='wren'?'The collector lifts Wren’s untouched cup. “I let the company put men on credit. Every time they die, their debt rolls over. The baker keeps the clock running.”<br><br><b>Macho Brace unlocked.</b> Wren left his training weights on the chair. Equip them in Team. Half Speed can win you the first move in Trick Room.':
      'Asa finishes her first hot drink in six years. “They put my son on a double shift. Every night I turn the clock back so his train can come. I know what it costs the others.”<br><br><b>Air Balloon unlocked.</b> “He always wanted a red one.” Equip it in Team to float over Ground attacks until you take a hit.',
      next,person(s.tea==='wren'?'Worker':'Baker')):
      frame('The Night Kitchen','One pot left',
      (s.tin?'The cook recognizes the tin and sets out two cups.':'An empty chair still has a place set for Wren.')+
      ' The baker is asleep on her feet. You have enough tea to keep one promise. Who gets the last cup?<br><br>Wren offers his <b>Macho Brace</b> to halve Speed. Asa offers an <b>Air Balloon</b> to avoid Ground attacks. Her bakery runs on Trick Room. The slowest moves first.',
      primary('Keep Wren’s order','pour','wren')+btn('Give Asa a break','pour','asa')+back,person('Baker'));
    case 'baker':return frame('Bakery','Closed for eleven minutes','“Have a cup of tea while you wait.” The minute hand ticks backwards.',next,person('Baker'));
    case 'bakerOut':return frame('Clock stopped • '+s.last.turns+' turns','One minute past one',
      'Asa listens to the empty bakery. The oven timer rings for the first time in six years. '+
      (s.tea==='asa'?'“My boy always ate the heel,” she says, and cuts it off for you.':'The collector puts a receipt on the counter. Balance due, zero.')+
      ' Down the street, the whistle blows.',next,person('Baker'));
    case 'train':{
      if(!s.baker)return frame('Platform 1','Delayed again','The platform clock keeps winding itself back. Find out who runs the bakery.',next);
      if(s.departed)return frame('Platform 1','Tracks in the snow','The rails are still warm.',primary('Read the last dispatch','review')+back);
      return frame('Platform 1 • The last train','One ticket',
        'The conductor offers a choice. Twelve workers can leave under one crew ticket. Or a witness can carry the payroll to the morning inquiry. The company checks every passenger.'+
        (s.raid&&s.phone?'<br><br>Your voice on the phone said there was another way.':''),
        primary('Send the workers','depart','crew')+btn('Send the evidence','depart','proof')+
        (s.raid&&s.phone?btn('Use the mail car','depart','mail','chosen'):'')+back,person('Worker'));
    }
    case 'credits':{
      const finish={
        crew:['Twelve seats','By dawn, twelve people are eating breakfast with their families. The inquiry opens without a witness.'],
        proof:['The morning edition','A clerk reads out the names. The first compensation cheque comes through before the workers make it home on foot.'],
        mail:['Postage paid','The conductor takes your ticket. You testify at nine. Twelve very dusty witnesses file in behind you. Kit is laughing too hard to speak.']
      }[s.departed];
      return frame('End of episode 02 • '+esc(s.name),finish[0],finish[1]+' '+
        (s.decision==='send'?'The town kept a recording of your broadcast.':'Iona puts a sealed register on the magistrate’s desk.')+
        (echo?'<br><br>'+esc(echo):'')+'<br><br>'+lead+' leaves you half a bread roll on the windowsill.',
        primary('Another run','new')+btn('Stay in town','map')+btn('Journal','journal'),sprite(lead));
    }
    default:return '';
  }
}
