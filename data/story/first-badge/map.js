import {goal, landmarks, places} from './journey.js';
import {sprite,esc} from './ui.js';

// The 17 × 9 campaign graph remains authoritative, including its mirrored layouts.
// Stretch the space between streets in portrait so signposts stay finger-sized.
const world=globalThis.Overworld;
const here=s=>world.local(s.walk,s.zone).pos;
const width=544, col=n=>n%17, row=n=>Math.floor(n/17);
const X=n=>col(n)*32+16;
const header=55, height=step=>header+9*step;
const Y=(n,step)=>header+row(n)*step+step/2;
const hours=['23:17','23:41','00:06','00:52','00:52'];
const weather=['Fog over the harbor','High tide','Quarry district','Lower workings','Station quarter'];
const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const reduce=()=>motion?.matches;
const position=(el,n,step)=>{
  el.style.left=100*X(n)/width+'%';
  el.style.top=100*Y(n,step)/height(step)+'%';
};
export function mapView(s) {
  const name=esc(places[s.zone]);
  const points=landmarks(s);
  const local=points.find(p=>p.pos===here(s));
  return `<section class="region chart">
    <div class="chartHead"><h2>${name}</h2><span>${weather[s.zone]}</span><time>${s.zone===4&&s.baker?'01:01':s.zone===2&&s.rewind?'00:41':hours[s.zone]}</time></div>
    <div class="map">
      <canvas width="544" height="343" aria-label="Walking map of ${name}"></canvas>
      ${points.map(({key,label,done,main,mark})=>`<button class="pin${main?' target':done?' visited':mark==='?'?' secret':''}" data-go="visit" data-v="${key}" aria-label="${esc(label)}${main?', current objective':done?', visited':''}"><span>${esc(label)}</span></button>`).join('')}
      ${s.party.length?`<span class="companion">${sprite(s.party[0].name)}</span>`:''}
      <canvas id="walker" width="20" height="24" aria-hidden="true"></canvas>
    </div>
    <div class="chartGoal"><div><strong>${esc(goal(s)[1])}</strong>
      <small><span class="chartKeys">Move with WASD or arrows. Enter to interact.</span><span class="chartTap">Tap a sign or door to visit. Tap a path to walk.</span></small></div>
      ${local?`<button class="currentVisit" data-go="visit" data-v="${local.key}">${esc(local.label)} ▸</button>`:`<span class="distance">${s.steps} steps</span>`}</div>
  </section>`;
}

// Coordinates in the same 544 px space as the terrain drawing. Limit each
// hotspot to the door or character so adjacent stretches of road stay usable.
const hotspots=new WeakMap();
function doors(points,step,mirrored){
  return points.map(({key,pos})=>{
    const [dx,radius,rise]=({
      lab:[0,28,44],daycare:[-28,24,44],lamp:[10,16,65],gym:[-6,29,42],
      cafe:[0,28,45],baker:[0,28,45],clinic:[0,25,42],train:[-15,36,33],
      tunnel:[0,18,33],raid:[0,18,33],town:[0,18,33],lift:[0,19,39],
      stranger:[-8,12,26],rescue:[-10,12,24]
    })[key]||[0,14,24];
    return {key,x:X(pos)+(mirrored?-dx:dx),y:Y(pos,step),radius,rise};
  });
}
export function tileAt(event) {
  const canvas=event.currentTarget,r=canvas.getBoundingClientRect();
  const u=(event.clientX-r.left)*width/r.width,v=(event.clientY-r.top)*canvas.height/r.height;
  const door=hotspots.get(canvas)?.find(d=>Math.abs(u-d.x)<=d.radius&&v<=d.y+5&&v>=d.y-d.rise);
  if(door)return door.key;
  const x=Math.floor(u/32);
  const y=Math.floor((v-header)/Number(canvas.dataset.step));
  return x>=0&&x<17&&y>=0&&y<9?x+17*y:-1;
}

export function keyboard(s,key) {
  const pos=here(s);
  if(key==='enter')return landmarks(s).find(x=>x.pos===pos)?.key;
  const delta={a:-1,arrowleft:-1,d:1,arrowright:1,w:-17,arrowup:-17,s:17,arrowdown:17}[key];
  if(delta&&world.walkable(s.walk,s.zone,pos+delta))return pos+delta;
}

export async function walk(s,to) {
  const pos=typeof to==='number'?to:landmarks(s).find(l=>l.key===to)?.pos;
  const path=world.path(s.walk,s.zone,pos);
  if(!path)return false;
  const walker=document.querySelector('#walker'),buddy=document.querySelector('.companion');
  let previous=here(s);
  if(path.length>1&&!reduce()){
    const step=Number(document.querySelector('.map canvas').dataset.step);
    const pace=Math.min(80,740/path.length);
    const transition='left '+pace+'ms linear,top '+pace+'ms linear';
    walker.style.zIndex=2;
    walker.style.transition=transition;
    if(buddy){
      buddy.style.marginLeft='0';
      buddy.style.transition=transition;
    }
    for(const n of path){
      if(!walker.isConnected)break;
      if(buddy)position(buddy,previous,step);
      if(col(n)!==col(previous))walker.style.transform='translate(-50%,-80%) scaleX('+(n<previous?-1:1)+')';
      walker.style.marginTop=col(n)%2===row(n)%2?'0':'-3px';
      previous=n;
      position(walker,n,step);
      await new Promise(resolve=>setTimeout(resolve,pace));
    }
  }
  return true;
}

const ink='#0b102b', ice='#9fe3e1', gold='#ffc568', flame='#ff764c';
const streetPalette=[
  ['#15283d','#20605c','#39786d','#579682'],
  ['#162445','#455370','#707597','#8e8da3'],
  ['#261e38','#74475c','#9e5e68','#c8847d'],
  ['#181832','#36314f','#545179','#6b7296'],
  ['#182138','#45666a','#5a8382','#8aa79b'],
];
function painter(c) {
  const box=(x,y,w,h,tint)=>{
    c.fillStyle=tint;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  };
  function line(a,b,x,y,color,size=1){
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b))));
    for(let i=0;i<=steps;i++)box(a+(x-a)*i/steps,b+(y-b)*i/steps,size,size,color);
  }
  function oval(cx,cy,rx,ry,tint){
    for(let j=-ry;j<=ry;j++){
      const d=Math.round(rx*Math.sqrt(1-j*j/(ry*ry)));
      box(cx-d,cy+j,d*2+1,1,tint);
    }
  }
  function glow(x,y,r,color='#ffb34580'){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    box(x-r,y-r,2*r,2*r,g);
  }
  function gradient(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    box(0,y,width,h,g);
  }
  return {box,line,oval,glow,gradient};
}

