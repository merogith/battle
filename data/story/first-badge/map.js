import {goal, landmarks, places} from './journey.js';

import {sprite} from './ui.js';

const world=globalThis.Overworld;
const here=s=>world.local(s.walk,s.zone).pos;
const coords=n=>[n%17,Math.floor(n/17)];
const style=n=>'left:'+((n%17+.5)/17*100)+'%;top:'+((Math.floor(n/17)+.5)/9*100)+'%';
export function mapView(s) {
  const points=landmarks(s);
  const links=points.map(({key,pos,label,done,main})=>
    `<button data-go="visit" data-v="${key}" class="${main?'gold':''}">${pos===here(s)?'▸ ':''}${label}${done?' ✓':''}</button>`).join('');
  return `<section class="pane region">
    <div class="spread"><h2>${places[s.zone]}</h2><span class="micro">${['23:17','23:41','00:06'][s.zone]} • ${s.steps} steps</span></div>
    <p class="objective"><b>◆</b> ${goal(s)[1]}</p>
    <div class="map">
      <canvas width="544" height="288" aria-label="Walking map of ${places[s.zone]}"></canvas>
      ${points.map(({key,pos,label,main,done})=>`<button class="pin ${main?'target':''}" style="${style(pos)}" data-go="visit" data-v="${key}">${main?'! ':done?'✓ ':''}${label}</button>`).join('')}
      ${s.party.length?`<span class="companion" style="${style(s.trail??here(s))}">${sprite(s.party[0].name)}</span>`:''}
      <canvas id="walker" width="32" height="32" style="${style(here(s))}" aria-hidden="true"></canvas>
    </div>
    <div class="actions paths">${links}</div>
    <small>Tap a place to visit. Walk with arrows or WASD and press Enter to interact.</small>
  </section>`;
}
export function tileAt(event) {
  const r=event.currentTarget.getBoundingClientRect();
  return Math.floor((event.clientX-r.left)*17/r.width)+17*Math.floor((event.clientY-r.top)*9/r.height);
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
  if(path.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(const n of path){
      if(buddy)buddy.style.cssText=style(previous);
      previous=n;
      walker.style.cssText=style(n);
      await new Promise(resolve=>setTimeout(resolve,Math.min(42,500/path.length)));
    }
  }
  return true;
}

