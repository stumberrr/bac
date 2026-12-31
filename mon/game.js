/* ==========================================================================
   mon/game.js  |  BACemon: your save, the title screen, the intro, the start menu
   --------------------------------------------------------------------------
   M.G is the whole save: party, boxes, bag, badges, BACedex, where you are,
   flags for everything that happened, options. It's kept in localStorage
   ("bacemon-save") and, when you're logged in, on the BAC server (net.js).
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M;
  // three save files: file 1 keeps the original key, so saves from before save files existed still load
  const SLOT_KEYS = ["bacemon-save", "bacemon-save-2", "bacemon-save-3"], SLOT_PICK = "bacemon-slot";
  M.slot = (() => { try { const n = +localStorage.getItem(SLOT_PICK); return n >= 1 && n <= 3 ? n : 1; } catch (e) { return 1; } })();
  M.slotKey = n => SLOT_KEYS[(n || M.slot) - 1];
  M.setSlot = n => { M.slot = n; try { localStorage.setItem(SLOT_PICK, String(n)); } catch (e) {} };
  M.VERSION = 1;
  M.LOOKS = [
    { style: "cap", hat: "#e04848", shirt: "#3a6ad8", pants: "#303848", hair: "#402818", name: "Cap" },
    { style: "long", hair: "#7a3a20", shirt: "#e05878", pants: "#3a4a78", name: "Long hair" },
    { style: "spiky", hair: "#f0a040", shirt: "#48a860", pants: "#4a3a6a", name: "Spiky" },
    { style: "bun", hair: "#2a2a30", shirt: "#8a5ad0", pants: "#30384a", name: "Bun" },
  ];
  M.newState = () => ({
    v: M.VERSION, name: "", look: M.LOOKS[0], money: 3000, badges: [], flags: {}, party: [], boxes: Array.from({ length: 12 }, () => []), box: 0,
    bag: {}, dex: { seen: {}, caught: {}, gold: {} }, map: "home_up", x: 4, y: 4, dir: "down", ms: 0, steps: 0, repel: 0, visited: {}, gbDay: "",
    opts: { text: 1, anim: 1, music: 6, sfx: 7, retro: 1 }, created: Date.now(), tid: String(Math.floor(10000 + Math.random() * 89999)),
    heal: { map: "home_down", x: 6, y: 4 }, group: false, reg: null, stats: { battles: 0, wild: 0, caught: 0, golden: 0, trainers: 0 },
  });
  M.G = null;

  /* ---------------- flags, items, BACemon ---------------- */
  M.flag = k => !!(M.G && M.G.flags[k]);
  M.setFlag = (k, v) => { M.G.flags[k] = v === undefined ? 1 : v; };
  M.unflag = k => { delete M.G.flags[k]; };
  M.count = id => (M.G.bag[id] || 0);
  M.has = id => M.count(id) > 0;
  M.addItem = (id, n) => { M.G.bag[id] = Math.min(999, (M.G.bag[id] || 0) + (n || 1)); };
  M.removeItem = (id, n) => { M.G.bag[id] = Math.max(0, (M.G.bag[id] || 0) - (n || 1)); if (!M.G.bag[id]) delete M.G.bag[id]; };
  M.seen = id => { if (!M.G.dex.seen[id]) M.G.dex.seen[id] = Date.now(); M.everAdd({ seen: [id] }); };
  M.caught = (m) => {
    const d = M.G.dex; M.seen(m.id); const fresh = !d.caught[m.id]; if (fresh) d.caught[m.id] = Date.now();
    if (m.gold && !d.gold[m.id]) d.gold[m.id] = Date.now();
    M.everAdd({ caught: [m.id], gold: m.gold ? [m.id] : null });
    return fresh;
  };
  M.dexCount = () => Object.keys(M.G.dex.caught).length;
  M.seenCount = () => Object.keys(M.G.dex.seen).length;

  /* ---------------- the all-time BACedex ----------------
     Every BACemon you've ever seen, caught and caught golden, in any save file on this device (and on your account, when you're
     logged in: net.js), kept even after a save file is deleted. The BACEDEX on the title screen shows it, and SELECT in the BACedex.
     Saved as { seen, caught, gold }, each { speciesId: 1 } (localStorage "bacemon-everdex"). */
  const EVER = "bacemon-everdex", EK = ["seen", "caught", "gold"];
  let ever = null;
  M.ever = () => {
    if (!ever) {
      let e = null; try { e = JSON.parse(localStorage.getItem(EVER) || "null"); } catch (x) {}
      ever = { seen: {}, caught: {}, gold: {} };
      if (e && typeof e === "object") for (const k of EK) if (e[k] && typeof e[k] === "object") for (const id in e[k]) if (DATA.SPECIES[id]) ever[k][id] = 1;
    }
    return ever;
  };
  // add to it: d = { seen, caught, gold }, each an object keyed by species (a save's dex) or a list of species. True if anything was new.
  M.everAdd = d => {
    if (!d) return false;
    const E = M.ever(); let ch = false;
    const put = (k, id) => { if (DATA.SPECIES[id] && !E[k][id]) { E[k][id] = 1; ch = true; } };
    for (const k of EK) { const v = d[k]; if (v && typeof v === "object") for (const id of Array.isArray(v) ? v : Object.keys(v)) put(k, id); }
    for (const id in E.gold) put("caught", id);   // caught golden = caught = seen
    for (const id in E.caught) put("seen", id);
    if (ch) try { localStorage.setItem(EVER, JSON.stringify(E)); } catch (x) {}
    return ch;
  };
  M.everList = () => { const E = M.ever(); return { s: Object.keys(E.seen), c: Object.keys(E.caught), g: Object.keys(E.gold) }; };
  // a new BACemon joins: the party if there's room, otherwise the first box with space
  M.addMon = function (m) {
    m.ot = m.ot || M.G.name; m.tid = m.tid || M.G.tid;
    M.caught(m);
    if (M.G.party.length < 6) { M.G.party.push(m); return { where: "party" }; }
    for (let k = 0; k < M.G.boxes.length; k++) { const b = (M.G.box + k) % M.G.boxes.length; if (M.G.boxes[b].length < 30) { M.G.boxes[b].push(m); return { where: "box", box: b }; } }
    M.G.boxes.push([m]); return { where: "box", box: M.G.boxes.length - 1 };   // every box full: open a new one instead of losing it
  };
  M.mname = m => BATTLE.name(m);

  /* ---------------- saving ---------------- */
  M.hasSave = () => [1, 2, 3].some(n => { try { return !!localStorage.getItem(M.slotKey(n)); } catch (e) { return false; } });
  M.save = function (quiet) {
    if (!M.G || M.noSave) return false;
    if (M.nuzCheck) M.nuzCheck();   // a Nuzlocke run: did it just reach its finish line? (mon/nuzlocke.js)
    M.G.saved = Date.now();
    try { localStorage.setItem(M.slotKey(), JSON.stringify(M.G)); } catch (e) { if (!quiet) console.warn(e); return false; }
    if (M.cloudSave) M.cloudSave(quiet);
    return true;
  };
  let lastAuto = 0;
  M.autosave = () => { if (!M.G || M.busy > 1) return; if (Date.now() - lastAuto < 4000) return; lastAuto = Date.now(); M.save(true); };
  M.loadSave = function (raw) {
    const g = typeof raw === "string" ? JSON.parse(raw) : raw;
    const base = M.newState();
    for (const k in base) if (g[k] === undefined) g[k] = base[k];
    g.opts = Object.assign(base.opts, g.opts || {});
    return g;
  };
  M.readSlot = n => { try { const s = localStorage.getItem(M.slotKey(n)); return s ? M.loadSave(s) : null; } catch (e) { return null; } };
  M.readSave = () => M.readSlot(M.slot);
  // deleting a save file (the title screen asks twice first); net.js takes the cloud copy away too
  M.deleteSlot = n => { const g = M.readSlot(n); try { localStorage.removeItem(M.slotKey(n)); } catch (e) {} if (M.onDeleteSlot) M.onDeleteSlot(n, g ? g.created : 0); };
  addEventListener("pagehide", () => M.save(true));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") M.save(true); });
  M.playTime = ms => { const s = Math.floor((ms || 0) / 1000), h = Math.floor(s / 3600), mi = Math.floor((s % 3600) / 60); return h + ":" + String(mi).padStart(2, "0"); };

  /* ---------------- big title letters ---------------- */
  M.bigText = function (s, x, y, sc, fill, line, fill2) {
    const ctx = M.ctx(); let cx = x;
    const pts = [];
    for (const ch of s) { const g = ART.glyph(ch); for (let i = 0; i < g.bits.length; i += 2) pts.push([cx + g.bits[i] * sc, y + g.bits[i + 1] * sc]); cx += (g.w + 1) * sc; }
    ctx.fillStyle = line; for (const [px, py] of pts) ctx.fillRect(px - 2, py - 2, sc + 4, sc + 4);
    for (const [px, py] of pts) { ctx.fillStyle = fill2 && py - y > sc * 3 ? fill2 : fill; ctx.fillRect(px, py, sc, sc); }
    return cx - x;
  };

  /* ---------------- title screen ---------------- */
  const TITLE_MONS = ["bacorn", "sizzlet", "ravepup", "bagelet", "staticat", "petalien", "jokeslime", "pingwing", "beaglet", "coocall", "hellocat", "loadpillar"];
  M.titleScene = {
    t: 0, mi: 0,
    update() { this.t++; if (this.t % 240 === 0) this.mi = (this.mi + 1) % TITLE_MONS.length; },
    draw() {
      const t = this.t;
      // sky, hills and the call's signal rings
      for (let y = 0; y < 160; y += 4) M.rect(0, y, 240, 4, ["#4a78d8", "#5a88e0", "#6a98e8", "#7aa8f0", "#8ab8f4", "#9ac8f8"][Math.min(5, y / 20 | 0)]);
      for (let k = 0; k < 3; k++) { const r = ((t + k * 40) % 120); const ctx = M.ctx(); ctx.strokeStyle = "rgba(255,255,255," + (0.35 - r / 400) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(200, 30, r, 0, Math.PI * 2); ctx.stroke(); }
      M.rect(0, 118, 240, 42, "#58b050"); M.rect(0, 116, 240, 2, "#78d068");
      for (let x = 0; x < 240; x += 16) M.ctx().drawImage(M.tileC("grass" + ["", "1", "2", "3"][(x / 16) % 4]), x, 124);
      M.ctx().drawImage(M.monC(TITLE_MONS[this.mi]), 92, 64);
      M.ctx().drawImage(M.monC("bacorn", { size: 32 }), 20, 96); M.ctx().drawImage(M.monC("sizzlet", { size: 32 }), 188, 96);
      M.bigText("BACemon", 28, 14, 4, "#f8d838", "#28408a", "#f0a828");
      M.ctext("Back And Committed", 120, 54, "#ffffff", "#28408a");
      if (!this.menu && Math.floor(t / 30) % 2 === 0) M.ctext("PRESS START", 120, 142, "#ffffff", "#204020");
      M.text("v" + (window.MON_CHANGELOG ? MON_CHANGELOG[0].v : "1.0"), 3, 151, "#d8f0d0", null);
      if (!this.menu && !matchMedia("(pointer: coarse)").matches) M.rtext("Z = A  X = B  ENTER = START", 237, 151, "#d8f0d0", null);
    },
  };
  // the GAME OVER screen's choices (mon/nuzlocke.js): saved, then the page starts fresh and does it (a new run in this file, with the
  // rules screen first for NEW RULES, or just the title screen), so nothing that was going on when the run ended can get in its way
  M.nextRun = o => {
    try { localStorage.setItem("bacemon-next", JSON.stringify(Object.assign({ at: Date.now(), slot: M.slot }, o))); } catch (e) { /* */ }
    M.save(true); M.busy++;
    Promise.resolve(M.fade ? M.fade(true, 20) : 0).then(() => setTimeout(() => location.reload(), 150));
  };
  const takeNext = () => { try { const v = JSON.parse(localStorage.getItem("bacemon-next") || "null"); localStorage.removeItem("bacemon-next"); return v && Date.now() - v.at < 10 * 60e3 ? v : null; } catch (e) { return null; } };
  async function title() {
    if (M.viewMode && M.viewMode()) return;   // 🛠 the admins' save viewer (bacemon.html?view=ID, mon/adminview.js)
    M.scene = M.titleScene; M.music && M.music("title");
    const next = takeNext();
    if (next && (next.act === "retry" || next.act === "rules") && next.slot) {
      if (M.cloudReady) await Promise.race([M.cloudReady, new Promise(r => setTimeout(r, 3000))]);
      let nuz = next.act === "retry" ? next.nuz : null;
      if (next.act === "rules") { M.titleScene.menu = false; nuz = next.mode === "soul" ? (M.nuzSoulRetryRules ? await M.nuzSoulRetryRules(next) : null) : await M.nuzSetup(); }
      if (nuz) { M.setSlot(next.slot); M.deleteSlot(next.slot); await newGame(nuz); return; }
    }
    await new Promise(res => { const L = { invisible: true, update(I) { if (I.hit("start") || I.hit("a")) { M.sfx && M.sfx("select"); M.finish(this); } }, draw() {} }; M.push(L).then(res); });
    // a logged-in player's cloud save might be further along than this device's (net.js): wait a moment for it
    if (M.cloudReady) await Promise.race([M.cloudReady, new Promise(r => setTimeout(r, 3000))]);
    for (;;) {
      M.titleScene.menu = true;
      const files = [1, 2, 3].map(n => M.readSlot(n));
      files.forEach(g => g && M.everAdd(g.dex));   // the all-time BACedex includes every save file there is
      if (!files[M.slot - 1] && files.some(Boolean)) M.setSlot(files.findIndex(Boolean) + 1);
      const save = files[M.slot - 1], dex = Object.keys(M.ever().seen).length > 0;
      const items = (save ? ["CONTINUE", "SAVE FILES", "NEW GAME"] : files.some(Boolean) ? ["SAVE FILES", "NEW GAME"] : ["NEW GAME"]).concat(dex ? ["BACEDEX"] : [], ["OPTIONS"]);
      const r = await M.menu(items, { x: save ? 136 : 156, y: save ? (dex ? 62 : 70) : (dex ? 78 : 84), w: save ? 100 : 80, draw: k => { if (save && k === 0) fileBox(save, 8, 84, M.slot); } });
      M.titleScene.menu = false;
      const pick = r < 0 ? null : (typeof items[r] === "string" ? items[r] : items[r].t);
      if (pick === "CONTINUE") { M.G = save; await continueGame(); return; }
      if (pick === "SAVE FILES") { const n = await saveFiles(); if (n) { M.setSlot(n); M.G = M.readSlot(n); await continueGame(); return; } continue; }
      if (pick === "NEW GAME") {
        const n = await pickNewFile(files); if (!n) continue;
        const inv = M.linkInvites ? M.linkInvites() : 0, about = ["The full adventure, the usual way.", "A tougher run: one catch per area, and a BACemon that faints is gone for good.", inv ? "A Nuzlocke with a friend. You have an invite waiting!" : "A Nuzlocke with a friend, linked: your catches live and fall together."];
        const kind = M.nuzSetup ? await M.menu(["NORMAL GAME", "NUZLOCKE", inv ? "SOUL LINK (" + inv + ")" : "SOUL LINK"], { x: 128, y: 84, w: 108, info: k => { M.box(4, 84, 120, 58); M.wrap(about[k], 104).slice(0, 4).forEach((ln, j) => M.text(ln, 12, 92 + j * 12)); } }) : 0;
        if (kind < 0) continue;
        let nuz = null; if (kind > 0) { M.titleScene.menu = false; nuz = kind === 1 ? await M.nuzSetup() : await M.soulSetup(); if (!nuz) continue; }
        M.setSlot(n); await newGame(nuz); return;
      }
      if (pick === "BACEDEX") { await M.dexMenu({ all: true }); continue; }   // every BACemon from every save file (no game is loaded)
      if (pick === "OPTIONS") { M.G = M.G || M.newState(); M.noSave = true; await M.optionsMenu(); M.noSave = false; M.G = null; }
    }
  }
  // a save file's details (name, BACedex, badges, play time)
  function fileBox(g, x, y, n) {
    M.box(x, y, 140, 72); M.text(g.name, x + 10, y + 8); if (n) M.rtext("FILE " + n, x + 130, y + 8, "#a04020"); M.text("BACedex", x + 10, y + 22); M.rtext(String(Object.keys(g.dex.caught).length), x + 130, y + 22);
    M.text("Badges", x + 10, y + 34); M.rtext(String(g.badges.length), x + 130, y + 34); M.text("Time", x + 10, y + 46); M.rtext(M.playTime(g.ms), x + 130, y + 46);
    if (g.nuz && M.nuzStatus) { M.text("Run", x + 10, y + 58); M.rtext(M.nuzStatus(g), x + 130, y + 58, g.nuz.won ? "#c89010" : g.nuz.over ? "#a04040" : "#6a3a9a"); return; }
    const c = M.completion && M.completion(g); if (c) { M.text("Complete", x + 10, y + 58); M.rtext(c.pct + "%", x + 130, y + 58, c.pct >= 100 ? "#c89010" : undefined); }
  }
  const fileRows = files => files.map((g, k) => "FILE " + (k + 1)).concat(["BACK"]);
  const emptyBox = (n, x, y) => { M.box(x, y, 140, 72); M.text("FILE " + n, x + 10, y + 8, "#a04020"); M.text("Empty", x + 10, y + 26); M.text("No game saved here yet.", x + 10, y + 40, "#a0a8b0"); };
  // SAVE FILES: play one, or delete one (asks twice)
  async function saveFiles() {
    M.titleScene.menu = true;
    for (;;) {
      const files = [1, 2, 3].map(n => M.readSlot(n));
      const k = await M.menu(fileRows(files), { x: 156, y: 70, w: 80, draw: i => { if (files[i]) fileBox(files[i], 8, 84, i + 1); else if (i < 3) emptyBox(i + 1, 8, 84); } });
      if (k < 0 || k > 2) return 0;
      const g = files[k], n = k + 1;
      if (!g) { await M.say("FILE " + n + " is empty. Pick NEW GAME to start a game in it."); continue; }
      const c = await M.menu(["PLAY", "DELETE", "BACK"], { x: 156, y: 84, w: 80, draw: () => fileBox(g, 8, 84, n) });
      if (c === 0) return n;
      if (c === 1) {
        if (!(await M.yesno("Delete FILE " + n + " (" + g.name + ")? Everything in it will be gone.", { no: true }))) continue;
        if (!(await M.yesno("Really delete it? You can't get it back.", { no: true }))) continue;
        M.deleteSlot(n); M.sfx && M.sfx("back");
        await M.say("FILE " + n + " was deleted.");
      }
    }
  }
  // NEW GAME: pick a file (an empty one is picked first; a full one asks twice before it's replaced)
  async function pickNewFile(files) {
    if (!files.some(Boolean)) return M.slot;
    M.titleScene.menu = true;
    const k = await M.menu(fileRows(files), { x: 156, y: 70, w: 80, draw: i => { if (files[i]) fileBox(files[i], 8, 84, i + 1); else if (i < 3) emptyBox(i + 1, 8, 84); }, i: Math.max(0, files.findIndex(g => !g)) });
    if (k < 0 || k > 2) return 0;
    const g = files[k], n = k + 1;
    if (g) {
      if (!(await M.yesno("FILE " + n + " has " + g.name + "'s save in it. Start over in this file?", { no: true }))) return 0;
      if (!(await M.yesno("The old save will be deleted for good. Are you sure?", { no: true }))) return 0;
      M.deleteSlot(n);
    }
    return n;
  }
  async function continueGame() {
    await M.fade(true, 12);
    M.G.party.forEach(m => { delete m._fainted; });
    M.afterLoad && M.afterLoad();
    await M.enter(M.G.map, M.G.x, M.G.y, M.G.dir, { instant: true });
    await M.fade(false, 12);
  }

  /* ---------------- a new game: Prof. Mortimer's speech ---------------- */
  M.introScene = {
    show: null, mon: null, t: 0,
    update() { this.t++; },
    draw() {
      M.rect(0, 0, 240, 160, "#101828");
      for (let y = 0; y < 112; y += 8) M.rect(0, y, 240, 8, y % 16 ? "#16203a" : "#121c32");
      const ctx = M.ctx();
      if (this.show === "prof") { M.box(84, 18, 72, 72, { fill: "#203050" }); ctx.drawImage(M.portrait("mortimer", 64), 88, 22); }
      if (this.mon) { ctx.drawImage(M.monC(this.mon), 88 + (this.show === "prof" ? 70 : 0), 40); }
      if (this.show === "you") { const L = M.LOOKS[this.look || 0]; ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(M.personC(L, "down", 0), 96, 30, 48, 60); ctx.restore(); }
      if (this.show === "looks") {
        M.LOOKS.forEach((L, k) => { const x = 22 + k * 52; M.box(x, 24, 44, 70, { fill: k === this.look ? "#fff8d8" : "#f8f8f8" }); ctx.drawImage(M.personC(L, "down", 0), x + 6, 34, 32, 40); M.ctext(L.name, x + 22, 80); });
      }
    },
  };
  async function newGame(nuz) {
    M.G = M.newState();
    if (nuz) M.G.nuz = nuz;   // a Nuzlocke run (mon/nuzlocke.js)
    await M.fade(true, 14);
    M.scene = M.introScene; M.introScene.show = null; M.music && M.music("intro");
    await M.fade(false, 14);
    const I = M.introScene;
    I.show = "prof";
    await M.say("Welcome in! Welcome to the world of BACemon!");
    await M.say("My name is Mortimer. Founding BACer, BACemon Professor, and before you ask: no, I still don't have a BACup.");
    I.mon = "bagelet"; M.cry && M.cry("bagelet");
    await M.say("This world is full of creatures called BACemon. This one's a Bagelet. Bagel approved.");
    await M.say("Some people battle with them. Some collect them. Some just hang out with them in the call all night.");
    await M.say("And the call... the BAC call has been alive for four million seconds and counting. Monumental. Truly a milestone.");
    I.mon = null;
    await M.say("But enough about me. Let's take a look at you.");
    I.show = "looks"; I.look = 0;
    const lk = await M.menu(M.LOOKS.map(l => l.name), { x: 170, y: 100, w: 66, cancel: false, onMove: k => { I.look = k; } });
    M.G.look = Object.assign({}, M.LOOKS[lk]); delete M.G.look.name;
    I.show = "you"; I.look = lk;
    await M.say("And what's your name?");
    M.G.name = await M.nameEntry("Your name?", 10, ["Stumberr", "Committed", "Caller", "Rookie"]);
    await M.say("{p}! What a great name. Very committed.");
    I.show = "prof";
    await M.say("{p}, your very own BACemon story is about to begin. Come find me at Mortimer's House.");
    await M.say("Keep the call alive!");
    await M.fade(true, 30);
    M.G.flags.started = 1;
    await M.enter(M.G.map, M.G.x, M.G.y, "down", { instant: true });
    M.save(true);
    await M.fade(false, 20);
  }

  // TRY AGAIN (mon/nuzlocke.js): a fresh run in this save file, started from a clean moment (just walking around). The old game in this
  // file is deleted, like starting over from NEW GAME; the run it had stays on the leaderboards.
  let restart = null;
  M.restartRun = nuz => { restart = nuz; };
  setInterval(async () => {
    if (!restart || !M.G || M.scene !== M.overworld || M.busy || M.layers.some(L => !L.passthrough && !L.invisible)) return;
    const nuz = restart; restart = null;
    M.deleteSlot(M.slot);
    await newGame(nuz);
  }, 300);

  /* ---------------- naming ---------------- */
  M.nameEntry = function (prompt, max, presets) {
    max = max || 10;
    const rows = ["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZ .-'", "abcdefghij", "klmnopqrst", "uvwxyz0123", "456789!?&:"];
    return new Promise(res => {
      let name = "", cx = 0, cy = 0, pre = -1;
      const opened = Date.now();
      // a keyboard types the name: every letter is a letter (Z and X too), Backspace deletes, Enter is OK, Tab tries the next preset.
      // Those keys stop here, so they never also count as the A and B buttons; the arrows still move the cursor on the letters below
      // (picked with A on a touch screen or a controller). Held keys don't repeat, and keys in the first moment don't count: that's the
      // A press that closed the last message.
      const swallow = e => { e.preventDefault(); e.stopImmediatePropagation(); };
      const onKey = e => {
        const ch = e.key.length === 1 && /[A-Za-z0-9 .\-'!?&:]/.test(e.key);
        if (!ch && !["Enter", "Backspace", "Tab", "Escape"].includes(e.key)) return;
        swallow(e);
        if (e.repeat && e.key !== "Backspace") return;
        if (Date.now() - opened < 300) return;
        if (e.key === "Enter") { if (name.trim()) done(); else M.sfx && M.sfx("bump"); return; }
        if (e.key === "Backspace" || e.key === "Escape") { name = name.slice(0, -1); M.sfx && M.sfx("back"); return; }
        if (e.key === "Tab") { if (presets && presets.length) { pre = (pre + 1) % presets.length; name = presets[pre].slice(0, max); M.sfx && M.sfx("tick"); } return; }
        if (name.length < max) { name += e.key; M.sfx && M.sfx("tick"); }
      };
      const done = () => { removeEventListener("keydown", onKey, true); M.finish(L); res(name.trim().replace(/\s+/g, " ")); };
      const L = {
        t: 0,
        update(I) {
          if (this.t++ < 8) return;   // (the A press that closed the last message)
          if (I.hitR("up")) cy = (cy + rows.length) % (rows.length + 1); if (I.hitR("down")) cy = (cy + 1) % (rows.length + 1);
          if (I.hitR("left")) cx = (cx + 9) % 10; if (I.hitR("right")) cx = (cx + 1) % 10;
          if (I.hit("b")) { name = name.slice(0, -1); M.sfx && M.sfx("back"); }
          if (I.hit("start")) { if (name.trim()) done(); return; }
          if (I.hit("a")) {
            if (cy === rows.length) { const opt = cx < 4 ? "preset" : cx < 7 ? "del" : "ok"; if (opt === "ok") { if (name.trim()) done(); else M.sfx && M.sfx("bump"); } else if (opt === "del") name = name.slice(0, -1); else if (presets && presets.length) { name = presets[(presets.indexOf(name) + 1) % presets.length]; } return; }
            if (name.length < max) { name += rows[cy][cx]; M.sfx && M.sfx("tick"); }
          }
        },
        draw() {
          M.rect(0, 0, 240, 160, "#203050");
          M.box(8, 6, 224, 30); M.text(prompt, 18, 11);
          if (M.keyOn) M.rtext("TYPE IT  ENTER = OK", 222, 11, "#8090a8");
          M.text((name + "_".repeat(Math.max(0, max - name.length))).split("").join(" ").slice(0, max * 2), 18, 22, "#283040");
          M.box(8, 40, 224, 116);
          rows.forEach((r, y) => r.split("").forEach((ch, x) => { const px = 26 + x * 20, py = 48 + y * 13; if (x === cx && y === cy) M.rect(px - 4, py - 2, 14, 12, "#a8c8f0"); M.text(ch, px, py); }));
          const by = 48 + rows.length * 13 + 2, opts = [["PRESET", 0, 4], ["DEL", 4, 3], ["OK", 7, 3]];
          for (const [t, x0, w] of opts) { const sel = cy === rows.length && cx >= x0 && cx < x0 + w; if (sel) M.rect(22 + x0 * 20, by - 2, w * 20 - 4, 12, "#a8c8f0"); M.ctext(t, 22 + x0 * 20 + (w * 20 - 4) / 2, by); }
        },
      };
      addEventListener("keydown", onKey, true);
      M.push(L);
    });
  };

  /* ---------------- the start menu ---------------- */
  let lastMenu = 0;
  M.startMenu = async function () {
    for (;;) {
      const items = [];
      if (M.has("bacedex")) items.push("BACEDEX");
      if (M.G.party.length) items.push("BACEMON");
      items.push("BAG");
      if (M.questMenu) items.push("QUESTS");
      if (M.G.nuz && M.nuzMenu) items.push("RUN");   // a Nuzlocke run's rules, the areas used and the fallen
      items.push(M.G.name.toUpperCase(), "SAVE", "OPTIONS", "ONLINE", "EXIT");
      const r = await M.menu(items, { x: 164, y: 2, w: 74, i: Math.min(lastMenu, items.length - 1), start: true, rows: 9 });
      if (r < 0 || items[r] === "EXIT") return;
      lastMenu = r;
      const k = items[r];
      if (k === "BACEDEX") await M.dexMenu();
      else if (k === "BACEMON") { const done = await M.partyMenu({}); if (done === "close") return; }
      else if (k === "BAG") { const done = await M.bagMenu({}); if (done === "close") return; }
      else if (k === "SAVE") { if (await saveMenu()) return; }
      else if (k === "OPTIONS") await M.optionsMenu();
      else if (k === "QUESTS") await M.questMenu();
      else if (k === "RUN") { if (await M.nuzMenu() === "restart") return; }   // TRY AGAIN: the new run starts once the menu's closed
      else if (k === "ONLINE") await (M.onlineMenu ? M.onlineMenu() : M.say("Online features are loading..."));
      else await M.trainerCard();
    }
  };
  async function saveMenu() {
    const G = M.G, under = () => { M.box(4, 4, 150, 72); M.text(M.curMap() ? M.curMap().def.name || "" : "", 14, 12); M.text("Player", 14, 26); M.rtext(G.name, 144, 26); M.text("Badges", 14, 38); M.rtext(String(G.badges.length), 144, 38); M.text("BACedex", 14, 50); M.rtext(String(M.dexCount()), 144, 50); M.text("Time", 14, 62); M.rtext(M.playTime(G.ms), 144, 62); };
    const L = { update() {}, draw: under, invisible: false, passthrough: true }; M.layers.push(L); L._res = () => {};
    const ok = await M.yesno("Would you like to save the game?");
    if (ok) { M.save(); M.sfx && M.sfx("save"); await M.say("{p} saved the game."); }
    M.layers.splice(M.layers.indexOf(L), 1);
    return ok;
  }
  // no spoilers: a row with nothing in it yet is ??? ... unless every row you've started is full, then the next one shows
  const reveal = list => { const shown = list.map(r => r[1] > 0); if (list.every((r, k) => !shown[k] || r[1] >= r[2])) { const k = shown.indexOf(false); if (k >= 0) shown[k] = true; } return shown; };
  M.trainerCard = async function () {
    const G = M.G, c = M.completion && M.completion();
    // a Nuzlocke or Soul Link run has its own 100% (DATA.runCard, mon/nuzlocke.js): its own pages, after the card. A Soul Link's % is
    // the two of you averaged, and you can see your partner's card too (from what their game last told the link, mon/soullink.js)
    const n = G.nuz, run = n && M.nuzCard ? M.nuzCard() : null, live = !!(run && M.nuzOn && M.nuzOn());
    const t = run && n.mode === "soul" && M.nuzSoulTheirs ? M.nuzSoulTheirs(G) : null, tc = t ? DATA.runCardOf(t.card, n.won) : null;
    const rpct = run ? M.nuzRunPct(G) : 0, tname = t ? (t.name || "Partner") : "";
    const pages = ["card"].concat(t ? ["partner"] : [], run ? ["run"] : [], run && (run.champ || (tc && tc.champ)) ? ["runpost"] : [], c ? ["complete"] : [], c && c.champ && !live ? ["post"] : []);
    const gold = c && c.pct >= 100, rgold = !!(run && n.won), shown = c ? reveal(c.rows) : [], shownPost = c ? reveal(c.post) : [];
    const both = (a, b) => a.map((r, k) => [r[0], Math.max(r[1], b ? b[k][1] : 0), r[2]]);   // what either of you has (for the ??? rows)
    const shownRun = run ? reveal(both(run.rows, tc && tc.rows)) : [], shownRunPost = run ? reveal(both(run.post, tc && tc.post)) : [];
    const kind = run ? (n.mode === "soul" ? "SOUL LINK" : "NUZLOCKE") : "", RUNC = "#6a3a9a";
    const SHORT = { rematches: "Gym rematches", champAgain: "League again", stumberr: "Beat Stumberr", bacoffs: "BACoffs Cup", ranked: "Ranked 10 in a row", trials: "Old Call trials", mortimer: "Find Mortimer", showdown: "Host Showdown" };
    const val = (got, need) => need === 1 ? (got >= need ? "DONE" : "-") : Math.min(got, need) + "/" + need;
    const row = (label, got, need, y, vis) => {
      const done = got >= need;
      if (!vis) { M.text("???", 18, y, "#a8a090"); M.rtext("???", 222, y, "#a8a090"); return; }
      M.text(label, 18, y, done ? "#308030" : undefined);
      M.rtext(val(got, need), 222, y, done ? "#308030" : undefined);
    };
    // a Soul Link: you and your partner side by side
    const row2 = (label, a, b, need, y, vis) => {
      if (!vis) { M.text("???", 18, y, "#a8a090"); M.rtext("???", 184, y, "#a8a090"); M.rtext("???", 222, y, "#a8a090"); return; }
      M.text(label, 18, y, a >= need && b >= need ? "#308030" : undefined);
      M.rtext(val(a, need), 184, y, a >= need ? "#308030" : undefined); M.rtext(val(b, need), 222, y, b >= need ? "#308030" : undefined);
    };
    const head2 = y => { M.rtext("YOU", 184, y, "#806850"); M.rtext(fitW(tname.toUpperCase(), 34), 222, y, "#806850"); };
    const fitW = (s, w) => { if (M.textW(s) <= w) return s; while (s.length > 1 && M.textW(s + ".") > w) s = s.slice(0, -1); return s + "."; };
    const bar = (got, need, y, col) => { M.rect(18, y, 204, 6, "#d8d0c0"); M.rect(18, y, Math.round(204 * Math.min(got, need) / need), 6, col); };
    // how the run is going, in a line or two
    const runLines = () => {
      const lost = n.deaths ? n.deaths + " lost" : "nobody lost";
      if (n.won) return ["Won! " + (n.deaths ? n.deaths + " BACemon lost along the way." : "Not a single BACemon lost."), "Time: " + M.playTime(n.won.ms)];
      if (n.over) return ["Over: " + ({ wipe: "the whole team fainted", partner: "the linked team fell", quit: "the link was ended", retired: "you ended it" }[n.over.why] || "it ended") + ".", "Kept at " + rpct + "%, " + lost + "."];
      if (t && run.full) return ["You're at 100%! It's won together,", "once " + fitW(tname, 80) + " is too (" + tc.pct + "%)."];
      return ["In progress, " + lost + ".", t ? "You " + run.pct + "%, " + fitW(tname, 80) + " " + tc.pct + "%." : "Everything except the BACedex."];
    };
    const badgeRow = (have, y) => { for (let k = 0; k < 8; k++) { const h = have.includes(k); const x = 22 + k * 26; M.rect(x, y, 20, 18, h ? "#283040" : "#d8d0c0"); if (h) M.badgeIcon && M.badgeIcon(k, x + 2, y + 1); } };
    await M.push({
      page: 0,
      update(I) {
        if (I.hit("b") || I.hit("start")) { M.finish(this); return; }
        if (I.hit("a") || I.hit("right")) { if (this.page + 1 >= pages.length) { if (I.hit("a")) M.finish(this); return; } this.page++; M.sfx && M.sfx("move"); }
        if (I.hit("left") && this.page > 0) { this.page--; M.sfx && M.sfx("move"); }
      },
      draw() {
        const pg = pages[this.page], gl = pg === "complete" || pg === "post" || (pg === "card" && !run) ? gold : rgold;
        M.rect(0, 0, 240, 160, gl ? "#5a4410" : run ? "#2a1838" : "#203050");
        M.box(8, 8, 224, 144, { fill: gl ? "#fff4c8" : "#fdf6e0" });
        if (pages.length > 1) { const x0 = 120 - pages.length * 5 + 2; for (let k = 0; k < pages.length; k++) M.rect(x0 + k * 10, 146, 6, 3, k === this.page ? "#a04020" : "#c8c0b0"); }
        if (pg === "card") {
          M.text("BAC TRAINER CARD", 18, 16, "#a04020"); M.rtext("ID No. " + G.tid, 222, 16);
          M.text("NAME", 18, 34); M.text(G.name, 70, 34);
          M.text("MONEY", 18, 50); M.text("₵" + G.money.toLocaleString("en-US"), 70, 50);
          M.text("BACEDEX", 18, 66); M.text(String(M.dexCount()), 70, 66);
          M.text("TIME", 18, 82); M.text(M.playTime(G.ms), 70, 82);
          M.text("GOLDEN", 18, 98); M.text(String(Object.keys(G.dex.gold).length), 70, 98);
          if (run) { M.rtext(kind, 222, 76, RUNC); M.rtext(rpct + "%", 222, 88, rgold ? "#c89010" : RUNC); if (c) M.rtext(c.pct + "% COMPLETE", 222, 100, "#806850"); }
          else if (c) { M.rtext(c.pct + "%", 222, 98, gold ? "#c89010" : "#a04020"); M.rtext("COMPLETE", 222, 84, "#806850"); }
          M.ctx().drawImage(M.personC(G.look, "down", 0), 176, 30, 32, 40);
          if (M.cardSticker) M.cardSticker(198, 54);   // a BACopoly stamp unlocks it (mon/cross.js)
          M.text("BADGES", 18, 116);
          badgeRow(G.badges, 126);
          return;
        }
        if (pg === "partner") {   // your partner's Trainer Card, as their game last told the link
          M.text("LINKED TRAINER", 18, 16, RUNC); M.rtext(t.status === "invite" && !t.got ? "NOT JOINED YET" : "SOUL LINK", 222, 16, RUNC);
          M.text("NAME", 18, 34); M.text(fitW(tname, 96), 70, 34);
          M.text("CARD", 18, 50); M.text(tc.pct + "%", 70, 50, tc.full ? "#c89010" : RUNC);
          M.text("LOST", 18, 66); M.text(String(t.deaths | 0), 70, 66);
          M.text("AREAS", 18, 82); M.text(String(t.areas | 0), 70, 82);
          M.text("TOGETHER", 18, 98); M.text(rpct + "%", 84, 98, rgold ? "#c89010" : RUNC);
          if (t.look) M.ctx().drawImage(M.personC(t.look, "down", 0), 176, 30, 32, 40);
          else { M.rect(176, 30, 32, 40, "#e8e0d0"); M.ctext("?", 192, 44, "#a8a090"); }
          M.text("BADGES", 18, 116);
          badgeRow(t.bl || [], 126);
          return;
        }
        if (pg === "run") {
          M.text(kind + " RUN", 18, 16, RUNC); M.rtext(rpct + "%" + (t ? " TOGETHER" : ""), 222, 16, rgold ? "#c89010" : RUNC);
          bar(t ? run.got + Math.min(run.need, t.got | 0) : run.got, t ? run.need * 2 : run.need, 30, rgold ? "#e8b020" : "#9a5ad0");
          if (t) {
            head2(40);
            run.rows.forEach(([label, got, need], k) => row2(label, got, tc.rows[k][1], need, 52 + k * 11, shownRun[k]));
            runLines().forEach((ln, k) => M.text(ln, 18, 112 + k * 12, k ? "#806850" : RUNC));
            return;
          }
          run.rows.forEach(([label, got, need], k) => row(label, got, need, 42 + k * 12, shownRun[k]));
          runLines().forEach((ln, k) => M.text(ln, 18, 104 + k * 12, k ? "#806850" : RUNC));
          M.text(rgold ? "100%! All of it, as a Nuzlocke." : live ? (shownRun.includes(false) ? "More rows show up as you play." : "It only counts while the run is going.") : "The normal 100% is on its own page.", 18, 130, "#806850");
          return;
        }
        if (pg === "runpost") {
          M.text(kind + " POST-GAME", 18, 16, RUNC);
          if (t) {
            head2(28);
            run.post.forEach(([label, got, need, key], k) => row2(SHORT[key] || label, got, tc.post[k][1], need, 40 + k * 11, shownRunPost[k]));
            M.text(rgold ? "Everything. Together!" : shownRunPost.includes(false) ? "More rows show up as you play." : "Rematches are once a day.", 18, 130, "#806850");
            return;
          }
          run.post.forEach(([label, got, need], k) => row(label, got, need, 32 + k * 12, shownRunPost[k]));
          M.text(rgold ? "Everything. As a Nuzlocke!" : shownRunPost.includes(false) ? "More rows show up as you play." : "Rematches are once a day.", 18, 130, "#806850");
          return;
        }
        if (pg === "complete") {
          M.text("COMPLETION", 18, 16, "#a04020"); M.rtext(c.pct + "%", 222, 16, gold ? "#c89010" : "#a04020");
          bar(c.got, c.need, 30, gold ? "#e8b020" : "#48a048");
          c.rows.forEach(([label, got, need], k) => row(label, got, need, 44 + k * 14, shown[k]));
          M.text(gold ? "100%! You did literally everything." : run ? "The normal 100%. Not part of the run." : shown.includes(false) ? "More rows show up as you play." : "Every row full = 100%.", 18, 130, "#806850");
          return;
        }
        M.text("POST-GAME", 18, 16, "#a04020");
        c.post.forEach(([label, got, need], k) => row(label, got, need, 32 + k * 12, shownPost[k]));
        M.text(gold ? "Show Prof. Mortimer your card!" : shownPost.includes(false) ? "More rows show up as you play." : "Rematches are once a day.", 18, 130, "#806850");
      },
    });
  };

  /* ---------------- start-up ---------------- */
  M.boot = function () {
    const cv = document.getElementById("scr");
    M.start(cv);
    title();
  };
  M.title = title;
})();
