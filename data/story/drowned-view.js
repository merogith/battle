// A 15-by-9 pixel stage. Map art and accessible shortcuts use the same pathfinder.
(function(root) {
    'use strict';
    const game=root.DrownedLine;
    const {width,height,tile,locate,walkable,maps}=game;
    const labels={T:'Handcar', A:'Brake pedal', D:'Hidden stairs', F:'Take fuse', B:'Breaker', W:'Witness', V:'Drain crank',
        U:'Raft crank', K:'Release latch',R:'Sleeping berth',1:'Bell I',2:'Bell II',3:'Bell III',P:'Step through',Q:'Step through',S:'Stairs up','?':'Glint'};
    const themes=[
        ['#0c1820','#203642','#315059','#927b5a','#baa57e','#473e39','#7acfa9'],
        ['#120f1b','#352638','#6e4850','#80523a','#c78956','#38232b','#e99647'],
        ['#031925','#0b3847','#2d6273','#8d6651','#c78e5b','#372d32','#54dbc4'],
        ['#061620','#233844','#50646a','#635445','#a58164','#352d2e','#71d2c0'],
        ['#16142f','#393258','#655781','#777390','#b0a7b3','#3d3552','#e1b4ff'],
        ['#0d162a','#25284c','#504875','#525573','#9199be','#292942','#8db8ff'],
        ['#131725','#373749','#655471','#74514b','#ba8765','#3e2d38','#ffd384'],
    ];
    const glyphs={
        T:['..#####..','.#######.','##.....##','#..###..#','#..###..#','#########','..#...#..','.##...##.'],
        A:['..###..','.#...#.','#.....#','#..#..#','.#...#.','..###..','#######'],
        D:['....###','....###','..#####','..#####','#######','#######'],
        F:['....###','...#.#.','..###..','.###...','###....','##.....'],
        B:['...###.','..###..','.###...','#######','...###.','..###..','.###...'],
        W:['.#####.','#######','##.#.##','.#####.','..###..','.#####.','#######','.#...#.'],
        V:['..###..','.#.#.#.','#..#..#','#######','#..#..#','.#.#.#.','..###..'],
        K:['.###...','#...#..','#...#..','.####..','....##.','.....##','....##.'],
        R:['.#...#.','###.###','#######','#.###.#','..###..','..###..','...#...'],
        P:['..###..','.#...#.','#.###.#','#.#.#.#','#.###.#','.#...#.','..###..'],
        S:['...#...','..###..','.#####.','...#...','...#...','#######'],
        '?':['...#...','...#...','..###..','#######','..###..','...#...','...#...'],
    };
    const traveler=['...rrrrr...','..rrrryrr..','.rrrrrrrrr.','.kkkkkkkkk.','..ksksksk..','..ksssssk..','...yyyyy...','..byybybb..','.sbyybybbs.','..bbyybbb..','..kkk.kkk..','..yy...yy..'];
    const ink={r:'#ee654d',k:'#231929',s:'#ffda96',y:'#ffca50',b:'#28486b'};
    function paint(canvas,s,frame,ghost) {
        const c=canvas.getContext('2d');
        c.imageSmoothingEnabled=false;
        const [dark,rock,edge,path,light,seam,glow]=themes[s.map];
        const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
        const draw=(shape,x,y,color)=>{
            shape.forEach((row,j)=>[...row].forEach((ch,i)=>{if(ch!=='.') rect(color||ink[ch],x+i,y+j,1,1);}));
        };
        function halo(x,y,col,r) {
            const g=c.createRadialGradient(x,y,0,x,y,r);
            g.addColorStop(0,col+'66');g.addColorStop(1,col+'00');rect(g,x-r,y-r,2*r,2*r);
        }
        rect(dark,0,0,width*16,height*16);
        const icons=[];
        for(let p=0;p<width*height;p++) {
            const x=(p%width)*16,y=Math.floor(p/width)*16,m=tile(s,p);
            const salt=(p*29+s.map*107)%97;
            const wall=m==='#'||(m==='D'&&!walkable(s,p));
            if(wall) {
                if(tile(s,p+width)!=='#' && p<width*(height-1)){
                    rect(rock,x,y,16,16);rect(edge,x,y+1,16,3);rect(dark,x,y+14,16,2);
                    for(let i=0;i<4;i++) rect(dark,x+((i*5+salt)%15),y+5,1,3+(salt+i)%6);
                    if(salt%4===0) {rect('#162a24',x+3,y+1,9,3);rect(glow,x+4,y+1,4,1);}
                } else {
                    rect(rock,x+2+salt%4,y+salt%7,6,3);rect(rock,x+8,y+7+salt%6,5,2);
                }
                if(s.map===2||s.map===3) {
                    rect(s.map===2?'#06314add':'#07384999',x,y,16,16);
                    rect('#54dbc44d',x+(salt+frame)%10,y+salt%13,5,1);
                    if(s.map===2 && tile(s,p+width)!=='#'){
                        rect('#10202d',x,y+13,16,2);
                        rect('#756054',x+2,y+12,3,4);
                        rect('#dab995',x+2,y+12,3,1);
                    }
                } else if(s.map===1 && y===0) {
                    rect('#975d42',x,4,16,2);
                    if(p%3===1){
                        rect('#181419',x+5,3,6,6);rect('#8d6031',x+4,7,8,2);
                        rect(s.flags.power?'#fffbd1':'#a44a3a',x+6,9,4,3);
                        if(s.flags.power)halo(x+8,11,'#ffd37e',19);
                    }
                } else if((s.map===4||s.map===5) && salt%3===0) {
                    // Lancet windows on the court wall, cold glass behind them.
                    const pane=s.map===4?'#b16ebe':'#6aa8b7';
                    rect(dark,x+3,y+3,10,12);rect(dark,x+5,y+1,6,3);
                    rect(pane,x+5,y+5,6,8);rect(pane,x+6,y+3,4,2);
                    rect('#ded7a1',x+6,y+6,4,3);rect(rock,x+7,y+3,2,11);rect(rock,x+4,y+9,8,1);
                } else if(s.map===6 && (y===0||y===128)) {
                    rect('#121322',x,y,16,16);
                    for(const dx of [0,8])rect('#533c3e',x+dx,y+1,4,14);
                    for(const dy of [3,11]){rect('#636278',x,y+dy,16,2);rect('#b4937e',x,y+dy,16,1);}
                    if(y===0)rect('#efb25c',x+1,15,12,1);
                }
                continue;
            }
            if(m==='~'&&!s.low || m==='='&&s.low) {
                rect('#0b546a',x,y,16,16);
                for(let i=0;i<3;i++) rect('#7ccdc6',x+(frame+3*i)%9,y+3+i*5,5,1);
                continue;
            }
            rect(path,x,y,16,16);
            rect(seam,x,y,16,1);rect(light,x+1,y+1,14,1);
            if(s.map===2 || s.map===3 || s.map===6) {
                for(let a=1;a<4;a++) rect(seam,x,y+a*4,16,1);
                rect(light,x+2,y+5,1,1);rect(light,x+13,y+9,1,1);
            } else if(s.map===4 || s.map===5) {
                rect(seam,x,y,1,16);rect(light,x+1,y+1,1,14);
                rect('#33224c55',x+6,y+7,4,2);rect('#33224c55',x+7,y+6,2,4);
            } else {
                rect(seam,x+salt%9,y+9,5,1);rect(light,x+salt%11,y+8,3,1);
                rect(seam,x+14,y+3,1,2);
            }
            if(tile(s,p-width)==='#') rect('#120d1b55',x,y,16,4);
            if(tile(s,p-1)==='#') rect('#120d1b44',x,y,2,16);
            if(m==='G'&&!walkable(s,p)) {
                for(let i=1;i<16;i+=4) {rect(dark,x+i,y,3,16);rect('#c7aea0',x+i,y,1,16);}
                rect('#ef8a55',x,y+6,16,3);
            }
            if(m in labels && !(m==='?'&&s.flags['found'+s.map])) icons.push([x,y,m]);
        }
        for(const [x,y,m] of icons) {
            const tint=m==='W'?'#ffcf76':m==='T'||m==='S'?'#a6d9fc':m==='?'?'#fff3b7':glow;
            halo(x+8,y+8,tint,frame%4<2?14:16);
            if(m!=='?'){rect(seam,x+2,y+2,13,13);rect(dark,x+2,y+1,12,12);rect(tint,x+4,y+13,8,1);}
            if('123'.includes(m)){
                c.fillStyle=tint;c.font='bold 11px monospace';c.textAlign='center';c.fillText(m,x+8,y+11);
            } else {
                const shape=glyphs[m==='U'?'V':m==='Q'?'P':m];
                draw(shape,x+Math.floor((16-shape[0].length)/2),y+3-(m==='?'?frame%2:0),tint);
            }
        }
        const px=i=>i%width*16, py=i=>Math.floor(i/width)*16;
        if(ghost!=null) {
            const x=px(ghost),y=py(ghost);
            rect(dark,x+5,y+7,7,6);rect(glow,x+6,y+6,5,5);
            rect(glow,x+5,y+4,2,3);rect(glow,x+10,y+4,2,3);
            rect(dark,x+7,y+8,1,1);rect(dark,x+9,y+8,1,1);
        }
        const x=px(s.pos),y=py(s.pos);
        halo(x+8,y+6,'#ffe390',24);
        rect('#161329aa',x+2,y+11,12,4);draw(traveler,x+3,y+1);
        rect('#fff6bd',x+6,y-3,5,1);rect('#fff6bd',x+7,y-2,3,1);
    }
    function objective(s,partner) {
        const f=s.flags;
        if(s.choices[Math.floor(s.map/2)] && s.map%2) return 'This witness is on record. Use the blue handcar to find another station.';
        switch(s.map) {
            case 0:return f.plate?'A stairway has opened behind the stonework.':'The brake slips the moment you step away. Ask '+partner+' to hold the pedal.';
            case 1:return f.power?'A watch has started ticking behind the gate. Find its owner.':f.fuse?'Fit the fuse to the lightning-marked breaker.':'Find the white fuse beyond the first bend. The cage has no power.';
            case 2:return s.low?'Cross the stones to the far crank, then float the raft.':
                game.path(s,locate(s,'D'))?'The raft is afloat. Cross the planks to the hidden stairs.':'Lower the water at the near crank. Walk across the channel before raising it again.';
            case 3:return f.key?'Mara is inside. Someone else is in the berth beside her.':'An animal has pushed a piece of brass through the grate. Try the latch.';
            case 4:return f.bells?'The passage behind the bells is open.':'An inscription reads “Let the last ring first.” The brass plate says '+[...game.order(s)].reverse().join(' · ')+'. Played '+(s.sequence||'—')+'.';
            case 5:return game.path(s,locate(s,'W'))?'The projector is still warm. Nera is waiting beside it.':'The wall is solid. Walk into the spiral to reach the projection booth.';
            case 6:return game.unlocked(s)?'Your ticket is punched. Take six partners to the Battle Frontier in the Crucible.':'The last train is waiting for one passenger. Find Ivo at the far end of the platform.';
        }
    }
    function open(opts) {
        const {city,partner,sprite}=opts;
        let s=opts.initial, mode='map', ghost=null, frame=0, moving=false, closed=false, view=0;
        const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
        const add=(parent,tag,cls,text)=>{
            const el=document.createElement(tag);el.className=cls;
            if(text) el.textContent=text;
            parent.append(el);return el;
        };
        const dialog=add(document.body,'div','rail-world');
        dialog.tabIndex=-1;
        dialog.setAttribute('role','dialog');
        dialog.setAttribute('aria-modal','true');
        dialog.setAttribute('aria-label','The Drowned Line');
        const frameEl=add(dialog,'section','rail-frame');
        const top=add(frameEl,'div','rail-head');
        const location=add(top,'div','');
        const eyebrow=add(location,'small','rail-kicker');
        const title=add(location,'h2','rail-title');
        const stamp=add(top,'span','rail-stamp');
        const content=add(frameEl,'div','rail-content');
        const stage=add(content,'div','rail-stage');
        const canvas=add(stage,'canvas','rail-board');
        canvas.width=width*16;canvas.height=height*16;
        canvas.setAttribute('aria-label','Walkable map. Choose a landmark below or use arrow keys and Enter.');
        const story=add(stage,'div','rail-film');
        const panel=add(content,'div','rail-panel');
        const notice=add(frameEl,'div','rail-error');
        notice.setAttribute('role','alert');
        const makeButton=(parent,attr,key,label,fn,main=false)=>{
            const b=add(parent,'button',main?'rail-primary':'',label);
            b.type='button';b.dataset[attr]=key;
            b.onclick=()=>{if(!moving&&!closed)fn();};
            return b;
        };
        const action=(key,label,fn,main)=>makeButton(panel,'rail',key,label,fn,main);
        const info=text=>{
            const p=add(panel,'p','rail-info',text);
            p.setAttribute('aria-live','polite');return p;
        };
        const close=()=>{
            if(closed)return;
            closed=true;clearInterval(timer);
            dialog.remove();release?.();opts.leave();
        };
        makeButton(top,'rail','exit','Return',close);
        const reset=(next,name,area)=>{
            mode=next;
            dialog.dataset.mode=next;
            eyebrow.textContent=area;
            title.textContent=name;
            stamp.textContent=game.seals(s)+' / 3';
            stamp.title='Witness tickets';
            panel.replaceChildren();
            notice.textContent='';
            story.hidden=next!=='film';
            canvas.hidden=!story.hidden;
            story.replaceChildren();
            frameEl.scrollTop=0;panel.scrollTop=0;
            dialog.focus({preventScroll:true});
        };
        const board=()=>paint(canvas,s,frame,ghost);
        const showMap=(message='')=>{
            const [region,name]=maps[s.map];
            reset('map',name,region+'   /   '+String(s.map+1).padStart(2,'0'));
            board();
            const strip=add(panel,'div','rail-hint');
            if(sprite) {const image=add(strip,'img',''); image.src=sprite;image.alt=partner;}
            const hint=add(strip,'p','',message||objective(s,partner));
            hint.setAttribute('aria-live','polite');
            const actions=add(panel,'div','rail-stops');
            for(const mark of [...new Set(maps[s.map][3].join(''))]) {
                if(!labels[mark] || (mark==='S' && !(s.map%2)) || (mark==='?'&&s.flags['found'+s.map])) continue;
                const to=locate(s,mark);
                if(mark==='D'&&!walkable(s,to)) continue;
                const name=mark==='W'?game.scene(s,Math.floor(s.map/2)).speaker:labels[mark];
                const b=makeButton(actions,'stop',mark,name,()=>move(to,true),mark==='W'||mark==='D');
                b.disabled=!game.path(s,to);
                if(mark==='V'||mark==='U') b.textContent=(s.low?'Raise':'Lower')+' · '+(mark==='V'?'near':'far');
                if(mark==='A') b.textContent=s.flags.plate?'Brake held':'Hold brake';
                if(mark==='R'&&s.recruited)b.textContent='Empty berth';
            }
            const passenger=opts.homecoming(s);
            if(passenger) makeButton(actions,'rail','reunion','Follow '+passenger,()=>reunion(passenger),true);
            const footer=add(panel,'div','rail-nav');
            makeButton(footer,'rail','hint','Clue',()=>showMap(objective(s,partner)));
            makeButton(footer,'rail','notes','Casebook',notes);
            makeButton(footer,'rail','use','Inspect',()=>use(),true);
        };
        function back() { showMap(); }
        function notes() {
            reset('notes','Casebook','The Drowned Line');
            info('Tap a tile to walk, or choose a reachable landmark. Arrow keys move one step. Enter inspects. The handcar connects stations as you reach their towns.');
            for(let i=0;i<4;i++) {
                const scene=game.scene(s,i);
                if(s.choices[i]) makeButton(panel,'rail','record-'+i,scene.title,()=>cinema(i,0,true));
                else info(['Bell Quarry · find the brake','Glasswater · follow the drain','Vespergate · listen to the bells','Platform Zero · collect all three tickets'][i]);
            }
            if(s.recruited) info(s.recruited+' left the flooded berth with you.');
            const found=game.lostProperty(s);
            if(found) info('Lost property · '+found+'/4. '+['Lunch tin','Two-headed coin','Inverted ball','Ledger'].filter((_,i)=>s.flags['found'+2*i]).join(' · '));
            if(found===4) info('A fourth entry on the page. “One passenger. Still travelling.” Bring the passenger from the flooded berth to Platform Zero.');
            action('back','Back to the map',back);
        }
        function reunion(name,beat=0) {
            reset('film','A seat by the window','Lost property   /   Platform Zero');
            const windowSeat=add(story,'canvas','rail-memory');
            windowSeat.width=360;windowSeat.height=144;
            windowSeat.setAttribute('aria-label','A train at dawn, seen through the carriage window');
            const start=performance.now();
            const draw=now=>{
                if(!windowSeat.isConnected)return;
                trainFrame(windowSeat,3,motion && !beat?now-start:4000);
                if(motion && !beat && now-start<4000)requestAnimationFrame(draw);
            };
            draw(start);
            info([
                name+' puts the coin in a slot beneath the window. A ticket slides out. You open the lunch tin. It is full of tickets just like it.',
                'Each one is a single back to the shelter. On every stub you see the same little bite marks. The catch on the ball opens from inside.',
                'The doors open. You step aside. '+name+' goes down to the platform, takes a long look at the water, then climbs back up and settles into the seat beside you.',
            ][beat]);
            if(beat<2) action('next','Continue',()=>reunion(name,beat+1),true);
            action('back','Back to the map',back);
        }
        function transfer() {
            reset('transfer','By handcar','Service timetable');
            info('The car returns to your current town when you leave. You can come back here from any town.');
            for(const map of [0,2,4,6]) {
                if(map===s.map) continue;
                const enabled=game.access(s,map,city);
                const name=map===6?'Platform Zero':maps[map][0];
                const label=enabled?name:map===6?'Sealed · Three tickets':name+' · Reach town first';
                makeButton(panel,'station',map,label,()=>commit(game.act(s,{type:'travel',map},city)),enabled).disabled=!enabled;
            }
            action('back','Back to the map',back);
        }
        function cinema(index,beat=0,replay=false) {
            const account=game.scene(s,index), done=!!s.choices[index];
            const end=beat>=account.lines.length;
            reset('film',account.title,'Reel 0'+(index+1)+'   /   '+account.speaker);
            const plate=add(story,'img','rail-plate');
            plate.alt='';plate.src='sprites/backgrounds/story/'+account.art+'.webp';
            story.dataset.shot=String(beat%3);
            const bar=add(story,'span','rail-caption',done?'Recorded testimony':end?'On the record':'Frame '+(beat+1)+' / '+account.lines.length);
            bar.setAttribute('aria-hidden','true');
            if(!end) {
                info(account.lines[beat]);
                action('next','Continue',()=>cinema(index,beat+1,replay),true);
                if(beat<account.lines.length-1) action('skip',done?'See outcome':'Go to decision',()=>cinema(index,account.lines.length,replay));
            } else if(done) {
                info(account.after);
                if(index===3) info('Midnight Express is now available at the Battle Frontier after the League.');
                action('back',replay?'Back to casebook':'Back to the map',replay?notes:back,true);
            } else {
                info(account.lines.at(-1));
                add(panel,'small','rail-warning','Your decision stays on record for this run.');
                account.actions.forEach((value,i)=>makeButton(panel,'answer',value,account.labels[i],()=>use(value)));
                action('back','Decide later',back);
            }
        }
        function rescue(){
            reset('rescue','The last berth','Glasswater   /   Shelter');
            const name=opts.passenger();
            if(name){
                info('A frightened '+name+' pushes a dented feeding dish through the rail. The shelter can send it to your PC. You can also leave it in Mara’s care.');
                makeButton(panel,'rail','adopt','Give '+name+' a home',()=>{
                    const next={...s,recruited:name};
                    const issue=opts.save(next,name);
                    if(issue){notice.textContent=issue;return;}
                    s=next;showMap(name+' arrived safely in your PC.');
                },true);
            } else info('Mara is taking care of the passengers. None can travel under your current rules.');
            action('back','Leave with Mara',back);
        }
        function commit(result) {
            if(result.state!==s){
                const issue=opts.save(result.state);
                if(issue){notice.textContent=issue;return false;}
                if(result.state.map!==s.map || Math.abs(result.state.pos-s.pos)>width) ghost=null;
                s=result.state;
            }
            if(result.scene!=null) {
                root.AudioSystem?.playStoryMotif?.('gallery');
                cinema(result.scene);
            } else if(result.transfer)transfer();
            else if(result.rescue)rescue();
            else if(result.outcome)cinema(Math.floor(s.map/2),99);
            else {
                if(result.arrived) {
                    root.AudioSystem?.playPlaceCue?.('music/world/'+['workshop-lift-latch','glasswater-shutter','vespergate-wick','league-desk-reader'][Math.floor(s.map/2)]+'.mp3');
                    stage.classList.remove('rail-arrive');
                    void stage.offsetHeight;
                    stage.classList.add('rail-arrive');
                }
                showMap(result.arrived?'':result.message);
            }
            return true;
        }
        function use(choice) {
            commit(game.act(s,{type:'use',choice},city));
        }
        async function move(to,inspect) {
            if(mode!=='map'||moving||closed)return;
            const steps=game.path(s,to);
            if(!steps){showMap('There’s no clear path. '+objective(s,partner));return;}
            if(steps.length) {
                moving=true;
                const before=s;
                const controls=dialog.querySelectorAll('button:enabled');
                dialog.setAttribute('aria-busy','true');
                for(const button of controls) button.disabled=true;
                for(const pos of steps) {
                    ghost=s.pos;
                    s=game.act(s,{type:'step',to:pos},city).state;
                    if(motion){
                        board();
                        await new Promise(resolve=>setTimeout(resolve,Math.min(68,560/steps.length)));
                        if(closed)return;
                    }
                }
                moving=false;
                for(const button of controls) button.disabled=false;
                dialog.removeAttribute('aria-busy');
                const issue=opts.save(s);
                if(issue){s=before;ghost=null;showMap();notice.textContent=issue;return;}
            }
            if(inspect)use();else showMap(labels[tile(s,s.pos)]?'Press Inspect to interact.':'');
        }
        canvas.onclick=e=>{
            const r=canvas.getBoundingClientRect();
            const p=Math.floor((e.clientX-r.left)*width/r.width)+width*Math.floor((e.clientY-r.top)*height/r.height);
            move(p,!!labels[tile(s,p)]);
        };
        dialog.onkeydown=e=>{
            if(mode!=='map'||e.altKey||e.ctrlKey||e.metaKey)return;
            const dir={ArrowUp:-width,ArrowDown:width,ArrowLeft:-1,ArrowRight:1}[e.key];
            if(dir || (e.key==='Enter'&&e.target===dialog)) {
                e.preventDefault();e.stopPropagation();
                if(!moving) dir?move(s.pos+dir,false):use();
            }
        };
        const release=root._registerAppDialog?.(dialog,()=>mode==='map'?close():back());
        const timer=motion?setInterval(()=>{
            if(!dialog.isConnected){clearInterval(timer);return;}
            if(mode==='map'&&!document.hidden){frame++;board();}
        },350):null;
        showMap();
    }
    // Side-on pixel panorama drawn in camera layers. The train slows as it reaches the signal.
    function trainFrame(canvas,round,elapsed) {
        const c=canvas.getContext('2d');
        const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),w,h);};
        const palettes=[['#10182d','#775076','#f0a276','#594261','#302944','#161d32'],
            ['#061827','#18536d','#70bdb5','#2a6776','#12445e','#0f283f'],
            ['#252040','#af6064','#ffe2a6','#a46164','#633c55','#2d223c']];
        const [zenith,mid,horizon,far,hill,shadow]=palettes[round-1];
        const sky=c.createLinearGradient(0,0,0,92);
        sky.addColorStop(0,zenith); sky.addColorStop(.64,mid);sky.addColorStop(1,horizon);
        rect(sky,0,0,360,144);
        const t=Math.min(1,elapsed/3700);
        const drift=1-(1-t)**3;
        const light='#ffdda0';
        for(let i=1;i<=86;i++)rect(i%5?'#fff5b866':light,(i*79)%360,((i*37)%109)%55,i%7?1:2,1);
        for(let y=-13;y<=13;y++){
            const offset=Math.round(Math.sqrt(169-y*y));
            rect('#fff2c6',264-offset,36+round*5+y,offset*2,1);
        }
        for(let i=0;i<18;i++)rect('#ffdab02b',(i*87+21-drift*17)%380-12,31+(i*19)%37,18+i*2,i%3+1);
        for(let layer=0;layer<3;layer++){
            for(let x=0;x<360;x+=2){
                const k=x+drift*[9,24,43][layer];
                const height=73+layer*11+Math.sin(k/28+layer*5)*11+Math.sin(k/12+layer*6)*4+Math.cos(k/3)*1.5;
                rect([far,hill,shadow][layer],x,height,2,70);
            }
        }
        for(let i=0;i<33;i++){
            const x=i*14-drift*74, y=81+Math.floor(Math.sin(i*53)*11);
            rect(shadow,x,y,13,35);
            if(i%4===0)rect(shadow,x+4,y-15,3,17);
            for(let w=0;w<3;w++)if((i+w)%3)rect(i%4?light:horizon,x+2+w*3,y+4,2,2);
        }
        rect('#0c1a28',0,103,360,41);
        for(let i=0;i<41;i++) rect(hill,i*9,115,4,8);
        rect('#b38c6d',0,114,360,2);
        const head=293-390*(1-drift);
        for(let i=0;i<8;i++){
            const x=head-67*(i+1),y=87;
            rect('#090f1c',x,y+5,68,16);rect('#151c2d',x+2,y,63,22);
            rect('#5b6b78',x+2,y,63,2);rect('#2e5354',x+3,y+3,61,14);
            rect('#e8ac65',x+2,y+15,63,1);
            for(let j=0;j<7;j++){
                rect((i+j)%3?'#ffc579':'#ffeba4',x+6+j*8,y+5,6,6);
                if((j+2*i)%4===0)rect('#604451',x+8+j*8,y+8,3,3);
            }
            for(const w of [9,51]){rect('#040c17',x+w,y+20,7,7);rect('#6f6b6b',x+w+2,y+22,3,3);}
        }
        rect('#284855',head,86,21,23);rect('#f5b758',head+4,90,12,8);
        rect('#151622',head+18,94,32,14);rect('#0c121d',head+36,81,8,18);rect('#e3b065',head+35,81,10,2);
        rect('#ffe397',head+49,96,4,5);
        for(const x of [3,20,37]){rect('#080e1a',head+x,106,10,8);rect('#9b6653',head+x+2,108,5,4);}
        for(let i=0;i<14;i++){
            const p=(i/14+elapsed/4400)%1;
            const x=head+39-p*61+3*Math.sin(p*18),y=79-p*44;
            c.globalAlpha=.55*(1-p);rect('#dfbdb9',x-6*p,y,5+Math.floor(p*14),3+Math.floor(p*7));
        }
        c.globalAlpha=1;
        for(const x of [24,329]){
            rect('#0a1120',x,48,4,91);rect('#0a1120',x-3,46,10,18);
            rect(t>.65?'#72ffd9':'#ff845f',x,49,4,4);rect('#5d4c51',x,56,4,4);
        }
        rect('#080f1c',0,127,360,17);
        for(let x=0;x<360;x+=15)rect('#826354',x,128,12,1);
    }
    function depart(shift,round,choices) {
        return new Promise(resolve=>{
            const dialog=document.createElement('div');
            dialog.className='rail-world midnight-departure';
            dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
            dialog.setAttribute('aria-label','Midnight Express');
            dialog.innerHTML='<section class="rail-frame"><canvas width="360" height="144" aria-label="The train approaches a signal under the League"></canvas><div class="rail-panel"><small class="rail-kicker"></small><h2 class="rail-title"></h2><p class="rail-info"></p><button class="rail-primary" data-board-train type="button">Board the train</button><button type="button" data-wait-train>Back to scouting</button></div></section>';
            const quotes=[
                choices[0]==='sign'?'“I put my name under yours. Stay until everyone is off the train.”':'“No names over the radio. Count the windows. The last one is mine.”',
                choices[1]==='open'?'“They gave us the keys back this morning. Help me keep the shelter open.”':'“The ferry crew saved us six seats. I think we can save them six more.”',
                choices[3]==='burn'?'“No list. No conductor after me. Who will tell the next one where to get off?”':'“We have one more letter to deliver. Do you still want it sent?”',
            ];
            dialog.querySelector('small').textContent='Midnight Express    /    0'+round+' of 03';
            dialog.querySelector('h2').textContent=shift.name;
            dialog.querySelector('p').textContent=quotes[round-1];
            document.body.append(dialog);
            let raf,finished=false;
            const done=go=>{
                if(finished)return;
                finished=true;cancelAnimationFrame(raf);dialog.remove();
                release?.({restoreFocus:!go});resolve(go);
            };
            const release=root._registerAppDialog?.(dialog,()=>done(false));
            const board=dialog.querySelector('[data-board-train]');
            board.onclick=()=>done(true);
            dialog.querySelector('[data-wait-train]').onclick=()=>done(false);
            board.focus({preventScroll:true});
            const canvas=dialog.querySelector('canvas'), start=performance.now();
            const render=now=>{
                if(!dialog.isConnected)return;
                trainFrame(canvas,round,now-start);
                if(now-start<4000)raf=requestAnimationFrame(render);
            };
            if(matchMedia('(prefers-reduced-motion: reduce)').matches)trainFrame(canvas,round,4000);
            else render(start);
        });
    }
    root.DrownedView=Object.freeze({open,depart});
})(globalThis);
