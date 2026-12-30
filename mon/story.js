/* ==========================================================================
   mon/story.js  |  BACemon: the places and what happens in them
   --------------------------------------------------------------------------
   Every map of the region. Rows of characters are the ground; each map has a
   legend (what each character is, with "say" text for things you can look
   at). blds are buildings and other big things (drawn by ART.building, see
   decor.js for the real-place facades). npcs talk or battle; warps move you.
   Map rows use single quotes in places because " is tall grass.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, S = M.S, MAPS = M.MAPS;
  const say = (s, who) => S.say(s, who);
  const DEC = !!ART.DECEMBER;

  /* ---------------- people ---------------- */
  const LOOK = M.LOOK = {
    mom: { style: "long", hair: "#8a4a20", shirt: "#f0a0b0", pants: "#506090" },
    mortimer: { style: "short", hair: "#5a3a1a", shirt: "#d83a3a", pants: "#4a6a3a", acc: ["boater", "round"], band: "#3a6a3a", pat: "dots" },
    bagel: { style: "spiky", hair: "#d86a30", shirt: "#f0a04b", pants: "#4a3a2a", acc: "catears" },
    aide: { style: "short", hair: "#303030", shirt: "#7a9a5a", pants: "#4a4038", acc: "round", pat: "buttons" },
    nurse: { style: "long", hair: "#2a1a10", shirt: "#7a6ad8", pants: "#3a3a48", acc: "headset", pat: "logo" },
    clerk: { style: "short", hair: "#2a1a10", shirt: "#e8e8e8", pants: "#3a3a48", acc: "beanie", accC: "#2e6a4a" },
    kid: { style: "spiky", hair: "#402818", shirt: "#f0c040", pants: "#4060a0" },
    kid2: { style: "cap", hat: "#3a8ae8", shirt: "#58c858", pants: "#3a3a48", hair: "#2a1a10" },
    girl: { style: "long", hair: "#c03020", shirt: "#58b8f0", pants: "#e8e8f0" },
    man: { style: "short", hair: "#604020", shirt: "#7a8a9a", pants: "#3a3a48" },
    woman: { style: "bun", hair: "#a06838", shirt: "#e07858", pants: "#504870" },
    old: { style: "bald", hair: "#d8d8d8", shirt: "#a08868", pants: "#605040" },
    granny: { style: "bun", hair: "#d8d8e0", shirt: "#9a7ab8", pants: "#5a4a6a", acc: "round" },
    hiker: { style: "cap", hat: "#a06838", shirt: "#c0a070", pants: "#605040", hair: "#3a2a1a" },
    barista: { style: "cap", hat: "#3a2a20", shirt: "#ffffff", pants: "#2a2a2a", pat: "apron", apronC: "#6a4428" },
    grunt: { style: "cap", hat: "#3a2a4a", shirt: "#5a3a7a", pants: "#2a2030", hair: "#1a1020" },
    beaglez: { style: "short", hair: "#e8b070", shirt: "#2e4a9a", pants: "#2a3050", acc: "dogears", accC: "#a8642a", pat: "hood" },
    blocks: { style: "short", hair: "#6a3a1a", shirt: "#b8489a", pants: "#3a2a5a", acc: "crown" },
    gamer: { style: "cap", hat: "#58c878", shirt: "#303848", pants: "#303848", hair: "#2a2020", acc: "headset" },
    suit: { style: "short", hair: "#2a2a2a", shirt: "#3a3a48", pants: "#2a2a34", pat: "tie" },
    suit2: { style: "bun", hair: "#5a3a1a", shirt: "#5a4a6a", pants: "#2a2a34", pat: "tie", tieC: "#e8e8f0" },
    tourist: { style: "cap", hat: "#e83a3a", shirt: "#ffffff", pants: "#4060a0", pat: "heart" },
    tourist2: { style: "long", hair: "#e8c060", shirt: "#ffffff", pants: "#6a8a4a", pat: "heart" },
    worker: { style: "bald", hair: "#3a3a3a", shirt: "#f88a20", pants: "#3a4a6a", acc: "hardhat", pat: "vest" },
    usher: { style: "short", hair: "#2a1a10", shirt: "#a8202a", pants: "#22222a", pat: "buttons" },
    cabbie: { style: "short", hair: "#2a2a2a", shirt: "#4a4a52", pants: "#2a2a34", acc: "flatcap", accC: "#5a4a3a" },
    vendor: { style: "cap", hat: "#f4c430", shirt: "#e83a3a", pants: "#3a3a48", pat: "apron" },
    jogger: { style: "bun", hair: "#2a1a10", shirt: "#48c8e8", pants: "#2a2a34" },
    artist: { style: "long", hair: "#7a3a9a", shirt: "#f4c430", pants: "#3a3a48", acc: "beanie", accC: "#e84848" },
    chef: { style: "short", hair: "#3a2a1a", shirt: "#ffffff", pants: "#3a3a48", acc: "chef", pat: "apron", apronC: "#f4f4f4" },
    // The Ravers: everyone in the same shark onesie (blue-gray hood with teeth round the face, baggy hoodie, white boots)
    raver: { style: "shark", accC: "#9ab2c8", shirt: "#a8c2da", pants: "#2a2a48", shoes: "#f0f0f0" },
    raver2: { style: "shark", accC: "#9ab2c8", shirt: "#a8c2da", pants: "#4a2a4a", shoes: "#f0f0f0", skin: "#f0c8a0" },
    raverMP: { style: "shark", accC: "#9ab2c8", shirt: "#a8c2da", pants: "#3a2a5a", shoes: "#f0f0f0", skin: "#e8b890" },
    bagelRaver: { style: "shark", accC: "#9ab2c8", shirt: "#a8c2da", pants: "#4a3a2a", shoes: "#f0f0f0" },
  };

  /* ---------------- legend helpers ---------------- */
  const VOID = { t: "void", solid: 1 };
  const wall = (t, sayText) => ({ t, solid: 1, say: sayText });
  const floor = (t, sayText) => (sayText ? { t, say: sayText } : { t });
  const counter = (t, sayText) => ({ t, solid: 1, counter: 1, say: sayText });

  /* ---------------- building blocks ---------------- */
  // the BAC Center: rejoin (heal) your BACemon and use the PC. Same inside in every town, BAC colors.
  const SCREEN = ["CALL STARTED", "46 days. 1,111 hours. 66,666 minutes. Still going."];
  const LOGO = "The BAC logo. Back And Committed.";
  const HEALER = "The rejoin machine. It plugs your BACemon right back into the call.";
  const SEATS = "Comfy purple seats. Everyone sitting here is in a call.";
  const CENTER_LEGEND = {
    " ": VOID, A: wall("h_wT"), a: wall("h_wB"),
    "1": wall("h_logo1", LOGO), "2": wall("h_logo2", LOGO), "3": wall("h_logo3", LOGO), "4": wall("h_screen1", SCREEN), "5": wall("h_screen2", SCREEN),
    H: wall("h_heal1", HEALER), h: wall("h_heal2", HEALER),
    ".": floor("h_floor"), k: counter("h_counter"), p: { t: "h_pc", solid: 1, pc: 1 },
    S: wall("h_seats1", SEATS), s: wall("h_seats2", SEATS), f: wall("h_plant", "A plant in a BAC-purple pot."), X: floor("h_mat"),
  };
  function center(id, town, out, extra) {
    extra = extra || {};
    MAPS[id] = {
      name: town + " Center", outdoor: false, music: "center", legend: CENTER_LEGEND,
      radio: extra.radio || { songs: ["terry-and-june", "moon-men", "danse-morialta", "best-day-of-my-life"], chance: 0.12, label: "Call speakers" },
      rows: [" A45A123AAAAAA ", " aaaaHhaaaaaaa ", " f........f..p ", " kkkkkkkkk.... ", " ............. ", " ............. ", " Ss.........Ss ", " ............. ", " f...........f ", " ......X...... "],
      warps: [{ x: 7, y: 9, to: out[0], tx: out[1], ty: out[2], dir: "down" }],
      npcs: [{ id: "nurse", x: 5, y: 2, look: LOOK.nurse, still: true, name: "Call Mod", talk: () => healAt(id, town, out) }].concat(extra.npcs || []),
    };
  }
  async function healAt(id, town, out) {
    await say("Welcome in to the BAC Center! Want me to rejoin your BACemon to the call?", "Call Mod");
    if (!(await M.yesno(null))) { await say("Okay! We'll be here. We never log off.", "Call Mod"); return; }
    await say("Okay, I'll take your BACemon for a few seconds.", "Call Mod");
    M.music && M.music(null); M.sfx && M.sfx("heal"); await M.wait(110);
    S.heal(); M.G.heal = { map: out[0], x: out[1], y: out[2] };
    M.music && M.music("center");
    await say("Your BACemon are back in the call! Keep the call alive!", "Call Mod");
  }
  // the bodega (the BAC Mart in the city)
  const COOLER = "The cooler is full of iced tea. BaconBrother would never leave this store.";
  const BODEGA_LEGEND = {
    " ": VOID, A: wall("b_wT"), a: wall("b_wB"),
    D: wall("b_board", ["The menu: BACON EGG & CHEESE. BAGELS (EVERYTHING). ICED TEA.", "Someone added in marker: \"Is that Ironman?\""]),
    O: wall("b_lotto", "A scratch-off ticket: \"Match 3 Bagels!\" You don't have any bagels."),
    C: wall("b_coolT1", COOLER), c: wall("b_coolB1", COOLER),
    ".": floor("b_floor"), m: wall("b_shelf", (x, y) => ["Chips, more chips, and a bag that just says \"BAC SNACKS.\"", "Bagel Crumbs, Sesame Seeds and one lonely bottle of Hot Sauce.", "A whole shelf of Call Balls. The sign says \"Gotta call 'em all.\""][(x + y) % 3]),
    k: counter("b_counter"), R: counter("b_register"), y: counter("b_candy", "Candy bars! One has a note on it: \"Save for Hersheypark.\""), X: floor("b_mat"),
  };
  function bodega(id, town, out, stock, extra) {
    extra = extra || {};
    MAPS[id] = {
      name: town + " Mart", outdoor: false, music: "mart", legend: BODEGA_LEGEND,
      rows: [" DOAACCCCAA ", " aaaaccccaa ", " ...m...... ", " yRk....... ", " ....mm.mm. ", " .......... ", " ....mm.mm. ", " .......... ", " ....X..... "],
      warps: [{ x: 5, y: 8, to: out[0], tx: out[1], ty: out[2], dir: "down" }],
      npcs: [
        { id: "clerk", x: 2, y: 2, look: LOOK.clerk, still: true, dir: "down", talk: async () => { await say("Welcome in! Bacon, egg and cheese? No? Okay, the BAC Mart stuff is right here."); await M.shop(typeof stock === "function" ? stock() : stock); } },
        { id: "cat", x: 3, y: 3, sprite: "cat", still: true, dir: "down", talk: "It's the bodega cat. It's the real owner of this store. Everybody knows this." },
      ].concat(extra.npcs || []),
    };
  }
  // the old all-purpose shop and house (for places that aren't themed yet)
  function mart(id, town, out, stock) {
    MAPS[id] = {
      name: town + " Mart", outdoor: false, music: "mart",
      rows: ["WWWIWWWIWWW", "W---mmm-mmW", "Wk--------W", "W---mm-mm-W", "W---------W", "W---mm-mm-W", "W---------W", "W----X----W"],
      warps: [{ x: 5, y: 7, to: out[0], tx: out[1], ty: out[2], dir: "down" }],
      npcs: [{ id: "clerk", x: 1, y: 1, look: LOOK.clerk, still: true, dir: "down", talk: async () => { await say("Welcome in to the BAC Mart! How can I help you?"); await M.shop(typeof stock === "function" ? stock() : stock); } }],
    };
  }
  function house(id, name, out, npcs, rows) {
    MAPS[id] = {
      name, outdoor: false, music: "house",
      rows: rows || ["WWIWWWIWW", "WQQ__v__W", "W_______W", "W__qq___W", "W__qq__AW", "W_______W", "W___X___W"],
      warps: [{ x: 4, y: 6, to: out[0], tx: out[1], ty: out[2], dir: "down" }],
      npcs,
    };
  }
  // a New York apartment: brick walls, a radiator, a window onto the fire escape
  const WINDOW_NYC = "Out the window: a fire escape, a pigeon, and the whole city.";
  const APT_LEGEND = {
    " ": VOID, A: wall("n_brickT"), a: wall("n_brickB"), N: wall("n_winT1", WINDOW_NYC), n: wall("n_winB1", WINDOW_NYC),
    P: wall("n_poster", "A Broadway poster: \"BAC: The Musical.\" Five stars from someone named Peter."),
    Q: wall("n_radiator", "An old radiator. It clanks like it's trying to say something. Probably \"BRB.\""),
    K: wall("n_kitchen", "A tiny New York kitchen. There's a box of Pastrinos on the counter."),
    F: wall("n_fridge", "Fridge magnets: a gorilla, a bagel, and a little spoon with no handle."),
    ".": floor("n_floor"), C: wall("n_couch1", "A blue couch. Very comfy. Very blue."), c: wall("n_couch2", "A blue couch. Very comfy. Very blue."),
    v: wall("n_tv", "The TV is showing a BAC video. Someone keeps asking \"Is that Ironman?\" It is not."),
    B: wall("n_bedT1", "A bed. It's not made. It's never made."), b: wall("n_bedB1", "A bed. It's not made. It's never made."),
    r: floor("n_rug"), X: floor("n_mat"),
    G: wall("n_arcade", ["An arcade cabinet: KEEP THE CALL ALIVE!", "The top score is just three letters: BAC. Of course it is."]),
    O: wall("n_bacopoly", ["A game of BACopoly is set up on the table.", "Someone has been in jail for three hours. Nobody has the heart to tell them."]),
  };
  function apt(id, name, out, npcs, o) {
    o = o || {};
    MAPS[id] = {
      name, outdoor: false, music: "house", legend: Object.assign({}, APT_LEGEND, o.legend || {}),
      rows: o.rows || [" ANAPAANA ", " FnKKaQna ", " .......B ", " ..v....b ", " ....rr.. ", " ..Ccrr.. ", " ........ ", " ...X.... "],
      warps: [{ x: 4, y: 7, to: out[0], tx: out[1], ty: out[2], dir: "down" }],
      npcs, hidden: o.hidden,
    };
  }
  M.mk = { center, mart, house, bodega, apt };

  /* ---------------- your house ---------------- */
  const PC_SAY = ["It's your gaming PC. The BAC call is open.", "Call timer: 46 days, 1,111 hours, 66,666 minutes. Nobody has hung up.", "Another tab has Keep the Call Alive running. Your callers are still earning while you're away."];
  const HOME_WIN = "The window looks out over Lobby Town. Nice day for a call.";
  const COUCH = "A comfy green couch. There's something in the cushions... a Call Ball? No, it's a grape.";
  const BED = "It's your bed. You slept great. Today's the day you join BAC!";
  const HOME_LEGEND = {
    " ": VOID, A: wall("y_wT"), a: wall("y_wB"), N: wall("y_winT1", HOME_WIN), n: wall("y_winB1", HOME_WIN),
    P: wall("y_poster", "A BAC poster: \"Back And Committed.\" It's a little crooked. You like it that way."),
    Q: wall("y_poster2", "A poster from MCC Island: \"Battle Box Champions!\" Your name isn't on it. Yet."),
    D: wall("y_desk1", PC_SAY), d: wall("y_desk2", ["Your headset and your PC.", "The RGB lights are set to BAC colors: teal, purple and yellow."]),
    B: wall("y_bedT1", BED), b: wall("y_bedB1", BED),
    S: wall("y_shelf", ["Your shelf: a BACopoly box, a BACLife cartridge and a little alien plushie.", "Wait. That alien looks just like Brandon's pet alien. Is this... Brandon's?"]),
    f: wall("y_plant", "A potted plant. Mom waters it every day. It's thriving."), g: wall("y_plantW", "A potted plant. Mom talks to it. It might be listening."),
    U: floor("y_stairsD"), u: floor("y_stairsU"), r: floor("y_rug"), ".": floor("y_carpet"), ",": floor("y_wood"),
    K: wall("y_kitchen", "Mom's recipe card: \"Baked Zebra Bread. Step 1: type BRB. Step 2: typo it. Step 3: BZB. Step 4: bake.\""),
    F: wall("y_fridge", "There's a slice of Baked Zebra Bread in here. The label says \"DO NOT EAT. -Mom\""),
    v: wall("y_tv", "A BAC video is on TV. Someone in the call keeps asking \"Is that Ironman?\" It is not."),
    C: wall("y_couch1", COUCH), c: wall("y_couch2", COUCH),
    q: wall("y_dtabT1", "A plate of toast. Someone took one bite, said \"BRB,\" and never came back."), w: wall("y_dtabT2", "Breakfast! There's a jar of jam shaped like a bagel."),
    e: wall("y_dtabB1", "The kitchen table. Mom's BAC mug is on it."), E: wall("y_dtabB2", "The kitchen table. There's a sticky note: \"BZB = BRB. Don't ask.\""),
    X: floor("y_mat"),
  };
  MAPS.home_up = {
    name: "Your Room", outdoor: false, music: "home", legend: HOME_LEGEND,
    rows: [" NAPAAQAA ", " naaaaaSa ", " B..Dd..U ", " b....... ", " ..rrr... ", " ..rrr..f ", " ........ ", "          "],
    warps: [{ x: 8, y: 2, to: "home_down", tx: 9, ty: 2, dir: "left", sfx: "stairs" }],
  };
  MAPS.home_down = {
    name: "Your House", outdoor: false, music: "home", legend: HOME_LEGEND,
    rows: [" AAANAAANAA ", " KKFnaaanaa ", " ,,,,,v,,,u ", " ,,,,,,,,,, ", " ,qw,,Cc,,, ", " ,eE,,,,,g, ", " ,,,,,,,,,, ", " ,,,,X,,,,, "],
    warps: [{ x: 10, y: 2, to: "home_up", tx: 7, ty: 2, dir: "left", sfx: "stairs" }, { x: 5, y: 7, to: "lobby", tx: 4, ty: 6, dir: "down" }],
    npcs: [{ id: "mom", x: 4, y: 3, look: LOOK.mom, dir: "left", talk: momTalk }],
  };
  async function momTalk() {
    if (!M.flag("gotStarter")) {
      await say("Morning, {p}! Prof. Mortimer came by looking for you. Something about a monumental milestone?", "Mom");
      await say("His house is the big white one across the path. You can't miss the \"Mortimer\" sign. Don't keep him waiting!", "Mom");
      return;
    }
    await say("{p}, your BACemon looks tired. Take a little rest.", "Mom");
    M.sfx && M.sfx("heal"); await M.wait(80); S.heal();
    await say("There! All better. Keep the call alive, okay? And don't eat my Baked Zebra Bread.", "Mom");
  }

  /* ---------------- Lobby Town ---------------- */
  MAPS.lobby = {
    name: "Lobby Town", town: 1, music: "lobby",
    rows: [
      "TTTTTTTTT==TTTTTTTTT",
      "T........==........T",
      "T........==........T",
      "T........==........T",
      "T........==........T",
      "T......M.==........T",
      "T...=....==.....=..T",
      "T...=============..T",
      "T.......S==........T",
      "T........==........T",
      "T........==...f....T",
      "T........==........T",
      "T........==........T",
      "T...=======........T",
      "T..~~~~~~~~~~~~~~..T",
      "T..~~~~~~~~~~~~~~..T",
      "T...~~~~~~~~~~~~...T",
      "TTTTTTTTTTTTTTTTTTTT",
    ],
    blds: [
      { x: 2, y: 2, w: 5, h: 4, kind: "suburb", roof: "house", door: 2, chimney: 1, wreath: 1, to: "home_down", tx: 5, ty: 6 },
      { x: 12, y: 1, w: 7, h: 5, kind: "mortimer", door: 4, to: "lab", tx: 8, ty: 10 },
      { x: 2, y: 9, w: 5, h: 4, kind: "suburb", roof: "green", door: 2, to: "lobby_house", tx: 4, ty: 6 },
      { x: 12, y: 8, w: 5, h: 2, kind: "callboard", say: ["CALL STARTED", "46 days. 1,111 hours. 66,666 minutes. 4,000,000 seconds.", "Keep the call alive!"] },
      { x: 13, y: 12, w: 3, h: 2, kind: "picnic", say: "A picnic by the pond, just like in the BAC video. Someone left half a Sonic cheeseburger." },
      { x: 6, y: 13, w: 2, h: 1, kind: "bench", say: ["There's a little plaque on the bench:", "\"In loving memory of BrandonMP611. P.S. Brandon is still alive. I think.\""] },
    ],
    signs: [{ x: 8, y: 8, text: "LOBBY TOWN\nWhere every call begins." }, { x: 7, y: 5, text: () => say(M.flag("gotStarter") ? "{p}'s house." : "{p}'s house. There's a letter inside: \"Welcome in! Come see me. -Mortimer\"") }],
    conn: { n: { map: "route1", off: 2 } },
    hidden: [{ x: 18, y: 16, item: "icedtea" }],
    npcs: [
      { id: "l1", x: 12, y: 11, look: LOOK.girl, move: "wander", range: 1, talk: "The call has been going for four million seconds. My mom says it started before I was born!" },
      { id: "l2", x: 11, y: 6, look: LOOK.man, move: "turn", talk: () => M.flag("gotStarter") ? say("Is that a BACemon? Nice! Go easy on the tall grass at first.") : say("You can't go into the tall grass without a BACemon! Wild ones jump out at you.") },
      { id: "l3", x: 6, y: 7, look: LOOK.kid, move: "wander", range: 1, talk: ["I asked Prof. Mortimer what BAC stands for. He said \"Back And Committed.\"", "I asked \"Committed to what?\" He said \"Yes.\""] },
      { id: "l4", x: 9, y: 13, look: LOOK.old, dir: "down", talk: "The pond's full of BACemon. You just need something to swim in. Like a shark onesie. Don't ask me where to get one." },
    ],
    triggers: [
      // leaving town without a BACemon
      { x: 9, y: 0, w: 2, h: 1, when: () => !M.flag("gotStarter"), run: async () => {
        await say("Hey! Wait! Don't go out there!", "Mortimer");
        await say("Wild BACemon live in the tall grass. You need your own BACemon to protect you. Come to my house!", "Mortimer");
        await S.walkP("d");
      } },
    ],
  };
  apt("lobby_house", "Lobby Town", ["lobby", 4, 13], [
    { id: "lh1", x: 5, y: 4, look: LOOK.old, dir: "down", talk: ["Back in my day, we had WAC. We Are Committed.", "It was kind of terrible, honestly. BAC is much better. Nobody yells in BAC."] },
    { id: "lh2", x: 2, y: 3, look: LOOK.kid2, dir: "left", talk: "I'm SO close to the top score in Keep the Call Alive. Just one more upgrade..." },
  ], {
    legend: {
      A: wall("y_wT"), a: wall("y_wB"), N: wall("y_winT1", "The window looks out at the pond."), n: wall("y_winB1", "The window looks out at the pond."),
      P: wall("y_poster", "A BAC poster. Someone signed it \"Bagel approved.\""), ".": floor("y_wood"), X: floor("y_mat"),
      F: wall("y_fridge", "A note on the fridge: \"Buy more iced tea. BaconBrother is coming over.\""), K: wall("y_kitchen", "A bag of everything bagels on the counter. Bagel would approve."),
      Q: wall("y_shelf", "A shelf of board games: BACopoly, BACopoly Deluxe and BACopoly: Hersheypark Edition."),
      C: wall("y_couch1", COUCH), c: wall("y_couch2", COUCH), v: wall("y_tv", "BACLife is on the TV. The character just became a famous barista at the Vanilla Gorilla."),
    },
    rows: [" ANAPAANA ", " FnKKaQna ", " ........ ", " G.v..... ", " ........ ", " ..Cc.... ", " ........ ", " ...X.... "],
  });

  /* ---------------- Mortimer's House (the house from the BAC videos) ---------------- */
  const BOOKS = [
    "\"The Slimy Jokemaker, Volume 3.\" The cover says it's the best joke book ever written. It's also the only one.",
    "\"BRB, BZB, Baked Zebra Bread: A History.\" Chapter 1 is just someone typing BRB wrong.",
    "\"Giraffe Facts, Volume 41.\" Fact: a giraffe's tongue is dark purple. Jaxosaurus would be proud.",
    "\"Is That Ironman? A Field Guide.\" Every page says \"No.\"",
    "\"The Handle-less Spoon: A Review.\" One star. \"How am I supposed to hold it?\"",
    "\"Top 7 Revival: The Plan.\" The rest of the pages are blank.",
    "\"SkyBlock for Beginners.\" Rule 1: Don't fall off. Rule 2: Don't use the lava bucket on your only tree.",
    "\"Murder on the Harpy Express.\" Someone wrote \"it was the butler\" on page 1. There is no butler.",
    "\"Monumental Milestones\" by Prof. Mortimer. It's signed. Twice.",
    "\"How to Tell Donovan You Like His 2013 MineCon Cape.\" It's a very short book.",
  ];
  const book = (x, y) => BOOKS[(x * 7 + y * 3) % BOOKS.length];
  const CHESTER = "A black leather Chesterfield, just like the one on the show. It squeaks when you sit on it.";
  const SIGN = "The \"Mortimer\" sign from the show. The M is very red.";
  const WIN = "Sunlight pours in through the big windows.";
  const fire = () => DEC ? ["The fire is warm and crackly.", "Four stockings hang from the mantel: Mortimer, Bagel, {p}... and one that just says \"BACup.\""] : "The fire is warm and crackly. It's Prof. Mortimer's favorite reading spot.";
  const tree = () => DEC ? "A Christmas tree! There's a present labeled \"For Mortimer: a BACup?\" It's empty." : "A tall fiddle-leaf fig. Prof. Mortimer talks to it every morning.";
  const MORT_LEGEND = {
    " ": VOID, A: wall("m_wT"), a: wall("m_wB"), N: wall("m_winT1", WIN), n: wall("m_winB1", WIN),
    "1": wall("m_sign1", SIGN), "2": wall("m_sign2", SIGN), "3": wall("m_sign3", SIGN),
    P: wall("m_pic", "A painting of the pond in Lobby Town. Someone is having a picnic in it."),
    B: wall("m_caseT1", book), b: wall("m_caseB1", book), L: wall("m_caseLT1", book), l: wall("m_caseLB1", book),
    F: wall("m_fireT1", fire), G: wall("m_fireT2", fire), f: wall("m_fireB1", fire), g: wall("m_fireB2", fire),
    ".": floor("m_floor"), S: wall("m_sofa1", CHESTER), s: wall("m_sofa2", CHESTER), C: wall("m_arm", "A matching Chesterfield armchair. Mortimer's thinking chair."),
    D: wall("m_desk1", "Prof. Mortimer's desk. A sticky note on the lamp says \"Find my BACup. -M\""), d: wall("m_desk2", "It's Prof. Mortimer's typewriter. The page says \"Where is your BACup?\" over and over."),
    O: wall("m_ochair", "An orange leather chair. It spins! Prof. Mortimer says not to spin it."),
    K: wall("m_lamp", "A tall floor lamp. It makes the room look like a TV set. Because it is one."),
    p: wall("m_palm", "A palm in a red pot. The tag says its name is \"Placeholder.\""),
    t: wall("m_ctab", "A low wooden table."),
    X: { t: () => (DEC ? "m_xmasT1" : "m_figT1"), solid: 1, say: tree }, x: { t: () => (DEC ? "m_xmasB1" : "m_figB1"), solid: 1, say: tree },
    U: floor("m_stairs"), E: floor("m_mat"),
    "[": floor("m_rug1"), "-": floor("m_rug2"), "]": floor("m_rug3"), "(": floor("m_rug4"), "+": floor("m_rug5"), ")": floor("m_rug6"), "{": floor("m_rug7"), "~": floor("m_rug8"), "}": floor("m_rug9"),
  };
  const STARTERS = [["bacorn", "Grass", 5], ["sizzlet", "Fire", 6], ["ravepup", "Water", 7]];
  const COUNTER = { bacorn: "sizzlet", sizzlet: "ravepup", ravepup: "bacorn" };
  MAPS.lab = {
    name: "Mortimer's House", outdoor: false, music: "lab", legend: MORT_LEGEND,
    rows: [
      " N123BBLBBAFGAAA ",
      " naPabblbbafgaaa ",
      " K.....Dd.....XU ",
      " .......O..[-]x. ",
      " .Ss.ttt...{~}C. ",
      " ............... ",
      " ..[---]........ ",
      " p.(+++).C.....p ",
      " ..{~~~}........ ",
      " ............... ",
      " ............... ",
      " .......E....... ",
    ],
    warps: [{ x: 8, y: 11, to: "lobby", tx: 16, ty: 6, dir: "down" }, { x: 15, y: 2, to: "mort_up", tx: 9, ty: 2, dir: "left", sfx: "stairs" }],
    npcs: [
      { id: "mort", x: 6, y: 3, look: LOOK.mortimer, dir: "down", name: "Mortimer", talk: mortTalk },
      { id: "bagel", x: 4, y: 6, look: LOOK.bagel, dir: "up", name: "Bagel", hide: "rival1Done", talk: bagelLabTalk },
      { id: "aide", x: 12, y: 8, look: LOOK.aide, move: "wander", range: 1, talk: ["Prof. Mortimer studies how BACemon act in calls.", "He's been in this one for four million seconds. He says it's for science."] },
      ...STARTERS.map(([sp, t, x]) => ({ id: "ball_" + sp, x, y: 4, still: true, hide: "took_" + sp, draw: drawBall, talk: () => pickStarter(sp, t) })),
    ],
  };
  // upstairs: the bedroom and the game corner (the Twister mat and plushies from the videos)
  const MBED = "Prof. Mortimer's bed. It's very neatly made. The pillow is shaped like a bagel.";
  MAPS.mort_up = {
    name: "Mortimer's House", outdoor: false, music: "lab",
    legend: Object.assign({}, MORT_LEGEND, {
      T: wall("m_nstand", "An alarm clock. The alarm is set for \"the next meetup.\""),
      R: wall("m_dresser", ["A stack of letters on the dresser.", "\"Where is your BACup?\" \"Where is your BACup?\" \"Seriously, where is it?\""]),
      H: wall("m_portrait", ["A portrait of a very serious bishop.", "A note on the frame: \"Samuel Seabury. Please stop drawing mustaches on him.\""]),
      J: wall("m_bedT1", MBED), j: wall("m_bedB1", MBED),
      W: floor("m_twistT1", "A Twister mat, just like in the BAC video. Left foot, red!"), w: floor("m_twistT2", "A Twister mat, just like in the BAC video. Right hand, blue!"),
      V: floor("m_twistB1", "A Twister mat. Left hand, green! You fall over."), v: floor("m_twistB2", "A Twister mat. Right foot, yellow! You fall over."),
      y: wall("m_bunny", "A bunny plushie. It's very soft."), z: wall("m_alpaca", "An alpaca plushie. It's judging you a little."),
      Q: floor("m_stairsD"),
    }),
    rows: [" ANAAHAANAA ", " TnaRaaanaa ", " J........Q ", " j......... ", " ......Ww.. ", " ......Vvy. ", " .........z ", "            "],
    warps: [{ x: 10, y: 2, to: "lab", tx: 15, ty: 3, dir: "down", sfx: "stairs" }],
    hidden: [{ x: 1, y: 3, item: "icedtea" }],
    npcs: [{ id: "notbagel", x: 4, y: 4, sprite: "cat", move: "wander", range: 1, talk: "It's a cat. Its name tag says \"Not Bagel.\"" }],
  };
  function drawBall(ctx, sx, sy) { ctx.drawImage(M.getc("labball", () => ART.fromRows(["......kkkk......", ".....kRRRRk.....", "....kRRWRRRk....", "....kkkkkkkk....", "....kWWkkWWk....", ".....kWWWWk.....", "......kkkk......"], { k: "#28303c", R: "#e04848", W: "#f8f8f8" })), sx, sy + 4); }
  async function mortTalk(n) {
    if (!M.flag("gotStarter")) {
      if (!M.flag("metMort")) {
        M.setFlag("metMort");
        await say("Ah, {p}! There you are. Welcome in!", "Mortimer");
        await say("Today is a monumental day. A true milestone. You get your very first BACemon!", "Mortimer");
        await say("Hey, wait a second! I've been waiting forever!", "Bagel");
        await say("Bagel, be patient. You'll get one too. {p}, there are three BACemon on the table. Pick whichever one you like.", "Mortimer");
      } else await say("Go on, pick one! They're all great. Monumental, even.", "Mortimer");
      return;
    }
    if (!M.flag("gotDex")) return giveDex();
    const n2 = M.dexCount();
    await say("How's the BACedex going? You've caught " + n2 + " kind" + (n2 === 1 ? "" : "s") + " of BACemon. " + (n2 < 10 ? "Keep going!" : n2 < 40 ? "Great work!" : "Monumental!"), "Mortimer");
    if (M.has("bacup") && !M.flag("gaveBacup")) {
      await say("Wait... is that... a BACup? For me? After all these years?", "Mortimer");
      M.removeItem("bacup"); M.setFlag("gaveBacup"); await S.give("luckybagel", 3);
    }
  }
  async function bagelLabTalk() {
    if (!M.flag("gotStarter")) await say("Go ahead, pick one. I'll take whatever's best against yours. That's just strategy.", "Bagel");
    else await say("My BACemon is way cooler than yours. Bagel approved.", "Bagel");
  }
  async function pickStarter(sp, type) {
    if (M.flag("gotStarter")) { await say("That's Prof. Mortimer's last BACemon."); return; }
    if (!M.flag("metMort")) { await say("Those are Prof. Mortimer's BACemon. Better talk to him first."); return; }
    M.showMon = sp;
    const ok = await M.yesno("Do you want " + DATA.SPECIES[sp].name + ", the " + type + " BACemon?");
    M.showMon = null;
    if (!ok) return;
    if (M.soulStarterClaim) { const no = await M.soulStarterClaim(sp); if (no) { await say(no); return; } }   // a Soul Link run: you two can't both have it (mon/soullink.js)
    const m = BATTLE.mk(sp, 5, { met: { map: "Mortimer's House", lv: 5 } }); m.named = 1;   // (named just below)
    if (M.G.nuz && M.G.nuz.mode === "soul") m.nuzArea = "Mortimer's House";   // the first pair
    M.addMon(m); M.setFlag("gotStarter"); M.setFlag("took_" + sp); M.G.starter = sp;
    S.hide("ball_" + sp);
    M.sfx && M.sfx("keyitem");
    await say("{p} got " + DATA.SPECIES[sp].name + "!");
    // a Nuzlocke run with the nicknames rule: your first pick gets a name too (and in a Soul Link, your partner sees it: mon/soullink.js)
    const pair = m.nuzArea && M.nuzSoulPairName ? M.nuzSoulPairName(m.nuzArea) : null;   // a Soul Link: your partner's first pick has a name already, so yours shares it
    const mustName = !pair && M.nuzRule && M.nuzRule("nick");
    if (pair) { m.nick = pair.nick; await say(pair.text); }
    if (mustName) await say("Give " + DATA.SPECIES[sp].name + " a name. It's part of the team now.");
    if (!pair && (mustName || await M.yesno("Give " + DATA.SPECIES[sp].name + " a nickname?", { no: true }))) {
      const nn = await M.nameEntry("Nickname?", 10, [DATA.SPECIES[sp].name]);
      const late = m.nuzArea && M.nuzSoulPairName ? M.nuzSoulPairName(m.nuzArea) : null;   // they named theirs while you typed: theirs came first
      if (late) { m.nick = late.nick; await say(late.text); } else if (nn && nn !== DATA.SPECIES[sp].name) m.nick = nn;
    }
    if (m.nick && M.nuzSoulName) M.nuzSoulName("Mortimer's House", m.nick);
    // Bagel takes the one that beats yours
    const rv = COUNTER[sp], bg = S.npc("bagel"), rb = S.npc("ball_" + rv);
    await say("Then I'll take this one!", "Bagel");
    if (bg && rb) {
      const tx = rb.x; await S.walk(bg, tx > bg.x ? "r".repeat(tx - bg.x) : tx < bg.x ? "l".repeat(bg.x - tx) : "");
      await S.walk(bg, "u"); S.face(bg, "up");
      S.hide("ball_" + rv); M.setFlag("took_" + rv);
      M.sfx && M.sfx("keyitem");
      await say("Bagel got " + DATA.SPECIES[rv].name + "! Bagel approved.");
    }
    M.G.rival = rv;
    await giveDex();
  }
  async function giveDex() {
    await say("Before you two run off, I have something for you both.", "Mortimer");
    M.sfx && M.sfx("keyitem"); M.addItem("bacedex"); M.setFlag("gotDex");
    await say("{p} got the BACedex!");
    M.vo && M.vo("guarantee");
    await say("It records every BACemon you see and catch. That's the BAC Guarantee and the Mortimer Guarantee.", "Mortimer");
    await say("Fill it up, {p}. Every BACemon in the region. That's my dream. Well, that and getting a BACup.", "Mortimer");
    await S.give("callball", 5);
    M.setFlag("starterDone");
  }
  // Bagel wants to battle when you try to leave
  MAPS.lab.triggers = [{ x: 1, y: 10, w: 15, h: 1, flag: "rival1Done", when: () => M.flag("starterDone"), run: rivalLab }];
  async function rivalLab() {
    const bg = S.npc("bagel"); if (!bg) return;
    await say("Wait, {p}! Let's check out our BACemon. Battle me!", "Bagel");
    S.faceP(bg);
    const r = await S.battle({ id: "rival1", cls: "rival", name: "Bagel", portrait: "bagel", team: [[M.G.rival, 5]], money: 300, canLose: true, music: "rival",
      lose: "Whoa! GG. I'll pick a better strategy next time.", win: "Yes! Bagel approved. I knew I'd win." });
    M.setFlag("rival1Done"); M.setFlag("rival1", r === "win" ? "won" : "lost");
    await say(r === "win" ? "Okay, okay, you got me. I'm gonna go train. See you on Route 1!" : "That was easy. I'm gonna go train. Smell ya in the call!", "Bagel");
    await S.walk(bg, "dddd"); S.hide("bagel");
    S.heal();
  }

  /* ---------------- Route 1 ---------------- */
  MAPS.route1 = {
    name: "Route 1", music: "route1",
    rows: [
      'TTTTTTT==TTTTTTT',
      'T......==....""T',
      'T."""".==..."""T',
      'T."""".==....""T',
      'T......==......T',
      'TTT....==....TTT',
      'T......=====...T',
      'T..""".....=...T',
      'T..""".....=...T',
      'T.........==...T',
      'TLLLLLLL..==LLLT',
      'T.........==...T',
      'T..tt.....==.""T',
      'T.........==.""T',
      'T..""""...==...T',
      'T..""""...==...T',
      'T.........==...T',
      'TLLLLLLL..==LLLT',
      'T.........==...T',
      'T...S.....==...T',
      'T......====....T',
      'T......==......T',
      'TTTTTTT==TTTTTTT',
    ],
    conn: { s: { map: "lobby", off: -2 }, n: { map: "vanilla", off: -6 } },
    signs: [{ x: 4, y: 19, text: "ROUTE 1\nLobby Town - Vanilla Gorilla City" }],
    items: [{ x: 13, y: 2, item: "icedtea" }, { x: 2, y: 13, item: "callball", n: 2 }],
    hidden: [{ x: 1, y: 21, item: "icedtea" }, { x: 14, y: 11, item: "bagelcrumbs" }],
    wild: { grass: { lv: [2, 4], mons: [["coocall", 35], ["beaglet", 25], ["hellocat", 20], ["loadpillar", 15], ["bagelet", 5, 3, 4]] } },
    npcs: [
      { id: "r1a", x: 12, y: 16, look: LOOK.aide, dir: "left", talk: async () => {
        if (!M.flag("r1gift")) { await say("Oh! You're Prof. Mortimer's new trainer! He asked me to give you these."); M.setFlag("r1gift"); await S.give("icedtea", 2); await say("Weaken a wild BACemon before you throw a Call Ball. It's much easier to catch."); }
        else await say("Throw Call Balls at weakened BACemon. Sleeping or paralyzed ones are even easier to catch!");
      } },
      { id: "r1b", x: 5, y: 8, look: LOOK.kid, move: "wander", range: 2, talk: ["I'm training for the BACoffs. You can only get in if you're really, really bad.", "I've never been more ready."] },
    ],
  };

  /* ---------------- Vanilla Gorilla City (Hell's Kitchen, New York) ---------------- */
  const CITY = M.CITY_LEGEND = {
    "#": { t: "sidewalk", solid: 1 }, "=": { t: "sidewalk" }, r: { t: "road" }, l: { t: "roadLine" }, w: { t: "crosswalk" }, v: { t: "roadLineV" }, h: { t: "crosswalkH" },
    i: { t: "lamp", solid: 1, say: "A street lamp. It hums a little. Kind of like a Coocall." },
    b: { t: "bench", solid: 1, say: "A park bench. Someone carved \"BAC\" into it. And under that: \"is that ironman?\"" },
    n: { t: "n_hydrant", solid: 1, say: "A fire hydrant. A dog in sunglasses has been staring at it for an hour." },
    c: { t: "n_trash", solid: 1, say: "A trash can. There's half an everything bagel in it. Bagel would be devastated." },
    x: { t: "n_stree", solid: 1, say: "A little city tree. Somebody's Coocall is napping in it." },
    o: { t: "fountain", solid: 1 },
  };
  const VC_USHER = ["BAC: The Musical is sold out every night. Nobody knows what it's about.", "The star is Peter. He's asleep on the carpet backstage again."];
  MAPS.vanilla = {
    name: "Vanilla Gorilla City", town: 1, music: "city", legend: CITY,
    rows: [
      "################################",
      "################################",
      "################################",
      "################################",
      "################################",
      "#==i======n====i===c=======i===#",
      "#rrrrrrrrrrrrwwwrrrrrrrrrrrrrrrr",
      "#llllllllllllwwwllllllllllllllll",
      "#rrrrrrrrrrrrwwwrrrrrrrrrrrrrrrr",
      "#x====i=============i=====c===x#",
      "#=#####=T.#.Trvr=#########=====#",
      "#=#####=f.#.frvr=#########=##==#",
      "#=#####=b...brvr=#########=##==#",
      "#=#####=T...Trvr=#########=====#",
      "#x===========hhh==============x#",
      "#=####=======rvr=####=######===#",
      "#=####=##=##=rvr=####=######===#",
      "#=####=##=##=rvr=####=######===#",
      "#=####=======rvr=####==========#",
      "#========i===hhh=====i=========#",
      "TT....f..T..===.T..f....T..f..TT",
      "T.f.......f.S==....f.......T...T",
      "TTT..T.f.....==..f...T.f....TTTT",
      "TTTTTTTTTTTTT==TTTTTTTTTTTTTTTTT",
    ],
    blds: [
      // the north side of W 44th St
      { x: 1, y: 0, w: 6, h: 5, kind: "theatre", door: 3, sign: "BAC: THE MUSICAL", say: ["BAC: THE MUSICAL. Tonight's show is sold out.", "A poster says \"Starring Peter!\" Underneath, in small letters: \"(if he wakes up)\""] },
      { x: 7, y: 0, w: 4, h: 5, kind: "walkup", brick: "red", door: 1, seed: 3, to: "vanilla_h1", tx: 4, ty: 6 },
      { x: 11, y: 0, w: 6, h: 5, kind: "vgcafe", door: 2, to: "cafe", tx: 6, ty: 8 },
      { x: 17, y: 0, w: 3, h: 5, kind: "walkup", brick: "brown", door: 1, seed: 9, escape: false, say: "Hell's Kitchen Apartments. The buzzer just says \"BRB.\" It has said that for years." },
      { x: 20, y: 0, w: 6, h: 5, kind: "mcgym", door: 3, to: "gym1", tx: 6, ty: 11, lock: () => !M.flag("gymOpen1") && "The door is locked. A note says: \"Out giving a tour of BeagleSMP. Back soon! -Beaglez\"" },
      { x: 26, y: 0, w: 5, h: 5, kind: "walkup", brick: "tan", door: 2, seed: 15, to: "vanilla_h2", tx: 4, ty: 6 },
      // the street
      { x: 3, y: 8, w: 2, h: 1, kind: "taxi", say: "A yellow cab. The radio is playing a BAC video. \"Is that Ironman?\" It is not." },
      { x: 24, y: 6, w: 2, h: 1, kind: "taxi", say: "A yellow cab. The meter has been running for four million seconds." },
      { x: 29, y: 6, w: 2, h: 3, kind: "barrier", when: () => !M.flag("road1Open"), say: "ROAD CLOSED. The road east to Beagle Woods is under construction." },
      { x: 11, y: 9, w: 2, h: 1, kind: "streetsign", a: "44 St", say: "W 44 St. The Vanilla Gorilla is on this street. So was the first BAC meetup." },
      { x: 16, y: 5, w: 2, h: 1, kind: "streetsign", a: "8 Av", say: "8 Av. Some say Ironman walks this avenue. Some people say a lot of things." },
      // the south side
      { x: 2, y: 10, w: 5, h: 4, kind: "bacenter", door: 2, to: "vanilla_center", tx: 7, ty: 8 },
      { x: 10, y: 10, w: 1, h: 2, kind: "statue", say: ["A statue of a horse.", "The plaque says \"e3ky2i.\" Nobody in the city knows how to say it."] },
      { x: 17, y: 10, w: 5, h: 4, kind: "bodega", door: 2, to: "vanilla_mart", tx: 5, ty: 7 },
      { x: 22, y: 10, w: 4, h: 4, kind: "walkup", brick: "brown", door: 1, seed: 21, say: "An apartment building. Someone upstairs is practicing the trumpet. Badly. It might be a Megaphowl." },
      { x: 27, y: 11, w: 2, h: 2, kind: "subway", say: ["The subway entrance is closed. A sign says \"Service to Hersheypark is suspended.\"", "Someone wrote under it: \"Beanstalk Barber was here.\""] },
      { x: 2, y: 15, w: 4, h: 4, kind: "walkup", brick: "red", door: 1, seed: 27, to: "vanilla_h3", tx: 4, ty: 6 },
      { x: 7, y: 16, w: 2, h: 2, kind: "newsstand", say: ["Today's headlines:", "\"CALL PASSES 4,000,000 SECONDS!\" \"LOCAL MAN ASKS EVERYONE IF THEY ARE IRONMAN.\" \"TOP 7 REVIVAL: STILL NOT HAPPENING.\""] },
      { x: 10, y: 16, w: 2, h: 2, kind: "hotdog", say: "A hot dog cart. The umbrella is very red and very yellow." },
      { x: 17, y: 15, w: 4, h: 4, kind: "donuts", door: 2, say: ["Danchorno's Donuts. CLOSED.", "A cat is asleep on the giant donut sign. Nobody is brave enough to wake it."] },
      { x: 22, y: 15, w: 6, h: 3, kind: "billboard", say: ["A billboard: \"UTENSILS MINUS. The Handle-less Spoon. No handle. No problem.\"", "In tiny letters: \"Now available in Illinois.\""] },
    ],
    conn: { s: { map: "route1", off: 6 }, e: { map: "beaglewoods", off: -2 } },
    signs: [{ x: 12, y: 21, text: "VANILLA GORILLA CITY\nThe city where the first meetup started." }],
    hidden: [{ x: 30, y: 21, item: "icedtea" }, { x: 1, y: 22, item: "callball" }],
    npcs: [
      { id: "vc_tour", x: 12, y: 5, look: LOOK.tourist, dir: "up", talk: ["The Vanilla Gorilla! The very first BAC meetup started right here.", "They picked it because the name was funny. Honestly? Great reason."] },
      { id: "vc_usher", x: 5, y: 5, look: LOOK.usher, dir: "down", talk: async () => { M.vo && M.vo("enjoyshow", { chance: 0.7, cool: 120 }); for (const l of VC_USHER) await say(l); } },
      { id: "vc_dog", x: 9, y: 5, sprite: "dog", dir: "right", still: true, talk: "It's a dog wearing sunglasses. It's way too cool to talk to you." },
      { id: "vc_gym", x: 22, y: 5, look: LOOK.gamer, dir: "down", hide: "gymOpen1", talk: ["The Gym Leader is out giving a tour of BeagleSMP. He said he'd be right back.", "That was this morning."] },
      { id: "vc_iron", x: 9, y: 9, look: LOOK.kid, move: "wander", range: 2, talk: ["Is that Ironman? ...No? Okay.", "Someone said Ironman is in this city. I'm asking everybody."] },
      { id: "vc_jog", x: 3, y: 9, look: LOOK.jogger, move: "wander", range: 2, talk: "I jog around this block every morning. It's a very small block. 400 laps today!" },
      { id: "vc_suit", x: 21, y: 9, look: LOOK.suit, move: "wander", range: 2, talk: ["Excuse me, are you Ironman? ...Sorry.", "A kid asked me the same thing this morning and now I can't stop."] },
      { id: "vc_work", x: 28, y: 9, look: LOOK.worker, dir: "right", hide: "road1Open", talk: ["Road work ahead! The road east to Beagle Woods is closed.", "We've been fixing it since the call started. Any day now."] },
      { id: "vc_work2", x: 27, y: 9, look: LOOK.worker, dir: "right", show: "road1Open", talk: ["Two people in purple plowed right through my barrier and ran off to Beagle Woods!", "Eh. The road was basically done anyway. Go on through."] },
      { id: "vc_cab", x: 5, y: 9, look: LOOK.cabbie, dir: "up", talk: ["Need a cab? Sorry. I only drive to Illinois.", "Don't ask me why. Nobody knows why."] },
      { id: "vc_old", x: 9, y: 12, look: LOOK.old, dir: "right", talk: "I come here to feed the Coocall. Well, they're mostly regular pigeons. But some of them are Coocall." },
      { id: "vc_art", x: 26, y: 13, look: LOOK.artist, dir: "right", talk: ["The subway's closed for repairs. Again.", "So I'm painting a gorilla on it. Obviously."] },
      { id: "vc_rng", x: 24, y: 14, look: LOOK.tourist2, dir: "down", talk: ["I'm playing RNGdle. It's pure luck.", "I've lost 400 days in a row. Tomorrow's my day. I can feel it."] },
      { id: "vc_vendor", x: 12, y: 17, look: LOOK.vendor, dir: "left", talk: async () => {
        await say("Hot dogs! Get your hot dogs!");
        await say("...A Sonic cheeseburger? Wrong stand, buddy. Wrong state, too.");
        await say("I do have regular cheeseburgers. They fix anything. Trust me.");
        await M.shop(["cheeseburger", "icedtea"]);
      } },
      { id: "vc_cat", x: 6, y: 19, sprite: "cat", move: "wander", range: 2, talk: "A city cat. Its tag says \"NameWhere.\" So... where's its name?" },
      { id: "vc_p1", x: 29, y: 16, sprite: "pigeon", move: "wander", range: 1, talk: "Coo." },
      { id: "vc_p2", x: 28, y: 18, sprite: "pigeon", move: "wander", range: 1, talk: "It's a pigeon. It looks at you like you owe it money." },
      { id: "vc_p3", x: 30, y: 17, sprite: "pigeon", move: "wander", range: 1, talk: "Coo coo. (It wants your Pastrino.)" },
      { id: "vc_don", x: 15, y: 21, look: LOOK.man, dir: "left", talk: async () => {
        if (!M.flag("askedDonovan")) { M.setFlag("askedDonovan"); await say("Have you seen Donovan? I have to tell him something important."); await say("I really like his 2013 MineCon cape. He deserves to know."); }
        else await say("If you see Donovan, tell him about the cape. Everybody should tell him.");
      } },
      { id: "vc_top7", x: 24, y: 19, look: LOOK.girl, dir: "down", talk: ["I really liked the top 7 revival.", "What top 7 revival? ...Exactly."] },
      { id: "vc_barber", x: 2, y: 20, look: LOOK.kid2, dir: "down", talk: async n => {
        await say("Psst. Want to know the secret BAC code word?");
        await say("It's... BEANSTALK BARBER!!");
        M.sfx && M.sfx("run"); await S.walk(n, "rrr"); await M.wait(40); await S.walk(n, "lll"); S.face(n, "down");
        await say("...Sorry. Reflex. Whenever somebody says it, everybody runs. Even me.");
      } },
    ],
  };
  center("vanilla_center", "Vanilla Gorilla", ["vanilla", 4, 14], { npcs: [
    { id: "vcc1", x: 2, y: 7, look: LOOK.suit2, dir: "up", talk: "The screen says the call started four million seconds ago. The Call Mods never log off. Ever." },
    { id: "vcc2", x: 11, y: 5, look: LOOK.kid, move: "wander", range: 1, talk: "I asked the Call Mod if she's Ironman. She said no. I'm running out of people to ask." },
  ] });
  bodega("vanilla_mart", "Vanilla Gorilla", ["vanilla", 19, 14], ["callball", "icedtea", "antidote", "musclerub", "alarmclock", "dnd"], { npcs: [
    { id: "vm1", x: 7, y: 5, look: LOOK.woman, move: "wander", range: 1, talk: "I come here every day for the bacon, egg and cheese. And to say hi to the cat." },
  ] });
  apt("vanilla_h1", "Hell's Kitchen Apartments", ["vanilla", 8, 5], [
    { id: "vh1", x: 2, y: 4, look: LOOK.woman, dir: "right", talk: "My son keeps asking strangers if they're Ironman. Nobody has said yes. Yet." },
    { id: "vh1b", x: 2, y: 3, look: LOOK.kid, dir: "left", talk: "Shh! I'm playing Keep the Call Alive. My callers are almost maxed out!" },
  ], { rows: [" ANAPAANA ", " FnKKaQna ", " .......B ", " G.v....b ", " ....rr.. ", " ..Ccrr.. ", " ........ ", " ...X.... "] });
  apt("vanilla_h2", "Hell's Kitchen Apartments", ["vanilla", 28, 5], [
    { id: "vh2", x: 6, y: 2, look: LOOK.man, dir: "down", talk: ["I work at the cafe downstairs. We named a drink after the gorilla.", "Gorilla Mocha Chilla. It's mostly chocolate. And gorilla."] },
    { id: "vh2b", x: 3, y: 5, look: LOOK.granny, dir: "up", talk: ["We've been playing BACopoly since lunch.", "I own every Hersheypark space. Nobody can stop me."] },
  ], { rows: [" ANAPAANA ", " FnKKaQna ", " .......B ", " ..v....b ", " ..O..... ", " ....Cc.. ", " ........ ", " ...X.... "],
    legend: { v: wall("n_tv", "A cooking show. Today: Baked Zebra Bread. The host can't explain what it is either.") } });
  apt("vanilla_h3", "Hell's Kitchen Apartments", ["vanilla", 3, 19], [
    { id: "vh3", x: 3, y: 4, look: LOOK.kid, move: "wander", range: 1, talk: "My Coocall coos every time my mom is on a call. She is not happy about it." },
    { id: "vh3b", x: 6, y: 2, look: LOOK.mom, dir: "down", talk: ["I'm on a work call. Please don't let the Coocall coo.", "...Coo."] },
  ], { hidden: [{ x: 8, y: 3, item: "callball" }], legend: { v: wall("n_tv", "BACLife is on the TV. Someone's character just became a famous barista at the Vanilla Gorilla.") } });

  // the Vanilla Gorilla, inside: clean and bright, cartoon gorillas on the walls, the big couch, free Wi-Fi
  const COUCH_VG = "The big couch. The first BAC meetup sat right here. It's basically a historic landmark.";
  const MENU = ["MENU: Vanilla Latte. Gorilla Mocha Chilla. Pastrinos. Funfetti Muffins.", "At the very bottom, in tiny letters: \"Baked Zebra Bread (just ask).\""];
  const GOR = "A cartoon gorilla holding a latte. It looks very happy you came.";
  MAPS.cafe = {
    radio: { songs: ["moon-men", "best-day-of-my-life", "mr-blue-sky", "terry-and-june"], chance: 0.45, label: "Cafe speakers" },
    name: "Vanilla Gorilla Cafe", outdoor: false, music: "cafe",
    legend: {
      " ": VOID, A: wall("c_wT"), a: wall("c_wB"),
      "1": wall("c_menu1", MENU), "2": wall("c_menu2", MENU), "3": wall("c_menu3", MENU),
      G: wall("c_gorT1", GOR), g: wall("c_gorT2", GOR), J: wall("c_gorB1", GOR), j: wall("c_gorB2", GOR),
      W: wall("c_wifi", "FREE WI-FI. Password: keepthecallalive"), Q: wall("c_bags", "Bags of coffee beans. One is labeled \"Gorilla Grind.\""),
      ".": floor("c_floor"), k: counter("c_counter"), e: counter("c_espresso", "The espresso machine hisses. It sounds like an angry Sizzlet."), R: counter("c_register"),
      d: counter("c_case", "The pastry case: Pastrinos, almond croissants, funfetti muffins. A little sign says \"Baked Zebra Bread: SOLD OUT.\""), u: counter("c_cups", "A tower of cups. Someone drew a bagel on the top one."),
      S: wall("c_couch1", COUCH_VG), s: wall("c_couch2", COUCH_VG), z: wall("c_couch3", COUCH_VG),
      t: wall("c_table", "A little table with a latte and half a Pastrino."), L: wall("c_laptop", "Somebody's laptop. It's on the BAC call. Of course it is."),
      p: wall("c_plant", "A big leafy plant. It looks very caffeinated."), X: floor("c_mat"),
    },
    rows: [" A123AAGgAAAA ", " QaaaaWJjaaaQ ", " .....p.....p ", " ueRdkk..t.L. ", " ............ ", " ........t.t. ", " Ssz........p ", " ........L.t. ", " p........... ", " .....X...... "],
    warps: [{ x: 6, y: 9, to: "vanilla", tx: 13, ty: 5, dir: "down" }],
    npcs: [
      { id: "barista", x: 3, y: 2, look: LOOK.barista, dir: "down", name: "Barista", talk: async () => {
        await say("Welcome in to the Vanilla Gorilla! Free Wi-Fi, a big comfy couch, and the best Pastrinos in the city.", "Barista");
        await M.shop(["pastrino", "mochachilla", "icedtea"]);
        await say("Baked Zebra Bread? ...We get asked that a lot. We don't know what it is.", "Barista");
      } },
      { id: "cafe1", x: 2, y: 7, look: LOOK.girl, dir: "up", talk: ["This couch is where the first BAC meetup sat.", "I come here every week. It's basically sacred."] },
      { id: "cafe2", x: 10, y: 7, look: LOOK.man, dir: "left", talk: ["Free Wi-Fi! The password is \"keepthecallalive.\" All lowercase.", "Don't tell anyone. Well, it's on the wall. So... everyone knows."] },
      { id: "cafe3", x: 10, y: 3, look: LOOK.suit2, dir: "left", talk: "Have you ever had a Pastrino? It's a croissant, but it's a wrap. I don't get it either. It's amazing." },
      { id: "cafe4", x: 12, y: 5, look: LOOK.tourist2, dir: "left", talk: "I asked for Baked Zebra Bread. They've never heard of it. That's how you know it's a BAC thing." },
      { id: "vanillape", x: 5, y: 4, sprite: "gorilla", dir: "up", name: "Vanillape", talk: "Ooh ooh! A Vanillape is waiting in line. It wants a vanilla latte. Nobody knows how it pays." },
    ],
  };

  /* ---------------- badges ---------------- */
  async function badge(k, from) {
    const G = M.G; G.badges = G.badges || []; if (!G.badges.includes(k)) G.badges.push(k);
    M.music && M.music(null); M.sfx && M.sfx("badge"); M.vo && M.vo("wedidit");
    const hide = M.badgeShow ? M.badgeShow(k) : null;   // the badge, big, while the message shows
    await say("{p} received the " + M.BADGES[k][0] + " from " + from + "!");
    if (hide) hide();
    M.music && M.music(M.curMap() ? M.curMap().def.music : null);
  }
  M.giveBadge = badge;

  /* ---------------- the Vanilla Gorilla: someone's after the Baked Zebra Bread ---------------- */
  MAPS.cafe.npcs.push(
    { id: "heistA", x: 3, y: 4, look: LOOK.grunt, dir: "up", name: "Terrible Grunt", when: () => !M.flag("cafeHeist"), talk: "Back off, kid! This is Team Terrible business!" },
    { id: "heistB", x: 4, y: 5, look: LOOK.grunt, dir: "up", name: "Terrible Grunt", when: () => !M.flag("cafeHeist"), talk: "We're not leaving without that recipe!" },
  );
  MAPS.cafe.onEnter = async () => {
    if (M.flag("cafeHeist") || !M.flag("gotStarter")) return;
    const a = S.npc("heistA"), b = S.npc("heistB"); if (!a || !b) return;
    await say("Hand over the Baked Zebra Bread recipe! Team Terrible demands it!", "Terrible Grunt");
    await say("We don't even know what that is! Nobody knows what that is!", "Barista");
    await say("Don't lie! The most delicious dessert of BAC is in here somewhere. We can smell it.", "Terrible Grunt");
    await S.emote(b); S.face(b, "down");
    await say("Hey! A kid with a BACemon! Get 'em!", "Terrible Grunt");
    const r1 = await S.battle({ id: "heistA", cls: "grunt", name: "", team: [["wacklet", 7]], money: 140, look: LOOK.grunt, intro: "", lose: "What?! A kid beat me?" }, a);
    if (r1 !== "win") return;
    await say("My turn! Team Terrible never loses twice in a row!", "Terrible Grunt");
    const r2 = await S.battle({ id: "heistB", cls: "grunt", name: "", team: [["lagcoon", 6], ["wacklet", 6]], money: 140, look: LOOK.grunt, lose: "We lost twice in a row." }, b);
    if (r2 !== "win") return;
    await say("Ugh! Fine! Team Terrible will be back! ...BRB!", "Terrible Grunt");
    await say("That's not even how you... whatever, run!", "Terrible Grunt");
    M.sfx && M.sfx("run");
    await Promise.all([S.walk(a, "ddd"), S.walk(b, "dd")]);
    S.hide("heistA"); S.hide("heistB");
    M.setFlag("cafeHeist"); M.setFlag("road1Open"); M.rebuild("vanilla");
    await say("Phew. Thank you so much! Here, Pastrinos are on the house.", "Barista");
    await S.give("pastrino", 3);
    await say("\"BRB\"... You know, someone once told me BRB turned into BZB, and BZB turned into Baked Zebra Bread. Weird, huh?", "Barista");
    await say("Those two ran east toward Beagle Woods. I hope the road crew stopped them.", "Barista");
  };

  /* ---------------- Beagle Woods: the BeagleSMP woods east of the city ---------------- */
  const BEAGLE = {
    ".": { t: "mc_grass" }, '"': { t: "tall", enc: "grass" }, "=": { t: "mc_path" }, T: { t: "mc_tree", solid: 1, say: "A blocky oak tree. Please don't punch it." },
    w: { t: "mc_wheat", solid: 1, say: "Beaglez's wheat farm. Somebody trampled a big muddy path right through it." }, F: { t: "mc_fence", solid: 1 },
    p: { t: "mc_poppy" }, i: { t: "mc_torch", solid: 1, say: "A torch. Keeps the mobs away. Mostly." }, "~": { t: "mc_water", water: 1, enc: "water" },
    S: { t: "mc_sign", solid: 1, sign: 1 }, s: { t: "mc_sand" },
  };
  MAPS.beaglewoods = {
    name: "Beagle Woods", music: "route1", legend: BEAGLE,
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "T........................TT............T",
      'T..""""""".TT....................""""".T',
      'T..""""""".T.....................""""".T',
      'T..""""""".......................""""".T',
      'T.."""""""....T..................""""".T',
      "T......p........p...........p.TT.......T",
      "T.S..p...........i....i...........p....T",
      "============.............===============",
      "========================================",
      "========================================",
      "T.FFFF.FFFF......i.S..i................T",
      'T.FwwwwwwwF".~~~~~....p...."""".....TT.T',
      'T.FwwwwwwwF".~~~~~.....p...."""".....T.T',
      'T.FwwwwwwwF".~~~~~.........""""........T',
      'T.FwwwwwwwF".~~~~~.p.......""""........T',
      "T.FFFFFFFFF............................T",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    conn: { w: { map: "vanilla", off: 2 }, e: { map: "route2", off: 0 } },
    blds: [
      { x: 18, y: 2, w: 4, h: 4, kind: "beaglestatue", say: ["A giant beagle, built block by block.", "A sign under it says \"BeagleSMP. Built by Beaglez. Est. a long time ago.\""] },
      { x: 26, y: 2, w: 5, h: 4, kind: "mchouse", door: 2, to: "bw_house", tx: 4, ty: 4 },
      { x: 32, y: 12, w: 3, h: 4, kind: "portal", say: ["A nether portal. It doesn't seem to go anywhere.", "BeagleSMP is set to Peaceful mode."] },
    ],
    signs: [{ x: 2, y: 7, text: "BEAGLE WOODS\nBeagleSMP: be nice to the beagles." }, { x: 19, y: 11, text: "BEAGLESMP SPAWN\nPlease don't punch the trees." }],
    items: [{ x: 4, y: 2, item: "callball", n: 2 }, { x: 37, y: 15, item: "icedtea" }],
    hidden: [{ x: 13, y: 16, item: "bagelcrumbs" }, { x: 38, y: 1, item: "greatcall" }],
    wild: { grass: { lv: [5, 8], mons: [["beaglet", 25], ["loadpillar", 15], ["snipsprout", 15], ["stumpling", 10], ["jokeslime", 10], ["staticat", 10], ["bufferpod", 10], ["hellocat", 5]] } },
    npcs: [
      { id: "bw_t1", x: 9, y: 6, look: { style: "cap", hat: "#6aa84a", shirt: "#8a5a38", pants: "#3a4a6a", hair: "#3a2a1a" }, dir: "down", sight: 3,
        trainer: { id: "bw_t1", cls: "builder", name: "Max", team: [["stumpling", 8]], money: 192, intro: "Hey! You're standing right on my build site!", lose: "My build... it's ruined.", after: "I'm building a dirt hut. It's going to be the best dirt hut on BeagleSMP." } },
      { id: "bw_t2", x: 24, y: 11, look: LOOK.gamer, dir: "up", sight: 3,
        trainer: { id: "bw_t2", cls: "gamer", name: "Kai", team: [["staticat", 8], ["coocall", 7]], money: 192, intro: "I just logged off BeagleSMP. Let's battle!", lose: "GG. That's what they say around here, right?", after: "Beaglez always says GG. Win or lose. It's kind of his thing." } },
      { id: "bw_t3", x: 10, y: 4, look: LOOK.kid2, dir: "left", sight: 5,
        trainer: { id: "bw_t3", cls: "kid", name: "Lily", team: [["snipsprout", 9]], money: 144, intro: "Snip snip! My Snipsprout wants to give you a haircut!", lose: "Aww. It was going to be a really good haircut.", after: "Snipsprout is practicing for something big. It won't tell me what." } },
      { id: "bw_t4", x: 35, y: 6, look: { style: "short", hair: "#2a2a2a", shirt: "#e84848", pants: "#2a2a34", acc: "headset" }, dir: "down", sight: 3,
        trainer: { id: "bw_t4", cls: "speedrunner", name: "Rex", team: [["beaglet", 9], ["loadpillar", 8]], money: 216, intro: "I'm practicing for the BACoffs! Only really bad players can enter.", lose: "Yes! Losing like that means I definitely qualify!", after: "The BACoffs are MCSR Ranked, but only for the worst players. I'm a shoo-in." } },
      { id: "beaglez_w", x: 20, y: 6, look: LOOK.beaglez, dir: "down", name: "Beaglez", hide: "gymOpen1", talk: beaglezWoods },
      { id: "tour1", x: 19, y: 7, look: LOOK.kid, dir: "up", hide: "gymOpen1", talk: "We're on the BeagleSMP tour! The statue took Beaglez a whole week." },
      { id: "tour2", x: 21, y: 7, look: LOOK.girl, dir: "up", hide: "gymOpen1", talk: "Is that a real beagle? ...It's made of blocks? Still counts." },
      { id: "bw_guide", x: 15, y: 1, look: LOOK.old, dir: "down", talk: ["BeagleSMP is where a lot of BAC first met. A Minecraft server in the woods.", "Then some of them met more people on StumSMP. Then MCC Island. Big family tree, BAC is."] },
    ],
    triggers: [
      { x: 16, y: 8, w: 1, h: 3, when: () => !M.flag("gymOpen1"), run: () => beaglezWoods() },
      { x: 37, y: 8, w: 1, h: 3, when: () => !(M.G.badges || []).includes(0), run: async () => {
        await say("BeagleSMP border! Only trainers with a Gym Badge can go past here. Rules are rules.", "Border Guard");
        await S.walkP("l");
      } },
      { x: 33, y: 8, w: 1, h: 3, flag: "rival2Done", when: () => (M.G.badges || []).includes(0), run: rival2 },
    ],
  };
  async function beaglezWoods() {
    const bz = S.npc("beaglez_w"); if (!bz || M.flag("gymOpen1")) return;
    await S.emote(bz);
    await say("Oh, hey! A new trainer! Welcome to BeagleSMP! I'm Beaglez. I run this server... and the Gym back in the city.", "Beaglez");
    if (!M.flag("cafeHeist")) { await say("Sorry, I'm in the middle of a tour right now. Come find me later!", "Beaglez"); return; }
    await say("Did two people in purple just run through here? They trampled my whole wheat farm. Not cool. Not GG at all.", "Beaglez");
    await say("Team Terrible, huh? Thanks for chasing them off at the cafe. I'd better get back to my Gym in case they show up there.", "Beaglez");
    await say("Come challenge me when you're ready. And remember: win or lose, you say GG.", "Beaglez");
    M.setFlag("gymOpen1");
    await S.walk(bz, "dllll"); S.hide("beaglez_w");
    await say("Okay everyone, tour's over! Thanks for coming!", "Tour kid");
    S.hide("tour1"); S.hide("tour2");
  }
  async function rival2() {
    M.music && M.music("rival");
    const bg = S.spawn({ id: "bagel2", x: 39, y: P().y, look: LOOK.bagel, dir: "left", name: "Bagel" });
    await S.walk(bg, "llll");
    await say("{p}! You got the GG Badge? Nice! I'm going back to get mine. Right after I beat you.", "Bagel");
    await say("Let's see whose BACemon got stronger. Battle me!", "Bagel");
    const ace = M.G.rival || "sizzlet";
    const r = await S.battle({ id: "rival2", cls: "rival", name: "Bagel", portrait: "bagel", team: [["coocall", 12], [ace, 14]], money: 700, music: "rival",
      lose: "Okay, that's twice. I'm writing this down.", win: "Bagel approved! See? Strategy." });
    if (r !== "win") { S.remove(bg); return; }   // you lost: you blacked out to the Center (like any trainer battle), and Bagel is back here for a rematch
    M.setFlag("rival2Done");
    await say(r === "win" ? "You're getting good. Like, annoyingly good. I'll catch up. Smell ya in the call!" : "Don't worry, you'll get me next time. Probably not. Smell ya in the call!", "Bagel");
    await S.walk(bg, "rrrr"); S.remove(bg);
    if (!(M.nuzOn && M.nuzOn())) S.heal();   // (a Nuzlocke run: no free heal after a rival battle, so it carries over)
  }
  const P = () => M.P;
  // the BeagleSMP base: a little Minecraft house
  MAPS.bw_house = {
    name: "BeagleSMP Base", outdoor: false, music: "house",
    legend: { " ": VOID, A: wall("g_wT"), a: wall("g_wB"), i: wall("g_torch", "A wall torch. Very cozy."), ".": floor("g_floor"), C: wall("g_craft", "A crafting table. Someone left a recipe on it: 1 wheat + 1 bagel = ???"), U: wall("g_furnace", "A furnace. There's a bagel cooking in it. It's been cooking for days."), H: wall("g_chest", "An empty chest."), b: wall("g_bed", "A red Minecraft bed. Sleeping skips the night. Not here, though."), X: floor("g_mat") },
    rows: [" AiAAAiA ", " aaaaaaa ", " CU...Hb ", " ....... ", " ....... ", " ...X... "],
    warps: [{ x: 4, y: 5, to: "beaglewoods", tx: 28, ty: 6, dir: "down" }],
    hidden: [{ x: 6, y: 2, item: "greatcall" }],
    npcs: [{ id: "bwh1", x: 2, y: 4, look: { style: "cap", hat: "#6aa84a", shirt: "#4a7ac8", pants: "#3a3a48", hair: "#5a3a1a" }, dir: "right", talk: ["I've been building this base for three years. It's almost done.", "...It's a dirt hut on the inside. Don't tell anyone."] }],
  };

  /* ---------------- Gym 1: the BeagleSMP Gym (Beaglez, Normal) ---------------- */
  const GYMSAY = () => "BEAGLESMP GYM. Leader: Beaglez. Winning trainers: " + ((M.G.badges || []).includes(0) ? M.G.name : "(nobody yet!)");
  MAPS.gym1 = {
    name: "BeagleSMP Gym", outdoor: false, music: "gymBuilding",
    legend: {
      " ": VOID, A: wall("g_wT"), a: wall("g_wB"), i: wall("g_torch", "A wall torch."), B: wall("g_banner", "A blue BeagleSMP banner with a paw print on it."),
      ".": floor("g_floor"), F: wall("g_fence", "An oak fence. Beaglez crafted every single one."), C: wall("g_craft", "A crafting table. GG is carved into the side."), U: wall("g_furnace", "A furnace. It smells like toasted bagels."),
      H: wall("g_chest", "A chest full of... more oak fences."), c: floor("g_carpet"), X: floor("g_mat"), Q: wall("statue", GYMSAY),
    },
    rows: [
      " AiAABAABAiAA ",
      " aaaaaaaaaaaa ",
      " CU..cccc..HC ",
      " ....cccc.... ",
      " FFF......FFF ",
      " ....FFFF.... ",
      " .FF......FF. ",
      " ....F..F.... ",
      " FF.FF..FF.FF ",
      " ............ ",
      " ............ ",
      " Q..........Q ",
      " .....X...... ",
    ],
    warps: [{ x: 6, y: 12, to: "vanilla", tx: 23, ty: 5, dir: "down" }],
    npcs: [
      { id: "g1_guide", x: 8, y: 11, look: { style: "short", hair: "#3a2a1a", shirt: "#3a8ae8", pants: "#3a3a48", acc: "headset" }, dir: "left", talk: ["Hey, future champ! Beaglez uses Normal-type BACemon.", "Fighting moves hit Normal types really hard! Ghost moves don't touch them at all.", "Oh, and when the battle's over, say GG. He really likes that."] },
      { id: "g1_t1", x: 1, y: 7, look: LOOK.gamer, dir: "right", sight: 3, trainer: { id: "g1_t1", cls: "gamer", name: "Jamie", team: [["coocall", 9], ["beaglet", 9]], money: 216, intro: "You want Beaglez? You'll have to get through me first!", lose: "GG! That's the rule here.", after: "Beaglez taught us all to say GG. It's the BeagleSMP way." } },
      { id: "g1_t2", x: 11, y: 5, look: { style: "cap", hat: "#6aa84a", shirt: "#8a5a38", pants: "#3a4a6a", hair: "#3a2a1a" }, dir: "left", sight: 3, trainer: { id: "g1_t2", cls: "builder", name: "Sam", team: [["hellocat", 10]], money: 240, intro: "I built these fences! You can't get past them! ...Okay, you can, but you have to beat me.", lose: "My fences have failed me. GG.", after: "Beaglez is just up ahead. Good luck!" } },
      { id: "beaglez", x: 6, y: 2, look: LOOK.beaglez, dir: "down", name: "Beaglez", talk: beaglezGym },
    ],
  };
  async function beaglezGym(n) {
    if ((M.G.badges || []).includes(0)) { await say("The GG Badge looks good on you! Say hi to everyone in the call for me. And remember: GG!", "Beaglez"); return; }
    await say("Welcome to the BeagleSMP Gym! I built this whole place block by block.", "Beaglez");
    await say("Every battle here ends the same way: with a GG. Win or lose. Ready?", "Beaglez");
    const r = await S.battle({ id: "leader1", cls: "leader", name: "Beaglez", portrait: "beaglez", team: [["hellocat", 11], ["beaglet", 13, ["headbutt", "bite", "growl", "quickattack"]]], money: 1300, items: ["icedtea"], ai: 1,
      lose: "GG! That was an awesome battle.", win: "GG! Come back anytime. I'll probably be mining." });
    if (r !== "win") return;
    M.setFlag("tr:leader1");
    await say("GG for real. You and your BACemon make a great team.", "Beaglez");
    await badge(0, "Beaglez");
    await say("That's the GG Badge! It proves you're a real trainer. And take this too.", "Beaglez");
    await S.give("disc01");
    await say("Disc 01 teaches Headbutt. Discs never break, so you can use them as many times as you want!", "Beaglez");
    await say("The BeagleSMP border to the east will let you through now. Go see the world, {p}! GG!", "Beaglez");
  }

  /* ---------------- key items you can use from the bag ---------------- */
  M.keyItems = {
    async radio() {
      const st = M.radio.stations, on = M.radio.on();
      await say(on ? "The BAC Radio is on. Pick a station, or turn it off." : "The BAC Radio crackles to life. It plays songs from your music folder, 8-bit style.");
      const k = await M.menu(st.map(x => x.name).concat(["Turn it off"]), { x: 120, y: 4, w: 116 });
      if (k < 0) return;
      if (k === st.length) { M.radio.stop(); await say("The BAC Radio clicks off."); return "close"; }
      if (!M.radio.play(st[k].id)) { await say("Just static... no signal on this station."); return; }
      await say("Now playing: " + st[k].name + " (8-bit)"); return "close";
    },
    async spoon() { await say("{p} tried to use the Handle-less Spoon."); await say("There's nothing to hold. It doesn't work. It's still the best seller, though."); },
    async cut() { await say("Stand in front of a small tree and press A to give it a haircut."); },
  };

  /* ---------------- Route 2: the corn road into Illinois ---------------- */
  MAPS.route2 = {
    name: "Route 2", music: "route1",
    legend: { c: { t: "il_corn", enc: "grass" }, _: { t: "il_farm", say: "Freshly plowed farmland. Something is going to grow here. Probably corn." }, h: { t: "il_hay", solid: 1, say: "A hay bale. It's itchy." }, s: { t: "il_scare", solid: 1, say: "A scarecrow. Its sign says \"Is that Ironman?\" Somebody's been here." } },
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "T..............................T",
      "T..ccccccccc__.............ccccT",
      "T..ccccccccc__.............ccccT",
      "T..ccccscccc__.............ccccT",
      "T..ccccccccc__.............ccccT",
      "T..ccccccccc__.................T",
      "T.S.................f.....f....T",
      "================================",
      "================================",
      "================================",
      "Tf...........f.................T",
      "T..........h...hhcccccccccccc.fT",
      "T..ccccccc.......cccccccccccc..T",
      "T..ccccccc.......cccccccccccc..T",
      "T..ccccccc.......cccccscccccc..T",
      "T..ccccccc.......cccccccccccc..T",
      "T..ccccccc.......cccccccccccc..T",
      "T..............................T",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    conn: { w: { map: "beaglewoods", off: 0 }, e: { map: "illinois", off: -3 } },
    blds: [
      { x: 14, y: 2, w: 5, h: 5, kind: "barn", say: ["A big red barn. A sign on the door says \"Gone to Illinois. Back after corn season.\"", "Corn season is all year here."] },
      { x: 20, y: 2, w: 6, h: 4, kind: "ilmap", say: ["A huge billboard of a map. The whole country is green except one state, lit up bright red: ILLINOIS!", "In small print: \"Utensils Minus. Handle-less Spoons. Now in 17 states.\""] },
      { x: 12, y: 13, w: 3, h: 4, kind: "windmill", say: "A windmill. It spins whenever someone in Illinois says \"deep dish.\" It's always spinning." },
    ],
    signs: [{ x: 2, y: 7, text: "ROUTE 2\nBeagle Woods - Illinois\n\"You're almost there!\"" }],
    items: [{ x: 29, y: 2, item: "largetea" }, { x: 4, y: 17, item: "callball", n: 3 }],
    hidden: [{ x: 17, y: 7, item: "bagelcrumbs" }, { x: 30, y: 18, item: "greatcall" }],
    wild: { grass: { lv: [8, 11], mons: [["coocall", 20], ["hootcall", 8], ["staticat", 14], ["stumpling", 14], ["snipsprout", 12], ["hellocat", 12], ["bufferpod", 10], ["beaglet", 10]] } },
    npcs: [
      { id: "r2_t1", x: 8, y: 7, look: { style: "long", hair: "#e8c060", shirt: "#e86a8a", pants: "#4a6a9a" }, dir: "down", sight: 3, trainer: { id: "r2_t1", cls: "picnicker", name: "Dana", team: [["hootcall", 11]], money: 220, intro: "I came all the way from Illinois to see the corn. Wait, I live in Illinois.", lose: "Okay, you win. Have some corn. Just kidding, I ate it.", after: "Illinois has more corn than people. I counted. Kind of." } },
      { id: "r2_t2", x: 24, y: 11, look: LOOK.hiker, dir: "up", sight: 3, trainer: { id: "r2_t2", cls: "hiker", name: "Bo", team: [["stumpling", 10], ["stumpling", 10]], money: 240, intro: "I've hiked every trail in Illinois. All three of them!", lose: "That was a flat-out loss. Like Illinois. Very flat.", after: "Fun fact: Illinois is really, really flat." } },
      { id: "r2_t3", x: 28, y: 7, look: LOOK.kid, dir: "down", sight: 2, trainer: { id: "r2_t3", cls: "youngster", name: "Cody", team: [["staticat", 10], ["beaglet", 11]], money: 176, intro: "Did you see the BAC video? The map zoomed right into Illinois! Let's battle about it!", lose: "That map zoom was still really cool.", after: "When the video zoomed into Illinois, my whole town went crazy." } },
      { id: "r2_farmer", x: 17, y: 7, look: { style: "cap", hat: "#e8c860", shirt: "#4a78c8", pants: "#3a5a8a", hair: "#7a5a3a" }, dir: "down", talk: ["Howdy! Welcome to Illinois. Well, almost.", "If you're heading to the city, try the deep dish. Don't call it a casserole. People here get real upset."] },
    ],
  };

  /* ---------------- Illinois: Lake Michigan, the Bean, deep dish and the Utensils Minus factory ---------------- */
  MAPS.illinois = {
    name: "Illinois", town: 1, music: "city", border: (x, y) => (y < 6 ? "water" : "tree"), legend: Object.assign({}, CITY, { P: { t: "parkTile" }, D: { t: "dock" }, "~": { t: "water", water: 1, enc: "water" }, ":": { t: "sand" }, i: { t: "il_planter", solid: 1, say: "A planter full of flowers. Illinois takes its planters very seriously." } }),
    rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~DD~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~DD~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~DD~~~~~~",
      "~~~~~~~~~~::::::::::::DD~~~~~~",
      "::::::::::::::::::::::DD::::::",
      "T===========PPPPPP===========T",
      "T==========iPPPPPPi==========T",
      "T===========PPPPPP===========T",
      "T==========iPPPPPPi==========T",
      "T============================T",
      "rrrrrrrrrrrrrrrrrrwwrrrrrrrrrT",
      "llllllllllllllllllwwlllllllllT",
      "rrrrrrrrrrrrrrrrrrwwrrrrrrrrrT",
      "T============================T",
      "T######=####=####===########=T",
      "T######=####=####===########=T",
      "T######=####=####===########=T",
      "T######=####=####===########=T",
      "T######=####=####===########=T",
      "T============================T",
      "TT...........TS............f.T",
      "T.f........f.....T...f.......T",
      "T.....f........f.........f...T",
      "TT..f....T.........f...T....TT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    conn: { w: { map: "route2", off: 3 } },
    blds: [
      { x: 2, y: 5, w: 8, h: 5, kind: "aquarium", door: 4, to: "gym2", tx: 7, ty: 13 },
      { x: 13, y: 6, w: 4, h: 3, kind: "bean", say: ["The Bean! A giant shiny sculpture. You can see yourself in it.", "Everyone takes a selfie here. You do too. You look stretched. It's perfect."] },
      { x: 24, y: 6, w: 5, h: 4, kind: "bacenter", door: 2, to: "illinois_center", tx: 7, ty: 8 },
      { x: 24, y: 1, w: 5, h: 3, kind: "ferry", say: "The ferry to MCC Island. It's huge. It honks sometimes for no reason." },
      { x: 1, y: 15, w: 5, h: 5, kind: "pizza", door: 2, say: ["DEEP DISH. Open since forever.", "A sign in the window: \"It's not a casserole. Don't say it's a casserole.\""] },
      { x: 8, y: 15, w: 4, h: 5, kind: "twoflat", door: 2, to: "il_h1", tx: 4, ty: 6 },
      { x: 13, y: 15, w: 4, h: 5, kind: "outlet", door: 2, to: "illinois_mart", tx: 5, ty: 7 },
      { x: 20, y: 15, w: 8, h: 5, kind: "factory", door: 4, to: "factory1", tx: 9, ty: 12 },
    ],
    signs: [{ x: 14, y: 21, text: "ILLINOIS\nHome of the Handle-less Spoon." }],
    hidden: [{ x: 28, y: 22, item: "largetea" }, { x: 1, y: 22, item: "spoon" }],
    triggers: [
      { x: 22, y: 5, w: 2, h: 1, run: async () => {
        if (!M.has("ferrypass")) { await say("Ahoy! This dock is for the ferry to MCC Island. You need a Ferry Pass to get on.", "Sailor"); await S.walkP("d"); return; }
        if (!(M.G.badges || []).includes(1)) { await say("A Ferry Pass! Nice. But the captain only takes trainers with the Lake Badge. Go see Mantatuber at the Aquarium!", "Sailor"); await S.walkP("d"); return; }
        if (MAPS.mcc && M.ferryTo) return M.ferryTo();
        await say("Ferry Pass and the Lake Badge! You're all set. The ferry's still getting ready for the trip to MCC Island, though.", "Sailor");
        await say("Come back soon! (MCC Island is coming in the next part of the story.)", "Sailor");
        await S.walkP("d");
      } },
    ],
    npcs: [
      { id: "il_sailor", x: 21, y: 6, look: { style: "cap", hat: "#f8f8f8", shirt: "#2a5ad8", pants: "#f8f8f8", hair: "#3a2a1a", pat: "stripes", patC: "#f8f8f8" }, dir: "down", talk: ["The ferry goes to MCC Island! Battle Box, Sky Battle, Parkour Warrior... the best Minecraft server there is.", "You'll need a Ferry Pass and the Lake Badge. Captain's rules."] },
      { id: "il_bean", x: 12, y: 9, look: LOOK.tourist, dir: "up", talk: "I came to Illinois just to see the Bean. And the deep dish. Mostly the deep dish." },
      { id: "il_dog", x: 8, y: 10, look: LOOK.vendor, dir: "down", talk: ["Chicago-style hot dog! Mustard, onions, relish, tomato, pickle, peppers, celery salt.", "No ketchup. Never ketchup. Don't even ask."] },
      { id: "il_pizza", x: 3, y: 20, look: LOOK.chef, dir: "down", talk: ["Deep dish isn't a casserole!", "...Okay, it's a little bit of a casserole. But it's OUR casserole."] },
      { id: "il_spoon", x: 6, y: 14, look: LOOK.woman, move: "wander", range: 2, talk: "I love my Handle-less Spoon. I can't use it, but I love it." },
      { id: "il_17", x: 26, y: 14, look: LOOK.suit, dir: "down", talk: "Handle-less Spoons are sold in 17 states. I've been to all 17. Illinois is the best one, obviously." },
      { id: "il_video", x: 16, y: 10, look: LOOK.kid, move: "wander", range: 2, talk: "Did you see that BAC video? The map zoomed right in on Illinois! Everyone here felt so seen." },
      { id: "il_worker", x: 22, y: 20, look: LOOK.worker, dir: "right", hide: "factoryDone", talk: ["Team Terrible kicked everybody out of the spoon factory!", "They said they need every spoon in Illinois. For what?! They don't even have handles!"] },
      { id: "il_worker2", x: 22, y: 20, look: LOOK.worker, dir: "down", show: "factoryDone", talk: "You kicked Team Terrible out of the factory! Back to making spoons. Without handles. Like always." },
      { id: "il_gull", x: 16, y: 5, sprite: "pigeon", move: "wander", range: 2, talk: "It's a seagull. It's eyeing the hot dog stand." },
      { id: "il_jogger", x: 3, y: 14, look: LOOK.jogger, move: "wander", range: 2, talk: "I run along Lake Michigan every day. The lake is so big, I thought it was the ocean for like ten years." },
    ],
  };
  center("illinois_center", "Illinois", ["illinois", 26, 10], { npcs: [
    { id: "ilc1", x: 11, y: 5, look: LOOK.man, move: "wander", range: 1, talk: "The BAC Center rejoins your BACemon to the call. The Call Mods here say \"you betcha.\" A lot." },
  ] });
  const OUTLET_LEGEND = {
    " ": VOID, A: wall("f_wT"), a: wall("f_wB"), Z: wall("f_sign", "A sign: \"UTENSILS MINUS OUTLET. Spoons without handles since day one.\""),
    ".": floor("h_floor"), m: wall("f_spoons", (x, y) => ["Handle-less Spoons: 3 for ₵1. Nobody's buying.", "A big display: \"NOW IN 17 STATES!\"", "Spoons, spoons, spoons. Not a single handle in the store."][(x + y) % 3]),
    C: wall("f_crate", "A crate labeled \"HANDLES (DO NOT USE).\""), k: counter("b_counter"), R: counter("b_register"), X: floor("f_mat"),
  };
  MAPS.illinois_mart = {
    name: "Illinois Mart", outdoor: false, music: "mart", legend: OUTLET_LEGEND,
    rows: [" AZAAAAAZA ", " aaaaaaaaa ", " ...C..... ", " kRk...... ", " ....mm.mm ", " ......... ", " ....mm.mm ", " ......... ", " ....X.... "],
    warps: [{ x: 5, y: 8, to: "illinois", tx: 15, ty: 20, dir: "down" }],
    npcs: [
      { id: "ilm_clerk", x: 2, y: 2, look: { style: "short", hair: "#5a3a1a", shirt: "#2a5ad8", pants: "#3a3a48", pat: "logo", patC: "#c8ccd4" }, still: true, dir: "down", talk: async () => {
        await say("Welcome in to the Utensils Minus Outlet! We have BAC Mart stuff, and also spoons. Lots of spoons.");
        await M.shop(["callball", "greatcall", "icedtea", "largetea", "antidote", "aloe", "alarmclock", "dnd", "leavecall", "spoon"]);
      } },
      { id: "ilm1", x: 7, y: 5, look: LOOK.granny, move: "wander", range: 1, talk: "I bought a Handle-less Spoon for every grandkid. They hate them. I'm so proud." },
    ],
  };
  apt("il_h1", "Illinois Two-Flat", ["illinois", 10, 20], [
    { id: "dj", x: 5, y: 3, look: { style: "short", hair: "#3a2a1a", shirt: "#e84898", pants: "#2a2a34", acc: "headset" }, dir: "down", name: "DJ", talk: async () => {
      if (!M.has("radio")) {
        await say("You're listening to WBAC Illinois, the only station that plays nothing but the BAC soundtrack!", "DJ");
        await say("Wait, you don't have a BAC Radio? Here, take mine. I have like twelve.", "DJ");
        await S.give("radio");
        await say("Use it from your bag to pick a song. It plays your music folder in sweet, sweet 8-bit.", "DJ");
      } else await say("WBAC Illinois! Request line's open. Every request is Mr. Blue Sky. Every time.", "DJ");
    } },
    { id: "dj2", x: 2, y: 5, look: LOOK.girl, dir: "right", talk: "My brother's the DJ. He hasn't left this room since the call started." },
  ], { rows: [" ANAPAANA ", " FnKKaQna ", " ...Dd..B ", " ..v....b ", " ....rr.. ", " ..Ccrr.. ", " ........ ", " ...X.... "],
    legend: { D: wall("y_desk1", ["A DJ booth with a big microphone.", "The screen says: ON AIR. WBAC ILLINOIS."]), d: wall("y_desk2", "A turntable and a stack of 8-bit records."), v: wall("n_tv", "The TV is muted. It's showing the weather. It's windy. It's always windy here.") } });

  /* ---------------- the Utensils Minus factory (Team Terrible took it over) ---------------- */
  const FACTORY_LEGEND = {
    " ": VOID, A: wall("f_wT"), a: wall("f_wB"), Z: wall("f_sign", "A safety sign: \"CAUTION: SPOONS HAVE NO HANDLES.\""), P: wall("f_pipe", "Pipes. They hum. One of them is humming the BAC theme."),
    ".": floor("f_floor"), _: { t: "f_hazard", enc: "cave" }, ">": { t: "f_beltR", belt: "right" }, "<": { t: "f_beltL", belt: "left" }, "^": { t: "f_beltU", belt: "up" }, v: { t: "f_beltD", belt: "down" },
    C: wall("f_crate", "A crate of Handle-less Spoons. It says FRAGILE. They're spoons."), M: wall("f_machine", "A spoon press. It stamps out a spoon, then cuts the handle off. Every single time."),
    s: wall("f_spoons", "A pile of Handle-less Spoons. Thousands of them."), D: wall("f_desk", "A desk covered in spoon blueprints. None of them have handles."), U: floor("f_stairs"), X: floor("f_mat"),
  };
  const FACTORY_WILD = { cave: { lv: [12, 15], rate: 12, mons: [["spoonless", 45], ["lagcoon", 20], ["wacklet", 20], ["staticat", 15]] } };
  MAPS.factory1 = {
    name: "Utensils Minus Factory", outdoor: false, music: "terribleBase", legend: FACTORY_LEGEND,
    rows: [
      " AAZAAPAAAAAAPAAZAA ",
      " aaaaaaaaPaaaaaaaaa ",
      " MM...C...ss......U ",
      " D....C.......CCCC. ",
      " ..>>>>>>>>>>...... ",
      " CC^______s___<<<<. ",
      " CC^___s______.^CCv ",   // the v belt on the right is the way back down to the floor
      " CC^__________.^CCv ",
      " CC^CCCCCCCCCCC^CCv ",
      " .................. ",
      " .C..............C. ",
      " .................. ",
      " s................s ",
      " ........X......... ",
    ],
    warps: [{ x: 9, y: 13, to: "illinois", tx: 24, ty: 20, dir: "down" }, { x: 18, y: 2, to: "factory2", tx: 15, ty: 10, dir: "up", sfx: "stairs" }],
    wild: FACTORY_WILD,
    items: [{ x: 18, y: 5, item: "greatcall" }, { x: 5, y: 6, item: "antidote", n: 2 }],
    hidden: [{ x: 1, y: 12, item: "spoon" }],
    npcs: [
      { id: "f1_g1", x: 9, y: 10, look: LOOK.grunt, dir: "down", sight: 3, hide: "factoryDone", trainer: { id: "f1_g1", cls: "grunt", name: "", team: [["wacklet", 12], ["lagcoon", 12]], money: 240, intro: "Hey! This factory belongs to Team Terrible now! Get lost!", lose: "Ugh. The boss is not going to like this.", after: "We need all these spoons. Don't ask why. I don't actually know why." } },
      { id: "f1_g2", x: 12, y: 3, look: LOOK.grunt, dir: "left", sight: 4, hide: "factoryDone", trainer: { id: "f1_g2", cls: "grunt", name: "", team: [["spoonless", 13], ["wacklet", 13]], money: 260, intro: "You rode the belts all the way up here? Impressive. Now lose!", lose: "Okay, the belts were the impressive part. Not me.", after: "Back in the WAC days, nobody would've beaten me. Probably." } },
    ],
  };
  MAPS.factory2 = {
    name: "Utensils Minus Factory", outdoor: false, music: "terribleBase", legend: FACTORY_LEGEND,
    rows: [
      " AAAZAAAPAAAZAAAA ",
      " aaaaaaaaaaaaaaaa ",
      " MMMM.......MMMMM ",
      " ................ ",
      " CC_CCss.ssCC_CCC ",
      " ................ ",
      " ___..........___ ",
      " ___..CC.CC...___ ",
      " ................ ",
      " ....s......s.... ",
      " ................ ",
      " .D............U. ",
    ],
    warps: [{ x: 15, y: 11, to: "factory1", tx: 17, ty: 2, dir: "left", sfx: "stairs" }],
    wild: FACTORY_WILD,
    items: [{ x: 1, y: 6, item: "largetea" }],
    npcs: [
      { id: "f2_g1", x: 8, y: 6, look: LOOK.grunt, dir: "down", sight: 2, hide: "factoryDone", trainer: { id: "f2_g1", cls: "grunt", name: "", team: [["lagcoon", 13], ["spoonless", 13], ["wacklet", 14]], money: 280, intro: "You're not getting anywhere near our Admin!", lose: "Okay, you're getting near our Admin.", after: "Admin Toxi is right up there. Good luck. You'll need it. Or not, apparently." } },
      { id: "toxi", x: 8, y: 2, look: { style: "spiky", hair: "#88e858", shirt: "#3a1a4a", pants: "#2a1a30", pat: "logo", patC: "#88e858" }, dir: "down", name: "Admin Toxi", hide: "factoryDone", talk: adminToxi },
      { id: "manager", x: 2, y: 3, look: { style: "bald", hair: "#c8c8c8", shirt: "#f4f4f4", pants: "#4a4a56", acc: "round", pat: "tie", tieC: "#2a5ad8" }, dir: "right", show: "factoryDone", name: "Manager", talk: "Thanks again! Utensils Minus is back in business. The spoon business. Handle-free since day one." },
    ],
  };
  async function adminToxi(n) {
    await say("So you're the kid who's been beating my grunts. Cute.", "Admin Toxi");
    await say("We need every spoon in this factory for the boss's big plan. You wouldn't understand.", "Admin Toxi");
    await say("Team Terrible is going to bring back the good old days. Now get out of my factory!", "Admin Toxi");
    const r = await S.battle({ id: "admin_toxi1", cls: "admin", name: "Toxi", team: [["wacklet", 15], ["jokeslime", 15], ["lagcoon", 17]], money: 1020, items: ["largetea"], ai: 1,
      lose: "No way. NO WAY. This is so terrible.", win: "Ha! That's what you get. Terrible things happen to people who mess with Team Terrible." });
    if (r !== "win") return;
    await say("Fine! Keep your stupid spoons! They don't even have handles!", "Admin Toxi");
    await say("Team Terrible, we're leaving! ...BRB!", "Admin Toxi");
    M.sfx && M.sfx("run"); M.setFlag("factoryDone"); M.setFlag("tr:admin_toxi1");
    S.hide("toxi"); S.hide("f2_g1");
    const mg = S.spawn({ id: "manager_s", x: 1, y: 11, look: { style: "bald", hair: "#c8c8c8", shirt: "#f4f4f4", pants: "#4a4a56", acc: "round", pat: "tie", tieC: "#2a5ad8" }, dir: "up", name: "Manager" });
    await S.walk(mg, "uuuuuuu"); S.faceP(mg);
    await say("You did it! You chased Team Terrible out of the Utensils Minus factory! I'm the manager here.", "Manager");
    await say("We make Handle-less Spoons... but our Barber Shears do have handles. Please, take these!", "Manager");
    await S.give("shears");
    await say("They can cut down small trees. Try them on Route 1 or the woods, there are a few shrubs nobody's trimmed in years.", "Manager");
    await say("And this! A Ferry Pass to MCC Island. The ferry captain is our biggest customer. He has 400 spoons.", "Manager");
    await S.give("ferrypass");
    await say("Thank you, {p}. Utensils Minus will never forget this. Even though we forget handles.", "Manager");
  }

  /* ---------------- Gym 2: the Aquarium Gym on Lake Michigan (Mantatuber, Water) ---------------- */
  MAPS.gym2 = {
    name: "Aquarium Gym", outdoor: false, music: "gymBuilding",
    legend: {
      " ": VOID, A: wall("q_wT"), a: wall("q_wB"), T: wall("q_tank", "A tank full of fish. One of them is staring at you."), ".": floor("q_floor"),
      "~": { t: (x, y) => ((x * 7 + y * 5) % 6 === 0 ? "q_waterF" : "q_water"), solid: 1, say: "A huge tank under a glass floor. Fish swim right under your feet." }, d: wall("q_deep", "A deep tank. Something big glides by. A manta ray?"), X: floor("q_mat"),
      S: wall("q_statue", () => "AQUARIUM GYM. Leader: Mantatuber. Winning trainers: " + ((M.G.badges || []).includes(1) ? M.G.name : "(nobody yet!)")),
    },
    rows: [
      " ATATATATATATA ",
      " aaTaaaaaaaTaa ",
      " ~~~~.....~~~~ ",
      " ~~~d.....~~~~ ",
      " ~~~~~~~~.~~~~ ",
      " ~~~~~.......~ ",
      " ~~~.~..~~~~.~ ",
      " ~.....~~~d~.~ ",
      " ~.~~~~~~~~~.~ ",
      " ~.~d~~~~~~~.~ ",
      " ..~~~~~~~~~~~ ",
      " ~......~~~~~~ ",
      " ~~~~~~.~~~~~~ ",
      " .S.d.....d.S. ",
      " ......X...... ",
    ],
    warps: [{ x: 7, y: 14, to: "illinois", tx: 6, ty: 10, dir: "down" }],
    items: [{ x: 12, y: 9, item: "largetea" }],
    npcs: [
      { id: "g2_guide", x: 9, y: 13, look: { style: "short", hair: "#3a2a1a", shirt: "#3a8ae8", pants: "#3a3a48", acc: "headset" }, dir: "left", talk: ["Mantatuber uses Water types! Grass and Electric moves work great here.", "Also, the floor is glass. Don't jump. Please don't jump."] },
      { id: "g2_t1", x: 4, y: 6, look: { style: "long", hair: "#e8c060", shirt: "#3a8ae8", pants: "#3a8ae8" }, dir: "down", sight: 1, trainer: { id: "g2_t1", cls: "swimmer", name: "Ana", team: [["lakelet", 15], ["teaturtle", 16]], money: 256, intro: "I swim in Lake Michigan every morning. It's freezing. I love it.", lose: "Brr. That loss was colder than the lake.", after: "Teaturtle's shell is full of iced tea. BaconBrother asked to borrow it once." } },
      { id: "g2_t2", x: 1, y: 10, look: LOOK.hiker, dir: "right", sight: 1, trainer: { id: "g2_t2", cls: "fisher", name: "Gale", team: [["lakelet", 14], ["lakelet", 14], ["lakelet", 14]], money: 224, intro: "I've caught a hundred Lakelets! They all just flop around!", lose: "They flopped. Like always.", after: "Lakelets flop and flop... but I heard if you train one long enough, something amazing happens." } },
      { id: "g2_t3", x: 7, y: 6, look: { style: "short", hair: "#2a2a2a", shirt: "#f4f4f4", pants: "#3a5a8a", acc: "round" }, dir: "left", sight: 1, trainer: { id: "g2_t3", cls: "scientist", name: "Mae", team: [["octocall", 17]], money: 340, intro: "My Octocall is in eight calls right now. It can still beat you!", lose: "It wasn't paying attention. It never pays attention.", after: "Octocall is in eight calls at once. Seven of them are BAC." } },
      { id: "mantatuber", x: 7, y: 2, look: { style: "short", hair: "#2a2a2a", shirt: "#2a2a34", pants: "#2a2a34", acc: "headset", pat: "logo", patC: "#68c8f8" }, dir: "down", name: "Mantatuber", talk: mantaGym },
    ],
  };
  async function mantaGym() {
    if ((M.G.badges || []).includes(1)) { await say("The Lake Badge suits you. Takes ones to knows ones, right? The ferry to MCC Island is waiting!", "Mantatuber"); return; }
    await say("Welcome to the Aquarium Gym! I'm Mantatuber. I stream from right here, on top of the biggest tank in Illinois.", "Mantatuber");
    await say("My BACemon glide through the water like they own it. Takes ones to knows ones! Let's see what you've got.", "Mantatuber");
    const r = await S.battle({ id: "leader2", cls: "leader", name: "Mantatuber", portrait: "mantatuber", team: [["lakelet", 18], ["teaturtle", 19], ["mantide", 21, ["waterpulse", "wingattack", "supersonic", "bubblebeam"]]], money: 2100, items: ["largetea", "largetea"], ai: 2,
      lose: "Whoa. You really know your stuff.", win: "Ha! The lake wins again. Train up and come back!" });
    if (r !== "win") return;
    M.setFlag("tr:leader2");
    await say("That was awesome! Chat is going wild. You earned this.", "Mantatuber");
    await badge(1, "Mantatuber");
    await say("The Lake Badge! And here, take Disc 33 too.", "Mantatuber");
    await S.give("disc33");
    await say("Disc 33 is Water Pulse. It can confuse the target, too!", "Mantatuber");
    await say("With the Lake Badge, the ferry captain will take you to MCC Island. That's where the big games are. Go show them what you've got!", "Mantatuber");
  }

  /* ---------------- fishing (the Fishing Rod from MCC Island) ---------------- */
  M.keyItems.fish = async function () {
    const m = M.curMap(), [dx, dy] = M.DIRS[M.P.dir], L = M.infoAt(m, M.P.x + dx, M.P.y + dy);
    if (!L || !L.water) { await say("There's no water in front of you to fish in."); return; }
    M.queue(async () => {
      await say("{p} cast the Fishing Rod!");
      await M.wait(40 + Math.floor(Math.random() * 70));
      const table = m.def.wild && (m.def.wild.fish || m.def.wild.water);
      if (!table || Math.random() < 0.3) { M.vo && M.vo("nothing", { chance: 0.4, cool: 120 }); await say("Not even a nibble..."); return; }
      await say("Oh! A bite!");
      const pick = M.pickWild(table); if (pick) await S.wild(pick.id, pick.lv, { bg: "water", random: true });
    });
    return "close";
  };

  /* ---------------- the ferry between Illinois and MCC Island ---------------- */
  M.ferryTo = async function () {
    if ((M.G.badges || []).includes(2)) {
      await say("The ferry goes to MCC Island and Home 2. Where to?");
      const c = await M.menu(["MCC Island", "Home 2", "Stay here"]);
      if (c === 0) await ferryRide("mcc"); else if (c === 1) await ferryRide("home2"); else await S.walkP("d");
      return;
    }
    if (!(await M.yesno("All aboard for MCC Island! Ready to go?"))) { await S.walkP("d"); return; }
    M.sfx && M.sfx("door"); await M.fade(true, 20);
    await say("The ferry sets off across the lake...");
    await say("HONK! HONK! ...The captain just likes honking.");
    await M.enter("mcc", 15, 20, "up");
  };

  /* ---------------- MCC Island: where a lot of BAC met ---------------- */
  const MCC_LEGEND = {
    ".": { t: "x_grass" }, ":": { t: "sand" }, "~": { t: "water", water: 1, enc: "water" }, D: { t: "dock" }, P: { t: "x_plaza" }, "=": { t: "x_bricks" },
    Y: { t: "x_palmG", solid: 1, say: "A palm tree. On MCC Island, even the trees are competitive." }, f: { t: "x_flowers" },
  };
  MAPS.mcc = {
    name: "MCC Island", town: 1, music: "mccIsland", legend: MCC_LEGEND, border: "water",
    rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~::::::::::::::::::::::::::::~",
      "~:Y........................Y:~",
      "~:........Y........Y........:~",
      "~:..........................:~",
      "~:..........................:~",
      "~:.f..=====...............f.:~",
      "~:....=====...PP......f.....:~",
      "~:........PPPPPPPPPP........:~",
      "~:........PPPPPPPPPP........:~",
      "~:Y....f..PPPPPPPPPP.......Y:~",
      "~:........PPPPPPPPPP........:~",
      "~:........PPPPPPPPPP==......:~",
      "~:...=====PPPPPPPPPP=.......:~",
      "~:........PPPPPPPPPP=.......:~",
      "~:........PPPPPPPPPP=.......:~",
      "~:........PPPPPPPPPP........:~",
      "~:.....f..PPPPPPPPPP==......:~",
      "~:............PP............:~",
      "~:...Y...f..Y.PP.Y..f...Y...:~",
      "~:Y...........==...........Y:~",
      "~DDD::::::::::==:::::::::::::~",
      "~~~~~~~~~~~~~~DD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DD~~~~~~~~~~~~~~",
    ],
    blds: [
      { x: 11, y: 2, w: 8, h: 5, kind: "mccarena", door: 4, to: "gym3", tx: 8, ty: 14 },
      { x: 5, y: 2, w: 5, h: 4, kind: "villa", door: 2, to: "mcc_villa", tx: 4, ty: 6 },
      { x: 3, y: 8, w: 3, h: 3, kind: "mccportal", door: 1, color: A_MCC("purple"), label: "SKY", to: "skybattle", tx: 2, ty: 15 },
      { x: 3, y: 14, w: 3, h: 3, kind: "mccportal", door: 1, color: A_MCC("lime"), label: "HOLE", to: "holewall", tx: 9, ty: 14 },
      { x: 22, y: 8, w: 5, h: 4, kind: "exchange", door: 2, to: "mcc_mart", tx: 5, ty: 7 },
      { x: 22, y: 13, w: 5, h: 4, kind: "bacenter", door: 2, to: "mcc_center", tx: 7, ty: 8 },
      { x: 14, y: 11, w: 2, h: 2, kind: "mccsign", say: ["MCC ISLAND. Battle Box, Sky Battle, Hole in the Wall, Parkour Warrior, and a lot of fishing.", "A plaque: \"Where a lot of BAC met for the first time.\""] },
      { x: 16, y: 22, w: 5, h: 3, kind: "ferry", say: "The ferry back to Illinois. It honks at seagulls." },
    ],
    signs: [],
    triggers: [
      { x: 14, y: 22, w: 2, h: 1, run: async () => {
        if (await M.yesno("Take the ferry back to Illinois?")) { await M.fade(true, 20); await say("HONK! The ferry heads back across the lake..."); await M.enter("illinois", 22, 6, "down"); }
        else await S.walkP("u");
      } },
      { x: 14, y: 17, w: 2, h: 1, flag: "rival3Done", when: () => !(M.G.badges || []).includes(2), run: rival3 },
    ],
    wild: { water: { lv: [18, 24], mons: [["lakelet", 40], ["mantide", 20], ["teaturtle", 20], ["octocall", 10], ["pingwing", 10]] }, fish: { lv: [15, 25], mons: [["lakelet", 60], ["mantide", 15], ["octocall", 15], ["teaturtle", 10]] } },
    hidden: [{ x: 27, y: 1, item: "ultracall" }, { x: 2, y: 19, item: "largetea" }],
    npcs: [
      { id: "mcc_fisher", x: 3, y: 20, look: { style: "cap", hat: "#28b4b4", shirt: "#f08a24", pants: "#3a4a6a", hair: "#5a3a1a" }, dir: "left", talk: async () => {
        if (!M.has("rod")) { await say("MCC Island added fishing! Everybody's doing it now. Here, take a rod. I have, like, forty."); await S.give("rod"); await say("Face any water and use the Fishing Rod from your bag. Lakelets bite the most. They bite everything."); }
        else await say("Caught anything good? I caught a Lakelet. Then another Lakelet. Then forty more Lakelets.");
      } },
      { id: "mcc_bb", x: 13, y: 7, look: { style: "short", hair: "#2a2a2a", shirt: "#e83a3a", pants: "#2a2a34", acc: "headset" }, dir: "down", talk: ["Battle Box is the best game on the island. Four teams, one arena, a kit and a dream.", "Blocks runs the Arena. The MCCI streamer of all time, they call him."] },
      { id: "mcc_sky", x: 6, y: 11, look: { style: "long", hair: "#f8d030", shirt: "#8a4ad8", pants: "#3a3a48" }, dir: "left", talk: "Sky Battle! You fight on floating islands while the border shrinks. Don't look down. Seriously, don't." },
      { id: "mcc_hole", x: 6, y: 17, look: LOOK.kid, dir: "left", talk: "Hole in the Wall is a giant slime wall that comes at you. You have to fit through the hole. I'm too tall now. I'm nine." },
      { id: "mcc_meet", x: 18, y: 14, look: LOOK.girl, move: "wander", range: 2, talk: "A lot of BAC met right here on MCC Island. Some met on BeagleSMP first, then StumSMP, then here. It's like a family tree, but with more swords." },
      { id: "mcc_tgttos", x: 11, y: 16, look: LOOK.man, dir: "right", talk: "To Get To The Other Side! That's what TGTTOS means. I asked a chicken once. It didn't answer." },
      { id: "mcc_raver", x: 20, y: 19, look: LOOK.raver, dir: "down", talk: ["Rawr. I'm a Raver. We all wear shark onesies now. For a whole month.", "My username is Raver-something. Everyone's is. Come find the rest of us in Home 2."] },
      { id: "mcc_gull", x: 25, y: 3, sprite: "pigeon", move: "wander", range: 2, talk: "A seagull. It's wearing a tiny crown. Somebody put it there." },
    ],
  };
  function A_MCC(c) { return ART.MCC ? ART.MCC[c] : "#f08a24"; }
  async function rival3() {
    M.music && M.music("rival");
    const bg = S.spawn({ id: "bagel3", x: M.P.x, y: 13, look: LOOK.bagel, dir: "down", name: "Bagel" });
    await S.emote(bg); await S.walk(bg, "dd");
    S.faceP(bg);
    await say("{p}! You made it to MCC Island! I've been practicing Battle Box all morning.", "Bagel");
    await say("I'm basically the second-best MCCI player of all time now. Want to see?", "Bagel");
    const evo = { bacorn: "saplink", sizzlet: "sizzlehog", ravepup: "raverfin" }[M.G.rival] || "sizzlehog";
    const r = await S.battle({ id: "rival3", cls: "rival", name: "Bagel", portrait: "bagel", team: [["hootcall", 21], ["bagelet", 20], [evo, 23]], money: 1150, music: "rival",
      lose: "Okay, so maybe third-best. Fourth, tops.", win: "Bagel approved! Battle Box practice pays off!" });
    if (r !== "win") { S.remove(bg); return; }   // you lost: you blacked out to the Center (like any trainer battle), and Bagel is back here for a rematch
    M.setFlag("rival3Done");
    await say(r === "win" ? "You're really good at this. Like, suspiciously good." : "GG! Go get that Crown Badge. Blocks is tough.", "Bagel");
    await say("Oh! I made something. A Bagel Detector! It beeps when something's hidden nearby. Mostly it finds bagels.", "Bagel");
    await S.give("detector");
    await say("I made two. Mine keeps finding the same bagel. Smell ya in the call!", "Bagel");
    await S.walk(bg, "uu"); S.remove(bg);
    if (!(M.nuzOn && M.nuzOn())) S.heal();   // (a Nuzlocke run: no free heal after a rival battle, so it carries over)
  }
  center("mcc_center", "MCC Island", ["mcc", 24, 17], { npcs: [
    { id: "mccc1", x: 11, y: 5, look: LOOK.gamer, move: "wander", range: 1, talk: "I got knocked out of Battle Box in the first ten seconds. I'm just here to rejoin. Emotionally." },
  ] });
  MAPS.mcc_mart = {
    name: "Island Exchange", outdoor: false, music: "mart",
    legend: Object.assign({}, BODEGA_LEGEND, { ".": floor("x_plaza"), A: wall("h_wT"), a: wall("h_wB"), D: wall("b_board", ["The Island Exchange! Trade your coins for stuff.", "A note: \"No refunds on cosmetics. Or anything.\""]), O: wall("b_lotto", "A poster: \"New crown cosmetic! 9,999 coins.\" Nobody can afford it.") }),
    rows: [" DOAACCCCAA ", " aaaaccccaa ", " ...m...... ", " yRk....... ", " ....mm.mm. ", " .......... ", " ....mm.mm. ", " .......... ", " ....X..... "],
    warps: [{ x: 5, y: 8, to: "mcc", tx: 24, ty: 12, dir: "down" }],
    npcs: [
      { id: "mccm_clerk", x: 2, y: 2, look: { style: "cap", hat: "#28b4b4", shirt: "#f08a24", pants: "#3a3a48", hair: "#2a1a10" }, still: true, dir: "down", talk: async () => { await say("Welcome in to the Island Exchange! Coins in, stuff out."); await M.shop(["callball", "greatcall", "ultracall", "largetea", "sweettea", "antidote", "aloe", "alarmclock", "handwarmer", "musclerub", "rejoin", "superdnd", "leavecall"]); } },
      { id: "mccm1", x: 7, y: 5, look: LOOK.man, move: "wander", range: 1, talk: "I spent all my coins on a hat. It's a really good hat, though." },
    ],
  };
  apt("mcc_villa", "Streamer Villa", ["mcc", 7, 6], [
    { id: "mv1", x: 5, y: 3, look: { style: "short", hair: "#2a1a10", shirt: "#6a4ad8", pants: "#2a2a34", acc: "headset" }, dir: "down", talk: ["Shh, I'm live! ...Okay, chat says hi.", "Chat also says Blocks is the MCCI streamer of all time. Chat is right."] },
    { id: "mv2", x: 2, y: 5, look: LOOK.girl, dir: "right", talk: "I clip every Blocks stream. My favorite is the one where he won Battle Box with just a fishing rod." },
  ], { rows: [" ANAPAANA ", " FnKKaQna ", " ...Dd..B ", " ..v....b ", " ....rr.. ", " ..Ccrr.. ", " ........ ", " ...X.... "],
    legend: { A: wall("y_wT"), a: wall("y_wB"), N: wall("y_winT1", "The window looks out at the ocean. And the Arena."), n: wall("y_winB1", "The window looks out at the ocean. And the Arena."), P: wall("y_poster", "A poster: \"BLOCKS: THE MCCI STREAMER OF ALL TIME.\" It's signed."), ".": floor("y_wood"), X: floor("y_mat"), F: wall("y_fridge", "The fridge is full of energy drinks. All the same flavor."), K: wall("y_kitchen", "A kitchen nobody uses. There's a pizza box from Illinois."), Q: wall("y_shelf", "Trophies! Battle Box, Sky Battle, Parkour Warrior... and one for \"Most Chat Messages.\""), D: wall("y_desk1", ["A streaming setup with three monitors.", "One screen says LIVE. Another just says \"is that ironman?\" in chat."]), d: wall("y_desk2", "A big microphone and a stack of energy drinks."), v: wall("y_tv", "The TV is playing an old Battle Box match. The crowd goes wild."), C: wall("y_couch1", COUCH), c: wall("y_couch2", COUCH), B: wall("y_bedT1", "A bed shaped like a race car. It's somebody's whole personality."), b: wall("y_bedB1", "A bed shaped like a race car.") } });

  /* ---------------- Sky Battle: floating islands ---------------- */
  MAPS.skybattle = {
    name: "Sky Battle", outdoor: false, music: "route1",
    legend: { " ": { t: "x_void", solid: 1, gap: 1 }, ".": { t: "x_grass" }, '"': { t: "tall", enc: "grass" }, "=": { t: (x, y) => ["x_plat", "x_platT", "x_platP", "x_platY"][(x + y) % 4] }, Y: { t: "x_palmG", solid: 1 }, X: { t: "x_check" }, S: { t: "sign", solid: 1, sign: 1 } },
    rows: [
      '                        ',
      ' .....   ......   ..... ',
      ' .""".   ."""".   ..Y.. ',
      ' .""".   ."""".== ..... ',
      ' .....   ......   ..... ',
      '   =       =        =   ',
      '   =       =            ',
      '  ....   .....    ..... ',
      '  ."".== .""..=== ..... ',
      '  ....   .....    ...Y. ',
      '   =              ..... ',
      '   =                =   ',
      ' .....            ......',
      ' .""..            ..""".',
      ' .S...            ......',
      ' .X...                  ',
    ],
    warps: [{ x: 2, y: 15, to: "mcc", tx: 4, ty: 11, dir: "down" }],
    signs: [{ x: 2, y: 14, text: "SKY BATTLE\nThe border is shrinking! (It's not. It's a sign.)" }],
    wild: { grass: { lv: [18, 22], mons: [["pingwing", 25], ["hootcall", 25], ["coocall", 20], ["crownling", 10], ["parkourat", 20]] } },
    items: [{ x: 21, y: 2, item: "ultracall" }, { x: 23, y: 13, item: "rejoin" }, { x: 12, y: 1, item: "sweettea" }],
    npcs: [
      { id: "sb_t1", x: 5, y: 7, look: LOOK.gamer, dir: "left", sight: 3, trainer: { id: "sb_t1", cls: "gamer", name: "Ari", team: [["pingwing", 20], ["coocall", 19]], money: 400, intro: "Welcome to Sky Battle! First one to fall off loses!", lose: "I fell off. Metaphorically.", after: "In the real Sky Battle, the border shrinks every minute. Here it just stays. It's nicer." } },
      { id: "sb_t2", x: 12, y: 8, look: LOOK.girl, dir: "left", sight: 3, trainer: { id: "sb_t2", cls: "ace", name: "Rina", team: [["parkourat", 21], ["crownling", 21]], money: 600, intro: "I bridged all the way here. With blocks I found. Battle me!", lose: "My bridge has fallen. GG.", after: "Always bring extra blocks in Sky Battle. Always." } },
      { id: "sb_t3", x: 21, y: 8, look: { style: "short", hair: "#2a2a2a", shirt: "#e84848", pants: "#2a2a34", acc: "headset" }, dir: "left", sight: 3, trainer: { id: "sb_t3", cls: "streamer", name: "Vic", team: [["hootcall", 22], ["voltabby", 22]], money: 660, intro: "Chat, watch this. I'm going to beat this kid in one turn.", lose: "Chat, don't clip that.", after: "Chat clipped that." } },
    ],
  };

  /* ---------------- Hole in the Wall: dodge the slime walls ---------------- */
  MAPS.holewall = {
    name: "Hole in the Wall", outdoor: false, music: "route1",
    legend: { " ": VOID, ".": floor("x_arena"), e: { t: "x_arenaE", enc: "cave" }, w: { t: "x_slime", solid: 1, say: "A wall of slime. It wobbles. There's a hole in it somewhere, probably." }, A: wall("x_woolY"), a: wall("x_woolG"), X: floor("x_check") },
    rows: [
      " AAAAAAAAAAAAAAAAAA ",
      " aaaaaaaaaaaaaaaaaa ",
      " ....w....w...e.... ",
      " .ee.w.ww.w.www.ww. ",
      " .ee...w..w...e.... ",
      " wwwww.w.wwwww.wwww ",
      " ....e.w......e.... ",
      " .ww.www.wwwww.ww.w ",
      " ....e...w..ee..w.. ",
      " wwwwwww.w.wwww.w.w ",
      " ..ee....w....e.... ",
      " .wwwwwww.wwwwwwww. ",
      " ......ee.......ee. ",
      " .wwwwwww.wwwwwwww. ",
      " ........X......... ",
    ],
    warps: [{ x: 9, y: 14, to: "mcc", tx: 4, ty: 17, dir: "down" }],
    wild: { cave: { lv: [19, 23], rate: 10, mons: [["jokeslime", 35], ["wacklet", 25], ["slimewall", 10], ["kitbox", 15], ["parkourat", 15]] } },
    items: [{ x: 2, y: 2, item: "ultracall" }, { x: 18, y: 2, item: "pickaxe" }],
    npcs: [
      { id: "hw_t1", x: 13, y: 8, look: LOOK.kid, dir: "left", sight: 3, trainer: { id: "hw_t1", cls: "kid", name: "Pip", team: [["jokeslime", 21], ["wacklet", 21]], money: 340, intro: "The walls! They're coming! ...No they're not, they're just slime. Battle!", lose: "I didn't fit through the hole.", after: "Somebody left a Pickaxe way up in the corner. I can't reach it. The slime's in the way." } },
      { id: "hw_t2", x: 4, y: 12, look: { style: "cap", hat: "#7ad83a", shirt: "#3a3a48", pants: "#3a3a48", hair: "#2a2020" }, dir: "right", sight: 3, trainer: { id: "hw_t2", cls: "gamer", name: "Lex", team: [["kitbox", 22], ["spoonless", 21]], money: 440, intro: "I've played Hole in the Wall a thousand times. I've fit through the hole twice.", lose: "Didn't fit. Again.", after: "Pro tip: crouch. It doesn't help, but it feels like it does." } },
    ],
  };

  /* ---------------- Gym 3: the MCC Arena (Parkour Warrior + Battle Box, Blocks, Fighting) ---------------- */
  MAPS.gym3 = {
    name: "MCC Arena", outdoor: false, music: "gymBuilding",
    legend: {
      " ": VOID, _: { t: "x_void", solid: 1, gap: 1, say: "It's a long way down. Jump across the gaps!" }, ".": { t: (x, y) => ["x_plat", "x_platT", "x_platP", "x_platY"][(x + y * 2) % 4] }, c: floor("x_check", "A checkpoint! In Parkour Warrior, these save your progress. Here, they're just nice."),
      p: floor("x_plaza"), X: floor("q_mat"), A: wall("x_bricks"), a: wall("x_woolY"), B: wall("x_woolB"), R: wall("x_woolR"),
      w: wall("x_arena"), r: wall("x_woolR", "A red team wall. Battle Box is four teams in one arena."), b: wall("x_woolB", "A blue team wall."), k: wall("x_kit", "A kit stand: a sword, a bow and some armor. Battle Box kits."),
      S: wall("statue", () => "MCC ARENA. Leader: Blocks, the MCCI streamer of all time. Winning trainers: " + ((M.G.badges || []).includes(2) ? M.G.name : "(nobody yet!)")),
    },
    rows: [
      " ARBAABAAAABAABRA ",
      " aaaaaaaaaaaaaaaa ",
      " ___rk......kb___ ",
      " ___r........b___ ",
      " ___r........b___ ",
      " ___rwww...wwb___ ",
      " _______...._.c._ ",
      " ________________ ",
      " _...___c...._.._ ",
      " _..._________.._ ",
      " _______._____.._ ",
      " _...._..._______ ",
      " ________________ ",
      " _.c.____________ ",
      " pSpppppppppppSpp ",
      " pppppppXpppppppp ",
    ],
    warps: [{ x: 8, y: 15, to: "mcc", tx: 15, ty: 7, dir: "down" }],
    items: [{ x: 2, y: 8, item: "superdnd" }],
    npcs: [
      { id: "g3_guide", x: 11, y: 14, look: { style: "short", hair: "#3a2a1a", shirt: "#f08a24", pants: "#3a3a48", acc: "headset" }, dir: "left", talk: ["Welcome to the MCC Arena! First, Parkour Warrior: jump across the gaps to reach the top.", "Then Battle Box with Blocks! He uses Fighting types. Flying and Psychic moves hit them hard."] },
      { id: "g3_t1", x: 9, y: 11, look: LOOK.gamer, dir: "left", sight: 2, trainer: { id: "g3_t1", cls: "gamer", name: "Jo", team: [["parkourat", 21], ["kitbox", 21]], money: 420, intro: "Nice jump! Now try jumping over THIS!", lose: "You cleared me like a checkpoint.", after: "Parkour Warrior has three courses. This is the easy one. Don't tell Blocks I said that." } },
      { id: "g3_t2", x: 15, y: 8, look: { style: "long", hair: "#f8d030", shirt: "#3a6ae8", pants: "#3a3a48" }, dir: "left", sight: 1, trainer: { id: "g3_t2", cls: "ace", name: "Kit", team: [["kitbox", 22], ["parkourat", 22]], money: 528, intro: "Blue team, ready! Wait, I'm the only one on blue team.", lose: "Blue team has been eliminated.", after: "Blocks always picks the sword kit. Always." } },
      { id: "g3_t3", x: 9, y: 6, look: { style: "short", hair: "#2a2a2a", shirt: "#e83a3a", pants: "#2a2a34" }, dir: "right", sight: 2, trainer: { id: "g3_t3", cls: "pvper", name: "Rook", team: [["freerunner", 23]], money: 552, intro: "Red team! Last one standing before Blocks. Let's go!", lose: "Red team has been eliminated.", after: "Go get him. The crown's right there." } },
      { id: "blocks", x: 8, y: 3, look: LOOK.blocks, dir: "down", name: "Blocks", talk: blocksGym },
    ],
  };
  async function blocksGym() {
    if ((M.G.badges || []).includes(2)) { await say("You wear the crown well. Well, the Crown Badge. Same thing. Come back for a rematch on stream sometime!", "Blocks"); return; }
    await say("Hey hey! Welcome to Battle Box! I'm Blocks. You might know me as the MCCI streamer of all time.", "Blocks");
    await say("Chat's watching, so let's make this a good one. Pick your kit... oh wait, you already did. Let's go!", "Blocks");
    const r = await S.battle({ id: "leader3", cls: "leader", name: "Blocks", portrait: "blocks", team: [["parkourat", 24], ["kitbox", 25], ["freerunner", 27, ["parkour", "wingattack", "brickbreak", "quickattack"]]], money: 2700, items: ["sweettea", "sweettea"], ai: 2,
      lose: "GG! Chat, did you see that?! Clip it!", win: "That's a W for the streamer! Train up and come back!" });
    if (r !== "win") return;
    M.setFlag("tr:leader3");
    await say("Okay, okay. That was legit. Chat is spamming crowns right now.", "Blocks");
    await badge(2, "Blocks");
    await say("The Crown Badge! You took the crown. Here, take this Disc too.", "Blocks");
    await S.give("disc13");
    await say("Disc 13 is Brick Break. It smashes through Protect and screens. Very Battle Box.", "Blocks");
    await say("Word is the Ravers are hanging out at Home 2 right now. They're kind of a big deal. Check it out!", "Blocks");
  }
  /* ---------------- the ferry from MCC Island: Illinois, and Home 2 once you have the Crown Badge ---------------- */
  async function ferryRide(where) {
    M.sfx && M.sfx("door"); await M.fade(true, 20);
    if (where === "illinois") { await say("HONK! The ferry heads back across the lake..."); await M.enter("illinois", 22, 6, "down"); }
    else if (where === "mcc") { await say("HONK! The ferry heads back to MCC Island..."); await M.enter("mcc", 15, 20, "up"); }
    else {
      await say("HONK! The ferry heads out across the water to Home 2...");
      await M.enter("home2", 14, 21, "up");
      if (!M.flag("h2Arrive")) await h2Arrive();
    }
  }
  M.ferryRide = ferryRide;
  async function mccFerry() {
    if (!(M.G.badges || []).includes(2)) {
      if (await M.yesno("Take the ferry back to Illinois?")) await ferryRide("illinois"); else await S.walkP("u");
      return;
    }
    await say("The ferry goes to Illinois and Home 2. Where to?");
    const c = await M.menu(["Illinois", "Home 2", "Stay here"]);
    if (c === 0) await ferryRide("illinois"); else if (c === 1) await ferryRide("home2"); else await S.walkP("u");
  }
  MAPS.mcc.triggers[0].run = mccFerry;

  /* ---------------- Home 2: the hotel from the 2nd meetup, in a power outage ---------------- */
  const POWER = () => M.flag("power4");
  Object.assign(LOOK, {
    timer: { style: "short", hair: "#3a2a1a", shirt: "#ffc857", pants: "#2a2a34", acc: "flatcap", accC: "#2a2a34", pat: "buttons" },
    intell: { style: "short", hair: "#e8c060", shirt: "#b07cd8", pants: "#2a2a34", acc: "tophat", accC: "#2a2a34", pat: "vest" },
    h2desk: { style: "bun", hair: "#3a2a1a", shirt: "#2e6a3a", pants: "#2a2a34", pat: "logo", patC: "#9ad83a" },
    h2staff: { style: "short", hair: "#2a1a10", shirt: "#2e6a3a", pants: "#2a2a34", pat: "logo", patC: "#9ad83a" },
    bellhop: { style: "cap", hat: "#c83a3a", shirt: "#c83a3a", pants: "#2a2a34", hair: "#3a2a1a", pat: "buttons" },
    crew: { style: "cap", hat: "#2a2a34", shirt: "#2a2a34", pants: "#2a2a34", hair: "#3a2a1a", acc: "headset" },
    lagg: { style: "spiky", hair: "#6ad8f8", shirt: "#3a1a4a", pants: "#2a1a30", acc: "glasses", pat: "logo", patC: "#6ad8f8" },
    samuel: { style: "bald", hair: "#e8e8e8", shirt: "#2a2a34", pants: "#2a2a34", pat: "buttons" },
    finley: { style: "short", hair: "#e8a060", shirt: "#ff8a5c", pants: "#3a3a48" },
    slimy: { style: "spiky", hair: "#7ad83a", shirt: "#4aa848", pants: "#2a3a2a", acc: "bow", accC: "#e83a3a" },
  });
  if (typeof DATA !== "undefined" && DATA.CLASSES) Object.assign(DATA.CLASSES, { crew: "Film Crew", guest: "Hotel Guest", gymrat: "Gym Rat" });

  const H2_LEGEND = {
    "=": { t: "sidewalk" }, _: { t: "p_lot" }, "|": { t: "p_lotL" }, d: { t: "p_deck" },
    w: { t: "p_pool", solid: 1, say: () => POWER() ? "The pool! A sign says \"NO SHARKS.\" Somebody crossed out the NO." : "The pool is dark and still. The pump stopped when the power went out." },
    "^": { t: "p_edge", solid: 1, say: "The edge of the pool. No running. No diving. No sharks (crossed out)." },
    "-": { t: "p_lane", solid: 1, say: "A lane rope. The Ravers use it as the finish line for shark races." },
    h: { t: "p_hedge", solid: 1, say: "A neat hedge around the pool. Somebody trimmed a little shark fin into the top." },
    l: { t: "p_lounge", solid: 1, say: "A lounge chair in Home 2 green. Someone left a shark onesie hood on it." },
    u: { t: "p_umbrella", solid: 1, say: "A big striped umbrella. It's for shade. Sharks get sunburned too." },
    g: { t: "p_grill", solid: 1, say: () => POWER() ? "The grill is on! Someone's making cheeseburgers. They keep calling them Sonic cheeseburgers." : "A cold grill. The burgers will have to wait." },
    k: { t: "p_speaker", solid: 1, say: () => POWER() ? "The speaker is bumping! It's the same song on repeat. Nobody minds." : "A dead speaker. No power, no party." },
    i: { t: "lamp", solid: 1, say: () => POWER() ? "A street lamp. It's glowing again." : "A street lamp. It's out, like everything else." },
    b: { t: "bench", solid: 1, say: "A bench. Someone carved \"2ND MEETUP!!\" into it, and under that: \"is that ironman?\"" },
  };
  const CAR = ["A car from the meetup. There's a BAC sticker on the bumper.", "A car with a fuzzy steering wheel. And a lot of Pastrino wrappers.", "A minivan. Someone drew a shark fin in the dust on the window.", "A car with a \"My other car is a Harpy Express\" sticker."];
  MAPS.home2 = {
    name: "Home 2", town: 1, legend: H2_LEGEND,
    get music() { return POWER() ? "home2" : "sad"; },
    tint: () => (POWER() ? null : "rgba(8,12,44,0.52)"), border: (x, y) => (y > 20 ? "water" : "tree"),
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "T.......TT............ThkdddkT",
      "T......................hdddddT",
      "T......................hd^^^uT",
      "T......................hlwwwdT",
      "T......................hd---dT",
      "T......................hlwwwlT",
      "T......................hdwwwdT",
      "T.............=====....hddddgT",
      "T======================ddddddT",
      "Tb=======i============iddddddT",
      "T============================T",
      "TT.......|||||||||||||F\"\"\"\"\"\"T",
      "T........_____________F\"\"\"\"\"\"T",
      "T........_____________.\"\"\"\"\"\"T",
      "T........_____________.\"\"\"\"\"\"T",
      "T========|||||||||||||F\"\"\"\"\"\"T",
      "TTf.....T...S.........F\"\"\"\"\"\"T",
      "T..f..f....f.......f....f...TT",
      "T============================T",
      "T:::::::::::::DD:::::::::::::T",
      "~~~~~~~~~~~~~~DD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DD~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~DD~~~~~~~~~~~~~~",
    ],
    blds: [
      { x: 10, y: 1, w: 12, h: 7, kind: "home2hotel", door: 6, to: "h2_lobby", tx: 9, ty: 10, get dark() { return !POWER(); } },
      { x: 2, y: 2, w: 6, h: 7, kind: "clocktower", door: 3, to: "gym4", tx: 6, ty: 12, get dark() { return !POWER(); },
        lock: () => !POWER() && "The clock tower doors are electric. With the power out, they won't budge." },
      { x: 2, y: 12, w: 6, h: 4, kind: "station", door: 3, to: "home2", tx: 5, ty: 16,
        lock: () => "The Harpy Express station. It's locked. A sign: \"THE LAST VOYAGE. Ticket holders only.\"" },
      { x: 19, y: 8, w: 2, h: 1, kind: "home2sign", say: ["HOME 2. A hotel so nice they named a whole town after it.", "Well, nobody named it. Everyone just calls it Home 2."] },
      { x: 9, y: 12, w: 2, h: 1, kind: "car", color: "#e84848", say: CAR[0] }, { x: 12, y: 12, w: 2, h: 1, kind: "car", color: "#f4f4f4", say: CAR[1] },
      { x: 18, y: 12, w: 2, h: 1, kind: "car", color: "#3a6ae8", say: CAR[2] }, { x: 10, y: 16, w: 2, h: 1, kind: "car", color: "#5aa848", say: CAR[3] },
      { x: 18, y: 16, w: 2, h: 1, kind: "car", color: "#f8c830", say: "A yellow car. The license plate says GG WP." },
      { x: 16, y: 21, w: 5, h: 3, kind: "ferry", say: "The ferry to MCC Island and Illinois. It honks at the hotel. The hotel doesn't honk back." },
    ],
    signs: [{ x: 12, y: 17, text: "HOME 2 PARKING\nGuests and BACemon only. Sharks park by the pool." }],
    triggers: [
      { x: 14, y: 22, w: 2, h: 1, run: async () => {
        await say("The ferry goes to MCC Island and Illinois. Where to?");
        const c = await M.menu(["MCC Island", "Illinois", "Stay here"]);
        if (c === 0) await ferryRide("mcc"); else if (c === 1) await ferryRide("illinois"); else await S.walkP("u");
      } },
      { x: 23, y: 9, w: 1, h: 2, flag: "rival4Done", run: rival4 },
    ],
    wild: {
      grass: { lv: [24, 28], mons: [["bellhopper", 25], ["tickling", 20], ["bulbbrain", 20], ["bombacon", 15], ["staticat", 12], ["hootcall", 8]] },
      water: { lv: [24, 30], mons: [["lakelet", 40], ["teaturtle", 25], ["mantide", 20], ["spinwash", 5], ["octocall", 10]] },
      fish: { lv: [20, 30], mons: [["lakelet", 55], ["octocall", 20], ["mantide", 15], ["teaturtle", 10]] },
    },
    items: [{ x: 27, y: 22, item: "endlesstea" }, { x: 28, y: 17, item: "ultracall" }],
    hidden: [{ x: 22, y: 2, item: "superdnd" }, { x: 1, y: 20, item: "largetea" }],
    npcs: [
      { id: "h2_dock", x: 13, y: 20, look: LOOK.h2staff, dir: "right", talk: () => POWER()
        ? ["Welcome to Home 2! The power's back and the pool party's on. Best hotel stay of my life.", "Fun fact: everybody calls the whole town \"Home 2,\" but it's really just the hotel. And this dock. And me."]
        : ["Welcome to Home 2! Sorry about the dark. The power went out this morning.", "Right before it did, a bunch of people in purple marched into the hotel. They went straight for the staff lift."] },
      { id: "h2_iron", x: 6, y: 10, look: LOOK.tourist, move: "wander", range: 2, talk: async () => {
        await say("Is that Ironman? ...No. Is THAT Ironman?");
        await say("I've been asking everybody here. Nobody's Ironman yet. I'll find him. Somebody has to say yes eventually.");
      } },
      { id: "h2_kiq", x: 20, y: 18, look: { style: "cap", hat: "#3a8a4a", shirt: "#f8c830", pants: "#3a4a6a", hair: "#c89a50" }, dir: "down", talk: ["G'day! I came all the way from Australia for the meetup.", "My ping is upside down, but I made it. Vegemite toast in the lobby tomorrow, my treat."] },
      { id: "h2_ethan", x: 3, y: 18, look: LOOK.kid2, dir: "right", talk: () => POWER()
        ? "Power's back! My phone's charging. I can finally get back to watching shorts. I've only watched 900 today."
        : "I watched 400 shorts since the power went out. My phone's at 2%. Worth it." },
      { id: "h2_dido", x: 12, y: 11, look: { style: "short", hair: "#3a3a2a", shirt: "#5a6a3a", pants: "#4a5a3a", pat: "buttons" }, dir: "down", talk: async (n) => {
        await say("*salutes* Serving my country well. And this hotel's free breakfast.");
        await say("Dido. Dido dido. Dido dido dido.");
      } },
      { id: "h2_park", x: 16, y: 14, look: LOOK.man, move: "wander", range: 2, talk: "Everybody drove here for the second meetup. I've been circling for a parking spot for an hour. I'm on foot right now. I don't know where my car is." },
      { id: "h2_station", x: 7, y: 17, look: { style: "short", hair: "#3a2a1a", shirt: "#3a3a5a", pants: "#2a2a3a", acc: "flatcap", accC: "#3a3a5a", pat: "buttons" }, dir: "down", talk: ["The Harpy Express is coming back for one last voyage. Can you believe it?", "Tickets sold out in about a second. I'd give anything for one."] },
      { id: "h2_garden", x: 22, y: 14, look: LOOK.hiker, dir: "right", talk: () => POWER()
        ? "The hotel garden is full of BACemon. The Bulbbrains light up when they get an idea. You should see it at night."
        : "Since the outage, the Bulbbrains in the garden are the only lights in town. They've got a lot of ideas tonight." },
      { id: "h2_r1", x: 28, y: 9, look: LOOK.raver, dir: "left", talk: () => POWER() ? "The music's back! This is the best pool party since... ever!" : "No power, no music. No music, no party. No party... no Ravers." },
      { id: "h2_r2", x: 28, y: 5, look: LOOK.raver2, dir: "left", trainer: { id: "h2_raver", cls: "raver", name: "Rae", team: [["raverfin", 26], ["pingwing", 26]], money: 832, intro: "Rawr! Pool party's on hold, but sharks gotta battle!", lose: "Shark down. Shark down!", after: "My username is RaverRae now. For the whole month. It's the law." } },
      { id: "h2_mp", x: 24, y: 8, look: LOOK.raverMP, dir: "right", name: "RaverMP611", talk: raverMP },
      { id: "h2_r3", x: 26, y: 2, look: LOOK.raver, dir: "down", show: "power4", move: "turn", talk: "We're dancing! You don't need to know how. Nobody here knows how." },
      { id: "h2_bellbird", x: 15, y: 9, sprite: "bellhop", move: "wander", range: 2, name: "Bellhopper", talk: "A Bellhopper is waiting by the door with somebody's suitcase. It's been waiting since the power went out. It's very loyal." },
    ],
  };
  async function h2Arrive() {
    M.setFlag("h2Arrive");
    await say("...It's really dark here. Every window, every sign, every street lamp is off.");
    const d = S.npc("h2_dock");
    if (d) { S.faceP(d); await say("Welcome to Home 2! Sorry about the dark. The whole town lost power this morning.", "Dock Worker"); await say("A bunch of people in purple walked into the hotel, and then... click. Lights out.", "Dock Worker"); }
  }
  async function rival4() {
    M.music && M.music("rival");
    const bg = S.spawn({ id: "bagel4", x: 27, y: M.P.y, look: LOOK.bagelRaver, dir: "left", name: "Bagel" });
    await S.emote(bg); await S.walk(bg, "lll");
    S.faceP(bg);
    await say("{p}! It's me, Ravercracker!", "Bagel");
    await say("...Okay, it's still Bagel. But I'm a Raver now. We all wear shark onesies. For a whole month.", "Bagel");
    await say("We were going to have the biggest pool party ever, and then the power went out. Now we're just sharks standing around.", "Bagel");
    await say("Battle me! It's the only fun thing left to do in this whole town.", "Bagel");
    const evo = { bacorn: "saplink", sizzlet: "sizzlehog", ravepup: "raverfin" }[M.G.rival] || "sizzlehog";
    const r = await S.battle({ id: "rival4", cls: "rival", name: "Bagel", portrait: "bagel", team: [["hootcall", 27], ["bagelet", 27], ["staticat", 26], [evo, 29]], money: 1450, music: "rival",
      lose: "Sharks don't lose! ...This shark lost.", win: "Shark attack! Bagel approved!" });
    if (r !== "win") { S.remove(bg); return; }   // you lost: you blacked out to the Center (like any trainer battle), and Bagel is back here for a rematch
    M.setFlag("rival4Done");
    await say(r === "win" ? "Wow. You're good even in the dark." : "GG! I've been training in a onesie. It's harder than it looks.", "Bagel");
    await say("The people in purple went up to the roof of the hotel. You need the staff lift to get up there, though.", "Bagel");
    await say("If you can get the power back on, the Ravers will throw the best party ever. Smell ya in the call!", "Bagel");
    await S.walk(bg, "rrr"); S.remove(bg);
    if (!(M.nuzOn && M.nuzOn())) S.heal();   // (a Nuzlocke run: no free heal after a rival battle, so it carries over)
    M.music && M.music(MAPS.home2.music);
  }
  async function raverMP() {
    if (M.has("onesie")) { await say("You're one of us now. Swim with pride. And a fin.", "RaverMP611"); return; }
    if (!POWER()) {
      await say("I'm RaverMP611. I used to be BrandonMP... I mean, I've always been RaverMP611.", "RaverMP611");
      await say("We brought the speakers, the grill, the floaties... and then no power. The party's dead in the water.", "RaverMP611");
      return;
    }
    await say("THE MUSIC'S BACK! You did that? You saved the party!", "RaverMP611");
    await say("That makes you an honorary Raver. And every Raver needs one of these.", "RaverMP611");
    await S.give("onesie");
    await say("The Shark Onesie! Walk up to deep water and you can swim across it. Sharks gotta swim.", "RaverMP611");
    await say("There's a whole ocean out there. And a pond in Lobby Town, I've heard. Go be a shark.", "RaverMP611");
  }

  /* ---------------- inside the hotel ---------------- */
  const OASIS = "The Oasis: the Home 2 lobby. Big couches, bright green everything.";
  const H2_IN = {
    " ": VOID, A: wall("o_wT"), a: wall("o_wB"), X: floor("o_mat"), ".": floor("o_floor"), c: floor("o_carpet"),
    N: wall("o_window", () => POWER() ? "Sunshine! The parking lot is full of meetup cars." : "Outside, the whole town is dark."),
    s: wall("o_sign", ["HOME 2. A little sign under it: \"Pet friendly!\"", "Someone added: \"(BACemon count as pets.)\""]),
    E: wall("o_lift", () => POWER() ? "The guest lift. It works again! It's still slower than the stairs." : "The guest lift. OUT OF ORDER. The power's out."),
    L: floor("o_lift"), D: floor("o_door"), d: wall("o_door", "A door."),
    k: counter("o_desk"), B: counter("o_bell", "A front desk bell. *ding* ...The clerk is standing right there."),
    F: wall("o_fridge", "Home2 MKT: a fridge full of iced tea, frozen pizza and one lonely Baked Zebra Bread. Open 24/7."),
    m: wall("o_mkt", ["Home2 MKT shelves: snacks, toothbrushes and Call Balls.", "You pay at the front desk."]),
    t: wall("o_table", "The Inspired Table: free breakfast every morning. Someone's waffle has a single bite out of it."),
    C: wall("o_coffee", ["The coffee station. A sticky note: \"Out of vanilla lattes. Try the Vanilla Gorilla.\"", "It's very far away."]),
    O: wall("o_sofa", OASIS), P: wall("o_plant", "A plant in a white pot. It looks like it's had a long day."),
    p: { t: "h_pc", solid: 1, pc: 1 },
  };
  MAPS.h2_lobby = {
    name: "Home 2 Lobby", outdoor: false, music: "lobby", legend: H2_IN,
    rows: [
      " AANAAAAssAAAAANAA ",
      " aEaaaaaaaaaaLaaDa ",
      " p....k....k.....F ",
      " .....kkBkkk.....F ",
      " ................m ",
      " C...............m ",
      " C.t...P.ccccccc.. ",
      " ....t...cOOcOOc.. ",
      " ..t.....ccccccc.. ",
      " ........ccccccc.. ",
      " P...............P ",
      " ........X........ ",
    ],
    warps: [{ x: 9, y: 11, to: "home2", tx: 16, ty: 8, dir: "down" }, { x: 16, y: 1, to: "h2_spin", tx: 6, ty: 7, dir: "up" }],
    triggers: [{ x: 13, y: 1, run: () => h2Lift("h2_lobby") }],
    hidden: [{ x: 10, y: 7, item: "cheeseburger" }],
    npcs: [
      { id: "h2_desk", x: 7, y: 2, look: LOOK.h2desk, still: true, dir: "down", name: "Front Desk", talk: h2Heal },
      { id: "h2_mkt", x: 10, y: 2, look: LOOK.h2staff, still: true, dir: "down", name: "Home2 MKT", talk: async () => {
        await say(POWER() ? "Home2 MKT, open 24/7! What can I get you?" : "Home2 MKT is open 24/7. Even in a blackout. Especially in a blackout.", "Home2 MKT");
        await M.shop(["callball", "greatcall", "ultracall", "largetea", "sweettea", "cheeseburger", "antidote", "aloe", "alarmclock", "handwarmer", "musclerub", "rejoin", "superdnd", "maxdnd", "leavecall", "sesame", "hotsauce"]);
        if (!M.flag("h2Toppings")) { M.setFlag("h2Toppings"); await say("Oh, and we're the only place in the region with bagel toppings. Sesame Seeds and Hot Sauce. Bagelets go crazy for them.", "Home2 MKT"); }
      } },
      { id: "h2_g0", x: 13, y: 2, look: LOOK.grunt, dir: "down", sight: 2, hide: "h2lift", trainer: { id: "h2_g0", cls: "grunt", name: "", team: [["lagcoon", 25], ["bombacon", 25]], money: 500,
        intro: "Nobody uses the staff lift! Team Terrible's orders!", lose: "Ugh. Fine. Take the stupid lift.", onWin: async () => {
          await say("Here, take the Lift Key. I don't even know how to work it. I've been riding up and down for an hour.", "Terrible Grunt");
          await S.give("liftkey");
          await say("...BRB!", "Terrible Grunt");
          M.sfx && M.sfx("run"); M.setFlag("h2lift"); S.hide("h2_g0");
        } } },
      { id: "h2_l1", x: 3, y: 7, look: LOOK.woman, dir: "up", talk: "The Inspired Table has free breakfast. I've been here since 6 AM. It's 4 PM. I regret nothing." },
      { id: "h2_l2", x: 12, y: 8, look: LOOK.tourist2, dir: "up", talk: () => POWER() ? "Everybody's here for the second meetup. Tomorrow we're all going to Hersheypark! I'm so excited I can't sit still." : "We came for the second meetup and the power went out. Tomorrow's Hersheypark, at least. Hersheypark has power. Right?" },
      { id: "h2_l3", x: 2, y: 3, look: LOOK.suit, dir: "up", talk: ["The business center PC still works. It's on the backup generator.", "I'm using it to keep an eye on the BAC call. Still going strong."] },
      { id: "h2_l4", x: 15, y: 5, sprite: "bellhop", move: "wander", range: 2, name: "Bellhopper", talk: "A Bellhopper! It's carrying a suitcase in each wing. It doesn't know whose they are. It's not going to ask." },
    ],
  };
  async function h2Heal() {
    await say(POWER() ? "Welcome to Home 2! Want me to rest your BACemon? It's the Home 2 Guarantee." : "Welcome to Home 2! The power's out, but the Home 2 Guarantee still stands. Want me to rest your BACemon?", "Front Desk");
    if (!(await M.yesno(null))) { await say("No problem! We're here 24/7. Like the call.", "Front Desk"); return; }
    if (!POWER()) await say("Our rejoin machine runs on the backup generator. Just a second...", "Front Desk");
    M.music && M.music(null); M.sfx && M.sfx("heal"); await M.wait(110);
    S.heal(); M.G.heal = { map: "h2_lobby", x: 7, y: 4 };
    M.music && M.music("lobby");
    M.vo && M.vo("guarantee", { chance: 0.35, cool: 300 });
    await say("All rested! That's the Home 2 Guarantee. Enjoy your stay!", "Front Desk");
  }
  // the staff lift: floor 2 always, the roof once Team Terrible is gone
  async function h2Lift(from) {
    if (!M.has("liftkey")) { await say("The staff lift. It needs a Lift Key."); await S.walkP("d"); return; }
    await say("The staff lift runs on the backup generator. Which floor?");
    const floors = [["Lobby", "h2_lobby", 13, 2], ["Floor 2", "h2_floor2", 2, 2]].concat(POWER() ? [["Roof", "h2_roof", 2, 10]] : []);
    const c = await M.menu(floors.map(f => f[0]).concat(["Cancel"]));
    const f = floors[c];
    if (!f || f[1] === from) { await S.walkP("d"); return; }
    M.sfx && M.sfx("stairs");
    await M.enter(f[1], f[2], f[3], "down");
  }

  // Spin2 Cycle: the laundry room and the gym, in one room
  MAPS.h2_spin = {
    name: "Spin2 Cycle", outdoor: false, music: "lobby",
    legend: Object.assign({}, H2_IN, {
      s: wall("o_sign", "SPIN2 CYCLE: laundry and fitness, together at last. Wash your socks while you work out."),
      W: wall("o_washer", () => POWER() ? "A washing machine, spinning away. Someone's shark onesie is in there." : "A washing machine. It stopped mid-cycle when the power went out. Somebody's socks are stuck in there."),
      R: wall("o_tread", () => POWER() ? "A treadmill. It's running. Nobody's on it." : "A treadmill. With the power off, it's just a very short hallway."),
      Y: wall("o_bike", "An exercise bike. Somebody taped a sign to it: \"Pedal to charge your phone!\" It doesn't do that."),
    }),
    rows: [
      " AAAAAsAAAAA ",
      " aaaaaaaaaaa ",
      " WWWW...RRRR ",
      " ........... ",
      " ........... ",
      " W......Y.Y. ",
      " W.......... ",
      " ........... ",
      " .....X..... ",
    ],
    warps: [{ x: 6, y: 8, to: "h2_lobby", tx: 16, ty: 2, dir: "down" }],
    items: [{ x: 11, y: 7, item: "energydrink" }],
    hidden: [{ x: 3, y: 2, item: "rejoin" }],
    npcs: [
      { id: "h2_s1", x: 9, y: 4, look: { style: "short", hair: "#2a1a10", shirt: "#e83a3a", pants: "#2a2a34", acc: "headset" }, dir: "left", sight: 3, trainer: { id: "h2_s1", cls: "gymrat", name: "Hal", team: [["spinwash", 27]], money: 702,
        intro: "Leg day! Laundry day! Same day!", lose: "My socks are cleaner than my battling.", after: "Spinwash lives in here. It washes clothes AND works out. It's the most efficient BACemon alive." } },
      { id: "h2_s2", x: 3, y: 6, look: LOOK.granny, dir: "right", sight: 3, trainer: { id: "h2_s2", cls: "guest", name: "Dot", team: [["bellhopper", 25], ["tickling", 26]], money: 624,
        intro: "Young one! Have you seen a blue sock? About this big? Battle me while you think.", lose: "Oh, well done! Still no sock, though.", after: "My Tickling counts down to when the dryer's done. It's been counting since the outage." } },
    ],
  };

  // floor 2: suites, Team Terrible, and the stairs to the roof
  MAPS.h2_floor2 = {
    name: "Home 2 Floor 2", outdoor: false, music: "lobby", legend: Object.assign({}, H2_IN, {
      d: wall("o_door", (x) => ({
        4: ["Room 201. DO NOT DISTURB.", "From inside: \"...and THAT'S why the top 7 revival never happened.\" \"I really liked the top 7 revival.\""],
        8: ["Room 203. Someone inside keeps saying the same thing over and over:", "\"Donovan, I really like your 2013 MineCon cape.\""],
        10: "Room 204. It smells like Baked Zebra Bread in there. Nobody knows what that smells like. But this is it.",
        14: ["Room 206. Click click click click click. Click.", "Somebody in there is solving a Rubik's cube. Very, very fast."],
        16: ["Room 207. Muffled voices: \"Is that Ironman?\"", "\"No. That's the TV.\""],
      })[x] || "A locked room."),
      U: floor("stairsUp"),
    }),
    rows: [
      " AAAAAAAANANAAAAAAAA ",
      " aLadaDadadaDadadaUa ",
      " ccccccccccccccccccc ",
      " ccccccccccccccccccc ",
      " PcccccccccccccccccP ",
      " ................... ",
    ],
    warps: [{ x: 6, y: 1, to: "h2_suite202", tx: 5, ty: 6, dir: "up" }, { x: 12, y: 1, to: "h2_suite205", tx: 5, ty: 6, dir: "up" }, { x: 18, y: 1, to: "h2_roof", tx: 2, ty: 10, dir: "up", sfx: "stairs" }],
    triggers: [{ x: 2, y: 1, run: () => h2Lift("h2_floor2") }],
    items: [{ x: 19, y: 5, item: "rejoin" }],
    npcs: [
      { id: "h2_f1", x: 9, y: 3, look: LOOK.grunt, dir: "left", sight: 4, hide: "power4", trainer: { id: "h2_f1", cls: "grunt", name: "", team: [["wacklet", 26], ["lagcoon", 26]], money: 520,
        intro: "Hey! Guests aren't allowed on this floor! ...Wait, they are. Team Terrible isn't. Battle!", lose: "I'm checking out.", after: "Our Admin's on the roof with the big machine. Every light in Home 2 is plugged into it." } },
      { id: "h2_f2", x: 14, y: 4, look: LOOK.tourist2, dir: "up", sight: 2, trainer: { id: "h2_f2", cls: "guest", name: "Edith", team: [["bulbbrain", 26], ["tickling", 26]], money: 624,
        intro: "I came for the meetup and got stuck in a blackout. A battle would really help my mood.", lose: "Okay, that did help, actually.", after: "My Bulbbrain lights up whenever it has an idea. It's been my flashlight all day." } },
      { id: "h2_f3", x: 17, y: 2, look: LOOK.grunt, dir: "right", sight: 1, hide: "power4", trainer: { id: "h2_f3", cls: "grunt", name: "", team: [["bombacon", 26], ["spoonless", 25], ["lagcoon", 26]], money: 520,
        intro: "The roof is off limits! The boss needs every bit of power in this town!", lose: "The boss is gonna be so mad. Not at me. At you. Hopefully.", after: "Go ahead. Our Admin will flip the switch on you." } },
      { id: "h2_f4", x: 5, y: 4, look: LOOK.bellhop, dir: "right", talk: ["I'm the bellhop. With the lift out, I've carried every bag up these stairs by hand.", "Sixty-six bags. One thousand one hundred and eleven stairs. I counted."] },
    ],
  };
  // a Home 2 suite: every one has a kitchen
  const SUITE = {
    " ": VOID, A: wall("o_wT"), a: wall("o_wB"), N: wall("o_window", () => POWER() ? "A view of the pool. The Ravers are dancing." : "A view of the dark parking lot."),
    ".": floor("y_wood"), X: floor("o_mat"), K: wall("y_kitchen", "Every Home 2 suite has a full kitchen. This one has a lot of snacks in it."), F: wall("y_fridge", "A fridge covered in sticky notes."),
    B: wall("y_bedT1", "A big hotel bed. The pillows are very fluffy."), b: wall("y_bedB1", "A big hotel bed."), t: wall("o_table", "A little table."), O: wall("y_couch1", "A pull-out couch."), o: wall("y_couch2", "A pull-out couch."),
    v: wall("y_tv", () => POWER() ? "The TV is playing a BAC video. \"Welcome in!\"" : "The TV is off. Everything's off."),
  };
  const SUITE_ROWS = [" ANAAAAANA ", " aaaaaaaaa ", " KKF....B. ", " .......b. ", " ..t...... ", " .Oo..v... ", " ......... ", " ....X.... "];
  function h2suite(id, num, doorX, npcs, extra) {
    MAPS[id] = Object.assign({ name: "Suite " + num, outdoor: false, music: "house", legend: Object.assign({}, SUITE, (extra || {}).legend || {}), rows: SUITE_ROWS,
      warps: [{ x: 5, y: 7, to: "h2_floor2", tx: doorX, ty: 2, dir: "down" }], npcs }, (extra || {}).map || {});
  }
  h2suite("h2_suite202", 202, 6, [
    { id: "samuel", x: 7, y: 4, look: LOOK.samuel, dir: "left", name: "Samuel Seabury", talk: async () => {
      await say("Ah, a visitor! I'm Samuel Seabury. That's Finley. We're friends.", "Samuel Seabury");
      await say("Checkout was 46 days ago. I refused to leave. I brought a chair. I brought snacks. I moved in.", "Samuel Seabury");
      await say("The hotel made me an honorary host. I give the tours now. This is the kitchen. That concludes the tour.", "Samuel Seabury");
    } },
    { id: "finley", x: 3, y: 6, look: LOOK.finley, dir: "up", name: "Finley", talk: async () => {
      await say("I'm Finley. That's Samuel Seabury. We're friends.", "Finley");
      await say("I got a special thanks in the credits of a BAC video once. Specially, specially thanked.", "Finley");
      if (!M.flag("finleyGift")) { await say("Here, as a special thanks for visiting. Specially.", "Finley"); await S.give("luckybagel"); M.setFlag("finleyGift"); }
    } },
  ], { map: { hidden: [{ x: 2, y: 2, item: "pastrino" }] } });
  const JOKES = [
    ["Why did the Call Ball go to Home 2?", "It needed a rest! ...A rejoin! It needed a rejoin. That's the joke."],
    ["What's a Bagel's favorite kind of music?", "Anything with a lot of crunch. Get it? Because... crackers. Bagel crackers."],
    ["Why did the Handle-less Spoon get a job at Utensils Minus?", "It wanted to get a handle on things. It never did."],
    ["How many BAC callers does it take to change a lightbulb?", "None. The call never ends, so nobody's ever free."],
    ["Why don't Lakelets ever win battles?", "They flop. Every time. ...Okay, that one's just true."],
    ["What did Timer say to Intell?", "Nothing. They're the same word. Backwards. I think about this every day."],
  ];
  h2suite("h2_suite205", 205, 12, [
    { id: "slimy", x: 4, y: 3, look: LOOK.slimy, dir: "down", name: "Slimy Jokemaker", talk: async () => {
      if (!M.flag("slimyMet")) { await say("Hey hey! I'm the Slimy Jokemaker. I make the best jokes. Everyone says so.", "Slimy Jokemaker"); M.setFlag("slimyMet"); }
      do {
        const j = JOKES[Math.floor(Math.random() * JOKES.length)];
        await say(j[0], "Slimy Jokemaker"); await M.wait(30); await say(j[1], "Slimy Jokemaker");
        M.vo && M.vo("sofunny", { chance: 0.6, cool: 60 });
      } while (await M.yesno("The best, right? Want another one?"));
      await say("Come back anytime. I've got a million of 'em. Well, six.", "Slimy Jokemaker");
    } },
    { id: "slimyfan", x: 7, y: 5, look: LOOK.kid, dir: "left", talk: "He really does make the best jokes. I don't get any of them. That's how you know they're good." },
  ], { map: { hidden: [{ x: 8, y: 3, item: "superdnd" }] } });

  // the roof: Team Terrible's power machine
  const MACHINE = () => POWER() ? "This is where the power machine was. Now it's just some cables and a very sad Bombacon sticker." : ["A huge purple battery hooked up to every power line in town.", "The meter on the side says: \"HOME 2: 99% DRAINED.\""];
  MAPS.h2_roof = {
    name: "Home 2 Roof", outdoor: false, music: "terribleBase",
    legend: {
      " ": VOID, E: wall("r_edge", () => POWER() ? "You can see the whole town from up here. Every light is on." : "You can see the whole town from up here. Every single light is off."),
      ".": floor("r_roof"), "=": floor("r_cable"), C: wall("r_ac", "An air conditioner unit. It's not running. It's very hot up here."),
      V: { get t() { return POWER() ? "r_cable" : "r_battery"; }, get solid() { return POWER() ? 0 : 1; }, say: MACHINE },
      u: floor("stairsDown"),
    },
    rows: [
      " EEEEEEEEEEEEEEEE ",
      " ................ ",
      " .CC...VVVV...CC. ",
      " ......VVVV...... ",
      " ...==========... ",
      " .......==....... ",
      " .......==....... ",
      " .......==....... ",
      " .......==....... ",
      " .C............C. ",
      " ................ ",
      " .u.............. ",
    ],
    warps: [{ x: 2, y: 11, to: "h2_floor2", tx: 18, ty: 2, dir: "down", sfx: "stairs" }],
    items: [{ x: 16, y: 1, item: "ultracall" }, { x: 1, y: 5, item: "largetea" }],
    npcs: [
      { id: "h2_t1", x: 4, y: 7, look: LOOK.grunt, dir: "right", sight: 3, hide: "power4", trainer: { id: "h2_t1", cls: "grunt", name: "", team: [["staticat", 27], ["wacklet", 27]], money: 540,
        intro: "You made it to the roof?! Uh... Admin! Intruder!", lose: "Admin, I tried!", after: "Admin Lagg is going to unplug you. Permanently." } },
      { id: "h2_t2", x: 12, y: 6, look: LOOK.grunt, dir: "left", sight: 3, hide: "power4", trainer: { id: "h2_t2", cls: "grunt", name: "", team: [["lagcoon", 27], ["bombacon", 27]], money: 540,
        intro: "Every call in this town is about to freeze! And you're next!", lose: "My call froze. Wait, that was me losing.", after: "The machine's almost full. The boss is gonna love this." } },
      { id: "lagg", x: 8, y: 4, look: LOOK.lagg, dir: "down", name: "Admin Lagg", hide: "power4", talk: adminLagg },
    ],
  };
  async function adminLagg() {
    await say("Well, well. A guest who doesn't read the DO NOT DISTURB sign.", "Admin Lagg");
    await say("I'm Admin Lagg. When I'm around, every call freezes. Every light flickers. Every video buffers.", "Admin Lagg");
    await say("This machine is soaking up every last bit of power in Home 2. The boss needs it for the big plan.", "Admin Lagg");
    await say("And you? You're about to lose connection.", "Admin Lagg");
    const r = await S.battle({ id: "admin_lagg", cls: "admin", name: "Lagg", team: [["bombacon", 28], ["wacklet", 28], ["lagbandit", 31]], money: 1860, items: ["largetea", "largetea"], ai: 1,
      lose: "No! My connection! It's... it's stable?!", win: "Connection lost. Better luck next time." });
    if (r !== "win") return;
    M.setFlag("tr:admin_lagg");
    await say("Ugh, fine! Take your stupid power back! The machine was almost full, too!", "Admin Lagg");
    await say("Team Terrible, pack it up! We're leaving! ...BRB!", "Admin Lagg");
    M.sfx && M.sfx("run");
    M.setFlag("power4");
    ["home2", "h2_roof", "h2_lobby", "h2_spin", "h2_floor2", "gym4"].forEach(M.rebuild);
    await M.fade(true, 8);
    M.sfx && M.sfx("levelUp");
    await M.enter("h2_roof", M.P.x, M.P.y, M.P.dir, { instant: true });
    await M.fade(false, 8);
    await say("Click! Hummmm... The power machine shut down. All over Home 2, the lights flicker back on!");
    await say("Down at the pool, you can hear music starting up. The Ravers are cheering!");
  }

  /* ---------------- Gym 4: the clock tower (Timer, Electric) ---------------- */
  // Step on a switch to flip the electric barriers: when one row is on, the other is off.
  const SW = () => M.flag("g4sw");
  const zap = (on, sayText) => ({ get t() { return on() ? "t_zap" : "t_off"; }, get solid() { return on() ? 1 : 0; }, say: sayText });
  MAPS.gym4 = {
    name: "Clock Tower Gym", outdoor: false, music: "gymBuilding",
    legend: {
      " ": VOID, A: wall("t_wT"), a: wall("t_wB"), ".": floor("t_floor"), X: floor("t_mat"),
      c: wall("t_clock", () => "A clock. It says " + (1 + (new Date().getHours() + 11) % 12) + ":" + String(new Date().getMinutes()).padStart(2, "0") + ". It's always right. Timer makes sure."),
      g: wall("t_gear", "Gears, turning very slowly. The whole tower ticks."),
      G: wall("t_gear", "Clockwork. The gears are as big as you are."),
      s: { t: "t_switch" },
      Z: zap(() => !SW(), "An electric barrier! It crackles. Better find a switch."),
      B: zap(() => SW(), "An electric barrier! It crackles. Better find a switch."),
      Q: wall("statue", () => "CLOCK TOWER GYM. Leader: Timer. Winning trainers: " + ((M.G.badges || []).includes(3) ? M.G.name : "(nobody yet!)")),
    },
    rows: [
      " AAcAAgAAcAA ",
      " aaaaaaaaaaa ",
      " GGG.....GGG ",
      " GGG.....GGG ",
      " GGGGGBGGGGG ",
      " ........... ",
      " ...G...G.s. ",
      " ...G...G... ",
      " GGGGGZGGGGG ",
      " ........... ",
      " .s......... ",
      " ........... ",
      " Q.........Q ",
      " .....X..... ",
    ],
    warps: [{ x: 6, y: 13, to: "home2", tx: 5, ty: 9, dir: "down" }],
    triggers: [{ x: 2, y: 10, run: flipSwitch }, { x: 10, y: 6, run: flipSwitch }],
    items: [{ x: 1, y: 5, item: "musclerub" }],
    npcs: [
      { id: "g4_guide", x: 9, y: 12, look: { style: "short", hair: "#3a2a1a", shirt: "#ffc857", pants: "#3a3a48", acc: "headset" }, dir: "left", talk: ["Welcome to the clock tower! Timer uses Electric types. Ground types don't even feel electricity.", "The barriers are on a timer. Well, on switches. Step on one and see what happens."] },
      { id: "g4_t1", x: 8, y: 10, look: LOOK.crew, dir: "left", sight: 4, trainer: { id: "g4_t1", cls: "crew", name: "Boone", team: [["tickling", 27], ["staticat", 27]], money: 648,
        intro: "Quiet on set! ...You're not quiet. Battle!", lose: "Cut! That's a wrap on me.", after: "Timer brings a slate clapper everywhere. Even to bed. Probably." } },
      { id: "g4_t2", x: 1, y: 7, look: LOOK.crew, dir: "right", sight: 2, trainer: { id: "g4_t2", cls: "crew", name: "Marty", team: [["bombacon", 27], ["tickling", 28]], money: 672,
        intro: "Lights! Camera! Battle!", lose: "We'll fix it in post.", after: "Pro tip: the switches flip BOTH barriers. One goes off, the other comes on." } },
      { id: "intell", x: 5, y: 5, look: LOOK.intell, dir: "right", sight: 1, name: "Intell", trainer: { id: "g4_intell", cls: "caller", name: "Intell", portrait: "intell", team: [["bulbbrain", 28], ["intellibulb", 30]], money: 1200,
        intro: "Ah, a challenger. I'm Intell. Fun fact: my name backwards is Timer. ...Wait.", lose: "Big brain time is over. For now.", after: "I use my inside voice, even in battle. Timer does not. You'll see." } },
      { id: "timer", x: 6, y: 2, look: LOOK.timer, dir: "down", name: "Timer", talk: timerGym },
    ],
  };
  async function flipSwitch() {
    M.setFlag("g4sw", SW() ? 0 : 1);
    M.sfx && M.sfx("pc");
    M.rebuild("gym4");
    await M.enter("gym4", M.P.x, M.P.y, M.P.dir, { instant: true });
    await say(SW() ? "Bzzt! The barrier in front of you shut off... and the one up ahead turned on." : "Bzzt! The barrier up ahead shut off... and the one behind you turned on.");
  }
  async function timerGym() {
    if ((M.G.badges || []).includes(3)) { await say("That's a wrap on our battle. Best take of the whole shoot. The Harpy Express station's right outside, by the way.", "Timer"); return; }
    await say("ACTION! ...Sorry. Habit. Welcome to the clock tower! I'm Timer.", "Timer");
    await say("Fun fact: my name backwards is Intel. Intell will tell you his name backwards is Timer. He's wrong. It's Lletni.", "Timer");
    await say("My BACemon run on pure electricity. And now that the power's back, they're fully charged. Thanks for that, by the way.", "Timer");
    await say("Ready? Scene one, take one!", "Timer");
    M.sfx && M.sfx("hit");
    const r = await S.battle({ id: "leader4", cls: "leader", name: "Timer", portrait: "timer", team: [["tickling", 29], ["spinwash", 29], ["timeclock", 32, ["thunderbolt", "magnetbomb", "staticnoise", "metalclaw"]]], money: 3200, items: ["sweettea", "sweettea"], ai: 2,
      lose: "CUT! That's a wrap. And that's a print!", win: "Let's take it from the top. Train up and come back!" });
    if (r !== "win") return;
    M.setFlag("tr:leader4");
    await say("What a take! I didn't even have to yell cut. You earned this.", "Timer");
    await badge(3, "Timer");
    await say("The Clapper Badge! Like my slate clapper. I brought it for no reason, as usual. Here's a Disc too.", "Timer");
    await S.give("disc26");
    await say("Disc 26 is Static Noise. It paralyzes the target. Time stands still. Very cinematic.", "Timer");
    await say("Oh, and the Harpy Express is coming back for one last voyage. The station's right here in Home 2.", "Timer");
    await say("Tickets are sold out, though. Someone in town might have a spare. Keep your eyes open.", "Timer");
  }

  /* ---------------- the Harpy Whistle: fly to any town you've been to ---------------- */
  const FLY = [["lobby", "Lobby Town", 4, 6], ["vanilla", "Vanilla Gorilla City", 4, 14], ["illinois", "Illinois", 26, 10], ["mcc", "MCC Island", 24, 17], ["home2", "Home 2", 16, 8], ["harpy_hollow", "Harpy Hollow", 5, 12]];
  M.FLY = FLY;
  M.keyItems.fly = async function () {
    const m = M.curMap();
    if (!m || m.def.outdoor === false) { await say("You can't call a harpy from in here. Try outside."); return; }
    const towns = FLY.filter(t => MAPS[t[0]] && M.G.visited && M.G.visited[t[0]]);
    if (!towns.length) { await say("You haven't been anywhere a harpy could take you yet."); return; }
    const c = await M.menu(towns.map(t => t[1]).concat(["Cancel"]), { x: 110, y: 4, w: 126 });
    const t = towns[c]; if (!t) return;
    M.queue(async () => {
      M.sfx && M.sfx("whistle");
      await say("{p} blew the Harpy Whistle! TOOT TOOOOT!");
      await say("A harpy swoops down from the clouds and scoops you up!");
      M.sfx && M.sfx("jump"); await M.fade(true, 20);
      await M.enter(t[0], t[2], t[3], "down");
    });
    return "close";
  };

  /* ---------------- chapter 5: the Last Voyage of the Harpy Express ---------------- */
  Object.assign(LOOK, {
    conductor: { style: "cap", hat: "#2a3a6a", shirt: "#2a3a6a", pants: "#1e2840", hair: "#e0e0e0", pat: "buttons" },
    detective: { style: "long", hair: "#7a3a1a", shirt: "#c8a060", pants: "#5a4a3a", acc: "flatcap", accC: "#8a6a3a" },
    photog: { style: "short", hair: "#2a2a2a", shirt: "#5a8a5a", pants: "#3a3a48", acc: "round" },
    normalguy: { style: "cap", hat: "#7a5a3a", shirt: "#6a4a7a", pants: "#2a2030", hair: "#1a1020", pat: "tie", tieC: "#3a2a4a" },
    allan: { style: "short", hair: "#1c1c24", skin: "#f0c49a", shirt: "#4ad6c9", pants: "#2a2a34", acc: "headset", pat: "hood" },
    jakob: { style: "short", hair: "#e8c860", shirt: "#d98cff", pants: "#2a2a34", acc: "headset", pat: "logo", patC: "#f8d038" },
    snowkid: { style: "short", shirt: "#e8843a", pants: "#3a3a48", hair: "#5a3a1a", acc: "beanie", accC: "#3ab86a" },
  });

  // Samuel Seabury refuses to leave the hotel, so his Harpy Express ticket goes to you (after Timer's badge)
  MAPS.h2_suite202.npcs[0].talk = async () => {
    if ((M.G.badges || []).includes(3) && !M.has("ticket") && !M.flag("hxBoarded")) {
      await say("Ah, the Clapper Badge! Very cinematic. I'm Samuel Seabury, by the way. That's Finley. We're friends.", "Samuel Seabury");
      await say("I have a ticket for the Last Voyage of the Harpy Express. But going on it would mean leaving this room.", "Samuel Seabury");
      await say("I refuse to leave. You take it.", "Samuel Seabury");
      await S.give("ticket");
      await say("The station's right across from the hotel. Tell them Samuel Seabury sent you. They won't know who that is.", "Samuel Seabury");
      return;
    }
    await say("Ah, a visitor! I'm Samuel Seabury. That's Finley. We're friends.", "Samuel Seabury");
    await say("Checkout was 46 days ago. I refused to leave. I brought a chair. I brought snacks. I moved in.", "Samuel Seabury");
    await say("The hotel made me an honorary host. I give the tours now. This is the kitchen. That concludes the tour.", "Samuel Seabury");
  };
  // the Home 2 station: open once you have a ticket
  Object.assign(MAPS.home2.blds[2], { to: "h2_station", tx: 6, ty: 7, lock: () => !M.has("ticket") && !M.flag("hxBoarded") && "The Harpy Express station. It's locked. A sign: \"THE LAST VOYAGE. Ticket holders only.\"" });
  const HXW = { // the train's walls and floors
    " ": VOID, A: wall("hx_wT"), W: wall("hx_win", () => M.flag("hxStuck") ? "Snow, snow and more snow. The train isn't moving." : "Mountains rush by in the dark. Everything's covered in snow."),
    L: wall("hx_lamp", "A brass lamp. It flickers whenever the train goes over a bump."), a: wall("hx_wB"), ".": floor("hx_floor"),
  };
  MAPS.h2_station = {
    name: "Home 2 Station", outdoor: false, music: "harpy",
    legend: Object.assign({}, HXW, {
      Y: wall("hx_wT", () => M.flag("hxClear") ? "DEPARTURES: The Harpy Express has finished its last voyage." : M.flag("hxBoarded") ? "DEPARTURES: THE HARPY EXPRESS - delayed at Harpy Hollow (snow)." : "DEPARTURES: THE HARPY EXPRESS - The Last Voyage. Boarding now!"),
      G: floor("hx_gang"), S: wall("hx_seat", "A long wooden bench. Someone left a crossword: \"BRB\" is 3 down."), k: counter("hx_bar", "The ticket window."), P: wall("o_plant", "A potted plant with a tiny conductor's hat on it."), X: floor("o_mat"),
    }),
    rows: [" AALAYYYALAA ", " aaaaaGaaaaa ", " ........... ", " .SS.....SS. ", " ........... ", " .SS.....SS. ", " ........... ", " k.........P ", " .....X..... "],
    warps: [{ x: 6, y: 8, to: "home2", tx: 5, ty: 16, dir: "down" }],
    triggers: [{ x: 6, y: 1, run: boardHarpy }],
    npcs: [
      { id: "hx_gate", x: 7, y: 2, look: LOOK.conductor, dir: "down", name: "Ticket Taker", talk: () => M.flag("hxBoarded") && !M.flag("hxDone") ? "The Harpy Express is stuck in the snow up at Harpy Hollow! A snowplow is heading up to help. It'll take you along. Through the gate." : M.flag("hxBoarded") ? "The Harpy Express is up in the mountains now. Last voyage, last train. Sniff." : "Tickets, please! The Harpy Express is boarding through the gate behind me." },
      { id: "hx_s1", x: 3, y: 4, look: LOOK.granny, dir: "up", talk: ["I've ridden the Harpy Express every year since it opened. This is the last voyage. I wouldn't miss it.", "They say when the horn sounds at night, a mystery begins. I've seen eleven of them."] },
      { id: "hx_s2", x: 9, y: 6, look: LOOK.kid, dir: "left", talk: "I don't have a ticket. I just like watching the trains. And the harpies on the roof." },
    ],
  };
  // Harpy Hollow has no roads. Until the conductor hands over his whistle, the train is the only way up there,
  // so if you get sent back down early (fainting, a Leave Call), a snowplow takes you back up
  async function snowplow() {
    await say("A snowplow train is warming up on the tracks. It's heading up to Harpy Hollow to help dig out the Harpy Express.");
    if (!(await M.yesno("Ride the snowplow up to Harpy Hollow?"))) { await S.walkP("d"); return; }
    M.sfx && M.sfx("whistle"); await M.fade(true, 20);
    await say("The snowplow pushes up into the mountains, throwing snow everywhere...");
    await M.enter("harpy_hollow", 9, 5, "down", { instant: true });   // right beside the stuck Harpy Express
    await M.fade(false, 20);
  }
  let hxBoarding = false;   // true while the boarding scene plays (never saved)
  async function boardHarpy() {
    if (M.flag("hxBoarded") && !M.flag("hxDone")) { await snowplow(); return; }
    if (M.flag("hxBoarded")) { await say("The tracks are empty. The Harpy Express is up in the mountains."); await S.walkP("d"); return; }
    if (!M.has("ticket")) { await say("You need a ticket to board."); await S.walkP("d"); return; }
    if (!(await M.yesno("Board the Harpy Express? It's a long trip into the mountains."))) { await S.walkP("d"); return; }
    hxBoarding = true;
    try { await boardScene(); } finally { hxBoarding = false; }
  }
  async function boardScene() {
    M.setFlag("hxBoarded");
    await say("The ticket taker punches your Harpy Ticket. \"Enjoy the last voyage!\"", "Ticket Taker");
    M.sfx && M.sfx("door"); await M.fade(true, 16);
    await M.enter("hx_car", 10, 3, "up", { instant: true });
    await M.fade(false, 16);
    const c = S.npc("conductor");
    if (c) S.faceP(c);
    await say("Welcome aboard the Last Voyage of the Harpy Express! I'm the conductor.", "Conductor");
    await say("Forty years I've run this train. Tonight's my very last trip. Your ticket says cabin 7. Here's your key.", "Conductor");
    await S.give("roomkey");
    await say("All aboard! TOOT TOOOOT!", "Conductor");
    M.sfx && M.sfx("whistle");
    await M.fade(true, 30);
    await say("The Harpy Express pulls out of Home 2 and climbs into the snowy mountains...");
    await say("Chugga chugga, chugga chugga... Hours go by.");
    M.sfx && M.sfx("screech");
    await say("SCREEEEEEEECH!");
    await M.fade(false, 10);
    M.setFlag("hxStuck");
    await say("The train jerks to a stop! Bags fall off the racks. Somebody's soup goes everywhere.");
    await say("Everyone stay calm! There's a giant snowball on the tracks! We're stuck at Harpy Hollow until it's moved.", "Conductor");
    await say("...", "Conductor");
    await say("WAIT. MY HARPY WHISTLE! It's gone! It was locked in my cabin!", "Conductor");
    await say("I've blown that whistle at the end of every voyage for forty years. I can't finish the last one without it!", "Conductor");
    const d = S.spawn({ id: "det_s", x: 18, y: 3, look: LOOK.detective, dir: "left", name: "Detective" });
    await S.walk(d, "lllllll"); S.faceP(d); await S.emote(d);
    await say("A mystery! On the Last Voyage of the Harpy Express! Nobody panic. I'm a detective.", "Detective");
    await say("Well, I've read a lot of detective books. Same thing.", "Detective");
    await say("You there! Look around the train for clues. Check the cabins, the corridors, even outside. Then come find me in the dining car.", "Detective");
    await S.walk(d, "rrrrrrr"); S.remove(d);
    M.setFlag("hxMystery");
  }
  // the game got closed in the middle of the boarding scene: finish the parts the trip needs, so you're never stuck on the train
  async function hxResume() {
    if (hxBoarding || !M.flag("hxBoarded") || M.flag("hxMystery")) return;
    if (!M.has("roomkey")) { await say("Your ticket says cabin 7. Here's your key.", "Conductor"); await S.give("roomkey"); }
    if (!M.flag("hxStuck")) {
      M.sfx && M.sfx("screech"); await say("SCREEEEEEEECH! The train jerks to a stop!");
      M.setFlag("hxStuck");
      await say("Everyone stay calm! There's a giant snowball on the tracks! We're stuck at Harpy Hollow until it's moved.", "Conductor");
    }
    await say("WAIT. MY HARPY WHISTLE! It's gone! It was locked in my cabin!", "Conductor");
    await say("Please, look around the train for clues. The cabins, the corridors, even outside. Then find the detective in the dining car.", "Conductor");
    M.setFlag("hxMystery");
  }
  const clues = () => ["hxClue1", "hxClue2", "hxClue3"].filter(M.flag).length;
  // the passenger car: seats, the conductor, the detective, and a very normal passenger
  MAPS.hx_car = {
    name: "Harpy Express", outdoor: false, music: "harpy",
    legend: Object.assign({}, HXW, { S: wall("hx_seat", "A red velvet seat. Very comfy. Somebody's hat is on it."), s: wall("hx_seatB", "A red velvet seat facing the other way."), "<": floor("hx_gang"), ">": floor("hx_gang"), E: floor("hx_door") }),
    rows: [
      " AWAWALAWAWAWALAWAW ",
      " aaaaaaaaaaaaaaaaaa ",
      " .SS..SS.....SS..SS ",
      "<..................>",
      " .ss..ss.....ss..ss ",
      " aaaaaaaaaEaaaaaaaa ",
    ],
    warps: [{ x: 19, y: 3, to: "hx_dining", tx: 1, ty: 3, dir: "right" }],
    triggers: [
      { x: 0, y: 3, run: async () => { await say("The door to the engine. A sign: \"CREW ONLY. Yes, even you.\""); await S.walkP("r"); } },
      { x: 10, y: 5, run: async () => {
        if (!M.flag("hxStuck")) await hxResume();
        if (!M.flag("hxStuck")) { await say("The doors are locked while the train is moving."); await S.walkP("u"); return; }
        if (M.flag("ch6Ride") && MAPS.chocolatetown) { await M.enter("chocolatetown", 9, 5, "down"); return; }
        await M.enter("harpy_hollow", 9, 5, "down");
      } },
    ],
    npcs: [
      { id: "conductor", x: 9, y: 2, look: LOOK.conductor, dir: "down", name: "Conductor", talk: conductorTalk },
      { id: "normalguy", x: 6, y: 2, look: LOOK.normalguy, still: true, dir: "down", name: "Normal Passenger", talk: normalGuy },
      { id: "hxc_granny", x: 13, y: 4, look: LOOK.granny, still: true, dir: "up", talk: () => M.flag("hxMystery") ? "Twelve mysteries now! I knew this voyage would be special." : "When the horn sounds at night, a mystery begins. That's what they always say on the Harpy Express." },
      { id: "hxc_kid", x: 17, y: 2, look: LOOK.kid2, still: true, dir: "down", talk: "I'm going to Chocolatetown at the end of the line! There's a whole park made of chocolate! ...Probably." },
      { id: "hxc_bell", x: 3, y: 4, look: LOOK.bellhop, still: true, dir: "up", talk: "I'm the bellhop from Home 2. Day off. I still carried four people's bags onto the train. It's a curse." },
    ],
    onEnter: hxResume,
  };
  async function normalGuy() {
    if (M.flag("tr:hx_grunt")) { await say("I'm on VACATION. Leave me alone. ...The boss doesn't know I'm here.", "Normal Passenger"); return; }
    if (clues() < 2) { await say("Hello. I am a normal passenger. I love normal things, like trains. Choo choo.", "Normal Passenger"); return; }
    await say("Wh-what are you looking at? You think I took the whistle?!", "Normal Passenger");
    await say("I'm on VACATION! Even Team Terrible gets vacation days! ...Oops.", "Normal Passenger");
    const r = await S.battle({ id: "hx_grunt", cls: "grunt", name: "", team: [["lagcoon", 30], ["wacklet", 30], ["bombacon", 31]], money: 620, look: LOOK.normalguy, lose: "My vacation is ruined.", win: "Ha! Vacation mode: activated." });
    if (r !== "win") return;
    M.setFlag("tr:hx_grunt");
    await say("For the record, I didn't take the whistle. I took a lot of free mints, but not the whistle.", "Normal Passenger");
  }
  async function conductorTalk() {
    if (!M.flag("hxMystery") && M.flag("hxBoarded") && !hxBoarding) { await hxResume(); return; }
    if (!M.flag("hxMystery")) { await say("Welcome aboard! Cabin 7 is in the sleeper car, two cars back.", "Conductor"); return; }
    if (!M.flag("hxWhistle")) { await say("My whistle... Forty years, and I've never lost it once. Please, help the detective find it!", "Conductor"); return; }
    if (!M.flag("hxDone")) {
      await say("Is that... MY HARPY WHISTLE! You found it!", "Conductor");
      await say("A ghost took it? Well, that explains the chill in my cabin. Let me make sure it still works...", "Conductor");
      M.sfx && M.sfx("whistle");
      await say("TOOT TOOOOOOT!");
      await M.wait(30);
      await say("(From somewhere in the sleeper car:) HUH?! WHAT?! I'M HERE! I WASN'T AFK!");
      const al = S.spawn({ id: "allan_s", x: 18, y: 3, look: LOOK.allan, dir: "left", name: "Allan" });
      await S.walk(al, "llllllll"); S.faceP(al);
      await say("OH HEY. SORRY. I WAS AFK FOR, LIKE, A SECOND.", "Allan");
      await say("...THE WHOLE TRIP? I WAS AFK FOR THE WHOLE TRIP? AND A GHOST STOLE A WHISTLE? PLOT TWIST.", "Allan");
      await say("WAIT, WE'RE IN HARPY HOLLOW? I RUN THE GYM HERE. THE AFK LODGE. I SHOULD PROBABLY GO OPEN IT.", "Allan");
      await say("COME BY AND BATTLE ME. I'LL BE THERE. PROBABLY. BRB.", "Allan");
      await S.walk(al, "rrrrrrrrr"); S.remove(al);
      M.setFlag("allanAwake");
      await say("This was my last voyage. After tonight, I'm hanging up my hat for good.", "Conductor");
      await say("I'd like you to have my Harpy Whistle. It deserves to keep going, even if I don't.", "Conductor");
      await S.give("whistle");
      await say("Blow it anywhere outside, and a harpy will fly you to any town you've visited. They're very friendly. Mostly.", "Conductor");
      await say("Now if only somebody could get that giant snowball off the tracks. The Harpy Express still has one stop left.", "Conductor");
      M.setFlag("hxDone"); M.rebuild("harpy_hollow");
      return;
    }
    if (!M.flag("hxClear")) { await say("That snowball won't budge. I tried shoveling. I tried asking nicely. It just stares at me.", "Conductor"); return; }
    if (!MAPS.chocolatetown) { await say("The tracks are clear! The last stop is Chocolatetown, over the mountains. We'll leave as soon as the crew is ready.", "Conductor"); return; }
    if (await M.yesno("The tracks are clear! Next stop: Chocolatetown, the very last stop. All aboard?")) await M.ride6();
  }
  // the dining car: the chef, the detective
  MAPS.hx_dining = {
    name: "Harpy Express Dining Car", outdoor: false, music: "harpy",
    legend: Object.assign({}, HXW, { T: wall("hx_table", "A dining table with a white cloth and a little lamp. The menu says \"Harpy Hash.\""), b: counter("hx_bar", "The dining car bar. They serve hot cocoa, iced tea and something called Harpy Hash."), O: wall("hx_stove", "The kitchen stove. A pot of soup is bubbling. Half of it is on the floor from the sudden stop."), "<": floor("hx_gang"), ">": floor("hx_gang") }),
    rows: [
      " AWAWALAWAWAWALAWAW ",
      " aaaaaaaaaaaaaaaaaa ",
      " .T..T..T..T..bbb.O ",
      "<..................>",
      " .T..T..T..T..T..T. ",
      " aaaaaaaaaaaaaaaaaa ",
    ],
    warps: [{ x: 0, y: 3, to: "hx_car", tx: 18, ty: 3, dir: "left" }, { x: 19, y: 3, to: "hx_sleeper", tx: 1, ty: 3, dir: "right" }],
    npcs: [
      { id: "detective", x: 6, y: 2, look: LOOK.detective, dir: "down", name: "Detective", talk: detectiveTalk },
      { id: "hxd_chef", x: 17, y: 2, look: LOOK.chef, dir: "down", name: "Chef", talk: async () => {
        await say(M.flag("hxStuck") ? "My soup! Half of it's on the floor! Do you know how hard it is to make Harpy Hash at a full stop?" : "Welcome to the dining car! Tonight's special: Harpy Hash. Don't ask what's in it.", "Chef");
        await M.shop(["icedtea", "largetea", "cheeseburger", "pastrino", "mochachilla"]);
      } },
      { id: "hxd_1", x: 9, y: 4, look: LOOK.suit2, dir: "up", talk: "I ordered the Baked Zebra Bread. The chef said they ran out. They've never had it. Nobody's ever had it." },
      { id: "hxd_2", x: 12, y: 2, look: LOOK.tourist, dir: "down", talk: () => M.flag("hxStuck") ? "We're stuck? In the snow? On the Last Voyage? This is the best trip ever." : "Is that Ironman? ...No, it's a coat rack. Sorry. Long day." },
    ],
  };
  async function detectiveTalk() {
    if (!M.flag("hxMystery")) { await say("Lovely evening for a train ride. I'm a detective, you know. Off duty. Always a little on duty.", "Detective"); return; }
    if (M.flag("hxWhistle")) { await say("Case closed! Take that whistle back to the conductor. I'll be writing my memoirs.", "Detective"); return; }
    if (M.flag("hxSolve")) { await say("The baggage car, at the very end of the train! Hurry, before it floats away!", "Detective"); return; }
    const n = clues();
    if (n < 3) {
      await say("What have you found so far?", "Detective");
      if (M.flag("hxClue1")) await say("No footprints in the snow outside. So nobody left the train.", "Detective");
      if (M.flag("hxClue2")) await say("A blurry shadow, floating in the baggage car. Floating!", "Detective");
      if (M.flag("hxClue3")) await say("Frost in front of the conductor's cabin, and a chill through a locked door.", "Detective");
      await say(n ? "Good, good. Keep looking! There's more to find." : "Nothing yet? Check outside the train, the cabins, the sleeper car corridor...", "Detective");
      return;
    }
    await say("No footprints. A floating shadow. A chill right through a locked door...", "Detective");
    await say("Of course! It wasn't a person at all. It was a ghost BACemon! A Suspectre!", "Detective");
    await say("Nobody ever sees them, but things always go missing on the train. And the photo was taken in the baggage car. Go!", "Detective");
    M.setFlag("hxSolve");
  }
  // the sleeper car: cabins 1-8 (the conductor's is cabin 1; yours is 7)
  MAPS.hx_sleeper = {
    name: "Harpy Express Sleeper Car", outdoor: false, music: "harpy",
    legend: Object.assign({}, HXW, {
      "1": wall("hx_door", "Cabin 1. A brass plate: CONDUCTOR. It's locked tight."), "2": wall("hx_door", "Cabin 2. Snoring. Very loud snoring."), "4": wall("hx_door", ["Cabin 4. Someone's playing a board game inside.", "\"I rolled a natural 20!\" \"That's not how Monopoly works.\""]),
      "6": wall("hx_door", "Cabin 6. DO NOT DISTURB. Underneath, smaller: \"Donovan, we really like your cape.\""), "8": wall("hx_door", "Cabin 8. Empty. The bed's still made. Somebody missed the last voyage."),
      "3": floor("hx_door"), "5": floor("hx_door"), "7": floor("hx_door"),
      C: { t: "hx_cold", say: () => { if (M.flag("hxMystery") && !M.flag("hxClue3")) { M.setFlag("hxClue3"); M.sfx && M.sfx("keyitem"); return ["The floor is covered in frost, right in front of the conductor's cabin.", "There's an icy chill coming straight through the locked door. Clue found!"]; } return M.flag("hxMystery") ? "Frost, right in front of the conductor's locked cabin. Still freezing." : "A cold spot on the carpet. Weird."; } },
      B: wall("hx_bags", "Luggage, strapped down tight."), "<": floor("hx_gang"), ">": floor("hx_gang"),
    }),
    rows: [
      " AWAWAWAWAWAWAWAWAW ",
      " a1a2a3a4a5a6a7a8aa ",
      " ..C..............B ",
      "<..................>",
      " .................B ",
      " aaaaaaaaaaaaaaaaaa ",
    ],
    warps: [{ x: 0, y: 3, to: "hx_dining", tx: 18, ty: 3, dir: "left" }, { x: 19, y: 3, to: "hx_baggage", tx: 1, ty: 3, dir: "right" }, { x: 6, y: 1, to: "hx_cabin3", tx: 4, ty: 4, dir: "up" }, { x: 10, y: 1, to: "hx_cabin5", tx: 4, ty: 4, dir: "up" }],
    triggers: [{ x: 14, y: 1, run: async () => { if (!M.has("roomkey")) { await say("Cabin 7. It's locked."); await S.walkP("d"); return; } M.sfx && M.sfx("door"); await M.enter("hx_cabin7", 4, 4, "up"); } }],
    npcs: [
      { id: "hxs_1", x: 8, y: 4, look: LOOK.man, dir: "up", talk: "Did you feel that cold breeze? It came right out of the conductor's cabin. And his door's been locked the whole time." },
    ],
  };
  const CABIN = Object.assign({}, HXW, { K: wall("hx_bunkT", "A bunk bed with a red blanket."), k: wall("hx_bunkB", "A bunk bed with a red blanket."), g: wall("hx_bags", "Somebody's luggage."), X: floor("hx_floor") });
  const CABIN_ROWS = [" AAWAWAA ", " aaaaaaa ", " K....gg ", " k...... ", " ....... ", " ...X... "];
  function hxCabin(id, num, doorX, npcs, extra) {
    MAPS[id] = Object.assign({ name: "Cabin " + num, outdoor: false, music: "harpy", legend: CABIN, rows: CABIN_ROWS,
      warps: [{ x: 4, y: 5, to: "hx_sleeper", tx: doorX, ty: 2, dir: "down" }], npcs }, extra || {});
  }
  hxCabin("hx_cabin3", 3, 6, [
    { id: "photog", x: 5, y: 3, look: LOOK.photog, dir: "left", name: "Photographer", talk: async () => {
      if (!M.flag("hxMystery")) { await say("I'm taking pictures of the whole last voyage. Every car, every window, every harpy on the roof.", "Photographer"); return; }
      if (!M.flag("hxClue2")) {
        await say("A mystery? Ooh. Wait, look at this! I took it in the baggage car, right before the train stopped.", "Photographer");
        M.sfx && M.sfx("keyitem");
        await say("See that blurry shadow by the crates? It doesn't have any feet. It's floating! Clue found!");
        M.setFlag("hxClue2"); return;
      }
      await say("I'm calling it \"Ghost in the Baggage Car.\" It's going to win awards. Or at least get some likes.", "Photographer");
    } },
  ]);
  hxCabin("hx_cabin5", 5, 10, [
    { id: "allan_afk", x: 2, y: 3, look: LOOK.allan, still: true, dir: "right", name: "Allan", hide: "allanAwake", talk: ["Allan is completely AFK. There's a sticky note on his headset: \"BRB.\"", "...He doesn't BRB."] },
  ], { hidden: [{ x: 6, y: 2, item: "superdnd" }] });
  hxCabin("hx_cabin7", 7, 14, [], { items: [{ x: 5, y: 3, item: "rejoin" }], hidden: [{ x: 1, y: 2, item: "maxdnd" }] });
  // the baggage car, the very end of the train (a Flurrball sits on a plate back there)
  MAPS.hx_baggage = {
    name: "Harpy Express Baggage Car", outdoor: false, music: "harpy",
    legend: Object.assign({}, HXW, { c: wall("hx_crate", "A wooden crate. It says FRAGILE on all six sides."), g: wall("hx_bags", "A tower of suitcases."), u: wall("hx_sack", "A mail sack full of letters. One is addressed to \"The Top 7 Revival.\" Return to sender."), "<": floor("hx_gang"),
      F: wall("hx_plate", () => M.flag("hxFlurr") ? "An empty plate at the very end of the Harpy Express." : "A Flurrball sits on a plate at the very end of the Harpy Express. A note says: \"Throwing it is encouraged.\"") }),
    rows: [
      " AWAWALAWAWAWALAWAW ",
      " aaaaaaaaaaaaaaaaaa ",
      " .cc.c.g.cc.g.c.g.. ",
      "<.................F ",
      " .c.g.cc.g.cc..cuu. ",
      " aaaaaaaaaaaaaaaaaa ",
    ],
    warps: [{ x: 0, y: 3, to: "hx_sleeper", tx: 18, ty: 3, dir: "left" }],
    triggers: [{ x: 12, y: 2, w: 6, h: 3, flag: "hxWhistle", when: () => M.flag("hxSolve"), run: suspectreScene }],
    items: [{ x: 18, y: 2, item: "ultracall" }],
    npcs: [
      // if the Suspectre got away during the story, it keeps haunting the baggage car until it's caught
      { id: "susp_back", x: 14, y: 4, sprite: "ghost", dir: "up", name: "Suspectre", when: () => M.flag("hxWhistle") && M.flag("hxDone") && !M.flag("suspCaught"), talk: async () => {
        await say("The Suspectre is back, hiding between the suitcases. It looks guilty. It always looks guilty.");
        if (!(await M.yesno("Battle the Suspectre?"))) return;
        const r = await S.wild("suspectre", 32, { music: "rival" });
        if (r === "caught") { M.setFlag("suspCaught"); S.hide("susp_back"); await say("You caught the Suspectre! The baggage car feels a lot less spooky."); return; }
        if (r === "win" || r === "run") await say("The Suspectre slipped back into the shadows. It'll be back. It's always lurking around here somewhere.");
      } },
      { id: "flurr", x: 17, y: 3, sprite: "snowball", still: true, dir: "down", hide: "hxFlurr", name: "Flurrball", talk: async () => {
      if (!(await M.yesno("A Flurrball on a plate. \"Throwing it is encouraged.\" Throw it?"))) return;
      await say("You pick up the Flurrball to throw it... and it opens its eyes!");
      M.setFlag("hxFlurr"); S.hide("flurr");
      await S.wild("flurrball", 30);
    } }],
  };
  async function suspectreScene() {
    M.music && M.music(null);
    await say("The lamps flicker. The air goes ice cold...");
    const g = S.spawn({ id: "susp", x: 16, y: 2, sprite: "ghost", dir: "left", name: "Suspectre" });
    await S.emote(g);
    await say("A Suspectre! It's clutching something shiny... the Harpy Whistle!");
    const r = await S.wild("suspectre", 32, { canRun: false, music: "rival" });
    S.remove(g);
    if (r === "lose") return;
    M.setFlag("hxWhistle"); if (r === "caught") M.setFlag("suspCaught");
    M.music && M.music("harpy");
    await say(r === "caught" ? "You caught the Suspectre, and the Harpy Whistle clattered to the floor!" : "The Suspectre fled through the wall, and the Harpy Whistle clattered to the floor!");
    await say("{p} picked up the conductor's Harpy Whistle. Better take it back to him!");
  }

  /* ---------------- Harpy Hollow: the snowy stop at the end of the mountains ---------------- */
  const HH_LEGEND = {
    T: { t: "w_tree", solid: 1, say: "A snowy pine tree. Snow falls off it if you look at it too hard." }, j: { t: "w_track", solid: 1, say: "The railroad tracks. They go all the way over the mountains." },
    p: { t: "w_plat", say: (x) => {
      if (x >= 8 && x <= 11 && M.flag("hxMystery") && !M.flag("hxClue1")) { M.setFlag("hxClue1"); M.sfx && M.sfx("keyitem"); return ["Fresh snow along the whole platform... and not a single footprint except yours.", "Whoever took the whistle never left the train. Clue found!"]; }
      return "The station platform. Fresh snow, and only your footprints.";
    } },
    "=": { t: "w_path" }, i: { t: "w_lamp", solid: 1, say: "An old iron lamp post. It glows a warm orange." }, s: { t: "w_snowman", solid: 1, say: ["A snowman with a little conductor's hat.", "Someone carved \"BAC\" into its belly. And under that: \"is that ironman?\""] },
    l: { t: "w_logs", solid: 1, say: "A big pile of firewood. Somebody's ready for a long winter." }, F: { t: "w_fence", solid: 1 },
    o: { t: "crock", solid: 1, say: "A rock frozen into the pond." }, S: { t: "w_sign", solid: 1, sign: 1 },
  };
  MAPS.harpy_hollow = {
    name: "Harpy Hollow", town: 1, music: "hollow", legend: HH_LEGEND, border: "w_tree",
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTnnnnnnnnnnnnnnTTnnnnnnnnTTT",
      "TnnnnnnnnnnnnnnnnnnnnnnnnnnnnT",
      "TnnnnnnnnnnnnnnnnnnnnnnnnnnnnT",
      "jjjjjjjjjjjjjjjjjjjjjjjjjjjjjj",
      "TppppppppppppppppppppppppppppT",
      "T============================T",
      "Tnlnnnnnnnnnnn==SnnnnnnnnnlnnT",
      "Tnnnnnnnnnnnnn==nnnnnnnnnnnnnT",
      "Tnnnnnnnnnnnnn==nnnnnnnnnnnnnT",
      "Tnnnnnnnnnnnnn==nnnnnnnnnnnnnT",
      "Tnnnn=nnnnnnn===nnnnnn=nnnnnnT",
      "T============================T",
      "TTnnnnninnnnnn==nnnnninnnnnnTT",
      "Tnnnnnnnnnnnnn==nsnnnnnnnnnnnT",
      "Tnnnnnnnnnnnnn==nnnnnnnnnnnnTT",
      "Tnnnnnnnnnnnnn==nnnnnnNNNNNNNT",
      "Tnnnnnnnnnnnnn==nnnnnnNNNNNNNT",
      "TnnnnnnF++++++==nnnnnnNNNNNNNT",
      "TnnnnnnF++o+++==nnnnnnNNNNNNNT",
      "TnnnnnnF++++o+==nnnnnnNNNNNNNT",
      "TTnnnsnn++++++==nnnnnnNNNNNNNT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    blds: [
      { x: 2, y: 2, w: 14, h: 3, kind: "train", door: 7, engine: true, snow: true, to: "hx_car", tx: 10, ty: 4 },
      { x: 2, y: 8, w: 6, h: 4, kind: "lodge", door: 3, sign: "BAC", signC: "#66eada", signT: "#283040", doorC: "#cc82f6", roofC: "#7a4ab8", to: "hh_center", tx: 7, ty: 8 },
      { x: 9, y: 8, w: 5, h: 4, kind: "lodge", door: 4, sign: "STORE", roofC: "#3a6a8a", to: "hh_mart", tx: 5, ty: 6 },
      { x: 19, y: 7, w: 7, h: 5, kind: "afklodge", door: 3, get lit() { return M.flag("allanAwake"); }, to: "gym5", tx: 7, ty: 11, lock: () => !M.flag("allanAwake") && "The AFK Lodge. The door's locked. A sticky note: \"BRB. -Allan\"" },
      { x: 2, y: 15, w: 5, h: 4, kind: "cabin", door: 2, to: "hh_house1", tx: 4, ty: 6 },
      { x: 17, y: 16, w: 5, h: 4, kind: "cabin", door: 2, to: "hh_house2", tx: 4, ty: 6 },
    ],
    signs: [{ x: 16, y: 7, text: "HARPY HOLLOW\nThe last stop before the mountains. Population: snowy." }],
    wild: { grass: { lv: [29, 33], mons: [["flurrball", 30], ["harpling", 20], ["idlewisp", 18], ["vikitten", 14], ["pingwing", 12], ["fakebagel", 6]] } },
    items: [{ x: 8, y: 21, item: "icecube" }, { x: 28, y: 21, item: "maxrejoin" }],
    hidden: [{ x: 1, y: 20, item: "handwarmer" }, { x: 26, y: 8, item: "sweettea" }],
    npcs: [
      { id: "blizzaball", x: 24, y: 4, still: true, dir: "down", hide: "hxClear", name: "Blizzaball", talk: blizzTalk,
        draw: (ctx, sx, sy) => ctx.drawImage(M.monC("blizzaball", { size: 32 }), sx - 8, sy - 13 + ((M.frame >> 5) & 1)) },   // a giant snowball, two tiles tall, breathing
      { id: "hh_master", x: 18, y: 5, look: { style: "short", hair: "#c8c8c8", shirt: "#3a3a5a", pants: "#2a2a3a", acc: "flatcap", accC: "#3a3a5a", pat: "buttons" }, dir: "down", name: "Station Master", talk: () => M.flag("hxClear") ? "The tracks are clear! The Harpy Express can finish its last voyage." : "That snowball rolled down the mountain last night and parked itself right on the tracks. I swear it's grinning at me." },
      { id: "hh_kid", x: 11, y: 14, look: LOOK.snowkid, move: "wander", range: 2, talk: "I built a snowman and gave it a conductor's hat. Then I built another one. And another. I've been out here since Tuesday." },
      { id: "hh_old", x: 6, y: 7, look: LOOK.old, dir: "down", talk: ["They say the Harpy Express has a ghost. Something always goes missing on the train.", "Last year it was a sandwich. Nobody's ever proven it was the ghost. But it was the ghost."] },
      { id: "hh_ski", x: 24, y: 14, look: LOOK.jogger, move: "wander", range: 2, talk: "The tall snowy grass over there is full of BACemon. Flurrballs, mostly. They roll around until somebody throws them." },
      { id: "hh_ice", x: 7, y: 21, look: LOOK.hiker, dir: "right", talk: "The pond's frozen solid. Once you start sliding, you don't stop until you hit something. I've been sliding since breakfast." },
    ],
  };
  async function blizzTalk() {
    if (!M.flag("hxDone")) { await say("A giant snowball is sitting on the tracks. It's... breathing? It's definitely breathing."); return; }
    await say("The giant snowball on the tracks opens its eyes. It does NOT want to move.");
    const r = await S.wild("blizzaball", 35, { music: "rival" });
    if (r === "lose") return;
    if (r === "run") { await say("The Blizzaball is still sitting on the tracks, looking smug."); return; }
    M.setFlag("hxClear"); S.hide("blizzaball");
    await say(r === "caught" ? "You caught the Blizzaball! The tracks are clear!" : "The Blizzaball rolled away down the mountain! The tracks are clear!");
    await say("Tell the conductor the Harpy Express can finish its last voyage!");
  }
  center("hh_center", "Harpy Hollow", ["harpy_hollow", 5, 12], { npcs: [
    { id: "hhc1", x: 11, y: 5, look: LOOK.snowkid, move: "wander", range: 1, talk: "I came in to warm up. The rejoin machine is the warmest thing in Harpy Hollow." },
  ] });
  MAPS.hh_mart = {
    name: "Harpy Hollow Store", outdoor: false, music: "mart",
    legend: { " ": VOID, A: wall("k_wT"), W: wall("hx_win", "Snow piling up against the window."), a: wall("k_wB"), ".": floor("y_wood"), k: counter("hx_bar", "The counter. A bell, a candy jar, and a cat-shaped stapler."), m: wall("b_shelf", (x, y) => ["Hand Warmers, Hot Cocoa, and Call Balls.", "Wool socks, very itchy, very warm.", "A whole shelf of Ice Cubes. Bagel fans keep buying them."][(x + y) % 3]), o: wall("w_logs", "Firewood for sale. 300 coins a log. That's a lot for a log."), X: floor("o_mat") },
    rows: [" AAWAAAWAA ", " aaaaaaaaa ", " kk......o ", " k...mm.m. ", " ......... ", " ....mm.m. ", " ......... ", " ....X.... "],
    warps: [{ x: 5, y: 7, to: "harpy_hollow", tx: 13, ty: 12, dir: "down" }],
    npcs: [
      { id: "hhm_clerk", x: 2, y: 3, look: { style: "bun", hair: "#a06838", shirt: "#c83a3a", pants: "#3a3a48", acc: "beanie", accC: "#f4f4f4" }, still: true, dir: "down", talk: async () => { await say("Welcome! Cold out there, isn't it? It's always cold out there."); await M.shop(["callball", "greatcall", "ultracall", "largetea", "sweettea", "handwarmer", "aloe", "antidote", "alarmclock", "musclerub", "rejoin", "maxdnd", "icecube", "leavecall"]); } },
      { id: "hhm1", x: 7, y: 6, look: LOOK.tourist2, move: "wander", range: 1, talk: "I bought an Ice Cube for my Bagelet. The clerk said it'll turn into something cool. Literally cool." },
    ],
  };
  apt("hh_house1", "Jakob's Cabin", ["harpy_hollow", 4, 19], [
    { id: "jakob", x: 5, y: 3, look: LOOK.jakob, dir: "down", name: "Jakob", talk: async () => {
      await say("Hej! I'm Jakob. Swedish Viking. Also tech support, if your BACedex is acting weird.", "Jakob");
      if (!M.flag("vikitten")) {
        await say("My Vikitten had a kitten. It teaches me a Swedish word every day. Today's word is \"mysig.\" It means cozy.", "Jakob");
        await say("Want one? It's very mysig.", "Jakob");
        if (M.G.party.length >= 6 && !(await M.yesno("Your party is full. It'll go to your PC. Okay?"))) return;
        M.addMon(BATTLE.mk("vikitten", 25, { met: { map: "Harpy Hollow", lv: 25 } })); M.setFlag("vikitten"); M.sfx && M.sfx("keyitem");
        await say("{p} got a Vikitten!");
        await say("Take good care of it. Feed it meatballs. Tell it \"tack\" when it's good. That means thanks.", "Jakob");
        return;
      }
      await say("How's the Vikitten? If it acts up, have you tried restarting it? ...That's not how cats work. But it's worth a try.", "Jakob");
    } },
  ], { legend: { P: wall("n_poster", "A poster of a Viking ship. Under it: \"Debug Mode: ON.\"") } });
  apt("hh_house2", "Snowy Cabin", ["harpy_hollow", 19, 20], [
    { id: "hh2_a", x: 3, y: 4, look: LOOK.woman, dir: "right", talk: "My son wants to ride the Harpy Express someday. I told him it's the last voyage. He's been crying into his cocoa for an hour." },
    { id: "hh2_b", x: 6, y: 5, look: LOOK.kid, dir: "left", talk: "When I grow up I'm going to drive a train. A train that never stops. Like a call that never ends." },
  ]);

  /* ---------------- Gym 5: the AFK Lodge (Allan, Ghost). It's dark in here. Everyone's AFK. ---------------- */
  MAPS.gym5 = {
    name: "AFK Lodge", outdoor: false, music: "gymBuilding",
    dark: () => (M.flag("tr:leader5") ? 0 : 36),
    legend: {
      " ": VOID, A: wall("k_wT"), Z: wall("k_zzz", "A sign: \"QUIET. PEOPLE ARE AFK.\""), a: wall("k_wB"), ".": floor("k_floor"), r: floor("k_rug"), X: floor("t_mat"),
      D: wall("k_desk", ["A computer with a call still open. Nobody's there.", "The chat says: \"brb\" \"brb\" \"brb\" \"still brb\""]), C: wall("k_couch", "A squishy couch. Somebody's been asleep on it for days."),
    },
    rows: [
      " AAZAAAAAAAZAA ",
      " aaaaaaaaaaaaa ",
      " .....DDD..... ",
      " ..C.......C.. ",
      " ..C..rrr..C.. ",
      " .....rrr..... ",
      " CCCC.....CCCC ",
      " ...D.....D... ",
      " .CC..CCC..CC. ",
      " ............. ",
      " .D..CCCCC..D. ",
      " ............. ",
      " ......X...... ",
    ],
    warps: [{ x: 7, y: 12, to: "harpy_hollow", tx: 22, ty: 12, dir: "down" }],
    items: [{ x: 1, y: 2, item: "maxdnd" }],
    npcs: [
      { id: "g5_guide", x: 9, y: 11, look: { style: "short", hair: "#3a2a1a", shirt: "#7a68b8", pants: "#3a3a48", acc: "headset" }, dir: "left", talk: ["Welcome to the AFK Lodge! Allan uses Ghost types. Dark and Ghost moves hit them hard.", "It's dark in here because everyone's AFK and nobody turned the lights on. Bump into a trainer to wake them up!"] },
      { id: "g5_t1", x: 3, y: 11, look: LOOK.gamer, dir: "up", sight: 1, trainer: { id: "g5_t1", cls: "gamer", name: "Zane", team: [["idlewisp", 32], ["fakebagel", 32]], money: 768, intro: "...huh? Oh! Sorry, I was AFK. Battle!", lose: "Okay, going back to AFK now.", after: "zzz... brb..." } },
      { id: "g5_t2", x: 9, y: 6, look: LOOK.girl, dir: "left", sight: 1, trainer: { id: "g5_t2", cls: "streamer", name: "Ivy", team: [["idlewisp", 33], ["suspectre", 32]], money: 792, intro: "My stream's been on AFK for six hours. Chat's still here! Battle for the chat!", lose: "Chat says GG.", after: "Allan writes all the BAC scripts. In all caps. He says it's faster." } },
      { id: "g5_t3", x: 3, y: 5, look: LOOK.man, dir: "right", sight: 1, trainer: { id: "g5_t3", cls: "caller", name: "Mo", team: [["fakebagel", 33], ["afkghast", 34]], money: 816, intro: "I've been in this call since last week. I'm not leaving now. Battle!", lose: "I'm still not leaving.", after: "Allan's at his desk. Probably awake. Probably." } },
      { id: "allan", x: 7, y: 3, look: LOOK.allan, dir: "down", name: "Allan", talk: allanGym },
    ],
  };
  async function allanGym() {
    if ((M.G.badges || []).includes(4)) { await say("THE AFK BADGE LOOKS GOOD ON YOU. I'M GOING BACK TO BEING AFK NOW. BRB. FOREVER.", "Allan"); return; }
    await say("OH HEY. YOU MADE IT. I'M ALLAN. I WRITE THE BAC SCRIPTS. IN ALL CAPS. IT'S FASTER.", "Allan");
    await say("I'M ALSO THE GYM LEADER. MY GHOSTS ARE SO AFK THEY'RE BARELY HERE. BUT THEY HIT HARD WHEN THEY WAKE UP.", "Allan");
    await say("PLOT TWIST: YOU HAVE TO BEAT ME FOR THE BADGE. OKAY. ACTION.", "Allan");
    const r = await S.battle({ id: "leader5", cls: "leader", name: "Allan", portrait: "allan", team: [["idlewisp", 33], ["fakebagel", 34], ["suspectre", 34], ["afkghast", 37, ["shadowball", "afk", "hypnosis", "astonish"]]], money: 3700, items: ["sweettea", "sweettea"], ai: 2,
      lose: "THAT'S A WRAP. WAIT, THAT'S TIMER'S LINE.", win: "BRB. JUST KIDDING. TRAIN UP AND COME BACK." });
    if (r !== "win") return;
    M.setFlag("tr:leader5"); M.rebuild("gym5");
    await say("OKAY, YOU EARNED IT. LET ME FIND IT. IT'S IN MY SCRIPT BINDER SOMEWHERE.", "Allan");
    await badge(4, "Allan");
    await say("THE AFK BADGE. AND DISC 03. IT TEACHES AFK.", "Allan");
    await S.give("disc03");
    await say("AFK MAKES YOUR BACEMON FALL ASLEEP AND HEAL ALL THE WAY. LIKE ME, BUT USEFUL.", "Allan");
    await say("THE HARPY EXPRESS GOES TO CHOCOLATETOWN NEXT. THE LAST STOP. ONCE SOMEBODY MOVES THAT SNOWBALL.", "Allan");
  }

  /* ---------------- key items you get along the way ---------------- */
  // Mom catches you on the way out of town with Speedrun Shoes and a map
  MAPS.lobby.triggers.push({ x: 9, y: 0, w: 2, h: 1, flag: "gotShoes", when: () => M.flag("rival1Done"), run: async () => {
    await say("{p}! WAIT UP!", "Mom");
    const mom = S.spawn({ id: "mom_run", x: M.P.x, y: 6, look: LOOK.mom, dir: "up", name: "Mom" });
    S.face && S.face(M.P, "down"); M.P.dir = "down";
    await S.walk(mom, "uuuuu");
    await say("Phew! You forgot these. Your Speedrun Shoes!", "Mom");
    await S.give("shoes");
    await say("Hold B to run. On world record pace!", "Mom");
    await say("And here's a BAC Map, so you can always find your way home.", "Mom");
    await S.give("mapcard");
    await say("Now go! Keep the call alive. And call me sometimes. A normal call, not the BAC call.", "Mom");
    await S.walk(mom, "ddddd"); S.remove(mom);
    M.setFlag("gotShoes");
  } });
  // Prof. Mortimer's aide in Illinois hands out the Group Call after your second badge
  MAPS.illinois_center.npcs.push({ id: "aide_gc", x: 3, y: 6, look: { style: "short", hair: "#5a3a1a", shirt: "#f4f4f4", pants: "#4a5a6a", acc: "glasses", pat: "buttons" }, dir: "right", name: "Mortimer's Aide", talk: async () => {
    if (M.has("groupcall")) { await say("The Group Call works best with the whole team. Like BAC itself. Prof. Mortimer said that. I think he made it up just now.", "Mortimer's Aide"); return; }
    if (!(M.G.badges || []).includes(1)) { await say("I'm Prof. Mortimer's aide. He sent me here with something for you, once you've earned the Lake Badge.", "Mortimer's Aide"); return; }
    await say("The Lake Badge! Prof. Mortimer will be thrilled. He asked me to give you this.", "Mortimer's Aide");
    await S.give("groupcall");
    await say("It's a Group Call. Turn it on, and the BACemon on the bench get a share of the EXP from every battle too.", "Mortimer's Aide");
    await say("Nobody gets left out of the call. That's the BAC way.", "Mortimer's Aide");
  } });

  // the BAC Map: every place you've been, and where you are now (places you haven't found stay hidden)
  const REGION = [
    { id: "lobby", name: "Lobby Town", x: 46, y: 126, maps: ["lobby", "home_up", "home_down", "lab", "lobby_house"], blurb: "Where every call begins." },
    { id: "route1", name: "Route 1", x: 46, y: 104, route: 1, maps: ["route1"] },
    { id: "vanilla", name: "Vanilla Gorilla City", x: 46, y: 80, blurb: "The city where the first meetup started." },
    { id: "beaglewoods", name: "Beagle Woods", x: 72, y: 70, route: 1, maps: ["beaglewoods", "bw_house"] },
    { id: "route2", name: "Route 2", x: 96, y: 66, route: 1, maps: ["route2"] },
    { id: "illinois", name: "Illinois", x: 118, y: 58, blurb: "Now in 17 states." },
    { id: "mcc", name: "MCC Island", x: 168, y: 100, blurb: "Where a lot of BAC first met." },
    { id: "home2", name: "Home 2", x: 118, y: 122, blurb: "A hotel so nice they named it twice." },
    { id: "harpy_hollow", name: "Harpy Hollow", x: 176, y: 40, blurb: "The last stop before the mountains." },
    { id: "chocolatetown", name: "Chocolatetown", x: 214, y: 70, blurb: "The sweetest place in the BAC region." },
  ];
  const ROADS = [["lobby", "route1"], ["route1", "vanilla"], ["vanilla", "beaglewoods"], ["beaglewoods", "route2"], ["route2", "illinois"], ["illinois", "mcc", "sea"], ["mcc", "home2", "sea"], ["illinois", "home2", "sea"], ["home2", "harpy_hollow", "rail"], ["harpy_hollow", "chocolatetown", "rail"]];
  M.REGION = REGION; M.ROADS = ROADS;
  function regionHere() {
    const G = M.G, m = M.curMap(), id = m ? m.id : G.map;
    const find = k => REGION.find(r => r.id === k || (r.maps || []).includes(k) || (k || "").indexOf(r.id + "_") === 0);
    let r = find(id);
    if (!r && /^hx_/.test(id)) r = M.flag("hxStuck") ? find("harpy_hollow") : find("home2");
    if (!r && G.lastOut) r = find(G.lastOut.map);
    return r;
  }
  const known = r => r.route ? true : !!(M.G.visited && M.G.visited[r.id]);
  M.keyItems.map = async function () {
    const here = regionHere(), list = REGION.filter(r => !r.route && known(r));
    let i = Math.max(0, list.indexOf(here && !here.route ? here : list[0])), t = 0;
    const seenR = r => known(r) && (!r.route || ROADS.some(([a, b]) => (a === r.id || b === r.id) && REGION.some(o => (o.id === a || o.id === b) && o !== r && !o.route && known(o))));
    await M.push({
      update(I) {
        t++;
        if (I.hit("b") || I.hit("a") || I.hit("start")) { M.sfx && M.sfx("back"); M.finish(this); return; }
        if (I.hitR("right") || I.hitR("down")) { i = (i + 1) % list.length; M.sfx && M.sfx("move"); }
        if (I.hitR("left") || I.hitR("up")) { i = (i + list.length - 1) % list.length; M.sfx && M.sfx("move"); }
      },
      draw() {
        const ctx = M.ctx();
        ctx.drawImage(M.getc("regionmap", regionArt), 0, 0);
        for (const [a, b, kind] of ROADS) {
          const A = REGION.find(r => r.id === a), B = REGION.find(r => r.id === b); if (!A || !B || !seenR(A) || !seenR(B)) continue;
          const n = Math.max(Math.abs(B.x - A.x), Math.abs(B.y - A.y));
          for (let k = 0; k <= n; k++) { if (kind === "sea" && (k >> 2) % 2) continue; const x = A.x + (B.x - A.x) * k / n, y = A.y + (B.y - A.y) * k / n; M.rect(x - 1, y - 1, 3, 3, kind === "sea" ? "#f8f8f8" : kind === "rail" ? "#5a4a4a" : "#e8c070"); if (kind === "rail" && k % 4 === 0) M.rect(x - 2, y - 2, 5, 5, "#5a4a4a"); }
        }
        for (const r of REGION) {
          if (!seenR(r)) continue;
          if (r.route) { M.rect(r.x - 2, r.y - 2, 5, 5, "#c89848"); continue; }
          M.rect(r.x - 4, r.y - 4, 9, 9, "#283040"); M.rect(r.x - 3, r.y - 3, 7, 7, r === list[i] ? "#f8d030" : "#e04848"); M.rect(r.x - 3, r.y - 3, 7, 2, r === list[i] ? "#fff0a0" : "#f88080");
        }
        if (here && (t >> 4) % 2 === 0) { M.rect(here.x - 3, here.y - 13, 7, 6, "#e04848"); M.rect(here.x - 3, here.y - 8, 7, 3, "#f8d0a8"); M.rect(here.x - 1, here.y - 5, 3, 2, "#283040"); }
        M.box(0, 0, 240, 22); const sel = list[i];
        M.text(sel ? sel.name : "", 8, 6);
        M.box(0, 136, 240, 24); M.text(sel && sel.blurb ? sel.blurb : (here ? "You are here: " + here.name : ""), 8, 142);
      },
    });
  };
  function regionArt() {
    const c = document.createElement("canvas"); c.width = 240; c.height = 160; const x = c.getContext("2d");
    x.fillStyle = "#5878b8"; x.fillRect(0, 0, 240, 160);
    for (let y = 0; y < 160; y += 4) for (let i = (y >> 2) % 2 * 4; i < 240; i += 8) { x.fillStyle = "#6080c0"; x.fillRect(i, y, 4, 2); }
    // land: the mainland on the left, MCC Island, the snowy mountains and chocolate hills on the right
    const blob = (pts, fill, edge) => { x.fillStyle = edge; x.beginPath(); pts.forEach(([a, b], k) => k ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill(); x.save(); x.translate(0, 0); x.fillStyle = fill; x.beginPath(); pts.forEach(([a, b], k) => { const cx = 120, cy = 80; const dx = a < cx ? 2 : -2, dy = b < cy ? 2 : -2; k ? x.lineTo(a + dx, b + dy) : x.moveTo(a + dx, b + dy); }); x.closePath(); x.fill(); x.restore(); };
    blob([[20, 40], [70, 30], [140, 38], [150, 70], [120, 86], [80, 96], [70, 150], [22, 150], [14, 100]], "#88c060", "#e8d8a0");
    blob([[150, 86], [186, 84], [190, 112], [152, 116]], "#88c060", "#e8d8a0");
    blob([[96, 108], [140, 106], [148, 134], [100, 136]], "#88c060", "#e8d8a0");
    blob([[150, 14], [234, 10], [236, 96], [196, 98], [160, 64]], "#88c060", "#e8d8a0");
    x.fillStyle = "#f4f8ff"; for (const [a, b] of [[164, 30], [178, 22], [192, 30], [206, 20]]) { x.beginPath(); x.moveTo(a - 9, b + 9); x.lineTo(a, b - 4); x.lineTo(a + 9, b + 9); x.fill(); }
    x.fillStyle = "#8a5a34"; for (const [a, b] of [[206, 84], [222, 80], [226, 62]]) { x.beginPath(); x.arc(a, b, 5, Math.PI, 0); x.fill(); }
    x.fillStyle = "#5a9a48"; for (const [a, b] of [[60, 60], [80, 58], [30, 70], [40, 140], [120, 140], [174, 104]]) { x.fillRect(a, b, 4, 4); x.fillRect(a + 6, b + 2, 4, 4); }
    (M.regionExtra || []).forEach(fn => fn(x, blob));   // more land (the Old Call islands draw themselves here)
    return { w: 240, h: 160, d: x.getImageData(0, 0, 240, 160).data };   // M.getc wants a picture, not a canvas
  }
  // the Bagel Detector: beeps if something's hidden nearby and points you toward it
  M.keyItems.detect = async function () {
    const m = M.curMap(); if (!m) return;
    const P = M.P, hid = (m.def.hidden || []).filter(o => !M.flag("it:" + m.id + ":" + o.x + ":" + o.y));
    let best = null, bd = 1e9; for (const o of hid) { const d = Math.abs(o.x - P.x) + Math.abs(o.y - P.y); if (d < bd) { bd = d; best = o; } }
    M.sfx && M.sfx("tick");
    if (!best || bd > 10) { await say("{p} used the Bagel Detector..."); M.vo && M.vo("nothing", { chance: 0.7, cool: 60 }); await say("...Nothing. Not even a bagel."); return; }
    for (let k = 0; k < 3; k++) { M.sfx && M.sfx("spot"); await M.wait(12); }
    const dx = best.x - P.x, dy = best.y - P.y;
    if (bd === 0) { await say("BEEP BEEP BEEP! Something is hidden right under your feet! Press A to dig it up."); return; }
    P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
    await say(bd <= 1 ? "BEEPBEEPBEEP! It's right in front of you!" : bd <= 4 ? "BEEP! BEEP! Something's hidden close by, this way!" : "beep... beep... There's something hidden somewhere this way.");
  };
  M.keyItems.push = async () => { await say("Walk up to a big boulder and press A. With the Gorilla Grip, you can push it."); };
  M.keyItems.smash = async () => { await say("Face a cracked rock and press A to break it with the Pickaxe."); };
  M.keyItems.surf = async () => { await say("Face deep water and press A to swim in the Shark Onesie."); };

  /* ---------------- chapter 6: the end of the line ---------------- */
  Object.assign(LOOK, {
    brandon: { style: "short", hair: "#3a2a1a", shirt: "#e86bd0", pants: "#3a3a48", acc: "headset" },
    m3: { style: "long", hair: "#1a1a2a", shirt: "#00b4d8", pants: "#2a2a3a", acc: "headset" },
    ironkid: { style: "short", hair: "#d8a040", shirt: "#4a8ad8", pants: "#3a3a48" },
    operator: { style: "cap", hat: "#6a3a22", shirt: "#e8d8b0", pants: "#6a3a22", hair: "#3a2a1a" },
    spam: { style: "spiky", hair: "#f05aa0", shirt: "#3a1a4a", pants: "#2a1a30", acc: "glasses", pat: "logo", patC: "#f05aa0" },
    boss: { style: "spiky", hair: "#1a1020", shirt: "#3a1a4a", pants: "#1e1028", shoes: "#1a1a20", acc: "tophat", accC: "#1e1028", band: "#c83a3a", pat: "tie", tieC: "#c83a3a" },
    caller1: { style: "short", hair: "#5a3a1a", shirt: "#7a68b8", pants: "#3a3a48", acc: "headset" },
    caller2: { style: "long", hair: "#c87a3a", shirt: "#4ad6a0", pants: "#3a3a48", acc: "headset" },
    caller3: { style: "spiky", hair: "#2a2a34", shirt: "#e8a040", pants: "#3a3a48", acc: "headset" },
    farmer: { style: "cap", hat: "#e8c860", shirt: "#5a8a4a", pants: "#4a5a8a", hair: "#7a4a2a" },
  });
  D_CLASSES_ADD();
  function D_CLASSES_ADD() { if (DATA.CLASSES && !DATA.CLASSES.psychic) DATA.CLASSES.psychic = "Psychic"; }
  FLY.push(["chocolatetown", "Chocolatetown", 5, 13]);
  const ctNode = REGION.find(r => r.id === "chocolatetown"); if (ctNode) ctNode.maps = ["chocolatetown", "hersheypark", "kt_base", "kt_cabin", "hp_firstaid", "ct_center", "ct_mart", "ct_house1", "ct_house2", "gym6"];

  // the Harpy Express finishes its last voyage in Chocolatetown
  M.ride6 = async function () {
    await say("All aboard! Next stop, Chocolatetown! TOOT TOOOOT!", "Conductor");
    M.sfx && M.sfx("whistle");
    await M.fade(true, 30);
    M.setFlag("ch6Ride"); M.rebuild("harpy_hollow");
    await say("The Harpy Express rumbles over the last mountain...");
    await say("...and rolls down into a green valley. Suddenly, everything smells like chocolate.");
    await M.enter("chocolatetown", 9, 5, "down", { instant: true });
    await M.fade(false, 20);
    const c = S.npc("ct_conductor"); if (c) S.faceP(c);
    await say("Chocolatetown! Last stop! Everybody off!", "Conductor");
    await say("Well, that's it. The Last Voyage of the Harpy Express. Forty years, and it ended with a ghost, a snowball and you.", "Conductor");
    await say("Best last voyage ever. Go see Hersheypark. The gate's just up the street.", "Conductor");
  };
  // the train's empty after the last stop, and gone from Harpy Hollow
  for (const id of ["hx_car", "hx_dining", "hx_sleeper", "hx_cabin3"]) for (const n of MAPS[id].npcs) if (n.id !== "hxd_chef" && !n.hide) n.hide = "ch6Ride";
  MAPS.harpy_hollow.blds[0].when = () => !M.flag("ch6Ride");
  MAPS.harpy_hollow.npcs.find(n => n.id === "hh_master").talk = () => M.flag("ch6Ride") ? "The Harpy Express made it all the way to Chocolatetown. Last voyage complete. The tracks are quiet now." : M.flag("hxClear") ? "The tracks are clear! The Harpy Express can finish its last voyage." : "That snowball rolled down the mountain last night and parked itself right on the tracks. I swear it's grinning at me.";
  const winSay = HXW.W.say; HXW.W.say = () => M.flag("ch6Ride") ? "Chocolatetown. Even in here, everything smells like chocolate." : winSay();

  /* ---------------- Chocolatetown ---------------- */
  const KISS = { wrapped: "A streetlight shaped like a giant chocolate kiss, wrapped in silver foil.", bare: "A streetlight shaped like a giant chocolate kiss. This one's unwrapped. Every other one is." };
  MAPS.chocolatetown = {
    name: "Chocolatetown", town: 1, music: "choco",
    legend: {
      j: { t: "track", solid: 1, say: "The end of the line. The tracks stop here." }, h: { t: "ct_hedge", solid: 1 }, f: { t: "ct_flower", solid: 1, say: "Pink and white flowers. Even the flowers smell like chocolate here." },
      p: { t: "w_plat", say: "Chocolatetown Station. The very last stop." }, w: { t: "ct_walk" }, b: { t: "ct_brick" },
      W: { t: "ct_lampW", solid: 1, say: KISS.wrapped }, U: { t: "ct_lampU", solid: 1, say: KISS.bare },
      F: { t: "ct_fount", solid: 1, say: ["A fountain full of real, warm chocolate.", "A sign: \"PLEASE DO NOT DRINK FROM THE FOUNTAIN.\" Someone wrote under it: \"we know it's you, Bagel.\""] },
      S: { t: "sign", solid: 1, sign: 1 },
    },
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTTTTTTTTffffffffffffffT",
      "T..................f,,,,,,,,,,,,fT",
      "T..................f,,,,,,,,,,,,fT",
      "jjjjjjjjjjjjjjjjjjhf,,,,,,,,,,,,fT",
      "TpppppppppppppppppwwwwwwwwwwwwwwwT",
      "TwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwT",
      "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      "TwWwwwUwwwWwwwUwwwWwwwUwwwWwwwUwwT",
      "T..................wwww..........T",
      "T..................wFFw..........T",
      "T..................wFFw..........T",
      "T..................wwww..........T",
      "T..................wwww.........ST",
      "TwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwT",
      "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      "TwUwwwWwwwUwwwWwwwUwwwWwwwUwwwWwwT",
      "T..............===S..............T",
      "T..............===.hhhhhh,hhhhhh.T",
      "T..............===.h,,,,,,,,,,,h.T",
      "T..............===.h,ff,,,,,ff,h.T",
      "T............T.===.h,,,,,,,,,,,h.T",
      "T.....T.......S===.hhhhhh,hhhhhh.T",
      "TTT............h=h.............TTT",
      "TT.............h=h..............TT",
      "TTTTTTTTTTTTTTTT=TTTTTTTTTTTTTTTTT",
    ],
    blds: [
      { x: 2, y: 2, w: 14, h: 3, kind: "train", door: 7, engine: true, to: "hx_car", tx: 10, ty: 4, when: () => M.flag("ch6Ride") },
      { x: 23, y: 1, w: 6, h: 4, kind: "parkgate", door: 2, to: "hersheypark", tx: 2, ty: 29 },
      { x: 2, y: 9, w: 6, h: 4, kind: "bacenter", door: 3, to: "ct_center", tx: 7, ty: 8 },
      { x: 9, y: 9, w: 8, h: 5, kind: "chocworld", door: 3, to: "ct_mart", tx: 6, ty: 7 },
      { x: 25, y: 9, w: 7, h: 5, kind: "ctgym", door: 3, to: "gym6", tx: 5, ty: 15, lock: () => !M.flag("ktDone") && "A note on the door: \"At the park for the BAC meetup! Back soon. -Brandon\"" },
      { x: 2, y: 17, w: 5, h: 4, kind: "suburb", roof: "house", door: 2, chimney: 1, to: "ct_house1", tx: 4, ty: 6 },
      { x: 8, y: 17, w: 5, h: 4, kind: "suburb", roof: "green", door: 2, to: "ct_house2", tx: 4, ty: 6 },
    ],
    signs: [
      { x: 18, y: 17, text: "FARM ROAD\nSouth to the farmlands. The biggest sky in the BAC region." },
      { x: 14, y: 22, text: "CHOCOLATETOWN\nThe sweetest place in the BAC region." },
      { x: 32, y: 13, text: "CHOCOLATETOWN GYM\nLeader: BrandonMP611\nThe Inspirational Psychic" },
    ],
    hidden: [{ x: 30, y: 2, item: "luckybagel" }, { x: 2, y: 24, item: "sweettea" }],
    npcs: [
      { id: "ct_conductor", x: 10, y: 5, look: LOOK.conductor, dir: "down", show: "ch6Ride", name: "Conductor", talk: ["I'm retired now. I'm going to ride every coaster in Hersheypark. Slowly.", "Keep that Harpy Whistle safe. It's got forty years of TOOT TOOT in it."] },
      { id: "ct_kid", x: 5, y: 6, look: LOOK.kid, move: "wander", range: 2, talk: "The Harpy Express came in covered in snow! In Chocolatetown! It melted into chocolate puddles. ...Probably just puddles." },
      { id: "ct_w1", x: 21, y: 6, look: LOOK.woman, move: "turn", talk: ["Smell that? The whole town smells like chocolate.", "And the streetlights are shaped like Kisses! Wrapped, unwrapped, wrapped, unwrapped. All the way down the street."] },
      { id: "ct_gate", x: 22, y: 5, look: LOOK.operator, dir: "down", talk: () => M.flag("ktDone") ? "The park's back to normal! Well, as normal as a park made of chocolate gets." : "Hersheypark is right through that gate! Your Harpy Ticket has a free day pass on the back. Lucky!" },
      { id: "ct_fount", x: 19, y: 12, look: LOOK.granny, dir: "right", talk: "That fountain is full of real chocolate. Please don't drink from the fountain. Please. I'm asking nicely." },
      { id: "ct_old", x: 14, y: 14, look: LOOK.old, move: "turn", talk: "Back in my day we had one coaster. It was made of wood, and we LIKED it. It's still there. The Comet. Go ride it." },
      { id: "ct_gymkid", x: 30, y: 14, look: LOOK.kid2, move: "wander", range: 1, talk: () => (M.G.badges || []).includes(5) ? "You beat Brandon?! Was the Inspirational Quote Wall inspiring? I bet it was." : "Brandon's gym has an Inspirational Quote Wall. I read one quote and got so inspired I cleaned my room." },
      { id: "ct_farmer", x: 16, y: 23, look: LOOK.farmer, dir: "up", hide: "farmOpen", name: "Farmer", talk: farmerTalk },
      { id: "ct_garden", x: 24, y: 20, look: LOOK.granny, move: "wander", range: 1, talk: "This garden used to grow cocoa beans. Now it grows Snipsprouts. They keep trimming my hedges into weird shapes. One looks like Brandon." },
    ],
  };
  async function farmerTalk() {
    if (!(M.G.badges || []).includes(5) || !MAPS.route7) { await say("The farm road's closed. The crops out there grow really, really tall. Too tall. Come back later.", "Farmer"); return; }
    await say("Brandon told me you'd be coming. The farm road's open. Watch out, the crops out there grow really, really tall.", "Farmer");
    M.setFlag("farmOpen"); const f = S.npc("ct_farmer"); if (f) { await S.walk(f, "l"); S.remove(f); }
  }
  center("ct_center", "Chocolatetown", ["chocolatetown", 5, 13], { npcs: [
    { id: "ctc1", x: 11, y: 5, look: LOOK.tourist2, move: "wander", range: 1, talk: "I came to Hersheypark for the coasters. I came to the BAC Center because of the coasters." },
  ] });
  // Chocolate World: the store, a giant kiss, and the free chocolate tour ride
  MAPS.ct_mart = {
    name: "Chocolate World", outdoor: false, music: "mart",
    legend: {
      " ": VOID, A: wall("kt_wB"), W: wall("hx_win", "A big window. You can see the Kissing Tower from here."), a: wall("cw_shelf", "Candy, candy and more candy. Every shelf is a different flavor."), ".": floor("cw_floor"), X: floor("o_mat"),
      k: counter("b_counter", "The counter. There's a bowl of free samples. It's empty. It's always empty."), m: wall("cw_shelf", (x, y) => ["Chocolate bars, as far as the eye can see.", "A whole shelf of Kisses. Silver ones, gold ones, striped ones.", "Hot cocoa mix. \"Now with 20% more cocoa!\""][(x + y) % 3]),
      K: wall("cw_kiss", "A giant chocolate kiss, taller than you. Do not lick. There's a sign. And a guard."), T: wall("cw_tour", "The Chocolate Tour ride car. Talk to the guide to ride it."),
    },
    rows: [" AAAWAAAWAAA ", " aaaaaaaaaaa ", " kk......TT. ", " k...K...... ", " ..mm.mm.mm. ", " ........... ", " ..mm.mm.mm. ", " ........... ", " .....X..... "],
    warps: [{ x: 6, y: 8, to: "chocolatetown", tx: 12, ty: 14, dir: "down" }],
    npcs: [
      { id: "cw_clerk", x: 2, y: 3, look: { style: "bun", hair: "#6a3a22", shirt: "#8a5434", pants: "#3a2a20", acc: "cap" }, still: true, dir: "down", talk: async () => { await say("Welcome to Chocolate World! Everything's sweet here. Even the prices. ...Not really."); await M.shop(["callball", "greatcall", "ultracall", "largetea", "sweettea", "rejoin", "cheeseburger", "antidote", "aloe", "alarmclock", "handwarmer", "musclerub", "maxdnd", "leavecall", "zebrabread"]); } },
      { id: "cw_guide", x: 9, y: 3, look: LOOK.operator, dir: "down", name: "Tour Guide", talk: chocTour },
      { id: "cw_1", x: 4, y: 5, look: LOOK.tourist, move: "wander", range: 2, talk: "I took the Chocolate Tour six times. The singing cows get me every time." },
      { id: "cw_2", x: 9, y: 7, look: LOOK.kid2, dir: "up", talk: "Mom said I could pick ONE candy. I've been here for three hours." },
    ],
  };
  async function chocTour() {
    if (!(await M.yesno("Welcome to the Chocolate Tour! It's free. Want to ride?"))) { await say("Come back anytime! The cows will be waiting.", "Tour Guide"); return; }
    await say("You climb into the little red car. It rolls into a dark tunnel...");
    await M.fade(true, 16);
    await say("Cows appear on both sides. They start singing. \"MOOOO! Fresh milk for chocolate! MOOOO!\"");
    await say("One of the cows looks exactly like Mortimer. It is not Mortimer. Probably.");
    await say("Next, giant ovens roast cocoa beans. It smells AMAZING in here.");
    await say("The chocolate gets stirred for days. DAYS. It's like the BAC call, but chocolate.");
    await say("A sign: \"Fun fact: some say Kisses are named after the kissing sound the machine makes.\"");
    await M.fade(false, 16);
    await say("The car rolls back out into the store. That was the best free ride ever.");
    if (!M.flag("chocTour")) { M.setFlag("chocTour"); await say("And here's your free sample!", "Tour Guide"); await S.give("sweettea"); await say("We ran out of chocolate. It's a Sweet Tea. Sorry.", "Tour Guide"); }
  }
  apt("ct_house1", "Chocolatetown", ["chocolatetown", 4, 21], [
    { id: "cth1", x: 5, y: 4, look: LOOK.man, dir: "down", talk: async () => {
      await say("Brandon once said \"a Sonic cheeseburger\" in a BAC video. I haven't stopped thinking about it since.");
      if (!M.flag("ctBurger")) { M.setFlag("ctBurger"); await say("I made a bunch. You want some? They're sonic. I don't know what that means."); await S.give("cheeseburger", 2); return; }
      await say("Sonic cheeseburger. Sonic. Cheeseburger. It just sounds right.");
    } },
    { id: "cth2", x: 2, y: 3, look: LOOK.kid, dir: "left", talk: "My dad keeps making cheeseburgers. We've had cheeseburgers for dinner for nine days." },
  ]);
  apt("ct_house2", "Chocolatetown", ["chocolatetown", 10, 21], [
    { id: "cth3", x: 3, y: 4, look: LOOK.woman, dir: "right", talk: "My son ordered a Moon-Growing Kit. Just add water. We added water. We're still waiting for the moon." },
    { id: "cth4", x: 6, y: 5, look: LOOK.granny, dir: "left", talk: () => M.flag("ktDone") ? "A blimp! Over the park! With a big T on it! I dropped my knitting." : "I can see the Kissing Tower from my window. It goes up, spins around, comes down. I watch it all day." },
  ]);

  /* ---------------- Hersheypark ---------------- */
  const IRON_ASK = "Ask if they're Ironman?";
  function guest(id, x, y, look, line, no, o) {
    return Object.assign({ id, x, y, look, dir: "down", talk: async () => {
      for (const l of [].concat(typeof line === "function" ? line() : line)) await say(l);
      if (!M.flag("ironQuest") || M.flag("ironYes")) return;
      if (!(await M.yesno(IRON_ASK))) return;
      M.G.ironAsked = M.G.ironAsked || {}; M.G.ironAsked[id] = 1;
      for (const l of [].concat(no)) await say(l);
    } }, o || {});
  }
  async function coaster(name, flag, prize, lines) {
    if (!(await M.yesno("Ride " + name + "?"))) return;
    await say("You climb in and pull down the bar. CLICK. CLICK. CLICK...");
    M.vo && M.vo("readysetgo", { chance: 0.8, cool: 90 });
    M.music && M.music(null); M.shakeT = 220; M.sfx && M.sfx("run");
    for (const l of lines) await say(l);
    M.shakeT = 0; M.music && M.music(M.curMap().def.music);
    await say("The ride rolls back into the station. Your legs feel like jelly.");
    if (!M.flag(flag)) { M.setFlag(flag); await say("Hey, something fell out of somebody's pocket on the ride..."); await S.give(prize); }
  }
  MAPS.hersheypark = {
    name: "Hersheypark", outdoor: true, get music() { return M.flag("ktTakeover") && !M.flag("ktDone") ? "terrible" : "park"; },
    legend: {
      "=": { t: "hp_path" }, K: { t: "hp_wood", solid: 1, say: "The Comet: a wooden coaster from a long time ago. It still rattles like crazy." },
      I: { t: "hp_trackH", solid: 1, say: "Coaster track. Don't touch. It's moving fast." }, J: { t: "hp_trackV", solid: 1, say: "Coaster track. Don't touch. It's moving fast." },
      H: { t: "hp_trackHP" }, G: { t: "hp_trackVP" },
      Y: { t: "hp_lamp", solid: 1, say: "A green park lamp." }, Q: { t: "hp_trash", solid: 1, say: "A trash can. It smells like funnel cake." }, N: { t: "hp_bench", solid: 1, say: "A park bench. Someone carved \"BAC WAS HERE\" into it." },
      S: { t: "hp_sign", solid: 1, sign: 1 },
    },
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TKKKKKKKKKKKKKKKK......==..............T",
      "TKKKKKKKKKKKKKKKK..Q...==..............T",
      "T,,,,,,,,,,,,,===......==..............T",
      "T,,,,,,,,,,,,,===......================T",
      "TLLLLLLLLLLLLL===......================T",
      "T,,,,,,,,,,,,,===......==..............T",
      "T,,,,,,,,,,,,,===......==.........Q....T",
      "TLLLLLLLLLLLLL===......==..............T",
      "T,,,,,,,,,,,,,===......================T",
      "T,,,,,,,,,,,,,===......================T",
      "TLLLLLLLLLLLLL===......==..............T",
      "T,,Q,,,,N,,,,,===...Y..==.S.N........J.T",
      "T====================================G=T",
      "T====Y========================Y======G=T",
      "T........==............==............J.T",
      'T.JIIIIIIHHIIJ.........==."""""""""".J.T',
      'T.J""""""==""J.........==."""""""""".J.T',
      'T.J""""""==""J.........==============J.T',
      'T.J""""""==""J.........==============J.T',
      'T.J""""""==""J.........==............J.T',
      'T.J""""""==""J.........==............J.T',
      'T.J""""""==""J.=======.==."""".......J.T',
      'T.J""""""==""J.=======.==."""".......J.T',
      'T.J""""""==""J....=....==.""""...=...J.T',
      'T.JIIIIIIHHIIJS...=....==.""""T..=...J.T',
      "T========================..........T.J.T",
      "T=====Y=========N========......T.....J.T",
      "T============..........==............J.T",
      "T============..T....T..==IIIIIIIIIIIIJ.T",
      "T====..................==..............T",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    blds: [
      { x: 16, y: 15, w: 5, h: 7, kind: "kisstower", door: 2, to: "kt_base", tx: 6, ty: 7, lock: () => !M.flag("ktTakeover") && "The Kissing Tower. A sign: \"CLOSED TODAY FOR A PRIVATE EVENT.\"" },
      { x: 31, y: 20, w: 5, h: 4, kind: "firstaid", door: 2, to: "hp_firstaid", tx: 5, ty: 6 },
      { x: 26, y: 1, w: 3, h: 3, kind: "booth", sign: "RINGS", say: ["RING TOSS! Land a ring on a bottle and win a prize!", "Every ring bounces off. Every single one. Is that physics?"] },
      { x: 30, y: 1, w: 3, h: 3, kind: "booth", sign: "DICE", c1: "#5a7ac8", say: "A dice game booth. Twenty-sided dice everywhere." },
      { x: 34, y: 1, w: 4, h: 3, kind: "booth", sign: "FUNNEL CAKE", c1: "#f8c030", say: "The funnel cake stand. The smell alone is worth the trip." },
      { x: 27, y: 6, w: 4, h: 3, kind: "carousel", say: ["The carousel. The horses go up and down, around and around.", "One horse has a little bagel painted on its saddle."] },
      { x: 32, y: 6, w: 3, h: 3, kind: "booth", sign: "POP!", c1: "#88c048", say: "BALLOON POP! Throw a dart and pop a balloon! ...The darts are made of foam." },
    ],
    signs: [
      { x: 14, y: 25, text: "CANDYMONIUM\nThe sweetest coaster in the park. Hold on to your snacks!" },
      { x: 26, y: 12, text: "MIDWAY\nGames! Prizes! Funnel cake!\nKissing Tower: straight ahead." },
    ],
    warps: [1, 2, 3, 4].map(x => ({ x, y: 30, to: "chocolatetown", tx: 25, ty: 5, dir: "down" })),
    wild: { grass: { lv: [32, 36], mons: [["cocoadrop", 30], ["loopython", 16], ["hornut", 16], ["dicelet", 14], ["mimesk", 10], ["pastrino", 8], ["snipsprout", 4], ["petalien", 2]] } },
    items: [{ x: 12, y: 17, item: "ultracall" }, { x: 38, y: 30, item: "sweettea" }, { x: 1, y: 9, item: "rejoin" }],
    hidden: [{ x: 1, y: 4, item: "luckybagel" }, { x: 38, y: 1, item: "maxrejoin" }, { x: 3, y: 24, item: "rejoin" }, { x: 36, y: 25, item: "luckybagel" }],
    triggers: [
      { x: 1, y: 26, w: 12, h: 4, flag: "rival5Done", run: rival5 },
      { x: 14, y: 3, w: 3, h: 2, flag: "bbDone", when: () => M.flag("rival5Done"), run: stampede },
    ],
    npcs: [
      // the BAC meetup, up on the hill
      { id: "hill_brandon", x: 11, y: 3, look: LOOK.brandon, dir: "right", show: "rival5Done", hide: "bbDone", name: "BrandonMP611", talk: "Come on up! Everyone's here!" },
      { id: "hill_bagel", x: 9, y: 4, look: LOOK.bagel, dir: "right", show: "rival5Done", hide: "bbDone", name: "Bagel", talk: "Hey look! It's {p}!" },
      { id: "hill_c1", x: 6, y: 3, look: LOOK.caller1, dir: "right", show: "rival5Done", hide: "bbDone", talk: "Best meetup ever." },
      { id: "hill_c2", x: 4, y: 4, look: LOOK.caller2, dir: "right", show: "rival5Done", hide: "bbDone", talk: "We've been up here for an hour. Brandon keeps grinning at everyone. It's suspicious." },
      { id: "hill_c3", x: 7, y: 4, look: LOOK.caller3, dir: "up", show: "rival5Done", hide: "bbDone", talk: "The Comet is SO loud from up here." },
      // ride operators
      { id: "op_candy", x: 14, y: 24, look: LOOK.operator, dir: "left", name: "Ride Operator", talk: () => coaster("Candymonium", "rideCandy", "sweettea", ["WHOOOOSH! Down the first drop!", "The track twists around the flower garden. You can smell chocolate the whole way down!", "AAAAAAAAAAAAAH!"]) },
      { id: "op_comet", x: 17, y: 3, look: LOOK.operator, dir: "left", name: "Ride Operator", talk: () => coaster("the Comet", "rideComet", "luckybagel", ["The old wooden coaster rattles like crazy. CLACKETY CLACKETY CLACK!", "Your teeth are rattling. Your bones are rattling. Your BACemon are rattling.", "WOOOOOOOAH!"]) },
      { id: "op_sky", x: 36, y: 15, look: LOOK.operator, dir: "right", name: "Ride Operator", talk: () => coaster("Skyrush", "rideSky", "ultracall", ["Skyrush launches you straight up into the sky! For a second, you're floating.", "You can see all the way to Harpy Hollow from up here! ...Probably.", "AAAAAAAAAAAAAAAAH!"]) },
      // the midway
      { id: "m3", x: 31, y: 4, look: LOOK.m3, dir: "down", name: "M3tronette", talk: diceGame },
      { id: "hp_rings", x: 27, y: 4, look: LOOK.vendor, dir: "down", talk: "Step right up! Ring toss! Every ring a winner! ...Every ring a winner at bouncing off." },
      { id: "hp_funnel", x: 35, y: 4, look: LOOK.chef, dir: "down", name: "Funnel Cake Stand", talk: async () => { await say("Funnel cakes! Hot and fresh! Also drinks. Mostly drinks. The funnel cakes are just for smelling.", "Funnel Cake Stand"); await M.shop(["icedtea", "largetea", "sweettea", "cheeseburger", "pastrino", "mochachilla"]); } },
      // trainers
      { id: "hp_t1", x: 6, y: 6, look: LOOK.tourist, dir: "down", sight: 2, trainer: { id: "hp_t1", cls: "coaster", name: "Rory", team: [["loopython", 34], ["loopython", 35]], money: 840, intro: "I've ridden every coaster in the park! Twice! Battle me while my legs still work!", lose: "My head's still spinning from the Comet.", after: "Jump down the hill! It's faster than walking. Like a coaster, but you're the coaster." } },
      { id: "hp_t2", x: 10, y: 9, look: LOOK.kid, dir: "left", sight: 3, trainer: { id: "hp_t2", cls: "kid", name: "Ty", team: [["dicelet", 34], ["mimesk", 35]], money: 280, intro: "I'm not tall enough for the big coasters, but I'm tall enough to battle!", lose: "I'm going to be SO tall next year.", after: "The hill is the best spot in the park. You can see everything from up there." } },
      { id: "hp_t3", x: 32, y: 10, look: LOOK.tourist2, dir: "left", sight: 3, trainer: { id: "hp_t3", cls: "tourist", name: "Pam", team: [["cocoadrop", 34], ["hornut", 35]], money: 1050, intro: "I won a giant plush bagel! Want to battle for it? No? Battle anyway!", lose: "Okay, the plush bagel stays with me.", after: "The dice game is run by someone called the DNDemon. They're actually really nice." } },
      { id: "hp_t4", x: 34, y: 19, look: LOOK.jogger, dir: "left", sight: 3, trainer: { id: "hp_t4", cls: "coaster", name: "Lee", team: [["loopython", 35], ["cocoadrop", 35], ["hornut", 36]], money: 900, intro: "Skyrush is the best coaster here and I'll battle anyone who disagrees!", lose: "Fine. Candymonium is also good.", after: "If you ride every coaster, you might find stuff people dropped. I found a sandwich once. Still good." } },
      { id: "hp_t5", x: 28, y: 23, look: LOOK.girl, dir: "up", sight: 2, trainer: { id: "hp_t5", cls: "tourist", name: "Kim", team: [["pastrino", 35], ["petalien", 36]], money: 1080, intro: "Shh! I'm trying to catch a rare BACemon in the flower beds!", lose: "Aww, you scared it away. Kidding. GG.", after: "I saw a little green alien BACemon in these flowers once. Just once." } },
      // Ironman?
      guest("g1", 5, 27, LOOK.man, "We came for the coasters. My kids came for the funnel cake. I came for the bench.", "No. I'm a dad. Dads aren't Ironman. Dads are dads."),
      guest("g2", 12, 28, LOOK.woman, "I've ridden Candymonium eleven times today.", "No. But I've been asked that eleven times today."),
      guest("g3", 20, 13, LOOK.old, "Back in my day, the Comet was the fastest coaster in the world. It still feels like it.", "Do I LOOK like Ironman? ...Don't answer that."),
      guest("g4", 28, 5, LOOK.tourist, "These games are rigged. I've spent forty coins trying to win a plush bagel.", "No. I'm a funnel cake enthusiast."),
      guest("g5", 36, 10, LOOK.jogger, "I'm power-walking the whole park. Twelve laps.", "Not today. Maybe tomorrow."),
      guest("g6", 27, 18, LOOK.girl, "The flower gardens are full of BACemon! I saw a Cocoadrop melt in the sun.", "I wish!"),
      guest("g7", 21, 26, LOOK.suit2, "I'm here for a business meeting. In a theme park. Don't ask.", "I'm Ironmaybe. ...Wait, that's a BACemon, isn't it? Never mind."),
      guest("g8", 30, 13, LOOK.artist, "I'm painting the Kissing Tower. This is my fortieth painting of it.", "No. Ironman can't paint. I can paint."),
      guest("g9", 8, 14, LOOK.kid2, "I'm too short for Skyrush. I'm EXACTLY too short.", "Nope! I'm a kid!"),
      guest("g10", 14, 20, LOOK.hiker, "I'm hiking the park. The hill by the wooden coaster counts as a mountain.", "...Who's asking?"),
      { id: "ironkid", x: 21, y: 24, look: LOOK.ironkid, dir: "up", name: "Kid", talk: ironKid },
      // Team Terrible at the Kissing Tower
      { id: "kt_g1", x: 18, y: 22, look: LOOK.grunt, dir: "down", sight: 3, show: "ktTakeover", hide: "ktDone", trainer: { id: "kt_g1", cls: "grunt", name: "", team: [["toxiwac", 36], ["lagcoon", 36]], money: 720, intro: "The Kissing Tower is closed! For Team Terrible business!", lose: "Ugh. Fine. Go up. You'll regret it.", after: "The boss is up there. He's been waiting for you.",
        onWin: async () => { const g = S.npc("kt_g1"); if (g) await S.walk(g, "l"); } } },
      { id: "kt_g2", x: 20, y: 23, look: LOOK.grunt, dir: "left", sight: 2, show: "ktTakeover", hide: "ktDone", trainer: { id: "kt_g2", cls: "grunt", name: "", team: [["kaboombox", 37]], money: 740, intro: "Hey! No cutting the line!", lose: "I hate lines anyway.", after: "Even villains have to wait in line for the Kissing Tower." } },
    ],
  };
  async function rival5() {
    const right = M.P.x + 3 <= 12, bg = S.spawn({ id: "bagel5", x: right ? M.P.x + 3 : M.P.x - 3, y: M.P.y, look: LOOK.bagel, dir: right ? "left" : "right", name: "Bagel" });
    M.music && M.music("rival");
    await S.emote(bg); await S.walk(bg, (right ? "l" : "r").repeat(2));
    S.faceP(bg);
    await say("HEY LOOK! It's {p}!", "Bagel");
    await say("You came on the Harpy Express? I came on a bus. The bus was not a mystery.", "Bagel");
    await say("Welcome to Hersheypark! It's a BAC meetup! Everyone's here!", "Bagel");
    await say("But first, let's see how strong you got. Battle!", "Bagel");
    const fin = { bacorn: "committree", sizzlet: "searhog", ravepup: "ravershark" }[M.G.rival] || "searhog";
    const r = await S.battle({ id: "rival5", cls: "rival", name: "Bagel", portrait: "bagel", team: [["megaphowl", 37], ["everybagel", 37], ["voltabby", 36], ["cocoadrop", 36], [fin, 39]], money: 1950, music: "rival",
      lose: "Whoa. You're on a whole different level.", win: "Bagel approved! The meetup magic is real!" });
    if (r !== "win") { S.remove(bg); return; }   // you lost: you blacked out to the Center (like any trainer battle), and Bagel is back here for a rematch
    M.setFlag("rival5Done");
    await say(r === "win" ? "Okay, you're really, REALLY good. Like, Champion good." : "GG! Don't worry, the coasters will cheer you up.", "Bagel");
    await say("Everyone's up on the hill by the old wooden coaster. Come find us!", "Bagel");
    await say("Oh! And we've been asking everybody in the park if they're Ironman. Nobody's said yes yet. Try it!", "Bagel");
    M.setFlag("ironQuest");
    await S.walk(bg, "uu"); S.remove(bg);
    if (!(M.nuzOn && M.nuzOn())) S.heal();   // (a Nuzlocke run: no free heal after a rival battle, so it carries over)
    M.music && M.music("park");
  }
  async function ironKid() {
    if (M.flag("ironYes")) { await say("I'm Ironman. Don't tell anyone. ...Except everyone.", "Ironman"); return; }
    await say("The kid is staring up at the Kissing Tower.");
    if (!M.flag("ironQuest")) return;
    if (!(await M.yesno(IRON_ASK))) return;
    const asked = Object.keys(M.G.ironAsked || {}).length;
    if (asked < 5) { await say("The kid looks you up and down very seriously."); await say("...Ask me later.", "Kid"); return; }
    await say("The kid turns around and looks you right in the eye.");
    M.music && M.music(null);
    await say("\"Yes.\"", "Kid");
    M.sfx && M.sfx("spot");
    const k = S.npc("ironkid"); if (k) await S.emote(k);
    await say("Everyone nearby stops and stares.");
    await say("......");
    await say("HE SAID YES. IT'S IRONMAN!");
    M.sfx && M.sfx("badge");
    await say("Everyone is in awe.");
    await say("This is my sidekick. He wants to go with you. Ironmen help people.", "Ironman");
    const m = BATTLE.mk("ironmaybe", 30, { met: { map: "Hersheypark", lv: 30 } });
    const where = M.addMon(m); M.setFlag("ironYes"); M.sfx && M.sfx("keyitem");
    await say("{p} got an Ironmaybe!" + (where.where === "box" ? " It was sent to the PC." : ""));
    await say("Take good care of him. Someday he'll be an Ironyes.", "Ironman");
    M.music && M.music(M.curMap().def.music);
  }
  async function diceGame() {
    if (!M.flag("metM3")) { M.setFlag("metM3"); await say("Hi! I'm M3tronette. The DNDemon. I run the dice game!", "M3tronette"); }
    if (!(await M.yesno("Roll the twenty-sided die? Roll a natural 20 to win a prize!"))) { await say("The dice will be here. They're always here.", "M3tronette"); return; }
    M.sfx && M.sfx("shake"); await M.wait(30); M.sfx && M.sfx("shake"); await M.wait(30);
    const n = 1 + Math.floor(Math.random() * 20);
    await say("The die rolls... and lands on " + n + "!");
    if (n === 20) {
      M.sfx && M.sfx("levelUp");
      await say("NATURAL 20! CRITICAL SUCCESS!", "M3tronette");
      if (!M.flag("nat20")) {
        M.setFlag("nat20");
        await say("That's the best roll there is. You win my favorite prize. A Dicelet!", "M3tronette");
        const where = M.addMon(BATTLE.mk("dicelet", 30, { met: { map: "Hersheypark", lv: 30 } })); M.sfx && M.sfx("keyitem");
        await say("{p} got a Dicelet!" + (where.where === "box" ? " It was sent to the PC." : ""));
        await say("It always lands on the number it wants. Just like me.", "M3tronette");
      } else { await say("Another one! You're a natural. Here, take this.", "M3tronette"); await S.give("ultracall"); }
      return;
    }
    if (n === 1) { await say("Natural 1. Critical fail. The die bounces into a funnel cake.", "M3tronette"); return; }
    await say(n >= 15 ? "So close! Roll again?" : "Not bad, not great. That's dice for you.", "M3tronette");
  }
  async function stampede() {
    const br = S.npc("hill_brandon"), bg = S.npc("hill_bagel"), cs = ["hill_c1", "hill_c2", "hill_c3"].map(S.npc).filter(Boolean);
    if (!br || !bg) return;
    S.face(M.P, "left");
    await say("{p}! You found the meetup! Welcome to Hersheypark!", "BrandonMP611");
    await say("I'm BrandonMP611. I own BAC. Well, the Discord. Same thing. And this is my Pet Alien.", "BrandonMP611");
    await say("Brandon holds up a little green plush alien. It has a very serious face.");
    await say("He says hi. He also says he's very happy you're here.", "BrandonMP611");
    await say(M.flag("ironYes") ? "{p} found IRONMAN! For real! A kid said yes!" : "Did you find Ironman yet? Somebody in this park HAS to be Ironman.", "Bagel");
    await say("Okay, everybody. Since {p} is new to the meetup... we have a tradition.", "BrandonMP611");
    await say("Brandon takes a really, really deep breath.");
    M.music && M.music(null);
    await say("BEANSTALK BARBER!!!", "BrandonMP611");
    for (const n of [br, bg, ...cs]) S.emote(n);
    await M.wait(30);
    await say("AAAAAAAAAAAAAAAH!", "Everyone");
    M.shakeT = 160; M.sfx && M.sfx("run");
    for (const n of [br, bg, ...cs]) { n.speed = 2; n.dir = "down"; }
    await Promise.all([S.walk(br, "dddddddddd"), S.walk(bg, "ddddd"), ...cs.map((c, i) => S.walk(c, "ddddddddd".slice(i)))]);
    for (const c of [br, ...cs]) S.remove(c);
    await say("Everyone runs down the hill as fast as they can...");
    await say("...and Bagel trips over a Cocoadrop rolling down the hill!");
    M.sfx && M.sfx("hitSuper"); M.shakeT = 30;
    await S.walk(bg, "ddd");
    await say("CRASH!");
    await say("OWWWWWWWWWWWW!", "Bagel");
    await say("My arm! My RIGHT arm!", "Bagel");
    await say("BAGEL! First Aid! Everybody, to First Aid!", "BrandonMP611");
    await M.fade(true, 24);
    S.remove(bg);
    M.setFlag("bbDone");
    await M.enter("hp_firstaid", 5, 6, "up", { instant: true });
    M.music && M.music("center");
    await M.fade(false, 24);
    await say("Good news: he's going to be just fine.", "Nurse");
    await say("Bad news: his right arm is broken. He'll need a sling for a few weeks.", "Nurse");
    await say("My RIGHT arm! That's my Call Ball throwing arm!", "Bagel");
    await say("...I guess I'm a lefty now. Bagel approved. Kind of.", "Bagel");
    await say("Sorry, Bagel. Beanstalk Barber is BAC tradition. Somebody yells it, and everybody runs downhill as fast as they can.", "BrandonMP611");
    await say("Why do we even do that?", "Bagel");
    await say("Nobody remembers.", "BrandonMP611");
    await say("{p}, come here. I'm not going to be gripping anything for a while.", "Bagel");
    await say("The barista at the Vanilla Gorilla gave me this. It's a Gorilla Grip. It lets you push big boulders around.", "Bagel");
    await S.give("grip");
    await say("Push some boulders for me. With both arms. Show off.", "Bagel");
    M.sfx && M.sfx("error"); M.music && M.music("terrible");
    await say("DING DONG! The park speakers crackle.");
    await say("ATTENTION, HERSHEYPARK GUESTS. This is your new park owner speaking.", "Speaker");
    await say("Team Terrible has taken over the Kissing Tower. Please enjoy the rest of your day. MWAHAHAHA!", "Speaker");
    await say("Team Terrible?! At the MEETUP?!", "BrandonMP611");
    await say("{p}, I'll get everybody in the park somewhere safe. Can you check out the Kissing Tower?", "BrandonMP611");
    await say("Go! And be careful. Inspirational, but careful.", "BrandonMP611");
    const b2 = S.npc("fa_brandon"); if (b2) { await S.walk(b2, "dd"); S.remove(b2); }
    M.setFlag("ktTakeover");
  }
  // First Aid
  MAPS.hp_firstaid = {
    name: "First Aid", outdoor: false, music: "center",
    legend: { " ": VOID, A: wall("fa_wT"), a: wall("fa_wB", "A poster: \"WALK, DON'T RUN. Especially downhill.\""), ".": floor("fa_floor"), X: floor("fa_floor"),
      T: wall("fa_bedT", "A comfy cot with fresh sheets."), b: wall("fa_bedB", "A comfy cot with fresh sheets."), C: wall("fa_cab", "Bandages, ice packs, and a whole box of slings. They get a lot of slings here."), c: wall("fa_curt", "A curtain on a rail."), k: counter("b_counter", "The First Aid desk.") },
    rows: [" AAAAAAAAA ", " aaaaaaaaa ", " T.T.T.cCC ", " b.b.b.c.. ", " ......... ", " .....kkk. ", " ......... ", " ....X.... "],
    warps: [{ x: 5, y: 7, to: "hersheypark", tx: 33, ty: 24, dir: "down" }],
    npcs: [
      { id: "fa_nurse", x: 7, y: 4, look: LOOK.nurse, dir: "down", name: "Nurse", talk: async () => { await say("Let me patch up your BACemon, too.", "Nurse"); M.sfx && M.sfx("heal"); await M.wait(60); S.heal(); await say("All better! Now please, walk. Don't run.", "Nurse"); } },
      { id: "fa_bagel", x: 1, y: 2, look: LOOK.bagel, still: true, dir: "down", show: "bbDone", name: "Bagel", talk: async () => {
        if (!M.flag("ktDone")) { await say("I'm fine! Totally fine. Go check out the Kissing Tower. I'll just be here. Lefty-ing.", "Bagel"); return; }
        await say("I heard what happened up there. Timrek wants to end The Call? Forever?", "Bagel");
        await say("Not on my watch. Well, not on my LEFT arm's watch. You've got this, {p}.", "Bagel");
      } },
      { id: "fa_brandon", x: 4, y: 3, look: LOOK.brandon, dir: "left", show: "bbDone", hide: "ktTakeover", name: "BrandonMP611", talk: "Beanstalk Barber is a sacred tradition. Even if nobody remembers why." },
      { id: "fa_kid", x: 2, y: 6, look: LOOK.kid2, dir: "up", talk: "I fell off the carousel. The horse didn't even move. I'm okay." },
    ],
  };
  // the Kissing Tower
  MAPS.kt_base = {
    name: "Kissing Tower", outdoor: false, get music() { return M.flag("ktDone") ? "park" : "terribleBase"; },
    legend: { " ": VOID, A: wall("kt_wT"), a: wall("kt_wB", "A poster: \"KISSING TOWER: 250 feet up, all the way around!\""), ".": floor("kt_floor"), r: wall("kt_rail", "The line for the Kissing Tower. Even Team Terrible waited in it."), L: floor("kt_lift"), X: floor("t_mat") },
    rows: [" AAAAAAAAAAA ", " aaaaaLaaaaa ", " ........... ", " .rrrrrr.... ", " ........... ", " ....rrrrrr. ", " ........... ", " ........... ", " .....X..... "],
    warps: [{ x: 6, y: 8, to: "hersheypark", tx: 18, ty: 22, dir: "down" }],
    triggers: [{ x: 6, y: 1, run: async () => { M.sfx && M.sfx("door"); await say("The lift doors close. Up you go..."); await M.enter("kt_cabin", 6, 4, "up"); } }],
    items: [{ x: 11, y: 7, item: "rejoin" }],
    npcs: [
      { id: "kt_spam", x: 6, y: 2, look: LOOK.spam, dir: "down", sight: 4, hide: "tr:admin_spam", name: "Admin Spam", trainer: { id: "admin_spam", cls: "admin", name: "Spam", team: [["toxiwac", 38], ["kaboombox", 38], ["lagbandit", 40]], money: 2400, items: ["largetea", "largetea"], ai: 1,
        intro: "SPAM SPAM SPAM! I'm Admin Spam! I flood the chat for Team Terrible! Nobody gets up this tower!", lose: "SPAM... spam... spam.", after: "Fine. Go up. The boss wanted to meet you anyway.",
        onWin: async () => { await say("Fine. Go up. The boss wanted to meet you anyway.", "Admin Spam"); const s = S.npc("kt_spam"); if (s) await S.walk(s, "rr"); } } },
      { id: "kt_spam2", x: 8, y: 2, look: LOOK.spam, dir: "left", show: "tr:admin_spam", hide: "ktDone", name: "Admin Spam", talk: "Go on. The boss is waiting. I'm going to spam the chat about how unfair this is." },
      { id: "kt_np", x: 2, y: 4, look: LOOK.normalguy, dir: "right", sight: 3, hide: "ktDone", name: "Normal Passenger", trainer: { id: "kt_np", cls: "grunt", name: "", team: [["lagbandit", 35], ["toxiwac", 36], ["bombacon", 36]], money: 720,
        intro: "Oh, hey. It's me. The normal passenger. My vacation's over, so I'm back to being terrible.", lose: "I need another vacation.", after: "The boss doesn't know I was on that train. Please don't tell him." } },
      { id: "kt_g3", x: 10, y: 6, look: LOOK.grunt, dir: "left", sight: 3, hide: "ktDone", trainer: { id: "kt_g3", cls: "grunt", name: "", team: [["gasmasque", 36], ["lagcoon", 37]], money: 740, intro: "The boss is upstairs! You can't go up there!", lose: "You're going up there, aren't you.", after: "He's been practicing his evil laugh all morning." } },
    ],
  };
  MAPS.kt_cabin = {
    name: "Kissing Tower", outdoor: false, get music() { return M.flag("ktDone") ? "park" : "boss"; },
    legend: { " ": VOID, W: wall("kt_win", () => M.flag("ktDone") ? "You can see the whole park from up here. Everyone's back on the rides." : "You can see the whole park from up here. Everyone down there looks tiny."), ".": floor("kt_floor"), C: wall("kt_core", "The middle of the tower. The cabin turns around it."), L: floor("kt_lift") },
    rows: [" WWWWWWWWWWW ", " W.........W ", " W....CC...W ", " W....CC...W ", " W.........W ", " WWWWWLWWWWW "],
    triggers: [{ x: 6, y: 5, run: async () => { M.sfx && M.sfx("door"); await say("The lift goes back down..."); await M.enter("kt_base", 6, 2, "down"); } }],
    hidden: [{ x: 10, y: 1, item: "luckybagel" }],
    npcs: [{ id: "boss", x: 3, y: 1, look: LOOK.boss, dir: "up", show: "ktTakeover", hide: "ktDone", name: "???", talk: "..." }],
    onEnter: bossScene,
  };
  async function bossScene() {
    if (!M.flag("ktTakeover") || M.flag("ktDone")) return;
    const t = S.npc("boss"); if (!t) return;
    await M.wait(30);
    await say("A man in a purple suit and a tall hat is standing at the window, looking down at the park.");
    await say("So. You're the kid who keeps getting in my way.", "???");
    S.faceP(t); await S.emote(t);
    await say("The spoon factory. The hotel. And now my tower.", "???");
    M.vo && M.vo("watching");
    await say("Allow me to introduce myself. I am TIMREK. TIMREK THE TERRIBLE!", "Timrek");
    await say("Look at them down there. The BAC. Laughing. Riding coasters. Running downhill for no reason. Being NICE to each other.", "Timrek");
    await say("Do you know how long their Call has been going? Four million seconds. Forty-six days. Nobody has hung up. It makes me SICK.", "Timrek");
    await say("Before BAC, there was WAC. We Are Committed. And everybody was committed... to ME.", "Timrek");
    await say("Then they all left to start a nicer call. A happier call. A call without me.", "Timrek");
    await say("So here's my plan. I'm going to drop The Call. Forever. No Call, no BAC.", "Timrek");
    await say("And everyone will come crawling back to the good old WAC days.", "Timrek");
    await say("Today was just a test. My Lab is almost ready. And when it is... CLICK. Call ended.", "Timrek");
    await say("Ah. My ride is here.", "Timrek");
    await say("A huge purple blimp with a big T on it floats up to the window.");
    await S.walk(t, "l"); M.sfx && M.sfx("door"); S.remove(t);
    await say("Goodbye, kid! Enjoy the park while you still have a Call to come home to! MWAHAHAHAHA!", "Timrek");
    await say("The blimp floats away over the coasters and disappears into the clouds.");
    M.setFlag("ktDone"); M.music && M.music(null);
    await M.fade(true, 24);
    await M.enter("hersheypark", 18, 22, "down", { instant: true });
    M.music && M.music("park");
    await M.fade(false, 24);
    const br = S.spawn({ id: "br_after", x: 18, y: 26, look: LOOK.brandon, dir: "up", name: "BrandonMP611" });
    await S.walk(br, "uuu"); S.faceP(br);
    await say("{p}! Was that a BLIMP? With a T on it?", "BrandonMP611");
    await say("Timrek... I know that name. He ran WAC, the old group. Before BAC. It was kind of terrible.", "BrandonMP611");
    await say("And now he wants to end The Call? Forever? The Call is all of us. It's forty-six days of us.", "BrandonMP611");
    await say("Okay. Deep breath. Inspirational thought: the best way to protect The Call is to get stronger.", "BrandonMP611");
    await say("Come find me at my gym in Chocolatetown. I'll make sure you're ready for whatever comes next.", "BrandonMP611");
    await S.walk(br, "ddd"); S.remove(br);
  }

  /* ---------------- Gym 6: Brandon's Inspirational Quote Wall (Psychic) ---------------- */
  // five rooms floating in space; each quote is missing a word, and the pad with the right word takes you on
  const G6 = [
    { x: 1, y: 9, pads: ["FORTH", "COMMITTED", "READY"], ok: 1, quote: ["BRANDON'S INSPIRATIONAL QUOTE #1:", "\"Every call starts with one person saying hello. We are Back And ___!\""] },
    { x: 11, y: 9, pads: ["BATMAN", "A BAGEL", "IRONMAN"], ok: 2, quote: ["INSPIRATIONAL QUOTE #2:", "\"Never stop asking questions. Like: is that ___?\""] },
    { x: 21, y: 9, pads: ["ZEBRA", "BANANA", "GARLIC"], ok: 0, quote: ["INSPIRATIONAL QUOTE #3:", "\"Life is like the most delicious dessert of BAC: Baked ___ Bread. Nobody knows what's in it.\""] },
    { x: 11, y: 1, pads: ["HEDGEHOG", "BOOM", "CHEESEBURGER"], ok: 2, quote: ["INSPIRATIONAL QUOTE #4:", "\"Fuel your dreams. I run on a sonic ___.\""] },
    { x: 21, y: 1, quote: ["INSPIRATIONAL QUOTE #5:", "\"You made it to the top of the wall. That's inspirational.\" -Brandon"] },
  ];
  const g6Arrive = k => k === 0 ? [5, 15] : [G6[k].x + 4, G6[k].y + 5];
  async function g6Warp(k) {
    M.sfx && M.sfx("spot"); await M.fade(true, 8, "#ffffff");
    const [x, y] = g6Arrive(k); await M.enter("gym6", x, y, "up", { instant: true });
    await M.fade(false, 8, "#ffffff");
  }
  async function g6Pad(room, k) {
    const R = G6[room];
    await say("The pad glows. It says: " + R.pads[k] + ".");
    if (!(await M.yesno("Is that the missing word?"))) { await S.walkP("d"); return; }
    if (k === R.ok) { await g6Warp(room + 1); return; }
    await say("WRONG! The pad flashes red and sends you back to the start.");
    await g6Warp(0);
  }
  const g6Triggers = [];
  G6.forEach((R, room) => { if (R.pads) [1, 4, 7].forEach((dx, k) => g6Triggers.push({ x: R.x + dx, y: R.y + 3, run: () => g6Pad(room, k) })); });
  g6Triggers.push({ x: 25, y: 7, run: async () => { await say("This pad goes back to the entrance."); if (await M.yesno("Ride it?")) await g6Warp(0); else await S.walkP("u"); } });
  MAPS.gym6 = {
    name: "Chocolatetown Gym", outdoor: false, music: "gymBuilding",
    legend: {
      v: { t: "g6_void", solid: 1 }, A: wall("g6_wT"), a: wall("g6_wB"), ".": floor("g6_floor"), X: floor("t_mat"),
      q: wall("g6_quote", (x, y) => { const R = G6.find(r => x >= r.x && x < r.x + 9 && y >= r.y && y < r.y + 7); return R ? R.quote : "A plaque."; }),
      "1": floor("g6_pad"), "2": floor("g6_pad"), "3": floor("g6_pad"), e: floor("g6_pad"), g: wall("g6_alien", "A golden statue of Brandon's Pet Alien. It has a very serious face."),
    },
    rows: [
      "vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv",
      "vvvvvvvvvvvAAAAqAAAAvAAAAqAAAAv",
      "vvvvvvvvvvvaaaaaaaaavaaaaaaaaav",
      "vvvvvvvvvvv.........v.........v",
      "vvvvvvvvvvv.1..2..3.v..g...g..v",
      "vvvvvvvvvvv.........v.........v",
      "vvvvvvvvvvv.........v.........v",
      "vvvvvvvvvvv.........v....e....v",
      "vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv",
      "vAAAAqAAAAvAAAAqAAAAvAAAAqAAAAv",
      "vaaaaaaaaavaaaaaaaaavaaaaaaaaav",
      "v.........v.........v.........v",
      "v.1..2..3.v.1..2..3.v.1..2..3.v",
      "v.........v.........v.........v",
      "v.........v.........v.........v",
      "v.........v.........v.........v",
      "v....X....vvvvvvvvvvvvvvvvvvvvv",
    ],
    warps: [{ x: 5, y: 16, to: "chocolatetown", tx: 28, ty: 14, dir: "down" }],
    triggers: g6Triggers,
    npcs: [
      { id: "g6_guide", x: 8, y: 14, look: { style: "short", hair: "#3a2a1a", shirt: "#c070b0", pants: "#3a3a48", acc: "headset" }, dir: "left", talk: ["Welcome to the Inspirational Quote Wall! Brandon uses Psychic types. Bug, Ghost and Dark moves hit them hard.", "Every room has a quote with a missing word. Step on the pad with the right word to go on. Wrong word? Back to the start!"] },
      { id: "g6_t1", x: 18, y: 14, look: LOOK.girl, dir: "left", sight: 2, trainer: { id: "g6_t1", cls: "psychic", name: "Mira", team: [["bufferfly", 38], ["dicelet", 38]], money: 1140, intro: "I knew you'd come this way. I'm psychic. Also, it's the only way.", lose: "I did NOT see that coming.", after: "Hint: the answers are all very BAC." } },
      { id: "g6_t2", x: 22, y: 14, look: LOOK.man, dir: "right", sight: 2, trainer: { id: "g6_t2", cls: "psychic", name: "Orion", team: [["bulbbrain", 38], ["petalien", 39]], money: 1170, intro: "I'm thinking of a number. It's battle. Battle is the number.", lose: "That wasn't a number.", after: "Brandon's Pet Alien is the real gym leader. Nobody believes me." } },
      { id: "g6_t3", x: 12, y: 6, look: LOOK.woman, dir: "right", sight: 2, trainer: { id: "g6_t3", cls: "psychic", name: "Sage", team: [["octocall", 39], ["slimester", 40]], money: 1200, intro: "Inspirational quote of the day: \"Battle me.\" -Me", lose: "Inspirational quote: \"Ow.\"", after: "One more quote, and you're at the top of the wall." } },
      { id: "brandon", x: 25, y: 3, look: LOOK.brandon, dir: "down", name: "BrandonMP611", talk: brandonGym },
    ],
  };
  async function brandonGym() {
    if ((M.G.badges || []).includes(5)) { await say("Remember: The Call is all of us. Go get him, {p}. Inspirationally.", "BrandonMP611"); return; }
    await say("You made it to the top of the Inspirational Quote Wall! That's very inspirational.", "BrandonMP611");
    await say("I'm BrandonMP611. I own BAC. I own Paint, too. MS Paint. It's a big deal.", "BrandonMP611");
    await say("And I battle with my mind. And my Pet Alien. Two birds, one stone: you get inspired, I get a battle!", "BrandonMP611");
    const r = await S.battle({ id: "leader6", cls: "leader", name: "BrandonMP611", portrait: "brandon", team: [["bufferfly", 39], ["slimester", 40], ["crownarch", 40, ["crowntake", "moonblast", "psychic", "dazzlinggleam"]], ["saucerlord", 43, ["abduct", "psychic", "flashcannon", "irondefense"]]], money: 4300, items: ["sweettea", "sweettea"], ai: 2,
      lose: "Wow. Your mind is stronger than mine. And I have a Pet Alien!", win: "Inspirational quote: \"Train up and come back!\" -Me" });
    if (r !== "win") return;
    M.setFlag("tr:leader6");
    await say("You earned this. The Alien Badge!", "BrandonMP611");
    await badge(5, "BrandonMP611");
    await say("And Disc 17. It teaches Psychic. Very inspirational.", "BrandonMP611");
    await S.give("disc17");
    await say("One more thing. This came in my Moon-Growing Kit. A Beanstalk Seed.", "BrandonMP611");
    await S.give("beanseed");
    await say("Plant it somewhere with lots of sky. The farm fields south of town have the biggest sky I've ever seen.", "BrandonMP611");
    await say("Timrek's planning something big. But whatever it is, BAC is behind you. All of us. That's what Back And Committed means.", "BrandonMP611");
  }

  /* ---------------- chapter 7: up, up and away ---------------- */
  Object.assign(LOOK, {
    jax: { style: "short", hair: "#5a3a1a", shirt: "#70e000", pants: "#4a5a3a", acc: "hardhat", accC: "#e8b848" },
    builder: { style: "cap", hat: "#e8b848", shirt: "#a8743a", pants: "#3a4a6a", hair: "#3a2a1a" },
    trader: { style: "bald", shirt: "#6a4a8a", pants: "#3a2a4a", acc: "round" },
    gardener: { style: "long", hair: "#c8a060", shirt: "#e88aa8", pants: "#4a6a3a", acc: "boater" },
  });
  if (DATA.CLASSES && !DATA.CLASSES.farmer) DATA.CLASSES.farmer = "Farmer";
  const skyNode = { id: "skyblock", name: "SkyBlock", x: 214, y: 22, blurb: "One island. One tree. One chest. BAC beat it anyway.", maps: ["skyblock", "sky_center", "sky_shop", "gym7", "beanstalk"] };
  REGION.push({ id: "route7", name: "Garden Farms", x: 214, y: 90, route: 1, maps: ["route7", "gf_house"] }, skyNode);
  ROADS.push(["chocolatetown", "route7"], ["route7", "skyblock"]);
  FLY.push(["skyblock", "SkyBlock", 16, 7]);

  /* ---------------- Route 7: Garden Farms ---------------- */
  MAPS.chocolatetown.conn = { s: { map: "route7", off: 2 } };
  MAPS.route7 = {
    name: "Garden Farms", music: "route1",
    legend: {
      "=": { t: "path" }, F: { t: "gf_fence", solid: 1 }, '"': { t: "gf_crop", enc: "grass" }, b: { t: "gf_berry", enc: "grass" },
      H: { t: "gf_hay", solid: 1, say: "A hay bale. A Snipsprout has trimmed it into a perfect cube." },
      P: { t: "gf_plot", solid: 1 }, S: { t: "sign", solid: 1, sign: 1 },
    },
    rows: [
      "TTTTTTTTTTTTTT=TTTTTTTTTTTTTTT",
      "TTTTTTTTTTTTT===TTTTTTTTTTTTTT",
      "TTTTTTTTTTTTT===TTTTTTTTTTTTTT",
      "T.............==S............T",
      "T.............==.............T",
      "T.FFFFFFFFFF..==.............T",
      'T.F""""""""F..==.............T',
      'T.F""""""""F..==.............T',
      'T.F""""""""...==.............T',
      'T.F""""""""F..==.............T',
      'T.F""""""""F..==.............T',
      'T.F""""""""F..==.............T',
      "T.FFFFFFFFFF..==.............T",
      "T.............==.............T",
      "T.............==..FFFFFFFFFF.T",
      "T...HH........==..FbbbbbbbbF.T",
      "T.............==..FbbbbbbbbF.T",
      "T.............==...bbbbbbbbF.T",
      "T.............==..FbbbbbbbbF.T",
      "T........H....==..FbbbbbbbbF.T",
      "T.............==..FbbbbbbbbF.T",
      "T.....T.......==..FFFFFFFFFF.T",
      "T.............==.............T",
      "T.............==.............T",
      "T.............==....FFFFFFFF.T",
      'T..~~~~.......==....F""""""..T',
      'T.~~~~~~......==....F""""""..T',
      'T.~~~~~~.....PPP....F""""""..T',
      'T.~~~~~~.....PPP....F""""""..T',
      "T.~~~~~~.....PPP....F........T",
      "TT..........S.==............TT",
      "TTT...........==...........TTT",
      "T............................T",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    conn: { n: { map: "chocolatetown", off: -2 } },
    blds: [
      { x: 17, y: 4, w: 4, h: 3, kind: "seedshop", sign: "SEEDS", say: ["The Seed Shop. \"NEW SEEDS EVERY FIVE MINUTES!\"", "Every seed in the stand is a carrot seed. They've been restocking carrots for a week."] },
      { x: 24, y: 5, w: 3, h: 3, kind: "giantpumpkin", say: "A pumpkin the size of a car. A sign says: \"Do not carve. Seriously.\"" },
      { x: 22, y: 9, w: 5, h: 4, kind: "suburb", roof: "green", door: 2, to: "gf_house", tx: 4, ty: 6 },
      { x: 3, y: 17, w: 6, h: 4, kind: "barn", say: "A big red barn. Something inside is going \"moo.\" It might be a cow. It might be a BACemon doing an impression." },
      { x: 6, y: 22, w: 2, h: 3, kind: "giantcarrot", say: "A carrot taller than you. The farmer said the crops out here grow really, really tall. The farmer was right." },
      { x: 13, y: 22, w: 3, h: 8, kind: "beanstalk", door: 1, when: () => M.flag("beanGrown"), to: "beanstalk", tx: 6, ty: 38 },
    ],
    signs: [
      { x: 16, y: 3, text: "GARDEN FARMS\nGrow a garden! (Results may be very, very tall.)" },
      { x: 12, y: 30, text: () => say(M.flag("beanGrown") ? "THE BIG SKY PLOT\nSomething finally grew here. It didn't stop." : "THE BIG SKY PLOT\nNothing grows here. Too much sky.") },
    ],
    wild: { grass: { lv: [36, 40], mons: [["snipsprout", 26], ["coltdust", 22], ["stumpling", 16], ["cocoadrop", 12], ["bufferpod", 10], ["beanbarber", 8], ["loadpillar", 6]] }, water: { lv: [34, 38], mons: [["lakelet", 40], ["teaturtle", 35], ["mantide", 25]] }, fish: { lv: [30, 38], mons: [["lakelet", 50], ["teaturtle", 30], ["octocall", 20]] } },
    items: [{ x: 9, y: 7, item: "sweettea" }, { x: 25, y: 16, item: "luckybagel" }, { x: 1, y: 32, item: "maxdnd" }],
    hidden: [{ x: 10, y: 19, item: "rejoin" }, { x: 28, y: 3, item: "ultracall" }, { x: 26, y: 27, item: "luckybagel" }],
    npcs: [
      { id: "gf_seed", x: 19, y: 7, look: LOOK.gardener, dir: "down", name: "Seed Seller", talk: async () => { await say("Welcome to the Seed Shop! New seeds every five minutes! They're all carrots. They've been carrots for a week.", "Seed Seller"); await M.shop(["icedtea", "largetea", "sweettea", "cheeseburger", "aloe", "antidote", "musclerub", "greatcall", "ultracall"]); } },
      { id: "gf_scare", x: 11, y: 14, still: true, dir: "down", draw: (ctx, sx, sy) => ctx.drawImage(M.tileC("gf_scare"), sx, sy + 4), name: "Scarecrow", talk: "A scarecrow wearing a BAC shirt. It's scaring absolutely nothing. A Coocall is sitting on its head." },
      { id: "gf_t1", x: 13, y: 8, look: LOOK.farmer, dir: "left", sight: 3, trainer: { id: "gf_t1", cls: "farmer", name: "Dale", team: [["coltdust", 37], ["stumpling", 37]], money: 900, intro: "Hey! Those are my crops! ...Wait, you're just walking on the road. Battle anyway!", lose: "Okay, okay. Go on through.", after: "Coltdust love it out here. Lots of room to run. Real horse defenders, these ones." } },
      { id: "gf_t2", x: 16, y: 16, look: LOOK.gardener, dir: "right", sight: 3, trainer: { id: "gf_t2", cls: "picnicker", name: "Rosa", team: [["snipsprout", 37], ["beanbarber", 39]], money: 780, intro: "My Beanbarber trims everything! Hedges, grass, the scarecrow's hair...", lose: "Snip snap. You win.", after: "Did you know Beanbarber's name is a code word? When someone yells it, everybody runs downhill." } },
      { id: "gf_t3", x: 9, y: 23, look: LOOK.hiker, dir: "up", sight: 3, trainer: { id: "gf_t3", cls: "hiker", name: "Gus", team: [["coltdust", 38], ["bufferpod", 37], ["cocoadrop", 38]], money: 912, intro: "I came here to hike, but it's all flat! Battle me instead!", lose: "Flat AND I lost. Great day.", after: "That empty plot down south? Nothing grows there. Too much sky, the farmers say." } },
      { id: "gf_t4", x: 22, y: 23, look: LOOK.farmer, dir: "left", sight: 2, trainer: { id: "gf_t4", cls: "farmer", name: "Hank", team: [["beanbarber", 39], ["coltdust", 39]], money: 936, intro: "Mornin'! Want to see the biggest Coltdust in Garden Farms?", lose: "Hoo! That's a strong team.", after: "My grandpa grew a pumpkin so big, he moved into it." } },
      { id: "gf_kid", x: 4, y: 14, look: LOOK.kid, move: "wander", range: 2, talk: "I planted one seed, and it grew into a carrot taller than my dad. Then I planted another one. Now we have two." },
      { id: "gf_bagel", x: 16, y: 30, look: LOOK.bagel, dir: "left", show: "tr:leader6", hide: "beanGrown", name: "Bagel", talk: async () => {
        await say("{p}! Brandon told me about the Beanstalk Seed. I came to watch it grow. With my one good arm.", "Bagel");
        await say("This is the Big Sky Plot. Nothing grows here, because there's too much sky. Which sounds perfect for a beanstalk!", "Bagel");
        await say("Go on, plant it! Face the plot and press A.", "Bagel");
      } },
      { id: "gf_old", x: 3, y: 31, look: LOOK.old, dir: "right", talk: "I've farmed here sixty years. Grew a lot of things. Never grew a beanstalk to the sky. Yet." },
    ],
    onA: async (x, y) => {
      const t = M.curMap().tile[y * M.curMap().w + x];
      if (t !== "gf_plot") return;
      if (M.flag("beanGrown")) return;
      if (!M.has("beanseed")) { await say("A big empty plot of dirt. There's so much sky above it."); return; }
      if (!(await M.yesno("A big empty plot with lots of sky above it. Plant the Beanstalk Seed?"))) return;
      await plantBean();
    },
  };
  async function plantBean() {
    await say("{p} planted the Beanstalk Seed in the Big Sky Plot.");
    await say("...");
    M.music && M.music(null); M.shakeT = 60; M.sfx && M.sfx("evolved");
    await say("RUMBLE RUMBLE RUMBLE...");
    M.setFlag("beanGrown"); M.rebuild("route7");
    await M.fade(true, 10, "#ffffff");
    await M.enter("route7", 14, 31, "up", { instant: true });
    M.shakeT = 90; await M.fade(false, 30, "#ffffff");
    await say("A beanstalk shoots out of the ground and grows up, up, up... right through the clouds!");
    const bg = S.npc("gf_bagel");
    if (bg) { S.faceP(bg); await say("WHOA! It's so tall I can't see the top! It goes all the way up to the sky!", "Bagel"); await say("I'd climb it with you, but... arm. Tell me what's up there!", "Bagel"); await S.walk(bg, "rr"); S.remove(bg); }
    M.music && M.music("route1");
  }
  apt("gf_house", "Garden Farms", ["route7", 24, 13], [
    { id: "gfh1", x: 5, y: 4, look: LOOK.farmer, dir: "down", talk: async () => {
      if (!M.flag("gfGift")) { M.setFlag("gfGift"); await say("A visitor! Take some of our harvest. We have way too much. The crops just keep getting bigger."); await S.give("sweettea", 2); return; }
      await say("Grow a garden, they said. It'll be relaxing, they said. Now there's a carrot taller than the barn.");
    } },
    { id: "gfh2", x: 2, y: 3, look: LOOK.gardener, dir: "left", talk: "Our Snipsprout trimmed the hedge into the shape of a bagel. We're keeping it." },
  ]);

  /* ---------------- the Beanstalk ---------------- */
  const BEAN_ROWS = [
    "vvcccccccccvv", "vvcccccccccvv", "vvcccccccccvv",
    "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vvvvvkkknvvvv",
    "vlllllllllllv",
    "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvlllv",
    "vlllllllllllv",
    "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vlllvkkknvvvv",
    "vlllllllllllv",
    "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvlllv",
    "vlllllllllllv",
    "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vvvvvkkknvvvv", "vlllvkkknvvvv",
    "vlllllllllllv",
    "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvvvvv", "vvvvnkkkvvvvv",
    "vvlllllllllvv", "vvlllllllllvv",
  ];
  MAPS.beanstalk = {
    name: "Beanstalk", outdoor: true, music: "route1", border: "sky",
    legend: {
      v: { t: "sky", solid: 1 }, k: { t: "bs_stalk", solid: 1, say: "The beanstalk. It's as wide as a house and still growing." },
      l: { t: "bs_leaf", enc: "grass" }, n: { t: "bs_vine" }, c: { t: "sb_cloud", say: "A cloud. It holds you up. Don't think about it too hard." },
    },
    rows: BEAN_ROWS,
    warps: [{ x: 6, y: 39, to: "route7", tx: 14, ty: 30, dir: "down" }, { x: 6, y: 0, to: "skyblock", tx: 9, ty: 26, dir: "up" }],
    wild: { grass: { lv: [37, 41], mons: [["harpling", 30], ["hootcall", 22], ["beanbarber", 16], ["snipsprout", 14], ["mantide", 10], ["cubit", 8]] } },
    items: [{ x: 1, y: 31, item: "ultracall" }, { x: 11, y: 13, item: "luckybagel" }],
    hidden: [{ x: 11, y: 25, item: "sweettea" }, { x: 1, y: 19, item: "maxrejoin" }],
    npcs: [
      { id: "bs_t1", x: 9, y: 32, look: LOOK.hiker, dir: "left", sight: 3, trainer: { id: "bs_t1", cls: "hiker", name: "Clem", team: [["harpling", 38], ["hootcall", 39]], money: 936, intro: "I've climbed mountains. I've never climbed a vegetable! Battle!", lose: "I'm not looking down. I'm not looking down.", after: "Keep climbing! I heard there's land up there. In the SKY." } },
      { id: "bs_t2", x: 2, y: 20, look: LOOK.jogger, dir: "right", sight: 4, trainer: { id: "bs_t2", cls: "speedrunner", name: "Ivo", team: [["harpling", 39], ["beanbarber", 39]], money: 780, intro: "I'm speedrunning the beanstalk! Any percent! Battle me fast!", lose: "That's a reset.", after: "Fastest beanstalk climb: four minutes. I'm at forty." } },
      { id: "bs_t3", x: 10, y: 8, look: LOOK.tourist, dir: "left", sight: 3, trainer: { id: "bs_t3", cls: "tourist", name: "Lena", team: [["hootcall", 39], ["mantide", 39], ["cubit", 40]], money: 1170, intro: "I followed a cube up here! A little cobblestone cube! It went that way!", lose: "Okay, you can look for the cube too.", after: "The cube came from up there. From the islands in the sky." } },
    ],
  };

  /* ---------------- SkyBlock ---------------- */
  // a Minecraft-style world of floating islands; the starting island has one tree, one chest, and a cobblestone generator
  MAPS.skyblock = {
    name: "SkyBlock", outdoor: true, music: "hollow", border: "sky", resetOnEnter: true,
    legend: {
      v: { t: "sky", solid: 1 }, g: { t: "sb_grass" }, G: { t: "sb_tall", enc: "grass" }, "=": { t: "sb_dirt" }, c: { t: "sb_cobble" }, s: { t: "sb_sand" }, f: { t: "sb_flower" },
      u: { t: "sb_side", solid: 1, say: "The bottom of the island. Below that: a very, very long way down." },
      o: { t: "sb_hole", solid: 1, hole: 1, fill: "c", say: "A gap in the bridge. You can see clouds way down there. A block of something heavy could fill it." },
      O: { t: "sb_boulder", solid: 1, push: 1, under: "sb_sand", base: "s" },
      X: { t: "sb_boulder", solid: 1, push: 1, under: "sb_grass", base: "g" },
      h: { t: "sb_chest", solid: 1 }, n: { t: "sb_gen", solid: 1 }, l: { t: "sb_lava", solid: 1, say: "Lava. Don't touch it. Don't even look at it too long." }, w: { t: "sb_water", solid: 1, say: "A little pool of water. When it touches lava, you get cobblestone." },
      k: { t: "sb_cactus", solid: 1, say: "A cactus. Every SkyBlock world has one. Nobody knows why." }, p: { t: "sb_portal", solid: 1, say: ["A swirly purple portal in a frame of obsidian.", "It doesn't go anywhere. It's just for looks. Probably."] },
      B: { t: "bs_vine", say: "The top of the beanstalk. It goes all the way back down to Garden Farms." }, S: { t: "sign", solid: 1, sign: 1 },
    },
    rows: [
      "vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv",
      "vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv",
      "vvvvvvvvvvvvggggggggggggggggggggggggggvv",
      "vvvvvvvvvvvvgfgg=gggggggggggggGGGGGGggvv",
      "vvvvvvvvvvvvgggg=gggggggggggggGGGGGGggvv",
      "vvvvvvvvvvvvgggg=gggggggggggggGGGGGGggvv",
      "vvvvvvvvvvvvgggg=ggggggggggggggggggfggvv",
      "vvvvvvvvvvvvggfg=gggggggggggggggggggggvv",
      "vvvvvvvvvvvv==========================vv",
      "vvvvvvvvvvvvggggggggg=gSggggggggg=ggggvv",
      "vvvvvvvvvvvvgGGGGGGgg=gggggGGGGGg=ggggvv",
      "vvvvvvvvvvvvgGGGGGGgg=gggggGGGGGg=ggppvv",
      "vvvvvvvvvvvvgGGGGGGgg=gggggGGGGGg=ggppvv",
      "vvvvvvvvvvvvgggggggfg=ggggggggggg=ggggvv",
      "vgggggvvvvvvggggggggg=ggggggggggg=ggggvv",
      "vghgggvvvvvvuuuuuuuuucuuuuuuuuuuucuuuuvv",
      "vgggggvvvvvvvvvvvvvvvcvvvvvvvvvvvcvvvvvv",
      "vgggggvvvvvvvvvvvvvvvovvvvvvvgggg=gggggv",
      "vgggggvvvvvvvvvvvvvvvcvvvvvvvgggg=gggggv",
      "vgggggvvvvvvvvvvvvvvvcvvvvvvvgggg=gggggv",
      "vgggggvvvvvvvvvvvvvvvcvvvvvvvggggggggggv",
      "vgggggvvvvvvvvvvvsssssssssvvvggggggggggv",
      "vgggggvvvvvvvvvvvsskssskssvvvggggggggggv",
      "vggggglvvvvvvvvvvssssOssssvvvggggggggggv",
      "vgggggnwgggvvvvvvssssssssssvvggggggggggv",
      "vggggggggggcococcsssssssssvvvuuuuuuuuuuv",
      "vgggggggggguuuuuusssssssksvvvvvvvvvvvvvv",
      "vggggggggBgvvvvvvsssssssssvvvvvvvvvvvvvv",
      "vuuuuuuuuuuvvvvvvuuuuuuuuuvvvvvvvvvvvvvv",
      "vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv",
    ],
    blds: [
      { x: 1, y: 17, w: 3, h: 4, kind: "sbtree", say: ["The one tree on the starting island.", "Every SkyBlock world starts with this exact tree. Don't cut it all down at once."] },
      { x: 13, y: 3, w: 6, h: 4, kind: "bacenter", door: 3, to: "sky_center", tx: 7, ty: 8 },
      { x: 24, y: 3, w: 6, h: 5, kind: "jaxhut", door: 2, to: "gym7", tx: 7, ty: 16 },
      { x: 23, y: 10, w: 4, h: 4, kind: "cabin", door: 2, sign: "SHOP", to: "sky_shop", tx: 4, ty: 6 },
      { x: 30, y: 20, w: 8, h: 4, kind: "blimp", door: 3, to: "blimp_in", tx: 5, ty: 6, lock: () => !MAPS.blimp_in ? "The blimp's door is locked. A sign: \"TEAM TERRIBLE ONLY. NO SNACKS.\"" : !(M.G.badges || []).includes(6) && "The blimp's door is locked. A grunt inside yells: \"Go away! We're not ready yet!\"" },
    ],
    signs: [{ x: 23, y: 9, text: "SKYBLOCK\nOne island. One tree. One chest.\nPopulation: more than you'd think." }],
    warps: [{ x: 9, y: 27, to: "beanstalk", tx: 6, ty: 1, dir: "down" }],
    wild: { grass: { lv: [38, 42], mons: [["cubit", 34], ["harpling", 18], ["raptorock", 12], ["slimewall", 12], ["hootcall", 12], ["giraffact", 6], ["beanbarber", 6]] } },
    items: [{ x: 37, y: 2, item: "maxrejoin" }, { x: 25, y: 27, item: "luckybagel" }, { x: 38, y: 24, item: "ultracall" }],
    hidden: [{ x: 5, y: 14, item: "luckybagel" }, { x: 12, y: 14, item: "sweettea" }, { x: 17, y: 27, item: "maxdnd" }],
    npcs: [
      { id: "sb_steve", x: 4, y: 26, look: LOOK.builder, dir: "up", name: "Builder", talk: () => M.flag("sbBridge") ? "You figured out the generator! Lava plus water makes cobblestone. That's how every SkyBlock island grows." : ["Welcome to SkyBlock! This is the starting island. One tree, one chest. That's it. That's the whole island.", "The bridge to the next island has gaps in it. See that generator? Lava plus water makes cobblestone.", "Make a block, push it into a gap. You'll need the Gorilla Grip to push it."] },
      { id: "sky_t1", x: 20, y: 25, look: LOOK.builder, dir: "left", sight: 3, trainer: { id: "sky_t1", cls: "builder", name: "Alex", team: [["cubit", 39], ["cubit", 39], ["slimewall", 40]], money: 1200, intro: "You got across the gaps? Nice building! Now battle!", lose: "My blocks crumbled.", after: "There's a block of cobblestone on this island. The bridge north has a gap, too." } },
      { id: "sb_g1", x: 30, y: 13, look: LOOK.grunt, dir: "left", sight: 3, trainer: { id: "sb_g1", cls: "grunt", name: "", team: [["toxiwac", 39], ["lagbandit", 40]], money: 800, intro: "Hey! We're collecting cobblestone for the boss's Lab! Get your own!", lose: "Fine! We have enough cobblestone anyway!", after: "The boss's Lab needs a LOT of cobblestone. Don't ask why. I don't know why." } },
      { id: "sb_g2", x: 14, y: 13, look: LOOK.grunt, dir: "right", sight: 3, trainer: { id: "sb_g2", cls: "grunt", name: "", team: [["gasmasque", 40], ["kaboombox", 40]], money: 800, intro: "We tried to mine the starting island. It's one block of dirt. We felt bad.", lose: "We should have mined you instead. ...That came out wrong.", after: "The blimp's on the far island. It goes back to the Lab when it's full." } },
      { id: "sky_t2", x: 31, y: 7, look: LOOK.hiker, dir: "left", sight: 2, trainer: { id: "sky_t2", cls: "ace", name: "Rexford", team: [["raptorock", 40], ["giraffact", 41]], money: 1640, intro: "Dinosaurs AND giraffes? Jax's gym is the best gym. Battle me to prove you're worthy!", lose: "You're worthy. Very worthy.", after: "Jax knows a fact about everything. Mostly giraffes. Also dinosaurs." } },
      { id: "sb_kid", x: 18, y: 8, look: LOOK.kid2, move: "wander", range: 2, talk: "Everyone up here started with one island. Now look at it! There's a whole village!" },
      { id: "sb_old", x: 35, y: 9, look: LOOK.old, dir: "left", talk: "I've been on SkyBlock for years. I built the whole village one cobblestone at a time. My back hurts." },
      { id: "sb_dock", x: 33, y: 18, look: LOOK.grunt, dir: "up", hide: "blimpGo", name: "Terrible Grunt", talk: () => (M.G.badges || []).includes(6) ? "You beat Jax? Uh oh. ...The blimp leaves soon. Not that I'm telling you." : "Get lost, kid! This blimp goes straight back to the boss's Lab. Members only!" },
    ],
    onA: async (x, y) => {
      const m = M.curMap(), t = m.tile[y * m.w + x];
      if (t === "sb_chest") {
        if (M.flag("sbChest")) { await say("The chest is empty. You already took everything. It was a good chest."); return; }
        M.setFlag("sbChest"); M.sfx && M.sfx("door");
        await say("{p} opened the chest! Inside: a bucket of lava, a block of ice, and...");
        await S.give("icecube"); await S.give("luckybagel");
        await say("The lava bucket is too hot to hold. You leave it in the chest.");
        return;
      }
      if (t === "sb_gen") {
        const bx = 6, by = 25, P = M.P;
        if (P.x === bx && P.y === by) { await say("You're standing right where the cobblestone forms. Step aside first!"); return; }
        if (m.tile[by * m.w + bx] === "sb_boulder") { await say("There's already a block of cobblestone waiting. Push that one first!"); return; }
        if (!(await M.yesno("A cobblestone generator. Lava on one side, water on the other. Make a block of cobblestone?"))) return;
        M.sfx && M.sfx("smash"); M.setTile(m, bx, by, "X");
        await say("TSSSSS! The lava touches the water... and a block of cobblestone forms!");
        if (!M.has("grip")) await say("It's too heavy to push without something like a Gorilla Grip.");
        return;
      }
    },
    onFill: async (x, y) => { if (y === 25) { const m = M.curMap(); if (m.tile[25 * m.w + 12] !== "sb_hole" && m.tile[25 * m.w + 14] !== "sb_hole") { M.setFlag("sbBridge"); M.vo && M.vo("bridge"); await say("The bridge is complete! You can cross to the next island."); } } },
  };
  center("sky_center", "SkyBlock", ["skyblock", 16, 7], { npcs: [
    { id: "skc1", x: 11, y: 5, look: LOOK.builder, move: "wander", range: 1, talk: "A BAC Center in the sky! The rejoin machine runs on a cobblestone generator. Don't ask how." },
  ] });
  MAPS.sky_shop = {
    name: "SkyBlock Shop", outdoor: false, music: "mart",
    legend: { " ": VOID, A: wall("sb_plank"), a: wall("sb_plank", "Wooden walls. Every plank came from the one tree."), ".": floor("sb_plank"), k: counter("hx_bar", "The trading counter."), m: wall("cw_shelf", "Trades: cobblestone for bread, bread for more cobblestone."), X: floor("o_mat") },
    rows: [" AAAAAAA ", " aaaaaaa ", " kk...m. ", " k...... ", " ....m.. ", " ....... ", " ....... ", " ...X... "],
    warps: [{ x: 4, y: 7, to: "skyblock", tx: 25, ty: 14, dir: "down" }],
    npcs: [
      { id: "sks_trader", x: 2, y: 3, look: LOOK.trader, still: true, dir: "down", name: "Trader", talk: async () => { await say("Hrrm. Hrrm! Welcome! I trade! Mostly for coins. Hrrm.", "Trader"); await M.shop(["callball", "greatcall", "ultracall", "largetea", "sweettea", "endlesstea", "rejoin", "cheeseburger", "maxdnd", "leavecall", "zebrabread"]); } },
      { id: "sks_1", x: 5, y: 5, look: LOOK.tourist2, move: "wander", range: 1, talk: "I traded three hundred cobblestone for one bread. I think I got scammed." },
    ],
  };

  /* ---------------- Gym 7: Jaxosaurus (Rock), giraffe facts ---------------- */
  // answer a giraffe fact right and the gate opens; get it wrong and that room's trainer battles you first
  const G7Q = [
    { gate: 1, q: [9, 15], tr: "g7_t1", text: "True or false: a giraffe's neck has seven bones. The same number as yours!", ans: true, fact: "TRUE! Seven bones. They're just really, really big ones." },
    { gate: 2, q: [5, 12], tr: "g7_t2", text: "True or false: giraffes sleep about twelve hours every day.", ans: false, fact: "FALSE! Giraffes sleep very little. Sometimes only a few minutes at a time." },
    { gate: 3, q: [9, 9], tr: "g7_t3", text: "True or false: a giraffe's tongue can be about half a meter long.", ans: true, fact: "TRUE! It's dark purple, too. Great for grabbing leaves." },
    { gate: 4, q: [5, 6], tr: "g7_t4", text: "True or false: baby giraffes are born standing up, and they never fall over.", ans: false, fact: "FALSE! Baby giraffes drop to the ground when they're born. Then they stand up in about an hour." },
  ];
  const g7Gate = n => ({ get t() { return M.flag("j7g" + n) ? "j7_floor" : "j7_gate"; }, get solid() { return !M.flag("j7g" + n); }, get say() { return M.flag("j7g" + n) ? undefined : "A wooden gate. The quiz machine next to it opens it."; } });
  MAPS.gym7 = {
    name: "SkyBlock Gym", outdoor: false, music: "gymBuilding",
    legend: {
      " ": VOID, A: wall("j7_wT"), a: wall("j7_wB"), W: wall("j7_wB"), ".": floor("j7_floor"), X: floor("t_mat"), q: { t: "j7_quiz", solid: 1 },
      f: wall("j7_fossil", ["A dinosaur skeleton. The sign says: \"JAXOSAURUS REX.\"", "Someone added in marker: \"(he wishes)\""]),
      G: wall("j7_giraffeT", "A giraffe statue. It's very tall. It's looking down at you. Judgingly."), g: wall("j7_giraffeB", "A giraffe statue. It's very tall."),
      "1": g7Gate(1), "2": g7Gate(2), "3": g7Gate(3), "4": g7Gate(4),
    },
    rows: [" AAAAAAAAAAAAA ", " aaaaaaaaaaaaa ", " G...........G ", " g...........g ", " .f.........f. ", " WWWWWW4WWWWWW ", " ....q........ ", " ............. ",
      " WWWWWW3WWWWWW ", " ........q.... ", " ............. ", " WWWWWW2WWWWWW ", " ....q........ ", " ............. ", " WWWWWW1WWWWWW ", " ........q.... ", " ............. ", " ......X...... "],
    warps: [{ x: 7, y: 17, to: "skyblock", tx: 26, ty: 8, dir: "down" }],
    npcs: [
      { id: "g7_guide", x: 11, y: 16, look: LOOK.builder, dir: "left", talk: ["Welcome to Jax's gym! He uses Rock types. Water, Grass, Fighting, Ground and Steel moves hit them hard.", "Every gate has a giraffe fact quiz. Get it right and the gate opens. Get it wrong and you'll have to battle your way through!"] },
      { id: "g7_t1", x: 3, y: 16, look: LOOK.builder, dir: "right", sight: 0, trainer: { id: "g7_t1", cls: "builder", name: "Cole", team: [["cubit", 42], ["cobblegen", 43]], money: 1290, intro: "Wrong answer! You know what that means. Battle!", lose: "Okay, okay. The gate's open.", after: "Giraffe fact: they can run about 55 kilometers an hour. Jax told me. Twice." } },
      { id: "g7_t2", x: 11, y: 13, look: LOOK.hiker, dir: "left", sight: 0, trainer: { id: "g7_t2", cls: "hiker", name: "Moss", team: [["slimewall", 43], ["raptorock", 43]], money: 1032, intro: "Wrong! Battle time!", lose: "That was a fact-ual beating.", after: "Jax named himself after a dinosaur. Or the dinosaur was named after him. He won't say." } },
      { id: "g7_t3", x: 3, y: 10, look: LOOK.girl, dir: "right", sight: 0, trainer: { id: "g7_t3", cls: "ace", name: "Tara", team: [["giraffact", 43], ["cubit", 43], ["raptorock", 44]], money: 1760, intro: "Not quite! Let's battle!", lose: "You're smarter than you look. That's a compliment.", after: "Giraffe fact: their spots are like fingerprints. No two are the same." } },
      { id: "g7_t4", x: 11, y: 7, look: LOOK.builder, dir: "left", sight: 0, trainer: { id: "g7_t4", cls: "builder", name: "Jules", team: [["cobblegen", 44], ["slimewall", 44]], money: 1320, intro: "Wrong answer! Last battle before Jax!", lose: "Jax is right up there. Good luck.", after: "Jax is going to tell you a giraffe fact. Act surprised." } },
      { id: "jax", x: 7, y: 2, look: LOOK.jax, dir: "down", name: "Jaxosaurus", talk: jaxGym },
    ],
    onA: async (x, y) => {
      const Q = G7Q.find(q => q.q[0] === x && q.q[1] === y); if (!Q) return;
      if (M.flag("j7g" + Q.gate)) { await say("GIRAFFE FACT QUIZ: completed! " + Q.fact); return; }
      await say("GIRAFFE FACT QUIZ!");
      const yes = await M.yesno(Q.text + " (YES means true.)");
      if (yes === Q.ans) { M.sfx && M.sfx("levelUp"); await say("DING DING DING! " + Q.fact); }
      else {
        M.sfx && M.sfx("error"); await say("BZZZT! Wrong answer!");
        if (!M.flag("tr:" + Q.tr)) {
          const n = S.npc(Q.tr), tr = MAPS.gym7.npcs.find(o => o.id === Q.tr).trainer;
          if (n) S.faceP(n);
          const r = await S.battle(tr, n);
          if (r !== "win") return;
          M.setFlag("tr:" + Q.tr);
        }
        await say("The gate opens anyway. " + Q.fact);
      }
      M.setFlag("j7g" + Q.gate); M.sfx && M.sfx("door");
      M.setTile(M.curMap(), 7, [14, 11, 8, 5][Q.gate - 1], String(Q.gate));
    },
  };
  async function jaxGym() {
    if ((M.G.badges || []).includes(6)) {
      if (!M.has("pickaxe")) { await say("Wait! I almost forgot. Every SkyBlock island starts with a tree, a chest and one of these.", "Jaxosaurus"); await S.give("pickaxe"); await say("It breaks cracked rocks. Giraffe fact: giraffes can't use pickaxes. You can, though.", "Jaxosaurus"); return; }
      await say("Giraffe fact: a giraffe's heart weighs about eleven kilograms. Go stop Timrek with a heart that big.", "Jaxosaurus"); return;
    }
    await say("Giraffe fact: a giraffe's heart weighs about eleven kilograms. That's like five bowling balls. Of heart.", "Jaxosaurus");
    await say("I'm Jaxosaurus. Giraffe guy. Also dinosaur guy. Long necks, long tails, long story.", "Jaxosaurus");
    await say("SkyBlock was the hardest world BAC ever beat. One island. One tree. One chest. We did it anyway, one block at a time.", "Jaxosaurus");
    await say("Fact: you'll need a strong neck for this one. Battle!", "Jaxosaurus");
    const r = await S.battle({ id: "leader7", cls: "leader", name: "Jaxosaurus", portrait: "jaxosaurus", team: [["giraffact", 45], ["slimewall", 45], ["cobblegen", 46], ["rexcavator", 48, ["rockslide", "dragonclaw", "earthquake", "stoneedge"]]], money: 4800, items: ["sweettea", "sweettea"], ai: 2,
      lose: "Fact: you're really, really good.", win: "Fact: you should train some more and come back!" });
    if (r !== "win") return;
    M.setFlag("tr:leader7");
    await say("That's a fact. You earned the Cobble Badge!", "Jaxosaurus");
    await badge(6, "Jaxosaurus");
    await say("And Disc 19. It teaches Rock Slide. Rocks, sliding. It's exactly what it sounds like.", "Jaxosaurus");
    await S.give("disc19");
    await say("Oh, and every SkyBlock island starts with a tree, a chest and one of these. Here's my spare.", "Jaxosaurus");
    await S.give("pickaxe");
    await say("A Pickaxe! It breaks cracked rocks. Giraffe fact: giraffes can't use pickaxes. You can, though.", "Jaxosaurus");
    await say("Now, a not-giraffe fact. Team Terrible's blimp is tied up on the far island. They've been hauling cobblestone off SkyBlock all week.", "Jaxosaurus");
    await say("They say it's for Timrek's Lab. If that blimp goes back to the Lab... maybe somebody should be on it.", "Jaxosaurus");
  }

  /* ---------------- songs that come on by themselves (8-bit versions of the songs in music/) ---------------- */
  // each place only plays one sometimes, never two songs close together, and avoids the last few songs (see M.ambientSong)
  const SPOTS = {
    home_down: { songs: ["mr-blue-sky", "moon-men", "story-of-my-life"], chance: 0.22, label: "Mom's radio" },
    vanilla_mart: { songs: ["sweet-caroline", "moon-men"], chance: 0.25, label: "Deli radio" },
    il_h1: { songs: ["firework", "monkeys-spinning-monkeys", "mr-blue-sky"], chance: 0.6, label: "The DJ is playing" },
    mcc: { songs: ["monkeys-spinning-monkeys", "firework"], chance: 0.2, label: "Someone's stream" },
    mcc_villa: { songs: ["monkeys-spinning-monkeys", "firework", "best-day-of-my-life"], chance: 0.45, label: "On the stream" },
    home2: { songs: ["firework", "monkeys-spinning-monkeys", "best-day-of-my-life"], chance: 0.4, label: "The Ravers are playing", when: () => M.flag("power4") },
    h2_lobby: { songs: ["moon-men", "mr-blue-sky", "terry-and-june"], chance: 0.3, label: "Lobby music", when: () => M.flag("power4") },
    hx_dining: { songs: ["danse-morialta", "terry-and-june"], chance: 0.55, label: "The gramophone" },
    hersheypark: { songs: ["sweet-caroline", "best-day-of-my-life", "mr-blue-sky"], chance: 0.4, label: "Park speakers", when: () => !M.flag("ktTakeover") || M.flag("ktDone") },
    ct_mart: { songs: ["sweet-caroline", "moon-men"], chance: 0.3, label: "Store radio" },
    gf_house: { songs: ["best-day-of-my-life", "mr-blue-sky"], chance: 0.35, label: "Kitchen radio" },
    sky_shop: { songs: ["moon-men", "terry-and-june", "danse-morialta"], chance: 0.3, label: "The trader's radio" },
  };
  for (const id in SPOTS) if (MAPS[id]) MAPS[id].radio = SPOTS[id];

  /* ---------------- chapter 8: the Lab ---------------- */
  Object.assign(LOOK, {
    pilot: { style: "cap", hat: "#3a2a4a", shirt: "#5a3a7a", pants: "#2a2030", hair: "#1a1020", acc: "headset" },
    scientist: { style: "short", hair: "#c8c8c8", shirt: "#f4f4f4", pants: "#4a5a6a", acc: "round", pat: "buttons" },
    toxi: { style: "spiky", hair: "#7ad83a", shirt: "#3a1a4a", pants: "#2a1a30", acc: "glasses", pat: "logo", patC: "#7ad83a" },
    bryce: { style: "spiky", hair: "#e8c870", shirt: "#c83a3a", pants: "#2a2a34", acc: "crown", accC: "#f0d070" },
    pvper: { style: "short", hair: "#2a2a34", shirt: "#3a3a4a", pants: "#2a2a34", acc: "headset", pat: "logo", patC: "#c83a3a" },
  });
  REGION.push({ id: "lab", name: "Timrek's Lab", x: 230, y: 130, blurb: "Team Terrible's secret base.", maps: ["lab_hangar", "lab_main", "lab_server", "blimp_in"], secret: 1 },
    { id: "pvphq", name: "PVPHQ", x: 190, y: 128, blurb: "Where BAC PVPs." });
  ROADS.push(["skyblock", "lab", "rail"], ["lab", "pvphq", "rail"]);
  FLY.push(["pvphq", "PVPHQ", 6, 18]);
  // Speedrun Shoes-style quality of life: the blimp leaves SkyBlock once it's flown to the Lab
  MAPS.skyblock.blds.find(b => b.kind === "blimp").when = () => !M.flag("labLanded");
  MAPS.skyblock.npcs.find(n => n.id === "sb_dock").hide = "labLanded";
  // the Lab has no roads and the blimp stays there, so if you get sent back out before the pilot flies you to PVPHQ
  // (fainting, a Leave Call), the next cobblestone run from the dock takes you back
  MAPS.skyblock.npcs.push({ id: "sb_supply", x: 33, y: 18, look: LOOK.grunt, dir: "down", name: "Terrible Grunt", show: "labLanded", hide: "blimpPVP", talk: async () => {
    await say("Ugh. Cobblestone duty. The boss took the big blimp to the Lab, and I'm stuck loading crates.", "Terrible Grunt");
    if (!(await M.yesno("The next cobblestone run is about to leave for the Lab. Hide in a crate and ride along?"))) { await say("Suit yourself. More room for cobblestone.", "Terrible Grunt"); return; }
    M.sfx && M.sfx("door"); await M.fade(true, 20);
    await say("You squeeze into a crate of cobblestone. It's a very bumpy ride. And a very gray one.");
    await M.enter("lab_hangar", 8, 7, "down", { instant: true });
    await M.fade(false, 20);
  } });

  /* ---------------- aboard the blimp ---------------- */
  MAPS.blimp_in = {
    name: "Team Terrible Blimp", outdoor: false, music: "terribleBase",
    legend: { " ": VOID, A: wall("tl_wT"), W: wall("kt_win", "Clouds rushing past. Way, way down there: the ocean."), a: wall("tl_wB"), ".": floor("tl_floor"), c: wall("tl_crate", "A crate of cobblestone from SkyBlock. FOR THE LAB, it says."), X: floor("tl_floor") },
    rows: [" AWAWAWAWAWA ", " aaaaaaaaaaa ", " .cc....cc.. ", " ........... ", " ..cc...cc.. ", " ........... ", " .....X..... "],
    triggers: [{ x: 6, y: 6, run: async () => {
      M.sfx && M.sfx("door");
      if (M.flag("blimpPVP")) await M.enter("pvphq", 5, 7, "down");
      else if (M.flag("labLanded")) await M.enter("lab_hangar", 8, 7, "down");
      else await M.enter("skyblock", 33, 24, "down");
    } }],
    npcs: [
      { id: "bl_pilot", x: 6, y: 2, look: LOOK.pilot, dir: "down", name: "Pilot", talk: () => M.flag("labDone") ? (M.flag("blimpPVP") ? "PVPHQ, as promised. I'm going to sit here and think about my life choices." : "Want a lift? I'm heading to PVPHQ. Get off the blimp and I'll take off.") : M.flag("labLanded") ? "We're at the Lab. The boss is inside. Please don't tell him I gave you a ride." : "..." },
      { id: "bl_g1", x: 3, y: 5, look: LOOK.grunt, dir: "right", hide: "tr:bl_g1", sight: 0, trainer: { id: "bl_g1", cls: "grunt", name: "", team: [["toxiwac", 46], ["lagbandit", 46]], money: 920, intro: "A STOWAWAY! Get 'em!", lose: "Okay, okay! Enjoy the flight!", after: "We're flying to the Lab. You're coming whether you like it or not, I guess." } },
    ],
    onEnter: async () => {
      if (M.flag("labLanded")) return;
      await M.wait(20);
      await say("The door slams shut behind you!");
      M.shakeT = 40; M.sfx && M.sfx("run");
      await say("The blimp lurches and lifts off the dock. SkyBlock gets smaller and smaller...");
      const p = S.npc("bl_pilot"); if (p) { S.faceP(p); await S.emote(p); }
      await say("Uh, boss? We have a stowaway. ...What do you mean, 'deal with it'? I'm FLYING.", "Pilot");
      const g = S.npc("bl_g1");
      if (g && !M.flag("tr:bl_g1")) { S.faceP(g); await S.emote(g); const r = await S.battle(MAPS.blimp_in.npcs[1].trainer, g); if (r !== "win") return; M.setFlag("tr:bl_g1"); }
      await M.fade(true, 20);
      await say("The blimp flies over the clouds for a long, long time...");
      M.shakeT = 30; M.sfx && M.sfx("hitSuper");
      await say("BUMP! The blimp lands.");
      M.setFlag("labLanded");
      await M.fade(false, 20);
      await say("We're here. Timrek's Lab. ...I didn't see you. You didn't see me.", "Pilot");
    },
  };
  MAPS.skyblock.blds.find(b => b.kind === "blimp").tx = 6; MAPS.skyblock.blds.find(b => b.kind === "blimp").ty = 5;

  /* ---------------- Timrek's Lab ---------------- */
  const LAB = { " ": VOID, A: wall("tl_wT"), a: wall("tl_wB"), W: wall("tl_wB"), ".": floor("tl_floor"), T: floor("tl_logo"), X: floor("tl_floor"),
    S: wall("tl_server", "A server rack, humming. A sticky note: \"DO NOT UNPLUG. (unless you're the boss)\""), C: wall("tl_crate", "Cobblestone, from SkyBlock. Hundreds of crates of it."),
    D: wall("tl_desk", ["A computer. The screen says: \"WAC_DAYS_RETURN.exe - 99% complete\"", "The last 1% has been loading for three weeks."]), P: wall("tl_pod", "An escape pod, shaped like a big egg. Timrek's name is on it. In glitter."),
  };
  MAPS.lab_hangar = {
    name: "Timrek's Lab", outdoor: false, music: "terribleBase",
    legend: Object.assign({}, LAB, { Z: floor("tl_floor") }),
    rows: [" AAAAAAAAAAAAAAAAAAAA ", " aaaaaaaaaaaaaaaZaaaa ", " cc.................C ", " cc.................C ", " .................... ", " .................... ", " .................... ", " .................... ", " ..CC.......CC....... ", " .................... ", " ......TTTT.......... ", " .................... "],
    blds: [{ x: 5, y: 3, w: 8, h: 4, kind: "blimp", door: 3, to: "blimp_in", tx: 6, ty: 5 }],
    warps: [{ x: 16, y: 1, to: "lab_main", tx: 12, ty: 17, dir: "up" }],
    items: [{ x: 19, y: 11, item: "maxrejoin" }],
    npcs: [
      { id: "lh_g1", x: 15, y: 4, look: LOOK.grunt, dir: "left", sight: 4, trainer: { id: "lh_g1", cls: "grunt", name: "", team: [["kaboombox", 47], ["toxiwac", 47]], money: 940, intro: "Intruder! In the hangar! How did you even get here?!", lose: "By blimp. You got here by blimp. I should've figured.", after: "The boss's office is through that door. Not that I'm helping." } },
      { id: "lh_g2", x: 3, y: 9, look: LOOK.grunt, dir: "right", sight: 3, trainer: { id: "lh_g2", cls: "grunt", name: "", team: [["lagbandit", 47], ["gasmasque", 48]], money: 960, intro: "Stop right there! This is a restricted hangar!", lose: "Restricted from winning, apparently.", after: "Three relays lock the boss's door. Each one's guarded by an Admin." } },
      { id: "lh_sci", x: 18, y: 7, look: LOOK.scientist, dir: "down", name: "Scientist", talk: () => M.flag("labDone") ? "Thank you. I'm going home. I'm going to take a very long nap." : ["Oh! You're not Team Terrible. Thank goodness.", "They made me build a machine to drop The Call. Three relays power the boss's door. Shut them all off and the lasers go down."] },
    ],
  };
  const relay = n => ({ get t() { return M.flag("relay" + n) ? "tl_relayOff" : "tl_relay"; }, solid: 1 });
  const laser = { get t() { return M.flag("lasersOff") ? "tl_floor" : "tl_laser"; }, get solid() { return !M.flag("lasersOff"); }, get say() { return M.flag("lasersOff") ? undefined : "A wall of red lasers. Three relays keep it on."; } };
  const DIARY = [
    ["Timrek's diary, day 1 of no WAC:", "\"Everyone left to start BAC. A NICE call. Ugh. I give it a week.\""],
    ["Timrek's diary, day 30:", "\"They're still on the call. Thirty days. Who talks for THIRTY DAYS?\""],
    ["Timrek's diary, day 46:", "\"Four million seconds. That's it. I'm dropping The Call. Then they'll all come back to WAC.\"", "Underneath, in smaller letters: \"I miss being invited to things.\""],
    ["A to-do list:", "\"1. Steal Baked Zebra Bread recipe. (FAILED)\n2. Take over spoon factory. (FAILED)\"", "\"3. Turn off Home 2's power. (FAILED)\n4. Drop The Call. (IN PROGRESS)\""],
  ];
  let diaryK = 0;
  MAPS.lab_main = {
    name: "Timrek's Lab", outdoor: false, music: "terribleBase",
    legend: Object.assign({}, LAB, { Z: floor("tl_floor"), L: laser, R: relay(0), "1": relay(1), "2": relay(2), "3": relay(3), N: { t: "tl_note", solid: 1 } }),
    rows: [
      " AAAAAAAAAAAAAAAAAAAAAAA ",
      " aaaaaaaaaaaZaaaaaaaaaaa ",
      " .......W..LLL..W....... ",
      " .1.SS..W.......W..SS.2. ",
      " .......W.......W....... ",
      " ....................... ",
      " .......W.C...C.W....... ",
      " .......W.......W....... ",
      " WWWWWWWW.......WWWWWWWW ",
      " ..........TTT.......... ",
      " WWWWWWW.........WWWWWWW ",
      " .......W.......W....... ",
      " .......W.C...C.W..DD.N. ",
      " .......W.......W....... ",
      " ....................... ",
      " .......W.......W....... ",
      " .3.SS..W.......W.P...N. ",
      " .......W.......W....... ",
      "            X            ",
    ],
    warps: [{ x: 12, y: 18, to: "lab_hangar", tx: 16, ty: 2, dir: "down" }, { x: 12, y: 1, to: "lab_server", tx: 7, ty: 9, dir: "up" }],
    items: [{ x: 1, y: 9, item: "sweettea" }, { x: 23, y: 9, item: "rejoin" }],
    hidden: [{ x: 23, y: 17, item: "luckybagel" }],
    npcs: [
      { id: "lm_toxi", x: 2, y: 4, look: LOOK.toxi, dir: "down", sight: 3, hide: "tr:admin_toxi2", name: "Admin Toxi", trainer: { id: "admin_toxi2", cls: "admin", name: "Toxi", team: [["toxiwac", 48], ["slimester", 48], ["gasmasque", 49]], money: 2940, items: ["sweettea"], ai: 1,
        intro: "YOU! The spoon factory kid! I've been waiting a LONG time for a rematch!", lose: "Still toxic. Still losing.", after: "The relay's all yours. Ugh." , onWin: async () => { const t = S.npc("lm_toxi"); if (t) await S.walk(t, "r"); } } },
      { id: "lm_lagg", x: 22, y: 4, look: LOOK.lagg, dir: "down", sight: 3, hide: "tr:admin_lagg2", name: "Admin Lagg", trainer: { id: "admin_lagg2", cls: "admin", name: "Lagg", team: [["lagbandit", 48], ["kaboombox", 48], ["disconnect", 49]], money: 2940, items: ["sweettea"], ai: 1,
        intro: "Remember me? From the roof of Home 2? I've been... buffering... this rematch...", lose: "...Connection... lost...", after: "Go ahead. Switch it off. I'm lagging too hard to stop you.", onWin: async () => { const t = S.npc("lm_lagg"); if (t) await S.walk(t, "l"); } } },
      { id: "lm_spam", x: 2, y: 15, look: LOOK.spam, dir: "up", sight: 3, hide: "tr:admin_spam2", name: "Admin Spam", trainer: { id: "admin_spam2", cls: "admin", name: "Spam", team: [["toxiwac", 49], ["kaboombox", 49], ["lagbandit", 50]], money: 3000, items: ["sweettea"], ai: 1,
        intro: "SPAM SPAM SPAM SPAM! Round two! I've been spamming the practice button all week!", lose: "spam... spam... spam...", after: "Fine. FINE. Flip the switch. I'll spam the chat about it.", onWin: async () => { const t = S.npc("lm_spam"); if (t) await S.walk(t, "r"); } } },
      { id: "lm_g1", x: 12, y: 13, look: LOOK.grunt, dir: "down", sight: 3, trainer: { id: "lm_g1", cls: "grunt", name: "", team: [["gasmasque", 48], ["toxiwac", 48]], money: 960, intro: "Nobody gets near the boss's door!", lose: "Okay, somebody does.", after: "The lasers only go off when all three relays are off. Good luck. Not really." } },
      { id: "lm_g2", x: 20, y: 14, look: LOOK.grunt, dir: "left", sight: 3, trainer: { id: "lm_g2", cls: "grunt", name: "", team: [["lagbandit", 49]], money: 980, intro: "You can't come in here! This is the boss's office! He has a diary!", lose: "Please don't read the diary.", after: "He writes in it every night. In glitter pen." } },
    ],
    onA: async (x, y) => {
      const m = M.curMap(), t = m.tile[y * m.w + x], info = m.info[y * m.w + x];
      if (t === "tl_note") { const d = DIARY[diaryK++ % DIARY.length]; for (const l of d) await say(l); return; }
      if (t === "tl_relay") {
        const n = { "1": 1, "2": 2, "3": 3 }[m.def.rows[y][x]], guard = ["", "admin_toxi2", "admin_lagg2", "admin_spam2"][n];
        if (!M.flag("tr:" + guard)) { await say("A big relay with a red light. An Admin won't let you near it."); return; }
        if (!(await M.yesno("A relay with a big red light. It's powering the laser gate. Switch it off?"))) return;
        M.sfx && M.sfx("pcOff"); M.setFlag("relay" + n); M.setTile(m, x, y, String(n));
        const left = [1, 2, 3].filter(k => !M.flag("relay" + k)).length;
        if (left) { await say("CLUNK. The relay powers down. " + left + (left === 1 ? " relay" : " relays") + " left."); return; }
        M.setFlag("lasersOff"); for (const lx of [11, 12, 13]) M.setTile(m, lx, 2, "L");
        M.sfx && M.sfx("door"); await say("CLUNK. The last relay powers down... and the laser gate shuts off!");
        return;
      }
      if (t === "tl_relayOff") await say("The relay is off. Its light is dark.");
      void info;
    },
  };
  // the server room: The Call itself
  MAPS.lab_server = {
    name: "The Call Server", outdoor: false, get music() { return M.flag("labDone") ? "evolve" : "boss"; },
    legend: Object.assign({}, LAB, { O: { t: "tl_core", solid: 1, say: () => M.flag("labDone") ? "The core of The Call. It's glowing steady and bright. Still going." : "The core of The Call. It's glowing. Four million seconds of BAC, right here." } }),
    rows: [" AAAAAAAAAAAAA ", " aaaaaaaaaaaaa ", " SSSSSOOSSSSSS ", " SSSSSOOSSSSSS ", " ............. ", " ............. ", " ..D.......D.. ", " ............. ", " ............. ", " ............. ", " ......X...... "],
    warps: [{ x: 7, y: 10, to: "lab_main", tx: 12, ty: 2, dir: "down" }],
    npcs: [
      { id: "boss_s", x: 7, y: 5, look: LOOK.boss, dir: "up", hide: "labDone", name: "Timrek", talk: "..." },
      { id: "keepalive", x: 7, y: 4, still: true, dir: "down", show: "labDone", hide: "keepCaught", name: "Keepalive", draw: (ctx, sx, sy) => ctx.drawImage(M.monC("keepalive", { size: 32 }), sx - 8, sy - 12 + ((M.frame >> 4) & 1)), talk: keepaliveTalk },
      { id: "ls_sci", x: 3, y: 8, look: LOOK.scientist, dir: "right", show: "labDone", name: "Scientist", talk: sciTalk },
    ],
    onEnter: async () => { if (!M.flag("labDone") && S.npc("boss_s")) await timrekFight(); },
  };
  async function timrekFight() {
    const t = S.npc("boss_s");
    await M.wait(20);
    await say("Timrek is standing in front of a giant glowing server.");
    S.faceP(t); await S.emote(t);
    M.vo && M.vo("watching", { cool: 5 });
    await say("YOU. Again. How do you keep GETTING here?", "Timrek");
    await say("Never mind. You're just in time to watch. This is it. The Call's server. Four million seconds of BAC, all running through this one machine.", "Timrek");
    await say("One button, and it's over. No more Call. No more BAC. Just the good old WAC days.", "Timrek");
    await say("But first... I think I'll enjoy beating you. We Are Committed, kid. To WINNING.", "Timrek");
    const r = await S.battle({ id: "timrek1", cls: "boss", name: "Timrek", team: [["toxiwac", 50], ["lagbandit", 50], ["kaboombox", 51], ["gasmasque", 51], ["disconnect", 54, ["shadowball", "darkpulse", "afk", "hypnosis"]]], money: 6000, items: ["sweettea", "sweettea"], ai: 2, music: "champions",
      lose: "No... NO! How?!", win: "MWAHAHA! Come back when you're Committed!" });
    if (r !== "win") return;
    M.vo && M.vo("ohhh", { cool: 5 });
    await say("OHHH. Fine. FINE! If I can't have WAC...", "Timrek");
    await say("...NOBODY GETS THE CALL!", "Timrek");
    await say("Timrek slams his hand down on a big red button!");
    M.music && M.music("crisis"); M.shakeT = 200; M.sfx && M.sfx("error");
    await say("WARNING. WARNING. THE CALL IS DISCONNECTING.");
    await say("10... 9... 8...");
    await say("7... 6... 5...");
    await say("The core is flickering! The whole room is shaking!");
    M.shakeT = 0; M.sfx && M.sfx("evolved");
    await say("4... 3...");
    await say("...Something is coming out of the server!");
    M.music && M.music(null);
    M.setFlag("keepShow");
    const k = S.spawn({ id: "keep_s", x: 7, y: 4, still: true, dir: "down", name: "Keepalive", draw: (ctx, sx, sy) => ctx.drawImage(M.monC("keepalive", { size: 32 }), sx - 8, sy - 12 + ((M.frame >> 4) & 1)) });
    M.sfx && M.sfx("shiny");
    await say("A glowing BACemon floats out of the core. It's made of pure connection.");
    await say("The countdown stops at 2. The core glows steady again. The Call is... still going!");
    await say("WHAT?! The Call... it's protecting itself? That's not FAIR!", "Timrek");
    await say("This isn't over, kid! I'll be back! The WAC days will return! MWAHAHA... ha... RETREAT!", "Timrek");
    await S.walk(t, "rrr"); M.sfx && M.sfx("door"); S.remove(t);
    await say("Timrek runs off toward his escape pod. FWOOOSH! It blasts off through the roof.");
    S.remove(k);
    M.setFlag("labDone"); M.music && M.music("evolve");
    const sc = S.spawn({ id: "sci_s", x: 7, y: 10, look: LOOK.scientist, dir: "up", name: "Scientist" });
    await S.walk(sc, "uuu");
    await say("Is it over? Is The Call okay? ...It's still going! Thank goodness.", "Scientist");
    await say("That BACemon is Keepalive. The spirit of The Call. It's the reason it never ended. Not in forty-six days.", "Scientist");
    await say("Timrek built this to catch it. He never got to use it. You should have it.", "Scientist");
    await S.give("admincall");
    await say("It's an Admin Call. It catches anything, every time. Keepalive's still floating by the core.", "Scientist");
    await S.walk(sc, "ddd"); S.remove(sc);
    M.rebuild("lab_server"); await M.enter("lab_server", M.P.x, M.P.y, M.P.dir, { instant: true });
  }
  async function keepaliveTalk() {
    await say("Keepalive is floating in front of the core. It hums like a call that never hangs up.");
    if (!(await M.yesno("Battle Keepalive?"))) return;
    M.vo && M.vo("heylook", { cool: 5 });
    const r = await S.wild("keepalive", 50, { legendary: true, music: "rival", canRun: true });
    if (r === "caught") { M.setFlag("keepCaught"); S.hide("keepalive"); await say("Keepalive joined your team! The Call will keep going, wherever you go."); return; }
    if (r === "win") await say("Keepalive faded back into the core. It's still in there. It's still keeping the call alive.");
  }
  async function sciTalk() {
    if (M.flag("blimpPVP")) { await say("The Call's safe. I'm going to stay and keep an eye on the core. And on Keepalive.", "Scientist"); return; }
    await say("The blimp pilot says he'll take you to PVPHQ. It's the closest town. And the last gym, I hear.", "Scientist");
    M.setFlag("pilotReady");
  }

  /* ---------------- PVPHQ ---------------- */
  MAPS.pvphq = {
    name: "PVPHQ", town: 1, music: "mccIsland",
    legend: { "=": { t: "pv_floor" }, "-": { t: "pv_road" }, Y: { t: "hp_lamp", solid: 1, say: "A lamp post with a little PVPHQ banner." }, S: { t: "sign", solid: 1, sign: 1 } },
    rows: [
      "TTTTTTTTTTTTTT----TTTTTTTTTTTTTT",
      "TTT===========----===========TTT",
      "T============S----=============T",
      "T=============----=============T",
      "T=============----=============T",
      "T=============----=============T",
      "T=============----=============T",
      "T=============----=============T",
      "T=============----=============T",
      "T====Y========----========Y====T",
      "T=============----=============T",
      "T------------------------------T",
      "T------------------------------T",
      "T=============----S============T",
      "T=============----=============T",
      "T=============----========Y====T",
      "T=============----=============T",
      "T=============----=============T",
      "T=============----=============T",
      "T=============----=============T",
      "T=========Y===----=============T",
      "T=============----=============T",
      "T=============----=============T",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    blds: [
      { x: 2, y: 3, w: 8, h: 4, kind: "blimp", door: 3, to: "blimp_in", tx: 6, ty: 5, when: () => M.flag("blimpPVP") },
      { x: 19, y: 3, w: 8, h: 5, kind: "pvparena", door: 3, sign: "PVPHQ", to: "gym8", tx: 8, ty: 14 },
      { x: 3, y: 14, w: 6, h: 4, kind: "bacenter", door: 3, to: "pvp_center", tx: 7, ty: 8 },
      { x: 9, y: 15, w: 4, h: 3, sign: "KITS", roof: "#c83a3a", door: 2, to: "pvp_mart", tx: 4, ty: 6 },
      { x: 23, y: 13, w: 4, h: 6, kind: "ranked", door: 1, to: "pvp_ranked", tx: 6, ty: 7, lock: () => !M.flag("champion") && "The Ranked Ladder. A sign: \"OPENS FOR CHAMPIONS ONLY.\"" },
      { x: 19, y: 17, w: 4, h: 4, kind: "suburb", roof: "brown", door: 2, to: "pvp_house1", tx: 4, ty: 6 },
      { x: 27, y: 15, w: 4, h: 4, kind: "suburb", roof: "purple", door: 2, to: "pvp_house2", tx: 4, ty: 6 },
    ],
    signs: [{ x: 13, y: 2, text: "NORTH: THE WAC ROAD\nOnly trainers with all eight badges may pass." }, { x: 18, y: 13, text: "PVPHQ\nWhere BAC PVPs.\nNo hacking. Seriously." }],
    hidden: [{ x: 30, y: 2, item: "luckybagel" }, { x: 1, y: 22, item: "maxrejoin" }],
    npcs: [
      { id: "pv_guard", x: 15, y: 1, look: LOOK.pvper, dir: "down", hide: "wacOpen", name: "Gatekeeper", talk: wacGate },
      { id: "pv_1", x: 8, y: 8, look: LOOK.pvper, move: "wander", range: 2, talk: "Welcome to PVPHQ! Everyone here is a PvP god. Or at least they say so in chat." },
      { id: "pv_2", x: 24, y: 10, look: LOOK.kid, move: "wander", range: 2, talk: "BryceTheKing runs the arena. The Bryce situation is crazy. Nobody will tell me what the situation is." },
      { id: "pv_3", x: 12, y: 19, look: LOOK.old, dir: "right", talk: "In my day, PvP meant two sticks and a lot of yelling. Now look at it. Kits! Ranked! Crowns!" },
      { id: "pv_4", x: 29, y: 20, look: LOOK.girl, move: "turn", talk: "The Ranked Ladder only opens for Champions. I'm going to be Champion someday. Right after I finish this snack." },
      { id: "pv_t1", x: 9, y: 11, look: LOOK.pvper, dir: "down", sight: 3, trainer: { id: "pv_t1", cls: "pvper", name: "Kenji", team: [["serverpent", 48], ["lagbandit", 49]], money: 1176, intro: "1v1 me! Right now! No kit, no problem!", lose: "GG. Wait, no, that wasn't GG. I lost.", after: "Bryce trains Dragon types. Ice and Fairy moves hit Dragons hard." } },
      { id: "pv_t2", x: 26, y: 12, look: LOOK.pvper, dir: "left", sight: 3, trainer: { id: "pv_t2", cls: "pvper", name: "Zoe", team: [["shadepup", 48], ["foxkit", 48], ["vikingcat", 49]], money: 1176, intro: "My combo is unstoppable! Battle!", lose: "My combo stopped.", after: "Ranked's for Champions only. I'm practicing for when they let me in." } },
    ],
  };
  async function wacGate() {
    if ((M.G.badges || []).length < 8) { await say("The WAC Road leads to The Call. The BAC League. Only trainers with all eight badges get through.", "Gatekeeper"); await say("You have " + (M.G.badges || []).length + ". Come back with eight.", "Gatekeeper"); return; }
    if (!MAPS.wacroad) { await say("Eight badges! Wow. The WAC Road's being fixed up for you. Come back very soon.", "Gatekeeper"); return; }
    await say("Eight badges! You're ready. The WAC Road is all yours. The Call is waiting at the end.", "Gatekeeper");
    M.setFlag("wacOpen"); const g = S.npc("pv_guard"); if (g) { await S.walk(g, "r"); S.remove(g); }
  }
  center("pvp_center", "PVPHQ", ["pvphq", 6, 18], { npcs: [
    { id: "pvc1", x: 11, y: 5, look: LOOK.pvper, move: "wander", range: 1, talk: "I come here after every match. I come here a lot." },
  ] });
  MAPS.pvp_mart = {
    name: "PVPHQ Kit Shop", outdoor: false, music: "mart",
    legend: { " ": VOID, A: wall("tl_wT"), a: wall("pv_obsid", "Obsidian walls. The kit shop is very serious about not getting blown up."), ".": floor("pv_floor"), k: counter("hx_bar", "The kit counter."), m: wall("b_shelf", "Kits: Starter Kit, Pro Kit, Pro Kit 2, Pro Kit 2 Deluxe."), X: floor("o_mat") },
    rows: [" AAAAAAA ", " aaaaaaa ", " kk...m. ", " k...... ", " ....m.. ", " ....... ", " ....... ", " ...X... "],
    warps: [{ x: 4, y: 7, to: "pvphq", tx: 11, ty: 18, dir: "down" }],
    npcs: [{ id: "pvm_clerk", x: 2, y: 3, look: LOOK.pvper, still: true, dir: "down", talk: async () => { await say("Welcome to the Kit Shop! Gear up before the arena. Or before the WAC Road. Or both."); await M.shop(["ultracall", "endlesstea", "sweettea", "maxrejoin", "rejoin", "zebrabread", "cheeseburger", "maxdnd", "leavecall", "energydrink"]); } }],
  };
  apt("pvp_house1", "PVPHQ", ["pvphq", 21, 21], [
    { id: "pvh1", x: 5, y: 4, look: LOOK.pvper, dir: "down", talk: "My brother's on the Ranked Ladder. He's ranked last. He's very proud of it." },
    { id: "pvh2", x: 2, y: 3, look: LOOK.kid, dir: "left", talk: "When I grow up, I want to be a PVPer. Or a baker. Maybe a PVPer who bakes." },
  ]);
  apt("pvp_house2", "PVPHQ", ["pvphq", 29, 19], [
    { id: "pvh3", x: 3, y: 4, look: LOOK.granny, dir: "right", talk: async () => {
      if (!M.flag("pvGift")) { M.setFlag("pvGift"); await say("Ooh, a visitor! You look like you're going places. Take this, for the road."); await S.give("energydrink"); return; }
      await say("My grandson says I'm the best PvPer in the house. There are two of us. He's six.");
    } },
  ]);

  /* ---------------- Gym 8: BryceTheKing (Dragon), knockback pads ---------------- */
  MAPS.gym8 = {
    name: "PVPHQ Arena", outdoor: false, music: "gymBuilding",
    legend: { " ": VOID, A: wall("pv_banner"), a: wall("pv_obsid"), ".": floor("pv_sand"), o: wall("pv_obsid", "An obsidian pillar. Unbreakable. Like Bryce's confidence."), X: floor("t_mat"), "*": floor("pv_stop"),
      u: { t: "pv_kbU", belt: "up" }, d: { t: "pv_kbD", belt: "down" }, l: { t: "pv_kbL", belt: "left" }, r: { t: "pv_kbR", belt: "right" } },
    rows: [
      " AAAAAAAAAAAAAAA ",
      " aaaaaaaaaaaaaaa ",
      " ............... ",
      " u.............. ",
      " u.ooooo.d.ooooo ",
      " u.o...o.d.o...d ",
      " u.o...o.d.o...d ",
      " u.o...rrd.o...d ",
      " u.oo.oo.d.oo.od ",
      " u.......d.....d ",
      " u.......d.....d ",
      " u..rrrr...llll. ",
      " u.............. ",
      " *.............. ",
      " ............... ",
      " .......X....... ",
    ],
    warps: [{ x: 8, y: 15, to: "pvphq", tx: 22, ty: 8, dir: "down" }],
    npcs: [
      { id: "g8_guide", x: 10, y: 14, look: LOOK.pvper, dir: "left", talk: ["Welcome to the PVPHQ Arena! Bryce uses Dragon types. Ice, Dragon and Fairy moves hit them hard.", "Watch out for the knockback pads. They'll throw you right across the arena. Some of them help. Some of them REALLY don't."] },
      { id: "g8_t1", x: 5, y: 6, look: LOOK.pvper, dir: "down", sight: 2, trainer: { id: "g8_t1", cls: "pvper", name: "Nash", team: [["serverpent", 50], ["datadrake", 51]], money: 1224, intro: "You found the secret box! Now fight for it!", lose: "The box was empty anyway.", after: "The left wall's pads go UP. Just saying." } },
      { id: "g8_t2", x: 13, y: 6, look: LOOK.pvper, dir: "down", sight: 2, trainer: { id: "g8_t2", cls: "ace", name: "Vera", team: [["leviafin", 51], ["datadrake", 51]], money: 2040, intro: "Dragons are the kings of PvP! Well, Bryce is the king. Dragons are the princes!", lose: "The princes have fallen.", after: "Bryce gets his crown back every time someone beats him. He has a lot of crowns." } },
      { id: "g8_t3", x: 12, y: 13, look: LOOK.pvper, dir: "left", sight: 3, trainer: { id: "g8_t3", cls: "pvper", name: "Rio", team: [["serverpent", 50], ["leviafin", 50], ["serverpent", 51]], money: 1224, intro: "First one to the king has to get past me!", lose: "Okay, okay, go see the king.", after: "Everybody tries to go straight up the middle. Everybody gets knocked back." } },
      { id: "bryce", x: 8, y: 2, look: LOOK.bryce, dir: "down", name: "BryceTheKing", talk: bryceGym },
    ],
  };
  async function bryceGym() {
    if ((M.G.badges || []).includes(7)) { await say("The King Badge looks good on you. The WAC Road's north of town. The Call's waiting at the end. Go get it.", "BryceTheKing"); return; }
    await say("Bow before the king! ...Okay, you don't have to bow. Some people do. It's weird.", "BryceTheKing");
    await say("I'm BryceTheKing. Last Gym Leader. Best PVPer in BAC. And the Bryce situation? It's crazy. You don't even know.", "BryceTheKing");
    await say("Nobody knows. That's what makes it crazy.", "BryceTheKing");
    await say("You beat Timrek? Okay, that's impressive. But Timrek doesn't have DRAGONS. Let's go!", "BryceTheKing");
    const r = await S.battle({ id: "leader8", cls: "leader", name: "BryceTheKing", portrait: "brycetheking", team: [["datadrake", 52], ["leviafin", 52], ["rexcavator", 53], ["mainframe", 56, ["servercrash", "dragonclaw", "flashcannon", "earthquake"]]], money: 5600, items: ["sweettea", "sweettea", "endlesstea"], ai: 2,
      lose: "The king... has been dethroned. That's a crazy situation.", win: "Long live the king! Come back when you're stronger!" });
    if (r !== "win") return;
    M.setFlag("tr:leader8");
    await say("You beat the king. That makes you... well, still not the king. But you get this. The King Badge!", "BryceTheKing");
    await badge(7, "BryceTheKing");
    await say("That's all eight badges. And take Disc 21. Dragon Claw. Very kingly.", "BryceTheKing");
    await S.give("disc21");
    await say("Now go north. The WAC Road leads to The Call. The BAC League. Four of the best trainers in BAC are waiting there. And then the Champion.", "BryceTheKing");
  }
  // the blimp takes you from the Lab to PVPHQ once Timrek's gone
  MAPS.blimp_in.npcs[0].talk = async () => {
    if (M.flag("blimpPVP")) { await say("PVPHQ, as promised. I'm going to sit here and think about my life choices.", "Pilot"); return; }
    if (!M.flag("labDone")) { await say(M.flag("labLanded") ? "We're at the Lab. The boss is inside. Please don't tell him I gave you a ride." : "...", "Pilot"); return; }
    await say("The boss left without us. AGAIN. In his glitter escape pod.", "Pilot");
    if (!(await M.yesno("I'm done with Team Terrible. Want a lift to PVPHQ? It's the closest town."))) { await say("I'll be here. Thinking about my life.", "Pilot"); return; }
    await M.fade(true, 20);
    await say("The blimp lifts off and flies away from the Lab, over the ocean...");
    M.setFlag("blimpPVP");
    await say("...and lands gently in the middle of a town full of arenas and banners. PVPHQ!");
    await M.fade(false, 20);
    await say("Here we are. PVPHQ. Good luck, kid. Nobody's ever beaten the boss twice. Well, nobody's beaten him once, until you.", "Pilot");
  };
  /* ---------------- chapter 9: the road to The Call ---------------- */
  Object.assign(LOOK, {
    horsey: { style: "short", hair: "#7a4a2a", shirt: "#b08968", pants: "#4a3a2a", acc: "boater", straw: "#d8b878", band: "#7a4a2a" },
    foxc: { style: "spiky", hair: "#2a2a34", shirt: "#ff5a36", pants: "#2a2a34", acc: "headset", pat: "logo", patC: "#f8d038" },
    adepta: { style: "short", hair: "#1a1a24", shirt: "#9d4edd", pants: "#2a2a34", acc: ["glasses", "headset"] },
    peter: { style: "short", hair: "#c8a060", shirt: "#b07cff", pants: "#3a2a4a", pat: "tie", tieC: "#f0d070" },
    exwac: { style: "cap", hat: "#6a6a72", shirt: "#7a6a5a", pants: "#3a3a48", hair: "#3a2a1a" },
    ace: { style: "long", hair: "#2a2a34", shirt: "#3a6ae8", pants: "#f4f4f4", acc: "headset" },
    ace2: { style: "short", hair: "#8a4a20", shirt: "#e8484a", pants: "#f4f4f4", acc: "headset" },
  });
  REGION.push({ id: "wacroad", name: "WAC Road", x: 190, y: 106, route: 1, maps: ["wacroad", "wac_cave"] },
    { id: "thecall", name: "The Call", x: 190, y: 84, blurb: "The BAC League. Every call's biggest moment.", maps: ["thecall", "call_lobby", "e4_1", "e4_2", "e4_3", "e4_4", "champ", "fame"] });
  ROADS.push(["pvphq", "wacroad"], ["wacroad", "thecall"]);
  FLY.push(["thecall", "The Call", 10, 7]);

  /* ---------------- the gate north of PVPHQ ---------------- */
  // the road north leads to the WAC Road; a gate stays shut until the Gatekeeper sees all eight badges
  MAPS.pvphq.conn = { n: { map: "wacroad", off: 2 } };
  MAPS.pvphq.legend.G = { get t() { return M.flag("wacOpen") ? "pv_road" : "pv_stop"; }, get solid() { return !M.flag("wacOpen"); }, get say() { return M.flag("wacOpen") ? undefined : "A gate across the road. The Gatekeeper only opens it for trainers with all eight badges."; } };
  MAPS.pvphq.rows[1] = "TTT===========GGGG===========TTT";
  const gateKeeper = MAPS.pvphq.npcs.find(n => n.id === "pv_guard");
  gateKeeper.x = 16; gateKeeper.y = 2;
  gateKeeper.talk = async () => {
    await wacGate();
    const m = M.curMap();
    if (M.flag("wacOpen") && m && m.id === "pvphq") { M.sfx && M.sfx("door"); for (let x = 14; x < 18; x++) M.setTile(m, x, 1, "G"); }
  };

  /* ---------------- the WAC Road ---------------- */
  // the old We Are Committed hangouts. Everyone left for BAC; WAC's stuff is still out here, falling apart
  const WAC_JUNK = ["A pile of old WAC stuff. A broken chair, a cracked monitor, a mug that says \"WE ARE COMMITTED.\"", "Someone crossed out \"WE ARE COMMITTED\" and wrote \"we were.\""];
  MAPS.wacroad = {
    name: "WAC Road", music: "wacroad",
    legend: { "=": { t: "wr_ground" }, J: { t: "wr_junk", solid: 1, say: WAC_JUNK }, W: { t: "wr_sign", solid: 1, say: ["An old sign: \"WAC CLUBHOUSE. MEMBERS ONLY.\"", "Under it, in marker: \"there are no members.\""] }, S: { t: "sign", solid: 1, sign: 1 } },
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TKKKKKKKKKKKKKKKKKKKKKKKKKKT",
      "TKKKKKKKKKKKKKKKKKKKKKKKKKKT",
      "TKKKKKKKKKKKKKKKKKKKKKKKKKKT",
      "TKKKKKKKKKKK====KKKKKKKKKKKT",
      "TKKKKKKKKKKK====KKKKKKKKKKKT",
      "TKKKKKKKKKKK====KKKKKKKKKKKT",
      "TKKKKKKKKKKK====KKKKKKKKKKKT",
      "T..........S...............T",
      'T.."""""""""===="""""""""..T',
      'T.J"""""""""====""""""""J..T',
      'T.."""""""""===="""""""""..T',
      'T..""""""J""===="""""""""..T',
      'T.."""""""""===="""J"""""..T',
      'T.."""""""""===="""""""""..T',
      'T.."""""""""===="S"""""""..T',
      "T...........====...........T",
      "TLLLLLLLLLLL====LLLLLLLLLLLT",
      "TTT.........====......J..TTT",
      "T........W..====...........T",
      "T....J......====..........TT",
      "T.....J.....====..........TT",
      'T.........S.====.."""""""""T',
      'TT..........====.."""""""""T',
      'T"""""""""..====.."""""""""T',
      'T"""""""""..====.."""""""""T',
      'T"""""""""..====.."""""""""T',
      'T"""""""""..====.."""""""""T',
      "T...........====...........T",
      "TTTTTTTTTTTT====TTTTTTTTTTTT",
    ],
    conn: { s: { map: "pvphq", off: -2 } },
    blds: [{ x: 12, y: 1, w: 4, h: 3, kind: "cavemouth", door: 1, to: "wac_cave", tx: 13, ty: 24 }],
    signs: [{ x: 11, y: 8, text: "WAC ROAD\nThe Call is on the other side of the cave." }, { x: 17, y: 15, text: "\"WE ARE COMMITTED\"\nThe rest of the sign fell off a long time ago." }, { x: 10, y: 22, text: "WAC ROAD\nAll trainers past this point have eight badges.\nProbably." }],
    wild: { grass: { lv: [50, 55], mons: [["coolhound", 18], ["foxblaze", 16], ["shortsdemon", 14], ["saluton", 14], ["mustampede", 12], ["placeholdr", 10], ["gasmasque", 8], ["datadrake", 5], ["scrollimp", 3, 30, 34]] } },
    items: [{ x: 2, y: 25, item: "maxrejoin" }, { x: 25, y: 9, item: "luckybagel" }, { x: 20, y: 27, item: "zebrabread" }],
    hidden: [{ x: 26, y: 28, item: "luckybagel" }, { x: 1, y: 8, item: "endlesstea" }],
    npcs: [
      { id: "wr_old", x: 7, y: 19, look: LOOK.exwac, dir: "left", talk: ["I used to be in WAC. We Are Committed. Committed to arguing, mostly.", "Then everybody left and started BAC. It's way nicer over there. I just come here for the nostalgia."] },
      { id: "wr_old2", x: 20, y: 16, look: LOOK.exwac, dir: "left", talk: "The old WAC clubhouse is somewhere in that cave. And The Call is on the other side. Funny how that works." },
      { id: "wr_t1", x: 13, y: 21, look: LOOK.ace, dir: "down", sight: 4, trainer: { id: "wr_t1", cls: "ace", name: "Quinn", team: [["coolhound", 52], ["foxblaze", 53], ["mustampede", 53]], money: 2120, intro: "Eight badges? Prove it! The Call doesn't let just anyone in!", lose: "Okay, you're the real deal.", after: "Past the cave is The Call. The Elite Four. Then the Champion." } },
      { id: "wr_t2", x: 5, y: 26, look: LOOK.pvper, dir: "right", sight: 3, trainer: { id: "wr_t2", cls: "pvper", name: "Dax", team: [["saluton", 53], ["datadrake", 53]], money: 1272, intro: "One last battle before The Call! Make it count!", lose: "That counted.", after: "My Saluton salutes everyone. It saluted you. You didn't salute back." } },
      { id: "wr_t3", x: 21, y: 24, look: LOOK.ace2, dir: "left", sight: 4, trainer: { id: "wr_t3", cls: "ace", name: "Remi", team: [["shortsdemon", 52], ["gasmasque", 54]], money: 2160, intro: "I've been watching battle videos all day. Forty in a row! Now it's your turn!", lose: "I need to watch more videos.", after: "Shortsdemon sends you forty videos in a row. You can't stop watching. Trust me." } },
      { id: "wr_t4", x: 6, y: 12, look: LOOK.ace, dir: "right", sight: 4, trainer: { id: "wr_t4", cls: "ace", name: "Ash", team: [["placeholdr", 53], ["coolhound", 53], ["datadrake", 54]], money: 2160, intro: "My Placeholdr's description says \"coming soon.\" Its battle is coming NOW!", lose: "Coming soon: a rematch.", after: "Placeholdr's dex entry still isn't finished. Nobody knows what it is." } },
      { id: "wr_t5", x: 22, y: 11, look: LOOK.pvper, dir: "left", sight: 4, trainer: { id: "wr_t5", cls: "pvper", name: "Juno", team: [["foxblaze", 53], ["vikingcat", 53], ["gorillatte", 54]], money: 1296, intro: "Last stop before the cave! Show me what eight badges looks like!", lose: "So that's what eight badges looks like.", after: "There's a deep chasm in the cave. Bring your Gorilla Grip. And your Pickaxe." } },
    ],
  };
  // the cave: smash through, then push a boulder into the chasm to get across (leave and come back to reset the boulders)
  MAPS.wac_cave = {
    name: "WAC Road Cave", outdoor: false, music: "wacroad", resetOnEnter: true,
    legend: {
      X: { t: "cv_chasm", solid: 1, say: "A deep, dark chasm. Way too wide to jump. Way too deep to look at for long." },
      o: { t: "cv_hole", solid: 1, hole: 1, fill: "c", fillSay: "The boulder dropped into the chasm and wedged in tight! You can walk across now!", say: "A narrow spot in the chasm. Something big and heavy could fill it in." },
      R: { t: "cboulder", solid: 1, push: 1, under: "cfloor", base: "c" },
      J: { t: "wr_junk", solid: 1, say: ["A pile of WAC stuff. A poster: \"WAC MEETING TONIGHT. ATTENDANCE MANDATORY.\"", "Nobody came."] },
    },
    rows: [
      "CCCCCCCCCCCCccccCCCCCCCCCCCC",
      "CCCCCCCCCCCCccccCCCCCCCCCCCC",
      "CCCCCCCCCCCCccccCCCCCCCCCCCC",
      "CCCwwccccccccccccccccccccCCC",
      "CCCwceeeecccccccccceeeeccCCC",
      "CCCcceeeecccccccccceeeeccCCC",
      "CCCccccccccccccccccccccccCCC",
      "CCCccccccccccccccccccccccCCC",
      "CCCccccccccccccccccccccccCCC",
      "CCCXXXXXoXXXXXXXXXXoXXXXXCCC",
      "CCCccccccRcccccccRcccccccCCC",
      "CCCccccccccccccccccccccccCCC",
      "CCCccccCCCCCCCCCCCCCCccccCCC",
      "CCCCrCCCCCCCCCCCCCCCCCCrCCCC",
      "CCCccccCCCCCCCCCCCCCCccccCCC",
      "CCCccccCCCeeeeeeeeCCCccccCCC",
      "CCCccccCCCeeeeeeeeCCCccccCCC",
      "CCCccccCCCeeeeJeeeCCCccccCCC",
      "CCCccccCCCeeeeeeeeCCCccccCCC",
      "CCCccccccccccccccccccccccCCC",
      "CCCccccccccccccccccccccccCCC",
      "CCCeeeeeecccccccccceeeeeeCCC",
      "CCCeeeeeecccccccccceeeeeeCCC",
      "CCCCCCCCCCCCccccCCCCCCCCCCCC",
      "CCCCCCCCCCCCccccCCCCCCCCCCCC",
      "CCCCCCCCCCCCccccCCCCCCCCCCCC",
    ],
    warps: [12, 13, 14, 15].map(x => ({ x, y: 25, to: "wacroad", tx: 13, ty: 4, dir: "down" })).concat([12, 13, 14, 15].map(x => ({ x, y: 0, to: "thecall", tx: 10, ty: 16, dir: "up" }))),
    wild: { cave: { lv: [51, 56], rate: 10, mons: [["cobblegen", 16], ["coolhound", 14], ["slimewall", 14], ["shortsdemon", 12], ["gasmasque", 12], ["rexcavator", 8], ["datadrake", 8], ["islandor", 6], ["disconnect", 4], ["raptorock", 6, 36, 37]] }, water: { lv: [50, 54], mons: [["leviafin", 60], ["icedtortoise", 40]] } },
    items: [{ x: 3, y: 17, item: "maxrejoin" }, { x: 17, y: 16, item: "luckybagel" }, { x: 23, y: 4, item: "zebrabread" }, { x: 24, y: 18, item: "ultracall" }],
    hidden: [{ x: 3, y: 22, item: "endlesstea" }, { x: 24, y: 7, item: "maxdnd" }, { x: 10, y: 18, item: "maxrejoin" }],
    npcs: [
      { id: "wc_t1", x: 11, y: 20, look: LOOK.hiker, dir: "right", sight: 4, trainer: { id: "wc_t1", cls: "hiker", name: "Bram", team: [["cobblegen", 53], ["slimewall", 54], ["rexcavator", 55]], money: 1320, intro: "This cave used to be WAC's secret clubhouse! Now it's MY clubhouse!", lose: "Okay, it's a shared clubhouse.", after: "Push a boulder into a narrow spot in the chasm. That's the only way across." } },
      { id: "wc_t2", x: 22, y: 17, look: LOOK.ace2, dir: "up", sight: 3, trainer: { id: "wc_t2", cls: "ace", name: "Sky", team: [["islandor", 54], ["datadrake", 55]], money: 2200, intro: "The Call is so close I can hear it! But first, you!", lose: "I can still hear it. Barely.", after: "People say the Elite Four are the four nicest people in BAC. They're also the four toughest." } },
      { id: "wc_t3", x: 15, y: 6, look: LOOK.ace, dir: "left", sight: 4, trainer: { id: "wc_t3", cls: "ace", name: "Tess", team: [["coolhound", 54], ["shortsdemon", 54], ["gorillatte", 55]], money: 2200, intro: "You got across the chasm? Impressive! One more battle before The Call!", lose: "Go on. The Call's right up there.", after: "Heal up at the lobby. Once you're in with the Elite Four, there's no leaving until it's over." } },
      { id: "wc_old", x: 6, y: 20, look: LOOK.exwac, dir: "down", talk: ["This was the WAC clubhouse. We had meetings here. Well, I had meetings here.", "Everybody else was already in a call. A BAC call. ...They seemed happy."] },
    ],
  };

  /* ---------------- The Call ---------------- */
  MAPS.thecall = {
    name: "The Call", town: 1, music: "league",
    legend: { "=": { t: "lg_floor" }, "-": { t: "lg_carpet" }, S: { t: "sign", solid: 1, sign: 1 } },
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTT",
      "TTT================TTT",
      "T====================T",
      "T====================T",
      "T====================T",
      "T====================T",
      "T====================T",
      "T========----========T",
      "T========----========T",
      "T=======S----========T",
      "T========----========T",
      "T========----========T",
      "T=fffff==----==fffff=T",
      "T=fffff==----==fffff=T",
      "T=fffff==----==fffff=T",
      "T========----========T",
      "TT=======----=======TT",
      "TTTTTTTTT----TTTTTTTTT",
    ],
    blds: [{ x: 6, y: 2, w: 9, h: 5, kind: "callhq", door: 4, to: "call_lobby", tx: 7, ty: 7 }],
    signs: [{ x: 8, y: 9, text: "THE CALL\nThe BAC League.\nThe call that never ends." }],
    warps: [9, 10, 11, 12].map(x => ({ x, y: 17, to: "wac_cave", tx: 13, ty: 1, dir: "down" })),
    npcs: [
      { id: "tc_1", x: 4, y: 10, look: LOOK.ace, move: "wander", range: 1, talk: "I made it here once. Lost to the very first Elite Four member. He was SO nice about it." },
      { id: "tc_2", x: 17, y: 10, look: LOOK.old, dir: "left", talk: "Every Champion's team goes into the Hall of Fame. Forever. Even if the call ends. Which it won't." },
    ],
  };
  const fameText = () => {
    const F = M.G.fame || [];
    if (!F.length) return "The Hall of Fame screen. \"NO CHAMPIONS YET.\" It's waiting for someone.";
    const f = F[F.length - 1];
    return [F.length === 1 ? "The Hall of Fame screen. One team is recorded here." : "The Hall of Fame screen. " + F.length + " teams are recorded here.",
      "Latest: " + f.name + " with " + f.team.map(m => (m.nick || DATA.SPECIES[m.id].name) + " Lv. " + m.lv).join(", ") + "."];
  };
  MAPS.call_lobby = {
    name: "The Call", outdoor: false, music: "league",
    legend: { " ": VOID, A: wall("lg_wT"), a: wall("lg_wB"), ".": floor("lg_floor"), "-": floor("lg_carpet"), X: floor("lg_carpet"), D: floor("lg_door"),
      k: counter("h_counter", "The counter."), f: wall("h_plant", "A plant in a BAC-purple pot. It has seen a lot of Champions."), p: { t: "h_pc", solid: 1, pc: 1 },
      m: { t: "hf_machine", solid: 1, get say() { return fameText(); } } },
    rows: [" AAAAAAAAAAAAA ", " aaaaaaDaaaaaa ", " .....---..... ", " kkk..---..kkk ", " .....---..... ", " mf...---...fp ", " .....---..... ", " .....-X-..... "],
    warps: [{ x: 7, y: 7, to: "thecall", tx: 10, ty: 7, dir: "down" }],
    triggers: [{ x: 7, y: 1, run: async () => {
      if (!(await M.yesno("Past this door are the Elite Four. Once you go in, there's no turning back until it's over. Go in?"))) { await S.walkP("d"); return; }
      for (const k of [1, 2, 3, 4]) { M.setFlag("e4_" + k, 0); M.rebuild("e4_" + k); }
      M.setFlag("champWin", 0); M.rebuild("champ");
      M.vo && M.vo("readysetgo", { cool: 30 });
      await M.enter("e4_1", 5, 9, "up");
    } }],
    npcs: [
      { id: "cl_mod", x: 2, y: 2, look: LOOK.nurse, still: true, dir: "down", name: "Call Mod", talk: async () => {
        await say("Welcome to The Call! Let me rejoin your BACemon to the call.", "Call Mod");
        M.music && M.music(null); M.sfx && M.sfx("heal"); await M.wait(110); S.heal(); M.G.heal = { map: "thecall", x: 10, y: 7 }; M.music && M.music("league");
        await say("All set! Good luck in there. They're tough. And very nice.", "Call Mod");
      } },
      { id: "cl_shop", x: 12, y: 2, look: LOOK.clerk, still: true, dir: "down", talk: async () => { await say("Last chance to stock up!"); await M.shop(["ultracall", "endlesstea", "sweettea", "maxrejoin", "rejoin", "zebrabread", "cheeseburger", "energydrink", "maxdnd"]); } },
      { id: "cl_guard", x: 8, y: 2, look: LOOK.usher, dir: "down", talk: () => say(M.flag("champion") ? "Back for more? The Elite Four got stronger since last time. They train every day now. Because of you." : "Eight badges? You're cleared. The Elite Four are through that door. Heal up first. Seriously.") },
    ],
  };

  /* ---------------- the Elite Four ---------------- */
  // four rooms in a row: win to open the door to the next one. The doors close again whenever you start over.
  const e4Door = k => ({ get t() { return M.flag("e4_" + k) ? "lg_doorOpen" : "lg_door"; }, get solid() { return !M.flag("e4_" + k); }, get say() { return M.flag("e4_" + k) ? undefined : "The door is locked. You have to win to go on."; } });
  const E4 = [
    { id: "e4_1", name: "Horsey2800", portrait: "horsey2800", look: LOOK.horsey, floor: "sb_dirt",
      legend: { h: wall("gf_hay", "A hay bale. Fresh, for the horses. And the Ground types."), F: wall("gf_fence", "A sturdy wooden fence. Horse-approved.") },
      rows: [" AAAAAAAAA ", " aaaadaaaa ", " h.......h ", " ......... ", " F.......F ", " F...-...F ", " ....-.... ", " h...-...h ", " ....-.... ", " ....-.... ", "           "],
      team: [["mustampede", 56], ["chocolossus", 56], ["stumperor", 57], ["committree", 57], ["mustampede", 59, ["stampede", "earthquake", "horsedefense", "rockslide"]]],
      intro: ["Welcome to The Call. I'm Horsey2800, first of the Elite Four. And an avid horse defender.", "Every BACemon deserves respect. Especially horses. And Ground types are a horse's best friend.", "Defend yourself!"],
      lose: "You defended yourself like a true horse defender.", after: "Go on. The next room's through that door. Say hi to Foxc08 for me." },
    { id: "e4_2", name: "Foxc08", portrait: "foxc08", look: LOOK.foxc, floor: "lg_floor",
      legend: { c: wall("e4_cube", "A puzzle cube. Solved. Of course it's solved."), F: wall("e4_fire", "A fire pit. It's warm in here. Really warm.") },
      rows: [" AAAAAAAAA ", " aaaadaaaa ", " F.c...c.F ", " ......... ", " c...-...c ", " ....-.... ", " F...-...F ", " ....-.... ", " c...-...c ", " ....-.... ", "           "],
      team: [["foxblaze", 57], ["cubik", 57], ["kaboombox", 58], ["wrathbagel", 58], ["foxblaze", 60, ["flamethrower", "firefang", "dragonclaw", "shadowball"]]],
      intro: ["I'm Foxc08. Pro puzzle cube solver. Second of the Elite Four.", "I can solve a cube in nine seconds. Let's see how fast you can solve my team!"],
      lose: "Solved. Faster than me, too. That's a new record.", after: "AdeptaHeretica's next. He's awesome. Everyone says so." },
    { id: "e4_3", name: "AdeptaHeretica", portrait: "adeptaheretica", look: LOOK.adepta, floor: "tl_floor",
      legend: { m: wall("e4_mask", "A statue wearing a gas mask. It says nothing. Dude, it's awesome."), v: wall("g6_void", "Total darkness. It goes on forever.") },
      rows: [" AAAAAAAAA ", " aaaadaaaa ", " m.......m ", " ......... ", " v...-...v ", " v...-...v ", " m...-...m ", " ....-.... ", " ....-.... ", " ....-.... ", "           "],
      team: [["coolhound", 58], ["gasmasque", 58], ["lagbandit", 58], ["disconnect", 59], ["gasmasque", 61, ["sludgebomb", "darkpulse", "toxic", "protect"]]],
      intro: ["Dude. You made it all the way to the third room? That's awesome.", "I'm AdeptaHeretica. Third of the Elite Four. My team's all Dark types. They're awesome too.", "Let's have an awesome battle."],
      lose: "Dude... that was awesome.", after: "Peter's last. He's in the theatre. Don't ask about his cat." },
    { id: "e4_4", name: "Peter from the Theatre", portrait: "peter", look: LOOK.peter, floor: "e4_stage",
      legend: { c: wall("e4_curtain", "A big red velvet curtain. It opens on cue."), s: floor("e4_spot") },
      rows: [" AAAAAAAAA ", " aaaadaaaa ", " c...s...c ", " c.......c ", " c...-...c ", " ....-.... ", " ....-.... ", " ....-.... ", " ....-.... ", " ....-.... ", "           "],
      team: [["dramask", 59], ["hornut", 59], ["natural20", 60], ["hellynx", 60], ["dramask", 62, ["dramaticpause", "moonblast", "psychic", "dazzlinggleam"]]],
      intro: ["WELCOME, welcome, to the theatre! I'm Peter from the Theatre. Last of the Elite Four.", "Tonight's show: YOU versus ME. My cat's in the audience. He's sitting on the heater. He likes it warm. Don't ask.", "...And... ACTION!"],
      lose: "Bravo! BRAVO! Encore! ...No, wait, don't encore. I'm out of BACemon.", after: "The Champion is through that door. Break a leg! Not literally. We've had enough of that this year." },
  ];
  // after you're Champion they train harder: everyone comes back stronger
  const rematchTeam = team => team.map(([s, lv, mv]) => [s, lv + 13, mv]);
  E4.forEach((e, i) => {
    const k = i + 1, next = i < 3 ? [E4[i + 1].id, 5, 9] : ["champ", 6, 10];
    MAPS[e.id] = {
      name: "The Call", outdoor: false, music: "league", noEscape: 1,
      legend: Object.assign({ " ": VOID, A: wall("lg_wT"), a: wall("lg_wB"), ".": floor(e.floor), "-": floor("lg_carpet"), d: e4Door(k) }, e.legend),
      rows: e.rows,
      warps: [{ x: 5, y: 1, to: next[0], tx: next[1], ty: next[2], dir: "up" }],
      npcs: [{ id: e.id + "_m", x: 5, y: 3, look: e.look, dir: "down", name: e.name, talk: async () => {
        if (M.flag("e4_" + k)) { await say(e.after, e.name); return; }
        for (const l of e.intro) await say(l, e.name);
        const again = M.flag("champion");
        const r = await S.battle({ id: e.id + (again ? "_r" : ""), cls: "elite", name: e.name, portrait: e.portrait, team: again ? rematchTeam(e.team) : e.team, money: again ? 9000 + i * 500 : 6000 + i * 400, items: ["endlesstea", "endlesstea"], ai: 2, music: "gym",
          lose: e.lose, win: "Good battle! The Call will be here when you're ready to try again." }, S.npc(e.id + "_m"));
        if (r !== "win") return;
        M.setFlag("e4_" + k); M.sfx && M.sfx("door");
        M.setTile(M.curMap(), 5, 1, "d");
        await say(e.after, e.name);
      } }],
    };
  });

  /* ---------------- the Champion ---------------- */
  MAPS.champ = {
    name: "The Call", outdoor: false, music: "league", noEscape: 1,
    legend: { " ": VOID, A: wall("lg_wT"), a: wall("lg_wB"), ".": floor("lg_floor"), "-": floor("lg_carpet"), L: floor("ch_logo"), i: wall("pv_obsid", "A tall pillar. There's a little BAC logo carved into it."),
      d: { get t() { return M.flag("champWin") ? "lg_doorOpen" : "lg_door"; }, get solid() { return !M.flag("champWin"); } } },
    rows: [" AAAAAAAAAAA ", " aaaaadaaaaa ", " ........... ", " .i...L...i. ", " ........... ", " .i...-...i. ", " .....-..... ", " .i...-...i. ", " .....-..... ", " .....-..... ", " .....-..... ", "             "],
    warps: [{ x: 6, y: 1, to: "fame", tx: 6, ty: 8, dir: "up" }],
    npcs: [{ id: "champ_bagel", x: 6, y: 3, look: LOOK.bagel, dir: "down", name: "Bagel", talk: champBagel }],
    onEnter: async () => { if (!M.flag("champWin")) M.vo && M.vo("enjoyshow", { cool: 30 }); },
  };
  async function champBagel() {
    if (M.flag("champWin")) { await say("Go on! The Hall of Fame's through there. You earned it, Champion.", "Bagel"); return; }
    const again = M.flag("champion");
    if (again) {
      await say("HEY LOOK! It's {p}! Back for another round?", "Bagel");
      await say("I've been training every day since you beat me. My arm's all healed up, too. Let's go!", "Bagel");
    } else {
      M.vo && M.vo("heylook", { cool: 5 });
      await say("HEY LOOK! It's {p}!", "Bagel");
      await say("I got here first! I beat the Elite Four last week. I'm the Champion now! With one arm in a sling!", "Bagel");
      await say("Remember Lobby Town? Mortimer's house? We picked our BACemon the same day. That was our very first battle.", "Bagel");
      await say("You've been right behind me the whole way. Vanilla Gorilla. Illinois. MCC Island. Home 2. The Harpy Express. Hersheypark. SkyBlock.", "Bagel");
      await say("And you stopped Timrek. You saved The Call. ...That's pretty Champion-y, honestly.", "Bagel");
      await say("But I'm not giving up this chair without a fight. This is the last battle. Let's make it the best one. Bagel approved?", "Bagel");
    }
    const fin = { bacorn: "committree", sizzlet: "searhog", ravepup: "ravershark" }[M.G.rival] || "searhog";
    const team = [["megaphowl", 62], ["everybagel", 62], ["voltabby", 61], ["chocolossus", 62], ["frostbagel", 61], [fin, 65, null]];
    const r = await S.battle({ id: again ? "champ_r" : "champ", cls: "champion", name: "Bagel", portrait: "bagel", team: again ? rematchTeam(team) : team, money: again ? 16000 : 12000, items: ["endlesstea", "endlesstea", "zebrabread"], ai: 2, music: "champion",
      lose: "...You did it. You really did it.", win: "GG! Train up and come back. The Champion's chair will be right here. With me in it." });
    if (r !== "win") return;
    M.setFlag("champWin"); M.setTile(M.curMap(), 6, 1, "d"); M.sfx && M.sfx("door");
    if (again) { M.setFlag("champAgain"); await say("Still the Champion! I'll get you next time, {p}. Bagel promise.", "Bagel"); return; }
    M.vo && M.vo("wedidit", { cool: 10 });
    await say("I lost. To YOU. ...And it feels kind of great?", "Bagel");
    await say("You're the Champion now, {p}. Bagel approved. Forever.", "Bagel");
    await say("Come on. There's one more room. And I think somebody's on their way.", "Bagel");
  }

  /* ---------------- the Hall of Fame ---------------- */
  MAPS.fame = {
    name: "Hall of Fame", outdoor: false, music: "fame", noEscape: 1,
    legend: { " ": VOID, A: wall("lg_wT"), a: wall("lg_wB"), ".": floor("hf_floor"), m: { t: "hf_machine", solid: 1 } },
    rows: [" AAAAAAAAAAA ", " aaaaaaaaaaa ", " .....m..... ", " ........... ", " ........... ", " ........... ", " ........... ", " ........... ", " ........... "],
    onEnter: () => hallOfFame(),
  };
  function recordTeam() {
    M.G.fame = M.G.fame || [];
    M.G.fame.push({ t: Date.now(), name: M.G.name, team: M.G.party.map(m => ({ id: m.id, lv: m.lv, nick: m.nick || null, gold: !!m.gold })) });
    if (M.G.fame.length > 30) M.G.fame.splice(0, M.G.fame.length - 30);
  }
  async function hallOfFame() {
    const first = !M.flag("champion");
    await S.walkP("uuuuu");
    if (first) {
      const bg = S.spawn({ id: "hf_bg", x: 6, y: 8, look: LOOK.bagel, dir: "up", name: "Bagel" });
      await S.walk(bg, "uuuul"); S.face(bg, "up");
      await say("This is it. The Hall of Fame. I never made it in here. You beat me to it!", "Bagel");
      const mo = S.spawn({ id: "hf_mo", x: 6, y: 8, look: LOOK.mortimer, dir: "up", name: "Prof. Mortimer" });
      await S.walk(mo, "uuuu"); S.faceP(mo);
      await say("{p}! Bagel! I came as fast as I could. Well, as fast as a founding BACer without a BACup can.", "Prof. Mortimer");
      await say("I was there the day you two picked your first BACemon. And look at you now. A Champion!", "Prof. Mortimer");
      await say("This is the Hall of Fame. Every Champion's team is recorded here. Forever.", "Prof. Mortimer");
      await say("That's the Mortimer Guarantee.", "Prof. Mortimer");
      await say("Go on. Step up to the machine.", "Prof. Mortimer");
      S.face(null, "up");
    }
    M.sfx && M.sfx("pc");
    recordTeam();
    await say(first ? "{p}'s team was recorded in the Hall of Fame!" : "{p}'s team was recorded in the Hall of Fame again!");
    for (const m of M.G.party) await say(BATTLE.name(m) + " (Lv. " + m.lv + ")");
    M.vo && M.vo("committed", { cool: 5 });
    await say("WE'RE BACK AND COMMITTED!");
    if (first) { M.setFlag("champion"); M.G.champMs = M.G.champMs || M.G.ms || 0; M.afterChampion && M.afterChampion(); }
    if (first || (await M.yesno("Watch the credits again?"))) await credits();
    else await M.fade(true, 30);
    S.heal();
    await M.enter("home_up", 2, 3, "down", { instant: true });
    await M.fade(false, 30);
    if (first) {
      await say("...You're back home. There's a note from Mom on your desk.");
      await say("\"So proud of you, Champion! Prof. Mortimer called. He wants you to come by the lab. He still doesn't have a BACup.\"");
    }
  }
  // the end credits: everyone who made the call what it is
  const CREDITS = ["BACemon", "", "A BAC adventure", "", "", "STARRING", "", "You", "Bagel", "Prof. Mortimer", "", "", "GYM LEADERS", "", "Beaglez", "Mantatuber", "Blocks", "Timer", "Allan", "BrandonMP611", "Jaxosaurus", "BryceTheKing", "", "",
    "THE ELITE FOUR", "", "Horsey2800", "Foxc08", "AdeptaHeretica", "Peter from the Theatre", "", "", "ALSO IN THE CALL", "", "Intell", "Jakob", "M3tronette", "Samuel Seabury", "Finley", "The Ravers", "The Slimy Jokemaker", "The bodega cat", "and Timrek the Terrible", "", "",
    "SPECIAL THANKS", "", "Everyone who stayed on the call", "", "", "", "The call is still going.", "Thanks for keeping it alive.", "", "", "", "THE END"];
  async function credits() {
    await M.fade(true, 30);
    const L = CREDITS.length, stopAt = 94 + 17 * (L - 1);
    const p = M.push({
      s: 0, hold: 0,
      update(I) {
        if (I.hit("start")) { M.finish(this); return; }
        if (this.s < stopAt) this.s = Math.min(stopAt, this.s + (I.held("a") || I.held("b") ? 1.5 : 0.5));
        else if (++this.hold > 240 || (this.hold > 60 && I.hit("a"))) M.finish(this);
      },
      draw() {
        M.rect(0, 0, 240, 160, "#141a30");
        CREDITS.forEach((l, k) => {
          const y = 170 - this.s + k * 17; if (!l || y < -12 || y > 162) return;
          const head = l === l.toUpperCase() && /[A-Z]{3}/.test(l);
          M.ctext(l, 120, y, head ? "#f0d070" : "#ffffff", "#000000");
        });
      },
    });
    await M.fade(false, 30);
    await p;
    await M.fade(true, 30);
  }
  // Mom has something to say once you're Champion
  const momBase = MAPS.home_down.npcs.find(n => n.id === "mom").talk;
  MAPS.home_down.npcs.find(n => n.id === "mom").talk = async () => {
    if (!M.flag("champion")) return momBase();
    await say("My kid, the Champion! I told everyone. The neighbors. The mail carrier. A pigeon.", "Mom");
    M.sfx && M.sfx("heal"); await M.wait(80); S.heal();
    await say("Your BACemon are all rested up. Now go see Prof. Mortimer. And take a jacket.", "Mom");
  };
  /* ================= after the credits: the post-game ================= */
  Object.assign(LOOK, {
    stumberr: { style: "short", hair: "#5a3a1a", shirt: "#4aa3ff", pants: "#2a2a34", acc: "headset", pat: "logo", patC: "#f0d070" },
    donovan: { style: "short", hair: "#c8a060", shirt: "#3ab86a", pants: "#3a3a48", pat: "hood" },
    smper: { style: "cap", hat: "#5aa83a", shirt: "#8a6040", pants: "#3a3a48", hair: "#3a2a1a" },
    smper2: { style: "long", hair: "#e8c060", shirt: "#4a8ae8", pants: "#3a3a48" },
    host: { style: "short", hair: "#2a2a34", shirt: "#f08a24", pants: "#2a2a34", acc: "headset", pat: "logo", patC: "#28b4b4" },
    reff: { style: "short", hair: "#2a2a34", shirt: "#f4f4f4", pants: "#2a2a34", pat: "tie", tieC: "#c83a3a" },
  });
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  async function giftMon(sp, lv, place) {
    const m = BATTLE.mk(sp, lv, { met: { map: place, lv } }), r = M.addMon(m);
    M.sfx && M.sfx("keyitem");
    await say("{p} got " + DATA.SPECIES[sp].name + "!");
    if (r.where === "box") await say(DATA.SPECIES[sp].name + " was sent to Box " + (r.box + 1) + " on the PC.");
  }
  // becoming Champion changes a few places (new doors, new people): forget the cached maps so they're drawn fresh
  M.afterChampion = () => { for (const id of Object.keys(MAPS)) M.rebuild(id); };

  /* ---------------- Mortimer: the other starters, the StumSMP invite, the Golden Charm ---------------- */
  const mortNpc = MAPS.lab.npcs.find(n => n.id === "mort"), mortBase = mortNpc.talk;
  mortNpc.talk = async n => {
    if (!M.flag("champion")) return mortBase(n);
    if (!M.flag("pgMort")) {
      M.setFlag("pgMort");
      await say("{p}! The Champion of the BAC region! I knew it the day you walked in here. A monumental day!", "Mortimer");
      await say("I have something for you. Two somethings. Remember the three BACemon on my table?", "Mortimer");
      await say("The one nobody picked never left. And the one Bagel picked had a little sibling show up last week. They both want to go with you.", "Mortimer");
      const mine = M.G.starter || STARTERS.map(s => s[0]).find(sp => M.flag("took_" + sp) && sp !== M.G.rival);
      for (const [sp] of STARTERS) if (sp !== mine) await giftMon(sp, 5, "Mortimer's House");
      await say("And one more thing. Now that the call is safe, some old BAC servers are opening back up.", "Mortimer");
      await say("Stumberr sent this for you. It's an invite to StumSMP, his server. He says everyone's welcome.", "Mortimer");
      await S.give("serverinvite");
      await say("The blimp pilot at PVPHQ knows the way. He flies anywhere now. He's very proud of it.", "Mortimer");
      return;
    }
    const all = DATA.DEX.length, have = DATA.DEX.filter(id => M.G.dex.caught[id]).length;
    if (have >= all && !M.has("goldencharm")) {
      await say("...Is that... every single BACemon? " + all + " out of " + all + "?! A complete BACedex!", "Mortimer");
      M.vo && M.vo("hooray", { cool: 10 });
      await say("This is the most monumental day of my life. Even more than getting a BACup would be.", "Mortimer");
      await say("Take this. The Golden Charm. Golden BACemon will show up twice as often. You've earned it a hundred times over.", "Mortimer");
      await S.give("goldencharm");
      return;
    }
    if (M.has("bacup") && !M.flag("gaveBacup")) M.vo && M.vo("hooray", { cool: 10 });
    await mortBase(n);
    if (have < all) await say("You've caught " + have + " of the " + all + " BACemon in the region. Catch them all and come see me. I have a little something for you.", "Mortimer");
  };

  /* ---------------- the blimp flies to StumSMP too ---------------- */
  const pilot = MAPS.blimp_in.npcs.find(n => n.id === "bl_pilot"), pilotBase = pilot.talk;
  pilot.talk = async () => {
    if (!M.flag("blimpPVP") || !M.has("serverinvite")) return pilotBase();
    const at = M.G.blimpAt || "pvphq";
    await say(at === "stumsmp" ? "StumSMP, huh? Nice place. Where to next?" : "A StumSMP invite? I know the way. Freelance pilot, at your service. Where to?", "Pilot");
    const c = await M.menu(["PVPHQ", "StumSMP", "Stay here"], { x: 140, y: 4, w: 96 });
    const dest = ["pvphq", "stumsmp"][c];
    if (!dest) return;
    if (dest === at) { await say("We're already here! Get off whenever you want.", "Pilot"); return; }
    await M.fade(true, 20);
    M.G.blimpAt = dest; M.shakeT = 30; M.sfx && M.sfx("run");
    await say("The blimp lifts off and flies up over the clouds...");
    await say(dest === "stumsmp" ? "...and lands in a field next to a big cobblestone castle. StumSMP!" : "...and lands back in the middle of PVPHQ.");
    await M.fade(false, 20);
  };
  const blimpExit = MAPS.blimp_in.triggers[0].run;
  MAPS.blimp_in.triggers[0].run = async () => {
    if (M.flag("blimpPVP") && M.G.blimpAt === "stumsmp") { M.sfx && M.sfx("door"); await M.enter("stumsmp", 5, 20, "down"); return; }
    await blimpExit();
  };
  // the blimp is wherever you last were: PVPHQ or StumSMP
  const pvEnter = MAPS.pvphq.onEnter;
  MAPS.pvphq.onEnter = async () => { if (M.flag("blimpPVP")) M.G.blimpAt = "pvphq"; if (pvEnter) await pvEnter(); };

  /* ---------------- StumSMP: Stumberr's server ---------------- */
  REGION.push({ id: "stumsmp", name: "StumSMP", x: 30, y: 36, blurb: "Stumberr's server. Everyone's welcome. Don't touch his chests.", maps: ["stumsmp", "smp_center", "smp_shop", "stum_castle", "smp_hut1", "smp_hut2"], secret: 1 });
  FLY.push(["stumsmp", "StumSMP", 13, 15]);
  MAPS.stumsmp = {
    name: "StumSMP", town: 1, music: "route1",
    legend: { ".": { t: "sb_grass" }, '"': { t: "sb_tall", enc: "grass" }, "=": { t: "smp_path" }, b: { t: "sb_cobble" }, w: { t: "sb_water", water: 1, enc: "water" }, l: { t: "smp_lava", solid: 1, say: "Lava. Every server has a lava pool. Every server has a story about someone falling in it." }, S: { t: "sign", solid: 1, sign: 1 } },
    rows: [
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTT",
      "TT......T..........T......TT",
      "T.wwww...............FFFFF.T",
      "T.wwww...............FlllF.T",
      "T.wwww...............FlllF.T",
      "T....................FFFFF.T",
      'T.""""""...................T',
      'T."""""".....==....""""""".T',
      'T."""""".....==....""""""".T',
      'T............==....""""""".T',
      "T............==............T",
      "T........bbbbbbbbbb........T",
      "T........bbbSbbbbbb........T",
      "T........bbbbbbbbbb........T",
      "T....====bbbbbbbbbb====....T",
      "T........bbbbbbbbbb........T",
      "T............==............T",
      "T............==............T",
      "T............==............T",
      "T............==............T",
      "T..======================..T",
      'T........""""..."""""""""..T',
      "TT........................TT",
      "TTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    ],
    blds: [
      { x: 9, y: 1, w: 9, h: 6, kind: "smpcastle", door: 4, to: "stum_castle", tx: 6, ty: 8 },
      { x: 2, y: 10, w: 5, h: 4, kind: "bacenter", door: 2, to: "smp_center", tx: 7, ty: 8 },
      { x: 21, y: 10, w: 4, h: 3, kind: "seedshop", sign: "TRADES", door: 2, to: "smp_shop", tx: 4, ty: 6 },
      { x: 2, y: 16, w: 8, h: 4, kind: "blimp", door: 3, to: "blimp_in", tx: 6, ty: 5 },
      { x: 19, y: 16, w: 4, h: 3, kind: "dirthut", door: 2, to: "smp_hut1", tx: 4, ty: 5 },
      { x: 23, y: 16, w: 4, h: 3, kind: "dirthut", door: 2, to: "smp_hut2", tx: 4, ty: 5 },
    ],
    onEnter: () => { M.G.blimpAt = "stumsmp"; },
    signs: [{ x: 12, y: 12, text: "/spawn\nWelcome to StumSMP!\nRule 1: No griefing. Rule 2: See rule 1." }],
    wild: { grass: { lv: [55, 60], mons: [["foxblaze", 12], ["coolhound", 12], ["datadrake", 10], ["bellhopper", 10], ["pastrino", 10], ["loopython", 8], ["cubik", 6], ["battlebox", 6], ["foxkit", 8, 26, 29], ["shadepup", 8, 28, 31], ["serverpent", 8, 26, 29], ["cubit", 6, 24, 27]] },
      water: { lv: [50, 56], mons: [["octocall", 50], ["leviafin", 30], ["icedtortoise", 20]] } },
    items: [{ x: 2, y: 22, item: "maxrejoin" }, { x: 24, y: 21, item: "luckybagel" }, { x: 25, y: 6, item: "ultracall" }],
    hidden: [{ x: 26, y: 9, item: "luckybagel" }, { x: 1, y: 10, item: "maxrejoin" }, { x: 21, y: 1, item: "endlesstea" }],
    npcs: [
      { id: "donovan", x: 16, y: 13, look: LOOK.donovan, dir: "down", name: "Donovan", talk: donovanTalk },
      { id: "smp1", x: 10, y: 15, look: LOOK.smper, move: "wander", range: 2, talk: "Welcome to StumSMP! Rule 1: no griefing. Rule 2: see rule 1. Rule 3: Stumberr's chests are Stumberr's chests." },
      { id: "smp2", x: 20, y: 19, look: LOOK.smper2, dir: "up", talk: "I've been building that dirt house for three years. It's almost done. I just need a door. And a roof. And walls." },
      { id: "smp3", x: 17, y: 9, look: LOOK.smper, dir: "left", talk: "Something blew up my base last night. It was a Kaboombox. It's ALWAYS a Kaboombox." },
      { id: "smp4", x: 7, y: 12, look: LOOK.kid2, move: "wander", range: 1, talk: "/home doesn't work. /spawn doesn't work. /help doesn't help. I love it here." },
      { id: "smp5", x: 13, y: 8, look: LOOK.old, dir: "down", talk: "Stumberr's in the castle. He says everyone's welcome. He also says that about his chests, but he doesn't mean it." },
      { id: "smp_t1", x: 4, y: 9, look: LOOK.builder, dir: "right", sight: 4, trainer: { id: "smp_t1", cls: "builder", name: "Maya", team: [["beanbarber", 61], ["islandor", 62]], money: 2480, intro: "You walked on my build! It's invisible, but it's there!", lose: "Okay, my build is ruined. It was invisible anyway.", after: "I'm building a castle bigger than Stumberr's. Don't tell him." } },
      { id: "smp_t2", x: 24, y: 6, look: LOOK.gamer, dir: "down", sight: 3, trainer: { id: "smp_t2", cls: "gamer", name: "Theo", team: [["kaboombox", 62], ["battlebox", 62]], money: 1240, intro: "My Kaboombox is ready to blow! Battle!", lose: "Ka... boom...", after: "Yes, my Kaboombox is the one that blew up that base. No, I'm not sorry." } },
      { id: "smp_t3", x: 16, y: 18, look: LOOK.smper2, dir: "left", sight: 3, trainer: { id: "smp_t3", cls: "speedrunner", name: "Rin", team: [["foxblaze", 62], ["voltabby", 61], ["freerunner", 62]], money: 1240, intro: "Any% StumSMP speedrun! You're in my route!", lose: "Run's dead. Resetting.", after: "My personal best is four minutes. I don't know what I'm speedrunning." } },
      { id: "smp_t4", x: 10, y: 8, look: LOOK.gamer, dir: "down", sight: 3, trainer: { id: "smp_t4", cls: "streamer", name: "Zed", team: [["shortsdemon", 63], ["harpexpress", 63]], money: 1260, intro: "Say hi to chat! Chat says you're going to lose!", lose: "Chat says... GG.", after: "I have three viewers. One is my mom. One is also my mom, on her phone." } },
    ],
  };
  async function donovanTalk() {
    if (M.flag("capeGiven")) { await say("Every time I look at this cape, I think of you. You get it. You really get it.", "Donovan"); return; }
    await say("Oh, hey. I'm Donovan. I've been on StumSMP since the very first day.", "Donovan");
    const c = await M.menu(["Nice shirt.", "I really like your MineCon cape.", "...Hi?"], { x: 40, y: 40, w: 196 });
    if (c === 1) {
      await say("{p}: Donovan, I really like your 2013 MineCon cape.");
      await say("...", "Donovan");
      await say("You... you noticed the cape? NOBODY notices the cape. I've been waiting so long for someone to say that.", "Donovan");
      await say("You know what? Take this. It's been following my cape around for years. I think it wants to follow you now.", "Donovan");
      M.setFlag("capeGiven");
      await giftMon("capeling", 50, "StumSMP");
      await say("Take good care of it. And tell everyone: Donovan's cape is cool.", "Donovan");
      return;
    }
    await say(c === 0 ? "Oh. Thanks. It's just a shirt, though." : "...Hi.", "Donovan");
  }
  center("smp_center", "StumSMP", ["stumsmp", 4, 14], { npcs: [
    { id: "smpc1", x: 11, y: 5, look: LOOK.smper, move: "wander", range: 1, talk: "I respawn here a lot. Like, a lot. The lava pool is right there." },
  ] });
  MAPS.smp_shop = {
    name: "StumSMP Trades", outdoor: false, music: "mart",
    legend: { " ": VOID, A: wall("sb_plank"), a: wall("sb_plank", "Oak plank walls. Somebody carved \"STUM WAS HERE\" into one."), ".": floor("sb_plank"), k: counter("hx_bar", "The trading counter."), m: wall("cw_shelf", "Trades: emeralds for bread. You don't have any emeralds. Nobody does."), X: floor("o_mat") },
    rows: [" AAAAAAA ", " aaaaaaa ", " kk...m. ", " k...... ", " ....m.. ", " ....... ", " ...X... "],
    warps: [{ x: 4, y: 6, to: "stumsmp", tx: 23, ty: 13, dir: "down" }],
    npcs: [{ id: "smps_trader", x: 2, y: 3, look: LOOK.trader, still: true, dir: "down", name: "Trader", talk: async () => { await say("Hrrm! Welcome to StumSMP Trades! Hrrm.", "Trader"); await M.shop(["ultracall", "endlesstea", "sweettea", "maxrejoin", "rejoin", "zebrabread", "cheeseburger", "energydrink", "maxdnd", "leavecall"]); } }],
  };
  house("smp_hut1", "Dirt House", ["stumsmp", 21, 19], [
    { id: "smph1", x: 2, y: 3, look: LOOK.smper2, dir: "right", talk: "Welcome to my dirt house! It's got a bed, a table and a window. What more could you need?" },
  ]);
  house("smp_hut2", "Dirt House", ["stumsmp", 25, 19], [
    { id: "smph2", x: 5, y: 4, look: LOOK.kid, dir: "down", talk: async () => {
      if (!M.flag("smpGift")) { M.setFlag("smpGift"); await say("You found my secret base! Okay, you can have this. Just don't tell anyone where my base is."); await S.give("maxdnd", 2); return; }
      await say("Shh! This is a secret base. Even though it's right next to spawn.");
    } },
  ]);
  // the castle: Stumberr, and the server admin
  MAPS.stum_castle = {
    name: "Stumberr's Castle", outdoor: false, music: "league",
    legend: { " ": VOID, A: wall("smp_wT"), a: wall("smp_wB"), T: wall("smp_torch", "A torch. Stumberr places them everywhere. He's scared of the dark. (He says he isn't.)"), h: wall("smp_throne", "Stumberr's throne. It's blue, like his name tag."),
      C: wall("smp_chest", ["Stumberr's chest. A sign on it: \"DON'T.\"", "You don't."]), ".": floor("smp_floor"), "-": floor("smp_carpet"), X: floor("smp_carpet") },
    rows: [" AAAAAAAAAAA ", " aaTaaaaaTaa ", " .....h..... ", " .....-..... ", " ..C..-..C.. ", " .....-..... ", " .....-..... ", " .....-..... ", " .....-..... ", " .....X..... "],
    warps: [{ x: 6, y: 9, to: "stumsmp", tx: 13, ty: 7, dir: "down" }],
    npcs: [
      { id: "stumberr", x: 6, y: 3, look: LOOK.stumberr, dir: "down", name: "Stumberr", hide: "stumWin", talk: stumTalk },
      { id: "stumberr2", x: 4, y: 3, look: LOOK.stumberr, dir: "right", name: "Stumberr", show: "stumWin", talk: stumTalk },
      { id: "admiron", x: 6, y: 3, still: true, dir: "down", show: "stumWin", hide: "admironCaught", name: "Admiron", talk: admironTalk,
        draw: (ctx, sx, sy) => ctx.drawImage(M.monC("admiron", { size: 32 }), sx - 8, sy - 14 + ((M.frame >> 5) & 1)) },
    ],
  };
  const STUM_TEAM = [["battlebox", 70], ["utensilord", 70], ["harpexpress", 71], ["ironyes", 71], ["beanbarber", 71], ["stumperor", 74, ["rootslam", "earthquake", "stoneedge", "protect"]]];
  async function stumTalk() {
    const won = M.flag("stumWin");
    if (won && (M.G.rematch || {}).stumberr === today()) { await say("Good game earlier! Let's run that back tomorrow. I need to fix my team. And my chests.", "Stumberr"); return; }
    if (!won) {
      await say("Oh, hey! Welcome to StumSMP! I'm Stumberr. This is my server.", "Stumberr");
      await say("You're the new Champion, right? Bagel won't stop talking about you. Neither will Mortimer.", "Stumberr");
      await say("I started BAC because of a call. One call. And it never ended. Forty-six days and counting. ...Okay, way more than forty-six.", "Stumberr");
      await say("So here's the deal. Beat me, and I'll let you meet the server admin. Lose, and... well, you lose. Ready?", "Stumberr");
    } else {
      await say("Back again? Let's run that back!", "Stumberr");
      if (!(await M.yesno("Battle Stumberr again?"))) return;
    }
    const r = await S.battle({ id: won ? "stumberr_r" : "stumberr", cls: "owner", name: "Stumberr", portrait: "jason", team: STUM_TEAM, money: 9000, items: ["endlesstea", "endlesstea"], ai: 2, music: "champion",
      lose: "GG. That was actually crazy.", win: "Stumberr approved! ...Of my own win. Come back anytime." }, S.npc(won ? "stumberr2" : "stumberr"));
    if (r !== "win") return;
    M.G.rematch = M.G.rematch || {}; M.G.rematch.stumberr = today();
    if (won) { M.vo && M.vo("approved", { cool: 60 }); await say("You're too good. Stumberr approved.", "Stumberr"); return; }
    M.vo && M.vo("approved", { cool: 5 });
    await say("...Stumberr approved. Seriously. That was awesome.", "Stumberr");
    await say("Here, take this. Disc 40. It teaches Keep Alive. Every call needs one.", "Stumberr");
    await S.give("disc40");
    M.vo && M.vo("stumguarantee", { cool: 5 });
    await say("That's the Stumberr Guarantee.", "Stumberr");
    const st = S.npc("stumberr"); if (st) await S.walk(st, "ll");
    M.setFlag("stumWin");
    await say("Now, about the admin. It's been watching you this whole time.", "Stumberr");
    M.rebuild("stum_castle"); await M.enter("stum_castle", M.P.x, M.P.y, M.P.dir, { instant: true });
    const ad = S.npc("admiron"); if (ad) { M.shakeT = 30; M.sfx && M.sfx("smash"); await M.wait(30); }
    await say("That's Admiron. The admin of StumSMP. One swing of its hammer and you're banned. If it likes you, though... it might come with you.", "Stumberr");
  }
  async function admironTalk() {
    await say("Admiron is staring right at you. Its hammer is ready.");
    if (!(await M.yesno("Battle Admiron?"))) return;
    const r = await S.wild("admiron", 70, { legendary: true, music: "rival" });
    if (r === "caught") { M.setFlag("admironCaught"); S.hide("admiron"); await say("Admiron joined your team! Stumberr says you're an admin now. You are not an admin now."); return; }
    if (r === "win") await say("Admiron stomped back into the shadows. It'll be back. Admins always come back.");
  }

  /* ---------------- MCC Island: the Top 7 Revival (finally) ---------------- */
  MAPS.mcc.npcs.push({ id: "t7_host", x: 20, y: 5, look: LOOK.host, dir: "down", show: "champion", name: "Event Host", talk: async () => {
    if (M.flag("revCaught")) { await say("Something got revived at the Top 7 Revival! That's... technically a Top 7 Revival! I really liked it.", "Event Host"); return; }
    if (!M.has("invite")) {
      await say("Hey, Champion! Big news! We're FINALLY doing the Top 7 Revival! Everybody who made top 7 gets revived!", "Event Host");
      await say("I promised it a long time ago. Then everyone went home. But this time it's happening. Probably. Here's your invite!", "Event Host");
      await S.give("invite");
      await say("Go through the TOP 7 portal over there. I'll be right behind you. Definitely.", "Event Host");
      return;
    }
    await say("The Top 7 Revival is through the TOP 7 portal! I'm just... finishing my snack. Go ahead without me.", "Event Host");
  } });
  { const gull = MAPS.mcc.npcs.find(n => n.id === "mcc_gull"); if (gull) { gull.x = 26; gull.y = 7; } }
  MAPS.mcc.blds.push({ x: 24, y: 3, w: 3, h: 3, kind: "mccportal", door: 1, color: A_MCC("yellow"), label: "TOP7", to: "top7", tx: 6, ty: 8, when: () => M.flag("champion"), lock: () => !M.has("invite") && "The TOP 7 portal. It only lets in people with an invite." });
  MAPS.top7 = {
    name: "Top 7 Revival", outdoor: false, music: "mccIsland",
    legend: { " ": { t: "x_void", solid: 1 }, ".": { t: "x_grass" }, "=": { t: (x, y) => ["x_plat", "x_platT", "x_platP", "x_platY"][(x + y) % 4] }, X: { t: "x_grass" } },
    rows: ["             ", " ........... ", " ...=====... ", " ...=====... ", " ...=====... ", " ........... ", " ..... ..... ", "     ...     ", "     .X.     "],
    warps: [{ x: 6, y: 8, to: "mcc", tx: 25, ty: 6, dir: "down" }],
    npcs: [{ id: "revivyre", x: 6, y: 3, still: true, dir: "down", hide: "revCaught", name: "Revivyre", talk: revTalk,
      draw: (ctx, sx, sy) => ctx.drawImage(M.monC("revivyre", { size: 32 }), sx - 8, sy - 14 + ((M.frame >> 4) & 1)) }],
    onEnter: async () => { if (!M.flag("revSeen")) { M.setFlag("revSeen"); await M.wait(20); await say("The Top 7 Revival arena. It's empty. The host isn't here. Nobody's here."); await say("...Wait. Something in the middle of the stage is glowing!"); } },
  };
  async function revTalk() {
    await say("A bird made of fire is sitting right where the revival was supposed to happen. It looks like it's been waiting a long time.");
    if (!(await M.yesno("Battle Revivyre?"))) return;
    const r = await S.wild("revivyre", 70, { legendary: true, music: "rival" });
    if (r === "caught") { M.setFlag("revCaught"); S.hide("revivyre"); await say("Revivyre joined your team! The Top 7 Revival finally happened. Everyone really liked it."); return; }
    if (r === "win") await say("Revivyre burst into flames... and came right back. It's a revival thing. Come back and try again.");
  }

  /* ---------------- home: Mom's Baked Zebra Bread is alive ---------------- */
  MAPS.home_down.legend = Object.assign({}, MAPS.home_down.legend, { F: { t: "y_fridge", solid: 1, get say() { return M.flag("champion") && !M.flag("zebCaught") ? undefined : "There's a slice of Baked Zebra Bread in here. The label says \"DO NOT EAT. -Mom\""; } } });
  MAPS.home_down.onA = async (x, y) => {
    if (x !== 3 || y !== 1 || !M.flag("champion") || M.flag("zebCaught")) return;
    await say("The slice of Baked Zebra Bread in the fridge is... wiggling?");
    await say("It jumped right out of the fridge!");
    const r = await S.wild("zebread", 50, { legendary: true, music: "rival" });
    if (r === "caught") { M.setFlag("zebCaught"); await say("Zebread joined your team! Mom's going to be so confused. She was saving that."); return; }
    await say("The Zebread hopped back into the fridge. Mom says it's been doing that all week.");
  };

  /* ---------------- the Vanilla Gorilla: a Vanillape that just wants a Mocha Chilla ---------------- */
  const vnp = MAPS.cafe.npcs.find(n => n.id === "vanillape");
  vnp.hide = "gotVanillape";
  vnp.talk = async () => {
    await say("Ooh ooh! A Vanillape is waiting in line. It really, really wants a Mocha Chilla.");
    if (!M.has("mochachilla")) { await say("It looks at the menu, then at you. The barista sells Mocha Chillas..."); return; }
    if (!(await M.yesno("Give the Vanillape a Mocha Chilla?"))) return;
    M.removeItem("mochachilla"); M.setFlag("gotVanillape");
    await say("The Vanillape slurps it down in one gulp! Ooh ooh ooh! It wants to come with you!");
    await giftMon("vanillape", 15, "Vanilla Gorilla");
    S.hide("vanillape");
  };

  /* ---------------- PVPHQ: the Ranked Ladder and the BACoffs Cup ---------------- */
  const LEGENDS = new Set(["keepalive", "blizzaball", "capeling", "zebread", "revivyre", "admiron"]);
  const RANKS = [[0, "Coal"], [3, "Iron"], [6, "Gold"], [10, "Emerald"], [15, "Diamond"], [25, "Netherite"], [40, "BAC Legend"]];
  const rankOf = n => RANKS.filter(r => n >= r[0]).pop()[1];
  const RANK_NAMES = ["Kai", "Zoe", "Nova", "Finn", "Ivy", "Rex", "Luna", "Milo", "Jade", "Theo", "Skye", "Ash", "Remy", "Quinn", "Max", "Juno", "Ezra", "Mae", "Otis", "Wren"];
  const RANK_CLS = ["pvper", "ace", "gamer", "streamer", "speedrunner"];
  const RANK_LOOKS = () => [LOOK.pvper, LOOK.ace, LOOK.ace2, LOOK.gamer, LOOK.smper2, LOOK.kid2];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function rankedTeam(streak) {
    const top = Math.max(...M.G.party.map(m => m.lv));
    const lv = Math.max(50, Math.min(100, top - 3 + Math.floor(streak / 3)));
    const pool = Object.keys(DATA.SPECIES).filter(id => !(DATA.SPECIES[id].evo || []).length && !LEGENDS.has(id));
    const team = [];
    while (team.length < 3) { const id = pick(pool); if (!team.some(t => t[0] === id)) team.push([id, lv]); }
    return team;
  }
  const rankBoard = () => {
    const R = M.G.ranked || { best: 0, runs: 0 };
    return ["The Ranked board. Your best streak: " + R.best + " (" + rankOf(R.best) + "). Ranked runs: " + R.runs + ".",
      "Ranks: Coal, Iron (3), Gold (6), Emerald (10), Diamond (15), Netherite (25), BAC Legend (40)."];
  };
  MAPS.pvp_ranked = {
    name: "Ranked Ladder", outdoor: false, music: "league",
    legend: { " ": VOID, A: wall("pv_obsid"), a: wall("pv_obsid", "Obsidian walls. Ranked takes itself very seriously."), B: wall("pv_banner", "A banner: RANKED. Win. Then win again."), ".": floor("pv_floor"), k: counter("hx_bar", "The counter."),
      m: { t: "hf_machine", solid: 1, get say() { return rankBoard(); } }, X: floor("o_mat") },
    rows: [" AAAAAAAAAAA ", " aaBaaaaaBaa ", " ........... ", " kkk.....kkk ", " ........... ", " .m.......m. ", " ........... ", " ........... ", " .....X..... "],
    warps: [{ x: 6, y: 8, to: "pvphq", tx: 24, ty: 19, dir: "down" }],
    npcs: [
      { id: "rk_ref", x: 2, y: 2, look: LOOK.reff, still: true, dir: "down", name: "Ranked Ref", talk: rankedTalk },
      { id: "bo_host", x: 10, y: 2, look: LOOK.host, still: true, dir: "down", name: "BACoffs Host", talk: bacoffsTalk },
      { id: "rk_1", x: 5, y: 6, look: LOOK.pvper, move: "wander", range: 1, talk: "I'm hardstuck Iron. Have been for months. It's fine. It's FINE." },
      { id: "rk_2", x: 9, y: 7, look: LOOK.kid, dir: "left", talk: "The BACoffs Cup is for really bad players only. I tried to enter. They said I was too good! ...I think it was a joke." },
    ],
  };
  async function rankedTalk() {
    const R = M.G.ranked = M.G.ranked || { best: 0, runs: 0 };
    await say("Welcome to Ranked! Win as many battles in a row as you can. Your team gets healed after every win. One loss and your run is over.", "Ranked Ref");
    if (R.best) await say("Your best streak is " + R.best + ". That's " + rankOf(R.best) + " rank.", "Ranked Ref");
    if (M.nuzGate && !(await M.nuzGate("rk10"))) return;   // a Soul Link run: in step with your partner (mon/soullink.js)
    if (!(await M.yesno("Start a Ranked run?"))) return;
    S.heal(); let streak = 0;
    for (;;) {
      const cls = pick(RANK_CLS), name = pick(RANK_NAMES);
      await say("Battle " + (streak + 1) + "! Your opponent: " + DATA.CLASSES[cls] + " " + name + ".", "Ranked Ref");
      const r = await S.battle({ id: "ranked", cls, name, team: rankedTeam(streak), money: 0, canLose: true, ai: 2, look: pick(RANK_LOOKS()), music: streak >= 10 ? "gym" : "trainer",
        lose: pick(["GG.", "Wow. Okay. GG.", "You're actually cracked.", "I'm reporting you. For being too good."]), win: "GG! That's the run." });
      if (r !== "win") break;
      streak++; S.heal();
      if (streak > R.best) R.best = streak;
      const prize = { 5: "luckybagel", 10: "maxrejoin", 15: "endlesstea", 25: "luckybagel", 40: "goldencharm" }[streak];   // each one only the first time you get there
      if (prize && !M.flag("rk" + streak) && !(prize === "goldencharm" && M.has("goldencharm"))) { M.setFlag("rk" + streak); await say("Your first " + streak + "-win streak! Here's a little something.", "Ranked Ref"); await S.give(prize); }
      if (!(await M.yesno("That's " + streak + " in a row! Keep going?"))) break;
    }
    R.runs++; R.last = streak;
    const money = streak * 600; if (money) S.money(money);
    await say("Run over! " + streak + " win" + (streak === 1 ? "" : "s") + " in a row." + (money ? " You earned ₵" + money.toLocaleString("en-US") + "." : ""), "Ranked Ref");
    await say("Your best: " + R.best + " (" + rankOf(R.best) + ").", "Ranked Ref");
    M.net && M.net.submitRanked && M.net.submitRanked(R.best);
    M.autosave && M.autosave();
  }
  const BACOFFS = [
    { cls: "speedrunner", name: "Pip", look: () => LOOK.kid, team: [["dicelet", 26], ["coocall", 27], ["lakelet", 27]], lose: "I died to the first lava pool again." },
    { cls: "gamer", name: "Nub", look: () => LOOK.gamer, team: [["bombacon", 28], ["staticat", 28], ["mimesk", 29]], lose: "I forgot to bring a bucket. Again." },
    { cls: "pvper", name: "Lagz", look: () => LOOK.pvper, team: [["harpling", 29], ["vikitten", 29], ["crownling", 30]], lose: "My Wi-Fi. It was my Wi-Fi." },
  ];
  async function bacoffsTalk() {
    await say("Welcome to the BACoffs Cup! It's like Ranked, but only the really bad players can play.", "BACoffs Host");
    if (M.G.party.some(m => m.lv > 30)) { await say("Whoa, your team's way too good! Every BACemon on your team has to be level 30 or under. Swap some out at a PC and come back.", "BACoffs Host"); return; }
    if (!(await M.yesno("Enter the BACoffs Cup? Three battles in a row. Lose once and you're out."))) return;
    S.heal();
    for (let k = 0; k < BACOFFS.length; k++) {
      const t = BACOFFS[k];
      await say("Round " + (k + 1) + "! " + DATA.CLASSES[t.cls] + " " + t.name + " steps up.", "BACoffs Host");
      const r = await S.battle({ id: "bacoffs", cls: t.cls, name: t.name, team: t.team, money: 0, canLose: true, ai: 1, look: t.look(), lose: t.lose, win: "I... won? I never win!" });
      if (r !== "win") { await say("Out in round " + (k + 1) + "! That was really bad. Which is the whole point. Come back anytime!", "BACoffs Host"); return; }
      S.heal();
    }
    M.G.bacoffsWins = (M.G.bacoffsWins || 0) + 1;
    await say("You won the BACoffs Cup! You're officially the best of the worst!", "BACoffs Host");
    if (!M.flag("bacoffsWon")) {
      M.setFlag("bacoffsWon");
      await say("And here's the trophy. It's a cup. A BAC cup. A BACup!", "BACoffs Host");
      await S.give("bacup");
      await say("You know, I heard someone in Lobby Town has wanted one of these for a really long time.", "BACoffs Host");
    } else { S.money(2500); await say("Here's your prize money! ₵2,500. Being bad pays off sometimes.", "BACoffs Host"); }
  }

  /* ---------------- gym rematches: once a day after you're Champion ---------------- */
  const REMATCH = {
    beaglez: ["Beaglez", "beaglez", [["hellynx", 62], ["giraffact", 61], ["pastrino", 62], ["bellhopper", 62], ["placeholdr", 61], ["beaglord", 66]]],
    mantatuber: ["Mantatuber", "mantatuber", [["icedtortoise", 62], ["octocall", 62], ["spinwash", 61], ["leviafin", 63], ["mantarray", 66]]],
    blocks: ["Blocks", "blocks", [["saluton", 62], ["gorillatte", 62], ["battlebox", 63], ["vikingcat", 62], ["freerunner", 66]]],
    timer: ["Timer", "timer", [["spinwash", 62], ["intellibulb", 62], ["loopython", 63], ["lagbandit", 62], ["timeclock", 66]]],
    allan: ["Allan", "allan", [["fakebagel", 62], ["suspectre", 63], ["shortsdemon", 63], ["gasmasque", 62], ["disconnect", 66]]],
    brandon: ["BrandonMP611", "brandon", [["bufferfly", 62], ["slimester", 62], ["crownarch", 63], ["utensilord", 63], ["saucerlord", 66]]],
    jax: ["Jaxosaurus", "jaxosaurus", [["giraffact", 62], ["slimewall", 62], ["islandor", 63], ["cobblegen", 62], ["rexcavator", 66]]],
    bryce: ["BryceTheKing", "brycetheking", [["leviafin", 64], ["rexcavator", 64], ["islandor", 64], ["emperping", 64], ["mainframe", 68]]],
  };
  for (const id of Object.keys(MAPS)) for (const n of MAPS[id].npcs || []) {
    const R = REMATCH[n.id]; if (!R || n._rematch) continue;
    const base = n.talk; n._rematch = 1;
    n.talk = async (...a) => {
      if (!M.flag("champion")) return typeof base === "function" ? base(...a) : say(base, R[0]);
      const done = (M.G.rematch || {})[n.id] === today();
      if (done) { await say("That was a great rematch! Come back tomorrow. I'll be even stronger. Probably.", R[0]); return; }
      await say("The Champion, in my gym! I've been training a lot since our first battle.", R[0]);
      if (!(await M.yesno("Rematch " + R[0] + "?"))) return;
      const r = await S.battle({ id: "re_" + n.id, cls: "leader", name: R[0], portrait: R[1], team: R[2], money: 6600, items: ["sweettea", "endlesstea"], ai: 2,
        lose: "You're still the best. Come back tomorrow!", win: "I got you this time! Come back tomorrow for revenge!" }, S.npc(n.id));
      if (r !== "win") return;
      M.G.rematch = M.G.rematch || {}; M.G.rematch[n.id] = today(); M.setFlag("rm_" + n.id);
    };
  }
  /* ================= little side quests all over the region (and the QUESTS list on the menu) ================= */
  Object.assign(LOOK, {
    umrep: { style: "short", hair: "#3a2a1a", shirt: "#c8c8d0", pants: "#3a3a48", pat: "tie", tieC: "#e8b838" },
    baker: { style: "short", hair: "#7a4a2a", shirt: "#ffffff", pants: "#3a3a48", acc: "chef", pat: "apron", apronC: "#f4f4f4" },
    speedy: { style: "cap", hat: "#3ac85a", shirt: "#f8d038", pants: "#3a3a48", hair: "#2a1a10", acc: "headset" },
    linkmod: { style: "short", hair: "#2a1a10", shirt: "#28b4b4", pants: "#3a3a48", acc: "headset", pat: "logo", patC: "#f8d038" },
  });
  const npcIn = (map, id) => (MAPS[map].npcs || []).find(n => n.id === id);
  const wrapTalk = (map, id, fn) => { const n = npcIn(map, id); if (!n) return; const base = n.talk; n.talk = async (...a) => { const r = await fn(base, ...a); if (r === "base") return typeof base === "function" ? base(...a) : say(base, n.name); }; };
  const hide = (map, h) => { MAPS[map].hidden = (MAPS[map].hidden || []).concat(h); };
  const itemsOn = (map, list) => { MAPS[map].items = (MAPS[map].items || []).concat(list); };

  // a question with three answers; true if they picked the right one
  async function quiz(q, opts, right, who) {
    await say(q, who);
    const c = await M.menu(opts, { x: 240 - 8 - Math.max(...opts.map(o => M.textW(o))) - 26, y: 40 });
    return c === right;
  }

  /* ---------- 1. Monumental Milestones: Mortimer's Aide rewards your BACedex ---------- */
  // (the discs here need lots of kinds caught, so a Nuzlocke run's 100% leaves them out: DATA.COMPLETE.runSkip)
  const MILES = [[10, "disc05"], [20, "disc28"], [35, "disc16"], [50, "disc10"], [70, "disc22"], [90, "disc12"], [110, "luckybagel"], [130, "maxrejoin"], [150, "zebrabread"]];
  wrapTalk("lab", "aide", async base => {
    if (!M.flag("gotDex")) return "base";
    const first = !M.flag("q_mile"); M.setFlag("q_mile");
    if (first) await say("Prof. Mortimer asked me to keep an eye on your BACedex. Catch enough kinds of BACemon and I'll have a little something for you. A monumental milestone!", "Mortimer's Aide");
    const n = M.dexCount(); let gave = false;
    for (const [need, item] of MILES) {
      if (n < need || M.flag("mile" + need)) continue;
      if (!gave) await say("Let's see... " + n + " kinds caught! Monumental!", "Mortimer's Aide");
      M.setFlag("mile" + need); gave = true;
      await S.give(item, item === "luckybagel" ? 3 : 1);
    }
    const next = MILES.find(([need]) => !M.flag("mile" + need));
    if (next) { if (!gave || n < next[0]) await say("Catch " + (next[0] - n) + " more kind" + (next[0] - n === 1 ? "" : "s") + " of BACemon and come see me again.", "Mortimer's Aide"); }
    else await say("You've hit every single milestone. Prof. Mortimer cried a little. Monumental tears.", "Mortimer's Aide");
  });

  /* ---------- 2. The Golden Spoon (Illinois, Route 2) ---------- */
  MAPS.illinois.npcs.push({ id: "il_um", x: 19, y: 9, look: LOOK.umrep, dir: "down", name: "Utensils Minus Rep", talk: async () => {
    if (M.flag("spoonDone")) { await say("The Golden Spoon is back in the Utensils Minus museum. Now in 17 states. The museum isn't. Just the spoons.", "Utensils Minus Rep"); return; }
    if (M.has("protospoon")) {
      await say("Is that... the Golden Spoon?! The very first Handle-less Spoon ever made! You found it!", "Utensils Minus Rep");
      M.removeItem("protospoon"); M.setFlag("spoonDone"); M.setFlag("q_spoon");
      await say("Utensils Minus thanks you. Please take this. It's shiny, like the spoon.", "Utensils Minus Rep");
      await S.give("disc23"); return;
    }
    M.setFlag("q_spoon");
    await say("I'm from Utensils Minus. We make the Handle-less Spoon. You can't use it, but everyone loves it.", "Utensils Minus Rep");
    await say("I was bringing our very first one, the Golden Spoon, to Illinois for a promo. A Lakelet flopped at me on Route 2 and it flew out of my bag!", "Utensils Minus Rep");
    await say("It must be hidden in the grass on Route 2, somewhere up north. Could you look for it?", "Utensils Minus Rep");
  } });
  hide("route2", [{ x: 27, y: 6, item: "protospoon" }]);

  /* ---------- 3. Brandon's Pet Alien (your room, Chocolatetown Gym) ---------- */
  wrapTalk("gym6", "brandon", async () => {
    if (!(M.G.badges || []).includes(5) || M.flag("alienDone")) return "base";
    if (M.has("alienplush")) {
      await say("Is that... MY PET ALIEN! Where did you find it?! ...In YOUR room? I don't even want to know how.", "BrandonMP611");
      M.removeItem("alienplush"); M.setFlag("alienDone");
      await say("Thank you thank you thank you. Here, take this. It's a Disc for big brains. Like my alien.", "BrandonMP611");
      await S.give("disc38"); return;
    }
    if (!M.flag("q_alien")) {
      M.setFlag("q_alien");
      await say("Hey, champ-in-training. Can I tell you something? I lost my pet alien. My plushie. I had it at the meetup, and now it's gone.", "BrandonMP611");
      await say("If you see a little alien anywhere, bring it back to me? It's very important. It's my best friend. Don't tell anyone that.", "BrandonMP611");
      return;
    }
    await say("Any luck with my pet alien? It's about this big. It's green. It has the face of someone who's been through a lot.", "BrandonMP611");
  });
  MAPS.home_up.legend = Object.assign({}, MAPS.home_up.legend, { S: { t: "y_shelf", solid: 1, get say() { return M.flag("q_alien") && !M.has("alienplush") && !M.flag("alienDone") ? undefined : (M.flag("alienDone") ? "Your shelf: a BACopoly box, a BACLife cartridge, and an empty spot where the alien used to be." : ["Your shelf: a BACopoly box, a BACLife cartridge and a little alien plushie.", "Wait. That alien looks just like Brandon's pet alien. Is this... Brandon's?"]); } } });
  MAPS.home_up.onA = async (x, y) => {
    if (x !== 7 || y !== 1 || !M.flag("q_alien") || M.has("alienplush") || M.flag("alienDone")) return;
    await say("It's the little alien plushie from your shelf. It's definitely Brandon's pet alien. It has his name on the foot. How did it get here?!");
    await S.give("alienplush");
  };

  /* ---------- 4. The Missing Joke Pages (Home 2, all over the region) ---------- */
  const MORE_JOKES = [
    ["Why did the Call Ball get a promotion?", "It was really good at catching on."],
    ["What's Prof. Mortimer's favorite drink?", "Anything in a BACup. He's still looking for one."],
    ["Why did the Raver bring a ladder to the pool party?", "The music was on the next level. ...Rawr."],
    ["How does Horsey2800 say hello?", "Hay! ...Respectfully. He's a horse defender."],
    ["Why is Baked Zebra Bread so good at hide and seek?", "It's always in disguise. The stripes, you know."],
  ];
  wrapTalk("h2_suite205", "slimy", async base => {
    if (M.flag("jokesDone")) return "base";
    if (M.count("jokepage") >= 5) {
      await say("My joke pages! All five! You found Volume 4! The jokes are SAVED!", "Slimy Jokemaker");
      M.removeItem("jokepage", 5); M.setFlag("jokesDone"); JOKES.push(...MORE_JOKES);
      M.vo && M.vo("sofunny", { cool: 10 });
      await say("Here, a reward. A Disc as slimy as my jokes. Which is very slimy. That's a compliment.", "Slimy Jokemaker");
      await S.give("disc14");
      await say("Now I have eleven jokes. Ask me for one anytime. They're the best. Everyone says so.", "Slimy Jokemaker");
      return;
    }
    if (!M.flag("q_jokes") && M.flag("slimyMet")) {
      M.setFlag("q_jokes");
      await say("Oh no. Oh no no no. I just remembered: Volume 4! My newest joke book! I opened the window and five pages blew away!", "Slimy Jokemaker");
      await say("They could be anywhere in the region by now. If you find them, bring them back? The world needs these jokes.", "Slimy Jokemaker");
      return;
    }
    if (M.flag("q_jokes") && M.count("jokepage")) await say("You found " + M.count("jokepage") + " of my joke pages! Only " + (5 - M.count("jokepage")) + " more. The jokes are counting on you.", "Slimy Jokemaker");
    return "base";
  });
  hide("vanilla", [{ x: 28, y: 8, item: "jokepage" }]);
  hide("beaglewoods", [{ x: 34, y: 8, item: "jokepage" }]);
  hide("mcc", [{ x: 28, y: 12, item: "jokepage" }]);
  hide("chocolatetown", [{ x: 31, y: 16, item: "jokepage" }]);
  hide("harpy_hollow", [{ x: 26, y: 13, item: "jokepage" }]);

  /* ---------- 5. Raver Roll Call (MCC Island, Home 2, Hersheypark, Chocolatetown) ---------- */
  const RAVE = [["rave_mp", "RaverMP611"], ["rave_berr", "Raverberr"], ["rave_crack", "Ravercracker"]];
  async function raveSign(flag, who) {
    if (!M.has("ravecard") || M.flag(flag)) return;
    M.setFlag(flag); M.sfx && M.sfx("keyitem");
    await say(who + " signed the Rave Card! Rawr!");
  }
  wrapTalk("mcc", "mcc_raver", async () => {
    if (M.flag("raveDone")) { await say("You're a certified Raver now. Shark onesie optional. Rawr optional. Rawr encouraged.", "Raver"); return; }
    if (RAVE.every(([f]) => M.flag(f))) {
      await say("All three signatures! RaverMP611, Raverberr AND Ravercracker! You found the whole original crew!", "Raver");
      M.removeItem("ravecard"); M.setFlag("raveDone");
      await say("That makes you an official Raver. Every Raver gets a move that swims like a shark.", "Raver");
      await S.give("disc29"); return;
    }
    if (!M.flag("q_rave")) {
      M.setFlag("q_rave");
      await say("Rawr. I'm a Raver. We all wear shark onesies now. For a whole month.", "Raver");
      await say("I'm collecting signatures from the three original Ravers: RaverMP611, Raverberr and Ravercracker. Want to help? Take this.", "Raver");
      await S.give("ravecard");
      await say("RaverMP611 throws the pool parties at Home 2. The other two... they could be anywhere. Probably near something sweet.", "Raver");
      return;
    }
    await say("Signatures so far: " + RAVE.filter(([f]) => M.flag(f)).map(([, n]) => n).join(", ") + (RAVE.some(([f]) => M.flag(f)) ? "." : "none yet.") + " Keep looking!", "Raver");
  });
  wrapTalk("home2", "h2_mp", async () => { await raveSign("rave_mp", "RaverMP611"); return "base"; });
  MAPS.hersheypark.npcs.push({ id: "hp_raverberr", x: 35, y: 7, look: LOOK.raver2, dir: "down", name: "Raverberr", talk: async () => {
    await say("I'm Raverberr. No relation to Stumberr. Totally different guy. We've never even met. Rawr.", "Raverberr");
    await raveSign("rave_berr", "Raverberr");
  } });
  MAPS.chocolatetown.npcs.push({ id: "ct_ravercrack", x: 25, y: 15, look: LOOK.bagelRaver, dir: "left", name: "Ravercracker", talk: async () => {
    await say("I'm Ravercracker! Definitely not Bagel. Bagel is a totally different shark. But he'd approve of this onesie.", "Ravercracker");
    await raveSign("rave_crack", "Ravercracker");
  } });

  /* ---------- 6. Every Center, Every Town (the BAC Centers) ---------- */
  const CENTERS = ["vanilla_center", "illinois_center", "mcc_center", "hh_center", "ct_center", "sky_center", "pvp_center"];
  for (const id of CENTERS.concat(["smp_center"])) { const on = MAPS[id].onEnter; MAPS[id].onEnter = async () => { M.setFlag("visit_" + id); if (on) await on(); }; }
  MAPS.vanilla_center.npcs.push({ id: "vcc_tour", x: 10, y: 6, look: LOOK.tourist, dir: "left", name: "BAC Tourist", talk: async () => {
    if (M.flag("centersDone")) { await say("Seven BAC Centers, seven Call Mods, one call. It never ends. I love it here.", "BAC Tourist"); return; }
    M.setFlag("q_centers");
    const seen = CENTERS.filter(id => M.flag("visit_" + id)).length;
    if (seen >= CENTERS.length) {
      await say("You've been to every BAC Center in the region? All " + CENTERS.length + "?! That's my dream! You're living my dream!", "BAC Tourist");
      M.setFlag("centersDone");
      await say("Here. You should have this. It keeps your BACemon safe, like a BAC Center does.", "BAC Tourist");
      await S.give("disc02"); return;
    }
    await say("I'm on a tour of every BAC Center in the region. There's one in almost every town, and they all look exactly the same. That's the best part.", "BAC Tourist");
    await say("You've been to " + seen + " of the " + CENTERS.length + " so far. Visit them all and come tell me about it!", "BAC Tourist");
  } });

  /* ---------- 7. Any% Route 2 (a race along the road) ---------- */
  const RUN_LIMIT = 10;
  MAPS.route2.npcs.push({ id: "r2_speed", x: 3, y: 7, look: LOOK.speedy, dir: "down", name: "Speedrunner", talk: async () => {
    M.setFlag("q_run");
    const best = M.G.runBest ? " Your best is " + M.G.runBest.toFixed(2) + " seconds." : "";
    await say("Any% Route 2! Run from here to the other end of the road in " + RUN_LIMIT + " seconds or less." + best, "Speedrunner");
    if (!(await M.yesno("Start a run?"))) { await say("Come back when you're on world record pace.", "Speedrunner"); return; }
    await say("3... 2... 1...", "Speedrunner");
    M.sfx && M.sfx("spot"); await say("GO!!", "Speedrunner");
    M.G.runT = Date.now();
  } });
  MAPS.route2.triggers = (MAPS.route2.triggers || []).concat([{ x: 30, y: 8, w: 1, h: 3, when: () => !!M.G.runT, run: async () => {
    const t = (Date.now() - M.G.runT) / 1000; M.G.runT = 0;
    if (t > 60) return;   // that wasn't a run any more
    if (t > RUN_LIMIT) { await say(t.toFixed(2) + " seconds! Too slow. The Speedrunner says to try again. Running shoes help. A lot."); return; }
    const pb = !M.G.runBest || t < M.G.runBest; if (pb) M.G.runBest = t;
    M.sfx && M.sfx("levelUp");
    await say(t.toFixed(2) + " seconds! " + (pb ? "A new personal best!" : "Nice run!"));
    if (!M.flag("runDone")) { M.setFlag("runDone"); await say("The Speedrunner caught up to you, out of breath. \"World record pace! You earned this.\""); await S.give("disc07"); }
  } }]);
  { const on = MAPS.route2.onEnter; MAPS.route2.onEnter = async () => { M.G.runT = 0; if (on) await on(); }; }

  /* ---------- 8. The Baked Zebra Bread Quiz (Harpy Hollow) ---------- */
  MAPS.harpy_hollow.npcs.push({ id: "hh_baker", x: 22, y: 5, look: LOOK.baker, dir: "down", name: "Baker", talk: async () => {
    if (M.flag("bzbDone")) { await say("Baked Zebra Bread: the most delicious dessert of BAC. Now on the menu in Harpy Hollow. Nobody knows what's in it. Including me.", "Baker"); return; }
    M.setFlag("q_bzb");
    await say("I'm opening a bakery here, and I want to make the most delicious dessert of BAC. But I only know its initials: BZB.", "Baker");
    if (!(await quiz("Do you know what BZB stands for?", ["Big Zebra Burger", "Baked Zebra Bread", "Be Zany, Bro"], 1, "Baker"))) { await say("Hmm, no, that doesn't sound delicious enough. Come back if you find out!", "Baker"); return; }
    if (!(await quiz("Baked Zebra Bread! Of course! And what did BZB start out as? Before it was a dessert?", ["BRB", "GG", "LOL"], 0, "Baker"))) { await say("Really? That doesn't sound right. Ask around and come back!", "Baker"); return; }
    await say("BRB! Somebody typed BRB, it turned into BZB, and then into a dessert! That's the most BAC thing I've ever heard.", "Baker");
    M.setFlag("bzbDone");
    await say("Here, take a couple from my first batch. And this. Ovens are hot, and so is this move.", "Baker");
    await S.give("zebrabread", 2); await S.give("disc36");
  } });

  /* ---------- 9. The Bryce Situation (PVPHQ) ---------- */
  const BRY = { pv_1: "The Bryce situation? I heard he made a crown out of smaller crowns. It's crowns all the way down.", pv_3: "Back in my day, the Bryce situation was just called Tuesday.", pv_4: "The situation is that it's crazy. That's all anybody knows. That IS the situation." };
  wrapTalk("pvphq", "pv_2", async () => {
    if (M.flag("bryceDone")) { await say("Nobody knows what the Bryce situation is. That's what makes it crazy. I'm at peace with it now.", "Kid"); return; }
    const asked = Object.keys(BRY).filter(k => M.flag("bry_" + k)).length;
    if (M.flag("q_bryce") && asked >= 3) {
      await say("So... a crown of crowns, it's called Tuesday, and the situation is that it's a situation?", "Kid");
      await say("Nobody actually knows what the Bryce situation is. That's the most Bryce situation EVER. Thanks for asking around. Here!", "Kid");
      M.setFlag("bryceDone"); await S.give("disc39"); return;
    }
    if (!M.flag("q_bryce")) { M.setFlag("q_bryce"); await say("BryceTheKing runs the arena. The Bryce situation is crazy. Nobody will tell me what the situation is.", "Kid"); await say("Can you ask around town for me? Somebody here has to know.", "Kid"); return; }
    await say("Did you find out what the Bryce situation is? You've asked " + asked + " " + (asked === 1 ? "person" : "people") + " so far. Keep asking around PVPHQ!", "Kid");
  });
  for (const id of Object.keys(BRY)) wrapTalk("pvphq", id, async () => {
    if (!M.flag("q_bryce") || M.flag("bryceDone")) return "base";
    if (!M.flag("bry_" + id)) M.setFlag("bry_" + id);
    await say(BRY[id]);
  });

  /* ---------- 10. We Were Committed (the WAC Road) ---------- */
  wrapTalk("wacroad", "wr_old", async () => {
    if (M.flag("mugsDone")) { await say("Three BAC mugs. Back And Committed. I drink my iced tea out of one every day now. I think I'm in BAC.", "Ex-WAC Member"); return; }
    if (M.count("wacmug") >= 3) {
      await say("Those are the old WAC mugs! All three! I'm going to paint over the W. ...There. B A C. Back And Committed.", "Ex-WAC Member");
      M.removeItem("wacmug", 3); M.setFlag("mugsDone");
      await say("Thanks for helping me let go of the WAC days. Take this. It's a little spooky, like the past.", "Ex-WAC Member");
      await S.give("disc25"); return;
    }
    if (!M.flag("q_mugs")) {
      M.setFlag("q_mugs");
      await say("I used to be in WAC. We Are Committed. Committed to arguing, mostly. Then everybody left and started BAC. It's so much nicer over there.", "Ex-WAC Member");
      await say("We left our old mugs all over the WAC Road and the cave. If you find three of them, bring them to me? I have an idea.", "Ex-WAC Member");
      return;
    }
    await say("Found " + M.count("wacmug") + " of the WAC mugs so far. They're out here somewhere. And in the cave.", "Ex-WAC Member");
  });
  hide("wacroad", [{ x: 26, y: 14, item: "wacmug" }]);
  hide("wac_cave", [{ x: 23, y: 16, item: "wacmug" }, { x: 4, y: 20, item: "wacmug" }]);

  /* ---------- 11. Lost Luggage (Harpy Hollow) ---------- */
  MAPS.hh_center.npcs.push({ id: "hh_luggage", x: 3, y: 4, look: LOOK.tourist2, dir: "right", name: "Passenger", talk: async () => {
    if (M.flag("suitDone")) { await say("I'm never taking the Harpy Express again. ...Okay, I am. It's the best train. But my suitcase is staying home.", "Passenger"); return; }
    if (M.has("suitcase")) {
      await say("My suitcase! You found it! It's even got all the stickers! The harpy one! The ghost one!", "Passenger");
      M.removeItem("suitcase"); M.setFlag("suitDone");
      await say("I packed this in it for a snowy trip. You should have it. It's very cold. In a good way.", "Passenger");
      await S.give("disc34"); return;
    }
    M.setFlag("q_suit");
    await say("When the Harpy Express got stuck in the snow, my suitcase bounced right off the luggage rack and out the door.", "Passenger");
    await say("It's out in Harpy Hollow somewhere. Buried in the snow, probably. It's covered in Harpy Express stickers. You can't miss it. Unless it's buried.", "Passenger");
  } });
  hide("harpy_hollow", [{ x: 2, y: 12, item: "suitcase" }]);

  /* ---------- 12. Giraffe Facts (SkyBlock) ---------- */
  MAPS.sky_center.npcs.push({ id: "sky_giraffe", x: 3, y: 4, look: LOOK.builder, dir: "right", name: "Giraffe Fan", talk: async () => {
    if (M.flag("giraffeDone")) { await say("Giraffe fact: you know more giraffe facts than anyone on SkyBlock. Except Jaxosaurus. Nobody beats Jaxosaurus.", "Giraffe Fan"); return; }
    M.setFlag("q_giraffe");
    await say("I'm Jaxosaurus's biggest fan. I know every giraffe fact. Do you? Answer three in a row and I'll give you something rocky.", "Giraffe Fan");
    if (!(await quiz("How many bones are in a giraffe's neck?", ["Seven", "Twenty", "Forty-six"], 0, "Giraffe Fan"))) { await say("Nope! The gym quiz knows. Go ask the SkyBlock Gym.", "Giraffe Fan"); return; }
    if (!(await quiz("How long can a giraffe's tongue be?", ["About two meters", "About half a meter", "About a centimeter"], 1, "Giraffe Fan"))) { await say("Not quite! Hint: it's dark purple. And long. But not THAT long.", "Giraffe Fan"); return; }
    if (!(await quiz("How much does a giraffe's heart weigh?", ["About one kilogram", "About a hundred kilograms", "About eleven kilograms"], 2, "Giraffe Fan"))) { await say("So close! Jaxosaurus says it's like five bowling balls. Of heart.", "Giraffe Fan"); return; }
    M.setFlag("giraffeDone");
    await say("Three for three! You're a giraffe expert! Here, this one shakes the whole island.", "Giraffe Fan");
    await S.give("disc15");
  } });

  /* ---------- 13. NameWhere's Name Tag (Vanilla Gorilla City, Beagle Woods) ---------- */
  MAPS.vanilla.npcs.push({ id: "vc_catkid", x: 7, y: 15, look: LOOK.kid, dir: "down", name: "Kid", talk: async () => {
    if (M.flag("tagDone")) { await say("Pastrino loves its new tag. It still answers to NameWhere, though. It's used to it.", "Kid"); return; }
    if (M.has("nametag")) {
      await say("That's my cat's real name tag! It says... PASTRINO! Like the croissant wrap! That's its name!", "Kid");
      M.removeItem("nametag"); M.setFlag("tagDone");
      await say("Everybody's been calling it NameWhere because the old tag fell off. Thank you! Take this. It's sharp, like Pastrino's claws.", "Kid");
      await S.give("disc18"); return;
    }
    M.setFlag("q_tag");
    await say("See that city cat? It's mine. Its tag says \"NameWhere\" because I wrote that on a sticky note after it lost the real tag.", "Kid");
    await say("We went for a walk in Beagle Woods and the tag fell off somewhere way out east. Can you find it?", "Kid");
  } });
  hide("beaglewoods", [{ x: 38, y: 13, item: "nametag" }]);
  wrapTalk("vanilla", "vc_cat", async () => { if (!M.flag("tagDone")) return "base"; await say("A city cat. Its new tag says \"PASTRINO.\" It purrs when you say it. It also purrs when you say NameWhere."); });

  /* ---------- 14. A Sonic Cheeseburger (Home 2) ---------- */
  MAPS.h2_lobby.npcs.push({ id: "h2_hungry", x: 8, y: 6, look: LOOK.kid2, dir: "down", name: "Hungry Kid", talk: async () => {
    if (M.flag("burgerDone")) { await say("Best cheeseburger ever. It was so sonic. I still don't know what that means.", "Hungry Kid"); return; }
    M.setFlag("q_burger");
    await say("I'm sooo hungry. I want a cheeseburger. A SONIC cheeseburger. Like Brandon said in the first BAC video.", "Hungry Kid");
    if (!M.has("cheeseburger")) { await say("The marts sell them, I think. I spent all my money on the vending machine. It ate my money. The machine did.", "Hungry Kid"); return; }
    if (!(await M.yesno("Give the Hungry Kid a Cheeseburger?"))) return;
    M.removeItem("cheeseburger"); M.setFlag("burgerDone");
    await say("A SONIC CHEESEBURGER! It's so fast! It's gone already! Here, take this. It's fast too. Thunder fast.", "Hungry Kid");
    await S.give("disc35");
  } });

  /* ---------- 15. Timer Backwards (Illinois) ---------- */
  MAPS.illinois.npcs.push({ id: "il_remit", x: 17, y: 13, look: LOOK.gamer, dir: "down", name: "Puzzle Guy", talk: async () => {
    if (M.flag("remitDone")) { await say("REMIT. Timer backwards is REMIT. Intell backwards is LLETNI. I think about this every day now. Thanks a lot.", "Puzzle Guy"); return; }
    M.setFlag("q_remit");
    await say("Intell says his name backwards is Timer. Timer says that's wrong. I need someone to settle this.", "Puzzle Guy");
    if (!(await quiz("What's TIMER spelled backwards?", ["INTELL", "REMIT", "RETIM"], 1, "Puzzle Guy"))) { await say("Hmm. Spell it out slowly. Backwards. Like Timer's gym, but in reverse.", "Puzzle Guy"); return; }
    M.setFlag("remitDone");
    await say("REMIT! So Intell was wrong this whole time! I have to tell everyone. Here, this is for you. It's electric, like Timer.", "Puzzle Guy");
    await S.give("disc11");
  } });

  /* ---------- Discs to find out exploring ---------- */
  itemsOn("beaglewoods", [{ x: 1, y: 1, item: "disc06" }]);
  itemsOn("wac_cave", [{ x: 6, y: 6, item: "disc04" }]);
  itemsOn("chocolatetown", [{ x: 7, y: 5, item: "disc08" }]);
  itemsOn("mcc", [{ x: 1, y: 1, item: "disc09" }]);
  itemsOn("harpy_hollow", [{ x: 27, y: 9, item: "disc20" }]);
  itemsOn("hersheypark", [{ x: 17, y: 1, item: "disc24" }]);
  itemsOn("home2", [{ x: 1, y: 1, item: "disc27" }]);
  itemsOn("vanilla", [{ x: 1, y: 5, item: "disc30" }]);
  itemsOn("pvphq", [{ x: 30, y: 3, item: "disc31" }]);
  itemsOn("route7", [{ x: 3, y: 4, item: "disc32" }]);
  itemsOn("skyblock", [{ x: 12, y: 2, item: "disc37" }]);

  /* ---------- small follow-ups to older jokes ---------- */
  wrapTalk("vanilla", "vc_don", async () => {
    if (!M.flag("capeGiven")) return "base";
    await say("You found Donovan?! And you told him about the cape? And he gave you a BACemon? That's the best thing I've ever heard.");
  });

  /* ---------- the BAC Link Room: online battles from any BAC Center ---------- */
  async function linkTalk() {
    await say("Welcome to the BAC Link Room! Battle BAC trainers from anywhere, online.", "Link Mod");
    if (!M.onlineBattles) { await say("...but the link isn't working right now. Sorry! Try again later.", "Link Mod"); return; }
    await say("Your party is your team. Anyone above level 50 battles at level 50, so it's fair. Nothing is lost, win or lose.", "Link Mod");
    M.onlineBattles();
    await new Promise(res => { const iv = setInterval(() => { const md = document.getElementById("modal"); if (!(md && md.classList.contains("on")) && !(window.BACSocial && BACSocial.isOpen())) { clearInterval(iv); M.inputLocked = false; res(); } }, 200); });
  }
  for (const id of CENTERS.concat(["smp_center"])) MAPS[id].npcs.push({ id: "linkmod", x: 11, y: 2, look: LOOK.linkmod, still: true, dir: "down", name: "Link Mod", talk: linkTalk });

  /* ---------- the QUESTS list (on the menu): what you've found, and what's done ---------- */
  const Q = (id, name, hint, start, done) => ({ id, name, hint, start, done });
  const f = k => () => M.flag(k);
  M.QUESTS = [
    Q("mile", "Monumental Milestones", "Catch more kinds of BACemon and show Mortimer's Aide in Lobby Town.", f("q_mile"), () => MILES.every(([n]) => M.flag("mile" + n))),
    Q("iron", "Is That Ironman?", "Ask around: is that Ironman? Somebody has to say yes eventually.", f("ironQuest"), f("ironYes")),
    Q("latte", "A Latte for Vanillape", "The Vanillape in the Vanilla Gorilla wants a Mocha Chilla. The barista sells them.", () => !!(M.G.visited && M.G.visited.vanilla), f("gotVanillape")),
    Q("spoon", "The Golden Spoon", "Find the Golden Spoon on Route 2 and bring it to the Utensils Minus Rep in Illinois.", f("q_spoon"), f("spoonDone")),
    Q("tag", "NameWhere's Name Tag", "Find the cat's real name tag in the east of Beagle Woods. The kid is in Vanilla Gorilla City.", f("q_tag"), f("tagDone")),
    Q("remit", "Timer Backwards", "Settle it for the Puzzle Guy in Illinois: what's TIMER spelled backwards?", f("q_remit"), f("remitDone")),
    Q("run", "Any% Route 2", "Run the length of the Route 2 road in 10 seconds or less. Running shoes help.", f("q_run"), f("runDone")),
    Q("rave", "Raver Roll Call", "Get the Rave Card signed by RaverMP611, Raverberr and Ravercracker, then go back to the Raver at MCC Island.", f("q_rave"), f("raveDone")),
    Q("burger", "A Sonic Cheeseburger", "Bring the Hungry Kid in the Home 2 lobby a Cheeseburger.", f("q_burger"), f("burgerDone")),
    Q("jokes", "The Missing Joke Pages", "Find the five pages of the Slimy Jokemaker's Volume 4. A Bagel Detector would help.", f("q_jokes"), f("jokesDone")),
    Q("centers", "Every Center, Every Town", "Visit every BAC Center in the region, then tell the BAC Tourist in Vanilla Gorilla City.", f("q_centers"), f("centersDone")),
    Q("suit", "Lost Luggage", "Find the Passenger's suitcase in the snow of Harpy Hollow.", f("q_suit"), f("suitDone")),
    Q("bzb", "Baked Zebra Bread", "Help the Baker in Harpy Hollow figure out what BZB means.", f("q_bzb"), f("bzbDone")),
    Q("alien", "Brandon's Pet Alien", "BrandonMP611 lost his pet alien plushie. Have you looked at home?", f("q_alien"), f("alienDone")),
    Q("giraffe", "Giraffe Facts", "Answer three giraffe facts for the Giraffe Fan in the SkyBlock BAC Center.", f("q_giraffe"), f("giraffeDone")),
    Q("bryce", "The Bryce Situation", "Ask around PVPHQ: what is the Bryce situation?", f("q_bryce"), f("bryceDone")),
    Q("mugs", "We Were Committed", "Find three old WAC mugs on the WAC Road and in its cave.", f("q_mugs"), f("mugsDone")),
    Q("bacup", "A BACup for Mortimer", "Mortimer has wanted a BACup for years. Somebody must give one away as a prize.", f("champion"), f("gaveBacup")),
    Q("cape", "Donovan's Cape", "Somebody really likes Donovan's 2013 MineCon cape. Tell him.", f("askedDonovan"), f("capeGiven")),
    Q("top7", "The Top 7 Revival", "It was promised. It never happened. Maybe it finally will.", () => M.has("invite") || M.flag("revCaught"), f("revCaught")),
  ];
  // the main story's next step, so nobody gets lost (it never names anything you haven't reached)
  const GYM_AT = ["Vanilla Gorilla City", "Illinois", "MCC Island", "Home 2", "Harpy Hollow", "Chocolatetown", "SkyBlock", "PVPHQ"];
  M.storyGoal = function () {
    const G = M.G, b = G.badges || [];
    if (!M.flag("gotStarter")) return ["Pick your first BACemon", "Prof. Mortimer's House is in Lobby Town. He has three BACemon waiting for you."];
    if (M.flag("champion")) return M.nuzOn && M.nuzOn()
      ? ["Go for 100%", "You're the Champion! Now fill your run's page on your Trainer Card: the post-game, discs and side quests. Pick your name on the menu to see it."]
      : ["Go for 100%", "You're the Champion! Fill every row of your Trainer Card. Pick your name on the menu to see it."];
    if (b.length >= 8) return ["Head for The Call", "All 8 badges! The WAC Road leads to The Call, where the Elite Four are waiting."];
    const next = [0, 1, 2, 3, 4, 5, 6, 7].find(k => !b.includes(k));
    return ["Next Gym: " + GYM_AT[next], "Your next badge is at the Gym in " + GYM_AT[next] + ". Stuck? Talk to people around town and check your map."];
  };
  M.questMenu = async function () {
    const goal = M.storyGoal(), story = { name: "Story: " + goal[0], hint: goal[1], story: true, done: () => false };
    /* long names would run into NOW/DONE: drop "Story: " first, then trim with "..." */
    const fit = (s, w) => { if (M.textW(s) <= w) return s; while (s.length > 1 && M.textW(s + "...") > w) s = s.slice(0, -1); return s.trimEnd() + "..."; };
    const nameRoom = q => 226 - M.textW(q.story ? "NOW" : q.done() ? "DONE" : "...") - 4 - 22;
    if (M.textW(story.name) > nameRoom(story)) story.name = goal[0];
    const list = [story].concat(M.QUESTS.filter(q => q.start() || q.done())), total = M.QUESTS.length, doneN = M.QUESTS.filter(q => q.done()).length;
    await M.push({
      i: 0, top: 0,
      update(I) {
        if (I.hitR("up")) { this.i = (this.i + list.length - 1) % list.length; M.sfx && M.sfx("move"); }
        if (I.hitR("down")) { this.i = (this.i + 1) % list.length; M.sfx && M.sfx("move"); }
        if (this.i < this.top) this.top = this.i; if (this.i >= this.top + 6) this.top = this.i - 5;
        if (I.hit("b") || I.hit("a") || I.hit("start")) { M.sfx && M.sfx("back"); M.finish(this); }
      },
      draw() {
        M.rect(0, 0, 240, 160, "#203050");
        M.box(4, 4, 232, 100);
        M.text("SIDE QUESTS", 14, 10, "#a04020"); M.rtext(doneN + "/" + total + " DONE", 226, 10);
        for (let k = 0; k < 6; k++) {
          const q = list[this.top + k]; if (!q) break;
          const y = 24 + k * 11, d = q.done();
          M.text(fit(q.name, nameRoom(q)), 22, y, q.story ? "#3a5ab0" : d ? "#68a068" : M.TEXT); M.rtext(q.story ? "NOW" : d ? "DONE" : "...", 226, y, q.story ? "#3a5ab0" : d ? "#68a068" : "#a0a8b0");
          if (this.top + k === this.i) M.cursor(13, y);
        }
        if (list.length - 1 < total) M.text((total - list.length + 1) + " more side quests to find", 22, 90, "#a0a8b0");
        M.box(4, 106, 232, 50);
        // a Nuzlocke or Soul Link run: a few quests need particular BACemon caught, so they aren't part of the run's 100% (DATA.runCard)
        const q = list[this.i], off = M.nuzOn && M.nuzOn() && DATA.COMPLETE.runSkip.quests.includes(q.id);
        M.wrap(q.hint, 214).slice(0, off ? 2 : 3).forEach((ln, k) => M.text(ln, 12, 112 + k * 14));
        if (off) M.text("Not part of your run's 100%.", 12, 140, "#6a3a9a");
      },
    });
  };
  /* ================= more trainers out on the routes, in the caves and in the gyms ================= */
  // [look, class, name, team, intro, lose, after], placed beside the paths so nothing gets blocked
  const PAY = { kid: 16, youngster: 16, picnicker: 16, swimmer: 16, bugcatcher: 16, gamer: 20, streamer: 20, speedrunner: 20, grunt: 20, fisher: 20, passenger: 20, hiker: 24, farmer: 24, guest: 24, coaster: 24, pvper: 24, caller: 24, detective: 28, builder: 32, scientist: 32, tourist: 32, ace: 40 };
  const MORE = (map, spots, list) => {
    MAPS[map].npcs = MAPS[map].npcs || [];
    // a second batch on the same map counts on from the first, so every trainer has their own id (the first batch keeps its old ids)
    const base = MAPS[map].npcs.filter(n => /^mt_/.test(n.id)).length;
    list.forEach(([look, cls, name, team, intro, lose, after], k) => {
      const [x, y, dir, sight] = spots[k], id = "mt_" + map + "_" + (base + k), top = Math.max(...team.map(t => t[1]));
      MAPS[map].npcs.push({ id, x, y, look: LOOK[look], dir, sight, trainer: { id, cls, name, team, money: top * (PAY[cls] || 20), intro, lose, after } });
    });
  };
  // the WAC Road cave is wild all the way through, like the caves in the old games
  MAPS.wac_cave.legend.c = { t: "cfloor", enc: "cave" }; MAPS.wac_cave.wild.cave.rate = 8;
  MORE("route1", [[2, 18, "right", 2], [5, 4, "right", 2]], [
    ["kid", "youngster", "Ben", [["coocall", 4]], "I've been waiting here all day for someone to battle! You're someone!", "That's okay. I'll wait for someone else.", "Route 1 is pretty quiet. Everybody's inside watching the BAC videos."],
    ["girl", "picnicker", "Abby", [["hellocat", 4], ["beaglet", 3]], "Lobby Town is SO small. I'm going to be famous in Vanilla Gorilla City!", "Okay, maybe famous next week.", "Have you been to the Vanilla Gorilla cafe? Everyone goes because the name is funny."],
  ]);
  MORE("beaglewoods", [[11, 11, "up", 2], [26, 13, "up", 3], [38, 16, "up", 3], [32, 4, "down", 3]], [
    ["kid2", "bugcatcher", "Tim", [["loadpillar", 7], ["bufferpod", 8], ["loadpillar", 7]], "My bug BACemon are still loading. Battle me anyway!", "99%... 99%... still loading...", "Loadpillars evolve at level 7. Then it's Bufferpods all the way down."],
    ["gamer", "gamer", "Owen", [["staticat", 9], ["jokeslime", 8]], "BeagleSMP has the best builds. And the best battles. Let's go!", "Respawning...", "If you get lost in here, follow the paw prints. They all lead to Beaglez eventually."],
    ["girl", "picnicker", "Nora", [["snipsprout", 9], ["hellocat", 9]], "Shh! I'm trying to find a Bagelet. They're super rare!", "You scared off every Bagelet in the woods. Probably.", "Somebody told me Bagelets only show up on Route 1. Maybe I'm in the wrong place."],
    ["builder", "builder", "Finn", [["stumpling", 10]], "Watch where you step! I'm terraforming!", "You knocked over my scaffolding.", "Stumplings are the best builders. They just sit there and grow into the build."],
  ]);
  MORE("route2", [[11, 16, "left", 2], [3, 18, "up", 2], [19, 4, "down", 3], [14, 12, "up", 2]], [
    ["kid", "youngster", "Wes", [["beaglet", 11], ["coocall", 10]], "Is that Ironman? ...Oh. It's just a trainer. Battle me anyway!", "I really thought you were Ironman for a second.", "My friend says Ironman hangs out at Hersheypark. I don't believe him. Yet."],
    ["girl", "picnicker", "Gwen", [["snipsprout", 10], ["hellocat", 11]], "I'm walking all the way to Illinois! ...Wait, which way is Illinois?", "Okay. I'm going the right way. Probably.", "My uncle works at the spoon factory in Illinois. He says the spoons don't have handles. Weird, right?"],
    ["kid2", "bugcatcher", "Eli", [["bufferpod", 11], ["bufferpod", 11], ["loadpillar", 10]], "Buffering... buffering... BATTLE!", "Connection lost.", "My Bufferpods should evolve any second now. Any second..."],
    ["gamer", "gamer", "Hugo", [["staticat", 11], ["hootcall", 12]], "I just hit level 12 on everything. Watch this!", "Back to grinding, I guess.", "Hootcalls are loud. Like, unmute-yourself loud."],
  ]);
  MORE("factory1", [[16, 9, "left", 2], [2, 9, "right", 2]], [
    ["grunt", "grunt", "", [["wacklet", 13], ["spoonless", 13]], "Hey! No visitors on the factory floor! Team Terrible's orders!", "Ugh. Terrible. That's literally our name.", "These spoons don't even have handles. How do you hold them?"],
    ["grunt", "grunt", "", [["lagcoon", 13], ["staticat", 12], ["wacklet", 13]], "You can't be up here! I'm on my lunch break! ...Okay. Battle.", "My lunch is getting cold.", "Team Terrible lunch breaks are five minutes long. Terrible."],
  ]);
  MORE("factory2", [[16, 5, "left", 2], [1, 8, "right", 2]], [
    ["grunt", "grunt", "", [["spoonless", 14], ["lagcoon", 14]], "Another one?! Who keeps letting kids in here?", "Nobody's letting them in. They're just walking in.", "I should've joined a different team. One with a good name."],
    ["grunt", "grunt", "", [["wacklet", 14], ["wacklet", 14]], "Two Wacklets. Double the terrible. Let's go!", "Double the losing, too.", "My Wacklets used to be in WAC. They don't like to talk about it."],
  ]);
  MORE("mcc", [[24, 1, "left", 2], [27, 18, "up", 2], [18, 21, "up", 2], [27, 5, "down", 2]], [
    ["gamer", "gamer", "Iris", [["octocall", 20], ["kitbox", 19]], "Welcome to MCC Island! First one to run out of BACemon loses. That's the only rule.", "Okay, there's a second rule. Don't battle you.", "Battle Box is my favorite. Four players, one box, zero mercy."],
    ["old", "fisher", "Jack", [["lakelet", 19], ["lakelet", 19], ["mantide", 20]], "I've fished off this dock since MCC Island had one game. Battle!", "The fish weren't biting anyway.", "Lakelets turn into something huge at level 20. Keep fishing."],
    ["girl", "swimmer", "Luna", [["teaturtle", 20], ["pingwing", 20]], "I swam here from Home 2! ...Okay, I took the ferry. Battle!", "The ferry would've been faster. And I wouldn't have lost.", "Want to go to Home 2? Take the ferry. Swimming is NOT recommended."],
    ["ace", "ace", "Milo", [["mantide", 21], ["octocall", 21]], "TGTTOS! To get to the other side, you have to beat me!", "Fine. You can get to the other side.", "Why did the BACemon cross the road? To get to the other side. That's the whole game."],
  ]);
  MORE("holewall", [[8, 6, "down", 3], [1, 4, "right", 3]], [
    ["speedy", "speedrunner", "Nina", [["parkourat", 22], ["kitbox", 22]], "Hole in the Wall world record attempt! Out of my way! ...Okay, battle first.", "Run's dead. Resetting.", "The trick is to stand still and let the hole come to you. I never do the trick."],
    ["kid", "kid", "Oscar", [["jokeslime", 21], ["jokeslime", 21], ["slimewall", 22]], "Why did the Jokeslime cross the cave? I don't know. I'm asking YOU. Battle!", "The answer was 'to battle you.' I lost the punchline AND the battle.", "The Slimy Jokemaker says a good joke is like a Jokeslime. It sticks."],
  ]);
  MORE("home2", [[27, 20, "left", 2], [8, 6, "down", 3], [6, 20, "up", 2]], [
    ["tourist", "tourist", "Penny", [["bellhopper", 26], ["hootcall", 27]], "Home2 Suites. Home 2. Get it? Battle!", "Okay. It's still a good joke.", "Nobody remembers who started calling it Home 2. It just stuck."],
    ["man", "guest", "Reed", [["tickling", 27], ["bulbbrain", 26]], "I checked in three days ago. I still can't find the pool.", "Maybe the pool is the friends we battled along the way.", "The ice machine on floor 2 is the best thing in this whole hotel."],
    ["girl", "swimmer", "Sara", [["spinwash", 27], ["lakelet", 26], ["teaturtle", 27]], "The pool's closed, so I'm swimming in the pond. Battle me!", "Back to the pond.", "Spinwash loves the pool. It thinks it's a washing machine."],
  ]);
  MORE("harpy_hollow", [[28, 5, "left", 2], [5, 5, "right", 3], [27, 10, "down", 3], [28, 16, "left", 2]], [
    ["detective", "detective", "Toby", [["idlewisp", 31], ["fakebagel", 32]], "Everyone's a suspect in Harpy Hollow. Especially you. Battle!", "Case closed. You're innocent. Probably.", "I've solved eleven Harpy Express mysteries. It was the conductor every time. ...It was never the conductor."],
    ["snowkid", "kid", "Uma", [["flurrball", 31], ["vikitten", 30]], "Snowball fight! BACemon edition!", "Snowball fight's over. My hands are cold.", "Flurrballs are SO fun to throw. They don't even mind."],
    ["man", "passenger", "Vince", [["harpling", 32], ["pingwing", 31], ["harpling", 32]], "I'm waiting for the Harpy Express. It's late. Battle while I wait?", "Still late. Still waiting.", "Harplings follow the train tracks everywhere. Little train fans."],
    ["ace2", "ace", "Wren", [["vikitten", 33], ["idlewisp", 32], ["pingwing", 33]], "Nobody gets through Harpy Hollow without a battle. Town rule. I made it up.", "New town rule: you can go.", "Bundle up. It's colder up the mountain. A LOT colder."],
  ]);
  MORE("route7", [[19, 32, "up", 2], [3, 3, "right", 2], [22, 8, "left", 2], [28, 11, "down", 3]], [
    ["farmer", "farmer", "Yara", [["stumperor", 37], ["coltdust", 37]], "Don't step on the carrots! ...Those aren't carrots. Battle!", "Okay. Those were carrots.", "Everything grows faster on Garden Farms. Even BACemon."],
    ["gardener", "farmer", "Willow", [["beanbarber", 38], ["cocoadrop", 37]], "My Beanbarber just finished growing. Time for its first battle!", "Back to the garden.", "Somebody yelled 'Beanstalk Barber' out here yesterday. Every farmer ran downhill. The Coltdusts were very confused."],
    ["hiker", "hiker", "Ian", [["coltdust", 37], ["stumperor", 38], ["cubit", 37]], "These fields go on forever! Good thing I brought snacks. Battle!", "I need more snacks.", "Coltdusts kick up so much dust out here. Bring goggles."],
    ["woman", "picnicker", "Flo", [["cocoadrop", 38], ["bufferfly", 37], ["snipsprout", 38]], "Picnic's ready! First a battle. Then sandwiches.", "You can have a sandwich anyway.", "A Cocoadrop fell in my hot chocolate. It was fine. It was happy."],
  ]);
  MORE("hersheypark", [[34, 28, "left", 2], [37, 13, "left", 3], [1, 7, "right", 2]], [
    ["jogger", "coaster", "Gabe", [["loopython", 36], ["dicelet", 35]], "I've ridden every coaster here twelve times. I'm not dizzy. YOU'RE dizzy.", "Okay. I'm a little dizzy.", "The best seat is the front row. The second best seat is also the front row."],
    ["tourist2", "tourist", "Hazel", [["pastrino", 36], ["hornut", 36], ["cocoadrop", 37]], "Is that Ironman? No? Then you're battling me!", "Still not Ironman. Still lost.", "Everyone here keeps asking strangers if they're Ironman. Somebody's going to say yes eventually."],
    ["kid2", "kid", "Ike", [["mimesk", 35], ["petalien", 35]], "My parents said I could battle ONE person before the next ride. You're the one!", "Can I have a do-over? ...No? Okay.", "Petaliens come from space. Or from the gift shop. Nobody knows."],
  ]);
  MORE("beanstalk", [[4, 1, "right", 3], [8, 38, "left", 3]], [
    ["hiker", "hiker", "Duke", [["cubit", 40], ["harpling", 40], ["beanbarber", 41]], "I climbed all the way up here. So did you. Only one of us climbs higher!", "...Fine. You can climb higher.", "Don't look down. I looked down once. Never again."],
    ["girl", "picnicker", "Jade", [["snipsprout", 38], ["hootcall", 39]], "A beanstalk up to the clouds? I'm having a picnic on it. Obviously.", "Picnic's ruined. It's fine. I still have cookies.", "Somebody grew this whole thing from one seed. One! Imagine what two would do."],
  ]);
  MORE("skyblock", [[37, 13, "left", 3], [13, 7, "right", 3], [5, 23, "down", 3], [37, 7, "left", 2]], [
    ["builder", "builder", "Knox", [["cobblegen", 41], ["slimewall", 40]], "One tree, one chest, one island. That's all you get on SkyBlock. And one battle!", "I should've built a bigger island.", "Cobblegens make infinite cobblestone. Infinite! I have so much cobblestone."],
    ["ace", "ace", "Lars", [["raptorock", 41], ["giraffact", 41], ["harpling", 40]], "We beat SkyBlock once. It took forever. This won't take forever!", "That took longer than I thought.", "Raptorocks hatch out of cobblestone. Don't ask me how."],
    ["gamer", "gamer", "Mina", [["hootcall", 40], ["beanbarber", 41]], "Don't fall off the edge! I mean it. It's a long way down.", "At least I didn't fall off.", "There's a giraffe up here somewhere that knows every fact. Every single one."],
    ["speedy", "speedrunner", "Ned", [["harpling", 41], ["freerunner", 41]], "SkyBlock any%! I'm on world record pace! Move!", "Pace is gone. GG.", "The trick is bridging. Never stop bridging."],
  ]);
  MORE("wacroad", [[1, 11, "right", 3], [1, 22, "right", 3], [26, 8, "left", 3], [7, 8, "down", 2]], [
    ["ace2", "ace", "Opal", [["saluton", 52], ["coolhound", 53], ["datadrake", 53]], "Eight badges, huh? Me too. Prove you deserve to be here.", "You deserve to be here.", "The old WAC members used to train on this road. Most of them never made it to the end."],
    ["pvper", "pvper", "Paz", [["foxblaze", 53], ["mustampede", 53], ["gasmasque", 52]], "PVPHQ taught me everything. Mostly how to lose. Let's see if I learned anything!", "Nope. Didn't learn anything.", "Bryce told me to train on the WAC Road. He also told me he's the king. I believe one of those."],
    ["ace", "ace", "Rhea", [["shortsdemon", 53], ["placeholdr", 53], ["coolhound", 54]], "Turn back now! ...Kidding. Battle me first, THEN turn back.", "Okay. Don't turn back. Keep going.", "Placeholdr looks unfinished. It's supposed to look like that. I think."],
    ["caller1", "caller", "Wyatt", [["scrollimp", 52], ["shortsdemon", 54], ["datadrake", 54]], "We're back and committed! Are YOU committed?", "You're committed. That's for sure.", "WAC was the old group. BAC is the new one. Back And Committed. Way better name."],
  ]);
  MORE("wac_cave", [[3, 11, "right", 2], [18, 11, "right", 2], [23, 3, "left", 2], [6, 7, "right", 2]], [
    ["hiker", "hiker", "Seth", [["cobblegen", 53], ["rexcavator", 54], ["slimewall", 53]], "It's dark in here. Perfect for a surprise battle! SURPRISE!", "Surprise! I lost.", "Somebody carved 'WAC 4 EVER' on the wall back there. It wasn't forever."],
    ["ace2", "ace", "Tia", [["datadrake", 54], ["coolhound", 54], ["islandor", 55]], "You came all this way. I'm not letting you leave without a battle!", "I'll let you leave. Go on.", "Get your team healed up before you go any farther. Seriously."],
    ["scientist", "scientist", "Una", [["disconnect", 55], ["gasmasque", 54]], "I'm studying cave BACemon. You'll do. Battle!", "Fascinating. I lost. Writing that down.", "Disconnects show up when the call drops. In a cave, the call drops a lot."],
    ["ace", "ace", "Wade", [["raptorock", 54], ["leviafin", 55], ["shortsdemon", 55]], "Shh! You'll wake up the Disconnects! ...Too late. Battle!", "At least they're awake now.", "Every cave has an echo. This one just says 'lag' back to you."],
  ]);
  MORE("stumsmp", [[26, 15, "left", 2], [6, 5, "down", 3]], [
    ["smper", "builder", "Bea", [["battlebox", 61], ["cubik", 61], ["loopython", 62]], "Welcome to StumSMP! New players have to battle. It's in the rules. Stumberr wrote them.", "Okay. You can stay.", "StumSMP has a rule about griefing. And a rule about that rule. Stumberr likes rules."],
    ["smper2", "gamer", "Xander", [["foxblaze", 62], ["serverpent", 62], ["coolhound", 62]], "I logged in for one minute. ONE minute. And there's already a battle?", "Logging off.", "Everyone on StumSMP met somewhere else first. MCC Island, BeagleSMP... That's how BAC works."],
  ]);
  MORE("kt_base", [[10, 3, "left", 2]], [
    ["grunt", "grunt", "", [["toxiwac", 36], ["lagcoon", 36], ["gasmasque", 37]], "Stop right there! This tower's off-limits!", "You didn't stop right there.", "I just guard this hallway. Nobody tells me anything."],
  ]);
  MORE("lab_main", [[11, 4, "down", 2], [12, 9, "left", 2]], [
    ["grunt", "grunt", "", [["lagbandit", 48], ["toxiwac", 48]], "Halt! Lab coats only past this point! ...You're not wearing a lab coat.", "I'm not wearing one either.", "This lab has a LOT of buttons. I'm not allowed to touch any of them."],
    ["grunt", "grunt", "", [["gasmasque", 48], ["kaboombox", 48], ["lagbandit", 49]], "Intruder! INTRUDER! Battle stations!", "Battle stations... failed.", "I've been yelling 'intruder' all day. My throat hurts."],
  ]);
  MORE("h2_floor2", [[3, 3, "right", 4]], [
    ["granny", "guest", "Cora", [["bellhopper", 26], ["tickling", 27]], "Excuse me! This is a quiet floor! ...Fine. A quiet battle.", "That was not quiet.", "The room down the hall laughs at its own jokes. All night long."],
  ]);
  MORE("lab_hangar", [[19, 3, "left", 3]], [
    ["grunt", "grunt", "", [["kaboombox", 47], ["lagcoon", 47], ["toxiwac", 48]], "Nobody touches the blimp! Boss's orders!", "Fine. Touch the blimp.", "The blimp's faster than the Harpy Express. Don't tell the conductor."],
  ]);
  MORE("gym1", [[2, 9, "right", 2]], [
    ["gamer", "gamer", "Kip", [["beaglet", 10], ["hellocat", 9]], "First gym? Everyone's first gym is Beaglez. It's tradition!", "Tradition says you win this one.", "Beaglez runs BeagleSMP too. A lot of BAC met there first."],
  ]);
  MORE("gym5", [[6, 7, "right", 3]], [
    ["kid", "kid", "Lou", [["idlewisp", 32], ["afkghast", 33]], "Allan's been AFK for an hour. I'm the gym now. Battle!", "Okay. I'm not the gym.", "Every BACemon in here learned AFK from Allan. He's a great teacher. When he's here."],
  ]);
  MORE("gym8", [[14, 9, "left", 2]], [
    ["pvper", "pvper", "Cal", [["serverpent", 51], ["leviafin", 51], ["datadrake", 52]], "All hail the king! ...Not you. Bryce. Battle!", "All hail... you, I guess.", "Bryce's dragons don't bow to anyone. Not even Bryce."],
  ]);
  // second wave
  MORE("route1", [[4, 1, "right", 3]], [
    ["kid2", "youngster", "Danny", [["coocall", 5], ["beaglet", 4]], "Mom said I can't leave Route 1 until I win a battle. Help me out here!", "...I'm going to be on Route 1 for a while.", "Coocalls hoot when somebody joins the call. Listen next time you're in the grass."],
  ]);
  MORE("beaglewoods", [[38, 4, "down", 2], [34, 2, "down", 4]], [
    ["kid", "bugcatcher", "Rudy", [["bufferpod", 9], ["bufferfly", 10]], "My Bufferfly finally finished loading! Wanna see?", "It's buffering again.", "Bufferpods turn into Bufferflys at level 10. Just in time for Vanilla Gorilla City."],
    ["woman", "picnicker", "Dee", [["beaglet", 9], ["staticat", 9], ["jokeslime", 9]], "I come to Beagle Woods every weekend. It's the only place my BACemon stop arguing.", "And now they're arguing again.", "Jokeslimes tell the worst jokes. My Beaglet laughs at every single one."],
  ]);
  MORE("route2", [[30, 1, "down", 3], [8, 18, "up", 3]], [
    ["hiker", "hiker", "Gil", [["stumpling", 11], ["stumpling", 11], ["snipsprout", 12]], "I hiked here all the way from Beagle Woods. My legs hurt. Battle anyway!", "My legs hurt even more now.", "If you see the big Illinois sign, you're going the right way."],
    ["girl", "picnicker", "Holly", [["hellocat", 12], ["coocall", 11]], "Hello! My Hellocat says hello too. Now battle!", "Goodbye! My Hellocat says goodbye too.", "Hellocats say hello to everybody. Even people who don't say hello back."],
  ]);
  MORE("factory1", [[16, 12, "left", 2]], [
    ["grunt", "grunt", "", [["staticat", 13], ["spoonless", 14]], "These conveyor belts are SO annoying. You know what else is annoying? You!", "The belts were more annoying.", "I rode the belts in a circle for twenty minutes yesterday. Nobody came to get me."],
  ]);
  MORE("mcc", [[24, 20, "left", 2], [1, 2, "down", 2]], [
    ["gamer", "gamer", "Ollie", [["octocall", 20], ["pingwing", 21]], "I came to MCC Island for Parkour Warrior. I stayed for the battles.", "I'm going back to parkour.", "There's a game where everyone fits through a hole in a wall. I can't fit through anything."],
    ["old", "fisher", "Walt", [["teaturtle", 20], ["lakelet", 21], ["octocall", 21]], "Fishing's slow today. Battling's never slow!", "That was fast.", "Teaturtles like warm water. Like tea. That's the whole joke."],
  ]);
  MORE("holewall", [[11, 2, "right", 4]], [
    ["gamer", "gamer", "Ruby", [["kitbox", 22], ["parkourat", 22], ["jokeslime", 21]], "Every wall has a hole. You just have to find it. Battle while you look!", "Found it. It was behind me.", "The walls move faster every round. Don't think. Just jump."],
  ]);
  MORE("home2", [[21, 8, "down", 2], [28, 15, "left", 2]], [
    ["man", "guest", "Howard", [["bombacon", 27], ["staticat", 26]], "Room service is taking forever. Want to battle while I wait?", "Still waiting for room service.", "The vending machine in the lobby only takes exact change. I have never had exact change."],
    ["woman", "tourist", "June", [["hootcall", 27], ["bellhopper", 27], ["bulbbrain", 26]], "I came for the waffle maker. Free breakfast is the whole reason I'm here.", "I'm going back for more waffles.", "Somebody said the meetup's here every year. I hope I'm here next year too."],
  ]);
  MORE("harpy_hollow", [[1, 5, "down", 2], [28, 20, "left", 2]], [
    ["snowkid", "kid", "Poppy", [["flurrball", 31], ["flurrball", 31]], "Two Flurrballs! One for throwing, one for battling!", "Both of them are melting.", "Don't throw a Flurrball at the conductor. He doesn't think it's funny. It's a little funny."],
    ["detective", "detective", "Noir", [["fakebagel", 32], ["idlewisp", 33]], "I'm undercover. Nobody can know I'm a detective. ...Why are you looking at me like that?", "My cover is blown.", "Fakebagels look exactly like real bagels. That's how they get you."],
  ]);
  MORE("route7", [[21, 6, "down", 2], [21, 31, "left", 3], [28, 25, "up", 3]], [
    ["farmer", "farmer", "Earl", [["mustampede", 38], ["stumpling", 37]], "Get off my lawn! ...It's a farm. Get off my farm! Battle!", "Fine. Stay on the farm.", "Mustampedes eat a whole field a day. I'm going to need a bigger field."],
    ["gardener", "farmer", "Fern", [["snipsprout", 37], ["beanbarber", 38], ["cocoadrop", 37]], "Shh. The garden can hear you. Battle quietly.", "That was not quiet. The garden heard.", "If you water a Snipsprout too much, it gives YOU a haircut."],
    ["hiker", "hiker", "Moe", [["cubit", 38], ["coltdust", 38], ["slimewall", 38]], "These rocks aren't from around here. Neither am I. Battle!", "The rocks win this time.", "Somebody dumped a whole SkyBlock island's worth of cobblestone out here."],
  ]);
  MORE("hersheypark", [[38, 5, "left", 3], [7, 21, "right", 3], [38, 11, "left", 4]], [
    ["kid", "kid", "Millie", [["dicelet", 35], ["cocoadrop", 35]], "I'm tall enough for every ride now! I measured! Battle!", "I'm still tall enough. That's what matters.", "The dice game lady says you need a natural 20 to win. I've rolled 400 times."],
    ["jogger", "coaster", "Rick", [["loopython", 36], ["hornut", 36], ["loopython", 36]], "Loop-de-loop! Loop-de-loop! Battle-de-battle!", "Loop-de-lost.", "Loopythons ride coasters for fun. They don't even need a seatbelt."],
    ["tourist", "tourist", "Gloria", [["pastrino", 36], ["mimesk", 37]], "I've been asking everyone if they're Ironman. Are YOU Ironman?", "Not Ironman. Very strong, though.", "I asked a guy in a red jacket. He said no. Then he said maybe. I'm counting it."],
  ]);
  MORE("beanstalk", [[10, 1, "left", 3]], [
    ["speedy", "speedrunner", "Dash", [["harpling", 40], ["hootcall", 40], ["freerunner", 40]], "Beanstalk climb any%! I skip the leaves. Don't ask how.", "I fell off. Run's over.", "The secret is to never look down. The other secret is to never look up either."],
  ]);
  MORE("skyblock", [[24, 24, "left", 2], [12, 11, "right", 3]], [
    ["builder", "builder", "Clay", [["cobblegen", 40], ["cubit", 40], ["giraffact", 41]], "I built this whole bridge one block at a time. Now battle me on it!", "My bridge is still standing. That's a win.", "Never mine the block you're standing on. Trust me."],
    ["girl", "picnicker", "Skye", [["harpling", 40], ["beanbarber", 40], ["hootcall", 41]], "A picnic on a floating island! The view is SO good. Battle!", "At least the view's still good.", "If you drop your sandwich up here, it's gone forever."],
  ]);
  MORE("wacroad", [[25, 21, "left", 3], [25, 12, "left", 3]], [
    ["ace2", "ace", "Joy", [["scrollimp", 53], ["mustampede", 53], ["foxblaze", 54]], "The Call is so close! But you'll have to get past me first.", "Okay. It's even closer for you now.", "Scrollimps hide in long messages. Nobody reads long messages. That's why it works."],
    ["pvper", "pvper", "Jett", [["coolhound", 54], ["saluton", 53], ["placeholdr", 54]], "PVPHQ ranked season starts soon. Gotta warm up on somebody!", "Warmed up. And lost.", "Salutons salute before every battle. Very polite. Very strong."],
  ]);
  MORE("wac_cave", [[24, 21, "left", 2], [9, 11, "left", 2]], [
    ["hiker", "hiker", "Ross", [["islandor", 55], ["rexcavator", 55]], "Rocks! Rocks everywhere! Rocks in my shoes! Battle!", "There are rocks in my socks now too.", "Islandors used to be Cobblegens. Before that, Cubits. Rocks grow up so fast."],
    ["scientist", "scientist", "Dr. Ada", [["datadrake", 55], ["disconnect", 55], ["gasmasque", 54]], "My research says you're about to lose. Let's test it!", "My research was wrong. Writing that down.", "Datadrakes turn into Mainframes at level 50. They don't go easy."],
  ]);
  MORE("stumsmp", [[19, 4, "down", 3], [8, 3, "down", 3], [1, 4, "down", 3]], [
    ["smper", "builder", "Mason", [["battlebox", 62], ["cubit", 61], ["cobblegen", 62]], "Careful! You're about to walk into my redstone. I mean my battle.", "My redstone still works. My team doesn't.", "On StumSMP you can build anything. I built a giant statue of my Battlebox. It's mostly cobblestone."],
    ["smper2", "gamer", "Robin", [["shadepup", 61], ["foxkit", 61], ["serverpent", 63]], "I've been on StumSMP since day one. Day one! Battle!", "Day one, and I still lost.", "Everyone met on a different server first. Now we're all here. That's BAC."],
    ["ace", "ace", "Sterling", [["coolhound", 62], ["datadrake", 62], ["battlebox", 63]], "So you're the Champion everyone keeps talking about. Prove it.", "Proven.", "Admins never sleep. I swear I saw one in the woods with a giant hammer."],
  ]);
  /* ================= 100%: what counts, the Trainer Card pages, and Prof. Mortimer's diploma ================= */
  // the rules live in data.js (DATA.completion), so the server's Completion leaderboard counts exactly the same things
  M.completion = function (G) { try { return DATA.completion(G || M.G); } catch (e) { return null; } };
  // the diploma: a certificate like the one in the old games
  M.keyItems.diploma = async function () {
    await M.push({
      update(I) { if (I.hit("a") || I.hit("b") || I.hit("start")) M.finish(this); },
      draw() {
        const ctx = M.ctx();
        M.rect(0, 0, 240, 160, "#3a2a18");
        M.rect(6, 6, 228, 148, "#c89a40"); M.rect(9, 9, 222, 142, "#f8eccc"); M.rect(12, 12, 216, 136, "#e8c870"); M.rect(14, 14, 212, 132, "#fff8e4");
        for (const [x, y] of [[14, 14], [218, 14], [14, 138], [218, 138]]) { M.rect(x, y, 8, 8, "#c89a40"); M.rect(x + 2, y + 2, 4, 4, "#fff8e4"); }
        M.ctext("BAC DIPLOMA", 120, 24, "#a04020");
        M.rect(40, 37, 160, 1, "#c89a40");
        const lines = ["This certifies that", M.G.name.toUpperCase(), "did literally everything in BACemon.", "Every badge, every BACemon, every disc,", "every quest. 100%.", "We're back and committed."];
        lines.forEach((ln, k) => M.ctext(ln, 120, 44 + k * 13, k === 1 ? "#a04020" : "#403020"));
        // the seal
        ctx.fillStyle = "#c83030"; ctx.beginPath(); ctx.arc(198, 131, 12, 0, 7); ctx.fill();
        ctx.fillStyle = "#e85050"; ctx.beginPath(); ctx.arc(198, 131, 8, 0, 7); ctx.fill();
        M.ctext("100", 198, 127, "#fff8e4");
        M.text("Prof. Mortimer", 28, 124, "#403020"); M.rect(28, 136, 70, 1, "#806850");
      },
    });
  };
  {
    const mo = MAPS.lab.npcs.find(n => n.id === "mort"), before = mo.talk;
    mo.talk = async n => {
      const c = M.completion();
      if (!M.flag("champion") || !c) return before(n);
      if (c.pct >= 100 && !M.has("diploma")) {
        await say("{p}. Your Trainer Card. Can I see it? ...Is that... 100 percent?", "Mortimer");
        await say("Every badge. Every BACemon. Every disc. Every quest. You even beat Stumberr. Nobody beats Stumberr.", "Mortimer");
        M.vo && M.vo("hooray", { cool: 10 });
        await say("I've been saving this for a long time. I wasn't sure I'd ever get to give it to anyone.", "Mortimer");
        await S.give("diploma");
        await say("It's official. You did literally everything. That's the most monumental thing I've ever seen. Thank you for keeping the call alive, {p}.", "Mortimer");
        return;
      }
      await before(n);
      // a Nuzlocke or Soul Link run has its own 100% (mon/nuzlocke.js)
      const nz = M.G.nuz, run = nz && M.nuzCard ? M.nuzCard() : null, kind = nz && nz.mode === "soul" ? "Soul Link" : "Nuzlocke";
      if (run && M.nuzOn && M.nuzOn()) { await say("How's the " + kind + " going? Your Trainer Card says the run is " + M.nuzRunPct() + "% done. Everything but the BACedex counts. Be careful out there.", "Mortimer"); return; }
      if (run && nz.won && !nz.mortSaid) { nz.mortSaid = 1; await say("Hold on. A whole " + kind + " run, all the way to 100%? That's monumental, {p}. I'm putting your Trainer Card on the fridge.", "Mortimer"); }
      if (c.pct < 100 && M.flag("pgMort")) await say("Your Trainer Card says you're " + c.pct + "% done. Fill every row and come show me. I'll make it official.", "Mortimer");
    };
  }
  /* ================= the Callback: rematch trainers you've already beaten (like the old VS Seeker) ================= */
  const CB_LV = [10, 15, 22, 28, 33, 39, 44, 50, 55];   // how strong rematch teams get, by badges (Champions: 63), a bit under the next Gym Leader
  const CB_HI = ["You called? I've been training since last time. Rematch!", "Perfect timing! My team got way stronger. Let's go again!", "I was hoping you'd call back! Rematch!",
    "Round two! I've been practicing every single day.", "You picked up! Wait, no. I picked up. Whatever. Battle!", "I knew you'd call. Let's see who's improved more!"];
  M.rematchOf = function (tr) {
    const G = M.G, cap = G.flags.champion ? 63 : CB_LV[Math.min(8, (G.badges || []).length)];
    const top = Math.max(...tr.team.map(t => t[1])), up = Math.max(2, cap - top);
    const grow = (sp, lv) => { for (let k = 0; k < 3; k++) { const e = (DATA.SPECIES[sp].evo || []).find(v => v.lv && lv >= v.lv); if (!e) break; sp = e.to; } return sp; };
    const team = tr.team.map(([sp, lv]) => { const nl = Math.min(100, lv + up); return [grow(sp, nl), nl]; });
    const h = [...tr.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    return Object.assign({}, tr, { id: tr.id + "_cb", team, money: Math.round((tr.money || 0) / top * (top + up)), intro: CB_HI[h % CB_HI.length] });
  };
  M.keyItems.callback = async function () {
    const m = M.curMap(), G = M.G;
    M.queue(async () => {
      if (/^gym|^e4_|^champ|^pv_|^thecall/.test(m.id)) { await say("Nobody here picks up callbacks. They're busy."); return; }
      const left = 100 - ((G.steps || 0) - (G.cbAt === undefined ? -1000 : G.cbAt));
      if (left > 0) { await say("The Callback is still charging. Walk " + left + " more step" + (left === 1 ? "" : "s") + "."); return; }
      G.cbAt = G.steps || 0;
      M.sfx && M.sfx("pc");
      await say("{p} used the Callback! Ring ring...");
      const near = m.npcs.filter(n => n.trainer && !n.hidden && M.flag("tr:" + n.trainer.id) && !/^(grunt|admin|boss|leader|elite|champion|rival|owner)$/.test(n.trainer.cls) && Math.abs(n.x - M.P.x) <= 7 && Math.abs(n.y - M.P.y) <= 5);
      if (!near.length) { await say("...Nobody picked up. Try somewhere with trainers you've already beaten."); return; }
      G.ready = {}; G.readyMap = m.id;
      for (const n of near) { G.ready[n.trainer.id] = 1; n.emote = "!"; n.emoteT = 60; }
      M.sfx && M.sfx("spot"); await M.wait(40);
      await say(near.length === 1 ? "Somebody picked up! They want a rematch!" : near.length + " trainers picked up! They all want rematches!");
    });
    return "close";
  };
  MAPS.mcc_center.npcs.push({ id: "cb_rep", x: 1, y: 5, look: { style: "short", hair: "#3a2a1a", shirt: "#e8a838", pants: "#3a3a48", acc: "headset" }, dir: "right", name: "Callback Rep", talk: async () => {
    if (M.has("callback")) { await say("The Callback needs 100 steps to recharge after every call. Walk around. Talk to people. Touch some grass.", "Callback Rep"); return; }
    if (!(M.G.badges || []).includes(2)) { await say("I give Callbacks to trainers with the Crown Badge. Rules are rules. I didn't make them. Blocks did.", "Callback Rep"); return; }
    await say("The Crown Badge! You're legit. Here, take a Callback.", "Callback Rep");
    await S.give("callback");
    await say("Use it near trainers you've already beaten. Anyone who wants a rematch will pick up. They'll be stronger, though. Everybody's training these days.", "Callback Rep");
    await say("It needs 100 steps to recharge after each call. You can register it to SELECT, too.", "Callback Rep");
  } });
  /* ================= toasts: new quests, finished quests, Aide rewards, Trainer Card progress ================= */
  // compares a snapshot every half second; a new save file just sets the starting point, so loading never toasts
  {
    let snap = null, snapFor = null;
    const ROWS = ["Gym badges", "Champion", "BACedex", "Move discs", "Side quests", "Post-game"];
    const take = () => {
      const c = M.completion(); if (!c) return null;
      const q = {}; for (const x of M.QUESTS) q[x.id] = x.done() ? 2 : x.start() ? 1 : 0;
      const caught = Object.keys(M.G.dex.caught || {}).length;
      const mile = (MILES.find(([n]) => caught >= n && !M.flag("mile" + n)) || [0])[0];
      const cb = M.has("callback") && (M.G.steps || 0) - (M.G.cbAt === undefined ? -1000 : M.G.cbAt) >= 100;
      return { c, q, mile, cb };
    };
    const check = () => {
      if (!M.G || !M.G.name || !M.overworld || M.scene === M.titleScene) { snap = null; snapFor = null; return; }
      let s; try { s = take(); } catch (e) { return; } if (!s) return;
      if (!snap || snapFor !== M.G) { snap = s; snapFor = M.G; return; }
      const pct = " (" + s.c.pct + "% complete)";
      // a Nuzlocke or Soul Link run: badges, the Champion and the post-game count for the run's own 100% (mon/nuzlocke.js)
      const run = M.nuzOn && M.nuzOn() && M.nuzCard ? M.nuzCard() : null, rpct = run ? " (" + (M.G.nuz.mode === "soul" ? "Soul Link " : "Nuzlocke ") + M.nuzRunPct() + "%)" : pct;
      for (const x of M.QUESTS) {
        const a = snap.q[x.id], b = s.q[x.id];
        if (b === 2 && a !== 2) { const r = run && !DATA.COMPLETE.runSkip.quests.includes(x.id) ? run.rows[3] : s.c.rows[4]; M.toast("Quest complete: " + x.name + "! Side quests " + Math.min(r[1], r[2]) + "/" + r[2], { col: "#8a5a10" }); }
        else if (b === 1 && a === 0) M.toast("New quest: " + x.name + ". Check QUESTS on the menu.", { col: "#2a4a8a" });
      }
      s.c.rows.forEach((r, k) => {
        if (k === 4 || k === 5 || r[1] <= snap.c.rows[k][1]) return;   // quests have their own toast, the post-game is listed one by one below
        const nextGym = k === 0 && r[1] < 8 ? ". " + M.storyGoal()[0] + "." : "";
        // a run's own page has its own disc count (DATA.runCard: a few discs need catches)
        const p = k === 2 ? pct : rpct, rr = run && k === 3 ? run.rows[2] : r;
        M.toast((rr[2] === 1 ? ROWS[k] + ": done!" + p : ROWS[k] + " " + Math.min(rr[1], rr[2]) + "/" + rr[2] + p) + nextGym);
      });
      s.c.post.forEach((r, k) => { if (r[1] > snap.c.post[k][1]) M.toast(r[0] + (r[2] === 1 ? ": done!" : " " + Math.min(r[1], r[2]) + "/" + r[2]) + rpct); });
      if (s.c.pct >= 100 && snap.c.pct < 100) M.toast("100% complete! Show Prof. Mortimer your Trainer Card.", { col: "#a07010", life: 260 });
      if (s.mile && s.mile !== snap.mile) M.toast("You've caught " + s.mile + " kinds of BACemon! Mortimer's Aide has a reward for you in Lobby Town.", { col: "#2a4a8a", life: 220 });
      if (s.cb && !snap.cb) M.toast("The Callback is charged. Trainers you've beaten might want a rematch!", { col: "#2a4a8a", sfx: null });
      snap = s;
    };
    if (typeof document !== "undefined" && document.body) setInterval(check, 500);   // only in the real game (not the test tools)
  }

  /* ---------- the Old Call (mon/oldcall.js) builds with these ---------- */
  M.SX = { say, LOOK, VOID, wall, floor, counter, center, mart, house, healAt, badge, FLY, REGION, ROADS, MILES, REMATCH, MORE, PAY, CENTERS };

  /* ================= the starter picture: see each one before you pick ================= */
  (M.huds = M.huds || []).push(() => {
    if (!M.showMon) return;
    const id = M.showMon, s = DATA.SPECIES[id];
    M.box(80, 6, 80, 96, { fill: "#f8f8f0" });
    M.ctx().drawImage(M.monC(id), 88, 12);
    M.ctext(s.name, 120, 78);
    s.types.forEach((t, j) => M.typeBadge(t, 120 - s.types.length * 17 + j * 34, 89));
  });
})();
