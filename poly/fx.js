/* ==========================================================================
   poly/fx.js  |  BACopoly: the camera, the 3D dice, the landing spotlight and the big moments
   Nothing in here changes the game: it only shows what poly/engine.js already decided.
     Cam     zooms the board in on a square (your moves) and back out
     Dice3   two 3D dice in the middle of the board: shake them, throw them
     Spot    the big property card that opens when you land somewhere (logo, lore, upgrades, buy buttons)
     FX      confetti, flying coins, Day 100/200/300 cutscenes, Timrek's entrance, stamps and pop-ups
   ========================================================================== */

/* ---------- the camera ---------- */
const Cam = (() => {
  let k = 1, x = 50, y = 50;
  const el = () => document.getElementById("cam");
  function apply(ms) {
    const c = el(); if (!c) return;
    const tx = Math.min(0, Math.max(100 - 100 * k, 50 - x * k)), ty = Math.min(0, Math.max(100 - 100 * k, 50 - y * k));   // keep the board's edges on screen
    c.style.transition = ms ? `transform ${ms}ms cubic-bezier(.3,.75,.3,1)` : "none";
    c.style.transform = k === 1 ? "" : `translate(${tx}%, ${ty}%) scale(${k})`;
    const w = document.getElementById("bwrap"); if (w) w.classList.toggle("zoomed", k > 1);
  }
  return {
    focus(sq, kk, ms) { const p = Board.xy(sq); x = p[0]; y = p[1]; k = kk || 1.8; apply(ms === undefined ? 450 : ms); },
    reset(ms) { if (k === 1) return; k = 1; x = y = 50; apply(ms === undefined ? 500 : ms); },
    get zoomed() { return k > 1; },
    zoom: () => (innerWidth < 700 ? 2.15 : 1.75),
  };
})();

/* ---------- 3D dice ---------- */
const Dice3 = (() => {
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const SPF = { 4: "📞", 5: "📞", 6: "🚂" };   // the BAC die (speed rule): 1, 2, 3, then 📞 📞 🚂
  const face = (n, bd) => `<div class="f f${n}">${[...Array(9).keys()].map(k => `<i class="${PIPS[n].includes(k) ? "on" : ""}"></i>`).join("")}${bd && SPF[n] ? `<b class="sp">${SPF[n]}</b>` : ""}</div>`;
  const cube = bd => `<div class="cube${bd ? " c3" : ""}">${[1, 2, 3, 4, 5, 6].map(n => face(n, bd)).join("")}</div>`;
  const ROT = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };   // [x, y] turns that bring each face to the front
  const spin = [0, 0, 0];
  // which dice show: one (🐌 lag, 🎯 Aim Bot), three (🎲 Triple Dice) or the BAC die as the third
  function kind(h, d, k) { h.classList.toggle("one", d.length === 1); h.classList.toggle("three", d.length === 3); h.classList.toggle("speed", k === "speed"); }
  const host = () => document.getElementById("dice");
  function set(i, v, turns, ms) {
    const c = host() && host().children[i]; if (!c) return;
    const r = ROT[v] || ROT[1]; spin[i] += turns;
    c.style.transition = ms ? `transform ${ms}ms cubic-bezier(.15,.85,.25,1)` : "none";
    c.style.transform = `rotateX(-22deg) rotateY(28deg) rotateX(${r[0] + 360 * spin[i]}deg) rotateY(${r[1] + 360 * Math.round(spin[i] * .75)}deg)`;
    c.dataset.v = v;
  }
  return {
    html: () => cube() + cube() + cube(true),
    show(d, k) { const h = host(); if (!h) return; d = (d || []).filter(v => v > 0); if (!d.length) d = [1, 1]; h.classList.remove("shake", "one", "toss", "dbl"); kind(h, d, k); d.forEach((v, i) => set(i, v, 0, 0)); h.classList.add("settled"); },
    skin(id) { const h = host(); if (!h) return; [...h.classList].filter(c => c.startsWith("sk-")).forEach(c => h.classList.remove(c)); if (id && id !== "classic") h.classList.add("sk-" + id); },   // the roller's dice skin (🎖️ shop)
    shake(on) { const h = host(); if (h) h.classList.toggle("shake", !!on); },
    async roll(d, fast, k) {   // tumble and land on the rolled faces (d: one, two or three dice; k = "speed" when the third is the BAC die)
      const h = host(); if (!h) return;
      const ms = typeof fast === "number" ? fast : fast ? 340 : 1150;
      h.classList.remove("shake", "settled"); kind(h, d, k); h.classList.toggle("dbl", d.length >= 2 && d[0] === d[1] && k !== "aim");
      h.classList.remove("toss"); void h.offsetWidth; h.style.setProperty("--tm", ms + "ms"); h.classList.add("toss");
      d.forEach((v, i) => set(i, v, fast ? 1 : 2 + Math.floor(Math.random() * 2), ms * (1 + 0.08 * i)));
      await new Promise(r => setTimeout(r, ms * (1.1 + 0.08 * (d.length - 1))));
      h.classList.add("settled");   // the faces that didn't land go dark, so the result is easy to read
    },
    async one(v, fast) { const h = host(); if (!h) return; h.classList.remove("settled", "three", "speed", "dbl"); h.classList.add("one"); set(0, v, fast ? 1 : 2, fast ? 450 : 1000); await new Promise(r => setTimeout(r, fast ? 480 : 1050)); h.classList.add("settled"); },
  };
})();

