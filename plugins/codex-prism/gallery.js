/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Codex Prism, 2026-12-13. Gallery interactions adapted for Codex from
 * RMvdesi/obsidian-prism v1.1.0-beta.1, vendor/codex-flow/codex-flow-gallery.js.
 * GPL-3.0-only. Only paint loaded host images. No file lookup or media URLs in our DOM. */
function createPrismGallery({panel, source, reduced}) {
  const make = (tag, name, label) => {
    const el = document.createElement(tag);
    el.className = 'prg-' + name;
    if (label) el.textContent = label;
    return el;
  };
  function icon(path) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const shape = document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    shape.setAttribute('d',path);
    svg.append(shape);
    return svg;
  }
  function control(name, label, path, action) {
    const el = make('button',name);
    el.type = 'button';
    el.setAttribute('aria-label',label);
    if (path) { el.title = label; el.append(icon(path)); }
    el.addEventListener('click',action);
    return el;
  }

  const root = make('div','root');
  const count = make('div','count');
  count.setAttribute('role','status');
  const grid = make('div','grid');
  const empty = make('div','empty');
  empty.append(icon('M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM4 17l6-7 4 5 2-2 5 5M16 8v.2'),
    make('strong','heading','目前沒有已載入的圖片'),
    make('span','hint','捲動對話或展開工具結果，載入圖片後再更新。'));
  const preview = make('canvas','preview');
  preview.setAttribute('popover','manual');
  preview.setAttribute('aria-hidden','true');
  const viewer = make('dialog','viewer');
  viewer.setAttribute('aria-label','檢視對話圖片');
  const stage = make('div','stage');
  const primary = make('canvas','primary');
  const secondary = make('canvas','secondary');
  const slider = make('input','slider');
  slider.type = 'range';
  slider.min = '1'; slider.max = '99';
  slider.setAttribute('aria-label','調整兩張圖片的分界');
  const position = make('span','position');
  position.setAttribute('role','status');
  const bar = make('div','bar');
  const close = control('close','關閉大圖 (Esc)','M6 6l12 12M6 18 18 6',dismiss);
  close.autofocus = true;
  const prev = control('prev','上一張 (←)','M15 5l-7 7 7 7',()=>step(-1));
  const next = control('next','下一張 (→)','M9 5l7 7-7 7',()=>step(1));
  const minus = control('minus','縮小 (−)','M5 12h14',()=>scale(zoom/1.25));
  const plus = control('plus','放大 (+)','M5 12h14M12 5v14',()=>scale(zoom*1.25));
  const fit = control('fit','重設縮放 (0)',null,()=>scale(1));
  fit.title = '重設縮放 (0)';
  const compare = control('compare','並排比較','M3 5h7v14H3zM14 5h7v14h-7z',()=>{
    mode = mode === 'single' ? 'split' : mode === 'split' ? 'wipe' : 'single';
    render();
  });
  const more = control('more','顯示更多圖片',null,()=>{
    const focusIndex = grid.childElementCount;
    showBatch();
    grid.children[focusIndex]?.focus();
  });
  stage.append(secondary,primary,slider);
  bar.append(prev,position,next,minus,fit,plus,compare,close);
  viewer.append(stage,bar);
  root.append(count,empty,grid,more,preview,viewer);
  panel.append(root);

  const skip = [
    'form','dialog','nav','[hidden]','[inert]','[aria-hidden="true"]','[role="dialog"]','[role="menu"]',
    '[data-codex-approval-surface]','[data-composer-request-card]','[data-request-input-dismiss]','.prism-wallpaper',
    '[role="toolbar"]','[contenteditable="true"]','[data-thread-scroll-footer]','[data-codex-composer-root]',
    '[data-composer-attachment-pill]','[data-composer-surface-variant]','[data-prism-composer]',
    '[data-avatar]','[data-icon]','[data-testid*="avatar" i]','[data-testid*="icon" i]',
    '[class*="avatar" i]','.icon','img[class*="icon-" i]','img[alt="avatar" i]','img[alt="icon" i]',
    '.prg-root','.prism-studio','.prism-context-card','.prism-model-panel','[data-prism-workbench]'
  ].join(',');
  let items = [], timer, current = 0, mode = 'single', zoom = 1, pan = null, disposed = false;
  const batch = 6;

  let incoming;
  function scan(chat) {
    incoming=null;
    if (!chat?.isConnected) return [];
    const result = [], seen = new Set();
    for (const image of chat.querySelectorAll('img')) {
      if (!image.complete && !incoming && image.clientWidth>32 && !image.closest(skip))incoming=image;
      if (!image.complete || !image.naturalWidth || !image.naturalHeight || image.closest(skip)) continue;
      if (!image.getClientRects().length || image.checkVisibility?.({visibilityProperty:true}) === false) continue;
      if (Math.max(image.clientWidth,image.clientHeight) <= 32) continue;
      const key = image.currentSrc || image.src;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      result.push({image,key});
    }
    return result;
  }
  function paint(canvas, item, maxEdge) {
    const {image,key} = item;
    if (!image.isConnected || !image.complete || (image.currentSrc || image.src) !== key || !source()?.contains(image)) return false;
    const ratio = Math.min(1,maxEdge/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width = Math.max(1,Math.round(image.naturalWidth*ratio));
    canvas.height = Math.max(1,Math.round(image.naturalHeight*ratio));
    try {
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      return true;
    } catch { return false; }
  }
  const clock=globalThis.__prismTime.wait;
  let grace,placeholder,waiting,unsubscribe;
  function stopWaiting(){clearTimeout(placeholder);unsubscribe?.();unsubscribe=null;waiting=null}
  function hidePreview() {
    clearTimeout(grace);
    clearTimeout(timer);
    if (preview.matches(':popover-open')) preview.hidePopover();
    preview.width = 0;
  }
  function hover(button, item) {
    hidePreview();
    timer = setTimeout(()=>{
      if (!button.isConnected || viewer.open || !preview.showPopover) return;
      const r = button.getBoundingClientRect();
      const left = r.left > innerWidth - r.right;
      const room = left ? r.left : innerWidth - r.right;
      const bottom = r.top+r.height;
      if (bottom < 0 || r.top > innerHeight || !paint(preview,item,920)) return;
      // On a narrow display use the free space above/below instead of covering the target.
      const above = r.top > innerHeight-bottom;
      const vertical = above ? r.top : innerHeight-bottom;
      const fitWithin = (w,h)=>Math.min((w-28)/preview.width,(h-28)/preview.height);
      const horizontalScale = fitWithin(room,innerHeight);
      const verticalScale = fitWithin(innerWidth,vertical);
      const beside = horizontalScale >= verticalScale;
      const ratio = Math.min(Math.max(horizontalScale,verticalScale),420/preview.width,460/preview.height);
      if (ratio <= 0) return;
      const width = Math.max(1,Math.round(preview.width*ratio));
      const height = Math.max(1,Math.round(preview.height*ratio));
      const x = beside ? (left ? r.left-width-20 : r.right+10) : (r.left+r.right-width)/2;
      const y = beside ? r.top+(r.height-height)/2 : (above ? r.top-height-20 : bottom+10);
      Object.assign(preview.style,{
        width:width+'px', height:height+'px',
        left:Math.max(8,Math.min(innerWidth-width-18,x))+'px',
        top:Math.max(8,Math.min(innerHeight-height-18,y))+'px'
      });
      preview.showPopover();
    },clock('HOVER_SHOW'));
  }
  function showBatch(amount=batch) {
    const first=grid.childElementCount,stop=first+amount;
    for (let i=grid.childElementCount;i<stop && i<items.length;i++) {
      const item = items[i];
      const thumb = make('canvas','tile');
      if (!paint(thumb,item,320)) { items.splice(i--,1); continue; }
      const button = control('thumb','檢視第 '+(i+1)+' 張圖片',null,()=>{
        hidePreview();
        current = i;
        mode = 'single';
        if (render()) {
          button.focus({preventScroll:true});
          viewer.showModal();
        }
      });
      button.setAttribute('aria-haspopup','dialog');
      button.append(thumb);
      button.addEventListener('pointerenter',e=>{ if (e.pointerType !== 'touch') hover(button,item); });
      button.addEventListener('pointerleave',()=>{
        clearTimeout(timer);
        if (preview.matches(':popover-open')) grace=setTimeout(hidePreview,clock('HOVER_HIDE'));
      });
      button.addEventListener('focus',()=>{ if (button.matches(':focus-visible')) hover(button,item); });
      button.addEventListener('blur',hidePreview);
      grid.append(button);
      globalThis.__prismFX?.run(thumb,[{opacity:0},{opacity:1}],'PICTURE_IN','decode',{delay:Math.min(i-first,9)*globalThis.__prismTime.ms.STAGGER});
    }
    globalThis.__prismFX?.group(Array.from(grid.children).slice(first));
    const remaining = items.length - grid.childElementCount;
    more.hidden = !remaining;
    more.textContent = '再顯示 '+Math.min(batch,remaining)+' 張';
    more.setAttribute('aria-label',more.textContent);
    count.textContent = '已載入 '+items.length+' 張圖片';
    grid.hidden = count.hidden = !items.length;
    empty.hidden = !!items.length;
    if(!items.length)globalThis.__prismFX?.group(empty.children);
  }

  function move(x,y) {
    const w = stage.clientWidth, h = stage.clientHeight;
    const factor = zoom*Math.min(w/primary.width,h/primary.height);
    const dx = Math.max(0,(primary.width*factor-w)/2);
    const dy = Math.max(0,(primary.height*factor-h)/2);
    const clamp = (v,bound)=>Math.max(-bound,Math.min(bound,v));
    primary.style.transform = 'translate('+clamp(x,dx)+'px,'+clamp(y,dy)+'px) scale('+zoom+')';
  }
  function scale(value) {
    if (mode !== 'single') return;
    zoom = Math.max(1,Math.min(6,value));
    fit.textContent = Math.round(zoom*100)+'%';
    if ((zoom === 1 && document.activeElement === minus) || (zoom === 6 && document.activeElement === plus)) fit.focus();
    minus.disabled = zoom === 1;
    plus.disabled = zoom === 6;
    stage.classList.toggle('prg-zoomed',zoom>1);
    primary.style.transform = 'scale('+zoom+')';
  }
  function wipe() {
    primary.style.clipPath = 'inset(0 '+(100-slider.valueAsNumber)+'% 0 0)';
  }
  function render() {
    const other = (current+1)%items.length;
    const single = mode === 'single';
    pan = null;
    if (!paint(primary,items[current],3072) || (!single && !paint(secondary,items[other],3072))) {
      refresh();
      return false;
    }
    if (single) secondary.width = 0;
    stage.dataset.mode = mode;
    primary.style.transform = primary.style.clipPath = '';
    stage.classList.remove('prg-zoomed');
    secondary.hidden = single;
    slider.hidden = mode !== 'wipe';
    if (!slider.hidden) { slider.value = '50'; wipe(); }
    compare.hidden = prev.hidden = next.hidden = items.length < 2;
    compare.title = single ? '並排比較' : mode === 'split' ? '滑動比較' : '結束比較';
    compare.setAttribute('aria-label',compare.title);
    compare.replaceChildren(icon(single
      ? 'M3 5h7v14H3zM14 5h7v14h-7z'
      : mode === 'split' ? 'M12 3v18M8 9l-3 3 3 3M16 9l3 3-3 3' : 'M3 5h18v14H3z'));
    compare.setAttribute('aria-pressed',String(!single));
    minus.hidden = plus.hidden = fit.hidden = !single;
    position.textContent = single ? (current+1)+' / '+items.length : (current+1)+' · '+(other+1);
    scale(1);
    return true;
  }
  function step(delta) {
    if (items.length < 2) return;
    current = (current+delta+items.length)%items.length;
    render();
  }
  function dismiss() {
    if (viewer.open) viewer.close();
    pan = null;
    primary.style.scale=primary.style.translate='';primary.width = secondary.width = 0;
    hidePreview();
  }
  slider.addEventListener('input',wipe);
  viewer.addEventListener('cancel',e=>{ e.preventDefault(); dismiss(); });
  viewer.addEventListener('keydown',e=>{
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    const key = e.key;
    if (key === 'Escape') dismiss();
    else if (e.target === slider) return;
    else if (key === 'ArrowLeft') step(-1);
    else if (key === 'ArrowRight') step(1);
    else if (key === '+' || key === '=') scale(zoom*1.25);
    else if (key === '-') scale(zoom/1.25);
    else if (key === '0') scale(1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  grid.addEventListener('keydown',e=>{
    if (e.key !== 'Escape' || !preview.matches(':popover-open')) return;
    e.preventDefault();
    e.stopPropagation();
    hidePreview();
  });
  stage.addEventListener('wheel',e=>{
    if (mode !== 'single' || e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    scale(zoom*(e.deltaY<0 ? 1.15 : 1/1.15));
  },{passive:false});
  primary.addEventListener('pointerdown',e=>{
    if (mode !== 'single' || zoom <= 1 || e.button !== 0) return;
    const matrix = new DOMMatrix(primary.style.transform);
    pan = {id:e.pointerId,x:e.clientX-matrix.e,y:e.clientY-matrix.f};
    primary.setPointerCapture(e.pointerId);
    if(globalThis.__prismFX?.minimal())return;
    // Offset lift around the grabbed pixel, independent of the existing zoom transform.
    const bounds=stage.getBoundingClientRect();
    const x=e.clientX-bounds.left-bounds.width/2,y=e.clientY-bounds.top-bounds.height/2;
    pan.offset=s=>({scale:String(s),translate:(x*(1-s))+'px '+(y*(1-s))+'px'});
    Object.assign(primary.style,pan.offset(1.03));
    globalThis.__prismFX?.target(primary,'pan-lift',1,1.03,'LIFT',pan.offset);
  });
  primary.addEventListener('pointermove',e=>{
    if (pan?.id === e.pointerId) move(e.clientX-pan.x,e.clientY-pan.y);
  });
  function release(e){
    if(!pan)return;const offset=pan.offset;pan=null;primary.style.scale=primary.style.translate='';if(!offset)return;
    globalThis.__prismFX?.target(primary,'pan-lift',1.03,1,e.type==='pointercancel'?'SINK':'SETTLE',offset);
  }
  for(const event of ['pointercancel','lostpointercapture'])primary.addEventListener(event,release);
  viewer.addEventListener('click',e=>{ if (e.target === viewer || e.target === stage) dismiss(); });

  let initialized=false;
  viewer.addEventListener('close',()=>{if(!disposed&&!viewer.open)refresh()});
  function syncMotion() {
    root.classList.toggle('prg-quiet',reduced());
    if(reduced())primary.style.scale=primary.style.translate='';
  }
  function refresh() {
    if (disposed || !root.isConnected) return;
    syncMotion();
    const chat=source(),nextItems=scan(chat);
    const pending=!nextItems.length?incoming:null;
    if(pending!==waiting){
      stopWaiting();waiting=pending;root.removeAttribute('aria-busy');
      if(pending){
        const finish=()=>{if(!disposed&&pending===waiting)refresh()};
        pending.addEventListener?.('error',finish,{once:true});unsubscribe=()=>pending.removeEventListener?.('error',finish);
        placeholder=setTimeout(()=>{if(!disposed&&!pending.complete)root.setAttribute('aria-busy','true')},clock('SLOW'));
      }
    }
    if(!nextItems.length)empty.toggleAttribute('data-pending',!!pending);
    if(initialized&&items.length===nextItems.length&&items.every((a,i)=>a.image===nextItems[i].image&&a.key===nextItems[i].key))return;
    initialized=true;
    const focused=Array.from(grid.children).indexOf(document.activeElement);
    const key=items[focused]?.key, amount=Math.max(batch,grid.childElementCount);
    dismiss();
    items=nextItems;
    grid.replaceChildren();
    showBatch(amount);
    if(key){
      const target=items.findIndex(a=>a.key===key);
      (grid.children[target]||grid.children[Math.min(focused,grid.childElementCount-1)])?.focus({preventScroll:true});
    }
  }
  function dispose() {
    disposed = true;stopWaiting();incoming=null;
    dismiss();
    items = [];
    grid.replaceChildren();
    root.remove();
  }
  refresh();
  return {refresh,dispose,syncMotion};
}
