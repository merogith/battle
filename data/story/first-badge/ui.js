import {id,partners} from './combat.js';

export function esc(value) {
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
export const btn=(label,action,value='',cls='',disabled=false)=>
  `<button data-go="${action}" data-v="${esc(value)}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`;
export const primary=(text,action,value='')=>btn(text,action,value,'gold');
export const sprite=(name,back=false)=>`<img class="mon" alt="${esc(name)}" src="../../../sprites/gen5ani${back?'-back':''}/${id(name)}.gif">`;
export const person=name=>`<img alt="" class="person" src="../../../sprites/trainers/${name}.png">`;
export const backdrop=name=>`url('../../../sprites/backgrounds/story/${name}.webp')`;
export const placesArt=['pallet-harbor','route1-unlit-signal','flintreach-quarry','mineshaft-pass','kettlestone-workshop'];
export const types=names=>names.map(t=>`<span class="type ${t}">${t}</span>`).join('');
export const pokemon=(name,data)=>`<b>${name}</b> ${types(data.species[id(name)].types)}`;
export function choices(names,action,data) {
  return `<div class="picks">${names.map(name=>{
    const p=partners[name];
    return btn(`${sprite(name)}<div>${pokemon(name,data)}<small>${p.role}</small><small>${p.moves.join(' • ')}</small></div>`,action,name,'pick');
  }).join('')}</div>`;
}
