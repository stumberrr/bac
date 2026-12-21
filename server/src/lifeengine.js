/* ==========================================================================
   life/engine.js  |  BACLife: THE RULES (a whole life in the BAC universe, one year at a time)
   --------------------------------------------------------------------------
   Used by the page AND by the server: server/src/lifeengine.js must be an IDENTICAL copy.
   When a life ends, the page sends the server only the seed and the list of choices. The server plays the same life
   again with this file. If it doesn't come out the same, it doesn't go on the leaderboard. So everything random
   here comes from the life's own seeded generator (never Math.random), and the state is plain JSON.

     newLife(seed, { name })   -> a new life (a plain object)
     act(life, action)         -> { ok: 1 } or { error }. Changes the life in place. action is a small array:
        ["age"]                 one year older (answer any open question first)
        ["pick", k]             answer the open question (k = which option)
        ["do", id]              an activity (they use up the year's energy)
        ["rel", i, what]        do something with person i
        ["job", id] / ["quit"]  careers
        ["buy", id] / ["sell", id]
     pending(life)  -> the open question (text, picture, options) or null
     acts / jobs / shop / people(life) -> what the page shows in each menu
     summary(life)  -> the obituary numbers (age, worth, followers, ribbon...) once the life is over

   BACLife is its own game: nothing here reads or changes Keep the Call Alive or BACopoly.
   Real BAC members (the callers) only ever show up as friends, being themselves. No dating, no fighting people.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LIFE = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const VERSION = 1;   // bump when a change would make an old life replay differently
  const M = "₵";
  const money = n => (n < 0 ? "−" : "") + M + Math.abs(Math.round(n)).toLocaleString("en-US");

  /* ---------- 1. RANDOM: one seeded stream per life (mulberry32) ---------- */
  function rnd(s) { let t = (s.r = (s.r + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const ri = (s, a, b) => a + Math.floor(rnd(s) * (b - a + 1));
  const pick = (s, arr) => arr[Math.floor(rnd(s) * arr.length)];
  const chance = (s, p) => rnd(s) < p;
  const clamp = v => Math.max(0, Math.min(100, Math.round(v)));

  /* ---------- 2. PEOPLE AND PLACES ---------- */
  // the callers (the same people as Keep the Call Alive and BACopoly): [id (img/callers/<id>.png), name, color, things they do in a call, optional picture name if it isn’t the id]
  const CALLERS = [
    ["bagel", "Bagel", "#f0a04b", ["Hey look! It’s Bagel.", "Bagel shows off his Everything Bagel collection.", "Bagel rates everyone’s breakfast. Bagel approved."]],
    ["jason", "Jason", "#4aa3ff", ["“Let’s run that back.”", "Jason edits a video live in the call: Timeline Snap, Color Correction Pass, Final Cut, Final Final.", "Jason asks if someone is Ironman. They are not."]],
    ["brandon", "BrandonMP611", "#e86bd0", ["“A Sonic cheeseburger.”", "Brandon shows everyone his pet alien.", "Brandon, the BAC owner, reads a quote off his inspirational quote wall."]],
    ["val", "Blocks", "#9b5de5", ["Blocks streams MCC Island and takes the crown. Again.", "Blocks clutches a 1v4 in Battle Box while you watch."], "blocks"],
    ["timer", "Timer", "#ffc857", ["Timer reminds everyone his name backwards is Intel.", "Timer brings out the slate clapper for no reason."]],
    ["mortimer", "Mortimer", "#6aa84f", ["Mortimer gives a monumental milestone speech.", "Mortimer, founding BACer, still has no BACup."]],
    ["peter", "Peter from the Theatre", "#b07cff", ["Peter does a dramatic pause that lasts four minutes.", "Peter gets a standing ovation from the whole call."]],
    ["allan", "Allan", "#4ad6c9", ["Allan was AFK the entire call. THE afker.", "Allan unmutes, types something in ALL CAPS, and goes AFK again."]],
    ["finley", "Finley", "#ff8a5c", ["Finley thanks everyone. Specially, specially thanks everyone.", "Finley and Samuel Seabury show up together, as always."]],
    ["samuel", "Samuel Seabury", "#8ab4ff", ["Samuel Seabury refuses to leave the call.", "Samuel Seabury brought snacks. And a chair."]],
    ["jakob", "Jakob", "#d98cff", ["Jakob the Swedish Viking teaches you a word in Swedish.", "Jakob fixes your Discord settings in Debug Mode."]],
    ["intell", "Intell", "#b07cd8", ["Intell points out his name backwards is Timer. Wait.", "Intell uses his inside voice. Big brain time."]],
    ["namewhere", "NameWhere", "#7be08a", ["“Hello?”", "NameWhere asks if that’s anyone. It is."]],
    ["mantatuber", "Mantatuber", "#2b9eb3", ["“Takes ones to knows ones.”", "Mantatuber takes one. Then knows one."]],
    ["kiqsk", "kiqsk", "#8d99ae", ["It’s 3 AM for kiqsk in Australia and he’s still here.", "kiqsk shares strong opinions about Vegemite toast."]],
    ["ethanchannel", "EthanChannel", "#ff6b6b", ["EthanChannel sends you 40 YouTube Shorts in a row.", "EthanChannel enters Shorts Demon Mode."]],
    ["danchorno", "Danchorno", "#5bc0eb", ["“Candhorno.”", "Danchorno Classic. Double Horno."]],
    ["baconbrother", "BaconBrother", "#e07a5f", ["BaconBrother pours everyone an iced tea.", "BaconBrother explains why iced tea is the best drink ever made."]],
    ["brycetheking", "BryceTheKing", "#f2cc8f", ["The Bryce situation is crazy.", "The Bryce situation escalates. Nobody can explain it."]],
    ["adeptaheretica", "AdeptaHeretica", "#9d4edd", ["Dude, he’s awesome.", "Everyone agrees AdeptaHeretica is pretty awesome."]],
    ["m3tronette", "M3tronette", "#00b4d8", ["M3tronette runs a D&D one-shot. Natural 20!", "M3tronette, the DNDemon, hands you a character sheet."]],
    ["jaxosaurus", "Jaxosaurus", "#70e000", ["Jaxosaurus shares giraffe facts.", "Giraffe guy is here. Long neck."]],
    ["horsey2800", "Horsey2800", "#b08968", ["Horsey2800 defends horses for 40 minutes straight.", "Horsey2800 founds the Horse Defense League."]],
    ["didodidodido", "DidoDidoDido", "#ff70a6", ["DidoDidoDido salutes. He serves his country well.", "Dido. Dido Dido. Dido Dido Dido."]],
    ["e3ky2i", "e3ky2i", "#8338ec", ["e3ky2i’s description still says “placeholder”.", "e3ky2i: coming soon."]],
    ["beaglez", "Beaglez", "#ffb703", ["“GG.”", "Beaglez gives you a tour of BeagleSMP."]],
    ["foxc08", "Foxc08", "#ff5a36", ["Foxc08 solves a Rubik’s cube blindfolded in the call.", "Foxc08 is on world record pace."]],
  ];
  const CI = {}; CALLERS.forEach((c, i) => { CI[c[0]] = i; });
  const FIRST = ["Alex", "Sam", "Jordan", "Taylor", "Morgan", "Casey", "Riley", "Jamie", "Avery", "Quinn", "Drew", "Charlie", "Rowan", "Parker", "Hayden", "Reese", "Skyler", "Logan", "Ellis", "Finn", "Milo", "Nora", "Ivy", "Leo", "Max", "Zoe", "Mia", "Owen", "Eli", "Ruby", "Theo", "Ava", "Lily", "Jack", "Ben", "Ella", "Grace", "Henry", "Luke", "Maya"];
  const LAST = ["Smith", "Miller", "Garcia", "Nguyen", "Johnson", "Brown", "Davis", "Lopez", "Wilson", "Anderson", "Thomas", "Moore", "Martin", "Lee", "Clark", "Lewis", "Walker", "Hall", "Young", "King", "Wright", "Hill", "Green", "Baker", "Nelson", "Carter", "Mitchell", "Roberts", "Turner", "Phillips"];
  const PLACES = ["New Jersey", "New York", "Pennsylvania", "Illinois", "Ohio", "Michigan", "Texas", "Florida", "California", "Virginia", "Ontario, Canada", "Australia", "Sweden", "England", "Ireland"];

  /* ---------- 3. SCHOOL, CAREERS, THINGS TO BUY ---------- */
  const MAJ = { film: ["Film and Editing", 4], cs: ["Computer Science", 4], cul: ["Culinary Arts", 2], bus: ["Business", 4], edu: ["Education", 4], thr: ["Theatre", 4], law: ["Law", 6], med: ["Medicine", 8] };
  const TUITION = 14000;   // a year of college
  // [id, emoji, the 5 rungs of the ladder, youngest age, starting pay a year, can you get it?, what it needs (shown when you can't)]
  const JOBS = [
    ["bagel", "🥯", ["Bagel Shop Cashier", "Bagel Baker", "Shift Lead", "Bagel Shop Manager", "Bagel Empire Owner"], 16, 16000, () => true, ""],
    ["horse", "🐴", ["Stable Hand", "Horse Trainer", "Ranch Manager", "Horse Defense League Leader", "Supreme Horse Defender"], 16, 22000, () => true, ""],
    ["mod", "🛡️", ["Discord Helper", "Discord Moderator", "Senior Moderator", "Head Moderator", "BAC Admin"], 16, 9000, s => s.f.bac && s.com >= 50, "Be in BAC with 50+ Commitment"],
    ["stream", "📺", ["Small Streamer", "Streamer", "Partnered Streamer", "Big Streamer", "Streaming Legend"], 16, 0, s => s.fol >= 1000, "1,000 followers"],
    ["cuber", "🧊", ["Cubing Coach", "Competitive Cuber", "Sponsored Cuber", "Cubing Champion", "Rubik’s World Record Holder"], 16, 15000, s => (s.f.cube || 0) >= 4, "Practice the Rubik’s cube more"],
    ["actor", "🎭", ["Extra", "Theatre Actor", "Lead Actor", "Star", "Broadway Legend"], 16, 21000, s => hasDeg(s, "thr") || s.hap >= 65, "A Theatre degree, or 65+ Happiness"],
    ["spoon", "🥄", ["Utensils Minus Salesperson", "Sales Rep (17 States)", "Regional Manager", "VP of Spoons", "Utensils Minus CEO"], 18, 34000, () => true, ""],
    ["tea", "🧋", ["Iced Tea Taster", "Senior Taster", "Iced Tea Brewmaster", "Head of Iced Tea", "Iced Tea Fountain Tycoon"], 18, 30000, () => true, ""],
    ["chef", "👨‍🍳", ["Line Cook", "Chef", "Sous Chef", "Head Chef", "Baked Zebra Bread Pastry Chef"], 18, 32000, s => hasDeg(s, "cul") || s.sma >= 40, "A Culinary Arts degree, or 40+ Smarts"],
    ["editor", "🎬", ["Junior Video Editor", "Video Editor", "Senior Editor", "Lead Editor", "Editor-in-Chief"], 18, 42000, s => hasDeg(s, "film") || s.sma >= 70, "A Film and Editing degree, or 70+ Smarts"],
    ["lab", "🧪", ["Intern at Timrek’s Lab", "Lab Assistant", "Scientist", "Mad Scientist", "Timrek’s Second-in-Command"], 18, 46000, s => s.sma >= 55, "55+ Smarts"],
    ["biz", "💼", ["Office Intern", "Analyst", "Manager", "Director", "CEO"], 18, 50000, s => hasDeg(s, "bus") || s.sma >= 75, "A Business degree, or 75+ Smarts"],
    ["dev", "💻", ["Tech Support", "Junior Developer", "Developer", "Senior Developer", "Chief Technology Officer"], 18, 52000, s => hasDeg(s, "cs") || s.sma >= 80, "A Computer Science degree, or 80+ Smarts"],
    ["teacher", "🍎", ["Substitute Teacher", "Teacher", "Senior Teacher", "Vice Principal", "Principal"], 22, 46000, s => hasDeg(s, "edu"), "An Education degree"],
    ["lawyer", "⚖️", ["Paralegal", "Terms of Service Lawyer", "Senior Lawyer", "Partner", "Judge"], 24, 80000, s => hasDeg(s, "law"), "A Law degree"],
    ["doctor", "🩺", ["Resident", "Doctor", "Specialist", "Head of Medicine", "Chief of Staff"], 26, 110000, s => hasDeg(s, "med"), "A Medicine degree"],
  ];
  const JI = {}; JOBS.forEach((j, i) => { JI[j[0]] = i; });
  // [id, emoji, name, price, youngest age, kind, what it does, picture]
  const ITEMS = [
    ["spoon", "🥄", "Handle-less Spoon", 20, 6, "thing", "From Utensils Minus. Available in 17 states. Do not use if glowing.", "poly/sq/handle-less-spoon.png"],
    ["cube", "🧊", "Speed Cube", 25, 6, "thing", "Lubed and ready for fingertricks. Makes cube practice count double.", ""],
    ["alien", "👽", "Pet Alien Plushie", 35, 4, "thing", "Just like Brandon’s. A little happiness every year.", "poly/sq/brandons-pet-alien.png"],
    ["onesie", "🦈", "Shark Onesie", 60, 8, "thing", "Raver-approved.", "poly/sq/the-ravers.png"],
    ["cape", "🧣", "2013 MineCon Cape (replica)", 150, 8, "thing", "Donovan would be proud.", "poly/sq/donovans-minecon-cape.png"],
    ["mic", "🎙️", "Good Microphone", 250, 12, "gear", "You sound better in the call: more Commitment from every call, and better videos.", ""],
    ["pc", "💻", "Render Farm PC", 1800, 12, "gear", "Much better videos, so more followers.", ""],
    ["car", "🚗", "Car", 24000, 18, "car", "Road trips: meetups cost half.", ""],
    ["apt", "🏢", "Apartment", 140000, 18, "home", "No more rent.", ""],
    ["house", "🏠", "House", 380000, 18, "home", "No more rent, and a home studio for better videos.", ""],
    ["mort", "🏡", "Mortimer’s House", 1200000, 21, "home", "From the BAC videos. Comes with the Mortimer Guarantee.", "poly/sq/mortimers-house.png"],
    ["tlab", "🧪", "Timrek’s Lab", 3000000, 21, "home", "An evil lair, bubbling beakers included. Timrek is not happy about this.", "poly/sq/timreks-lab.png"],
  ];
  const II = {}; ITEMS.forEach((x, i) => { II[x[0]] = i; });

  /* ---------- 4. ACHIEVEMENTS (kept on your account across lives) AND RIBBONS (one per life) ---------- */
  const ACH = [
    ["first", "Rest In Peace", "Finish a life."],
    ["bac", "Welcome In!", "Join BAC."],
    ["committed", "Back And Committed", "Reach 100 Commitment."],
    ["tos", "Read the Terms of Service", "Get caught on Discord before you’re 13."],
    ["wac", "Escaped WAC", "Leave We Are Committed."],
    ["vg", "Vanilla Gorilla", "Go to the first meetup, at the Vanilla Gorilla café in NYC."],
    ["hp", "Hersheypark", "Go to the Hersheypark meetup."],
    ["meetups", "Meetup Legend", "Go to Vanilla Gorilla, Home 2 and Hersheypark in one life."],
    ["ironman", "Is That Ironman?", "Find Ironman at a meetup."],
    ["barber", "Beanstalk Barber", "Run when someone yells the codeword."],
    ["sonic", "A Sonic Cheeseburger", "Order one, like Brandon said."],
    ["spoon", "Handle-less", "Own a Handle-less Spoon."],
    ["illinois", "Available in 17 States", "Go to (or be from) Illinois."],
    ["cape", "2013 MineCon Cape", "Tell Donovan you really like his cape."],
    ["top7", "I Really Liked the Top 7 Revival", "Be there for the Top 7 Revival (it never happened)."],
    ["ravers", "Raver", "Join The Ravers."],
    ["skyblock", "SkyBlock Beaten", "Beat SkyBlock."],
    ["bacoffs", "The BACoffs", "Be bad enough at Minecraft to play in The BACoffs."],
    ["harpy", "Detective", "Solve a murder on The Harpy Express."],
    ["smp", "Server Owner", "Start your own SMP."],
    ["bzb", "Baked Zebra Bread", "Try the most delicious dessert of BAC."],
    ["slimy", "Best Joke Ever", "Hear the Slimy Jokemaker’s best joke."],
    ["molecular", "Scary Disease", "Find out you have Molecular Cancer. Nobody knows what it is."],
    ["golden", "Golden Bagel", "Find a golden bagel."],
    ["timrek", "Timrek Slayer", "Beat Timrek the Terrible."],
    ["timrek3", "Timrek’s Nightmare", "Beat Timrek 3 times in one life."],
    ["viral", "Viral", "Get 100,000 followers."],
    ["famous", "BAC Famous", "Get 1,000,000 followers."],
    ["millionaire", "Millionaire", "Be worth " + M + "1,000,000."],
    ["degree", "Graduate", "Earn a degree."],
    ["boss", "Top of the Ladder", "Reach the top of any career."],
    ["mortimer", "The Mortimer Guarantee", "Own Mortimer’s House."],
    ["friends10", "The Whole Call", "Be friends with 10 callers in one life."],
    ["day300", "Day 300", "Be in BAC for 30 years."],
    ["century", "Keep the Call Alive", "Live to 100."],
  ];
  const AI = {}; ACH.forEach((a, i) => { AI[a[0]] = i; });
  const RIBBONS = [
    ["famous", "🌟", "BAC Famous", "A million followers", s => s.fol >= 1e6],
    ["mogul", "💰", "Mogul", "Worth " + M + "10,000,000", s => worth(s) >= 1e7],
    ["century", "🎂", "Centenarian", "Lived to 100", s => s.age >= 100],
    ["timrek", "⚔️", "Timrek Slayer", "Beat Timrek 4 or more times", s => (s.f.tim || 0) >= 4],
    ["committed", "🎙️", "Back And Committed", "40+ years in BAC, still committed", s => (s.f.bacY || 0) >= 40 && s.com >= 70],
    ["scholar", "🎓", "Scholar", "Three degrees or more", s => s.edu.deg.length >= 3],
    ["baron", "🥯", "Bagel Baron", "100+ bagels", s => (s.f.bagels || 0) >= 100],
    ["creator", "🎬", "Creator", "40+ videos", s => (s.f.vids || 0) >= 40],
    ["smp", "🧱", "Server Owner", "Ran their own SMP", s => !!s.f.smp],
    ["boss", "👔", "Top of the Ladder", "Reached the top of a career", s => s.ach.includes("boss")],
    ["rich", "💵", "Rich", "Worth " + M + "1,000,000", s => worth(s) >= 1e6],
    ["meetup", "🎟️", "Meetup Legend", "Every meetup", s => !!(s.f.vg && s.f.h2 && s.f.hp)],
    ["afker", "💤", "THE Afker", "In BAC, but barely in the call", s => !!s.f.bac && (s.f.calls || 0) < 5],
    ["outsider", "🚪", "Never Found BAC", "Never joined BAC", s => !s.f.bac],
    ["ordinary", "🙂", "A Good Life", "", () => true],
  ];

  /* ---------- 5. A NEW LIFE ---------- */
  function newLife(seed, o) {
    o = o || {};
    const s = { v: VERSION, seed: seed >>> 0, r: seed >>> 0, age: 0, dead: 0, cause: "", name: "", place: "", hap: 0, hea: 0, sma: 0, com: 0, money: 0, fol: 0,
      edu: { lvl: 0, hs: 0, gr: 60, uni: null, deg: [] }, job: null, jobs: 0, rel: [], items: [], f: {}, log: [], q: [], en: 0, yr: {}, ach: [], sum: null };
    const last = pick(s, LAST), clean = String(o.name || "").replace(/[^\p{L}\p{N} '.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 24);
    s.name = clean || pick(s, FIRST) + " " + last;
    s.place = pick(s, PLACES);
    s.hap = ri(s, 55, 85); s.hea = ri(s, 60, 95); s.sma = ri(s, 25, 75);
    const mom = pick(s, FIRST), dad = pick(s, FIRST.filter(n => n !== mom));
    s.rel.push({ k: "mom", n: mom + " " + last, age: ri(s, 22, 38), cl: ri(s, 60, 95) }, { k: "dad", n: dad + " " + last, age: ri(s, 24, 40), cl: ri(s, 55, 95) });
    const sibs = rnd(s) < 0.55 ? ri(s, 1, 2) : 0;
    for (let i = 0; i < sibs; i++) s.rel.push({ k: "sib", n: pick(s, FIRST) + " " + last, age: ri(s, 1, 9), cl: ri(s, 40, 85) });
    s.en = 1;
    say(s, `I was born in ${s.place}. My parents are ${s.rel[0].n} and ${s.rel[1].n}.`);
    if (sibs) say(s, `I have ${sibs === 1 ? "a sibling" : "two siblings"}: ${s.rel.filter(r => r.k === "sib").map(r => r.n.split(" ")[0]).join(" and ")}.`);
    if (s.place === "Illinois") { say(s, "Illinois. Available in 17 states, apparently."); ach(s, "illinois"); }
    flushAch(s);
    return s;
  }

  /* ---------- 6. SMALL HELPERS ---------- */
  // a line in the story. x (optional): { i: a picture, c: a caller's id (their face) }
  function say(s, t, x) { const l = { a: s.age, t }; if (x && x.i) l.i = x.i; if (x && x.c) l.c = x.c; s.log.push(l); }
  // what just happened, for the page's sounds and clips (not part of the life, so it never changes a replay)
  let CUES = [], NEWACH = [];
  const cue = k => { CUES.push(k); };
  function ach(s, id) { if (AI[id] !== undefined && !s.ach.includes(id)) { s.ach.push(id); NEWACH.push(id); cue("ach:" + id); } }
  function flushAch(s) { NEWACH.forEach(id => say(s, "🏅 Achievement: " + ACH[AI[id]][1])); NEWACH = []; }   // achievements go in the story after the line that earned them
  // "a" or "an" before a job title ("an Iced Tea Taster"), and none before "Timrek’s Second-in-Command"
  const aT = t => (/^Timrek’s/.test(t) ? t : (/^[AEIO]/.test(t) ? "an " : "a ") + t);
  function fx(s, e) {   // { hap, hea, sma, com, money, fol }
    ["hap", "hea", "sma", "com"].forEach(k => { if (e[k]) s[k] = clamp(s[k] + e[k]); });
    if (s.age < 18 && s.hea < 10) s.hea = 10;   // kids always pull through
    if (e.money) s.money = Math.round(s.money + e.money);
    if (e.fol) s.fol = Math.max(0, Math.round(s.fol + e.fol));
    if (s.com >= 100) ach(s, "committed");
    if (s.fol >= 1e5) ach(s, "viral");
    if (s.fol >= 1e6) ach(s, "famous");
  }
  const kid = s => s.age < 18;
  function pay(s, amt) { if (kid(s)) return true; s.money -= amt; return true; }   // under 18, your parents pay
  const canPay = (s, amt) => kid(s) || s.money >= amt;
  const hasDeg = (s, m) => s.edu.deg.includes(m);
  const has = (s, id) => s.items.some(x => x.id === id);
  const friends = s => s.rel.filter(r => r.k === "bac");
  const C = id => CALLERS[CI[id]];
  function meet(s, id) {   // a caller becomes your friend (if they aren't yet). Returns their name.
    if (CI[id] === undefined) return "";
    if (!s.rel.some(r => r.k === "bac" && r.c === id)) { s.rel.push({ k: "bac", c: id, n: C(id)[1], cl: ri(s, 40, 65) }); if (friends(s).length >= 10) ach(s, "friends10"); }
    return C(id)[1];
  }
  const someCaller = (s, notIn) => pick(s, CALLERS.filter(c => !notIn || !s.rel.some(r => r.k === "bac" && r.c === c[0])))[0];
  const myFriend = s => { const f = friends(s); return f.length ? pick(s, f) : null; };
  function worth(s) { return Math.round(s.money + s.items.reduce((t, x) => t + (x.v || 0), 0)); }
  const job = s => (s.job ? JOBS[JI[s.job.id]] : null);
  const title = s => (s.job ? job(s)[2][s.job.lvl] : "");
  function payOf(s) {
    const j = job(s); if (!j) return 0;
    if (j[0] === "stream") return streamPay(s.fol, s.job.lvl);
    return Math.round(j[4] * (1 + 0.45 * s.job.lvl));
  }
  const streamPay = (fol, lvl) => Math.round(6000 + Math.sqrt(fol) * 60 * (1 + 0.3 * lvl));
  const stage = s => (s.age < 5 ? "baby" : s.age < 13 ? "kid" : s.age < 18 ? "teen" : s.age < 65 ? "adult" : "senior");
  const energy = a => (a < 5 ? 1 : a < 13 ? 3 : a < 70 ? 5 : 4);

  /* ---------- 7. EVENTS ----------
     { id, a: [youngest, oldest], w: how often, once, c(s) can it happen, x(s) its detail (say, which caller), img, e: emoji,
       t(s, x): the text, and either f(s, x) (just happens, returns the line for your story) or o: [[option, (s, x) => the line]] }
     Events with w: 0 never come up on their own: an activity or another event starts them. */
  const EV = [
    // ----- growing up
    { id: "word", a: [1, 2], w: 8, once: 1, e: "👶", f: s => { fx(s, { hap: 3 }); return `My first word was “${pick(s, ["bagel", "GG", "welcome in", "Ironman?", "hello?", "candhorno"])}”.`; } },
    { id: "walk", a: [1, 2], w: 6, once: 1, e: "🚶", f: s => { fx(s, { hea: 2 }); return "I took my first steps. Straight into the couch."; } },
    { id: "alienp", a: [3, 8], w: 3, once: 1, e: "👽", img: "poly/sq/brandons-pet-alien.png", f: s => { give(s, "alien"); fx(s, { hap: 5 }); return "I got a pet alien plushie for my birthday. I named it Brandon."; } },
    { id: "tantrum", a: [2, 4], w: 4, once: 1, e: "😤", t: "You want a cookie. Your parent says no.", o: [["Throw a tantrum", s => { fx(s, { hap: -3 }); return "I threw a tantrum in the grocery store. No cookie."; }], ["Ask nicely", s => { fx(s, { hap: 4 }); relAll(s, ["mom", "dad"], 3); return "I asked nicely and got the cookie."; }]] },
    { id: "mcfind", a: [6, 11], w: 9, once: 1, e: "⛏️", img: "poly/sq/mcc-island.png", t: "A kid at school shows you Minecraft.", o: [["Play it!", s => { s.f.mc = 1; fx(s, { hap: 8 }); return "I started playing Minecraft. This is my whole personality now."; }], ["Nah", s => { fx(s, { sma: 2 }); return "I said no to Minecraft. For now."; }]] },
    { id: "mcfind2", a: [12, 17], w: 6, once: 1, c: s => !s.f.mc, e: "⛏️", f: s => { s.f.mc = 1; fx(s, { hap: 5 }); return "I finally gave Minecraft a try. Everyone was right."; } },
    { id: "tos", a: [10, 12], w: 9, once: 1, c: s => !!s.f.mc, e: "📜", t: "A friend wants you on Discord, but you have to be 13 to sign up.", o: [["Wait until I’m 13", s => { fx(s, { sma: 3 }); s.f.waited = 1; return "I waited until I was 13. I respect the terms of service."; }], ["Lie about my age", s => { s.f.lied = 1; fx(s, { hap: 4 }); return "I said I was 13. What could go wrong?"; }]] },
    { id: "tosban", a: [11, 13], w: 14, once: 1, cue: "bad", c: s => s.f.lied === 1, e: "🚫", f: s => { s.f.lied = 2; s.f.banned = s.age; ach(s, "tos"); fx(s, { hap: -10, sma: 4 }); return "Discord found out I wasn’t 13 and banned my account. Lesson learned: read the terms of service."; } },
    { id: "play", a: [6, 12], w: 4, once: 1, e: "🎭", t: "Your school is putting on a play.", o: [["Audition", s => { if (chance(s, 0.5 + s.hap / 300)) { s.f.stage = 1; fx(s, { hap: 8 }); return "I got the lead role. Dramatic pause. Standing ovation."; } fx(s, { hap: -4 }); return "I auditioned and got cast as Tree #3."; }], ["Skip it", s => "I skipped the school play."]] },
    { id: "fair", a: [8, 14], w: 4, once: 1, e: "🔬", t: "It’s science fair season.", o: [["Build a volcano", s => { fx(s, { sma: 3, hap: 2 }); return "I built a baking soda volcano. Classic."; }], ["Build a Terms of Service Printer", s => { if (chance(s, 0.3 + s.sma / 200)) { fx(s, { sma: 6, hap: 6 }); return "My Terms of Service Printer won first place. It never stops printing."; } fx(s, { hap: -3 }); return "My Terms of Service Printer jammed in front of the judges."; }]] },
    { id: "teastand", a: [7, 12], w: 4, once: 1, e: "🧋", t: "It’s hot out. Start an iced tea stand?", o: [["Sell iced tea", s => { const g = ri(s, 8, 60); s.money += g; fx(s, { hap: 4 }); return `I sold iced tea on the sidewalk and made ${money(g)}. BaconBrother would be proud.`; }], ["Drink it all myself", s => { fx(s, { hap: 6, hea: -1 }); return "I drank all the iced tea myself. No regrets."; }]] },
    { id: "cubegift", a: [7, 14], w: 4, once: 1, e: "🧊", f: s => { s.f.cube = (s.f.cube || 0) + 1; fx(s, { sma: 2 }); return "Someone gave me a Rubik’s cube. I solved one side!"; } },
    { id: "illtrip", a: [6, 16], w: 2, once: 1, cue: "illinois", c: s => s.place !== "Illinois", e: "🌽", img: "poly/sq/illinois.png", f: s => { ach(s, "illinois"); fx(s, { hap: 4 }); return "We went on a family trip to Illinois. Available in 17 states!"; } },
    { id: "sibfight", a: [4, 15], w: 3, once: 1, c: s => s.rel.some(r => r.k === "sib"), e: "🎮", t: "Your sibling wants the controller.", o: [["Share", s => { relAll(s, ["sib"], 8); fx(s, { hap: 2 }); return "I shared the controller with my sibling. We beat the level together."; }], ["Keep playing", s => { relAll(s, ["sib"], -8); fx(s, { hap: 3 }); return "I kept playing. My sibling told on me."; }]] },
    { id: "wac", a: [11, 15], w: 6, once: 1, c: s => !!s.f.mc && !s.f.bac, e: "😬", img: "poly/sq/wac.png", t: "You’re invited to a group called We Are Committed (WAC). People say it’s kind of toxic.", o: [["Join WAC", s => { s.f.wac = 1; fx(s, { hap: 2 }); return "I joined WAC. It’s… a lot."; }], ["No thanks", s => { fx(s, { hap: 2, sma: 2 }); return "I didn’t join WAC. Good call."; }]] },
    { id: "wacbad", a: [11, 30], w: 7, c: s => s.f.wac === 1, e: "😬", img: "poly/sq/wac.png", f: s => { fx(s, { hap: -6 }); return pick(s, ["WAC was toxic again today.", "Someone in WAC started drama for no reason.", "WAC is kinda terrible. I should probably leave (⚡ Activities)."]); } },
    // ----- joining BAC
    { id: "bacinv", a: [13, 25], w: 30, c: s => !s.f.bac && s.age >= (s.f.banned ? 14 : 13) && !!s.f.mc && !s.f.bacno, e: "📞", img: "img/callers/brandon.png", t: "A friend from Minecraft invites you to a Discord server called Back And Committed. They’re in a call right now.", o: [["Join the call", s => joinBAC(s)], ["Maybe later", s => { s.f.bacno = s.age; return "I said maybe later to the BAC invite."; }]] },
    { id: "bacinv2", a: [14, 60], w: 12, c: s => !s.f.bac && !!s.f.bacno && s.age - s.f.bacno >= 2, e: "📞", t: "Your friend asks again: “You should really join BAC. The call’s been alive for 4 million seconds.”", o: [["Fine, I’m in", s => joinBAC(s)], ["Still no", s => { s.f.bacno = s.age; return "I turned down BAC again."; }]] },
    { id: "bacnomc", a: [16, 40], w: 3, once: 1, c: s => !s.f.mc && !s.f.bac, e: "📞", t: "Someone at work keeps talking about a Discord call called BAC.", o: [["Check it out", s => { s.f.mc = 1; return joinBAC(s); }], ["Not my thing", s => "I never checked out BAC."]] },
    { id: "firstcall", a: [13, 99], w: 40, once: 1, c: s => !!s.f.bac, e: "🌙", t: "It’s 2 AM. The call is still going. Someone types “keep the call alive”.", o: [["Stay up", s => { fx(s, { com: 10, hap: 5, hea: -3 }); if (s.edu.lvl && s.edu.lvl < 4) s.edu.gr -= 5; return "I stayed up until 5 AM keeping the call alive. Worth it."; }], ["Go to sleep", s => { fx(s, { hea: 3, com: 2 }); return "I said goodnight. The call kept going without me."; }]] },
    { id: "wacleave", a: [13, 99], w: 10, c: s => s.f.wac === 1 && !!s.f.bac, e: "🚪", img: "poly/sq/wac.png", t: "Now that you’re in BAC, WAC looks even worse.", o: [["Leave WAC for good", s => leaveWAC(s)], ["Stay a bit longer", s => { fx(s, { hap: -3 }); return "I stayed in WAC. For some reason."; }]] },
    // ----- BAC life: callers, jokes, videos
    { id: "cameo", a: [13, 110], w: 26, c: s => !!s.f.bac, x: s => someCaller(s), e: "🎙️", who: x => x, f: (s, x) => { meet(s, x); fx(s, { hap: 2, com: 2 }); relBump(s, x, 4); return pick(s, C(x)[3]); } },
    { id: "sonic", a: [13, 99], w: 5, once: 1, c: s => !!s.f.bac, e: "🍔", img: "poly/sq/sonic-cheeseburger.png", t: "Brandon in the call: “A Sonic cheeseburger.” Everyone loses it.", o: [["Order one", s => { pay(s, 8); fx(s, { hap: 8, hea: -1 }); ach(s, "sonic"); meet(s, "brandon"); return "I ordered a Sonic cheeseburger. Best " + M + "8 ever spent."; }], ["Just laugh", s => { fx(s, { hap: 4 }); return "I laughed for ten minutes straight."; }]] },
    { id: "bzb", a: [13, 99], w: 5, once: 1, c: s => !!s.f.bac, e: "🦓", img: "poly/sq/baked-zebra-bread.png", t: "“BRB” became BZB, which became Baked Zebra Bread: the most delicious dessert of BAC. Someone actually baked one.", o: [["Try a slice", s => { fx(s, { hap: 9 }); ach(s, "bzb"); return "I tried Baked Zebra Bread. It’s real, and it’s delicious."; }], ["I’m good", s => "I passed on the Baked Zebra Bread. Mistake."]] },
    { id: "slimy", a: [13, 99], w: 4, once: 1, cue: "laugh", c: s => !!s.f.bac, e: "🃏", img: "poly/sq/slimy-jokemaker.png", f: s => { fx(s, { hap: 10 }); ach(s, "slimy"); return "Someone told the Slimy Jokemaker’s best joke. He really does make the best jokes."; } },
    { id: "molec", a: [15, 99], w: 3, once: 1, c: s => !!s.f.bac, e: "🧬", img: "poly/sq/molecular-cancer.png", f: s => { ach(s, "molecular"); return "Someone in the call said I have Molecular Cancer. Scary disease. Nobody knows what it is. I feel fine."; } },
    { id: "ironcall", a: [13, 99], w: 4, once: 1, c: s => !!s.f.bac, e: "🦾", img: "poly/sq/ironman.png", f: s => { meet(s, "jason"); fx(s, { hap: 6 }); return "We watched Iron Man in a call. Jason asked “Is that Ironman?” about every single person before Ironman showed up."; } },
    { id: "spoonad", a: [13, 99], w: 4, once: 1, c: s => !!s.f.bac && !has(s, "spoon"), e: "🥄", img: "poly/sq/handle-less-spoon.png", t: "An ad plays in the call: Utensils Minus presents the Handle-less Spoon. Available in 17 states. Do not use if glowing.", o: [["Buy one (" + M + "20)", s => { pay(s, 20); give(s, "spoon"); fx(s, { hap: 5 }); return "I bought a Handle-less Spoon. It has no handle. Perfect."; }], ["Who needs a spoon?", s => "I didn’t buy the Handle-less Spoon."]] },
    { id: "glow", a: [14, 99], w: 4, once: 1, c: s => has(s, "spoon"), e: "✨", t: "Your Handle-less Spoon is… glowing.", o: [["Use it anyway", s => { if (chance(s, 0.5)) { fx(s, { hap: 10, sma: 5 }); return "I used the glowing spoon. I can see sounds now. Mostly fine."; } fx(s, { hea: -8 }); return "I used the glowing spoon. The box did say not to."; }], ["Put it in a drawer", s => { fx(s, { sma: 2 }); return "I put the glowing spoon in a drawer. It hums at night."; }]] },
    { id: "bacvid", a: [13, 99], w: 7, c: s => !!s.f.bac && (s.f.bv || 0) < 4 && s.age - (s.f.bvAt || 0) >= 2, x: s => (s.f.bv || 0) + 1, e: "🎬", img0: "poly/sq/bac-", t: (s, x) => `BAC ${x} just came out, and everyone’s watching it together in the call.`, o: [["Watch the premiere", (s, x) => { s.f.bv = x; s.f.bvAt = s.age; fx(s, { com: 8, hap: 6 }); if (x === 2) meet(s, "mortimer"); return [`I watched the BAC 1 premiere live. “Welcome in!”`, "I watched BAC 2. The Handle-less Spoon promo panned in on Illinois. The Mortimer Guarantee!", "I watched BAC 3. Timrek the Terrible showed up: “I’m always watching.”", "I watched BAC 4. Instant classic."][x - 1]; }], ["Watch it later", (s, x) => { s.f.bv = x; s.f.bvAt = s.age; fx(s, { com: 2 }); return `I watched BAC ${x} the next day. Still great.`; }]] },
    { id: "day300", a: [13, 120], w: 6, once: 1, cue: "day300", c: s => !!s.f.bac && s.age - s.f.bac >= 1 && s.com >= 70, e: "🎉", f: s => { fx(s, { hap: 8, com: 5 }); return "The call hit Day 300. We celebrated like it was New Year’s."; } },
    { id: "anniv", a: [20, 120], w: 6, cue: "anniv", c: s => !!s.f.bac && s.age - s.f.bac > 0 && (s.age - s.f.bac) % 10 === 0 && s.f.ann !== s.age, e: "🎂", f: s => { s.f.ann = s.age; fx(s, { hap: 6, com: 6 }); return `${s.age - s.f.bac} years in BAC today. Back And Committed.`; } },
    { id: "elder", a: [45, 120], w: 5, c: s => !!s.f.bac && s.age - s.f.bac >= 20, e: "🧓", f: s => { fx(s, { hap: 5, com: 3 }); return pick(s, ["A new member called me a BAC legend.", "I told the new members about the old days in WAC. They didn’t believe me.", "Someone asked me what the Top 7 Revival was like. I said I really liked it."]); } },
    // ----- Minecraft lore (started by ⛏️ Play Minecraft, or by itself)
    { id: "top7", a: [12, 60], w: 3, once: 1, c: s => !!s.f.mc, e: "7️⃣", img: "poly/sq/top-7-revival.png", f: s => { ach(s, "top7"); fx(s, { hap: 3 }); return "An event host promised a Top 7 Revival. It got down to a few players and never happened. I really liked the Top 7 Revival."; } },
    { id: "cape", a: [12, 60], w: 3, once: 1, c: s => !!s.f.mc, e: "🧣", img: "poly/sq/donovans-minecon-cape.png", t: "At a Minecraft event, someone named Donovan walks by in proximity chat wearing a 2013 MineCon cape.", o: [["“Donovan, I really like your 2013 MineCon cape”", s => { ach(s, "cape"); fx(s, { hap: 7 }); return "I told Donovan I really liked his 2013 MineCon cape. So did everyone else. Twelve times."; }], ["Say nothing", s => "I didn’t say anything about the cape. Donovan will never know."]] },
    { id: "ravers", a: [12, 40], w: 3, once: 1, c: s => !!s.f.bac, e: "🦈", img: "poly/sq/the-ravers.png", t: "For a month, everyone is putting a shark onesie on their Minecraft skin and renaming themselves Raver-something.", o: [["Become a Raver", s => { s.f.raver = "Raver" + s.name.split(" ")[0].toLowerCase(); ach(s, "ravers"); fx(s, { hap: 7, com: 4 }); return `I joined The Ravers as ${s.f.raver}.`; }], ["Keep my skin", s => "I didn’t join The Ravers. My skin, my rules."]] },
    { id: "bacoffs", a: [13, 60], w: 3, once: 1, c: s => !!s.f.bac && (s.f.mcs || 0) <= 2, e: "🐢", img: "poly/sq/the-bacoffs.png", f: s => { ach(s, "bacoffs"); fx(s, { hap: 6 }); return "I was officially bad enough at Minecraft to play in The BACoffs (MCSR Ranked, worst players only). Proud of it."; } },
    // ----- picked from activities
    { id: "mcpick", a: [0, 120], w: 0, e: "⛏️", t: "Where to?", o: [["MCC Island", s => mcGo(s, "mcc")], ["BeagleSMP", s => mcGo(s, "beagle")], ["StumSMP", s => mcGo(s, "stum")], ["PVPHQ", s => mcGo(s, "pvp")], ["SkyBlock", s => mcGo(s, "sky")], ["The Harpy Express", s => mcGo(s, "harpy")]] },
    { id: "harpy", a: [0, 120], w: 0, x: s => { const a = []; while (a.length < 3) { const c = someCaller(s); if (!a.includes(c)) a.push(c); } return a; }, ow: x => x, e: "🚂", img: "poly/sq/the-harpy-express.png", t: (s, x) => `Someone was murdered on The Harpy Express. Who did it?`, o: [[(s, x) => C(x[0])[1], (s, x) => harpyGuess(s, x, 0)], [(s, x) => C(x[1])[1], (s, x) => harpyGuess(s, x, 1)], [(s, x) => C(x[2])[1], (s, x) => harpyGuess(s, x, 2)]] },
    { id: "tim", a: [13, 120], w: 6, c: s => !!s.f.bac && s.age - (s.f.timAt || 0) >= 5, e: "😈", img: "img/timrek.png", t: s => (s.f.tim ? "Timrek the Terrible is back, and he took the host chair again. “I’m always watching.”" : "Timrek the Terrible takes the host chair. “My name’s Timrek. I’m always watching.”"), o: [["Read him the terms of service", s => fightTim(s, 0.1 + s.sma / 250 + (s.f.banned ? 0.1 : 0))], ["Rally the whole call", s => fightTim(s, 0.08 + s.com / 250 + friends(s).length * 0.01)], ["It’s probably nothing", s => { s.f.timAt = s.age; fx(s, { com: -6, hap: -2 }); cue("nothing"); return "I ignored Timrek. Hey, it’s probably nothing. (It was something.)"; }]] },
    { id: "meet1", a: [0, 120], w: 0, e: "☕", img: "poly/sq/vanilla-gorilla.png", t: "The first ever BAC meetup is at a café in New York City called Vanilla Gorilla. It was picked because the name is funny.", o: [["Order the most Vanilla Gorilla drink", s => { fx(s, { hap: 15, com: 10 }); s.f.vg = 1; ach(s, "vg"); meetN(s, 2); return "I went to the first BAC meetup at Vanilla Gorilla in NYC. Meeting everyone in person was unreal."; }], ["Just hang out", s => { fx(s, { hap: 12, com: 10 }); s.f.vg = 1; ach(s, "vg"); meetN(s, 2); return "I met BAC in person at Vanilla Gorilla. Everyone sounds exactly like they do in the call."; }]] },
    { id: "meet2", a: [0, 120], w: 0, e: "🏨", img: "poly/sq/home-2.png", t: "The second meetup! Everyone’s staying at the Home2 Suites, which everyone calls “Home 2”. Tomorrow: Hersheypark.", o: [["Stay up all night at Home 2", s => { fx(s, { hap: 10, com: 8, hea: -3 }); s.f.h2 = 1; meetN(s, 2); queue(s, "hershey"); return "We stayed up all night at Home 2."; }], ["Get some sleep", s => { fx(s, { hap: 6, com: 5, hea: 3 }); s.f.h2 = 1; meetN(s, 1); queue(s, "hershey"); return "I got a good night’s sleep at Home 2. Hersheypark tomorrow."; }]] },
    { id: "hershey", a: [0, 120], w: 0, e: "🎢", img: "poly/sq/hersheypark.png", t: "Hersheypark! Someone points at a random person: “Is that Ironman?”", o: [["Ask strangers if they’re Ironman", s => { s.f.hp = 1; ach(s, "hp"); fx(s, { hap: 12 }); if (s.f.vg && s.f.h2) ach(s, "meetups"); queue(s, "barber"); if (chance(s, 0.6)) { ach(s, "ironman"); return "At Hersheypark we asked strangers “are you Ironman?” until a kid said yes. We were in awe."; } return "We asked half of Hersheypark if they were Ironman. Nobody was. Yet."; }], ["Ride everything", s => { s.f.hp = 1; ach(s, "hp"); fx(s, { hap: 14, hea: -2 }); if (s.f.vg && s.f.h2) ach(s, "meetups"); queue(s, "barber"); return "I rode every ride at Hersheypark with BAC."; }]] },
    { id: "barber", a: [0, 120], w: 0, e: "💈", img: "poly/sq/beanstalk-barber.png", t: "Someone yells the codeword: “BEANSTALK BARBER!” Everyone sprints downhill.", o: [["RUN", s => { ach(s, "barber"); if (chance(s, 0.25)) { fx(s, { hea: -18, hap: 4 }); return "I ran downhill yelling “Beanstalk Barber!”, crashed, and broke my right arm. Legendary."; } fx(s, { hap: 10 }); return "I ran downhill yelling “Beanstalk Barber!” and made it to the bottom in one piece."; }], ["Walk, like a normal person", s => { fx(s, { hap: 3 }); return "I walked downhill while everyone else ran from the Beanstalk Barber."; }]] },
    { id: "meetx", a: [0, 120], w: 0, e: "🎟️", t: "Another BAC meetup! What’s the plan?", o: [["Hunt for Ironman", s => { fx(s, { hap: 10, com: 6 }); meetN(s, 1); if (chance(s, 0.35)) { ach(s, "ironman"); return "We found Ironman at the meetup. (A kid in a costume. Still counts.)"; } return "We asked everyone at the meetup if they were Ironman."; }], ["Find a Sonic", s => { fx(s, { hap: 9, com: 6, hea: -1 }); ach(s, "sonic"); meetN(s, 1); return "The whole meetup went to Sonic for cheeseburgers."; }], ["Go get bagels", s => { fx(s, { hap: 9, com: 6 }); s.f.bagels = (s.f.bagels || 0) + 1; meetN(s, 1); return "The whole meetup went for bagels. Bagel approved."; }]] },
    { id: "uni", a: [17, 120], w: 0, e: "🎓", t: s => (s.age <= 18 ? "You graduated high school! What next?" : "Going back to school. What will you study?") + ` (College costs ${money(TUITION)} a year.)`, o: [...Object.keys(MAJ).map(m => [MAJ[m][0] + " (" + MAJ[m][1] + " years)", s => startUni(s, m)]), ["Skip college", s => (s.age <= 18 ? "I skipped college. Straight to the real world." : "I decided not to go back to school after all.")]] },
    { id: "retire", a: [62, 120], w: 6, c: s => !!s.job && !s.f.retired && s.age - (s.f.retAsk || 0) >= 3, e: "🏖️", t: s => `You’re ${s.age}. Time to retire from being ${aT(title(s))}?`, o: [["Retire", s => doRetire(s)], ["Keep working", s => { s.f.retAsk = s.age; fx(s, { hap: -2 }); return "I kept working. Who needs a beach?"; }]] },
    // ----- grown-up life
    { id: "lend", a: [18, 99], w: 4, c: s => friends(s).length > 0 && s.money > 500, x: s => myFriend(s).c, who: x => x, e: "💸", t: (s, x) => `${C(x)[1]} asks to borrow ${money(200)} for a new mic.`, o: [["Lend it", (s, x) => { s.money -= 200; relBump(s, x, 15); if (chance(s, 0.8)) { s.money += 220; return `I lent ${C(x)[1]} ${money(200)}. They paid me back with interest. That’s the BAC guarantee.`; } return `I lent ${C(x)[1]} ${money(200)}. Still waiting.`; }], ["Sorry, can’t", (s, x) => { relBump(s, x, -6); return `I told ${C(x)[1]} I couldn’t lend them money.`; }]] },
    { id: "sponsor", a: [16, 99], w: 5, c: s => s.fol >= 10000, e: "🤝", t: s => `A brand wants to sponsor your videos for ${money(Math.round(s.fol * 0.3))}.`, o: [["Take the deal", s => { const g = Math.round(s.fol * 0.3); s.money += g; fx(s, { fol: -Math.round(s.fol * 0.02), hap: 3 }); return `I took a sponsorship for ${money(g)}. Some people called it a sellout.`; }], ["Keep it real", s => { fx(s, { fol: Math.min(Math.round(s.fol * 0.05), 25000), hap: 2 }); return "I turned down a sponsorship. My viewers respected it."; }]] },
    { id: "taxes", a: [19, 120], w: 5, c: s => s.money > 200000 && s.age - (s.f.taxAt || 0) >= 5, e: "🧾", f: s => { s.f.taxAt = s.age; const t = Math.round(s.money * 0.04); s.money -= t; return pick(s, [`Tax season. I paid ${money(t)}.`, `My accountant found a mistake. I owed ${money(t)} in back taxes.`, `I paid ${money(t)} in taxes. Utensils Minus charges sales tax in 17 states.`]); } },
    { id: "burnout", a: [20, 70], w: 4, c: s => !!s.job && (s.yr.work || 0) >= 2, e: "😵", f: s => { fx(s, { hap: -8, hea: -4 }); return "I worked too hard and burned out a little."; } },
    { id: "health", a: [55, 120], w: 6, c: s => s.hea < 50, e: "🩺", t: "You haven’t been feeling great lately.", o: [["See a doctor", s => { const c = Math.min(Math.max(0, s.money), 2000); s.money -= c; fx(s, { hea: 14 }); return "I went to the doctor. They fixed me right up."; }], ["Walk it off", s => { if (chance(s, 0.5)) { fx(s, { hea: 4 }); return "I walked it off. It worked this time."; } fx(s, { hea: -8 }); return "I tried to walk it off. It did not walk off."; }]] },
  ];
  const EI = {}; EV.forEach((e, i) => { EI[e.id] = i; });

  /* ---------- 8. WHAT EVENTS AND ACTIVITIES DO ---------- */
  function give(s, id) { const it = ITEMS[II[id]]; if (!it || has(s, id)) return; s.items.push({ id, v: Math.round(it[3] * (it[5] === "home" ? 1 : it[5] === "car" ? 0.9 : 0.5)) }); if (id === "spoon") ach(s, "spoon"); if (id === "mort") ach(s, "mortimer"); }
  function relAll(s, kinds, d) { s.rel.forEach(r => { if (kinds.includes(r.k)) r.cl = clamp(r.cl + d); }); }
  function relBump(s, id, d) { const r = s.rel.find(x => x.k === "bac" && x.c === id); if (r) r.cl = clamp(r.cl + d); }
  function queue(s, id, x) { s.q.push(x === undefined ? { id } : { id, x }); }
  function joinBAC(s) {
    s.f.bac = s.age; fx(s, { com: 25, hap: 10 }); ach(s, "bac"); cue("bac");
    meet(s, "brandon"); meet(s, someCaller(s, true));
    return "I joined BAC: Back And Committed. “Welcome in!” The call has been alive for 4 million seconds, and now I’m part of it.";
  }
  function leaveWAC(s) { s.f.wac = 2; fx(s, { hap: 15 }); ach(s, "wac"); cue("wacleave"); return "I left WAC for good. I feel 10 pounds lighter."; }
  function meetN(s, n) { cue("meetup"); for (let i = 0; i < n; i++) { const id = someCaller(s); meet(s, id); relBump(s, id, 10); } }
  function fightTim(s, p) {
    s.f.timAt = s.age;
    if (chance(s, Math.max(0.05, Math.min(0.6, p - 0.12 * (s.f.tim || 0))))) {   // he gets tougher every time you beat him
      s.f.tim = (s.f.tim || 0) + 1; ach(s, "timrek"); if (s.f.tim >= 3) ach(s, "timrek3"); cue("timwin");
      const prize = kid(s) ? 0 : ri(s, 500, 4000) * s.f.tim; s.money += prize;
      fx(s, { hap: 12, com: 8, fol: Math.min(Math.round(s.fol * 0.05), 20000) + ri(s, 20, 200) });
      return `I beat Timrek the Terrible! He left the call muttering about the terms of service.${prize ? " The call chipped in " + money(prize) + " as a thank-you." : ""}`;
    }
    fx(s, { hap: -10, com: -3 }); cue("timlose"); return "Timrek won this time. He laughed: “I’m always watching.”";
  }
  function harpyGuess(s, x, k) { if (chance(s, 0.34)) { ach(s, "harpy"); fx(s, { hap: 8, sma: 2 }); return `I accused ${C(x[k])[1]} on The Harpy Express. Correct! Case closed.`; } fx(s, { hap: -2 }); return `I accused ${C(x[k])[1]} on The Harpy Express. Wrong. The real murderer got away.`; }
  function mcGo(s, w) {
    s.f.mcs = (s.f.mcs || 0) + 1; fx(s, { hap: ri(s, 3, 7) });
    if (w === "mcc") { const id = someCaller(s); meet(s, id); relBump(s, id, 5); return `I played MCC Island and met ${C(id)[1]}. A lot of BAC met there.`; }
    if (w === "beagle") { meet(s, "beaglez"); relBump(s, "beaglez", 6); return "I hung out on BeagleSMP, Beaglez’s server. GG."; }
    if (w === "stum") { meet(s, "jason"); relBump(s, "jason", 6); return "I played on StumSMP and met more of BAC there."; }
    if (w === "pvp") { const id = someCaller(s); meet(s, id); if (chance(s, 0.35 + s.hea / 300)) { s.f.pvp = (s.f.pvp || 0) + 1; fx(s, { hap: 5 }); return `I won a PVPHQ duel against ${C(id)[1]}.`; } return `${C(id)[1]} destroyed me in a PVPHQ duel.`; }
    if (w === "sky") { s.f.sky = (s.f.sky || 0) + 1; if (s.f.sky >= 4 && !s.f.skyDone) { s.f.skyDone = 1; ach(s, "skyblock"); fx(s, { hap: 12 }); return "We finally beat SkyBlock. Years of work, one island."; } return s.f.skyDone ? "I went back to our beaten SkyBlock world for old times’ sake." : `I played SkyBlock. Island progress: ${s.f.sky} of 4.`; }
    if (w === "harpy") { queue(s, "harpy", EV[EI.harpy].x(s)); return "I boarded The Harpy Express for a murder mystery."; }
    return "I played Minecraft.";
  }
  function startUni(s, m) { s.edu.uni = { m, y: 0 }; return `I started college: ${MAJ[m][0]}.`; }
  function doRetire(s) { const t = title(s); s.job = null; s.f.retired = 1; fx(s, { hap: 10 }); cue("retire"); return `I retired as ${aT(t)}.`; }
  function bagel(s) {
    s.f.bagels = (s.f.bagels || 0) + 1;
    const r = rnd(s);
    if (r < 0.03) { const g = kid(s) ? ri(s, 20, 200) : ri(s, 500, 8000); s.money += g; s.f.gb = (s.f.gb || 0) + 1; ach(s, "golden"); fx(s, { hap: 12 }); cue("golden"); return [`A GOLDEN BAGEL! I sold it to a collector for ${money(g)}.`, "img/golden-bagel.png"]; }
    if (r < 0.06) { fx(s, { hea: -8, hap: -4 }); cue("wrath"); return ["It was a Wrath Bagel. I should have known.", "img/wrath-bagel.png"]; }
    if (r < 0.11) { fx(s, { hap: 9, hea: 2 }); cue("winter"); return ["I got a Winter Bagel. Crisp, cozy, perfect.", "img/winter-bagel.png"]; }
    fx(s, { hap: ri(s, 3, 6) }); cue("bagel"); return [pick(s, ["I got an everything bagel.", "Sesame seed bagel. Classic.", "Bagel with extra cream cheese.", "Hey look! A bagel.", "I got a bagel. Bagel approved."]), ""];
  }
  function makeVideo(s) {
    s.f.vids = (s.f.vids || 0) + 1;
    const q = s.sma * 0.35 + s.hap * 0.15 + s.com * 0.1 + rnd(s) * 45 + (has(s, "pc") ? 22 : 0) + (has(s, "mic") ? 8 : 0) + (has(s, "house") || has(s, "mort") || has(s, "tlab") ? 6 : 0);
    const dim = (s.yr.video || 0) > 2 ? 0.5 : 1;
    let gain = Math.round(Math.pow(q, 1.5) / 5 * (1 + Math.sqrt(s.fol) / 14) * Math.max(0.05, 1 - s.fol / 2e7) * dim);
    const titles = ["I Really Liked the Top 7 Revival", "Is That Ironman? (Compilation)", "Baked Zebra Bread Recipe (REAL)", "Handle-less Spoon Review", "A Day in the Life: Keep the Call Alive", "Beating SkyBlock in One Video", "Timrek Exposed", "Reading the Terms of Service for 10 Hours", "Every Sonic Cheeseburger Ranked", "Beanstalk Barber: The Full Story", "Donovan, I Really Like Your Cape", "Bagel Tier List"];
    const t = pick(s, titles);
    if (chance(s, 0.03 + q / 5000)) { gain = gain * ri(s, 6, 14) + 1500; fx(s, { fol: gain, hap: 12 }); s.f.viral = (s.f.viral || 0) + 1; cue("viral"); return `My video “${t}” went VIRAL: +${gain.toLocaleString("en-US")} followers!`; }
    fx(s, { fol: gain, hap: 3 }); return `I posted “${t}”. +${gain.toLocaleString("en-US")} followers.`;
  }

  /* ---------- 9. ACTIVITIES (each uses 1 energy; you get a few every year) ---------- */
  // [id, emoji, name, youngest age, can you do it?, what it does, why not]
  const ACT = [
    ["call", "📞", "Hop in the BAC call", 13, s => !!s.f.bac, "Commitment, and time with a caller", "Join BAC first"],
    ["mc", "⛏️", "Play Minecraft", 6, s => !!s.f.mc, "Pick a server", "You haven’t found Minecraft yet"],
    ["study", "📚", "Study", 5, () => true, "Smarts (and better grades)", ""],
    ["gym", "🏋️", "Work out", 10, () => true, "Health", ""],
    ["grass", "🌳", "Touch grass", 3, () => true, "Health and happiness", ""],
    ["bagel", "🥯", "Get a bagel", 4, s => canPay(s, 4), "Happiness. Sometimes a rare bagel.", "Not enough money"],
    ["video", "🎬", "Make a video", 12, () => true, "Followers", ""],
    ["cube", "🧊", "Practice the Rubik’s cube", 7, () => true, "Smarts. Practice enough and it could be a career.", ""],
    ["doctor", "🩺", "See a doctor", 0, s => canPay(s, docCost(s)), "Health", "Not enough money"],
    ["meetup", "🎟️", "Go to a BAC meetup", 13, s => !!s.f.bac && canPay(s, meetCost(s)) && s.yr.meetup !== 1, "Big memories", "Join BAC first, and have the money (one a year)"],
    ["smp", "🧱", "Start your own SMP", 16, s => !s.f.smp && canPay(s, 500), "Run your own Minecraft server (" + M + "500)", "You need " + M + "500"],
    ["host", "🎉", "Host a BAC meetup", 21, s => !!s.f.bac && s.money >= 3000, "Commitment and followers (" + M + "3,000)", "Join BAC, and have " + M + "3,000"],
    ["work", "💪", "Work hard", 16, s => !!s.job, "Better chance of a promotion", "Get a job first"],
    ["school", "🎓", "Go back to school", 19, s => !s.edu.uni && !!s.edu.hs, "Start a degree", "Finish high school first"],
    ["ged", "📝", "Get your diploma (GED)", 18, s => !s.edu.hs, "Finish high school", ""],
    ["wac", "🚪", "Leave WAC", 11, s => s.f.wac === 1, "Leave the toxic group", ""],
  ];
  const XI = {}; ACT.forEach((a, i) => { XI[a[0]] = i; });
  const docCost = s => (kid(s) ? 0 : Math.round(150 + s.age * 12));
  const meetCost = s => (kid(s) ? 0 : Math.round((has(s, "car") ? 0.5 : 1) * 1200));
  function doAct(s, id) {
    const a = ACT[XI[id]];
    if (!a) return "That’s not an activity.";
    if (s.age < a[3]) return "You’re too young for that.";
    if (!a[4](s)) return a[6] || "You can’t do that right now.";
    if (s.en <= 0) return "You’re out of energy this year. Age up to get more.";
    if (s.q.length) return "Answer the question first.";
    s.en--; s.yr[id] = (s.yr[id] || 0) + 1;
    const n = s.yr[id], dim = n > 2 ? 0.4 : 1;   // the same thing three times in a year helps less
    let t = "";
    switch (id) {
      case "call": {
        s.f.calls = (s.f.calls || 0) + 1; fx(s, { com: Math.round((ri(s, 6, 12) + (has(s, "mic") ? 4 : 0)) * dim), hap: 3 });
        if (s.edu.lvl && s.edu.lvl < 4 && !s.edu.hs) s.edu.gr -= 2;
        const id2 = someCaller(s); meet(s, id2); relBump(s, id2, 6);
        say(s, "📞 " + pick(s, C(id2)[3]), { c: id2 });
        return "";
      }
      case "mc": queue(s, "mcpick"); return "";
      case "study": fx(s, { sma: Math.round(ri(s, 2, 5) * dim) }); if (s.edu.lvl || s.edu.uni) s.edu.gr += 6; t = pick(s, ["I studied hard.", "I studied. Big brain time.", "I hit the books."]); break;
      case "gym": fx(s, { hea: Math.round(ri(s, 3, 6) * dim) }); t = pick(s, ["I worked out.", "I went to the gym.", "I went for a run."]); break;
      case "grass": fx(s, { hea: Math.round(2 * dim), hap: Math.round(ri(s, 2, 5) * dim) }); t = pick(s, ["I touched grass. It was nice.", "I went outside. The graphics are amazing.", "I went for a walk without my phone."]); break;
      case "bagel": { pay(s, 4); const b = bagel(s); say(s, "🥯 " + b[0], { i: b[1] }); return ""; }
      case "video": t = makeVideo(s); break;
      case "cube": s.f.cube = (s.f.cube || 0) + (has(s, "cube") ? 2 : 1); fx(s, { sma: Math.round(2 * dim) }); t = s.f.cube >= 8 ? "I practiced cubing. I’m on world record pace (almost)." : "I practiced the Rubik’s cube. Getting faster."; break;
      case "doctor": { const c = docCost(s); pay(s, c); fx(s, { hea: Math.round(ri(s, 8, 18) * dim) }); t = kid(s) ? "I went to the doctor. Got a sticker." : `I saw a doctor (${money(c)}).`; break; }
      case "meetup": {
        s.yr.meetup = 1; pay(s, meetCost(s));
        if (kid(s) && !chance(s, 0.6)) { fx(s, { hap: -5 }); say(s, "My parents said no to the BAC meetup. Maybe when I’m older."); return ""; }
        queue(s, !s.f.vg ? "meet1" : !s.f.h2 ? "meet2" : "meetx"); return "";
      }
      case "smp": pay(s, 500); s.f.smp = s.name.split(" ")[0] + "SMP"; s.f.smpP = ri(s, 3, 12); ach(s, "smp"); fx(s, { hap: 8, com: 5 }); t = `I started my own Minecraft server: ${s.f.smp}. ${s.f.smpP} players joined on day one.`; break;
      case "host": s.money -= 3000; fx(s, { com: 12, hap: 10, fol: Math.max(50, Math.min(Math.round(s.fol * 0.04), 20000)) }); meetN(s, 2); t = "I hosted a BAC meetup. Best weekend of the year."; break;
      case "work": s.job.perf = clamp(s.job.perf + ri(s, 8, 15)); fx(s, { hap: -2 }); t = `I worked extra hard as ${aT(title(s))}.`; break;
      case "school": queue(s, "uni"); return "";
      case "ged": s.edu.hs = 1; fx(s, { sma: 5 }); t = "I got my high school diploma (GED)."; break;
      case "wac": t = leaveWAC(s); break;
    }
    if (t) say(s, t);
    return "";
  }

  /* ---------- 10. PEOPLE ---------- */
  const REL_ACT = { mom: [["time", "Spend time together"], ["ask", "Ask for money"]], dad: [["time", "Spend time together"], ["ask", "Ask for money"]], sib: [["time", "Hang out"], ["game", "Play video games"]],
    bac: [["call", "Hang out in a call"], ["mc", "Play Minecraft together"], ["bagel", "Send them a bagel"], ["ask", "Ask what’s up"]] };
  function doRel(s, i, w) {
    const r = s.rel[i]; if (!r || r.gone) return "That person isn’t around.";
    const list = REL_ACT[r.k] || []; if (!list.some(x => x[0] === w)) return "You can’t do that with them.";
    if (s.en <= 0) return "You’re out of energy this year. Age up to get more.";
    if (s.q.length) return "Answer the question first.";
    if (s.age < 3) return "You’re a bit young for that.";
    if (r.k === "bac" && w === "bagel" && !canPay(s, 5)) return "You can’t afford a bagel.";
    s.en--;
    const first = r.n.split(" ")[0];
    let t = "";
    if (r.k === "bac") {
      const c = C(r.c);
      if (w === "call") { r.cl = clamp(r.cl + ri(s, 5, 10)); fx(s, { com: 4, hap: 3 }); s.f.calls = (s.f.calls || 0) + 1; s.yr.call = (s.yr.call || 0) + 1; t = `I hung out in a call with ${c[1]}. ` + pick(s, c[3]); }
      else if (w === "mc") { r.cl = clamp(r.cl + ri(s, 5, 10)); fx(s, { hap: 5 }); s.f.mcs = (s.f.mcs || 0) + 1; t = `I played Minecraft with ${c[1]}.`; }
      else if (w === "bagel") { pay(s, 5); r.cl = clamp(r.cl + 10); s.f.bagels = (s.f.bagels || 0) + 1; fx(s, { hap: 2 }); t = `I sent ${c[1]} a bagel. Bagel approved.`; }
      else { r.cl = clamp(r.cl + 3); t = `I asked ${c[1]} what’s up. ` + pick(s, c[3]); }
    } else if (w === "ask") {
      if (s.age >= 25) { r.cl = clamp(r.cl - 4); t = `I asked ${first} for money. They laughed. I’m ${s.age}.`; }
      else if (chance(s, r.cl / 140)) { const g = ri(s, 5, 20) * (s.age < 13 ? 1 : 5); s.money += g; t = `${first} gave me ${money(g)}.`; }
      else { r.cl = clamp(r.cl - 3); t = `${first} said no.`; }
    } else { r.cl = clamp(r.cl + ri(s, 5, 10)); fx(s, { hap: 4 }); t = w === "game" ? `I played video games with ${first}.` : `I spent time with ${first}.`; }
    say(s, t, { c: r.k === "bac" ? r.c : "" }); return "";
  }

  /* ---------- 11. CAREERS AND STUFF ---------- */
  function doJob(s, id) {
    const j = JOBS[JI[id]]; if (!j) return "That job doesn’t exist.";
    if (s.age < j[3]) return "You’re too young for that job.";
    if (s.job && s.job.id === id) return "You already work there.";
    if (!j[5](s)) return "You need: " + j[6] + ".";
    if (s.en <= 0) return "You’re out of energy this year. Age up to get more.";
    if (s.q.length) return "Answer the question first.";
    s.en--;
    const p = Math.min(0.92, 0.45 + s.sma / 250 + s.hap / 500 + (s.f.bac && id === "mod" ? 0.2 : 0));
    if (!chance(s, p)) { fx(s, { hap: -3 }); cue("bad"); say(s, `I applied to be ${aT(j[2][0])} and didn’t get it.`); return ""; }
    const was = title(s);
    s.job = { id, lvl: 0, perf: 50, yrs: 0 }; s.jobs++; s.f.retired = 0;
    cue("job"); say(s, `${was ? "I quit being " + aT(was) + " and " : "I "}got a job as ${aT(j[2][0])} (${money(payOf(s))} a year).`);
    return "";
  }
  function doQuit(s) { if (!s.job) return "You don’t have a job."; if (s.q.length) return "Answer the question first."; say(s, `I quit my job as ${aT(title(s))}.`); s.job = null; fx(s, { hap: 3 }); return ""; }
  function doBuy(s, id) {
    const it = ITEMS[II[id]]; if (!it) return "That isn’t for sale.";
    if (has(s, id)) return "You already have one.";
    if (s.age < it[4]) return "You’re too young to buy that.";
    if (s.money < it[3]) return "You don’t have enough money.";
    if (s.q.length) return "Answer the question first.";
    s.money -= it[3]; give(s, id); cue(id === "mort" ? "mort" : "buy");
    say(s, `I bought: ${it[1]} ${it[2]} (${money(it[3])}).`, { i: it[7] });
    if (id === "tlab") { say(s, "Timrek is furious that I bought his lab."); s.f.timAt = 0; }
    if (it[5] === "home") fx(s, { hap: 10 });
    return "";
  }
  function doSell(s, id) {
    const k = s.items.findIndex(x => x.id === id); if (k < 0) return "You don’t own that.";
    if (s.q.length) return "Answer the question first.";
    const it = ITEMS[II[id]], v = s.items[k].v; s.items.splice(k, 1); s.money += v; cue("cash");
    say(s, `I sold my ${it[2]} for ${money(v)}.`); return "";
  }

  /* ---------- 12. ONE YEAR OLDER ---------- */
  function ageUp(s) {
    s.age++;
    const a = s.age; s.en = energy(a); const yr = s.yr; s.yr = {};
    // school
    if (a === 5) { s.edu.lvl = 1; say(s, "I started elementary school."); }
    if (a === 11) { s.edu.lvl = 2; say(s, "I started middle school."); }
    if (a === 14) { s.edu.lvl = 3; say(s, "I started high school."); }
    if (s.edu.lvl && s.edu.lvl < 4) {
      s.edu.gr = Math.max(0, Math.min(100, s.edu.gr + (s.sma - 50) / 8 + ri(s, -6, 6)));
      if (a === 18) {
        s.edu.lvl = 4;
        if (s.edu.gr >= 35) { s.edu.hs = 1; cue("grad"); say(s, `🎓 I graduated high school${s.edu.gr >= 85 ? " with honors" : ""}!`); queue(s, "uni"); }
        else say(s, "I didn’t graduate high school. (I can still get a GED.)");
      }
    }
    if (s.edu.uni) {
      const u = s.edu.uni, m = MAJ[u.m]; s.money -= TUITION; u.y++;
      s.edu.gr = Math.max(0, Math.min(100, s.edu.gr + (s.sma - 50) / 10 + ri(s, -5, 8)));
      if (u.y >= m[1]) {
        if (s.edu.gr >= 30) { s.edu.deg.push(u.m); ach(s, "degree"); fx(s, { sma: 6, hap: 8 }); cue("grad"); say(s, `🎓 I graduated college with a degree in ${m[0]}!`); }
        else { cue("bad"); say(s, `I failed out of ${m[0]}.`); }
        s.edu.uni = null;
      }
    }
    // work
    if (s.job) {
      const j = job(s), p = payOf(s); s.money += p; s.job.yrs++;
      s.job.perf = clamp(s.job.perf + (s.sma - 50) / 12 + (s.hap - 50) / 15 + ri(s, -8, 6));
      if (s.job.perf >= 75 && s.job.yrs >= 2 && s.job.lvl < 4 && chance(s, 0.55)) {
        s.job.lvl++; s.job.perf = 55; s.job.yrs = 0; fx(s, { hap: 8 });
        cue("promo"); say(s, `📈 I got promoted to ${j[2][s.job.lvl]} (${money(payOf(s))} a year)!`); if (s.job.lvl === 4) ach(s, "boss");
      } else if (s.job.perf < 15 && chance(s, 0.5)) { cue("bad"); say(s, `I got fired from my job as ${aT(title(s))}.`); s.job = null; fx(s, { hap: -12 }); }
      if (s.job && j[0] === "lab" && s.age - (s.f.evilAt || 0) >= 6 && chance(s, 0.3)) { s.f.evilAt = s.age; fx(s, { com: -4 }); say(s, pick(s, ["Working for Timrek’s Lab feels a little evil.", "Timrek asked me to “borrow” the host chair again. I said no.", "Found a beaker labeled TERMS OF SERVICE (EVIL). I didn’t ask."])); }
      if (s.job && j[0] === "mod") fx(s, { com: 3 });
    } else if (s.f.retired) s.money += 18000;   // a pension
    // the SMP
    if (s.f.smp) { s.f.smpP = Math.max(0, s.f.smpP + ri(s, -3, 8) + Math.round(s.com / 25)); s.money += s.f.smpP * 12 - 300; if (s.f.smpP >= 100 && !s.f.smp100) { s.f.smp100 = 1; say(s, `${s.f.smp} has 100 players!`); } }
    // money
    if (a >= 18) {
      const home = s.items.some(x => ITEMS[II[x.id]][5] === "home"), inc = s.job ? payOf(s) : s.f.retired ? 18000 : 0;
      if (inc) s.money -= (home ? 3000 : 12000) + Math.round(inc * 0.3);   // rent (unless you own a home), taxes, groceries...
      else if (a >= 23 && !s.edu.uni && !home) { fx(s, { hap: -2 }); if (chance(s, 0.25)) say(s, "No job, so I’m crashing with family. It’s fine. Mostly."); }
      if (s.money < 0) fx(s, { hap: -2 });   // debt is stressful (but it doesn't grow)
    }
    s.items.forEach(x => { const k = ITEMS[II[x.id]][5]; if (k === "home") x.v = Math.round(x.v * 1.03); else if (k === "car") x.v = Math.round(x.v * 0.88); });
    if (has(s, "alien")) fx(s, { hap: 1 });
    // people
    s.rel.forEach(r => { if (r.age !== undefined) r.age++; if (r.k === "bac") r.cl = clamp(r.cl - 3); else r.cl = clamp(r.cl - 1); });
    s.rel.forEach(r => { if ((r.k === "mom" || r.k === "dad") && !r.gone && r.age >= 82 && chance(s, 0.25)) { r.gone = 1; say(s, `${r.n.split(" ")[0]} retired to a sunny community in Florida. We still talk on Sundays.`); } });
    // body and mind
    fx(s, { hea: (a < 30 ? 1 : a < 55 ? 0 : a < 75 ? -1 : -2) + ri(s, -2, 2), hap: Math.round((55 - s.hap) / 8) + ri(s, -3, 3), sma: s.edu.lvl && s.edu.lvl < 4 ? 2 : a > 70 ? -1 : 0 });
    // a year without the call (or a meetup) and commitment slips
    if (s.f.bac) { if (!yr.call && !yr.meetup && !yr.host) fx(s, { com: -5 }); if (s.com >= 50) s.f.bacY = (s.f.bacY || 0) + 1; if (a - s.f.bac >= 30) ach(s, "day300"); }
    if (worth(s) >= 1e6) ach(s, "millionaire");
    // random events: one, sometimes two
    const n = a < 4 ? (chance(s, 0.6) ? 1 : 0) : chance(s, 0.45) ? 2 : 1;
    for (let k = 0; k < n; k++) roll(s);
    // the end?
    const h = s.hea, base = a < 18 ? 0 : a < 45 ? 0.0004 : a < 65 ? 0.001 + (a - 45) * 0.0003 : 0.005 + (a - 65) * 0.004;   // most lives end in the 80s; healthy ones last longer
    const p = a < 18 ? 0 : h <= 0 || a >= 118 ? 1 : Math.min(0.75, base * (2.2 - 1.6 * h / 100));
    if (chance(s, p)) die(s, h <= 0 ? "poor health" : a >= 95 ? "very old age" : a >= 70 ? "old age" : "a sudden illness");
    if (a === 100) ach(s, "century");
  }
  function roll(s) {
    const a = s.age, list = [];
    let tot = 0;
    EV.forEach(e => {
      if (!e.w || a < e.a[0] || a > e.a[1]) return;
      if (e.once && s.f["e_" + e.id]) return;
      if (e.c && !e.c(s)) return;
      if (s.q.some(q => q.id === e.id)) return;
      list.push(e); tot += e.w;
    });
    if (!list.length) return;
    let r = rnd(s) * tot, e = list[list.length - 1];
    for (const x of list) { r -= x.w; if (r < 0) { e = x; break; } }
    if (e.once) s.f["e_" + e.id] = 1;
    const x = e.x ? e.x(s) : undefined;
    if (e.o) { queue(s, e.id, x); return; }
    const t = e.f(s, x); if (t) say(s, (e.e ? e.e + " " : "") + t, { i: e.img, c: e.who ? e.who(x) : "" });
    if (e.cue) cue(e.cue);
  }
  function die(s, cause) {
    s.dead = 1; s.cause = cause; s.q = []; s.en = 0; cue("death");
    ach(s, "first"); flushAch(s);
    say(s, `I passed away at ${s.age} from ${cause}.`);
    s.sum = summary(s);
  }
  function summary(s) {
    const rb = RIBBONS.find(r => r[4](s));
    return { name: s.name, age: s.age, place: s.place, cause: s.cause, worth: worth(s), money: Math.round(s.money), fol: s.fol, com: s.com, job: title(s) || (s.f.retired ? "retired" : ""), deg: s.edu.deg.slice(),
      bac: s.f.bac ? s.age - s.f.bac : 0, joined: s.f.bac || 0, tim: s.f.tim || 0, bagels: s.f.bagels || 0, vids: s.f.vids || 0, friends: friends(s).length, meetups: (s.f.vg ? 1 : 0) + (s.f.h2 ? 1 : 0) + (s.f.hp ? 1 : 0),
      smp: s.f.smp || "", ribbon: rb[0], ach: s.ach.slice() };
  }

  /* ---------- 13. ACTIONS ---------- */
  function act(s, a) {
    CUES = []; NEWACH = [];
    if (!s || !Array.isArray(a)) return { error: "Bad action." };
    if (s.dead) return { error: "This life is over." };
    const k = a[0];
    let err = "";
    if (k === "age") { if (s.q.length) return { error: "Answer the question first." }; ageUp(s); }
    else if (k === "pick") {
      const q = s.q[0]; if (!q) return { error: "There’s no question to answer." };
      const e = EV[EI[q.id]], o = e && e.o && e.o[a[1]]; if (!o) return { error: "Pick one of the options." };
      if (!optOk(s, q, a[1])) return { error: "You can’t pick that one." };
      s.q.shift();
      const t = o[1](s, q.x); if (t) say(s, (e.e ? e.e + " " : "") + t, { i: e.img0 ? e.img0 + q.x + ".png" : e.img });
    }
    else if (k === "do") err = doAct(s, a[1]);
    else if (k === "rel") err = doRel(s, a[1], a[2]);
    else if (k === "job") err = doJob(s, a[1]);
    else if (k === "quit") err = doQuit(s);
    else if (k === "buy") err = doBuy(s, a[1]);
    else if (k === "sell") err = doSell(s, a[1]);
    else return { error: "Unknown action." };
    if (err) return { error: err };
    if (s.com >= 100) ach(s, "committed");
    flushAch(s);
    return { ok: 1, cues: CUES };
  }
  // some options only make sense sometimes (a server you haven't found, a major you can't afford...)
  function optOk(s, q, k) { return !optWhy(s, q, k); }
  function optWhy(s, q, k) {   // "" = you can pick it, otherwise why not
    if (q.id === "mcpick") { const w = ["mcc", "beagle", "stum", "pvp", "sky", "harpy"][k]; if ((w === "beagle" || w === "stum") && s.age < 10) return "age 10+"; if ((w === "pvp" || w === "harpy") && !s.f.bac) return "join BAC first"; }
    return "";
  }
  function pending(s) {
    const q = s.q[0]; if (!q) return null;
    const e = EV[EI[q.id]];
    return { id: q.id, x: q.x, e: e.e || "❔", img: e.img0 ? e.img0 + q.x + ".png" : e.img || "", c: e.who ? e.who(q.x) : "", t: typeof e.t === "function" ? e.t(s, q.x) : e.t,
      o: e.o.map((o, k) => ({ k, l: typeof o[0] === "function" ? o[0](s, q.x) : o[0], ok: optOk(s, q, k), why: optWhy(s, q, k), c: e.ow ? e.ow(q.x)[k] : "" })) };
  }
  const acts = s => ACT.filter(a => s.age >= a[3] && (a[0] !== "wac" || s.f.wac === 1) && (a[0] !== "ged" || (!s.edu.hs && s.age >= 18))).map(a => ({ id: a[0], e: a[1], n: a[2], d: a[5] + (a[0] === "doctor" && docCost(s) ? ` (${money(docCost(s))})` : a[0] === "meetup" && meetCost(s) ? ` (${money(meetCost(s))})` : ""), ok: a[4](s), why: a[6] }));
  const jobs = s => JOBS.map(j => ({ id: j[0], e: j[1], n: j[2][0], top: j[2][4], age: j[3], pay: j[0] === "stream" ? streamPay(s.fol, 0) : j[4], ok: s.age >= j[3] && j[5](s), need: s.age < j[3] ? "Age " + j[3] + "+" : j[6], cur: !!s.job && s.job.id === j[0] }));
  const shop = s => ITEMS.map(x => ({ id: x[0], e: x[1], n: x[2], p: x[3], age: x[4], k: x[5], d: x[6], img: x[7], own: has(s, x[0]), v: (s.items.find(y => y.id === x[0]) || {}).v || 0, ok: !has(s, x[0]) && s.age >= x[4] && s.money >= x[3] }));
  const people = s => s.rel.map((r, i) => ({ i, k: r.k, n: r.n, c: r.c || "", cl: r.cl, age: r.age, gone: !!r.gone, color: r.c ? C(r.c)[2] : "", acts: r.gone ? [] : (REL_ACT[r.k] || []).map(x => ({ id: x[0], n: x[1] })) })).filter(p => !p.gone || p.k === "mom" || p.k === "dad");

  return {
    VERSION, M, money, CALLERS, ACH, RIBBONS, ITEMS, JOBS, MAJ, ACT,
    newLife, act, pending, acts, jobs, shop, people, summary, worth, title, stage, payOf,
    achName: id => (AI[id] !== undefined ? ACH[AI[id]][1] : id),
    ribbon: id => { const r = RIBBONS.find(x => x[0] === id) || RIBBONS[RIBBONS.length - 1]; return { id: r[0], e: r[1], n: r[2], d: r[3] }; },
    // replay a whole life from its seed and choices (the server does this before a life goes on a leaderboard)
    replay(seed, opts, log) {
      const s = newLife(seed, opts);
      for (let i = 0; i < log.length; i++) { const r = act(s, log[i]); if (r.error) return { error: "Step " + (i + 1) + ": " + r.error, s }; if (s.dead) return { s, used: i + 1 }; }
      return { s, used: log.length };
    },
  };
});
