/* ==========================================================================
   shared/app.js  |  BAC on a phone, and as a Home Screen app (every BAC page)
   Opened from the Home Screen, a BAC page has no browser around it: no Back button, no address bar, no reload.
   This file makes sure you can always get out of every window and back to the games:

     - <html> gets the class "bac-app" in the Home Screen app (and "bac-ios" on iPhones and iPads), for each game's CSS
     - the phone's Back button or swipe (Android, and every browser) closes the window on top instead of leaving the page

   Each game lists the windows that Back can close:
     BACApp.layer({ el: () => the window's element, or null while it's closed, close(el) { ... }, z })
         z (optional) puts it above or below the others: by default it's the element's own z-index
         close() may leave the window open (a choice you have to make): Back then does nothing there
     BACApp.layers([[selector, close button selector], ...])
         the short way: open while the selector matches something, closed by clicking its close button
   The Stamp Book, the Friends window and Player activity are built in.
   Load this in the <head>: it only reads the page when Back is pressed or a window opens or closes.
   ========================================================================== */
const BACApp = (() => {
  const mm = q => { try { return matchMedia(q).matches; } catch (e) { return false; } };
  const app = navigator.standalone === true || mm("(display-mode: standalone)") || mm("(display-mode: fullscreen)");
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const html = document.documentElement;
  if (app) html.classList.add("bac-app");
  if (ios) html.classList.add("bac-ios");

  /* ---------- feeling like an app: no double-tap zoom, no text-select or "Copy / Look Up" bubbles on buttons and pictures,
     no pull-down bounce, no zooming in when you type. Pinch zoom still works, and text you'd want to copy can still be selected. ---------- */
  const st = document.createElement("style");
  st.textContent = "button,a,[role=button],summary,label{touch-action:manipulation}"
    + "html.bac-app{touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%}"
    + "html.bac-app,html.bac-app body{overscroll-behavior:none}"
    + "html.bac-app button,html.bac-app [role=button],html.bac-app img,html.bac-app svg,html.bac-app canvas{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}"
    // iPhones zoom the whole page in when you tap a box with small text in it, and it stays zoomed (with no browser around it, that's
    // hard to undo): text boxes get iPhone-sized text instead
    + "html.bac-ios input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=button]):not([type=submit]),html.bac-ios select,html.bac-ios textarea{font-size:max(16px,1em)!important}";
  (document.head || html).appendChild(st);

  /* ---------- the windows Back can close ---------- */
  const list = [];
  let order = 0;
  function layer(o) { if (o && typeof o.el === "function") { o.at = 0; list.push(o); queue(); } return o; }
  function layers(pairs) {
    (pairs || []).forEach(([sel, btn, z]) => layer({
      z, el: () => document.querySelector(sel),
      close(el) { const b = btn && (el.querySelector(btn) || document.querySelector(btn)); if (b && b.getClientRects().length) b.click(); },   // (never a hidden button)
    }));
  }
  const shown = el => { if (!el || !el.isConnected || el.hidden) return false; const s = getComputedStyle(el); return s.display !== "none" && s.visibility !== "hidden"; };
  function opened() {
    const out = [];
    for (const o of list) {
      let el = null; try { el = o.el(); } catch (e) {}
      if (shown(el)) { if (!o.at) o.at = ++order; out.push({ o, el }); } else o.at = 0;
    }
    return out;
  }
  const zOf = x => (x.o.z != null ? x.o.z : parseInt(getComputedStyle(x.el).zIndex, 10) || 0);
  function topOf(open) {   // the highest; if two are level, the one opened last
    let best = null, bz = -Infinity;
    for (const x of open) { const z = zOf(x); if (!best || z > bz || (z === bz && x.o.at > best.o.at)) { best = x; bz = z; } }
    return best;
  }

  /* ---------- Back: while anything is open there's one extra history entry. Back takes it away (so the browser stays on
     this page) and closes the window on top; it comes back if something is still open. A window closed with its own
     button takes the entry away again, so the next Back leaves the page as usual. ---------- */
  let guard = false, skip = 0, skipT = 0, raf = 0;
  let stale = false; try { stale = !!(history.state && history.state.bacApp); } catch (e) {}   // left over from before a reload
  function sync() {
    raf = 0;
    if (skip) return;   // still stepping back off our entry
    const open = opened();
    if (open.length && !guard) { try { history.pushState({ bacApp: 1 }, ""); guard = true; } catch (e) {} }
    else if (!open.length && guard) {
      guard = false;
      try {
        if (history.state && history.state.bacApp) {
          skip++; clearTimeout(skipT); skipT = setTimeout(() => { skip = 0; queue(); }, 1500);
          history.back();
        }
      } catch (e) { skip = 0; }
    }
  }
  function queue() { if (!raf) raf = requestAnimationFrame(sync); }
  addEventListener("popstate", () => {
    if (skip) { skip--; if (!skip) clearTimeout(skipT); queue(); return; }
    if (!guard) {
      // nothing of ours is open: if a leftover entry from before a reload is what we just left, keep going back
      if (stale) { stale = false; if (!opened().length) try { history.back(); } catch (e) {} }
      return;
    }
    guard = false;
    const t = topOf(opened());
    if (t) { try { t.o.close(t.el); } catch (e) {} }
    queue();   // still something open (or the window wouldn't close): the entry goes back on
  });
  // watch for windows opening and closing (cheap: just a few checks, at most once a frame)
  const watch = () => {
    if (!document.body) return;
    new MutationObserver(queue).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "open"] });
    setInterval(queue, 800);   // and anything that opens some other way
    addEventListener("pageshow", queue);
  };
  if (document.body) watch(); else document.addEventListener("DOMContentLoaded", watch);

  /* ---------- the shared windows ---------- */
  layer({ el: () => document.querySelector(".bs.on"), z: 6000,    // the Stamp Book: a stamp's close-up first, then the book
    close(el) { const d = el.querySelector("#bs-detail:not([hidden])"); if (d) d.click(); else if (window.BACStamps) BACStamps.close(); } });
  layer({ el: () => document.querySelector(".sx.on"), z: 5000,    // Friends: one step back, then closed
    close(el) { const b = el.querySelector(".sx-back"); if (b) b.click(); else if (window.BACSocial) BACSocial.close(); } });
  layer({ el: () => document.querySelector(".ba-bg:not([hidden])"), z: 9000,
    close(el) { const b = el.querySelector("[data-x]"); if (b) b.click(); } });

  return { app, ios, layer, layers, sync: queue };
})();
window.BACApp = BACApp;
