/* ==========================================================================
   mon/decor.js  |  BACemon: buildings and furniture modeled on the real places
   --------------------------------------------------------------------------
   Mortimer's House is the house from the BAC videos: the modern white house
   with big glass windows outside, and inside the study (dark bookcase wall,
   the black leather Chesterfield, the desk with the lamp, the colorful rug),
   the cozy fireplace room and the bedroom upstairs.
   Vanilla Gorilla City is Hell's Kitchen in New York: brick walk-ups with
   fire escapes, yellow cabs, a bodega, a Broadway theatre, and the Vanilla
   Gorilla cafe (clean and bright inside, cartoon gorillas on the walls, a big
   couch, Pastrinos in the case, free Wi-Fi).
   ART.building(w, h, {kind}) draws FACADE[kind] when there is one.
   Tiles: m_ Mortimer's House, c_ the cafe, n_ New York apartments,
   b_ the bodega (the Mart), h_ the BAC Center.
   ========================================================================== */
(function (root, f) { const A = typeof module === "object" && module.exports ? require("./art.js") : root.ART; f(A); })(typeof self !== "undefined" ? self : this, function (A) {
  "use strict";
  const { addTile, px, hex, hash, mk, get, blit } = A;
  // Words painted on buildings and signs use their own small, blocky lettering (5 pixels tall, like the
  // shop and gym signs in the old games), not the text-box font. Lowercase is drawn as capitals.
  const SIGN_FONT = {
    A: [".##.", "#..#", "####", "#..#", "#..#"], B: ["###.", "#..#", "###.", "#..#", "###."], C: [".###", "#...", "#...", "#...", ".###"], D: ["###.", "#..#", "#..#", "#..#", "###."],
    E: ["####", "#...", "###.", "#...", "####"], F: ["####", "#...", "###.", "#...", "#..."], G: [".###", "#...", "#.##", "#..#", ".###"], H: ["#..#", "#..#", "####", "#..#", "#..#"],
    I: ["###", ".#.", ".#.", ".#.", "###"], J: ["..##", "...#", "...#", "#..#", ".##."], K: ["#..#", "#.#.", "##..", "#.#.", "#..#"], L: ["#...", "#...", "#...", "#...", "####"],
    M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"], N: ["#...#", "##..#", "#.#.#", "#..##", "#...#"], O: [".##.", "#..#", "#..#", "#..#", ".##."], P: ["###.", "#..#", "###.", "#...", "#..."],
    Q: [".##.", "#..#", "#..#", "#.#.", ".#.#"], R: ["###.", "#..#", "###.", "#.#.", "#..#"], S: [".###", "#...", ".##.", "...#", "###."], T: ["###", ".#.", ".#.", ".#.", ".#."],
    U: ["#..#", "#..#", "#..#", "#..#", ".##."], V: ["#...#", "#...#", ".#.#.", ".#.#.", "..#.."], W: ["#...#", "#...#", "#.#.#", "##.##", "#...#"], X: ["#..#", "#..#", ".##.", "#..#", "#..#"],
    Y: ["#.#", "#.#", ".#.", ".#.", ".#."], Z: ["####", "..#.", ".#..", "#...", "####"],
    "0": ["###", "#.#", "#.#", "#.#", "###"], "1": [".#.", "##.", ".#.", ".#.", "###"], "2": ["###.", "...#", ".##.", "#...", "####"], "3": ["###.", "...#", ".##.", "...#", "###."],
    "4": ["#..#", "#..#", "####", "...#", "...#"], "5": ["####", "#...", "###.", "...#", "###."], "6": [".##.", "#...", "###.", "#..#", ".##."], "7": ["####", "...#", "..#.", ".#..", ".#.."],
    "8": [".##.", "#..#", ".##.", "#..#", ".##."], "9": [".##.", "#..#", ".###", "...#", ".##."],
    " ": ["..", "..", "..", "..", ".."], ".": [".", ".", ".", ".", "#"], ",": [".", ".", ".", "#", "#"], ":": [".", "#", ".", "#", "."], "!": ["#", "#", "#", ".", "#"], "'": ["#", "#", ".", ".", "."],
    "?": ["###.", "...#", ".##.", "....", ".#.."], "-": ["...", "...", "###", "...", "..."], "+": ["...", ".#.", "###", ".#.", "..."], "&": [".#..", "#.#.", ".#.#", "#.#.", ".#.#"], "/": ["...#", "..#.", ".#..", "#...", "...."],
  };
  const sGlyph = ch => SIGN_FONT[ch] || SIGN_FONT[String(ch).toUpperCase()] || SIGN_FONT["?"];
  function textWidth(s) { let w = 0; for (const ch of String(s)) w += sGlyph(ch)[0].length + 1; return Math.max(0, w - 1); }
  // y is where a line of the old text-box font would start; the sign letters sit centered on that line
  function text(im, s, x, y, c, shadow) {
    const col = hex(c), sc = shadow ? hex(shadow) : null; let cx = Math.round(x); y = Math.round(y) + 2;
    for (const ch of String(s)) {
      const g = sGlyph(ch);
      for (let j = 0; j < 5; j++) for (let i = 0; i < g[j].length; i++) if (g[j][i] === "#") { if (sc) px(im, cx + i, y + j + 1, sc); }
      for (let j = 0; j < 5; j++) for (let i = 0; i < g[j].length; i++) if (g[j][i] === "#") px(im, cx + i, y + j, col);
      cx += g[0].length + 1;
    }
    return cx;
  }
  A.signText = text; A.signTextWidth = textWidth; A.hooks.signText = text; A.hooks.signTextWidth = textWidth;
  const K = "#28303c";
  const R = (im, x, y, w, h, c) => { if (w <= 0 || h <= 0) return; c = hex(c); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(im, i, j, c); };
  const P = (im, x, y, c) => px(im, x, y, hex(c));
  const HL = (im, x, y, w, c) => R(im, x, y, w, 1, c);
  const VL = (im, x, y, h, c) => R(im, x, y, 1, h, c);
  const FACADE = {};
  const DEC = (() => { try { return new Date().getMonth() === 11; } catch (e) { return false; } })();
  A.DECEMBER = DEC;
  // text with a 1px outline
  function textO(im, s, x, y, c, o) {
    const w = textWidth(s) + 2, t = mk(w, 12), out = mk(w, 12); text(t, s, 1, 1, c);
    const oc = hex(o);
    for (let j = 0; j < 12; j++) for (let i = 0; i < w; i++) { const g = get(t, i, j); if (g) px(out, i, j, g); else if (get(t, i + 1, j) || get(t, i - 1, j) || get(t, i, j + 1) || get(t, i, j - 1)) px(out, i, j, oc); }
    blit(im, out, x - 1, y - 1);
  }
  // one 16px slice of a picture drawn across several tiles
  function slice(im, big, part, dy) { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const g = get(big, i + part * 16, j - (dy || 0)); if (g) px(im, i, j, g); } }
  function multi(prefix, n, draw, frames) {   // draw(big, frame) paints an n-tile-wide picture; tiles prefix1..prefixN
    for (let k = 0; k < n; k++) addTile(prefix + (k + 1), (im, f) => { const big = mk(n * 16, 16); draw(big, f || 0); slice(im, big, k); });
    void frames;
  }
  function multi2(prefix, n, draw) {   // n wide, 2 tall: prefix + "T1".."Tn" (top) and "B1".."Bn" (bottom)
    for (let r = 0; r < 2; r++) for (let k = 0; k < n; k++) addTile(prefix + (r ? "B" : "T") + (k + 1), (im, f) => { const big = mk(n * 16, 32); draw(big, f || 0); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const g = get(big, i + k * 16, j + r * 16); if (g) px(im, i, j, g); } });
  }
  function planks(im, base, seam, hi, grain, seed) {
    R(im, 0, 0, 16, 16, base);
    for (let r = 0; r < 4; r++) { const y = r * 4, off = [0, 9, 4, 13][r]; HL(im, 0, y + 3, 16, seam); VL(im, off, y, 3, seam); HL(im, (off + 2) % 16, y, 5, hi); }
    for (let i = 0; i < 6; i++) P(im, (hash(i, 3, seed) * 16) | 0, ((hash(3, i, seed) * 4) | 0) * 4 + 1, grain);
  }
  function wallTop(im, base, molding, light, shadow) { R(im, 0, 0, 16, 16, base); HL(im, 0, 0, 16, molding); HL(im, 0, 1, 16, light); HL(im, 0, 2, 16, molding); HL(im, 0, 3, 16, shadow); }
  function wallLow(im, base, board, light, dark) { R(im, 0, 0, 16, 16, base); HL(im, 0, 11, 16, light); R(im, 0, 12, 16, 3, board); HL(im, 0, 15, 16, dark); }
  function bricks(im, base, mortar, dark, light, seed) {
    R(im, 0, 0, 16, 16, base);
    for (let y = 0; y < 16; y += 4) { HL(im, 0, y + 3, 16, mortar); const o = (y / 4) % 2 ? 4 : 0; for (let x = o; x < 16; x += 8) VL(im, x, y, 3, mortar); for (let x = o; x < 16; x += 8) { if (hash(x, y, seed) < 0.35) R(im, x + 1, y, 7, 3, dark); else if (hash(y, x, seed) < 0.2) R(im, x + 1, y, 7, 1, light); } }
  }
  const BOOKS = ["#7a2e24", "#a0603a", "#5a4632", "#c8b088", "#3a4a38", "#6a2a3a", "#2e3e5a", "#b08850", "#4a3a2a"];
  function shelfRow(im, x0, x1, y, h, seed, cols) {
    cols = cols || BOOKS; let x = x0, i = 0;
    while (x < x1) { const w = 1 + ((hash(i, y, seed) * 2.2) | 0), bh = h - ((hash(y, i, seed) * 3) | 0); if (hash(i, i, seed + y) < 0.1) { x += 2; i++; continue; } R(im, x, y + h - bh, Math.min(w, x1 - x), bh, cols[(hash(i, seed, y) * cols.length) | 0]); if (w > 1 && bh > 3) P(im, x, y + h - bh + 1, "#e8d8b0"); x += w; i++; }
  }

  /* ======================= Mortimer's House ======================= */
  const MF = im => planks(im, "#e4d2b4", "#bba78a", "#f2e6d0", "#d6c2a0", 3);
  addTile("m_floor", MF);
  addTile("m_wT", im => wallTop(im, "#f4f1ea", "#c8c0b0", "#ffffff", "#e6e0d4"));
  addTile("m_wB", im => wallLow(im, "#f4f1ea", "#ece6da", "#ffffff", "#b8ad98"));
  // the tall window with white sheer curtains (left side of the study)
  multi2("m_win", 1, big => {
    R(big, 0, 0, 16, 32, "#f4f1ea"); HL(big, 0, 0, 16, "#c8c0b0"); HL(big, 0, 1, 16, "#ffffff"); HL(big, 0, 2, 16, "#c8c0b0"); HL(big, 0, 3, 16, "#e6e0d4");
    R(big, 2, 5, 12, 22, "#ffffff"); R(big, 3, 6, 10, 20, "#cfe6f4"); R(big, 3, 6, 4, 6, "#eef8ff"); R(big, 7, 6, 2, 20, "#ffffff"); HL(big, 3, 16, 10, "#ffffff");
    HL(big, 1, 4, 14, "#7a7a7a");
    for (const x0 of [1, 11]) { R(big, x0, 5, 4, 23, "#fbfbfb"); VL(big, x0 + 1, 6, 21, "#e4e4e4"); VL(big, x0 + 3, 7, 20, "#ececec"); }
    R(big, 1, 27, 14, 1, "#ffffff"); HL(big, 0, 28, 16, "#ece6da"); R(big, 0, 28, 16, 3, "#ece6da"); HL(big, 0, 27, 16, "#ffffff"); HL(big, 0, 31, 16, "#b8ad98");
  });
  // the "Mortimer" sign from the show: red M, white letters, across 3 upper wall tiles
  multi("m_sign", 3, big => {
    for (let k = 0; k < 3; k++) { const t = mk(16, 16); wallTop(t, "#f4f1ea", "#c8c0b0", "#ffffff", "#e6e0d4"); blit(big, t, k * 16, 0); }
    const s = "ortimer", w = textWidth("M") + 1 + textWidth(s), x = Math.round(24 - w / 2);
    textO(big, "M", x, 5, "#e8302c", K);
    textO(big, s, x + textWidth("M") + 1, 5, "#ffffff", K);
  });
  // the dark wood bookcase wall with glass doors (2 tall)
  function bookcase(big, seed, lamp) {
    R(big, 0, 0, 16, 32, "#2b1d15"); R(big, 0, 0, 16, 3, "#4e3727"); HL(big, 0, 3, 16, "#1c130e");
    for (const [y, h] of [[5, 6], [13, 6], [21, 5]]) { R(big, 1, y, 14, h, "#160f0b"); shelfRow(big, 2, 14, y, h, seed + y); HL(big, 1, y + h, 14, "#3d2a1e"); }
    if (lamp) { R(big, 5, 13, 6, 3, "#f6e8c6"); R(big, 7, 16, 2, 3, "#c8a048"); R(big, 3, 17, 10, 2, "#160f0b"); R(big, 6, 18, 4, 1, "#c8a048"); }
    R(big, 1, 27, 14, 4, "#3a281c"); VL(big, 8, 27, 4, "#22170f"); P(big, 6, 29, "#d8b060"); P(big, 10, 29, "#d8b060");
    VL(big, 0, 0, 32, "#1a110c"); VL(big, 15, 0, 32, "#3d2a1e");
    for (let j = 6; j < 26; j++) { const i = 3 + ((j * 0.5) | 0); if (i < 14 && j % 7 < 4) P(big, i, j, "#5a4a40"); }
    HL(big, 0, 31, 16, "#120c08");
  }
  multi2("m_case", 1, big => bookcase(big, 11));
  multi2("m_caseL", 1, big => bookcase(big, 23, true));
  multi2("m_caseB", 1, big => bookcase(big, 37));
  // warm library shelves (the library room)
  multi2("m_lib", 1, big => {
    R(big, 0, 0, 16, 32, "#7a4824"); R(big, 0, 0, 16, 3, "#a0602e"); HL(big, 0, 3, 16, "#4a2a14");
    for (const [y, h] of [[5, 6], [13, 6], [21, 6]]) { R(big, 1, y, 14, h, "#3a200e"); shelfRow(big, 2, 14, y, h, 50 + y, ["#8a2a22", "#2e4a7a", "#2e6a3a", "#c89848", "#6a3a6a", "#b85a2a", "#3a6a7a", "#d8c090"]); HL(big, 1, y + h, 14, "#9a5e2c"); }
    R(big, 0, 28, 16, 4, "#5a3418"); VL(big, 0, 0, 32, "#5a3418"); HL(big, 0, 31, 16, "#3a200e");
  });
  // a framed landscape picture on the lower wall
  addTile("m_pic", im => { wallLow(im, "#f4f1ea", "#ece6da", "#ffffff", "#b8ad98"); R(im, 3, 1, 10, 8, "#a07040"); R(im, 4, 2, 8, 6, "#f0e6cc"); R(im, 5, 3, 6, 2, "#bcd8e8"); R(im, 5, 5, 6, 2, "#8ab070"); P(im, 9, 4, "#f8f0c8"); HL(im, 3, 9, 10, "#d8d0c0"); });
  // the black leather Chesterfield: a 2-seat sofa and an armchair
  function chesterfield(big, w) {
    const B = "#2c332e", L = "#46524a", Hh = "#5e6c62", D = "#1b201c", T = "#151916";
    R(big, 2, 2, w - 4, 7, B); HL(big, 2, 2, w - 4, Hh); HL(big, 2, 3, w - 4, L);
    for (let x = 5; x < w - 4; x += 4) { P(big, x, 4, T); P(big, x + 2, 6, T); }
    R(big, 3, 8, w - 6, 5, L); HL(big, 3, 8, w - 6, Hh); HL(big, 3, 12, w - 6, D);
    if (w > 20) VL(big, w >> 1, 9, 3, D);
    for (const ax of [0, w - 4]) { R(big, ax, 3, 4, 10, B); R(big, ax, 3, 4, 2, Hh); HL(big, ax, 5, 4, L); VL(big, ax, 3, 10, D); }
    R(big, 0, 13, w, 1, D); R(big, 1, 14, 2, 2, "#5a3a1c"); R(big, w - 3, 14, 2, 2, "#5a3a1c");
  }
  multi("m_sofa", 2, big => { R(big, 0, 0, 32, 16, "#e4d2b4"); for (let k = 0; k < 2; k++) { const t = mk(16, 16); MF(t); blit(big, t, k * 16, 0); } chesterfield(big, 32); });
  addTile("m_arm", im => { MF(im); const t = mk(16, 16); chesterfield(t, 16); blit(im, t, 0, 0); });
  // the desk: lamp and papers on the left, a typewriter on the right
  multi("m_desk", 2, big => {
    for (let k = 0; k < 2; k++) { const t = mk(16, 16); MF(t); blit(big, t, k * 16, 0); }
    R(big, 1, 6, 30, 4, "#7a321e"); HL(big, 1, 6, 30, "#9a4a2c"); R(big, 1, 10, 30, 4, "#5e2616"); HL(big, 1, 10, 30, "#4a1c10");
    R(big, 3, 11, 8, 2, "#6e2c1a"); P(big, 7, 11, "#d8b060"); R(big, 21, 11, 8, 2, "#6e2c1a"); P(big, 25, 11, "#d8b060");
    R(big, 2, 14, 2, 2, "#4a1c10"); R(big, 28, 14, 2, 2, "#4a1c10");
    R(big, 4, 0, 7, 4, "#f6e8c6"); HL(big, 4, 3, 7, "#e2cfa0"); R(big, 5, 0, 2, 2, "#fffaf0"); VL(big, 7, 4, 2, "#c8a048"); R(big, 6, 6, 3, 1, "#c8a048");
    R(big, 12, 5, 5, 3, "#f8f4e8"); R(big, 13, 4, 5, 3, "#ffffff"); HL(big, 14, 5, 3, "#a8a8b0");
    R(big, 19, 3, 9, 5, "#3a3a40"); HL(big, 19, 3, 9, "#5a5a64"); for (let i = 0; i < 4; i++) P(big, 20 + i * 2, 6, "#c8c8d0"); R(big, 21, 1, 5, 3, "#f8f8f0"); HL(big, 22, 2, 3, "#b0b0b8");
    R(big, 28, 3, 3, 4, "#2e4a7a"); R(big, 28, 2, 3, 1, "#8a2a22");
  });
  addTile("m_ochair", im => { MF(im); R(im, 3, 2, 10, 6, "#c8682c"); HL(im, 3, 2, 10, "#e0884a"); R(im, 2, 6, 12, 6, "#b85a24"); HL(im, 2, 6, 12, "#e0884a"); R(im, 1, 4, 2, 8, "#9a4a1c"); R(im, 13, 4, 2, 8, "#9a4a1c"); HL(im, 2, 12, 12, "#7a3410"); R(im, 3, 13, 1, 3, "#3a2a1a"); R(im, 12, 13, 1, 3, "#3a2a1a"); });
  addTile("m_lamp", im => { MF(im); R(im, 4, 0, 8, 5, "#f6f2e6"); HL(im, 4, 4, 8, "#e2dccb"); R(im, 5, 0, 2, 3, "#ffffff"); VL(im, 7, 5, 9, "#3a3a3a"); VL(im, 8, 5, 9, "#5a5a5a"); P(im, 5, 14, "#3a3a3a"); P(im, 6, 13, "#3a3a3a"); P(im, 9, 13, "#3a3a3a"); P(im, 10, 14, "#3a3a3a"); HL(im, 4, 15, 8, "#c8b898"); });
  addTile("m_palm", im => {
    MF(im); R(im, 5, 11, 6, 5, "#b04a2e"); HL(im, 5, 11, 6, "#d06a48"); VL(im, 10, 12, 4, "#8a3820");
    const G = "#3a8a3a", g = "#5aaa48", d = "#2a6a2e";
    VL(im, 8, 3, 8, d);
    [[1, 2, 7, 1], [9, 1, 6, 1], [0, 5, 7, 1], [9, 4, 7, 1], [2, 8, 6, 1], [9, 7, 6, 1]].forEach(([x, y, w], i) => { HL(im, x, y, w, i % 2 ? g : G); HL(im, x + 1, y + 1, w - 2, d); });
    P(im, 7, 2, g); P(im, 8, 1, G);
  });
  addTile("m_ctab", im => { MF(im); R(im, 0, 7, 16, 5, "#4a2c1c"); HL(im, 0, 7, 16, "#6a4430"); HL(im, 0, 11, 16, "#2e1a10"); R(im, 1, 12, 2, 3, "#2e1a10"); R(im, 13, 12, 2, 3, "#2e1a10"); });
  // the colorful patterned rug (9 parts: corners, edges, middle)
  function rugTile(im, pos) {
    MF(im);
    const cx = pos % 3, cy = (pos / 3) | 0;
    R(im, 0, 0, 16, 16, "#2e5a8a");
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
      const dx = Math.abs(i - 7.5), dy = Math.abs(j - 7.5), d = dx + dy;
      let c = null;
      if (d < 2) c = "#f2c84a"; else if (d < 4) c = "#e0882c"; else if (d < 5) c = "#f4e6c8"; else if (d > 12.5) c = "#3aa0a0"; else if (d > 11) c = "#f4e6c8";
      if ((i + j) % 4 === 0 && d >= 6 && d <= 9) c = "#5a8ac0";
      if (c) P(im, i, j, c);
    }
    const border = (x, y, w, h) => R(im, x, y, w, h, "#b8442c");
    if (cy === 0) { border(0, 0, 16, 3); HL(im, 0, 3, 16, "#f2d6a0"); for (let i = 1; i < 16; i += 3) P(im, i, 1, "#f2c84a"); }
    if (cy === 2) { border(0, 13, 16, 3); HL(im, 0, 12, 16, "#f2d6a0"); for (let i = 1; i < 16; i += 3) P(im, i, 14, "#f2c84a"); }
    if (cx === 0) { border(0, 0, 3, 16); VL(im, 3, cy === 0 ? 3 : 0, cy === 2 ? 13 : 16 - (cy === 0 ? 3 : 0), "#f2d6a0"); for (let j = 1; j < 16; j += 3) P(im, 1, j, "#f2c84a"); }
    if (cx === 2) { border(13, 0, 3, 16); VL(im, 12, cy === 0 ? 3 : 0, cy === 2 ? 13 : 16 - (cy === 0 ? 3 : 0), "#f2d6a0"); for (let j = 1; j < 16; j += 3) P(im, 14, j, "#f2c84a"); }
    if (cy === 0) for (let i = 0; i < 16; i += 2) P(im, i, 0, "#f4e6c8");
    if (cy === 2) for (let i = 0; i < 16; i += 2) P(im, i, 15, "#f4e6c8");
  }
  for (let k = 0; k < 9; k++) addTile("m_rug" + (k + 1), im => rugTile(im, k));
  // the fireplace (stockings and a wreath in December)
  multi2("m_fire", 2, (big, f) => {
    R(big, 0, 0, 32, 32, "#f4f1ea"); HL(big, 0, 0, 32, "#c8c0b0"); HL(big, 0, 1, 32, "#ffffff"); HL(big, 0, 2, 32, "#c8c0b0"); HL(big, 0, 3, 32, "#e6e0d4");
    R(big, 3, 4, 26, 15, "#a8a298"); for (let y = 4; y < 19; y += 3) { HL(big, 3, y + 2, 26, "#8e887e"); for (let x = 3 + ((y / 3) % 2) * 3; x < 29; x += 6) VL(big, x, y, 2, "#8e887e"); }
    R(big, 1, 18, 30, 3, "#6a4028"); HL(big, 1, 18, 30, "#8a5a38"); HL(big, 1, 20, 30, "#4a2a18");
    R(big, 4, 21, 24, 11, "#bab4a8"); R(big, 8, 23, 16, 9, "#241814"); R(big, 9, 24, 14, 1, "#3a2a20");
    const fl = f ? 1 : 0;
    R(big, 10, 30 - 0, 12, 2, "#5a3a1c"); R(big, 11, 27 + fl, 4, 3, "#f88a20"); R(big, 15, 26 - fl, 4, 4, "#f8a030"); R(big, 12, 28, 2, 2, "#f8d848"); R(big, 16, 27 + fl, 2, 2, "#f8e070"); P(big, 19, 28 - fl, "#f86020");
    if (DEC) {
      for (let a = 0; a < 20; a++) { const x = Math.round(16 + Math.cos(a / 20 * Math.PI * 2) * 5), y = Math.round(11 + Math.sin(a / 20 * Math.PI * 2) * 5); P(big, x, y, a % 3 ? "#2e7a3c" : "#3e9a4c"); P(big, x, y + 1, "#22602e"); }
      P(big, 14, 15, "#e04040"); P(big, 18, 15, "#e04040"); R(big, 15, 15, 3, 2, "#e04040"); P(big, 13, 8, "#e04040"); P(big, 19, 9, "#f8d838");
      [[4, "#e04040"], [11, "#3a8a48"], [18, "#e04040"], [25, "#f8f8f8"]].forEach(([x, c]) => { R(big, x, 21, 4, 6, c); R(big, x, 21, 4, 1, "#f8f8f8"); R(big, x + (x % 2 ? -1 : 2), 25, 3, 2, c); });
    }
    HL(big, 0, 31, 32, "#8a8378");
  });
  // the Christmas tree in December; a tall fiddle-leaf fig the rest of the year
  multi2("m_xmas", 1, (big, f) => {
    for (let r = 0; r < 2; r++) { const t = mk(16, 16); MF(t); blit(big, t, 0, r * 16); }
    for (let y = 3; y < 26; y++) { const w = Math.min(15, 2 + Math.floor((y - 3) * 0.62)); HL(big, 8 - (w >> 1), y, w, "#2e7a3c"); if (y % 5 === 2) HL(big, 8 - (w >> 1), y, w, "#22602e"); P(big, 8 - (w >> 1), y, "#22602e"); }
    P(big, 8, 1, "#f8d838"); R(big, 7, 2, 3, 1, "#f8d838"); P(big, 8, 3, "#f8d838");
    [[6, 9], [10, 12], [5, 15], [9, 17], [4, 21], [11, 22], [7, 24]].forEach(([x, y], i) => P(big, x, y, (i + f) % 3 === 0 ? "#f8e048" : (i + f) % 3 === 1 ? "#f84848" : "#58a8f8"));
    R(big, 7, 26, 2, 2, "#6a3a1c"); R(big, 2, 27, 5, 4, "#e04848"); VL(big, 4, 27, 4, "#f8d838"); R(big, 10, 28, 4, 3, "#4878e0"); VL(big, 11, 28, 3, "#f8f8f8");
  });
  multi2("m_fig", 1, big => {
    for (let r = 0; r < 2; r++) { const t = mk(16, 16); MF(t); blit(big, t, 0, r * 16); }
    R(big, 5, 26, 6, 6, "#f2f0ea"); HL(big, 5, 26, 6, "#ffffff"); VL(big, 10, 27, 5, "#d8d4ca");
    VL(big, 8, 10, 16, "#5a3a1c");
    [[4, 3], [9, 2], [3, 8], [10, 7], [5, 12], [10, 13], [4, 17], [9, 18], [6, 21]].forEach(([x, y], i) => { R(big, x, y, 4, 4, i % 2 ? "#3a8a3a" : "#4e9e44"); P(big, x + 1, y + 1, "#6ab858"); P(big, x + 3, y + 3, "#2a6a2e"); });
  });
  addTile("m_stairs", im => { R(im, 0, 0, 16, 16, "#f4f1ea"); for (let i = 0; i < 5; i++) { R(im, 2, i * 3, 12, 3, i % 2 ? "#ece8e0" : "#f8f6f2"); HL(im, 2, i * 3 + 2, 12, "#c8c4bc"); } VL(im, 1, 0, 16, "#3a3a3a"); VL(im, 14, 0, 16, "#3a3a3a"); });
  addTile("m_stairsD", im => { MF(im); for (let i = 0; i < 5; i++) { R(im, 2, i * 3, 12, 3, i % 2 ? "#cfc8bb" : "#ddd6c8"); HL(im, 2, i * 3, 12, "#a8a090"); } VL(im, 1, 0, 16, "#3a3a3a"); VL(im, 14, 0, 16, "#3a3a3a"); });
  addTile("m_mat", im => { MF(im); R(im, 2, 3, 12, 10, "#b88a50"); HL(im, 2, 3, 12, "#d0a468"); HL(im, 2, 12, 12, "#8a6430"); for (let y = 5; y < 12; y += 2) for (let x = 3; x < 13; x += 2) P(im, x + (y % 4 ? 1 : 0), y, "#a07840"); });
  // upstairs: the bedroom from the videos (white bed with a brown runner, wood dresser)
  multi2("m_bed", 1, big => {
    for (let r = 0; r < 2; r++) { const t = mk(16, 16); MF(t); blit(big, t, 0, r * 16); }
    R(big, 1, 0, 14, 4, "#8a5a34"); HL(big, 1, 0, 14, "#a87448");
    R(big, 1, 4, 14, 25, "#ffffff"); R(big, 2, 5, 5, 4, "#eeeae2"); R(big, 9, 5, 5, 4, "#eeeae2"); HL(big, 2, 8, 5, "#d8d4ca"); HL(big, 9, 8, 5, "#d8d4ca");
    R(big, 1, 11, 14, 1, "#e8e4dc"); R(big, 1, 18, 14, 6, "#9a6a48"); HL(big, 1, 18, 14, "#b8886a"); HL(big, 1, 23, 14, "#7a4e30");
    VL(big, 1, 4, 25, "#e0dcd4"); VL(big, 14, 4, 25, "#d8d4cc"); HL(big, 1, 28, 14, "#d0ccc2"); R(big, 1, 29, 2, 3, "#8a5a34"); R(big, 13, 29, 2, 3, "#8a5a34");
  });
  addTile("m_dresser", im => { wallLow(im, "#f4f1ea", "#ece6da", "#ffffff", "#b8ad98"); R(im, 1, 2, 14, 14, "#9a6a3c"); HL(im, 1, 2, 14, "#b8864e"); for (let y = 5; y < 15; y += 4) { R(im, 2, y, 12, 3, "#8a5a30"); HL(im, 2, y, 12, "#a87444"); P(im, 7, y + 1, "#e0c080"); P(im, 8, y + 1, "#e0c080"); } R(im, 3, 0, 3, 2, "#f0ece4"); R(im, 10, 0, 3, 2, "#3a8a48"); });
  addTile("m_nstand", im => { wallLow(im, "#f4f1ea", "#ece6da", "#ffffff", "#b8ad98"); R(im, 3, 8, 10, 8, "#9a6a3c"); HL(im, 3, 8, 10, "#b8864e"); R(im, 4, 11, 8, 3, "#8a5a30"); P(im, 8, 12, "#e0c080"); R(im, 5, 1, 6, 4, "#f6e8c6"); HL(im, 5, 4, 6, "#e2cfa0"); VL(im, 8, 5, 3, "#c8a048"); });
  // the game room corner: a Twister mat and plushies (a bunny and an alpaca)
  multi2("m_twist", 2, big => {
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { const t = mk(16, 16); MF(t); blit(big, t, k * 16, r * 16); }
    R(big, 1, 1, 30, 30, "#ffffff"); HL(big, 1, 30, 30, "#d8d8d8");
    const C = ["#e83a3a", "#f8d020", "#3a6ae0", "#3ab84a"];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = 3 + c * 7, y = 3 + r * 7; R(big, x + 1, y, 3, 5, C[c]); R(big, x, y + 1, 5, 3, C[c]); }
  });
  addTile("m_bunny", im => { MF(im); R(im, 5, 1, 2, 5, "#f4eee6"); R(im, 9, 1, 2, 5, "#f4eee6"); P(im, 5, 2, "#f0b8c0"); P(im, 10, 2, "#f0b8c0"); R(im, 4, 5, 8, 6, "#f4eee6"); R(im, 3, 10, 10, 5, "#ece4d8"); P(im, 6, 7, K); P(im, 9, 7, K); P(im, 7, 9, "#f0a0a8"); P(im, 8, 9, "#f0a0a8"); HL(im, 3, 15, 10, "#c8beae"); });
  addTile("m_alpaca", im => { MF(im); R(im, 6, 0, 5, 3, "#f8f0dc"); R(im, 5, 2, 6, 6, "#f8f0dc"); P(im, 6, 0, "#e8dcc0"); P(im, 10, 0, "#e8dcc0"); P(im, 6, 4, K); P(im, 9, 4, K); R(im, 7, 6, 2, 1, "#c8a890"); R(im, 3, 8, 11, 6, "#f8f0dc"); R(im, 3, 8, 11, 1, "#ffffff"); R(im, 4, 14, 2, 2, "#e8dcc0"); R(im, 11, 14, 2, 2, "#e8dcc0"); R(im, 5, 9, 3, 2, "#a8d8f0"); });

  /* ======================= the Vanilla Gorilla cafe ======================= */
  const CF = im => planks(im, "#dcbf96", "#b89a70", "#ead2ae", "#c8a880", 9);
  addTile("c_floor", CF);
  addTile("c_wT", im => wallTop(im, "#fbfaf6", "#d8d2c4", "#ffffff", "#ecebe4"));
  addTile("c_wB", im => wallLow(im, "#fbfaf6", "#3a2e26", "#ffffff", "#221a14"));
  // the cartoon gorilla on the wall (2x2, drawn for this game): a vanilla gorilla with a latte
  multi2("c_gor", 2, big => {
    for (let k = 0; k < 2; k++) { const t = mk(16, 16); wallTop(t, "#fbfaf6", "#d8d2c4", "#ffffff", "#ecebe4"); blit(big, t, k * 16, 0); const b = mk(16, 16); wallLow(b, "#fbfaf6", "#3a2e26", "#ffffff", "#221a14"); blit(big, b, k * 16, 16); }
    const O = "#3a2a20", F = "#f2e6c8", f = "#dccba4", S = "#c8b088";
    const disc = (cx, cy, r, c) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) P(big, cx + i, cy + j, c); };
    disc(16, 15, 10, O); disc(16, 15, 9, F); disc(7, 12, 3, O); disc(7, 12, 2, f); disc(25, 12, 3, O); disc(25, 12, 2, f); disc(16, 15, 9, F);
    HL(big, 9, 9, 14, f); HL(big, 10, 8, 12, f);
    disc(16, 18, 5, O); disc(16, 18, 4, S);
    R(big, 11, 12, 3, 3, "#ffffff"); R(big, 18, 12, 3, 3, "#ffffff"); P(big, 12, 13, O); P(big, 19, 13, O); P(big, 13, 13, O); P(big, 20, 13, O);
    P(big, 14, 17, O); P(big, 17, 17, O); HL(big, 13, 20, 6, O); P(big, 12, 19, O); P(big, 19, 19, O);
    P(big, 10, 16, "#f0a0a0"); P(big, 21, 16, "#f0a0a0");
    // the cup
    R(big, 23, 18, 6, 7, O); R(big, 24, 19, 4, 5, "#ffffff"); HL(big, 24, 19, 4, "#8a5a3a"); VL(big, 29, 20, 2, O); P(big, 25, 16, "#c8c8c8"); P(big, 26, 15, "#c8c8c8");
    R(big, 20, 22, 4, 3, F); HL(big, 20, 22, 4, O);
  });
  // menu boards over the counter
  multi("c_menu", 3, big => {
    for (let k = 0; k < 3; k++) { const t = mk(16, 16); wallTop(t, "#fbfaf6", "#d8d2c4", "#ffffff", "#ecebe4"); blit(big, t, k * 16, 0); }
    R(big, 1, 4, 46, 12, "#22262a"); HL(big, 1, 4, 46, "#3a3e44");
    text(big, "MENU", 24 - (textWidth("MENU") >> 1), 4, "#f4e8c8");
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { HL(big, 3 + c * 15, 12 + r * 2, 7, "#c8ccd0"); HL(big, 11 + c * 15, 12 + r * 2, 2, "#f2c84a"); }
  });
  addTile("c_wifi", im => { wallLow(im, "#fbfaf6", "#3a2e26", "#ffffff", "#221a14"); R(im, 2, 1, 12, 9, "#3a2e26"); for (let r = 1; r <= 3; r++) for (let a = -r * 2; a <= r * 2; a++) if (Math.abs(a) >= r * 2 - 1 || r === 1) P(im, 8 + (a >> 1), 8 - r * 2 + (Math.abs(a) > r ? 1 : 0), "#f2c84a"); P(im, 8, 8, "#f2c84a"); });
  addTile("c_bags", im => { wallLow(im, "#fbfaf6", "#3a2e26", "#ffffff", "#221a14"); R(im, 1, 5, 14, 1, "#8a6a4a"); for (let i = 0; i < 3; i++) { R(im, 2 + i * 4, 0, 3, 5, i === 1 ? "#f2e6c8" : "#7a4a2a"); P(im, 3 + i * 4, 2, i === 1 ? "#7a4a2a" : "#f2e6c8"); } });
  function cafeCounter(im) { CF(im); R(im, 0, 2, 16, 5, "#f4f4f2"); HL(im, 0, 2, 16, "#ffffff"); P(im, 4, 4, "#dcdcd8"); P(im, 11, 5, "#dcdcd8"); R(im, 0, 7, 16, 8, "#a87850"); HL(im, 0, 7, 16, "#6a4428"); for (let x = 1; x < 16; x += 3) VL(im, x, 8, 7, "#8a6040"); HL(im, 0, 15, 16, "#4a2e18"); }
  addTile("c_counter", cafeCounter);
  addTile("c_espresso", (im, f) => { cafeCounter(im); R(im, 3, 0, 10, 6, "#b8bcc4"); HL(im, 3, 0, 10, "#e8ecf4"); R(im, 4, 2, 8, 2, "#7a7e88"); R(im, 6, 4, 2, 2, "#3a2a20"); R(im, 9, 4, 2, 2, "#3a2a20"); P(im, 11, 1, "#e04848"); if (f) { P(im, 7, 0, "#ffffff"); } });
  addTile("c_case", im => { CF(im); R(im, 0, 0, 16, 7, "#cfe8f2"); HL(im, 0, 0, 16, "#ffffff"); HL(im, 0, 3, 16, "#e4f4fa"); for (let i = 0; i < 4; i++) { R(im, 1 + i * 4, 1, 3, 2, i % 2 ? "#e8a850" : "#d88848"); P(im, 2 + i * 4, 1, "#f8d080"); R(im, 1 + i * 4, 4, 3, 2, i % 2 ? "#f6eee0" : "#e8a850"); P(im, 1 + i * 4, 4, i % 2 ? "#e84878" : "#f8d080"); P(im, 3 + i * 4, 4, i % 2 ? "#48a8e8" : "#c07a30"); } HL(im, 0, 7, 16, "#ffffff"); R(im, 0, 8, 16, 7, "#a87850"); for (let x = 1; x < 16; x += 3) VL(im, x, 8, 7, "#8a6040"); HL(im, 0, 15, 16, "#4a2e18"); });
  addTile("c_register", im => { cafeCounter(im); R(im, 3, 0, 7, 5, "#30343c"); R(im, 4, 1, 5, 3, "#58d8a0"); R(im, 11, 1, 3, 5, "#f4f0e8"); HL(im, 11, 1, 3, "#c84a4a"); });
  addTile("c_cups", im => { cafeCounter(im); for (let i = 0; i < 3; i++) { R(im, 2 + i * 3, 0, 2, 5, "#ffffff"); HL(im, 2 + i * 3, 0, 2, "#d8d8d8"); } R(im, 11, 0, 2, 5, "#8a3a2a"); R(im, 13, 1, 2, 4, "#d8a040"); });
  // the big couch (3 wide)
  multi("c_couch", 3, big => {
    for (let k = 0; k < 3; k++) { const t = mk(16, 16); CF(t); blit(big, t, k * 16, 0); }
    const B = "#9a5a34", L = "#b8744a", Hh = "#d08c5e", D = "#6e3c1e";
    R(big, 2, 1, 44, 7, B); HL(big, 2, 1, 44, Hh); HL(big, 2, 2, 44, L);
    R(big, 4, 7, 40, 6, L); HL(big, 4, 7, 40, Hh); VL(big, 17, 8, 4, D); VL(big, 31, 8, 4, D); HL(big, 4, 12, 40, D);
    for (const ax of [0, 44]) { R(big, ax, 2, 4, 11, B); HL(big, ax, 2, 4, Hh); VL(big, ax, 2, 11, D); }
    R(big, 7, 3, 6, 5, "#f2e6c8"); HL(big, 7, 3, 6, "#ffffff"); R(big, 35, 3, 6, 5, "#5a8a6a"); HL(big, 35, 3, 6, "#7aaa8a"); R(big, 21, 3, 6, 5, "#e8b848"); HL(big, 21, 3, 6, "#f8d878");
    R(big, 0, 13, 48, 1, D); R(big, 2, 14, 2, 2, "#3a2414"); R(big, 44, 14, 2, 2, "#3a2414");
  });
  function cafeTable(im, top) { CF(im); R(im, 3, 3, 10, 8, "#2e2a28"); R(im, 2, 4, 12, 6, "#2e2a28"); R(im, 3, 4, 10, 6, "#4a4440"); HL(im, 3, 4, 10, "#5e5854"); R(im, 7, 11, 2, 3, "#2e2a28"); HL(im, 5, 14, 6, "#2e2a28"); top(im); }
  addTile("c_table", im => cafeTable(im, i => { R(i, 4, 5, 3, 3, "#ffffff"); P(i, 5, 6, "#8a5a3a"); R(i, 9, 6, 3, 2, "#e8a850"); P(i, 9, 6, "#f8d080"); }));
  addTile("c_laptop", (im, f) => cafeTable(im, i => { R(i, 5, 3, 6, 4, "#3a3e48"); R(i, 6, 4, 4, 2, f ? "#78d0f8" : "#48a8e8"); R(i, 4, 7, 8, 2, "#b8bcc8"); R(i, 11, 5, 2, 2, "#ffffff"); }));
  addTile("c_plant", im => { CF(im); R(im, 5, 10, 6, 6, "#f2f0ea"); HL(im, 5, 10, 6, "#ffffff"); VL(im, 10, 11, 5, "#d8d4ca"); [[3, 2], [8, 1], [2, 6], [9, 5], [6, 4]].forEach(([x, y], i) => { R(im, x, y, 5, 4, i % 2 ? "#3a8a3a" : "#4e9e44"); P(im, x + 1, y + 1, "#6ab858"); }); });
  addTile("c_mat", im => { CF(im); R(im, 2, 4, 12, 9, "#3a2e26"); R(im, 3, 5, 10, 7, "#4a3c32"); P(im, 7, 8, "#f2e6c8"); P(im, 8, 8, "#f2e6c8"); });

  /* ======================= New York apartments ======================= */
  const NF = im => planks(im, "#9a6a44", "#7a4e30", "#b07e54", "#8a5c3a", 17);
  addTile("n_floor", NF);
  addTile("n_brickT", im => { bricks(im, "#b4644a", "#d8b8a4", "#9a5038", "#c87a5e", 3); HL(im, 0, 0, 16, "#6a3a2a"); HL(im, 0, 1, 16, "#8a4a36"); });
  addTile("n_brickB", im => { bricks(im, "#b4644a", "#d8b8a4", "#9a5038", "#c87a5e", 4); R(im, 0, 12, 16, 3, "#5a3a26"); HL(im, 0, 12, 16, "#7a5038"); HL(im, 0, 15, 16, "#3a2414"); });
  // a window with the fire escape outside (2 tall)
  multi2("n_win", 1, big => {
    const t = mk(16, 16); bricks(t, "#b4644a", "#d8b8a4", "#9a5038", "#c87a5e", 5); blit(big, t, 0, 0); HL(big, 0, 0, 16, "#6a3a2a"); HL(big, 0, 1, 16, "#8a4a36");
    const b = mk(16, 16); bricks(b, "#b4644a", "#d8b8a4", "#9a5038", "#c87a5e", 6); blit(big, b, 0, 16); R(big, 0, 28, 16, 3, "#5a3a26"); HL(big, 0, 28, 16, "#7a5038"); HL(big, 0, 31, 16, "#3a2414");
    R(big, 2, 4, 12, 21, "#f4f0e8"); R(big, 3, 5, 10, 19, "#9ac4e0"); R(big, 3, 5, 10, 6, "#b8d8ec"); HL(big, 3, 14, 10, "#f4f0e8");
    for (let x = 3; x < 13; x += 2) VL(big, x, 17, 7, "#2a2a30"); HL(big, 3, 17, 10, "#2a2a30"); HL(big, 3, 22, 10, "#2a2a30");
    R(big, 1, 25, 14, 2, "#e8e0d4"); R(big, 3, 26, 10, 2, "#f8f8f8"); for (let x = 4; x < 12; x += 2) VL(big, x, 26, 2, "#c8c8c8");
  });
  addTile("n_poster", im => { bricks(im, "#b4644a", "#d8b8a4", "#9a5038", "#c87a5e", 7); HL(im, 0, 0, 16, "#6a3a2a"); HL(im, 0, 1, 16, "#8a4a36"); R(im, 3, 3, 10, 12, "#28303c"); R(im, 4, 4, 8, 10, "#c83a3a"); R(im, 5, 5, 6, 4, "#f8d838"); HL(im, 5, 11, 6, "#f8f8f8"); HL(im, 5, 12, 4, "#f8f8f8"); });
  addTile("n_radiator", im => { bricks(im, "#b4644a", "#d8b8a4", "#9a5038", "#c87a5e", 8); R(im, 0, 12, 16, 3, "#5a3a26"); HL(im, 0, 15, 16, "#3a2414"); R(im, 2, 4, 12, 11, "#e8e8e8"); for (let x = 3; x < 14; x += 2) VL(im, x, 5, 9, "#b8b8b8"); HL(im, 2, 4, 12, "#ffffff"); });
  addTile("n_kitchen", im => { bricks(im, "#b4644a", "#d8b8a4", "#9a5038", "#c87a5e", 9); R(im, 0, 4, 16, 12, "#f0ece4"); HL(im, 0, 4, 16, "#ffffff"); R(im, 0, 7, 16, 9, "#e0d8cc"); R(im, 2, 5, 5, 2, "#3a3a40"); R(im, 9, 5, 5, 2, "#3a3a40"); P(im, 4, 5, "#e04848"); R(im, 2, 9, 12, 5, "#d0c8ba"); P(im, 7, 11, "#8a8a8a"); P(im, 8, 11, "#8a8a8a"); });
  addTile("n_fridge", im => { bricks(im, "#b4644a", "#d8b8a4", "#9a5038", "#c87a5e", 10); R(im, 2, 0, 12, 16, "#e8ecf0"); HL(im, 2, 0, 12, "#ffffff"); HL(im, 2, 6, 12, "#b8c0c8"); VL(im, 12, 2, 3, "#9aa0a8"); VL(im, 12, 8, 4, "#9aa0a8"); R(im, 4, 2, 3, 2, "#f8d838"); R(im, 7, 9, 3, 3, "#58a8e8"); });
  multi("n_couch", 2, big => {
    for (let k = 0; k < 2; k++) { const t = mk(16, 16); NF(t); blit(big, t, k * 16, 0); }
    R(big, 2, 2, 28, 6, "#5a6a8a"); HL(big, 2, 2, 28, "#7a8aaa"); R(big, 3, 7, 26, 5, "#6a7a9a"); HL(big, 3, 7, 26, "#8a9aba"); VL(big, 16, 8, 4, "#4a5a7a");
    for (const ax of [0, 28]) { R(big, ax, 3, 4, 9, "#4a5a7a"); HL(big, ax, 3, 4, "#7a8aaa"); }
    HL(big, 0, 12, 32, "#3a4a6a"); R(big, 6, 3, 5, 4, "#e8c060"); R(big, 21, 3, 5, 4, "#e86a5a");
  });
  addTile("n_tv", (im, f) => { NF(im); R(im, 1, 8, 14, 7, "#5a3a24"); HL(im, 1, 8, 14, "#7a5038"); R(im, 2, 0, 12, 8, "#1e1e24"); R(im, 3, 1, 10, 6, f ? "#5a9ad8" : "#4a8ac8"); R(im, 4, 2, 3, 2, "#f8d838"); R(im, 8, 3, 4, 3, "#e84848"); });
  multi2("n_bed", 1, big => {
    for (let r = 0; r < 2; r++) { const t = mk(16, 16); NF(t); blit(big, t, 0, r * 16); }
    R(big, 1, 0, 14, 4, "#3a2a20"); R(big, 1, 4, 14, 25, "#e8e0d0"); R(big, 3, 5, 10, 4, "#ffffff"); R(big, 1, 12, 14, 17, "#c84a4a"); HL(big, 1, 12, 14, "#e06a6a"); for (let y = 15; y < 29; y += 4) HL(big, 1, y, 14, "#a83a3a"); R(big, 1, 29, 2, 3, "#3a2a20"); R(big, 13, 29, 2, 3, "#3a2a20");
  });
  addTile("n_rug", im => { NF(im); R(im, 0, 1, 16, 14, "#4a6a5a"); HL(im, 0, 1, 16, "#e8d8a8"); HL(im, 0, 14, 16, "#e8d8a8"); for (let x = 1; x < 16; x += 4) { R(im, x, 6, 2, 4, "#c8a848"); } });
  addTile("n_mat", im => { NF(im); R(im, 2, 4, 12, 9, "#5a4a3a"); R(im, 3, 5, 10, 7, "#6a5a48"); });

  /* ======================= the bodega (BAC Mart in the city) ======================= */
  const BF = im => { R(im, 0, 0, 16, 16, "#e8e2d4"); for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) if (((x + y) / 8) % 2) R(im, x, y, 8, 8, "#c8c0b0"); P(im, 3, 11, "#b8b0a0"); P(im, 12, 2, "#d8d0c0"); };
  addTile("b_floor", BF);
  addTile("b_wT", im => { wallTop(im, "#e8e4c8", "#a8a088", "#f4f0dc", "#d8d4b8"); });
  addTile("b_wB", im => wallLow(im, "#e8e4c8", "#7a6a58", "#f4f0dc", "#4a3e32"));
  // the drink coolers on the back wall, lit up (2 tall)
  multi2("b_cool", 1, (big, f) => {
    R(big, 0, 0, 16, 32, "#3a3e44"); HL(big, 0, 0, 16, "#5a5e66"); R(big, 1, 3, 14, 27, "#c8e4ee"); R(big, 1, 3, 14, 2, "#f8fcff");
    const C = ["#e83a3a", "#3a8ae8", "#f8c830", "#58c858", "#f88a30", "#a858d8", "#f8f8f8"];
    for (const y of [6, 13, 20, 26]) { HL(big, 1, y + 4, 14, "#8a98a0"); for (let i = 0; i < 6; i++) { const c = C[(hash(i, y, 7) * C.length) | 0]; R(big, 2 + i * 2, y, 1, 4, c); P(big, 2 + i * 2, y - 1, "#d8d8d8"); } }
    VL(big, 8, 3, 27, "#3a3e44"); VL(big, 6, 10, 6, "#9aa0a8"); VL(big, 10, 10, 6, "#9aa0a8");
    if (f) P(big, 3, 4, "#ffffff");
    HL(big, 0, 30, 16, "#2a2e34"); HL(big, 0, 31, 16, "#1a1e24");
  });
  // the snack shelves (aisles)
  addTile("b_shelf", im => {
    BF(im); R(im, 0, 0, 16, 14, "#c8c8c8"); HL(im, 0, 0, 16, "#e8e8e8"); HL(im, 0, 13, 16, "#8a8a8a");
    const C = ["#e83a3a", "#f8c830", "#3a8ae8", "#58c858", "#f88a30", "#a858d8", "#e84898"];
    for (const y of [1, 5, 9]) { HL(im, 0, y + 3, 16, "#9a9a9a"); for (let i = 0; i < 5; i++) { const c = C[(hash(i, y, 3) * C.length) | 0]; R(im, 1 + i * 3, y, 2, 3, c); P(im, 1 + i * 3, y, "#ffffff"); } }
    HL(im, 0, 14, 16, "#5a5a5a");
  });
  function bodegaCounter(im) { BF(im); R(im, 0, 3, 16, 4, "#d8d0b8"); HL(im, 0, 3, 16, "#f0ead8"); R(im, 0, 7, 16, 8, "#6a5a48"); HL(im, 0, 7, 16, "#4a3e32"); for (let x = 2; x < 16; x += 6) R(im, x, 9, 4, 4, "#7a6a58"); HL(im, 0, 15, 16, "#2e261e"); }
  addTile("b_counter", bodegaCounter);
  addTile("b_register", im => { bodegaCounter(im); R(im, 3, 0, 8, 5, "#30343c"); R(im, 4, 1, 6, 2, "#58d8a0"); HL(im, 3, 5, 8, "#5a5e66"); });
  addTile("b_candy", im => { bodegaCounter(im); for (let i = 0; i < 4; i++) { R(im, 1 + i * 4, 0, 3, 6, ["#e83a3a", "#3a8ae8", "#f8c830", "#58c858"][i]); HL(im, 1 + i * 4, 0, 3, "#ffffff"); } });
  addTile("b_board", im => { wallTop(im, "#e8e4c8", "#a8a088", "#f4f0dc", "#d8d4b8"); R(im, 1, 4, 14, 12, "#22262a"); HL(im, 2, 6, 10, "#f8d838"); HL(im, 2, 9, 12, "#f4f4f4"); HL(im, 2, 11, 9, "#f4f4f4"); HL(im, 2, 13, 11, "#f4f4f4"); });
  addTile("b_lotto", im => { wallTop(im, "#e8e4c8", "#a8a088", "#f4f0dc", "#d8d4b8"); R(im, 2, 5, 12, 9, "#f8f8f8"); R(im, 2, 5, 12, 3, "#e83a3a"); for (let i = 0; i < 3; i++) R(im, 3 + i * 4, 9, 3, 3, ["#3a8ae8", "#f8c830", "#58c858"][i]); });
  addTile("b_mat", im => { BF(im); R(im, 2, 4, 12, 9, "#2a2a2a"); R(im, 3, 5, 10, 7, "#3a3a3a"); });

  /* ======================= the BAC Center (healing) ======================= */
  // BAC colors: the logo is yellow hand-drawn letters on a teal-to-purple gradient
  const grad = t => { const a = [102, 234, 218], b = [204, 130, 246]; return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t), 255]; };
  // the hand-drawn BAC letters (2px strokes, 28x9)
  const LET = {
    B: ["XXXXXXX.", "XX....XX", "XX....XX", "XX...XX.", "XXXXXX..", "XX...XX.", "XX....XX", "XX....XX", "XXXXXXX."],
    A: ["...XX...", "..XXXX..", ".XX..XX.", ".XX..XX.", "XX....XX", "XXXXXXXX", "XX....XX", "XX....XX", "XX....XX"],
    C: ["..XXXXX.", ".XX...XX", "XX......", "XX......", "XX......", "XX......", "XX......", ".XX...XX", "..XXXXX."],
  };
  function BAC_LETTERS(im, x0, y0, col, sh) {
    ["B", "A", "C"].forEach((ch, k) => LET[ch].forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] === "X") { P(im, x0 + k * 10 + i + 1, y0 + j + 1, sh || "#7a4aa0"); } }));
    ["B", "A", "C"].forEach((ch, k) => LET[ch].forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] === "X") P(im, x0 + k * 10 + i, y0 + j + (k === 1 ? -1 : 0) + (i > 5 && k === 2 ? 0 : 0), col || "#ffd24a"); }));
  }
  A.BAC_LETTERS = BAC_LETTERS;
  const MINI = { B: ["XX.", "X.X", "XX.", "X.X", "XX."], A: [".X.", "X.X", "XXX", "X.X", "X.X"], C: [".XX", "X..", "X..", "X..", ".XX"] };
  function miniBAC(im, x0, y0, col, sh) { ["B", "A", "C"].forEach((ch, k) => MINI[ch].forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === "X") { if (sh) P(im, x0 + k * 4 + i + 1, y0 + j + 1, sh); } })); ["B", "A", "C"].forEach((ch, k) => MINI[ch].forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === "X") P(im, x0 + k * 4 + i, y0 + j, col || "#ffd24a"); })); }
  A.miniBAC = miniBAC;
  const HF = im => { R(im, 0, 0, 16, 16, "#f4f6f8"); HL(im, 0, 15, 16, "#d4e2ea"); VL(im, 15, 0, 16, "#d4e2ea"); P(im, 7, 7, "#e4ecf2"); };
  addTile("h_floor", HF);
  addTile("h_wT", im => { R(im, 0, 0, 16, 16, "#fafbfc"); for (let x = 0; x < 16; x++) { const c = grad(x / 15); px(im, x, 0, c); px(im, x, 1, c); px(im, x, 2, c); } HL(im, 0, 3, 16, "#e4eaf0"); });
  addTile("h_wB", im => wallLow(im, "#fafbfc", "#dfe6ee", "#ffffff", "#aab8c6"));
  // the big BAC logo sign (3 upper wall tiles): yellow letters on the gradient
  multi("h_logo", 3, big => {
    R(big, 0, 0, 48, 16, "#fafbfc"); for (let x = 0; x < 48; x++) { const c = grad((x % 16) / 15); px(big, x, 0, c); px(big, x, 1, c); px(big, x, 2, c); }
    for (let y = 3; y < 16; y++) for (let x = 2; x < 46; x++) px(big, x, y, grad((x - 2) / 43));
    HL(big, 2, 15, 44, "#7a6aa8");
    BAC_LETTERS(big, 10, 4);
  });
  // "CALL STARTED" screen showing how long the call has gone (2 upper wall tiles)
  multi("h_screen", 2, (big, f) => {
    R(big, 0, 0, 32, 16, "#fafbfc"); for (let x = 0; x < 32; x++) { const c = grad((x % 16) / 15); px(big, x, 0, c); px(big, x, 1, c); px(big, x, 2, c); }
    R(big, 2, 4, 28, 12, "#1e2126"); R(big, 3, 5, 26, 10, "#36393f"); R(big, 5, 7, 3, 3, "#3ba55c"); HL(big, 9, 7, 16, "#dcddde"); HL(big, 9, 9, 10, "#8e9297");
    for (let i = 0; i < 6; i++) R(big, 6 + i * 3, 12, 2, 2, (i + f) % 2 ? "#ffffff" : "#b9bbbe");
  });
  // the healing machine: six docks, one for each BACemon
  multi("h_heal", 2, (big, f) => {
    for (let k = 0; k < 2; k++) { const t = mk(16, 16); HF(t); blit(big, t, k * 16, 0); }
    R(big, 1, 2, 30, 12, "#e8eef4"); HL(big, 1, 2, 30, "#ffffff"); HL(big, 1, 13, 30, "#aab8c6");
    for (let x = 1; x < 31; x++) { const c = grad((x - 1) / 29); px(big, x, 3, c); px(big, x, 4, c); }
    for (let i = 0; i < 6; i++) { const x = 3 + i * 5; R(big, x, 6, 4, 4, "#36393f"); R(big, x + 1, 7, 2, 2, f && i % 2 ? "#3ba55c" : "#5a5e66"); }
    R(big, 13, 10, 6, 2, "#ffd24a");
  });
  function centerCounter(im) { HF(im); R(im, 0, 3, 16, 4, "#ffffff"); HL(im, 0, 3, 16, "#ffffff"); for (let x = 0; x < 16; x++) { const c = grad(x / 15); px(im, x, 6, c); } R(im, 0, 7, 16, 8, "#e4eaf0"); HL(im, 0, 7, 16, "#c4d0dc"); HL(im, 0, 15, 16, "#9aa8b6"); }
  addTile("h_counter", centerCounter);
  addTile("h_pc", (im, f) => { HF(im); R(im, 1, 8, 14, 7, "#e4eaf0"); HL(im, 1, 8, 14, "#ffffff"); HL(im, 1, 14, 14, "#9aa8b6"); R(im, 3, 0, 10, 8, "#30343c"); R(im, 4, 1, 8, 5, f ? "#7289da" : "#5865f2"); R(im, 5, 2, 3, 1, "#ffffff"); R(im, 7, 6, 2, 2, "#30343c"); });
  multi("h_seats", 2, big => { for (let k = 0; k < 2; k++) { const t = mk(16, 16); HF(t); blit(big, t, k * 16, 0); } for (let i = 0; i < 3; i++) { const x = 2 + i * 10; R(big, x, 3, 8, 5, "#7a6ad8"); HL(big, x, 3, 8, "#9a8af0"); R(big, x, 8, 8, 4, "#8a7ae6"); HL(big, x, 11, 8, "#5a4ab0"); } HL(big, 1, 12, 30, "#3a3e44"); R(big, 2, 13, 1, 3, "#3a3e44"); R(big, 29, 13, 1, 3, "#3a3e44"); });
  addTile("h_plant", im => { HF(im); R(im, 5, 10, 6, 6, "#7a6ad8"); HL(im, 5, 10, 6, "#9a8af0"); [[3, 2], [8, 1], [2, 6], [9, 5], [6, 4]].forEach(([x, y], i) => { R(im, x, y, 5, 4, i % 2 ? "#3a8a3a" : "#4e9e44"); P(im, x + 1, y + 1, "#6ab858"); }); });
  addTile("h_mat", im => { HF(im); for (let x = 2; x < 14; x++) { const c = grad((x - 2) / 11); for (let y = 4; y < 13; y++) px(im, x, y, c); } HL(im, 2, 12, 12, "#7a6aa8"); });

  /* ======================= your house ======================= */
  const YF = im => { R(im, 0, 0, 16, 16, "#d8c8a8"); for (let i = 0; i < 14; i++) P(im, (hash(i, 1, 5) * 16) | 0, (hash(1, i, 5) * 16) | 0, i % 2 ? "#ccbc9a" : "#e2d4b6"); };
  const YW = im => planks(im, "#c89a64", "#a87a48", "#dab07a", "#b88a56", 21);
  addTile("y_carpet", YF); addTile("y_wood", YW);
  addTile("y_wT", im => { wallTop(im, "#cfe0ee", "#8aa8c4", "#e8f2fa", "#b8cee0"); for (let x = 2; x < 16; x += 4) VL(im, x, 4, 12, "#c4d8e8"); });
  addTile("y_wB", im => { wallLow(im, "#cfe0ee", "#f4f4f0", "#e8f2fa", "#a8a8a0"); for (let x = 2; x < 16; x += 4) VL(im, x, 0, 11, "#c4d8e8"); });
  multi2("y_win", 1, big => {
    const t = mk(16, 16); wallTop(t, "#cfe0ee", "#8aa8c4", "#e8f2fa", "#b8cee0"); blit(big, t, 0, 0); const b = mk(16, 16); wallLow(b, "#cfe0ee", "#f4f4f0", "#e8f2fa", "#a8a8a0"); blit(big, b, 0, 16);
    R(big, 2, 5, 12, 20, "#ffffff"); R(big, 3, 6, 10, 18, "#a8d8f8"); R(big, 3, 6, 4, 5, "#e0f4ff"); VL(big, 7, 6, 18, "#ffffff"); HL(big, 3, 15, 10, "#ffffff");
    R(big, 1, 5, 3, 21, "#4a78c8"); R(big, 12, 5, 3, 21, "#4a78c8"); VL(big, 2, 6, 19, "#3a60a8"); VL(big, 13, 6, 19, "#3a60a8"); HL(big, 1, 4, 14, "#5a5a5a"); HL(big, 2, 25, 12, "#f4f4f0");
  });
  // a BAC poster: the yellow letters on the gradient
  addTile("y_poster", im => { wallTop(im, "#cfe0ee", "#8aa8c4", "#e8f2fa", "#b8cee0"); R(im, 2, 4, 12, 11, "#ffffff"); for (let y = 5; y < 14; y++) for (let x = 3; x < 13; x++) px(im, x, y, grad((x - 3) / 9)); miniBAC(im, 3, 7, "#ffd24a", "#7a4aa0"); });
  addTile("y_poster2", im => { wallTop(im, "#cfe0ee", "#8aa8c4", "#e8f2fa", "#b8cee0"); R(im, 3, 4, 10, 11, "#28303c"); R(im, 4, 5, 8, 9, "#3a2a6a"); R(im, 7, 6, 2, 6, "#e8e8f0"); R(im, 5, 10, 6, 1, "#c89040"); R(im, 7, 11, 2, 2, "#8a5a30"); P(im, 5, 6, "#f8d838"); P(im, 10, 7, "#f8d838"); });
  // your gaming desk: the call is open on the monitor, a headset, a PC tower with lights
  multi("y_desk", 2, (big, f) => {
    for (let k = 0; k < 2; k++) { const t = mk(16, 16); YF(t); blit(big, t, k * 16, 0); }
    R(big, 1, 7, 30, 4, "#3a3a44"); HL(big, 1, 7, 30, "#5a5a66"); R(big, 2, 11, 2, 5, "#2a2a32"); R(big, 28, 11, 2, 5, "#2a2a32");
    R(big, 3, 0, 14, 8, "#1e2126"); R(big, 4, 1, 12, 6, "#36393f"); R(big, 5, 2, 2, 2, "#3ba55c"); R(big, 8, 2, 2, 2, f ? "#3ba55c" : "#5865f2"); R(big, 11, 2, 2, 2, "#faa61a"); HL(big, 5, 5, 9, "#dcddde"); R(big, 9, 8, 2, 1, "#1e2126");
    R(big, 6, 9, 9, 1, "#d8d8e0"); R(big, 16, 9, 2, 1, "#d8d8e0");
    R(big, 19, 3, 3, 5, "#2a2a32"); R(big, 18, 3, 1, 3, "#2a2a32"); R(big, 22, 3, 1, 3, "#2a2a32"); R(big, 18, 6, 2, 2, "#3a3a44"); R(big, 21, 6, 2, 2, "#3a3a44");
    R(big, 24, 0, 6, 8, "#22222a"); VL(big, 25, 1, 6, f ? "#e84898" : "#48a8e8"); VL(big, 28, 1, 6, f ? "#48e8a8" : "#a858e8");
  });
  multi2("y_bed", 1, big => {
    for (let r = 0; r < 2; r++) { const t = mk(16, 16); YF(t); blit(big, t, 0, r * 16); }
    R(big, 1, 0, 14, 4, "#6a4a2a"); R(big, 1, 4, 14, 25, "#f4f4f0"); R(big, 3, 5, 10, 4, "#ffffff"); HL(big, 3, 8, 10, "#d8d8d0"); R(big, 1, 11, 14, 18, "#4a78c8"); HL(big, 1, 11, 14, "#6a98e0"); for (let y = 14; y < 29; y += 5) HL(big, 1, y, 14, "#3a60a8"); R(big, 1, 29, 2, 3, "#6a4a2a"); R(big, 13, 29, 2, 3, "#6a4a2a");
  });
  addTile("y_shelf", im => { wallLow(im, "#cfe0ee", "#f4f4f0", "#e8f2fa", "#a8a8a0"); R(im, 1, 0, 14, 16, "#a87a48"); for (const y of [1, 6, 11]) { R(im, 2, y, 12, 4, "#6a4a2a"); } shelfRow(im, 2, 14, 1, 4, 77); R(im, 3, 7, 3, 3, "#58b858"); P(im, 4, 7, "#ffffff"); R(im, 8, 6, 4, 4, "#e8e0d0"); P(im, 9, 7, K); P(im, 11, 7, K); R(im, 3, 12, 10, 3, "#3a3a44"); HL(im, 4, 13, 8, "#e84848"); });
  addTile("y_plantW", im => { YW(im); R(im, 5, 10, 6, 6, "#e86a3a"); HL(im, 5, 10, 6, "#f88a5a"); [[3, 2], [8, 1], [2, 6], [9, 5], [6, 4]].forEach(([x, y], i) => { R(im, x, y, 5, 4, i % 2 ? "#3a8a3a" : "#4e9e44"); P(im, x + 1, y + 1, "#6ab858"); }); });
  multi2("y_dtab", 2, big => {
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { const t = mk(16, 16); YW(t); blit(big, t, k * 16, r * 16); }
    R(big, 3, 2, 26, 3, "#c8a070"); HL(big, 3, 2, 26, "#e0c090"); R(big, 7, 0, 6, 3, "#a87a48"); R(big, 19, 0, 6, 3, "#a87a48");
    R(big, 1, 5, 30, 20, "#f4f0e8"); HL(big, 1, 5, 30, "#ffffff"); for (let x = 1; x < 31; x += 5) VL(big, x, 5, 20, "#e8dcd0"); HL(big, 1, 24, 30, "#c8bca8");
    R(big, 6, 9, 6, 4, "#ffffff"); P(big, 8, 10, "#e8a850"); P(big, 9, 11, "#c87a30"); R(big, 20, 9, 6, 4, "#ffffff"); R(big, 21, 10, 3, 2, "#d8a040"); R(big, 14, 16, 4, 5, "#e84848"); HL(big, 14, 16, 4, "#f86a6a");
    R(big, 2, 25, 2, 5, "#6a4a2a"); R(big, 28, 25, 2, 5, "#6a4a2a"); R(big, 7, 26, 6, 4, "#a87a48"); R(big, 19, 26, 6, 4, "#a87a48");
  });
  addTile("y_plant", im => { YF(im); R(im, 5, 10, 6, 6, "#e86a3a"); HL(im, 5, 10, 6, "#f88a5a"); [[3, 2], [8, 1], [2, 6], [9, 5], [6, 4]].forEach(([x, y], i) => { R(im, x, y, 5, 4, i % 2 ? "#3a8a3a" : "#4e9e44"); P(im, x + 1, y + 1, "#6ab858"); }); });
  addTile("y_tv", (im, f) => { YW(im); R(im, 0, 9, 16, 6, "#6a4a2a"); HL(im, 0, 9, 16, "#8a6a44"); R(im, 1, 0, 14, 9, "#1e1e24"); for (let y = 1; y < 8; y++) for (let x = 2; x < 14; x++) px(im, x, y, grad((x - 2) / 11)); miniBAC(im, 3, 2, f ? "#ffffff" : "#ffd24a", "#7a4aa0"); R(im, 3, 11, 4, 2, "#f4f4f0"); R(im, 10, 11, 3, 2, "#2a2a32"); });
  multi("y_couch", 2, big => { for (let k = 0; k < 2; k++) { const t = mk(16, 16); YW(t); blit(big, t, k * 16, 0); } R(big, 2, 2, 28, 6, "#7a9a5a"); HL(big, 2, 2, 28, "#9aba7a"); R(big, 3, 7, 26, 5, "#8aaa6a"); HL(big, 3, 7, 26, "#aaca8a"); VL(big, 16, 8, 4, "#5a7a3a"); for (const ax of [0, 28]) { R(big, ax, 3, 4, 9, "#5a7a3a"); HL(big, ax, 3, 4, "#9aba7a"); } HL(big, 0, 12, 32, "#4a6a2a"); R(big, 6, 3, 5, 4, "#f4e8c8"); R(big, 21, 3, 5, 4, "#e8a8b8"); });
  addTile("y_kitchen", im => { wallLow(im, "#cfe0ee", "#f4f4f0", "#e8f2fa", "#a8a8a0"); R(im, 0, 3, 16, 13, "#f0ece4"); HL(im, 0, 3, 16, "#ffffff"); R(im, 0, 7, 16, 9, "#c89a64"); HL(im, 0, 7, 16, "#a87a48"); R(im, 2, 4, 5, 2, "#3a3a40"); R(im, 9, 4, 5, 2, "#b8c0c8"); P(im, 11, 4, "#e8e8e8"); R(im, 2, 9, 5, 5, "#b88a56"); R(im, 9, 9, 5, 5, "#b88a56"); P(im, 6, 11, "#f8d838"); P(im, 9, 11, "#f8d838"); });
  addTile("y_fridge", im => { wallLow(im, "#cfe0ee", "#f4f4f0", "#e8f2fa", "#a8a8a0"); R(im, 2, 0, 12, 16, "#f4f6f8"); HL(im, 2, 0, 12, "#ffffff"); HL(im, 2, 6, 12, "#c0c8d0"); VL(im, 12, 2, 3, "#9aa0a8"); VL(im, 12, 8, 4, "#9aa0a8"); R(im, 4, 2, 3, 3, "#ffd24a"); R(im, 4, 9, 4, 3, "#e84848"); P(im, 9, 10, "#58b858"); });
  addTile("y_table", im => { YW(im); R(im, 0, 3, 16, 9, "#f4f0e8"); HL(im, 0, 3, 16, "#ffffff"); for (let x = 0; x < 16; x += 4) VL(im, x, 3, 9, "#e8dcd0"); HL(im, 0, 11, 16, "#c8bca8"); R(im, 2, 12, 2, 4, "#6a4a2a"); R(im, 12, 12, 2, 4, "#6a4a2a"); R(im, 6, 5, 4, 3, "#ffffff"); P(im, 7, 6, "#e8a850"); });
  addTile("y_stairsU", im => { R(im, 0, 0, 16, 16, "#cfe0ee"); for (let i = 0; i < 5; i++) { R(im, 2, i * 3, 12, 3, i % 2 ? "#a87a48" : "#c89a64"); HL(im, 2, i * 3 + 2, 12, "#7a5430"); } VL(im, 1, 0, 16, "#6a4a2a"); VL(im, 14, 0, 16, "#6a4a2a"); });
  addTile("y_stairsD", im => { YF(im); for (let i = 0; i < 5; i++) { R(im, 2, i * 3, 12, 3, i % 2 ? "#a87a48" : "#b88a56"); HL(im, 2, i * 3, 12, "#7a5430"); } VL(im, 1, 0, 16, "#6a4a2a"); VL(im, 14, 0, 16, "#6a4a2a"); });
  addTile("y_mat", im => { YW(im); R(im, 2, 4, 12, 9, "#4a78c8"); R(im, 3, 5, 10, 7, "#5a88d8"); HL(im, 4, 8, 8, "#f4f4f0"); });
  addTile("y_rug", im => { YF(im); R(im, 0, 0, 16, 16, "#e8b848"); for (let y = 1; y < 16; y += 4) HL(im, 0, y, 16, "#f0c868"); for (let x = 2; x < 16; x += 6) VL(im, x, 0, 16, "#d8a838"); });

  addTile("n_arcade", (im, f) => { NF(im); R(im, 2, 0, 12, 15, "#3a2a6a"); HL(im, 2, 0, 12, "#5a4a9a"); R(im, 3, 2, 10, 7, "#1e2126"); for (let i = 0; i < 3; i++) R(im, 4 + i * 3, 4 + ((i + f) % 2), 2, 2, ["#3ba55c", "#ffd24a", "#e84898"][i]); R(im, 3, 10, 10, 3, "#2a1e4a"); P(im, 5, 11, "#e84848"); P(im, 9, 11, "#3a8ae8"); P(im, 10, 11, "#f8d838"); HL(im, 2, 15, 12, "#1a1030"); });
  addTile("n_bacopoly", im => { NF(im); R(im, 1, 2, 14, 11, "#6a4428"); HL(im, 1, 2, 14, "#8a5a38"); R(im, 2, 3, 12, 9, "#d8ecd0"); for (let i = 0; i < 6; i++) { P(im, 2 + i * 2, 3, ["#e84848", "#3a8ae8", "#f8d838", "#58c858", "#a858d8", "#f88a30"][i]); P(im, 2 + i * 2, 11, ["#58c858", "#a858d8", "#e84848", "#f8d838", "#3a8ae8", "#f88a30"][i]); } R(im, 2, 5, 12, 7, "#ffffff"); miniBAC(im, 3, 6, "#7a6ad8"); R(im, 3, 13, 2, 3, "#4a2e18"); R(im, 11, 13, 2, 3, "#4a2e18"); });
  addTile("m_portrait", im => { wallTop(im, "#f4f1ea", "#c8c0b0", "#ffffff", "#e6e0d4"); R(im, 3, 4, 10, 12, "#c8a048"); R(im, 4, 5, 8, 10, "#3a3a44"); R(im, 6, 6, 4, 4, "#e8c8a8"); HL(im, 6, 6, 4, "#d8d8d8"); R(im, 5, 10, 6, 5, "#1e1e24"); R(im, 7, 10, 2, 2, "#ffffff"); HL(im, 3, 15, 10, "#a07a30"); });
  addTile("m_bluebook", im => { MF(im); R(im, 2, 4, 12, 9, "#6a3a20"); HL(im, 2, 4, 12, "#8a5230"); R(im, 4, 5, 8, 6, "#f8f4e8"); VL(im, 8, 5, 6, "#c8c0b0"); HL(im, 5, 7, 2, "#8a8a92"); HL(im, 9, 7, 2, "#8a8a92"); HL(im, 5, 9, 2, "#8a8a92"); });

  /* ======================= BeagleSMP (Beagle Woods and the Gym): a Minecraft-style world ======================= */
  const grassBlockTop = (im, seed) => { R(im, 0, 0, 16, 16, "#6aa84a"); for (let i = 0; i < 22; i++) P(im, (hash(i, 2, seed) * 16) | 0, (hash(2, i, seed) * 16) | 0, i % 3 ? "#5a9a3e" : "#7ab858"); };
  const plank = (im, ox, oy) => { R(im, ox, oy, 8, 8, "#b8945a"); HL(im, ox, oy + 3, 8, "#9a7848"); HL(im, ox, oy + 7, 8, "#8a6a3e"); P(im, ox + 2, oy + 1, "#a88450"); P(im, ox + 6, oy + 5, "#a88450"); VL(im, ox + (oy % 16 ? 5 : 2), oy, 3, "#9a7848"); };
  const cobble = (im, ox, oy, s) => { R(im, ox, oy, 8, 8, "#8a8a8a"); R(im, ox + 1, oy + 1, 3, 2, "#a8a8a8"); R(im, ox + 5, oy + 4, 2, 3, "#a8a8a8"); P(im, ox + 4, oy + 3, "#5a5a5a"); P(im, ox + (s ? 1 : 6), oy + 6, "#5a5a5a"); P(im, ox + 7, oy + 1, "#6a6a6a"); HL(im, ox, oy + 7, 8, "#6e6e6e"); };
  addTile("mc_grass", im => grassBlockTop(im, 3));
  addTile("mc_path", im => { for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) cobble(im, x, y, (x + y) % 16); });
  addTile("mc_dirt", im => { R(im, 0, 0, 16, 16, "#8a5a38"); for (let i = 0; i < 18; i++) P(im, (hash(i, 4, 7) * 16) | 0, (hash(4, i, 7) * 16) | 0, i % 2 ? "#6e4628" : "#a06a44"); });
  addTile("mc_tree", im => { grassBlockTop(im, 5); R(im, 1, 0, 14, 11, "#2e6a2a"); for (let i = 0; i < 26; i++) P(im, 1 + ((hash(i, 6, 1) * 14) | 0), (hash(6, i, 1) * 11) | 0, i % 2 ? "#3e8a3a" : "#225a22"); HL(im, 1, 10, 14, "#1e4a1e"); R(im, 6, 11, 4, 5, "#6a5030"); VL(im, 7, 11, 5, "#4a3820"); });
  addTile("mc_leaves", im => { R(im, 0, 0, 16, 16, "#2e6a2a"); for (let i = 0; i < 40; i++) P(im, (hash(i, 9, 2) * 16) | 0, (hash(9, i, 2) * 16) | 0, i % 2 ? "#3e8a3a" : "#225a22"); });
  addTile("mc_wheat", (im, f) => { R(im, 0, 0, 16, 16, "#5a3a20"); for (let y = 1; y < 16; y += 4) HL(im, 0, y + 2, 16, "#4a2e18"); for (let x = 1; x < 16; x += 3) for (let y = 0; y < 16; y += 4) { VL(im, x + (f && y % 8 ? 1 : 0), y, 3, "#d8b840"); P(im, x + (f && y % 8 ? 1 : 0), y, "#f0d860"); } });
  addTile("mc_fence", im => { grassBlockTop(im, 8); R(im, 6, 2, 4, 13, "#9a7848"); HL(im, 6, 2, 4, "#b8945a"); R(im, 0, 5, 16, 2, "#9a7848"); R(im, 0, 10, 16, 2, "#9a7848"); });
  addTile("mc_poppy", (im, f) => { grassBlockTop(im, 11); VL(im, 7, 7, 6, "#3a7a2a"); R(im, 6, 4 + f, 3, 3, "#e83a2a"); P(im, 7, 5 + f, "#2a2a2a"); VL(im, 11, 9, 4, "#3a7a2a"); R(im, 10, 7, 3, 2, "#f8d838"); });
  addTile("mc_torch", (im, f) => { grassBlockTop(im, 13); R(im, 7, 6, 2, 8, "#8a6a3e"); R(im, 7, 3, 2, 3, f ? "#f8d848" : "#f8a830"); P(im, 7, 2, "#fff0a0"); });
  addTile("mc_water", (im, f) => { R(im, 0, 0, 16, 16, "#3a64c8"); for (let i = 0; i < 6; i++) HL(im, ((hash(i, f, 3) * 12) | 0), ((i * 3 + f * 2) % 16), 4, "#5a84e8"); });
  addTile("mc_sand", im => { R(im, 0, 0, 16, 16, "#e0d090"); for (let i = 0; i < 14; i++) P(im, (hash(i, 5, 9) * 16) | 0, (hash(5, i, 9) * 16) | 0, i % 2 ? "#d0c080" : "#f0e0a8"); });
  addTile("mc_sign", im => { grassBlockTop(im, 15); R(im, 7, 9, 2, 6, "#8a6a3e"); R(im, 2, 2, 12, 8, "#b8945a"); HL(im, 2, 2, 12, "#c8a468"); HL(im, 2, 9, 12, "#8a6a3e"); HL(im, 4, 4, 8, "#3a2a14"); HL(im, 4, 6, 6, "#3a2a14"); });
  addTile("mc_chest", im => { grassBlockTop(im, 17); R(im, 2, 3, 12, 11, "#a06a2a"); HL(im, 2, 3, 12, "#c88a3a"); HL(im, 2, 7, 12, "#5a3a14"); R(im, 7, 6, 2, 3, "#c8c8c8"); HL(im, 2, 13, 12, "#5a3a14"); });
  // the Gym inside: plank floor, cobblestone walls, crafting tables, furnaces
  addTile("g_floor", im => { plank(im, 0, 0); plank(im, 8, 0); plank(im, 0, 8); plank(im, 8, 8); });
  addTile("g_wT", im => { cobble(im, 0, 0, 1); cobble(im, 8, 0, 0); cobble(im, 0, 8, 0); cobble(im, 8, 8, 1); HL(im, 0, 0, 16, "#5a5a5a"); });
  addTile("g_wB", im => { cobble(im, 0, 0, 0); cobble(im, 8, 0, 1); R(im, 0, 8, 16, 8, "#6a5030"); VL(im, 2, 8, 8, "#4a3820"); VL(im, 10, 8, 8, "#4a3820"); HL(im, 0, 15, 16, "#3a2a14"); });
  addTile("g_torch", (im, f) => { cobble(im, 0, 0, 1); cobble(im, 8, 0, 0); cobble(im, 0, 8, 0); cobble(im, 8, 8, 1); R(im, 7, 7, 2, 7, "#8a6a3e"); R(im, 7, 4, 2, 3, f ? "#f8d848" : "#f8a830"); P(im, 7, 3, "#fff0a0"); });
  addTile("g_banner", im => { cobble(im, 0, 0, 1); cobble(im, 8, 0, 0); cobble(im, 0, 8, 0); cobble(im, 8, 8, 1); HL(im, 3, 2, 10, "#6a5030"); R(im, 4, 3, 8, 12, "#2e4a9a"); HL(im, 4, 3, 8, "#4a6ac0"); R(im, 6, 8, 4, 3, "#f4ecd8"); P(im, 5, 6, "#f4ecd8"); P(im, 7, 5, "#f4ecd8"); P(im, 9, 5, "#f4ecd8"); P(im, 11, 6, "#f4ecd8"); });
  addTile("g_craft", im => { plank(im, 0, 0); plank(im, 8, 0); plank(im, 0, 8); plank(im, 8, 8); R(im, 2, 2, 12, 12, "#9a6a3a"); R(im, 3, 3, 10, 10, "#b88a4a"); for (let i = 0; i < 3; i++) { HL(im, 3, 4 + i * 3, 10, "#6a4422"); VL(im, 4 + i * 3, 3, 10, "#6a4422"); } R(im, 2, 12, 12, 2, "#6a4422"); });
  addTile("g_furnace", (im, f) => { plank(im, 0, 0); plank(im, 8, 0); plank(im, 0, 8); plank(im, 8, 8); R(im, 2, 2, 12, 12, "#7a7a7a"); R(im, 3, 3, 10, 3, "#9a9a9a"); R(im, 5, 8, 6, 5, "#2a2a2a"); R(im, 6, 10, 4, 3, f ? "#f8a830" : "#f86820"); HL(im, 2, 13, 12, "#5a5a5a"); });
  addTile("g_chest", im => { plank(im, 0, 0); plank(im, 8, 0); plank(im, 0, 8); plank(im, 8, 8); R(im, 2, 3, 12, 11, "#a06a2a"); HL(im, 2, 3, 12, "#c88a3a"); HL(im, 2, 7, 12, "#5a3a14"); R(im, 7, 6, 2, 3, "#c8c8c8"); HL(im, 2, 13, 12, "#5a3a14"); });
  addTile("g_fence", im => { plank(im, 0, 0); plank(im, 8, 0); plank(im, 0, 8); plank(im, 8, 8); R(im, 6, 1, 4, 14, "#7a5a30"); HL(im, 6, 1, 4, "#9a7848"); R(im, 0, 4, 16, 2, "#7a5a30"); R(im, 0, 10, 16, 2, "#7a5a30"); });
  addTile("g_carpet", im => { R(im, 0, 0, 16, 16, "#3a5ab8"); for (let i = 0; i < 12; i++) P(im, (hash(i, 7, 4) * 16) | 0, (hash(7, i, 4) * 16) | 0, "#4a6ac8"); HL(im, 0, 15, 16, "#2e4a9a"); });
  addTile("g_mat", im => { plank(im, 0, 0); plank(im, 8, 0); plank(im, 0, 8); plank(im, 8, 8); R(im, 2, 4, 12, 9, "#3a5ab8"); R(im, 3, 5, 10, 7, "#4a6ac8"); });
  addTile("g_bed", im => { plank(im, 0, 0); plank(im, 8, 0); plank(im, 0, 8); plank(im, 8, 8); R(im, 2, 1, 12, 14, "#c83a3a"); R(im, 2, 1, 12, 4, "#f4f4f4"); HL(im, 2, 14, 12, "#8a2a2a"); });
  // a big blocky beagle statue (Beaglez built it)
  FACADE.beaglestatue = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), b = 4, put = (x, y, c) => R(im, x * b, y * b, b, b, c);
    const T = "#c8823a", Wh = "#f4ecd8", Bk = "#2a2a2a", Br = "#8a5a2a";
    const rows = ["..BB....BB..", ".BTTB..BTTB.", ".BTTTTTTTTB.", "..TTKTTKTT..", "..TTWWWWTT..", "...TWWKWT...", "...TWWWWT...", "..TTTTTTTT..", ".TTTWWWWTTT.", ".TTWWWWWWTT.", ".TTWWWWWWTT.", ".TT.TTTT.TT."];
    const pal = { B: Br, T, W: Wh, K: Bk };
    const ox = Math.max(0, Math.round((W / b - 12) / 2)), oy = Math.max(0, H / b - 12 - 3);
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) put(ox + x, oy + y, pal[ch]); }));
    R(im, 0, H - 12, W, 12, "#8a8a8a"); for (let x = 0; x < W; x += 8) { R(im, x + 1, H - 11, 3, 2, "#a8a8a8"); P(im, x + 5, H - 6, "#5a5a5a"); }
    return im;
  };
  // a Minecraft-style house (oak planks, logs, glass, a door)
  FACADE.mchouse = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    const log = (x, y) => { R(im, x, y, 8, 8, "#6a5030"); VL(im, x + 2, y, 8, "#4a3820"); VL(im, x + 5, y, 8, "#5a4428"); };
    const glass = (x, y) => { R(im, x, y, 8, 8, "#c8e8f0"); HL(im, x, y, 8, "#ffffff"); VL(im, x, y, 8, "#ffffff"); P(im, x + 3, y + 3, "#ffffff"); };
    const roofH = 16;
    for (let y = 0; y < roofH; y += 8) for (let x = -8 + (y / 8) * 4; x < W + 8 - (y / 8) * 4; x += 8) { R(im, x, y, 8, 8, "#5a3a20"); HL(im, x, y + 7, 8, "#3a2410"); P(im, x + 3, y + 2, "#6a4a2a"); }
    for (let y = roofH; y < H; y += 8) for (let x = 0; x < W; x += 8) { if (x === 0 || x >= W - 8) log(x, y); else if (y === roofH + 8 && (x / 8) % 3 === 1) glass(x, y); else plank(im, x, y); }
    R(im, dx + 4, H - 16, 8, 16, "#7a5a30"); R(im, dx + 5, H - 15, 6, 14, "#9a7040"); R(im, dx + 6, H - 14, 2, 3, "#5a4428"); P(im, dx + 9, H - 8, "#3a2a14");
    return im;
  };
  // a nether portal (obsidian and purple swirls) - it doesn't go anywhere
  FACADE.portal = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 0, 0, W, H, "#1a1028"); for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) { if (x < 8 || x >= W - 8 || y < 8 || y >= H - 8) { R(im, x, y, 8, 8, "#1e1432"); P(im, x + 2, y + 2, "#3a2a5a"); P(im, x + 5, y + 5, "#2e2048"); } }
    for (let y = 8; y < H - 8; y++) for (let x = 8; x < W - 8; x++) P(im, x, y, ((x * 3 + y * 5) % 11) < 4 ? "#b058f0" : ((x + y * 2) % 7) < 2 ? "#e0a8ff" : "#7a2ad0");
    return im;
  };

  /* ======================= Illinois: cornfields, Lake Michigan, the Utensils Minus factory ======================= */
  addTile("il_corn", (im, f) => { A.grassTile(im, 0, 0, 2); for (let x = 1; x < 16; x += 4) { const sw = f && x % 8 === 1 ? 1 : 0; VL(im, x + sw, 1, 15, "#5a9a2a"); VL(im, x + 1 + sw, 3, 13, "#4a8a22"); R(im, x + 2 + sw, 4, 2, 5, "#f0c840"); P(im, x + 2 + sw, 4, "#f8e070"); P(im, x - 1 + sw, 6, "#6ab838"); P(im, x + 3 + sw, 10, "#6ab838"); P(im, x + sw, 0, "#c8a840"); } });
  addTile("il_farm", im => { R(im, 0, 0, 16, 16, "#8a5a34"); for (let y = 1; y < 16; y += 4) { HL(im, 0, y, 16, "#6e4628"); HL(im, 0, y + 1, 16, "#a06a40"); } });
  addTile("il_scare", im => { A.grassTile(im, 0, 0, 1); VL(im, 7, 4, 12, "#7a5030"); HL(im, 2, 7, 12, "#7a5030"); R(im, 5, 6, 6, 6, "#4a78c8"); R(im, 5, 1, 6, 5, "#e8d8a0"); R(im, 4, 0, 8, 2, "#c8a050"); P(im, 6, 3, K); P(im, 9, 3, K); HL(im, 6, 4, 4, "#a83a2a"); P(im, 1, 7, "#e8d8a0"); P(im, 14, 7, "#e8d8a0"); });
  addTile("il_hay", im => { A.grassTile(im, 0, 0, 3); R(im, 1, 4, 14, 11, "#e0c060"); HL(im, 1, 4, 14, "#f0d880"); for (let y = 6; y < 15; y += 3) HL(im, 1, y, 14, "#c8a040"); VL(im, 5, 4, 11, "#a88030"); VL(im, 10, 4, 11, "#a88030"); });
  addTile("il_brick", im => { R(im, 0, 0, 16, 16, "#c86a50"); for (let y = 0; y < 16; y += 4) { HL(im, 0, y + 3, 16, "#a85a44"); const o = (y / 4) % 2 ? 4 : 0; for (let x = o; x < 16; x += 8) VL(im, x, y, 3, "#a85a44"); } });
  addTile("il_planter", (im, f) => { blit(im, A.tile("sidewalk"), 0, 0); R(im, 1, 5, 14, 10, "#7a7a82"); R(im, 2, 6, 12, 3, "#5a3a20"); for (let x = 3; x < 14; x += 3) { P(im, x, 4 + ((x + f) % 2), x % 2 ? "#e84848" : "#f8d838"); VL(im, x, 5, 2, "#3a8a3a"); } });
  // inside the factory
  const FF = im => { R(im, 0, 0, 16, 16, "#a8a8a0"); for (let i = 0; i < 10; i++) P(im, (hash(i, 3, 21) * 16) | 0, (hash(3, i, 21) * 16) | 0, i % 2 ? "#9a9a92" : "#b8b8b0"); HL(im, 0, 15, 16, "#909088"); VL(im, 15, 0, 16, "#909088"); };
  addTile("f_floor", FF);
  // floor covered in metal shavings from the spoon presses (wild BACemon hide here)
  addTile("f_hazard", im => { R(im, 0, 0, 16, 16, "#9a9890"); for (let i = 0; i < 26; i++) { const x = (hash(i, 5, 23) * 15) | 0, y = (hash(5, i, 23) * 15) | 0; P(im, x, y, i % 3 ? "#d8dce4" : "#ffffff"); if (i % 4 === 0) P(im, x + 1, y, "#b8bcc4"); } HL(im, 0, 15, 16, "#8a8880"); VL(im, 15, 0, 16, "#8a8880"); });
  addTile("f_wT", im => { R(im, 0, 0, 16, 16, "#7a8a98"); for (let x = 1; x < 16; x += 3) VL(im, x, 0, 16, "#6a7a88"); HL(im, 0, 0, 16, "#4a5a68"); HL(im, 0, 1, 16, "#9aaab8"); });
  addTile("f_wB", im => { R(im, 0, 0, 16, 16, "#7a8a98"); for (let x = 1; x < 16; x += 3) VL(im, x, 0, 12, "#6a7a88"); R(im, 0, 12, 16, 4, "#3a3a40"); for (let x = 0; x < 16; x += 4) R(im, x, 12, 2, 4, "#f8c830"); });
  addTile("f_pipe", im => { R(im, 0, 0, 16, 16, "#7a8a98"); for (let x = 1; x < 16; x += 3) VL(im, x, 0, 16, "#6a7a88"); R(im, 0, 5, 16, 4, "#b86a3a"); HL(im, 0, 5, 16, "#d88a5a"); R(im, 6, 0, 4, 16, "#8a9098"); VL(im, 6, 0, 16, "#aab0b8"); R(im, 5, 4, 6, 6, "#5a6068"); });
  addTile("f_sign", im => { R(im, 0, 0, 16, 16, "#7a8a98"); for (let x = 1; x < 16; x += 3) VL(im, x, 0, 16, "#6a7a88"); R(im, 2, 3, 12, 10, "#f8c830"); R(im, 3, 4, 10, 8, "#2a2a2a"); R(im, 6, 5, 4, 5, "#f8c830"); R(im, 7, 10, 2, 1, "#f8c830"); });
  for (const [d, dx, dy] of [["R", 1, 0], ["L", -1, 0], ["U", 0, -1], ["D", 0, 1]]) addTile("f_belt" + d, (im, f) => {
    R(im, 0, 0, 16, 16, "#3a3a40"); const horiz = dy === 0;
    if (horiz) { HL(im, 0, 1, 16, "#8a8a92"); HL(im, 0, 14, 16, "#8a8a92"); } else { VL(im, 1, 0, 16, "#8a8a92"); VL(im, 14, 0, 16, "#8a8a92"); }
    for (let k = 0; k < 4; k++) { const o = ((k * 4 + f * 2 * (dx + dy)) % 16 + 16) % 16; if (horiz) VL(im, o, 3, 10, "#5a5a62"); else HL(im, 3, o, 10, "#5a5a62"); }
    if (horiz) { const ax = dx > 0 ? 9 : 6; P(im, ax, 8, "#f8c830"); P(im, ax - dx, 7, "#f8c830"); P(im, ax - dx, 9, "#f8c830"); P(im, ax - 2 * dx, 6, "#f8c830"); P(im, ax - 2 * dx, 10, "#f8c830"); }
    else { const ay = dy > 0 ? 9 : 6; P(im, 8, ay, "#f8c830"); P(im, 7, ay - dy, "#f8c830"); P(im, 9, ay - dy, "#f8c830"); P(im, 6, ay - 2 * dy, "#f8c830"); P(im, 10, ay - 2 * dy, "#f8c830"); }
  });
  addTile("f_crate", im => { FF(im); R(im, 1, 2, 14, 13, "#b8864e"); HL(im, 1, 2, 14, "#d0a068"); R(im, 1, 2, 14, 1, "#7a5430"); VL(im, 1, 2, 13, "#7a5430"); VL(im, 14, 2, 13, "#7a5430"); HL(im, 1, 14, 14, "#7a5430"); for (let i = 0; i < 12; i++) P(im, 2 + i, 3 + i, "#9a6e3e"); });
  addTile("f_machine", (im, f) => { FF(im); R(im, 1, 0, 14, 15, "#5a6a78"); HL(im, 1, 0, 14, "#7a8a98"); R(im, 4, 2 + (f ? 3 : 0), 8, 4, "#3a4048"); R(im, 7, 6 + (f ? 3 : 0), 2, 2, "#c8ccd4"); R(im, 3, 10, 10, 3, "#2a2a30"); for (let i = 0; i < 3; i++) { const x = 4 + i * 3; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (j * j + k * k <= 1) P(im, x + k, 11 + j, "#c8ccd4"); } P(im, 12, 1, f ? "#e84848" : "#58c858"); });
  addTile("f_spoons", im => { FF(im); for (let i = 0; i < 9; i++) { const x = 2 + (i % 3) * 4 + (hash(i, 1, 8) * 2 | 0), y = 4 + Math.floor(i / 3) * 3; for (let j = -1; j <= 1; j++) for (let k = -2; k <= 2; k++) if ((k * k) / 4 + j * j <= 1.1) P(im, x + k, y + j, (j < 0 && k < 0) ? "#ffffff" : "#c8ccd4"); P(im, x + 2, y, "#8a8e98"); } });
  addTile("f_desk", im => { FF(im); R(im, 1, 4, 14, 8, "#6a6e78"); HL(im, 1, 4, 14, "#8a8e98"); R(im, 3, 1, 6, 5, "#30343c"); R(im, 4, 2, 4, 2, "#58d8a0"); R(im, 10, 5, 4, 3, "#f8f8f0"); R(im, 2, 12, 2, 3, "#3a3e44"); R(im, 12, 12, 2, 3, "#3a3e44"); });
  addTile("f_stairs", im => { FF(im); for (let i = 0; i < 5; i++) { R(im, 2, i * 3, 12, 3, i % 2 ? "#8a8a92" : "#9a9aa2"); HL(im, 2, i * 3, 12, "#6a6a72"); } VL(im, 1, 0, 16, "#f8c830"); VL(im, 14, 0, 16, "#f8c830"); });
  addTile("f_mat", im => { FF(im); R(im, 2, 4, 12, 9, "#3a3a40"); for (let x = 3; x < 13; x += 2) VL(im, x, 5, 7, "#4a4a50"); });
  // the aquarium gym on Lake Michigan: glass walkways over the tanks
  const QF = im => { R(im, 0, 0, 16, 16, "#d8eef8"); HL(im, 0, 0, 16, "#ffffff"); VL(im, 0, 0, 16, "#ffffff"); HL(im, 0, 15, 16, "#a8cce0"); VL(im, 15, 0, 16, "#a8cce0"); P(im, 4, 4, "#ffffff"); P(im, 5, 5, "#ffffff"); };
  addTile("q_floor", QF);
  addTile("q_water", (im, f) => { R(im, 0, 0, 16, 16, "#2a6ab8"); for (let i = 0; i < 5; i++) HL(im, ((hash(i, f, 31) * 12) | 0), (i * 3 + f) % 16, 4, "#4a8ad8"); });
  addTile("q_waterF", (im, f) => { R(im, 0, 0, 16, 16, "#2a6ab8"); for (let i = 0; i < 5; i++) HL(im, ((hash(i, f, 31) * 12) | 0), (i * 3 + f) % 16, 4, "#4a8ad8"); const fx = f ? 9 : 6; R(im, fx, 9, 3, 2, "#f88a30"); P(im, fx + (f ? 3 : -1), 9, "#f88a30"); P(im, fx + (f ? 3 : -1), 10, "#ffffff"); });
  addTile("q_deep", (im, f) => { R(im, 0, 0, 16, 16, "#1e4a8a"); for (let i = 0; i < 4; i++) HL(im, ((hash(i, f, 41) * 12) | 0), (i * 4 + f * 2) % 16, 3, "#3a6aaa"); if (f) { R(im, 3, 5, 7, 2, "#8a96a6"); P(im, 2, 4, "#8a96a6"); P(im, 2, 7, "#8a96a6"); P(im, 10, 6, "#8a96a6"); } });
  addTile("q_wT", im => { R(im, 0, 0, 16, 16, "#2e5a8a"); HL(im, 0, 0, 16, "#1e3a5a"); HL(im, 0, 1, 16, "#4a7aaa"); for (let x = 2; x < 16; x += 6) { R(im, x, 5, 4, 8, "#3a6a9a"); } });
  addTile("q_wB", im => { R(im, 0, 0, 16, 16, "#2e5a8a"); R(im, 0, 12, 16, 4, "#1e3a5a"); HL(im, 0, 12, 16, "#4a7aaa"); });
  addTile("q_tank", (im, f) => { R(im, 0, 0, 16, 16, "#2e5a8a"); HL(im, 0, 0, 16, "#1e3a5a"); R(im, 1, 3, 14, 12, "#1e3a5a"); R(im, 2, 4, 12, 10, "#3a8ad8"); R(im, 2, 12, 12, 2, "#e0d090"); VL(im, 4, 7, 5, "#3a9a4a"); VL(im, 11, 8, 4, "#3a9a4a"); const fx = f ? 9 : 5; R(im, fx, 7, 3, 2, "#f8d838"); P(im, fx + (f ? 3 : -1), 7, "#f8d838"); R(im, 2, 4, 3, 2, "#a8d8f8"); });
  addTile("q_coral", (im, f) => { QF(im); R(im, 3, 9, 10, 6, "#e0d090"); for (let x = 4; x < 13; x += 3) { VL(im, x, 3 + (x % 2), 7, x % 2 ? "#f8708a" : "#f8a040"); P(im, x - 1, 5, x % 2 ? "#f8708a" : "#f8a040"); P(im, x + 1, 4, x % 2 ? "#f8708a" : "#f8a040"); } void f; });
  addTile("q_mat", im => { QF(im); R(im, 2, 4, 12, 9, "#2e5a8a"); R(im, 3, 5, 10, 7, "#3a6a9a"); });
  addTile("q_statue", im => { QF(im); R(im, 3, 11, 10, 5, "#a8b0b8"); HL(im, 3, 11, 10, "#c8d0d8"); for (let j = 0; j < 10; j++) { const w = 12 - Math.abs(j - 4) * 2; if (w > 0) HL(im, 8 - (w >> 1), 1 + j, w, "#5a7aaa"); } P(im, 6, 4, "#ffffff"); P(im, 10, 4, "#ffffff"); });

  FACADE.barn = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), roofH = Math.round(H * 0.42);
    for (let y = 0; y < roofH; y++) { const inset = Math.max(0, Math.round((roofH - y) * 0.55) - 2); R(im, inset, y, W - inset * 2, 1, y % 4 === 3 ? "#6a6a72" : "#8a8a92"); }
    R(im, 0, roofH, W, H - roofH, "#b8322a"); for (let x = 3; x < W; x += 5) VL(im, x, roofH, H - roofH, "#9a2a22");
    HL(im, 0, roofH, W, "#f4f0e8"); VL(im, 0, roofH, H - roofH, "#f4f0e8"); VL(im, W - 1, roofH, H - roofH, "#f4f0e8");
    const dw = Math.min(28, W - 12), dx = Math.round(W / 2 - dw / 2), dy = H - 22;
    R(im, dx, dy, dw, 22, "#f4f0e8"); R(im, dx + 2, dy + 2, dw - 4, 20, "#a82a22"); for (let i = 0; i < dw - 4; i++) { P(im, dx + 2 + i, dy + 2 + Math.round(i * 19 / (dw - 5)), "#f4f0e8"); P(im, dx + 2 + i, dy + 21 - Math.round(i * 19 / (dw - 5)), "#f4f0e8"); }
    R(im, Math.round(W / 2) - 4, roofH + 4, 8, 7, "#f4f0e8"); R(im, Math.round(W / 2) - 3, roofH + 5, 6, 5, "#3a2a20");
    return im;
  };
  FACADE.windmill = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), cx = W >> 1;
    for (let y = 14; y < H; y++) { const sp = Math.round((y - 14) * 0.18) + 1; P(im, cx - sp, y, "#8a8e98"); P(im, cx + sp, y, "#8a8e98"); if (y % 6 === 0) HL(im, cx - sp, y, sp * 2 + 1, "#8a8e98"); }
    for (let a = 0; a < 12; a++) { const ang = a / 12 * Math.PI * 2; for (let r = 2; r < 12; r++) P(im, Math.round(cx + Math.cos(ang) * r), Math.round(10 + Math.sin(ang) * r), r > 9 ? "#c8ccd4" : "#e8ecf0"); }
    R(im, cx - 2, 8, 4, 4, "#5a5e66"); R(im, cx + 3, 9, 8, 2, "#c84a3a");
    return im;
  };
  FACADE.ilmap = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 6, H - 12, 3, 12, "#5a5e66"); R(im, W - 9, H - 12, 3, 12, "#5a5e66");
    R(im, 0, 0, W, H - 10, K); R(im, 2, 2, W - 4, H - 14, "#bfe0f8");
    // a rough map of the US with Illinois lit up
    const mw = W - 16, mh = H - 30, mx = 8, my = 13;
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) { const u = i / mw, v = j / mh; const edge = 0.12 * Math.sin(u * 9) + (u > 0.75 ? (u - 0.75) * 1.6 : 0); if (v > 0.08 + edge * 0.5 && v < 0.92 - (u > 0.55 && u < 0.85 ? 0.25 * Math.sin((u - 0.55) * 10) : 0) && !(u > 0.78 && v > 0.65 && u < 0.86)) P(im, mx + i, my + j, (i + j) % 7 ? "#6ab858" : "#5aa848"); }
    const ix = mx + Math.round(mw * 0.6), iy = my + Math.round(mh * 0.3); R(im, ix, iy, 4, 8, "#e83a3a"); R(im, ix + 1, iy + 8, 3, 2, "#e83a3a"); P(im, ix + 4, iy + 1, "#e83a3a");
    text(im, "ILLINOIS!", Math.round(W / 2 - textWidth("ILLINOIS!") / 2), 2, "#c42020");
    return im;
  };
  FACADE.bean = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), cx = W / 2, cy = H - 14, rx = W * 0.42, ry = H * 0.34;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (x - cx) / rx, dy = (y - cy) / ry; const d = dx * dx + dy * dy * (y > cy ? 3.2 : 1); if (d <= 1 && !(y > cy + 2 && Math.abs(x - cx) < rx * 0.35)) { const l = 0.5 - dx * 0.25 - dy * 0.3 + Math.sin(x * 0.4) * 0.05; P(im, x, y, l > 0.7 ? "#ffffff" : l > 0.55 ? "#d8e0e8" : l > 0.4 ? "#a8b4c0" : l > 0.25 ? "#7a8898" : "#5a6878"); } }
    for (let x = Math.round(cx - rx * 0.6); x < cx - rx * 0.2; x++) P(im, x, Math.round(cy - ry * 0.55), "#88b8e8");
    return im;
  };
  FACADE.pizza = (w, h, o) => {
    const W = w * 16, H = h * 16, im = FACADE.walkup(w, h, Object.assign({}, o, { brick: "red", escape: false, seed: 63 })), dx = doorX(o, w), shopY = H - 26;
    R(im, 0, shopY, W, 26, "#2a2024");
    for (let x = 0; x < W; x += 4) R(im, x, shopY - 10, 4, 10, (x / 4) % 3 === 0 ? "#2e8a3a" : (x / 4) % 3 === 1 ? "#f8f8f0" : "#d83a2a");
    R(im, 2, shopY - 9, W - 4, 8, "#f8f0d8"); text(im, "DEEP DISH", Math.round(W / 2 - textWidth("DEEP DISH") / 2), shopY - 10, "#c42020");
    R(im, 3, shopY + 4, dx - 5, 19, "#f8e0b0"); for (let j = -5; j <= 5; j++) for (let k = -5; k <= 5; k++) { const d = j * j + k * k; if (d <= 25) P(im, 10 + k, shopY + 13 + j, d > 18 ? "#c88a40" : (j * 3 + k) % 5 === 0 ? "#d83a2a" : "#f0b848"); }
    R(im, dx + 15, shopY + 4, W - dx - 18, 19, "#f8e0b0");
    door(im, dx + 2, H - 15, 12, 15, "#2a2024", true);
    return im;
  };
  FACADE.factory = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    for (let x = W - 30; x < W; x += 14) { R(im, x, 0, 9, 22, "#6a6e78"); HL(im, x, 0, 9, "#8a8e98"); R(im, x, 3, 9, 2, "#c83a2a"); }
    for (let x = 0; x < W - 30; x += 16) for (let y = 6; y < 18; y++) { const t = (y - 6) / 12; P(im, x + Math.round(t * 15), y, "#5a5e66"); HL(im, x, y, Math.round(t * 15), y % 3 ? "#9aa0a8" : "#8a9098"); }
    R(im, 0, 18, W, H - 18, "#8a9098"); for (let x = 2; x < W; x += 4) VL(im, x, 18, H - 18, "#7a8088"); HL(im, 0, 18, W, "#6a7078");
    R(im, 6, 22, W - 12, 13, "#f4f6f8"); HL(im, 6, 22, W - 12, "#ffffff");
    const sx = 12; for (let j = -3; j <= 3; j++) for (let k = -5; k <= 5; k++) if ((k * k) / 25 + (j * j) / 9 <= 1) P(im, sx + k, 28 + j, j < 0 && k < 0 ? "#ffffff" : "#8a8e98");
    text(im, "UTENSILS MINUS", Math.max(20, Math.round(W / 2 - textWidth("UTENSILS MINUS") / 2) + 6), 24, "#2a5ad8");
    for (let x = 8; x < W - 8; x += 20) if (Math.abs(x - dx) > 18) { R(im, x, 40, 12, 10, "#3a4a5a"); R(im, x + 1, 41, 5, 4, "#6a8aaa"); }
    R(im, dx - 2, H - 22, 20, 22, "#4a4e56"); for (let y = H - 20; y < H; y += 3) HL(im, dx, y, 16, "#6a6e76");
    R(im, dx, H - 26, 16, 3, "#f8c830");
    return im;
  };
  FACADE.twoflat = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 0, W, H, "#a8a49a"); for (let y = 4; y < H; y += 5) HL(im, 0, y, W, "#98948a"); cornice(im, W, "#7a766e", "#c8c4ba");
    const bx = Math.round(W * 0.15); R(im, bx, 8, Math.round(W * 0.42), H - 24, "#b8b4aa"); for (let f = 0; f * 16 + 8 < H - 24; f++) { win(im, bx + 2, 10 + f * 16, 7, 10, { frame: "#e8e4da", glass: "#3a4a5a", shine: "#7a8a9a" }); win(im, bx + 11, 10 + f * 16, 7, 10, { frame: "#e8e4da", glass: "#3a4a5a", shine: "#7a8a9a" }); }
    for (let f = 0; f * 16 + 8 < H - 24; f++) win(im, W - 14, 10 + f * 16, 8, 10, { frame: "#e8e4da", glass: "#46566a", shine: "#7a8a9a" });
    door(im, dx + 3, H - 16, 10, 15, "#5a3a24");
    for (let i = 0; i < 3; i++) HL(im, dx + 1 - i, H - 3 + i, 14 + i * 2, ["#c8c4ba", "#b8b4aa", "#a8a49a"][i]);
    return im;
  };
  FACADE.aquarium = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 14, W, H - 14, "#f2efe6"); HL(im, 0, 14, W, "#ffffff");
    for (let y = 0; y < 14; y++) { const inset = Math.round((14 - y) * 1.6); R(im, inset, y, W - inset * 2, 1, y < 3 ? "#5a9a8a" : "#e8e4da"); }
    R(im, Math.round(W / 2) - 10, 0, 20, 6, "#4a8a7a"); HL(im, Math.round(W / 2) - 10, 0, 20, "#6aaa9a");
    R(im, 0, 16, W, 4, "#e0dcd2"); text(im, "AQUARIUM GYM", Math.round(W / 2 - textWidth("AQUARIUM GYM") / 2), 13, "#2e5a8a");
    for (let x = 6; x < W - 6; x += 12) { R(im, x, 22, 5, H - 26, "#ffffff"); VL(im, x + 4, 22, H - 26, "#d8d4ca"); HL(im, x - 1, 22, 7, "#e0dcd2"); }
    for (let x = 4; x < W - 8; x += 24) if (Math.abs(x + 4 - dx) > 14) { R(im, x + 8, 26, 9, 12, "#3a8ad8"); R(im, x + 10, 30, 3, 2, "#f8d838"); }
    R(im, dx, H - 18, 16, 18, "#2a4a6a"); R(im, dx + 2, H - 16, 12, 16, "#5a9ad8"); VL(im, dx + 8, H - 16, 16, "#2a4a6a");
    HL(im, 0, H - 1, W, "#c8c4ba");
    return im;
  };
  FACADE.ferry = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    for (let y = H - 14; y < H - 2; y++) { const inset = Math.max(0, (y - (H - 8)) * 2); R(im, inset, y, W - inset * 2, 1, y < H - 9 ? "#f4f4f0" : y < H - 6 ? "#2a5ad8" : "#f4f4f0"); }
    R(im, 8, H - 26, W - 22, 12, "#f8f8f4"); HL(im, 8, H - 26, W - 22, "#ffffff"); for (let x = 12; x < W - 18; x += 8) R(im, x, H - 22, 5, 4, "#3a5a7a");
    R(im, W - 30, H - 34, 8, 8, "#e84848"); HL(im, W - 30, H - 34, 8, "#2a2a2a"); text(im, "MCC", 14, H - 16, "#2a5ad8");
    return im;
  };

  /* ======================= MCC Island ======================= */
  const MCC = { orange: "#f08a24", teal: "#28b4b4", purple: "#8a4ad8", yellow: "#f8d030", pink: "#f06aa8", lime: "#7ad83a", red: "#e83a3a", blue: "#3a6ae8" };
  A.MCC = MCC;
  addTile("x_grass", im => { R(im, 0, 0, 16, 16, "#5ac85a"); for (let i = 0; i < 16; i++) P(im, (hash(i, 8, 41) * 16) | 0, (hash(8, i, 41) * 16) | 0, i % 2 ? "#4ab84a" : "#72d872"); });
  addTile("x_plaza", im => { const C = [MCC.orange, MCC.teal, MCC.purple, MCC.yellow]; for (let k = 0; k < 4; k++) { const x = (k % 2) * 8, y = (k >> 1) * 8; R(im, x, y, 8, 8, k === 0 || k === 3 ? "#f4ecdc" : "#e8dcc8"); } R(im, 6, 6, 4, 4, C[0]); HL(im, 0, 15, 16, "#c8bca8"); VL(im, 15, 0, 16, "#c8bca8"); });
  addTile("x_plazaC", im => { R(im, 0, 0, 16, 16, "#f4ecdc"); for (let a = 0; a < 4; a++) { const C = [MCC.orange, MCC.teal, MCC.purple, MCC.yellow][a]; R(im, (a % 2) * 8 + 1, (a >> 1) * 8 + 1, 6, 6, C); } HL(im, 0, 15, 16, "#c8bca8"); });
  addTile("x_bricks", im => { R(im, 0, 0, 16, 16, "#a8a8b0"); for (let y = 0; y < 16; y += 4) { HL(im, 0, y + 3, 16, "#8a8a92"); const o = (y / 4) % 2 ? 4 : 0; for (let x = o; x < 16; x += 8) VL(im, x, y, 3, "#8a8a92"); } P(im, 3, 1, "#c0c0c8"); P(im, 11, 9, "#c0c0c8"); });
  addTile("x_palmG", (im, f) => { blit(im, A.tile("x_grass"), 0, 0); palmTop(im, f); });
  function palmTop(im, f) { VL(im, 7, 6, 10, "#a8783a"); VL(im, 8, 6, 10, "#8a5a2a"); for (let y = 8; y < 16; y += 3) HL(im, 7, y, 2, "#6a4a22"); const sw = f ? 1 : 0; [[0, 3, 7, 2], [9, 2 + sw, 7, 2], [2, 0, 6, 2], [8, -1 + sw, 6, 2], [1, 6 - sw, 5, 2], [10, 5, 5, 2]].forEach(([x, y, w, h], i) => R(im, x, y, w, h, i % 2 ? "#3a9a3a" : "#4ab84a")); P(im, 7, 5, "#8a5a2a"); P(im, 9, 5, "#8a5a2a"); }
  addTile("x_palm", (im, f) => { A.tile && blit(im, A.tile("sand"), 0, 0); VL(im, 7, 6, 10, "#a8783a"); VL(im, 8, 6, 10, "#8a5a2a"); for (let y = 8; y < 16; y += 3) HL(im, 7, y, 2, "#6a4a22"); const sw = f ? 1 : 0; [[0, 3, 7, 2], [9, 2 + sw, 7, 2], [2, 0, 6, 2], [8, -1 + sw, 6, 2], [1, 6 - sw, 5, 2], [10, 5, 5, 2]].forEach(([x, y, w, h], i) => R(im, x, y, w, h, i % 2 ? "#3a9a3a" : "#4ab84a")); P(im, 7, 5, "#8a5a2a"); P(im, 9, 5, "#8a5a2a"); });
  addTile("x_flowers", (im, f) => { R(im, 0, 0, 16, 16, "#5ac85a"); [[3, 4, MCC.pink], [11, 3, MCC.yellow], [7, 9, MCC.orange], [12, 12, MCC.purple], [2, 12, MCC.teal]].forEach(([x, y, c], i) => { R(im, x, y + ((i + f) % 2), 2, 2, c); P(im, x, y + 2, "#3a8a3a"); }); });
  const wool = c => im => { R(im, 0, 0, 16, 16, c); for (let i = 0; i < 18; i++) P(im, (hash(i, 6, 43) * 16) | 0, (hash(6, i, 43) * 16) | 0, i % 2 ? "#ffffff22" : "#00000022"); HL(im, 0, 15, 16, "#00000030"); };
  addTile("x_woolR", im => { R(im, 0, 0, 16, 16, "#d83a3a"); for (let i = 0; i < 14; i++) P(im, (hash(i, 6, 43) * 16) | 0, (hash(6, i, 43) * 16) | 0, i % 2 ? "#e85a5a" : "#b82a2a"); });
  addTile("x_woolB", im => { R(im, 0, 0, 16, 16, "#3a5ad8"); for (let i = 0; i < 14; i++) P(im, (hash(i, 7, 43) * 16) | 0, (hash(7, i, 43) * 16) | 0, i % 2 ? "#5a7ae8" : "#2a4ab8"); });
  addTile("x_woolY", im => { R(im, 0, 0, 16, 16, "#e8c830"); for (let i = 0; i < 14; i++) P(im, (hash(i, 8, 43) * 16) | 0, (hash(8, i, 43) * 16) | 0, i % 2 ? "#f8d850" : "#c8a820"); });
  addTile("x_woolG", im => { R(im, 0, 0, 16, 16, "#5ab83a"); for (let i = 0; i < 14; i++) P(im, (hash(i, 9, 43) * 16) | 0, (hash(9, i, 43) * 16) | 0, i % 2 ? "#7ad85a" : "#4a982a"); });
  void wool;
  addTile("x_arena", im => { R(im, 0, 0, 16, 16, "#d8d0c0"); for (let i = 0; i < 10; i++) P(im, (hash(i, 2, 47) * 16) | 0, (hash(2, i, 47) * 16) | 0, "#c8c0b0"); HL(im, 0, 15, 16, "#b8b0a0"); VL(im, 15, 0, 16, "#b8b0a0"); });
  addTile("x_kit", im => { blit(im, A.tile("x_arena"), 0, 0); R(im, 2, 5, 12, 9, "#6a4a2a"); HL(im, 2, 5, 12, "#8a6a3a"); R(im, 4, 2, 2, 8, "#c8ccd4"); R(im, 3, 8, 4, 1, "#6a4a2a"); R(im, 9, 3, 4, 6, "#a8783a"); VL(im, 11, 3, 6, "#e8e8e8"); });
  addTile("x_void", (im, f) => { R(im, 0, 0, 16, 16, "#8ad0f8"); for (let i = 0; i < 3; i++) R(im, ((hash(i, f, 51) * 12) | 0), ((hash(f, i, 51) * 14) | 0), 4, 1, "#bce6fc"); });
  const platTile = c => im => { R(im, 0, 0, 16, 16, c); R(im, 0, 0, 16, 2, "#ffffff80"); HL(im, 0, 0, 16, "#ffffff"); HL(im, 0, 15, 16, "#00000040"); VL(im, 15, 0, 16, "#00000030"); for (let i = 0; i < 6; i++) P(im, (hash(i, 4, 57) * 14 + 1) | 0, (hash(4, i, 57) * 12 + 2) | 0, "#ffffff40"); };
  addTile("x_plat", platTile(MCC.orange)); addTile("x_platT", platTile(MCC.teal)); addTile("x_platP", platTile(MCC.purple)); addTile("x_platY", platTile(MCC.yellow)); addTile("x_platL2", platTile(MCC.lime));
  addTile("x_platL", im => { blit(im, A.tile("x_plat"), 0, 0); R(im, 0, 11, 16, 5, "#c8b898"); HL(im, 0, 11, 16, "#ffffff"); HL(im, 0, 15, 16, "#8a7a60"); });
  addTile("x_check", (im, f) => { blit(im, A.tile("x_plat"), 0, 0); R(im, 4, 4, 8, 8, f ? "#f8f8f8" : "#7ad83a"); R(im, 5, 5, 6, 6, f ? "#7ad83a" : "#f8f8f8"); });
  addTile("x_slime", (im, f) => { R(im, 0, 0, 16, 16, "#6ac83a"); R(im, 1, 1, 14, 14, "#8ae85a"); R(im, 3, 3, 10, 10, "#7ad84a"); P(im, 3 + f, 3, "#c8f8a8"); P(im, 4 + f, 4, "#c8f8a8"); HL(im, 0, 15, 16, "#3a8a2a"); VL(im, 15, 0, 16, "#3a8a2a"); });
  addTile("x_arenaE", im => { blit(im, A.tile("x_arena"), 0, 0); for (let i = 0; i < 6; i++) P(im, (hash(i, 9, 53) * 16) | 0, (hash(9, i, 53) * 16) | 0, "#8ae85a"); });
  FACADE.mccsign = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 2, H - 8, W - 4, 8, "#a8a8b0"); HL(im, 2, H - 8, W - 4, "#c8c8d0");
    R(im, 0, 0, W, H - 8, "#2a2a34"); const C = [MCC.orange, MCC.teal, MCC.purple, MCC.yellow];
    for (let k = 0; k < 4; k++) R(im, 2 + k * Math.floor((W - 4) / 4), 2, Math.floor((W - 4) / 4), 4, C[k]);
    text(im, "MCC", Math.round(W / 2 - textWidth("MCC") / 2), 7, "#ffffff");
    text(im, "ISLAND", Math.round(W / 2 - textWidth("ISLAND") / 2), 15, MCC.yellow);
    return im;
  };
  // portal archways to the games
  FACADE.mccportal = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), c = o.color || MCC.orange, lab = o.label || "GAME";
    R(im, 0, 8, W, H - 8, "#3a3a44"); R(im, 0, 8, W, 3, "#5a5a66");
    R(im, 4, 14, W - 8, H - 14, "#1e1e28");
    for (let y = 15; y < H; y++) for (let x = 5; x < W - 5; x++) P(im, x, y, ((x * 3 + y * 5) % 9) < 3 ? c : ((x + y) % 5 === 0 ? "#ffffff" : "#2a2a36"));
    R(im, 0, 0, W, 10, c); HL(im, 0, 0, W, "#ffffff"); HL(im, 0, 9, W, "#00000040");
    text(im, lab, Math.round(W / 2 - textWidth(lab) / 2), 0, "#ffffff");
    return im;
  };
  // the Island Exchange market stall (the Mart here)
  FACADE.exchange = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 12, W, H - 12, "#c8a070"); for (let x = 0; x < W; x += 6) VL(im, x, 12, H - 12, "#a88050");
    for (let x = 0; x < W; x += 8) R(im, x, 0, 8, 12, (x / 8) % 2 ? MCC.teal : "#f8f8f0"); for (let x = 0; x < W; x += 4) R(im, x, 12, 2, 2, (x / 4) % 2 ? MCC.teal : "#f8f8f0");
    R(im, 2, 16, W - 4, 10, "#3a2a1a"); R(im, 3, 17, W - 6, 8, "#f8e8c0"); text(im, "EXCHANGE", Math.round(W / 2 - textWidth("EXCHANGE") / 2), 16, "#2a5ad8");
    for (let i = 0; i < 4; i++) R(im, 6 + i * 10, 30, 6, 6, [MCC.orange, MCC.purple, MCC.yellow, MCC.lime][i]);
    door(im, dx + 2, H - 15, 12, 15, "#6a4a2a");
    return im;
  };
  // the streamers' house: a tropical villa with a big screen showing a live stream
  FACADE.villa = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    for (let y = 0; y < 14; y++) { const inset = Math.round((14 - y) * 0.9); R(im, inset, y, W - inset * 2, 1, y % 3 === 2 ? "#b8783a" : "#d8984a"); }
    R(im, 0, 14, W, H - 14, "#f8f0e0"); HL(im, 0, 14, W, "#ffffff");
    R(im, 6, 20, 27, 14, "#1e1e28"); R(im, 7, 21, 25, 12, "#6a4ad8"); R(im, 9, 25, 2, 2, "#e83a3a"); text(im, "LIVE", 12, 22, "#ffffff");
    for (let x = W - 26; x < W - 6; x += 10) win(im, x, 22, 7, 9, { frame: "#ffffff", glass: "#3a8ad8", shine: "#8ac8f8" });
    door(im, dx + 3, H - 15, 10, 15, "#8a5a2a");
    return im;
  };
  // the MCC arena: Parkour Warrior and Battle Box (the Gym)
  FACADE.mccarena = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 10, W, H - 10, "#e8e0d0"); for (let y = 12; y < H; y += 6) HL(im, 0, y, W, "#d0c8b8");
    for (let x = 0; x < W; x += 12) { R(im, x, 0, 8, 12, [MCC.orange, MCC.teal, MCC.purple, MCC.yellow][(x / 12) % 4]); HL(im, x, 0, 8, "#ffffff"); }
    R(im, 0, 12, W, 2, "#3a3a44");
    R(im, 6, 18, W - 12, 12, "#2a2a34"); text(im, "MCC ARENA", Math.round(W / 2 - textWidth("MCC ARENA") / 2), 19, MCC.yellow);
    for (let x = 6; x < W - 6; x += 16) if (Math.abs(x + 4 - dx) > 14) { R(im, x, 34, 9, 12, "#3a3a44"); R(im, x + 1, 35, 7, 10, [MCC.red, MCC.blue, MCC.lime, MCC.yellow][Math.floor(x / 16) % 4]); }
    R(im, dx, H - 20, 16, 20, "#2a2a34"); R(im, dx + 2, H - 18, 12, 18, "#1e1e28"); for (let y = H - 17; y < H; y += 3) HL(im, dx + 3, y, 10, MCC.orange);
    return im;
  };

  /* ======================= Home 2: the hotel town ======================= */
  const H2 = { lime: "#9ad83a", green: "#2e6a3a", gray: "#8a9098", white: "#f4f4f2", teal: "#2ab4a8" };
  A.H2 = H2;
  FACADE.home2hotel = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 4, W, H - 4, H2.white); R(im, 0, 0, W, 5, "#d8d8d4"); HL(im, 0, 0, W, "#ffffff");
    const gw = Math.round(W * 0.28); R(im, 0, 4, gw, H - 4, H2.green); R(im, gw, 4, 6, H - 4, H2.lime);
    R(im, W - 30, 4, 30, H - 4, "#c8ccd0");
    for (let f = 0; 12 + f * 16 < H - 28; f++) for (let x = 6; x < W - 6; x += 14) { const c = x < gw ? "#1e3a28" : "#3a4a5a"; R(im, x, 12 + f * 16, 9, 10, x < gw ? "#4a8a5a" : "#e8e8e4"); R(im, x + 1, 13 + f * 16, 7, 8, c); R(im, x + 1, 13 + f * 16, 3, 3, "#7a9aaa"); }
    R(im, W - 31, 8, 28, 14, "#ffffff"); text(im, "home2", W - 30, 9, H2.green); HL(im, W - 31, 21, 28, H2.lime);
    R(im, dx - 10, H - 26, 36, 4, H2.lime); HL(im, dx - 10, H - 26, 36, "#c8f888"); R(im, dx - 8, H - 22, 2, 22, "#8a9098"); R(im, dx + 22, H - 22, 2, 22, "#8a9098");
    R(im, dx, H - 18, 16, 18, "#3a4a5a"); R(im, dx + 1, H - 17, 14, 17, "#a8d8f0"); VL(im, dx + 8, H - 17, 17, "#3a4a5a"); R(im, dx + 2, H - 16, 3, 10, "#e0f4ff");
    if (o.dark) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = get(im, x, y); if (g) px(im, x, y, [g[0] * 0.55 | 0, g[1] * 0.55 | 0, g[2] * 0.7 | 0, 255]); } }
    return im;
  };
  FACADE.clocktower = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w), cx = W >> 1;
    R(im, 8, 0, W - 16, 10, "#5a4a6a"); for (let y = 0; y < 10; y++) { const inset = Math.round((10 - y) * 0.9); HL(im, 8 + inset, y, W - 16 - inset * 2, y % 2 ? "#6a5a7a" : "#4a3a5a"); }
    R(im, 6, 10, W - 12, H - 10, "#c8b8a0"); for (let y = 12; y < H; y += 6) HL(im, 6, y, W - 12, "#b8a890");
    for (let j = -13; j <= 13; j++) for (let i = -13; i <= 13; i++) { const d = i * i + j * j; if (d <= 169) P(im, cx + i, 26 + j, d > 140 ? "#3a2a1a" : d > 120 ? "#c8a040" : "#fff8e0"); }
    for (let a = 0; a < 12; a++) P(im, Math.round(cx + Math.cos(a / 12 * Math.PI * 2) * 10), Math.round(26 + Math.sin(a / 12 * Math.PI * 2) * 10), "#3a2a1a");
    VL(im, cx, 18, 8, "#2a2a34"); HL(im, cx, 26, 6, "#e83a3a");
    const bolt = (x, y) => { [[0, 0], [1, 1], [2, 2], [1, 3], [2, 4], [3, 5], [2, 6], [1, 6], [2, 5]].forEach(([a, b]) => P(im, x + a, y + b, "#f8d838")); };
    bolt(10, 44); bolt(W - 14, 44);
    R(im, dx - 2, H - 30, 20, 8, "#3a2a1a"); R(im, dx - 1, H - 29, 18, 6, "#f8d838"); text(im, "GYM", dx + 1, H - 31, "#3a2a1a");
    R(im, dx + 2, H - 20, 12, 20, "#5a3a24"); R(im, dx + 3, H - 19, 10, 19, "#7a5030"); VL(im, dx + 8, H - 19, 19, "#5a3a24"); P(im, dx + 6, H - 10, "#f8d838"); P(im, dx + 10, H - 10, "#f8d838");
    if (o.dark) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = get(im, x, y); if (g) px(im, x, y, [g[0] * 0.55 | 0, g[1] * 0.55 | 0, g[2] * 0.7 | 0, 255]); } }
    return im;
  };
  addTile("p_lot", im => { R(im, 0, 0, 16, 16, "#5a5a62"); for (let i = 0; i < 10; i++) P(im, (hash(i, 7, 77) * 16) | 0, (hash(7, i, 77) * 16) | 0, i % 2 ? "#6a6a72" : "#4a4a52"); });
  addTile("p_lotL", im => { blit(im, A.tile("p_lot"), 0, 0); VL(im, 0, 0, 16, "#f4f4f0"); });
  FACADE.car = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), c = o.color || "#3a6ae8";
    R(im, 2, 4, W - 4, H - 6, c); HL(im, 2, 4, W - 4, "#ffffff60"); R(im, 8, 1, W - 16, 5, c); R(im, 9, 2, W - 18, 3, "#4a5a6a");
    HL(im, 2, 9, W - 4, "#00000040"); R(im, 4, H - 3, 5, 3, "#1a1a1a"); R(im, W - 9, H - 3, 5, 3, "#1a1a1a"); P(im, 2, 6, "#f8f8f0"); P(im, W - 3, 6, "#e84848");
    return im;
  };
  FACADE.home2sign = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 1, H - 4, W - 2, 4, "#8a9098"); R(im, 2, 0, W - 4, H - 4, H2.green); HL(im, 2, 0, W - 4, "#4a8a5a");
    R(im, 2, H - 7, W - 4, 2, H2.lime); text(im, "home2", Math.round(W / 2 - textWidth("home2") / 2), 1, "#ffffff");
    return im;
  };
  FACADE.station = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    for (let y = 0; y < 14; y++) { const inset = Math.max(0, 13 - y); R(im, inset, y, W - inset * 2, 1, y % 3 === 2 ? "#3a2a3a" : "#5a3a4a"); }
    R(im, 0, 14, W, H - 14, "#9a4a3a"); for (let y = 16; y < H; y += 4) { HL(im, 0, y, W, "#7a3a2e"); for (let x = (y % 8 ? 0 : 4); x < W; x += 8) VL(im, x, y - 3, 3, "#7a3a2e"); }
    R(im, 4, 15, W - 8, 9, "#2a2a34"); text(im, "HARPY EXPRESS", Math.round(W / 2 - textWidth("HARPY EXPRESS") / 2), 15, "#f8d870");
    const cx = W >> 1; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = i * i + j * j; if (d <= 18) P(im, cx + i, 6 + j, d > 13 ? "#3a2a1a" : "#fff8e0"); } VL(im, cx, 3, 3, "#2a2a34"); HL(im, cx, 6, 3, "#2a2a34");
    for (const wx of [8, W - 20]) { R(im, wx, 28, 12, 14, "#f8e8b8"); R(im, wx + 1, 29, 10, 12, "#5a6a8a"); R(im, wx + 1, 29, 4, 4, "#8aa0c8"); VL(im, wx + 6, 29, 12, "#f8e8b8"); }
    R(im, dx - 1, H - 22, 18, 22, "#f8e8b8"); R(im, dx + 1, H - 20, 14, 20, "#3a5a3a"); VL(im, dx + 8, H - 20, 20, "#2a3a2a"); P(im, dx + 6, H - 10, "#f8d838"); P(im, dx + 10, H - 10, "#f8d838");
    return im;
  };
  // the pool and patio
  addTile("p_deck", im => { R(im, 0, 0, 16, 16, "#e8e0d0"); HL(im, 0, 7, 16, "#d8d0c0"); HL(im, 0, 15, 16, "#d8d0c0"); VL(im, 7, 0, 8, "#d8d0c0"); VL(im, 15, 8, 8, "#d8d0c0"); });
  addTile("p_pool", (im, f) => { R(im, 0, 0, 16, 16, "#48c8e0"); for (let i = 0; i < 4; i++) HL(im, ((hash(i, f, 61) * 12) | 0), (i * 4 + f * 2) % 16, 4, "#88e0f0"); });
  addTile("p_lane", (im, f) => { R(im, 0, 0, 16, 16, "#48c8e0"); for (let i = 0; i < 3; i++) HL(im, ((hash(i, f, 63) * 12) | 0), (i * 5 + f * 2) % 16, 4, "#88e0f0"); for (let x = 0; x < 16; x += 4) R(im, x, 7, 2, 2, x % 8 ? "#f8f8f8" : "#e83a3a"); });
  addTile("p_edge", im => { R(im, 0, 0, 16, 16, "#48c8e0"); R(im, 0, 0, 16, 4, "#f4f4f0"); HL(im, 0, 4, 16, "#38a8c0"); });
  addTile("p_lounge", im => { blit(im, A.tile("p_deck"), 0, 0); R(im, 2, 3, 12, 11, "#f4f4f0"); R(im, 3, 4, 10, 4, "#9ad83a"); R(im, 3, 8, 10, 5, "#8ac82a"); HL(im, 3, 8, 10, "#b8f058"); R(im, 2, 14, 1, 2, "#8a9098"); R(im, 13, 14, 1, 2, "#8a9098"); });
  addTile("p_umbrella", im => { blit(im, A.tile("p_deck"), 0, 0); VL(im, 7, 6, 10, "#8a9098"); for (let j = 0; j < 6; j++) HL(im, 7 - j * 1.2 | 0, j + 1, (j * 2.4 | 0) + 2, j % 2 ? "#f8f8f0" : H2.teal); R(im, 3, 12, 10, 3, "#f4f4f0"); });
  addTile("p_grill", (im, f) => { blit(im, A.tile("p_deck"), 0, 0); R(im, 3, 4, 10, 7, "#3a3a40"); HL(im, 3, 4, 10, "#5a5a62"); for (let x = 4; x < 12; x += 2) VL(im, x, 6, 4, "#8a8a92"); R(im, 4, 11, 1, 4, "#3a3a40"); R(im, 11, 11, 1, 4, "#3a3a40"); if (f) { P(im, 6, 2, "#c8c8c8"); P(im, 9, 1, "#c8c8c8"); } });
  addTile("p_hedge", im => { R(im, 0, 0, 16, 16, "#3a8a3a"); for (let i = 0; i < 20; i++) P(im, (hash(i, 3, 67) * 16) | 0, (hash(3, i, 67) * 16) | 0, i % 2 ? "#4aaa48" : "#2a6a2e"); HL(im, 0, 15, 16, "#1e4a1e"); });
  addTile("p_speaker", (im, f) => { blit(im, A.tile("p_deck"), 0, 0); R(im, 3, 1, 10, 14, "#2a2a30"); for (const y of [4, 10]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j <= 5) P(im, 8 + i, y + j, f ? "#9ad83a" : "#5a5a62"); });
  // inside the hotel
  const OF = im => { R(im, 0, 0, 16, 16, "#d8d0c4"); HL(im, 0, 15, 16, "#c4bcb0"); VL(im, 15, 0, 16, "#c4bcb0"); P(im, 5, 5, "#e4dcd0"); };
  addTile("o_floor", OF);
  addTile("o_carpet", im => { R(im, 0, 0, 16, 16, "#4a5a6a"); for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) { R(im, x + 2, y + 2, 4, 4, "#5a6a7a"); P(im, x + 3, y + 3, H2.lime); } });
  addTile("o_wT", im => { wallTop(im, "#f2f2ee", "#c8ccd0", "#ffffff", "#e4e4e0"); HL(im, 0, 10, 16, H2.lime); });
  addTile("o_wB", im => { wallLow(im, "#f2f2ee", "#8a9098", "#ffffff", "#5a6068"); });
  addTile("o_lift", im => { R(im, 0, 0, 16, 16, "#f2f2ee"); R(im, 1, 1, 14, 15, "#a8b0b8"); R(im, 2, 3, 12, 13, "#c8d0d8"); VL(im, 8, 3, 13, "#8a9098"); R(im, 6, 0, 4, 2, H2.lime); P(im, 7, 0, "#ffffff"); });
  addTile("o_door", im => { wallLow(im, "#f2f2ee", "#8a9098", "#ffffff", "#5a6068"); R(im, 3, 0, 10, 12, "#8a6a4a"); HL(im, 3, 0, 10, "#a8886a"); P(im, 11, 6, "#f8d838"); R(im, 6, 2, 4, 2, "#f4f4f0"); });
  addTile("o_desk", im => { OF(im); R(im, 0, 3, 16, 4, "#f4f4f2"); R(im, 0, 7, 16, 8, H2.green); HL(im, 0, 7, 16, H2.lime); HL(im, 0, 15, 16, "#1e4a28"); });
  addTile("o_bell", im => { OF(im); R(im, 0, 3, 16, 4, "#f4f4f2"); R(im, 0, 7, 16, 8, H2.green); HL(im, 0, 7, 16, H2.lime); HL(im, 0, 15, 16, "#1e4a28"); R(im, 6, 1, 4, 3, "#f8d038"); P(im, 7, 0, "#f8d038"); R(im, 11, 0, 4, 4, "#30343c"); });
  addTile("o_sofa", im => { OF(im); R(im, 1, 3, 14, 10, "#8a9098"); R(im, 1, 3, 14, 4, "#9aa0a8"); R(im, 2, 8, 12, 4, H2.lime); HL(im, 2, 8, 12, "#c8f888"); R(im, 0, 4, 2, 9, "#7a8088"); R(im, 14, 4, 2, 9, "#7a8088"); });
  addTile("o_table", im => { OF(im); R(im, 3, 5, 10, 6, "#f4f4f2"); HL(im, 3, 5, 10, "#ffffff"); R(im, 4, 11, 1, 3, "#8a9098"); R(im, 11, 11, 1, 3, "#8a9098"); R(im, 6, 6, 3, 2, H2.lime); });
  addTile("o_plant", im => { OF(im); R(im, 5, 10, 6, 6, "#f4f4f2"); HL(im, 5, 10, 6, H2.lime); [[3, 2], [8, 1], [2, 6], [9, 5], [6, 4]].forEach(([x, y], i) => { R(im, x, y, 5, 4, i % 2 ? "#3a8a3a" : "#4e9e44"); P(im, x + 1, y + 1, "#6ab858"); }); });
  addTile("o_fridge", (im, f) => { R(im, 0, 0, 16, 16, "#3a3e44"); R(im, 1, 1, 14, 15, "#c8e4ee"); for (const y of [3, 8, 13]) { HL(im, 1, y + 2, 14, "#8a98a0"); for (let i = 0; i < 6; i++) R(im, 2 + i * 2, y - 1, 1, 3, ["#e83a3a", H2.lime, "#3a8ae8", "#f8c830"][(i + y) % 4]); } if (f) P(im, 3, 2, "#ffffff"); });
  addTile("o_mkt", im => { OF(im); R(im, 0, 0, 16, 14, "#e8e8e4"); HL(im, 0, 0, 16, H2.lime); for (const y of [2, 6, 10]) { HL(im, 0, y + 3, 16, "#a8a8a4"); for (let i = 0; i < 5; i++) R(im, 1 + i * 3, y, 2, 3, ["#e83a3a", "#f8c830", "#3a8ae8", H2.lime, "#f88a30"][(i + y) % 5]); } });
  addTile("o_coffee", (im, f) => { OF(im); R(im, 0, 3, 16, 12, "#6a5040"); HL(im, 0, 3, 16, "#8a6a50"); R(im, 2, 0, 5, 6, "#30343c"); R(im, 3, 1, 3, 2, H2.lime); R(im, 9, 1, 6, 4, "#f4f4f2"); for (let i = 0; i < 3; i++) R(im, 9 + i * 2, 1, 1, 3, ["#f8c830", "#e88a3a", "#c8ccd4"][i]); if (f) P(im, 4, 0, "#ffffff"); });
  addTile("o_washer", (im, f) => { OF(im); R(im, 1, 1, 14, 14, "#f4f6f8"); HL(im, 1, 1, 14, "#ffffff"); R(im, 1, 1, 14, 3, "#c8ccd4"); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = i * i + j * j; if (d <= 18) P(im, 8 + i, 9 + j, d > 12 ? "#3a3e44" : ((i + j + f * 2) % 4 === 0 ? "#ffffff" : "#5ac8f8")); } P(im, 12, 2, H2.lime); });
  addTile("o_tread", (im, f) => { OF(im); R(im, 3, 1, 10, 14, "#3a3e44"); R(im, 4, 4, 8, 11, "#2a2a30"); for (let y = 4 + (f ? 1 : 0); y < 15; y += 3) HL(im, 4, y, 8, "#4a4a52"); R(im, 4, 0, 8, 3, "#5a5e66"); R(im, 6, 1, 4, 1, H2.lime); });
  addTile("o_bike", im => { OF(im); for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j >= 5 && i * i + j * j <= 10) P(im, 5 + i, 11 + j, "#3a3e44"); R(im, 6, 5, 6, 2, "#5a5e66"); VL(im, 10, 5, 8, "#5a5e66"); R(im, 9, 3, 4, 2, "#2a2a30"); R(im, 4, 4, 4, 2, H2.lime); });
  addTile("o_window", im => { R(im, 0, 0, 16, 16, "#f2f2ee"); R(im, 1, 2, 14, 12, "#8a9098"); R(im, 2, 3, 12, 10, "#a8d8f0"); R(im, 2, 3, 5, 4, "#d8f0ff"); VL(im, 8, 3, 10, "#8a9098"); });
  addTile("o_sign", im => { wallTop(im, "#f2f2ee", "#c8ccd0", "#ffffff", "#e4e4e0"); R(im, 1, 4, 14, 10, H2.green); text(im, "h2", 4, 4, "#ffffff"); HL(im, 1, 13, 14, H2.lime); });
  addTile("o_mat", im => { OF(im); R(im, 2, 4, 12, 9, H2.green); R(im, 3, 5, 10, 7, H2.lime); });
  // the roof, where Team Terrible set up their power machine
  addTile("r_roof", im => { R(im, 0, 0, 16, 16, "#7a7a7a"); for (let i = 0; i < 24; i++) P(im, (hash(i, 6, 71) * 16) | 0, (hash(6, i, 71) * 16) | 0, i % 2 ? "#8a8a8a" : "#6a6a6a"); });
  addTile("r_edge", im => { R(im, 0, 0, 16, 16, "#8ab8e8"); R(im, 0, 10, 16, 6, "#a8a8a8"); HL(im, 0, 10, 16, "#c8c8c8"); HL(im, 0, 15, 16, "#6a6a6a"); });
  addTile("r_ac", (im, f) => { blit(im, A.tile("r_roof"), 0, 0); R(im, 1, 2, 14, 13, "#c8ccd0"); HL(im, 1, 2, 14, "#e8ecf0"); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (i * i + j * j <= 16) P(im, 8 + i, 8 + j, "#5a5e66"); const a = f ? 1 : 0; HL(im, 5, 8 - a, 7, "#8a8e96"); VL(im, 8 + a, 5, 7, "#8a8e96"); });
  addTile("r_battery", (im, f) => { blit(im, A.tile("r_roof"), 0, 0); R(im, 2, 1, 12, 14, "#3a2a4a"); R(im, 5, 0, 6, 2, "#5a4a6a"); R(im, 4, 3, 8, 10, "#1e1428"); const lvl = f ? 8 : 6; R(im, 5, 13 - lvl, 6, lvl - 1, "#9ad83a"); P(im, 1, 4 + f * 3, "#f8d838"); P(im, 14, 9 - f * 3, "#f8d838"); });
  addTile("r_cable", (im, f) => { blit(im, A.tile("r_roof"), 0, 0); R(im, 0, 7, 16, 2, "#2a2a30"); if (f) P(im, 8, 7, "#f8d838"); });
  // the clock tower gym inside: gears, clocks and electric barriers
  addTile("t_floor", im => { R(im, 0, 0, 16, 16, "#5a4a6a"); HL(im, 0, 15, 16, "#4a3a5a"); VL(im, 15, 0, 16, "#4a3a5a"); for (let i = 0; i < 6; i++) P(im, (hash(i, 2, 73) * 16) | 0, (hash(2, i, 73) * 16) | 0, "#6a5a7a"); });
  addTile("t_wT", im => { R(im, 0, 0, 16, 16, "#c8b8a0"); for (let y = 2; y < 16; y += 5) HL(im, 0, y, 16, "#b8a890"); HL(im, 0, 0, 16, "#3a2a1a"); });
  addTile("t_wB", im => { R(im, 0, 0, 16, 16, "#c8b8a0"); for (let y = 2; y < 12; y += 5) HL(im, 0, y, 16, "#b8a890"); R(im, 0, 12, 16, 4, "#5a3a24"); });
  addTile("t_clock", im => { R(im, 0, 0, 16, 16, "#c8b8a0"); for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = i * i + j * j; if (d <= 36) P(im, 8 + i, 8 + j, d > 28 ? "#3a2a1a" : "#fff8e0"); } VL(im, 8, 4, 4, "#2a2a34"); HL(im, 8, 8, 3, "#e83a3a"); });
  addTile("t_gear", (im, f) => { R(im, 0, 0, 16, 16, "#c8b8a0"); for (let a = 0; a < 8; a++) { const ang = a / 8 * Math.PI * 2 + (f ? 0.2 : 0); R(im, Math.round(8 + Math.cos(ang) * 6) - 1, Math.round(8 + Math.sin(ang) * 6) - 1, 3, 3, "#a88040"); } for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = i * i + j * j; if (d <= 18) P(im, 8 + i, 8 + j, d < 4 ? "#5a3a24" : "#c89a50"); } });
  addTile("t_switch", (im, f) => { blit(im, A.tile("t_floor"), 0, 0); R(im, 3, 3, 10, 10, "#2a2a34"); R(im, 4, 4, 8, 8, f ? "#f8d838" : "#c8a030"); P(im, 7, 6, "#2a2a34"); P(im, 8, 7, "#2a2a34"); P(im, 7, 8, "#2a2a34"); P(im, 8, 9, "#2a2a34"); });
  addTile("t_zap", (im, f) => { blit(im, A.tile("t_floor"), 0, 0); R(im, 0, 0, 2, 16, "#8a8a9a"); R(im, 14, 0, 2, 16, "#8a8a9a"); for (let y = 0; y < 16; y++) P(im, 2 + Math.round(5.5 + Math.sin(y * 1.3 + f * 2) * 4.5), y, y % 3 ? "#f8f070" : "#ffffff"); for (let y = 0; y < 16; y += 2) P(im, 2 + Math.round(5.5 + Math.cos(y * 0.9 + f) * 4.5), y, "#9ad8f8"); });
  addTile("t_off", im => { blit(im, A.tile("t_floor"), 0, 0); R(im, 0, 0, 2, 16, "#8a8a9a"); R(im, 14, 0, 2, 16, "#8a8a9a"); });
  addTile("t_mat", im => { blit(im, A.tile("t_floor"), 0, 0); R(im, 2, 4, 12, 9, "#f8d838"); R(im, 3, 5, 10, 7, "#3a2a1a"); P(im, 7, 7, "#f8d838"); P(im, 8, 8, "#f8d838"); });

  /* ======================= Chapter 5: the Harpy Express and Harpy Hollow ======================= */
  const HX = { wood: "#6a3e22", woodD: "#4a2814", woodL: "#8a5a34", brass: "#c8a040", brassL: "#f0d070", red: "#8a2e2e", redD: "#6a1e22", redL: "#a84040", night: "#1e2a48", cream: "#f4ecd8" };
  A.HX = HX;
  const hxFloor = im => { R(im, 0, 0, 16, 16, HX.red); HL(im, 0, 0, 16, HX.redD); for (const [x, y] of [[3, 4], [11, 12]]) { P(im, x, y - 1, HX.brass); P(im, x - 1, y, HX.brass); P(im, x + 1, y, HX.brass); P(im, x, y + 1, HX.brass); P(im, x, y, HX.redL); } };
  addTile("hx_floor", hxFloor);
  addTile("hx_wT", im => { R(im, 0, 0, 16, 16, HX.wood); for (let x = 0; x < 16; x += 8) VL(im, x, 0, 13, HX.woodD); HL(im, 0, 2, 16, HX.woodL); R(im, 0, 13, 16, 2, HX.brass); HL(im, 0, 13, 16, HX.brassL); HL(im, 0, 15, 16, HX.woodD); });
  addTile("hx_win", (im, f) => { R(im, 0, 0, 16, 16, HX.wood); R(im, 2, 1, 12, 11, HX.brass); R(im, 3, 2, 10, 9, HX.night); R(im, 3, 9, 10, 2, "#c8d4e8"); HL(im, 3, 8, 10, "#e8f0f8");
    for (let i = 0; i < 5; i++) { const x = 3 + ((i * 7 + 3) % 10), y = 2 + ((i * 5 + f * 3) % 7); P(im, x, y, "#ffffff"); }
    R(im, 0, 13, 16, 2, HX.brass); HL(im, 0, 13, 16, HX.brassL); HL(im, 0, 15, 16, HX.woodD); });
  addTile("hx_lamp", (im, f) => { R(im, 0, 0, 16, 16, HX.wood); for (let x = 0; x < 16; x += 8) VL(im, x, 0, 13, HX.woodD); R(im, 6, 3, 4, 6, f ? "#f8e8a0" : "#f8d870"); R(im, 7, 2, 2, 1, HX.brass); R(im, 6, 9, 4, 1, HX.brass); if (f) { P(im, 5, 5, "#f8e8a0"); P(im, 10, 5, "#f8e8a0"); } R(im, 0, 13, 16, 2, HX.brass); HL(im, 0, 13, 16, HX.brassL); HL(im, 0, 15, 16, HX.woodD); });
  addTile("hx_wB", im => { R(im, 0, 0, 16, 16, HX.woodL); R(im, 2, 2, 12, 10, HX.wood); HL(im, 2, 2, 12, HX.woodD); VL(im, 2, 2, 10, HX.woodD); HL(im, 0, 14, 16, HX.woodD); HL(im, 0, 15, 16, "#2a1608"); });
  addTile("hx_door", im => { R(im, 0, 0, 16, 16, HX.woodL); R(im, 3, 0, 10, 15, HX.woodD); R(im, 4, 1, 8, 14, HX.wood); R(im, 5, 3, 6, 3, HX.brass); P(im, 11, 9, HX.brassL); HL(im, 0, 15, 16, "#2a1608"); });
  addTile("hx_gang", im => { R(im, 0, 0, 16, 16, "#3a3a44"); for (let y = 1; y < 16; y += 3) HL(im, 1, y, 14, "#5a5a66"); R(im, 0, 0, 2, 16, "#2a2a30"); R(im, 14, 0, 2, 16, "#2a2a30"); });
  addTile("hx_seat", im => { hxFloor(im); R(im, 1, 1, 14, 6, HX.redD); R(im, 2, 1, 12, 5, "#b83a3a"); HL(im, 2, 1, 12, "#d85a5a"); R(im, 1, 7, 14, 7, "#b83a3a"); R(im, 2, 8, 12, 5, "#c84a4a"); HL(im, 1, 14, 14, HX.redD); R(im, 1, 1, 1, 13, HX.woodD); R(im, 14, 1, 1, 13, HX.woodD); });
  addTile("hx_seatB", im => { hxFloor(im); R(im, 1, 2, 14, 7, "#b83a3a"); R(im, 2, 3, 12, 5, "#c84a4a"); R(im, 1, 9, 14, 6, HX.redD); R(im, 2, 9, 12, 5, "#b83a3a"); HL(im, 1, 1, 14, HX.redD); R(im, 1, 2, 1, 13, HX.woodD); R(im, 14, 2, 1, 13, HX.woodD); });
  addTile("hx_table", (im, f) => { hxFloor(im); R(im, 2, 3, 12, 10, HX.cream); HL(im, 2, 3, 12, "#ffffff"); HL(im, 2, 12, 12, "#d8ccb0"); R(im, 7, 4, 2, 5, HX.brass); R(im, 6, 2, 4, 3, f ? "#f8e8a0" : "#f8d870"); R(im, 3, 9, 3, 2, "#ffffff"); P(im, 4, 9, "#8a5a34"); R(im, 10, 8, 3, 3, "#c8ccd4"); });
  addTile("hx_plate", im => { hxFloor(im); R(im, 2, 3, 12, 10, HX.cream); HL(im, 2, 3, 12, "#ffffff"); R(im, 4, 7, 8, 4, "#5a8ad8"); R(im, 5, 7, 6, 3, "#ffffff"); R(im, 6, 4, 4, 4, "#f4f8ff"); HL(im, 6, 4, 4, "#ffffff"); P(im, 7, 5, "#3a6ab8"); P(im, 9, 5, "#3a6ab8"); });
  addTile("hx_bar", im => { hxFloor(im); R(im, 0, 3, 16, 12, HX.wood); R(im, 0, 3, 16, 3, HX.woodL); HL(im, 0, 3, 16, HX.brassL); HL(im, 0, 14, 16, HX.woodD); for (let x = 2; x < 16; x += 5) R(im, x, 8, 2, 4, HX.woodD); });
  addTile("hx_stove", (im, f) => { R(im, 0, 0, 16, 16, "#3a3a44"); R(im, 1, 4, 14, 11, "#5a5a66"); R(im, 2, 5, 12, 3, "#2a2a30"); R(im, 4, 9, 8, 5, "#2a2a30"); R(im, 5, 10, 6, 3, f ? "#f87830" : "#c84a2a"); R(im, 4, 0, 8, 4, "#8a8e98"); HL(im, 4, 0, 8, "#c8ccd4"); if (f) { P(im, 6, 0, "#e8e8f0"); P(im, 9, 0, "#e8e8f0"); } });
  addTile("hx_bunkT", im => { R(im, 0, 0, 16, 16, HX.woodD); R(im, 1, 1, 14, 15, HX.wood); R(im, 2, 2, 12, 5, "#f4f4f0"); R(im, 2, 7, 12, 9, "#a83a3a"); HL(im, 2, 7, 12, "#c85a5a"); });
  addTile("hx_bunkB", im => { R(im, 0, 0, 16, 16, HX.woodD); R(im, 1, 0, 14, 15, HX.wood); R(im, 2, 0, 12, 13, "#a83a3a"); HL(im, 2, 12, 12, "#7a2a2a"); HL(im, 0, 15, 16, "#2a1608"); });
  addTile("hx_crate", im => { hxFloor(im); R(im, 1, 2, 14, 13, "#a87848"); R(im, 1, 2, 14, 1, "#c89a68"); R(im, 1, 14, 14, 1, "#6a4426"); for (let i = 0; i < 12; i++) P(im, 2 + i, 3 + i, "#7a5430"); R(im, 1, 2, 1, 13, "#6a4426"); R(im, 14, 2, 1, 13, "#6a4426"); });
  addTile("hx_bags", im => { hxFloor(im); R(im, 2, 6, 12, 8, "#5a3a2a"); HL(im, 2, 6, 12, "#7a5a3a"); R(im, 6, 4, 4, 2, "#3a2a1a"); R(im, 3, 2, 8, 5, "#3a5a8a"); HL(im, 3, 2, 8, "#5a7aaa"); R(im, 6, 1, 3, 1, "#2a3a5a"); R(im, 2, 9, 12, 1, HX.brass); });
  addTile("hx_sack", im => { hxFloor(im); R(im, 3, 4, 10, 10, "#c8b088"); R(im, 4, 3, 8, 2, "#c8b088"); HL(im, 3, 4, 10, "#e0c8a0"); R(im, 6, 1, 4, 3, "#8a7050"); P(im, 7, 8, "#8a3a2a"); P(im, 8, 8, "#8a3a2a"); P(im, 7, 9, "#8a3a2a"); P(im, 8, 9, "#8a3a2a"); });
  addTile("hx_cold", (im, f) => { hxFloor(im); for (let i = 0; i < 6; i++) { const x = 2 + ((i * 5 + f) % 12), y = 3 + ((i * 7) % 10); P(im, x, y, "#c8ecf8"); } R(im, 5, 6, 6, 4, "#a8d8f0"); HL(im, 5, 6, 6, "#e8f8ff"); });
  // the train outside: carriages with gold trim and lit windows; o.engine puts the locomotive on the left
  FACADE.train = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w), body = o.color || "#2e5a3a", trim = "#c8a040";
    const ex = o.engine ? 64 : 0;
    // the carriages
    R(im, ex, 4, W - ex, H - 14, body); HL(im, ex, 4, W - ex, "#4a7a5a"); R(im, ex, 2, W - ex, 3, "#3a3a44"); HL(im, ex, 2, W - ex, "#5a5a66");
    HL(im, ex, H - 18, W - ex, trim); HL(im, ex, 9, W - ex, trim);
    for (let x = ex + 6; x < W - 10; x += 14) { if (Math.abs(x - dx) < 14) continue; R(im, x, 12, 9, 9, "#2a2a30"); R(im, x + 1, 13, 7, 7, o.dark ? "#3a4a6a" : "#f8e8a0"); P(im, x + 2, 14, "#ffffff"); }
    for (let x = ex; x < W; x += 48) if (x > ex) R(im, x - 1, 4, 2, H - 14, "#1e3a26");
    R(im, dx + 2, 10, 12, H - 20, "#1e3a26"); R(im, dx + 3, 11, 10, H - 21, "#3a6a4a"); R(im, dx + 5, 13, 6, 5, "#f8e8a0"); P(im, dx + 11, 20, trim);
    // wheels
    R(im, 0, H - 10, W, 2, "#2a2a30");
    for (let x = 8; x < W - 4; x += 20) { for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = i * i + j * j; if (d <= 18) P(im, x + i, H - 5 + j, d > 11 ? "#1a1a20" : d < 3 ? "#8a8e98" : "#4a4a54"); } }
    if (o.engine) {
      R(im, 6, 8, 52, H - 18, "#2a2a30"); HL(im, 6, 8, 52, "#4a4a54"); for (let x = 14; x < 56; x += 10) VL(im, x, 8, H - 18, "#1e1e24");
      R(im, 40, 2, 22, H - 12, "#3a2a2a"); R(im, 42, 4, 8, 8, "#f8e8a0"); HL(im, 40, 2, 22, "#5a3a3a");
      R(im, 12, 0, 8, 9, "#1e1e24"); R(im, 11, 0, 10, 2, trim);
      R(im, 0, H - 16, 8, 6, "#c83a3a"); for (let i = 0; i < 6; i++) HL(im, i, H - 16 + i, 8 - i, "#c83a3a");
      R(im, 2, 10, 5, 5, "#f8f070"); P(im, 3, 11, "#ffffff");
      if (o.smoke !== false) { R(im, 14, -6 + 6, 4, 0, "#ffffff"); }
    }
    if (o.snow) snowcap(im);
    return im;
  };
  // snow on top of anything: the top 2-3 pixels of every column turn white, with a little blue shade under them
  function snowcap(im) {
    const W = im.w, H = im.h;
    for (let x = 0; x < W; x++) { let y = 0; while (y < H && !(get(im, x, y) || [0, 0, 0, 0])[3]) y++; if (y >= H) continue; const t = 2 + (hash(x, 3, 91) > 0.6 ? 1 : 0);
      for (let k = 0; k < t; k++) P(im, x, y + k, k === 0 ? "#ffffff" : "#eef4fc"); P(im, x, y + t, "#b8c8e0"); }
  }
  A.snowcap = snowcap;
  // the log cabin houses of Harpy Hollow
  FACADE.cabin = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w), roofH = Math.round(H * 0.45);
    for (let y = roofH; y < H; y++) { R(im, 2, y, W - 4, 1, (y - roofH) % 4 < 3 ? "#8a5a34" : "#5a3a1e"); }
    for (let y = roofH; y < H; y += 4) { P(im, 2, y + 1, "#c89a68"); P(im, W - 3, y + 1, "#c89a68"); }
    for (let y = 0; y < roofH; y++) { const inset = Math.max(0, Math.round((roofH - y) * 0.9) - 4); R(im, inset, y, W - inset * 2, 1, y % 3 === 0 ? "#5a2a2a" : "#7a3a32"); }
    snowcap(im);
    R(im, W - 14, 0, 6, roofH - 2, "#6a6a72"); HL(im, W - 15, 0, 8, "#8a8a92"); if (!o.cold) { P(im, W - 12, -1 + 1, "#e8e8f0"); }
    for (const wx of [6, W - 18]) { if (Math.abs(wx - dx) < 18) continue; R(im, wx, roofH + 6, 12, 10, "#3a2414"); R(im, wx + 1, roofH + 7, 10, 8, o.dark ? "#3a4a6a" : "#f8d870"); VL(im, wx + 6, roofH + 7, 8, "#3a2414"); HL(im, wx + 1, roofH + 11, 10, "#3a2414"); R(im, wx - 1, roofH + 16, 14, 2, "#ffffff"); }
    R(im, dx + 1, H - 20, 14, 20, "#3a2414"); R(im, dx + 2, H - 19, 12, 19, "#7a4a2a"); P(im, dx + 11, H - 10, "#f0d070"); R(im, dx + 4, H - 16, 8, 4, "#f8d870");
    if (o.sign) { R(im, dx - 6, roofH + 1, 28, 9, "#f4ecd8"); R(im, dx - 6, roofH + 1, 28, 1, "#3a2414"); text(im, o.sign, dx + 8 - Math.round(textWidth(o.sign) / 2), roofH + 1, "#3a2414"); }
    return im;
  };
  // the AFK Lodge: Allan's gym, where everyone's always AFK
  FACADE.afklodge = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w), roofH = Math.round(H * 0.4);
    for (let y = roofH; y < H; y++) R(im, 2, y, W - 4, 1, (y - roofH) % 4 < 3 ? "#5a4a6a" : "#3a2e48");
    for (let y = 0; y < roofH; y++) { const inset = Math.max(0, Math.round((roofH - y) * 1.0) - 6); R(im, inset, y, W - inset * 2, 1, y % 3 === 0 ? "#2a2240" : "#3a2e58"); }
    snowcap(im);
    for (const wx of [8, W - 22]) { R(im, wx, roofH + 8, 14, 12, "#1e1828"); R(im, wx + 1, roofH + 9, 12, 10, "#2a3048"); text(im, "z", wx + 4, roofH + 9, "#8a7ac8"); }
    R(im, dx - 10, roofH - 1, 36, 11, "#1e1828"); R(im, dx - 9, roofH, 34, 9, "#2a2240"); text(im, "AFK", dx + 8 - Math.round(textWidth("AFK") / 2), roofH - 1, o.lit ? "#c8f0ff" : "#6a5a8a");
    R(im, dx + 1, H - 20, 14, 20, "#1e1828"); R(im, dx + 2, H - 19, 12, 19, "#4a3a5a"); P(im, dx + 11, H - 10, "#c8a040");
    return im;
  };
  FACADE.lodge = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w), roofH = Math.round(H * 0.42), c = o.roofC || "#3a6a8a";
    for (let y = roofH; y < H; y++) R(im, 2, y, W - 4, 1, (y - roofH) % 4 < 3 ? "#a87848" : "#7a5430");
    for (let y = 0; y < roofH; y++) { const inset = Math.max(0, Math.round((roofH - y) * 0.8) - 3); R(im, inset, y, W - inset * 2, 1, y % 3 === 0 ? A.ramp(c)[2].slice ? c : c : c); }
    snowcap(im);
    if (o.sign) { const tw = Math.min(W - 8, Math.max(36, textWidth(o.sign) + 10)), sx = (W >> 1) - (tw >> 1); R(im, sx, roofH + 1, tw, 10, o.signC || "#f4ecd8"); HL(im, sx, roofH + 10, tw, "#3a2414"); text(im, o.sign, (W >> 1) - Math.round(textWidth(o.sign) / 2), roofH + 1, o.signT || "#3a2414"); }
    for (const wx of [5, W - 19]) { if (Math.abs(wx - dx) < 16) continue; R(im, wx, roofH + 14, 14, 10, "#3a2414"); R(im, wx + 1, roofH + 15, 12, 8, "#f8d870"); VL(im, wx + 7, roofH + 15, 8, "#3a2414"); }
    R(im, dx, H - 20, 16, 20, "#3a2414"); R(im, dx + 1, H - 19, 14, 19, o.doorC || "#5a8aaa"); R(im, dx + 3, H - 17, 10, 7, "#c8ecf8"); P(im, dx + 12, H - 9, "#f0d070");
    return im;
  };
  // Harpy Hollow outdoors
  addTile("w_tree", im => { blit(im, A.tile("snow"), 0, 0);
    const rows = ["......kk........", ".....kGGk.......", "....kGWGGk......", "....kWWGGk......", "...kGGGWGGk.....", "...kWWGGGWk.....", "..kGGGGWGGGk....", "..kWWWGGGWWk....", ".kGGGGGGWGGGk...", ".kWWWGGGGWWWk...", "kGGGGGGGGGWGGk..", "kkkkkkkkkkkkkk..", "......kbk.......", "......kbk.......", ".....kkkkk......", "................"];
    rows.forEach((r, y) => { for (let x = 0; x < 16; x++) { const ch = r[x]; if (ch === ".") continue; P(im, x + 1, y, { k: "#1e3a2a", G: "#2e6a44", W: "#ffffff", b: "#6a4426" }[ch]); } });
    for (let y = 2; y < 11; y++) for (let x = 1; x < 16; x++) { const g = get(im, x, y); if (g && g[0] === 0x2e && x > 9) P(im, x, y, "#245a38"); } });
  addTile("w_path", im => { R(im, 0, 0, 16, 16, "#dfe6f0"); for (const [x, y] of [[3, 3], [10, 6], [5, 11], [12, 13]]) { R(im, x, y, 2, 3, "#c8d2e0"); } HL(im, 0, 0, 16, "#e8eef6"); });
  addTile("w_track", im => { R(im, 0, 0, 16, 16, "#9a9aa0"); for (let i = 0; i < 12; i++) P(im, (hash(i, 9, 93) * 16) | 0, (hash(9, i, 93) * 16) | 0, i % 2 ? "#b8b8be" : "#7a7a82"); for (const x of [1, 9]) R(im, x, 1, 5, 14, "#7a5430"); HL(im, 0, 4, 16, "#c8ccd4"); HL(im, 0, 5, 16, "#6a6e78"); HL(im, 0, 11, 16, "#c8ccd4"); HL(im, 0, 12, 16, "#6a6e78"); for (let x = 0; x < 16; x += 3) P(im, x, 0, "#ffffff"); });
  addTile("w_plat", im => { R(im, 0, 0, 16, 16, "#b8b0a8"); HL(im, 0, 7, 16, "#a8a098"); VL(im, 7, 0, 7, "#a8a098"); VL(im, 15, 8, 8, "#a8a098"); R(im, 0, 0, 16, 2, "#f8d030"); HL(im, 0, 2, 16, "#8a8278"); P(im, 3, 10, "#ffffff"); P(im, 11, 4, "#ffffff"); });
  addTile("w_lamp", (im, f) => { blit(im, A.tile("w_path"), 0, 0); VL(im, 7, 4, 11, "#2a2a30"); VL(im, 8, 4, 11, "#3a3a44"); R(im, 5, 14, 6, 2, "#2a2a30"); R(im, 5, 0, 6, 5, "#2a2a30"); R(im, 6, 1, 4, 3, f ? "#f8e8a0" : "#f8d870"); if (f) { P(im, 4, 2, "#f8e8a0"); P(im, 11, 2, "#f8e8a0"); } });
  addTile("w_snowman", im => { blit(im, A.tile("snow"), 0, 0); const c = (cx, cy, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = i * i + j * j; if (d <= r * r + 1) P(im, cx + i, cy + j, d > (r - 1) * (r - 1) + 1 ? "#8a98b0" : i + j > 1 ? "#d8e4f4" : "#ffffff"); } }; c(8, 11, 4); c(8, 5, 3); P(im, 7, 4, "#1a1a20"); P(im, 9, 4, "#1a1a20"); P(im, 8, 6, "#f88a30"); R(im, 5, 1, 6, 2, "#3a3a44"); R(im, 6, 0, 4, 1, "#3a3a44"); R(im, 5, 8, 6, 1, "#c83a3a"); });
  addTile("w_logs", im => { blit(im, A.tile("snow"), 0, 0); for (const [x, y] of [[1, 9], [6, 9], [11, 9], [3, 5], [8, 5]]) { R(im, x, y, 5, 5, "#8a5a34"); R(im, x + 1, y + 1, 3, 3, "#c89a68"); P(im, x + 2, y + 2, "#8a5a34"); } HL(im, 3, 4, 10, "#ffffff"); });
  addTile("w_fence", im => { blit(im, A.tile("snow"), 0, 0); R(im, 0, 7, 16, 2, "#8a5a34"); R(im, 0, 11, 16, 2, "#8a5a34"); for (const x of [2, 12]) { R(im, x, 4, 3, 11, "#7a4a2a"); HL(im, x, 4, 3, "#ffffff"); } HL(im, 0, 7, 16, "#ffffff"); });
  addTile("w_sign", im => { blit(im, A.tile("snow"), 0, 0); R(im, 2, 3, 12, 8, "#3a2414"); R(im, 3, 4, 10, 6, "#a87848"); HL(im, 2, 3, 12, "#ffffff"); R(im, 7, 11, 2, 4, "#5a3a1e"); });
  // inside the AFK Lodge (gym 5): dark log walls, desks with computers left on, couches
  addTile("k_floor", im => { R(im, 0, 0, 16, 16, "#4a3a30"); for (let y = 3; y < 16; y += 4) HL(im, 0, y, 16, "#3a2c24"); VL(im, (hash(1, 2, 95) * 16) | 0, 0, 3, "#3a2c24"); VL(im, 6, 4, 3, "#3a2c24"); VL(im, 11, 8, 3, "#3a2c24"); });
  addTile("k_wT", im => { R(im, 0, 0, 16, 16, "#5a4a3a"); for (let y = 0; y < 16; y += 4) { HL(im, 0, y, 16, "#3a2c24"); HL(im, 0, y + 1, 16, "#6a5a48"); } });
  addTile("k_wB", im => { R(im, 0, 0, 16, 16, "#5a4a3a"); for (let y = 0; y < 12; y += 4) { HL(im, 0, y, 16, "#3a2c24"); HL(im, 0, y + 1, 16, "#6a5a48"); } R(im, 0, 12, 16, 4, "#2a2018"); });
  addTile("k_desk", (im, f) => { R(im, 0, 0, 16, 16, "#4a3a30"); R(im, 0, 8, 16, 8, "#6a4a30"); HL(im, 0, 8, 16, "#8a6a48"); R(im, 3, 1, 10, 7, "#1e1e24"); R(im, 4, 2, 8, 5, f ? "#3a5a8a" : "#2a4a7a"); text(im, "z", 6, 0, f ? "#c8f0ff" : "#8ab8d8"); R(im, 7, 8, 2, 1, "#1e1e24"); R(im, 4, 10, 8, 2, "#2a2a30"); });
  addTile("k_couch", im => { R(im, 0, 0, 16, 16, "#4a3a30"); R(im, 1, 3, 14, 11, "#6a3a5a"); R(im, 1, 3, 14, 4, "#5a2e4a"); R(im, 2, 8, 12, 5, "#8a4a72"); HL(im, 2, 8, 12, "#a86a90"); R(im, 0, 4, 2, 9, "#4a2a40"); R(im, 14, 4, 2, 9, "#4a2a40"); });
  addTile("k_rug", im => { R(im, 0, 0, 16, 16, "#3a2a48"); R(im, 1, 1, 14, 14, "#4a3a5a"); for (let i = 0; i < 4; i++) R(im, 3 + i * 3, 7, 2, 2, "#8a7ac8"); });
  addTile("k_zzz", (im, f) => { R(im, 0, 0, 16, 16, "#5a4a3a"); for (let y = 0; y < 16; y += 4) HL(im, 0, y, 16, "#3a2c24"); R(im, 2, 3, 12, 9, "#1e1828"); text(im, "Zz", 3, 3 - f, "#8a7ac8"); });

  /* ======================= animals and other non-people ======================= */
  // 16x20 pictures, facing down/up/left (right = flipped)
  const CRE = {
    cat: { pal: { k: K, O: "#e8943a", o: "#c06a1e", W: "#f8f0e0", p: "#f0a0a8", e: "#3a8a3a" }, down: ["................", "................", "................", "................", "................", "................", "................", "...k........k...", "..kOk......kOk..", "..kOOkkkkkkOOk..", "..kOOOOOOOOOOk..", "..kOeOOOOOOeOk..", "..kOOOOpOOOOOk..", "...kOWWWWWWOk...", "...kkOOOOOOkk...", "..kOOOOWWOOOOk..", "..kOoOWWWWOoOk..", "..kOOkWWWWkOOk..", "...kkk.kk.kkk.kk", "..............kk"], side: ["................", "................", "................", "................", "................", "................", "................", "........k.k.....", ".......kOkOk....", "......kOOOOOk...", "......kOOOeOk...", "......kOOOOpk...", ".......kOWWk....", "..kk..kOOOOk....", ".kOk.kOOOOOOk...", ".kOkkOoOOOOOk...", "..kOOOoOOOOOk...", "...kOOOkOOkOk...", "....kkk.kk.kk...", "................"] },
    pigeon: { pal: { k: K, G: "#8a92a2", g: "#6a7282", N: "#5a8a7a", W: "#d8dce4", O: "#e8943a", e: "#e84848" }, down: ["................", "................", "................", "................", "................", "................", "................", "................", "................", "......kkkk......", ".....kGGGGk.....", ".....kGeGeGk....", "......kOOk......", ".....kNNNNk.....", "....kGGGGGGk....", "....kGgGGgGk....", "....kGGGGGGk....", ".....kkkkkk.....", "......O..O......", "................"], side: ["................", "................", "................", "................", "................", "................", "................", "................", "................", "........kkk.....", ".......kGGGk....", ".......kGGeGkk..", "........kGGkOO..", "....kkkkNNNk....", "...kGGGGGGGk....", "..kgGGgGGGGk....", "...kkGGGGGk.....", ".....kkkkk......", "......O.O.......", "................"] },
    dog: { pal: { k: K, D: "#e8d8b8", d: "#c8b090", B: "#8a6038", G: "#1e1e24", W: "#ffffff", p: "#e86a7a" }, down: ["................", "................", "................", "................", "................", "................", "....kk....kk....", "...kBBk..kBBk...", "...kBDkkkkDBk...", "....kDDDDDDk....", "...kGGGkkGGGk...", "...kGWGDDGWGk...", "....kDDkkDDk....", ".....kDppDk.....", "....kkDDDDkk....", "...kDDDDDDDDk...", "...kDdDDDDdDk...", "...kDDkDDkDDk...", "....kk.kk.kk....", "................"], side: ["................", "................", "................", "................", "................", "................", ".......kk.......", "......kBBk......", ".....kBDDDDk....", ".....kDDDGGGk...", ".....kDDGWGDDk..", "......kDDDDDk...", "..kk...kDDpk....", ".kDk..kDDDDk....", ".kDkkkDDDDDDk...", "..kDDDDDDDDDk...", "...kDdDDDDdDk...", "...kDDkDDkDDk...", "....kk.kk.kk....", "................"] },
    bellhop: { pal: { k: K, R: "#c83a3a", r: "#8a2a2a", Y: "#f8d038", B: "#f4ecdc", b: "#d8ccb8", O: "#f88a30", W: "#ffffff" }, down: ["................", "................", "................", "................", "................", "......kkkk......", ".....kRRRRk.....", ".....kYYYYk.....", "....kkkkkkkk....", "....kBBBBBBk....", "...kBWkBBkWBk...", "...kBBBOOBBBk...", "....kbBOOBbk....", "....kRRRRRRk....", "...kRRYRRYRRk...", "...kRRRRRRRRk...", "....kRRYYRRk....", ".....kkkkkk.....", "......O..O......", "................"], side: ["................", "................", "................", "................", "................", ".......kkkk.....", "......kRRRRk....", "......kYYYYk....", ".....kkkkkkkk...", ".....kBBBBBk....", ".....kBBBWkBk...", ".....kBBBBBkOO..", "......kbBBBkO...", ".....kRRRRRk....", "....kRRRYRRk....", "....kRRRRRRk....", ".....kRRYRRk....", "......kkkkk.....", ".......O.O......", "................"] },
    ghost: { pal: { k: K, A: "#5a4a7a", a: "#3a2e58", H: "#2a2232", P: "#e85a8a", E: "#f8f070", C: "#c8a060" }, down: ["................", "................", "................", "......kkkk......", ".....kHHHHk.....", "...kkkPPPPkkk...", "..kHHHHHHHHHHk..", "...kkAAAAAAkk...", "...kAAAAAAAAk...", "..kAEkAAAAkEAk..", "..kAAAAAAAAAAk..", "..kCCAAAAAACCk..", "..kACCAAAACCAk..", "..kAAAAAAAAAAk..", "..kAAAAAAAAAAk..", "..kAaAAaaAAaAk..", "..kaka.kk.akak..", "...k.k....k.k...", "................", "................"] },
    snowball: { pal: { k: K, W: "#ffffff", w: "#e4ecf8", b: "#b8c8e0", E: "#3a7ab8", T: "#8a6040" }, down: ["................", "............T...", "...kkkkkkk.T....", "..kWWWWWWWkT....", ".kWWWWWWWWWk....", "kWWWWWWWWWWWk...", "kWWEkWWWEkWWk...", "kWWWWWWWWWWwk...", "kWWWWkkkkWWwk...", "kWWWWWWWWWwwk...", "kWWWWWWWWwwbk...", ".kWWWWWwwwbk....", "..kkwwwbbkk.....", "....kkkkk.......", "................", "................", "................", "................", "................", "................"] },
    gorilla: { pal: { k: K, F: "#f2e6c8", f: "#d8c8a0", S: "#c8b088", e: K, W: "#ffffff" }, down: ["................", "................", ".....kkkkkk.....", "....kFFFFFFk....", "...kFFFFFFFFk...", "...kFSSSSSSFk...", "..kFSeSSSSeSFk..", "..kFSSSSSSSSFk..", "...kSSkkkkSSk...", "...kkSSSSSSkk...", "..kFFkkkkkkFFk..", ".kFFFFFFFFFFFFk.", "kFFkFFFFFFFFkFFk", "kFFkFfFFFFfFkFFk", "kSSkFFFFFFFFkSSk", ".kk.kFFFFFFk.kk.", "....kFFkkFFk....", "...kFFFk.kFFFk..", "...kSSSk.kSSSk..", "....kkk...kkk..."], up: ["................", "................", ".....kkkkkk.....", "....kFFFFFFk....", "...kFFFFFFFFk...", "...kFFFFFFFFk...", "..kFFFFFFFFFFk..", "..kFFFFFFFFFFk..", "...kFFFFFFFFk...", "...kkFFFFFFkk...", "..kFFkkkkkkFFk..", ".kFFFFFFFFFFFFk.", "kFFkFFFFFFFFkFFk", "kFFkFfFFFFfFkFFk", "kSSkFFFFFFFFkSSk", ".kk.kFFFFFFk.kk.", "....kFFkkFFk....", "...kFFFk.kFFFk..", "...kSSSk.kSSSk..", "....kkk...kkk..."], side: ["................", "................", ".....kkkkk......", "....kFFFFFk.....", "...kFFFFFFFk....", "...kFFFFSSSSk...", "..kFFFFSSeSSk...", "..kFFFFSSSSSSk..", "...kFFFSSkkkk...", "...kkFFFSSSSk...", "..kFFFkkkkkk....", ".kFFFFFFFFFk....", ".kFFFFkFFFFFk...", ".kFFFkFFFFFFk...", ".kFFkSSkFFFFk...", "..kkkSSkFFFk....", "....kkkFFFFk....", "....kFFFkFFFk...", "....kSSSkSSSk...", ".....kkk.kkk...."] },
  };
  A.CRE = CRE;   // more creatures can be added from outside (the Old Call's photo tripods)
  A.creature = function (kind, dir, frame) {
    const c = CRE[kind] || CRE.cat, d = dir === "right" ? "left" : dir;
    const rows = d === "up" ? (c.up || c.down) : d === "left" ? (c.side || c.down) : c.down;
    let im = A.fromRows(rows, c.pal, 16);
    if (frame % 2 && kind !== "cat") { const m = mk(16, 20); blit(m, im, 0, 1); im = m; }
    if (d === "left" && c.side) { const m = mk(16, 20); blit(m, im, 0, 0, true); im = m; }
    if (dir === "right" && c.side) { const m = mk(16, 20); blit(m, im, 0, 0, true); im = m; }
    return im;
  };

  /* ======================= outdoor props for the city ======================= */
  addTile("n_hydrant", im => { blit(im, A.tile("sidewalk"), 0, 0); R(im, 5, 4, 6, 10, "#d83a2a"); R(im, 4, 6, 8, 2, "#d83a2a"); R(im, 6, 3, 4, 1, "#d83a2a"); HL(im, 5, 4, 6, "#f86a5a"); P(im, 3, 6, "#a82a1a"); P(im, 12, 6, "#a82a1a"); R(im, 4, 14, 8, 1, "#8a2a1a"); });
  addTile("n_stree", im => { blit(im, A.tile("sidewalk"), 0, 0); R(im, 4, 11, 8, 4, "#6a4a30"); HL(im, 4, 11, 8, "#4a3220"); VL(im, 7, 7, 6, "#5a3a1c"); for (let j = -6; j <= 6; j++) for (let i = -7; i <= 7; i++) { const d = i * i + j * j * 1.4; if (d <= 46) P(im, 8 + i, 6 + j, d > 34 ? "#2a6a2e" : (i + j) % 3 === 0 ? "#5aaa48" : "#3a8a3a"); } });
  addTile("n_trash", im => { blit(im, A.tile("sidewalk"), 0, 0); R(im, 4, 3, 8, 12, "#4a7a5a"); HL(im, 4, 3, 8, "#6a9a7a"); for (let x = 5; x < 12; x += 2) VL(im, x, 5, 9, "#3a6a4a"); R(im, 3, 2, 10, 2, "#3a5a48"); R(im, 5, 1, 2, 1, "#e8e8e8"); });
  // the whole street-sign pole (two green signs), as a building so it can be drawn over the sidewalk
  FACADE.streetsign = (w, h, o) => {
    const im = mk(w * 16, h * 16); const W = w * 16, H = h * 16;
    R(im, (W >> 1) - 1, 6, 2, H - 6, "#3a5a3a"); HL(im, (W >> 1) - 2, H - 1, 4, "#2a3a2a");
    const sg = (y, s) => { const tw = Math.min(W, textWidth(s) + 4); R(im, (W >> 1) - (tw >> 1), y, tw, 9, "#1e7a3a"); HL(im, (W >> 1) - (tw >> 1), y, tw, "#f8f8f8"); HL(im, (W >> 1) - (tw >> 1), y + 8, tw, "#f8f8f8"); text(im, s, (W >> 1) - (tw >> 1) + 2, y, "#f8f8f8"); };
    if (h > 1) { sg(0, o.a || "W 44 St"); sg(10, o.b || "8 Av"); } else sg(0, o.a || "W 44 St");
    return im;
  };

  /* ======================= facades ======================= */
  const win = (im, x, y, w, h, o) => { o = o || {}; R(im, x, y, w, h, o.frame || "#f4f0e8"); R(im, x + 1, y + 1, w - 2, h - 2, o.glass || "#3a5a7a"); R(im, x + 1, y + 1, Math.max(1, (w - 2) >> 1), Math.max(1, (h - 2) >> 1), o.shine || "#6a8aaa"); if (o.cross !== false) VL(im, x + (w >> 1), y + 1, h - 2, o.frame || "#f4f0e8"); if (o.sill) HL(im, x - 1, y + h, w + 2, o.sill); };
  const door = (im, x, y, w, h, c, glass) => { R(im, x, y, w, h, K); R(im, x + 1, y + 1, w - 2, h - 1, c); if (glass) { R(im, x + 2, y + 2, w - 4, h - 5, "#a8d8f0"); R(im, x + 2, y + 2, 2, h - 5, "#e0f4ff"); } else P(im, x + w - 3, y + (h >> 1), "#f8d838"); };
  const doorX = (o, w) => (o.door !== undefined ? o.door : Math.floor(w / 2)) * 16;
  function brickWall(im, W, H, kind, seed) {
    const c = { red: ["#a85a42", "#d4b49c", "#8a4434", "#c0705a"], brown: ["#7e5238", "#c4a488", "#62402a", "#946448"], tan: ["#c49a6a", "#e6d2b0", "#a47e50", "#d8b088"], gray: ["#8a8e96", "#c4c8ce", "#6e727a", "#a0a4aa"] }[kind || "red"];
    for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { const t = mk(16, 16); bricks(t, c[0], c[1], c[2], c[3], seed + x * 3 + y); blit(im, t, x, y); }
  }
  function cornice(im, W, c1, c2) { R(im, 0, 0, W, 4, c1); HL(im, 0, 4, W, c2); HL(im, 0, 5, W, "#00000000"); for (let x = 2; x < W; x += 4) P(im, x, 3, c2); }
  // Mortimer's House: the modern white house from BAC 3 (white box on top, glass, concrete below with a grass roof)
  FACADE.mortimer = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    const tw = 18, uw = W - tw, mid = Math.round(H * 0.5);
    // the white box on top with its band of dark glass
    R(im, 0, 0, uw, 4, "#e8e8e6"); HL(im, 0, 0, uw, "#ffffff"); R(im, 0, 4, uw, mid - 4, "#f6f6f4"); HL(im, 0, 4, uw, "#dcdcd8");
    R(im, 7, 8, uw - 14, mid - 16, "#30404c");
    for (let x = 7; x < uw - 7; x += 13) { VL(im, x, 8, mid - 16, "#1c242c"); R(im, x + 2, 9, 3, mid - 19, "#4e687c"); P(im, x + 3, 10, "#9ab4c8"); P(im, x + 3, 11, "#7a98ae"); }
    VL(im, uw - 8, 8, mid - 16, "#1c242c"); HL(im, 7, mid - 9, uw - 14, "#1c242c"); HL(im, 7, mid - 8, uw - 14, "#e8e8e4");
    HL(im, 0, mid - 1, uw, "#b8b8b4");
    // the tall white side wall
    R(im, uw, 0, tw, H, "#f2f2f0"); HL(im, uw, 0, tw, "#ffffff"); VL(im, uw, 0, H, "#d0d0cc"); R(im, uw + 5, 8, 8, 26, "#30404c"); VL(im, uw + 9, 8, 26, "#1c242c"); R(im, uw + 6, 9, 2, 10, "#5a7488");
    // concrete below, with the grass roof over the garage
    R(im, 0, mid, uw, H - mid, "#b4b2ac");
    for (let x = 0; x < uw; x += 14) VL(im, x, mid + 4, H - mid - 4, "#a09e98"); for (let y = mid + 12; y < H; y += 12) HL(im, 0, y, uw, "#a09e98");
    const gx = Math.max(24, dx - 22);
    R(im, 0, mid, gx + 4, 4, "#4a9a48"); HL(im, 0, mid, gx + 4, "#6aba58"); for (let x = 1; x < gx + 4; x += 3) P(im, x, mid - 1, "#5aaa48");
    R(im, 3, mid + 17, gx - 5, H - mid - 18, "#4a4a48"); HL(im, 3, mid + 17, gx - 5, "#2e2e2c"); for (let y = mid + 20; y < H - 1; y += 3) HL(im, 4, y, gx - 7, "#555553");
    // the name, like on the show
    const pw = textWidth("Mortimer") + 8; R(im, 1, mid + 5, pw, 11, "#2a2a28"); HL(im, 1, mid + 5, pw, "#4a4a46"); HL(im, 1, mid + 15, pw, "#161614");
    text(im, "M", 5, mid + 6, "#f04a40"); text(im, "ortimer", 5 + textWidth("M") + 1, mid + 6, "#ffffff");
    // warm light through the glass, then the door, then wood slats
    const g0 = Math.max(gx + 2, pw + 4); if (dx - g0 > 4) { R(im, g0, mid + 6, dx - g0, H - mid - 10, "#2a2a28"); R(im, g0 + 1, mid + 7, dx - g0 - 2, H - mid - 12, "#f2d8a0"); R(im, g0 + 2, mid + 8, 2, H - mid - 15, "#fff2d0"); }
    door(im, dx + 3, H - 15, 10, 15, "#d8dcdc", true);
    for (let x = dx + 16; x < uw - 2; x += 3) { VL(im, x, mid + 6, H - mid - 10, "#a8784a"); VL(im, x + 1, mid + 6, H - mid - 10, "#c8986a"); }
    for (let i = 0; i < 3; i++) R(im, dx - i * 2, H - 3 + i, 16 + i * 4, 1, i === 2 ? "#a8a6a0" : "#d8d6d0");
    // a planter by the side wall
    R(im, uw + 2, H - 9, tw - 4, 9, "#c4c2bc"); HL(im, uw + 2, H - 9, tw - 4, "#dcdad4"); for (let x = uw + 3; x < W - 3; x += 2) VL(im, x, H - 13, 4, x % 4 ? "#4a9a48" : "#6aba58");
    return im;
  };
  // the Vanilla Gorilla: a brick walk-up with the cafe on the ground floor
  FACADE.vgcafe = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    brickWall(im, W, H, "brown", 21); cornice(im, W, "#5a4030", "#c8a888");
    const shopY = H - 26;
    for (let f = 0; f * 16 + 8 < shopY - 18; f++) for (let x = 5; x < W - 9; x += 16) win(im, x, 8 + f * 16, 9, 11, { frame: "#efe8dc", glass: "#3a4a5a", shine: "#6a7a8a", sill: "#c8b8a0" });
    // fire escape
    for (let f = 0; f * 16 + 20 < shopY - 10; f++) { const y = 20 + f * 16; HL(im, 2, y, W - 4, K); for (let x = 2; x < W - 2; x += 3) P(im, x, y - 2, K); HL(im, 2, y - 3, W - 4, K); }
    // the shop: white frame, big windows, the sign band
    R(im, 0, shopY - 9, W, 9, "#f8f6f0"); HL(im, 0, shopY - 9, W, "#ffffff"); HL(im, 0, shopY - 1, W, "#c8c0b0");
    const lab = textWidth("VANILLA GORILLA") + 6 < W ? "VANILLA GORILLA" : "VANILLA";
    text(im, lab, Math.round(W / 2 - textWidth(lab) / 2), shopY - 9, "#3a2a20");
    R(im, 0, shopY, W, 26, "#2a2420");
    R(im, 3, shopY + 3, dx - 5, 20, "#fff2d8"); R(im, 4, shopY + 4, dx - 7, 4, "#ffffff");
    R(im, 5, shopY + 13, Math.min(22, dx - 9), 6, "#9a5a34"); HL(im, 5, shopY + 13, Math.min(22, dx - 9), "#c88050"); R(im, 8, shopY + 11, 4, 3, "#f2e6c8");
    R(im, dx + 15, shopY + 3, W - dx - 18, 20, "#fff2d8"); R(im, dx + 17, shopY + 13, W - dx - 22, 10, "#a87850"); R(im, dx + 18, shopY + 7, 6, 6, "#b8bcc4"); R(im, dx + 26, shopY + 9, 5, 4, "#cfe8f2");
    door(im, dx + 2, H - 15, 12, 15, "#2a2420", true);
    // the round gorilla sign that hangs off the front
    const sx = W - 18, sy = shopY - 26; VL(im, sx + 6, sy - 3, 3, K); HL(im, sx + 2, sy - 3, 10, K);
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = i * i + j * j; if (d <= 40) P(im, sx + 6 + i, sy + 6 + j, d > 30 ? K : "#fbfaf6"); }
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = i * i + j * j; if (d <= 17) P(im, sx + 6 + i, sy + 6 + j, d > 11 ? "#3a2a20" : "#f2e6c8"); }
    P(im, sx + 4, sy + 5, K); P(im, sx + 8, sy + 5, K); HL(im, sx + 5, sy + 8, 3, "#3a2a20");
    return im;
  };
  // a New York walk-up: brick, white-trimmed windows, black fire escapes, a stoop
  FACADE.walkup = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    brickWall(im, W, H, o.brick || "red", o.seed || 7); cornice(im, W, o.trim || "#5a4a40", "#d8c8b8");
    const floors = Math.max(1, Math.floor((H - 22) / 16));
    for (let f = 0; f < floors; f++) for (let x = 5; x < W - 8; x += 16) { if (f === floors - 1 && Math.abs(x - dx) < 12) continue; win(im, x, 8 + f * 16, 9, 11, { frame: "#f4f0e8", glass: f % 2 ? "#3a4a5a" : "#46566a", shine: "#7a8a9a", sill: "#e8e0d0" }); if (hash(x, f, o.seed || 7) < 0.3) R(im, x + 1, 9 + f * 16, 3, 9, "#e8d8b0"); if (hash(f, x, o.seed || 7) < 0.25) { R(im, x - 1, 19 + f * 16, 11, 2, "#7a4a2a"); P(im, x + 1, 18 + f * 16, "#e84848"); P(im, x + 4, 18 + f * 16, "#f8d838"); P(im, x + 7, 18 + f * 16, "#e84898"); } }
    if (o.escape !== false) for (let f = 0; f < floors - 1; f++) { const y = 20 + f * 16, x0 = o.escapeX !== undefined ? o.escapeX : W - 30; HL(im, x0, y, 26, K); HL(im, x0, y - 4, 26, K); for (let x = x0; x < x0 + 26; x += 3) VL(im, x, y - 4, 4, K); for (let k = 0; k < 12; k++) P(im, x0 + 4 + k, y + k, K); }
    door(im, dx + 3, H - 16, 10, 14, o.doorC || "#3a2a20");
    R(im, dx + 2, H - 18, 12, 2, "#e8e0d0");
    for (let i = 0; i < 3; i++) HL(im, dx + 1 - i, H - 3 + i, 14 + i * 2, ["#d0c8bc", "#bcb4a8", "#a8a094"][i]);
    VL(im, dx, H - 6, 6, K); VL(im, dx + 15, H - 6, 6, K);
    return im;
  };
  // the corner bodega (the BAC Mart here): yellow awning, a window full of snacks
  FACADE.bodega = (w, h, o) => {
    const W = w * 16, H = h * 16, im = FACADE.walkup(w, h, Object.assign({}, o, { brick: "tan", escape: false, seed: 31 })), dx = doorX(o, w), shopY = H - 26;
    R(im, 0, shopY, W, 26, "#26221e");
    R(im, 0, shopY - 10, W, 10, "#f4c430"); HL(im, 0, shopY - 10, W, "#fae070"); for (let x = 0; x < W; x += 6) R(im, x, shopY, 3, 2, "#f4c430");
    const lab = textWidth("DELI GROCERY") + 4 < W ? "DELI GROCERY" : "DELI"; text(im, lab, Math.round(W / 2 - textWidth(lab) / 2), shopY - 10, "#c42020");
    R(im, 3, shopY + 4, dx - 5, 19, "#f8f0d8"); for (let i = 0; i < 6; i++) R(im, 5 + (i % 3) * 5, shopY + 6 + Math.floor(i / 3) * 8, 3, 6, ["#e04848", "#4878e0", "#50b050", "#f0a030", "#a050d0", "#f0f040"][i]);
    R(im, dx + 15, shopY + 4, W - dx - 18, 19, "#f8f0d8"); R(im, dx + 18, shopY + 17, 7, 5, "#e8a040"); P(im, dx + 19, shopY + 16, "#e8a040"); P(im, dx + 23, shopY + 16, "#e8a040"); P(im, dx + 20, shopY + 18, K); P(im, dx + 22, shopY + 18, K);
    R(im, dx + 27, shopY + 6, 6, 4, "#e83a3a"); text(im, "ATM", dx + 26, shopY + 10, "#3a3a3a");
    door(im, dx + 2, H - 15, 12, 15, "#26221e", true);
    return im;
  };
  // the BAC Center: a clean white building with the BAC gradient awning and the yellow logo
  FACADE.bacenter = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    brickWall(im, W, H, "gray", 41); cornice(im, W, "#5a5e66", "#c8ccd2");
    const shopY = H - 28;
    for (let x = 5; x < W - 8; x += 16) win(im, x, 9, 9, 10, { frame: "#f4f6f8", glass: "#3a4a5a", shine: "#7a8a9a", sill: "#e0e4ea" });
    R(im, 0, shopY - 12, W, 12, "#ffffff");
    for (let x = 0; x < W; x++) { const c = grad(x / (W - 1)); for (let y = shopY - 11; y < shopY - 1; y++) px(im, x, y, c); }
    for (let x = 0; x < W; x += 6) for (let k = 0; k < 3; k++) px(im, x + k, shopY - 1, grad(x / (W - 1)));
    const lab = "BAC CENTER", t = mk(80, 10); text(t, lab, 0, 1, "#ffffff"); const tx = Math.round(W / 2 - textWidth(lab) / 2);
    for (let j = 0; j < 10; j++) for (let i = 0; i < 80; i++) if (get(t, i, j)) { P(im, tx + i, shopY - 11 + j + 1, "#3a2a5a"); }
    for (let j = 0; j < 10; j++) for (let i = 0; i < 80; i++) if (get(t, i, j)) P(im, tx + i, shopY - 11 + j, "#ffffff");
    R(im, 0, shopY, W, 28, "#eef2f6"); HL(im, 0, shopY, W, "#ffffff");
    R(im, 3, shopY + 4, dx - 5, 20, "#cfe6f4"); R(im, 4, shopY + 5, 5, 8, "#eef8ff");
    R(im, dx + 15, shopY + 4, W - dx - 18, 20, "#cfe6f4"); R(im, dx + 17, shopY + 5, 5, 8, "#eef8ff");
    door(im, dx + 2, H - 16, 12, 16, "#dfe6ee", true);
    return im;
  };
  // a Broadway theatre with a marquee
  FACADE.theatre = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 0, W, H, "#e4d4b8"); cornice(im, W, "#a89070", "#f4e8d0");
    for (let x = 4; x < W - 4; x += 12) { R(im, x, 8, 6, H - 46, "#d4c4a4"); HL(im, x, 8, 6, "#f4e8d0"); }
    for (let x = 10; x < W - 8; x += 24) { R(im, x, 12, 8, 14, "#f8e8a0"); R(im, x + 1, 13, 6, 12, "#3a3020"); R(im, x + 1, 13, 6, 4, "#f8d870"); }
    const my = H - 36;
    R(im, 1, my, W - 2, 16, K); R(im, 3, my + 2, W - 6, 12, "#fdf6dc");
    for (let x = 3; x < W - 3; x += 3) { P(im, x, my + 1, x % 6 ? "#f8d838" : "#fff8c0"); P(im, x, my + 14, x % 6 ? "#fff8c0" : "#f8d838"); }
    const lab = o.sign || "BAC: THE MUSICAL"; text(im, textWidth(lab) < W - 8 ? lab : "TONIGHT", Math.round(W / 2 - Math.min(textWidth(lab), W - 8) / 2), my + 3, "#a01818");
    R(im, 0, my + 16, W, H - my - 16, "#b81e2a"); HL(im, 0, my + 16, W, "#e04050");
    R(im, 4, H - 17, 12, 15, "#2a2420"); R(im, 5, H - 16, 10, 13, "#f8d838"); R(im, 6, H - 15, 8, 6, "#a01818"); HL(im, 6, H - 7, 8, "#3a3020");
    R(im, W - 16, H - 17, 12, 15, "#2a2420"); R(im, W - 15, H - 16, 10, 13, "#f8f8f8"); R(im, W - 14, H - 15, 8, 6, "#3a6ad8"); HL(im, W - 14, H - 7, 8, "#3a3020");
    door(im, dx + 1, H - 16, 14, 16, "#6a1010", true);
    return im;
  };
  // the Gym here: BeagleSMP, a Minecraft-style build of oak planks, logs, cobblestone and glass
  FACADE.mcgym = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    const plank = (x, y) => { R(im, x, y, 8, 8, "#b8945a"); HL(im, x, y + 3, 8, "#9a7848"); HL(im, x, y + 7, 8, "#8a6a3e"); P(im, x + (y % 16 ? 2 : 5), y + 1, "#a88450"); P(im, x + (y % 16 ? 6 : 1), y + 5, "#a88450"); };
    const cobble = (x, y) => { R(im, x, y, 8, 8, "#8a8a8a"); R(im, x + 1, y + 1, 3, 2, "#a8a8a8"); R(im, x + 5, y + 4, 2, 3, "#a8a8a8"); P(im, x + 4, y + 3, "#5a5a5a"); P(im, x, y + 6, "#5a5a5a"); P(im, x + 7, y + 1, "#6a6a6a"); };
    const log = (x, y) => { R(im, x, y, 8, 8, "#6a5030"); VL(im, x + 2, y, 8, "#4a3820"); VL(im, x + 5, y, 8, "#5a4428"); };
    const glass = (x, y) => { R(im, x, y, 8, 8, "#c8e8f0"); R(im, x, y, 8, 1, "#ffffff"); VL(im, x, y, 8, "#ffffff"); P(im, x + 3, y + 3, "#ffffff"); P(im, x + 4, y + 2, "#ffffff"); };
    for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) {
      if (y >= H - 16) cobble(x, y);
      else if (x < 8 || x >= W - 8 || y < 8) log(x, y);
      else if (y >= 16 && y < H - 24 && ((x / 8) % 4 === 1 || (x / 8) % 4 === 2)) glass(x, y);
      else plank(x, y);
    }
    R(im, 0, 0, W, 2, "#4a3820");
    // the banner: a blue BeagleSMP banner with a paw
    const bx = dx - 22; R(im, bx, 8, 10, 22, "#2e4a9a"); HL(im, bx, 8, 10, "#4a6ac0"); R(im, bx + 3, 17, 4, 4, "#f4ecd8"); P(im, bx + 2, 15, "#f4ecd8"); P(im, bx + 4, 14, "#f4ecd8"); P(im, bx + 6, 14, "#f4ecd8"); P(im, bx + 8, 15, "#f4ecd8"); for (let x = bx; x < bx + 10; x += 2) P(im, x, 30, "#2e4a9a");
    // GYM sign over the door, wooden
    R(im, dx - 2, H - 32, 20, 10, "#6a5030"); R(im, dx - 1, H - 31, 18, 8, "#c8a468"); text(im, "GYM", dx + 1, H - 32, "#3a2a14");
    // oak door
    R(im, dx + 3, H - 18, 10, 18, "#4a3820"); R(im, dx + 4, H - 17, 8, 16, "#9a7040"); R(im, dx + 5, H - 16, 2, 3, "#5a4428"); R(im, dx + 9, H - 16, 2, 3, "#5a4428"); P(im, dx + 10, H - 9, "#3a2a14");
    return im;
  };
  // a house in Lobby Town: siding, a porch, a chimney (and a wreath in December)
  FACADE.suburb = (w, h, o) => {
    const im = A.buildingBase(w, h, Object.assign({}, o, { kind: null })), W = w * 16, H = h * 16, dx = doorX(o, w);
    R(im, dx - 3, H - 19, 22, 2, "#f8f8f0"); HL(im, dx - 3, H - 19, 22, "#ffffff"); VL(im, dx - 3, H - 17, 16, "#f8f8f0"); VL(im, dx + 18, H - 17, 16, "#f8f8f0");
    if (o.chimney) { R(im, W - 14, 0, 7, 9, "#a85a42"); HL(im, W - 15, 0, 9, "#6a3a2a"); HL(im, W - 14, 4, 7, "#8a4434"); }
    if (DEC && o.wreath) { const cx = dx + 8, cy = H - 9; for (let a = 0; a < 14; a++) P(im, Math.round(cx + Math.cos(a / 14 * Math.PI * 2) * 2.6), Math.round(cy - 1 + Math.sin(a / 14 * Math.PI * 2) * 2.6), "#2e7a3c"); P(im, cx, cy + 2, "#e04040"); }
    if (o.flag) { VL(im, 3, H - 30, 14, "#e8e8e8"); R(im, 4, H - 30, 7, 5, o.flag); }
    return im;
  };
  // the big "CALL STARTED" board in Lobby Town (like the Discord call timer)
  FACADE.callboard = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 6, H - 10, 3, 10, "#5a5e66"); R(im, W - 9, H - 10, 3, 10, "#5a5e66");
    R(im, 0, 0, W, H - 8, "#1e2126"); R(im, 2, 2, W - 4, H - 12, "#36393f");
    text(im, "CALL STARTED", Math.round(W / 2 - textWidth("CALL STARTED") / 2), 3, "#dcddde");
    const sub = o.sub || "4,000,000s", sw = textWidth(sub) + 9, sx = Math.round(W / 2 - sw / 2);
    R(im, sx, 14, 6, 6, "#3ba55c"); P(im, sx + 2, 16, "#ffffff"); P(im, sx + 3, 17, "#ffffff");
    text(im, sub, sx + 9, 12, "#3ba55c");
    return im;
  };
  // small solid things drawn like buildings: yellow cab, hot dog cart, subway entrance, newsstand, picnic blanket
  FACADE.taxi = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 2, 4, W - 4, H - 6, "#f4c430"); HL(im, 2, 4, W - 4, "#fae070"); R(im, 8, 1, W - 16, 5, "#f4c430"); R(im, 9, 2, W - 18, 3, "#4a5a6a"); R(im, (W >> 1) - 3, 0, 6, 2, "#f8f8f8");
    HL(im, 2, 9, W - 4, "#2a2a2a"); for (let x = 4; x < W - 4; x += 4) P(im, x, 9, x % 8 ? "#f8f8f8" : "#2a2a2a");
    R(im, 4, H - 3, 5, 3, "#1a1a1a"); R(im, W - 9, H - 3, 5, 3, "#1a1a1a"); P(im, 2, 6, "#f8f8f0"); P(im, W - 3, 6, "#e84848");
    return im;
  };
  FACADE.hotdog = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    VL(im, W >> 1, 4, H - 10, "#c8c8c8");
    for (let j = 0; j < 6; j++) { const r = 4 + j * 2; for (let i = -r; i <= r; i++) P(im, (W >> 1) + i, j, (Math.floor((i + 32) / 4)) % 2 ? "#f4c430" : "#e83a3a"); }
    R(im, 2, H - 12, W - 4, 9, "#d8dcdf"); HL(im, 2, H - 12, W - 4, "#f4f6f8"); R(im, 4, H - 5, W - 8, 2, "#e83a3a"); text(im, "HOT", Math.round(W / 2 - textWidth("HOT") / 2), H - 13, "#2a5ad8");
    R(im, 3, H - 3, 3, 3, "#2a2a2a"); R(im, W - 6, H - 3, 3, 3, "#2a2a2a");
    return im;
  };
  FACADE.subway = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 2, 6, W - 4, H - 6, "#2a2a2a"); for (let y = 8; y < H; y += 3) HL(im, 4, y, W - 8, y % 2 ? "#5a5a5a" : "#7a7a7a");
    VL(im, 2, 6, H - 6, "#3a6a3a"); VL(im, W - 3, 6, H - 6, "#3a6a3a"); HL(im, 2, 6, W - 4, "#3a6a3a");
    for (const x of [1, W - 6]) { R(im, x, 0, 5, 5, "#3ab84a"); R(im, x + 1, 1, 2, 2, "#a8f0b0"); }
    R(im, 7, 0, W - 14, 7, "#1a1a1a"); miniBAC(im, (W >> 1) - 5, 1, "#f8f8f8");
    return im;
  };
  FACADE.newsstand = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 0, 2, W, 4, "#2e6a4a"); HL(im, 0, 2, W, "#4a8a64"); R(im, 1, 6, W - 2, H - 6, "#3a3e44"); R(im, 3, 8, W - 6, 6, "#f4f0e4");
    for (let i = 0; i < 5; i++) R(im, 4 + i * 5, 9, 4, 4, ["#e83a3a", "#3a8ae8", "#f8c830", "#58c858", "#a858d8"][i % 5]);
    text(im, "NEWS", (W >> 1) - (textWidth("NEWS") >> 1), 0, "#f8f8f8");
    return im;
  };
  FACADE.barrier = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    for (let x = 0; x < W; x += 16) { VL(im, x + 2, 4, H - 4, "#f8f8f8"); VL(im, x + 13, 4, H - 4, "#f8f8f8"); }
    for (let y of [3, 8]) { R(im, 0, y, W, 4, "#f88a20"); for (let x = (y === 3 ? 0 : 4); x < W; x += 8) R(im, x, y, 4, 4, "#f8f8f8"); }
    for (let x = 4; x < W; x += 16) { R(im, x + 3, H - 6, 4, 6, "#f88a20"); HL(im, x + 3, H - 4, 4, "#f8f8f8"); HL(im, x + 2, H - 1, 6, "#2a2a2a"); }
    return im;
  };
  FACADE.picnic = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) P(im, x, y, (((x >> 2) + (y >> 2)) % 2) ? "#e84848" : "#f8f4ee");
    HL(im, 1, H - 1, W - 2, "#9a2a2a");
    R(im, W - 12, 1, 9, 7, "#b8864e"); HL(im, W - 12, 1, 9, "#d8a468"); R(im, W - 10, 0, 5, 1, "#8a5a30"); R(im, 4, 5, 3, 3, "#f8f8f8"); R(im, 5, 6, 1, 1, "#e8a850");
    return im;
  };
  FACADE.bench = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 1, 3, W - 2, 3, "#8a5a30"); HL(im, 1, 3, W - 2, "#a87444"); R(im, 1, 8, W - 2, 3, "#9a6a3a"); HL(im, 1, 8, W - 2, "#b8864e"); R(im, 2, 11, 2, 4, "#2a2a2a"); R(im, W - 4, 11, 2, 4, "#2a2a2a"); R(im, 2, 2, 2, 9, "#2a2a2a"); R(im, W - 4, 2, 2, 9, "#2a2a2a");
    return im;
  };

  // a donut shop with a cat asleep on the giant donut sign
  FACADE.donuts = (w, h, o) => {
    const W = w * 16, H = h * 16, im = FACADE.walkup(w, h, Object.assign({}, o, { brick: "red", escape: false, seed: 57 })), dx = doorX(o, w), shopY = H - 26;
    R(im, 0, shopY, W, 26, "#2a2024");
    R(im, 0, shopY - 10, W, 10, "#f088b8"); HL(im, 0, shopY - 10, W, "#f8b0d0"); for (let x = 0; x < W; x += 6) R(im, x, shopY, 3, 2, "#f088b8");
    text(im, "DONUTS", Math.round(W / 2 - textWidth("DONUTS") / 2), shopY - 10, "#ffffff");
    R(im, 3, shopY + 4, dx - 5, 19, "#fff0f6"); for (let i = 0; i < 3; i++) { const cx = 7 + i * 6, cy = shopY + 15; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const d = j * j + k * k; if (d <= 6 && d >= 1) P(im, cx + k, cy + j, d < 3 ? "#e8a050" : i % 2 ? "#f088b8" : "#8a5030"); } }
    R(im, dx + 15, shopY + 4, W - dx - 18, 19, "#fff0f6");
    door(im, dx + 2, H - 15, 12, 15, "#2a2024", true);
    // the big donut on the roof with a cat on top
    const cx = W - 16, cy = 14; for (let j = -8; j <= 8; j++) for (let k = -8; k <= 8; k++) { const d = j * j + k * k; if (d <= 64 && d >= 9) P(im, cx + k, cy + j, d > 49 ? K : j < 0 && d > 20 ? "#f088b8" : "#e8a050"); }
    [[-4, -5], [2, -6], [5, -2], [-6, 0]].forEach(([k, j], i) => P(im, cx + k, cy + j, ["#58c8f8", "#f8f8f8", "#f8d838", "#58d858"][i]));
    R(im, cx - 3, cy - 12, 7, 4, "#8a8a92"); P(im, cx - 3, cy - 13, "#8a8a92"); P(im, cx + 3, cy - 13, "#8a8a92"); HL(im, cx - 2, cy - 10, 2, K); HL(im, cx + 1, cy - 10, 2, K); R(im, cx + 4, cy - 9, 3, 1, "#8a8a92");
    return im;
  };
  // the Utensils Minus billboard: the Handle-less Spoon
  FACADE.billboard = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 8, H - 14, 3, 14, "#5a5e66"); R(im, W - 11, H - 14, 3, 14, "#5a5e66");
    R(im, 0, 0, W, H - 12, K); R(im, 2, 2, W - 4, H - 16, "#f8f4e8");
    R(im, 2, 2, W - 4, 10, "#2a5ad8"); text(im, "UTENSILS MINUS", Math.round(W / 2 - textWidth("UTENSILS MINUS") / 2), 2, "#ffffff");
    // the spoon with no handle (just the bowl)
    const sx = 18, sy = 22; for (let j = -5; j <= 5; j++) for (let k = -7; k <= 7; k++) { const d = (k * k) / 49 + (j * j) / 25; if (d <= 1) P(im, sx + k, sy + j, d > 0.7 ? "#8a8e98" : d < 0.25 && k < 0 ? "#ffffff" : "#c8ccd4"); }
    text(im, "No handle.", 32, 14, "#3a3a48"); text(im, "No problem.", 32, 23, "#c42020");
    return im;
  };
  // a statue of a horse on a stone pedestal (the plaque says e3ky2i)
  FACADE.statue = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 2, H - 12, W - 4, 12, "#a8a49c"); HL(im, 2, H - 12, W - 4, "#c8c4bc"); HL(im, 2, H - 1, W - 4, "#7a766e"); R(im, (W >> 1) - 5, H - 8, 10, 4, "#c8a048");
    const B = "#6a8a7a", L = "#8aaa9a", D = "#4a6a5a", ox = (W >> 1) - 8, oy = H - 30;
    R(im, ox + 3, oy + 8, 11, 6, B); HL(im, ox + 3, oy + 8, 11, L); R(im, ox + 12, oy + 2, 4, 8, B); R(im, ox + 13, oy, 4, 4, B); P(im, ox + 16, oy + 2, D); P(im, ox + 13, oy - 1, B);
    VL(im, ox + 11, oy + 1, 6, D); R(im, ox + 4, oy + 14, 2, 4, D); R(im, ox + 11, oy + 14, 2, 4, D); R(im, ox + 1, oy + 9, 2, 5, D);
    return im;
  };

  // the Utensils Minus outlet store (the BAC Mart in Illinois)
  FACADE.outlet = (w, h, o) => {
    const W = w * 16, H = h * 16, im = FACADE.twoflat(w, h, o), dx = doorX(o, w), shopY = H - 26;
    R(im, 0, shopY, W, 26, "#26221e");
    R(im, 0, shopY - 10, W, 10, "#2a5ad8"); HL(im, 0, shopY - 10, W, "#4a7af0"); for (let x = 0; x < W; x += 6) R(im, x, shopY, 3, 2, "#2a5ad8");
    text(im, "OUTLET", Math.round(W / 2 - textWidth("OUTLET") / 2), shopY - 10, "#ffffff");
    R(im, 3, shopY + 4, dx - 5, 19, "#eef4fa"); for (let i = 0; i < 4; i++) { const x = 6 + (i % 2) * 6, y = shopY + 9 + Math.floor(i / 2) * 7; for (let j = -1; j <= 1; j++) for (let k = -2; k <= 2; k++) if ((k * k) / 4 + j * j <= 1.1) P(im, x + k, y + j, "#a8acb8"); }
    R(im, dx + 15, shopY + 4, W - dx - 18, 19, "#eef4fa");
    door(im, dx + 2, H - 15, 12, 15, "#26221e", true);
    return im;
  };


  /* ======================= Chocolatetown and Hersheypark ======================= */
  // Chocolate Avenue: brick road, cream sidewalks, and the famous streetlights shaped like chocolate kisses
  // (on the real street they take turns: one wrapped in silver foil, the next one unwrapped)
  const CT = { brick: "#a86048", brickD: "#884030", brickL: "#c07858", mortar: "#d8b890", walk: "#e4d8bc", walkD: "#cdbf9f", choc: "#6a3a22", chocL: "#8a5434", chocD: "#4a2412", foil: "#c8ccd8", foilL: "#f0f4fc", foilD: "#8a90a0", cream: "#f4ecd8", pink: "#e86bd0" };
  A.CT = CT;
  addTile("ct_brick", im => bricks(im, CT.brick, CT.mortar, CT.brickD, CT.brickL, 61));
  const ctWalk = im => { R(im, 0, 0, 16, 16, CT.walk); HL(im, 0, 7, 16, CT.walkD); HL(im, 0, 15, 16, CT.walkD); VL(im, 7, 0, 7, CT.walkD); VL(im, 15, 8, 7, CT.walkD); P(im, 3, 3, "#f0e8d4"); P(im, 11, 11, "#f0e8d4"); P(im, 12, 2, CT.walkD); };
  addTile("ct_walk", ctWalk);
  function kissLamp(im, wrapped) {
    ctWalk(im);
    R(im, 5, 14, 6, 2, "#3a3a44"); HL(im, 5, 14, 6, "#5a5a66"); VL(im, 7, 7, 7, "#3a3a44"); VL(im, 8, 7, 7, "#5a5a66");
    const c = wrapped ? [CT.foil, CT.foilL, CT.foilD] : [CT.choc, CT.chocL, CT.chocD];
    const rows = [[7, 2], [6, 4], [6, 4], [5, 6], [4, 8], [4, 8], [5, 6]];
    rows.forEach(([x, w], j) => { const y = j + 1; HL(im, x, y, w, c[0]); P(im, x, y, c[1]); if (w > 2) P(im, x + 1, y, c[1]); P(im, x + w - 1, y, c[2]); });
    HL(im, 5, 7, 6, c[2]);
    if (wrapped) { P(im, 8, 0, "#ffffff"); P(im, 9, 0, "#ffffff"); P(im, 10, 1, "#f4f4f4"); }   // the little paper plume
    else { P(im, 7, 0, CT.chocD); }
  }
  addTile("ct_lampW", im => kissLamp(im, true));
  addTile("ct_lampU", im => kissLamp(im, false));
  addTile("ct_flower", im => { R(im, 0, 0, 16, 16, "#6a4a30"); HL(im, 0, 0, 16, "#8a6a48"); HL(im, 0, 15, 16, "#4a3420");
    for (let i = 0; i < 7; i++) { const x = 1 + ((i * 5 + 2) % 13), y = 2 + ((i * 7 + 1) % 11), col = ["#f070a0", "#f8f8f8", "#f8d040", "#f070a0"][i % 4];
      P(im, x, y + 1, "#5a9a48"); P(im, x + 1, y + 2, "#4a8a3c"); P(im, x, y, col); P(im, x + 1, y, col); P(im, x, y - 1, col); P(im, x - 1, y, col); P(im, x, y, i % 2 ? "#f8e070" : "#ffffff"); } });
  addTile("ct_hedge", im => { R(im, 0, 0, 16, 16, "#4a8a40"); for (let x = 0; x < 16; x += 4) { R(im, x, 0, 4, 2, "#5a9a48"); P(im, x + 1, 1, "#7aba5a"); }
    for (let i = 0; i < 9; i++) P(im, (hash(i, 4, 62) * 16) | 0, 3 + ((hash(4, i, 62) * 11) | 0), i % 2 ? "#2e6a30" : "#6aaa50");
    HL(im, 0, 13, 16, "#2e6a30"); R(im, 0, 14, 16, 2, "#1e4a24"); });
  addTile("ct_fence", im => { blit(im, A.tile("grass1"), 0, 0); HL(im, 0, 6, 16, "#2a2a34"); HL(im, 0, 11, 16, "#2a2a34"); for (let x = 1; x < 16; x += 4) { VL(im, x, 3, 11, "#2a2a34"); P(im, x, 2, "#5a5a66"); P(im, x + 1, 4, "#4a4a56"); } });
  addTile("ct_fount", (im, f) => {   // the chocolate fountain in the middle of the square (one tile, 2x2 done with four)
    ctWalk(im); R(im, 1, 4, 14, 11, "#9a9aa8"); HL(im, 1, 4, 14, "#c8ccd8"); R(im, 2, 6, 12, 7, "#5a3018"); R(im, 3, 7, 10, 5, CT.choc);
    for (let i = 0; i < 4; i++) P(im, 4 + ((i * 3 + f * 2) % 9), 8 + ((i + f) % 3), CT.chocL);
    R(im, 7, 1, 2, 7, "#9a9aa8"); R(im, 6, 0, 4, 2, "#c8ccd8"); P(im, 6, 2 + f, CT.chocL); P(im, 9, 3 - f, CT.chocL); HL(im, 1, 14, 14, "#6a6a78"); });
  // the park
  addTile("hp_path", im => { R(im, 0, 0, 16, 16, "#e8d8b0"); for (let i = 0; i < 8; i++) P(im, (hash(i, 7, 63) * 16) | 0, (hash(7, i, 63) * 16) | 0, i % 2 ? "#d0bc90" : "#f4ecd0"); });
  function trackH(im, base) {
    blit(im, A.tile(base || "grass1"), 0, 0);
    VL(im, 3, 11, 5, "#8a8e98"); VL(im, 4, 11, 5, "#b8bcc8"); VL(im, 11, 11, 5, "#8a8e98"); VL(im, 12, 11, 5, "#b8bcc8"); R(im, 2, 15, 4, 1, "#6a6e78"); R(im, 10, 15, 4, 1, "#6a6e78");
    for (let x = 1; x < 16; x += 4) R(im, x, 3, 2, 8, "#5a5a66");
    HL(im, 0, 3, 16, "#e85a4a"); HL(im, 0, 4, 16, "#b83a32"); HL(im, 0, 9, 16, "#e85a4a"); HL(im, 0, 10, 16, "#b83a32");
  }
  addTile("hp_trackH", im => trackH(im));
  addTile("hp_trackHP", im => trackH(im, "hp_path"));
  addTile("hp_trackV", im => { blit(im, A.tile("grass1"), 0, 0); for (let y = 1; y < 16; y += 4) R(im, 3, y, 10, 2, "#5a5a66"); VL(im, 3, 0, 16, "#e85a4a"); VL(im, 4, 0, 16, "#b83a32"); VL(im, 11, 0, 16, "#e85a4a"); VL(im, 12, 0, 16, "#b83a32"); });
  addTile("hp_trackVP", im => { blit(im, A.tile("hp_path"), 0, 0); for (let y = 1; y < 16; y += 4) R(im, 3, y, 10, 2, "#5a5a66"); VL(im, 3, 0, 16, "#e85a4a"); VL(im, 4, 0, 16, "#b83a32"); VL(im, 11, 0, 16, "#e85a4a"); VL(im, 12, 0, 16, "#b83a32"); });
  addTile("kt_core", im => { R(im, 0, 0, 16, 16, "#e8ecf4"); R(im, 10, 0, 6, 16, "#c8d0dc"); VL(im, 0, 0, 16, "#ffffff"); for (let y = 3; y < 16; y += 6) HL(im, 0, y, 16, "#b8c0d0"); HL(im, 0, 15, 16, "#9aa0ac"); });
  addTile("hp_wood", im => { blit(im, A.tile("grass1"), 0, 0);   // the old wooden coaster's lattice
    for (let k = 0; k < 16; k++) { P(im, k, k, "#b08050"); P(im, 15 - k, k, "#b08050"); if (k % 2) { P(im, k, Math.min(15, k + 1), "#7a5430"); P(im, 15 - k, Math.min(15, k + 1), "#7a5430"); } }
    R(im, 0, 0, 16, 2, "#c89a68"); HL(im, 0, 2, 16, "#7a5430"); R(im, 0, 7, 16, 2, "#c89a68"); HL(im, 0, 9, 16, "#7a5430"); VL(im, 0, 0, 16, "#8a6440"); VL(im, 15, 0, 16, "#8a6440"); });
  addTile("hp_queue", im => { blit(im, A.tile("hp_path"), 0, 0); HL(im, 0, 5, 16, "#c8ccd8"); HL(im, 0, 6, 16, "#8a8e98"); HL(im, 0, 10, 16, "#c8ccd8"); HL(im, 0, 11, 16, "#8a8e98"); for (const x of [1, 14]) { R(im, x, 3, 2, 12, "#9a9eaa"); P(im, x, 3, "#e8ecf4"); } });
  addTile("hp_bench", im => { blit(im, A.tile("hp_path"), 0, 0); R(im, 1, 4, 14, 2, "#3a7a4a"); R(im, 1, 7, 14, 2, "#3a7a4a"); HL(im, 1, 4, 14, "#5a9a64"); HL(im, 1, 7, 14, "#5a9a64"); R(im, 1, 10, 14, 2, "#2e6a3c"); for (const x of [2, 13]) R(im, x, 12, 1, 3, "#2a2a34"); });
  addTile("hp_trash", im => { blit(im, A.tile("hp_path"), 0, 0); R(im, 4, 4, 8, 11, "#8a5a34"); for (let x = 5; x < 12; x += 2) VL(im, x, 6, 8, "#6a4024"); R(im, 3, 2, 10, 3, "#6a4024"); HL(im, 3, 2, 10, "#a87448"); HL(im, 4, 14, 8, "#4a2a14"); });
  addTile("hp_sign", im => { blit(im, A.tile("hp_path"), 0, 0); R(im, 7, 9, 2, 6, "#6a4024"); R(im, 1, 2, 14, 8, "#f4ecd8"); R(im, 1, 2, 14, 1, "#6a3a22"); R(im, 1, 9, 14, 1, "#6a3a22"); VL(im, 1, 2, 8, "#6a3a22"); VL(im, 14, 2, 8, "#6a3a22"); HL(im, 3, 5, 10, "#a87448"); HL(im, 3, 7, 7, "#a87448"); });
  addTile("hp_lamp", (im, f) => { blit(im, A.tile("hp_path"), 0, 0); VL(im, 7, 4, 11, "#2a3a2a"); VL(im, 8, 4, 11, "#3a4a3a"); R(im, 5, 14, 6, 2, "#2a3a2a"); R(im, 4, 1, 8, 4, "#2a3a2a"); R(im, 5, 2, 6, 2, f ? "#f8f0b0" : "#f8e080"); });
  // inside the Kissing Tower
  addTile("kt_floor", im => { R(im, 0, 0, 16, 16, "#9aa0ac"); for (let y = 1; y < 16; y += 4) for (let x = (y >> 2) % 2 * 4 + 1; x < 16; x += 8) { P(im, x, y, "#c8ccd8"); P(im, x + 1, y + 1, "#c8ccd8"); P(im, x + 2, y + 2, "#7a808c"); } HL(im, 0, 15, 16, "#8a909c"); });
  addTile("kt_wT", im => { R(im, 0, 0, 16, 16, "#d8dce8"); HL(im, 0, 0, 16, "#3a5a9a"); HL(im, 0, 1, 16, "#5a7aba"); HL(im, 0, 2, 16, "#3a5a9a"); for (let x = 0; x < 16; x += 8) VL(im, x, 3, 10, "#b8bccc"); R(im, 0, 13, 16, 3, "#3a5a9a"); HL(im, 0, 13, 16, "#5a7aba"); });
  addTile("kt_wB", im => { R(im, 0, 0, 16, 16, "#c8ccdc"); HL(im, 0, 11, 16, "#e8ecf4"); R(im, 0, 12, 16, 3, "#3a5a9a"); HL(im, 0, 15, 16, "#2a3a6a"); });
  addTile("kt_win", (im, f) => {   // the view from the top: the whole park, far below
    R(im, 0, 0, 16, 16, "#3a5a9a"); R(im, 1, 1, 14, 12, "#8ab8f0"); HL(im, 1, 1, 14, "#b8d8f8");
    R(im, 1, 9, 14, 4, "#6aa850"); for (let x = 1; x < 15; x += 3) P(im, x, 9, "#4a8a40"); HL(im, 1, 10, 14, "#e85a4a"); P(im, 4 + f * 3, 10, "#f8d040");   // a coaster car on its track
    P(im, 3 + f, 3, "#ffffff"); P(im, 4 + f, 3, "#ffffff"); P(im, 10, 5, "#ffffff"); R(im, 0, 13, 16, 3, "#2a3a6a"); });
  addTile("kt_lift", im => { R(im, 0, 0, 16, 16, "#d8dce8"); R(im, 2, 1, 12, 15, "#5a6070"); R(im, 3, 2, 5, 14, "#b8c0cc"); R(im, 8, 2, 5, 14, "#a8b0bc"); VL(im, 8, 2, 14, "#7a808c"); P(im, 14, 6, "#f8d040"); P(im, 14, 9, "#88d070"); });
  addTile("kt_rail", im => { blit(im, A.tile("kt_floor"), 0, 0); HL(im, 0, 6, 16, "#e8c060"); HL(im, 0, 7, 16, "#a8803a"); for (const x of [1, 14]) { R(im, x, 4, 2, 11, "#a8803a"); P(im, x, 4, "#f8e0a0"); } });
  // First Aid
  addTile("fa_floor", im => { R(im, 0, 0, 16, 16, "#eef0f4"); HL(im, 0, 7, 16, "#d4d8e0"); HL(im, 0, 15, 16, "#d4d8e0"); VL(im, 7, 0, 16, "#d4d8e0"); VL(im, 15, 0, 16, "#d4d8e0"); });
  addTile("fa_wT", im => wallTop(im, "#b8e0cc", "#4a8a6a", "#d8f0e4", "#8ac0a8"));
  addTile("fa_wB", im => wallLow(im, "#a8d4bc", "#4a8a6a", "#c8e8d8", "#2e6a4a"));
  addTile("fa_bedT", im => { blit(im, A.tile("fa_floor"), 0, 0); R(im, 1, 2, 14, 14, "#8a8e98"); R(im, 2, 3, 12, 13, "#f8f8f8"); R(im, 3, 4, 10, 5, "#e8ecf4"); HL(im, 3, 9, 10, "#c8ccd8"); });
  addTile("fa_bedB", im => { blit(im, A.tile("fa_floor"), 0, 0); R(im, 1, 0, 14, 13, "#8a8e98"); R(im, 2, 0, 12, 12, "#9ad0e8"); HL(im, 2, 0, 12, "#c8e8f8"); for (let y = 3; y < 12; y += 3) HL(im, 2, y, 12, "#7ab0c8"); R(im, 2, 13, 2, 3, "#5a5e68"); R(im, 12, 13, 2, 3, "#5a5e68"); });
  addTile("fa_cab", im => { blit(im, A.tile("fa_floor"), 0, 0); R(im, 1, 0, 14, 15, "#f4f4f4"); R(im, 1, 0, 14, 1, "#b8bcc8"); R(im, 2, 2, 12, 5, "#d8e8f0"); R(im, 2, 8, 12, 6, "#e8ecf4"); VL(im, 8, 8, 6, "#b8bcc8"); P(im, 7, 11, "#8a8e98"); P(im, 9, 11, "#8a8e98"); R(im, 4, 3, 2, 3, "#e85a5a"); R(im, 8, 3, 3, 3, "#f8d040"); R(im, 11, 4, 2, 2, "#5aa0e8"); });
  addTile("fa_curt", im => { blit(im, A.tile("fa_floor"), 0, 0); R(im, 0, 0, 16, 15, "#a8d0f0"); for (let x = 1; x < 16; x += 3) VL(im, x, 0, 15, "#88b4e0"); HL(im, 0, 0, 16, "#c8ccd8"); for (let x = 0; x < 16; x += 4) P(im, x + 1, 1, "#8a8e98"); });
  // Gym 6: Brandon's Inspirational Quote Wall. Starry space between the rooms, teleport pads that whisk you around
  addTile("g6_floor", im => { R(im, 0, 0, 16, 16, "#b8a8d8"); HL(im, 0, 0, 16, "#c8bce4"); VL(im, 0, 0, 16, "#c8bce4"); HL(im, 0, 15, 16, "#9a88c0"); VL(im, 15, 0, 16, "#9a88c0"); P(im, 8, 8, "#f8f0c0"); P(im, 7, 8, "#e0d8f0"); P(im, 9, 8, "#e0d8f0"); P(im, 8, 7, "#e0d8f0"); P(im, 8, 9, "#e0d8f0"); });
  addTile("g6_wT", im => { R(im, 0, 0, 16, 16, "#5a3a8a"); HL(im, 0, 0, 16, "#c8a040"); HL(im, 0, 1, 16, "#f0d070"); for (let x = 3; x < 16; x += 8) { P(im, x, 6, "#f8f0c0"); P(im, x + 4, 10, "#c8b8f0"); } R(im, 0, 13, 16, 3, "#4a2a72"); HL(im, 0, 13, 16, "#c8a040"); });
  addTile("g6_wB", im => { R(im, 0, 0, 16, 16, "#4a2a72"); R(im, 0, 11, 16, 1, "#c8a040"); R(im, 0, 12, 16, 4, "#3a1e5a"); HL(im, 0, 15, 16, "#2a1240"); });
  addTile("g6_quote", im => { R(im, 0, 0, 16, 16, "#5a3a8a"); R(im, 1, 2, 14, 10, "#c8a040"); R(im, 2, 3, 12, 8, "#f8f0d8"); for (let y = 4; y < 10; y += 2) HL(im, 3, y, 4 + ((y * 3) % 7), "#6a5a8a"); R(im, 0, 13, 16, 3, "#4a2a72"); HL(im, 0, 13, 16, "#c8a040"); });
  addTile("g6_pad", (im, f) => { blit(im, A.tile("g6_floor"), 0, 0);
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = i * i + j * j; if (d > 40) continue; const a = Math.atan2(j, i) + f * 1.2, ring = Math.sqrt(d); P(im, 8 + i, 8 + j, d > 30 ? "#3a2a5a" : (Math.floor(a * 2 + ring * 0.9) % 2 ? "#78e078" : "#f8f8ff")); } });
  addTile("g6_void", (im, f) => { R(im, 0, 0, 16, 16, "#140c28"); for (let i = 0; i < 5; i++) { const x = (hash(i, 1, 64) * 16) | 0, y = (hash(1, i, 64) * 16) | 0; P(im, x, y, (i + f) % 3 ? "#8a7ac8" : "#f8f8ff"); } });
  addTile("g6_alien", im => { blit(im, A.tile("g6_floor"), 0, 0);   // a statue of the Pet Alien on a stand
    R(im, 3, 11, 10, 4, "#c8a040"); HL(im, 3, 11, 10, "#f0d070"); HL(im, 3, 14, 10, "#8a6a28");
    R(im, 5, 3, 6, 8, "#78c878"); R(im, 4, 4, 8, 5, "#78c878"); HL(im, 5, 3, 6, "#a8e8a8"); R(im, 5, 5, 2, 2, "#1a1a20"); R(im, 9, 5, 2, 2, "#1a1a20"); P(im, 5, 5, "#ffffff"); P(im, 9, 5, "#ffffff"); P(im, 6, 1, "#78c878"); P(im, 9, 1, "#78c878"); P(im, 6, 0, "#f8d040"); P(im, 9, 0, "#f8d040"); });
  // Chocolate World (the store)
  addTile("cw_floor", im => { R(im, 0, 0, 16, 16, "#e8d8b8"); R(im, 0, 0, 8, 8, "#8a5434"); R(im, 8, 8, 8, 8, "#8a5434"); HL(im, 0, 0, 8, "#a06a44"); HL(im, 8, 8, 8, "#a06a44"); });
  addTile("cw_shelf", im => { R(im, 0, 0, 16, 16, "#6a3a22"); R(im, 1, 1, 14, 14, "#8a5434");
    for (let y = 2; y < 14; y += 6) { R(im, 2, y, 12, 5, "#f4ecd8"); for (let i = 0; i < 5; i++) { const x = 3 + i * 2 + (y % 4 ? 1 : 0); P(im, x, y + 2, ["#e85a5a", "#f8d040", "#c8ccd8", "#6a3a22", "#e86bd0"][(i + y) % 5]); P(im, x, y + 3, ["#c83a3a", "#c8a020", "#8a90a0", "#4a2412", "#b84aa0"][(i + y) % 5]); } HL(im, 2, y + 4, 12, "#d8ccb0"); } });
  addTile("cw_kiss", im => { blit(im, A.tile("cw_floor"), 0, 0); const rows = [[7, 2], [6, 4], [5, 6], [4, 8], [3, 10], [2, 12], [2, 12], [3, 10]];
    rows.forEach(([x, w], j) => { const y = j + 5; HL(im, x, y, w, CT.foil); P(im, x, y, CT.foilL); P(im, x + 1, y, CT.foilL); P(im, x + w - 1, y, CT.foilD); }); R(im, 8, 0, 2, 5, "#ffffff"); P(im, 10, 1, "#f4f4f4"); HL(im, 3, 13, 10, CT.foilD); });
  addTile("cw_tour", (im, f) => { blit(im, A.tile("cw_floor"), 0, 0); R(im, 1, 4, 14, 10, "#c83a3a"); R(im, 2, 5, 12, 4, "#e85a4a"); R(im, 3, 9, 10, 3, "#f4ecd8"); R(im, 1, 13, 14, 2, "#3a3a44"); P(im, 3, 15, "#1a1a20"); P(im, 12, 15, "#1a1a20"); P(im, 2 + f, 6, "#ffffff"); });

  // buildings
  FACADE.kisstower = (w, h, o) => {   // the Kissing Tower: a tall column with the round cabin full of windows that rides up and spins
    const W = w * 16, H = h * 16, im = mk(W, H), cx = W >> 1, dx = doorX(o, w);
    R(im, cx - 7, 8, 14, H - 30, "#e8ecf4"); R(im, cx + 3, 8, 4, H - 30, "#b8c0d0"); VL(im, cx - 7, 8, H - 30, "#ffffff");
    for (let y = 16; y < H - 22; y += 12) HL(im, cx - 7, y, 14, "#c8d0dc");
    // the cabin
    const cy = o.up ? 22 : H - 44;
    for (let j = -9; j <= 9; j++) { const hw = Math.round(Math.sqrt(1 - (j / 10) ** 2) * (W / 2 - 1)); HL(im, cx - hw, cy + j, hw * 2, j < -4 ? "#d84848" : j > 5 ? "#3a4a7a" : "#5a7ac8"); }
    for (let x = cx - W / 2 + 6; x < cx + W / 2 - 6; x += 6) { R(im, x, cy - 3, 4, 7, "#8ab8f0"); P(im, x, cy - 3, "#d8ecff"); }
    HL(im, cx - W / 2 + 3, cy - 5, W - 6, "#f87878");
    // a giant silver kiss on top
    const rows = [[0, 2], [-1, 4], [-2, 6], [-3, 8], [-3, 8]]; rows.forEach(([x, wd], j) => { HL(im, cx + x - 1, j + 1, wd, CT.foil); P(im, cx + x - 1, j + 1, CT.foilL); P(im, cx + x + wd - 2, j + 1, CT.foilD); });
    P(im, cx + 1, 0, "#ffffff"); P(im, cx + 2, 0, "#ffffff");
    // the station at the bottom
    R(im, 4, H - 19, W - 8, 19, "#d8c8a8"); HL(im, 4, H - 19, W - 8, "#f4ecd8"); R(im, 2, H - 30, W - 4, 11, "#6a3a22"); HL(im, 2, H - 30, W - 4, "#8a5434"); HL(im, 2, H - 20, W - 4, "#4a2412");
    text(im, "KISSING TOWER", cx - Math.round(textWidth("KISSING TOWER") / 2), H - 30, "#f4ecd8");
    R(im, dx + 1, H - 16, 14, 16, "#3a3a44"); R(im, dx + 2, H - 15, 12, 15, "#a8d0f0"); VL(im, dx + 8, H - 15, 15, "#5a6070"); HL(im, dx + 2, H - 15, 12, "#d8ecff");
    return im;
  };
  FACADE.chocworld = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 14, W, H - 14, CT.choc); for (let y = 16; y < H; y += 6) HL(im, 0, y, W, CT.chocD); for (let y = 16; y < H; y += 12) for (let x = 4; x < W; x += 16) VL(im, x, y, 6, CT.chocD);
    R(im, 0, 8, W, 8, CT.cream); HL(im, 0, 8, W, "#ffffff"); HL(im, 0, 15, W, "#c8b898");
    for (let x = 0; x < W; x += 8) R(im, x, 6, 4, 2, CT.cream);
    const s = o.sign || "CHOCOLATE WORLD"; R(im, (W >> 1) - (textWidth(s) >> 1) - 4, 17, textWidth(s) + 8, 11, CT.cream); text(im, s, (W >> 1) - (textWidth(s) >> 1), 17, CT.chocD);
    for (const wx of [8, 24, W - 40, W - 24]) { if (Math.abs(wx - dx) < 20) continue; R(im, wx, 34, 12, 14, "#3a2414"); R(im, wx + 1, 35, 10, 12, "#f8d870"); HL(im, wx + 1, 40, 10, "#3a2414"); P(im, wx + 2, 36, "#ffffff"); }
    R(im, dx - 4, H - 22, 24, 22, CT.cream); R(im, dx - 2, H - 20, 20, 20, "#3a3a44"); R(im, dx - 1, H - 19, 9, 19, "#a8d0f0"); R(im, dx + 9, H - 19, 8, 19, "#a8d0f0"); HL(im, dx - 1, H - 19, 18, "#d8ecff");
    // a giant kiss on the roof
    const kx = W - 26; [[3, 2], [2, 4], [1, 6], [0, 8], [0, 8]].forEach(([x, wd], j) => { HL(im, kx + x, j + 1, wd, CT.foil); P(im, kx + x, j + 1, CT.foilL); }); P(im, kx + 4, 0, "#ffffff");
    return im;
  };
  FACADE.ctgym = (w, h, o) => {   // Brandon's gym: his color, a flying saucer parked on the roof
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w), roofH = 22;
    R(im, 2, roofH, W - 4, H - roofH, "#c070b0"); for (let y = roofH + 4; y < H; y += 8) HL(im, 2, y, W - 4, "#a85a98"); VL(im, 2, roofH, H - roofH, "#d890c8");
    R(im, 0, roofH - 6, W, 6, "#5a3a8a"); HL(im, 0, roofH - 6, W, "#7a5aaa"); HL(im, 0, roofH - 1, W, "#3a1e5a");
    // the saucer
    const sx = W >> 1; for (let j = -3; j <= 3; j++) { const hw = Math.round(Math.sqrt(1 - (j / 4) ** 2) * 22); HL(im, sx - hw, 10 + j, hw * 2, j < 0 ? "#c8ccd8" : "#8a90a0"); }
    for (let j = -6; j <= 0; j++) { const hw = Math.round(Math.sqrt(1 - (j / 7) ** 2) * 8); HL(im, sx - hw, 7 + j, hw * 2, "#88e088"); } P(im, sx - 4, 3, "#d8ffd8"); P(im, sx - 3, 2, "#d8ffd8");
    for (let x = sx - 18; x <= sx + 16; x += 8) P(im, x, 11, "#f8d040");
    R(im, (W >> 1) - 14, roofH + 2, 28, 10, "#f8f0d8"); text(im, "GYM", (W >> 1) - (textWidth("GYM") >> 1), roofH + 2, "#5a3a8a");
    for (const wx of [8, W - 22]) { if (Math.abs(wx - dx) < 18) continue; R(im, wx, roofH + 16, 14, 12, "#3a1e5a"); R(im, wx + 1, roofH + 17, 12, 10, "#b8e8f8"); P(im, wx + 2, roofH + 18, "#ffffff"); }
    R(im, dx, H - 22, 16, 22, "#3a1e5a"); R(im, dx + 1, H - 21, 14, 21, "#88e088"); VL(im, dx + 8, H - 21, 21, "#3a8a4a"); HL(im, dx + 1, H - 21, 14, "#c8f8c8");
    return im;
  };
  FACADE.parkgate = (w, h, o) => {   // the park entrance: two brick pillars and an arch with the park's name
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    for (const px0 of [0, W - 16]) { R(im, px0, 16, 16, H - 16, CT.brick); for (let y = 18; y < H; y += 4) HL(im, px0, y, 16, CT.brickD); VL(im, px0, 16, H - 16, CT.brickL); R(im, px0, 14, 16, 3, CT.cream); }
    for (let x = 16; x < W - 16; x++) { const t = (x - 16) / (W - 33), y = Math.round(22 - Math.sin(t * Math.PI) * 5); R(im, x, y, 1, 6, CT.choc); P(im, x, y, CT.chocL); }
    const s = o.sign || "HERSHEYPARK", tw = textWidth(s) + 10; R(im, (W >> 1) - (tw >> 1), 0, tw, 13, CT.choc); HL(im, (W >> 1) - (tw >> 1), 0, tw, CT.chocL); HL(im, (W >> 1) - (tw >> 1), 12, tw, CT.chocD);
    text(im, s, (W >> 1) - (textWidth(s) >> 1), 1, CT.cream); for (const x of [(W >> 1) - (tw >> 1) + 2, (W >> 1) + (tw >> 1) - 4]) { P(im, x, 5, "#f8d040"); P(im, x + 1, 6, "#f8d040"); }
    R(im, 16, H - 20, W - 32, 2, "#3a3a44"); for (let x = 18; x < W - 16; x += 5) VL(im, x, H - 18, 18, "#5a5a66");
    R(im, dx, H - 20, 16, 20, "#e8d8b0");
    return im;
  };
  FACADE.firstaid = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w), roofH = Math.round(H * 0.38);
    R(im, 2, roofH, W - 4, H - roofH, "#f4f4f4"); for (let y = roofH + 6; y < H; y += 6) HL(im, 2, y, W - 4, "#e0e4ec");
    for (let y = 0; y < roofH; y++) { const inset = Math.max(0, Math.round((roofH - y) * 0.7) - 3); HL(im, inset, y, W - inset * 2, y % 3 ? "#3a9a6a" : "#2e7a54"); }
    R(im, (W >> 1) - 26, roofH + 2, 52, 10, "#2e7a54"); text(im, "FIRST AID", (W >> 1) - (textWidth("FIRST AID") >> 1), roofH + 2, "#ffffff");
    R(im, 7, roofH + 17, 3, 9, "#3a9a6a"); R(im, 5, roofH + 20, 7, 3, "#3a9a6a");
    R(im, dx + 1, H - 18, 14, 18, "#3a5a4a"); R(im, dx + 2, H - 17, 12, 17, "#b8e0cc"); VL(im, dx + 8, H - 17, 17, "#3a5a4a");
    return im;
  };
  FACADE.booth = (w, h, o) => {   // a midway game booth with a striped awning
    const W = w * 16, H = h * 16, im = mk(W, H), c1 = o.c1 || "#e85a4a", c2 = o.c2 || "#f4f4f4";
    R(im, 2, 14, W - 4, H - 14, "#c89a68"); for (let x = 2; x < W - 2; x += 6) VL(im, x, 14, H - 14, "#a87448");
    R(im, 4, 18, W - 8, H - 28, "#3a2a20");
    for (let i = 0; i < (W - 12) / 6; i++) { const px0 = 6 + i * 6; R(im, px0, 20, 4, 5, ["#f8d040", "#88e088", "#e86bd0", "#5aa0e8"][i % 4]); P(im, px0 + 1, 21, "#1a1a20"); P(im, px0 + 2, 21, "#1a1a20"); }
    R(im, 2, H - 10, W - 4, 10, "#e8d8b0"); HL(im, 2, H - 10, W - 4, "#ffffff"); HL(im, 2, H - 1, W - 4, "#a89070");
    for (let x = 0; x < W; x++) { const s = Math.floor(x / 6) % 2 ? c1 : c2; R(im, x, 2, 1, 10, s); if (x % 6 === 3) P(im, x, 12, s); }
    HL(im, 0, 2, W, "#ffffff");
    if (o.sign) { R(im, (W >> 1) - (textWidth(o.sign) >> 1) - 2, 4, textWidth(o.sign) + 4, 9, "#f4ecd8"); text(im, o.sign, (W >> 1) - (textWidth(o.sign) >> 1), 3, "#3a2414"); }
    return im;
  };
  FACADE.carousel = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H), cx = W >> 1;
    for (let j = 0; j < 18; j++) { const hw = Math.round((j + 2) / 20 * (W / 2)); for (let x = cx - hw; x < cx + hw; x++) P(im, x, j, Math.floor((x - cx + 64) / 6) % 2 ? "#e85a4a" : "#f4ecd8"); }
    HL(im, 0, 18, W, "#c8a040"); HL(im, 0, 19, W, "#f0d070"); P(im, cx, 0, "#f8d040");
    for (let x = 6; x < W - 4; x += 12) { VL(im, x, 20, H - 26, "#f0d070"); const hy = 24 + (x % 24 ? 6 : 0); R(im, x - 3, hy, 7, 4, "#f4f4f4"); R(im, x + 3, hy - 3, 2, 4, "#f4f4f4"); P(im, x + 4, hy - 3, "#1a1a20"); R(im, x - 3, hy + 4, 1, 3, "#f4f4f4"); R(im, x + 2, hy + 4, 1, 3, "#f4f4f4"); }
    R(im, 2, H - 6, W - 4, 6, "#a87448"); HL(im, 2, H - 6, W - 4, "#c89a68");
    return im;
  };


  /* ======================= the farm, the beanstalk and SkyBlock ======================= */
  // SkyBlock is blocky on purpose: little islands of grass and dirt floating in the sky, like the Minecraft world BAC beat
  const SKY = "#a8d8f8";
  const blocky = (im, base, cols, seed, n) => { R(im, 0, 0, 16, 16, base); for (let i = 0; i < (n || 14); i++) { const x = ((hash(i, 1, seed) * 8) | 0) * 2, y = ((hash(1, i, seed) * 8) | 0) * 2; R(im, x, y, 2, 2, cols[i % cols.length]); } };
  addTile("sb_cloud", im => { R(im, 0, 0, 16, 16, "#f4f8ff"); for (const [x, y] of [[2, 3], [9, 2], [5, 9], [12, 10]]) { R(im, x, y, 4, 2, "#ffffff"); HL(im, x, y + 2, 4, "#d8e8f8"); } });
  addTile("sb_grass", im => blocky(im, "#6aa84f", ["#5a9a40", "#7aba5a", "#5a9a40"], 71));
  addTile("sb_tall", (im, f) => { blocky(im, "#6aa84f", ["#5a9a40", "#7aba5a"], 72, 8);
    for (const [x, y] of [[2, 4], [7, 2], [11, 6], [4, 10], [10, 11], [13, 1]]) { const s = f ? 1 : 0; VL(im, x + s, y, 4, "#3a7a30"); VL(im, x + 1, y + 1, 3, "#4a8a3a"); P(im, x + s, y - 1, "#8aca6a"); } });
  addTile("sb_dirt", im => blocky(im, "#8a5a34", ["#7a4a28", "#9a6a40", "#6a3e20"], 73));
  addTile("sb_sand", im => blocky(im, "#e8d8a0", ["#d8c890", "#f0e4b4"], 74, 10));
  addTile("sb_cobble", im => { R(im, 0, 0, 16, 16, "#8a8a90");
    for (const [x, y, w, h] of [[0, 0, 6, 5], [6, 0, 5, 4], [11, 0, 5, 6], [0, 5, 4, 5], [4, 4, 7, 6], [11, 6, 5, 5], [0, 10, 7, 6], [7, 10, 5, 6], [12, 11, 4, 5]]) { R(im, x + 1, y + 1, w - 1, h - 1, "#9a9aa0"); HL(im, x, y, w, "#6a6a70"); VL(im, x, y, h, "#6a6a70"); P(im, x + 1, y + 1, "#b4b4ba"); } });
  addTile("sb_boulder", im => { blit(im, A.tile("sb_cobble"), 0, 0); R(im, 1, 1, 14, 13, "#9a9aa0");
    for (const [x, y, w, h] of [[1, 1, 6, 5], [7, 1, 8, 4], [1, 6, 5, 4], [6, 5, 9, 5], [1, 10, 8, 4], [9, 10, 6, 4]]) { R(im, x, y, w, h, "#a4a4aa"); HL(im, x, y, w, "#c8c8ce"); HL(im, x, y + h - 1, w, "#7a7a80"); }
    R(im, 1, 14, 14, 2, "#4a4a50"); VL(im, 0, 1, 15, "#4a4a50"); VL(im, 15, 1, 15, "#4a4a50"); HL(im, 1, 0, 14, "#4a4a50"); });
  addTile("sb_hole", (im, f) => { R(im, 0, 0, 16, 16, SKY); R(im, 0, 0, 16, 3, "#5a7a9a"); HL(im, 0, 3, 16, "#7a9aba"); R(im, 3 + f, 9, 6, 2, "#ffffff"); R(im, 4 + f, 8, 3, 1, "#ffffff");
    for (const x of [0, 15]) VL(im, x, 0, 16, "#6a6a70"); });
  addTile("sb_side", im => { R(im, 0, 0, 16, 16, SKY);   // the underside of a floating island
    R(im, 0, 0, 16, 3, "#5a9a40"); HL(im, 0, 3, 16, "#3a7a30");
    R(im, 0, 4, 16, 5, "#8a5a34"); for (let i = 0; i < 5; i++) R(im, ((hash(i, 2, 75) * 7) | 0) * 2, 4 + ((hash(2, i, 75) * 2) | 0) * 2, 2, 2, "#6a3e20");
    for (let x = 0; x < 16; x++) { const d = 9 + ((hash(x >> 1, 4, 76) * 5) | 0); R(im, x, 9, 1, d - 9, x % 4 < 2 ? "#8a8a90" : "#7a7a80"); P(im, x, d - 1, "#5a5a60"); } });
  addTile("sb_lava", (im, f) => { R(im, 0, 0, 16, 16, "#e8601a"); for (let i = 0; i < 9; i++) { const x = ((hash(i, 3 + f, 77) * 8) | 0) * 2, y = ((hash(3 + f, i, 77) * 8) | 0) * 2; R(im, x, y, 2 + (i % 2) * 2, 2, i % 3 ? "#f8a030" : "#f8e070"); } });
  addTile("sb_water", (im, f) => { R(im, 0, 0, 16, 16, "#3a6ad8"); for (let i = 0; i < 6; i++) { const x = ((hash(i, 5 + f, 78) * 8) | 0) * 2, y = ((hash(5 + f, i, 78) * 8) | 0) * 2; R(im, x, y, 4, 1, "#6a9af0"); } });
  addTile("sb_gen", (im, f) => { blit(im, A.tile("sb_cobble"), 0, 0); R(im, 0, 0, 5, 16, f ? "#f8a030" : "#e8601a"); P(im, 1, 3, "#f8e070"); P(im, 3, 9, "#f8e070"); R(im, 11, 0, 5, 16, "#3a6ad8"); HL(im, 12, 4 + f, 3, "#6a9af0"); HL(im, 12, 11 - f, 3, "#6a9af0"); VL(im, 5, 0, 16, "#4a4a50"); VL(im, 10, 0, 16, "#4a4a50"); });
  addTile("sb_chest", im => { blit(im, A.tile("sb_grass"), 0, 0); R(im, 1, 3, 14, 12, "#2a1a10"); R(im, 2, 4, 12, 10, "#a8743a"); R(im, 2, 4, 12, 4, "#8a5a28"); HL(im, 2, 8, 12, "#2a1a10"); HL(im, 2, 4, 12, "#c8945a"); R(im, 7, 7, 2, 3, "#c8ccd4"); P(im, 7, 9, "#5a5e68"); for (let y = 10; y < 14; y += 2) HL(im, 3, y, 10, "#9a6630"); });
  addTile("sb_cactus", im => { blit(im, A.tile("sb_sand"), 0, 0); R(im, 3, 1, 10, 15, "#2e7a2e"); R(im, 4, 1, 8, 15, "#3a9a3a"); for (let x = 5; x < 12; x += 3) VL(im, x, 2, 13, "#2e7a2e"); HL(im, 3, 1, 10, "#5aba4a"); for (const [x, y] of [[2, 4], [13, 7], [2, 10], [13, 12]]) P(im, x, y, "#1a3a1a"); });
  addTile("sb_plank", im => { R(im, 0, 0, 16, 16, "#b8945a"); for (let y = 3; y < 16; y += 4) HL(im, 0, y, 16, "#8a6a3a"); for (let r = 0; r < 4; r++) VL(im, [3, 11, 7, 14][r], r * 4, 3, "#8a6a3a"); P(im, 5, 1, "#c8a46a"); P(im, 12, 9, "#c8a46a"); });
  addTile("sb_flower", im => { blit(im, A.tile("sb_grass"), 0, 0); for (const [x, y, c] of [[4, 5, "#f8d030"], [11, 9, "#e8302c"]]) { VL(im, x, y + 1, 4, "#3a7a30"); R(im, x - 1, y - 1, 3, 2, c); P(im, x, y - 2, c); } });
  addTile("sb_portal", (im, f) => { R(im, 0, 0, 16, 16, "#1a1028"); R(im, 0, 0, 16, 2, "#2a1a40"); R(im, 3, 2, 10, 14, "#6a2ab8"); for (let i = 0; i < 6; i++) R(im, 3 + ((hash(i, 6 + f, 79) * 5) | 0) * 2, 2 + ((hash(6 + f, i, 79) * 7) | 0) * 2, 2, 2, i % 2 ? "#9a5ae8" : "#c88af8"); });
  // the farm
  addTile("gf_soil", im => { R(im, 0, 0, 16, 16, "#7a4e2c"); for (let y = 1; y < 16; y += 4) { HL(im, 0, y, 16, "#5a3418"); HL(im, 0, y + 1, 16, "#9a6a40"); } });
  const crop = (im, f, fruit) => { blit(im, A.tile("gf_soil"), 0, 0);
    for (const x of [1, 6, 11]) for (const y of [0, 8]) { const s = f && (x + y) % 2 ? 1 : 0; VL(im, x + 2, y + 2, 5, "#3a7a30"); R(im, x + s, y + 1, 3, 3, "#5aaa48"); R(im, x + 3 - s, y + 3, 2, 2, "#4a9a3c"); P(im, x + 1 + s, y + 1, "#8ad070"); if (fruit) { P(im, x + 4, y + 4, fruit); P(im, x, y + 5, fruit); } } };
  addTile("gf_crop", (im, f) => crop(im, f, null));
  addTile("gf_berry", (im, f) => crop(im, f, "#e83a5a"));
  addTile("gf_fence", im => { blit(im, A.tile("grass1"), 0, 0); HL(im, 0, 6, 16, "#8a5a30"); HL(im, 0, 7, 16, "#6a4020"); HL(im, 0, 11, 16, "#8a5a30"); HL(im, 0, 12, 16, "#6a4020"); for (const x of [2, 12]) { R(im, x, 3, 2, 12, "#9a6a3a"); P(im, x, 3, "#b88a5a"); } });
  addTile("gf_plot", im => { R(im, 0, 0, 16, 16, "#5a3418"); for (let i = 0; i < 10; i++) P(im, (hash(i, 8, 80) * 16) | 0, (hash(8, i, 80) * 16) | 0, i % 2 ? "#7a4e2c" : "#3e2410"); });
  addTile("gf_hay", im => { blit(im, A.tile("grass1"), 0, 0); R(im, 1, 3, 14, 12, "#d8b048"); for (let y = 5; y < 14; y += 3) HL(im, 1, y, 14, "#b8902a"); HL(im, 1, 3, 14, "#f0d070"); VL(im, 5, 3, 12, "#8a6a20"); VL(im, 10, 3, 12, "#8a6a20"); });
  addTile("gf_scare", im => { blit(im, A.tile("grass1"), 0, 0); VL(im, 7, 4, 12, "#6a4020"); VL(im, 8, 4, 12, "#8a5a30"); HL(im, 2, 7, 12, "#6a4020"); R(im, 5, 6, 6, 6, "#f0a04b"); R(im, 6, 1, 4, 4, "#e8d098"); R(im, 4, 0, 8, 2, "#c89a48"); P(im, 6, 2, "#1a1a20"); P(im, 9, 2, "#1a1a20"); text(im, "B", 6, 4, "#3a2a1a"); });
  // the beanstalk
  addTile("bs_stalk", (im, f) => { R(im, 0, 0, 16, 16, SKY); R(im, 2, 0, 12, 16, "#3a8a30"); R(im, 3, 0, 4, 16, "#5aaa48"); VL(im, 4, 0, 16, "#7aca5a"); for (let y = (f * 4) % 8; y < 16; y += 8) { HL(im, 8, y, 5, "#2e6a24"); P(im, 7, y + 1, "#2e6a24"); } VL(im, 2, 0, 16, "#245a1c"); VL(im, 13, 0, 16, "#245a1c"); });
  addTile("bs_leaf", im => { R(im, 0, 0, 16, 16, SKY); for (let j = 0; j < 14; j++) { const w = Math.round(Math.sin((j + 1) / 15 * Math.PI) * 8); HL(im, 8 - w, j + 1, w * 2, j < 7 ? "#5aaa48" : "#4a9a3c"); } VL(im, 8, 1, 14, "#2e6a24"); for (let k = 2; k < 13; k += 3) { P(im, 7, k, "#2e6a24"); P(im, 9, k + 1, "#2e6a24"); } });
  addTile("bs_vine", (im, f) => { R(im, 0, 0, 16, 16, "#4a9a3c"); for (let y = 0; y < 16; y += 4) { HL(im, 0, y, 16, "#3a8a30"); P(im, (y * 3 + f * 2) % 16, y + 2, "#7aca5a"); } VL(im, 0, 0, 16, "#2e6a24"); VL(im, 15, 0, 16, "#2e6a24"); });
  // Gym 7: giraffe facts and dinosaur bones
  addTile("j7_floor", im => { R(im, 0, 0, 16, 16, "#9a948a"); for (const [x, y, w] of [[0, 0, 8], [8, 0, 8], [4, 8, 8], [12, 8, 4], [0, 8, 4]]) { HL(im, x, y, w, "#7a746a"); VL(im, x, y, 8, "#7a746a"); P(im, x + 1, y + 1, "#b4aea4"); } });
  addTile("j7_wT", im => { blit(im, A.tile("sb_cobble"), 0, 0); for (let i = 0; i < 6; i++) R(im, ((hash(i, 9, 81) * 8) | 0) * 2, ((hash(9, i, 81) * 6) | 0) * 2, 2, 2, "#5a8a40"); R(im, 0, 13, 16, 3, "#6a4a2a"); HL(im, 0, 13, 16, "#8a6a3a"); });
  addTile("j7_wB", im => { R(im, 0, 0, 16, 16, "#7a7a80"); for (let y = 0; y < 12; y += 4) for (let x = (y >> 2) % 2 * 4; x < 16; x += 8) R(im, x + 1, y + 1, 6, 2, "#8a8a90"); R(im, 0, 12, 16, 4, "#5a5a60"); HL(im, 0, 12, 16, "#9a9aa0"); });
  addTile("j7_gate", im => { blit(im, A.tile("j7_floor"), 0, 0); for (const x of [1, 6, 11]) { R(im, x, 2, 4, 13, "#a8743a"); HL(im, x, 2, 4, "#c8945a"); VL(im, x + 3, 2, 13, "#7a4e24"); } HL(im, 0, 5, 16, "#6a4020"); HL(im, 0, 11, 16, "#6a4020"); });
  addTile("j7_quiz", (im, f) => { blit(im, A.tile("j7_floor"), 0, 0); R(im, 2, 1, 12, 14, "#3a3a44"); R(im, 3, 2, 10, 7, f ? "#78e078" : "#58c058"); text(im, "?", 6, 1, "#1a3a1a"); R(im, 4, 11, 3, 2, "#e85a4a"); R(im, 9, 11, 3, 2, "#5aa0e8"); });
  addTile("j7_fossil", im => { blit(im, A.tile("j7_floor"), 0, 0); R(im, 1, 12, 14, 3, "#6a4a2a"); HL(im, 1, 12, 14, "#8a6a3a");
    const B = "#f0e8d0"; HL(im, 3, 6, 9, B); for (let x = 4; x < 12; x += 2) VL(im, x, 6, 4, B); R(im, 11, 3, 4, 3, B); P(im, 13, 4, "#3a3a44"); VL(im, 4, 9, 3, B); VL(im, 10, 9, 3, B); P(im, 2, 5, B); P(im, 1, 4, B); });
  addTile("j7_giraffeT", im => { blit(im, A.tile("j7_floor"), 0, 0); const Y = "#e8b848", S = "#a8682a";
    R(im, 6, 4, 4, 12, Y); R(im, 6, 1, 6, 4, Y); P(im, 7, 0, S); P(im, 10, 0, S); P(im, 10, 2, "#1a1a20"); R(im, 11, 3, 2, 2, "#d8a038"); for (const [x, y] of [[7, 6], [8, 9], [6, 12], [8, 14]]) R(im, x, y, 2, 2, S); });
  addTile("j7_giraffeB", im => { blit(im, A.tile("j7_floor"), 0, 0); const Y = "#e8b848", S = "#a8682a";
    R(im, 3, 0, 10, 8, Y); R(im, 6, 0, 4, 2, Y); for (const [x, y] of [[4, 2], [8, 1], [10, 4], [5, 5]]) R(im, x, y, 2, 2, S); for (const x of [3, 5, 10, 12]) R(im, x, 8, 1, 7, Y); R(im, 2, 15, 12, 1, "#6a4a2a"); });

  FACADE.beanstalk = (w, h, o) => {   // a beanstalk so tall it goes right off the top of the world
    const W = w * 16, H = h * 16, im = mk(W, H), cx = W >> 1;
    for (let y = 0; y < H; y++) { const sway = Math.round(Math.sin(y / 14) * 3); R(im, cx - 7 + sway, y, 14, 1, "#3a8a30"); R(im, cx - 6 + sway, y, 4, 1, "#5aaa48"); P(im, cx - 5 + sway, y, "#7aca5a"); P(im, cx - 7 + sway, y, "#245a1c"); P(im, cx + 6 + sway, y, "#245a1c"); if (y % 9 === 0) HL(im, cx + sway, y, 5, "#2e6a24"); }
    for (let k = 0; k < 6; k++) { const ly = 12 + k * ((H - 30) / 6), side = k % 2 ? 1 : -1, lx = cx + side * 10;
      for (let j = 0; j < 9; j++) { const ww = Math.round(Math.sin((j + 1) / 10 * Math.PI) * 7); HL(im, lx - ww + side * 2, Math.round(ly) + j, ww * 2, j < 4 ? "#5aaa48" : "#4a9a3c"); } HL(im, Math.min(lx, cx), Math.round(ly) + 4, 10, "#2e6a24"); }
    for (let j = 0; j < 14; j++) for (let i = 0; i < W; i++) { const d = Math.abs(i - cx) / (W / 2); if ((hash(i, j, 82) * 1.4 - d) > j / 18) P(im, i, j, j < 7 ? "#ffffff" : "#eef6ff"); }   // clouds at the top
    R(im, cx - 10, H - 6, 20, 6, "#5a3418"); for (let i = 0; i < 6; i++) VL(im, cx - 9 + i * 3, H - 8, 4, "#245a1c");
    R(im, cx - 4, H - 14, 8, 10, "#2e6a24"); R(im, cx - 3, H - 13, 6, 9, "#1e4a18");   // the way up
    return im;
  };
  FACADE.sbtree = (w, h) => {   // a blocky oak tree, like the one on the starting island
    const W = w * 16, H = h * 16, im = mk(W, H), cx = W >> 1;
    R(im, cx - 4, H - 20, 8, 20, "#6a4a2a"); for (let y = H - 20; y < H; y += 3) HL(im, cx - 4, y, 8, "#5a3a1e"); VL(im, cx - 4, H - 20, 20, "#8a6a3a");
    R(im, 2, 2, W - 4, H - 22, "#3a7a28"); for (let i = 0; i < 40; i++) R(im, 2 + ((hash(i, 10, 83) * (W - 6) / 2) | 0) * 2, 2 + ((hash(10, i, 83) * (H - 24) / 2) | 0) * 2, 2, 2, i % 3 ? "#4a8a34" : "#2e6a20");
    R(im, 6, 0, W - 12, 3, "#4a8a34"); HL(im, 2, H - 21, W - 4, "#245a1c");
    return im;
  };
  FACADE.jaxhut = (w, h, o) => {   // Jaxosaurus's gym: a cobblestone hut with a giraffe poking its head out of the roof
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w), roofH = 30;
    const cob = mk(16, 16); blit(cob, A.tile("sb_cobble"), 0, 0); for (let y = roofH; y < H; y += 16) for (let x = 0; x < W; x += 16) blit(im, cob, x, y);
    for (let y = 12; y < roofH; y++) { const inset = Math.max(0, Math.round((roofH - y) * 1.2) - 10); HL(im, inset, y, W - inset * 2, (y >> 1) % 2 ? "#a8743a" : "#8a5a28"); }
    const gx = W - 22, Y = "#e8b848", S = "#a8682a";
    R(im, gx, 4, 6, 20, Y); R(im, gx - 2, 0, 10, 6, Y); P(im, gx - 1, -1 + 1, S); P(im, gx + 6, 0, S); P(im, gx, 2, "#1a1a20"); R(im, gx - 3, 3, 2, 2, "#d8a038"); for (const [x, y] of [[1, 8], [3, 13], [1, 18]]) R(im, gx + x, y, 2, 2, S);
    R(im, 8, roofH + 3, 26, 10, "#f4ecd8"); text(im, "GYM", 21 - (textWidth("GYM") >> 1), roofH + 3, "#5a3a1a");
    R(im, dx, H - 22, 16, 22, "#3a2414"); R(im, dx + 1, H - 21, 14, 21, "#a8743a"); for (let y = H - 19; y < H; y += 4) HL(im, dx + 1, y, 14, "#8a5a28"); P(im, dx + 12, H - 10, "#c8ccd4");
    return im;
  };
  FACADE.blimp = (w, h, o) => {   // Team Terrible's blimp, tied to the dock
    const W = w * 16, H = h * 16, im = mk(W, H), cy = 18;
    for (let j = -16; j <= 16; j++) { const hw = Math.round(Math.sqrt(1 - (j / 17) ** 2) * (W / 2 - 4)); HL(im, (W >> 1) - hw, cy + j, hw * 2, j < -8 ? "#8a5ac8" : j < 6 ? "#6a3aa8" : "#4a2a7a"); }
    R(im, W - 10, cy - 10, 8, 20, "#4a2a7a"); R(im, W - 6, cy - 14, 4, 28, "#3a1e5a");
    R(im, (W >> 1) - 6, cy - 9, 12, 3, "#f0d070"); R(im, (W >> 1) - 2, cy - 6, 4, 14, "#f0d070");   // the big T
    R(im, (W >> 1) - 16, cy + 16, 32, 10, "#3a2a40"); for (let x = (W >> 1) - 13; x < (W >> 1) + 14; x += 7) R(im, x, cy + 18, 4, 4, "#f8e8a0");
    VL(im, 6, cy + 6, H - cy - 6, "#c8b898"); R(im, 2, H - 8, 10, 8, "#6a4a2a"); HL(im, 2, H - 8, 10, "#8a6a3a");
    return im;
  };
  FACADE.seedshop = (w, h, o) => {
    const W = w * 16, H = h * 16, im = mk(W, H);
    R(im, 2, 14, W - 4, H - 14, "#a87448"); for (let x = 2; x < W - 2; x += 5) VL(im, x, 14, H - 14, "#8a5a30");
    for (let i = 0; i < (W - 8) / 8; i++) { const x = 4 + i * 8; R(im, x, H - 14, 6, 10, "#6a4020"); R(im, x + 1, H - 13, 4, 4, ["#e83a5a", "#f8d030", "#7ac848", "#f08a30"][i % 4]); }
    for (let x = 0; x < W; x++) { const s = Math.floor(x / 6) % 2 ? "#5aaa48" : "#f4f4f4"; R(im, x, 2, 1, 10, s); if (x % 6 === 3) P(im, x, 12, s); }
    const s = o.sign || "SEEDS"; R(im, (W >> 1) - (textWidth(s) >> 1) - 2, 3, textWidth(s) + 4, 8, "#f4ecd8"); text(im, s, (W >> 1) - (textWidth(s) >> 1), 2, "#3a5a2a");
    return im;
  };
  FACADE.giantpumpkin = (w, h) => {
    const W = w * 16, H = h * 16, im = mk(W, H), cx = W >> 1, cy = H - 18;
    for (let j = -16; j <= 16; j++) for (let i = -22; i <= 22; i++) { const d = (i * i) / 484 + (j * j) / 256; if (d > 1) continue; const rib = Math.abs(Math.sin((i / 22) * 3 * Math.PI)); P(im, cx + i, cy + j, d > 0.8 ? "#a8481a" : rib < 0.25 ? "#c85a20" : j < -6 ? "#f8a040" : "#e8782a"); }
    R(im, cx - 2, cy - 22, 4, 7, "#5a7a2a"); HL(im, cx - 1, cy - 22, 5, "#7a9a3a"); R(im, cx + 3, cy - 20, 6, 2, "#4a8a2a");
    return im;
  };
  FACADE.giantcarrot = (w, h) => {
    const W = w * 16, H = h * 16, im = mk(W, H), cx = W >> 1;
    for (let k = 0; k < 7; k++) { const a = -1.2 + k * 0.4; for (let r = 0; r < 14; r++) P(im, Math.round(cx + Math.sin(a) * r), Math.round(18 - Math.cos(a) * r), k % 2 ? "#4a9a3c" : "#5aaa48"); }
    for (let y = 18; y < H; y++) { const hw = Math.max(1, Math.round((H - y) / (H - 18) * 9)); HL(im, cx - hw, y, hw * 2, y % 6 < 1 ? "#c8601a" : "#f08a30"); P(im, cx - hw, y, "#f8a850"); }
    R(im, 0, H - 4, W, 4, "#7a4e2c");
    return im;
  };


  /* ======================= Timrek's Lab and PVPHQ ======================= */
  // the Lab: purple steel, blinking servers, Team Terrible's T on everything
  const TL = { floor: "#5a5a6a", floorD: "#4a4a58", floorL: "#6a6a7a", wall: "#3a2a4a", wallL: "#5a3a6a", trim: "#c8a040", glow: "#78f0a8", red: "#e84848" };
  addTile("tl_floor", im => { R(im, 0, 0, 16, 16, TL.floor); HL(im, 0, 0, 16, TL.floorL); VL(im, 0, 0, 16, TL.floorL); HL(im, 0, 15, 16, TL.floorD); VL(im, 15, 0, 16, TL.floorD); P(im, 2, 2, "#8a8a9a"); P(im, 13, 2, "#8a8a9a"); P(im, 2, 13, "#8a8a9a"); P(im, 13, 13, "#8a8a9a"); });
  addTile("tl_logo", im => { blit(im, A.tile("tl_floor"), 0, 0); R(im, 3, 3, 10, 2, "#8a5ac8"); R(im, 7, 5, 2, 8, "#8a5ac8"); P(im, 3, 3, "#b88af0"); });
  addTile("tl_wT", im => { R(im, 0, 0, 16, 16, TL.wall); HL(im, 0, 0, 16, TL.trim); HL(im, 0, 1, 16, "#f0d070"); for (let x = 3; x < 16; x += 8) { R(im, x, 4, 3, 7, "#2a1e38"); P(im, x + 1, 5, TL.glow); } R(im, 0, 13, 16, 3, "#2a1e38"); HL(im, 0, 13, 16, TL.wallL); });
  addTile("tl_wB", im => { R(im, 0, 0, 16, 16, "#4a3a5a"); for (let x = 0; x < 16; x += 4) VL(im, x, 0, 12, "#3a2a4a"); R(im, 0, 12, 16, 4, "#2a1e38"); HL(im, 0, 12, 16, TL.trim); });
  addTile("tl_server", (im, f) => { R(im, 0, 0, 16, 16, "#1e1e28"); R(im, 1, 0, 14, 16, "#2a2a38"); for (let y = 1; y < 15; y += 3) { HL(im, 2, y, 12, "#3a3a4a"); P(im, 3 + ((y + f * 5) % 9), y + 1, (y + f) % 3 ? TL.glow : "#f8d040"); P(im, 12, y + 1, (y * 7 + f) % 4 ? "#3a6ae8" : TL.red); } });
  addTile("tl_desk", (im, f) => { blit(im, A.tile("tl_floor"), 0, 0); R(im, 1, 6, 14, 8, "#3a3a4a"); HL(im, 1, 6, 14, "#5a5a6a"); R(im, 3, 1, 10, 7, "#1e1e28"); R(im, 4, 2, 8, 5, f ? "#3a8a5a" : "#2a7a4a"); HL(im, 5, 3, 5, TL.glow); HL(im, 5, 5, 3, TL.glow); });
  addTile("tl_crate", im => { blit(im, A.tile("tl_floor"), 0, 0); blit(im, A.tile("sb_cobble"), 0, 0); R(im, 0, 0, 16, 2, "#6a4a2a"); R(im, 0, 14, 16, 2, "#6a4a2a"); VL(im, 0, 0, 16, "#6a4a2a"); VL(im, 15, 0, 16, "#6a4a2a"); });
  addTile("tl_relay", (im, f) => { blit(im, A.tile("tl_floor"), 0, 0); R(im, 2, 0, 12, 15, "#2a2a38"); R(im, 3, 1, 10, 6, "#1e1e28"); R(im, 4, 2, 8, 4, f ? TL.red : "#b83030"); R(im, 6, 9, 4, 5, "#5a5a6a"); R(im, 7, 8, 2, 3, "#c8ccd4"); });
  addTile("tl_relayOff", im => { blit(im, A.tile("tl_floor"), 0, 0); R(im, 2, 0, 12, 15, "#2a2a38"); R(im, 3, 1, 10, 6, "#1e1e28"); R(im, 4, 2, 8, 4, "#3a3a4a"); R(im, 6, 9, 4, 5, "#5a5a6a"); R(im, 7, 11, 2, 3, "#c8ccd4"); });
  addTile("tl_laser", (im, f) => { blit(im, A.tile("tl_floor"), 0, 0); R(im, 0, 0, 2, 16, "#3a3a4a"); R(im, 14, 0, 2, 16, "#3a3a4a"); for (let y = 2; y < 16; y += 4) { HL(im, 2, y + f, 12, TL.red); HL(im, 2, y + f + 1, 12, "#f88a8a"); } });
  addTile("tl_pod", im => { blit(im, A.tile("tl_floor"), 0, 0); for (let j = -6; j <= 6; j++) { const w = Math.round(Math.sqrt(1 - (j / 7) ** 2) * 6); HL(im, 8 - w, 8 + j, w * 2, j < -2 ? "#c8ccd8" : "#9aa0ac"); } R(im, 5, 5, 6, 3, "#5aa0e8"); P(im, 6, 5, "#d8ecff"); });
  addTile("tl_core", (im, f) => { R(im, 0, 0, 16, 16, "#1e1e28"); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const d = Math.hypot(i - 7.5, j - 7.5); if (d < 7) P(im, i, j, d < 3 + f ? "#f8f8ff" : d < 5 ? "#78f0f8" : "#3a8ac8"); } });
  addTile("tl_note", im => { blit(im, A.tile("tl_floor"), 0, 0); R(im, 3, 4, 10, 9, "#2a2a38"); R(im, 4, 5, 8, 7, "#f4ecd8"); for (let y = 6; y < 11; y += 2) HL(im, 5, y, 5, "#8a7a6a"); });
  // PVPHQ: an arena town built for PvP
  addTile("pv_floor", im => { R(im, 0, 0, 16, 16, "#c8c0b0"); for (let y = 0; y < 16; y += 8) for (let x = (y >> 3) % 2 * 8; x < 16; x += 16) R(im, x, y, 8, 8, "#b8b0a0"); HL(im, 0, 0, 16, "#d8d0c0"); });
  addTile("pv_road", im => { R(im, 0, 0, 16, 16, "#5a5a62"); for (let i = 0; i < 8; i++) P(im, (hash(i, 11, 84) * 16) | 0, (hash(11, i, 84) * 16) | 0, i % 2 ? "#6a6a72" : "#4a4a52"); });
  addTile("pv_sand", im => { R(im, 0, 0, 16, 16, "#d8c08a"); for (let i = 0; i < 10; i++) P(im, (hash(i, 12, 85) * 16) | 0, (hash(12, i, 85) * 16) | 0, i % 2 ? "#c8b07a" : "#e8d09a"); });
  addTile("pv_obsid", im => { R(im, 0, 0, 16, 16, "#1e1428"); for (let i = 0; i < 7; i++) R(im, ((hash(i, 13, 86) * 7) | 0) * 2, ((hash(13, i, 86) * 7) | 0) * 2, 2, 2, i % 2 ? "#3a2a5a" : "#2a1e40"); HL(im, 0, 0, 16, "#4a3a6a"); });
  addTile("pv_banner", (im, f) => { blit(im, A.tile("pv_obsid"), 0, 0); R(im, 4, 1, 8, 12, "#c83a3a"); R(im, 5 + f, 13, 2, 2, "#c83a3a"); R(im, 9 - f, 13, 2, 2, "#c83a3a"); R(im, 6, 4, 4, 4, "#f0d070"); P(im, 7, 5, "#c83a3a"); P(im, 8, 6, "#c83a3a"); });
  const kb = (im, dir) => { blit(im, A.tile("pv_sand"), 0, 0); R(im, 1, 1, 14, 14, "#5a8ac8"); R(im, 2, 2, 12, 12, "#7aaae8");
    const pts = { up: [[7, 3], [6, 4], [8, 4], [5, 5], [9, 5]], down: [[7, 12], [6, 11], [8, 11], [5, 10], [9, 10]], left: [[3, 7], [4, 6], [4, 8], [5, 5], [5, 9]], right: [[12, 7], [11, 6], [11, 8], [10, 5], [10, 9]] }[dir];
    for (const [x, y] of pts) R(im, x, y, 2, 2, "#ffffff"); if (dir === "up" || dir === "down") R(im, 7, 5, 2, 6, "#ffffff"); else R(im, 5, 7, 6, 2, "#ffffff"); };
  addTile("pv_kbU", im => kb(im, "up")); addTile("pv_kbD", im => kb(im, "down")); addTile("pv_kbL", im => kb(im, "left")); addTile("pv_kbR", im => kb(im, "right"));
  addTile("pv_stop", im => { blit(im, A.tile("pv_sand"), 0, 0); R(im, 2, 2, 12, 12, "#c8a040"); R(im, 3, 3, 10, 10, "#e8c860"); R(im, 6, 6, 4, 4, "#c8a040"); });

  FACADE.labdock = (w, h, o) => {   // the Lab, seen from the hangar side: steel, a big T, glowing windows
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 10, W, H - 10, "#3a2a4a"); for (let y = 14; y < H; y += 6) HL(im, 0, y, W, "#2a1e38"); R(im, 0, 6, W, 6, "#5a3a6a"); HL(im, 0, 6, W, "#8a5ac8");
    for (let x = 6; x < W - 8; x += 14) { if (Math.abs(x - dx) < 18) continue; R(im, x, 18, 8, 8, "#1e1e28"); R(im, x + 1, 19, 6, 6, "#78f0a8"); }
    R(im, (W >> 1) - 9, 0, 18, 4, "#f0d070"); R(im, (W >> 1) - 3, 0, 6, 16, "#f0d070");
    R(im, dx, H - 20, 16, 20, "#1e1e28"); R(im, dx + 1, H - 19, 14, 19, "#5a5a6a"); VL(im, dx + 8, H - 19, 19, "#3a3a4a"); P(im, dx + 6, H - 10, "#e84848"); P(im, dx + 10, H - 10, "#e84848");
    return im;
  };
  FACADE.pvparena = (w, h, o) => {   // the PVPHQ arena: obsidian walls, red banners, a crown over the door
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    const ob = mk(16, 16); blit(ob, A.tile("pv_obsid"), 0, 0); for (let y = 8; y < H; y += 16) for (let x = 0; x < W; x += 16) blit(im, ob, x, y);
    for (let x = 0; x < W; x += 8) R(im, x, 4, 5, 5, "#2a1e40");
    for (const bx of [10, W - 22]) { R(im, bx, 14, 12, 20, "#c83a3a"); R(im, bx + 3, 18, 6, 6, "#f0d070"); R(im, bx, 34, 4, 3, "#c83a3a"); R(im, bx + 8, 34, 4, 3, "#c83a3a"); }
    const s = o.sign || "PVPHQ"; R(im, (W >> 1) - (textWidth(s) >> 1) - 4, 12, textWidth(s) + 8, 11, "#f0d070"); text(im, s, (W >> 1) - (textWidth(s) >> 1), 12, "#2a1e40");
    R(im, dx - 2, H - 24, 20, 24, "#f0d070"); R(im, dx, H - 22, 16, 22, "#2a1e40"); R(im, dx + 2, H - 30, 12, 5, "#f0d070"); for (const k of [0, 5, 10]) P(im, dx + 2 + k, H - 31, "#f0d070");
    return im;
  };
  FACADE.ranked = (w, h, o) => {   // the Ranked Ladder tower
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 4, 0, W - 8, H, "#3a3a4a"); for (let y = 6; y < H - 20; y += 10) for (let x = 8; x < W - 10; x += 8) R(im, x, y, 5, 6, (x + y) % 3 ? "#f8d870" : "#5a5a6a");
    R(im, 2, H - 26, W - 4, 4, "#c83a3a"); const s = "RANKED"; R(im, (W >> 1) - (textWidth(s) >> 1) - 3, H - 36, textWidth(s) + 6, 10, "#1e1e28"); text(im, s, (W >> 1) - (textWidth(s) >> 1), H - 36, "#f0d070");
    R(im, dx, H - 20, 16, 20, "#1e1e28"); R(im, dx + 1, H - 19, 14, 19, "#5a5a6a"); VL(im, dx + 8, H - 19, 19, "#3a3a4a");
    return im;
  };


  /* ======================= the WAC Road and The Call ======================= */
  // the WAC Road: the old We Are Committed hangouts, falling apart
  addTile("wr_ground", im => { R(im, 0, 0, 16, 16, "#8a8070"); for (let i = 0; i < 10; i++) P(im, (hash(i, 14, 87) * 16) | 0, (hash(14, i, 87) * 16) | 0, i % 2 ? "#7a7060" : "#9a9080"); });
  addTile("wr_sign", im => { blit(im, A.tile("wr_ground"), 0, 0); R(im, 7, 9, 2, 7, "#5a4a3a"); R(im, 1, 1, 14, 9, "#6a5a4a"); R(im, 2, 2, 12, 7, "#c8b898"); text(im, "WAC", 3, 0, "#8a3a3a"); P(im, 12, 3, "#6a5a4a"); P(im, 11, 7, "#6a5a4a"); });
  addTile("wr_junk", im => { blit(im, A.tile("wr_ground"), 0, 0); R(im, 2, 6, 7, 8, "#5a5a62"); R(im, 3, 7, 5, 4, "#2a2a32"); P(im, 4, 8, "#3a6a3a"); R(im, 9, 10, 5, 4, "#8a5a3a"); HL(im, 9, 10, 5, "#a87448"); VL(im, 13, 4, 6, "#6a6a72"); });
  // The Call: the league
  addTile("lg_floor", im => { R(im, 0, 0, 16, 16, "#3a4a7a"); R(im, 1, 1, 14, 14, "#4a5a8a"); HL(im, 1, 1, 14, "#6a7aaa"); P(im, 7, 7, "#f0d070"); P(im, 8, 8, "#f0d070"); });
  addTile("lg_wT", im => { R(im, 0, 0, 16, 16, "#2a3460"); HL(im, 0, 0, 16, "#f0d070"); for (let x = 2; x < 16; x += 6) R(im, x, 4, 3, 6, "#66eada"); R(im, 0, 13, 16, 3, "#1e2448"); HL(im, 0, 13, 16, "#cc82f6"); });
  addTile("lg_wB", im => { R(im, 0, 0, 16, 16, "#2a3460"); R(im, 0, 11, 16, 1, "#f0d070"); R(im, 0, 12, 16, 4, "#1e2448"); });
  addTile("lg_door", im => { blit(im, A.tile("lg_wB"), 0, 0); R(im, 3, 0, 10, 16, "#1e1428"); R(im, 4, 1, 8, 15, "#5a3a8a"); VL(im, 8, 1, 15, "#3a2a5a"); P(im, 6, 8, "#f0d070"); P(im, 10, 8, "#f0d070"); });
  addTile("lg_doorOpen", im => { blit(im, A.tile("lg_floor"), 0, 0); R(im, 0, 0, 3, 16, "#2a3460"); R(im, 13, 0, 3, 16, "#2a3460"); });
  addTile("lg_carpet", im => { R(im, 0, 0, 16, 16, "#a8283a"); VL(im, 0, 0, 16, "#f0d070"); VL(im, 15, 0, 16, "#f0d070"); for (let y = 2; y < 16; y += 6) P(im, 7, y, "#e8586a"); });
  addTile("e4_stage", im => { R(im, 0, 0, 16, 16, "#a87448"); for (let y = 3; y < 16; y += 4) HL(im, 0, y, 16, "#8a5a30"); P(im, 5, 1, "#c89a68"); P(im, 12, 9, "#c89a68"); });
  addTile("e4_curtain", (im, f) => { R(im, 0, 0, 16, 16, "#a8202a"); for (let x = 1 + f; x < 16; x += 4) VL(im, x, 0, 16, "#7a1420"); HL(im, 0, 0, 16, "#f0d070"); HL(im, 0, 1, 16, "#c8a040"); });
  addTile("e4_spot", (im, f) => { blit(im, A.tile("e4_stage"), 0, 0); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const d = Math.hypot(i - 7.5, j - 7.5); if (d < 6 + f) { const g = get(im, i, j); if (g) P(im, i, j, [Math.min(255, g[0] + 50), Math.min(255, g[1] + 46), Math.min(255, g[2] + 30)]); } } });
  addTile("e4_cube", im => { blit(im, A.tile("lg_floor"), 0, 0); const C = ["#e83a3a", "#f8f8f8", "#3a6ae8", "#f8d030", "#3ac85a", "#f08a30"]; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) R(im, 2 + i * 4, 2 + j * 4, 3, 3, C[(i + j * 2) % 6]); R(im, 1, 14, 14, 1, "#1e1e28"); });
  addTile("e4_fire", (im, f) => { blit(im, A.tile("lg_floor"), 0, 0); R(im, 3, 11, 10, 4, "#4a4a52"); for (let k = 0; k < 5; k++) { const x = 4 + k * 2, h = 4 + ((k + f) % 3) * 2; R(im, x, 11 - h, 2, h, k % 2 ? "#f8a030" : "#e8601a"); P(im, x, 11 - h, "#f8e070"); } });
  addTile("e4_mask", im => { blit(im, A.tile("lg_floor"), 0, 0); R(im, 4, 2, 8, 10, "#3a3a44"); R(im, 5, 3, 6, 4, "#1e1e28"); R(im, 5, 4, 2, 2, "#88e0e8"); R(im, 9, 4, 2, 2, "#88e0e8"); R(im, 6, 8, 4, 4, "#5a5a62"); P(im, 7, 9, "#2a2a30"); P(im, 8, 10, "#2a2a30"); });
  addTile("ch_logo", im => { R(im, 0, 0, 16, 16, "#2a3460"); R(im, 1, 1, 14, 14, "#66eada"); R(im, 3, 3, 10, 10, "#cc82f6"); text(im, "BAC", 2, 3, "#ffffff"); });
  addTile("hf_floor", (im, f) => { R(im, 0, 0, 16, 16, "#d8c870"); R(im, 1, 1, 14, 14, "#e8d880"); HL(im, 1, 1, 14, "#f8f0b0"); if (f) P(im, 4 + f, 4, "#ffffff"); P(im, 11, 10, "#ffffff"); });
  addTile("hf_machine", (im, f) => { R(im, 0, 0, 16, 16, "#2a3460"); R(im, 1, 1, 14, 10, "#1e1e28"); R(im, 2, 2, 12, 8, f ? "#66eada" : "#56dac8"); text(im, "46", 3, 0, "#2a3460"); R(im, 2, 12, 12, 3, "#cc82f6"); HL(im, 2, 12, 12, "#e8a8f8"); });

  addTile("cv_chasm", (im, f) => { R(im, 0, 0, 16, 16, "#0e0a12"); R(im, 0, 0, 16, 3, "#3a3028"); HL(im, 0, 3, 16, "#241c18"); if (f) P(im, 5, 9, "#2a2230"); P(im, 11, 12, "#2a2230"); });
  addTile("cv_hole", (im, f) => { blit(im, A.tile("cv_chasm"), 0, 0); R(im, 0, 0, 2, 16, "#5a4a3a"); R(im, 14, 0, 2, 16, "#5a4a3a"); P(im, 7 + f, 7, "#4a3a5a"); });
  FACADE.cavemouth = (w, h, o) => {   // a dark opening in the rock
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) P(im, x, y, (hash(x >> 2, y >> 2, 88) * 3 | 0) === 0 ? "#7a6a5a" : (x + y) % 7 ? "#8a7a6a" : "#9a8a7a");
    for (let y = 6; y < H; y++) { const hw = Math.round(Math.sqrt(Math.max(0, 1 - ((H - y) / (H - 6)) ** 2)) * 11) + 2; R(im, dx + 8 - hw, y, hw * 2, 1, y < 9 ? "#3a3028" : "#0e0a12"); }
    return im;
  };
  FACADE.callhq = (w, h, o) => {   // The Call: the BAC League, a big building in BAC colors with the logo up top
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    R(im, 0, 20, W, H - 20, "#2a3460"); for (let y = 24; y < H; y += 8) HL(im, 0, y, W, "#24305a");
    for (let x = 0; x < W; x++) { const t = x / (W - 1), c = [Math.round(102 + (204 - 102) * t), Math.round(234 + (130 - 234) * t), Math.round(218 + (246 - 218) * t)]; R(im, x, 12, 1, 9, c); }
    for (let x = 0; x < W; x += 8) R(im, x, 8, 5, 4, "#2a3460");
    const s = o.sign || "THE CALL"; R(im, (W >> 1) - (textWidth(s) >> 1) - 4, 12, textWidth(s) + 8, 9, "#1e2448"); text(im, s, (W >> 1) - (textWidth(s) >> 1), 11, "#f0d070");
    for (let k = 0; k < 4; k++) { const px = 10 + k * Math.round((W - 30) / 3); R(im, px, 26, 10, H - 26, "#3a4a7a"); HL(im, px, 26, 10, "#5a6aaa"); VL(im, px, 26, H - 26, "#5a6aaa"); }
    R(im, (W >> 1) - 14, 0, 28, 10, "#66eada"); R(im, (W >> 1) - 12, 2, 24, 6, "#cc82f6"); text(im, "BAC", (W >> 1) - (textWidth("BAC") >> 1), 0, "#ffffff");
    R(im, dx - 4, H - 26, 24, 26, "#f0d070"); R(im, dx - 2, H - 24, 20, 24, "#1e1428"); R(im, dx, H - 22, 16, 22, "#5a3a8a"); VL(im, dx + 8, H - 22, 22, "#3a2a5a");
    return im;
  };

  /* ======================= post-game: StumSMP ======================= */
  addTile("smp_path", im => { R(im, 0, 0, 16, 16, "#8a8478"); for (let i = 0; i < 14; i++) { const x = (hash(i, 3, 61) * 15) | 0, y = (hash(3, i, 61) * 15) | 0; R(im, x, y, 2, 2, i % 3 ? "#6e685e" : "#a8a294"); } });
  addTile("smp_wT", im => { R(im, 0, 0, 16, 16, "#7a7a82"); for (let y = 0; y < 16; y += 4) { HL(im, 0, y, 16, "#5a5a62"); for (let x = (y / 4) % 2 ? 0 : 4; x < 16; x += 8) VL(im, x, y, 4, "#5a5a62"); } HL(im, 0, 1, 16, "#9a9aa2"); });
  addTile("smp_wB", im => { blit(im, A.tile("smp_wT"), 0, 0); R(im, 0, 12, 16, 4, "#4a4a52"); HL(im, 0, 12, 16, "#3a3a42"); });
  addTile("smp_torch", (im, f) => { blit(im, A.tile("smp_wB"), 0, 0); R(im, 7, 5, 2, 6, "#8a5a30"); R(im, 6, 2 - f, 4, 3 + f, "#f8a030"); P(im, 7, 2 - f, "#f8e070"); P(im, 8, 3, "#fff4b0"); });
  addTile("smp_floor", im => { R(im, 0, 0, 16, 16, "#9a7a4a"); for (let y = 3; y < 16; y += 4) HL(im, 0, y, 16, "#7a5a30"); for (let y = 0; y < 16; y += 4) VL(im, (y * 5) % 16, y, 3, "#7a5a30"); P(im, 3, 1, "#b8945a"); P(im, 11, 9, "#b8945a"); });
  addTile("smp_carpet", im => { R(im, 0, 0, 16, 16, "#b02a2a"); for (let i = 0; i < 10; i++) P(im, (hash(i, 9, 33) * 16) | 0, (hash(9, i, 33) * 16) | 0, i % 2 ? "#982020" : "#c83a3a"); });
  addTile("smp_throne", im => { blit(im, A.tile("smp_carpet"), 0, 0); R(im, 3, 1, 10, 12, "#f0c040"); R(im, 4, 2, 8, 6, "#4aa3ff"); R(im, 3, 9, 10, 4, "#c89a28"); HL(im, 3, 1, 10, "#f8e070"); R(im, 2, 13, 12, 2, "#8a6a20"); });
  addTile("smp_chest", im => { blit(im, A.tile("smp_floor"), 0, 0); R(im, 2, 4, 12, 10, "#a8743a"); HL(im, 2, 4, 12, "#c8945a"); HL(im, 2, 8, 12, "#5a3a1a"); R(im, 7, 7, 2, 3, "#c8c8d0"); R(im, 2, 13, 12, 1, "#5a3a1a"); });
  addTile("smp_lava", (im, f) => { R(im, 0, 0, 16, 16, "#e8601a"); for (let i = 0; i < 8; i++) { const x = ((hash(i, 2, 77) * 14) | 0), y = ((hash(2, i, 77) * 14 + f * 3) | 0) % 14; R(im, x, y, 3, 2, i % 2 ? "#f8a030" : "#f8d050"); } });
  FACADE.smpcastle = (w, h, o) => {   // Stumberr's castle: cobblestone, battlements, a wooden door and a blue banner
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    const stone = (x0, y0, ww, hh) => { for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + ww; x++) { const v = hash(x >> 2, y >> 2, 19); P(im, x, y, v < 0.25 ? "#6a6a72" : v < 0.6 ? "#7e7e86" : "#94949c"); } for (let y = y0; y < y0 + hh; y += 4) HL(im, x0, y, ww, "#5a5a62"); };
    stone(0, 10, W, H - 10); for (let x = 0; x < W; x += 12) stone(x, 4, 7, 6);
    stone(0, 0, 14, H); stone(W - 14, 0, 14, H); R(im, 0, 0, 14, 2, "#5a5a62"); R(im, W - 14, 0, 14, 2, "#5a5a62");
    for (const tx of [3, W - 11]) { R(im, tx, 14, 8, 10, "#2a2a34"); R(im, tx + 1, 15, 6, 8, "#4aa3ff"); }
    const s = o.sign || "STUMSMP"; R(im, (W >> 1) - (textWidth(s) >> 1) - 3, 12, textWidth(s) + 6, 9, "#2a3a6a"); text(im, s, (W >> 1) - (textWidth(s) >> 1), 11, "#f8f8f8");
    for (const bx of [22, W - 30]) { R(im, bx, 24, 8, 16, "#4aa3ff"); R(im, bx, 24, 8, 2, "#2a6ab8"); P(im, bx + 3, 30, "#f0d070"); P(im, bx + 4, 30, "#f0d070"); P(im, bx + 3, 31, "#f0d070"); P(im, bx + 4, 31, "#f0d070"); }
    R(im, dx - 2, H - 22, 20, 22, "#4a4a52"); R(im, dx, H - 20, 16, 20, "#8a5a30"); for (let y = H - 18; y < H; y += 4) HL(im, dx, y, 16, "#6a4220"); VL(im, dx + 8, H - 20, 20, "#5a3a1a"); P(im, dx + 11, H - 10, "#c8c8d0");
    return im;
  };
  FACADE.dirthut = (w, h, o) => {   // a beginner's dirt house. Everyone's first base.
    const W = w * 16, H = h * 16, im = mk(W, H), dx = doorX(o, w);
    for (let y = 6; y < H; y++) for (let x = 0; x < W; x++) { const v = hash(x >> 2, y >> 2, 41); P(im, x, y, v < 0.3 ? "#7a5232" : v < 0.7 ? "#8a6040" : "#9a6e48"); }
    for (let x = 0; x < W; x++) for (let y = 0; y < 8; y++) { const v = hash(x >> 2, y >> 2, 42); P(im, x, y, y < 3 ? (v < 0.5 ? "#5aa83a" : "#6ab84a") : (v < 0.4 ? "#7a5232" : "#8a6040")); }
    R(im, 6, 14, 8, 8, "#3a2a1a"); R(im, 7, 15, 6, 6, "#9ad8f0"); VL(im, 10, 15, 6, "#3a2a1a");
    R(im, dx + 2, H - 20, 12, 20, "#8a5a30"); for (let y = H - 18; y < H; y += 4) HL(im, dx + 2, y, 12, "#6a4220"); P(im, dx + 11, H - 10, "#c8c8d0");
    return im;
  };

  const baseBuilding = A.building;
  A.buildingBase = baseBuilding;
  // FireRed draws a dark outline around every building and object; do the same for every facade
  const NO_OUTLINE = new Set(["barrier"]);
  function outlined(im, kind) {
    if (NO_OUTLINE.has(kind)) return im;
    const W = im.w, H = im.h, out = mk(W, H); out.d.set(im.d);
    const op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && im.d[(y * W + x) * 4 + 3] > 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!op(x, y)) continue;
      if (op(x - 1, y) && op(x + 1, y) && op(x, y - 1) && op(x, y + 1)) continue;
      const i = (y * W + x) * 4, c = [im.d[i], im.d[i + 1], im.d[i + 2]];
      const lum = (c[0] * 3 + c[1] * 6 + c[2]) / 10;
      if (lum < 46) continue;   // already dark enough
      const k = 0.72; out.d[i] = Math.round(c[0] + (22 - c[0]) * k); out.d[i + 1] = Math.round(c[1] + (22 - c[1]) * k); out.d[i + 2] = Math.round(c[2] + (32 - c[2]) * k);
    }
    return out;
  }
  A.building = function (w, h, o) { o = o || {}; if (o.kind && FACADE[o.kind]) { const im = FACADE[o.kind](w, h, o); if (o.snow && o.kind !== "train") snowcap(im); return outlined(im, o.kind); } return baseBuilding(w, h, o); };
  A.FACADE = FACADE;
  A.textO = textO;
  A.ANIM_TILES = ["m_fireB1", "m_fireB2", "m_xmasT1", "m_xmasB1", "c_laptop", "c_espresso", "y_desk1", "y_desk2", "y_tv", "h_heal1", "h_heal2", "h_screen1", "h_screen2", "b_coolT1", "b_coolB1", "n_tv", "n_arcade", "mc_wheat", "mc_poppy", "mc_torch", "mc_water", "g_torch", "g_furnace", "il_corn", "il_planter", "f_beltR", "f_beltL", "f_beltU", "f_beltD", "f_machine", "q_water", "q_waterF", "q_deep", "q_tank", "x_palm", "x_flowers", "x_void", "x_check", "x_slime", "x_palmG", "p_pool", "p_lane", "p_grill", "p_speaker", "o_fridge", "o_coffee", "o_washer", "o_tread", "r_ac", "r_battery", "r_cable", "t_gear", "t_switch", "t_zap", "hx_win", "hx_lamp", "hx_table", "hx_stove", "hx_cold", "w_lamp", "k_desk", "k_zzz"];
  A.ANIM_TILES.push("ct_fount", "hp_lamp", "kt_win", "g6_pad", "g6_void", "cw_tour", "sb_tall", "sb_hole", "sb_lava", "sb_water", "sb_gen", "sb_portal", "gf_crop", "gf_berry", "bs_stalk", "bs_vine", "j7_quiz", "tl_server", "tl_desk", "tl_relay", "tl_laser", "tl_core", "pv_banner", "e4_curtain", "e4_spot", "e4_fire", "hf_floor", "hf_machine", "cv_chasm", "cv_hole", "smp_torch", "smp_lava");
});
