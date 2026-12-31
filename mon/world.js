/* ==========================================================================
   mon/world.js  |  BACemon: the overworld
   --------------------------------------------------------------------------
   Maps are rows of characters (LEGEND below says what each one is) plus lists
   of buildings, people, signs, items and doors. A map is drawn once into its
   own canvas when you walk in; water, flowers and tall grass are animated on top.
   Moving is tile by tile (16 px). Maps can join at their edges (conn) so towns
   and routes scroll into each other with no loading.
   The story (story.js) uses the S.* helpers at the bottom to script events.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, T = 16;
  const MAPS = M.MAPS = {};       // map definitions (story.js fills this in)
  const built = {};               // built maps by id
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPP = { up: "down", down: "up", left: "right", right: "left" };
  M.DIRS = DIRS;

  /* ---------------- what each map character is ----------------
     t: tile picture (or a function of x,y), solid, enc (wild BACemon here), water, ledge, cut/smash/push (field moves), sign, counter (talk across it) */
  const gv = (x, y) => "grass" + ["", "1", "2", "3"][((x * 7 + y * 13) ^ (x * y)) & 3];
  const LEGEND = {
    ".": { t: gv }, ",": { t: "grass1" }, '"': { t: "tall", enc: "grass" }, "=": { t: "path" }, ":": { t: "sand" },
    T: { t: "tree", solid: 1 }, t: { t: "shrub", solid: 1, cut: 1 }, o: { t: "rock", solid: 1, smash: 1 }, O: { t: "boulder", solid: 1, push: 1, under: "path" },
    "~": { t: "water", water: 1, enc: "water" }, L: { t: "ledge", ledge: 1 }, f: { t: "flower" }, y: { t: "flowerY" }, F: { t: "fence", solid: 1 },
    S: { t: "sign", solid: 1, sign: 1 }, M: { t: "mailbox", solid: 1, sign: 1 }, "#": { t: gv, solid: 1 }, B: { t: "bridge" }, K: { t: "cliff", solid: 1 },
    D: { t: "dock" }, "^": { t: "cliffTop", solid: 1 }, P: { t: "parkTile" }, j: { t: "track", solid: 1 }, n: { t: "snow" }, N: { t: "snowTall", enc: "grass" },
    // caves
    c: { t: "cfloor" }, C: { t: "cwall", solid: 1 }, r: { t: "crock", solid: 1, smash: 1 }, R: { t: "cboulder", solid: 1, push: 1, under: "cfloor" }, h: { t: "ladder" }, w: { t: "cwater", water: 1, enc: "water" }, e: { t: "cfloorTall", enc: "cave" },
    // indoors
    _: { t: "floor" }, "-": { t: "tilef" }, W: { t: "wall", solid: 1 }, I: { t: "wallWin", solid: 1 }, k: { t: "counter", solid: 1, counter: 1 }, Q: { t: "shelf", solid: 1 },
    b: { t: "bed", solid: 1 }, v: { t: "tv", solid: 1 }, p: { t: "pc", solid: 1, pc: 1 }, A: { t: "plant", solid: 1 }, X: { t: "mat" }, U: { t: "stairsUp" }, u: { t: "stairsDown" },
    H: { t: "healer", solid: 1, counter: 1 }, q: { t: "table", solid: 1 }, x: { t: "rug" }, G: { t: "gymFloor" }, g: { t: "gymTile" }, s: { t: "statue", solid: 1, sign: 1 },
    m: { t: "martShelf", solid: 1 }, l: { t: "labMachine", solid: 1 }, " ": { t: "void", solid: 1 }, Z: { t: "sky", solid: 1 }, z: { t: "skyGrass" },
    a: { t: "arena" }, E: { t: "carpetRed" }, Y: { t: "carpetGold" }, V: { t: "marble" }, i: { t: "pillar", solid: 1 }, J: { t: "trainSeat", solid: 1 }, d: { t: "trainFloor" }, "%": { t: "trainWall", solid: 1 },
    "@": { t: "toxic", enc: "cave" }, "&": { t: "wacFloor" }, "*": { t: "wacWall", solid: 1 }, "+": { t: "ice", ice: 1 }, "|": { t: "fenceV", solid: 1 }, "!": { t: "crack" },
  };
  M.LEGEND = LEGEND;
  const ANIM = new Set(["water", "flower", "flowerY", "tall", "cwater", "toxic", "sky", "snowTall"].concat(ART.ANIM_TILES || []));
  M.ANIM = ANIM;

  /* ---------------- building a map ---------------- */
  function build(id) {
    if (built[id]) return built[id];
    const def = MAPS[id]; if (!def) throw new Error("no map " + id);
    const rows = def.rows, h = rows.length, w = Math.max(...rows.map(r => r.length));
    const leg = Object.assign({}, LEGEND, def.legend || {});
    const map = { id, def, w, h, tile: new Array(w * h), info: new Array(w * h), solid: new Uint8Array(w * h), warps: {}, signs: {}, doors: {}, anim: [], npcs: [], items: [], name: def.name || "", outdoor: def.outdoor !== false };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || (map.outdoor ? "T" : " "), L = leg[ch] || LEGEND["."];
      const t = typeof L.t === "function" ? L.t(x, y) : L.t;
      const k = y * w + x; map.tile[k] = t; map.info[k] = L; map.solid[k] = L.solid ? 1 : 0;
      if (ANIM.has(t)) map.anim.push([x, y]);
    }
    for (const s of def.signs || []) map.signs[s.x + "," + s.y] = s;
    for (const wp of def.warps || []) map.warps[wp.x + "," + wp.y] = wp;
    // buildings: solid, with a door on the bottom row
    map.blds = [];
    for (const b of def.blds || []) {
      if (b.when && !b.when()) continue;
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) map.solid[y * w + x] = 1;
      const dx = b.x + (b.door !== undefined ? b.door : Math.floor(b.w / 2)), dy = b.y + b.h - 1;
      if (b.to) map.doors[dx + "," + dy] = { to: b.to, x: b.tx, y: b.ty, dir: "up", lock: b.lock };
      map.blds.push(b);
    }
    // the picture of everything that doesn't move
    const c = document.createElement("canvas"); c.width = w * T; c.height = h * T;
    const x2 = c.getContext("2d");
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = map.tile[y * w + x], L = map.info[y * w + x];
      if (L.under) x2.drawImage(M.tileC(L.under), x * T, y * T);
      if (t && !ANIM.has(t)) x2.drawImage(M.tileC(t), x * T, y * T);
    }
    // animated tiles under a building are drawn once, still, so the building covers them
    map.anim = map.anim.filter(([ax, ay]) => { const under = map.blds.some(b => ax >= b.x && ax < b.x + b.w && ay >= b.y && ay < b.y + b.h); if (under) x2.drawImage(M.tileC(map.tile[ay * w + ax], 0), ax * T, ay * T); return !under; });
    if (M.paths) M.paths(map, x2);   // soft edges where path meets grass
    for (const b of map.blds) {
      const img = M.getc("b:" + JSON.stringify(b), () => ART.building(b.w, b.h, b));
      x2.drawImage(img, b.x * T, b.y * T);
      if (b.deco) b.deco(x2, b.x * T, b.y * T);
    }
    if (def.paint) def.paint(x2, map);
    map.canvas = c;
    built[id] = map;
    const saved = M.G && M.G.tiles && M.G.tiles[id];
    if (saved) for (const k in saved) { const [sx, sy] = k.split(",").map(Number); if (inb(map, sx, sy)) setTile(map, sx, sy, saved[k]); }
    return map;
  }
  // a tile change that stays changed (saved with the game), like a gap you filled with a boulder
  M.setTileSave = function (m, x, y, ch) { const G = M.G; G.tiles = G.tiles || {}; (G.tiles[m.id] = G.tiles[m.id] || {})[x + "," + y] = ch; setTile(m, x, y, ch); };
  M.build = build;
  M.rebuild = id => { delete built[id]; };
  const inb = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h;
  const tileAt = (m, x, y) => (inb(m, x, y) ? m.tile[y * m.w + x] : null);
  const infoAt = (m, x, y) => (inb(m, x, y) ? m.info[y * m.w + x] : null);
  M.tileAt = tileAt; M.infoAt = infoAt;
  function setTile(m, x, y, ch) { setInfo(m, x, y, (m.def.legend && m.def.legend[ch]) || LEGEND[ch]); }
  function setInfo(m, x, y, L) {
    const k = y * m.w + x;
    m.tile[k] = typeof L.t === "function" ? L.t(x, y) : L.t; m.info[k] = L; m.solid[k] = L.solid ? 1 : 0;
    const x2 = m.canvas.getContext("2d");
    x2.drawImage(M.tileC(gv(x, y)), x * T, y * T);
    if (L.under) x2.drawImage(M.tileC(L.under), x * T, y * T);
    if (m.tile[k] && !ANIM.has(m.tile[k])) x2.drawImage(M.tileC(m.tile[k]), x * T, y * T);
  }
  M.setTile = setTile;

  /* ---------------- the player and other people ---------------- */
  const P = M.P = { x: 0, y: 0, dir: "down", moving: 0, ox: 0, oy: 0, step: 0, run: false, surf: false, jump: 0, turnT: 0 };
  let cur = null;   // the map you're on
  M.curMap = () => cur;
  function ent(o) { return Object.assign({ x: 0, y: 0, dir: "down", moving: 0, ox: 0, oy: 0, step: 0, emote: null, emoteT: 0, hidden: false, wt: 60 + Math.floor(Math.random() * 120) }, o); }
  M.ent = ent;
  function loadNpcs(m) {
    m.npcs = [];
    for (const n of m.def.npcs || []) {
      if (n.show && !M.flag(n.show)) continue;
      if (n.hide && M.flag(n.hide)) continue;
      if (n.when && !n.when()) continue;
      const e = ent(Object.assign({}, n)); e.home = [n.x, n.y]; m.npcs.push(e);
    }
    m.items = (m.def.items || []).filter(it => !M.flag("it:" + m.id + ":" + it.x + ":" + it.y));
  }

  /* ---------------- moving to another map ---------------- */
  M.enter = async function (id, x, y, dir, o) {
    o = o || {};
    if (!o.instant) { M.busy++; await M.fade(true, 10); }
    if (MAPS[id] && MAPS[id].resetOnEnter && (!cur || cur.id !== id)) delete built[id];
    const nb = build(id);
    if (cur && cur.outdoor && !nb.outdoor) M.G.lastOut = { map: cur.id, x: P.x, y: P.y };
    cur = nb; loadNpcs(cur);
    P.x = x; P.y = y; P.dir = dir || P.dir; P.moving = 0; P.ox = P.oy = 0; P.jump = 0;
    if (P.surf && !(infoAt(cur, x, y) || {}).water) P.surf = false;
    const G = M.G; G.map = id; G.x = x; G.y = y; G.dir = P.dir;
    if (cur.def.outdoor !== false && cur.def.town) { G.visited = G.visited || {}; G.visited[id] = 1; }
    M.music && M.music(cur.def.music || "route1");
    M.showName(cur.def.name);
    M.scene = M.overworld;
    // places with speakers sometimes play one of the BAC songs from music/ (8-bit), instead of the usual music
    const rd = cur.def.radio;
    if (rd && M.ambientSong && (!rd.when || rd.when())) {
      const here = cur;
      M.ambientSong(rd.songs, { chance: rd.chance, map: here.id, fallback: here.def.music }).then(n => { if (n && cur === here) M.nowPlaying((rd.label || "Now playing") + ": " + n); });
    }
    if (!o.instant) { await M.fade(false, 10); M.busy--; }
    if (M.viewOnly) return;   // (the admins' save viewer: just look)
    if (cur.def.onEnter) await runScript(cur.def.onEnter);
    M.autosave && M.autosave();
  };
  let nameT = 0, nameS = "", npT = 0, npS = "";
  M.showName = n => { if (n && n !== nameS) { nameS = n; nameT = 110; } };
  M.nowPlaying = s => { npS = s; npT = 200; };

  /* ---------------- walking ---------------- */
  function walkable(m, x, y, who, dir) {
    if (!inb(m, x, y)) {
      // the edge: allowed if a map joins on that side
      const c = edgeConn(m, x, y); if (!c) return false;
      const nm = build(c.map); return walkable(nm, c.x, c.y, who, dir);
    }
    const k = y * m.w + x, L = m.info[k];
    if (m.solid[k]) return false;
    if (L.ledge) return false;
    if (L.water && !(who === P && P.surf)) return false;
    if (!L.water && who === P && P.surf && L.solid) return false;
    if (who !== P && (L.water || L.ledge)) return false;
    for (const n of m.npcs) if (!n.hidden && ((n.x === x && n.y === y) || (n.moving && n.x + DIRS[n.dir][0] === x && n.y + DIRS[n.dir][1] === y))) return false;
    if (who !== P && P.x === x && P.y === y) return false;
    if (who !== P && P.moving && P.x + DIRS[P.dir][0] === x && P.y + DIRS[P.dir][1] === y) return false;
    if (m.items.some(it => it.x === x && it.y === y && !it.hidden)) return false;
    return true;
  }
  function edgeConn(m, x, y) {
    const C = m.def.conn || {};
    if (y < 0 && C.n) { const nm = build(C.n.map); return { map: C.n.map, x: x - (C.n.off || 0), y: nm.h + y, side: "n" }; }
    if (y >= m.h && C.s) return { map: C.s.map, x: x - (C.s.off || 0), y: y - m.h, side: "s" };
    if (x < 0 && C.w) { const nm = build(C.w.map); return { map: C.w.map, x: nm.w + x, y: y - (C.w.off || 0), side: "w" }; }
    if (x >= m.w && C.e) return { map: C.e.map, x: x - m.w, y: y - (C.e.off || 0), side: "e" };
    return null;
  }
  function tryMove(dir) {
    const [dx, dy] = DIRS[dir], nx = P.x + dx, ny = P.y + dy;
    P.dir = dir;
    // jumping down a ledge
    const L = infoAt(cur, nx, ny);
    if (L && L.ledge && dir === (L.ledge === 1 ? "down" : L.ledge) && walkable(cur, nx + dx, ny + dy, P, dir)) { P.moving = 1; P.jump = 32; P.tx = nx + dx; P.ty = ny + dy; M.sfx && M.sfx("jump"); return; }
    // parkour: jump over a one-tile gap in any direction
    if (L && L.gap && walkable(cur, nx + dx, ny + dy, P, dir) && !(infoAt(cur, nx + dx, ny + dy) || {}).gap) { P.moving = 1; P.jump = 32; P.tx = nx + dx; P.ty = ny + dy; M.sfx && M.sfx("jump"); return; }
    // doors
    const door = cur.doors[nx + "," + ny];
    if (door && dir === "up") { const lk = door.lock && door.lock(); if (lk) { M.sfx && M.sfx("bump"); if (typeof lk === "string") M.run(() => S.say(lk)); return; } M.sfx && M.sfx("door"); warpTo(door); return; }
    if (!walkable(cur, nx, ny, P, dir)) { if (M.frame - (P.bumpT || 0) > 20) { M.sfx && M.sfx("bump"); P.bumpT = M.frame; } P.step++; return; }
    P.moving = 1; P.tx = nx; P.ty = ny;
  }
  async function warpTo(w) {
    M.busy++;
    // doors carry their landing spot in x,y; map warps sit at x,y and land at tx,ty
    try { await M.enter(w.to, w.tx !== undefined ? w.tx : w.x, w.ty !== undefined ? w.ty : w.y, w.dir || P.dir); }
    finally { M.busy--; }
  }
  M.warpTo = warpTo;
  // called when a step finishes
  async function arrived() {
    if (cur.npcs) checkTrainers();
    const w = cur.warps[P.x + "," + P.y];
    if (w) { M.sfx && M.sfx(w.sfx || "door"); await warpTo(w); return; }
    const L = infoAt(cur, P.x, P.y);
    if (P.surf && L && !L.water) P.surf = false;
    const G = M.G; G.steps = (G.steps || 0) + 1;
    if (M.busy <= 1 && M.dailyAt && M.dailyAt(cur.id, P.x, P.y)) { await runScript(M.dailyPick); return; }   // walked onto today's golden bagel (mon/cross.js), not during a cutscene
    if (G.repel > 0) { G.repel--; if (!G.repel) { M.busy++; await M.say("The Do Not Disturb wore off."); M.busy--; } }
    for (const tr of cur.def.triggers || []) {
      if (P.x >= tr.x && P.x < tr.x + (tr.w || 1) && P.y >= tr.y && P.y < tr.y + (tr.h || 1) && (!tr.flag || !M.flag(tr.flag)) && (!tr.when || tr.when())) { await runScript(tr.run, tr); return; }
    }
    if (L && (L.ice || L.belt)) { P.force = L.belt || P.dir; return; }   // ice keeps you sliding, belts carry you
    if (L && L.enc && !M.trainerSpotted) maybeWild(L.enc);
  }
  function maybeWild(kind) {
    const wild = cur.def.wild && cur.def.wild[kind]; if (!wild) return;
    const rate = wild.rate || (kind === "water" ? 8 : 10);
    if (Math.random() * 100 >= rate) return;
    const pick = M.pickWild(wild); if (!pick) return;
    const lead = M.G.party.find(m => m.hp > 0);
    if (M.G.repel > 0 && lead && lead.lv > pick.lv) return;
    runScript(() => M.S.wild(pick.id, pick.lv, { random: true }));   // (random: a Soul Link tells grass and water apart from one-of-a-kind encounters)
  }
  M.pickWild = function (wild) {
    const tot = wild.mons.reduce((a, m) => a + m[1], 0); let r = Math.random() * tot;
    for (const [id, wt, lo, hi] of wild.mons) { r -= wt; if (r < 0) { const a = lo || wild.lv[0], b = hi || wild.lv[1]; return { id, lv: a + Math.floor(Math.random() * (b - a + 1)) }; } }
    return null;
  };

  /* ---------------- trainers spotting you ---------------- */
  function checkTrainers() {
    // this runs inside the arrival script, which counts as 1 busy; anything more means a cutscene is moving you
    if (M.busy > 1 || M.trainerSpotted) return;
    for (const n of cur.npcs) {
      if (!n.trainer || n.hidden || (M.flag("tr:" + n.trainer.id) && !M.readyFor(n.trainer))) continue;
      const [dx, dy] = DIRS[n.dir], range = n.sight !== undefined ? n.sight : 4;
      for (let k = 1; k <= range; k++) {
        const x = n.x + dx * k, y = n.y + dy * k;
        if (x === P.x && y === P.y) { M.trainerSpotted = true; runScript(() => spotted(n, k)); return; }
        if (!inb(cur, x, y) || cur.solid[y * cur.w + x]) break;
        if (cur.npcs.some(o => o !== n && !o.hidden && o.x === x && o.y === y)) break;
      }
    }
  }
  M.readyFor = tr => !!(M.G && M.G.ready && M.G.ready[tr.id] && M.G.readyMap === (cur && cur.id));
  async function spotted(n, dist) {
    M.music && M.music(n.trainer.music || "spotted");
    n.emote = "!"; n.emoteT = 40; M.sfx && M.sfx("spot"); await M.wait(40);
    const steps = dist - 1; for (let i = 0; i < steps; i++) await S.walk(n, n.dir);
    P.dir = OPP[n.dir];
    M.trainerSpotted = false;
    await trainerTalk(n);
  }
  async function trainerTalk(n) {
    const tr = n.trainer;
    if (M.flag("tr:" + tr.id)) {
      if (M.readyFor(tr) && M.rematchOf) {   // they picked up a Callback: same trainer, stronger team
        const t2 = M.rematchOf(tr); await S.say(t2.intro, n);
        const r = await S.battle(t2, n);
        if (r === "win") { delete M.G.ready[tr.id]; if (tr.after) await S.say(tr.after, n); }
        return r;
      }
      if (tr.after) await S.say(tr.after, n); return;
    }
    if (tr.intro) await S.say(tr.intro, n);
    const r = await S.battle(tr, n);
    if (r === "win") { M.setFlag("tr:" + tr.id); if (tr.onWin) await runScript(tr.onWin); }
    return r;
  }
  M.trainerTalk = trainerTalk;
  // the person standing in front of you (for battles started from a script)
  M.facingNpc = () => { const [dx, dy] = DIRS[P.dir]; return cur && cur.npcs.find(o => !o.hidden && o.x === P.x + dx && o.y === P.y + dy) || null; };

  /* ---------------- pressing A ---------------- */
  async function interact() {
    const [dx, dy] = DIRS[P.dir]; let x = P.x + dx, y = P.y + dy;
    let L = infoAt(cur, x, y);
    let n = cur.npcs.find(o => !o.hidden && o.x === x && o.y === y);
    if (!n && L && L.counter) { x += dx; y += dy; n = cur.npcs.find(o => !o.hidden && o.x === x && o.y === y); }   // talk across a counter
    if (n) {
      if (n.moving) return;
      if (!n.still) n.dir = OPP[P.dir];
      if (n.trainer && (!M.flag("tr:" + n.trainer.id) || M.readyFor(n.trainer))) { await trainerTalk(n); return; }
      if (n.trainer && n.trainer.after && !n.talk) { await S.say(n.trainer.after, n); return; }
      if (typeof n.talk === "function") await n.talk(n);
      else if (Array.isArray(n.talk)) { for (const s of n.talk) await S.say(s, n); }
      else if (n.talk) await S.say(n.talk, n);
      return;
    }
    x = P.x + dx; y = P.y + dy; L = infoAt(cur, x, y);
    if (M.dailyAt && (M.dailyAt(cur.id, x, y) || M.dailyAt(cur.id, P.x, P.y))) { await M.dailyPick(); return; }   // today's golden bagel (mon/cross.js)
    const it = cur.items.find(o => o.x === x && o.y === y && !o.hidden);
    if (it) { await pickUp(it); return; }
    const hid = (cur.def.hidden || []).find(o => o.x === x && o.y === y && !M.flag("it:" + cur.id + ":" + x + ":" + y));
    if (hid) { await pickUp(hid); return; }
    // standing right on top of a hidden item counts too (the Bagel Detector says "under your feet")
    const hidHere = (cur.def.hidden || []).find(o => o.x === P.x && o.y === P.y && !M.flag("it:" + cur.id + ":" + P.x + ":" + P.y));
    if (hidHere) { await pickUp(hidHere); return; }
    const sg = cur.signs[x + "," + y];
    if (sg) { if (typeof sg.text === "function") await sg.text(); else await S.say(sg.text); return; }
    if (L && L.say) { const t = typeof L.say === "function" ? L.say(x, y) : L.say; for (const line of [].concat(t)) await S.say(line); return; }
    const bd = (cur.blds || []).find(b => b.say && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    if (bd) { const t = typeof bd.say === "function" ? bd.say() : bd.say; for (const line of [].concat(t)) await S.say(line); return; }
    if (L && L.pc) { await M.pcMenu(); return; }
    if (L && L.sign && L.t === "statue") { await S.say("A statue of the Gym Leader. Winning trainers:\n" + M.G.name + (M.G.badges && M.G.badges.length ? "" : "... not yet!")); return; }
    if (L && L.water && !P.surf) {
      if (!M.has("onesie")) { await S.say("The water is deep blue. Wish you could swim..."); return; }
      if (await M.yesno("The water is deep. Put on the Shark Onesie and swim?")) { P.surf = true; await S.walkP(P.dir, true); }
      return;
    }
    if (L && L.cut) { if (M.has("shears")) { if (await M.yesno("This tree looks like it could use a haircut. Use the Barber Shears?")) { M.sfx && M.sfx("cut"); setTile(cur, x, y, cur.outdoor ? "." : "c"); } } else await S.say("This tree could use a haircut."); return; }
    if (L && L.smash) { if (M.has("pickaxe")) { if (await M.yesno("It's a cracked rock. Use the Pickaxe?")) { M.sfx && M.sfx("smash"); setTile(cur, x, y, cur.outdoor ? "=" : "c"); if (Math.random() < 0.3 && cur.def.wild && cur.def.wild.rock) { const p = M.pickWild(cur.def.wild.rock); if (p) M.S.wild(p.id, p.lv, { random: true }); } } } else await S.say("A cracked rock. A pickaxe could break it."); return; }
    if (L && L.push) {
      if (!M.has("grip")) { await S.say("It's a big boulder. It won't budge."); return; }
      const bx = x + dx, by = y + dy, nb = infoAt(cur, bx, by), k0 = y * cur.w + x, k1 = by * cur.w + bx;
      // the ground a boulder covers comes back when it moves off (a boulder that started there sits on its legend's "base")
      cur.under = cur.under || {};
      const leg = ch => (cur.def.legend && cur.def.legend[ch]) || LEGEND[ch];
      const under0 = cur.under[k0] || leg(L.base || (L.under === "cfloor" ? "c" : "="));
      if (nb && nb.hole && !cur.npcs.some(o => o.x === bx && o.y === by)) {
        M.sfx && M.sfx("smash"); setInfo(cur, x, y, under0); delete cur.under[k0]; M.setTileSave(cur, bx, by, nb.fill || "=");
        await S.say(nb.fillSay || "The boulder dropped into the gap and filled it in!");
        if (cur.def.onFill) await cur.def.onFill(bx, by);
        return;
      }
      if (nb && !cur.solid[k1] && !nb.water && !nb.ledge && !nb.hole && !cur.npcs.some(o => o.x === bx && o.y === by) && !(P.x === bx && P.y === by)) {
        M.sfx && M.sfx("push");
        const under1 = cur.info[k1];
        setInfo(cur, x, y, under0); delete cur.under[k0];
        setInfo(cur, bx, by, L); cur.under[k1] = under1;
        if (cur.def.onPush) await cur.def.onPush(bx, by);
      } else await S.say("The boulder won't move that way.");
      return;
    }
    if (cur.def.onA) await cur.def.onA(x, y);
  }
  async function pickUp(it) {
    const key = "it:" + cur.id + ":" + it.x + ":" + it.y;
    if (it.mon) { M.setFlag(key); cur.items = cur.items.filter(o => o !== it); await S.say("It's... a bagel? Wait, it moved!"); await M.S.wild(it.mon, it.lv || 20); return; }
    M.setFlag(key); cur.items = cur.items.filter(o => o !== it);
    await S.give(it.item, it.n || 1, { found: true });
  }

  /* ---------------- each frame ---------------- */
  M.overworld = {
    update(I) {
      // people and step timers keep going even while a menu is open
      for (const n of (cur && cur.npcs) || []) moveEnt(n);
      if (cur && !M.busy && !M.layers.some(L => !L.passthrough)) for (const n of cur.npcs) wander(n);
      stepPlayer();
      if (nameT > 0) nameT--;
      if (npT > 0) npT--;
      if (queued.length && !M.busy && !P.moving && !M.layers.some(L => !L.passthrough)) { runScript(queued.shift()); return; }
      if (P.force && !P.moving && !M.busy) { const d = P.force, [fx, fy] = DIRS[d]; P.force = null; if (walkable(cur, P.x + fx, P.y + fy, P, d)) { P.run = false; tryMove(d); return; } }
      if (!I || M.busy || P.moving) return;
      if (I.hit("start")) { M.sfx && M.sfx("menu"); runScript(() => M.startMenu()); return; }
      if (I.hit("select") && M.G.reg) { runScript(() => M.useRegistered()); return; }
      if (I.hit("a")) { runScript(interact); return; }
      const k = ["up", "down", "left", "right"].find(k => I.held(k));
      if (!k) { P.turnT = 0; return; }
      // a map with flip set turns the controls upside down (kiqsk's Down Under cave): the key you hold and the way you go are opposite
      const fl = cur.def.flip, d = fl && (typeof fl !== "function" || fl()) ? OPP[k] : k;
      P.run = I.held("b") && M.has("shoes") && !P.surf;
      if (d !== P.dir && I.hit(k) && !P.wasMoving) { P.dir = d; P.turnT = 6; return; }
      if (P.turnT > 0) { P.turnT--; if (I.held(k)) return; }
      tryMove(d);
    },
    draw() { drawWorld(); },
  };
  function stepPlayer() {
    if (!P.moving) { P.wasMoving = false; return; }
    const sp = P.jump ? 2 : P.run ? 2 : P.surf ? 2 : 1;
    P.moving += sp;
    const [dx, dy] = DIRS[P.dir], dist = P.jump ? 32 : 16;
    const t = Math.min(P.moving - 1, dist);
    P.ox = dx * t; P.oy = dy * t;
    if (P.moving - 1 >= dist) {
      P.moving = 0; P.ox = P.oy = 0; P.step++; P.wasMoving = true;
      const nx = P.jump ? P.tx : P.x + dx, ny = P.jump ? P.ty : P.y + dy; P.jump = 0;
      if (!inb(cur, nx, ny)) {   // crossed into the next map
        const c = edgeConn(cur, nx, ny);
        if (c) { cur = build(c.map); loadNpcs(cur); M.G.map = c.map; M.music && M.music(cur.def.music || "route1"); M.showName(cur.def.name); P.x = c.x; P.y = c.y; if (cur.def.onEnter) runScript(cur.def.onEnter); }
      } else { P.x = nx; P.y = ny; }
      M.G.x = P.x; M.G.y = P.y; M.G.dir = P.dir;
      runScript(arrived, null, true);
    }
  }
  function moveEnt(n) {
    if (n.emoteT > 0 && --n.emoteT === 0) n.emote = null;
    if (!n.moving) return;
    if (!DIRS[n.dir]) { n.moving = 0; if (n._res) { const r = n._res; n._res = null; r(); } return; }
    n.moving += n.speed || 1;
    const [dx, dy] = DIRS[n.dir], t = Math.min(n.moving - 1, 16);
    n.ox = dx * t; n.oy = dy * t;
    if (n.moving - 1 >= 16) { n.moving = 0; n.ox = n.oy = 0; n.x += dx; n.y += dy; n.step++; if (n._res) { const r = n._res; n._res = null; r(); } }
  }
  function wander(n) {
    if (n.moving || n.hidden || (n.move !== "wander" && n.move !== "turn")) return;
    if (--n.wt > 0) return;
    n.wt = 60 + Math.floor(Math.random() * 140);
    const d = ["up", "down", "left", "right"][Math.floor(Math.random() * 4)];
    n.dir = d;
    if (n.move === "turn") return;
    const [dx, dy] = DIRS[d], nx = n.x + dx, ny = n.y + dy, r = n.range || 2;
    if (Math.abs(nx - n.home[0]) > r || Math.abs(ny - n.home[1]) > r) return;
    if (walkable(cur, nx, ny, n, d) && !(P.moving && P.tx === nx && P.ty === ny)) n.moving = 1;
  }

  /* ---------------- drawing ---------------- */
  function drawWorld() {
    if (!cur) return;
    const ctx = M.ctx();
    const ppx = P.x * T + P.ox, ppy = P.y * T + P.oy;
    // M.shakeT > 0 shakes the screen (stampedes, coasters, big crashes)
    const shk = M.shakeT > 0 ? (M.shakeT-- & 2 ? 2 : -2) : 0;
    const camX = Math.round(ppx - 112) + shk, camY = Math.round(ppy - 72) + (shk ? (M.shakeT & 4 ? 1 : -1) : 0);
    // what's outside the map: trees outside, black inside
    const x0 = Math.floor(camX / T), y0 = Math.floor(camY / T);
    const bord = cur.def.border || (cur.outdoor ? "tree" : null);
    const conns = cur.def.conn || {};
    for (let y = y0; y <= y0 + 11; y++) for (let x = x0; x <= x0 + 15; x++) {
      if (inb(cur, x, y)) continue;
      const c = edgeConn(cur, x, y);
      if (c) continue;
      const bt = typeof bord === "function" ? bord(x, y) : bord;
      if (bt) ctx.drawImage(M.tileC(bt), x * T - camX, y * T - camY);
    }
    // joined maps
    for (const side in conns) {
      const c = conns[side], nm = build(c.map);
      let ox = 0, oy = 0;
      if (side === "n") { ox = (c.off || 0) * T; oy = -nm.h * T; } else if (side === "s") { ox = (c.off || 0) * T; oy = cur.h * T; }
      else if (side === "w") { ox = -nm.w * T; oy = (c.off || 0) * T; } else if (side === "e") { ox = cur.w * T; oy = (c.off || 0) * T; }
      ctx.drawImage(nm.canvas, ox - camX, oy - camY);
      drawAnim(nm, ox - camX, oy - camY);
    }
    ctx.drawImage(cur.canvas, -camX, -camY);
    drawAnim(cur, -camX, -camY);
    // people, items and you, back to front
    const list = [];
    for (const it of cur.items) if (!it.hidden) list.push({ y: it.y * T, d: () => drawItemBall(it.x * T - camX, it.y * T - camY) });
    const gb = M.dailyItem && M.dailyItem(cur.id); if (gb) list.push({ y: gb.y * T - 1, d: () => gb.draw(gb.x * T - camX, gb.y * T - camY) });   // today's golden bagel (mon/cross.js)
    for (const n of cur.npcs) if (!n.hidden) list.push({ y: n.y * T + n.oy, d: () => drawEnt(n, camX, camY) });
    list.push({ y: ppy, d: () => drawPlayer(camX, camY) });
    list.sort((a, b) => a.y - b.y).forEach(o => o.d());
    if (cur.def.overlay) cur.def.overlay(ctx, camX, camY);
    // the name of the place, for a moment
    // some places are dark (a power outage, night)
    const tint = cur.def.tint && cur.def.tint(); if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, 240, 160); }
    // pitch-dark places: you only see a circle around yourself, with a stepped edge like old cave games
    const dark = typeof cur.def.dark === "function" ? cur.def.dark() : cur.def.dark;
    if (dark) ctx.drawImage(M.getc("dark:" + dark, () => darkMask(dark)), 0, 0);
    if (npT > 0 && npS) {   // a little "now playing" note in the corner
      const w = M.textW(npS) + 26, x = 240 - w - 2 + (npT > 188 ? (npT - 188) * 12 : npT < 12 ? (12 - npT) * 12 : 0), y = 140;
      M.box(x, y, w, 18, { mid: "#f8f8f8" }); const nx = x + 7, ny = y + 5;
      M.rect(nx + 3, ny, 1, 7, "#283040"); M.rect(nx + 3, ny, 4, 1, "#283040"); M.rect(nx + 6, ny, 1, 5, "#283040"); M.rect(nx + 1, ny + 6, 3, 2, "#283040"); M.rect(nx + 4, ny + 4, 3, 2, "#283040");
      M.text(npS, x + 19, y + 4);
    }
    if (nameT > 0 && nameS) {
      const w = M.textW(nameS) + 20, y = nameT > 100 ? -(nameT - 100) * 2 : nameT < 12 ? -(12 - nameT) * 2 : 0;
      M.box(2, 2 + y, w, 20); M.text(nameS, 12, 8 + y);
    }
  }
  function darkMask(r) {
    const im = ART.mk(240, 160), cx = 120, cy = 78;
    for (let y = 0; y < 160; y++) for (let x = 0; x < 240; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d < r) continue;
      const a = d < r + 6 ? ((x + y) % 2 ? 0 : 200) : d < r + 12 ? 200 : 246;
      if (a) ART.px(im, x, y, [8, 6, 16, a]);
    }
    return im;
  }
  function drawAnim(m, ox, oy) {
    const ctx = M.ctx(), fr = Math.floor(M.frame / 24) % 2;
    for (const [x, y] of m.anim) {
      const sx = x * T + ox, sy = y * T + oy; if (sx < -16 || sy < -16 || sx > 240 || sy > 160) continue;
      const t = m.tile[y * m.w + x]; if (!t) continue;
      ctx.drawImage(M.tileC(t, t === "tall" || t === "snowTall" ? 0 : fr), sx, sy);
    }
  }
  function onTall(x, y) { const t = tileAt(cur, x, y); return t === "tall" || t === "snowTall"; }
  function drawEnt(n, camX, camY) {
    const ctx = M.ctx(), sx = n.x * T + n.ox - camX, sy = n.y * T + n.oy - camY - 4;
    const fr = n.moving ? (n.step % 2 ? 1 : 2) : 0;
    if (n.draw) n.draw(ctx, sx, sy, fr);
    else if (n.sprite) ctx.drawImage(M.getc("cr:" + n.sprite + ":" + n.dir + ":" + (n.moving ? fr : 0), () => ART.creature(n.sprite, n.dir, n.moving ? fr : 0)), sx, sy);
    else ctx.drawImage(M.personC(n.look || {}, n.dir, n.dir === "left" || n.dir === "right" ? (n.moving ? 1 : 0) : fr), sx, sy);
    if (!n.moving && onTall(n.x, n.y)) ctx.drawImage(M.getc("tallTop", () => tallTop()), sx, sy + 14);
    if (n.emote) { M.box(sx + 1, sy - 15, 14, 14, { mid: "#f8f8f8" }); M.ctext(n.emote, sx + 8, sy - 12, "#e04848", null); }
  }
  function drawPlayer(camX, camY) {
    const ctx = M.ctx();
    let sx = P.x * T + P.ox - camX, sy = P.y * T + P.oy - camY - 4;
    if (P.jump) { const t = (P.moving - 1) / 32; sy -= Math.round(Math.sin(Math.PI * t) * 10); ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(sx + 3, P.y * T + P.oy - camY + 12, 10, 3); }
    const look = M.G.look || {};
    const side = P.dir === "left" || P.dir === "right";
    const fr = P.moving ? (side ? 1 : (P.step % 2 ? 1 : 2)) : 0;
    if (P.surf) {
      const bob = Math.floor(M.frame / 20) % 2;
      ctx.drawImage(M.getc("surfboard", () => surfBoard()), sx - 2, sy + 10 + bob);
      ctx.drawImage(M.personC(look, P.dir, 0), sx, sy - 2 + bob);
      return;
    }
    ctx.drawImage(M.personC(look, P.dir, fr), sx, sy);
    if (!P.moving && onTall(P.x, P.y)) ctx.drawImage(M.getc("tallTop", () => tallTop()), sx, sy + 14);
  }
  function tallTop() {   // the front blades of tall grass, drawn over your legs
    const im = ART.mk(16, 6), t = ART.tile("tall", 0);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 16; x++) { const c = ART.get(t, x, 4 + y); if (c && (x + y) % 3 !== 0) ART.px(im, x, y, c); }
    return im;
  }
  function surfBoard() {   // a shark fin float
    return ART.fromRows(["......kk..........", ".....kWWk.........", "....kWWWk.........", "..kkkkkkkkkkkkk...", ".kBBBBBBBBBBBBBk..", "kBBBBBBBBBBBBBBBk.", ".kbbbbbbbbbbbbbk..", "..kkkkkkkkkkkkk..."], { k: "#1a2a50", W: "#4a8ee0", B: "#4a8ee0", b: "#2c5aa8" });
  }
  function drawItemBall(sx, sy) {
    const ctx = M.ctx(); ctx.drawImage(M.getc("itemball", () => ART.fromRows(["................", "................", "................", "......kkkk......", ".....kRRRRk.....", "....kRRRWRRk....", "....kRRRRRRk....", "....kkkWWkkk....", "....kWWkkWWk....", "....kWWWWWWk....", ".....kWWWWk.....", "......kkkk......"], { k: "#28303c", R: "#5878d8", W: "#f8f8f8" })), sx, sy + 2);
  }

  /* ---------------- scripts ---------------- */
  // runs an async story function while the player can't move. quiet: no lock if the function finishes at once
  async function runScript(fn, arg, quiet) {
    M.busy++;
    try { await fn(arg); }
    catch (e) { console.error(e); }
    finally { M.busy--; }
  }
  M.run = runScript;
  // run something once every menu is closed (fishing from the bag, for example)
  const queued = []; M.queue = fn => queued.push(fn);

  // "uull" or "up" -> ["up", "up", "left", "left"] (anything else is skipped)
  const toSteps = p => (DIRS[p] ? [p] : String(p || "").split("").map(c => ({ u: "up", d: "down", l: "left", r: "right" })[c]).filter(Boolean));
  const S = M.S = {
    say: (s, n) => M.say(s, n && n.name ? { who: n.name } : (typeof n === "string" ? { who: n } : undefined)),
    // walk someone one step (or a path like "uull") and wait
    walk(n, path) {
      const steps = toSteps(path);
      let p = Promise.resolve();
      for (const d of steps) p = p.then(() => new Promise(res => { n.dir = d; n.moving = 1; n._res = res; }));
      return p;
    },
    walkP(path, force) {
      const steps = toSteps(path);
      let p = Promise.resolve();
      for (const d of steps) p = p.then(() => new Promise(res => {
        P.dir = d; P.moving = 1; P.tx = P.x + DIRS[d][0]; P.ty = P.y + DIRS[d][1];
        const chk = () => { if (!P.moving) res(); else requestAnimationFrame(chk); }; requestAnimationFrame(chk);
      }));
      void force;
      return p;
    },
    face(n, d) { (n || P).dir = d; },
    faceP(n) { const dx = P.x - n.x, dy = P.y - n.y; n.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up"; P.dir = OPP[n.dir]; },
    npc: id => cur.npcs.find(n => n.id === id),
    hide(id) { const n = S.npc(id); if (n) n.hidden = true; },
    emote: async (n, e) => { n.emote = e || "!"; n.emoteT = 40; M.sfx && M.sfx("spot"); await M.wait(40); },
    // add someone to the map for a scene
    spawn(o) { const e = ent(o); e.home = [o.x, o.y]; cur.npcs.push(e); return e; },
    remove(n) { cur.npcs = cur.npcs.filter(o => o !== n); },
    async give(item, n, o) {
      o = o || {}; n = n || 1; const it = DATA.ITEMS[item];
      M.addItem(item, n);
      M.sfx && M.sfx(it.pocket === "key" ? "keyitem" : "item");
      const what = (n > 1 ? n + " " : (/^[AEIOU]/.test(it.name) ? "an " : "a ")) + it.name + (n > 1 && !/s$/.test(it.name) ? "s" : "");
      await M.say((o.found ? "{p} found " : "{p} got ") + (it.pocket === "key" || it.pocket === "disc" ? "the " + it.name : what) + "!");
      if (!o.quiet) await M.say("{p} put the " + it.name + " in the " + ({ item: "Items", ball: "Balls", disc: "Discs", key: "Key Items" })[it.pocket] + " pocket.");
    },
    heal() { for (const m of M.G.party) BATTLE.healFull(m); },
    money: n => { M.G.money = Math.max(0, Math.min(999999, (M.G.money || 0) + n)); },
  };
  M.OPP = OPP;
})();
