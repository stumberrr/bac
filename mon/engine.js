/* ==========================================================================
   mon/engine.js  |  BACemon: the screen, input, text and windows
   --------------------------------------------------------------------------
   The game draws to a 240x160 canvas that the page scales up with sharp pixels.
   Everything that waits for the player (text boxes, menus, yes/no) is a promise,
   so the story scripts in world.js can read like a list of steps:
       await M.say("Welcome in!"); const pick = await M.menu([...]);
   Layers sit on top of the current scene (overworld or battle) and the top one
   gets the buttons. Buttons: A, B, START, SELECT and the d-pad; keyboard,
   touch buttons and gamepads all feed the same state.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M = window.M || {};
  const W = 240, H = 160;
  M.W = W; M.H = H;
  let cv, ctx;
  M.frame = 0;

  /* ---------------- pictures ---------------- */
  const cache = new Map();
  // every picture goes through the GBA's color depth: 32 levels per channel (15-bit color), like a real Game Boy Advance
  const Q5 = new Uint8Array(256); for (let v = 0; v < 256; v++) Q5[v] = Math.round(Math.round(v / 255 * 31) * 255 / 31);
  function toCanvas(im) {
    const c = document.createElement("canvas"); c.width = im.w; c.height = im.h;
    const x = c.getContext("2d"), d = x.createImageData(im.w, im.h); d.data.set(im.d);
    const D = d.data; for (let i = 0; i < D.length; i += 4) { D[i] = Q5[D[i]]; D[i + 1] = Q5[D[i + 1]]; D[i + 2] = Q5[D[i + 2]]; }
    x.putImageData(d, 0, 0); return c;
  }
  M.toCanvas = toCanvas;
  function getc(key, make) { let c = cache.get(key); if (!c) { c = toCanvas(make()); cache.set(key, c); } return c; }
  M.getc = getc;
  M.tileC = (id, fr) => getc("t:" + id + ":" + (fr || 0), () => ART.tile(id, fr || 0));
  M.personC = (look, dir, fr) => getc("p:" + (look.key || (look.key = JSON.stringify(look))) + ":" + dir + ":" + fr, () => ART.person(look, dir, fr));
  M.monC = (id, o) => {
    o = o || {}; const key = "m:" + id + ":" + (o.back ? 1 : 0) + (o.gold ? 1 : 0) + ":" + (o.size || 64) + (o.sil ? ":s" : "");
    return getc(key, () => {
      const sp = window.SPRITES && SPRITES[id];
      let im = sp ? ART.mon(sp, { back: o.back, gold: o.gold, size: o.size || 64 }) : unknownMon(o.size || 64);
      if (o.sil) { im = { w: im.w, h: im.h, d: new Uint8ClampedArray(im.d) }; for (let i = 0; i < im.d.length; i += 4) if (im.d[i + 3]) { im.d[i] = 40; im.d[i + 1] = 44; im.d[i + 2] = 60; } }
      return im;
    });
  };
  function unknownMon(S) {   // a BACemon still being drawn: a question mark blob
    const sp = { pal: { a: "#b8b8c8", b: "#8a8aa0" }, s: [["e", "a", 32, 42, 16, 16], ["e", "b", 32, 48, 9, 6, { flat: 1 }], ["eye", 26, 38, 3, "dot", { m: 1 }]] };
    return ART.mon(sp, { size: S });
  }
  // a picture of a BAC member from their logo, turned into tidy pixel art: shrunk smoothly in steps, cut down to a
  // small palette of its own colors, lone pixels cleaned up, and a dark outline if the logo has a see-through background
  M.portrait = function (id, size) {
    size = size || 48; const key = "pt:" + id + ":" + size; if (cache.has(key)) return cache.get(key);
    const c = document.createElement("canvas"); c.width = size; c.height = size; cache.set(key, c);
    const img = new Image();
    img.onload = () => {
      let src = img, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      while (w > size * 2) { const t = document.createElement("canvas"); w = Math.max(size, Math.round(w / 2)); h = Math.max(size, Math.round(h / 2)); t.width = w; t.height = h; const tx = t.getContext("2d"); tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = "high"; tx.drawImage(src, 0, 0, w, h); src = t; }
      const t = document.createElement("canvas"); t.width = size; t.height = size; const tx = t.getContext("2d"); tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = "high"; tx.drawImage(src, 0, 0, size, size);
      const d = tx.getImageData(0, 0, size, size), D = d.data, N = size * size;
      // palette: k-means on the visible pixels, 10 colors
      const pts = []; for (let i = 0; i < N; i++) if (D[i * 4 + 3] > 110) pts.push(i);
      const K = Math.min(10, Math.max(1, pts.length)); let cen = [];
      for (let k = 0; k < K; k++) { const i = pts[Math.floor((k + 0.5) / K * pts.length)] * 4; cen.push([D[i], D[i + 1], D[i + 2]]); }
      const lab = new Int16Array(N).fill(-1);
      for (let it = 0; it < 8; it++) {
        const sum = cen.map(() => [0, 0, 0, 0]);
        for (const i of pts) { let b = 0, bd = 1e9; for (let k = 0; k < K; k++) { const e = cen[k], dd = (D[i * 4] - e[0]) ** 2 + (D[i * 4 + 1] - e[1]) ** 2 + (D[i * 4 + 2] - e[2]) ** 2; if (dd < bd) { bd = dd; b = k; } } lab[i] = b; const sm = sum[b]; sm[0] += D[i * 4]; sm[1] += D[i * 4 + 1]; sm[2] += D[i * 4 + 2]; sm[3]++; }
        cen = cen.map((e, k) => sum[k][3] ? [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]] : e);
      }
      // clean up lone pixels
      const lab2 = lab.slice();
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x; if (lab[i] < 0) continue; const cnt = {}; let same = 0, nb = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue; const j = yy * size + xx; if (lab[j] < 0) continue; nb++; cnt[lab[j]] = (cnt[lab[j]] || 0) + 1; if (lab[j] === lab[i]) same++; }
        if (nb >= 3 && !same) { let bk = lab[i], bc = 0; for (const k in cnt) if (cnt[k] > bc) { bc = cnt[k]; bk = +k; } lab2[i] = bk; } }
      const q = v => Math.round(Math.round(v / 255 * 31) * 255 / 31);
      const opaqueAll = pts.length > N * 0.97;
      for (let i = 0; i < N; i++) {
        if (lab2[i] < 0) { D[i * 4 + 3] = 0; continue; }
        const e = cen[lab2[i]]; D[i * 4] = q(e[0]); D[i * 4 + 1] = q(e[1]); D[i * 4 + 2] = q(e[2]); D[i * 4 + 3] = 255;
      }
      if (!opaqueAll) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x; if (lab2[i] >= 0) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const xx = x + dx, yy = y + dy; return xx >= 0 && yy >= 0 && xx < size && yy < size && lab2[yy * size + xx] >= 0; })) { D[i * 4] = 24; D[i * 4 + 1] = 24; D[i * 4 + 2] = 32; D[i * 4 + 3] = 255; } }
      c.getContext("2d").putImageData(d, 0, 0);
    };
    img.src = id === "timrek" ? "img/timrek.png" : "img/callers/" + id + ".png";
    return c;
  };

  /* ---------------- text ---------------- */
  const glyphC = new Map();
  function glyph(ch, col) {
    const key = ch + col; let c = glyphC.get(key); if (c) return c;
    const g = ART.glyph(ch); c = document.createElement("canvas"); c.width = Math.max(1, g.w); c.height = 9;
    const x = c.getContext("2d"); x.fillStyle = col; for (let i = 0; i < g.bits.length; i += 2) x.fillRect(g.bits[i], g.bits[i + 1], 1, 1);
    glyphC.set(key, c); return c;
  }
  const NORM = { "’": "'", "‘": "'", "“": '"', "”": '"', "—": "-", "–": "-" };
  M.TEXT = "#404858"; M.SHADOW = "#d0d8e0";
  M.text = function (s, x, y, col, sh) {
    col = col || M.TEXT; if (sh === undefined) sh = col === M.TEXT ? M.SHADOW : null;
    let cx = Math.round(x); y = Math.round(y);
    for (let ch of String(s)) {
      ch = NORM[ch] || ch; const g = ART.glyph(ch);
      if (sh) { const gs = glyph(ch, sh); ctx.drawImage(gs, cx + 1, y); ctx.drawImage(gs, cx, y + 1); ctx.drawImage(gs, cx + 1, y + 1); }
      ctx.drawImage(glyph(ch, col), cx, y); cx += g.w + 1;
    }
    return cx;
  };
  M.textW = s => ART.textWidth(String(s).replace(/[’‘“”—–]/g, c => NORM[c]));
  M.wrap = function (s, w) {
    const out = [];
    for (const para of String(s).split("\n")) {
      let line = "";
      for (const word of para.split(" ")) {
        const t = line ? line + " " + word : word;
        if (M.textW(t) <= w || !line) line = t; else { out.push(line); line = word; }
      }
      out.push(line);
    }
    return out;
  };
  M.rtext = (s, x, y, col, sh) => M.text(s, x - M.textW(s), y, col, sh);
  M.ctext = (s, x, y, col, sh) => M.text(s, x - Math.floor(M.textW(s) / 2), y, col, sh);

  /* ---------------- drawing helpers ---------------- */
  M.ctx = () => ctx;
  M.rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  // a window: white with a dark and blue frame and round corners
  // frames use the BAC colors: a teal-to-purple band like the logo
  function bacBand(x, y, w, h) {
    const c = M.ctx(), g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "#66eada"); g.addColorStop(1, "#cc82f6");
    c.fillStyle = g; c.fillRect(x, y, w, h);
  }
  M.bacBand = bacBand;
  // window frames: CLASSIC is the old-school look (white box, rounded dark edge, a light blue-gray band, like FireRed);
  // BAC is the teal-to-purple BAC band; MIDNIGHT is a dark purple one. Pick in OPTIONS.
  const FRAMES = [
    { name: "CLASSIC", out: "#485868", hi: "#d8e4f0", band: "#a8bccc", lo: "#7890a8" },
    { name: "BAC", out: "#283040", band: "bac" },
    { name: "MIDNIGHT", out: "#201830", hi: "#8a7ac0", band: "#5a4a8a", lo: "#3a2a68" },
    { name: "GG GOLD", out: "#4a3010", hi: "#f8e090", band: "#e0b040", lo: "#b07820" },
  ];
  M.FRAMES = FRAMES;
  const frameOf = () => FRAMES[(M.G && M.G.opts && M.G.opts.frame) || 0] || FRAMES[0];
  function frame(x, y, w, h, fill, o) {
    o = o || {}; const f = o.mid ? { out: o.dark || "#283040", band: o.mid } : frameOf();
    // rounded outer line
    M.rect(x + 2, y, w - 4, 1, f.out); M.rect(x + 2, y + h - 1, w - 4, 1, f.out); M.rect(x, y + 2, 1, h - 4, f.out); M.rect(x + w - 1, y + 2, 1, h - 4, f.out);
    M.rect(x + 1, y + 1, 1, 1, f.out); M.rect(x + w - 2, y + 1, 1, 1, f.out); M.rect(x + 1, y + h - 2, 1, 1, f.out); M.rect(x + w - 2, y + h - 2, 1, 1, f.out);
    // the band: 2px, lighter on the top/left edge and darker on the bottom/right (a little bevel)
    if (f.band === "bac") { bacBand(x + 2, y + 1, w - 4, h - 2); bacBand(x + 1, y + 2, w - 2, h - 4); }
    else {
      M.rect(x + 2, y + 1, w - 4, h - 2, f.band); M.rect(x + 1, y + 2, w - 2, h - 4, f.band);
      if (f.hi) { M.rect(x + 2, y + 1, w - 4, 1, f.hi); M.rect(x + 1, y + 2, 1, h - 4, f.hi); }
      if (f.lo) { M.rect(x + 2, y + h - 2, w - 4, 1, f.lo); M.rect(x + w - 2, y + 2, 1, h - 4, f.lo); }
    }
    // inner line, then the paper
    M.rect(x + 3, y + 3, w - 6, h - 6, f.out);
    M.rect(x + 4, y + 4, w - 8, h - 8, fill || "#f8f8f8");
  }
  M.frame = frame;
  M.box = function (x, y, w, h, o) {
    o = o || {};
    frame(x, y, w, h, o.fill || "#f8f8f8", o);
  };
  M.textBoxFrame = function (y, h) {
    y = y === undefined ? 112 : y; h = h || 46;
    frame(2, y, W - 4, h, "#ffffff");
  };
  M.cursor = (x, y) => M.text("▶", x, y, "#404858", "#d0d8e0");
  M.hpColor = r => r > 0.5 ? "#58d080" : r > 0.2 ? "#f8c830" : "#f05050";
  M.bar = function (x, y, w, r, col, bg) { M.rect(x, y, w, 3, bg || "#506068"); M.rect(x, y, Math.max(0, Math.round(w * Math.max(0, Math.min(1, r)))), 3, col || M.hpColor(r)); };
  // a type name too long for its badge (NORMAL, ELECTRIC, FIGHTING...) is written in a smaller 3x5 font, so it isn't cut off
  const TINY = {
    A: ".#./#.#/###/#.#/#.#", B: "##./#.#/##./#.#/##.", C: ".##/#../#../#../.##", D: "##./#.#/#.#/#.#/##.", E: "###/#../##./#../###", F: "###/#../##./#../#..",
    G: ".##/#../#.#/#.#/.##", H: "#.#/#.#/###/#.#/#.#", I: "###/.#./.#./.#./###", J: "..#/..#/..#/#.#/.#.", K: "#.#/#.#/##./#.#/#.#", L: "#../#../#../#../###",
    M: "#.#/###/###/#.#/#.#", N: "##./#.#/#.#/#.#/#.#", O: ".#./#.#/#.#/#.#/.#.", P: "##./#.#/##./#../#..", Q: ".#./#.#/#.#/###/.##", R: "##./#.#/##./#.#/#.#",
    S: ".##/#../.#./..#/##.", T: "###/.#./.#./.#./.#.", U: "#.#/#.#/#.#/#.#/###", V: "#.#/#.#/#.#/.#./.#.", W: "#.#/#.#/###/###/#.#", X: "#.#/#.#/.#./#.#/#.#",
    Y: "#.#/#.#/.#./.#./.#.", Z: "###/..#/.#./#../###",
  };
  function tinyText(s, cx, y, col) {
    let x = cx - Math.floor((s.length * 4 - 1) / 2);
    for (const ch of s) { const g = TINY[ch]; if (g) g.split("/").forEach((r, j) => { for (let i = 0; i < 3; i++) if (r[i] === "#") M.rect(x + i, y + j, 1, 1, col); }); x += 4; }
  }
  M.typeBadge = function (t, x, y) {
    const c = DATA.TYPE_COLOR[t] || "#888", nm = t.toUpperCase();
    M.rect(x, y, 34, 11, "#283040"); M.rect(x + 1, y + 1, 32, 9, c); M.rect(x + 1, y + 1, 32, 1, "#ffffff40");
    if (M.textW(nm) <= 32) M.ctext(nm, x + 17, y + 1, "#ffffff", null); else tinyText(nm, x + 17, y + 3, "#ffffff");
  };

  /* ---------------- input ---------------- */
  const BTN = ["up", "down", "left", "right", "a", "b", "start", "select"];
  const held = {}, prev = {}, pressedNow = {}, rep = {};
  const KEYMAP = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
    KeyZ: "a", Space: "a", KeyJ: "a", KeyX: "b", Escape: "b", Backspace: "b", KeyK: "b", Enter: "start", KeyM: "start", ShiftLeft: "select", ShiftRight: "select", KeyC: "select" };
  const src = { key: {}, touch: {}, pad: {} };
  M.keyOn = false;
  addEventListener("keydown", e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const b = KEYMAP[e.code]; if (!b) return;
    if (M.inputLocked || M.viewOnly) return;
    e.preventDefault(); src.key[b] = true; M.keyOn = true; M.unlockAudio && M.unlockAudio();
  });
  addEventListener("keyup", e => { const b = KEYMAP[e.code]; if (b) { src.key[b] = false; } });
  addEventListener("blur", () => { for (const k in src.key) src.key[k] = false; for (const k in src.touch) src.touch[k] = false; });
  M.touch = (b, on) => { if (M.viewOnly && on) return; src.touch[b] = on; if (on) M.unlockAudio && M.unlockAudio(); };
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; const p = pads && [...pads].find(x => x && x.connected);
    for (const b of BTN) src.pad[b] = false; if (!p) return;
    const bt = i => p.buttons[i] && p.buttons[i].pressed, ax = p.axes || [];
    src.pad.a = bt(0); src.pad.b = bt(1) || bt(2); src.pad.start = bt(9); src.pad.select = bt(8);
    src.pad.up = bt(12) || ax[1] < -0.5; src.pad.down = bt(13) || ax[1] > 0.5; src.pad.left = bt(14) || ax[0] < -0.5; src.pad.right = bt(15) || ax[0] > 0.5;
  }
  function readInput() {
    pollPad();
    for (const b of BTN) {
      prev[b] = held[b]; held[b] = !!(src.key[b] || src.touch[b] || src.pad[b]);
      pressedNow[b] = held[b] && !prev[b];
      if (held[b]) rep[b] = (rep[b] || 0) + 1; else rep[b] = 0;
    }
  }
  // the input for this frame: held (still down), hit (just pressed), hitR (pressed, or held long enough to repeat)
  M.in = {
    held: b => !!held[b],
    hit: b => !!pressedNow[b],
    hitR: b => !!pressedNow[b] || (rep[b] > 16 && rep[b] % 4 === 0),
    clear() { for (const b of BTN) { pressedNow[b] = false; rep[b] = held[b] ? 1 : 0; } },
  };

  /* ---------------- layers ----------------
     A layer is { update(in), draw() } and may set done = true. M.push returns a promise for its result. */
  const layers = [];
  M.layers = layers;
  M.push = function (layer) {
    return new Promise(res => { layer._res = res; layers.push(layer); M.in.clear(); });
  };
  function finish(layer, v) { const i = layers.indexOf(layer); if (i >= 0) layers.splice(i, 1); M.in.clear(); layer._res && layer._res(v); }
  M.finish = finish;
  M.topLayer = () => layers[layers.length - 1];
  M.busy = 0;   // how many scripts are running (the player can't walk while one is)

  /* ---------------- text box ----------------
     M.say(text, {who, keep, auto}) shows text two lines at a time and waits for A.
     "{p}" in text is replaced with the player's name. */
  M.fill = s => String(s).replace(/\{p\}/g, () => (M.G && M.G.name) || "You").replace(/\{r\}/g, "Bagel");
  function speed() { const s = (M.G && M.G.opts && M.G.opts.text) || 1; return [1, 2, 4, 99][s] || 2; }
  M.say = function (text, o) {
    o = o || {}; let s = M.fill(text);
    if (o.who) s = o.who + ": " + s;
    const lines = M.wrap(s, 214);
    const L = {
      lines, top: 0, shown: 0, wait: false, t: 0, keep: !!o.keep, auto: o.auto || 0,
      total() { return (this.lines[this.top] || "").length + (this.lines[this.top + 1] || "").length; },
      update(I) {
        this.t++;
        if (!this.wait) {
          const sp = I.held("a") || I.held("b") ? Math.max(4, speed() * 2) : speed();
          this.shown = Math.min(this.total(), this.shown + sp);
          if (this.t % 3 === 0 && M.sfx && speed() < 99) M.sfx("text");
          if (this.shown >= this.total()) { this.wait = true; this.t = 0; }
          else if (I.hit("a") || I.hit("b")) { this.shown = this.total(); this.wait = true; this.t = 0; }
          return;
        }
        if (this.auto && this.t >= this.auto && this.top + 2 >= this.lines.length) { finish(this); return; }
        if (I.hit("a") || I.hit("b") || (this.auto && this.t >= this.auto)) {
          if (this.top + 2 < this.lines.length) { this.top += 2; this.shown = 0; this.wait = false; M.sfx && M.sfx("tick"); }
          else { M.sfx && !this.auto && M.sfx("tick"); finish(this, true); }
        }
      },
      draw() {
        M.textBoxFrame();
        let left = this.shown;
        for (let k = 0; k < 2; k++) { const ln = this.lines[this.top + k] || ""; const part = ln.slice(0, Math.max(0, left)); left -= ln.length; M.text(part, 12, 121 + k * 16); }
        if (this.wait && !this.auto && Math.floor(M.frame / 16) % 2 === 0) M.text("▼", 222, 138 + (this.top + 2 < this.lines.length ? 0 : 0), "#e04848", "#f8c0c0");
      },
    };
    if (o.keep) L.keepDraw = true;
    return M.push(L);
  };
  // a text box that stays on screen under a menu (drawn by the menu itself)
  M.sayKeep = function (text) { const lines = M.wrap(M.fill(text), 214); return () => { M.textBoxFrame(); lines.slice(0, 2).forEach((ln, k) => M.text(ln, 12, 121 + k * 16)); }; };

  /* ---------------- menus ----------------
     M.menu(items, {x, y, w, under, cancel, i}) → index or -1 (B). items: strings or {t, r (right text), dis (greyed)} */
  M.menu = function (items, o) {
    o = o || {};
    const rows = items.map(it => (typeof it === "string" ? { t: it } : it));
    const vis = Math.min(rows.length, o.rows || 8);
    const w = o.w || Math.max(...rows.map(r => M.textW(r.t) + (r.r ? M.textW(r.r) + 10 : 0))) + 26;
    const h = vis * 15 + 10;
    const x = o.x !== undefined ? o.x : W - w - 2, y = o.y !== undefined ? o.y : Math.max(2, 110 - h);
    const L = {
      i: Math.min(o.i || 0, rows.length - 1), top: 0,
      update(I) {
        if (I.hitR("up")) { this.i = (this.i + rows.length - 1) % rows.length; M.sfx && M.sfx("move"); }
        if (I.hitR("down")) { this.i = (this.i + 1) % rows.length; M.sfx && M.sfx("move"); }
        if (this.i < this.top) this.top = this.i; if (this.i >= this.top + vis) this.top = this.i - vis + 1;
        if (o.onMove) o.onMove(this.i);
        if (I.hit("a")) { if (rows[this.i].dis) { M.sfx && M.sfx("bump"); return; } M.sfx && M.sfx("select"); finish(this, this.i); }
        else if (I.hit("b") && o.cancel !== false) { M.sfx && M.sfx("back"); finish(this, -1); }
        else if (o.start && I.hit("start")) { finish(this, -1); }
      },
      draw() {
        if (o.under) o.under();
        M.box(x, y, w, h);
        for (let k = 0; k < vis; k++) {
          const r = rows[this.top + k]; if (!r) break;
          const ty = y + 6 + k * 15, col = r.dis ? "#a0a8b0" : M.TEXT;
          M.text(r.t, x + 16, ty, col); if (r.r) M.rtext(r.r, x + w - 9, ty, col);
          if (this.top + k === this.i) M.cursor(x + 7, ty);
        }
        if (this.top > 0) M.text("↑", x + w - 12, y + 2, "#e04848", null);
        if (this.top + vis < rows.length) M.text("↓", x + w - 12, y + h - 11, "#e04848", null);
        if (o.info) o.info(this.i);   // extra details about the row under the cursor
        if (o.draw) o.draw(this.i);
      },
    };
    return M.push(L);
  };
  M.yesno = async function (text, o) {
    o = o || {};
    const under = text ? M.sayKeep(text) : null;
    if (text) await M.say(text, { keep: true });
    const r = await M.menu(["YES", "NO"], { x: 186, y: 66, w: 50, under: under || undefined, i: o.no ? 1 : 0 });
    return r === 0;
  };
  // ask with your own choices, text stays on screen
  M.ask = async function (text, choices, o) {
    o = o || {}; const under = M.sayKeep(text);
    await M.say(text);
    return M.menu(choices, Object.assign({ under }, o));
  };
  // a quantity picker (shops, tossing)
  M.qty = function (max, o) {
    o = o || {};
    const L = {
      n: 1,
      update(I) {
        if (I.hitR("up")) this.n = this.n >= max ? 1 : this.n + 1;
        if (I.hitR("down")) this.n = this.n <= 1 ? max : this.n - 1;
        if (I.hitR("right")) this.n = Math.min(max, this.n + 10);
        if (I.hitR("left")) this.n = Math.max(1, this.n - 10);
        if (I.hit("a")) { M.sfx && M.sfx("select"); finish(this, this.n); } else if (I.hit("b")) finish(this, 0);
      },
      draw() {
        if (o.under) o.under();
        const w = o.price ? 96 : 50, x = W - w - 4, y = 82;
        M.box(x, y, w, 24); M.text("×" + String(this.n).padStart(2, "0"), x + 9, y + 8);
        if (o.price) M.rtext("₵" + (o.price * this.n).toLocaleString("en-US"), x + w - 9, y + 8);
      },
    };
    return M.push(L);
  };
  // pause for some frames (scripts)
  M.wait = n => new Promise(res => { const L = { t: 0, update() { if (++this.t >= n) finish(this); }, draw() {}, invisible: true, passthrough: true }; layers.push(L); L._res = res; });
  // fade the whole screen to a color and back
  M.fadeA = 0; M.fadeC = "#000";
  M.fade = function (out, frames, col) {
    frames = frames || 16; M.fadeC = col || "#000";
    return new Promise(res => {
      let t = 0; const L = { passthrough: true, invisible: true, update() { t++; M.fadeA = out ? Math.min(1, t / frames) : Math.max(0, 1 - t / frames); if (t >= frames) finish(this); }, draw() {} };
      layers.push(L); L._res = res;
    });
  };

  /* ---------------- the loop ---------------- */
  M.scene = null;   // { update(in), draw() }
  M.huds = [];      // little extra drawings on top of the scene and menus (the starter picture, ...)
  // toasts: small banners that slide in at the top and go away by themselves. They never stop the game,
  // and wait while a battle, an evolution or the title screen is up
  const toasts = [];
  // what the pixel font can draw: emoji (and the marks that join them) are left out rather than showing up as "?"
  const drawable = s => { let o = ""; for (const ch of String(s)) { if (/\s/.test(ch)) o += " "; else if (ch === "?" || ART.glyph(ch) !== ART.FONT["?"]) o += ch; } return o.replace(/\s+/g, " ").trim(); };
  M.drawable = drawable;
  M.toast = function (text, o) {
    o = o || {}; if (!text) return;
    if (toasts.some(t => t.text === text)) return;
    const show = drawable(text); if (!show) return;
    // up to four lines, and a longer one stays up longer so there's time to read it
    toasts.push({ text: String(text), show, col: o.col || "#2a6a46", t: 0, life: Math.max(o.life || 170, Math.min(660, 90 + show.length * 3)), sfx: o.sfx === undefined ? "item" : o.sfx });
    if (toasts.length > 8) toasts.splice(1, toasts.length - 8);
  };
  // shown once you're back in control: in the overworld, with no text box or menu open
  M.toastQueue = () => toasts.map(t => t.text);
  const toastOK = () => M.overworld && M.scene === M.overworld && !layers.some(L => !L.passthrough && !L.invisible) && !(M.busy > 1);
  function toastStep() {
    const t = toasts[0]; if (!t || !toastOK()) return;
    if (t.t === 0 && t.sfx && M.sfx) M.sfx(t.sfx);
    if (++t.t > t.life) toasts.shift();
  }
  function toastDraw() {
    const t = toasts[0]; if (!t || !toastOK() || !t.t) return;
    const lines = M.wrap(t.show, 196).slice(0, 4), h = 10 + lines.length * 12;
    const k = t.t < 10 ? t.t / 10 : t.t > t.life - 10 ? (t.life - t.t) / 10 : 1, y = Math.round(-h + (h + 4) * k);
    ctx.fillStyle = "#101820"; ctx.fillRect(18, y, 204, h + 2);
    ctx.fillStyle = t.col; ctx.fillRect(19, y + 1, 202, h);
    ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(19, y + 1, 202, 1);
    lines.forEach((ln, j) => M.ctext(ln, 120, y + 5 + j * 12, "#ffffff", "#00000080"));
  }
  let last = 0, acc = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!last) last = ts;
    acc += Math.min(100, ts - last); last = ts;
    let steps = 0;
    while (acc >= 1000 / 60 && steps < 4) { acc -= 1000 / 60; step(); steps++; }
    if (steps) draw();
  }
  function step() {
    M.frame++; readInput();
    if (M.G) M.G.ms = (M.G.ms || 0) + 1000 / 60;
    const top = layers[layers.length - 1];
    // invisible timing layers (wait, fade) tick on their own; the scene keeps running under them
    for (const L of layers.slice()) if (L.passthrough) L.update(M.in);
    const solid = [...layers].reverse().find(L => !L.passthrough);
    if (solid) solid.update(M.in);
    if (M.scene && M.scene.update) M.scene.update(solid ? null : M.in);
    toastStep();
    void top;
  }
  function draw() {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    if (M.scene && M.scene.draw) M.scene.draw();
    for (const L of layers) if (!L.invisible) L.draw();
    for (const f of M.huds) f();
    if (M.fadeA > 0) { ctx.globalAlpha = M.fadeA; ctx.fillStyle = M.fadeC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (M.overlay) M.overlay();
    else toastDraw();
  }
  M.start = function (canvas) {
    cv = canvas; ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
    requestAnimationFrame(loop);
  };
})();
