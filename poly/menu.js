/* ==========================================================================
   poly/menu.js  |  BACopoly: the menu, solo setup, online (login, create, join, lobby), leaderboards, help, settings
   ========================================================================== */
const Screens = (() => {
  const SCR = ["menu", "solo", "online", "lobby", "board", "help", "game"];
  let tok_seat = -1, cur = "", home = null, homeAt = 0, lobby = null, lobbyOn = false, lobbyCtl = null, lbKind = "wins", pwMode = "", providers = null;
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const J = (t, d) => { try { return JSON.parse(t) ?? d; } catch (e) { return d; } };
  function show(name) {
    SCR.forEach(s => { const el = $("scr-" + s); if (el) el.classList.toggle("on", s === name); });
    if (name !== "lobby") lobbyStop();
    cur = name; window.scrollTo(0, 0);
    if (name !== "game") { Theme.set(0); Music.scene(name === "board" ? "board" : name === "help" ? "help" : "menu"); }
  }
  const head = (title, sub, back) => `<header class="top"><a class="logo" href="index.html" title="All BAC games">BAC</a><div><h1>${title}</h1><div class="sub">${sub || ""}</div></div><span class="sp"></span>${back ? `<button data-m="${back}">← Back</button>` : ""}<button data-m="settings" aria-label="Settings">⚙️</button></header>`;

  /* ---------- the online rating: hidden until a few ranked games are played (a meter shows how close you are), and it drains after a long break ---------- */
  const ratingTxt = s => (s.games >= (s.need || 3) ? String(s.rating) : "🔒 " + s.games + "/" + (s.need || 3));
  function ratingHTML(s, short) {
    const need = s.need || 3, pct = Math.min(100, Math.round(s.games / need * 100));
    return (s.games < need ? `<div class="unlock"><div class="small">🔒 Your rating shows on the leaderboard after <b>${need} ranked games</b>. ${s.games ? "So far: " + s.games + "." : "You haven’t played one yet."}</div><div class="rmeter"><i style="width:${pct}%"></i><span>${s.games} of ${need} ranked games</span></div>${short ? "" : '<div class="small muted" style="margin-top:4px">A game is ranked when at least 2 people play and it reaches round 8.</div>'}</div>` : "")
      + (s.drain ? `<p class="small warn-t" style="margin:6px 0 0">💤 Your rating drained by ${s.drain} because you haven’t played a ranked game in ${s.idle} days while lots of other games were played. Play a ranked game to stop it.</p>` : "");
  }

  /* ---------- the main menu ---------- */
  function menu() {
    show("menu");
    const save = J(LS.get("bacopoly-solo"), null), loc = J(LS.get("bacopoly-local"), {}), logged = !!Net.token();
    const turns = home ? home.games.filter(g => g.turn).length : 0, inv = home ? home.invites.length : 0;
    $("scr-menu").innerHTML = `<div class="wrap">${head("BACopoly", "The BAC board game")}
      <div class="hero"><div class="t">BACopoly</div><p>Buy BAC’s best moments and inside jokes. Upgrade them. Bankrupt your friends.</p></div>
      <div class="lvwrap">${PolyProg.menuCard(logged)}</div>
      <div id="pnews" class="pnews" hidden></div>
      <div class="menu">
        ${save && save.st && save.st.ph !== "over" ? `<button class="pri" data-m="continue"><i>▶</i><span>Continue your game<small>Round ${save.st.round}${save.st.set.rounds ? " of " + save.st.set.rounds : ""} · you have ${money(save.st.pl[save.me].cash)} · against ${save.st.pl.length - 1} bot${save.st.pl.length > 2 ? "s" : ""}</small></span></button>` : ""}
        <button class="${save ? "" : "pri"}" data-m="solo"><i>🤖</i><span>Play vs bots<small>You and up to 5 bots. No login needed.</small></span></button>
        <button data-m="online"><i>🌐</i><span>Play online${turns || inv ? ` <span class="badge" style="position:static;display:inline-block">${turns + inv}</span>` : ""}<small>${logged ? (turns ? `It’s your turn in ${turns} game${turns > 1 ? "s" : ""}. ` : "") + (inv ? inv + " invite" + (inv > 1 ? "s" : "") + " waiting." : "With friends, with bots, or both.") : "With friends, with bots, or both. Uses your BAC account."}</small></span></button>
        <button data-pg="open"><i>🎖️</i><span>Levels, achievements and shop<small>${logged ? "Spend coins on dice, rings and titles. See what you’ve unlocked." : "Log in to earn XP and coins from every game."}</small></span></button>
        <button data-m="stamps"><i>📮</i><span>Stamp Book <span class="bs-count" data-bs-count></span><i class="bs-ndot" data-bs-dot hidden style="position:static;width:8px;height:8px"></i><small>Stamps from every BAC game, and the daily golden bagel hunt</small></span></button>
        <button data-m="board"><i>🏆</i><span>Leaderboards<small>Wins, rating, achievements and levels</small></span></button>
        <button data-m="help"><i>❓</i><span>How to play<small>The rules, the house rules and what’s on the board</small></span></button>
        <button data-m="minis"><i>🎮</i><span>Minigames<small>Practice all ${POLY.MINIS.length} BACopoly minigames, and beat your best scores</small></span></button>
        <button data-m="friends"><i>👥</i><span>Friends${home && home.freq ? ` <span class="badge" style="position:static;display:inline-block">${home.freq}</span>` : ""}<small>${logged ? "Your friends and rivals, compare stats, add people. One list for every BAC game." : "Log in to add friends. One list for every BAC game."}</small></span></button>
        <button data-m="news"><i>📰</i><span>What’s new${newsUnread() ? ' <span class="badge" style="position:static;display:inline-block">NEW</span>' : ""}<small>BACopoly’s update notes</small></span></button>
        <button data-m="suggest"><i>💡</i><span>Suggest something<small>Ideas and bug reports. You’ll get an answer here.</small></span></button>
        ${home && home.admin ? `<button data-m="admin"><i>🛠</i><span>Admin${PolySocial.newCount ? ` <span class="badge" style="position:static;display:inline-block">${PolySocial.newCount} new</span>` : ""}<small>Suggestions from both games, and the player list</small></span></button>` : ""}
        <a href="index.html" style="text-decoration:none"><button style="width:100%"><i>🏠</i><span>All BAC games<small>Keep the Call Alive is here too</small></span></button></a>
      </div>
      <div class="stats"><div class="stat"><b>${loc.games || 0}</b><span>games vs bots</span></div><div class="stat"><b>${loc.wins || 0}</b><span>wins vs bots</span></div>${home ? `<div class="stat"><b>${home.stats.wins}</b><span>online wins</span></div><div class="stat"><b>${ratingTxt(home.stats)}</b><span>online rating</span></div>` : ""}</div>
      <p class="small muted" style="text-align:center;margin-top:18px">A fan-made game for the BAC community. BACopoly’s stamps go in the 📮 Stamp Book you share with every BAC game (and a BACemon badge unlocks BACemon dice here). Otherwise nothing you win carries over between the games.</p></div>`;
    if (window.BACStamps) { BACStamps.ticker($("pnews")); BACStamps.refresh(); }
    if (logged && Date.now() - homeAt > 15000) loadHome().then(() => { if (cur === "menu") menu(); });
  }
  async function loadHome() {
    if (!Net.token()) { home = null; return null; }
    const r = await Net.api("/poly/home?v=" + newsTop()); homeAt = Date.now();
    if (r.ok) { home = r.j; PolySocial.setAdmin(!!home.admin); PolyProg.set(home.prof); } else if (r.status === 401) home = null;
    return home;
  }
  setInterval(() => { if ((cur === "menu" || cur === "online") && Net.token() && !document.hidden) loadHome().then(() => { if (cur === "online" && !modalOpen()) online(); else if (cur === "menu" && !$("modal").classList.contains("show")) menu(); }); }, 20000);

  /* ---------- rules form (solo setup and online games) ---------- */
  // the usual rules (a new game's starting point). 2.0 rules: bets on, everything else off (see DEFAULTS in poly/engine.js)
  const BASE = { len: "classic", cash: 1500, deal: 0, auction: 1, bagels: 1, timrek: 1, jackpot: 0, go: "bac", jailRent: 1, firstLap: 0, evenBuild: 1, doubles3: 1, toBank: 0, bidMode: "open", aucMort: 1,
    bets: 1, mini: 0, chaos: 0, chaosEvery: 0, items: 0, speed: 0, ot: 0, shortage: 0, aucAll: 0, underdog: 0, homeBonus: 0, snake: 0, runin: 0, jarSeed: 0, tax: "flat", bail: 50, timLvl: 1, bagelRate: 1 };
  const DEF = { tok: 0, bots: [2, 2, 2], set: Object.assign({}, BASE, { timer: 90, pub: 1 }) };
  // rules remembered from before games had no round limit by default: the old default length (40 rounds) becomes the new one, once
  function upgradeCfg(c) { if (c && c.set && !c.r2) { if (c.set.len === "std") c.set.len = "classic"; c.r2 = 1; } return c; }
  // ready-made ways to play. Picking one sets every rule below it; changing any rule afterwards makes it "Custom".
  const PRESETS = [
    { k: "quick", n: "⚡ Quick", d: "20 rounds, and everyone starts with 2 properties. The short one.", set: { ...BASE, len: "quick", deal: 2 } },
    { k: "std", n: "🎲 Standard", d: "No round limit: play until one player is left. Bagels, Timrek and bets included. The usual game.", set: { ...BASE } },
    { k: "r40", n: "⏱️ 40 rounds", d: "40 rounds, then the richest player wins.", set: { ...BASE, len: "std" } },
    { k: "long", n: "🌙 Long", d: "80 rounds for a proper evening.", set: { ...BASE, len: "long" } },
    { k: "classic", n: "🎩 Classic", d: "Real board game rules: no round limit, ₵200 for passing Welcome In!, no bagels, Timrek or bets. Plays until one is left (it can take hours).", set: { ...BASE, bagels: 0, timrek: 0, go: "classic", bets: 0 } },
    { k: "party", n: "🎉 Party", d: "Mario Party style: a minigame every 5 rounds, mystery boxes full of items, bets and PVPHQ run-ins. No round limit.", set: { ...BASE, mini: 5, items: 1, runin: 1 } },
    { k: "chill", n: "🎈 Chill party", d: "Party, but calmer: a minigame every 10 rounds, a chaos event every 5, mystery boxes full of items, and bets. No round limit.", set: { ...BASE, mini: 10, chaos: 1, chaosEvery: 5, items: 1 } },
    { k: "chaos", n: "🌀 BAC chaos", d: "40 rounds of pure chaos: a chaos event every round, items, minigames, the BAC die, run-ins, a stuffed BAC jar, ₵2,000 each and a property to start. Lots of bagels, and a terrible Timrek.", set: { ...BASE, len: "std", cash: 2000, deal: 1, jackpot: 1, jarSeed: 250, go: "double", evenBuild: 0, chaos: 2, items: 1, mini: 5, speed: 1, runin: 1, underdog: 1, snake: 1, bagelRate: 2, timLvl: 2 } },
  ];
  const presetOf = set => (PRESETS.find(p => Object.keys(p.set).every(k => String(p.set[k]) === String(set[k]))) || {}).k || "";
  const RULE_KEYS = Object.keys(BASE).filter(k => !["len", "cash", "deal"].includes(k));
  let form = null;
  function rulesHTML(set, online) {
    const seg = (k, opts) => `<span class="seg">${opts.map(([v, n]) => `<button data-f="${k}" data-v="${v}" class="${String(set[k]) === String(v) ? "on" : ""}">${n}</button>`).join("")}</span>`;
    const chk = (k, n, sub, extra) => `<div class="opt${set[k] ? " lit" : ""}"><label for="f-${k}">${n}<small>${sub}</small>${extra || ""}</label><input type="checkbox" id="f-${k}" data-fc="${k}" ${set[k] ? "checked" : ""}></div>`;
    const changed = RULE_KEYS.some(k => String(set[k]) !== String(BASE[k])), pk = presetOf(set), pp = PRESETS.find(p => p.k === pk);
    const houseOn = ["shortage", "aucAll", "underdog", "homeBonus", "snake", "firstLap", "toBank", "jackpot"].filter(k => set[k]).length + (set.evenBuild === 0) + (set.doubles3 === 0) + (set.jailRent === 0) + (set.ot ? 1 : 0) + (set.tax === "pct") + (set.bail !== 50) + (set.aucMort ? 0 : 1) + (set.auction ? 0 : 1);
    const fun = ["bets", "items", "speed", "runin"].filter(k => set[k]).length + (set.mini ? 1 : 0) + (set.chaos ? 1 : 0);
    return `<div class="ghead" style="margin-top:0">Ways to play</div>
      <div class="presets">${PRESETS.map(p => `<button data-preset="${p.k}" class="${pk === p.k ? "on" : ""}">${p.n}</button>`).join("")}<span class="pcust ${pk ? "" : "on"}">✏️ Custom</span></div>
      <p class="small muted" style="margin:4px 0 6px">${pp ? esc(pp.d) : "Your own mix of the rules below."}</p>
      <div class="ghead">The game</div>
      <div class="opt"><label>Game length<small>${{ quick: "20 rounds, then the richest player wins. The short one.", std: "40 rounds, then the richest player wins.", long: "80 rounds, then the richest player wins. A proper evening.", classic: "No round limit: until everyone else is bankrupt, like the real board game. Can take hours." }[set.len]}</small></label>${seg("len", [["quick", "20"], ["std", "40"], ["long", "80"], ["classic", "∞"]])}</div>
      <div class="opt"><label>Welcome In! pays<small>${{ bac: "₵100 for passing it, ₵200 for landing right on it.", classic: "₵200 every time you pass or land on it, like the board game.", double: "₵200 for passing it, ₵400 for landing right on it." }[set.go] || ""}</small></label>${seg("go", [["bac", "100 / 200"], ["classic", "200"], ["double", "200 / 400"]])}</div>
      <div class="opt"><label>Starting commitment</label>${seg("cash", [[1000, "₵1,000"], [1500, "₵1,500"], [2000, "₵2,000"], [2500, "₵2,500"]])}</div>
      <div class="opt"><label>Quick start<small>Deal everyone some random properties at the start</small></label>${seg("deal", [[0, "Off"], [1, "1"], [2, "2"], [3, "3"]])}</div>
      ${online ? `<div class="opt"><label>Time per move<small>When it runs out, the game makes the move for you</small></label>${seg("timer", [[45, "45 s"], [90, "90 s"], [150, "2½ m"], [300, "5 m"]])}</div>` : ""}
      ${online ? chk("pub", "🌐 Public game", "Anyone can find it in 🔎 Browse: join the lobby, watch the game, and take over a seat a bot is playing. Off: only people with the code or an invite") : ""}
      <div class="ghead">🎉 The fun stuff ${fun ? `<span class="rcount">${fun} on</span>` : ""}</div>
      ${chk("bets", "⚔️ Bets", "Instead of a trade, put something up against someone else’s: a 🪙 coin flip, 🎲 high roll, ✊ rock paper scissors, ⚡ quick draw or 🎮 minigame decides who takes it all. Bots bet too")}
      ${(() => {   // how often: from rarely to every round (the buttons go under the words, so they fit on a phone)
        const sub = (k, cur, opts) => `<span class="seg sub">${opts.map(([v, n]) => `<button data-f="${k}" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${n}</button>`).join("")}</span>`;
        const cv = set.chaos === 2 ? "r" : set.chaos ? (set.chaosEvery ? String(set.chaosEvery) : "s") : "0";
        const evs = "Rent Frenzy, Reverse Call, Bagel Rain, Robin Hood and " + (POLY.CHAOS_IDS.length - 4) + " more";
        return `<div class="opt${set.mini ? " lit" : ""}"><label>🎮 Minigames<small>${set.mini ? `Every ${set.mini} rounds everyone plays the same quick minigame (there are ${POLY.MINIS.length}). 1st wins ₵100, 2nd ₵50, 3rd ₵20${set.items ? ", and the winner gets an item" : ""}.` : `Mario Party style: everyone plays the same quick minigame between rounds, for a little ₵. Pick how often.`}</small>${sub("mini", set.mini, [[0, "Off"], [15, "Every 15"], [10, "10"], [8, "8"], [5, "5"], [3, "3"]])}</label></div>
      <div class="opt${set.chaos ? " lit" : ""}"><label>🌀 Chaos events<small>${cv === "r" ? "Every round opens with a chaos event: " + evs + "." : cv === "s" ? "About 2 rounds in 5 open with a chaos event: " + evs + "." : set.chaos ? `A chaos event every ${set.chaosEvery} rounds: ${evs}.` : "A chaos spinner at the start of rounds: things like Rent Frenzy, Reverse Call, Bagel Rain and Robin Hood. Pick how often."}</small>${sub("chaosmode", cv, [["0", "Off"], ["10", "Every 10"], ["5", "5"], ["3", "3"], ["2", "2"], ["r", "Every round"]].concat(cv === "s" ? [["s", "Sometimes"]] : []))}</label></div>`;
      })()}
      ${chk("items", "🎁 Items and mystery boxes", `Mystery boxes turn up on the board: land on one for an item (${POLY.ITEM_IDS.length} kinds: Triple Dice, an Ironman Suit that blocks a rent, Lag Switch, Server Swap…). Hold 3, use one a turn before you roll`)}
      ${chk("speed", "🎲 The BAC die", "After your first lap you roll a third die: 1 to 3 more spaces, 📞 Mortimer calls you on to the next property nobody owns, or 🚂 Harpy Express lets you ride one die or both. Triples: go anywhere. Games go faster")}
      ${chk("runin", "🤺 PVPHQ run-ins", "Land on a square someone is standing on and you both roll one die. The lower roll pays the higher ₵50")}
      <div class="ghead">BAC extras</div>
      ${chk("timrek", "Timrek the Terrible " + TIMF, "He takes the host chair on someone’s property. Land on him to fight him off", set.timrek ? `<span class="seg sub">${[[0, "😌 Chill"], [1, "Normal"], [2, "😈 Terrible"]].map(([v, n]) => `<button data-f="timLvl" data-v="${v}" class="${+set.timLvl === v ? "on" : ""}">${n}</button>`).join("")}</span>` : "")}
      ${chk("bagels", "Bagels 🥯", "Golden bagels turn up on the board. So do Timrek’s counterfeit ones, and the odd winter bagel…", set.bagels ? `<span class="seg sub">${[[0, "A few"], [1, "Normal"], [2, "Lots"]].map(([v, n]) => `<button data-f="bagelRate" data-v="${v}" class="${+set.bagelRate === v ? "on" : ""}">${n}</button>`).join("")}</span>` : "")}
      <details class="rsec"${houseOn ? " open" : ""}><summary>House rules ${houseOn ? `<span class="rcount">${houseOn} changed</span>` : '<span class="muted small">the usual</span>'}</summary>
      <div class="opt"><label>Auctions<small>${!set.auction ? "If someone doesn’t buy a property, it just stays unsold." : set.bidMode === "sealed" ? "If someone doesn’t buy a property, everyone bids on it once, in secret. The highest bid wins." : "If someone doesn’t buy a property, the bidding goes around the table: raise or drop out. The last bidder standing wins."}</small></label><span class="seg">${[["open", "Open"], ["sealed", "Sealed bids"], ["off", "Off"]].map(([v, n]) => `<button data-f="aucmode" data-v="${v}" class="${(!set.auction ? "off" : set.bidMode === "sealed" ? "sealed" : "open") === v ? "on" : ""}">${n}</button>`).join("")}</span></div>
      ${chk("aucMort", "Mortgage to buy or bid", "Land on a property you can’t afford (or it’s your turn to bid in an auction)? Sell upgrades and mortgage properties to raise the money right there. Off: you need the cash in hand")}
      ${set.auction ? chk("aucAll", "🔨 Auction everything", "Nothing sells at its price: every property you land on goes straight to auction, and you bid first") : ""}
      ${chk("jackpot", "BAC jar", "Taxes, card fines and WAC bail go into a jar on Back And Committed. Land there to take it all", set.jackpot ? `<span class="seg sub">${[[0, "Starts empty"], [250, "+₵250"], [500, "+₵500"]].map(([v, n]) => `<button data-f="jarSeed" data-v="${v}" class="${+set.jarSeed === v ? "on" : ""}">${n}</button>`).join("")}</span><small>${set.jarSeed ? "The bank puts " + money(set.jarSeed) + " in at the start, and again every time someone empties it." : ""}</small>` : "")}
      ${chk("jailRent", "Collect rent in WAC", "Players stuck in We Are Committed still collect rent. Off: their properties pay nothing until they’re out")}
      <div class="opt"><label>WAC bail<small>What it costs to leave We Are Committed</small></label>${seg("bail", [[25, "₵25"], [50, "₵50"], [100, "₵100"]])}</div>
      ${chk("firstLap", "First lap", "Nobody can buy anything until they’ve gone round once and passed Welcome In!")}
      ${chk("evenBuild", "Upgrade evenly", "Upgrade (and sell upgrades on) a set evenly, like the classic rules. Off: any order you like")}
      ${chk("shortage", "🏗️ Housing shortage", "The bank only has 32 upgrades and 12 crowns. When they run out, nobody can build until someone sells")}
      ${chk("doubles3", "Three doubles = WAC", "Rolling doubles three times in a row drops your call. Off: keep rolling")}
      ${chk("toBank", "Bankruptcy goes to the bank", "When someone goes bankrupt, their properties go back on the market for anyone to buy instead of to whoever they owed (who still gets their cash)")}
      ${chk("underdog", "📉 Comeback bonus", "Whoever is in last place collects double from Welcome In!")}
      ${chk("homeBonus", "🏠 Welcome home", "Land on a property you own and collect ₵50")}
      ${chk("snake", "🐍 Snake eyes", "Roll double 1s and collect ₵300")}
      <div class="opt"><label>Taxes<small>${set.tax === "pct" ? "Utensils Minus takes 10% of what you’re worth, Do Not Use If Glowing 5%. The rich pay more." : "Utensils Minus costs ₵200 and Do Not Use If Glowing ₵100."}</small></label>${seg("tax", [["flat", "Flat"], ["pct", "% of worth"]])}</div>
      <div class="opt${set.ot ? " lit" : ""}"><label>⏰ Overtime<small>${set.ot ? `From round ${set.ot}, all rent is ×1.5, and goes up again every 10 rounds (up to ×4). Endless games end.` : "Rent climbs late in the game, so a game with no round limit can’t go on forever."}</small></label>${seg("ot", [[0, "Off"], [30, "Round 30"], [50, "50"], [80, "80"]])}</div>
      </details>
      ${changed ? '<div class="row end" style="margin-top:6px"><button class="sm ghost" data-m="rulesdef">↩ Back to the usual rules</button></div>' : ""}`;
  }
  function tokHTML(sel, taken) { return `<div class="tokgrid">${CAL.map((c, i) => `<button data-tok="${i}" class="${i === sel ? "on" : ""}" ${taken && taken.includes(i) ? "disabled" : ""} title="${esc(c[0])}">${av(i, "md")}<span>${esc(short(c[0]))}</span></button>`).join("")}</div>`; }
  function solo() {
    show("solo");
    form = upgradeCfg(J(LS.get("bacopoly-solo-cfg"), null)) || JSON.parse(JSON.stringify(DEF));
    form.set = Object.assign({}, DEF.set, form.set || {});
    drawSolo();
  }
  function drawSolo() {
    $("scr-solo").innerHTML = `<div class="wrap">${head("Play vs bots", "Set up your game", "menu")}<div class="grid2">
      <div class="card"><h2 style="font-size:18px;margin-bottom:8px">Play as</h2>${tokHTML(form.tok)}</div>
      <div class="col"><div class="card"><h2 style="font-size:18px;margin-bottom:8px">Bots</h2>
        <div class="opt"><label>How many</label><span class="seg">${[1, 2, 3, 4, 5].map(n => `<button data-nb="${n}" class="${form.bots.length === n ? "on" : ""}">${n}</button>`).join("")}</span></div>
        ${form.bots.map((l, i) => `<div class="opt"><label>Bot ${i + 1}</label><span class="seg">${[1, 2, 3].map(v => `<button data-bl="${i}" data-v="${v}" class="${l === v ? "on" : ""}">${["", "Lurker", "Regular", "Committed"][v]}</button>`).join("")}</span></div>`).join("")}
        <p class="small muted" style="margin:6px 0 0">Lurkers are easy. Regulars play properly and trade. Committed bots drive a hard bargain.</p></div>
      <div class="card">${rulesHTML(form.set, false)}</div>
      <button class="pri big" data-m="solostart">🎲 Start the game</button></div></div></div>`;
  }
  function soloStart(cfg) {
    cfg = cfg || form; LS.set("bacopoly-solo-cfg", JSON.stringify(cfg));
    const taken = [cfg.tok], pool = CAL.map((c, i) => i).filter(i => i !== cfg.tok);
    const seats = [{ n: home && home.me ? home.me.name : "You", tok: cfg.tok, bot: 0 }];
    cfg.bots.forEach(l => { const k = Math.floor(Math.random() * pool.length), t = pool.splice(k, 1)[0]; taken.push(t); seats.push({ n: CAL[t][0], tok: t, bot: l }); });
    const state = POLY.init(seats, cfg.set);
    Game.start({ mode: "solo", state, me: 0, cfg, replay: true });
    PolyProg.soloStart(cfg.set, cfg.bots.length).then(sid => { if (sid && Game.mode === "solo") Game.sid = sid; });   // logged in: the server notes the game, so it can earn XP once when it ends
  }

  /* ---------- 🔎 Browse public games ---------- */
  let browse = null, browseAt = 0;
  async function loadBrowse() { const r = await Net.api("/poly/browse"); browseAt = Date.now(); browse = r.ok ? r.j : browse; return browse; }
  function browseHTML() {
    if (!browse) return '<p class="muted small"><span class="spin"></span> Looking for games…</p>';
    const names = g => g.seats.map(x => esc(x.n) + (x.b ? " 🤖" : x.away ? " 💤" : "")).join(", "), bots = g => g.seats.filter(x => x.b || x.left || x.away).length;
    const lob = browse.lobbies.map(g => `<div class="li"><div class="grow"><b>🛋️ ${esc(g.host)}’s lobby · ${esc(g.code)}</b><small>${g.seats.length}/6 · ${names(g)}${g.set && g.set.len ? " · " + ({ quick: "20 rounds", std: "40 rounds", long: "80 rounds", classic: "until one is left" }[g.set.len] || "") : ""}</small></div><button class="sm ${g.you ? "" : "ok"}" data-m="${g.you ? "open" : "bjoin"}" data-id="${g.id}">${g.you ? "Open" : "Join"}</button></div>`).join("");
    const live = browse.live.map(g => `<div class="li"><div class="grow"><b>🎲 ${names(g)}</b><small>round ${Math.min(g.round, g.rounds || 999)}${g.rounds ? " of " + g.rounds : ""}${g.open ? ' · <b class="ok-t">🪑 a seat just opened</b>' : bots(g) && !g.you ? ` · 🪑 ${bots(g)} bot seat${bots(g) > 1 ? "s" : ""} you could take` : ""}</small></div><button class="sm ${g.you ? "pri" : ""}" data-m="${g.you ? "open" : "watch"}" data-id="${g.id}">${g.you ? "Open" : "👀 Watch"}</button></div>`).join("");
    return `<div class="ghead">Open lobbies</div>${lob || '<p class="muted small" style="margin:4px 0">None right now. Make one!</p>'}<div class="ghead">Playing now</div>${live || '<p class="muted small" style="margin:4px 0">No public games going.</p>'}`;
  }

  /* ---------- online ---------- */
  async function online() {
    show("online");
    const el = $("scr-online");
    if (!Net.token()) {
      if (!providers) providers = await Net.providers();
      el.innerHTML = `<div class="wrap">${head("Play online", "Uses the same account as Keep the Call Alive", "menu")}<div class="card" style="max-width:520px;margin:0 auto">
        <h2 style="font-size:19px">Log in to play online</h2><p class="muted">One BAC account works in every BAC game. If you’re already logged in to Keep the Call Alive on this device, you’re logged in here too.</p>
        <div class="col">${providers.discord !== false ? '<button class="pri big" data-m="login" data-p="discord">Log in with Discord</button>' : ""}${providers.google ? '<button class="big" data-m="login" data-p="google">Log in with Google</button>' : ""}
        <button data-m="pw" data-v="login">Log in with a username and password</button></div>
        ${pwMode ? `<div class="col" style="margin-top:10px"><input id="pwu" placeholder="Username" autocomplete="username"><input id="pwp" type="password" placeholder="Password" autocomplete="${pwMode === "register" ? "new-password" : "current-password"}"><div class="row"><button class="pri" data-m="pwgo">${pwMode === "register" ? "Create account" : "Log in"}</button><button class="ghost sm" data-m="pw" data-v="${pwMode === "register" ? "login" : "register"}">${pwMode === "register" ? "I already have one" : "Make a new account instead"}</button></div><div class="small bad-t" id="pwmsg"></div></div>` : ""}
        <p class="small muted" style="margin-top:12px">Playing against bots never needs an account.</p></div></div>`;
      return;
    }
    if (!home) await loadHome();
    if (!home) { el.innerHTML = `<div class="wrap">${head("Play online", "", "menu")}<div class="card"><p>Can’t reach the BAC server right now. Try again in a minute.</p><button data-m="online">Try again</button></div></div>`; return; }
    if (Date.now() - browseAt > 15000) loadBrowse().then(() => { const b = $("brw"); if (b && cur === "online") b.innerHTML = browseHTML(); });
    const s = home.stats, act = home.games.filter(g => g.status !== "done"), done = home.games.filter(g => g.status === "done");
    const gRow = g => `<div class="li"><div class="grow"><b>${g.status === "lobby" ? "🛋️ Lobby" : g.status === "live" ? (g.turn ? "🎲 Your turn!" : "⏳ Playing") : g.win === g.you ? "🏆 You won" : "Finished"} · ${esc(g.code)}</b><small>${g.seats.map(x => esc(x.n) + (x.b ? " 🤖" : "")).join(", ")}${g.status === "live" ? " · round " + Math.min(g.round, g.rounds || 999) + (g.rounds ? "/" + g.rounds : "") : ""}</small></div><button class="sm ${g.turn ? "pri" : ""}" data-m="open" data-id="${g.id}">${g.status === "done" ? "View" : "Open"}</button>${g.status === "done" ? `<button class="sm ghost" data-m="hide" data-id="${g.id}">✕</button>` : ""}</div>`;
    el.innerHTML = `<div class="wrap">${head("Play online", "Logged in as " + esc(home.me.name), "menu")}<div class="grid2">
      <div class="col"><div class="card"><h2 style="font-size:18px;margin-bottom:8px">New game</h2><p class="small muted" style="margin-top:0">Make a lobby, add bots if you like, and share the code (or invite friends from your BAC friends list).</p><button class="pri big" data-m="create" style="width:100%">➕ Create a game</button>
        <div class="row" style="margin-top:10px"><input id="jcode" placeholder="CODE" maxlength="5" style="text-transform:uppercase;letter-spacing:3px;width:120px;font-family:var(--cs);font-size:18px"><button data-m="join">Join with a code</button></div></div>
        <div class="card"><div class="row"><h2 style="font-size:18px;flex:1">🔎 Browse games</h2><button class="sm ghost" data-m="browse" title="Refresh">↻</button></div><p class="small muted" style="margin:2px 0 4px">Public games anyone can join or watch. Watching, you can take over any seat a bot is playing.</p><div id="brw">${browseHTML()}</div></div>
        ${home.invites.length ? `<div class="card"><h2 style="font-size:18px;margin-bottom:8px">Invites</h2><div class="list">${home.invites.map(v => `<div class="li"><div class="grow"><b>${esc(v.from)} invited you</b><small>Lobby ${esc(v.code)} · ${v.seats} seated</small></div><button class="sm ok" data-m="accinv" data-id="${v.id}">Join</button><button class="sm ghost" data-m="decinv" data-id="${v.id}">✕</button></div>`).join("")}</div></div>` : ""}
        <div class="card"><h2 style="font-size:18px;margin-bottom:8px">Your online stats</h2><div class="stats" style="justify-content:flex-start;margin:0"><div class="stat"><b>${s.games}</b><span>games</span></div><div class="stat"><b>${s.wins}</b><span>wins</span></div><div class="stat"><b>${ratingTxt(s)}</b><span>rating</span></div><div class="stat"><b>${money(s.best)}</b><span>richest finish</span></div></div>${ratingHTML(s)}<p class="small muted" style="margin-bottom:0">Games count when at least 2 people play and the game reaches round 8. Leaving a game counts as a loss.</p></div></div>
      <div class="card"><h2 style="font-size:18px;margin-bottom:8px">Your games</h2><div class="list">${act.length ? act.map(gRow).join("") : '<p class="muted small">No games going. Create one or join with a code.</p>'}${done.length ? '<div class="ghead">Finished recently</div>' + done.map(gRow).join("") : ""}</div>
        <p class="small muted">Games keep going while you’re away: when your time for a move runs out, the game makes a safe move for you. You can close the page and come back.</p><button class="ghost sm" data-m="logout">Log out on this device</button></div></div></div>`;
  }
  function createForm() {
    form = upgradeCfg(J(LS.get("bacopoly-online-cfg"), null)) || { bots: [], set: Object.assign({}, DEF.set) };
    form.set = Object.assign({}, DEF.set, form.set || {}); form.bots = form.bots || [];
    drawCreate();
  }
  function drawCreate() {
    modal(`<h2>➕ New online game</h2><div class="opt"><label>Bots to start with<small>You can add or remove them in the lobby too</small></label><span class="seg">${[0, 1, 2, 3, 4, 5].map(n => `<button data-nb="${n}" class="${form.bots.length === n ? "on" : ""}">${n}</button>`).join("")}</span></div>${rulesHTML(form.set, true)}<div class="row end" style="margin-top:10px"><button data-x="1">Cancel</button><button class="pri" data-m="createGo">Create lobby</button></div>`, { wide: true, kind: "create" });
  }

  /* ---------- the lobby ---------- */
  function openGame(g) {
    if (g.status === "lobby") { lobby = g; show("lobby"); drawLobby(); lobbyPoll(); return; }
    if (g.state) Game.start({ mode: "online", state: g.state, me: g.you, game: g, replay: g.state.evn < 8 });
  }
  function drawLobby() {
    const g = lobby; if (!g) return;
    const host = g.host, url = location.origin + location.pathname.replace(/[^/]*$/, "") + "bacopoly.html?join=" + g.code;
    const set = g.set, rules = rulesList(set, true).join(" · ");
    $("scr-lobby").innerHTML = `<div class="wrap">${head("Lobby", "Waiting for players", "")}<div class="grid2">
      <div class="col"><div class="card" style="text-align:center"><div class="small muted">Game code</div><div class="code">${esc(g.code)}</div><div class="row" style="justify-content:center;margin-top:8px"><button class="sm" data-m="copy" data-v="${esc(url)}">📋 Copy invite link</button><button class="sm" data-m="invite">👥 Invite friends</button></div><p class="small muted" style="margin-bottom:0">Friends can type the code in Play online, or open the link.</p></div>
        <div class="card"><div class="row"><h2 style="font-size:18px;flex:1">Rules</h2>${host ? '<button class="sm" data-m="rules">Change</button>' : ""}</div><p class="small muted" style="margin:6px 0 0">${esc(rules)}</p>
          <p class="small" style="margin:8px 0 0">${set.pub === 1 ? "🌐 <b>Public:</b> anyone can find this game in 🔎 Browse, join, and watch it once it starts." : "🔒 <b>Private:</b> only people with the code or an invite can join."}${host ? " Change it in Rules." : ""}</p></div></div>
      <div class="card"><h2 style="font-size:18px;margin-bottom:8px">Players (${g.seats.length}/6)</h2><div class="list">${g.seats.map((x, i) => `<div class="li${x.id && !x.me ? " tap" : ""}" ${x.id && !x.me ? `data-m="who" data-id="${esc(x.id)}"` : ""}>${av(x.tok, "md")}<div class="grow"><b>${esc(x.n)}${x.me ? " (you)" : ""}${i === g.hostSeat ? " 👑" : ""}</b><small>${x.b ? "🤖 " + BOTLV[x.b] : "playing as " + esc(CAL[x.tok][0])}</small></div>
        ${x.me ? '<button class="sm" data-m="mytok">Change caller</button>' : ""}${host && x.b ? `<select data-lvl="${i}">${[1, 2, 3].map(v => `<option value="${v}" ${x.b === v ? "selected" : ""}>${BOTLV[v]}</option>`).join("")}</select><button class="sm" data-m="bottok" data-i="${i}">🎭</button>` : ""}${host && !x.me ? `<button class="sm ghost" data-m="unseat" data-i="${i}" title="Remove">✕</button>` : ""}</div>`).join("")}</div>
        <div class="row" style="margin-top:10px">${host && g.seats.length < 6 ? '<button data-m="addbot">🤖 Add a bot</button>' : ""}<span class="sp" style="flex:1"></span><button class="bad sm" data-m="lobbyleave">${host ? "Cancel the game" : "Leave"}</button></div>
        ${host ? `<button class="pri big" data-m="start" style="width:100%;margin-top:12px" ${g.seats.length < 2 ? "disabled" : ""}>🎲 Start the game</button>` : '<p class="muted small" style="text-align:center;margin-top:12px"><span class="spin"></span> Waiting for the host to start…</p>'}</div></div></div>`;
  }
  async function lobbyPoll() {
    if (lobbyOn) return; lobbyOn = true;
    while (lobbyOn && lobby && cur === "lobby") {
      if (document.hidden) { await new Promise(r => setTimeout(r, 1500)); continue; }
      lobbyCtl = new AbortController();
      const r = await Net.api(`/poly/wait?id=${lobby.id}&rev=${lobby.rev}&crev=${lobby.crev}&t=14`, undefined, { signal: lobbyCtl.signal });
      if (!lobbyOn || cur !== "lobby") break;
      if (r.ok && r.j.game) gotLobby(r.j.game);
      else if (r.status === 403 || r.status === 404) { toast("You’re no longer in that lobby."); lobbyOn = false; home = null; online(); break; }
      else if (!r.ok && r.j.error !== "aborted") await new Promise(res => setTimeout(res, 3000));
    }
    lobbyOn = false;
  }
  function lobbyStop() { lobbyOn = false; if (lobbyCtl) try { lobbyCtl.abort(); } catch (e) {} }
  function gotLobby(g) {
    if (g.status === "gone") { toast("The host cancelled that game."); lobby = null; home = null; online(); return; }
    if (g.you < 0 && !g.seats.some(x => x.me)) { toast("You were removed from that lobby."); lobby = null; home = null; online(); return; }
    lobby = g;
    if (g.status === "live") { lobbyStop(); Sfx.play("turn"); openGame(g); return; }
    if (!$("modal").classList.contains("show") || cur !== "lobby") drawLobby(); else drawLobby();
  }
  async function lobbyOp(op, extra) {
    const r = await Net.api("/poly/lobby", Object.assign({ id: lobby.id, op }, extra || {}));
    if (op === "leave" && r.ok) { lobby = null; home = null; online(); return r; }
    if (r.j.game) gotLobby(r.j.game);
    if (!r.ok) toast(esc(r.j.error || "That didn’t work."));
    return r;
  }

  /* ---------- leaderboards ---------- */
  async function board() {
    show("board");
    const el = $("scr-board");
    const K = { wins: ["Wins", r => r.wins + " win" + (r.wins === 1 ? "" : "s"), r => r.games + " games"], rating: ["Rating", r => r.rating, r => r.games + " games · " + r.wins + " wins"], rich: ["Richest finish", r => money(r.best), r => r.wins + " wins"], rent: ["Biggest rent", r => money(r.rent), r => "in one go"],
      ach: ["Achievements", r => "🏅 " + r.nach, r => "Level " + r.level + (r.title ? " · " + r.title : "")], lvl: ["Level", r => "Lv " + r.level, r => r.xp.toLocaleString("en-US") + " XP · " + r.nach + " achievements" + (r.title ? " · " + r.title : "")] };
    el.innerHTML = `<div class="wrap">${head("Leaderboards", "Wins, rating, richest and rent: online games with at least 2 people that reach round 8. Achievements and levels: every game. Tap a player to see their page.", "menu")}<div class="card" style="max-width:640px;margin:0 auto"><nav class="tabs lbtab">${Object.keys(K).map(k => `<button data-m="lbk" data-v="${k}" class="${k === lbKind ? "on" : ""}">${K[k][0]}</button>`).join("")}</nav><div id="lbl"><span class="spin"></span></div></div></div>`;
    if (lbKind === "rating" && Net.token() && !home) await loadHome();
    const r = await Net.api("/poly/board?kind=" + lbKind);
    if (cur !== "board") return;
    const rows = r.ok ? r.j.rows : null, k = K[lbKind];
    const need = (r.ok && r.j.need) || 3, mine = home && home.stats;
    const note = lbKind !== "rating" ? "" : `<p class="small muted" style="margin:0 0 8px">Everyone starts at 1000. Ratings show here after ${need} ranked games (online, at least 2 people, round 8 or later). After a long break (a month without a ranked game while lots of others are played) a rating slowly drains back toward 1000.</p>${mine ? ratingHTML(mine, true) : ""}`;
    $("lbl").innerHTML = note + (!rows ? '<p class="muted">Can’t load the leaderboard right now.</p>' : !rows.length ? '<p class="muted">Nobody yet! Play an online game with a friend to be first.</p>' :
      `<div class="list">${rows.map((x, i) => `<div class="li tap" data-m="who" data-id="${esc(x.id)}"><b style="width:26px">${i + 1}</b><span class="av md" style="background:#444">${x.avatar ? `<img src="${esc(x.avatar)}" alt="" onerror="this.remove()">` : esc((x.name || "?")[0])}</span><div class="grow"><b>${esc(x.name)}</b><small>${esc(k[2](x))}${x.drain ? " · 💤 −" + x.drain + " from a long break" : ""}</small></div><b>${esc(k[1](x))}</b></div>`).join("")}</div>`);
  }

  /* ---------- help ---------- */
  /* ---------- 🎮 practice the minigames ---------- */
  function minis() {
    const best = J(LS.get("bacopoly-mini-best"), {});
    modal(`<h2>🎮 Minigames</h2><p class="small muted">The minigames from the 🎮 Minigames rule, the 🎉 Party way to play and ⚔️ bets. Practice any of them here. Your best scores stay on this device.</p>
      <div class="minig">${POLY.MINIS.map((m, i) => `<button data-m="miniplay" data-gi="${i}"><span class="mgi">${m.e}</span><b>${esc(m.n)}</b><small>${best[m.id] !== undefined ? "Best: " + best[m.id] : "Not played yet"}</small></button>`).join("")}</div>
      <div class="row end" style="margin-top:10px"><button class="pri" data-x="1">Done</button></div>`, { wide: true, kind: "minis" });
  }
  async function miniPractice(g) {
    closeModal(); const m = POLY.MINIS[g]; if (!m) return;
    const tok = J(LS.get("bacopoly-solo-cfg"), {}).tok || 0;
    const score = await Mini.play(g, Math.floor(Math.random() * 2e9), { toks: [tok, 0, 2, 5].filter((t, k, a) => a.indexOf(t) === k), sub: "Practice", practice: true });
    Mini.close();
    const best = J(LS.get("bacopoly-mini-best"), {}), old = best[m.id];
    if (old === undefined || score > old) { best[m.id] = score; LS.set("bacopoly-mini-best", JSON.stringify(best)); if (old !== undefined && score > 0) toast(`🏆 New best in ${esc(m.n)}: ${score}!`); }
    minis();
  }
  function help(inGame) {
    const sets = GROUPS.map((g, i) => `<div class="hset"><div class="hsh" style="--gc:${g.col}"><b>${esc(g.title)}</b> <span class="muted small">${esc(g.name.toLowerCase())} · ₵${SQ[POLY.GSQ[i][0]].price}–${SQ[POLY.GSQ[i][POLY.GSQ[i].length - 1]].price}</span></div>${POLY.GSQ[i].map(x => `<div class="hp">${pic(SQ[x], "md")}<div><b>${esc(SQ[x].n)}</b><small>${esc(SQ[x].d)}</small></div></div>`).join("")}</div>`).join("");
    const html = `<div class="help">
      <h3>The idea</h3><p>Everyone starts with the same commitment (₵). Roll the dice, go around the board, and buy the properties you land on: BAC’s places, moments and inside jokes. When someone lands on yours, they pay you rent. Last one standing wins, or the richest player when the rounds run out.</p>
      <h3>Your turn</h3><p><b>Hold</b> the 🎲 Roll button to shake the dice and let go to throw them (on a phone you can also shake the phone). Then <b>tap the board</b> to walk your piece, one square per tap, or hold to keep walking (you can turn that off in ⚙️). Wherever you land opens up big: buy it, auction it, or pay up. Upgrade your sets with 🏗️ Upgrade, then press <b>End turn</b>. ⛶ Big board (in ☰) makes the board as large as your screen.</p>
      <h3>Welcome In!</h3><p>Pass Welcome In! and you collect ₵100. Land right on it and you collect ₵200. (The <b>Classic</b> rules pay ₵200 either way.)</p>
      <h3>Properties and sets</h3><p>There are 22 properties in 8 color sets, and every one is a piece of BAC history: tap any square to read its story. Own a whole set and its rent doubles, and you can <b>upgrade</b> it with 🏗️ Upgrade. Every property has its own five named upgrades: four houses <i class="hdemo"><i class="h"></i><i class="h"></i><i class="h"></i><i class="h"></i></i> and then a crown <i class="hdemo"><i class="crown"></i></i> when it’s maxed out. Rent climbs fast with each one. On the board, a colored border and a little face show who owns each square; squares without one are still for sale.</p>
      <h3>BAC videos and the SMPs</h3><div class="hthumbs">${POLY.RR.map(x => thumb(SQ[x], "lg")).join("")}</div><p>The four BAC videos work like a set: the more you own, the more each one charges (₵25, 50, 100, 200). <b>BeagleSMP</b> and <b>StumSMP</b> charge 4× the dice roll, or 10× if you own both.</p>
      <h3>Cards</h3><p><b>RNGdle</b> 🎲 is pure luck: jump around the board, collect, pay, skip a turn, even summon Timrek. <b>Call Milestones</b> 📅 are big moments from the call: some pay you, some cost you, some move you. Callers you know show up on the cards. A <b>BAC Invite</b> card gets you out of We Are Committed for free: keep it, or trade it.</p>
      <h3>Call Dropped! and We Are Committed</h3><p>Land on <b>Call Dropped!</b>, draw the wrong card, or roll doubles three times in a row, and you wake up in <b>We Are Committed</b> (WAC, the old group: nobody wants to be there). To get out, roll doubles, pay ₵50, or use a BAC Invite. After 3 tries you pay ₵50 and go. Just visiting? Nothing happens.</p>
      <h3>Back And Committed</h3><p>The corner where the call lives. Nothing happens here… unless the <b>BAC jar</b> house rule is on: then every tax, card fine and WAC bail goes into a jar, and whoever lands here takes it all.</p>
      <h3>Auctions</h3><p>Don’t want a property you landed on? It goes to <b>auction</b>. Starting with you, the bidding goes around the table: on your turn, raise the highest bid (by at least ₵10) or drop out. When everyone else has dropped out, the last bidder buys it for their bid. Short on cash? On your turn to bid you can sell upgrades or mortgage properties first (🏦 in the auction window) to raise the money. Prefer it the old way? Pick <b>Sealed bids</b> in the house rules: everyone bids once, in secret, and the highest bid wins (a tie goes to whoever bid first).</p>
      <h3>Money trouble</h3><p>Can’t pay? A window opens where you choose what to give up: sell upgrades (half price back) or mortgage properties (half their price; mortgaged properties don’t charge rent). Paying off a mortgage costs 10% extra. (On the quick pace there’s also a 🏦 Raise it for me button.) You only go bankrupt if even selling everything wouldn’t cover it: then you’re out, and whoever you owed gets everything (unless the <b>Bankruptcy goes to the bank</b> house rule is on). Had enough? 🏳️ Give up, and a bot plays your seat for the rest of the game.</p>
      <h3>Trades</h3><p>Trade properties, commitment and BAC Invite cards with anyone, any time. Swapping to finish your sets is how games are won. (A set with upgrades on it can’t be traded until you sell them.)</p>
      <h3>Timrek the Terrible ${TIMF}</h3><p><img class="helptim" src="img/timrek.png" alt="Timrek the Terrible">Every so often Timrek takes the host chair on someone’s property. While he sits there, it earns its owner nothing. Land on him and you choose: <b>fight</b> (roll one die; beat his number and you win a reward and he leaves) or <b>agree to his terms</b> (pay ₵50 and move on). Lose the fight and you pay ₵100. He gets tougher every time he’s beaten, and if nobody beats him he gets bored and leaves after a few rounds. Tip: if he’s sitting on a rival’s best property, maybe leave him there.</p>
      <h3>Bagels 🥯</h3><p>Golden bagels turn up on the board now and then: land on one for ₵100. Red ones are usually Timrek’s counterfeits (−₵75)… but a few are blessed (+₵250). Watch out for the winter bagel ❄️: it freezes you for a turn.</p>
      <h3>⚔️ Bets</h3><p>On by default. Instead of a trade, open the 🤝 Trades tab and tap <b>⚔️ New bet</b>: you each put something up (commitment, properties, BAC Invites) and pick how it’s settled: a <b>🪙 coin flip</b> or <b>🎲 high roll</b> (decided the moment they accept), <b>✊ rock paper scissors</b> (you both pick at the same time), a <b>⚡ quick draw</b> or a <b>🎮 random minigame</b> (you both play it, higher score wins). The winner takes both stakes. Until a bet is played, what’s riding on it is set aside. Bots challenge people too.</p>
      <h3>🎮 Minigames</h3><p>With the Minigames rule on (or the 🎉 Party, 🎈 Chill party and 🌀 BAC chaos ways to play), every few rounds (you pick: every 3, 5, 8, 10 or 15) everyone plays the same quick minigame on their own screen, with the same bagels, shuffles and tracks for everyone. There are ${POLY.MINIS.length}: ${POLY.MINIS.map(m => m.e + " " + esc(m.n)).join(", ")}. 1st wins ₵100, 2nd ₵50, 3rd ₵20 (with items on, the winner also gets an item). Want to practice? There’s 🎮 Minigames in the menu.</p>
      <h3>🎁 Items</h3><p>With the Items rule on, mystery boxes turn up on the board: land on one for a random item. You can hold 3 and use one a turn, before you roll (tap it above the 🎲 Roll button). Some work by themselves.</p><ul class="itemlist">${POLY.ITEM_IDS.map(k => `<li><b>${POLY.ITEMS[k].e} ${esc(POLY.ITEMS[k].n)}</b>: ${esc(POLY.ITEMS[k].d)}</li>`).join("")}</ul>
      <h3>🌀 Chaos events</h3><p>With chaos on, the chaos spinner opens a round: every round, or every 2, 3, 5 or 10 rounds (you pick). Some events last for that round only (the round line at the top shows which one is on).</p><ul class="itemlist">${POLY.CHAOS_IDS.map(k => `<li><b>${POLY.CHAOS[k].e} ${esc(POLY.CHAOS[k].n)}</b>: ${esc(POLY.CHAOS[k].d)}</li>`).join("")}</ul>
      <h3>🎲 The BAC die</h3><p>A house rule borrowed from the speed die. Once you’ve gone round once, you roll a third die with each turn: <b>1, 2 or 3</b> add to your move; <b>📞 Mortimer</b> moves you normally, then calls you on to the next property nobody owns (or, if everything is owned, the next one you’d pay rent on); <b>🚂 Harpy Express</b> lets you ride one die or both. <b>Triples</b> (all three the same) let you jump to any square, and end your turn.</p>
      <h3>House rules</h3><p>Set them up before a game (they show in the lobby and in the game’s ☰ menu):</p><ul>
        <li><b>Auctions</b> (open): unbought properties are auctioned, with the bidding going around the table. <b>Sealed bids</b>: everyone bids once, in secret. Off: they stay unsold.</li>
        <li><b>Mortgage to buy or bid</b> (on): land on a property you can’t afford and you can sell upgrades and mortgage to buy it right away (so it never goes to auction). It works on your turn to bid in an auction too. Off: you need the cash in hand.</li>
        <li><b>BAC jar</b> (off): taxes, card fines and bail pile up on Back And Committed.</li>
        <li><b>Welcome In! pays</b>: ₵100 for passing and ₵200 for landing (BACopoly), ₵200 either way (classic), or ₵200 / ₵400 (house rule).</li>
        <li><b>Collect rent in WAC</b> (on): turn it off and players stuck in WAC collect nothing.</li>
        <li><b>First lap</b> (off): nobody buys until they’ve passed Welcome In! once.</li>
        <li><b>Upgrade evenly</b> (on): the classic rule. Off: upgrade a set in any order.</li>
        <li><b>Three doubles = WAC</b> (on): off, and doubles just keep coming.</li>
        <li><b>Bankruptcy goes to the bank</b> (off): a bankrupt player’s properties go back on the market for anyone to buy, instead of to whoever they owed. (They still get the cash.)</li>
        <li><b>Quick start</b>: everyone is dealt 1 to 3 random properties at the start.</li>
        <li><b>Starting commitment</b>: ₵1,000 to ₵2,500. <b>Game length</b>: until one is left (the normal game, no round limit), or 20, 40 or 80 rounds.</li>
        <li><b>Auction everything</b> (off): nothing sells at its price; every property goes to auction, and whoever landed on it bids first.</li>
        <li><b>Housing shortage</b> (off): the bank only has 32 upgrades and 12 crowns.</li>
        <li><b>Comeback bonus</b> (off): last place collects double from Welcome In!. <b>Welcome home</b> (off): ₵50 for landing on your own property. <b>Snake eyes</b> (off): ₵300 for double 1s.</li>
        <li><b>PVPHQ run-ins</b> (off): land on someone and you both roll one die; the lower roll pays ₵50.</li>
        <li><b>Taxes</b>: flat (₵200 and ₵100), or 10% and 5% of what you’re worth. <b>WAC bail</b>: ₵25, ₵50 or ₵100. <b>BAC jar</b> can start with ₵250 or ₵500 (and refills after someone empties it).</li>
        <li><b>Overtime</b> (off): from round 30, 50 or 80, rent is ×1.5 and climbs by another ×0.5 every 10 rounds, up to ×4.</li>
        <li><b>Timrek</b> can be chill, normal or terrible, and <b>bagels</b> can turn up a few at a time, normally, or a lot.</li>
        <li><b>Ways to play</b>: Quick, Standard (no round limit), 40 rounds, Long, Classic (the real board game rules), 🎉 Party, 🎈 Chill party and 🌀 BAC chaos set all of these at once.</li>
      <h3>The colors</h3><p>As a game goes on, the colors move through the same four gradients as Keep the Call Alive’s call days: Day 0, Day 100, Day 200, and Day 300 for the final stretch.</p>
      <h3>Online</h3><p>Every move has a timer. If it runs out, the game makes a safe move for you, and after two timeouts in a row a bot plays your seat until you tap 👋 I’m back. In a public game you have a minute: after that, anyone watching can take your seat (and if they do, it counts as a loss for you). Games count for the leaderboards once at least 2 people play and the game reaches round 8. Everyone’s rating starts at 1000 and shows on the leaderboard after 3 ranked games. A rating only drains after a long break: a month without a ranked game while lots of other games are played.</p>
      <h3>Levels, coins and the shop 🎖️</h3><p>Logged in, every game you finish earns XP: more for longer games, a win, 2nd place and other people at the table. Solo games against bots give 60% (up to 8 a day), and a game you skip to the end of gives almost nothing. Coins come from XP, every new level and achievements: spend them in the 🛍️ Shop (🎖️ in the menu) on dice skins, a ring around your piece and a title. Other players see them in online games.</p>
      <h3>Public games</h3><p>Online games are public unless you turn off <b>🌐 Public game</b> in the rules. Public games show up in <b>🔎 Browse</b> (in Play online): anyone can join the lobby, or watch once it starts. While you watch, tap a 🤖 bot to take over its seat, and if someone leaves you get offered their seat (first to say yes gets it). Games you join part-way don’t count for the leaderboards.</p>
      <h3>What’s on the board</h3><div class="hsets">${sets}</div>
      <div class="hset"><div class="hsh" style="--gc:#d9ffff"><b>The BAC videos</b> <span class="muted small">railroads · ₵200</span></div>${POLY.RR.map(x => `<div class="hp">${thumb(SQ[x], "md")}<div><b>${esc(SQ[x].n)}</b><small>${esc(SQ[x].d)}</small></div></div>`).join("")}</div>
      <div class="hset"><div class="hsh" style="--gc:#ffe9a8"><b>The SMPs</b> <span class="muted small">utilities · ₵150</span></div>${POLY.UT.map(x => `<div class="hp">${pic(SQ[x], "md")}<div><b>${esc(SQ[x].n)}</b><small>${esc(SQ[x].d)}</small></div></div>`).join("")}</div></div>`;
    if (inGame) { modal(`<h2>❓ How to play</h2>${html}`, { wide: true }); return; }
    show("help");
    $("scr-help").innerHTML = `<div class="wrap">${head("How to play", "BACopoly in two minutes", "menu")}<div class="card" style="max-width:760px;margin:0 auto">${html}</div></div>`;
  }

  /* ---------- what's new (poly/changelog.js) ---------- */
  const NEWS_KEY = "bacopoly-seen-news", newsTop = () => (typeof POLY_CHANGELOG !== "undefined" && POLY_CHANGELOG.length ? POLY_CHANGELOG[0].n : 0);
  const newsUnread = () => newsTop() > (+LS.get(NEWS_KEY) || 0);
  function news() {
    const seen = +LS.get(NEWS_KEY) || 0, list = typeof POLY_CHANGELOG !== "undefined" ? POLY_CHANGELOG : [];
    modal(`<h2>📰 What’s new in BACopoly</h2><div class="news">${list.map(u => `<div class="nu"><div class="nh"><b>${esc(u.title)}</b>${u.n > seen ? ' <span class="badge" style="position:static;display:inline-block">NEW</span>' : ""}<span class="muted small"> v${esc(u.v)} · ${esc(u.date)}</span></div><ul>${u.items.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`).join("") || '<p class="muted">Nothing yet.</p>'}</div>
      <p class="small muted">Keep the Call Alive has its own update notes in its ⋯ menu.</p>`, { wide: true, kind: "news" });
    LS.set(NEWS_KEY, String(newsTop()));
    document.querySelectorAll('[data-m="news"] .badge').forEach(b => b.remove());
  }

  /* ---------- settings ---------- */
  function settings() {
    const sl = (k, n) => `<div class="opt"><label>${n}</label><input type="range" min="0" max="100" value="${PSet[k]}" data-sv="${k}"><output>${PSet[k]}%</output></div>`;
    const pace = `<span class="seg">${[["relaxed", "Relaxed"], ["normal", "Normal"], ["quick", "Quick"]].map(([v, n]) => `<button data-pace="${v}" class="${PSet.pace === v ? "on" : ""}">${n}</button>`).join("")}</span>`;
    modal(`<h2>⚙️ Sound, pace and controls</h2>
      <div class="opt"><label>Pace of your turns<small>How slowly your own dice, moves and cards play. Bot turns are always quick.</small></label>${pace}</div>
      <div class="opt"><label for="s-man">Move my piece myself<small>After you roll, tap the board to walk your piece (hold to keep going)</small></label><input type="checkbox" id="s-man" data-sc="manual" ${PSet.manual ? "checked" : ""}></div>
      <div class="opt"><label for="s-cam">Zoom in on my moves<small>The board follows your piece, and opens up the property you land on</small></label><input type="checkbox" id="s-cam" data-sc="cam" ${PSet.cam ? "checked" : ""}></div>
      <div class="ghead">Sound</div>${sl("music", "Music")}${sl("sfx", "Sound effects")}${sl("clips", "Video clips")}
      <div class="opt"><label for="s-clips">Play clips from the BAC videos<small>Short moments on big plays</small></label><input type="checkbox" id="s-clips" data-sc="clipsOn" ${PSet.clipsOn ? "checked" : ""}></div>
      <div class="opt"><label for="s-vox">Voice lines from the BAC videos<small>“Let’s run it back”, “Well, fiddlesticks”… (uses the sound effects volume)</small></label><input type="checkbox" id="s-vox" data-sc="vox" ${PSet.vox ? "checked" : ""}></div>
      <p class="small muted">${Music.now() ? "♪ " + esc(Music.now()) : "Music plays from the same files as Keep the Call Alive."}</p>
      ${Net.token() ? '<button class="ghost sm" data-m="logout">Log out on this device (both BAC games)</button>' : ""}`);
  }
  document.addEventListener("input", e => { const k = e.target.dataset.sv; if (!k) return; PSet[k] = +e.target.value; e.target.nextElementSibling.textContent = PSet[k] + "%"; PSet.save(); Music.vol(); Clips.vol(); });
  document.addEventListener("change", e => {
    const t = e.target;
    if (t.dataset.sc) { PSet[t.dataset.sc] = t.checked ? 1 : 0; PSet.save(); Clips.vol(); return; }
    if (t.dataset.fc && form) { form.set[t.dataset.fc] = t.checked ? 1 : 0; if (modalOpen("create")) drawCreate(); else if (modalOpen("rules")) rulesModal(); else if (cur === "solo") { const y = scrollY; drawSolo(); scrollTo(0, y); } return; }
    if (t.dataset.lvl !== undefined && lobby) { lobbyOp("botlvl", { seat: +t.dataset.lvl, lvl: +t.value }); }
  });
  function rulesModal() { modal(`<h2>Rules</h2>${rulesHTML(form.set, true)}<div class="row end" style="margin-top:10px"><button data-x="1">Cancel</button><button class="pri" data-m="rulesGo">Save</button></div>`, { wide: true, kind: "rules" }); }

  /* ---------- clicks ---------- */
  document.addEventListener("click", async e => {
    const pc = e.target.closest("[data-pace]"); if (pc) { PSet.pace = pc.dataset.pace; PSet.save(); Sfx.play("click"); settings(); return; }
    const tk = e.target.closest("[data-tok]");
    if (tk && cur === "solo" && !modalOpen()) { form.tok = +tk.dataset.tok; Sfx.play("click"); drawSolo(); return; }
    if (tk && modalOpen("tok")) { const t = +tk.dataset.tok, i = tok_seat; closeModal(); if (i < 0) await lobbyOp("tok", { tok: t }); else await lobbyOp("bottok", { seat: i, tok: t }); return; }
    const nb = e.target.closest("[data-nb]");
    if (nb && form) { const n = +nb.dataset.nb; while (form.bots.length < n) form.bots.push(2); form.bots.length = n; Sfx.play("click"); if (modalOpen("create")) drawCreate(); else drawSolo(); return; }
    const bl = e.target.closest("[data-bl]"); if (bl && form) { form.bots[+bl.dataset.bl] = +bl.dataset.v; drawSolo(); return; }
    const pr = e.target.closest("[data-preset]");
    if (pr && form) { const p = PRESETS.find(x => x.k === pr.dataset.preset); if (p) Object.assign(form.set, p.set); Sfx.play("click"); if (modalOpen("create")) drawCreate(); else if (modalOpen("rules")) rulesModal(); else { const y = scrollY; drawSolo(); scrollTo(0, y); } return; }
    const f = e.target.closest("[data-f]");
    if (f && form) { const k = f.dataset.f, v = f.dataset.v; if (k === "aucmode") { form.set.auction = v === "off" ? 0 : 1; if (v !== "off") form.set.bidMode = v; } else if (k === "chaosmode") { form.set.chaos = v === "0" ? 0 : v === "r" ? 2 : 1; form.set.chaosEvery = v === "0" || v === "r" || v === "s" ? 0 : +v; } else form.set[k] = isNaN(+v) ? v : +v; Sfx.play("click"); if (modalOpen("create")) drawCreate(); else if (modalOpen("rules")) rulesModal(); else drawSolo(); return; }
    const b = e.target.closest("[data-m]"); if (!b) return;
    if (b.dataset.m === "who" && e.target.closest("button, select") && e.target.closest("button, select") !== b) return;   // a button inside a player's row does its own thing
    const m = b.dataset.m; Sfx.play("click");
    if (m === "who") { if (window.BACSocial) BACSocial.profile(b.dataset.id); return; }
    if (m === "friends") { if (window.BACSocial) BACSocial.open(home && home.freq ? "req" : "friends"); return; }
    if (m === "stamps") { if (window.BACStamps) BACStamps.open("poly"); return; }
    if (m === "suggest") { PolySocial.suggest(); return; }
    if (m === "admin") { PolySocial.admin(); return; }
    if (m === "menu") { menu(); return; }
    if (m === "solo") { solo(); return; }
    if (m === "solostart") { soloStart(); return; }
    if (m === "continue") { const s = J(LS.get("bacopoly-solo"), null); if (s && s.st) Game.start({ mode: "solo", state: s.st, me: s.me, cfg: s.cfg, sid: s.sid || 0 }); return; }
    if (m === "online") { online(); return; }
    if (m === "board") { board(); return; }
    if (m === "lbk") { lbKind = b.dataset.v; board(); return; }
    if (m === "help") { help(false); return; }
    if (m === "minis") { minis(); return; }
    if (m === "miniplay") { miniPractice(+b.dataset.gi); return; }
    if (m === "news") { news(); return; }
    if (m === "rulesdef") { RULE_KEYS.forEach(k => { form.set[k] = BASE[k]; }); if (modalOpen("create")) drawCreate(); else if (modalOpen("rules")) rulesModal(); else { const y = scrollY; drawSolo(); scrollTo(0, y); } return; }
    if (m === "settings") { settings(); return; }
    if (m === "login") { Net.login(b.dataset.p); return; }
    if (m === "pw") { pwMode = b.dataset.v; online(); return; }
    if (m === "pwgo") { const msg = $("pwmsg"); b.disabled = true; msg.textContent = "Working…"; const err = await Net.pwLogin(pwMode, $("pwu").value.trim(), $("pwp").value); b.disabled = false; if (err) { msg.textContent = err; return; } pwMode = ""; toast("✔ Logged in."); await loadHome(); afterLogin(); return; }
    if (m === "logout") { closeModal(); await Net.logout(); home = null; toast("Logged out on this device."); if (cur === "online") online(); else menu(); return; }
    if (m === "create") { createForm(); return; }
    if (m === "createGo") {
      LS.set("bacopoly-online-cfg", JSON.stringify(form)); b.disabled = true;
      const r = await Net.api("/poly/new", { set: form.set, timer: form.set.timer, bots: form.bots, tok: J(LS.get("bacopoly-solo-cfg"), {}).tok });
      b.disabled = false; if (!r.ok) { toast(esc(r.j.error || "Couldn’t create the game.")); return; }
      closeModal(); home = null; openGame(r.j.game); return;
    }
    if (m === "join" || m === "accinv") {
      const body = m === "join" ? { code: ($("jcode").value || "").trim() } : { id: +b.dataset.id };
      if (m === "join" && body.code.length < 5) { toast("Game codes have 5 letters."); return; }
      const r = await Net.api("/poly/join", Object.assign(body, { tok: J(LS.get("bacopoly-solo-cfg"), {}).tok }));
      if (!r.ok) { toast(esc(r.j.error || "Couldn’t join.")); return; }
      home = null; openGame(r.j.game); return;
    }
    if (m === "browse") { b.disabled = true; await loadBrowse(); const el = $("brw"); if (el) el.innerHTML = browseHTML(); return; }
    if (m === "bjoin") { const r = await Net.api("/poly/join", { id: +b.dataset.id, tok: J(LS.get("bacopoly-solo-cfg"), {}).tok }); if (!r.ok) { toast(esc(r.j.error || "Couldn’t join.")); loadBrowse().then(() => { const el = $("brw"); if (el) el.innerHTML = browseHTML(); }); return; } home = null; openGame(r.j.game); return; }
    if (m === "watch") { const r = await Net.api("/poly/game?id=" + b.dataset.id); if (!r.ok) { toast(esc(r.j.error || "That game is gone.")); return; } openGame(r.j.game); return; }
    if (m === "decinv") { await Net.api("/poly/decline", { id: +b.dataset.id }); await loadHome(); online(); return; }
    if (m === "open") { const r = await Net.api("/poly/game?id=" + b.dataset.id); if (!r.ok) { toast(esc(r.j.error || "That game is gone.")); await loadHome(); online(); return; } openGame(r.j.game); return; }
    if (m === "hide") { await Net.api("/poly/leave", { id: +b.dataset.id }); await loadHome(); online(); return; }
    if (!lobby) return;
    if (m === "copy") { const v = b.dataset.v; try { await navigator.clipboard.writeText(v); toast("📋 Copied! Paste it in Discord."); } catch (err) { prompt("Copy this link:", v); } return; }
    if (m === "addbot") { await lobbyOp("bot", { lvl: 2 }); return; }
    if (m === "unseat") { await lobbyOp("unseat", { seat: +b.dataset.i }); return; }
    if (m === "start") { b.disabled = true; await lobbyOp("start"); return; }
    if (m === "lobbyleave") { await lobbyOp("leave"); return; }
    if (m === "mytok" || m === "bottok") { tok_seat = m === "bottok" ? +b.dataset.i : -1; const taken = lobby.seats.filter((x, i) => (m === "mytok" ? !x.me : i !== tok_seat)).map(x => x.tok); modal(`<h2>Pick a caller</h2>${tokHTML(m === "mytok" ? (lobby.seats.find(x => x.me) || {}).tok : lobby.seats[tok_seat].tok, taken)}`, { wide: true, kind: "tok" }); return; }
    if (m === "rules") { form = { bots: [], set: Object.assign({}, DEF.set, lobby.set) }; rulesModal(); return; }
    if (m === "rulesGo") { closeModal(); await lobbyOp("set", { set: form.set, timer: form.set.timer }); return; }
    if (m === "invite") {
      const r = await Net.api("/poly/friends"), fr = r.ok ? r.j.friends : [];
      modal(`<h2>👥 Invite friends</h2>${fr.length ? `<div class="list">${fr.map(x => `<div class="li"><span class="av md" style="background:#444">${x.avatar ? `<img src="${esc(x.avatar)}" alt="" onerror="this.remove()">` : esc(x.name[0])}</span><div class="grow"><b>${esc(x.name)}</b>${x.d ? `<small>@${esc(x.d)}</small>` : ""}</div><button class="sm ok" data-m="inv1" data-id="${esc(x.id)}">Invite</button></div>`).join("")}</div>` : '<p class="muted">Your BAC friends list is empty. Add some with 👥 Friends, or share the game code instead.</p>'}<div class="row" style="justify-content:space-between;margin-top:8px"><p class="small muted" style="margin:0">They’ll see the invite in BACopoly → Play online.</p><button class="sm" data-m="frfind">➕ Find friends</button></div>`, { kind: "invite" });
      return;
    }
    if (m === "frfind") { closeModal(); if (window.BACSocial) BACSocial.open("add"); return; }
    if (m === "inv1") { const r = await Net.api("/poly/invite", { id: lobby.id, friend: b.dataset.id }); if (r.ok) { b.textContent = "Invited ✔"; b.disabled = true; } else toast(esc(r.j.error || "Couldn’t invite.")); return; }
  });

  /* ---------- "A new version is out" (like Keep the Call Alive): every minute, read the newest number in poly/changelog.js.
     If it's higher than the one this page started with, show a banner. Solo games are saved after every move and online games live on the server,
     so updating is always safe. On the menus it updates by itself after 5 minutes; during a game it waits for you to tap. ---------- */
  let stale = 0, lastCheck = 0;
  async function versionCheck() {
    if (stale || document.hidden || Date.now() - lastCheck < 30000) return; lastCheck = Date.now();
    try {
      const r = await fetch("poly/changelog.js?_=" + Date.now(), { cache: "no-store" }); if (!r.ok) return;
      const m = (await r.text()).match(/POLY_CHANGELOG\s*=\s*\[\s*\{\s*n\s*:\s*(\d+)/);
      if (m && +m[1] > newsTop()) showStale();
    } catch (e) {}
  }
  function showStale() {
    stale = Date.now();
    const b = document.createElement("button"); b.className = "newver"; b.textContent = "✨ A new version of BACopoly is out. Tap to update (your game is saved).";
    b.onclick = async () => {   // re-download every file past the browser cache first, then reload (a plain reload can keep the old scripts)
      b.textContent = "Updating…"; b.disabled = true;
      const urls = [location.pathname, ...[...document.querySelectorAll("script[src], link[rel=stylesheet][href]")].map(e => e.getAttribute("src") || e.getAttribute("href"))].filter(u => u && !/^([a-z]+:)?\/\//i.test(u));
      try { await Promise.race([Promise.all(urls.map(u => fetch(u, { cache: "reload" }).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
      location.reload();
    };
    document.body.appendChild(b);
    setInterval(() => { if (!b.disabled && cur !== "game" && cur !== "lobby" && !modalOpen() && Date.now() - stale > 5 * 60 * 1000) b.onclick(); }, 5000);
  }
  setTimeout(versionCheck, 15000); setInterval(versionCheck, 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(versionCheck, 1500); });

  /* ---------- start-up ---------- */
  async function afterLogin() {
    const code = sessionStorage.getItem("bacopoly-join");
    if (code) { sessionStorage.removeItem("bacopoly-join"); const r = await Net.api("/poly/join", { code }); if (r.ok) { openGame(r.j.game); return; } toast(esc(r.j.error || "Couldn’t join that game.")); }
    online();
  }
  async function boot() {
    if (LS.get(NEWS_KEY) === null && !LS.get("bacopoly-local") && !LS.get("bacopoly-solo")) LS.set(NEWS_KEY, String(newsTop()));   // brand-new players have nothing to catch up on
    const n = Net.note();
    const join = new URLSearchParams(location.search).get("join");
    if (join) { try { sessionStorage.setItem("bacopoly-join", join.toUpperCase().slice(0, 5)); } catch (e) {} history.replaceState(null, "", location.pathname); }
    if (n === "ok") { toast("✔ Logged in."); await loadHome(); afterLogin(); return; }
    if (n) toast(esc(n), 4000);
    if (join && Net.token()) { await loadHome(); afterLogin(); return; }
    if (join) { online(); toast("Log in to join that game."); return; }
    menu();
  }
  if (window.BACSocial) BACSocial.init({ game: "poly", playHint: "Invite friends to a game from its lobby.", onChange: n => { if (home) { home.freq = n; if (cur === "menu" && !modalOpen()) menu(); } } });
  return { show, menu, solo, soloStart, online, settings, help, boot, openGame, refreshMenu: () => { if (cur === "menu" && !modalOpen()) menu(); } };
})();
Screens.boot();

/* ---------- the phone's Back button (shared/app.js): it closes the window on top, or goes back a screen ---------- */
if (window.BACApp) {
  BACApp.layer({ el: () => document.querySelector("#modal.show"), close(el) { const x = el.querySelector("[data-x]"); if (x) x.click(); else el.click(); } });   // a window you have to answer stays open
  BACApp.layer({ el: () => document.querySelector(".mg:not([hidden])"), close(el) {   // a minigame: Back closes practice and the results, never a game in progress
    const c = el.querySelector("[data-mgclose]"); if (c) { c.click(); return; }
    const s = el.querySelector('[data-mg="skip"]'); if (s && /Close/.test(s.textContent)) s.click();
  } });
  BACApp.layer({ el: () => document.querySelector("#scr-solo.on,#scr-online.on,#scr-board.on,#scr-help.on"), z: 1,
    close(el) { const b = [...el.querySelectorAll("header button")].find(x => x.textContent.trim().startsWith("←")); if (b) b.click(); else Screens.menu(); } });
  let backAt = 0;   // in a game: Back twice to leave it (so a stray swipe doesn't take you out of a game)
  BACApp.layer({ el: () => document.querySelector("#scr-lobby.on,#scr-game.on"), z: 1, close(el) {
    if (el.id === "scr-lobby") { const lb = el.querySelector('[data-m="lobbyleave"]'); toast("Tap <b>" + esc(lb ? lb.textContent : "Leave") + "</b> to leave the lobby."); return; }
    if (document.body.classList.contains("big")) { const x = document.querySelector(".bigx"); if (x) x.click(); return; }
    if (Date.now() - backAt < 2500) { backAt = 0; const h = el.querySelector('[data-g="menu"]'); if (h) h.click(); return; }
    backAt = Date.now(); toast("Press Back again to leave the game (you can come back to it from the menu).", 2500);
  } });
}
