// The action itself belongs to renderCityActions. Only explain the gate it chose.
(function (root) {
    'use strict';
    function explain(s) {
        const card=(goal,reason)=>({goal,reason});
        if(s.post)return card('After the League','Choose a challenge or return to the places you missed.');
        if(s.ending)return card('After the League','Meet the witness who waited outside the Hall of Fame.');
        if(s.starter)return card('Pallet pier','Choose a partner at the lab. Your rival is waiting at the pier.');
        if(s.camp)return card('Return trip','Go back to camp to pick up the route where you left it.');
        if(s.resume)return card('Badge '+s.city,'Your previous round is safe. Continue with the next opponent.');
        if(s.gate==='center')return card('Before badge '+s.city,'Step inside once before the Gym. You can leave as soon as you meet the staff.');
        if(s.gate==='mart')return card('Before departure','Visit the counter once. You don’t have to buy anything.');
        if(s.gate)return card('Before departure','Meet the staff here to open the next leg of your trip.');
        if(s.gym) return card('Badge '+s.city+' of 8',
            'Beat the lobby '+(s.city>4?'trainers':'trainer')+' to face the '+(s.visitor?s.visitor+'-type ':'')+'Gym Leader.');
        if(s.league)return card('Pokémon League','Beat the Elite Four and the Champion to enter the Hall of Fame.');
        if(s.victory || s.city===8)return card('Eight badges','Cross Victory Road to reach the Pokémon League.');
        if(s.rival)return card('Rival battle',s.city===0?'Meet your rival on the pier, then take Breakwater Road to Flintreach.':
            'Your rival is on the way to '+s.destination+'.');
        return card(s.road||'On the road',s.wild?'Wild Pokémon are up ahead. Check your Bag for balls before leaving.':'Follow the road to the next town. Stops along the way are optional.');
    }
    function crossing(city,destination,trail) {
        return {action:'Continue toward '+destination, detail:trail?
            'Optional stop · Check the spring for tracks before leaving.':
            city===9?'Optional stop · Inspect the register before leaving.':
            'Optional · Investigate before leaving. You can come back for letters.'};
    }
    function jump(id) {
        const scroller=document.getElementById('story-city-actions');
        const target=document.getElementById(id);
        if(!target||!scroller)return;
        const nav=document.getElementById('journey-nav');
        const top=nav&&getComputedStyle(nav).position==='sticky'?nav.offsetHeight:0;
        const y=target.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
        scroller.scrollTop=id==='story-city-primary'?0:scroller.scrollTop+y-top-10;
        (id==='story-city-primary'?target.querySelector('button'):target)?.focus({preventScroll:true});
    }
    function render(primary,options) {
        const {goal,reason}=explain(options);
        const info=document.createElement('span');
        info.className='journey-goal';
        info.textContent='Main journey  /  '+goal;
        const why=document.createElement('p');
        why.className='journey-reason';
        why.textContent=reason;
        primary.prepend(info);
        primary.append(why);
        const nav=document.getElementById('journey-nav');
        if(nav)nav.onclick=e=>{
            const button=e.target.closest('[data-jump]');
            if(button)jump(button.dataset.jump);
        };
    }
    root.JourneyGuide=Object.freeze({explain,crossing,render,jump});
})(globalThis);
