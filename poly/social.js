/* ==========================================================================
   poly/social.js  |  BACopoly: 💡 suggestions, the replies to them, and the 🛠 admin panel (the same one as Keep the Call Alive's)
   Friends, profiles, rivalries and ⚖️ Compare live in shared/social.js (every BAC page uses that one).
   - Suggestions go to the same place as Keep the Call Alive's (tagged as BACopoly), and get emailed the same way.
   - When the owner answers one (Fixed / Added / Seen / Decline / a reply), the player gets a pop-up here the next time they open BACopoly.
   - Admins (ADMIN_IDS on the Worker) get 🛠 Admin in the menu: 👥 Players at the top, then every suggestion with its reply buttons.
   ========================================================================== */
const PolySocial = (() => {
  /* ---------- 💡 suggest something ---------- */
  let kind = "idea";
  function suggest() {
    if (!Net.token()) { modal(`<h2>💡 Suggest something</h2><p>Log in first (🌐 Play online → log in), so we know who it’s from and can answer you.</p><div class="row end"><button data-x="1">OK</button></div>`); return; }
    modal(`<h2>💡 Suggest something</h2><p class="small muted" style="margin-top:0">An idea, a bug, anything about BACopoly. When it’s answered you’ll get a pop-up here.</p>
      <span class="seg" id="sgk">${[["idea", "💡 Idea"], ["bug", "🐛 Bug"], ["other", "💬 Other"]].map(([k, n]) => `<button data-sgk="${k}" class="${kind === k ? "on" : ""}">${n}</button>`).join("")}</span>
      <textarea id="sgt" maxlength="1000" rows="5" placeholder="What should BACopoly have, or what went wrong?" style="width:100%;margin-top:10px"></textarea>
      <div class="row" style="margin-top:8px"><span class="small muted" id="sgn">0 / 1000</span><span style="flex:1"></span><button data-x="1">Cancel</button><button class="pri" data-sg="send">Send</button></div><div class="small" id="sgm" style="margin-top:6px"></div>`, { kind: "suggest" });
  }
  async function send(b) {
    const t = ($("sgt").value || "").trim(), m = $("sgm");
    if (t.length < 5) { m.innerHTML = '<span class="bad-t">Write at least a few words.</span>'; return; }
    b.disabled = true; m.textContent = "Sending…";
    const r = await Net.api("/suggest", { text: t, kind, game: "poly" });
    b.disabled = false;
    if (!r.ok) { m.innerHTML = `<span class="bad-t">${esc(r.j.error || "That didn’t send. Try again in a minute.")}</span>`; return; }
    modal(`<h2>💡 Thank you!</h2><p>${r.j.dup ? "Someone already suggested exactly that today, so it’s on the list." : "Got it. You’ll get a pop-up here in BACopoly when it’s answered."}</p><div class="row end"><button class="pri" data-x="1">OK</button></div>`);
  }

  /* ---------- the replies (shown once, when nothing else is open and you're not mid-turn) ---------- */
  const ICON = { fixed: "🔧", added: "🎉", thanks: "👀", declined: "💬", custom: "💬" };
  let queue = [], showing = null, checking = false;
  async function check() {
    if (checking || !Net.token()) return; checking = true;
    const r = await Net.api("/notices?v=0&game=poly");
    if (r.ok) (r.j.notices || []).forEach(n => { if (!queue.some(q => q.id === n.id) && !(showing && showing.id === n.id)) queue.push(n); });
    checking = false; next();
  }
  function next() {
    if (showing || !queue.length || modalOpen() || (window.BACSocial && BACSocial.isOpen())) return;
    if (typeof Game !== "undefined" && Game.mode) return;   // never during a game: it waits for the menus
    const n = showing = queue.shift();
    modal(`<div style="text-align:center"><div style="font-size:42px">${ICON[n.kind] || "💬"}</div><h2>${n.kind === "fixed" ? "Your report was fixed!" : n.kind === "added" ? "Your idea was added!" : n.kind === "thanks" ? "We saw your suggestion" : n.kind === "declined" ? "About your suggestion" : "A reply to your suggestion"}</h2>
      ${n.quote ? `<blockquote class="ntcq">“${esc(n.quote)}”</blockquote>` : ""}<p>${esc(n.msg)}</p><div class="small muted">${n.sug ? "Suggestion #" + n.sug : ""}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="pri" data-sg="seen">OK</button></div></div>`, { kind: "notice", lock: true });
  }
  function seen() { const n = showing; showing = null; closeModal(); if (n) Net.api("/notices/seen", { ids: [n.id] }); setTimeout(next, 400); }
  setTimeout(check, 3000); setInterval(next, 2500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });

  /* ---------- 🛠 admin ---------- */
  let newCount = 0, adminOn = false, showHidden = false;
  async function pending() {
    if (!adminOn) return 0;
    const r = await Net.api("/admin/suggestions"); newCount = r.ok ? r.j.suggestions.filter(x => !x.sent.length).length : newCount; return newCount;
  }
  const verOf = n => { const e = typeof POLY_CHANGELOG !== "undefined" ? POLY_CHANGELOG.find(c => c.n === n) : null; return e ? "v" + e.v : n ? "?" + n : "version unknown"; };
  const when = t => { if (!t) return "never"; const s = Math.max(0, (Date.now() - t) / 1000); return s < 90 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 172800 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago"; };
  async function admin() {
    modal(`<h2>🛠 Admin</h2><div class="row" style="justify-content:center;margin:2px 0 8px"><button data-ad="players">👥 Players</button><button data-ad="news">📰 BAC News</button></div>
      <p class="small muted" style="margin:0 0 6px">Every suggestion from every BAC game. Tap a button to send that player a pop-up the next time they open that game (it quotes their suggestion). ✔ = already sent. <b>Hide</b> just removes it from this list.</p>
      <label class="small"><input type="checkbox" data-ad="hidden" ${showHidden ? "checked" : ""}> Show hidden</label><div id="adl" style="margin-top:8px"><span class="spin"></span></div>`, { wide: true, kind: "admin" });
    const r = await Net.api("/admin/suggestions" + (showHidden ? "?hidden=1" : ""));
    const el = $("adl"); if (!el) return;
    if (!r.ok) { el.textContent = "Couldn’t load: " + (r.j.error || "error"); return; }
    el.innerHTML = r.j.suggestions.map(s => `<div class="adr" data-s="${s.id}"><div class="small">${s.sent.length ? "" : '<span class="badge" style="position:static;display:inline-block">NEW</span> '}<b>#${s.id}</b> · ${s.game === "poly" ? "🎲 BACopoly" : s.game === "life" ? "🧬 BACLife" : s.game === "mon" ? "🐾 BACemon" : s.game === "bb" ? "BetterBAC" : "📞 Keep the Call Alive"} · ${esc(s.name || "?")} · ${esc(s.kind || "")} · ${new Date(s.created).toLocaleDateString()}</div>
      <div style="margin:4px 0;white-space:pre-wrap">${esc(s.text)}</div><div class="row">${["fixed", "added", "thanks", "declined"].map(k => `<button class="sm" data-adk="${k}">${s.sent.includes(k) ? "✔ " : ""}${{ fixed: "Fixed", added: "Added", thanks: "Seen", declined: "Decline" }[k]}</button>`).join("")}<button class="sm" data-adk="custom">${s.sent.includes("custom") ? "✔ " : ""}Reply…</button><button class="sm ghost" data-adk="hide">${s.hidden ? "Unhide" : "Hide"}</button></div></div>`).join("") || '<p class="muted">No suggestions yet.</p>';
  }
  async function players() {
    modal(`<h2>👥 Players</h2><p class="small muted" style="margin-top:0">Who opened BACopoly while logged in, newest first, with the version they had and their online record. (Solo-only players without an account don’t show up.)</p><div id="adp"><span class="spin"></span></div><div class="row end" style="margin-top:10px"><button data-ad="back">← Suggestions</button></div>`, { wide: true, kind: "admin" });
    const r = await Net.api("/admin/players?game=poly"), el = $("adp"); if (!el) return;
    if (!r.ok) { el.textContent = "Couldn’t load: " + (r.j.error || "error"); return; }
    const top = typeof POLY_CHANGELOG !== "undefined" ? POLY_CHANGELOG[0].n : 0;
    el.innerHTML = `<p class="small"><b>${r.j.total}</b> players · ${r.j.players.filter(p => p.last && Date.now() - p.last < 864e5).length} in the last 24 hours</p><div class="list">` + r.j.players.map(p => `<div class="li"><div class="grow"><b>${esc(p.name || "?")}</b>${p.discord ? ` <span class="small muted">(@${esc(p.discord)})</span>` : ""}${p.banned ? " 🚫" : ""}<small>opened ${when(p.last)}${p.cv ? ` · <b style="${p.cv < top ? "color:var(--warn)" : ""}">${verOf(p.cv)}</b>${p.cv < top ? " (behind)" : ""}` : ""} · ${p.games} ranked game${p.games === 1 ? "" : "s"}, ${p.wins} win${p.wins === 1 ? "" : "s"}${p.games ? ", rating " + p.rating : ""}</small></div></div>`).join("") + "</div>";
  }
  document.addEventListener("click", async e => {
    const k = e.target.closest("[data-sgk]"); if (k) { kind = k.dataset.sgk; document.querySelectorAll("[data-sgk]").forEach(b => b.classList.toggle("on", b === k)); return; }
    const g = e.target.closest("[data-sg]");
    if (g) { if (g.dataset.sg === "send") send(g); if (g.dataset.sg === "seen") seen(); return; }
    const a = e.target.closest("[data-ad]");
    if (a && a.tagName === "BUTTON") { if (a.dataset.ad === "players") players(); if (a.dataset.ad === "back") admin(); if (a.dataset.ad === "news" && window.BACStamps) { closeModal(); BACStamps.open("admin"); } return; }
    const ak = e.target.closest("[data-adk]"); if (!ak) return;
    const row = ak.closest("[data-s]"), id = +row.dataset.s, kk = ak.dataset.adk;
    if (kk === "hide") {
      ak.disabled = true; const un = ak.textContent === "Unhide", r = await Net.api("/admin/hide", { suggestion: id, hidden: !un });
      if (!r.ok) { ak.textContent = "⚠ " + (r.j.error || "error"); ak.disabled = false; return; }
      if (showHidden) { ak.textContent = un ? "Hide" : "Unhide"; ak.disabled = false; } else row.remove();
      pending(); return;
    }
    let note = ""; if (kk === "custom") { note = (prompt("Reply to show this player (they see it with their suggestion quoted):") || "").trim(); if (!note) return; }
    ak.disabled = true;
    const r = await Net.api("/admin/notice", { suggestion: id, status: kk, note });
    if (r.ok) { ak.textContent = r.j.already ? "✔ already sent" : "✔ sent"; const nb = row.querySelector(".badge"); if (nb) nb.remove(); pending(); } else { ak.textContent = "⚠ " + (r.j.error || "error"); ak.disabled = false; }
  });
  document.addEventListener("input", e => { if (e.target.id === "sgt") { const n = $("sgn"); if (n) n.textContent = e.target.value.length + " / 1000"; } });
  document.addEventListener("change", e => { if (e.target.dataset && e.target.dataset.ad === "hidden") { showHidden = e.target.checked; admin(); } });
  return {
    suggest, admin, check, pending,
    setAdmin(on) { if (on && !adminOn) { adminOn = true; pending().then(() => { if (typeof Screens !== "undefined") Screens.refreshMenu(); }); } },
    get newCount() { return newCount; },
  };
})();
