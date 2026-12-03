/* Codex adaptation 2026-12-03: editor selection, native fallback and scaled caret geometry. Obsidian Prism, RMvdesi. GPL-3.0-only. */
// Obsidian Prism — FastDOM Smooth Typing Caret Engine
// Separates measure & mutate phases with zero forced layout reflow.

(function (G) {
  'use strict';
  if (!G) return;

  const BLOCK_RE = /^(P|DIV|BLOCKQUOTE|UL|OL|LI|PRE|H[1-6]|HR)$/i;
  const ZWSP_RE = /^[\u200b\ufeff]*$/;
  const A_CARET = 'data-ag-cs-smooth-caret';
  const A_HOST = 'data-ag-cs-caret-host';
  const A_VIS = 'data-ag-cs-caret-visible';
  const A_TYP = 'data-ag-cs-caret-typing';
  const S_CARET = '.ag-cs-smooth-caret';
  const M = Math;
  const isFn = (v) => typeof v === 'function';
  const isNum = (v) => typeof v === 'number';
  const isEl = (n) => n?.nodeType === 1;
  const isTxt = (n) => n?.nodeType === 3;
  const getDoc = () => (typeof document < 'u' ? document : null);
  const rAF = (cb) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : 0);
  const rectOf = (n) => (n && isFn(n.getBoundingClientRect) ? n.getBoundingClientRect() : null);
  const rmAttr = (el, k) => { if (el?.hasAttribute?.(k)) el.removeAttribute(k); };
  const isBlockEl = (n) => !!(isEl(n) && BLOCK_RE.test(n.nodeName || n.tagName || ''));
  const isDecoEl = (n) => !!n?.matches?.('img,[contenteditable="false"],[data-lexical-decorator]');
  const txtOf = (n) => n.data ?? n.nodeValue ?? '';
  const isBlankTxt = (n) => ZWSP_RE.test(txtOf(n));
  const cnLen = (n, d = -1) => n?.childNodes?.length ?? d;
  const newWM = () => new WeakMap();
  const prevSib = (n) => {
    if (!n) return null;
    if (n.previousSibling !== undefined) return n.previousSibling;
    const kids = n.parentNode?.childNodes;
    if (!kids) return null;
    for (let i = kids.length; --i > 0;) if (kids[i] === n) return kids[i - 1];
    return null;
  };

  function snapDevicePx(value, dpr = 1) {
    const v = +value || 0, n = +dpr, d = n > 0 && isFinite(n) ? M.min(4, n) : 1;
    return +(M.round(v * d) / d).toFixed(3);
  }

  function createSmoothCaretController({ isDestroyed, isEnabled, setAttrIfChanged, runGuardedMut }) {
    let tm = null, raf = 0, blinkAt = 0;
    let pTyp = false, pRef = false, pScr = false;
    let mEpoch = 1, sEpoch = 1, edList = [], scanAt = 0;
    const prevSt = newWM(), cNode = newWM(), sigCache = newWM();
    const isDead = () => isDestroyed() || !isEnabled();
    const cAF = () => { if (raf && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(raf); raf = 0; } };

    function teardown() {
      if (tm) { clearTimeout(tm); tm = null; }
      cAF();
      blinkAt = scanAt = 0;
      pTyp = pRef = pScr = false;
      edList = [];
      const doc = getDoc();
      if (!doc) return;
      doc.querySelectorAll(S_CARET).forEach((n) => n.remove());
      for (const a of [A_CARET, A_HOST]) doc.querySelectorAll(`[${a}]`).forEach((n) => n.removeAttribute(a));
    }

    function bumpMetricsEpoch() { mEpoch += 1; scanAt = 0; queue(false, false, true, true); }
    function invalidateSelection() { sEpoch += 1; }

    function measureBox(ed, range) {
      const text = range?.startContainer;
      if (!range?.collapsed || !isTxt(text) || !ed.contains(text) || isBlankTxt(text)) return null;
      if (text.parentElement.closest('[contenteditable="false"],[data-lexical-decorator]')) return null;
      if ((range.startOffset === 0 && isDecoEl(text.previousSibling)) ||
          (range.startOffset === text.length && isDecoEl(text.nextSibling))) return null;

      // A single text caret rectangle uses the shaping engine's font and baseline.
      // Empty paragraphs, attachment selections and ambiguous visual positions use the native caret.
      const rects = range.getClientRects();
      if (rects.length !== 1 || rects[0].height <= 0) return null;
      const caretRect = rects[0], editorRect = ed.getBoundingClientRect();
      if (caretRect.top < editorRect.top - 1 || caretRect.bottom > editorRect.bottom + 1 ||
          caretRect.left < editorRect.left - 1 || caretRect.left > editorRect.right + 1) return null;
      const fontSize = parseFloat(getComputedStyle(text.parentElement).fontSize);
      return { collapsed: true, left: caretRect.left, top: caretRect.top, height: caretRect.height, fontSize };
    }

    function resolveEditors(doc, ae, refresh) {
      const now = Date.now();
      if (!refresh && edList.length && now - scanAt < 1200 && edList.every((e) => e && e.isConnected !== false) && (!(ae?.isContentEditable || ae?.getAttribute?.('contenteditable') === 'true') || edList.includes(ae))) return edList;
      edList = [...doc.querySelectorAll('[data-prism-composer] [contenteditable="true"]')];
      scanAt = now;
      return edList;
    }

    function measureSnapshot(refresh, checkScroll = true) {
      const doc = getDoc();
      if (isDead() || !doc) return null;
      const ae = doc.activeElement, editors = resolveEditors(doc, ae, refresh);
      if (!editors.length) return null;
      const sel = isFn(doc.getSelection) ? doc.getSelection() : null, list = [];
      for (const ed of editors) {
        const host = ed.parentElement;
        if (!host) continue;
        const focused = ae === ed || !!(ae && ed.contains?.(ae));
        if (!focused) {
          sigCache.delete(ed);
          const cc = cNode.get(host);
          const vis = cc && cc.isConnected !== false ? cc.getAttribute?.(A_VIS) === '1' : !!host.querySelector?.(`${S_CARET}[${A_VIS}="1"]`);
          if (ed.hasAttribute?.(A_CARET) || vis) list.push([ed, host]);
          continue;
        }
        let scrolledOnly = false;
        const rc = sel?.rangeCount || 0;
        const r0 = rc && isFn(sel.getRangeAt) ? sel.getRangeAt(0) : null;
        const col = r0?.collapsed ?? (rc ? !!sel.isCollapsed : true);
        const fn = r0?.endContainer ?? (rc ? sel.focusNode : null);
        const fo = isNum(r0?.endOffset) ? r0.endOffset : rc ? sel.focusOffset : -1;
        const cc = ed.children?.length ?? cnLen(ed, 0);
        const fp = fn && fn !== ed ? fn.parentNode : null, gp = fp && fp !== ed ? fp.parentNode : null;
        const lLen = typeof fn?.nodeValue === 'string' ? fn.nodeValue.length : cnLen(fn, cc);
        const pn = fn && fn !== ed ? (isEl(fn) && fo > 0 ? fn.childNodes?.[fo - 1] || null : prevSib(fn) || (fp && !isBlockEl(fp) ? prevSib(fp) : null)) : null;
        const pk = pn && pn !== ed && !isTxt(pn) ? cnLen(pn, 0) : 0;
        const pSig = !pn || pn === ed ? -1 : isTxt(pn) ? txtOf(pn).length : `${pk}:${!isBlockEl(pn) && (isDecoEl(pn) || pk <= 8) && typeof pn.textContent === 'string' ? pn.textContent.length : 0}`;
        const sigStr = [mEpoch, sEpoch, rc, col ? 1 : 0, fo, cc, lLen, cnLen(fp), cnLen(gp), pSig].join(':');
        const prev = sigCache.get(ed);
        const same = !refresh && !!prev && (ed.hasAttribute?.(A_CARET) || prev[4]) && prev[0] === sigStr && prev[1] === fn && prev[2] === pn;
        if (same && !checkScroll) continue;
        const hsl = host.scrollLeft || 0, hst = host.scrollTop || 0;
        const scKey = `${ed.scrollLeft || 0},${ed.scrollTop || 0},${hsl},${hst}`;
        if (same) {
          if (prev[3] === scKey) continue;
          scrolledOnly = true;
        }
        const measured = measureBox(ed, r0);
        const hostRect = measured && host.offsetWidth && host.offsetHeight ? rectOf(host) : null;
        const scaleX = hostRect && hostRect.width / host.offsetWidth;
        const scaleY = hostRect && hostRect.height / host.offsetHeight;
        sigCache.set(ed, [sigStr, fn, pn, scKey, !(measured?.collapsed && hostRect)]);
        list.push([ed, host, focused, measured, hostRect, host.clientLeft || 0, host.clientTop || 0, hsl, hst, scaleX, scaleY, scrolledOnly || checkScroll]);
      }
      return list;
    }

    function applyMutations(snapList, isTyping) {
      if (isDead()) { teardown(); return; }
      const doc = getDoc();
      if (!snapList?.length || !doc) return;
      runGuardedMut(() => {
        const dpr = (typeof window < 'u' && +window.devicePixelRatio) || 1;
        for (const [ed, host, focused, measured, hostRect, cl, ct, sl, st, scaleX, scaleY, scrolledOnly] of snapList) {
          let caret = cNode.get(host);
          if (!caret || caret.parentElement !== host) caret = host.querySelector(S_CARET);
          if (!focused || !measured || !scaleX || !scaleY) {
            rmAttr(caret, A_VIS);
            rmAttr(ed, A_CARET);
            continue;
          }
          setAttrIfChanged(host, A_HOST, '1');
          if (!caret) {
            caret = doc.createElement('div');
            caret.className = S_CARET.slice(1);
            caret.setAttribute('aria-hidden', 'true');
            caret.setAttribute('data-ag-no-i18n', '');
            host.appendChild(caret);
          }
          cNode.set(host, caret);
          const x = snapDevicePx((measured.left - hostRect.left) / scaleX - cl + sl, dpr * scaleX);
          const line = measured.height / scaleY;
          const h = snapDevicePx(M.min(line, measured.fontSize || line), dpr * scaleY);
          const y = snapDevicePx((measured.top - hostRect.top) / scaleY + (line - h) / 2 - ct + st, dpr * scaleY);
          const prev = prevSt.get(caret), cs = caret.style, tr = `translate3d(${x}px, ${y}px, 0)`, hs = `${h}px`;
          const moved = !prev || prev[0] !== x || prev[1] !== y;

          if (caret.getAttribute(A_VIS) !== '1' || scrolledOnly) {
            cs.transition = 'none'; cs.transform = tr; cs.height = hs;
            if (!rAF(() => { if (caret.isConnected) cs.transition = ''; })) cs.transition = '';
          } else {
            if (moved) cs.transform = tr;
            if (!prev || prev[2] !== h) cs.height = hs;
          }
          prevSt.set(caret, [x, y, h]);
          setAttrIfChanged(caret, A_VIS, '1');
          setAttrIfChanged(ed, A_CARET, '1');
          const now = Date.now(), ms = isTyping ? 420 : prev && moved && now - blinkAt >= 60 ? 220 : 0;
          if (ms) {
            blinkAt = now;
            setAttrIfChanged(caret, A_TYP, '1');
            if (tm) clearTimeout(tm);
            tm = setTimeout(() => { tm = null; if (caret.isConnected) caret.removeAttribute(A_TYP); }, ms);
          }
        }
      });
    }

    function sync(isTyping, refresh, checkScroll = true) {
      if (isDead()) { teardown(); return; }
      applyMutations(measureSnapshot(refresh, checkScroll), isTyping);
    }

    function queue(isTyping, immediate, refresh, isScroll) {
      if (isDead()) return;
      pTyp ||= !!isTyping; pRef ||= !!refresh; pScr ||= !!isScroll;
      cAF();
      const run = () => { const t = pTyp, r = pRef, s = pScr; pTyp = pRef = pScr = false; sync(t, r, s); };
      immediate ? run() : (raf = rAF(() => { raf = 0; run(); }));
    }

    return { teardown, bumpMetricsEpoch, invalidateSelection, measureSnapshot, applyMutations, sync, queue };
  }

  const api = { createSmoothCaretController, snapDevicePx };
  if (typeof module === 'object' && module.exports) module.exports = api;
  G.__agPrismSmoothCaret = api;
})(typeof globalThis < 'u' ? globalThis : window);
