// The night mail is part of the current run. Every place has a local solution.
// Only a completed League delivery can leave a trace on the next journey.
(function(root) {
    'use strict';
    const echoes=['light','letter','song'];
    const color={light:'#ffe194',letter:'#b0f4e3',song:'#c3bcff'};
    const definition=id=>Number.isInteger(id) && id>=0 && id<=18 ?
        (id===18?league:id<6?root.CoastMoments?.[id]:id<12?root.LakeMoments?.[id]:root.SummitMoments?.[id]):null;
    function start(seed,echo='') {
        return {version:1,seed:seed>>>0,echo:echoes.includes(echo)?echo:'',entries:[]};
    }
    const cleanLead=value=>typeof value==='string' && value.trim()?value.trim().slice(0,48):'Your partner';
    const cleanRoad=value=>['help','scout','pass'].includes(value)?value:'';
    const trace=state=>state?.entries?.find(e=>e.id===18 && echoes.includes(e.done))?.done || '';

    // Let a familiar thing catch the player's eye before they open the scene.
    // A letter from another run is only visible after the League choice.
    const signs=[
        {song:'Someone is humming your tune.',letter:'A woman folds paper on the pier.',light:'The pier lamp answers you.'},
        {boat:'Your paper boat catches on a strap.',glider:'Your glider circles a red pouch.'},
        {ticket:'Wren’s time card is still warm.'},
        {key:'Wren’s key fits the rail switch.'},
        {steam:'The tin hisses beside a recipe.',roast:'The kitchen smells of roasted seeds.'},
        {syrup:'A moth taps your jar for help.',brittle:'A silver wing brushes the crumbs.'},
        {seal:'Your paper bird is in a class photo.'},
        {mirror:'A red sleeve in your mirror.'},
        {spool:'A baker waves at your red silk.'},
        {lamp:'Two bubbles in the lamplight.',bun:'A wet nose follows the bun.',both:'Your lamp catches a hungry snout.'},
        {line:'A deckhand calls for your line!',ring:'A deckhand reaches for your ring!'},
        {jack:'The jack rattles. A cart slips.'},
        {whistle:'Someone whistles back inside.',clip:'Your clip sticks to one letter.'},
        {lamp:'Two studs glint in the lamplight.',salt:'The sack bears this same boot print.'},
        {cell:'Your battery hums near the tower.'},
        {amber:'The sun lens casts a bird’s shadow.',blue:'A glass bird glows in the moon lens.'},
        {seal:'A parcel bears the swallow seal.'},
        {line:'Your rival shouts for the cord!',pulley:'Your rival points at your pulley!'},
        {wait:'A lamp is waiting at the night desk.',follow:'Two flashes from an upstairs window.'},
    ];
    function glimpse(state,id) {
        const last=id===0?state.echo:state.entries.find(e=>e.id===id-1)?.done;
        return signs[id]?.[last] || definition(id)?.cue;
    }

    // Replay just the choices, never saved markup, user-supplied commands or a stored outcome.
    // Append order matters. Reaching an old stop later cannot rewrite an earlier decision.
    function resolve(state,id,entry,limit=state.entries.length) {
        const place=definition(id);
        if (!place || !Array.isArray(entry.path) || entry.path.length>6) return null;
        const prior={};
        for(let i=0;i<limit;i++){
            const earlier=state.entries[i];
            if(earlier.id<id && earlier.done && (!Array.isArray(entry.links)||entry.links.includes(earlier.id)))
                prior[earlier.id]=earlier.done;
        }
        const ctx={id,seed:state.seed,lead:cleanLead(entry.lead),road:cleanRoad(entry.road),echo:state.echo,prior};
        const path=[];
        let step=place.play(ctx,path);
        for (const command of entry.path) {
            if(step.done || !step.choices.some(([key])=>key===command))return null;
            path.push(command);
            step=place.play(ctx,path);
        }
        return {...step,id,path,lead:ctx.lead,road:ctx.road,links:Object.keys(prior).map(Number)};
    }
    const record=step=>({id:step.id,lead:step.lead,road:step.road,path:step.path,links:step.links,done:step.done||''});
    function restore(raw,seed) {
        if(raw?.version!==1||raw.seed!==(seed>>>0)||!Array.isArray(raw.entries))return start(seed);
        const state=start(seed,raw.echo);
        for(const entry of raw.entries.slice(0,19)){
            if(!entry?.path?.length || state.entries.some(e=>e.id===entry.id))continue;
            const step=resolve(state,entry.id,entry);
            if(step)state.entries.push(record(step));
        }
        return state;
    }
    function view(state,id,lead,road) {
        const idx=state.entries.findIndex(entry=>entry.id===id);
        if(idx<0){
            const step=resolve(state,id,{lead,road,path:[]});
            if(step){
                const solo=definition(id).play({id,lead:step.lead,seed:state.seed,road:'',echo:'',prior:{}},[]);
                step.earned=step.choices.filter(([key])=>!solo.choices.some(([k])=>k===key)).map(([key])=>key);
            }
            return step;
        }
        return resolve(state,id,state.entries[idx],idx);
    }
    // null undoes a single tentative action. No undo or duplicated credit after an ending.
    function move(state,id,command,lead,road) {
        const current=view(state,id,lead,road);
        if(!current||current.done||(command===null&&!current.path.length))return null;
        const path=command===null?current.path.slice(0,-1):[...current.path,command];
        const entries=state.entries.filter(entry=>entry.id!==id);
        if (!path.length) return {...state,entries};
        const entry={id,path,lead:current.lead,road:current.road,links:current.links};
        const idx=state.entries.findIndex(e=>e.id===id);
        const step=resolve(state,id,entry,idx<0?state.entries.length:idx);
        if(!step)return null;
        if(idx<0)entries.push(record(step));
        else entries.splice(idx,0,record(step));
        return {...state,entries};
    }

    // The points in the stitching are places the player actually helped.
    function windowArt(prior,stage,mark) {
        const gold=color[mark] || '#ffdc94';
        const knots=Array.from({length:18},(_,i)=>[14+i*17,78+Math.round(9*Math.cos(i*0.62))]);
        const path=knots.map(p=>p.join(',')).join(' ');
        const stars=knots.map(([x,y],i)=>prior[i]?
            '<path d="M'+x+' '+(y-5)+'l2 3 3 2-3 2-2 3-2-3-3-2 3-2z" fill="'+gold+'"/>':
            '<circle cx="'+x+'" cy="'+y+'" r="1.6" fill="#70919b"/>').join('');
        const motif=mark==='song'?'<path d="M136 42q0-12 9-6v15q-13-3-10 5 5 5 10-1v-20l23-6v15q-10-2-9 5t10 0V24l-24 6" fill="#daceff"/>':
            mark==='light'?'<path d="M160 12l5 21 21 5-21 5-5 21-5-21-21-5 21-5z" fill="'+gold+'"/>':
            '<g transform="translate(134 24) rotate(-8 26 15)" stroke="#885c3a" stroke-width="2"><rect width="52" height="32" fill="#f3dfb2" rx="3"/><path d="M1 2l25 18L51 2" fill="#fff5d5"/><circle cx="26" cy="19" r="5" fill="#b34b3f"/></g>';
        const light=stage?'<path d="M39 32L137 12v44z M281 32L183 12v44z" fill="'+gold+'" opacity=".12"/>':'';
        const lamps=[39,281].map(x=>'<g transform="translate('+x+' 0)"><path d="M-16 70l8-40h16l8 40z" fill="#789193"/><path d="M-17 72h34M-12 46h24" stroke="#38505a" stroke-width="7"/><path d="M-12 26L0 15 12 26z" fill="#d36a49"/><rect x="-7" y="27" width="14" height="10" fill="'+gold+'"/></g>').join('');
        return '<path d="M0 55L36 42 79 58 112 39 160 60 196 44 222 55 265 40 320 60V110H0Z" fill="#244451"/><path d="M0 67H320V110H0Z" fill="#102f42"/>'+
            light+lamps+'<polyline points="'+path+'" stroke="#73959c" stroke-dasharray="3 3" fill="none"/>'+stars+motif;
    }
    const league={
        title:'The night window',cue:'Two stamps. Both are dated tomorrow.',
        play({prior,lead},path){
            const [stage,mark]=path;
            const art=windowArt(prior,stage,mark);
            if(!stage){
                const choices=[['knock','Knock twice']];
                if(prior[17]==='wait')choices.unshift(['desk','Wait at the night desk']);
                if(prior[17]==='follow')choices.unshift(['lamp','Follow the light upstairs']);
                return {art,text:prior[17]?
                    'A second window opens beyond registration. '+lead+' repeats the signal from the mountain. Iona looks up. “You heard it too?”':
                    'The mail window is dark. Two taps come from inside. '+lead+' taps twice in reply.',choices};
            }
            if(!mark) {
                const choices=[['letter','Send the letter'],['light','Leave the lamp on'],['song','Hum the tune']];
                if(stage==='lamp')choices.unshift(choices.splice(1,1)[0]);
                const room=stage==='desk'?'Under the blotter you find a note. “Wait here for me.”':
                    stage==='lamp'?'Through the lamp glass you see the pier, a whole journey away.':'Iona slides a blank envelope through the slot.';
                return {art,text:room+' “The next time you wake in Pallet, you won’t know us. What should reach you first?”',choices};
            }
            const line=mark==='letter'?'The ink dries in your own handwriting. “When you get to the pier, turn around. I’ll be there.”':
                mark==='light'?'Two flashes travel over the water. On a pier in another dawn, somebody blinks twice back.':
                'Iona misses the last note. '+lead+' supplies it. Someone on the other side starts humming along.';
            const all=Object.keys(prior).length===18;
            return {art,done:mark,text:line+(all?' All the stops light up. Iona turns her badge over. It has your name on it.':'')};
        }
    };
    root.NightMail=Object.freeze({definition,start,restore,view,move,trace,glimpse});
})(globalThis);
