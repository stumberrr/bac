/* ==========================================================================
   settings.js  |  THE SETTINGS SCREEN, THE PAUSE BUTTON, LURK MODE, REEL SUBTITLES
   The values themselves (SET, paused) live at the top of js/game.js so the game loop can read them. This file is only the screen.
   Settings are saved on this device (localStorage "bac-set"), not in the game save, so they don't travel between devices.
   ========================================================================== */
(() => {
const m = $("setm"), open = () => { Aud.setVol(); paint(); m.classList.add("show"); }, close = () => m.classList.remove("show");
$("vmb").onclick = open; $("vmx").onclick = close; m.onclick = e => { if (e.target === m) close(); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && m.classList.contains("show")) close(); });
$("lurk-pct").textContent = Math.round(LURK_MULT*100) + "%";

/* ---------- the plain on/off settings ---------- */
$("set-pause").onchange = e => { SET.pauseHidden = e.target.checked; saveSet(); lastTick = Date.now(); };
$("set-cc").onchange = e => { SET.cc = e.target.checked; saveSet(); capsApply(); };

/* ---------- pause ---------- */
const pm = $("pzm");
function setPause(on) {
  if (on) {
    if (cutOn || ended || pickOpen || (typeof mgOpen !== "undefined" && mgOpen) || (typeof ivA !== "undefined" && ivA)) { toast("You can’t pause during a video, popup, minigame or interruption."); return; }
    paused = true; pm.classList.add("show");
  } else { paused = false; lastTick = Date.now(); pm.classList.remove("show"); }
}
$("pause-btn").onclick = () => setPause(true); $("pz-go").onclick = () => setPause(false);
document.addEventListener("keydown", e => { if (e.key === "Escape" && paused) setPause(false); });

/* ---------- Lurk Mode ---------- */
const banner = document.createElement("button"); banner.className = "lurkb"; banner.id = "lurkb"; banner.hidden = true;
$("sub2").after(banner); banner.onclick = open;
function lurkBusy() {      // what stops you turning it on
  if (ended) return "The call has ended.";
  if (frozen()) return "Wait for the winter freeze to thaw first.";
  if (boss || catchC || ev) return "Finish what’s happening first.";
  if ((typeof mgOpen !== "undefined" && mgOpen) || (typeof ivA !== "undefined" && ivA) || cutOn || pickOpen) return "Finish what’s happening first.";
  return "";
}
function setLurk(on) {
  if (on) { const why = lurkBusy(); if (why) { toast("🌙 " + why); return; } document.querySelectorAll(".gold").forEach(g => g.remove()); }
  SET.lurk = on; saveSet(); lastAct = Date.now(); recompute && recompute();
  toast(on ? `🌙 Lurk Mode on. The call is on hold. No passive income, and clicks earn ${Math.round(LURK_MULT*100)}%.` : "🌙 Lurk Mode off. The call is live again!");
  paint(); ui();
}
$("set-lurk").onclick = () => setLurk(!SET.lurk);
function paint() {
  $("set-pause").checked = !!SET.pauseHidden; $("set-cc").checked = !!SET.cc;
  $("set-lurk").textContent = SET.lurk ? "Turn off Lurk Mode" : "Turn on Lurk Mode";
  banner.hidden = !SET.lurk; banner.textContent = `🌙 Lurk Mode · call on hold · no passive income (tap to change)`;
  $("av").classList.toggle("lurk", !!SET.lurk);
}
paint();

/* ---------- reel subtitles ----------
   Put WebVTT files at media/subs/BAC1.vtt, BAC2.vtt, BAC3.vtt (tools/make_subs.py writes them). The CC button only shows when the file exists. */
const cv = $("cv"), ccb = $("ccb"), have = {};
async function capsHas(n) {
  if (n in have) return have[n];
  try { const r = await fetch(`media/subs/BAC${n}.vtt`, { method: "HEAD" }); have[n] = r.ok; } catch (e) { have[n] = false; }
  return have[n];
}
function capsApply() {
  const t = cv.querySelector("track"); if (t && t.track) t.track.mode = SET.cc ? "showing" : "hidden";
  ccb.classList.toggle("on", !!SET.cc); ccb.setAttribute("aria-pressed", SET.cc ? "true" : "false"); paint();
}
window.capsLoad = async function (n) {             // called by cutOpen() for each video
  cv.querySelectorAll("track").forEach(t => t.remove()); ccb.hidden = true;
  if (!(await capsHas(n))) return;
  const t = document.createElement("track"); t.kind = "captions"; t.srclang = "en"; t.label = "English"; t.src = `media/subs/BAC${n}.vtt`;
  cv.appendChild(t); t.track.mode = SET.cc ? "showing" : "hidden"; ccb.hidden = false; capsApply();
};
ccb.onclick = () => { SET.cc = !SET.cc; saveSet(); capsApply(); };

/* ---------- the phone's Back button closes the top menu instead of leaving the game ---------- */
const OV = ".tree.show,#frp.show,#setm.show,#newsm.show,#sugm.show,#admm.show", CLOSERS = "#tclose,#sclose,#apclose,#aclose,#lclose,#frx,#vmx,#newsx,#sugx,#admx";
let pushed = false;
const shownMenus = () => [...document.querySelectorAll(OV)];
function ovSync() {
  const n = shownMenus().length;
  if (n && !pushed) { try { history.pushState({ bacov: 1 }, ""); pushed = true; } catch (e) {} }
  else if (!n && pushed) { pushed = false; try { if (history.state && history.state.bacov) history.back(); } catch (e) {} }
}
new MutationObserver(ovSync).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
addEventListener("popstate", () => {
  if (!pushed) return; pushed = false;
  const top = shownMenus().pop(); if (top) { const b = top.querySelector(CLOSERS); if (b) b.click(); else top.classList.remove("show"); }
  ovSync();
});

/* ---------- tabbed out with "Pause when I switch tabs" on: the music pauses too, as the sign the game is paused ---------- */
document.addEventListener("visibilitychange", () => { try { Aud.snooze(!!(document.hidden && SET.pauseHidden)); } catch (e) {} });
})();
