/* Codex adaptation of Obsidian Prism's five-stage stream choreography, RMvdesi, 2026-12-03. GPL-3.0-only. */
function createCodexStreamFade() {
  const stageMs = 60, maxRanges = 48;
  const active = '[data-talvt-turn-state="in_progress"],[data-live-response-surface]';
  const prose = '[data-markdown-text-style="assistant-message"]';
  const skip = 'pre,code,button,[role="button"],[contenteditable="true"],[aria-hidden="true"],[hidden]';
  const names = Array.from({length:5},(_,i)=>'ag-stream-f'+i);
  const ranges = new Map();
  let roots = [], buckets, timer = 0;

  function advance() {
    timer = 0;
    const now = performance.now();
    let next = Infinity;
    for (const [range,item] of ranges) {
      const stage = Math.floor((now-item.start)/stageMs);
      if (document.hidden || stage>=5 || !item.node.isConnected || range.collapsed) {
        buckets[item.stage].delete(range);
        ranges.delete(range);
      } else {
        if (stage!==item.stage) {
          buckets[item.stage].delete(range); buckets[stage].add(range); item.stage=stage;
        }
        next = Math.min(next,item.start+(stage+1)*stageMs);
      }
    }
    if (ranges.size) timer = setTimeout(advance,Math.max(1,Math.ceil(next-now)));
  }
  function add(node,offset) {
    const parent=node.parentElement;
    if (!parent?.closest(prose) || parent.closest(skip) || offset>=node.length || !/\S/.test(node.data.slice(offset))) return;
    if (!buckets) {
      buckets = names.map(name=>{ const bucket = new Highlight(); CSS.highlights.set(name,bucket); return bucket; });
    }
    if (ranges.size>=maxRanges) {
      const oldest=ranges.keys().next().value;
      buckets[ranges.get(oldest).stage].delete(oldest); ranges.delete(oldest);
    }
    const range=document.createRange();
    range.setStart(node,offset); range.setEnd(node,node.length);
    buckets[0].add(range);
    ranges.set(range,{node,start:performance.now(),stage:0});
    if (!timer) timer=setTimeout(advance,stageMs);
  }
  function changes(records) {
    if (document.hidden) return;
    const offsets=new Map();
    for (const change of records) {
      if (change.type==='characterData') {
        const node=change.target, before=change.oldValue || '';
        if (node.data.startsWith(before) && !offsets.has(node)) offsets.set(node,before.length);
      } else {
        const before=[...change.removedNodes].map(n=>n.textContent).join('');
        let same=0;
        for (const node of change.addedNodes) {
          const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
          for (let t=node.nodeType===3 ? node : walker.nextNode(); t; t=walker.nextNode()) {
            let i=0;
            while (same<before.length && i<t.length && before[same]===t.data[i]) { same++; i++; }
            if (i<t.length) same=before.length;
            offsets.set(t,i);
          }
        }
      }
    }
    for (const [node,offset] of offsets) if (node.isConnected) add(node,offset);
  }
  const observer=new MutationObserver(changes);
  function dispose() {
    observer.disconnect(); roots=[];
    clearTimeout(timer); timer=0; ranges.clear();
    if (buckets) names.forEach((name,i)=>{ if (CSS.highlights.get(name)===buckets[i]) CSS.highlights.delete(name); });
    buckets=null;
  }
  return {dispose,sync(scope,enabled) {
    const next=scope && enabled && !document.hidden && globalThis.Highlight && globalThis.CSS?.highlights
      ? [...scope.querySelectorAll(active)].filter(el=>!el.parentElement.closest(active)) : [];
    if (next.length===roots.length && next.every((el,i)=>el===roots[i])) return;
    dispose(); roots=next;
    for (const root of roots) observer.observe(root,{subtree:true,childList:true,characterData:true,characterDataOldValue:true});
  }};
}
