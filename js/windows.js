/* ==========================================================================
   windows.js  |  MOVE AND RESIZE THE POP-OUT WINDOWS (Friends panel, minigame window)
   On a computer: drag the title bar to move the window (double-click the title bar to put it back). The position is remembered on this device.
   The Friends panel also gets a ⤢ button that cycles small / bigger / biggest (on a phone it just toggles full height).
   The minigame window has its own ⤢ button (see mg.js).
   ========================================================================== */
(() => {
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const narrow = () => innerWidth <= 700;
function place(el, key) {          // put the window where it was left, kept fully on screen; on a phone it is always at its normal spot
  if (narrow()) { ["left", "top", "right", "bottom"].forEach(p => el.style[p] = ""); return; }
  let o = null; try { o = JSON.parse(get(key) || "null"); } catch (e) {}
  if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.y)) return;
  const r = el.getBoundingClientRect(); if (!r.width) return;
  el.style.left = Math.max(0, Math.min(o.x, innerWidth - r.width)) + "px"; el.style.top = Math.max(0, Math.min(o.y, innerHeight - r.height)) + "px"; el.style.right = "auto"; el.style.bottom = "auto";
}
function movable(el, handle, key) {
  handle.classList.add("winh"); handle.title = handle.title || "Drag to move (double-click to reset)";
  let d = null;
  handle.addEventListener("pointerdown", e => {
    if (narrow() || e.button !== 0 || e.target.closest("button, input, a, select, textarea")) return;
    const r = el.getBoundingClientRect(); d = { sx: e.clientX, sy: e.clientY, x: r.left, y: r.top, w: r.width, h: r.height };
    el.style.left = r.left + "px"; el.style.top = r.top + "px"; el.style.right = "auto"; el.style.bottom = "auto";
    try { handle.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault();
  });
  handle.addEventListener("pointermove", e => { if (!d) return;
    el.style.left = Math.max(0, Math.min(d.x + e.clientX - d.sx, innerWidth - d.w)) + "px"; el.style.top = Math.max(0, Math.min(d.y + e.clientY - d.sy, innerHeight - d.h)) + "px"; });
  const end = () => { if (!d) return; d = null; const r = el.getBoundingClientRect(); set(key, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) })); };
  handle.addEventListener("pointerup", end); handle.addEventListener("pointercancel", end);
  handle.addEventListener("dblclick", e => { if (e.target.closest("button, input, a")) return; try { localStorage.removeItem(key); } catch (_) {} ["left", "top", "right", "bottom"].forEach(p => el.style[p] = ""); });
  const again = () => place(el, key);
  addEventListener("resize", again);
  new MutationObserver(again).observe(el, { attributes: true, attributeFilter: ["class"] });                  // when it opens
  if (window.ResizeObserver) new ResizeObserver(again).observe(el);                                           // when it gets bigger or smaller
}
/* Friends panel */
const fr = document.getElementById("frp");
if (fr) {
  const head = fr.querySelector(".frh"), x = document.getElementById("frx");
  if (head && x) {
    const box = document.createElement("span"); box.className = "frhb"; head.appendChild(box);
    const z = document.createElement("button"); z.id = "frz"; z.setAttribute("aria-label", "Change size"); z.title = "Bigger / smaller"; z.textContent = "⤢";
    box.append(z, x);
    let n = Math.max(0, Math.min(2, parseInt(get("bac-frz"), 10) || 0));
    const apply = () => { fr.classList.toggle("z1", n === 1); fr.classList.toggle("z2", n === 2); };
    z.onclick = () => { n = (n + 1) % 3; set("bac-frz", n); apply(); };
    apply(); movable(fr, head, "bac-win-frp");
  }
}
/* minigame window */
const mgw = document.getElementById("mg"), mgh = mgw && mgw.querySelector(".mgh");
if (mgw && mgh) movable(mgw, mgh, "bac-win-mg");
})();
