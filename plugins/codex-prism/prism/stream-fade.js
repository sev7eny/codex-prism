/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Codex adaptation of Obsidian Prism's five-stage stream choreography, RMvdesi, 2026-12-03. GPL-3.0-only. */
/* Modified 2026-12-12 for the unofficial Codex port: skip excluded batches and bound native range allocations. */
function createCodexStreamFade() {
  const stageMs = globalThis.__prismTime.ms.STREAM, maxRanges = 48;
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
  function eligible(node,offset) {
    if (!node.isConnected || offset>=node.length) return false;
    const parent=node.parentElement;
    return parent?.closest(prose) && !parent.closest(skip) && /\S/.test(node.data.slice(offset));
  }
  function add(node,offset) {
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
        if (!offsets.has(node) && node.data.startsWith(before)) offsets.set(node,before.length);
        continue;
      }
      const {addedNodes,removedNodes,target}=change;
      // Code highlighters can replace thousands of tokens in one operation.
      // Their parent excludes every token. Do not read old text or walk them.
      if (!addedNodes.length || target.closest?.(skip)) continue;
      let before='';
      for (let i=0; i<removedNodes.length; i++) before+=removedNodes[i].textContent || '';
      let same=0;
      for (const node of addedNodes) {
        const walker=node.nodeType===3 ? null : document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
        for (let t=walker ? walker.nextNode() : node; t; t=walker?.nextNode()) {
          let i=0;
          if (same<before.length) {
            const text=t.data;
            if (!same && text.startsWith(before)) i=before.length;
            else if (before.startsWith(text,same)) i=text.length;
            else while (same+i<before.length && i<text.length && before[same+i]===text[i]) i++;
            same=i<text.length ? before.length : same+i;
          }
          offsets.set(t,i);
        }
      }
    }
    if (offsets.size<=maxRanges) {
      for (const [node,offset] of offsets) if (eligible(node,offset)) add(node,offset);
      return;
    }
    // Only the final maxRanges eligible entries would survive this batch.
    // Keep order, but avoid creating and immediately discarding native ranges.
    const nodes=Array.from(offsets.keys()), tail=[];
    for (let i=nodes.length-1; i>=0 && tail.length<maxRanges; i--) {
      if (eligible(nodes[i],offsets.get(nodes[i]))) tail.push(nodes[i]);
    }
    for (let i=tail.length-1; i>=0; i--) add(tail[i],offsets.get(tail[i]));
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