/* ---------- the landing spotlight ----------
   Spot.open(sq, {status, acts, auto}) zooms the square up from the board into a big card and returns a promise that resolves when it closes.
   status: html for the "who owns it" line. acts: html for buttons (they close the card when pressed, unless they have data-keep). auto: close by itself after this many ms.
   Spot.update({status, acts}) swaps those two in the card that's open (no zoom, and it keeps its scroll). */
const Spot = (() => {
  let cur = null;
  function track(q, lvl, owned) {   // the five named upgrades, with the ones built lit up
    return `<div class="sptrack"><div class="sprow base ${owned && !lvl ? "done" : ""}"><span class="sic">–</span><b>No upgrades</b><em>${money(q.rent[0])} · ${money(q.rent[0] * 2)} with the set</em></div>${q.u.map((u, k) => `<div class="sprow ${k < lvl ? "done" : ""} ${owned && k === lvl ? "next" : ""}"><span class="sic">${k === 4 ? '<i class="crown"></i>' : '<i class="h"></i>'.repeat(k + 1)}</span><b>${esc(u)}</b><em>${money(q.rent[k + 1])}</em></div>`).join("")}</div>`;
  }
  function body(sq, o) {
    const q = SQ[sq], st = o.st, g = q.t === "p" ? GROUPS[q.g] : null, lvl = st ? st.lvl[sq] : 0;
    const head = q.t === "p" ? `<small>${esc(g.title)} · ${esc(g.name.toLowerCase())} set</small>` : q.t === "rr" ? "<small>BAC video</small>" : "<small>Minecraft SMP · utility</small>";
    const art = q.t === "rr" ? thumb(q, "xl") : pic(q, "xl");
    return `<div class="spc ${q.t}" style="--gc:${g ? g.col : q.t === "rr" ? "#d9ffff" : "#ffe9a8"}">
      <div class="sph">${head}<b>${esc(q.n)}</b></div>
      <div class="spart">${art}</div>
      <p class="splore">${esc(q.d || "")}</p>
      ${o.status ? `<div class="spst">${o.status}</div>` : ""}
      ${q.t === "p" ? track(q, lvl, st && st.own[sq] >= 0) : q.t === "rr" ? `<div class="spnote">Rent ₵25 / 50 / 100 / 200 for 1 / 2 / 3 / 4 BAC videos</div>` : `<div class="spnote">Rent: 4× the dice, or 10× with both SMPs</div>`}
      ${o.acts ? `<div class="spacts">${o.acts}</div>` : '<div class="sptap">tap to continue</div>'}</div>`;
  }
  function close() {
    if (!cur) return; const c = cur; cur = null; clearTimeout(c.t);
    c.el.classList.add("out"); setTimeout(() => c.el.remove(), 220); c.res();
  }
  return {
    open(sq, o) {
      close();
      return new Promise(res => {
        const el = document.createElement("div"); el.className = "spot"; el.innerHTML = body(sq, o || {});
        document.body.appendChild(el);
        const card = el.querySelector(".spc"), cell = document.getElementById("c" + sq);
        if (cell) {   // zoom out of the square on the board
          const a = cell.getBoundingClientRect(), b = card.getBoundingClientRect();
          const sx = Math.max(.08, a.width / b.width), dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
          card.animate([{ transform: `translate(${dx}px,${dy}px) scale(${sx})`, opacity: .4 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.9,.3,1.12)" });
        }
        cur = { el, res, t: 0, o: o || {} };
        el.addEventListener("click", e => {
          if (!cur || cur.el !== el) return;
          if ((e.target.closest("button") && !e.target.closest("[data-keep]")) || !e.target.closest(".spc") || !cur.o.acts) close();
        });
        if (o && o.auto) cur.t = setTimeout(close, o.auto);
      });
    },
    close,
    update(o) {
      if (!cur || !o) return false; cur.o = Object.assign({}, cur.o, o);
      const s = cur.el.querySelector(".spst"), a = cur.el.querySelector(".spacts");
      if (s && o.status != null) s.innerHTML = o.status;
      if (a && o.acts != null) a.innerHTML = o.acts;
      return true;
    },
    get open_() { return !!cur; },
    track,
  };
})();

/* ---------- the big moments ---------- */
const FX = (() => {
  const layer = () => { let l = document.getElementById("fxl"); if (!l) { l = document.createElement("div"); l.id = "fxl"; document.body.appendChild(l); } return l; };
  // pops sit over the middle of the board (on a wide screen the board is on the left, with the players beside it); with a window open, in the middle of the screen
  const onBoard = (el, fy) => { const w = document.getElementById("bwrap"); if (!w || document.querySelector("#modal.show")) return el; const r = w.getBoundingClientRect(); if (r.width < 50) return el; el.style.left = (r.left + r.width / 2) + "px"; el.style.top = (r.top + r.height * (fy || 0.42)) + "px"; return el; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const centerOf = sq => { const c = document.getElementById("c" + sq); if (!c) return [innerWidth / 2, innerHeight / 2]; const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const tokAt = i => { const t = document.getElementById("t" + i); if (!t) return null; const r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  return {
    confetti(cols, n, at) {   // paper bits bursting out of a point (the middle of the screen by default)
      if (reduce()) return; const l = layer(), [x0, y0] = at || [innerWidth / 2, innerHeight * .42];
      for (let i = 0; i < (n || 60); i++) {
        const p = document.createElement("i"); p.className = "cf"; p.style.background = cols[i % cols.length]; p.style.left = x0 + "px"; p.style.top = y0 + "px";
        const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260, dx = Math.cos(a) * v, dy = Math.sin(a) * v - 160;
        l.appendChild(p);
        p.animate([{ transform: "translate(-50%,-50%) rotate(0)", opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: .45 }, { transform: `translate(${dx * 1.2}px,${dy + 420}px) rotate(${Math.random() * 1080}deg)`, opacity: 0 }], { duration: 1600 + Math.random() * 900, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => p.remove();
      }
    },
    coins(from, to, n) {   // commitment flying from one token to another (player indexes), or between squares when given {sq}
      if (reduce()) return; const a = typeof from === "object" ? centerOf(from.sq) : tokAt(from), b = typeof to === "object" ? centerOf(to.sq) : tokAt(to);
      if (!a || !b) return; const l = layer();
      for (let i = 0; i < (n || 6); i++) {
        const c = document.createElement("i"); c.className = "coin"; c.textContent = "₵"; c.style.left = a[0] + "px"; c.style.top = a[1] + "px"; l.appendChild(c);
        const mx = (b[0] - a[0]) / 2 + (Math.random() - .5) * 80, my = (b[1] - a[1]) / 2 - 90 - Math.random() * 60;
        c.animate([{ transform: "translate(-50%,-50%) scale(.6)", opacity: 0 }, { transform: `translate(calc(-50% + ${mx}px), calc(-50% + ${my}px)) scale(1.15)`, opacity: 1, offset: .45 }, { transform: `translate(calc(-50% + ${b[0] - a[0]}px), calc(-50% + ${b[1] - a[1]}px)) scale(.8)`, opacity: .9 }],
          { duration: 760, delay: i * 70, easing: "cubic-bezier(.3,.6,.4,1)", fill: "backwards" }).onfinish = () => c.remove();
      }
    },
    async pop(html, cls, ms) {   // a big word in the middle of the screen ("DOUBLES!", "YOUR TURN")
      const p = document.createElement("div"); p.className = "fxpop " + (cls || ""); p.innerHTML = html; onBoard(p, cls === "turn" ? 0.24 : 0.42); layer().appendChild(p);
      await sleep(ms || 1100); p.classList.add("out"); setTimeout(() => p.remove(), 300);
    },
    async day(k) {   // a new stretch of the game: the screen sweeps to the next call-day gradient
      const s = STAGES[k]; if (!s) return;
      const d = document.createElement("div"); d.className = "daycut";
      d.style.setProperty("--a", s.g[0]); d.style.setProperty("--b", s.g[1]); d.style.setProperty("--c", s.g[2]);
      d.innerHTML = `<div class="dct"><small>THE CALL HAS LASTED</small><b>DAY ${k * 100}</b><span>${esc((s.msg || "").replace(/^[^A-Za-z]*(Day \d+! )?/, ""))}</span></div>`;
      layer().appendChild(d); Sfx.play("whoosh");
      await sleep(reduce() ? 900 : 2100); d.classList.add("out"); setTimeout(() => d.remove(), 450);
    },
    async timrek(short) {   // Timrek walks on screen, letterboxed like a movie (a bit shorter when it isn't your turn)
      const d = document.createElement("div"); d.className = "lbx";
      d.innerHTML = `<i class="lt"></i><i class="lb"></i><img src="img/timrek.png" alt=""><div class="lbt"><small>uh oh</small><b>TIMREK THE TERRIBLE</b><span>wants the host chair</span></div>`;
      layer().appendChild(d); await sleep(reduce() ? 1000 : short ? 1700 : 2300); d.classList.add("out"); setTimeout(() => d.remove(), 450);
    },
    async glitch(html) {   // something went badly: call dropped, out of the game
      const d = document.createElement("div"); d.className = "glitch"; d.innerHTML = `<b data-t="${html.replace(/<[^>]+>/g, "").replace(/"/g, "")}">${html}</b>`;
      layer().appendChild(d); document.body.classList.add("shakey"); setTimeout(() => document.body.classList.remove("shakey"), 500);
      await sleep(1300); d.classList.add("out"); setTimeout(() => d.remove(), 300);
    },
    bars(sq) { const c = document.getElementById("c" + sq); if (!c) return; const b = document.createElement("i"); b.className = "barsfx"; c.appendChild(b); setTimeout(() => b.remove(), 1700); },
    chip(html, ms) {   // a quiet note at the top of the board (what the bots are up to)
      const w = document.getElementById("bwrap"); if (!w) return;
      let h = w.querySelector(".chips"); if (!h) { h = document.createElement("div"); h.className = "chips"; w.appendChild(h); }
      const c = document.createElement("div"); c.className = "chipfx"; c.innerHTML = html; h.appendChild(c);
      while (h.children.length > 3) h.firstChild.remove();
      setTimeout(() => { c.classList.add("out"); setTimeout(() => c.remove(), 300); }, ms || 2200);
    },
    async level(sq, lvl) {   // an upgrade goes up: its name, big
      const q = SQ[sq]; if (!q || !q.u) return; const g = GROUPS[q.g];
      const d = document.createElement("div"); d.className = "lvup" + (lvl === 5 ? " max" : ""); d.style.setProperty("--gc", g.col); onBoard(d, 0.38);
      d.innerHTML = `${pic(q, "md")}<div><small>${esc(q.n)} · upgrade ${lvl} of 5</small><b><span class="lvic">${lvl === 5 ? '<i class="crown"></i>' : '<i class="h"></i>'.repeat(lvl)}</span><span>${esc(q.u[lvl - 1])}</span></b><em>Rent is now ${money(q.rent[lvl])}</em></div>`;
      layer().appendChild(d); Sfx.play(lvl === 5 ? "win" : "levelup");
      if (lvl === 5) this.confetti(["#ffd84a", "#fff3b0", g.col], 50);
      await sleep(lvl === 5 ? 2000 : 1500); d.classList.add("out"); setTimeout(() => d.remove(), 300);
    },
    async trade(ok, a, b, st) {   // a trade you're part of went through, or didn't
      const d = document.createElement("div"); d.className = "tradefx " + (ok ? "ok" : "no"); onBoard(d, 0.4);
      const face = i => (st && st.pl[i] ? av(st.pl[i].tok, "lg") : "");
      d.innerHTML = ok ? `<div class="tfa l">${face(a)}</div><div class="tfm">🤝<b>DEAL!</b></div><div class="tfa r">${face(b)}</div>` : `<div class="tfa">${face(b)}</div><div class="tfm">🙅<b>NOPE</b><small>${esc(st && st.pl[b] ? st.pl[b].n : "")} turned it down</small></div>`;
      layer().appendChild(d); Sfx.play(ok ? "cash" : "bad");
      if (ok) this.confetti(["#3ddc97", "#ffd84a", "#8ab4ff", "#ff6fc2"], 40);
      await sleep(1700); d.classList.add("out"); setTimeout(() => d.remove(), 300);
    },
  };
})();

/* ---------- 2.0: chaos spinner, bet results, items, teleports, trails and win effects ---------- */
Object.assign(FX, (() => {
  const layer = () => { let l = document.getElementById("fxl"); if (!l) { l = document.createElement("div"); l.id = "fxl"; document.body.appendChild(l); } return l; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const onBoard = (el, fy) => { const w = document.getElementById("bwrap"); if (!w || document.querySelector("#modal.show")) return el; const r = w.getBoundingClientRect(); if (r.width < 50) return el; el.style.left = (r.left + r.width / 2) + "px"; el.style.top = (r.top + r.height * (fy || 0.42)) + "px"; el.classList.add("onb"); return el; };
  const tapOrWait = (el, ms) => new Promise(res => { let t = 0; const fin = () => { clearTimeout(t); el.onclick = null; res(); }; el.onclick = fin; t = setTimeout(fin, ms); });
  const tokCenter = i => { const t = document.getElementById("t" + i); if (!t) return null; const r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  // the little things a trail leaves behind (🎨 cosmetics)
  const TRAIL = { sparkle: ["✨", "⭐"], fire: ["🔥"], snow: ["❄️"], notes: ["🎵", "🎶"], coins: ["🪙"], stars: ["⭐", "🌟"], slime: ["🟢"], bagel: ["🥯"], pixel: ["🟪", "🟦", "🟩"], flutter: ["🦋"], cards: ["🃏"] };
  // what bursts out for a big moment (buying, finishing a set, winning)
  const BURST = { confetti: null, bagels: ["🥯"], sharks: ["🦈", "🎉"], glitch: ["📵", "⚡"], gold: ["🪙", "✨"], hearts: ["💜", "🐙"], fireworks: ["🎆", "🎇", "✨"], cardburst: ["🃏", "🎴"], pixels: ["🟨", "🟥", "🟦", "🟩"], stamps: ["📮", "✉️"] };
  return {
    // 🌀 a chaos event: the reel spins through the events and lands on this one
    async chaos(id, extra, short) {
      const C = POLY.CHAOS, c = C[id] || { n: id, e: "🌀", d: "" }, ids = POLY.CHAOS_IDS;
      const d = document.createElement("div"); d.className = "chaosfx"; onBoard(d, 0.42);
      const reel = [...Array(18)].map((_, k) => C[ids[(k * 7 + ids.indexOf(id) + 3) % ids.length]].e).concat([c.e]);
      d.innerHTML = `<div class="cxt">🌀 CHAOS</div><div class="cxreel"><div class="cxstrip">${reel.map(e => `<span>${e}</span>`).join("")}</div></div><div class="cxcard" hidden><b>${esc(c.n)}</b><p>${esc(c.d)}</p>${extra || ""}<small>tap to close</small></div>`;
      layer().appendChild(d); Sfx.play("whoosh");
      const strip = d.querySelector(".cxstrip"), spinMs = reduce() || short ? 500 : 1700;
      strip.animate([{ transform: "translateY(0)" }, { transform: `translateY(calc(-${reel.length - 1} * var(--cxh)))` }], { duration: spinMs, easing: "cubic-bezier(.12,.7,.15,1)", fill: "forwards" });
      for (let k = 0; k < 6; k++) setTimeout(() => Sfx.play("rattle"), k * spinMs / 7);
      await sleep(spinMs + 120); Sfx.play("card");
      d.querySelector(".cxcard").hidden = false; d.classList.add("landed");
      await tapOrWait(d, short ? 1400 : 2600); d.classList.add("out"); setTimeout(() => d.remove(), 300);
    },
    // ⚔️ a bet is settled: both players, how it was decided, and who takes what
    async bet(e, st, me) {
      const P = i => st.pl[i] || { n: "?", tok: 0 }, a = e.p, b = e.to, w = e.w, mine = a === me || b === me;
      const d = document.createElement("div"); d.className = "betfx"; onBoard(d, 0.42);
      const face = (i, k) => `<div class="bside ${k}">${av(P(i).tok, "lg")}<b>${esc(P(i).n)}</b></div>`;
      let mid = "";
      if (e.g === "coin") mid = `<div class="coin3 ${e.side === 0 ? "h" : "t"}"><i class="ch">${av(P(a).tok, "md")}</i><i class="ct">${av(P(b).tok, "md")}</i></div>`;
      else if (e.g === "dice" && e.d) mid = `<div class="bvs"><span>🎲 ${e.d[0][0]}+${e.d[0][1]}</span><b>vs</b><span>${e.d[1][0]}+${e.d[1][1]}</span></div>`;
      else if (e.g === "rps" && e.picks) mid = `<div class="bvs rps"><span class="rh">${["✊", "✋", "✌️"][e.picks[0]]}</span><b>vs</b><span class="rh">${["✊", "✋", "✌️"][e.picks[1]]}</span></div>`;
      else if (e.picks) mid = `<div class="bvs"><span>${e.picks[0]}</span><b>vs</b><span>${e.picks[1]}</span></div>`;
      else mid = `<div class="bvs"><b>⚔️</b></div>`;
      const take = sideText(st, w === a ? e.get : e.give);
      d.innerHTML = `<div class="btop">⚔️ ${esc((BETN[e.g] || "bet").replace(/^\S+ /, ""))}</div><div class="brow">${face(a, w === a ? "win" : "lose")}${mid}${face(b, w === b ? "win" : "lose")}</div>
        <div class="bres" hidden>${w === me ? "🏆 <b>You win!</b>" : `🏆 <b>${esc(P(w).n)}</b> wins`}<small>${e.forfeit ? "by forfeit · " : e.late ? "time ran out · " : e.coin ? "a tie, so a coin flip decided it · " : ""}takes ${take}</small></div>`;
      layer().appendChild(d); Sfx.play(e.g === "coin" ? "flip" : e.g === "dice" ? "dice" : "card");
      await sleep(e.g === "coin" ? (reduce() ? 300 : 1500) : 900);
      d.classList.add("done"); d.querySelector(".bres").hidden = false;
      Sfx.play(w === me ? "win" : mine ? "bad" : "cash");
      if (w === me) this.confetti(["#ffd84a", "#3ddc97", "#fff"], 50);
      await tapOrWait(d, mine ? 2600 : 1700); d.classList.add("out"); setTimeout(() => d.remove(), 300);
    },
    // a piece jumps straight to another square (🎯 triples, 🔀 swaps, 🛸 the UFO, 🔀 server hop)
    poof(sq) {
      const c = document.getElementById("c" + sq); if (!c) return;
      const p = document.createElement("i"); p.className = "poof"; c.appendChild(p); setTimeout(() => p.remove(), 700);
    },
    // a trail: little things left behind as a piece walks (🎨 cosmetics)
    trail(i, kind) {
      const set = TRAIL[kind]; if (!set || reduce()) return; const at = tokCenter(i); if (!at) return;
      const t = document.createElement("i"); t.className = "trl"; t.textContent = set[Math.floor(Math.random() * set.length)];
      t.style.left = at[0] + (Math.random() - 0.5) * 14 + "px"; t.style.top = at[1] + 8 + "px"; layer().appendChild(t); setTimeout(() => t.remove(), 900);
    },
    // a big moment's burst: confetti by default, or the player's 🎨 win effect
    burst(kind, cols, n, at) {
      const set = BURST[kind]; if (!set || reduce()) { this.confetti(cols, n, at); return; }
      if (kind === "glitch") { document.body.classList.add("shakey"); setTimeout(() => document.body.classList.remove("shakey"), 400); }
      const l = layer(), [x0, y0] = at || [innerWidth / 2, innerHeight * .42];
      for (let k = 0; k < Math.min(36, Math.round((n || 40) * 0.6)); k++) {
        const p = document.createElement("i"); p.className = "bst"; p.textContent = set[k % set.length]; p.style.left = x0 + "px"; p.style.top = y0 + "px"; l.appendChild(p);
        const a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 220, dx = Math.cos(a) * v, dy = Math.sin(a) * v - 140;
        p.animate([{ transform: "translate(-50%,-50%) scale(.4)", opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(1.1) rotate(${Math.random() * 90 - 45}deg)`, opacity: 1, offset: .5 }, { transform: `translate(${dx * 1.15}px,${dy + 300}px) scale(.9)`, opacity: 0 }], { duration: 1500 + Math.random() * 600, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => p.remove();
      }
    },
  };
})());
