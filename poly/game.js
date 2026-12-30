/* ==========================================================================
   poly/game.js  |  BACopoly: the game on screen
   Solo games run the rules (poly/engine.js) right here, with bots taking their turns on timers.
   Online games send every move to the server (poly/net.js) and long-poll for everyone else's.
   Either way, new events are played back one by one (dice, moves, cards, clips) before the buttons come back.
   Your own turns are slow and hands-on (shake the dice, walk your piece, see where you land); bot turns stay quick.
   ========================================================================== */
const Game = (() => {
  let RNG = Math.random;   // solo games: where the dice come from (tests and recordings can swap in their own)
  let mode = "", st = null, me = 0, G = null, lastN = 0, q = [], busy = false, pos = [], over = false, tab = "log", hl = -1, acting = false;
  let stage = -1, lastMsg = "", seenOffer = {}, chimed = "", botT = 0, pollOn = false, pollCtl = null, chatT = 0, gotAt = 0, logs = [], shownCash = [], doneShown = false, soloCfg = null, statsSaved = false;
  let pendingGo = null, spotKey = "", walking = null, setHint = {}, buyOpen = false, raiseKey = "";
  let tele = {}, miniKey = "", miniBusy = false, duelBusy = {}, pick = null, catchUp = false;   // 2.0: pieces that jump instead of walking, the minigame/bet you're playing, a square or player you're picking, skipping animations after a break
  let watching = false, openShown = 0, soloSid = 0, rewarded = true;   // soloSid: the server's number for this solo game, so it can earn XP once (0 = logged out when it started)   // online: watching a public game (no seat), and the last "a seat just opened" offer shown
  const PACE = { relaxed: 1.35, normal: 1, quick: 0.55 };
  const paceF = () => PACE[PSet.pace] || 1;
  const gaveUp = () => !!(st && st.pl[me] && st.pl[me].left);   // solo: you gave up and a bot plays your seat
  const isBot = i => !!(st && st.pl[i] && st.pl[i].bot) && (i !== me || gaveUp());
  const mul = e => (e && e.p !== undefined && isBot(e.p) ? (PSet.pace === "quick" ? 0.3 : 0.4) : e && e.p === me ? paceF() : 0.85);   // bots stay quick
  const wait = (ms, e) => new Promise(r => setTimeout(r, ms * mul(e)));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const L = () => POLY.legal(st, me);
  const myTurnish = () => !over && st.pl[me] && !st.pl[me].out && POLY.needs(st).includes(me);
  const KEYS = !!(window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches);   // a computer: show the keyboard shortcuts

  /* ---------- ⌨️ Space or Enter: roll the dice, walk your piece, or end your turn ----------
     Only when nothing else has your attention: no window open, no minigame, nothing being typed. A focused button in the
     action bar keeps doing its own thing (Enter on Buy buys); anywhere else, the key rolls or ends your turn. */
  addEventListener("keydown", e => {
    if ((e.key !== " " && e.key !== "Enter") || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const scr = $("scr-game"); if (!st || !scr || !scr.classList.contains("on") || modalOpen() || (window.Mini && Mini.isOpen())) return;
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    if (walking && walking.one) { e.preventDefault(); walking.one(); return; }   // walking your piece: each press is a step (hold the key to keep going)
    if (e.repeat) return;
    if (ae && ae !== document.body && ae.closest && ae.closest("#cacts")) return;
    const b = document.querySelector('#cacts [data-g="roll"]:not([disabled])') || document.querySelector('#cacts [data-g="end"]:not([disabled])');
    if (!b) return;
    e.preventDefault(); if (ae && ae.blur && ae !== document.body) ae.blur();
    b.click();
  });
  // the first item you ever get: how items work (once on this device)
  function itemTip() {
    try { if (localStorage.getItem("bacopoly-itemtip")) return; localStorage.setItem("bacopoly-itemtip", "1"); } catch (e) { return; }
    toast("🎁 How items work: you can hold 3. On your turn, before you roll, tap one in the 🎁 bar above 🎲 Roll to see what it does and use it (one a turn). Some work by themselves.", 9000);
  }

  /* ---------- starting, saving ---------- */
  function start(o) {
    stop();
    mode = o.mode; st = o.state; me = o.me; VIEWER = me; G = o.game || null; soloCfg = o.cfg || soloCfg; over = st.ph === "over"; statsSaved = !!o.statsSaved;
    watching = mode === "online" && me < 0; openShown = 0; if (G) gotAt = Date.now(); soloSid = o.sid || 0;   // watching = no seat in a public game; the move timer counts from when this copy of the game arrived
    q = []; busy = false; acting = false; seenOffer = {}; chimed = ""; tab = "log"; logs = []; doneShown = false; hl = -1; lastMsg = ""; pendingGo = null; spotKey = ""; setHint = {}; raiseKey = ""; aucKey = "";
    chatT = G && G.chat.length ? G.chat[G.chat.length - 1].t : 0;
    Screens.show("game");
    $("gbody").innerHTML = `<div class="game"><div class="bcol"><div class="bwrap" id="bwrap"></div></div><div class="side"><div class="pls" id="pls"></div>
      <div class="card" style="padding:10px"><nav class="tabs" id="gtabs"></nav><div id="gpane" style="margin-top:8px"></div></div></div></div>`;
    Board.build($("bwrap"));
    $("center").innerHTML = `<div class="bt">BACopoly</div><div class="rd" id="crd"></div><div class="who" id="cwho"></div><div class="dice3" id="dice">${Dice3.html()}</div>
      <div class="msg" id="cmsg"></div><div class="acts" id="cacts"></div><div class="tm" id="ctm"></div><img class="timpeek" id="timpeek" src="img/timrek.png" alt="" hidden><div class="ccard ov" id="ccard" hidden></div>`;
    Dice3.show(st.dice);
    shownCash = st.pl.map(p => p.cash);
    if (o.replay) { pos = st.pl.map(() => 0); lastN = 0; } else { pos = st.pl.map(p => p.pos); lastN = st.evn - 1; st.evs.slice(-25).forEach(e => { const t = evText(e, st); if (t) logs.push(rowHTML(e, t)); }); }
    Clips.reset(); Vox.reset(); stage = -1; applyStage(false); Music.scene("game");
    render();
    if (o.replay) { enqueue(); Clips.play("start"); } else afterAnim();
    if (mode === "online") poll();
  }
  function stop() { pollOn = false; if (pollCtl) try { pollCtl.abort(); } catch (e) {} clearTimeout(botT); mode = ""; if (walking) walking.done(); Spot.close(); Cam.reset(0); bigMode(false); }
  function saveSolo() {
    if (mode !== "solo") return;
    try { if (over) localStorage.removeItem("bacopoly-solo"); else localStorage.setItem("bacopoly-solo", JSON.stringify({ st, me, cfg: soloCfg, at: Date.now(), sid: soloSid })); } catch (e) {}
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
    while (q.length) { const e = q.shift(); try { await anim(e, q.length > 24 || document.hidden || (catchUp && q.length > 0)); } catch (err) { console.error(err); } }
    busy = false; catchUp = false; pos = st.pl.map(p => p.pos);
    if (pendingGo) pendingGo = null;
    render(); afterAnim();
  }
  function rowHTML(e, t) { return `<div class="${e.k === "round" ? "rd" : ""}">${t}</div>`; }
  function addLog(e, t) {
    logs.push(rowHTML(e, t)); if (logs.length > 160) logs.splice(0, logs.length - 160);
    if (tab === "log") { const lg = $("glog"); if (lg) { const near = lg.scrollHeight - lg.scrollTop - lg.clientHeight < 60; lg.insertAdjacentHTML("beforeend", rowHTML(e, t)); while (lg.children.length > 160) lg.firstChild.remove(); if (near) lg.scrollTop = lg.scrollHeight; } }
  }
  function setMsg(t) { lastMsg = t || ""; const m = $("cmsg"); if (m) m.innerHTML = lastMsg; }

  /* ---------- moving a piece ---------- */
  // landing on these squares plays a moment from the BAC videos (once a game each; see CLIPS in poly/audio.js). The BAC videos play their own.
  const LAND = { 0: "welcome", 3: "timlab", 4: "spoon", 20: "bac", 21: "sonic", 23: "hlspoon", 24: "illinois", 27: "bridge", 38: "glow" };
  function showGo(e) {   // the commitment for passing (or landing on) Welcome In!, shown when the piece actually gets there
    pendingGo = null;
    Board.floatText(0, "+" + money(e.amt), true); Sfx.play("cash"); renderPlayers();
    if (e.land && e.p === me) FX.pop(`👋 <b>Welcome in!</b><small>right on it: +${money(e.amt)}</small>`, "go", 1200);
    else if (e.p === me) FX.chip(`👋 Passed <b>Welcome In!</b> <span class="ok-t">+${money(e.amt)}</span>`, 1800);
  }
  function stepTo(p, sq, cam) {
    const tr = cosOf(p).trail; if (tr && tr !== "none") setTimeout(() => FX.trail(p, tr), 60);
    pos[p] = sq; Board.tokens(st, pos, p); Board.hop(p); Sfx.play("step");
    if (cam) Cam.focus(sq, Cam.zoom(), 280);
    if (sq === 0 && pendingGo && pendingGo.p === p) showGo(pendingGo);
  }
  // your own dice moves: tap the board to take each step (hold to keep walking, or skip). Online it carries on by itself if you wait.
  function walkByHand(p, steps, to, cam) {
    return new Promise(res => {
      let left = steps, holdT = 0, idleT = 0, ended = false;
      const w = $("bwrap"), hint = document.createElement("div"); hint.className = "walkhint";
      hint.innerHTML = `<span>👆 <b>Tap the board</b>${KEYS ? " or press Space" : ""} to move · hold to keep going</span><button data-walk="skip">⏩ Skip</button>`;
      w.appendChild(hint); Board.mark([to], "dest"); Board.steps(p, left);
      const one = () => {
        if (ended || left <= 0) return; left--; stepTo(p, (pos[p] + 1) % 40, cam); Board.steps(p, left); kick();
        if (!left) setTimeout(done, 260);
      };
      const run = ms => { clearInterval(holdT); holdT = setInterval(() => { if (left > 0) one(); else clearInterval(holdT); }, ms); };
      const down = e => { if (e.target.closest("[data-walk]")) return; e.preventDefault(); one(); run(190); };
      const up = () => clearInterval(holdT);
      const skip = e => { if (!e.target.closest("[data-walk]")) return; e.stopPropagation(); run(120); };
      const kick = () => { clearTimeout(idleT); if (mode === "online") idleT = setTimeout(() => run(160), 7000); };
      function done() {
        if (ended) return; ended = true; clearInterval(holdT); clearTimeout(idleT);
        while (left > 0) { left--; stepTo(p, (pos[p] + 1) % 40, false); }
        w.removeEventListener("pointerdown", down); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); hint.removeEventListener("click", skip, true);
        hint.remove(); Board.mark([], "dest"); Board.steps(p, 0); walking = null; res();
      }
      w.addEventListener("pointerdown", down); addEventListener("pointerup", up); addEventListener("pointercancel", up); hint.addEventListener("click", skip, true);
      walking = { done, one }; kick();
    });
  }
  async function moveTok(e) {
    const p = e.p, from = e.from, to = e.to, n = e.d !== undefined ? e.d : ((to - from + 40) % 40 || 40), mine = p === me && !gaveUp(), bot = isBot(p), cam = mine && PSet.cam && !e.ff;
    if (e.tele || tele[p]) { delete tele[p]; FX.poof(from); pos[p] = to; Board.tokens(st, pos, p); FX.poof(to); Sfx.play("whoosh"); hl = to; Board.draw(st, hl); if (pendingGo && pendingGo.p === p) showGo(pendingGo); await wait(420, e); return; }
    pos[p] = from;
    if (cam) { Cam.focus(from, Cam.zoom(), 520); await sleep(380); }
    if (n < 0) { for (let k = 0; k < -n; k++) { pos[p] = (pos[p] + 39) % 40; Board.tokens(st, pos, p); Board.hop(p); Sfx.play("step"); if (cam) Cam.focus(pos[p], Cam.zoom(), 260); await wait(260, e); } }
    else {
      const steps = ((to - from + 40) % 40) || 40;
      if (mine && e.dice && PSet.manual) await walkByHand(p, steps, to, cam);
      else { const ms = bot ? (steps > 12 ? 80 : 110) : (steps > 12 ? 170 : 240); for (let k = 0; k < steps; k++) { stepTo(p, (pos[p] + 1) % 40, cam); await wait(ms, e); } }
    }
    pos[p] = to; hl = to; Board.tokens(st, pos, p); Board.draw(st, hl);
    if (pendingGo && pendingGo.p === p) showGo(pendingGo);
    const q2 = SQ[to], clip = q2.t === "rr" && q2.v < 4 ? "bac" + q2.v : LAND[to];
    if (clip && !Clips.play(clip) && to === 20) Vox.play("committed");
    if (mine && st.own[to] === me && POLY.OWN.includes(to)) await Spot.open(to, { st, status: `🏠 <b>It’s yours!</b>${q2.t === "p" && st.lvl[to] ? " · " + esc(q2.u[st.lvl[to] - 1]) : ""}`, auto: 2200 * paceF() });
    if (cam && !(mine && st.ph === "buy" && st.pl[me].pos === to && POLY.OWN.includes(to) && st.own[to] < 0)) Cam.reset();   // stay zoomed in only if you have to decide about this square
    await wait(mine ? 260 : 160, e);
  }
  function showCard(e) {
    const c = $("ccard"); if (!c) return;
    const cd = POLY.CARDS[e.deck][e.c] || {};
    c.className = "ccard ov " + e.deck; c.hidden = false;
    c.innerHTML = `<div class="cfront"><h3>${e.deck === "rng" ? "🎲 RNGdle" : "📅 Call Milestones"}</h3>${cd.c !== undefined ? `<div class="cav">${av(cd.c, "lg")}</div>` : cd.tim ? '<div class="cav"><i class="timf lg" role="img" aria-label="Timrek"></i></div>' : ""}<div class="ctx">${esc(cardText(e))}</div><div class="small" style="margin-top:8px;opacity:.7">${esc(st.pl[e.p].n)}${e.p === me ? " · tap to continue" : ""}</div></div>`;
    c.classList.remove("flip"); void c.offsetWidth; c.classList.add("flip");
  }
  function cardWait(e) {   // your cards stay until you tap them (or a few seconds pass); everyone else's flash by
    const c = $("ccard"), ms = e.p === me && !gaveUp() ? 4200 * paceF() : isBot(e.p) ? (PSet.pace === "quick" ? 800 : 1100) : 2200;
    return new Promise(res => { let t = 0; const fin = () => { clearTimeout(t); if (c) { c.onclick = null; c.hidden = true; } res(); }; if (c) c.onclick = fin; t = setTimeout(fin, ms); });
  }
  // the colors move on as the game goes (see STAGES in poly/ui.js)
  function stageOf() { const r = Math.max(1, st.round), R = st.set.rounds; return Math.max(0, Math.min(3, R ? Math.floor((r - 1) / R * 4) : Math.floor((r - 1) / 10))); }
  async function applyStage(announce) {
    const k = stageOf(); if (k === stage) return;
    const was = stage; stage = k;
    if (announce && was >= 0 && k > was) { await FX.day(k); }
    Theme.set(k);
  }
  const finalStretch = () => (st.set.rounds ? st.round > st.set.rounds - 3 : st.pl.length > 2 && st.pl.filter(p => !p.out).length === 2);

  /* ---------- each event ---------- */
  async function anim(e, ff) {
    const t = evText(e, st);
    if (t) { addLog(e, t); if (e.k !== "round") setMsg(t); }
    if (ff) {
      if (e.k === "move" || e.k === "jail") pos[e.p] = e.k === "jail" ? 10 : e.to;
      if (e.k === "tswap") { pos[e.p] = e.b; pos[e.o] = e.a; } if (e.k === "ufo") pos[e.p] = e.to; if (e.k === "hop") e.moves.forEach(m => { pos[m[0]] = m[2]; });
      if (e.k === "betres") delete duelBusy[e.id]; if (e.k === "dtie") delete duelBusy[e.id];
      if (e.k === "win") { over = true; await gameOver(); } return;
    }
    const mine = e.p === me && !gaveUp(), nm = i => esc(st.pl[i] ? st.pl[i].n : "?");
    switch (e.k) {
      case "roll": case "roll2": {
        Dice3.skin(cosOf(e.p).dice);
        await Dice3.roll(e.d, isBot(e.p) ? (PSet.pace === "quick" ? 260 : 340) : e.k === "roll2", e.x); Sfx.play("dice");
        if (e.k === "roll" && e.d.length >= 2 && e.d[0] === e.d[1] && e.x !== "aim" && !(q[0] && (q[0].k === "free" || q[0].k === "speed" || q[0].k === "triples"))) { Vox.play("runback"); if (mine) FX.pop("🎲🎲 <b>DOUBLES!</b><small>you go again after this</small>", "dbl", 1000); }
        if (e.x === "speed" && mine && (e.d[2] === 4 || e.d[2] === 5)) FX.pop("📞 <b>Mortimer!</b><small>after this move he calls you on to the next property nobody owns</small>", "dbl", 1500);
        if (e.plus) Board.floatText(pos[e.p], "+" + e.plus + " 🍔", true);
        await wait(260, e); break;
      }
      case "move": await moveTok(e); break;
      case "go": if (q[0] && q[0].k === "move" && q[0].p === e.p) { pendingGo = e; break; } showGo(e); await wait(350, e); break;
      case "go2": Board.floatText(pos[e.p], "+" + money(e.amt), true); Sfx.play("cash"); renderPlayers(); await wait(350, e); break;
      case "buy": case "won": {
        Board.flash(e.sq, PCOL(e.p)); Board.draw(st, hl); Sfx.play("buy"); renderPlayers();
        const q2 = SQ[e.sq], art = q2.t === "rr" ? thumb(q2, "sm") : pic(q2, "sm");
        if (mine) { FX.pop(`${q2.t === "rr" ? thumb(q2, "lg") : pic(q2, "lg")}<b>${esc(q2.n)}</b><small>is yours${e.k === "won" ? " (auction)" : ""} for ${money(e.amt)}${e.cp ? " 🏷️ coupon" : ""}</small>`, "own", 1500); FX.burst(cosOf(me).fx, [PCOL(me), "#ffd84a", "#fff"], 26, centerOfSq(e.sq)); await wait(900, e); }
        else FX.chip(`${av(st.pl[e.p].tok, "sm")} <b>${nm(e.p)}</b> bought ${art} <b>${esc(short(q2.n))}</b> · ${money(e.amt)}`, 2400);
        await wait(500, e); break;
      }
      case "pass": case "nobid": await wait(420, e); break;
      case "auction": Sfx.play("card"); Vox.play("readysetgo"); await wait(500, e); break;
      case "raise": Sfx.play("cash"); if (e.p !== me) FX.chip(`🔨 ${esc(st.pl[e.p] ? st.pl[e.p].n : "?")} bids <b>${money(e.amt)}</b>`, 1600); await wait(isBot(e.p) ? 380 : 520, e); break;
      case "apass": if (!e.auto && e.p !== me) FX.chip(`🔨 ${esc(st.pl[e.p] ? st.pl[e.p].n : "?")} drops out`, 1300); await wait(e.auto ? 60 : 260, e); break;
      case "pay": {
        Board.floatText(pos[e.p], "−" + money(e.amt), false); if (e.to >= 0) setTimeout(() => Board.floatText(pos[e.to], "+" + money(e.amt), true), 300);
        Sfx.play(e.why === "rent" && e.amt >= 300 ? "bad" : "pay"); renderPlayers();
        if (e.why === "rent") {
          if (e.amt >= 400) Vox.play("ohhh");
          if (e.to >= 0 && (mine || e.to === me || e.amt >= 150)) FX.coins(e.p, e.to, Math.min(12, 3 + Math.round(e.amt / 60)));
          const sq = pos[e.p];
          if (mine && POLY.OWN.includes(sq)) await Spot.open(sq, { st, status: `💸 You paid <b class="bad-t">${money(e.amt)}</b> rent to ${pname(st, e.to)}`, auto: 2600 * paceF() });
          else if (e.to === me) FX.chip(`💰 ${nm(e.p)} paid you <b class="ok-t">${money(e.amt)}</b> for <b>${esc(short(SQ[sq].n))}</b>`, 2600);
        }
        await wait(e.why === "rent" ? 700 : 520, e); break;
      }
      case "get": case "pot": Board.floatText(pos[e.p], "+" + money(e.amt), true); Sfx.play("cash"); renderPlayers(); await wait(450, e); break;
      case "card": {   // a card can bring its own clip, voice line, song or stamp (see CARDS in poly/engine.js)
        const cd = POLY.CARDS[e.deck][e.c] || {};
        if (Cam.zoomed) { Cam.reset(); await sleep(320); }   // the card needs the whole board
        showCard(e); Sfx.play("flip");
        const shown = cd.clip ? Clips.play(cd.clip) : false;
        if (!shown && cd.vo) Vox.play(cd.vo);
        if (cd.mus) Music.bonus(cd.mus[0], cd.mus[1], cd.mus[2]);
        if (cd.stamp) Stamp(cd.stamp);
        await cardWait(e); break;
      }
      case "jail": {
        delete tele[e.p];
        const el = $("t" + e.p); if (el) el.classList.add("jump"); pos[e.p] = 10; Board.tokens(st, pos, e.p); Sfx.play("jail"); FX.bars(10);
        if (mine) FX.glitch("📵 CALL DROPPED"); if (!Clips.play("jail")) Vox.play("sadnews");
        await wait(mine ? 1400 : 900, e); if (el) el.classList.remove("jump"); break;
      }
      case "free": Sfx.play("build"); if (mine) FX.chip("🔓 You’re out of <b>We Are Committed</b>!", 2000); await wait(400, e); break;
      case "stay": case "jail3": case "speed": Sfx.play("bad"); await wait(600, e); break;
      case "set": {
        const g = GROUPS[e.g]; POLY.GSQ[e.g].forEach(x => Board.flash(x, g.col));
        if (mine) {
          setHint[st.turns] = 1; Music.bonus("cheer", 16); FX.burst(cosOf(me).fx, [g.col, "#ffffff", "#ffd84a"], 70);
          await FX.pop(`✨ <b>${esc(g.title)}</b><small>The whole ${esc(g.name.toLowerCase())} set is yours! Rent doubles, and you can upgrade it now: tap 🏗️ Upgrade.</small>`, "set", 2600);
        } else FX.chip(`✨ ${nm(e.p)} completed <b>${esc(g.title)}</b>`, 2600);
        if (!Clips.play("set")) Vox.play("hooray"); await wait(500, e); break;
      }
      case "build": {
        Board.draw(st, hl); Board.flash(e.sq, "#ffc85788"); Sfx.play("build");
        const lv = $("c" + e.sq) && $("c" + e.sq).querySelector(".lv"); if (lv) { lv.classList.remove("pop"); void lv.offsetWidth; lv.classList.add("pop"); }
        if (e.lvl === 5) { if (!Clips.play("max")) Vox.play("enjoyshow"); if (mine) Music.bonus("fire", 16, "chorus"); }
        if (mine) await FX.level(e.sq, e.lvl);
        else FX.chip(`🏗️ ${nm(e.p)} upgraded <b>${esc(short(SQ[e.sq].n))}</b>: ${esc(SQ[e.sq].u[e.lvl - 1])}`, 2400);
        renderPlayers(); await wait(260, e); break;
      }
      case "sell": case "mort": case "unmort": Board.draw(st, hl); Sfx.play(e.k === "unmort" ? "cash" : "pay"); renderPlayers(); await wait(300, e); break;
      case "bagelup": Board.draw(st, hl); Sfx.play("bagel"); Vox.play("heylook"); await wait(500, e); break;
      case "bagel": Board.draw(st, hl); Sfx.play(e.b === "gold" || e.b === "blessed" ? "bagel" : "bad"); if (e.b === "blessed") Vox.play("hooray");
        if (e.amt) Board.floatText(pos[e.p], (e.b === "red" ? "−" : "+") + money(e.amt), e.b !== "red");
        if (e.b === "gold" || e.b === "blessed") FX.confetti(["#ffd84a", "#fff3b0", "#e8a400"], 30, centerOfSq(pos[e.p]));
        if ((e.b === "gold" || e.b === "blessed") && e.p === me && !watching && st.pl[me] && window.BACStamps && !BACStamps.found("poly")) { const sq = document.querySelector('[data-sq="' + pos[e.p] + '"]'); BACStamps.bagel("poly", sq || null); }
        renderPlayers(); await wait(900, e); break;
      case "bagelgone": Board.draw(st, hl); await wait(200, e); break;
      case "timup": Board.draw(st, hl); Board.flash(e.sq, "#ff2b4a88"); Sfx.play("bad"); if (!Clips.play("timup")) Vox.play("watching"); Music.bonus("tim", 24); await FX.timrek(!mine); break;
      case "timmeet": Sfx.play("bad"); Clips.play("timmeet"); await wait(800, e); break;
      case "timbeat": await Dice3.one(e.d, isBot(e.p)); Sfx.play("win"); Board.draw(st, hl); Board.floatText(pos[e.p], "+" + money(e.amt), true); FX.confetti(["#ffd84a", "#3ddc97", "#fff"], 50);
        banner(mine ? "🏆 You beat Timrek! The chair is safe." : "🏆 " + nm(e.p) + " beat Timrek!"); if (!Clips.play("timbeat")) Vox.play("ohhh"); Music.bonus("boss", 20); renderPlayers(); await wait(1200, e); break;
      case "timwin": await Dice3.one(e.d, isBot(e.p)); Sfx.play("bad"); Board.floatText(pos[e.p], "−" + money(e.amt), false); if (!Clips.play("timwin")) Vox.play("sofunny"); renderPlayers(); await wait(1000, e); break;
      case "timpay": Sfx.play("pay"); Board.floatText(pos[e.p], "−" + money(e.amt), false); renderPlayers(); await wait(600, e); break;
      case "timleave": Board.draw(st, hl); Clips.play("timleave"); await wait(700, e); break;
      case "timnone": Vox.play("nothing"); await wait(300, e); break;
      case "frozen": Sfx.play("bad"); await wait(700, e); break;
      case "skip": Sfx.play("bad"); await wait(500, e); break;
      case "allget": st.pl.forEach((p, i) => { if (!p.out) Board.floatText(pos[i], "+" + money(e.amt), true); }); Sfx.play("cash"); renderPlayers(); await wait(700, e); break;
      case "lap1": case "norent": await wait(450, e); break;
      case "owe": Sfx.play("bad"); await wait(350, e); break;
      case "offer": if (e.to === me) { Sfx.play("turn"); FX.chip(e.bet ? `⚔️ ${nm(e.p)} challenged you to a bet!` : `🤝 ${nm(e.p)} sent you a trade offer`, 2600); } await wait(200, e); break;
      case "trade": Vox.play("guarantee"); Board.draw(st, hl); renderPlayers(); if (tab === "trades") renderPane();
        if (e.p === me || e.to === me) await FX.trade(true, e.p, e.to, st); else { Sfx.play("cash"); FX.chip(`🤝 ${nm(e.p)} and ${nm(e.to)} made a trade`, 2400); }
        await wait(300, e); break;
      case "reject": if (tab === "trades") renderPane(); if (e.p === me) await FX.trade(false, e.p, e.to, st); await wait(200, e); break;
      case "bankrupt": Sfx.play("bad"); if (!Clips.play("out") && e.why !== "resign") Vox.play("fiddle");
        Board.draw(st, hl); renderPlayers(); await FX.glitch(`${e.why === "resign" ? "🏳️" : "💀"} ${nm(e.p)} ${e.why === "resign" ? "resigned" : "is out of the call"}`); break;
      case "dealt": Board.draw(st, hl); renderPlayers(); await wait(250, e); break;
      case "turn": hl = -1; renderTurnBits(e.p); if (mine && !over) { Sfx.play("turn"); FX.pop("🎲 <b>Your turn</b>", "turn", 750); } await wait(260, e); break;
      case "round": await applyStage(true); await wait(150, e); break;
      case "win": over = true; Sfx.play("win"); Board.draw(st, -1); renderPlayers(); FX.burst(e.p >= 0 ? cosOf(e.p).fx : "", ["#ffd84a", "#3ddc97", "#8ab4ff", "#ff6fc2", "#fff"], 120); await wait(900, e); await gameOver(); break;
      case "left": Vox.play("seeyou"); await wait(200, e); break;
      // 2.0
      case "snake": Board.floatText(pos[e.p], "+" + money(e.amt), true); Sfx.play("win"); if (mine) { FX.pop("🐍 <b>SNAKE EYES!</b><small>+" + money(e.amt) + "</small>", "dbl", 1300); FX.confetti(["#3ddc97", "#ffd84a", "#fff"], 40); } renderPlayers(); await wait(500, e); break;
      case "triples": Sfx.play("win"); FX.pop("🎯 <b>TRIPLES!</b><small>" + (mine ? "tap any square to go there" : nm(e.p) + " can go anywhere") + "</small>", "dbl", 1400); await wait(900, e); break;
      case "buspick": Sfx.play("whoosh"); await wait(200, e); break;
      case "warp": tele[e.p] = 1; await wait(150, e); break;
      case "callmv": Vox.play("welcome"); FX.chip(`📞 Mortimer calls ${nm(e.p)} on to <b>${esc(short(SQ[e.to].n))}</b>`, 2200); await wait(500, e); break;
      case "callnone": await wait(300, e); break;
      case "again": if (mine) FX.pop("🔁 <b>Roll again!</b>", "dbl", 900); await wait(300, e); break;
      case "home": Board.floatText(pos[e.p], "+" + money(e.amt) + " 🏠", true); Sfx.play("cash"); renderPlayers(); await wait(450, e); break;
      case "runin": {
        [e.p, e.o].forEach(i => { const t = $("t" + i); if (t) { t.classList.remove("jump"); void t.offsetWidth; t.classList.add("jump"); setTimeout(() => t.classList.remove("jump"), 600); } });
        Sfx.play("dice"); if (e.w >= 0 && e.amt) { const l2 = e.w === e.p ? e.o : e.p; Board.floatText(pos[l2], "−" + money(e.amt), false); setTimeout(() => Board.floatText(pos[e.w], "+" + money(e.amt), true), 250); FX.coins(l2, e.w, 4); }
        FX.chip(`⚔️ Run-in! ${nm(e.p)} 🎲${e.d[0]} vs ${nm(e.o)} 🎲${e.d[1]}${e.w < 0 ? ": a tie" : ""}`, 2400); renderPlayers(); await wait(800, e); break;
      }
      case "ironblock": case "ironround": Sfx.play("build"); Board.flash(e.sq, "#ffd84a88"); if (mine || e.p === me) await FX.pop("🦸 <b>" + (e.k === "ironround" ? "IRONMAN ROUND" : "IRONMAN SUIT") + "</b><small>" + money(e.amt) + " rent blocked</small>", "own", 1300); else FX.chip(`🦸 ${nm(e.p)} dodged ${money(e.amt)} rent`, 2200); await wait(300, e); break;
      case "itemget": { const I = ITEMS2(e.it); Sfx.play("bagel"); renderPlayers(); if (mine) { await FX.pop(`<span class="itbig">${I.e}</span><b>${esc(I.n)}</b><small>${esc(I.d)}</small><small class="ithow">${POLY.ITEMS[e.it] && POLY.ITEMS[e.it].pass ? "Works by itself: nothing to tap." : "Use it on your turn, before you roll: tap it above 🎲 Roll."}</small>`, "own item", 2600); itemTip(); } else FX.chip(`${I.e} ${nm(e.p)} got ${I.a} <b>${esc(I.n)}</b>`, 2200); await wait(200, e); break; }
      case "itemfull": Board.floatText(pos[e.p], "+" + money(e.amt), true); Sfx.play("cash"); renderPlayers(); await wait(400, e); break;
      case "item": { const I = ITEMS2(e.it); Sfx.play("card"); renderPlayers(); banner(`${I.e} ${nm(e.p)} used <b>${esc(I.n)}</b>${POLY.ITEMS[e.it] && POLY.ITEMS[e.it].t === "pl" && st.pl[e.t] ? " on " + nm(e.t) : ""}`, 2000); await wait(650, e); break; }
      case "mirror": Sfx.play("flip"); FX.pop("🪞 <b>BOUNCED BACK!</b><small>takes ones to knows ones</small>", "dbl", 1300); await wait(500, e); break;
      case "tswap": FX.poof(pos[e.p]); FX.poof(pos[e.o]); pos[e.p] = e.b; pos[e.o] = e.a; Board.tokens(st, pos, e.p); Sfx.play("whoosh"); await wait(600, e); break;
      case "ufo": FX.poof(e.from); pos[e.p] = e.to; Board.tokens(st, pos, e.p); FX.poof(e.to); Sfx.play("whoosh"); await wait(700, e); break;
      case "magnet": e.sqs.forEach(sq => FX.poof(sq)); Sfx.play("bagel"); await wait(400, e); break;
      case "dropup": Board.draw(st, hl); Sfx.play(e.b === "box" ? "card" : "bagel"); e.sqs.forEach(sq => Board.flash(sq, e.b === "box" ? "#b07cff88" : "#ffd84a88")); await wait(450, e); break;
      case "dropgone": Board.draw(st, hl); await wait(100, e); break;
      case "chaos": { const extra = e.c === "ironman" && st.pl[e.p] ? `<div class="cxwho">${av(st.pl[e.p].tok, "md")} <b>${nm(e.p)}</b> is Ironman!</div>` : ""; renderCenter(); await FX.chaos(e.c, extra, PSet.pace === "quick"); renderCenter(); await wait(200, e); break; }
      case "hop": e.moves.forEach(m => { FX.poof(m[1]); pos[m[0]] = m[2]; }); Board.tokens(st, pos, -1); e.moves.forEach(m => FX.poof(m[2])); Sfx.play("whoosh"); await wait(800, e); break;
      case "pswap": Board.draw(st, hl); Board.flash(e.a[1], PCOL(e.b[0])); Board.flash(e.b[1], PCOL(e.a[0])); Sfx.play("whoosh"); renderPlayers(); await wait(900, e); break;
      case "jarup": Board.draw(st, hl); Board.flash(20, "#ffd84a88"); Sfx.play("cash"); await wait(500, e); break;
      case "chaosnone": await wait(200, e); break;
      case "ot": Sfx.play("bad"); banner(`⏰ <b>OVERTIME</b> · all rent ×${e.m}`, 2600); Board.draw(st, hl); await wait(900, e); break;
      case "minigo": { const m = POLY.MINIS[e.g] || {}; Sfx.play("whoosh"); Music.bonus("cheer", 6); await FX.pop(`<span class="itbig">${m.e || "🎮"}</span><b>MINIGAME!</b><small>${esc(m.n || "")}</small>`, "own item", 1500); break; }
      case "mpick": miniWaitUpdate(); await wait(60, e); break;
      case "minires": await miniResults(e); renderPlayers(); break;
      case "duel": if (e.p === me || e.to === me) Sfx.play("turn"); await wait(200, e); break;
      case "dpick": await wait(60, e); break;
      case "dtie": { const d = (st.duels || []).find(x => x.id === e.id); if (d && (d.from === me || d.to === me)) { delete duelBusy[e.id]; FX.pop(`✊ <b>TIE!</b><small>both picked ${RPS[e.picks[0]]}. Pick again!</small>`, "dbl", 1300); } await wait(300, e); break; }
      case "betres": { delete duelBusy[e.id]; Board.draw(st, hl); renderPlayers(); await FX.bet(e, st, me); if (tab === "trades") renderPane(); break; }
      default: await wait(60, e);
    }
  }
  function centerOfSq(sq) { const c = $("c" + sq); if (!c) return null; const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

  /* ---------- drawing ---------- */
  function render() { if (!$("pls")) return; renderPlayers(); Board.draw(st, hl); Board.tokens(st, pos, st.cur); applyRings(); renderCenter(); renderTabs(); renderPane(); }
  function renderTurnBits(p) {
    const cur = st.pl[p === undefined ? st.cur : p];
    const cx = st.cx && st.cx.r === st.round && POLY.CHAOS[st.cx.k], otm = POLY.otMult(st);
    $("crd").innerHTML = over ? "Game over" : "Round " + Math.min(st.round, st.set.rounds || 999) + (st.set.rounds ? " of " + st.set.rounds : "")
      + (cx ? ` <span class="cxb" title="${esc(cx.d)}">${cx.e} ${esc(cx.n)}</span>` : "") + (otm > 1 ? ` <span class="otb" title="Overtime: rent is multiplied">⏰ rent ×${otm}</span>` : "");
    $("cwho").innerHTML = over ? "" : `${av(cur.tok, "sm")} ${(p === undefined ? st.cur : p) === me ? "<b>Your turn</b>" : pname(st, p === undefined ? st.cur : p) + "’s turn"}`;
  }
  function renderPlayers() {
    const host = $("pls"); if (!host) return;
    const topW = Math.max(1, ...st.pl.map((p, i) => (p.out ? 0 : POLY.worth(st, i))));   // the net-worth bars are relative to whoever is worth the most
    host.innerHTML = st.pl.map((p, i) => {
      const seat = G && G.seats[i], icons = [p.jail ? "⛓️" : "", p.frz ? (p.frz === 2 ? "💤" : "❄️") : "", p.lag ? "🐌" : "", st.cx && st.cx.k === "ironman" && st.cx.r === st.round && st.cx.p === i ? "🦸" : "", p.goo[0] + p.goo[1] ? "🎟️".repeat(p.goo[0] + p.goo[1]) : "", p.bot ? "🤖" : "", seat && seat.auto ? "💤" : "", p.out ? "💀" : "", st.win === i ? "🏆" : ""].join("")
        + ((p.it || []).length ? `<span class="pits">${p.it.map(k => `<i title="${esc(ITEMS2(k).n)}">${ITEMS2(k).e}</i>`).join("")}</span>` : "");
      const props = POLY.OWN.filter(x => st.own[x] === i), up = p.cash > (shownCash[i] ?? p.cash) ? " up" : p.cash < (shownCash[i] ?? p.cash) ? " dn" : "", free = watching && takeable().includes(i), cs = cosOf(i), ttl = PolyProg.titleName(cs.title);
      const sets = GROUPS.map((g, gi) => POLY.groupFull(st.own, gi, i) ? `<i class="setdot" style="--gc:${g.col}" title="${esc(g.title)}"></i>` : "").join("");
      return `<div class="pl${i === st.cur && !over ? " cur" : ""}${p.out ? " out" : ""}${cs.ring && cs.ring !== "none" ? " r-" + cs.ring : ""}" data-pl="${i}" style="--tc:${PCOL(i)}">${av(p.tok, "md")}<div class="nm">${esc(p.n)}${i === me && p.n !== "You" ? " (you)" : ""}${ttl ? ` <span class="ttl sm">${esc(ttl)}</span>` : ""}<small>${props.length} propert${props.length === 1 ? "y" : "ies"}${sets ? " · " + sets : ""} · worth ${money(POLY.worth(st, i))}${p.bot && !(seat && seat.id) ? " · " + BOTLV[p.bot] : ""}${seat && seat.left ? " · left" : ""}${seat && seat.joined ? " · took over" : ""}${free ? ' · <b class="ok-t">🪑 take this seat</b>' : ""}</small></div><span class="st">${icons}</span><span class="cash${up}">${money(p.cash)}</span>${p.out ? "" : `<i class="wbar" style="--w:${Math.max(4, Math.round(POLY.worth(st, i) / topW * 100))}%"></i>`}</div>`;
    }).join("");
    shownCash = st.pl.map(p => p.cash);
  }
  function renderCenter() {
    if (!$("cacts")) return;
    renderTurnBits();
    const l = L(), free = !busy && !acting && !over && st.pl[me] && !st.pl[me].out && !gaveUp();
    let a = "";
    if (free) {
      if (pick) a += `<button class="sm" data-g="pickcancel">✕ Cancel</button>`;
      else {
      const held = (st.pl[me].it || []).filter(k => POLY.ITEMS[k]);
      if (l.roll && held.length) {   // your items: tap one to see what it does and use it (one a turn, before you roll). Some work by themselves.
        const can = new Set(l.items), usedNow = st.pl[me].usedIt === st.turns;
        a += `<div class="itbar"><span class="ithint">🎁 ${can.size ? "Tap an item to see what it does and use it, before you roll (one a turn)" : usedNow ? "You’ve used an item this turn" : "Your items"}</span>${held.map(k => { const I = ITEMS2(k), pass = POLY.ITEMS[k].pass; return `<button class="itb${can.has(k) ? "" : " off"}" data-g="iteminfo" data-k="${k}"><span>${I.e}</span>${esc(I.n)}${pass ? "<small>works by itself</small>" : ""}</button>`; }).join("")}</div>`;
      }
      if (l.roll) a += (l.jail ? `${l.card ? '<button data-g="card">🎟️ Use a BAC Invite</button>' : ""}${l.bail ? `<button data-g="bail">💵 Pay ${money(l.bailAmt)}</button>` : ""}` : "") + `<button class="pri big rollb" data-g="roll"><span>🎲 ${l.jail ? "Roll for doubles" : "Roll"}</span><small>${KEYS ? "hold to shake, or press Space" : "hold to shake, let go to throw"}</small></button>`;
      if (l.bus && st.bus) { const b = st.bus, n = v => (v === 2 ? b.d[0] + b.d[1] : b.d[v]) + (b.plus || 0), dir = b.rev ? "back " : ""; a += `<button class="pri" data-g="bus" data-v="0">🚂 ${dir}${n(0)}</button><button class="pri" data-g="bus" data-v="1">🚂 ${dir}${n(1)}</button><button class="pri big" data-g="bus" data-v="2">🚂 ${dir}${n(2)} (both)</button>`; }
      if (l.warp) a += '<span class="small warn-t">🎯 Tap any square on the board</span>';
      if (l.mini && !Mini.isOpen()) a += '<button class="pri big" data-g="miniplay">🎮 Play the minigame</button>';
      if (l.duels.length) a += `<button class="pri" data-g="duelplay">⚔️ Play your bet${l.duels.length > 1 ? "s" : ""}</button>`;
      }
      if (l.decline && !pick) { const sq = st.pl[me].pos, raise = l.buyRaise && (l.mort.length || l.sell.length); a += `<button class="ok big" data-g="buy" ${l.buy ? "" : "disabled"}>Buy · ${money(l.price)}</button><button data-g="decline">${st.set.auction ? "🔨 Auction it" : "Pass"}</button>${raise ? `<button data-g="spot" data-sq="${sq}">🏦 Raise ${money(l.price - st.pl[me].cash)}</button>` : `<button class="sm" data-g="spot" data-sq="${sq}">🔍 Look</button>`}`; }
      if (l.tim) a += `<button class="bad big" data-g="fight">⚔️ Fight (roll ${l.timNeed}+)</button><button data-g="terms">📜 Agree to his terms (${money(l.timTerms)})</button>`;
      if (l.bid) a += `<button class="pri big" data-g="bidopen">🔨 ${st.auc && st.auc.open ? "Your bid" : "Place your bid"}</button>`;
      if (l.owe) a += l.bankrupt ? '<button class="bad big" data-g="bankruptask">Go bankrupt</button>'
        : (l.pay ? `<button class="ok big" data-g="pay">Pay ${money(st.debt.amt)}</button><button class="sm" data-g="raiseopen">💸 Sell more</button>` : `<button class="pri big" data-g="raiseopen">💸 Raise ${money(st.debt.amt - st.pl[me].cash)}</button>${PSet.pace === "quick" ? '<button data-g="autoraise">🏦 Raise it for me</button>' : ""}`)
          + '<button class="sm ghost" data-g="giveupask">🏳️ Give up</button>';
      if (l.end) a += `<button class="pri big endb" data-g="end" title="${KEYS ? "Or press Space or Enter" : ""}">End turn ➜${KEYS ? "<small>or press Space</small>" : ""}</button>`;
      if (l.manage && l.build.length) a += `<button class="upg${setHint[st.turns] ? " glow" : ""}" data-g="build">🏗️ Upgrade</button>`;
      if (l.manage) a += '<button class="sm" data-g="tradeopen">🤝 Trade</button>';
    }
    let msg = lastMsg;
    if (free && l.decline) { const sq = st.pl[me].pos, s2 = SQ[sq]; msg = `<b>${esc(s2.n)}</b> is for sale. ${s2.t === "p" ? "Rent " + money(s2.rent[0]) + ", " + money(s2.rent[0] * 2) + " with the whole set." : s2.t === "rr" ? "BAC videos pay more the more you own." : "Rent is 4× the dice, 10× with both SMPs."}${l.buy ? "" : ' <span class="bad-t">You can’t afford it.</span>'}`; }
    else if (free && l.tim) { const sq = st.tim.sq, o = st.own[sq]; msg = `<img class="timmsg" src="img/timrek.png" alt=""><b>Timrek the Terrible</b> has the host chair at <b>${esc(SQ[sq].n)}</b>. Roll ${l.timNeed} or more on one die to beat him: <span class="ok-t">+${money(l.timAmt)}</span>. Lose and you pay ${money(l.timLoss)}.${o >= 0 && o !== me ? " (While he sits there, " + esc(st.pl[o].n) + " earns nothing from it…)" : ""}`; }
    else if (free && pick) msg = pick.msg;
    else if (free && l.bus && st.bus) msg = `🚂 <b>Harpy Express!</b> Ride one die or both${st.bus.rev ? " (backwards: it’s a Reverse Call round)" : ""}. Tap a square to see what’s there.`;
    else if (free && l.warp) msg = `🎯 <b>Triples!</b> Pick any square on the board to jump there. (Passing Welcome In! still pays.)`;
    else if (st.ph === "mini" && st.mini && !over) { const m = POLY.MINIS[st.mini.g] || {}, left = POLY.needs(st).filter(i => i !== me); msg = `🎮 <b>Minigame: ${esc(m.n || "")}</b>${l.mini ? " · your turn to play!" : left.length ? `<br><span class="muted"><span class="spin"></span> Waiting for ${left.map(i => esc(st.pl[i].n)).join(", ")}</span>` : ""}`; }
    else if (free && l.owe) msg = `You owe <b>${money(st.debt.amt)}</b>${st.debt.to >= 0 ? " to " + pname(st, st.debt.to) : ""} and have ${money(st.pl[me].cash)}. ${l.bankrupt ? '<span class="bad-t">Even selling everything won’t cover it.</span>' : l.pay ? '<span class="ok-t">You have enough now.</span>' : "Pick what to sell or mortgage to raise the rest."}`;
    else if (gaveUp() && !over) msg = `${lastMsg}<br><span class="muted">🤖 A bot is playing your seat now.</span>`;
    else if (free && l.end && l.build.length) msg = `${lastMsg}<br><span class="warn-t">🏗️ You can upgrade ${l.build.length === 1 ? esc(short(SQ[l.build[0]].n)) : l.build.length + " properties"} before you end your turn.</span>`;
    else if (!busy && !over && !myTurnish()) {
      const need = POLY.needs(st).filter(i => i !== me);
      if (need.length && st.ph === "bid" && st.auc && st.auc.open) msg = `🔨 <b>${esc(SQ[st.auc.sq].n)}</b> is up for auction. ${st.auc.lead >= 0 ? "Highest bid " + money(st.auc.hi) + " (" + pname(st, st.auc.lead) + ")." : "No bids yet."}<br><span class="muted"><span class="spin"></span> ${esc(st.pl[need[0]].n)} is deciding…</span>`;
      else if (need.length && st.ph === "bid") msg = `${lastMsg}<br><span class="muted"><span class="spin"></span> Sealed bids: waiting for ${need.map(i => esc(st.pl[i].n)).join(", ")}</span>`;
      else if (need.length) msg = `${lastMsg}<br><span class="muted"><span class="spin"></span> ${esc(st.pl[need[0]].n)} is ${st.ph === "owe" ? "raising money" : st.ph === "buy" ? "deciding" : st.ph === "tim" ? "facing Timrek" : st.ph === "bus" ? "picking a die" : st.ph === "warp" ? "picking a square" : "playing"}…</span>`;
    }
    $("cmsg").innerHTML = msg;
    const pk = $("timpeek"); if (pk) pk.hidden = !st.tim || over || st.ph === "tim";   // Timrek watches from the corner while he holds a chair (during a fight he's in the message instead)
    if (watching && !over) a = `<div class="small muted" style="width:100%;text-align:center">👀 You’re watching${takeable().length ? ". Tap a 🤖 bot to take over its seat." : "."}</div>`;
    if (myAuto()) a = `<div class="small warn-t" style="width:100%;text-align:center">💤 You stopped playing your turns, so a bot is playing for you. <span id="gracetx">${graceTxt()}</span></div><button class="pri" data-g="back">👋 I’m back</button>` + a;
    if (gaveUp() && !over && !acting) a = '<div class="small muted" style="width:100%;text-align:center">🤖 A bot is playing your seat now.</div><button class="pri" data-g="skipend">⏩ Skip to the end</button><button class="sm" data-g="menu">🏠 Menu</button>';
    const html = a || (acting ? '<span class="spin"></span>' : "");
    if ($("cacts").innerHTML !== html) $("cacts").innerHTML = html;
    Board.mark(free && l.manage && !pick ? l.build : [], "canbuild");
    Board.mark(free && (l.warp || (pick && pick.sqs)) ? (pick && pick.sqs ? pick.sqs : SQ.map((x, i) => i).filter(i => i !== st.pl[me].pos)) : [], "pick");
    tickTimer();
  }
  function tickTimer() {
    const el = $("ctm"); if (!el) return;
    if (mode !== "online" || !G || !G.dl || over) { el.textContent = ""; return; }
    const gt = $("gracetx"); if (gt && myAuto()) { const h = graceTxt(); if (gt.innerHTML !== h) gt.innerHTML = h; }
    const left = Math.max(0, Math.round((G.dl - G.now - (Date.now() - gotAt)) / 1000)), need = POLY.needs(st);
    el.textContent = need.length ? `⏱ ${need.includes(me) ? "Your" : esc(st.pl[need[0]].n) + "’s"} time: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}${need.includes(me) && left < 15 ? " · hurry, the game will play for you!" : ""}` : "";
  }
  setInterval(() => { if (mode) tickTimer(); }, 1000);
  function renderTabs() {
    const inc = st.trades.filter(t => t.to === me).length + POLY.duelsFor(st, me).length;
    const T = watching ? [["log", "📜 Log"]] : [["log", "📜 Log"], ["mine", "🏠 My stuff"], ["trades", "🤝 Trades" + (inc ? ` <i class="badge">${inc}</i>` : "")]];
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
  const artOf = (x, cls) => (SQ[x].t === "rr" ? thumb(SQ[x], cls) : pic(SQ[x], cls));
  function mineHTML() {
    const l = L(), mine = POLY.OWN.filter(x => st.own[x] === me), p = st.pl[me];
    if (!p) return "";
    let h = `<div class="row small muted" style="margin-bottom:6px">Cash ${money(p.cash)} · net worth ${money(POLY.worth(st, me))}${p.goo[0] + p.goo[1] ? " · 🎟️ " + (p.goo[0] + p.goo[1]) + " BAC Invite" + (p.goo[0] + p.goo[1] > 1 ? "s" : "") : ""}</div>`;
    if (!mine.length) return h + '<p class="muted">You don’t own anything yet. Land on a property and buy it!</p>';
    if (l.build.length) h += '<button class="upg" data-g="build" style="width:100%;margin-bottom:6px">🏗️ Upgrade your sets</button>';
    else if (!l.manage && !l.raise) h += '<p class="small muted" style="margin:0 0 6px">You can upgrade, sell and mortgage on your own turn.</p>';
    const groups = {};
    mine.forEach(x => { const k = SQ[x].t === "p" ? "g" + SQ[x].g : SQ[x].t; (groups[k] = groups[k] || []).push(x); });
    Object.keys(groups).sort().forEach(k => {
      const L2 = groups[k], g = k[0] === "g" ? +k.slice(1) : -1;
      h += `<div class="ghead">${g >= 0 ? esc(GROUPS[g].title) + " · " + esc(GROUPS[g].name.toLowerCase()) + (POLY.groupFull(st.own, g, me) ? " ✨ complete" : " · " + L2.length + "/" + POLY.GSQ[g].length) : k === "rr" ? "BAC videos" : "BeagleSMP & StumSMP"}</div>`;
      L2.forEach(x => {
        const b = [];
        if (l.sell.includes(x)) b.push(`<button class="sm" data-pa="sell" data-sq="${x}">⬇️ +${money(GROUPS[SQ[x].g].house / 2)}</button>`);
        if (l.mort.includes(x)) b.push(`<button class="sm" data-pa="mort" data-sq="${x}">🏦 +${money(SQ[x].price / 2)}</button>`);
        if (l.unmort.includes(x)) b.push(`<button class="sm" data-pa="unmort" data-sq="${x}">Pay off ${money(POLY.unmortCost(x))}</button>`);
        const lv = st.lvl[x], sub = st.mort[x] ? "mortgaged" : SQ[x].t === "p" ? (lv ? `<span class="hs">${Board.houses(lv)}</span> ${esc(SQ[x].u[lv - 1])} · ` : "") + "rent " + money(POLY.rentOf(st, x, 7)) : "rent " + (SQ[x].t === "ut" ? (POLY.UT.every(u => st.own[u] === me) ? "10" : "4") + "× dice" : money(POLY.rentOf(st, x, 7)));
        h += `<div class="prop${st.mort[x] ? " m" : ""}" style="--gc:${g >= 0 ? GROUPS[g].col : "#d9ffff"}">${artOf(x, "sm")}<div class="grow" data-g="card-info" data-sq="${x}"><b>${esc(SQ[x].n)}</b><small>${sub}</small></div>${b.join("")}</div>`;
      });
    });
    return h;
  }
  function tradesHTML() {
    let h = "";
    const inc = st.trades.filter(t => t.to === me), out = st.trades.filter(t => t.from === me);
    if (!st.pl[me]) return h;
    if (!st.pl[me].out && !over) h += `<div class="row" style="margin-bottom:8px;flex-wrap:nowrap"><button class="pri" data-g="tradeopen" style="flex:1">🤝 New trade</button>${st.set.bets ? '<button class="pri" data-g="betopen" style="flex:1">⚔️ New bet</button>' : ""}</div>`;
    const duels = (st.duels || []).filter(d => d.from === me || d.to === me);
    duels.forEach(d => { const o = d.from === me ? d.to : d.from, mine2 = d.from === me ? d.give : d.get, theirs = d.from === me ? d.get : d.give, need = d.picks[me] === undefined;
      h += `<div class="li tli bet"><div class="grow"><b>⚔️ Bet with ${esc(st.pl[o].n)} · ${BETN[d.g] || ""}</b><small>Win: ${sideText(st, theirs)}<br>Lose: ${sideText(st, mine2)}<br>${need ? "<b class='warn-t'>Your move!</b>" : "Waiting for " + esc(st.pl[o].n) + "…"}</small></div>${need ? `<button class="sm pri" data-g="duelgo" data-id="${d.id}">Play</button>` : ""}</div>`; });
    if (!inc.length && !out.length && !duels.length) h += `<p class="muted small">No offers right now. Trades can happen any time: swap properties to finish your sets, add commitment to sweeten the deal.${st.set.bets ? " Feeling lucky? ⚔️ Bet instead: you each put something up and a quick game decides who takes it all." : ""}</p>`;
    inc.forEach(t => { if (t.bet) { h += `<div class="li tli bet" style="flex-wrap:wrap"><div class="grow"><b>⚔️ ${esc(st.pl[t.from].n)} challenges you</b><small>${BETN[t.bet]}<br>Win: ${sideText(st, t.give)}<br>Lose: ${sideText(st, t.get)}</small></div><button class="sm" data-ta="view" data-id="${t.id}">See</button></div>`; return; } const im = impactLines(t, me).filter(x => /good|bad|warn/.test(x)).slice(0, 2).join(""); h += `<div class="li tli" style="flex-wrap:wrap"><div class="grow"><b>${esc(st.pl[t.from].n)} offers</b><small>They give: ${sideText(st, t.give)}<br>You give: ${sideText(st, t.get)}</small>${im ? `<ul class="timp sm">${im}</ul>` : ""}</div><button class="sm" data-ta="view" data-id="${t.id}">👀 Look</button><button class="sm ok" data-ta="accept" data-id="${t.id}">Accept</button><button class="sm bad" data-ta="reject" data-id="${t.id}">Decline</button></div>`; });
    out.forEach(t => { h += t.bet ? `<div class="li bet"><div class="grow"><b>⚔️ Your bet with ${esc(st.pl[t.to].n)}</b><small>${BETN[t.bet]}<br>Win: ${sideText(st, t.get)}<br>Lose: ${sideText(st, t.give)}<br>Waiting for an answer…</small></div><button class="sm" data-ta="cancel" data-id="${t.id}">Take back</button></div>`
      : `<div class="li"><div class="grow"><b>Your offer to ${esc(st.pl[t.to].n)}</b><small>You give: ${sideText(st, t.give)}<br>You get: ${sideText(st, t.get)}<br>Waiting for an answer…</small></div><button class="sm" data-ta="cancel" data-id="${t.id}">Take back</button></div>`; });
    return h;
  }
  function chatHTML() {
    const lines = (G ? G.chat : []).slice(-12).map(c => `<div>${c.s >= 0 && st.pl[c.s] ? pname(st, c.s) : ""} ${c.e === -1 ? "timed out twice, so a bot is playing for them until they’re back" + (G.set && G.set.pub === 1 ? " (after a minute, anyone watching can take their seat)" : "") : c.e === -2 ? "is back" : c.e === -3 ? "took over this seat 🪑" : emoHTML(c.e)}</div>`).join("");
    return `${watching ? '<p class="small muted" style="margin:0">Only players can send quick chat.</p>' : `<div class="emo">${POLY.EMOTES.map((e, i) => `<button data-emo="${i}">${emoHTML(i)}</button>`).join("")}</div>`}<div class="log" style="margin-top:8px;max-height:180px">${lines || '<div class="muted">Quick chat only: tap a line to send it.</div>'}</div>`;
  }
  function menuHTML() {
    const rules = rulesList(st.set).join(" · ");
    return `<div class="col"><div class="small muted">${esc(rules)}${mode === "online" && G ? " · " + G.set.timer + " s per move · code " + esc(G.code) : ""}</div>
      <button data-g="full">⛶ Big board${document.body.classList.contains("big") ? " (on)" : ""}</button><button data-g="settings">⚙️ Sound, pace and controls</button><button data-g="help">❓ How to play</button>
      ${over || watching ? "" : mode === "online" ? '<button class="bad" data-g="leaveask">🚪 Leave the game (a bot takes your seat)</button>' : gaveUp() ? "" : '<button class="bad" data-g="giveupask">🏳️ Give up (a bot plays your seat)</button>'}
      ${watching && !over ? `<p class="small muted" style="margin:0">👀 You’re watching. ${takeable().length ? "Tap a 🤖 bot in the player list to take over its seat." : "If a seat opens up, you can take it."}</p>` : ""}
      <button data-g="menu">${watching ? "👋 Stop watching" : "🏠 Back to the BACopoly menu" + (mode === "solo" && !over ? " (your game is saved)" : "")}</button></div>`;
  }

  /* ---------- after each batch of events: bots, prompts, music ---------- */
  function afterAnim() {
    if (!st) return;
    const l = L();
    if (!over) Music.scene(l.owe ? "owe" : st.ph === "bid" ? "bid" : st.pl[me] && st.pl[me].jail && !st.pl[me].out ? "wac" : finalStretch() ? "final" : "game");
    if (mode === "solo" && !over) {
      clearTimeout(botT);
      const need = POLY.needs(st), pend = POLY.pending(st);
      const b = need.find(i => isBot(i) || (i === me && gaveUp())) ?? pend.find(i => st.pl[i].bot && POLY.botDue(st, i));
      if (b !== undefined) { if (document.hidden) Promise.resolve().then(() => botStep(b)); else botT = setTimeout(() => botStep(b), (b === st.cur ? 150 : 240) * (PSet.pace === "quick" ? 0.6 : 1)); }   // bots decide quickly
    }
    if (over) return;
    if (buyOpen && !l.decline) Spot.close();   // the choice is gone (online: your time ran out and the game chose for you)
    if (l.bid && !modalOpen()) openBid();
    else if (st.auc && st.auc.open && modalOpen("bid")) openAuction();
    if (st.ph !== "bid" && modalOpen("bid")) closeModal("bid");
    if (l.owe && !l.pay && !modalOpen() && !busy) { const key = st.turns + ":" + st.debt.amt + ":" + st.debt.why; if (raiseKey !== key) { raiseKey = key; openRaise(); } }
    if (!l.owe && modalOpen("raise")) closeModal();
    // you landed somewhere you can buy: the property opens up big, with the choice right there
    if (l.decline && !modalOpen()) { const key = st.turns + ":" + st.pl[me].pos; if (spotKey !== key) { spotKey = key; buySpot(); } }
    else if (Cam.zoomed && !l.decline) Cam.reset();
    const off = st.trades.find(t => t.to === me && !seenOffer[t.id]);
    if (off && !modalOpen() && !busy && !Spot.open_ && !Mini.isOpen()) showOffer(off);
    if (st.ph === "mini" && st.mini && !over) { if (l.mini && !miniBusy && !watching) startMini(); else miniWaitUpdate(); }
    if (l.duels.length && !modalOpen() && !busy && !Mini.isOpen() && !Spot.open_) { const d = (st.duels || []).find(x => x.id === l.duels[0] && !duelBusy[x.id]); if (d) promptDuel(d); }
    if (pick && !l.roll) pick = null;
    const key = st.turns + ":" + st.ph;
    if (myTurnish() && chimed !== key && (st.ph === "roll" || st.ph === "buy" || st.ph === "mini")) { chimed = key; if (document.hidden) { try { document.title = st.ph === "mini" ? "🎮 Minigame! BACopoly" : "🎲 Your turn! BACopoly"; } catch (e) {} } }
    if (!myTurnish()) try { document.title = "BACopoly"; } catch (e) {}
  }
  function buySpot(upd) {
    const l = L(), sq = st.pl[me].pos, q2 = SQ[sq], price = l.price || q2.price, short = price - st.pl[me].cash, list = raiseHTML(l, "buy"), plan = !l.buy && l.buyRaise ? planRaise(price) : null;
    const acts = (plan ? `<button class="ok big" data-g="mortbuy" data-keep>🏦 Mortgage &amp; buy · ${money(price)}</button>` : `<button class="ok big" data-g="buy" ${l.buy ? "" : "disabled"}>Buy · ${money(price)}${price < q2.price ? ` <s class="muted">${money(q2.price)}</s>` : ""}</button>`)
      + `<button data-g="decline">${st.set.auction ? "🔨 Auction it" : "Pass"}</button>${plan ? `<p class="small spplan">This ${esc(planText(plan))}. Or pick what to mortgage yourself below.</p>` : ""}${list}`;
    const status = `🏷️ <b>For sale</b> · ${money(price)}${price < q2.price ? (POLY.cxOn(st, "sale") ? " (🏷️ Clearance Sale)" : " (🏷️ your coupon)") : ""}${l.buy ? "" : plan ? ` · <span class="bad-t">${money(short)} short</span>, but you can mortgage to buy it` : ' · <span class="bad-t">you can’t afford it</span>'} · you have ${money(st.pl[me].cash)}`;
    if (upd) { if (buyOpen) Spot.update({ status, acts }); return; }
    buyOpen = true;
    Spot.open(sq, { st, status, acts }).then(() => { buyOpen = false; if (st && !L().decline) Cam.reset(); });
  }
  function botStep(i) {
    if (busy || over || mode !== "solo") return;
    const a = POLY.bot(st, i, RNG, i === me && !st.pl[i].bot ? { afk: true, reject: true } : {}); if (!a) return;
    const r = POLY.act(st, i, a, RNG);
    if (r.error) { console.warn("bot move refused", a, r.error); return; }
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

  /* ---------- owing money: you pick what to sell or mortgage (🏦 Raise it for me is only offered on the quick pace) ---------- */
  function openRaise() {
    const l = L(); if (!l.owe || !st.debt) { if (modalOpen("raise")) closeModal(); return; }
    const d = st.debt, p = st.pl[me], have = p.cash, pct = Math.max(0, Math.min(100, Math.round(have / d.amt * 100)));
    const mine = POLY.OWN.filter(x => st.own[x] === me), rows = mine.map(x => {
      const b = [];
      if (l.sell.includes(x)) b.push(`<button class="sm" data-pa="sell" data-sq="${x}">⬇️ Sell ${esc(SQ[x].u[st.lvl[x] - 1])} <b class="ok-t">+${money(GROUPS[SQ[x].g].house / 2)}</b></button>`);
      if (l.mort.includes(x)) b.push(`<button class="sm" data-pa="mort" data-sq="${x}">🏦 Mortgage <b class="ok-t">+${money(SQ[x].price / 2)}</b></button>`);
      const why = !b.length ? (st.mort[x] ? "mortgaged" : POLY.mortErr(st, me, x) || "") : SQ[x].t === "p" && st.lvl[x] ? `<span class="hs">${Board.houses(st.lvl[x])}</span> rent ${money(POLY.rentOf(st, x, 7))}` : "rent " + money(POLY.rentOf(st, x, 7));
      return { x, h: `<div class="prop${st.mort[x] ? " m" : ""}${b.length ? "" : " dim"}" style="--gc:${SQ[x].t === "p" ? GROUPS[SQ[x].g].col : "#d9ffff"}">${artOf(x, "sm")}<div class="grow"><b>${esc(SQ[x].n)}</b><small>${why}</small></div><div class="col">${b.join("")}</div></div>`, ok: b.length };
    }).sort((a, b) => b.ok - a.ok).map(r => r.h).join("");
    modal(`<h2>💸 You owe ${money(d.amt)}</h2><p class="small muted" style="margin-top:0">${d.to >= 0 ? "To " + esc(st.pl[d.to].n) + ". " : ""}${l.bankrupt ? '<span class="bad-t">Even selling everything won’t cover it, so you’re out of the game.</span>' : "Choose what to sell or mortgage. Upgrades sell for half what they cost, and a mortgage gives you half the property’s price (it charges no rent until you pay it off)."}</p>
      <div class="rmeter${l.pay ? " ok" : ""}"><i style="width:${pct}%"></i><span>${money(have)} of ${money(d.amt)}${l.pay ? " ✔" : " · " + money(d.amt - have) + " to go"}</span></div>
      <div class="list" style="margin-top:8px">${rows || '<p class="muted">You don’t own anything to sell.</p>'}</div>
      <div class="row end" style="margin-top:12px">${l.bankrupt ? '<button class="bad" data-g="bankruptask">Go bankrupt</button>' : `<button class="sm ghost" data-g="giveupask">🏳️ Give up</button>${PSet.pace === "quick" && !l.pay ? '<button data-g="autoraise">🏦 Raise it for me</button>' : ""}<button data-x="1">Later</button><button class="${l.pay ? "ok big" : ""}" data-g="pay" ${l.pay ? "" : "disabled"}>Pay ${money(d.amt)}</button>`}</div>`, { kind: "raise", wide: true });
  }
  // solo, after you give up: play every bot move right away and jump to the result
  function finishNow() {
    if (mode !== "solo" || over || !st) return;
    clearTimeout(botT);
    let s = st;
    for (let n = 0; n < 40000 && s.ph !== "over"; n++) {
      const need = POLY.needs(s), pend = POLY.pending(s), b = need.find(i => s.pl[i].bot) ?? pend.find(i => s.pl[i].bot && s.trades.some(t => t.to === i));
      if (b === undefined) break;
      const a = POLY.bot(s, b, RNG); if (!a) break;
      const r = POLY.act(s, b, a, RNG); if (r.error) break; s = r.state;
    }
    q = []; st = s; lastN = st.evn - 1; pos = st.pl.map(p => p.pos); Dice3.show(st.dice); applyStage(false);
    const w = st.evs.filter(e => e.k === "win").pop(); if (w) addLog(w, evText(w, st) || "");
    if (st.ph === "over") over = true;
    saveSolo(); render();
    if (over) gameOver(); else afterAnim();
  }

  /* ---------- rolling: hold the button (or shake your phone) to shake the dice, let go to throw ---------- */
  let shaking = 0, rattleT = 0, shakeMax = 0, motionOK = false, motionAsked = false, lastShake = 0;
  function shakeStart() {
    if (shaking || !L().roll || busy || acting) return;
    shaking = Date.now(); Dice3.shake(true); Sfx.play("rattle"); rattleT = setInterval(() => Sfx.play("rattle"), 150);
    shakeMax = setTimeout(shakeEnd, 2600);
    askMotion();
  }
  async function shakeEnd() {
    if (!shaking) return;
    const held = Date.now() - shaking; shaking = 0; clearInterval(rattleT); clearTimeout(shakeMax);
    if (held < 320) await sleep(320 - held);
    const ok = await act({ a: "roll" }); if (!ok) Dice3.shake(false);
  }
  function askMotion() {
    if (motionAsked) return; motionAsked = true;
    try { if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") DeviceMotionEvent.requestPermission().then(r => { motionOK = r === "granted"; }).catch(() => {}); else motionOK = true; } catch (e) {}
  }
  addEventListener("devicemotion", e => {
    if (!motionOK || !mode || !st || !L().roll || busy || modalOpen() || Spot.open_) return;
    const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return;
    const g = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
    if (Math.abs(g - 9.8) > 9) { lastShake = Date.now(); if (!shaking) shakeStart(); }
  });
  setInterval(() => { if (shaking && lastShake && Date.now() - lastShake > 380 && Date.now() - shaking > 400) { lastShake = 0; shakeEnd(); } }, 120);
  let rollPtr = false;
  document.addEventListener("pointerdown", e => { const b = e.target.closest('[data-g="roll"]'); if (!b || b.disabled) return; rollPtr = true; e.preventDefault(); shakeStart(); });
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, () => { if (shaking && !lastShake) shakeEnd(); setTimeout(() => { rollPtr = false; }, 50); }));

  /* ---------- the big board: hides the header, makes the board as large as the screen allows (and goes full screen where it can) ---------- */
  function bigMode(on) {
    const was = document.body.classList.contains("big"); if (on === undefined) on = !was;
    document.body.classList.toggle("big", !!on);
    try {
      if (on && !was && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } catch (e) {}
    if (mode && tab === "menu") renderPane();
  }
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && document.body.classList.contains("big")) document.body.classList.remove("big"); });

  /* ---------- upgrading: every property on your complete sets, with its five named upgrades ---------- */
  function openBuild() {
    const l = L(), sets = GROUPS.map((g, gi) => gi).filter(gi => POLY.groupFull(st.own, gi, me));
    const others = GROUPS.map((g, gi) => gi).filter(gi => !sets.includes(gi) && POLY.GSQ[gi].some(x => st.own[x] === me));
    let h = `<h2>🏗️ Upgrade</h2><p class="small muted" style="margin-top:0">Own a whole set to upgrade it. Each property has five upgrades, and each one raises its rent. ${st.set.evenBuild !== 0 ? "Upgrade a set evenly: no property can get more than one upgrade ahead of the others." : "This game lets you upgrade in any order."} You have ${money(st.pl[me].cash)}.</p>${(st.pl[me].it || []).includes("hat") ? '<p class="small ok-t" style="margin-top:-4px">👷 Your Hard Hat makes your next upgrade free.</p>' : POLY.cxOn(st, "boom") ? '<p class="small ok-t" style="margin-top:-4px">🏗️ Construction Boom: upgrades cost half this round.</p>' : ""}${st.set.shortage ? (b => `<p class="small muted" style="margin-top:-4px">🏗️ Housing shortage: the bank has ${b.h} upgrade${b.h === 1 ? "" : "s"} and ${b.c} crown${b.c === 1 ? "" : "s"} left.</p>`)(POLY.bankUps(st)) : ""}`;
    if (!sets.length) h += '<p class="muted">You don’t own a whole set yet. Buy or trade for the rest of one!</p>';
    sets.forEach(gi => {
      const g = GROUPS[gi];
      h += `<div class="bset" style="--gc:${g.col}"><div class="bsh"><b>${esc(g.title)}</b><span>${esc(g.name.toLowerCase())} set · ${money(g.house)} an upgrade</span></div>`;
      POLY.GSQ[gi].forEach(x => {
        const q2 = SQ[x], lv = st.lvl[x], err = POLY.buildErr(st, me, x), can = l.build.includes(x);
        h += `<div class="bprop">${pic(q2, "md")}<div class="grow"><b>${esc(q2.n)}</b>
          <div class="btrack">${q2.u.map((u, k) => `<span class="${k < lv ? "done" : k === lv ? "next" : ""}" title="${esc(u)} · rent ${money(q2.rent[k + 1])}">${k === 4 ? '<i class="crown"></i>' : '<i class="h"></i>'.repeat(k + 1)}</span>`).join("")}</div>
          <small>${lv ? "Now: <b>" + esc(q2.u[lv - 1]) + "</b> · rent " + money(q2.rent[lv]) : "No upgrades yet · rent " + money(q2.rent[0] * 2)}${lv < 5 ? `<br>Next: <b class="warn-t">${esc(q2.u[lv])}</b> → rent ${money(q2.rent[lv + 1])}` : "<br>👑 Maxed out!"}${!can && lv < 5 && err ? `<br><span class="muted">${esc(l.manage ? err : "You can upgrade on your own turn.")}</span>` : ""}</small></div>
          <div class="col">${can ? `<button class="ok" data-pa="build" data-sq="${x}">⬆️ ${POLY.upCost(st, me, x) ? money(POLY.upCost(st, me, x)) : "free"}</button>` : ""}${l.sell.includes(x) ? `<button class="sm" data-pa="sell" data-sq="${x}">⬇️ +${money(g.house / 2)}</button>` : ""}</div></div>`;
      });
      h += "</div>";
    });
    if (others.length) h += `<div class="small muted" style="margin-top:8px">Not complete yet: ${others.map(gi => `<b style="color:${GROUPS[gi].col}">${esc(GROUPS[gi].title)}</b> (${POLY.GSQ[gi].filter(x => st.own[x] === me).length}/${POLY.GSQ[gi].length})`).join(", ")}</div>`;
    modal(h, { wide: true, kind: "build" });
  }

  /* ---------- auctions ---------- */
  document.addEventListener("click", e => {   // the bid window's quick buttons (sealed and open auctions)
    const b = e.target.closest("[data-bd],[data-bs]"); if (!b || !modalOpen("bid")) return;
    const v = $("bidv"); if (!v) return; const lo = +v.min || 0, hi = +v.max || 0;
    v.value = b.dataset.bs !== undefined ? b.dataset.bs : Math.max(lo, Math.min(hi, (+v.value || 0) + +b.dataset.bd));
    bidPlanUI();
  });
  // the "Mortgage to buy or bid" rule (aucMort): short on cash when you land on something, or on your turn to bid? Raise money first (sell upgrades, mortgage).
  // A small list inside the buy spotlight / the auction window. kind = "buy" or "auc"
  let aucOpenList = false;
  function raiseHTML(l, kind) {
    const buy = kind === "buy";
    if (!(buy ? l.buyRaise : l.aucRaise) || !(l.mort.length || l.sell.length)) return "";
    const rows = POLY.OWN.filter(x => st.own[x] === me && (l.sell.includes(x) || l.mort.includes(x))).map(x => {
      const sell = l.sell.includes(x), b = sell ? `<button class="sm" data-keep data-pa="sell" data-sq="${x}">⬇️ +${money(GROUPS[SQ[x].g].house / 2)}</button>` : `<button class="sm" data-keep data-pa="mort" data-sq="${x}">🏦 +${money(SQ[x].price / 2)}</button>`;
      return `<div class="prop" style="--gc:${SQ[x].t === "p" ? GROUPS[SQ[x].g].col : "#d9ffff"}">${artOf(x, "sm")}<div class="grow"><b>${esc(SQ[x].n)}</b><small>${sell ? "sell an upgrade" : "mortgage it"}</small></div>${b}</div>`;
    }).join("");
    if (buy) return `<details class="aucraise buyraise" open><summary>🏦 Raise ${money(SQ[st.pl[me].pos].price - st.pl[me].cash)} to buy it (up to ${money(POLY.raisable(st, me))} more)</summary><div class="list">${rows}</div></details>`;
    const need = st.auc && st.auc.open ? st.auc.hi + POLY.AUC_STEP : 0;
    return `<details class="aucraise" id="aucraise"${aucOpenList || st.pl[me].cash < need ? " open" : ""}><summary>🏦 Need more? Raise money first (up to ${money(POLY.raisable(st, me))} more)</summary><div class="list">${rows}</div></details>`;
  }
  const aucRaiseHTML = l => raiseHTML(l, "auc");
  // what to mortgage / sell to have `need` in cash: loose properties first (cheapest first), then upgrades, then properties in a finished set.
  // Returns the moves, or null if even everything isn't enough. Worked out on a copy of the game, so nothing happens until you say so.
  function planRaise(need) {
    let s2 = POLY.clone(st); const steps = [];
    for (let k = 0; k < 60 && s2.pl[me].cash < need; k++) {
      const l = POLY.legal(s2, me); if (!l.raise) break;
      const inSet = x => SQ[x].t === "p" && POLY.groupFull(s2.own, SQ[x].g, me);
      const m1 = l.mort.filter(x => !inSet(x)).sort((a, b) => SQ[a].price - SQ[b].price);
      const sl = l.sell.slice().sort((a, b) => GROUPS[SQ[a].g].house - GROUPS[SQ[b].g].house || s2.lvl[b] - s2.lvl[a]);
      const m2 = l.mort.slice().sort((a, b) => SQ[a].price - SQ[b].price);
      const a = m1.length ? { a: "mort", sq: m1[0] } : sl.length ? { a: "sell", sq: sl[0] } : m2.length ? { a: "mort", sq: m2[0] } : null;
      if (!a) break;
      const r = POLY.act(s2, me, a); if (r.error) break; s2 = r.state; steps.push(a);
    }
    return s2.pl[me].cash >= need ? steps : null;
  }
  const planText = steps => { const m = [], u = []; steps.forEach(a => { if (a.a === "mort") m.push(SQ[a.sq].n); else u.push(SQ[a.sq].n); });
    return [m.length ? "mortgages " + list(m) : "", u.length ? "sells " + (u.length === 1 ? "an upgrade on " : u.length + " upgrades on ") + list([...new Set(u)]) : ""].filter(Boolean).join(" and "); };
  const list = a => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  let raising = false;
  async function runPlan(steps) {   // do the moves one by one (online: each one goes to the server)
    raising = true;
    try { for (const a of steps) { if (!(await act(a))) return false; if (mode === "online") await sleep(120); } return true; }
    finally { raising = false; }
  }
  // the bid box: as you type, it says what a bid above your cash would mortgage (the "Mortgage to buy or bid" rule)
  function bidPlanUI() {
    const v = $("bidv"), out = $("bidplan"); if (!v || !out) return;
    const cash = st.pl[me].cash, want = Math.floor(+v.value || 0), btn = document.querySelector('#modal [data-g="bidraise"],#modal [data-g="bid"]');
    if (want <= cash || !L().aucRaise) { out.hidden = true; out.innerHTML = ""; if (btn) btn.innerHTML = btn.dataset.g === "bid" ? "Bid" : "🔨 Bid"; return; }
    const plan = planRaise(want);
    out.hidden = false;
    out.innerHTML = plan ? `🏦 You have ${money(cash)}. Bidding ${money(want)} ${esc(planText(plan))} first.` : `<span class="bad-t">Even mortgaging everything only gets you to ${money(cash + POLY.raisable(st, me))}.</span>`;
    if (btn) btn.innerHTML = plan ? "🏦 Mortgage &amp; bid" : (btn.dataset.g === "bid" ? "Bid" : "🔨 Bid");
  }
  document.addEventListener("input", e => { if (e.target && e.target.id === "bidv") bidPlanUI(); });
  document.addEventListener("toggle", e => { if (e.target && e.target.id === "aucraise") aucOpenList = e.target.open; }, true);
  // open auctions: the bidding goes around the table. The window stays open (and updates) while you're in it; your buttons work on your turn.
  let aucKey = "";
  function openAuction() {
    const u = st.auc; if (!u || !u.open || st.ph !== "bid") { if (modalOpen("bid")) closeModal("bid"); return; }
    const l = L(), q2 = SQ[u.sq], cash = st.pl[me] ? st.pl[me].cash : 0, mine = !!l.bid && !busy, min = u.hi + POLY.AUC_STEP, top = cash + (l.aucRaise ? POLY.raisable(st, me) : 0);
    const key = [u.sq, u.turn, u.hi, u.lead, u.in.join("."), mine, cash, st.mort.join(""), st.lvl.join("")].join(":");
    if (modalOpen("bid") && key === aucKey) return;   // nothing changed: keep what you're typing
    if (raising && modalOpen("bid")) return;          // in the middle of mortgaging for a bid: the bid itself comes next
    aucKey = key;
    const chips = u.in.map(i => `<span class="achip${i === u.turn ? " turn" : ""}${i === u.lead ? " lead" : ""}">${av(st.pl[i].tok, "sm")} ${esc(i === me ? "You" : short(st.pl[i].n))}${i === u.lead ? " 👑" : ""}</span>`).join("");
    const sug = [min, min + 40, min + 90, Math.round(q2.price / 10) * 10].filter((v, k, a) => v >= min && v <= top && a.indexOf(v) === k).sort((a, b) => a - b);
    const body = mine ? `<div class="bidrow" style="margin-top:8px">${sug.map(v => `<button class="sm" data-bs="${v}">${v > cash ? "🏦 " : ""}${money(v)}</button>`).join("")}</div>
        <div class="bidrow" style="margin-top:8px"><button class="sm" data-bd="-10">−10</button><input type="number" id="bidv" min="${min}" max="${top}" step="10" value="${Math.min(top, min)}"><button class="sm" data-bd="10">+10</button></div>
        <p class="small bidplan" id="bidplan" hidden></p>
        <div class="row end" style="margin-top:12px"><button class="bad" data-g="bidpass">Drop out</button><button class="pri big" data-g="bidraise" ${top >= min ? "" : "disabled"}>🔨 Bid</button></div>${aucRaiseHTML(l)}`
      : `<p class="muted small" style="text-align:center;margin:10px 0 0">${u.turn >= 0 && st.pl[u.turn] ? `<span class="spin"></span> ${esc(u.turn === me ? "You" : st.pl[u.turn].n)} ${u.turn === me ? "are" : "is"} deciding…` : ""}${l.aucIn ? "" : st.pl[me] && !watching ? "<br>You’re out of this one." : ""}</p>`;
    modal(`<h2>🔨 Auction</h2>${propCard(st, u.sq)}<div class="auchi">${u.lead >= 0 ? `Highest bid: <b>${money(u.hi)}</b> by <b>${esc(u.lead === me ? "you" : st.pl[u.lead].n)}</b>` : `No bids yet: the opening bid is ${money(min)} or more`}</div>
      <div class="achips">${chips}</div><p class="small muted" style="margin:6px 0 0">${mine ? `Your turn: bid at least ${money(min)} (you have ${money(cash)}${l.aucRaise && top > cash ? `, or up to ${money(top)} if you mortgage` : ""}), or drop out.` : "The bidding goes around the table. Raise or drop out: the last bidder standing wins."}</p>${body}`, { kind: "bid" });
    if (mine) bidPlanUI();
  }
  function openBid() {
    const u = st.auc; if (!u) return;
    if (u.open) { openAuction(); return; }
    const l0 = L(), q2 = SQ[u.sq], cash = st.pl[me].cash, top = cash + (l0.aucRaise ? POLY.raisable(st, me) : 0), sug = [0, Math.round(q2.price / 2 / 10) * 10, q2.price, Math.round(q2.price * 1.25 / 10) * 10].filter((v, i, a) => v <= top && a.indexOf(v) === i);
    const box = modal(`<h2>🔨 Sealed bid</h2>${propCard(st, u.sq)}<p class="small muted">Everyone bids once, in secret. The highest bid wins and pays it. A tie goes to whoever bid first. Bid 0 to pass. You have ${money(cash)}${top > cash ? ` (up to ${money(top)} if you mortgage)` : ""}.</p>
      <div class="bidrow"><button class="sm" data-bd="-10">−10</button><input type="number" id="bidv" min="0" max="${top}" step="5" value="${Math.min(cash, Math.round(q2.price * 0.6 / 5) * 5)}"><button class="sm" data-bd="10">+10</button></div>
      <div class="bidrow" style="margin-top:8px">${sug.map(v => `<button class="sm" data-bs="${v}">${v > cash ? "🏦 " : ""}${v ? money(v) : "Pass (0)"}</button>`).join("")}</div>
      <p class="small bidplan" id="bidplan" hidden></p>
      <div class="row end" style="margin-top:12px"><button class="pri big" data-g="bid">Bid</button></div>${aucRaiseHTML(L())}<div class="small muted" id="bidwho" style="margin-top:6px"></div>`, { kind: "bid" });
    bidWho();
    bidPlanUI();
  }
  function bidWho() { if (st && st.auc && st.auc.open) { if (modalOpen("bid")) openAuction(); return; } const el = $("bidwho"); if (!el || !st.auc) return; el.innerHTML = "Bids in: " + (st.auc.ord.length ? st.auc.ord.map(i => esc(st.pl[i].n) + " ✔").join(", ") : "none yet"); }

  /* ---------- trades: what each side puts in, grouped by set, and what the trade would do to everyone's sets ---------- */
  const feeNote = list => { const f = list.filter(sq => st.mort[sq]).reduce((a, sq) => a + POLY.mortFee(sq), 0); return f ? `<p class="small warn-t">Mortgaged properties come with a 10% fee: ${money(f)} for whoever receives them.</p>` : ""; };
  function impactLines(t, viewer) {
    const own = st.own.slice(); t.give.p.forEach(x => { own[x] = t.to; }); t.get.p.forEach(x => { own[x] = t.from; });
    const other = viewer === t.from ? t.to : t.from, on = esc(st.pl[other].n), out = [];
    GROUPS.forEach((g, gi) => {
      const b1 = POLY.groupFull(st.own, gi, viewer), a1 = POLY.groupFull(own, gi, viewer), b2 = POLY.groupFull(st.own, gi, other), a2 = POLY.groupFull(own, gi, other);
      const tag = `<b style="color:${g.col}">${esc(g.title)}</b>`;
      if (!b1 && a1) out.push(`<li class="good">✨ You complete ${tag}</li>`);
      if (b1 && !a1) out.push(`<li class="bad">💔 You lose your complete ${tag} set</li>`);
      if (!b2 && a2) out.push(`<li class="warn">⚠️ ${on} completes ${tag}</li>`);
      if (b2 && !a2) out.push(`<li class="good">👍 ${on} loses their ${tag} set</li>`);
      const n = POLY.GSQ[gi].length, cnt = (o, w) => POLY.GSQ[gi].filter(x => o[x] === w).length, c0 = cnt(st.own, viewer), c1 = cnt(own, viewer), d0 = cnt(st.own, other), d1 = cnt(own, other);
      if (!a1 && !b1 && c1 > c0) out.push(`<li class="good">🧩 You’d have ${c1} of ${n} ${tag}</li>`);
      if (!a1 && !b1 && c1 < c0) out.push(`<li>📉 You’d drop to ${c1} of ${n} ${tag}</li>`);
      if (!a2 && d1 > d0 && d1 === n - 1) out.push(`<li class="warn">👀 ${on} gets one away from ${tag}</li>`);
    });
    const rr = (o, w) => POLY.RR.filter(x => o[x] === w).length, r0 = rr(st.own, viewer), r1 = rr(own, viewer);
    if (r0 !== r1) out.push(`<li>📼 Your BAC videos: ${r0} → ${r1}</li>`);
    const val = l => l.reduce((a, x) => a + (st.mort[x] ? SQ[x].price / 2 : SQ[x].price), 0), giveS = viewer === t.from ? t.give : t.get, getS = viewer === t.from ? t.get : t.give;
    if (giveS.p.length || getS.p.length) out.push(`<li>🏷️ Property value: you give ${money(val(giveS.p))}, you get ${money(val(getS.p))}</li>`);
    const c = getS.c - giveS.c; if (c) out.push(`<li>${c > 0 ? "💵 You receive" : "💸 You pay"} <b>${money(Math.abs(c))}</b></li>`);
    return out;
  }
  function sideHTML(x) {   // one side of a deal as little pictures
    const items = x.p.map(sq => `<span class="tchip" style="--gc:${SQ[sq].t === "p" ? GROUPS[SQ[sq].g].col : "#d9ffff"}">${artOf(sq, "sm")}${esc(short(SQ[sq].n))}${st.mort[sq] ? " (M)" : ""}</span>`);
    if (x.c) items.push(`<span class="tchip cash">💵 ${money(x.c)}</span>`); if (x.j[0] + x.j[1]) items.push(`<span class="tchip">🎟️ BAC Invite</span>`);
    return items.join("") || '<span class="muted small">nothing</span>';
  }
  function showOffer(t) {
    seenOffer[t.id] = 1;
    if (t.bet) {
      modal(`<h2>⚔️ ${esc(st.pl[t.from].n)} challenges you!</h2><p class="small muted" style="margin:0 0 8px">A bet, settled by ${BETN[t.bet]}${t.bet === "rps" ? ": you both pick at the same time" : t.bet === "draw" || t.bet === "mini" ? ": you both play it and the higher score wins" : ": it happens the moment you accept"}.</p>
        <div class="tside win"><small>🏆 If you win, you get</small><div>${sideHTML(t.give)}</div></div><div class="tside lose"><small>💀 If you lose, you give</small><div>${sideHTML(t.get)}</div></div>
        <ul class="timp">${impactLines({ from: t.from, to: t.to, give: t.give, get: { c: 0, p: [], j: [0, 0] } }, me).filter(x => /good|warn/.test(x)).map(x => x.replace("<li", "<li title='if you win'")).join("")}${impactLines({ from: t.from, to: t.to, give: { c: 0, p: [], j: [0, 0] }, get: t.get }, me).filter(x => /bad|warn/.test(x)).join("")}</ul>
        <div class="row end" style="margin-top:12px"><button data-x="1">Later</button><button class="bad" data-ta="reject" data-id="${t.id}">Decline</button><button class="ok" data-ta="accept" data-id="${t.id}">⚔️ Accept</button></div>`, { kind: "offer", wide: true });
      return;
    }
    modal(`<h2>🤝 ${esc(st.pl[t.from].n)} wants to trade</h2>
      <div class="tside"><small>You get</small><div>${sideHTML(t.give)}</div></div><div class="tside"><small>You give</small><div>${sideHTML(t.get)}</div></div>
      <ul class="timp">${impactLines(t, me).join("")}</ul>
      ${feeNote(t.give.p)}<div class="row end" style="margin-top:12px"><button data-x="1">Later</button><button class="bad" data-ta="reject" data-id="${t.id}">Decline</button><button class="ok" data-ta="accept" data-id="${t.id}">Accept</button></div>`, { kind: "offer", wide: true });
  }
  let tr = null;
  function tradeOpen(to, bet) {
    const others = st.pl.map((p, i) => i).filter(i => i !== me && !st.pl[i].out);
    if (!others.length) return;
    tr = { to: others.includes(to) ? to : others[0], give: { c: 0, p: [], j: [0, 0] }, get: { c: 0, p: [], j: [0, 0] }, bet: bet && st.set.bets ? "coin" : null };
    drawTrade();
  }
  function tradeable(i) { return POLY.OWN.filter(x => st.own[x] === i && !(SQ[x].t === "p" && POLY.GSQ[SQ[x].g].some(y => st.lvl[y]))); }
  function drawTrade() {
    const others = st.pl.map((p, i) => i).filter(i => i !== me && !st.pl[i].out), o = tr.to;
    const col = (who, side) => {
      const p = st.pl[who], list = POLY.OWN.filter(x => st.own[x] === who), ok = tradeable(who), groups = {};
      list.forEach(x => { const k = SQ[x].t === "p" ? "g" + SQ[x].g : SQ[x].t; (groups[k] = groups[k] || []).push(x); });
      const grp = Object.keys(groups).sort().map(k => {
        const gi = k[0] === "g" ? +k.slice(1) : -1, all = gi >= 0 ? POLY.GSQ[gi] : k === "rr" ? POLY.RR : POLY.UT;
        const title = gi >= 0 ? GROUPS[gi].title : k === "rr" ? "BAC videos" : "SMPs", col2 = gi >= 0 ? GROUPS[gi].col : k === "rr" ? "#d9ffff" : "#ffe9a8";
        const dots = all.map(x => `<i class="od" style="${st.own[x] >= 0 ? "--oc:" + PCOL(st.own[x]) : ""}" title="${esc(SQ[x].n)}${st.own[x] >= 0 ? " · " + esc(st.pl[st.own[x]].n) : " · for sale"}"></i>`).join("");
        return `<div class="tg"><div class="tgh" style="--gc:${col2}"><b>${esc(title)}</b><span class="ods">${dots}</span></div>${groups[k].map(x => `<label class="${ok.includes(x) ? "" : "no"} ${tr[side].p.includes(x) ? "on" : ""}"><input type="checkbox" data-tp="${side}" value="${x}" ${tr[side].p.includes(x) ? "checked" : ""} ${ok.includes(x) ? "" : "disabled"}>${artOf(x, "sm")}<span>${esc(short(SQ[x].n))}${st.mort[x] ? " (M)" : ""}${ok.includes(x) ? "" : " · sell upgrades first"}</span></label>`).join("")}</div>`;
      }).join("");
      return `<div><h3>${tr.bet ? (who === me ? "💀 You put up" : "🏆 " + esc(p.n) + " puts up") : who === me ? "You give" : esc(p.n) + " gives"}</h3><div class="tpick">${grp || '<span class="small muted">Nothing to trade</span>'}</div>
        <label class="small" style="display:block;margin-top:6px">Commitment (has ${money(p.cash)}) <input type="number" min="0" max="${p.cash}" step="10" value="${tr[side].c}" data-tc="${side}" style="width:100%"></label>
        ${p.goo[0] + p.goo[1] ? `<label class="small"><input type="checkbox" data-tj="${side}" ${tr[side].j[0] + tr[side].j[1] ? "checked" : ""}> 🎟️ a BAC Invite card</label>` : ""}</div>`;
    };
    const t = { from: me, to: o, give: tr.give, get: tr.get }, any = tr.give.p.length + tr.get.p.length + tr.give.c + tr.get.c;
    const emptyS = x => !x.c && !x.p.length && !x.j[0] && !x.j[1];
    let err = POLY.tradeErr(st, t); if (!err && tr.bet && (emptyS(tr.give) || emptyS(tr.get))) err = "Both sides of a bet need something riding on it.";
    if (!err && tr.bet && (st.duels || []).some(d => (d.from === me && d.to === o) || (d.to === me && d.from === o))) err = "Finish your bet with them first.";
    const E = { c: 0, p: [], j: [0, 0] };
    const summ = !any || err ? "" : tr.bet
      ? `<div class="tsumm"><b>🏆 If you win:</b><ul class="timp">${impactLines({ from: me, to: o, give: E, get: tr.get }, me).join("")}</ul><b>💀 If you lose:</b><ul class="timp">${impactLines({ from: me, to: o, give: tr.give, get: E }, me).join("")}</ul></div>`
      : `<div class="tsumm"><b>If ${esc(st.pl[o].n)} says yes:</b><ul class="timp">${impactLines(t, me).join("")}</ul></div>`;
    modal(`<h2>${tr.bet ? "⚔️ Bet" : "🤝 Trade"}</h2>${st.set.bets ? `<div class="seg" style="margin-bottom:8px"><button data-g="betmode" data-v="trade" class="${tr.bet ? "" : "on"}">🤝 Trade</button><button data-g="betmode" data-v="bet" class="${tr.bet ? "on" : ""}">⚔️ Bet</button></div>` : ""}
      <div class="row" style="margin-bottom:8px">With: ${others.map(i => `<button class="sm ${i === o ? "pri" : ""}" data-tw="${i}">${av(st.pl[i].tok, "sm")} ${esc(st.pl[i].n)}</button>`).join("")}</div>
      ${tr.bet ? `<div class="betg">${POLY.BET_GAMES.map(gk => `<button class="sm ${tr.bet === gk ? "pri" : ""}" data-g="betgame" data-v="${gk}">${BETN[gk]}</button>`).join("")}</div><p class="small muted" style="margin:6px 0 8px">You both put something up. ${tr.bet === "coin" ? "A coin flip decides who takes it all, the moment they accept." : tr.bet === "dice" ? "You both roll two dice the moment they accept: higher total takes it all." : tr.bet === "rps" ? "You both pick rock, paper or scissors at the same time." : tr.bet === "draw" ? "You both play the Hey, Look! quick draw: the faster one takes it all." : "You both play the same random minigame: the higher score takes it all."}</p>`
        : '<p class="small muted" style="margin:0 0 8px">The dots next to each set show who owns each of its properties (empty = for sale).</p>'}
      <div class="tcol">${col(me, "give")}${col(o, "get")}</div>${tr.bet ? "" : feeNote(tr.give.p) + feeNote(tr.get.p)}
      ${summ}
      <div class="small ${err ? "bad-t" : "ok-t"}" style="margin-top:8px">${err && !any ? '<span class="muted">Pick what each side puts in.</span>' : err ? esc(err) : "Ready to send."}</div>
      <div class="row end" style="margin-top:10px"><button data-x="1">Cancel</button><button class="pri" data-g="tradesend" ${err ? "disabled" : ""}>${tr.bet ? "⚔️ Send the bet" : "Send offer"}</button></div>`, { wide: true, kind: "trade" });
  }
  document.addEventListener("change", e => {
    if (!tr || !modalOpen("trade")) return;
    const t = e.target;
    if (t.dataset.tp) { const side = tr[t.dataset.tp], v = +t.value; side.p = t.checked ? [...new Set(side.p.concat(v))] : side.p.filter(x => x !== v); drawTrade(); }
    if (t.dataset.tc) { tr[t.dataset.tc].c = Math.max(0, Math.floor(+t.value || 0)); drawTrade(); }
    if (t.dataset.tj) { const who = t.dataset.tj === "give" ? me : tr.to, p = st.pl[who]; tr[t.dataset.tj].j = t.checked ? (p.goo[0] ? [1, 0] : [0, 1]) : [0, 0]; drawTrade(); }
  });

  /* ---------- 2.0: items ---------- */
  // what an item does and how you use it (your own: with Use it if you can right now; someone else's: just what it does)
  function itemHow(k, mine) {
    const I = POLY.ITEMS[k]; if (!I) return "";
    if (I.pass) return "It works by itself: hold on to it and it kicks in when it’s needed. Nothing to tap.";
    const how = { pl: "Tap Use it, then pick who it’s for.", sq: "Tap Use it, then tap someone else’s property on the board.", rr: "Tap Use it, then tap a BAC video on the board.", num: "Tap Use it, then pick a number." }[I.t] || "Tap Use it and it happens right away.";
    if (!mine) return "Items are used on your own turn, before you roll.";
    const l = L(), p = st.pl[me];
    if (l.items.includes(k)) return how + " You can use one item a turn, before you roll.";
    if (p.jail && I.move) return "It’s a move, so it can’t be used while you’re stuck in WAC. " + how.replace("Tap Use it", "Once you’re out, tap Use it");
    if (p.usedIt === st.turns) return "You’ve used an item this turn. Use it on another turn, before you roll.";
    return "Use it on your turn, before you roll: it’ll be in the 🎁 bar above the 🎲 Roll button. One item a turn.";
  }
  function itemInfo(k, who) {
    const I = ITEMS2(k), mine = who === undefined || who === me, can = mine && L().items.includes(k);
    modal(`<h2><span class="itbig">${I.e}</span> ${esc(I.n)}</h2><p>${esc(I.d)}</p><p class="small muted">${esc(itemHow(k, mine))}</p>
      <div class="row end" style="margin-top:10px">${can ? `<button data-x="1">Not now</button><button class="pri" data-g="itemuse" data-k="${k}">${I.e} Use it</button>` : '<button class="pri" data-x="1">OK</button>'}</div>`, { kind: "iteminfo" });
  }
  function useItem(k) {
    const I = POLY.ITEMS[k]; if (!I || !L().items.includes(k)) return;
    const others = st.pl.map((p, i) => i).filter(i => i !== me && !st.pl[i].out && !((k === "swap" || k === "ufo") && st.pl[i].jail));
    if (I.t === "pl") {
      if (!others.length) { toast("Nobody to use it on."); return; }
      modal(`<h2>${I.e} ${esc(I.n)}</h2><p class="small muted">${esc(I.d)}</p><div class="list">${others.map(i => `<button class="li" data-g="itemgo" data-k="${k}" data-t="${i}" style="width:100%;text-align:left">${av(st.pl[i].tok, "md")}<div class="grow"><b>${esc(st.pl[i].n)}</b><small>${money(st.pl[i].cash)} · worth ${money(POLY.worth(st, i))}${(st.pl[i].it || []).includes("mirror") ? " · 🪞 has a mirror!" : ""}</small></div></button>`).join("")}</div><div class="row end" style="margin-top:8px"><button data-x="1">Cancel</button></div>`, { kind: "item" });
      return;
    }
    if (I.t === "num") {
      const pp = st.pl[me].pos;
      modal(`<h2>${I.e} ${esc(I.n)}</h2><p class="small muted">${esc(I.d)}</p><div class="aimg">${[1, 2, 3, 4, 5, 6].map(n => { const sq = (pp + n) % 40; return `<button data-g="itemgo" data-k="${k}" data-t="${n}"><b>${n}</b><small>${esc(short(SQ[sq].n))}</small></button>`; }).join("")}</div><div class="row end" style="margin-top:8px"><button data-x="1">Cancel</button></div>`, { kind: "item" });
      return;
    }
    if (I.t === "rr" || I.t === "sq") {
      const sqs = I.t === "rr" ? POLY.RR.filter(x => x !== st.pl[me].pos) : POLY.OWN.filter(x => SQ[x].t === "p" && st.own[x] >= 0 && st.own[x] !== me && !st.pl[st.own[x]].out && !(st.tim && st.tim.sq === x));
      if (!sqs.length) { toast("There’s nowhere to use it right now."); return; }
      pick = { k, sqs, msg: `${I.e} <b>${esc(I.n)}</b>: tap ${I.t === "rr" ? "a BAC video" : "someone else’s property"} on the board (they’re highlighted).` };
      renderCenter(); return;
    }
    act({ a: "item", k });
  }
  /* ---------- 2.0: minigames ---------- */
  const miniToks = () => [st.pl[me] ? st.pl[me].tok : 0].concat(st.pl.filter((p, i) => !p.out && i !== me).map(p => p.tok));
  async function startMini() {
    const m = st.mini; if (miniBusy || !m || watching || !L().mini) return;
    miniBusy = true; miniKey = m.r + ":" + m.seed;
    const al = st.pl.filter(p => !p.out).length, pr = POLY.miniPrizes(al);
    const score = await Mini.play(m.g, m.seed, { toks: miniToks(), sub: `Everyone plays · 1st ${money(pr[0])}${pr[1] ? " · 2nd " + money(pr[1]) : ""}${st.set.items ? " · the winner gets an item" : ""}` });
    miniBusy = false;
    if (!st.mini || st.mini.seed !== m.seed || !L().mini) { Mini.close(); toast("⏱ The minigame ended before you finished."); return; }
    await act({ a: "mini", v: score });
    miniWaitUpdate();
  }
  function miniWaitUpdate() {
    if (!Mini.isOpen() || miniBusy || !st.mini) return;
    const m = st.mini;
    Mini.wait(`<h2>Waiting for the others…</h2><div class="mwait">${m.need.filter(i => !st.pl[i].out).map(i => `<span class="${m.sc[i] !== undefined ? "ok" : ""}">${av(st.pl[i].tok, "sm")}${esc(short(st.pl[i].n))} ${m.sc[i] !== undefined ? "✔" : "…"}</span>`).join("")}</div>`);
  }
  async function miniResults(e) {
    const m = POLY.MINIS[e.g] || {}, res = e.res, mineIn = res.some(r => r[0] === me);
    const top = res.slice(0, 3), order = [1, 0, 2].filter(k => top[k]);
    const html = `<div class="mgbig">${m.e || "🎮"}</div><h2>${esc(m.n || "Minigame")}</h2>
      <div class="podium">${order.map(k => { const r = top[k], p = st.pl[r[0]]; return `<div class="pp p${r[3] + 1}">${av(p.tok, "md")}<b>${esc(short(p.n))}</b><small>${r[1]} pts</small><div class="blk">${r[3] + 1}</div></div>`; }).join("")}</div>
      <div class="mrows">${res.map(r => `<div class="mrow">${av(st.pl[r[0]].tok, "sm")}<span class="grow">${r[0] === me ? "<b>You</b>" : esc(st.pl[r[0]].n)}</span><b>${r[1]}</b>${r[2] ? `<span class="ok-t">+${money(r[2])}</span>` : '<span class="muted">—</span>'}</div>`).join("")}</div>`;
    Sfx.play(res[0] && res[0][0] === me ? "win" : "cash");
    if (res[0] && res[0][0] === me && res[0][1] > 0) FX.burst(cosOf(me).fx, ["#ffd84a", "#60ffec", "#fff"], 60);
    if (watching || (!mineIn && !Mini.isOpen())) { FX.chip(`🎮 ${esc(m.n || "")}: ${res[0] ? esc(st.pl[res[0][0]].n) + " wins" : "done"}`, 2600); return; }
    await new Promise(res2 => { let t = 0; const fin = () => { clearTimeout(t); Mini.close(); res2(); }; Mini.podium(html, fin); t = setTimeout(fin, mineIn ? 6500 : 3500); });
  }
  /* ---------- 2.0: bets you have to play (rock paper scissors, quick draw, minigame) ---------- */
  async function promptDuel(d, force) {
    if (!d || d.picks[me] !== undefined || (duelBusy[d.id] && !force) || watching) return;
    const o = d.from === me ? d.to : d.from, win = d.from === me ? d.get : d.give, lose = d.from === me ? d.give : d.get;
    if (d.g === "rps") {
      duelBusy[d.id] = 1;
      modal(`<h2>⚔️ Rock paper scissors vs ${esc(st.pl[o].n)}</h2><p class="small muted">Win: ${sideText(st, win)} · Lose: ${sideText(st, lose)}. You both pick at the same time.</p>
        <div class="rpsg">${["✊ Rock", "✋ Paper", "✌️ Scissors"].map((n, v) => `<button data-g="rps" data-id="${d.id}" data-v="${v}"><span>${n.split(" ")[0]}</span>${n.split(" ")[1]}</button>`).join("")}</div><div class="row end" style="margin-top:8px"><button data-x="1">Later</button></div>`, { kind: "duel" });
      return;
    }
    if (Mini.isOpen() || miniBusy) return;
    duelBusy[d.id] = 1; miniBusy = true;
    const score = await Mini.play(d.mg, d.seed, { toks: [st.pl[me].tok, st.pl[o].tok], duel: `vs ${st.pl[o].n} · win ${sideText(st, win).replace(/<[^>]+>/g, "")}` });
    miniBusy = false;
    const now = (st.duels || []).find(x => x.id === d.id);
    if (!now || now.picks[me] !== undefined) { Mini.close(); return; }
    await act({ a: "duel", id: d.id, v: score });
    const still = (st.duels || []).find(x => x.id === d.id);
    if (still) { Mini.wait(`<h2>Waiting for ${esc(st.pl[o].n)}…</h2><p class="small muted">You scored ${score}. The bet is settled when they’ve played too.</p><div class="row" style="justify-content:center;margin-top:8px"><button class="sm" onclick="Mini.close()">Keep playing meanwhile</button></div>`); }
    else Mini.close();
  }

  /* ---------- the end ---------- */
  async function gameOver() {
    if (doneShown) return; doneShown = true;
    const w = st.evs.filter(e => e.k === "win").pop(), nw = {}; (w && w.nw || []).forEach(([i, v]) => { nw[i] = v; });
    const order = st.pl.map((p, i) => i).sort((a, b) => (st.pl[a].place || 99) - (st.pl[b].place || 99));
    const iWon = st.win === me && !gaveUp();
    Music.scene(iWon ? "win" : "lose"); Cam.reset(); Spot.close();
    if (iWon) { Vox.play("wedidit", true); setTimeout(() => Stamp("guarantee"), 1500); }
    if (mode === "solo" && !statsSaved) { statsSaved = true; rewarded = false; try { const k = "bacopoly-local", s = JSON.parse(localStorage.getItem(k) || "{}"); s.games = (s.games || 0) + 1; if (iWon) s.wins = (s.wins || 0) + 1; s.best = Math.max(s.best || 0, nw[me] || 0); localStorage.setItem(k, JSON.stringify(s)); localStorage.removeItem("bacopoly-solo"); } catch (e) {} }
    await sleep(iWon ? 1600 : 600);
    const why = st.win < 0 ? (st.idle || (w && w.why === "idle") ? "This game timed out: nobody made a move for an hour, so it ended. Nothing from it counts." : "Everybody left, so the game ended.")
      : w && w.why === "rounds" ? "Time’s up: the richest player wins." : "Everyone else went bankrupt.";
    const aw = awards(), chart = worthChart();
    modal(`<h2>${st.win < 0 ? "Game over" : iWon ? "🏆 You win!" : st.win === me ? "🤖 The bot playing your seat won!" : "🏆 " + esc(st.pl[st.win].n) + " wins!"}</h2><p class="muted small">${why}${mode === "online" && st.win >= 0 && G && G.seats.filter(x => x.id).length >= 2 ? (st.round >= 8 ? " This game counts for the leaderboards." : " Too short to count for the leaderboards (8 rounds).") : ""}</p>
      <div class="rank">${order.map(i => `<div class="li ${i === st.win ? "w" : ""}"><b style="width:22px">${st.pl[i].place || "–"}</b>${av(st.pl[i].tok, "md")}<div class="grow"><b>${esc(st.pl[i].n)}${i === me && st.pl[i].n !== "You" ? " (you)" : ""}</b><small>${st.pl[i].out ? "bankrupt" : "worth " + money(nw[i] ?? POLY.worth(st, i))} · biggest rent collected ${money(st.pl[i].st.big)}</small></div></div>`).join("")}</div>
      ${aw.length ? `<div class="ghead">🏅 Awards</div><div class="awg">${aw.map(a => `<div class="aw">${av(st.pl[a.i].tok, "sm")}<div><b>${a.e} ${esc(a.n)}</b><small>${esc(st.pl[a.i].n)} · ${esc(a.txt)}</small></div></div>`).join("")}</div>` : ""}
      ${chart ? `<div class="ghead">📈 Net worth, round by round</div>${chart}` : ""}
      <div id="rwd"></div><div class="row end" style="margin-top:12px">${mode === "solo" && soloCfg ? '<button data-g="again">🔁 Play again</button>' : mode === "online" && G && !watching ? `<button data-g="rematch">🔁 ${G.rematch ? "Join the rematch" : "Rematch"}</button>` : ""}<button class="pri" data-g="menu">🏠 Menu</button></div>`, { kind: "over", wide: true });
    renderCenter(); renderPane();
    if (mode === "solo" && st.pl[me] && !rewarded) { rewarded = true; const sid = soloSid; soloSid = 0; PolyProg.soloEnd(sid, POLY.PROG.summary(st, me, 0), $("rwd")); }
    else if (mode === "online" && G && !watching && st.pl[me]) PolyProg.onlineEnd(G.id, $("rwd"));
  }

  // 🏅 a few fun awards from everyone's numbers for the game (the ones that apply)
  function awards() {
    const P2 = st.pl.map((p, i) => ({ i, s: p.st || {} })), out = [];
    const best = (k, min) => { let b = null; P2.forEach(x => { const v = x.s[k] || 0; if (v >= (min || 1) && (!b || v > b.v)) b = { i: x.i, v }; }); return b; };
    const add = (b, e, n, f) => { if (b) out.push({ i: b.i, e, n, txt: f(b.v) }); };
    add(best("rent"), "💰", "Rent Collector", v => money(v) + " in rent");
    const props = st.pl.map((p, i) => ({ i, v: POLY.OWN.filter(x => st.own[x] === i).length })).sort((a, b) => b.v - a.v)[0];
    if (props && props.v) out.push({ i: props.i, e: "🏠", n: "Landlord", txt: props.v + " properties at the end" });
    add(best("big", 300), "💥", "Highway Robbery", v => "collected " + money(v) + " in one go");
    add(best("minis"), "🎮", "Minigame Star", v => v + " minigame" + (v > 1 ? "s" : "") + " won");
    add(best("bets"), "⚔️", "High Roller", v => v + " bet" + (v > 1 ? "s" : "") + " won");
    add(best("tim"), "🦹", "Timrek Slayer", v => "beat Timrek " + v + "×");
    add(best("bagel", 2), "🥯", "Bagel Hunter", v => v + " good bagels");
    add(best("items", 2), "🎁", "Power User", v => v + " items used");
    add(best("runin", 2), "🤺", "PVPHQ Champion", v => v + " run-ins won");
    add(best("trades", 2), "🤝", "Dealmaker", v => v + " trades");
    add(best("dbl", 4), "🎲", "Doubles Machine", v => v + " doubles");
    add(best("jail", 3), "⛓️", "We Are Committed", v => "stuck in WAC " + v + "×");
    if (Array.isArray(st.hw) && st.hw.length > 5) {   // was in last place at some point, finished in the top two
      const fin = st.pl.map((p, i) => i).filter(i => (st.pl[i].place || 99) <= 2);
      fin.forEach(i => { if (out.some(a => a.n === "Comeback Call")) return; if (st.hw.some(row => { const alive = row.map((v, j) => [v, j]).filter(x => x[0] > 0); return alive.length > 2 && alive.every(x => x[1] === i || x[0] > row[i]); })) out.push({ i, e: "📈", n: "Comeback Call", txt: "was in last place, finished #" + st.pl[i].place }); });
    }
    return out.slice(0, 6);
  }
  // 📈 everyone's net worth over the rounds (2.0 games keep it in st.hw)
  function worthChart() {
    const hw = Array.isArray(st.hw) ? st.hw : null; if (!hw || hw.length < 3) return "";
    const W2 = 320, H2 = 120, max = Math.max(1, ...hw.flat()), n = hw.length;
    const lines = st.pl.map((p, i) => `<polyline fill="none" stroke="${PCOL(i)}" stroke-width="${i === me ? 3 : 2}" stroke-linejoin="round" points="${hw.map((row, k) => (k / (n - 1) * W2).toFixed(1) + "," + (H2 - (row[i] || 0) / max * (H2 - 6) - 3).toFixed(1)).join(" ")}"/>`).join("");
    return `<svg class="wchart" viewBox="0 0 ${W2} ${H2}" preserveAspectRatio="none" role="img" aria-label="Net worth chart">${[0.25, 0.5, 0.75].map(f => `<line x1="0" x2="${W2}" y1="${H2 * f}" y2="${H2 * f}" stroke="#ffffff14"/>`).join("")}${lines}</svg>
      <div class="wleg">${st.pl.map((p, i) => `<span><i style="background:${PCOL(i)}"></i>${esc(short(p.n))}</span>`).join("")}<span class="muted">top: ${money(max)}</span></div>`;
  }
  async function rematch(btn) {
    if (!G) return; btn.disabled = true;
    const r = await Net.api("/poly/rematch", { id: G.id });
    if (!r.ok) { toast(esc(r.j.error || "Couldn’t set up a rematch.")); btn.disabled = false; return; }
    closeModal(); stop(); Screens.openGame(r.j.game);
  }

  const srvNow = () => (G ? G.now + (Date.now() - gotAt) : Date.now());
  const myAuto = () => mode === "online" && G && !watching && !over && G.seats[me] && G.seats[me].auto;   // you stopped playing and a bot has your seat
  function graceTxt() {   // the countdown on your "I'm back" banner (public games only)
    const gr = G.seats[me] && G.seats[me].gr; if (!gr) return "";
    const left = Math.max(0, Math.ceil((gr - srvNow()) / 1000));
    return left ? `Tap I’m back within <b id="gracecd">0:${String(left).padStart(2, "0")}</b>, or anyone watching can take your seat.` : '<b class="bad-t">Your seat is up for grabs:</b> anyone watching can take it. Tap I’m back to keep it!';
  }

  /* ---------- cosmetics (🎖️ shop): online seats carry what their player wears; in solo games only you wear anything ---------- */
  const cosOf = i => (mode === "online" ? (G && G.seats[i] && G.seats[i].cos) || {} : i === me && !gaveUp() ? PolyProg.eq() || {} : {});
  function applyRings() { st.pl.forEach((p, i) => { const t = $("t" + i); if (!t) return; [...t.classList].filter(c => c.startsWith("r-")).forEach(c => t.classList.remove(c)); const r = cosOf(i).ring; if (r && r !== "none") t.classList.add("r-" + r); }); }

  /* ---------- watching a public game: take over a seat a bot is playing (a seat someone just left pops up as an offer) ---------- */
  function takeable() {
    if (!watching || over || !st || !G || !G.set || G.set.pub !== 1) return [];
    const now = srvNow(), away = i => G.seats[i].id && !G.seats[i].left && G.seats[i].auto && G.seats[i].gr && now >= G.seats[i].gr;
    return st.pl.map((p, i) => i).filter(i => !st.pl[i].out && G.seats[i] && ((st.pl[i].bot && (!G.seats[i].id || G.seats[i].left)) || away(i)));
  }
  let offerT = 0;
  function seatOffer() {
    if (!watching || !G || !G.open || openShown === G.open.until || modalOpen() || over) return;
    const o = G.open, now = srvNow();
    if (o.at && now < o.at) { clearTimeout(offerT); offerT = setTimeout(() => { renderPlayers(); renderCenter(); seatOffer(); }, o.at - now + 250); return; }   // their grace period isn't over yet
    const left = Math.max(1, Math.round((o.until - now) / 1000)); if (now >= o.until || !takeable().includes(o.seat)) return;
    openShown = o.until;
    modal(`<div style="text-align:center"><div style="font-size:40px">🪑</div><h2>${esc(o.n)} ${o.away ? "stopped playing" : "left the game"}</h2><p>Want their seat? You’d take over everything they have: ${money(st.pl[o.seat].cash)}, ${POLY.OWN.filter(x => st.own[x] === o.seat).length} properties, playing as ${esc(CAL[o.tok] ? CAL[o.tok][0] : "their caller")}.</p>
      <p class="small muted">First to say yes gets it${o.away ? " (unless they come back first)" : ""}. Games you join part-way don’t count for the leaderboards.</p><div class="row" style="justify-content:center"><button data-x="1">No thanks</button><button class="pri big" data-g="take" data-seat="${o.seat}">🪑 Take it <small id="takecd">${left}s</small></button></div></div>`, { kind: "take" });
    const t = setInterval(() => { const el = $("takecd"); if (!el || !modalOpen("take")) { clearInterval(t); return; } const n = Math.round((o.until - G.now - (Date.now() - gotAt)) / 1000); if (n <= 0) { clearInterval(t); closeModal("take"); } else el.textContent = n + "s"; }, 500);
  }
  async function takeSeat(i) {
    const p = st.pl[i], tok = p ? p.tok : 0, was = p ? p.n : "";
    const r = await Net.api("/poly/take", { id: G.id, seat: i });
    if (!r.ok) { toast(esc(r.j.error || "Couldn’t take that seat.")); closeModal(); return; }
    closeModal(); Sfx.play("turn");
    got(r.j.game);
    FX.pop(`🪑 <b>You’re in!</b><small>You took over ${esc(was)}’s seat, playing as ${esc(CAL[tok][0])}.</small>`, "turn", 2200);
  }

  /* ---------- online: long-poll ---------- */
  function got(g) {
    const prevRev = G ? G.rev : -1; G = g; gotAt = Date.now();
    newChat();
    const wasWatching = watching; watching = g.you < 0;
    if (g.state && (g.rev !== prevRev || !st || wasWatching !== watching)) { st = g.state; me = g.you; VIEWER = me; enqueue(); }
    if (wasWatching !== watching) { tab = "log"; renderTabs(); renderPane(); if (watching && !over) { closeModal(); toast("🪑 You were away too long, so someone took over your seat. You’re watching now.", 5000); } }
    if (watching) setTimeout(seatOffer, 50);
    if (g.status === "done" && st && st.ph !== "over") { over = true; }
    if (g.rematch && modalOpen("over")) { const b = document.querySelector('[data-g="rematch"]'); if (b && !/Join/.test(b.textContent)) b.textContent = "🔁 Join the rematch"; }
    if (!busy) { renderCenter(); renderTabs(); if (tab === "chat" || tab === "trades" || tab === "mine") renderPane(); }
    bidWho();
  }
  function newChat() {
    if (!G || !G.chat) return;
    const fresh = G.chat.filter(c => c.t > chatT); if (!fresh.length) return;
    chatT = fresh[fresh.length - 1].t;
    fresh.forEach(c => {
      const row = document.querySelector(`.pl[data-pl="${c.s}"]`), text = c.e === -1 ? "💤 autopilot" : c.e === -2 ? "👋 back" : c.e === -3 ? "🪑 joined!" : POLY.EMOTES[c.e] ? emoHTML(c.e) : "";
      if (row && text) { const b = document.createElement("div"); b.className = "bub"; b.innerHTML = text; row.appendChild(b); setTimeout(() => b.remove(), 3300); }
      if (c.e >= 0) Sfx.play("click");
    });
    if (tab === "chat") renderPane();
  }
  async function poll() {
    if (pollOn) return; pollOn = true;
    const myMode = mode;
    while (pollOn && mode === myMode && G) {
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
  // back from another tab: whatever piled up plays instantly (you don't have to sit through everyone else's moves), and the game asks the server for news right away
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !mode) return;
    if (busy && q.length) catchUp = true;
    if (mode === "online" && pollCtl) { try { pollCtl.abort(); } catch (e) {} }
    if (mode === "solo" && !over && !busy) afterAnim();
  });

  /* ---------- clicks ---------- */
  document.addEventListener("click", async e => {
    if (!mode || !$("scr-game").classList.contains("on") && !modalOpen() && !e.target.closest(".spot")) return;
    if (walking) return;   // taps while you walk your piece are steps
    const cell = e.target.closest("[data-sq].cell");
    if (cell && !e.target.closest(".modal")) {
      const sq = +cell.dataset.sq, l = L();
      if (l.warp && sq !== st.pl[me].pos && !acting) { await act({ a: "goto", sq }); return; }
      if (pick && pick.sqs) { if (pick.sqs.includes(sq)) { const p = pick; pick = null; renderCenter(); await act({ a: "item", k: p.k, t: sq }); } else toast(pick.msg.replace(/<[^>]+>/g, "")); return; }
      cardModal(sq); return;
    }
    const pl = e.target.closest("[data-pl]"); if (pl && !e.target.closest(".modal")) { playerModal(+pl.dataset.pl); return; }
    const tw = e.target.closest("[data-tw]"); if (tw && tr && modalOpen("trade")) { tr.to = +tw.dataset.tw; tr.get = { c: 0, p: [], j: [0, 0] }; Sfx.play("click"); drawTrade(); return; }
    const tb = e.target.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; Sfx.play("click"); renderTabs(); renderPane(); return; }
    const pa = e.target.closest("[data-pa]");
    if (pa) { const sq = +pa.dataset.sq, ok = await act({ a: pa.dataset.pa, sq }); if (ok) { if (modalOpen("card")) cardModal(sq); if (modalOpen("build")) setTimeout(openBuild, 30); if (modalOpen("raise")) setTimeout(openRaise, 30); if (modalOpen("bid")) setTimeout(() => { if (st.auc && st.auc.open) openAuction(); else openBid(); }, 30); if (buyOpen && L().decline) setTimeout(() => buySpot(true), 30); if (tab === "mine") setTimeout(renderPane, 30); } return; }
    const ta = e.target.closest("[data-ta]");
    if (ta) {
      const id = +ta.dataset.id, k = ta.dataset.ta;
      if (k === "view") { const t = st.trades.find(x => x.id === id); if (t) showOffer(t); return; }
      if (modalOpen("offer")) closeModal(); const ok = await act({ a: k, id }); if (tab === "trades") renderPane(); return;
    }
    const em = e.target.closest("[data-emo]");
    if (em && mode === "online") { const r = await Net.api("/poly/chat", { id: G.id, e: +em.dataset.emo }); if (r.ok && r.j.game) got(r.j.game); else toast(esc(r.j.error || "Couldn’t send that.")); return; }
    const g = e.target.closest("[data-g]"); if (!g) return;
    const k = g.dataset.g;
    if (k === "roll") { if (!rollPtr) { shakeStart(); setTimeout(shakeEnd, 400); } return; }   // keyboard: a short shake
    if (["buy", "decline", "end", "bail", "card", "pay", "fight", "terms"].includes(k)) { if (k === "card" && !L().card) return; Spot.close(); if (k === "pay" && modalOpen("raise")) closeModal(); await act({ a: k }); return; }
    if (k === "iteminfo") { itemInfo(g.dataset.k, g.dataset.p === undefined ? undefined : +g.dataset.p); return; }
    if (k === "itemuse") { closeModal(); useItem(g.dataset.k); return; }
    if (k === "raiseopen") { openRaise(); return; }
    if (k === "giveupask") { modal(`<h2>🏳️ Give up?</h2><p>A bot takes over your seat and plays ${mode === "online" ? "on without you" : "out the rest of the game (you can watch, or skip to the end)"}. It counts as a loss${mode === "online" ? " on the leaderboards" : ""}.</p><div class="row end"><button data-x="1">Keep playing</button><button class="bad" data-g="${mode === "online" ? "leave" : "giveup"}">Give up</button></div>`); return; }
    if (k === "giveup") { closeModal(); Spot.close(); await act({ a: "leave" }); return; }
    if (k === "skipend") { finishNow(); return; }
    if (k === "spot") { buySpot(); return; }
    if (k === "mortbuy") {   // the "Mortgage to buy or bid" rule: raise exactly what's needed, then buy
      const l = L(); if (!l.decline || l.buy) { if (l.buy) { Spot.close(); await act({ a: "buy" }); } return; }
      const plan = planRaise(L().price || SQ[st.pl[me].pos].price); if (!plan) { toast("Even mortgaging everything isn’t enough."); return; }
      g.disabled = true; if (await runPlan(plan) && L().buy) { Spot.close(); await act({ a: "buy" }); } else if (buyOpen) buySpot(true);
      return;
    }
    if (k === "build") { openBuild(); return; }
    if (k === "item") { useItem(g.dataset.k); return; }
    if (k === "itemgo") { closeModal(); await act({ a: "item", k: g.dataset.k, t: g.dataset.t === undefined ? null : +g.dataset.t }); return; }
    if (k === "pickcancel") { pick = null; renderCenter(); return; }
    if (k === "bus") { await act({ a: "bus", v: +g.dataset.v }); return; }
    if (k === "miniplay") { startMini(); return; }
    if (k === "duelplay") { const d = (st.duels || []).find(x => L().duels.includes(x.id)); if (d) promptDuel(d, true); return; }
    if (k === "duelgo") { const d = (st.duels || []).find(x => x.id === +g.dataset.id); if (d) promptDuel(d, true); return; }
    if (k === "rps") { closeModal(); const id = +g.dataset.id; duelBusy[id] = 1; await act({ a: "duel", id, v: +g.dataset.v }); if (tab === "trades") renderPane(); return; }
    if (k === "betmode") { if (tr) { tr.bet = g.dataset.v === "trade" ? null : tr.bet || "coin"; drawTrade(); } return; }
    if (k === "betgame") { if (tr) { tr.bet = g.dataset.v; drawTrade(); } return; }
    if (k === "betopen") { tradeOpen(+g.dataset.to, true); return; }
    if (k === "locker") { PolyProg.locker(); return; }
    if (k === "rematch") { rematch(g); return; }
    if (k === "full") { bigMode(); return; }
    if (k === "bidopen") { openBid(); return; }
    if (k === "bidraise" || k === "bidpass") {
      const u = st.auc; if (!u || !u.open) return;
      let v = 0;
      if (k === "bidraise") {
        v = Math.floor(+$("bidv").value || 0); const min = u.hi + POLY.AUC_STEP; if (v < min) { toast("Bid at least " + money(min) + "."); return; }
        if (v > st.pl[me].cash) {   // the "Mortgage to buy or bid" rule: raise the difference first
          const plan = L().aucRaise && planRaise(v); if (!plan) { toast("You only have " + money(st.pl[me].cash) + "."); return; }
          g.disabled = true; const ok = await runPlan(plan); aucKey = "";
          if (!ok || !st.auc || st.auc.turn !== me) { if (modalOpen("bid")) openAuction(); return; }
        }
      }
      g.disabled = true; aucKey = ""; await act({ a: "bid", v }); if (modalOpen("bid")) openAuction(); return;
    }
    if (k === "bid") {
      const v = Math.max(0, Math.floor(+$("bidv").value || 0));
      if (v > st.pl[me].cash) { const plan = L().aucRaise && planRaise(v); if (!plan) { toast("You only have " + money(st.pl[me].cash) + "."); return; } g.disabled = true; if (!(await runPlan(plan))) { if (modalOpen("bid")) openBid(); return; } }
      closeModal("bid"); await act({ a: "bid", v }); return;
    }
    if (k === "autoraise") { if (modalOpen("raise")) closeModal(); await autoRaise(); return; }
    if (k === "bankruptask") { modal(`<h2>Go bankrupt?</h2><p>You’re out of the game and ${st.debt && st.debt.to >= 0 ? esc(st.pl[st.debt.to].n) + " gets everything you own" : "your properties go back to the bank"}. Only do this if you really can’t raise ${money(st.debt ? st.debt.amt : 0)}.</p><div class="row end"><button data-x="1">Keep trying</button><button class="bad" data-g="bankrupt">Go bankrupt</button></div>`); return; }
    if (k === "bankrupt") { closeModal(); await act({ a: "bankrupt" }); return; }
    if (k === "tradeopen") { tradeOpen(+g.dataset.to); return; }
    if (k === "tradesend") { const ok = await act(Object.assign({ a: "offer", to: tr.to, give: tr.give, get: tr.get }, tr.bet ? { bet: tr.bet } : {})); if (ok) { closeModal(); FX.chip(`${tr.bet ? "⚔️ Bet" : "🤝 Offer"} sent to <b>${esc(st.pl[tr.to].n)}</b>. Waiting for an answer…`, 2600); tab = "trades"; renderTabs(); renderPane(); } return; }
    if (k === "card-info") { cardModal(+g.dataset.sq); return; }
    if (k === "prof") { closeModal(); if (window.BACSocial) BACSocial.profile(g.dataset.id); return; }
    if (k === "take") { g.disabled = true; await takeSeat(+g.dataset.seat); return; }
    if (k === "back") { g.disabled = true; const r = await Net.api("/poly/back", { id: G.id }); if (r.ok && r.j.game) { got(r.j.game); toast("👋 Welcome back! Your seat is yours again."); } else { toast(esc(r.j.error || "That didn’t work.")); if (r.j.game) got(r.j.game); } return; }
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
      if (l.build.includes(sq)) b.push(`<button class="ok" data-pa="build" data-sq="${sq}">⬆️ Upgrade: ${esc(SQ[sq].u[st.lvl[sq]])} (${POLY.upCost(st, me, sq) ? money(POLY.upCost(st, me, sq)) : "free"})</button>`);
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
      ${(p.it || []).length ? `<div class="pitems">${p.it.filter(k => POLY.ITEMS[k]).map(k => `<button class="itb" data-g="iteminfo" data-k="${k}" data-p="${i}"><span>${ITEMS2(k).e}</span>${esc(ITEMS2(k).n)}</button>`).join("")}<small class="muted">${i === me ? "Your items: tap one to see what it does." : "Their items: tap one to see what it does."}</small></div>` : ""}
      <div class="list">${list.length ? list.map(x => `<div class="prop${st.mort[x] ? " m" : ""}" style="--gc:${SQ[x].t === "p" ? GROUPS[SQ[x].g].col : "#d9ffff"}" data-g="card-info" data-sq="${x}">${artOf(x, "sm")}<div class="grow"><b>${esc(SQ[x].n)}</b><small>${st.mort[x] ? "mortgaged" : st.lvl[x] ? `<span class="hs">${Board.houses(st.lvl[x])}</span> ${esc(SQ[x].u[st.lvl[x] - 1])}` : ""}</small></div></div>`).join("") : '<span class="muted small">No properties yet.</span>'}</div>
      <div class="row end" style="margin-top:10px">${takeable().includes(i) ? `<p class="small muted" style="flex-basis:100%;margin:0 0 6px">You’d take over everything this seat has and play the rest of the game. Games you join part-way don’t count for the leaderboards.</p><button class="pri" data-g="take" data-seat="${i}">🪑 Take over this seat</button>` : ""}${seat && seat.id && !seat.me && !seat.left && window.BACSocial ? `<button data-g="prof" data-id="${esc(seat.id)}">👤 Profile and rivalry</button>` : ""}${i !== me && !p.out && st.pl[me] && !st.pl[me].out && !over ? `<button class="pri" data-g="tradeopen" data-to="${i}">🤝 Trade with ${esc(p.n)}</button>` : ""}</div>`, { kind: "player" });
  }
  // 🎨 you changed something in the locker: show it right away (online, the server tells everyone else)
  function cosChanged(eq) { if (!st) return; if (mode === "online" && G && G.seats[me]) G.seats[me].cos = Object.assign({}, G.seats[me].cos || {}, eq || {}); applyRings(); renderPlayers(); }
  return { start, stop, got, cosChanged, refresh: () => { if (st && $("pls")) render(); }, get mode() { return mode; }, get state() { return st; }, set rng(f) { RNG = typeof f === "function" ? f : Math.random; }, set sid(v) { soloSid = v || 0; saveSolo(); } };
})();
