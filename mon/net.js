/* ==========================================================================
   mon/net.js  |  BACemon online: the same BAC account as every other BAC game (poly/net.js),
   cloud saves (one per save file), leaderboards, ⚔️ online battles, 💡 suggestions and the replies to them, 📰 What's new,
   👥 friends and the 🛠 admin panel.
   The game itself never needs the internet: everything here is extra, and it all fails quietly.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M; if (!M || typeof Net === "undefined") return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const NEWS_KEY = "bacemon-news", TOMB = "bacemon-deleted";
  const LOG = typeof MON_CHANGELOG !== "undefined" ? MON_CHANGELOG : [];
  const newsTop = () => (LOG[0] ? LOG[0].n : 0);
  let home = null, blocked = false, lastUp = 0, upTimer = null, uploading = false, providers = null, pwMode = "login", adminOn = false, newCount = 0;
  const cloudUp = {};   // save file -> when its cloud copy was last saved (as far as this device knows)
  // save files deleted while logged out: their cloud copies are deleted at the next log in, so they don't come back
  const tombs = () => { try { return JSON.parse(LS.get(TOMB) || "{}") || {}; } catch (e) { return {}; } }, setTombs = t => LS.set(TOMB, JSON.stringify(t));
  const anySave = () => [1, 2, 3].some(n => LS.get(M.slotKey(n)));

  /* ---------- windows and toasts (the game stops reading keys while a window is open) ---------- */
  const XBTN = '<button class="x" data-x="1" aria-label="Close">✕</button>';   // a ✕ that stays at the top of a window, like the other BAC games
  function modal(html, o) {
    o = o || {}; const m = $("modal"), b = $("mbox");
    b.innerHTML = (o.lock ? "" : XBTN) + html; b.style.maxWidth = o.wide ? "640px" : "";
    m.dataset.kind = o.kind || ""; m.dataset.lock = o.lock ? "1" : ""; m.classList.add("on"); M.inputLocked = true;
  }
  function closeModal() { const m = $("modal"); m.classList.remove("on"); m.dataset.kind = ""; if (!(window.BACSocial && BACSocial.isOpen()) && !(window.BACStamps && BACStamps.isOpen())) M.inputLocked = false; }
  const modalOpen = k => $("modal").classList.contains("on") && (!k || $("modal").dataset.kind === k);
  let tt = 0;
  function toast(t, ms) { const el = $("toast"); el.innerHTML = t; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), ms || 2600); }
  $("modal").addEventListener("click", e => { if (e.target.id === "modal" && !$("modal").dataset.lock) closeModal(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && modalOpen() && !$("modal").dataset.lock) closeModal(); });
  // keep the game paused while the friends window is open too
  setInterval(() => { const soc = !!(window.BACSocial && BACSocial.isOpen()) || !!(window.BACStamps && BACStamps.isOpen()); if (soc) M.inputLocked = true; else if (!modalOpen()) M.inputLocked = false; }, 300);

  /* ---------- the buttons on the bar above the game ---------- */
  const bar = $("bar"), tog = $("padtog");
  const BTNS = [["nb-pvp", "⚔️", "Online battles"], ["nb-lb", "🏆", "Leaderboards"], ["nb-news", "📰", "What's new"], ["nb-sug", "💡", "Suggest something"], ["nb-fr", "👥", "Friends"], ["nb-acct", "☁️", "Account and cloud save"], ["nb-adm", "🛠", "Admin"]];
  for (const [id, ic, t] of BTNS) { const b = document.createElement("button"); b.id = id; b.title = t; b.innerHTML = ic + '<i class="nbadge"></i>'; bar.insertBefore(b, tog); }
  $("nb-adm").style.display = "none";
  const css = document.createElement("style");
  css.textContent = "#bar button{position:relative}.nbadge{position:absolute;top:-3px;right:-3px;min-width:15px;height:15px;border-radius:8px;background:#e8484a;color:#fff;font:800 10px/15px Nunito,sans-serif;font-style:normal;padding:0 3px;display:none}.nbadge.on{display:block}"
    + ".modal .seg{display:inline-flex;gap:4px}.modal .seg button.on{background:#3533CD;color:#d9ffff}.modal .li{display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #2a2d3d}.modal .grow{flex:1}.modal .li small{display:block;color:var(--muted)}"
    + ".adr{border-bottom:1px solid #2a2d3d;padding:8px 0}.adr button.sm,.modal button.sm{padding:5px 9px;font-size:12px}.ntcq{border-left:3px solid #3533CD;margin:8px 0;padding:4px 10px;color:var(--muted)}.ok-t{color:#6ad88a}.bad-t{color:#f07070}"
    + ".cl h3{margin:12px 0 4px;font-size:15px}.cl ul{margin:0;padding-left:18px;color:var(--muted);line-height:1.45}.stats{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.stats div{background:#151722;border-radius:10px;padding:6px 10px;text-align:center;min-width:72px}.lb td.v small{display:block;font-size:11px;color:var(--muted);font-weight:600}.stats b{display:block;font-size:16px}.stats span{font-size:11px;color:var(--muted)}";
  document.head.appendChild(css);
  function badge(id, n) { const el = $(id) && $(id).querySelector(".nbadge"); if (!el) return; el.textContent = n > 9 ? "9+" : String(n || ""); el.classList.toggle("on", !!n); }
  function updateBar() {
    badge("nb-news", (+LS.get(NEWS_KEY) || 0) < newsTop() ? 1 : 0);
    badge("nb-fr", home ? home.freq || 0 : 0);
    badge("nb-pvp", home ? home.invites || 0 : 0);
    badge("nb-adm", adminOn ? newCount : 0);
    $("nb-adm").style.display = adminOn ? "" : "none";
    $("nb-acct").title = home ? "Logged in as " + home.me.name : "Log in (cloud saves and leaderboards)";
  }
  bar.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "nb-pvp") battles();
    else if (b.id === "nb-lb") boards();
    else if (b.id === "nb-news") news();
    else if (b.id === "nb-sug") suggest();
    else if (b.id === "nb-fr") friends();
    else if (b.id === "nb-acct") account();
    else if (b.id === "nb-adm") admin();
    b.blur();
  });

  /* ---------- logging in: the same account as Keep the Call Alive, BACopoly and BACLife ---------- */
  async function loadHome() {
    if (!Net.token()) { home = null; updateBar(); return null; }
    const r = await Net.api("/mon/home?v=" + newsTop());
    if (!r.ok) { if (r.status === 401) home = null; updateBar(); return null; }
    home = r.j; adminOn = !!home.admin; updateBar(); if (adminOn) pending(); everIn(home.ever);
    if (home.linkInv && !linkToldAt) { linkToldAt = Date.now(); toast("📩 You have a Soul Link invite! Start it from NEW GAME → SOUL LINK on the title screen.", 6000); }
    if (M.nuzSoulPoll) M.nuzSoulPoll();
    return home;
  }
  let linkToldAt = 0;
  M.linkInvites = () => (home && home.linkInv) || 0;
  // the all-time BACedex on your account (every save file, on any device, even deleted ones) joins the one on this device
  function everIn(e) { if (e && M.everAdd) M.everAdd({ seen: e.s, caught: e.c, gold: e.g }); }
  async function account() {
    if (!Net.token()) return loginBox();
    modal('<h2>☁️ Account</h2><p><span class="spin"></span></p>', { kind: "acct" });
    if (!home) await loadHome();
    if (!modalOpen("acct")) return;
    if (!home) { modal('<h2>☁️ Account</h2><p>Couldn’t reach the BAC server right now. Your game is still saved on this device.</p><div class="row end"><button data-x="1">OK</button></div>', { kind: "acct" }); return; }
    const s = home.stats, st = (n, v) => `<div><b>${v}</b><span>${n}</span></div>`;
    modal(`<h2>☁️ ${esc(home.me.name)}</h2><p class="small" style="margin-top:0">Logged in. Your game is saved to the cloud as you play, so you can pick it up on any device.</p>
      <div class="stats">${st("BACedex", s.dex + "/" + s.total)}${st("best completion", (s.pct || 0) + "%")}${st("badges", s.badges)}${st("first Champion", s.champ ? M.playTime(s.champ) : "–")}${st("best Ranked streak", s.ranked)}${st("Golden", s.golden)}</div>
      <div class="stats">${st("battle wins", home.pvp.wins)}${st("battle losses", home.pvp.losses)}${st("battle rating", home.pvp.rating)}</div>
      <p class="small muted">Save files in the cloud: ${(home.slots || []).length ? home.slots.map(x => "FILE " + x.slot + " (" + esc(x.tname || "?") + ", " + M.playTime(x.ms) + ")").join(", ") : "none yet"}.${cloudUp[M.slot] && M.G ? " FILE " + M.slot + " was last saved to the cloud " + new Date(cloudUp[M.slot]).toLocaleString() + "." : ""}${blocked ? ' <span class="bad-t">Cloud saving is paused: you have two different saves.</span>' : ""}</p>
      <div class="row end"><button data-nc="logout">Log out (every BAC game)</button>${M.G ? '<button class="pri" data-nc="upnow">Save to the cloud now</button>' : ""}<button data-x="1">Close</button></div>`, { kind: "acct" });
  }
  async function loginBox() {
    modal('<h2>☁️ Log in</h2><p><span class="spin"></span></p>', { kind: "login" });
    if (!providers) providers = await Net.providers();
    if (!modalOpen("login")) return;
    modal(`<h2>☁️ Log in</h2><p style="margin-top:0">One BAC account works in every BAC game. Log in to keep your BACemon save in the cloud, get on the leaderboards and send suggestions.</p>
      <div class="row">${providers.discord ? '<button class="pri" data-nl="discord">Log in with Discord</button>' : ""}${providers.google ? '<button data-nl="google">Log in with Google</button>' : ""}</div>
      <p class="small muted" style="margin:14px 0 6px">Or with a username and password (for school networks that block the others):</p>
      <span class="seg"><button data-pw="login" class="${pwMode === "login" ? "on" : ""}">Log in</button><button data-pw="register" class="${pwMode === "register" ? "on" : ""}">New account</button></span>
      <input id="pwu" placeholder="Username" autocomplete="username" style="margin-top:8px"><input id="pwp" type="password" placeholder="Password" autocomplete="${pwMode === "login" ? "current-password" : "new-password"}" style="margin-top:6px">
      <div class="row end" style="margin-top:8px"><span class="small" id="pwmsg" style="flex:1"></span><button data-x="1">Cancel</button><button class="pri" data-nc="pwgo">${pwMode === "login" ? "Log in" : "Make account"}</button></div>`, { kind: "login" });
  }

  /* ---------- cloud saves: each save file goes up as you play; when the game starts, the copy with more play time wins ---------- */
  M.cloudReady = (async () => {
    const n = Net.note();
    if (n === "ok") toast("✔ Logged in."); else if (n) toast(esc(n), 4000);
    if (LS.get(NEWS_KEY) === null && !anySave()) LS.set(NEWS_KEY, String(newsTop()));   // brand-new players have nothing to catch up on
    updateBar();
    if (!Net.token()) return;
    const h = await loadHome(); if (!h) return;
    const tb = tombs(), got = [];
    for (const c of h.slots || []) {
      if (tb[c.slot] && tb[c.slot] === c.created) { await Net.api("/mon/delete", { slot: c.slot, created: c.created }); continue; }   // deleted on this device while logged out
      cloudUp[c.slot] = c.updated;
      let local = null; try { local = JSON.parse(LS.get(M.slotKey(c.slot)) || "null"); } catch (e) {}
      if (M.G || (local && (c.ms || 0) <= (local.ms || 0) + 5000)) continue;
      const r = await Net.api("/mon/slot?n=" + c.slot);
      if (r.ok && r.j.save) { LS.set(M.slotKey(c.slot), r.j.save.data); cloudUp[c.slot] = r.j.save.updated; got.push(c.slot); }
    }
    setTombs({});
    if (got.length) toast("☁️ Loaded " + (got.length === 1 ? "FILE " + got[0] : got.length + " save files") + " from the cloud (further along than this device’s).", 4500);
  })();
  M.onDeleteSlot = async (n, created) => {
    delete cloudUp[n];
    const keep = () => { if (created) { const t = tombs(); t[n] = created; setTombs(t); } };
    if (!Net.token()) { keep(); return; }
    const r = await Net.api("/mon/delete", { slot: n, created });
    if (!r.ok) keep();
    loadHome();
  };
  M.cloudSave = function (quiet) {
    if (!Net.token() || !M.G || M.noSave || (blocked && quiet)) return;
    const now = Date.now();
    if (quiet && now - lastUp < 60000) { if (!upTimer) upTimer = setTimeout(() => { upTimer = null; M.cloudSave(true); }, 60000 - (now - lastUp)); return; }
    upload(!quiet, false);
  };
  async function upload(manual, force) {
    if (uploading || !M.G || M.noSave) return null; uploading = true; lastUp = Date.now();
    const slot = M.slot, r = await Net.api("/mon/save", { slot, data: JSON.stringify(M.G), v: newsTop(), base: cloudUp[slot], force: !!force, ever: M.everList ? M.everList() : null });
    uploading = false;
    if (r.ok) {
      if (r.j.later) { if (!upTimer) upTimer = setTimeout(() => { upTimer = null; upload(manual, force); }, 16000); return r; }
      cloudUp[slot] = r.j.updated; blocked = false; if (home) home.stats = r.j.stats; everIn(r.j.ever);
      if (window.BACStamps) BACStamps.check();   // a save can earn stamps (📮 Stamp Book)
      if (manual) toast("☁️ Saved to the cloud too.");
      return r;
    }
    if (r.status === 409) { blocked = true; conflict(r.j); return r; }
    if (manual) toast("☁️ Couldn’t reach the cloud. Your game is still saved on this device.", 3500);
    return r;
  }
  function conflict(j) {
    if (modalOpen()) return;
    const c = j.cloud || {};
    modal(`<h2>☁️ Two different saves</h2><p>${j.other ? "The cloud copy of FILE " + M.slot + " is a different game" : "The cloud copy of FILE " + M.slot + " is further along (maybe from another device)"}. It has <b>${M.playTime(c.ms)}</b> played. This device has <b>${M.playTime(M.G ? M.G.ms : 0)}</b>.</p>
      <p class="small muted">Which one do you want to keep? The other one will be replaced.</p>
      <div class="row end"><button data-nc="usecloud">Use the cloud save</button><button class="pri" data-nc="keephere">Keep this device’s save</button></div>`, { kind: "conflict", lock: true });
  }
  async function useCloud() {
    const r = await Net.api("/mon/slot?n=" + M.slot);
    if (!r.ok || !r.j.save) { toast("Couldn’t load the cloud save. Try again in a minute.", 3500); return; }
    M.noSave = true; LS.set(M.slotKey(), r.j.save.data); location.reload();
  }

  /* ---------- 🏆 leaderboards ---------- */
  const KINDS = [["dex", "BACedex"], ["complete", "Completion"], ["champ", "Fastest Champion"], ["ranked", "Ranked streak"], ["golden", "Golden"], ["pvp", "Online battles"], ["nuz", "Nuzlocke"], ["nuzfast", "Fastest Nuzlocke"], ["soul", "Soul Link"], ["soulfast", "Fastest Soul Link"]];
  let lbKind = "dex";
  async function boards() {
    const tabs = KINDS.map(([k, n]) => `<button data-lb="${k}" class="${k === lbKind ? "on" : ""}">${n}</button>`).join("");
    const what = { dex: "Most BACemon caught.", complete: "The highest completion on a Trainer Card. Every row full is 100%.", champ: "The least play time to become Champion for the first time.", ranked: "The longest win streak on the PVPHQ Ranked Ladder.", golden: "The most kinds of Golden BACemon caught.", pvp: "Online battle rating (after at least 3 battles).",
      nuz: "Each player's best Nuzlocke run: the highest % on the run's Trainer Card page (everything but the BACedex, done while the run is going). Ties go to runs with the hardcore rules (level caps, no items in battle), then to fewer BACemon lost.",
      nuzfast: "The least play time to become Champion in a Nuzlocke run.",
      soul: "Each player's best Soul Link run, with who they were linked to. Ranked like the Nuzlocke board.",
      soulfast: "The least play time to become Champion in a Soul Link run." }[lbKind];
    modal(`<h2>🏆 Leaderboards</h2><div class="tabs">${tabs}</div><p class="small muted" style="margin:0 0 8px">${what}</p><div id="lbl"><span class="spin"></span></div>
      <p class="small muted">${Net.token() ? "Your best ever counts, from any save file, even one you've deleted since." : 'Log in to get on the leaderboards. <a href="#" data-nc="login" style="color:#9ec3ff">Log in</a>'}</p><div class="row end"><button data-x="1">Close</button></div>`, { kind: "lb" });
    const r = await Net.api("/mon/board?kind=" + lbKind), el = $("lbl"); if (!el || !modalOpen("lb")) return;
    if (!r.ok) { el.textContent = "Couldn’t load the leaderboard right now."; return; }
    const fmt = x => lbKind === "dex" ? x.v + "/" + r.j.total : lbKind === "complete" ? x.v + "%" : lbKind === "champ" ? M.playTime(x.v) : lbKind === "ranked" ? x.v + (x.v === 1 ? " win" : " wins") : lbKind === "pvp" ? x.v + " (" + x.wins + "–" + x.losses + ")"
      : lbKind === "nuz" ? x.v + "%<small>" + (x.won ? "won, " : x.status === "over" ? "over, " : "") + (x.hard ? "hardcore, " : "") + (x.deaths ? x.deaths + " lost" : "nobody lost") + "</small>"
      : lbKind === "nuzfast" ? M.playTime(x.v) + "<small>" + (x.hard ? "hardcore, " : "") + (x.deaths ? x.deaths + " lost by then" : "nobody lost") + "</small>"
      : lbKind === "soul" ? x.v + "%<small>with " + esc(x.partner || "?") + (x.won ? ", won" : x.status === "over" ? ", over" : "") + (x.hard ? ", hardcore" : "") + "</small>"
      : lbKind === "soulfast" ? M.playTime(x.v) + "<small>with " + esc(x.partner || "?") + (x.hard ? ", hardcore" : "") + "</small>" : String(x.v);
    const me = home && home.me.id;
    el.innerHTML = r.j.rows.length ? `<table class="lb">${r.j.rows.map((x, i) => `<tr class="${x.id === me ? "me" : ""}"><td class="n">${i + 1}</td><td><img src="${esc(x.avatar || "")}" alt="" onerror="this.style.visibility='hidden'">${esc(x.name)}</td><td class="v">${fmt(x)}</td></tr>`).join("")}</table>` : '<p class="muted">Nobody yet. Be the first!</p>';
  }

  /* ---------- 📰 What's new ---------- */
  function news() {
    const read = +LS.get(NEWS_KEY) || 0;
    modal(`<h2>📰 What’s new in BACemon</h2><div class="cl">${LOG.map(c => `<h3>${c.n > read ? '<span class="nbadge on" style="position:static;display:inline-block;margin-right:6px">NEW</span>' : ""}v${esc(c.v)} · ${esc(c.title)} <span class="small muted">${esc(c.date || "")}</span></h3><ul>${c.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`).join("")}</div><div class="row end" style="margin-top:10px"><button class="pri" data-x="1">OK</button></div>`, { kind: "news" });
    LS.set(NEWS_KEY, String(newsTop())); updateBar();
  }

  /* ---------- 👥 friends (shared/social.js) ---------- */
  function friends() { if (window.BACSocial) { BACSocial.open(); M.inputLocked = true; } else toast("Friends aren’t available right now."); }
  if (window.BACSocial) BACSocial.init({ game: "mon", playHint: "", onChange: k => { if (home) { home.freq = k; updateBar(); } } });

  /* ---------- 💡 suggestions and the replies to them ---------- */
  let kind = "idea";
  function suggest() {
    if (!Net.token()) { modal('<h2>💡 Suggest something</h2><p>Log in first, so we know who it’s from and can answer you.</p><div class="row end"><button data-x="1">Cancel</button><button class="pri" data-nc="login">Log in</button></div>', { kind: "suggest" }); return; }
    modal(`<h2>💡 Suggest something</h2><p class="small muted" style="margin-top:0">An idea, a bug, anything about BACemon. When it’s answered you’ll get a pop-up here.</p>
      <span class="seg">${[["idea", "💡 Idea"], ["bug", "🐛 Bug"], ["other", "💬 Other"]].map(([k, n]) => `<button data-sgk="${k}" class="${kind === k ? "on" : ""}">${n}</button>`).join("")}</span>
      <textarea id="sgt" maxlength="1000" rows="5" placeholder="What should BACemon have, or what went wrong?" style="margin-top:10px"></textarea>
      <div class="row" style="margin-top:8px"><span class="small muted" id="sgn">0 / 1000</span><span style="flex:1"></span><button data-x="1">Cancel</button><button class="pri" data-sg="send">Send</button></div><div class="small" id="sgm" style="margin-top:6px"></div>`, { kind: "suggest" });
  }
  async function send(b) {
    const t = ($("sgt").value || "").trim(), m = $("sgm");
    if (t.length < 5) { m.innerHTML = '<span class="bad-t">Write at least a few words.</span>'; return; }
    b.disabled = true; m.textContent = "Sending…";
    const r = await Net.api("/suggest", { text: t, kind, game: "mon" });
    b.disabled = false;
    if (!r.ok) { m.innerHTML = `<span class="bad-t">${esc(r.j.error || "That didn’t send. Try again in a minute.")}</span>`; return; }
    modal(`<h2>💡 Thank you!</h2><p>${r.j.dup ? "Someone already suggested exactly that today, so it’s on the list." : "Got it. You’ll get a pop-up here in BACemon when it’s answered."}</p><div class="row end"><button class="pri" data-x="1">OK</button></div>`);
  }
  // the replies: shown once, only when you're standing around (never in a battle or in the middle of a scene)
  const ICON = { fixed: "🔧", added: "🎉", thanks: "👀", declined: "💬", custom: "💬" };
  let queue = [], showing = null, checking = false;
  async function check() {
    if (checking || !Net.token()) return; checking = true;
    const r = await Net.api("/notices?v=0&game=mon");
    if (r.ok) (r.j.notices || []).forEach(n => { if (!queue.some(q => q.id === n.id) && !(showing && showing.id === n.id)) queue.push(n); });
    checking = false; next();
  }
  const calm = () => !M.G || (M.scene === M.overworld && !M.busy && !M.layers.length);
  function next() {
    if (showing || !queue.length || modalOpen() || !calm() || (window.BACSocial && BACSocial.isOpen())) return;
    const n = showing = queue.shift();
    modal(`<div style="text-align:center"><div style="font-size:42px">${ICON[n.kind] || "💬"}</div><h2>${n.kind === "fixed" ? "Your report was fixed!" : n.kind === "added" ? "Your idea was added!" : n.kind === "thanks" ? "We saw your suggestion" : n.kind === "declined" ? "About your suggestion" : "A reply to your suggestion"}</h2>
      ${n.quote ? `<blockquote class="ntcq">“${esc(n.quote)}”</blockquote>` : ""}<p>${esc(n.msg)}</p><div class="small muted">${n.sug ? "Suggestion #" + n.sug : ""}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="pri" data-sg="seen">OK</button></div></div>`, { kind: "notice", lock: true });
  }
  function seen() { const n = showing; showing = null; closeModal(); if (n) Net.api("/notices/seen", { ids: [n.id] }); setTimeout(next, 400); }
  setTimeout(check, 4000); setInterval(next, 2500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });

  /* ---------- 🛠 admin: 👥 Players, then every suggestion from every BAC game, with the reply buttons ---------- */
  let showHidden = false;
  async function pending() { if (!adminOn) return 0; const r = await Net.api("/admin/suggestions"); newCount = r.ok ? r.j.suggestions.filter(x => !x.sent.length).length : newCount; updateBar(); return newCount; }
  const GAME = { poly: "🎲 BACopoly", life: "🧬 BACLife", mon: "🐾 BACemon", ktca: "📞 Keep the Call Alive", bb: "BetterBAC" };
  const verOf = n => { const e = LOG.find(c => c.n === n); return e ? "v" + e.v : n ? "?" + n : "version unknown"; };
  const when = t => { if (!t) return "never"; const s = Math.max(0, (Date.now() - t) / 1000); return s < 90 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 172800 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago"; };
  async function admin() {
    if (!adminOn) return;
    modal(`<h2>🛠 Admin</h2><div class="row" style="justify-content:center;margin:2px 0 8px"><button data-ad="players">👥 Players</button><button data-ad="news">📰 BAC News</button></div>
      <p class="small muted" style="margin:0 0 6px">Every suggestion from every BAC game. Tap a button to send that player a pop-up the next time they open that game (it quotes their suggestion). ✔ = already sent. <b>Hide</b> just removes it from this list.</p>
      <label class="small"><input type="checkbox" data-ad="hidden" ${showHidden ? "checked" : ""} style="width:auto"> Show hidden</label><div id="adl" style="margin-top:8px"><span class="spin"></span></div>`, { wide: true, kind: "admin" });
    const r = await Net.api("/admin/suggestions" + (showHidden ? "?hidden=1" : ""));
    const el = $("adl"); if (!el) return;
    if (!r.ok) { el.textContent = "Couldn’t load: " + (r.j.error || "error"); return; }
    el.innerHTML = r.j.suggestions.map(s => `<div class="adr" data-s="${s.id}"><div class="small">${s.sent.length ? "" : '<span class="nbadge on" style="position:static;display:inline-block">NEW</span> '}<b>#${s.id}</b> · ${GAME[s.game] || GAME.ktca} · ${esc(s.name || "?")} · ${esc(s.kind || "")} · ${new Date(s.created).toLocaleDateString()}</div>
      <div style="margin:4px 0;white-space:pre-wrap">${esc(s.text)}</div><div class="row">${["fixed", "added", "thanks", "declined"].map(k => `<button class="sm" data-adk="${k}">${s.sent.includes(k) ? "✔ " : ""}${{ fixed: "Fixed", added: "Added", thanks: "Seen", declined: "Decline" }[k]}</button>`).join("")}<button class="sm" data-adk="custom">${s.sent.includes("custom") ? "✔ " : ""}Reply…</button><button class="sm" data-adk="hide">${s.hidden ? "Unhide" : "Hide"}</button></div></div>`).join("") || '<p class="muted">No suggestions.</p>';
  }
  async function players() {
    modal(`<h2>👥 Players</h2><p class="small muted" style="margin-top:0">Who opened BACemon while logged in, newest first, with the version they had and how far along they are. (Players without an account don’t show up.)</p><div id="adp"><span class="spin"></span></div><div class="row end" style="margin-top:10px"><button data-ad="back">← Suggestions</button></div>`, { wide: true, kind: "admin" });
    const r = await Net.api("/admin/players?game=mon"), el = $("adp"); if (!el) return;
    if (!r.ok) { el.textContent = "Couldn’t load: " + (r.j.error || "error"); return; }
    el.innerHTML = `<p class="small"><b>${r.j.total}</b> players · ${r.j.players.filter(p => p.last && Date.now() - p.last < 864e5).length} in the last 24 hours</p>` + r.j.players.map(p => `<div class="li"><div class="grow"><b>${esc(p.name || "?")}</b>${p.discord ? ` <span class="small muted">(@${esc(p.discord)})</span>` : ""}${p.banned ? " 🚫" : ""}<small>opened ${when(p.last)} · ${verOf(p.cv)}${p.cv && p.cv < newsTop() ? " (old)" : ""}</small></div><div class="small" style="text-align:right">${p.dex} caught · ${p.badges} badges${p.champ ? " · 🏆" : ""}<br><span class="muted">${M.playTime(p.play)} played</span></div></div>`).join("");
  }

  /* ---------- ⚔️ online battles: a lobby here, the battle itself on the game screen (battlescene.js S.pvp) ---------- */
  let lobbyTimer = 0, watchTimer = 0, starting = 0, lobby = null, pickFriend = false;
  const pvpNet = id => ({
    id,
    async get(rev) { const r = await Net.api("/mon/pvp/get?id=" + id + (rev ? "&rev=" + rev : "")); return r.ok ? r.j : { error: r.j.error || "Can’t reach the server.", code: r.status }; },
    async act(rev, a) { const r = await Net.api("/mon/pvp/act", { id, rev, a }); return r.ok ? r.j : { error: r.j.error || "Can’t reach the server.", code: r.status, view: r.j.view }; },
  });
  function startBattle(id) {
    if (starting === id) return; starting = id;
    clearInterval(lobbyTimer); if (modalOpen("pvp")) closeModal();
    toast("⚔️ The battle is starting!");
    M.queue(async () => { try { if (M.S.pvp) await M.S.pvp(pvpNet(id)); } finally { starting = 0; loadHome(); } });
  }
  // your cloud save is where your team comes from, so it goes up first
  async function teamReady() {
    if (!M.G) return false;
    if (!M.G.party.some(m => m.moves && m.moves.length)) { toast("You need at least one BACemon in your party.", 3000); return false; }
    M.save(true);
    const r = await upload(false, false);
    if (r && r.ok) return true;
    if (r && r.status === 409) return false;
    toast("Couldn’t reach the server. Try again in a minute.", 3500); return false;
  }
  async function battles() {
    if (!Net.token()) { modal('<h2>⚔️ Online battles</h2><p>Log in to battle other BAC trainers online with your team.</p><div class="row end"><button data-x="1">Cancel</button><button class="pri" data-nc="login">Log in</button></div>', { kind: "pvp0" }); return; }
    if (!M.G) { modal('<h2>⚔️ Online battles</h2><p>Start or continue a game first. Your party is your team.</p><div class="row end"><button class="pri" data-x="1">OK</button></div>', { kind: "pvp0" }); return; }
    pickFriend = false;
    modal('<h2>⚔️ Online battles</h2><p><span class="spin"></span></p>', { kind: "pvp", wide: true });
    await drawLobby();
    clearInterval(lobbyTimer); lobbyTimer = setInterval(() => { if (!modalOpen("pvp")) { clearInterval(lobbyTimer); return; } drawLobby(true); }, 3000);
  }
  async function drawLobby(quiet) {
    const r = await Net.api("/mon/pvp/list"); if (!modalOpen("pvp")) return;
    if (!r.ok) { if (!quiet) $("mbox").innerHTML = XBTN + '<h2>⚔️ Online battles</h2><p>Couldn’t reach the server right now.</p><div class="row end"><button data-x="1">Close</button></div>'; return; }
    lobby = r.j;
    const live = lobby.mine.find(b => b.status === "live" && b.made);
    if (live && quiet) { startBattle(live.id); return; }   // someone joined the battle you opened
    if (pickFriend) return;   // the friends list is showing: leave it alone
    const p = lobby.pvp, st = (n, v) => `<div><b>${v}</b><span>${n}</span></div>`;
    const lives = lobby.mine.filter(b => b.status === "live"), waiting = lobby.mine.filter(b => b.status !== "live" && b.made), invites = lobby.mine.filter(b => b.status === "invite" && !b.made);
    $("mbox").innerHTML = XBTN + `<h2>⚔️ Online battles</h2>
      <p class="small" style="margin-top:0">Battle other BAC trainers with your party. Every BACemon above level 50 battles at level 50, so it’s fair. Nothing is lost: no EXP, no items, and your team is fine afterwards.</p>
      <div class="stats">${st("wins", p.wins)}${st("losses", p.losses)}${st("draws", p.draws)}${st("rating", p.rating)}</div>
      <div class="row"><button class="pri" data-pv="open">📣 Open a battle</button><button data-pv="friends">✉️ Challenge a friend</button></div>
      ${lives.length ? `<h3 style="margin:14px 0 4px">Battles going on</h3>${lives.map(b => `<div class="li"><div class="grow"><b>vs ${esc(b.vs || "?")}</b></div><button class="sm pri" data-pv="go" data-id="${b.id}">▶ Back to the battle</button></div>`).join("")}` : ""}
      ${invites.length ? `<h3 style="margin:14px 0 4px">Challenges for you</h3>${invites.map(b => `<div class="li"><div class="grow"><b>${esc(b.vs)}</b><small>wants to battle you</small></div><button class="sm pri" data-pv="join" data-id="${b.id}">Accept</button><button class="sm" data-pv="cancel" data-id="${b.id}">No thanks</button></div>`).join("")}` : ""}
      ${waiting.length ? `<h3 style="margin:14px 0 4px">Waiting for an opponent</h3>${waiting.map(b => `<div class="li"><div class="grow"><b>${b.status === "invite" ? "Challenge to " + esc(b.vs || "a friend") : "Open battle"}</b><small><span class="spin" style="width:10px;height:10px;border-width:2px"></span> waiting… it starts by itself when someone joins</small></div><button class="sm" data-pv="cancel" data-id="${b.id}">Cancel</button></div>`).join("")}` : ""}
      <h3 style="margin:14px 0 4px">Open battles</h3>${lobby.open.length ? lobby.open.map(b => `<div class="li"><img src="${esc(b.avatar || "")}" alt="" style="width:26px;height:26px;border-radius:50%;object-fit:cover;background:#333" onerror="this.style.visibility='hidden'"><div class="grow"><b>${esc(b.name)}</b><small>rating ${b.rating}</small></div><button class="sm pri" data-pv="join" data-id="${b.id}">Battle!</button></div>`).join("") : '<p class="small muted">Nobody has an open battle right now. Open one and wait here, or challenge a friend.</p>'}
      <p class="small muted" style="margin-top:12px">Your team is the party in FILE ${M.slot}, as it was last saved to the cloud. You get 90 seconds to pick each move.</p>
      <div class="row end"><button data-x="1">Close</button></div>`;
  }
  async function friendPicker() {
    pickFriend = true;
    $("mbox").innerHTML = XBTN + '<h2>✉️ Challenge a friend</h2><p><span class="spin"></span></p>';
    const r = await Net.api("/friends/state"); if (!modalOpen("pvp")) return;
    const fr = r.ok ? r.j.friends || [] : [];
    $("mbox").innerHTML = XBTN + `<h2>✉️ Challenge a friend</h2>${fr.length ? fr.map(f => `<div class="li"><img src="${esc(f.avatar || "")}" alt="" style="width:26px;height:26px;border-radius:50%;object-fit:cover;background:#333" onerror="this.style.visibility='hidden'"><div class="grow"><b>${esc(f.name)}</b></div><button class="sm pri" data-pv="invite" data-id="${esc(f.id)}">Challenge</button></div>`).join("") : '<p class="muted">You don’t have any friends on your BAC account yet. Add some with 👥 Friends.</p>'}
      <div class="row end" style="margin-top:10px"><button data-pv="back">← Back</button></div>`;
  }
  async function pvpClick(b) {
    const k = b.dataset.pv, id = b.dataset.id;
    if (k === "friends") return friendPicker();
    if (k === "back") { pickFriend = false; return drawLobby(); }
    if (k === "go") return startBattle(+id);
    if (k === "cancel") { b.disabled = true; await Net.api("/mon/pvp/cancel", { id: +id }); return drawLobby(); }
    b.disabled = true; const was = b.textContent; b.textContent = "…";
    if (!(await teamReady())) { b.disabled = false; b.textContent = was; return; }
    if (k === "open" || k === "invite") {
      const r = await Net.api("/mon/pvp/new", { slot: M.slot, friend: k === "invite" ? id : undefined });
      if (!r.ok) { toast(esc(r.j.error || "That didn’t work."), 3500); b.disabled = false; b.textContent = was; return; }
      pickFriend = false; toast(k === "invite" ? "✉️ Challenge sent! It starts when they accept." : "📣 Battle opened! Waiting for someone to join…", 3500); watch(); return drawLobby();
    }
    if (k === "join") {
      const r = await Net.api("/mon/pvp/join", { id: +id, slot: M.slot });
      if (!r.ok) { toast(esc(r.j.error || "That didn’t work."), 3500); return drawLobby(); }
      startBattle(+id);
    }
  }
  // while you have a battle waiting, keep an eye on it even with the window closed
  function watch() {
    clearInterval(watchTimer);
    watchTimer = setInterval(async () => {
      if (!Net.token() || modalOpen("pvp") || starting) return;
      const r = await Net.api("/mon/pvp/list"); if (!r.ok) return;
      const live = r.j.mine.find(b => b.status === "live" && b.made), waiting = r.j.mine.some(b => b.status !== "live" && b.made);
      if (live && M.G) startBattle(live.id);
      else if (!waiting) clearInterval(watchTimer);
    }, 8000);
  }
  M.onlineBattles = battles;
  setInterval(() => { if (Net.token() && !document.hidden && !starting) loadHome(); }, 60000);   // new challenges and friend requests show on the buttons

  /* ---------- every click in the windows ---------- */
  document.addEventListener("click", async e => {
    const t = e.target;
    if (t.closest("[data-x]")) { closeModal(); return; }
    const lb = t.closest("[data-lb]"); if (lb) { lbKind = lb.dataset.lb; boards(); return; }
    const pv = t.closest("[data-pv]"); if (pv) { pvpClick(pv); return; }
    const nl = t.closest("[data-nl]"); if (nl) { if (M.G) M.save(true); Net.login(nl.dataset.nl); return; }
    const pw = t.closest("[data-pw]"); if (pw) { pwMode = pw.dataset.pw; loginBox(); return; }
    const k = t.closest("[data-sgk]"); if (k) { kind = k.dataset.sgk; document.querySelectorAll("[data-sgk]").forEach(b => b.classList.toggle("on", b === k)); return; }
    const g = t.closest("[data-sg]"); if (g) { if (g.dataset.sg === "send") send(g); if (g.dataset.sg === "seen") seen(); return; }
    const nc = t.closest("[data-nc]");
    if (nc) {
      e.preventDefault();
      const a = nc.dataset.nc;
      if (a === "login") loginBox();
      else if (a === "logout") { await Net.logout(); home = null; adminOn = false; for (const k in cloudUp) delete cloudUp[k]; blocked = false; closeModal(); updateBar(); toast("Logged out."); }
      else if (a === "upnow") { closeModal(); M.save(true); upload(true, false); }
      else if (a === "usecloud") { nc.disabled = true; useCloud(); }
      else if (a === "keephere") { closeModal(); blocked = false; upload(true, true); }
      else if (a === "pwgo") {
        const msg = $("pwmsg"); nc.disabled = true; msg.textContent = "Working…";
        const err = await Net.pwLogin(pwMode, ($("pwu").value || "").trim(), $("pwp").value || ""); nc.disabled = false;
        if (err) { msg.innerHTML = `<span class="bad-t">${esc(err)}</span>`; return; }
        closeModal(); toast("✔ Logged in."); await loadHome(); afterLogin();
      }
      return;
    }
    const ad = t.closest("[data-ad]");
    if (ad && ad.tagName === "BUTTON") { if (ad.dataset.ad === "players") players(); if (ad.dataset.ad === "back") admin(); if (ad.dataset.ad === "news" && window.BACStamps) { closeModal(); BACStamps.open("admin"); } return; }
    const ak = t.closest("[data-adk]"); if (!ak) return;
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
    if (r.ok) { ak.textContent = r.j.already ? "✔ already sent" : "✔ sent"; const nb = row.querySelector(".nbadge"); if (nb) nb.remove(); pending(); } else { ak.textContent = "⚠ " + (r.j.error || "error"); ak.disabled = false; }
  });
  document.addEventListener("input", e => { if (e.target.id === "sgt") { const n = $("sgn"); if (n) n.textContent = e.target.value.length + " / 1000"; } });
  document.addEventListener("change", e => { if (e.target.dataset && e.target.dataset.ad === "hidden") { showHidden = e.target.checked; admin(); } });
  // just logged in with a username: the cloud save might be further along than this one
  function afterLogin() {
    check();
    const c = home && M.G && (home.slots || []).find(x => x.slot === M.slot);
    if (c) cloudUp[M.slot] = c.updated;
    if (c && (c.ms || 0) > (M.G.ms || 0) + 5000) { blocked = true; conflict({ cloud: { ms: c.ms }, other: c.created && M.G.created && c.created !== M.G.created }); }
    else if (M.G) upload(false, false);
  }

  /* ---------- ONLINE on the in-game menu ---------- */
  M.onlineMenu = async function () {
    const items = ["BATTLE", "LEADERBOARDS", "STAMPS", "WHAT'S NEW", "SUGGEST", "FRIENDS", Net.token() ? "ACCOUNT" : "LOG IN", "CANCEL"];
    const c = await M.menu(items, { x: 120, y: 4, w: 116 });
    if (c === 0) battles(); else if (c === 1) boards(); else if (c === 2) { if (window.BACStamps) BACStamps.open("mon"); else return; } else if (c === 3) news(); else if (c === 4) suggest(); else if (c === 5) friends(); else if (c === 6) account(); else return;
    // the game waits here until the window is closed
    await new Promise(res => { const iv = setInterval(() => { if (!modalOpen() && !(window.BACSocial && BACSocial.isOpen()) && !(window.BACStamps && BACStamps.isOpen())) { clearInterval(iv); M.inputLocked = false; res(); } }, 200); });
  };
  M.netToast = toast;
  M.net = { submitRanked: () => { if (M.G) { M.save(true); upload(false, false); } } };

  /* ---------- "A new version is out" (like the other BAC games). The Home Screen app has no reload button, so every minute this reads
     the newest number in mon/changelog.js; if it's higher than the one this page started with, a banner offers to update.
     It saves first, and waits until you're just walking around (not in a battle, a menu or a conversation). ---------- */
  let stale = 0, lastCheck = 0;
  async function versionCheck() {
    if (stale || document.hidden || Date.now() - lastCheck < 30000) return; lastCheck = Date.now();
    try {
      const r = await fetch("mon/changelog.js?_=" + Date.now(), { cache: "no-store" }); if (!r.ok) return;
      const m = (await r.text()).match(/MON_CHANGELOG\s*=\s*\[\s*\{\s*n\s*:\s*(\d+)/);
      if (m && +m[1] > newsTop()) showStale();
    } catch (e) {}
  }
  function showStale() {
    stale = Date.now();
    const b = document.createElement("button"); b.className = "newver"; b.textContent = "✨ A new version of BACemon is out. Tap to update.";
    b.onclick = async () => {
      if (M.G && (M.busy || (M.layers && M.layers.length))) { toast("Finish what you’re doing first (a battle, a menu or a chat), then tap to update."); return; }
      b.textContent = "Updating…"; b.disabled = true;
      if (M.G) M.save(true);
      // re-download every file past the browser cache first, then reload (a plain reload can keep the old scripts)
      const urls = [location.pathname, ...[...document.querySelectorAll("script[src], link[rel=stylesheet][href]")].map(e => e.getAttribute("src") || e.getAttribute("href"))].filter(u => u && !/^([a-z]+:)?\/\//i.test(u));
      try { await Promise.race([Promise.all(urls.map(u => fetch(u, { cache: "reload" }).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
      location.reload();
    };
    document.body.appendChild(b);
  }
  setTimeout(versionCheck, 15000); setInterval(versionCheck, 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(versionCheck, 1500); });

  /* ---------- the phone's Back button (shared/app.js): it closes the window on top, and in the game it works like B ---------- */
  if (window.BACApp) {
    BACApp.layer({ el: () => document.querySelector("#modal.on"), close(el) { const x = el.querySelector("[data-x]"); if (x) x.click(); else el.click(); } });   // a choice you have to make stays open
    BACApp.layer({ el: () => (M.G && M.layers && M.layers.length ? $("screen") : null), z: 1,   // a menu, a battle, someone talking
      close() { M.touch("b", true); setTimeout(() => { M.touch("b", false); BACApp.sync(); }, 90); } });
    // (a menu opening or closing on the game screen changes nothing on the page itself, so tell it)
    const push = M.push, fin = M.finish;
    M.push = function () { const p = push.apply(this, arguments); BACApp.sync(); return p; };
    M.finish = function () { const r = fin.apply(this, arguments); BACApp.sync(); return r; };
  }
})();