// Small hand-painted primitives. Only street geometry follows the run seed.
function scene(s,points,step){
  const z=s.zone,H=height(step),floor=y=>header+step*y;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=H;
  const c=canvas.getContext('2d');
  const {box,line,oval,glow,gradient}=painter(c);
  const docks=z<2,mine=z===3,works=z===2||mine,town=z===4;
  const flipped=world.point(s.walk,z,'S')%17>8;
  const worldX=x=>flipped?width-x:x;
  const tile=(x,y)=>(flipped?16-x:x)+17*y;
  const path=(x,y)=>x>=0&&x<17&&y>=0&&y<9&&world.walkable(s.walk,z,tile(x,y));
  const shore=z===0?floor(6):header+9;
  const pillars=[],smoke=[],sparks=[],boats=[];
  let seed=53851+z;
  function roll(n){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/2**32*n);
  }
  if(flipped){c.translate(width,0);c.scale(-1,1);}
  function chimney(x,y){
    box(x-5,y-23,10,24,ink);box(x-3,y-22,6,21,'#513a53');box(x-3,y-22,2,20,'#a86469');
    box(x-6,y-23,12,4,ink);box(x-5,y-23,10,1,'#da856e');
    smoke.push([x,y-24]);
  }
  function windowAt(x,y,w=8,h=8,warm=true){
    box(x-2,y-2,w+4,h+5,ink);box(x,y,w,h,warm?'#ff8b48':'#517eaa');
    box(x,y+3,w,h-3,warm?'#ffda78':'#84bdc7');
    box(x+Math.floor(w/2),y,1,h,'#442d46');box(x-2,y+h+1,w+4,2,'#aa685f');
    if(warm)glow(x+w/2,y+h/2,w*2,'#ffb74b4a');
  }
  function cottage(x,y,w,roof,kind=''){
    const strip=kind==='cafe'||kind==='baker', tall=kind==='hotel';
    const base=y-(tall?43:25),levels=tall?2:1;
    const left=x-w/2;
    oval(x,y-1,w/2+6,5,'#030d286c');
    box(left-1,base,w+2,y-base+1,ink);
    box(left+2,base,w-4,y-base-4,town?'#9b6161':'#ac8574');
    for(let i=base+2;i<y-4;i+=5){
      box(left+2,i,w-4,2,town?'#764652':'#95676a');
      box(left+2,i+1,5,1,'#d29678');box(left+w-6,i+1,4,1,'#d29678');
    }
    box(left+1,base,w-2,5,'#442e48');
    box(left+2,y-4,w-4,3,'#49324a');
    box(x-7,y-20,14,20,ink);box(x-5,y-18,10,18,'#6a3d4a');box(x-4,y-17,8,7,gold);
    box(x+2,y-7,1,2,gold);box(x-8,y-2,16,2,'#ecad77');
    for(let i=0;i<levels;i++){
      windowAt(left+7,y-16-i*17,8,8);
      windowAt(left+w-15,y-16-i*17,8,8);
      if(i)windowAt(x-4,y-16-i*17);
    }
    const colors={
      red:['#4c2340','#89324d','#c64d58','#fb8965'],
      blue:['#1b2c51','#34507a','#4875a6','#7bc2d1'],
      pine:['#102b42','#285762','#3f8585','#73c6b4'],
      plum:['#402850','#60466e','#886298','#cf91a3']
    }[roof];
    if(kind!=='lab'&&kind!=='clinic')chimney(x+w/2-13,base-2);
    for(let j=0;j<5;j++){
      const len=w/2+4-j*2,r=base-j*4+1;
      box(x-len-2,r-2,len*2+4,5,ink);
      box(x-len,r-2,len*2,4,colors[1]);box(x-len,r-2,len*2,1,colors[2]);
      for(let k=x-len;k<x+len;k+=6)box(k,r-2,2,3,roll(3)?colors[2]:colors[0]);
      box(x-len,r-2,2,3,colors[3]);
    }
    box(left+2,base-20,w-4,3,ink);box(left+3,base-20,w-6,1,colors[3]);
    if(strip){
      for(let i=0;i<12;i++){
        const px=x-30+i*5,cr=i%2?'#f39c78':'#9f4257';
        box(px,base+1,5,5,cr);box(px,base+5,5,3,i%2?'#efcb91':'#c05162');
        box(px+1,base+8,3,1,cr);
      }
    }
    if(['daycare','lab','clinic','cafe'].includes(kind)){
      const b=base-8;
      oval(x,b,9,9,ink);oval(x,b,7,7,'#e7b87e');oval(x,b,6,6,'#392b4b');
      if(kind==='clinic'){
        box(x-4,b-1,9,3,'#ff8269');box(x-1,b-4,3,9,'#ff8269');
      }else if(kind==='daycare'){
        oval(x-2,b-2,2,2,'#ff8490');oval(x+2,b-2,2,2,'#ff8490');
        for(let i=0;i<4;i++)box(x-3+i,b+i,7-2*i,1,'#ff8490');
      }else if(kind==='cafe'){
        box(x-3,b-1,6,4,gold);box(x+3,b,2,2,gold);box(x-4,b+4,8,1,gold);
        box(x-2,b-4,1,2,ice);
      }else{
        box(x-2,b-4,5,2,ice);box(x-1,b-3,3,5,ice);box(x-3,b+1,7,3,ice);box(x-2,b+1,5,2,'#57afa7');
      }
    }
    glow(x,y-2,15,'#ffb8664e');
  }
  function lantern(x,y,blue=false,h=24){
    const color=blue?'#6cffff':gold;
    oval(x,y,5,2,'#141429a0');box(x-2,y-h+5,4,h-4,ink);box(x-1,y-h+6,1,h-8,'#844358');
    box(x-5,y-h-2,11,11,ink);box(x-3,y-h,7,6,color);box(x-1,y-h,3,5,'#fff6b0');
    box(x-3,y-h-4,7,3,ink);box(x-1,y-h-5,3,2,'#8e5e50');
    glow(x,y-h+3,23,blue?'#62ffff99':'#ffb037ad');
    glow(x,y,22,blue?'#44e8dc38':'#ffa34450');
    sparks.push([x,y-h+3,blue]);
  }
  function fence(x,y,count){
    for(let i=0;i<count;i++){
      const p=x+10*i;
      box(p,y-7,11,5,ink);box(p,y-6,11,2,'#926460');box(p,y-7,11,1,'#d49172');
    }
    for(let i=0;i<=count;i++){
      const p=x+10*i;
      box(p-2,y-10,5,11,ink);box(p-1,y-9,3,8,'#8f5e54');box(p-1,y-9,3,2,'#e4b587');
    }
  }
  function pine(x,y,small=false){
    const scale=small?2:3;
    oval(x,y,4*scale,3,'#06102566');
    box(x-3,y-10,6,10,ink);box(x-1,y-7,2,6,'#793f47');
    for(let j=0;j<3;j++){
      const half=(5-j)*scale,b=y-7-j*scale*3;
      for(let k=0;k<half;k+=2){
        const w=half-k,r=b-k;
        box(x-w,r,2*w,4,'#0c1a31');
        box(x-w,r-1,2*w,2,'#154040');
        box(x-w,r-2,w+roll(4),2,'#1c5d54');
        box(x-w,r-2,3,1,'#3c9279');
      }
    }
  }
  function leaves(x,y,autumn=false){
    const greens=autumn?['#442345','#7d3053','#b64351','#e9705c']:['#0b1c33','#143c44','#1c6356','#3c9273'];
    oval(x,y,15,4,'#09162f99');
    box(x-4,y-14,8,14,ink);box(x-2,y-12,3,11,'#664146');
    for(const [dx,dy] of [[-8,-15],[8,-15],[0,-26]]){
      const a=x+dx,b=y+dy;
      oval(a,b,13,11,greens[0]);oval(a,b-3,12,10,greens[1]);oval(a-2,b-7,10,6,greens[2]);
      for(let j=0;j<9;j++){
        const X=a+roll(16)-10,Y=b-11+roll(10);
        box(X,Y,4,2,roll(3)?greens[2]:greens[1]);box(X,Y-1,3,1,greens[3]);
      }
    }
  }
  function ore(x,y,size=10,bright=false){
    const tones=bright?['#22728a','#44cca8','#bcf5a1']:z===2?['#41304d','#7d5161','#cf7670']:['#222844','#47446a','#7679a1'];
    oval(x,y,size+1,2,'#140f2b77');
    for(let i=0;i<size;i++){
      const n=i<3?i:Math.round((i-3)/2)+3;
      box(x-size+n,y-i,(size-n)*2,1,tones[0]);box(x-size+n,y-i,size-n+roll(2),1,tones[1]);
      if(i>size-4)box(x-size+n,y-i,size-n,1,tones[2]);
    }
    if(bright)glow(x,y-5,21,'#58fede55');
  }
  function girders(x,y,h){
    for(let i=0;i<h;i+=14){
      line(x-7,y-i,x+6,y-i-14,'#5e4463',2);
      line(x+6,y-i,x-7,y-i-14,'#9b6163',2);
      box(x-8,y-i-1,18,3,ink);
    }
    for(const i of [-8,6]){
      box(x+i,y-h,4,h,ink);box(x+i,y-h,1,h,'#975468');
    }
  }
  function factory(x,y,w,active){
    chimney(x-12,y-33);chimney(x+12,y-41);
    const l=x-w/2;
    oval(x,y-1,w/2+5,4,'#0d112d6f');
    box(l-2,y-35,w+4,36,ink);
    box(l+1,y-32,w-2,30,'#67465c');
    for(let i=l+2;i<l+w-2;i+=5)box(i,y-31,2,29,'#53374e');
    box(l-4,y-42,w+8,12,ink);
    box(l-3,y-40,w+6,3,'#905461');
    box(l-3,y-40,w+6,1,'#da8567');
    box(l-1,y-36,w+2,3,'#7b4159');
    for(let i=l+4;i<l+w-4;i+=10)windowAt(i,y-27,6,6,active||!!roll(4));
    for(const i of [l+2,l+w-8]){
      box(i,y-16,6,15,ink);box(i+2,y-16,1,14,'#b76774');
    }
    box(x-13,y-17,26,18,ink);
    box(x-10,y-15,20,15,active?'#cf774f':'#342740');
    for(let i=0;i<5;i++)box(x-10,y-15+i*3,20,1,active?'#efaf68':'#5f516c');
    for(let i=-14;i<14;i+=6)line(x+i,y-17,x+i+2,y-20,gold,2);
    glow(x,y-2,21,active?'#ff8b506b':'#ffa83424');
  }
  function signal(x,y,on){
    const color=on?ice:flame;
    box(x-2,y-28,5,29,ink);box(x-1,y-22,1,20,'#c37969');
    box(x-5,y-30,11,14,ink);box(x-4,y-28,9,10,'#302743');
    oval(x,y-23,3,3,color);box(x-1,y-25,2,2,'#fff8b6');
    glow(x,y-23,16,on?'#54ffcf85':'#ff6262ae');
    sparks.push([x,y-23,on]);
  }
  function track(a,b,c,y){
    for(let x=a;x<b;x+=7)box(x,y-c-1,4,2*c+4,'#201e37');
    for(const dy of [-c,c]){
      box(a,y+dy,b-a,3,ink);
      box(a,y+dy,b-a,1,'#dca480');
    }
  }
  function train(x,y){
    track(x-65,x+70,7,y-3);
    box(x-43,y-22,86,17,ink);
    for(const i of [-36,-17,13,32]){
      oval(x+i,y-4,6,6,ink);oval(x+i,y-4,4,4,'#67506b');oval(x+i,y-4,2,2,'#b87c6b');
    }
    for(const i of [-46,2]){
      box(x+i,y-32,44,23,ink);box(x+i+2,y-31,40,19,'#9b3e50');
      box(x+i+2,y-15,40,2,'#d7865e');box(x+i-1,y-34,46,5,ink);
      box(x+i+2,y-34,40,2,'#c46e68');
      for(let j=0;j<4;j++)windowAt(x+i+4+j*10,y-26,6,6,!!roll(4));
    }
    smoke.push([x+35,y-35]);
  }
  function skyline(){
    const colors=[
      ['#0c1537','#52659b','#f2a376'],
      ['#101937','#334b83','#779fbc'],
      ['#221535','#824261','#ef8a6c'],
      ['#11132c','#25264a','#545a70'],
      ['#151736','#5d4c81','#faab7b']
    ][z];
    gradient(0,header+25,...colors);
    for(let i=0;i<72;i++)box(roll(width),roll(45),1+roll(2),1,'#fffbc692');
    const moon=town?110:367;
    glow(moon,24,52,'#ffd98966');
    oval(moon,24,14,14,'#ffd994');oval(moon,23,13,13,'#fff4c4');
    oval(moon-4,28,5,3,'#ffe9ae');oval(moon+5,18,2,2,'#ffe9ae');
    for(let i=0;i<24;i++){
      const x=roll(width),y=8+roll(34),len=12+roll(40);
      box(x,y,len,2,'#e1b5ce2b');box(x+9,y-2,Math.floor(len/2),2,'#e1b5ce27');
    }
    for(let j=0;j<2;j++){
      const shade=j===0?'#384569':'#1f2c51';
      for(let x=0;x<width;x+=3){
        const y=43+Math.round(7*Math.sin(x/35+j)+8*Math.cos(x/23+j)+roll(3))+j*8;
        box(x,y,3,80-y,shade);
      }
    }
    for(let i=0;i<50;i++){
      const x=roll(width),h=6+roll(20),w=9+roll(15);
      box(x,header+10-h,w,h+10,'#17213b');
      if(works||town)box(x+3,header-h,4,12,ink);
      for(let j=0;j<w-4;j+=4){
        if(!roll(3))box(x+2+j,header+15-h,2,2,'#e59e72');
      }
    }
    if(works||town){
      for(const x of [37,177,451,515]){
        box(x,15+roll(6),9,45,'#17203a');box(x-1,19,11,3,ink);
        box(x+3,17,2,2,'#ff8366');smoke.push([x+4,13]);
      }
    }
    box(0,header+6,width,4,'#222e4e');
  }
  function water(){
    gradient(shore,H-shore,'#376581','#214f72','#18365a','#111f40');
    for(let i=0;i<(z?650:260);i++){
      const x=roll(width),y=shore+roll(H-shore);
      box(x,y,roll(13)+2,roll(3)+1,roll(3)?'#141d4b68':'#5ab1b652');
    }
    for(let y=shore+2;y<H;y+=3){
      const offset=roll(78)-39;
      box(363+offset,y,roll(25)+3,roll(2)+1,'#b4d7ba4c');
    }
    if(!z){
      box(0,shore,width,15,'#2a253c');
      for(let i=0;i<2;i++){
        for(let x=i*7;x<width;x+=14){
          box(x,shore+1+i*6,13,5,'#51435a');
          box(x,shore+1+i*6,13,1,'#81626e');
        }
      }
      box(0,shore,width,2,'#ca8b6b');
      for(let x=0;x<width;x+=29){
        box(x,shore-2,6,20,ink);box(x+1,shore-2,4,3,'#927275');
      }
      for(let i=0;i<90;i++)box(roll(width),shore+14+roll(7),6+roll(8),1,'#75e0df7d');
    }
  }
  function cliff(x,y,w,h){
    box(x,y,w,h,ink);box(x+1,y+1,w-2,h-4,'#262038');
    for(let p=1;p<w-7;){
      const n=Math.min(roll(14)+8,w-p-1);
      const shift=roll(6);
      box(x+p,y+shift,n-1,h-8-shift,mine?'#34335b':'#553851');
      box(x+p+1,y+shift,Math.floor(n/3),h-6-shift,mine?'#484671':'#724359');
      box(x+p,y+shift,n,3,mine?'#696486':'#af6262');
      box(x+p,y+shift+3,n,3,mine?'#534e79':'#81435a');
      for(let j=0;j<5;j++){
        const a=x+p+roll(n-3),b=y+shift+6+roll(h-shift-12);
        box(a,b,3,2,'#140f354c');
        box(a,b+2,2,1,'#ffd9a032');
      }
      p+=n;
    }
  }
  if(!mine)skyline();
  if(z!==1){
    const land=streetPalette[z];
    const y0=mine?0:header+7;
    gradient(y0,H-y0,land[0],land[1],land[0]);
    for(let i=0;i<(works?2200:3400);i++){
      const x=roll(width),y=y0+roll(H-y0);
      box(x,y,roll(5)+1,1+roll(2),land[roll(3)]+'75');
    }
    if(mine){
      cliff(0,-8,width,70);
      for(let i=0;i<90;i++){
        const x=roll(width),y=roll(53);
        ore(x,y,4+roll(7),!roll(8));
      }
      for(let x=3;x<width;x+=51){
        box(x,0,9,71,ink);box(x+1,0,3,71,'#563345');box(x-3,58,15,4,ink);
      }
      box(0,20,width,9,ink);box(0,22,width,4,'#563345');
    }else{
      for(let x=0;x<width;x+=10){
        if(works)ore(x,header+22+roll(7),9+roll(5));
        else pine(x,header+21+roll(10),!!roll(2));
      }
    }
    for(let j=0;j<(z===0?6:9);j++)for(let i=0;i<17;i++){
      // Revealing the concealed path must not rearrange neighboring scenery.
      seed=13357+7919*(j*17+i)+z;
      if(path(i,j))continue;
      const x=i*32,y=floor(j);
      if(town){
        for(let k=0;k<step;k+=7)for(let l=0;l<32;l+=16){
          box(x+l+1,y+k+1,14,5,'#78a1a126');
        }
      }
      for(let k=0;k<(works?4:10);k++){
        const a=x+roll(27),b=y+roll(step-5);
        box(a,b,5,2,land[2]+'8f');box(a+1,b-2,1,2,land[3]+'6c');
        if(!works&&!roll(8))box(a+1,b-2,2,2,roll(2)?'#cc747b':'#f1bd76');
      }
      if(path(i,j-1)||j===0)continue;
      if(works){
        if(!roll(5))cliff(x+1,y+1,30,step-5);
        else ore(x+14,y+step-7,roll(8)+6,mine&&!roll(5));
      }else if(!i||i===16||j===8||roll(5)===0){
        if(roll(2))pine(x+16,y+step-3);
        else leaves(x+16,y+step-3,town||!roll(8));
      }
    }
  }
  seed=73819+z;
  if(docks)water();

  // Carve roads twice, so adjacent joints connect without a tile grid.
  function street(){
    for(const border of [true,false]){
      for(let j=0;j<9;j++)for(let i=0;i<17;i++){
        if(!path(i,j))continue;
        const x=16+i*32,y=floor(j+.5);
        const pier=z===1||(z===0&&j>=6);
        const r=(border?14:12)-(pier?2:0);
        const l=path(i-1,j)?16:r,t=path(i,j-1)?step/2:r;
        const w=l+(path(i+1,j)?16:r),h=t+(path(i,j+1)?step/2:r);
        const a=x-l,b=y-t;
        if(border){
          box(a,b+3,w,h,pier?ink:'#13142e6f');
          box(a,b,w,h,pier?'#241728':'#49364b');
        }else if(pier){
          box(a,b,w,h,'#815558');
          for(let py=b;py<b+h;py+=5){
            box(a,py,w,1,'#372945');
            box(a,py+1,w,1,'#b77963');
            if(roll(2))box(a+roll(w-7),py+2,6,1,'#d08c69');
          }
          if(!path(i,j-1)){
            box(a,b,w,2,'#edb278');
            if(i%2===0)pillars.push([a+3,b-2]);
          }
          if(!path(i,j+1))box(a,b+h-1,w,1,'#cca477');
        }else{
          const colors=mine?['#826160','#a28277','#6e505f']:town?['#bb8375','#cf9a7e','#945d66']:['#b88668','#cc9d76','#8c5c58'];
          box(a,b,w,h,colors[0]);
          if(!path(i,j-1))box(a,b,w,2,colors[1]);
          if(!path(i,j+1))box(a,b+h-2,w,2,colors[2]);
          for(let k=0;k<19;k++)box(a+roll(w-6),b+roll(h-2),roll(5)+2,1,colors[1+roll(2)]);
          if(works&&path(i+1,j)&&path(i-1,j)&&!path(i,j-1)&&!path(i,j+1)){
            track(a,a+w,5,y);
          }
        }
      }
    }
    for(const [x,y] of pillars){
      box(x-3,y-4,6,11,ink);box(x-2,y-3,4,7,'#824f4f');box(x-2,y-4,4,2,'#e5ac76');
    }
  }
  street();
  seed=752301+z;
  function local(x,y,coat='#ab3f52',hat=gold){
    oval(x,y,8,2,'#0e133b75');
    box(x-5,y-10,11,10,ink);box(x-1,y-4,2,4,'#402840');
    box(x-7,y-14,15,9,ink);box(x-5,y-13,11,6,coat);box(x-6,y-9,2,3,'#ea9170');
    box(x+5,y-9,2,3,'#ea9170');box(x-4,y-15,9,4,hat);box(x-6,y-22,13,9,ink);
    box(x-4,y-20,9,6,'#efaa77');box(x-2,y-18,1,2,ink);box(x+2,y-18,1,2,ink);
    box(x-5,y-25,11,5,ink);box(x-4,y-24,9,4,hat);box(x-7,y-21,15,2,hat);
  }
  function crane(x,y,h,reach){
    girders(x,y,h);
    box(x-16,y-h-3,reach+22,8,ink);box(x-14,y-h,reach+16,2,'#a94e57');
    box(x-13,y-h+5,23,11,ink);windowAt(x-8,y-h+6,10,6);
    line(x-14,y-h,x,y-h-15,'#e59868',2);
    line(x,y-h-15,x+reach,y-h,'#bb6f5f',2);
    box(x+reach,y-h+1,2,h-13,ink);
    box(x+reach-5,y-16,13,11,ink);box(x+reach-3,y-14,9,7,'#ad6855');box(x+reach-1,y-14,3,7,gold);
  }
  function opening(x,y,color){
    for(let i=0;i<2;i++){
      const n=20-i*5;
      oval(x,y-18,n,n-3,i?ink:'#5d4d62');
      box(x-n,y-18,2*n,18,i?ink:'#5d4d62');
    }
    for(const n of [-18,14])box(x+n,y-25,5,25,'#b26f58');
    box(x-23,y-28,46,5,'#c68b59');box(x-23,y-24,46,2,'#563547');
    box(x-7,y-17,14,17,color+'48');box(x-1,y-14,2,14,color);
    glow(x,y-3,20,color+'55');lantern(x-20,y,false,17);
  }
  function lightTower(x,y){
    oval(x,y,23,6,ink);oval(x,y-2,20,5,'#6c4a59');
    for(let i=0;i<48;i++){
      const w=14-Math.floor(i/9),red=i>12&&i<25;
      box(x-w-2,y-i,2*w+4,1,ink);box(x-w,y-i,2*w,1,red?'#8f344d':'#886679');
      box(x-w,y-i,w+3,1,red?'#d45656':'#e5bf91');
    }
    box(x-6,y-14,11,14,ink);windowAt(x-4,y-35,5,7);
    box(x-16,y-51,32,5,ink);box(x-12,y-67,24,16,ink);
    box(x-16,y-69,32,5,ink);box(x-8,y-64,16,11,'#ffb44c');
    for(const n of [-7,-2,3])box(x+n,y-64,3,11,'#fff6bb');
    for(let j=0;j<7;j++)box(x-14+2*j,y-69-j,28-4*j,1,j===6?'#fabe75':'#b65259');
    box(x-1,y-81,2,8,ink);glow(x,y-58,34,'#ffd6589e');
    sparks.push([x,y-58,false]);
  }
  function cable(x,y,endX,endY){
    for(let i=0;i<=endX-x;i++){
      const f=i/(endX-x);
      box(x+i,y+f*(endY-y)+12*4*f*(1-f),1,2,ink);
    }
  }
  function cart(x,y){
    track(x-30,x+32,4,y-2);
    for(const n of [-10,10]){
      oval(x+n,y-2,5,5,ink);oval(x+n,y-2,3,3,'#9b6163');box(x+n-1,y-3,3,3,'#493951');
    }
    ore(x-6,y-16,9,true);ore(x+7,y-16,10);
    box(x-16,y-18,32,12,ink);box(x-14,y-17,28,10,'#68394f');
    box(x-18,y-19,36,4,ink);box(x-17,y-18,34,2,'#dc846a');
    for(const n of [-12,9])box(x+n,y-14,3,6,'#a25c5f');
    line(x-4,y-12,x+4,y-12,gold,2);
  }
  function garland(x,y,end){
    cable(x,y,end,y);
    for(let i=x+6;i<end-4;i+=10){
      const f=(i-x)/(end-x),b=y+12*4*f*(1-f);
      box(i,b,2,5,ink);box(i-1,b+3,4,4,gold);
      glow(i,b+4,10,'#ffb35d99');
    }
  }
  const P=j=>floor(j+.5);
  switch(z){
    case 0:
      if(step>32){
        for(let x=10;x<width;x+=31){
          if((x>135&&x<365)||(x>375&&path(12,1))||roll(4)===0)continue;
          pine(x,P(1)-1,!!roll(2));
        }
      }
      fence(3,P(5)-16,7);fence(159,P(5)-16,3);fence(366,P(5)-3,2);
      cottage(45,P(3),48,'pine');
      cottage(264,P(2)-7,56,'plum');cottage(332,P(2)-9,52,'red');
      leaves(12,P(3)+4);pine(85,P(2)-3);pine(222,P(2)-7);leaves(249,P(5),true);
      pine(359,P(5)-1);leaves(453,P(3)+2);
      lantern(81,P(5)-11);lantern(194,P(4));lantern(371,P(3)-10);lantern(318,P(6));
      for(const [x,y] of [[44,P(5)+8],[218,P(3)+1],[508,P(2)]]){
        for(let i=0;i<4;i++){box(x+i*5,y,3,2,'#cee688');box(x+i*5+1,y+2,1,2,'#58ba75');}
      }
      boats.push([112,P(7)+6]);boats.push([185,P(7)+16]);
      break;
    case 1:
      // An abandoned loading platform below the rope crossing.
      for(let x=14;x<86;x+=17){
        const y=P(2)+15;
        oval(x,y+3,7,2,'#8dc6c7');box(x-4,y-12,9,16,ink);
        box(x-2,y-10,5,12,'#8b5254');box(x-3,y-11,7,3,'#d58b69');
        if(x<82)line(x,y-5,x+15,y-4+roll(6),'#6b4556',3);
      }
      for(const x of [180,230,280,330]){
        cable(x,P(4)-16,x+50,P(4)-16);
        box(x-2,P(4)-19,5,13,ink);box(x-1,P(4)-18,3,6,'#ed915b');
      }
      for(const [x,j] of [[30,3],[385,6],[186,8],[476,4],[313,1]]){
        const y=P(j);
        oval(x,y,22,4,'#60a6b0');ore(x+4,y,13);ore(x-10,y+2,7);
        signal(x+5,y-7,false);
      }
      boats.push([220,P(7)+2]);boats.push([414,P(1)+2]);
      lantern(167,P(4)-9);lantern(340,P(4)-9);lantern(300,P(6)-3);
      oval(458,P(6)+8,31,5,'#79bbba');ore(442,P(6)+8,12);ore(472,P(6)+10,8);
      box(436,P(6)+3,44,6,ink);box(438,P(6)+3,40,2,'#ac6663');
      crane(456,P(6)+6,37,44);
      break;
    case 2:
      cable(40,P(1)-13,255,P(1)-19);
      girders(40,P(3)-1,step*2+14);
      girders(255,P(0)+26,14);
      factory(97,P(3)-6,57,true);
      signal(50,P(4)-11,true);
      crane(406,P(1)+2,45,43);
      cart(244,P(3)-3);
      for(const x of [25,221,336,488])cliff(x,P(5)+4,40,step+4);
      for(const x of [367,416,455])ore(x,P(8),12,true);
      train(125,P(8)+3);
      lantern(192,P(4)-10);lantern(373,P(7)-10);
      break;
    case 3:
      for(const [x,j] of [[160,1],[440,3],[343,5],[120,7],[432,8],[265,3]]){
        const y=P(j);
        ore(x,y,15,true);ore(x+18,y+3,8,true);
        ore(x-16,y+2,9);
      }
      for(const x of [23,174,280,435,518])lantern(x,44,true,25);
      for(const x of [110,366,475])lantern(x,P(6)-12);
      cable(22,21,174,21);cable(174,21,280,21);cable(280,21,435,21);cable(435,21,518,21);
      cart(423,P(5));cart(70,P(1)-1);
      signal(259,P(2),!!s.balanced);
      signal(317,P(1),!!s.lift);
      break;
    case 4:
      for(const [x,j,w,roof] of [[47,3,50,'blue'],[131,1,54,'red'],[187,1,52,'pine'],[256,7,52,'plum'],[479,4,54,'red']])cottage(x,P(j)-3,w,roof,'hotel');
      leaves(23,P(5),true);leaves(183,P(3),true);leaves(351,P(6),true);leaves(486,P(7),true);
      fence(24,P(5),6);fence(110,P(5),7);
      lantern(127,P(6)-10);lantern(323,P(4)-11);lantern(418,P(6)-8);
      for(const x of [143,190,236])lantern(x,P(1)-5);
      garland(143,P(1)-30,236);
      break;
  }
  for(const p of points){
    const x=worldX(X(p.pos)),y=Y(p.pos,step);
    switch(p.key){
      case 'lab':
        cottage(x,y-5,66,'blue','lab');
        box(x+18,y-72,2,22,ink);oval(x+19,y-73,3,3,flame);glow(x+19,y-73,13,'#ff6356ad');
        line(x+5,y-64,x+27,y-64,'#afdedd',2);
        break;
      case 'daycare':
        cottage(x-28,y-7,52,'red','daycare');
        break;
      case 'keeper':local(x,y-2,'#4869ac');break;
      case 'lamp':lightTower(x+10,y-4);break;
      case 'letter':
        box(x-6,y-17,12,17,ink);box(x-4,y-15,8,12,'#ba3d4f');box(x-3,y-13,6,1,ink);
        box(x+6,y-15,8,4,flame);break;
      case 'gate':
        box(x-18,y-25,36,6,ink);box(x-17,y-24,34,2,'#df9159');
        for(const n of [-17,12])box(x+n,y-20,5,24,ink);
        signal(x+14,y,!!s.lamp);
        if(!s.lamp)fence(x-15,y,3);
        break;
      case 'rescue':
        for(const d of [-11,9]){cable(x-11,y+d-5,x+65,y+d-5);box(x-13,y+d-5,4,12,ink);box(x+63,y+d-5,4,12,ink);}
        if(!s.route)local(x-11,y-3,'#aa3950','#ef8777');else lantern(x-11,y);
        break;
      case 'stranger':
        boats.push([99,y+5]);local(x-8,y-2,'#7c3d66','#70bdb5');break;
      case 'buoy':
        oval(x,y-4,9,6,ink);oval(x,y-5,8,4,'#d9605f');signal(x,y-7,true);break;
      case 'gauge':
        box(x-8,y-13,16,14,ink);oval(x,y-14,9,9,ink);oval(x,y-14,7,7,'#ecd895');line(x,y-14,x+4,y-18,'#b6364f',2);
        break;
      case 'sluice':
        for(const n of [-20,17])girders(x+n,y+4,28);
        box(x-23,y-29,46,7,ink);
        for(let k=0;k<8;k++)line(x-22+5*k,y-27,x-20+5*k,y-24,'#ed935c',2);
        if(s.route!=='sluice')for(let k=-13;k<=13;k+=5)box(x+k,y-23,3,22,'#69748b');
        signal(x+17,y,p.done);
        break;
      case 'rival':s.rival?train(x-17,y-5):local(x,y,'#3872a0','#ec7657');break;
      case 'clinic':cottage(x,y-4,54,'pine','clinic');break;
      case 'gym':factory(x-6,y-4,68,!!s.trainer);signal(x+19,y,s.trainer);break;
      case 'raid':
        opening(x,y-5,p.done?ice:'#ff4758');
        if(!p.done)glow(x,y-14,37,'#f4205569');break;
      case 'board':
        for(const i of [-15,11])box(x+i,y-22,4,23,ink);
        box(x-19,y-26,38,19,ink);box(x-17,y-24,34,14,'#68394c');box(x-20,y-29,40,3,'#ee9463');
        for(let i=0;i<4;i++)box(x-15+i*8,y-23+i%2*3,6,9,i%2?gold:'#fcd59e');
        break;
      case 'grass':
        for(let i=0;i<90;i++){
          const a=x-17+roll(39),b=y-15+roll(26);
          line(a,b,a+(roll(2)?-2:2),b-7,'#225157',3);box(a,b-6,2,3,roll(2)?'#70bf7d':'#d6c16d');
        }
        break;
      case 'tunnel':case 'town':opening(x,y-4,p.done?ice:gold);break;
      case 'scales':
        box(x-1,y-28,4,28,ink);box(x-18,y-27,36,3,'#ebb466');oval(x,y-3,12,3,ink);
        for(const n of [-14,14]){
          box(x+n,y-26,2,14,ink);box(x+n-5,y-13,12,4,'#e49156');
        }
        break;
      case 'lift':
        for(const n of [-19,19])girders(x+n,y,56);
        box(x-18,y-37,36,34,ink);box(x-14,y-34,28,28,'#563845');
        for(let i=-12;i<=12;i+=6)box(x+i,y-35,2,31,'#af765a');
        signal(x-19,y,p.done);break;
      case 'tin':
        box(x-9,y-12,18,12,ink);box(x-7,y-10,14,8,'#aa5b62');box(x-8,y-9,16,2,gold);break;
      case 'phone':
        box(x-8,y-24,16,25,ink);box(x-6,y-22,12,19,'#9b4866');windowAt(x-4,y-21);break;
      case 'cafe':case 'baker':cottage(x,y-5,62,p.key==='cafe'?'pine':'red',p.key);break;
      case 'visitor':local(x,y-3,'#6c3975','#ffc177');lantern(x+12,y-3);break;
      case 'stairs':
        for(let j=0;j<7;j++){box(x-15,y-j*4,30,4,'#372b47');box(x-15,y-j*4,30,1,'#e19a79');}
        break;
      case 'train':train(x-15,y-4);signal(x+15,y,true);break;
    }
  }
  // One cached terrain layer, one animated layer, independent DOM controls.
  return {canvas,smoke,sparks,boats,shore,flipped,H,beam:z===0&&s.lamp?P(7)-62:0};
}

