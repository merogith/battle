// A lookout over the harbour. The backdrop is painted once per aspect ratio.
// Only the lamp and its reflection, passing ferry and a few stars change.
export function harbor(canvas){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx=canvas.getContext('2d');
  const sky=document.createElement('canvas'),p=sky.getContext('2d');
  let W,H,water,lamp,cliff,deck,last=0;
  let seed=2317;
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/2**32*n);};
  const rect=(x,y,w,h,color,c=p)=>{c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),Math.floor(w),Math.floor(h));};
  function glow(x,y,r,center,c=p){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,center);g.addColorStop(1,'#ffd56d00');
    rect(x-r,y-r,r*2,r*2,g,c);
  }
  const dark='#101c32',wood='#5d4950',gold='#ffd890',peach='#ff9076';
  function paint(){
    seed=2317;
    const r=canvas.clientWidth/canvas.clientHeight;
    H=canvas.height=sky.height=252;
    W=canvas.width=sky.width=Math.round(H*r);
    water=166;cliff=Math.round(W*.817);lamp=W<338?77:61;deck=H-22;
    const wash=p.createLinearGradient(0,0,0,H);
    for(const [k,col] of [[0,'#0c1935'],[.31,'#213d64'],[.49,'#61507b'],[.59,'#cb787d'],[.66,'#ffb96c'],[.661,'#46758d'],[.9,'#122e4a']])wash.addColorStop(k,col);
    rect(0,0,W,H,wash);
    for(let i=0;i<W*.49;i++)rect(rand(W),rand(128),1,1,['#769abe','#beacd3','#f8dec7'][rand(3)]);
    const moonX=cliff-37;
    glow(moonX,32,49,'#ffe89955');
    for(let y=-15;y<=15;y++){
      const n=Math.floor(Math.sqrt(230-y*y));
      rect(moonX-n,y+32,n*2,1,'#fff2c2');
    }
    for(let i=0;i<24;i++){
      const x=rand(W),y=93+rand(61);
      for(let j=0;j<8;j++)rect(x+rand(60)-30,y-rand(6),rand(41),2,y<118?'#9c84a749':'#f1adb760');
    }
    for(let layer=0;layer<3;layer++){
      const color=['#935d78','#614f72','#374166'][layer];
      for(let x=0;x<W;x+=2){
        const y=water-10+layer*3-Math.cos(x/27+layer*6)*4-Math.sin(x/12+layer*2)*4-rand(3);
        rect(x,y,2,water-y+1,color);
      }
    }
    for(let x=0;x<W;x+=4+rand(9)){
      const y=water-rand(7)-2;
      rect(x,y,7,water-y+1,'#263354');rect(x+2,y+2,2,1,rand(2)?gold:peach);
    }
    for(let i=0;i<W*1.1;i++){
      const x=rand(W),y=water+rand(64);
      rect(x,y,rand(15)+1,1,['#9be1dd66','#1a305b88','#22345566','#87b4d366'][rand(4)]);
    }
    for(let x=cliff-54;x<W;x+=3){
      const start=137+Math.max(0,Math.abs(x-cliff)*.51)+rand(5),end=184+rand(8);
      rect(x,start,3,end-start,dark);
      rect(x,start,3,rand(24)+4,['#3b3f58','#273653','#242943'][rand(3)]);
      rect(x,start,3,3,'#467071');
    }
    for(let i=0;i<36;i++)rect(cliff-65+rand(109),181+rand(13),rand(13)+2,2,'#0d2136');
    // Whitewashed light tower, salt stripes and keeper's house.
    for(let y=lamp+10;y<142;y++){
      const w=8+Math.floor((y-lamp)/14),band=Math.floor((y-lamp)/17)%2;
      rect(cliff-w-2,y,w*2+4,1,dark);
      rect(cliff-w,y,w*2,1,band?'#90495c':'#9394a6');
      rect(cliff-w,y,w-1,1,band?'#ff785f':'#ffce99');
      rect(cliff+w-5,y,5,1,band?'#552e4e':'#575774');
    }
    for(let y=lamp+19;y<133;y+=21)rect(cliff-4,y,3,7,dark);
    rect(cliff-13,lamp+6,26,6,dark);rect(cliff-9,lamp-8,18,14,dark);
    rect(cliff-7,lamp-6,14,11,gold);
    rect(cliff-2,lamp-25,2,16,dark);rect(cliff-2,lamp-25,2,2,peach);
    for(let y=0;y<9;y++)rect(cliff-12+y,lamp-8-y,24-y*2,1,y<3?dark:'#7a3d50');
    rect(cliff+11,125,31,20,'#5d485a');
    for(let i=0;i<11;i++)rect(cliff+7+i,125-i,37-i*2,1,i%3?'#ac5259':'#70394f');
    for(let i=0;i<3;i++){rect(cliff+14+i*9,130,5,8,gold);glow(cliff+16+i*9,134,12,'#ffc86066');}
    for(let i=0;i<4;i++){
      const x=cliff-40+i*7,y=129+rand(12);
      for(let j=0;j<16;j++)rect(x-(j>>1),y+j,1+(j>>1)*2,2,'#17243a');
    }
    // Old timber dock. Different board lengths keep the silhouette uneven.
    rect(0,deck,W,22,'#1b2436');
    for(let j=0;j<4;j++)for(let x=-rand(40);x<W;x+=58){
      rect(x,deck+j*6,57,5,wood);rect(x,deck+j*6,57,1,j===0?'#d89877':'#8d6360');
      rect(x+rand(27),deck+2+j*6,19,1,'#473543');
    }
    for(const x of [12,35,W-43,W-18]){
      rect(x-1,deck-24,11,45,dark);rect(x,deck-23,7,40,wood);
      rect(x-1,deck-23,11,3,'#ba8268');rect(x-1,deck-10,11,4,'#93705e');
      rect(x+1,deck-4,2,16,'#342a3e');
    }
  }
  function draw(t){
    if(!canvas.isConnected)return;
    const sizeChanged=!W||Math.abs(canvas.clientWidth/canvas.clientHeight-W/H)>.012;
    if(sizeChanged)paint();
    if(sizeChanged||t-last>64){
      last=t;
      ctx.drawImage(sky,0,0);
      const pulse=.5+Math.cos(t/1430)*.5;
      const length=(.17+pulse*.45)*W;
      for(let i=0;i<length;i+=2){
        const d=4+Math.floor(i*.097);
        ctx.globalAlpha=(1-i/length)*.28;
        rect(cliff-i-5,lamp-d,2,2*d,'#ffd99f',ctx);
      }
      ctx.globalAlpha=1;
      glow(cliff,lamp,30+17*pulse,'#ffd798a6',ctx);
      rect(cliff-5,lamp-4,9,7,'#fff7c0',ctx);
      for(let j=0;j<22;j++){
        const x=cliff-14+Math.sin(j*3+t/770)*14;
        rect(x,191+j*1.6,4+j%8,1,j%2?'#ff997584':'#ffd893ab',ctx);
      }
      const boat=Math.floor((W*.37+t*.003)%(W*.58+80))-40,y=174+Math.round(Math.sin(t/950));
      rect(boat-14,y,37,3,dark,ctx);rect(boat-11,y+3,30,3,dark,ctx);
      rect(boat-7,y-7,17,8,dark,ctx);rect(boat+5,y-12,3,7,dark,ctx);
      for(let k=0;k<3;k++)rect(boat-5+k*5,y-5,3,3,gold,ctx);
      rect(boat-19,y+6,50,1,'#a8c9cd',ctx);
      for(let j=0;j<14;j++){
        const x=(j*107)%W,y=(j*43)%96+4;
        if(Math.sin(t/670+j*7.5)>.84){rect(x,y-1,1,3,gold,ctx);rect(x-1,y,3,1,gold,ctx);}
      }
    }
    if(!reduced)requestAnimationFrame(draw);
  }
  draw(0);
  if(reduced){
    const ro=new ResizeObserver(()=>canvas.isConnected?draw(0):ro.disconnect());
    ro.observe(canvas);
  }
}
