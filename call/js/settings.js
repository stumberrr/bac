/* ==========================================================================
   settings.js  |  THE SETTINGS SCREEN, THE PAUSE BUTTON, LURK MODE, REEL SUBTITLES
   The values themselves (SET, paused) live at the top of call/js/game.js so the game loop can read them. This file is only the screen.
   Settings are saved on this device (localStorage "bac-set"), not in the game save, so they don't travel between devices.
   ========================================================================== */
(() => {
const m = $("setm"), open = () => { Aud.setVol(); paint(); m.classList.add("show"); }, close = () => m.classList.remove("show");
$("vmb").onclick = open; $("vmx").onclick = close; m.onclick = e => { if (e.target === m) close(); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && m.classList.contains("show")) close(); });

/* ---------- the plain on/off settings ---------- */
$("set-pause").onchange = e => { SET.pauseHidden = e.target.checked; saveSet(); lastTick = Date.now(); };
$("set-cc").onchange = e => { SET.cc = e.target.checked; saveSet(); capsApply(); };

/* ---------- pause ---------- */
const pm = $("pzm");
function setPause(on) {
  if (on) {
    if (cutOn || ended || pickOpen || (typeof mgOpen !== "undefined" && mgOpen) || (typeof ivA !== "undefined" && ivA)) { toast("You can’t pause during a video, popup, minigame or interruption."); return; }
    paused = true; S.hp = 1; pm.classList.add("show");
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
  SET.lurk = on; if (on) S.lk = 1; saveSet(); lastAct = Date.now(); recompute && recompute();
  toast(on ? `🌙 Lurk Mode on. The call is on hold. You earn a quarter of normal income while you are around (it pauses after 10 minutes with no tap or click).` : "🌙 Lurk Mode off. The call is live again!");
  paint(); ui();
}
$("set-lurk").onclick = () => setLurk(!SET.lurk);
function lurkBanner() {   // shows how long the trickle of income keeps going without you touching anything
  if (!SET.lurk) return; const left = IDLE_PLAY_MS - (Date.now() - lastIn), m = Math.floor(left / 60000), sec = Math.floor(left % 60000 / 1000);
  banner.textContent = left > 0 ? `🌙 Lurk Mode · income pauses in ${m}:${String(sec).padStart(2, "0")} unless you tap or click (tap to change)` : `🌙 Lurk Mode · income paused: tap or click anything to start it again`;
}
setInterval(lurkBanner, 1000);
function paint() {
  $("set-pause").checked = !!SET.pauseHidden; $("set-cc").checked = !!SET.cc;
  $("set-lurk").textContent = SET.lurk ? "Turn off Lurk Mode" : "Turn on Lurk Mode";
  banner.hidden = !SET.lurk; lurkBanner();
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

/* ---------- the phone's Back button closes the window on top instead of leaving the game (shared/app.js does the work) ---------- */
if (window.BACApp) {
  BACApp.layers([
    ["#setm.show", "#vmx"], ["#pzm.show", "#pz-go"], ["#modal.show", "#mB"], ["#amodal.show", "[data-x=later]"],
    ["#tree.show", "#tclose"], ["#stats.show", "#sclose"], ["#achp.show", "#apclose"], ["#acct.show", "#aclose"], ["#lbd.show", "#lclose"],
    ["#newsm.show", "#newsx"], ["#sugm.show", "#sugx"], ["#admm.show", "#admx"], ["#admp.show", "#admpx"], ["#mayorm.show", "#mayorx"],
    ["#cardm.show", "#cardx"], ["#ntcm.show", "#ntcok"], ["#dailym.show", "#dailylater"], ["#frp.show", "#frx"],
    [".cut.show", "#cx"], [".trl.show", "#tskip:not([hidden]),#tsk:not([hidden])"], ["#more.open", "#more-btn"],
  ]);
  // a minigame: Back closes the window before or after a run, but never ends a run you're in the middle of
  BACApp.layer({ el: () => document.querySelector("#mg.show:not(.min)"), close() { const o = $("mgo"); if (o && !o.hidden) $("mgq").click(); } });
}

/* ---------- tabbed out with "Pause when I switch tabs" on: the music pauses too, as the sign the game is paused ---------- */
document.addEventListener("visibilitychange", () => { try { Aud.snooze(!!(document.hidden && SET.pauseHidden)); } catch (e) {} });
})();
