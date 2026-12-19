/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Prism 1.1.3 · interaction layer. Never intercept clicks, input or host shortcuts. */
globalThis.__prismFX=(()=>{
 const T=globalThis.__prismTime,{ms,curves}=T,html=document.documentElement;
 const quiet=()=>globalThis.__agPrismReducedMotion?.()||html.dataset.agCsMotion==='off';
 const minimal=()=>quiet()||html.dataset.agCsMotion==='subtle';
 const running=new Set(),channels=new WeakMap();
 function run(el,frames,feel,slot,options={}){
  if(!el?.animate||!el.isConnected||document.hidden)return;
  let lanes=channels.get(el);
  if(!lanes)channels.set(el,lanes=new Map());
  const previous=lanes.get(slot);
  if(previous)previous.cancel();
  const reduced=minimal();
  if(reduced){
   if(html.dataset.prismFadeOnly!=='true'&&quiet())return;
   if(!frames.some(f=>f.opacity!=null&&f.opacity!==1))return;
   frames=frames.map(f=>({opacity:f.opacity??1}));feel='FAST';options={};
  }
  const solution=T.springs[feel]?T.response(feel):{durationMs:ms[feel],easing:curves.out};
  const a=el.animate(frames,{id:'prism-'+slot,fill:'backwards',duration:solution.durationMs,easing:solution.easing,...options});
  lanes.set(slot,a);running.add(a);
  const done=()=>{running.delete(a);if(lanes.get(slot)===a)lanes.delete(slot)};
  a.finished.then(done,done);return a
 }
 const tracking=new WeakMap();
 // Sample the previous physical solution for position and velocity on reversal.
 function target(el,slot,start,end,feel,make,opts={}){
  let map=tracking.get(el);if(!map)tracking.set(el,map=new Map());
  const last=map.get(slot);let v=0;
  if(last?.a.playState==='running'){
   const t=(last.a.currentTime||0)/last.a.effect.getTiming().duration;
   const pos=p=>last.from+(last.to-last.from)*last.model.solveAt(Math.max(0,p)*last.model.durationMs/1000);
   start=pos(t);v=(pos(t+.001)-pos(t))*1e6/last.model.durationMs;
  }
  if(Math.abs(end-start)<.0001){last?.a.cancel();return}
  const model=v?T.solve(feel,Math.round(v/(end-start)*10)/10):T.response(feel);
  const a=run(el,[make(start),make(end)],feel,slot,{duration:model.durationMs,easing:model.easing,...opts});
  if(a)map.set(slot,{a,model,from:start,to:end});
  return a
 }
 const control='button,a[href],[role=button],[role=menuitem],[role=option],[data-app-action-sidebar-thread-row],summary';
 // Only remember visible Prism rows, keyed by native disclosure identity, never clone host DOM.
 function remember(entries,body){
  if(!body?.isConnected||minimal()||!entries.length)return;
  const list=body.querySelector('.pw-steps');if(!list)return;
  const area=body.getBoundingClientRect(),rows=new Map();
  for(const e of entries){
    const el=e.view?.parentElement;if(!el?.isConnected)continue;
    const rect=el.getBoundingClientRect();
    if(rect.bottom<area.top||rect.top>area.bottom)continue;
    rows.set(e.button,{top:rect.top,open:e.open,done:e.done,label:e.label,rect,el});
    if(rows.size>=40)break
  }
  return {rows,count:entries.length}
 }
 function group(children,delay=ms.STAGGER){
   if(!children)return;
   Array.from(children).slice(0,60).forEach((el,i)=>run(el,[{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],'APPEAR','appear',{delay:Math.min(i,9)*delay}))
 }
 function reconcileRows(prev,entries,body){
   if(!body?.isConnected)return;
   if(!prev){group(body.querySelectorAll('.pw-step'));return}
   const {rows,count}=prev;
   const visible=body.getBoundingClientRect(),measured=[];
   for(const e of entries){
    const row=e.view.parentElement,r=row.getBoundingClientRect();
    if(r.bottom>=visible.top&&r.top<=visible.bottom)measured.push({e,row,r});
    if(r.top>visible.bottom)break
   }
   const still=new Set(entries.map(e=>e.button));
   for(const [button,old] of rows){
    if(still.has(button))continue;
    const exit=document.createElement('div');
    exit.className='prism-echo pm-gone';exit.inert=true;exit.setAttribute('aria-hidden','true');
    const mark=old.el.querySelector('svg');if(mark)exit.append(mark.cloneNode(true));
    const line=old.el.querySelector('.pw-step-text');if(line)exit.append(line.cloneNode(true));else exit.textContent=old.label;
    const dock=body.parentElement,rect=dock.getBoundingClientRect();
    Object.assign(exit.style,{top:Math.round(old.top-rect.top)+'px',left:Math.round(old.rect.left-rect.left)+'px',width:old.rect.width+'px',height:old.rect.height+'px'});
    dock.append(exit);
    const a=run(exit,[{opacity:1,translate:'0 0'},{opacity:0,translate:'-18px 0'}],'VANISH','depart',{fill:'both'});
    if(a)a.finished.then(()=>exit.remove(),()=>exit.remove());else exit.remove()
   }
   let added=0;
   for(const {e,row,r} of measured){
    const old=rows.get(e.button);
    if(!old){run(row,[{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],'APPEAR','new',{delay:ms.SWITCH+Math.min(added++,9)*ms.STAGGER});continue}
    const dy=Math.round(old.top-r.top);
    if(dy)run(row,[{translate:'0 '+dy+'px'},{translate:'0 0'}],'SETTLE','reflow',{delay:entries.length<count?ms.SWITCH:0});
    if(!old.done&&e.done)check(e.view.querySelector('svg'));
    if(e.done&&(old.open!==e.open||!old.done)){
     const status=e.view.querySelector('small');
     swap(status,old.done?(old.open?'已展開':'已折疊'):'查看原步驟',status.textContent);
     run(e.view.lastElementChild,[{rotate:e.open?'-90deg':'90deg'},{rotate:'0deg'}],'FAST','arrow')
    }
   }
   const label=body.querySelector('.pw-summary b');if(count!==entries.length&&label)swap(label,count+' 組步驟',label.textContent,true)
 }
 function check(svg){
   const path=svg?.querySelector('path');if(!path)return;
   const length=path.getTotalLength();
   run(path,[{strokeDasharray:String(length),strokeDashoffset:String(length),opacity:0},{strokeDasharray:String(length),strokeDashoffset:'0',opacity:1}],'CHECK','check');
   run(svg,[{scale:'.84'},{scale:'1'}],'POP','confirm')
 }
 function swap(el,before,after,numeric=false){
   if(!el||!before||before===after||!el.isConnected)return;
   const dir=numeric&&parseFloat(before)>parseFloat(after)?-1:1;
   
   const rect=el.getBoundingClientRect();if(!rect.width)return;
   const old=document.createElement('span');old.inert=true;old.className='prism-echo pm-old';old.setAttribute('aria-hidden','true');
   old.textContent=before;
   const root=el.closest('.pw-dock,dialog[open]')||document.body,box=root.getBoundingClientRect();
   const cs=getComputedStyle(el);
   Object.assign(old.style,{font:cs.font,color:cs.color,textAlign:cs.textAlign,width:Math.ceil(rect.width)+'px',left:Math.round(rect.x-box.x)+'px',top:Math.round(rect.y-box.y)+'px'});
   if(root===document.body)old.style.position='fixed';
   root.append(old);
   const a=run(old,[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 '+(-dir*18)+'px',offset:.7},{opacity:0,translate:'0 '+(-dir*18)+'px'}],'FAST','old',{fill:'both'});
   if(a)a.finished.then(()=>old.remove(),()=>old.remove());else old.remove();
   run(el,[{opacity:0,translate:'0 '+(dir*18)+'px'},{opacity:0,translate:'0 '+(dir*18)+'px',offset:.24},{opacity:1,translate:'0 0'}],'FAST','new-text')
 }

 function notice(node,text){
   if(!node)return;node.textContent=text;
   run(node,[{opacity:0,translate:'12px 0'},{opacity:1,translate:'0 0'}],'APPEAR','notice')
 }
 const pendingNumbers=new Map();let lastBatch=-Infinity;
 function update(el,value){
   const old=el.textContent;
   if(old===value)return;
   el.textContent=value;
   if(!old||!el.isConnected)return;
   if(!pendingNumbers.size)requestAnimationFrame(flushNumbers);
   if(!pendingNumbers.has(el))pendingNumbers.set(el,old)
 }
 function flushNumbers(now){
   const rapid=now-lastBatch<ms.FAST;lastBatch=now;
   if(rapid){pendingNumbers.clear();return}
   // Hundreds of state changes in one frame produce one visual update per field.
   for(const [el,old] of pendingNumbers){
     const value=el.textContent;
     if(!el.isConnected||old===value)continue;
     const dir=parseFloat(old)>parseFloat(value)?-1:1;
     const host=el.parentElement;
     const slot=el.classList.contains('prism-model-count')?'total':'percent';
     if(minimal()){run(el,[{opacity:0},{opacity:1}],'FAST',slot);continue}
     host.setAttribute('data-pm-'+slot,old);
     const a=run(host,[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 '+(-dir*12)+'px'}],'FAST',slot,{pseudoElement:slot==='total'?'::before':'::after'});
     const end=()=>{if(!channels.get(host)?.has(slot))host.removeAttribute('data-pm-'+slot)};
     if(a)a.finished.then(end,end);else end();
     run(el,[{opacity:0,translate:'0 '+(dir*12)+'px'},{opacity:1,translate:'0 0'}],'FAST',slot)
   }
   pendingNumbers.clear()
 }


 function error(node,text,field){
   node.textContent=text;
   run(field||node,[0,-4,4,-4,4,0].map(x=>({translate:x+'px 0',opacity:1})),'ERROR','invalid',{easing:curves.linear});
   run(node,[{opacity:0},{opacity:1}],'FAST','explain')
 }

 function mount(reduced){
  const life=new AbortController(),on=(type,fn)=>document.addEventListener(type,fn,{capture:true,passive:true,signal:life.signal});
  function hit(n){
   if(!(n instanceof Element))return;
   const el=n.closest(control);
   if(el&&!el.closest('[contenteditable=true],pre,[aria-disabled=true],:disabled,[inert],.prism-echo,[data-user-message-bubble]')&&!el.matches('[data-turn-disclosure-button]')&&el.closest('[data-sidebar-navigation-root],[data-app-shell-page-header],[data-prism-composer],.pw-dock,.prg-viewer,.prism-studio,#codex-prism-settings,[role=menu],[role=listbox],.codex-prism-settings-button,.pw-launch,[data-thread-summary-panel-toggle]'))return el
  }
  let pressed;
  function hover(el,inward,switching=false){
   if(!el||quiet()||el.matches('summary,.prism-scenes button')||(!inward&&!el.hasAttribute('data-pm-hover')))return;
   if(inward&&getComputedStyle(el).position==='static')el.dataset.pmRelative='';
   el.setAttribute('data-pm-hover',inward?'on':'out');
   const a=target(el,'hover',inward?0:1,inward?1:0,inward?'HOVER_IN':switching?'HOVER_SWITCH':'HOVER_OUT',opacity=>({opacity}),{pseudoElement:'::after',...(switching?{duration:ms.SWITCH}:{})});
   if(!inward){
    const clear=()=>{if(el.dataset.pmHover==='out'&&!channels.get(el)?.has('hover')){el.removeAttribute('data-pm-hover');delete el.dataset.pmRelative}};
    if(a)a.finished.then(clear,clear);else clear();
   }
  }
  on('pointerover',e=>{if(e.pointerType==='touch')return;const el=hit(e.target);if(el!==hit(e.relatedTarget))hover(el,true)});
  on('pointerout',e=>{const el=hit(e.target),next=hit(e.relatedTarget);if(el!==next)hover(el,false,!!next)});
  function up(){
   if(!pressed)return;const el=pressed;pressed=null;
   el.removeAttribute('data-pm-down');
   if(!minimal())target(el,'press',.97,1,'SETTLE',scale=>({scale:String(scale)}))
  }
  // Preserve native press targets, including a row's timestamp and padding.
  const fixedTarget='[data-app-action-sidebar-thread-row],[data-pw-handle],[data-no-press-spring],[class~="group/user-message"] .turn-action-controls,[data-testid="conversation-row-sidebar"],[data-testid="model-selector-trigger"],[data-testid="permissions-selector-trigger"],[data-testid="input-send-button"],[data-testid="send-button"],[data-testid="input-cancel-button"],[data-testid="stop-button"]';
  function down(el){
   if(!el||minimal()||el===pressed||el.matches('a[href]')||el.closest(fixedTarget))return;
   up();pressed=el;channels.get(el)?.get('press')?.cancel();el.setAttribute('data-pm-down','')
  }
  on('pointerdown',e=>{if(e.button===0)down(hit(e.target))});
  on('keydown',e=>{if(!e.repeat&&(e.key===' '||e.key==='Enter'))down(hit(e.target))});
  on('keyup',e=>{if(e.key===' '||e.key==='Enter')up()});
  for(const event of ['pointerup','pointercancel','dragstart'])on(event,up);
  window.addEventListener('blur',up,{signal:life.signal});

  function noteTrigger(e){
   const node=e.target.closest?.('[aria-haspopup],[data-composer-model-picker] button,.prg-thumb,.codex-prism-settings-button');
   if(!node)return;
   const a=node.getBoundingClientRect();
   const x=a.x+a.width/2,y=a.y+a.height/2;
   html.style.setProperty('--pm-origin',(x<innerWidth/3?'10%':x>innerWidth*2/3?'90%':'50%')+' '+(y<innerHeight/2?'0%':'100%'));
  }
  on('click',noteTrigger);

  function drop(e){
   const card=e.target.closest?.('[data-prism-composer]');
   if(!card||minimal())return;
   if(e.type==='dragenter'&&!card.contains(e.relatedTarget)){
     card.dataset.pmLift='';target(card,'attach',1,1.012,'LIFT',scale=>({scale:String(scale)}))
   }else if(e.type==='drop'||(e.type==='dragleave'&&!card.contains(e.relatedTarget))){
     delete card.dataset.pmLift;target(card,'attach',1.012,1,e.type==='drop'?'SETTLE':'SINK',scale=>({scale:String(scale)}));
     const add=card.querySelector('button');
     if(e.type==='drop')run(add,[{scale:'.90'},{scale:'1'}],'POP','accept');
   }
  }
  for(const type of ['dragenter','dragleave','drop'])on(type,drop);

  on('focusin',e=>{
   const el=hit(e.target);
   if(el?.matches('button:focus-visible:not(.prism-studio-toggle,.prism-scenes button)')&&el.closest('.pw-dock,#codex-prism-settings,.prism-studio')){
    run(el,[{opacity:.65,scale:'1.08'},{opacity:0,scale:'1'}],'SETTLE','focus',{pseudoElement:'::before'})
   }
  });
  const scrollers=new WeakMap();
  function scroll(el,near=false){
   if(!el?.matches?.('.pw-body,.prism-settings-scroll')||!el.isConnected)return;
   const root=el.parentElement;if(!root.matches('.pw-dock,#codex-prism-settings'))return;
   root.toggleAttribute('data-pm-scrolled',el.scrollTop>0);
   let s=scrollers.get(el);
   if(!s){
    const bar=document.createElement('i');bar.className='pm-scroll';bar.setAttribute('aria-hidden','true');
    root.append(bar);el.classList.add('pm-scrollable');
    s={bar};scrollers.set(el,s)
   }
   if(el.scrollHeight<=el.clientHeight){s.bar.removeAttribute('data-show');return}
   const h=Math.max(28,Math.round(el.clientHeight**2/el.scrollHeight));
   const y=el.offsetTop+Math.round(el.scrollTop/(el.scrollHeight-el.clientHeight)*(el.clientHeight-h));
   const style=s.bar.style;
   if(s.h!==h){style.height=h+'px';s.h=h}
   if(s.y!==y){style.transform='translateY('+y+'px)';s.y=y}
   if(!s.bar.hasAttribute('data-show')){s.bar.offsetHeight;s.bar.setAttribute('data-show','')}
   clearTimeout(s.timer);s.timer=setTimeout(()=>s.bar.removeAttribute('data-show'),T.wait('SCROLL_HIDE'))
  }
  on('scroll',e=>scroll(e.target));
  on('pointermove',e=>{
   const el=e.target.closest?.('.pw-body,.prism-settings-scroll');
   if(el&&Math.abs(el.getBoundingClientRect().right-e.clientX)<16)scroll(el,true)
  });
  on('click',e=>{
    const el=e.target.closest?.('#codex-prism-settings summary');
    if(el&&!el.parentElement.open)group(Array.from(el.parentElement.children).slice(1));
  });
  on('dragend',()=>document.querySelectorAll('[data-pm-lift]').forEach(n=>delete n.dataset.pmLift));
  /* hooks */
  const stop=()=>{pendingNumbers.clear();for(const a of running)a.cancel();running.clear()};
  const changes=new MutationObserver(()=>{if(quiet()){up();stop();document.querySelectorAll('[data-pm-hover],[data-pm-lift]').forEach(n=>{delete n.dataset.pmHover;delete n.dataset.pmRelative;delete n.dataset.pmLift})}});
  changes.observe(html,{attributes:true,attributeFilter:['data-ag-cs-motion']});
  return ()=>{life.abort();changes.disconnect();up();stop();document.querySelectorAll('[data-pm-hover],[data-pm-lift]').forEach(n=>{delete n.dataset.pmHover;delete n.dataset.pmRelative;delete n.dataset.pmLift})}
 }
 return {mount,run,target,error,minimal,notice,update,group,remember,reconcileRows,check,swap}
})();
