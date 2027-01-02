/* ==========================================================================
   friends.js  |  FRIENDS: requests, a friends-only leaderboard, and turn-based games against friends (no prizes, no chat)
   --------------------------------------------------------------------------
   A docked side panel ("👥 Friends"). The Worker is the referee (server/src/fgames.js = call/js/fgames.js); this page draws the boards,
   polls the Worker so a friend's move shows up without refreshing, and shows a badge / toast when it is your turn.
   Polling speed: ~3s while you are looking at a game and waiting on your friend, ~5s with the panel open and games running,
   ~15s with the panel closed but games running (10s with the panel open and nothing running), and about every 45s when nothing is going on (slower in a hidden tab).
   ========================================================================== */
(() => {
const API = (typeof ACCOUNT_API === "string" ? ACCOUNT_API : "").replace(/\/+$/, ""), btn = $("fr-open");
if (!API || !btn) { if (btn) btn.hidden = true; return; }
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const A = () => window.BACAcct || {};
const logged = () => !!LS.get("bac-token");
const FR = { ch: [], gifts: null, friends: [], incoming: [], outgoing: [], games: [], records: {}, board: null, primed: false, frAt: 0 };
let wsel = { v: "", cards: [] };   // the wager picked in the "Play" panel ("" none, "t5" "t10" "t25" tokens, "c" a spare card)
let browse = { rows: [], more: true, next: 0, loading: false, loaded: false }, tab = "friends", gview = null, pick = null, chpick = null, boardKey = "tot", armed = "", msg = "", searchQ = "", searchRes = null, searchBusy = false, busy = false, timer = 0, polling = false;
const gname = g => BACFG.GAMES[g] ? BACFG.GAMES[g].name : g, gicon = g => BACFG.GAMES[g] ? BACFG.GAMES[g].icon : "🎮";

/* ---------- panel shell ---------- */
const P = document.createElement("div"); P.id = "frp"; P.className = "frp";
P.innerHTML = `<div class="frh"><b>👥 Friends</b><button id="frx" aria-label="Close">✕</button></div><div class="frt" id="frt"></div><div class="frbody" id="frbody"></div>`;
document.body.appendChild(P);
const isOpen = () => P.classList.contains("show");

async function call(path, opts = {}) {
  const t = LS.get("bac-token"); if (!t) return { ok: false, status: 401, j: {} };
  try {
    const r = await fetch(API + path, { ...opts, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" } });
    let j = {}; try { j = await r.json(); } catch (e) {}
    return { ok: r.ok, status: r.status, j };
  } catch (e) { return { ok: false, status: 0, j: {} }; }
}
const post = (path, body) => call(path, { method: "POST", body: JSON.stringify(body) });

/* ---------- small helpers ---------- */
const ago = ms => { const s = Math.max(0, Math.floor((Date.now() - ms) / 1000)); return s < 45 ? "just now" : s < 3600 ? Math.round(s / 60) + "m ago" : s < 86400 ? Math.round(s / 3600) + "h ago" : Math.round(s / 86400) + "d ago"; };
const frOf = id => FR.friends.find(f => f.id === id);
const rel = id => frOf(id) ? "friend" : FR.outgoing.some(f => f.id === id) ? "sent" : FR.incoming.some(f => f.id === id) ? "incoming" : null;
const recOf = (oid, g) => (FR.records[oid] && FR.records[oid][g]) || { w: 0, l: 0, d: 0 };
const recTotal = oid => { let w = 0, l = 0, d = 0; for (const r of Object.values(FR.records[oid] || {})) { w += r.w; l += r.l; d += r.d; } return { w, l, d }; };
const wagerForMe = g => g.status === "active" && g.wager && g.wager.state === "offer" && g.wager.creator !== g.me;   // a friend wants to wager on a game with me
const myTurnCount = () => FR.games.filter(g => g.status === "active" && (g.mine || drawFor(g) || wagerForMe(g))).length;
const drawFor = g => g.status === "active" && g.state && g.state.dr === 1 - g.me;   // the friend has offered a draw
const gameById = id => FR.games.find(g => g.id === id);
const active = () => FR.games.filter(g => g.status === "active");

/* ---------- loading and polling ---------- */
async function loadFriends() { const r = await call("/friends/state"); if (!r.ok) return false; FR.friends = r.j.friends; FR.incoming = r.j.incoming; FR.outgoing = r.j.outgoing; FR.gifts = r.j.gifts || FR.gifts; chUpdate(r.j.challenges, r.j.cwins); FR.frAt = Date.now(); return true; }
async function loadGames() {
  const r = await call("/fgames"); if (!r.ok) return false;
  const old = new Map(FR.games.map(g => [g.id, g])); FR.games = r.j.games; FR.records = r.j.records;
  if (FR.primed) for (const g of FR.games) {
    const o = old.get(g.id), watching = isOpen() && gview === g.id;
    if (g.status === "active" && g.mine && (!o || o.rev < g.rev || !o.mine) && !watching) toast(`${gicon(g.game)} ${g.opp.name} ${o ? "played their turn" : "challenged you"} in ${gname(g.game)}. Your move!`);
    else if (g.status === "done" && o && o.status === "active" && !watching) toast(`${gicon(g.game)} ${gname(g.game)} with ${g.opp.name} is over.`);
  }
  return true;
}
async function refresh(force) {
  if (!logged()) { FR.friends = FR.incoming = FR.outgoing = FR.games = []; FR.primed = false; badge(); return; }
  const inc = FR.incoming.length;
  await loadGames();
  if (force || Date.now() - FR.frAt > (isOpen() ? 20e3 : 60e3)) { await loadFriends(); if (FR.primed && FR.incoming.length > inc) toast(`👥 ${FR.incoming[FR.incoming.length - 1].name} sent you a friend request.`); }
  FR.primed = true; badge(); if (isOpen()) render();
}
function interval() {
  if (!logged()) return 30e3;
  const g = gview && gameById(gview), waiting = g && g.status === "active" && !g.mine, on = active().length > 0;
  if (document.hidden) return on ? 30e3 : 90e3;          // background tab: slow, to be kind to the free server
  if (isOpen()) return waiting ? 3e3 : on ? 5e3 : 10e3;
  return on ? 15e3 : 45e3;
}
function schedule() { clearTimeout(timer); timer = setTimeout(async () => { if (polling) return schedule(); polling = true; try { await refresh(); } finally { polling = false; } schedule(); }, interval()); }
document.addEventListener("visibilitychange", () => { if (!document.hidden && logged()) { clearTimeout(timer); timer = setTimeout(async () => { await refresh(); schedule(); }, 200); } });
function badge() {
  const n = myTurnCount() + FR.incoming.length + (FR.gifts ? FR.gifts.waiting : 0) + FR.ch.filter(c => c.status === "pending" && !c.mine_invite).length, b = $("frbadge"); b.textContent = n > 9 ? "9+" : n; b.hidden = !n;
  btn.classList.toggle("frpulse", myTurnCount() > 0);
}

/* ---------- boards ---------- */
const mark = (g, p) => (p === g.me ? "you" : "opp");
function boardTTT(g) {
  const s = g.state, can = g.mine, win = s.line || [];
  return `<div class="fgb ttt">${s.b.map((v, i) => `<button data-m="${i}" class="${v === -1 ? "" : mark(g, v)} ${win.includes(i) ? "win" : ""} ${s.last === i ? "lastm" : ""}" ${can && v === -1 ? "" : "disabled"}>${v === -1 ? "" : v === 0 ? "✕" : "◯"}</button>`).join("")}</div>`;
}
function boardC4(g) {
  const s = g.state, can = g.mine, win = new Set((s.cells || []).map(c => c[0] + "," + c[1]));
  let cols = "";
  for (let c = 0; c < 7; c++) {
    let cells = ""; for (let r = 5; r >= 0; r--) { const v = s.b[c][r]; cells += `<i class="${v === undefined ? "" : mark(g, v)} ${win.has(c + "," + r) ? "win" : ""} ${s.last === c && r === s.b[c].length - 1 ? "lastm" : ""}"></i>`; }
    cols += `<button data-m="${c}" ${can && s.b[c].length < 6 ? "" : "disabled"} aria-label="Column ${c + 1}">${cells}</button>`;
  }
  return `<div class="fgb c4">${cols}</div>`;
}
function boardDAB(g) {
  const s = g.state, can = g.mine, X = c => 16 + c * 38, col = p => (p === g.me ? "var(--pri)" : "var(--bad)");
  let h = `<svg viewBox="0 0 220 220" class="fgb dab" role="img" aria-label="Dots and boxes board">`;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) { const o = s.bx[r * 5 + c]; if (o !== -1) h += `<rect x="${X(c) + 2}" y="${X(r) + 2}" width="34" height="34" rx="5" fill="${col(o)}" opacity=".28"/><text x="${X(c) + 19}" y="${X(r) + 25}" text-anchor="middle" font-size="16" font-weight="800" fill="${col(o)}">${o === g.me ? "Y" : "O"}</text>`; }
  const line = (i, x1, y1, x2, y2) => { const o = s.e[i]; return o !== -1 ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col(o)}" stroke-width="${s.last === i ? 7 : 5}" stroke-linecap="round"/>` : `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/>${can ? `<line class="hit" data-m="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="22" stroke-linecap="round"/>` : ""}`; };
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) h += line(r * 5 + c, X(c), X(r), X(c + 1), X(r));
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) h += line(30 + r * 6 + c, X(c), X(r), X(c), X(r + 1));
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) h += `<circle cx="${X(c)}" cy="${X(r)}" r="4.5" fill="var(--ink)"/>`;
  return h + `</svg>`;
}
const RP = ["✊", "✋", "✌️"], RPN = ["Rock", "Paper", "Scissors"];
function boardRPS(g) {
  const s = g.state, mine = s.p[g.me], theirs = s.p[1 - g.me], over = g.status !== "active";
  const hist = s.hist.slice(-6).map(([a, b, w]) => { const m = g.me === 0 ? a : b, o = g.me === 0 ? b : a; return `<span class="${w === "d" ? "d" : w === g.me ? "w" : "l"}" title="${RPN[m]} vs ${RPN[o]}">${RP[m]} ${RP[o]}</span>`; }).join("");
  return `<div class="fgb rps"><div class="rpsc"><b>${s.sc[g.me]}</b> – <b>${s.sc[1 - g.me]}</b><small>Round ${Math.min(s.rd, 5 + s.sc[0] + s.sc[1])} · first to 3</small></div>
    <div class="rpsb">${RP.map((e, i) => `<button data-m="${i}" ${!over && mine === null ? "" : "disabled"} class="${mine === i ? "pick" : ""}" aria-label="${RPN[i]}">${e}</button>`).join("")}</div>
    <p class="small">${over ? "" : mine === null ? "Pick one. Your friend can’t see it until you both have." : `You picked ${RP[mine]}. ${theirs === null ? "Waiting for " + esc(g.opp.name) + "…" : esc(g.opp.name) + " has picked too, revealing…"}`}</p>
    <div class="rpsh">${hist}</div></div>`;
}

