/* Codex DOM adapter for the Obsidian Prism periodic table and keyboard, 2026-12-03. GPL-3.0-only. */
function createCodexModelPicker(getPrefs) {
  const locale = document.documentElement.lang && !/^en\b/i.test(document.documentElement.lang)
    ? document.documentElement.lang : navigator.language;
  const strings = globalThis.__agCsLocales.getUiStrings(locale);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.setAttribute('role','menuitem');
  toggle.dataset.prismPickerEntry = '';
  toggle.setAttribute('aria-haspopup','dialog');
  toggle.setAttribute('aria-expanded','false');
  let host, panel, view, renderer, observer, canvas, state, rows = [], modelPage = 0;
  let previousPage, nextPage, pageCount, events;

  const radioSelector = '[role="menuitemradio"]';
  const locked = row => row.matches(':disabled,[aria-disabled="true"],[data-disabled]:not([data-disabled="false"])')
    || !!row.getAttribute('aria-describedby');
  function modelRows(container, selector = radioSelector) {
    if (!container) return [];
    return [...container.querySelectorAll(selector)].filter(row =>
      !row.closest('[hidden],[inert],[aria-hidden="true"]') && row.getClientRects().length > 0);
  }
  function bind(next, mode) {
    if (next !== host || (panel && panel.dataset.preference !== mode)) close(false);
    host = next;
    if (!host) { toggle.remove(); return; }
    const keyboardText=/^zh/i.test(locale) ? (/hant|tw|hk|mo/i.test(locale)?'3D 鍵盤':'3D 键盘') : '3D keyboard';
    toggle.textContent = mode === 'keyboard3d' ? strings.optPeriodic3d || keyboardText
      : strings.setPeriodicPickerTitle || 'Periodic model picker';
    if (toggle.parentElement !== host) host.append(toggle);
  }
  function close(focus = true) {
    if (!panel) return;
    events.abort();
    observer?.disconnect();
    renderer?.dispose();
    view?.destroy();
    panel.remove();
    toggle.setAttribute('aria-expanded','false');
    panel = view = renderer = canvas = state = observer = null;
    rows = [];
    if (focus && toggle.isConnected) toggle.focus({preventScroll:true});
  }
  function choose(index) {
    const row = rows[index];
    if (!row || !host?.contains(row) || locked(row)) return;
    close(false);
    row.click();
  }
  function chooseElement(z, effort) {
    const entry = state?.availableByZ.get(z);
    const option = entry?.levels.find(level=>level.effort===effort)?.option || entry?.defaultOption;
    if (option) choose(option.rowIndex);
  }
  function chooseAux(index) {
    const model = state?.effectiveAuxAll[index];
    if (model) choose(model.rowIndex);
  }
  function syncView() {
    if (!panel) return;
    state.profile = globalThis.__agPeriodic2dStyle.resolvePrismThemeProfile(document,window);
    const silent = globalThis.__agPrismReducedMotion();
    state.motionTier = silent ? 'off' : getPrefs().motion;
    state.compactTier = innerWidth < 460 ? 'xs' : innerWidth < 760 ? 'narrow' : 'wide';
    state.shortViewport = innerHeight < 540;
    view.sync(state);
    if (!renderer) return;
    const options = state.effectiveAuxAll;
    const hovered = state.hoveredAuxIndex ?? state.selectedAuxIndex;
    const model = options[hovered];
    const z = state.hoveredZ ?? (state.hoveredAuxIndex===null ? state.selectedZ : null);
    const element = globalThis.__agPeriodicModelCatalog.SLOT_BY_Z.get(z);
    const entry = state.availableByZ.get(z);
    const title = entry?.baseName || element?.name || model?.title || 'Codex';
    renderer.setState({
      themeProfile:state.profile, availableByZ:state.availableByZ, selectedZ:state.selectedZ, hoveredZ:state.hoveredZ,
      auxModels:options.slice(modelPage*6, modelPage*6+6), auxPage:modelPage, auxPageCount:Math.max(1,Math.ceil(options.length/6)),
      selectedAuxIndex:pageIndex(state.selectedAuxIndex), hoveredAuxIndex:pageIndex(state.hoveredAuxIndex),
      targetFps:getPrefs().fps, motionLevel:state.motionTier, reducedMotion:silent,
      deckInfo:{title,lang:state.lang,isAuxModel:!element,isAvailable:element ? !!entry : !!model?.available,
        badgeText:element?.symbol || model?.badgeCode || 'CX', symbol:element?.symbol || '',
        subtitle:element?.mass ? element.mass+' u' : model?.nativeDescription || '',
        levels:entry?.levels.map(l=>({effort:l.effort,label:l.label,active:l.option.rowIndex===state.chosen})) || []}
    });
    previousPage.disabled = modelPage === 0;
    nextPage.disabled = (modelPage+1)*6 >= options.length;
    pageCount.textContent = (modelPage+1)+' / '+Math.max(1,Math.ceil(options.length/6));
  }
  function pageIndex(index) {
    return index !== null && Math.floor(index/6) === modelPage ? index%6 : null;
  }
  function hover(z, aux) {
    if (!state || (state.hoveredZ === z && state.hoveredAuxIndex === aux)) return;
    state.hoveredZ = z; state.hoveredAuxIndex = aux; syncView();
  }
  function turnPage(delta) {
    modelPage = Math.max(0,Math.min(Math.ceil(state.effectiveAuxAll.length/6)-1,modelPage+delta));
    state.hoveredAuxIndex = null; state.hoveredZ = null; syncView();
  }
  function mountKeyboard() {
    loadKeyboard();
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    panel.prepend(canvas);
    renderer = globalThis.__agPrismKeyboard3D.createKeyboard3DRenderer({
      canvas,doc:document,root:window,slots:globalThis.__agPeriodicModelCatalog.ELEMENTS_90,
      auxModels:state.effectiveAuxAll.slice(modelPage*6,modelPage*6+6),stageMode:'drawer',
      reducedMotion:globalThis.__agPrismReducedMotion(),motionLevel:getPrefs().motion,targetFps:getPrefs().fps
    });
    panel.dataset.renderer = renderer.getRendererMode();
    const nav = document.createElement('div');
    nav.className = 'prism-keyboard-pages';
    previousPage=document.createElement('button'); nextPage=document.createElement('button');
    previousPage.type=nextPage.type='button'; previousPage.textContent='‹'; nextPage.textContent='›';
    previousPage.setAttribute('aria-label',/^zh/i.test(locale)?'上一頁':'Previous page');
    nextPage.setAttribute('aria-label',/^zh/i.test(locale)?'下一頁':'Next page');
    previousPage.onclick=()=>turnPage(-1); nextPage.onclick=()=>turnPage(1);
    pageCount=document.createElement('span'); nav.append(previousPage,pageCount,nextPage);
    nav.hidden=state.effectiveAuxAll.length<=6; panel.append(nav);
    let drag = null;
    const alignCanvas = () => renderer.syncCanvasBounds(canvas.getBoundingClientRect());
    canvas.onpointerenter = alignCanvas;
    canvas.onpointerdown = e => {
      if (e.button!==0) return;
      alignCanvas();
      drag={x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,moved:false};
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = e => {
      if (drag && (drag.moved || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)) {
        drag.moved = true;
        renderer.dragChassisOrbitDelta((e.clientY-drag.py)*.005,(e.clientX-drag.px)*.005);
        drag.px=e.clientX; drag.py=e.clientY; return;
      }
      renderer.setPointerClient(e.clientX,e.clientY,true);
      const hit=renderer.pick(e.clientX,e.clientY);
      hover(hit?.kind==='key'?hit.slotZ:null, hit?.kind==='aux-key'?modelPage*6+hit.auxIndex:null);
    };
    canvas.onpointerup = e => {
      if (!drag) return;
      const moved=drag.moved; drag=null;
      if (moved) { renderer.endChassisOrbitDrag(); return; }
      alignCanvas();
      let hit=renderer.pick(e.clientX,e.clientY);
      if (!hit || hit.kind==='chassis') {
        const bounds=canvas.getBoundingClientRect(), x=e.clientX-bounds.left, y=e.clientY-bounds.top;
        const key=renderer.getInteractiveProjectedRects().auxKeys.find(k=>
          x>=k.left && x<=k.left+k.width && y>=k.top && y<=k.top+k.height);
        if (key) hit={kind:'aux-key',auxIndex:key.auxIndex};
      }
      if (hit?.kind==='aux-key') chooseAux(modelPage*6+hit.auxIndex);
      else if (hit?.kind==='key' && state.availableByZ.has(hit.slotZ)) chooseElement(hit.slotZ);
      else if (hit?.kind==='key') renderer.triggerBlindKeyPress(hit.slotZ);
      else if (hit?.kind==='effort') chooseElement(state.hoveredZ ?? state.selectedZ,hit.effort);
      else if (hit?.action==='reset-view' || hit?.action==='reset') renderer.resetChassisOrbit();
      else if (hit?.action==='prism-wave') renderer.triggerWaveRipple();
    };
    canvas.onpointercancel = () => { drag=null; renderer.endChassisOrbitDrag(); };
    canvas.onpointerleave = () => { if (!drag) { renderer.setPointerClient(0,0,false); hover(null,null); } };
    observer=new ResizeObserver(()=>{ if (!renderer || !canvas) return;
      const rect=canvas.getBoundingClientRect(); renderer.syncCanvasBounds(rect);
      renderer.resize(rect.width,rect.height,devicePixelRatio); });
    observer.observe(canvas);
  }
  function open() {
    if (panel) { close(); return; }
    rows = modelRows(host);
    if (!rows.length) return;
    loadPeriodicTable();
    const style = globalThis.__agPeriodic2dStyle, toolkit = globalThis.__agPeriodic2dView;
    style.ensureStyles(document);
    panel=document.createElement('div'); panel.className='prism-model-panel'; panel.popover='manual';
    panel.dataset.mode=panel.dataset.preference=getPrefs().pickerMode; panel.setAttribute('role','dialog');
    panel.setAttribute('aria-label',toggle.textContent); panel.tabIndex=-1;
    events=new AbortController();
    host.append(panel);
    const catalog=globalThis.__agPeriodicModelCatalog;
    const options=rows.map((row,rowIndex)=>{
      const lines=row.innerText.trim().split(/\n+/).map(s=>s.trim()).filter(Boolean);
      const name=row.getAttribute('aria-label') || lines[0] || row.textContent.trim();
      return {label:name,rowIndex,description:lines.slice(1).join(' '),available:!locked(row)};
    });
    const availableByZ=catalog.matchGoogleElementModels(options.filter(opt=>opt.available)).byZ;
    const onKeys=new Set([...availableByZ.values()].flatMap(entry=>entry.levels.map(level=>level.option)));
    const aux=options.filter(opt=>!onKeys.has(opt)).map(opt=>{
      const cls=catalog.classifyNonElementOption(opt);
      return {id:'model-'+opt.rowIndex,rowIndex:opt.rowIndex,title:opt.label,shortLabel:opt.label,
        nativeDescription:opt.description,badgeCode:cls?.badgeCodeOverride || cls?.preset?.badgeCode || 'CX',
        available:opt.available,orchLocked:!opt.available,levels:[]};
    });
    const chosen=rows.findIndex(row=>row.getAttribute('aria-checked')==='true' || row.dataset.modelSelected==='true');
    const chosenAux=aux.findIndex(opt=>opt.rowIndex===chosen);
    const selected=onKeys.has(options[chosen]) ? catalog.parseElementModelLabel(options[chosen]) : null;
    state={lang:toolkit.normalizePeriodicLang(locale)||'en',availableByZ,effectiveAuxAll:aux,options,chosen,
      selectedZ:selected?.slotZ ?? null,hoveredZ:null,selectedAuxIndex:chosenAux<0?null:chosenAux,hoveredAuxIndex:null,
      getEffortForAux:()=>'', getEffortForZ:(z,entry)=>entry.levels.find(l=>l.option.rowIndex===chosen)?.effort || ''};
    modelPage = Math.floor(Math.max(0,chosenAux)/6);
    view=toolkit.createPeriodic2dView({root:window,doc:document,styleApi:style,catalog:globalThis.__agPeriodicModelCatalog,
      callbacks:{onClose:()=>close(),onAuxClick:chooseAux,onElementClick:z=>chooseElement(z),
        onEffortClick:effort=>chooseElement(state.hoveredZ ?? state.selectedZ,effort),onElementHover:z=>hover(z,null),
        onAuxHover:i=>hover(null,i),onHoverClear:()=>hover(null,null)}});
    panel.append(view.rootEl); view.rootEl.dataset.inFlow='1'; view.rootEl.dataset.open='1';
    panel.showPopover();
    if (panel.dataset.mode==='keyboard3d') {
      try { mountKeyboard(); }
      catch { renderer?.dispose(); renderer=null; canvas?.remove(); panel.dataset.mode='standard'; }
    }
    syncView();
    for (const [z,cell] of view.cellByZ) cell.tabIndex=availableByZ.has(z)?0:-1;
    view.triggerEnterFx();
    toggle.setAttribute('aria-expanded','true');
    panel.addEventListener('keydown',e=>{
      if (e.key==='Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    });
    document.addEventListener('pointerdown',e=>{
      if (panel && !panel.contains(e.target) && !toggle.contains(e.target)) close(false);
    },{capture:true,signal:events.signal});
    window.addEventListener('resize',syncView,{signal:events.signal});
    panel.focus({preventScroll:true});
  }
  toggle.addEventListener('click',e=>{
    e.preventDefault(); e.stopPropagation();
    try { open(); } catch { close(false); }
  });
  return {
    sync(mode) {
      const selected = mode==='off' ? null :
        modelRows(document,'[data-model-picker-view] '+radioSelector+'[data-model-selected]')[0];
      // The native picker positions its second view with :last-child. Keep both views as its only children.
      const list = selected?.closest('[class^="ModelList-"],[class*=" ModelList-"]') || selected?.parentElement;
      bind(list || null,mode);
      if (panel) {
        const currentRows=modelRows(host);
        if (currentRows.length!==rows.length || currentRows.some((row,i)=>row!==rows[i] ||
          locked(row)===state.options[i].available ||
          (row.getAttribute('aria-checked')==='true' || row.dataset.modelSelected==='true')!==(i===state.chosen))) close(false);
      }
    },
    dispose() { close(false); toggle.remove(); }
  };
}
