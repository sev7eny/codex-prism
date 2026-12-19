/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Codex Prism 1.1.1. Inspired by RMvdesi's Prism Dock, codexFlow and sideStage.
 * Windows desktop implementation, 2026-12-12. GPL-3.0-only.
 * Modified 2026-12-13 for adaptive sizing and interruptible transitions. */
function createPrismWorkbench({reduced,settle}) {
  const doc=document;
  const svgNS='http://www.w3.org/2000/svg';
  const symbols={
    dock:'M4 3.5h16a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V5A1.5 1.5 0 0 1 4 3.5M14 4v16m3-11h1.5M17 12h1.5',
    flow:'M5 3v4m0 4v3a4 4 0 0 0 4 4h2m-1-13h10M10 10h8m-3 8 2 2 4-5',
    gallery:'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm-1 12 5-5 4 4 3-3 6 6M16 8h.3',
    split:'M3 4h7v16H3zm11 0h7v16h-7z',
    close:'m6 6 12 12M6 18 18 6', refresh:'M20 6v5h-5m5 0a8 8 0 1 0-2.2 6',
    add:'M5 12h14M12 5v14', fold:'M5 3h14M8 7l4 4 4-4M8 17l4-4 4 4M5 21h14',
    expand:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
    back:'M3 9h6V3m6 0v6h6M3 15h6v6m12-6h-6v6',
    down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6', jump:'M5 19 19 5m-10 0h10v10',
    check:'m4 12 5 5L20 6',live:'M2 12h5l3-7 4 14 3-7h5',
  };
  function el(name,cls,p,txt) {
    const a=doc.createElement(name);a.className=cls;if(txt!=null)a.textContent=txt;p?.append(a);return a;
  }
  function icon(k) {
    const s=doc.createElementNS(svgNS,'svg'),p=doc.createElementNS(svgNS,'path');
    s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');
    p.setAttribute('d',symbols[k]);s.append(p);return s;
  }
  function btn(p,cls,label,k,fn,caption=false){
    const b=el('button',cls,p);b.type='button';b.title=label;b.setAttribute('aria-label',label);
    if(k)b.append(icon(k));if(caption)el('span','pw-label',b,label);
    b.addEventListener('click',fn);return b;
  }
  const attr=(a,k,v)=>{if(a.getAttribute(k)!==String(v))a.setAttribute(k,String(v))};
  const motionAllowed=()=>!reduced()&&['standard','ultra'].includes(doc.documentElement.dataset.agCsMotion);
  const readWidth=()=>{
    try{
      const saved=Number(localStorage.getItem('codex-prism.dock-width.v1'));
      if(saved>=310&&saved<=560)return saved;
    }catch{}
    return null;
  };
  const storeWidth=()=>{try{localStorage.setItem('codex-prism.dock-width.v1',String(width))}catch{}};
  const safeText=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
  const turnSel='[data-chatgpt-conversation-turn],[data-talvt-turn-state]';
  const disabled='[aria-disabled="true"],[inert],[hidden],[aria-hidden="true"],[data-codex-approval-surface],[data-composer-request-card],[data-prism-composer]';
  const valid=a=>!!a?.isConnected&&!a.closest(disabled)&&a.getClientRects().length&&(!a.checkVisibility||a.checkVisibility({visibilityProperty:true}));
  const getScope=()=>scope?.isConnected?scope:null;
  const tabs=[['flow','執行步驟'],['gallery','圖片畫廊'],['split','對照閱讀']];
  let exiting=null, paneSize=null, scope=null, identity='', title='', section='flow', dock=null, body=null, grip=null, reserved=null,
    tabButtons, refresh, fullBtn, gallery=null, timer=0, sizeRaf=0, width=readWidth(), sizedWidth=0, lifeline=null,
    active=0, second=-1, fullscreen=false, modal=false, dragging=null, snapshots=[], stepEntries=[], undone=[],pinFocus=null;
  const toggle=btn(null,'pw-launch','工作台','dock',()=>dock?close():open(),true);
  toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','prism-workbench');
  const launcher=el('section','pw-entry');
  function sync(sidebar,root,row) {
    const gear=sidebar?.querySelector('.codex-prism-settings-button');
    if(gear){
      if(launcher.parentElement!==sidebar)sidebar.append(launcher);
      if(gear.parentElement!==launcher)launcher.prepend(gear);
      if(toggle.parentElement!==launcher)launcher.append(toggle);
      toggle.classList.remove('pw-inline');
    }else{
      launcher.remove();
      const header=[...doc.querySelectorAll('[data-app-shell-header-toolbar]')].find(valid);
      if(header&&toggle.parentElement!==header){toggle.classList.add('pw-inline');header.prepend(toggle)}
      else if(!header&&toggle.isConnected)toggle.remove();
    }
    // Sidebar visibility changes (e.g. on resize) don't mean a new thread.
    row??=doc.querySelector('[data-app-action-sidebar-thread-active="true"]');
    const key=row?.dataset.appActionSidebarThreadId||'';
    const changed=root!==scope||key!==identity;
    scope=root;identity=key;
    if(changed||dock)title=safeText(row?.querySelector('[data-thread-title]')?.textContent,64);
    if(!dock)return;
    if(!dock.isConnected){close(false);return}
    gallery?.syncMotion();
    if(!changed)trackSummary(scope);
    if(!motionAllowed() && playing.size)for(const a of playing)a.cancel();
    if(changed){
      paneSize?.disconnect();summaries.clear();
      if(scope)paneSize?.observe(scope);
      trackSummary(scope);
      undone=[];stepEntries=[];queueSize();
      if(section==='gallery'){gallery?.dispose();gallery=null;render()}
      else if(section==='flow')refreshFlow(true);
      else renderReader()
    }
  }
  // A gutter is reserved only inside the active chat. Native panels, titlebar and window buttons stay in place.
  function unreserve(){
    reserved?.removeAttribute('data-pw-inset');reserved?.style.removeProperty('--pw-space');reserved=null;
  }
  // Observe all native summary cards in this pane, including hidden cards retained
  // during a thread switch. Only measure visible inline cards in the resize frame.
  const summaries=new Set();
  const summarySelector='[data-summary-panel-variant="summary"]';
  function trackSummary(seat){
    for(const card of summaries){
      if(seat?.contains(card)&&card.matches(summarySelector))continue;
      paneSize?.unobserve(card);summaries.delete(card);queueSize();
    }
    for(const card of seat?.querySelectorAll(summarySelector)??[]){
      if(summaries.has(card))continue;
      summaries.add(card);paneSize?.observe(card);queueSize();
    }
  }
  function summaryWidth(rect){
    if(!rect)return 0;
    let occupied=0;
    for(const card of summaries){
      if(!valid(card)||card.closest('dialog,[role="dialog"],[popover],[data-radix-popper-content-wrapper]'))continue;
      const box=card.getBoundingClientRect();
      if(box.width<120||box.height<=0||box.width>rect.width*.55||box.bottom<=rect.top||box.top>=rect.bottom)continue;
      if(box.left>=rect.left+rect.width*.4&&box.left<rect.right)occupied=Math.max(occupied,Math.ceil(box.width)+20);
    }
    return occupied;
  }
  function resize(){
    if(!dock)return;
    if(dock.querySelector('.prg-viewer[open]'))return;
    const seat=getScope();
    if(reserved&&reserved!==seat)unreserve();
    const rect=seat?.getBoundingClientRect();
    const right=rect?Math.min(innerWidth,rect.right+(reserved?sizedWidth:0)):innerWidth;
    const room=rect?right-Math.max(0,rect.left):0;
    const rail=summaryWidth(rect);
    const split=!!seat&&!fullscreen&&room>=(rail?rail+640+310:800)&&rect.height>390;
    // Defer automatic modal switches until editing ends, including during IME composition.
    if(!split&&!fullscreen&&reserved&&seat?.contains(doc.activeElement)&&
       doc.activeElement.closest('[contenteditable=true],textarea,input'))return;
    // A temporary clamp never overwrites the user's width preference.
    const upper=Math.max(310,Math.min(560,Math.floor(room-(rail?rail+640:560))));
    const preferred=width??Math.min(336,Math.round(room*.23));
    sizedWidth=Math.min(upper,Math.max(310,preferred));
    if(grip.hidden!==(!split||upper<=310))grip.hidden=!split||upper<=310;
    if(split){
      reserved=seat;attr(seat,'data-pw-inset','');
      if(seat.style.getPropertyValue('--pw-space')!==sizedWidth+'px')seat.style.setProperty('--pw-space',sizedWidth+'px');
      dock.style.setProperty('--pw-width',sizedWidth+'px');
      dock.style.setProperty('--pw-right',Math.max(0,innerWidth-right)+'px');
      dock.style.setProperty('--pw-top',Math.max(0,rect.top)+'px');
      dock.style.setProperty('--pw-height',Math.min(rect.height,innerHeight-Math.max(0,rect.top))+'px');
      attr(grip,'aria-valuemax',upper);attr(grip,'aria-valuenow',sizedWidth);
    }else unreserve();
    attr(dock,'data-layout',fullscreen?'full':split?'split':'float');
    const asModal=!split;
    if(asModal!==modal||!dock.open){
      if(dock.open)dock.close();
      modal=asModal;
      if(modal)dock.showModal();else dock.show();
    }
  }
  function queueSize(){if(dock&&!sizeRaf)sizeRaf=requestAnimationFrame(()=>{sizeRaf=0;resize()})}
  function open(){
    if(dock)return;
    finishExit();
    pinFocus=doc.activeElement;
    lifeline=new AbortController();
    const signal=lifeline.signal;
    dock=el('dialog','pw-dock',doc.body);dock.id='prism-workbench';dock.setAttribute('aria-label','Prism 工作台');
    const head=el('div','pw-head',dock);
    const brand=el('div','pw-brand',head);el('i','pw-crystal',brand);el('b','',brand,'Prism');el('span','',brand,'工作台');
    btn(head,'pw-icon pw-min','收起並保留暫存','down',()=>close(true,true));
    refresh=btn(head,'pw-icon pw-refresh','重新整理','refresh',()=>update(true));
    fullBtn=btn(head,'pw-icon pw-full','全視窗','expand',()=>expand());
    btn(head,'pw-icon pw-close','關閉工作台','close',()=>close());
    const nav=el('div','pw-tabs',dock);nav.setAttribute('role','tablist');nav.setAttribute('aria-label','工作台功能');
    tabButtons=tabs.map(([k,t],i)=>{
      const b=btn(nav,'pw-tab',t,k,()=>select(k),true);b.dataset.pwTab=k;b.id='pw-tab-'+k;
      b.setAttribute('role','tab');b.setAttribute('aria-controls','pw-body');
      b.addEventListener('keydown',ev=>{
        const n={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[ev.key];
        if(n==null)return;ev.preventDefault();ev.stopPropagation();select(tabs[n][0]);tabButtons[n].focus();
      });return b;
    });
    body=el('div','pw-body',dock);body.id='pw-body';body.setAttribute('role','tabpanel');
    grip=el('div','pw-handle',dock);grip.dataset.pwHandle='';grip.tabIndex=0;grip.setAttribute('role','separator');
    attr(grip,'aria-orientation','vertical');attr(grip,'aria-label','調整工作台寬度');attr(grip,'aria-valuemin',310);
    grip.addEventListener('pointerdown',ev=>{
      if(grip.hidden||ev.button!==0||!ev.isPrimary)return;
      dock.toggleAttribute('data-pw-dragging',true);
      grip.setPointerCapture(ev.pointerId);dragging=[ev.clientX,sizedWidth];ev.preventDefault();
    });
    grip.addEventListener('pointermove',ev=>{
      if(grip.hidden||!dragging||!grip.hasPointerCapture(ev.pointerId))return;
      width=Math.round(Math.min(+grip.getAttribute('aria-valuemax'),Math.max(310,dragging[1]+dragging[0]-ev.clientX)));queueSize();
    });
    grip.addEventListener('lostpointercapture',()=>{
      if(!dragging)return;
      dragging=null;dock.removeAttribute('data-pw-dragging');
      if(width!==null)storeWidth();
    });
    grip.addEventListener('keydown',ev=>{
      if(grip.hidden||!['ArrowLeft','ArrowRight','End','Home'].includes(ev.key))return;
      ev.preventDefault();ev.stopPropagation();
      const max=+grip.getAttribute('aria-valuemax');
      width=Math.min(max,Math.max(310,ev.key==='Home'?310:ev.key==='End'?max:sizedWidth+(ev.key==='ArrowLeft'?20:-20)));
      resize();storeWidth();
    });
    dock.addEventListener('close',ev=>{if(ev.target!==dock)queueSize()},true);
    dock.addEventListener('cancel',ev=>{if(ev.target===dock){ev.preventDefault();fullscreen?expand():close()}});
    dock.addEventListener('keydown',ev=>{
      if(ev.key==='Escape'&&!ev.defaultPrevented&&!ev.target.closest('.prg-viewer')&&!dock.querySelector('.prg-preview:popover-open')){
        ev.preventDefault();ev.stopPropagation();fullscreen?expand():close();
      }
    });
    window.addEventListener('resize',queueSize,{signal});
    doc.addEventListener('load',e=>{if(section==='gallery'&&e.target?.tagName==='IMG'&&getScope()?.contains(e.target))defer()}, {capture:true,signal});
    doc.addEventListener('click',e=>{if(section==='flow'&&e.target?.closest?.('[data-turn-disclosure-button]'))defer()}, {capture:true,signal});
    paneSize=new ResizeObserver(queueSize);if(scope)paneSize.observe(scope);
    trackSummary(scope);
    doc.addEventListener('focusout',e=>{
      if(e.target.closest?.('[contenteditable=true],textarea,input'))queueSize();
    },{capture:true,signal});
    doc.addEventListener('click',e=>{
      if(e.target.closest?.('[data-thread-summary-panel-toggle]'))queueSize();
    },{capture:true,signal});
    toggle.removeAttribute('data-pw-pins');toggle.title='工作台';
    toggle.setAttribute('aria-expanded','true');
    resize();render();tabButtons[tabs.findIndex(t=>t[0]===section)].focus({preventScroll:true});
  }
  function finishExit(){
    exiting?.remove();exiting=null;
  }
  function dismiss(panel,animate){
    // Release focus, input and the chat inset immediately. Never clone or reopen a closing dialog.
    if(!animate||!panel.isConnected||!motionAllowed()){
      panel.close();panel.remove();return;
    }
    panel.inert=true;
    panel.setAttribute('data-pw-exit','');
    panel.close();
    const transitions=panel.getAnimations().filter(a=>a.transitionProperty==='opacity'||a.transitionProperty==='transform');
    if(!transitions.length){panel.remove();return}
    exiting=panel;
    Promise.allSettled(transitions.map(a=>a.finished)).then(()=>{
      if(exiting===panel)finishExit();
    });
  }
  function close(restore=true,keep=false){
    if(!dock){if(!keep)snapshots=[];return}
    clearTimeout(timer);timer=0;cancelAnimationFrame(sizeRaf);sizeRaf=0;
    paneSize?.disconnect();paneSize=null;summaries.clear();lifeline.abort();gallery?.dispose();gallery=null;unreserve();
    dismiss(dock,restore&&!dragging);dock=null;body=grip=tabButtons=refresh=fullBtn=dragging=null;
    if(!keep){snapshots=[];active=0;second=-1}
    stepEntries=[];undone=[];fullscreen=false;modal=false;
    toggle.toggleAttribute('data-pw-pins',keep&&snapshots.length>0);
    toggle.title=keep&&snapshots.length?'重新開啟工作台 · 已暫存 '+snapshots.length+' 頁':'工作台';
    toggle.setAttribute('aria-expanded','false');
    if(restore)(toggle.isConnected?toggle:pinFocus)?.focus?.({preventScroll:true});pinFocus=null;
  }
  function expand(){
    fullscreen=!fullscreen;resize();
    fullBtn.replaceChildren(icon(fullscreen?'back':'expand'));
    fullBtn.title=fullscreen?'還原工作台':'全視窗';attr(fullBtn,'aria-label',fullBtn.title);
    fullBtn.focus({preventScroll:true});
  }
  const playing=new Set();
  function feedback(node,from){
    if(!motionAllowed())return;
    const previous=node.getAnimations().find(a=>a.id==='pw-feedback');
    if(previous){
      const current=getComputedStyle(node);
      from={transform:current.transform,opacity:current.opacity};
      previous.cancel();
    }
    const a=node.animate([from,{transform:'none',opacity:1}],{
      id:'pw-feedback',duration:settle.durationMs,easing:settle.easing
    });
    playing.add(a);
    a.onfinish=a.oncancel=()=>playing.delete(a);
  }
  function select(k){
    if(k===section)return;
    section=k;render();
    feedback(body,{opacity:.38,transform:'none'});
  }
  function render(){
    gallery?.dispose();gallery=null;body.replaceChildren();stepEntries=[];
    tabButtons.forEach((b,i)=>{const on=section===tabs[i][0];attr(b,'aria-selected',on);b.tabIndex=on?0:-1});
    body.dataset.pwView=section;attr(body,'aria-labelledby','pw-tab-'+section);
    refresh.hidden=section==='split';body.scrollTop=0;
    if(section==='flow')refreshFlow(true);
    if(section==='gallery')gallery=createPrismGallery({panel:body,source:getScope,reduced});
    if(section==='split')renderReader();
  }
  function update(manual=false){
    if(section==='flow')refreshFlow(manual);
    if(section==='gallery'&&(manual||!dock.querySelector('.prg-viewer[open]')))gallery?.refresh();
    if(manual)feedback(refresh.querySelector('svg'),{transform:'rotate(-105deg)'});
  }
  function defer(){
    if(!dock||timer||section==='split'||doc.hidden)return;
    timer=setTimeout(()=>{timer=0;if(dock&&!doc.hidden)update()},globalThis.__prismTime.wait('REFRESH'));
  }
  // Work only through the existing native disclosure controls, and only after a deliberate command.
  function inspect(button){
    const row=button.closest('[data-chatgpt-conversation-turn]')||button.closest(turnSel);
    const run=button.closest('[data-talvt-turn-state]');
    const expanded=button.getAttribute('aria-expanded');
    if(!row||!['true','false'].includes(expanded)||!valid(button))return null;
    const status=run?.getAttribute('data-talvt-turn-state');
    const unsafe='[data-codex-approval-surface],[data-request-input-dismiss],[data-live-response-surface],[data-composer-request-card],[data-turn-finishing="true"],[data-talvt-turn-state]:not([data-talvt-turn-state="completed"])';
    const done=status==='completed'&&!button.disabled&&!button.closest(unsafe)&&!row.querySelector(unsafe)&&
      !run.querySelector(unsafe)&&button.getAttribute('aria-disabled')!=='true';
    const label=safeText(button.innerText||button.getAttribute('aria-label'),130)||'工具步驟';
    return {button,row,label,done,open:expanded==='true'};
  }
  function changeStep(b,open){
    if(!getScope()?.contains(b))return false;
    const item=inspect(b);
    if(!item?.done||item.open===open)return false;
    b.click();return true;
  }
  function jump(a){
    if(!a?.isConnected||!getScope()?.contains(a))return;
    if(modal){if(fullscreen)expand();if(modal)close(false,true)}
    a.scrollIntoView({block:'center',behavior:motionAllowed()?'smooth':'instant'});
    a.focus({preventScroll:true});
  }
  function refreshFlow(force=false){
    const items=Array.from(getScope()?.querySelectorAll('button[data-turn-disclosure-button][aria-expanded]')||[],inspect).filter(Boolean);
    undone=undone.filter(b=>items.some(e=>e.button===b&&e.done&&!e.open));
    if(!force&&body.childElementCount&&items.length===stepEntries.length&&items.every((v,i)=>{
      const p=stepEntries[i];return p.button===v.button&&p.done===v.done&&p.open===v.open&&p.label===v.label
    }))return;
    const current=doc.activeElement,previous=stepEntries.find(e=>e.view===current||e.jump===current);
    const oldTop=body.scrollTop;
    const prev=globalThis.__prismFX.remember(stepEntries,body);
    stepEntries=items;body.replaceChildren();
    if(!items.length){globalThis.__prismFX.reconcileRows(prev,items,body);empty('flow','尚無執行步驟','此對話中已載入的工具步驟會列在這裡。');return}
    const line=el('div','pw-summary',body);
    const targets=items.filter(v=>v.done&&v.open);
    el('b','',line,items.length+' 組步驟');
    if(undone.length){
      btn(line,'pw-action pw-undo','復原折疊','back',()=>{
        const set=undone;undone=[];for(const b of set)changeStep(b,true);defer();
      },true);
    }
    const fold=btn(line,'pw-action pw-fold','折疊已完成','fold',()=>{
      const remembered=targets.filter(v=>changeStep(v.button,false)).map(v=>v.button);
      if(remembered.length)undone=[...new Set(undone.concat(remembered))];
      defer();
    },true);
    fold.disabled=!targets.length;
    el('div','pw-hint',body,'執行中與待審批的項目會保留原狀。');
    const list=el('ol','pw-steps',body);
    for(const item of items){
      const li=el('li','pw-step',list);
      const b=btn(li,'pw-step-main',item.label,item.done?'check':'live',()=>{
        if(!item.done)return jump(item.button);
        changeStep(item.button,item.button.getAttribute('aria-expanded')!=='true');defer();
      });
      item.view=b;
      const text=el('span','pw-step-text',b);el('strong','',text,item.label);el('small','',text,item.done?(item.open?'已展開':'已折疊'):'查看原步驟');
      if(item.done){attr(b,'aria-expanded',item.open);b.append(icon(item.open?'down':'right'))}
      else b.dataset.pwLive='';
      item.jump=btn(li,'pw-icon pw-jump','定位至對話','jump',()=>jump(item.button));
    }
    const focusTarget=previous?items.find(i=>i.button===previous.button)?.[previous.jump===current?'jump':'view']:
      current?.classList.contains('pw-fold')?body.querySelector('.pw-undo'):
      current?.classList.contains('pw-undo')?fold:null;
    if(focusTarget)focusTarget.focus({preventScroll:true});
    body.scrollTop=oldTop;
    globalThis.__prismFX.reconcileRows(prev,items,body);
  }
  function empty(k,t,info){
    const box=el('div','pw-empty',body);box.append(icon(k));el('strong','',box,t);el('p','',box,info);globalThis.__prismFX.group(box.children);
  }
  // Reading panes consist of bounded inert strings. Never clone a live form, a tool or a link.
  function capture(){
    const root=getScope();if(!root)return null;
    const nodes=root.querySelectorAll('[data-user-message-bubble],[data-markdown-text-style="assistant-message"]');
    const rows=[];let remaining=90000,cut=false;
    for(let i=nodes.length-1;i>=0;i--){
      const node=nodes[i];
      if(!valid(node)||node.closest('form,dialog,[data-turn-activity-window],[data-codex-approval-surface],[contenteditable=true],[data-request-input-dismiss]')||
        node.parentElement.closest('[data-user-message-bubble],[data-markdown-text-style="assistant-message"]'))continue;
      const value=(node.innerText||'').trim();if(!value)continue;
      if(remaining<=0||rows.length>=100){cut=true;break}
      const text=value.slice(0,remaining);if(text.length<value.length)cut=true;
      rows.push({user:node.hasAttribute('data-user-message-bubble'),text});remaining-=text.length;
    }
    if(!rows.length)return null;
    return {rows:rows.reverse(),title:title||safeText(rows[0].text,36)||'目前對話',id:identity,cut};
  }
  function renderReader(){
    const keepFocus=body.contains(doc.activeElement);
    body.replaceChildren();
    const line=el('div','pw-summary',body);
    const count=el('b','',line,'對照閱讀');
    if(snapshots.length)count.textContent='已暫存 '+snapshots.length+' / 8';
    const pin=btn(line,'pw-action pw-save','暫存目前對話','add',()=>{
      const entry=capture();
      if(!entry){globalThis.__prismFX.notice(hint,'此頁尚無可暫存的對話文字。');return}
      snapshots.push(entry);active=snapshots.length-1;second=-1;renderReader();
    },true);
    pin.disabled=!getScope()||snapshots.length>=8;
    const hint=el('div','pw-hint',body,'暫存僅限本視窗。按 ⌄ 收起可切換對話，按 × 清空。');
    hint.setAttribute('role','status');
    if(!snapshots.length){if(keepFocus)pin.focus({preventScroll:true});empty('split','並排閱讀兩段對話','暫存已載入的對話純文字，再從側邊欄開啟另一段對話。');return}
    const strip=el('div','pw-strip',body);
    snapshots.forEach((item,i)=>{
      const b=btn(strip,'pw-chip',item.title,null,()=>{
        if(i===second)second=active;
        active=i;renderReader();
      },true);
      b.setAttribute('aria-pressed',String(active===i));b.dataset.pwPin=String(i);
      if(i===active&&keepFocus)b.focus({preventScroll:true});
      if(i===active)requestAnimationFrame(()=>{if(b.isConnected)strip.scrollLeft=b.offsetLeft-6});
    });
    const menus=el('div','pw-summary pw-reader-actions',body);
    if(snapshots.length>1){
      const partner=el('select','pw-pair',menus);attr(partner,'aria-label','第二個對照分頁');
      partner.add(new Option('單頁閱讀','-1'));
      snapshots.forEach((item,i)=>{if(i!==active)partner.add(new Option('對照 · '+item.title,String(i)))});
      partner.value=String(second);partner.onchange=()=>{second=Number(partner.value);renderReader();if(second>=0&&!fullscreen)expand()};
    }
    const selected=snapshots[active];
    if(identity&&selected.id===identity){
      btn(menus,'pw-icon pw-update-pin','更新這份暫存','refresh',()=>{
        const item=capture();if(item&&item.id===selected.id){snapshots[active]=item;renderReader()}
        else globalThis.__prismFX.notice(hint,'目前無法更新，已保留原內容。');
      });
    }
    btn(menus,'pw-action pw-remove','移除本頁','close',()=>{
      snapshots.splice(active,1);active=Math.max(0,Math.min(active,snapshots.length-1));second=-1;renderReader();
    },true);
    const pages=el('div','pw-pages',body);
    for(const i of [active,second]){
      const entry=snapshots[i];if(!entry)continue;
      const part=el('section','pw-reading',pages);part.tabIndex=0;attr(part,'aria-label',entry.title);
      el('h3','',part,entry.title);
      if(entry.cut)el('small','pw-hint',part,'內容較長，僅保留最近 100 則與最多 90,000 字。');
      for(const row of entry.rows){
        const cell=el('div','pw-message',part);cell.dataset.speaker=row.user?'user':'assistant';
        el('span','',cell,row.user?'你':'Codex');el('p','',cell,row.text);
      }
    }
  }
  function affected(records){
    if(!dock||!getScope()||section==='split'||timer||doc.hidden)return;
    const selector=section==='gallery'?'img':'[data-turn-disclosure-button],[data-codex-approval-surface],[data-composer-request-card],[data-request-input-dismiss]';
    for(const r of records){
      if(!scope.contains(r.target)||r.target.closest?.('pre,code,form,[contenteditable=true]'))continue;
      if(r.type==='attributes'){
        if(['aria-expanded','data-talvt-turn-state','data-live-response-surface','hidden','disabled','aria-disabled'].includes(r.attributeName)&&r.oldValue!==r.target.getAttribute(r.attributeName)){
          defer();return;
        }
      }else{
        for(const list of [r.addedNodes,r.removedNodes])for(let i=0;i<list.length;i++){
          const a=list[i];if(a.nodeType===1&&(a.matches(selector)||a.firstElementChild&&a.querySelector(selector))){defer();return}
        }
      }
    }
  }
  return {sync,defer,affected,resize:queueSize,
    get live(){return !!dock&&section!=='split'},
    get opened(){return !!dock},
    dispose(){finishExit();close(false);launcher.remove();toggle.remove();scope=null}
  };
}
