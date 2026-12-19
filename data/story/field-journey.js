// An expedition is an optional approach to a stable story row. All outcome,
// inventory and encounter writes go through the running game's save boundary.
(function (root) {
    'use strict';
    const version = 1;
    // A trained move gives the party another way to approach a problem.
    // Only the move owner gets credit, even when they travel behind the lead.
    const jobs = [
        null,
        ['devotion','Light the steps','Flash|Dazzling Gleam|Light Screen|Spark|Aurora Beam|Ember|Charge Beam|Moonlight',
            'A strip of light catches on the rope rail. Iona follows it up the steps.'],
        ['discipline','Brace the lift','Strength|Rock Smash|Arm Thrust|Superpower|Heavy Slam|Iron Defense|Bulk Up|Seismic Toss',
            'The chain holds. The keeper pulls a second harness through the gap. It’s still warm.'],
        ['nurture','Stir the leaves','Gust|Air Slash|Tailwind|Whirlwind|Defog|Wing Attack|Fairy Wind|Razor Wind',
            'One pile of husks stays put. Under the roots a brood is holding it down with tiny feet.'],
        ['praise','Catch the patrol','Quick Attack|Extreme Speed|Agility|Trailblaze|Accelerock|Aqua Jet|Flame Charge|Mach Punch',
            'Your partner reaches the truck first. Your rival waves it down. There’s a bell under the tarp, still swinging.'],
        ['nurture','Reach the pen','Surf|Dive|Aqua Jet|Water Gun|Water Pulse|Bubble Beam|Whirlpool|Aqua Tail|Waterfall',
            'A surge lifts the board. A small claw pushes a numbered tag through the gap. Bay Nine.'],
        ['discipline','Free the latch','Cut|Metal Claw|X-Scissor|Slash|Fury Swipes|Bite|Crunch|Brick Break|Night Slash|Scratch',
            'The tie snaps. The empty cages have price tags. On the occupied ones a clerk has written “returned”.'],
        ['mimicry','Power the receiver','Thunder Shock|Thunderbolt|Thunder Wave|Charge|Spark|Discharge|Nuzzle|Shock Wave|Volt Switch',
            'A voice comes through. It’s yours, counting down from three. At zero your partner touches the wire again.'],
        ['devotion','Light a third flame','Ember|Flamethrower|Will-O-Wisp|Mystical Fire|Fire Spin|Flame Wheel|Sunny Day|Heat Wave|Fire Fang',
            'Three flames above, three below. In the water you’re walking back toward the first town.'],
        ['praise','Scout the last bend','Fly|Aerial Ace|Bounce|Brave Bird|Air Cutter|Sky Attack|Acrobatics|Dual Wingbeat|Wing Attack',
            'Your rival unfolds a map under the circling shadow. From up there, all nine roads spell out one word. “Again.”'],
    ];
    function accepts(city,move) {
        return typeof move==='string' && jobs[city]?.[2].split('|').includes(move);
    }
    function technique(city,team,allowed) {
        if(!jobs[city])return null;
        for(const slot of team || []){
            if(!slot?.id||slot.isEgg||!Array.isArray(slot.build?.m))continue;
            for(const raw of slot.build.m){
                const move=String(raw).split(/\s*\/\s*/)[0];
                if(accepts(city,move)&&allowed(move))return {slot,move,action:jobs[city][1],result:jobs[city][3]};
            }
        }
        return null;
    }
    const bond=(city,choice)=>['help','scout'].includes(choice)?jobs[city]?.[0]||null:null;
    const marks = ['lantern', 'chalk', 'ridge'];
    function cleanEcho(value) {
        if (!marks.includes(value?.mark) || !['remember', 'forget'].includes(value.ending)) return null;
        return { mark: value.mark, ending: value.ending };
    }
    function start(seed, echo) {
        return { version, seed: seed >>> 0, echo: cleanEcho(echo), visits: {}, trail: null };
    }
    function restore(f) {
        if (f?.version !== version || !Number.isInteger(f.seed)) return null;
        const clean = start(f.seed, f.echo);
        for (let i = 1; i <= 9; i++) {
            const v = f.visits?.[i];
            if (!['help','scout','pass'].includes(v?.choice)) continue;
            clean.visits[i] = { choice: v.choice, solved: v.solved === true,
                partner: typeof v.partner === 'string' ? v.partner.slice(0,128) : '',
                returned: v.returned === true };
            if(v.choice!=='pass'&&v.solved&&accepts(i,v.move))clean.visits[i].move=v.move;
        }
        const draft = f.approach;
        if (!clean.visits[1] && ['map','signal','coast','groove','knot','help','scout','partner'].includes(draft?.stage)
            && [-1,0,1,2].includes(draft.aim)) {
            clean.approach = {stage:draft.stage, aim:draft.aim};
            if (accepts(1,draft.move)) clean.approach.move=draft.move;
        }
        if (typeof f.trail?.species === 'string') {
            clean.trail = { species: f.trail.species.slice(0,80), located: f.trail.located === true };
        }
        return clean;
    }
    function trace(run, ending) {
        const first = run?.fieldJourney?.visits?.[1];
        if (!first) return null;
        return cleanEcho({ ending, mark: first.choice === 'help' ? 'lantern' : first.choice === 'scout' ? 'chalk' : 'ridge' });
    }
    function echoLine(echo) {
        if (!echo) return '';
        if (echo.ending === 'remember') return {
            lantern: 'Your map says “Wait until Iona is clear.” It’s your handwriting. Who is Iona?',
            chalk: 'You drew a bend in the culvert on your map. You’ve never been down there.',
            ridge: 'A line in your own hand crosses the ridge. At the end you wrote “Go back this time.”',
        }[echo.mark];
        return {
            lantern: 'Someone left a dry courier’s coat on the pier. There’s a salt line on the inside.',
            chalk: 'There’s white chalk under your nails. The last boat to the quarry went out yesterday.',
            ridge: 'There’s a boot print on the other side of the locked gate. Even the missing stud matches.',
        }[echo.mark];
    }
    // Local, deterministic variation. Reading the scenery cannot advance a battle or encounter roll.
    const signal = f => f.seed % 3;
    function quarry(f, eligible) {
        if (!f || !eligible.length) return null;
        return eligible[((Math.imul(f.seed,1664525) + 1013904223) >>> 0) % eligible.length];
    }
    function catchRate(run, species) {
        const trail = run.fieldJourney?.trail;
        return run.storyDifficulty !== 'challenge' && trail?.located && trail.species === species ? 0.45 : 0.30;
    }
    const gestures = {
        Water: 'splashes the end of your sleeve, then waits for you to splash back.',
        Fire: 'warms the brass latch. You open the door together.',
        Grass: 'leans toward the bright square on the floor. You pull the curtain right back.',
        Electric: 'makes the light flicker twice. You tap the switch twice in return.',
        Flying: 'turns to catch a draft. You lift the window a little higher.',
        Steel: 'rolls a loose washer back to your boot. The second time, you’re ready.',
        Psychic: 'watches your fingers. You lift one, and the latch rises with it.',
        Ghost: 'vanishes behind the coat rack. A moment later, your empty sleeve waves.',
        Rock: 'nudges a pebble against your boot. You slide it back. A game, then.',
        Ground: 'scrapes a little hollow in the dust. Your heel fits exactly.',
        Bug: 'follows a thread coming loose from your cuff. You hold still until it’s free.',
        Ice: 'leaves a print in the frost on the window. You add yours beside it.',
        Fighting: 'takes a stance. You try it too. Both of you wobble.',
    };
    function firstGesture(name, type) {
        if (Object.hasOwn(gestures,type)) return gestures[type];
        return name.length % 2 ? 'tugs at your shoelace. You’re halfway to the door before you notice it’s untied.'
            : 'stops when you stop. You try a tiny step backwards. So does your new partner.';
    }
    function arrive(run, city, choice, puzzle, partner) {
        const f = run.fieldJourney;
        const solved = choice!=='pass' && !!puzzle.aligned;
        const visit = { choice, solved, returned: false, partner: partner?.id || '' };
        if(solved&&accepts(city,puzzle.move))visit.move=puzzle.move;
        const next = { ...f, visits: { ...f.visits, [city]: visit } };
        if (city === 1) delete next.approach;
        return next;
    }
    function memory(f, slot, atHall = false) {
        if (!slot?.id || !f?.visits) return '';
        const match = city => f.visits[city]?.partner === slot.id;
        if(atHall)for(let i=1;i<=9;i++){
            const move=f.visits[i]?.move;
            if(match(i)&&move)return 'You remember '+move+' on '+(root.WorldPresentation?.route(i)?.name || 'the road')+'. Nobody had to tell you what to do.';
        }
        // Bring the two flashes from the pier back at the Hall of Fame.
        const signal = match(1) && f.visits[1].returned ? 'Two taps, just like the night you found the service steps together.' : '';
        if (atHall && signal) return signal;
        // A familiar face at camp remembers the latest thing you did together.
        // Passing a turnoff never replaces an earlier discovery.
        if (match(9) && f.visits[9].choice !== 'pass') return 'Leaves a space beside you, just like your rival did on the last bench.';
        if (match(8) && f.visits[8].solved) return 'Checks that your reflection is keeping up.';
        if (match(7) && f.visits[7].solved) return 'Turns to the mountains at the first crackle of a radio.';
        if (match(6) && f.visits[6].solved) return 'At the clink of a food dish, looks back toward Bay Nine.';
        if (match(5) && f.visits[5].solved) return 'Keeps time with the rattle you heard under the boardwalk.';
        if (match(4) && f.visits[4].solved) return 'Listens for the bell you found together in the thicket.';
        if (match(3) && f.visits[3].solved) return 'Checks under the roots for another hidden nest.';
        if (match(2) && f.visits[2].solved) return 'Tilts an ear at a creak that sounds like the old lift.';
        if (signal) return signal;
        if (match(1) && f.visits[1].choice === 'help') return 'Nudges the lantern twice, the way Iona did to say thanks.';
        if (match(1) && f.visits[1].choice === 'scout') return 'Draws the bend of the culvert in the dirt again.';
        if (match(1)) return 'Takes the high side of the path, just as on Breakwater Road.';
        return '';
    }
    function lampHint(choices) {
        const answer = choices['road.discovery.1'];
        if (answer === 'help') return 'Iona’s lamp is on. The relay up the hill still hasn’t answered.';
        if (answer === 'scout') return 'Mara found the same chalk mark at the relay. She wants a second look.';
        return '';
    }
    function trailClue(city, sign) {
        if (!sign) return '';
        if (city === 3) return 'In the margin of the field lesson, someone has drawn a trail ending at Victory Road.';
        if (city === 5) return 'A ranger slips you a field report. ' + sign;
        if (city === 7) return 'The relay picks up a voice. “The freshest tracks start where the noise stops. Follow the quiet stretch.”';
        return '';
    }
    const prediction = multiplier => multiplier === 0 ? 0 : multiplier < 1 ? 1 : multiplier === 1 ? 2 : 3;
    const expose = { start, restore, trace, echoLine, signal, quarry, catchRate, arrive, memory, firstGesture, lampHint, trailClue, prediction, technique, bond };
    const shortcuts = [
        null, 'Take the ridge', 'Ride the shift cage', 'Stay on the footpath', 'Keep to the patrol road',
        'Catch the ferry', 'Cross at the gantry', 'Climb with the hikers', 'Use the front steps', 'Climb to the League',
    ];
    // Tall and wide layouts share one interaction tree, including the inspection points on the plate.
    function panel(opts) {
        const { run, city, place, title, destination, scene, companion, sprite, reward, clue, previous, revisit } = opts;
        const f = run.fieldJourney;
        const partner = companion || 'Your partner';
        let helper = null;
        const dialog = document.createElement('div');
        dialog.className = 'field-road';
        dialog.setAttribute('role','dialog');
        dialog.setAttribute('aria-modal','true');
        dialog.setAttribute('aria-label',title);
        dialog.dataset.road = city;
        dialog.tabIndex = -1;
        const make = (parent, tag, className, text) => {
            const node = document.createElement(tag);
            node.className = className;
            if (text) node.textContent = text;
            parent.append(node);
            return node;
        };
        const frame = make(dialog,'div','field-frame');
        const art = make(frame,'div','field-picture');
        const image = make(art,'img','field-landscape');
        image.alt = '';
        image.onerror = () => {
            if (place.fallback && !image.src.endsWith(place.fallback)) image.src = place.fallback;
            else image.hidden = true;
        };
        // The tiny forest battle tile loses the trail on a tall screen. Use
        // the clearing for Canopy Mile, keeping the original tile as fallback.
        const clearing = city===3 && root.WorldPresentation?.facility('camp')?.background;
        if (clearing) {
            const fallback=image.onerror;
            image.onerror=()=>{ image.onerror=fallback; image.src=place.background; };
        }
        image.src = clearing || place.background;
        const copy = make(frame,'section','field-copy');
        const story = make(copy,'div','field-story');
        const where = make(story,'div','field-where',destination);
        const heading = make(story,'h2','field-heading',title);
        const words = make(story,'div','field-words');
        words.setAttribute('aria-live','polite');
        const controls = make(copy,'div','field-controls');
        const error = make(copy,'p','field-error');
        const walk = make(frame,'div','field-walk');
        if (opts.mail) opts.mail.pin(make(frame,'div','mail-sky'),2*city-1,()=>{
            controls.querySelector('[data-field-action="walk"]')?.click();
            return walk.querySelector('.overworld');
        });
        error.setAttribute('role','alert');
        const mon = sprite && make(art,'img','field-companion');
        if (mon) {
            mon.alt = partner;
            mon.src = sprite;
            mon.onerror = () => { mon.hidden = true; };
        }
        let busy = false;
        let aligned = false;
        let located = false;
        let back = null;
        const firstCrossing = city === 1 && !revisit;
        let stage = 'map';
        let lastAim = -1;
        function rememberPosition() {
            if (!firstCrossing || !dialog.isConnected) return;
            const draft={stage,aim:lastAim};
            if(helper)draft.move=helper.move;
            if (!opts.record(draft)) error.textContent = 'Could not save your position. The last saved step will be used if you leave.';
        }
        function button(key, label, fn, main = false, holder = controls) {
            const el = make(holder,'button',main ? 'field-primary' : '',label);
            el.type = 'button';
            el.dataset.fieldAction = key;
            el.onclick = e => {
                e.stopPropagation();
                if (busy || !dialog.isConnected) return;
                fn();
                if (!['commit','pass','escort','walk','leave-walk','investigate'].includes(key)) rememberPosition();
            };
            return el;
        }
        const say = line => line && make(words,'p','field-line',line);
        function show(label, line, parent = map) {
            frame.classList.remove('road-landing','road-walking');
            if (mon && mon.parentNode!==art) art.append(mon);
            walk.replaceChildren();
            words.replaceChildren();
            controls.replaceChildren();
            error.textContent = '';
            art.querySelectorAll('button,.field-signal').forEach(el => el.remove());
            heading.textContent = label;
            where.textContent = parent ? title : destination;
            say(line);
            back = parent;
            if (dialog.isConnected) {
                heading.tabIndex = -1;
                heading.focus({preventScroll:true});
                copy.scrollTop = 0;
                dialog.scrollTop = 0;
            }
        }
        const goBack = () => button('back','Back',()=>back?.());
        function finish(choice) {
            if (busy) return;
            busy = true;
            if (!opts.commit(choice,{ aligned, located, move: helper?.move })) {
                busy = false;
                error.textContent = 'Could not save your crossing. Try again or reload your last save.';
                return;
            }
            opts.leave();
        }
        function decide(choice) {
            stage = choice;
            const helping = choice === 'help';
            const option = scene[choice];
            show(option[0],option[1]);
            if (helping) say('You’ll receive ' + reward.label + '. ' + reward.use);
            else {
                if (scene.habitat) say(opts.hasHabitat ? 'Search ' + scene.habitat.toLowerCase() + ' before entering town.' : 'You can search the grass before town.');
                say(opts.tip);
            }
            const confirm=button('commit',helping ? 'Collect '+reward.label : 'Mark the trail',()=>finish(choice),true);
            const progress=opts.bondPreview?.(helper);
            if(progress)make(confirm,'small','field-consequence',progress);
            goBack();
        }
        function useTechnique() {
            const trick=opts.technique;
            aligned=true;
            stage='partner';
            helper=trick;
            show(trick.name+' used '+trick.move,trick.result);
            if(mon){
                mon.src=trick.sprite;
                if(!root.__reduceGameMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
                    mon.animate?.([{translate:'0 0'},{translate:'12px -9px',offset:.45},{translate:'0 0'}],{duration:420,easing:'ease-out'});
            }
            if(city===1){
                art.classList.add('is-lit');
                make(art,'div','field-signal').dataset.bank=signal(f);
            }
            outcomes();
        }
        function tryTechnique() {
            if(!opts.technique)return;
            const trick=opts.technique;
            const action=button('partner',trick.action,useTechnique);
            make(action,'small','field-consequence',trick.name+' · '+trick.move);
        }
        const outcomes = () => {
            button('scout',scene.scout[0],()=>decide('scout'));
            if (city === 1) {
                const escort = button('escort','Escort Iona across',()=>finish('help'));
                const progress=opts.bondPreview?.(helper);
                make(escort,'small','field-consequence',reward.label+(progress?' · '+progress:''));
            } else button('help',scene.help[0],()=>decide('help'));
            goBack();
        };
        function signalBox(aim = -1) {
            stage = 'signal';
            lastAim = aim;
            const target = signal(f);
            const banks = ['left stair', 'middle stair', 'right stair'];
            aligned = aim === target;
            art.classList.toggle('is-lit',aligned);
            show(aligned ? 'Two lights answer' : 'The signal shutter',
                aligned ? partner + ' keeps the cord taut. Iona raises her lantern from the dry step.'
                    : 'There are three sets of steps. A fresh rope rail runs down the ' + banks[target] + '. Aim the beam where Iona can cross.');
            const beam = make(art,'div','field-signal');
            beam.dataset.bank = aim;
            if (aligned) { outcomes(); return; }
            if (aim !== -1) say('The beam hits the ' + banks[aim] + '. Only wet stone. Try another angle.');
            banks.forEach((bank,i)=>button('aim-'+i,bank[0].toUpperCase()+bank.slice(1),()=>signalBox(i)));
            button('assist','Let '+partner+' guide the beam',()=>signalBox(target));
            goBack();
        }
        function coast() {
            stage = 'coast';
            show('Under the split fence','Water rises inside the pipe. ' + partner + ' stops beside a groove cut into the stone.');
            if (f.echo) say(echoLine(f.echo));
            button('follow','Trace the groove',groove);
            button('scout','Investigate the culvert',()=>decide('scout'));
            goBack();
        }
        function groove() {
                stage = 'groove';
                show('Three fresh notches','The groove turns up toward a shutter. Someone has tied the loose cord to the fence.',coast);
                button('lamp','Pull the cord',()=>signalBox(),true);
                button('scout','Follow the lower tracks',()=>decide('scout'));
                goBack();
        }
        function lift() {
            const knows = f.visits[1]?.returned || f.echo?.ending === 'remember';
            show('The counterweight','The keeper hangs an empty harness on the hook. The needle jumps to FULL. A draft comes through the back wall.');
            if (knows) say('Two taps at your elbow. The little brass arrow from the service steps is here too, almost hidden by soot.');
            tryTechnique();
            function lower() {
                aligned = true;
                show('The other cage','One tooth down, a gap opens behind the dial. ' + partner + ' puts a nose to the warm air. White marks lead below.');
                outcomes();
            }
            if (knows) button('key','Use the lower release',()=>{
                aligned = true;
                show('A passenger in the dark','The back wall folds away. A hand reaches out, palm up. Wren takes it. “You said you’d be back before the shift bell.” The bell has been gone for twelve years.');
                outcomes();
            },true);
            button('lower','Send the empty cage down one stop',lower);
            button('hold','Set the brake',()=>{
                show('The brake holds','The keeper slides a boot under the pedal. “I could use a second pair of hands.”',lift);
                button('help','Help the keeper',()=>decide('help')); goBack();
            });
            goBack();
        }
        function canopy() {
            show('The missing sketch','A student drew a nest on an exposed branch. All the empty seed pods lie under a different tree.');
            tryTechnique();
            button('pods','Look under the pods',()=>{
                show('In the roots',partner+' lies flat. Through the roots you see a parent carrying food into a hollow.');
                aligned = true;
                outcomes();
            });
            button('call','Call into the branches',()=>{
                show('An empty nest','The whole flock goes quiet. A single husk drops at your feet.',canopy);
                button('wait','Wait with '+partner,canopy); goBack();
            });
            goBack();
        }
        function patrol() {
            show('Divide the search','Your rival unrolls the ranger’s map. “Pick a trail. I’ll cover the other one.”');
            tryTechnique();
            button('ridge','Take the ridge',()=>{
                show('A clear view','A truck turns away from an empty post. Your rival rings the bell in the thicket below.');
                button('help','Warn the next patrol',()=>decide('help')); goBack();
            });
            button('brush','Take the thicket',()=>{
                aligned = true;
                show('A bell without a rope','You find the broken cord. Your rival waves from the ridge and points farther into the trees.');
                button('scout','Follow the sound',()=>decide('scout')); goBack();
            });
            goBack();
        }
        function lake() {
            show('The lucky chair','Coins clatter upstairs. A regular lifts both feet off the floor. “There! It took another one.”');
            tryTechnique();
            button('listen','Wait for the next payout',()=>{
                show('Two different sounds','Coins strike the tray. A second knock comes from under your feet, just after the coins stop.',lake);
                button('board','Lift the loose board',()=>{
                    aligned = true;
                    show('Below the Game Corner','A claw taps the wire. Someone has torn a tag off the pen. Look for Mara when you reach Glasswater.');
                    outcomes();
                }); goBack();
            });
            button('tag','Take the loose tag to the attendant',()=>decide('help')); goBack();
        }
        function freight() {
            const rescued = previous === 'act';
            show('Bay Nine',rescued ? 'The number on the broken clasp matches the one on the side gate.'
                : previous === 'listen' ? 'The weight on the slip and the weight on the manifest differ by one occupied pen.'
                    : 'An empty crate slides past. A food dish rolls into the corner.');
            tryTechnique();
            button('gate',rescued ? 'Try the clasp in the gate' : 'Watch the next transfer',()=>{
                show('The service entrance',rescued ? 'The pin fits. The latch lifts without waking the guard.' : 'A dispatcher unbolts the gate between shifts. You have time to slip inside.');
                aligned = true;
                outcomes();
            });
            button('help','Carry the manifest out',()=>decide('help')); goBack();
        }
        function relay() {
            show('Two calls on one wire','The exercise repeats every three beats. One voice takes a breath in the middle of a word.');
            tryTechnique();
            button('repeat','Tune to the steady call',()=>{
                show('A practice tape','Three clicks. The same cough. Three clicks. There’s another call underneath.',relay);
                button('retune','Retune the receiver',relay); goBack();
            });
            button('voice','Follow the uneven voice',()=>{
                aligned = true;
                show('A live connection','You ask if anyone can hear you. “Yes,” comes the answer before you finish the question.');
                outcomes();
            });
            goBack();
        }
        function mirror() {
            show('One extra lantern','Two flames hang over the stairs. In the water there are three. ' + partner + ' steps to the left. The third flame moves right.');
            tryTechnique();
            button('reflect','Walk toward the reflection',()=>{
                aligned = true;
                show('Behind the glass','A wet handprint is drying on the inside. It matches yours, down to a nick you got this morning.');
                outcomes();
            });
            button('help','Light the real stairs',()=>decide('help')); goBack();
        }
        function overlook() {
            show('The last bench','Your rival has left a space beside a pair of worn boots. From here the first seven bends in the road are visible at once.');
            say(opts.memory);
            tryTechnique();
            outcomes();
        }
        function tracks() {
            show('Where the road goes quiet',opts.sign);
            say('A porter tells you the carts have been rattling uphill all morning. Down by the spring even the birds have stopped.');
            const quiet = () => {
                located = true;
                show('A trail of your own', partner+' waits beside the spring. There, just beyond the ripples, is a single deep print.');
                say(run.storyDifficulty === 'challenge' ? 'You’ve found its approach. On Very Hard you still get one ordinary throw.'
                    : 'You can approach unseen. Ordinary Balls have a better chance on your one throw.');
                button('resume','Mark the trail on your map',map,true);
            };
            const carts = () => {
                show('Wheel marks','The carts have crushed the grass. The only fresh tracks here are yours.',tracks);
                button('quiet','Listen for the quiet stretch',quiet); goBack();
            };
            const routes = [['track-correct','Descend to the spring',quiet],['carts','Follow the carts uphill',carts]];
            if (f.seed%2) routes.reverse();
            for (const [id,label,fn] of routes) button(id,label,fn);
            goBack();
        }
        function tryMove(i = 0) {
            const { name, type, target, multiplier } = opts.lesson[i];
            const answers = ['No damage','Reduced damage','Normal damage','Extra damage'];
            const correct = prediction(multiplier);
            const cue = opts.lesson[i].example ? 'Try a sample attack. ' : partner+' can use '+name+'. ';
            show('Practice by the quarry',cue+'Against a pure '+target+' type, what does a '+type+' attack do? Count type alone.',null);
            answers.forEach((answer, guess) => button('guess-'+guess,answer,()=>{
                show(guess === correct ? 'Good read' : 'Watch the target',
                    name+' deals '+answers[correct].toLowerCase()+' from the type matchup ('+multiplier+'×). A second type or an ability can change the result.',()=>tryMove(i));
                say(opts.tip);
                if (opts.lesson.length > 1) button('next','Try another move',()=>tryMove((i+1)%opts.lesson.length));
                button('town','Return to Flintreach',opts.leave,true);
            }));
            button('town','Return to Flintreach',opts.leave);
        }
        function serviceSteps() {
            const found = f.visits[1]?.returned;
            const lead = { help:'Iona has tied her spare cord to the rail.', scout:'The groove from the culvert comes out here.', pass:'The relief crew has left the gate on the latch.' };
            show('Behind the signal',found ? 'Your chalk mark is still here. The other end of the cable runs to the ore lift.'
                : lead[f.visits[1].choice] + ' From below you can see a second handle beneath the lamp.',null);
            if (!found) button('rub','Look underneath',()=>{
                show('The lower release','An arrow has been scratched into the brass. At the lift, try the lower release before the brake.',serviceSteps);
                button('record','Copy the arrow and return',()=>finish('return'),true);
                goBack();
            });
            button('town','Return to Flintreach',opts.leave);
        }
        function knot() {
            stage = 'knot';
            show('A familiar knot','Without thinking, you pull twice. The shutter swings toward the rope rail.');
            button('reopen','Try the old signal',()=>signalBox(signal(f)),true); goBack();
        }
        // The walking map is a round trip. Opening it never commits the road event.
        // Its local sign leads to the same investigation as the illustrated scene.
        function walkRoad(detour) {
            show(title,null,map);
            frame.classList.add('road-walking');
            const header=make(walk,'div','road-walk-header');
            const close=button('leave-walk','← Back',map,false,header);
            make(header,'h2','road-walk-title',title);
            const host=make(walk,'div','road-walk-board');
            opts.walk(host,()=>{
                map();
                controls.querySelector('[data-field-action="pass"]').focus({preventScroll:true});
            },{label:detour[0],enter:()=>{
                detour[1]();
                rememberPosition();
            }});
            close.focus({preventScroll:true});
        }
        function signalPost() {
            show('The unlit signal','The lamp is within reach. Below it, a stream of bubbles rises from a pipe under the road.');
            const lamp = () => signalBox(aligned ? signal(f) : -1);
            button('lamp','Inspect the lamp',lamp,true);
            tryTechnique();
            button('culvert','Climb down to the culvert',coast);
            for (const [id,label,fn] of [['wick','Inspect the signal lamp',lamp],['pipe','Inspect the culvert',coast]]) {
                const pin = button(id,'',fn,false,art);
                pin.tabIndex = -1;
                pin.setAttribute('aria-label',label);
            }
            if (f.echo) button('echo',f.echo.ending === 'remember' ? 'Follow the hand-drawn arrow' : 'Try the gate from behind',knot);
            goBack();
        }
        function map() {
            if(helper){
                if(mon)mon.src=sprite;
                helper=null;
                aligned=false;
            }
            art.classList.remove('is-lit');
            stage = 'map';
            show(title,city === 1 ? 'A courier waves her lantern from the far side of the washout. The water is still rising.' : scene.lines[0],null);
            frame.classList.add('road-landing');
            if (mon) copy.prepend(mon);
            where.textContent='';
            if (city === 1 && f.echo) say(echoLine(f.echo));
            if (located) say('The approach by the spring is marked.');
            if (clue) say(clue);
            const detour = [null,['Help the courier',signalPost],['Inspect the lift',lift],['Read the notebook',canopy],
                ['Split up with your rival',patrol],['Listen under the boardwalk',lake],['Inspect the freight yard',freight],
                ['Tune the relay',relay],['Look in the water',mirror],['Sit at the overlook',overlook]][city];
            const info = root.JourneyGuide?.crossing(city,destination.replace(/^To /,''),opts.sign&&!located);
            const tracksHere=city===9 && opts.sign && !located;
            if(tracksHere)button('trail','Follow the ranger’s trail',tracks,true);
            button(city===1?'investigate':'inspect',detour[0],detour[1],!tracksHere);
            button('pass',info?.action||shortcuts[city],()=>finish('pass'));
            if (opts.walk) button('walk','Explore on foot',()=>walkRoad(city===1?
                ['Inspect the lamp',()=>signalBox(aligned?signal(f):-1)]:detour));
        }
        dialog.__dismissNarrative = () => {
            if (back) { back(); rememberPosition(); }
            else if (revisit) opts.leave();
            else frame.querySelector('.field-primary')?.focus();
        };
        if (opts.lesson?.length) tryMove();
        else if (revisit) serviceSteps();
        else if (firstCrossing && f.approach) {
            lastAim = f.approach.aim;
            aligned = lastAim === signal(f);
            if(f.approach.move && f.approach.move===opts.technique?.move){
                helper=opts.technique;
                aligned=true;
                if(mon)mon.src=helper.sprite;
            }
            const resume = {map, partner: helper?useTechnique:map, coast, groove, knot: f.echo ? knot : map, signal:()=>signalBox(lastAim),
                help: aligned ? ()=>decide('help') : map, scout: ()=>decide('scout')};
            (resume[f.approach.stage] || map)();
        } else map();
        return dialog;
    }
    expose.panel = panel;
    root.FieldJourney = Object.freeze(expose);
})(globalThis);
