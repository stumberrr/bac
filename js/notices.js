/* ==========================================================================
   notices.js  |  "WE SAW YOUR SUGGESTION" NOTICES + THE ADMIN REPLY PANEL
   When the owner marks a suggestion Fixed / Added / Seen (or writes a reply), the player gets a pop-up the next time they load the game
   while logged in. It quotes their own suggestion back to them. The pop-up is shown once, then marked as seen on the server.
   Admins (accounts listed in ADMIN_IDS on the Worker) also get a "🛠 Admin" button in the ⋯ menu to send those notices.
   Rule: a notice never interrupts a video or a minigame; it waits.
   ========================================================================== */
(() => {
const API = (typeof ACCOUNT_API === "string" ? ACCOUNT_API : "").replace(/\/+$/, "");
if (!API) return;
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const call = async (path, opt) => {
  const tok = LS.get("bac-token"); if (!tok) throw new Error("no login");
  const r = await fetch(API + path, Object.assign({ headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" } }, opt)), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "error"); return j;
};
const ICON = { fixed: "🔧", added: "🎉", thanks: "👀", declined: "💬", custom: "💬" };
/* ---------- the pop-up players see ---------- */
const nm = document.createElement("div"); nm.className = "modal"; nm.id = "ntcm"; nm.style.zIndex = 170;
nm.innerHTML = '<div class="box ntcb"><div id="ntce" style="font-size:42px"></div><h2 id="ntch"></h2><blockquote id="ntcq" class="ntcq"></blockquote><p id="ntcp"></p><div class="small" id="ntcn"></div><div class="mrow" style="justify-content:center"><button class="big" id="ntcok">OK</button></div></div>';
document.body.appendChild(nm);
let queue = [], showing = null, busy = false;
function next() {
  if (showing || !queue.length) return;
  if (typeof cutOn !== "undefined" && cutOn) return;               // wait for a video to finish
  if (document.querySelector(".modal.show")) return;               // and for other pop-ups
  if (typeof boss !== "undefined" && (boss || catchC || ev || ended || pickOpen || mgOpen || (typeof ivA !== "undefined" && ivA))) { setTimeout(next, 2500); return; }   // and for a quiet moment in the call (no boss, event or minigame)
  const n = showing = queue.shift();
  $("ntce").textContent = ICON[n.kind] || "💬";
  $("ntch").textContent = n.kind === "fixed" ? "Your report was fixed!" : n.kind === "added" ? "Your idea was added!" : n.kind === "thanks" ? "We saw your suggestion" : n.kind === "declined" ? "About your suggestion" : "A reply to your suggestion";
  $("ntcq").innerHTML = n.quote ? "“" + esc(n.quote) + "”" : ""; $("ntcq").style.display = n.quote ? "" : "none";
  $("ntcp").textContent = n.msg; $("ntcn").textContent = (n.sug ? "Suggestion #" + n.sug : "") + (thanks(n) ? " · 🎁 Thank-you gift: " + (n.kind === "added" ? "an hour" : "half an hour") + " of income when you press OK" : "");
  nm.classList.add("show");
}
/* A thank-you for a good idea (an hour of income) or a bug report (half an hour): paid once per notice when the player presses OK, and remembered in the save so the same notice can never pay twice. */
const thanks = n => n && n.sug && (n.kind === "added" || n.kind === "fixed") && typeof pay === "function";
function giveThanks(n) {
  if (!thanks(n)) return; S.nrw = Array.isArray(S.nrw) ? S.nrw : []; if (S.nrw.includes(n.id)) return;
  S.nrw.push(n.id); if (S.nrw.length > 300) S.nrw.shift();
  const g = Math.max(1000, cps() * (n.kind === "added" ? 3600 : 1800)); pay(g); save();
  toast("🎁 Thank you! +" + nf(g) + " commitment for your " + (n.kind === "added" ? "idea" : "bug report") + ".");
}
$("ntcok").onclick = () => {
  const n = showing; showing = null; nm.classList.remove("show"); giveThanks(n);
  if (n) call("/notices/seen", { method: "POST", body: JSON.stringify({ ids: [n.id] }) }).catch(() => {});
  setTimeout(next, 300);
};
async function check() {
  if (busy || !LS.get("bac-token")) return; busy = true;
  try { const j = await call("/notices?v=" + (typeof FEATURE === "number" ? FEATURE : 0)); for (const n of j.notices || []) if (!queue.some(q => q.id === n.id) && !(showing && showing.id === n.id)) queue.push(n); next(); } catch (e) {}
  busy = false;
}
setTimeout(check, 2500); setInterval(next, 2000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
addEventListener("bac-login", check);

/* ---------- the admin panel ---------- */
let adminChecked = false;
async function admin() {
  if (adminChecked || !LS.get("bac-token")) return; adminChecked = true;
  try {
    const j = await call("/me"); if (!(j.user && j.user.admin)) return;
    const b = document.createElement("button"); b.id = "adm-open"; b.textContent = "🛠 Admin"; $("morelist").appendChild(b); b.onclick = openAdmin;
    adminOn = true; pending(); setInterval(() => { if (!document.hidden) pending(); }, 5 * 60 * 1000);
  } catch (e) { adminChecked = false; }
}
/* the red number: suggestions nobody has dealt with yet (not hidden, and no Fixed / Added / Seen / Decline / reply sent) */
let adminOn = false;
async function pending() {
  if (!adminOn) return;
  try {
    const j = await call("/admin/suggestions"), n = j.suggestions.filter(x => !x.sent.length).length + (j.held || 0), b = $("adm-open"); if (!b) return;   // (+ Keep the Call Alive saves waiting for a look)
    b.textContent = n ? `🛠 Admin · ${n} new` : "🛠 Admin"; b.classList.toggle("hasnew", n > 0); $("more-btn").classList.toggle("hasadm", n > 0);
  } catch (e) {}
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) pending(); });
setTimeout(admin, 3000);
const am = document.createElement("div"); am.className = "modal"; am.id = "admm";
am.innerHTML = '<div class="box admb"><h2>🛠 Suggestions</h2><p class="small">Tap a button to send that player a pop-up the next time they load the game. It quotes their suggestion back to them. ✔ means it was already sent. <b>Hide</b> removes a suggestion from this list and tells the player nothing.</p><div class="mrow" style="justify-content:center;margin:6px 0"><button id="admpb">👥 Players</button><button id="admnb">📰 BAC News</button></div><div id="admheld" hidden></div><label class="chk small"><input type="checkbox" id="admh"> Show hidden</label><div id="adml">Loading…</div><div class="mrow" style="justify-content:center"><button id="admx">Close</button></div></div>';
const ap = document.createElement("div"); ap.className = "modal"; ap.id = "admp";
ap.innerHTML = '<div class="box admb"><h2>👥 Players</h2><p class="small">When each player last synced their game to the cloud (it syncs about every 5 minutes while the game is open), newest first. Only players with an account show up here.</p><div id="admpl">Loading…</div><div class="mrow" style="justify-content:center"><button id="admpx">Close</button></div></div>';
const verTxt = p => { if (!p.last) return ""; const top = typeof CHANGELOG !== "undefined" ? CHANGELOG[0].n : 0, e = p.cv && typeof CHANGELOG !== "undefined" ? CHANGELOG.find(c => c.n === p.cv) : null;
  if (!p.cv) return ' · <span title="They have not synced since this was added.">version unknown</span>';
  const old = top && p.cv < top; return ' · <b style="' + (old ? "color:var(--warn)" : "") + '">v' + esc(e ? e.v : "?" + p.cv) + '</b>' + (old ? " (behind)" : ""); };
const whenTxt = t => { if (!t) return "never synced"; const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return (s < 90 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 172800 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago") + " · " + new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
const openPlayers = async () => {
  ap.classList.add("show"); const L = $("admpl"); L.textContent = "Loading…";
  try {
    const j = await call("/admin/players");
    L.innerHTML = `<p class="small"><b>${j.total}</b> players · ${j.players.filter(p => p.last && Date.now() - p.last < 864e5).length} synced in the last 24 hours</p>` + j.players.map(p => `<div class="admr${p.held ? " admheld" : ""}"><b>${esc(p.name || "?")}</b>${p.discord ? ` <span class="small">(${esc(p.discord)})</span>` : ""}${p.banned ? " 🚫" : ""}<div class="small">${whenTxt(p.last)}${verTxt(p)}${p.last ? ` · ${nf(p.tot)} earned${p.held ? "" : ` · <button class="small admundo" data-undo="${esc(p.id)}" data-n="${esc(p.name || "?")}">Undo a cheat</button>`}` : ""}${p.cut ? ` · <span title="An admin threw away or undid a jump of theirs, so jumps are refused until then.">jumps refused until ${esc(new Date(p.cut + 30 * 864e5).toLocaleDateString([], { month: "short", day: "numeric" }))}</span>` : ""}</div>${p.held ? heldTxt(p) : ""}</div>`).join("");
  } catch (e) { L.textContent = "Couldn’t load: " + e.message; }
};
/* 🛠 A save that jumped more than the game allows waits here (the server kept it aside, and nothing of it is on the leaderboards, stamps or BAC News yet).
   Let it count (it's real: two devices, say) or throw it away (a cheat: their jumps are then refused for 30 days, with a box offering their cloud save). */
const heldTxt = p => `<div class="admwait"><b>⚠ Waiting for a look.</b> Their total earned jumped from ${esc(nf(p.held.from))} to ${esc(nf(p.held.to))}, faster than the game allows${p.held.at > p.held.first + 90000 ? ` (first ${esc(when2(p.held.first))}, last ${esc(when2(p.held.at))})` : ` (${esc(when2(p.held.first))})`}. Their game keeps syncing as normal, but the leaderboards don’t see it.
  <div class="mrow"><button class="small" data-hold="count" data-id="${esc(p.id)}" data-n="${esc(p.name || "?")}">It’s real: let it count</button><button class="small" data-hold="drop" data-id="${esc(p.id)}" data-n="${esc(p.name || "?")}">It’s a cheat: throw it away</button></div></div>`;
/* 🛠 Undo a cheat: puts a player's save back to before a jump the game can't make (the server's /admin/ktca/rollback). First it only shows what would change. */
const au = document.createElement("div"); au.className = "modal"; au.id = "admu";
au.innerHTML = '<div class="box admb"><h2>Undo a cheat</h2><div id="admul">Loading…</div><div class="mrow" style="justify-content:center"><button class="big" id="admugo" hidden>Undo it</button><button id="admux">Close</button></div></div>';
document.body.appendChild(au); $("admux").onclick = () => au.classList.remove("show"); au.onclick = e => { if (e.target === au) au.classList.remove("show"); };
const undo = { id: "", name: "", at: 0, total: "" };
const when2 = t => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
async function undoLoad(apply) {
  const U = $("admul"), go = $("admugo"); U.textContent = apply ? "Undoing…" : "Loading…"; go.hidden = true;
  try {
    const j = await call("/admin/ktca/rollback", { method: "POST", body: JSON.stringify({ id: undo.id, dry: !apply, at: undo.at || undefined, total: undo.total === "" ? undefined : undo.total }) });
    const pts = (j.points || []).map(([t, tot]) => `<button class="small admpt${t === j.jumpAt ? " jump" : ""}" data-at="${t + 1}" title="Go back to this snapshot">${esc(when2(t))} · ${esc(nf(tot))}${t === j.jumpAt ? " ⚠ jump" : ""}</button>`).join(" ");
    const manual = `<p class="small">Or type the total earned to go back to (like 2e15): <input id="admut" size="10" value="${esc(undo.total)}"> <button class="small" id="admutg">Check</button></p>`;
    if (!j.ok) { U.innerHTML = `<p><b>${esc(undo.name)}</b>: no jump found in their progress snapshots.</p>${pts ? `<p class="small">Pick the last good snapshot:</p><p>${pts}</p>` : ""}${manual}`; return; }
    const row = (l, a, b) => `<div class="sr"><span>${l}</span><span>${esc(nf(a))}</span><span>${esc(nf(b))}</span></div>`;
    U.innerHTML = `<p><b>${esc(undo.name)}</b>${apply ? " is undone: back" : " goes back"} to ${j.manual ? "the total you typed" : "the snapshot from " + esc(when2(j.snapshot))}${j.jumpAt && !j.manual ? ` (the jump came at ${esc(when2(j.jumpAt))})` : ""}.</p>
      <div class="sr"><b></b><b>Now</b><b>After</b></div>${row("Total earned", j.before.tot, j.after.tot)}${row("Legacy", j.before.leg, j.after.leg)}${row("Achievements", j.before.ach, j.after.ach)}${row("New calls", j.before.resets, j.after.resets)}
      <p class="small">Their current call starts over (its callers and upgrades were bought with the fake commitment).${j.treeEmptied ? " Their Legacy tree is emptied, so their real points can buy it again." : ""}
      ${j.stamps.length ? " Stamps taken back: " + j.stamps.map(x => esc(x.name)).join(", ") + "." : " No stamps to take back."} ${j.news ? j.news + " BAC News item" + (j.news === 1 ? "" : "s") + " removed." : ""} ${j.logRows} later snapshot${j.logRows === 1 ? "" : "s"} deleted. Their save from before this is kept as a backup.</p>
      ${apply ? "" : `${pts ? `<details><summary class="small">Pick another snapshot</summary><p>${pts}</p></details>` : ""}${manual}`}`;
    go.hidden = !!apply;
  } catch (e) { U.textContent = "Couldn’t: " + e.message; }
}
ap.querySelector("#admpl").addEventListener("click", async e => {
  const hb = e.target.closest("[data-hold]");
  if (hb) {
    const count = hb.dataset.hold === "count";
    if (!confirm(count ? `Let ${hb.dataset.n}'s save count? It goes into their cloud save, the leaderboards and BAC News.` : `Throw away ${hb.dataset.n}'s jumped save? Their cloud save stays as it is, and jumps from them are refused for 30 days.`)) return;
    hb.disabled = true;
    try { await call("/admin/ktca/hold", { method: "POST", body: JSON.stringify({ id: hb.dataset.id, act: hb.dataset.hold }) }); toast(count ? "It counts now." : "Thrown away."); openPlayers(); pending(); }
    catch (er) { hb.disabled = false; toast("Couldn’t: " + er.message); }
    return;
  }
  const b = e.target.closest("[data-undo]"); if (!b) return; Object.assign(undo, { id: b.dataset.undo, name: b.dataset.n, at: 0, total: "" }); document.body.appendChild(au); au.classList.add("show"); undoLoad(false); });   // (moved to the end so it opens on top of Players)
$("admul").addEventListener("click", e => {
  const p = e.target.closest("[data-at]"); if (p) { undo.at = +p.dataset.at; undo.total = ""; return undoLoad(false); }
  if (e.target.id === "admutg") { undo.total = $("admut").value.trim(); undo.at = 0; return undoLoad(false); }
});
$("admugo").onclick = () => { if (confirm("Undo " + undo.name + "'s cheat? Their save goes back as shown.")) undoLoad(true); };
document.body.appendChild(am); document.body.appendChild(ap); $("admpx").onclick = () => ap.classList.remove("show"); ap.onclick = e => { if (e.target === ap) ap.classList.remove("show"); }; $("admpb").onclick = openPlayers; $("admnb").onclick = () => { am.classList.remove("show"); if (window.BACStamps) BACStamps.open("admin"); }; $("admx").onclick = () => { am.classList.remove("show"); pending(); }; $("admh").onchange = openAdmin; am.onclick = e => { if (e.target === am) am.classList.remove("show"); };
async function openAdmin() {
  am.classList.add("show"); const L = $("adml"); L.textContent = "Loading…";
  try {
    const j = await call("/admin/suggestions" + ($("admh").checked ? "?hidden=1" : ""));
    const W = $("admheld"); W.hidden = !j.held; if (j.held) W.innerHTML = `<div class="admwait"><b>⚠ ${j.held} Keep the Call Alive save${j.held === 1 ? " is" : "s are"} waiting for a look</b> (a total that jumped more than the game allows). <button class="small" data-openp>Open 👥 Players</button></div>`;
    L.innerHTML = j.suggestions.map(s => `<div class="admr" data-s="${s.id}"><div class="small">${s.sent.length ? "" : '<span class="admnew">NEW</span> '}<b>#${s.id}</b> · ${s.game === "poly" ? "🎲 BACopoly · " : s.game === "life" ? "🧬 BACLife · " : s.game === "mon" ? "🐾 BACemon · " : s.game === "bb" ? "BetterBAC · " : ""}${esc(s.name || "?")} · ${esc(s.kind || "")} · ${new Date(s.created).toLocaleDateString()}</div><div class="admt">${esc(s.text)}</div><div class="mrow" style="justify-content:flex-start">${["fixed", "added", "thanks", "declined"].map(k => `<button data-k="${k}">${s.sent.includes(k) ? "✔ " : ""}${{ fixed: "Fixed", added: "Added", thanks: "Seen", declined: "Decline" }[k]}</button>`).join("")}<button data-k="custom">${s.sent.includes("custom") ? "✔ " : ""}Reply…</button><button data-k="hide">${s.hidden ? "Unhide" : "Hide"}</button></div></div>`).join("") || "No suggestions yet.";
  } catch (e) { L.textContent = "Couldn’t load: " + e.message; }
}
$("admheld").onclick = e => { if (e.target.closest("[data-openp]")) openPlayers(); };
$("adml").onclick = async e => {
  const bt = e.target.closest("button[data-k]"); if (!bt) return; const row = bt.closest("[data-s]"), id = +row.dataset.s, k = bt.dataset.k; let note = "";
  if (k === "hide") {
    bt.disabled = true; const un = bt.textContent === "Unhide";
    try { await call("/admin/hide", { method: "POST", body: JSON.stringify({ suggestion: id, hidden: !un }) }); if ($("admh").checked) bt.textContent = un ? "Hide" : "Unhide"; else row.remove(); bt.disabled = false; pending(); }
    catch (er) { bt.textContent = "⚠ " + er.message; bt.disabled = false; }
    return;
  }
  if (k === "custom") { note = (prompt("Reply to show this player (they see it with their suggestion quoted):") || "").trim(); if (!note) return; }
  bt.disabled = true;
  try { const r = await call("/admin/notice", { method: "POST", body: JSON.stringify({ suggestion: id, status: k, note }) }); bt.textContent = (r.already ? "✔ already sent" : "✔ sent"); row.querySelector(".admnew") && row.querySelector(".admnew").remove(); pending(); }
  catch (er) { bt.textContent = "⚠ " + er.message; bt.disabled = false; }
};
})();