function ambience(ctx,state,z,frame){
  const {canvas,smoke,sparks,boats,shore,flipped,H,beam}=state;
  const {box,oval,glow,line}=painter(ctx);
  ctx.drawImage(canvas,0,0);
  ctx.save();
  if(flipped){ctx.translate(width,0);ctx.scale(-1,1);}
  if(z<2){
    for(let i=0;i<112;i++){
      const x=(i*67+Math.floor(frame*.4))%width,y=shore+(i*37)%(H-shore);
      if((i+frame)%17<6)box(x,y,4+i%6,1,'#adefef50');
    }
  }
  if(beam){
    const end=beam+Math.round(Math.sin(frame/20)*55);
    const light=ctx.createLinearGradient(439,0,180,0);
    light.addColorStop(0,'#ffe89850');light.addColorStop(1,'#ffe89800');
    ctx.beginPath();ctx.moveTo(435,beam-4);ctx.lineTo(180,end-25);
    ctx.lineTo(180,end+25);ctx.lineTo(435,beam+4);ctx.closePath();
    ctx.fillStyle=light;ctx.fill();
    glow(441,beam,36,'#fff484a0');
  }
  for(const [a,b] of boats){
    const x=a+Math.floor(Math.sin(frame/12+a)*2),y=b+Math.round(Math.sin(frame/6+a));
    oval(x,y+5,25,4,'#0f1f3b88');
    for(let i=0;i<5;i++)box(x-24+i*2,y-3+i*2,48-i*4,2,i===0?'#fed283':i===1?'#e26f55':'#5a3a50');
    box(x-12,y-16,23,13,ink);box(x-10,y-14,19,10,'#7d6976');
    box(x-8,y-12,6,5,gold);box(x,y-12,6,5,gold);
    box(x-5,y-29,2,13,ink);box(x-5,y-29,13,5,'#cf5352');
    for(let i=0;i<4;i++)box(x-14+Math.round(Math.sin(frame/4+i)*4),y+9+4*i,28-5*i,1,'#f3d9a090');
  }
  for(const [x,y,b] of sparks){
    const bright=(x+frame)%23;
    if(bright<3||bright===6)glow(x,y,13,b?'#7bfff998':'#fff79d95');
  }
  for(const [x,y] of smoke){
    for(let i=0;i<5;i++){
      const life=(i*7+frame+x)%35,r=Math.floor(life/6)+1;
      oval(x+Math.sin(life/8+x)*3+life*.35,y-life,r,r,'#cfd6dd43');
    }
  }
  if(z===1||z===4){
    for(let i=0;i<72;i++){
      const x=(i*47+width-(3*frame)%width)%width,y=(i*197+frame*11)%H;
      line(x,y,x-2,y+7,'#bfdcef42');
    }
  }else if(z===3){
    for(let i=0;i<32;i++)box((13+97*i+frame)%width,(i*53+frame)%H,2,2,'#e1da9278');
  }
  ctx.restore();
}

