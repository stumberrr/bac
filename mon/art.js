/* ==========================================================================
   mon/art.js  |  BACemon: every picture in the game is drawn by this file
   --------------------------------------------------------------------------
   There are no image files: tiles, buildings, people, the font and all of the
   BACemon are drawn here from text, so the whole look stays retro and in one
   style (and works offline). Works in the browser (window.ART) and in Node
   (require), so the preview tools can make sheets of everything.
     - colors:   hex(), ramp()   (a ramp is 5 shades of one color, light to outline)
     - pictures: mk(w,h) -> {w,h,d:RGBA}, fromRows() for text art
     - FONT:     the pixel font (variable width, 9 rows, 2 below the line)
     - tile(id, frame), building(), person(look, dir, frame)
     - mon(spec, {back, gold, size}): a BACemon from its shape list (mon/sprites.js)
   ========================================================================== */
(function (root, f) { const A = f(); if (typeof module === "object" && module.exports) module.exports = A; else root.ART = A; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------------- colors ---------------- */
  const HEXC = {};
  function hex(h) {
    if (Array.isArray(h)) return h;
    if (HEXC[h]) return HEXC[h];
    let s = h.replace("#", ""); if (s.length === 3) s = s.split("").map(c => c + c).join("");
    const n = parseInt(s, 16); return (HEXC[h] = [n >> 16 & 255, n >> 8 & 255, n & 255, 255]);
  }
  function hsl(c) {
    const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function fromHsl(h, s, l) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255), 255];
  }
  // light, base, shadow, deep shadow, outline. Shadows lean blue/purple, lights lean warm (like GBA sprites)
  const RAMPC = {};
  function ramp(base) {
    const key = String(base); if (RAMPC[key]) return RAMPC[key];
    const c = hex(base), [h, s, l] = hsl(c);
    const toward = (hh, tgt, k) => { let d = ((tgt - hh + 540) % 360) - 180; return hh + d * k; };
    // warm colors (reds, oranges, browns) shift less, or their shadows turn pink/red
    const warm = h < 50 || h > 330, hs = warm ? 0.45 : 1, sb = warm ? 0.6 : 1;
    const out = [
      fromHsl(toward(h, 55, 0.12), s * 0.92, Math.min(0.96, l + 0.15 + (1 - l) * 0.1)),
      c,
      fromHsl(toward(h, 250, 0.14 * hs), Math.min(1, s * (1 + 0.06 * sb) + 0.04 * sb), l - 0.13),
      fromHsl(toward(h, 255, 0.22 * hs), Math.min(1, s * (1 + 0.1 * sb) + 0.06 * sb), l - 0.25),
      fromHsl(toward(h, 260, 0.25 * hs), Math.min(1, s * 0.9 + 0.1), Math.max(0.07, Math.min(0.22, l - 0.42))),
    ];
    return (RAMPC[key] = out);
  }
  const mix = (a, b, t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t), 255];

  /* ---------------- pictures ---------------- */
  const mk = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });
  function px(im, x, y, c) {
    if (!c || x < 0 || y < 0 || x >= im.w || y >= im.h) return;
    const i = (y * im.w + x) * 4; im.d[i] = c[0]; im.d[i + 1] = c[1]; im.d[i + 2] = c[2]; im.d[i + 3] = c[3] === undefined ? 255 : c[3];
  }
  const get = (im, x, y) => { if (x < 0 || y < 0 || x >= im.w || y >= im.h) return null; const i = (y * im.w + x) * 4; return im.d[i + 3] ? [im.d[i], im.d[i + 1], im.d[i + 2], im.d[i + 3]] : null; };
  function rect(im, x, y, w, h, c) { c = hex(c); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(im, i, j, c); }
  function blit(dst, src, dx, dy, flip) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + (flip ? src.w - 1 - x : x)) * 4; if (!src.d[i + 3]) continue;
      px(dst, dx + x, dy + y, [src.d[i], src.d[i + 1], src.d[i + 2], 255]);
    }
  }
  // text art: rows of characters, pal maps a character to a color ('.' and ' ' are see-through)
  function fromRows(rows, pal, w) {
    if (typeof rows === "string") rows = rows.split("/");
    const W = w || Math.max(...rows.map(r => r.length)), im = mk(W, rows.length);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === "." || ch === " ") continue; const c = pal[ch]; if (c) px(im, x, y, hex(c)); } });
    return im;
  }
  // a tiny repeatable random number from a position (so grass tufts are the same every time)
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s || 0) * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  /* ---------------- the font ----------------
     Every letter is rows of # (on) and . (off): rows 0-6 sit on the line, rows 7-8 hang below (g, j, p, q, y). */
  const GLYPHS = {
    " ": "...", "!": "#/#/#/#/#/./#", '"': "#.#/#.#", "#": ".#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.", "$": "..#../.####/#.#../.###./..#.#/####./..#..",
    "%": "##.../##..#/...#./..#../.#.../#..##/...##", "&": ".##../#..#./#.#../.#.../#.#.#/#..#./.##.#", "'": "#/#", "(": "..#/.#./#../#../#../.#./..#", ")": "#../.#./..#/..#/..#/.#./#..",
    "*": "...../#.#.#/.###./#####/.###./#.#.#", "+": "...../..#../..#../#####/..#../..#..", ",": "../../../../../.#/.#/#.", "-": "..../..../..../####", "/": "....#/...#./...#./..#../.#.../.#.../#....",
    "0": ".###./#...#/#..##/#.#.#/##..#/#...#/.###.", "1": "..#../.##../..#../..#../..#../..#../.###.", "2": ".###./#...#/....#/...#./..#../.#.../#####", "3": "#####/...#./..#../...#./....#/#...#/.###.",
    "4": "...#./..##./.#.#./#..#./#####/...#./...#.", "5": "#####/#..../####./....#/....#/#...#/.###.", "6": "..##./.#.../#..../####./#...#/#...#/.###.", "7": "#####/....#/...#./..#../.#.../.#.../.#...",
    "8": ".###./#...#/#...#/.###./#...#/#...#/.###.", "9": ".###./#...#/#...#/.####/....#/...#./.##..", ";": "../../.#/../../.#/.#/#.",
    "<": "...#/..#./.#../#.../.#../..#./...#", "=": "...../...../#####/...../#####", ">": "#.../.#../..#./...#/..#./.#../#...", "?": ".###./#...#/....#/...#./..#../...../..#..", "@": ".###./#...#/#.###/#.#.#/#.###/#..../.###.",
    "A": ".###./#...#/#...#/#####/#...#/#...#/#...#", "B": "####./#...#/#...#/####./#...#/#...#/####.", "C": ".###./#...#/#..../#..../#..../#...#/.###.", "D": "####./#...#/#...#/#...#/#...#/#...#/####.",
    "E": "#####/#..../#..../####./#..../#..../#####", "F": "#####/#..../#..../####./#..../#..../#....", "G": ".###./#...#/#..../#.###/#...#/#...#/.####", "H": "#...#/#...#/#...#/#####/#...#/#...#/#...#",
    "I": "###/.#./.#./.#./.#./.#./###", "J": "..###/...#./...#./...#./...#./#..#./.##..", "K": "#...#/#..#./#.#../##.../#.#../#..#./#...#", "L": "#..../#..../#..../#..../#..../#..../#####",
    "M": "#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#", "N": "#...#/#...#/##..#/#.#.#/#..##/#...#/#...#", "O": ".###./#...#/#...#/#...#/#...#/#...#/.###.", "P": "####./#...#/#...#/####./#..../#..../#....",
    "Q": ".###./#...#/#...#/#...#/#.#.#/#..#./.##.#", "R": "####./#...#/#...#/####./#.#../#..#./#...#", "S": ".####/#..../#..../.###./....#/....#/####.", "T": "#####/..#../..#../..#../..#../..#../..#..",
    "U": "#...#/#...#/#...#/#...#/#...#/#...#/.###.", "V": "#...#/#...#/#...#/#...#/#...#/.#.#./..#..", "W": "#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#.", "X": "#...#/#...#/.#.#./..#../.#.#./#...#/#...#",
    "Y": "#...#/#...#/.#.#./..#../..#../..#../..#..", "Z": "#####/....#/...#./..#../.#.../#..../#####", "[": "###/#../#../#../#../#../###", "\\": "#..../.#.../.#.../..#../...#./...#./....#", "]": "###/..#/..#/..#/..#/..#/###",
    "^": "..#../.#.#./#...#", "_": "...../...../...../...../...../...../#####", "`": "#./.#",
    "a": "...../...../.###./....#/.####/#...#/.####", "b": "#..../#..../#.##./##..#/#...#/#...#/####.", "c": "...../...../.###./#..../#..../#...#/.###.", "d": "....#/....#/.##.#/#..##/#...#/#...#/.####",
    "e": "...../...../.###./#...#/#####/#..../.###.", "f": "..##/.#../####/.#../.#../.#../.#..", "g": "...../...../.####/#...#/#...#/#...#/.####/....#/.###.", "h": "#..../#..../#.##./##..#/#...#/#...#/#...#",
    "i": "#/./#/#/#/#/#", "j": "..#/.../..#/..#/..#/..#/..#/#.#/.#.", "k": "#.../#.../#..#/#.#./##../#.#./#..#", "l": "#/#/#/#/#/#/#", "m": "...../...../##.#./#.#.#/#.#.#/#.#.#/#.#.#",
    "n": "...../...../#.##./##..#/#...#/#...#/#...#", "o": "...../...../.###./#...#/#...#/#...#/.###.", "p": "...../...../####./#...#/#...#/#...#/####./#..../#....", "q": "...../...../.####/#...#/#...#/#...#/.####/....#/....#",
    "r": "..../..../#.##/##../#.../#.../#...", "s": "...../...../.####/#..../.###./....#/####.", "t": ".#../.#../####/.#../.#../.#../..##", "u": "...../...../#...#/#...#/#...#/#..##/.##.#",
    "v": "...../...../#...#/#...#/#...#/.#.#./..#..", "w": "...../...../#...#/#...#/#.#.#/#.#.#/.#.#.", "x": "...../...../#...#/.#.#./..#../.#.#./#...#", "y": "...../...../#...#/#...#/#...#/#...#/.####/....#/.###.",
    "z": "...../...../#####/...#./..#../.#.../#####", "{": "..#/.#./.#./#../.#./.#./..#", "|": "#/#/#/#/#/#/#", "}": "#../.#./.#./..#/.#./.#./#..", "~": "...../...../.#..#/#.##./.....",
    "▶": "#.../##../###./####/###./##../#...", "▼": "...../...../...../#####/.###./..#..", "₵": "..#../.###./#.#.#/#.#../#.#.#/.###./..#..", "…": "...../...../...../...../...../...../#.#.#",
    "×": "...../...../#...#/.#.#./..#../.#.#./#...#", "♪": "..##./..#.#/..#../..#../###../###..", "♥": ".#.#./#####/#####/.###./..#..", "é": "...#./..#../.###./#...#/#####/#..../.###.",
    "↑": "..#../.###./#.#.#/..#../..#../..#../..#..", "↓": "..#../..#../..#../..#../#.#.#/.###./..#..", "←": "...../..#../.#.../#####/.#.../..#..", "→": "...../..#../...#./#####/...#./..#..",
    "★": "..#../..#../#####/.###./.#.#./#...#", "°": ".#./#.#/.#.",
  };
  GLYPHS["."] = "././././././#";
  GLYPHS[":"] = "././#/././#/.";
  const FONT = {};
  for (const ch in GLYPHS) {
    const rows = GLYPHS[ch].split("/"), w = Math.max(...rows.map(r => r.length));
    const bits = []; rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === "#") bits.push(x, y); });
    FONT[ch] = { w, bits };
  }
  const NORM = { "’": "'", "‘": "'", "“": '"', "”": '"', "—": "-", "–": "-", "é": "é" };
  const glyph = ch => FONT[ch] || FONT[NORM[ch]] || FONT["?"];
  function textWidth(s) { let w = 0; for (const ch of String(s)) w += glyph(ch).w + 1; return Math.max(0, w - 1); }
  // draws into a picture (the game draws to a canvas with its own copy of this loop)
  function text(im, s, x, y, c, shadow) {
    c = hex(c); const sc = shadow ? hex(shadow) : null; let cx = x;
    for (const ch of String(s)) { const g = glyph(ch); for (let i = 0; i < g.bits.length; i += 2) { if (sc) { px(im, cx + g.bits[i] + 1, y + g.bits[i + 1], sc); px(im, cx + g.bits[i], y + g.bits[i + 1] + 1, sc); px(im, cx + g.bits[i] + 1, y + g.bits[i + 1] + 1, sc); } } for (let i = 0; i < g.bits.length; i += 2) px(im, cx + g.bits[i], y + g.bits[i + 1], c); cx += g.w + 1; }
    return cx;
  }

  /* ---------------- tiles (16x16) ---------------- */
  const T = 16;
  const TP = {   // the tile palette
    k: "#28303c", K: "#181c24", g: "#88d068", h: "#68b450", j: "#4c9640", i: "#b0e888", // grass
    t: "#58a848", u: "#3a8038", v: "#98e070", y: "#286028",                               // tall grass
    p: "#e8d4a0", q: "#d0b880", r: "#f6e8c0", s: "#f4e4b0",                               // path, sand
    w: "#68b0f0", x: "#4890e0", W: "#b8e4ff", X: "#ffffff",                               // water
    L: "#4aa850", M: "#7ad070", D: "#2e7a3c", E: "#1e5430", N: "#a06838", O: "#6c4424",     // trees: leaves, trunk
    R: "#f05858", Y: "#f8d838", Q: "#ffffff", P: "#f890c0", e: "#e0b040",                   // flowers
    f: "#f8f8f0", F: "#b8b8b0", G: "#888880",                                               // white fence
    b: "#c08850", c: "#8a5a30", d: "#5e3a1c",                                               // wood
    m: "#b8b8c8", n: "#8a8aa0", o: "#e0e0ec", l: "#5c5c70",                                  // rock
  };
  const TILE_ROWS = {
    tree: [
      ".....kkkkkk.....", "...kkLLMMLLkk...", "..kLLMMLLLLLLk..", ".kLLLLLLLMMLLLk.", ".kLMMLLLLLLLLLk.", "kLLLLLLDLLLLLDLk", "kLLLLLLLLLLLLLLk", "kDLLLLLLLLDLLLDk",
      ".kDLLDLLLLLLLDk.", ".kEDDLLLLLLDDEk.", "..kEEDDDDDDEEk..", "...kkEENNEEkk...", ".....kkNOkk.....", "......kNOk......", ".....kNNOOk.....", "......kkkk......"],
    shrub: [
      "................", "................", "................", "......kkkk......", "....kkMMLLkk....", "...kLMMLLLLLk...", "..kLLLLLLLDLLk..", "..kLMLLLLLLLLk..",
      ".kLLLLLDLLLLLLk.", ".kDLLLLLLLLLLDk.", ".kDDLLLLLLLDDDk.", "..kEDDDDDDDDEk..", "...kkEEEEEEkk...", ".....kkNOkk.....", "......kkkk......", "................"],
    rock: [
      "................", "................", "................", "................", "......kkkkk.....", "....kkoommmkk...", "...komommmmmmk..", "..kommmmmmmnmmk.",
      "..kommmmmmmmmnk.", ".komnmmmmmmmmnk.", ".kmmmmmmmmmmnnk.", ".knmmmmmmmnnnnk.", "..knnmmnnnnnlk..", "...kklllllllk...", ".....kkkkkkk....", "................"],
    boulder: [
      ".....kkkkkk.....", "...kkoooommkk...", "..koommmmmmmmk..", ".koommmmmmmmmnk.", ".kommmmmnmmmmnk.", "kommmmmmmmmmmmnk", "kommmmmmmmmmmnnk", "kmmmmnmmmmmmmnnk",
      "kmmmmmmmmmmnmnnk", "knmmmmmmmmmmnnnk", "knmmmmmmmmmnnnlk", ".knnmmmmmnnnnlk.", ".knnnnnnnnnnllk.", "..klllnnnlllllk.", "...kkllllllkk...", ".....kkkkkk....."],
    sign: [
      "................", "................", "..kkkkkkkkkkkk..", ".kbbbbbbbbbbbbk.", ".kbccccccccccbk.", ".kbbbbbbbbbbbbk.", ".kbccccccbbbbbk.", ".kbbbbbbbbbbbbk.",
      ".kcbbbbbbbbbbck.", "..kkkkkbbkkkkk..", "......kcck......", "......kcck......", "......kcck......", ".....kdccdk.....", "......kkkk......", "................"],
    fence: [
      "................", "................", "................", "..kk........kk..", ".kffk......kffk.", "kkffkkkkkkkkffkk", "kffffffffffffffk", "kFFffFFFFFFffFFk",
      "kkffkkkkkkkkffkk", "kkffkkkkkkkkffkk", "kffffffffffffffk", "kFFffFFFFFFffFFk", "kkFFkkkkkkkkFFkk", ".kGGk......kGGk.", "..kk........kk..", "................"],
    mailbox: [
      "................", "................", "................", "....kkkkkkk.....", "...kRRRRRRRk....", "..kRRRRRRRRRk...", "..kRRQQRRRRRk...", "..kRRRRRRRRRk...",
      "..kkkkkkkkkkk...", "......kck.......", "......kck.......", "......kck.......", "......kck.......", ".....kdcdk......", "......kkk.......", "................"],
  };
  function grassTile(im, ox, oy, variant) {
    rect(im, ox, oy, T, T, TP.g);
    const tufts = [[[3, 4], [11, 11]], [[9, 3], [4, 12], [13, 8]], [[6, 7]], []][variant % 4];
    for (const [x, y] of tufts) { px(im, ox + x, oy + y, hex(TP.h)); px(im, ox + x + 2, oy + y, hex(TP.h)); px(im, ox + x + 1, oy + y + 1, hex(TP.h)); px(im, ox + x - 1, oy + y - 1, hex(TP.i)); }
  }
  function tallGrass(im, ox, oy, frame) {
    rect(im, ox, oy, T, T, TP.t);
    const blade = (bx, by, lean) => {   // one tuft of blades, 8x8
      const rows = ["...v....", "..vtv.v.", ".vtttvtv", ".tvtttut", "vttutttu", "tttuttuu", "ttuuttuu", "uuuuyuuu"];
      rows.forEach((r, y) => { for (let x = 0; x < 8; x++) { const ch = r[x]; if (ch === ".") continue; const xx = x + (y < 3 ? lean : 0); px(im, ox + bx + xx, oy + by + y, hex(TP[ch])); } });
    };
    const l = frame ? 1 : 0;
    blade(0, 0, l); blade(8, 0, l); blade(4, 8, l); blade(-4, 8, l); blade(12, 8, l);
  }
  function pathTile(im, ox, oy, sand) {
    rect(im, ox, oy, T, T, sand ? TP.s : TP.p);
    for (let i = 0; i < 6; i++) { const x = (hash(i, ox, 7) * 15) | 0, y = (hash(i, oy, 9) * 15) | 0; px(im, ox + x, oy + y, hex(i % 2 ? TP.q : TP.r)); }
  }
  function waterTile(im, ox, oy, frame) {
    rect(im, ox, oy, T, T, TP.w);
    const waves = [[2, 3], [9, 6], [4, 10], [12, 13]];
    waves.forEach(([x, y], i) => { const dx = (frame + i) % 2 ? 1 : 0; for (let k = 0; k < 4; k++) px(im, ox + ((x + k + dx) & 15), oy + y, hex(k === 0 || k === 3 ? TP.x : TP.W)); px(im, ox + ((x + 1 + dx) & 15), oy + y + 1, hex(TP.x)); });
  }
  function flowerTile(im, ox, oy, frame, col) {
    grassTile(im, ox, oy, 3);
    const one = (x, y, c) => {
      const C = hex(c), Yc = hex(TP.Y), Kc = hex(TP.k);
      const up = frame ? 1 : 0;
      [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(([dx, dy]) => px(im, ox + x + dx, oy + y + dy - up, C));
      px(im, ox + x, oy + y - up, Yc); px(im, ox + x, oy + y + 2, hex(TP.j)); px(im, ox + x, oy + y + 3, hex(TP.j));
      void Kc;
    };
    one(4, 4, col); one(11, 10, col);
  }
  function ledgeTile(im, ox, oy) {
    grassTile(im, ox, oy, 2);
    for (let x = 0; x < T; x++) { px(im, ox + x, oy + 9, hex(TP.h)); px(im, ox + x, oy + 10, hex(TP.j)); px(im, ox + x, oy + 11, hex(TP.u)); px(im, ox + x, oy + 12, hex(x % 4 === 1 ? TP.j : TP.y)); }
  }
  const TILE_FRAMES = { water: 2, flower: 2, flowerY: 2, tall: 2 };
  const EXTRA = {};   // more tiles (mon/tiles.js adds them): id -> function (picture, frame)
  const hooks = {};   // decor.js hangs its sign lettering here so plain buildings can use it too
  const addTile = (id, fn) => { EXTRA[id] = fn; };
  const TILEC = {};
  function tile(id, frame) {
    frame = frame || 0; const key = id + ":" + frame; if (TILEC[key]) return TILEC[key];
    const im = mk(T, T);
    if (id === "grass") grassTile(im, 0, 0, 0);
    else if (/^grass\d$/.test(id)) grassTile(im, 0, 0, +id[5]);
    else if (id === "tall") tallGrass(im, 0, 0, frame);
    else if (id === "path") pathTile(im, 0, 0);
    else if (id === "sand") pathTile(im, 0, 0, true);
    else if (id === "water") waterTile(im, 0, 0, frame);
    else if (id === "flower") flowerTile(im, 0, 0, frame, TP.R);
    else if (id === "flowerY") flowerTile(im, 0, 0, frame, TP.Y);
    else if (id === "ledge") ledgeTile(im, 0, 0);
    else if (EXTRA[id]) EXTRA[id](im, frame);
    else if (TILE_ROWS[id]) { if (id !== "boulder") grassTile(im, 0, 0, 3); blit(im, fromRows(TILE_ROWS[id], TP), 0, 0); }
    return (TILEC[key] = im);
  }

  /* ---------------- buildings (drawn at any size) ----------------
     style: roof color + wall. w,h in tiles; the door is on the bottom row. */
  const ROOFS = { house: "#d86848", center: "#e84848", mart: "#4878e0", gym: "#7a6ad8", lab: "#7a8a9a", cafe: "#f0b8c8", hotel: "#3aa0a0", green: "#58a858", brown: "#a87040", purple: "#9a5ad0", gold: "#e0b030" };
  function building(w, h, o) {
    o = o || {}; const W = w * T, H = h * T, im = mk(W, H), roofH = o.roofH || Math.max(16, Math.round(H * 0.5));
    const rr = ramp(ROOFS[o.roof] || o.roof || ROOFS.house), wall = ramp(o.wall || "#f4ecd8"), K = hex("#28303c");
    // walls
    for (let y = roofH - 2; y < H; y++) for (let x = 1; x < W - 1; x++) px(im, x, y, y > H - 3 ? wall[3] : x < 3 ? wall[0] : x > W - 4 ? wall[2] : wall[1]);
    for (let y = roofH - 2; y < H; y++) { px(im, 0, y, K); px(im, W - 1, y, K); }
    for (let x = 0; x < W; x++) px(im, x, H - 1, K);
    // roof with rows of shingles and a lip that overhangs
    for (let y = 0; y < roofH; y++) for (let x = 0; x < W; x++) {
      const edge = y === 0 || x === 0 || x === W - 1 || y === roofH - 1;
      let c = rr[1];
      if (edge) c = K; else if (y === roofH - 2) c = rr[3]; else if (y % 4 === 3) c = rr[2]; else if ((x + (y >> 2) * 3) % 8 === 0 && y % 4 !== 0) c = rr[2]; else if (y === 1) c = rr[0];
      px(im, x, y, c);
    }
    // windows
    const doorX = o.doorX !== undefined ? o.doorX : Math.floor(w / 2);
    const wy = roofH + 3;
    if (H - wy >= 12) for (let tx = 0; tx < w; tx++) {
      if (Math.abs(tx - doorX) < 1 || (o.sign && tx === doorX + 1 && w > 3)) continue;
      if (tx === 0 && w > 2 && !o.edgeWin) continue;
      if (tx === w - 1 && w > 2 && !o.edgeWin) continue;
      const x0 = tx * T + 3; win(im, x0, wy, 10, 8);
    }
    // door
    const dx = doorX * T + 3, dy = H - 13;
    for (let y = dy; y < H - 1; y++) for (let x = dx; x < dx + 10; x++) px(im, x, y, y === dy || x === dx || x === dx + 9 ? K : (o.glassDoor ? (x - dx + y - dy) % 6 === 1 ? hex("#e8f8ff") : hex("#78c0f0") : x < dx + 3 ? hex("#b87840") : hex("#9a6030")));
    if (!o.glassDoor) px(im, dx + 7, dy + 6, hex("#f8d838"));
    // a sign board over the door (letters drawn by the game)
    if (o.sign) { const tW = hooks.signTextWidth || textWidth, tX = hooks.signText || text, sw = Math.min(W - 6, tW(o.sign) + 6), sx = Math.round(W / 2 - sw / 2), sy = roofH - 6; rect(im, sx, sy, sw, 10, "#28303c"); rect(im, sx + 1, sy + 1, sw - 2, 8, o.signBg || "#ffffff"); tX(im, o.sign, sx + 3, sy + 1, o.signC || "#28303c"); }
    return im;
  }
  function win(im, x, y, w, h) {
    const K = hex("#28303c");
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let c = hex("#80c8f8"); if (j === 0 || i === 0 || j === h - 1 || i === w - 1) c = K; else if (i === Math.floor(w / 2) || j === Math.floor(h / 2)) c = hex("#f4ecd8"); else if (i + j < 5) c = hex("#d8f0ff");
      px(im, x + i, y + j, c);
    }
  }

  /* ---------------- people (16x20, 3 directions x 2 steps; right = left flipped) ----------------
     A look is { hair, skin, shirt, pants, shoes, style, acc }. Bodies and heads are drawn separately and stacked. */
  const BODY = {
    // rows 10-19: shoulders to feet. S skin, C shirt, c shirt shadow, P pants, p pants shadow, B shoes
    down0: ["...kkkkkkkkkk...", "..kCCCCCCCCCck..", ".kSkCCCCCCCCkSk.", ".kSkCCCCCCCckSk.", ".kSkcCCCCCCckSk.", "..kkkkkkkkkkkk..", "...kPPPPPPPPk...", "...kPPpkkPPpk...", "...kBBBk.kBBBk..".slice(0, 16), "....kkk...kkk..."],
    down1: ["...kkkkkkkkkk...", "..kCCCCCCCCCck..", ".kSkCCCCCCCCkSk.", ".kSkCCCCCCCckkk.", ".kkkcCCCCCCckSk.", "..kkkkkkkkkkkk..", "...kPPPPPPPPk...", "...kPPpk.kPPk...", "...kBBBk.kkk....", "....kkk........."],
    up0: ["...kkkkkkkkkk...", "..kCCCCCCCCCck..", ".kSkCCCCCCCCkSk.", ".kSkCCCCCCCckSk.", ".kSkcccccccckSk.", "..kkkkkkkkkkkk..", "...kPPPPPPPPk...", "...kPpPkkPpPk...", "..kBBBk..kBBBk..", "...kkk....kkk..."],
    up1: ["...kkkkkkkkkk...", "..kCCCCCCCCCck..", ".kSkCCCCCCCCkSk.", ".kkkCCCCCCCckSk.", ".kSkcccccccckkk.", "..kkkkkkkkkkkk..", "...kPPPPPPPPk...", "...kPpk..kPpPk..", "....kkk..kBBBk..", ".........kkk...."],
    side0: ["....kkkkkkk.....", "...kCCCCCCck....", "...kCCSSCCck....", "...kCCSSCCck....", "...kcCSScccck...", "...kkkkkkkkk....", "....kPPPPPk.....", "....kPPpPPk.....", "....kBBkBBk.....", ".....kk.kk......"],
    side1: ["....kkkkkkk.....", "...kCCCCCCck....", "...kCCCSSCck....", "...kCCCSSCck....", "...kcccSSccck...", "...kkkkkkkkk....", "...kPPPkPPPk....", "..kPPpk.kPPpk...", "..kBBk...kBBk...", "...kk.....kk...."],
  };
  const HEAD = {   // rows 0-9. H hair, h hair shadow, S skin, s skin shadow, e eye, A hat, a hat shadow, W white
    // The Ravers' shark onesie hood: your face looks out of the shark's mouth, with teeth all round (Z hood, z hood shadow)
    shark: {
      down: ["................", ".....kkkkkk.....", "....kZZZZZZk....", "...kZZZZZZZZk...", "..kZZZZZZZZZZk..", "..kZWkWkkWkWZk..", "..kZSSSSSSSSZk..", "..kZSeSSSSeSZk..", "..kZSeSSSSeSZk..", "...kWkWkkWkWk..."],
      up: ["................", ".....kkkkkk.....", "....kZZZZZZk....", "...kZZZZZZZZk...", "..kZZZZZZZZZZk..", "..kZZZZZZZZZZk..", "..kZzZZZZZZzZk..", "..kZzZZZZZZzZk..", "..kZZzzzzzzZZk..", "...kZZZZZZZZk..."],
      side: ["................", ".....kkkkkk.....", "....kZZZZZZk....", "...kZZZZZZZZk...", "..kZZZZZZZZZk...", "..kZzZZZZWkWk...", "..kZzZkZSSSSk...", "..kZzZZSSSeSk...", "..kZZZZSSSeSk...", "...kZZZkWkWk...."],
    },
    short: {
      down: ["................", ".....kkkkkk.....", "....kHHHHHHk....", "...kHHHHHHHHk...", "..kHHHHHHHHHHk..", "..kHhHHHHHHhHk..", "..kHSSSSSSSSHk..", "..kSSeSSSSeSSk..", "..kSSeSSSSeSSk..", "...ksSSSSSSsk..."],
      up: ["................", ".....kkkkkk.....", "....kHHHHHHk....", "...kHHHHHHHHk...", "..kHHHHHHHHHHk..", "..kHHHHHHHHHHk..", "..kHHHHHHHHHHk..", "..kHhHHHHHHhHk..", "..kHhhhhhhhhHk..", "...kSSSSSSSSk..."],
      side: ["................", ".....kkkkkk.....", "....kHHHHHHk....", "...kHHHHHHHHk...", "..kHHHHHHHHHk...", "..kHhHHHHSSSk...", "..kHHHHSSSSSSk..", "..kHhHSSSSeSSk..", "..kHHHSSSSeSSk..", "...kHSSSSSSsk..."],
    },
    cap: {
      down: ["................", ".....kkkkkk.....", "....kAAAAAAk....", "...kAAAWWAAAk...", "..kAAAAWWAAAAk..", "..kaaaaaaaaaak..", "..kHSSSSSSSSHk..", "..kSSeSSSSeSSk..", "..kSSeSSSSeSSk..", "...ksSSSSSSsk..."],
      up: ["................", ".....kkkkkk.....", "....kAAAAAAk....", "...kAAAAAAAAk...", "..kAAAAAAAAAAk..", "..kAAAAAAAAAAk..", "..kaaaaaaaaaak..", "..kHHHHHHHHHHk..", "..kHhhhhhhhhHk..", "...kSSSSSSSSk..."],
      side: ["................", ".....kkkkkk.....", "....kAAAAAAk....", "...kAAAAAWWAk...", "..kAAAAAAAAAAkkk", "..kaaaaaaaaaaaak", "..kHHHHSSSSSSk..", "..kHhHSSSSeSSk..", "..kHHHSSSSeSSk..", "...kHSSSSSSsk..."],
    },
    long: {
      down: ["................", ".....kkkkkk.....", "....kHHHHHHk....", "...kHHHHHHHHk...", "..kHHHHHHHHHHk..", "..kHhHHHHHHhHk..", "..kHSSSSSSSSHk..", ".kHSSeSSSSeSSHk.", ".kHSSeSSSSeSSHk.", ".kHhsSSSSSSshHk."],
      up: ["................", ".....kkkkkk.....", "....kHHHHHHk....", "...kHHHHHHHHk...", "..kHHHHHHHHHHk..", "..kHHHHHHHHHHk..", "..kHHHHHHHHHHk..", ".kHHHhHHHHhHHHk.", ".kHHhhHHHHhhHHk.", ".kHhhhhhhhhhhHk."],
      side: ["................", ".....kkkkkk.....", "....kHHHHHHk....", "...kHHHHHHHHk...", "..kHHHHHHHHHk...", "..kHhHHHHSSSk...", ".kHHHHHSSSSSSk..", ".kHhHHSSSSeSSk..", ".kHHhHSSSSeSSk..", ".kHhhHSSSSSsk..."],
    },
    spiky: {
      down: ["...k..k..k..k...", "..kHkkHkkHkkHk..", "..kHHHHHHHHHHk..", ".kHHHHHHHHHHHHk.", "..kHHHHHHHHHHk..", "..kHhHHHHHHhHk..", "..kHSSSSSSSSHk..", "..kSSeSSSSeSSk..", "..kSSeSSSSeSSk..", "...ksSSSSSSsk..."],
      up: ["...k..k..k..k...", "..kHkkHkkHkkHk..", "..kHHHHHHHHHHk..", ".kHHHHHHHHHHHHk.", "..kHHHHHHHHHHk..", "..kHHHHHHHHHHk..", "..kHHHHHHHHHHk..", "..kHhHHHHHHhHk..", "..kHhhhhhhhhHk..", "...kSSSSSSSSk..."],
      side: ["..k..k..k.......", ".kHkkHkkHkkk....", "..kHHHHHHHHHk...", ".kHHHHHHHHHHk...", "kHHHHHHHHHHHk...", "..kHhHHHHSSSk...", "..kHHHHSSSSSSk..", "..kHhHSSSSeSSk..", "..kHHHSSSSeSSk..", "...kHSSSSSSsk..."],
    },
    bald: {
      down: ["................", ".....kkkkkk.....", "....kSSSSSSk....", "...kSSWSSSSSk...", "..kSSSSSSSSSSk..", "..kHSSSSSSSSHk..", "..kHSSSSSSSSHk..", "..kSSeSSSSeSSk..", "..kSSeSSSSeSSk..", "...ksSSSSSSsk..."],
      up: ["................", ".....kkkkkk.....", "....kSSSSSSk....", "...kSSWSSSSSk...", "..kSSSSSSSSSSk..", "..kSSSSSSSSSSk..", "..kHSSSSSSSSHk..", "..kHHSSSSSSHHk..", "..kHHHHHHHHHHk..", "...kSSSSSSSSk..."],
      side: ["................", ".....kkkkkk.....", "....kSSSSSSk....", "...kSSSSWSSSk...", "..kSSSSSSSSSk...", "..kSSSSSSSSSk...", "..kHHSSSSSSSSk..", "..kHHSSSSSeSSk..", "..kHHSSSSSeSSk..", "...kHSSSSSSsk..."],
    },
    bun: {
      down: ["......kkkk......", ".....kHHHHk.....", "....kkHHHHkk....", "...kHHHHHHHHk...", "..kHHHHHHHHHHk..", "..kHhHHHHHHhHk..", "..kHSSSSSSSSHk..", "..kSSeSSSSeSSk..", "..kSSeSSSSeSSk..", "...ksSSSSSSsk..."],
      up: ["......kkkk......", ".....kHHHHk.....", "....kkHhhHkk....", "...kHHHHHHHHk...", "..kHHHHHHHHHHk..", "..kHHHHHHHHHHk..", "..kHHHHHHHHHHk..", "..kHhHHHHHHhHk..", "..kHhhhhhhhhHk..", "...kSSSSSSSSk..."],
      side: ["...kkkk.........", "..kHHHHk........", "..kHhhHkkkk.....", "...kkHHHHHHk....", "..kHHHHHHHHHk...", "..kHhHHHHSSSk...", "..kHHHHSSSSSSk..", "..kHhHSSSSeSSk..", "..kHHHSSSSeSSk..", "...kHSSSSSSsk..."],
    },
  };
  // extras drawn over the head: crown (Blocks), glasses (the professor), a headset (BAC callers), a hood
  const ACC = {
    crown: { down: ["....k.kk.k......", "...kYkYYkYk.....", "...kYYYYYYk.....", "....kkkkkk......"].map(r => "  " + r).map(r => r.slice(0, 16)), side: ["...k.kk.k.......", "..kYkYYkYk......", "..kYYYYYYk......", "...kkkkkk......."], up: ["....k.kk.k......", "...kYkYYkYk.....", "...kYYYYYYk.....", "....kkkkkk......"].map(r => "  " + r).map(r => r.slice(0, 16)), y: -1 },
    glasses: { down: ["..kkkkkkkkkkkk..", "..kWWkkkkkkWWk.."].map(r => r), side: ["......kkkkkk....", "......kkWWkk...."], up: null, y: 7 },
    catears: { down: ["..kk........kk..", ".kHk........kHk."], side: ["......kk........", ".....kHk........"], up: ["..kk........kk..", ".kHk........kHk."], y: -1 },
    straw: { down: ["....kkkkkkkk....", ".kkkYYYYYYYYkkk.", "kYYYYYYYYYYYYYYk", ".kkkkkkkkkkkkkk."], side: [".....kkkkkk.....", "...kkYYYYYYkk...", ".kYYYYYYYYYYYYk.", "..kkkkkkkkkkkk.."], up: ["....kkkkkkkk....", ".kkkYYYYYYYYkkk.", "kYYYYYYYYYYYYYYk", ".kkkkkkkkkkkkkk."], y: 0 },
    headset: { down: [".kk..........kk.", ".kk..........kk."], side: [".....kk.........", ".....kk........."], up: [".kk..........kk.", ".kk..........kk."], y: 6 },
    // a straw boater with a colored band (Prof. Mortimer)
    boater: { down: ["....kkkkkkkk....", "...kYYYYYYYYk...", "...kRRRRRRRRk...", ".kkYYYYYYYYYYkk.", "kYYYYYYYYYYYYYYk", ".kkkkkkkkkkkkkk."], side: ["....kkkkkkk.....", "...kYYYYYYYk....", "...kRRRRRRRk....", ".kkYYYYYYYYYkk..", "kYYYYYYYYYYYYYk.", ".kkkkkkkkkkkkk.."], up: ["....kkkkkkkk....", "...kYYYYYYYYk...", "...kRRRRRRRRk...", ".kkYYYYYYYYYYkk.", "kYYYYYYYYYYYYYYk", ".kkkkkkkkkkkkkk."], y: -1 },
    round: { down: ["..kkkk....kkkk..", "..kWWk.kk.kWWk..", "..kkkk....kkkk.."], side: [".......kkkk.....", "......kkWWk.....", ".......kkkk....."], up: null, y: 6 },
    tophat: { down: ["....kkkkkkkk....", "....kZZZZZZk....", "....kZZZZZZk....", "....kRRRRRRk....", "..kkZZZZZZZZkk..", "..kkkkkkkkkkkk.."], side: ["....kkkkkkk.....", "....kZZZZZk.....", "....kZZZZZk.....", "....kRRRRRk.....", "..kkZZZZZZZkk...", "..kkkkkkkkkkk..."], up: ["....kkkkkkkk....", "....kZZZZZZk....", "....kZZZZZZk....", "....kZZZZZZk....", "..kkZZZZZZZZkk..", "..kkkkkkkkkkkk.."], y: -3 },
    dogears: { down: [".kkk........kkk.", "kZZZk......kZZZk", "kZZzk......kzZZk", "kZzzk......kzzZk", "kZzzk......kzzZk", "kzzzk......kzzzk", ".kzk........kzk.", "..k..........k.."], side: [".kkk............", "kZZZk...........", "kZZzk...........", "kZzzk...........", "kZzzk...........", "kzzzk...........", ".kzk............", "..k............."], up: [".kkk........kkk.", "kZZZk......kZZZk", "kZZzk......kzZZk", "kZzzk......kzzZk", "kZzzk......kzzZk", "kzzzk......kzzzk", ".kzk........kzk.", "..k..........k.."], y: 2 },
    beanie: { down: [".......kk.......", "......kZZk......", "....kkZZZZkk....", "...kZZZZZZZZk...", "..kZZZZZZZZZZk..", "..kzzzzzzzzzzk.."], side: ["......kk........", ".....kZZk.......", "....kZZZZkk.....", "...kZZZZZZZZk...", "..kZZZZZZZZZk...", "..kzzzzzzzzzk..."], up: [".......kk.......", "......kZZk......", "....kkZZZZkk....", "...kZZZZZZZZk...", "..kZZZZZZZZZZk..", "..kzzzzzzzzzzk.."], y: 0 },
    hardhat: { down: ["....kkkkkkkk....", "...kYYYWYYYYk...", "..kYYYYYYYYYYk..", ".kkkkkkkkkkkkkk."], side: ["....kkkkkkk.....", "...kYYYYWYYk....", "..kYYYYYYYYYk...", "..kkkkkkkkkkkkk."], up: ["....kkkkkkkk....", "...kYYYYYYYYk...", "..kYYYYYYYYYYk..", ".kkkkkkkkkkkkkk."], y: 1 },
    flatcap: { down: ["....kkkkkkkk....", "...kZZZZZZZZk...", "..kZZZZZZZZZZk..", "..kzzzzzzzzzzk.."], side: ["....kkkkkkk.....", "...kZZZZZZZkk...", "..kZZZZZZZZZZZk.", "..kzzzzzzzzzkk.."], up: ["....kkkkkkkk....", "...kZZZZZZZZk...", "..kZZZZZZZZZZk..", "..kzzzzzzzzzzk.."], y: 1 },
    bow: { down: ["..........kkk...", ".........kRRRk..", "..........kkk..."], side: ["...kkk..........", "..kRRRk.........", "...kkk.........."], up: ["......kk.kk.....", ".....kRRkRRk....", "......kk.kk....."], y: 1 },
    chef: { down: ["....kkkkkkkk....", "...kWWWWWWWWk...", "...kWWWWWWWWk...", "....kWWWWWWk....", "....kkkkkkkk...."], side: ["....kkkkkkk.....", "...kWWWWWWWk....", "...kWWWWWWWk....", "....kWWWWWk.....", "....kkkkkkk....."], up: ["....kkkkkkkk....", "...kWWWWWWWWk...", "...kWWWWWWWWk...", "....kWWWWWWk....", "....kkkkkkkk...."], y: -2 },
    fin: { down: [".......kk.......", "......kZZk......", ".....kZZZk......"], side: ["......kkk.......", ".....kZZZk......", "....kZZZZk......"], up: [".......kk.......", "......kZZk......", ".....kZZZk......"], y: -1 },
  };
  // patterns painted over the shirt (down view rows 11-14, x 3-12; side view x 4-9)
  function overlay(pic, look, hk) {
    const pat = look.pat; if (!pat) return;
    const c = v => hex(v), set = (x, y, v) => { if (get(pic, x, y)) px(pic, x, y, c(v)); };
    const down = hk === "down", up = hk === "up";
    const pc = look.patC || "#ffffff";
    for (const p of [].concat(pat)) {
      if (p === "tie" && down) { set(7, 11, look.tieC || "#c83030"); set(8, 11, look.tieC || "#c83030"); for (let y = 12; y <= 14; y++) { set(7, y, look.tieC || "#c83030"); set(8, y, look.tieC || "#c83030"); } set(6, 11, "#ffffff"); set(9, 11, "#ffffff"); }
      if (p === "apron") { const ac = look.apronC || "#ffffff"; if (down) { for (let y = 12; y <= 17; y++) for (let x = 5; x <= 10; x++) set(x, y, ac); set(5, 11, ac); set(10, 11, ac); } else if (!up) { for (let y = 12; y <= 17; y++) for (let x = 8; x <= 9; x++) set(x, y, ac); } }
      if (p === "heart" && down) { [[5, 12], [6, 12], [8, 12], [9, 12], [5, 13], [6, 13], [7, 13], [8, 13], [9, 13], [6, 14], [7, 14], [8, 14]].forEach(([x, y]) => set(x, y, "#e83a4a")); }
      if (p === "dots") { const pts = down || up ? [[4, 12], [8, 11], [10, 13], [6, 14], [11, 11]] : [[5, 11], [8, 13], [6, 14]]; pts.forEach(([x, y]) => set(x, y, pc)); }
      if (p === "buttons" && down) { set(7, 12, "#f8d038"); set(7, 14, "#f8d038"); set(8, 12, "#f8d038"); set(8, 14, "#f8d038"); }
      if (p === "stripes") { for (const y of [12, 14]) for (let x = 3; x <= 12; x++) { const g = get(pic, x, y); if (g && !(g[0] === 0x20 && g[1] === 0x24)) set(x, y, pc); } }
      if (p === "vest") { for (let x = 3; x <= 12; x++) { const g = get(pic, x, 13); if (g && !(g[0] === 0x20 && g[1] === 0x24)) set(x, 13, "#f8f0a0"); } }
      if (p === "hood" && down) { for (let x = 4; x <= 11; x++) set(x, 10, look.shirt || "#e04848"); }
      if (p === "logo" && down) { set(7, 12, look.patC || "#ffd24a"); set(8, 12, look.patC || "#ffd24a"); set(7, 13, look.patC || "#ffd24a"); set(8, 13, look.patC || "#ffd24a"); }
    }
  }
  function person(look, dir, frame) {
    look = look || {}; const im = mk(16, 20);
    const pal = {
      k: "#20242c", S: look.skin || "#f8d0a8", s: shade(look.skin || "#f8d0a8"), H: look.hair || "#704020", h: shade(look.hair || "#704020"),
      C: look.shirt || "#e04848", c: shade(look.shirt || "#e04848"), P: look.pants || "#405080", p: shade(look.pants || "#405080"), B: look.shoes || "#303038",
      e: "#20242c", W: "#ffffff", A: look.hat || look.shirt || "#e04848", a: shade(look.hat || look.shirt || "#e04848"), Y: look.straw || "#f8d038",
      R: look.band || "#d83a3a", Z: look.accC || "#3a3a48", z: shade(look.accC || "#3a3a48"),
    };
    const d = dir === "right" ? "left" : dir, side = d === "left";
    const hk = d === "down" ? "down" : d === "up" ? "up" : "side";
    const style = HEAD[look.style] || HEAD.short;
    const bodyRows = BODY[(hk === "side" ? "side" : hk) + (frame % 2)];
    const head = style[hk];
    const rows = head.concat(bodyRows);
    let pic = fromRows(rows, pal, 16);
    overlay(pic, look, hk);
    for (const a of [].concat(look.acc || [])) { const ac = ACC[a]; if (ac && ac[hk]) blit(pic, fromRows(ac[hk], pal, 16), 0, Math.max(0, ac.y)); }
    // walking down/up: the second step is the first one mirrored (other foot)
    if (frame === 2 && !side) { const m = mk(16, 20); blit(m, pic, 0, 0, true); pic = m; }
    if (side) { const m = mk(16, 20); blit(m, pic, 0, 0, true); pic = m; }   // drawn facing right, turned to face left
    if (dir === "right") { const m = mk(16, 20); blit(m, pic, 0, 0, true); pic = m; }
    return pic;
  }
  function shade(c) { const r = ramp(c); return r[2]; }

  /* ---------------- BACemon ----------------
     A BACemon is a list of shapes in a 64x64 box, drawn back to front, then shaded (light from the top left),
     outlined and given a face. Shape kinds:
       ["e", mat, cx, cy, rx, ry, rot?]   ellipse          ["c", mat, cx, cy, r]               circle
       ["p", mat, [x,y, x,y, ...]]          polygon          ["l", mat, x1,y1, x2,y2, r1, r2]    limb (tapered line)
       ["q", mat, x1,y1, cx,cy, x2,y2, r1, r2]  curved limb  ["r", mat, x, y, w, h, round?]       box
       ["eye", cx, cy, size, style?, color?]  ["mouth", cx, cy, w, style?]  ["blush", cx, cy]  ["dot", mat, x, y] one pixel
     A shape can end with options {m:1 mirror on x=32, flat:1 no line where it meets shapes behind (markings),
       pat:"stripes"|"spots"|"dots", alt:"b" (pattern color), per:6, wid:2, ang:0, front:1 (front view only), back:1 (back view only)}
     mats are letters in spec.pal: { a: "#hex", ... }. spec.gold optionally gives the Golden colors. */
  function inShape(s, x, y) {
    switch (s[0]) {
      case "e": { const [, , cx, cy, rx, ry] = s, rot = typeof s[6] === "number" ? s[6] : 0; let dx = x - cx, dy = y - cy; if (rot) { const a = -rot * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a); const t = dx * c - dy * sn; dy = dx * sn + dy * c; dx = t; } return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1; }
      case "c": { const [, , cx, cy, r] = s; return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r; }
      case "p": { const pts = s[2]; let inside = false; for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) { const xi = pts[i], yi = pts[i + 1], xj = pts[j], yj = pts[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; }
      case "l": { const [, , x1, y1, x2, y2, r1] = s, r2 = typeof s[7] === "number" ? s[7] : r1; return capsule(x, y, x1, y1, x2, y2, r1, r2); }
      case "q": { const [, , x1, y1, cx, cy, x2, y2, r1] = s; const R2 = typeof s[9] === "number" ? s[9] : r1, N = 14; let px0 = x1, py0 = y1; for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t, qx = u * u * x1 + 2 * u * t * cx + t * t * x2, qy = u * u * y1 + 2 * u * t * cy + t * t * y2; if (capsule(x, y, px0, py0, qx, qy, r1 + (R2 - r1) * (i - 1) / N, r1 + (R2 - r1) * i / N)) return true; px0 = qx; py0 = qy; } return false; }
      case "r": { const [, , rx, ry, w, h] = s, rr = typeof s[6] === "number" ? s[6] : 0; if (x < rx || y < ry || x > rx + w || y > ry + h) return false; const r = rr || 0; if (!r) return true; const cx = Math.max(rx + r, Math.min(rx + w - r, x)), cy = Math.max(ry + r, Math.min(ry + h - r, y)); return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r; }
      case "dot": return Math.floor(x) === s[2] && Math.floor(y) === s[3];
    }
    return false;
  }
  function capsule(x, y, x1, y1, x2, y2, r1, r2) {
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy; let t = L ? ((x - x1) * dx + (y - y1) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
    const qx = x1 + t * dx - x, qy = y1 + t * dy - y, r = r1 + (r2 - r1) * t; return qx * qx + qy * qy <= r * r;
  }
  function mirrorShape(s) {
    const m = s.slice(); const fx = v => 64 - v;
    switch (s[0]) {
      case "e": m[2] = fx(s[2]); if (typeof s[6] === "number") m[6] = -s[6]; break;
      case "c": case "dot": m[2] = fx(s[2]); if (s[0] === "dot") m[2] = 63 - s[2]; break;
      case "p": m[2] = s[2].map((v, i) => (i % 2 ? v : fx(v))); break;
      case "l": m[2] = fx(s[2]); m[4] = fx(s[4]); break;
      case "q": m[2] = fx(s[2]); m[4] = fx(s[4]); m[6] = fx(s[6]); break;
      case "r": m[2] = fx(s[2] + s[4]); break;
      case "eye": case "blush": m[1] = fx(s[1]); break;
    }
    return m;
  }
  const optsOf = s => (s.length && typeof s[s.length - 1] === "object" && !Array.isArray(s[s.length - 1]) ? s[s.length - 1] : {});
  const LIGHT = [-0.55, -0.83];
  const GOLD = ["#f2c43c", "#e6a53a", "#f8e07a", "#d8903a"];
  function goldPal(pal) {
    // Golden BACemon: the main color turns gold, the rest shift toward warm colors
    const out = {}; const keys = Object.keys(pal);
    keys.forEach((k, i) => {
      const c = hex(pal[k]), [h, s, l] = hsl(c);
      if (i === 0) out[k] = l > 0.8 ? "#fff0b0" : l < 0.25 ? "#8a5a10" : (h > 30 && h < 70 && s > 0.45) ? "#d8902c" : GOLD[0];
      else if (s < 0.12) out[k] = pal[k];   // whites, greys and blacks stay
      else out[k] = fromHsl(h + 40, Math.min(1, s * 1.1), l);
    });
    return out;
  }
  // which way a shape's surface faces at (X,Y): x/y tilt in -1..1 (round shapes are domes, limbs are tubes, boxes and polygons have bevelled edges)
  const L3 = [-0.42, -0.52, 0.744];
  function toneOf(nx, ny, flat) {
    const d2 = Math.min(1, nx * nx + ny * ny), nz = Math.sqrt(1 - d2);
    const v = nx * L3[0] + ny * L3[1] + nz * L3[2];
    if (flat) return v > 0.97 ? 0 : v > -0.05 ? 1 : 2;     // markings: just a hint of shading
    return v > 0.955 ? 0 : v > 0.22 ? 1 : v > -0.32 ? 2 : 3;
  }
  function normalFn(s) {
    switch (s[0]) {
      case "c": return (X, Y) => [(X - s[2]) / s[4], (Y - s[3]) / s[4]];
      case "e": { const rot = typeof s[6] === "number" ? s[6] : 0, a = -rot * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
        return (X, Y) => { let dx = X - s[2], dy = Y - s[3]; if (rot) { const t = dx * c - dy * sn; dy = dx * sn + dy * c; dx = t; } let nx = dx / s[4], ny = dy / s[5]; if (rot) { const c2 = Math.cos(-a), s2 = Math.sin(-a), t = nx * c2 - ny * s2; ny = nx * s2 + ny * c2; nx = t; } return [nx, ny]; }; }
      case "l": { const [, , x1, y1, x2, y2, r1] = s, r2 = typeof s[7] === "number" ? s[7] : r1, dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
        return (X, Y) => { let t = L ? ((X - x1) * dx + (Y - y1) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); const r = Math.max(0.6, r1 + (r2 - r1) * t); return [(X - x1 - t * dx) / r, (Y - y1 - t * dy) / r]; }; }
      case "q": { const [, , x1, y1, cx, cy, x2, y2, r1] = s, R2 = typeof s[9] === "number" ? s[9] : r1, NN = 16, pts = [];
        for (let i = 0; i <= NN; i++) { const t = i / NN, u = 1 - t; pts.push([u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2, r1 + (R2 - r1) * t]); }
        return (X, Y) => { let best = 1e9, bx = 0, by = 0, br = 1; for (let i = 0; i < NN; i++) { const [ax, ay, ar] = pts[i], [ex, ey, er] = pts[i + 1], dx = ex - ax, dy = ey - ay, L = dx * dx + dy * dy; let t = L ? ((X - ax) * dx + (Y - ay) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); const qx = ax + t * dx, qy = ay + t * dy, d = (X - qx) ** 2 + (Y - qy) ** 2; if (d < best) { best = d; bx = qx; by = qy; br = ar + (er - ar) * t; } } br = Math.max(0.6, br); return [(X - bx) / br, (Y - by) / br]; }; }
      case "r": { const [, , rx, ry, w, h] = s, b = Math.max(1.6, Math.min(4, Math.min(w, h) * 0.24));
        return (X, Y) => { const dl = X - rx, dr = rx + w - X, dt = Y - ry, db = ry + h - Y; const tx = dl < b ? -(1 - dl / b) : dr < b ? 1 - dr / b : 0, ty = dt < b ? -(1 - dt / b) : db < b ? 1 - db / b : 0; return [tx * 0.9, ty * 0.9]; }; }
      case "p": { const pts = s[2], n = pts.length / 2; let gx = 0, gy = 0; for (let i = 0; i < n; i++) { gx += pts[i * 2]; gy += pts[i * 2 + 1]; } gx /= n; gy /= n;
        let area = 0; for (let i = 0, j = n - 1; i < n; j = i++) area += (pts[j * 2] - pts[i * 2]) * (pts[j * 2 + 1] + pts[i * 2 + 1]); const sgn = area > 0 ? 1 : -1;
        const b = Math.max(1.6, Math.min(3.2, Math.sqrt(Math.abs(area) / 2) * 0.18));
        return (X, Y) => { let best = 1e9, ox = 0, oy = 0; for (let i = 0, j = n - 1; i < n; j = i++) { const ax = pts[j * 2], ay = pts[j * 2 + 1], ex = pts[i * 2], ey = pts[i * 2 + 1], dx = ex - ax, dy = ey - ay, L = dx * dx + dy * dy || 1; let t = ((X - ax) * dx + (Y - ay) * dy) / L; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(X - ax - t * dx, Y - ay - t * dy); if (d < best) { best = d; const ll = Math.sqrt(L); ox = dy / ll * sgn; oy = -dx / ll * sgn; } }
          // make sure the edge normal points out of the shape
          if ((X - gx) * ox + (Y - gy) * oy < 0 && best > 0.5) { ox = -ox; oy = -oy; }
          const f = best < b ? (1 - best / b) * 0.9 : 0; return [ox * f, oy * f]; }; }
    }
    return () => [0, 0];
  }
  let pixRender = null;   // mon/pix.js draws the hand-drawn sprites (the ones with `rows`)
  function setPix(fn) { pixRender = fn; }
  function mon(spec, o) {
    if (spec.rows && pixRender) return pixRender(spec, o);
    o = o || {}; const S = o.size || 64, k = S / 64, back = !!o.back;
    const pal = o.gold ? (spec.gold || goldPal(spec.pal)) : spec.pal;
    const mats = {}; for (const m in pal) mats[m] = Array.isArray(pal[m]) && typeof pal[m][0] !== "number" ? pal[m].map(hex) : ramp(pal[m]);
    const list = [];
    for (const s of spec.s) {
      const op = optsOf(s);
      const isFace = s[0] === "eye" || s[0] === "mouth" || s[0] === "blush" || op.front;
      if (back && isFace) continue; if (!back && op.back) continue;
      list.push(s); if (op.m) list.push(mirrorShape(s));
    }
    const N = S * S, own = new Int16Array(N).fill(-1), col = new Array(N).fill(null);
    const shapes = list.filter(s => !["eye", "mouth", "blush"].includes(s[0]));
    // 1) which shape owns each pixel, and how much it faces the light (FireRed-style form shading:
    //    mostly base color, a soft shadow on the far side, a thin dark edge, and a small highlight spot)
    const tone = new Int8Array(N).fill(1), matOf = new Array(N).fill(null);
    shapes.forEach((s, si) => {
      const op = optsOf(s), m = mats[s[1]] || ramp("#ff00ff");
      const nrm = normalFn(s);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const X = (x + 0.5) / k, Y = (y + 0.5) / k;
        if (!inShape(s, X, Y)) continue;
        const p = y * S + x;
        if (op.cut) { own[p] = -1; col[p] = null; matOf[p] = null; continue; }
        own[p] = si;
        let mm = m;
        if (op.pat) {
          const alt = mats[op.alt] || m, per = op.per || 6, wid = op.wid || 2;
          if (op.pat === "stripes") { const a = (op.ang || 0) * Math.PI / 180, t = X * Math.cos(a) + Y * Math.sin(a) + (op.off || 0); if (((t % per) + per) % per < wid) mm = alt; }
          else if (op.pat === "spots" || op.pat === "dots") { const cell = per, gx = Math.floor(X / cell), gy = Math.floor(Y / cell); const hx = hash(gx, gy, 3), hy = hash(gx, gy, 5), cx2 = (gx + 0.25 + hx * 0.5) * cell, cy2 = (gy + 0.25 + hy * 0.5) * cell, rr = op.pat === "dots" ? wid * 0.6 : wid; if (hash(gx, gy, 9) < (op.dens || 0.6) && (X - cx2) ** 2 + (Y - cy2) ** 2 <= rr * rr) mm = alt; }
        }
        matOf[p] = mm;
        if (s[0] === "dot") { tone[p] = op.sh === undefined ? 1 : op.sh; continue; }
        if (op.nosh) { tone[p] = 1; continue; }
        const [nx, ny] = nrm(X, Y);
        tone[p] = toneOf(nx, ny, op.flat);
      }
    });
    // 2) clean up: no lone pixels of a shade (hand-pixeled art doesn't have them)
    for (let pass = 0; pass < 2; pass++) {
      const t2 = tone.slice();
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const p = y * S + x, i = own[p]; if (i < 0 || shapes[i][0] === "dot") continue;
        const cnt = [0, 0, 0, 0]; let same = 0, nb = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= S || yy >= S) continue;
          const q = yy * S + xx; if (own[q] !== i || matOf[q] !== matOf[p]) continue;
          nb++; cnt[tone[q]]++; if (tone[q] === tone[p]) same++;
        }
        if (nb >= 3 && same === 0) { let best = 1, bc = -1; for (let t = 0; t < 4; t++) if (cnt[t] > bc) { bc = cnt[t]; best = t; } t2[p] = best; }
        else if (tone[p] === 0 && same <= 1 && nb >= 3) t2[p] = 1;   // highlights come in little clusters, not single pixels
      }
      tone.set(t2);
    }
    for (let p = 0; p < N; p++) if (own[p] >= 0 && matOf[p]) col[p] = matOf[p][tone[p]];
    // lines where a shape sits in front of another one
    const outc = col.slice();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const p = y * S + x, i = own[p]; if (i < 0) continue;
      const si = shapes[i], op = optsOf(si); if (op.flat || si[0] === "dot") continue;
      let line = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= S || yy >= S) continue; const j = own[yy * S + xx]; if (j >= 0 && j < i && !optsOf(shapes[j]).noline) { line = true; break; } }
      if (line) { const m = mats[si[1]]; outc[p] = op.soft ? m[3] : m[4]; }
    }
    const im = mk(S, S);
    for (let p = 0; p < N; p++) if (outc[p]) px(im, p % S, (p / S) | 0, outc[p]);
    // face
    for (const s of list) {
      if (s[0] === "eye") eye(im, s, k, spec);
      else if (s[0] === "mouth") mouth(im, s, k, spec);
      else if (s[0] === "blush") { const cx = Math.round(s[1] * k), cy = Math.round(s[2] * k), c = hex(spec.blush || "#f88898"); for (let dx = -1; dx <= 1; dx++) px(im, cx + dx, cy, c); if (k >= 1) { px(im, cx, cy + 1, c); px(im, cx - 2, cy, c); px(im, cx + 2, cy, c); } }
    }
    // outside outline (one pixel all the way round)
    const final = mk(S, S); final.d.set(im.d);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (get(im, x, y)) continue;
      let best = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= S || yy >= S) continue; const j = own[yy * S + xx]; if (j >= 0) { best = mats[shapes[j][1]][4]; break; } if (get(im, xx, yy)) best = hex("#202028"); }
      if (best) px(final, x, y, mix(best, [14, 12, 22, 255], 0.55));
    }
    if (back) { const f = mk(S, S); blit(f, final, 0, 0, true); return f; }
    return final;
  }
  function eye(im, s, k, spec) {
    const cx = s[1] * k, cy = s[2] * k, r = Math.max(1, s[3] * k), style = typeof s[4] === "string" ? s[4] : "round", iris = hex(typeof s[5] === "string" ? s[5] : spec.eye || "#202028"), look = typeof s[6] === "number" ? s[6] : 0, W = hex("#ffffff"), K = hex("#18181f");
    const R = Math.round(r);
    if (style === "dot") { for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= r * r + 0.5) px(im, Math.round(cx + x), Math.round(cy + y), K); if (R >= 2) px(im, Math.round(cx - R / 2), Math.round(cy - R / 2), W); return; }
    if (style === "closed" || style === "happy") { for (let x = -R; x <= R; x++) { const y = Math.round(-Math.sqrt(Math.max(0, r * r - x * x)) * 0.6); px(im, Math.round(cx + x), Math.round(cy + y), K); } return; }
    if (style === "sleepy") { for (let x = -R; x <= R; x++) { px(im, Math.round(cx + x), Math.round(cy), K); if (Math.abs(x) < R) px(im, Math.round(cx + x), Math.round(cy + 1), iris); } return; }
    const ry = style === "tall" ? r * 1.35 : r, rx = r;
    for (let y = -Math.ceil(ry) - 1; y <= Math.ceil(ry) + 1; y++) for (let x = -R - 1; x <= R + 1; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      const X = Math.round(cx + x), Y = Math.round(cy + y);
      if (d <= 1) {
        // FireRed-style eye: the iris fills most of it (a little white shows), a dark pupil, and a tiny highlight
        const px2 = x - look * r * 0.25, py = y - ry * 0.24;
        const pd = (px2 * px2) / (rx * rx * 0.78) + (py * py) / (ry * ry * 0.8);
        let c = W;
        if (pd <= 1) c = style === "angry" || style === "small" ? K : iris;
        if (pd <= 0.3 && style !== "small") c = K;
        const hx0 = Math.round(-rx * 0.38), hy0 = Math.round(-ry * 0.42), hs = r >= 3 ? 2 : 1;
        if (x >= hx0 && x < hx0 + hs && y >= hy0 && y < hy0 + hs) c = W;
        px(im, X, Y, c);
      } else if (d <= 1.0 + 2.2 / Math.max(2, r)) px(im, X, Y, K);
    }
    if (style === "angry") { const dir = cx < 32 * k ? 1 : -1; for (let i = -R - 1; i <= R + 1; i++) px(im, Math.round(cx + i), Math.round(cy - ry - 1 + (i * dir) * 0.45), K); }
  }
  function mouth(im, s, k, spec) {
    const cx = s[1] * k, cy = s[2] * k, w = Math.max(2, s[3] * k), style = typeof s[4] === "string" ? s[4] : "smile", K = hex("#18181f"), Rd = hex("#c83848"), Pk = hex("#f87888"), W = hex("#ffffff");
    const hw = Math.round(w / 2);
    if (style === "line") { for (let x = -hw; x <= hw; x++) px(im, Math.round(cx + x), Math.round(cy), K); return; }
    if (style === "smile" || style === "fang") {
      for (let x = -hw; x <= hw; x++) { const y = Math.round((1 - (x * x) / (hw * hw)) * Math.max(1, w * 0.22)); px(im, Math.round(cx + x), Math.round(cy + y), K); }
      if (style === "fang") { px(im, Math.round(cx - hw / 2), Math.round(cy + 1), W); px(im, Math.round(cx - hw / 2), Math.round(cy + 2), W); }
      return;
    }
    if (style === "cat" || style === "w") { for (let x = -hw; x <= hw; x++) { const y = Math.round(Math.abs(Math.sin((x / hw) * Math.PI)) * Math.max(1, w * 0.2)); px(im, Math.round(cx + x), Math.round(cy + y), K); } return; }
    if (style === "open" || style === "o" || style === "grin") {
      const h = style === "o" ? hw : Math.max(2, Math.round(w * 0.45));
      for (let y = 0; y <= h; y++) for (let x = -hw; x <= hw; x++) {
        const inside = style === "o" ? (x * x) / (hw * hw) + ((y - h / 2) ** 2) / ((h / 2 + 0.5) ** 2) <= 1 : y <= h * Math.sqrt(Math.max(0, 1 - (x * x) / ((hw + 0.5) * (hw + 0.5))));
        if (!inside) continue;
        const edge = !(style === "o" ? (x * x) / ((hw - 1) ** 2 || 1) + ((y - h / 2) ** 2) / ((h / 2 - 0.5) ** 2 || 1) <= 1 : y < h * Math.sqrt(Math.max(0, 1 - (x * x) / (hw * hw))) - 0.8 && y > 0);
        let c = edge ? K : Rd; if (!edge && y >= h - 1 - (style === "grin" ? 0 : 0) && Math.abs(x) < hw - 1) c = Pk;
        if (style === "grin" && !edge && y <= 1) c = W;
        px(im, Math.round(cx + x), Math.round(cy + y), c);
      }
    }
  }


  /* ---------------- trainers in battle: a full-size (64x64) picture built from the same look as the walking sprite,
     drawn with the BACemon renderer so it matches (FireRed draws every trainer at full size, never blown up) ---------------- */
  // skin gets warm tan shadows (the regular ramp would push them toward pink)
  function skinRamp(c) {
    const [h, sat, l] = hsl(hex(c)), f = (dl, ds, dh) => { const o = fromHsl(h + dh, Math.max(0, Math.min(1, sat * ds)), Math.max(0.05, Math.min(0.97, l + dl))); return "#" + [o[0], o[1], o[2]].map(v => v.toString(16).padStart(2, "0")).join(""); };
    return [f(0.08, 0.9, 4), c, f(-0.12, 1.0, -4), f(-0.24, 1.0, -8), f(-0.48, 0.9, -10)];
  }
  function trainer(look, o) {
    look = look || {}; o = o || {};
    const acc = [].concat(look.acc || []), has = a => acc.includes(a), st = look.style || "short";
    const pal = { S: skinRamp(look.skin || "#f8d0a8"), H: look.hair || "#704020", C: look.shirt || "#e04848", P: look.pants || "#405080", B: look.shoes || "#303038",
      A: look.hat || look.shirt || "#e04848", Z: look.accC || "#3a3a48", Y: look.straw || "#f8d038", R: look.band || "#d83a3a", z: "#5a7088", T: look.tieC || "#d83a3a",
      N: look.apronC || "#f4f4f4", Q: look.patC || "#f8d038", W: "#f8f8f8", K: "#303038" };
    const s = [];
    // hair that hangs behind the head
    if (st === "long") s.push(["e", "H", 32, 25, 11.5, 12]);
    if (has("fin")) s.push(["p", "Z", [27, 6, 33, -1, 38, 7]]);
    if (has("catears") || has("dogears")) {
      if (has("catears")) s.push(["p", "H", [22, 13, 22, 3, 29, 9], { m: 1 }]);
      else s.push(["e", "Z", 21.5, 21, 3.5, 7, 15, { m: 1 }]);
    }
    if (look.pat === "hood") s.push(["e", "C", 32, 22, 12, 11]);
    // legs, shoes, body, arms
    s.push(["l", "P", 28.5, 45, 28.5, 58, 3.4, 3], ["l", "P", 35.5, 45, 35.5, 58, 3.4, 3]);
    s.push(["e", "B", 27.5, 60, 4.2, 2.4], ["e", "B", 36.5, 60, 4.2, 2.4]);
    s.push(["l", "C", 23.5, 32, 18.5, 45, 3.4, 3], ["l", "C", 40.5, 32, 45.5, 45, 3.4, 3]);
    s.push(["c", "S", 18.5, 47, 2.6], ["c", "S", 45.5, 47, 2.6]);
    s.push(["r", "C", 22.5, 28, 19, 19, 5]);
    // what's on the shirt
    const pt = look.pat;
    if (pt === "tie") s.push(["p", "T", [31, 29, 33, 29, 34, 40, 32, 43, 30, 40], { flat: 1, front: 1 }]);
    if (pt === "apron") s.push(["r", "N", 25, 34, 14, 13, 2, { flat: 1, front: 1 }]);
    if (pt === "vest") s.push(["r", "K", 22.5, 29, 6, 17, 2, { flat: 1 }], ["r", "K", 35.5, 29, 6, 17, 2, { flat: 1 }]);
    if (pt === "stripes") s[s.length - 1] = ["r", "C", 22.5, 28, 19, 19, 5, { pat: "stripes", alt: "W", per: 4, wid: 1.4 }];
    if (pt === "dots") s[s.length - 1] = ["r", "C", 22.5, 28, 19, 19, 5, { pat: "dots", alt: "W", per: 4, wid: 1.6, dens: 0.8 }];
    if (pt === "buttons") s.push(["dot", "W", 32, 32], ["dot", "W", 32, 36], ["dot", "W", 32, 40]);
    if (pt === "logo") s.push(["r", "Q", 34, 31, 5, 5, 1, { flat: 1, front: 1 }]);
    if (pt === "heart") s.push(["c", "R", 30.5, 34, 1.6, { flat: 1, front: 1 }], ["c", "R", 33.5, 34, 1.6, { flat: 1, front: 1 }], ["p", "R", [29, 34.5, 35, 34.5, 32, 38], { flat: 1, front: 1 }]);
    // head and hair
    s.push(["r", "S", 29.5, 25, 5, 4, 1, { flat: 1, noline: 1 }]);
    s.push(["c", "S", 32, 19, 8.6]);
    if (o.back && st !== "shark") s.push(["c", st === "bald" ? "S" : "H", 32, 18.5, 8.8]);
    if (st === "short") s.push(["e", "H", 32, 13.5, 9.4, 5.5], ["p", "H", [23.5, 15, 27, 12, 30, 17, 33, 12, 36, 17, 39, 12, 41, 16, 40.5, 11, 23.5, 11], { front: 1 }]);
    if (st === "spiky") s.push(["p", "H", [22.5, 18, 21, 8, 25, 10, 26, 3, 30, 8, 33, 1, 35, 8, 39, 3, 39.5, 10, 43, 8, 41.5, 18, 38, 13, 34, 16, 30, 13, 26, 16]]);
    if (st === "long") s.push(["e", "H", 32, 13.5, 9.6, 6], ["p", "H", [23, 14, 23, 27, 26, 27, 26, 16], { m: 1, front: 1 }]);
    if (st === "bun") s.push(["c", "H", 32, 8, 4.2], ["e", "H", 32, 14, 9.4, 5.5]);
    if (st === "bald") s.push(["e", "H", 23.5, 19, 1.8, 3.5, { m: 1 }]);
    if (st === "shark") {
      // the hood goes round the whole head; the face shows through the mouth, ringed with teeth
      const i = s.findIndex(x => x[0] === "c" && x[1] === "S" && x[4] === 8.6);
      const hood = [["e", "Z", 32, 17.5, 11.5, 11], ["p", "Z", [37, 7, 44, 1, 43, 10]]];
      s.splice(i, 0, ...hood);
      if (!o.back) {
        s[i + hood.length] = ["c", "S", 31, 20, 6.6];
        for (const tx of [25.6, 29, 32.4, 35.8]) s.push(["p", "W", [tx - 1.9, 13, tx + 1.9, 13, tx, 17.4], { flat: 1, front: 1 }]);
        for (const tx of [27.2, 30.6, 34]) s.push(["p", "W", [tx - 1.9, 27.2, tx + 1.9, 27.2, tx, 23], { flat: 1, front: 1 }]);
        s.push(["l", "z", 40.5, 16, 40.5, 20, 0.5, 0.5, { flat: 1 }], ["l", "z", 42.5, 16.5, 42.5, 20.5, 0.5, 0.5, { flat: 1 }], ["c", "K", 39, 12.5, 0.9]);
      } else s[i + hood.length] = ["c", "Z", 32, 18.5, 8.8, { flat: 1 }];
    }
    if (st === "cap") s.push(["e", "A", 32, 13, 9.6, 6], ["e", "A", o.back ? 32 : 30, 16, 12, 2.6, { flat: 1 }], ["r", "W", 30, 9, 4, 3, 1, { flat: 1, front: 1 }]);
    if (look.pat === "hood") s.push(["q", "C", 23, 22, 32, 8, 41, 22, 1.6, 1.6]);
    // accessories
    if (has("tophat")) s.push(["e", "Z", 32, 11.5, 11, 2.2], ["r", "Z", 25.5, 0, 13, 11, 1], ["r", "R", 25.5, 7, 13, 2, 0, { flat: 1 }]);
    if (has("beanie")) s.push(["e", "Z", 32, 12.5, 9.8, 7], ["r", "Z", 22.5, 13, 19, 3, 1], ["c", "Z", 32, 4.5, 2.2]);
    if (has("hardhat")) s.push(["e", "Y", 32, 12.5, 9.6, 6.5], ["e", "Y", 32, 15, 12.5, 2.2, { flat: 1 }]);
    if (has("flatcap")) s.push(["e", "Z", 32, 12, 9.8, 4.8], ["e", "Z", o.back ? 32 : 29, 14.5, 11.5, 2.2, { flat: 1 }]);
    if (has("boater")) s.push(["e", "Y", 32, 13.5, 14, 2.6], ["r", "Y", 24.5, 6, 15, 7, 1], ["r", "R", 24.5, 10, 15, 2, 0, { flat: 1 }]);
    if (has("chef")) s.push(["c", "W", 28, 6, 5], ["c", "W", 36, 6, 5], ["c", "W", 32, 4, 5.5], ["r", "W", 25, 7, 14, 7, 1]);
    if (has("crown")) s.push(["p", "Y", [25, 12, 25, 4, 28.5, 8, 32, 2, 35.5, 8, 39, 4, 39, 12]]);
    if (has("bow")) s.push(["p", "Z", [32, 9, 26, 5, 26, 13], { flat: 1 }], ["p", "Z", [32, 9, 38, 5, 38, 13], { flat: 1 }], ["c", "Z", 32, 9, 1.6]);
    if (has("headset")) s.push(["q", "K", 22.5, 18, 32, 6, 41.5, 18, 1, 1], ["e", "K", 22.5, 20, 2, 3], ["e", "K", 41.5, 20, 2, 3], ["l", "K", 23, 22, 28, 25.5, 0.6, 0.6, { front: 1 }]);
    if (has("straw")) s.push(["e", "Y", 32, 13.5, 13.5, 2.6], ["e", "Y", 32, 10, 8.5, 4.5]);
    if (!o.back) {
      s.push(["eye", 28.6, 20, 1.6, "dot"], ["eye", 35.4, 20, 1.6, "dot"], ["mouth", 32, 24.5, 3, "smile"]);
      if (has("glasses") || has("round")) s.push(["q", "K", 25.5, 20, 28.6, 16.5, 31.5, 20, 0.6, 0.6, { flat: 1 }], ["q", "K", 25.5, 20, 28.6, 23.5, 31.5, 20, 0.6, 0.6, { flat: 1 }], ["q", "K", 32.5, 20, 35.4, 16.5, 38.5, 20, 0.6, 0.6, { flat: 1 }], ["q", "K", 32.5, 20, 35.4, 23.5, 38.5, 20, 0.6, 0.6, { flat: 1 }]);
    }
    return mon({ pal, s }, { back: o.back });
  }
  return { EXTRA, hooks, addTile, grassTile, waterTile, T, hex, ramp, mix, hsl, fromHsl, mk, px, get, rect, blit, fromRows, hash, FONT, glyph, textWidth, text, TP, tile, TILE_FRAMES, building, ROOFS, person, HEAD, mon, goldPal, trainer, setPix, drawEye: eye, drawMouth: mouth };
});
