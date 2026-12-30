/* ==========================================================================
   mon/battle.js  |  BACemon: how battles work (no drawing here)
   --------------------------------------------------------------------------
   B.mk() makes a BACemon, B.start() a battle, B.turn() plays one turn and
   returns a list of events (text, damage, faint, exp...) that the battle
   screen in game.js plays back one by one. Pure rules, so Node can test it.
   Damage, accuracy, crits, catching and running follow the classic formulas.
   ========================================================================== */
(function (root, f) { const B = f(typeof module === "object" && module.exports ? require("./data.js") : root.DATA); if (typeof module === "object" && module.exports) module.exports = B; else root.BATTLE = B; })(typeof self !== "undefined" ? self : this, function (D) {
  "use strict";
  const { MOVES, SPECIES, eff } = D;
  const STAT_KEYS = ["hp", "atk", "def", "spa", "spd", "spe"];
  const STAT_NAMES = { atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed", acc: "accuracy", eva: "evasion" };
  const ST_NAMES = { psn: "poisoned", tox: "badly poisoned", brn: "burned", par: "paralyzed", slp: "asleep", frz: "frozen" };
  const R = { rnd: Math.random };   // swapped for a seeded one in tests
  const rnd = () => R.rnd(), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), chance = p => rnd() * 100 < p;
  let UID = Date.now() % 1e9;

  /* ---------------- a BACemon ---------------- */
  function mk(id, lv, o) {
    o = o || {}; const s = SPECIES[id]; if (!s) throw new Error("no species " + id);
    lv = Math.max(1, Math.min(100, lv | 0));
    const m = {
      uid: (UID = (UID + 1) % 2e9), id, lv, exp: D.expFor(s.grow, lv),
      iv: o.iv || [0, 0, 0, 0, 0, 0].map(() => ri(0, 31)), st: null, slp: 0, tox: 0,
      moves: (o.moves || D.movesAt(id, lv)).map(mid => ({ id: mid, pp: MOVES[mid].pp, max: MOVES[mid].pp })),
      gold: !!o.gold, nick: o.nick || null, ot: o.ot || null, met: o.met || null, ball: o.ball || "callball",
    };
    m.hp = stats(m)[0];
    return m;
  }
  function stats(m) {
    const s = SPECIES[m.id];
    return s.bs.map((b, i) => i === 0 ? (m.id === "placeholdr" && false ? 1 : Math.floor((2 * b + m.iv[i]) * m.lv / 100) + m.lv + 10) : Math.floor((2 * b + m.iv[i]) * m.lv / 100) + 5);
  }
  const maxHp = m => stats(m)[0];
  const name = m => m.nick || SPECIES[m.id].name;
  const types = m => SPECIES[m.id].types;
  function healFull(m) { m.hp = maxHp(m); m.st = null; m.slp = 0; m.tox = 0; m.moves.forEach(x => (x.pp = x.max)); }

  /* ---------------- a battle ---------------- */
  // o: { kind: "wild"|"trainer", party (yours), foe: [mons], trainer: {name, cls, money, items, ai}, group (Group Call on), canRun, canCatch }
  function start(o) {
    const st = {
      kind: o.kind || "wild", turn: 0, over: null, runs: 0, trainer: o.trainer || null, group: !!o.group,
      canCatch: o.kind !== "trainer" && o.canCatch !== false, canRun: o.kind !== "trainer" && o.canRun !== false,
      sides: [side(o.party), side(o.foe)], took: new Set(), items: (o.trainer && o.trainer.items ? o.trainer.items.slice() : []), payday: 0,
      cap: Math.max(0, Math.min(100, Math.floor(o.cap) || 0)),   // a Nuzlocke level cap (0 = none): no EXP past it
      xpMul: o.xpMul > 1 && o.xpMul <= 2 ? o.xpMul : 1,          // a Lucky Bagel is working: more EXP from this battle
    };
    st.sides[0].act = Math.max(0, o.party.findIndex(m => m.hp > 0));
    st.took.add(st.sides[0].act);
    return st;
  }
  function side(party) { return { party, act: 0, v: vol() }; }
  function vol() { return { stg: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0, eva: 0 }, conf: 0, flinch: false, protect: false, pcount: 0, endure: false, out: 0, moved: false }; }
  const act = (st, i) => st.sides[i].party[st.sides[i].act];
  const stageMul = s => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));
  const accMul = s => (s >= 0 ? (3 + s) / 3 : 3 / (3 - s));
  function eStat(st, i, k, crit, attacking) {
    const m = act(st, i), s = stats(m)[STAT_KEYS.indexOf(k)], g = st.sides[i].v.stg[k] || 0;
    let stg = g; if (crit) stg = attacking ? Math.max(0, g) : Math.min(0, g);
    let v = s * stageMul(stg);
    if (k === "spe" && m.st === "par") v *= 0.5;
    return Math.max(1, Math.floor(v));
  }

  /* ---------------- one turn ---------------- */
  // pa: your action {k:"move", i} | {k:"switch", to} | {k:"item", item, on} | {k:"ball", item} | {k:"run"}
  // online battles (st.pvp): pb is the other player's action ({k:"move", i} or {k:"switch", to}) instead of the foe's AI
  function turn(st, pa, pb) {
    const ev = []; st.turn++;
    for (const s of st.sides) { s.v.moved = false; s.v.flinch = false; s.v.endure = false; s.v.protect = s.v.protect && false; }
    const ea = st.pvp ? pb : foeAction(st);
    // things that happen before moves: running, switching, items, balls
    if (pa.k === "run") {
      if (!st.canRun) { ev.push(text("You can't run from a trainer battle!")); }
      else {
        st.runs++;
        const a = eStat(st, 0, "spe"), b = eStat(st, 1, "spe");
        const fx = Math.floor(a * 128 / Math.max(1, b)) + 30 * st.runs;
        if (fx > 255 || ri(0, 255) < fx) { ev.push(text("Got away safely!"), { t: "run" }); st.over = "run"; return ev; }
        ev.push(text("Couldn't get away!"));
      }
    } else if (pa.k === "switch") { doSwitch(st, 0, pa.to, ev, true); }
    else if (pa.k === "item") { useItem(st, pa, ev); }
    else if (pa.k === "ball") { if (throwBall(st, pa.item, ev)) return ev; }
    if (st.pvp && ea.k === "switch") doSwitch(st, 1, ea.to, ev, true);
    if (ea.k === "item") foeItem(st, ea, ev);
    // moves, faster first (priority, then speed, ties at random)
    const order = [];
    if (pa.k === "move") order.push([0, pa]);
    if (ea.k === "move") order.push([1, ea]);
    order.sort((x, y) => {
      const px = moveOf(st, x[0], x[1]).prio, py = moveOf(st, y[0], y[1]).prio; if (px !== py) return py - px;
      const sx = eStat(st, x[0], "spe"), sy = eStat(st, y[0], "spe"); if (sx !== sy) return sy - sx; return rnd() < 0.5 ? -1 : 1;
    });
    for (const [i, a] of order) {
      if (st.over) break;
      const me = act(st, i); if (me.hp <= 0) continue;
      useMove(st, i, a, ev);
      st.sides[i].v.moved = true;
      if (checkFaints(st, ev)) break;
    }
    // end of turn: poison, burn
    if (!st.over) for (const i of [0, 1]) {
      const m = act(st, i); if (m.hp <= 0) continue;
      const mx = maxHp(m);
      if (m.st === "psn" || m.st === "tox" || m.st === "brn") {
        let d = m.st === "brn" ? Math.max(1, Math.floor(mx / 16)) : m.st === "psn" ? Math.max(1, Math.floor(mx / 8)) : Math.max(1, Math.floor(mx * Math.min(15, ++m.tox) / 16));
        d = Math.min(d, m.hp); m.hp -= d;
        ev.push(text(name(m) + (m.st === "brn" ? " is hurt by its burn!" : " is hurt by poison!")), { t: "hp", side: i, hp: m.hp, max: mx });
        if (checkFaints(st, ev)) break;
      }
    }
    for (const s of st.sides) { s.v.out++; if (!s.v._used) s.v.pcount = 0; s.v._used = false; s.v.protect = false; }
    return ev;
  }
  const STRUGGLE = { id: "struggle", name: "Struggle", type: "none", cat: "p", pow: 50, acc: 0, pp: 1, fx: { recoil: 0.25 }, prio: 0 };
  function moveOf(st, i, a) { if (a.k !== "move") return { prio: 0 }; const m = act(st, i), mv = m.moves[a.i]; return a.struggle || !mv ? STRUGGLE : MOVES[mv.id]; }

  function useMove(st, i, a, ev) {
    const me = act(st, i), j = 1 - i, sv = st.sides[i].v, foe = act(st, j), fv = st.sides[j].v;
    // can it move?
    if (me.st === "slp") {
      if (--me.slp <= 0) { me.st = null; ev.push(text(name(me) + " woke up!"), { t: "status", side: i, st: null }); }
      else { ev.push(text(name(me) + " is fast asleep.")); return; }
    }
    if (me.st === "frz") {
      if (chance(20)) { me.st = null; ev.push(text(name(me) + " thawed out!"), { t: "status", side: i, st: null }); }
      else { ev.push(text(name(me) + " is frozen solid!")); return; }
    }
    if (sv.flinch) { ev.push(text(name(me) + " flinched!")); return; }
    if (sv.conf > 0) {
      sv.conf--;
      if (sv.conf <= 0) ev.push(text(name(me) + " snapped out of confusion!"));
      else {
        ev.push(text(name(me) + " is confused!"));
        if (chance(33)) {
          const A = eStat(st, i, "atk"), Df = eStat(st, i, "def"), d = Math.max(1, Math.floor((Math.floor(Math.floor(2 * me.lv / 5 + 2) * 40 * A / Df) / 50 + 2) * (0.85 + rnd() * 0.15)));
          me.hp = Math.max(0, me.hp - d); ev.push(text("It hurt itself in its confusion!"), { t: "hit", side: i }, { t: "hp", side: i, hp: me.hp, max: maxHp(me) });
          return;
        }
      }
    }
    if (me.st === "par" && chance(25)) { ev.push(text(name(me) + " is paralyzed! It can't move!")); return; }
    let mv = moveOf(st, i, a);
    const slot = me.moves[a.i];
    if (mv !== STRUGGLE) { if (slot) slot.pp = Math.max(0, slot.pp - 1); }
    ev.push(text(name(me) + " used " + mv.name + "!"));
    if (mv.fx.random) {   // Placeholder: a random attack
      const pool = Object.values(MOVES).filter(x => x.pow > 0 && !x.fx.random && !["banhammer", "eternalcall", "servercrash", "top7revival", "disconnect"].includes(x.id));
      mv = pool[Math.floor(rnd() * pool.length)];
      ev.push(text("The placeholder turned into " + mv.name + "!"));
    }
    if (mv.fx.copy) {   // Plagiarism: use the last move the foe used
      const cm = fv.last && MOVES[fv.last];
      if (!cm || cm.fx.copy || cm.fx.random || cm.fx.nothing) { ev.push(text("But there was nothing to copy!")); return; }
      mv = cm; ev.push(text(name(me) + " copied " + mv.name + "!"));
    }
    sv.last = mv.id;
    if (mv.fx.nothing) { ev.push(text("But nothing happened... Coming soon!")); return; }
    ev.push({ t: "anim", side: i, move: mv.id, type: mv.type, cat: mv.cat });
    // moves that only affect the user
    if (mv.cat === "t" && (mv.fx.heal || mv.fx.rest || mv.fx.protect || mv.fx.endure || (mv.fx.self && !mv.fx.stat && !mv.fx.st && !mv.fx.conf))) {
      if (mv.fx.protect || mv.fx.endure) {
        const ok = sv.pcount === 0 || rnd() < Math.pow(0.5, sv.pcount);
        if (!ok) { sv.pcount = 0; ev.push(text("But it failed!")); return; }
        sv.pcount++;
        if (mv.fx.protect) { sv.protect = true; ev.push(text(name(me) + " protected itself!")); }
        else { sv.endure = true; ev.push(text(name(me) + " is keeping the call alive!")); }
        sv._used = true;
        return;
      }
      if (mv.fx.rest) {
        const mx = maxHp(me); if (me.hp >= mx) { ev.push(text("But it failed!")); return; }
        me.hp = mx; me.st = "slp"; me.slp = 3; ev.push(text(name(me) + " went AFK and recharged!"), { t: "hp", side: i, hp: me.hp, max: mx }, { t: "status", side: i, st: "slp" }); return;
      }
      if (mv.fx.heal) {
        const mx = maxHp(me);
        if (me.hp >= mx && !(mv.fx.cure && me.st)) { ev.push(text("But it failed!")); return; }
        me.hp = Math.min(mx, me.hp + Math.floor(mx * mv.fx.heal)); ev.push({ t: "hp", side: i, hp: me.hp, max: mx }, text(name(me) + " regained health!"));
        if (mv.fx.cure && me.st) { me.st = null; ev.push({ t: "status", side: i, st: null }); }
        return;
      }
      selfStats(st, i, mv.fx.self, ev); return;
    }
    if (foe.hp <= 0) { ev.push(text("But there was no target...")); return; }
    if (fv.protect) { ev.push(text(name(foe) + " protected itself!")); return; }
    if (mv.fx.fakeout && sv.out > 0) { ev.push(text("But it failed!")); return; }
    // does it hit?
    if (mv.acc > 0) {
      const p = mv.acc * accMul(sv.stg.acc) / accMul(fv.stg.eva);
      if (!(rnd() * 100 < p)) { ev.push(text(name(me) + "'s attack missed!")); return; }
    }
    const tm = mv.type === "none" ? 1 : eff(mv.type, types(foe));
    if (mv.cat === "t") {
      // status moves aimed at the foe
      if (mv.fx.roar) {
        if (st.kind === "wild") { ev.push(text("BEANSTALK BARBER! " + name(foe) + " ran away downhill!"), { t: "flee", side: j }); st.over = "flee"; return; }
        const others = st.sides[j].party.map((m, k) => [m, k]).filter(([m, k]) => m.hp > 0 && k !== st.sides[j].act);
        if (!others.length) { ev.push(text("But it failed!")); return; }
        const pick = others[Math.floor(rnd() * others.length)][1]; ev.push(text(name(foe) + " ran away downhill!")); doSwitch(st, j, pick, ev, false, true); return;
      }
      if (mv.fx.st) { if (!inflict(st, j, mv.fx.st, ev, true, mv.type)) return; }
      if (mv.fx.conf) { if (fv.conf > 0) { ev.push(text(name(foe) + " is already confused!")); } else { fv.conf = ri(2, 5); ev.push(text(name(foe) + " became confused!")); } }
      if (mv.fx.stat) foeStats(st, j, mv.fx.stat, ev, true);
      if (mv.fx.self) selfStats(st, i, mv.fx.self, ev);
      return;
    }
    if (tm === 0) { ev.push(text("It doesn't affect " + name(foe) + "...")); return; }
    // damage
    let hits = 1; if (mv.fx.multi) { const r = rnd(); hits = r < 0.35 ? 2 : r < 0.7 ? 3 : r < 0.85 ? 4 : 5; if (mv.fx.multi[1] === 2) hits = 2; }
    let total = 0, n = 0, lastCrit = false;
    for (let h = 0; h < hits && foe.hp > 0 && me.hp > 0; h++) {
      const crit = mv.fx.acrit ? true : rnd() < (mv.fx.crit ? 1 / 8 : 1 / 24);
      let dmg;
      if (mv.fx.fixed === "lv") dmg = me.lv;
      else {
        let pow = mv.pow;
        if (mv.fx.reversal) { const r = me.hp / maxHp(me); pow = r <= 0.042 ? 200 : r <= 0.104 ? 150 : r <= 0.208 ? 100 : r <= 0.354 ? 80 : r <= 0.688 ? 40 : 20; }
        const phys = mv.cat === "p", A = eStat(st, i, phys ? "atk" : "spa", crit, true), Df = eStat(st, j, phys ? "def" : "spd", crit, false);
        let base = Math.floor(Math.floor(Math.floor(2 * me.lv / 5 + 2) * pow * A / Df) / 50) + 2;
        let mod = (types(me).includes(mv.type) ? 1.5 : 1) * tm * (crit ? 1.5 : 1) * (0.85 + rnd() * 0.15);
        if (phys && me.st === "brn") mod *= 0.5;
        dmg = Math.max(1, Math.floor(base * mod));
      }
      if (fv.endure && dmg >= foe.hp) { dmg = foe.hp - 1; ev.push(text(name(foe) + " kept the call alive!")); }
      dmg = Math.min(dmg, foe.hp);
      foe.hp -= dmg; total += dmg; n++; lastCrit = crit;
      ev.push({ t: "hit", side: j, eff: tm, crit }, { t: "hp", side: j, hp: foe.hp, max: maxHp(foe) });
      if (crit && mv.fx.fixed !== "lv") ev.push(text(mv.fx.acrit ? "Natural 20! A critical hit!" : "A critical hit!"));
    }
    if (mv.fx.fixed !== "lv") { if (tm > 1) ev.push(text("It's super effective!")); else if (tm < 1) ev.push(text("It's not very effective...")); }
    if (hits > 1) ev.push(text("Hit " + n + " times!"));
    // after the hit
    if (mv.fx.drain && total > 0 && me.hp > 0) { const mx = maxHp(me); const h = Math.max(1, Math.floor(total * mv.fx.drain)); me.hp = Math.min(mx, me.hp + h); ev.push({ t: "hp", side: i, hp: me.hp, max: mx }, text(name(foe) + " had its energy drained!")); }
    if (mv.fx.recoil && total > 0 && me.hp > 0) { const r = Math.max(1, Math.floor(total * mv.fx.recoil)); me.hp = Math.max(0, me.hp - r); ev.push({ t: "hp", side: i, hp: me.hp, max: maxHp(me) }, text(name(me) + " is hit with recoil!")); }
    if (foe.hp > 0) {
      if (mv.fx.st && chance(mv.fx.ch || 100)) inflict(st, j, mv.fx.st, ev, false, mv.type);
      if (mv.fx.conf && chance(mv.fx.conf) && fv.conf <= 0) { fv.conf = ri(2, 5); ev.push(text(name(foe) + " became confused!")); }
      if (mv.fx.flinch && !fv.moved && chance(mv.fx.flinch)) fv.flinch = true;
      if (mv.fx.fakeout && !fv.moved) fv.flinch = true;
      if (mv.fx.stat && chance(mv.fx.ch || 100)) foeStats(st, j, mv.fx.stat, ev, false);
      if (mv.type === "fire" && foe.st === "frz") { foe.st = null; ev.push(text(name(foe) + " thawed out!"), { t: "status", side: j, st: null }); }
    }
    if (mv.fx.self && me.hp > 0 && chance(mv.fx.sch || 100)) selfStats(st, i, mv.fx.self, ev);
    void lastCrit;
  }
  function inflict(st, j, s, ev, loud, mtype) {
    const m = act(st, j), t = types(m);
    const immune = (s === "psn" || s === "tox") ? t.includes("poison") || t.includes("steel") : s === "brn" ? t.includes("fire") : s === "par" ? t.includes("electric") || (mtype === "electric" && t.includes("ground")) : s === "frz" ? t.includes("ice") : false;
    if (m.st || immune) { if (loud) ev.push(text(m.st ? name(m) + " is already " + ST_NAMES[m.st] + "!" : "It doesn't affect " + name(m) + "...")); return false; }
    m.st = s; if (s === "slp") m.slp = ri(2, 4); if (s === "tox") m.tox = 0;
    ev.push({ t: "status", side: j, st: s }, text(name(m) + (s === "slp" ? " fell asleep!" : s === "frz" ? " was frozen solid!" : " is " + ST_NAMES[s] + "!")));
    return true;
  }
  function selfStats(st, i, list, ev) { stageChange(st, i, list, ev, true); }
  function foeStats(st, j, list, ev, loud) { stageChange(st, j, list, ev, loud); }
  function stageChange(st, i, list, ev, loud) {
    const m = act(st, i), g = st.sides[i].v.stg;
    for (const [k, d] of list) {
      const before = g[k]; g[k] = Math.max(-6, Math.min(6, g[k] + d));
      if (g[k] === before) { if (loud) ev.push(text(name(m) + "'s " + STAT_NAMES[k] + " won't go any " + (d > 0 ? "higher!" : "lower!"))); continue; }
      const w = Math.abs(d) >= 2 ? (d > 0 ? " rose sharply!" : " harshly fell!") : d > 0 ? " rose!" : " fell!";
      ev.push({ t: "stat", side: i, stat: k, d }, text(name(m) + "'s " + STAT_NAMES[k] + w));
    }
  }
  function checkFaints(st, ev) {
    let any = false;
    for (const i of [1, 0]) {
      const m = act(st, i);
      if (m.hp > 0 || m._fainted) continue;
      m._fainted = true; any = true; m.st = null; st.sides[i].v = vol();
      ev.push({ t: "faint", side: i }, text((st.pvp ? st.names[i] + "'s " : i === 1 ? (st.kind === "wild" ? "The wild " : "The foe's ") : "") + name(m) + " fainted!"));
      if (i === 1 && !st.pvp) giveExp(st, m, ev);
    }
    const pAlive = st.sides[0].party.some(m => m.hp > 0), eAlive = st.sides[1].party.some(m => m.hp > 0);
    if (st.pvp && !pAlive && !eAlive) { st.over = "draw"; ev.push({ t: "draw" }); }
    else if (!eAlive) { st.over = "win"; ev.push({ t: "win" }); }
    else if (!pAlive) { st.over = "lose"; ev.push({ t: "lose" }); }
    else {
      if (act(st, 1).hp <= 0) {
        if (st.pvp) { st.need1 = "switch"; ev.push({ t: "need1" }); }   // online: the other player picks
        else { const nx = foeNext(st); doSwitch(st, 1, nx, ev, false); }   // the trainer sends out the next one
      }
      if (act(st, 0).hp <= 0) { st.need = "switch"; ev.push({ t: "need" }); }
    }
    for (const s of st.sides) for (const m of s.party) if (m.hp > 0) delete m._fainted;
    return any;
  }
  function doSwitch(st, i, to, ev, voluntary, forced) {
    const s = st.sides[i], old = s.party[s.act];
    if (voluntary && old && old.hp > 0) ev.push(text(st.pvp ? st.names[i] + " called back " + name(old) + "!" : name(old) + ", come back!"), { t: "recall", side: i });
    s.act = to; s.v = vol(); const m = s.party[to];
    if (i === 0 && st.took) st.took.add(to);
    if (st.pvp) ev.push(text(st.names[i] + " sent out " + name(m) + "!"), { t: "send", side: i, idx: to, hp: m.hp });
    else if (i === 0) ev.push(text("Go! " + name(m) + "!"), { t: "send", side: 0, idx: to, hp: m.hp });   // hp as it comes out, before this turn's hits
    else ev.push(text((st.trainer ? st.trainer.name + " sent out " : "") + name(m) + "!"), { t: "send", side: 1, idx: to, hp: m.hp });
    void forced;
  }
  // after a faint, your pick (no turn passes)
  function switchIn(st, to, side) { side = side || 0; const ev = []; if (side) st.need1 = null; else st.need = null; doSwitch(st, side, to, ev, false); return ev; }

  /* ---------------- experience ---------------- */
  function expGain(st, foe) { return Math.max(1, Math.floor(SPECIES[foe.id].bx * foe.lv / 7 * (st.kind === "trainer" ? 1.5 : 1))); }
  function giveExp(st, foe, ev) {
    const gain = expGain(st, foe), party = st.sides[0].party, cap = st.cap || 100;
    party.forEach((m, k) => {
      if (m.hp <= 0 || m.lv >= 100) return;
      const took = st.took.has(k);
      if (!took && !st.group) return;
      if (m.lv >= cap) { if (took) ev.push(text(name(m) + " is at the level cap (Lv " + cap + "), so it can't grow any more for now.")); return; }
      let g = took ? gain : Math.max(1, Math.floor(gain / 4));   // the Group Call shares a quarter with everyone who sat out, so the level curve stays like the old games
      const lucky = (st.xpMul || 1) > 1; if (lucky) g = Math.floor(g * st.xpMul);   // a Lucky Bagel
      if (cap < 100) g = Math.max(0, Math.min(g, D.expFor(SPECIES[m.id].grow, cap) - m.exp));   // stops right at the cap
      if (!g) return;
      ev.push(text(name(m) + " gained " + g + " EXP. Points!" + (lucky ? " (Lucky!)" : "")));
      addExp(m, g, ev, k);
    });
    st.took = new Set([st.sides[0].act]);
  }
  function addExp(m, g, ev, k) {
    const s = SPECIES[m.id]; m.exp += g;
    ev.push({ t: "exp", idx: k, exp: m.exp });
    while (m.lv < 100 && m.exp >= D.expFor(s.grow, m.lv + 1)) levelUp(m, ev, k);
  }
  function levelUp(m, ev, k) {
    const before = stats(m), hpLost = before[0] - m.hp;
    m.lv++; const after = stats(m); m.hp = Math.max(0, after[0] - hpLost);
    m._grew = true;
    ev.push({ t: "level", idx: k, lv: m.lv, before, after, hp: m.hp, max: after[0] });
    for (const [lv, mid] of D.learnset(m.id)) {
      if (lv !== m.lv || m.moves.some(x => x.id === mid)) continue;
      if (m.moves.length < 4) { m.moves.push({ id: mid, pp: MOVES[mid].pp, max: MOVES[mid].pp }); ev.push(text(name(m) + " learned " + MOVES[mid].name + "!")); }
      else ev.push({ t: "learn", idx: k, move: mid });
    }
  }
  function canEvolve(m, item) {
    const s = SPECIES[m.id];
    for (const e of s.evo) { if (item ? e.item === item : (e.lv && m.lv >= e.lv)) return e.to; }
    return null;
  }
  function evolve(m, to) {
    const before = maxHp(m); m.id = to; const after = maxHp(m); m.hp = Math.max(1, m.hp + after - before);
    const learned = [];
    for (const [lv, mid] of D.learnset(to)) if (lv === m.lv && !m.moves.some(x => x.id === mid)) learned.push(mid);
    return learned;
  }

  /* ---------------- catching ---------------- */
  function throwBall(st, item, ev) {
    const foe = act(st, 1), fx = D.ITEMS[item].fx;
    ev.push({ t: "ball", item });
    if (!st.canCatch) { ev.push({ t: "block" }, text(st.kind === "wild" ? "It knocked the ball away! A Host can't be caught." : "The trainer blocked the ball! Don't be a thief!")); return false; }
    let caught = false, shakes = 0;
    if (fx.ball >= 255) { caught = true; shakes = 3; }
    else {
      const mx = maxHp(foe), rate = SPECIES[foe.id].cr;
      let ballM = fx.ball; if (fx.quick && st.turn <= 1) ballM = fx.quick;
      const stB = foe.st === "slp" || foe.st === "frz" ? 2 : foe.st ? 1.5 : 1;
      const a = Math.floor(((3 * mx - 2 * foe.hp) * rate * ballM) / (3 * mx) * stB);
      if (a >= 255) { caught = true; shakes = 3; }
      else {
        const b = Math.floor(1048560 / Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / Math.max(1, a)))))));
        for (shakes = 0; shakes < 4; shakes++) if (ri(0, 65535) >= b) break;
        caught = shakes >= 4; shakes = Math.min(3, shakes);
      }
    }
    ev.push({ t: "shake", n: shakes, caught });
    if (caught) { foe.ball = item; ev.push(text("Gotcha! " + name(foe) + " was caught!"), { t: "caught" }); st.over = "caught"; return true; }
    ev.push(text(["Oh no! It broke free!", "Aww! It appeared to be caught!", "Aargh! Almost had it!", "Gah! It was so close, too!"][shakes] || "It broke free!"));
    return false;
  }

  /* ---------------- items in battle ---------------- */
  function useItem(st, pa, ev) {
    const it = D.ITEMS[pa.item], m = st.sides[0].party[pa.on];
    const r = applyItem(m, it, pa.move); ev.push(text("You used " + it.name + "!"));
    if (r.msg) ev.push(text(r.msg));
    if (pa.on === st.sides[0].act) { ev.push({ t: "hp", side: 0, hp: m.hp, max: maxHp(m) }); if (r.cured) ev.push({ t: "status", side: 0, st: null }); }
  }
  // used by the bag outside battle too. returns {ok, msg}
  function applyItem(m, it, moveIdx) {
    const fx = it.fx, mx = maxHp(m), N = name(m);
    if (fx.revive) { if (m.hp > 0) return { ok: false, msg: "It won't have any effect." }; m.hp = Math.max(1, Math.floor(mx * fx.revive)); m.st = null; return { ok: true, msg: N + " rejoined the call!" }; }
    if (m.hp <= 0) return { ok: false, msg: "It won't have any effect." };
    if (fx.heal || fx.cure) {
      let did = false, cured = false, msg = "";
      if (fx.heal && m.hp < mx) { const h = Math.min(mx - m.hp, fx.heal); m.hp += h; did = true; msg = N + "'s HP was restored" + (h < 9999 && fx.heal < 9999 ? " by " + h + " points." : "."); }
      if (fx.cure && m.st && (fx.cure === "all" || fx.cure === m.st || (fx.cure === "psn" && m.st === "tox"))) { m.st = null; m.slp = 0; did = true; cured = true; if (!msg) msg = N + " is all better!"; }
      return did ? { ok: true, msg, cured } : { ok: false, msg: "It won't have any effect." };
    }
    if (fx.pp) { const mv = m.moves[moveIdx || 0]; if (!mv || mv.pp >= mv.max) return { ok: false, msg: "It won't have any effect." }; mv.pp = Math.min(mv.max, mv.pp + fx.pp); return { ok: true, msg: MOVES[mv.id].name + "'s PP was restored." }; }
    return { ok: false, msg: "You can't use that here." };
  }

  /* ---------------- the foe's choices ---------------- */
  function foeAction(st) {
    const me = act(st, 1), foe = act(st, 0), tr = st.trainer;
    // trainers heal once or twice when they're low
    if (tr && st.items.length && me.hp > 0 && me.hp < maxHp(me) * 0.25 && rnd() < 0.7) return { k: "item", item: st.items.shift() };
    const usable = me.moves.map((x, k) => [x, k]).filter(([x]) => x.pp > 0);
    if (!usable.length) return { k: "move", i: 0, struggle: true };
    if (!tr || tr.ai === 0) return { k: "move", i: usable[Math.floor(rnd() * usable.length)][1] };
    const smart = tr.ai || 1;
    let best = null, bestS = -1;
    for (const [x, k] of usable) {
      const mv = MOVES[x.id]; let s;
      if (mv.cat === "t") {
        s = 0;
        if (mv.fx.heal || mv.fx.rest) s = me.hp < maxHp(me) * 0.45 ? 90 : 0;
        else if (mv.fx.st) s = foe.st ? 0 : 45;
        else if (mv.fx.conf) s = st.sides[0].v.conf ? 0 : 30;
        else if (mv.fx.self) s = st.sides[1].v.stg[mv.fx.self[0][0]] >= 2 || me.hp < maxHp(me) * 0.5 ? 0 : 35;
        else if (mv.fx.stat) s = st.sides[0].v.stg[mv.fx.stat[0][0]] <= -2 ? 0 : 20;
        else if (mv.fx.protect || mv.fx.endure) s = 10;
        else if (mv.fx.roar) s = 5;
        if (smart < 2) s *= 0.6;
      } else {
        const tm = eff(mv.type, types(foe)); const stab = types(me).includes(mv.type) ? 1.5 : 1;
        const A = stats(me)[mv.cat === "p" ? 1 : 3], Df = stats(foe)[mv.cat === "p" ? 2 : 4];
        let pow = mv.fx.fixed ? me.lv : mv.pow; if (mv.fx.reversal) pow = me.hp / maxHp(me) < 0.3 ? 100 : 30; if (mv.fx.multi) pow *= 3;
        const est = (Math.floor(2 * me.lv / 5 + 2) * pow * A / Df / 50 + 2) * stab * tm * (mv.acc ? mv.acc / 100 : 1);
        s = est; if (est >= foe.hp) s += 60 * smart;
        if (mv.prio > 0 && est >= foe.hp) s += 40;
      }
      s *= 0.75 + rnd() * (smart >= 2 ? 0.35 : 0.6);
      if (s > bestS) { bestS = s; best = k; }
    }
    return { k: "move", i: best };
  }
  function foeItem(st, ea, ev) {
    const m = act(st, 1), it = D.ITEMS[ea.item]; applyItem(m, it);
    ev.push(text(st.trainer.name + " used " + it.name + "!"), { t: "hp", side: 1, hp: m.hp, max: maxHp(m) });
  }
  function foeNext(st) {
    const s = st.sides[1], foe = act(st, 0);
    let best = -1, bs = -1;
    s.party.forEach((m, k) => { if (m.hp <= 0) return; let v = 1; for (const t of types(m)) v *= 1 / Math.max(0.25, eff(types(foe)[0], [t])); v += rnd() * 0.5; if (v > bs) { bs = v; best = k; } });
    return best;
  }
  const text = s => ({ t: "text", s });

  return { R, mk, stats, maxHp, name, types, healFull, start, turn, switchIn, act, canEvolve, evolve, applyItem, addExp, expGain, STAT_NAMES, ST_NAMES, eStat };
});
