// The Drowned Line. A step never advances the campaign cursor or its RNG.
(function (root) {
    'use strict';
    const width=15, height=9;
    const maps=[
        ['Flintreach','Bell Quarry','flintreach-quarry',[
            '###############',
            '#A..#....#...D#',
            '##..#.##.#.####',
            '#...#..#...#..#',
            '#.####.#.###.?#',
            '#...#..#...#..#',
            '###.#.####.##.#',
            '#S....T.......#',
            '###############']],
        ['Below Bell Quarry','The black shift','mineshaft-pass',[
            '###############',
            '#F..#...#....W#',
            '#.#.#.#.#.#.###',
            '#.#...#.#.#...#',
            '#.#####.G.###.#',
            '#...#...#.#..T#',
            '###.#.#.#######',
            '#S....#B......#',
            '###############']],
        ['Glasswater','Intake No. 6','recovery-lake',[
            '###############',
            '#...#..U.#...D#',
            '#.#.#.##.#.##.#',
            '#.#V~..#.=..#.#',
            '#.###.##.#.##.#',
            '#...#..#.#....#',
            '#.#.##.#.#.##.#',
            '#S.T#...?##...#',
            '###############']],
        ['Beneath the lake','The bonded store','recovery-yard',[
            '###############',
            '#S..#....#..WR#',
            '###.#.##.#.##.#',
            '#...#..#.#.#..#',
            '#.#.##.#.G.##.#',
            '#.#....#.##...#',
            '#.######.#.##.#',
            '#..K.....#T...#',
            '###############']],
        ['Vespergate','The answering court','cathedral-approach',[
            '###############',
            '#1..#..D..#..2#',
            '#.#.#.###.#.#.#',
            '#.#...#?#...#.#',
            '#.###.#.#.###.#',
            '#...#.....#...#',
            '###.###.###.###',
            '#T....S.3.....#',
            '###############']],
        ['Behind the glass','The negative room','recovery-highlands',[
            '###############',
            '#S..#..P#..W..#',
            '#.#.#.###.###.#',
            '#.#.#...#...#.#',
            '#.#.#.#.#.#.#.#',
            '#.#...#.#.#.#.#',
            '#.###.#.#.#.#.#',
            '#.....#.#Q#..T#',
            '###############']],
        ['Under the League','Platform Zero','victory-road',[
            '###############',
            '#?..#....#...W#',
            '#.#.#.##.#.#..#',
            '#.#...#....##.#',
            '#.######.#.##.#',
            '#...#....#....#',
            '###.#.###.###.#',
            '#T.S....#.....#',
            '###############']],
    ];
    const choices=[['sign','hide'],['open','divert'],['keep','cut'],['return','burn']];
    const stairs=['plate','crossed','bells'];
    const flags=['plate','fuse','power','crossed','key','bells','found0','found2','found4','found6'];
    const order=s=>['123','213','312','132','321','231'][s.seed%6];
    const seals=s=>s.choices.slice(0,3).filter(Boolean).length;
    const unlocked=s=>!!s && seals(s)===3 && choices[3].includes(s.choices[3]);
    const lostProperty=s=>[0,2,4,6].filter(i=>s.flags['found'+i]).length;
    function homecoming(s,team) {
        if(s.map!==6 || !s.passengerId || !s.recruited || lostProperty(s)!==4) return null;
        return team.find(mon=>mon && !mon.isEgg && mon.id===s.passengerId) || null;
    }
    const access=(s,map,city)=>Number.isInteger(map) && map>=0 && map<=6 && city>=[1,1,5,5,8,8,8][map]
        && (map!==6 || seals(s)===3) && (!(map%2) || s.flags[stairs[(map-1)/2]]);
    function tile(s,pos) {
        const x=pos%width, y=Math.floor(pos/width);
        const row=maps[s.map][3][y];
        return row?.[(s.seed >>> s.map)&1 ? width-1-x : x] || '#';
    }
    function locate(s,mark) {
        for(let i=0;i<width*height;i++) if(tile(s,i)===mark) return i;
        return -1;
    }
    function walkable(s,pos) {
        const mark=tile(s,pos);
        if(mark==='#') return false;
        if(mark==='G') return s.map===1 ? !!s.flags.power : !!s.flags.key;
        if(mark==='D') return s.map===2 || !!s.flags[stairs[s.map/2]];
        if(mark==='~') return s.low;
        if(mark==='=') return !s.low;
        return true;
    }
    function restore(raw,seed,city) {
        const r=raw?.version===1 && raw.seed===(seed>>>0) ? raw : {};
        const s={version:1,seed:seed>>>0,map:0,pos:0,low:r.low===true,flags:{},sequence:'',
            choices:choices.map((pair,i)=>pair.includes(r.choices?.[i]) && city>=[1,5,8,8][i] ? r.choices[i] : null),
            recruited: typeof r.recruited==='string' ? r.recruited.slice(0,80) : '',
            passengerId: typeof r.passengerId==='string' ? r.passengerId.slice(0,80) : '',
            prior:[null,null,null,null]};
        for(let i=1;i<4;i++) if(s.choices[i] && r.prior?.[i]===s.choices[i-1]) s.prior[i]=s.choices[i-1];
        for(const key of flags) if(r.flags?.[key]===true) s.flags[key]=true;
        if(seals(s)<3) s.choices[3]=null;
        if(typeof r.sequence==='string' && order(s).startsWith(r.sequence)) s.sequence=r.sequence;
        if(access(s,r.map,city)) s.map=r.map;
        const valid=s.map===r.map && Number.isInteger(r.pos) && walkable(s,r.pos);
        s.pos=valid ? r.pos : locate(s,'S');
        if(!valid) s.low=false;
        return s;
    }
    function path(s,goal) {
        if(!Number.isInteger(goal) || !walkable(s,goal)) return null;
        const q=[s.pos], from=new Map([[s.pos,null]]);
        for(let i=0;i<q.length;i++) {
            const pos=q[i];
            if(pos===goal) {
                const route=[];
                for(let p=goal;p!==s.pos;p=from.get(p)) route.unshift(p);
                return route;
            }
            for(const step of [1,-1,width,-width]) {
                const p=pos+step;
                if(!from.has(p) && walkable(s,p)) { from.set(p,pos); q.push(p); }
            }
        }
        return null;
    }
    function act(old,cmd,city) {
        const s={...old,flags:{...old.flags},choices:[...old.choices],prior:[...old.prior]};
        const mark=tile(s,s.pos);
        const say=(message,extra={})=>({state:s,message,...extra});
        const stay=message=>({state:old,message});
        const arrive=(map,at='S')=>{
            s.map=map; s.pos=locate(s,at);
            return say(maps[map][1],{arrived:true});
        };
        if(cmd.type==='step') {
            if(!Number.isInteger(cmd.to) || ![1,width].includes(Math.abs(cmd.to-s.pos)) || !walkable(s,cmd.to)) return stay('The way is blocked.');
            s.pos=cmd.to;
            return say('');
        }
        if(cmd.type==='travel') {
            if(mark!=='T' || cmd.map%2 || !access(s,cmd.map,city)) return stay('The line ends here for now.');
            s.low=false;
            return arrive(cmd.map,'T');
        }
        if(cmd.type!=='use') return stay('');
        switch(mark) {
            case 'S': if(s.map%2) return arrive(s.map-1,'D'); return stay('Use Return to leave the line. Your position will be saved.');
            case 'T': return say('The handcar can reach any open station.',{transfer:true});
            case '?': s.flags['found'+s.map]=true; return say({
                0:'Inside a lunch tin, a postcard from the coast. On the back, two little lamps in your handwriting.',
                2:'A coin rolls uphill to the drain. The head on each side is yours, twelve years apart.',
                4:'Under a pew sits a ball with the catch turned inward. The brass is worn smooth on the inside.',
                6:'The lost property ledger lists three things. A tin. A coin. A ball. You signed them out tomorrow.',
            }[s.map]);
            case 'A': s.flags.plate=true; return say('Your partner holds the brake until the safety pawl catches. A wall slides aside. The lift is open.');
            case 'D': s.flags[stairs[s.map/2]]=true; return arrive(s.map+1);
            case 'F': s.flags.fuse=true; return say('A dry ceramic fuse. Its paper label says NIGHT SHIFT ONLY. Carry it to the breaker.');
            case 'B': if(!s.flags.fuse) return stay('The breaker is empty. Follow the copper wire to the spare fuse.');
                s.flags.power=true; return say('The gate lifts. The clock above it starts counting backwards.');
            case 'V': case 'U': s.low=!s.low; return say(s.low?'The chain drains the middle channel. Cross the exposed stones to the far crank.':'Water lifts the raft into place. Follow the planks to the intake.');
            case 'K': s.flags.key=true; return say('Your partner noses a bent latch through the grate. Someone on the far side whispers a number. The lock opens.');
            case 'P': case 'Q': s.pos=locate(s,mark==='P'?'Q':'P'); return say('Your reflection stays where it was. It takes a few seconds to catch up.');
            case '1': case '2': case '3': {
                if(s.flags.bells) return stay('The door behind the bells is open.');
                const played=s.sequence+mark;
                if(!order(s).startsWith(played)) { s.sequence=''; return say('A flat note. The echoes die away. Begin again.'); }
                s.sequence=played;
                if(played===order(s)) { s.flags.bells=true; return say('The last note comes from behind the wall. A door opens.'); }
                return say('A clear note. '+played.length+' of three bells answered.');
            }
            case 'R': return s.recruited ? stay('An empty berth. '+s.recruited+' has a home now.') : say('A passenger is waiting in the berth.',{rescue:true});
            case 'W': {
                const i=Math.floor(s.map/2);
                if(!cmd.choice || s.choices[i] || !choices[i].includes(cmd.choice)) return say('',{scene:i});
                if(i>0) s.prior[i]=s.choices[i-1];
                s.choices[i]=cmd.choice;
                return say(scene(s,i).after,{outcome:true});
            }
            default:return stay('Listen for the next sound.');
        }
    }
    function scene(s,i) {
        const record=s.choices.slice();
        if(i>0 && record[i]) record[i-1]=s.prior[i];
        const [quarry,lake,archive,last]=record;
        const accounts=[
            {
                title:'Time and a half',speaker:'Wren Moss',art:'mineshaft-pass',
                lines:['The men in the cage are alive. Their families have already collected death benefits.',
                    '“The company filed the certificates before they sent a rescue crew. My sister spent hers on rent. They want it back by Friday.”',
                    'Wren sets a pencil on the ledger. “Put our names down and they have to pay us. Put our numbers down and I can get my sister out first.”'],
                labels:['Sign the ledger','Use payroll numbers'],
                after:quarry==='sign'?'Wren signs first. By morning, the families are facing collection notices. The mine finally admits a crew was down there.'
                    :'You take a rubbing and leave the names blank. The families get a head start. The company calls the missing shift a clerical error.',
            },
            {
                title:'A dry place to sleep',speaker:'Mara Venn',art:'recovery-lake',
                lines:[quarry==='sign'?'A debt collector is outside the shelter. He has a copy of the page you signed.':quarry==='hide'?'Mara reads the payroll numbers to a woman behind a curtain. “That one’s my husband.”':'Mara has made camp beds out of shipping pallets. Some are still warm.',
                    '“The crates went out full. They came back with the same animals in them. Every crossing earned another rescue grant.”',
                    '“Those grants pay for this shelter. If we call the wardens now, everyone sleeps outside. If we move them first, the foreman gets an hour with the books.”'],
                labels:['Open the doors to inspectors','Move the families first'],
                after:lake==='open'?'The shelter closes. Mara gives you her coat to put under a sleeping child. By dawn the wardens have both sets of books.'
                    :'The families reach the ferry. From the deck you watch the office windows turn orange. A ledger washes ashore, its ink gone.',
            },
            {
                title:'Next of kin',speaker:'Nera Vale',art:'cathedral-approach',
                lines:[lake==='open'?'One account pays the shelter once for every time you leave Pallet. The dates go back eighty years.':lake==='divert'?'Nera reads a water stain like a signature. “Same desk. Same fire. I remember the smell from the last time.”':'The projector is playing the end of a journey you have yet to make.',
                    'On film you are older. Your partner waits by an empty chair. A hand reaches into frame to straighten the collar of your coat.',
                    '“My wife took this. She stayed behind the camera so I could pretend she hadn’t died. I can make the testimony public. Will you let me take her voice off it first?”'],
                labels:['Keep the original','Give Nera the soundtrack'],
                after:archive==='keep'?'The recording survives intact. Nera shuts the door before the sound of her wife’s laugh comes round again.'
                    :'Nera carries the reel home in a biscuit tin. The silent film still shows the chair, and the date stamped into its back.',
            },
            {
                title:'The last train home',speaker:'Ivo',art:'victory-road',
                lines:[archive==='cut'?'The film runs in silence. Your partner sits down where the missing voice should be.':'The platform speakers play a laugh you heard behind the glass. Ivo lowers the volume.',
                    '“The train only runs when you start again. We keep living on this side. You get a clean slate. We get a new invoice for the people you left behind.”',
                    quarry==='sign' && lake==='open'?'The names and accounts agree. One payment remains outstanding. The passenger named on it is you.'
                        :'Three punched tickets fit the gap in the manifest. The same passenger has boarded in every universe. You.',
                    '“I can send the record ahead. The next you will know what it costs. Or I can take everyone’s name out of the system, including yours.”'],
                labels:['Send the record forward','Burn the passenger list'],
                after:last==='return'?'The conductor punches your ticket twice. At the far end of the line, a letter slips under a door in Pallet.'
                    :'There is no roll call tonight. The crew take the long way home, walking two abreast along the sleepers.',
            },
        ];
        return {...accounts[i],actions:choices[i]};
    }
    function echo(s,ending) {
        if(!unlocked(s)) return '';
        if(s.choices[3]==='return') return ending==='remember'
            ? 'A letter has made it to Pallet. The last line says, “You owe them a journey home.”'
            : 'Someone has paid the postage on an empty envelope. Two holes are punched through the stamp.';
        return ending==='remember' ? 'You remember a list of names. The page in your pocket is ash.'
            : 'There is soot on your thumb. From the pier you can hear a train running under the sea.';
    }
    root.DrownedLine=Object.freeze({width,height,maps,order,seals,unlocked,lostProperty,homecoming,access,tile,locate,walkable,restore,path,act,scene,echo});
})(globalThis);
