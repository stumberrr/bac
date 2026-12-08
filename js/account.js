/* ==========================================================================
   account.js  |  DISCORD LOGIN, CLOUD SAVE SYNC, LEADERBOARDS, PROFILES
   Talks to the Cloudflare Worker in /server. Turned OFF while ACCOUNT_API in
   config.js is empty (the Account button hides and nothing here runs).
   The login token is kept in its own localStorage key, NEVER inside the save,
   so it can't end up in the save.
   ========================================================================== */
(() => {
const API = (typeof ACCOUNT_API === "string" ? ACCOUNT_API : "").replace(/\/+$/, "");
const btn = $("acct-open"), lbBtn = $("lb-open");
if (!API) { btn.hidden = true; lbBtn.hidden = true; return; }

const TK = "bac-token", NK = "bac-nonce", UK = "bac-uid", RV = "bac-rev-" + DATA_VERSION;
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BOARDS = { tot: ["Total commitment", nf], best: ["Longest call", dur], leg: ["Legacy", nf], ach: ["Achievements", v => v], boss: ["Timrek defeats", v => v], play: ["Time played", clock] };
const LOGIN_ERRORS = { cancelled: "Login was cancelled.", bad_state: "Login check failed. Try again.", expired: "That login took too long. Try again.", discord_token: "Discord didn’t accept the login. Try again.", discord_user: "Couldn’t read your Discord profile. Try again.", banned: "This account can’t be used here." };

let user = null, cloud = null, rev = +(LS.get(RV) || 0), busy = false, blocked = false, lastPushed = "", lastPushAt = 0, hiddenAt = 0;
let view = "lb", board = "tot", rows = null, rank = null, prof = null, note = "", syncNote = "";

/* ---------- 1. Did we just come back from Discord? ---------- */
(function readLoginResult(){
  const h = location.hash; if (h.length < 2) return;
  const p = new URLSearchParams(h.slice(1));
  if (!p.has("token") && !p.has("error")) return;
  history.replaceState(null, "", location.pathname + location.search);
  if (p.get("token")) {
    if (p.get("n") && p.get("n") === LS.get(NK)) { LS.set(TK, p.get("token")); LS.del(NK); note = "ok"; }
    else note = "Login check failed. Try again.";
  } else note = LOGIN_ERRORS[p.get("error")] || "Login failed.";
})();

/* ---------- 2. Talking to the server ---------- */
async function api(path, opts = {}) {
  const t = LS.get(TK), headers = {};
  if (t) headers.Authorization = "Bearer " + t;
  if (opts.body) headers["Content-Type"] = "application/json";
  try {
    const r = await fetch(API + path, { ...opts, headers });
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (r.status === 401 && t) { LS.del(TK); user = null; cloud = null; render(); }
    return { ok: r.ok, status: r.status, j };
  } catch (e) { return { ok: false, status: 0, j: {} }; }
}

/* ---------- 3. Sync ---------- */
const localMeta = () => ({ allTot: S.allTot, best: S.best, leg: S.leg, ach: S.ach.length, play: S.play, resets: S.resets });
async function init() {
  if (!LS.get(TK)) { render(); return; }
  const r = await api("/me");
  if (!r.ok) { if (r.status !== 401) syncNote = "Can’t reach the server right now."; render(); return; }
  user = r.j.user; cloud = r.j.cloud;
  if (LS.get(UK) !== user.id) { rev = 0; LS.del(RV); LS.set(UK, user.id); }   // a different account on this device
  render(); reconcile();
}
function reconcile() {
  if (!user || blocked) return;
  if (!cloud) { push(true); return; }                       // first time: upload this device
  if (cloud.rev === rev) return;                            // already in sync
  if (rev === 0 && S.allTot === 0 && S.play < 120) { loadCloud(); return; }   // brand-new device: just take the cloud save
  conflict();
}
async function push(keep) {
  if (!user || blocked || busy) return;
  save(); const data = JSON.stringify(S);
  busy = true; lastPushAt = Date.now();
  const r = await api("/save", { method: "PUT", body: JSON.stringify({ data, baseRev: rev }), keepalive: !!keep && data.length < 60000 });
  busy = false;
  if (r.ok) { rev = r.j.rev; LS.set(RV, rev); lastPushed = data; cloud = { ...(cloud || {}), ...localMeta(), rev, updated: Date.now() }; syncNote = "Synced " + new Date().toLocaleTimeString(); }
  else if (r.status === 409) { cloud = r.j.cloud; conflict(); }
  else if (r.status === 422) syncNote = "The cloud refused this save: " + (r.j.error || "invalid") + (r.j.code === "version" ? " (the game was updated; reload the page)" : "");
  else if (r.status === 429) syncNote = "Syncing too fast; will retry.";
  else if (r.status === 0) syncNote = "Offline; will retry.";
  render();
  return r;
}
async function loadCloud() {
  const r = await api("/save");
  if (!r.ok) { toast("Couldn’t download the cloud save."); return; }
  try { const d = JSON.parse(r.j.data); if (d.ver !== DATA_VERSION) throw 0; } catch (e) { toast("The cloud save is from another version of the game."); return; }
  blockSave = true; try { localStorage.setItem(SAVE_KEY, r.j.data); } catch (e) {}
  LS.set(RV, r.j.cloud.rev); location.reload();
}
function conflict() {
  blocked = true;
  const L = localMeta(), C = cloud, row = (l, a, b) => `<div class="sr"><span>${l}</span><span>${a}</span><span>${b}</span></div>`;
  $("abox").innerHTML = `<div style="font-size:44px">☁️</div><h2>Which save do you want?</h2>
    <p>The cloud save and this device don’t match, probably because you played on another device. Nothing changes until you choose.</p>
    <div class="sr"><b></b><b>This device</b><b>Cloud</b></div>
    ${row("Total earned", nf(L.allTot), nf(C.allTot))}${row("Longest call", dur(L.best), dur(C.best))}${row("Legacy", L.leg, C.leg)}${row("Achievements", L.ach, C.ach)}${row("Time played", clock(L.play), clock(C.play))}
    ${C.updated ? `<p class="small" style="margin-top:8px">Cloud save last updated ${new Date(C.updated).toLocaleString()}</p>` : ""}
    <div class="mrow" style="justify-content:center"><button class="big" data-x="cloud">Use cloud save</button><button data-x="local">Keep this device</button></div>
    <button data-x="later" class="small" style="background:none">Decide later</button>`;
  $("amodal").classList.add("show");
}
$("abox").onclick = async e => {
  const b = e.target.closest("button"); if (!b || !b.dataset.x) return;
  $("amodal").classList.remove("show");
  if (b.dataset.x === "cloud") { loadCloud(); return; }
  if (b.dataset.x === "local") { rev = cloud.rev; blocked = false; await push(true); toast("Cloud save replaced by this device."); return; }
  syncNote = "Sync paused until you reload the page.";   // "later": stay blocked
  render();
};
setInterval(() => { if (!document.hidden) push(false); }, 5 * 60 * 1000);   // every 5 minutes while the page is visible
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { hiddenAt = Date.now(); if (Date.now() - lastPushAt > 60000) push(true); return; }
  if (user && !blocked && Date.now() - hiddenAt > 30000) { const r = await api("/me"); if (r.ok) { cloud = r.j.cloud; reconcile(); } }  // came back: did another device save?
});
addEventListener("pagehide", () => { if (Date.now() - lastPushAt > 15000) push(true); });

