// A single optional point of interest on the location art. Map visits use
// the same dialog, including the saved choice, without moving the story row.
(function(root) {
    'use strict';
    const spots=[[26,61],[62,50],[73,45],[28,55],[46,40],[70,48],[31,55],
        [42,56],[66,51],[30,54],[54,59],[35,45],[61,58],[27,55],[65,32],
        [74,44],[31,58],[66,49],[52,56]];
    function el(parent,tag,css,text) {
        const node=document.createElement(tag);
        node.className=css;
        if(text)node.textContent=text;
        parent.append(node);
        return node;
    }
    function button(parent,key,label,fn) {
        const node=el(parent,'button','',label);
        node.type='button';
        node.dataset.mail=key;
        node.onclick=fn;
        return node;
    }
    function bind(opts) {
        const game=root.NightMail;
        function info(id) {
            const place=game.definition(id);
            if(!place)return null;
            const state=opts.read();
            const entry=state.entries.find(e=>e.id===id);
            return {done:!!entry?.done,label:entry?.done?'Recall · '+place.title:entry?'Continue · '+place.title:game.glimpse(state,id)};
        }
        function pin(host,id,walk) {
            host.replaceChildren();
            const item=info(id);
            if(!item||item.done)return;
            const trigger=button(host,'inspect',item.label,()=>open(id,null,walk));
            trigger.dataset.mailPin=id;
            trigger.style.setProperty('--across',spots[id][0]+'%');
            trigger.style.setProperty('--down',spots[id][1]+'%');
            trigger.setAttribute('aria-haspopup','dialog');
            trigger.setAttribute('aria-label',item.label+' Optional discovery');
            if(root.__reduceGameMotion)trigger.classList.add('still');
        }
        function open(id,after,walk) {
            if(document.querySelector('.mail-scene'))return;
            const place=game.definition(id),where=root.Overworld.places[id];
            if(!place||!where)return;
            const world=root.WorldPresentation;
            const profile=id%2?world?.route((id+1)/2):world?.city(id/2);
            const shell=el(document.body,'div','mail-scene');
            shell.setAttribute('role','dialog');
            shell.setAttribute('aria-modal','true');
            shell.setAttribute('aria-labelledby','mail-name');
            shell.tabIndex=-1;
            const art=el(shell,'img','mail-landscape');
            art.alt='';
            world?.arrangeArt(art,profile);
            const frame=el(shell,'div','mail-page');
            const left=el(frame,'div','mail-window');
            const header=el(left,'div','mail-heading');
            const name=el(header,'div','');
            el(name,'div','mail-place',where.name);
            el(name,'h2','',place.title).id='mail-name';
            button(header,'close','Back',close);
            const diagram=el(left,'div','mail-figure');
            diagram.setAttribute('aria-hidden','true');
            const right=el(frame,'div','mail-reply');
            const copy=el(right,'div','mail-copy');
            copy.setAttribute('aria-live','polite');
            copy.tabIndex=-1;
            const actions=el(right,'div','mail-choices');
            const error=el(right,'div','mail-error');
            error.setAttribute('role','alert');
            const release=root._registerAppDialog?.(shell,close);
            let current=opts.read();
            function close() {
                if(!shell.isConnected)return;
                shell.remove();
                const done=info(id).done;
                release?.({restoreFocus:!after&&!done});
                // Revisiting an earlier map can change the hint at home.
                for(const trigger of document.querySelectorAll('[data-mail-pin]')){
                    const item=info(Number(trigger.dataset.mailPin));
                    if(item.done)trigger.remove();
                    else {
                        trigger.textContent=item.label;
                        trigger.setAttribute('aria-label',trigger.textContent+' Optional discovery');
                    }
                }
                if(after)after();
                else {
                    document.querySelectorAll('.overworld').forEach(node=>node.dispatchEvent(new Event('mailchange')));
                    if(done)document.querySelector(id%2?'.field-road [data-field-action="pass"]':'.story-city-objective')?.focus({preventScroll:true});
                }
            }
            function choose(command) {
                if(!shell.isConnected)return;
                const next=game.move(current,id,command,opts.lead,opts.road(id));
                if(!next)return;
                const failure=opts.commit(current,next);
                if(failure){error.textContent=failure;return;}
                current=next;
                draw();
            }
            function draw() {
                const step=game.view(current,id,opts.lead,opts.road(id));
                if(!step){close();return;}
                actions.replaceChildren();
                error.textContent='';
                // Only trusted, hand-drawn fragments go into the SVG. All dialogue
                // and player names go through textContent.
                diagram.innerHTML='<svg viewBox="0 0 320 110" xmlns="http://www.w3.org/2000/svg">'+step.art+'</svg>';
                if(!root.__reduceGameMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
                    diagram.firstChild.animate?.([{opacity:0.65},{opacity:1}],{duration:190});
                copy.replaceChildren();
                if(opts.sprite){
                    const friend=el(copy,'img','mail-partner');
                    friend.alt='';
                    friend.src=opts.sprite;
                    friend.onerror=()=>friend.remove();
                }
                el(copy,'p','',step.text);
                actions.classList.toggle('paired',step.cols===2);
                if(step.done){
                    const map=opts.map(id);
                    button(actions,'return','Back to '+where.name,close);
                    if(!map.open&&where.kind!=='fork'){
                        if(walk)button(actions,'follow','Follow '+opts.lead+' to a hidden path',()=>{
                            close();
                            walk()?.dispatchEvent(new Event('mailtrail'));
                        });
                        else el(copy,'small','',opts.lead+' can now show you a hidden path.');
                    }
                } else {
                    for(const [key,label] of step.choices){
                        const action=button(actions,key,label,()=>choose(key));
                        if(step.earned?.includes(key)){
                            action.className='mail-earned';
                            action.setAttribute('aria-label',label+' · Unlocked on your journey');
                        }
                    }
                    if(step.path.length)button(actions,'undo','Undo last step',()=>choose(null));
                }
                shell.scrollTop=0;
                copy.focus({preventScroll:true});
            }
            draw();
        }
        return {pin,open,info};
    }
    root.NightMailView={bind};
})(globalThis);
