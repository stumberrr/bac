/* ==========================================================================
   poly/ui.js  |  BACopoly: small helpers, the board, property cards, and the words for every event
   ========================================================================== */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => "₵" + Math.round(Number(n) || 0).toLocaleString("en-US");
const CAL = POLY.CALLERS, SQ = POLY.SQ, GROUPS = POLY.GROUPS;
const LEVELS = ["Bots: Lurker (easy)", "Lurker", "Regular", "Committed"];
const BOTLV = ["", "Lurker (easy)", "Regular", "Committed (hard)"];

function toast(msg, ms) { const t = $("toast"); t.innerHTML = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), ms || 2600); }
function banner(html, ms) { const b = document.createElement("div"); b.className = "banner"; b.innerHTML = html; document.body.appendChild(b); setTimeout(() => b.remove(), ms || 2700); }
let modalLock = false, modalKind = "";
function modal(html, o = {}) {
  const m = $("modal"), box = $("mbox"); box.className = "box" + (o.wide ? " wide" : ""); modalLock = !!o.lock; modalKind = o.kind || "";
  box.innerHTML = (o.lock ? "" : '<button class="x" data-x="1" aria-label="Close">✕</button>') + html; m.classList.add("show"); return box;
}
function closeModal(kind) { if (kind && modalKind !== kind) return; $("modal").classList.remove("show"); $("mbox").innerHTML = ""; modalKind = ""; modalLock = false; }
const modalOpen = kind => $("modal").classList.contains("show") && (!kind || modalKind === kind);
document.addEventListener("click", e => { if (e.target.closest("[data-x]")) { closeModal(); Sfx.play("click"); } });
$("modal").addEventListener("click", e => { if (e.target.id === "modal" && !modalLock) closeModal(); });
addEventListener("keydown", e => { if (e.key === "Escape" && modalOpen() && !modalLock) closeModal(); });

// a caller's picture: PNG first, then the SVG placeholder, then plain letters (same files as Keep the Call Alive)
function av(c, cls) {
  const k = CAL[c] || CAL[0], ini = k[0].replace(/[^A-Za-z0-9]/g, "").slice(0, 2);
  return `<span class="av ${cls || ""}" style="background:${k[2]}">${esc(ini)}<img src="img/callers/${k[1]}.png" alt="" loading="lazy" onerror="if(!this.dataset.s){this.dataset.s=1;this.src='img/callers/${k[1]}.svg'}else this.remove()"></span>`;
}
// a square's picture (poly/sq/<im>.png, or a full path), or its emoji if the picture is missing
function pic(q, cls) {
  if (!q.im) return `<span class="pic em ${cls || ""}">${q.e || "?"}</span>`;
  const src = q.im.includes("/") ? q.im : `poly/sq/${q.im}.png`;
  return `<span class="pic ${cls || ""}" data-e="${esc(q.e || "?")}"><img src="${src}" alt="" loading="lazy" onerror="const p=this.parentNode;p.classList.add('em');p.textContent=p.dataset.e"></span>`;
}
// a BAC video's thumbnail (poly/sq/bac-<n>.png, 16:9), or the 📼 emoji if it's missing
function thumb(q, cls) { return `<span class="thumb ${cls || ""}"><img src="poly/sq/bac-${q.v}.png" alt="" loading="lazy" onerror="this.parentNode.classList.add('em');this.replaceWith('📼')"></span>`; }
// Timrek's face on a sunny badge (img/timrek-head.png; the badge colors are in poly.css .timf). Full body: img/timrek.png
const TIMF = '<i class="timf" role="img" aria-label="Timrek"></i>';
const emoHTML = i => (/Timrek/.test(POLY.EMOTES[i] || "") ? TIMF + " " : "") + esc(POLY.EMOTES[i] || "");   // quick-chat lines
let VIEWER = -1;   // the player looking at the screen: the words say "you" for them
const PCOL = i => POLY.COLORS[((i | 0) % POLY.COLORS.length + POLY.COLORS.length) % POLY.COLORS.length];   // each seat has its own color (seat 1 red, 2 blue, ...)
const pname = (st, i, cap) => (!st.pl[i] ? "?" : `<b style="color:${PCOL(i)}">${i === VIEWER ? (cap === false ? "you" : "You") : esc(st.pl[i].n)}</b>`);
const pposs = (st, i, cap) => (!st.pl[i] ? "?" : i === VIEWER ? `<b style="color:${PCOL(i)}">${cap === false ? "your" : "Your"}</b>` : pname(st, i) + "’s");
const isAre = i => (i === VIEWER ? "are" : "is");
const sqName = i => esc(SQ[i].n);
const SHORT = { "Donovan’s MineCon Cape": "MineCon Cape", "Brandon’s Pet Alien": "Pet Alien", "The Harpy Express": "Harpy Express", "Baked Zebra Bread": "Zebra Bread", "Peter from the Theatre": "Peter", "Samuel Seabury": "Samuel" };
const short = n => SHORT[n] || n;

/* ---------- colors that change as the game goes on ----------
   The same four gradients as Keep the Call Alive's logo (call days 0, 100, 200 and 300+). In a game, each quarter of the rounds moves
   to the next one (a classic game moves every 10 rounds). The menus and the hub use all four at once. */
