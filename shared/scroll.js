/* ==========================================================================
   shared/scroll.js  |  BAC custom scrollbars, the same in every BAC game
   Phones hide scrollbars until you scroll, so it's easy to miss that a window has more in it.
   These are always visible (when there's something to scroll), on every device, and you can drag them.

     BACScroll.auto(selectors)        attach to everything matching (now, and whatever shows up later), and to the page itself
     BACScroll.attach(el, { axis, color, track })   one element: axis "y" (default) or "x"; colors are optional
     BACScroll.refresh()              re-measure now (after you change a window's contents)

   How it works: each bar is a small fixed-position element in one layer on top of the page, lined up with
   its scrolling box. A bar hides itself when its box can't scroll, isn't on screen, or something covers it
   (a window opened on top). The box keeps scrolling the normal way (touch, wheel, keys): the bar just follows.
   Only boxes whose CSS makes them scroll (overflow auto/scroll) get a bar.
   Needs shared/scroll.css.
   ========================================================================== */
const BACScroll = (() => {
  const items = new Set(), no = new WeakSet();   // no = matched, but doesn't scroll (checked once)
  let layer = null, sel = "", queued = false, scanT = 0, timer = 0;
  const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  function ensureLayer() {
    if (layer || !document.body) return !!layer;
    layer = document.createElement("div"); layer.className = "csb-layer"; layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer); return true;
  }
  const scrolls = (el, axis) => { const s = getComputedStyle(el), o = axis === "x" ? s.overflowX : s.overflowY; return o === "auto" || o === "scroll"; };

  function attach(el, o) {
    o = o || {};
    if (!el || el.__csb || no.has(el) || !ensureLayer()) return;
    const axis = o.axis === "x" ? "x" : "y", doc = el === document.documentElement;
    if (!doc && !o.force && !scrolls(el, axis)) { no.add(el); return; }
    const t = document.createElement("div"); t.className = "csb csb-" + axis; t.innerHTML = "<i></i>"; t.hidden = true;
    if (o.color) t.style.setProperty("--csb-thumb", o.color);
    if (o.track) t.style.setProperty("--csb-track", o.track);
    layer.appendChild(t);
    const it = { el, axis, t, th: t.firstChild, len: 0, room: 0, max: 0, doc };
    el.__csb = it; el.classList.add("csb-host"); items.add(it);
    if (!doc) el.addEventListener("scroll", () => place(it), { passive: true });   // (the page's own scrolling is caught by the window listener)
    drag(it);
    queue();
  }

  /* ---------- line a bar up with its box ---------- */
  const fixedUp = n => { for (; n && n !== document.body && n !== document.documentElement; n = n.parentElement) { if (getComputedStyle(n).position === "fixed") return true; } return false; };
  function covered(it, r) {   // is something else on top of this box (another window, the Stamp Book...)? Checked in the part that's on screen
    if (it.doc) {   // the page itself: covered when a window (something fixed in place) is over its right edge
      const hits = document.elementsFromPoint ? document.elementsFromPoint(innerWidth - 12, innerHeight / 2) : [document.elementFromPoint(innerWidth - 12, innerHeight / 2)];
      const top = hits.find(h => h && !(h.closest && h.closest(".csb-layer")));
      return !!(top && fixedUp(top));
    }
    const top0 = Math.max(0, r.top), bot0 = Math.min(innerHeight, r.bottom), l0 = Math.max(0, r.left), r0 = Math.min(innerWidth, r.right);
    if (bot0 - top0 < 8 || r0 - l0 < 8) return true;
    const x = it.axis === "y" ? r0 - 5 : (l0 + r0) / 2, y = it.axis === "y" ? (top0 + bot0) / 2 : bot0 - 4;
    const hits = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
    const top = hits.find(h => h && !(h.closest && h.closest(".csb-layer")));
    return !(top && (top === it.el || it.el.contains(top)));
  }
  function place(it) {
    const el = it.el, t = it.t, v = it.axis === "y";
    if (!el.isConnected) { drop(it); return; }
    const r = it.doc ? { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: innerHeight, width: document.documentElement.clientWidth, height: innerHeight } : el.getBoundingClientRect();
    const size = it.doc ? innerHeight : v ? el.clientHeight : el.clientWidth, full = v ? el.scrollHeight : el.scrollWidth, max = full - size;
    if (r.width < 12 || r.height < 12 || max <= 2 || (it.doc && getComputedStyle(el).overflowY === "hidden") || covered(it, r)) { if (!t.hidden) t.hidden = true; return; }
    const room = Math.max(10, (v ? r.height : r.width) - 8), len = Math.max(v ? 26 : 34, Math.round(room * size / full)), pos = it.doc ? scrollY : v ? el.scrollTop : el.scrollLeft;
    const off = Math.round((room - len) * Math.min(1, Math.max(0, pos / max)));
    it.len = len; it.room = room; it.max = max;
    if (v) { t.style.left = (r.right - 9) + "px"; t.style.top = (r.top + 4) + "px"; t.style.height = room + "px"; t.style.width = ""; it.th.style.height = len + "px"; it.th.style.transform = `translateY(${off}px)`; }
    else { t.style.left = (r.left + 4) + "px"; t.style.top = (r.bottom - 7) + "px"; t.style.width = room + "px"; t.style.height = ""; it.th.style.width = len + "px"; it.th.style.transform = `translateX(${off}px)`; }
    if (t.hidden) t.hidden = false;
  }
  function drop(it) { items.delete(it); it.t.remove(); if (it.el) { it.el.__csb = null; it.el.classList.remove("csb-host"); } }
  function all() { queued = false; items.forEach(place); }
  function queue() { if (queued) return; queued = true; requestAnimationFrame(all); }

  /* ---------- dragging the bar (and tapping the track to jump a page) ---------- */
  function drag(it) {
    const t = it.t, v = it.axis === "y";
    t.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      const el = it.el, tgt = it.doc ? window : el, start = v ? e.clientY : e.clientX, s0 = it.doc ? scrollY : v ? el.scrollTop : el.scrollLeft;
      if (e.target !== it.th) {   // the track: a page toward where you tapped
        const r = it.th.getBoundingClientRect(), before = v ? e.clientY < r.top : e.clientX < r.left, page = (it.doc ? innerHeight : v ? el.clientHeight : el.clientWidth) * 0.85;
        tgt.scrollBy({ [v ? "top" : "left"]: before ? -page : page, behavior: reduced() ? "auto" : "smooth" });
        return;
      }
      t.classList.add("on"); try { t.setPointerCapture(e.pointerId); } catch (er) {}
      const move = ev => { const d = (v ? ev.clientY : ev.clientX) - start, k = it.max / Math.max(1, it.room - it.len); if (it.doc) scrollTo(scrollX, s0 + d * k); else if (v) el.scrollTop = s0 + d * k; else el.scrollLeft = s0 + d * k; };
      const up = () => { t.classList.remove("on"); t.removeEventListener("pointermove", move); t.removeEventListener("pointerup", up); t.removeEventListener("pointercancel", up); };
      t.addEventListener("pointermove", move); t.addEventListener("pointerup", up); t.addEventListener("pointercancel", up);
    });
  }

  /* ---------- finding boxes (windows open and close all the time) ---------- */
  function scan() {
    scanT = 0;
    items.forEach(it => { if (!it.el.isConnected) drop(it); });
    if (sel) document.querySelectorAll(sel).forEach(el => attach(el));
    queue();
  }
  function soon() { if (!scanT) scanT = setTimeout(scan, 120); }
  function auto(s) {
    sel = sel ? sel + "," + s : s;
    const go = () => {
      attach(document.documentElement);   // the page itself
      scan();
      new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
    };
    if (document.body) go(); else addEventListener("DOMContentLoaded", go);
  }
  // keep the bars lined up: page scrolls, resizes, animations ending, and a slow tick for anything else
  addEventListener("scroll", queue, { passive: true, capture: true });
  addEventListener("resize", queue);
  addEventListener("animationend", queue, true); addEventListener("transitionend", queue, true);
  addEventListener("pointerup", queue, true); addEventListener("keyup", queue, true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) queue(); });
  timer = setInterval(() => { if (!document.hidden && items.size) queue(); }, 400);

  return { auto, attach, refresh: queue, get count() { return items.size; } };
})();
window.BACScroll = BACScroll;