/* ---------- 4. Screens ---------- */
const val = (b, v) => BOARDS[b][1](v);
const who = u => `<img src="${esc(u.avatar)}" alt="" width="28" height="28" style="border-radius:50%;vertical-align:middle;margin-right:6px" referrerpolicy="no-referrer">${esc(u.name)}`;
function accountHTML() {
  const msg = note && note !== "ok" ? `<p class="small" style="color:var(--bad)">⚠ ${esc(note)}</p>` : "";
  if (!user) return `${msg}<h3 class="ah">Log in to sync and compete</h3>
    <p class="small">Log in with Discord to keep one save across your phone and computer, show up on the leaderboards and view other players’ profiles. Playing without an account still works exactly as before.</p>
    <button class="big" data-a="login">Log in with Discord</button>
    <p class="small">What’s stored: your Discord ID, display name and avatar, plus your game save. The game only asks Discord for your public profile (no email, no servers, no messages). You can hide yourself from leaderboards or delete everything at any time.</p>
    <h3 class="ah">Reset progress</h3><button id="ares" data-a="reset">Reset all progress</button>
    <p class="small">Erases everything on this device and starts over from zero.</p>`;
  return `${note === "ok" ? `<p class="small" style="color:var(--ok)">✔ Logged in.</p>` : msg}<div style="font-size:18px;font-weight:800">${who(user)}</div>
    <p class="small">${esc(syncNote || "Your save syncs to the cloud every 5 minutes while this page is open, and when you leave the page.")}</p>
    <div class="mrow"><button class="big" data-a="sync">☁ Sync now</button><button data-a="logout">Log out</button></div>
    <h3 class="ah">Privacy</h3>
    <div class="mrow"><button data-a="vis">${user.public ? "✔ Visible on leaderboards" : "✖ Hidden from leaderboards"} (tap to change)</button></div>
    <p class="small">When visible, other players can see your Discord display name, avatar and game stats. Your save itself is never shown.</p>
    <h3 class="ah">Reset progress</h3><button id="ares" data-a="reset">Reset all progress</button>
    <p class="small">Erases your save on this device and in the cloud, and starts over from zero. You stay logged in, and the leaderboards show your new numbers.</p>
    <h3 class="ah">Delete account</h3><button id="adel" data-a="del">Delete my account and cloud save</button>
    <p class="small">This removes your cloud save, profile and leaderboard entry. Your progress on this device stays.</p>`;
}
function lbHTML() {
  const tabs = `<div class="tabs">${Object.keys(BOARDS).map(k => `<button class="${k === board ? "on" : ""}" data-board="${k}">${BOARDS[k][0]}</button>`).join("")}</div>`;
  if (!rows) return tabs + `<p class="small">Loading…</p>`;
  const you = !user || !rank ? "" : rank.hidden ? `<p class="small lbyou">You’re hidden from the leaderboards.</p>` : rank.rank ? `<p class="small lbyou">Your rank: <b>#${rank.rank}</b> (${val(board, rank.value)})</p>` : "";
  const list = rows.length ? `<div class="lbl">${rows.map((r, i) => `<div class="lbr${user && r.id === user.id ? " me" : ""}"><span class="rk">${i + 1}</span><span class="nm"><a href="#" data-p="${esc(r.id)}">${who(r)}</a></span><span class="vl">${val(board, r.v)}</span></div>`).join("")}</div>` : `<p class="small">Nobody is on this board yet. Log in and sync to be the first.</p>`;
  return tabs + you + list;
}
function profHTML() {
  if (prof === "loading") return `<p class="small">Loading…</p>`;
  if (!prof || prof.error) return `<button data-a="back">← Back</button><p class="small">${esc(prof?.error || "Profile not found.")}</p>`;
  const s = prof.stats, R = (l, v) => `<div class="sr"><span>${l}</span><b>${v}</b></div>`;
  return `<button data-a="back">← Back to leaderboards</button><div class="pf">${who(prof)}</div>
    ${R("Total earned", nf(s.allTot))}${R("Longest call", dur(s.best))}${R("Legacy", nf(s.leg))}${R("Achievements", s.ach)}${R("Timrek defeats", s.bossW)}${R("Story events won", s.evW)}${R("New calls started", s.resets)}${R("Calls ended", s.ends)}${R("Winters survived", s.winters)}${R("Time played", clock(s.play))}
    ${user && user.admin ? `<p class="small">Discord ID (for bans): ${esc(prof.id)}</p>` : ""}<p class="small">Joined ${new Date(prof.joined).toLocaleDateString()} · last synced ${new Date(prof.lastSync).toLocaleString()}</p>`;
}
function render() {
  $("abody").innerHTML = `<div class="cw">${accountHTML()}</div>`;
  $("lbody").innerHTML = `<div class="cw">${view === "prof" ? profHTML() : lbHTML()}</div>`;
  btn.textContent = user ? "👤 " + user.name.slice(0, 12) : "👤 Account";
}
async function loadBoard() {
  rows = null; rank = null; render();
  const r = await api("/leaderboard?board=" + board);
  rows = r.ok ? r.j.rows : []; if (!r.ok) syncNote = "Can’t reach the server right now.";
  if (user) { const k = await api("/rank?board=" + board); if (k.ok) rank = k.j; }
  if (view === "lb") render();
}

