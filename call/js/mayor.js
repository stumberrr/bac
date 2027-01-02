/* ==========================================================================
   mayor.js  |  THE DAILY MAYOR
   Each New York day players vote for one of 5 callers (the five are picked from the date, so everyone sees the same ones; once in a while Timrek is one of them).
   At midnight the winner becomes mayor and their small perks apply to EVERYONE for the next day (voting needs a login, the perks do not). If Timrek wins he stays
   for 3-5 days (never shown to players, but he can be impeached from his 4th day) while the ballot shows five Timreks, and the game goes grey. The server decides who wins (server/src/index.js); the perks are the MAYORS list in call/js/config.js.
   ========================================================================== */
(() => {
const API = (typeof ACCOUNT_API === "string" ? ACCOUNT_API : "").replace(/\/+$/, "");
if (!API) return;
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } } };
const ev0 = () => (typeof ev !== "undefined" && ev) || false;   // (a story event on screen)
const web = async (path, opt) => {
  const tok = LS.get("bac-token"), h = { "Content-Type": "application/json" }; if (tok) h.Authorization = "Bearer " + tok;
  const r = await fetch(API + path, Object.assign({ headers: h }, opt));
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Error " + r.status); return j;
};
const perkOf = id => id === "tim" ? TIMREK : MAYORS[id];
const lines = (id, ballot) => id === "tim" ? (ballot ? TIMREK.promises : TIMREK.lines) : Object.entries(MAYORS[id].fx).map(([k, v]) => FX_TEXT[k] ? FX_TEXT[k](v) : k);
const nameOf = (id, ballot) => id === "tim" ? (ballot ? "Timrek the Terrific" : "Timrek the Terrible") : CALLERS[id].name;
const face = (id, sz) => id === "tim" ? `<span class="pw timp" style="width:${sz}px;height:${sz}px" role="img" aria-label="Timrek"></span>` : pw(id, sz);   // Timrek's face (img/timrek-head.png, css .pw.timp)
let st = null, at = 0, busy = false;
const btn = document.createElement("button"); btn.id = "mayor-open"; btn.innerHTML = '<span class="ic">🏛️</span><span class="lb"> Mayor</span>';
btn.setAttribute("aria-label", "Mayor election"); $("morelist").insertBefore(btn, $("morelist").firstChild);

function apply() {   // put today's mayor into the game
  const m = st && st.mayor, ok = m && (m.id === "tim" || (Number.isInteger(m.id) && MAYORS[m.id]));
  MAYOR_FX = ok ? Object.assign({}, perkOf(m.id).fx) : {};
  document.documentElement.classList.toggle("grey", !!ok && m.id === "tim");
  btn.querySelector(".lb").textContent = ok ? " Mayor: " + nameOf(m.id) : " Mayor election";
  btn.classList.toggle("tyrant", !!ok && m.id === "tim");
  try { ui(); } catch (e) {}
}
async function refresh() {
  try { st = await web("/mayor"); at = Date.now(); try { localStorage.setItem("bac-mayor", JSON.stringify({ m: st.mayor, until: st.ends })); } catch (e) {} } catch (e) {}
  apply(); if (box.classList.contains("show")) draw();
}
try { const c = JSON.parse(LS.get("bac-mayor") || "null"); if (c && c.until > Date.now() && c.m) { st = { mayor: c.m }; apply(); } } catch (e) {}   // until the server answers, use what we knew (offline start)

