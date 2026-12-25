/* ==========================================================================
   mon/pix.js  |  BACemon: hand-drawn sprites
   --------------------------------------------------------------------------
   A hand-drawn BACemon is a 32x32 sketch, one letter per pixel (`rows` in sprites.js). This file turns
   the sketch into a 64x64 battle sprite that looks like an old GBA sprite:
     1. the sketch is doubled with Scale2x, which rounds off the steps so curves stay clean
     2. `parts` groups letters into body parts, listed back to front. Each part is shaded like a rounded
        form (light from the top left: mostly the base color, a shadow on the far side, a small highlight)
        and gets a thin dark line where it sits in front of a part behind it
     3. a dark one-pixel outline goes all the way round
   Letters: "." is empty, every other letter is a color in `pal`. `flat` letters are never shaded (marks).
   `eye` letters are eyes: they get a little white shine. `front` letters only show on the front; the back
   view turns them into the color around them (or `back[letter]`) and mirrors the sprite.
   `face` is an optional list of extra 64x64 details: ["mouth", x, y, w, style] or ["eye", ...] like sprites.js.
   ========================================================================== */
(function (root, f) { const P = f(root.ART || (typeof require === "function" ? require("./art.js") : null)); if (typeof module === "object" && module.exports) module.exports = P; else root.PIX = P; })(typeof self !== "undefined" ? self : this, function (A) {
  "use strict";
  const EMPTY = ".", L3 = [-0.42, -0.52, 0.744], DARK = [14, 12, 22, 255];

  function parse(spec) {
    const rows = spec.rows, H = rows.length, Wd = Math.max(...rows.map(r => r.length)), g = [];
    for (let y = 0; y < 32; y++) g.push(new Array(32).fill(EMPTY));
    const ox = Math.floor((32 - Wd) / 2) + (spec.dx || 0), oy = 32 - H + (spec.dy || 0);
    for (let y = 0; y < H; y++) for (let x = 0; x < rows[y].length; x++) { const c = rows[y][x]; if (c !== EMPTY && c !== " ") { const X = x + ox, Y = y + oy; if (X >= 0 && Y >= 0 && X < 32 && Y < 32) g[Y][X] = c; } }
    return g;
  }
  function backOf(g, spec) {
    const front = (spec.front || "") + (spec.eye || ""), map = spec.back || {}, out = g.map(r => r.slice());
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const c = g[y][x]; if (!front.includes(c)) continue;
      if (map[c] !== undefined) { out[y][x] = map[c]; continue; }
      const cnt = {}; for (let r = 1; r <= 4; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const v = (g[y + dy] || [])[x + dx]; if (v && v !== EMPTY && !front.includes(v)) cnt[v] = (cnt[v] || 0) + (5 - r); }
      let best = EMPTY, bc = 0; for (const k in cnt) if (cnt[k] > bc) { bc = cnt[k]; best = k; } out[y][x] = best;
    }
    return out.map(r => r.reverse());
  }
  function scale2x(g, n) {
    const o = []; for (let y = 0; y < n * 2; y++) o.push(new Array(n * 2).fill(EMPTY));
    const at = (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? EMPTY : g[y][x]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const P = at(x, y), Aa = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
      let e0 = P, e1 = P, e2 = P, e3 = P;
      if (C === Aa && C !== D && Aa !== B) e0 = Aa;
      if (Aa === B && Aa !== C && B !== D) e1 = B;
      if (D === C && D !== B && C !== Aa) e2 = C;
      if (B === D && B !== Aa && D !== C) e3 = D;
      o[y * 2][x * 2] = e0; o[y * 2][x * 2 + 1] = e1; o[y * 2 + 1][x * 2] = e2; o[y * 2 + 1][x * 2 + 1] = e3;
    }
    return o;
  }

  // Golden BACemon: whichever color covers the most of the body turns gold (every letter that uses it),
  // the other colors lean warm; whites, greys and blacks stay as they are
  function goldFor(spec) {
    if (spec._gold) return spec._gold;
    const cnt = {}, skip = (spec.flat || "") + (spec.eye || "");
    for (const r of spec.rows) for (const c of r) if (c !== EMPTY && c !== " " && !skip.includes(c) && spec.pal[c]) { const h = String(spec.pal[c]).toLowerCase(); cnt[h] = (cnt[h] || 0) + 1; }
    let main = null, best = 0; for (const h in cnt) { const [, sat] = A.hsl(A.hex(h)); if (sat < 0.12) continue; if (cnt[h] > best) { best = cnt[h]; main = h; } }
    const out = {};
    for (const k in spec.pal) {
      const v = spec.pal[k]; if (typeof v !== "string") { out[k] = v; continue; }
      const c = A.hex(v), [h, sat, l] = A.hsl(c);
      if (v.toLowerCase() === main) out[k] = l > 0.8 ? "#fff0b0" : l < 0.25 ? "#8a5a10" : "#e8b830";
      else if (sat < 0.12) out[k] = v;
      else out[k] = A.fromHsl(h + 40, Math.min(1, sat * 1.05), l);
    }
    return (spec._gold = out);
  }
  function render(spec, o) {
    o = o || {};
    const size = o.size || 64, back = !!o.back;
    const pal = o.gold ? (spec.gold || goldFor(spec)) : spec.pal;
    const mats = {}; for (const k in pal) mats[k] = Array.isArray(pal[k]) && typeof pal[k][0] !== "number" ? pal[k].map(A.hex) : A.ramp(pal[k]);
    const flat = (spec.flat || "") + (spec.eye || ""), eyeL = spec.eye || "";
    let g = parse(spec); if (back) g = backOf(g, spec);
    const n = size <= 32 ? 32 : 64, L = n === 32 ? g : scale2x(g, 32), N = n * n;
    // which part every letter belongs to (back to front)
    const parts = spec.parts || [], partOf = {};
    parts.forEach((ls, i) => { for (const c of ls) partOf[c] = i; });
    let extra = parts.length;
    for (const k in mats) if (partOf[k] === undefined) partOf[k] = extra++;
    const P = new Int16Array(N).fill(-1);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = L[y][x]; if (c !== EMPTY && partOf[c] !== undefined) P[y * n + x] = partOf[c]; }
    // distance to the edge of each part. A part carries on underneath the parts in front of it,
    // so only empty pixels and parts behind count as its edge (no dents where an arm crosses the body)
    const INF = 1e6, D = new Float32Array(N), Dp = new Float32Array(N);
    const used = [...new Set(Array.from(P).filter(v => v >= 0))];
    for (const p of used) {
      const inside = i => P[i] >= p;
      for (let i = 0; i < N; i++) Dp[i] = inside(i) ? INF : 0;
      const at = (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : Dp[y * n + x]);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (!Dp[i]) continue; Dp[i] = Math.min(Dp[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414); }
      for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) { const i = y * n + x; if (!Dp[i]) continue; Dp[i] = Math.min(Dp[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414); }
      for (let i = 0; i < N; i++) if (P[i] === p) D[i] = Dp[i];
      // heights for this part (its own pixels and the ones it runs under)
      if (!render.hp) render.hp = {};
      render.hp[p] = Dp.slice();
    }
    const edge = (x, y, p) => x < 0 || y < 0 || x >= n || y >= n || P[y * n + x] < p;
    // rounded height from the distance, then light
    const R = n === 64 ? 8.5 : 4, hOf = d => { d = Math.min(d, R); return Math.sqrt(Math.max(0, d * (2 * R - d))); };
    const hAt = (x, y, i0, p) => (edge(x, y, p) ? 0 : hOf(render.hp[p][y * n + x]));
    const tone = new Int8Array(N).fill(1);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, p = P[i]; if (p < 0) continue; const c = L[y][x]; if (flat.includes(c)) continue;
      const gx = (hAt(x + 1, y, i, p) - hAt(x - 1, y, i, p)) / 2, gy = (hAt(x, y + 1, i, p) - hAt(x, y - 1, i, p)) / 2;
      const len = Math.hypot(gx, gy, 1), nx = -gx / len, ny = -gy / len, nz = 1 / len;
      const v = nx * L3[0] + ny * L3[1] + nz * L3[2];
      tone[i] = v > 0.955 ? 0 : v > 0.2 ? 1 : v > -0.3 ? 2 : 3;
    }
    for (let pass = 0; pass < 2; pass++) {
      const t2 = tone.slice();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x, c = L[y][x]; if (P[i] < 0 || flat.includes(c)) continue;
        const cnt = [0, 0, 0, 0]; let same = 0, nb = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n || L[yy][xx] !== c) continue; nb++; cnt[tone[yy * n + xx]]++; if (tone[yy * n + xx] === tone[i]) same++; }
        if (nb >= 3 && !same) { let b = 1, bc = -1; for (let t = 0; t < 4; t++) if (cnt[t] > bc) { bc = cnt[t]; b = t; } t2[i] = b; }
        else if (tone[i] === 0 && same <= 1 && nb >= 3) t2[i] = 1;
      }
      tone.set(t2);
    }
    const im = A.mk(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, c = L[y][x]; if (P[i] < 0) continue; const m = mats[c];
      A.px(im, x, y, flat.includes(c) ? m[1] : m[tone[i]]);
    }
    // a thin line where a part sits in front of one behind it
    if (n === 64 || spec.smallLines) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, p = P[i]; if (p < 0) continue; const c = L[y][x]; if (flat.includes(c)) continue;
      let line = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const q = P[yy * n + xx]; if (q >= 0 && q < p && !flat.includes(L[yy][xx])) { line = true; break; } }
      if (line) A.px(im, x, y, A.mix(mats[c][4], DARK, 0.25));
    }
    // a shine in each eye
    if (eyeL && n === 64) {
      const seen = new Uint8Array(N);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x; if (seen[i] || !eyeL.includes(L[y][x])) continue;
        let x0 = x, y0 = y, x1 = x, y1 = y; const st = [i]; seen[i] = 1;
        while (st.length) { const j = st.pop(), jx = j % n, jy = (j / n) | 0; x0 = Math.min(x0, jx); y0 = Math.min(y0, jy); x1 = Math.max(x1, jx); y1 = Math.max(y1, jy);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = jx + dx, yy = jy + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const k = yy * n + xx; if (!seen[k] && eyeL.includes(L[yy][xx])) { seen[k] = 1; st.push(k); } } }
        const W = [248, 248, 248, 255], big = x1 - x0 >= 3 && y1 - y0 >= 3;
        const hx = x0 + (big ? 1 : 0), hy = y0 + (big ? 1 : 0);
        if (eyeL.includes(L[hy][hx])) A.px(im, hx, hy, W);
        if (big && eyeL.includes(L[hy][hx + 1])) A.px(im, hx + 1, hy, W);
        if (big && x1 - x0 >= 4 && eyeL.includes(L[hy + 1][hx])) A.px(im, hx, hy + 1, W);
      }
    }
    // extra face details at full size
    if (!back && spec.face && n === 64) for (const f of spec.face) { if (f[0] === "mouth") A.drawMouth(im, f, 1, spec); else if (f[0] === "eye") A.drawEye(im, f, 1, spec); }
    // the dark outline all the way round
    const out = A.mk(n, n); out.d.set(im.d);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (P[y * n + x] >= 0) continue;
      let best = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; if (P[yy * n + xx] >= 0) { best = mats[L[yy][xx]]; break; } }
      if (best) A.px(out, x, y, A.mix(best[4], DARK, 0.6));
    }
    if (size === n) return out;
    const r = A.mk(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = A.get(out, Math.floor(x * n / size), Math.floor(y * n / size)); if (c) A.px(r, x, y, c); }
    return r;
  }
  if (A && A.setPix) A.setPix(render);
  return { render, scale2x };
});