/* ---------- 5. Clicks ---------- */
btn.onclick = () => { $("acct").classList.add("show"); render(); };
lbBtn.onclick = () => { $("lbd").classList.add("show"); view = "lb"; loadBoard(); };
$("aclose").onclick = () => { $("acct").classList.remove("show"); note = note === "ok" ? "" : note; };
$("lclose").onclick = () => $("lbd").classList.remove("show");
$("lbody").onclick = async e => {
  const p = e.target.closest("[data-p]"); if (p) { e.preventDefault(); view = "prof"; prof = "loading"; render(); const r = await api("/profile/" + p.dataset.p); prof = r.ok ? r.j : { error: r.j.error || "Couldn’t load that profile." }; render(); return; }
  const bb = e.target.closest("[data-board]"); if (bb) { board = bb.dataset.board; loadBoard(); return; }
  if (e.target.closest('[data-a="back"]')) { view = "lb"; render(); }
};
$("abody").onclick = async e => {
  const a = e.target.closest("[data-a]"); if (!a) return; const act = a.dataset.a;
  if (act === "login") { const n = crypto.getRandomValues(new Uint8Array(16)).reduce((s, x) => s + x.toString(16).padStart(2, "0"), ""); LS.set(NK, n); save(); location.href = API + "/auth/login?n=" + n; }
  if (act === "sync") { if (blocked) { blocked = false; const r = await api("/me"); if (r.ok) { cloud = r.j.cloud; reconcile(); } } else { const r = await push(true); if (r && r.ok) toast("Synced ✔"); } }
  if (act === "logout") { await api("/logout", { method: "POST" }); LS.del(TK); LS.del(RV); user = null; cloud = null; rev = 0; syncNote = ""; render(); }
  if (act === "vis") { const r = await api("/settings", { method: "POST", body: JSON.stringify({ public: !user.public }) }); if (r.ok) { user.public = r.j.public; render(); } }
  if (act === "reset") {
    if (!a.dataset.c) { a.dataset.c = 1; a.textContent = "Tap again to erase EVERYTHING"; setTimeout(() => { a.dataset.c = ""; a.textContent = "Reset all progress"; }, 4000); return; }
    a.disabled = true;
    if (user) {   // clear the cloud save first so the leaderboards drop the old numbers; only wipe this device once that worked
      blocked = true;
      const r = await api("/save", { method: "DELETE" });
      if (!r.ok && r.status !== 404) { blocked = false; a.disabled = false; a.dataset.c = ""; a.textContent = "Reset all progress"; toast(r.status === 401 ? "Your login expired. Log in again, then reset." : "Couldn’t reach the server, so nothing was reset. Try again."); return; }
      LS.del(RV);
    }
    wipeEverything();
  }
  if (act === "del") { if (!a.dataset.c) { a.dataset.c = 1; a.textContent = "Tap again to delete your account"; setTimeout(() => { a.dataset.c = ""; a.textContent = "Delete my account and cloud save"; }, 4000); return; }
    const r = await api("/me", { method: "DELETE" }); if (r.ok) { LS.del(TK); LS.del(RV); user = null; cloud = null; rev = 0; render(); toast("Account deleted."); } }
};

init();
})();
