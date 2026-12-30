/* ==========================================================================
   poly/engine.js  |  BACopoly: THE RULES AND THE BOTS
   --------------------------------------------------------------------------
   Used by the page (solo games against bots run entirely in the browser) AND by the server (the referee for online games).
   The two copies, poly/engine.js and server/src/polyengine.js, must be IDENTICAL.
   BACopoly is its own game: nothing in here reads or changes Keep the Call Alive.

   A game is one plain object (see init). Every change goes through
     act(state, who, action, rng)  -> { state } (a NEW object, the old one is untouched) or { error }
   rng is a function returning a number in [0,1) (Math.random if left out).
     needs(state)    -> the players who MUST do something now (the current player, the bidders in an auction, or a player in debt)
     pending(state)  -> needs(state) plus anyone with a trade offer waiting for an answer
     bot(state, who, rng, opts) -> the next action a bot would take for that player, or null
     view(state, who) -> what that player may see (hides other players' sealed bids and whether a red bagel is blessed)
   Money is "commitment" (₵). Properties are BAC places, moments and inside jokes; upgrades = houses (the 5th upgrade maxes a property out, like a hotel),
   the BAC videos are the railroads and BeagleSMP + StumSMP are the two utilities. Callers are the pieces you play as.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.POLY = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const VERSION = 1, M = "₵";

  /* ---------- 1. THE PEOPLE: same order and art as the callers in Keep the Call Alive (img/callers/<img>.png) ----------
     They are the pieces you play as, and they show up on cards. [name, picture, color, description, their Keep the Call Alive upgrade names] */
  const CALLERS = [
    ["Bagel", "bagel", "#f0a04b", "Hey Look! It's Bagel.", ["Extra Crunchy Crackers", "Sesame Seed Surplus", "Everything Bagel Everywhere", "Cream Cheese Overflow", "The Bagel Cracker Guarantee"]],
    ["Jason", "jason", "#4aa3ff", "Let's run that back. Fox boy.", ["Timeline Snap", "Color Correction Pass", "Render Farm", "All-Nighter Edit", "Final Cut, Final Final"]],
    ["BrandonMP611", "brandon", "#e86bd0", "BAC owner. A sonic cheeseburger.", ["Sonic Cheeseburger", "Inspirational Quote Wall", "Moon-Growing Kit", "Two Birds, One Stone", "MS Paint Masterpiece"]],
    ["Blocks", "blocks", "#9b5de5", "The MCCI streamer of all time", ["Crown Cosmetic", "Parkour Warrior Run", "Battle Box Clutch", "Sky Battle Bridge", "Stream Raid"]],
    ["Timer", "timer", "#ffc857", "His name spelled backwards is Intel.", ["Stopwatch Upgrade", "Director’s Chair", "Megaphone", "Slate Clapper", "Time Is Relative"]],
    ["Mortimer", "mortimer", "#6aa84f", "Founding BACer without a BACup.", ["Self-Recollection", "Morning Coffee Routine", "Monumental Milestone Speech", "The Mortimer Guarantee", "Tortoise Wisdom"]],
    ["Peter from the Theatre", "peter", "#b07cff", "Put his cat in the heater.", ["Dramatic Pause", "Standing Ovation", "Velvet Curtain", "Spotlight Solo", "Opening Night"]],
    ["Allan", "allan", "#4ad6c9", "THE afker.", ["ALL CAPS Draft", "Plot Twist", "Second Draft Panic", "Script Binder", "The Final Rewrite"]],
    ["Finley", "finley", "#ff8a5c", "Friends with Samuel Seabury.", ["Special Thanks", "Thanks Again", "Credits Roll", "Name in Lights", "Specially, Specially Thanked"]],
    ["Samuel Seabury", "samuel", "#8ab4ff", "Friends with Finley.", ["Refuses to Leave", "Brought Snacks", "Brought a Chair", "Moved In", "Honorary Host"]],
    ["Jakob", "jakob", "#d98cff", "Swedish Viking.", ["Tech Support", "Hot Takes", "Spreadsheet Wizard", "Debug Mode", "Source Code"]],
    ["Intell", "intell", "#b07cd8", "Intel spelled backwards is Timer.", ["Inside Voice", "Big Brain Time", "Footnotes", "Peer Review", "Intel Inside"]],
    ["NameWhere", "namewhere", "#7be08a", "Hello?", ["Is That Anyone?", "Somewhere-ish", "Anywhere Else", "Name Here", "Everywhere at Once"]],
    ["Mantatuber", "mantatuber", "#2b9eb3", "Takes ones to knows ones.", ["Takes One", "Knows One", "Takes Ones", "Knows Ones", "Takes Ones To Knows Ones"]],
    ["kiqsk", "kiqsk", "#8d99ae", "Australian Frew.", ["Vegemite Toast", "Kangaroo Commute", "Upside-Down Ping", "Outback Uplink", "G’day Guarantee"]],
    ["EthanChannel", "ethanchannel", "#ff6b6b", "YouTube shorts demon.", ["One Short", "Daily Shorts", "Shorts Binge", "Infinite Scroll", "Shorts Demon Mode"]],
    ["Danchorno", "danchorno", "#5bc0eb", "Candhorno.", ["Candhorno", "Danchorno Classic", "Double Horno", "Horno Supremo", "Candhorno Rising"]],
    ["BaconBrother", "baconbrother", "#e07a5f", "Loves Iced Tea.", ["Iced Tea", "Extra Ice", "Lemon Slice", "Bottomless Pitcher", "Iced Tea Fountain"]],
    ["BryceTheKing", "brycetheking", "#f2cc8f", "The Bryce situation is crazy.", ["The Situation", "Situation Escalates", "Crazy Situation", "Situation Room", "The Bryce Situation"]],
    ["AdeptaHeretica", "adeptaheretica", "#9d4edd", "Dude he's awesome.", ["Pretty Awesome", "Really Awesome", "Dude, Awesome", "So Awesome", "Dude He’s Awesome"]],
    ["M3tronette", "m3tronette", "#00b4d8", "DNDemon.", ["Character Sheet", "Natural 20", "Dungeon Master Screen", "Epic Campaign", "DNDemon"]],
    ["Jaxosaurus", "jaxosaurus", "#70e000", "Giraffe guy.", ["Long Neck", "Treetop Snacks", "Giraffe Crossing", "Giraffe Herd", "Giraffe Guy Supreme"]],
    ["Horsey2800", "horsey2800", "#b08968", "Avid Horse defender.", ["Horseshoes", "Stable", "Pony Express", "Horse Defense League", "Hey, Look Stampede"]],
    ["DidoDidoDido", "didodidodido", "#ff70a6", "Serves his country well.", ["Salute", "Dido", "Dido Dido", "Dido Dido Dido", "Serves His Country"]],
    ["e3ky2i", "e3ky2i", "#8338ec", "Placeholder description.", ["Placeholder", "Lorem Ipsum", "Edit Me Later", "Coming Soon", "Placeholder Party"]],
    ["Beaglez", "beaglez", "#ffb703", "GG.", ["G", "GG", "GG WP", "Good Game", "GG Forever"]],
    ["Foxc08", "foxc08", "#ff5a36", "Pro Rubik's Cuber.", ["Lubed Cube", "Fingertricks", "Sub-20 Average", "Blindfolded Solve", "World Record Pace"]],
  ];

  /* ---------- 2. THE BOARD ----------
     22 properties: BAC places, moments and inside jokes, in 8 sets laid out like the classic board (2, 3, 3, 3, 3, 3, 3, 2).
     PROPS: [name, picture (poly/sq/<picture>.png), emoji if the picture is missing, card text, the 5 upgrade names].
     house = the price of one upgrade on that set. rent = [no upgrades, 1, 2, 3, 4 upgrades, maxed out]. */
  const PROPS = [
    ["Mortimer’s House", "mortimers-house", "🏠", "Welcome in! Mortimer’s cozy room, straight out of the BAC videos.", ["Fresh Welcome Mat", "Bookshelf of Memories", "Comfy Leather Couch", "Bigger Mortimer Sign", "The Mortimer Guarantee"]],
    ["Timrek’s Lab", "timreks-lab", "🧪", "Where Timrek the Terrible plots his takeover. Safety goggles recommended.", ["Bubbling Beakers", "Terms of Service Printer", "Evil Whiteboard", "Host Chair Prototype", "The Masterplan"]],
    ["Molecular Cancer", "molecular-cancer", "🦠", "The scary disease. Nobody knows what it is. Everyone says it anyway.", ["First Mention", "Running Gag", "Spreads Through the Call", "Scary Disease Status", "Peak Molecular Cancer"]],
    ["Slimy Jokemaker", "slimy-jokemaker", "🟢", "He makes the best jokes. Everyone has heard all of them. Many times.", ["First Knock-Knock", "Pun Collection", "Slime-Powered Delivery", "Repeat Performance", "The Best Joke Ever Made"]],
    ["Baked Zebra Bread", "baked-zebra-bread", "🍞", "The Most Delicious Dessert of BAC. It started as BeezRB, became BZB, and then this.", ["BeezRB", "BZB", "Striped Dough", "Fresh Out of the Oven", "The Most Delicious Dessert of BAC"]],
    ["Brandon’s Pet Alien", "brandons-pet-alien", "👽", "Brandon’s plushie alien. Do not feed after midnight.", ["Extra Stuffing", "Tiny Spaceship", "Alien Snack Stash", "Plushie Fan Club", "Brandon’s Favorite"]],
    ["Top 7 Revival", "top-7-revival", "7️⃣", "It was announced. It never happened. We really liked the Top 7 Revival.", ["The Announcement", "Top 10 Left", "Down to a Few", "Still Waiting", "I Really Liked the Top 7 Revival"]],
    ["Donovan’s MineCon Cape", "donovans-minecon-cape", "🧣", "“Donovan, I really like your 2013 MineCon cape.” (Everyone, in proximity chat.)", ["One Compliment", "Everyone Says It", "Cape Inspection", "Donovan’s Fan Club", "The 2013 MineCon Cape"]],
    ["The BACoffs", "the-bacoffs", "⏱️", "MCSR Ranked, but only the really bad players are allowed in.", ["Sign-Up Sheet", "Skill Issue Check", "Seed Reset", "Bracket Night", "BACoffs Champion"]],
    ["The Ravers", "the-ravers", "🦈", "For a month everyone wore a shark onesie: Raverberr, RaverMP611, Ravercracker…", ["Shark Onesie", "Glow Sticks", "Matching Usernames", "Month-Long Rave", "Peak Rave"]],
    ["The Harpy Express", "the-harpy-express", "🚂", "All aboard the Minecraft murder mystery train. Trust nobody.", ["Boarding Pass", "Dining Car Seat", "First-Class Cabin", "Detective’s Notebook", "Last Voyage Survivor"]],
    ["Sonic Cheeseburger", "sonic-cheeseburger", "🍔", "“Give me some inspirational words.” “A Sonic cheeseburger.” (BAC 1)", ["Inspirational Words", "Two Birds, One Stone", "Grow a Moon", "Tone It Down a Little", "The Sonic Cheeseburger"]],
    ["Handle-less Spoon", "handle-less-spoon", "🥄", "Utensils Minus presents: the Handle-less Spoon. Do not use if glowing. (BAC 2)", ["No Handle", "Fruit Loop Collector", "Ice Cream Mode", "Batteries Sold Separately", "Available in 17 States"]],
    ["Illinois", "illinois", "🗺️", "Available in 17 states. Illinois isn’t one of them. It got highlighted anyway. (BAC 2)", ["The Highlight", "Zoom In", "Flag Pattern", "Not One of the 17", "Land of Lincoln"]],
    ["SkyBlock", "skyblock", "🏝️", "One floating island, one tree, and a lot of hours. BAC beat it.", ["One Tree", "Cobblestone Generator", "Mob Farm", "Floating Base", "Game Beaten"]],
    ["PVPHQ", "pvphq", "⚔️", "The server where BAC settles things. With swords.", ["First Duel", "Win Streak", "Bridge Battle", "Ranked Grind", "PVPHQ Legend"]],
    ["MCC Island", "mcc-island", "🏝️", "The server where a lot of BAC first met.", ["First Login", "Party Up", "Game Night Lobby", "Friend Requests", "Where It All Started"]],
    ["Beanstalk Barber", "beanstalk-barber", "💈", "A word from Grow a Garden that became a codeword. Say it and everyone runs. Usually away from Jason.", ["Grow a Garden", "Secret Codeword", "Group Call Plan", "Somebody Says It", "Everybody Runs Downhill"]],
    ["Ironman", "ironman", "❓", "Is that Ironman? Is THAT Ironman? Are you Ironman? (One kid said yes.)", ["Is That Ironman?", "Asking Everyone", "Hersheypark Search", "Pointing at Strangers", "The Kid Said Yes"]],
    ["Hersheypark", "hersheypark", "🎢", "The main event of the 2nd meetup.", ["Day Pass", "First Coaster", "Chocolate Break", "Season Pass", "The Main Event"]],
    ["Vanilla Gorilla", "vanilla-gorilla", "🦍", "The NYC cafe where the 1st meetup started. We picked it for the name.", ["Funny Name", "First Coffee", "Meeting in Person", "Group Photo", "Where BAC First Met"]],
    ["Home 2", "home-2", "🏨", "The Home2Suites from the 2nd meetup. We called it Home 2.", ["Check-In", "Room Key", "Late-Night Lobby", "Free Breakfast", "Home 2, Sweet Home 2"]],
  ];
  const GROUPS = [
    { name: "Brown", title: "Humble Abodes", col: "#a0673a", house: 50 },
    { name: "Light blue", title: "Running Jokes", col: "#86d3ff", house: 50 },
    { name: "Pink", title: "I Really Liked It", col: "#ff6fc2", house: 100 },
    { name: "Orange", title: "Game Night", col: "#ff9a3c", house: 100 },
    { name: "Red", title: "As Seen on BAC", col: "#ff4d5e", house: 150 },
    { name: "Yellow", title: "Servers", col: "#ffd84a", house: 150 },
    { name: "Green", title: "The Hersheypark Trip", col: "#35c46a", house: 200 },
    { name: "Dark blue", title: "Meetup Spots", col: "#4a72ff", house: 200 },
  ];
  // t: go | p (property) | rr (BAC video) | ut (BeagleSMP / StumSMP) | gc (Call Milestones card) | rng (RNGdle card) | tax | jail | afk | gojail.
  // pr = which property. c = a caller shown with the square. im = picture in poly/sq/ (or a full path), e = emoji if the picture is missing.
  const SQ = [
    { t: "go", n: "Welcome In!", c: 5, d: "Collect ₵200 every time you pass. Mortimer insists." },
    { t: "p", pr: 0, g: 0, price: 60, rent: [2, 10, 30, 90, 160, 250] },
    { t: "gc", n: "Call Milestones" },
    { t: "p", pr: 1, g: 0, price: 60, rent: [4, 20, 60, 180, 320, 450] },
    { t: "tax", n: "Utensils Minus", amt: 200, d: "The Handle-less Spoon subscription renewed. Not for soup. Pay ₵200." },
    { t: "rr", n: "BAC 1", v: 1, price: 200, d: "The 4 Million Second Discord Call" },
    { t: "p", pr: 2, g: 1, price: 100, rent: [6, 30, 90, 270, 400, 550] },
    { t: "rng", n: "RNGdle" },
    { t: "p", pr: 3, g: 1, price: 100, rent: [6, 30, 90, 270, 400, 550] },
    { t: "p", pr: 4, g: 1, price: 120, rent: [8, 40, 100, 300, 450, 600] },
    { t: "jail", n: "We Are Committed", sn: "WAC", im: "wac", e: "⛓️", d: "WAC: the old group. Just visiting? Nothing happens. Stuck in WAC? Roll doubles, pay ₵50, or use a BAC Invite card. After 3 tries you pay ₵50 and go." },
    { t: "p", pr: 5, g: 2, price: 140, rent: [10, 50, 150, 450, 625, 750] },
    { t: "ut", n: "BeagleSMP", im: "beaglesmp", e: "🐶", price: 150, d: "Beaglez’s server, where some of BAC first met." },
    { t: "p", pr: 6, g: 2, price: 140, rent: [10, 50, 150, 450, 625, 750] },
    { t: "p", pr: 7, g: 2, price: 160, rent: [12, 60, 180, 500, 700, 900] },
    { t: "rr", n: "BAC 2", v: 2, price: 200, d: "We Survived 100 Days in a Discord Call" },
    { t: "p", pr: 8, g: 3, price: 180, rent: [14, 70, 200, 550, 750, 950] },
    { t: "gc", n: "Call Milestones" },
    { t: "p", pr: 9, g: 3, price: 180, rent: [14, 70, 200, 550, 750, 950] },
    { t: "p", pr: 10, g: 3, price: 200, rent: [16, 80, 220, 600, 800, 1000] },
    { t: "afk", n: "Back And Committed", im: "img/icons/icon-192.png", e: "📞", d: "Home sweet call. Nothing happens here. Perfect." },
    { t: "p", pr: 11, g: 4, price: 220, rent: [18, 90, 250, 700, 875, 1050] },
    { t: "rng", n: "RNGdle" },
    { t: "p", pr: 12, g: 4, price: 220, rent: [18, 90, 250, 700, 875, 1050] },
    { t: "p", pr: 13, g: 4, price: 240, rent: [20, 100, 300, 750, 925, 1100] },
    { t: "rr", n: "BAC 3", v: 3, price: 200, d: "200 Days in a Discord Call Makes You Go Insane" },
    { t: "p", pr: 14, g: 5, price: 260, rent: [22, 110, 330, 800, 975, 1150] },
    { t: "p", pr: 15, g: 5, price: 260, rent: [22, 110, 330, 800, 975, 1150] },
    { t: "ut", n: "StumSMP", im: "stumsmp", e: "🪵", price: 150, d: "Stumberr’s server, where BAC met even more people." },
    { t: "p", pr: 16, g: 5, price: 280, rent: [24, 120, 360, 850, 1025, 1200] },
    { t: "gojail", n: "Call Dropped!", d: "Your call dropped… and you wake up in We Are Committed. Go straight there, and don’t collect anything for passing Welcome In!." },
    { t: "p", pr: 17, g: 6, price: 300, rent: [26, 130, 390, 900, 1100, 1275] },
    { t: "p", pr: 18, g: 6, price: 300, rent: [26, 130, 390, 900, 1100, 1275] },
    { t: "gc", n: "Call Milestones" },
    { t: "p", pr: 19, g: 6, price: 320, rent: [28, 150, 450, 1000, 1200, 1400] },
    { t: "rr", n: "BAC 4", v: 4, price: 200, d: "Coming soon. Probably. Rent is charged anyway." },
    { t: "rng", n: "RNGdle" },
    { t: "p", pr: 20, g: 7, price: 350, rent: [35, 175, 500, 1100, 1300, 1500] },
    { t: "tax", n: "Do Not Use If Glowing", amt: 100, d: "Your spoon is glowing. That’s a hazard fee: pay ₵100." },
    { t: "p", pr: 21, g: 7, price: 400, rent: [50, 200, 600, 1400, 1700, 2000] },
  ];
  SQ.forEach(q => { if (q.t === "p") { const r = PROPS[q.pr]; q.n = r[0]; q.im = r[1]; q.e = r[2]; q.d = r[3]; q.u = r[4]; } });
  const GSQ = GROUPS.map((g, i) => SQ.map((q, k) => (q.t === "p" && q.g === i ? k : -1)).filter(k => k >= 0));
  const RR = [5, 15, 25, 35], UT = [12, 28];
  const OWN = SQ.map((q, k) => (q.t === "p" || q.t === "rr" || q.t === "ut" ? k : -1)).filter(k => k >= 0);
  const RR_RENT = [0, 25, 50, 100, 200];

  /* ---------- 3. THE CARDS: RNGdle (rng, like Chance) and Call Milestones (gc, like Community Chest) ----------
     t = the text, fx = what it does. Optional: c = a caller shown on the card, clip = a moment from the BAC videos (CLIPS in poly/audio.js),
     vo = a voice line if the clip can't play (VOX in poly/audio.js), mus = [song, seconds, cue] (Music in poly/audio.js), stamp = a Stumberr stamp,
     tim = show Timrek's face on the card.
     Only ever ADD cards at the end of a deck (a game in progress keeps card numbers). */
  const CARDS = {
    rng: [
      { t: "Legendary roll! Advance to Home 2.", fx: { k: "adv", to: 39 } },
      { t: "Mortimer says welcome in. Advance to Welcome In! and collect ₵200.", fx: { k: "adv", to: 0 }, c: 5 },
      { t: "Is that Ironman? You chase him across the park. Advance to Ironman. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 32 } },
      { t: "Epic roll! Advance to Sonic Cheeseburger. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 21 }, c: 2 },
      { t: "Rare roll! Advance to Brandon’s Pet Alien. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 11 }, c: 2 },
      { t: "Binge time. Go to the nearest BAC video. If someone owns it, pay them double: you watched it twice.", fx: { k: "near", t: "rr" } },
      { t: "Binge time. Go to the nearest BAC video. If someone owns it, pay them double: you watched it twice.", fx: { k: "near", t: "rr" } },
      { t: "Server hop! Go to BeagleSMP or StumSMP, whichever is closer. If someone owns it, roll the dice and pay them 10 times the roll.", fx: { k: "near", t: "ut" } },
      { t: "You rolled a Rare in RNGdle. Collect ₵50.", fx: { k: "cash", amt: 50 } },
      { t: "BAC Invite! Keep this card. Use it to leave We Are Committed for free, or trade it.", fx: { k: "goo" } },
      { t: "Lag spike! Go back 3 spaces.", fx: { k: "back", n: 3 } },
      { t: "Your Wi-Fi died. Call dropped! Go straight to We Are Committed.", fx: { k: "jail" } },
      { t: "Server maintenance: pay ₵25 for every upgrade and ₵100 for every maxed-out property.", fx: { k: "rep", h: 25, m: 100 } },
      { t: "Timrek the Terrible reported you for botting. Pay ₵15.", fx: { k: "cash", amt: -15 }, tim: 1 },
      { t: "Rewatch BAC 1. Advance to BAC 1. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 5 } },
      { t: "You won the Mayor election! Campaign promises: pay every player ₵50.", fx: { k: "each", amt: 50 } },
      { t: "Your Short went viral. EthanChannel approves. Collect ₵150.", fx: { k: "cash", amt: 150 }, c: 15 },
      { t: "Timrek the Terrible wants to host! He takes the host chair at the priciest property anyone owns.", fx: { k: "tim" }, tim: 1 },
      { t: "Common roll. Bottom 27. Pay ₵20.", fx: { k: "cash", amt: -20 } },
      { t: "The host announces a Top 7 Revival! It never happens. Advance to Top 7 Revival anyway. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 13 } },
      { t: "Beanstalk Barber! Everybody scatters. Run 3 spaces forward.", fx: { k: "fwd", n: 3 } },
      { t: "Allan went AFK, and so did you. Skip your next turn.", fx: { k: "frz" }, c: 7 },
      { t: "BACoffs sign-ups are open (bad players only). Advance to The BACoffs. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 16 } },
      { t: "All aboard! Advance to The Harpy Express. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 19 } },
      { t: "“Donovan, I really like your 2013 MineCon cape.” He tips you ₵75.", fx: { k: "cash", amt: 75 } },
      { t: "Shark onesies on! The Ravers throw a party: collect ₵10 from every player.", fx: { k: "from", amt: 10 }, mus: ["fire", 14, "chorus"] },
      { t: "Hersheypark trip! Advance to Hersheypark. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 34 }, mus: ["cheer", 12] },
      { t: "The bakery made extra Baked Zebra Bread. A golden bagel appears on the board!", fx: { k: "bagel" } },
      { t: "“NO! BRANDON, YOU DIDN’T COMPLETE THE BRIDGE!” You lose the duel on PVPHQ. Pay ₵50.", fx: { k: "cash", amt: -50 }, c: 2, clip: "bridge", vo: "bridge" },
      { t: "Foxc08 solved a Rubik’s cube faster than you could roll. Pay the richest player ₵50 out of respect.", fx: { k: "rich", amt: 50 }, c: 26 },
      { t: "A wild BACemon blocks the road! Go back 3 spaces.", fx: { k: "back", n: 3 } },
      // 2.0
      { t: "Is that Ironman? It IS! He lends you his suit: the next rent you’d pay is blocked.", fx: { k: "give", it: "iron" } },
      { t: "M3tronette rolled a natural 20 for you. Roll again!", fx: { k: "again" }, c: 20 },
      { t: "Mystery box from the RNGdle prize pool! Get an item. (No items in this game? Collect ₵100 instead.)", fx: { k: "item", amt: 100 } },
      { t: "kiqsk calls from Down Under and everything flips. Go back 2 spaces.", fx: { k: "back", n: 2 }, c: 14 },
      { t: "The Harpy Express is reversing! Go back to the nearest BAC video behind you.", fx: { k: "nearback", t: "rr" } },
      { t: "BryceTheKing: the Bryce situation is crazy. Everyone pays the bank ₵15 to calm it down.", fx: { k: "allpay", amt: 15 }, c: 18 },
      { t: "Danchorno says “Candhorno.” Nobody knows why. Collect ₵30 anyway.", fx: { k: "cash", amt: 30 }, c: 16 },
      { t: "BaconBrother spilled iced tea on your keyboard. Pay ₵40.", fx: { k: "cash", amt: -40 }, c: 17 },
      { t: "Timrek the Terrible printed new terms of service. Everyone pays the bank ₵25.", fx: { k: "allpay", amt: 25 }, tim: 1 },
      { t: "Jaxosaurus spotted a giraffe crossing and everyone stopped to look. Collect ₵20 for the photo.", fx: { k: "cash", amt: 20 }, c: 21 },
      { t: "A wild BACemon challenged you, and lost. Collect ₵75.", fx: { k: "cash", amt: 75 } },
      { t: "The Bagel Cracker Guarantee: a free Hard Hat for your next upgrade.", fx: { k: "give", it: "hat" }, c: 0 },
      { t: "The Utensils Minus map lights up Illinois again. Advance to Illinois. If you pass Welcome In!, collect your pay.", fx: { k: "adv", to: 24 } },
    ],
    gc: [
      { t: "BrandonMP611: everyone back in the call! Advance to Welcome In! and collect ₵200.", fx: { k: "adv", to: 0 }, c: 2 },
      { t: "Call milestone: 4 million seconds! Collect ₵200.", fx: { k: "cash", amt: 200 }, clip: "milestone" },
      { t: "Peter’s cat got into the heater again. Vet bill: pay ₵50.", fx: { k: "cash", amt: -50 }, c: 6 },
      { t: "You sold some spare BAC cards. Collect ₵50.", fx: { k: "cash", amt: 50 } },
      { t: "BAC Invite! Keep this card. Use it to leave We Are Committed for free, or trade it.", fx: { k: "goo" } },
      { t: "Wrong server! You joined We Are Committed by accident. Go straight there.", fx: { k: "jail" } },
      { t: "Call milestone: 100 days! The celebration fund pays you ₵100.", fx: { k: "cash", amt: 100 } },
      { t: "Utensils Minus refunded your Handle-less Spoon. Collect ₵20.", fx: { k: "cash", amt: 20 } },
      { t: "It’s your birthday! Everyone in the call pays you ₵10.", fx: { k: "from", amt: 10 } },
      { t: "Call milestone: 1,111 hours! Collect ₵100.", fx: { k: "cash", amt: 100 } },
      { t: "Cheeseburger run for the whole call. Pay ₵100.", fx: { k: "cash", amt: -100 } },
      { t: "Your PC crashed mid-stream, just like Blocks’. Repairs: pay ₵50.", fx: { k: "cash", amt: -50 }, c: 3 },
      { t: "Jakob paid you for tech support. Collect ₵25.", fx: { k: "cash", amt: 25 }, c: 10 },
      { t: "Call upgrades need patching: pay ₵40 for every upgrade and ₵115 for every maxed-out property.", fx: { k: "rep", h: 40, m: 115 } },
      { t: "BrandonMP611’s aquatic fact: octopi start with zero hearts and grow all three. Collect ₵10 for learning something.", fx: { k: "cash", amt: 10 }, c: 2, clip: "octo" },
      { t: "Rate this call from one to incredible. Too incredible! Collect ₵100.", fx: { k: "cash", amt: 100 }, clip: "inc" },
      { t: "Timrek the Terrible is reading the terms of service. Distract him with a business card: pay ₵50.", fx: { k: "cash", amt: -50 }, tim: 1 },
      { t: "Call milestone: 200 days. Look what we hit! Everyone collects ₵50.", fx: { k: "all", amt: 50 }, clip: "lookwhat", vo: "lookwhat", mus: ["cheer", 14] },
      { t: "Meetup planned! Advance to Vanilla Gorilla. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 37 } },
      { t: "Checkout time at Home 2. Late fee: pay ₵50.", fx: { k: "cash", amt: -50 } },
      { t: "SkyBlock beaten! Collect ₵150.", fx: { k: "cash", amt: 150 } },
      { t: "Slimy Jokemaker told the best joke. Everyone pays you ₵15 for the laugh.", fx: { k: "from", amt: 15 } },
      { t: "Horsey2800: “Hey, look! A stampede!” Advance to Beanstalk Barber. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 31 }, c: 22, vo: "heylook" },
      { t: "Mortimer gives you the BAC Guarantee and the Mortimer Guarantee. Collect ₵25.", fx: { k: "cash", amt: 25 }, c: 5, clip: "guarantee", vo: "guarantee" },
      { t: "BrandonMP611 filed a bug report for you. Bug bounty: collect ₵50.", fx: { k: "cash", amt: 50 }, c: 2 },
      { t: "MCC Island reunion! Advance to MCC Island. If you pass Welcome In!, collect ₵200.", fx: { k: "adv", to: 29 } },
      { t: "Your project got the Stumberr stamp of approval. Collect ₵100.", fx: { k: "cash", amt: 100 }, stamp: "approved" },
      { t: "Bagel made everyone a fresh batch. A golden bagel appears on the board!", fx: { k: "bagel" }, c: 0, vo: "bagelcracker" },
      { t: "Beaglez says GG. Collect ₵40.", fx: { k: "cash", amt: 40 }, c: 25 },
      { t: "Your BACedex impressed Mortimer’s Aide. Collect ₵100.", fx: { k: "cash", amt: 100 }, c: 5 },
      // 2.0
      { t: "Call milestone: 46 days! Collect ₵46.", fx: { k: "cash", amt: 46 } },
      { t: "New Year’s countdown in the call! Everyone collects ₵25.", fx: { k: "all", amt: 25 } },
      { t: "DidoDidoDido salutes you. Take another roll!", fx: { k: "again" }, c: 23 },
      { t: "Samuel Seabury moved into your place and brought snacks. Your share: pay ₵30.", fx: { k: "cash", amt: -30 }, c: 9 },
      { t: "Finley gave you a Special Thanks in the credits. Collect ₵35.", fx: { k: "cash", amt: 35 }, c: 8 },
      { t: "Blocks raided your stream. Collect ₵80.", fx: { k: "cash", amt: 80 }, c: 3 },
      { t: "Allan went AFK mid-game and you carried the team. Collect ₵60.", fx: { k: "cash", amt: 60 }, c: 7 },
      { t: "Intell’s peer review found a typo in your plans. Pay ₵25 to fix it.", fx: { k: "cash", amt: -25 }, c: 11 },
      { t: "NameWhere: “Hello? Is that anyone?” You answered. Collect ₵20.", fx: { k: "cash", amt: 20 }, c: 12 },
      { t: "AdeptaHeretica says dude, you’re awesome. Collect ₵50.", fx: { k: "cash", amt: 50 }, c: 19 },
      { t: "Game night on MCC Island! Collect ₵10 from every player.", fx: { k: "from", amt: 10 } },
      { t: "BAC mail: a mystery box with your name on it. Get an item. (No items in this game? Collect ₵75 instead.)", fx: { k: "item", amt: 75 } },
      { t: "Mortimer hands you the Mortimer Guarantee. The next rent you’d pay is blocked.", fx: { k: "give", it: "iron" }, c: 5 },
      { t: "Timer and Intell argue about whose name is spelled backwards. You sell popcorn: collect ₵40.", fx: { k: "cash", amt: 40 }, c: 4 },
      { t: "Horsey2800’s Horse Defense League needs a donation. Pay ₵20. The horses thank you.", fx: { k: "cash", amt: -20 }, c: 22 },
    ],
  };
  const GOO = { rng: CARDS.rng.findIndex(c => c.fx.k === "goo"), gc: CARDS.gc.findIndex(c => c.fx.k === "goo") };   // the BAC Invite card in each deck

  /* ---------- 3b. 2.0 EXTRAS: items, chaos events, minigames, bets and the BAC die ----------
     ITEMS: n = name, e = emoji, d = what it does, t = what you pick when you use it ("pl" a player, "sq" someone else's property, "rr" a BAC video, "num" 1 to 6),
     pass = works by itself (can't be used by hand), w = how common, tim = only in games with Timrek, move = it's your move (not while stuck in WAC). */
  const ITEMS = {
    tri: { n: "Triple Dice", e: "🎲", d: "Roll three dice this turn.", t: "", w: 6, move: 1 },
    burger: { n: "Sonic Cheeseburger", e: "🍔", d: "Inspirational words: +3 on your roll this turn.", t: "", w: 6, move: 1 },
    again: { n: "Run It Back", e: "🔁", d: "Let’s run that back: roll again after this move.", t: "", w: 3, move: 1 },
    aim: { n: "Aim Bot", e: "🎯", d: "Pick 1 to 6 and move exactly that many. That’s your roll this turn.", t: "num", w: 3, move: 1 },
    iron: { n: "Ironman Suit", e: "🦸", d: "Blocks the next rent you’d pay. Works by itself.", t: "", w: 4, pass: 1 },
    hat: { n: "Hard Hat", e: "👷", d: "Your next upgrade is free. Works by itself.", t: "", w: 4, pass: 1 },
    coupon: { n: "Bargain Coupon", e: "🏷️", d: "Your next property costs half. Works by itself.", t: "", w: 4, pass: 1 },
    mirror: { n: "Mantatuber’s Mirror", e: "🪞", d: "Takes ones to knows ones: the next item someone uses on you bounces back. Works by itself.", t: "", w: 3, pass: 1 },
    lag: { n: "Lag Switch", e: "🐌", d: "Pick a player: their next roll is just one die.", t: "pl", w: 4 },
    ice: { n: "Winter Bagel", e: "❄️", d: "Pick a player: they skip their next turn.", t: "pl", w: 3 },
    spoon: { n: "Handle-less Spoon", e: "🥄", d: "Pick a player: scoop ₵100 from them.", t: "pl", w: 4 },
    swap: { n: "Server Swap", e: "🔀", d: "Pick a player: you swap places.", t: "pl", w: 3, move: 1 },
    ufo: { n: "Pet Alien UFO", e: "🛸", d: "Pick a player: Brandon’s pet alien beams them to a random square.", t: "pl", w: 3 },
    card: { n: "Timrek’s Business Card", e: "💼", d: "Pick someone else’s property: Timrek takes its host chair.", t: "sq", w: 3, tim: 1 },
    bread: { n: "Baked Zebra Bread", e: "🍞", d: "The most delicious dessert of BAC: collect ₵150.", t: "", w: 6 },
    rave: { n: "Rave Party", e: "🦈", d: "Shark onesies on: everyone pays you ₵30.", t: "", w: 5 },
    magnet: { n: "Bagel Magnet", e: "🧲", d: "Pull in every bagel and mystery box on the board. Careful: that includes Timrek’s fakes.", t: "", w: 3 },
    gift: { n: "Mystery Gift", e: "🎁", d: "Open it: two random items.", t: "", w: 3 },
    ticket: { n: "Harpy Express Ticket", e: "🚂", d: "Ride to any BAC video. That’s your move this turn.", t: "rr", w: 3, move: 1 },
    gps: { n: "Mortimer’s Map", e: "🗺️", d: "Go to the nearest property nobody owns. That’s your move this turn.", t: "", w: 3, move: 1 },
  };
  const ITEM_IDS = Object.keys(ITEMS), ITEM_MAX = 3;
  const BOX_CHANCE = 0.5, BOX_ROUNDS = 4;   // with items on: a mystery box turns up at the start of about every other round (at most 2 out) and stays for 4 rounds
  /* CHAOS events: one at the start of a round (every round, or about 2 rounds in 5). The ones with r last for that round only.
     tim / items / jar / mini = only when that rule is on. w = how common. */
  const CHAOS = {
    frenzy: { n: "Rent Frenzy", e: "💸", d: "All rent is doubled this round.", w: 3, r: 1 },
    strike: { n: "Rent Strike", e: "🛑", d: "Nobody pays rent this round.", w: 2, r: 1 },
    reverse: { n: "Reverse Call", e: "🔄", d: "Everyone moves backwards this round.", w: 2, r: 1 },
    triple: { n: "Triple Dice", e: "🎲", d: "Everyone rolls three dice this round.", w: 3, r: 1 },
    lag: { n: "Lag Spike", e: "🐌", d: "Everyone rolls just one die this round.", w: 2, r: 1 },
    payday: { n: "Payday", e: "💰", d: "Welcome In! pays double this round.", w: 2, r: 1 },
    boom: { n: "Construction Boom", e: "🏗️", d: "Upgrades cost half this round.", w: 2, r: 1 },
    sale: { n: "Clearance Sale", e: "🏷️", d: "Properties nobody owns cost half this round.", w: 2, r: 1 },
    ironman: { n: "Is That Ironman?", e: "🦸", d: "Somebody is Ironman this round: they pay no rent.", w: 2, r: 1 },
    rain: { n: "Bagel Rain", e: "🌧️", d: "Golden bagels fall all over the board.", w: 3 },
    boxes: { n: "Mystery Box Drop", e: "🎁", d: "Mystery boxes land on the board.", w: 2, items: 1 },
    robin: { n: "Robin Hood", e: "🏹", d: "The richest player pays ₵200, split between everyone else.", w: 2 },
    bank: { n: "Bank Error", e: "🏦", d: "Bank error in someone’s favor: the poorest player collects ₵300.", w: 2 },
    gift: { n: "Gift Exchange", e: "🎀", d: "Everyone passes ₵50 to the next player.", w: 2 },
    stocks: { n: "Stock Spike", e: "📈", d: "Everyone collects ₵15 for every property they own.", w: 2 },
    maint: { n: "Server Maintenance", e: "🔧", d: "Everyone pays ₵20 for every upgrade they own (₵100 for a crown).", w: 1 },
    hop: { n: "Server Hop", e: "🔀", d: "Everyone’s pieces get shuffled around the board.", w: 1 },
    timrek: { n: "Timrek’s Takeover", e: "🦹", d: "Timrek takes the host chair on the priciest property anyone owns, and stays a while.", w: 2, tim: 1 },
    party: { n: "Party Time", e: "🎉", d: "Surprise minigame!", w: 2, mini: 1 },
    swap: { n: "Property Swap", e: "🔁", d: "Two players swap a random property.", w: 1 },
    jar: { n: "Jar Overflow", e: "🪙", d: "The bank drops ₵300 into the BAC jar.", w: 1, jar: 1 },
    home: { n: "Everyone Back in the Call!", e: "📞", d: "Everyone goes to Welcome In! and collects their pay.", w: 1 },
  };
  const CHAOS_IDS = Object.keys(CHAOS);
  /* MINIGAMES (the games themselves are in poly/mini.js). Every score is 0 to 100, higher is better.
     bot = what a bot usually scores at each level (Lurker, Regular, Committed). A game in progress keeps the NUMBER, so only ever ADD to the end. */
  const MINIS = [
    { id: "bridge", n: "Complete the Bridge", e: "🌉", bot: [30, 50, 68] },
    { id: "catch", n: "Bagel Catch", e: "🥯", bot: [35, 55, 70] },
    { id: "ironman", n: "Is That Ironman?", e: "🦸", bot: [30, 50, 66] },
    { id: "calllog", n: "Call Log", e: "🧠", bot: [25, 45, 62] },
    { id: "spoons", n: "Utensils Minus QC", e: "🥄", bot: [35, 55, 70] },
    { id: "clock", n: "Blind Stop", e: "⏱️", bot: [30, 50, 65] },
    { id: "run", n: "Beanstalk Barber Run", e: "🏃", bot: [30, 50, 66] },
    { id: "burger", n: "Sonic Cheeseburger Stack", e: "🍔", bot: [30, 50, 65] },
    { id: "rave", n: "Rave Rhythm", e: "🦈", bot: [35, 55, 70] },
    { id: "rngdle", n: "RNGdle Push Your Luck", e: "🎰", bot: [35, 45, 55] },
    { id: "shell", n: "Bagel Shell Game", e: "🥤", bot: [35, 50, 62] },
    { id: "count", n: "Count the Callers", e: "🔢", bot: [35, 55, 68] },
    { id: "golf", n: "Bagel Golf", e: "⛳", bot: [30, 48, 64] },
    { id: "train", n: "Harpy Express Switches", e: "🚂", bot: [30, 50, 66] },
    { id: "draw", n: "Hey, Look! Quick Draw", e: "⚡", bot: [40, 55, 68] },
  ];
  const DRAW = MINIS.findIndex(m => m.id === "draw");
  // minigame prizes by place, for each table size (ties share the better prize; a score of 0 wins nothing). The winner also gets an item when items are on.
  const MINI_PRIZES = { 2: [100, 0], 3: [100, 40, 0], 4: [100, 50, 20, 0], 5: [100, 60, 30, 0, 0], 6: [100, 60, 30, 0, 0, 0] };
  // bets: how they're settled. coin and dice are instant; rps (rock paper scissors), draw (quick draw) and mini (a random minigame) wait for both players to play
  const BET_GAMES = ["coin", "dice", "rps", "draw", "mini"];
  // the BAC die (speed rule): 1, 2 and 3 add to your roll, 📞 (4 and 5) = Mortimer calls you to the next property nobody owns after your move, 🚂 (6) = Harpy Express: move by one die or both
  const SPEED = ["", "1", "2", "3", "📞", "📞", "🚂"];
  // housing shortage: what the bank has
  const SHORT_H = 32, SHORT_C = 12;

  /* ---------- 4. SETTINGS ---------- */
  const LENGTHS = { quick: 20, std: 40, long: 80, classic: 0 };   // rounds; 0 = until one player is left (with a hard stop, see HARD_STOP)
  const HARD_STOP = 150;
  const DEFAULTS = { len: "classic", cash: 1500, auction: 1, bidMode: "open", jackpot: 0, bagels: 1, go: "bac", deal: 0, timrek: 1, jailRent: 1, firstLap: 0, evenBuild: 1, doubles3: 1, toBank: 0, aucMort: 1,
    bets: 1, mini: 0, chaos: 0, chaosEvery: 0, items: 0, speed: 0, ot: 0, shortage: 0, aucAll: 0, underdog: 0, homeBonus: 0, snake: 0, runin: 0, jarSeed: 0, tax: "flat", bail: 50, timLvl: 1, bagelRate: 1 };
  /* BACopoly 2.0 rules (a game started before 2.0 has none of these keys, so it plays exactly as before):
     bets      ⚔️ bet properties, cash or BAC Invites on a coin flip, high roll, rock paper scissors or a quick duel (on by default)
     mini      🎮 a minigame for everyone every N rounds (0 = off)          chaos   🌀 chaos events at the start of rounds (1 = on, 2 = every round)
     chaosEvery  2.1: with chaos 1, a chaos event every N rounds (2, 3, 5 or 10). A game from 2.0 has none, and chaos 1 is "sometimes" (about 2 rounds in 5)
     items     🎁 mystery boxes on the board, and items to use              speed   the BAC die: a third die (1, 2, 3, 📞 Mortimer, 🚂 Harpy Express)
     ot        overtime: from this round rent goes up (×1.5, then +0.5 every 10 rounds, up to ×4)
     shortage  only 32 upgrades and 12 crowns in the bank                   aucAll  every property goes to auction (nothing sells at list price)
     underdog  whoever is in last place gets double from Welcome In!       homeBonus  ₵50 for landing on your own property
     snake     ₵300 for rolling double 1s                                   runin   PVPHQ run-ins: land on someone and you both roll, loser pays ₵50
     jarSeed   the bank puts this much in the BAC jar (start, and every time it's emptied)
     tax       "flat" = the amount on the square, "pct" = 10% (Utensils Minus) or 5% (Do Not Use If Glowing) of what you're worth
     bail      what it costs to leave WAC          timLvl  Timrek: 0 chill, 1 normal, 2 terrible          bagelRate  bagels: 0 few, 1 normal, 2 lots */
  // bidMode: "open" = the bidding goes around the table and anyone can raise until everyone else drops out; "sealed" = everyone bids once, in secret.
  // A game started before open auctions existed has no bidMode, and keeps its sealed bids.
  const AUC_STEP = 10;   // open auctions: the smallest bid, and the smallest raise
  // toBank (house rule, off by default): a bankrupt player's properties go back on the market instead of to whoever they owed
  // aucMort (on by default): in an auction, whoever's turn it is to bid may sell upgrades and mortgage to raise the money first.
  //   It also covers landing on something you can't afford: raise the money the same way and buy it, so it never goes to auction.
  //   A game started before this rule existed has no aucMort, so it keeps the old way (bid only with the cash you have).
  const RULE_FLAGS = ["auction", "jackpot", "bagels", "timrek", "jailRent", "firstLap", "evenBuild", "doubles3", "toBank", "aucMort", "bets", "items", "speed", "shortage", "aucAll", "underdog", "homeBonus", "snake", "runin"];
  const PICKS = { mini: [0, 3, 5, 8, 10, 15], chaos: [0, 1, 2], chaosEvery: [0, 2, 3, 5, 10], ot: [0, 30, 50, 80], jarSeed: [0, 250, 500], bail: [50, 25, 100], timLvl: [1, 0, 2], bagelRate: [1, 0, 2] };   // the first value is the usual one
  // Welcome In! pays [when you pass it, when you land right on it]. bac = the BACopoly rule, classic = the board game, double = the house rule
  const GO_PAY = { bac: [100, 200], classic: [200, 200], double: [200, 400] };
  const COLORS = ["#ff5d73", "#4aa3ff", "#3ddc97", "#ffc857", "#b07cff", "#ff8a3c"];
  // quick chat: preset lines only (no free typing), sent as their number
  const EMOTES = ["Hey, look!", "Let’s run that back", "Enjoy the show", "That’s the BAC guarantee", "Never too incredible", "Wabadable approved", "Fiddlesticks", "So funny", "Is everyone stupid?", "Goober", "Welcome in!", "GG", "🥯", "😂", "😭", "🙏", "👀", "🔥", "Timrek the Terrible!", "Read the terms of service"];   // only ever add to the END (games send the number)
  const BAGEL_CHANCE = 0.45, BAGEL_ROUNDS = 3;   // a bagel turns up at the start of about every other round and stays for 3 rounds
  const BAGEL_RATE = [0.25, 0.45, 0.75];         // ...or less often / more often (bagelRate)
  /* Timrek the Terrible takes the host chair on someone's property: while he sits there it earns its owner nothing. Whoever lands on him either fights
     (one die: beat his number for a reward, and he leaves; he gets tougher every time he is beaten) or pays to agree to his terms and moves on.
     If nobody beats him he gets bored and leaves after a few rounds, then comes back later. */
  const TIM_FIRST = 3, TIM_CHANCE = 0.4, TIM_ROUNDS = 4, TIM_LOSS = 100, TIM_TERMS = 50;
  // timLvl: how often he shows up, how long he stays, what losing or paying costs, the roll you need (and the most it climbs to), the reward. [1] = the usual Timrek
  const TIMP = [{ ch: 0.25, r: 3, loss: 50, terms: 25, need: 2, max: 4, rew: 100 }, { ch: TIM_CHANCE, r: TIM_ROUNDS, loss: TIM_LOSS, terms: TIM_TERMS, need: 3, max: 5, rew: 150 }, { ch: 0.6, r: 6, loss: 150, terms: 100, need: 4, max: 5, rew: 200 }];
  const timP = s => TIMP[s.set.timLvl === undefined ? 1 : s.set.timLvl] || TIMP[1];
  const timNeed = s => Math.min(timP(s).max, timP(s).need + (s.timw || 0));   // roll 3+ to beat him, then 4+, then 5+
  const timReward = s => Math.min(timP(s).rew * 2, timP(s).rew + 50 * (s.timw || 0));
  const timLoss = s => timP(s).loss, timTerms = s => timP(s).terms;
  function cleanSet(o) {
    o = o || {}; const s = Object.assign({}, DEFAULTS);
    if (Object.prototype.hasOwnProperty.call(LENGTHS, o.len)) s.len = o.len;
    s.rounds = LENGTHS[s.len];
    if ([1000, 1500, 2000, 2500].includes(+o.cash)) s.cash = +o.cash;
    s.go = Object.prototype.hasOwnProperty.call(GO_PAY, o.go) ? o.go : o.goDouble ? "double" : DEFAULTS.go;
    RULE_FLAGS.forEach(k => { if (o[k] !== undefined) s[k] = o[k] ? 1 : 0; });
    if ([0, 1, 2, 3].includes(+o.deal)) s.deal = +o.deal;
    s.bidMode = o.bidMode === "sealed" ? "sealed" : "open";
    Object.keys(PICKS).forEach(k => { if (o[k] !== undefined && PICKS[k].includes(+o[k])) s[k] = +o[k]; });
    s.tax = o.tax === "pct" ? "pct" : "flat";
    return s;
  }

  /* ---------- 5. SMALL HELPERS ---------- */
  const clone = o => JSON.parse(JSON.stringify(o));
  const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const d6 = rng => 1 + Math.floor(rng() * 6);
  const alive = s => s.pl.map((p, i) => i).filter(i => !s.pl[i].out);
  const isOwnable = sq => OWN.includes(sq);
  let ACT_RNG = Math.random;
  const isV2 = s => Array.isArray(s.hw);   // a game started on 2.0 or later (older games keep playing by their old rules)   // the dice for the action being played (act() sets it), for the few steps that happen after the action's own code
  const cxOn = (s, k) => !!(s.cx && s.cx.k === k && s.cx.r === s.round);   // a chaos event that lasts for this round
  const otMult = s => (s.set.ot && s.round >= s.set.ot ? Math.min(4, 1.5 + 0.5 * Math.floor((s.round - s.set.ot) / 10)) : 1);
  const bailAmt = s => s.set.bail || 50;
  const staked = (s, sq) => !!(s.stk && s.stk[sq]);                     // riding on a bet that hasn't been played yet
  const groupStaked = (s, g) => GSQ[g].some(x => staked(s, x));
  const has = (p, k) => !!(p && p.it && p.it.includes(k));
  const half5 = v => Math.ceil(v / 2 / 5) * 5;
  // what player i pays for square sq right now (a 🏷️ Clearance Sale and a Bargain Coupon both halve it)
  function buyPrice(s, i, sq) { let v = SQ[sq].price; if (cxOn(s, "sale")) v = half5(v); if (has(s.pl[i], "coupon")) v = half5(v); return v; }
  // what one upgrade costs player i there (Hard Hat = free, 🏗️ Construction Boom = half)
  function upCost(s, i, sq) { if (has(s.pl[i], "hat")) return 0; const h = GROUPS[SQ[sq].g].house; return cxOn(s, "boom") ? half5(h) : h; }
  function taxOf(s, i, q) { return s.set.tax === "pct" ? Math.max(10, Math.round(worth(s, i) * (q.amt >= 200 ? 0.1 : 0.05) / 5) * 5) : q.amt; }
  // housing shortage: upgrades (levels 1-4) and crowns (level 5) still in the bank
  function bankUps(s) { let h = 0, c = 0; for (let x = 0; x < 40; x++) { const l = s.lvl[x]; if (l === 5) c++; else h += l; } return { h: SHORT_H - h, c: SHORT_C - c }; }
  // player i pays as much of amt as they have (never into debt): for chaos events and items
  function takeUpTo(s, i, to, amt, why) {
    amt = Math.max(0, Math.min(Math.round(amt), s.pl[i].cash)); if (!amt) return 0;
    s.pl[i].cash -= amt; if (to >= 0) s.pl[to].cash += amt; else if (s.set.jackpot && to === -1) s.pot += amt;
    ev(s, { k: "pay", p: i, to, amt, why }); return amt;
  }
  const groupFull = (own, g, i) => GSQ[g].every(x => own[x] === i);
  const unmortCost = sq => Math.ceil(SQ[sq].price / 2 * 1.1);
  const mortFee = sq => Math.ceil(SQ[sq].price / 20);   // 10% of the mortgage value, paid by whoever receives a mortgaged property in a trade
  function ev(s, e) { e.n = s.evn++; s.evs.push(e); if (s.evs.length > 80) s.evs.splice(0, s.evs.length - 80); tally(s, e); }
  // each player's running numbers for the game (pl[i].st): read at the end for XP and achievements (see 11. PROGRESS)
  function tally(s, e) {
    const inc = (i, k) => { const p = s.pl[i]; if (p && p.st) p.st[k] = (p.st[k] || 0) + 1; };
    switch (e.k) {
      case "set": inc(e.p, "sets"); break;
      case "build": inc(e.p, "ups"); if (e.lvl === 5) inc(e.p, "crown"); break;
      case "timbeat": inc(e.p, "tim"); break;
      case "bagel": if (e.b === "gold" || e.b === "blessed") inc(e.p, "bagel"); break;
      case "trade": inc(e.p, "trades"); inc(e.to, "trades"); break;
      case "won": inc(e.p, "auc"); break;
      case "jail": inc(e.p, "jail"); break;
      case "roll": if (e.d && e.d[0] === e.d[1]) inc(e.p, "dbl"); break;
      case "owe": if (s.pl[e.p] && s.pl[e.p].st) s.pl[e.p].st.owed = 1; break;
      case "bankrupt": if (e.by >= 0) inc(e.by, "ko"); break;
      case "minires": e.res.forEach(r => { if (r[3] === 0 && r[1] > 0) inc(r[0], "minis"); }); break;
      case "betres": if (e.w >= 0) { inc(e.w, "bets"); if (e.g === "rps") inc(e.w, "rpsw"); const p = s.pl[e.w]; if (p && p.st) p.st.betbig = Math.max(p.st.betbig || 0, e.val || 0); } break;
      case "triples": inc(e.p, "tri"); break;
      case "runin": if (e.w >= 0) inc(e.w, "runin"); break;
      case "ironblock": inc(e.p, "iron"); break;
    }
  }
  function worth(s, i) {
    let w = s.pl[i].cash;
    OWN.forEach(x => { if (s.own[x] === i) w += (s.mort[x] ? SQ[x].price / 2 : SQ[x].price) + (SQ[x].t === "p" ? s.lvl[x] * GROUPS[SQ[x].g].house : 0); });
    (s.duels || []).forEach(d => { if (d.from === i) w += d.esc[0]; if (d.to === i) w += d.esc[1]; });
    return Math.round(w);
  }
  function rentOf(s, sq, dsum) {
    const o = s.own[sq], q = SQ[sq];
    if (o < 0 || s.mort[sq] || (s.tim && s.tim.sq === sq)) return 0;
    if (cxOn(s, "strike")) return 0;
    let r = 0;
    if (q.t === "p") { const l = s.lvl[sq]; r = l ? q.rent[l] : q.rent[0] * (groupFull(s.own, q.g, o) ? 2 : 1); }
    else if (q.t === "rr") r = RR_RENT[RR.filter(x => s.own[x] === o).length];
    else if (q.t === "ut") r = (dsum || 7) * (UT.every(x => s.own[x] === o) ? 10 : 4);
    return rentMod(s, r);
  }
  // overtime and a 💸 Rent Frenzy push rent up
  function rentMod(s, r) { const m = otMult(s) * (cxOn(s, "frenzy") ? 2 : 1); return m === 1 ? r : Math.round(r * m); }

  /* ---------- 6. MONEY ---------- */
  // to: a player index, -1 = the bank, -2 = split evenly between every other player still in the game
  function transfer(s, i, to, amt, why) {
    const p = s.pl[i]; p.cash -= amt;
    if (to >= 0) { s.pl[to].cash += amt; if (why === "rent") { const st = s.pl[to].st; st.rent += amt; st.big = Math.max(st.big, amt); } }
    else if (to === -2) { const o = alive(s).filter(j => j !== i), each = Math.floor(amt / Math.max(1, o.length)); o.forEach(j => { s.pl[j].cash += each; }); }
    else if (s.set.jackpot && (why === "tax" || why === "card" || why === "bail" || why === "tim")) s.pot += amt;
    ev(s, { k: "pay", p: i, to, amt, why });
  }
  // Player i pays amt. If they can't, they go into debt (phase "owe") until they raise the money or go bankrupt. Returns true if it was paid right away.
  function charge(s, i, to, amt, why, then) {
    amt = Math.max(0, Math.round(amt)); if (!amt) return true;
    if (s.pl[i].cash >= amt) { transfer(s, i, to, amt, why); return true; }
    s.debt = { p: i, to, amt, why, then: then || null }; s.ph = "owe";
    ev(s, { k: "owe", p: i, to, amt, why });
    return false;
  }

  /* ---------- 7. MOVING AND LANDING ---------- */
  const goMode = s => s.set.go || (s.set.goDouble ? "double" : "classic");   // games started before v1.1 keep their old Welcome In! rule
  function salary(s, i, landed) {
    let amt = (GO_PAY[goMode(s)] || GO_PAY.classic)[landed ? 1 : 0], ud = 0;
    if (cxOn(s, "payday")) amt *= 2;
    if (s.set.underdog && alive(s).length > 1) { const w = worth(s, i); if (alive(s).every(j => j === i || worth(s, j) > w)) { amt *= 2; ud = 1; } }   // last place gets double
    s.pl[i].cash += amt; s.pl[i].st.laps++; ev(s, Object.assign({ k: "go", p: i, amt, land: landed ? 1 : 0 }, ud ? { ud: 1 } : {}));
  }
  function moveBy(s, i, n, rng, viaDice) {
    const p = s.pl[i], from = p.pos, to = ((from + n) % 40 + 40) % 40;
    if (n > 0 && to < from) salary(s, i, to === 0);
    p.pos = to; ev(s, { k: "move", p: i, from, to, d: n, dice: viaDice ? 1 : 0 });   // d = steps (negative = backwards). Not "n": every event's n is its number
    land(s, i, rng, viaDice, 0);
  }
  function moveTo(s, i, to, rng, mult) {
    const p = s.pl[i], from = p.pos;
    if (to <= from) salary(s, i, to === 0);
    p.pos = to; ev(s, { k: "move", p: i, from, to, d: ((to - from) % 40 + 40) % 40 || 40 });
    land(s, i, rng, false, mult || 0);
  }
  // house rule "first lap": nobody buys until they have been around the board once
  const canBuy = (s, i) => !(s.set.firstLap && !s.pl[i].st.laps);
  function toJail(s, i) { const p = s.pl[i], from = p.pos; p.pos = 10; p.jail = 1; p.dbl = 0; s.again = 0; if (s.callMv) s.callMv = 0; ev(s, { k: "jail", p: i, from }); }
  // backwards to a square (a card): no pay for passing Welcome In!
  function moveBack(s, i, to, rng) { const n = (s.pl[i].pos - to + 40) % 40; return moveBy(s, i, -(n || 40), rng, false); }
  function grabBagel(s, i) {
    const b = s.bagel, p = s.pl[i]; s.bagel = null;
    if (b.k === "gold") { p.cash += 100; ev(s, { k: "bagel", p: i, b: "gold", amt: 100 }); }
    else if (b.k === "red") {
      if (b.b) { p.cash += 250; ev(s, { k: "bagel", p: i, b: "blessed", amt: 250 }); }
      else { const amt = Math.min(75, p.cash); p.cash -= amt; ev(s, { k: "bagel", p: i, b: "red", amt }); }
    } else { p.frz = 1; ev(s, { k: "bagel", p: i, b: "ice" }); }
  }
  function land(s, i, rng, viaDice, mult) {
    const p = s.pl[i], sq = p.pos, q = SQ[sq];
    if (s.set.runin && viaDice) runIn(s, i, rng);
    if (s.bagel && s.bagel.sq === sq) grabBagel(s, i);
    if (s.drops && s.drops.length) grabDrops(s, i, rng);
    if (s.tim && s.tim.sq === sq) { s.ph = "tim"; ev(s, { k: "timmeet", p: i, sq, need: timNeed(s), amt: timReward(s) }); return; }
    if (q.t === "go") { /* already paid in salary() */ }
    else if (q.t === "p" || q.t === "rr" || q.t === "ut") {
      const o = s.own[sq];
      if (o < 0) {
        if (!canBuy(s, i)) { ev(s, { k: "lap1", p: i, sq }); return finish(s); }
        if (s.set.aucAll && s.set.auction) return startAuction(s, i, sq, 1);   // house rule: everything goes to auction
        s.ph = "buy"; return;
      }
      if (o === i) { if (s.set.homeBonus) { p.cash += 50; ev(s, { k: "home", p: i, sq, amt: 50 }); } }
      else if (!s.mort[sq] && s.set.jailRent === 0 && s.pl[o].jail) { ev(s, { k: "norent", p: i, o, sq }); return finish(s); }
      else if (!s.mort[sq]) {
        let r;
        if (q.t === "ut" && mult === 10) { const a = d6(rng), b = d6(rng); ev(s, { k: "roll2", p: i, d: [a, b] }); r = cxOn(s, "strike") || (s.tim && s.tim.sq === sq) ? 0 : rentMod(s, (a + b) * 10); }
        else r = rentOf(s, sq, s.dsum || (s.dice[0] + s.dice[1])) * (mult === 2 ? 2 : 1);
        if (r > 0 && cxOn(s, "ironman") && s.cx.p === i) { ev(s, { k: "ironround", p: i, o, sq, amt: r }); r = 0; }
        else if (r > 0 && has(p, "iron")) { p.it.splice(p.it.indexOf("iron"), 1); ev(s, { k: "ironblock", p: i, o, sq, amt: r }); r = 0; }
        if (r > 0 && !charge(s, i, o, r, "rent")) return;
      }
    }
    else if (q.t === "tax") { if (!charge(s, i, -1, taxOf(s, i, q), "tax")) return; }
    else if (q.t === "rng" || q.t === "gc") { drawCard(s, i, q.t, rng); return; }
    else if (q.t === "gojail") toJail(s, i);
    else if (q.t === "afk" && s.set.jackpot && s.pot > 0) { const amt = s.pot; s.pot = s.set.jarSeed || 0; p.cash += amt; ev(s, { k: "pot", p: i, amt }); }
    finish(s);
  }
  // PVPHQ run-in: you land where another piece stands, you both roll one die, and the lower roll pays ₵50 (as much as they have)
  function runIn(s, i, rng) {
    const sq = s.pl[i].pos; if (sq === 10) return;
    const o = alive(s).find(j => j !== i && s.pl[j].pos === sq); if (o === undefined) return;
    const a = d6(rng), b = d6(rng), w = a > b ? i : b > a ? o : -1;
    let amt = 0; if (w >= 0) { const l = w === i ? o : i; amt = Math.min(50, s.pl[l].cash); s.pl[l].cash -= amt; s.pl[w].cash += amt; }
    ev(s, { k: "runin", p: i, o, d: [a, b], w, amt });
  }
  // items
  function itemPool(s) { return ITEM_IDS.filter(k => !(ITEMS[k].tim && !s.set.timrek) && !(k === "coupon" && s.set.aucAll)); }
  function randItem(s, rng) { const pool = itemPool(s), tot = pool.reduce((a, k) => a + ITEMS[k].w, 0); let r = rng() * tot; for (const k of pool) { r -= ITEMS[k].w; if (r < 0) return k; } return pool[0]; }
  function giveItem(s, i, rng, why, k) {
    const p = s.pl[i]; p.it = p.it || [];
    if (p.it.length >= ITEM_MAX) { p.cash += 50; ev(s, { k: "itemfull", p: i, amt: 50 }); return null; }   // pockets full: ₵50 instead
    k = k || randItem(s, rng); p.it.push(k); ev(s, { k: "itemget", p: i, it: k, why }); return k;
  }
  // extra things lying on the board (s.drops): golden bagels from 🌧️ Bagel Rain and 🎁 mystery boxes
  function grabDrops(s, i, rng) {
    const sq = s.pl[i].pos, here = s.drops.filter(d => d.sq === sq); if (!here.length) return;
    s.drops = s.drops.filter(d => d.sq !== sq);
    here.forEach(d => { if (d.k === "box") giveItem(s, i, rng, "box"); else { s.pl[i].cash += 100; ev(s, { k: "bagel", p: i, b: "gold", amt: 100, x: 1 }); } });
  }
  function dropSpot(s, rng) {
    const taken = s.pl.filter(p => !p.out).map(p => p.pos), busy = (s.drops || []).map(d => d.sq);
    const spots = SQ.map((q, k) => k).filter(k => k % 10 !== 0 && !taken.includes(k) && !busy.includes(k) && !(s.tim && s.tim.sq === k) && !(s.bagel && s.bagel.sq === k));
    return spots.length ? spots[Math.floor(rng() * spots.length)] : -1;
  }
  function drawCard(s, i, deck, rng) {
    const d = s.decks[deck], c = d.shift(), fx = CARDS[deck][c].fx, p = s.pl[i];
    if (fx.k !== "goo") d.push(c);
    ev(s, { k: "card", p: i, deck, c });
    if (fx.k === "adv") return moveTo(s, i, fx.to, rng, 0);
    if (fx.k === "near") { const list = fx.t === "rr" ? RR : UT; let to = list.find(x => x > p.pos); if (to === undefined) to = list[0]; return moveTo(s, i, to, rng, fx.t === "rr" ? 2 : 10); }
    if (fx.k === "back") return moveBy(s, i, -fx.n, rng, false);
    if (fx.k === "goback") return moveBack(s, i, fx.to, rng);
    if (fx.k === "nearback") { const list = fx.t === "rr" ? RR : UT; let to = list.slice().reverse().find(x => x < p.pos); if (to === undefined) to = list[list.length - 1]; return moveBack(s, i, to, rng); }
    if (fx.k === "fwd") return moveBy(s, i, fx.n, rng, false);
    if (fx.k === "jail") toJail(s, i);
    else if (fx.k === "cash") { if (fx.amt > 0) { p.cash += fx.amt; ev(s, { k: "get", p: i, amt: fx.amt }); } else if (!charge(s, i, -1, -fx.amt, "card")) return; }
    else if (fx.k === "each") { const o = alive(s).filter(j => j !== i).length; if (o && !charge(s, i, -2, fx.amt * o, "card")) return; }
    else if (fx.k === "from") alive(s).filter(j => j !== i).forEach(j => { const amt = Math.min(fx.amt, s.pl[j].cash); if (amt) { s.pl[j].cash -= amt; p.cash += amt; ev(s, { k: "pay", p: j, to: i, amt, why: "gift" }); } });
    else if (fx.k === "rep") { let h = 0, m = 0; OWN.forEach(x => { if (s.own[x] === i) { if (s.lvl[x] === 5) m++; else h += s.lvl[x]; } }); if (!charge(s, i, -1, h * fx.h + m * fx.m, "card")) return; }
    else if (fx.k === "goo") p.goo[deck === "rng" ? 0 : 1]++;
    else if (fx.k === "frz") { p.frz = 2; ev(s, { k: "skip", p: i }); }   // 2 = AFK (1 = frozen by a winter bagel)
    else if (fx.k === "all") { alive(s).forEach(j => { s.pl[j].cash += fx.amt; }); ev(s, { k: "allget", amt: fx.amt }); }
    else if (fx.k === "again") { if (!p.jail) { s.again = 1; ev(s, { k: "again", p: i }); } }
    else if (fx.k === "item") { if (s.set.items) giveItem(s, i, rng, "card"); else { p.cash += fx.amt; ev(s, { k: "get", p: i, amt: fx.amt }); } }
    else if (fx.k === "give") giveItem(s, i, rng, "card", fx.it);
    else if (fx.k === "allpay") alive(s).forEach(j => takeUpTo(s, j, -1, fx.amt, "card"));
    else if (fx.k === "rich") { const o = alive(s).filter(j => j !== i).sort((a, b) => worth(s, b) - worth(s, a) || a - b)[0]; if (o !== undefined && !charge(s, i, o, fx.amt, "card")) return; }
    else if (fx.k === "bagel") {
      const sq = s.set.bagels && !s.bagel ? bagelSpot(s, rng) : -1;   // bagels off, or one is already out: take ₵50 instead
      if (sq >= 0) { s.bagel = { sq, k: "gold", b: 0, r: BAGEL_ROUNDS }; ev(s, { k: "bagelup", sq, b: "gold" }); }
      else { p.cash += 50; ev(s, { k: "get", p: i, amt: 50 }); }
    }
    else if (fx.k === "tim") {
      const own = OWN.filter(x => SQ[x].t === "p" && s.own[x] >= 0 && !s.pl[s.own[x]].out).sort((a, b) => SQ[b].price - SQ[a].price || b - a);
      if (s.set.timrek && !s.tim && own.length) timPlace(s, own[0]); else ev(s, { k: "timnone" });
    }
    finish(s);
  }
  // the current player's move is fully dealt with: roll again after doubles, otherwise wait for "end turn"
  function finish(s) {
    if (s.ph === "over") return;
    const p = s.pl[s.cur]; if (p.out) return;
    if (s.callMv) { s.callMv = 0; if (!p.jail) return callMove(s, s.cur); }
    s.ph = s.again && !p.jail ? "roll" : "end";
  }
  // 📞 on the BAC die: after the move, Mortimer calls you on to the next property nobody owns (if they're all owned: the next one you'd pay rent on)
  function callMove(s, i) {
    const p = s.pl[i], from = p.pos; let to = -1;
    for (let k = 1; k < 40 && to < 0; k++) { const x = (from + k) % 40; if (isOwnable(x) && s.own[x] < 0) to = x; }
    for (let k = 1; k < 40 && to < 0; k++) { const x = (from + k) % 40; if (isOwnable(x) && s.own[x] >= 0 && s.own[x] !== i && !s.mort[x] && !s.pl[s.own[x]].out) to = x; }
    if (to < 0) { ev(s, { k: "callnone", p: i }); s.ph = s.again && !p.jail ? "roll" : "end"; return; }
    ev(s, { k: "callmv", p: i, to });
    moveTo(s, i, to, ACT_RNG, 0);
  }
  function setCheck(s, i, sq) { const q = SQ[sq]; if (q && q.t === "p" && groupFull(s.own, q.g, i)) ev(s, { k: "set", p: i, g: q.g }); }

  /* ---------- 8. TURNS, ROUNDS, THE END ---------- */
  function bagelTick(s, rng) {
    if (!s.set.bagels) return;
    if (s.bagel) { if (--s.bagel.r <= 0) { ev(s, { k: "bagelgone", sq: s.bagel.sq }); s.bagel = null; } return; }
    if (rng() >= (s.set.bagelRate === undefined ? BAGEL_CHANCE : BAGEL_RATE[s.set.bagelRate] || BAGEL_CHANCE)) return;
    const sq = bagelSpot(s, rng), r = rng(); if (sq < 0) return;
    const k = r < 0.7 ? "gold" : r < 0.92 ? "red" : "ice";
    s.bagel = { sq, k, b: k === "red" && rng() < 0.15 ? 1 : 0, r: BAGEL_ROUNDS };
    ev(s, { k: "bagelup", sq, b: k });
  }
  function bagelSpot(s, rng) {
    const taken = s.pl.filter(p => !p.out).map(p => p.pos), busy = (s.drops || []).map(d => d.sq);
    const spots = SQ.map((q, k) => k).filter(k => k % 10 !== 0 && !taken.includes(k) && !busy.includes(k) && !(s.tim && s.tim.sq === k));
    return spots.length ? spots[Math.floor(rng() * spots.length)] : -1;
  }
  function timPlace(s, sq, extra) { s.tim = { sq, r: timP(s).r + (extra || 0) }; ev(s, { k: "timup", sq, o: s.own[sq] }); }
  function timTick(s, rng) {
    if (!s.set.timrek) return;
    if (s.tim) { if (--s.tim.r <= 0) { ev(s, { k: "timleave", sq: s.tim.sq }); s.tim = null; s.timcd = 2 + Math.floor(rng() * 3); } return; }
    if ((s.timcd || 0) > 0) { s.timcd--; return; }
    if (s.round < TIM_FIRST || rng() >= timP(s).ch) return;
    const taken = s.pl.filter(p => !p.out).map(p => p.pos);
    const spots = OWN.filter(x => SQ[x].t === "p" && s.own[x] >= 0 && !s.pl[s.own[x]].out && !taken.includes(x) && !(s.bagel && s.bagel.sq === x));
    if (spots.length) timPlace(s, spots[Math.floor(rng() * spots.length)]);
  }
  // after facing Timrek: no rent this time (he had the chair); an unowned property can still be bought
  function afterTim(s, sq) { if (s.own[sq] < 0 && canBuy(s, s.cur)) { s.ph = "buy"; return; } finish(s); }
  // a game that ends with no winner: everybody left, or (online) nobody made a move for a long time. Nothing counts from it.
  function abandon(s, why) {
    if (s.ph === "over") return s;
    s.win = -1; s.ph = "over"; s.auc = null; s.debt = null; s.trades = []; if (why === "idle") s.idle = 1;
    ev(s, { k: "win", p: -1, why: why || "left" });
    return s;
  }
  function endByWorth(s, why) {
    const al = alive(s).sort((a, b) => worth(s, b) - worth(s, a) || s.pl[b].cash - s.pl[a].cash || a - b);
    al.forEach((i, k) => { s.pl[i].place = k + 1; });
    s.win = al[0]; s.ph = "over"; s.auc = null; s.debt = null; s.trades = []; s.bagel = null; s.tim = null;
    ev(s, { k: "win", p: al[0], why: why || "rounds", nw: al.map(i => [i, worth(s, i)]) });
  }
  function nextTurn(s, rng) {
    const n = s.pl.length; let i = s.cur, wrapped = false;
    s.pl[i].dbl = 0; s.again = 0;
    if (alive(s).length < 2) return;
    for (let k = 0; k < 3 * n + 3; k++) {
      i = (i + 1) % n; if (i === s.first) wrapped = true;
      if (s.pl[i].out) continue;
      if (wrapped && !s._w) {   // a new round starts
        s._w = 1; s.round++; ev(s, { k: "round", r: s.round });
        const lim = s.set.rounds || HARD_STOP;
        if (s.round > lim) { delete s._w; endByWorth(s, "rounds"); return; }
        bagelTick(s, rng); timTick(s, rng); roundExtras(s, rng);
      }
      if (s.pl[i].frz) { const afk = s.pl[i].frz === 2 ? 1 : 0; s.pl[i].frz = 0; ev(s, { k: "frozen", p: i, afk }); continue; }
      break;
    }
    delete s._w;
    s.cur = i; s.ph = "roll"; s.turns++;
    const al = alive(s).length, old = s.trades.length;
    s.trades = s.trades.filter(t => s.turns - t.t < 3 * al);   // offers nobody answered for 3 rounds expire
    if (s.trades.length !== old) ev(s, { k: "expired" });
    if (s.miniGo) { delete s.miniGo; if (miniStart(s, rng)) return; }   // the round opens with a minigame (its end announces the turn)
    ev(s, { k: "turn", p: i });
  }
  /* ---------- 8b. 2.0: what happens when a round starts ---------- */
  function roundExtras(s, rng) {
    if (Array.isArray(s.hw)) { s.hw.push(s.pl.map((p, i) => (p.out ? 0 : worth(s, i)))); if (s.hw.length > 160) s.hw.shift(); }   // for the 📈 chart
    if (s.set.ot && s.round >= s.set.ot && (s.round - s.set.ot) % 10 === 0 && s.round - s.set.ot <= 50) ev(s, { k: "ot", m: otMult(s) });
    if (s.drops) dropTick(s, rng);
    if (s.set.chaos) chaosTick(s, rng);
    if (s.duels && s.duels.length) duelTick(s, rng);
    if (s.ph !== "over" && (miniDue(s) || s.miniNow)) s.miniGo = 1;
    if (s.miniNow) s.miniNow = 0;
  }
  function dropTick(s, rng) {
    s.drops.forEach(d => { d.r--; });
    const gone = s.drops.filter(d => d.r <= 0);
    if (gone.length) { s.drops = s.drops.filter(d => d.r > 0); ev(s, { k: "dropgone", sqs: gone.map(d => d.sq) }); }
    if (s.set.items && s.drops.filter(d => d.k === "box").length < 2 && rng() < BOX_CHANCE) { const sq = dropSpot(s, rng); if (sq >= 0) { s.drops.push({ sq, k: "box", r: BOX_ROUNDS }); ev(s, { k: "dropup", sqs: [sq], b: "box" }); } }
  }
  // 🌀 chaos events
  function chaosTick(s, rng) {
    if (s.cx && s.cx.r < s.round) s.cx = null;
    if (s.round < 2) return;
    const every = s.set.chaos === 1 ? s.set.chaosEvery | 0 : 0;
    if (every > 1) { if ((s.round - 1) % every) return; }   // every N rounds: round N+1, 2N+1... (never the first)
    else if (s.set.chaos !== 2 && rng() >= 0.4) return;     // "sometimes" (games from 2.0)
    const last = s.cxl || [], ok = CHAOS_IDS.filter(k => { const c = CHAOS[k]; return !last.includes(k) && !(c.tim && !s.set.timrek) && !(c.items && !s.set.items) && !(c.jar && !s.set.jackpot) && !(c.mini && !s.set.mini); });
    if (!ok.length) return;
    const tot = ok.reduce((a, k) => a + CHAOS[k].w, 0); let r = rng() * tot, k = ok[0];
    for (const id of ok) { r -= CHAOS[id].w; if (r < 0) { k = id; break; } }
    s.cxl = last.concat(k).slice(-5);   // no repeats for a few rounds
    applyChaos(s, k, rng);
  }
  function applyChaos(s, k, rng) {
    const al = alive(s), e = { k: "chaos", c: k }, byWorth = al.slice().sort((a, b) => worth(s, b) - worth(s, a) || a - b);
    if (CHAOS[k].r) s.cx = { k, r: s.round };
    if (k === "ironman") { s.cx.p = al[Math.floor(rng() * al.length)]; e.p = s.cx.p; }
    ev(s, e);
    if (k === "rain" || k === "boxes") {
      s.drops = s.drops || []; const sqs = [];
      for (let n = 0; n < 3; n++) { const sq = dropSpot(s, rng); if (sq < 0) break; s.drops.push({ sq, k: k === "rain" ? "gold" : "box", r: k === "rain" ? 3 : BOX_ROUNDS }); sqs.push(sq); }
      if (sqs.length) ev(s, { k: "dropup", sqs, b: k === "rain" ? "gold" : "box" });
    }
    else if (k === "robin" && al.length > 1) { const rich = byWorth[0], amt = Math.min(200, s.pl[rich].cash), o = al.filter(j => j !== rich), each = Math.floor(amt / o.length); if (each > 0) { s.pl[rich].cash -= each * o.length; o.forEach(j => { s.pl[j].cash += each; }); ev(s, { k: "pay", p: rich, to: -2, amt: each * o.length, why: "chaos" }); } }
    else if (k === "bank") { const poor = byWorth[byWorth.length - 1]; s.pl[poor].cash += 300; ev(s, { k: "get", p: poor, amt: 300 }); }
    else if (k === "gift" && al.length > 1) { const amts = al.map(j => Math.min(50, s.pl[j].cash)); al.forEach((j, n) => { const to = al[(n + 1) % al.length]; if (amts[n]) { s.pl[j].cash -= amts[n]; s.pl[to].cash += amts[n]; ev(s, { k: "pay", p: j, to, amt: amts[n], why: "chaos" }); } }); }
    else if (k === "stocks") al.forEach(j => { const n = OWN.filter(x => s.own[x] === j).length; if (n) { s.pl[j].cash += 15 * n; ev(s, { k: "get", p: j, amt: 15 * n }); } });
    else if (k === "maint") al.forEach(j => { let v = 0; OWN.forEach(x => { if (s.own[x] === j) v += s.lvl[x] === 5 ? 100 : 20 * s.lvl[x]; }); if (v) takeUpTo(s, j, -1, v, "chaos"); });
    else if (k === "hop") {
      const who = al.filter(j => !s.pl[j].jail), from = who.map(j => s.pl[j].pos), to = shuffle(from.slice(), rng);
      if (who.length > 1 && to.every((x, n) => x === from[n])) to.push(to.shift());   // make sure somebody moves
      const moves = []; who.forEach((j, n) => { if (to[n] !== from[n]) { s.pl[j].pos = to[n]; moves.push([j, from[n], to[n]]); } });
      ev(s, { k: "hop", moves });
    }
    else if (k === "timrek") { const own = OWN.filter(x => SQ[x].t === "p" && s.own[x] >= 0 && !s.pl[s.own[x]].out).sort((a, b) => SQ[b].price - SQ[a].price || b - a); if (own.length && !(s.tim && s.tim.sq === own[0])) timPlace(s, own[0], 2); }
    else if (k === "party") s.miniNow = 1;
    else if (k === "swap") {
      const free = j => OWN.filter(x => s.own[x] === j && !staked(s, x) && !(SQ[x].t === "p" && GSQ[SQ[x].g].some(y => s.lvl[y])));
      const pool = shuffle(al.filter(j => free(j).length), rng);
      if (pool.length >= 2) {
        const a = pool[0], b = pool[1], fa = free(a), fb = free(b), x = fa[Math.floor(rng() * fa.length)], y = fb[Math.floor(rng() * fb.length)];
        s.own[x] = b; s.own[y] = a; ev(s, { k: "pswap", a: [a, x], b: [b, y] }); setCheck(s, a, y); setCheck(s, b, x);
      } else ev(s, { k: "chaosnone" });
    }
    else if (k === "jar") { s.pot += 300; ev(s, { k: "jarup", amt: 300 }); }
    else if (k === "home") al.forEach(j => { const p = s.pl[j]; if (p.jail || p.pos === 0) return; const from = p.pos; p.pos = 0; ev(s, { k: "move", p: j, from, to: 0, d: 40 - from, tele: 1 }); salary(s, j, true); });
  }
  // 🎮 minigames: the whole table plays the same game (same seed), everyone sends a score, the podium pays out
  function miniDue(s) { const n = s.set.mini; return !!n && s.round >= 2 && (s.round - 2) % n === 0; }
  function miniStart(s, rng) {
    const al = alive(s); if (al.length < 2) return false;
    const last = s.mlast || [], pool = MINIS.map((m, k) => k).filter(k => !last.includes(k));
    const g = pool[Math.floor(rng() * pool.length)];
    s.mlast = last.concat(g).slice(-Math.min(8, MINIS.length - 2));
    s.mini = { g, seed: Math.floor(rng() * 2e9), need: al, sc: {}, r: s.round }; s.ph = "mini";
    ev(s, { k: "minigo", g, seed: s.mini.seed, p: s.cur });
    return true;
  }
  const miniPrizes = n => MINI_PRIZES[Math.max(2, Math.min(6, n))];
  function miniEnd(s, rng) {
    const m = s.mini; s.mini = null;
    const rows = m.need.filter(i => !s.pl[i].out).map(i => [i, m.sc[i] || 0]).sort((a, b) => b[1] - a[1] || a[0] - b[0]), prizes = miniPrizes(rows.length);
    let place = 0;
    const res = rows.map(([i, v], k) => { if (k && v < rows[k - 1][1]) place = k; const amt = v > 0 ? prizes[place] || 0 : 0; return [i, v, amt, place]; });
    res.forEach(r => { if (r[2]) s.pl[r[0]].cash += r[2]; });
    ev(s, { k: "minires", g: m.g, res });
    if (s.set.items) res.filter(r => r[3] === 0 && r[1] > 0).forEach(r => giveItem(s, r[0], rng, "mini"));
    s.ph = "roll"; ev(s, { k: "turn", p: s.cur });
  }
  // ⚔️ bets. The winner takes what the loser put up. Coin flips and high rolls happen the moment a bet is accepted; rock paper scissors,
  // quick draws and minigames wait for both players, with both stakes held (cash set aside, properties locked) until it's played.
  function stakeVal(x) { return x.c + x.p.reduce((a, sq) => a + SQ[sq].price, 0) + 50 * (x.j[0] + x.j[1]); }
  function handProps(s, to, list) { list.forEach(sq => { s.own[sq] = to; if (s.stk) delete s.stk[sq]; }); list.forEach(sq => setCheck(s, to, sq)); }
  function betWin(s, t, w, extra) {   // instant bets (coin, dice): straight from one player to the other
    const l = w === t.from ? t.to : t.from, x = w === t.from ? t.get : t.give;
    s.pl[l].cash -= x.c; s.pl[w].cash += x.c;
    s.pl[l].goo[0] -= x.j[0]; s.pl[l].goo[1] -= x.j[1]; s.pl[w].goo[0] += x.j[0]; s.pl[w].goo[1] += x.j[1];
    handProps(s, w, x.p);
    ev(s, Object.assign({ k: "betres", id: t.id, p: t.from, to: t.to, g: t.bet, w, val: stakeVal(t.give) + stakeVal(t.get), give: t.give, get: t.get }, extra));
    const before = s.trades.length; s.trades = s.trades.filter(y => !tradeErr(s, y)); if (s.trades.length !== before) ev(s, { k: "expired" });
  }
  function duelEnd(s, d, w, extra) {
    s.duels = s.duels.filter(x => x !== d);
    const l = w === d.from ? d.to : d.from, x = w === d.from ? d.get : d.give;
    s.pl[w].cash += d.esc[0] + d.esc[1];   // both cash stakes
    s.pl[w].goo[0] += d.give.j[0] + d.get.j[0]; s.pl[w].goo[1] += d.give.j[1] + d.get.j[1];   // both sides' BAC Invites
    d.give.p.concat(d.get.p).forEach(sq => { if (s.stk) delete s.stk[sq]; });
    if (!s.pl[l].out) handProps(s, w, x.p);
    ev(s, Object.assign({ k: "betres", id: d.id, p: d.from, to: d.to, g: d.g, mg: d.mg, w, val: stakeVal(d.give) + stakeVal(d.get), give: d.give, get: d.get }, extra));
    const before = s.trades.length; s.trades = s.trades.filter(y => !tradeErr(s, y)); if (s.trades.length !== before) ev(s, { k: "expired" });
  }
  function duelCheck(s, d, rng) {
    const a = d.picks[d.from], b = d.picks[d.to]; if (a === undefined || b === undefined) return;
    if (d.g === "rps") {
      if (a === b) { d.ties = (d.ties || 0) + 1; if (d.ties >= 3) return duelEnd(s, d, rng() < 0.5 ? d.from : d.to, { picks: [a, b], coin: 1 }); d.picks = {}; ev(s, { k: "dtie", id: d.id, picks: [a, b] }); return; }
      return duelEnd(s, d, (a - b + 3) % 3 === 1 ? d.from : d.to, { picks: [a, b] });
    }
    if (a === b) return duelEnd(s, d, rng() < 0.5 ? d.from : d.to, { picks: [a, b], coin: 1 });
    duelEnd(s, d, a > b ? d.from : d.to, { picks: [a, b] });
  }
  // a duel nobody finished after 3 rounds: whoever played wins it, or a coin flip if neither did
  function duelTick(s, rng) {
    const lim = 3 * Math.max(2, alive(s).length);
    s.duels.slice().forEach(d => {
      if (s.turns - d.t < lim) return;
      const a = d.picks[d.from] !== undefined, b = d.picks[d.to] !== undefined;
      duelEnd(s, d, a && !b ? d.from : b && !a ? d.to : rng() < 0.5 ? d.from : d.to, { late: 1 });
    });
  }
  function bankrupt(s, i, to, rng, why) {
    const p = s.pl[i];
    if (p.out) return;
    (s.duels || []).slice().forEach(d => { if (d.from === i || d.to === i) duelEnd(s, d, d.from === i ? d.to : d.from, { forfeit: 1 }); });   // a bet they were in: the other player wins it
    OWN.forEach(x => { if (s.own[x] === i && s.lvl[x]) { p.cash += s.lvl[x] * GROUPS[SQ[x].g].house / 2; s.lvl[x] = 0; } });
    const cred = to >= 0 && !s.pl[to].out ? to : -1, bank = !!s.set.toBank && cred >= 0, heir = bank ? -1 : cred;
    if (heir >= 0) {
      s.pl[heir].cash += Math.max(0, p.cash);
      OWN.forEach(x => { if (s.own[x] === i) s.own[x] = heir; });
      s.pl[heir].goo[0] += p.goo[0]; s.pl[heir].goo[1] += p.goo[1];
    } else {
      if (bank) s.pl[cred].cash += Math.max(0, p.cash);   // house rule: the properties go back on the market, but whoever they owed still gets the cash
      OWN.forEach(x => { if (s.own[x] === i) { s.own[x] = -1; s.mort[x] = 0; } });
      for (let k = 0; k < p.goo[0]; k++) s.decks.rng.push(GOO.rng);
      for (let k = 0; k < p.goo[1]; k++) s.decks.gc.push(GOO.gc);
    }
    p.cash = 0; p.goo = [0, 0]; p.out = 1; p.jail = 0; p.frz = 0;
    p.place = alive(s).length + 1;
    s.trades = s.trades.filter(t => t.from !== i && t.to !== i);
    if (s.debt && s.debt.p === i) s.debt = null;
    if (p.it) p.it = [];
    ev(s, { k: "bankrupt", p: i, to: heir, why: why || "debt", bank: bank ? 1 : 0, by: why === "resign" ? -1 : cred });
    const al = alive(s);
    if (al.length === 1) { s.win = al[0]; s.pl[al[0]].place = 1; s.ph = "over"; s.auc = null; s.debt = null; s.trades = []; s.bagel = null; s.tim = null; ev(s, { k: "win", p: al[0], why: "last", nw: [[al[0], worth(s, al[0])]] }); return; }
    if (s.auc && s.auc.open) {   // an open auction goes on without them
      const u = s.auc, wasTurn = u.turn === i;
      if (i === s.cur) { s.auc = null; }
      else {
        u.hist = u.hist.filter(h => h.p !== i); const last = u.hist[u.hist.length - 1]; u.lead = last ? last.p : -1; u.hi = last ? last.v : 0; delete u.bids[i];
        const k = u.in.indexOf(i); if (k >= 0) { u.in.splice(k, 1); if (wasTurn) u.turn = u.in.length ? u.in[k % u.in.length] : -1; }
        if (aucNext(s)) return;
      }
    } else if (s.auc) {
      s.auc.need = s.auc.need.filter(j => j !== i); delete s.auc.bids[i]; s.auc.ord = s.auc.ord.filter(j => j !== i);
      if (i === s.cur) { s.auc = null; } else if (s.auc.need.every(j => s.auc.bids[j] !== undefined)) { closeAuction(s); return; }
    }
    if (i === s.cur) nextTurn(s, rng);
    else if (s.ph === "owe" && !s.debt) finish(s);
  }
  // open auctions: after every bid or pass, close it if nobody else can still outbid the leader; otherwise skip whoever can't afford a raise. Returns true when it closed.
  function aucNext(s) {
    const u = s.auc; if (!u || !u.open) return false;
    for (let guard = 0; guard < 12; guard++) {
      if (!u.in.length || u.turn < 0 || u.turn === u.lead) { closeAuction(s); return true; }
      if (aucCan(s, u.turn) >= u.hi + AUC_STEP && !s.pl[u.turn].out) return false;
      const k = u.in.indexOf(u.turn); ev(s, { k: "apass", p: u.turn, auto: 1 }); u.in.splice(k, 1); u.turn = u.in.length ? u.in[k % u.in.length] : -1;   // can't afford to raise: out
    }
    closeAuction(s); return true;
  }
  function closeAuction(s) {
    const u = s.auc;
    if (u && u.open) {
      s.auc = null;
      const win = u.lead;
      if (win >= 0 && !s.pl[win].out && s.pl[win].cash >= u.hi) { s.pl[win].cash -= u.hi; s.own[u.sq] = win; ev(s, { k: "won", p: win, sq: u.sq, amt: u.hi, bids: u.bids, open: 1 }); setCheck(s, win, u.sq); }
      else ev(s, { k: "nobid", sq: u.sq, bids: u.bids, open: 1 });
      return finish(s);
    }
    s.auc = null;
    const order = u.ord.slice().sort((a, b) => u.bids[b] - u.bids[a] || u.ord.indexOf(a) - u.ord.indexOf(b));   // highest bid wins; a tie goes to whoever bid first
    const win = order.find(j => u.bids[j] > 0 && s.pl[j].cash >= u.bids[j] && !s.pl[j].out);
    if (win !== undefined) { s.pl[win].cash -= u.bids[win]; s.own[u.sq] = win; ev(s, { k: "won", p: win, sq: u.sq, amt: u.bids[win], bids: u.bids }); setCheck(s, win, u.sq); }
    else ev(s, { k: "nobid", sq: u.sq, bids: u.bids });
    finish(s);
  }

  function startAuction(s, who, sq, all) {
    const x = all ? { all: 1 } : {};
    if (s.set.bidMode === "open") {   // open auction: starting with whoever passed on it (or landed on it), the bidding goes around the table
      const al = alive(s), k = al.indexOf(who), order = al.slice(k).concat(al.slice(0, k)).filter(j => aucCan(s, j) >= AUC_STEP);
      ev(s, Object.assign({ k: "auction", p: who, sq, open: 1 }, x));
      if (!order.length) { ev(s, { k: "nobid", sq, bids: {}, open: 1 }); return finish(s); }
      s.auc = { sq, open: 1, in: order, turn: order[0], lead: -1, hi: 0, hist: [], bids: {} }; s.ph = "bid";
      return;
    }
    const need = alive(s).filter(j => aucCan(s, j) > 0);
    ev(s, Object.assign({ k: "auction", p: who, sq }, x));
    if (!need.length) { ev(s, { k: "nobid", sq, bids: {} }); return finish(s); }
    s.auc = { sq, bids: {}, need, ord: [] }; s.ph = "bid";
  }

  /* ---------- 9. WHAT IS ALLOWED ---------- */
  function buildErr(s, i, sq) {
    const q = SQ[sq]; if (!q || q.t !== "p") return "Only properties can be upgraded.";
    if (s.own[sq] !== i) return "That property isn’t yours.";
    if (!groupFull(s.own, q.g, i)) return "You need the whole " + GROUPS[q.g].name.toLowerCase() + " set first.";
    if (GSQ[q.g].some(x => s.mort[x])) return "Pay off the mortgages in that set first.";
    if (s.lvl[sq] >= 5) return "That property is maxed out.";
    if (s.set.evenBuild !== 0 && s.lvl[sq] > Math.min(...GSQ[q.g].map(x => s.lvl[x]))) return "Upgrade the set evenly: do the others first.";
    if (groupStaked(s, q.g)) return "Part of that set is riding on a bet. Wait for it to be played.";
    if (s.set.shortage) { const b = bankUps(s); if (s.lvl[sq] === 4 ? b.c < 1 : b.h < 1) return s.lvl[sq] === 4 ? "The bank is out of crowns (housing shortage)." : "The bank is out of upgrades (housing shortage)."; }
    if (s.pl[i].cash < upCost(s, i, sq)) return "Not enough commitment.";
    return null;
  }
  function sellErr(s, i, sq) {
    const q = SQ[sq]; if (!q || q.t !== "p" || s.own[sq] !== i) return "That property isn’t yours.";
    if (!s.lvl[sq]) return "No upgrades to sell there.";
    if (s.set.evenBuild !== 0 && s.lvl[sq] < Math.max(...GSQ[q.g].map(x => s.lvl[x]))) return "Sell evenly: start with the most upgraded one.";
    return null;
  }
  function mortErr(s, i, sq) {
    const q = SQ[sq]; if (!isOwnable(sq) || s.own[sq] !== i) return "That isn’t yours.";
    if (s.mort[sq]) return "Already mortgaged.";
    if (q.t === "p" && GSQ[q.g].some(x => s.lvl[x])) return "Sell the upgrades in that set first.";
    if (staked(s, sq)) return "That property is riding on a bet.";
    return null;
  }
  function unmortErr(s, i, sq) {
    if (!isOwnable(sq) || s.own[sq] !== i) return "That isn’t yours.";
    if (!s.mort[sq]) return "It isn’t mortgaged.";
    if (s.pl[i].cash < unmortCost(sq)) return "You need " + M + unmortCost(sq) + ".";
    return null;
  }
  function cleanSide(x) {
    x = x && typeof x === "object" ? x : {};
    const p = Array.isArray(x.p) ? [...new Set(x.p.map(Number).filter(n => Number.isInteger(n) && isOwnable(n)))].slice(0, 28) : [];
    const j = Array.isArray(x.j) ? x.j : [0, 0];
    return { c: Math.max(0, Math.floor(Number(x.c) || 0)), p, j: [Math.max(0, Math.floor(Number(j[0]) || 0)), Math.max(0, Math.floor(Number(j[1]) || 0))] };
  }
  function tradeErr(s, t) {
    const A = s.pl[t.from], B = s.pl[t.to];
    if (!A || !B || A.out || B.out || t.from === t.to) return "That player can’t trade.";
    const sides = [[t.give, t.from, A], [t.get, t.to, B]];
    for (const [side, who, P] of sides) {
      if (side.c > P.cash) return P.n + " doesn’t have that much commitment.";
      if (side.j[0] > P.goo[0] || side.j[1] > P.goo[1]) return P.n + " doesn’t have that card.";
      for (const sq of side.p) {
        if (s.own[sq] !== who) return SQ[sq].n + " doesn’t belong to " + P.n + ".";
        if (staked(s, sq)) return SQ[sq].n + " is riding on a bet.";
        if (SQ[sq].t === "p" && GSQ[SQ[sq].g].some(x => s.lvl[x])) return "Sell the upgrades on the " + GROUPS[SQ[sq].g].name.toLowerCase() + " set before trading it.";
      }
    }
    const empty = x => !x.c && !x.p.length && !x.j[0] && !x.j[1];
    if (empty(t.give) && empty(t.get)) return "Put something in the trade.";
    const fee = l => l.filter(sq => s.mort[sq]).reduce((a, sq) => a + mortFee(sq), 0);
    if (A.cash - t.give.c + t.get.c - fee(t.get.p) < 0 || B.cash - t.get.c + t.give.c - fee(t.give.p) < 0) return "Not enough commitment to cover the mortgage fees.";
    return null;
  }
  function doTrade(s, t) {
    const A = s.pl[t.from], B = s.pl[t.to];
    const fee = l => l.filter(sq => s.mort[sq]).reduce((a, sq) => a + mortFee(sq), 0);
    const fa = fee(t.get.p), fb = fee(t.give.p);
    A.cash += t.get.c - t.give.c - fa; B.cash += t.give.c - t.get.c - fb;
    t.give.p.forEach(sq => { s.own[sq] = t.to; }); t.get.p.forEach(sq => { s.own[sq] = t.from; });
    A.goo[0] += t.get.j[0] - t.give.j[0]; A.goo[1] += t.get.j[1] - t.give.j[1];
    B.goo[0] += t.give.j[0] - t.get.j[0]; B.goo[1] += t.give.j[1] - t.get.j[1];
    ev(s, { k: "trade", id: t.id, p: t.from, to: t.to, give: t.give, get: t.get, fee: [fa, fb] });
    s.trades = s.trades.filter(x => x.id !== t.id);
    const before = s.trades.length; s.trades = s.trades.filter(x => !tradeErr(s, x)); if (s.trades.length !== before) ev(s, { k: "expired" });
    t.give.p.forEach(sq => setCheck(s, t.to, sq)); t.get.p.forEach(sq => setCheck(s, t.from, sq));
  }
  const sigOf = t => t.from + ">" + t.to + ":" + t.give.p.slice().sort((a, b) => a - b).join(",") + "|" + t.get.p.slice().sort((a, b) => a - b).join(",");

  /* ---------- 10. ACTIONS ---------- */
  const isCur = (s, who) => who === s.cur;
  const manageOK = (s, who) => who === s.cur && (s.ph === "roll" || s.ph === "end");
  // the player whose turn it is to bid (open) or who hasn't bid yet (sealed) may raise money first, when the game has the aucMort rule
  const aucRaise = (s, who) => !!(s.set.aucMort && s.ph === "bid" && s.auc && (s.auc.open ? s.auc.turn === who : s.auc.need.includes(who) && s.auc.bids[who] === undefined));
  // ...and the player who landed on something they can't afford may raise the money to buy it (so it doesn't go to auction)
  const buyRaise = (s, who) => !!(s.set.aucMort && s.ph === "buy" && isCur(s, who) && s.pl[who].cash < buyPrice(s, who, s.pl[who].pos));
  const raiseOK = (s, who) => manageOK(s, who) || (s.ph === "owe" && !!s.debt && s.debt.p === who) || aucRaise(s, who) || buyRaise(s, who);
  // what a player could put up in an auction: their cash, plus (with aucMort) everything they could still sell or mortgage
  const aucCan = (s, j) => s.pl[j].cash + (s.set.aucMort ? raisable(s, j) : 0);
  // the most a player could still raise by selling every upgrade (half price) and mortgaging everything (half the price)
  function raisable(s, i) { let v = 0; OWN.forEach(x => { if (s.own[x] !== i) return; if (s.lvl[x]) v += s.lvl[x] * GROUPS[SQ[x].g].house / 2; if (!s.mort[x]) v += SQ[x].price / 2; }); return v; }
  // bankruptcy is only for a debt you can't cover even after selling everything (otherwise: pick what to sell, or give up and let a bot play your seat)
  const canBankrupt = (s, who) => s.ph === "owe" && !!s.debt && s.debt.p === who && s.pl[who].cash + raisable(s, who) < s.debt.amt;
  // a normal roll (not in WAC): the usual two dice, or one (🐌), three (🎲) or the BAC die; aim = the Aim Bot's number
  function rollMove(s, who, rng, aim) {
    const p = s.pl[who]; let d, x = "";
    if (aim) { d = [aim]; x = "aim"; }
    else if (p.lag || cxOn(s, "lag")) { d = [d6(rng)]; x = "lag"; p.lag = 0; }
    else if (p.tri || cxOn(s, "triple")) { d = [d6(rng), d6(rng), d6(rng)]; x = "tri"; p.tri = 0; }
    else { d = [d6(rng), d6(rng)]; if (s.set.speed && p.st.laps >= 1) { d.push(d6(rng)); x = "speed"; } }
    const plus = p.plus || 0; p.plus = 0;
    const dbl = d.length >= 2 && d[0] === d[1] && x !== "aim";
    s.dice = d.length === 1 ? [d[0], 0] : [d[0], d[1]];
    ev(s, Object.assign({ k: "roll", p: who, d }, x ? { x } : {}, plus ? { plus } : {}));
    if (s.set.snake && x !== "aim" && d[0] === 1 && d[1] === 1) { p.cash += 300; ev(s, { k: "snake", p: who, amt: 300 }); }
    if (dbl) { p.dbl++; if (p.dbl >= 3 && s.set.doubles3 !== 0) { ev(s, { k: "speed", p: who }); toJail(s, who); s.ph = "end"; return; } s.again = 1; } else { s.again = 0; if (x !== "aim") p.dbl = 0; }
    if (p.again2) { p.again2 = 0; s.again = 1; }   // Run It Back
    const rev = cxOn(s, "reverse");
    let sum = d[0] + (d[1] || 0) + (x === "tri" ? d[2] : 0);
    if (x === "speed") {
      const c = d[2];
      if (c <= 3 && d[0] === d[1] && d[1] === c) { ev(s, { k: "triples", p: who }); s.again = 0; p.dbl = 0; s.ph = "warp"; return; }   // triples: go anywhere
      if (c === 6) { s.bus = { d: [d[0], d[1]], plus, rev: rev ? 1 : 0 }; s.ph = "bus"; return; }   // 🚂 pick one die or both
      if (c >= 4) s.callMv = 1;   // 📞 after this move
      else sum += c;
    }
    sum += plus;
    s.dsum = sum;
    moveBy(s, who, rev ? -sum : sum, rng, true);
  }
  const A = {
    roll(s, who, a, rng) {
      if (!isCur(s, who) || s.ph !== "roll") return "You can’t roll right now.";
      const p = s.pl[who];
      if (!p.jail) return rollMove(s, who, rng, 0);
      const d = [d6(rng), d6(rng)], dbl = d[0] === d[1], sum = d[0] + d[1];
      s.dice = d; if (s.dsum !== undefined) s.dsum = sum; ev(s, { k: "roll", p: who, d });
      s.again = 0;
      if (dbl) { p.jail = 0; ev(s, { k: "free", p: who, how: "doubles" }); return moveBy(s, who, sum, rng, true); }
      if (p.jail >= 3) {
        ev(s, { k: "jail3", p: who });
        if (charge(s, who, -1, bailAmt(s), "bail", { mv: sum })) { p.jail = 0; ev(s, { k: "free", p: who, how: "paid" }); moveBy(s, who, sum, rng, true); }
        return;
      }
      p.jail++; ev(s, { k: "stay", p: who }); s.ph = "end";
    },
    // the BAC die's 🚂: move by one die (v = 0 or 1) or both (v = 2)
    bus(s, who, a, rng) {
      if (!isCur(s, who) || s.ph !== "bus" || !s.bus) return "There’s nothing to pick right now.";
      const v = Math.floor(Number(a.v)); if (![0, 1, 2].includes(v)) return "Pick a die, or both.";
      const b = s.bus; s.bus = null;
      let n = (v === 2 ? b.d[0] + b.d[1] : b.d[v]) + (b.plus || 0); if (b.rev) n = -n;
      s.dsum = Math.abs(n); ev(s, { k: "buspick", p: who, v, n });
      moveBy(s, who, n, rng, true);
    },
    // triples on the BAC die: go to any square (your turn ends after it)
    goto(s, who, a, rng) {
      if (!isCur(s, who) || s.ph !== "warp") return "There’s nothing to pick right now.";
      const sq = Math.floor(Number(a.sq)); if (!(sq >= 0 && sq < 40) || sq === s.pl[who].pos) return "Pick another square.";
      ev(s, { k: "warp", p: who, to: sq });
      if (sq === 30) { toJail(s, who); return finish(s); }
      moveTo(s, who, sq, rng, 0);
    },
    buy(s, who) {
      if (!isCur(s, who) || s.ph !== "buy") return "There’s nothing to buy right now.";
      const p = s.pl[who], sq = p.pos, price = buyPrice(s, who, sq), cp = price < SQ[sq].price && has(p, "coupon");
      if (p.cash < price) return "You don’t have enough commitment.";
      if (cp) p.it.splice(p.it.indexOf("coupon"), 1);
      p.cash -= price; s.own[sq] = who; ev(s, Object.assign({ k: "buy", p: who, sq, amt: price }, cp ? { cp: 1 } : {})); setCheck(s, who, sq);
      finish(s);
    },
    decline(s, who) {
      if (!isCur(s, who) || s.ph !== "buy") return "There’s nothing to decide right now.";
      const sq = s.pl[who].pos;
      if (!s.set.auction) { ev(s, { k: "pass", p: who, sq }); return finish(s); }
      startAuction(s, who, sq, 0);
    },
    bid(s, who, a) {
      const u = s.auc;
      if (u && u.open && s.ph === "bid") {   // open auction: raise (v = the new highest bid) or drop out (v = 0)
        if (u.turn !== who) return u.in.includes(who) ? "Wait for your turn to bid." : "You’re out of this auction.";
        const v = Math.floor(Number(a.v)) || 0, k = u.in.indexOf(who);
        if (v <= 0) { ev(s, { k: "apass", p: who }); u.in.splice(k, 1); u.turn = u.in.length ? u.in[k % u.in.length] : -1; aucNext(s); return; }
        if (v < u.hi + AUC_STEP) return "Bid at least " + M + (u.hi + AUC_STEP) + ".";
        if (v > s.pl[who].cash) return "You only have " + M + s.pl[who].cash + ".";
        u.hi = v; u.lead = who; u.bids[who] = v; u.hist.push({ p: who, v }); if (u.hist.length > 60) u.hist.shift();
        ev(s, { k: "raise", p: who, amt: v, sq: u.sq });
        u.turn = u.in[(k + 1) % u.in.length]; aucNext(s); return;
      }
      if (s.ph !== "bid" || !u || !u.need.includes(who)) return "You’re not in this auction.";
      if (u.bids[who] !== undefined) return "You already bid.";
      const v = Math.floor(Number(a.v)); if (!(v >= 0) || v > s.pl[who].cash) return "Bid between 0 and what you have.";
      u.bids[who] = v; u.ord.push(who); ev(s, { k: "bid", p: who });
      if (u.need.every(j => u.bids[j] !== undefined)) closeAuction(s);
    },
    build(s, who, a) {
      if (!manageOK(s, who)) return "You can upgrade on your own turn.";
      const sq = Math.floor(Number(a.sq)), e = buildErr(s, who, sq); if (e) return e;
      const p = s.pl[who], cost = upCost(s, who, sq), free = cost === 0 && has(p, "hat");
      if (free) p.it.splice(p.it.indexOf("hat"), 1);
      p.cash -= cost; s.lvl[sq]++; ev(s, Object.assign({ k: "build", p: who, sq, lvl: s.lvl[sq] }, free ? { free: 1 } : cost < GROUPS[SQ[sq].g].house ? { amt: cost } : {}));
    },
    sell(s, who, a) {
      if (!raiseOK(s, who)) return "You can sell on your own turn.";
      const sq = Math.floor(Number(a.sq)), e = sellErr(s, who, sq); if (e) return e;
      const h = GROUPS[SQ[sq].g].house;
      if (s.set.shortage && s.lvl[sq] === 5 && bankUps(s).h < 4) { s.pl[who].cash += 5 * h / 2; s.lvl[sq] = 0; ev(s, { k: "sell", p: who, sq, lvl: 0, crash: 1 }); return; }   // no upgrades in the bank to break the crown into: it all goes
      s.pl[who].cash += h / 2; s.lvl[sq]--; ev(s, { k: "sell", p: who, sq, lvl: s.lvl[sq] });
    },
    mort(s, who, a) {
      if (!raiseOK(s, who)) return "You can mortgage on your own turn.";
      const sq = Math.floor(Number(a.sq)), e = mortErr(s, who, sq); if (e) return e;
      s.mort[sq] = 1; s.pl[who].cash += SQ[sq].price / 2; ev(s, { k: "mort", p: who, sq, amt: SQ[sq].price / 2 });
    },
    unmort(s, who, a) {
      if (!manageOK(s, who)) return "You can pay off a mortgage on your own turn.";
      const sq = Math.floor(Number(a.sq)), e = unmortErr(s, who, sq); if (e) return e;
      s.mort[sq] = 0; s.pl[who].cash -= unmortCost(sq); ev(s, { k: "unmort", p: who, sq, amt: unmortCost(sq) });
    },
    bail(s, who) {
      const p = s.pl[who]; if (!isCur(s, who) || s.ph !== "roll" || !p.jail) return "You aren’t in WAC.";
      if (p.cash < bailAmt(s)) return "You need " + M + bailAmt(s) + ".";
      transfer(s, who, -1, bailAmt(s), "bail"); p.jail = 0; ev(s, { k: "free", p: who, how: "paid" });
    },
    card(s, who) {
      const p = s.pl[who]; if (!isCur(s, who) || s.ph !== "roll" || !p.jail) return "You aren’t in WAC.";
      const k = p.goo[0] ? 0 : p.goo[1] ? 1 : -1; if (k < 0) return "You don’t have a BAC Invite card.";
      p.goo[k]--; const deck = k === 0 ? "rng" : "gc"; s.decks[deck].push(GOO[deck]); p.jail = 0; ev(s, { k: "free", p: who, how: "card" });
    },
    pay(s, who, a, rng) {
      const d = s.debt; if (s.ph !== "owe" || !d || d.p !== who) return "You don’t owe anything.";
      if (s.pl[who].cash < d.amt) return "Not enough yet. Sell upgrades or mortgage properties first.";
      s.debt = null; transfer(s, who, d.to, d.amt, d.why);
      if (d.then && d.then.mv) { s.pl[who].jail = 0; ev(s, { k: "free", p: who, how: "paid" }); s.again = 0; return moveBy(s, who, d.then.mv, rng, true); }
      finish(s);
    },
    bankrupt(s, who, a, rng) {
      const d = s.debt; if (s.ph !== "owe" || !d || d.p !== who) return "You can only go bankrupt when you can’t pay.";
      if (!canBankrupt(s, who)) return "You can still raise " + M + d.amt + ": sell upgrades or mortgage properties first (or give up and let a bot play your seat).";
      s.debt = null; bankrupt(s, who, d.to, rng, "debt");
    },
    end(s, who, a, rng) {
      if (!isCur(s, who) || s.ph !== "end") return "You can’t end your turn yet.";
      nextTurn(s, rng);
    },
    offer(s, who, a, rng) {
      const t = { id: s.tid, from: who, to: Math.floor(Number(a.to)), give: cleanSide(a.give), get: cleanSide(a.get), t: s.turns };
      if (a.bet !== undefined) {
        if (!s.set.bets) return "Bets are off in this game.";
        if (!BET_GAMES.includes(a.bet)) return "Pick how the bet is settled.";
        t.bet = a.bet;
        if (!t.give.c && !t.give.p.length && !t.give.j[0] && !t.give.j[1] || !t.get.c && !t.get.p.length && !t.get.j[0] && !t.get.j[1]) return "Both sides of a bet need something riding on it.";
      }
      if (s.trades.filter(x => x.from === who).length >= 3) return "You already have 3 offers waiting.";
      if (s.trades.some(x => x.from === who && x.to === t.to)) return "You already have an offer waiting with them.";
      if ((s.duels || []).some(d => (d.from === who && d.to === t.to) || (d.to === who && d.from === t.to))) return "Finish your bet with them first.";
      const e = tradeErr(s, t); if (e) return e;
      s.tid++; s.trades.push(t); if (t.bet) s.pl[who].lb = s.turns; else s.pl[who].lo = s.turns;
      ev(s, Object.assign({ k: "offer", id: t.id, p: who, to: t.to }, t.bet ? { bet: t.bet } : {}));
    },
    accept(s, who, a, rng) {
      const t = s.trades.find(x => x.id === Number(a.id)); if (!t || t.to !== who) return "That offer is gone.";
      if (tradeErr(s, t)) { s.trades = s.trades.filter(x => x !== t); ev(s, { k: "tradebad", id: t.id, p: t.from, to: t.to }); return; }
      if (!t.bet) return doTrade(s, t);
      s.trades = s.trades.filter(x => x !== t);
      if (t.bet === "coin") { const h = rng() < 0.5 ? 0 : 1; return betWin(s, t, h === 0 ? t.from : t.to, { side: h }); }   // heads (0) = whoever offered wins
      if (t.bet === "dice") { let a1, b1, n = 0; do { a1 = [d6(rng), d6(rng)]; b1 = [d6(rng), d6(rng)]; n++; } while (a1[0] + a1[1] === b1[0] + b1[1] && n < 20); return betWin(s, t, a1[0] + a1[1] > b1[0] + b1[1] ? t.from : t.to, { d: [a1, b1] }); }
      // a duel: set both stakes aside until both have played
      const A1 = s.pl[t.from], B1 = s.pl[t.to];
      const d = { id: t.id, from: t.from, to: t.to, give: t.give, get: t.get, g: t.bet, picks: {}, t: s.turns, esc: [t.give.c, t.get.c] };
      if (t.bet !== "rps") { d.mg = t.bet === "draw" ? DRAW : Math.floor(rng() * MINIS.length); d.seed = Math.floor(rng() * 2e9); }
      A1.cash -= t.give.c; B1.cash -= t.get.c;
      A1.goo[0] -= t.give.j[0]; A1.goo[1] -= t.give.j[1]; B1.goo[0] -= t.get.j[0]; B1.goo[1] -= t.get.j[1];
      s.stk = s.stk || {}; t.give.p.concat(t.get.p).forEach(sq => { s.stk[sq] = t.id; });
      s.duels = s.duels || []; s.duels.push(d);
      ev(s, { k: "duel", id: d.id, p: d.from, to: d.to, g: d.g, mg: d.mg, seed: d.seed });
      const before = s.trades.length; s.trades = s.trades.filter(y => !tradeErr(s, y)); if (s.trades.length !== before) ev(s, { k: "expired" });
    },
    // play your part of a bet: rock paper scissors (v = 0 rock, 1 paper, 2 scissors) or a score (0 to 100) in a quick draw or minigame
    duel(s, who, a, rng) {
      const d = (s.duels || []).find(x => x.id === Number(a.id)); if (!d || (who !== d.from && who !== d.to)) return "That bet is gone.";
      if (d.picks[who] !== undefined) return "You already played.";
      let v = Math.floor(Number(a.v)); if (!Number.isFinite(v)) return "Bad pick.";
      if (d.g === "rps") { if (![0, 1, 2].includes(v)) return "Pick rock, paper or scissors."; } else v = Math.max(0, Math.min(100, v));
      d.picks[who] = v; ev(s, { k: "dpick", id: d.id, p: who });
      duelCheck(s, d, rng);
    },
    // your minigame score (0 to 100)
    mini(s, who, a, rng) {
      const m = s.mini; if (s.ph !== "mini" || !m || !m.need.includes(who)) return "There’s no minigame for you right now.";
      if (m.sc[who] !== undefined) return "You already played.";
      const v = Math.max(0, Math.min(100, Math.floor(Number(a.v)) || 0));
      m.sc[who] = v; ev(s, { k: "mpick", p: who });
      if (m.need.every(j => s.pl[j].out || m.sc[j] !== undefined)) miniEnd(s, rng);
    },
    // use an item (on your turn, before you roll; one a turn)
    item(s, who, a, rng) {
      const p = s.pl[who]; if (!isCur(s, who) || s.ph !== "roll") return "Use items on your turn, before you roll.";
      if (p.usedIt === s.turns) return "One item a turn.";
      const k = String(a.k), I = ITEMS[k], at = p.it ? p.it.indexOf(k) : -1;
      if (!I || at < 0) return "You don’t have that item.";
      if (I.pass) return "That one works by itself.";
      if (p.jail && I.move) return "Not while you’re stuck in WAC.";
      let t = null;
      if (I.t === "pl") { t = Math.floor(Number(a.t)); if (!(t >= 0 && t < s.pl.length) || t === who || s.pl[t].out) return "Pick another player."; if ((k === "swap" || k === "ufo") && s.pl[t].jail) return "They’re stuck in WAC."; }
      if (I.t === "sq") { t = Math.floor(Number(a.t)); if (!(SQ[t] && SQ[t].t === "p" && s.own[t] >= 0 && s.own[t] !== who && !s.pl[s.own[t]].out)) return "Pick someone else’s property."; if (s.tim && s.tim.sq === t) return "Timrek is already there."; }
      if (I.t === "rr") { t = Math.floor(Number(a.t)); if (!RR.includes(t) || t === p.pos) return "Pick a BAC video."; }
      if (I.t === "num") { t = Math.floor(Number(a.t)); if (!(t >= 1 && t <= 6)) return "Pick 1 to 6."; }
      let gpsTo = -1;
      if (k === "gps") { for (let n = 1; n < 40 && gpsTo < 0; n++) { const x = (p.pos + n) % 40; if (isOwnable(x) && s.own[x] < 0) gpsTo = x; } if (gpsTo < 0) return "Everything is owned already."; }
      p.it.splice(at, 1); p.usedIt = s.turns; p.st.items = (p.st.items || 0) + 1;
      ev(s, { k: "item", p: who, it: k, t });
      let user = who, tgt = t;
      if (I.t === "pl" && has(s.pl[t], "mirror")) { s.pl[t].it.splice(s.pl[t].it.indexOf("mirror"), 1); ev(s, { k: "mirror", p: t, o: who, it: k }); user = t; tgt = who; }   // it bounces back
      const U = s.pl[user], T = tgt !== null && tgt >= 0 ? s.pl[tgt] : null;
      switch (k) {
        case "tri": p.tri = 1; break;
        case "burger": p.plus = 3; break;
        case "again": p.again2 = 1; break;
        case "aim": return rollMove(s, who, rng, t);
        case "lag": T.lag = 1; break;
        case "ice": T.frz = 1; break;
        case "spoon": { const amt = Math.min(100, T.cash); if (amt) { T.cash -= amt; U.cash += amt; ev(s, { k: "pay", p: tgt, to: user, amt, why: "item" }); } break; }
        case "swap": { if (user === tgt || U.jail || T.jail) break; const a1 = U.pos, b1 = T.pos; U.pos = b1; T.pos = a1; ev(s, { k: "tswap", p: user, o: tgt, a: a1, b: b1 }); break; }
        case "ufo": { if (T.jail) break; const from = T.pos, spots = SQ.map((q, x) => x).filter(x => x !== 10 && x !== 30 && x !== from), to = spots[Math.floor(rng() * spots.length)]; T.pos = to; ev(s, { k: "ufo", p: tgt, from, to }); break; }
        case "card": timPlace(s, t); break;
        case "bread": p.cash += 150; ev(s, { k: "get", p: who, amt: 150 }); break;
        case "rave": alive(s).filter(j => j !== who).forEach(j => takeUpTo(s, j, who, 30, "item")); break;
        case "magnet": {
          const sqs = (s.drops || []).map(d => d.sq).concat(s.bagel ? [s.bagel.sq] : []); ev(s, { k: "magnet", p: who, sqs });
          (s.drops || []).slice().forEach(d => { s.drops = s.drops.filter(x => x !== d); if (d.k === "box") giveItem(s, who, rng, "box"); else { p.cash += 100; ev(s, { k: "bagel", p: who, b: "gold", amt: 100, x: 1 }); } });
          if (s.bagel) grabBagel(s, who);
          break;
        }
        case "gift": giveItem(s, who, rng, "gift"); giveItem(s, who, rng, "gift"); break;
        case "ticket": s.again = 0; p.dbl = 0; s.dsum = 7; return moveTo(s, who, t, rng, 0);
        case "gps": s.again = 0; p.dbl = 0; s.dsum = 7; return moveTo(s, who, gpsTo, rng, 0);
      }
    },
    reject(s, who, a) {
      const t = s.trades.find(x => x.id === Number(a.id)); if (!t || t.to !== who) return "That offer is gone.";
      s.trades = s.trades.filter(x => x !== t); if (s.pl[t.from].bot) { s.rej = s.rej || []; s.rej.push(sigOf(t)); if (s.rej.length > 40) s.rej.shift(); }
      ev(s, { k: "reject", id: t.id, p: t.from, to: t.to });
    },
    cancel(s, who, a) {
      const t = s.trades.find(x => x.id === Number(a.id)); if (!t || t.from !== who) return "That offer is gone.";
      s.trades = s.trades.filter(x => x !== t); ev(s, { k: "cancel", id: t.id, p: t.from, to: t.to });
    },
    fight(s, who, a, rng) {
      if (!isCur(s, who) || s.ph !== "tim" || !s.tim) return "Timrek isn’t here.";
      const d = d6(rng), need = timNeed(s), sq = s.tim.sq, p = s.pl[who];
      if (d >= need) { const amt = timReward(s); p.cash += amt; s.timw = (s.timw || 0) + 1; s.tim = null; s.timcd = 3 + Math.floor(rng() * 3); ev(s, { k: "timbeat", p: who, sq, d, need, amt }); afterTim(s, sq); return; }
      ev(s, { k: "timwin", p: who, sq, d, need, amt: timLoss(s) });
      if (charge(s, who, -1, timLoss(s), "tim")) afterTim(s, sq);
    },
    terms(s, who) {
      if (!isCur(s, who) || s.ph !== "tim" || !s.tim) return "Timrek isn’t here.";
      const sq = s.tim.sq; ev(s, { k: "timpay", p: who, sq, amt: timTerms(s) });
      if (charge(s, who, -1, timTerms(s), "tim")) afterTim(s, sq);
    },
    resign(s, who, a, rng) { if (s.ph === "mini") return "Wait for the minigame to finish."; bankrupt(s, who, -1, rng, "resign"); },
    leave(s, who) { const p = s.pl[who]; if (p.bot) return "A bot is already playing that seat."; p.bot = 2; p.left = 1; ev(s, { k: "left", p: who }); },
  };
  function act(s0, who, a, rng) {
    rng = rng || Math.random;
    if (!s0 || !a || typeof a !== "object" || typeof a.a !== "string") return { error: "Bad action." };
    if (s0.ph === "over") return { error: "The game is over." };
    if (!(who >= 0 && who < s0.pl.length) || s0.pl[who].out) return { error: "You’re out of this game." };
    const f = Object.prototype.hasOwnProperty.call(A, a.a) ? A[a.a] : null; if (!f) return { error: "Unknown action." };
    ACT_RNG = rng;
    const s = clone(s0), err = f(s, who, a, rng);
    if (err) return { error: err };
    return { state: s };
  }
  function needs(s) {
    if (!s || s.ph === "over") return [];
    if (s.ph === "bid" && s.auc) return s.auc.open ? (s.auc.turn >= 0 ? [s.auc.turn] : []) : s.auc.need.filter(j => s.auc.bids[j] === undefined);
    if (s.ph === "owe" && s.debt) return [s.debt.p];
    if (s.ph === "mini" && s.mini) return s.mini.need.filter(j => !s.pl[j].out && s.mini.sc[j] === undefined);
    return [s.cur];
  }
  // bets waiting for player i's pick
  const duelsFor = (s, i) => (s.duels || []).filter(d => (d.from === i || d.to === i) && d.picks[i] === undefined);
  function pending(s) {
    const n = needs(s); if (!s || s.ph === "over") return n;
    s.trades.forEach(t => { if (!n.includes(t.to)) n.push(t.to); });
    (s.duels || []).forEach(d => [d.from, d.to].forEach(i => { if (d.picks[i] === undefined && !n.includes(i)) n.push(i); }));
    return n;
  }
  // a bot (or a seat on autopilot) has something to do: a move the game needs, a trade or bet offer to answer, or a bet to play
  const botDue = (s, i) => needs(s).includes(i) || s.trades.some(t => t.to === i) || duelsFor(s, i).length > 0;
  function view(s, who) {
    const v = clone(s);
    if (v.auc && !v.auc.open) Object.keys(v.auc.bids).forEach(k => { if (+k !== who) v.auc.bids[k] = -1; });   // open auctions are out loud
    if (v.mini) Object.keys(v.mini.sc).forEach(k => { if (+k !== who) v.mini.sc[k] = -1; });              // minigame scores show at the end
    (v.duels || []).forEach(d => Object.keys(d.picks).forEach(k => { if (+k !== who) d.picks[k] = -1; })); // so do bet picks
    if (v.bagel) delete v.bagel.b;
    delete v.rej;
    return v;
  }
  // what player i can do right now (for buttons)
  function legal(s, i) {
    const p = s.pl[i], my = i === s.cur, r = { build: [], sell: [], mort: [], unmort: [] };
    if (!p || s.ph === "over" || p.out) return r;
    r.roll = my && s.ph === "roll"; r.buy = my && s.ph === "buy" && p.cash >= buyPrice(s, i, p.pos); r.decline = my && s.ph === "buy"; r.price = s.ph === "buy" && my ? buyPrice(s, i, p.pos) : 0;
    r.bus = my && s.ph === "bus"; r.warp = my && s.ph === "warp"; r.mini = s.ph === "mini" && !!s.mini && s.mini.need.includes(i) && s.mini.sc[i] === undefined;
    r.items = my && s.ph === "roll" && p.usedIt !== s.turns ? (p.it || []).filter(k => ITEMS[k] && !ITEMS[k].pass && !(p.jail && ITEMS[k].move)) : [];
    r.bailAmt = bailAmt(s); r.duels = duelsFor(s, i).map(d => d.id);
    r.bid = s.ph === "bid" && !!s.auc && (s.auc.open ? s.auc.turn === i : s.auc.need.includes(i) && s.auc.bids[i] === undefined);
    if (s.ph === "bid" && s.auc && s.auc.open) { r.aucIn = s.auc.in.includes(i); r.aucMin = s.auc.hi + AUC_STEP; }
    r.owe = s.ph === "owe" && !!s.debt && s.debt.p === i; r.pay = r.owe && p.cash >= s.debt.amt; r.bankrupt = r.owe && canBankrupt(s, i);
    r.tim = my && s.ph === "tim"; r.timNeed = timNeed(s); r.timAmt = timReward(s); r.timTerms = timTerms(s); r.timLoss = timLoss(s);
    r.end = my && s.ph === "end"; r.jail = my && s.ph === "roll" && !!p.jail; r.bail = r.jail && p.cash >= bailAmt(s); r.card = r.jail && p.goo[0] + p.goo[1] > 0;
    r.manage = manageOK(s, i); r.raise = raiseOK(s, i); r.aucRaise = aucRaise(s, i); r.buyRaise = buyRaise(s, i);
    OWN.forEach(x => {
      if (s.own[x] !== i) return;
      if (r.manage && !buildErr(s, i, x)) r.build.push(x);
      if (r.raise && !sellErr(s, i, x)) r.sell.push(x);
      if (r.raise && !mortErr(s, i, x)) r.mort.push(x);
      if (r.manage && !unmortErr(s, i, x)) r.unmort.push(x);
    });
    return r;
  }

  /* ---------- 11. BOTS ----------
     Levels: 1 = Lurker (easy), 2 = Regular, 3 = Committed (hard). opts.afk = playing for a human who timed out: only the moves the game needs,
     safe choices, no trades and no bids. A bot only ever returns legal actions. */
  const setPower = g => GSQ[g].reduce((a, x) => a + SQ[x].price, 0) + GROUPS[g].house * 3 * GSQ[g].length;
  function reserve(s, i, L) {
    let mx = 0;
    OWN.forEach(x => { const o = s.own[x]; if (o >= 0 && o !== i && !s.pl[o].out) mx = Math.max(mx, rentOf(s, x, 7)); });
    return Math.round(Math.min(700, (L === 1 ? 40 : L === 3 ? 110 : 90) + (L === 1 ? 0.25 : 0.55) * mx));
  }
  function tradeValue(s, i, t, k1, k2) {
    const me = i === t.from, other = me ? t.to : t.from, getS = me ? t.get : t.give, giveS = me ? t.give : t.get;
    const own2 = s.own.slice(); t.give.p.forEach(x => { own2[x] = t.to; }); t.get.p.forEach(x => { own2[x] = t.from; });
    k2 *= 2 / Math.max(2, alive(s).length);   // with more players around, a rival's new set hurts me less (they collect from everyone), so swaps can help both sides
    let v = getS.c - giveS.c + 45 * (getS.j[0] + getS.j[1] - giveS.j[0] - giveS.j[1]);
    getS.p.forEach(x => { v += SQ[x].price * (s.mort[x] ? 0.45 : 1); });
    giveS.p.forEach(x => { v -= SQ[x].price * (s.mort[x] ? 0.5 : 1); });
    for (let g = 0; g < GROUPS.length; g++) {
      const b1 = groupFull(s.own, g, i), a1 = groupFull(own2, g, i), b2 = groupFull(s.own, g, other), a2 = groupFull(own2, g, other);
      if (a1 && !b1) v += setPower(g) * k1; if (b1 && !a1) v -= setPower(g) * k1;
      if (a2 && !b2) v -= setPower(g) * k2; if (b2 && !a2) v += setPower(g) * k2 * 0.5;
    }
    const rr = (o, w) => RR.filter(x => o[x] === w).length;
    v += 25 * (rr(own2, i) ** 2 - rr(s.own, i) ** 2) - 15 * (rr(own2, other) ** 2 - rr(s.own, other) ** 2);
    return v;
  }
  const sideSize = x => x.c + x.p.reduce((a, sq) => a + SQ[sq].price, 0);
  function botAnswer(s, i, t, L) {
    if (tradeErr(s, t)) return "reject";
    const v = tradeValue(s, i, t, L === 1 ? 0.5 : L === 3 ? 1 : 0.8, L === 1 ? 0.2 : L === 3 ? 1.2 : 0.9), size = sideSize(t.give) + sideSize(t.get);
    const need = L === 1 ? -30 : L === 3 ? 50 + 0.08 * size : 20 + 0.04 * size;
    const after = s.pl[i].cash + (i === t.to ? t.give.c - t.get.c : t.get.c - t.give.c);
    if (after < (L === 1 ? 0 : 40)) return "reject";
    return v >= need ? "accept" : "reject";
  }
  const duelWith = (s, i, j) => (s.duels || []).some(d => (d.from === i && d.to === j) || (d.to === i && d.from === j));
  function botOffer(s, i, rng, L) {
    const p = s.pl[i]; if (L < 2 || s.trades.some(x => x.from === i) || s.turns - (p.lo === undefined ? -99 : p.lo) < (isV2(s) ? 2 : 3) * alive(s).length) return null;
    const cands = [];
    for (let g = 0; g < GROUPS.length; g++) {
      const L2 = GSQ[g], mine = L2.filter(x => s.own[x] === i).length;
      if (!mine || mine !== L2.length - 1) continue;
      const x = L2.find(y => s.own[y] !== i), j = s.own[x];
      if (j >= 0 && !s.pl[j].out && !duelWith(s, i, j)) cands.push({ g, x, j });
    }
    const budget = Math.max(0, p.cash - reserve(s, i, L));
    for (const c of shuffle(cands, rng)) {
      let mySq = null;
      for (let h = 0; h < GROUPS.length && mySq === null; h++) {
        if (h === c.g) continue;
        const L3 = GSQ[h]; if (L3.filter(y => s.own[y] === c.j).length !== L3.length - 1) continue;
        const y = L3.find(z => s.own[z] !== c.j); if (s.own[y] === i && !GSQ[h].some(z => s.lvl[z])) mySq = y;
      }
      const t = { id: 0, from: i, to: c.j, give: { c: 0, p: mySq !== null ? [mySq] : [], j: [0, 0] }, get: { c: 0, p: [c.x], j: [0, 0] }, t: s.turns };
      for (let k = 0; k < 14; k++) { const tv = tradeValue(s, c.j, t, 0.8, 0.9); if (tv >= 45) break; t.give.c += Math.max(20, Math.ceil((45 - tv) / 20) * 10); }
      if (t.give.c > budget || tradeValue(s, i, t, 0.9, 0.9) < 60 || (s.rej || []).includes(sigOf(t)) || tradeErr(s, t)) continue;
      return { a: "offer", to: c.j, give: t.give, get: t.get };
    }
    if (!isV2(s) || rng() < 0.35) return null;   // games from before 2.0: the old offers only
    const free = y => s.own[y] >= 0 && s.own[y] !== i && !s.pl[s.own[y]].out && !staked(s, y) && !duelWith(s, i, s.own[y]);
    // the 4th BAC video, bought for cash
    const myRR = RR.filter(x => s.own[x] === i).length;
    if (myRR >= 2) for (const x of shuffle(RR.filter(free), rng)) {
      const j = s.own[x], t = { id: 0, from: i, to: j, give: { c: Math.round(SQ[x].price * (L === 3 ? 1.3 : 1.5) / 10) * 10, p: [], j: [0, 0] }, get: { c: 0, p: [x], j: [0, 0] }, t: s.turns };
      if (t.give.c > budget || (s.rej || []).includes(sigOf(t)) || tradeErr(s, t)) continue;
      return { a: "offer", to: j, give: t.give, get: t.get };
    }
    // a lone property in a set the bot is collecting, bought for cash (it doesn't finish anything yet)
    for (const x of shuffle(OWN.filter(y => SQ[y].t === "p" && free(y)), rng)) {
      const q = SQ[x], j = s.own[x], L2 = GSQ[q.g];
      if (!L2.some(y => s.own[y] === i) || L2.filter(y => s.own[y] === j).length !== 1 || L2.some(y => s.lvl[y]) || s.mort[x]) continue;
      const t = { id: 0, from: i, to: j, give: { c: Math.round(q.price * (L === 3 ? 1.25 : 1.45) / 10) * 10, p: [], j: [0, 0] }, get: { c: 0, p: [x], j: [0, 0] }, t: s.turns };
      if (t.give.c > budget || (s.rej || []).includes(sigOf(t)) || tradeErr(s, t) || tradeValue(s, i, t, 0.9, 0.9) < 30) continue;
      return { a: "offer", to: j, give: t.give, get: t.get };
    }
    // short on cash: sell someone the property that finishes their set, for a good price
    if (p.cash < reserve(s, i, L) * (L === 3 ? 0.5 : 1)) {
      for (let g = 0; g < GROUPS.length; g++) {
        const L2 = GSQ[g], mine = L2.filter(x => s.own[x] === i); if (mine.length !== 1) continue;
        const x = mine[0], others = L2.filter(y => y !== x), j = s.own[others[0]];
        if (j < 0 || j === i || s.pl[j].out || !others.every(y => s.own[y] === j) || staked(s, x) || s.mort[x] || duelWith(s, i, j)) continue;
        const price = Math.round(SQ[x].price * (L === 3 ? 2.6 : 2.1) / 10) * 10;
        if (s.pl[j].cash < price) continue;
        const t = { id: 0, from: i, to: j, give: { c: 0, p: [x], j: [0, 0] }, get: { c: price, p: [], j: [0, 0] }, t: s.turns };
        if ((s.rej || []).includes(sigOf(t)) || tradeErr(s, t)) continue;
        return { a: "offer", to: j, give: t.give, get: t.get };
      }
    }
    return null;
  }
  // ⚔️ bot bets: now and then a friendly cash bet, or a bet for the property that would finish its set
  function botBetOffer(s, i, rng, L) {
    const p = s.pl[i];
    if (!s.set.bets || s.trades.some(x => x.from === i) || s.turns - (p.lb === undefined ? -99 : p.lb) < 5 * alive(s).length || rng() > (L === 1 ? 0.12 : 0.16)) return null;
    const spare = p.cash - reserve(s, i, L), g = BET_GAMES[Math.floor(rng() * BET_GAMES.length)];
    const busy = j => (s.duels || []).some(d => (d.from === i && d.to === j) || (d.to === i && d.from === j)) || s.trades.some(t => t.from === i && t.to === j);
    for (let gi = 0; gi < GROUPS.length; gi++) {
      const L2 = GSQ[gi]; if (L2.filter(x => s.own[x] === i).length !== L2.length - 1 || L2.some(z => s.lvl[z])) continue;
      const x = L2.find(y => s.own[y] !== i), j = s.own[x];
      if (j < 0 || s.pl[j].out || busy(j) || staked(s, x)) continue;
      const stake = Math.round(SQ[x].price * (L === 3 ? 1.25 : 1.6) / 10) * 10;
      if (stake > spare) continue;
      const t = { id: 0, from: i, to: j, give: { c: stake, p: [], j: [0, 0] }, get: { c: 0, p: [x], j: [0, 0] }, t: s.turns, bet: g };
      if ((s.rej || []).includes(sigOf(t)) || tradeErr(s, t)) continue;
      return { a: "offer", to: j, give: t.give, get: t.get, bet: g };
    }
    const amt = Math.round(Math.min(spare * 0.25, 150) / 10) * 10; if (amt < 30) return null;
    const who = alive(s).filter(j => j !== i && !busy(j) && s.pl[j].cash >= amt + 50); if (!who.length) return null;
    return { a: "offer", to: who[Math.floor(rng() * who.length)], give: { c: amt, p: [], j: [0, 0] }, get: { c: amt, p: [], j: [0, 0] }, bet: g };
  }
  // answering a bet: what winning and losing are worth to the bot, and how likely it is to win (skill games depend on the bot's level)
  function botBetAnswer(s, i, t, L) {
    if (tradeErr(s, t)) return "reject";
    const o = i === t.to ? t.from : t.to, mine = i === t.to ? t.get : t.give, theirs = i === t.to ? t.give : t.get, E = { c: 0, p: [], j: [0, 0] };
    const k1 = L === 1 ? 0.5 : L === 3 ? 1 : 0.8, k2 = L === 1 ? 0.2 : L === 3 ? 1.2 : 0.9;
    const vWin = tradeValue(s, i, { from: o, to: i, give: theirs, get: E }, k1, k2), vLose = tradeValue(s, i, { from: i, to: o, give: mine, get: E }, k1, k2);
    const pw = t.bet === "draw" || t.bet === "mini" ? [0.4, 0.5, 0.6][L - 1] : 0.5, val = pw * vWin + (1 - pw) * vLose;
    if (s.pl[i].cash - mine.c < (L === 1 ? 0 : 60)) return "reject";
    return val >= (L === 1 ? -40 : L === 3 ? 20 : -5) ? "accept" : "reject";
  }
  // how good it would be for player i to end up on square sq (items, the BAC die)
  function landValue(s, i, sq) {
    const q = SQ[sq], p = s.pl[i]; let v = 0;
    if (s.bagel && s.bagel.sq === sq) v += s.bagel.k === "gold" ? 100 : -40;
    (s.drops || []).forEach(d => { if (d.sq === sq) v += d.k === "box" ? 70 : 100; });
    if (s.tim && s.tim.sq === sq) v -= 60;
    if (isOwnable(sq)) {
      const o = s.own[sq];
      if (o < 0) v += p.cash >= buyPrice(s, i, sq) ? 40 + (q.t === "p" && GSQ[q.g].filter(x => x !== sq).every(x => s.own[x] === i) ? 300 : 0) : 5;
      else if (o === i) v += s.set.homeBonus ? 50 : 10;
      else v -= rentOf(s, sq, 7);
    }
    else if (q.t === "tax") v -= taxOf(s, i, q);
    else if (q.t === "gojail") v -= 150;
    else if (q.t === "go") v += 100;
    else if (q.t === "rng" || q.t === "gc") v += 10;
    else if (q.t === "afk" && s.set.jackpot) v += s.pot;
    return v;
  }
  function botItem(s, i, rng, L) {
    const p = s.pl[i]; if (!p.it || !p.it.length || p.usedIt === s.turns || (L === 1 && rng() < 0.5)) return null;
    const others = alive(s).filter(j => j !== i), lead = others.slice().sort((a, b) => worth(s, b) - worth(s, a) || a - b)[0];
    for (const k of p.it) {
      const I = ITEMS[k]; if (!I || I.pass || (p.jail && I.move)) continue;
      if (k === "bread" || k === "rave" || k === "gift") return { a: "item", k };
      if (k === "magnet" && ((s.drops && s.drops.length) || (s.bagel && s.bagel.k === "gold"))) return { a: "item", k };
      if ((k === "spoon" || k === "lag" || k === "ice") && lead !== undefined) return { a: "item", k, t: lead };
      if (k === "ufo" && lead !== undefined && !s.pl[lead].jail && rng() < 0.6) return { a: "item", k, t: lead };
      if (k === "swap" && lead !== undefined && !s.pl[lead].jail && rng() < 0.3) return { a: "item", k, t: lead };
      if (k === "card") { const sqs = OWN.filter(x => SQ[x].t === "p" && s.own[x] >= 0 && s.own[x] !== i && !s.pl[s.own[x]].out && !(s.tim && s.tim.sq === x)).sort((a, b) => rentOf(s, b, 7) - rentOf(s, a, 7)); if (sqs.length) return { a: "item", k, t: sqs[0] }; }
      if (k === "aim") { let best = 0, bv = 40; for (let n = 1; n <= 6; n++) { const v = landValue(s, i, (p.pos + n) % 40); if (v > bv) { bv = v; best = n; } } if (best) return { a: "item", k, t: best }; }
      if (k === "ticket") { const opts = RR.filter(x => x !== p.pos).map(x => [x, landValue(s, i, x)]).sort((a, b) => b[1] - a[1]); if (opts.length && opts[0][1] >= 40) return { a: "item", k, t: opts[0][0] }; }
      if (k === "gps") { for (let n = 1; n < 40; n++) { const x = (p.pos + n) % 40; if (isOwnable(x) && s.own[x] < 0) { if (landValue(s, i, x) >= 40) return { a: "item", k }; break; } } }
      if ((k === "tri" || k === "burger" || k === "again") && rng() < 0.5) return { a: "item", k };
    }
    return null;
  }
  function botScore(g, L, rng) { const m = MINIS[g] || MINIS[0], mu = m.bot[Math.max(0, Math.min(2, L - 1))], z = (rng() + rng() + rng() - 1.5) * 1.15; return Math.max(0, Math.min(100, Math.round(mu + z * 18))); }
  function botManage(s, i, rng, L) {
    const p = s.pl[i], res = reserve(s, i, L);
    const inSet = x => SQ[x].t === "p" && groupFull(s.own, SQ[x].g, i);
    const morts = OWN.filter(x => s.own[x] === i && s.mort[x]).sort((a, b) => (inSet(b) - inSet(a)) || SQ[b].price - SQ[a].price);
    for (const x of morts) if (p.cash - unmortCost(x) >= res + 60) return { a: "unmort", sq: x };
    let best = null, score = 0;
    OWN.forEach(x => {
      if (SQ[x].t !== "p" || buildErr(s, i, x)) return;
      const q = SQ[x], cost = upCost(s, i, x); if (p.cash - cost < res && cost > 0) return;
      const gain = q.rent[s.lvl[x] + 1] - (s.lvl[x] ? q.rent[s.lvl[x]] : q.rent[0] * 2), sc = gain / cost + (s.lvl[x] < 3 ? 0.5 : 0);
      if (sc > score) { score = sc; best = x; }
    });
    if (best !== null && (L > 1 || rng() < 0.7)) return { a: "build", sq: best };
    return null;
  }
  function botRaise(s, i) {
    const mine = OWN.filter(x => s.own[x] === i), inSet = x => SQ[x].t === "p" && groupFull(s.own, SQ[x].g, i);
    const m1 = mine.filter(x => !mortErr(s, i, x) && !inSet(x)).sort((a, b) => SQ[a].price - SQ[b].price);
    if (m1.length) return { a: "mort", sq: m1[0] };
    const sl = mine.filter(x => !sellErr(s, i, x)).sort((a, b) => GROUPS[SQ[a].g].house - GROUPS[SQ[b].g].house || s.lvl[b] - s.lvl[a]);
    if (sl.length) return { a: "sell", sq: sl[0] };
    const m2 = mine.filter(x => !mortErr(s, i, x)).sort((a, b) => SQ[a].price - SQ[b].price);
    if (m2.length) return { a: "mort", sq: m2[0] };
    return null;
  }
  function botBuy(s, i, rng, L, afk) {
    const p = s.pl[i], sq = p.pos, q = SQ[sq], after = p.cash - buyPrice(s, i, sq); if (after < 0) return false;
    if (afk) return after >= 300;
    if (q.t === "p") {
      const others = GSQ[q.g].filter(x => x !== sq);
      if (others.every(x => s.own[x] === i)) return true;
      const ow = others.map(x => s.own[x]);
      if (ow.every(x => x >= 0 && x === ow[0] && x !== i)) return after >= 10;
    }
    if (L === 1) return after >= 60;
    return after >= Math.min(250, reserve(s, i, L) * 0.6);
  }
  // the aucMort rule: a Regular or Committed bot bidding on the last property of its own set may mortgage other things to afford it
  function botFinish(s, i, L) {
    const u = s.auc, q = u && SQ[u.sq];
    return !!(s.set.aucMort && L >= 2 && q && q.t === "p" && GSQ[q.g].filter(x => x !== u.sq).every(x => s.own[x] === i));
  }
  const botWant = (s, i, L) => Math.round(SQ[s.auc.sq].price * (L === 3 ? 1.9 : 1.5) / 5) * 5;
  // ...and the same bot landing on the last property of its own set without the cash mortgages other things to buy it outright
  function botBuyFinish(s, i, L) {
    const sq = s.pl[i].pos, q = SQ[sq];
    return !!(s.set.aucMort && L >= 2 && q && q.t === "p" && GSQ[q.g].filter(x => x !== sq).every(x => s.own[x] === i) && s.pl[i].cash + raisable(s, i) >= buyPrice(s, i, sq));
  }
  function botAucRaise(s, i, need) {   // one thing to mortgage (never part of a finished set), while it still needs more cash
    if (s.pl[i].cash >= need) return null;
    const inSet = x => SQ[x].t === "p" && groupFull(s.own, SQ[x].g, i);
    const m1 = OWN.filter(x => s.own[x] === i && !mortErr(s, i, x) && !inSet(x)).sort((a, b) => SQ[a].price - SQ[b].price);
    return m1.length ? { a: "mort", sq: m1[0] } : null;
  }
  function botBid(s, i, rng, L) {
    const u = s.auc, q = SQ[u.sq], p = s.pl[i]; let v = q.price;
    if (q.t === "p") {
      const others = GSQ[q.g].filter(x => x !== u.sq);
      if (others.every(x => s.own[x] === i)) v *= L === 3 ? 1.9 : 1.5;
      else { const ow = others.map(x => s.own[x]); if (ow.every(x => x >= 0 && x === ow[0] && x !== i)) v *= 1.35; }
    } else if (q.t === "rr") v *= 1 + 0.2 * RR.filter(x => s.own[x] === i).length;
    v *= L === 1 ? 0.55 + rng() * 0.35 : L === 3 ? 0.95 + rng() * 0.25 : 0.8 + rng() * 0.25;
    const cap = p.cash - (L === 1 ? 20 : Math.min(150, reserve(s, i, L) * 0.5));
    return Math.max(0, Math.min(Math.floor(cap / 5) * 5, Math.round(v / 5) * 5));
  }
  function bot(s, i, rng, o) {
    rng = rng || Math.random; o = o || {};
    const p = s && s.pl[i]; if (!p || s.ph === "over" || p.out) return null;
    const L = o.afk ? 2 : (p.bot || 2), t = s.trades.find(x => x.to === i);
    if (t && !o.afk) return { a: t.bet ? botBetAnswer(s, i, t, L) : botAnswer(s, i, t, L), id: t.id };
    if (t && o.reject) return { a: "reject", id: t.id };   // autopilot for someone who walked away: say no to offers
    if (s.ph === "mini" && s.mini && s.mini.need.includes(i) && s.mini.sc[i] === undefined) return { a: "mini", v: o.afk ? 0 : botScore(s.mini.g, L, rng) };
    const du = duelsFor(s, i)[0];
    if (du && (!o.afk || o.reject)) return { a: "duel", id: du.id, v: du.g === "rps" ? Math.floor(rng() * 3) : o.afk ? 0 : botScore(du.mg, L, rng) };
    if (s.ph === "bid" && s.auc && s.auc.open) {   // open auction: raise in steps toward what the property is worth to this bot, then drop out
      if (s.auc.turn !== i) return null;
      const u = s.auc, min = u.hi + AUC_STEP; if (o.afk) return { a: "bid", v: 0 };
      let cap = botBid(s, i, rng, L);
      if (cap < min && botFinish(s, i, L)) {   // the last property of its set: worth mortgaging other things for (aucMort rule)
        const want = botWant(s, i, L);
        if (want >= min) { if (p.cash < min) { const m = botAucRaise(s, i, min); if (m) return m; } cap = Math.min(want, p.cash); }
      }
      if (cap < min) return { a: "bid", v: 0 };
      return { a: "bid", v: Math.min(cap, Math.max(min, Math.round((u.hi + (cap - u.hi) * (u.hist.length ? 0.35 : 0.5)) / AUC_STEP) * AUC_STEP)) };
    }
    if (s.ph === "bid" && s.auc && s.auc.need.includes(i) && s.auc.bids[i] === undefined) {
      if (o.afk) return { a: "bid", v: 0 };
      if (botFinish(s, i, L)) { const want = botWant(s, i, L), m = botAucRaise(s, i, want); if (m) return m; return { a: "bid", v: Math.max(botBid(s, i, rng, L), Math.min(want, p.cash)) }; }
      return { a: "bid", v: botBid(s, i, rng, L) };
    }
    if (s.ph === "owe" && s.debt && s.debt.p === i) return p.cash >= s.debt.amt ? { a: "pay" } : botRaise(s, i) || { a: "bankrupt" };
    if (i !== s.cur) return null;
    if (s.ph === "buy") {
      if (!o.afk && p.cash < buyPrice(s, i, p.pos) && botBuyFinish(s, i, L)) { const m = botAucRaise(s, i, buyPrice(s, i, p.pos)); if (m) return m; }
      return { a: botBuy(s, i, rng, L, o.afk) ? "buy" : "decline" };
    }
    if (s.ph === "tim") {
      if (o.afk) return { a: p.cash >= timTerms(s) ? "terms" : "fight" };
      const sq = s.tim ? s.tim.sq : -1, ow = sq >= 0 ? s.own[sq] : -1;
      if (ow === i || p.cash < timTerms(s)) return { a: "fight" };
      if (L >= 2 && ow >= 0) { const q2 = SQ[sq], r2 = s.lvl[sq] ? q2.rent[s.lvl[sq]] : q2.rent[0] * (groupFull(s.own, q2.g, ow) ? 2 : 1); if (r2 >= 150) return { a: "terms" }; }   // leave him there: he's blocking a rival's big rent
      if (L === 1) return { a: rng() < 0.5 ? "fight" : "terms" };
      return { a: (7 - timNeed(s)) / 6 >= 0.5 || p.cash >= 400 ? "fight" : "terms" };
    }
    if (s.ph === "bus" && s.bus) { const b = s.bus, opts = [b.d[0], b.d[1], b.d[0] + b.d[1]].map((n, v) => { n += b.plus || 0; return [v, landValue(s, i, ((p.pos + (b.rev ? -n : n)) % 40 + 40) % 40)]; }).sort((x, y) => y[1] - x[1] || y[0] - x[0]); return { a: "bus", v: opts[0][0] }; }
    if (s.ph === "warp") { let best = -1, bv = -1e9; for (let x = 0; x < 40; x++) { if (x === p.pos || x === 30) continue; const v = landValue(s, i, x) + (x < p.pos ? 60 : 0); if (v > bv) { bv = v; best = x; } } return { a: "goto", sq: best }; }
    if (s.ph === "roll") {
      if (!o.afk) { const m = botManage(s, i, rng, L) || botOffer(s, i, rng, L) || botBetOffer(s, i, rng, L) || botItem(s, i, rng, L); if (m) return m; }
      if (p.jail) {
        const early = OWN.filter(x => s.own[x] < 0).length > 6;
        if (early && !o.afk) { if (p.goo[0] + p.goo[1]) return { a: "card" }; if (p.cash >= bailAmt(s) + reserve(s, i, L) * 0.5) return { a: "bail" }; }
      }
      return { a: "roll" };
    }
    if (s.ph === "end") { if (!o.afk) { const m = botManage(s, i, rng, L); if (m) return m; } return { a: "end" }; }
    return null;
  }

  /* ---------- 11. PROGRESS: levels, XP, coins, achievements and cosmetics ----------
     The server hands these out (online games from its own copy of the game; solo games from the summary the page sends, with limits),
     the page only shows them. summary(state, i) is what a finished game is worth to player i. */
  const XP_NEED = l => 100 + 50 * (l - 1);   // XP to go from level l to l + 1
  function levelOf(xp) { let l = 1, left = Math.max(0, Math.floor(xp || 0)); while (left >= XP_NEED(l) && l < 99) { left -= XP_NEED(l); l++; } return { level: l, into: left, need: XP_NEED(l) }; }
  function summary(s, i, humans) {
    const p = s.pl[i], st = p.st || {};
    return { rounds: s.set.rounds ? Math.min(s.round, s.set.rounds) : s.round, len: s.set.len || "", win: s.win === i ? 1 : 0, place: p.place || 0, out: p.out ? 1 : 0, worth: p.out ? 0 : worth(s, i),
      props: OWN.filter(x => s.own[x] === i).length, sets: st.sets || 0, crown: st.crown || 0, ups: st.ups || 0, big: st.big || 0, rent: st.rent || 0, tim: st.tim || 0, bagel: st.bagel || 0,
      trades: st.trades || 0, auc: st.auc || 0, jail: st.jail || 0, dbl: st.dbl || 0, owed: st.owed || 0, ko: st.ko || 0, laps: st.laps || 0, players: s.pl.length, humans: humans || 0, gaveUp: p.left ? 1 : 0,
      minis: st.minis || 0, bets: st.bets || 0, betbig: st.betbig || 0, rpsw: st.rpsw || 0, items: st.items || 0, tri: st.tri || 0, runin: st.runin || 0, iron: st.iron || 0,
      chaos: s.set.chaos ? 1 : 0, mini: s.set.mini ? 1 : 0, ot: s.set.ot && s.round >= s.set.ot ? 1 : 0 };
  }
  // XP for a finished game: longer games and better finishes are worth more; games against people count extra. Solo games (vs bots, on your device) give 60%.
  function gameXP(sum, online) {
    let xp = 20 + 3 * Math.min(40, sum.rounds || 0) + (sum.win ? 60 : sum.place === 2 ? 25 : 0) + 10 * Math.min(4, sum.humans || 0);
    if (!online) xp = Math.round(xp * 0.6);
    return sum.gaveUp ? Math.min(xp, 15) : xp;
  }
  // t(sum, tot, level): sum = this game, tot = your totals including this game
  const ACH = [
    { id: "first", n: "First Roll", d: "Finish a game.", c: 25, t: (g, T) => T.games >= 1 },
    { id: "win1", n: "Back And Committed", d: "Win a game.", c: 50, t: (g, T) => T.wins >= 1 },
    { id: "games10", n: "Regular Caller", d: "Finish 10 games.", c: 100, t: (g, T) => T.games >= 10 },
    { id: "win10", n: "Committed for Life", d: "Win 10 games.", c: 200, t: (g, T) => T.wins >= 10 },
    { id: "games50", n: "Day 300", d: "Finish 50 games.", c: 300, t: (g, T) => T.games >= 50 },
    { id: "set", n: "Full Set", d: "Own a whole set.", c: 30, t: g => g.sets >= 1 },
    { id: "sets3", n: "Collector", d: "Complete 3 sets in one game.", c: 100, t: g => g.sets >= 3 },
    { id: "crown", n: "Crowned", d: "Max out a property (👑).", c: 60, t: g => g.crown >= 1 },
    { id: "landlord", n: "Landlord", d: "Finish a game owning 10 or more properties.", c: 80, t: g => !g.out && g.props >= 10 },
    { id: "tycoon", n: "Tycoon", d: "Finish a game worth ₵10,000 or more.", c: 120, t: g => g.worth >= 10000 },
    { id: "rent500", n: "Pay Up", d: "Collect ₵500 or more rent in one go.", c: 60, t: g => g.big >= 500 },
    { id: "rent1500", n: "Highway Robbery", d: "Collect ₵1,500 or more rent in one go.", c: 150, t: g => g.big >= 1500 },
    { id: "timrek", n: "Timrek Slayer", d: "Beat Timrek the Terrible.", c: 50, t: (g, T) => T.tim >= 1 },
    { id: "timrek5", n: "Timrek’s Nightmare", d: "Beat Timrek 5 times.", c: 150, t: (g, T) => T.tim >= 5 },
    { id: "bagel", n: "Bagel Baron", d: "Collect 3 good bagels in one game.", c: 40, t: g => g.bagel >= 3 },
    { id: "trader", n: "Dealmaker", d: "Make 3 trades in one game.", c: 60, t: g => g.trades >= 3 },
    { id: "auction", n: "Going Once", d: "Win an auction.", c: 30, t: g => g.auc >= 1 },
    { id: "wac", n: "We Are Committed", d: "Get stuck in WAC 3 times in one game.", c: 30, t: g => g.jail >= 3 },
    { id: "dbl", n: "Doubles Trouble", d: "Roll doubles 5 times in one game.", c: 30, t: g => g.dbl >= 5 },
    { id: "laps", n: "Frequent Caller", d: "Pass Welcome In! 10 times in one game.", c: 50, t: g => g.laps >= 10 },
    { id: "comeback", n: "Comeback Call", d: "Win a game after owing more than you had.", c: 100, t: g => g.win && g.owed },
    { id: "ko3", n: "Wrecking Ball", d: "Bankrupt 3 players in one game.", c: 120, t: g => g.ko >= 3 },
    { id: "classic", n: "Last One Standing", d: "Win a Classic game (no round limit).", c: 150, t: g => g.win && g.len === "classic" },
    { id: "online", n: "Online", d: "Finish an online game with another person.", c: 40, t: (g, T) => T.online >= 1 },
    { id: "beatfriend", n: "Beat a Friend", d: "Win an online game against another person.", c: 80, t: (g, T) => T.owins >= 1 },
    { id: "lvl5", n: "Level 5", d: "Reach level 5.", c: 0, t: (g, T, L) => L >= 5 },
    { id: "lvl10", n: "Level 10", d: "Reach level 10.", c: 0, t: (g, T, L) => L >= 10 },
    // 2.0
    { id: "mini1", n: "Party Starter", d: "Win a minigame.", c: 30, t: g => g.minis >= 1 },
    { id: "mini10", n: "Minigame Star", d: "Win 10 minigames.", c: 150, t: (g, T) => T.minis >= 10 },
    { id: "party", n: "Party Animal", d: "Finish 5 games with minigames on.", c: 80, t: (g, T) => T.parties >= 5 },
    { id: "bet1", n: "High Roller", d: "Win a bet.", c: 30, t: g => g.bets >= 1 },
    { id: "betbig", n: "All In", d: "Win a bet with ₵1,000 or more riding on it.", c: 100, t: g => g.betbig >= 1000 },
    { id: "rps", n: "Rock Solid", d: "Win a rock paper scissors bet.", c: 30, t: g => g.rpsw >= 1 },
    { id: "items5", n: "Power User", d: "Use 5 items in one game.", c: 60, t: g => g.items >= 5 },
    { id: "ironman", n: "Is That Ironman?", d: "Block a rent with an Ironman Suit.", c: 30, t: g => g.iron >= 1 },
    { id: "chaoswin", n: "Agent of Chaos", d: "Win a game with chaos events on.", c: 100, t: g => g.win && g.chaos },
    { id: "triples", n: "Speed Demon", d: "Roll triples on the BAC die.", c: 60, t: g => g.tri >= 1 },
    { id: "runin3", n: "PVPHQ Regular", d: "Win 3 run-ins in one game.", c: 50, t: g => g.runin >= 3 },
    { id: "otwin", n: "Overtime", d: "Win a game that went into overtime.", c: 80, t: g => g.win && g.ot },
    { id: "lvl20", n: "Level 20", d: "Reach level 20.", c: 0, t: (g, T, L) => L >= 20 },
    { id: "lvl30", n: "Level 30", d: "Reach level 30.", c: 0, t: (g, T, L) => L >= 30 },
  ];
  // cosmetics: bought with coins (price), unlocked at a level (lvl), by an achievement (ach) or by a stamp from another BAC game (x). Others see them in online games.
  const COS = {
    dice: [{ id: "classic", n: "Classic" }, { id: "bac", n: "BAC Blue", price: 150 }, { id: "bagel", n: "Bagel", price: 300 }, { id: "snow", n: "Winter Bagel", price: 400 }, { id: "gold", n: "Golden", price: 600 },
      { id: "glitch", n: "Call Dropped", price: 800 }, { id: "timrek", n: "Timrek Green", lvl: 8 }, { id: "day300", n: "Day 300", ach: "games50" },
      { id: "bacemon", n: "BACemon", x: "dice" },   // x = unlocked by a stamp from another BAC game (the profile's x, see shared/stampdata.js)
      { id: "shark", n: "Raver Shark", price: 350 }, { id: "choc", n: "Hersheypark Chocolate", price: 450 }, { id: "zebra", n: "Baked Zebra Bread", price: 550 }, { id: "slime", n: "Slimy", price: 500 },
      { id: "night", n: "Night Call", lvl: 12 }, { id: "holo", n: "Holographic", lvl: 25 }, { id: "party", n: "Party", ach: "mini10" }, { id: "chaos", n: "Chaos", ach: "chaoswin" },
      { id: "legacy", n: "Legacy", x: "dice_leg" }, { id: "foil", n: "Foil Card", x: "dice_foil" }, { id: "pixel", n: "Arcade Pixel", x: "dice_pixel" }, { id: "money", n: "Billionaire", x: "dice_bil" },
      { id: "goldmon", n: "Golden BACemon", x: "dice_gold" }, { id: "century", n: "Many Lives", x: "dice_100" }],
    ring: [{ id: "none", n: "No ring" }, { id: "glow", n: "Committed Glow", lvl: 5 }, { id: "gold", n: "Gold", price: 400 }, { id: "ice", n: "Frozen", price: 500 }, { id: "rainbow", n: "Rainbow", price: 900 },
      { id: "fire", n: "On Fire", lvl: 10 }, { id: "crown", n: "Crowned", ach: "crown" }, { id: "bagelday", n: "Bagel Day", x: "ring" },
      { id: "shark", n: "Shark Fin", price: 450 }, { id: "notes", n: "Rave Notes", price: 600 }, { id: "storm", n: "Thunderstorm", lvl: 15 }, { id: "party", n: "Party Lights", ach: "party" },
      { id: "boss", n: "Boss Aura", x: "ring_boss" }, { id: "century", n: "Century", x: "ring_100" }, { id: "goldmon", n: "Golden BACemon", x: "ring_gold" }, { id: "badges", n: "Badge Case", x: "ring_badge" },
      { id: "cards", n: "Card Shark", x: "ring_card" }, { id: "stamp", n: "Stamp Collector", x: "ring_stamp" }],
    title: [{ id: "none", n: "No title" }, { id: "newcomer", n: "New Caller", lvl: 2 }, { id: "lurker", n: "Professional Lurker", price: 150 }, { id: "landlord", n: "The Landlord", price: 250 },
      { id: "regular", n: "Regular", lvl: 4 }, { id: "chaos", n: "Agent of Chaos", price: 500 }, { id: "baron", n: "Bagel Baron", ach: "bagel" }, { id: "slayer", n: "Timrek Slayer", ach: "timrek" },
      { id: "dealer", n: "Dealmaker", ach: "trader" }, { id: "tycoon", n: "Tycoon", ach: "tycoon" }, { id: "committed", n: "Back And Committed", ach: "win10" }, { id: "legend", n: "BAC Legend", lvl: 20 },
      { id: "bacchamp", n: "BACemon Champion", x: "title_champ" }, { id: "bosshunter", n: "Boss Hunter", x: "title_boss" },
      { id: "runback", n: "Let’s Run That Back", price: 300 }, { id: "show", n: "Enjoy the Show", price: 350 }, { id: "incredible", n: "Never Too Incredible", price: 600 }, { id: "gambler", n: "The Gambler", price: 400 },
      { id: "party", n: "Party Animal", ach: "party" }, { id: "star", n: "Minigame Star", ach: "mini10" }, { id: "roller", n: "High Roller", ach: "bet1" }, { id: "allin", n: "All In", ach: "betbig" },
      { id: "speed", n: "Speed Demon", ach: "triples" }, { id: "ironman", n: "Is That Ironman?", ach: "ironman" }, { id: "veteran", n: "Day 300 Veteran", lvl: 30 },
      { id: "keeper", n: "Call Keeper", x: "title_keeper" }, { id: "achiever", n: "Overachiever", x: "title_ach" }, { id: "billionaire", n: "Billionaire", x: "title_bil" }, { id: "famous", n: "BAC Famous", x: "title_fame" },
      { id: "oldsoul", n: "Old Soul", x: "title_soul" }, { id: "researcher", n: "Researcher", x: "title_dex" }, { id: "completionist", n: "Completionist", x: "title_all" }, { id: "royalty", n: "Bagel Royalty", x: "title_royal" },
      { id: "arcade", n: "Arcade Master", x: "title_arcade" }, { id: "trainer", n: "Golden Trainer", x: "title_gold" },
      { id: "nuzlocker", n: "Nuzlocker", x: "title_nuz" }, { id: "hardcore", n: "Hardcore", x: "title_hard" }, { id: "soulbound", n: "Soul Bound", x: "title_slink" },
      { id: "nuzlegend", n: "Nuzlocke Legend", x: "title_nuz100" }, { id: "unbreakable", n: "Unbreakable", x: "title_soul100" }],
    // a trail of little things behind your piece when it moves (everyone sees it)
    trail: [{ id: "none", n: "No trail" }, { id: "sparkle", n: "Sparkles", lvl: 3 }, { id: "fire", n: "Flames", price: 500 }, { id: "snow", n: "Snowflakes", price: 400 }, { id: "notes", n: "Music Notes", price: 450 },
      { id: "coins", n: "Commitment", price: 700 }, { id: "stars", n: "Stars", lvl: 18 }, { id: "slime", n: "Slime", ach: "items5" }, { id: "bagel", n: "Bagel Crumbs", x: "trail_bagel" },
      { id: "pixel", n: "Pixel Dust", x: "trail_pixel" }, { id: "flutter", n: "Butterflies", x: "trail_fly" }, { id: "cards", n: "BAC Cards", x: "trail_cards" }],
    // what bursts out when you buy a property, finish a set or win (everyone sees it)
    fx: [{ id: "confetti", n: "Confetti" }, { id: "bagels", n: "Bagel Shower", price: 500 }, { id: "sharks", n: "Shark Party", price: 600 }, { id: "glitch", n: "Call Glitch", price: 700 },
      { id: "gold", n: "Golden Rain", lvl: 22 }, { id: "hearts", n: "Octopus Hearts", price: 450 }, { id: "fireworks", n: "Fireworks", x: "fx_fire" }, { id: "cardburst", n: "Card Burst", x: "fx_cards" },
      { id: "pixels", n: "Pixel Burst", x: "fx_pixel" }, { id: "stamps", n: "Stamp Storm", x: "fx_stamps" }],
    // how the board looks on YOUR screen (only you see it)
    board: [{ id: "night", n: "BAC Night" }, { id: "day", n: "Daytime", price: 300 }, { id: "hershey", n: "Hersheypark", price: 600 }, { id: "winter", n: "Winter Bagel", price: 600 },
      { id: "rave", n: "Rave", price: 700 }, { id: "lab", n: "Timrek’s Lab", ach: "timrek5" }, { id: "pixel", n: "BACemon Pixel", x: "board_pixel" }, { id: "gold", n: "Golden", x: "board_gold" },
      { id: "island", n: "Island Party", x: "board_island" }, { id: "life", n: "BACLife", x: "board_life" }],
  };
  const COS_DEF = { dice: "classic", ring: "none", title: "none", trail: "none", fx: "confetti", board: "night" };
  const cosOf = (slot, id) => (COS[slot] || []).find(x => x.id === id) || null;
  // prof: { xp, ach: [ids], owned: [ids like "dice:gold"] }
  function cosUnlocked(prof, slot, id) { const c = cosOf(slot, id); if (!c) return false; if (c.x) return !!(prof.x && prof.x[c.x]); if (c.price) return (prof.owned || []).includes(slot + ":" + id); if (c.lvl) return levelOf(prof.xp).level >= c.lvl; if (c.ach) return (prof.ach || []).includes(c.ach); return true; }
  // a finished game's rewards. prof: { xp, coins, ach, tot }. Returns { xp, coins, ach (new ids), lv0, lv1, tot }
  function award(prof, sum, online) {
    const xp = gameXP(sum, online), lv0 = levelOf(prof.xp).level, lv1 = levelOf((prof.xp || 0) + xp).level, T = Object.assign({}, prof.tot || {});
    const add = (k, v) => { T[k] = (T[k] || 0) + (v || 0); };
    add("games", 1); add("wins", sum.win); add("tim", sum.tim); add("rounds", sum.rounds); add("minis", sum.minis); add("bets", sum.bets); if (sum.mini && !sum.gaveUp) add("parties", 1);
    if (online && sum.humans) { add("online", 1); add("owins", sum.win); }
    const have = new Set(prof.ach || []), fresh = sum.gaveUp ? ACH.filter(a => /^lvl/.test(a.id) && !have.has(a.id) && a.t(sum, T, lv1)) : ACH.filter(a => !have.has(a.id) && a.t(sum, T, lv1));
    const coins = Math.floor(xp / 4) + 50 * (lv1 - lv0) + fresh.reduce((c, a) => c + a.c, 0);
    return { xp, coins, ach: fresh.map(a => a.id), lv0, lv1, tot: T };
  }
  const PROG = { XP_NEED, levelOf, summary, gameXP, ACH, COS, COS_DEF, cosOf, cosUnlocked, award };

  return {
    VERSION, M, CALLERS, PROG, AUC_STEP, PROPS, GROUPS, SQ, GSQ, RR, UT, OWN, CARDS, GOO, LENGTHS, DEFAULTS, RULE_FLAGS, GO_PAY, COLORS, HARD_STOP, EMOTES, TIM_TERMS, TIM_LOSS,
    ITEMS, ITEM_IDS, ITEM_MAX, CHAOS, CHAOS_IDS, MINIS, DRAW, MINI_PRIZES, BET_GAMES, SPEED, PICKS, SHORT_H, SHORT_C,
    miniPrizes, buyPrice, upCost, bailAmt, timNeed, timReward, timTerms, timLoss, otMult, taxOf, bankUps, botDue, duelsFor, cxOn, landValue, stakeVal, isV2,
    init(seats, set, rng) {
      rng = rng || Math.random; set = cleanSet(set);
      const n = Math.max(2, Math.min(6, (seats || []).length));
      const s = { v: VERSION, set, pl: [], own: Array(40).fill(-1), lvl: Array(40).fill(0), mort: Array(40).fill(0), cur: 0, first: 0, ph: "roll", dice: [0, 0], again: 0,
        auc: null, debt: null, trades: [], tid: 1, decks: { rng: shuffle([...Array(CARDS.rng.length).keys()], rng), gc: shuffle([...Array(CARDS.gc.length).keys()], rng) },
        bagel: null, tim: null, timw: 0, timcd: 0, pot: set.jackpot ? set.jarSeed || 0 : 0, round: 1, turns: 0, evs: [], evn: 1, win: -1, rej: [],
        dsum: 0, drops: [], duels: [], stk: {}, hw: [], cx: null };
      for (let i = 0; i < n; i++) {
        const x = seats[i] || {};
        s.pl.push({ n: String(x.n || "Player " + (i + 1)).slice(0, 24), tok: Math.max(0, Math.min(CALLERS.length - 1, x.tok | 0)), cash: set.cash, pos: 0, jail: 0, out: 0, goo: [0, 0], dbl: 0,
          bot: Math.max(0, Math.min(3, x.bot | 0)), frz: 0, lo: -99, st: { rent: 0, big: 0, laps: 0 }, place: 0, it: [] });
      }
      s.cur = s.first = Math.floor(rng() * n);
      if (set.deal) {
        for (let tries = 0; tries < 60; tries++) {
          const own = Array(40).fill(-1), pool = shuffle(OWN.slice(), rng); let k = 0;
          for (let r = 0; r < set.deal; r++) for (let i = 0; i < n; i++) own[pool[k++]] = i;
          const bad = s.pl.some((p, i) => GROUPS.some((g, gi) => groupFull(own, gi, i)) || UT.every(x => own[x] === i));
          if (!bad || tries === 59) { s.own = own; break; }
        }
        s.pl.forEach((p, i) => ev(s, { k: "dealt", p: i, sqs: OWN.filter(x => s.own[x] === i) }));
      }
      ev(s, { k: "start", p: s.cur }); ev(s, { k: "turn", p: s.cur });
      return s;
    },
    act, abandon, needs, pending, view, legal, bot, worth, rentOf, unmortCost, mortFee, buildErr, sellErr, mortErr, unmortErr, tradeErr, cleanSide, groupFull, cleanSet, clone, alive, raisable,
    tradeValue: (s, i, t) => tradeValue(s, i, { ...t, give: cleanSide(t.give), get: cleanSide(t.get) }, 0.8, 0.9),
  };
});
