/* ==========================================================================
   shared/stampdata.js  |  THE BAC STAMP BOOK: every stamp, its look, and what earns it
   --------------------------------------------------------------------------
   Used by every BAC page (shared/stamps.js draws the book) AND by the server (server/src/stamps.js
   works out who has earned what from what each game already records). The two copies,
   shared/stampdata.js and server/src/stampdata.js, must be IDENTICAL.

   Stamps are just for show: they never change anything inside a game. A few unlock a cosmetic
   in a DIFFERENT game (x = what it unlocks), which is the only way the games touch each other.
   Order matters: stamps are shown in this order, and ids are saved on the server, so only ever
   ADD stamps (never rename or remove one).

   t(f, n) = has the player earned it? f = facts the server gathered (see FACTS below), n = how many
   other stamps they have. Every stamp is shown in the book from the start: there are no secret stamps.
   ========================================================================== */
(function (root, f) { const D = f(); if (typeof module === "object" && module.exports) module.exports = D; else root.BAC_STAMPS = D; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const VERSION = 2;   // 2: more stamps (75), cross unlocks can be several per stamp

  /* ---------- the pages of the book ---------- */
  const PAGES = [
    { id: "bac", n: "BAC", e: "📮", col: "#3533cd", paper: "#f6f0dc" },
    { id: "ktca", n: "Keep the Call Alive", e: "📞", col: "#2a4bd7", paper: "#eef1fb", href: "call.html" },
    { id: "poly", n: "BACopoly", e: "🎲", col: "#7b3fb8", paper: "#f4eefb", href: "bacopoly.html" },
    { id: "life", n: "BACLife", e: "🌱", col: "#1e8a4c", paper: "#edf8f0", href: "life.html" },
    { id: "mon", n: "BACemon", e: "🎒", col: "#b07a10", paper: "#fbf5e2", href: "bacemon.html" },
  ];

  /* ---------- the daily golden bagel hunt: one bagel a day hides in each game ---------- */
  const BAGEL_GAMES = [
    { id: "ktca", n: "Keep the Call Alive", how: "Click a golden bagel when one floats by. The day’s first one has a stamp on it." },
    { id: "poly", n: "BACopoly", how: "Grab a golden bagel off the board in any game (bagels on)." },
    { id: "life", n: "BACLife", how: "Keep aging up: a golden bagel rolls in during one of your years." },
    { id: "mon", n: "BACemon", how: "It sparkles somewhere in a town you’ve been to. The Bagel Detector knows where." },
  ];

  /* ---------- what stamps unlock in OTHER games (cosmetics only; the key is what the games check) ----------
     stamp = the stamp that unlocks it, game = where it shows up. Only ever ADD to this list. */
  const CROSS = {
    dice: { stamp: "m_badge", game: "poly", n: "BACemon dice", d: "A dice skin in BACopoly’s shop", e: "🎲" },
    buddy: { stamp: "m_badge", game: "ktca", n: "Call Buddy", d: "A BACemon that hangs out next to your call in Keep the Call Alive (tap it to switch)", e: "🐾" },
    sticker: { stamp: "p_win", game: "mon", n: "Winner sticker", d: "A sticker on your BACemon Trainer Card", e: "⭐" },
    headset: { stamp: "k_boss", game: "life", n: "Call Keeper headset", d: "A headset next to your name in BACLife", e: "🎧" },
    ring: { stamp: "bac_bday", game: "poly", n: "Bagel Day ring", d: "A golden ring around your piece in BACopoly", e: "🥯" },
    sticker_bagel: { stamp: "bac_bday", game: "mon", n: "Golden bagel sticker", d: "A sticker on your BACemon Trainer Card", e: "🥯" },
    title_champ: { stamp: "m_champ", game: "poly", n: "“BACemon Champion” title", d: "A title under your name in BACopoly", e: "🏆" },
    title_boss: { stamp: "k_boss50", game: "poly", n: "“Boss Hunter” title", d: "A title under your name in BACopoly", e: "⚔️" },
    sticker_call: { stamp: "k_ach100", game: "mon", n: "Call sticker", d: "A sticker on your BACemon Trainer Card", e: "📞" },
    heygold: { stamp: "bac_b7", game: "ktca", n: "Golden Hey, look! button", d: "Your Hey, look! button turns gold in Keep the Call Alive", e: "✨" },
    // BACopoly 2.0: lots more of BACopoly's cosmetics come from stamps in the other games
    dice_leg: { stamp: "k_leg", game: "poly", n: "Legacy dice", d: "A dice skin in BACopoly’s shop", e: "🎲" },
    dice_foil: { stamp: "k_foil", game: "poly", n: "Foil Card dice", d: "A dice skin in BACopoly’s shop", e: "🎲" },
    dice_pixel: { stamp: "k_arcade", game: "poly", n: "Arcade Pixel dice", d: "A dice skin in BACopoly’s shop", e: "🎲" },
    dice_bil: { stamp: "k_bil", game: "poly", n: "Billionaire dice", d: "A dice skin in BACopoly’s shop", e: "🎲" },
    dice_gold: { stamp: "m_gold", game: "poly", n: "Golden BACemon dice", d: "A dice skin in BACopoly’s shop", e: "🎲" },
    dice_100: { stamp: "l_lives10", game: "poly", n: "Many Lives dice", d: "A dice skin in BACopoly’s shop", e: "🎲" },
    ring_boss: { stamp: "k_boss", game: "poly", n: "Boss Aura ring", d: "A ring around your piece in BACopoly", e: "⭕" },
    ring_100: { stamp: "l_100", game: "poly", n: "Century ring", d: "A ring around your piece in BACopoly", e: "⭕" },
    ring_gold: { stamp: "m_gold3", game: "poly", n: "Golden BACemon ring", d: "A ring around your piece in BACopoly", e: "⭕" },
    ring_badge: { stamp: "m_badge8", game: "poly", n: "Badge Case ring", d: "A ring around your piece in BACopoly", e: "⭕" },
    ring_card: { stamp: "k_card", game: "poly", n: "Card Shark ring", d: "A ring around your piece in BACopoly", e: "⭕" },
    ring_stamp: { stamp: "bac_s10", game: "poly", n: "Stamp Collector ring", d: "A ring around your piece in BACopoly", e: "⭕" },
    title_keeper: { stamp: "k_hello", game: "poly", n: "“Call Keeper” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_ach: { stamp: "k_ach100", game: "poly", n: "“Overachiever” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_bil: { stamp: "k_bil", game: "poly", n: "“Billionaire” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_fame: { stamp: "l_fame", game: "poly", n: "“BAC Famous” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_soul: { stamp: "l_lives25", game: "poly", n: "“Old Soul” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_dex: { stamp: "m_dex50", game: "poly", n: "“Researcher” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_all: { stamp: "bac_all", game: "poly", n: "“Completionist” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_royal: { stamp: "bac_b100", game: "poly", n: "“Bagel Royalty” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_arcade: { stamp: "k_arcade10", game: "poly", n: "“Arcade Master” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_gold: { stamp: "m_gold", game: "poly", n: "“Golden Trainer” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_nuz: { stamp: "m_nuz", game: "poly", n: "“Nuzlocker” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_hard: { stamp: "m_nuzhard", game: "poly", n: "“Hardcore” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_slink: { stamp: "m_soul", game: "poly", n: "“Soul Bound” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_nuz100: { stamp: "m_nuz100", game: "poly", n: "“Nuzlocke Legend” title", d: "A title under your name in BACopoly", e: "🏷️" },
    title_soul100: { stamp: "m_soul100", game: "poly", n: "“Unbreakable” title", d: "A title under your name in BACopoly", e: "🏷️" },
    trail_bagel: { stamp: "bac_b25", game: "poly", n: "Bagel Crumbs trail", d: "A trail behind your piece in BACopoly", e: "✨" },
    trail_pixel: { stamp: "m_hello", game: "poly", n: "Pixel Dust trail", d: "A trail behind your piece in BACopoly", e: "✨" },
    trail_fly: { stamp: "bac_friend5", game: "poly", n: "Butterflies trail", d: "A trail behind your piece in BACopoly", e: "✨" },
    trail_cards: { stamp: "k_card", game: "poly", n: "BAC Cards trail", d: "A trail behind your piece in BACopoly", e: "✨" },
    fx_fire: { stamp: "l_rich", game: "poly", n: "Fireworks win effect", d: "A burst for your big moments in BACopoly", e: "🎆" },
    fx_cards: { stamp: "k_legend", game: "poly", n: "Card Burst win effect", d: "A burst for your big moments in BACopoly", e: "🎆" },
    fx_pixel: { stamp: "m_badge4", game: "poly", n: "Pixel Burst win effect", d: "A burst for your big moments in BACopoly", e: "🎆" },
    fx_stamps: { stamp: "bac_s25", game: "poly", n: "Stamp Storm win effect", d: "A burst for your big moments in BACopoly", e: "🎆" },
    board_pixel: { stamp: "m_dex25", game: "poly", n: "BACemon Pixel board", d: "A board theme in BACopoly", e: "🖼️" },
    board_gold: { stamp: "bac_s40", game: "poly", n: "Golden board", d: "A board theme in BACopoly", e: "🖼️" },
    board_island: { stamp: "bac_tour", game: "poly", n: "Island Party board", d: "A board theme in BACopoly", e: "🖼️" },
    board_life: { stamp: "l_hello", game: "poly", n: "BACLife board", d: "A board theme in BACopoly", e: "🖼️" },
  };
  // the Stamp Book's own cover: gold at 25 stamps, holographic when the book is full
  const COVERS = [{ id: "holo", stamp: "bac_all", n: "Holographic cover" }, { id: "gold", stamp: "bac_s25", n: "Gold cover" }];
  const unlocksOf = id => Object.keys(CROSS).filter(k => CROSS[k].stamp === id);

  /* ---------- pixel icons: 16 x 16, rows split by "/", "#" = ink, "+" = light ink ---------- */
  const ICONS = {
    baby: "//.......##/......#.##/....########/...#++++++++#/..#++++++++++#/..#++##++##++#/..#++++++++++#/..#+#++++++#+#/..#++++##++++#/...#++++++++#/....########///",
    bac: "//.++++++++++++++//.###...##...###/.#..#.#..#.#/.#..#.#..#.#/.###..####.#/.#..#.#..#.#/.#..#.#..#.#/.###..#..#..###///.++++++++++++++//",
    badge: "//.....######/....#++++++#/...#++####++#/..#++#++++#++#/..#+#++##++#+#/..#+#+####+#+#/..#+#++##++#+#/..#++#++++#++#/...#++####++#/....#++++++#/.....######///",
    badges8: "///################/#++++++++++++++#/#+##+##+##+##++#/#+##+##+##+##++#/#++++++++++++++#/#+##+##+##+##++#/#+##+##+##+##++#/#++++++++++++++#/################////",
    bag: "//......####/.......##/......#..#/.....######/....#++++++#/...#+++##+++#/..#+++#++++++#/..#++++##++++#/..#++++++#+++#/..#+++###++++#/...#++++++++#/....########//",
    bagel: "//....#######/..##+++++++##/.#++#+++++#++#/#+++++++++++++#/#++++++###+++#+/#+++++#...#+++#/#+#+++#...#+++#/#++++++###++#+#/#+++++++++++++#/.#++++#++++++#/..##+++++++##/....#######//",
    bagel4: "//.#####...#####/#+++++#.#+++++#/#++.++#.#++.++#/#+++++#.#+++++#/.#####...#####///.#####...#####/#+++++#.#+++++#/#++.++#.#++.++#/#+++++#.#+++++#/.#####...#####//",
    bolt: "/.......######/......#+++++#/.....#+++++#/....#+++++#/...#+++++######/..#++++++++++#/.######+++++#/......#++++#/.....#++++#/....#+++#/....#++#/....#+#/....##//",
    book: "///..############/..#++++#+++++#/..#+##+#+###+#/..#++++#+++++#/..#+##+#+###+#/..#++++#+++++#/..#+##+#+###+#/..#++++#+++++#/..############////",
    cake: "//.......#/......#+#/.......#/.......#/.......#/...##########/..#++++++++++#/..#+#+#+#+#++#/..############/..#++++++++++#/..#++++++++++#/..############//",
    cards: "//.#######/.#+++++#/.#+++#########/.#+++#.......#/.#+++#.##.##.#/.#+++#.#####.#/.#+++#.#####.#/.#+++#..###..#/.#####...#...#/.....#.......#/.....#.......#/.....#########//",
    coins: "//.....######/....#++++++#/....#++##++#/.....######/....#++++++#/.....######/....#++++++#/.....######/....#++++++#/.....######/....#++++++#/.....######//",
    crown: "///..#....#....#/.#+#..#+#..#+#/.#+#..#+#..#+#/.#++#.#+#.#++#/.#+++#+++#+++#/.#+++++++++++#/.#+#+++#+++#+#/.#+++++++++++#/.#############////",
    die: "//..###########/.#+++++++++++#/.#+##+++++##+#/.#+##+++++##+#/.#+++++++++++#/.#+++++##++++#/.#+++++##++++#/.#+++++++++++#/.#+##+++++##+#/.#+##+++++##+#/.#+++++++++++#/..###########//",
    flame: "/.....#/....#+#/....#+#/...#++#...#/...#+++#.#+#/..#++++##++#/..#+++++++++#/.#+++++#+++++#/.#++++#.#++++#/.#+++#...#+++#/.#+++#...#+++#/..#+++#.#+++#/...#########//",
    friends: "///..##.##/.#++#++#/.#+++++#.##.##/.#+++++##++#++#/..#+++##++++++#/...#+#.#++++++#/....#...#++++#/.........#++#/..........##////",
    gem: "//....########/...#++#++#++#/..#++#++++#++#/.##############/..#++#++++#++#/...#++#++#++#/....#++#+#++#/.....#++#++#/......#+#+#/.......###/........#///",
    gift: "//....##...##/...#++#.#++#/...#+++#+++#/....##+#+##/.#############/.#+++++#+++++#/.#############/..#++++#++++#/..#++++#++++#/..#++++#++++#/..#++++#++++#/..###########//",
    hall: "/.......#/......###/....#######/.....#####/..#..##.##..#/.#+#.......#+#/#++#.......#++#/#+#.........#+#/#++#.......#++#/.#+#.......#+#/..#++#...#++#/...###...###/.....#####//",
    headset: "//.....######/...##++++++##/..#++######++#/.#+##......##+#/.#+#........#+#/.#+#........#+#/###..........###/#++#........#++#/#++#........#++#/#++#........#++#/###..........###///",
    hourglass: "//..############/...#++++++++#/...#++++++++#/....#++++++#/.....#++++#/......#++#/......#..#/.....#....#/....#..++..#/...#..++++..#/...#++++++++#/..############//",
    house: "//.......##/......#++#/.....#++++#/....#++++++#/...#++++++++#/..############/...#++++++++#/...#+##++##+#/...#+##++##+#/...#++++##++#/...#++++##++#/...##########//",
    hundred: "//.++++++++++++++//...#..##...##/..##.#..#.#..#/...#.#..#.#..#/...#.#..#.#..#/...#.#..#.#..#/...#.#..#.#..#/...#..##...##///.++++++++++++++//",
    jar: "/....########/....#++++++#/....########/...#........#/..#..........#/..#.###..###.#/..#.#+#..#+#.#/..#.###..###.#/..#....###...#/..#....#+#...#/..#....###...#/..#..........#/...##########//",
    joy: "////...##########/..#++++++++++#/.#+++#++++#+++#/.#++###++#+#++#/.#+++#++++#+++#/.#++++++++++++#/.#+++######+++#/..###......###////",
    lvl: "/..############/..#++++++++++#/..#+++#++###+#/..#++##++#+#+#/..#+++#++#+#+#/..#+++#++#+#+#/..#++###+###+#/..#++++++++++#/...#++++++++#/...#+######+#/....#++++++#/.....#++++#/......#++#/.......##/",
    mag: "//....#####/...#+++++#/..#++...++#/..#+.....+#/..#+.....+#/..#++...++#/...#+++++#/....######/.........###/..........###/...........###/............##//",
    medal: "//...##......##/...#+#....#+#/....#+#..#+#/.....#+##+#/......####/.....#++++#/....#++##++#/....#+#++#+#/....#++##++#/.....#++++#/......####///",
    mega: "///...........##/.........##+#/.......##+++#/...####+++++#/...#++#+++++#/...#++#+++++#/...####+++++#/....#..##+++#/....#....##+#/....##.....##///",
    news: "///.#############/.#+++++++++++#/.#+#########+#/.#+++++++++++#/.#+####+####+#/.#+####++++++#/.#+####+####+#/.#+####++++++#/.#+++++++####+#/.#############///",
    phone: "/.###/#+++#/#+++#/#++#/.#+#/.#+#/..#+#/...#+#/....#+#....###/.....#+#..#+++#/......#+##++++#/.......#+++++#/........#####//",
    plane: "/.......##/......#++#/......#++#/......#++#/.....#++++#/...##++++++##/.##++++++++++##/#++++++##++++++#/.######++######/......#++#/......#++#/.....##++##/....#++++++#/....###++###/",
    ribbon: "//.....######/....#++++++#/...#++####++#/...#+#++++#+#/...#+#++++#+#/...#++####++#/....#++++++#/.....######/.....#+##+#/....#++#.#++#/....#+#...#+#/....##.....##//",
    scroll: "///..############/.#+#++++++++#+#/.#+#+######+#+#/.#+#++++++++#+#/.#+#+#####++#+#/.#+#++++++++#+#/..############/.......#+#/......#+.+#////",
    shield: "/..############/..#++++++++++#/..#+########+#/..#+#++++++#+#/..#+#++##++#+#/..#+#++##++#+#/..#+#++++++#+#/...#+#++++#+#/...#+##++##+#/....#+#++#+#/.....#+##+#/......#++#/.......##//",
    spark: "/.......#.....#/.......#....###/.......#.....#/......#+#/.....#+++#/....#+++++#/..##+++++++##/..##+++++++##/....#+++++#/.....#+++#/......#+#/..#....#/.###...#/..#....#/",
    sparkle2: "///.......##/......#++#/......#++#/....##++++##/...#++++++++#/...#++++++++#/....##++++##/......#++#/......#++#/.......##///",
    sprout: "//..###......###/.#+++#....#+++#/.#++++#..#++++#/..#+++#..#+++#/...###.##.###/.......##/.......##/.......##/.....######/....#++++++#/.....######///",
    stamp: "///......####/.....#++++#/.....#++++#/......#++#/......#++#/......#++#/...##########/..#++++++++++#/..############/..#+#+#+#+#+#///",
    star: "//.......##/.......##/.......##/......#++#/.#####++++#####/..##++++++++##/....#++++++#/.....#++++#/.....#++++#/....#++##++#/....###..###/....#......#//",
    swords: "##............##/#+#..........#+#/.#+#........#+#/..#+#......#+#/...#+#....#+#/....#+#..#+#/.....#+##+#/......#++#/......#++#/.....#+##+#/..#.#+#..#+#.#/..##+#....#+##/...##......##/..#+##....##+#/.#+#.#....#.#+#/.##..........##",
    trophy: "/...##########/.#.#++++++++#.#/#+##++++++++##+#/#+.#++++++++#.+#/.#+#++++++++#+#/..##++++++++##/....#++++++#/.....#++++#/......#++#/......#++#/....########/....#++++++#/....########//",
    visitor: "/..#..........#/.#+#........#+#/.#++#......#++#/..#+########+#/..#++++++++++#/.#++++++++++++#/.#++##++++##++#/.#++#.++++#.++#/.#++##++++##++#/.#+++++##+++++#/..#++++++++++#/...#++#..#++#/...###....###//",
    vs: "///...#..#..###/...#..#.#/...#..#.#/...#..#..##/...#..#....#/....##.....#/....##..###///...++++++++++///",
    week: "//...#.......#/..############/..#++++++++++#/..############/..#..........#/..#...###....#/..#.....#....#/..#....#.....#/..#....#.....#/..#....#.....#/..#..........#/..############//",
    clock: "/....########/...###++++###/..##++..#.++##/.##+....#...+##/.##+....#...+##/.#+.....#....+#/.#+....##....+#/.#+#...###..#+#/.#+......###.+#/.##+........+##/.##+........+##/..##++..#.++##/...###++++###/....########",
    rocket: ".......##/......####/......####/.....######/.....##..##/.....#+..+#/.....##..##/.....######/.....######/....########/...##.####.##/..##..####..##/..#...#..#...#/......+..+/.....++..++/......+..+",
    legend: "/...##########/...#++++++++#/...#+..##..+#/...#+.####.+#/...#+######+#/...#+.####.+#/...#+..##..+#/...#+......+#/...#+.####.+#/...#+......+#/...#++++++++#/...##########/#.............#/.#...........#",
    inf: "////..###......###/.#+++#....#+++#/#+...+#..#+...+#/#+....+##+....+#/#+....+##+....+#/#+...+#..#+...+#/.#+++#....#+++#/..###......###",
    wifi: "/.......##/...##########/.####......####/###..........###/#....######....#/...####..####/..##........##/......####/.....######/.....#....#//.......##/.......##//",
  };

  /* ---------- the stamps ----------
     sh = shape (see shared/stamps.js), ink = colour, ic = icon, r = 1 gold foil / 2 holographic, hide = ??? until earned.
     FACTS (worked out by the server):
       k: Keep the Call Alive  { save, tot (all-time commitment), leg, ach, boss, cards (different BAC Cards), arcade (scores set), gift (sent one),
                                 play (seconds of active play), legcard (owns a Legendary card), foil (owns a foil card) }
       p: BACopoly             { seen, games, wins, online, owins, tim, level, nach }
       l: BACLife              { seen, lives, age, worth, fol, nach }
       m: BACemon              { seen, save, badges, dex, golden, champ, pct, pvp,
                                 Nuzlocke runs (any kind, Soul Links too): nuz (runs with 8 badges), nuzChamp, nuzClean (8 badges, nobody lost), nuzHard,
                                 nuz100 (a run at 100%), soul (Soul Links with 8 badges), soulChamp, soul100 (a Soul Link won) }
       b: golden bagels        { total, full (days with all four), best (longest streak of those days), g: { ktca, poly, life, mon } }
       x: everything else      { friends, news, bb (linked a BetterBAC install), claim: { id: 1 } }   (claim = the stamps the page itself reports) */
  const S = (id, g, n, d, sh, ink, ic, t, o) => Object.assign({ id, g, n, d, sh, ink, ic, t }, o || {});
  const GOLD = "#b8860b", HOLO = "#7b3fb8";
  const LIST = [
    // --- BAC: the whole site ---
    S("bac_hello", "bac", "Welcome In!", "Open your Stamp Book.", "round", "#3533cd", "bac", f => !!f.x.claim.bac_hello),
    S("bac_year1", "bac", "One Year in the Call", "Open a BAC game during New Year's week 2027, when the call turned one.", "star", HOLO, "star", f => !!f.x.claim.bac_year1, { r: 2, event: 1 }),   // (an event stamp: not needed for the all-stamps one)
    S("bac_betterbac", "bac", "BetterBAC", "Link your BAC account in BetterBAC, the BAC plugin for Discord.", "round", "#5865f2", "headset", f => !!f.x.bb, { extra: 1 }),   // (extra: not needed for the all-stamps one, since it needs Discord on a computer)
    S("bac_tour", "bac", "World Tour", "Open all four BAC games while logged in.", "ticket", "#138a8a", "plane", f => !!(f.k.save && f.p.seen && f.l.seen && f.m.seen)),
    S("bac_friend", "bac", "Friend Request", "Become friends with someone.", "heart", "#c0307a", "friends", f => f.x.friends >= 1),
    S("bac_friend5", "bac", "Social Butterfly", "Have five friends.", "scallop", "#e0559a", "friends", f => f.x.friends >= 5),
    S("bac_news", "bac", "Front Page", "Make it into BAC News.", "post", "#24356b", "news", f => !!f.x.news),
    S("bac_b1", "bac", "First Bite", "Find a daily golden bagel.", "round", "#d9731a", "bagel", f => f.b.total >= 1),
    S("bac_bday", "bac", "Bagel Day", "Find all four golden bagels in one day.", "burst", GOLD, "bagel4", f => f.b.full >= 1, { r: 1 }),
    S("bac_b3", "bac", "On a Roll", "Have a Bagel Day three days in a row.", "flag", "#c0392b", "flame", f => f.b.best >= 3),
    S("bac_b7", "bac", "Bagel Week", "Have a Bagel Day seven days in a row.", "octagon", GOLD, "week", f => f.b.best >= 7, { r: 1 }),
    S("bac_b25", "bac", "Bagel Hoarder", "Find 25 golden bagels.", "hex", "#8a5a2b", "jar", f => f.b.total >= 25),
    S("bac_b100", "bac", "Bagel Royalty", "Find 100 golden bagels.", "star", HOLO, "crown", f => f.b.total >= 100, { r: 2 }),
    S("bac_s10", "bac", "Collector", "Collect 10 stamps.", "post", "#1e8a4c", "stamp", (f, n) => n >= 10),
    S("bac_s25", "bac", "Stamp Fan", "Collect 25 stamps.", "oval", "#7b3fb8", "medal", (f, n) => n >= 25),
    S("bac_s40", "bac", "Stamp Master", "Collect 40 stamps.", "shield", GOLD, "trophy", (f, n) => n >= 40, { r: 1 }),
    S("bac_s60", "bac", "Stamp Legend", "Collect 60 stamps.", "arch", HOLO, "stamp", (f, n) => n >= 60, { r: 2 }),
    S("bac_all", "bac", "Completionist", "Collect every other stamp in the book.", "burst", HOLO, "star", null, { r: 2, all: 1 }),
    // --- Keep the Call Alive ---
    S("k_hello", "ktca", "Call Started", "Sync Keep the Call Alive to your account.", "round", "#2a4bd7", "phone", f => !!f.k.save),
    S("k_boss", "ktca", "Boss Down", "Win a boss fight.", "shield", "#c0392b", "swords", f => f.k.boss >= 1),
    S("k_boss50", "ktca", "Boss Hunter", "Win 50 boss fights.", "burst", GOLD, "shield", f => f.k.boss >= 50, { r: 1 }),
    S("k_boss250", "ktca", "Boss Legend", "Win 250 boss fights.", "tag", GOLD, "swords", f => f.k.boss >= 250, { r: 1 }),
    S("k_leg", "ktca", "Legacy", "Earn a Legacy point.", "hex", "#7b3fb8", "spark", f => f.k.leg >= 1),
    S("k_ach25", "ktca", "Achiever", "Earn 25 achievements.", "ticket", "#d9731a", "ribbon", f => f.k.ach >= 25),
    S("k_ach100", "ktca", "Overachiever", "Earn 100 achievements.", "star", GOLD, "trophy", f => f.k.ach >= 100, { r: 1 }),
    S("k_ach200", "ktca", "Trophy Case", "Earn 200 achievements.", "arch", GOLD, "medal", f => f.k.ach >= 200, { r: 1 }),
    S("k_card", "ktca", "Card Collector", "Own 25 different BAC Cards.", "post", "#138a8a", "cards", f => f.k.cards >= 25),
    S("k_foil", "ktca", "Shiny!", "Own a foil BAC Card.", "oval", "#2a7fd6", "sparkle2", f => !!f.k.foil),
    S("k_legend", "ktca", "Legendary Pull", "Own a Legendary BAC Card.", "diamond", GOLD, "legend", f => !!f.k.legcard, { r: 1 }),
    S("k_arcade", "ktca", "Arcade Regular", "Set a score in the Arcade.", "pill", "#c0307a", "joy", f => f.k.arcade >= 1),
    S("k_arcade10", "ktca", "Arcade Master", "Set a score in 10 different Arcade games.", "ticket", "#7b3fb8", "joy", f => f.k.arcade >= 10),
    S("k_gift", "ktca", "Gift Giver", "Send a friend a daily gift.", "heart", "#c0392b", "gift", f => !!f.k.gift),
    S("k_mil", "ktca", "Seven Figures", "Reach 1 million all-time commitment.", "scallop", "#1e8a4c", "coins", f => f.k.tot >= 1e6),
    S("k_bil", "ktca", "Billionaire", "Reach 1 billion all-time commitment.", "round", "#8a5a2b", "coins", f => f.k.tot >= 1e9),
    S("k_quad", "ktca", "Quadrillionaire", "Reach 1 quadrillion all-time commitment.", "diamond", GOLD, "gem", f => f.k.tot >= 1e15, { r: 1 }),
    S("k_sext", "ktca", "Sextillionaire", "Reach 1 sextillion all-time commitment.", "tag", GOLD, "rocket", f => f.k.tot >= 1e21, { r: 1 }),
    S("k_dec", "ktca", "Decillionaire", "Reach 1 decillion all-time commitment.", "burst", HOLO, "inf", f => f.k.tot >= 1e33, { r: 2 }),
    S("k_play", "ktca", "Round the Clock", "Spend 24 hours actively playing Keep the Call Alive.", "round", "#24356b", "clock", f => f.k.play >= 86400),
    S("k_visit", "ktca", "Wild Visitor", "Spot the visitor that sometimes wanders through the call.", "cloud", "#1e8a4c", "visitor", f => !!f.x.claim.k_visit),
    S("k_bagel", "ktca", "Golden Call", "Find the daily golden bagel in Keep the Call Alive.", "round", "#d9731a", "bagel", f => f.b.g.ktca >= 1, { bagel: "ktca" }),
    // --- BACopoly ---
    S("p_hello", "poly", "First Roll", "Finish a game of BACopoly.", "round", "#7b3fb8", "die", f => f.p.games >= 1),
    S("p_win", "poly", "Winner", "Win a game of BACopoly.", "star", "#d9731a", "crown", f => f.p.wins >= 1),
    S("p_wins10", "poly", "Champion", "Win 10 games of BACopoly.", "flag", "#d9731a", "trophy", f => f.p.wins >= 10),
    S("p_online", "poly", "Online", "Finish an online game with another person.", "ticket", "#138a8a", "wifi", f => f.p.online >= 1),
    S("p_beat", "poly", "Beat a Friend", "Win an online game against another person.", "burst", GOLD, "vs", f => f.p.owins >= 1, { r: 1 }),
    S("p_owin5", "poly", "Table Boss", "Win 5 online games against other people.", "hex", "#138a8a", "vs", f => f.p.owins >= 5),
    S("p_games25", "poly", "Regular", "Finish 25 games of BACopoly.", "post", "#1e8a4c", "house", f => f.p.games >= 25),
    S("p_tim", "poly", "Timrek Slayer", "Fight off Timrek the Terrible in BACopoly.", "shield", "#24356b", "shield", f => f.p.tim >= 1),
    S("p_tim10", "poly", "Timrek’s Nightmare", "Fight off Timrek 10 times in BACopoly.", "shield", "#2e7d32", "swords", f => f.p.tim >= 10),
    S("p_lvl10", "poly", "Level 10", "Reach level 10 in BACopoly.", "octagon", GOLD, "lvl", f => f.p.level >= 10, { r: 1 }),
    S("p_lvl20", "poly", "Level 20", "Reach level 20 in BACopoly.", "scallop", GOLD, "lvl", f => f.p.level >= 20, { r: 1 }),
    S("p_ach10", "poly", "Decorated", "Earn 10 BACopoly achievements.", "oval", "#c0307a", "medal", f => f.p.nach >= 10),
    S("p_bagel", "poly", "Golden Square", "Find the daily golden bagel in BACopoly.", "round", "#d9731a", "bagel", f => f.b.g.poly >= 1, { bagel: "poly" }),
    S("p_mini", "poly", "Minigame Winner", "Win a BACopoly minigame.", "star", "#c0307a", "bolt", f => f.p.minis >= 1),
    S("p_mini25", "poly", "Party Legend", "Win 25 BACopoly minigames.", "burst", "#c0307a", "trophy", f => f.p.minis >= 25),
    S("p_bet", "poly", "High Roller", "Win a bet in BACopoly.", "ticket", "#138a8a", "coins", f => f.p.bets >= 1),
    // --- BACLife ---
    S("l_hello", "life", "Born", "Live a whole BACLife.", "round", "#1e8a4c", "baby", f => f.l.lives >= 1),
    S("l_100", "life", "Century", "Live to 100.", "burst", GOLD, "cake", f => f.l.age >= 100, { r: 1 }),
    S("l_rich", "life", "Millionaire", "Be worth ₵1,000,000 in a life.", "hex", "#8a5a2b", "bag", f => f.l.worth >= 1e6),
    S("l_fame", "life", "BAC Famous", "Get 1,000,000 followers in a life.", "star", GOLD, "mega", f => f.l.fol >= 1e6, { r: 1 }),
    S("l_lives10", "life", "Many Lives", "Live 10 lives.", "ticket", "#138a8a", "hourglass", f => f.l.lives >= 10),
    S("l_lives25", "life", "Old Soul", "Live 25 lives.", "arch", "#5d4a8a", "hourglass", f => f.l.lives >= 25),
    S("l_ach", "life", "Graduate", "Earn 15 BACLife achievements.", "post", "#7b3fb8", "scroll", f => f.l.nach >= 15),
    S("l_ach30", "life", "Honor Roll", "Earn 30 BACLife achievements.", "star", GOLD, "scroll", f => f.l.nach >= 30, { r: 1 }),
    S("l_bagel", "life", "Golden Year", "Find the daily golden bagel in BACLife.", "round", "#d9731a", "bagel", f => f.b.g.life >= 1, { bagel: "life" }),
    // --- BACemon ---
    S("m_hello", "mon", "Starter", "Start a BACemon adventure while logged in.", "round", "#b07a10", "sprout", f => !!f.m.save),
    S("m_badge", "mon", "First Badge", "Earn a Gym badge in BACemon.", "octagon", "#c0392b", "badge", f => f.m.badges >= 1),
    S("m_badge4", "mon", "Halfway There", "Earn four Gym badges.", "octagon", "#d9731a", "badge", f => f.m.badges >= 4),
    S("m_badge8", "mon", "Full Badge Case", "Earn all eight badges.", "post", GOLD, "badges8", f => f.m.badges >= 8, { r: 1 }),
    S("m_dex25", "mon", "Field Notes", "Catch 25 different BACemon.", "tag", "#1e8a4c", "mag", f => f.m.dex >= 25),
    S("m_dex50", "mon", "Researcher", "Catch 50 different BACemon.", "hex", "#138a8a", "mag", f => f.m.dex >= 50),
    S("m_dex100", "mon", "Nearly Complete", "Catch 100 different BACemon.", "hex", "#7b3fb8", "book", f => f.m.dex >= 100),
    S("m_gold", "mon", "Golden!", "Catch a golden BACemon.", "star", "#d9731a", "sparkle2", f => f.m.golden >= 1),
    S("m_gold3", "mon", "Golden Trio", "Catch three different golden BACemon.", "diamond", GOLD, "sparkle2", f => f.m.golden >= 3, { r: 1 }),
    S("m_pvp", "mon", "Online Battler", "Win an online battle.", "flag", "#24356b", "bolt", f => f.m.pvp >= 1),
    S("m_pvp10", "mon", "Battle Veteran", "Win 10 online battles.", "scallop", "#24356b", "bolt", f => f.m.pvp >= 10),
    S("m_dex", "mon", "Full BACedex", "Catch all 162 BACemon.", "shield", GOLD, "book", f => f.m.dex >= 162, { r: 1 }),
    S("m_champ", "mon", "Hall of Fame", "Become the BACemon Champion.", "burst", GOLD, "hall", f => !!f.m.champ, { r: 1 }),
    S("m_nuz", "mon", "Nuzlocke Survivor", "Earn all 8 badges in a BACemon Nuzlocke or Soul Link run (NEW GAME → NUZLOCKE).", "shield", "#5a2a7a", "shield", f => f.m.nuz >= 1),
    S("m_nuzchamp", "mon", "Nuzlocke Champion", "Become the Champion in a Nuzlocke or Soul Link run.", "burst", "#7b3fb8", "crown", f => !!f.m.nuzChamp, { r: 1 }),
    S("m_nuzclean", "mon", "Not a Scratch", "Earn all 8 badges in a Nuzlocke or Soul Link run without losing a single BACemon.", "star", "#1e8a4c", "spark", f => !!f.m.nuzClean, { r: 1 }),
    S("m_nuzhard", "mon", "Hardcore", "Become the Champion in a Nuzlocke or Soul Link run with level caps and no items in battle.", "octagon", "#8a1f2a", "flame", f => !!f.m.nuzHard, { r: 2 }),
    S("m_nuz100", "mon", "Nuzlocke 100%", "Get a Nuzlocke or Soul Link run to 100% on its Trainer Card page.", "burst", "#5a2a7a", "hundred", f => !!f.m.nuz100, { r: 2 }),
    S("m_soul", "mon", "Soul Linked", "Earn all 8 badges in a Soul Link run with a friend (NEW GAME → SOUL LINK).", "diamond", "#c0447a", "friends", f => f.m.soul >= 1, { r: 1 }),
    S("m_soulchamp", "mon", "Bound Together", "Become the Champion in a Soul Link run.", "burst", "#8a2a6a", "crown", f => !!f.m.soulChamp, { r: 2 }),
    S("m_soul100", "mon", "Soul Link 100%", "Win a Soul Link run: both of your Trainer Card pages at 100%.", "diamond", "#8a2a6a", "hundred", f => !!f.m.soul100, { r: 2 }),
    S("m_100", "mon", "100%", "Reach 100% completion in BACemon.", "burst", HOLO, "hundred", f => f.m.pct >= 100, { r: 2 }),
    S("m_bagel", "mon", "Golden Route", "Find the daily golden bagel in BACemon.", "round", "#d9731a", "bagel", f => f.b.g.mon >= 1, { bagel: "mon" }),
  ];
  const BY_ID = {}; LIST.forEach(s => { BY_ID[s.id] = s; const x = unlocksOf(s.id); if (x.length) s.x = x; });
  const CLAIMABLE = ["bac_hello", "k_visit", "bac_year1"];   // the only stamps a page may report by itself (harmless ones; bac_year1 only in New Year's week 2027)

  // every stamp these facts earn (milestones that count stamps go last, and "every other stamp" after that)
  function earned(f, have) {
    const got = new Set(have || []);
    for (const s of LIST) if (s.t && s.t.length < 2 && !got.has(s.id)) { try { if (s.t(f, 0)) got.add(s.id); } catch (e) {} }
    for (const s of LIST) if (s.t && s.t.length >= 2 && !got.has(s.id)) { const n = [...got].filter(id => BY_ID[id] && id !== s.id).length; if (s.t(f, n)) got.add(s.id); }
    const all = LIST.find(s => s.all); if (all && !got.has(all.id) && LIST.every(s => s.all || s.event || s.extra || got.has(s.id))) got.add(all.id);
    return [...got].filter(id => BY_ID[id]);
  }

  // the day in New York (the BAC day: dailies, gifts and the bagel hunt all turn over at New York midnight)
  function nyDay(d) {
    d = d || new Date();
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d); }
    catch (e) { return new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 10); }
  }
  const dayAdd = (day, n) => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  return { VERSION, PAGES, BAGEL_GAMES, CROSS, COVERS, ICONS, LIST, BY_ID, CLAIMABLE, earned, nyDay, dayAdd, unlocksOf };
});
