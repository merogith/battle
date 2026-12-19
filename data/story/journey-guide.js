// The action itself belongs to renderCityActions. Only explain the gate it chose.
(function (root) {
    'use strict';
    const arrivals=[
        null,
        ['Chalk from the culvert marks the Gym door.','Iona has left her lantern at the Gym for you.'],
        ['Warm air from the mine rises through the square.','The keeper rings the shift bell as you arrive.'],
        ['A student has drawn your hidden nest on the gate.','Your field notes are back on the school wall.'],
        ['Your rival beats you here by one bell.','The wardens shut the gate behind the last truck.'],
        ['Fresh reeds turn up in a cage on the quay.','Mara turns the tag over. “Bay Nine. Again.”'],
        ['Warm tracks cross the freight yard wall.','A dispatcher has circled your name on the manifest.'],
        ['Your rival’s call is still coming through the radio.','The lookout flashes a thank-you from the ridge.'],
        ['Your reflection gets to the Gym a step ahead of you.','Behind you, the keeper lights the last stair.'],
        ['Your rival’s pencil marks end at the League doors.','Someone saved you a seat by the League doors.'],
    ];
    function arrival(s) {
        const visit=s.run?.fieldJourney?.visits?.[s.city];
        const lines=arrivals[s.city];
        return lines && (visit?.choice==='scout'||visit?.choice==='help') ? lines[visit.choice==='help'?1:0] : '';
    }
    function explain(s) {
        const card=(goal,reason)=>({goal,reason});
        if(s.post)return card('After the League','Choose a challenge or return to the places you missed.');
        if(s.ending)return card('After the League','Meet the witness who waited outside the Hall of Fame.');
        if(s.starter)return card('Professor Oak','Come into the lab. I’d like you to meet your first partner.');
        if(s.camp)return card('Return trip','Go back to camp to pick up the route where you left it.');
        if(s.resume)return card('Badge '+s.city,'Your previous round is safe. Continue with the next opponent.');
        if(s.gate==='center')return card('The first Gym','Check in at the Center before the Gym. The nurse can show you where your partners stay.');
        if(s.gate==='mart')return card('Supplies for the road','Stop at the counter for your first Poké Balls. You don’t need to buy anything.');
        if(s.gate)return card('Before departure','Meet the staff here to open the next leg of your trip.');
        if(s.gym){
            const leader=s.visitor?s.visitor+'-type Gym Leader':'Gym Leader';
            const opening=arrival(s);
            if(opening)return card('Badge '+s.city+' of 8',opening+' '+(s.city===1?
                'Beat the '+leader+' to make room for a third partner.':
                'Face '+(s.city>4?'two trainers':'one trainer')+', then the '+leader+'.'));
            return card('Badge '+s.city+' of 8',s.city===1?
                'Beat the '+leader+' to make room for a third partner.':
                'Beat the '+(s.city>4?'two lobby trainers':'lobby trainer')+' to face the '+leader+'.');
        }
        if(s.league)return card('Pokémon League',(arrival(s)+' Beat the Elite Four and the Champion to enter the Hall of Fame.').trim());
        if(s.victory || s.city===8)return card('Eight badges','Cross Victory Road to reach the Pokémon League.');
        if(s.rival)return card('Rival battle',s.city===0?'Your rival is waiting on the pier. Your team heals before every battle.':
            'Your rival is on the way to '+s.destination+'.');
        return card(s.road||'On the road',s.wild?'Wild Pokémon are up ahead. Check your Bag for balls before leaving.':'Follow the road to the next town. Stops along the way are optional.');
    }
    function crossing(city,destination,trail) {
        return {action:'Go straight to '+destination,detail:trail?
            'Optional stop · Check the spring for tracks before leaving.':
            city===9?'Optional stop · Inspect the register before leaving.':
            'Optional · Investigate before leaving. You can come back for letters.'};
    }
    const parents={town:'main',menu:'main',walk:'town',services:'town',stories:'town',prep:'town'};
    const parentOf=view=>Object.hasOwn(parents,view)?parents[view]:'main';
    const titles={main:'',menu:'Menu',town:'Explore',services:'Town services',stories:'Local stories',walk:'On foot',prep:'Battle prep'};
    const el=id=>document.getElementById(id);
    function show(view,focus=true) {
        const scene=el('screen-story-city');
        if(!scene||!Object.hasOwn(titles,view))return;
        const previous=scene.dataset.view;
        scene.dataset.view=view;
        el('scene-page-title').textContent=titles[view];
        el('story-city-actions').scrollTop=0;
        if(view==='menu')el('story-hud').scrollTop=0;
        if(view!=='menu')scene.querySelector('.story-hud-more').open=false;
        if(view==='town')updateClue();
        if(!focus)return;
        const origin=parentOf(previous)===view&&previous!==view&&scene.querySelector('[data-place-view="'+previous+'"]');
        const target=origin||(view==='main'?scene.querySelector('.story-city-objective'):
            view==='walk'?scene.querySelector('.walk-canvas'):el('scene-back'));
        if(target)target.focus({preventScroll:true});
    }
    function jump(id) {
        if(id==='story-city-primary')show('main');
    }
    function updateClue(){
        const title=el('town-walk')?.querySelector('.walk-title')?.textContent;
        el('scene-walk-lead').textContent=title?title.split(' · ').pop():'Look for hidden paths';
        const chapter=el('story-adventure-city').querySelector('[data-adventure-open]');
        const errand=el('town-errand').querySelector('strong');
        const world=el('story-world-city');
        const lead=errand || world.querySelector('.field-return')?.firstChild ||
            world.querySelector('.rail-entry span') || chapter || world.querySelector('summary');
        el('scene-story-lead').textContent=chapter?.dataset.storyLead || lead?.textContent.trim() || 'Notes from the road';
        // Pallet has no chapter. Do not send players to an empty list once the errand is gone.
        el('scene-story-lead').parentElement.hidden=!lead && el('screen-story-city').dataset.place==='0';
        const prep=el('town-prep');
        const scout=prep.querySelector('.story-city-thread');
        const action=el('story-city-milestone').querySelector('button') || prep.querySelector('button:not([hidden])');
        const hint=el('scene-prep-lead');
        hint.parentElement.hidden=!scout && !action;
        hint.textContent=scout?(action?'Scout report and training':'Scout report'):action?.querySelector('strong')?.textContent || action?.textContent.trim() || '';
        if(hint.parentElement.hidden && el('screen-story-city').dataset.view==='prep')show('town',false);
    }
    function updateTown(city,run) {
        const scene=el('screen-story-city');
        if(!scene)return;
        scene.dataset.place=city;
        // Reset on a new run, arrival or change of objective. A return from
        // an ordinary shop keeps the same directory and scroll position.
        const key=run.eventIndex+'|'+(scene.querySelector('.obj-label')?.textContent||'');
        if(scene._run!==run||scene._goal!==key)show('main',false);
        scene._run=run;scene._goal=key;
        const town=el('scene-town');
        town.hidden=!run.team?.length&&city===0;
        town.textContent=city===9?'Explore the League':'Explore '+['Pallet','Flintreach','Kettlestone','Lindenbell','Reedmarket','Glasswater','Brasslock','Beaconrest','Vespergate'][city];
        const services=el('story-action-buttons');
        const available=key=>services.querySelector('button[data-action-key="'+key+'"]:not([hidden]):not(:disabled)');
        const names=[['center','Center'],['mart','Mart'],['dept','Department Store'],['tutor','Move Tutor'],['safari','Safari Zone'],['daycare','Daycare'],['dojo','Dojo']];
        const nearby=names.filter(([key])=>available(key)).map(([,name])=>name);
        el('scene-service-lead').textContent=nearby.slice(0,3).join(', ')||'Find shops and training';
        updateClue();
        if(scene.dataset.controlsReady)return;
        scene.dataset.controlsReady='1';
        // Chapter data and the tutor preview can finish loading while Explore is open.
        const observer=new MutationObserver(()=>{
            if(scene.dataset.view==='town')updateClue();
        });
        for(const id of ['story-adventure-city','story-city-milestone','story-world-city'])
            observer.observe(el(id),{childList:true,subtree:true,characterData:true});
        const back=()=>show(parentOf(scene.dataset.view));
        el('scene-back').onclick=back;
        for(const b of scene.querySelectorAll('[data-place-view]'))b.onclick=()=>show(b.dataset.placeView);
        scene.addEventListener('keydown',event=>{
            if(event.key!=='Escape'||event.defaultPrevented||scene.dataset.view==='main')return;
            event.preventDefault();
            event.stopPropagation();
            const more=scene.querySelector('.story-hud-more');
            if(more.open){more.open=false;more.querySelector('summary').focus();return;}
            back();
        });
    }
    function render(primary,options) {
        const {goal,reason}=explain(options);
        const info=document.createElement('span');
        info.className='journey-goal';
        info.textContent=goal;
        const why=document.createElement('p');
        why.className='journey-reason';
        why.textContent=reason;
        const line=document.createElement('div');
        line.className='scene-dialogue';
        line.append(info,why);
        primary.prepend(line);
        if(options.portrait||options.lead){
            const figure=document.createElement('img');
            figure.className='scene-figure';
            figure.alt=options.portrait?'':options.leadName||'';
            figure.onerror=()=>figure.remove();
            figure.src=options.portrait||options.lead;
            line.prepend(figure);
        }
    }
    root.JourneyGuide=Object.freeze({explain,crossing,render,jump,parentOf,show,updateTown});
})(globalThis);