function player(el){
  const c=el.getContext('2d');
  const colors={k:'#100f2a',r:'#f65348',b:'#39548b',w:'#fff4dc',p:'#ffac71',g:'#efad47',y:'#ffda66',a:'#bb523f'};
  const pixels=['......kk......','.....krrk.....','...kkkkkkkk...','..krrrrrrark..','..krwrrrrark..','.krrrrrrraakk.','.kwwwwwwwwwk..','..kkppppppkk..','..kpwkppkwpk..','..kpwkppkwpk..','..kkppppppkk..','...krrrrrrk...','..kygrrgggyk..','.kyykgygykyyk.','.kgpkgygykpgk.','..kkgyyyygkk..','...kbbkkbbk...','...kwk..kwk...','...kkk..kkk...'];
  pixels.forEach((v,y)=>[...v].forEach((ch,x)=>{
    if(colors[ch]){c.fillStyle=colors[ch];c.fillRect(3+x,3+y,1,1);}
  }));
}

function signs(map,points,step,pos){
  const scale=map.clientWidth/width, W=map.clientWidth,H=map.clientHeight;
  const px=X(pos)*scale,py=Y(pos,step)*scale;
  const occupied=[{left:px-10*scale,right:px+10*scale,top:py-26*scale,bottom:py+4*scale}];
  const buttons=[...map.querySelectorAll('.pin')];
  for(const [i,p] of points.entries()){
    const b=buttons[i];
    const x=scale*X(p.pos),y=scale*Y(p.pos,step);
    const w=b.offsetWidth,h=b.offsetHeight;
    const offset=p.key==='daycare'&&W<460?(x<W/2?11:-11):0;
    const left=Math.round(Math.max(4,Math.min(W-w-4,x-w/2+offset)));
    const below=['clinic','daycare','lab','raid','gym','tunnel','baker','lift','train','cafe','town','lamp','sluice','board','gauge','visitor','stairs','keeper'].includes(p.key);
    const high=y-h-Math.max(23,26*scale+7),low=y+Math.max(10,4*scale+7);
    const options=below?[low,high]:[high,low];
    options.push(high-h-7,low+h+7);
    const fits=top=>top>=4&&top+h<=H-4&&occupied.every(q=>
      left+w+5<=q.left||q.right+5<=left||top+h+6<=q.top||q.bottom+6<=top);
    const top=Math.round(options.find(fits)??Math.max(4,Math.min(H-h-4,high)));
    occupied.push({left,top,right:left+w,bottom:top+h});
    b.style.left=left+'px';b.style.top=top+'px';
    b.style.setProperty('--flag',Math.max(9,Math.min(w-9,x-left))+'px');
    b.classList.toggle('below',top>y);
  }
}

