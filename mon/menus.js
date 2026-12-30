/* ==========================================================================
   mon/menus.js  |  BACemon: party, summary, bag, BACedex, PC, shop, options
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, B = BATTLE, D = DATA, S = M.S;
  const icon = (m, size) => M.monC(m.id, { gold: m.gold, size: size || 24 });

  /* ---------------- your team ----------------
     o: { battle, forced, st, pick (just choose one, returns index), msg, filter(m) → greyed out reason } */
  M.partyMenu = async function (o) {
    o = o || {};
    const G = M.G;
    // when your BACemon fainted and you have to send another one out, start on one that can still battle
    let i = o.forced ? Math.max(0, G.party.findIndex(m => m.hp > 0)) : 0, swapFrom = -1;
    for (;;) {
      const k = await M.push({
        i, update(I) {
          const n = G.party.length + (o.forced ? 0 : 1);
          if (I.hitR("up")) { this.i = (this.i + n - 1) % n; M.sfx && M.sfx("move"); }
          if (I.hitR("down")) { this.i = (this.i + 1) % n; M.sfx && M.sfx("move"); }
          if (I.hit("a")) { M.sfx && M.sfx("select"); M.finish(this, this.i >= G.party.length ? -1 : this.i); }
          if (I.hit("b") && !o.forced) { M.sfx && M.sfx("back"); M.finish(this, -1); }
        },
        draw() { drawParty(this.i, o, swapFrom); },
      });
      if (k < 0) { if (swapFrom >= 0) { swapFrom = -1; continue; } return o.battle ? -1 : null; }
      i = k; const m = G.party[k];
      if (swapFrom >= 0) {   // finishing a swap
        [G.party[swapFrom], G.party[k]] = [G.party[k], G.party[swapFrom]]; swapFrom = -1; M.sfx && M.sfx("select"); continue;
      }
      if (o.pick) {
        const why = o.filter && o.filter(m);
        if (why) { await M.say(why); continue; }
        return k;
      }
      if (o.battle) {
        const act = o.st.sides[0].act;
        const c = await M.menu(o.forced ? ["SEND OUT", "SUMMARY"] : ["SWITCH IN", "SUMMARY", "CANCEL"], { x: 156, y: 96 });
        if (c === 1) { await M.summary(G.party, k); continue; }
        if (c !== 0) continue;
        if (m.hp <= 0) { await M.say(B.name(m) + " has no energy left to battle!"); continue; }
        if (k === act && !o.forced) { await M.say(B.name(m) + " is already in battle!"); continue; }
        if (k === act) { await M.say(B.name(m) + " is already out!"); continue; }
        return k;
      }
      const field = fieldMoves(m);
      const opts = ["SUMMARY", "SWITCH", ...field.map(f => f.t), "CANCEL"];
      const c = await M.menu(opts, { x: 156, y: Math.max(2, 110 - opts.length * 15) });
      if (c === 0) await M.summary(G.party, k);
      else if (c === 1) swapFrom = k;
      else if (c >= 2 && c < 2 + field.length) { const r = await field[c - 2].run(); if (r === "close") return "close"; }
    }
  };
  function fieldMoves(m) { void m; return []; }
  function drawParty(sel, o, swapFrom) {
    const G = M.G;
    M.rect(0, 0, 240, 160, "#3a6a8a");
    for (let y = 0; y < 160; y += 8) M.rect(0, y, 240, 4, "#3f7090");
    G.party.forEach((m, k) => {
      const y = 2 + k * 22, mx = B.maxHp(m), on = k === sel;
      M.box(2, y, 236, 22, { fill: on ? "#fff4c8" : k === swapFrom ? "#d8f0ff" : m.hp <= 0 ? "#f0d0d0" : "#f8f8f8", mid: on ? "#e05040" : "#5878b0" });
      const bob = on && Math.floor(M.frame / 12) % 2 ? -1 : 0;
      M.ctx().drawImage(icon(m), 6, y - 2 + bob);
      M.text(B.name(m), 32, y + 7); M.text("Lv" + m.lv, 108, y + 7);
      M.bar(140, y + 9, 50, m.hp / mx); M.rtext(m.hp + "/" + mx, 230, y + 7);
      if (m.st) { M.rect(32 + M.textW(B.name(m)) + 4, y + 7, 18, 9, "#283040"); M.text(m.st.toUpperCase().slice(0, 3), 32 + M.textW(B.name(m)) + 5, y + 7, "#ffffff", null); }
      if (o.filter && o.filter(m)) M.rtext("NOT ABLE", 230, y + 7, "#c04040");
    });
    if (!o.forced) { const y = 2 + G.party.length * 22; M.box(170, y + 2, 68, 18, { fill: sel === G.party.length ? "#fff4c8" : "#f8f8f8" }); M.text("CANCEL", 184, y + 7); }
    M.box(2, 140, 166, 18); M.text(swapFrom >= 0 ? "Move to where?" : o.msg || (o.battle ? (o.forced ? "Choose the next BACemon." : "Choose a BACemon.") : "Choose a BACemon."), 10, 145);
  }

  /* ---------------- summary ---------------- */
  M.summary = function (list, k) {
    let page = 0, sel = -1;   // sel: which move you're reading about on the MOVES page (A to start, B to stop)
    return M.push({
      update(I) {
        const nm = list[k].moves.length;
        if (sel >= 0) {
          if (I.hit("up")) { sel = (sel + nm - 1) % nm; M.sfx && M.sfx("move"); }
          if (I.hit("down")) { sel = (sel + 1) % nm; M.sfx && M.sfx("move"); }
          if (I.hit("b") || I.hit("a")) { sel = -1; M.sfx && M.sfx("back"); }
          return;
        }
        if (I.hit("left")) { page = (page + 2) % 3; M.sfx && M.sfx("move"); }
        if (I.hit("right")) { page = (page + 1) % 3; M.sfx && M.sfx("move"); }
        if (I.hit("up") && list.length > 1) { k = (k + list.length - 1) % list.length; M.cry && M.cry(list[k].id); }
        if (I.hit("down") && list.length > 1) { k = (k + 1) % list.length; M.cry && M.cry(list[k].id); }
        if (I.hit("a") && page === 2 && nm) { sel = 0; M.sfx && M.sfx("select"); return; }
        if (I.hit("b") || I.hit("a")) { M.sfx && M.sfx("back"); M.finish(this); }
      },
      draw() {
        const m = list[k], s = D.SPECIES[m.id], st = B.stats(m), mx = st[0];
        M.rect(0, 0, 240, 160, "#d8e8f8"); M.rect(0, 0, 240, 18, ["#e05040", "#3a8ad8", "#58b050"][page]);
        M.text(["INFO", "STATS", "MOVES"][page], 8, 5, "#ffffff", "#00000060"); M.rtext("◀ ▶".replace("◀", "←").replace("▶", "→"), 232, 5, "#ffffff", null);
        M.box(4, 22, 88, 106, { fill: "#f8f8f8" });
        M.ctx().drawImage(M.monC(m.id, { gold: m.gold }), 16, 30);
        M.text(B.name(m), 10, 98); M.text("Lv" + m.lv, 10, 112); if (m.gold) M.rtext("★GOLDEN", 88, 112, "#d09020");
        if (page === 0) {
          M.box(96, 22, 140, 106);
          const rows = [["No.", String(s.no).padStart(3, "0")], ["NAME", s.name], ["TYPE", ""], ["OT", m.ot || M.G.name], ["ID No.", m.tid || M.G.tid], ["MET", m.met ? m.met.map + " Lv" + m.met.lv : "?"]];
          rows.forEach(([a, b], j) => { M.text(a, 104, 30 + j * 15); M.rtext(b, 228, 30 + j * 15); });
          s.types.forEach((t, j) => M.typeBadge(t, 156 + j * 36, 59));
          M.box(4, 130, 232, 28); M.text(m.st ? "Status: " + B.ST_NAMES[m.st] : "Status: healthy", 12, 139);
        } else if (page === 1) {
          M.box(96, 22, 140, 106);
          M.text("HP", 104, 30); M.rtext(m.hp + "/" + mx, 228, 30); M.bar(150, 42, 78, m.hp / mx);
          ["ATTACK", "DEFENSE", "SP. ATK", "SP. DEF", "SPEED"].forEach((nm, j) => { M.text(nm, 104, 50 + j * 13); M.rtext(String(st[j + 1]), 228, 50 + j * 13); });
          const lo = D.expFor(s.grow, m.lv + 1);
          M.box(4, 130, 232, 28); M.text("EXP " + m.exp, 12, 135); M.rtext(m.lv >= 100 ? "MAX" : "To next Lv " + (lo - m.exp), 228, 135);
          M.rect(12, 149, 216, 3, "#506068"); M.rect(12, 149, Math.round(216 * Math.max(0, Math.min(1, (m.exp - D.expFor(s.grow, m.lv)) / Math.max(1, lo - D.expFor(s.grow, m.lv))))), 3, "#48a8f0");
        } else {
          M.box(96, 22, 140, 136);
          if (sel >= 0 && m.moves[sel]) {   // reading about one move: its details replace the picture
            const mv = D.MOVES[m.moves[sel].id];
            M.box(4, 22, 88, 136, { fill: "#f8f8f8" });
            M.text(mv.cat === "t" ? "STATUS" : mv.cat === "p" ? "PHYSICAL" : "SPECIAL", 10, 28, "#8a6a4a");
            M.text("POW", 10, 41); M.rtext(mv.cat === "t" ? "-" : mv.fx && mv.fx.fixed ? "LV" : String(mv.pow), 86, 41);
            M.text("ACC", 10, 53); M.rtext(mv.acc ? String(mv.acc) : "-", 86, 53);
            M.rect(10, 66, 76, 1, "#d0d0d8");
            M.wrap(M.moveDesc ? M.moveDesc(mv) : "", 76).slice(0, 7).forEach((ln, j) => M.text(ln, 10, 72 + j * 12));
            M.cursor(99, 28 + sel * 32);
          } else if (m.moves.length) { M.box(4, 130, 88, 28); M.ctext("A: MOVE INFO", 48, 139, "#6080a0"); }
          m.moves.forEach((x, j) => { const mv = D.MOVES[x.id], y = 28 + j * 32; M.text(mv.name, 104, y); M.typeBadge(mv.type, 104, y + 12); M.rtext("PP " + x.pp + "/" + x.max, 228, y + 13); M.rtext(mv.cat === "t" ? "STATUS" : (mv.cat === "p" ? "PHYS " : "SPEC ") + (mv.pow || "?"), 228, y); });
        }
      },
    });
  };

  /* ---------------- the bag ---------------- */
  const POCKETS = [["item", "ITEMS"], ["ball", "BALLS"], ["disc", "DISCS"], ["key", "KEY ITEMS"]];
  let pocket = 0;
  const bagList = p => Object.keys(M.G.bag).filter(id => D.ITEMS[id] && D.ITEMS[id].pocket === p && M.G.bag[id] > 0).sort((a, b) => p === "disc" ? D.ITEMS[a].disc - D.ITEMS[b].disc : 0);
  M.bagMenu = async function (o) {
    o = o || {};
    if (o.battle && pocket > 1) pocket = 0;
    let idx = 0;
    for (;;) {
      const r = await M.push({
        i: idx, top: 0,
        update(I) {
          const pk = POCKETS.length - (o.battle ? 2 : 0), list = bagList(POCKETS[pocket][0]), n = list.length + 1;
          if (I.hit("left")) { pocket = (pocket + pk - 1) % pk; this.i = 0; this.top = 0; M.sfx && M.sfx("move"); }
          if (I.hit("right")) { pocket = (pocket + 1) % pk; this.i = 0; this.top = 0; M.sfx && M.sfx("move"); }
          if (I.hitR("up")) { this.i = (this.i + n - 1) % n; M.sfx && M.sfx("move"); }
          if (I.hitR("down")) { this.i = (this.i + 1) % n; M.sfx && M.sfx("move"); }
          if (this.i < this.top) this.top = this.i; if (this.i >= this.top + 7) this.top = this.i - 6;
          if (I.hit("a")) { M.sfx && M.sfx("select"); M.finish(this, this.i < list.length ? list[this.i] : null); }
          if (I.hit("b")) { M.sfx && M.sfx("back"); M.finish(this, null); }
          if (I.hit("select") && !o.battle && this.i < list.length && D.ITEMS[list[this.i]].pocket === "key") { M.G.reg = list[this.i]; M.sfx && M.sfx("select"); }
        },
        draw() { drawBag(this.i, this.top, o); },
      });
      if (!r) return null;
      const it = D.ITEMS[r]; idx = bagList(POCKETS[pocket][0]).indexOf(r);
      if (o.battle) {
        if (it.fx.ball) return { item: r, ball: true };
        if (M.nuzRule && M.nuzRule("noitems")) { await M.say("No items in battle: that's one of this run's rules. Only balls."); continue; }
        if (!(it.fx.heal || it.fx.cure || it.fx.revive || it.fx.pp)) { await M.say("You can't use that now."); continue; }
        if (it.fx.revive && M.nuzOn && M.nuzOn()) { await M.say("In a Nuzlocke, a BACemon that faints is gone for good. No bringing it back."); continue; }
        const k = await M.partyMenu({ pick: true, msg: "Use on which BACemon?" });
        if (k === null || k < 0) continue;
        const m = M.G.party[k];
        if (!wouldWork(m, it)) { await M.say("It won't have any effect."); continue; }
        let move = 0; if (it.fx.pp) { move = await M.menu(m.moves.map(x => ({ t: D.MOVES[x.id].name, r: x.pp + "/" + x.max }))); if (move < 0) continue; }
        return { item: r, on: k, move };
      }
      const opts = it.pocket === "key" ? (it.fx.use || it.fx.toggle || it.fx.field || r === "bacedex" ? ["USE", "REGISTER", "CANCEL"] : ["CANCEL"]) : it.pocket === "ball" ? ["TOSS", "CANCEL"] : ["USE", "TOSS", "CANCEL"];
      const c = await M.menu(opts, { x: 170, y: 96 });
      const pick = opts[c];
      if (pick === "USE") { const out = await useItem(r); if (out === "close") return "close"; }
      else if (pick === "REGISTER") { M.G.reg = r; await M.say(it.name + " was registered to SELECT."); }
      else if (pick === "TOSS") { const n = await M.qty(M.count(r)); if (n && await M.yesno("Throw away " + n + " " + it.name + "?")) { M.removeItem(r, n); await M.say("Threw away " + n + " " + it.name + "."); } }
    }
  };
  function wouldWork(m, it) {
    const fx = it.fx, mx = B.maxHp(m);
    if (fx.revive) return m.hp <= 0;
    if (m.hp <= 0) return false;
    if (fx.heal && m.hp < mx) return true;
    if (fx.cure && m.st && (fx.cure === "all" || fx.cure === m.st || (fx.cure === "psn" && m.st === "tox"))) return true;
    if (fx.pp) return m.moves.some(x => x.pp < x.max);
    return false;
  }
  function drawBag(i, top, o) {
    const list = bagList(POCKETS[pocket][0]);
    M.rect(0, 0, 240, 160, "#e8a040"); for (let y = 0; y < 160; y += 6) M.rect(0, y, 240, 2, "#e09838");
    // the bag itself
    M.box(4, 4, 84, 96, { fill: "#f8e8c8" });
    M.ctx().drawImage(M.getc("bagpic", () => ART.fromRows(["....kkkkkkkk....", "...kBBBBBBBBk...", "..kBkkkkkkkkBk..", "..kBk......kBk..", ".kkkkkkkkkkkkkk.", "kOOOOOOOOOOOOOOk", "kOOOOYYYYYYOOOOk", "kOOOOYkkkkYOOOOk", "kOOOOYYYYYYOOOOk", "kOOOOOOOOOOOOOOk", "kooooooooooooook", "kooooooooooooook", ".kkkkkkkkkkkkkk."], { k: "#28303c", B: "#8a5a30", O: "#e86848", o: "#c84828", Y: "#f8d038" })), 14, 18, 64, 52);
    M.ctext(POCKETS[pocket][1], 46, 80, M.TEXT);
    M.ctext("← →", 46, 90, "#a06020", null);
    M.box(92, 4, 146, 112);
    list.slice(top, top + 7).forEach((id, j) => { const it = D.ITEMS[id], y = 12 + j * 14; M.text(it.pocket === "disc" ? it.name + " " + D.MOVES[it.fx.teach].name : it.name, 106, y); if (it.pocket !== "key") M.rtext("×" + M.G.bag[id], 230, y); else if (M.G.reg === id) M.rtext("SEL", 230, y, "#5878d8"); if (top + j === i) M.cursor(97, y); });
    const cy = 12 + (list.length - top) * 14; if (list.length - top < 7) { M.text("CLOSE BAG", 106, cy); if (i === list.length) M.cursor(97, cy); }
    M.box(4, 118, 234, 40, { fill: "#f8f8f8" });
    const it = list[i] ? D.ITEMS[list[i]] : null;
    const tm = it && it.pocket === "disc" && it.fx && D.MOVES[it.fx.teach];
    if (tm) {   // a disc: what its move is like
      M.typeBadge(tm.type, 12, 124); M.text(M.moveFacts ? M.moveFacts(tm) : "", 52, 124, "#8a6a4a");
      const d = M.wrap(M.moveDesc ? M.moveDesc(tm) : it.desc, 218); M.text(d[0] + (d.length > 1 ? "..." : ""), 12, 140);
    } else {
      let d = it ? it.desc : o.battle ? "Choose an item to use." : "Close the bag.";
      if (it && it.fx && it.fx.toggle === "group") d += M.G.group ? " It's ON." : " It's OFF.";
      if (it && it.fx && it.fx.lucky && M.luckyLeft() > 0) d = "Lucky now: " + M.luckyText(M.luckyLeft()) + " left. Eat another to add 30 minutes (up to 3 hours).";
      if (it && it.fx && it.fx.use === "callback") { const left = 100 - ((M.G.steps || 0) - (M.G.cbAt === undefined ? -1000 : M.G.cbAt)); d = d.replace(" Recharges as you walk.", "") + (left > 0 ? " Charging: " + left + " more steps." : " Charged and ready!"); }
      M.wrap(d, 218).slice(0, 2).forEach((ln, j) => M.text(ln, 12, 126 + j * 14));
    }
  }
  /* ---------- the Lucky Bagel's boost: G.lucky is the play time (G.ms) it runs out at ---------- */
  const LUCKY_MAX = 3 * 3600e3;
  let luckyTold = true;
  M.luckyLeft = () => { const G = M.G; return G && G.lucky ? Math.max(0, G.lucky - (G.ms || 0)) : 0; };
  M.luckyOn = () => M.luckyLeft() > 0;
  M.luckyText = ms => { const mi = Math.max(1, Math.ceil(ms / 60e3)); return mi >= 60 ? Math.floor(mi / 60) + " h" + (mi % 60 ? " " + (mi % 60) + " min" : "") : mi + " min"; };
  if (typeof document !== "undefined" && document.body) setInterval(() => {   // it wore off: say so once
    const G = M.G; if (!G || !G.lucky) return;
    if (M.luckyLeft() > 0) { luckyTold = false; return; }
    delete G.lucky;
    if (!luckyTold) { luckyTold = true; M.toast && M.toast("🥯 Your Lucky Bagel wore off. Back to normal EXP.", { life: 300 }); }
  }, 2000);
  async function useItem(id) {
    const it = D.ITEMS[id], fx = it.fx, G = M.G;
    if (fx.revive && M.nuzOn && M.nuzOn()) { await M.say("In a Nuzlocke, a BACemon that faints is gone for good. No bringing it back."); return; }
    if (fx.heal || fx.cure || fx.revive || fx.pp) {
      for (;;) {
        const k = await M.partyMenu({ pick: true, msg: "Use on which BACemon?" }); if (k === null || k < 0) return;
        const m = G.party[k];
        if (!wouldWork(m, it)) { await M.say("It won't have any effect."); continue; }
        let mv = 0; if (fx.pp) { mv = await M.menu(m.moves.map(x => ({ t: D.MOVES[x.id].name, r: x.pp + "/" + x.max }))); if (mv < 0) continue; }
        const r = B.applyItem(m, it, mv); M.removeItem(id); M.sfx && M.sfx("heal2"); await M.say(r.msg); return;
      }
    }
    if (fx.lucky) {   // a Lucky Bagel: 1.5x EXP from battles for a while (play time). Another one adds more time, up to 3 hours in all.
      const left = M.luckyLeft(), add = fx.lucky * 60e3;
      if (left + add > LUCKY_MAX) { await M.say("You're as lucky as you can get right now: " + M.luckyText(left) + " of Lucky Bagel left. Save this one for later!"); return; }
      if (!(await M.yesno(left ? "Eat another Lucky Bagel? It adds " + fx.lucky + " minutes to the " + M.luckyText(left) + " you have left." : "Eat the Lucky Bagel? For the next " + fx.lucky + " minutes of play, your BACemon get 1.5x EXP from battles."))) return;
      M.removeItem(id); G.lucky = (G.ms || 0) + left + add; luckyTold = false;
      M.sfx && M.sfx("levelUp"); await M.say("Lucky! Your BACemon get 1.5x EXP from battles for the next " + M.luckyText(left + add) + " of play.");
      return;
    }
    if (fx.evo) {
      const k = await M.partyMenu({ pick: true, msg: "Use on which BACemon?", filter: m => B.canEvolve(m, id) ? null : "It won't have any effect." }); if (k === null || k < 0) return;
      const m = G.party[k]; M.removeItem(id); await M.evolve(m, B.canEvolve(m, id)); return;
    }
    if (fx.teach) {
      const mv = fx.teach;
      await M.say("It contains " + D.MOVES[mv].name + ". Teach it to a BACemon?");
      const k = await M.partyMenu({ pick: true, msg: "Teach which BACemon?", filter: m => D.canLearnDisc(m.id, mv) ? null : "It can't learn that." }); if (k === null || k < 0) return;
      await M.learnMove(G.party[k], mv); return;
    }
    if (fx.repel) { G.repel = fx.repel; M.removeItem(id); M.sfx && M.sfx("item"); await M.say("{p} used the " + it.name + ". Wild BACemon will leave you alone for a while."); return "close"; }
    if (fx.escape) {
      if (!G.lastOut || M.curMap().outdoor || M.curMap().def.noEscape) { await M.say("You can't use that here."); return; }
      M.removeItem(id); await M.say("{p} left the call!"); const o = G.lastOut; await M.enter(o.map, o.x, o.y, "down"); return "close";
    }
    if (fx.toggle === "group") { G.group = !G.group; await M.say("The Group Call was turned " + (G.group ? "on. The rest of your team gets a share of the EXP now." : "off.")); return; }
    if (id === "bacedex") { await M.dexMenu(); return; }
    if (fx.use && M.keyItems && M.keyItems[fx.use]) return M.keyItems[fx.use]();
    if (fx.field && M.keyItems && M.keyItems[fx.field]) return M.keyItems[fx.field]();
    await M.say("{p} can't use that here.");
  }
  M.useItem = useItem;
  M.useRegistered = async () => { if (M.G.reg && M.has(M.G.reg)) { const r = await useItem(M.G.reg); void r; } };

  /* ---------------- the BACedex ----------------
     One save file's BACedex, or the all-time one (o.all): every BACemon from every save file, M.ever() in game.js.
     The title screen opens the all-time one; in a game, SELECT switches between this save file and all time. */
  let dexI = 0;
  M.dexMenu = async function (o) {
    o = o || {};
    let all = !!o.all || !M.G;
    const flip = !!M.G && !o.all, src = () => (all ? M.ever() : M.G.dex);
    for (;;) {
      const r = await M.push({
        i: dexI, top: Math.max(0, dexI - 4),
        update(I) {
          const n = D.DEX.length, X = src();
          if (I.hitR("up")) this.i = (this.i + n - 1) % n;
          if (I.hitR("down")) this.i = (this.i + 1) % n;
          if (I.hitR("left")) this.i = Math.max(0, this.i - 8);
          if (I.hitR("right")) this.i = Math.min(n - 1, this.i + 8);
          if (this.i < this.top) this.top = this.i; if (this.i >= this.top + 9) this.top = this.i - 8;
          if (I.hit("a")) { const id = D.DEX[this.i]; if (X.seen[id]) { M.sfx && M.sfx("select"); M.finish(this, this.i); } else M.sfx && M.sfx("bump"); }
          if (I.hit("select") && flip) { all = !all; M.sfx && M.sfx("move"); }
          if (I.hit("b")) { M.sfx && M.sfx("back"); M.finish(this, -1); }
          dexI = this.i;
        },
        draw() {
          const X = src();
          M.rect(0, 0, 240, 160, all ? "#b83070" : "#c83838"); M.rect(0, 0, 240, 16, all ? "#901f55" : "#a02828");
          const sh = all ? "#5e1238" : "#701818";
          M.text(all ? "ALL-TIME DEX" : "BACEDEX", 6, 4, "#ffffff", sh); M.rtext("SEEN " + Object.keys(X.seen).length + "   OWN " + Object.keys(X.caught).length, 234, 4, "#ffffff", sh);
          M.box(4, 20, 112, 136, { fill: "#f8f8f8" });
          const id = D.DEX[this.i], seen = X.seen[id];
          if (seen) M.ctx().drawImage(M.monC(id, { gold: !!(X.gold[id] && Math.floor(M.frame / 120) % 2) }), 28, 34);
          else { M.ctx().drawImage(M.monC(id, { sil: true }), 28, 34); M.ctx().globalAlpha = 0.85; M.rect(28, 34, 64, 64, "#f8f8f8"); M.ctx().globalAlpha = 1; M.ctext("?", 60, 60, "#a0a0b0"); }
          M.ctext(seen ? D.SPECIES[id].name : "???", 60, 104);
          if (seen) D.SPECIES[id].types.forEach((t, j) => M.typeBadge(t, 26 + j * 36 + (D.SPECIES[id].types.length === 1 ? 18 : 0), 118));
          if (X.gold[id]) M.ctext("★ GOLDEN CAUGHT", 60, flip ? 131 : 136, "#d09020");
          if (flip) M.ctext(all ? "SELECT: THIS FILE" : "SELECT: ALL TIME", 60, 142, "#9098a8");
          M.box(120, 20, 116, 136);
          for (let j = 0; j < 9; j++) {
            const k = this.top + j; if (k >= D.DEX.length) break;
            const sid = D.DEX[k], y = 28 + j * 14, sn = X.seen[sid], cg = X.caught[sid];
            if (cg) M.ctx().drawImage(M.getc("caughtIcon", () => ART.fromRows(["..kkk..", ".kRWRk.", "kkkkkkk", ".kWWWk.", "..kkk.."], { k: "#28303c", R: "#e04848", W: "#f8f8f8" })), 132, y + 1);
            M.text(String(k + 1).padStart(3, "0"), 142, y, sn ? M.TEXT : "#a0a8b0"); M.text(sn ? D.SPECIES[sid].name : "-----", 166, y, sn ? M.TEXT : "#a0a8b0");
            if (k === this.i) M.cursor(124, y);
          }
        },
      });
      if (r < 0) return;
      await M.dexPage(D.DEX[r], { src: src(), all });
    }
  };
  // where a BACemon lives in the wild, straight from the maps
  const HOW = { grass: "grass", water: "surfing", fish: "fishing", cave: "cave" };
  const areasOf = id => {
    const out = {};
    for (const m of Object.values(M.MAPS || {})) for (const [kind, w] of Object.entries(m.wild || {})) for (const e of w.mons || []) {
      if (e[0] !== id) continue;
      const k = (m.name || "?") + ", " + (HOW[kind] || kind), lo = e[2] || w.lv[0], hi = e[3] || w.lv[1];
      out[k] = out[k] ? [Math.min(out[k][0], lo), Math.max(out[k][1], hi)] : [lo, hi];
    }
    return Object.entries(out).sort((a, b) => a[1][0] - b[1][0]);
  };
  // the BACemon you can't meet in the wild: a gift, a prize, or one special meeting somewhere. [place, how, level]
  const SPECIAL = {
    bacorn: ["Mortimer's House", "first pick", 5], sizzlet: ["Mortimer's House", "first pick", 5], ravepup: ["Mortimer's House", "first pick", 5],
    vanillape: ["Vanilla Gorilla", "gift", 15], vikitten: ["Harpy Hollow", "gift", 25], plagiarizard: ["BAC Arcade", "prize", 25],
    dicelet: ["Hersheypark", "gift", 30], ironmaybe: ["Hersheypark", "gift", 30], flurrball: ["Harpy Express Baggage Car", "special", 30],
    suspectre: ["Harpy Express Baggage Car", "special", 32], blizzaball: ["Harpy Hollow", "special", 35], peekitten: ["Peter's Beach House", "gift", 40],
    keepalive: ["The Call Server", "special", 50], capeling: ["StumSMP", "gift", 50], zebread: ["Your House", "special", 50], hahyena: ["Lobby Town", "gift", 50],
    windowolf: ["The Old Server", "special", 66], midnova: ["Countdown Stage", "special", 68], admiron: ["Stumberr's Castle", "special", 70],
    revivyre: ["Top 7 Revival", "special", 70], kickaroo: ["Down Under", "special", 70], fadeout: ["Fadeout Shrine", "special", 70],
    recordrake: ["Record Peak", "special", 72], myriatort: ["Fine Print Point", "special", 72], everwatch: ["The Old Server", "special", 75],
  };
  // what it evolves from, and how (the how only once you've caught this one: no spoilers)
  const evoFrom = id => { for (const [pid, p] of Object.entries(D.SPECIES)) for (const e of p.evo || []) if (e.to === id) return [pid, e]; return null; };
  // every way to get one, as lines of [where, level]: special first, then evolving, then the wild
  const lv = (a, b) => "Lv " + (a === b ? a : a + "-" + b);
  function waysOf(id, X) {
    const out = [], sp = SPECIAL[id], f = evoFrom(id);
    if (sp) out.push([sp[0] + ", " + sp[1], lv(sp[2], sp[2])]);
    if (f) out.push(["Evolve " + D.SPECIES[f[0]].name, X.caught[id] ? (f[1].lv ? "Lv " + f[1].lv : D.ITEMS[f[1].item].name) : ""]);
    for (const [k, l] of areasOf(id)) out.push([k, lv(l[0], l[1])]);
    return out;
  }
  // a line that has to fit beside its right-hand part
  const fit = (s, w) => { if (M.textW(s) <= w) return s; while (s.length > 3 && M.textW(s + "..") > w) s = s.slice(0, -1); return s.trim() + ".."; };
  // no spoilers: an evolution only shows once you've caught what it evolves into
  const evoText = (s, full, X) => {
    const ev = (s.evo || []).filter(e => X.caught[e.to]);
    if (!ev.length) return "";
    const how = e => e.lv ? "Lv " + e.lv : D.ITEMS[e.item].name;
    if (ev.length > 1) return full ? "Evolves: " + ev.map(e => how(e) + " into " + D.SPECIES[e.to].name).join(", ") + "." : "Evolves with items";
    return (ev[0].lv ? "Evolves at Lv " + ev[0].lv : "Evolves with " + D.ITEMS[ev[0].item].name) + (full ? " into " + D.SPECIES[ev[0].to].name : "");
  };
  M.dexPage = function (id, o) {
    o = o || {}; const X = o.src || M.G.dex, s = D.SPECIES[id], caught = !!X.caught[id];
    let gold = false, page = 0; M.cry && M.cry(id);
    const ways = waysOf(id, X);
    return M.push({
      update(I) {
        if (I.hit("a") || I.hit("b")) { M.sfx && M.sfx("back"); M.finish(this); }
        if (I.hit("select") && X.gold[id]) { gold = !gold; M.sfx && M.sfx("shiny"); }
        if (I.hit("left") || I.hit("right")) { page ^= 1; M.sfx && M.sfx("move"); }
      },
      draw() {
        if (page === 1) {   // AREA: every way to get it
          M.rect(0, 0, 240, 160, o.all ? "#b83070" : "#c83838");
          M.box(4, 4, 232, 152, { fill: "#fbf6ea" });
          M.ctx().drawImage(M.monC(id, { gold }), 14, 14);
          M.text("No." + String(s.no).padStart(3, "0") + "  " + s.name, 90, 16);
          M.text("AREA", 90, 30, "#8a6a4a"); M.rtext("← INFO", 226, 30, "#8a6a4a");
          M.wrap(evoText(s, true, X), 136).slice(0, 3).forEach((ln, j) => M.text(ln, 90, 46 + j * 12));
          M.rect(12, 84, 216, 1, "#d8c8a8");
          if (!ways.length) M.wrap("Nobody knows where this one lives yet.", 210).forEach((ln, j) => M.text(ln, 14, 92 + j * 14));
          else ways.slice(0, 5).forEach(([k, r], j) => { M.text(fit(k, 210 - (r ? M.textW(r) + 8 : 0)), 14, 90 + j * 12); if (r) M.rtext(r, 226, 90 + j * 12); });
          if (ways.length > 5) M.rtext("and " + (ways.length - 5) + " more", 226, 142, "#8a6a4a");
          return;
        }
        M.rect(0, 0, 240, 160, o.all ? "#b83070" : "#c83838");
        M.box(4, 4, 232, 152, { fill: "#fbf6ea" });
        M.ctx().drawImage(M.monC(id, { gold }), 14, 14);
        M.text("No." + String(s.no).padStart(3, "0") + "  " + s.name, 90, 16);
        M.text(caught ? s.cat + " BACemon" : "??? BACemon", 90, 30, "#8a6a4a");
        s.types.forEach((t, j) => M.typeBadge(t, 90 + j * 36, 44));
        M.text("HT", 90, 62); M.text(caught ? s.ht.toFixed(1) + " m" : "?.? m", 112, 62);
        M.text("WT", 160, 62); M.text(caught ? s.wt.toFixed(1) + " kg" : "?.? kg", 182, 62);
        M.rect(12, 84, 216, 1, "#d8c8a8");
        M.wrap(caught ? s.dex : "This BACemon hasn't been caught yet, so there's no data.", 210).slice(0, 4).forEach((ln, j) => M.text(ln, 14, 92 + j * 14));
        M.text(caught ? evoText(s, false, X) : "", 90, 72, "#6a5a4a");
        if (o.fresh) M.rtext("NEW!", 226, 140, "#e04848");
        else if (X.gold[id]) M.rtext("SELECT: Golden", 226, 140, "#d09020");
        M.text("→ AREA", 14, 146, "#8a6a4a");
      },
    });
  };

  /* ---------------- the PC (BAC Cloud) ---------------- */
  M.pcMenu = async function () {
    M.sfx && M.sfx("pc");
    await M.say("{p} booted up the PC.");
    for (;;) {
      const c = await M.menu(["BAC CLOUD", "LOG OFF"], { x: 4, y: 4 });
      if (c !== 0) { M.sfx && M.sfx("pcOff"); return; }
      for (;;) {
        const d = await M.menu(["WITHDRAW", "DEPOSIT", "BOXES", "CANCEL"], { x: 4, y: 4, under: () => { M.box(110, 4, 126, 40); M.text("Box " + (M.G.box + 1), 118, 12); M.text(M.G.boxes[M.G.box].length + "/30 BACemon", 118, 26); } });
        if (d === 0) await withdraw();
        else if (d === 1) await deposit();
        else if (d === 2) await boxView();
        else break;
      }
    }
  };
  async function deposit() {
    const G = M.G;
    for (;;) {
      if (G.party.length <= 1) { await M.say("You can't deposit your last BACemon!"); return; }
      const k = await M.partyMenu({ pick: true, msg: "Deposit which BACemon?" }); if (k === null || k < 0) return;
      if (G.boxes[G.box].length >= 30) { await M.say("This box is full. Change boxes first."); return; }
      const no = M.nuzSoulLeave ? M.nuzSoulLeave(G.party[k]) : null;   // a Soul Link: your last pair stays, and its partner goes to the PC too
      if (no) { await M.say(no); continue; }
      const m = G.party.splice(k, 1)[0]; B.healFull(m); G.boxes[G.box].push(m);
      await M.say(B.name(m) + " was stored in Box " + (G.box + 1) + ".");
      if (G.party.length <= 1) return;
    }
  }
  async function withdraw() {
    const G = M.G;
    for (;;) {
      if (G.party.length >= 6) { await M.say("Your party is full!"); return; }
      const k = await boxGrid("Withdraw which one?"); if (k < 0) return;
      const no = M.nuzSoulJoin ? await M.nuzSoulJoin(G.boxes[G.box][k]) : null;   // a Soul Link: only a pair, and its partner joins your partner's team
      if (no) { await M.say(no); continue; }
      const m = G.boxes[G.box].splice(k, 1)[0]; G.party.push(m); await M.say(B.name(m) + " joined your team.");
    }
  }
  async function boxView() {
    const G = M.G;
    for (;;) {
      const k = await boxGrid("A: options   ←→: change box"); if (k < 0) return;
      const c = await M.menu(["SUMMARY", "WITHDRAW", "RELEASE", "CANCEL"], { x: 160, y: 60 });
      const box = G.boxes[G.box];
      if (c === 0) await M.summary(box, k);
      else if (c === 1) {
        if (G.party.length >= 6) await M.say("Your party is full!");
        else { const no = M.nuzSoulJoin ? await M.nuzSoulJoin(box[k]) : null; if (no) await M.say(no); else { const m = box.splice(k, 1)[0]; G.party.push(m); await M.say(B.name(m) + " joined your team."); } }
      }
      else if (c === 2) {
        const m = box[k], ask = M.nuzSoulReleaseAsk ? M.nuzSoulReleaseAsk(m) : null;   // a Soul Link: its partner goes too (mon/soullink.js)
        if (await M.yesno(ask || "Release " + B.name(m) + "? It's gone forever after this.", { no: true })) {
          box.splice(k, 1);
          if (M.nuzSoulRelease) M.nuzSoulRelease(m);
          await M.say(B.name(m) + " went back to the wild. Bye, " + B.name(m) + "!");
        }
      }
    }
  }
  function boxGrid(msg) {
    const G = M.G;
    return M.push({
      i: 0,
      update(I) {
        const box = G.boxes[G.box];
        if (I.hit("left") && this.i % 6 === 0) { G.box = (G.box + G.boxes.length - 1) % G.boxes.length; M.sfx && M.sfx("move"); return; }
        if (I.hit("right") && (this.i % 6 === 5 || this.i >= box.length - 1)) { G.box = (G.box + 1) % G.boxes.length; this.i = 0; M.sfx && M.sfx("move"); return; }
        if (I.hitR("left")) this.i = Math.max(0, this.i - 1); if (I.hitR("right")) this.i = Math.min(29, this.i + 1);
        if (I.hitR("up")) this.i = Math.max(0, this.i - 6); if (I.hitR("down")) this.i = Math.min(29, this.i + 6);
        if (I.hit("a")) { if (this.i < box.length) { M.sfx && M.sfx("select"); M.finish(this, this.i); } else M.sfx && M.sfx("bump"); }
        if (I.hit("b")) M.finish(this, -1);
      },
      draw() {
        const box = G.boxes[G.box];
        M.rect(0, 0, 240, 160, "#5878b0"); M.box(4, 4, 232, 20); M.ctext("← BOX " + (G.box + 1) + " →", 120, 10);
        M.box(4, 26, 232, 112, { fill: "#d8e8f8" });
        for (let k = 0; k < 30; k++) { const x = 14 + (k % 6) * 36, y = 30 + Math.floor(k / 6) * 21; if (k === this.i) M.rect(x - 2, y, 32, 21, "#a8c8f0"); const m = box[k]; if (m) M.ctx().drawImage(icon(m), x + 2, y - 2); }
        const m = box[this.i];
        M.box(4, 140, 232, 18); M.text(m ? B.name(m) + "  Lv" + m.lv + (m.gold ? "  ★" : "") : msg, 12, 145);
      },
    });
  }

  /* ---------------- shops ---------------- */
  M.shop = async function (stock) {
    for (;;) {
      const c = await M.menu(["BUY", "SELL", "SEE YA"], { x: 4, y: 4 });
      if (c === 0) await buy(stock);
      else if (c === 1) await sell();
      else { await M.say("Thanks for stopping by! Come again!"); return; }
    }
  };
  async function buy(stock) {
    const G = M.G;
    for (;;) {
      const money = () => { M.box(4, 4, 90, 30); M.text("MONEY", 12, 10); M.rtext("₵" + G.money.toLocaleString("en-US"), 86, 21); };
      const info = i => {   // what it does, and how many you already have
        const id = stock[i], it = id && D.ITEMS[id]; M.box(4, 120, 234, 38, { fill: "#f8f8f8" });
        if (!it) { M.text("Done shopping.", 12, 127); return; }
        const tm = it.pocket === "disc" && it.fx && D.MOVES[it.fx.teach];
        const lines = M.wrap(tm && M.moveDesc ? D.MOVES[it.fx.teach].name + ": " + M.moveDesc(tm) : it.desc, 160).slice(0, 2);
        lines.forEach((ln, j) => M.text(ln, 12, 127 + j * 14));
        M.rtext("IN BAG", 230, 127, "#8a6a4a"); M.rtext(String(G.bag[id] || 0), 230, 141);
      };
      const k = await M.menu(stock.map(id => ({ t: D.ITEMS[id].name, r: "₵" + D.ITEMS[id].price })).concat([{ t: "CANCEL" }]), { x: 96, y: 4, w: 140, rows: 7, under: money, info });
      if (k < 0 || k >= stock.length) return;
      const it = D.ITEMS[stock[k]], max = Math.min(99, Math.floor(G.money / it.price));
      if (max < 1) { await M.say("You don't have enough money."); continue; }
      const n = await M.qty(max, { price: it.price, under: money });
      if (!n) continue;
      if (!(await M.yesno(it.name + ", and you want " + n + ". That'll be ₵" + (it.price * n).toLocaleString("en-US") + ". Okay?"))) continue;
      G.money -= it.price * n; M.addItem(it.id, n); M.sfx && M.sfx("buy");
      await M.say("Here you go! Thank you!");
      if (it.id === "callball" && n >= 10) { M.addItem("greatcall", 1); await M.say("Since you bought 10 Call Balls, here's a free Great Call!"); }
    }
  }
  async function sell() {
    const G = M.G;
    for (;;) {
      const list = Object.keys(G.bag).filter(id => D.ITEMS[id] && D.ITEMS[id].pocket !== "key" && D.ITEMS[id].pocket !== "disc");
      const price = id => D.ITEMS[id].fx.sell || Math.floor((D.ITEMS[id].price || 0) / 2);
      const k = await M.menu(list.map(id => ({ t: D.ITEMS[id].name + " ×" + G.bag[id], r: "₵" + price(id) })).concat([{ t: "CANCEL" }]), { x: 60, y: 4, w: 176, rows: 7 });
      if (k < 0 || k >= list.length) return;
      const id = list[k], p = price(id);
      if (!p) { await M.say("I can't buy that, sorry!"); continue; }
      const n = await M.qty(G.bag[id], { price: p }); if (!n) continue;
      if (!(await M.yesno("I can pay ₵" + (p * n).toLocaleString("en-US") + ". Okay?"))) continue;
      M.removeItem(id, n); G.money += p * n; M.sfx && M.sfx("buy"); await M.say("Turned over the " + D.ITEMS[id].name + " and got ₵" + (p * n).toLocaleString("en-US") + ".");
    }
  }

  /* ---------------- options ---------------- */
  // the three volumes (for this device: audio.js) and what each one covers
  const VOLS = [["MUSIC", "music", "The game's music. Saved on this device."], ["RADIO", "radio", "The BAC Radio and songs from speakers."], ["SOUND", "sfx", "Sound effects and voice lines."]];
  M.optionsMenu = async function () {
    const G = M.G, o = G.opts;
    let i = 0;
    await M.push({
      update(I) {
        const rows = 10;
        if (I.hitR("up")) i = (i + rows - 1) % rows; if (I.hitR("down")) i = (i + 1) % rows;
        const d = I.hitR("left") ? -1 : I.hitR("right") ? 1 : 0;
        if (d) {
          if (i === 0) o.text = (o.text + d + 4) % 4;
          if (i === 1) o.anim = o.anim ? 0 : 1;
          if (i >= 2 && i <= 4) { const k = VOLS[i - 2][1]; if (M.setVol) M.setVol(k, M.vol(k) + d); }   // the volumes: for this device (audio.js)
          if (i === 5) o.vo = o.vo === 0 ? 1 : 0;
          if (i === 6) o.amb = o.amb === 0 ? 1 : 0;
          if (i === 7) o.frame = ((o.frame || 0) + d + M.FRAMES.length) % M.FRAMES.length;
          M.sfx && M.sfx(i === 4 ? "select" : "move");
        }
        if (I.hit("a") && i === 8 && M.showControls) { M.sfx && M.sfx("select"); M.showControls(); return; }
        if (I.hit("b") || I.hit("start") || (I.hit("a") && i === 9)) { M.save && G.name && M.save(true); M.finish(this); }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#3a6a8a");
        M.box(4, 4, 232, 20); M.text("OPTIONS", 14, 10);
        M.box(4, 26, 232, 130);
        const vol = k => { const v = M.vol ? M.vol(k) : 10; return v ? "|".repeat(Math.ceil(v / 2)).padEnd(10, ".") + " " + v * 5 + "%" : "OFF"; };
        const rows = [["TEXT SPEED", ["SLOW", "MID", "FAST", "INSTANT"][o.text]], ["BATTLE SCENE", o.anim ? "ON" : "OFF"]].concat(VOLS.map(([label, k]) => [label, vol(k)]),
          [["VOICE LINES", o.vo === 0 ? "OFF" : "ON"], ["RADIO MOMENTS", o.amb === 0 ? "OFF" : "ON"], ["FRAME", M.FRAMES[o.frame || 0].name], ["CONTROLS", "SHOW"], ["DONE", ""]]);
        rows.forEach(([a, b], k) => { const y = 31 + k * 11; M.text(a, 22, y); M.rtext(b, 226, y, k === i ? "#e04848" : M.TEXT); if (k === i) M.cursor(12, y); });
        M.text(i >= 2 && i <= 4 ? VOLS[i - 2][2] : i === 6 ? "Some places play songs by themselves." : "Z = A   X = B   Enter = START", 12, 147, "#6080a0", null);
      },
    });
  };

  /* ---------------- badges: a 16x16 pixel-art design for each Gym (drawn once, then kept) ----------------
     GG (Beaglez: a gold medal), Lake (Mantatuber: a manta over the waves), Crown (Blocks), Clapper (Timer: a film clapperboard),
     AFK (Allan: a sleepy ghost), Alien (BrandonMP611: a flying saucer), Cobble (Jaxosaurus: cobblestones), King (BryceTheKing: a king piece) */
  const BADGES = [["GG Badge", "#e8b040"], ["Lake Badge", "#4890e0"], ["Crown Badge", "#d058b8"], ["Clapper Badge", "#f0d040"], ["AFK Badge", "#7a68b8"], ["Alien Badge", "#78e078"], ["Cobble Badge", "#a8a8b8"], ["King Badge", "#e05040"]];
  const BADGE_ART = [
    [["................", ".....kkkkkk.....", "...kkllllllkk...", "..kklwwlllmmkk..", "..klwllllmmmmk..", ".klleeemmeeemmk.", ".klehhhmehhhmmk.", ".kleleememeemdk.", ".klemhememheddk.", ".kmheeemheeeddk.", ".kmmhhhmmhhhddk.", "..kmmmmmdddddk..", "..kkmmddddddkk..", "...kkddddddkk...", ".....kkkkkk.....", "................"], { k: "#3a2400", l: "#ffe27a", m: "#f0b830", d: "#c07818", e: "#7a4a08", h: "#fff0b0", w: "#ffffff" }],
    [["................", ".....kkkkkk.....", "...kklmmmmmkk...", "..kkwmmmmmmwkk..", "..kwwdwwwwdwwk..", ".kmmwwwwwwwwmmk.", ".kmmmmwwwwmmmmk.", ".kmmmmmwwmmmmdk.", ".kmmmmmmmmmmddk.", ".kmllmmllmdlldk.", ".klmmllmmllddlk.", "..kmmmmmdddddk..", "..kllmdllddllk..", "..lkkllddllkkl..", ".....kkkkkk.....", "................"], { k: "#102a58", l: "#a8d8ff", m: "#4890e0", d: "#2858a8", w: "#f0faff" }],
    [["................", "................", "................", ".gw....gw....gw.", ".kgk..kggk..kgk.", ".kmk..kmmk..kmk.", ".kmmkkmmmmkkmmk.", ".kmlmmmmmmmmlmk.", ".kmllmmlmmmllmk.", ".kmmmmmmmmmmmmk.", ".kkkkkkkkkkkkkk.", ".kgggggggggggdk.", ".kgpgggpgggpgdk.", ".kgggggggggggdk.", ".kkkkkkkkkkkkkk.", "................"], { k: "#4a1040", m: "#d058b8", l: "#f8a8e8", g: "#f0c040", d: "#b88018", w: "#ffffff", p: "#ff70c8" }],
    [["................", ".kk.............", ".kwkk...........", ".kwwkwkk........", "..kkwwkwwkk.....", "...kkkkwwkwwkk..", ".......kkkkwwkk.", ".kkkkkkkkkkkkkk.", ".kwwkkwwkkwwkkk.", ".kkkkkkkkkkkkkk.", ".kmmmmmmmmmmmmk.", ".kmllllmmllllmk.", ".kmmmmmmmmmmmdk.", ".kmllmmlllmmmdk.", ".kddddddddddddk.", ".kkkkkkkkkkkkkk."], { k: "#282018", w: "#f8f0c0", y: "#f0d040", m: "#f0d040", l: "#fff8c0", d: "#b89818" }],
    [["...........wwww.", ".............w..", "....kkkk....w...", "..kkllllkk.wwww.", ".kllllllllk.....", ".klmmmmmmllk....", "kllmkkmmkkmlk...", "klmmmmmmmmmmk...", "klmmmmmmmmmmdk..", "kmmmmmkkmmmmdk..", "kmmmmmmmmmmmddk.", "kmmmmmmmmmmmmdk.", "kmmdmmmmdmmmddk.", "kmdkdmmmdkdmdk..", "kdk.kdmdk.kdk...", ".k...kkk...k...."], { k: "#20103a", l: "#e0d0ff", m: "#a890e0", d: "#6a50a8", w: "#ffffff" }],
    [["................", ".....kkkkkk.....", "....kccwcccck...", "...kcwggggccck..", "...kccgkgkcck...", "...kccggggccck..", "..kkkkkkkkkkkkk.", ".kllllllllllllk.", "kmmmmmmmmmmmmmdk", "kmymmmymmmymmmdk", ".kddddddddddddk.", "..kkkkkkkkkkkk..", "....y..y...y....", "...y..y...y.....", "................", "................"], { k: "#103818", c: "#b8f0f8", w: "#ffffff", g: "#58c858", l: "#b8f8a8", m: "#78e078", d: "#38a048", y: "#f8f070" }],
    [["................", "...kkkkkkkkkk...", "...kmmmmlllmk...", "..kmlllmssdmmk..", "..kmssdmmmmllk..", ".kmmmmllllmsdmk.", ".klllmssssmmmmk.", ".ksssmsssdmlllk.", ".kssdmmmmmmssdk.", ".kmmmmmlllmmmmk.", ".kmlllmsssmllmk.", "..kssdmssdmsdk..", "..kmmmmmmmmmmk..", "...kmldmmldmk...", "...kkkkkkkkkk...", "................"], { k: "#202028", m: "#5a5a68", s: "#a8a8b8", l: "#d8d8e4", d: "#7a7a88" }],
    [[".......gg.......", "......kggk......", "......gggg......", ".......gg.......", ".....kkkkkk.....", "....krrlrrrk....", "....krlrrrrk....", ".....krrrrk.....", "....kggggggk....", ".....krrrrk.....", ".....krlrrk.....", "....krrrrrdk....", "...krrlrrrrdk...", "..kggggggggggk..", "..kgwgggggggdk..", "..kkkkkkkkkkkk.."], { k: "#3a0808", r: "#e05040", l: "#ffa088", d: "#a02820", g: "#f0c040", w: "#ffffff" }],
  ];
  M.BADGES = BADGES;
  const badgeC = k => M.getc("badge" + k, () => ART.fromRows(BADGE_ART[k][0], BADGE_ART[k][1], 16));
  let glint = null;
  // s = size (1 = 16 px). Every few seconds a glint sweeps across it (each badge at its own moment)
  M.badgeIcon = function (k, x, y, s) {
    if (!BADGE_ART[k]) return;
    const ctx = M.ctx(), img = badgeC(k), w = 16 * (s || 1);
    ctx.drawImage(img, x, y, w, w);
    const t = ((Date.now() / 1000) + k * 0.4) % 3.4;
    if (t > 0.45) return;
    if (!glint) { glint = document.createElement("canvas"); glint.width = glint.height = 16; }
    const g = glint.getContext("2d"), p = -6 + t / 0.45 * 28;
    g.clearRect(0, 0, 16, 16); g.globalCompositeOperation = "source-over"; g.drawImage(img, 0, 0);
    g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(255,255,255,.75)";
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p + 3, 0); g.lineTo(p - 13, 16); g.lineTo(p - 16, 16); g.closePath(); g.fill();
    g.globalCompositeOperation = "source-over";
    ctx.drawImage(glint, x, y, w, w);
  };
  // the moment you win one: the badge spins in big while the message shows
  M.badgeShow = function (k) {
    let t = 0;
    const L = { invisible: false, passthrough: true, update() {}, _res() {},
      draw() {
        t++;
        const f = Math.min(1, t / 18), sc = 3 * (f < 1 ? 0.4 + 0.6 * (1 - Math.pow(1 - f, 3)) + Math.sin(f * Math.PI) * 0.25 : 1), w = Math.round(16 * sc), x = 120 - w / 2, y = 52 - w / 2;
        const ctx = M.ctx();
        ctx.fillStyle = "rgba(8,12,28," + (0.5 * f).toFixed(3) + ")"; ctx.fillRect(0, 0, 240, 160);   // the room dims
        for (let r = 0; r < 12; r++) {   // rays behind it
          const a = r * Math.PI / 6 + t * 0.02;
          ctx.fillStyle = r % 2 ? "rgba(255,240,160,.35)" : "rgba(255,255,255,.25)";
          ctx.beginPath(); ctx.moveTo(120, 52); ctx.lineTo(120 + Math.cos(a) * 70, 52 + Math.sin(a) * 70); ctx.lineTo(120 + Math.cos(a + 0.22) * 70, 52 + Math.sin(a + 0.22) * 70); ctx.closePath(); ctx.fill();
        }
        M.badgeIcon(k, Math.round(x), Math.round(y), w / 16);
        if (t > 18 && t % 40 < 20) { ctx.fillStyle = "#ffffff"; const sx = 120 + w / 2 - 4, sy = 52 - w / 2 + 2; ctx.fillRect(sx, sy - 2, 1, 5); ctx.fillRect(sx - 2, sy, 5, 1); }   // a twinkle
      } };
    M.layers.push(L);
    return () => { const i = M.layers.indexOf(L); if (i >= 0) M.layers.splice(i, 1); };
  };
})();
