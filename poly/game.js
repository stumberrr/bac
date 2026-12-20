/* ==========================================================================
   poly/game.js  |  BACopoly: the game on screen
   Solo games run the rules (poly/engine.js) right here, with bots taking their turns on timers.
   Online games send every move to the server (poly/net.js) and long-poll for everyone else's.
   Either way, new events are played back one by one (dice, moves, cards, clips) before the buttons come back.
   ========================================================================== */
const Game = (() => {
  let RNG = Math.random;   // solo games: where the dice come from (tests and recordings can swap in their own)
  let mode = "", st = null, me = 0, G = null, lastN = 0, q = [], busy = false, pos = [], over = false, tab = "log", hl = -1, acting = false;
  let stage = -1, lastMsg = "", seenOffer = {}, chimed = "", botT = 0, pollOn = false, pollCtl = null, chatT = 0, gotAt = 0, logs = [], shownCash = [], doneShown = false, soloCfg = null, statsSaved = false;
  const speed = () => (PSet.fast ? 0.45 : 1);
  const wait = ms => new Promise(r => setTimeout(r, ms * speed()));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const L = () => POLY.legal(st, me);
  const myTurnish = () => !over && st.pl[me] && !st.pl[me].out && POLY.needs(st).includes(me);

  /* ---------- starting, saving ---------- */
  function start(o) {
    stop();
    mode = o.mode; st = o.state; me = o.me; VIEWER = me; G = o.game || null; soloCfg = o.cfg || soloCfg; over = st.ph === "over"; statsSaved = !!o.statsSaved;
    q = []; busy = false; acting = false; seenOffer = {}; chimed = ""; tab = "log"; logs = []; doneShown = false; hl = -1; lastMsg = "";
    chatT = G && G.chat.length ? G.chat[G.chat.length - 1].t : 0;
    Screens.show("game");
    $("gbody").innerHTML = `<div class="game"><div><div class="bwrap" id="bwrap"></div></div><div class="side"><div class="pls" id="pls"></div>
      <div class="card" style="padding:10px"><nav class="tabs" id="gtabs"></nav><div id="gpane" style="margin-top:8px"></div></div></div></div>`;
    Board.build($("bwrap"));
    $("center").innerHTML = `<div class="bt">BACopoly</div><div class="rd" id="crd"></div><div class="who" id="cwho"></div><div class="dice" id="dice">${die(st.dice[0] || 1)}${die(st.dice[1] || 1)}</div>
      <div class="msg" id="cmsg"></div><div class="acts" id="cacts"></div><div class="tm" id="ctm"></div><img class="timpeek" id="timpeek" src="img/timrek.png" alt="" hidden><div class="ccard ov" id="ccard" hidden></div>`;
    shownCash = st.pl.map(p => p.cash);
    if (o.replay) { pos = st.pl.map(() => 0); lastN = 0; } else { pos = st.pl.map(p => p.pos); lastN = st.evn - 1; st.evs.slice(-25).forEach(e => { const t = evText(e, st); if (t) logs.push(rowHTML(e, t)); }); }
    Clips.reset(); Vox.reset(); stage = -1; applyStage(false); Music.scene("game");
    render();
    if (o.replay) { enqueue(); Clips.play("start"); } else afterAnim();
    if (mode === "online") poll();
  }
  function stop() { pollOn = false; if (pollCtl) try { pollCtl.abort(); } catch (e) {} clearTimeout(botT); mode = ""; }
  function saveSolo() {
    if (mode !== "solo") return;
    try { if (over) localStorage.removeItem("bacopoly-solo"); else localStorage.setItem("bacopoly-solo", JSON.stringify({ st, me, cfg: soloCfg, at: Date.now() })); } catch (e) {}
  }
  function setState(ns) { st = ns; enqueue(); saveSolo(); }

  /* ---------- playing events back ---------- */
  function enqueue() {
    const fresh = st.evs.filter(e => e.n > lastN);
    if (fresh.length) lastN = fresh[fresh.length - 1].n;
    q.push(...fresh);
    if (!busy) run(); else renderPlayers();
  }
  async function run() {
    busy = true; renderCenter();
    while (q.length) { const e = q.shift(); try { await anim(e, q.length > 24); } catch (err) { console.error(err); } }
    busy = false; pos = st.pl.map(p => p.pos);
    render(); afterAnim();
  }
  function rowHTML(e, t) { return `<div class="${e.k === "round" ? "rd" : ""}">${t}</div>`; }
  function addLog(e, t) {
    logs.push(rowHTML(e, t)); if (logs.length > 160) logs.splice(0, logs.length - 160);
    if (tab === "log") { const lg = $("glog"); if (lg) { const near = lg.scrollHeight - lg.scrollTop - lg.clientHeight < 60; lg.insertAdjacentHTML("beforeend", rowHTML(e, t)); while (lg.children.length > 160) lg.firstChild.remove(); if (near) lg.scrollTop = lg.scrollHeight; } }
  }
  function setMsg(t) { lastMsg = t || ""; const m = $("cmsg"); if (m) m.innerHTML = lastMsg; }
  function die(n) { const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n] || []; return `<div class="die">${[...Array(9).keys()].map(k => `<i class="${on.includes(k) ? "on" : ""}"></i>`).join("")}</div>`; }
  function showDice(d) { const el = $("dice"); if (!el) return; el.innerHTML = die(d[0]) + die(d[1]); el.classList.remove("one"); el.classList.toggle("dbl", d[0] === d[1]); el.querySelectorAll(".die").forEach(x => x.classList.add("roll")); }
  function showDie(n) { const el = $("dice"); if (!el) return; el.innerHTML = die(n) + die(1); el.classList.add("one"); el.classList.remove("dbl"); el.querySelector(".die").classList.add("roll"); }
  async function moveTok(p, from, to, n) {
    pos[p] = from;
    if (n < 0) { for (let k = 0; k < -n; k++) { pos[p] = (pos[p] + 39) % 40; Board.tokens(st, pos, p); Sfx.play("step"); await wait(170); } }
    else { const steps = ((to - from + 40) % 40) || 40, ms = steps > 12 ? 70 : 115; for (let k = 0; k < steps; k++) { pos[p] = (pos[p] + 1) % 40; Board.tokens(st, pos, p); if (k % 2 === 0 || steps < 8) Sfx.play("step"); await wait(ms); } }
    pos[p] = to; hl = to; Board.tokens(st, pos, p); Board.draw(st, hl);
    const q2 = SQ[to], clip = q2.t === "rr" && q2.v < 4 ? "bac" + q2.v : LAND[to];
    if (clip && !Clips.play(clip) && to === 20) Vox.play("committed");
    await wait(260);
  }
  // landing on these squares plays a moment from the BAC videos (once a game each; see CLIPS in poly/audio.js). The BAC videos play their own.
  const LAND = { 0: "welcome", 3: "timlab", 4: "spoon", 20: "bac", 21: "sonic", 23: "hlspoon", 24: "illinois", 27: "bridge", 38: "glow" };
  function showCard(e) {
    const c = $("ccard"); if (!c) return;
    const cd = POLY.CARDS[e.deck][e.c] || {};
    c.className = "ccard ov " + e.deck; c.hidden = false;
    c.innerHTML = `<h3>${e.deck === "rng" ? "🎲 RNGdle" : "📅 Call Milestones"}</h3>${cd.c !== undefined ? `<div class="cav">${av(cd.c, "lg")}</div>` : cd.tim ? '<div class="cav"><i class="timf lg" role="img" aria-label="Timrek"></i></div>' : ""}<div>${esc(cardText(e))}</div><div class="small" style="margin-top:8px;opacity:.7">${esc(st.pl[e.p].n)}</div>`;
    c.onclick = () => { c.hidden = true; };
  }
  // the colors move on as the game goes (see STAGES in poly/ui.js)
  function stageOf() { const r = Math.max(1, st.round), R = st.set.rounds; return Math.max(0, Math.min(3, R ? Math.floor((r - 1) / R * 4) : Math.floor((r - 1) / 10))); }
  function applyStage(announce) {
    const k = stageOf(); if (k === stage) return;
    const was = stage; stage = k; Theme.set(k);
    if (announce && was >= 0 && k > was && STAGES[k].msg) { banner(STAGES[k].msg, 2400); Sfx.play("turn"); }
  }
  const finalStretch = () => (st.set.rounds ? st.round > st.set.rounds - 3 : st.pl.length > 2 && st.pl.filter(p => !p.out).length === 2);
  async function anim(e, ff) {
    const t = evText(e, st);
    if (t) { addLog(e, t); if (e.k !== "round") setMsg(t); }
    if (ff) { if (e.k === "move" || e.k === "jail") pos[e.p] = e.k === "jail" ? 10 : e.to; if (e.k === "win") { over = true; await gameOver(); } return; }
    switch (e.k) {
      case "roll": case "roll2": showDice(e.d); Sfx.play("dice"); if (e.k === "roll" && e.d[0] === e.d[1] && !(q[0] && (q[0].k === "free" || q[0].k === "speed"))) Vox.play("runback"); await wait(680); break;
      case "move": await moveTok(e.p, e.from, e.to, e.n); break;
      case "go": case "go2": Board.floatText(pos[e.p], "+" + money(e.amt), true); Sfx.play("cash"); renderPlayers(); await wait(350); break;
      case "buy": case "won": Board.flash(e.sq, POLY.COLORS[st.pl[e.p].col]); Board.draw(st, hl); Sfx.play("buy"); renderPlayers(); await wait(650); break;
      case "pass": case "nobid": await wait(450); break;
      case "auction": Sfx.play("card"); Vox.play("readysetgo"); await wait(500); break;
      case "pay": Board.floatText(pos[e.p], "−" + money(e.amt), false); if (e.to >= 0) setTimeout(() => Board.floatText(pos[e.to], "+" + money(e.amt), true), 300 * speed()); Sfx.play(e.why === "rent" && e.amt >= 300 ? "bad" : "pay"); if (e.why === "rent" && e.amt >= 400) Vox.play("ohhh"); renderPlayers(); await wait(e.why === "rent" ? 800 : 550); break;
      case "get": case "pot": Board.floatText(pos[e.p], "+" + money(e.amt), true); Sfx.play("cash"); renderPlayers(); await wait(450); break;
      case "card": {   // a card can bring its own clip, voice line, song or stamp (see CARDS in poly/engine.js)
        const cd = POLY.CARDS[e.deck][e.c] || {};
        showCard(e); Sfx.play("card");
        const shown = cd.clip ? Clips.play(cd.clip) : e.deck === "rng" ? Clips.play("rng") : false;
        if (!shown && cd.vo) Vox.play(cd.vo);
        if (cd.mus) Music.bonus(cd.mus[0], cd.mus[1], cd.mus[2]);
        if (cd.stamp) Stamp(cd.stamp);
        await wait(e.p === me ? 2900 : 2200); { const c = $("ccard"); if (c) c.hidden = true; } break;
      }
      case "jail": { const el = $("t" + e.p); if (el) el.classList.add("jump"); pos[e.p] = 10; Board.tokens(st, pos, e.p); Sfx.play("jail"); if (e.p === me) banner("📵 Call dropped! You’re stuck in We Are Committed."); if (!Clips.play("jail")) Vox.play("sadnews"); await wait(1000); if (el) el.classList.remove("jump"); break; }
      case "free": if (e.how === "doubles") Clips.play("back"); Sfx.play("build"); await wait(400); break;
      case "stay": case "jail3": case "speed": Sfx.play("bad"); await wait(600); break;
      case "set": GROUPS[e.g] && POLY.GSQ[e.g].forEach(x => Board.flash(x, GROUPS[e.g].col)); if (e.p === me) { Stamp("approved"); Music.bonus("cheer", 16); } if (!Clips.play("set")) Vox.play("hooray"); await wait(1000); break;
      case "build": Board.draw(st, hl); Board.flash(e.sq, "#ffc85788"); Sfx.play("build"); if (e.lvl === 5) { if (!Clips.play("max")) Vox.play("enjoyshow"); if (e.p === me) Music.bonus("fire", 16, "chorus"); } renderPlayers(); await wait(320); break;
      case "sell": case "mort": case "unmort": Board.draw(st, hl); Sfx.play(e.k === "unmort" ? "cash" : "pay"); renderPlayers(); await wait(300); break;
      case "bagelup": Board.draw(st, hl); Sfx.play("bagel"); Vox.play("heylook"); await wait(500); break;
      case "bagel": Board.draw(st, hl); Sfx.play(e.b === "gold" || e.b === "blessed" ? "bagel" : "bad"); if (e.b === "blessed") Vox.play("hooray"); if (e.amt) Board.floatText(pos[e.p], (e.b === "red" ? "−" : "+") + money(e.amt), e.b !== "red"); renderPlayers(); await wait(900); break;
      case "bagelgone": Board.draw(st, hl); await wait(200); break;
      case "timup": Board.draw(st, hl); Board.flash(e.sq, "#ff2b4a88"); Sfx.play("bad"); banner('<span class="banrow"><img class="bantim" src="img/timrek.png" alt=""><span>Timrek the Terrible took the host chair!</span></span>', 3200); if (!Clips.play("timup")) Vox.play("watching"); Music.bonus("tim", 24); await wait(1500); break;
      case "timmeet": Sfx.play("bad"); Clips.play("timmeet"); await wait(800); break;
      case "timbeat": showDie(e.d); Sfx.play("dice"); await wait(750); Sfx.play("win"); Board.draw(st, hl); Board.floatText(pos[e.p], "+" + money(e.amt), true); banner(e.p === me ? "🏆 You beat Timrek! The chair is safe." : "🏆 " + esc(st.pl[e.p].n) + " beat Timrek!"); if (!Clips.play("timbeat")) Vox.play("ohhh"); Music.bonus("boss", 20); renderPlayers(); await wait(1200); break;
      case "timwin": showDie(e.d); Sfx.play("dice"); await wait(750); Sfx.play("bad"); Board.floatText(pos[e.p], "−" + money(e.amt), false); if (!Clips.play("timwin")) Vox.play("sofunny"); renderPlayers(); await wait(1000); break;
      case "timpay": Sfx.play("pay"); Board.floatText(pos[e.p], "−" + money(e.amt), false); renderPlayers(); await wait(600); break;
      case "timleave": Board.draw(st, hl); Clips.play("timleave"); await wait(700); break;
      case "timnone": Vox.play("nothing"); await wait(300); break;
      case "frozen": Sfx.play("bad"); await wait(700); break;
      case "skip": Sfx.play("bad"); await wait(500); break;
      case "allget": st.pl.forEach((p, i) => { if (!p.out) Board.floatText(pos[i], "+" + money(e.amt), true); }); Sfx.play("cash"); renderPlayers(); await wait(700); break;
      case "lap1": case "norent": await wait(450); break;
      case "owe": Sfx.play("bad"); await wait(350); break;
      case "offer": if (e.to === me) Sfx.play("turn"); await wait(200); break;
      case "trade": Sfx.play("cash"); Vox.play("guarantee"); Board.draw(st, hl); renderPlayers(); await wait(600); break;
      case "bankrupt": Sfx.play("bad"); if (!Clips.play("out") && e.why !== "resign") Vox.play("fiddle"); banner(`${e.why === "resign" ? "🏳️" : "💀"} ${esc(st.pl[e.p].n)} is out!`); Board.draw(st, hl); renderPlayers(); await wait(1300); break;
      case "dealt": Board.draw(st, hl); renderPlayers(); await wait(250); break;
      case "turn": hl = -1; renderTurnBits(e.p); if (e.p === me && !over) { Sfx.play("turn"); } await wait(260); break;
      case "round": applyStage(true); await wait(150); break;
      case "win": over = true; Sfx.play("win"); Board.draw(st, -1); renderPlayers(); await wait(700); await gameOver(); break;
      case "left": Vox.play("seeyou"); await wait(200); break;
      default: await wait(60);
    }
  }

  /* ---------- drawing ---------- */
  function render() { if (!$("pls")) return; renderPlayers(); Board.draw(st, hl); Board.tokens(st, pos, st.cur); renderCenter(); renderTabs(); renderPane(); }
  function renderTurnBits(p) {
    const cur = st.pl[p === undefined ? st.cur : p];
    $("crd").textContent = over ? "Game over" : "Round " + Math.min(st.round, st.set.rounds || 999) + (st.set.rounds ? " of " + st.set.rounds : "");
    $("cwho").innerHTML = over ? "" : `${av(cur.tok, "sm")} ${(p === undefined ? st.cur : p) === me ? "<b>Your turn</b>" : pname(st, p === undefined ? st.cur : p) + "’s turn"}`;
  }
  function renderPlayers() {
    const host = $("pls"); if (!host) return;
    const order = st.pl.map((p, i) => i);
    host.innerHTML = order.map(i => {
      const p = st.pl[i], seat = G && G.seats[i], icons = [p.jail ? "⛓️" : "", p.frz ? (p.frz === 2 ? "💤" : "❄️") : "", p.goo[0] + p.goo[1] ? "🎟️".repeat(p.goo[0] + p.goo[1]) : "", p.bot ? "🤖" : "", seat && seat.auto ? "💤" : "", p.out ? "💀" : "", st.win === i ? "🏆" : ""].join("");
      const props = POLY.OWN.filter(x => st.own[x] === i).length, up = p.cash > (shownCash[i] ?? p.cash) ? " up" : p.cash < (shownCash[i] ?? p.cash) ? " dn" : "";
      return `<div class="pl${i === st.cur && !over ? " cur" : ""}${p.out ? " out" : ""}" data-pl="${i}" style="--tc:${POLY.COLORS[p.col]}">${av(p.tok, "md")}<div class="nm">${esc(p.n)}${i === me && p.n !== "You" ? " (you)" : ""}<small>${props} propert${props === 1 ? "y" : "ies"} · worth ${money(POLY.worth(st, i))}${p.bot && !(seat && seat.id) ? " · " + BOTLV[p.bot] : ""}${seat && seat.left ? " · left" : ""}</small></div><span class="st">${icons}</span><span class="cash${up}">${money(p.cash)}</span></div>`;
    }).join("");
    shownCash = st.pl.map(p => p.cash);
  }
  function renderCenter() {
    if (!$("cacts")) return;
    renderTurnBits();
    const l = L(), free = !busy && !acting && !over && st.pl[me] && !st.pl[me].out;
    let a = "";
    if (free) {
      if (l.roll) a += l.jail ? `${l.card ? '<button data-g="card">🎟️ Use a BAC Invite</button>' : ""}${l.bail ? '<button data-g="bail">💵 Pay ₵50</button>' : ""}<button class="pri big" data-g="roll">🎲 Roll for doubles</button>` : '<button class="pri big" data-g="roll">🎲 Roll</button>';
      if (l.decline) { const sq = st.pl[me].pos; a += `<button class="ok big" data-g="buy" ${l.buy ? "" : "disabled"}>Buy · ${money(SQ[sq].price)}</button><button data-g="decline">${st.set.auction ? "🔨 Auction it" : "Pass"}</button><button class="sm" data-g="card-info" data-sq="${sq}">ⓘ</button>`; }
      if (l.tim) a += `<button class="bad big" data-g="fight">⚔️ Fight (roll ${l.timNeed}+)</button><button data-g="terms">📜 Agree to his terms (₵50)</button>`;
      if (l.bid) a += '<button class="pri big" data-g="bidopen">🔨 Place your bid</button>';
      if (l.owe) a += `<button class="ok" data-g="pay" ${l.pay ? "" : "disabled"}>Pay ${money(st.debt.amt)}</button><button data-g="autoraise">🏦 Raise it for me</button><button class="bad sm" data-g="bankruptask">Go bankrupt</button>`;
      if (l.end) a += '<button class="pri big" data-g="end">End turn ➜</button>';
      if (l.manage) a += '<button class="sm" data-g="tradeopen">🤝 Trade</button>';
    }
    let msg = lastMsg;
    if (free && l.decline) { const sq = st.pl[me].pos, s2 = SQ[sq]; msg = `<b>${esc(s2.n)}</b> is for sale. ${s2.t === "p" ? "Rent " + money(s2.rent[0]) + ", " + money(s2.rent[0] * 2) + " with the whole set." : s2.t === "rr" ? "BAC videos pay more the more you own." : "Rent is 4× the dice, 10× with both SMPs."}${l.buy ? "" : ' <span class="bad-t">You can’t afford it.</span>'}`; }
    else if (free && l.tim) { const sq = st.tim.sq, o = st.own[sq]; msg = `<img class="timmsg" src="img/timrek.png" alt=""><b>Timrek the Terrible</b> has the host chair at <b>${esc(SQ[sq].n)}</b>. Roll ${l.timNeed} or more on one die to beat him: <span class="ok-t">+${money(l.timAmt)}</span>. Lose and you pay ${money(POLY.TIM_LOSS)}.${o >= 0 && o !== me ? " (While he sits there, " + esc(st.pl[o].n) + " earns nothing from it…)" : ""}`; }
    else if (free && l.owe) msg = `You owe <b>${money(st.debt.amt)}</b>${st.debt.to >= 0 ? " to " + pname(st, st.debt.to) : ""}. Sell upgrades or mortgage properties (tap them, or 🏠 My stuff) to raise it.`;
    else if (!busy && !over && !myTurnish()) {
      const need = POLY.needs(st).filter(i => i !== me);
      if (need.length && st.ph === "bid") msg = `${lastMsg}<br><span class="muted"><span class="spin"></span> Sealed bids: waiting for ${need.map(i => esc(st.pl[i].n)).join(", ")}</span>`;
      else if (need.length) msg = `${lastMsg}<br><span class="muted"><span class="spin"></span> ${esc(st.pl[need[0]].n)} is ${st.ph === "owe" ? "raising money" : st.ph === "buy" ? "deciding" : st.ph === "tim" ? "facing Timrek" : "playing"}…</span>`;
    }
    $("cmsg").innerHTML = msg;
    const pk = $("timpeek"); if (pk) pk.hidden = !st.tim || over || st.ph === "tim";   // Timrek watches from the corner while he holds a chair (during a fight he's in the message instead)
    const html = a || (acting ? '<span class="spin"></span>' : "");
    if ($("cacts").innerHTML !== html) $("cacts").innerHTML = html;
    tickTimer();
  }
  function tickTimer() {
    const el = $("ctm"); if (!el) return;
    if (mode !== "online" || !G || !G.dl || over) { el.textContent = ""; return; }
    const left = Math.max(0, Math.round((G.dl - G.now - (Date.now() - gotAt)) / 1000)), need = POLY.needs(st);
    el.textContent = need.length ? `⏱ ${need.includes(me) ? "Your" : esc(st.pl[need[0]].n) + "’s"} time: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}${need.includes(me) && left < 15 ? " · hurry, the game will play for you!" : ""}` : "";
  }
  setInterval(() => { if (mode) tickTimer(); }, 1000);
  function renderTabs() {
    const inc = st.trades.filter(t => t.to === me).length;
    const T = [["log", "📜 Log"], ["mine", "🏠 My stuff"], ["trades", "🤝 Trades" + (inc ? ` <i class="badge">${inc}</i>` : "")]];
    if (mode === "online") T.push(["chat", "💬 Chat"]);
    T.push(["menu", "☰"]);
    const h = T.map(([k, n]) => `<button data-tab="${k}" class="${tab === k ? "on" : ""}">${n}</button>`).join("");
    if ($("gtabs").innerHTML !== h) $("gtabs").innerHTML = h;
  }
  function renderPane() {
    const p = $("gpane"); if (!p) return;
    if (tab === "log") { p.innerHTML = `<div class="log" id="glog">${logs.join("")}</div>`; const lg = $("glog"); lg.scrollTop = lg.scrollHeight; return; }
    if (tab === "mine") { p.innerHTML = mineHTML(); return; }
    if (tab === "trades") { p.innerHTML = tradesHTML(); return; }
    if (tab === "chat") { p.innerHTML = chatHTML(); return; }
    if (tab === "menu") p.innerHTML = menuHTML();
  }
  function mineHTML() {
    const l = L(), mine = POLY.OWN.filter(x => st.own[x] === me), p = st.pl[me];
    if (!p) return "";
    let h = `<div class="row small muted" style="margin-bottom:6px">Cash ${money(p.cash)} · net worth ${money(POLY.worth(st, me))}${p.goo[0] + p.goo[1] ? " · 🎟️ " + (p.goo[0] + p.goo[1]) + " BAC Invite" + (p.goo[0] + p.goo[1] > 1 ? "s" : "") : ""}</div>`;
    if (!mine.length) return h + '<p class="muted">You don’t own anything yet. Land on a property and buy it!</p>';
    if (!l.manage && !l.raise) h += '<p class="small muted" style="margin:0 0 6px">You can upgrade, sell and mortgage on your own turn.</p>';
    const groups = {};
    mine.forEach(x => { const k = SQ[x].t === "p" ? "g" + SQ[x].g : SQ[x].t; (groups[k] = groups[k] || []).push(x); });
    Object.keys(groups).sort().forEach(k => {
      const L2 = groups[k], g = k[0] === "g" ? +k.slice(1) : -1;
      h += `<div class="ghead">${g >= 0 ? esc(GROUPS[g].title) + " · " + esc(GROUPS[g].name.toLowerCase()) + (POLY.groupFull(st.own, g, me) ? " ✨ complete" : " · " + L2.length + "/" + POLY.GSQ[g].length) : k === "rr" ? "BAC videos" : "BeagleSMP & StumSMP"}</div>`;
      L2.forEach(x => {
        const b = [];
        if (l.build.includes(x)) b.push(`<button class="sm ok" data-pa="build" data-sq="${x}">⬆️ ${money(GROUPS[SQ[x].g].house)}</button>`);
        if (l.sell.includes(x)) b.push(`<button class="sm" data-pa="sell" data-sq="${x}">⬇️ +${money(GROUPS[SQ[x].g].house / 2)}</button>`);
        if (l.mort.includes(x)) b.push(`<button class="sm" data-pa="mort" data-sq="${x}">🏦 +${money(SQ[x].price / 2)}</button>`);
        if (l.unmort.includes(x)) b.push(`<button class="sm" data-pa="unmort" data-sq="${x}">Pay off ${money(POLY.unmortCost(x))}</button>`);
        const lv = st.lvl[x], sub = st.mort[x] ? "mortgaged" : SQ[x].t === "p" ? (lv ? (lv === 5 ? "👑 maxed" : "⬆️".repeat(lv)) + " · " : "") + "rent " + money(POLY.rentOf(st, x, 7)) : "rent " + (SQ[x].t === "ut" ? (POLY.UT.every(u => st.own[u] === me) ? "10" : "4") + "× dice" : money(POLY.rentOf(st, x, 7)));
        h += `<div class="prop${st.mort[x] ? " m" : ""}" style="--gc:${g >= 0 ? GROUPS[g].col : "#d9ffff"}">${SQ[x].t === "rr" ? thumb(SQ[x], "sm") : pic(SQ[x], "sm")}<div class="grow" data-g="card-info" data-sq="${x}"><b>${esc(SQ[x].n)}</b><small>${sub}</small></div>${b.join("")}</div>`;
      });
    });
    return h;
  }
  function tradesHTML() {
    let h = "";
    const inc = st.trades.filter(t => t.to === me), out = st.trades.filter(t => t.from === me);
    if (!st.pl[me].out && !over) h += '<button class="pri" data-g="tradeopen" style="width:100%;margin-bottom:8px">🤝 New trade</button>';
    if (!inc.length && !out.length) h += '<p class="muted small">No offers right now. Trades can happen any time: swap properties to finish your sets, add commitment to sweeten the deal.</p>';
    inc.forEach(t => { h += `<div class="li" style="flex-wrap:wrap"><div class="grow"><b>${esc(st.pl[t.from].n)} offers</b><small>They give: ${sideText(st, t.give)}<br>You give: ${sideText(st, t.get)}</small></div><button class="sm ok" data-ta="accept" data-id="${t.id}">Accept</button><button class="sm bad" data-ta="reject" data-id="${t.id}">Decline</button></div>`; });
    out.forEach(t => { h += `<div class="li"><div class="grow"><b>Your offer to ${esc(st.pl[t.to].n)}</b><small>You give: ${sideText(st, t.give)}<br>You get: ${sideText(st, t.get)}</small></div><button class="sm" data-ta="cancel" data-id="${t.id}">Take back</button></div>`; });
    return h;
  }
  function chatHTML() {
    const lines = (G ? G.chat : []).slice(-12).map(c => `<div>${c.s >= 0 && st.pl[c.s] ? pname(st, c.s) : ""} ${c.e === -1 ? "timed out twice, so a bot is playing for them until they’re back" : c.e === -2 ? "is back" : emoHTML(c.e)}</div>`).join("");
    return `<div class="emo">${POLY.EMOTES.map((e, i) => `<button data-emo="${i}">${emoHTML(i)}</button>`).join("")}</div><div class="log" style="margin-top:8px;max-height:180px">${lines || '<div class="muted">Quick chat only: tap a line to send it.</div>'}</div>`;
  }
  function menuHTML() {
    const rules = rulesList(st.set).join(" · ");
    return `<div class="col"><div class="small muted">${esc(rules)}${mode === "online" && G ? " · " + G.set.timer + " s per move · code " + esc(G.code) : ""}</div>
      <button data-g="settings">⚙️ Sound and speed</button><button data-g="help">❓ How to play</button>
      ${over ? "" : mode === "online" ? '<button class="bad" data-g="leaveask">🚪 Leave the game (a bot takes your seat)</button>' : '<button class="bad" data-g="resignask">🏳️ Resign this game</button>'}
      <button data-g="menu">🏠 Back to the BACopoly menu${mode === "solo" && !over ? " (your game is saved)" : ""}</button></div>`;
  }

  /* ---------- after each batch of events: bots, prompts, music ---------- */
  function afterAnim() {
    if (!st) return;
    const l = L();
    if (!over) Music.scene(l.owe ? "owe" : st.ph === "bid" ? "bid" : st.pl[me] && st.pl[me].jail && !st.pl[me].out ? "wac" : finalStretch() ? "final" : "game");
    if (mode === "solo" && !over) {
      clearTimeout(botT);
      const need = POLY.needs(st), pend = POLY.pending(st);
      const b = need.find(i => st.pl[i].bot) ?? pend.find(i => st.pl[i].bot && st.trades.some(t => t.to === i));
      if (b !== undefined) botT = setTimeout(() => botStep(b), (b === st.cur ? 520 : 380) * speed());
    }
    if (over) return;
    if (l.bid && !modalOpen()) openBid();
    const off = st.trades.find(t => t.to === me && !seenOffer[t.id]);
    if (off && !modalOpen() && !busy) showOffer(off);
    const key = st.turns + ":" + st.ph;
    if (myTurnish() && chimed !== key && (st.ph === "roll" || st.ph === "buy")) { chimed = key; if (document.hidden && mode === "online") { try { document.title = "🎲 Your turn! BACopoly"; } catch (e) {} } }
    if (!myTurnish()) try { document.title = "BACopoly"; } catch (e) {}
  }
  function botStep(i) {
    if (busy || over || mode !== "solo") return;
    const a = POLY.bot(st, i, RNG); if (!a) return;
    const r = POLY.act(st, i, a, RNG);
    if (r.error) { console.warn("bot move refused", a, r.error); return; }
    if (a.a === "offer" && a.to === me) toast(`🤝 ${esc(st.pl[i].n)} sent you a trade offer`);
    if (a.a === "accept" && st.trades.some(t => t.id === a.id && t.from === me)) toast(`✅ ${esc(st.pl[i].n)} accepted your offer!`);
    if (a.a === "reject" && st.trades.some(t => t.id === a.id && t.from === me)) toast(`🙅 ${esc(st.pl[i].n)} turned your offer down`);
    setState(r.state);
  }

  /* ---------- doing things ---------- */
  async function act(a) {
    if (!st || over) return false;
    if (mode === "solo") {
      const r = POLY.act(st, me, a, RNG);
      if (r.error) { toast(esc(r.error)); Sfx.play("bad"); return false; }
      Sfx.play("click"); setState(r.state); return true;
    }
    if (acting) return false;
    acting = true; renderCenter();
    const r = await Net.api("/poly/act", { id: G.id, a });
    acting = false;
    if (r.ok && r.j.game) { got(r.j.game); return true; }
    toast(esc(r.j.error || "That didn’t work.")); Sfx.play("bad");
    if (r.j.game) got(r.j.game); else renderCenter();
    return false;
  }
  async function autoRaise() {
    for (let k = 0; k < 30; k++) {
      const l = L(); if (!l.owe) return;
      if (l.pay) { await act({ a: "pay" }); return; }
      const a = POLY.bot(st, me, Math.random, { afk: true });
      if (!a || a.a === "bankrupt") { toast("There’s nothing left to sell or mortgage. You’ll have to go bankrupt."); return; }
      if (!(await act(a))) return;
      if (mode === "online") await sleep(150);
    }
  }
  function openBid() {
    const u = st.auc; if (!u) return;
    const q2 = SQ[u.sq], cash = st.pl[me].cash, sug = [0, Math.round(q2.price / 2 / 10) * 10, q2.price, Math.round(q2.price * 1.25 / 10) * 10].filter((v, i, a) => v <= cash && a.indexOf(v) === i);
    const box = modal(`<h2>🔨 Sealed bid</h2>${propCard(st, u.sq)}<p class="small muted">Everyone bids once, in secret. The highest bid wins and pays it. A tie goes to whoever bid first. Bid 0 to pass. You have ${money(cash)}.</p>
      <div class="bidrow"><button class="sm" data-bd="-10">−10</button><input type="number" id="bidv" min="0" max="${cash}" step="5" value="${Math.min(cash, Math.round(q2.price * 0.6 / 5) * 5)}"><button class="sm" data-bd="10">+10</button></div>
      <div class="bidrow" style="margin-top:8px">${sug.map(v => `<button class="sm" data-bs="${v}">${v ? money(v) : "Pass (0)"}</button>`).join("")}</div>
      <div class="row end" style="margin-top:12px"><button class="pri big" data-g="bid">Bid</button></div><div class="small muted" id="bidwho" style="margin-top:6px"></div>`, { kind: "bid" });
    box.addEventListener("click", e => { const b = e.target.closest("[data-bd],[data-bs]"); if (!b) return; const v = $("bidv"); v.value = b.dataset.bs !== undefined ? b.dataset.bs : Math.max(0, Math.min(cash, (+v.value || 0) + +b.dataset.bd)); });
    bidWho();
  }
  function bidWho() { const el = $("bidwho"); if (!el || !st.auc) return; el.innerHTML = "Bids in: " + (st.auc.ord.length ? st.auc.ord.map(i => esc(st.pl[i].n) + " ✔").join(", ") : "none yet"); }
  function showOffer(t) {
    seenOffer[t.id] = 1;
    const box = modal(`<h2>🤝 ${esc(st.pl[t.from].n)} wants to trade</h2><div class="tsum"><b>You get:</b> ${sideText(st, t.give)}<br><b>You give:</b> ${sideText(st, t.get)}</div>
      ${feeNote(t.give.p)}<div class="row end" style="margin-top:12px"><button data-x="1">Later</button><button class="bad" data-ta="reject" data-id="${t.id}">Decline</button><button class="ok" data-ta="accept" data-id="${t.id}">Accept</button></div>`, { kind: "offer" });
    return box;
  }
  const feeNote = list => { const f = list.filter(sq => st.mort[sq]).reduce((a, sq) => a + POLY.mortFee(sq), 0); return f ? `<p class="small warn-t">Mortgaged properties come with a 10% fee: ${money(f)} for whoever receives them.</p>` : ""; };

  /* ---------- trade builder ---------- */
  let tr = null;
  function tradeOpen(to) {
    const others = st.pl.map((p, i) => i).filter(i => i !== me && !st.pl[i].out);
    if (!others.length) return;
    tr = { to: others.includes(to) ? to : others[0], give: { c: 0, p: [], j: [0, 0] }, get: { c: 0, p: [], j: [0, 0] } };
    drawTrade();
  }
  function tradeable(i) { return POLY.OWN.filter(x => st.own[x] === i && !(SQ[x].t === "p" && POLY.GSQ[SQ[x].g].some(y => st.lvl[y]))); }
  function drawTrade() {
    const others = st.pl.map((p, i) => i).filter(i => i !== me && !st.pl[i].out), o = tr.to;
    const col = (who, side) => {
      const p = st.pl[who], list = POLY.OWN.filter(x => st.own[x] === who), ok = tradeable(who);
      return `<div><h3>${who === me ? "You give" : esc(p.n) + " gives"}</h3><div class="tpick">${list.length ? list.map(x => `<label style="--gc:${SQ[x].t === "p" ? GROUPS[SQ[x].g].col : "#d9ffff"}" class="${ok.includes(x) ? "" : "no"}"><input type="checkbox" data-tp="${side}" value="${x}" ${tr[side].p.includes(x) ? "checked" : ""} ${ok.includes(x) ? "" : "disabled"}> ${esc(short(SQ[x].n))}${st.mort[x] ? " (M)" : ""}${ok.includes(x) ? "" : " · sell upgrades first"}</label>`).join("") : '<span class="small muted">Nothing to trade</span>'}</div>
        <label class="small" style="display:block;margin-top:6px">Commitment (has ${money(p.cash)}) <input type="number" min="0" max="${p.cash}" step="10" value="${tr[side].c}" data-tc="${side}" style="width:100%"></label>
        ${p.goo[0] + p.goo[1] ? `<label class="small"><input type="checkbox" data-tj="${side}" ${tr[side].j[0] + tr[side].j[1] ? "checked" : ""}> 🎟️ a BAC Invite card</label>` : ""}</div>`;
    };
    const t = { from: me, to: o, give: tr.give, get: tr.get }, err = POLY.tradeErr(st, t);
    let hint = "";
    if (!err && st.pl[o].bot) { const v = POLY.tradeValue(st, o, t); hint = v >= 40 ? "🤖 Looks good to them." : v >= 0 ? "🤖 They might want a bit more." : "🤖 They’ll probably say no."; }
    modal(`<h2>🤝 Trade</h2><div class="row" style="margin-bottom:8px">With: ${others.map(i => `<button class="sm ${i === o ? "pri" : ""}" data-tw="${i}">${esc(st.pl[i].n)}</button>`).join("")}</div>
      <div class="tcol">${col(me, "give")}${col(o, "get")}</div>${feeNote(tr.give.p)}${feeNote(tr.get.p)}
      <div class="small ${err ? "bad-t" : "ok-t"}" style="margin-top:8px">${err && !(tr.give.p.length + tr.get.p.length + tr.give.c + tr.get.c) ? '<span class="muted">Pick what each side puts in.</span>' : err ? esc(err) : "Ready to send. " + hint}</div>
      <div class="row end" style="margin-top:10px"><button data-x="1">Cancel</button><button class="pri" data-g="tradesend" ${err ? "disabled" : ""}>Send offer</button></div>`, { wide: true, kind: "trade" });
  }
  document.addEventListener("change", e => {
    if (!tr || !modalOpen("trade")) return;
    const t = e.target;
    if (t.dataset.tp) { const side = tr[t.dataset.tp], v = +t.value; side.p = t.checked ? [...new Set(side.p.concat(v))] : side.p.filter(x => x !== v); drawTrade(); }
    if (t.dataset.tc) { tr[t.dataset.tc].c = Math.max(0, Math.floor(+t.value || 0)); drawTrade(); }
    if (t.dataset.tj) { const who = t.dataset.tj === "give" ? me : tr.to, p = st.pl[who]; tr[t.dataset.tj].j = t.checked ? (p.goo[0] ? [1, 0] : [0, 1]) : [0, 0]; drawTrade(); }
  });

  /* ---------- the end ---------- */
  async function gameOver() {
    if (doneShown) return; doneShown = true;
    const w = st.evs.filter(e => e.k === "win").pop(), nw = {}; (w && w.nw || []).forEach(([i, v]) => { nw[i] = v; });
    const order = st.pl.map((p, i) => i).sort((a, b) => (st.pl[a].place || 99) - (st.pl[b].place || 99));
    const iWon = st.win === me;
    Music.scene(iWon ? "win" : "lose");
    if (iWon) { Vox.play("wedidit", true); setTimeout(() => Stamp("guarantee"), 1500); }
    if (mode === "solo" && !statsSaved) { statsSaved = true; try { const k = "bacopoly-local", s = JSON.parse(localStorage.getItem(k) || "{}"); s.games = (s.games || 0) + 1; if (iWon) s.wins = (s.wins || 0) + 1; s.best = Math.max(s.best || 0, nw[me] || 0); localStorage.setItem(k, JSON.stringify(s)); localStorage.removeItem("bacopoly-solo"); } catch (e) {} }
    await sleep(iWon ? 1600 : 600);
    const why = w && w.why === "rounds" ? "Time’s up: the richest player wins." : "Everyone else went bankrupt.";
    modal(`<h2>${st.win < 0 ? "Game over" : iWon ? "🏆 You win!" : "🏆 " + esc(st.pl[st.win].n) + " wins!"}</h2><p class="muted small">${why}${mode === "online" && G && G.seats.filter(x => x.id).length >= 2 ? (st.round >= 8 ? " This game counts for the leaderboards." : " Too short to count for the leaderboards (8 rounds).") : ""}</p>
      <div class="rank">${order.map(i => `<div class="li ${i === st.win ? "w" : ""}"><b style="width:22px">${st.pl[i].place || "–"}</b>${av(st.pl[i].tok, "md")}<div class="grow"><b>${esc(st.pl[i].n)}${i === me && st.pl[i].n !== "You" ? " (you)" : ""}</b><small>${st.pl[i].out ? "bankrupt" : "worth " + money(nw[i] ?? POLY.worth(st, i))} · biggest rent collected ${money(st.pl[i].st.big)}</small></div></div>`).join("")}</div>
      <div class="row end" style="margin-top:12px">${mode === "solo" && soloCfg ? '<button data-g="again">🔁 Play again</button>' : ""}<button class="pri" data-g="menu">🏠 Menu</button></div>`, { kind: "over" });
    renderCenter(); renderPane();
  }

  /* ---------- online: long-poll ---------- */
  function got(g) {
    const prevRev = G ? G.rev : -1; G = g; gotAt = Date.now();
    newChat();
    if (g.state && (g.rev !== prevRev || !st)) { st = g.state; me = g.you; VIEWER = me; enqueue(); }
    if (g.status === "done" && st && st.ph !== "over") { over = true; }
    if (!busy) { renderCenter(); renderTabs(); if (tab === "chat" || tab === "trades" || tab === "mine") renderPane(); }
    bidWho();
  }
  function newChat() {
    if (!G || !G.chat) return;
    const fresh = G.chat.filter(c => c.t > chatT); if (!fresh.length) return;
    chatT = fresh[fresh.length - 1].t;
    fresh.forEach(c => {
      const row = document.querySelector(`.pl[data-pl="${c.s}"]`), text = c.e === -1 ? "💤 autopilot" : c.e === -2 ? "👋 back" : POLY.EMOTES[c.e] ? emoHTML(c.e) : "";
      if (row && text) { const b = document.createElement("div"); b.className = "bub"; b.innerHTML = text; row.appendChild(b); setTimeout(() => b.remove(), 3300); }
      if (c.e >= 0) Sfx.play("click");
    });
    if (tab === "chat") renderPane();
  }
  async function poll() {
    if (pollOn) return; pollOn = true;
    const myMode = mode;
    while (pollOn && mode === myMode && G) {
      if (document.hidden) { await sleep(1500); continue; }
      pollCtl = new AbortController();
      const r = await Net.api(`/poly/wait?id=${G.id}&rev=${G.rev}&crev=${G.crev}&t=14`, undefined, { signal: pollCtl.signal });
      if (!pollOn || mode !== myMode) break;
      if (r.ok && r.j.game) got(r.j.game);
      else if (r.ok && r.j.same) { if (G) { G.now = r.j.now; gotAt = Date.now(); } }
      else if (r.status === 403 || r.status === 404) { toast(esc(r.j.error || "That game is gone.")); pollOn = false; break; }
      else if (r.j.error !== "aborted") await sleep(3000);
      if (G && G.status === "done") await sleep(5000);
    }
    pollOn = false;
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && mode === "online" && pollCtl) { try { pollCtl.abort(); } catch (e) {} } });

  /* ---------- clicks ---------- */
  document.addEventListener("click", async e => {
    if (!mode || !$("scr-game").classList.contains("on") && !modalOpen()) return;
    const cell = e.target.closest("[data-sq].cell");
    if (cell && !e.target.closest(".modal")) { cardModal(+cell.dataset.sq); return; }
    const pl = e.target.closest("[data-pl]"); if (pl && !e.target.closest(".modal")) { playerModal(+pl.dataset.pl); return; }
    const tw = e.target.closest("[data-tw]"); if (tw && tr && modalOpen("trade")) { tr.to = +tw.dataset.tw; tr.get = { c: 0, p: [], j: [0, 0] }; Sfx.play("click"); drawTrade(); return; }
    const tb = e.target.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; Sfx.play("click"); renderTabs(); renderPane(); return; }
    const pa = e.target.closest("[data-pa]");
    if (pa) { const sq = +pa.dataset.sq, ok = await act({ a: pa.dataset.pa, sq }); if (ok) { if (modalOpen("card")) cardModal(sq); if (tab === "mine") setTimeout(renderPane, 30); } return; }
    const ta = e.target.closest("[data-ta]");
    if (ta) { const id = +ta.dataset.id, k = ta.dataset.ta; if (modalOpen("offer")) closeModal(); const ok = await act({ a: k, id }); if (ok && k === "accept") toast("🤝 Trade done!"); if (tab === "trades") renderPane(); return; }
    const em = e.target.closest("[data-emo]");
    if (em && mode === "online") { const r = await Net.api("/poly/chat", { id: G.id, e: +em.dataset.emo }); if (r.ok && r.j.game) got(r.j.game); else toast(esc(r.j.error || "Couldn’t send that.")); return; }
    const g = e.target.closest("[data-g]"); if (!g) return;
    const k = g.dataset.g;
    if (["roll", "buy", "decline", "end", "bail", "card", "pay", "fight", "terms"].includes(k)) { if (k === "card" && !L().card) return; await act({ a: k }); return; }
    if (k === "bidopen") { openBid(); return; }
    if (k === "bid") { const v = Math.max(0, Math.floor(+$("bidv").value || 0)); if (v > st.pl[me].cash) { toast("You only have " + money(st.pl[me].cash) + "."); return; } closeModal("bid"); await act({ a: "bid", v }); return; }
    if (k === "autoraise") { await autoRaise(); return; }
    if (k === "bankruptask") { modal(`<h2>Go bankrupt?</h2><p>You’re out of the game and ${st.debt && st.debt.to >= 0 ? esc(st.pl[st.debt.to].n) + " gets everything you own" : "your properties go back to the bank"}. Only do this if you really can’t raise ${money(st.debt ? st.debt.amt : 0)}.</p><div class="row end"><button data-x="1">Keep trying</button><button class="bad" data-g="bankrupt">Go bankrupt</button></div>`); return; }
    if (k === "bankrupt") { closeModal(); await act({ a: "bankrupt" }); return; }
    if (k === "tradeopen") { tradeOpen(+g.dataset.to); return; }
    if (k === "tradesend") { const ok = await act({ a: "offer", to: tr.to, give: tr.give, get: tr.get }); if (ok) { closeModal(); toast("🤝 Offer sent."); tab = "trades"; renderTabs(); renderPane(); } return; }
    if (k === "card-info") { cardModal(+g.dataset.sq); return; }
    if (k === "settings") { Screens.settings(); return; }
    if (k === "help") { Screens.help(true); return; }
    if (k === "resignask") { modal(`<h2>Resign?</h2><p>This ends your game and counts as a loss.</p><div class="row end"><button data-x="1">Keep playing</button><button class="bad" data-g="resign">Resign</button></div>`); return; }
    if (k === "resign") { closeModal(); await act({ a: "resign" }); return; }
    if (k === "leaveask") { modal(`<h2>Leave this game?</h2><p>A bot takes over your seat and the game goes on without you. It counts as a loss on the leaderboards.</p><div class="row end"><button data-x="1">Stay</button><button class="bad" data-g="leave">Leave</button></div>`); return; }
    if (k === "leave") { closeModal(); const r = await Net.api("/poly/leave", { id: G.id }); if (!r.ok) { toast(esc(r.j.error || "Couldn’t leave right now.")); return; } stop(); Screens.menu(); return; }
    if (k === "menu") { closeModal(); stop(); Screens.menu(); return; }
    if (k === "again") { closeModal(); stop(); Screens.soloStart(soloCfg); return; }
  });
  function cardModal(sq) {
    const l = L(), mine = st.own[sq] === me, b = [];
    if (mine) {
      if (l.build.includes(sq)) b.push(`<button class="ok" data-pa="build" data-sq="${sq}">⬆️ Upgrade: ${esc(SQ[sq].u[st.lvl[sq]])} (${money(GROUPS[SQ[sq].g].house)})</button>`);
      if (l.sell.includes(sq)) b.push(`<button data-pa="sell" data-sq="${sq}">⬇️ Sell an upgrade (+${money(GROUPS[SQ[sq].g].house / 2)})</button>`);
      if (l.mort.includes(sq)) b.push(`<button data-pa="mort" data-sq="${sq}">🏦 Mortgage (+${money(SQ[sq].price / 2)})</button>`);
      if (l.unmort.includes(sq)) b.push(`<button data-pa="unmort" data-sq="${sq}">🏦 Pay off the mortgage (${money(POLY.unmortCost(sq))})</button>`);
      if (!b.length && POLY.OWN.includes(sq) && SQ[sq].t === "p") { const e2 = POLY.buildErr(st, me, sq); if (e2 && st.lvl[sq] < 5) b.push(`<span class="small muted">${esc(l.manage ? e2 : "You can upgrade on your own turn.")}</span>`); }
    }
    const here = st.pl.map((p, i) => i).filter(i => !st.pl[i].out && st.pl[i].pos === sq);
    modal(`${propCard(st, sq)}${here.length ? `<div class="small muted" style="margin-top:6px">Here now: ${here.map(i => esc(st.pl[i].n)).join(", ")}</div>` : ""}${st.tim && st.tim.sq === sq ? '<div class="small bad-t" style="margin-top:6px">' + TIMF + ' Timrek the Terrible has the host chair here: no rent until someone lands on him and wins the fight.</div>' : ""}${st.bagel && st.bagel.sq === sq ? `<div class="small warn-t" style="margin-top:6px">${st.bagel.k === "gold" ? "🥯 A golden bagel is sitting here (+₵100)." : st.bagel.k === "red" ? "🥯 A red bagel is sitting here. Counterfeit, or blessed?" : "❄️ A winter bagel is sitting here. Land on it and you skip a turn."}</div>` : ""}${b.length ? `<div class="col" style="margin-top:10px">${b.join("")}</div>` : ""}`, { kind: "card" });
  }
  function playerModal(i) {
    const p = st.pl[i], list = POLY.OWN.filter(x => st.own[x] === i), seat = G && G.seats[i];
    modal(`<div class="row">${av(p.tok, "lg")}<div><h2 style="margin:0">${esc(p.n)}${i === me && p.n !== "You" ? " (you)" : ""}</h2><div class="small muted">${p.bot ? (seat && seat.left ? "Left · a bot plays this seat" : "Bot · " + BOTLV[p.bot]) : seat && seat.auto ? "On autopilot (timed out)" : "Player"} · playing as ${esc(CAL[p.tok][0])}</div></div></div>
      <div class="row small" style="margin:10px 0">Cash <b>${money(p.cash)}</b> · worth <b>${money(POLY.worth(st, i))}</b>${p.goo[0] + p.goo[1] ? " · 🎟️ " + (p.goo[0] + p.goo[1]) : ""}${p.jail ? " · ⛓️ stuck in WAC" : ""}</div>
      <div class="list">${list.length ? list.map(x => `<div class="prop${st.mort[x] ? " m" : ""}" style="--gc:${SQ[x].t === "p" ? GROUPS[SQ[x].g].col : "#d9ffff"}" data-g="card-info" data-sq="${x}">${SQ[x].t === "rr" ? thumb(SQ[x], "sm") : pic(SQ[x], "sm")}<div class="grow"><b>${esc(SQ[x].n)}</b><small>${st.mort[x] ? "mortgaged" : st.lvl[x] ? (st.lvl[x] === 5 ? "👑 maxed" : "⬆️".repeat(st.lvl[x])) : ""}</small></div></div>`).join("") : '<span class="muted small">No properties yet.</span>'}</div>
      ${i !== me && !p.out && !st.pl[me].out && !over ? `<div class="row end" style="margin-top:10px"><button class="pri" data-g="tradeopen" data-to="${i}">🤝 Trade with ${esc(p.n)}</button></div>` : ""}`, { kind: "player" });
  }
  return { start, stop, got, get mode() { return mode; }, get state() { return st; }, set rng(f) { RNG = typeof f === "function" ? f : Math.random; } };
})();