/* ---- Reversi ---- */
function boardRV(g) {
  const s = g.state, can = g.mine, hint = new Set(can ? BACFG.hint(s, g.me) : []), fl = new Set(s.fl || []);
  return `<div class="fgb rv">${s.b.map((v, i) => `<button data-m="${i}" ${hint.has(i) ? "" : "disabled"} class="${v === -1 ? (hint.has(i) ? "hint" : "") : mark(g, v)} ${s.last === i ? "lastm" : ""} ${fl.has(i) ? "flipped" : ""}" aria-label="Square ${i + 1}">${v === -1 ? "" : "<i></i>"}</button>`).join("")}</div>`;
}
/* ---- Checkers (the board is turned so your own pieces are always at the bottom) ---- */
let ckSel = null;
function boardCK(g) {
  const s = g.state, hints = g.mine ? BACFG.hint(s, g.me) : [], from = new Set(hints.map(m => m >> 6)), flip = g.me === 1;
  if (s.must != null && g.mine) ckSel = s.must;
  if (ckSel !== null && !from.has(ckSel)) ckSel = null;
  const dest = new Set(ckSel === null ? [] : hints.filter(m => m >> 6 === ckSel).map(m => m & 63)), last = s.last || [];
  let h = "";
  for (let k = 0; k < 64; k++) {
    const i = flip ? 63 - k : k, r = i >> 3, c = i & 7, dark = (r + c) % 2 === 1, v = s.b[i];
    if (!dark) { h += `<span class="lt"></span>`; continue; }
    const cls = `${dest.has(i) ? "dest" : ""} ${ckSel === i ? "sel" : ""} ${from.has(i) && ckSel !== i ? "can" : ""} ${last.includes(i) ? "lastm" : ""}`;
    h += `<button data-ck="${i}" class="${cls}" ${from.has(i) || dest.has(i) ? "" : "disabled"} aria-label="Square ${i + 1}">${v === -1 ? "" : `<i class="pc ${(v & 1) === g.me ? "you" : "opp"}">${v >= 2 ? "♛" : ""}</i>`}</button>`;
  }
  return `<div class="fgb ck">${h}</div>`;
}
/* ---- Tic-Tac-Teleport (9 small boards; the square you play in picks your friend's next board) ---- */
function boardUT(g) {
  const s = g.state, hint = new Set(g.mine ? BACFG.hint(s, g.me) : []), cells = new Set(s.cells || []);
  let h = "";
  for (let bd = 0; bd < 9; bd++) {
    const w = s.w[bd], live = s.res === null && w === -1 && (s.nx === -1 || s.nx === bd), tgt = live ? " tgt" : "";
    h += `<div class="utb ${w === 0 || w === 1 ? "won " + mark(g, w) : ""}${w === 2 ? " full" : ""}${tgt}${cells.has(bd) ? " line" : ""}">`;
    for (let c = 0; c < 9; c++) { const i = bd*9 + c, v = s.b[i]; h += `<button data-m="${i}" ${hint.has(i) ? "" : "disabled"} class="${v === -1 ? (hint.has(i) ? "hint" : "") : mark(g, v)} ${s.last === i ? "lastm" : ""}" aria-label="Board ${bd + 1}, square ${c + 1}">${v === -1 ? "" : (v === g.me ? "✕" : "○")}</button>`; }
    h += (w === 0 || w === 1) ? `<b class="utw ${mark(g, w)}">${w === g.me ? "✕" : "○"}</b>` : "";
    h += `</div>`;
  }
  return `<div class="fgb ut">${h}</div>`;
}
/* ---- Chess (the board is turned so your own pieces are always at the bottom) ---- */
let chSel = null, chPromo = null;
const CHG = ["♟", "♞", "♝", "♜", "♛", "♚"];
function boardCH(g) {
  const s = g.state, hints = g.mine ? BACFG.hint(s, g.me) : [], from = new Set(hints.map(m => m >> 6)), flip = g.me === 1;
  if (chSel !== null && !from.has(chSel)) { chSel = null; chPromo = null; }
  const dest = new Set(chSel === null ? [] : hints.filter(m => m >> 6 === chSel).map(m => m & 63)), last = s.last || [];
  const kingSq = s.chk && s.res === null ? s.b.indexOf(10 + s.t) : -1;
  let h = "";
  for (let k = 0; k < 64; k++) {
    const i = flip ? 63 - k : k, r = i >> 3, c = i & 7, v = s.b[i], dark = (r + c) % 2 === 1;
    const cls = `${dark ? "dk" : "lt"} ${dest.has(i) ? "dest" : ""} ${dest.has(i) && v !== -1 ? "capt" : ""} ${chSel === i ? "sel" : ""} ${from.has(i) && chSel !== i ? "can" : ""} ${last.includes(i) ? "lastm" : ""} ${kingSq === i ? "chk" : ""}`;
    h += `<button data-ch="${i}" class="${cls}" ${from.has(i) || dest.has(i) ? "" : "disabled"} aria-label="Square ${"abcdefgh"[c]}${8 - r}">${v === -1 ? "" : `<i class="cp ${(v & 1) === 0 ? "wh" : "bk"}">${CHG[v >> 1]}</i>`}</button>`;
  }
  const pr = chPromo ? `<div class="chpromo">Turn the pawn into: ${[0, 1, 2, 3].map(p => `<button data-chp="${p}" aria-label="${["Queen", "Rook", "Bishop", "Knight"][p]}"><i class="cp ${g.me === 0 ? "wh" : "bk"}">${CHG[[4, 3, 2, 1][p]]}</i></button>`).join("")}<button data-chp="x" class="chx">Cancel</button></div>` : "";
  return `<div class="fgb ch">${h}</div>${pr}`;
}
/* ---- Mancala ---- */
function boardMC(g) {
  const s = g.state, me = g.me, op = 1 - me, can = g.mine;
  let h = `<div class="fgb mc"><div class="st opp" style="grid-column:1;grid-row:1/3">${s.h[op*7 + 6]}<small>${esc(g.opp.name)}</small></div>`;
  for (let j = 5; j >= 0; j--) h += `<div class="pit opp ${s.last === op*7 + j ? "lastm" : ""}" style="grid-column:${7 - j};grid-row:1">${s.h[op*7 + j]}</div>`;
  for (let j = 0; j < 6; j++) h += `<button data-m="${j}" class="pit you ${s.last === me*7 + j ? "lastm" : ""}" style="grid-column:${j + 2};grid-row:2" ${can && s.h[me*7 + j] ? "" : "disabled"} aria-label="Pit ${j + 1}">${s.h[me*7 + j]}</button>`;
  return h + `<div class="st you" style="grid-column:8;grid-row:1/3">${s.h[me*7 + 6]}<small>You</small></div></div>`;
}
/* ---- Gomoku ---- */
function boardGM(g) {
  const s = g.state, can = g.mine, win = new Set(s.cells || []);
  return `<div class="fgb gm">${s.b.map((v, i) => `<button data-m="${i}" ${can && v === -1 ? "" : "disabled"} class="${v === -1 ? "" : mark(g, v)} ${win.has(i) ? "win" : ""} ${s.last === i ? "lastm" : ""}" aria-label="Square ${i + 1}"></button>`).join("")}</div>`;
}
/* ---- Battleship ---- */
function boardBS(g) {
  const s = g.state, me = g.me, op = 1 - me, can = g.mine, mineShip = new Set(s.f[me].flat()), sunk = new Set(s.f[op].flat()), mine = s.sh[me], theirs = s.sh[op];
  const enemy = Array.from({ length: 100 }, (_, i) => `<button data-m="${i}" class="${mine[i] === 1 ? "hit" : mine[i] === 0 ? "miss" : ""} ${sunk.has(i) ? "sunk" : ""} ${s.last === i && !can ? "lastm" : ""}" ${can && mine[i] === -1 ? "" : "disabled"} aria-label="Fire at ${String.fromCharCode(65 + (i % 10))}${Math.floor(i / 10) + 1}"></button>`).join("");
  const own = Array.from({ length: 100 }, (_, i) => `<div class="${mineShip.has(i) ? "ship" : ""} ${theirs[i] === 1 ? "hit" : theirs[i] === 0 ? "miss" : ""} ${s.last === i && can ? "lastm" : ""}"></div>`).join("");
  return `<div class="fgb bs"><b class="small">Enemy waters${can ? " · tap to fire" : ""}</b><div class="bsg enemy">${enemy}</div><b class="small">Your fleet</b><div class="bsg own">${own}</div></div>`;
}
/* ---- Bacgammon (backgammon). Your side is always at the bottom and your home is the bottom right. Tap a checker (or the bar), then tap where it goes. ---- */
let bgSel = null;
const bgCode = (f, t) => (f + 1) * 64 + (t + 1), DICE = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
function bgHints(g) { return g.mine ? BACFG.hint(g.state, g.me).map(c => [(c >> 6) - 1, (c & 63) - 1]) : []; }
function boardBG(g) {
  const s = g.state, me = g.me, hs = bgHints(g), bar = me === 0 ? 24 : -1, off = me === 0 ? -1 : 24, from = new Set(hs.map(x => x[0]));
  if (g.mine && s.bar[me] > 0) bgSel = bar;
  if (bgSel !== null && !from.has(bgSel)) bgSel = null;
  const dest = new Set(bgSel === null ? [] : hs.filter(x => x[0] === bgSel).map(x => x[1])), last = s.last || [];
  const pt = i => {
    const v = s.p[i], mineP = v * (me === 0 ? 1 : -1) > 0, n = Math.abs(v), top = (me === 0 ? i >= 12 : i < 12);
    const cls = `pt ${top ? "up" : "down"} ${i % 2 ? "a" : "b"} ${bgSel === i ? "sel" : ""} ${dest.has(i) ? "dest" : ""} ${from.has(i) && bgSel !== i ? "can" : ""} ${last[2] === i ? "lastm" : ""}`;
    const stack = n ? Array.from({ length: Math.min(n, 5) }, () => `<i class="ck ${mineP ? "you" : "opp"}"></i>`).join("") + (n > 5 ? `<b class="cn">${n}</b>` : "") : "";
    return `<button class="${cls}" data-bg="${i}" ${from.has(i) || dest.has(i) ? "" : "disabled"} aria-label="Point ${me === 0 ? i + 1 : 24 - i}">${stack}</button>`;
  };
  const topIdx = me === 0 ? [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] : [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], botIdx = me === 0 ? [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0] : [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
  const half = (a, b) => a.slice(0, 6).map(pt).join("") + `<span class="gap"></span>` + a.slice(6).map(pt).join("");
  const ck = (n, c) => Array.from({ length: Math.min(n, 4) }, () => `<i class="ck ${c}"></i>`).join("") + (n > 4 ? `<b class="cn">${n}</b>` : "");
  const left = [...s.d], used = s.r[0] === s.r[1] ? [s.r[0], s.r[0], s.r[0], s.r[0]] : s.r.slice(), dice = used.map(v => { const k = left.indexOf(v); if (k >= 0) { left.splice(k, 1); return `<b class="die">${DICE[v - 1]}</b>`; } return `<b class="die used">${DICE[v - 1]}</b>`; }).join("");
  const barBtn = `<button class="bgbar ${bgSel === bar ? "sel" : ""} ${from.has(bar) && bgSel !== bar ? "can" : ""}" data-bg="bar" ${from.has(bar) ? "" : "disabled"} aria-label="Bar"><span class="bt">${ck(s.bar[1 - me], "opp")}</span><span class="bb">${ck(s.bar[me], "you")}</span></button>`;
  const offBtn = `<button class="bgoff ${dest.has(off) ? "dest" : ""}" data-bg="off" ${dest.has(off) ? "" : "disabled"}>${dest.has(off) ? "⬆ Bear off here" : "Off: you " + s.off[me] + " · " + esc(g.opp.name) + " " + s.off[1 - me]}</button>`;
  return `<div class="fgb bg"><div class="bgrow">${half(topIdx)}</div><div class="bgmid"><span class="bgwho">${s.res !== null ? "" : (s.t === me ? "You rolled" : esc(g.opp.name) + " rolled")}</span>${s.res !== null ? "" : dice}${barBtn}</div><div class="bgrow">${half(botIdx)}</div>${offBtn}</div>`;
}
const BOARD = { bg: boardBG, ut: boardUT, ch: boardCH, ttt: boardTTT, c4: boardC4, dab: boardDAB, rps: boardRPS, rv: boardRV, ck: boardCK, mc: boardMC, gm: boardGM, bs: boardBS };

function statusLine(g) {
  const s = g.state, o = esc(g.opp.name);
  if (g.status !== "active") {
    if (g.note === "expired") return `<b class="frs">⌛ This game timed out.</b>`;
    if (g.note === "declined" || g.note === "cancelled") return `<b class="frs">🚫 The wager was ${g.note}, so no game.</b>`;
    const r = s.res; if (r === "d") return `<b class="frs">🤝 It’s a draw${s.why ? " (" + esc(s.why) + ")" : ""}.</b>`;
    return r === g.me ? `<b class="frs win">🏆 You won${s.timeout !== undefined ? " (" + o + " ran out of time)" : s.resigned !== undefined ? " (" + o + " resigned)" : s.tb ? " on " + (s.tb === "boards" ? "boards" : s.tb === "squares" ? "squares (boards were tied)" : "the tiebreak") : ""}!</b>` : `<b class="frs lose">${o} won${s.timeout !== undefined ? " (you ran out of time)" : s.resigned !== undefined ? " (you resigned)" : ""}.</b>`;
  }
  if (g.wager && g.wager.state === "offer") return `<b class="frs">💰 Waiting for the wager…</b>`;
  if (g.game === "rps") return g.mine ? `<b class="frs me">Your pick!</b>` : `<b class="frs">Waiting for ${o}…</b>`;
  const extra = g.game === "dab" && s.last !== undefined && g.mine && s.sc[g.me] + s.sc[1 - g.me] > 0 && s.t === g.me ? "" : "";
  return g.mine ? `<b class="frs me">Your turn!${extra}</b> <small>${o} played ${ago(g.moved)}</small>` : `<b class="frs">Waiting for ${o}…</b> <small>last move ${ago(g.moved)}</small>`;
}
function recLine(g) {
  const r = recOf(g.opp.id, g.game), t = recTotal(g.opp.id);
  return `<p class="small frrec">${gname(g.game)} record vs ${esc(g.opp.name)}: <b>${r.w}</b> won · <b>${r.l}</b> lost${r.d ? ` · ${r.d} draw${r.d > 1 ? "s" : ""}` : ""}<br>All games: ${t.w}–${t.l}${t.d ? "–" + t.d : ""}</p>`;
}
function extraLine(g) {
  const s = g.state, o = esc(g.opp.name), live = g.status === "active";
  if (g.game === "dab") return `<p class="small">Boxes: <b style="color:var(--pri)">You ${s.sc[g.me]}</b> · <b style="color:var(--bad)">${o} ${s.sc[1 - g.me]}</b> <span class="small">(close a box to go again)</span></p>`;
  if (g.game === "rv") return `<p class="small">Discs: <b style="color:var(--pri)">You ${s.sc[g.me]}</b> · <b style="color:var(--bad)">${o} ${s.sc[1 - g.me]}</b>${live && s.pass !== undefined ? ` · ${s.pass === g.me ? "You had" : o + " had"} no move and passed` : ""}</p>`;
  if (g.game === "mc") return `<p class="small">Stores: <b style="color:var(--pri)">You ${s.h[g.me*7 + 6]}</b> · <b style="color:var(--bad)">${o} ${s.h[(1 - g.me)*7 + 6]}</b>${live && s.again ? (g.mine ? " · your last stone landed in your store, go again!" : " · " + o + " goes again") : ""}${s.cap ? ` · ${s.cap[2]} stone${s.cap[2] > 1 ? "s" : ""} captured` : ""}</p>`;
  if (g.game === "bg") { const mi = s.off[g.me], th = s.off[1 - g.me], lh = s.last && s.last[3] ? (s.last[0] === g.me ? "You hit a checker! It’s on the bar." : o + " hit your checker! It’s on the bar.") : ""; const sk = s.sk ? ` ${s.sk.w === g.me ? "You rolled" : o + " rolled"} ${s.sk.r[0]}–${s.sk.r[1]} but had no legal move.` : ""; return `<p class="small">Borne off: <b style="color:var(--pri)">You ${mi}/15</b> · <b style="color:var(--bad)">${o} ${th}/15</b>${live && g.mine && s.d.length ? ` · ${s.d.length} dice left to play` : ""}${lh ? "<br>" + lh : ""}${sk}</p>`; }
  if (g.game === "ck") return live && s.must != null ? `<p class="small">${g.mine ? "Keep jumping with the same piece!" : o + " is mid-jump…"}</p>` : "";
  if (g.game === "ch") return live && s.chk ? `<p class="small"><b style="color:var(--warn)">♚ Check!</b> ${g.mine ? "Get your king out of it." : o + " is in check."}</p>` : "";
  if (g.game === "ut") { const mine = s.w.filter(v => v === g.me).length, theirs = s.w.filter(v => v === 1 - g.me).length; return `<p class="small">Boards: <b style="color:var(--pri)">You ${mine}</b> · <b style="color:var(--bad)">${o} ${theirs}</b>${live && g.mine ? (s.nx === -1 ? " · play in <b>any</b> open board" : " · you have to play in the glowing board") : ""}</p>`; }
  if (g.game === "bs") { const ft = a => a.filter(x => x === 1).length; return `<p class="small">Hits: <b style="color:var(--pri)">You ${ft(s.sh[g.me])}</b> · <b style="color:var(--bad)">${o} ${ft(s.sh[1 - g.me])}</b> of 17${live && s.sank ? ` · ${g.mine ? o + " sank your" : "You sank their"} ${s.sank}-square ship!` : ""}</p>`; }
  return "";
}
function drawHTML(g) {   // offer / accept / decline a draw (in Tic-Tac-Teleport only when both agree)
  if (g.wager && g.wager.state === "offer") return "";
  const s = g.state, n = (s.dn || [0, 0])[g.me];
  if (s.dr === 1 - g.me) return `<p class="frdraw">🤝 ${esc(g.opp.name)} offers a draw. <button class="ok" data-a="drawyes">Accept</button> <button data-a="drawno">Decline</button></p>`;
  if (s.dr === g.me) return `<p class="small">🤝 Draw offered. Waiting for ${esc(g.opp.name)}…</p>`;
  return n >= 3 ? "" : `<p><button class="frb2" data-a="drawoffer">🤝 Offer a draw</button></p>`;
}
const WT = ["Common", "Rare", "Epic", "Legendary"];
const wlabel = (c, f) => String(c).split(",").map(x => { const [i, t] = x.split("-").map(Number); return CALLERS[i].name + " · " + WT[t] + (f ? " ✦" : ""); }).join(", ");
let wmode = {};   // per game: which way the friend matches a card wager ("s" same size, "x" the other size)
const wsizes = w => { const n = String(w.c0 || "").split(",").length, t = w.tier; return n === 1 ? [[1, t, "1 card of the same rarity (" + WT[t] + ")"], t > 0 ? [3, t - 1, "3 cards of the rarity below (" + WT[t - 1] + ")"] : null] : [[1, t + 1, "1 card of the next rarity up (" + WT[t + 1] + ")"], [3, t, "3 cards of the same rarity (" + WT[t] + ")"]]; };
const left = ms => { const m = Math.max(0, Math.floor(ms / 60000)), h = Math.floor(m / 60); return h ? h + "h " + (m % 60) + "m" : m + "m"; };
const stake = w => w.kind === "t" ? `${w.amt} 🎟️ each` : String(w.c0 || "").split(",").length > 1 ? `3 spare ${WT[w.tier]}${w.foil ? " foil" : ""} cards against a matching stake` : `a spare ${WT[w.tier]}${w.foil ? " foil" : ""} card against a matching stake`;
function wagerHTML(g) {   // the 💰 box: offer / accept / the move clock / what happened
  const w = g.wager; if (!w || w.state === "void") return "";
  const o = esc(g.opp.name), mineOffer = w.creator === g.me;
  if (w.state === "offer") {
    if (mineOffer) return `<div class="frwg">💰 You offered a wager: ${stake(w)}${w.kind === "c" ? " (your card: " + esc(wlabel(w.c0, w.foil)) + ")" : ""}. Waiting for ${o} to accept. <button data-a="wcan" data-id="${g.id}">Cancel</button></div>`;
    let pick = "";
    if (w.kind === "c") {
      const opts = wsizes(w).filter(Boolean).filter(z => z[1] <= 3), mi = Math.min(wmode[g.id] || 0, opts.length - 1), z = opts[mi];
      const sp = (window.BAC_CARDS && BAC_CARDS.spares(z[1], w.foil)) || [], tot = sp.reduce((a, c) => a + c.n, 0);
      pick = `<br><select id="frwm">${opts.map((x, k) => `<option value="${k}" ${k === mi ? "selected" : ""}>Match with ${x[2]}</option>`).join("")}</select> ` + (tot >= z[0] ? Array.from({ length: z[0] }, (_, k) => `<select class="frwa" id="frwa${k}">${sp.map(c => `<option value="${c.c}">${esc(c.label)} (×${c.n})</option>`).join("")}</select>`).join(" ") : `<small>You don’t have ${z[0] === 1 ? "a spare card" : "3 spares"} of that rarity${w.foil ? " (foil)" : ""}, so you can’t accept that way.</small>`);
    }
    else if (window.BAC_CARDS && BAC_CARDS.tokens() !== null && BAC_CARDS.tokens() < w.amt) pick = `<small>You only have ${BAC_CARDS.tokens()} 🎟️.</small>`;
    return `<div class="frwg">💰 ${o} wants to wager ${stake(w)}. The winner takes everything, a draw gives it all back. ${pick} <button class="ok" data-a="wacc" data-id="${g.id}">Accept</button> <button data-a="wdec" data-id="${g.id}">Decline</button></div>`;
  }
  if (g.status === "active") {
    const dl = w.dl || [], my = dl[g.me], th = dl[1 - g.me];
    return `<div class="frwg">💰 Wager: ${stake(w)}. Winner takes all.${my ? `<br>⏱ <b>You have ${left(my - Date.now())}</b> to move. Your clock is ${left(w.allow[g.me])} and shrinks every time you wait until the last minute.` : th ? `<br>⏱ ${o} has ${left(th - Date.now())} to move. If it runs out, you win.` : ""}</div>`;
  }
  const r = g.state.res; return `<div class="frwg">💰 Wager (${stake(w)}): ${r === "d" ? "draw, everything was given back" : r === g.me ? "you won it" : "you lost it"}.</div>`;
}
function gameHTML(g) {
  if (!g) return `<button class="frb2" data-a="back">← Back</button><p class="small">That game isn’t available any more.</p>`;
  const over = g.status !== "active", mkb = BOARD[g.game](g);
  return `<button class="frb2" data-a="back">← Back</button><h3 class="frgt">${gicon(g.game)} ${gname(g.game)} <small>vs ${esc(g.opp.name)}</small></h3><p>${statusLine(g)}</p>${wagerHTML(g)}${extraLine(g)}${mkb}${recLine(g)}
    ${over ? "" : drawHTML(g)}
    <div class="mrow">${over ? `<button class="big" data-a="rematch">🔁 Play again</button>` : g.wager && g.wager.state === "offer" ? "" : `<button data-a="resign" class="${armed === "r" + g.id ? "bad" : ""}">${armed === "r" + g.id ? "Really resign? Tap again" : "🏳️ Resign"}</button>`}</div>${msg ? `<p class="small" style="color:var(--bad)">${esc(msg)}</p>` : ""}`;
}

/* ---------- daily gifts ---------- */
const nameList = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
function giftBuff(n) {   // the receiver's boost never depends on who sent it: x1.5 for 5 minutes each, in total never more than GIFT_MAX_SECS ahead, and it never lowers a bigger boost
  const now = Date.now(), on = now < buffs.gm;
  buffs.gx = on ? Math.max(buffs.gx, GIFT_BUFF[0]) : GIFT_BUFF[0];
  const base = on ? buffs.gm : now; buffs.gm = Math.max(base, Math.min(now + GIFT_MAX_SECS * 1000, base + n * GIFT_BUFF[1] * 1000));   // never shortens a boost you already have
}
async function sendGift(id, b) {
  if (b) b.disabled = true;
  const r = await post("/friends/gift", { to: id });
  if (!r.ok) { toast("🎁 " + (r.j.error || "Couldn’t send that right now.")); if (b) b.disabled = false; return; }
  FR.gifts = { ...FR.gifts, ...r.j };
  const f = frOf(id), nm = f ? f.name : "your friend";
  if (r.j.ok) {
    S.gs = Math.max(S.gs || 0, r.j.sentTotal || 0);
    let t = `🎁 Gift sent to ${nm}!`;
    if (r.j.reward) { const v = Math.max(cps() * GIFT_SEND_SECS, GIFT_SEND_FLOOR); pay(v); t += ` +${nf(v)} commitment for you.`; }
    toast(t); save(); checkAch(); ui();
  } else toast(`🎁 You already sent ${nm} a gift today.`);
  render();
}
async function claimGifts(b) {
  if (b) b.disabled = true;
  const r = await post("/gifts/claim", {});
  if (!r.ok) { toast("🎁 Couldn’t open the gifts right now."); if (b) b.disabled = false; return; }
  FR.gifts = { ...FR.gifts, ...r.j };
  if (r.j.n > 0) { giftBuff(r.j.n); say(`${r.j.n} gift${r.j.n === 1 ? "" : "s"} from ${r.j.claimedFrom && r.j.claimedFrom.length ? nameList(r.j.claimedFrom) : "friends"}! Income x${GIFT_BUFF[0]} for ${Math.round(Math.min(GIFT_MAX_SECS, r.j.n * GIFT_BUFF[1]) / 60)} min.`, "🎁"); try { Aud.bonus("cheer", 6); } catch (e) {} ui(); }
  badge(); render();
}

/* ---------- friend challenges: 24 hours, whoever GAINS more wins (so being far ahead is no head start). Just for fun: a win record and achievements. ---------- */
const CHS = { clicks: { ic: "👆", nm: "Hey, look clicks", val: () => S.clicks - (S.sc || 0), fmt: v => nf(Math.floor(v)) }, play: { ic: "⏱", nm: "Active time", val: () => S.play, fmt: v => clock(v) } };
const chKey = id => "bac-ch-" + id, chLoad = id => { try { return JSON.parse(LS.get(chKey(id)) || "{}"); } catch (e) { return {}; } }, chSave = (id, o) => { try { localStorage.setItem(chKey(id), JSON.stringify(o)); } catch (e) {} };
const chLeft = c => { const s = Math.max(0, Math.floor((c.end - Date.now()) / 1000)), h = Math.floor(s / 3600); return h ? h + "h " + Math.floor(s % 3600 / 60) + "m" : Math.max(1, Math.floor(s / 60)) + "m"; };
function chUpdate(list, wins) {
  if (!list) return;
  const old = new Map(FR.ch.map(c => [c.id, c]));
  if (FR.primed) for (const c of list) {
    const o = old.get(c.id);
    if (c.status === "active" && o && o.status === "pending") toast(`⚔️ ${c.opp.name} accepted your challenge! 24 hours, ${CHS[c.stat].nm}.`);
    else if (c.status === "pending" && !c.mine_invite && !o) toast(`⚔️ ${c.opp.name} challenged you! Open Friends to answer.`);
    else if (c.status === "done" && o && o.status !== "done") toast(c.result === "win" ? `🏆 You beat ${c.opp.name} in the challenge!` : c.result === "loss" ? `⚔️ ${c.opp.name} won the challenge. Rematch?` : `⚔️ The challenge with ${c.opp.name} was a tie.`);
  }
  FR.ch = list;
  if (wins > (S.cw || 0)) { S.cw = wins; try { checkAch(); } catch (e) {} }
  chSync();
}
let chSent = {};
function chSync() {   // keeps the server told about MY numbers for the challenges I'm in (my starting number once, progress every minute, my final number at the end)
  for (const c of FR.ch) {
    if (c.status !== "active") continue;
    const st = CHS[c.stat], now = Date.now(), loc = chLoad(c.id), v = st.val();
    if (c.my.base == null) { if (!chSent[c.id + "b"] || now - chSent[c.id + "b"] > 20e3) { chSent[c.id + "b"] = now; const bv = loc.base != null ? loc.base : v; chSave(c.id, { ...loc, base: bv }); post("/challenges/report", { id: c.id, kind: "base", v: bv }); } continue; }
    if (now < c.end) { if (!chSent[c.id] || now - chSent[c.id] > 55e3) { chSent[c.id] = now; post("/challenges/report", { id: c.id, kind: "cur", v }).then(() => { if (!document.hidden) refresh(true); }); } continue; }
    if (loc.endv == null) chSave(c.id, { ...loc, endv: v });
    if (!c.my.fin && (!chSent[c.id + "f"] || now - chSent[c.id + "f"] > 20e3)) { chSent[c.id + "f"] = now; post("/challenges/report", { id: c.id, kind: "fin", v: chLoad(c.id).endv != null ? chLoad(c.id).endv : v }).then(() => refresh(true)); }
  }
}
setInterval(() => { if (logged() && FR.ch.some(c => c.status === "active")) { for (const c of FR.ch) if (c.status === "active" && Date.now() >= c.end) { const l = chLoad(c.id); if (l.endv == null && c.my.base != null) chSave(c.id, { ...l, endv: CHS[c.stat].val() }); } chSync(); if (isOpen() && tab === "friends") render(); } }, 5000);
function chCard(c) {
  const st = CHS[c.stat], n = esc(c.opp.name), L = chLoad(c.id);
  if (c.status === "pending") return c.mine_invite
    ? `<div class="frch"><span>⚔️ Waiting for <b>${n}</b> to accept: most ${st.nm} gained in 24 hours.</span><button data-a="chno" data-id="${c.id}">Cancel</button></div>`
    : `<div class="frch inv"><span>⚔️ <b>${n}</b> challenges you: who gains the most <b>${st.ic} ${st.nm}</b> in 24 hours? Everyone starts from zero. Just for fun.</span><span><button class="ok" data-a="chyes" data-id="${c.id}">Accept</button><button data-a="chno" data-id="${c.id}">✕</button></span></div>`;
  const mine = c.status === "active" && now() < c.end && c.my.base != null ? Math.max(0, st.val() - c.my.base) : (c.my.cur != null && c.my.base != null ? Math.max(0, c.my.cur - c.my.base) : 0);
  const theirs = c.their.base != null && c.their.cur != null ? Math.max(0, c.their.cur - c.their.base) : 0, tot = Math.max(1, mine + theirs);
  const head = c.status === "done" ? (c.result === "win" ? "🏆 You won!" : c.result === "loss" ? `${n} won` : "🤝 Tie") : `⏳ ${chLeft(c)} left`;
  return `<div class="frch"><div class="frchh"><b>${st.ic} ${st.nm}</b> vs <b>${n}</b><small>${head}</small></div><div class="frbar"><i style="width:${Math.round(100 * mine / tot)}%"></i></div><div class="frchs"><span>You ${st.fmt(mine)}</span><span>${n} ${st.fmt(theirs)}</span></div>${c.status === "active" && c.my.base == null ? `<small>Starting…</small>` : ""}</div>`;
}
const now = () => Date.now();

/* ---------- tabs ---------- */
const rowWho = u => `<a href="#" data-prof="${esc(u.id)}" class="frwho">${A().who ? A().who(u) : esc(u.name)}</a>`;
function friendsTab() {
  let h = "";
  if (FR.incoming.length) h += `<h4>Friend requests</h4>` + FR.incoming.map(u => `<div class="frr">${rowWho(u)}<span><button class="ok" data-a="accept" data-id="${esc(u.id)}">Accept</button><button data-a="decline" data-id="${esc(u.id)}">✕</button></span></div>`).join("");
  const G = FR.gifts;
  if (G && G.waiting > 0) h += `<div class="frgift"><b>🎁 ${G.waiting} gift${G.waiting === 1 ? "" : "s"} waiting${G.from && G.from.length ? " from " + nameList(G.from) : ""}!</b><small>Each one is income ×${GIFT_BUFF[0]} for ${GIFT_BUFF[1] / 60} minutes.</small><button class="ok" data-a="gclaim">Open ${G.waiting === 1 ? "it" : "them"}</button></div>`;
  if (FR.ch.length) h += `<h4>⚔️ Challenges</h4>` + FR.ch.map(chCard).join("");
  h += `<h4>Your friends (${FR.friends.length})</h4>`;
  if (G && FR.friends.length) h += `<p class="small">🎁 Send each friend one free gift a day. They get a short income boost${G.rewardLeft > 0 ? `, and you get a little commitment for your first ${G.rewardLeft} gift${G.rewardLeft === 1 ? "" : "s"} today` : ""}.</p>`;
  if (!FR.friends.length) h += `<p class="small">No friends yet. Use the <b>➕ Add</b> tab to search by name, or open someone’s profile on the leaderboards and press “Add friend”.</p>`;
  for (const u of FR.friends) {
    const t = recTotal(u.id), ga = active().filter(g => g.opp.id === u.id), mineN = ga.filter(g => g.mine).length;
    h += `<div class="frr col"><div class="frr2">${rowWho(u)}<span>${G ? (G.sentTo.includes(u.id) ? `<button disabled class="gsent" title="Already gifted today">🎁 ✔</button>` : `<button data-a="gift" data-id="${esc(u.id)}" title="Send a free daily gift">🎁</button>`) : ""}<button data-a="chpick" data-id="${esc(u.id)}" title="Challenge them" ${FR.ch.some(c => c.status !== "done" && c.opp.id === u.id) ? "disabled" : ""}>⚔️</button><button data-a="play" data-id="${esc(u.id)}">🎮 Play${mineN ? ` <i class="frdot">${mineN}</i>` : ""}</button><button data-a="rm" data-id="${esc(u.id)}" class="${armed === "x" + u.id ? "bad" : ""}" title="Remove friend">${armed === "x" + u.id ? "Remove?" : "✕"}</button></span></div>
      <small class="frm">${u.seen ? "last synced " + ago(u.seen) : ""}${t.w + t.l + t.d ? ` · games: you ${t.w}–${t.l}${t.d ? "–" + t.d : ""}` : ""}</small>`;
    if (chpick === u.id) h += `<div class="frpick"><small>24 hours, whoever gains more wins:</small>${Object.entries(CHS).map(([k, v]) => `<button data-a="chnew" data-id="${esc(u.id)}" data-g="${k}">${v.ic} ${v.nm}</button>`).join("")}</div>`;
    if (pick === u.id) h += `<div class="frpick">${Object.keys(BACFG.GAMES).filter(k => !BACFG.GAMES[k].hidden).map(k => { const ex = ga.find(g => g.game === k); return `<button data-a="new" data-id="${esc(u.id)}" data-g="${k}">${gicon(k)} ${gname(k)}${ex ? " <small>(resume)</small>" : ""}</button>`; }).join("")}${wagerPickHTML()}</div>`;
    h += `</div>`;
  }
  if (FR.outgoing.length) h += `<h4>Waiting for a reply</h4>` + FR.outgoing.map(u => `<div class="frr">${rowWho(u)}<span><button data-a="decline" data-id="${esc(u.id)}">Cancel</button></span></div>`).join("");
  return h;
}
function wagerPickHTML() {   // under the game buttons: optionally wager tokens or a spare card
  const B = window.BAC_CARDS; if (!B) return "";
  const sp = B.spares ? B.spares() : [];
  return `<div class="frwp"><small>💰 Wager (optional, your friend has to accept):</small><select id="frwk"><option value="">No wager, just for fun</option>${[5, 10, 25].map(n => `<option value="t${n}" ${wsel.v === "t" + n ? "selected" : ""}>${n} 🎟️ each</option>`).join("")}<option value="c" ${wsel.v === "c" ? "selected" : ""}>One of my spare cards</option><option value="c3" ${wsel.v === "c3" ? "selected" : ""}>Three spares of one rarity</option></select>${wsel.v[0] === "c" ? (sp.length ? Array.from({ length: wsel.v === "c3" ? 3 : 1 }, (_, k) => `<select class="frwc" id="frwc${k}">${sp.map(c => `<option value="${c.c}|${c.f}" ${(wsel.cards || [])[k] === c.c + "|" + c.f ? "selected" : ""}>${esc(c.label)} (×${c.n})</option>`).join("")}</select>`).join(" ") + (wsel.v === "c3" ? `<small>All three must be the same rarity (and all foil or all normal). Your friend matches with 1 card of the next rarity up, or 3 of the same rarity.</small>` : `<small>Your friend matches with 1 card of the same rarity, or 3 of the rarity below.</small>`) : `<small>You have no spare cards.</small>`) : ""}</div>`;
}
function gamesTab() {
  const on = active().sort((a, b) => (b.mine - a.mine) || b.moved - a.moved), done = FR.games.filter(g => g.status !== "active");
  const row = g => `<button class="frg ${g.mine ? "mine" : ""}" data-a="open" data-id="${g.id}"><span class="gi">${gicon(g.game)}</span><span class="gt"><b>${gname(g.game)}</b>${g.wager && g.wager.state !== "void" ? " 💰" : ""} <small>vs ${esc(g.opp.name)}</small><small>${g.status === "active" ? (wagerForMe(g) ? "Wager offer!" : g.wager && g.wager.state === "offer" ? "Waiting for them to accept" : g.mine ? "Your turn!" : "Waiting for them") : g.note === "declined" || g.note === "cancelled" ? "Wager declined" : g.state.res === "d" ? "Draw" : g.state.res === g.me ? "You won" : g.note === "expired" ? "Timed out" : "You lost"} · ${ago(g.moved)}</small></span></button>`;
  let h = `<h4>Your games</h4>` + (on.length ? on.map(row).join("") : `<p class="small">No games going. Go to the Friends tab and press 🎮 Play next to a friend.</p>`);
  if (done.length) h += `<h4>Recently finished</h4>` + done.map(row).join("");
  return h + `<p class="small">Games are just for fun unless you both agree to a 💰 wager. No chat. Games without a wager time out after 14 days without a move.</p>`;
}
function boardTab() {
  const BD = A().BOARDS || { tot: ["Total commitment", String] }, keys = Object.keys(BD);
  let h = `<div class="tabs">${keys.map(k => `<button class="${k === boardKey ? "on" : ""}" data-a="bk" data-k="${k}">${BD[k][0]}</button>`).join("")}</div>`;
  if (!FR.board || FR.board.key !== boardKey) return h + `<p class="small">Loading…</p>`;
  const rows = FR.board.rows;
  h += rows.length <= 1 ? `<p class="small">Add some friends to compete on this board!</p>` : "";
  return h + `<div class="lbl">${rows.map((r, i) => `<div class="lbr${r.me ? " me" : ""}"><span class="rk">${i + 1}</span><span class="nm"><a href="#" data-prof="${esc(r.id)}">${A().who ? A().who(r) : esc(r.name)}</a></span><span class="vl">${A().val ? A().val(boardKey, r.v) : r.v}</span></div>`).join("")}</div>`;
}
function addTab() {
  return `<input id="frq" type="search" placeholder="Search players by name…" maxlength="24" value="${esc(searchQ)}" autocomplete="off"><div id="frres">${searchHTML()}</div>`;
}
function personRow(u) { const r = rel(u.id) || u.rel; return `<div class="frr">${rowWho(u)}<span>${addBtn(u.id, r)}</span></div>`; }
function searchHTML() {
  if (searchQ.trim().length < 2) {
    const rows = browse.rows;
    return `<p class="small">Everyone who can be added (A to Z). Scroll, or type a name above to search.</p>` + rows.map(personRow).join("") +
      (browse.loading ? `<p class="small">Loading…</p>` : browse.more ? `<button class="frmore" data-a="more">Show more</button>` : rows.length ? `<p class="small">That’s everyone!</p>` : `<p class="small">Nobody to add yet.</p>`);
  }
  if (searchRes === null) return `<p class="small">Searching…</p>`;
  if (!searchRes.length) return `<p class="small">Nobody found. They need a leaderboard name and a public profile.</p>`;
  return searchRes.map(personRow).join("");
}
async function loadBrowse(reset) {
  if (browse.loading || (!reset && !browse.more)) return;
  if (reset) browse = { rows: [], more: true, next: 0, loading: false, loaded: true };
  browse.loading = true; if (isOpen() && tab === "add") render();
  const r = await call("/friends/search?q=&offset=" + browse.next); browse.loading = false;
  if (r.ok) { browse.rows = browse.rows.concat(r.j.rows); browse.more = !!r.j.more; browse.next = r.j.next; } else browse.more = false;
  if (isOpen() && tab === "add") render();
}
function addBtn(id, r) {
  return r === "friend" ? `<small>✓ Friends</small>` : r === "sent" ? `<button data-a="decline" data-id="${esc(id)}">Sent · Cancel</button>` : r === "incoming" ? `<button class="ok" data-a="accept" data-id="${esc(id)}">Accept</button>` : `<button class="ok" data-a="add" data-id="${esc(id)}">➕ Add</button>`;
}

/* ---------- render ---------- */
const TABS = [["friends", "Friends"], ["games", "Games"], ["board", "Board"], ["add", "➕ Add"]];
function render() {
  const tb = $("frt"), body = $("frbody");
  if (!logged()) { tb.innerHTML = ""; body.innerHTML = `<p class="small">Log in to add friends and play games with them.</p><button class="big" data-a="login">👤 Log in</button>`; return; }
  const nGames = myTurnCount();
  const t = gview ? "" : TABS.map(([k, n]) => `<button class="${k === tab ? "on" : ""}" data-a="tab" data-k="${k}">${n}${k === "games" && nGames ? ` <i class="frdot">${nGames}</i>` : k === "friends" && FR.incoming.length ? ` <i class="frdot">${FR.incoming.length}</i>` : ""}</button>`).join("");
  if (tb.dataset.h !== t) { tb.dataset.h = t; tb.innerHTML = t; }
  if (gview) { setBody(gameHTML(gameById(gview))); return; }
  if (tab === "add") { if (!$("frq")) { body.innerHTML = addTab(); body.dataset.h = "add"; } else $("frres").innerHTML = searchHTML(); return; }
  setBody(tab === "friends" ? friendsTab() : tab === "games" ? gamesTab() : boardTab());
}
function setBody(h) { const b = $("frbody"); if (b.dataset.h !== h) { const y = b.scrollTop; b.dataset.h = h; b.innerHTML = h; b.scrollTop = y; } }

/* ---------- actions ---------- */
async function loadBoard() { const k = boardKey, r = await call("/friends/board?board=" + k); if (r.ok) { const me = (A().meId && A().meId()) || null; FR.board = { key: k, rows: r.j.rows.map(x => ({ ...x, me: x.id === me })) }; if (isOpen() && tab === "board") render(); } }
let sq = 0;
async function doSearch() {
  const q = searchQ.trim(), my = ++sq; if (q.length < 2) { searchRes = null; render(); return; }
  const r = await call("/friends/search?q=" + encodeURIComponent(q)); if (my !== sq) return;
  searchRes = r.ok ? r.j.rows : []; render();
}
async function act(a, id, el) {
  msg = "";
  if (a === "add") { const r = await post("/friends/add", { id }); if (!r.ok) toast(r.j.error || "Couldn’t send that request."); else toast(r.j.rel === "friend" ? "👥 You’re friends now!" : "👥 Friend request sent."); await loadFriends(); }
  else if (a === "accept") { const r = await post("/friends/accept", { id }); toast(r.ok ? "👥 Friend added!" : (r.j.error || "That request is gone.")); await loadFriends(); }
  else if (a === "decline") { await post("/friends/decline", { id }); await loadFriends(); }
  else if (a === "rm") { if (armed !== "x" + id) { armed = "x" + id; setTimeout(() => { if (armed === "x" + id) { armed = ""; render(); } }, 3000); render(); return; } armed = ""; await post("/friends/remove", { id }); await loadFriends(); await loadGames(); }
  badge(); render(); if (searchRes) { const q = searchQ; if (q.trim().length >= 2 && tab === "add") doSearch(); }
  if (window.BACAcct && BACAcct.refreshProfile) BACAcct.refreshProfile();
}
async function newGame(fid, game) {
  ckSel = null; bgSel = null; const body = { friend: fid, game };
  if (wsel.v[0] === "t") body.wager = { k: "t", amt: Number(wsel.v.slice(1)) };
  else if (wsel.v[0] === "c") {
    const vals = [...document.querySelectorAll(".frwc")].map(e => e.value.split("|")); if (!vals.length || !vals[0][0]) { toast("Pick a spare card to wager first."); return; }
    if (vals.some(v => v[1] !== vals[0][1])) { toast("Use all foil or all normal cards."); return; }
    body.wager = { k: "c", cards: vals.map(v => v[0]), f: vals[0][1] === "1" ? 1 : 0 };
  }
  const r = await post("/fgames/new", body); if (!r.ok) { toast(r.j.error || "Couldn’t start that game."); return; }
  await loadGames(); pick = null; gview = r.j.id; msg = ""; badge(); render(); schedule();
}
async function sendMove(m) {
  const g = gameById(gview); if (!g || busy || !g.mine) return; busy = true; msg = "";
  const r = await post("/fgames/move", { id: g.id, rev: g.rev, move: m });
  busy = false;
  if (r.j && r.j.game) { FR.games = FR.games.map(x => (x.id === g.id ? r.j.game : x)); if (!r.ok && r.status === 409) msg = r.j.error; }
  else if (!r.ok) msg = r.j.error || "Couldn’t send that move. Check your connection.";
  if (r.ok && r.j.game.status === "done") await loadGames();
  badge(); render(); schedule();
}
async function drawAct(act) {
  const g = gameById(gview); if (!g) return;
  const r = await post("/fgames/draw", { id: g.id, act });
  if (r.j && r.j.game) FR.games = FR.games.map(x => (x.id === g.id ? r.j.game : x)); if (!r.ok) msg = (r.j && r.j.error) || "Couldn’t do that. Check your connection."; else msg = "";
  await loadGames(); badge(); render();
}
async function wagerCall(act, id) {
  const g = gameById(Number(id)) || gameById(gview); if (!g) return;
  const cards = act === "accept" ? [...document.querySelectorAll(".frwa")].map(e => e.value) : undefined;
  const r = await post("/fgames/wager", { id: g.id, act, cards });
  if (r.j && r.j.game) FR.games = FR.games.map(x => (x.id === g.id ? r.j.game : x)); if (!r.ok) msg = (r.j && r.j.error) || "Couldn’t do that. Check your connection."; else msg = "";
  if (window.BAC_CARDS && BAC_CARDS.reload) BAC_CARDS.reload();
  await loadGames(); badge(); render();
}
async function resign() {
  const g = gameById(gview); if (!g) return;
  if (armed !== "r" + g.id) { armed = "r" + g.id; setTimeout(() => { if (armed === "r" + g.id) { armed = ""; render(); } }, 3000); render(); return; }
  armed = ""; const r = await post("/fgames/resign", { id: g.id });
  if (r.j && r.j.game) FR.games = FR.games.map(x => (x.id === g.id ? r.j.game : x)); await loadGames(); badge(); render();
}

P.addEventListener("click", async e => {
  const pr = e.target.closest("[data-prof]"); if (pr) { e.preventDefault(); if (A().openProfile) A().openProfile(pr.dataset.prof); return; }
  const mv = e.target.closest("[data-m]"); if (mv && gview) { sendMove(Number(mv.dataset.m)); return; }
  const bgb = e.target.closest("[data-bg]"); if (bgb && gview) {                    // bacgammon: tap a checker (or the bar), then tap where it goes
    const g = gameById(gview); if (!g || !g.mine) return;
    const me = g.me, bar = me === 0 ? 24 : -1, off = me === 0 ? -1 : 24, v = bgb.dataset.bg, sq = v === "bar" ? bar : v === "off" ? off : Number(v), hs = bgHints(g);
    if (bgSel !== null && hs.some(x => x[0] === bgSel && x[1] === sq)) { const m = bgCode(bgSel, sq); bgSel = null; sendMove(m); }
    else { bgSel = hs.some(x => x[0] === sq) && bgSel !== sq ? sq : null; render(); }
    return;
  }
  const kk = e.target.closest("[data-ck]"); if (kk && gview) {                      // checkers: tap a piece, then tap where it goes
    const sq = Number(kk.dataset.ck), g = gameById(gview); if (!g || !g.mine) return;
    const hs = BACFG.hint(g.state, g.me);
    if (ckSel !== null && hs.includes(ckSel * 64 + sq)) { const m = ckSel * 64 + sq; ckSel = null; sendMove(m); }
    else { ckSel = hs.some(m => m >> 6 === sq) ? sq : null; render(); }
    return;
  }
  const cp = e.target.closest("[data-chp]"); if (cp && gview) {                     // chess: pick what a pawn turns into
    const g = gameById(gview); if (g && g.mine && chPromo) { if (cp.dataset.chp === "x") { chPromo = null; chSel = null; render(); } else { const m = chPromo + Number(cp.dataset.chp) * 4096; chPromo = null; chSel = null; sendMove(m); } }
    return;
  }
  const ch = e.target.closest("[data-ch]"); if (ch && gview) {                      // chess: tap a piece, then tap where it goes
    const sq = Number(ch.dataset.ch), g = gameById(gview); if (!g || !g.mine) return;
    const hs = BACFG.hint(g.state, g.me);
    if (chSel !== null && hs.includes(chSel * 64 + sq)) {
      if (BACFG.needsPromo(g.state, g.me, chSel, sq)) { chPromo = chSel * 64 + sq; render(); }
      else { const m = chSel * 64 + sq; chSel = null; sendMove(m); }
    } else { chPromo = null; chSel = hs.some(m => m >> 6 === sq) && chSel !== sq ? sq : null; render(); }
    return;
  }
  const b = e.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a, id = b.dataset.id;
  if (a === "login") { P.classList.remove("show"); $("acct-open").click(); }
  else if (a === "tab") { tab = b.dataset.k; if ($("frbody")) $("frbody").dataset.h = ""; if (tab === "board") { loadBoard(); } if (tab === "add") loadBrowse(true); if (tab === "friends") loadFriends().then(render); render(); }
  else if (a === "gift") sendGift(id, b);
  else if (a === "chpick") { chpick = chpick === id ? null : id; render(); }
  else if (a === "chnew") { chpick = null; const r = await post("/challenges/new", { to: id, stat: b.dataset.g }); toast(r.ok ? "⚔️ Challenge sent!" : "⚔️ " + (r.j.error || "Couldn’t send that.")); await loadFriends(); render(); }
  else if (a === "chyes" || a === "chno") { const r = await post("/challenges/respond", { id: Number(id), accept: a === "chyes" }); if (a === "chyes" && !r.ok) toast("⚔️ " + (r.j.error || "That challenge is gone.")); await loadFriends(); render(); }
  else if (a === "gclaim") claimGifts(b);
  else if (a === "more") loadBrowse();
  else if (a === "back") { gview = null; msg = ""; armed = ""; $("frbody").dataset.h = ""; render(); }
  else if (a === "open") { gview = Number(id); msg = ""; render(); schedule(); }
  else if (a === "play") { pick = pick === id ? null : id; render(); }
  else if (a === "new") newGame(id, b.dataset.g);
  else if (a === "bk") { boardKey = b.dataset.k; FR.board = null; render(); loadBoard(); }
  else if (a === "resign") resign();
  else if (a === "wacc") wagerCall("accept", id);
  else if (a === "wdec") wagerCall("decline", id);
  else if (a === "wcan") wagerCall("cancel", id);
  else if (a === "drawoffer") drawAct("offer");
  else if (a === "drawyes") drawAct("accept");
  else if (a === "drawno") drawAct("decline");
  else if (a === "rematch") { const g = gameById(gview); if (g) newGame(g.opp.id, g.game); }
  else act(a, id, b);
});
P.addEventListener("change", e => { if (e.target.id === "frwk") { wsel.v = e.target.value; if (wsel.v[0] === "c" && window.BAC_CARDS && BAC_CARDS.load) BAC_CARDS.load(); render(); } else if (e.target.classList.contains("frwc")) wsel.cards = [...document.querySelectorAll(".frwc")].map(x => x.value); else if (e.target.id === "frwm") { const g = gameById(gview); if (g) { wmode[g.id] = Number(e.target.value); render(); } } });
P.addEventListener("input", e => { if (e.target.id === "frq") { searchQ = e.target.value; searchRes = null; clearTimeout(doSearch.t); doSearch.t = setTimeout(doSearch, 350); if (searchQ.trim().length < 2) render(); else $("frres").innerHTML = searchHTML(); } });
$("frbody").addEventListener("scroll", () => { const b = $("frbody"); if (tab === "add" && !gview && searchQ.trim().length < 2 && b.scrollTop + b.clientHeight > b.scrollHeight - 80) loadBrowse(); });
function open(opts = {}) {
  P.classList.add("show"); btn.classList.add("on");
  if (opts.tab) { tab = opts.tab; gview = null; $("frbody").dataset.h = ""; if (tab === "add") loadBrowse(true); }
  if (opts.pick) { pick = opts.pick; tab = "friends"; gview = null; }
  render(); refresh(true).then(() => { if (tab === "board") loadBoard(); }); schedule();
}
function close() { P.classList.remove("show"); btn.classList.remove("on"); schedule(); }
btn.onclick = () => (isOpen() ? close() : open());
$("frx").onclick = close;
document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen() && !document.querySelector(".tree.show,.modal.show")) close(); });

/* ---------- used by the profile page in account.js ---------- */
window.BACFriends = {
  rel,
  remove: async id => { await post("/friends/remove", { id }); await loadFriends(); await loadGames(); badge(); if (isOpen()) render(); },
  ensure: async force => { if (!logged()) return; if (force || !FR.frAt || Date.now() - FR.frAt > 15e3) { await loadFriends(); badge(); } },
  add: async id => { const r = await post("/friends/add", { id }); if (r.ok) { await loadFriends(); badge(); if (isOpen()) render(); } return r; },
  accept: async id => { const r = await post("/friends/accept", { id }); await loadFriends(); badge(); if (isOpen()) render(); return r; },
  cancel: async id => { await post("/friends/decline", { id }); await loadFriends(); badge(); if (isOpen()) render(); },
  play: id => { const lb = $("lbd"); if (lb) lb.classList.remove("show"); open({ pick: id }); },
  open,
};

refresh(true).then(schedule);
let wasLogged = logged();
setInterval(() => { const n = logged(); if (n !== wasLogged) { wasLogged = n; FR.primed = false; FR.frAt = 0; gview = null; pick = null; refresh(true).then(schedule); } }, 2000);   // noticed a login or logout
})();
