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
/* ---------- Gentle "log in" reminder ----------
   Shown to logged-out players: the first time after about 5 minutes of play, then again after every further hour of play.
   It is a small bar at the bottom (never a popup), skipped while anything else is on screen, and "Not now" closes it. */
const NUDGE_KEY = "bac-nudge", NUDGE_FIRST = 300, NUDGE_EVERY = 3600;
function nudgeBlocked() { return document.hidden || cutOn || ended || boss || catchC || ev || pickOpen || mgOpen || $("modal").classList.contains("show") || $("amodal").classList.contains("show") || document.querySelector(".tree.show") || document.querySelector(".trl.show,.cut.show"); }
function nudgeCheck() {
  if (!loggedOut || user || $("nudge") || nudgeBlocked()) return;
  const last = LS.get(NUDGE_KEY), due = last === null || isNaN(+last) ? NUDGE_FIRST : +last + NUDGE_EVERY;
  if (S.play < due) return;
  LS.set(NUDGE_KEY, String(Math.floor(S.play)));
  const n = document.createElement("div"); n.id = "nudge"; n.className = "nudge";
  n.innerHTML = '<span>☁️ <b>Log in</b> to keep your save safe across devices and show up on the leaderboards.</span><button class="big" data-n="go">Log in</button><button data-n="no">Not now</button>';
  n.onclick = e => { const b = e.target.closest("button"); if (!b) return; n.remove(); if (b.dataset.n === "go") openPanel(); };
  document.body.appendChild(n); setTimeout(() => n.remove(), 30000);
}
setInterval(nudgeCheck, 15000);
const BOARDS = { tot: ["Total commitment", nf], best: ["Longest call", dur], leg: ["Legacy", nf], ach: ["Achievements", v => v], boss: ["Timrek defeats", v => v], play: ["Active time", clock] };
const LOGIN_ERRORS = { cancelled: "Login was cancelled.", bad_state: "Login check failed. Try again.", expired: "That login took too long. Try again.", discord_token: "Discord didn’t accept the login. Try again.", discord_user: "Couldn’t read your Discord profile. Try again.",
  google_token: "Google didn’t accept the login. Try again.", google_user: "Couldn’t read your Google profile. Try again.", banned: "This account can’t be used here.",
  google_limit: "That would be more than 3 Google accounts on one account. Remove one first.", has_discord: "This account already has a Discord linked. Remove it first to link a different one.",
  other_discord: "That login belongs to a different account that already has its own Discord, so they can’t be combined.", link_expired: "That took too long. Try again." };
const skipIntro = () => { try { sessionStorage.setItem("bac-skip-intro", "1"); localStorage.setItem("bac-ret", JSON.stringify({ p: "call.html", t: Date.now() })); } catch (e) {} };   // (bac-ret: logins come back to the hub page, which sends them on to this page)   // after a login/sync reload, don’t show the title screen again
const nonce = () => crypto.getRandomValues(new Uint8Array(16)).reduce((s, x) => s + x.toString(16).padStart(2, "0"), "");

let pwOpen = "", pwMsg = "", pwName = "", picMsg = "", user = null, ids = [], prov = { discord: true, google: false }, okNote = "", nameMsg = "", openOnce = false, cloud = null, rev = +(LS.get(RV) || 0), busy = false, blocked = false, lastPushed = "", lastPushAt = 0, hiddenAt = 0;
let loggedOut = false;   // true once we KNOW nobody is logged in (never guessed while the server is unreachable)
let scope = "all";   // leaderboards: "all" players or just "friends"
let view = "lb", board = "tot", rows = null, rank = null, prof = null, note = "", syncNote = "";
let backTo = "lb", whoD = null, frArm = "", frMsg = "";   // whoD = {id, title, rows} for the "who has this achievement" list

