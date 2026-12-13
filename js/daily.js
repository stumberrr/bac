/* ==========================================================================
   daily.js  |  THE DAILY BONUS
   Once per New York calendar day (the server keeps the date, so changing the device clock does nothing). Needs a login, because that is how
   the server knows who already claimed. Pays DAILY_MINUTES of income (at least DAILY_FLOOR) plus a short income boost. No streaks: the day count only goes up.
   ========================================================================== */
(() => {
const API = (typeof ACCOUNT_API === "string" ? ACCOUNT_API : "").replace(/\/+$/, "");
if (!API) return;
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } } };
const call = async (path, opt) => {
  const tok = LS.get("bac-token"); if (!tok) throw new Error("no login");
  const r = await fetch(API + path, Object.assign({ headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" } }, opt));
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Error " + r.status); return j;
};
const btn = document.createElement("button"); btn.id = "daily-open"; btn.innerHTML = '<span class="ic">🎁</span><span class="lb"> Daily bonus</span>';
btn.setAttribute("aria-label", "Daily bonus"); $("morelist").insertBefore(btn, $("morelist").firstChild);
let st = null, at = 0, busy = false;      // st = what the server said last; at = when (so the countdown can tick without asking again)
const left = () => st ? Math.max(0, st.next - Math.floor((Date.now() - at) / 1000)) : 0;
const hm = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + "h " + m + "m" : Math.max(1, m) + "m"; };
function show() {
  const can = !!st && !st.claimed, label = btn.querySelector(".lb");
  label.textContent = !LS.get("bac-token") ? " Daily bonus (log in)" : !st ? " Daily bonus" : can ? " Daily bonus: ready!" : " Next bonus in " + hm(left());
  btn.classList.toggle("glow", can); btn.classList.toggle("done", !!st && !can);
  $("more-btn").classList.toggle("hasdaily", can);
}
async function refresh() {
  if (!LS.get("bac-token")) { st = null; show(); return; }
  try { st = await call("/daily"); at = Date.now(); if (st.total > (S.dc || 0)) S.dc = st.total; if (!st.claimed && LS.get(PK) !== st.day) want = true; } catch (e) {} show();
}
async function claim() {
  if (busy) return;
  if (!LS.get("bac-token")) { toast("🎁 Log in to claim your daily bonus (it keeps track of the days for you)."); try { $("acct-open").click(); } catch (e) {} return; }
  busy = true;
  try {
    if (!st || (st.claimed && left() === 0)) await refresh();
    if (st && st.claimed) { toast("🎁 Already claimed today. Next one in " + hm(left()) + " (midnight New York time)."); busy = false; return; }
    const r = await call("/daily", { method: "POST", body: "{}" });
    st = { day: r.day, claimed: true, total: r.total, next: r.next }; at = Date.now(); S.dc = Math.max(S.dc || 0, r.total);
    if (r.ok) {
      const v = Math.max(cps() * 60 * (DAILY_MINUTES + fx("dbn")), DAILY_FLOOR); pay(v);
      const on = Date.now() < buffs.gm; buffs.gx = on ? Math.max(buffs.gx, DAILY_BUFF[0]) : DAILY_BUFF[0]; buffs.gm = Math.max(on ? buffs.gm : 0, Date.now() + DAILY_BUFF[1] * 1000);
      say(`Daily bonus! +${nf(v)} commitment and income x${DAILY_BUFF[0]} for ${Math.round(DAILY_BUFF[1] / 60)} min. That is ${r.total} day${r.total === 1 ? "" : "s"} so far.`, "🎁");
      try { Aud.bonus("cheer", 8); } catch (e) {} save(); checkAch(); ui();
    } else toast("🎁 Already claimed today.");
  } catch (e) { toast("🎁 Couldn’t reach the server: " + e.message); }
  busy = false; show();
}
btn.onclick = claim;

/* ---------- the pop-up: first time you are on the game each (New York) day, if unclaimed, it says what you will get ---------- */
const PK = "bac-daily-popup";
const pm = document.createElement("div"); pm.className = "modal"; pm.id = "dailym"; pm.style.zIndex = 170;
pm.innerHTML = '<div class="box dailyb"><div class="dbig">🎁</div><h2>Daily bonus</h2><p id="dailyt"></p><div class="mrow"><button class="big" id="dailygo">Claim it</button><button id="dailylater">Later</button></div><p class="small">You can claim it any time from the ⋯ menu. It resets at midnight New York time.</p></div>';
document.body.appendChild(pm);
const shut = () => pm.classList.remove("show");
$("dailylater").onclick = shut;
$("dailygo").onclick = async () => { shut(); await claim(); };
let want = false;
function tryPop() {
  if (!want || !st || st.claimed || document.hidden) return;
  if (cutOn || ended || pickOpen || mgOpen || boss || catchC || ev || document.querySelector(".modal.show, .frp.show")) return;
  want = false; try { localStorage.setItem(PK, st.day); } catch (e) {}
  const v = Math.max(cps() * 60 * (DAILY_MINUTES + fx("dbn")), DAILY_FLOOR);
  $("dailyt").innerHTML = `Claim today’s bonus and you get:<br><b>💰 +${nf(v)} commitment</b> (about ${DAILY_MINUTES + fx("dbn")} minutes of your income)<br><b>⚡ Income ×${DAILY_BUFF[0]} for ${Math.round(DAILY_BUFF[1] / 60)} minutes</b>` + (st.total ? `<br><span class="small">${st.total} day${st.total === 1 ? "" : "s"} claimed so far</span>` : "");
  pm.classList.add("show");
}
setInterval(tryPop, 2000);
show(); setTimeout(refresh, 3000); setInterval(show, 30000);
setInterval(() => { if (!document.hidden && (!st || (st.claimed && left() === 0))) refresh(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
addEventListener("bac-login", refresh);
})();
