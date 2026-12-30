/* ==========================================================================
   mon/nuzlocke.js  |  BACemon: Nuzlocke runs
   --------------------------------------------------------------------------
   A Nuzlocke is a save file with extra rules, kept in G.nuz. Always on:
     - one catch per area: only the first wild BACemon you meet in each area (a map's name) can be caught,
       even if it gets away or you knock it out. One you already have doesn't count (its evolution line is in your BACedex, or
       in a Soul Link your partner's): keep looking. If nothing you can find there is new, there's no catch there (so nobody gets stuck)
     - a BACemon that faints is gone for good: it goes to the graveyard (G.nuz.grave)
     - if your whole team faints, the run is over
   Picked when the run starts and locked after that (G.nuz.rules): nicknames, and the hardcore ones. Every one of them makes the run
   harder or changes nothing: no clauses that let you catch more (no golden clause).
   The goal: the run's own 100%, its page on the Trainer Card (DATA.runCard): everything but the BACedex, while the run is going, minus
   what a run can't always do (quests and discs that need particular BACemon caught, and the BACoffs Cup), so it can't get stuck. Reaching 8 badges and the Champion along the way are kept (G.nuz.marks)
   for the stamps and the Fastest boards. END RUN on RUN stops a run whenever you like; the card keeps how far it got (G.nuz.card).
   Free, as in most Nuzlockes: your first pick, gifts, and the very first battle with Bagel (you only have one BACemon then).
   Once the run is won or over the rules are off, and any fallen BACemon come back to the PC (the record stays).
   battlescene.js, menus.js and game.js call the M.nuz* functions; the server reads G.nuz from cloud saves for the
   Nuzlocke leaderboards and stamps (server/src/mon.js).
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, B = BATTLE, D = DATA;
  const RULES = [
    ["nick", "NICKNAMES", 1, "Name every BACemon you get, your first pick and gifts too: a Nuzlocke tradition. Off: naming is up to you."],
    ["caps", "LEVEL CAPS", 0, "Hardcore: no leveling past the strongest BACemon of the next leader you have to beat. RUN shows the cap."],
    ["noitems", "NO ITEMS IN BATTLE", 0, "Hardcore: in battle, the only thing you can use from the bag is a ball. Heal between battles instead."],
  ];
  // the level cap: the strongest BACemon of the next leader you have to beat. The Elite Four and the Champion come one after another,
  // so theirs is the Champion's. The post-game can go in any order, so after that it's the strongest one there (Bagel's, in the rematch).
  const CAPS = [13, 21, 27, 32, 37, 43, 48, 56], CAP_LEAGUE = 65, CAP_POST = 78;
  M.NUZ_RULES = RULES;

  const nz = () => M.G && M.G.nuz;
  M.nuzOn = () => { const n = nz(); return !!(n && !n.over && !n.won); };
  M.nuzRule = k => M.nuzOn() && !!nz().rules[k];
  const badges = G => new Set((G.badges || []).filter(b => Number.isInteger(b) && b >= 0 && b < 8)).size;
  M.nuzCap = () => {
    if (!M.nuzRule("caps")) return 0;
    const G = M.G, b = badges(G);
    return b < 8 ? CAPS[b] : !(G.flags && G.flags.champion) ? CAP_LEAGUE : CAP_POST;
  };
  // the three that are always on, in every run: the game never reads a setting for them, so nothing can turn them off.
  // They're listed (with what they do) on the rules screen, RUN → RULES and a friend's Soul Link invite.
  const ALWAYS = [
    ["ONE CATCH PER AREA", "Always on: only the first wild BACemon you meet in each area, even if it runs or faints. One you already have doesn't count: keep looking."],
    ["FAINTED = GONE", "Always on: a BACemon that faints is gone for good. It goes to the GRAVEYARD (RUN on the START menu). Nothing brings it back."],
    ["TEAM WIPE = RUN OVER", "Always on: if your whole team faints, the run is over. In a Soul Link, it's over for both of you."],
  ];
  // and in a Soul Link (mon/soullink.js)
  const SOUL_ALWAYS = ["PAIRS AND TEAMS", "Always on: the two from one area are a pair and fall together. Only pairs can be on a team (no gifts), and your teams match."];
  const alwaysFor = soul => (soul ? ALWAYS.concat([SOUL_ALWAYS]) : ALWAYS);
  // the run's page on the Trainer Card (DATA.runCard): your own 100%
  M.nuzCard = g => { try { return D.runCard(g || M.G); } catch (e) { return null; } };
  // the run's %: your own card's, or in a Soul Link the two of you averaged (DATA.soulPct), so it's the same in both games
  M.nuzRunPct = g => {
    g = g || M.G; const n = g && g.nuz, c = M.nuzCard(g); if (!c) return 0;
    if (!n || n.mode !== "soul" || !n.link) return c.pct;
    if (n.won) return 100;
    const t = (M.nuzSoulTheirs && M.nuzSoulTheirs(g)) || {};
    return D.soulPct(c, { got: t.got | 0, full: !!t.full });
  };
  const kindName = n => (n.mode === "soul" ? "Soul Link" : "Nuzlocke");
  const areaName = () => { const m = M.curMap(); return (m && m.def && m.def.name) || "this area"; };
  const nm = m => B.name(m);

  /* ---------- a new run: the rules screen (NEW GAME → NUZLOCKE). Returns the new G.nuz, or null to go back ---------- */
  M.nuzSetup = async function (o) {
    o = o || {};
    if (!o.quiet) {
      await M.say("A Nuzlocke is a tougher way to play. Three rules are always on.");
      await M.say("One: you can only catch the first wild BACemon you meet in each area. One you already have (a whole evolution line counts) doesn't count, so keep looking.");
      await M.say("Two: a BACemon that faints is gone for good. Three: if your whole team faints, the run is over.");
      await M.say("The goal is the run's own 100% on your Trainer Card: everything but the BACedex. Badges, the Champion, discs, side quests and the post-game.");
      await M.say("Pick the rest. Once the run starts, they're locked in.");
    }
    const pick = o.pick || { rules: Object.fromEntries(RULES.map(r => [r[0], r[2]])) };
    // the three main rules are always on (they're on the screen so you can read them, but they can't be turned off), then the ones you pick, then START
    const AL = alwaysFor(o.mode === "soul"), fixed = AL.length, rows = fixed + RULES.length + 1;
    const r = await M.push({
      i: rows - 1,
      update(I) {
        if (I.hitR("up")) { this.i = (this.i + rows - 1) % rows; M.sfx && M.sfx("move"); }
        if (I.hitR("down")) { this.i = (this.i + 1) % rows; M.sfx && M.sfx("move"); }
        const flip = I.hit("left") || I.hit("right") || I.hit("a");
        if (this.i < fixed && flip) M.sfx && M.sfx("back");   // always on: nothing to change
        else if (this.i < rows - 1 && flip) { const k = RULES[this.i - fixed][0]; pick.rules[k] = pick.rules[k] ? 0 : 1; M.sfx && M.sfx("move"); }
        else if (this.i === rows - 1 && I.hit("a")) { M.sfx && M.sfx("select"); M.finish(this, 1); }
        if (I.hit("b")) { M.sfx && M.sfx("back"); M.finish(this, 0); }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#2a1838"); M.rect(0, 0, 240, 16, "#4a2a60");
        M.text(o.title || "NUZLOCKE RULES", 6, 4, "#ffffff", "#200c30"); M.rtext("LOCKED AT START", 234, 4, "#d8b8f0", "#200c30");
        M.box(4, 18, 232, 97, { fill: "#f8f8f8" });
        const y0 = 25, line = (k, label, val, col) => { const y = y0 + k * 12; M.text(label, 18, y, k < fixed ? "#5a4a6a" : undefined); M.rtext(val, 226, y, col); if (this.i === k) M.cursor(9, y); };
        AL.forEach(([label], j) => line(j, label, "ALWAYS", "#6a3a9a"));
        RULES.forEach(([k, label], j) => line(fixed + j, label, pick.rules[k] ? "ON" : "OFF", pick.rules[k] ? "#308030" : "#a03030"));
        line(rows - 1, "START THE RUN", "", undefined);
        M.box(4, 117, 232, 41, { fill: "#fbf6ea" });
        const d = this.i < fixed ? AL[this.i][1] : this.i < rows - 1 ? RULES[this.i - fixed][3] : "Move up to a rule to see what it does. The goal: 100% on your Trainer Card's run page. RUN on the START menu can end the run.";
        M.wrap(d, 218).slice(0, 3).forEach((ln, j) => M.text(ln, 12, 121 + j * 11, "#5a4a3a"));
      },
    });
    if (!r) return null;
    if (!(await M.yesno("Ready? These rules can't be changed once the run starts.", { no: true }))) return M.nuzSetup(Object.assign({}, o, { quiet: true, pick }));
    return { v: 2, mode: o.mode || "solo", rules: pick.rules, start: Date.now(), areas: {}, grave: [], deaths: 0, marks: {}, over: null, won: null };
  };

  /* ---------- wild battles: can this one be caught? (battlescene.js S.wild) ---------- */
  M.nuzWild = function (foe, o) {
    if (!M.nuzOn() || o.host || o.canCatch === false) return null;
    const n = nz(), area = areaName(), had = n.areas[area];
    if (had) return { can: false, area, why: had.skip ? "There's no catch for you in " + area + " this run." : "You've already had your one catch in " + area + "." };
    if (M.nuzSoul) { const s = M.nuzSoul(foe, area, o); if (s) return s; }   // Soul Link: your partner's BACemon (mon/soullink.js)
    // one you already have (anything in your BACedex: a whole evolution line counts as one) doesn't count: keep looking. If nothing else
    // here is new to you (or your Soul Link partner), there's no catch for you here, so a run never gets stuck.
    const fam = D.familyOf(foe.id);
    if (ownFams().has(fam)) {
      const what = "You already have " + (M.G.dex.caught[foe.id] ? "a " + D.SPECIES[foe.id].name : "one from the " + D.SPECIES[fam].name + " line");
      if (!M.nuzAnyLeft(foe.id)) return { can: false, skip: true, first: true, area, why: what + ", and nothing else here is new to you, so there's no catch for you in " + area + ".", note: what + ". Nothing else here is new, so there's no catch for you in " + area + "." };
      return { can: false, dupe: true, first: false, area, why: what + ", so this one doesn't count. Keep looking in " + area + "!", note: what + ", so it doesn't count. Your catch in " + area + " is still open." };
    }
    return { can: true, first: true, area, note: "This is your one chance to catch a BACemon in " + area + "!" };
  };
  // the evolution lines in your BACedex (everything you've caught or been given this run), and in a Soul Link your partner's too
  const famsOf = ids => new Set(ids.filter(id => D.SPECIES[id]).map(id => D.familyOf(id)));
  const ownFams = () => famsOf(Object.keys((M.G && M.G.dex && M.G.dex.caught) || {}));
  M.nuzHave = () => { const f = ownFams(), t = M.nuzSoulFams && M.nuzSoulFams(); if (t) t.forEach(x => f.add(x)); return f; };
  // could you still catch something here: a line neither of you has (other than but's), in a table you can reach right now
  // (grass and caves always; the water needs the Shark Onesie or a rod, fishing a rod, cracked rocks the Pickaxe)
  // (an area is a map's name, and a few places are more than one map: all of them count)
  M.nuzAnyLeft = function (but) {
    const here = M.curMap(), def = here && here.def; if (!def) return false;
    const defs = Object.values(M.MAPS || {}).filter(d => d && d.wild && d.name === def.name); if (def.wild && !defs.includes(def)) defs.push(def);
    const have = M.nuzHave(); if (but) have.add(D.familyOf(but));
    const reach = (k, w) => k === "water" ? M.has("onesie") || (!w.fish && M.has("rod")) : k === "fish" ? M.has("rod") : k === "rock" ? M.has("pickaxe") : true;
    return defs.some(d => Object.entries(d.wild).some(([k, t]) => t && Array.isArray(t.mons) && reach(k, d.wild) && t.mons.some(x => D.SPECIES[x[0]] && !have.has(D.familyOf(x[0])))));
  };
  // after a wild battle: the first one in an area uses it up, caught or not
  M.nuzEndWild = function (o, result) {
    const z = o.nuz, n = nz(); if (!z || !n || !z.first || n.areas[z.area] || !M.nuzOn()) return;
    const foe = o.foe[0];
    // a Soul Link: your partner caught one of these while you were battling it, so this area's catch is still open
    if (result !== "caught" && !z.skip && M.nuzSoulKeepLooking && M.nuzSoulKeepLooking(foe)) return;
    n.areas[z.area] = z.skip ? { id: null, got: 0, at: Date.now(), skip: 1 } : { id: foe.id, got: result === "caught" ? 1 : 0, at: Date.now() };
    if (M.nuzSoulArea) M.nuzSoulArea(z.area, n.areas[z.area], o.nuzMon, z.one || !o.random);   // a Soul Link run: the pair (mon/soullink.js)
  };
  // the first battle with Bagel costs nothing: there's only your first BACemon then (every other battle counts, even ones the story lets you lose)
  const free = o => !!(o.trainer && o.trainer.id === "rival1");
  // after any battle: every BACemon that fainted goes to the graveyard (returned so the game can say so)
  M.nuzAfter = function (o, result) {
    if (!M.nuzOn() || o.pvp || free(o)) return [];
    const G = M.G, n = nz(), lost = G.party.filter(m => m.hp <= 0);
    for (const m of lost) {
      G.party.splice(G.party.indexOf(m), 1);
      delete m._fainted;
      n.grave.push({ m, at: Date.now(), ms: G.ms || 0, where: m._link ? m.nuzArea || areaName() : areaName(), by: m._link ? "Soul Link" : o.trainer ? o.trainer.name : o.foe && o.foe[0] ? D.SPECIES[o.foe[0].id].name : "" });
      n.deaths++;
      if (M.nuzSoulDeath) M.nuzSoulDeath(m);
    }
    void result;
    return lost;
  };
  M.nuzMourn = async function (lost) {
    for (const m of lost || []) { if (m._link) { delete m._link; continue; } await M.say(nm(m) + " is gone for good. Rest easy, " + nm(m) + "."); }   // (a Soul Link fall was told already)
  };

  /* ---------- the end of a run ---------- */
  // the fallen come back to the PC (the record of who fell, where and to whom stays)
  const release = M.nuzRelease = function () {
    const G = M.G, n = nz();
    n.grave = n.grave.map(g => {
      if (!g.m) return g;
      const m = g.m; m.hp = 1; m.st = null; delete m._link; delete m._fainted;
      if (G.party.length < 6) G.party.push(m); else pcAdd(m);
      return { id: m.id, nick: m.nick || "", lv: m.lv, gold: !!m.gold, at: g.at, ms: g.ms, where: g.where, by: g.by, area: m.nuzArea || "" };
    });
  };
  function pcAdd(m) {   // straight into the first box with room (no BACedex entry: it was caught already)
    const G = M.G;
    for (let k = 0; k < G.boxes.length; k++) { const b = (G.box + k) % G.boxes.length; if (G.boxes[b].length < 30) { G.boxes[b].push(m); return; } }
    G.boxes.push([m]);
  }
  // the end of a run: what its Trainer Card page had right then (G.nuz.card), then over (why: wipe, partner, quit, retired) or won
  M.nuzEnd = function (why) {
    const n = nz(), G = M.G; if (!M.nuzOn()) return false;
    const c = M.nuzCard(G), pct = why === "won" ? 100 : M.nuzRunPct(G); n.card = c ? c.keys : {};
    const rec = { at: Date.now(), ms: G.ms || 0, deaths: n.deaths, pct };
    if (why === "won") n.won = rec; else n.over = Object.assign(rec, { why, badges: badges(G) });
    release();
    return true;
  };
  // the whole team fainted: the run is over (battlescene.js, before the usual blackout)
  M.nuzWipe = function (o) {
    if (!M.nuzOn() || (o && free(o))) return false;
    M.nuzEnd("wipe");
    if (M.nuzSoulOver) M.nuzSoulOver("wipe");
    return true;
  };
  M.nuzOverSay = async function () { await M.nuzGameOver(); };

  /* ---------- GAME OVER: a run that's lost (your team was wiped out; in a Soul Link, your partner's was, or they ended it, or no
     pair is left to battle with). It comes up right away, over whatever's going on: a battle steps aside for it (battlescene.js asks
     M.nuzOverNow) and ends once you're back. TRY AGAIN and NEW RULES start a new run in this file, KEEP PLAYING carries on with this
     game as a normal one (the rules are off and the fallen are back), TITLE SCREEN goes back to the title. A new run starts on a fresh
     page (game.js: M.nextRun), so nothing that was going on can get in its way. ---------- */
  let overOpen = false, overBattle = false;
  M.nuzOverNow = () => overBattle;
  M.nuzGameOverOpen = () => overOpen;
  M.nuzOverDone = () => { overBattle = false; };
  M.nuzGameOver = async function (why, o) {
    const n = nz(); o = o || {};
    if (!n || !n.over || n.overSaid || overOpen) return null;
    overOpen = true; n.overSaid = 1; M.save(true);
    if (!o.after && M.scene === M.battleScene) overBattle = true;
    const G = M.G, soul = n.mode === "soul" && !!(n.link || n.linkGone), L = n.link || n.linkGone || {};
    const t = soul ? (M.nuzSoulTheirs && M.nuzSoulTheirs(G)) || L.theirs || {} : {};
    const pn = String(t.name || L.name || "Your partner").replace(/[^\x20-\x7E]/g, "").slice(0, 16) || "Your partner";
    const pw = n.over.partner, head = n.over.why === "partner" ? (pw === "quit" ? pn + " ended your Soul Link run." : pn + "'s team was wiped out, so your Soul Link run is over too.")
      : n.over.none ? "None of your BACemon has a partner left to battle with." : "Your whole team fainted.";
    const fallen = n.grave.map(graveRow).concat(soul ? (t.grave || []).filter(a => Array.isArray(a) && D.SPECIES[a[0]]).map(graveIn) : []).sort((x, y) => y.at - x.at);
    const facts = (soul ? "SOUL LINK" : "NUZLOCKE") + "   " + (n.over.pct | 0) + "%   " + (n.over.badges | 0) + " badge" + ((n.over.badges | 0) === 1 ? "" : "s") + "   " + M.playTime(n.over.ms) + "   " + (soul ? fallen.length : n.deaths) + " fell";
    // the newest fallen, yours and in a Soul Link your partner's too (the GRAVEYARD has every one, in pairs)
    const shown = fallen.slice(0, 6);
    let f = 0;
    const under = () => {
      f++;
      const c = M.ctx();
      M.rect(0, 0, 240, 160, "#160f24");
      for (let i = 0; i < 18; i++) { const sx = (i * 53 + 17) % 236, sy = (i * 29 + 5) % 52; if ((f >> 4) % 7 !== i % 7) M.rect(sx, sy, 1, 1, "#7a6aa0"); }
      c.save(); c.scale(2, 2); M.ctext("GAME OVER", 60, 3, "#f0e4ff", "#5a2a7a"); c.restore();
      M.wrap(head, 228).slice(0, 2).forEach((ln, j) => M.ctext(ln, 120, 25 + j * 11, "#e8dcf8", "#140c20"));
      M.ctext(facts, 120, 48, "#b8a8d8", "#140c20");
      M.rect(4, 60, 118, 96, "#1e1530"); M.rect(4, 60, 118, 1, "#3a2c56");
      if (!shown.length) M.ctext("Nobody fell.", 63, 100, "#8a80a0", "#140c20");
      shown.forEach((r, k) => {
        const x = 8 + (k % 3) * 38, y = 64 + Math.floor(k / 3) * 46, im = M.monC(r.id, { gold: r.gold, size: 24 }), bob = Math.round(Math.sin(f / 20 + k) * 1.5);
        c.globalAlpha = 0.8; c.drawImage(im, x + 1, y - 2 + bob); c.globalAlpha = 1;
        graveStone(x, y + 18);
        M.ctext(fit(r.nick || (D.SPECIES[r.id] ? D.SPECIES[r.id].name : "?"), 36), x + 13, y + 37, "#ece4f8", "#140c20");
      });
      if (fallen.length > shown.length) M.rtext("+" + (fallen.length - shown.length) + " more", 120, 148, "#8a80a0", "#140c20");
    };
    const items = ["TRY AGAIN", "NEW RULES", "GRAVEYARD", "KEEP PLAYING", "TITLE SCREEN"];
    let out = "keep";
    try {
      for (;;) {
        const k = await M.menu(items, { x: 128, y: 64, w: 108, i: 0, cancel: false, under });
        const pick = items[k];
        if (pick === "GRAVEYARD") { await M.nuzGraveyard(); continue; }
        if (pick === "TRY AGAIN") {
          if (!(await M.yesno("Start a new " + kindName(n) + " run in this file with the same rules" + (soul ? ", with " + pn : "") + "? This game is replaced by it."))) continue;
          let fresh = { v: 2, mode: "solo", rules: Object.assign({}, n.rules), start: Date.now(), areas: {}, grave: [], deaths: 0, marks: {}, over: null, won: null };
          if (soul) { fresh = M.nuzSoulRetry ? await M.nuzSoulRetry(n) : null; if (!fresh) continue; }
          out = "retry"; M.nextRun({ act: "retry", nuz: fresh }); return out;
        }
        if (pick === "NEW RULES") {
          if (!(await M.yesno("Pick new rules for a new " + kindName(n) + " run in this file" + (soul ? " (" + pn + " gets the invite)" : "") + "? This game is replaced once it starts."))) continue;
          out = "rules"; M.nextRun({ act: "rules", mode: soul ? "soul" : "solo", with: L.with, name: L.name }); return out;
        }
        if (pick === "TITLE SCREEN") { out = "title"; M.nextRun({ act: "title" }); return out; }
        await M.say("The rules are off, and your fallen BACemon are back. This file carries on as a normal game, and your Trainer Card keeps how far the run got.");
        return out;
      }
    } finally {
      overOpen = false; if (out !== "keep" || M.scene !== M.battleScene) overBattle = false;
      M.save(true);
    }
  };
  // TRY AGAIN: a brand new run with the same rules, in this save file (a Soul Link invites the same friend again, or joins their new invite).
  // Offered when a run ends, and on RUN. The new game starts as soon as you're free (game.js)
  M.nuzTryAgain = async function () {
    const n = nz(); if (!n || M.nuzOn() || n.won) return false;
    const soul = n.mode === "soul" && n.link, who = soul ? (M.nuzSoulTheirs && M.nuzSoulTheirs(M.G) || {}).name || "your partner" : "";
    if (!(await M.yesno("Try again? A brand new " + kindName(n) + " run with the same rules" + (soul ? ", with " + who : "") + ".", { no: true }))) return false;
    if (!(await M.yesno("It starts over in this save file, and this game is deleted for good. Your run stays on the leaderboards. Start over?", { no: true }))) return false;
    let fresh = { v: 2, mode: "solo", rules: Object.assign({}, n.rules), start: Date.now(), areas: {}, grave: [], deaths: 0, marks: {}, over: null, won: null };
    if (soul) { fresh = M.nuzSoulRetry ? await M.nuzSoulRetry(n) : null; if (!fresh) return false; }
    M.restartRun(fresh);
    return true;
  };
  // milestones on the way, while the run is going (the stamps and the Fastest boards): all 8 badges, and the Champion
  function marks() {
    const n = nz(); if (!M.nuzOn()) return;
    const G = M.G, mk = n.marks || (n.marks = {});
    if (!mk.b8 && badges(G) >= 8) mk.b8 = { at: Date.now(), ms: G.ms || 0, deaths: n.deaths };
    if (!mk.champ && G.flags && G.flags.champion) mk.champ = { at: Date.now(), ms: G.ms || 0, deaths: n.deaths };
  }
  // the goal: the run's Trainer Card page at 100% (checked whenever the game saves, and whenever you're free). A Soul Link is won together.
  let toldFull = 0;
  M.nuzCheck = function () {
    const n = nz(); if (!M.nuzOn()) return;
    marks();
    const G = M.G, c = M.nuzCard(G); if (!c || !c.full || M.scene === M.battleScene) return;
    if (n.mode === "soul" && n.link && M.nuzSoulReady && !M.nuzSoulReady()) {
      if (Date.now() - toldFull > 600000) { toldFull = Date.now(); M.toast("🔗 Your Soul Link page is at 100%! A Soul Link is won together: you both win once " + (M.nuzSoulPartner() || { name: "your partner" }).name + " fills theirs.", { life: 420, col: "#6a3a9a" }); }
      return;
    }
    M.nuzEnd("won");
    if (M.nuzSoulWon) M.nuzSoulWon();
    M.toast("🏆 " + kindName(n) + " 100%! " + (n.deaths ? n.deaths + " lost along the way." : "Not a single BACemon lost!"), { life: 420, col: "#6a3a9a", sfx: "keyitem" });
  };
  // only when you're just walking around (no text box, menu or battle), so the rules never come off in the middle of something
  const freeNow = () => M.G && M.scene === M.overworld && !M.layers.some(L => !L.passthrough && !L.invisible) && !M.busy && !M.inputLocked;
  if (typeof document !== "undefined" && document.body) setInterval(() => { if (M.G && M.nuzOn()) { marks(); if (freeNow()) M.nuzCheck(); } }, 1000);

  /* ---------- the nicknames rule: gifts get a name too (asked as soon as you're free; catches and your first pick are named on the spot) ---------- */
  const toName = []; let naming = false;
  const add0 = M.addMon;
  M.addMon = function (m) {
    const r = add0.apply(this, arguments);
    if (m && !m.named && !m.nick && M.nuzRule("nick") && !(nz().mode === "soul" && !m.nuzArea)) toName.push(m);   // (a Soul Link's gifts have no partner, so they stay in the PC unnamed)
    return r;
  };
  if (typeof document !== "undefined" && document.body) setInterval(async () => {
    if (naming || !toName.length || !freeNow()) return;
    naming = true; M.busy++;
    try {
      while (toName.length) {
        const m = toName.shift(); if (m.nick || m.named || !M.nuzRule("nick")) continue;
        await M.say("Give your new " + D.SPECIES[m.id].name + " a name. It's part of the team now.");
        const nn = await M.nameEntry("Nickname?", 10, [D.SPECIES[m.id].name]);
        if (nn && nn !== D.SPECIES[m.id].name) m.nick = nn;
        m.named = 1;
      }
      M.save(true);
    } finally { M.busy--; naming = false; }
  }, 500);

  /* ---------- seeing the run: RUN on the START menu ---------- */
  function progress() {   // the next thing to do on the run's page: badges, the League, then whatever's left
    const G = M.G, f = G.flags || {}, b = badges(G), c = M.nuzCard(G);
    if (b < 8) return b + "/8 badges";
    if (!f.champion) return "Elite Four next";
    const r = [c.rows[4], c.rows[3], c.rows[2]].find(x => x[1] < x[2]);
    return r ? r[0] + " " + r[1] + "/" + r[2] : "All done!";
  }
  M.nuzStatus = g => {   // one line for the title screen's file box
    const n = g && g.nuz; if (!n) return "";
    const pct = M.nuzRunPct(g) + "%";
    return n.won ? "WON! 100%" : n.over ? "OVER AT " + pct : (n.mode === "soul" ? "SOUL LINK " : "NUZLOCKE ") + pct;
  };
  M.nuzMenu = async function () {
    const n = nz(); if (!n) return;
    const G = M.G, under = () => {
      M.rect(0, 0, 240, 160, "#2a1838"); M.rect(0, 0, 240, 16, "#4a2a60");
      M.text(n.mode === "soul" ? "SOUL LINK RUN" : "NUZLOCKE RUN", 6, 4, "#ffffff", "#200c30");
      M.rtext(n.won ? "WON!" : n.over ? "OVER" : "IN PROGRESS", 234, 4, n.won ? "#f8d860" : n.over ? "#f09090" : "#a8f0b0", "#200c30");
      M.box(4, 20, 150, 136, { fill: "#f8f8f8" });
      const c = M.nuzCard(G), areas = Object.keys(n.areas).length, caught = Object.values(n.areas).filter(a => a.got).length;
      const t = n.mode === "soul" && M.nuzSoulTheirs ? M.nuzSoulTheirs(G) : null;
      const rows = t ? [["Linked with", fit(t.name, 70)], ["Together", M.nuzRunPct(G) + "%"], ["Your card", c.pct + "%"], [fit(t.name, 56) + "'s card", t.status === "invite" && !t.got ? "not joined" : D.runCardOf(t.card, n.won).pct + "%"]]
        : [["Trainer Card", c.pct + "%"]];
      rows.push(["Next", n.won ? "Done!" : n.over ? "-" : progress()], ["Lost", String(n.deaths)], ["Areas used", areas + (areas ? " (" + caught + " caught)" : "")]);
      const cap = M.nuzCap(); if (cap) rows.push(["Level cap", "Lv " + cap]);
      if (n.won) rows.push(["Time", M.playTime(n.won.ms)]);
      rows.forEach(([a, b2], j) => { M.text(a, 12, 28 + j * 12); M.rtext(b2, 148, 28 + j * 12, j === (t ? 1 : 0) ? "#6a3a9a" : undefined); });
      const on = RULES.filter(rr => n.rules[rr[0]]).map(rr => rr[1]), ry = 28 + rows.length * 12 + 4;
      M.text("Rules:", 12, ry, "#6a3a9a");
      M.wrap(on.length ? on.join(", ") : "Just the three main ones", 134).slice(0, Math.max(1, Math.floor((150 - ry - 12) / 11) + 1)).forEach((ln, j) => M.text(ln, 12, ry + 12 + j * 11, "#5a4a6a"));
    };
    if (n.mode === "soul" && M.nuzSoulPoll) M.nuzSoulPoll();
    for (;;) {
      const on = M.nuzOn(), soulOn = n.mode === "soul" && n.link && on;
      const items = ["AREAS", "GRAVEYARD", "RULES"].concat(soulOn ? ["LINKED", "END LINK"] : on ? ["END RUN"] : n.won ? [] : ["TRY AGAIN"], ["BACK"]);
      const c = await M.menu(items, { x: 160, y: 20, w: 76, under }), k = items[c];
      if (k === "AREAS") await areaList();
      else if (k === "GRAVEYARD") await M.nuzGraveyard();
      else if (k === "RULES") await ruleList();
      else if (k === "LINKED") await scroller("LINKED PAIRS", M.nuzSoulLines(), "No pairs yet. Your first picks are the first pair.");
      else if (k === "END LINK") {
        if (!(await M.yesno("End this Soul Link run for both of you? It counts as a loss, and it can't be undone.", { no: true }))) continue;
        const q = await M.nuzSoulQuit();
        if (!q) { await M.say("Couldn't reach the BAC server. Try again in a moment."); continue; }
        if (q === "solo") { await M.say("Your Soul Link run couldn't be found, so this file carries on as a regular Nuzlocke."); return; }
        M.nuzEnd("quit"); n.overSaid = 1;
        await M.say("The Soul Link run is over at " + n.over.pct + "%. Your fallen BACemon are back, and you can keep playing this file as a normal game.");
        M.save(true); return;
      }
      else if (k === "TRY AGAIN") { if (await M.nuzTryAgain()) return "restart"; }
      else if (k === "END RUN") {
        const pct = M.nuzCard(G).pct;
        if (!(await M.yesno("End your Nuzlocke run at " + pct + "%? The rules come off for good, and it can't be undone.", { no: true }))) continue;
        M.nuzEnd("retired"); n.overSaid = 1;
        await M.say("Your Nuzlocke run is over at " + pct + "%. Your Trainer Card keeps how far it got.");
        await M.say("Your fallen BACemon are back, and you can keep playing this file as a normal game.");
        M.save(true); return;
      }
      else return;
    }
  };
  async function scroller(title, lines, empty) {
    await M.push({
      top: 0,
      update(I) {
        const max = Math.max(0, lines.length - 9);
        if (I.hitR("down")) this.top = Math.min(max, this.top + 1);
        if (I.hitR("up")) this.top = Math.max(0, this.top - 1);
        if (I.hit("a") || I.hit("b")) { M.sfx && M.sfx("back"); M.finish(this); }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#2a1838"); M.rect(0, 0, 240, 16, "#4a2a60"); M.text(title, 6, 4, "#ffffff", "#200c30");
        M.box(4, 20, 232, 136, { fill: "#f8f8f8" });
        if (!lines.length) M.wrap(empty, 210).forEach((ln, j) => M.text(ln, 14, 30 + j * 13, "#7a7a8a"));
        lines.slice(this.top, this.top + 9).forEach(([a, b2, col], j) => { M.text(a, 14, 28 + j * 14, col); if (b2) M.rtext(b2, 226, 28 + j * 14, col); });
        if (this.top > 0) M.text("↑", 222, 22, "#e04848", null);
        if (this.top + 9 < lines.length) M.text("↓", 222, 146, "#e04848", null);
      },
    });
  }
  function graveStone(x, y) {   // an arched headstone, 26 wide (the GRAVEYARD and GAME OVER)
    M.rect(x + 4, y, 18, 2, "#4c4a5c"); M.rect(x + 1, y + 2, 24, 16, "#4c4a5c");
    M.rect(x + 5, y + 1, 16, 2, "#b4b2c6"); M.rect(x + 2, y + 3, 22, 14, "#b4b2c6");
    M.rect(x + 2, y + 13, 22, 4, "#8f8da4"); M.rect(x + 7, y + 6, 12, 1, "#8f8da4"); M.rect(x + 9, y + 9, 8, 1, "#8f8da4");   // (engraved lines, no symbols)
  }
  const fit = (s, w) => { if (M.textW(s) <= w) return s; while (s.length > 3 && M.textW(s + "..") > w) s = s.slice(0, -1); return s.trim() + ".."; };
  function areaList() {
    const n = nz(), list = Object.entries(n.areas).sort((a, b) => a[1].at - b[1].at)
      .map(([area, a]) => [fit(area, 120), a.skip || !D.SPECIES[a.id] ? "no catch" : (a.got ? "" : "missed ") + D.SPECIES[a.id].name, a.got ? undefined : "#a0a0b0"]);
    return scroller("AREAS", list, "No areas used yet. Your catch in each new area is the first wild BACemon you meet there.");
  }
  /* ---------- the GRAVEYARD (RUN on the START menu): everyone who fell on this run, with where, when and to whom. In a Soul Link,
     each one stands next to the partner it was linked to, and your partner's fallen are there too (mon/soullink.js sends yours) ---------- */
  // one fallen BACemon (while the run is going a grave holds the BACemon itself; once it's over, the same flattened)
  const graveRow = g => { const m = g.m || g; return { id: m.id, nick: m.nick || "", lv: m.lv | 0, gold: !!m.gold, where: g.where || "", by: g.by || "", ms: g.ms || 0, at: g.at || 0, area: m.nuzArea || g.area || "" }; };
  // yours, short, for your Soul Link partner's GRAVEYARD: [species, name, level, where, to whom, play time, area caught in, golden, when]
  M.nuzGraveOut = () => (nz() ? nz().grave.map(graveRow).slice(-120).map(r => [r.id, r.nick, r.lv, r.where, r.by, r.ms, r.area, r.gold ? 1 : 0, r.at]) : []);
  const graveIn = a => ({ id: a[0], nick: a[1] || "", lv: a[2] | 0, where: a[3] || "", by: a[4] || "", ms: a[5] || 0, area: a[6] || "", gold: !!a[7], at: a[8] || 0 });
  M.nuzGraveyard = async function () {
    const n = nz(), G = M.G, soul = n.mode === "soul" && !!(n.link || n.linkGone);
    if (soul && n.link && M.nuzSoulRefresh) await Promise.race([M.nuzSoulRefresh().catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
    const t = soul ? (M.nuzSoulTheirs && M.nuzSoulTheirs(G)) || (n.linkGone && n.linkGone.theirs) || {} : {};
    const pn = fit(String(t.name || "Your partner").replace(/[^\x20-\x7E]/g, "") || "Your partner", 70);
    const mine = n.grave.map(graveRow), theirs = (t.grave || []).filter(a => Array.isArray(a) && D.SPECIES[a[0]]).map(graveIn);
    // the cells: one fallen BACemon each, or in a Soul Link one pair each (yours and the one it was linked to), newest first
    let cells;
    if (soul) {
      const used = new Set();
      cells = mine.map(r => { const j = theirs.findIndex((x, k) => !used.has(k) && r.area && x.area === r.area); if (j >= 0) used.add(j); return { a: r, b: j >= 0 ? theirs[j] : null, area: r.area }; });
      theirs.forEach((x, k) => { if (!used.has(k)) cells.push({ a: null, b: x, area: x.area }); });
      const when = c => Math.max(c.a ? c.a.at : 0, c.b ? c.b.at : 0);
      cells.sort((x, y) => when(y) - when(x));
    } else cells = mine.slice().sort((x, y) => y.at - x.at).map(r => ({ a: r }));
    const COLS = soul ? 2 : 4, CW = soul ? 116 : 58, ROWS = 2, RH = 46;
    const spn = r => D.SPECIES[r.id] ? D.SPECIES[r.id].name : "?";
    const amap = t.amap || {}, rel = t.rel || [];
    // the empty half of a pair: why there's nobody there
    const why = (c, side) => {
      if (!c.area) return "";
      if (side === "b") return amap[c.area] === "-" ? "got away" : rel.includes(c.area) ? "let go" : amap[c.area] === "=" ? "no catch" : amap[c.area] === undefined ? "not caught" : "";
      const a = n.areas[c.area]; return !a ? "not caught" : a.skip ? "no catch" : !a.got ? "got away" : "let go";
    };
    const how = r => (r.by === "Soul Link" ? "fell with its partner" : r.by ? "fell to " + r.by : "fell") + (r.where && r.by !== "Soul Link" ? " in " + r.where : "");
    const label = r => (r.nick && r.nick !== spn(r) ? r.nick + " (" + spn(r) + ")" : spn(r)) + " Lv " + r.lv;
    const stone = graveStone;
    const plot = (x, y, r, txt, f) => {   // a fallen BACemon: its ghost over its headstone, its name below. Or an empty plot.
      const cx = x + 13;
      if (r) {
        const ctx = M.ctx(), im = M.monC(r.id, { gold: r.gold, size: 24 }), bob = Math.round(Math.sin(f / 20 + x / 30) * 1.5);
        ctx.globalAlpha = 0.8; ctx.drawImage(im, x + 1, y - 2 + bob); ctx.globalAlpha = 1;
        stone(x, y + 18);
        M.ctext(fit(r.nick || spn(r), 54), cx, y + 37, "#ece4f8", "#140c20");
      } else {
        M.rect(x + 3, y + 30, 20, 6, "#3e2e22"); M.rect(x + 6, y + 28, 14, 2, "#4e3a2a");
        M.ctext(txt || "-", cx, y + 37, "#8a80a0", "#140c20");
      }
    };
    await M.push({
      i: 0, top: 0, f: 0,
      update(I) {
        this.f++;
        const N = cells.length; if (!N) { if (I.hit("a") || I.hit("b") || I.hit("start")) { M.sfx && M.sfx("back"); M.finish(this); } return; }
        const i0 = this.i;
        if (I.hitR("right") && this.i < N - 1) this.i++;
        if (I.hitR("left") && this.i > 0) this.i--;
        if (I.hitR("down") && this.i + COLS < N) this.i += COLS;
        if (I.hitR("up") && this.i - COLS >= 0) this.i -= COLS;
        if (this.i !== i0) M.sfx && M.sfx("move");
        const row = Math.floor(this.i / COLS);
        if (row < this.top) this.top = row; if (row >= this.top + ROWS) this.top = row - ROWS + 1;
        if (I.hit("a") || I.hit("b") || I.hit("start")) { M.sfx && M.sfx("back"); M.finish(this); }
      },
      draw() {
        // the night sky, a moon and a few stars
        M.rect(0, 0, 240, 160, "#160f24");
        [[18, 30], [52, 22], [96, 34], [140, 24], [176, 40], [228, 30], [70, 44], [120, 50], [200, 56], [30, 58]].forEach(([x, y], k) => M.rect(x, y, 1, 1, (this.f >> 5) % 3 === k % 3 ? "#ffffff" : "#8a82b0"));
        M.rect(206, 20, 10, 10, "#f2ecc8"); M.rect(205, 22, 12, 6, "#f2ecc8"); M.rect(211, 21, 6, 6, "#160f24");
        M.rect(0, 0, 240, 16, "#3a2250"); M.text("GRAVEYARD", 6, 4, "#ffffff", "#200c30");
        M.rtext(soul ? "You " + mine.length + "   " + pn + " " + theirs.length : mine.length + " fallen", 234, 4, "#d8b8f0", "#200c30");
        if (!cells.length) {
          M.box(20, 50, 200, 40, { fill: "#f4f0f8" });
          M.wrap(soul ? "Nobody has fallen yet, on either side. Keep it that way." : "Nobody has fallen yet. Keep it that way.", 180).forEach((ln, j) => M.text(ln, 30, 58 + j * 12, "#5a4a6a"));
          return;
        }
        for (let r = 0; r < ROWS; r++) {
          const y = 22 + r * RH; M.rect(0, y + 34, 240, 10, "#22301c"); M.rect(0, y + 34, 240, 1, "#2e4226");
          for (let c = 0; c < COLS; c++) {
            const k = (this.top + r) * COLS + c, cell = cells[k]; if (!cell) continue;
            const x = 4 + c * CW;
            if (k === this.i) { M.rect(x, y - 2, CW - 4, RH + 1, "#ffffff14"); M.rect(x, y - 2, CW - 4, 1, "#f8d860"); M.rect(x, y + RH - 2, CW - 4, 1, "#f8d860"); M.rect(x, y - 2, 1, RH + 1, "#f8d860"); M.rect(x + CW - 5, y - 2, 1, RH + 1, "#f8d860"); }
            if (soul) {
              plot(x + 8, y, cell.a, why(cell, "a"), this.f); plot(x + 72, y, cell.b, why(cell, "b"), this.f);
              for (let q = 0; q < 5; q++) M.rect(x + 38 + q * 7, y + 26, 4, 2, q % 2 ? "#8a68b0" : "#c8a8e8");   // the link between them
            } else plot(x + 15, y, cell.a, "", this.f);
          }
        }
        const rows = Math.ceil(cells.length / COLS);
        if (rows > ROWS) { M.rect(236, 20, 2, 92, "#3a2a50"); M.rect(236, 20 + Math.round(92 * this.top / rows), 2, Math.round(92 * ROWS / rows), "#f8d860"); }   // more rows below or above
        // what happened to the one (or the pair) you're on
        const cell = cells[this.i], L = [];
        if (soul) {   // (short: the picture shows which BACemon; where it fell only if it fits)
          const side = (who, r, c, k) => {
            if (!r) return who + ": " + (why(c, k) || "nobody");
            const other = k === "a" ? c.b : c.a, with_ = other ? "fell with " + (other.nick || spn(other)) : "fell with its pair";
            const base = who + ": " + (r.nick || spn(r)) + " Lv " + r.lv + ", " + (r.by === "Soul Link" ? with_ : r.by ? "to " + r.by : "fell");
            const more = r.by !== "Soul Link" && r.where ? base + " in " + r.where : base;
            return M.textW(more) <= 220 ? more : base;
          };
          L.push(cell.area ? "The " + cell.area + " pair" : "No pair");
          L.push(side("You", cell.a, cell, "a"));
          L.push(side(pn, cell.b, cell, "b"));
        } else {
          const r = cell.a; L.push(label(r)); L.push(how(r).replace(/^f/, "F") + "."); L.push("Lost at " + M.playTime(r.ms) + " of play");
        }
        M.box(4, 116, 232, 42, { fill: "#f4f0f8" });
        L.forEach((ln, j) => M.text(fit(ln, 220), 10, 120 + j * 12, j ? "#5a4a6a" : "#3a2250"));
        this.said = L; this.n = cells.length;
      },
    });
  };
  function ruleList() { const n = nz(); return M.nuzRulesView(n.rules, { soul: n.mode === "soul" }); }
  // the rules of a run, locked: every one, with what it does as you move over it (RUN → RULES, and a friend's Soul Link invite)
  M.nuzRulesView = async function (rules, o) {
    o = o || {};
    const list = alwaysFor(o.soul).map(([label, d]) => [label, "ALWAYS", d, "#6a3a9a"])
      .concat(RULES.map(([k, label, , d]) => [label, rules[k] ? "ON" : "OFF", d, rules[k] ? "#308030" : "#a03030"]))
      .concat([["THE GOAL", "100%", "The run's own 100% on your Trainer Card: everything but the BACedex, while the run is going." + (o.soul ? " A Soul Link is won together." : ""), "#6a3a9a"]]);
    const SHOW = 7;
    await M.push({
      i: 0, top: 0,
      update(I) {
        if (I.hitR("up") && this.i > 0) { this.i--; M.sfx && M.sfx("move"); }
        if (I.hitR("down") && this.i < list.length - 1) { this.i++; M.sfx && M.sfx("move"); }
        if (this.i < this.top) this.top = this.i; if (this.i >= this.top + SHOW) this.top = this.i - SHOW + 1;
        if (I.hit("a") || I.hit("b") || I.hit("start")) { M.sfx && M.sfx("back"); M.finish(this); }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#2a1838"); M.rect(0, 0, 240, 16, "#4a2a60");
        M.text(o.title || "RULES", 6, 4, "#ffffff", "#200c30"); M.rtext("LOCKED", 234, 4, "#d8b8f0", "#200c30");
        M.box(4, 20, 232, 92, { fill: "#f8f8f8" });
        list.slice(this.top, this.top + SHOW).forEach(([label, val, , col], j) => {
          const y = 28 + j * 11; M.text(label, 18, y); M.rtext(val, 226, y, col); if (this.top + j === this.i) M.cursor(9, y);
        });
        if (this.top > 0) M.text("↑", 222, 21, "#e04848", null);
        if (this.top + SHOW < list.length) M.text("↓", 222, 101, "#e04848", null);
        M.box(4, 114, 232, 44, { fill: "#fbf6ea" });
        M.wrap(list[this.i][2], 218).slice(0, 3).forEach((ln, j) => M.text(ln, 12, 119 + j * 12, "#5a4a3a"));
      },
    });
  };

  /* ---------- a new area with its catch still open: say so when you walk in ---------- */
  const told = new Set();
  const showName = M.showName;
  M.showName = function (name) {
    showName(name);
    const n = nz(), m = M.curMap();
    if (!M.nuzOn() || !name || told.has(name) || n.areas[name] || !m || !m.def.wild || !Object.keys(m.def.wild).length) return;
    told.add(name); M.toast("🎯 Your catch in " + name + " is still open.", { col: "#6a3a9a", sfx: null });
  };
})();
