/* Codex adaptation of the Obsidian Prism appearance controls (RMvdesi), 2026-12-02. GPL-3.0-only. */
function createPrismSettings(onChange, wallpaper) {
  const key = 'codex-prism.appearance.v1';
  const hostLang = document.documentElement.lang;
  const language = hostLang && !/^en\b/i.test(hostLang) ? hostLang : navigator.language || hostLang || 'en';
  const labels = globalThis.__agCsLocales.getUiStrings(language);
  const chinese = /^zh/i.test(language);
  const tw = /hant|tw|hk|mo/i.test(language);
  const local = (en, cn, traditional) => chinese ? (tw ? traditional : cn) : en;
  const t = (id, fallback) => labels[id] || fallback;
  const title = local('Prism appearance', 'Prism 外观', 'Prism 外觀');
  const appearance = t('grpAppearance', 'Appearance');
  const interactions = t('grpInteraction', 'Interaction');
  const choose = (values, keys) => values.map((v,i) => [v,t(keys[i],String(v))]);
  const definitions = {
    darkPalette: [appearance, local('Dark palette','深色配色','深色配色'), 'obsidian', [['obsidian',t('optObsidian','Obsidian')],['warm',local('Warm Charcoal','暖炭黑','暖炭黑')]]],
    lightPreset: [appearance,t('setLightPresetTitle','Light palette'),'crystal',choose(['crystal','alabaster'],['optLightCrystal','optLightAlabaster'])],
    accent: [appearance,t('setAccentToneTitle','Accent'),'follow',choose(['follow','cobalt','iris','amber','mono'],['optToneFollow','optToneCobalt','optToneIris','optToneAmber','optToneMono'])],
    corners: [appearance,t('setCornerStyleTitle','Corners'),'balanced',choose(['sharp','balanced','soft'],['optCornerSharp','optCornerBalanced','optCornerSoft'])],
    ambient: [appearance,t('setAmbientIntensityTitle',local('Ambient light','环境光强度','環境光強度')),0.35,choose([0,0.35,0.7,1],['optAmb0','optAmb35','optAmb70','optAmb100'])],
    darkAura: [appearance,t('setDarkAuraLabel','Dark horizon intensity'),'balanced',choose(['subtle','balanced','vivid'],['optDarkAuraSubtle','optDarkAuraBalanced','optDarkAuraVivid'])],
    darkAuraStyle: [appearance,local('Dark chat glow style','深色对话辉光样式','深色聊天輝光樣式'),'prism',choose(['prism','neon'],['optDarkAuraPrism','optDarkAuraNeon'])],
    motion: [appearance,t('setMotionLevelTitle','Motion'),'ultra',choose(['off','subtle','standard','ultra'],['optMotionOff','optMotionSubtle','optMotionStandard','optMotionUltra'])],
    fps: [appearance,t('setTargetFpsTitle','Frame rate'),'180',choose(['60','120','180','native'],['optFps60','optFps120','optFps180','optFpsNative'])],
    home: [appearance,t('setHomeLayoutTitle','Home layout'),'studio',choose(['studio','classic','off'],['optStudio','optClassic','optNativeOff'])],
    glow: [appearance,local('Home horizon glow','首页地平线辉光','首頁地平線輝光'),true],
    ripple: [appearance,t('setRippleTitle','Home character ripples'),true],
    conversation: [interactions,t('setConvRippleTitle','Chat ripples'),'off',choose(['off','subtle','medium','full'],['optConvRippleOff','optConvRippleSubtle','optConvRippleMedium','optConvRippleFull'])],
    rim: [interactions,local('Input and menu reflections','输入框与菜单反光','輸入框與選單反光'),true],
    modelSkin: [interactions,local('Model keycaps and effort track','模型键帽与推理滑轨','模型鍵帽與推理滑軌'),true],
    pickerMode: [interactions,t('setPeriodicPickerTitle','Prism model picker'),'standard',[
      ['off',t('optPeriodicOff',local('Off','关闭','關閉'))],
      ['standard',t('optPeriodicStandard',local('Standard 2D','标准二维','標準二維'))],
      ['keyboard3d',t('optPeriodic3d',local('3D Keyboard','3D 键盘','3D 鍵盤'))]]],
    vial: [interactions,local('Context usage vial','上下文用量药瓶','上下文用量藥瓶'),true],
    mascot: [interactions,t('setMascotTitle','Pixel companions'),'crab',choose(['crab','minis','quad','quad-minis','off'],['optMascotCrab','optMascotMinis','optMascotQuad','optMascotQuadMinis','optMascotOff'])],
    smoothCaret: [interactions,t('setSmoothCaretTitle','Text cursor'),false,[[false,local('System','系统','系統')],[true,local('Prism smooth','Prism 平滑','Prism 平滑')]]],
    compact: [interactions,t('setSidebarCompactTitle','Compact sidebar'),false],
    codeFont: [interactions,t('setCodeFontTitle','Code font'),'default',[
      ['default',t('optFontDefault','Default')],['jetbrains','JetBrains Mono'],['cascadia','Cascadia Code'],['sfmono',t('optFontSfmono','SF Mono')]]],
    ligatures: [interactions,t('setCodeLigaturesTitle','Code ligatures'),false]
  };
  const presets = {
    ultra:{motion:'ultra',fps:'180',ripple:true,glow:true,mascot:'crab',compact:false,smoothCaret:true,ambient:1},
    focus:{motion:'subtle',fps:'120',ripple:false,glow:false,conversation:'off',mascot:'off',compact:true,smoothCaret:true,ambient:0.35},
    eco:{motion:'off',fps:'60',ripple:false,glow:false,conversation:'off',mascot:'off',compact:false,smoothCaret:false,ambient:0}
  };
  const sliders = {
    wallOpacity:[local('Opacity','不透明度','不透明度'),28,100],
    wallBlur:[local('Blur','模糊','模糊'),4,32],
    wallDim:[local('Dim','明暗遮罩','明暗遮罩'),45,100],
    wallScrim:[local('Chat overlay','聊天遮罩','聊天遮罩'),0,100]
  };
  function normalize(input) {
    const result = {};
    for (const [name,[,,initial,options]] of Object.entries(definitions)) {
      const v = input?.[name];
      const valid = options ? options.some(([candidate]) => candidate === v) : typeof v === 'boolean';
      result[name] = valid ? v : initial;
    }
    result.wallId=typeof input?.wallId==='string' ? input.wallId : '';
    result.wallpaper=input?.wallpaper===true;
    for (const [name,[,initial,max]] of Object.entries(sliders))
      result[name]=Number.isFinite(input?.[name]) ? Math.min(max,Math.max(0,input[name])) : initial;
    return result;
  }
  function read() { return normalize(JSON.parse(localStorage.getItem(key))); }
  let value;
  try { value = read(); } catch { value = normalize(); }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'codex-prism-settings-button';
  button.textContent = title;
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-controls','codex-prism-settings');
  let dialog, status, removeMedia;
  const controls = new Map();
  const optionKey = (name, v) => name === 'smoothCaret' ? (v ? 'smooth' : 'native') : String(v);
  function refresh() {
    for (const [name, control] of controls) {
      if (control.type === 'checkbox') control.checked = value[name];
      else control.value = optionKey(name,value[name]);
      const homeOnly = name === 'glow' || name === 'ripple';
      const animated = homeOnly || name === 'rim' || name === 'conversation';
      control.disabled = (homeOnly && value.home==='off') || (animated && (!value.ambient || value.motion==='off')) ||
        ((name==='darkAura' || name==='darkAuraStyle') && !value.ambient);
      if (name==='wallpaper' || name in sliders) control.disabled=!value.wallId;
      if (name in sliders) control.nextElementSibling.textContent=value[name]+(name==='wallBlur'?' px':'%');
    }
    if (removeMedia) removeMedia.disabled=!value.wallId;
  }
  function change(patch) {
    let current = value;
    try { if (localStorage.getItem(key) !== null) current=read(); } catch {}
    value=normalize({...current,...patch});
    try { localStorage.setItem(key, JSON.stringify(value)); status.textContent=''; }
    catch { status.textContent=local('Applied in this window. Could not save.','已生效，未能保存。','已生效，未能儲存。'); }
    refresh(); onChange();
  }
  function storageChanged(event) {
    if (event.key !== key && event.key !== null) return;
    try { value=read(); } catch { return; }
    refresh(); onChange();
  }
  function element(tag, text, parent) {
    const item=document.createElement(tag);
    if (text) item.textContent=text;
    parent.append(item); return item;
  }
  function open() {
    if (!dialog) {
      dialog=element('dialog','',document.body);
      dialog.id='codex-prism-settings';
      const heading=element('h2',title,dialog);
      heading.id='codex-prism-settings-title';
      dialog.setAttribute('aria-labelledby',heading.id);
      const scenes=element('div','',dialog);
      scenes.className='prism-scenes'; scenes.setAttribute('role','group');
      scenes.setAttribute('aria-label',t('presetTitle','Scene presets'));
      for (const [id,label] of [['ultra','presetUltra'],['focus','presetFocus'],['eco','presetEco']]) {
        const b=element('button',t(label,id),scenes); b.type='button'; b.dataset.scene=id;
        b.addEventListener('click',()=>change(presets[id]));
      }
      const columns=element('div','',dialog); columns.className='prism-settings-columns';
      for (const group of [appearance,interactions]) {
        const fieldset=element('fieldset','',columns);
        element('legend',group,fieldset);
        for (const [name,[section,caption,,options]] of Object.entries(definitions)) {
          if (section!==group) continue;
          const row=element('label','',fieldset); element('span',caption,row);
          const control=element(options?'select':'input','',row);
          control.name=name; controls.set(name,control);
          if (options) for (const [v,text] of options) control.add(new Option(text,optionKey(name,v)));
          else control.type='checkbox';
          control.addEventListener('change',()=>{
            const next=options ? options.find(([v])=>optionKey(name,v)===control.value)[0] : control.checked;
            change({[name]:next});
          });
        }
      }
      const details=element('details','',dialog); details.className='prism-wallpaper-settings';
      element('summary',local('Local wallpaper','本地壁纸','本機桌布'),details);
      const pickerRow=element('label','',details);element('span',local('Image or video','图片或视频','圖片或影片'),pickerRow);
      const picker=element('input','',pickerRow);picker.type='file';picker.name='wallFile';
      picker.accept='image/png,image/jpeg,image/gif,image/webp,image/avif,video/mp4,video/webm';
      picker.addEventListener('change',async()=>{
        const file=picker.files[0]; if (!file) return;
        picker.disabled=true;
        try {const wallId=await wallpaper.save(file);change({wallId,wallpaper:true});}
        catch {status.textContent=local('Could not save the wallpaper.','壁纸保存失败。','桌布儲存失敗。');}
        finally {picker.disabled=false;picker.value='';}
      });
      const enableRow=element('label','',details);element('span',local('Show wallpaper','显示壁纸','顯示桌布'),enableRow);
      const enable=element('input','',enableRow);enable.type='checkbox';enable.name='wallpaper';controls.set('wallpaper',enable);
      enable.addEventListener('change',()=>change({wallpaper:enable.checked}));
      for (const [name,[caption,,max]] of Object.entries(sliders)) {
        const row=element('label','',details);element('span',caption,row);
        const wrap=element('span','',row);const slider=element('input','',wrap);slider.type='range';
        slider.name=name;slider.min='0';slider.max=String(max);element('output','',wrap);controls.set(name,slider);
        slider.addEventListener('input',()=>change({[name]:Number(slider.value)}));
      }
      removeMedia=element('button',local('Remove wallpaper','移除壁纸','移除桌布'),details);
      removeMedia.type='button';removeMedia.dataset.removeWallpaper='';
      removeMedia.addEventListener('click',async()=>{try {await wallpaper.erase();change({wallId:'',wallpaper:false});}
        catch {status.textContent=local('Could not remove the wallpaper.','壁纸移除失败。','桌布移除失敗。');}});
      status=element('p','',dialog); status.setAttribute('role','status');
      const footer=element('div','',dialog); footer.className='prism-settings-footer';
      const credit=element('a','Obsidian Prism · RMvdesi · GPL-3.0',footer);
      credit.href='https://github.com/RMvdesi/obsidian-prism'; credit.target='_blank'; credit.rel='noopener noreferrer';
      const actions=element('div','',footer);actions.className='prism-settings-actions';
      const portableKeys=[...Object.keys(definitions),...Object.keys(sliders)];
      const save=element('button',local('Export','导出外观','匯出外觀'),actions);
      save.type='button';save.dataset.prismExport='';
      save.addEventListener('click',()=>{
        const preferences=Object.fromEntries(portableKeys.map(k=>[k,value[k]]));
        const file=new Blob([JSON.stringify({format:'codex-prism-appearance',version:1,preferences},null,2)],{type:'application/json'});
        const link=element('a','',actions);
        link.href=URL.createObjectURL(file);link.download='Codex-Prism-appearance.json';
        link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      });
      const restore=element('button',local('Import','导入外观','匯入外觀'),actions);restore.type='button';
      const input=element('input','',actions);input.type='file';input.hidden=true;input.accept='.json,application/json';input.name='prismImport';
      restore.addEventListener('click',()=>input.click());
      input.addEventListener('change',async()=>{
        const file=input.files[0];if(!file) return;
        try {
          const data=JSON.parse(await file.text());
          if (data?.format!=='codex-prism-appearance' || data.version!==1 || !data.preferences) throw Error();
          const normalized=normalize(data.preferences);
          const keys=portableKeys.filter(k=>Object.hasOwn(data.preferences,k));
          if (!keys.length || keys.some(k=>data.preferences[k]!==normalized[k])) throw Error();
          change(Object.fromEntries(keys.map(k=>[k,normalized[k]])));
        } catch { status.textContent=local('Could not import this appearance file.','无法导入此外观文件。','無法匯入此外觀設定檔。'); }
        finally {input.value='';}
      });
      const close=element('button',local('Done','完成','完成'),actions); close.type='button'; close.dataset.prismDone='';
      close.addEventListener('click',()=>dialog.close());
    }
    refresh();
    if (!dialog.open) { button.focus({preventScroll:true}); dialog.showModal(); }
  }
  window.addEventListener('storage', storageChanged);
  button.addEventListener('click',open);
  return {
    get value() { return value; },
    mount(sidebar) {
      if (sidebar && button.parentElement !== sidebar) sidebar.append(button);
      else if (!sidebar && button.isConnected) button.remove();
    },
    dispose() { window.removeEventListener('storage',storageChanged); dialog?.remove(); button.remove(); }
  };
}
