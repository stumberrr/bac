/* ==========================================================================
   mon/battlescene.js  |  BACemon: the battle screen
   --------------------------------------------------------------------------
   Draws a battle and plays back the events battle.js returns: text, attack
   animations, HP and EXP bars, fainting, catching, level-ups, learning moves.
   S.wild(id, lv) and S.battle(trainer) start one and resolve with
   "win", "lose", "run", "flee" or "caught" when it's over.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, S = M.S, B = BATTLE, D = DATA;
  const EN = { x: 148, y: 4 }, PL = { x: 30, y: 48 };   // where the two BACemon stand
  let st = null, V = null;   // battle state, and what's on screen

  function view() {
    return {
      bg: "grass", t: 0, msg: null, enemy: null, player: null, eHP: 0, pHP: 0, pEXP: 0, eShow: false, pShow: false,
      eDy: 0, pDy: 0, eDx: 0, pDx: 0, eA: 1, pA: 1, eFlash: 0, pFlash: 0, ball: null, trainer: null, trX: 240, meX: -80, parts: [], shake: 0, sc: 1, eSc: 1, pSc: 1, gone: new Set(), bars: 0, isTrainer: false,
      ebox: 0, pbox: 0, ease: null,
    };
  }
  M.battleScene = {
    update() { if (!V) return; V.t++; for (const p of V.parts) p.t++; V.parts = V.parts.filter(p => p.t < p.life); if (V.eFlash > 0) V.eFlash--; if (V.pFlash > 0) V.pFlash--; if (V.shake > 0) V.shake--; },
    draw() { if (V) drawBattle(); },
  };

  /* ---------------- drawing ---------------- */
  const BG = {
    grass: ["#c8f0a8", "#a8d888", "#88c070", "#e8f8d8"], cave: ["#c8b090", "#a89070", "#8a7058", "#e0d0b8"], water: ["#a8d8f8", "#88c0f0", "#6aa0e0", "#d8f0ff"],
    gym: ["#e0d8f0", "#c8c0e0", "#a8a0c8", "#f4f0fa"], city: ["#e0e0e8", "#c8c8d4", "#a8a8b8", "#f4f4f8"], sky: ["#d0ecff", "#b0dcfa", "#90c8f0", "#ffffff"],
    snow: ["#f0f6ff", "#d8e6f6", "#b8cce8", "#ffffff"], toxic: ["#c8a8d8", "#a888c0", "#8a68a8", "#e8d8f0"], night: ["#3a3a6a", "#2a2a58", "#1a1a40", "#5a5a8a"],
  };
  function drawTimer() {   // online battles: seconds left to pick (the server picks for you at 0)
    const left = Math.max(0, Math.ceil((V.timer - Date.now()) / 1000));
    M.box(196, 2, 42, 17); M.rtext(String(left), 230, 7, left <= 15 ? "#e04848" : M.TEXT);
  }
  function drawBattle() {
    const ctx = M.ctx(), c = BG[V.bg] || BG.grass, sh = V.shake ? (V.shake % 4 < 2 ? 2 : -2) : 0;
    ctx.save(); ctx.translate(sh, 0);
    M.rect(-4, 0, 248, 112, c[3]);
    ctx.drawImage(M.getc("bbg:" + (V.bg || "grass"), () => battleBg(c)), 0, 0);
    // the foe
    if (V.trainer && V.trX < 240) drawTrainer(V.trainer, V.trX, 0);
    if (V.enemy && V.eShow && V.eA > 0) {
      const img = M.monC(V.enemy.id, { gold: V.enemy.gold });
      const s = V.eSc, w = 64 * s, h = 64 * s;
      ctx.globalAlpha = V.eA;
      if (!(V.eFlash && V.eFlash % 4 < 2)) ctx.drawImage(img, 0, 0, 64, 64 - Math.max(0, V.eDy), EN.x + V.eDx + (64 - w) / 2, EN.y + (64 - h) + Math.max(0, V.eDy), w, h - Math.max(0, V.eDy) * s);
      ctx.globalAlpha = 1;
    }
    // you
    if (V.meX > -80) ctx.drawImage(M.getc("meback2:" + JSON.stringify(M.G.look), () => backTrainer()), V.meX - 8, 48);
    if (V.player && V.pShow && V.pA > 0) {
      const img = M.monC(V.player.id, { back: true, gold: V.player.gold });
      const s = V.pSc, w = 64 * s, h = 64 * s;
      ctx.globalAlpha = V.pA;
      if (!(V.pFlash && V.pFlash % 4 < 2)) ctx.drawImage(img, 0, 0, 64, 64 - Math.max(0, V.pDy), PL.x + V.pDx + (64 - w) / 2, PL.y + (64 - h) + Math.max(0, V.pDy), w, h - Math.max(0, V.pDy) * s);
      ctx.globalAlpha = 1;
    }
    for (const p of V.parts) drawPart(p);
    if (V.ball) drawBallObj(V.ball);
    ctx.restore();
    partyBars();
    if (V.ebox && V.enemy) enemyBox(V.ebox);
    if (V.pbox && V.player) playerBox(V.pbox);
    if (V.msg) { M.textBoxFrame(); V.msg.forEach((ln, k) => M.text(ln, 12, 121 + k * 16)); }
    if (V.timer) drawTimer();
  }
  // the battle backdrop, pixel by pixel: soft horizontal bands up top, a field below, and two platforms with a grassy rim
  function battleBg(c) {
    const W = 240, H = 112, im = ART.mk(W, H), sh = (h, k) => { const r = ART.ramp(h); return "#" + r[k].slice(0, 3).map(v => v.toString(16).padStart(2, "0")).join(""); };
    for (let y = 0; y < H; y++) {
      const col = y < 20 ? c[3] : y < 36 ? (y % 4 === 0 ? c[0] : c[3]) : y < 46 ? (y % 3 === 0 ? c[3] : c[0]) : y < 70 ? c[0] : (y % 6 === 0 ? c[1] : c[0]);
      ART.rect(im, 0, y, W, 1, col);
    }
    for (let i = 0; i < 26; i++) { const x = (i * 53) % 236, y = 74 + (i * 29) % 34; ART.rect(im, x, y, 4, 1, c[1]); }
    const plat = (cx, cy, rx, ry, seed) => {
      for (let y = Math.floor(cy - ry); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
        const below = (x + 0.5 - cx) ** 2 / (rx * rx) + (y - 2.5 - cy) ** 2 / (ry * ry) <= 1;
        if (d > 1 && below) { ART.px(im, x, y, ART.hex(sh(c[2], 2))); continue; }   // the dark side of the platform
        if (d > 1) continue;
        let col = d > 0.78 ? c[2] : d > 0.55 ? c[1] : (dy < -0.1 ? sh(c[1], 0) : c[1]);
        ART.px(im, x, y, ART.hex(col));
      }
      for (let i = 0; i < 18; i++) {   // little grass tufts around the rim
        const a = (i / 18) * Math.PI * 2 + seed, tx = Math.round(cx + Math.cos(a) * rx * 0.8), ty = Math.round(cy + Math.sin(a) * ry * 0.72);
        ART.px(im, tx, ty, ART.hex(c[2])); ART.px(im, tx - 1, ty + 1, ART.hex(c[2])); ART.px(im, tx + 1, ty + 1, ART.hex(c[2]));
      }
    };
    plat(184, 61, 56, 11, 0.3); plat(64, 108, 66, 13, 1.1);
    return im;
  }
  function ellipse(cx, cy, rx, ry, fill, line) { const ctx = M.ctx(); ctx.fillStyle = line; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(cx, cy - 1, rx - 2, ry - 2, 0, 0, Math.PI * 2); ctx.fill(); }
  function drawTrainer(tr, x, y) {
    const ctx = M.ctx();
    ctx.drawImage(M.getc("trainer:" + JSON.stringify(tr.look || {}), () => ART.trainer(tr.look || {})), x, y);
    // BAC members also show their logo, small, like a badge on their shoulder
    if (tr.portrait) { M.box(x + 44, y + 2, 30, 30); ctx.drawImage(M.portrait(tr.portrait, 22), x + 48, y + 6); }
  }
  function backTrainer() {   // you, from behind, full size like the foe's trainer
    return ART.trainer(M.G.look || {}, { back: true });
  }
  function stBadge(stc, x, y) {
    if (!stc) return; const col = { psn: "#a040a0", tox: "#702070", brn: "#f08030", par: "#d8b020", slp: "#8890a0", frz: "#68c8d8" }[stc];
    M.rect(x, y, 22, 9, "#283040"); M.rect(x + 1, y + 1, 20, 7, col); M.ctext({ psn: "PSN", tox: "PSN", brn: "BRN", par: "PAR", slp: "SLP", frz: "FRZ" }[stc], x + 11, y, "#ffffff", null);
  }
  // the party balls: red = ready, orange = has a status, grey = fainted (only once you've seen it faint)
  const BALLS = ["#e04848", "#e8a030", "#a0a8b0"];
  function ballIcon(x, y, k) { M.ctx().drawImage(M.getc("pball" + k, () => ART.fromRows(["..kkk..", ".kRRRk.", "kkkkkkk", ".kWWWk.", "..kkk.."], { k: k === 2 ? "#687078" : "#28303c", R: BALLS[k], W: k === 2 ? "#c8ccd0" : "#f8f8f8" })), x, y); }
  function partyBalls(side, x, y, right) {
    const party = st.sides[side].party, n = party.length;
    party.forEach((m, k) => ballIcon(right ? x - (n - k) * 9 : x + k * 9, y, V.gone.has(m) ? 2 : m.st ? 1 : 0));
  }
  function partyBars() {
    if (!V.bars) return;
    const fx = Math.round(-130 * (1 - V.bars)), px = Math.round(130 * (1 - V.bars));
    M.rect(fx, 40, 120, 11, "#20283480"); partyBalls(1, fx + 8, 43);
    M.rect(120 + px, 96, 120, 11, "#20283480"); partyBalls(0, 232 + px, 99, true);
  }
  function enemyBox(t) {
    const m = V.enemy, x = 6 - (t < 1 ? Math.round((1 - t) * 120) : 0), y = 8;
    M.box(x, y, 108, 32, { fill: "#f8f4e8" });
    M.text(B.name(m), x + 9, y + 6); M.rtext("Lv" + m.lv, x + 100, y + 6);
    if (M.G.dex.caught[m.id]) M.ctx().drawImage(M.getc("caughtIcon", () => ART.fromRows(["..kkk..", ".kRWRk.", "kkkkkkk", ".kWWWk.", "..kkk.."], { k: "#28303c", R: "#e04848", W: "#f8f8f8" })), x + 9 + M.textW(B.name(m)) + 3, y + 7);
    M.text("HP", x + 9, y + 19, "#f0a020", "#a06010"); M.bar(x + 24, y + 21, 74, V.eHP / B.maxHp(m));
    stBadge(m.st, x + 76 - 50, y + 26);
    if (V.isTrainer && t >= 1) partyBalls(1, x + 8, y + 35);
  }
  function playerBox(t) {
    const m = V.player, x = 124 + (t < 1 ? Math.round((1 - t) * 130) : 0), y = 70, mx = B.maxHp(m);
    M.box(x, y, 112, 40, { fill: "#f8f4e8" });
    M.text(B.name(m), x + 9, y + 5); M.rtext("Lv" + m.lv, x + 104, y + 5);
    M.text("HP", x + 9, y + 17, "#f0a020", "#a06010"); M.bar(x + 24, y + 19, 80, V.pHP / mx);
    M.rtext(Math.ceil(V.pHP) + "/" + mx, x + 104, y + 24);
    stBadge(m.st, x + 9, y + 26);
    const s = D.SPECIES[m.id], lo = D.expFor(s.grow, m.lv), hi = D.expFor(s.grow, m.lv + 1);
    M.rect(x + 9, y + 34, 96, 2, "#506068"); M.rect(x + 9, y + 34, Math.round(96 * Math.max(0, Math.min(1, (V.pEXP - lo) / Math.max(1, hi - lo)))), 2, "#48a8f0");
  }
  function drawPart(p) {
    if (p.t < 0) return;
    const ctx = M.ctx(), k = p.t / p.life;
    if (p.k === "dot") { const x = p.x0 + (p.x1 - p.x0) * k, y = p.y0 + (p.y1 - p.y0) * k - Math.sin(k * Math.PI) * (p.arc || 0); ctx.fillStyle = p.c; ctx.fillRect(Math.round(x) - p.r, Math.round(y) - p.r, p.r * 2, p.r * 2); ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 1, 1); }
    else if (p.k === "ring") { ctx.strokeStyle = p.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x0, p.y0, 4 + k * p.r, 0, Math.PI * 2); ctx.stroke(); }
    else if (p.k === "spark") { ctx.fillStyle = p.c; const a = p.a + k * 2, r = p.r * (0.3 + k); ctx.fillRect(Math.round(p.x0 + Math.cos(a) * r), Math.round(p.y0 + Math.sin(a) * r), 2, 2); }
    else if (p.k === "star") { ctx.fillStyle = p.c; const x = p.x0 + Math.cos(p.a) * k * 20, y = p.y0 + Math.sin(p.a) * k * 14; M.text("★", x, y, p.c, null); void ctx; }
    else if (p.k === "arrow") { M.text(p.up ? "↑" : "↓", p.x0 + ((p.i * 13) % 40) - 20, p.y0 + (p.up ? -k * 24 : k * 24), p.c, null); }
  }
  function drawBallObj(b) {
    const ctx = M.ctx(), img = M.getc("bball:" + b.item, () => ballPic(b.item));
    ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y)); if (b.rot) ctx.rotate(b.rot); ctx.drawImage(img, -6, -6); ctx.restore();
  }
  function ballPic(item) {
    const top = { callball: "#e04848", greatcall: "#4878e0", ultracall: "#303038", quickcall: "#40b0d0", admincall: "#a050d0" }[item] || "#e04848";
    return ART.fromRows(["....kkkk....", "..kkRRRRkk..", ".kRRRRWRRRk.", ".kRRRRRRRRk.", "kRRRRRRRRRRk", "kkkkkWWkkkkk", "kWWWkWWkWWWk", "kWWWWkkWWWWk", ".kWWWWWWWWk.", ".kWWWWWWWWk.", "..kkWWWWkk..", "....kkkk...."], { k: "#28303c", R: top, W: "#f8f8f8" });
  }

  /* ---------------- little helpers that wait ---------------- */
  const wait = n => M.wait(n);
  function tween(n, fn) { return new Promise(res => { let t = 0; const L = { passthrough: true, invisible: true, update() { t++; fn(Math.min(1, t / n)); if (t >= n) M.finish(this); }, draw() {} }; M.layers.push(L); L._res = res; }); }
  async function msg(s, o) {
    o = o || {};
    const lines = M.wrap(M.fill(s), 214);
    for (let i = 0; i < lines.length; i += 2) {
      const pair = lines.slice(i, i + 2), full = pair.join("\n");
      // type it out
      const spd = [1, 2, 4, 99][(M.G.opts && M.G.opts.text) || 1] || 2;
      let shown = 0; const total = full.length;
      await new Promise(res => {
        const L = {
          t: 0, update(I) {
            this.t++;
            if (shown < total) { shown = Math.min(total, shown + ((I.held("a") || I.held("b")) ? 6 : spd)); const cut = full.slice(0, shown).split("\n"); V.msg = cut; if (I.hit("a") || I.hit("b")) { shown = total; V.msg = pair; } return; }
            V.msg = pair;
            if (o.wait) { if (I.hit("a") || I.hit("b")) { M.sfx && M.sfx("tick"); M.finish(this); } return; }
            if (this.t > total / spd + (o.hold || 34) || I.hit("a") || I.hit("b")) M.finish(this);
          }, draw() { if (o.wait && shown >= total && Math.floor(M.frame / 16) % 2 === 0) M.text("▼", 222, 138, "#e04848", "#f8c0c0"); },
        };
        M.push(L).then(res);
      });
    }
  }
  M.bmsg = msg;

  /* ---------------- starting a battle ---------------- */
  function bgFor() { const m = M.curMap(); if (!m) return "grass"; if (m.def.bbg) return m.def.bbg; const t = M.tileAt(m, M.P.x, M.P.y) || ""; if (M.P.surf) return "water"; if (/^c/.test(t)) return "cave"; if (!m.outdoor) return "gym"; return "grass"; }
  async function transition(trainer) {
    M.sfx && M.sfx(trainer ? "trainerStart" : "wildStart");
    for (let k = 0; k < 3; k++) { await M.fade(true, 4, "#ffffff"); await M.fade(false, 4, "#ffffff"); }
    // black bars close in
    await new Promise(res => { let t = 0; M.overlay = () => { const h = Math.min(80, t * 5); M.rect(0, 0, 240, h, "#000"); M.rect(0, 160 - h, 240, h, "#000"); }; const L = { passthrough: true, invisible: true, update() { if (++t > 18) { M.finish(this); } }, draw() {} }; M.layers.push(L); L._res = res; });
    M.overlay = null;
  }
  S.wild = async function (id, lv, o) {
    o = o || {};
    const goldRate = M.has("goldencharm") ? 256 : 512;
    const foe = B.mk(id, lv, { gold: o.gold !== undefined ? o.gold : Math.random() * goldRate < 1 });
    const nuz = M.nuzWild ? M.nuzWild(foe, o) : null;   // a Nuzlocke run: is this the area's one catch? (mon/nuzlocke.js)
    if (nuz && nuz.wait !== undefined) { if (nuz.wait) await M.say(nuz.wait); return "run"; }   // a Soul Link run: your partner hasn't caught up yet (told a moment ago: no battle, no repeat)
    if (nuz && nuz.can && M.nuzSoulMeet) nuz.claim = M.nuzSoulMeet(foe, nuz, o);   // a Soul Link run: if you both meet one at once, whoever met theirs first
    return run({ kind: "wild", foe: [foe], canRun: o.canRun !== false, music: o.music || "wild", legendary: o.legendary, bg: o.bg, boost: o.boost, host: o.host, canCatch: o.host ? false : o.canCatch, random: !!o.random, nuz });
  };
  S.battle = async function (tr, npc) {
    if (tr.cls === "rival") M.vo && M.vo("heylook", { chance: 0.6, cool: 300 });
    const foe = tr.team.map(([sp, lv, moves, gold]) => B.mk(sp, lv, { moves, gold }));
    return run({ kind: "trainer", foe, trainer: tr, music: tr.music || (tr.cls === "leader" ? "gym" : tr.cls === "rival" ? "rival" : tr.cls === "grunt" || tr.cls === "admin" || tr.cls === "boss" ? "terrible" : "trainer"), npc, bg: tr.bg });
  };
  async function run(o) {
    const G = M.G;
    if (o.trainer && !o.trainer.look) { const n = o.npc || (M.facingNpc && M.facingNpc()); if (n && n.look) o.trainer.look = n.look; }
    if (!G.party.some(m => m.hp > 0)) return "lose";
    M.music && M.music(o.music);
    await transition(o.kind === "trainer");
    st = B.start({ kind: o.kind, party: G.party, foe: o.foe, trainer: o.trainer ? { name: (D.CLASSES[o.trainer.cls] && o.trainer.cls !== "rival" ? D.CLASSES[o.trainer.cls] + " " : "") + o.trainer.name, ai: o.trainer.ai || (o.trainer.cls === "leader" || o.trainer.cls === "elite" || o.trainer.cls === "champion" || o.trainer.cls === "boss" || o.trainer.cls === "rival" ? 2 : 1), items: o.trainer.items } : null, group: G.group && M.has("groupcall"), canRun: o.canRun, canCatch: o.canCatch, cap: M.nuzCap ? M.nuzCap() : 0, xpMul: M.luckyOn && M.luckyOn() ? 1.5 : 1 });
    if (o.boost) for (const k in o.boost) if (k in st.sides[1].v.stg) st.sides[1].v.stg[k] = o.boost[k];   // a Host BACemon starts with its stats raised
    V = view(); V.bg = o.bg || bgFor();
    const prevScene = M.scene; M.scene = M.battleScene;
    G.stats.battles++;
    let result;
    try { result = await play(o); }
    catch (e) { console.error(e); result = "run"; }
    // a Nuzlocke run: the area's catch is used up, and every BACemon that fainted is gone for good (mon/nuzlocke.js)
    if (o.nuz && M.nuzEndWild) M.nuzEndWild(o, result);
    const lost = M.nuzAfter ? M.nuzAfter(o, result) : [];
    if (lost.length && !G.party.length) result = "lose";   // knocked out together with the last foe: still a wipe
    const over = result === "lose" && M.nuzWipe ? M.nuzWipe(o) : false;   // the whole team is gone: the run is over
    if (M.nuzOverDone) M.nuzOverDone();
    if (over && M.nuzGameOver && (await M.nuzGameOver("wipe", { after: true })) !== "keep") return "lose";   // GAME OVER first (a new run starts on a fresh page)
    // back to the world
    for (const m of G.party) { delete m._fainted; }
    await M.fade(true, 14);
    M.scene = prevScene === M.battleScene ? M.overworld : prevScene; V.msg = null;
    const map = M.curMap();
    if (result === "lose" && !(o.trainer && o.trainer.canLose)) { await blackout(); if (over) await M.nuzOverSay(); return "lose"; }
    if (result === "lose") S.heal();
    M.music && M.music(map ? map.def.music : null);
    await M.fade(false, 14);
    if (over) await M.nuzOverSay(); else if (lost.length) await M.nuzMourn(lost);
    // a few BAC voice clips at the natural moments (only sometimes, see M.vo)
    if (result === "run" && o.kind === "wild") M.vo && M.vo("seeyou", { chance: 0.35, cool: 180 });
    if (result === "lose" && o.trainer && o.trainer.canLose) M.vo && M.vo("runback", { chance: 0.8, cool: 120 });
    if (result === "win" && o.trainer && o.trainer.cls === "admin") M.vo && M.vo("ohhh", { chance: 0.5, cool: 300 });
    await evolutions();
    st = null; V = null;
    M.autosave && M.autosave();
    return result;
  }
  async function blackout() {
    const G = M.G, lost = Math.floor(G.money / 2);
    M.scene = M.battleScene; V.msg = null; V.enemy = null; V.trainer = null; V.player = null;
    M.rect && (V.bg = "night");
    await M.fade(false, 6);
    M.vo && M.vo("sadnews", { cool: 90 });
    await M.say("{p} is out of usable BACemon!");
    await M.say(lost ? "{p} panicked and dropped ₵" + lost.toLocaleString("en-US") + "..." : "{p} panicked...");
    G.money -= lost;
    await M.say("...");
    S.heal();
    await M.fade(true, 20);
    st = null; V = null;
    const h = G.heal;
    await M.enter(h.map, h.x, h.y, "down", { instant: true });
    await M.fade(false, 20);
    await M.say(h.map === "lobby" ? "Mom: {p}! You look exhausted. I patched up your BACemon. Be careful out there!" : "Your BACemon were healed at the BACemon Center. Be more careful next time!");
  }

  /* ---------------- the battle itself ---------------- */
  async function play(o) {
    const G = M.G, foe = o.foe[0];
    V.enemy = foe; V.eHP = foe.hp; V.player = null; V.isTrainer = o.kind === "trainer";
    for (const sd of st.sides) for (const m of sd.party) if (m.hp <= 0) V.gone.add(m);
    // intro: the foe slides in from the left, you from the right
    if (o.kind === "trainer") V.trainer = o.trainer;
    V.trX = o.kind === "trainer" ? -70 : 240; V.meX = 240; V.eShow = o.kind === "wild"; V.eDx = -200;
    await tween(40, k => { V.eDx = -200 * (1 - k); V.meX = 240 - (240 - 24) * k; if (o.kind === "trainer") V.trX = -70 + (160 + 70) * k; });
    if (o.kind === "wild") {
      M.seen(foe.id); M.cry && M.cry(foe.id);
      if (foe.gold) { M.sfx && M.sfx("shiny"); M.vo && M.vo("lookwhat"); for (let i = 0; i < 12; i++) V.parts.push({ k: "spark", x0: EN.x + 32, y0: EN.y + 36, a: i / 12 * Math.PI * 2, r: 30, c: "#f8e060", t: 0, life: 40 }); }
      V.ebox = 0; await tween(16, k => { V.ebox = k; });
      await msg((foe.gold ? "Whoa! A Golden " : o.legendary || o.host ? "" : "A wild ") + B.name(foe) + (o.host ? ", the Host of the call, appeared!" : " appeared!") + (foe.gold ? " It's shining!" : ""));
      if (o.nuz && o.nuz.claim) await o.nuz.claim;   // (a Soul Link: the answer is back by now)
      if (o.nuz && o.nuz.note) await msg(o.nuz.note);
      if (o.boost) await msg(B.name(foe) + "'s aura is huge! Its stats went up!");
    } else {
      const showBars = tween(12, k => { V.bars = k; });
      await msg(o.trainer.cls === "rival" ? o.trainer.name + " wants to battle!" : (D.CLASSES[o.trainer.cls] || "") + " " + o.trainer.name + " would like to battle!");
      await showBars;
      await tween(20, k => { V.trX = 160 + 90 * k; V.bars = 1 - k; });
      V.trainer = null; V.bars = 0;
      await sendOut(1, 0, o);
    }
    // you send out your first BACemon
    await tween(16, k => { V.meX = 24 - 110 * k; });
    await sendOut(0, st.sides[0].act, o);
    // turns
    for (;;) {
      if (M.nuzOverNow && M.nuzOverNow()) { st.over = "run"; break; }   // the run ended (GAME OVER, mon/nuzlocke.js) and you kept playing: this battle's over
      // a Soul Link run: a linked BACemon that just fell in your partner's game falls here too (mon/soullink.js)
      if (M.nuzSoulMidBattle) { const ev = M.nuzSoulMidBattle(st); if (ev) { await playEvents(ev, o); if (st.over) break; } }
      if (st.need) { const k = await M.partyMenu({ battle: true, forced: true, st }); await playEvents(B.switchIn(st, k), o); continue; }
      const a = await chooseAction(o);
      if (!a) continue;
      const ev = B.turn(st, a);
      await playEvents(ev, o);
      if (st.over) break;
    }
    // the end
    if (st.over === "win" && o.kind === "trainer") {
      M.music && M.music("victory");
      V.trainer = o.trainer; V.trX = 240; await tween(24, k => { V.trX = 240 - 80 * k; });
      await msg("{p} defeated " + st.trainer.name + "!");
      if (o.trainer.lose) await msg(o.trainer.lose, { wait: true });
      const money = o.trainer.money || 0;
      if (money) { S.money(money); await msg("{p} got ₵" + money.toLocaleString("en-US") + " for winning!"); }
      G.stats.trainers++;
    } else if (st.over === "win") { M.music && M.music("victoryWild"); await wait(30); G.stats.wild++; }
    else if (st.over === "lose") {
      if (o.kind === "trainer" && o.trainer.win) { V.trainer = o.trainer; V.trX = 160; await msg(o.trainer.win, { wait: true }); }
    } else if (st.over === "run") { M.sfx && M.sfx("run"); await wait(10); }
    return st.over;
  }
  async function sendOut(side, idx, o, hp) {
    const m = st.sides[side].party[idx], hp0 = hp === undefined ? m.hp : hp;   // the HP it came out with; this turn's hits play out after
    if (side === 0) {
      V.player = m; V.pHP = hp0; V.pEXP = m.exp; V.pShow = false; V.pbox = 0;
      // the ball arcs out, pops, and out comes your BACemon
      V.ball = { item: m.ball || "callball", x: 20, y: 70, rot: 0 };
      await tween(22, k => { V.ball.x = 20 + 40 * k; V.ball.y = 70 - Math.sin(k * Math.PI) * 30 + k * 30; V.ball.rot = k * 8; });
      V.ball = null; M.sfx && M.sfx("ballPop");
      V.pShow = true; V.pSc = 0.1; await tween(10, k => { V.pSc = 0.1 + 0.9 * k; });
      M.cry && M.cry(m.id);
      await tween(14, k => { V.pbox = k; });
    } else {
      V.enemy = m; V.eHP = hp0; V.eShow = false; V.ebox = 0; V.eDx = 0;
      M.sfx && M.sfx("ballPop");
      V.eShow = true; V.eSc = 0.1; await tween(10, k => { V.eSc = 0.1 + 0.9 * k; });
      M.seen(m.id); M.cry && M.cry(m.id);
      await tween(14, k => { V.ebox = k; });
    }
  }

  /* ---------------- choosing what to do ---------------- */
  async function chooseAction(o) {
    const me = B.act(st, 0);
    for (;;) {
      V.msg = null;
      const pick = await actionMenu(me);
      if (pick < 0) return null;   // a linked BACemon just fell in your partner's game: the turn loop plays that first
      if (pick === 0) {   // FIGHT
        if (!me.moves.some(x => x.pp > 0)) { await msg(B.name(me) + " has no moves left!"); return { k: "move", i: 0, struggle: true }; }
        const mi = await moveMenu(me);
        if (mi < 0) continue;
        if (me.moves[mi].pp <= 0) { await msg("There's no PP left for this move!"); continue; }
        return { k: "move", i: mi };
      }
      if (pick === 1) {   // BAG
        const r = await M.bagMenu({ battle: true, st });
        if (!r) continue;
        if (r.ball) {
          if (o.kind === "trainer") { await msg("You can't catch another trainer's BACemon!"); continue; }
          if (o.nuz && M.nuzSoulBall) await M.nuzSoulBall(o);   // a Soul Link run: still yours? (your partner may have caught one since)
          if (o.nuz && !o.nuz.can) { await msg(o.nuz.why); continue; }   // a Nuzlocke run: not this one (the ball isn't used)
          M.removeItem(r.item); return { k: "ball", item: r.item };
        }
        M.removeItem(r.item); return { k: "item", item: r.item, on: r.on, move: r.move };
      }
      if (pick === 2) {   // BACEMON
        const k = await M.partyMenu({ battle: true, st });
        if (k === null || k === undefined || k < 0) continue;
        return { k: "switch", to: k };
      }
      if (pick === 3) {   // RUN
        if (o.kind === "trainer") { await msg("No! There's no running from a trainer battle!"); continue; }
        return { k: "run" };
      }
    }
  }
  function actionMenu(me) {
    const opts = ["FIGHT", "BAG", "BACEMON", "RUN"];
    return M.push({
      i: M._lastAct || 0,
      update(I) {
        if ((M.nuzSoulFallNow && M.nuzSoulFallNow()) || (M.nuzOverNow && M.nuzOverNow())) { M.finish(this, -1); return; }   // (a Soul Link fall, or the run just ended: mon/soullink.js, mon/nuzlocke.js)
        if (I.hit("up") || I.hit("down")) { this.i ^= 2; M.sfx && M.sfx("move"); }
        if (I.hit("left") || I.hit("right")) { this.i ^= 1; M.sfx && M.sfx("move"); }
        if (I.hit("a")) { M.sfx && M.sfx("select"); M._lastAct = this.i; M.finish(this, this.i); }
        if (I.hit("b") && this.i !== 3) { this.i = 3; M.sfx && M.sfx("move"); }
      },
      draw() {
        M.textBoxFrame(); M.text("What will", 12, 121); M.text(B.name(me) + " do?", 12, 137);
        M.box(124, 112, 114, 46);
        opts.forEach((t, k) => { const x = 140 + (k % 2) * 50, y = 122 + Math.floor(k / 2) * 16; M.text(t, x, y); if (k === this.i) M.cursor(x - 9, y); });
      },
    });
  }
  /* ---------------- move info: what a move does, in plain words (also used by the summary, the bag and the shop) ---------------- */
  const ST_DO = { par: "paralyze", brn: "burn", slp: "put to sleep", frz: "freeze", psn: "poison", tox: "badly poison" };
  const ST_DID = { par: "Paralyzes", brn: "Burns", slp: "Puts to sleep", frz: "Freezes", psn: "Poisons", tox: "Badly poisons" };
  const STAT_N = { atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed", acc: "accuracy", eva: "evasion" };
  function statWords(list, whose) {
    if (list.length >= 5 && list.every(([, n]) => n === list[0][1])) return (Math.abs(list[0][1]) > 1 ? "Sharply " + (list[0][1] > 0 ? "raises" : "lowers") : list[0][1] > 0 ? "Raises" : "Lowers") + " all " + (whose === "its own" ? "its" : whose) + " stats";
    const groups = {}; for (const [k, n] of list) (groups[n] = groups[n] || []).push(STAT_N[k] || k);
    return Object.entries(groups).map(([n, ks]) => (Math.abs(n) > 1 ? "Sharply " + (n > 0 ? "raises" : "lowers") : n > 0 ? "Raises" : "Lowers") + " " + whose + " " + ks.join(" and ")).join(". ");
  }
  M.moveDesc = function (mv) {
    const f = mv.fx || {}, out = [], dmg = mv.cat !== "t";
    if (f.random) out.push("Uses a random attack.");
    if (f.nothing) out.push("Does nothing. Yet.");
    if (f.protect) out.push("Blocks attacks this turn.");
    if (f.endure) out.push("Holds on with 1 HP this turn.");
    if (f.rest) out.push("Sleeps 2 turns to fully heal.");
    if (f.heal && !f.rest) out.push("Heals half its HP." + (f.cure ? " Also cures status." : ""));
    if (f.roar) out.push("Wild ones run away. Trainers must switch.");
    if (f.fixed === "lv") out.push("Damage equals the user's level.");
    if (f.multi) out.push(f.multi[1] === 2 ? "Hits twice." : "Hits 2 to 5 times.");
    if (f.reversal) out.push("Stronger at low HP.");
    if (f.acrit) out.push("Always a critical hit.");
    else if (f.crit) out.push("Often a critical hit.");
    if (f.fakeout) out.push("First turn out only. Flinches.");
    else if (f.flinch) out.push(f.flinch + "% chance to flinch.");
    if (f.st) out.push(dmg && (f.ch || 100) < 100 ? (f.ch || 100) + "% chance to " + ST_DO[f.st] + "." : ST_DID[f.st] + " the foe.");
    if (f.conf) out.push(dmg && f.conf < 100 ? f.conf + "% chance to confuse." : "Confuses the foe.");
    if (f.stat) out.push((dmg && (f.ch || 100) < 100 ? (f.ch || 100) + "% chance: " : "") + statWords(f.stat, "the foe's").replace(/^S/, dmg && (f.ch || 100) < 100 ? "s" : "S") + ".");
    if (f.self) out.push(((f.sch || 100) < 100 ? (f.sch || 100) + "% chance: " : "") + statWords(f.self, "its own") + ".");
    if (f.drain) out.push("Heals " + Math.round(f.drain * 100) + "% of the damage.");
    if (f.recoil) out.push("It takes " + (f.recoil < 0.3 ? "1/4" : f.recoil < 0.4 ? "1/3" : "1/2") + " of the damage too.");
    if (mv.prio > 0) out.push("Goes first.");
    if (mv.prio < 0) out.push("Goes last.");
    if (!out.length) out.push(dmg ? "A plain attack." : "No extra effect.");
    return out.join(" ").replace(/\. ([a-z])/g, (x, c) => ". " + c.toUpperCase());
  };
  // a box along the bottom of the screen with a move's type, numbers and effect
  M.moveInfoBox = function (mv) {
    if (!mv) return;
    M.box(2, 104, 236, 54, { fill: "#f8f4e8" });
    M.typeBadge(mv.type, 10, 111); M.text(M.moveFacts(mv), 50, 111, "#8a6a4a");
    M.wrap(M.moveDesc(mv), 218).slice(0, 3).forEach((ln, j) => M.text(ln, 10, 124 + j * 11));
  };
  M.moveFacts = mv => (mv.cat === "t" ? "STATUS" : mv.cat === "p" ? "PHYSICAL" : "SPECIAL") + "  POW " + (mv.cat === "t" ? "-" : mv.fx && mv.fx.fixed ? "LV" : mv.pow || "?") + "  ACC " + (mv.acc ? mv.acc : "-");
  // how well a move would do against the BACemon you're facing right now
  function effOn(mv, foe) {
    if (!foe || mv.cat === "t" || mv.type === "none" || (mv.fx && mv.fx.fixed)) return null;
    const m = D.eff(mv.type, D.SPECIES[foe.id].types);
    return m === 0 ? ["NO EFFECT", "#8890a0", 2] : m > 1 ? ["SUPER EFFECTIVE", "#d04030", 0] : m < 1 ? ["NOT VERY EFFECTIVE", "#4070c0", 1] : null;
  }
  // a tiny pixel mark: up arrow = super effective, down arrow = not very effective, x = no effect
  function effMark(x, y, e) {
    const r = (dx, dy, w) => M.rect(x + dx, y + dy, w, 1, e[1]);
    if (e[2] === 0) { r(2, 0, 1); r(1, 1, 3); r(0, 2, 5); r(2, 3, 1); r(2, 4, 1); r(2, 5, 1); }
    else if (e[2] === 1) { r(2, 0, 1); r(2, 1, 1); r(2, 2, 1); r(0, 3, 5); r(1, 4, 3); r(2, 5, 1); }
    else for (let i = 0; i < 5; i++) { r(i, i, 1); r(4 - i, i, 1); }
  }
  function moveMenu(me) {
    return M.push({
      i: Math.min(M._lastMove || 0, me.moves.length - 1),
      update(I) {
        if ((M.nuzSoulFallNow && M.nuzSoulFallNow()) || (M.nuzOverNow && M.nuzOverNow())) { M.finish(this, -1); return; }   // (back to the action menu, which steps aside for a Soul Link fall)
        const n = me.moves.length;
        if (I.hit("up") || I.hit("down")) { const j = this.i ^ 2; if (j < n) { this.i = j; M.sfx && M.sfx("move"); } }
        if (I.hit("left") || I.hit("right")) { const j = this.i ^ 1; if (j < n) { this.i = j; M.sfx && M.sfx("move"); } }
        if (I.hit("a")) { M.sfx && M.sfx("select"); M._lastMove = this.i; M.finish(this, this.i); }
        if (I.hit("b")) { M.sfx && M.sfx("back"); M.finish(this, -1); }
      },
      draw() {
        M.box(2, 112, 160, 46);
        me.moves.forEach((x, k) => { const mv = D.MOVES[x.id], tx = 16 + (k % 2) * 74, ty = 122 + Math.floor(k / 2) * 16; M.text(mv.name.length > 12 ? mv.name.slice(0, 11) + "." : mv.name, tx, ty, x.pp ? M.TEXT : "#b0b0b8"); if (k === this.i) M.cursor(tx - 9, ty); });
        me.moves.forEach((x, k) => { const mv = D.MOVES[x.id], e = effOn(mv, V.enemy); if (e) { const nm = mv.name.length > 12 ? mv.name.slice(0, 11) + "." : mv.name; effMark(16 + (k % 2) * 74 + Math.min(66, M.textW(nm) + 3), 123 + Math.floor(k / 2) * 16, e); } });
        for (let k = me.moves.length; k < 4; k++) M.text("-", 16 + (k % 2) * 74, 122 + Math.floor(k / 2) * 16);
        M.box(164, 112, 74, 46);
        const x = me.moves[this.i]; if (!x) return; const mv = D.MOVES[x.id];
        M.text("PP", 172, 121); M.rtext(x.pp + "/" + x.max, 230, 121, x.pp <= x.max / 4 ? "#e04848" : M.TEXT);
        M.typeBadge(mv.type, 172, 136); M.rtext(mv.cat === "t" ? "-" : mv.pow ? String(mv.pow) : "?", 230, 137);
        // what it does, right above the menu
        const e = effOn(mv, V.enemy), lines = M.wrap(M.moveDesc(mv), 108).slice(0, 3);
        M.box(2, 49, 122, 62, { fill: "#f8f4e8" });
        M.text(mv.cat === "t" ? "STATUS" : mv.cat === "p" ? "PHYSICAL" : "SPECIAL", 9, 55, "#8a6a4a"); M.rtext("ACC " + (mv.acc ? mv.acc : "-"), 117, 55, "#8a6a4a");
        lines.forEach((ln, j) => M.text(ln, 9, 66 + j * 11));
        if (e) M.text(e[0], 9, 99, e[1]);
      },
    });
  }

  /* ---------------- playing back what happened ---------------- */
  async function playEvents(ev, o) {
    for (const e of ev) {
      switch (e.t) {
        case "text": await msg(e.s); break;
        case "anim": await anim(e); break;
        case "hit": await hitFx(e); break;
        case "hp": await hpBar(e); break;
        case "status": break;
        case "stat": await statFx(e); break;
        case "faint": await faint(e); break;
        case "send": await sendOut(e.side, e.idx, o, e.hp); break;
        case "recall": await recall(e); break;
        case "exp": await expBar(e); break;
        case "level": await levelUp(e); break;
        case "learn": await learnMove(st.sides[0].party[e.idx], e.move); break;
        case "ball": await throwBall(e); break;
        case "block": V.ball = null; break;
        case "shake": await shakes(e); break;
        case "caught": await caught(o); break;
        case "run": case "flee": break;
        case "need": break;
      }
    }
  }
  const sideXY = s => (s === 1 ? { x: EN.x + 32, y: EN.y + 36 } : { x: PL.x + 32, y: PL.y + 40 });
  async function anim(e) {
    const from = sideXY(e.side), to = sideXY(1 - e.side), col = D.TYPE_COLOR[e.type] || "#ffffff";
    if (M.G.opts.anim === 0) return;
    M.sfx && M.sfx(e.cat === "t" ? "status" : e.cat === "p" ? "physical" : "special:" + e.type);
    if (e.cat === "p") {
      const dir = e.side === 0 ? 1 : -1;
      await tween(6, k => { if (e.side === 0) V.pDx = 10 * k * dir; else V.eDx = 10 * k * dir; });
      await tween(6, k => { if (e.side === 0) V.pDx = 10 * (1 - k) * dir; else V.eDx = 10 * (1 - k) * dir; });
    } else if (e.cat === "s") {
      for (let i = 0; i < 8; i++) V.parts.push({ k: "dot", x0: from.x, y0: from.y, x1: to.x + (i % 3 - 1) * 6, y1: to.y + ((i * 5) % 7 - 3), arc: e.type === "water" || e.type === "grass" ? 12 : 4, r: 2, c: col, t: -i * 2, life: 22 });
      await wait(30);
      for (let i = 0; i < 6; i++) V.parts.push({ k: "spark", x0: to.x, y0: to.y, a: i, r: 18, c: col, t: 0, life: 14 });
      await wait(10);
    } else {
      const tgt = e.move && D.MOVES[e.move] && (D.MOVES[e.move].fx.stat || D.MOVES[e.move].fx.st || D.MOVES[e.move].fx.conf) ? to : from;
      for (let i = 0; i < 3; i++) V.parts.push({ k: "ring", x0: tgt.x, y0: tgt.y, r: 22, c: col, t: -i * 6, life: 18 });
      await wait(26);
    }
  }
  async function hitFx(e) {
    M.sfx && M.sfx(e.eff > 1 ? "hitSuper" : e.eff < 1 ? "hitWeak" : "hit");
    if (e.side === 1) V.eFlash = 16; else { V.pFlash = 16; V.shake = 8; }
    await wait(16);
  }
  async function hpBar(e) {
    const key = e.side === 1 ? "eHP" : "pHP", from = V[key], to = e.hp, n = Math.max(8, Math.min(40, Math.abs(from - to) * 2));
    if (from === to) return;
    await tween(n, k => { V[key] = from + (to - from) * k; });
    V[key] = to;
  }
  async function statFx(e) {
    const p = sideXY(e.side);
    M.sfx && M.sfx(e.d > 0 ? "statUp" : "statDown");
    for (let i = 0; i < 4; i++) V.parts.push({ k: "arrow", x0: p.x, y0: p.y, up: e.d > 0, i, c: e.d > 0 ? "#e04848" : "#4878e0", t: -i * 3, life: 26 });
    await wait(28);
  }
  async function faint(e) {
    const m = B.act(st, e.side);
    V.gone.add(e.side === 1 ? V.enemy || m : V.player || m);
    M.cry && M.cry(m.id, true);
    await tween(18, k => { if (e.side === 1) V.eDy = 64 * k; else V.pDy = 64 * k; });
    if (e.side === 1) { V.eShow = false; V.eDy = 0; V.ebox = 0; } else { V.pShow = false; V.pDy = 0; V.pbox = 0; }
  }
  async function recall(e) {
    await tween(10, k => { if (e.side === 0) V.pSc = 1 - 0.9 * k; else V.eSc = 1 - 0.9 * k; });
    if (e.side === 0) { V.pShow = false; V.pbox = 0; V.pSc = 1; } else { V.eShow = false; V.ebox = 0; V.eSc = 1; }
  }
  async function expBar(e) {
    const m = st.sides[0].party[e.idx];
    if (m !== V.player) return;
    const s = D.SPECIES[m.id], cap = D.expFor(s.grow, m.lv + 1), target = Math.min(e.exp, cap), from = V.pEXP;
    M.sfx && M.sfx("exp");
    await tween(Math.max(10, Math.min(40, (target - from) / Math.max(1, cap - D.expFor(s.grow, m.lv)) * 40)), k => { V.pEXP = from + (target - from) * k; });
    V.pEXP = target;
  }
  async function levelUp(e) {
    const m = st.sides[0].party[e.idx];
    M.sfx && M.sfx("levelUp");
    if (m === V.player) { V.pHP = e.hp; V.pEXP = D.expFor(D.SPECIES[m.id].grow, e.lv); }
    await msg(B.name(m) + " grew to Lv. " + e.lv + "!", { hold: 10 });
    const names = ["Max. HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"];
    await M.push({
      t: 0, phase: 0,
      update(I) { this.t++; if (I.hit("a") || I.hit("b")) { if (this.phase === 0) this.phase = 1; else M.finish(this); } },
      draw() {
        M.box(130, 8, 108, 100);
        names.forEach((nm, k) => { M.text(nm, 138, 16 + k * 14); M.rtext(this.phase ? String(e.after[k]) : "+" + (e.after[k] - e.before[k]), 230, 16 + k * 14); });
      },
    });
    V.msg = null;
    // the level-up text was already queued; skip the duplicate
    e._shown = true;
  }
  // also used outside battle (Discs, evolutions)
  M.learnMove = learnMove;
  async function learnMove(m, mid) {
    const mv = D.MOVES[mid], say = V ? (s, w) => msg(s, { wait: w }) : (s) => M.say(s);
    if (m.moves.some(x => x.id === mid)) { await say(B.name(m) + " already knows " + mv.name + "."); return false; }
    if (m.moves.length < 4) { m.moves.push({ id: mid, pp: mv.pp, max: mv.pp }); M.sfx && M.sfx("levelUp"); await say(B.name(m) + " learned " + mv.name + "!", true); return true; }
    for (;;) {
      await say(B.name(m) + " wants to learn " + mv.name + ". But " + B.name(m) + " already knows four moves.", true);
      const ok = await M.yesno("Forget a move to make room for " + mv.name + "?");
      if (ok) {
        const items = m.moves.map(x => ({ t: D.MOVES[x.id].name, r: x.pp + "/" + x.max })).concat([{ t: mv.name, r: "NEW" }]);
        const ids = m.moves.map(x => x.id).concat([mid]);
        const k = await M.menu(items, { x: 60, y: 10, w: 150, info: i => M.moveInfoBox(D.MOVES[ids[i]]) });
        if (k >= 0 && k < 4) {
          const old = D.MOVES[m.moves[k].id].name;
          m.moves[k] = { id: mid, pp: mv.pp, max: mv.pp };
          await say("1, 2 and... Poof! " + B.name(m) + " forgot " + old + "...", true);
          M.sfx && M.sfx("levelUp");
          await say("And... " + B.name(m) + " learned " + mv.name + "!", true);
          return true;
        }
      }
      if (await M.yesno("Stop learning " + mv.name + "?")) { await say(B.name(m) + " did not learn " + mv.name + ".", true); return false; }
    }
  }
  async function throwBall(e) {
    V.msg = null; await msg("{p} threw a " + D.ITEMS[e.item].name + "!", { hold: 6 });
    V.ball = { item: e.item, x: 30, y: 110, rot: 0 };
    M.sfx && M.sfx("throw");
    await tween(26, k => { V.ball.x = 30 + (EN.x + 32 - 30) * k; V.ball.y = 110 + (EN.y + 30 - 110) * k - Math.sin(k * Math.PI) * 50; V.ball.rot = k * 12; });
    if (!st.canCatch) { await tween(14, k => { V.ball.x -= 4; V.ball.y += 4; }); V.ball = null; return; }
    M.sfx && M.sfx("ballPop");
    for (let i = 0; i < 8; i++) V.parts.push({ k: "spark", x0: V.ball.x, y0: V.ball.y, a: i, r: 20, c: "#ffffff", t: 0, life: 12 });
    await tween(10, k => { V.eSc = 1 - k; });
    V.eShow = false; V.eSc = 1; V.ball.rot = 0;
    await tween(12, k => { V.ball.y = EN.y + 30 + 20 * k; });
  }
  async function shakes(e) {
    for (let i = 0; i < e.n; i++) {
      await wait(20); M.sfx && M.sfx("shake");
      await tween(12, k => { V.ball.rot = Math.sin(k * Math.PI * 2) * 0.5; });
      V.ball.rot = 0;
    }
    await wait(20);
    if (e.caught) {
      M.sfx && M.sfx("caught");
      for (let i = 0; i < 3; i++) V.parts.push({ k: "star", x0: V.ball.x, y0: V.ball.y - 6, a: -Math.PI / 2 + (i - 1) * 0.7, c: "#f8d838", t: 0, life: 30 });
      await wait(30);
    } else {
      M.sfx && M.sfx("ballPop"); V.ball = null; V.eShow = true; V.eSc = 0.2;
      await tween(8, k => { V.eSc = 0.2 + 0.8 * k; });
      M.vo && M.vo("fiddle", { chance: 0.5, cool: 40 });
    }
  }
  async function caught(o) {
    const m = B.act(st, 1), G = M.G;
    M.music && M.music("caught");
    M.vo && M.vo("hooray", { chance: 0.7, cool: 45 });
    G.stats.caught++; if (m.gold) G.stats.golden++;
    delete m._fainted;
    m.met = { map: M.curMap() ? M.curMap().def.name : "?", lv: m.lv }; m.ot = G.name; m.tid = G.tid;
    if (o.nuz) { o.nuzMon = m; if (o.nuz.first) m.nuzArea = o.nuz.area; }   // a Nuzlocke run: which area it was the catch of (Soul Link pairs)
    const fresh = !G.dex.caught[m.id];
    if (fresh) { await msg(B.name(m) + "'s data was added to the BACedex.", { wait: true }); M.caught(m); await M.dexPage(m.id, { fresh: true }); }
    V.ball = null; V.msg = null;
    const pair = m.nuzArea && M.nuzSoulPairName ? M.nuzSoulPairName(m.nuzArea) : null;   // a Soul Link pair that already has a name: it's this one's too
    const mustName = !pair && M.nuzRule && M.nuzRule("nick");   // a Nuzlocke run with the nicknames rule: every catch gets a name
    if (pair) { m.nick = pair.nick; await msg(pair.text, { wait: true }); }
    if (mustName) await msg("Give " + B.name(m) + " a name. It's part of the team now.", { wait: true });
    if (!pair && (mustName || await M.yesno("Give the caught " + B.name(m) + " a nickname?", { no: true }))) {
      const nn = await M.nameEntry("Nickname?", 10, [B.name(m)]);
      const late = m.nuzArea && M.nuzSoulPairName ? M.nuzSoulPairName(m.nuzArea) : null;   // your partner named theirs while you typed: theirs came first
      if (late) { m.nick = late.nick; await msg(late.text, { wait: true }); } else if (nn && nn !== D.SPECIES[m.id].name) m.nick = nn;
    }
    m.hp = Math.max(1, m.hp); m.st = m.st || null; m.named = 1;
    const r = M.addMon(m);
    if (r.where === "box") await M.say(B.name(m) + " was sent to Box " + (r.box + 1) + " on the PC.");
    else if (r.where === "full") await M.say("Every box is full! " + B.name(m) + " had to be released...");
    void o;
  }

  /* ---------------- evolving ---------------- */
  async function evolutions() {
    for (const m of M.G.party) {
      if (!m._grew) continue; delete m._grew;
      if (m.hp <= 0) continue;
      const to = B.canEvolve(m); if (to) await M.evolve(m, to);
    }
  }
  M.evolve = async function (m, to) {
    const from = m.id, fromName = B.name(m), prevScene = M.scene;
    let cancel = false, t = 0;
    M.music && M.music("evolve");
    const E = { update() { t++; }, draw() {
      M.rect(0, 0, 240, 160, "#101828");
      for (let k = 0; k < 6; k++) { const r = (t * 2 + k * 20) % 120; const ctx = M.ctx(); ctx.strokeStyle = "rgba(160,200,255," + (0.5 - r / 260) + ")"; ctx.beginPath(); ctx.arc(120, 56, r, 0, Math.PI * 2); ctx.stroke(); }
      const sp = t > 60 && t < 300 ? (Math.floor(t / Math.max(2, 14 - t / 25)) % 2 ? to : from) : t >= 300 && !cancel ? to : from;
      const img = M.monC(sp, { gold: m.gold, sil: t > 60 && t < 300 });
      M.ctx().drawImage(img, 88, 20);
    } };
    M.scene = E;
    await M.say("What? " + fromName + " is evolving!", { auto: 60 });
    await new Promise(res => { const L = { invisible: true, update(I) { if (I.hit("b") && t < 300) { cancel = true; M.finish(this); } else if (t >= 320) M.finish(this); }, draw() {} }; M.push(L).then(res); });
    if (cancel) { t = 400; M.scene = E; await M.say("Huh? " + fromName + " stopped evolving!"); M.scene = prevScene; M.music && M.music(M.curMap() ? M.curMap().def.music : null); return false; }
    M.sfx && M.sfx("evolved");
    const learned = B.evolve(m, to);
    await M.say("Congratulations! Your " + fromName + " evolved into " + D.SPECIES[to].name + "!");
    M.vo && M.vo("bagelcracker", { cool: 30 });
    const fresh = !M.G.dex.caught[to]; M.caught(m);
    if (fresh) await M.say(D.SPECIES[to].name + "'s data was added to the BACedex.");
    for (const mid of learned) await learnMove(m, mid);
    M.scene = prevScene; M.music && M.music(M.curMap() ? M.curMap().def.music : null);
    return true;
  };

  /* ---------------- online battles: the server plays each turn; this screen shows it ---------------- */
  // net: { get(rev), act(rev, a) } from net.js. The battle team is a copy (level 50 at most): nothing here touches your real party.
  S.pvp = async function (net) {
    const G = M.G;
    let vw = await net.get();
    if (!vw || vw.error || vw.status !== "live") { await M.say(vw && vw.error ? vw.error : "That battle isn't ready yet."); return; }
    const realParty = G.party, prevScene = M.scene;
    M.noSave = true;
    const fix = m => { m.exp = D.expFor(D.SPECIES[m.id].grow, m.lv); return m; };
    const sync = v => {   // copy the server's numbers into the BACemon on screen (same objects, so the boxes keep pointing at them)
      v.mine.forEach((m, k) => { if (st.sides[0].party[k]) Object.assign(st.sides[0].party[k], fix(m)); });
      v.theirs.forEach((m, k) => { if (st.sides[1].party[k]) Object.assign(st.sides[1].party[k], m); });
      st.sides[0].act = v.act; st.sides[1].act = v.tact;
    };
    st = { kind: "trainer", pvp: true, turn: 0, over: null, sides: [{ party: vw.mine.map(fix), act: vw.act, v: {} }, { party: vw.theirs, act: vw.tact, v: {} }], took: new Set(), items: [], trainer: { name: vw.names[1] } };
    G.party = st.sides[0].party;   // the party menu shows the battle team while it lasts
    const o = { kind: "trainer", pvp: true, trainer: { name: vw.names[1], look: vw.looks[1] || {}, cls: "pvp" } };
    let result = null, rating = null;
    try {
      M.music && M.music("gym");
      await transition(true);
      V = view(); V.bg = "gym"; M.scene = M.battleScene;
      G.stats.battles++;
      V.trainer = o.trainer; V.trX = -70; V.meX = 240;
      await tween(40, k => { V.meX = 240 - (240 - 24) * k; V.trX = -70 + (160 + 70) * k; });
      await msg(vw.names[1] + " wants to battle!");
      await tween(20, k => { V.trX = 160 + 90 * k; }); V.trainer = null;
      await tween(16, k => { V.meX = 24 - 110 * k; });
      let rev = 0;
      const play = async v => {   // what happened since we last looked
        if (v.log && v.log.rev > rev) {
          for (const e of v.log.ev) {
            if (e.t === "send") { const m = st.sides[e.side].party[e.idx]; if (m && e.hp !== undefined) m.hp = e.hp; st.sides[e.side].act = e.idx; }
            await playEvents([e], o);
          }
        }
        rev = v.rev; sync(v);
      };
      await play(vw);
      while (vw.status === "live") {
        let a = null;
        V.timer = Date.now() + Math.max(0, vw.deadline - vw.now);
        if (vw.needMe) { const k = await M.partyMenu({ battle: true, forced: true, st }); a = { k: "switch", to: k }; }
        else if (!vw.needThem && !vw.acted) a = await pvpChoose();
        if (a) {
          const r = await net.act(rev, a);
          if (r.error) { if (r.view) vw = r.view; else if (r.code === 404) { vw = await net.get(); if (vw.error) { result = "gone"; break; } } else { await msg(r.error); continue; } }
          else vw = r;
        }
        if (vw.rev === rev && vw.status === "live") vw = await waitTurn(net, rev, vw);
        if (vw.error) { result = "gone"; break; }
        V.timer = 0;
        await play(vw);
      }
      V.timer = 0;
      if (!result) { result = vw.result; rating = vw.rating; }
      const nm = vw.names ? vw.names[1] : "The other trainer";
      if (result === "win") { M.music && M.music("victory"); await msg("You beat " + nm + "!", { wait: true }); }
      else if (result === "lose") await msg("You lost to " + nm + "...", { wait: true });
      else if (result === "draw") await msg("It's a draw!", { wait: true });
      else await msg(result === "gone" ? "The battle ended. (The connection was lost.)" : "The battle was called off.", { wait: true });
      if (rating && rating.change !== undefined) await msg("Battle rating: " + (rating.before + rating.change) + " (" + (rating.change >= 0 ? "+" : "") + rating.change + ")", { wait: true });
      if (result === "win") M.vo && M.vo("wedidit", { chance: 0.5, cool: 120 });
    } catch (e) { console.error(e); }
    finally {
      G.party = realParty; M.noSave = false; V.timer = 0;
      await M.fade(true, 14);
      st = null; V = null;
      M.scene = prevScene === M.battleScene ? M.overworld : prevScene;
      const map = M.curMap(); M.music && M.music(map ? map.def.music : null);
      await M.fade(false, 14);
      M.autosave && M.autosave();
    }
  };
  // FIGHT, BACEMON or forfeit (no items online)
  async function pvpChoose() {
    const me = B.act(st, 0);
    for (;;) {
      V.msg = null;
      const pick = await actionMenu(me);
      if (pick === 0) {
        if (!me.moves.some(x => x.pp > 0)) { await msg(B.name(me) + " has no moves left!"); return { k: "move", i: 0 }; }
        const mi = await moveMenu(me);
        if (mi < 0) continue;
        if (me.moves[mi].pp <= 0) { await msg("There's no PP left for this move!"); continue; }
        return { k: "move", i: mi };
      }
      if (pick === 1) { await msg("Items can't be used in online battles!"); continue; }
      if (pick === 2) { const k = await M.partyMenu({ battle: true, st }); if (k === null || k === undefined || k < 0) continue; return { k: "switch", to: k }; }
      if (pick === 3) { V.msg = ["Forfeit the battle?"]; const c = await M.menu(["NO", "FORFEIT"], { x: 150, y: 70, w: 86 }); V.msg = null; if (c === 1) return { k: "forfeit" }; }
    }
  }
  // waiting for the other player (the box shows how long they have left)
  async function waitTurn(net, rev, vw) {
    let latest = vw, done = false;
    V.timer = Date.now() + Math.max(0, vw.deadline - vw.now);
    const L = { update() { if (done) M.finish(this); }, draw() { V.msg = ["Waiting for " + vw.names[1] + "...", latest.theyActed ? "They've picked!" : ""]; } };
    const p = M.push(L);
    while (!done) {
      await new Promise(r => setTimeout(r, 1500));
      const r = await net.get(rev);
      if (r.error) { if (r.code === 404 || r.code === 401) { latest = { error: r.error }; done = true; } continue; }
      if (r.same) { latest = Object.assign({}, latest, { theyActed: r.theyActed }); V.timer = Date.now() + Math.max(0, r.deadline - r.now); continue; }
      latest = r; done = true;
    }
    await p; V.msg = null;
    return latest;
  }
})();