// Keep collision and seeded mirroring in the campaign's Overworld module.
export function paint(s) {
  const zone=s.zone, c=document.querySelector('.map canvas').getContext('2d');
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const ink='#0b1c2b', deep='#12334c', tide='#245773', sand='#c49964', top='#f0cb8b';
  let seed=s.seed^40051;
  const roll=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/2**32*n);};
  const land=n=>!zone?n<17*6:zone===2;
  const path=n=>world.walkable(s.walk,zone,n);
  const tree=(x,y)=>{
    box(x-3,y-9,6,9,ink);
    for(let i=0;i<3;i++){
      const w=12-i*3,Y=y-6-i*7;
      box(x-w,Y-3,w*2,5,'#0c2930');
      box(x-w+1,Y-6,w*2-2,5,'#174439');
      box(x-w+3,Y-9,w*2-6,5,'#23604d');
      box(x-w+4,Y-9,w-2,2,'#488768');
    }
  };
  const house=(x,y,roof)=>{
    box(x-26,y-27,52,30,ink);box(x-24,y-25,48,25,'#b59068');
    box(x-24,y-21,48,5,'#805656');
    for(let j=0;j<3;j++){
      box(x-20+j*15,y-16,10,12,deep);
      box(x-18+j*15,y-14,6,8,'#ffcb71');
      box(x-16+j*15,y-14,1,8,'#b67b50');
    }
    box(x-4,y-15,9,16,ink);box(x-1,y-9,2,2,top);
    box(x+13,y-44,7,18,ink);
    for(let j=0;j<5;j++){
      const w=28-j*2;
      box(x-w-2,y-24-j*4,w*2+4,6,ink);
      box(x-w,y-24-j*4,w*2,4,roof);
      box(x-w,y-24-j*4,w*2,1,'#e9ad83');
    }
  };
  for(let n=0;n<153;n++){
    const [i,j]=coords(n),x=i*32,y=j*32;
    if(land(n)){
      box(x,y,32,32,zone?'#594455':'#29604e');
      for(let k=0;k<19;k++)box(x+roll(30),y+roll(31),3,2,zone?['#6d5160','#473846'][roll(2)]:['#38705a','#235542'][roll(2)]);
      if(zone===2&&!path(n)&&roll(4)===1){
        box(x+4,y+11,24,16,'#342b3e');box(x+5,y+8,19,14,'#745869');box(x+7,y+8,14,3,'#997264');
      }
    }else{
      box(x,y,32,32,deep);
      for(let k=0;k<9;k++)box(x+roll(27),y+roll(31),roll(8)+2,roll(2)+1,roll(6)?'#18425d':tide);
      if(!zone&&j===6){box(x,y,32,5,'#826153');box(x,y+5,32,2,'#61a49c');}
    }
  }
  for(let n=0;n<153;n++){
    const [i,j]=coords(n),x=i*32,y=j*32;
    if(!path(n)){
      if(land(n)&&!path(n-17)&&(!i||!j||i===16||j===8||roll(zone?12:4)===0))tree(x+16,y+31);
      continue;
    }
    const pier=!land(n);
    const l=path(n-1)?0:4,r=path(n+1)?32:28,t=path(n-17)?0:4,b=path(n+17)?32:28;
    const edge=l?2:0,cap=t?2:0;
    box(x+l-edge,y+t-cap,r-l+edge+(r<32?2:0),b-t+cap+(b<32?2:0),pier?ink:'#73534d');
    box(x+l,y+t,r-l,b-t,pier?'#98654a':sand);
    for(let k=t+1;k<b;k+=4){
      if(pier)box(x+l,y+k,r-l,1,'#5d4344');
      box(x+l+roll(r-l-5),y+k,4,1,pier?'#c28960':top);
    }
    if(pier&&l===0&&i%2===0&&t>0){
      box(x,y,4,9,ink);box(x,y,4,3,top);
    }
  }
  const lamp=(x,y)=>{
    box(x-2,y-18,4,20,ink);box(x-5,y-23,10,13,ink);
    box(x-3,y-21,6,8,'#ffe189');
    const light=c.createRadialGradient(x,y-17,0,x,y-17,28);
    light.addColorStop(0,'#ffbf6088');light.addColorStop(1,'#ffae4800');
    box(x-30,y-47,60,60,light);
  };
  const mirror=world.point(s.walk,zone,'S')%17>8;
  const X=x=>mirror?544-x:x;
  const skiff=(x,y)=>{
    for(let i=0;i<5;i++)box(x-24+i*2,y+2*i,48-i*4,2,i===0?top:'#ad4c3a');
    box(x-12,y-11,19,11,ink);box(x-10,y-9,15,7,'#406484');
    box(x-6,y-25,2,14,ink);box(x-6,y-24,11,5,'#c24a34');
    for(let j=0;j<7;j++)box(x-16+roll(20),y+11+roll(9),roll(16),1,'#6197a3');
  };
  if(zone===0){
    house(X(70),84,'#32607b');house(X(245),67,'#835477');
    skiff(X(148),239);lamp(X(118),154);lamp(X(336),104);
  }else if(zone===1){
    skiff(X(140),58);skiff(X(224),242);
    for(const [x,y] of [[45,110],[455,190],[284,45],[70,250],[340,192]]){
      box(X(x)-8,y-6,16,6,'#264e63');box(X(x)-5,y-12,10,7,'#708497');
      box(X(x)-2,y-18,4,10,'#b6554f');box(X(x)-12,y,21,2,'#74b6b9');
    }
    lamp(X(158),140);lamp(X(318),140);
  }else{
    house(X(85),92,'#764c6a');
    for(const x of [X(102),X(340)]){
      box(x-20,110,40,4,ink);box(x-2,99,4,14,top);
      for(let j=0;j<6;j++)box(x-18+j*7,105,4,6,'#d58b4f');
    }
    lamp(X(58),143);lamp(X(404),143);
  }
  for(const {pos,key} of landmarks(s)){
    const [i,j]=coords(pos),x=i*32+16,y=j*32+16;
    if(['lab','clinic','gym'].includes(key))house(x,y-6,key==='gym'?'#6c63a1':'#a44948');
    else if(key==='grass'){
      for(let k=0;k<74;k++){
        const X=x-22+roll(45),Y=y-14+roll(22);
        box(X,Y,3,7,'#235542');box(X,Y,2,4,roll(2)?'#83b664':'#54984e');
      }
    }else if(['gate','rival'].includes(key)){
      box(x-19,y-22,38,5,ink);box(x-18,y-18,5,22,ink);box(x+13,y-18,5,22,ink);
      lamp(x+16,y+3);
    }else if(['lamp','gauge','rescue','sluice'].includes(key))lamp(x-6,y);
    else{
      box(x-8,y-7,16,12,ink);box(x-7,y-6,14,8,'#cb7648');box(x-1,y-5,3,5,top);
    }
  }
  const avatar=document.querySelector('#walker').getContext('2d');
  const colors={k:ink,r:'#fa4c42',b:'#659ec2',w:'#fff4dc',p:'#f69e68',g:'#efad47'};
  const pixels=['....kkkkkk....','...krrrrrrk...','..krrrwwrrrk..','..krrrwwrrrk..','.kkrrrrrrrrrk.','.kkkwwwwwwwwk.','..kkppppppkk..','..kpwkppkwpk..','..kpwkppkwpk..','...kppppppk...','..krrwwwwrrk..','.kgkrkwwkrkgk.','.kpkbbwwbbkpk.','..kkbbkkbbkk..','...kwk..kwk...','...kkk..kkk...'];
  pixels.forEach((row,y)=>[...row].forEach((ch,x)=>{
    if(colors[ch]){avatar.fillStyle=colors[ch];avatar.fillRect(2+x*2,y*2,2,2);}
  }));
}
