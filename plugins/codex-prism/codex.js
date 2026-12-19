/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Codex appearance bindings. Adapted 2026-12-03 from Obsidian Prism v1.0.8 by RMvdesi. GPL-3.0-only. */
/* Modified 2026-12-13 for the unofficial Codex port. 1.1.1 motion and native summary detection. */
const html = document.documentElement;
const media = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const rootSelector = '[data-codex-composer-root], form[data-chatgpt-composer]';
const homeHints = '[data-home-feed-composer],[data-home-onboarding-region="composer"],[data-app-shell-active-page="home"]';
const rowSelector = '[data-app-action-sidebar-thread-active="true"]';
const popupSelector = '[role="menu"],[role="listbox"]';
const chatActivity = '[data-live-response-surface],[data-talvt-turn-state],[data-codex-approval-surface],[data-request-input-dismiss]';
const watched = [rootSelector,'[data-composer-surface-variant]',homeHints,rowSelector,popupSelector,
  chatActivity,'[data-summary-panel-variant]','[data-request-input-activity-root]','button[aria-label="Stop" i]','button[aria-label="停止"]','button[aria-label="停止生成"]',
  '[data-sidebar-navigation-root]','[data-app-shell-header-toolbar]','.codex-prism-settings-button','[data-app-shell-main-surface]','[data-thread-scroll-footer]',
  '[data-model-picker-view]','[role="menuitemradio"][aria-checked]','span[role="img"].text-codex-description[aria-label]',
  '[data-prism-context-trigger]','[role="tooltip"]','[data-model-selection-label]','[data-selected-reasoning-effort]'].join(',');
let home = null, card = null, owner = null, stage = null, rig = null, studio = null, layers = [];
let onHomePage = false;
let chatSeat = null;
let lastModel, lastEffort, modelOwner;
let indicator = null, activeRow = null, previousRect = null, indicatorMotion = null;
let gone = false, composing = false, queued = 0, theme = '', quiet = null, boxes = new Set(), previousSettings = null;
const css = document.createElement('style');
css.id = 'codex-prism-appearance';
css.textContent = globalThis.__prismTime.sheet()+prismCSS;
document.head.append(css);
const set = (el, name, value) => { if (el.getAttribute(name)!==value) el.setAttribute(name,value); };
function positionAnchor(el) {
  if (el && getComputedStyle(el).position==='static') el.classList.add('prism-position-anchor');
}
function reduced() {
  return settings.value.motion === 'off' || media.matches || html.dataset.reducedMotion === 'true' ||
    (html.dataset.reducedMotion === undefined && html.dataset.startupReducedMotion==='on');
}
function isDark() { return html.dataset.theme === 'dark' || (!html.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches); }
function visible(el) {
  return !!el && !el.closest('[hidden]') && el.getClientRects().length>0 &&
    (!el.checkVisibility || el.checkVisibility({visibilityProperty:true}));
}
Object.assign(html.dataset,{agCsStyle:'codex',agCsPalette:'obsidian',agCsLightPreset:'crystal',agCsCorners:'balanced',
  agCsPerfMode:'balanced',agCsAccent:'follow',agCsHome:'studio'});
