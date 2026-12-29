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
    ],
  };
  const GOO = { rng: CARDS.rng.findIndex(c => c.fx.k === "goo"), gc: CARDS.gc.findIndex(c => c.fx.k === "goo") };   // the BAC Invite card in each deck

  /* ---------- 4. SETTINGS ---------- */
  const LENGTHS = { quick: 20, std: 40, long: 80, classic: 0 };   // rounds; 0 = until one player is left (with a hard stop, see HARD_STOP)
  const HARD_STOP = 150;
  const DEFAULTS = { len: "classic", cash: 1500, auction: 1, bidMode: "open", jackpot: 0, bagels: 1, go: "bac", deal: 0, timrek: 1, jailRent: 1, firstLap: 0, evenBuild: 1, doubles3: 1, toBank: 0, aucMort: 1 };
  // bidMode: "open" = the bidding goes around the table and anyone can raise until everyone else drops out; "sealed" = everyone bids once, in secret.
  // A game started before open auctions existed has no bidMode, and keeps its sealed bids.
  const AUC_STEP = 10;   // open auctions: the smallest bid, and the smallest raise
  // toBank (house rule, off by default): a bankrupt player's properties go back on the market instead of to whoever they owed
  // aucMort (on by default): in an auction, whoever's turn it is to bid may sell upgrades and mortgage to raise the money first.
  //   It also covers landing on something you can't afford: raise the money the same way and buy it, so it never goes to auction.
  //   A game started before this rule existed has no aucMort, so it keeps the old way (bid only with the cash you have).
  const RULE_FLAGS = ["auction", "jackpot", "bagels", "timrek", "jailRent", "firstLap", "evenBuild", "doubles3", "toBank", "aucMort"];
  // Welcome In! pays [when you pass it, when you land right on it]. bac = the BACopoly rule, classic = the board game, double = the house rule
  const GO_PAY = { bac: [100, 200], classic: [200, 200], double: [200, 400] };
  const COLORS = ["#ff5d73", "#4aa3ff", "#3ddc97", "#ffc857", "#b07cff", "#ff8a3c"];
  // quick chat: preset lines only (no free typing), sent as their number
  const EMOTES = ["Hey, look!", "Let’s run that back", "Enjoy the show", "That’s the BAC guarantee", "Never too incredible", "Wabadable approved", "Fiddlesticks", "So funny", "Is everyone stupid?", "Goober", "Welcome in!", "GG", "🥯", "😂", "😭", "🙏", "👀", "🔥", "Timrek the Terrible!", "Read the terms of service"];   // only ever add to the END (games send the number)
  const BAGEL_CHANCE = 0.45, BAGEL_ROUNDS = 3;   // a bagel turns up at the start of about every other round and stays for 3 rounds
  /* Timrek the Terrible takes the host chair on someone's property: while he sits there it earns its owner nothing. Whoever lands on him either fights
     (one die: beat his number for a reward, and he leaves; he gets tougher every time he is beaten) or pays to agree to his terms and moves on.
     If nobody beats him he gets bored and leaves after a few rounds, then comes back later. */
  const TIM_FIRST = 3, TIM_CHANCE = 0.4, TIM_ROUNDS = 4, TIM_LOSS = 100, TIM_TERMS = 50;
  const timNeed = s => Math.min(5, 3 + (s.timw || 0));                       // roll 3+ to beat him, then 4+, then 5+
  const timReward = s => Math.min(300, 150 + 50 * (s.timw || 0));
  function cleanSet(o) {
    o = o || {}; const s = Object.assign({}, DEFAULTS);
    if (Object.prototype.hasOwnProperty.call(LENGTHS, o.len)) s.len = o.len;
    s.rounds = LENGTHS[s.len];
    if ([1000, 1500, 2000, 2500].includes(+o.cash)) s.cash = +o.cash;
    s.go = Object.prototype.hasOwnProperty.call(GO_PAY, o.go) ? o.go : o.goDouble ? "double" : DEFAULTS.go;
    RULE_FLAGS.forEach(k => { if (o[k] !== undefined) s[k] = o[k] ? 1 : 0; });
    if ([0, 1, 2, 3].includes(+o.deal)) s.deal = +o.deal;
    s.bidMode = o.bidMode === "sealed" ? "sealed" : "open";
    return s;
  }

  /* ---------- 5. SMALL HELPERS ---------- */
  const clone = o => JSON.parse(JSON.stringify(o));
  const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const d6 = rng => 1 + Math.floor(rng() * 6);
  const alive = s => s.pl.map((p, i) => i).filter(i => !s.pl[i].out);
  const isOwnable = sq => OWN.includes(sq);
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
    }
  }
  function worth(s, i) {
    let w = s.pl[i].cash;
    OWN.forEach(x => { if (s.own[x] === i) w += (s.mort[x] ? SQ[x].price / 2 : SQ[x].price) + (SQ[x].t === "p" ? s.lvl[x] * GROUPS[SQ[x].g].house : 0); });
    return Math.round(w);
  }
  function rentOf(s, sq, dsum) {
    const o = s.own[sq], q = SQ[sq];
    if (o < 0 || s.mort[sq] || (s.tim && s.tim.sq === sq)) return 0;
    if (q.t === "p") { const l = s.lvl[sq]; return l ? q.rent[l] : q.rent[0] * (groupFull(s.own, q.g, o) ? 2 : 1); }
    if (q.t === "rr") return RR_RENT[RR.filter(x => s.own[x] === o).length];
    if (q.t === "ut") return (dsum || 7) * (UT.every(x => s.own[x] === o) ? 10 : 4);
    return 0;
  }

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
  function salary(s, i, landed) { const amt = (GO_PAY[goMode(s)] || GO_PAY.classic)[landed ? 1 : 0]; s.pl[i].cash += amt; s.pl[i].st.laps++; ev(s, { k: "go", p: i, amt, land: landed ? 1 : 0 }); }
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
  function toJail(s, i) { const p = s.pl[i], from = p.pos; p.pos = 10; p.jail = 1; p.dbl = 0; s.again = 0; ev(s, { k: "jail", p: i, from }); }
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
    if (s.bagel && s.bagel.sq === sq) grabBagel(s, i);
    if (s.tim && s.tim.sq === sq) { s.ph = "tim"; ev(s, { k: "timmeet", p: i, sq, need: timNeed(s), amt: timReward(s) }); return; }
    if (q.t === "go") { /* already paid in salary() */ }
    else if (q.t === "p" || q.t === "rr" || q.t === "ut") {
      const o = s.own[sq];
      if (o < 0) { if (canBuy(s, i)) { s.ph = "buy"; return; } ev(s, { k: "lap1", p: i, sq }); return finish(s); }
      if (o !== i && !s.mort[sq] && s.set.jailRent === 0 && s.pl[o].jail) { ev(s, { k: "norent", p: i, o, sq }); return finish(s); }
      if (o !== i && !s.mort[sq]) {
        let r;
        if (q.t === "ut" && mult === 10) { const a = d6(rng), b = d6(rng); ev(s, { k: "roll2", p: i, d: [a, b] }); r = (a + b) * 10; }
        else r = rentOf(s, sq, s.dice[0] + s.dice[1]) * (mult === 2 ? 2 : 1);
        if (!charge(s, i, o, r, "rent")) return;
      }
    }
    else if (q.t === "tax") { if (!charge(s, i, -1, q.amt, "tax")) return; }
    else if (q.t === "rng" || q.t === "gc") { drawCard(s, i, q.t, rng); return; }
    else if (q.t === "gojail") toJail(s, i);
    else if (q.t === "afk" && s.set.jackpot && s.pot > 0) { const amt = s.pot; s.pot = 0; p.cash += amt; ev(s, { k: "pot", p: i, amt }); }
    finish(s);
  }
  function drawCard(s, i, deck, rng) {
    const d = s.decks[deck], c = d.shift(), fx = CARDS[deck][c].fx, p = s.pl[i];
    if (fx.k !== "goo") d.push(c);
    ev(s, { k: "card", p: i, deck, c });
    if (fx.k === "adv") return moveTo(s, i, fx.to, rng, 0);
    if (fx.k === "near") { const list = fx.t === "rr" ? RR : UT; let to = list.find(x => x > p.pos); if (to === undefined) to = list[0]; return moveTo(s, i, to, rng, fx.t === "rr" ? 2 : 10); }
    if (fx.k === "back") return moveBy(s, i, -fx.n, rng, false);
    if (fx.k === "fwd") return moveBy(s, i, fx.n, rng, false);
    if (fx.k === "jail") toJail(s, i);
    else if (fx.k === "cash") { if (fx.amt > 0) { p.cash += fx.amt; ev(s, { k: "get", p: i, amt: fx.amt }); } else if (!charge(s, i, -1, -fx.amt, "card")) return; }
    else if (fx.k === "each") { const o = alive(s).filter(j => j !== i).length; if (o && !charge(s, i, -2, fx.amt * o, "card")) return; }
    else if (fx.k === "from") alive(s).filter(j => j !== i).forEach(j => { const amt = Math.min(fx.amt, s.pl[j].cash); if (amt) { s.pl[j].cash -= amt; p.cash += amt; ev(s, { k: "pay", p: j, to: i, amt, why: "gift" }); } });
    else if (fx.k === "rep") { let h = 0, m = 0; OWN.forEach(x => { if (s.own[x] === i) { if (s.lvl[x] === 5) m++; else h += s.lvl[x]; } }); if (!charge(s, i, -1, h * fx.h + m * fx.m, "card")) return; }
    else if (fx.k === "goo") p.goo[deck === "rng" ? 0 : 1]++;
    else if (fx.k === "frz") { p.frz = 2; ev(s, { k: "skip", p: i }); }   // 2 = AFK (1 = frozen by a winter bagel)
    else if (fx.k === "all") { alive(s).forEach(j => { s.pl[j].cash += fx.amt; }); ev(s, { k: "allget", amt: fx.amt }); }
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
    s.ph = s.again && !p.jail ? "roll" : "end";
  }
  function setCheck(s, i, sq) { const q = SQ[sq]; if (q && q.t === "p" && groupFull(s.own, q.g, i)) ev(s, { k: "set", p: i, g: q.g }); }

  /* ---------- 8. TURNS, ROUNDS, THE END ---------- */
  function bagelTick(s, rng) {
    if (!s.set.bagels) return;
    if (s.bagel) { if (--s.bagel.r <= 0) { ev(s, { k: "bagelgone", sq: s.bagel.sq }); s.bagel = null; } return; }
    if (rng() >= BAGEL_CHANCE) return;
    const sq = bagelSpot(s, rng), r = rng(); if (sq < 0) return;
    const k = r < 0.7 ? "gold" : r < 0.92 ? "red" : "ice";
    s.bagel = { sq, k, b: k === "red" && rng() < 0.15 ? 1 : 0, r: BAGEL_ROUNDS };
    ev(s, { k: "bagelup", sq, b: k });
  }
  function bagelSpot(s, rng) {
    const taken = s.pl.filter(p => !p.out).map(p => p.pos);
    const spots = SQ.map((q, k) => k).filter(k => k % 10 !== 0 && !taken.includes(k) && !(s.tim && s.tim.sq === k));
    return spots.length ? spots[Math.floor(rng() * spots.length)] : -1;
  }
  function timPlace(s, sq) { s.tim = { sq, r: TIM_ROUNDS }; ev(s, { k: "timup", sq, o: s.own[sq] }); }
  function timTick(s, rng) {
    if (!s.set.timrek) return;
    if (s.tim) { if (--s.tim.r <= 0) { ev(s, { k: "timleave", sq: s.tim.sq }); s.tim = null; s.timcd = 2 + Math.floor(rng() * 3); } return; }
    if ((s.timcd || 0) > 0) { s.timcd--; return; }
    if (s.round < TIM_FIRST || rng() >= TIM_CHANCE) return;
    const taken = s.pl.filter(p => !p.out).map(p => p.pos);
    const spots = OWN.filter(x => SQ[x].t === "p" && s.own[x] >= 0 && !s.pl[s.own[x]].out && !taken.includes(x) && !(s.bagel && s.bagel.sq === x));
    if (spots.length) timPlace(s, spots[Math.floor(rng() * spots.length)]);
  }
  // after facing Timrek: no rent this time (he had the chair); an unowned property can still be bought
  function afterTim(s, sq) { if (s.own[sq] < 0 && canBuy(s, s.cur)) { s.ph = "buy"; return; } finish(s); }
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
        bagelTick(s, rng); timTick(s, rng);
      }
      if (s.pl[i].frz) { const afk = s.pl[i].frz === 2 ? 1 : 0; s.pl[i].frz = 0; ev(s, { k: "frozen", p: i, afk }); continue; }
      break;
    }
    delete s._w;
    s.cur = i; s.ph = "roll"; s.turns++;
    const al = alive(s).length, old = s.trades.length;
    s.trades = s.trades.filter(t => s.turns - t.t < 3 * al);   // offers nobody answered for 3 rounds expire
    if (s.trades.length !== old) ev(s, { k: "expired" });
    ev(s, { k: "turn", p: i });
  }
  function bankrupt(s, i, to, rng, why) {
    const p = s.pl[i];
    if (p.out) return;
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

  /* ---------- 9. WHAT IS ALLOWED ---------- */
  function buildErr(s, i, sq) {
    const q = SQ[sq]; if (!q || q.t !== "p") return "Only properties can be upgraded.";
    if (s.own[sq] !== i) return "That property isn’t yours.";
    if (!groupFull(s.own, q.g, i)) return "You need the whole " + GROUPS[q.g].name.toLowerCase() + " set first.";
    if (GSQ[q.g].some(x => s.mort[x])) return "Pay off the mortgages in that set first.";
    if (s.lvl[sq] >= 5) return "That property is maxed out.";
    if (s.set.evenBuild !== 0 && s.lvl[sq] > Math.min(...GSQ[q.g].map(x => s.lvl[x]))) return "Upgrade the set evenly: do the others first.";
    if (s.pl[i].cash < GROUPS[q.g].house) return "Not enough commitment.";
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
  const buyRaise = (s, who) => !!(s.set.aucMort && s.ph === "buy" && isCur(s, who) && s.pl[who].cash < SQ[s.pl[who].pos].price);
  const raiseOK = (s, who) => manageOK(s, who) || (s.ph === "owe" && !!s.debt && s.debt.p === who) || aucRaise(s, who) || buyRaise(s, who);
  // what a player could put up in an auction: their cash, plus (with aucMort) everything they could still sell or mortgage
  const aucCan = (s, j) => s.pl[j].cash + (s.set.aucMort ? raisable(s, j) : 0);
  // the most a player could still raise by selling every upgrade (half price) and mortgaging everything (half the price)
  function raisable(s, i) { let v = 0; OWN.forEach(x => { if (s.own[x] !== i) return; if (s.lvl[x]) v += s.lvl[x] * GROUPS[SQ[x].g].house / 2; if (!s.mort[x]) v += SQ[x].price / 2; }); return v; }
  // bankruptcy is only for a debt you can't cover even after selling everything (otherwise: pick what to sell, or give up and let a bot play your seat)
  const canBankrupt = (s, who) => s.ph === "owe" && !!s.debt && s.debt.p === who && s.pl[who].cash + raisable(s, who) < s.debt.amt;
  const A = {
    roll(s, who, a, rng) {
      if (!isCur(s, who) || s.ph !== "roll") return "You can’t roll right now.";
      const p = s.pl[who], d = [d6(rng), d6(rng)], dbl = d[0] === d[1], sum = d[0] + d[1];
      s.dice = d; ev(s, { k: "roll", p: who, d });
      if (p.jail) {
        s.again = 0;
        if (dbl) { p.jail = 0; ev(s, { k: "free", p: who, how: "doubles" }); return moveBy(s, who, sum, rng, true); }
        if (p.jail >= 3) {
          ev(s, { k: "jail3", p: who });
          if (charge(s, who, -1, 50, "bail", { mv: sum })) { p.jail = 0; ev(s, { k: "free", p: who, how: "paid" }); moveBy(s, who, sum, rng, true); }
          return;
        }
        p.jail++; ev(s, { k: "stay", p: who }); s.ph = "end"; return;
      }
      if (dbl) { p.dbl++; if (p.dbl >= 3 && s.set.doubles3 !== 0) { ev(s, { k: "speed", p: who }); toJail(s, who); s.ph = "end"; return; } s.again = 1; } else s.again = 0;
      moveBy(s, who, sum, rng, true);
    },
    buy(s, who) {
      if (!isCur(s, who) || s.ph !== "buy") return "There’s nothing to buy right now.";
      const p = s.pl[who], sq = p.pos, price = SQ[sq].price;
      if (p.cash < price) return "You don’t have enough commitment.";
      p.cash -= price; s.own[sq] = who; ev(s, { k: "buy", p: who, sq, amt: price }); setCheck(s, who, sq);
      finish(s);
    },
    decline(s, who) {
      if (!isCur(s, who) || s.ph !== "buy") return "There’s nothing to decide right now.";
      const sq = s.pl[who].pos;
      if (!s.set.auction) { ev(s, { k: "pass", p: who, sq }); return finish(s); }
      if (s.set.bidMode === "open") {   // open auction: starting with whoever passed on it, the bidding goes around the table
        const al = alive(s), k = al.indexOf(who), order = al.slice(k).concat(al.slice(0, k)).filter(j => aucCan(s, j) >= AUC_STEP);
        ev(s, { k: "auction", p: who, sq, open: 1 });
        if (!order.length) { ev(s, { k: "nobid", sq, bids: {}, open: 1 }); return finish(s); }
        s.auc = { sq, open: 1, in: order, turn: order[0], lead: -1, hi: 0, hist: [], bids: {} }; s.ph = "bid";
        return;
      }
      const need = alive(s).filter(j => aucCan(s, j) > 0);
      ev(s, { k: "auction", p: who, sq });
      if (!need.length) { ev(s, { k: "nobid", sq, bids: {} }); return finish(s); }
      s.auc = { sq, bids: {}, need, ord: [] }; s.ph = "bid";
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
      s.pl[who].cash -= GROUPS[SQ[sq].g].house; s.lvl[sq]++; ev(s, { k: "build", p: who, sq, lvl: s.lvl[sq] });
    },
    sell(s, who, a) {
      if (!raiseOK(s, who)) return "You can sell on your own turn.";
      const sq = Math.floor(Number(a.sq)), e = sellErr(s, who, sq); if (e) return e;
      s.pl[who].cash += GROUPS[SQ[sq].g].house / 2; s.lvl[sq]--; ev(s, { k: "sell", p: who, sq, lvl: s.lvl[sq] });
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
      if (p.cash < 50) return "You need " + M + "50.";
      transfer(s, who, -1, 50, "bail"); p.jail = 0; ev(s, { k: "free", p: who, how: "paid" });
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
    offer(s, who, a) {
      const t = { id: s.tid, from: who, to: Math.floor(Number(a.to)), give: cleanSide(a.give), get: cleanSide(a.get), t: s.turns };
      if (s.trades.filter(x => x.from === who).length >= 3) return "You already have 3 offers waiting.";
      if (s.trades.some(x => x.from === who && x.to === t.to)) return "You already have an offer waiting with them.";
      const e = tradeErr(s, t); if (e) return e;
      s.tid++; s.trades.push(t); s.pl[who].lo = s.turns; ev(s, { k: "offer", id: t.id, p: who, to: t.to });
    },
    accept(s, who, a) {
      const t = s.trades.find(x => x.id === Number(a.id)); if (!t || t.to !== who) return "That offer is gone.";
      if (tradeErr(s, t)) { s.trades = s.trades.filter(x => x !== t); ev(s, { k: "tradebad", id: t.id, p: t.from, to: t.to }); return; }
      doTrade(s, t);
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
      ev(s, { k: "timwin", p: who, sq, d, need, amt: TIM_LOSS });
      if (charge(s, who, -1, TIM_LOSS, "tim")) afterTim(s, sq);
    },
    terms(s, who) {
      if (!isCur(s, who) || s.ph !== "tim" || !s.tim) return "Timrek isn’t here.";
      const sq = s.tim.sq; ev(s, { k: "timpay", p: who, sq, amt: TIM_TERMS });
      if (charge(s, who, -1, TIM_TERMS, "tim")) afterTim(s, sq);
    },
    resign(s, who, a, rng) { bankrupt(s, who, -1, rng, "resign"); },
    leave(s, who) { const p = s.pl[who]; if (p.bot) return "A bot is already playing that seat."; p.bot = 2; p.left = 1; ev(s, { k: "left", p: who }); },
  };
  function act(s0, who, a, rng) {
    rng = rng || Math.random;
    if (!s0 || !a || typeof a !== "object" || typeof a.a !== "string") return { error: "Bad action." };
    if (s0.ph === "over") return { error: "The game is over." };
    if (!(who >= 0 && who < s0.pl.length) || s0.pl[who].out) return { error: "You’re out of this game." };
    const f = Object.prototype.hasOwnProperty.call(A, a.a) ? A[a.a] : null; if (!f) return { error: "Unknown action." };
    const s = clone(s0), err = f(s, who, a, rng);
    if (err) return { error: err };
    return { state: s };
  }
  function needs(s) {
    if (!s || s.ph === "over") return [];
    if (s.ph === "bid" && s.auc) return s.auc.open ? (s.auc.turn >= 0 ? [s.auc.turn] : []) : s.auc.need.filter(j => s.auc.bids[j] === undefined);
    if (s.ph === "owe" && s.debt) return [s.debt.p];
    return [s.cur];
  }
  function pending(s) { const n = needs(s); if (!s || s.ph === "over") return n; s.trades.forEach(t => { if (!n.includes(t.to)) n.push(t.to); }); return n; }
  function view(s, who) {
    const v = clone(s);
    if (v.auc && !v.auc.open) Object.keys(v.auc.bids).forEach(k => { if (+k !== who) v.auc.bids[k] = -1; });   // open auctions are out loud
    if (v.bagel) delete v.bagel.b;
    delete v.rej;
    return v;
  }
  // what player i can do right now (for buttons)
  function legal(s, i) {
    const p = s.pl[i], my = i === s.cur, r = { build: [], sell: [], mort: [], unmort: [] };
    if (!p || s.ph === "over" || p.out) return r;
    r.roll = my && s.ph === "roll"; r.buy = my && s.ph === "buy" && p.cash >= SQ[p.pos].price; r.decline = my && s.ph === "buy";
    r.bid = s.ph === "bid" && !!s.auc && (s.auc.open ? s.auc.turn === i : s.auc.need.includes(i) && s.auc.bids[i] === undefined);
    if (s.ph === "bid" && s.auc && s.auc.open) { r.aucIn = s.auc.in.includes(i); r.aucMin = s.auc.hi + AUC_STEP; }
    r.owe = s.ph === "owe" && !!s.debt && s.debt.p === i; r.pay = r.owe && p.cash >= s.debt.amt; r.bankrupt = r.owe && canBankrupt(s, i);
    r.tim = my && s.ph === "tim"; r.timNeed = timNeed(s); r.timAmt = timReward(s);
    r.end = my && s.ph === "end"; r.jail = my && s.ph === "roll" && !!p.jail; r.bail = r.jail && p.cash >= 50; r.card = r.jail && p.goo[0] + p.goo[1] > 0;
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
  function botOffer(s, i, rng, L) {
    const p = s.pl[i]; if (L < 2 || s.trades.some(x => x.from === i) || s.turns - (p.lo === undefined ? -99 : p.lo) < 3 * alive(s).length) return null;
    const cands = [];
    for (let g = 0; g < GROUPS.length; g++) {
      const L2 = GSQ[g], mine = L2.filter(x => s.own[x] === i).length;
      if (!mine || mine !== L2.length - 1) continue;
      const x = L2.find(y => s.own[y] !== i), j = s.own[x];
      if (j >= 0 && !s.pl[j].out) cands.push({ g, x, j });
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
    return null;
  }
  function botManage(s, i, rng, L) {
    const p = s.pl[i], res = reserve(s, i, L);
    const inSet = x => SQ[x].t === "p" && groupFull(s.own, SQ[x].g, i);
    const morts = OWN.filter(x => s.own[x] === i && s.mort[x]).sort((a, b) => (inSet(b) - inSet(a)) || SQ[b].price - SQ[a].price);
    for (const x of morts) if (p.cash - unmortCost(x) >= res + 60) return { a: "unmort", sq: x };
    let best = null, score = 0;
    OWN.forEach(x => {
      if (SQ[x].t !== "p" || buildErr(s, i, x)) return;
      const q = SQ[x], cost = GROUPS[q.g].house; if (p.cash - cost < res) return;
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
    const p = s.pl[i], sq = p.pos, q = SQ[sq], after = p.cash - q.price; if (after < 0) return false;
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
    return !!(s.set.aucMort && L >= 2 && q && q.t === "p" && GSQ[q.g].filter(x => x !== sq).every(x => s.own[x] === i) && s.pl[i].cash + raisable(s, i) >= q.price);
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
    if (t && !o.afk) return { a: botAnswer(s, i, t, L), id: t.id };
    if (t && o.reject) return { a: "reject", id: t.id };   // autopilot for someone who walked away: say no to offers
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
      if (!o.afk && p.cash < SQ[p.pos].price && botBuyFinish(s, i, L)) { const m = botAucRaise(s, i, SQ[p.pos].price); if (m) return m; }
      return { a: botBuy(s, i, rng, L, o.afk) ? "buy" : "decline" };
    }
    if (s.ph === "tim") {
      if (o.afk) return { a: p.cash >= TIM_TERMS ? "terms" : "fight" };
      const sq = s.tim ? s.tim.sq : -1, ow = sq >= 0 ? s.own[sq] : -1;
      if (ow === i || p.cash < TIM_TERMS) return { a: "fight" };
      if (L >= 2 && ow >= 0) { const q2 = SQ[sq], r2 = s.lvl[sq] ? q2.rent[s.lvl[sq]] : q2.rent[0] * (groupFull(s.own, q2.g, ow) ? 2 : 1); if (r2 >= 150) return { a: "terms" }; }   // leave him there: he's blocking a rival's big rent
      if (L === 1) return { a: rng() < 0.5 ? "fight" : "terms" };
      return { a: (7 - timNeed(s)) / 6 >= 0.5 || p.cash >= 400 ? "fight" : "terms" };
    }
    if (s.ph === "roll") {
      if (!o.afk) { const m = botManage(s, i, rng, L) || botOffer(s, i, rng, L); if (m) return m; }
      if (p.jail) {
        const early = OWN.filter(x => s.own[x] < 0).length > 6;
        if (early && !o.afk) { if (p.goo[0] + p.goo[1]) return { a: "card" }; if (p.cash >= 50 + reserve(s, i, L) * 0.5) return { a: "bail" }; }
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
      trades: st.trades || 0, auc: st.auc || 0, jail: st.jail || 0, dbl: st.dbl || 0, owed: st.owed || 0, ko: st.ko || 0, laps: st.laps || 0, players: s.pl.length, humans: humans || 0, gaveUp: p.left ? 1 : 0 };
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
  ];
  // cosmetics: bought with coins (price), unlocked at a level (lvl), by an achievement (ach) or by a stamp from another BAC game (x). Others see them in online games.
  const COS = {
    dice: [{ id: "classic", n: "Classic" }, { id: "bac", n: "BAC Blue", price: 150 }, { id: "bagel", n: "Bagel", price: 300 }, { id: "snow", n: "Winter Bagel", price: 400 }, { id: "gold", n: "Golden", price: 600 },
      { id: "glitch", n: "Call Dropped", price: 800 }, { id: "timrek", n: "Timrek Green", lvl: 8 }, { id: "day300", n: "Day 300", ach: "games50" },
      { id: "bacemon", n: "BACemon", x: "dice" }],   // x = unlocked by a stamp from another BAC game (the profile's x, see shared/stampdata.js)
    ring: [{ id: "none", n: "No ring" }, { id: "glow", n: "Committed Glow", lvl: 5 }, { id: "gold", n: "Gold", price: 400 }, { id: "ice", n: "Frozen", price: 500 }, { id: "rainbow", n: "Rainbow", price: 900 },
      { id: "fire", n: "On Fire", lvl: 10 }, { id: "crown", n: "Crowned", ach: "crown" }, { id: "bagelday", n: "Bagel Day", x: "ring" }],
    title: [{ id: "none", n: "No title" }, { id: "newcomer", n: "New Caller", lvl: 2 }, { id: "lurker", n: "Professional Lurker", price: 150 }, { id: "landlord", n: "The Landlord", price: 250 },
      { id: "regular", n: "Regular", lvl: 4 }, { id: "chaos", n: "Agent of Chaos", price: 500 }, { id: "baron", n: "Bagel Baron", ach: "bagel" }, { id: "slayer", n: "Timrek Slayer", ach: "timrek" },
      { id: "dealer", n: "Dealmaker", ach: "trader" }, { id: "tycoon", n: "Tycoon", ach: "tycoon" }, { id: "committed", n: "Back And Committed", ach: "win10" }, { id: "legend", n: "BAC Legend", lvl: 20 },
      { id: "bacchamp", n: "BACemon Champion", x: "title_champ" }, { id: "bosshunter", n: "Boss Hunter", x: "title_boss" }],
  };
  const cosOf = (slot, id) => (COS[slot] || []).find(x => x.id === id) || null;
  // prof: { xp, ach: [ids], owned: [ids like "dice:gold"] }
  function cosUnlocked(prof, slot, id) { const c = cosOf(slot, id); if (!c) return false; if (c.x) return !!(prof.x && prof.x[c.x]); if (c.price) return (prof.owned || []).includes(slot + ":" + id); if (c.lvl) return levelOf(prof.xp).level >= c.lvl; if (c.ach) return (prof.ach || []).includes(c.ach); return true; }
  // a finished game's rewards. prof: { xp, coins, ach, tot }. Returns { xp, coins, ach (new ids), lv0, lv1, tot }
  function award(prof, sum, online) {
    const xp = gameXP(sum, online), lv0 = levelOf(prof.xp).level, lv1 = levelOf((prof.xp || 0) + xp).level, T = Object.assign({}, prof.tot || {});
    const add = (k, v) => { T[k] = (T[k] || 0) + (v || 0); };
    add("games", 1); add("wins", sum.win); add("tim", sum.tim); add("rounds", sum.rounds);
    if (online && sum.humans) { add("online", 1); add("owins", sum.win); }
    const have = new Set(prof.ach || []), fresh = sum.gaveUp ? ACH.filter(a => /^lvl/.test(a.id) && !have.has(a.id) && a.t(sum, T, lv1)) : ACH.filter(a => !have.has(a.id) && a.t(sum, T, lv1));
    const coins = Math.floor(xp / 4) + 50 * (lv1 - lv0) + fresh.reduce((c, a) => c + a.c, 0);
    return { xp, coins, ach: fresh.map(a => a.id), lv0, lv1, tot: T };
  }
  const PROG = { XP_NEED, levelOf, summary, gameXP, ACH, COS, cosOf, cosUnlocked, award };

  return {
    VERSION, M, CALLERS, PROG, AUC_STEP, PROPS, GROUPS, SQ, GSQ, RR, UT, OWN, CARDS, GOO, LENGTHS, DEFAULTS, RULE_FLAGS, GO_PAY, COLORS, HARD_STOP, EMOTES, TIM_TERMS, TIM_LOSS,
    init(seats, set, rng) {
      rng = rng || Math.random; set = cleanSet(set);
      const n = Math.max(2, Math.min(6, (seats || []).length));
      const s = { v: VERSION, set, pl: [], own: Array(40).fill(-1), lvl: Array(40).fill(0), mort: Array(40).fill(0), cur: 0, first: 0, ph: "roll", dice: [0, 0], again: 0,
        auc: null, debt: null, trades: [], tid: 1, decks: { rng: shuffle([...Array(CARDS.rng.length).keys()], rng), gc: shuffle([...Array(CARDS.gc.length).keys()], rng) },
        bagel: null, tim: null, timw: 0, timcd: 0, pot: 0, round: 1, turns: 0, evs: [], evn: 1, win: -1, rej: [] };
      for (let i = 0; i < n; i++) {
        const x = seats[i] || {};
        s.pl.push({ n: String(x.n || "Player " + (i + 1)).slice(0, 24), tok: Math.max(0, Math.min(CALLERS.length - 1, x.tok | 0)), cash: set.cash, pos: 0, jail: 0, out: 0, goo: [0, 0], dbl: 0,
          bot: Math.max(0, Math.min(3, x.bot | 0)), frz: 0, lo: -99, st: { rent: 0, big: 0, laps: 0 }, place: 0 });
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
    act, needs, pending, view, legal, bot, worth, rentOf, unmortCost, mortFee, buildErr, sellErr, mortErr, unmortErr, tradeErr, cleanSide, groupFull, cleanSet, clone, alive, raisable,
    tradeValue: (s, i, t) => tradeValue(s, i, { ...t, give: cleanSide(t.give), get: cleanSide(t.get) }, 0.8, 0.9),
  };
});
