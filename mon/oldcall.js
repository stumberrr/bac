/* ==========================================================================
   mon/oldcall.js  |  BACemon: the Old Call (the post-game islands)
   --------------------------------------------------------------------------
   After you're Champion, Prof. Mortimer goes missing. The old call that
   ended after 3,440 hours didn't just vanish: it drifted out past the lake
   as a chain of islands, one for every milestone. Each island has a trial
   run by a BAC caller and a Host BACemon at the end of it. Timrek has the
   Terms of Service, and he wants to find Mortimer first.
   Built with the helpers story.js shares on M.SX. Everything here is extra:
   older saves just see more to do.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, S = M.S, MAPS = M.MAPS, SX = M.SX, A = window.ART;
  const { say, LOOK, VOID, wall, floor, counter, center, mart, house, FLY, REGION, ROADS } = SX;
  const flag = k => M.flag(k), set = k => M.setFlag(k);
  const T16 = 16;

  /* ---------------- new people ---------------- */
  Object.assign(LOOK, {
    dido: { style: "short", hair: "#3a3a2a", shirt: "#5a6a3a", pants: "#4a5a3a", pat: "buttons" },
    sarge: { style: "short", hair: "#2a2a2a", shirt: "#7a8a4a", pants: "#4a5a3a", acc: "flatcap", accC: "#5a6a3a" },
    finley2: Object.assign({}, LOOK.finley),
    ethan: { style: "spiky", hair: "#2a1a10", shirt: "#e84848", pants: "#2a2a3a", acc: "headset" },
    kiqsk: { style: "cap", hat: "#3a8a4a", shirt: "#f8c830", pants: "#3a4a6a", hair: "#c89a50" },
    captain: { style: "cap", hat: "#f8f8f8", shirt: "#2a5ad8", pants: "#f8f8f8", hair: "#8a8a8a", pat: "stripes", patC: "#f8f8f8" },
    islander: { style: "long", hair: "#3a2010", shirt: "#f8a040", pants: "#3a7ab8" },
    islander2: { style: "short", hair: "#1a1a1a", shirt: "#58c8a8", pants: "#e8e0c8" },
    surfer: { style: "spiky", hair: "#f0d060", shirt: "#e8f0f8", pants: "#3a7ab8" },
    hostess: { style: "bun", hair: "#5a3020", shirt: "#e85a8a", pants: "#3a3a48", acc: "headset" },
  });

  /* ---------------- tiles and buildings for the islands ---------------- */
  const R = (im, x, y, w, h, c) => A.rect(im, x, y, w, h, A.hex(c));
  A.addTile("oc_sand", im => { im.d.set(A.tile("sand").d); for (const [x, y] of [[3, 4], [11, 2], [7, 11], [13, 13], [2, 14]]) R(im, x, y, 1, 1, "#d8c088"); });
  A.addTile("oc_palmS", im => { im.d.set(A.tile("x_palm").d); });
  A.addTile("oc_shell", im => { im.d.set(A.tile("sand").d); R(im, 6, 8, 4, 3, "#f8d8e0"); R(im, 7, 7, 2, 1, "#f8d8e0"); R(im, 7, 9, 1, 2, "#e8a8b8"); R(im, 9, 9, 1, 1, "#e8a8b8"); });
  A.addTile("oc_quote", im => { im.d.set(A.tile("x_grass").d); R(im, 7, 9, 2, 6, "#7a5030"); R(im, 2, 2, 12, 8, "#3a2a20"); R(im, 3, 3, 10, 6, "#f4ecd8"); for (let y = 4; y < 8; y += 2) R(im, 4, y, 8, 1, "#9a8a70"); });
  A.addTile("oc_count", im => { im.d.set(A.tile("cfloor").d); R(im, 3, 4, 10, 8, "#5a5048"); R(im, 4, 5, 8, 6, "#8a8070"); R(im, 5, 6, 6, 1, "#f8e8a0"); R(im, 5, 8, 4, 1, "#f8e8a0"); });
  A.addTile("oc_field", im => { im.d.set(A.tile("x_grass").d); for (let x = 0; x < 16; x += 4) R(im, x, 15, 2, 1, "#f8f8f8"); });
  // the Monumental Milestone: a big stone 4,000,000 on a pedestal
  A.FACADE.milestone = (w, h) => {
    const im = A.mk(w * T16, h * T16), W = w * T16, H = h * T16;
    R(im, 4, H - 14, W - 8, 12, "#8a8478"); R(im, 4, H - 14, W - 8, 2, "#b8b0a0"); R(im, 4, H - 3, W - 8, 1, "#5a5448");
    R(im, 10, 6, W - 20, H - 20, "#c8c0b0"); R(im, 10, 6, W - 20, 2, "#e8e0d0"); R(im, W - 12, 6, 2, H - 20, "#9a9488");
    if (A.signText) { const s = "4,000,000"; const tw = A.signTextWidth(s); A.signText(im, s, (W - tw) >> 1, 12, A.hex("#3a3428")); const s2 = "SECONDS"; A.signText(im, s2, (W - A.signTextWidth(s2)) >> 1, 20, A.hex("#5a5448")); }
    return im;
  };
  // a boat tied up at a dock (the Old Call boat)
  A.FACADE.ocboat = (w, h) => {
    const im = A.mk(w * T16, h * T16), W = w * T16, H = h * T16;
    R(im, 2, H - 14, W - 4, 10, "#f4f4f8"); R(im, 4, H - 4, W - 8, 2, "#c8d0e0"); R(im, 2, H - 14, W - 4, 2, "#2a5ad8"); R(im, 2, H - 9, W - 4, 1, "#e84848");
    R(im, (W >> 1) - 1, 2, 2, H - 16, "#8a5a30"); R(im, (W >> 1) + 1, 4, 10, 8, "#f8f0e0"); R(im, (W >> 1) + 1, 4, 10, 1, "#d8d0c0");
    if (A.signText) A.signText(im, "OLD CALL", 6, H - 12, A.hex("#2a5ad8"));
    return im;
  };
  // a little island house: a thatched roof, round windows, a wooden door (o.sign hangs a small sign over the door)
  A.FACADE.ochut = (w, h, o) => {
    const W = w * T16, H = h * T16, im = A.mk(W, H), dx = (o.door !== undefined ? o.door : w >> 1) * T16;
    const roof = o.roofC || "#d8a858", roofD = o.roofD || "#a87838", wall = o.wallC || "#f8efdc", rh = Math.round(H * 0.46);
    R(im, 3, rh, W - 6, H - rh, wall); R(im, 3, rh, W - 6, 1, "#ffffff"); R(im, 3, H - 2, W - 6, 2, "#c8b494");
    R(im, 3, rh, 2, H - rh, "#a87040"); R(im, W - 5, rh, 2, H - rh, "#a87040");
    for (let y = 0; y < rh; y++) { const inset = Math.max(0, Math.round((rh - y) * 0.55) - 2); R(im, inset, y, W - inset * 2, 1, y % 3 === 2 ? roofD : roof); }
    for (let x = 1; x < W - 1; x += 3) R(im, x, rh, 2, 2 + (x % 2), roofD);
    for (const wx of [8, W - 19]) { if (wx + 11 > dx && wx < dx + T16) continue; R(im, wx, rh + 6, 11, 9, "#6a4a2a"); R(im, wx + 1, rh + 7, 9, 7, "#8ad0f0"); R(im, wx + 2, rh + 8, 3, 2, "#e8f8ff"); R(im, wx - 1, rh + 15, 13, 2, "#8a5a30"); }
    R(im, dx + 3, H - 15, 10, 15, "#6a4020"); R(im, dx + 4, H - 14, 8, 13, "#a86a38"); R(im, dx + 10, H - 8, 1, 2, "#f8d030");
    if (o.sign && A.signText) { const tw = A.signTextWidth(o.sign); R(im, ((W - tw) >> 1) - 2, rh - 9, tw + 4, 9, "#f4ecd8"); R(im, ((W - tw) >> 1) - 2, rh - 1, tw + 4, 1, "#a88860"); A.signText(im, o.sign, (W - tw) >> 1, rh - 9, A.hex("#3a2414")); }
    return im;
  };
  // the little camera stand at every photo spot
  A.CRE.tripod = { pal: { k: "#28303c", B: "#3a3a48", b: "#6a6a7a", L: "#8ad8f8", W: "#f8f8f8", Y: "#8a6a3a" }, down: [
    "................", "................", "................", "................", "................",
    "....kkkkkkkk....", "...kBBBBBBBBk...", "...kBbbLLbbBk...", "...kBbLWLbbBk...", "...kBbLLLbbBk...", "...kBBBBBBBBk...",
    "....kkkYYkkk....", "......kYYk......", ".....kY..Yk.....", "....kY....Yk....", "...kY......Yk...", "...kk......kk...", "................", "................", "................"] };

  const ISLE = {   // tropical ground shared by the islands
    ".": { t: "x_grass" }, ",": { t: "grass1" }, '"': { t: "tall", enc: "grass" }, ":": { t: "oc_sand" }, "~": { t: "water", water: 1, enc: "water" }, D: { t: "dock" },
    P: { t: "x_plaza" }, "=": { t: "x_bricks" }, f: { t: "x_flowers" }, Y: { t: "x_palmG", solid: 1, say: "A palm tree. It sways like it's doing the Macarena." },
    y: { t: "oc_palmS", solid: 1, say: "A palm tree on the beach." }, h: { t: "oc_shell", say: "A seashell. If you hold it up to your ear, you can hear a Discord call." },
    F: { t: "fence", solid: 1 }, L: { t: "ledge", ledge: 1 }, K: { t: "cliff", solid: 1 }, B: { t: "bridge" },
  };
  const isle = more => Object.assign({}, ISLE, more || {});

  /* ================= the start: Mortimer is gone ================= */
  // Lobby Town: Timrek is waiting at Mortimer's door
  const lab = MAPS.lobby.blds.find(b => b.to === "lab");
  MAPS.lobby.npcs.push({ id: "oc_timrek", x: 17, y: 6, look: LOOK.boss, dir: "left", name: "Timrek", show: "ocMissing", hide: "ocTimrekLeft", talk: lobbyTimrek });
  MAPS.lobby.triggers = (MAPS.lobby.triggers || []).concat([{ x: 14, y: 6, w: 3, h: 2, when: () => flag("ocMissing") && !flag("ocTimrekLeft"), run: lobbyTimrek }]);
  void lab;
  async function lobbyTimrek() {
    if (flag("ocTimrekLeft")) return;
    const t = S.npc("oc_timrek"); if (t) S.faceP(t);
    if (!flag("ocTimrekTalk")) {
      await say("Ugh, the door's locked. It says here: CLOSED UNTIL THE FILMING OF THE NEXT BAC VIDEO.", "Timrek");
      await say("I guess I have to wait here until they decide to film. This could be a while.", "Timrek");
      if (t) await S.emote(t);
      await say("...YOU. Don't look at me like that. I'm not doing anything. I'm WAITING.", "Timrek");
      await say("Since you're here. I read the BAC Terms of Service. All of it. They've never felt so boring.", "Timrek");
      await say("It says here that if the call ends, Mortimer dies. And whoever finds his body first becomes the host.", "Timrek");
      await say("And then there's some smudged words. All I can make out is \"10,000\" and \"Mortimer.\"", "Timrek");
      await say("Hey. It's probably nothing.", "Timrek");
      await say("You saved The Call. Great. But it's not the FIRST call. The old call ended. 3,440 hours. 143 days.", "Timrek");
      await say("And now nobody's seen Mortimer all week. Mortimer? Mortimer, are you there? See? Nothing.", "Timrek");
      await say("So I'm going to go find him first. And then I'm the host! Goodbye, kid! Enjoy the show or something!", "Timrek");
      set("ocTimrekTalk");
      if (t) { await S.walk(t, "rdddd"); S.remove(t); }
      set("ocTimrekLeft");
      const b = S.spawn({ id: "oc_bagel", x: 15, y: 11, look: LOOK.bagel, dir: "up", name: "Bagel" });
      await S.walk(b, "uuu"); S.faceP(b);
      await say("Hey! Was that Timrek? Running toward Illinois with a stack of papers?", "Bagel");
      await say("Mortimer left a note in his mailbox: \"Gone to do some self-recollection. Back by the next BAC video.\"", "Bagel");
      await say("The ferry captain in Illinois says there are islands out past the lake. They showed up right after the old call ended.", "Bagel");
      await say("If Mortimer went anywhere to remember the old call, it's there. Let's find him before Timrek does!", "Bagel");
      await say("Bagel, Cracker, that's pretty awesome. ...Sorry. I say that when I'm nervous.", "Bagel");
      await S.walk(b, "ddd"); S.remove(b);
      set("ocBoat");
      M.toast("New: find Mortimer. Take the Old Call boat from the Illinois dock.", { life: 240 });
    }
  }
  // inside Mortimer's House: the door was never locked (it's a pull door)
  if (MAPS.lab) {
    for (const n of MAPS.lab.npcs || []) if (n.id === "mort") { const w = n.when; n.when = () => (!flag("ocMissing") || flag("ocDone")) && (!w || w()); }
    const aide = MAPS.lab.npcs.find(n => n.id === "aide");
    if (aide) { const base = aide.talk; aide.talk = async (...a) => {
      if (flag("ocMissing") && !flag("ocDone") && !flag("ocAideNote")) {
        set("ocAideNote");
        await say("Mortimer? Mortimer, are you there? ...No. He's been gone since your Hall of Fame.", "Mortimer's Aide");
        await say("He left a note: \"Gone to do some self-recollection. Back by the next BAC video.\"", "Mortimer's Aide");
        await say("Locked? The door? No it isn't. It's a pull door.", "Mortimer's Aide");
        return;
      }
      return typeof base === "function" ? base(...a) : base && say(base);
    }; }
  }
  // the episode starts once you're Champion and Mortimer has given you his post-game gifts:
  // the next time you come back to Lobby Town (not straight out of his house), he's gone
  const enter0 = M.enter;
  M.enter = function (id, ...a) {
    const from = M.curMap && M.curMap() ? M.curMap().id : null;
    if (id === "lobby" && from !== "lab" && flag("champion") && flag("pgMort") && !flag("ocMissing")) { set("ocMissing"); M.rebuild("lab"); }
    return enter0.call(this, id, ...a);
  };

  /* ================= the Old Call boat (Illinois dock and every island) ================= */
  const ISLANDS = [
    { id: "oc46", name: "46 Days Isle", at: [15, 20], need: () => flag("ocBoat") },
    { id: "oc100", name: "100 Days Isle", at: [15, 20], need: () => flag("pin46") },
    { id: "oc143", name: "The Old Call", at: [15, 20], need: () => flag("pin100") },
    { id: "ocny", name: "New Year's Isle", at: [15, 20], need: () => flag("pin143") },
    { id: "octos", name: "Terms of Service Isle", at: [15, 20], need: () => flag("pinny") },
  ];
  M.ocIslands = ISLANDS;
  async function boatTrip(from) {
    const open = ISLANDS.filter(o => MAPS[o.id] && o.need() && o.id !== from);
    const opts = open.map(o => o.name).concat(from ? ["Illinois"] : []).concat(["Stay here"]);
    await say(from ? "Where to? The boat goes anywhere the old call washed up." : "Ahoy! Want to head out to the Old Call?", "Captain");
    const c = await M.menu(opts, { x: 120, y: 4, w: 118 });
    if (c < 0 || c >= opts.length - 1) { await say("Whenever you're ready. The old call isn't going anywhere. Well. It already went somewhere.", "Captain"); return; }
    M.sfx && M.sfx("door"); await M.fade(true, 20);
    if (from && c === open.length) { await say("The boat heads back across the lake..."); await M.enter("illinois", 22, 6, "down", { instant: true }); await M.fade(false, 20); return; }
    const isl = open[c];
    await say("The boat heads out past the lake, into the fog where the old call washed up...");
    await M.enter(isl.id, isl.at[0], isl.at[1], "up", { instant: true });
    await M.fade(false, 20);
    if (!flag("arr_" + isl.id)) { set("arr_" + isl.id); const fn = ARRIVE[isl.id]; if (fn) await fn(); }
  }
  const ARRIVE = {};
  FLY.push(["oc46", "Milestone Bay", 4, 6], ["oc100", "Hundred Harbor", 4, 6]);
  MAPS.illinois.npcs.push({ id: "oc_captain", x: 22, y: 4, look: LOOK.captain, dir: "down", name: "Captain", show: "ocBoat", talk: async () => {
    if (!flag("ocBoatTalk")) {
      set("ocBoatTalk");
      await say("Looking for the old call? You and everybody else today.", "Captain");
      await say("A guy in a purple cape rented my other boat this morning. Handed me a resume and a business card. Said he had to \"find a body first.\" Weird guy.", "Captain");
      await say("After the old call ended, islands started showing up out past the lake. One for every milestone. 46 days, 100 days...", "Captain");
      await say("A tortoise-looking fellow went out there last week, too. Said he needed to do some self-reflection.", "Captain");
    }
    await boatTrip(null);
  } });

  /* ================= island 1: 46 Days Isle (BAC 1: "We did it!") ================= */
  MAPS.oc46 = {
    name: "Milestone Bay", town: 1, music: "mccIsland", legend: isle(), border: "water",
    rows: [
      "TTTTTTTTTTTTTT====TTTTTTTTTTTT",
      "T.....f.......====.......f...T",
      "T.............====...........T",
      "T.............====...........T",
      "T.............====...........T",
      "T.............====...........T",
      "T....====================....T",
      "T....=PPPPPPPPPPPPPPPPPP=....T",
      "T.Y..=PPPPPPPPPPPPPPPPPP=..Y.T",
      "T....=PPPPPPPPPPPPPPPPPP=....T",
      "T....=PPPPPPPPPPPPPPPPPP=....T",
      "T....=PPPPPPPPPPPPPPPPPP=....T",
      "T....====================....T",
      "T.f...........====.........f.T",
      "T.............====...........T",
      "T.............====...........T",
      "T.............====...........T",
      "::y:::::::::::====::::::::y:::",
      "::::h:::::::::====:::::h::::::",
      "~~~~~~::::::::====::::::~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    ],
    conn: { n: { map: "oc46_route", off: 4 } },
    blds: [
      { x: 2, y: 2, w: 5, h: 4, kind: "bacenter", door: 2, to: "oc46_center", tx: 7, ty: 8 },
      { x: 22, y: 2, w: 5, h: 4, kind: "exchange", door: 2, to: "oc46_mart", tx: 5, ty: 6 },
      { x: 13, y: 8, w: 4, h: 3, kind: "milestone", say: ["THE MONUMENTAL MILESTONE", "46 days. AKA hours. AKA 66,666 minutes. AKA 4 million seconds.", "Somebody carved \"WE DID IT\" into the bottom."] },
      { x: 2, y: 13, w: 5, h: 4, kind: "ochut", sign: "PHOTOS", roofC: "#e87878", roofD: "#b85050", door: 2, to: "oc46_photo", tx: 4, ty: 6 },
      { x: 22, y: 13, w: 5, h: 4, kind: "ochut", door: 2, to: "oc46_house", tx: 4, ty: 6 },
      { x: 19, y: 20, w: 5, h: 2, kind: "ocboat", say: "The Old Call boat. It smells like sea spray and old Discord messages." },
    ],
    signs: [{ x: 13, y: 13, text: "MILESTONE BAY\nwhere the old call hit 46 days" }],
    npcs: [
      { id: "o46_cap", x: 18, y: 21, look: LOOK.captain, dir: "left", name: "Captain", talk: () => boatTrip("oc46") },
      { id: "o46_a", x: 9, y: 9, look: LOOK.islander, move: "wander", range: 2, talk: ["We did it! We hit a lot of time in a call!", "...That's all we say here. Every day. We're very proud."] },
      { id: "o46_b", x: 20, y: 10, look: LOOK.islander2, dir: "down", talk: async () => { await say("Hey look. Hey look. Hey look."); await say("I'm looking. Uh. Hey look, hey look. ...Sorry. It's the island. Everyone here says it."); } },
      { id: "o46_c", x: 7, y: 15, look: LOOK.surfer, dir: "right", talk: ["The tide brings in seashells. Hold one up to your ear and you hear a Discord call.", "Sometimes it's a one-person call. For hours."] },
      { id: "o46_d", x: 25, y: 7, look: LOOK.old, dir: "left", talk: () => flag("pin46") ? "DidoDidoDido took you on? And you passed? That man has said \"Dido\" more times than the old call had seconds." : "Up past Inspiration Point, there's a field where DidoDidoDido runs roll call. He serves his country well. And this island." },
      { id: "o46_e", x: 11, y: 17, look: LOOK.tourist, dir: "down", talk: ["A tortoise-looking man came through here last week. Real polite.", "He looked at the Monumental Milestone for a long time. Then he said, \"We almost didn't make it this far,\" and walked north."] },
    ],
  };
  ARRIVE.oc46 = async () => {
    await say("The boat bumps into a little wooden dock. A sign on a giant stone says 4,000,000 SECONDS.");
    await say("Islanders are cheering on the beach: \"We did it! We hit a lot of time in a call!\"");
    M.toast("You can now Fly to Milestone Bay.", { life: 160 });
  };
  center("oc46_center", "Milestone Bay", ["oc46", 4, 6], { npcs: [
    { id: "o46c_a", x: 2, y: 5, look: LOOK.caller2, dir: "right", talk: ["Did you know the old call started with three people and a dream?", "It ended with a lot of people and a different dream. That's growth."] },
  ] });
  mart("oc46_mart", "Milestone Bay", ["oc46", 24, 6], () => ["ultracall", "sweettea", "endlesstea", "maxdnd", "rejoin", "cheeseburger", "leavecall", "maxrejoin"]);
  house("oc46_photo", "Photo Booth", ["oc46", 4, 17], [
    { id: "o46_photog", x: 5, y: 2, look: LOOK.photog, dir: "down", name: "Photographer", talk: photogTalk },
  ]);
  house("oc46_house", "Hooray House", ["oc46", 24, 17], [
    { id: "o46h_a", x: 2, y: 3, look: LOOK.woman, dir: "right", talk: ["Hooray! ...Oh, sorry. We practice in here.", "When the old call hit 46 days, everyone shouted \"Hooray!\" at once. The whole island shook."] },
    { id: "o46h_b", x: 6, y: 4, look: LOOK.kid, dir: "left", talk: async () => { await say("Did you see that? It's right there, look!"); await say("Let's play that again. Let's run it back. Let's take this one step further. ...That's how my dad says good morning."); } },
  ]);
  async function photogTalk() {
    if (!M.has("camera")) {
      await say("We did it! We hit a lot of time in a call! ...Did you get a picture?", "Photographer");
      await say("Yeah, I got a picture. Look, it's right there. I take a picture of everything. It's my whole thing.", "Photographer");
      await say("You're going all over the Old Call? Then take this. Every island has spots that are just begging for a picture.", "Photographer");
      await S.give("camera");
      await say("Look for the little camera stands. Stand at one with your BACemon and snap away. They're on the mainland, too, if you look.", "Photographer");
      await say("Fill your album and come show me. I've got prizes. Did you get a picture? You will.", "Photographer");
      return;
    }
    if (M.photoReward) await M.photoReward(); else await say("Did you get a picture? Show me when your album's full!", "Photographer");
  }

  // Inspiration Point: BrandonMP611's inspirational words, and DidoDidoDido's roll call at the top
  MAPS.oc46_route = {
    name: "Inspiration Point", music: "route1", legend: isle({ Q: { t: "oc_quote", solid: 1, say: "A sign with some inspirational words." }, C: { t: "oc_field" }, c: { t: "x_grass" } }), border: "tree",
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTT",
      "TFFFFFFFFFFFFFFFFFFFFFFT",
      "TFCCCCCCCCCCCCCCCCCCCCFT",
      "TFCCCCCCCCCCCCCCCCCCCCFT",
      "TFCCCCCCCCCCCCCCCCCCCCFT",
      "TFFFFFFFFFF==FFFFFFFFFFT",
      "T..........==.........KT",
      'T.""""".....=....""""..T',
      'T.""""".....==...""""..T',
      'T.""""".Q....==..""""..T',
      "T............==........T",
      "TLLLLLLLL....==..LLLLLLT",
      "T............==........T",
      "T..~~~~~.....==...Q....T",
      "T..~~~~~.....==........T",
      'T..~~~~~...""""""".....T',
      'T..~~~~~...""""""".....T',
      "T.........Q==..........T",
      "T...........==.....Y...T",
      "T.Y..........==........T",
      'T....""""....==..""""..T',
      'T....""""....==..""""..T',
      'T....""""..Q.==..""""..T',
      "TLLLLLLLLLL..==LLLLLLLLT",
      "T............==........T",
      "T......Y.....==........T",
      'T..""""""....==...Q....T',
      'T..""""""....==........T',
      "T...........==.........T",
      "T..........==..........T",
      "TTTTTTTTTT====TTTTTTTTTT",
    ],
    conn: { s: { map: "oc46", off: -4 } },
    blds: [{ x: 19, y: 6, w: 4, h: 3, kind: "cavemouth", door: 1, to: "oc46_cave", tx: 9, ty: 16, say: "A cave. Someone is counting down inside it." }],
    signs: [
      { x: 8, y: 9, text: "Inspirational words from the creator of BAC, BrandonMP611:\n\"A Sonic cheeseburger.\"" },
      { x: 18, y: 13, text: "\"Why eat two birds with one stone when you could grow a moon?\"\n- BrandonMP611" },
      { x: 10, y: 17, text: "\"I like computer mouses.\"\n- BrandonMP611" },
      { x: 11, y: 22, text: "\"I can do the Macarena.\"\n- BrandonMP611" },
      { x: 18, y: 26, text: "\"A moral means a message conveyed by or a lesson learned from a story, a poem, or an event. And it came from the Latin term, Morales.\"\n\"Tone it down a little.\"" },
    ],
    wild: {
      grass: { lv: [52, 56], mons: [["twobird", 22], ["clickit", 16], ["pixling", 14], ["credicalf", 14], ["goobling", 12], ["doubleclick", 6], ["incredibull", 4], ["macarenewt", 4], ["fillbucket", 4], ["goobro", 4]] },
      water: { lv: [50, 55], mons: [["newtwist", 50], ["macarenewt", 10], ["zeroctopus", 25], ["lakelet", 15]] },
    },
    items: [{ x: 2, y: 7, item: "moonseed" }, { x: 22, y: 20, item: "ultracall" }, { x: 3, y: 26, item: "disc41" }],
    hidden: [{ x: 21, y: 12, item: "luckybagel" }, { x: 4, y: 13, item: "maxrejoin" }],
    npcs: [
      { id: "o46r_t1", x: 9, y: 28, look: LOOK.gamer, dir: "up", sight: 3, trainer: { id: "o46r_t1", cls: "gamer", name: "Rico", team: [["clickit", 54], ["doubleclick", 56]], money: 1680, intro: "I like computer mouses! Do YOU like computer mouses?", lose: "Double-clicked my way to a loss.", after: "BrandonMP611 said it first. \"I like computer mouses.\" Words to live by." } },
      { id: "o46r_t2", x: 16, y: 24, look: LOOK.girl, dir: "left", sight: 3, trainer: { id: "o46r_t2", cls: "picnicker", name: "Maya", team: [["twobird", 54], ["twobird", 54], ["credicalf", 55]], money: 1650, intro: "Two birds! One stone! Battle!", lose: "Maybe I should've grown a moon.", after: "Give a Twobird a Moon Seed and see what happens. That's what the sign means. I think." } },
      { id: "o46r_t3", x: 6, y: 19, look: LOOK.artist, dir: "right", sight: 4, trainer: { id: "o46r_t3", cls: "caller", name: "Iris", team: [["pixling", 55], ["fillbucket", 57]], money: 1710, intro: "I painted this whole route in Microsoft Paint. With the bucket tool.", lose: "Ctrl+Z! Ctrl+Z!", after: "BrandonMP611 owns Microsoft Paint. He told me so himself." } },
      { id: "o46r_t4", x: 15, y: 12, look: LOOK.raver, dir: "left", sight: 3, trainer: { id: "o46r_t4", cls: "raver", name: "Nico", team: [["newtwist", 55], ["macarenewt", 57]], money: 1710, intro: "Heeey Macarena! Battle me between verses!", lose: "Aaay... Macarena...", after: "My Macarenewt has never stopped dancing. Not once. Not even in its sleep." } },
      { id: "o46r_t5", x: 5, y: 10, look: LOOK.ace, dir: "right", sight: 4, trainer: { id: "o46r_t5", cls: "ace", name: "Tess", team: [["goobro", 56], ["incredibull", 56], ["growmoon", 57]], money: 1990, intro: "On a scale from one to incredible, how ready are you?", lose: "That was too incredible. Which doesn't exist.", after: "There's never two incredible. There's only incredible. I'm still processing that." } },
      { id: "o46r_t6", x: 18, y: 7, look: LOOK.speedy, dir: "down", sight: 2, trainer: { id: "o46r_t6", cls: "speedrunner", name: "Oz", team: [["fanlet", 56], ["clickit", 56], ["lowbatt", 56]], money: 1680, intro: "Roll call's at the top! You'll be late! Battle first!", lose: "Late AND beaten.", after: "DidoDidoDido does roll call every hour. He's never missed one. He serves his country well." } },
      { id: "o46r_dido", x: 11, y: 3, look: LOOK.dido, dir: "down", name: "DidoDidoDido", talk: async () => { if (!flag("pin46")) { await say("Dido. Dido dido. (Step through the gate for roll call.)", "DidoDidoDido"); return; } await say("*salutes* Dido dido dido. (Champion. Present and accounted for.)", "DidoDidoDido"); } },
      { id: "o46r_hint", x: 13, y: 6, look: LOOK.sarge, dir: "down", name: "Sergeant", talk: () => flag("pin46") ? "At ease, Champion. You passed roll call. DidoDidoDido is very proud. He said so. Seven times. All \"Dido.\"" : "Roll call is inside the field. DidoDidoDido runs it. I translate. Step in when you're ready to be counted." },
    ],
    triggers: [{ x: 11, y: 5, w: 2, h: 1, when: () => !flag("pin46"), run: rollCallTrial }],
  };
  // Countdown Cave: the countdown from BAC 1, carved on every rock
  const CAVE = { c: { t: "cfloor" }, e: { t: "cfloorTall", enc: "cave" }, C: { t: "cwall", solid: 1 }, r: { t: "crock", solid: 1, smash: 1 }, w: { t: "cwater", water: 1, enc: "water" }, N: { t: "oc_count", solid: 1, say: "A number carved into the rock." }, U: { t: "stairsUp" }, u: { t: "stairsDown" }, h: { t: "ladder" }, X: { t: "cfloor" } };
  MAPS.oc46_cave = {
    name: "Countdown Cave", outdoor: false, music: "wacroad", legend: CAVE,
    rows: [
      "CCCCCCCCCCCCCCCCCCCC",
      "CccccNcccccccccNcccC",
      "CceeeeeccCCcceeeeecC",
      "CceeeeeccCCcceeeeecC",
      "CccccccccCCccccccccC",
      "CCCCcccCCCCCCcccCCCC",
      "CcccccccccccccccccuC",
      "CcNccwwwwwcceeeeeccC",
      "CccccwwwwwcceeeeeccC",
      "CccccwwwwwcceeeeeccC",
      "CcccccccccccccccccNC",
      "CCcccCCCCCCCCcccccCC",
      "CceeeeeccNccceeeeecC",
      "CceeeeecccccceeeeecC",
      "CccccccccccccccccccC",
      "CCCCCCCCccccCCCCCCCC",
      "CCCCCCCCcXXcCCCCCCCC",
      "CCCCCCCCCCCCCCCCCCCC",
    ],
    warps: [{ x: 9, y: 16, to: "oc46_route", tx: 20, ty: 9, dir: "down" }, { x: 10, y: 16, to: "oc46_route", tx: 20, ty: 9, dir: "down" }, { x: 18, y: 6, to: "oc46_cave2", tx: 2, ty: 2, dir: "down", sfx: "stairs" }],
    signs: [{ x: 5, y: 1, text: "2,763!" }, { x: 15, y: 1, text: "2,762!" }, { x: 2, y: 7, text: "2,761!" }, { x: 18, y: 10, text: "2,760!" }, { x: 9, y: 12, text: "Four. Three. Two. One." }],
    wild: { cave: { lv: [53, 57], mons: [["lowbatt", 24], ["fizzwork", 18], ["goobling", 16], ["clickit", 14], ["fullcharge", 8], ["goobro", 6], ["slimewall", 8], ["cubit", 6]] }, water: { lv: [52, 56], mons: [["zeroctopus", 60], ["newtwist", 40]] } },
    items: [{ x: 2, y: 13, item: "zebrabread" }, { x: 17, y: 2, item: "maxdnd" }],
    npcs: [
      { id: "o46c_t1", x: 13, y: 9, look: LOOK.hiker, dir: "left", sight: 3, trainer: { id: "o46c_t1", cls: "hiker", name: "Bram", team: [["slimewall", 56], ["fullcharge", 57]], money: 2280, intro: "2,763! 2,762! ...I lost count. Battle me so I can start over.", lose: "Four. Three. Two. One. ...I lost.", after: "The countdown goes all the way down to one. Nobody knows what happens after one." } },
      { id: "o46c_t2", x: 4, y: 3, look: LOOK.scientist, dir: "right", sight: 3, trainer: { id: "o46c_t2", cls: "scientist", name: "Ada", team: [["lowbatt", 55], ["lowbatt", 55], ["fullcharge", 57]], money: 2280, intro: "These Lowbatt came with no batteries. Batteries sold separately!", lose: "I should have bought batteries.", after: "Where are the batteries sold? Nobody knows. I've been looking for years." } },
    ],
  };
  MAPS.oc46_cave2 = {
    name: "Countdown Cave", outdoor: false, music: "wacroad", legend: CAVE,
    rows: [
      "CCCCCCCCCCCCCCCC",
      "CcUcccccNcccccrC",
      "CcccceeeeecccccC",
      "CCCcceeeeeccCCCC",
      "CcccccccccccccCC",
      "CceeeccNcccceeeC",
      "CceeeccccccceeeC",
      "CcccccccccccccrC",
      "CCCCCCCCCCCCCCCC",
    ],
    warps: [{ x: 2, y: 1, to: "oc46_cave", tx: 18, ty: 7, dir: "down", sfx: "stairs" }],
    signs: [{ x: 8, y: 1, text: "ONE." }, { x: 7, y: 5, text: "After one, the old call kept going. Nobody counted after that." }],
    wild: { cave: { lv: [55, 58], mons: [["fizzwork", 30], ["fullcharge", 20], ["goobro", 20], ["lowbatt", 20], ["midnova", 4], ["macarenewt", 6]] } },
    items: [{ x: 14, y: 2, item: "disc42" }, { x: 13, y: 7, item: "luckybagel" }],
    hidden: [{ x: 1, y: 7, item: "maxrejoin" }],
  };

  /* ---------- Trial 1: Roll Call (DidoDidoDido) ---------- */
  const CALLERS = [["brandon", "BrandonMP611"], ["bagel", "Bagel"], ["allan", "Allan"], ["jakob", "Jakob"], ["timer", "Timer"], ["m3", "M3tronette"], ["samuel", "Samuel Seabury"], ["finley", "Finley"], ["peter", "Peter"], ["intell", "Intell"], ["blocks", "Blocks"], ["jax", "Jaxosaurus"]];
  async function rollCallTrial() {
    if (flag("pin46")) return;
    const d = S.npc("o46r_dido");
    if (d) S.faceP(d);
    await say("*salutes* Dido. Dido dido. DIDO.", "DidoDidoDido");
    await say("He says: Welcome to Roll Call, Champion. Callers will march past. Count how many times he names, and report.", "Sergeant");
    await say("Three rounds. Get all three right and you pass. Get one wrong and we run that round again. He serves his country well.", "Sergeant");
    if (!(await M.yesno("Ready for roll call?"))) { await say("Dido. (Come back when you're ready.)", "DidoDidoDido"); await S.walkP("d"); return; }
    await S.walkP("u");
    if (d) S.faceP(d);
    const ROUNDS = [[6, 0.45], [9, 0.35], [12, 0.3]];
    for (let r = 0; r < ROUNDS.length; r++) {
      for (;;) {
        const [n, p] = ROUNDS[r], who = CALLERS[Math.floor(Math.random() * Math.min(CALLERS.length, 4 + r * 3))], seq = [];
        for (let k = 0; k < n; k++) seq.push(Math.random() < p ? who : CALLERS[Math.floor(Math.random() * CALLERS.length)]);
        const count = seq.filter(c => c === who).length;
        await say("Round " + (r + 1) + "! Dido dido " + who[1].toUpperCase() + "!", "DidoDidoDido");
        await say("(Count how many times " + who[1] + " walks by.)", "Sergeant");
        const walkers = [];
        for (let k = 0; k < seq.length; k++) {
          const e = S.spawn({ id: "rc_" + k, x: 2, y: 2, look: LOOK[seq[k][0]] || LOOK.caller1, dir: "right", name: seq[k][1] });
          walkers.push(S.walk(e, "rrrrrrrrrrrrrrrrrrr".slice(0, 19)).then(() => S.remove(e)));
          await M.wait(Math.max(14, 28 - r * 5));
        }
        await Promise.all(walkers);
        const opts = [], base = Math.max(0, count - 2);
        for (let k = base; k < base + 5; k++) opts.push(String(k));
        await say("Dido? (How many times did " + who[1] + " walk by?)", "DidoDidoDido");
        const c = await M.menu(opts, { x: 170, y: 40, w: 60 });
        if (+opts[c] === count) { M.sfx && M.sfx("item"); await say("DIDO! (Correct! " + count + "!)", "DidoDidoDido"); break; }
        M.sfx && M.sfx("back");
        await say("Dido... (It was " + count + ". Again!)", "DidoDidoDido");
      }
    }
    await say("Dido dido dido. (Roll call complete. Everyone is accounted for.)", "DidoDidoDido");
    await say("...", "DidoDidoDido");
    M.shakeT = 30; M.sfx && M.sfx("run");
    await say("Something is still marching around the field! It's dancing! It's the Host of the call!");
    const res = await S.wild("macarenewt", 60, { host: true, row: "trial46", boost: { atk: 1, def: 1, spe: 1 }, canRun: false, music: "boss" });
    if (res !== "win") { await say("Dido. (Regroup and try again. Roll call will wait.)", "DidoDidoDido"); return; }
    set("pin46"); set("trial46");
    await say("DIDO DIDO! (Outstanding! You beat the Host!)", "DidoDidoDido");
    await S.give("pin46");
    await say("Dido. (The 46 Days Pin. Wear it with pride.)", "DidoDidoDido");
    await S.give("disc42");
    await say("Dido dido. (Disc 42 is Macarena. It raises Attack and Speed. Very disciplined.)", "DidoDidoDido");
    await say("Dido dido dido dido. (Also: a tortoise-looking man passed roll call last week. He went to 100 Days Isle. He had a coffee.)", "DidoDidoDido");
    M.toast("The Old Call boat can now go to 100 Days Isle.", { life: 200 });
  }
  /* ================= island 2: 100 Days Isle (BAC 2: "We Survived 100 Days in a Discord Call") ================= */
  Object.assign(LOOK, {
    bacon: { style: "short", hair: "#7a4a2a", shirt: "#c85040", pants: "#4a3a2a", pat: "stripes", patC: "#f0c8a0" },
    fanboy: { style: "cap", hat: "#5ad0f8", shirt: "#f8f8f8", pants: "#3a4a6a", hair: "#3a2010", pat: "dots", patC: "#5ad0f8" },
  });
  // a café with a striped awning and a big coffee cup on the sign
  A.FACADE.occafe = (w, h, o) => {
    const im = A.mk(w * T16, h * T16), W = w * T16, H = h * T16, dx = (o.door !== undefined ? o.door : w >> 1) * T16;
    R(im, 0, 10, W, H - 10, "#f4e8d0"); R(im, 0, 10, W, 2, "#fff8e8"); R(im, 0, H - 2, W, 2, "#b8a080");
    for (let x = 0; x < W; x++) { R(im, x, 0, 1, 10, Math.floor(x / 6) % 2 ? "#8a5030" : "#f8f0e0"); if (x % 6 === 3) R(im, x, 10, 1, 2, Math.floor(x / 6) % 2 ? "#8a5030" : "#f8f0e0"); }
    R(im, 0, 0, W, 1, "#5a3018");
    R(im, 4, 14, W - 8, 9, "#3a2418"); const s = o.sign || "MORNING COFFEE"; if (A.signText) A.signText(im, s, (W - A.signTextWidth(s)) >> 1, 14, A.hex("#f8e0b0"));
    for (const wx of [6, W - 26]) { if (wx + 20 > dx && wx < dx + 16) continue; R(im, wx, 28, 20, 18, "#5a3a28"); R(im, wx + 1, 29, 18, 16, "#a8d8f0"); R(im, wx + 2, 30, 6, 2, "#e8f8ff"); R(im, wx + 6, 38, 8, 6, "#f8f8f8"); R(im, wx + 14, 39, 2, 3, "#f8f8f8"); R(im, wx + 7, 37, 6, 1, "#8a5030"); }
    R(im, dx + 2, H - 17, 12, 17, "#5a3018"); R(im, dx + 3, H - 16, 10, 15, "#8a5a38"); R(im, dx + 4, H - 15, 8, 6, "#c8e8f8"); R(im, dx + 10, H - 8, 2, 2, "#f8d030");
    return im;
  };
  // the giant cereal bowl on the commercial set
  A.FACADE.ocbowl = (w, h) => {
    const im = A.mk(w * T16, h * T16), W = w * T16, H = h * T16;
    for (let y = 8; y < H - 2; y++) { const k = (y - 8) / (H - 10), half = Math.round((W / 2 - 2) * Math.sqrt(Math.max(0, 1 - k * k * 0.85))); R(im, (W >> 1) - half, y, half * 2, 1, y < 12 ? "#f8f8f8" : y % 7 === 0 ? "#3a7ae8" : "#5a9af8"); }
    R(im, 6, 6, W - 12, 6, "#f8f4e8"); R(im, 8, 7, W - 16, 4, "#fffef8");
    const loops = ["#f84848", "#f8a030", "#f8e040", "#58d058", "#5a8af8", "#c060e0"];
    for (let i = 0; i < 9; i++) { const lx = 10 + ((i * 37) % (W - 24)), ly = 3 + (i % 3) * 2; R(im, lx, ly, 6, 4, loops[i % 6]); R(im, lx + 2, ly + 1, 2, 2, "#fffef8"); }
    R(im, (W >> 1) - 10, H - 4, 20, 3, "#3a5ab8");
    return im;
  };
  // the BAC Studio's control room: a mixing board and a camera
  A.addTile("oc_board", im => { im.d.set(A.tile("o_floor").d); R(im, 0, 4, 16, 10, "#3a3a48"); R(im, 0, 4, 16, 1, "#6a6a7a"); for (let x = 2; x < 15; x += 3) { R(im, x, 6, 1, 6, "#1a1a20"); R(im, x - 1, 7 + (x * 5) % 4, 3, 2, ["#f84848", "#f8d030", "#58d058", "#5ad0f8"][x % 4]); } });
  A.addTile("oc_monitor", im => { im.d.set(A.tile("o_wB").d); R(im, 1, 2, 14, 11, "#2a2a34"); R(im, 2, 3, 12, 8, "#4a6a8a"); for (let i = 0; i < 9; i++) R(im, 2 + (i * 5) % 12, 3 + (i * 3) % 8, 1, 1, "#c8d8e8"); R(im, 6, 13, 4, 2, "#2a2a34"); });
  A.addTile("oc_tvcam", im => { im.d.set(A.tile("o_floor").d); R(im, 3, 3, 9, 6, "#3a3a48"); R(im, 11, 4, 3, 4, "#2a2a34"); R(im, 12, 5, 1, 2, "#8ad8f8"); R(im, 4, 4, 3, 1, "#6a6a7a"); R(im, 7, 9, 2, 3, "#5a5a68"); R(im, 4, 12, 2, 2, "#2a2a34"); R(im, 10, 12, 2, 2, "#2a2a34"); R(im, 5, 11, 6, 1, "#5a5a68"); R(im, 4, 0, 1, 3, "#f84848"); });
  // the lagoon: Fruit Loops floating on the water, rapids, and the bridge nobody finished
  const LOOPC = ["#f84848", "#f8a030", "#f8e040", "#58d058", "#5a8af8", "#c060e0"];
  const loop = (im, x, y, c) => { R(im, x + 1, y, 6, 1, "#28303c"); R(im, x, y + 1, 8, 4, "#28303c"); R(im, x + 1, y + 5, 6, 1, "#28303c"); R(im, x + 1, y + 1, 6, 4, c); R(im, x + 3, y + 2, 2, 2, "#68b0f0"); R(im, x + 2, y + 1, 3, 1, "#ffffff"); };
  A.addTile("oc_loop", (im, f) => { im.d.set(A.tile("water", f || 0).d); loop(im, 4, 5 + (f || 0), LOOPC[4]); });
  A.addTile("oc_loop2", (im, f) => { im.d.set(A.tile("water", f || 0).d); loop(im, 1, 1 + (f || 0), LOOPC[0]); loop(im, 8, 9 - (f || 0), LOOPC[2]); });
  for (const [id, d] of [["oc_rapR", "r"], ["oc_rapL", "l"], ["oc_rapU", "u"], ["oc_rapD", "d"]]) A.addTile(id, (im, f) => {
    im.d.set(A.tile("water", f || 0).d); const o = ((f || 0) * 4) % 8;
    for (let k = 0; k < 3; k++) { const a = (k * 6 + o) % 16, b = 3 + k * 5; if (d === "r" || d === "l") { R(im, a, b, 5, 1, "#e8f8ff"); R(im, d === "r" ? (a + 4) % 16 : a, b - 1, 1, 3, "#c8e8f8"); } else { R(im, b, a, 1, 5, "#e8f8ff"); R(im, b - 1, d === "d" ? (a + 4) % 16 : a, 3, 1, "#c8e8f8"); } }
  });
  A.addTile("oc_gap", (im, f) => { im.d.set(A.tile("water", f || 0).d); R(im, 0, 0, 1, 16, "#5a3a1c"); R(im, 15, 0, 1, 16, "#5a3a1c"); R(im, 1, 0, 6, 3, "#c89050"); R(im, 1, 3, 6, 1, "#7a5030"); R(im, 10, 12, 5, 3, "#c89050"); R(im, 10, 15, 5, 1, "#7a5030"); });
  A.addTile("oc_rough", (im, f) => { R(im, 0, 0, 16, 16, "#3a70c0"); for (let k = 0; k < 4; k++) { const x = (k * 5 + (f || 0) * 4) % 13, y = 1 + k * 4; R(im, x, y, 4, 2, "#f8f8f8"); R(im, x + 1, y + 2, 3, 1, "#a8c8f0"); R(im, (x + 8) % 14, y + 1, 2, 1, "#c8e0f8"); } });
  A.addTile("oc_plank", im => { im.d.set(A.tile("oc_sand").d); R(im, 2, 6, 12, 4, "#c89050"); R(im, 2, 9, 12, 1, "#7a5030"); R(im, 4, 7, 1, 1, "#7a5030"); R(im, 11, 7, 1, 1, "#7a5030"); });
  A.addTile("oc_spoon", im => {   // a giant Handle-less Spoon on a little stand: just the bowl part
    im.d.set(A.tile("oc_sand").d);
    const rows = [[5, 6], [3, 10], [2, 12], [2, 12], [2, 12], [3, 10], [4, 8], [6, 4]];
    rows.forEach(([x, w], y) => { R(im, x, y + 1, w, 1, "#28303c"); if (w > 2) R(im, x + 1, y + 1, w - 2, 1, y < 2 ? "#f0f0f8" : y < 5 ? "#c8c8d8" : "#9898a8"); });
    R(im, 5, 3, 3, 2, "#ffffff"); R(im, 6, 9, 4, 3, "#8a5a30"); R(im, 4, 12, 8, 2, "#6a4020"); R(im, 4, 14, 8, 1, "#28303c");
  });
  A.addTile("oc_glow", (im, f) => { im.d.set(A.tile("cfloor").d); R(im, 3, 4, 10, 9, "#5a5048"); R(im, 4, 5, 8, 7, f ? "#f8f070" : "#d8d050"); R(im, 5, 6, 3, 2, "#fffff0"); });
  A.addTile("oc_warn", im => { im.d.set(A.tile("cwall").d); R(im, 2, 3, 12, 9, "#f8d030"); R(im, 3, 4, 10, 7, "#2a2a2a"); R(im, 7, 5, 2, 3, "#f8d030"); R(im, 7, 9, 2, 1, "#f8d030"); });
  // little things lying on the ground: a plank off the bridge, and a rock you should not use (it's glowing)
  A.CRE.plank = { pal: { k: "#28303c", P: "#c89050", p: "#7a5030", s: "#00000033" }, down: [
    "................", "................", "................", "................", "................", "................", "................", "................", "................",
    "..kkkkkkkkkkkk..", ".kPPPPPPPPPPPPk.", ".kPpPPPPPPPPpPk.", ".kPPPPPPPPPPPPk.", ".kppppppppppppk.", "..kkkkkkkkkkkk..", "................", "................", "................", "................", "................"] };
  A.CRE.glowrock = { pal: { k: "#28303c", G: "#f0e060", g: "#c8b040", W: "#fffff0", Y: "#f8f8a0" }, down: [
    "................", "................", "................", "................", "................", "................", "................", "....Y......Y....", "..Y...........Y.",
    "......kkkk......", "....kkGGGGkk....", "...kGGWWGGGGk...", "...kGWWGGGGgk...", "..kGGGGGGGGggk..", "..kGGGGGGGgggk..", "...kgggggggggk..", "....kkkkkkkkk...", "................", "................", "................"] };
  ["oc_loop", "oc_loop2", "oc_rapR", "oc_rapL", "oc_rapU", "oc_rapD", "oc_gap", "oc_rough", "oc_glow"].forEach(t => M.ANIM && M.ANIM.add(t));

  ISLANDS.find(o => o.id === "oc100").at = [15, 24];
  MAPS.oc100 = {
    name: "Hundred Harbor", town: 1, music: "mccIsland", legend: isle(), border: "water",
    rows: [
      "TTTTTTTTTTTTTT====TTTTTTTTTTTTTT",
      "T......f......====......f......T",
      "T.............====.............T",
      "T.............====.............T",
      "T.............====.............T",
      "T.............====.............T",
      "T...=.........PPPP.........=...T",
      "T...==========PPPP==========...T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T.........Y...PPPP.Y...........T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T...=.........PPPP.......=.....T",
      "T...==========PPPP========.....T",
      "T.......f.....PPPP......f......T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T...=.........PPPP.............T",
      "::y:::::::::::PPPP::::::::::y:::",
      "::::::::h:::::PPPP:::::h::::::::",
      "~~~~~~::::::::PPPP::::::~~~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    ],
    conn: { n: { map: "oc100_route", off: 4 } },
    blds: [
      { x: 2, y: 2, w: 5, h: 4, kind: "bacenter", door: 2, to: "oc100_center", tx: 7, ty: 8 },
      { x: 25, y: 2, w: 5, h: 4, kind: "exchange", door: 2, to: "oc100_mart", tx: 5, ty: 6 },
      { x: 2, y: 9, w: 6, h: 4, kind: "occafe", door: 2, to: "oc100_cafe", tx: 6, ty: 9 },
      { x: 21, y: 9, w: 9, h: 4, kind: "theatre", sign: "BAC STUDIO", door: 4, to: "oc100_studio", tx: 7, ty: 10 },
      { x: 2, y: 16, w: 5, h: 4, kind: "ochut", roofC: "#78a8d8", roofD: "#4a78a8", door: 2, to: "oc100_peter", tx: 4, ty: 6 },
      { x: 23, y: 16, w: 4, h: 3, kind: "booth", sign: "SPOONS", c1: "#8a8aa8", say: ["A souvenir stand: HANDLE-LESS SPOONS. NOW IN 17 STATES.", "Nobody is working it. There's a jar that says \"Hey, look! Pay here.\""] },
      { x: 19, y: 24, w: 5, h: 2, kind: "ocboat", say: "The Old Call boat. Somebody left a Fruit Loop on the seat." },
    ],
    signs: [
      { x: 13, y: 8, text: "HUNDRED HARBOR\nwhere the old call hit 100 days" },
      { x: 18, y: 15, text: "100 DAYS.\nAKA 2,400 hours. AKA 144,000 minutes. AKA 8,640,000 seconds." },
      { x: 13, y: 1, text: "NORTH: Fruit Loop Lagoon, then Bowl Beach.\n(Bridge out. Somebody's working on it.)" },
    ],
    npcs: [
      { id: "o100_cap", x: 18, y: 25, look: LOOK.captain, dir: "left", name: "Captain", talk: () => boatTrip("oc100") },
      { id: "o100_a", x: 10, y: 5, look: LOOK.islander, move: "wander", range: 2, talk: ["We survived 100 days! In a Discord call!", "...We're very tired."] },
      { id: "o100_b", x: 20, y: 18, look: LOOK.islander2, dir: "left", talk: async () => { await say("Day 100? You'll never understand what it was like."); await say("...No, really. I'm not going to explain it. That's the whole point."); } },
      { id: "o100_c", x: 9, y: 17, look: LOOK.kid, move: "wander", range: 2, talk: ["The lagoon up north is full of Fruit Loops!", "Don't eat them. They're BACemon. I learned that the hard way."] },
      { id: "o100_d", x: 27, y: 7, look: LOOK.old, dir: "left", talk: () => flag("pin100") ? "Finley ran the whole studio by himself for 100 days. Well, him and Samuel Seabury. They're friends." : "Every boat ride out here comes with the BAC Guarantee and the Mortimer Guarantee. I don't know what either of them covers." },
      { id: "o100_e", x: 11, y: 20, look: LOOK.tourist, dir: "down", talk: ["A tortoise-looking man came through last week with a coffee.", "...Iced tea, actually. BaconBrother doesn't do coffee. He looked like he was remembering something nice."] },
      { id: "o100_f", x: 26, y: 20, look: LOOK.umrep, dir: "left", name: "Utensils Minus Rep", talk: async () => { await say("Utensils Minus! Handle-less Spoons! Now in 17 states!", "Utensils Minus Rep"); await say("Which 17? Doesn't matter. Illinois got highlighted on the map. It's not one of them. It got highlighted anyway.", "Utensils Minus Rep"); } },
    ],
  };
  ARRIVE.oc100 = async () => {
    await say("The boat pulls into a busy little harbor. Everyone here looks like they haven't slept in 100 days.");
    await say("A banner over the dock says: WE SURVIVED 100 DAYS IN A DISCORD CALL.");
    M.toast("You can now Fly to Hundred Harbor.", { life: 160 });
  };
  center("oc100_center", "Hundred Harbor", ["oc100", 4, 6], { npcs: [
    { id: "o100c_a", x: 2, y: 5, look: LOOK.caller3, dir: "right", talk: ["On day 99, everyone was scared to leave the call. Even for a second.", "Somebody fell asleep on day 100 and woke up on day 101. They still talk about it."] },
  ] });
  mart("oc100_mart", "Hundred Harbor", ["oc100", 27, 6], () => ["ultracall", "sweettea", "endlesstea", "maxdnd", "rejoin", "cheeseburger", "leavecall", "maxrejoin", "moonseed"]);
  // Peter's house: the cat got into the heater again
  house("oc100_peter", "Peter's Beach House", ["oc100", 4, 20], [
    { id: "o100p_peter", x: 2, y: 3, look: LOOK.peter, dir: "right", name: "Peter", talk: () => M.ocCatTalk ? M.ocCatTalk("oc100") : say("My cat got into the heater again.", "Peter") },
  ]);

  // Morning Coffee: BaconBrother's café (it only serves iced tea)
  MAPS.oc100_cafe = {
    name: "Morning Coffee", outdoor: false, music: "cafe",
    legend: {
      " ": VOID, A: wall("c_wT"), a: wall("c_wB"), W: wall("c_wifi", "FREE WI-FI. Password: icedteaisthebest"), Q: wall("c_bags", "Bags of coffee beans. They're sealed. They've always been sealed."),
      ".": floor("c_floor"), k: counter("c_counter"), e: counter("c_espresso", "An espresso machine. There's a sticky note on it: \"DECORATIVE.\""), R: counter("c_register"),
      d: counter("c_case", "The pastry case. Every shelf is iced tea. Even the pastry shelf."), u: counter("c_cups", "A tower of cups. Every one says ICED TEA in BaconBrother's handwriting."),
      t: wall("c_table", "A table with a half-finished iced tea and a Fruit Loop."), p: wall("c_plant", "A big plant. Somebody's been watering it with iced tea."), X: floor("c_mat"),
      S: wall("c_couch1", "A comfy couch. It smells like iced tea."), s: wall("c_couch2", "A comfy couch. It smells like iced tea."), z: wall("c_couch3", "A comfy couch. It smells like iced tea."),
    },
    rows: [" AAAAAAWAAAAA ", " QaaaaaaaaaaQ ", " .....p.....p ", " ueRdkk..t.t. ", " ............ ", " ........t.t. ", " Ssz........p ", " ............ ", " p.......t... ", " .....X...... "],
    warps: [{ x: 6, y: 9, to: "oc100", tx: 4, ty: 13, dir: "down" }],
    npcs: [
      { id: "o100k_bacon", x: 3, y: 2, look: LOOK.bacon, dir: "down", name: "BaconBrother", talk: baconTalk },
      { id: "o100k_tim", x: 4, y: 4, look: LOOK.boss, dir: "up", name: "Timrek", show: "arr_oc100", hide: "oc100Timrek", talk: cafeTimrek },
      { id: "o100k_a", x: 2, y: 7, look: LOOK.woman, dir: "up", talk: ["I ordered a coffee here every morning for 100 days.", "I got an iced tea every morning for 100 days. I've made my peace with it."] },
      { id: "o100k_b", x: 10, y: 4, look: LOOK.suit, dir: "left", talk: "My morning routine: wake up, check the call, Morning Coffee. Which is an iced tea. Back to the call." },
      { id: "o100k_c", x: 10, y: 7, look: LOOK.jogger, dir: "up", talk: ["BaconBrother explained why iced tea is the best drink ever made. It took forty minutes.", "I was convinced after five. I stayed for the other thirty-five."] },
    ],
    triggers: [{ x: 4, y: 5, w: 5, h: 4, when: () => flag("arr_oc100") && !flag("oc100Timrek"), run: cafeTimrek }],
  };
  async function baconTalk() {
    if (!flag("oc100Bacon")) {
      set("oc100Bacon");
      await say("Welcome to Morning Coffee! What can I get you? We have iced tea.", "BaconBrother");
      await say("Coffee? No. We don't do coffee. It's called Morning Coffee because that's when you drink the iced tea.", "BaconBrother");
      await say("Iced tea is the best drink ever made. Do you want to know why? Of course you do. It's cold. It's tea. Done.", "BaconBrother");
      await say("Here. On the house. Somebody left this disc on table three and never came back for it.", "BaconBrother");
      await S.give("disc45");
      await say("Disc 45 is Hot Soup. Which is the opposite of iced tea. I don't want it anywhere near my counter.", "BaconBrother");
      if (!flag("pin100")) await say("The tortoise-looking guy? Mortimer? He was in here last week. Ordered a coffee. Got an iced tea. Loved it. He headed for the BAC Studio.", "BaconBrother");
    }
    await say("What'll it be?", "BaconBrother");
    await M.shop(["icedtea", "sweettea", "endlesstea", "pastrino"]);
    await say("Come back tomorrow. Same order. It's always the same order.", "BaconBrother");
  }
  async function cafeTimrek() {
    if (flag("oc100Timrek")) return;
    set("oc100Timrek");
    const t = S.npc("o100k_tim"), b = S.npc("o100k_bacon");
    await say("One large coffee. Black. Like my heart. And my cape. Sort of. It's purple.", "Timrek");
    await say("We have iced tea.", "BaconBrother");
    await say("This is a COFFEE shop. It says MORNING COFFEE on the sign. In big letters.", "Timrek");
    await say("And it's morning. Here's your iced tea.", "BaconBrother");
    if (t) { S.faceP(t); await S.emote(t); }
    await say("...YOU. Following me, I see. Fine. Take this. My résumé.", "Timrek");
    await say("TIMREK THE TERRIBLE. Professional Host. Experience: hosting. Skills: hosting. References: available upon request. They're all me.", "Résumé");
    await say("And my business card. For when you need a host. Which will be soon. Because I'll be the only one left.", "Timrek");
    await say("TIMREK THE TERRIBLE - HOST. \"I'm always hosting.\" There's a phone number. It's just the word HOST, over and over.", "Business card");
    await say("Mortimer was here. He left with an iced tea. He's going to the BAC Studio to look at old footage. Or he already did. Either way, I'm closer than you.", "Timrek");
    if (b) S.faceP(b);
    await say("Your iced tea!", "BaconBrother");
    await say("...Keep it.", "Timrek");
    if (t) { await S.walk(t, "ddddd"); S.remove(t); }
    await say("He took the iced tea.", "BaconBrother");
  }

  // the BAC Studio: Finley and Samuel Seabury are trying to film the Utensils Minus commercial
  MAPS.oc100_studio = {
    name: "BAC Studio", outdoor: false, music: "gymBuilding",
    legend: {
      " ": VOID, A: wall("o_wT"), a: wall("o_wB"), M: wall("oc_monitor", "A monitor. It's showing the Utensils Minus commercial. Mostly static."),
      ".": floor("o_floor"), c: floor("o_carpet"), X: floor("o_mat"), B: counter("oc_board", "The mixing board. Every slider is labeled \"MORE SPOON.\""),
      K: wall("oc_tvcam", "A big TV camera. A sticky note on it says \"CAMERA 1. DO NOT USE IF GLOWING.\""), s: floor("e4_stage"), C: wall("e4_curtain", "A red curtain. Behind it: a giant cereal bowl. They're filming on Bowl Beach today."),
      P: wall("o_plant", "A plant wearing a tiny headset."), S: wall("tl_server", "Hard drives full of old BAC footage. Day 1 through day 100. One is labeled \"DO NOT DELETE. SERIOUSLY.\""),
    },
    rows: [" AAAAAAAAAAAAA ", " aMMaMMaCCCCCa ", " BBB.B..sssss. ", " ......cssssss ", " K.....ccccccP ", " ............. ", " S...........P ", " S............ ", " ............. ", " ......X...... ", " ......X...... "],
    warps: [{ x: 7, y: 10, to: "oc100", tx: 25, ty: 13, dir: "down" }],
    npcs: [
      { id: "o100s_fin", x: 4, y: 3, look: LOOK.finley, dir: "down", name: "Finley", hide: "oc100Tuned", talk: studioTalk },
      { id: "o100s_sam", x: 6, y: 3, look: LOOK.samuel, dir: "down", name: "Samuel Seabury", hide: "oc100Tuned", talk: studioTalk },
      { id: "o100s_fin2", x: 4, y: 3, look: LOOK.finley, dir: "down", name: "Finley", show: "pin100", talk: ["I'm Finley. That's... not here right now. Samuel's editing the commercial.", "Want to see the old 100-day footage? It's on those drives. All 2,400 hours. Bring snacks."] },
      { id: "o100s_crew", x: 11, y: 6, look: LOOK.crew, dir: "left", talk: () => flag("oc100Tuned") ? "Finley and Samuel are already out on Bowl Beach. North, through Fruit Loop Lagoon. If the bridge is done. It's never done." : "We're trying to film the Utensils Minus commercial. The feed from Bowl Beach keeps breaking up." },
      { id: "o100s_ed", x: 2, y: 7, look: LOOK.gamer, dir: "right", talk: ["I edit the BAC videos. Well, I edit the edits.", "Somebody in the old call said \"take it away\" on day 100, so we cut to the next scene. We've been cutting to it ever since."] },
    ],
  };
  async function studioTalk() {
    if (flag("oc100Tuned")) return;
    const f = S.npc("o100s_fin"), s = S.npc("o100s_sam");
    if (f) S.faceP(f); if (s) S.faceP(s);
    if (!flag("oc100Met")) {
      set("oc100Met");
      await say("Ah, a visitor! I'm Finley. That's Samuel Seabury. We're friends.", "Finley");
      await say("I'm Samuel Seabury. That's Finley. We're friends. We run the BAC Studio. All 100 days of footage are in here.", "Samuel Seabury");
      await say("A tortoise-looking man watched every single day of it. Took him all week. He said \"self-reflection\" a lot. Then he went out to Bowl Beach.", "Finley");
      await say("Which is where WE should be. We're filming the Utensils Minus commercial out there. But the feed keeps breaking up.", "Finley");
      await say("Three feeds: Camera 1, Camera 2 and the audio. Tune all three and we can shoot. That's the trial. Bad Reception.", "Samuel Seabury");
    } else await say("Ready to fix the reception? Three feeds. Turn the dial until the picture's clear and hold it there.", "Finley");
    if (!(await M.yesno("Tune the feeds?"))) { await say("Take your time. The commercial's not going anywhere. It's a commercial for spoons.", "Finley"); return; }
    const ok = await badReception();
    if (!ok) { await say("The signal's still breaking up. Come try again whenever you're ready.", "Samuel Seabury"); return; }
    set("oc100Tuned");
    M.sfx && M.sfx("item");
    await say("Crystal clear! Look at that spoon. Look at it! Hey, look!", "Finley");
    await say("To Bowl Beach! It's north, past Fruit Loop Lagoon. We'll set up. Meet us on the set.", "Samuel Seabury");
    await say("Oh. The bridge. It's not done.", "Finley");
    await say("It's never done. There's a builder at the bridge who needs three planks. They wash up all over the lagoon.", "Samuel Seabury");
    await M.fade(true, 16);
    for (const n of [f, s]) if (n) S.remove(n);
    await M.fade(false, 16);
    M.toast("Meet Finley and Samuel on the set at Bowl Beach.", { life: 200 });
  }

  /* ---------- Trial 2: Bad Reception (Finley and Samuel Seabury) ---------- */
  const FEEDS = [
    ["CAMERA 1", ["UTENSILS MINUS.", "THE HANDLE-LESS SPOON.", "HEY, LOOK!"], 0, 0],
    ["CAMERA 2", ["NOW IN 17 STATES.", "ILLINOIS ISN'T ONE.", "IT GOT HIGHLIGHTED ANYWAY."], 7, 0.012],
    ["AUDIO", ["DO NOT USE IF GLOWING.", "HANDLES SOLD SEPARATELY.", "HEY, LOOK! HEY, LOOK!"], 13, 0.02],
  ];
  const GARB = "#%&@*?!=+~^";
  function badReception() {
    const st = M.ocTune = { ch: 0, d: 50, v: 0, t: 0, lock: 0, time: 0, target: 0, base: 0, done: false, msg: 0, fail: 0 };
    const newFeed = () => { st.base = 15 + Math.random() * 70; st.d = st.base > 50 ? 8 + Math.random() * 20 : 72 + Math.random() * 20; st.time = 30 * 60; st.lock = 0; st.t = 0; };
    newFeed();
    return M.push({
      update(I) {
        st.t++;
        if (st.msg > 0) { st.msg--; if (!st.msg && st.done) M.finish(this, true); return; }
        const [, , amp, spd] = FEEDS[st.ch];
        st.target = Math.max(4, Math.min(96, st.base + Math.sin(st.t * spd) * amp + Math.sin(st.t * spd * 2.7 + 1) * amp * 0.35));
        const L = I.held ? I.held("left") : I.down && I.down("left"), Rt = I.held ? I.held("right") : I.down && I.down("right");
        if (L || Rt) st.v = Math.min(1.6, st.v + 0.06); else st.v = 0.25;
        if (L) st.d = Math.max(0, st.d - st.v); if (Rt) st.d = Math.min(100, st.d + st.v);
        if (I.hit("b")) { M.sfx && M.sfx("back"); M.finish(this, false); return; }
        const dist = Math.abs(st.d - st.target);
        if (dist <= 3.5) st.lock++; else st.lock = Math.max(0, st.lock - 2);
        if (st.t % 9 === 0 && dist < 25) M.sfx && M.sfx(dist <= 3.5 ? "select" : "move");
        if (st.lock >= 70) {
          M.sfx && M.sfx("item"); st.ch++; st.msg = 70;
          if (st.ch >= FEEDS.length) { st.done = true; st.ch = FEEDS.length - 1; } else newFeed();
          return;
        }
        if (--st.time <= 0) { st.fail++; M.sfx && M.sfx("back"); st.msg = 80; st.failMsg = true; newFeed(); }
      },
      draw() {
        const [name, lines] = FEEDS[st.ch], dist = Math.abs(st.d - st.target), clear = st.msg && !st.failMsg ? 1 : Math.max(0, 1 - dist / 28);
        M.rect(0, 0, 240, 160, "#1c1c26");
        for (let x = 0; x < 240; x += 24) M.rect(x, 0, 12, 4, "#2a2a38");
        // the monitor
        M.rect(34, 8, 172, 92, "#3a3a48"); M.rect(36, 10, 168, 88, "#101018"); M.rect(40, 14, 160, 80, clear > 0.85 ? "#78c0f0" : "#4a6080");
        if (clear > 0.3) {   // the commercial: each feed has its own shot
          const k = clear > 0.6, spoon = (cx, cy, glow) => {   // a Handle-less Spoon: just the bowl, on a little stand
            const rows = [[8, 16], [4, 24], [2, 28], [1, 30], [1, 30], [2, 28], [4, 24], [7, 18], [11, 10]];
            if (glow) M.rect(cx - 19, cy - 4, 38, 30, (st.t >> 3) % 2 ? "#f8f0a0" : "#e8e070");
            rows.forEach(([x, w], y) => { M.rect(cx - 16 + x, cy + y * 2, w, 2, "#28303c"); M.rect(cx - 15 + x, cy + y * 2, w - 2, 2, y < 2 ? "#ffffff" : y < 5 ? (k ? "#d8d8e8" : "#a8a8b8") : (k ? "#a8a8c0" : "#7a7a8a")); });
            M.rect(cx - 9, cy + 3, 6, 3, "#ffffff"); M.rect(cx - 4, cy + 18, 8, 6, "#7a5030"); M.rect(cx - 12, cy + 24, 24, 3, "#5a3a20");
          };
          if (st.ch === 0) spoon(120, 34, false);
          else if (st.ch === 1) {   // the map: 17 states lit up... and Illinois, highlighted anyway
            const cells = [[0, 0, 3], [3, 0, 4], [7, 0, 3], [10, 0, 4], [0, 1, 4], [4, 1, 3], [7, 1, 2], [9, 1, 5], [0, 2, 3], [3, 2, 4], [7, 2, 2], [9, 2, 4], [1, 3, 4], [5, 3, 3], [8, 3, 2], [10, 3, 3], [2, 4, 5], [7, 4, 3], [10, 4, 2]];
            cells.forEach(([x, y, w], i) => { const il = i === 6, lit = !il && i % 2 === 0; M.rect(70 + x * 7, 26 + y * 8, w * 7 - 1, 7, il ? ((st.t >> 4) % 2 ? "#f8d030" : "#f8a030") : lit ? "#58b868" : (k ? "#e8e0c8" : "#a8a090")); });
            M.text("IL", 70 + 7 * 7 + 1, 26 + 8 - 1, "#28303c");
          } else {   // the audio feed: sound bars, and a spoon that is glowing (do not use it)
            spoon(150, 30, true);
            for (let i = 0; i < 9; i++) { const hgt = 4 + Math.abs(Math.sin(st.t * 0.2 + i * 0.9)) * 26 * clear; M.rect(52 + i * 7, 66 - hgt, 5, hgt, "#38b848"); }
          }
        }
        const n = Math.max(0, Math.round((1 - clear) * 420)), seed = Math.floor(st.t / 3);
        for (let i = 0; i < n; i++) { const r = ((seed * 9301 + i * 49297) % 233280) / 233280, r2 = ((seed * 4271 + i * 7919) % 104729) / 104729; M.rect(40 + Math.floor(r * 158), 14 + Math.floor(r2 * 78), 2, 1, (i % 3) ? "#d8d8e0" : "#585868"); }
        if (clear < 0.5 && (st.t >> 2) % 2) M.rect(40, 14 + (st.t * 7) % 78, 160, 2, "#c8c8d0");
        const line = lines[Math.floor(st.t / 90) % lines.length];
        let shown = ""; for (let i = 0; i < line.length; i++) { const r = ((seed * 31 + i * 97) % 101) / 101; shown += line[i] !== " " && r > clear * 1.15 ? GARB[(seed + i) % GARB.length] : line[i]; }
        M.rect(40, 76, 160, 14, "#000000aa".slice(0, 7));
        M.text(shown, 120 - (M.textW ? M.textW(shown) : shown.length * 6) / 2, 78, "#f8f8f8");
        M.text(name, 44, 16, clear > 0.85 ? "#203040" : "#f8f8f8");
        // the dial
        M.box(0, 104, 240, 56);
        M.text("FEED " + (st.ch + 1) + "/3", 10, 110);
        const secs = Math.ceil(st.time / 60); M.text(secs + "s", 206, 110, secs <= 8 ? "#d83030" : undefined);
        M.rect(20, 128, 200, 4, "#585868"); for (let i = 0; i <= 10; i++) M.rect(20 + i * 20, i % 5 ? 126 : 124, 1, i % 5 ? 8 : 12, "#383848");
        const nx = 20 + st.d * 2; M.rect(nx - 2, 120, 5, 16, "#d83030"); M.rect(nx - 1, 118, 3, 2, "#d83030");
        // signal bars and the hold meter
        for (let i = 0; i < 5; i++) M.rect(100 + i * 7, 116 - i * 2, 5, 4 + i * 2, clear > (i + 0.5) / 5 ? "#38b848" : "#b8b8c0");
        M.rect(150, 110, 44, 6, "#b8b8c0"); M.rect(150, 110, Math.round(44 * Math.min(1, st.lock / 70)), 6, "#38b848");
        M.text(st.msg ? (st.failMsg ? "SIGNAL LOST! AGAIN!" : st.done ? "ALL FEEDS CLEAR!" : "LOCKED IN!") : "LEFT/RIGHT: TURN   HOLD IT CLEAR", 10, 142, st.msg && st.failMsg ? "#d83030" : undefined);
        if (st.msg === 1) st.failMsg = false;
      },
    });
  }

  // Fruit Loop Lagoon: Fruit Loops on the water, rapids, and three planks for the bridge
  const LAGOON = isle({
    o: { t: "oc_loop", water: 1, enc: "water" }, O: { t: "oc_loop2", water: 1, enc: "water" },
    ">": { t: "oc_rapR", water: 1, belt: "right" }, "<": { t: "oc_rapL", water: 1, belt: "left" }, "^": { t: "oc_rapU", water: 1, belt: "up" }, v: { t: "oc_rapD", water: 1, belt: "down" },
    G: { t: "oc_gap", solid: 1, say: "NO! BRANDON, YOU DIDN'T COMPLETE THE BRIDGE!\n(Three planks are missing.)", opens: "oc100Bridge", to: "B" },
    R: { t: "oc_rough", solid: 1, say: "The current is way too strong to surf here." },
  });
  MAPS.oc100_route = {
    name: "Fruit Loop Lagoon", music: "route1", legend: LAGOON, border: "tree",
    rows: [
      "TTTTTTTTTTTBBTTTTTTTTTTTTT",
      "TRRRRRRRRRRGGRRRRRRRRRRRRT",
      "TRRRRRRRRRRGGRRRRRRRRRRRRT",
      "TRRRRRRRRRRGGRRRRRRRRRRRRT",
      "TKKKKKKKKKK..KKKKKKKKKKKKT",
      'T....""""".....""""".....T',
      'T.Y..""""".....""""".Y...T',
      "T........................T",
      "T~~~~o~~~~~...~~~~v~~~~~~T",
      "T~~O~~~~~~~...~~~RvR~~O~~T",
      "T~~~~~~~~o~...~~~RvR~~~~~T",
      "T~o~~~~~~~~...~~RR::RR~~~T",
      "T~~~~~~~~~~...~~~RvRR~~~~T",
      "T~~O~~~~~~~...~~~~v~~~~o~T",
      "T~~~~~~~o~~...~~~~~~O~~~~T",
      "T::::::::::::::::::::::::T",
      'T..""""....".......""""..T',
      'T..""""....".......""""..T',
      'T..........".............T',
      "TLLLLLLLL....LLLLLLLLLLLLT",
      "T........................T",
      'T.Y..""""""....""""""..Y.T',
      'T....""""""....""""""....T',
      "T........................T",
      "T~~~~~~~~~~...~~~~~~~~~~~T",
      "T~~O~~~~o~~...~~~~~~::~~~T",
      "T~~~~~~~~~~...~~o~~~::~O~T",
      "T~~~~~~~~~~...~~~~~~~~~~~T",
      "T::::::::::::::::::::::::T",
      'T....""""..........""""..T',
      'T.Y..""""..........""""..T',
      "T........................T",
      "TTTTTTTTTT....TTTTTTTTTTTT",
    ],
    conn: { s: { map: "oc100", off: -4 }, n: { map: "oc100_beach", off: -2 } },
    signs: [
      { x: 9, y: 31, text: "FRUIT LOOP LAGOON\nThe Fruit Loops are BACemon. Please do not eat them." },
      { x: 10, y: 5, text: "BRIDGE TO BOWL BEACH\nStatus: almost done. (It has said this since day 12.)" },
    ],
    wild: {
      grass: { lv: [55, 59], mons: [["loopling", 20], ["credicalf", 14], ["fizzwork", 12], ["pixling", 10], ["snapcrab", 10], ["clickit", 8], ["resumite", 8], ["fanlet", 8], ["doubleclick", 4], ["incredibull", 3], ["cerealoop", 3]] },
      water: { lv: [54, 58], mons: [["loopling", 40], ["newtwist", 25], ["snapcrab", 15], ["zeroctopus", 15], ["cerealoop", 5]] },
    },
    items: [{ x: 1, y: 18, item: "ultracall" }, { x: 24, y: 29, item: "zebrabread" }, { x: 23, y: 7, item: "maxdnd" }],
    hidden: [{ x: 12, y: 16, item: "luckybagel" }, { x: 2, y: 28, item: "maxrejoin" }],
    npcs: [
      // the planks: one out on the Fruit Loop island, one at the end of the rapids, one a swimmer found
      { id: "o100r_p1", x: 21, y: 26, sprite: "plank", still: true, name: "Plank", hide: "oc100P1", talk: () => plank("oc100P1") },
      { id: "o100r_p2", x: 19, y: 11, sprite: "plank", still: true, name: "Plank", hide: "oc100P2", talk: () => plank("oc100P2") },
      { id: "o100r_build", x: 13, y: 5, look: LOOK.builder, dir: "up", name: "Builder", hide: "oc100Bridge", talk: builderTalk },
      { id: "o100r_pv", x: 10, y: 6, look: LOOK.pvper, dir: "right", name: "PVPer", talk: async () => { if (flag("oc100Bridge")) { await say("It's done. The bridge is done. I don't have anything to yell at anymore.", "PVPer"); return; } await say("Every time I look at that bridge, I have to yell it.", "PVPer"); await say("NO! BRANDON, YOU DIDN'T COMPLETE THE BRIDGE!", "PVPer"); await say("...It's from a PVPHQ duel. Somebody yelled it in the old call. Now it's what you yell at any bridge that isn't done.", "PVPer"); } },
      { id: "o100r_t1", x: 6, y: 30, look: LOOK.girl, dir: "right", sight: 4, trainer: { id: "o100r_t1", cls: "picnicker", name: "Fiona", team: [["loopling", 57], ["loopling", 57], ["cerealoop", 59]], money: 1770, intro: "Fruit Loops! In the lagoon! They're my favorite cereal AND my favorite BACemon!", lose: "Soggy...", after: "Never put milk on a Loopling. It gets very upset." } },
      { id: "o100r_t2", x: 19, y: 23, look: LOOK.suit2, dir: "left", sight: 3, trainer: { id: "o100r_t2", cls: "caller", name: "Dale", team: [["credicalf", 57], ["incredibull", 59]], money: 1770, intro: "You think you're incredible? There's never two incredible!", lose: "There's only incredible. And it was you.", after: "I've been on this route since day 100. I'm still not tired. That's a lie. I'm very tired." } },
      { id: "o100r_t3", x: 3, y: 17, look: LOOK.umrep, dir: "right", sight: 3, trainer: { id: "o100r_t3", cls: "caller", name: "Rep Rhonda", team: [["pixling", 57], ["fillbucket", 58], ["lowbatt", 57]], money: 1740, intro: "Have you tried the Handle-less Spoon? Now in 17 states! Battle me and I'll tell you which ones!", lose: "Do not use if glowing! ...Wait, that's not the line.", after: "The 17 states? Honestly? Nobody at Utensils Minus knows. We just say 17." } },
      { id: "o100r_t4", x: 21, y: 18, look: LOOK.jogger, dir: "down", sight: 4, trainer: { id: "o100r_t4", cls: "camper", name: "Mo", team: [["fizzwork", 58], ["fizzwork", 58]], money: 1740, intro: "Morning run! Morning coffee! Morning battle!", lose: "I need a morning iced tea.", after: "BaconBrother doesn't sell coffee. I run here every morning anyway. It's about the journey." } },
      { id: "o100r_t5", x: 3, y: 6, look: LOOK.swimmer || LOOK.surfer, dir: "right", sight: 3, trainer: { id: "o100r_t5", cls: "swimmer", name: "Wade", team: [["snapcrab", 58], ["newtwist", 58], ["zeroctopus", 57]], money: 1740, intro: "I was surfing the rapids and found a plank! Want it? Battle first!", lose: "Okay, okay! The plank's yours!", after: "The current at the top of the lagoon only goes one way. Ride it and see where it drops you.", onWin: async () => { if (!flag("oc100P3")) { await say("A deal's a deal. Here's the plank. It came off the bridge, I think. Most things around here did.", "Wade"); await plank("oc100P3", true); } } } },
      { id: "o100r_t6", x: 18, y: 5, look: LOOK.artist, dir: "left", sight: 3, trainer: { id: "o100r_t6", cls: "caller", name: "Ivy", team: [["resumite", 58], ["resumite", 58], ["resumoth", 60]], money: 1800, intro: "A man in a purple cape left these résumés all over the beach. They hatched!", lose: "My résumé needs work.", after: "Every Resumite has the same thing written on it: \"Experience: hosting.\"" } },
    ],
  };
  async function plank(f, given) {
    if (flag(f)) return;
    set(f);
    const n = ["oc100P1", "oc100P2", "oc100P3"].filter(k => flag(k)).length;
    M.sfx && M.sfx("item");
    await say("{p} found a wooden plank!" + (given ? "" : " It washed up from the bridge."));
    await say(n >= 3 ? "That's all three planks! Take them to the builder at the bridge." : "Planks: " + n + " of 3.");
    if (!given) { const e = S.npc(f === "oc100P1" ? "o100r_p1" : "o100r_p2"); if (e) S.remove(e); }
  }
  async function builderTalk() {
    const n = ["oc100P1", "oc100P2", "oc100P3"].filter(k => flag(k)).length;
    if (n < 3) {
      await say("This bridge goes to Bowl Beach. It's almost done! It's been almost done since day 12.", "Builder");
      await say("I'm three planks short. They keep washing away into the lagoon. One's out on the island with the Fruit Loops. One goes wherever the rapids go.", "Builder");
      await say("And a swimmer by the lagoon said he found one. Bring me all three. Planks: " + n + " of 3.", "Builder");
      return;
    }
    await say("Three planks! You found all three! Okay. Stand back.", "Builder");
    const m = M.curMap();
    M.sfx && M.sfx("smash"); M.shakeT = 20;
    for (let y = 1; y <= 3; y++) for (const x of [11, 12]) M.setTileSave(m, x, y, "B");
    set("oc100Bridge");
    await say("The bridge to Bowl Beach is complete!");
    await say("Finished! Done! Complete! Nobody can yell at this bridge ever again.", "Builder");
    const pv = S.npc("o100r_pv"); if (pv) { S.faceP(pv); await say("...Aww.", "PVPer"); }
    const b = S.npc("o100r_build"); if (b) { await S.walk(b, "rr"); S.remove(b); }
  }

  // Bowl Beach: the commercial set, the Biggest Fan, and a grotto full of things you shouldn't use if they're glowing
  MAPS.oc100_beach = {
    name: "Bowl Beach", music: "mccIsland", legend: isle({ "S": { t: "oc_spoon", solid: 1, say: "A giant Handle-less Spoon, stuck in the sand like a statue. It's part of the set." }, s: { t: "e4_stage" } }), border: "water",
    rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~::::::::::::::::::::::~~~",
      "~~::::::::::::::::::::::::~~",
      "~::::S::ssssssssssss::S::::~",
      "~::::::ssssssssssssss::::::~",
      "~:y::::ssssssssssssss:::::y~",
      "~::::::ssssssssssssss::::::~",
      "~::::S::ssssssssssss::S::::~",
      "~::::::::::::::::::::::::::~",
      'K::""""::::::::::::::"""":KK',
      'K::""""::::::::::::::"""":KK',
      "KK:::::::::::::::::::::::KKK",
      "KK........::::::.........KKK",
      'KK..""""..........""""...KKK',
      'KK..""""..........""""...KKK',
      "KKK........Y.....Y......KKKK",
      "KKKK.........::........KKKKK",
      "KKKKKKKKKKKKKBBKKKKKKKKKKKKK",
    ],
    conn: { s: { map: "oc100_route", off: 2 } },
    blds: [
      { x: 10, y: 3, w: 8, h: 3, kind: "ocbowl", say: ["A giant cereal bowl. The Fruit Loops are as big as tires.", "Something in the milk is moving."] },
      { x: 2, y: 12, w: 4, h: 3, kind: "cavemouth", door: 2, to: "oc100_grotto", tx: 7, ty: 10, say: "A cave. A sign by the entrance says DO NOT USE IF GLOWING. The cave is glowing." },
      { x: 20, y: 9, w: 5, h: 4, kind: "ochut", sign: "BIG FAN", roofC: "#68c8e8", roofD: "#3898b8", door: 2, to: "oc100_fan", tx: 4, ty: 6 },
    ],
    signs: [{ x: 12, y: 16, text: "BOWL BEACH\nQuiet on set!" }],
    wild: {
      grass: { lv: [56, 60], mons: [["snapcrab", 18], ["fanlet", 16], ["loopling", 14], ["resumite", 12], ["fizzwork", 12], ["fillbucket", 6], ["pixling", 8], ["shutterclaw", 6], ["biggestfan", 4], ["resumoth", 4]] },
      water: { lv: [55, 60], mons: [["loopling", 35], ["snapcrab", 25], ["newtwist", 20], ["shutterclaw", 10], ["cerealoop", 10]] },
    },
    items: [{ x: 25, y: 3, item: "moonseed" }, { x: 2, y: 9, item: "ultracall" }],
    hidden: [{ x: 13, y: 9, item: "luckybagel" }],
    npcs: [
      { id: "o100b_fin", x: 12, y: 9, look: LOOK.finley, dir: "down", name: "Finley", show: "oc100Tuned", hide: "pin100", talk: setTalk },
      { id: "o100b_sam", x: 15, y: 9, look: LOOK.samuel, dir: "down", name: "Samuel Seabury", show: "oc100Tuned", hide: "pin100", talk: setTalk },
      { id: "o100b_t1", x: 5, y: 15, look: LOOK.photog, dir: "right", sight: 4, trainer: { id: "o100b_t1", cls: "tourist", name: "Gil", team: [["snapcrab", 58], ["shutterclaw", 60]], money: 1800, intro: "Did you get a picture? I got a picture! Look, it's right there!", lose: "Didn't get a picture of that.", after: "Snapcrab clicks its claws like a camera shutter. It's the best sound in the world." } },
      { id: "o100b_t2", x: 20, y: 14, look: LOOK.kid2, dir: "left", sight: 4, trainer: { id: "o100b_t2", cls: "kid", name: "Tate", team: [["fanlet", 58], ["fanlet", 58], ["biggestfan", 60]], money: 1200, intro: "I'm BAC's second biggest fan! The biggest fan lives in that house!", lose: "Okay, maybe third biggest.", after: "The biggest fan has a giant fan. Like, an actual fan. It's very windy in there." } },
      { id: "o100b_t3", x: 24, y: 6, look: LOOK.raver, dir: "left", sight: 3, trainer: { id: "o100b_t3", cls: "raver", name: "Kai", team: [["fizzwork", 59], ["midnova", 61]], money: 1830, intro: "Do you ever feel like a firework? Battle me and find out!", lose: "Fizzled out.", after: "On day 100, somebody set off fireworks in the call. Well. The sound of fireworks. From a YouTube video." } },
      { id: "o100b_t4", x: 3, y: 5, look: LOOK.suit, dir: "right", sight: 4, trainer: { id: "o100b_t4", cls: "ace", name: "Rhea", team: [["cerealoop", 60], ["doubleclick", 60], ["incredibull", 61]], money: 2440, intro: "Quiet on set! ...I'm not on the crew. I just like saying it. Battle!", lose: "Cut! Cut!", after: "That's a wrap. On me. I'm wrapped." } },
      { id: "o100b_cat", x: 21, y: 4, sprite: "cat", name: "Cat", show: "oc100CatOn", hide: "oc100Cat", talk: () => M.ocCatFound && M.ocCatFound("oc100") },
    ],
    triggers: [{ x: 8, y: 6, w: 12, h: 3, when: () => flag("oc100Tuned") && !flag("pin100"), run: setScene }],
  };
  async function setTalk() { if (!flag("pin100")) await say("Step onto the set when you're ready. Quiet on set!", "Finley"); }
  async function setScene() {
    if (flag("pin100")) return;
    const f = S.npc("o100b_fin"), s = S.npc("o100b_sam");
    if (f) S.faceP(f);
    await say("You made it! And you fixed the bridge! Nobody's ever fixed the bridge.", "Finley");
    await say("Okay. Quiet on set. Utensils Minus commercial, take one. And... action!", "Samuel Seabury");
    await say("Utensils Minus. The Handle-less Spoon. Now in 17 states. Hey, look!", "Finley");
    M.shakeT = 30; M.sfx && M.sfx("run");
    await say("The giant cereal bowl is shaking!");
    await say("CUT! CUT! Something's in the milk! It's huge! It's the Host of the call!", "Samuel Seabury");
    const res = await S.wild("cerealoop", 63, { host: true, row: "trial100", boost: { spa: 1, spd: 1, spe: 1 }, canRun: false, music: "boss" });
    if (res !== "win") { await say("Take five, everybody. We'll go again when you're ready.", "Finley"); return; }
    set("pin100"); set("trial100");
    await say("And... CUT! That's a wrap! That was the best take we've ever had!", "Finley");
    await say("We're putting that in the commercial. The whole fight. Utensils Minus is going to love it.", "Samuel Seabury");
    await S.give("pin100");
    await say("The 100 Days Pin. For surviving the reception, the bridge and a giant bowl of cereal.", "Finley");
    await S.give("disc43");
    await say("Disc 43 is So Funny. It makes the other side laugh so hard they get confused. Timrek laughs like that. A lot.", "Samuel Seabury");
    await say("Oh! The tortoise-looking man. Mortimer. He watched the end of the old call on our drives. Day 143. The day it ended.", "Finley");
    await say("He said: \"I'm going back to where it ended.\" Then he took the boat out into the fog. To the Old Call itself.", "Samuel Seabury");
    M.toast("The Old Call boat can now go to The Old Call.", { life: 200 });
  }
  // the Biggest Fan's house: a very big fan
  house("oc100_fan", "The Biggest Fan's House", ["oc100_beach", 22, 13], [
    { id: "o100f_fan", x: 5, y: 3, look: LOOK.fanboy, dir: "down", name: "The Biggest Fan", talk: biggestFan },
  ]);
  async function biggestFan() {
    if (flag("oc100Fan")) { await say("Every BAC video, I've watched a hundred times. A hundred days, a hundred times. It's math.", "The Biggest Fan"); return; }
    await say("I'm BAC's biggest fan! The BIGGEST! I have a giant fan to prove it!", "The Biggest Fan");
    await say("You know what would make me even bigger? Seeing a Biggestfan. The BACemon. Up close.", "The Biggest Fan");
    const has = M.G.party.some(m => m.id === "biggestfan");
    if (!has) { await say("Fanlet turns into one when it's strong enough. Bring a Biggestfan in your party and I'll give you something!", "The Biggest Fan"); return; }
    await say("THAT'S A BIGGESTFAN! It's so big! It's the biggest! I'm going to write it fan mail!", "The Biggest Fan");
    set("oc100Fan");
    await S.give("disc48");
    await say("Disc 48 is Fan Mail! It's so much fan mail that the other side gets confused. I've sent BAC a lot of fan mail.", "The Biggest Fan");
  }
  // the Glowing Grotto: DO NOT USE IF GLOWING (the glowing rocks are BACemon)
  const GROTTO = Object.assign({}, CAVE, { g: { t: "oc_glow", solid: 1 }, Z: { t: "oc_warn", solid: 1, say: "A warning sign: DO NOT USE IF GLOWING." } });
  MAPS.oc100_grotto = {
    name: "Glowing Grotto", outdoor: false, music: "wacroad", legend: GROTTO,
    rows: [
      "CCCCCCCCCCCCCCCC",
      "CccZccccccccZccC",
      "CceeeccccceeeecC",
      "CceeecccccceeecC",
      "CCcccCCCCCcccccC",
      "CccccccccccccccC",
      "CceeecccccceeecC",
      "CceeecccccceeecC",
      "CcccccccccccccrC",
      "CCCCCCCccCCCCCCC",
      "CCCCCCCXXCCCCCCC",
      "CCCCCCCCCCCCCCCC",
    ],
    warps: [{ x: 7, y: 10, to: "oc100_beach", tx: 4, ty: 15, dir: "down" }, { x: 8, y: 10, to: "oc100_beach", tx: 4, ty: 15, dir: "down" }],
    wild: { cave: { lv: [57, 61], mons: [["lowbatt", 25], ["fullcharge", 15], ["fizzwork", 20], ["goobling", 15], ["clickit", 10], ["doubleclick", 10], ["midnova", 5]] } },
    items: [{ x: 14, y: 2, item: "maxrejoin" }, { x: 1, y: 8, item: "luckybagel" }],
    hidden: [{ x: 14, y: 7, item: "zebrabread" }],
    npcs: [
      { id: "o100g_1", x: 7, y: 2, sprite: "glowrock", still: true, name: "Glowing rock", hide: "o100g1", talk: () => glowRock("o100g1", "fullcharge", 60) },
      { id: "o100g_2", x: 8, y: 5, sprite: "glowrock", still: true, name: "Glowing rock", hide: "o100g2", talk: () => glowRock("o100g2", "lowbatt", 59) },
      { id: "o100g_3", x: 9, y: 7, sprite: "glowrock", still: true, name: "Glowing rock", hide: "o100g3", talk: () => glowRock("o100g3", "midnova", 60) },
    ],
  };
  async function glowRock(f, id, lv) {
    await say("It's glowing.");
    if (!(await M.yesno("Use it anyway?"))) { await say("Good call. DO NOT USE IF GLOWING."); return; }
    await say("You used it anyway! It was a BACemon!");
    set(f);
    const e = S.npc(f.replace("o100g", "o100g_")); if (e) S.remove(e);
    await S.wild(id, lv);
  }

  /* ---------- Peter's cat ("Heat", BAC 2): it got into the heater again, then it ran off. Three times. ---------- */
  async function giftMon(sp, lv, place) {
    const m = BATTLE.mk(sp, lv, { met: { map: place, lv } }), r = M.addMon(m);
    M.sfx && M.sfx("keyitem");
    await say("{p} got " + DATA.SPECIES[sp].name + "!");
    if (r.where === "box") await say(DATA.SPECIES[sp].name + " was sent to Box " + (r.box + 1) + " on the PC.");
  }
  M.ocCatTalk = async function () {
    const P = "Peter";
    if (flag("ocCatDone")) { await say("She's home for good. She sleeps next to the heater now. Not in it. Next to it. Progress.", P); return; }
    if (!flag("oc100CatOn")) {
      set("oc100CatOn");
      await say("Oh, hi. Sorry, it's warm in here. My cat got into the heater again.", P);
      await say("She's fine! She always gets out. Then she runs off. I think she went to Bowl Beach. She loves the giant spoon.", P);
      await say("If you see her, she'll come home. She just wants somebody to find her. It's a whole thing.", P);
      return;
    }
    if (!flag("oc100Cat")) { await say("No luck? Bowl Beach. North, past the lagoon. Look near the giant spoons.", P); return; }
    if (!flag("oc143CatOn")) {
      set("oc143CatOn");
      await say("She came home! Thank you! She went straight for the heater. Of course.", P);
      await say("...And she's gone again. She jumped on the Old Call boat. She LOVES boats.", P);
      await say("If you're going out to the Old Call, keep an eye out. She hides in the weirdest places.", P);
      return;
    }
    if (!flag("oc143Cat")) { await say("She's somewhere on the Old Call. Foggy place. She'll be somewhere warm. She always is.", P); return; }
    if (!flag("ocnyCatOn")) {
      set("ocnyCatOn");
      await say("You found her again! She's home! She's... on the boat again. To New Year's Isle this time.", P);
      await say("She hates fireworks. So she's probably hiding somewhere quiet over there. Please?", P);
      return;
    }
    if (!flag("ocnyCat")) { await say("New Year's Isle. Somewhere quiet. Away from the fireworks.", P); return; }
    set("ocCatDone");
    await say("Three times! You found her three times! She's home, and she says she's staying. I asked.", P);
    await say("Also, surprise: she had kittens. In the heater. They're fine. They're warm. VERY warm.", P);
    await say("This one keeps hiding behind the curtains. I think it wants to go with you.", P);
    await giftMon("peekitten", 40, "Peter's Beach House");
    await say("Peekitten loves to hide. Just like her mom. Check the heater first.", P);
  };
  M.ocCatFound = async function (isl) {
    const f = isl + "Cat"; if (flag(f)) return;
    const c = S.npc(isl === "oc100" ? "o100b_cat" : isl === "oc143" ? "o143_cat" : "ocny_cat");
    await say("Mrrrp?");
    await say("It's Peter's cat! She's very warm. She sniffs your hand, then runs off toward home.");
    set(f);
    if (c) { await S.walk(c, "dd"); S.remove(c); }
  };
  /* ================= island 3: The Old Call (143 days: where it ended) ================= */
  // fog drifting over everything out here
  const FOG = (ctx) => { const t = M.frame || 0; ctx.fillStyle = "rgba(214,220,232,0.16)"; ctx.fillRect(0, 0, 240, 160); for (let i = 0; i < 7; i++) { const y = ((i * 41 + t * 0.12) % 210) - 30, x = Math.sin(t / 90 + i) * 30; ctx.fillStyle = "rgba(232,236,244,0.13)"; ctx.fillRect(x - 20, y, 280, 14 + (i % 3) * 6); } };
  A.FACADE.ocserver = (w, h) => {   // the Old Server: a gray box full of blinking lights
    const im = A.mk(w * T16, h * T16), W = w * T16, H = h * T16;
    R(im, 0, 6, W, H - 6, "#8a929e"); R(im, 0, 6, W, 2, "#b8c0cc"); R(im, 0, 0, W, 8, "#5a626e"); R(im, 0, H - 2, W, 2, "#4a525e");
    for (let x = 6; x < W - 6; x += 10) for (let y = 14; y < H - 22; y += 7) { R(im, x, y, 7, 5, "#3a424e"); R(im, x + 1, y + 1, 2, 1, (x + y) % 3 ? "#58e070" : "#f8d030"); R(im, x + 4, y + 1, 2, 1, (x * y) % 5 ? "#58e070" : "#e85050"); }
    R(im, 4, H - 22, W - 8, 9, "#2a323e"); if (A.signText) A.signText(im, "OLD SERVER", (W - A.signTextWidth("OLD SERVER")) >> 1, H - 22, A.hex("#c8f0d0"));
    const dx = (W >> 1) - 8; R(im, dx, H - 14, 16, 14, "#3a424e"); R(im, dx + 1, H - 13, 14, 13, "#6a8aa8"); R(im, dx + 7, H - 13, 1, 13, "#3a424e");
    return im;
  };
  A.FACADE.ocshrine = (w, h) => {   // a little stone shrine with a speaker on top (the call's last sound is in there)
    const im = A.mk(w * T16, h * T16), W = w * T16, H = h * T16;
    R(im, 2, 10, W - 4, H - 10, "#a8a090"); R(im, 2, 10, W - 4, 2, "#d0c8b8"); for (let y = 16; y < H; y += 6) R(im, 2, y, W - 4, 1, "#8a8274");
    R(im, 0, 6, W, 5, "#7a7468"); R(im, 4, 2, W - 8, 5, "#8a8478"); R(im, (W >> 1) - 5, 0, 10, 4, "#5a5448"); R(im, (W >> 1) - 3, 1, 6, 2, "#a8e0f8");
    const dx = (W >> 1) - 7; R(im, dx, H - 16, 14, 16, "#2a2830"); R(im, dx + 2, H - 14, 10, 14, "#3a3848"); R(im, dx + 4, H - 12, 6, 2, "#8a7ad8");
    return im;
  };
  A.addTile("oc_cable", im => { im.d.set(A.tile("tl_floor").d); R(im, 0, 5, 16, 2, "#2a3a4a"); R(im, 0, 11, 16, 1, "#4a2a2a"); R(im, 6, 0, 2, 16, "#2a4a3a"); R(im, 5, 4, 4, 4, "#3a4a5a"); });
  Object.assign(LOOK, {
    itguy: { style: "short", hair: "#3a2a1a", shirt: "#4a6a9a", pants: "#2a2a3a", acc: "round" },
    archivist: { style: "bun", hair: "#8a8a8a", shirt: "#6a5a8a", pants: "#3a3048", acc: "round" },
  });
  ISLANDS.find(o => o.id === "oc143").at = [15, 20];
  FLY.push(["oc143", "Last Ping", 4, 6]);
  MAPS.oc143 = {
    name: "Last Ping", town: 1, music: "hollow", legend: isle(), border: "water", overlay: FOG,
    rows: [
      "TTTTTTTTTTTTTT====TTTTTTTTTTTTTT",
      "T.............====.............T",
      "T.............====.............T",
      "T.............====.............T",
      "T.............====.............T",
      "T.............====.............T",
      "T...=.........PPPP.........=...T",
      "T...==========PPPP==========...T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "T...=.........PPPP.........=...T",
      "T...==========PPPP==========...T",
      "T.............PPPP.............T",
      "T.............PPPP.............T",
      "::y:::::::::::PPPP::::::::::y:::",
      "::::::::h:::::PPPP:::::h::::::::",
      "~~~~~~::::::::PPPP::::::~~~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    ],
    conn: { n: { map: "oc143_route", off: 4 } },
    blds: [
      { x: 2, y: 2, w: 5, h: 4, kind: "bacenter", door: 2, to: "oc143_center", tx: 7, ty: 8 },
      { x: 25, y: 2, w: 5, h: 4, kind: "exchange", door: 2, to: "oc143_mart", tx: 5, ty: 6 },
      { x: 2, y: 9, w: 5, h: 4, kind: "ochut", roofC: "#8a8a9a", roofD: "#5a5a6a", wallC: "#d8d8e0", door: 2, to: "oc143_sad", tx: 4, ty: 6 },
      { x: 25, y: 9, w: 5, h: 4, kind: "ochut", sign: "LOGS", roofC: "#9a8a6a", roofD: "#6a5a3a", wallC: "#e0d8c8", door: 2, to: "oc143_log", tx: 4, ty: 6 },
      { x: 19, y: 20, w: 5, h: 2, kind: "ocboat", say: "The Old Call boat. The fog is so thick you can barely see the flag." },
    ],
    signs: [
      { x: 13, y: 8, text: "LAST PING\nwhere the old call ended" },
      { x: 18, y: 15, text: "CALL ENDED.\n3,440 hours. 143 days. Somewhere around there." },
    ],
    npcs: [
      { id: "o143_cap", x: 18, y: 21, look: LOOK.captain, dir: "left", name: "Captain", talk: () => boatTrip("oc143") },
      { id: "o143_a", x: 9, y: 4, look: LOOK.islander2, move: "wander", range: 2, talk: ["This is where the old call ended. Right here. 3,440 hours.", "It's quiet now. Too quiet. Somebody say something."] },
      { id: "o143_b", x: 21, y: 11, look: LOOK.old, dir: "down", talk: async () => { await say("Mortimer? Mortimer, are you there?"); await say("...Sorry. Everyone here says that when it gets quiet. The fog makes you miss people."); } },
      { id: "o143_c", x: 10, y: 16, look: LOOK.kid2, dir: "right", talk: ["When the old call ended, it didn't make a sound. It just... faded out.", "My grandpa says a BACemon was born out of that last second. It lives in the shrine past the fields."] },
      { id: "o143_d", x: 26, y: 15, look: LOOK.man, dir: "left", talk: "Timrek waited at this exact spot for days after the call ended. Just waiting. For what? Nobody knows. Probably nothing." },
    ],
  };
  ARRIVE.oc143 = async () => {
    await say("The boat drifts into thick fog. The engine goes quiet. Everything goes quiet.");
    await say("This is it. The place where the old call ended. 3,440 hours. 143 days.");
    M.toast("You can now Fly to Last Ping.", { life: 160 });
  };
  center("oc143_center", "Last Ping", ["oc143", 4, 6], { npcs: [
    { id: "o143c_a", x: 2, y: 5, look: LOOK.caller1, dir: "right", talk: ["The nurse here has been on duty since day 143. She never left.", "She says it's because the call never really ends. It just gets quieter."] },
  ] });
  mart("oc143_mart", "Last Ping", ["oc143", 27, 6], () => ["ultracall", "sweettea", "endlesstea", "maxdnd", "rejoin", "cheeseburger", "leavecall", "maxrejoin", "moonseed"]);
  house("oc143_sad", "The Sad News House", ["oc143", 4, 13], [
    { id: "o143s_a", x: 2, y: 3, look: LOOK.woman, dir: "right", talk: ["We have some sad news to share with you.", "...That's what we said when the old call ended. We practiced it a lot. It still came out shaky."] },
    { id: "o143s_b", x: 6, y: 4, look: LOOK.man, dir: "left", talk: async () => { await say("Well, fiddlesticks."); await say("That's all I said when I heard. Fiddlesticks. My Fiddlestick plays a sad song every day at the time it ended."); } },
  ]);
  house("oc143_log", "Call Log Archive", ["oc143", 27, 13], [
    { id: "o143l_a", x: 4, y: 2, look: LOOK.archivist, dir: "down", name: "Archivist", talk: async () => {
      await say("Every message from the old call is filed in here. Day 1 to day 143.", "Archivist");
      await say("Day 1: \"Welcome in!\" Day 46: \"We did it!\" Day 100: \"We survived!\" Day 143: \"The call has ended.\"", "Archivist");
      await say("246 days? That was the next call. It hit 246 days. Somewhere around there. We don't file that one. It's still going.", "Archivist");
      if (!flag("pin143")) await say("A tortoise-looking man read the whole thing last week. He cried a little at day 100. Then he went to the Old Server.", "Archivist");
    } },
    { id: "o143l_b", x: 6, y: 4, look: LOOK.kid, dir: "left", talk: "I'm reading day 77. Somebody said \"Is that Ironman?\" forty times. It was not Ironman." },
  ]);

  // Static Fields: the fog gets thicker. The Old Server is at the top, the Fadeout Shrine off to the side
  MAPS.oc143_route = {
    name: "Static Fields", music: "hollow", legend: isle(), border: "tree", overlay: FOG,
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTT",
      "T........................T",
      "T........................T",
      "T........................T",
      "T........................T",
      "T........................T",
      "T......=======...........T",
      'T..""""".....=....""""".YT',
      'T..""""".....=...."""""..T',
      "T............=...........T",
      "T.Y..........=......~~~~.T",
      "T............=......~~~~.T",
      "TLLLLLLLLL...=..LLLLLLLLLT",
      "T............=...........T",
      'T..""""""....=...""""""..T',
      'T..""""""....=...""""""..T',
      "T............=...........T",
      "T.....Y......=......Y....T",
      "T..~~~~......=...........T",
      'T..~~~~......=..""""""...T',
      'T............=..""""""...T',
      "TLLLLLLL.....=....LLLLLLLT",
      "T............=...........T",
      'T..""""".....=...""""".Y.T',
      'T..""""".....=..."""""...T',
      "T............=...........T",
      "T......Y.....=...........T",
      "T............=...........T",
      "T........................T",
      "TTTTTTTTTT....TTTTTTTTTTTT",
    ],
    conn: { s: { map: "oc143", off: -4 } },
    blds: [
      { x: 9, y: 1, w: 9, h: 5, kind: "ocserver", door: 4, to: "oc143_server", tx: 8, ty: 12 },
      { x: 2, y: 1, w: 4, h: 4, kind: "ocshrine", door: 2, to: "oc143_shrine", tx: 5, ty: 7, lock: () => flag("ocDone") ? null : "The shrine door won't open. Something inside is humming the last second of the old call." },
    ],
    signs: [{ x: 9, y: 28, text: "STATIC FIELDS\nNorth: the Old Server. Stay on the path. Or don't. It's fog. Who can tell." }],
    wild: {
      grass: { lv: [58, 62], mons: [["lonecall", 20], ["probabee", 14], ["fiddlestick", 14], ["popuppy", 14], ["smudgeon", 10], ["lowbatt", 8], ["clickit", 8], ["cellostick", 4], ["crowdcall", 4], ["windowolf", 4]] },
      water: { lv: [56, 60], mons: [["zeroctopus", 40], ["newtwist", 30], ["lakelet", 30]] },
    },
    items: [{ x: 23, y: 9, item: "maxrejoin" }, { x: 1, y: 25, item: "ultracall" }, { x: 22, y: 1, item: "disc44" }],
    hidden: [{ x: 13, y: 20, item: "luckybagel" }, { x: 24, y: 16, item: "zebrabread" }],
    npcs: [
      { id: "o143r_t1", x: 6, y: 27, look: LOOK.hiker, dir: "right", sight: 4, trainer: { id: "o143r_t1", cls: "hiker", name: "Hal", team: [["lonecall", 59], ["lonecall", 59], ["crowdcall", 61]], money: 2440, intro: "Hello? Hello? Can anyone hear me? ...Oh! A person! Battle me!", lose: "Disconnected...", after: "My Lonecall has been in a call by itself for weeks. It's very happy. It doesn't know." } },
      { id: "o143r_t2", x: 19, y: 22, look: LOOK.girl, dir: "left", sight: 3, trainer: { id: "o143r_t2", cls: "lass", name: "Wren", team: [["fiddlestick", 59], ["cellostick", 61]], money: 1220, intro: "Well, fiddlesticks! You walked right into my battle!", lose: "Well... fiddlesticks.", after: "Cellostick plays the saddest song when it loses. Listen. ...See?" } },
      { id: "o143r_t3", x: 3, y: 13, look: LOOK.scientist, dir: "right", sight: 4, trainer: { id: "o143r_t3", cls: "scientist", name: "Dr. Moss", team: [["probabee", 60], ["probabee", 60], ["smudgeon", 60]], money: 2400, intro: "My research says you'll probably lose. It's probably nothing. Let's find out.", lose: "Probably shouldn't have said that.", after: "Probabee always says it's probably nothing. It is usually something." } },
      { id: "o143r_t4", x: 21, y: 16, look: LOOK.gamer, dir: "down", sight: 4, trainer: { id: "o143r_t4", cls: "gamer", name: "Pip", team: [["popuppy", 60], ["windowolf", 62]], money: 2480, intro: "Pop-ups everywhere out here! Close this battle! ...You can't! It's a battle!", lose: "Ad blocked.", after: "The pop-ups come from the Old Server. Somebody clicked something in there. Somebody in a purple cape." } },
      { id: "o143r_t5", x: 18, y: 8, look: LOOK.raver2, dir: "left", sight: 3, trainer: { id: "o143r_t5", cls: "raver", name: "Echo", team: [["lonecall", 60], ["fiddlestick", 60], ["smudgeon", 61]], money: 1830, intro: "Is anyone else in this call? Anyone? ...Battle?", lose: "Call ended.", after: "The last thing anyone said in the old call was \"we'll see you.\" Then it faded out." } },
      { id: "o143r_t6", x: 4, y: 6, look: LOOK.ace2, dir: "right", sight: 4, trainer: { id: "o143r_t6", cls: "ace", name: "Vale", team: [["crowdcall", 62], ["windowolf", 62], ["cellostick", 62]], money: 2480, intro: "The shrine's locked. I've been waiting for it to open since day 143. Battle me while I wait.", lose: "Still waiting.", after: "They say the shrine opens when Mortimer comes home. I don't know what that means. I just like waiting." } },
    ],
  };
  // the Old Server: where the pop-ups are coming from
  const SERVER = {
    " ": VOID, A: wall("tl_wT"), a: wall("tl_wB"), S: wall("tl_server", ["A server rack, humming. It's warm.", "A sticky note: \"DO NOT UNPLUG (unless you're the boss).\" Someone wrote \"I AM THE BOSS\" under it. In glitter."]),
      D: wall("tl_desk", ["A monitor full of pop-ups. YOU HAVE BEEN SELECTED TO HOST!", "Somebody clicked it. Somebody always clicks it."]), ".": floor("tl_floor"), e: { t: "oc_cable", enc: "cave" }, X: floor("tl_floor"),
      L: wall("tl_note", ["A printout of the old call's last message log.", "Day 143, 11:59: \"we'll see you.\" Day 143, 12:00: (nothing)"]),
  };
  MAPS.oc143_server = {
    name: "The Old Server", outdoor: false, music: "terribleBase", legend: SERVER,
    rows: [
      " AAAAAAAAAAAAAAAA ",
      " aSSaDDDDDDaLaSSa ",
      " .....e....e..... ",
      " .SS.SSe.SS..SS.. ",
      " ...e.....e...e.. ",
      " .SSSS.SS..SSSS.. ",
      " ......e......e.. ",
      " SSS.SS.ee.SS.SSS ",
      " ..e........e.... ",
      " .SS.SSSS.SSSS.S. ",
      " ....e.......e... ",
      " ................ ",
      " .......XX....... ",
    ],
    warps: [{ x: 8, y: 12, to: "oc143_route", tx: 13, ty: 6, dir: "down" }, { x: 9, y: 12, to: "oc143_route", tx: 13, ty: 6, dir: "down" }],
    wild: { cave: { lv: [59, 63], mons: [["popuppy", 30], ["clickit", 18], ["doubleclick", 12], ["lowbatt", 14], ["fullcharge", 8], ["probabee", 10], ["windowolf", 8]] } },
    items: [{ x: 16, y: 2, item: "maxdnd" }, { x: 1, y: 8, item: "luckybagel" }],
    npcs: [
      { id: "o143v_jak", x: 8, y: 2, look: LOOK.jakob, dir: "down", name: "Jakob", talk: jakobTalk },
      { id: "o143v_tim", x: 10, y: 2, look: LOOK.boss, dir: "up", name: "Timrek", hide: "oc143Timrek", talk: jakobTalk },
      { id: "o143v_t1", x: 4, y: 6, look: LOOK.itguy, dir: "right", sight: 3, trainer: { id: "o143v_t1", cls: "scientist", name: "IT Ian", team: [["clickit", 60], ["doubleclick", 61], ["popuppy", 60]], money: 2440, intro: "Have you tried turning it off and on again? No? Then battle me!", lose: "Have you tried... not losing?", after: "It's always the person in the cape. Every ticket. \"User clicked: YOU HAVE BEEN SELECTED TO HOST.\"" } },
      { id: "o143v_t2", x: 13, y: 8, look: LOOK.itguy, dir: "left", sight: 3, trainer: { id: "o143v_t2", cls: "scientist", name: "IT Ida", team: [["lowbatt", 61], ["fullcharge", 62]], money: 2480, intro: "This server has been running since day 1. It has never been rebooted. I'm scared.", lose: "Rebooting...", after: "The old call ended, but the server never turned off. It's still keeping something alive in here." } },
      { id: "o143v_t3", x: 2, y: 10, look: LOOK.gamer, dir: "right", sight: 3, trainer: { id: "o143v_t3", cls: "gamer", name: "Byte", team: [["popuppy", 61], ["popuppy", 61], ["windowolf", 62]], money: 2480, intro: "I clicked one pop-up. ONE. Now there are a thousand!", lose: "Pop-up blocked.", after: "Jakob says only the little x in the corner closes them. Never the big button. NEVER the big button." } },
      { id: "o143_cat", x: 16, y: 6, sprite: "cat", name: "Cat", show: "oc143CatOn", hide: "oc143Cat", talk: () => M.ocCatFound && M.ocCatFound("oc143") },
      { id: "o143v_eye", x: 8, y: 4, sprite: "ghost", name: "???", show: "ocEyeOn", hide: "caughtEver", talk: () => M.ocEverwatch && M.ocEverwatch() },
    ],
  };
  async function jakobTalk() {
    if (flag("pin143")) { await say("Thanks again. The server's quiet now. Just humming. Like it used to.", "Jakob"); if (flag("ocDone")) await say("Sometimes all the monitors show an eye for a second. Then it's gone. Probably nothing. Right?", "Jakob"); return; }
    const j = S.npc("o143v_jak"), t = S.npc("o143v_tim");
    if (j) S.faceP(j);
    if (!flag("oc143Timrek")) {
      set("oc143Timrek");
      await say("Who keeps clicking the ads?! Is everyone... no. I'm not going to say it.", "Jakob");
      if (t) { S.faceP(t); await S.emote(t); }
      await say("It was a legitimate offer. It said I had been SELECTED. To HOST.", "Timrek");
      await say("It was a pop-up! Now the whole server is full of them! The last thing the old call left behind, and it's covered in ads!", "Jakob");
      await say("...YOU again. Fine. I'll find Mortimer without this junk. Everyone ends up somewhere at midnight on New Year's.", "Timrek");
      if (t) { await say("Timrek sweeps his cape and storms out. He trips on a cable on the way.", null); await M.fade(true, 12); S.remove(t); await M.fade(false, 12); }
      await say("Sigh. I'm Jakob. I do tech support. For the whole Old Call. It's a lot.", "Jakob");
      await say("Help me close the pop-ups. Only the little x in the corner of each window closes it. The big buttons? Fakes. They make MORE windows.", "Jakob");
      await say("Three waves. Don't let more than twelve pile up or the whole thing crashes. That's the trial. Tech Support.", "Jakob");
    } else await say("Ready? Only the little x in the corner. Never the big buttons. Twelve open windows and it crashes.", "Jakob");
    if (!(await M.yesno("Close the pop-ups?"))) { await say("Okay. They'll still be here. They're pop-ups. They're always still here.", "Jakob"); return; }
    const ok = await techSupport();
    if (!ok) { await say("It crashed. It's fine. I've rebooted it 3,440 times. Try again whenever.", "Jakob"); return; }
    await say("Every pop-up closed! I can see the desktop! I forgot what the wallpaper looked like!", "Jakob");
    await say("...Wait. One window's still open. It's... growling?");
    M.shakeT = 30; M.sfx && M.sfx("run");
    await say("Something jumps out of the last window! It's the Host of the call!");
    const res = await S.wild("windowolf", 66, { host: true, row: "trial143", boost: { atk: 1, spa: 1, spe: 1 }, canRun: false, music: "boss" });
    if (res !== "win") { await say("It's back in the window. Give me a minute and we'll go again.", "Jakob"); return; }
    set("pin143"); set("trial143");
    await say("You did it. Tech support complete. Ticket closed.", "Jakob");
    await S.give("pin143");
    await say("The 143 Days Pin. For the day it ended. And for closing every single pop-up.", "Jakob");
    await S.give("disc47");
    await say("Disc 47 is Pop-Up Spam. So many pop-ups the other side gets confused. Please use it responsibly. Nobody does.", "Jakob");
    await say("The tortoise-looking man was here before Timrek. Mortimer. He printed out the last message of the old call.", "Jakob");
    await say("He said the best call of all was the New Year's one, and he wanted to see the fireworks again. He took the boat to New Year's Isle.", "Jakob");
    M.toast("The Old Call boat can now go to New Year's Isle.", { life: 200 });
  }

  /* ---------- Trial 3: Tech Support (Jakob) ---------- */
  const SPAM = [
    ["YOU WON!", "1,000,000th visitor!", "CLAIM"], ["Download RAM", "100% free. 0% real.", "DOWNLOAD"], ["WARNING", "Your call is ending!", "OK"],
    ["Update", "Spoon drivers 99%...", "RESTART"], ["Timrek's Terms", "Make Timrek host?", "AGREE"], ["Allan", "Allan is typing...", "OK"],
    ["Host Chair", "You were SELECTED!", "ACCEPT"], ["Rate BAC", "How many stars?", "5 STARS"], ["Ironman?", "Is that Ironman?", "FIND OUT"],
    ["Cheeseburger", "Sonic Cheeseburger!", "ORDER"], ["Golden Bagel", "Found one! Click!", "GET IT"], ["Top 7 Revival", "It's happening!", "JOIN"],
  ];
  function techSupport() {
    const QUOTA = [6, 10, 14], OPEN_MAX = 12;
    const st = M.ocTech = { wave: 0, wins: [], cx: 120, cy: 70, v: 0, spawned: 0, t: 0, time: 0, msg: 80, msgT: "WAVE 1", done: false, fail: false, z: 0 };
    const spawn = (fake) => {
      const w = 92 + Math.floor(Math.random() * 16), h = 40, x = 4 + Math.floor(Math.random() * (232 - w)), y = 4 + Math.floor(Math.random() * (128 - h));
      const s = SPAM[Math.floor(Math.random() * SPAM.length)];
      st.wins.push({ x, y, w, h, s, fake: fake === undefined ? (st.wave > 0 && Math.random() < 0.55) || (st.wave === 0 && Math.random() < 0.25) : fake, z: ++st.z });
    };
    const reset = () => { st.wins = []; st.spawned = 0; st.time = 50 * 60; for (let i = 0; i < 2; i++) { spawn(); st.spawned++; } };
    reset();
    const xBox = w => ({ x: w.x + w.w - 9, y: w.y + 2, w: 7, h: 7 }), fBox = w => ({ x: w.x + (w.w >> 1) - 22, y: w.y + 24, w: 44, h: 12 });
    const inR = (r, x, y, m) => x >= r.x - (m || 0) && x < r.x + r.w + (m || 0) && y >= r.y - (m || 0) && y < r.y + r.h + (m || 0);
    return M.push({
      update(I) {
        st.t++;
        if (st.msg > 0) { st.msg--; if (!st.msg && st.done) M.finish(this, true); return; }
        if (I.hit("b")) { M.sfx && M.sfx("back"); M.finish(this, false); return; }
        const L = I.held("left"), Rr = I.held("right"), U = I.held("up"), D = I.held("down");
        if (L || Rr || U || D) st.v = Math.min(3.4, st.v + 0.12); else st.v = 1.2;
        if (L) st.cx -= st.v; if (Rr) st.cx += st.v; if (U) st.cy -= st.v; if (D) st.cy += st.v;
        st.cx = Math.max(0, Math.min(238, st.cx)); st.cy = Math.max(0, Math.min(134, st.cy));
        const quota = QUOTA[st.wave], every = Math.max(34, 80 - st.wave * 16);
        if (st.spawned < quota && (st.t % every === 0 || !st.wins.length)) { spawn(); st.spawned++; M.sfx && M.sfx("bump"); }
        if (I.hit("a")) {
          const top = st.wins.slice().sort((a, b) => b.z - a.z).find(w => inR(w, st.cx, st.cy));
          if (top) {
            if (inR(xBox(top), st.cx, st.cy, 2)) { st.wins.splice(st.wins.indexOf(top), 1); M.sfx && M.sfx("select"); }
            else if (top.fake && inR(fBox(top), st.cx, st.cy)) { M.sfx && M.sfx("back"); top.z = ++st.z; spawn(false); spawn(false); st.oops = 50; }
            else top.z = ++st.z;
          }
        }
        if (st.oops > 0) st.oops--;
        if (st.spawned >= quota && !st.wins.length) {
          st.wave++; M.sfx && M.sfx("item");
          if (st.wave >= QUOTA.length) { st.done = true; st.wave = QUOTA.length - 1; st.msg = 80; st.msgT = "ALL CLOSED!"; return; }
          st.msg = 80; st.msgT = "WAVE " + (st.wave + 1); reset(); return;
        }
        if (st.wins.length >= OPEN_MAX || --st.time <= 0) { M.sfx && M.sfx("back"); st.msg = 100; st.msgT = st.wins.length >= OPEN_MAX ? "CRASHED! AGAIN!" : "TIME! AGAIN!"; st.fail++; reset(); }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#3a8a9a");
        for (let i = 0; i < 4; i++) { M.rect(8, 8 + i * 26, 14, 12, ["#f8d030", "#e8e8e8", "#68c868", "#e86868"][i]); M.rect(6, 22 + i * 26, 18, 3, "#2a5a6a"); }
        for (const w of st.wins.slice().sort((a, b) => a.z - b.z)) {
          M.rect(w.x, w.y, w.w, w.h, "#28303c"); M.rect(w.x + 1, w.y + 1, w.w - 2, w.h - 2, "#d8dce4"); M.rect(w.x + 1, w.y + 1, w.w - 2, 9, "#2a3a9a");
          M.text(w.s[0].slice(0, 12), w.x + 3, w.y + 1, "#f8f8f8");
          const xb = xBox(w); M.rect(xb.x, xb.y, xb.w, xb.h, "#c8ccd8"); M.rect(xb.x + 2, xb.y + 2, 1, 1, "#28303c"); M.rect(xb.x + 4, xb.y + 2, 1, 1, "#28303c"); M.rect(xb.x + 3, xb.y + 3, 1, 1, "#28303c"); M.rect(xb.x + 2, xb.y + 4, 1, 1, "#28303c"); M.rect(xb.x + 4, xb.y + 4, 1, 1, "#28303c");
          M.text(w.s[1].slice(0, 16), w.x + 4, w.y + 12, "#28303c");
          if (w.fake) { const f = fBox(w); M.rect(f.x, f.y, f.w, f.h, "#28303c"); M.rect(f.x + 1, f.y + 1, f.w - 2, f.h - 2, (st.t >> 4) % 2 ? "#58c858" : "#48b848"); M.ctext(w.s[2], f.x + (f.w >> 1), f.y + 1, "#ffffff"); }
        }
        M.rect(0, 146, 240, 14, "#c8ccd8"); M.rect(0, 146, 240, 1, "#f8f8f8"); M.rect(2, 148, 30, 10, "#58a858"); M.text("BAC", 6, 147, "#ffffff");
        M.text("WAVE " + (st.wave + 1) + "/3   OPEN " + st.wins.length + "/" + OPEN_MAX, 38, 147, st.wins.length >= 9 ? "#c83030" : "#28303c");
        M.rtext(Math.ceil(st.time / 60) + "s", 236, 147, st.time < 600 ? "#c83030" : "#28303c");
        // the cursor
        const x = Math.round(st.cx), y = Math.round(st.cy);
        for (let i = 0; i < 9; i++) { M.rect(x, y + i, Math.max(1, Math.min(i, 6)), 1, i === 8 ? "#000000" : "#ffffff"); M.rect(x - 1, y + i, 1, 1, "#000000"); M.rect(x + Math.min(i, 6), y + i, 1, 1, "#000000"); }
        if (st.oops > 0) { M.box(40, 60, 160, 26); M.ctext("WHO KEEPS CLICKING THE ADS?!", 120, 67, "#c83030"); }
        if (st.msg > 0) { M.box(24, 52, 192, 40); M.ctext(st.msgT, 120, 60, st.msgT.indexOf("AGAIN") >= 0 ? "#c83030" : "#3a5ab0"); M.ctext(st.done ? "" : "ONLY THE LITTLE x CLOSES!", 120, 74, "#585868"); }
      },
    });
  }
  // the Fadeout Shrine: opens once Mortimer is home
  MAPS.oc143_shrine = {
    name: "Fadeout Shrine", outdoor: false, music: "sad",
    legend: { " ": VOID, A: wall("wacWall"), ".": floor("marble"), p: wall("pillar", "A stone pillar. Carved into it: 3,440:00:00."), X: floor("marble"),
      Q: wall("g6_quote", ["Carved in the stone:", "\"The call has ended. But nobody really leaves. We'll see you.\""]) },
    rows: [" AAAAAAAAA ", " AAAAQAAAA ", " p.......p ", " ......... ", " p.......p ", " ......... ", " p.......p ", " ....X.... "],
    warps: [{ x: 5, y: 7, to: "oc143_route", tx: 4, ty: 5, dir: "down" }],
    npcs: [{ id: "o143h_fade", x: 5, y: 3, sprite: "ghost", dir: "down", name: "Fadeout", show: "ocDone", hide: "caughtFadeout", talk: async () => legendary("fadeout", 70, "caughtFadeout", ["The air goes quiet. Then a sound: the very last second of the old call.", "A BACemon made of that last second floats down from the ceiling!"], "o143h_fade") }],
  };
  // a legendary encounter: it stays until you catch it
  async function legendary(id, lv, f, lines, npcId) {
    for (const l of lines) await say(l);
    const r = await S.wild(id, lv, { canRun: true, music: "boss" });
    if (r === "caught") { set(f); const n = npcId && S.npc(npcId); if (n) S.remove(n); }
    else if (r === "win") await say("It faded away... but you can feel it's still here. It'll come back.");
  }
  M.ocLegendary = legendary;
  /* ================= island 4: New Year's Isle (BAC 2's "Happy New Year", BAC 3's New Year's Call and World Record Chase) ================= */
  // it's always a few seconds to midnight here: a night sky, and fireworks going off
  const NIGHT = () => "rgba(14,14,58,0.36)";
  const FIREWORKS = (ctx) => {
    const t = M.frame || 0, cols = ["#f84848", "#f8d030", "#58d8f8", "#c060e0", "#58e070", "#ffffff"];
    for (let k = 0; k < 3; k++) {
      const n = Math.floor((t + k * 53) / 80), age = (t + k * 53) % 80; if (age > 46) continue;
      const cx = 30 + ((n * 97 + k * 61) % 180), cy = 16 + ((n * 53 + k * 29) % 70), r = age * 0.9, c = cols[(n + k) % cols.length];
      ctx.globalAlpha = Math.max(0, 1 - age / 46);
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.fillStyle = c; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 2, 2); }
      ctx.globalAlpha = 1;
    }
  };
  A.CRE.orb = { pal: { k: "#28303c", P: "#c8a0f8", p: "#8a60d8", W: "#ffffff", Y: "#f8f0a0" }, down: [
    "................", "................", "....Y......Y....", "......kkkk......", "....kkPPPPkk....", "...kPPWWPPPPk...", "...kPWWPPPPpk...", "..kPPPPPPPPppk..", "..kPPPPPPPpppk..",
    "..kPPPPPPpppPk..", "...kpPPpppppk...", "...kppppppppk...", "....kkppppkk....", "......kkkk......", "..Y..........Y..", "................", "................", "................", "................", "................"] };
  A.CRE.boomerang = { pal: { k: "#28303c", B: "#e8a040", b: "#a86a20", W: "#f8e8c0" }, down: [
    "................", "................", "................", "................", "................", "................", "................", "................", "................",
    "....kk..........", "...kBBk.........", "...kBWBk........", "....kBBBkkkk....", ".....kBBBBBBBk..", "......kbbbbbbk..", ".......kkkkkk...", "................", "................", "................", "................"] };
  ISLANDS.find(o => o.id === "ocny").at = [15, 20];
  ISLANDS.find(o => o.id === "octos").at = [15, 20];
  FLY.push(["ocny", "Confetti Cove", 4, 6], ["octos", "Fine Print", 4, 6]);
  const townRows = (f) => [
    "TTTTTTTTTTTTTT====TTTTTTTTTTTTTT",
    "T......" + f + "......====......" + f + "......T",
    "T.............====.............T",
    "T.............====.............T",
    "T.............====.............T",
    "T.............====.............T",
    "T...=.........PPPP.........=...T",
    "T...==========PPPP==========...T",
    "T.............PPPP.............T",
    "T.............PPPP.............T",
    "T.............PPPP.............T",
    "T.............PPPP.............T",
    "T.............PPPP.............T",
    "T...=.........PPPP.........=...T",
    "T...==========PPPP==========...T",
    "T......" + f + "......PPPP......" + f + "......T",
    "T.............PPPP.............T",
    "::y:::::::::::PPPP::::::::::y:::",
    "::::::::h:::::PPPP:::::h::::::::",
    "~~~~~~::::::::PPPP::::::~~~~~~~~",
    "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~DDDD~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
  ];
  MAPS.ocny = {
    name: "Confetti Cove", town: 1, music: "park", legend: isle(), border: "water", tint: NIGHT, overlay: FIREWORKS,
    rows: townRows("f"),
    conn: { n: { map: "ocny_route", off: 4 } },
    blds: [
      { x: 2, y: 2, w: 5, h: 4, kind: "bacenter", door: 2, to: "ocny_center", tx: 7, ty: 8 },
      { x: 25, y: 2, w: 5, h: 4, kind: "exchange", door: 2, to: "ocny_mart", tx: 5, ty: 6 },
      { x: 2, y: 9, w: 5, h: 4, kind: "ochut", sign: "LIBRARY", roofC: "#6a7ab8", roofD: "#3a4a88", door: 2, to: "ocny_lib", tx: 4, ty: 6 },
      { x: 21, y: 9, w: 9, h: 4, kind: "theatre", sign: "COUNTDOWN", door: 4, to: "ocny_stage", tx: 7, ty: 10 },
      { x: 19, y: 20, w: 5, h: 2, kind: "ocboat", say: "The Old Call boat. There's confetti stuck to everything." },
    ],
    signs: [
      { x: 13, y: 8, text: "CONFETTI COVE\nwhere it's always almost midnight" },
      { x: 18, y: 15, text: "NORTH: Record Peak.\nThe old call tried to set a world record up there." },
    ],
    npcs: [
      { id: "ony_cap", x: 18, y: 21, look: LOOK.captain, dir: "left", name: "Captain", talk: () => boatTrip("ocny") },
      { id: "ony_a", x: 9, y: 4, look: LOOK.raver, move: "wander", range: 2, talk: ["Happy New Year! ...It's been almost midnight here for a whole year.", "We keep counting down. We never get there. It's the best party ever."] },
      { id: "ony_b", x: 21, y: 6, look: LOOK.girl, dir: "down", talk: ["My New Year's resolution: stay in the call longer than last year.", "Last year's resolution was the same. I'm very consistent."] },
      { id: "ony_c", x: 10, y: 16, look: LOOK.kid, dir: "right", talk: "The New Year's call was the best one ever. Everybody was there. Even the people who were never there were there." },
      { id: "ony_d", x: 26, y: 15, look: LOOK.old, dir: "left", talk: () => flag("pinny") ? "You stopped the clock at zero? Timer's been trying to do that for years. He hides the end on purpose. Then he can't see it either." : "EthanChannel is filming a Short in the Countdown building. Shorts have to be under 60 seconds. He takes that VERY seriously." },
      { id: "ony_e", x: 11, y: 11, look: LOOK.tourist2, dir: "down", talk: ["A tortoise-looking man watched the fireworks from that bench for three nights.", "He said, \"Hey. It's probably nothing,\" in a really bad Timrek voice and laughed for ten minutes."] },
    ],
  };
  ARRIVE.ocny = async () => {
    await say("The boat comes out of the fog... and the sky lights up! Fireworks, everywhere!");
    await say("Somebody on the dock yells: \"TEN SECONDS TO MIDNIGHT!\" It's been ten seconds to midnight here for a year.");
    M.toast("You can now Fly to Confetti Cove.", { life: 160 });
  };
  center("ocny_center", "Confetti Cove", ["ocny", 4, 6], { npcs: [
    { id: "onyc_a", x: 2, y: 5, look: LOOK.caller2, dir: "right", talk: ["Somebody set off a firework in here once. The nurse healed it.", "Not the firework. Somebody's BACemon. But still."] },
  ] });
  mart("ocny_mart", "Confetti Cove", ["ocny", 27, 6], () => ["ultracall", "sweettea", "endlesstea", "maxdnd", "rejoin", "cheeseburger", "leavecall", "maxrejoin", "moonseed"]);
  house("ocny_lib", "Quiet Library", ["ocny", 4, 13], [
    { id: "onyl_a", x: 2, y: 3, look: LOOK.archivist, dir: "right", name: "Librarian", talk: ["Shhh. This is the only quiet building on the whole island.", "The fireworks can't get in here. A lot of BACemon come in to hide from them. And one cat."] },
    { id: "ocny_cat", x: 6, y: 2, sprite: "cat", name: "Cat", show: "ocnyCatOn", hide: "ocnyCat", talk: () => M.ocCatFound && M.ocCatFound("ocny") },
    { id: "onyl_b", x: 6, y: 5, look: LOOK.kid2, dir: "up", talk: "I'm reading \"World Records of the Old Call.\" Longest call: 3,440 hours. Most \"Is that Ironman?\"s: 40. Most Fruit Loops eaten: classified." },
  ]);
  // the Countdown stage: EthanChannel's Short, and Timer's clock
  MAPS.ocny_stage = {
    name: "Countdown Stage", outdoor: false, music: "gymBuilding",
    legend: { " ": VOID, A: wall("o_wT"), a: wall("o_wB"), C: wall("e4_curtain", "A curtain covered in confetti. Some of it is from last year. Some of it is from next year."), s: floor("e4_stage"), o: floor("e4_spot"),
      ".": floor("o_carpet"), X: floor("o_mat"), K: wall("oc_tvcam", "EthanChannel's camera. It only films vertical videos.") },
    rows: [" AAAAAAAAAAAAA ", " aCCCCCCCCCCCa ", " sssssssssssss ", " ssssssosssssss", " sssssssssssss ", " ............. ", " .K........... ", " ............. ", " ............. ", " ......X...... ", " ......X...... "],
    warps: [{ x: 7, y: 10, to: "ocny", tx: 25, ty: 13, dir: "down" }],
    npcs: [
      { id: "onys_eth", x: 5, y: 5, look: LOOK.ethan, dir: "down", name: "EthanChannel", talk: ethanTalk },
      { id: "onys_tmr", x: 7, y: 3, look: LOOK.timer, dir: "down", name: "Timer", talk: ethanTalk },
      { id: "onys_tim", x: 9, y: 5, look: LOOK.boss, dir: "left", name: "Timrek", hide: "ocnyTimrek", talk: ethanTalk },
      { id: "onys_a", x: 11, y: 7, look: LOOK.raver2, dir: "up", talk: "I'm in the crowd for the Short. My whole job is to yell HAPPY NEW YEAR. I've been practicing for a year." },
    ],
  };
  async function ethanTalk() {
    if (flag("pinny")) { await say("The Short hit a million views. Well, a hundred. Well, Timer watched it a lot.", "EthanChannel"); return; }
    const e = S.npc("onys_eth"), t = S.npc("onys_tim"), tm = S.npc("onys_tmr");
    if (e) S.faceP(e);
    if (!flag("ocnyTimrek")) {
      set("ocnyTimrek");
      await say("Can I be in the Short? As the host? I'm a very good host. I have a résumé.", "Timrek");
      await say("Shorts don't have hosts. They're 60 seconds long.", "EthanChannel");
      await say("...They do now.", "Timrek");
      await say("That's not how Shorts work.", "EthanChannel");
      if (t) { S.faceP(t); }
      await say("YOU. Again. Fine. Mortimer's not here anyway. He went to read the Terms of Service. MY Terms of Service. The fine print. Nobody reads the fine print.", "Timrek");
      if (t) { await M.fade(true, 12); S.remove(t); await M.fade(false, 12); }
      await say("Hey! I'm EthanChannel. I make Shorts. That's Timer. He does the countdown.", "EthanChannel");
      await say("...", "Timer");
      await say("The New Year's Short: Timer starts his clock, and you stop it at exactly 0.00. Right at midnight. Three takes.", "EthanChannel");
      await say("The catch: Timer hides the clock before the end. He always does. You have to feel it.", "EthanChannel");
      await say("And it all has to fit in 60 seconds. It's a Short. That's the trial: The Countdown.", "EthanChannel");
    } else await say("Ready to film? Stop the clock at 0.00, three times, all inside 60 seconds. Timer hides the end, so count in your head.", "EthanChannel");
    if (tm) S.faceP(tm);
    if (!(await M.yesno("Film the Short?"))) { await say("No worries. Shorts are forever. Well, 60 seconds.", "EthanChannel"); return; }
    const ok = await countdown();
    if (!ok) { await say("Cut! We'll get it next take.", "EthanChannel"); return; }
    await say("0.00! 0.00! 0.00! That's a wrap! That's the best Short I've ever made!", "EthanChannel");
    await say("...", "Timer");
    await say("Timer says it's midnight. For real this time.");
    await say("TEN! NINE! EIGHT! ... THREE! TWO! ONE! HAPPY NEW YEAR!");
    M.shakeT = 30; M.sfx && M.sfx("run");
    await say("The biggest firework of the night doesn't explode. It lands. It's the Host of the call!");
    const res = await S.wild("midnova", 68, { host: true, row: "trialny", boost: { spa: 1, spd: 1, spe: 1 }, canRun: false, music: "boss" });
    if (res !== "win") { await say("It flew back up into the sky. It'll be back at midnight. It's always almost midnight here.", "EthanChannel"); return; }
    set("pinny"); set("trialny");
    await say("Happy New Year! For real! I got it all on camera!", "EthanChannel");
    await S.give("pinny");
    await say("The New Year's Pin. For stopping the clock at midnight. Three times.", "EthanChannel");
    await S.give("disc46");
    await say("Disc 46 is New Year's. It's a huge firework. It's so big it tires you out a little.", "EthanChannel");
    await say("The tortoise-looking man? Mortimer? He left right after the fireworks. He said he had to read the Terms of Service, every word, before he could finish his self-recollection.", "EthanChannel");
    M.toast("The Old Call boat can now go to Terms of Service Isle.", { life: 200 });
  }
  /* ---------- Trial 4: The Countdown (EthanChannel and Timer) ---------- */
  function countdown() {
    const TAKES = [[600, 180, 1, 0.16], [500, 240, 1.25, 0.12], [400, 300, 1.4, 0.1]];   // start (hundredths), hides at, speed, how close counts
    const st = M.ocCount = { take: 0, v: 0, run: false, hidden: false, stop: null, good: null, rec: 0, msg: 70, msgT: "TAKE 1", done: false, wait: 0 };
    const start = () => { const [s0] = TAKES[st.take]; st.v = s0; st.run = true; st.hidden = false; st.stop = null; st.good = null; st.wait = 0; };
    return M.push({
      update(I) {
        if (st.msg > 0) { st.msg--; if (!st.msg) { if (st.done) { M.finish(this, true); return; } start(); } return; }
        if (I.hit("b") && !st.run) { M.finish(this, false); return; }
        st.rec++;
        if (st.rec > 60 * 60) { M.sfx && M.sfx("back"); st.take = 0; st.rec = 0; st.run = false; st.msg = 110; st.msgT = "TOO LONG FOR A SHORT!"; return; }
        if (st.run) {
          const [, hide, spd, ok] = TAKES[st.take];
          st.v -= (100 / 60) * spd; if (st.v <= hide) st.hidden = true;
          if (I.hit("a")) {
            st.run = false; st.stop = st.v / 100;
            const good = st.good = Math.abs(st.stop) <= ok;
            M.sfx && M.sfx(good ? "item" : "back");
            if (good) { st.take++; if (st.take >= TAKES.length) { st.done = true; st.msg = 90; st.msgT = "THAT'S A WRAP!"; } else { st.msg = 90; st.msgT = "TAKE " + (st.take + 1); } }
            else { st.msg = 100; st.msgT = "TAKE " + (st.take + 1) + " AGAIN"; }
          } else if (st.v < -150) { st.run = false; st.stop = st.v / 100; st.good = false; M.sfx && M.sfx("back"); st.msg = 100; st.msgT = "TOO LATE! AGAIN"; }
        }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#141438");
        for (let i = 0; i < 18; i++) M.rect((i * 53) % 240, (i * 31) % 90, 1, 1, "#f8f8f8");
        // the phone-shaped Short frame
        M.rect(80, 4, 80, 120, "#28303c"); M.rect(83, 7, 74, 114, "#1e2448");
        M.rect(86, 10, 8, 8, (Math.floor((M.frame || 0) / 20) % 2) ? "#e83030" : "#801818"); M.text("REC " + String(Math.floor(st.rec / 60)).padStart(2, "0") + "s", 97, 9, st.rec > 50 * 60 ? "#f86060" : "#f8f8f8");
        const shown = st.stop !== null ? st.stop : st.hidden ? null : st.v / 100;
        M.box(88, 44, 64, 34);
        M.ctext(shown === null ? "?.??" : (shown < 0 ? "-" : "") + Math.abs(shown).toFixed(2), 120, 54, st.stop !== null ? (st.good ? "#3a8a3a" : "#c83030") : "#28303c");
        M.ctext(st.hidden && st.run ? "(HIDDEN!)" : "MIDNIGHT", 120, 84, "#f8d030");
        for (let i = 0; i < 3; i++) M.rect(104 + i * 12, 100, 8, 8, i < st.take ? "#58e070" : "#585878");
        M.box(0, 128, 240, 32);
        M.text(st.msg ? st.msgT : st.run ? "A: STOP THE CLOCK AT 0.00!" : "", 10, 136, st.msgT.indexOf("AGAIN") >= 0 || st.msgT.indexOf("LONG") >= 0 ? "#c83030" : undefined);
        M.rtext("TAKE " + Math.min(st.take + 1, 3) + "/3", 230, 136);
      },
    });
  }
  // Record Peak: where the old call chased a world record (and something that holds one is waiting at the top)
  MAPS.ocny_route = {
    name: "Record Peak", music: "route1", legend: isle(), border: "tree", tint: NIGHT, overlay: FIREWORKS,
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TKKKKKKK..........KKKKKKKT",
      "TKKKK..............KKKKKKT",
      "TKK..................KKKKT",
      "TKK...................KKKT",
      "TKKK..................KKKT",
      "TKKKKKKKKK....KKKKKKKKKKKT",
      'T......."".....""""".....T',
      'T.Y....."".....""""".....T',
      "TLLLLL.........LLLLLLLLLLT",
      "T........................T",
      'T..""""....Y......""""...T',
      'T..""""...........""""...T',
      "T......KKKKKK............T",
      "T......KKKKKK......Y.....T",
      "TLLLLLLLLL.....LLLLLLLLLLT",
      "T........................T",
      'T.Y..""""""...""""""...Y.T',
      'T....""""""..."""""".....T',
      "T........................T",
      "TKKKKKKK.........KKKKKKKKT",
      "T.....Y............Y.....T",
      'T..""""..........""""""..T',
      'T..""""..........""""""..T',
      "T........................T",
      "TTTTTTTTTT....TTTTTTTTTTTT",
    ],
    conn: { s: { map: "ocny", off: -4 } },
    signs: [{ x: 9, y: 24, text: "RECORD PEAK\nThe old call's World Record Chase started here. Nobody remembers what the record was for." }, { x: 14, y: 3, text: "THE SUMMIT\nCurrent record: still going." }],
    wild: { grass: { lv: [60, 64], mons: [["brothlet", 18], ["fizzwork", 14], ["twobird", 12], ["credicalf", 10], ["smudgeon", 10], ["hahyena", 4], ["souperior", 4], ["midnova", 4], ["incredibull", 6], ["growmoon", 4], ["fanlet", 14]] } },
    items: [{ x: 3, y: 3, item: "maxrejoin" }, { x: 23, y: 10, item: "ultracall" }, { x: 1, y: 19, item: "moonseed" }],
    hidden: [{ x: 13, y: 16, item: "luckybagel" }, { x: 20, y: 4, item: "zebrabread" }],
    npcs: [
      { id: "onyr_t1", x: 5, y: 24, look: LOOK.speedy, dir: "right", sight: 4, trainer: { id: "onyr_t1", cls: "speedrunner", name: "Dash", team: [["fizzwork", 61], ["twobird", 61], ["midnova", 63]], money: 2520, intro: "World Record Chase! I need to beat you in under a minute!", lose: "Not a PB.", after: "The old call chased a world record for days. I think it was for longest call. Or most Fruit Loops. Maybe both." } },
      { id: "onyr_t2", x: 20, y: 21, look: LOOK.chef, dir: "left", sight: 3, trainer: { id: "onyr_t2", cls: "barista", name: "Chef Bo", team: [["brothlet", 62], ["souperior", 63]], money: 1890, intro: "Hot soup! It's cold up here! Battle while it's hot!", lose: "Soup's cold now.", after: "Souperior is the best soup. It said so itself." } },
      { id: "onyr_t3", x: 3, y: 16, look: LOOK.raver, dir: "right", sight: 4, trainer: { id: "onyr_t3", cls: "raver", name: "Neon", team: [["hahyena", 62], ["fizzwork", 62], ["fanlet", 62]], money: 1890, intro: "HAHAHA! That's my Hahyena. It laughs at everything. Battle!", lose: "Not funny anymore.", after: "Hahyena laughs exactly like a certain guy in a purple cape. It's uncanny." } },
      { id: "onyr_t4", x: 17, y: 12, look: LOOK.speedy, dir: "down", sight: 4, trainer: { id: "onyr_t4", cls: "speedrunner", name: "Zip", team: [["credicalf", 62], ["incredibull", 63], ["smudgeon", 62]], money: 2520, intro: "Any% Record Peak! You're in my route!", lose: "Reset.", after: "Something at the summit holds every record. It's been there since the old call ended. You can feel it watching the clock." } },
      { id: "onyr_t5", x: 12, y: 8, look: LOOK.ace, dir: "down", sight: 3, trainer: { id: "onyr_t5", cls: "ace", name: "Max", team: [["growmoon", 63], ["souperior", 63], ["midnova", 64]], money: 2560, intro: "The summit's up there. You're not ready. Prove me wrong.", lose: "Wrong.", after: "Come back up here after you find Mortimer. Something up top will want to see you then." } },
      { id: "onyr_rec", x: 13, y: 2, sprite: "orb", dir: "down", name: "???", show: "ocDone", hide: "caughtRecord", talk: async () => legendary("recordrake", 72, "caughtRecord", ["The air hums like a stopwatch.", "A BACemon that has held every record since the old call swoops down!"], "onyr_rec").then(eyeCheck) },
    ],
  };

  /* ================= island 5: Terms of Service Isle (where the fine print lives) ================= */
  Object.assign(LOOK, { lawyer: { style: "short", hair: "#2a2a2a", shirt: "#3a3a48", pants: "#2a2a34", acc: "round" } });
  MAPS.octos = {
    name: "Fine Print", town: 1, music: "city", legend: isle(), border: "water",
    rows: townRows("."),
    conn: { n: { map: "octos_route", off: 4 } },
    blds: [
      { x: 2, y: 2, w: 5, h: 4, kind: "bacenter", door: 2, to: "octos_center", tx: 7, ty: 8 },
      { x: 25, y: 2, w: 5, h: 4, kind: "exchange", door: 2, to: "octos_mart", tx: 5, ty: 6 },
      { x: 2, y: 9, w: 5, h: 4, kind: "ochut", sign: "TERMS", roofC: "#a8a8b8", roofD: "#6a6a7a", wallC: "#f4f4f8", door: 2, to: "octos_office", tx: 4, ty: 6 },
      { x: 25, y: 9, w: 5, h: 4, kind: "ochut", sign: "AQUARIUM", roofC: "#58a8d8", roofD: "#2878a8", door: 2, to: "octos_aqua", tx: 4, ty: 6 },
      { x: 19, y: 20, w: 5, h: 2, kind: "ocboat", say: "The Old Call boat. Someone left a sticky note on it: \"By riding, you agree to the Terms.\"" },
    ],
    signs: [{ x: 13, y: 8, text: "FINE PRINT\nwhere the Terms of Service were written" }, { x: 18, y: 15, text: "NORTH: Clause Cliffs. Down Under cave. Smudge Caves.\n(See Section 4 for details.)" }],
    npcs: [
      { id: "otos_cap", x: 18, y: 21, look: LOOK.captain, dir: "left", name: "Captain", talk: () => boatTrip("octos") },
      { id: "otos_a", x: 9, y: 4, look: LOOK.lawyer, move: "wander", range: 2, talk: ["Section 1: Welcome in.", "Section 2: Don't let the call end. ...That's all I've memorized. There are 400 sections."] },
      { id: "otos_b", x: 21, y: 11, look: LOOK.woman, dir: "down", talk: "Everyone here reads the Terms of Service for fun. Every word. We have a book club. It's the only book." },
      { id: "otos_c", x: 10, y: 16, look: LOOK.kid2, dir: "right", talk: ["kiqsk lives up north by the Down Under cave. He says \"G'day!\" to everyone.", "Inside the cave everything's upside down. Even you."] },
      { id: "otos_d", x: 26, y: 15, look: LOOK.old, dir: "left", talk: () => flag("ocDone") ? "So Mortimer's alive. Good. The Terms never said he couldn't be. Nobody read that far." : "A tortoise-looking man went up to Fine Print Point at the very top. Past the Down Under cave. He looked peaceful." },
    ],
  };
  ARRIVE.octos = async () => {
    await say("The boat stops at a neat little island. Every sign has tiny writing at the bottom.");
    await say("A banner over the dock: BY STEPPING ON THIS DOCK, YOU AGREE TO THE TERMS OF SERVICE.");
    M.toast("You can now Fly to Fine Print.", { life: 160 });
  };
  center("octos_center", "Fine Print", ["octos", 4, 6], { npcs: [
    { id: "otosc_a", x: 2, y: 5, look: LOOK.caller3, dir: "right", talk: "Before the nurse heals your BACemon, you have to agree to the healing terms. ...Just kidding. She'd never. She's very nice." },
  ] });
  mart("octos_mart", "Fine Print", ["octos", 27, 6], () => ["ultracall", "sweettea", "endlesstea", "maxdnd", "rejoin", "cheeseburger", "leavecall", "maxrejoin", "moonseed"]);
  house("octos_office", "Terms of Service Office", ["octos", 4, 13], [
    { id: "otoso_a", x: 4, y: 2, look: LOOK.lawyer, dir: "down", name: "Clerk", talk: async () => {
      await say("Ah, the BAC Terms of Service. Section 4.3: \"If the call ends, Mortimer dies. Whoever finds his body first becomes the host.\"", "Clerk");
      await say("There's more after that, but somebody spilled iced tea on it. Now it just says \"10,000\" and \"Mortimer.\"", "Clerk");
      await say("The original is in the Smudge Caves. Up north. It's very smudged. Everything in there is smudged. It's in the name.", "Clerk");
    } },
    { id: "otoso_b", x: 6, y: 4, look: LOOK.lawyer, dir: "left", talk: "Timrek was here yesterday asking if \"body\" counts if the person is still alive. I said I'd have to check. I'm still checking." },
  ]);
  house("octos_aqua", "Octopus Aquarium", ["octos", 27, 13], [
    { id: "otosa_a", x: 2, y: 3, look: LOOK.scientist, dir: "right", talk: ["Did you know octopuses have three hearts?", "Some people say they start with zero. Like Zeroctopus. Then they grow one, and then three. Like BAC."] },
    { id: "otosa_b", x: 6, y: 3, look: LOOK.kid, dir: "left", talk: "I asked the Heartopus what its three hearts are for. It hugged me. With all eight arms. I think that's the answer." },
  ]);
  // Clause Cliffs: kiqsk's Down Under cave, the Smudge Caves, and Fine Print Point up top (only through the cave)
  MAPS.octos_route = {
    name: "Clause Cliffs", music: "route1", legend: isle(), border: "tree",
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TKKKKKKKKKKKKKKKKKKKKKKKKT",
      "TKKKKKKKKKKKKKKKKKKKKKKKKT",
      "T...........KK...........T",
      "T...........KK...........T",
      "T.Y.........KK.........Y.T",
      'T..""""".............""".T',
      'T..""""".............""".T',
      "T........................T",
      "TLLLLLLLLL......LLLLLLLLLT",
      "T........................T",
      'T..""""""..Y......""""...T',
      'T..""""""..........""""..T',
      "T........................T",
      "T....Y...........Y.......T",
      'T..""""".....""""""......T',
      'T..""""".....""""""......T',
      "T........................T",
      "TTTTTTTTTT....TTTTTTTTTTTT",
    ],
    conn: { s: { map: "octos", off: -4 } },
    blds: [
      { x: 3, y: 1, w: 4, h: 3, kind: "cavemouth", door: 2, to: "octos_cave", tx: 9, ty: 16, say: "A cave. A sign: DOWN UNDER. (Everything in here is upside down.)" },
      { x: 18, y: 1, w: 4, h: 3, kind: "cavemouth", door: 2, to: "octos_smudge", tx: 7, ty: 10, say: "A cave. The sign is too smudged to read." },
    ],
    signs: [{ x: 9, y: 17, text: "CLAUSE CLIFFS\nLeft: Down Under. Right: Smudge Caves. Up: Fine Print Point (through Down Under only)." }],
    wild: { grass: { lv: [61, 65], mons: [["joeyq", 18], ["smudgeon", 14], ["okaypi", 8], ["resumite", 12], ["hahyena", 6], ["probabee", 10], ["inkognito", 4], ["kickaroo", 4], ["lonecall", 12], ["popuppy", 12]] } },
    items: [{ x: 24, y: 3, item: "maxrejoin" }, { x: 1, y: 13, item: "ultracall" }],
    hidden: [{ x: 13, y: 10, item: "luckybagel" }],
    npcs: [
      { id: "otosr_kiq", x: 6, y: 4, look: LOOK.kiqsk, dir: "down", name: "kiqsk", hide: "pintos", talk: async () => { await say("G'day! I'm kiqsk. Welcome to Down Under!", "kiqsk"); await say("Inside my cave, everything's upside down. Press up, you go down. Press left, you go right. Too easy!", "kiqsk"); await say("I lost three boomerangs in there. Find all three and meet me at the back. That's the trial: Down Under!", "kiqsk"); set("tosKiq"); } },
      { id: "otosr_t1", x: 4, y: 16, look: LOOK.lawyer, dir: "right", sight: 4, trainer: { id: "otosr_t1", cls: "admin", name: "Counsel Kim", team: [["resumite", 62], ["resumoth", 64], ["smudgeon", 63]], money: 2560, intro: "Objection! You haven't read the Terms! Battle!", lose: "Sustained...", after: "Section 4 is the important one. It's also the smudged one. Funny how that works." } },
      { id: "otosr_t2", x: 20, y: 13, look: LOOK.hiker, dir: "left", sight: 4, trainer: { id: "otosr_t2", cls: "hiker", name: "Barry", team: [["joeyq", 63], ["kickaroo", 65]], money: 2600, intro: "G'day! kiqsk taught me that. And this battle!", lose: "Fair dinkum, you're good.", after: "Kickaroo kicks with both feet. Twice. Every time." } },
      { id: "otosr_t3", x: 14, y: 7, look: LOOK.girl, dir: "down", sight: 3, trainer: { id: "otosr_t3", cls: "lass", name: "Ola", team: [["okaypi", 64], ["okaypi", 64]], money: 1300, intro: "It's going to be okay! ...After I win!", lose: "It's okay. It's going to be okay.", after: "Okaypi always says it's going to be okay. It's right more often than not." } },
    ],
  };
  // Down Under: the controls are upside down in here
  const DCAVE = Object.assign({}, CAVE);
  MAPS.octos_cave = {
    name: "Down Under", outdoor: false, music: "wacroad", legend: DCAVE, flip: true,
    rows: [
      "CCCCCCCCCXCCCCCCCCCC",
      "CccccccccccccccccccC",
      "CceeeccCCCCCCcceeecC",
      "CceeeccCcccccCceeecC",
      "CcccccccccCccccccccC",
      "CCCCcccCCccccCCcCCCC",
      "CccccccccccccccccccC",
      "CceeCCcceeeeccCCeecC",
      "CceeccccceeeecccceeC",
      "CccccCCCcccccCCCcccC",
      "CcccccccccCccccccccC",
      "CCcceeecccccceeeccCC",
      "CccceeeccCCcceeecccC",
      "CccccccccccccccccccC",
      "CCCCCCCCccccCCCCCCCC",
      "CCCCCCCCcccCCCCCCCCC",
      "CCCCCCCCCXCCCCCCCCCC",
      "CCCCCCCCCCCCCCCCCCCC",
    ],
    warps: [{ x: 9, y: 16, to: "octos_route", tx: 5, ty: 4, dir: "down" }, { x: 9, y: 0, to: "octos_peak", tx: 13, ty: 16, dir: "up" }],
    wild: { cave: { lv: [62, 66], mons: [["joeyq", 30], ["kickaroo", 6], ["smudgeon", 16], ["lowbatt", 12], ["goobro", 12], ["okaypi", 8], ["fullcharge", 8], ["probabee", 8]] } },
    items: [{ x: 18, y: 13, item: "maxdnd" }],
    npcs: [
      { id: "otosc_b1", x: 2, y: 1, sprite: "boomerang", still: true, name: "Boomerang", hide: "tosB1", talk: () => boomerang("tosB1") },
      { id: "otosc_b2", x: 18, y: 6, sprite: "boomerang", still: true, name: "Boomerang", hide: "tosB2", talk: () => boomerang("tosB2") },
      { id: "otosc_b3", x: 1, y: 12, sprite: "boomerang", still: true, name: "Boomerang", hide: "tosB3", talk: () => boomerang("tosB3") },
      { id: "otosc_kiq", x: 9, y: 1, look: LOOK.kiqsk, dir: "down", name: "kiqsk", hide: "pintos", talk: kiqskTrial },
      { id: "otosc_t1", x: 15, y: 10, look: LOOK.hiker, dir: "left", sight: 3, trainer: { id: "otosc_t1", cls: "hiker", name: "Upside Ed", team: [["joeyq", 63], ["goobro", 64], ["kickaroo", 65]], money: 2600, intro: "!elttab a s'tI ...Sorry. It's a battle! I've been down here too long.", lose: "!tsol I", after: "Press the opposite way. It gets easier. Then you leave and it gets hard again." } },
      { id: "otosc_t2", x: 4, y: 8, look: LOOK.girl, dir: "right", sight: 3, trainer: { id: "otosc_t2", cls: "picnicker", name: "Bella", team: [["okaypi", 64], ["smudgeon", 63]], money: 1300, intro: "I came in here for a picnic and I can't find the way out! Battle!", lose: "It's going to be okay. Probably.", after: "The way out is down. Which means press up. I think." } },
    ],
  };
  async function boomerang(f) {
    if (flag(f)) return; set(f);
    const e = S.npc({ tosB1: "otosc_b1", tosB2: "otosc_b2", tosB3: "otosc_b3" }[f]); if (e) S.remove(e);
    const n = ["tosB1", "tosB2", "tosB3"].filter(k => flag(k)).length;
    M.sfx && M.sfx("item");
    await say("{p} found one of kiqsk's boomerangs! (" + n + " of 3)");
  }
  async function kiqskTrial() {
    if (flag("pintos")) return;
    const k = S.npc("otosc_kiq"); if (k) S.faceP(k);
    const n = ["tosB1", "tosB2", "tosB3"].filter(f => flag(f)).length;
    if (n < 3) { await say("G'day! You made it to the back! Upside down and all!", "kiqsk"); await say("You've got " + n + " of my 3 boomerangs. Find the rest and come back. Remember: up is down!", "kiqsk"); return; }
    await say("All three boomerangs! Too right! You're a natural Down Under!", "kiqsk");
    await say("Now watch. You throw a boomerang, and it comes back. Like BAC. Everybody always comes back.", "kiqsk");
    await say("Here goes!");
    M.shakeT = 30; M.sfx && M.sfx("run");
    await say("The boomerang comes back... with something holding it! It's the Host of the call!");
    const res = await S.wild("kickaroo", 70, { host: true, row: "trialtos", boost: { atk: 1, def: 1, spe: 1 }, canRun: false, music: "boss" });
    if (res !== "win") { await say("Crikey, it hopped off with my boomerang! Give it a sec, it always comes back.", "kiqsk"); return; }
    set("pintos"); set("trialtos");
    await say("Too right! You beat the Host of the call!", "kiqsk");
    await S.give("pintos");
    await say("The Terms of Service Pin. Five pins! You've done every trial on the Old Call!", "kiqsk");
    await say("The tortoise-looking fella went up through here. Fine Print Point. Right behind me. Go on, he's waiting. G'day!", "kiqsk");
    if (k) { await M.fade(true, 12); S.remove(k); await M.fade(false, 12); }
    M.toast("The way to Fine Print Point is open.", { life: 200 });
  }
  // the Smudge Caves: the original Terms of Service (very smudged)
  const SCAVE = Object.assign({}, CAVE, { Z: { t: "oc_warn", solid: 1, say: ["Writing on the wall, smudged with iced tea:", "\"...if the call ends, Mortimer dies... ~~~~ 10,000 ~~~~ Mortimer ~~~~\""] } });
  MAPS.octos_smudge = {
    name: "Smudge Caves", outdoor: false, music: "wacroad", legend: SCAVE,
    rows: [
      "CCCCCCCCCCCCCCCC",
      "CccZccccccZcccrC",
      "CceeeccccceeeecC",
      "CceeeccCCceeeecC",
      "CcccccccccccccCC",
      "CCcccZcccccCcccC",
      "CceeeccccceeeecC",
      "CceeeccccceeeecC",
      "CcccccccccccccrC",
      "CCCCCCCccCCCCCCC",
      "CCCCCCCXXCCCCCCC",
      "CCCCCCCCCCCCCCCC",
    ],
    warps: [{ x: 7, y: 10, to: "octos_route", tx: 20, ty: 4, dir: "down" }, { x: 8, y: 10, to: "octos_route", tx: 20, ty: 4, dir: "down" }],
    wild: { cave: { lv: [62, 66], mons: [["smudgeon", 34], ["inkognito", 8], ["probabee", 14], ["lonecall", 14], ["goobling", 10], ["goobro", 8], ["okaypi", 6], ["crowdcall", 6]] } },
    items: [{ x: 13, y: 1, item: "disc49" }, { x: 1, y: 8, item: "luckybagel" }],
    hidden: [{ x: 13, y: 4, item: "maxrejoin" }],
    npcs: [
      { id: "otosm_a", x: 10, y: 7, look: LOOK.archivist, dir: "left", name: "Scholar", talk: async () => {
        await say("I've been un-smudging the original Terms for a year. I've got one more word.", "Scholar");
        await say("\"...Mortimer is watched over by the Tortoise of Ten Thousand Steps.\" That's what the 10,000 is!", "Scholar");
        await say("An old story says a giant tortoise sleeps on Fine Print Point. It wakes up for someone who's walked ten thousand steps since finding Mortimer.", "Scholar");
        if (!flag("ocDone")) await say("Which means first somebody has to find Mortimer. That's not my department.", "Scholar");
      } },
    ],
  };
  // Fine Print Point: the very top. Mortimer is here doing self-recollection
  MAPS.octos_peak = {
    name: "Fine Print Point", music: "mccIsland", legend: isle({ b: { t: "bench", solid: 1, say: "A bench with a view of every island. A little plaque: \"For self-recollection. Bring snacks.\"" } }), border: "water",
    rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~::::::::::::::::::~~~~",
      "~~~::::::::bbb:::::::::~~~",
      "~~:::f..............f:::~~",
      "~::....................::~",
      "~::.......Y......Y.....::~",
      "~:::..................:::~",
      "~~:::...f..........f..::~~",
      "~~~::................::~~~",
      "~~~~::..............::~~~~",
      "~~~~~::............::~~~~~",
      "~~~~~~::..........::~~~~~~",
      "~~~~~~~::........::~~~~~~~",
      "~~~~~~~~:........:~~~~~~~~",
      "~~~~~~~~K........K~~~~~~~~",
      "~~~~~~~~KK......KK~~~~~~~~",
      "~~~~~~~~KKK....KKK~~~~~~~~",
      "~~~~~~~~KKKK..KKKK~~~~~~~~",
    ],
    warps: [{ x: 12, y: 17, to: "octos_cave", tx: 9, ty: 1, dir: "down" }, { x: 13, y: 17, to: "octos_cave", tx: 9, ty: 1, dir: "down" }],
    npcs: [
      { id: "otosp_mort", x: 12, y: 3, look: LOOK.mortimer, dir: "up", name: "Mortimer", hide: "ocDone", talk: finale },
      { id: "otosp_shell", x: 19, y: 5, sprite: "orb", dir: "down", name: "???", show: "ocDone", hide: "caughtMyria", talk: tortoise },
    ],
    triggers: [{ x: 8, y: 9, w: 10, h: 2, when: () => flag("pintos") && !flag("ocDone"), run: finale }],
  };

  /* ================= the finale: Mortimer, Timrek, and the Terms of Service ================= */
  async function finale() {
    if (flag("ocDone")) return;
    const mo = S.npc("otosp_mort");
    if (!flag("ocFoundMort")) {
      set("ocFoundMort");
      await say("Mortimer is sitting on the bench, looking out at the islands. He hasn't noticed you.");
      if (mo) { mo.dir = "down"; await S.emote(mo); }
      await say("Oh! {p}! Welcome in! What are you doing all the way out here?", "Mortimer");
      await say("Me? I've been doing some self-recollection. Remembering the old call. 46 days. 100 days. The night it ended.", "Mortimer");
      await say("It was a monumental call. And I realized I never said goodbye to it. So I came out here to do that.", "Mortimer");
    }
    await say("STOP RIGHT THERE!", "???");
    await M.fade(true, 8);
    const t = S.spawn({ id: "otosp_tim", x: 16, y: 6, look: LOOK.boss, dir: "left", name: "Timrek" });
    await M.fade(false, 8); await S.emote(t);
    await say("I found him! I found Mortimer's body first! By Section 4.3 of the Terms of Service, I am the HOST!", "Timrek");
    await say("My body? It's right here. I'm using it.", "Mortimer");
    await say("The Terms say if the call ends, Mortimer dies, and whoever finds his body first becomes the host. The call ENDED. I FOUND you. HOST.", "Timrek");
    await say("Timrek, the old call ended. The new one didn't. It's still going. {p} saved it, remember?", "Mortimer");
    await say("...", "Timrek");
    await say("Hey. It's probably nothing.", "Timrek");
    await say("FINE. Then I'll take the host chair the old-fashioned way. Nobody's ever beaten the boss twice!", "Timrek");
    const tr = { id: "oc_timrek", cls: "boss", name: "Timrek", money: 9000, music: "boss",
      team: [["hahyena", 72], ["resumoth", 72], ["gasmasque", 73], ["windowolf", 73], ["inkognito", 74], ["disconnect", 76, ["callended", "darkpulse", "afk", "sofunny"]]],
      intro: "The Terms are on my side! Probably!", lose: "Twice?! Nobody beats the boss twice!" };
    const r = await S.battle(tr, t);
    if (r !== "win") { if (t) S.remove(t); return; }
    await say("Twice. Nobody's ever done that. Not even me. And I'm me.", "Timrek");
    await say("Speaking of the Terms. Look at the smudged part. I had the Scholar in the Smudge Caves send me a copy.", "Mortimer");
    await say("\"...Mortimer is watched over by the Tortoise of Ten Thousand Steps.\" Ha! I'd forgotten that old story.", "Mortimer");
    await say("Hey everybody!", "BrandonMP611");
    await M.fade(true, 8);
    S.spawn({ id: "otosp_br", x: 8, y: 6, look: LOOK.brandon, dir: "right", name: "BrandonMP611" });
    await M.fade(false, 8);
    await say("I took the boat over. Did you know an octopus has three hearts?", "BrandonMP611");
    await say("Some people say they start with zero. Then they grow one. Then they've got three.", "BrandonMP611");
    await say("That's BAC. We started with zero. Now we've got a whole call. And all of you. That's what makes BAC BAC.", "BrandonMP611");
    if (t) S.faceP(t);
    await say("...Fine. Here. My business card. If you ever need a host. You know where to find me.", "Timrek");
    await say("TIMREK THE TERRIBLE - HOST. On the back, in very small writing: \"Good game.\"", "Business card");
    await say("I'm still Timrek the Terrible. Don't tell anyone about the back of the card.", "Timrek");
    await say("I'm always watching.", "Timrek");
    if (t) { await M.fade(true, 14); S.remove(t); await M.fade(false, 14); }
    if (mo) S.faceP(mo);
    await say("{p}, thank you. For coming all this way. It's going to be okay. It always was.", "Mortimer");
    await S.give("disc50");
    await say("Disc 50 is It's Okay. It heals, and it makes everything feel okay. I think you've earned it.", "Mortimer");
    await say("Let's go home. Enjoy the show, everyone. We'll see you guys at a year.", "Mortimer");
    set("ocDone"); M.G.ocStepsAt = M.G.steps || 0;
    await M.fade(true, 24);
    for (const id of ["lab", "lobby", "oc143_route", "ocny_route", "octos_peak"]) M.rebuild(id);
    await M.enter("lab", 8, 9, "up", { instant: true });
    await M.fade(false, 24);
    await say("Back at Mortimer's House, everything is just like it was. The door is unlocked. It was always unlocked. It's a pull door.");
    await say("Ah, home. Not much has changed. A monumental adventure, wasn't it?", "Mortimer");
    await say("The shrine on the Old Call should be open now. And I hear something at the top of Record Peak has been waiting for you.", "Mortimer");
    await say("And if you ever take ten thousand steps... well. Old stories are sometimes true.", "Mortimer");
    M.toast("You found Mortimer! New things wait on the Old Call.", { life: 260 });
  }
  // the Tortoise of Ten Thousand Steps: sleeps until you've walked 10,000 steps since finding Mortimer
  async function tortoise() {
    const left = 10000 - ((M.G.steps || 0) - (M.G.ocStepsAt || 0));
    if (left > 0) { await say("A giant shell, as big as a house. It's snoring."); await say("It feels like it'll wake up when you've walked " + left.toLocaleString("en-US") + " more steps."); return; }
    await legendary("myriatort", 72, "caughtMyria", ["The giant shell rumbles. Ten thousand steps. It's awake!", "The Tortoise of Ten Thousand Steps stands up!"], "otosp_shell");
    eyeCheck();
  }
  // catch the three Old Call legends and the Old Server starts watching back
  function eyeCheck() {
    if (flag("ocEyeOn") || !(flag("caughtFadeout") && flag("caughtRecord") && flag("caughtMyria"))) return;
    set("ocEyeOn"); M.rebuild("oc143_server");
    M.toast("Far away, every monitor in the Old Server shows an eye. \"I'm always watching.\"", { life: 260 });
  }
  M.ocEverwatch = async () => {
    await say("Every monitor in the room shows the same thing: an eye. It blinks.");
    await say("\"I'm always watching.\"");
    await legendary("everwatch", 75, "caughtEver", ["The eye climbs out of the screens! It's a BACemon!"], "o143v_eye");
  };
  // Fadeout counts toward the eye too
  const shrineFade = MAPS.oc143_shrine.npcs[0], fadeTalk = shrineFade.talk; shrineFade.talk = async () => { await fadeTalk(); eyeCheck(); };
  /* ================= the Camera: photo spots, the album, and the Photographer's prizes ================= */
  const SPOTS = [
    ["p_mile", "oc46", 11, 12, "The Monumental Milestone"], ["p_roll", "oc46_route", 16, 3, "The Roll Call Field"], ["p_studio", "oc100", 28, 14, "The BAC Studio"], ["p_bowl", "oc100_beach", 22, 6, "The Giant Cereal Bowl"],
    ["p_end", "oc143", 20, 15, "Where the Call Ended"], ["p_fire", "ocny", 5, 15, "The Fireworks"], ["p_peak", "ocny_route", 17, 3, "Record Peak"], ["p_print", "octos_peak", 15, 5, "Fine Print Point"],
    ["p_lobby", "lobby", 17, 11, "Lobby Town"], ["p_vg", "vanilla", 14, 7, "The Vanilla Gorilla"], ["p_bean", "illinois", 14, 10, "The Bean"], ["p_mcc", "mcc", 15, 9, "MCC Island"],
    ["p_home2", "home2", 17, 10, "Home 2"], ["p_harpy", "harpy_hollow", 15, 12, "Harpy Hollow"], ["p_hershey", "hersheypark", 22, 16, "Hersheypark"], ["p_sky", "skyblock", 2, 22, "SkyBlock"],
  ];
  M.PHOTO_SPOTS = SPOTS;
  const photos = () => (M.G.photos = M.G.photos || {});
  for (const [id, map, x, y, name] of SPOTS) {
    if (!MAPS[map]) continue;
    (MAPS[map].npcs = MAPS[map].npcs || []).push({ id: "tri_" + id, x, y, sprite: "tripod", still: true, name: "Camera stand", when: () => M.has("camera"), talk: () => snap(id, name) });
  }
  async function snap(id, name) {
    const lead = M.G.party.find(m => m.hp > 0) || M.G.party[0]; if (!lead) return;
    const sp = DATA.SPECIES[lead.id].name, had = photos()[id];
    await say("A camera stand. A little sign: \"" + name.toUpperCase() + ". Perfect spot for a picture!\"");
    if (!(await M.yesno((had ? "Retake the picture" : "Take a picture") + " here with " + sp + "?"))) return;
    M.sfx && M.sfx("select");
    await new Promise(res => { let t = 0; M.push({ update() { if (++t > 14) { M.finish(this); res(); } }, draw() { const w = M.ctx(); w.fillStyle = "rgba(255,255,255," + Math.max(0, 1 - t / 14) + ")"; w.fillRect(0, 0, 240, 160); } }); });
    photos()[id] = { mon: lead.id, gold: !!lead.gold, at: Date.now() };
    const n = Object.keys(photos()).filter(k => SPOTS.some(s => s[0] === k)).length;
    await say("Click! A picture of " + sp + " at " + name + ". (" + n + " of " + SPOTS.length + " spots)");
    if (n === SPOTS.length && !flag("photosDone")) await say("Every spot! The Photographer in Milestone Bay will want to see this.");
  }
  // the album: the Camera in your bag
  M.keyItems.camera = async function () {
    let i = 0;
    await M.push({
      update(I) {
        if (I.hit("b") || I.hit("start")) { M.sfx && M.sfx("back"); M.finish(this); return; }
        const n = SPOTS.length;
        if (I.hitR("right")) { i = (i + 1) % n; M.sfx && M.sfx("move"); } if (I.hitR("left")) { i = (i + n - 1) % n; M.sfx && M.sfx("move"); }
        if (I.hitR("down")) { i = (i + 4) % n; M.sfx && M.sfx("move"); } if (I.hitR("up")) { i = (i + n - 4) % n; M.sfx && M.sfx("move"); }
      },
      draw() {
        const ctx = M.ctx(), page = Math.floor(i / 8), ph = photos();
        M.rect(0, 0, 240, 160, "#5a3a28"); M.rect(4, 4, 232, 124, "#f4ecd8");
        for (let k = 0; k < 8; k++) {
          const idx = page * 8 + k, s = SPOTS[idx]; if (!s) break;
          const x = 10 + (k % 4) * 56, y = 10 + Math.floor(k / 4) * 58, p = ph[s[0]];
          M.rect(x - 2, y - 2, 54, 42, idx === i ? "#e84848" : "#c8b898"); M.rect(x, y, 50, 38, "#28303c");
          if (p) {
            try { const m = M.build(s[1]); ctx.save(); ctx.beginPath(); ctx.rect(x, y, 50, 38); ctx.clip(); ctx.drawImage(m.canvas, s[2] * 16 + 8 - 50, s[3] * 16 + 8 - 38, 100, 76, x, y, 50, 38); ctx.restore(); } catch (e) {}
            try { ctx.drawImage(M.monC(p.mon, { gold: p.gold }), x + 22, y + 10, 28, 28); } catch (e) {}
          } else M.ctext("?", x + 25, y + 13, "#a0a8b0");
          M.text(String(idx + 1), x + 1, y + 39, "#5a4a3a");
        }
        M.box(0, 128, 240, 32);
        const s = SPOTS[i], p = ph[s[0]];
        M.text(s[4], 8, 134); M.rtext(p ? DATA.SPECIES[p.mon].name : "NO PICTURE YET", 232, 134, p ? "#3a5ab0" : "#a0a8b0");
        M.rtext("PAGE " + (page + 1) + "/2  " + Object.keys(ph).length + "/" + SPOTS.length, 232, 146, "#585868");
      },
    });
  };
  // the Photographer in Milestone Bay hands out prizes as the album fills up
  M.photoReward = async function () {
    const n = Object.keys(photos()).filter(k => SPOTS.some(s => s[0] === k)).length;
    await say("Did you get a picture? Let me see the album! " + n + " of " + SPOTS.length + " spots!", "Photographer");
    const tiers = [[4, "photo4", "luckybagel"], [8, "photo8", "maxrejoin"], [12, "photo12", "moonseed"], [16, "photosDone", null]];
    let gave = false;
    for (const [need, f, item] of tiers) {
      if (n < need || flag(f)) continue;
      set(f); gave = true;
      if (item) { await say(need + " pictures! Here, this is for you.", "Photographer"); await S.give(item); }
      else {
        await say("EVERY SPOT. The whole album. The islands, the mainland, everything. I'm going to cry. Did you get a picture of me crying? You should.", "Photographer");
        M.G.tickets = (M.G.tickets | 0) + 500;
        await say("{p} got 500 BAC Arcade tickets! (The Photographer has a lot of them. Nobody knows why.)");
      }
    }
    if (!gave) await say(n < SPOTS.length ? "Look for the little camera stands. There are " + SPOTS.length + " of them. Some are back on the mainland!" : "The best album I've ever seen. And I've seen every album.", "Photographer");
  };

  /* ================= new BACemon on the mainland (so everyone meets a few before the Old Call) ================= */
  const addWild = (map, kind, list) => { const w = MAPS[map] && MAPS[map].wild && MAPS[map].wild[kind]; if (w) for (const e of list) if (!w.mons.some(m => m[0] === e[0])) w.mons.push(e); };
  addWild("route1", "grass", [["twobird", 8]]);
  addWild("beaglewoods", "grass", [["fiddlestick", 8], ["pixling", 6]]);
  addWild("route2", "grass", [["credicalf", 8], ["clickit", 8]]);
  addWild("factory1", "cave", [["lowbatt", 10]]); addWild("factory2", "cave", [["lowbatt", 10]]);
  addWild("mcc", "water", [["newtwist", 10], ["zeroctopus", 8]]); addWild("mcc", "fish", [["zeroctopus", 8]]);
  addWild("skybattle", "grass", [["fanlet", 8]]);
  addWild("holewall", "cave", [["goobling", 10]]);
  addWild("home2", "grass", [["popuppy", 8], ["resumite", 6]]); addWild("home2", "water", [["loopling", 8]]);
  addWild("harpy_hollow", "grass", [["brothlet", 10]]);
  addWild("hersheypark", "grass", [["fizzwork", 8]]);
  addWild("route7", "grass", [["smudgeon", 8], ["probabee", 4]]);
  addWild("wacroad", "grass", [["lonecall", 6]]);

  /* ================= the quest log and the story goal for the Old Call ================= */
  const Q = (id, name, hint, start, done) => ({ id, name, hint, start, done });
  M.QUESTS.push(
    Q("occat", "Peter's Cat", "Peter's cat keeps getting into the heater and running off. Find her on 100 Days Isle, the Old Call and New Year's Isle.", () => flag("oc100CatOn"), () => flag("ocCatDone")),
    Q("ocfan", "The Biggest Fan", "Show the Biggest Fan on Bowl Beach a Biggestfan.", () => flag("arr_oc100"), () => flag("oc100Fan")),
    Q("ocphoto", "Did You Get a Picture?", "Take a picture at every camera stand (16 of them, some on the mainland), then show the Photographer in Milestone Bay.", () => M.has("camera"), () => flag("photosDone")),
    Q("oclegend", "Old Call Legends", "Catch the BACemon of the shrine, of Record Peak, and of the ten thousand steps. Then see what's watching.", () => flag("ocDone"), () => flag("caughtEver")),
  );
  const goal0 = M.storyGoal;
  M.storyGoal = function () {
    if (!flag("ocMissing") || flag("ocDone")) return goal0();
    if (!flag("ocBoat")) return ["Mortimer is missing", "Somebody is waiting at Mortimer's door in Lobby Town."];
    const next = [["pin46", "46 Days Isle", "DidoDidoDido runs roll call at the top of Inspiration Point."], ["pin100", "100 Days Isle", "Finley and Samuel Seabury are at the BAC Studio in Hundred Harbor."], ["pin143", "the Old Call", "Pop-ups are pouring out of the Old Server, north of Last Ping."], ["pinny", "New Year's Isle", "EthanChannel is filming a Short on the Countdown stage in Confetti Cove."], ["pintos", "Terms of Service Isle", "kiqsk is waiting at the Down Under cave on Clause Cliffs."]].find(([f]) => !flag(f));
    if (next) return ["Find Mortimer: " + next[1], "Take the Old Call boat from the Illinois dock. " + next[2]];
    return ["Find Mortimer", "He's at the very top of Terms of Service Isle: Fine Print Point, past kiqsk's cave."];
  };
  /* ================= the Town Map: the Old Call islands, along the bottom of the map ================= */
  REGION.push(
    { id: "oc46", name: "46 Days Isle", x: 156, y: 128, blurb: "Milestone Bay. We did it!" },
    { id: "oc100", name: "100 Days Isle", x: 173, y: 122, blurb: "Hundred Harbor. Iced tea only." },
    { id: "oc143", name: "The Old Call", x: 206, y: 117, blurb: "Last Ping. Where the call ended." },
    { id: "ocny", name: "New Year's Isle", x: 222, y: 106, blurb: "Confetti Cove. Almost midnight." },
    { id: "octos", name: "Terms of Service Isle", x: 209, y: 131, blurb: "Fine Print. Read the fine print." },
  );
  ROADS.push(["home2", "oc46", "sea"], ["oc46", "oc100", "sea"], ["oc100", "oc143", "sea"], ["oc143", "ocny", "sea"], ["ocny", "octos", "sea"]);
  M.regionExtra = (M.regionExtra || []).concat([(x, blob) => {
    for (const [cx, cy, fog] of [[156, 128], [173, 122], [206, 117, 1], [222, 106], [209, 131]]) {
      blob([[cx - 6, cy - 4], [cx + 5, cy - 4], [cx + 6, cy + 3], [cx - 5, cy + 4]], fog ? "#a8b8a0" : "#88c060", "#e8d8a0");
      if (fog) { x.fillStyle = "rgba(240,244,250,0.55)"; x.fillRect(cx - 10, cy - 6, 20, 3); x.fillRect(cx - 8, cy + 2, 18, 2); }
    }
  }]);
  /* ================= more side quests on the Old Call ================= */
  A.CRE.page = { pal: { k: "#28303c", W: "#f8f4e8", w: "#d8d0c0", L: "#8a8a9a" }, down: [
    "................", "................", "................", "................", "................", "................", "................", "................", "................",
    ".....kkkkkk.....", "....kWWWWWWk....", "....kWLLLLWk....", "....kWWWWWWk....", "....kWLLLWWk....", "....kWWWWWWk....", "....kWLLLLwk....", ".....kkkkkk.....", "................", "................", "................"] };
  const npcOf = (map, id) => (MAPS[map].npcs || []).find(n => n.id === id);
  const wrapTalk = (map, id, fn) => { const n = npcOf(map, id); if (!n) return; const base = n.talk; n.talk = async (...a) => { if (await fn()) return; return typeof base === "function" ? base(...a) : Array.isArray(base) ? (async () => { for (const s of base) await say(s, n.name); })() : base && say(base, n.name); }; };

  // 1) Iced Tea Delivery: BaconBrother's regulars on the other islands never come in for their iced tea
  const TEA = [["tea_arch", "the Archivist in Last Ping"], ["tea_timer", "Timer on New Year's Isle"], ["tea_clerk", "the Clerk on Terms of Service Isle"]];
  wrapTalk("oc100_cafe", "o100k_bacon", async () => {
    if (!flag("oc100Bacon")) return false;
    if (flag("teaDone")) return false;
    if (!flag("q_tea")) {
      set("q_tea");
      await say("Hey. You go island to island, right? I have three regulars who never come in for their iced tea anymore.", "BaconBrother");
      await say("The Archivist in Last Ping. Timer on New Year's Isle. The Clerk on Terms of Service Isle. Take them their iced tea. It's already poured. It'll stay cold. It's iced tea.", "BaconBrother");
      return true;
    }
    const n = TEA.filter(([f]) => flag(f)).length;
    if (n < 3) { await say("Still delivering? " + n + " of 3. Left: " + TEA.filter(([f]) => !flag(f)).map(t => t[1]).join(", ") + ".", "BaconBrother"); return true; }
    set("teaDone");
    await say("All three! They all said thanks? Of course they did. It's iced tea. The best drink ever made.", "BaconBrother");
    await S.give("endlesstea"); await S.give("luckybagel");
    await say("Endless Tea. It's like regular iced tea, but it never ends. Like a good call.", "BaconBrother");
    return true;
  });
  const deliver = (map, id, f, lines) => wrapTalk(map, id, async () => {
    if (!flag("q_tea") || flag(f)) return false;
    set(f); M.sfx && M.sfx("item");
    await say("{p} handed over an iced tea from Morning Coffee.");
    for (const [t, who] of lines) await say(t, who);
    return true;
  });

  // 2) The Last Message: four pages of the old call's log blew away into the fog
  const PAGES = [["log1", "oc143_route", 22, 26, "Day 1: \"Welcome in!\""], ["log2", "oc143_server", 16, 10, "Day 46: \"We did it! We hit a lot of time in a call!\""], ["log3", "oc143_sad", 6, 2, "Day 100: \"We survived 100 days in a Discord call.\""], ["log4", "oc143", 6, 18, "Day 143: \"We'll see you. Soon.\""]];
  for (const [f, map, x, y, text] of PAGES) (MAPS[map].npcs = MAPS[map].npcs || []).push({ id: "pg_" + f, x, y, sprite: "page", still: true, name: "Log page", show: "q_logs", hide: f, talk: async () => {
    set(f); const e = S.npc("pg_" + f); if (e) S.remove(e); M.sfx && M.sfx("item");
    await say("{p} found a page of the old call's log! It says:"); await say(text);
    await say("Log pages: " + PAGES.filter(p => flag(p[0])).length + " of 4.");
  } });
  wrapTalk("oc143_log", "o143l_a", async () => {
    if (flag("logsDone")) return false;
    if (!flag("q_logs")) {
      set("q_logs");
      await say("Oh dear. Four pages of the old call's log blew out the window into the fog. Day 1, day 46, day 100 and day 143.", "Archivist");
      await say("They'll be somewhere on this island. In the fields, the Old Server, the Sad News House, the beach. Would you look?", "Archivist");
      return true;
    }
    const n = PAGES.filter(p => flag(p[0])).length;
    if (n < 4) { await say("Pages found: " + n + " of 4. The fog takes them everywhere.", "Archivist"); return true; }
    set("logsDone");
    await say("All four! Day 1, day 46, day 100, day 143. The whole old call, start to finish.", "Archivist");
    await say("\"Welcome in.\" \"We did it.\" \"We survived.\" \"We'll see you. Soon.\" ...That's a good story. Thank you.", "Archivist");
    await S.give("maxrejoin"); await S.give("zebrabread");
    return true;
  });

  // the iced tea deliveries go on top of everyone else's talk (so they always come first)
  deliver("oc143_log", "o143l_a", "tea_arch", [["Iced tea! From BaconBrother? He remembered. I've been filing for days without a break.", "Archivist"]]);
  deliver("ocny_stage", "onys_tmr", "tea_timer", [["...", "Timer"], ["Timer drinks the whole thing without a word. Then he gives a very big thumbs up.", null]]);
  deliver("octos_office", "otoso_a", "tea_clerk", [["Iced tea? Per Section 9 of the Terms, I accept. Tell BaconBrother it's the best drink ever made. He'll know.", "Clerk"]]);

  // 3) The World Record Chase: run Record Peak, bottom to top, in 45 seconds (EthanChannel wants it for a Short)
  const WR_MS = 45000;
  wrapTalk("ocny_stage", "onys_eth", async () => {
    if (!flag("pinny") || flag("wrDone")) return false;
    if (!flag("q_wr")) {
      set("q_wr");
      await say("Next Short idea: the World Record Chase! The old call tried to set a world record on Record Peak. Nobody remembers what for.", "EthanChannel");
      await say("Run from the bottom of Record Peak to the summit in 45 seconds. The clock starts when you step onto the trail. I'll film from the top.", "EthanChannel");
      await say("Tip: BACemon popping out of the grass cost you time. A Do Not Disturb might help.", "EthanChannel");
      return true;
    }
    await say("The World Record Chase: bottom of Record Peak to the summit, 45 seconds. Your best so far: " + (M.G.wrBest ? (M.G.wrBest / 1000).toFixed(1) + "s" : "none") + ".", "EthanChannel");
    return true;
  });
  MAPS.ocny_route.triggers = (MAPS.ocny_route.triggers || []).concat([
    { x: 10, y: 24, w: 4, h: 1, when: () => flag("q_wr") && !flag("wrDone"), run: async () => { M.G.wrT0 = Date.now(); M.toast("WORLD RECORD CHASE: GO! 45 seconds to the summit!", { life: 120 }); } },
    { x: 3, y: 3, w: 18, h: 1, when: () => flag("q_wr") && !flag("wrDone") && M.G.wrT0, run: async () => {
      const t = Date.now() - M.G.wrT0; M.G.wrT0 = 0; M.G.wrBest = Math.min(M.G.wrBest || 9e9, t);
      if (t > WR_MS) { await say("Time: " + (t / 1000).toFixed(1) + " seconds. Too slow for the record! Head back down and try again."); return; }
      set("wrDone"); M.sfx && M.sfx("badge");
      await say("Time: " + (t / 1000).toFixed(1) + " seconds! A new world record! Somewhere, EthanChannel is screaming.");
      await S.give("luckybagel"); await S.give("maxdnd");
    } },
  ]);

  // 4) Timrek's résumés: he left one on every island. After the finale he turns up in Lobby Town
  const RESUMES = [["res1", "oc46_route", 20, 18], ["res2", "oc100_beach", 4, 3], ["res3", "oc143_route", 10, 19], ["res4", "ocny_route", 22, 7], ["res5", "octos_route", 22, 10]];
  for (const [f, map, x, y] of RESUMES) (MAPS[map].npcs = MAPS[map].npcs || []).push({ id: "rs_" + f, x, y, sprite: "page", still: true, name: "Résumé", hide: f, talk: async () => {
    set(f); set("q_resume"); const e = S.npc("rs_" + f); if (e) S.remove(e); M.sfx && M.sfx("item");
    const n = RESUMES.filter(r => flag(r[0])).length;
    await say("{p} picked up a résumé. \"TIMREK THE TERRIBLE. Professional Host. Experience: hosting.\"");
    await say(n < 5 ? "Timrek's résumés: " + n + " of 5. He must have left one on every island." : "That's all five of Timrek's résumés. He'll want them back. Probably.");
  } });
  MAPS.lobby.npcs.push({ id: "oc_timrek2", x: 17, y: 6, look: LOOK.boss, dir: "left", name: "Timrek", show: "ocDone", hide: "resumeDone", talk: async () => {
    const n = RESUMES.filter(r => flag(r[0])).length;
    if (n < 5) { await say("I'm not waiting. I'm loitering. Professionally. There's a difference.", "Timrek"); if (n) await say("...Is that my résumé? You have " + n + "? I left five. One on every island. For networking.", "Timrek"); return; }
    set("resumeDone");
    await say("You... collected all five of my résumés? And you READ them?", "Timrek");
    await say("Nobody reads my résumé. Nobody reads anything. Except the Terms of Service. And now you.", "Timrek");
    await say("Fine. Take this. It laughs exactly like me. I don't know why. It's probably nothing.", "Timrek");
    const m = BATTLE.mk("hahyena", 50, { met: { map: "Lobby Town", lv: 50 } }), r = M.addMon(m);
    M.sfx && M.sfx("keyitem"); await say("{p} got Hahyena!"); if (r.where === "box") await say("Hahyena was sent to Box " + (r.box + 1) + " on the PC.");
    await say("I'm always watching. And now, so is your Hahyena.", "Timrek");
  } });

  M.QUESTS.push(
    Q("octea", "Iced Tea Delivery", "BaconBrother in Hundred Harbor needs iced tea delivered to the Archivist, Timer and the Clerk.", () => flag("q_tea"), () => flag("teaDone")),
    Q("oclogs", "The Last Message", "Find the four lost pages of the old call's log around Last Ping for the Archivist.", () => flag("q_logs"), () => flag("logsDone")),
    Q("ocwr", "The World Record Chase", "Run Record Peak from the bottom to the summit in 45 seconds for EthanChannel's Short.", () => flag("q_wr"), () => flag("wrDone")),
    Q("ocresume", "Timrek's Résumés", "Timrek left a résumé on every Old Call island. Collect all five and give them back. He'll turn up eventually.", () => flag("q_resume"), () => flag("resumeDone")),
  );
  /* ================= island 6 (after the finale): Somewhere Around There (246 days... somewhere around there) ================= */
  ISLANDS.push({ id: "oc246", name: "Somewhere Around There", at: [9, 13], need: () => flag("ocDone") });
  MAPS.oc246 = {
    name: "Somewhere Around There", music: "wacroad", legend: isle(), border: "water", overlay: FOG,
    rows: [
      "~~~~~~~~~~~~~~~~~~~~",
      "~~~~KKKKKKKKKKKK~~~~",
      "~~~KKKKKKKKKKKKKK~~~",
      "~~KKK..........KKK~~",
      '~~KK..""""..""""KK~~',
      '~~K...""""..""""..K~',
      "~~K...............K~",
      "~~KK..Y.......Y..KK~",
      "~~~K.............K~~",
      "~~~KK...........KK~~",
      "~~~~K::::::::::K~~~~",
      "~~~~~::::::::::~~~~~",
      "~~~~~~::::::::~~~~~~",
      "~~~~~~~~~DD~~~~~~~~~",
      "~~~~~~~~~DD~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~",
    ],
    blds: [{ x: 8, y: 1, w: 4, h: 3, kind: "cavemouth", door: 2, to: "oc246_cave", tx: 10, ty: 14, say: "A cave. Scratched on the rock: 246 DAYS. SOMEWHERE AROUND THERE." }],
    signs: [{ x: 6, y: 9, text: "246 DAYS\nThe next call made it here. Somewhere around there." }],
    wild: { grass: { lv: [66, 70], mons: [["crowdcall", 14], ["incredibull", 12], ["biggestfan", 10], ["shutterclaw", 10], ["resumoth", 10], ["souperior", 10], ["inkognito", 10], ["goobro", 12], ["kickaroo", 6], ["peekat", 6]] } },
    npcs: [
      { id: "o246_cap", x: 11, y: 13, look: LOOK.captain, dir: "left", name: "Captain", talk: () => boatTrip("oc246") },
      { id: "o246_a", x: 13, y: 8, look: LOOK.old, dir: "left", talk: ["Where is this island? Nobody knows exactly. Somewhere around there.", "The next call hit 246 days. This is where it washed up. Roughly."] },
    ],
  };
  ARRIVE.oc246 = async () => {
    await say("The captain squints at the map. \"246 days. It's... somewhere around there.\" After a long while, an island appears out of the fog.");
    await say("It's the farthest one out. The BACemon here look tough.");
  };
  const CAVE6 = Object.assign({}, CAVE);
  MAPS.oc246_cave = {
    name: "The 246 Caverns", outdoor: false, music: "wacroad", legend: CAVE6,
    rows: [
      "CCCCCCCCCCCCCCCCCCCCCCCC",
      "CcccccccCCCCCCCCcccccucC",
      "CceeeeccCCcccCCCcceeeccC",
      "CceeeecccccccccccceeeccC",
      "CcccccccCCCCCCcccccccccC",
      "CCCcCCCCCceeeeCCCCCCcCCC",
      "CcccccccccceeeecccccccCC",
      "CceeeeccwwwwwwwccceeeccC",
      "CceeeeccwwwwwwwccceeeccC",
      "CcccccccwwwwwwwcccccccrC",
      "CCcccCCCCccccccCCCCcccCC",
      "CccccccccccccccccccccccC",
      "CceeeecccCCCCCccceeeeccC",
      "CceeeecccCCCCCccceeeeccC",
      "CcccccccccXXcccccccccccC",
      "CCCCCCCCCCXXCCCCCCCCCCCC",
    ],
    warps: [{ x: 10, y: 15, to: "oc246", tx: 10, ty: 4, dir: "down" }, { x: 11, y: 15, to: "oc246", tx: 10, ty: 4, dir: "down" }, { x: 21, y: 1, to: "oc246_host", tx: 6, ty: 8, dir: "up", sfx: "stairs" }],
    wild: { cave: { lv: [67, 72], mons: [["crowdcall", 12], ["windowolf", 10], ["fullcharge", 10], ["doubleclick", 10], ["midnova", 8], ["kickaroo", 8], ["heartopus", 4], ["inkognito", 10], ["goobro", 10], ["cellostick", 8], ["fillbucket", 10]] }, water: { lv: [66, 70], mons: [["heartopus", 10], ["macarenewt", 30], ["cerealoop", 30], ["shutterclaw", 30]] } },
    items: [{ x: 2, y: 1, item: "maxrejoin" }, { x: 21, y: 9, item: "zebrabread" }, { x: 12, y: 2, item: "luckybagel" }, { x: 1, y: 11, item: "ultracall" }],
    hidden: [{ x: 13, y: 6, item: "maxrejoin" }],
    npcs: [
      { id: "o246c_t1", x: 4, y: 11, look: LOOK.ace, dir: "right", sight: 4, trainer: { id: "o246c_t1", cls: "ace", name: "Rory", team: [["incredibull", 69], ["biggestfan", 69], ["souperior", 70]], money: 2800, intro: "246 days, somewhere around there. That's how long I've been training. Roughly.", lose: "Somewhere around there.", after: "Nobody knows exactly where this island is. I like it that way." } },
      { id: "o246c_t2", x: 18, y: 11, look: LOOK.ace2, dir: "left", sight: 4, trainer: { id: "o246c_t2", cls: "ace", name: "Skye", team: [["midnova", 70], ["windowolf", 70], ["shutterclaw", 70]], money: 2800, intro: "You beat Timrek twice? Prove it.", lose: "Okay. Proven.", after: "BrandonMP611 is down at the bottom. He keeps saying \"let's run it back.\"" } },
      { id: "o246c_t3", x: 6, y: 6, look: LOOK.hiker, dir: "right", sight: 4, trainer: { id: "o246c_t3", cls: "hiker", name: "Grant", team: [["kickaroo", 70], ["goobro", 70], ["fullcharge", 71]], money: 2840, intro: "The deeper you go, the stronger they get. I'm in the middle. Battle!", lose: "Middle of the road.", after: "Under the water there's an octopus with three hearts. Bring a lot of Ultra Calls." } },
      { id: "o246c_t4", x: 17, y: 4, look: LOOK.scientist, dir: "left", sight: 3, trainer: { id: "o246c_t4", cls: "scientist", name: "Dr. Vance", team: [["resumoth", 70], ["inkognito", 71], ["crowdcall", 71]], money: 2840, intro: "My research says this cave is 246 days deep. Somewhere around there.", lose: "Inconclusive.", after: "The stairs down lead to a room with a lot of Host energy. That's a scientific term." } },
      { id: "o246c_t5", x: 3, y: 2, look: LOOK.raver2, dir: "down", sight: 3, trainer: { id: "o246c_t5", cls: "raver", name: "Pulse", team: [["cellostick", 70], ["fillbucket", 70], ["macarenewt", 71]], money: 2130, intro: "Heeey! The deepest party in BAC! Battle!", lose: "Party's over.", after: "Did you know the Hosts can come back? They always come back. Like BAC." } },
    ],
  };
  // the Host Room: BrandonMP611 runs it back (all five Hosts, one after another, no healing in between)
  MAPS.oc246_host = {
    name: "The Host Room", outdoor: false, music: "league", legend: { " ": VOID, A: wall("lg_wT"), a: wall("lg_wB"), ".": floor("lg_floor"), c: floor("lg_carpet"), U: { t: "stairsUp" } },
    rows: [" AAAAAAAAAAA ", " aaaaaaaaaaa ", " ....ccc.... ", " ....ccc.... ", " ....ccc.... ", " ....ccc.... ", " ....ccc.... ", " ....ccc.... ", " .....U..... ", " ........... "],
    warps: [{ x: 6, y: 8, to: "oc246_cave", tx: 21, ty: 2, dir: "down", sfx: "stairs" }],
    npcs: [{ id: "o246h_br", x: 6, y: 3, look: LOOK.brandon, dir: "down", name: "BrandonMP611", talk: hostShowdown }],
  };
  const HOSTS = [["macarenewt", { atk: 1, def: 1, spe: 1 }], ["cerealoop", { spa: 1, spd: 1, spe: 1 }], ["windowolf", { atk: 1, spa: 1, spe: 1 }], ["midnova", { spa: 1, spd: 1, spe: 1 }], ["kickaroo", { atk: 1, def: 1, spe: 1 }]];
  async function hostShowdown() {
    if (!flag("o246Met")) {
      set("o246Met");
      await say("Hey! You found it! Somewhere around there.", "BrandonMP611");
      await say("This is where the Hosts come to rest. All five of them. And they're restless.", "BrandonMP611");
    }
    await say("Let's run it back. Let's take this one step further. All five Hosts, one after another. No healing in between.", "BrandonMP611");
    if (M.nuzGate && !(await M.nuzGate("hostShowdown"))) return;   // a Soul Link run: in step with your partner (mon/soullink.js)
    if (!(await M.yesno("Take on the Host Showdown?"))) { await say("Whenever you're ready. They'll be here. They always come back.", "BrandonMP611"); return; }
    for (let i = 0; i < HOSTS.length; i++) {
      const [id, boost] = HOSTS[i];
      await say("Host " + (i + 1) + " of 5!");
      const r = await S.wild(id, 75, { host: true, row: "hostShowdown", boost, canRun: false, music: "boss" });
      if (r !== "win") { await say("That's okay. Let's run it back. That's kind of the whole thing.", "BrandonMP611"); return; }
    }
    const first = !flag("hostShowdown"); set("hostShowdown");
    await say("All five! In a row! That's the Host of Hosts right there. That's what makes BAC BAC.", "BrandonMP611");
    if (first) { await S.give("maxrejoin"); await S.give("luckybagel"); M.G.tickets = (M.G.tickets | 0) + 1000; await say("{p} got 1,000 BAC Arcade tickets too! (Brandon has been saving them.)"); }
    else await say("Run it back again anytime. I'll be here.", "BrandonMP611");
  }
  REGION.push({ id: "oc246", name: "Somewhere Around There", x: 232, y: 119, blurb: "246 days. Somewhere around there." });
  ROADS.push(["octos", "oc246", "sea"]);
  M.regionExtra.push((x, blob) => { blob([[227, 115], [237, 114], [238, 123], [228, 124]], "#98a890", "#e8d8a0"); });
})();
