/* ==========================================================================
   shared/social.js  |  BAC FRIENDS, PROFILES, RIVALRIES AND ⚖️ COMPARE, for every BAC page
   One BAC account and one friends list in every game. This file draws its own window (classes .sx-*, styles in shared/social.css),
   so any page can use it: the hub (👥 next to your account), BACopoly (👥 Friends, tapping a player), BACLife (👥 Friends, the leaderboards)
   and Keep the Call Alive (⚖️ Compare on a profile).
     BACSocial.open()          the friends window: your friends and rivals, requests, and ➕ Add (search everyone)
     BACSocial.profile(id)     a player's page: their stamps (with how rare each is), every game's stats, your record against them, ⚖️ Compare
     BACSocial.compare(id)     you and them side by side, row by row
   Uses the login token every BAC page shares (localStorage "bac-token"). Keep the Call Alive's own friends window is call/js/friends.js
   (it has the gifts, challenges and friend games); this one is the lighter version for everywhere else.
   ========================================================================== */
const BACSocial = (() => {
  const API = "https://bac-api.stumberrr.workers.dev";
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } } };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SUF = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
  const nf = n => { n = +n || 0; if (n < 1e3) return String(Math.floor(n)); let i = 0; while (n >= 1e3 && i < SUF.length - 1) { n /= 1e3; i++; } return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + SUF[i]; };
  const money = n => ((+n || 0) < 0 ? "−" : "") + "₵" + Math.abs(Math.round(+n || 0)).toLocaleString("en-US");
  const dur = s => { s = Math.floor(+s || 0); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? d + "d " + h + "h" : h ? h + "h " + m + "m" : m + "m"; };
  const hours = s => ((+s || 0) / 3600).toFixed(1) + " h";
  const ago = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 3600 ? Math.max(1, Math.round(s / 60)) + " min ago" : s < 172800 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago"; };
  const ord = n => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
  async function api(path, body) {
    const t = LS.get("bac-token"), headers = {}; if (t) headers.Authorization = "Bearer " + t; if (body !== undefined) headers["Content-Type"] = "application/json";
    try {
      const r = await fetch(API + path, { method: body !== undefined ? "POST" : "GET", headers, body: body !== undefined ? JSON.stringify(body) : undefined });
      let j = {}; try { j = await r.json(); } catch (e) {}
      return { ok: r.ok, status: r.status, j };
    } catch (e) { return { ok: false, status: 0, j: { error: "Can’t reach the server right now." } }; }
  }

  /* ---------- the window ---------- */
  let opts = { game: "hub", onChange: null, playHint: "" }, root = null, stack = [], fr = null, tab = "friends", search = { q: "", rows: null, more: false, next: 0 }, rivals = null, msg = "", arm = "";
  function build() {
    if (root) return;
    root = document.createElement("div"); root.className = "sx"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true");
    root.innerHTML = '<div class="sx-box"><button class="sx-x" aria-label="Close">✕</button><div class="sx-body"></div></div>';
    document.body.appendChild(root);
    root.addEventListener("click", e => { onClick(e); e.stopPropagation(); });   // the page underneath never sees clicks in this window
    root.addEventListener("input", e => { if (e.target.id === "sx-q") { search.q = e.target.value; clearTimeout(search.t); search.t = setTimeout(doSearch, 300); } });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && root.classList.contains("on")) close(); });
  }
  const body = () => root.querySelector(".sx-body");
  function show(html) { build(); body().innerHTML = html; root.classList.add("on"); }
  function close() { if (root) root.classList.remove("on"); stack = []; arm = ""; msg = ""; }
  const isOpen = () => !!root && root.classList.contains("on");
  const avatar = (p, big) => `<span class="sx-av${big ? " big" : ""}">${p && p.avatar ? `<img src="${esc(p.avatar)}" alt="" onerror="this.remove()">` : ""}<i>${esc(((p && p.name) || "?")[0])}</i></span>`;
  const back = () => (stack.length > 1 ? '<button class="sx-back" data-sx="back">← Back</button>' : "");
  const loggedOut = () => `<h2>👥 Friends</h2><p class="sx-muted">Log in to add friends. One BAC account (and one friends list) works in every BAC game: log in from <a href="call.html">Keep the Call Alive</a>, <a href="bacopoly.html">BACopoly</a> or <a href="life.html">BACLife</a>.</p>`;

  /* ---------- 👥 the friends window ---------- */
  async function open(which) {
    stack = [{ v: "list" }]; tab = which || tab || "friends"; msg = ""; arm = "";
    if (!LS.get("bac-token")) { show(loggedOut()); return; }
    show('<h2>👥 Friends</h2><p class="sx-muted"><span class="sx-spin"></span> Loading…</p>');
    await loadFriends(); drawList();
  }
  async function loadFriends() {
    const [a, b] = await Promise.all([api("/friends/state"), opts.game === "ktca" ? Promise.resolve(null) : api("/people/rivals")]);
    fr = a.ok ? a.j : null; rivals = b && b.ok ? b.j.rivals : rivals;
    if (fr && opts.onChange) opts.onChange(fr.incoming.length);
    if (a.status === 401) fr = "out";
  }
  function row(p, btns, sub) { return `<div class="sx-row" data-sx="prof" data-id="${esc(p.id)}">${avatar(p)}<div class="sx-grow"><b>${esc(p.name)}</b><small>${sub || (p.d ? "@" + esc(p.d) : "")}</small></div>${btns || ""}</div>`; }
  function drawList() {
    if (!isOpen() || stack[stack.length - 1].v !== "list") return;
    if (fr === "out") { show(loggedOut()); return; }
    if (!fr) { show('<h2>👥 Friends</h2><p class="sx-muted">Can’t load your friends right now. Try again in a minute.</p><button data-sx="reload">Try again</button>'); return; }
    const inc = fr.incoming.length, T = [["friends", "Friends (" + fr.friends.length + ")"], ["req", "Requests" + (inc ? ` <i class="sx-badge">${inc}</i>` : "")], ["add", "➕ Add"]];
    let h = `<h2>👥 Friends</h2><p class="sx-muted sx-sm">One friends list for every BAC game.${opts.playHint ? " " + opts.playHint : ""}</p><nav class="sx-tabs">${T.map(([k, n]) => `<button data-sx="tab" data-v="${k}" class="${tab === k ? "on" : ""}">${n}</button>`).join("")}</nav>`;
    if (msg) h += `<p class="sx-msg">${esc(msg)}</p>`;
    if (tab === "friends") {
      if (rivals && rivals.length) h += `<div class="sx-h">⚔️ Your BACopoly rivals</div>${rivals.slice(0, 5).map(r => row(r, `<span class="sx-rec ${r.me > r.them ? "up" : r.me < r.them ? "down" : ""}">${r.me}–${r.them}</span>`, `${r.games} ranked game${r.games === 1 ? "" : "s"} together · who finished ahead`)).join("")}`;
      h += `<div class="sx-h">Friends</div>` + (fr.friends.length ? fr.friends.map(p => row(p, "", (p.seen && Date.now() - p.seen < 6 * 60e3 ? '<span class="sx-on"></span> playing Keep the Call Alive · ' : "") + (p.d ? "@" + esc(p.d) : ""))).join("") : `<p class="sx-muted">No friends yet. Tap <b>➕ Add</b> to find people.</p>`);
    } else if (tab === "req") {
      h += `<div class="sx-h">Asking to be your friend</div>` + (inc ? fr.incoming.map(p => row(p, `<button class="sx-ok" data-sx="acc" data-id="${esc(p.id)}">✔ Accept</button><button data-sx="dec" data-id="${esc(p.id)}">✕</button>`)).join("") : '<p class="sx-muted">Nobody right now.</p>');
      h += `<div class="sx-h">You asked</div>` + (fr.outgoing.length ? fr.outgoing.map(p => row(p, `<button data-sx="dec" data-id="${esc(p.id)}">Cancel</button>`)).join("") : '<p class="sx-muted">No requests waiting.</p>');
    } else {
      h += `<input id="sx-q" class="sx-in" placeholder="Search by name or Discord" value="${esc(search.q)}" autocomplete="off"><div id="sx-res">${resHTML()}</div>`;
    }
    show(h);
    if (tab === "add") { const q = document.getElementById("sx-q"); if (q && document.activeElement !== q && !("ontouchstart" in window)) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } if (search.rows === null) doSearch(); }
  }
  const relBtn = p => p.rel === "friend" ? '<span class="sx-muted sx-sm">✓ Friends</span>' : p.rel === "sent" ? '<span class="sx-muted sx-sm">Sent</span>' : p.rel === "incoming" ? `<button class="sx-ok" data-sx="acc" data-id="${esc(p.id)}">✔ Accept</button>` : `<button class="sx-pri" data-sx="add" data-id="${esc(p.id)}">➕ Add</button>`;
  function resHTML() {
    if (search.rows === null) return '<p class="sx-muted"><span class="sx-spin"></span></p>';
    if (!search.rows.length) return `<p class="sx-muted">${search.q.trim().length >= 2 ? "Nobody by that name. (Only players with a leaderboard name show up.)" : "Nobody here yet."}</p>`;
    return search.rows.map(p => row(p, relBtn(p))).join("") + (search.more ? '<button class="sx-wide" data-sx="more">More…</button>' : "");
  }
  async function doSearch(more) {
    const q = search.q.trim(), r = await api("/friends/search?q=" + encodeURIComponent(q.length >= 2 ? q : "") + (more ? "&offset=" + search.next : ""));
    if (!r.ok) { search.rows = []; msg = r.j.error || "Search didn’t work."; }
    else { search.rows = more ? (search.rows || []).concat(r.j.rows) : r.j.rows; search.more = !!r.j.more; search.next = r.j.next || 0; }
    const el = document.getElementById("sx-res"); if (el) el.innerHTML = resHTML(); else drawList();
  }

  /* ---------- 👤 a player's page ---------- */
  let prof = null;
  async function profile(id, keep) {
    if (!LS.get("bac-token")) { stack = [{ v: "out" }]; show(loggedOut()); return; }
    if (!keep) stack = isOpen() && stack.length ? stack : [];
    if (!keep) stack.push({ v: "prof", id });
    arm = ""; msg = "";
    show(`${back()}<p class="sx-muted"><span class="sx-spin"></span> Loading…</p>`);
    const r = await api("/people/" + encodeURIComponent(id));
    const top = stack[stack.length - 1]; if (!isOpen() || !top || top.id !== id) return;
    prof = r.ok ? r.j : { error: r.j.error || "Couldn’t load that player." };
    drawProfile();
  }
  const stat = (n, v) => `<div class="sx-stat"><b>${v}</b><span>${n}</span></div>`;
  const ratingOf = p => (p.games >= (p.need || 3) ? String(p.rating) : "🔒 " + p.games + "/" + (p.need || 3));
  function polyCard(p) {
    const lv = p && p.level ? `${stat("level", p.level)}${stat("achievements", p.nach || 0)}` : "";
    return p && p.games ? `<div class="sx-stats">${lv}${stat("online games", p.games)}${stat("wins", p.wins)}${stat("rating", ratingOf(p))}${stat("richest finish", money(p.best))}${stat("biggest rent", money(p.rent))}</div>` : lv ? `<div class="sx-stats">${lv}</div><p class="sx-muted sx-sm">No ranked online games yet.</p>` : '<p class="sx-muted sx-sm">No ranked online games yet.</p>';
  }
  function lifeCard(l) { return l ? `<div class="sx-stats">${stat("lives lived", l.lives)}${stat("longest life", l.age + " yrs")}${stat("richest life", money(l.worth))}${stat("most followers", nf(l.fol))}${stat("achievements", l.nach + "/" + (l.total || 35))}</div>` : '<p class="sx-muted sx-sm">No lives finished yet.</p>'; }
  function monCard(m) { return m ? `<div class="sx-stats">${stat("BACedex", m.dex + "/" + (m.total || 114))}${stat("complete", (m.pct || 0) + "%")}${stat("badges", m.badges)}${stat("first Champion", m.champ ? hours(m.champ / 1000) : "–")}${stat("Ranked streak", m.ranked)}${stat("Golden", m.golden)}</div>` : '<p class="sx-muted sx-sm">No cloud save yet.</p>'; }
  function ktcaCard(k) { return k ? `<div class="sx-stats">${stat("total earned", nf(k.allTot))}${stat("longest call", dur(k.best))}${stat("Legacy", nf(k.leg))}${stat("achievements", k.ach)}${stat("BAC cards", k.cards)}${stat("active time", hours(k.play))}</div>` : '<p class="sx-muted sx-sm">No cloud save yet.</p>'; }
  function friendBtns(p) {
    if (p.rel === "me") return '<p class="sx-muted sx-sm">This is you.</p>';
    const id = esc(p.id);
    if (p.rel === "friend") return `<div class="sx-btns"><span class="sx-muted sx-sm">✓ Friends</span><button data-sx="cmp" data-id="${id}">⚖️ Compare</button><button class="${arm === p.id ? "sx-bad" : ""}" data-sx="rm" data-id="${id}">${arm === p.id ? "Really remove?" : "Remove friend"}</button></div>`;
    return `<div class="sx-btns">${p.rel === "sent" ? `<button data-sx="dec" data-id="${id}">Request sent · Cancel</button>` : p.rel === "incoming" ? `<button class="sx-ok" data-sx="acc" data-id="${id}">✔ Accept friend request</button>` : `<button class="sx-pri" data-sx="add" data-id="${id}">➕ Add friend</button>`}<button data-sx="cmp" data-id="${id}">⚖️ Compare</button></div>`;
  }
  function gameLine(g) {
    const pl = g.pl.slice().sort((a, b) => (a.place || 99) - (b.place || 99));
    return `<div class="sx-game"><small>${new Date(g.ended).toLocaleDateString([], { month: "short", day: "numeric" })} · ${g.rounds} rounds</small><div>${pl.map(x => `<span class="${x.me ? "me" : x.them ? "them" : ""}">${x.win ? "🏆" : x.place ? ord(x.place) : "left"} ${esc(x.me ? "You" : x.n)}${x.b ? " 🤖" : ""}</span>`).join(" · ")}</div></div>`;
  }
  function vsHTML(v, name) {
    if (!v) return "";
    const p = v.poly, nm = esc(name);
    let h = `<div class="sx-card"><div class="sx-h">⚔️ Your rivalry</div>`;
    if (p && p.games) h += `<div class="sx-score"><div><b>${p.me}</b><span>you</span></div><i>–</i><div><b>${p.them}</b><span>${nm}</span></div></div><p class="sx-muted sx-sm" style="text-align:center">Who finished ahead in ${p.games} ranked BACopoly game${p.games === 1 ? "" : "s"} together. Wins: you ${p.myWins}, ${nm} ${p.theirWins}.</p>${p.recent.map(gameLine).join("")}`;
    else h += '<p class="sx-muted sx-sm">You haven’t played a ranked BACopoly game together yet (online, at least 2 people, round 8 or later).</p>';
    if (v.fg && v.fg.length) h += `<div class="sx-h">🎮 Friend games (Keep the Call Alive)</div>${v.fg.map(g => `<div class="sx-fg"><span>${esc(g.icon)} ${esc(g.name)}</span><b>${g.me}–${g.them}${g.dr ? ` <small>(${g.dr} draw${g.dr === 1 ? "" : "s"})</small>` : ""}</b></div>`).join("")}`;
    return h + "</div>";
  }
  /* ---------- 📮 their stamps (drawn by shared/stamps.js; the % is how many players have each one, like Keep the Call Alive's achievements) ---------- */
  let stOpen = false, stPick = "", stFor = "";
  const D = () => window.BAC_STAMPS, BS = () => window.BACStamps;
  const day = t => new Date(t).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  function stampsCard(st, name) {
    const SD = D(), B = BS(); if (!SD || !B) return "";
    if (!st) return '<div class="sx-card"><div class="sx-h">📮 Stamp Book</div><p class="sx-muted sx-sm">Can’t show stamps right now.</p></div>';
    const have = st.have || {}, ids = Object.keys(have).filter(id => SD.BY_ID[id]), tot = st.total || SD.LIST.length, pct = Math.round(ids.length / tot * 100);
    if (!ids.length) return `<div class="sx-card"><div class="sx-h">📮 Stamp Book</div><p class="sx-muted sx-sm">${esc(name)} hasn’t collected any stamps yet.</p></div>`;
    const rp = id => { const v = B.rarPct ? B.rarPct(id) : null; return v === null ? 101 : v; };
    const rare = ids.slice().sort((a, b) => rp(a) - rp(b) || (SD.BY_ID[b].r || 0) - (SD.BY_ID[a].r || 0)).slice(0, 6);
    const cell = (id, sm) => { const x = SD.BY_ID[id], got = !!have[id]; return `<button class="sx-stp${got ? " got" : ""}${x.r ? " r" + x.r : ""}${stPick === id ? " pick" : ""}${sm ? " sm" : ""}" data-sx="stp" data-id="${id}" title="${esc(x.n)}" aria-label="${esc(x.n)}${got ? " (stamped)" : ""}"><span class="sx-stsvg">${B.stampSVG(id, got ? "got" : "empty")}</span>${sm ? "" : `<b>${esc(x.n)}</b>`}${B.rarTag(id) || ""}</button>`; };
    const per = SD.PAGES.map(pg => { const l = SD.LIST.filter(x => x.g === pg.id), g = l.filter(x => have[x.id]).length; return `<span class="sx-pg${g === l.length ? " full" : ""}" style="--pc:${pg.col}">${pg.e} ${esc(pg.id === "ktca" ? "KtCA" : pg.n)} <b>${g}/${l.length}</b>${g === l.length ? " ✔" : ""}</span>`; }).join("");
    const x = stPick && SD.BY_ID[stPick], info = x ? `<div class="sx-stinfo"><b>${esc(x.n)}</b> ${B.rarTag(stPick) || ""}<p>${esc(x.d)}</p><small>${have[stPick] ? "✅ " + esc(name) + " stamped it " + day(have[stPick]) : "Not stamped yet"}${B.rarSay && B.rarPct(stPick) !== null ? " · 👥 " + esc(B.rarSay(stPick)) : ""}</small></div>` : "";
    const grid = stOpen ? SD.PAGES.map(pg => `<div class="sx-gph">${pg.e} ${esc(pg.n)}</div><div class="sx-sgrid">${SD.LIST.filter(y => y.g === pg.id).map(y => cell(y.id, true)).join("")}</div>`).join("") : "";
    return `<div class="sx-card sx-stc"><div class="sx-h">📮 Stamp Book</div>
      <div class="sx-stsum"><div class="sx-stbig"><b>${ids.length}</b><span>of ${tot}</span></div><div class="sx-grow"><div class="sx-bar"><i style="width:${pct}%"></i></div>
        <small class="sx-muted">${pct}% of the book${st.gold ? " · ✨ " + st.gold + " gold" : ""}${st.holo ? " · 🌈 " + st.holo + " holo" : ""}</small>${st.rank ? `<small class="sx-rk">🏆 #${st.rank} of ${st.of} on the stamp leaderboard</small>` : ""}</div></div>
      <div class="sx-h2">Rarest stamps <span class="sx-muted">· the % is how many players have it</span></div><div class="sx-rare">${rare.map(id => cell(id)).join("")}</div>
      <div class="sx-pgs">${per}</div>${info}
      <button class="sx-wide" data-sx="stall">${stOpen ? "▲ Hide the whole book" : "▼ See every stamp"}</button>${grid}</div>`;
  }
  // the top of a profile: picture, name, title, and a few highlights from every game
  function heroHTML(p) {
    const st = prof.stamps, k = prof.ktca, po = prof.poly, m = prof.mon, l = prof.life, chips = [];
    if (st && st.n) chips.push(`📮 ${st.n} stamp${st.n === 1 ? "" : "s"}${st.rank ? " · #" + st.rank : ""}`);
    if (k) chips.push(`📞 ${nf(k.allTot)} committed`);
    if (po && po.wins) chips.push(`🎲 ${po.wins} BACopoly win${po.wins === 1 ? "" : "s"}`);
    if (m && m.champ) chips.push("🏆 BACemon Champion"); else if (m && m.badges) chips.push(`🏅 ${m.badges} BACemon badge${m.badges === 1 ? "" : "s"}`);
    if (l && l.lives) chips.push(`🧬 ${l.lives} li${l.lives === 1 ? "fe" : "ves"}`);
    const joined = p.joined ? new Date(p.joined).toLocaleDateString([], { month: "long", year: "numeric" }) : "";
    return `<div class="sx-hero">${avatar(p, true)}<div class="sx-grow"><h2>${esc(p.name)}</h2>${po && po.title ? `<span class="sx-ttl">${esc(po.title)}</span>` : ""}<small class="sx-muted">${p.d ? "@" + esc(p.d) + " · " : ""}${joined ? "BAC since " + joined : ""}</small></div></div>${chips.length ? `<div class="sx-chips">${chips.map(c => `<span>${c}</span>`).join("")}</div>` : ""}`;
  }
  function drawProfile() {
    if (!prof || prof.error) { show(`${back()}<p class="sx-muted">${esc((prof && prof.error) || "Couldn’t load that player.")}</p>`); return; }
    const p = prof.p, keepY = root ? root.scrollTop : 0;
    if (stFor !== p.id) { stFor = p.id; stOpen = false; stPick = ""; }
    show(`${back()}${heroHTML(p)}${friendBtns(p)}${msg ? `<p class="sx-msg">${esc(msg)}</p>` : ""}
      ${stampsCard(prof.stamps, p.name)}
      <div class="sx-games">
      <div class="sx-card"><div class="sx-h">📞 Keep the Call Alive</div>${ktcaCard(prof.ktca)}</div>
      <div class="sx-card"><div class="sx-h">🎲 BACopoly</div>${polyCard(prof.poly)}</div>
      <div class="sx-card"><div class="sx-h">🧬 BACLife</div>${lifeCard(prof.life)}</div>
      <div class="sx-card"><div class="sx-h">🐾 BACemon</div>${monCard(prof.mon)}</div>
      </div>
      ${vsHTML(prof.vs, p.name)}`);
    if (root) root.scrollTop = keepY;
    // the % tags need the stamp numbers: when they arrive (once), draw again
    const B = BS(), loaded = () => !!(B && B.rarPct && B.rarPct("bac_hello") !== null);
    if (B && B.rarity && !loaded()) B.rarity().then(() => { const top = stack[stack.length - 1]; if (loaded() && isOpen() && top && top.v === "prof" && prof && prof.p && prof.p.id === p.id) drawProfile(); });
  }

  /* ---------- ⚖️ compare: you and them, row by row (the better number is highlighted) ---------- */
  async function compare(id) {
    if (!LS.get("bac-token")) { stack = [{ v: "out" }]; show(loggedOut()); return; }
    stack = isOpen() && stack.length ? stack : []; stack.push({ v: "cmp", id });
    show(`${back()}<p class="sx-muted"><span class="sx-spin"></span> Loading…</p>`);
    const r = prof && prof.p && prof.p.id === id && prof.mine ? { ok: true, j: prof } : await api("/people/" + encodeURIComponent(id));
    const top = stack[stack.length - 1]; if (!isOpen() || !top || top.id !== id) return;
    if (!r.ok) { show(`${back()}<p class="sx-muted">${esc(r.j.error || "Couldn’t load that player.")}</p>`); return; }
    prof = r.j; drawCompare();
  }
  function drawCompare() {
    const t = prof, p = t.p; if (!t.mine) { show(`${back()}<p class="sx-muted">That’s you!</p>`); return; }
    const A = t.mine, B = { ktca: t.ktca, poly: t.poly };
    const line = (label, a, b, fmt, show) => { const x = +a || 0, y = +b || 0, f = fmt || String, d = (v, s2) => (v === null ? (show ? show(s2) : "–") : f(v)); return `<tr><td>${label}</td><td class="${x > y ? "sx-win" : ""}">${d(a, A.poly)}</td><td class="${y > x ? "sx-win" : ""}">${d(b, B.poly)}</td></tr>`; };
    const pa = A.poly || {}, pb = B.poly || {}, ka = A.ktca, kb = B.ktca, rate = s => (s && s.games ? Math.round(s.wins / s.games * 100) : 0);
    const rated = s => s && s.games >= (s.need || 3) ? s.rating : null;
    let rows = `<tr class="sx-sec"><td colspan="3">🎲 BACopoly</td></tr>${line("Level", pa.level || 1, pb.level || 1)}${line("Achievements", pa.nach || 0, pb.nach || 0)}${line("Online games", pa.games || 0, pb.games || 0)}${line("Wins", pa.wins || 0, pb.wins || 0)}${line("Win rate", rate(pa), rate(pb), v => v + "%")}${line("Rating", rated(pa), rated(pb), String, s2 => "🔒 " + ((s2 && s2.games) || 0) + "/" + ((s2 && s2.need) || 3))}${line("Richest finish", pa.best || 0, pb.best || 0, money)}${line("Biggest rent", pa.rent || 0, pb.rent || 0, money)}`;
    const v = t.vs && t.vs.poly; if (v && v.games) rows += `${line("Finished ahead (together)", v.me, v.them)}${line("Wins (together)", v.myWins, v.theirWins)}`;
    rows += `<tr class="sx-sec"><td colspan="3">📞 Keep the Call Alive</td></tr>`;
    if (ka || kb) { const k = (f, d) => [ka ? ka[f] : null, kb ? kb[f] : null, d]; [["Total earned", "allTot", nf], ["Longest call", "best", dur], ["Legacy", "leg", nf], ["Achievements", "ach"], ["BAC cards", "cards"], ["Timrek defeats", "bossW"], ["Story events won", "evW"], ["Winters survived", "winters"], ["Active time", "play", hours]].forEach(([n, f, d]) => { const [a, b] = k(f); rows += line(n, a, b, d); }); }
    else rows += '<tr><td colspan="3" class="sx-muted">Neither of you has a cloud save yet.</td></tr>';
    const fg = t.vs && t.vs.fg || []; if (fg.length) { const s = fg.reduce((o, g) => ({ me: o.me + g.me, them: o.them + g.them }), { me: 0, them: 0 }); rows += line("Friend game wins (together)", s.me, s.them); }
    const la = A.life, lb = t.life; rows += `<tr class="sx-sec"><td colspan="3">🧬 BACLife</td></tr>`;
    if (la || lb) [["Lives lived", "lives"], ["Longest life", "age", v => v + " yrs"], ["Richest life", "worth", money], ["Most followers", "fol", nf], ["Achievements", "nach"]].forEach(([n, f, d]) => { rows += line(n, la ? la[f] : null, lb ? lb[f] : null, d); });
    else rows += '<tr><td colspan="3" class="sx-muted">Neither of you has finished a life yet.</td></tr>';
    const ma = A.mon, mb = t.mon; rows += `<tr class="sx-sec"><td colspan="3">🐾 BACemon</td></tr>`;
    if (ma || mb) [["BACedex", "dex"], ["Complete", "pct", v => v + "%"], ["Badges", "badges"], ["Golden BACemon", "golden"], ["Ranked streak", "ranked"]].forEach(([n, f, d]) => { rows += line(n, ma ? ma[f] || 0 : null, mb ? mb[f] || 0 : null, d); });
    else rows += '<tr><td colspan="3" class="sx-muted">Neither of you has a BACemon save on your account yet.</td></tr>';
    const sa = A.stamps, sb = t.stamps; rows += `<tr class="sx-sec"><td colspan="3">📮 Stamp Book</td></tr>`;
    if (sa || sb) [["Stamps", "n"], ["Gold stamps", "gold"], ["Holographic stamps", "holo"]].forEach(([n, f]) => { rows += line(n, sa ? sa[f] || 0 : null, sb ? sb[f] || 0 : null); });
    if (sa && sb && sa.rank && sb.rank) rows += `<tr><td>Stamp leaderboard</td><td class="${sa.rank < sb.rank ? "sx-win" : ""}">#${sa.rank}</td><td class="${sb.rank < sa.rank ? "sx-win" : ""}">#${sb.rank}</td></tr>`;
    show(`${back()}<h2>⚖️ You vs ${esc(p.name)}</h2><table class="sx-cmp"><thead><tr><th></th><th>You</th><th>${avatar(p)} ${esc(p.name)}</th></tr></thead><tbody>${rows}</tbody></table><p class="sx-muted sx-sm">Highlighted: whoever is ahead. BACopoly counts ranked online games; BACLife counts lives finished while logged in.</p>`);
  }

  /* ---------- buttons ---------- */
  async function friendAct(kind, id, btn) {
    if (btn) btn.disabled = true; msg = "";
    const r = await api("/friends/" + kind, { id });
    if (!r.ok) msg = r.j.error || "That didn’t work.";
    const relNew = kind === "add" ? (r.j.rel || "sent") : kind === "acc" || kind === "accept" ? "friend" : null;
    if (search.rows) search.rows.forEach(p => { if (p.id === id && r.ok) p.rel = relNew; });
    if (prof && prof.p && prof.p.id === id && r.ok) prof.p.rel = relNew;
    await loadFriends();
    const top = stack[stack.length - 1];
    if (top && top.v === "prof") drawProfile(); else drawList();
  }
  function onClick(e) {
    if (e.target === root || e.target.closest(".sx-x")) { close(); return; }
    const b = e.target.closest("[data-sx]"); if (!b) return;
    const k = b.dataset.sx, id = b.dataset.id;
    if (k === "prof") { if (e.target.closest("button")) return; profile(id); return; }
    if (k === "back") { stack.pop(); const top = stack[stack.length - 1]; if (!top || top.v === "list") { if (top) { drawList(); if (!fr) loadFriends().then(drawList); } else close(); } else if (top.v === "prof") profile(top.id, true); else if (top.v === "cmp") compare(top.id); return; }
    if (k === "tab") { tab = b.dataset.v; msg = ""; drawList(); return; }
    if (k === "reload") { open(tab); return; }
    if (k === "more") { doSearch(true); return; }
    if (k === "add") { friendAct("add", id, b); return; }
    if (k === "acc") { friendAct("accept", id, b); return; }
    if (k === "dec") { friendAct("decline", id, b); return; }
    if (k === "rm") { if (arm !== id) { arm = id; drawProfile(); return; } arm = ""; friendAct("remove", id, b); return; }
    if (k === "cmp") { compare(id); return; }
    if (k === "stp") { stPick = stPick === id ? "" : id; drawProfile(); return; }
    if (k === "stall") { stOpen = !stOpen; drawProfile(); return; }
  }
  return {
    init(o) { opts = Object.assign(opts, o || {}); },
    open, profile, compare, close, isOpen,
    async count() { if (!LS.get("bac-token")) return 0; const r = await api("/friends/state"); return r.ok ? r.j.incoming.length : 0; },
  };
})();
window.BACSocial = BACSocial;   // pages check window.BACSocial before using it