/* ---------- 1. Did we just come back from Discord / Google? ---------- */
(function readLoginResult(){
  const h = location.hash; if (h.length < 2) return;
  const p = new URLSearchParams(h.slice(1));
  if (!p.has("token") && !p.has("error") && !p.has("linked")) return;
  history.replaceState(null, "", location.pathname + location.search);
  if (p.get("error")) { note = LOGIN_ERRORS[p.get("error")] || "Login failed."; LS.del(NK); return; }
  if (!p.get("n") || p.get("n") !== LS.get(NK)) { note = "Login check failed. Try again."; return; }
  LS.del(NK);
  if (p.get("token")) { LS.set(TK, p.get("token")); note = "ok"; }
  else okNote = p.get("merged") ? "✔ Accounts combined. The save that was further ahead was kept, and the other one is backed up on the server." : p.get("linked") === "google" ? "✔ Google account added." : "✔ Discord linked.";
  openOnce = true;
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

/* Arcade (minigame) high scores: sent only when logged in, read by anyone */
ArcadeNet.on = true;
ArcadeNet.submit = async (game, score) => { if (!LS.get(TK)) return null; const r = await api("/arcade", { method: "POST", body: JSON.stringify({ game, score }) }); return r.ok ? r.j : null; };
ArcadeNet.top = async game => { const r = await api("/arcade?game=" + encodeURIComponent(game)); return r.ok ? r.j.rows : null; };

/* ---------- 3. Sync ---------- */
const localMeta = () => ({ allTot: S.allTot, best: S.best, leg: S.leg, ach: S.ach.length, play: S.play, resets: S.resets });
async function init() {
  try { const m = sessionStorage.getItem("bac-note"); if (m) { sessionStorage.removeItem("bac-note"); toast(m); } } catch (e) {}
  api("/providers").then(r => { if (r.ok) { prov = r.j; render(); } });
  if (!LS.get(TK)) { loggedOut = true; render(); if (openOnce) openPanel(); return; }
  const r = await api("/me");
  if (!r.ok) { if (r.status === 401) loggedOut = true; else syncNote = "Can’t reach the server right now."; render(); return; }
  user = r.j.user; ids = r.j.identities || []; cloud = r.j.cloud; if (typeof see === "function") see("login");
  if (LS.get(UK) !== user.id) { rev = 0; LS.del(RV); LS.set(UK, user.id); }   // a different account on this device
  render(); reconcile();
  if (openOnce || user.needName) openPanel();
}
const openPanel = () => { openOnce = false; if (typeof see === "function") see("acct"); $("acct").classList.add("show"); render(); };
async function refreshMe() { const r = await api("/me"); if (r.ok) { user = r.j.user; ids = r.j.identities || []; cloud = r.j.cloud; } render(); }
function reconcile() {
  if (!user || blocked) return;
  if (!cloud) { push(true); return; }                       // first time: upload this device
  if (cloud.rev === rev) return;                            // already in sync
  if (rev === 0 && S.allTot === 0 && S.play < 120) { loadCloud("Loaded your cloud save."); return; }   // brand-new device: just take the cloud save
  // Pick the save that is further ahead automatically. Only when BOTH are clearly ahead in something (two really different saves) do we ask.
  const v = BACSaves.compare(localMeta(), cloud);            // "a" = this device is ahead, "b" = the cloud is, "same", "diverged"
  if (v === "diverged") { conflict(); return; }
  if (v === "b") { loadCloud("Loaded your cloud save (it was further ahead)."); return; }
  rev = cloud.rev; LS.set(RV, rev);                          // this device is ahead or identical, so it becomes the newest copy
  if (v === "a") push(true).then(r => { if (r && r.ok) toast("Your cloud save was behind, so this device’s progress was saved to it."); });
  else { syncNote = "In sync."; render(); }
}
async function push(keep) {
  if (!user || blocked || busy) return;
  save(); const data = JSON.stringify(S);
  busy = true; lastPushAt = Date.now();
  const r = await api("/save", { method: "PUT", body: JSON.stringify({ data, baseRev: rev }), keepalive: !!keep && data.length < 60000 });
  busy = false;
  if (r.ok) { rev = r.j.rev; LS.set(RV, rev); lastPushed = data; cloud = { ...(cloud || {}), ...localMeta(), rev, updated: Date.now() }; syncNote = r.j.held ? "Saved. Your total earned jumped a lot, so it shows on the leaderboards after an admin takes a quick look." : "Synced " + new Date().toLocaleTimeString();  if (window.BACStamps) BACStamps.check(); }
  else if (r.status === 409) { cloud = r.j.cloud; conflict(); }
  else if (r.status === 422) { syncNote = "The cloud refused this save: " + (r.j.error || "invalid") + (r.j.code === "version" ? " (the game was updated; reload the page)" : ""); if (r.j.code === "jump") jumped(r.j.error); }
  else if (r.status === 429) syncNote = "Syncing too fast; will retry.";
  else if (r.status === 0) syncNote = "Offline; will retry.";
  render();
  return r;
}
async function loadCloud(msg) {
  const r = await api("/save");
  if (!r.ok) { toast("Couldn’t download the cloud save."); return; }
  try { const d = JSON.parse(r.j.data); if (d.ver !== DATA_VERSION) throw 0; } catch (e) { toast("The cloud save is from another version of the game."); return; }
  blockSave = true; try { localStorage.setItem(SAVE_KEY, r.j.data); } catch (e) {}
  LS.set(RV, r.j.cloud.rev); skipIntro(); try { if (msg) sessionStorage.setItem("bac-note", msg); } catch (e) {} location.reload();
}
function jumped(why) {   // an admin put the cloud save back to before a jump, and this device still has the jump (the server refuses it): offer the cloud save
  blocked = true;
  $("abox").innerHTML = `<div style="font-size:44px">☁️</div><h2>The cloud didn’t take this save</h2><p>${esc(why || "")}</p>
    <p>Your cloud save still has your progress from before. Load it to keep syncing (the copy on this device is replaced).</p>
    <div class="mrow" style="justify-content:center"><button class="big" data-x="cloud">Load cloud save</button><button data-x="later">Not now</button></div>`;
  $("amodal").classList.add("show");
}
function conflict() {
  blocked = true;
  const L = localMeta(), C = cloud, row = (l, a, b) => `<div class="sr"><span>${l}</span><span>${a}</span><span>${b}</span></div>`;
  $("abox").innerHTML = `<div style="font-size:44px">☁️</div><h2>Which save do you want?</h2>
    <p>This device and the cloud each have progress the other doesn’t, so they look like two different games. Nothing changes until you choose.</p>
    <div class="sr"><b></b><b>This device</b><b>Cloud</b></div>
    ${row("Total earned", nf(L.allTot), nf(C.allTot))}${row("Longest call", dur(L.best), dur(C.best))}${row("Legacy", L.leg, C.leg)}${row("Achievements", L.ach, C.ach)}${row("Active time", clock(L.play), clock(C.play))}
    ${C.updated ? `<p class="small" style="margin-top:8px">Cloud save last updated ${new Date(C.updated).toLocaleString()}</p>` : ""}
    <div class="mrow" style="justify-content:center"><button class="big" data-x="cloud">Use cloud save</button><button data-x="local">Keep this device</button></div>
    <button data-x="later" class="small" style="background:none">Decide later</button>`;
  $("amodal").classList.add("show");
}
$("abox").onclick = async e => {
  const b = e.target.closest("button"); if (!b || !b.dataset.x) return;
  $("amodal").classList.remove("show");
  if (b.dataset.x === "cloud") { loadCloud("Loaded your cloud save."); return; }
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
const iniSpan = (u, sz) => `<span class="ini" style="width:${sz}px;height:${sz}px;line-height:${sz}px;font-size:${Math.round(sz*.5)}px">${esc((u.name || "?").trim().slice(0, 1).toUpperCase())}</span>`;
const pic = (u, sz = 28) => u.avatar ? `<img src="${esc(u.avatar)}" alt="" width="${sz}" height="${sz}" style="border-radius:50%;vertical-align:middle;margin-right:6px" referrerpolicy="no-referrer" onerror="this.outerHTML=this.dataset.f" data-f="${esc(iniSpan(u, sz))}">` : iniSpan(u, sz);   // if the picture is blocked (school networks block Discord's CDN) show the initial instead of an empty image
const who = u => `${pic(u)}${esc(u.name)}`;
const handleTag = r => r.d ? `<span class="dh"> · Discord @${esc(r.d)}</span>` : "";   // shown when the leaderboard name isn’t their Discord name, so nobody can pass as someone else
/* Username + password: the password is stretched HERE (PBKDF2, salted with the username) and only the resulting key is sent, never the password. */
const USER_OK = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,18}[A-Za-z0-9]$/, WEAK = ["password", "12345678", "123456789", "1234567890", "qwertyui", "iloveyou", "password1", "11111111", "abcdefgh", "baconbrother", "keepthecall"];
async function deriveKey(name, pass) {
  const te = new TextEncoder(), k = await crypto.subtle.importKey("raw", te.encode(pass.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: te.encode("bac-login-v1:" + name.toLowerCase()), iterations: 210000 }, k, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function pwProblem(name, pass, checkPass = true) {
  if (!USER_OK.test(name)) return "A username is 3 to 20 letters, numbers, dots, dashes or underscores.";
  if (!checkPass) return "";
  if (pass.length < 8) return "Use at least 8 characters for the password.";
  if (pass.length > 100) return "That password is too long.";
  if (pass.toLowerCase() === name.toLowerCase() || WEAK.includes(pass.toLowerCase())) return "That password is too easy to guess. Pick another.";
  return "";
}
const pwWhy = `<p class="small">No email is used, so there is <b>no password reset</b>: write it down, or add Discord or Google to this account as a backup. Your password never leaves this device; only a scrambled key made from it is sent.</p>`;
const pwErr = () => pwMsg ? `<p class="small" style="color:var(--bad)">⚠ ${esc(pwMsg)}</p>` : "";
function pwRow(rm) {
  const pi = ids.find(i => i.provider === "password");
  if (pi) return `<div class="lgr"><span>🔒 Username · <b>${esc(pi.email)}</b></span><span><button data-a="pwopen" data-m="chg">Change password</button> ${rm(pi)}</span></div>${pwOpen === "chg" ? `<div class="pwf"><div class="mrow"><input id="pwc" type="password" autocomplete="current-password" placeholder="Current password" style="flex:1;min-width:140px"><input id="pwp" type="password" autocomplete="new-password" placeholder="New password" style="flex:1;min-width:140px"><button class="big" data-a="pwsave">Save</button></div>${pwErr()}</div>` : ""}`;
  const sug = (user && user.name || "").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 20);
  return `<div class="lgr"><span>🔒 Username & password · not set</span><button data-a="pwopen" data-m="add">Add one</button></div>${pwOpen === "add" ? `<div class="pwf"><p class="small">Handy when Discord and Google are blocked or need approval, like on a school computer. It logs into this same account and save.</p><div class="mrow"><input id="pwu" maxlength="20" autocomplete="username" value="${esc(pwName || sug)}" placeholder="Username" style="flex:1;min-width:120px"><input id="pwp" type="password" autocomplete="new-password" placeholder="Password (8+ characters)" style="flex:1;min-width:140px"><button class="big" data-a="pwsave">Save</button></div>${pwWhy}${pwErr()}</div>` : ""}`;
}
function loginButtons() {
  return `<button class="big" data-a="login" data-p="discord">Log in with Discord</button>${prov.google ? ` <button class="big" data-a="login" data-p="google" style="background:#fff;color:#222">Log in with Google</button>` : ""}`;
}
function accountHTML() {
  const msg = note && note !== "ok" ? `<p class="small" style="color:var(--bad)">⚠ ${esc(note)}</p>` : "";
  if (!user) return `${msg}<h3 class="ah">Log in to sync and compete</h3>
    <p class="small">Keep one save across your phone and computer, show up on the leaderboards and view other players’ profiles. Playing without an account still works exactly as before.</p>
    <div class="mrow">${loginButtons()}</div>
    <div class="mrow"><button data-a="pwopen" data-m="out">🔑 Use a username and password instead</button></div>
    ${pwOpen === "out" ? `<div class="pwf"><p class="small">For computers where Discord and Google are blocked or need an administrator’s approval. Pick a username and a password: new here? Press Create account. Already made one? Log in.</p><div class="mrow"><input id="pwu" maxlength="20" autocomplete="username" value="${esc(pwName)}" placeholder="Username" style="flex:1;min-width:120px"><input id="pwp" type="password" autocomplete="current-password" placeholder="Password (8+ characters)" style="flex:1;min-width:140px"></div><div class="mrow"><button class="big" data-a="pwgo" data-m="login">Log in</button><button class="big" data-a="pwgo" data-m="register">Create account</button></div>${pwWhy}${pwErr()}</div>` : ""}
    <p class="small">${prov.google ? "Discord is blocked where you are, like on a school Chromebook? Use Google. You can add Discord to the same account later, and the other way around. " : ""}What’s stored: your login’s ID, your Discord name and picture (or your Google email and picture, never your Google name), plus your game save. You can hide yourself from leaderboards or delete everything at any time.</p>
    <h3 class="ah">Reset progress</h3><button id="ares" data-a="reset">Reset all progress</button>
    <p class="small">Erases everything on this device and starts over from zero.</p>`;
  const gs = ids.filter(i => i.provider === "google"), dc = ids.find(i => i.provider === "discord"), onlyOne = ids.length <= 1;
  const rm = i => `<button data-a="unlink" data-i="${i.id}" ${onlyOne ? "disabled title=\"This is your only login, add another one first\"" : ""}>Remove</button>`;
  return `${note === "ok" ? `<p class="small" style="color:var(--ok)">✔ Logged in.</p>` : msg}${okNote ? `<p class="small" style="color:var(--ok)">${esc(okNote)}</p>` : ""}
    <div style="font-size:18px;font-weight:800">${who(user)}</div>
    ${user.needName ? `<p class="small" style="color:var(--warn)">👋 Pick the name other players will see on the leaderboards. (Until you do, you stay off them.)</p>` : ""}
    <div class="mrow"><input id="aname" maxlength="20" autocomplete="off" value="${user.needName ? "" : esc(user.name)}" placeholder="Your leaderboard name" style="flex:1;min-width:140px"><button class="big" data-a="name">Save name</button></div>
    ${nameMsg ? `<p class="small" style="color:var(--bad)">⚠ ${esc(nameMsg)}</p>` : `<p class="small">3 to 20 letters, numbers or spaces. Names are unique.${user.discord && user.nameCustom ? "" : user.discord ? " Right now you show your Discord name." : ""}</p>`}
    ${user.discord && user.nameCustom ? `<button data-a="dname">Use my Discord name instead</button>` : ""}
    <h3 class="ah">Profile picture</h3>
    <div class="mrow">${pic(user, 48)}<button data-a="upl">Upload a picture</button>${user.avatarCustom ? `<button data-a="dpic">Use my default</button>` : ""}<input id="apic" type="file" accept="image/*" hidden></div>
    ${picMsg ? `<p class="small" style="color:var(--bad)">⚠ ${esc(picMsg)}</p>` : `<p class="small">${user.avatarCustom ? "This is a picture you uploaded." : "By default this is the picture from the login you signed up with."} It is squared and shrunk on your device before it is sent.</p>`}
    <h3 class="ah">Logins on this account</h3>
    <div class="lg">${dc ? `<div class="lgr"><span>🎮 Discord · <b>@${esc(user.discord.name || user.discord.display)}</b></span>${rm(dc)}</div>` : prov.discord ? `<div class="lgr"><span>🎮 Discord · not linked</span><button data-a="link" data-p="discord">Link Discord</button></div>` : ""}
    ${gs.map(g => `<div class="lgr"><span>🔑 Google · ${esc(g.email || "account")}</span><span>${!dc && gs.length > 1 ? `<button data-a="pic" data-i="${g.id}">Use its picture</button> ` : ""}${rm(g)}</span></div>`).join("")}
    ${pwRow(rm)}
    ${prov.google ? `<div class="lgr"><span>${gs.length}/3 Google accounts</span><button data-a="link" data-p="google" ${gs.length >= 3 ? "disabled" : ""}>+ Add a Google account</button></div>` : ""}</div>
    <p class="small">Any of these logs into this same account and save. Google accounts only log you in (and lend a picture when there’s no Discord); your Google name is never shown, and others never see your email. ${dc ? "Your name and picture come from Discord unless you pick your own name." : "Linking Discord later makes your picture (and, if you want, name) come from Discord."} If a login you add already has its own account, the two are combined and the save that’s further ahead is kept (the other is backed up).</p>
    <p class="small">${esc(syncNote || "Your save syncs to the cloud every 5 minutes while this page is open, and when you leave the page.")}</p>
    <div class="mrow"><button class="big" data-a="sync">☁ Sync now</button><button data-a="logout">Log out</button></div>
    <h3 class="ah">Privacy</h3>
    <div class="mrow"><button data-a="vis">${user.public ? "✔ Visible on leaderboards" : "✖ Hidden from leaderboards"} (tap to change)</button></div>
    <p class="small">When visible, other players can see your name, picture, linked Discord username and game stats. Your save itself is never shown.</p>
    <h3 class="ah">Reset progress</h3><button id="ares" data-a="reset">Reset all progress</button>
    <p class="small">Erases your save on this device and in the cloud, and starts over from zero. You stay logged in, and the leaderboards show your new numbers.</p>
    <h3 class="ah">Delete account</h3><button id="adel" data-a="del">Delete my account and cloud save</button>
    <p class="small">This removes your cloud save, profile, linked logins and leaderboard entry. Your progress on this device stays.</p>`;
}
function lbHTML() {
  if (!user) scope = "all";
  const who2 = user ? `<div class="tabs scope"><button class="${scope === "all" ? "on" : ""}" data-scope="all">🌍 Everyone</button><button class="${scope === "friends" ? "on" : ""}" data-scope="friends">👥 Friends</button></div>` : "";
  const tabs = who2 + `<div class="tabs">${Object.keys(BOARDS).map(k => `<button class="${k === board ? "on" : ""}" data-board="${k}">${BOARDS[k][0]}</button>`).join("")}</div>`;
  if (!rows) return tabs + `<p class="small">Loading…</p>`;
  if (scope === "friends" && !rows.some(r => user && r.id !== user.id)) return tabs + `<p class="small">No friends here yet. Open someone’s profile from the leaderboard and tap Add friend, and you’ll be ranked against them here.</p>`;
  const you = !user || !rank ? "" : rank.needName ? `<p class="small lbyou">Pick a leaderboard name in your account to appear here.</p>` : rank.hidden ? `<p class="small lbyou">You’re hidden from the leaderboards.</p>` : rank.rank ? `<p class="small lbyou">Your rank: <b>#${rank.rank}</b> (${val(board, rank.value)})</p>` : "";
  const list = rows.length ? `<div class="lbl">${rows.map((r, i) => `<div class="lbr${user && r.id === user.id ? " me" : ""}"><span class="rk">${i + 1}</span><span class="nm"><a href="#" data-p="${esc(r.id)}">${who(r)}</a>${handleTag(r)}</span><span class="vl">${val(board, r.v)}</span></div>`).join("")}</div>` : `<p class="small">Nobody is on this board yet. Log in and sync to be the first.</p>`;
  return tabs + (scope === "friends" ? "" : you) + list;
}
/* ---------- Profile page: the achievements here use the same definitions as the game, but hide what this viewer should not see yet ---------- */
const metN = x => { let n = 0; while (n < CALLERS.length && (n === 0 || (x.own[PROG[n]] || 0) > 0 || x.allTot >= COSTS[PROG[n]] * .3)) n++; return n; };   // callers THIS player has met (same rule as the game)
const MED_N = ["Bronze", "Silver", "Gold", "Platinum"], MED_I = ["🥉", "🥈", "🥇", "💎"];
function achBlock(x, cat, met) {
  const vmet = unlockedN();   // callers YOU have met: anything later stays hidden even if the profile owner has them (no spoilers)
  const have = new Set(x.ach), lines = LINES.filter(l => l.cat === cat), singles = ACH.filter(a => a.cat === cat && !a.line);
  const all = ACH.filter(a => a.cat === cat), got = all.filter(a => have.has(a.id)).length;
  let h = `<details class="pfd"><summary><b>${esc(cat)}</b><em>${got}/${all.length}</em></summary>`;
  for (const l of lines) {
    const own = l.tiers.map(a => have.has(a.id)), k = own.filter(Boolean).length, masked = l.caller !== undefined && (RANK[l.caller] >= vmet || (RANK[l.caller] >= met && !k));
    const head = l.caller !== undefined ? (masked ? `<span class="pw unk" style="width:22px;height:22px"></span>` : pw(l.caller, 22)) : `<span class="pfi">${l.ic}</span>`;
    const top = k ? l.tiers[own.lastIndexOf(true)] : null;
    h += `<div class="pfa${k ? " on" : ""}">${head}<span class="pft"><b>${masked ? "???" : esc(l.title)}</b><small>${masked ? "Meet this caller to find out" : top ? esc(top.name) : "Not started"}</small></span><span class="pfp">${l.tiers.map((a, i) => `<u class="${own[i] ? "on" : ""}"></u>`).join("")}</span></div>`;
  }
  let hid = 0;
  for (const a of singles) {
    if (have.has(a.id)) h += `<div class="pfa on"><span class="pfi">✓</span><span class="pft"><b>${esc(a.name)}</b><small>${esc(a.d)}</small></span></div>`;
    else if (a.sec) hid++;
    else h += `<div class="pfa"><span class="pfi">○</span><span class="pft"><b>${esc(a.name)}</b><small>${esc(a.d)}</small></span></div>`;
  }
  if (hid) h += `<div class="pfa hid"><span class="pfi">🤫</span><span class="pft"><b>${hid} secret${hid > 1 ? "s" : ""} not found yet</b></span></div>`;
  return h + `</details>`;
}
function profExtra(s) {
  const x = prof.x; if (!x) return "";
  const R = (l, v) => `<div class="sr"><span>${l}</span><b>${v}</b></div>`, met = metN(x);
  const vmet = unlockedN(), seenG = g => S.gS[g.id] || S.gD[g.id], seenI = i => S.iv[i.id] && S.iv[i.id].n > 0;   // callers, games and events you haven't met yet stay hidden, even if this player has them
  const unk = (sz, tip) => `<span class="pfx" data-tip="${tip}"><span class="pw unk" style="width:${sz}px;height:${sz}px"></span></span>`;
  let h = `<h3 class="ah">Callers · ${met} met</h3><div class="pfc">${PROG.map(i => { const c = CALLERS[i]; return RANK[i] >= vmet || RANK[i] >= met ? unk(30, "Meet this caller to find out") : `<span class="pfx" data-tip="${esc(c.name)}${x.own[i] ? " ×" + x.own[i] : ""}">${pw(i, 30)}${x.own[i] ? `<small>${x.own[i] > 999 ? "999+" : x.own[i]}</small>` : ""}</span>`; }).join("")}</div>`;
  const played = MINIGAMES.filter(g => x.medals[g.id] !== undefined || x.beaten[g.id]);
  h += `<h3 class="ah">Minigames · ${played.length} beaten or medaled</h3>`;
  h += played.length ? `<div class="pfm">${played.map(g => { if (!seenG(g)) return `<span class="pfx" data-tip="A minigame you haven’t seen yet"><b>❔</b></span>`; const m = x.medals[g.id]; return `<span class="pfx" data-tip="${esc(g.name)}${m !== undefined ? " · " + MED_N[m] : ""}"><b>${g.icon}</b><small>${m !== undefined ? MED_I[m] : "✓"}</small></span>`; }).join("")}</div>` : `<p class="small">None yet.</p>`;
  const ivs = (typeof INTERRUPTS !== "undefined" ? INTERRUPTS : []).filter(i => x.ivw[i.id] > 0), tw = Object.values(x.ivw).reduce((a, b) => a + b, 0);
  h += `<h3 class="ah">Interruptions · ${tw} won</h3>` + (ivs.length ? `<div class="pfm">${ivs.map(i => seenI(i) ? `<span class="pfx" data-tip="${esc(i.name)} · won ${x.ivw[i.id]}×"><b>${i.icon}</b><small>${x.ivw[i.id]}</small></span>` : `<span class="pfx" data-tip="An interruption you haven’t seen yet"><b>❔</b></span>`).join("")}</div>` : `<p class="small">None yet.</p>`);
  h += `<h3 class="ah">More</h3>${R("Reels unlocked", Math.max(0, x.st - 1) + " / " + SEG.length)}${R("Finished BAC videos", x.done.length + " / 3")}${R("Upgrades owned", x.up + " / " + UP.length)}${R("Legacy tree nodes", x.tree + " / " + LEG_NODES.length)}${R("Hey, look! clicks", nf(x.clicks))}${R("Golden bagels", nf(x.gold))}${R("Purchases made", nf(x.buys))}${R("RNGdle rolls", nf(x.rngRolls))}${R("RNGdle badges", x.rngBadges)}`;
  const cats = []; ACH.forEach(a => { if (!cats.includes(a.cat)) cats.push(a.cat); });
  h += `<h3 class="ah">Achievements · ${x.ach.filter(id => ACHID[id]).length}/${ACH.length}</h3><p class="small">Secret achievements this player hasn’t found are hidden, and so are callers they haven’t met.</p>` + cats.map(c => achBlock(x, c, met)).join("");
  return h;
}
const bacProfBtn = id => (user && window.BACSocial ? `<button data-a="bacprof" data-id="${id}">🌐 BAC profile &amp; stamps</button>` : "");   // their page in every BAC game (shared/social.js)
function friendBtn() {
  if (!user || !window.BACFriends || prof.id === user.id) return user && prof.id === user.id ? `<div class="mrow"><span class="small">This is you.</span> ${bacProfBtn(esc(prof.id))}</div>` : "";
  const r = BACFriends.rel(prof.id), id = esc(prof.id);
  const b = r === "friend" ? `<span class="small">✓ Friends</span> <button data-a="fplay" data-id="${id}">🎮 Play a game</button> <button data-a="frm" data-id="${id}" class="${frArm === prof.id ? "bad" : ""}">${frArm === prof.id ? "Really remove?" : "Remove friend"}</button>`
    : r === "sent" ? `<button data-a="fcancel" data-id="${id}">Request sent · Cancel</button>` : r === "incoming" ? `<button class="ok" data-a="faccept" data-id="${id}">✔ Accept friend request</button>`
    : `<button class="big" data-a="fadd" data-id="${id}">➕ Add friend</button>`;
  return `<div class="mrow">${b}${window.BACSocial ? ` <button data-a="cmp" data-id="${id}">⚖️ Compare</button> ${bacProfBtn(id)}` : ""}</div>${frMsg ? `<p class="small" style="color:var(--bad)">${esc(frMsg)}</p>` : ""}`;
}
function profHTML() {
  if (prof === "loading") return `<p class="small">Loading…</p>`;
  if (!prof || prof.error) return `<button data-a="back">← Back</button><p class="small">${esc(prof?.error || "Profile not found.")}</p>`;
  const s = prof.stats, R = (l, v) => `<div class="sr"><span>${l}</span><b>${v}</b></div>`;
  return `<button data-a="back">← Back</button><div class="pf">${who(prof)}</div>${prof.discord ? `<p class="small">Discord: <b>@${esc(prof.discord)}</b></p>` : ""}${friendBtn()}
    ${R("Total earned", nf(s.allTot))}${R("Longest call", dur(s.best))}${R("Legacy", nf(s.leg))}${R("Achievements", s.ach)}${R("Timrek defeats", s.bossW)}${R("Story events won", s.evW)}${R("New calls started", s.resets)}${R("Calls ended", s.ends)}${R("Winters survived", s.winters)}${R("Active time", clock(s.play))}
    ${profExtra(s)}
    ${user && user.admin ? `<p class="small">Discord ID (for bans): ${esc(prof.id)}</p>` : ""}<p class="small">Joined ${new Date(prof.joined).toLocaleDateString()} · last synced ${new Date(prof.lastSync).toLocaleString()}</p>`;
}
function whoHTML() {
  if (!whoD) return "";
  const rs = whoD.rows;
  return `<button data-a="back">← Back</button><h3 class="ah" style="margin-top:12px">${esc(whoD.title)}</h3>` + (rs === null ? `<p class="small">Loading…</p>` : rs === false ? `<p class="small">Couldn’t load that list right now.</p>` : rs.length ? `<p class="small">${rs.length} leaderboard player${rs.length === 1 ? " has" : "s have"} earned this. Tap a name to see their profile.</p><div class="lbl">${rs.map(r => `<div class="lbr who"><span class="nm"><a href="#" data-p="${esc(r.id)}">${who(r)}</a>${handleTag(r)}</span></div>`).join("")}</div>` : `<p class="small">Nobody on the leaderboards has this yet. Be the first!</p>`);
}
async function fetchRm(id) { if (window.BACFriends) await BACFriends.remove(id); }
async function openProfile(id, from) {
  $("lbd").classList.add("show"); backTo = from || (view === "who" ? "who" : "lb"); view = "prof"; prof = "loading"; render();
  const r = await api("/profile/" + id); prof = r.ok ? r.j : { error: (r.j && r.j.error) || "Couldn’t load that profile." }; frMsg = ""; frArm = ""; if (view === "prof") render();
  if (window.BACFriends && user) BACFriends.ensure().then(() => { if (view === "prof") render(); });
}
async function openWho(id) {
  const a = ACHM[id], hidden = !a || (!S.ach.includes(id) && ((a.sec && !secretsOpen()) || (a.line && a.line.caller !== undefined && RANK[a.line.caller] >= unlockedN())));
  $("lbd").classList.add("show"); view = "who"; backTo = "lb"; whoD = { id, title: hidden ? "A secret achievement" : a.name, rows: null }; render();
  const r = await api("/achwho?id=" + encodeURIComponent(id)); if (!whoD || whoD.id !== id) return; whoD.rows = r.ok ? r.j.rows : false; if (view === "who") render();
}
window.BACAcct = { openProfile: id => openProfile(id, "lb"), openWho, who, val, BOARDS, meId: () => (user ? user.id : null), refreshProfile: () => { if (view === "prof") render(); } };
function render() {
  if (!(document.activeElement && document.activeElement.id === "aname")) $("abody").innerHTML = `<div class="cw">${accountHTML()}</div>`;   // don't wipe the name box while someone is typing
  $("lbody").innerHTML = `<div class="cw">${view === "prof" ? profHTML() : view === "who" ? whoHTML() : lbHTML()}</div>`;
  btn.innerHTML = `<span class="ic">👤</span><span class="lb"> ${user ? (user.needName ? "Pick a name" : esc(user.name.slice(0, 12))) : "Account"}</span>`;
}
async function loadBoard() {
  rows = null; rank = null; render();
  if (scope === "friends" && user) {
    const r = await api("/leaderboard/friends?board=" + board);
    rows = r.ok ? r.j.rows : []; if (!r.ok) syncNote = "Can’t reach the server right now."; if (view === "lb") render(); return;
  }
  const r = await api("/leaderboard?board=" + board);
  rows = r.ok ? r.j.rows : []; if (!r.ok) syncNote = "Can’t reach the server right now.";
  if (user) { const k = await api("/rank?board=" + board); if (k.ok) rank = k.j; }
  if (view === "lb") render();
}

/* ---------- 5. Clicks ---------- */
btn.onclick = () => { if (typeof see === "function") see("acct"); $("acct").classList.add("show"); render(); };
lbBtn.onclick = () => { if (typeof see === "function") see("lb"); $("lbd").classList.add("show"); view = "lb"; loadBoard(); };
$("aclose").onclick = () => { $("acct").classList.remove("show"); note = note === "ok" ? "" : note; okNote = ""; nameMsg = ""; };
$("lclose").onclick = () => $("lbd").classList.remove("show");
$("lbody").onclick = async e => {
  const p = e.target.closest("[data-p]"); if (p) { e.preventDefault(); openProfile(p.dataset.p, view === "who" ? "who" : "lb"); return; }
  const cm = e.target.closest("[data-a='cmp']"); if (cm && window.BACSocial) { e.preventDefault(); BACSocial.compare(cm.dataset.id); return; }
  const bp = e.target.closest("[data-a='bacprof']"); if (bp && window.BACSocial) { e.preventDefault(); BACSocial.profile(bp.dataset.id); return; }   // ⚖️ you and them side by side, in both games (shared/social.js)
  const fb = e.target.closest("[data-a^='f']"); if (fb && view === "prof" && window.BACFriends) { e.preventDefault(); const a = fb.dataset.a, id = fb.dataset.id; frMsg = "";
    if (a === "fadd") { const r = await BACFriends.add(id); if (!r.ok) frMsg = r.j.error || "Couldn’t send that request."; }
    else if (a === "faccept") await BACFriends.accept(id); else if (a === "fcancel") await BACFriends.cancel(id);
    else if (a === "fplay") { BACFriends.play(id); return; }
    else if (a === "frm") { if (frArm !== id) { frArm = id; setTimeout(() => { if (frArm === id) { frArm = ""; if (view === "prof") render(); } }, 3000); } else { frArm = ""; await fetchRm(id); } }
    render(); return; }
  const sb = e.target.closest("[data-scope]"); if (sb) { scope = sb.dataset.scope; loadBoard(); return; }
  const bb = e.target.closest("[data-board]"); if (bb) { board = bb.dataset.board; loadBoard(); return; }
  if (e.target.closest('[data-a="back"]')) { view = view === "prof" && backTo === "who" && whoD ? "who" : "lb"; if (view === "lb" && !rows) loadBoard(); else render(); }
};
$("abody").onchange = async e => {
  if (e.target.id !== "apic" || !e.target.files[0]) return; const f = e.target.files[0]; e.target.value = ""; picMsg = "";
  try {
    if (f.size > 12e6) throw new Error("That file is too big (12 MB max).");
    const img = await new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => no(new Error("That isn’t a picture the browser can open.")); im.src = u; });
    const side = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement("canvas"); cv.width = cv.height = 128;
    cv.getContext("2d").drawImage(img, (img.naturalWidth-side)/2, (img.naturalHeight-side)/2, side, side, 0, 0, 128, 128);          // centre-crop to a square
    const r = await api("/me/avatar/upload", { method: "POST", body: JSON.stringify({ data: cv.toDataURL("image/jpeg", .85) }) });
    if (!r.ok) throw new Error(r.j.error || "Couldn’t upload that.");
    toast("Picture saved ✔");
  } catch (err) { picMsg = err.message || "Couldn’t use that picture."; }
  await refreshMe();
};
$("abody").onclick = async e => {
  const a = e.target.closest("[data-a]"); if (!a) return; const act = a.dataset.a;
  if (act === "login") { const n = nonce(); LS.set(NK, n); skipIntro(); save(); location.href = API + (a.dataset.p === "google" ? "/auth/google/login?n=" : "/auth/login?n=") + n; }
  if (act === "link") { const n = nonce(); LS.set(NK, n); skipIntro(); save(); const r = await api("/link/start", { method: "POST", body: JSON.stringify({ provider: a.dataset.p, n }) }); if (r.ok) location.href = r.j.url; else toast(r.j.error || "Couldn’t start that. Try again."); }
  if (act === "name") { const r = await api("/me/name", { method: "POST", body: JSON.stringify({ name: $("aname").value }) }); if (r.ok) { nameMsg = ""; okNote = ""; await refreshMe(); toast("Name saved ✔"); } else { nameMsg = r.j.error || "Couldn’t save that name."; document.activeElement.blur(); render(); } }
  if (act === "dname") { const r = await api("/me/name", { method: "POST", body: JSON.stringify({ name: null }) }); if (r.ok) { nameMsg = ""; await refreshMe(); } else { nameMsg = r.j.error || "Couldn’t do that."; render(); } }
  if (act === "upl") { $("apic").click(); }
  if (act === "dpic") { const r = await api("/me/avatar/upload", { method: "POST", body: JSON.stringify({ data: null }) }); picMsg = r.ok ? "" : (r.j.error || "Couldn’t do that."); await refreshMe(); }
  if (act === "pwopen") { const m = a.dataset.m; pwOpen = pwOpen === m ? "" : m; pwMsg = ""; pwName = ""; render(); if (pwOpen) setTimeout(() => ($("pwu") || $("pwc") || {}).focus && ($("pwu") || $("pwc")).focus(), 30); return; }
  if (act === "pwgo" || act === "pwsave") {
    const adding = act === "pwsave" && pwOpen === "add", changing = act === "pwsave" && pwOpen === "chg", name = $("pwu") ? $("pwu").value.trim() : "", pass = $("pwp").value; if (name) pwName = name;
    const bad = pwProblem(name || "abc", pass, act === "pwgo" ? a.dataset.m === "register" : true) || (changing && !$("pwc").value ? "Type your current password." : "") || (act === "pwgo" && a.dataset.m === "login" && pass.length < 1 ? "Type your password." : "");
    if (act === "pwgo" && !USER_OK.test(name)) { pwMsg = pwProblem(name, pass, false); render(); return; }
    if (bad) { pwMsg = bad; render(); return; }
    a.disabled = true; const t0 = a.textContent; a.textContent = "Working…"; pwMsg = "";
    try {
      if (act === "pwgo") {
        const r = await api("/auth/password", { method: "POST", body: JSON.stringify({ mode: a.dataset.m, username: name, key: await deriveKey(name, pass) }) });
        if (!r.ok) { pwMsg = r.status === 0 ? "Can’t reach the server right now." : (r.j.error || "That didn’t work."); a.disabled = false; a.textContent = t0; render(); return; }
        LS.set(TK, r.j.token); loggedOut = false; pwOpen = ""; pwName = ""; note = "ok"; await init(); dispatchEvent(new Event("bac-login")); return;
      }
      const un = adding ? name : ids.find(i => i.provider === "password").email;
      const body = { key: await deriveKey(un, pass) }; if (adding) body.username = name; else body.current = await deriveKey(un, $("pwc").value);
      const r = await api("/me/password", { method: "POST", body: JSON.stringify(body) });
      if (!r.ok) { pwMsg = r.status === 0 ? "Can’t reach the server right now." : (r.j.error || "That didn’t work."); a.disabled = false; a.textContent = t0; render(); return; }
      pwOpen = ""; okNote = adding ? "✔ Username and password added. You can now log in with them anywhere." : "✔ Password changed. Other devices will need to log in again."; await refreshMe();
    } catch (err) { pwMsg = "Your browser couldn’t do that (" + (err.message || "error") + ")."; render(); }
    return;
  }
  if (act === "pic") { const r = await api("/me/avatar", { method: "POST", body: JSON.stringify({ id: +a.dataset.i }) }); if (r.ok) await refreshMe(); }
  if (act === "unlink") {
    if (!a.dataset.c) { a.dataset.c = 1; a.textContent = "Tap again to remove"; setTimeout(() => { a.dataset.c = ""; a.textContent = "Remove"; }, 4000); return; }
    const r = await api("/identity/" + a.dataset.i, { method: "DELETE" }); if (r.ok) { okNote = "Login removed."; await refreshMe(); } else toast(r.j.error || "Couldn’t remove that login.");
  }
  if (act === "sync") { if (blocked) { blocked = false; const r = await api("/me"); if (r.ok) { cloud = r.j.cloud; reconcile(); } } else { const r = await push(true); if (r && r.ok) toast(r.j.held ? "Saved ✔ (waiting for a quick look)" : "Synced ✔"); } }
  if (act === "logout") { await api("/logout", { method: "POST" }); LS.del(TK); LS.del(RV); user = null; ids = []; cloud = null; rev = 0; syncNote = ""; okNote = ""; render(); }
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
    const r = await api("/me", { method: "DELETE" }); if (r.ok) { LS.del(TK); LS.del(RV); user = null; ids = []; cloud = null; rev = 0; render(); toast("Account deleted."); } }
};

init();
})();
