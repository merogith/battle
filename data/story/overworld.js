// Even stops are towns, odd stops are the roads between them. The story row
// owns the eastern exit. A walk can revisit a place but never move that row.
(function(root) {
    'use strict';
    const width=17,height=9;
    // Each stroke joins a sequence of x,y points. The first is the main road,
    // the next two end at landmarks. The final stroke is a concealed spur.
    function terrain(...strokes) {
        const tiles=Array(width*height).fill('#');
        strokes.forEach((line,i)=>{
            let [x,y]=line;
            if(!i) tiles[x+y*width]='S';
            for(let j=2;j<line.length;j+=2){
                const X=line[j], Y=line[j+1];
                if(x!==X&&y!==Y)throw Error('Diagonal path');
                while(x!==X||y!==Y){
                    x+=Math.sign(X-x); y+=Math.sign(Y-y);
                    const n=x+y*width;
                    if(tiles[n]==='#')tiles[n]=i===3?'+':'.';
                }
            }
            const n=x+y*width;
            if(!['.','+'].includes(tiles[n])) throw Error('Overlapping landmarks');
            tiles[n]='EAB?'[i];
        });
        return tiles;
    }
    const places=[];
    function stop(name,theme,tiles,kind,a,b,hook,first,opened,secret,from,link) {
        places.push({name,theme,tiles,kind,a,b,hook,first,opened,secret,from,link});
    }
    // The undelivered post follows a courier through towns that remember different versions of her.
    stop('Pallet Town','harbor',terrain(
        [1,5,6,5,6,3,12,3,12,5,15,5],[3,5,3,2,5,2],[9,3,9,7,13,7],[12,3,12,1,15,1]),
        'carry','Drying line','Pier lamp',
        'A red scarf is snagged on the drying line. The keeper wants a shade for the pier lamp.',
        'Two buttonholes in the scarf fit the lamp perfectly. The hem says IONA.',
        'Red light from the pier picks out a set of wet steps.',
        'An envelope in a bottle. “If I miss the ferry, let my brother light the way.” The postmark is tomorrow.',
        18,'The League seal fits an old slot in the pier lamp.');
    stop('Breakwater Road','surf',terrain(
        [1,6,4,6,4,4,11,4,11,2,15,2],[4,4,4,1,2,1],[9,4,9,7,14,7],[6,4,6,2,8,2]),
        'dial','Tide wheel','Buoy chain',
        'A brass wheel sets the buoy depth. The chart says {n}.',
        'The wheel clicks to {v}. Pull the chain at {n}.',
        'A net full of mail surfaces between two breakers.',
        'A hospital bill made out to the courier. On the back her brother has written “I took the extra shift.”',
        0,'Use the red scarf to spot the submerged float.');
    stop('Flintreach Town','quarry',terrain(
        [1,4,15,4],[5,4,5,1,9,1],[12,4,12,7,6,7],[2,4,2,7,4,7]),
        'echo','Chisel','Hammer',
        'A miner taps from behind the wall. Answer on the tools.',
        'Another knock. A shower of grit falls into your palm.',
        'The wall swings inward. A miner waves you through.',
        'The safety register has two columns for Wren. One records overtime. The other records his funeral.',
        1,'Show the foreman the courier’s bill. He opens a service door.');
    stop('Mineshaft Pass','tunnel',terrain(
        [1,2,7,2,7,6,14,6,14,4,15,4],[3,2,3,6,1,6],[10,6,10,1,13,1],[7,4,5,4,5,7]),
        'weigh','Load coal','Send cart',
        'The empty cage is jammed. Match the counterweight of {n} sacks.',
        'The cart holds {v} sacks. The chalk mark calls for {n}.',
        'The counterweight drops. A maintenance car rises with a lunch pail on its seat.',
        'The bread is still hot. Someone scratched a café order into the lid. “Two teas. Count me in.”',
        12,'Call Bay Nine on the lift phone. The woman sends the car up empty.');
    stop('Kettlestone Town','cafe',terrain(
        [1,6,6,6,6,4,10,4,10,2,15,2],[3,6,3,2,7,2],[10,4,13,4,13,7],[8,4,8,7,10,7]),
        'fork','Serve the cook','Serve a stranger',
        'One last pot of tea. The cook hasn’t sat down all day. A stranger keeps asking for a second cup.',
        'The cook slides you a key. “Take the back stairs. He can see you from the street.”',
        'The stranger raises the second cup to an empty chair. A panel slides back underneath it.',
        'The booth hides a handbill for night school. A child has drawn the same little bird beside every name.',
        3,'The cook recognises Wren’s lunch pail. “He always paid for the man in the corner.”');
    stop('Canopy Mile','forest',terrain(
        [1,4,3,4,3,2,8,2,8,5,12,5,12,3,15,3],[3,4,3,7,6,7],[10,5,10,1,13,1],[12,5,12,7,15,7]),
        'reverse','Hollow oak','Fallen nest',
        'A chick is calling from a fallen nest. Find a safer home in the hollow oak.',
        'The chick climbs onto a sleeve. Its parents call from the hollow oak.',
        'The parents drop a ribbon of bark. It points into a tunnel under the roots.',
        'Rows of class photographs, all taken beneath this oak. Your partner presses a nose to the same face in each row.',
        4,'Follow the bird from the handbill straight to the nest tunnel.');
    stop('Lindenbell Town','school',terrain(
        [1,5,5,5,5,3,11,3,11,5,15,5],[5,3,2,3,2,1],[7,3,7,7,11,7],[11,3,14,3,14,1]),
        'dial','Slide projector','Read caption',
        'The roll goes from pupil six straight to eight. Slide {n} has been spliced in backwards.',
        'Slide {v} is in the frame. Read the caption under slide {n}.',
        'A pupil points past the edge of the photograph. Behind the screen is a darkroom.',
        'A strip of negatives shows the missing pupil ten years later, signing a patrol log in Reedmarket.',
        8,'Match the torn school ribbon to the pupil in the photo.');
    stop('Warden’s Track','marsh',terrain(
        [1,2,5,2,5,5,9,5,9,7,15,7],[3,2,3,7],[9,5,9,2,11,2],[13,7,13,3,15,3]),
        'echo','Short whistle','Long whistle',
        'Someone answers from the brush. Repeat the three ranger calls in order.',
        'A flashlight bobs on the ridge.',
        'A warden pushes the reeds apart, showing you a trail of dry stones.',
        'The log ends halfway through a sentence. “If they call my patrol number again tonight, don’t send my daughter.”',
        6,'Use the patrol number from the negatives to call the warden.');
    stop('Reedmarket City','market',terrain(
        [1,4,7,4,7,6,12,6,12,4,15,4],[4,4,4,1,8,1],[10,6,10,2,14,2],[4,4,4,7,2,7]),
        'carry','Fish stall','Lost property',
        'A fishmonger has been paid with a patrol badge. Someone at lost property is looking for it.',
        'The badge has a piece of school ribbon caught in the pin.',
        'A woman at the counter pockets the badge and waves you under the shutters.',
        'The daughter sweeps ice off four crates. All four bear the same live cargo number. One of them moves.',
        7,'Read the patrol log to the woman at lost property.');
    stop('Lakeside Road','lake',terrain(
        [1,7,5,7,5,3,10,3,10,5,15,5],[5,3,2,3,2,1],[8,3,8,7,12,7],[12,5,12,1,15,1]),
        'weigh','Fill bucket','Tip the sluice',
        'The floodgate swings at {n} buckets. A crate bumps against the bars.',
        'The cistern has {v} buckets. Tip it at {n} to free the crate.',
        'The grate rises. A narrow towpath runs behind it.',
        'Only a blanket inside. Wet footprints lead from it to a ferry that stopped running twenty years ago.',
        10,'Blow the ferry whistle. A lockkeeper opens the floodgate.');
    stop('Glasswater City','canal',terrain(
        [1,3,6,3,6,6,11,6,11,3,15,3],[3,3,3,7,1,7],[8,6,8,1,12,1],[13,3,13,7,15,7]),
        'fork','Take the ferry','Stay on shore',
        'The ferry is back. Mara needs a witness aboard, but her brother is still running down the pier.',
        'Mara hands you the wheel. The captain unlocks the lower deck to look for passengers.',
        'You catch the line. Her brother swings aboard and lowers a ladder to the pontoon.',
        'A row of collars hangs from a nail, each marked with a different year. A whistle sounds from inside the nearest one.',
        9,'The wet footprints lead up to Mara’s brother. His shoes are dry.');
    stop('Switchback Road','works',terrain(
        [1,6,4,6,4,2,9,2,9,6,13,6,13,3,15,3],[4,4,1,4,1,1],[9,4,11,4,11,1],[7,2,7,7,5,7]),
        'reverse','Parcel chute','Sorting bench',
        'The label printer has jammed at the sorting bench. One parcel is waiting to go back down the chute.',
        'You peel off a label. Someone has paid for return postage every year since the plant closed.',
        'The chute changes direction. A hinged sorting table folds down to make a bridge.',
        'A photograph of Nera and her wife lies inside a padded envelope. On its back, a frequency and a time.',
        10,'The collar whistle triggers the sorter’s emergency return.');
    stop('Brasslock City','freight',terrain(
        [1,3,8,3,8,5,15,5],[4,3,4,7,7,7],[11,5,11,1,14,1],[13,5,13,7,15,7]),
        'dial','Tune intercom','Transmit',
        'Bay Nine has no electricity. The intercom works anyway. The dial is worn at channel {n}.',
        'Channel {v}. Try channel {n} when the yard falls quiet.',
        'A woman on the other end whispers an address. The warehouse door unlocks.',
        'A portable relay clicks on. You hear yourself telling a hiker to turn back. You haven’t climbed the pass yet.',
        11,'Play the frequency written on Nera’s photograph.');
    stop('Highcountry Pass','snow',terrain(
        [1,7,6,7,6,5,10,5,10,3,13,3,13,1,15,1],[3,7,3,3,1,3],[6,5,6,1,8,1],[12,3,12,7,15,7]),
        'echo','Red flare','White flare',
        'A hiker across the gap sends three flashes. Match the order.',
        'Footsteps crunch on the far side of the drift.',
        'A rescue rope uncoils. Footprints appear on a ledge below the snow.',
        'Your name is tied to one end of the rope. A child’s mitten is tied to the other. The knot is still warm.',
        12,'Call out the warning from the relay. The hiker throws the rope.');
    stop('Beaconrest Town','summit',terrain(
        [1,5,4,5,4,3,9,3,9,5,15,5],[4,3,4,1,1,1],[12,5,12,2,15,2],[6,3,6,7,9,7]),
        'carry','Signal stove','Warming hut',
        'The warming hut has gone dark. The last hot brick is on the stove.',
        'You wrap the brick in a blanket. A small hand draws a circle on the frosted window.',
        'The ice melts off the door. A trail of little boot prints leads down the ridge.',
        'Inside the other mitten, a brass clapper from Vespergate. A label says “For the bell that rings when nobody dies.”',
        13,'Show the child the missing mitten through the window.');
    stop('Cathedral Approach','glass',terrain(
        [1,4,6,4,6,2,12,2,12,4,15,4],[3,4,3,7,7,7],[10,2,10,6,14,6],[3,4,3,1,1,1]),
        'reverse','Empty belfry','Flooded steps',
        'The reflection shows a bell over the flooded steps. Its twin is missing from the belfry.',
        'You lift a bronze bell out of ankle-deep water. Your reflection strains under the weight.',
        'The first toll draws a stairway down the face of the glass.',
        'Beneath the water, a list of names is being read aloud. The reader stops just before yours.',
        14,'Strike the submerged bell with the brass clapper.');
    stop('Vespergate Town','chapel',terrain(
        [1,5,7,5,7,3,15,3],[4,5,4,2,1,2],[10,3,10,7,13,7],[7,3,7,1,10,1]),
        'fork','Ring the bell','Muffle the bell',
        'Ina is about to read the names. The families want a public hearing. One witness is afraid to be found.',
        'People spill into the square. A witness slips out through an open vestry door.',
        'Ina reads each name into a wax cylinder. The witness lights a candle and opens the vestry.',
        'There is a roll of unused League ribbons in the cupboard. One already bears your partner’s name.',
        15,'You heard the witness’s name in the water. Ina left it off her list.');
    stop('Victory Road','crags',terrain(
        [1,7,4,7,4,5,8,5,8,3,12,3,12,1,15,1],[4,5,4,1,2,1],[10,3,10,7,14,7],[12,3,15,3,15,5]),
        'echo','Tap stone','Stamp twice',
        'The old gatekeeper taught his partner a rhythm for finding the path in fog. Answer the echo.',
        'A shape moves on the far side of the ridge.',
        'The fog pulls apart. The ruined arch leads to the first winners’ gallery.',
        'A hundred empty frames. Every plaque has a tiny scratch where the trainer’s name used to be. One frame still smells of salt.',
        16,'Thread the League ribbon through the arch. The gatekeeper remembers you.');
    stop('Pokémon League','plateau',terrain(
        [1,4,15,4],[5,4,5,1,2,1],[11,4,11,7,14,7],[8,4,8,1,11,1]),
        'fork','Sign your name','Leave a paw print',
        'Orin puts down a stamp. “We can only put one of you on the return ticket.”',
        'Orin stamps your name. Your partner catches the carbon copy before it blows away.',
        'Your partner steps on the ink pad. Orin smiles. “You used to do that the other way round.”',
        'Behind the counter, Iona sorts tomorrow’s post. “I keep the other ticket,” she says. “How else would I get you both back to the pier?”',
        17,'The return ticket fits the empty frame. The scratch on the plaque matches your handwriting.');
    const permitted=(limit,id)=>Number.isInteger(id)&&id>=0&&id<places.length&&id<=limit;
    const count=s=>Object.values(s.places).filter(p=>p.found).length;
    const mirror=(s,id,p)=>(s.seed>>>(id%19))&1 ? Math.floor(p/width)*width+width-1-p%width : p;
    const tile=(s,id,pos)=>Number.isInteger(pos)&&pos>=0&&pos<width*height?places[id].tiles[mirror(s,id,pos)]:'#';
    const point=(s,id,mark)=>mirror(s,id,places[id].tiles.indexOf(mark));
    const blank=(s,id)=>({pos:point(s,id,'S'),n:0,open:false,found:false,partner:'',answer:''});
    const local=(s,id)=>s.places[id]||blank(s,id);
    const walkable=(s,id,pos)=> {
        const c=tile(s,id,pos);
        return c!=='#'&&(!'+?'.includes(c)||!!s.places[id]?.open);
    };
    function restore(raw,seed) {
        const s={version:1,seed:seed>>>0,places:{}};
        if(raw?.version!==1||raw.seed!==s.seed)return s;
        for(let id=0;id<places.length;id++){
            const item=raw.places?.[id];
            if(!item||typeof item!=='object')continue;
            const p=s.places[id]=blank(s,id);
            p.open=item.open===true;
            p.found=p.open&&item.found===true;
            p.answer=p.open&&['A','B','link','partner'].includes(item.answer)?item.answer:'';
            if(p.found&&typeof item.partner==='string')p.partner=item.partner.slice(0,100);
            const max=['dial','weigh'].includes(places[id].kind)?3:solution(s,id).length-(p.open?0:1);
            if(Number.isInteger(item.n)&&item.n>=0&&item.n<=max)p.n=item.n;
            if(walkable(s,id,item.pos))p.pos=item.pos;
        }
        return s;
    }
    function path(s,id,goal) {
        if(!walkable(s,id,goal))return null;
        const start=local(s,id).pos;
        const from=new Map([[start,null]]), queue=[start];
        for(let i=0;i<queue.length;i++){
            const pos=queue[i];
            if(pos===goal){
                const result=[];
                for(let p=goal;p!==start;p=from.get(p))result.unshift(p);
                return result;
            }
            for(const step of [-width,1,width,-1]){
                const p=pos+step;
                if(!from.has(p)&&walkable(s,id,p)){from.set(p,pos);queue.push(p);}
            }
        }
        return null;
    }
    const number=(s,id)=>1+((s.seed%37+id*13)%3);
    // Keep the local guide at the same crossroads even after a secret opens.
    function waypoint(s,id){
        const fresh=restore(null,s.seed);
        const steps=path(fresh,id,point(fresh,id,'E'));
        return steps[Math.floor(steps.length/2)];
    }
    // The ink on four letters changes after a choice elsewhere, in either order.
    const replies={
        6:[4,'On the paper sleeve the cook has written, “We saved him a seat at the end of the row.”',
             'The stranger is at the edge of the photograph, passing the missing pupil a second cup.'],
        12:[10,'Mara’s brother is on the other line. He walked the whole way. His first question is whether she made it.',
               'Mara and her brother take turns reading out the names on the collars. One of them is yours.'],
        17:[16,'The square is still singing the names. The gatekeeper starts writing them in the empty frames.',
               'The witness has sent a wax cylinder. A voice gives the date of the next hearing. It was yesterday.'],
        0:[18,'Your signature is on the glass now. A paw print covers it from the inside.',
              'Your partner’s ink print has dried on the bottle. Your thumb fits the smudge beside it.'],
    };
    function readLetter(s,id){
        const reply=replies[id],answer=reply&&s.places[reply[0]]?.answer;
        return places[id].secret+(answer==='A'?' '+reply[1]:answer==='B'?' '+reply[2]:'');
    }
    function letters(s){
        return places.flatMap((place,id)=>{
            const p=s.places[id];
            if(!p?.found)return [];
            const choice=place.kind==='fork'&&['A','B'].includes(p.answer)?place[p.answer.toLowerCase()]+'. ':'';
            return [{name:place.name,text:choice+readLetter(s,id)}];
        });
    }
    function returnClue(s,id,home){
        const target=places.find((place,i)=>i<=home&&i<id&&place.from===id&&!local(s,i).open);
        return target?'This opens a shortcut in '+target.name+'.':'';
    }
    function solution(s,id) {
        const {kind}=places[id];
        if(kind==='fork')return 'A';
        if(kind==='echo')return ['ABA','BBA','ABB','BAB','AAB','BAA'][(s.seed+id)%6];
        if(kind==='dial'||kind==='weigh')return 'A'.repeat(number(s,id))+'B';
        return kind==='reverse'?'BA':'AB';
    }
    const result=(s,id,p,found=false)=>({
        state:{...s,places:{...s.places,[id]:p}},changed:true,found,reward:found&&(count(s)+1)%3===0,
    });
    function assist(s,id,partnerFoundTrail=false){
        if(!places[id]||places[id].kind==='fork'||local(s,id).open||(!partnerFoundTrail&&!s.places[places[id].from]?.found))return {state:s,changed:false};
        return result(s,id,{...local(s,id),open:true,answer:partnerFoundTrail?'partner':'link'});
    }
    function act(s,id,goal,partner) {
        if(!places[id]||!path(s,id,goal))return {state:s,changed:false};
        const mark=tile(s,id,goal),place=places[id],p={...local(s,id),pos:goal};
        if(mark==='?'&&!p.found){
            p.found=true;
            p.partner=partner||'';
            return result(s,id,p,true);
        }
        const update=()=>result(s,id,p);
        if(p.open||!['A','B'].includes(mark))return update();
        const code=solution(s,id);
        const unlock=()=>{p.open=true;p.answer=mark;return update();};
        if(place.kind==='fork')return unlock();
        if(place.kind==='dial'||place.kind==='weigh'){
            if(mark==='A'){p.n=p.n%3+1;return update();}
            if(p.n===number(s,id))return unlock();
            return {...update(),message:place.kind==='dial'?'Only static. Check the setting, then try again.':'The weight is off. Try a different load.'};
        }
        if(mark===code[p.n]){
            if(++p.n===code.length)return unlock();
            return update();
        }
        if(place.kind==='echo'){
            p.n=0;
            return {...update(),message:'The sound fades. Begin the sequence again.'};
        }
        return {...update(),message:p.n?'You already have it. Try the other landmark.':'You need to bring something here first.'};
    }
    const trails=[
        'The tide carries back a scrap of paper. Your partner bounds down the wet steps.',
        'Drops from the pouch make a trail along the sea wall.',
        'A bell rings under the time clock. Your partner noses open the door to the night shift.',
        'Behind the trolley, two narrow rails disappear into a side tunnel.',
        '', // The café, ferry, chapel and League require a deliberate choice.
        'The moth flutters under a root. There’s room to crawl through.',
        'Your partner recognizes the courtyard in the photograph.',
        'The loose end of a red thread winds away between the trees.',
        'Wind lifts a flap of canvas behind the bakery.',
        'Your little diver surfaces again by the steps below the jetty.',
        '',
        'Behind the cart, your partner spots an old mail chute.',
        'Your partner hears the key turn in a second lock across the yard.',
        'The trail of brass studs continues under the snow shelf.',
        'Three beams pick out the entrance to a maintenance tunnel.',
        'The shadows of two swallows meet at the mouth of a stairwell.',
        '',
        'With the bridge level, your partner can reach a ledge below the boards.',
        '',
    ];
    function describe(s,id) {
        const p=local(s,id), place=places[id];
        if(p.found)return readLetter(s,id);
        if(p.open&&p.answer==='partner'&&trails[id])return trails[id]+' Follow the sparkle.';
        if(p.open)return (place.kind==='fork'&&p.answer==='A'?place.first:place.opened)+' Follow the sparkle.';
        if(place.kind==='fork'&&s.places[place.from]?.found)return place.hook+' '+place.link;
        if(place.kind==='echo'){
            const seq=solution(s,id);
            return (p.n?place.first:place.hook)+' '+[...seq].map(m=>place[m.toLowerCase()]).join(' → ')+'.'+(p.n?' ('+p.n+'/3)':'');
        }
        return (p.n?place.first:place.hook).replaceAll('{n}',number(s,id)).replaceAll('{v}',p.n);
    }
    root.Overworld=Object.freeze({width,height,places,permitted,point,tile,path,walkable,restore,local,count,act,assist,solution,describe,waypoint,letters,returnClue});
})(globalThis);
