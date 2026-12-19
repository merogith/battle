// Original terrain and walking sprites at 16 pixels per tile. The same paths
// drive painting, taps, keyboard steps and the named landmark controls.
(function(root) {
    'use strict';
    const game=root.Overworld;
    const {width:w,height:h}=game;
    // Ground, foliage/shadow, trees, water, street, roof, accent.
    const palettes=[
        '73b870 215957 37966a 338bb0 f5d99b cc6049 ffc972',
        '5ea095 205574 3a947b 276f9c e5b680 cf7453 f9db95',
        'a68160 5d4445 775346 356780 f2c983 ae5345 f9c94e',
        '685053 32283b 443247 235062 b48355 943c41 ff974f',
        '98b673 375550 5e8952 3a8795 e9c682 b6564a fbe6a2',
        '6da858 144739 287b43 318778 cddd7a 987953 ffda6e',
        '8ac870 275e4c 47974c 2e98a3 f4dd9f 437baf ffbd58',
        '709e70 204b4d 3e7d57 2e787f d7c384 b9544a daed96',
        '9cbb72 3d5952 539055 3b8795 e7c992 c8564c f5d26c',
        '65a590 215e70 4b9575 277faf e7b27c 6486bd ffdd8e',
        '85bd96 185470 418e75 2088ac e6c78a 3286b3 ffdc7d',
        '837565 453844 725144 346578 c1a57d af603a f2aa51',
        'a18f77 483d50 697277 467682 e1bb87 38758a f3c466',
        'd9eeee 476986 4d888e 488fb7 edd4a0 597198 ffe790',
        'cfe5df 3c637a 4b8a83 3983aa f9e4b7 ac4a52 ffc677',
        '847ca0 373864 4b5887 354779 ccc4bd 5b5c9b f0c1ef',
        '726d95 282d5d 464478 32436e c9b9ba 774e8d ffbc80',
        '978777 483944 6e5558 386484 e5bd8a 925442 edae5a',
        '89b7a9 2c5161 377c6d 4084a3 f7e1b4 55759b f9d676',
    ].map(row=>row.split(' ').map(hex=>'#'+hex));
    const figure=['...KKKK....','..KrrrrKK..','.KrrrrrrK..','.KrwrrrrrK.','KrrrrrrrrrK','..KssKsKsK.','..KsssssK..','.KbbbbbyK..','.KsbyyybsK.','..KbbbbKK..','..KbbKbbK..','..KKK.KKK..'];
    const ink={K:'#192737',r:'#ed4c44',w:'#fff4db',s:'#ffcf92',b:'#385783',y:'#ffb834'};
    function paint(canvas,s,id,pos,frame,ghost,stop) {
        if(!root.CanvasRenderingContext2D)return;
        const c=canvas.getContext('2d');
        if(!c)return;
        c.imageSmoothingEnabled=false;
        const [grass,shade,leaf,sea,path,roof,lamp]=palettes[id];
        const local=game.local(s,id),theme=game.places[id].theme;
        const snow=theme==='snow'||theme==='summit', dock=[0,1,7,9,10].includes(id);
        const rock=[2,3,11,12,17].includes(id), twilight=id===15||id===16;
        const line=(color,x,y,a,b)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
        const pixel=(color,x,y)=>line(color,x,y,1,1);
        const xy=i=>[i%w*16,Math.floor(i/w)*16];
        const floor=p=>game.walkable(s,id,p);
        const tile=p=>game.tile(s,id,p);
        const markers=[];
        const water=p=>{
            const x=p%w,y=Math.floor(p/w);
            return !floor(p)&&(id===1||id===9||id===10||id===7||(id===0&&y>=5)||(id===15&&x<6)||((id===6||id===18)&&x>=12));
        };
        function pine(x,y) {
            line(shade,x-1,y+1,14,13);line('#1d2e405e',x+2,y+13,13,3);
            line('#6c4938',x+5,y+11,4,4);
            for(let i=0;i<3;i++){
                const yy=y-3+i*4,k=3-i;
                line(shade,x+k-1,yy+1,16-k*2,5);
                line(leaf,x+k,yy,14-k*2,5);
                line(snow?'#f2ffff':'#ffffff53',x+k+1,yy,11-k*2,2);
                line('#13293155',x+10-k,yy+3,4,2);
            }
        }
        function tree(x,y) {
            line('#17303855',x+2,y+5,14,11);line(shade,x+4,y+11,8,5);
            line('#7d4d39',x+6,y+11,4,4);
            line(shade,x,y+2,15,10);line(shade,x+2,y-2,11,16);
            line(leaf,x+1,y+1,13,10);line(leaf,x+3,y-3,9,15);
            line('#aee9777a',x+3,y,6,3);line('#bce9806a',x+1,y+3,4,3);
            line('#13293150',x+9,y+6,5,4);line('#13293150',x+5,y+10,6,2);
            pixel('#effea3',x+6,y+1);
        }
        function house(x,y,index) {
            const red=index%2?roof:leaf;
            line('#14233455',x+4,y+7,27,24);
            line(shade,x+1,y+9,28,21);line('#eed8ac',x+2,y+10,26,17);
            line('#917357',x+2,y+24,26,3);
            line(shade,x+11,y+17,8,12);line('#6d4031',x+12,y+18,6,10);
            pixel(lamp,x+16,y+23);
            for(const a of [4,21]){
                line(shade,x+a,y+17,5,6);line(lamp,x+a+1,y+18,3,4);
                line('#feeed4',x+a+2,y+18,1,4);
            }
            line(shade,x+24,y+1,4,9);
            line('#c4b8aa',x+23,y,6,2);
            for(let k=0;k<6;k++){
                const yy=y+2+k*2;
                line(shade,x+5-k,yy,20+2*k,4);
                line(red,x+6-k,yy,18+2*k,3);
                line(snow?'#fff':'#ffffff47',x+7-k,yy,16+2*k,1);
                for(let q=0;q<3;q++)pixel('#41273499',x+9+q*5+(k%2),yy+1);
            }
            if(id===8||id===4){
                for(let k=0;k<9;k++)line(k%2?'#f4e0c3':roof,x+2+k*3,y+13,3,4);
            }
            if(id===16||id===6||id===14){
                for(let k=0;k<6;k++)line(shade,x+14-k,y+k*2,2+k*2,2);
                line(lamp,x+13,y+6,4,5);line(shade,x+14,y+7,2,2);
            }
        }
        function boat(x,y,ferry) {
            line('#0f405574',x+2,y+24,28,5);
            line('#4d3836',x,y+18,31,4);line('#52352e',x+3,y+22,25,4);
            line('#f59b55',x+2,y+19,27,3);line('#fae3c9',x+5,y+22,21,2);
            if(ferry){
                line(shade,x+6,y+9,19,10);line('#ecc592',x+7,y+10,17,7);
                for(let k=0;k<3;k++)line('#15425b',x+8+5*k,y+11,4,4);
                line('#a45046',x+4,y+7,23,3);line('#504657',x+17,y+2,4,5);
                line('#ee9773',x+17,y+3,4,2);
            } else {
                line('#583a30',x+15,y+1,2,18);
                for(let k=0;k<7;k++){
                    line('#fff0c8',x+14-k,y+3+2*k,k+1,2);
                    line('#f9c372',x+18,y+4+2*k,k+1,2);
                }
                line('#ed6e59',x+10,y+1,6,3);
            }
            for(let k=0;k<4;k++)line('#c0f1eb',x+k*8,y+26+k%2,5,1);
        }
        function arch() {
            // The velvet carpet continues underneath the raised League portico.
            const x=6*16;
            line(shade,x,1,80,14);line('#efca83',x+2,3,76,10);
            for(let k=0;k<7;k++)line(k%2?'#4b659b':'#627db6',x+5+10*k,4,10,7);
            for(const a of [2,19,49,66]){
                line('#2e405b',x+a,13,12,50);line('#d4c6a9',x+a+1,14,9,47);
                line('#fff3cf',x+a+2,14,4,46);
                for(const y of [15,52,57])line('#c49652',x+a,y,12,4);
                line('#ffe69b',x+a,14,12,2);
            }
            line('#772d40',x+33,0,14,14);line(lamp,x+35,5,10,4);line(lamp,x+38,2,4,10);
        }
        line(grass,0,0,w*16,h*16);
        const occupied=new Set();
        for(let p=0;p<w*h;p++){
            const [x,y]=xy(p),m=tile(p),salt=((p+31)*(p+id*13+1)+s.seed%197)%109;
            if(floor(p)){
                const plank=dock&&(y>=64||id!==0);
                line(shade,x,y,16,16);
                line(path,x+(!floor(p-1)?2:0),y+(!floor(p-w)?2:0),16-(!floor(p-1)?2:0)-(!floor(p+1)?2:0),16-(!floor(p-w)?2:0)-(!floor(p+w)?2:0));
                if(plank){
                    for(let k=0;k<4;k++)line('#70492e75',x,y+3+4*k,16,1);
                    for(const k of [3,12])pixel(shade,x+k,y+6);
                } else {
                    line('#672e242e',x+salt%9+1,y+6,3,1);line('#ffffff73',x+5,y+salt%10+2,3,1);
                    if(!floor(p-w))line('#322e4044',x,y+2,16,2);
                    if(id===18)line('#c1544d',x,y+6,16,4);
                }
                if('EAB?'.includes(m))markers.push({x,y,m});
                if(p===stop)markers.push({x,y,m:'!'});
            } else if(water(p)){
                line(sea,x,y,16,16);
                line('#13435e55',x,y,16,3+(salt%6));
                line('#bdecd88f',x+(salt+frame)%10,y+salt%9+4,5,1);
                if(floor(p-w))line('#f8ebbb',x,y,16,2);
                if(floor(p+1))line('#abf7ec',x+14,y,2,16);
                if(id===7&&salt%2)for(let k=0;k<4;k++)line(leaf,x+2+k*3,y+2+(salt+k)%4,2,9);
                if((id===7||id===9)&&salt%6===1){
                    line('#215d53',x+2,y+7,12,6);line('#80bf63',x+2,y+6,11,5);line('#59a566',x+4,y+5,7,7);
                    line('#ffd6e3',x+4,y+5,6,3);line('#f8e077',x+6,y+6,2,1);
                }
                if(id===1&&salt%8===0){
                    line('#d0ede8',x+1,y+10,14,3);line('#183853',x+2,y+7,12,5);
                    line('#516378',x+4,y+4,8,6);line('#adb0aa',x+4,y+4,6,2);
                }
                if((id===1||id===10)&&salt%13===3){
                    line('#67cecb',x+2,y+10,12,2);line('#9a4341',x+5,y+4,6,7);
                    line('#ffeab8',x+5,y+6,6,2);line('#ffbb7d',x+7,y+2,2,3);
                }
            } else {
                if(rock){
                    line(shade,x,y,16,16);
                    line(leaf,x+1,y+2,14,10);line(grass,x,y,16,5);
                    line('#331d3555',x+4,y+7,3,7);line('#331d3544',x+12,y+6,2,6);
                    line('#f4ba8244',x+3,y+1,9,2);
                    if(salt%7===1)line(lamp,x+5,y+7,3,2);
                } else {
                    line('#20304a22',x+salt%12,y+7,3,2);
                    for(let k=0;k<4;k++)pixel('#faffc697',x+(salt+k*5)%16,y+(k*11)%16);
                    if(salt%5===1){line(shade,x+8,y+7,1,5);line(salt%2?lamp:'#ff98a0',x+7,y+6,3,2);}
                }
            }
        }
        let houses=0;
        const squareAt=p=>[p,p+1,p+w,p+w+1];
        if([0,1,9,10].includes(id)){
            let boats=0;
            for(let p=0;p<w*(h-1);p++){
                if(p%w===w-1||occupied.has(p)||!squareAt(p).every(q=>water(q)&&!occupied.has(q)))continue;
                if(id===10&&(floor(p+2*w)||floor(p+2*w+1))){
                    squareAt(p).forEach(q=>occupied.add(q));
                    const [x,y]=xy(p);line('#533f38',x,y+26,32,6);house(x,y,p);
                }else if(boats<(id===10?2:1)&&(p*7+id)%11<2){
                    squareAt(p).forEach(q=>occupied.add(q));boat(...xy(p),id===10);boats++;
                }
            }
        }
        if(id===18){
            for(let i=0;i<4;i++)for(let j=6;j<=10;j++)occupied.add(i*w+j);
            arch();
        }
        for(let p=0;p<w*h;p++){
            if(floor(p)||water(p)||occupied.has(p))continue;
            const [x,y]=xy(p),salt=(p*31+id*7)%71;
            const square=squareAt(p);
            if(!(id%2)&&houses<5&&x>0&&x<240&&y<112&&
                (floor(p+2*w)||floor(p+2*w+1))&&square.every(q=>!floor(q)&&!water(q)&&!occupied.has(q))){
                square.forEach(q=>occupied.add(q));house(x,y,houses++);continue;
            }
            if((id===11||id===12||id===3||id===2)&&y===0){
                for(const k of [2,10])line('#2a232a',x+k,y,4,16);
                for(const k of [4,12]){line('#282235',x,y+k,16,3);line('#ccb48d',x,y+k,16,1);}
            } else if((id===11||id===12)&&salt%4===0){
                line('#513e38',x+1,y+3,14,13);line('#c88a5b',x+2,y+3,12,11);
                for(let k=0;k<10;k++){pixel('#ffdfa0',x+3+k,y+4+k);pixel('#764335',x+12-k,y+4+k);}
                line('#e0b173',x+2,y+2,12,2);
            } else if((id===2||id===3||id===17)&&salt%3===1){
                line('#453039',x+3,y+5,10,10);line('#8a6860',x+4,y+3,8,9);
                line('#cb977c',x+4,y+3,6,3);line('#684a43',x+8,y+7,5,6);
            } else if(twilight&&salt%3===0){
                line(shade,x+2,y+1,12,15);
                for(let k=0;k<4;k++)line(k%2?'#ce8ac6':'#99b6f2',x+4+2*k,y+4,2,8);
                line('#ffdd96',x+5,y+7,6,2);line('#ffdd96',x+7,y+3,2,10);
            } else if(!rock&&(salt%4===0||x===0||x===256||y===0||id===5&&salt%2)){
                if(snow||id===17||twilight)pine(x+1,y);else tree(x,y);
            }
        }
        if(id===3||twilight)line('#2017382a',0,0,w*16,h*16);
        for(const {x,y,m} of markers){
            const color=m==='E'?'#ffcd51':m==='?'?'#fff4c4':m==='!'?'#ffab92':'#60f5e1';
            const glow=c.createRadialGradient(x+8,y+7,0,x+8,y+7,14);
            glow.addColorStop(0,color+'c0');glow.addColorStop(1,color+'00');
            line(glow,x-6,y-7,28,28);
            if(m==='E'){
                line('#3f3437',x+3,y-2,3,17);line('#ffefc0',x+4,y,1,14);
                line('#783d32',x+5,y-2,11,10);line(color,x+5,y-1,10,7);
                line('#fff0b5',x+6,y,8,2);line('#774028',x+3,y+13,7,2);
            } else if(m==='?'){
                if(local.found){line(shade,x+3,y+5,10,8);line(lamp,x+4,y+9,8,3);}
                else {line(color,x+7,y+1,2,14);line(color,x+2,y+7,12,2);line('#fff',x+6,y+6,4,4);}
            } else {
                line('#654335',x+6,y+6,4,9);line('#123646',x,y-1,16,13);
                line(color,x+1,y,14,11);line(m==='!'?'#973e33':'#134555',x+2,y+1,12,9);
                c.font='bold 9px monospace';c.textAlign='center';c.fillStyle='#edfffa';
                c.fillText(m,x+8,y+9);
            }
        }
        if(ghost!=null){
            const [x,y]=xy(ghost);
            line('#222537',x+4,y+7,8,6);line(lamp,x+5,y+6,6,6);
            line(lamp,x+4,y+4,2,4);line(lamp,x+10,y+4,2,4);
            pixel(shade,x+6,y+8);pixel(shade,x+9,y+8);
        }
        const [x,y]=xy(pos);
        line('#19233877',x+1,y+12,14,3);
        figure.forEach((row,j)=>[...row].forEach((ch,i)=>{if(ink[ch])pixel(ink[ch],x+3+i,y+j+1);}));
        line('#fff',x+5,y-4,6,1);line('#fff',x+6,y-3,4,1);line('#fff',x+7,y-2,2,1);
    }
    const titles=['The scarf on the line','Mail at low tide','A double shift','The missing lunch pail',
        'Tea for two','A fallen nest','Pupil seven','Whistles in the reeds','The patrol badge',
        'Cargo in the sluice','The last ferry','Return postage','A call from Bay Nine',
        'A light in the snow','The second mitten','A drowned bell','The witness',
        'The winners’ gallery','One return ticket'];
    function mount(host,opts) {
        const {home,partner}=opts;
        let s=opts.initial,id=home,busy=false,ghost=null,frame=0;
        const motion=!root.__reduceGameMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
        const stop=opts.stop?game.waypoint(s,home):-1;
        const wrapper=document.createElement('section');
        wrapper.className='overworld';
        wrapper.setAttribute('aria-label','Local exploration');
        host.replaceChildren(wrapper);
        const create=(parent,tag,css,text)=>{
            const el=document.createElement(tag);el.className=css;
            if(text)el.textContent=text;
            parent.append(el);return el;
        };
        const top=create(wrapper,'div','walk-strip');
        const name=create(top,'strong','walk-name');
        const travel=create(top,'select','walk-travel');
        travel.setAttribute('aria-label','Revisit a place on foot');
        for(let i=home;i>=0;i--){
            const option=create(travel,'option','',i===home?'Revisit a place':game.places[i].name+(s.places[i]?.found?' ✓':''));
            option.value=String(i);
        }
        if(!home)travel.hidden=true;
        const stage=create(wrapper,'div','walk-board');
        const canvas=create(stage,'canvas','walk-canvas');
        canvas.width=w*16;canvas.height=h*16;
        canvas.tabIndex=0;
        const help=create(wrapper,'div','walk-help');
        help.setAttribute('aria-live','polite');
        const visitStop=create(wrapper,'button','walk-stop',opts.stop?.label);
        visitStop.type='button';
        visitStop.onclick=()=>{if(!busy&&id===home&&local().pos===stop)opts.stop?.enter();};
        const search=create(wrapper,'details','walk-search');
        const summary=create(search,'summary','walk-title');
        const message=create(search,'p','walk-hint');
        message.setAttribute('aria-live','polite');
        const actions=create(search,'div','walk-actions');
        const button=(key,label,fn)=>{
            const b=create(actions,'button','',label);
            b.type='button';b.dataset.walk=key;b.onclick=()=>{if(!busy)fn();};
            return b;
        };
        const local=()=>game.local(s,id);
        const draw=(pos=local().pos)=>paint(canvas,s,id,pos,frame++,ghost,id===home?stop:-1);
        const visit=next=>{
            if(busy||!game.permitted(home,next))return;
            id=next;travel.value=String(next);ghost=null;search.open=id!==home;render();
        };
        travel.onchange=()=>visit(Number(travel.value));
        wrapper.addEventListener('mailchange',()=>render());
        wrapper.addEventListener('mailtrail',()=>{
            if(busy||!opts.mail?.info(home)?.done)return;
            visit(home);
            search.open=true;
            apply(game.assist(s,home,true));
            (actions.querySelector('[data-walk="?"]')||summary).focus();
        });
        function render(note='') {
            const place=game.places[id],p=local();
            draw();
            const wasFocused=actions.contains(document.activeElement);
            const key=wasFocused?document.activeElement.dataset.walk:null;
            actions.replaceChildren();
            name.textContent=id===home?'Explore on foot':'Revisiting';
            canvas.setAttribute('aria-label',place.name+'. Arrow keys to walk, Enter to inspect. Use the controls below for landmarks.');
            visitStop.hidden=id!==home||p.pos!==stop;
            help.textContent=id===home?(opts.stop?'Tap a path to walk. Try the red sign for a local stop or the flag for your main goal.':'Tap a path to walk. The flag returns to your goal.'):
                'The flag leads to '+game.places[id+1].name+'. Your journey stays at '+game.places[home].name+'.';
            summary.textContent=(p.found?'Letter found':p.open?'Hidden path':'Look around')+' · '+titles[id];
            travel.options[0].textContent=id===home?'Revisit a place':'Back to '+game.places[home].name;
            if(id!==home)travel.options[home-id].textContent=place.name+(p.found?' ✓':'');
            message.textContent=note||game.describe(s,id);
            const mail=opts.mail?.info(id);
            if(mail?.done&&!p.open&&place.kind!=='fork')
                button('trail','Follow '+partner+' to the hidden path',()=>apply(game.assist(s,id,true)));
            if(!p.open) {
                for(const mark of ['A','B']){
                    const label=place[mark.toLowerCase()];
                    button(mark,mark+' · '+label,()=>walk(game.point(s,id,mark)));
                }
                if(!mail?.done&&place.kind!=='fork'&&s.places[place.from]?.found)button('link','Shortcut · '+place.link,()=>apply(game.assist(s,id)));
            } else if(!p.found) button('?','Follow the sparkle',()=>walk(game.point(s,id,'?')));
            else {
                const count=game.count(s);
                const same=p.partner&&p.partner===opts.partnerId;
                create(actions,'span','walk-log',count+' / 19 letters'+(same?' · Found with '+partner:'')+
                    (count===19?' · Iona has the whole route now.':count<18?' · Every third letter earns a Great Ball.':'')+
                    ' '+game.returnClue(s,id,home));
            }
            if(mail) button('mail',mail.label,()=>opts.mail.open(id,()=>{
                render();
                actions.querySelector('[data-walk="mail"]')?.focus({preventScroll:true});
            }));
            if(id!==home) button('home','Back to '+game.places[home].name,()=>visit(home));
            if(note&&!p.found)button('clue','Read clue',()=>render());
            if(wasFocused) (Array.from(actions.children).find(b=>b.dataset.walk===key)||canvas).focus({preventScroll:true});
        }
        function apply(result) {
            if(!result.changed)return;
            const error=opts.commit(result.state,result.reward);
            if(error){ghost=null;search.open=true;render(error);return;}
            s=result.state;
            if(result.found){
                const prize=result.reward?' You found a Great Ball in the envelope.':'';
                render(game.describe(s,id)+prize);
            } else if(result.message)render(result.message+' '+game.describe(s,id));
            else render();
        }
        async function walk(goal,inspect=true) {
            if(busy)return;
            const steps=game.path(s,id,goal);
            if(!steps){help.textContent='Blocked. Follow the light path or tap a sign.';return;}
            busy=true;
            wrapper.setAttribute('aria-busy','true');
            const enabled=wrapper.querySelectorAll('button:enabled,select:enabled');
            const focused=document.activeElement;
            for(const b of enabled)b.disabled=true;
            let prev=local().pos;
            for(const pos of steps){
                ghost=opts.partnerId?prev:null;prev=pos;
                if(motion){
                    draw(pos);
                    await new Promise(resolve=>setTimeout(resolve,Math.min(60,400/steps.length)));
                    if(!wrapper.isConnected)return;
                }
            }
            busy=false;
            wrapper.removeAttribute('aria-busy');
            for(const b of enabled)b.disabled=false;
            if(document.activeElement===document.body&&actions.contains(focused))focused.focus({preventScroll:true});
            const m=game.tile(s,id,goal);
            // A tap on an unexplained sign reveals the situation before any choice is made.
            const reveal=inspect&&!search.open&&'AB?'.includes(m);
            if(reveal)search.open=true;
            if(!inspect||m==='E'||reveal){
                const p={...local(),pos:goal};
                apply({state:{...s,places:{...s.places,[id]:p}},changed:true});
                if(inspect&&m==='E'&&local().pos===goal){
                    if(id===home)opts.exit();
                    else visit(id+1);
                } else if(!inspect&&'EAB?'.includes(m))help.textContent='Press Enter to inspect.';
            } else apply(game.act(s,id,goal,opts.partnerId));
            if(inspect&&'AB?'.includes(m)&&goal===local().pos)search.scrollIntoView({block:'nearest'});
            if(!visitStop.hidden)visitStop.scrollIntoView({block:'nearest'});
        }
        canvas.onclick=e=>{
            const b=canvas.getBoundingClientRect();
            const x=Math.floor((e.clientX-b.left)*w/b.width),y=Math.floor((e.clientY-b.top)*h/b.height);
            if(x>=0&&x<w&&y>=0&&y<h)walk(y*w+x);
        };
        canvas.onpointermove=e=>{
            if(e.pointerType==='touch')return;
            const b=canvas.getBoundingClientRect();
            const pos=Math.floor((e.clientX-b.left)*w/b.width)+w*Math.floor((e.clientY-b.top)*h/b.height);
            const m=game.tile(s,id,pos),place=game.places[id];
            canvas.title=id===home&&pos===stop?opts.stop.label:
                m==='E'?(id===home?'Return to the main goal':game.places[id+1].name):
                (m==='A'||m==='B')?place[m.toLowerCase()]:
                m==='?'&&local().open?'Read the letter':'';
            canvas.style.cursor=game.walkable(s,id,pos)?'pointer':'default';
        };
        canvas.onkeydown=e=>{
            if(e.altKey||e.ctrlKey||e.metaKey)return;
            const step={ArrowUp:-w,ArrowLeft:-1,ArrowRight:1,ArrowDown:w,Enter:0,' ':0}[e.key];
            if(step==null)return;
            e.preventDefault();e.stopPropagation();
            walk(local().pos+step,!step);
        };
        render();
        return wrapper;
    }
    root.OverworldView=Object.freeze({mount});
})(globalThis);