const box = document.createElement("div"); box.className = "modal"; box.id = "mayorm"; box.style.zIndex = 170;
box.innerHTML = '<div class="box mayorb"><h2>🏛️ Mayor</h2><div id="mayorbody"></div><div class="mrow"><button id="mayorx">Close</button></div></div>';
document.body.appendChild(box);
$("mayorx").onclick = () => box.classList.remove("show");
box.addEventListener("click", e => { if (e.target === box) box.classList.remove("show"); });
const hm = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + "h " + m + "m" : Math.max(1, m) + "m"; };
const termTxt = id => { const n = (st && st.terms && st.terms[id]) || 0; return n ? "🏛️ Mayor " + n + (n === 1 ? " time" : " times") + " before" : "Never been mayor"; };
const perkHtml = (id, ballot) => `<ul class="mperks">${lines(id, ballot).map(t => `<li>${t}</li>`).join("")}</ul>`;
function draw() {
  const b = $("mayorbody"); if (!st || !st.day) { b.innerHTML = '<p class="small">Couldn’t reach the server. Try again in a bit.</p>'; return; }
  const m = st.mayor, left = st.ends - Date.now(), e = st.election || {}, tok = !!LS.get("bac-token");
  let h = "";
  if (m) h += `<div class="mnow ${m.id === "tim" ? "tyr" : ""}">${face(m.id, 52)}<div><small>Today’s mayor</small><b>${nameOf(m.id)}</b><em>${m.id === "tim" ? TIMREK.title + ": " + TIMREK.slogan : MAYORS[m.id].title}</em>${perkHtml(m.id)}</div></div>`;
  else h += `<p class="small">No mayor yet. The first one takes office at midnight (New York time), so vote now.</p>`;
  if (st.impeached) h += `<p class="mimp done">🎉 Timrek was impeached! No mayor for the rest of today. Vote for tomorrow’s below.</p>`;
  if (st.imp) {
    const I = st.imp, pct = Math.min(100, Math.round(I.hits / I.target * 100));
    h += `<div class="mimp"><b>📜 Impeach Timrek the Terrible</b><p class="small">Everyone can help. Win the fight to sign the petition (${I.perDay} signatures per player per day). It may take a few days.</p><div class="mbar"><i style="width:${pct}%"></i></div><div class="mvote2"><span>${I.hits} / ${I.target} signatures</span><button data-imp="1" ${tok && I.left ? "" : "disabled"}>${!tok ? "Log in to sign" : I.left ? "⚔️ Fight Timrek (" + I.left + " left today)" : "Come back tomorrow"}</button></div></div>`;
  }
  if (e.cands) {
    const tot = Math.max(1, Object.values(e.tally).reduce((a, c) => a + c, 0));
    h += `<h3 class="ah">Vote for tomorrow’s mayor <small>closes in ${hm(left)}</small></h3>` + (tok ? "" : `<p class="small">Log in to vote. Everyone gets the mayor’s perks, logged in or not.</p>`);
    h += e.cands.map(id => { const n = e.tally[id] || 0, mine = e.mine === id;
      return `<div class="mcand ${mine ? "mine" : ""} ${id === "tim" ? "tyr" : ""}">${face(id, 40)}<div><b>${nameOf(id, 1)}</b> <em>${id === "tim" ? "Trust Me" : MAYORS[id].title}</em><br><small class="mterm">${termTxt(id)}</small>${perkHtml(id, 1)}<div class="mbar"><i style="width:${Math.round(n / tot * 100)}%"></i></div></div><div class="mvote"><span>${n} vote${n === 1 ? "" : "s"}</span><button data-v="${id}" ${tok ? "" : "disabled"}>${mine ? "✔ Voted" : "Vote"}</button></div></div>`; }).join("");
    if (e.rigged) h += `<p class="small">Five candidates, one name. What a coincidence.</p>`;
  }
  if (st.prev) h += `<p class="small">Last election (${st.prev.day}): ${nameOf(st.prev.win)} won.</p>`;
  h += `<div class="mrow"><button id="mayorh">📜 Mayor history</button></div><div id="mayorhist"></div>`;
  b.innerHTML = h;
}
async function history() {
  const z = $("mayorhist"); if (!z) return; z.innerHTML = '<p class="small">Loading…</p>';
  try {
    const j = await web("/mayor/history"), rows = []; let tim = null;
    const flush = () => { if (tim) { rows.push(`<div class="mh tyr"><span>${tim.a === tim.b ? tim.a : tim.b + " – " + tim.a}</span><b>${TIMF} Timrek the Terrible</b><small>${tim.n} day${tim.n === 1 ? "" : "s"} in office</small></div>`); tim = null; } };
    for (const d of j.days) {   // newest first
      if (d.mayor === "tim" && !d.impeached) { if (tim) { tim.b = d.day; tim.n++; } else tim = { a: d.day, b: d.day, n: 1 }; continue; }
      flush();
      if (d.impeached) { rows.push(`<div class="mh tyr"><span>${d.day}</span><b>${TIMF} Timrek was impeached</b><small>no mayor for the rest of the day</small></div>`); continue; }
      if (d.mayor === null) continue;
      rows.push(`<div class="mh"><span>${d.day}</span><b>${face(d.mayor, 22)} ${nameOf(d.mayor)}</b><small>${d.won ? "won with " + d.won.votes + " of " + d.won.of + " vote" + (d.won.of === 1 ? "" : "s") : ""}</small></div>`);
    }
    flush();
    const top = Object.entries(j.terms).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => nameOf(id === "tim" ? "tim" : Number(id)) + " ×" + n).join(" · ");
    z.innerHTML = (top ? `<p class="small">Most terms: ${top}</p>` : "") + (rows.join("") || '<p class="small">No past mayors yet. The first one takes office at midnight.</p>');
  } catch (e) { z.innerHTML = '<p class="small">Couldn’t load the history.</p>'; }
}
$("mayorbody").addEventListener("click", async ev => {
  if (ev.target.closest("#mayorh")) { history(); return; }
  const im = ev.target.closest("[data-imp]");
  if (im) {
    if (busy || im.disabled) return;
    if (boss || ev0() || cutOn || catchC || pickOpen || mgOpen) { toast("🏛️ Finish what you’re doing first."); return; }
    box.classList.remove("show");
    const hp = Math.min(BOSS_HP_MAX, Math.round((BOSS_BASE_HP + BOSS_HP_PER_WIN * S.bossW) * Math.max(.3, 1 + fx("bhp"))));
    startBoss({ name: "Impeach Timrek the Terrible!", icon: "📜", hp, time: BOSS_TIME + fx("bt"), main: 0,
      async onWin() {
        try {
          st = await web("/mayor/impeach", { method: "POST", body: "{}" }); at = Date.now();
          const g = cps() * 300 + 200; pay(g); save(); apply();
          toast(st.impeached ? "📜 That was the last signature: Timrek has been impeached!" : "📜 Signature counted! " + (st.imp ? st.imp.hits + " / " + st.imp.target : "") + " (+" + nf(g) + " commitment)");
        } catch (e) { toast("📜 You won, but the petition didn’t go through: " + e.message); }
      },
      onLose() { addStab(-15); say("Timrek tore up your petition… for now. Try again!", TIMF); } });
    return;
  }
  const v = ev.target.closest("[data-v]"); if (!v || busy) return; busy = true;
  try { const id = v.dataset.v === "tim" ? "tim" : Number(v.dataset.v); st = await web("/mayor/vote", { method: "POST", body: JSON.stringify({ cand: String(id) }) }); at = Date.now(); toast("🏛️ Voted for " + nameOf(id, 1) + ". You can change your vote until midnight."); }
  catch (e) { toast("🏛️ " + e.message); }
  busy = false; draw();
});
btn.onclick = async () => { box.classList.add("show"); draw(); await refresh(); };
setTimeout(refresh, 2000);
setInterval(() => { if (!document.hidden) refresh(); }, 10 * 60e3);
setInterval(() => { if (st && st.ends && Date.now() > st.ends) refresh(); if (box.classList.contains("show")) draw(); }, 30000);   // past midnight: ask again
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
addEventListener("bac-login", refresh);
})();
