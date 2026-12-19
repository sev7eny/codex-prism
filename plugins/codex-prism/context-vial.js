/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Codex context indicator and detail card, adapted 2026-12-03 from RMvdesi's Obsidian Prism. GPL-3.0-only. */
function createCodexContextVial(getPrefs, reducedMotion, notify) {
  const selector = 'span[role="img"].text-codex-description[aria-label],span[data-prism-context-trigger]';
  const locale = document.documentElement.lang && !/^en\b/i.test(document.documentElement.lang) ? document.documentElement.lang : navigator.language;
  let zh, traditional, nativeTitle;
  const label = (en, cn, tw) => zh ? (traditional ? tw : cn) : en;
  const formatPercent = new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:0});
  let host, attributes, bindings, thread, panel, parts, engine, nativeBox, nativeBody, badge;
  let level, limit, tokenText = '', pinned = false, streaming = false, quiet, frame = 0, last = 0, hideTimer;
  const nativeChanges = new MutationObserver(() => { readDetails(); render(); });

  function normalized(value) {
    return (value || '').normalize('NFKC').replace(/[\u0660-\u0669\u06f0-\u06f9]/g,ch=>String(ch.charCodeAt(0)&15));
  }
  function percent(el) {
    const m = normalized(el?.getAttribute('aria-label')).match(/(\d{1,3})\s*[%٪]|[%٪]\s*(\d{1,3})/);
    const n = m && Number(m[1] ?? m[2]);
    return n !== null && n <= 100 ? n : null;
  }
  function clearSource() {
    nativeChanges.disconnect();
    nativeBox?.removeAttribute('data-prism-native-context');
    nativeBox = nativeBody = null;
  }
  function readDetails() {
    const ids = (host?.getAttribute('aria-describedby') || '').split(/\s+/);
    const tip = ids.map(id => id && document.getElementById(id)).find(el => el && el.matches('[role="tooltip"]'));
    const box = tip?.closest('[data-radix-popper-content-wrapper]') || tip;
    const body = box?.querySelector('.w-38.flex-col') || tip?.firstElementChild;
    if (nativeBody !== body || nativeBox !== box) {
      clearSource();
      nativeBox = box;
      nativeBody = body;
      if (body) nativeChanges.observe(body,{childList:true,characterData:true,subtree:true});
    }
    if (!body) return;
    nativeTitle = body.firstElementChild?.textContent.trim().replace(/[：:]\s*$/,'');
    if (nativeTitle && /[視餘當標]/.test(nativeTitle)) traditional=true;
    const status = body.children[1];
    const text = status ? [...body.childNodes].slice([...body.childNodes].indexOf(status)+1)
      .map(node => node.textContent).join('').trim() : '';
    tokenText = text;
    // Codex formats both values in thousands. Use token ticks only for a recognized used / capacity pair.
    const pair = normalized(text).match(/([\d.,\u066b\u066c\s]+)\s*k\s*(?:\/|[^%\d]*?(?:共|总计|總計|out of))\s*([\d.,\u066b\u066c\s]+)\s*k/i);
    const count = pair && Number(pair[2].replace(/\D/g,''))*1000;
    limit = count > 0 ? count : null;
    box.setAttribute('data-prism-native-context','');
  }
  function wake() {
    if (!frame && engine && !document.hidden && document.hasFocus()) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (!panel?.isConnected || !engine || document.hidden || !document.hasFocus()) return;
    engine.step(last ? (now-last)/1000 : .016);
    last = now;
    if (!quiet && !engine.isSettled()) wake();
  }
  function place() {
    if (!panel || !host) return;
    const r = host.getBoundingClientRect(), b = panel.getBoundingClientRect();
    const fit = (v, max) => Math.max(8,Math.min(v,max-8));
    const above = r.top-b.height-6;
    panel.style.left = fit(r.right-b.width,innerWidth-b.width)+'px';
    panel.style.top = fit(above>=8 || r.bottom+6+b.height>innerHeight-8 ? above : r.bottom+6,innerHeight-b.height)+'px';
  }
  function render() {
    if (!panel) return;
    const pct = formatPercent.format(level/100), free = formatPercent.format((100-level)/100);
    parts.title.textContent = nativeTitle || label('Context window','上下文窗口','上下文視窗');
    panel.setAttribute('aria-label',parts.title.textContent);
    parts.percent.textContent = pct;
    parts.status.textContent = zh ? pct+' 已用 · '+free+(traditional?' 剩餘':' 剩余') : pct+' used · '+free+' left';
    parts.tokens.hidden = !tokenText;
    parts.tokens.textContent = tokenText;
    parts.meter.value = level;
    const model = host.closest('[data-prism-composer]')?.querySelector('[data-model-selection-label]');
    parts.model.hidden = !model;
    if (model) parts.model.lastElementChild.textContent = model.textContent.trim() || model.dataset.modelSelectionLabel;
    place();
    wake();
  }
  function close() {
    clearTimeout(hideTimer);
    cancelAnimationFrame(frame);
    frame = last = 0; pinned = false;
    engine?.dispose(); engine = null;
    panel?.remove(); panel = parts = null;
    if (host) host.setAttribute('aria-expanded','false');
  }
  function delayedClose() {
    clearTimeout(hideTimer);
    if (!pinned) hideTimer = setTimeout(() => {
      if (!pinned && !panel?.matches(':hover') && !host?.matches(':hover,:focus-visible')) close();
    },globalThis.__prismTime.ms.HOVER_HIDE);
  }
  function open() {
    clearTimeout(hideTimer);
    if (!host?.isConnected || level == null) return;
    readDetails();
    if (panel) { render(); return; }
    panel = document.createElement('div');
    panel.id = 'codex-prism-context-card';
    panel.className = 'prism-context-card';
    panel.popover = 'manual';
    panel.tabIndex = -1;
    panel.setAttribute('role','region');
    const title = label('Context window','上下文窗口','上下文視窗');
    panel.setAttribute('aria-label',title);
    panel.innerHTML = '<div class="prism-vial-column"><div class="prism-vial-heading"><span>CTX</span><strong></strong></div><canvas aria-hidden="true"></canvas></div><div class="prism-context-detail"><strong></strong><b></b><span></span><progress max="100" aria-hidden="true"></progress><div class="prism-context-model"><span></span><strong></strong></div></div>';
    const details = panel.lastElementChild.children;
    details[0].textContent = title;
    details[4].firstElementChild.textContent = label('Current model','当前模型','目前模型');
    parts = {percent:panel.querySelector('.prism-vial-heading strong'),title:details[0],status:details[1],tokens:details[2],meter:details[3],model:details[4]};
    document.body.append(panel);
    panel.showPopover();
    host.setAttribute('aria-expanded','true');
    nativeBox?.setAttribute('data-prism-native-context','');
    panel.addEventListener('pointerenter',()=>clearTimeout(hideTimer));
    panel.addEventListener('pointerleave',delayedClose);
    quiet = reducedMotion();
    try {
      loadVial();
      engine = globalThis.__agVialCore.mountPhysicalWaterVial(panel.querySelector('canvas'),{
        fill:level/100,reduceMotion:quiet,get percentScale(){return !limit;},onWake:wake,
        getState:()=>({fill:level/100,maxTokens:limit || 100,ratios:[0,0,0],streaming,
          isDark:document.documentElement.dataset.agCsTheme==='dark',
          lightPreset:getPrefs().lightPreset,accentTone:getPrefs().accent})
      });
    } catch { panel.querySelector('.prism-vial-column').hidden = true; }
    render();
    notify?.('vial-opened');
    if (level>=85) notify?.('vial-high');
  }
  function toggle() {
    if (pinned) { close(); return; }
    open(); pinned = !!panel;
  }
  function dispose() {
    close(); clearSource(); bindings?.abort();
    if (host) {
      for (const [name,original] of attributes) {
        if (original===null) host.removeAttribute(name); else host.setAttribute(name,original);
      }
      host.removeAttribute('data-prism-context-trigger');
    }
    badge?.remove();
    host = badge = null; tokenText = ''; nativeTitle = ''; level = limit = null;
  }
  function bind(next) {
    host = next;
    const nativeLabel=host.getAttribute('aria-label') || '';
    zh=/^zh/i.test(locale) || /[\u3400-\u9fff]/.test(nativeLabel) && !/[\u3040-\u30ff]/.test(nativeLabel);
    traditional=/hant|tw|hk|mo/i.test(locale) || /[視餘當標]/.test(nativeLabel);
    attributes = ['role','tabindex','aria-controls','aria-expanded'].map(name=>[name,host.getAttribute(name)]);
    host.setAttribute('role','button'); host.tabIndex = 0;
    host.setAttribute('aria-expanded','false'); host.setAttribute('aria-controls','codex-prism-context-card');
    badge = document.createElement('span'); badge.setAttribute('aria-hidden','true');
    host.append(badge);
    bindings = new AbortController();
    const on = (el,type,fn,capture=false) => el.addEventListener(type,fn,{signal:bindings.signal,capture});
    on(host,'pointerenter',e=>{ if (e.pointerType!=='touch') open(); });
    on(host,'pointerleave',delayedClose);
    on(host,'focus',()=>{ if (host.matches(':focus-visible')) open(); });
    on(host,'blur',e=>{ if (!panel?.contains(e.relatedTarget)) close(); });
    on(host,'click',toggle);
    on(host,'keydown',e=>{
      if (e.key==='Enter' || e.key===' ') { e.preventDefault(); if (!e.repeat) toggle(); }
    });
    on(document,'keydown',e=>{ if (e.key==='Escape' && panel) { if (panel.contains(document.activeElement)) host.focus(); close(); } },true);
    on(document,'pointerdown',e=>{ if (panel && !host.contains(e.target) && !panel.contains(e.target)) close(); },true);
    on(window,'blur',close);
    on(window,'resize',place);
    on(document,'scroll',place,true);
  }
  return {
    sync(composer) {
      const next = getPrefs().vial && composer ? [...composer.querySelectorAll(selector)]
        .find(el=>el.querySelector('svg') && percent(el)!==null && visible(el)) : null;
      const currentThread = location.pathname+'|'+(document.querySelector('[data-app-action-sidebar-thread-active="true"]')?.dataset.appActionSidebarThreadId || '');
      if (next!==host || currentThread!==thread) {
        dispose(); thread = currentThread;
        if (next) bind(next);
      }
      if (!host) return;
      streaming = !!composer.closest('[data-request-input-activity-root]')?.querySelector('[data-talvt-turn-state="in_progress"],[data-live-response-surface]');
      const n = percent(host);
      if (n!==level) { tokenText = ''; limit = null; }
      level = n;
      host.setAttribute('data-prism-context-trigger',String(level));
      const text = formatPercent.format(level/100);
      if (badge.textContent!==text) badge.textContent = text;
      if (panel && quiet!==reducedMotion()) { const held=pinned; close(); open(); pinned=held; }
      readDetails(); render();
    },
    wake, dispose
  };
}