const wallpaper=createPrismWallpaper();
const settings = createPrismSettings(wallpaperOnly => {
  if (gone) return;
  if (wallpaperOnly===true && owner?.isConnected) {
    wallpaper.sync(owner.closest('[data-app-shell-pane-content-viewport],[data-app-shell-main-surface],main'),settings.value,reduced(),!onHomePage);
    previousSettings=settings.value;
  } else reconcile();
}, wallpaper);
const modelPicker = createCodexModelPicker(() => settings.value);
const contextVial = createCodexContextVial(() => settings.value,reduced,ev=>{ if (!reduced()) rig?.notify(ev,{}); });
const streamFade = createCodexStreamFade();
const dynamics=globalThis.__prismTime.springs.SETTLE;
const settle=globalThis.__prismTime.response('SETTLE');
html.style?.setProperty('--p-spring',settle.easing);
html.style?.setProperty('--p-settle',settle.durationMs+'ms');
const workbench=typeof createPrismWorkbench==='function'?createPrismWorkbench({reduced,settle}):null;
globalThis.__agPrismReducedMotion = reduced;
const motion = globalThis.__agMotionEngine;
const effects=globalThis.__prismFX?.mount(reduced);
const micro = motion.bindMicroInteractions(document);
const common = {
  isDestroyed:()=>gone, isDarkTheme:isDark, motionReduced:reduced, getMinFrameGapMs:()=>settings.value.fps==='native'?0:1000/Number(settings.value.fps),
  getAmbientIntensity:()=>settings.value.ambient, getAccentTone:()=>settings.value.accent, canMountRealCanvas:el=>!!el?.isConnected,
  setAttrIfChanged:set, runGuardedMut:fn=>fn()
};
const ripple = globalThis.__agPrismHomeRippleHost.createHomeRippleController({
  ...common,rippleCore:globalThis.__agCsRippleCore,isAllowed:()=>!!home&&!reduced()&&settings.value.ripple&&settings.value.ambient>0,
  isGlowAllowed:()=>!!home&&!reduced()&&settings.value.glow&&settings.value.ambient>0,
  isConvAllowed:()=>!!owner&&!onHomePage&&!reduced()&&settings.value.ambient>0,getConvLevel:()=>settings.value.conversation,
  getConversationRoot:()=>owner?.closest('[data-app-shell-pane-content-viewport],[data-app-shell-main-surface],main'),
  onPointerPressMascot:x=>{ if(stage) rig?.notify('ripple',{x:x-stage.getBoundingClientRect().left}); }
});
const rim = globalThis.__agPrismRimCanvas.createPrismRimCanvasController({
  ...common,getAmbientIntensity:()=>settings.value.rim ? settings.value.ambient : 0,onComposerRimUpdate:info=>rig?.setRimLight(info)
});
const aura = globalThis.__agPrismConvAura.createConvAuraController({
  ...common, rippleCore:globalThis.__agCsRippleCore, extPane:true,
  isHomeRippleEnabled:()=>!!chatSeat,
  isMotionStandardOrUltra:()=>!reduced() && ['standard','ultra'].includes(settings.value.motion),
  getSpectrumMode:()=>{
    const {accent,darkPalette,lightPreset}=settings.value;
    if (accent!=='follow') return accent;
    return (isDark() ? darkPalette==='warm' : lightPreset==='alabaster') ? 'warm' : 'default';
  }
});
const caret = globalThis.__agPrismSmoothCaret.createSmoothCaretController({
  ...common,isEnabled:()=>settings.value.smoothCaret&&!composing&&!reduced(),
  setAttrIfChanged:(el,key,val)=>{ if (key==='data-ag-cs-caret-host') positionAnchor(el); set(el,key,val); }
});
const caretLayout = new ResizeObserver(() => {
  if (settings.value.smoothCaret) caret.bumpMetricsEpoch();
});

function updateHome(next, composer) {
  const wantsStudio = settings.value.home==='studio';
  if (home===next && (!home || (wantsStudio ? studio?.isConnected && studio.nextElementSibling===composer : !studio?.isConnected))) return;
  if (home) {
    ripple.unmount(); home.classList.remove('agy-home'); studio?.remove();
    for (const el of layers) el.removeAttribute('data-prism-home-layer');
    layers=[];
  }
  home=next;
  if (home) {
    positionAnchor(home); home.classList.add('agy-home');
    for (let el=composer.parentElement; el && el!==home && home.contains(el); el=el.parentElement) {
      el.setAttribute('data-prism-home-layer',''); layers.push(el);
    }
    if (wantsStudio) {
      studio ??= createStudio(prismActivity);
      composer.before(studio);
    }
  }
}

function updateComposer(nextOwner,nextCard) {
  const wantsMascot = settings.value.mascot!=='off';
  if (card===nextCard && owner===nextOwner && (!card || (wantsMascot ? stage?.isConnected : !stage))) return false;
  caretLayout.disconnect();
  caret.teardown();
  rig?.dispose(); rig=null; stage?.remove(); stage=null;
  for (const name of ['data-prism-composer','data-ag-cs-prism-box']) card?.removeAttribute(name);
  owner=nextOwner; card=nextCard;
  if (!card) return true;
  caretLayout.observe(card);
  positionAnchor(card);
  card.setAttribute('data-prism-composer',''); set(card,'data-ag-cs-prism-box','1');
  if (!wantsMascot) return true;
  // Mount on the outer input wrapper. The native editor keeps its own children, selection and scroll clipping.
  positionAnchor(owner);
  stage=document.createElement('div'); stage.className='ag-cs-crab ag-cs-dual-stage';
  stage.setAttribute('aria-hidden','true'); owner.append(stage);
  rig=globalThis.__agDualMascotRig.mountDualMascotStage(stage,{mascot:settings.value.mascot,camp:'openai',reducedMotion:reduced()});
  return true;
}

