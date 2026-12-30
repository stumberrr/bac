/* ==========================================================================
   mon/arcade.js  |  BACemon: the BAC Arcade (Vanilla Gorilla City)
   --------------------------------------------------------------------------
   Little retro takes on the other BAC games, on cabinets you can play any time:
     KEEP THE CALL ALIVE   keep the connection up: mash HEY, LOOK!, welcome callers in, say no to Timrek's terms
     BACOPOLY JR.          a tiny 16-space BACopoly against Bagel, M3tronette and the Banker
     BACLIFE POCKET        a whole BAC life in eleven choices
   Every game pays tickets (G.tickets), and the prize counter trades them for items and a BACemon you can't find
   anywhere else. Three side quests go with them. Everything here is extra: older saves just find a new door.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, S = M.S, MAPS = M.MAPS, SX = M.SX, A = window.ART;
  const { say, LOOK, VOID, wall, floor, counter } = SX;
  const flag = k => M.flag(k), set = k => M.setFlag(k);
  const tickets = () => (M.G.tickets | 0), addT = n => { M.G.tickets = Math.min(99999, tickets() + Math.max(0, Math.round(n))); };
  const R = (im, x, y, w, h, c) => A.rect(im, x, y, w, h, A.hex(c));
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];

  /* ---------------- the building and the room ---------------- */
  A.FACADE.bacarcade = (w, h, o) => {   // a brick front with a big neon ARCADE sign
    const im = A.mk(w * 16, h * 16), W = w * 16, H = h * 16, dx = (o.door !== undefined ? o.door : w >> 1) * 16;
    R(im, 0, 0, W, H, "#7a3a3a"); for (let y = 3; y < H; y += 5) for (let x = (y % 10 ? 0 : 4); x < W; x += 9) R(im, x, y, 8, 1, "#5a2a2a");
    R(im, 2, 4, W - 4, 14, "#1a1028"); const t = "ARCADE"; if (A.signText) { A.signText(im, t, ((W - A.signTextWidth(t)) >> 1) + 1, 7, A.hex("#a02070")); A.signText(im, t, (W - A.signTextWidth(t)) >> 1, 6, A.hex("#ff70d0")); }
    for (let x = 4; x < W - 4; x += 4) { R(im, x, 4, 2, 1, x % 8 ? "#f8e040" : "#58e8f8"); R(im, x, 17, 2, 1, x % 8 ? "#58e8f8" : "#f8e040"); }
    for (const wx of [4, W - 22]) { if (wx + 18 > dx && wx < dx + 16) continue; R(im, wx, 24, 18, 20, "#2a2030"); R(im, wx + 1, 25, 16, 18, "#3a2858"); R(im, wx + 4, 29, 8, 10, "#58e8f8"); R(im, wx + 5, 30, 6, 6, "#1a1028"); R(im, wx + 6, 31, 2, 2, "#f8e040"); }
    R(im, dx + 2, H - 17, 12, 17, "#1a1028"); R(im, dx + 3, H - 16, 10, 16, "#3a2858"); R(im, dx + 4, H - 15, 8, 7, "#ff70d0");
    return im;
  };
  const vbld = (MAPS.vanilla.blds || []).find(b => b.kind === "walkup" && b.x === 22 && b.y === 10);
  if (vbld) { vbld.kind = "bacarcade"; vbld.door = 1; vbld.to = "bac_arcade"; vbld.tx = 7; vbld.ty = 10; delete vbld.say; }
  // a cabinet, drawn standing in the room (people in this file are NPCs with their own picture)
  const cab = (body, screen) => (ctx, sx, sy) => {
    const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(sx + x, sy + y, w, h); };
    r(1, -4, 14, 24, "#28303c"); r(2, -3, 12, 22, body); r(3, -1, 10, 8, "#1a1a24"); r(4, 0, 8, 6, screen);
    r(4, 0 + ((M.frame >> 3) % 6), 8, 1, "#ffffff55"); r(3, 9, 10, 3, "#1a1a24"); r(5, 10, 2, 1, "#e84848"); r(9, 10, 2, 1, "#58c8f8"); r(2, 14, 12, 1, "#00000055");
  };
  const ROOM = {
    " ": VOID, A: wall("n_brickT"), a: wall("n_brickB", ["A poster: \"BACOPOLY JR. Now with 16 spaces. That's less!\"", "Someone wrote under it: \"less is more\""]), ".": floor("carpetRed"), y: floor("carpetGold"), X: floor("n_mat"),
    k: counter("b_counter"), P: wall("o_plant", "A plant. It has a high score of zero."), N: wall("n_poster", ["A poster: KEEP THE CALL ALIVE. HIGH SCORE: 2,000.", "The High Scorer stands next to it at all times."]),
  };
  MAPS.bac_arcade = {
    name: "BAC Arcade", outdoor: false, music: "home2", legend: ROOM,
    rows: [" AAAANAAAAAAAA ", " aaaaaaaaaaaaa ", " P...........P ", " ............. ", " ..yyy....kkkk ", " ..yyy........ ", " ............. ", " P............ ", " ............. ", " ......X...... ", " ......X...... "],
    warps: [{ x: 7, y: 10, to: "vanilla", tx: 23, ty: 14, dir: "down" }],
    npcs: [
      { id: "arc_ktca", x: 3, y: 2, still: true, name: "Keep the Call Alive", draw: cab("#3533CD", "#58e070"), talk: () => cabinet("ktca") },
      { id: "arc_poly", x: 6, y: 2, still: true, name: "BACopoly Jr.", draw: cab("#c84848", "#f8d030"), talk: () => cabinet("poly") },
      { id: "arc_life", x: 9, y: 2, still: true, name: "BACLife Pocket", draw: cab("#2a9a68", "#a8f0c8"), talk: () => cabinet("life") },
      { id: "arc_clerk", x: 11, y: 3, look: LOOK.clerk, dir: "down", name: "Prize Clerk", talk: prizeCounter },
      { id: "arc_hiscore", x: 2, y: 5, look: LOOK.gamer, dir: "right", name: "High Scorer", talk: hiScoreTalk },
      { id: "arc_bank", x: 6, y: 6, look: LOOK.suit2, dir: "up", name: "The Banker", talk: bankerTalk },
      { id: "arc_fort", x: 10, y: 7, look: LOOK.granny, dir: "left", name: "Fortune Teller", talk: fortuneTalk },
      { id: "arc_kid", x: 12, y: 8, look: LOOK.kid, move: "wander", range: 1, talk: ["I put all my tickets into one Moon Seed. Worth it.", "...I don't have a Twobird."] },
    ],
  };

  /* ---------------- the cabinets ---------------- */
  async function cabinet(k) {
    if (k === "ktca") {
      await say("KEEP THE CALL ALIVE! ...the retro edition. Insert no coins. It's free play.");
      const c = await M.menu(["Play", "How to play", "Not now"]);
      if (c === 1) { await say("Mash A for HEY, LOOK! to keep the connection up. When a caller shows up, press the arrow they show to welcome them in."); await say("When Timrek's terms pop up, press B to say no. When Allan goes AFK, don't press anything until he wakes up."); return; }
      if (c !== 0) return;
      const r = await ktcaRetro();
      const tk = Math.floor(r.score / 20); addT(tk);
      M.G.arcHi = Math.max(M.G.arcHi | 0, r.score);
      await say("CALL ENDED. You kept it alive for " + r.clock + ". Score: " + r.score.toLocaleString("en-US") + ".");
      await say("{p} got " + tk + " tickets! (" + tickets().toLocaleString("en-US") + " total)");
      if (r.score >= 2000 && !flag("arcKtca")) await say("The High Scorer is staring at the screen. He looks like he wants to talk to you.");
      return;
    }
    if (k === "poly") {
      await say("BACOPOLY JR.! A tiny BACopoly. 16 spaces, one die, fifteen rounds.");
      const beat = ["arcP1", "arcP2", "arcP3"].map(flag), opps = ["Bagel (easy)", "M3tronette (medium)", "The Banker (hard)"].filter((n, i) => i === 0 || beat[i - 1]);
      const c = await M.menu(opps.concat(["How to play", "Not now"]));
      if (c === opps.length) { await say("Roll the die and go around the board. Land on a property nobody owns and you can buy it. Land on theirs and you pay rent."); await say("Own both properties on one side and the rent doubles. Pass WELCOME IN! for ₵200. Richest after fifteen rounds wins, or bankrupt the other player first."); return; }
      if (c < 0 || c > opps.length) return;
      const r = await polyJr(c);
      const tk = r.win ? 120 + c * 40 : 30; addT(tk);
      await say(r.win ? (r.bankrupt ? r.name + " went bankrupt! You win!" : "You're the richest after fifteen rounds! You win!") : r.name + " wins this one.");
      await say("{p} got " + tk + " tickets! (" + tickets().toLocaleString("en-US") + " total)");
      if (r.win && !flag("arcP" + (c + 1))) { set("arcP" + (c + 1)); if (c < 2) await say("A new opponent can play now!"); else if (!flag("arcPoly")) await say("The Banker is clapping slowly. Talk to him."); }
      return;
    }
    await say("BACLIFE POCKET! Live a whole BAC life in eleven choices.");
    const c = await M.menu(["Play", "How to play", "Not now"]);
    if (c === 1) { await say("Each turn something happens in your life. Pick A or B. Your choices change your Happy, Smarts, Money and BAC."); await say("At 80 you get an ending. There are seven of them. The Fortune Teller keeps track."); return; }
    if (c !== 0) return;
    const r = await lifePocket();
    const tk = Math.round(r.total / 4); addT(tk);
    const ends = M.G.lifeEnds = M.G.lifeEnds || [];
    const isNew = !ends.includes(r.end); if (isNew) ends.push(r.end);
    await say("ENDING: " + r.end + (isNew ? " (new!)" : ""));
    await say("{p} got " + tk + " tickets! (" + tickets().toLocaleString("en-US") + " total)");
  }

  /* ---------------- the side quests ---------------- */
  async function hiScoreTalk() {
    if (flag("arcKtca")) { await say("You're the High Scorer now. I'm... the Second Highest Scorer. It's fine. It's fine.", "High Scorer"); return; }
    set("q_arcKtca");
    const hi = M.G.arcHi | 0;
    if (hi < 2000) {
      await say("I'm the High Scorer. My initials are on every Keep the Call Alive high score list in the region. Every. Single. One.", "High Scorer");
      await say("My high score is 2,000. Beat it and I'll give you something. Your best is " + hi.toLocaleString("en-US") + ".", "High Scorer");
      return;
    }
    await say("Wait. " + hi.toLocaleString("en-US") + "? That's... that's more than 2,000.", "High Scorer");
    await say("Nobody's ever... Okay. Here. You've earned this. And my title. I guess.", "High Scorer");
    set("arcKtca"); addT(300);
    await S.give("luckybagel");
    await say("{p} got 300 bonus tickets, too!");
  }
  async function bankerTalk() {
    if (flag("arcPoly")) { await say("Every property on the board, and you bought half of them. Respect.", "The Banker"); return; }
    set("q_arcPoly");
    const n = ["arcP1", "arcP2", "arcP3"].filter(flag).length;
    if (n < 3) { await say("BACopoly Jr. Beat Bagel, then M3tronette, then me. Nobody beats me. I'm the Banker. I have all the money.", "The Banker"); await say("Opponents beaten: " + n + " of 3.", "The Banker"); return; }
    await say("You beat me. At my own board. With my own money.", "The Banker");
    await say("That's the BAC Guarantee and the Mortimer Guarantee, I suppose. Here. Champion's prize.", "The Banker");
    set("arcPoly"); addT(300);
    await S.give("maxrejoin");
    await say("{p} got 300 bonus tickets, too!");
  }
  async function fortuneTalk() {
    const ends = M.G.lifeEnds || [];
    if (flag("arcLife")) { await say("Seven endings in BACLife Pocket. You've seen " + ends.length + ". The cards say... play more. The cards always say that.", "Fortune Teller"); return; }
    set("q_arcLife");
    if (ends.length < 3) { await say("Ah, a traveler. Play BACLife Pocket and live three different lives. Then come back, and I'll read your fortune.", "Fortune Teller"); await say("Different endings so far: " + ends.length + " of 3.", "Fortune Teller"); return; }
    await say("Three lives! " + ends.slice(0, 3).join(", ") + ". I see... a long call in your future. Very long.", "Fortune Teller");
    set("arcLife"); addT(300);
    await S.give("moonseed");
    await say("{p} got 300 bonus tickets, too!");
  }
  // the prize counter. A prize restocks a while after you buy one (real time, so a pile of tickets can't all be cashed in at once),
  // and there's only one Plagiarizard per save file. [prize, tickets, minutes until the next one]
  const PRIZES = [["ultracall", 20, 15], ["luckybagel", 40, 180], ["maxrejoin", 60, 60], ["zebrabread", 80, 120], ["moonseed", 120, 720], ["plagiarizard", 1000, 0]];
  const restock = id => Math.max(0, ((M.G.arcCd || {})[id] || 0) - Date.now());
  const gone = id => id === "plagiarizard" && !!(M.flag("arcPlag") || (M.G.dex && M.G.dex.caught && M.G.dex.caught.plagiarizard));
  const later = ms => { const mi = Math.ceil(ms / 60e3); return mi >= 60 ? Math.ceil(mi / 60) + "h" : mi + "m"; };   // short, for the menu
  const laterWords = ms => { const mi = Math.ceil(ms / 60e3); if (mi < 60) return mi + (mi === 1 ? " minute" : " minutes"); const h = Math.ceil(mi / 60); return h + (h === 1 ? " hour" : " hours"); };
  const prizeName = id => (id === "plagiarizard" ? "Plagiarizard" : DATA.ITEMS[id].name);
  async function prizeCounter() {
    await say("Welcome to the BAC Arcade! Trade tickets for prizes. You have " + tickets().toLocaleString("en-US") + " tickets.", "Prize Clerk");
    for (;;) {
      const names = PRIZES.map(([id, c]) => ({ t: prizeName(id), r: gone(id) ? "out" : restock(id) ? later(restock(id)) : String(c) }));
      const c = await M.menu(names.concat([{ t: "Done" }]), { x: 112, y: 4, w: 126, info: k => {
        if (k >= PRIZES.length) return; const id = PRIZES[k][0], left = restock(id);
        M.box(4, 122, 232, 36); M.wrap(gone(id) ? "There's only one Plagiarizard, and it's yours." : left ? "Sold out for now. The next one comes in about " + laterWords(left) + "." : "Prizes restock a while after you buy one.", 214).slice(0, 2).forEach((ln, j) => M.text(ln, 12, 127 + j * 13));
      } });
      if (c < 0 || c >= PRIZES.length) { await say("Come back soon! The high scores aren't going anywhere. Mostly the High Scorer's.", "Prize Clerk"); return; }
      const [id, cost, mins] = PRIZES[c];
      if (gone(id)) { await say("There's only one Plagiarizard, and you've got it. It's still copying the cabinets, I bet.", "Prize Clerk"); continue; }
      if (restock(id)) { await say("We're out of those for now. The next " + prizeName(id) + " comes in about " + laterWords(restock(id)) + ".", "Prize Clerk"); continue; }
      if (tickets() < cost) { await say("You need " + cost + " tickets for that. You have " + tickets() + ".", "Prize Clerk"); continue; }
      M.G.tickets = tickets() - cost;
      if (mins) M.G.arcCd = Object.assign({}, M.G.arcCd || {}, { [id]: Date.now() + mins * 60e3 });
      if (id === "plagiarizard") {
        M.setFlag("arcPlag");
        const m = BATTLE.mk("plagiarizard", 25, { met: { map: "BAC Arcade", lv: 25 } }), r = M.addMon(m);
        M.sfx && M.sfx("keyitem"); await say("{p} got Plagiarizard!");
        if (r.where === "box") await say("Plagiarizard was sent to Box " + (r.box + 1) + " on the PC.");
        await say("It copies everything. It's been copying the arcade games for years. Take good care of it.", "Prize Clerk");
      } else { await S.give(id); }
      await say("Tickets left: " + tickets().toLocaleString("en-US") + ".", "Prize Clerk");
    }
  }
  const Q = (id, name, hint, start, done) => ({ id, name, hint, start, done });
  M.QUESTS.push(
    Q("arcktca", "The High Score", "Beat the High Scorer's 2,000 on the Keep the Call Alive cabinet in the BAC Arcade.", () => flag("q_arcKtca"), () => flag("arcKtca")),
    Q("arcpoly", "BACopoly Jr. Champion", "Beat Bagel, M3tronette and the Banker at BACopoly Jr. in the BAC Arcade.", () => flag("q_arcPoly"), () => flag("arcPoly")),
    Q("arclife", "Three Lives", "Get three different endings in BACLife Pocket, then see the Fortune Teller in the BAC Arcade.", () => flag("q_arcLife"), () => flag("arcLife")),
  );

  /* ================= KEEP THE CALL ALIVE (retro) ================= */
  const CALLERS = [["BrandonMP611", "#3533CD"], ["Bagel", "#f0a04b"], ["Allan", "#68a868"], ["Jakob", "#8a5ad8"], ["Timer", "#e84848"], ["M3tronette", "#e870c0"], ["Finley", "#f8d030"], ["Peter", "#58c8f8"], ["DidoDidoDido", "#6a7a3a"], ["kiqsk", "#3a8a4a"]];
  const ARR = { up: "▲", down: "▼", left: "◀", right: "▶" };
  function ktcaRetro() {
    const st = M.arcK = { conn: 70, t: 0, score: 0, ev: null, next: 120, in: [], over: 0, cool: 0, flash: 0, msg: "" };
    const newEv = () => {
      const r = Math.random(), late = Math.min(1, st.t / 3600);
      if (r < 0.55) { const c = pick(CALLERS.filter(c => !st.in.includes(c))) || pick(CALLERS); st.ev = { k: "caller", c, d: pick(["up", "down", "left", "right"]), t: Math.round(100 - late * 45) }; }
      else if (r < 0.8) st.ev = { k: "timrek", t: Math.round(95 - late * 30) };
      else st.ev = { k: "afk", t: 120 };
    };
    return M.push({
      update(I) {
        if (st.over) { if (--st.over <= 0 || (st.over < 60 && I.hit("a"))) M.finish(this, { score: st.score, clock: clock(st.t) }); return; }
        st.t++; if (st.cool > 0) st.cool--; if (st.flash > 0) st.flash--;
        st.conn -= 0.09 + st.t / 30000;
        if (st.t % 6 === 0) st.score++;
        const any = ["a", "b", "up", "down", "left", "right"].find(b => I.hit(b));
        const ev = st.ev;
        if (ev) {
          ev.t--;
          if (ev.k === "caller" && any && any !== "a") {
            if (any === ev.d) { st.conn += 18; st.score += 50; st.in.push(ev.c); if (st.in.length > 6) st.in.shift(); st.msg = ev.c[0] + " joined!"; M.sfx && M.sfx("select"); }
            else { st.conn -= 10; st.msg = "Wrong way!"; M.sfx && M.sfx("back"); }
            st.ev = null; st.flash = 30;
          } else if (ev.k === "timrek" && (any === "a" || any === "b")) {
            if (any === "b") { st.score += 40; st.msg = "Terms declined!"; M.sfx && M.sfx("select"); } else { st.conn -= 30; st.msg = "Timrek is the host now..."; M.sfx && M.sfx("back"); }
            st.ev = null; st.flash = 30;
          } else if (ev.k === "afk" && any) { st.conn -= 14; st.msg = "You woke Allan up!"; M.sfx && M.sfx("back"); st.ev = null; st.flash = 30; }
          else if (ev && ev.t <= 0) {
            if (ev.k === "afk") { st.conn += 10; st.score += 60; st.msg = "Allan woke up on his own."; M.sfx && M.sfx("select"); }
            else if (ev.k === "caller") { st.conn -= 8; st.msg = ev.c[0] + " left..."; }
            else { st.conn -= 15; st.msg = "Timrek agreed for you."; }
            st.ev = null; st.flash = 30;
          }
        } else {
          if (any === "a" && !st.cool) { st.conn += 2.3; st.cool = 3; M.sfx && st.t % 2 === 0 && M.sfx("move"); }
          if (--st.next <= 0) { newEv(); st.next = Math.max(70, 220 - Math.floor(st.t / 30)) + rnd(60); }
        }
        st.conn = Math.min(100, st.conn);
        if (st.conn <= 0) { st.conn = 0; st.over = 150; M.sfx && M.sfx("back"); }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#2a2c38"); M.rect(0, 0, 240, 14, "#1e2028"); M.text("THE CALL", 6, 2, "#d9ffff"); M.rtext(clock(st.t), 234, 2, "#58e070");
        const c = st.conn, col = c > 50 ? "#58e070" : c > 25 ? "#f8d030" : "#e84848";
        M.rect(6, 18, 228, 8, "#14151d"); M.rect(7, 19, Math.round(226 * c / 100), 6, col); M.text("CONNECTION", 8, 27, "#9aa0ba");
        for (let i = 0; i < 6; i++) { const x = 8 + (i % 2) * 116, y = 36 + Math.floor(i / 2) * 20, p = st.in[i]; M.rect(x, y, 112, 18, "#1e2028"); if (p) { M.rect(x + 3, y + 3, 12, 12, p[1]); M.text(p[0], x + 19, y + 4, "#f2f3f7"); } else M.text("...", x + 19, y + 4, "#585868"); }
        const ev = st.ev;
        if (ev) {
          M.box(30, 102, 180, 34);
          if (ev.k === "caller") { M.rect(38, 108, 20, 20, ev.c[1]); M.text(ev.c[0] + " wants in!", 64, 108); M.text("PRESS " + ARR[ev.d], 64, 120, "#3a5ab0"); }
          else if (ev.k === "timrek") { M.text("AGREE TO TIMREK'S TERMS?", 40, 108, "#a01818"); M.text("B: NO!   A: AGREE", 40, 120, "#3a5ab0"); }
          else { M.text("SHH! ALLAN IS AFK.", 40, 108); M.text("DON'T PRESS ANYTHING...", 40, 120, "#585868"); }
          M.rect(30, 134, Math.max(0, Math.round(180 * ev.t / 120)), 2, "#e84848");
        } else M.text(st.flash ? st.msg : "A: HEY, LOOK!", 8, 120, st.flash ? "#f8d030" : "#9aa0ba");
        M.text("SCORE " + st.score.toLocaleString("en-US"), 8, 146, "#f2f3f7"); M.rtext("HIGH " + Math.max(2000, M.G.arcHi | 0).toLocaleString("en-US"), 234, 146, "#9aa0ba");
        if (st.over) { M.box(40, 54, 160, 40); M.ctext("CALL ENDED", 120, 62, "#a01818"); M.ctext("SCORE " + st.score.toLocaleString("en-US"), 120, 76); }
      },
    });
  }
  function clock(t) { const s = Math.floor(t / 60) * 60; const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":00"; }   // a second of play is a minute of call

  /* ================= BACOPOLY JR. ================= */
  const SPACES = [
    ["WELCOME IN!", "go"], ["Vanilla Gorilla", 60], ["Sonic Cheeseburger", 70], ["RNG ROLL", "rng"],
    ["WAC", "wac"], ["Home 2", 100], ["Hersheypark", 120], ["Handle-less Spoon", 130],
    ["AFK", "afk"], ["Ironman", 160], ["MCC Island", 180], ["RNG ROLL", "rng"],
    ["GO TO WAC", "gowac"], ["Illinois", 220], ["Brandon's Pet Alien", 240], ["Baked Zebra Bread", 280],
  ];
  const SIDE = i => Math.floor(i / 4);   // properties on the same side of the board go together
  const CARDS = [["Legendary roll! Collect ₵100.", s => s.cash += 100], ["Lag spike! Go back 2 spaces.", (s, g) => g.move(s, -2)], ["Beanstalk Barber! Run 3 spaces forward.", (s, g) => g.move(s, 3)],
    ["Timrek reported you for botting. Pay ₵40.", s => s.cash -= 40], ["Call milestone: 100 days! Collect ₵100.", s => s.cash += 100], ["Allan went AFK, and so did you. Skip your next turn.", s => s.skip = 1],
    ["You found a golden bagel! Collect ₵60.", s => s.cash += 60], ["Utensils Minus refunded your spoon. Collect ₵20.", s => s.cash += 20]];
  const OPP = [["Bagel", LOOK.bagel, 0], ["M3tronette", LOOK.m3, 1], ["The Banker", LOOK.suit2, 2]];
  function polyJr(level) {
    const [oname, , skill] = OPP[level];
    const P = [{ name: "You", cash: 700, at: 0, skip: 0, col: "#3a6ad8" }, { name: oname, cash: 700, at: 0, skip: 0, col: "#d84848" }];
    const own = SPACES.map(() => -1), st = M.arcP = { P, own, turn: 0, round: 1, phase: "roll", die: 1, roll: 0, steps: 0, msg: "", wait: 0, end: null };
    const value = s => s.cash + own.reduce((a, o, i) => a + (o === P.indexOf(s) ? SPACES[i][1] : 0), 0);
    const rent = i => { const o = own[i], base = Math.round(SPACES[i][1] * 0.35); const sideAll = SPACES.every((sp, j) => SIDE(j) !== SIDE(i) || typeof sp[1] !== "number" || own[j] === o); return sideAll ? base * 2 : base; };
    const g = { move: (s, n) => { s.at = (s.at + n + 16) % 16; if (n > 0 && s.at < n) s.cash += 200; } };
    const say1 = (m, w) => { st.msg = m; st.wait = w || 70; };
    const land = s => {
      const i = s.at, sp = SPACES[i], me = P.indexOf(s);
      if (typeof sp[1] === "number") {
        if (own[i] === -1) {
          if (me === 0) { if (s.cash >= sp[1]) { st.phase = "buy"; return; } say1("Not enough Credits for " + sp[0] + "."); }
          else { const keep = [0, 100, 150][skill], wantSide = SPACES.some((x, j) => SIDE(j) === SIDE(i) && own[j] === 1); if (s.cash - sp[1] >= keep || (skill === 2 && wantSide && s.cash >= sp[1])) { s.cash -= sp[1]; own[i] = 1; say1(oname + " bought " + sp[0] + "!"); } else say1(oname + " passed on " + sp[0] + "."); }
        } else if (own[i] !== me) { const r = rent(i), to = P[own[i]]; s.cash -= r; to.cash += r; say1((me ? oname + " pays" : "You pay") + " ₵" + r + " rent!"); }
        else say1((me ? oname : "You") + " own" + (me ? "s" : "") + " " + sp[0] + ".");
      } else if (sp[1] === "rng") { const [t, fx] = pick(CARDS); fx(s, g); say1(t, 110); }
      else if (sp[1] === "gowac") { s.at = 4; s.skip = 1; say1((me ? oname + " goes" : "You go") + " straight to WAC!"); }
      else say1(sp[1] === "wac" ? "Just visiting WAC." : sp[1] === "afk" ? "AFK. Nothing happens. Nice." : "WELCOME IN!");
      st.phase = "next";
    };
    const nextTurn = () => {
      for (const s of P) if (s.cash < 0) { st.end = { win: s !== P[0], bankrupt: true }; return; }
      st.turn = 1 - st.turn; if (st.turn === 0) st.round++;
      if (st.round > 15) { st.end = { win: value(P[0]) >= value(P[1]), bankrupt: false }; return; }
      const s = P[st.turn]; if (s.skip) { s.skip = 0; say1((st.turn ? oname + " is" : "You're") + " stuck in WAC this turn."); st.phase = "next"; return; }
      st.phase = st.turn ? "aiRoll" : "roll"; if (st.turn) st.wait = 30;
    };
    return M.push({
      update(I) {
        if (st.end) { if (!st.endT) st.endT = 120; if (--st.endT <= 0 || (st.endT < 90 && I.hit("a"))) M.finish(this, { win: st.end.win, bankrupt: st.end.bankrupt, name: oname }); return; }
        if (st.wait > 0) { st.wait--; if (st.wait > 8 && I.hit("a") && st.phase === "next") st.wait = 8; return; }
        const s = P[st.turn];
        if (st.phase === "roll") { if (I.hit("a")) { st.die = 1 + rnd(6); st.steps = st.die; st.phase = "move"; M.sfx && M.sfx("select"); } return; }
        if (st.phase === "aiRoll") { st.die = 1 + rnd(6); st.steps = st.die; st.phase = "move"; return; }
        if (st.phase === "move") { if (st.steps > 0) { g.move(s, 1); st.steps--; st.wait = 7; M.sfx && M.sfx("move"); } else land(s); return; }
        if (st.phase === "buy") {
          const sp = SPACES[s.at];
          if (I.hit("a")) { s.cash -= sp[1]; own[s.at] = 0; say1("You bought " + sp[0] + "!"); M.sfx && M.sfx("item"); st.phase = "next"; }
          else if (I.hit("b")) { say1("You passed on " + sp[0] + "."); st.phase = "next"; }
          return;
        }
        if (st.phase === "next") nextTurn();
      },
      draw() {
        M.rect(0, 0, 240, 160, "#1e5a3a");
        const pos = i => { const c = 28; if (i < 4) return [4 + i * c, 4]; if (i < 8) return [4 + 4 * c, 4 + (i - 4) * c]; if (i < 12) return [4 + (12 - i) * c, 4 + 4 * c]; return [4, 4 + (16 - i) * c]; };
        for (let i = 0; i < 16; i++) {
          const [x, y] = pos(i), sp = SPACES[i], o = own[i];
          M.rect(x, y, 27, 27, o === 0 ? "#3a6ad8" : o === 1 ? "#d84848" : "#28303c"); M.rect(x + 1, y + 1, 25, 25, typeof sp[1] === "number" ? "#f4ecd8" : "#d8e8d0");
          if (typeof sp[1] === "number") M.rect(x + 1, y + 1, 25, 5, ["#8a5ad8", "#f8a030", "#58c8f8", "#e84848"][SIDE(i)]);
          M.text(sp[0].replace(/[^A-Za-z0-9 ]/g, "").split(" ").map(w => w[0]).join("").slice(0, 3), x + 4, y + 9, "#28303c");
          for (let k = 0; k < 2; k++) if (P[k].at === i) M.rect(x + 5 + k * 10, y + 19, 7, 6, P[k].col);
        }
        M.rect(34, 34, 84, 84, "#2a7a4a"); M.ctext("BACOPOLY", 76, 58, "#f8d030"); M.ctext("JR.", 76, 70, "#f8d030");
        M.rect(64, 84, 22, 22, "#f8f8f8"); M.ctext(String(st.die), 75, 89, "#28303c");
        M.box(150, 4, 86, 152);
        M.text("ROUND " + Math.min(15, st.round) + "/15", 156, 10);
        for (let k = 0; k < 2; k++) { M.rect(156, 26 + k * 18, 7, 7, P[k].col); M.text(P[k].name.slice(0, 8), 166, 24 + k * 18); M.text("₵" + P[k].cash, 166, 32 + k * 18, "#585868"); }
        const s = P[st.turn], sp = SPACES[s.at];
        M.text(sp[0].slice(0, 12), 156, 66, "#3a5ab0"); if (sp[0].length > 12) M.text(sp[0].slice(12, 24), 156, 76, "#3a5ab0");
        if (typeof sp[1] === "number") M.text("₵" + sp[1] + (own[s.at] >= 0 ? " RENT " + rent(s.at) : ""), 156, 86, "#585868");
        const lines = st.end ? [st.end.win ? "YOU WIN!" : oname.toUpperCase(), st.end.win ? "" : "WINS!"] : st.phase === "buy" ? ["BUY IT?", "A: YES", "B: NO"] : st.phase === "roll" ? ["YOUR TURN", "A: ROLL"] : st.msg ? wrap(st.msg, 12).slice(0, 4) : [];
        lines.forEach((l, i) => M.text(l, 156, 100 + i * 11, st.end && st.end.win ? "#3a8a3a" : undefined));
      },
    });
  }
  function wrap(t, n) { const out = []; let line = ""; for (const w of String(t).split(" ")) { if ((line + " " + w).trim().length > n) { if (line) out.push(line); line = w; } else line = (line + " " + w).trim(); } if (line) out.push(line); return out; }

  /* ================= BACLIFE POCKET ================= */
  const LIFE = [
    [5, "You find a game called Minecraft.", ["Play it", { h: 10, b: 5 }], ["Read a book", { s: 10 }]],
    [10, "A server called BeagleSMP needs players.", ["Join it", { h: 8, b: 10 }], ["Do homework", { s: 10, h: -3 }]],
    [15, "Someone invites you to a group called WAC.", ["Join WAC", { h: -10, b: 5 }], ["No thanks", { h: 6 }]],
    [20, "Back And Committed starts a call.", ["Join the call", { b: 25, h: 8 }], ["Go to bed", { s: 4, b: -5 }]],
    [25, "The first meetup! At the Vanilla Gorilla.", ["Go!", { h: 12, b: 10, m: -10 }], ["Save money", { m: 15 }]],
    [30, "Hersheypark meetup. Someone yells BEANSTALK BARBER!", ["Run downhill", { h: 12, b: 6, risk: 1 }], ["Stay put", { s: 6 }]],
    [40, "Timrek challenges you to a battle.", ["Accept", { b: 8, tim: 1 }], ["Decline", { h: -2 }]],
    [50, "You find a golden bagel!", ["Keep it", { m: 25 }], ["Share it", { h: 10, b: 10 }]],
    [60, "Somebody promises a Top 7 Revival.", ["Wait for it", { h: -8, b: 4 }], ["Go outside", { h: 10, s: 4 }]],
    [70, "The call hits a monumental milestone.", ["Throw a party", { h: 14, m: -10, b: 6 }], ["Write a memoir", { s: 12, m: 12 }]],
    [80, "You look back on a long, long call.", ["Smile", { h: 6 }], ["Say \"we did it\"", { b: 6 }]],
  ];
  const FLAVOR = ["Is that Ironman? It's not.", "You eat some Baked Zebra Bread. Delicious.", "A Sonic cheeseburger. Perfect.", "Somebody says \"Hey, look!\" You look.", "You hear \"Welcome in!\" somewhere.", "It's probably nothing."];
  function lifePocket() {
    const st = M.arcL = { i: 0, h: 50, s: 50, m: 20, b: 0, tim: false, note: "", end: null, endT: 0, flash: 0 };
    const clamp = v => Math.max(0, Math.min(100, v));
    const apply = fx => {
      st.note = "";
      if (fx.risk && Math.random() < 0.3) { st.h -= 8; st.note = "You tripped! Ouch. Worth it."; }
      if (fx.tim) { st.tim = Math.random() < 0.5 + st.b / 200; st.note = st.tim ? "You beat Timrek! He's furious." : "Timrek wins. He laughs for ten minutes."; }
      st.h = clamp(st.h + (fx.h || 0)); st.s = clamp(st.s + (fx.s || 0)); st.m = clamp(st.m + (fx.m || 0)); st.b = clamp(st.b + (fx.b || 0));
      if (!st.note && Math.random() < 0.5) st.note = pick(FLAVOR);
    };
    const ending = () => st.b >= 80 ? "BACK AND COMMITTED" : st.tim && st.b >= 50 ? "TIMREK'S RIVAL" : st.m >= 75 ? "GOLDEN BAGEL HUNTER" : st.s >= 75 ? "THE PROFESSOR" : st.h >= 80 ? "HAPPY CAMPER" : st.b < 20 ? "THE LURKER" : "A PRETTY GOOD LIFE";
    return M.push({
      update(I) {
        if (st.flash > 0) st.flash--;
        if (st.end) { if (--st.endT <= 0 || (st.endT < 100 && I.hit("a"))) M.finish(this, { end: st.end, total: st.h + st.s + st.m + st.b }); return; }
        if (st.flash > 30) return;
        const ev = LIFE[st.i];
        if (I.hit("a") || I.hit("b")) { apply(I.hit("a") ? ev[2][1] : ev[3][1]); M.sfx && M.sfx("select"); st.i++; st.flash = 40; if (st.i >= LIFE.length) { st.end = ending(); st.endT = 160; } }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#14321f"); M.rect(50, 2, 140, 156, "#28303c"); M.rect(53, 5, 134, 150, "#e8f4ec");
        M.rect(53, 5, 134, 14, "#2a9a68"); M.text("BACLIFE", 58, 6, "#ffffff"); M.rtext("AGE " + (st.end ? 80 : st.i ? LIFE[st.i - 1][0] : 0), 182, 6, "#ffffff");
        [["HAPPY", st.h, "#f8c030"], ["SMARTS", st.s, "#58a8f8"], ["MONEY", st.m, "#58c858"], ["BAC", st.b, "#8a5ad8"]].forEach(([n, v, c], k) => { const y = 24 + k * 12; M.text(n, 58, y, "#28303c"); M.rect(106, y + 3, 76, 5, "#c8d8cc"); M.rect(106, y + 3, Math.round(76 * v / 100), 5, c); });
        if (st.end) { M.ctext("THE END", 120, 80, "#2a9a68"); wrap(st.end, 18).forEach((l, i) => M.ctext(l, 120, 96 + i * 11, "#28303c")); return; }
        const ev = LIFE[st.i];
        if (st.note && st.flash > 0) wrap(st.note, 20).slice(0, 2).forEach((l, i) => M.text(l, 58, 74 + i * 10, "#a05a20"));
        else wrap("AGE " + ev[0] + ": " + ev[1], 20).slice(0, 3).forEach((l, i) => M.text(l, 58, 74 + i * 10, "#28303c"));
        M.rect(56, 108, 128, 20, "#2a9a68"); M.text("A: " + ev[2][0], 60, 113, "#ffffff");
        M.rect(56, 131, 128, 20, "#58687a"); M.text("B: " + ev[3][0], 60, 136, "#ffffff");
      },
    });
  }
  M.arcade = { ktcaRetro, polyJr, lifePocket, cabinet, PRIZES };
})();
