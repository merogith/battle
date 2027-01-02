// Build from the repository root. This export contains only North Road, its
// local art, battle engine, rules data, font and license notices.
import fs from 'node:fs';
import {partners,lineUp,id} from '../data/story/first-badge/combat.js';
const output=process.argv[2];
if(!output||!output.endsWith('.html'))throw Error('Use node scripts/build-north-road.mjs path/to/North-Road.html');
const src='data/story/first-badge/';
const read=f=>fs.readFileSync(f,'utf8');
const embedded=f=>{
  const mime={woff2:'font/woff2',gif:'image/gif',png:'image/png',webp:'image/webp',svg:'image/svg+xml'};
  return 'data:'+mime[f.split('.').at(-1)]+';base64,'+fs.readFileSync(f).toString('base64');
};
const assets={};
const keep=f=>{assets['../../../'+f]=embedded(f)};
const mons=new Set(Object.keys(partners));
for(const seed of [0,127])for(const i of [0,1,2,3,4,5])lineUp({seed,difficulty:1},i).forEach(m=>mons.add(m.name));
for(const name of mons) {
  keep('sprites/gen5ani/'+id(name)+'.gif');
  if(name in partners)keep('sprites/gen5ani-back/'+id(name)+'.gif');
}
for(const actor of ['Backpacker','Sailor','Oak','Nurse','Worker','Veteran~F','Baker'])keep('sprites/trainers/'+actor+'.png');
for(const art of ['pallet-harbor','route1-unlit-signal','flintreach-quarry','mineshaft-pass','camp-clearing','evolution-lab','recovery-clinic','road1-board-help','road1-board-scout','daycare-warm-room','kettlestone-workshop'])keep('sprites/backgrounds/story/'+art+'.webp');
const modules={};
for(const name of ['../../../competitive/showdown-engine.js','../../../competitive/classic-simulation.js','../random.js','../overworld.js','./combat.js',
  './ui.js','./night.js','./journey.js','./side.js','./map.js','./arena.js','./story.js','./harbor.js','./sounds.js','./app.js']){
  let text=read(src+name);
  if(name.includes('classic-simulation'))text=text.replace('"./showdown-engine.js"','"../../../competitive/showdown-engine.js"');
  if(name==='./ui.js'){
    text=text.replace(/src="(\.\.\/.*?\.(gif|png))"/g,(_,key)=>'src="${globalThis.asset(`'+key+'`)}"')
      .replace(/url\('(\.\.\/.*?\.webp)'\)/g,(_,key)=>"url('${globalThis.asset(`"+key+"`)}')");
  }
  if(name==='./app.js'){
    text=text.replace(/const read=async file=>\{[\s\S]*?\n\};/, 'const read=async file=>globalThis.gameFiles[file];')
      .replace('<a class="exit" href="../../../index.html">‹ Arena menu</a>','');
  }
  modules[name]=text;
}
const entries=Object.fromEntries(['../../species.json','../../moves.json','../../type-chart.json','../campaign.json'].map(k=>[k,JSON.parse(read(src+k))]));
const js=val=>JSON.stringify(val).replaceAll('<','\\u003c');
const loader=`globalThis.gameFiles=${js(entries)};
const assets=${js(assets)};
globalThis.asset=k=>{if(!assets[k])throw Error('Missing artwork '+k);return assets[k]};
const urls={};
for(let [n,code] of Object.entries(${js(modules)})){
  for(const [key,url] of Object.entries(urls)){
    if(code.includes(key))code=code.replaceAll("'"+key+"'","'"+url+"'").replaceAll('"'+key+'"','"'+url+'"');
  }
  urls[n]=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
}
import(urls['./app.js'])`;
const css=(read(src+'game.css')+'\n'+read(src+'map.css')).replace('../../../fonts/press-start-2p.woff2',embedded('fonts/press-start-2p.woff2'));
const html=read(src+'index.html').replace('../../../icons/app-icon.svg',embedded('icons/app-icon.svg')).replace('<link rel="stylesheet" href="game.css">',()=>'<style>'+css+'</style>').replace('<link rel="stylesheet" href="map.css">','').replace("import('./app.js')",()=>loader).replace('</body>',()=>'<script type="text/plain" id="notices">'+[read('ATTRIBUTION.md'),read('competitive/THIRD_PARTY_NOTICES.txt'),read('fonts/OFL.txt')].join('\n').replaceAll('</script>','< /script>')+'</script></body>');
if(html.includes('href="../../../')||html.includes('rel="stylesheet"')||!html.includes('globalThis.gameFiles='))throw Error('Standalone conversion failed');
fs.writeFileSync(output,html.replace(/[ \t]+$/gm,''));
console.log('Portable',html.length);