/* Codex Prism · 2026-12-13. Signal a change of context without moving messages
   or native click targets. Never replay on streaming or ordinary reconciliation. */
const accents=new Set();
function stopAccents() {
  for(const a of accents) a.cancel();
  accents.clear();
}
function revealLabel(node,slot) {
  if(!node?.animate || reduced() || document.hidden || settings.value.motion==='subtle') return;
  const opacity=[...accents].some(a=>a.id===slot&&a.effect?.target===node)?getComputedStyle(node).opacity:.65;
  for(const a of accents) if(a.id===slot) { a.cancel(); accents.delete(a); }
  const a=node.animate([{opacity,translate:'0 4px'},{opacity:1,translate:'0 0'}],{id:slot,duration:globalThis.__prismTime.ms.FAST,easing:globalThis.__prismTime.curves.out});
  accents.add(a);
  a.onfinish=a.oncancel=()=>accents.delete(a);
}
function stopGlide() {
  indicatorMotion?.cancel();
  indicatorMotion=null;
}
function updateIndicator() {
  const next=[...document.querySelectorAll(rowSelector)].find(visible) || null;
  if (reduced() && indicatorMotion) stopGlide();
  if (next===activeRow && (!next || indicator?.parentElement===next)) return;
  const oldId=activeRow?.getAttribute('data-app-action-sidebar-thread-id');
  const newId=next?.getAttribute('data-app-action-sidebar-thread-id');
  if (oldId && newId && oldId!==newId && !onHomePage) {
    const heading=owner?.closest('[data-app-shell-main-surface],main')?.querySelector('[data-app-shell-page-header]');
    if (heading && !heading.contains(document.activeElement)) revealLabel(heading,'prism-thread');
  }
  const old=indicator?.isConnected ? indicator.getBoundingClientRect() : previousRect;
  // Sample the in-flight location first. A rapid second switch starts from this point.
  stopGlide();
  indicator?.remove(); activeRow=next; previousRect=null;
  if (!next) return;
  positionAnchor(next);
  indicator ??= document.createElement('span');
  indicator.className='prism-sidebar-indicator'; indicator.setAttribute('aria-hidden','true');
  next.append(indicator);
  previousRect=indicator.getBoundingClientRect();
  if (!old?.height || reduced() || document.hidden) return;
  // Long jumps and sidebar reflows should not send a streak across unrelated rows.
  const distance=Math.abs(old.top-previousRect.top);
  if (distance>Math.max(96,previousRect.height*6) || Math.abs(old.left-previousRect.left)>24 ||
      settings.value.motion==='subtle') {
    indicatorMotion=motion.spring(indicator,[{opacity:.25},{opacity:1}],{slot:'glide',durationMs:globalThis.__prismTime.ms.FAST});
  } else {
    indicatorMotion=motion.glideIndicator(indicator,old,previousRect,dynamics);
  }
}

