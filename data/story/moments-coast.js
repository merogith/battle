// The night post, from the harbor to the forest. The choice history is the
// complete state. The same action always redraws the same piece of scenery.
(function (root) {
    'use strict';
    const ink='#102737', deep='#194358', blue='#337993', aqua='#80dcd2', teal='#369b99';
    const paper='#fff1cf', sand='#deb87f', gold='#ffce62', red='#de6551', rust='#903e38', wood='#a36744';
    const line=(d,color=ink,w=2)=>'<path d="'+d+'" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    const fill=(d,color,edge=ink,w=2)=>'<path d="'+d+'" fill="'+color+'" stroke="'+edge+'" stroke-width="'+w+'" stroke-linejoin="round"/>';
    const rect=(x,y,w,h,color,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>';
    const oval=(x,y,rx,ry,color)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+color+'"/>';
    const dot=(x,y,r,color)=>oval(x,y,r,r,color);
    const group=(x,y,body,transform='')=>'<g transform="translate('+x+' '+y+') '+transform+'">'+body+'</g>';
    const shine=(x,y,size=1)=>group(x,y,fill('M0 -9L2 -2 8 0 2 2 0 9 -2 2 -8 0 -2 -2Z',paper,gold,1),'scale('+size+')');
    const doubleFlash=(x,y)=>shine(x,y)+shine(x+14,y-3,.65);
    const water=rect(0,68,320,42,deep)+rect(0,68,320,4,blue)+
        line('M7 79h27m8 0h8M63 92h21m14 0h15M243 83h21m7 0h26M168 102h35M308 97h9M10 103h20',blue,3);
    const offer=(text,art,choices)=>({text,art,choices});
    const finish=(text,art,done)=>({text,art,done});

    const boat=fill('M-51 -6L-19 -8 1 -33 17 -8 51 -6 32 12 -32 12Z',paper)+
        fill('M-51 -6L-10 3 51 -6 32 12 -32 12Z',sand)+fill('M-20 1L1 -33 17 -1 -9 5Z',paper)+
        line('M-33 7L28 7',red,3)+line('M1 -28L2 1',sand);
    const glider=fill('M-55 -25L58 0 -34 26 -18 3Z',paper)+
        fill('M-18 3L58 0 -10 15Z',sand)+line('M-37 -16L25 -3M-23 19L23 7',red,3);
    const letter=fill('M-48 -32H48V31H-48Z',paper)+line('M-48 21L-10 -18 48 21M-48 -24L-10 15 48 -24',sand)+
        rect(24,-25,17,17,red)+line('M28 -18l5 4 4 -6',paper)+line('M-31 6h38M-31 13h28M-31 20h15',wood);
    function foldArt(path,mode,sent) {
        const lamp=group(34,20,
            rect(-4,15,8,37,wood)+rect(-10,-3,20,22,ink,2)+rect(-7,0,14,15,gold)+
            fill('M-14 -3L0 -16 14 -3Z',red)+dot(0,8,16,'#ffcb522a')+dot(0,8,4,paper));
        const reflection=sent?line('M231 79h56M240 88h38M249 95h21',gold,3)+doubleFlash(279,66):
            line('M14 78h36M23 86h26M26 94h13',gold,3)+doubleFlash(66,38);
        const base=water+line('M0 65H97M8 62V90M86 63V88',wood,7)+line('M0 61H97',sand,2)+lamp+reflection;
        if(!path.length)return base+group(166,49,letter,'rotate(-6)')+doubleFlash(237,31);
        if(mode==='sheet')return base+group(160,50,
            fill('M-62 -14L0 -38 62 -14 55 27H-55Z',paper)+
            fill('M-62 -14L0 -38 0 14Z',sand)+fill('M62 -14L0 -38 0 14Z',paper)+
            line('M-52 20h104',red,4)+doubleFlash(20,0));
        if(mode==='wing')return base+group(161,49,
            fill('M-53 -38L54 0 -53 38 -36 0Z',paper)+fill('M-53 38L-36 0 54 0Z',sand)+
            line('M-41 -27L27 -4M-41 27L27 4',red,3));
        if(mode==='boat')return base+group(sent?220:138,73,boat)+line(sent?'M134 87h30m-20 6h39':'M105 87h69',aqua);
        return base+group(sent?235:149,44,glider,'rotate(-8)')+line(sent?'M109 30h59M123 43h70M135 58h25':'M82 34h10M74 43h24',aqua);
    }
    function pallet({lead,echo},path) {
        const memories={
            light:['Two flashes over the water. '+lead+' blinks twice back. In the light, two creases appear in Iona’s mail.','Fold in the light','glider'],
            song:['You hum the tune from the pier. '+lead+' supplies the last note. Your hands know every fold of the sheet.','Fold to the tune','boat'],
            letter:['“When you get to the pier, turn around.” You turn. A woman in a postal cap is folding a paper boat.','Copy her folds','boat'],
        };
        const hint=memories[echo];
        if(!path.length){
            const choices=[['rail','Fold in half'],['corner','Fold diagonally']];
            if(hint)choices.push(['memory',hint[1]]);
            return offer(hint?hint[0]:lead+' taps twice as the lamp fades. On Iona’s night mail, in your handwriting, “Fold and send to Breakwater.”',foldArt(path),choices);
        }
        const mode=path[0]==='memory'&&hint?hint[2]:path[0]==='corner'?'glider':'boat';
        const hull=mode==='boat';
        const sent=path.includes('send');
        if(path.length===1&&path[0]!=='memory'){
            return offer(hull?'The paper springs apart at the bottom. Two white points rise.':'A long nose. Two seams run back like the flight feathers of a bird.',
                foldArt(path,hull?'sheet':'wing'),[hull?['open','Open the hull']:['press','Press the wings flat']]);
        }
        const art=foldArt(path,mode,sent);
        if(!sent)return offer(hull?'The ebb runs straight to Breakwater Bridge.':'A sea breeze catches the tip. Breakwater Bridge is downwind.',
            art,[['send',hull?'Set it on the tide':'Launch into the wind']]);
        return finish(hull?'The little boat snags on a red strap under Breakwater Bridge. Two lights answer.':
            'The glider circles a red strap under Breakwater Bridge. Two lights answer.',art,mode);
    }

    const ticket=fill('M-42 -23H42V-8Q31 0 42 8V23H-42V8Q-31 0 -42 -8Z',gold)+
        line('M-25 -14H25M-25 14H25',wood)+dot(-12,0,5,ink)+dot(7,0,5,ink)+fill('M11 23L18 15 24 23Z',ink);
    function hookArt(target,path,prior) {
        const bag=target==='left'?70:250;
        const x=path.includes('swing')?bag:path.length?(path[0]==='left'?70:path[0]==='right'?250:bag):160;
        const hauled=path.includes('haul');
        const caught=path.includes('sink')||path[0]==='pull'||path[0]==='tail';
        const post=rect(-8,0,16,96,wood,3)+rect(-5,0,3,95,sand)+line('M-9 24H9M-9 29H9',ink,3);
        const deck=rect(0,30,320,80,deep)+group(18,6,post)+group(302,6,post)+
            rect(0,7,320,9,wood)+line('M0 8H320',sand,3)+line('M34 36H282M14 101H306',blue,3)+
            line('M16 65h21M117 73h30M180 87h30M268 54h35',aqua);
        const satchel=fill('M-26 3L-23 38 22 38 26 3Z',rust)+line('M-19 6Q0 -30 20 6',red,5)+
            fill('M-27 4L-24 19 0 26 24 19 27 4Z',red)+rect(-4,19,8,10,gold,2);
        if(hauled)return deck+group(95,41,satchel,'rotate(-9)')+group(189,57,ticket,'rotate(6)')+doubleFlash(242,48);
        const y=caught?47:23;
        const cord=line('M160 4L'+x+' '+y,paper,2)+group(x,y,line('M0 0v12c0 12 -14 12 -14 2l4 2',sand,3));
        const marker=prior==='boat'?group(bag,30,boat,'scale(.44)'):prior==='glider'?group(bag,27,glider,'scale(.47) rotate(-8)'):'';
        return deck+group(bag,caught?55:66,satchel,'rotate(6)')+(caught?doubleFlash(bag+23,44):marker)+cord;
    }
    function breakwater({seed,lead,prior},path) {
        const target=seed%2?'right':'left';
        const art=hookArt(target,path,prior[0]);
        if(!path.length){
            const choices=[['left','Swing left'],['right','Swing right']];
            if(prior[0]==='boat')choices.push(['pull','Hook the paper boat']);
            if(prior[0]==='glider')choices.push(['tail','Follow the glider down']);
            return offer('Iona’s red pouch is sinking. Get the hook over the strap.',art,choices);
        }
        if(path.includes('haul'))return finish('The ink runs off every name but one. A punched card for Wren Moss, Flintreach Quarry. He never clocked out.',art,'ticket');
        if(path[0]!==target&&['left','right'].includes(path[0])&&path.length===1)
            return offer(lead+' leans against the other rail. The strap is on the '+target+'.',art,[['swing','Swing across']]);
        if(!path.includes('sink')&&['left','right'].includes(path[0]))
            return offer('The iron tip hangs above the strap.',art,[['sink','Lower the hook']]);
        return offer('The red strap pulls tight. Something knocks against the clasp.',art,[['haul','Haul it onto the pier']]);
    }

    // The card rescued from the sea already has both punches. The machine
    // accepts a replacement card with the same pair of holes in either order.
    function clockArt(path) {
        const out=path.includes('out');
        const card=path[0]==='card';
        const clock=dot(0,0,42,ink)+dot(0,0,39,gold)+dot(0,0,34,paper)+
            line('M-28 0h5M28 0h-5M0 -28v5M0 28v-5',wood,3)+
            line(out?'M0 22V0L-18 2':'M16 7L0 0V-26',ink,4)+dot(0,0,5,rust);
        const box=rect(6,4,272,102,ink,10)+rect(10,8,264,94,wood,8)+
            rect(108,13,157,84,deep,8)+group(58,55,clock);
        const handle=group(272,55,line('M0 0L26 -34',ink,12)+line('M0 0L26 -34',sand,7)+
            dot(26,-34,14,ink)+dot(26,-34,11,red)+dot(0,0,9,gold),out?'scale(1 -1)':'');
        const base=box+handle;
        if(out)return base+group(190,55,
            line('M-14 0H58M50 0V13M34 0V8',ink,13)+line('M-14 0H58M50 0V13M34 0V8',gold,9)+
            dot(-36,0,26,ink)+dot(-36,0,23,gold)+dot(-36,0,13,deep)+line('M-54 -3q4 -15 17 -15',paper,3),'rotate(-14)')+doubleFlash(234,24);
        const slot=rect(120,18,132,13,ink,3)+rect(126,21,120,4,sand,1);
        if(!path.length)return base+slot+group(186,65,ticket,'rotate(-5)')+doubleFlash(240,51);
        const die=(x,punched)=>group(x,0,
            rect(-9,21,18,punched?11:21,blue,3)+rect(-12,punched?28:38,24,7,sand,2)+
            dot(0,55,10,wood)+dot(0,55,8,punched?deep:paper)+
            (punched?'':line('M-4 55H4M0 51V59',rust,3)));
        return base+slot+rect(136,26,100,61,card?gold:paper,3)+line('M145 73H227',wood,3)+
            die(165,card||path.includes('left'))+die(206,card||path.includes('right'))+
            (card||path.length===3?doubleFlash(286,45):'');
    }
    function flintreach({prior,road},path) {
        const art=clockArt(path);
        if(path.includes('out'))return finish('Wren slides you a brass key. “Put my tin on the trolley.” The register lists his funeral. You signed it.',art,'key');
        if(!path.length){
            const choices=[['blank','Feed in a blank card']];
            if(prior[1]==='ticket')choices.push(['card','Use Wren’s punched card']);
            else if(road==='help')choices.push(['card','Ask Iona for her spare card']);
            else if(road==='scout')choices.push(['card','Try the card from the culvert']);
            return offer('Wren Moss has been on shift for eight days. The quarry clock needs a card with two holes to let him out.',art,choices);
        }
        if(path[0]==='card'||path.length===3)
            return offer('Both pins drop into place. Someone knocks twice from inside the booth.',art,[['out','Pull the clock-out lever']]);
        const choices=[['left','Press the left punch'],['right','Press the right punch']].filter(([key])=>!path.includes(key));
        return offer(path.length===1?'Two crosses show where the punches land.':'A paper circle flutters to the floor. One cross left.',art,choices);
    }

    const cart=fill('M-25 -22H25L20 0H-20Z',wood)+line('M-25 -22H25M-22 -8H22',gold,3)+
        rect(-12,-34,24,17,red,4)+rect(-15,-35,30,5,paper,2)+dot(-14,4,6,ink)+dot(14,4,6,ink)+
        dot(-14,4,3,sand)+dot(14,4,3,sand);
    function railArt(start,path) {
        const route=path[0];
        const unlocked=route==='key';
        const chosen=path.includes('switch')?route:start;
        const upper=chosen==='up';
        const stopped=path.includes('test');
        const end=path.includes('send')?chosen:path[1]==='up'||path[1]==='down'?path[1]:null;
        let tracks='';
        for(let i=12;i<=240;i+=12){
            if(i<100)tracks+=line('M'+i+' 56v17',wood,5);
            else for(const y of [26,88]){
                if(i>145&&i<198&&!unlocked&&route!==(y===26?'up':'down'))continue;
                const cy=i<=108?65:y;
                if(i===120||i===132)continue;
                tracks+=line('M'+i+' '+(cy-8)+'v16',wood,5);
            }
        }
        const steel=d=>line(d,ink,14)+line(d,'#8eacbb',9)+line(d,deep,5);
        tracks+=steel('M5 64H98Q118 64 122 44T145 26M98 64Q113 64 123 77T145 88M199 26H241M199 88H241');
        for(const [code,y] of [['up',26],['down',88]]){
            if(route===code||unlocked)tracks+=steel('M145 '+y+'h54');
            else tracks+=line('M151 '+y+'h8m10 0h8m10 0h7',rust,3);
        }
        const furnace=group(280,27,rect(-33,-23,63,46,wood,5)+rect(-24,-15,45,34,ink,8)+
            fill('M-17 16Q-19 6 -11 -4L-6 2 0 -12Q6 1 11 0Q20 9 14 16Z',red)+fill('M-11 16L0 0 8 16Z',gold,'none'));
        const pipes=group(281,86,rect(-34,-8,64,22,blue,4)+line('M-26 -1h49M-26 7h49',aqua,3)+
            line('M-18 -14q7 -5 0 -9M0 -14q7 -5 0 -13M17 -14q7 -5 0 -9',paper,3));
        const active=unlocked&&!end?doubleFlash(153,54):
            line((end?end==='up':upper)?'M95 64Q118 64 122 44T145 26':'M95 64Q113 64 123 77T145 88',gold,4);
        const load=end?group(220,end==='up'?25:82,cart,'scale(.7)')+doubleFlash(189,end==='up'?13:72):
            stopped?group(115,upper?50:73,cart,'scale(.8)'):group(unlocked?93:48,56,cart);
        return tracks+furnace+pipes+active+load;
    }
    function mine({prior,seed},path) {
        const start=(seed>>>8)%2?'up':'down';
        const art=railArt(start,path);
        if(!path.length){
            const choices=[['up','Bridge the upper gap'],['down','Bridge the lower gap']];
            if(prior[2]==='key')choices.push(['key','Unlock both rails']);
            return offer('Wren’s tin holds seeds for the café. The upper track runs through the furnace, the lower through steam.',art,choices);
        }
        const route=path[0];
        if(route==='key'&&path.length===1)
            return offer('Wren’s key starts the motor. The tin rolls forward. Choose the siding.',art,[['up','Send through the furnace'],['down','Send through steam']]);
        if(route==='key'||path.includes('send')){
            const hot=(route==='key'?path[1]:route)==='up';
            return finish(hot?'Roasted seeds rattle in the tin. The kitchen bell rings in Kettlestone, twice.':
                'Steam bursts the seeds open. On the lid, in Iona’s writing, “Keep these soft for the café.”',art,hot?'roast':'steam');
        }
        if(route===start||path.includes('switch'))
            return offer('The gold rail leads straight to the bridge. The wheels are straining.',art,[['send','Release the brake']]);
        if(path.includes('test'))
            return offer('The front wheels stop just short of the gap. The lever moves them to the other rail.',art,[['switch','Throw the switch']]);
        return offer('The gold rail still points at the gap. The lever moves it to the other line.',art,
            [['switch','Throw the switch'],['test','Test the wheels']]);
    }

    // Heat changes only on a deliberate input. The first sweet smell makes
    // syrup. Letting it toast instead makes a crumbly lure for the same moth.
    function kitchenArt(heat,served) {
        const color=[teal,'#acbd6d',gold,'#f28a37'][heat];
        const stove=rect(21,83,278,27,wood,4)+line('M24 90H294M49 103H100M219 103H278',sand,2);
        const fire=group(151,103,fill('M-48 0L-39 -18 -27 -7 -12 -30 0 -4 15 -31 26 -6 38 -21 44 0Z',red,ink)+
            fill('M-29 0L-16 -14 -6 -3 9 -17 22 0Z',gold,'none'));
        const pan=fill('M68 58Q76 101 151 94Q224 101 234 58L302 44Q308 32 296 32L225 45Z',blue)+
            oval(151,54,84,29,ink)+oval(151,54,79,25,sand)+oval(151,56,74,20,color);
        let seeds='';
        for(let i=0;i<11-heat*3;i++){
            const x=103+(i*29+heat*8)%98,y=46+(i*11)%21;
            seeds+=group(x,y,oval(0,0,6,4,wood)+line('M-2 0H2',sand,1),'rotate('+(i*37)+')');
        }
        const sizzle=line('M123 30Q114 25 122 19T122 8M150 31Q146 22 151 17T151 5M178 30Q168 22 177 14',paper,2);
        const handle=heat===3?'M0 0V-45':'M0 0L-61 -41';
        const spoon=group(135+heat*16,51,oval(0,0,13,9,wood)+line(handle,ink,10)+
            line(handle,sand,6),'rotate('+(heat===3?0:heat*5-9)+')');
        if(!served)return stove+fire+pan+seeds+spoon+(heat?sizzle:'')+(heat>=2?doubleFlash(219,18):'');
        const jar=group(159,47,rect(-30,-18,60,54,deep,10)+rect(-25,-9,50,40,gold,9)+rect(-23,-26,46,10,sand,2)+
            fill('M-27 -25L-33 -14Q-23 -20 -10 -12Q0 -21 12 -13Q20 -20 33 -14L27 -25Z',red)+line('M-17 -2V17',paper,4));
        const shards=group(160,63,oval(0,7,82,26,paper)+oval(0,7,72,20,sand)+
            fill('M-63 2L-15 -28 -3 13Z',color)+fill('M-8 -18L14 -37 36 4 -4 9Z',gold)+fill('M23 16L44 -21 59 8Z',color)+
            line('M-42 -1l9 -5M32 6l6 -9M9 -17l6 -5',paper,3));
        return stove+(heat===2?jar:shards)+doubleFlash(205,24);
    }
    function cafe({prior,lead,road},path) {
        const heat=Math.min(3,path.reduce((sum,key)=>sum+({stir:1,fire:2,roast:3,steam:2}[key]||0),0));
        const served=path.includes('pour');
        const art=kitchenArt(heat,served);
        if(served)return finish(heat===2?'You fill a jar with pear syrup. A moth taps the glass twice and heads for Canopy Mile.':
            'A sheet of brittle cools on the sill. A night moth steals a crumb and flutters toward Canopy Mile.',art,heat===2?'syrup':'brittle');
        if(!heat){
            const choices=[['stir','Stir over low heat'],['fire','Fan the coals']];
            if(prior[3]==='steam')choices.push(['steam','Mash the soft seeds']);
            if(prior[3]==='roast')choices.push(['roast','Add the roasted seeds']);
            if(!prior[3]&&road==='help')choices.push(['roast','Use the lift keeper’s coals']);
            if(!prior[3]&&road==='scout')choices.push(['steam','Warm it on a seam stone']);
            return offer('Iona’s recipe for night moths. “Pour when it smells like pears. For brittle, wait for caramel.”',art,choices);
        }
        if(heat===1)return offer('Still grassy. '+lead+' watches the little bubbles gather.',art,[['stir','Stir slowly'],['fire','Fan the coals']]);
        if(heat===2)return offer('Pears. The syrup runs in bright ribbons off the spoon.',art,[['pour','Bottle the syrup'],['stir','Keep stirring']]);
        return offer('Caramel. The last bubbles pop. The spoon stands straight up.',art,[['pour','Tip onto a cold plate']]);
    }

    const wing=fill('M1 -6Q-39 -45 -61 -27Q-74 -8 -34 12Q-44 42 -19 40Q-4 36 2 12Z',aqua)+
        fill('M-3 -4Q-39 -33 -59 -22Q-42 -10 -32 5Z',teal)+
        line('M-3 3L-32 10M-4 8L-26 35M-9 12L-17 37',teal)+
        dot(-42,-15,10,deep)+dot(-42,-15,6,gold)+dot(-23,23,5,paper);
    const moth=wing+group(0,0,wing,'scale(-1 1)')+oval(0,6,7,23,ink)+oval(0,7,4,18,wood)+dot(0,-10,8,sand)+
        line('M-4 -15Q-7 -26 -18 -27M4 -15Q7 -26 18 -27',gold)+dot(-4,-10,2,ink)+dot(4,-10,2,ink);
    function canopyArt(top,path,ready,loose,done) {
        const branch=line('M8 100Q75 74 119 83T310 78',ink,15)+line('M8 100Q75 74 119 83T310 78',wood,10)+
            fill('M38 89Q2 94 9 55Q33 57 38 89M284 86Q278 53 310 45Q317 72 284 86Z',teal);
        if(done){
            const seal=oval(0,0,46,46,'#fff6dcb5')+oval(0,0,39,39,'#efd198b5')+
                group(0,0,fill('M-23 -12 Q-8 -11 0 -1 Q10 -15 23 -12 L15 1 4 5 7 14 0 11 -7 14 -4 5 -15 1Z',paper,wood,1.5),'scale(1.48)');
            return branch+group(65,40,moth,'scale(.67) rotate(-12)')+group(180,55,seal)+doubleFlash(242,32);
        }
        const nectar=path.includes('drop')?fill('M71 50Q47 75 71 80Q93 75 71 50Z',gold)+dot(66,69,3,paper):'';
        const crumb=path.includes('crumb')?fill('M46 77L66 59 75 81Z',gold)+dot(81,80,4,sand):'';
        const shelter=path.includes('shelter')?fill('M56 18Q155 -15 256 20Q148 7 56 18Z',teal)+
            line('M42 77Q35 16 115 12',aqua,3):'';
        const animal=group(160,ready?55:48,moth,ready?'scale(.91)':'scale(.85) rotate(-9)');
        const weave=(yellow)=>{
            const d=yellow?'M93 19L228 94':'M222 17L87 94';
            return line(d,ink,10)+line(d,yellow?gold:red,6);
        };
        return branch+nectar+crumb+shelter+animal+weave(top!=='gold')+
            (loose?'':weave(top==='gold'))+(loose?doubleFlash(236,44):path.includes('red')||path.includes('gold')?doubleFlash(151,35):'');
    }
    function canopy({prior,seed,lead},path) {
        const top=(seed>>>3)%2?'gold':'red';
        const ready=path.includes('drop')||path.includes('crumb')||path.includes('quiet');
        const loose=path.includes(top);
        const done=path.includes('free');
        const art=canopyArt(top,path,ready,loose,done);
        if(done)return finish('The moth fans its wings twice. A paper bird slips free, thin enough to see through. It bears Lindenbell’s school seal.',art,'seal');
        if(!path.length){
            const choices=[['shelter','Hold up a broad leaf']];
            if(prior[4]==='syrup')choices.push(['drop','Offer a drop of syrup']);
            if(prior[4]==='brittle')choices.push(['crumb','Break off a crumb']);
            return offer('Two mail cords pin a moth to a branch. It strains against them in the rain. Settle it first.',art,choices);
        }
        if(!ready)return offer('The rain drums on your leaf. '+lead+' lowers its head. Now the moth can see you.',art,[['quiet','Sit beside '+(lead.length>13?'your partner':lead)]]);
        if(loose)return offer('One wing opens. The remaining cord slips down the branch.',art,[['free','Unwind the last loop']]);
        if(path.includes('red')||path.includes('gold'))return offer('The lower cord catches. Lift the '+top+' one first.',art,[[top,'Lift the '+top+' cord']]);
        return offer('The wings fold still. Lift the cord that crosses on top.',art,[['gold','Lift gold from top left'],['red','Lift red from top right']]);
    }

    root.CoastMoments={
        0:{title:'The folded sheet',cue:'The pier lamp blinks twice.',play:pallet},
        1:{title:'The red pouch',cue:'A red strap breaks the surface.',play:breakwater},
        2:{title:'The missing shift',cue:'Wren’s clock still counts overtime.',play:flintreach},
        3:{title:'The night trolley',cue:'A tin rattles on the last cart.',play:mine},
        4:{title:'The cook’s spoon',cue:'A night moth waits by the stove.',play:cafe},
        5:{title:'A paper bird',cue:'A trapped wing beats against the rain.',play:canopy},
    };
})(globalThis);