const STAGES = [
  { g: ["#000000", "#3533CD", "#D9FFFF"], t: "#8f8dff, #d9ffff", msg: "" },
  { g: ["#224AA8", "#B56FDC", "#A7D8FF"], t: "#7fa6ff, #d7a6f0, #a7d8ff", msg: "📅 Day 100! The call is getting serious." },
  { g: ["#6815BB", "#F42400", "#FFBD59"], t: "#b46cff, #ff5a3c, #ffbd59", msg: "📅 Day 200! Things are heating up." },
  { g: ["#60FFEC", "#E077FF", "#FAE46C"], t: "#60ffec, #e077ff, #fae46c", msg: "📅 Day 300! The final stretch." },
];
const Theme = {
  k: 0,
  set(k) {
    const s = STAGES[k] || STAGES[0], r = document.documentElement.style; this.k = STAGES[k] ? k : 0;
    r.setProperty("--g1", s.g[0]); r.setProperty("--g2", s.g[1]); r.setProperty("--gt", s.g[2]); r.setProperty("--tg", `linear-gradient(90deg, ${s.t})`);
    document.body.dataset.stage = this.k;
  },
};
// the rules of a game as a short list (lobby, in-game menu)
function rulesList(s, online) {
  return [{ quick: "Quick (20 rounds)", std: "40 rounds", long: "Long (80 rounds)", classic: "No round limit (until one is left)" }[s.len] || (s.rounds ? s.rounds + " rounds" : "until one is left"),
    money(s.cash) + " each", online && s.timer ? s.timer + " s per move" : "", online && s.pub !== undefined ? (s.pub ? "public" : "private") : "", s.deal ? s.deal + " dealt properties each" : "",
    s.auction ? (s.bidMode === "open" ? "open auctions" : "sealed-bid auctions") + "" : "no auctions", s.aucMort ? "mortgage to buy or bid" : "", s.timrek ? "Timrek" : "no Timrek", s.bagels ? "bagels" : "no bagels", s.jackpot ? "BAC jar" : "", s.go === "classic" ? "₵200 for passing Welcome In!" : s.go === "double" ? "₵400 for landing on Welcome In!" : s.goDouble ? "double Welcome In!" : "",
    s.jailRent === 0 ? "no rent while in WAC" : "", s.firstLap ? "first lap: no buying" : "", s.evenBuild === 0 ? "upgrade in any order" : "", s.doubles3 === 0 ? "3 doubles are safe" : "", s.toBank ? "bankruptcy goes to the bank" : "",
    s.bets ? "⚔️ bets" : "", s.mini ? "🎮 minigames every " + s.mini + " rounds" : "", s.chaos ? (s.chaos === 2 ? "🌀 chaos every round" : s.chaosEvery ? "🌀 chaos every " + s.chaosEvery + " rounds" : "🌀 chaos events") : "", s.items ? "🎁 items" : "", s.speed ? "the BAC die" : "",
    s.ot ? "overtime from round " + s.ot : "", s.shortage ? "housing shortage" : "", s.aucAll ? "everything goes to auction" : "", s.underdog ? "comeback bonus" : "", s.homeBonus ? "welcome-home bonus" : "", s.snake ? "snake eyes pay" : "",
    s.runin ? "PVPHQ run-ins" : "", s.jackpot && s.jarSeed ? money(s.jarSeed) + " in the jar" : "", s.tax === "pct" ? "taxes by worth" : "", s.bail && s.bail !== 50 ? money(s.bail) + " bail" : "", s.timrek && s.timLvl === 0 ? "chill Timrek" : s.timrek && s.timLvl === 2 ? "terrible Timrek" : "",
    s.bagels && s.bagelRate === 0 ? "few bagels" : s.bagels && s.bagelRate === 2 ? "lots of bagels" : ""].filter(Boolean);
}

/* ---------- the board ----------
   .bwrap (the square) > #cam (what the camera zooms) > .board (40 squares + the middle) and #toks (the pieces). */