function reconcile() {
  if (gone) return;
  const mode=isDark()?'dark':'light', silent=reduced(), changed=mode!==theme || silent!==quiet;
  const prefs=settings.value, prefsChanged=prefs!==previousSettings;
  set(html,'data-ag-cs-ambient',String(prefs.ambient));
  set(html,'data-ag-cs-dark-aura',prefs.darkAura); set(html,'data-ag-cs-dark-aura-style',prefs.darkAuraStyle);
  set(html,'data-ag-cs-theme',mode); set(html,'data-ag-cs-motion',silent?'off':prefs.motion);
  set(html,'data-prism-fade-only',silent&&prefs.motion!=='off'?'true':'false');
  set(html,'data-ag-cs-palette',mode==='dark'?prefs.darkPalette:'obsidian');
  set(html,'data-ag-cs-light-preset',prefs.lightPreset); set(html,'data-ag-cs-corners',prefs.corners);
  set(html,'data-ag-cs-accent',prefs.accent); set(html,'data-ag-cs-home',prefs.home);
  set(html,'data-ag-cs-code-font',prefs.codeFont); set(html,'data-ag-cs-ligatures',prefs.ligatures?'1':'0');
  set(html,'data-prism-compact',prefs.compact?'1':'0');
  set(html,'data-prism-model-skin',prefs.modelSkin?'1':'0');
  if (silent || prefs.motion==='subtle') { if (accents.size) stopAccents(); }
  if ((silent && quiet!==true) || (previousSettings?.smoothCaret && !prefs.smoothCaret)) caret.teardown();
  if (prefs.smoothCaret && !silent && (prefsChanged || quiet)) caret.queue(false,false,true);
  previousSettings=prefs;
  theme=mode; quiet=silent;
  const candidates=[...document.querySelectorAll(rootSelector)].filter(visible);
  const inMain=candidates.filter(el=>el.closest('[data-app-shell-main-surface]'));
  const displayed=(inMain.length?inMain:candidates).filter(el=>!el.closest('[role="dialog"],[data-comment-reply-composer]'));
  // Native menus can make the background inert while the open conversation is still visible.
  const nextOwner=displayed.find(el=>!el.closest('[inert],[aria-hidden="true"]')) ||
    (displayed.includes(owner) ? owner : displayed[0]) || null;
  const nextCard=nextOwner?.querySelector('[data-composer-surface-variant]') ||
    nextOwner?.querySelector('[data-composer-body]')?.parentElement || nextOwner;
  const homeComposer=nextOwner && (nextOwner.dataset.composerPlacement==='home' ||
    nextOwner.closest(homeHints) || nextOwner.querySelector('[data-composer-placement="home"]'));
  onHomePage=!!homeComposer;
  wallpaper.sync(nextOwner?.closest('[data-app-shell-pane-content-viewport],[data-app-shell-main-surface],main'),prefs,silent,!onHomePage);
  const nextHome=homeComposer && prefs.home!=='off' ? nextOwner.closest('[data-home-feed-viewport],[data-app-shell-pane-content-viewport],[data-app-shell-main-surface],main') : null;
  const homeChanged=home!==nextHome;
  updateHome(nextHome,nextOwner);
  set(html,'data-ag-prism-mode',home?'home':'chat');
  const newCard=updateComposer(nextOwner,nextCard);
  const main = nextOwner?.closest('[data-app-shell-main-surface],main');
  streamFade.sync(!onHomePage && main,!silent && ['standard','ultra'].includes(prefs.motion));
  const model = nextCard?.querySelector('[data-model-selection-label]')?.dataset.modelSelectionLabel;
  const effort = nextCard?.querySelector('[data-selected-reasoning-effort]')?.dataset.selectedReasoningEffort;
  if (!silent && nextOwner===modelOwner) {
    if (lastModel && model && model!==lastModel) {
      rig?.notify('model-shift',{});
      revealLabel(nextCard?.querySelector('[data-model-selection-label]'),'prism-model');
    }
    if (lastEffort && effort && effort!==lastEffort) rig?.notify('effort-tier',{tier:effort});
  }
  modelOwner=nextOwner; lastModel=model; lastEffort=effort;
  const nextSeat = !onHomePage && prefs.ambient>0 && nextOwner
    ? nextOwner.closest('[data-request-input-activity-root]') ||
      (nextOwner.matches('[data-composer-placement="thread"]') ? nextOwner.closest('[data-app-shell-pane-content-viewport],[data-app-shell-main-surface],main') : null)
    : null;
  if (nextSeat !== chatSeat) {
    aura.unmount();
    chatSeat?.removeAttribute('data-prism-chat-aura');
    chatSeat=nextSeat;
    if (chatSeat) {
      positionAnchor(chatSeat);
      set(chatSeat,'data-prism-chat-aura','');
    }
  }
  if (chatSeat) {
    aura.sync();
    if (changed || prefsChanged) aura.refreshTheme();
  }
  if (newCard || changed || homeChanged || prefsChanged) {
    rig?.setState({mascot:prefs.mascot,camp:'openai',reducedMotion:silent});
    rig?.notify('host-sleep',{sleep:!home});
  }
  if (newCard || homeChanged || changed || prefsChanged) {
    ripple.sync();
    if (changed || prefsChanged) ripple.refreshTheme();
  }
  const menus=new Set([...document.querySelectorAll(popupSelector)].filter(visible));
  const menuChanged=menus.size!==boxes.size || [...menus].some(el=>!boxes.has(el));
  if (menuChanged) {
    for (const el of boxes) if (!menus.has(el)) { el.removeAttribute('data-ag-cs-prism-box'); el.removeAttribute('data-ag-cs-prism-mirror'); }
    for (const el of menus) { positionAnchor(el); set(el,'data-ag-cs-prism-box','1'); set(el,'data-ag-cs-prism-mirror','1'); }
    boxes=menus;
  }
  if (newCard || menuChanged) stage?.toggleAttribute('data-prism-menu-open',!!menus.size);
  if (changed || homeChanged || newCard || menuChanged || prefsChanged) rim.rescanNow();
  const sidebar=[...document.querySelectorAll('[data-sidebar-navigation-root]')].find(node=>{
    if(!visible(node)||node.closest('[aria-hidden="true"]'))return false;
    const rect=node.getBoundingClientRect();
    return rect.width>44&&rect.right>44&&rect.left<innerWidth;
  });
  settings.mount(sidebar);
  modelPicker.sync(prefs.pickerMode);
  contextVial.sync(card);
  updateIndicator();
  workbench?.sync(sidebar,onHomePage?null:nextOwner?.closest('[data-app-shell-pane-content-viewport]')||main||null,activeRow);
}
function schedule() {
  if (!gone && !queued) queued=requestAnimationFrame(() => {
    queued=0;
    reconcile();
  });
}
const watchedAttributes = watched+',[data-app-action-sidebar-thread-row],[data-app-shell-active-page]';
function touchesLayout(nodes) {
  // Every root selector in watched needs at least one attribute. A plain wrapper
  // can still contain an interesting descendant, even in a removed subtree.
  for (let i=0, n=nodes.length; i<n; i++) {
    const node=nodes[i];
    if (node.nodeType!==1) continue;
    // Syntax highlighters replace many class-only leaves in one mutation.
    // The settings button is the sole class-only match in watched.
    if (n>8 && !node.firstElementChild && node.attributes.length===1 &&
        node.hasAttribute('class') && !node.classList.contains('codex-prism-settings-button')) continue;
    if ((node.hasAttributes() && node.matches(watched)) ||
        (node.firstElementChild && node.querySelector(watched))) return true;
  }
  return false;
}
const observer=new MutationObserver(records=>{
  // A pending reconciliation reads the final DOM; no need to classify more
  // records in the same frame. Direct settings updates keep this ticket alive.
  if (gone) return;
  if (workbench?.live) workbench.affected(records);
  if (queued) return;
  if ((stage && !stage.isConnected) || (studio && home && settings.value.home==='studio' && !studio.isConnected)) {
    schedule(); return;
  }
  for (const change of records) {
    if (change.type==='attributes') {
      const {target,attributeName}=change;
      if (workbench?.opened && (attributeName==='data-summary-panel-variant' ||
          ((attributeName==='inert'||attributeName==='hidden')&&
           (target.matches('[data-summary-panel-variant]')||target.querySelector('[data-summary-panel-variant]'))))) {
        workbench.resize();schedule();return;
      }
      if (attributeName==='data-live-response-surface' || attributeName==='data-talvt-turn-state') {
        // Frameworks can reassert the exact same turn state for every token.
        if (change.oldValue===target.getAttribute(attributeName)) continue;
        schedule(); return;
      }
      if (attributeName==='data-app-shell-sidebar-open'||(attributeName==='aria-expanded'&&target.hasAttribute('data-app-shell-sidebar-trigger'))) {schedule();return}
      if (attributeName==='aria-expanded') continue;
      if (target===html || target.matches(watchedAttributes) ||
          (attributeName==='aria-label' && owner?.contains(target)) ||
          ((attributeName==='hidden' || attributeName==='inert') && target.querySelector(rootSelector))) { schedule(); return; }
    } else if(change.target?.localName==='code'&&change.target.parentElement?.localName==='pre') {
      // Highlighted tokens contain no host controls. Skip both added and removed token lists.
      continue;
    } else if (touchesLayout(change.addedNodes) || touchesLayout(change.removedNodes)) { schedule(); return; }
  }
});
observer.observe(html,{subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:['data-theme','data-reduced-motion',
  'data-startup-reduced-motion','data-summary-panel-variant','data-composer-placement','data-app-shell-active-page','data-app-action-sidebar-thread-active',
  'data-app-shell-sidebar-open','aria-expanded','data-model-picker-view','data-model-selected','data-model-selection-label','data-selected-reasoning-effort','data-live-response-surface','data-talvt-turn-state','aria-checked','aria-label','aria-describedby','disabled','aria-disabled','inert','hidden']});