// Reuse the terrain while moving a single tile with the keyboard. Layout and
// story changes are the only reasons to rebuild it.
let cache,cacheKey;
export function paint(s) {
  const map=document.querySelector('.chart .map'),canvas=map.querySelector('canvas'),points=landmarks(s);
  const c=canvas.getContext('2d');
  const walker=map.querySelector('#walker'),buddy=map.querySelector('.companion');
  let step,state,last=0;
  player(walker);
  function layout(){
    const w=map.clientWidth;
    if(!w)return;
    step=w<460?60:w<655?44:32;
    canvas.height=height(step);canvas.dataset.step=step;
    const key=[s.zone,step,world.point(s.walk,s.zone,'S'),s.lamp,s.trainer,s.balanced,s.lift,s.route,s.rival,
      ...points.map(p=>p.key+Number(p.done))].join(':');
    if(key!==cacheKey){cache=scene(s,points,step);cacheKey=key;}
    state=cache;
    position(walker,here(s),step);
    if(buddy){
      position(buddy,s.trail??here(s),step);
      if(s.trail===undefined)buddy.style.marginLeft=col(here(s))<8?'5%':'-5%';
    }
    hotspots.set(canvas,doors(points,step,state.flipped));
    signs(map,points,step,here(s));
    ambience(c,state,s.zone,reduce()?0:Math.floor(performance.now()/100));
  }
  layout();
  const observer=new ResizeObserver(()=>{if(map.isConnected)layout();});
  observer.observe(map);
  function update(ms){
    if(!map.isConnected){observer.disconnect();return;}
    if(ms-last>95&&!reduce()&&state){
      last=ms;ambience(c,state,s.zone,Math.floor(ms/100));
    }
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}
