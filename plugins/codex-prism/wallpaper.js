/* Local wallpaper binding for Codex. Based on Obsidian Prism Ch7 by RMvdesi, adapted 2026-12-02. GPL-3.0-only. */
/* Codex Prism 1.1.0: local finishes and visibility-aware snow, 2026-12-12. */
function createPrismWallpaper() {
  let db, layer, media, url, root, revision, options, reduced, inChat;
  let generation = 0;
  // Keep the v1 export schema and the underlying file independent of its display treatment.
  const materialKey='codex-prism.wallpaper-material.v1';
  const materials=['original','bloom','sunset','snow'];
  let material='original';
  try {
    const stored=localStorage.getItem(materialKey);
    if (materials.includes(stored)) material=stored;
  } catch {}
  function mountEffects(details,local) {
    const group=document.createElement('div');
    group.className='prism-materials';
    group.setAttribute('role','group');
    const title=document.createElement('span');
    title.textContent=local('Finish','壁纸效果','桌布效果');
    group.setAttribute('aria-label',title.textContent);
    group.append(title);
    const labels=[local('Original','原图','原圖'),local('Soft light','柔光','柔光'),
      local('Dusk','暮色','暮色'),local('Snow','轻雪','輕雪')];
    const buttons=materials.map((id,i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.dataset.prismMaterial=id;
      button.textContent=labels[i];
      button.setAttribute('aria-pressed',String(material===id));
      button.addEventListener('click',()=>{
        if (material===id) return;
        material=id;
        try { localStorage.setItem(materialKey,id); } catch {}
        for (const item of buttons) item.setAttribute('aria-pressed',String(item===button));
        if (layer) {
          layer.dataset.prismFinish=id;
          playback();
        }
      });
      return button;
    });
    group.append(...buttons);
    details.append(group);
  }
  async function database() {
    if (!db) db=new Promise((resolve,reject)=>{
      const request=indexedDB.open('codex-prism-wallpaper-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('media');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    }).catch(error=>{db=null;throw error;});
    return db;
  }
  async function access(mode, action) {
    const connection=await database();
    return new Promise((resolve,reject)=>{
      const tx=connection.transaction('media',mode), req=action(tx.objectStore('media'));
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=tx.onerror=()=>reject(tx.error||req.error);
    });
  }
  async function save(file) {
    if (!/^(image\/(png|jpeg|webp|gif|avif)|video\/(mp4|webm))$/.test(file.type)) throw Error('Unsupported media format');
    const id=crypto.randomUUID();
    await access('readwrite',s=>s.put({id,file},'current'));
    return id;
  }
  function clearFrame() {
    if (media?.tagName==='VIDEO') { media.pause(); media.removeAttribute('src'); media.load(); }
    layer?.remove(); if (url) URL.revokeObjectURL(url);
    if (root) root.removeAttribute('data-prism-wallpaper-host');
    document.documentElement.removeAttribute('data-ag-prism-wallpaper');
    layer=media=url=null;
  }
  function playback() {
    if (!media || (media.tagName!=='VIDEO' && material!=='snow')) return;
    const paused=reduced || document.hidden || !document.hasFocus() || options.wallOpacity===0;
    layer.toggleAttribute('data-prism-paused',paused);
    if (media.tagName!=='VIDEO') return;
    if (paused) media.pause();
    else if (media.paused) media.play().catch(()=>{});
  }
  function apply() {
    if (!layer || !root) return;
    if (layer.parentElement!==root) root.prepend(layer);
    if (!root.hasAttribute('data-prism-wallpaper-host')) root.setAttribute('data-prism-wallpaper-host','');
    layer.style.setProperty('--prism-wp-opacity',options.wallOpacity/100);
    layer.style.setProperty('--prism-wp-blur',options.wallBlur+'px');
    layer.style.setProperty('--prism-wp-dim',options.wallDim/100);
    layer.style.setProperty('--prism-wp-scrim',inChat?options.wallScrim/100:0);
    playback();
  }
  function sync(nextRoot, prefs, quiet, chat) {
    if (root===nextRoot && options===prefs && reduced===quiet && inChat===chat &&
        (!layer || (layer.parentElement===root && root?.hasAttribute('data-prism-wallpaper-host')))) {
      if (media?.paused) playback();
      return;
    }
    if (root!==nextRoot) root?.removeAttribute('data-prism-wallpaper-host');
    root=nextRoot; options=prefs; reduced=quiet; inChat=chat;
    const id=root && prefs.wallpaper ? prefs.wallId : '';
    if (id===revision) { apply(); return; }
    const token=++generation; revision=id; clearFrame();
    if (!id) return;
    access('readonly',s=>s.get('current')).then(record=>{
      if (token!==generation || record?.id!==id || !root) return;
      url=URL.createObjectURL(record.file);
      layer=document.createElement('div'); layer.className='prism-wallpaper'; layer.setAttribute('aria-hidden','true');
      media=document.createElement(record.file.type.startsWith('video/')?'video':'img');
      if (media.tagName==='VIDEO') {media.muted=true;media.loop=true;media.playsInline=true;media.preload='auto';}
      else media.alt='';
      const ready=()=>{if(token===generation) {document.documentElement.dataset.agPrismWallpaper='on';apply();}};
      media.addEventListener(media.tagName==='VIDEO'?'loadeddata':'load',ready,{once:true});
      media.addEventListener('error',()=>{if(token===generation) clearFrame();},{once:true});
      const light=document.createElement('div');
      light.className='prism-material-light';
      layer.dataset.prismFinish=material;
      layer.append(media,light); media.src=url; apply();
    }).catch(()=>{});
  }
  return { save, mountEffects, erase:()=>access('readwrite',s=>s.delete('current')), sync, playback,
    dispose(){++generation;clearFrame();db?.then(connection=>connection.close()).catch(()=>{});} };
}