const events=new AbortController();
const listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:events.signal});
function markNativeIcon(e) {
  if (reduced() || (e.type==='pointerover' && (!finePointer.matches || e.pointerType==='touch'))) return;
  const button=e.target?.closest?.('button');
  if (!button || !button.closest('[data-prism-composer],[data-sidebar-navigation-root],[data-turn-disclosure-button],[data-app-shell-sidebar-trigger]')) return;
  const icon=button.querySelector('svg');
  if (icon && !icon.hasAttribute('data-anim-icon')) icon.setAttribute('data-anim-icon','codex');
}
listen(document,'pointerover',markNativeIcon,{capture:true,passive:true});
listen(document,'focusin',markNativeIcon,{capture:true});
listen(document,'click',e=>{
  const button=e.target.closest?.('button,[role="button"]');
  if (!reduced() && button?.closest('[data-chatgpt-copy-code],[data-markdown-text-style="assistant-message"] pre') &&
      /^(copy code|copy|複製(?:程式碼|代碼)?|复制(?:代码)?)$/i.test((button.getAttribute('aria-label') || button.title || button.textContent).trim()))
    rig?.notify('code-copied',{});
},{capture:true,passive:true});
listen(document,'submit',e=>{
  if (owner && (owner.contains(e.target) || e.target.contains(owner)) && !reduced()) {
    rig?.notify('send',{}); if (home) ripple.triggerLiftoffBurst(card?.getBoundingClientRect());
  }
},{capture:true,passive:true});
listen(window,'pointermove',e=>{ if (finePointer.matches && !reduced()) rim.onPointerMove(e); },{capture:true,passive:true});
listen(document,'pointerout',e=>{ if (!e.relatedTarget) rim.onPointerMove({clientX:-9999,clientY:-9999}); },{passive:true});
function windowState() {
  contextVial.wake();
  wallpaper.playback();
  set(html,'data-ag-cs-win-blur',document.hidden || !document.hasFocus() ? '1':'0');
  if (document.hidden || !document.hasFocus()) caret.teardown();
  else caret.queue(false,false,true);
  rim.pauseForOverlay();
  if(document.hidden)streamFade.dispose();
  else {workbench?.defer();workbench?.resize();schedule();}
}
listen(window,'focus',windowState); listen(window,'blur',windowState); listen(document,'visibilitychange',windowState);
listen(window,'resize',()=>{ caret.bumpMetricsEpoch(); rim.invalidateMetrics(); schedule(); });
listen(media,'change',schedule);
const inEditor=el=>el?.closest?.('[data-prism-composer] [contenteditable="true"]');
function refreshCaret(e) {
  if (!settings.value.smoothCaret || reduced() || composing || !(inEditor(e.target) || inEditor(document.activeElement) || e.type==='focusout' && owner?.contains(e.target))) return;
  caret.queue(e.type==='input',false,e.type==='focusin',e.type==='scroll');
}
for (const type of ['focusin','focusout','input','selectionchange','scroll'])
  listen(document,type,refreshCaret,{capture:true,passive:true});
listen(document,'compositionstart',e=>{ if(inEditor(e.target)){ composing=true; caret.teardown(); } },{capture:true});
listen(document,'compositionend',()=>{ composing=false; caret.queue(false,false,true); },{capture:true});
listen(window,'pageshow',e=>{ if (e.persisted) schedule(); });
listen(window,'pagehide',e=>{
  if (e.persisted) return;
  gone=true; observer.disconnect(); events.abort(); cancelAnimationFrame(queued);
  stopGlide(); stopAccents();
  html.style?.removeProperty('--p-spring');html.style?.removeProperty('--p-settle');
  workbench?.dispose();
  streamFade.dispose();
  aura.unmount(); chatSeat?.removeAttribute('data-prism-chat-aura');
  contextVial.dispose(); modelPicker.dispose(); settings.dispose(); wallpaper.dispose(); effects?.();micro.unbind(); caretLayout.disconnect(); caret.teardown(); ripple.unmount(); rim.teardown(); rig?.dispose();
},{once:false});
reconcile();