const Board = (() => {
  const U = 12.2;   // grid units across: 1.6 + 9 + 1.6
  const at = i => {   // row/column (1-11) and which side of the board a square is on
    if (i === 0) return { r: 11, c: 11, s: "corner" }; if (i < 10) return { r: 11, c: 11 - i, s: "b" };
    if (i === 10) return { r: 11, c: 1, s: "corner" }; if (i < 20) return { r: 21 - i, c: 1, s: "l" };
    if (i === 20) return { r: 1, c: 1, s: "corner" }; if (i < 30) return { r: 1, c: i - 19, s: "t" };
    if (i === 30) return { r: 1, c: 11, s: "corner" }; return { r: i - 29, c: 11, s: "r" };
  };
  const mid = k => (k === 1 ? 0.8 : k === 11 ? U - 0.8 : 1.6 + (k - 2) + 0.5) / U * 100;   // center of a row/column in %
  const ICON = { go: "👋", gc: "📅", rng: "🎲", tax: "🥄", jail: "⛓️", afk: "📞", gojail: "📵", rr: "📼" };
  function cellHTML(i) {
    const q = SQ[i], p = at(i), own = POLY.OWN.includes(i);
    let inner;
    if (q.t === "p") inner = `<div class="band" style="--gc:${GROUPS[q.g].col}"></div><div class="in">${pic(q)}<span class="nm">${esc(short(q.n))}</span><span class="pr">₵${q.price}</span></div>`;
    else if (q.t === "ut") inner = `<div class="in">${pic(q)}<span class="nm">${esc(q.n)}</span><span class="pr">₵${q.price}</span></div>`;
    else if (q.t === "rr") inner = `<div class="in">${thumb(q)}<span class="nm">${esc(q.n)}</span><span class="pr">₵${q.price}</span></div>`;
    else if (q.t === "tax") inner = `<div class="in"><span class="ic">${i === 38 ? "✨" : "🥄"}</span><span class="nm">${esc(q.n)}</span><span class="pr">₵${q.amt}</span></div>`;
    else if (p.s === "corner") inner = `<div class="in">${q.im ? pic(q, "md") : q.c !== undefined ? av(q.c, "md") : `<span class="ic">${ICON[q.t]}</span>`}<span class="nm">${esc(q.n)}</span></div>`;
    else inner = `<div class="in"><span class="ic">${ICON[q.t] || "?"}</span><span class="nm">${esc(q.n)}</span></div>`;
    return `<div class="cell ${p.s === "corner" ? "corner" : p.s} ${q.t}" id="c${i}" data-sq="${i}" style="grid-row:${p.r};grid-column:${p.c}" title="${esc(q.n)}">${inner}${own ? '<div class="ownb" hidden></div><div class="lv"></div><div class="sale">for sale</div>' : ""}</div>`;
  }
  function build(host) {
    host.innerHTML = `<div class="cam" id="cam"><div class="board" id="board">${SQ.map((q, i) => cellHTML(i)).join("")}<div class="center" id="center"></div></div><div class="toks" id="toks"></div></div>`;
  }
  // houses: one per upgrade, and a crown when it's maxed out
  const houses = l => (l === 5 ? '<i class="crown"></i>' : '<i class="h"></i>'.repeat(l));
  function draw(st, hl) {
    if (!$("board")) return;
    for (let i = 0; i < 40; i++) {
      const el = $("c" + i), q = SQ[i]; if (!el) continue;
      if (POLY.OWN.includes(i)) {
        const o = st.own[i], ob = el.querySelector(".ownb"), pr = el.querySelector(".pr");
        if (o >= 0) {
          el.style.setProperty("--oc", PCOL(o));
          if (ob.dataset.o !== String(o)) { ob.dataset.o = o; ob.innerHTML = `<img src="img/callers/${CAL[st.pl[o].tok][1]}.png" alt="" onerror="if(!this.dataset.s){this.dataset.s=1;this.src='img/callers/${CAL[st.pl[o].tok][1]}.svg'}">`; }
          ob.hidden = false; ob.title = st.pl[o].n;
        } else { ob.hidden = true; ob.dataset.o = ""; }
        el.classList.toggle("owned", o >= 0); el.classList.toggle("mine", o >= 0 && o === VIEWER);
        el.classList.toggle("mort", !!st.mort[i]);
        if (pr) { const txt = o < 0 ? "₵" + q.price : st.mort[i] ? "mortgaged" : q.t === "ut" ? (POLY.UT.every(x => st.own[x] === o) ? "10×" : "4×") + " dice" : "rent ₵" + POLY.rentOf(st, i, 7); if (pr.textContent !== txt) pr.textContent = txt; }
        const l = st.lvl[i], lv = el.querySelector(".lv"), want = houses(l);
        if (lv.innerHTML !== want) { lv.innerHTML = want; lv.dataset.l = l; }
        el.title = q.n + (o >= 0 ? " · owned by " + st.pl[o].n : " · for sale ₵" + q.price) + (q.u && l ? " · " + q.u[l - 1] : "");
      }
      // bagels use the same pictures as Keep the Call Alive (img/golden-bagel, wrath-bagel = Timrek's counterfeit, winter-bagel)
      const b = st.bagel && st.bagel.sq === i ? st.bagel.k : "";
      let bg = el.querySelector(".bgl");
      if (b && (!bg || bg.dataset.k !== b)) {
        if (bg) bg.remove(); const src = { gold: "golden-bagel", red: "wrath-bagel", ice: "winter-bagel" }[b];
        bg = document.createElement("span"); bg.className = "bgl " + b; bg.dataset.k = b;
        bg.innerHTML = `<img src="img/${src}.png" alt="" onerror="if(!this.dataset.s){this.dataset.s=1;this.src='img/${src}.svg'}else{this.replaceWith('🥯')}">`; el.appendChild(bg);
      } else if (!b && bg) bg.remove();
      const dr = (st.drops || []).find(d => d.sq === i), dk = dr ? dr.k : ""; let dg = el.querySelector(".drp");
      if (dk && (!dg || dg.dataset.k !== dk)) {
        if (dg) dg.remove(); dg = document.createElement("span"); dg.className = "drp " + dk; dg.dataset.k = dk;
        dg.innerHTML = dk === "box" ? '<i class="mbox">🎁</i>' : `<img src="img/golden-bagel.png" alt="" onerror="this.replaceWith('🥯')">`; el.appendChild(dg);
      } else if (!dk && dg) dg.remove();
      el.classList.toggle("staked", !!(st.stk && st.stk[i]));
      if (i === 20) {   // the BAC jar: how much is in it, right on the square
        let jar = el.querySelector(".jar");
        if (st.set.jackpot) { if (!jar) { jar = document.createElement("span"); jar.className = "jar"; el.appendChild(jar); } const t = money(st.pot || 0); if (jar.textContent !== t) { jar.textContent = t; jar.classList.remove("bump"); void jar.offsetWidth; jar.classList.add("bump"); } jar.title = "The BAC jar: land on Back And Committed to take it all"; }
        else if (jar) jar.remove();
      }
      const tm = !!(st.tim && st.tim.sq === i); let tk = el.querySelector(".timk");
      if (tm && !tk) { tk = document.createElement("i"); tk.className = "timk timf"; tk.setAttribute("role", "img"); tk.setAttribute("aria-label", "Timrek is here"); el.appendChild(tk); } else if (!tm && tk) tk.remove();
      el.classList.toggle("timh", tm);
      el.classList.toggle("hl", i === hl);
    }
  }
  // tokens: pos[i] = the square each player's piece is drawn on (it lags behind the real state while moves animate).
  // Each piece is a little standee: the player's picture on a coin with a shadow under it, so it looks like it stands on the board.
  function tokens(st, pos, cur) {
    const host = $("toks"); if (!host) return;
    if (host.children.length !== st.pl.length) host.innerHTML = st.pl.map((p, i) => `<div class="tok" id="t${i}" style="--tc:${PCOL(i)}"><i class="sh"></i><div class="fig"><img src="img/callers/${CAL[p.tok][1]}.png" alt="" onerror="if(!this.dataset.s){this.dataset.s=1;this.src='img/callers/${CAL[p.tok][1]}.svg'}"></div><b class="stp" hidden></b></div>`).join("");
    const groups = {};
    st.pl.forEach((p, i) => { if (p.out) return; const k = pos[i] === 10 ? (p.jail ? "J" : "V") : pos[i]; (groups[k] = groups[k] || []).push(i); });
    const OFF = [[0, 0], [-0.28, -0.25], [0.28, -0.25], [-0.28, 0.25], [0.28, 0.25], [0, -0.42]];
    st.pl.forEach((p, i) => {
      const el = $("t" + i); if (!el) return;
      el.classList.toggle("out", !!p.out); el.classList.toggle("cur", i === cur); el.classList.toggle("me", i === VIEWER);
      if (p.out) return;
      const sq = pos[i], a = at(sq); let x = mid(a.c), y = mid(a.r);
      const key = sq === 10 ? (p.jail ? "J" : "V") : sq, g = groups[key] || [i], k = g.indexOf(i), n = g.length;
      const cw = (a.s === "corner" ? 1.6 : 1) / U * 100;
      if (sq === 10) { if (p.jail) { x += cw * 0.18; y -= cw * 0.18; } else { x -= cw * 0.25; y += cw * 0.25; } }
      else if (a.s === "corner") y -= cw * 0.14;   // leave the corner's name readable under the pieces
      const o = n === 1 ? [0, 0] : OFF[(k + 1) % OFF.length], sc = sq === 10 ? 0.45 : a.s === "corner" ? 0.9 : 1;
      x += o[0] * cw * sc * (a.s === "l" || a.s === "r" ? 1.4 : 1); y += o[1] * cw * sc * (a.s === "b" || a.s === "t" ? 1.4 : 1);
      el.style.left = x + "%"; el.style.top = y + "%"; el.style.zIndex = Math.round(y * 10) + (i === cur ? 2000 : 0);   // lower pieces stand in front
    });
  }
  function hop(i) { const el = $("t" + i); if (!el) return; el.classList.remove("hop"); void el.offsetWidth; el.classList.add("hop"); }
  function steps(i, n) { const el = $("t" + i); if (!el) return; const b = el.querySelector(".stp"); if (!b) return; b.hidden = !n; b.textContent = n || ""; }
  function xy(sq) { const a = at(sq); return [mid(a.c), mid(a.r)]; }
  function floatText(sq, text, good) {
    const host = $("toks"); if (!host) return; const [x, y] = xy(sq), f = document.createElement("div");
    f.className = "fl " + (good ? "g" : "r"); f.textContent = text; f.style.left = x + "%"; f.style.top = (y - 3) + "%"; host.appendChild(f); setTimeout(() => f.remove(), 1700);
  }
  function flash(sq, color) { const el = $("c" + sq); if (!el) return; el.style.setProperty("--fc", color || "#fff8"); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
  function mark(sqs, cls) { document.querySelectorAll(".cell." + cls).forEach(c => c.classList.remove(cls)); (sqs || []).forEach(sq => { const c = $("c" + sq); if (c) c.classList.add(cls); }); }
  return { build, draw, tokens, at, floatText, flash, xy, hop, steps, mark, houses };
})();

/* ---------- property cards ---------- */
function rentRows(st, sq) {
  const q = SQ[sq];
  if (q.t === "p") {
    const ups = q.u, l = st ? st.lvl[sq] : -1, full = st && st.own[sq] >= 0 && POLY.groupFull(st.own, q.g, st.own[sq]);
    return `<tr class="${l === 0 && !full ? "on" : ""}"><td>Rent</td><td>${money(q.rent[0])}</td></tr><tr class="${l === 0 && full ? "on" : ""}"><td>Rent with the whole set</td><td>${money(q.rent[0] * 2)}</td></tr>` +
      ups.map((u, k) => `<tr class="up ${l === k + 1 ? "on" : ""} ${l > k ? "built" : ""}"><td><span class="hs">${Board.houses(k + 1)}</span><b>${esc(u)}</b></td><td>${money(q.rent[k + 1])}</td></tr>`).join("");
  }
  if (q.t === "rr") { const n = st && st.own[sq] >= 0 ? POLY.RR.filter(x => st.own[x] === st.own[sq]).length : 0; return [1, 2, 3, 4].map(k => `<tr class="${n === k ? "on" : ""}"><td>If the owner has ${k} BAC video${k > 1 ? "s" : ""}</td><td>${money([0, 25, 50, 100, 200][k])}</td></tr>`).join(""); }
  if (q.t === "ut") { const both = st && st.own[sq] >= 0 && POLY.UT.every(x => st.own[x] === st.own[sq]); return `<tr class="${st && st.own[sq] >= 0 && !both ? "on" : ""}"><td>If the owner has 1 SMP</td><td>4 × the dice</td></tr><tr class="${both ? "on" : ""}"><td>If the owner has both SMPs</td><td>10 × the dice</td></tr>`; }
  return "";
}
function propCard(st, sq) {
  const q = SQ[sq], o = st ? st.own[sq] : -1;
  if (!POLY.OWN.includes(sq)) {
    const ic = { go: "👋", gc: "📅", rng: "🎲", tax: sq === 38 ? "✨" : "🥄", jail: "⛓️", afk: "📞", gojail: "📵" }[q.t];
    const what = { gc: "Draw a Call Milestones card: big moments from the call. Some pay you, some cost you, some move you.", rng: "Draw an RNGdle card. Pure luck: jump around the board, collect, pay, or get a BAC Invite card." }[q.t] || q.d || "";
    const art = q.im ? `<div class="row">${pic(q, "md")}${q.sn ? `<span class="muted small">${esc(q.sn)}</span>` : ""}</div>` : q.c !== undefined ? `<div class="row">${av(q.c, "md")}<span class="muted small">${esc(CAL[q.c][0])}</span></div>` : "";
    const extra = !st ? "" : q.t === "afk" && st.set.jackpot ? `<p class="small warn-t" style="margin:0">BAC jar: ${money(st.pot)} (taxes, fines and WAC bail go in; whoever lands here takes it)</p>`
      : q.t === "jail" && st.set.jailRent === 0 ? '<p class="small warn-t" style="margin:0">House rule: no rent is collected while you’re stuck in WAC.</p>' : "";
    return `<div class="pcard"><div class="hd" style="--gc:#cfd6ff;background:#cfd6ff">${ic} ${esc(q.n)}</div><div class="bd">${art}<p style="margin:0">${esc(what)}</p>${extra}</div></div>`;
  }
  const head = q.t === "p" ? `<div class="hd" style="background:${GROUPS[q.g].col}"><small>${esc(GROUPS[q.g].name)} set · ${esc(GROUPS[q.g].title)}</small>${esc(q.n)}</div>`
    : q.t === "rr" ? `<div class="hd" style="background:#d9ffff"><small>BAC video</small>${esc(q.n)}</div>` : `<div class="hd" style="background:#ffe9a8"><small>Utility · Minecraft SMP</small>${esc(q.n)}</div>`;
  const ownerLine = !st ? "" : o >= 0 ? `<div>Owner: ${pname(st, o)}${st.mort[sq] ? ' <span class="bad-t">· mortgaged (no rent)</span>' : ""}</div>` : '<div class="muted">Nobody owns this yet.</div>';
  return `<div class="pcard">${head}<div class="bd">
    <div class="row">${q.t !== "rr" ? pic(q, "lg") : thumb(q, "lg")}<div class="grow" style="flex:1"><div>${esc(q.d || "")}</div><div class="small muted">Price ${money(q.price)} · mortgage ${money(q.price / 2)}${q.t === "p" ? " · upgrade " + money(GROUPS[q.g].house) + " each" : ""}</div></div></div>
    <table>${rentRows(st, sq)}</table>${ownerLine}</div></div>`;
}

/* ---------- the words for each event (log + the line in the middle of the board) ---------- */
function cardText(e) { return POLY.CARDS[e.deck][e.c].t; }
function evText(e, st) {
  const P = i => pname(st, i), p2 = i => pname(st, i, false), PS = i => pposs(st, i), ps2 = i => pposs(st, i, false), S = i => `<b>${sqName(i)}</b>`;
  switch (e.k) {
    case "start": return `🎬 The call begins! ${P(e.p)} ${e.p === VIEWER ? "go" : "goes"} first.`;
    case "round": return `— Round ${e.r} —`;
    case "roll": {
      if (e.x === "aim") return `🎯 ${P(e.p)} aimed for exactly ${e.d[0]}`;
      const two = e.d.length >= 2 ? `${e.d[0]} + ${e.d[1]}` : `${e.d[0]}`, dbl = e.d.length >= 2 && e.d[0] === e.d[1] ? " (doubles!)" : "";
      const third = e.x === "speed" ? ` + the BAC die: ${["", "1", "2", "3", "📞 Mortimer", "📞 Mortimer", "🚂 Harpy Express"][e.d[2]]}` : e.x === "tri" ? ` + ${e.d[2]}` : "";
      return `🎲 ${P(e.p)} rolled ${two}${third}${e.plus ? ` (+${e.plus} 🍔)` : ""}${dbl}${e.x === "lag" ? " (just one die 🐌)" : ""}`;
    }
    case "roll2": return `🎲 ${P(e.p)} rolled ${e.d[0]} + ${e.d[1]} for the bill`;
    case "move": return `➡️ ${P(e.p)} → ${S(e.to)}`;
    case "go": return e.land ? `👋 ${P(e.p)} landed right on Welcome In! <span class="ok-t">+${money(e.amt)}</span>` : `👋 ${P(e.p)} passed Welcome In! <span class="ok-t">+${money(e.amt)}</span>`;
    case "go2": return `👋 Landed right on Welcome In!: <span class="ok-t">+${money(e.amt)}</span> bonus`;
    case "buy": return `🏠 ${P(e.p)} bought ${S(e.sq)} for ${money(e.amt)}`;
    case "pass": return `🙅 ${P(e.p)} passed on ${S(e.sq)}`;
    case "auction": return e.open ? `🔨 ${S(e.sq)} goes to auction: the bidding goes around the table` : `🔨 ${S(e.sq)} goes to a sealed-bid auction`;
    case "bid": return null;
    case "raise": return `🔨 ${P(e.p)} bid${e.p === VIEWER ? "" : "s"} ${money(e.amt)}`;
    case "apass": return e.auto ? null : `🔨 ${P(e.p)} dropped out`;
    case "won": return `🔨 ${P(e.p)} won ${S(e.sq)} for ${money(e.amt)}` + (e.open ? "" : bidList(e.bids, st));
    case "nobid": return `🔨 Nobody bid on ${S(e.sq)}` + (e.open ? "" : bidList(e.bids, st));
    case "pay": {
      if (e.why === "rent") return `💸 ${P(e.p)} paid ${p2(e.to)} <span class="bad-t">${money(e.amt)}</span> rent`;
      if (e.why === "gift") return `🎂 ${P(e.p)} gave ${p2(e.to)} ${money(e.amt)}`;
      if (e.to === -2) return `💸 ${P(e.p)} paid everyone (${money(e.amt)} in total)`;
      if (e.why === "bail") return `🔓 ${P(e.p)} paid ${money(e.amt)} to leave WAC`;
      if (e.why === "tim") return null;
      return `💸 ${P(e.p)} paid <span class="bad-t">${money(e.amt)}</span>${e.why === "tax" ? "" : ""}`;
    }
    case "get": return `💵 ${P(e.p)} collected <span class="ok-t">${money(e.amt)}</span>`;
    case "owe": return `⚠️ ${P(e.p)} ${e.p === VIEWER ? "owe" : "owes"} ${money(e.amt)} and ${e.p === VIEWER ? "have" : "has"} to raise it`;
    case "card": return `${e.deck === "rng" ? "🎲 RNGdle" : "📅 Call Milestones"}: ${esc(cardText(e))}`;
    case "jail": return `📵 ${PS(e.p)} call dropped! ${P(e.p)} ${e.p === VIEWER ? "wake" : "wakes"} up in We Are Committed…`;
    case "free": return `🔓 ${P(e.p)} got out of WAC${e.how === "doubles" ? " by rolling doubles" : e.how === "card" ? " with a BAC Invite" : " (paid " + money(POLY.bailAmt(st)) + ")"}`;
    case "stay": return `⛓️ ${P(e.p)} ${isAre(e.p)} still stuck in WAC…`;
    case "jail3": return `⛓️ Third try for ${p2(e.p)}: pay ${money(POLY.bailAmt(st))} and leave WAC`;
    case "speed": return `⚡ Three doubles in a row! ${PS(e.p)} connection overheated`;
    case "build": return `⬆️ ${P(e.p)} upgraded ${S(e.sq)}: ${esc(SQ[e.sq].u[e.lvl - 1])}${e.lvl === 5 ? " 👑 maxed out!" : ""}`;
    case "sell": return `⬇️ ${P(e.p)} sold an upgrade on ${S(e.sq)}`;
    case "mort": return `🏦 ${P(e.p)} mortgaged ${S(e.sq)} (+${money(e.amt)})`;
    case "unmort": return `🏦 ${P(e.p)} paid off ${S(e.sq)} (${money(e.amt)})`;
    case "set": return `✨ ${P(e.p)} completed <b>${esc(GROUPS[e.g].title)}</b> (the ${esc(GROUPS[e.g].name.toLowerCase())} set)! Rent doubles and upgrades unlock`;
    case "offer": return e.bet ? `⚔️ ${P(e.p)} challenged ${p2(e.to)} to a bet (${BETN[e.bet] || "bet"})` : `🤝 ${P(e.p)} sent ${p2(e.to)} a trade offer`;
    case "trade": return `🤝 Trade done: ${P(e.p)} ⇄ ${p2(e.to)}. ${tradeSummary(st, e.p, e.give, e.get)}`;
    case "reject": return `🙅 ${P(e.to)} turned down ${ps2(e.p)} offer`;
    case "cancel": return `↩️ ${P(e.p)} took back an offer`;
    case "tradebad": return `🤷 That offer from ${p2(e.p)} doesn’t work any more`;
    case "expired": return null;
    case "bagelup": return e.b === "gold" ? `🥯 A golden bagel appeared on ${S(e.sq)}! Land on it to grab it` : e.b === "red" ? `🥯 A red bagel appeared on ${S(e.sq)}… one of Timrek’s counterfeits? Or blessed?` : `❄️ A winter bagel appeared on ${S(e.sq)}. Careful`;
    case "bagel": return e.b === "gold" ? `🥯 ${P(e.p)} grabbed the golden bagel! <span class="ok-t">+${money(e.amt)}</span>` : e.b === "blessed" ? `😇 ${PS(e.p)} red bagel was BLESSED! <span class="ok-t">+${money(e.amt)}</span>` : e.b === "red" ? `🥯 Timrek’s counterfeit bagel! ${P(e.p)} lost <span class="bad-t">${money(e.amt)}</span>` : `❄️ Winter is coming: ${P(e.p)} ${isAre(e.p)} frozen and ${e.p === VIEWER ? "skip" : "skips"} the next turn`;
    case "bagelgone": return `🥯 The bagel on ${S(e.sq)} went stale`;
    case "timup": return `${TIMF} <b>Timrek the Terrible</b> took the host chair at ${S(e.sq)}! It earns ${e.o >= 0 ? p2(e.o) : "its owner"} nothing until someone lands there and beats him.`;
    case "timmeet": return `${TIMF} ${P(e.p)} ran into Timrek at ${S(e.sq)}! Fight him (roll ${e.need} or more for ${money(e.amt)}) or agree to his terms (${money(POLY.timTerms(st))})`;
    case "timbeat": return `🏆 ${P(e.p)} rolled a ${e.d} and beat Timrek the Terrible! The chair is safe. <span class="ok-t">+${money(e.amt)}</span> He’ll be back, and tougher.`;
    case "timwin": return `${TIMF} ${P(e.p)} rolled a ${e.d} (needed ${e.need}). Timrek wins, keeps the chair and charges <span class="bad-t">${money(e.amt)}</span>`;
    case "timpay": return `📜 ${P(e.p)} agreed to Timrek’s terms of service (${money(e.amt)})`;
    case "timleave": return `${TIMF} Timrek got bored waiting at ${S(e.sq)} and left. He’ll be back.`;
    case "timnone": return `${TIMF} Timrek is busy reading the terms of service. Nothing happens.`;
    case "frozen": return e.afk ? `💤 ${P(e.p)} ${isAre(e.p)} AFK and ${e.p === VIEWER ? "skip" : "skips"} this turn` : `❄️ ${P(e.p)} ${isAre(e.p)} frozen and ${e.p === VIEWER ? "skip" : "skips"} this turn`;
    case "skip": return `💤 ${P(e.p)} went AFK and will skip the next turn`;
    case "allget": return `🎉 Everyone collected <span class="ok-t">+${money(e.amt)}</span>`;
    case "lap1": return `🔒 ${P(e.p)} can’t buy ${S(e.sq)} yet (house rule: pass Welcome In! once first)`;
    case "norent": return `⛓️ ${P(e.o)} ${isAre(e.o)} stuck in WAC, so ${p2(e.p)} ${e.p === VIEWER ? "pay" : "pays"} no rent at ${S(e.sq)}`;
    case "pot": return `📞 ${P(e.p)} took the BAC jar: <span class="ok-t">+${money(e.amt)}</span>`;
    case "bankrupt": return e.why === "resign" ? `🏳️ ${P(e.p)} resigned` : `💀 ${P(e.p)} ${isAre(e.p)} out of the call!${e.to >= 0 ? " Everything goes to " + p2(e.to) + "." : e.bank ? " Their properties go back on the market." : ""}`;
    case "win": return e.p >= 0 ? `🏆 ${P(e.p)} ${e.p === VIEWER ? "win" : "wins"} BACopoly!` : "The game is over.";
    case "left": return `🚪 ${P(e.p)} left. A bot is playing ${e.p === VIEWER ? "your" : "their"} seat`;
    case "dealt": return `🃏 ${P(e.p)} ${e.p === VIEWER ? "were" : "was"} dealt ${e.sqs.map(S).join(", ")}`;
    case "turn": return null;
    // 2.0
    case "snake": return `🐍 Snake eyes! ${P(e.p)} rolled double 1s: <span class="ok-t">+${money(e.amt)}</span>`;
    case "triples": return `🎯 TRIPLES on the BAC die! ${P(e.p)} can go to any square`;
    case "buspick": return `🚂 ${P(e.p)} rode the Harpy Express ${Math.abs(e.n)} space${Math.abs(e.n) === 1 ? "" : "s"}`;
    case "warp": return `🎯 ${P(e.p)} jumped to ${S(e.to)}`;
    case "callmv": return `📞 Mortimer calls ${p2(e.p)} on to ${S(e.to)}`;
    case "callnone": return `📞 Mortimer called, but there was nowhere to go`;
    case "again": return `🔁 ${P(e.p)} ${e.p === VIEWER ? "get" : "gets"} another roll`;
    case "home": return `🏠 Welcome home! ${P(e.p)} landed on ${e.p === VIEWER ? "your" : "their"} own ${S(e.sq)}: <span class="ok-t">+${money(e.amt)}</span>`;
    case "runin": return `⚔️ PVPHQ run-in! ${P(e.p)} rolled ${e.d[0]}, ${p2(e.o)} rolled ${e.d[1]}: ${e.w < 0 ? "a tie, nobody pays" : `${p2(e.w)} ${e.w === VIEWER ? "win" : "wins"} <span class="ok-t">${money(e.amt)}</span>`}`;
    case "ironblock": return `🦸 ${PS(e.p)} Ironman Suit blocked <b>${money(e.amt)}</b> rent at ${S(e.sq)}!`;
    case "ironround": return `🦸 Is that Ironman? It’s ${p2(e.p)}! No rent at ${S(e.sq)} (${money(e.amt)} saved)`;
    case "itemget": return `${ITEMS2(e.it).e} ${P(e.p)} got ${ITEMS2(e.it).a} <b>${esc(ITEMS2(e.it).n)}</b>${e.why === "box" ? " from a mystery box" : e.why === "mini" ? " for winning the minigame" : e.why === "card" ? "" : e.why === "gift" ? " from a Mystery Gift" : ""}`;
    case "itemfull": return `🎒 ${PS(e.p)} pockets are full: <span class="ok-t">+${money(e.amt)}</span> instead`;
    case "item": return `${ITEMS2(e.it).e} ${P(e.p)} used <b>${esc(ITEMS2(e.it).n)}</b>${e.t !== null && e.t !== undefined && POLY.ITEMS[e.it] && POLY.ITEMS[e.it].t === "pl" ? " on " + p2(e.t) : e.t !== null && e.t !== undefined && POLY.ITEMS[e.it] && (POLY.ITEMS[e.it].t === "sq" || POLY.ITEMS[e.it].t === "rr") ? ": " + S(e.t) : e.it === "aim" ? ": " + e.t : ""}`;
    case "mirror": return `🪞 ${PS(e.p)} mirror bounced ${ps2(e.o)} ${esc(ITEMS2(e.it).n)} right back!`;
    case "tswap": return `🔀 ${P(e.p)} and ${p2(e.o)} swapped places`;
    case "ufo": return `🛸 Brandon’s pet alien beamed ${p2(e.p)} to ${S(e.to)}`;
    case "magnet": return `🧲 ${P(e.p)} pulled in everything on the board`;
    case "dropup": return e.b === "box" ? `🎁 Mystery box${e.sqs.length > 1 ? "es" : ""} on ${e.sqs.map(S).join(", ")}!` : `🌧️ Golden bagels on ${e.sqs.map(S).join(", ")}!`;
    case "dropgone": return null;
    case "chaos": { const c = POLY.CHAOS[e.c] || {}; return `🌀 <b>CHAOS: ${c.e || ""} ${esc(c.n || e.c)}</b>. ${esc(c.d || "")}${e.c === "ironman" && e.p >= 0 ? ` It’s ${p2(e.p)}!` : ""}`; }
    case "hop": return `🔀 Server hop! ${e.moves.length} piece${e.moves.length === 1 ? "" : "s"} got shuffled around`;
    case "pswap": return `🔁 Property swap: ${P(e.a[0])} got ${S(e.b[1])}, ${p2(e.b[0])} got ${S(e.a[1])}`;
    case "jarup": return `🪙 The bank dropped <span class="ok-t">${money(e.amt)}</span> in the BAC jar`;
    case "chaosnone": return `🌀 …nothing to swap. Lucky.`;
    case "ot": return `⏰ <b>Overtime!</b> All rent is now ×${e.m}`;
    case "minigo": { const m = POLY.MINIS[e.g] || {}; return `🎮 <b>Minigame: ${m.e || ""} ${esc(m.n || "")}</b>! Everyone plays`; }
    case "mpick": return null;
    case "minires": { const m = POLY.MINIS[e.g] || {}, w = e.res.filter(r => r[3] === 0 && r[1] > 0); return `🎮 ${esc(m.n || "Minigame")}: ${w.length ? w.map(r => p2(r[0])).join(" & ") + ` ${w.length > 1 || w[0][0] === VIEWER ? "win" : "wins"} with ${w[0][1]} points <span class="ok-t">+${money(w[0][2])}</span>` : "nobody scored"}`; }
    case "duel": return `⚔️ ${P(e.p)} and ${p2(e.to)} are settling a bet with ${BETN[e.g] || "a duel"}${e.g === "mini" && POLY.MINIS[e.mg] ? ": " + esc(POLY.MINIS[e.mg].n) : ""}`;
    case "dpick": return null;
    case "dtie": return `✊ Rock paper scissors: a tie! Pick again`;
    case "betres": { const l = e.w === e.p ? e.to : e.p, x = e.w === e.p ? e.get : e.give; return `⚔️ ${P(e.w)} won the bet${e.g === "coin" ? ` (the coin landed ${e.side === 0 ? "heads" : "tails"})` : e.g === "dice" && e.d ? ` (${e.d[0][0] + e.d[0][1]} vs ${e.d[1][0] + e.d[1][1]})` : e.g === "rps" && e.picks ? ` (${RPS[e.picks[0]]} vs ${RPS[e.picks[1]]})` : e.picks ? ` (${e.picks[0]} vs ${e.picks[1]} points)` : ""}${e.forfeit ? " by forfeit" : e.late ? " (time ran out)" : ""} and ${e.w === VIEWER ? "take" : "takes"} ${sideText(st, x)} from ${p2(l)}`; }
    default: return null;
  }
}
// 2.0 helpers for the words
const BETN = { coin: "🪙 a coin flip", dice: "🎲 a high roll", rps: "✊ rock paper scissors", draw: "⚡ a quick draw", mini: "🎮 a minigame" };
const RPS = ["✊ rock", "✋ paper", "✌️ scissors"];
function ITEMS2(k) { const I = POLY.ITEMS[k] || { n: k, e: "❔" }; return { n: I.n, e: I.e, a: /^[AEIOU]/.test(I.n) ? "an" : "a", d: I.d || "" }; }
function bidList(b, st) { const k = Object.keys(b || {}); if (!k.length) return ""; return ` <span class="muted small">(${k.map(i => esc(st.pl[i] ? st.pl[i].n : "?") + " " + money(b[i])).join(", ")})</span>`; }
function sideText(st, x) {
  const bits = [];
  if (x.c) bits.push(money(x.c)); x.p.forEach(sq => bits.push(sqName(sq) + (st.mort[sq] ? " (mortgaged)" : "")));
  if (x.j[0] + x.j[1]) bits.push((x.j[0] + x.j[1]) + "× BAC Invite");
  return bits.length ? bits.join(", ") : "nothing";
}
function tradeSummary(st, a, give, get) { return `${a === VIEWER ? "You" : esc(st.pl[a].n)} gave ${sideText(st, give)} for ${sideText(st, get)}.`; }
