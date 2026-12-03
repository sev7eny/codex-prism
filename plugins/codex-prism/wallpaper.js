/* Local wallpaper binding for Codex. Based on Obsidian Prism Ch7 by RMvdesi, adapted 2026-12-02. GPL-3.0-only. */
function createPrismWallpaper() {
  let db, layer, media, url, root, revision, options, reduced, inChat;
  let generation = 0;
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
    if (media?.tagName!=='VIDEO') return;
    if (reduced || document.hidden || !document.hasFocus()) media.pause();
    else media.play().catch(()=>{});
  }
  function apply() {
    if (!layer || !root) return;
    if (layer.parentElement!==root) root.prepend(layer);
    root.setAttribute('data-prism-wallpaper-host','');
    layer.style.setProperty('--prism-wp-opacity',options.wallOpacity/100);
    layer.style.setProperty('--prism-wp-blur',options.wallBlur+'px');
    layer.style.setProperty('--prism-wp-dim',options.wallDim/100);
    layer.style.setProperty('--prism-wp-scrim',inChat?options.wallScrim/100:0);
    playback();
  }
  function sync(nextRoot, prefs, quiet, chat) {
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
      layer.append(media); media.src=url; apply();
    }).catch(()=>{});
  }
  return { save, erase:()=>access('readwrite',s=>s.delete('current')), sync, playback,
    dispose(){++generation;clearFrame();db?.then(connection=>connection.close()).catch(()=>{});} };
}
