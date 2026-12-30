/* ==========================================================================
   poly/mini.js  |  BACopoly 2.0: the minigames
   --------------------------------------------------------------------------
   Short games (about 10 to 30 seconds) everyone plays at the same time: every few rounds with the 🎮 Minigames rule,
   in a 🎉 Party Time chaos event, and as a way to settle a ⚔️ bet (quick draw or a random minigame).
   The rules engine (POLY.MINIS) knows each game's number, name and how well bots play it. This file is the games themselves.
   Every game is seeded: the whole table gets the same bagels, the same shuffles and the same tracks, so it's fair.
   A score is always 0 to 100, higher is better.
     Mini.play(gameNumber, seed, { toks, sub, duel }) -> Promise of the score
     Mini.wait(html) / Mini.podium(html) / Mini.close()   (the screen after you play: waiting for the others, then the results)
   Phones first: a square play area that fits a portrait screen, taps and drags; desktop can also use the keys.
   ========================================================================== */
const Mini = (() => {
  const W = 400, H = 400;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const IMG = {};
  function img(src) { if (!IMG[src]) { const im = new Image(); im.decoding = "async"; im.src = src; IMG[src] = im; } return IMG[src]; }
  const ok = im => im && im.complete && im.naturalWidth > 0;
  const callerImg = tok => img("img/callers/" + (POLY.CALLERS[tok] || POLY.CALLERS[0])[1] + ".png");
  const BAGEL = { gold: "img/golden-bagel.png", red: "img/wrath-bagel.png", ice: "img/winter-bagel.png" };

  /* ---------- drawing helpers ---------- */
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function txt(c, s, x, y, size, col, align, weight) { c.font = `${weight || 800} ${size}px Nunito, system-ui, sans-serif`; c.textAlign = align || "center"; c.textBaseline = "middle"; c.fillStyle = col || "#fff"; c.fillText(s, x, y); }
  function stroked(c, s, x, y, size, col, edge) { c.font = `900 ${size}px Nunito, system-ui, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = Math.max(3, size / 6); c.strokeStyle = edge || "#14151d"; c.lineJoin = "round"; c.strokeText(s, x, y); c.fillStyle = col || "#fff"; c.fillText(s, x, y); }
  function emoji(c, e, x, y, size) { c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(e, x, y); }
  function face(c, tok, x, y, r, ring) {
    const k = POLY.CALLERS[tok] || POLY.CALLERS[0], im = callerImg(tok);
    c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.closePath(); c.fillStyle = k[2]; c.fill(); c.clip();
    if (ok(im)) c.drawImage(im, x - r, y - r, r * 2, r * 2); else txt(c, k[0].slice(0, 2), x, y, r * 0.9, "#14151d");
    c.restore();
    if (ring) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = ring; c.stroke(); }
  }
  function bagel(c, k, x, y, r) {
    const im = img(BAGEL[k] || BAGEL.gold);
    if (ok(im)) c.drawImage(im, x - r, y - r, r * 2, r * 2);
    else { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = k === "red" ? "#d6304a" : k === "ice" ? "#9fdcff" : "#e8a400"; c.fill(); c.beginPath(); c.arc(x, y, r * 0.35, 0, Math.PI * 2); c.fillStyle = "#14151d"; c.fill(); }
  }
  function sky(c, a, b) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  function button(c, x, y, w, h, label, col, on) { rr(c, x, y, w, h, 14); c.fillStyle = on ? "#ffffff" : col; c.fill(); txt(c, label, x + w / 2, y + h / 2 + 1, Math.min(22, h * 0.42), on ? col : "#14151d", "center", 900); }
  const inBox = (x, y, b) => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3];

  /* ==========================================================================
     THE GAMES. Each one: { how, time (seconds, the most it can take), make(A) -> { update(dt), draw(c), down(x,y), move(x,y), up(x,y), key(k), score() } }
     A = { rng, t, toks, sfx(k), vox(k), end(delay), keys: { left, right, up, down } }. Call A.end() when the game is over early.
     ========================================================================== */
  const GAMES = {};

  /* 🌉 Complete the Bridge (PVPHQ): a block slides back and forth; tap to drop it on the stack. Whatever hangs over falls off. */
  GAMES.bridge = {
    how: "Tap to drop each block onto the bridge. Whatever hangs over the edge falls off, so line them up. Build all 12 layers!",
    time: 30,
    make(A) {
      const BH = 24, Y0 = 372, layers = [{ x: 110, w: 180 }];
      let speed = 165 + A.rng() * 25, cur = null, falling = [], pts = 0, done = 0, msg = "", msgT = 0, shake = 0;
      const next = w => { const left = A.rng() < 0.5; cur = { x: left ? -w * 0.3 : W - w * 0.7, w, dir: left ? 1 : -1 }; };
      next(180);
      return {
        update(dt) {
          if (!done) { cur.x += cur.dir * speed * dt; if (cur.x < -cur.w * 0.4) { cur.x = -cur.w * 0.4; cur.dir = 1; } if (cur.x + cur.w > W + cur.w * 0.4) { cur.x = W + cur.w * 0.4 - cur.w; cur.dir = -1; } }
          falling.forEach(f => { f.vy += 1100 * dt; f.y += f.vy * dt; f.rot += f.spin * dt; }); falling = falling.filter(f => f.y < H + 80);
          if (msgT > 0) msgT -= dt; if (shake > 0) shake -= dt;
        },
        down() {
          if (done) return;
          const prev = layers[layers.length - 1], l = Math.max(cur.x, prev.x), r = Math.min(cur.x + cur.w, prev.x + prev.w), w = r - l, y = Y0 - layers.length * BH;
          if (w <= 2) { falling.push({ x: cur.x, w: cur.w, y, vy: 0, rot: 0, spin: cur.dir * 2 }); done = 1; msg = "NO! YOU DIDN’T COMPLETE THE BRIDGE!"; msgT = 9; shake = 0.4; A.sfx("bad"); A.vox("bridge"); A.end(1.6); return; }
          const perfect = Math.abs(cur.x - prev.x) < 5;
          if (!perfect) { if (cur.x < l) falling.push({ x: cur.x, w: l - cur.x, y, vy: 0, rot: 0, spin: -2 }); if (cur.x + cur.w > r) falling.push({ x: r, w: cur.x + cur.w - r, y, vy: 0, rot: 0, spin: 2 }); }
          layers.push(perfect ? { x: prev.x, w: prev.w } : { x: l, w }); pts += 6 + (perfect ? 2 : 0);
          if (perfect) { msg = "PERFECT!"; msgT = 0.7; A.sfx("build"); } else A.sfx("click");
          if (layers.length > 12) { done = 1; pts += 4; msg = "BRIDGE COMPLETE!"; msgT = 9; A.sfx("win"); A.end(1.4); return; }
          speed += 16; next(layers[layers.length - 1].w);
        },
        key(k) { if (k === " " || k === "Enter" || k === "ArrowDown") this.down(); },
        draw(c) {
          sky(c, "#2a3a7a", "#7aa8ff");
          c.save(); if (shake > 0) c.translate((Math.random() - 0.5) * 10, 0);
          c.fillStyle = "#3d4d2e"; c.fillRect(0, Y0 + 4, 70, H); c.fillRect(W - 70, Y0 + 4, 70, H);   // the two cliffs
          c.fillStyle = "#2b8fd6"; c.fillRect(70, Y0 + 22, W - 140, H);                                  // the water
          const blk = (x, y, w, col) => { rr(c, x, y, w, BH - 2, 4); c.fillStyle = col; c.fill(); c.fillStyle = "rgba(255,255,255,.18)"; c.fillRect(x + 3, y + 3, Math.max(0, w - 6), 4); };
          layers.forEach((L, i) => blk(L.x, Y0 - i * BH, L.w, i === 0 ? "#6b5640" : i % 2 ? "#c9a36b" : "#b88d55"));
          falling.forEach(f => { c.save(); c.translate(f.x + f.w / 2, f.y + BH / 2); c.rotate(f.rot); blk(-f.w / 2, -BH / 2, f.w, "#a87e4a"); c.restore(); });
          if (!done) blk(cur.x, Y0 - layers.length * BH, cur.w, "#ffd84a");
          c.restore();
          txt(c, `Layer ${Math.min(12, layers.length)} / 12`, 12, 24, 18, "#fff", "left");
          if (msgT > 0 && msg.startsWith("NO!")) { stroked(c, "NO!", W / 2, 104, 44, "#ff6b6b"); stroked(c, "YOU DIDN’T COMPLETE", W / 2, 146, 24, "#ff6b6b"); stroked(c, "THE BRIDGE!", W / 2, 174, 24, "#ff6b6b"); }
          else if (msgT > 0) stroked(c, msg, W / 2, 120, msg.length > 14 ? 26 : 34, "#ffd84a");
        },
        score() { return clamp(Math.round(pts), 0, 100); },
      };
    },
  };

  /* 🥯 Bagel Catch: move the basket, catch golden bagels, dodge Timrek's red fakes. Winter bagels freeze you for a second. */
  GAMES.catch = {
    how: "Drag to move the basket (or use ← →). Catch golden bagels, dodge Timrek’s red fakes. A winter bagel freezes you for a second!",
    time: 15,
    make(A) {
      const plan = []; let tt = 0.4;
      while (tt < 14.2) { const r = A.rng(); plan.push({ t: tt, x: 30 + A.rng() * 340, k: r < 0.62 ? "gold" : r < 0.86 ? "red" : "ice", v: 165 + tt * 13 + A.rng() * 40 }); tt += Math.max(0.24, 0.46 - tt * 0.014); }
      let bx = 200, target = null, frozen = 0, pts = 0, items = [], pi = 0, t = 0, pops = [];
      return {
        update(dt) {
          t += dt;
          while (pi < plan.length && plan[pi].t <= t) { const p = plan[pi++]; items.push({ x: p.x, y: -24, k: p.k, v: p.v, rot: 0 }); }
          if (frozen > 0) frozen -= dt;
          else { if (A.keys.left) bx -= 360 * dt; if (A.keys.right) bx += 360 * dt; if (target !== null) bx += clamp(target - bx, -600 * dt, 600 * dt); }
          bx = clamp(bx, 46, W - 46);
          items.forEach(it => {
            it.y += it.v * dt; it.rot += dt * 3;
            if (!it.got && it.y > 322 && it.y < 362 && Math.abs(it.x - bx) < 50) {
              it.got = 1;
              if (it.k === "gold") { pts += 5; A.sfx("cash"); pops.push({ x: it.x, y: 320, s: "+5", c: "#ffd84a", t: 0.8 }); }
              else if (it.k === "red") { pts -= 8; A.sfx("bad"); pops.push({ x: it.x, y: 320, s: "−8", c: "#ff6b6b", t: 0.8 }); }
              else { frozen = 1; A.sfx("bad"); pops.push({ x: it.x, y: 320, s: "FROZEN", c: "#9fdcff", t: 1 }); }
            }
          });
          items = items.filter(it => !it.got && it.y < H + 30);
          pops.forEach(p => { p.t -= dt; p.y -= 40 * dt; }); pops = pops.filter(p => p.t > 0);
        },
        down(x) { target = x; }, move(x, y, held) { if (held) target = x; }, up() { target = null; },
        key() {},
        draw(c) {
          sky(c, "#1c2550", "#3b2a6b");
          for (let i = 0; i < 26; i++) { c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect((i * 97) % W, (i * 53 + t * 20) % H, 2, 2); }
          items.forEach(it => { c.save(); c.translate(it.x, it.y); c.rotate(it.rot); bagel(c, it.k, 0, 0, 20); c.restore(); });
          // the basket
          c.save(); c.translate(bx, 348); if (frozen > 0) c.globalAlpha = 0.6;
          rr(c, -48, -14, 96, 30, 10); c.fillStyle = frozen > 0 ? "#9fdcff" : "#c98a3c"; c.fill();
          c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 2; for (let k = -36; k <= 36; k += 12) { c.beginPath(); c.moveTo(k, -12); c.lineTo(k, 14); c.stroke(); }
          c.restore();
          pops.forEach(p => stroked(c, p.s, p.x, p.y, 20, p.c));
          txt(c, "🥯 " + Math.max(0, pts), 12, 24, 20, "#ffd84a", "left");
        },
        score() { return clamp(pts, 0, 100); },
      };
    },
  };

  /* 🦸 Is That Ironman?: a crowd mills around. Find the one in the red and gold suit (with the cape) and tap him. */
  GAMES.ironman = {
    how: "Find the one in the red-and-gold suit with the cape, and tap him. Careful: lots of people wear red. Six crowds, each one bigger!",
    time: 40,
    make(A) {
      const SHIRTS = ["#ff4d5e", "#4aa3ff", "#3ddc97", "#b07cff", "#ff9a3c", "#f2f2f2", "#ffd84a", "#8d99ae", "#e86bd0"], SKIN = ["#f1c27d", "#c68642", "#8d5524", "#ffdbac", "#e0ac69"];
      let round = 0, crowd = [], tgt = -1, rt = 0, pts = 0, flash = 0, found = null, wrong = 0;
      function build() {
        const n = 10 + round * 4; crowd = [];
        for (let i = 0; i < n; i++) {
          let sh = SHIRTS[Math.floor(A.rng() * SHIRTS.length)], mask = A.rng() < 0.25, cape = A.rng() < 0.2;
          if (sh === "#ff4d5e" && mask && cape) cape = false;   // only the real one has all three
          crowd.push({ x: 30 + A.rng() * 340, y: 60 + A.rng() * 310, vx: (A.rng() - 0.5) * (20 + round * 14), vy: (A.rng() - 0.5) * (20 + round * 14), sh, sk: SKIN[Math.floor(A.rng() * SKIN.length)], mask, cape, me: 0 });
        }
        tgt = Math.floor(A.rng() * n); Object.assign(crowd[tgt], { sh: "#ff4d5e", mask: true, cape: true, me: 1 });
        crowd.sort((a, b) => a.y - b.y); rt = 0; found = null;
      }
      build();
      return {
        update(dt) {
          rt += dt; if (flash > 0) flash -= dt; if (wrong > 0) wrong -= dt;
          crowd.forEach(p => { if (found) return; p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 20 || p.x > W - 20) p.vx *= -1; if (p.y < 50 || p.y > H - 24) p.vy *= -1; });
          if (found && rt > 0.7) { round++; if (round >= 6) { A.end(0.2); return; } build(); }
          else if (!found && rt > 6.5) { found = { x: -99, y: -99, miss: 1 }; rt = 0; A.sfx("bad"); }   // too slow: next crowd
        },
        down(x, y) {
          if (found) return;
          let best = null, bd = 1e9; crowd.forEach(p => { const d = Math.hypot(p.x - x, p.y - 8 - y); if (d < bd) { bd = d; best = p; } });
          if (best && bd < 26 && best.me) { pts += Math.max(4, Math.round(16 - rt * 2.2)); found = best; rt = 0; A.sfx("cash"); flash = 0.5; }
          else { pts = Math.max(0, pts - 2); wrong = 0.35; A.sfx("bad"); }
        },
        key() {},
        draw(c) {
          sky(c, "#2d6a3e", "#4f9a5a");
          c.fillStyle = "rgba(255,255,255,.06)"; for (let i = 0; i < 8; i++) c.fillRect(0, 50 + i * 46, W, 2);
          crowd.forEach(p => {
            const x = p.x, y = p.y;
            if (p.cape) { c.fillStyle = "#c81d33"; c.beginPath(); c.moveTo(x - 8, y - 14); c.lineTo(x + 8, y - 14); c.lineTo(x + 12, y + 8); c.lineTo(x - 12, y + 8); c.closePath(); c.fill(); }
            rr(c, x - 8, y - 14, 16, 20, 5); c.fillStyle = p.sh; c.fill();                         // body
            c.fillStyle = "#30354a"; c.fillRect(x - 7, y + 5, 5, 10); c.fillRect(x + 2, y + 5, 5, 10);   // legs
            c.beginPath(); c.arc(x, y - 22, 8, 0, Math.PI * 2); c.fillStyle = p.sk; c.fill();           // head
            if (p.mask) { c.fillStyle = "#ffcf3a"; c.fillRect(x - 7, y - 25, 14, 5); c.fillStyle = "#14151d"; c.fillRect(x - 5, y - 24, 3, 2); c.fillRect(x + 2, y - 24, 3, 2); }
            if (p.me && p.mask) { c.fillStyle = "#ffcf3a"; c.beginPath(); c.arc(x, y - 6, 3, 0, Math.PI * 2); c.fill(); }   // the star on his chest
          });
          if (found && !found.miss) { c.beginPath(); c.arc(found.x, found.y - 8, 26, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = "#ffd84a"; c.stroke(); stroked(c, "IT’S IRONMAN!", W / 2, 34, 26, "#ffd84a"); }
          else if (found && found.miss) stroked(c, "He got away!", W / 2, 34, 24, "#ff6b6b");
          else txt(c, `Crowd ${round + 1} / 6 · Is that Ironman?`, W / 2, 24, 17, "#fff");
          if (wrong > 0) { c.fillStyle = "rgba(255,60,80,.18)"; c.fillRect(0, 0, W, H); }
        },
        score() { return clamp(pts + (pts >= 90 ? 4 : 0), 0, 100); },
      };
    },
  };

  /* 🧠 Call Log: callers light up in order. Tap them back in the same order. Each round adds one. */
  GAMES.calllog = {
    how: "Watch the callers light up, then tap them in the same order. Every round adds one more. One wrong tap and the call log is lost!",
    time: 60,
    make(A) {
      const toks = (A.toks.length >= 4 ? A.toks : A.toks.concat([0, 2, 5, 1, 3, 4].filter(t => !A.toks.includes(t)))).slice(0, 4);
      const seq = []; for (let i = 0; i < 14; i++) seq.push(Math.floor(A.rng() * 4));
      const PADS = [[30, 70, 160, 140], [210, 70, 160, 140], [30, 230, 160, 140], [210, 230, 160, 140]];
      let len = 3, mode = "show", st = 0, idx = 0, lit = -1, litT = 0, best = 0, partial = 0, msg = "Watch…", over = 0;
      return {
        update(dt) {
          st += dt; if (litT > 0) { litT -= dt; if (litT <= 0) lit = -1; }
          if (mode === "show") {
            const step = Math.max(0.36, 0.62 - len * 0.03), k = Math.floor((st - 0.6) / step);
            if (st > 0.6 && k < len && k >= idx) { lit = seq[k]; litT = step * 0.7; idx = k + 1; A.sfx("step"); }
            if (st > 0.6 + len * step + 0.3) { mode = "input"; idx = 0; msg = "Your turn!"; }
          }
        },
        down(x, y) {
          if (mode !== "input" || over) return;
          const p = PADS.findIndex(b => inBox(x, y, b)); if (p < 0) return;
          lit = p; litT = 0.22;
          if (p !== seq[idx]) { over = 1; partial = idx; mode = "done"; msg = "Wrong caller!"; A.sfx("bad"); A.end(1.2); return; }
          idx++; A.sfx("click");
          if (idx >= len) { best = len; if (len >= 12) { mode = "done"; msg = "Perfect memory!"; A.sfx("win"); A.end(1); return; } len++; mode = "show"; st = 0; idx = 0; msg = "Nice! One more…"; A.sfx("cash"); }
        },
        key(k) { const m = { "1": 0, "2": 1, "3": 2, "4": 3 }[k]; if (m !== undefined) this.down(PADS[m][0] + 5, PADS[m][1] + 5); },
        draw(c) {
          sky(c, "#20233a", "#2f2550");
          PADS.forEach((b, i) => {
            const on = lit === i; rr(c, b[0], b[1], b[2], b[3], 18); c.fillStyle = on ? "#ffd84a" : "#3a3f5c"; c.fill();
            face(c, toks[i], b[0] + b[2] / 2, b[1] + b[3] / 2, on ? 54 : 46, on ? "#fff" : null);
          });
          txt(c, msg, W / 2, 34, 20, mode === "input" ? "#3ddc97" : "#fff");
          txt(c, `Length ${len}`, W - 12, 34, 15, "#9aa0ba", "right");
        },
        score() { return clamp(best ? 20 + (best - 3) * 11 : partial * 4, 0, 100); },
      };
    },
  };

  /* 🥄 Utensils Minus QC: ship the handle-less spoons, reject everything else (forks, spoons WITH handles, and anything glowing). */
  GAMES.spoons = {
    how: "Utensils Minus quality control! Tap RIGHT to ship a handle-less spoon. Tap LEFT to reject anything else: forks, spoons with handles, and anything glowing.",
    time: 16,
    make(A) {
      const kinds = []; for (let i = 0; i < 40; i++) { const r = A.rng(); kinds.push(r < 0.45 ? "good" : r < 0.65 ? "handle" : r < 0.82 ? "fork" : "glow"); }
      let i = 0, y = -60, pts = 0, fly = null, t = 0, wait = 0, streak = 0, msg = "", msgT = 0;
      const speed = () => 260 + i * 9;
      function decide(ship) {
        if (fly || y < 120) return;
        const k = kinds[i], right = (k === "good") === ship;
        pts += right ? 4 : -4; streak = right ? streak + 1 : 0; A.sfx(right ? "cash" : "bad"); msg = right ? (ship ? "Shipped!" : "Rejected!") : k === "glow" ? "Do not use if glowing!" : ship ? "That one had a handle!" : "That was a good one!"; msgT = 0.7;
        fly = { dir: ship ? 1 : -1, x: 200, y, k }; i++; y = -60;
      }
      return {
        update(dt) {
          t += dt; if (msgT > 0) msgT -= dt;
          if (fly) { fly.x += fly.dir * 900 * dt; if (fly.x < -80 || fly.x > W + 80) fly = null; }
          if (!fly) { y += speed() * dt; if (y > 380) { pts -= 4; streak = 0; A.sfx("bad"); msg = "Too slow!"; msgT = 0.7; i++; y = -60; } }
        },
        down(x) { decide(x > W / 2); },
        key(k) { if (k === "ArrowRight") decide(true); if (k === "ArrowLeft") decide(false); },
        draw(c) {
          sky(c, "#2b2f3f", "#1d2030");
          c.fillStyle = "#3b4157"; c.fillRect(150, 0, 100, H);   // the conveyor
          for (let k = 0; k < 12; k++) { c.fillStyle = "#4a5170"; c.fillRect(150, ((k * 40 + t * speed()) % 480) - 40, 100, 6); }
          rr(c, 10, 300, 120, 86, 14); c.fillStyle = "rgba(255,77,94,.25)"; c.fill(); txt(c, "◀ REJECT", 70, 343, 18, "#ff8a95");
          rr(c, 270, 300, 120, 86, 14); c.fillStyle = "rgba(61,220,151,.25)"; c.fill(); txt(c, "SHIP ▶", 330, 343, 18, "#7ff0bd");
          const draw1 = (k, x, yy) => {
            c.save(); c.translate(x, yy);
            if (k === "glow") { c.shadowColor = "#7dff6b"; c.shadowBlur = 24; }
            c.fillStyle = k === "glow" ? "#b8ffb0" : "#d9dde8";
            if (k === "fork") { c.fillRect(-4, -10, 8, 46); for (let n = -12; n <= 12; n += 8) c.fillRect(n - 2, -34, 4, 26); c.fillRect(-14, -12, 28, 6); }
            else { c.beginPath(); c.ellipse(0, -14, 18, 24, 0, 0, Math.PI * 2); c.fill(); if (k === "handle") { c.fillRect(-4, 6, 8, 46); } }
            c.restore();
          };
          if (i < kinds.length && !fly) draw1(kinds[i], 200, y);
          if (fly) draw1(fly.k, fly.x, fly.y);
          if (msgT > 0) stroked(c, msg, W / 2, 40, 22, msg.endsWith("!") && (msg.startsWith("Sh") || msg.startsWith("Rej")) ? "#7ff0bd" : "#ff8a95");
          txt(c, "✔ " + Math.max(0, pts), 12, 24, 18, "#fff", "left");
        },
        score() { return clamp(pts, 0, 100); },
      };
    },
  };

  /* ⏱️ Blind Stop: stop the clock on the target time. After a second and a half the display glitches out, so you have to feel it. Three tries. */
  GAMES.clock = {
    how: "Stop the clock exactly on the target time. The screen glitches out after a second and a half, so count in your head! Three tries.",
    time: 40,
    make(A) {
      const target = Math.round((3 + A.rng() * 3) * 100) / 100;
      let tries = [], run = 0, t = 0, rest = 0.6, show = "";
      return {
        update(dt) {
          if (rest > 0) { rest -= dt; if (rest <= 0) { run = 1; t = 0; } return; }
          if (run) { t += dt; if (t > target + 3) this.down(); }
        },
        down() {
          if (!run) return;
          run = 0; const err = Math.abs(t - target); tries.push({ t, err });
          A.sfx(err < 0.1 ? "win" : err < 0.3 ? "cash" : "click");
          show = (t - target >= 0 ? "+" : "−") + Math.abs(t - target).toFixed(2) + " s";
          if (tries.length >= 3) A.end(1.4); else rest = 1.3;
        },
        key(k) { if (k === " " || k === "Enter") this.down(); },
        draw(c) {
          sky(c, "#111426", "#241b3a");
          txt(c, "TARGET", W / 2, 60, 18, "#9aa0ba"); txt(c, target.toFixed(2), W / 2, 96, 44, "#ffd84a", "center", 900);
          rr(c, 60, 150, 280, 110, 18); c.fillStyle = "#05060c"; c.fill();
          let face1 = "0.00";
          if (run) face1 = t < 1.5 ? t.toFixed(2) : "??.??"; else if (tries.length) face1 = tries[tries.length - 1].t.toFixed(2);
          const glitch = run && t >= 1.5;
          txt(c, face1, W / 2 + (glitch ? (Math.random() - 0.5) * 6 : 0), 206, 62, glitch ? "#ff5a7a" : "#60ffec", "center", 900);
          if (!run && tries.length) txt(c, show, W / 2, 290, 26, tries[tries.length - 1].err < 0.15 ? "#3ddc97" : "#ffb3b3");
          txt(c, run ? "TAP to stop!" : rest > 0 && tries.length < 3 ? "Get ready…" : "", W / 2, 330, 18, "#fff");
          for (let k = 0; k < 3; k++) { const tr = tries[k]; rr(c, 90 + k * 76, 350, 66, 34, 10); c.fillStyle = !tr ? "#2a2e45" : tr.err < 0.1 ? "#3ddc97" : tr.err < 0.3 ? "#ffd84a" : "#ff6b6b"; c.fill(); txt(c, tr ? tr.err.toFixed(2) : "-", 123 + k * 76, 367, 15, "#14151d"); }
        },
        score() { return clamp(Math.round(tries.reduce((a, tr) => a + Math.max(0, 33.4 * (1 - tr.err / 1)), 0)), 0, 100); },
      };
    },
  };

  /* 🏃 Beanstalk Barber Run: somebody said the codeword. Run downhill! Tap to jump over rocks and grab the bagels. */
  GAMES.run = {
    how: "Somebody said “Beanstalk Barber!” Run downhill! Tap to jump (tap again in the air for a double jump). Hop over rocks and grab the bagels.",
    time: 16,
    make(A) {
      const GY = 330, plan = []; let x = 420;
      while (x < 5200) { const r = A.rng(); if (r < 0.55) plan.push({ x, k: "rock", w: 30 + A.rng() * 18 }); else if (r < 0.75) plan.push({ x, k: "log", w: 46 }); if (A.rng() < 0.75) plan.push({ x: x + 70 + A.rng() * 90, k: "bagel", y: GY - 50 - A.rng() * 110 }); x += 210 + A.rng() * 160; }
      let px = 0, vy = 0, py = GY, jumps = 0, speed = 290, hit = 0, hits = 0, bagels = 0, t = 0;
      return {
        update(dt) {
          t += dt; speed = Math.min(420, 290 + t * 8); px += speed * dt * (hit > 0 ? 0.45 : 1); if (hit > 0) hit -= dt;
          vy += 1500 * dt; py += vy * dt; if (py >= GY) { py = GY; vy = 0; jumps = 0; }
          plan.forEach(o => {
            const sx = o.x - px + 80; if (o.got || sx < 40 || sx > 130) return;
            if (o.k === "bagel") { if (Math.abs(sx - 80) < 26 && Math.abs(o.y - (py - 24)) < 34) { o.got = 1; bagels++; A.sfx("bagel"); } }
            else if (Math.abs(sx + o.w / 2 - 80) < o.w / 2 + 10 && py > GY - (o.k === "log" ? 26 : 30) && hit <= 0) { o.got = 1; hit = 0.7; hits++; A.sfx("bad"); }
          });
        },
        down() { if (jumps < 2) { vy = jumps ? -560 : -640; jumps++; A.sfx("step"); } },
        key(k) { if (k === " " || k === "ArrowUp" || k === "Enter") this.down(); },
        draw(c) {
          sky(c, "#ffb36b", "#ff7a59");
          c.fillStyle = "#e86a4a"; for (let k = 0; k < 4; k++) { const hx = ((k * 160 - px * 0.3) % 640 + 640) % 640 - 120; c.beginPath(); c.moveTo(hx, GY); c.lineTo(hx + 120, GY - 110); c.lineTo(hx + 240, GY); c.fill(); }
          c.fillStyle = "#3f8f3a"; c.fillRect(0, GY + 2, W, H);
          c.fillStyle = "#357a31"; for (let k = 0; k < 14; k++) c.fillRect(((k * 37 - px) % W + W) % W, GY + 12 + (k % 3) * 14, 18, 4);
          plan.forEach(o => {
            const sx = o.x - px + 80; if (sx < -60 || sx > W + 60 || (o.got && o.k === "bagel")) return;
            if (o.k === "bagel") bagel(c, "gold", sx, o.y, 15);
            else if (o.k === "rock") { c.fillStyle = "#7d7f8c"; c.beginPath(); c.ellipse(sx + o.w / 2, GY - 12, o.w / 2, 16, 0, 0, Math.PI * 2); c.fill(); }
            else { rr(c, sx, GY - 22, o.w, 22, 10); c.fillStyle = "#8a5a2b"; c.fill(); }
          });
          // the runner (your piece)
          c.save(); c.translate(80, py - 24); if (hit > 0 && Math.floor(t * 20) % 2) c.globalAlpha = 0.4;
          face(c, A.toks[0] || 0, 0, -6, 18, "#fff");
          c.strokeStyle = "#fff"; c.lineWidth = 4; const s = Math.sin(t * 18) * 8; c.beginPath(); c.moveTo(0, 12); c.lineTo(-6 + s, 26); c.moveTo(0, 12); c.lineTo(6 - s, 26); c.stroke();
          c.restore();
          txt(c, "🥯 " + bagels + (hits ? "  💥 " + hits : ""), 12, 24, 18, "#fff", "left");
        },
        score() { return clamp(bagels * 6 + (hits ? 0 : 16) - hits * 6, 0, 100); },
      };
    },
  };

  /* 🍔 Sonic Cheeseburger Stack: the crane swings; tap to drop each layer. Land it near the middle or it slides off. */
  GAMES.burger = {
    how: "“Give me some inspirational words.” “A Sonic cheeseburger.” Tap to drop each layer from the swinging crane. Land it near the middle or it slides off. 3 misses and you’re done!",
    time: 32,
    make(A) {
      const LAYERS = [["patty", "#7a4a2a", 18], ["cheese", "#ffcf3a", 10], ["lettuce", "#5fcf5f", 10], ["tomato", "#e8463c", 12], ["patty", "#7a4a2a", 18], ["cheese", "#ffcf3a", 10], ["onion", "#f3e6ff", 9], ["patty", "#7a4a2a", 18], ["lettuce", "#5fcf5f", 10], ["top", "#e7a24a", 24]];
      const stack = [{ x: 200, w: 150, h: 20, col: "#e7a24a" }];
      let li = 0, sw = A.rng() * 6, swSpeed = 2.2, fall = null, misses = 0, pts = 0, done = 0, msg = "", msgT = 0, lean = 0;
      const top = () => stack.reduce((a, s) => a - s.h, 360);
      return {
        update(dt) {
          sw += swSpeed * dt; if (msgT > 0) msgT -= dt;
          if (fall) {
            fall.vy += 1200 * dt; fall.y += fall.vy * dt;
            const land = top() - fall.h;
            if (!fall.miss && fall.y >= land) {
              const base = stack[stack.length - 1], off = fall.x - base.x;
              if (Math.abs(off) > base.w * 0.55) { fall.miss = 1; fall.vx = off > 0 ? 120 : -120; misses++; A.sfx("bad"); msg = "It slid off!"; msgT = 0.8; if (misses >= 3) { done = 1; A.end(1.2); } }
              else {
                stack.push({ x: fall.x, w: fall.w, h: fall.h, col: fall.col }); lean += off;
                const perfect = Math.abs(off) < 6; pts += 9 + (perfect ? 1 : 0); A.sfx(perfect ? "build" : "click"); if (perfect) { msg = "Perfect!"; msgT = 0.6; }
                fall = null; li++; swSpeed += 0.25;
                if (li >= LAYERS.length) { done = 1; msg = "THE SONIC CHEESEBURGER!"; msgT = 9; A.sfx("win"); A.end(1.4); }
              }
            }
            if (fall && fall.miss) { fall.x += fall.vx * dt; if (fall.y > H + 40) fall = null; }
          }
        },
        down() { if (fall || done || li >= LAYERS.length) return; const L = LAYERS[li]; fall = { x: 200 + Math.sin(sw) * 150, y: 70, vy: 0, w: L[0] === "top" ? 150 : L[0] === "cheese" ? 156 : 140, h: L[2], col: L[1] }; },
        key(k) { if (k === " " || k === "Enter" || k === "ArrowDown") this.down(); },
        draw(c) {
          sky(c, "#ffe9b8", "#ffcf8a");
          c.fillStyle = "#d8d8e0"; c.beginPath(); c.ellipse(200, 372, 110, 14, 0, 0, Math.PI * 2); c.fill();   // the plate
          let y = 360; stack.forEach((s, k) => { y -= s.h; rr(c, s.x - s.w / 2, y, s.w, s.h, k === 0 ? 8 : s.h / 2); c.fillStyle = s.col; c.fill(); });
          const cx = 200 + Math.sin(sw) * 150;
          c.strokeStyle = "#6b7280"; c.lineWidth = 3; c.beginPath(); c.moveTo(200, 0); c.lineTo(cx, 60); c.stroke();
          if (!fall && li < LAYERS.length && !done) { const L = LAYERS[li], w = L[0] === "top" ? 150 : 140; rr(c, cx - w / 2, 62, w, L[2], L[2] / 2); c.fillStyle = L[1]; c.fill(); }
          if (fall) { rr(c, fall.x - fall.w / 2, fall.y, fall.w, fall.h, fall.h / 2); c.fillStyle = fall.col; c.fill(); }
          txt(c, `Layers ${stack.length - 1} / ${LAYERS.length}`, 12, 24, 17, "#5a3a1a", "left");
          txt(c, "❌".repeat(misses) + "◻️".repeat(3 - misses), W - 12, 24, 15, "#5a3a1a", "right");
          if (msgT > 0) stroked(c, msg, W / 2, 130, msg.length > 14 ? 22 : 30, "#ffd84a");
        },
        score() { return clamp(pts, 0, 100); },
      };
    },
  };

  return { W, H, GAMES, clamp, mulberry, img, ok, callerImg, rr, txt, stroked, emoji, face, bagel, sky, button, inBox, _register: (k, g) => { GAMES[k] = g; } };
})();

/* ---------- the second batch of games ---------- */
(() => {
  const { W, H, clamp, rr, txt, stroked, emoji, face, bagel, sky, button, inBox, img, ok } = Mini, add = Mini._register;

  /* 🦈 Rave Rhythm (The Ravers): notes fall in three lanes. Tap the lane when the note hits the line. */
  add("rave", {
    how: "Shark onesies on! Tap a lane right when its note reaches the line (or use the keys 1 2 3). Perfect timing scores the most.",
    time: 17,
    make(A) {
      const BEAT = 0.5, FALL = 1.25, LINE = 318, notes = [];
      let b = 4; while (notes.length < 20) { const lane = Math.floor(A.rng() * 3); notes.push({ t: b * BEAT, lane }); if (A.rng() < 0.22 && notes.length < 19) notes.push({ t: b * BEAT, lane: (lane + 1 + Math.floor(A.rng() * 2)) % 3 }); b += A.rng() < 0.3 ? 0.5 : 1; }
      let t = 0, pts = 0, judge = [], lastBeat = -1, glow = [0, 0, 0];
      const LX = [70, 200, 330];
      function hit(lane) {
        glow[lane] = 0.15;
        let best = null, bd = 9; notes.forEach(n => { if (n.done || n.lane !== lane) return; const d = Math.abs(n.t - t); if (d < bd) { bd = d; best = n; } });
        if (best && bd < 0.16) { best.done = 1; const p = bd < 0.07 ? 5 : 3; pts += p; judge.push({ lane, s: p === 5 ? "PERFECT" : "GOOD", c: p === 5 ? "#ffd84a" : "#7ff0bd", t: 0.5 }); A.sfx(p === 5 ? "cash" : "click"); }
        else { pts = Math.max(0, pts - 1); judge.push({ lane, s: "MISS", c: "#ff8a95", t: 0.4 }); }
      }
      return {
        update(dt) {
          t += dt; const beat = Math.floor(t / BEAT); if (beat !== lastBeat) { lastBeat = beat; A.sfx("step"); }
          notes.forEach(n => { if (!n.done && t - n.t > 0.18) { n.done = 1; n.miss = 1; judge.push({ lane: n.lane, s: "MISS", c: "#ff8a95", t: 0.4 }); } });
          judge.forEach(j => { j.t -= dt; }); judge = judge.filter(j => j.t > 0);
          glow = glow.map(g => Math.max(0, g - dt));
          if (notes.every(n => n.done) && t > notes[notes.length - 1].t + 0.4) A.end(0.6);
        },
        down(x, y) { hit(x < 135 ? 0 : x < 265 ? 1 : 2); },
        key(k) { const m = { "1": 0, "2": 1, "3": 2, ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2 }[k]; if (m !== undefined) hit(m); },
        draw(c) {
          sky(c, "#12082a", "#2a0b4a");
          const pulse = 0.5 + 0.5 * Math.cos((t % BEAT) / BEAT * Math.PI * 2);
          c.fillStyle = `rgba(255,111,194,${0.05 + pulse * 0.08})`; c.fillRect(0, 0, W, H);
          LX.forEach((x, i) => { rr(c, x - 56, 0, 112, H, 12); c.fillStyle = glow[i] > 0 ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.05)"; c.fill(); });
          c.fillStyle = "#ff6fc2"; c.fillRect(10, LINE - 3, W - 20, 6);
          notes.forEach(n => { if (n.done && !n.miss) return; const y = LINE - (n.t - t) / FALL * LINE; if (y < -30 || y > H + 30 || n.miss) return; c.beginPath(); c.arc(LX[n.lane], y, 24, 0, Math.PI * 2); c.fillStyle = ["#60ffec", "#ffd84a", "#ff6fc2"][n.lane]; c.fill(); emoji(c, "🦈", LX[n.lane], y + 1, 22); });
          judge.forEach(j => stroked(c, j.s, LX[j.lane], LINE - 50 - (0.5 - j.t) * 40, 18, j.c));
          ["1", "2", "3"].forEach((k, i) => txt(c, k, LX[i], 372, 18, "rgba(255,255,255,.5)"));
          txt(c, "🎵 " + pts, 12, 24, 18, "#fff", "left");
        },
        score() { return clamp(pts, 0, 100); },
      };
    },
  });

  /* 🎰 RNGdle Push Your Luck: draw rarities and bank them, but a Timrek card busts the run. Everyone gets the same deck. */
  add("rngdle", {
    how: "Draw cards: Common +2, Rare +4, Epic +8, Legendary +15. BANK to keep a run’s points. Draw a Timrek and that run is gone! Three runs. Everyone has the same deck, so think about what’s left.",
    time: 35,
    make(A) {
      const D = [];
      [["Common", 2, "#9aa0ba", 12], ["Rare", 4, "#4aa3ff", 8], ["Epic", 8, "#b07cff", 5], ["Legendary", 15, "#ffd84a", 2], ["Timrek", 0, "#3ddc97", 4]].forEach(([n, v, col, k]) => { for (let i = 0; i < k; i++) D.push({ n, v, col }); });
      for (let i = D.length - 1; i > 0; i--) { const j = Math.floor(A.rng() * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; }
      let di = 0, run = 0, runPts = 0, bank = 0, drawn = [], msg = "", msgT = 0, busted = 0, over = 0;
      const BTN_D = [30, 310, 160, 64], BTN_B = [210, 310, 160, 64];
      function nextRun() { run++; runPts = 0; drawn = []; if (run >= 3 || di >= D.length) { over = 1; A.end(1.2); } }
      function draw() {
        if (over || busted > 0) return; const card = D[di++]; drawn.push(card); A.sfx("flip");
        if (card.n === "Timrek") { msg = "TIMREK! Run lost."; msgT = 1.3; busted = 1.1; A.sfx("bad"); }
        else { runPts += card.v; }
        if (di >= D.length && card.n !== "Timrek") { bank += runPts; over = 1; A.end(1); }
      }
      return {
        update(dt) { if (msgT > 0) msgT -= dt; if (busted > 0) { busted -= dt; if (busted <= 0) nextRun(); } },
        down(x, y) { if (inBox(x, y, BTN_D)) draw(); else if (inBox(x, y, BTN_B) && !over && busted <= 0 && drawn.length) { bank += runPts; msg = "Banked +" + runPts; msgT = 0.9; A.sfx("cash"); nextRun(); } },
        key(k) { if (k === "ArrowLeft" || k === " ") this.down(BTN_D[0] + 2, BTN_D[1] + 2); if (k === "ArrowRight" || k === "Enter") this.down(BTN_B[0] + 2, BTN_B[1] + 2); },
        draw(c) {
          sky(c, "#14213d", "#1b1035");
          txt(c, `Run ${Math.min(3, run + 1)} of 3`, 12, 24, 17, "#fff", "left"); txt(c, `Banked: ${bank}`, W - 12, 24, 17, "#ffd84a", "right");
          drawn.slice(-6).forEach((cd, k) => { const x = 40 + k * 56, y = 90; rr(c, x, y, 50, 74, 8); c.fillStyle = cd.col; c.fill(); if (cd.n === "Timrek") { const tim = img("img/timrek-head.png"); if (ok(tim)) c.drawImage(tim, x + 3, y + 14, 44, 44); else emoji(c, "🦹", x + 25, y + 37, 26); } else txt(c, "+" + cd.v, x + 25, y + 37, 20, "#14151d"); txt(c, cd.n.slice(0, 4), x + 25, y + 64, 11, "#14151d"); });
          txt(c, "This run: " + runPts, W / 2, 210, 28, "#fff", "center", 900);
          const left = D.slice(di), tl = left.filter(x => x.n === "Timrek").length;
          txt(c, `${left.length} cards left · ${tl} Timrek`, W / 2, 250, 15, "#9aa0ba");
          button(c, ...BTN_D, "DRAW", "#60ffec"); button(c, ...BTN_B, "BANK", "#ffd84a");
          if (msgT > 0) stroked(c, msg, W / 2, 285, 22, msg.startsWith("TIM") ? "#ff6b6b" : "#3ddc97");
        },
        score() { return clamp(bank, 0, 100); },
      };
    },
  });

  /* 🥤 Bagel Shell Game: a golden bagel goes under a cup, the cups shuffle, you pick. Four rounds, faster each time. */
  add("shell", {
    how: "Keep your eyes on the golden bagel! It goes under a cup, the cups shuffle, then tap the cup you think it’s under. Four rounds, each one faster.",
    time: 50,
    make(A) {
      const rounds = [5, 7, 9, 11].map(n => { const sw = []; for (let i = 0; i < n; i++) { const a = Math.floor(A.rng() * 3); sw.push([a, (a + 1 + Math.floor(A.rng() * 2)) % 3]); } return { swaps: sw, start: Math.floor(A.rng() * 3) }; });
      const SX = [80, 200, 320], CY = 230;
      let r = 0, phase = "show", t = 0, slot = [0, 1, 2], pos = [80, 200, 320], under = 0, pick = -1, pts = 0, si = 0;
      function begin() { const R = rounds[r]; slot = [0, 1, 2]; pos = SX.slice(); under = R.start; phase = "show"; t = 0; si = 0; pick = -1; }
      begin();
      return {
        update(dt) {
          t += dt; const R = rounds[r], swT = [0.5, 0.4, 0.32, 0.26][r];
          if (phase === "show" && t > 1.4) { phase = "shuffle"; t = 0; }
          else if (phase === "shuffle") {
            const k = Math.floor(t / swT);
            if (k >= R.swaps.length) { phase = "pick"; t = 0; slot.forEach((s, cup) => { pos[cup] = SX[s]; }); }
            else {
              if (k > si) { const [a, b] = R.swaps[si]; const ca = slot.indexOf(a), cb = slot.indexOf(b); slot[ca] = b; slot[cb] = a; si = k; A.sfx("step"); }
              const [a, b] = R.swaps[si], ca = slot.indexOf(a), cb = slot.indexOf(b), f = (t % swT) / swT, e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
              slot.forEach((s, cup) => { pos[cup] = SX[s]; }); pos[ca] = SX[a] + (SX[b] - SX[a]) * e; pos[cb] = SX[b] + (SX[a] - SX[b]) * e;
            }
          }
          else if (phase === "reveal" && t > 1.2) { r++; if (r >= 4) A.end(0.2); else begin(); }
        },
        down(x, y) {
          if (phase !== "pick") return;
          let best = 0, bd = 1e9; pos.forEach((p, cup) => { const d = Math.abs(p - x); if (d < bd) { bd = d; best = cup; } });
          if (bd > 70 || y < CY - 120 || y > CY + 90) return;
          pick = best; phase = "reveal"; t = 0;
          if (best === under) { pts += 25; A.sfx("bagel"); } else A.sfx("bad");
        },
        key(k) { const m = { "1": 0, "2": 1, "3": 2, ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2 }[k]; if (m !== undefined && phase === "pick") { const cup = slot.indexOf(m); this.down(pos[cup], CY); } },
        draw(c) {
          sky(c, "#3a1f12", "#5a2f1a");
          c.fillStyle = "#7a4a2a"; c.fillRect(0, CY + 50, W, 12);
          const lifted = cup => (phase === "show" && cup === under) || (phase === "reveal" && (cup === pick || cup === under));
          pos.forEach((x, cup) => { if (cup === under && (phase === "show" || phase === "reveal")) bagel(c, "gold", x, CY + 30, 22); });
          pos.forEach((x, cup) => {
            const up = lifted(cup) ? 70 : 0;
            c.save(); c.translate(x, CY - up);
            c.beginPath(); c.moveTo(-40, 50); c.lineTo(-30, -40); c.lineTo(30, -40); c.lineTo(40, 50); c.closePath(); c.fillStyle = cup === pick && phase === "reveal" ? (pick === under ? "#3ddc97" : "#ff6b6b") : "#e0e3ef"; c.fill();
            c.fillStyle = "#4a72ff"; c.fillRect(-34, -6, 68, 14); txt(c, "BAC", 0, 2, 12, "#fff");
            c.restore();
          });
          txt(c, `Round ${Math.min(4, r + 1)} / 4`, 12, 24, 17, "#ffe0c0", "left"); txt(c, "🥯 " + pts / 25 + " found", W - 12, 24, 17, "#ffd84a", "right");
          txt(c, phase === "pick" ? "Where’s the bagel? Tap a cup!" : phase === "show" ? "Watch the bagel…" : phase === "shuffle" ? "Shuffling…" : pick === under ? "Found it!" : "Nope!", W / 2, 360, 20, "#fff");
        },
        score() { return clamp(pts, 0, 100); },
      };
    },
  });

  /* 🔢 Count the Callers: a parade of callers runs past. Count how many of one caller you saw. */
  add("count", {
    how: "A parade of callers runs past. Count them! At the end you’ll be asked how many of one caller went by. Three parades.",
    time: 45,
    make(A) {
      const pool = (A.toks.length >= 3 ? A.toks : A.toks.concat([0, 5, 2, 1, 3].filter(t => !A.toks.includes(t)))).slice(0, 3);
      const rounds = [0, 1, 2].map(r => {
        const n = 12 + r * 5, list = [];
        for (let i = 0; i < n; i++) list.push({ tok: pool[Math.floor(A.rng() * (r === 0 ? 2 : 3))], t: i * (5.2 / n) + A.rng() * 0.12, lane: Math.floor(A.rng() * 4), v: 190 + A.rng() * 80 + r * 30 });
        const ask = list[Math.floor(A.rng() * list.length)].tok, ans = list.filter(x => x.tok === ask).length, opts = [ans];
        while (opts.length < 4) { const o = ans + Math.round((A.rng() - 0.5) * 8); if (o >= 0 && !opts.includes(o)) opts.push(o); }
        for (let i = 3; i > 0; i--) { const j = Math.floor(A.rng() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
        return { list, ask, ans, opts };
      });
      let r = 0, t = 0, phase = "parade", picked = -1, pts = 0;
      const BTNS = [[30, 250, 160, 56], [210, 250, 160, 56], [30, 318, 160, 56], [210, 318, 160, 56]];
      return {
        update(dt) {
          t += dt;
          if (phase === "parade") { const R = rounds[r], last = Math.max(...R.list.map(x => x.t + (W + 80) / x.v)); if (t > last + 0.2) { phase = "ask"; t = 0; } }
          else if (phase === "result" && t > 1.4) { r++; if (r >= 3) A.end(0.2); else { phase = "parade"; t = 0; picked = -1; } }
        },
        down(x, y) {
          if (phase !== "ask") return;
          const k = BTNS.findIndex(b => inBox(x, y, b)); if (k < 0) return;
          const R = rounds[r]; picked = R.opts[k]; phase = "result"; t = 0;
          const off = Math.abs(picked - R.ans); pts += off === 0 ? 33 : off === 1 ? 12 : 0; A.sfx(off === 0 ? "cash" : off === 1 ? "click" : "bad");
        },
        key(k) { const m = { "1": 0, "2": 1, "3": 2, "4": 3 }[k]; if (m !== undefined) this.down(BTNS[m][0] + 2, BTNS[m][1] + 2); },
        draw(c) {
          sky(c, "#1d3557", "#274b73");
          const R = rounds[Math.min(r, 2)];
          if (phase === "parade") {
            R.list.forEach(p => { const x = -40 + (t - p.t) * p.v; if (x < -40 || x > W + 40) return; face(c, p.tok, x, 90 + p.lane * 70 + Math.sin((t + p.t) * 12) * 3, 24, "#fff"); });
            txt(c, `Parade ${r + 1} / 3 · count everyone!`, W / 2, 26, 17, "#fff");
          } else {
            face(c, R.ask, W / 2, 110, 50, "#ffd84a");
            txt(c, `How many ${POLY.CALLERS[R.ask][0]}?`, W / 2, 196, 22, "#fff", "center", 900);
            BTNS.forEach((b, k) => { const v = R.opts[k], right = phase === "result" && v === R.ans, wrong = phase === "result" && v === picked && v !== R.ans; button(c, ...b, String(v), right ? "#3ddc97" : wrong ? "#ff6b6b" : "#e0e3ef"); });
          }
          txt(c, "⭐ " + pts, W - 12, 26, 16, "#ffd84a", "right");
        },
        score() { return clamp(pts + (pts >= 99 ? 1 : 0), 0, 100); },
      };
    },
  });

  /* ⛳ Bagel Golf: drag back from the ball (like a slingshot) to aim, let go to putt. Three holes. */
  add("golf", {
    how: "Drag back from the ball to aim (like a slingshot), and let go to putt. The further you pull, the harder you hit. Three holes, four strokes each.",
    time: 45,
    make(A) {
      const HOLES = [
        { tee: [70, 330], cup: [330, 80], walls: [[150, 150, 26, 180]] },
        { tee: [200, 350], cup: [200, 70], walls: [[90, 190, 220, 22]] },
        { tee: [60, 80], cup: [340, 330], walls: [[120, 60, 22, 200], [250, 140, 22, 200]] },
        { tee: [60, 350], cup: [340, 60], walls: [[0, 200, 250, 22], [160, 100, 240, 22]] },
        { tee: [200, 340], cup: [200, 110], walls: [[130, 220, 60, 22], [210, 220, 60, 22], [170, 150, 60, 22]] },
        { tee: [340, 340], cup: [60, 60], walls: [[100, 120, 22, 220], [200, 60, 22, 220], [300, 120, 22, 220]] },
      ];
      const order = []; while (order.length < 3) { const k = Math.floor(A.rng() * HOLES.length); if (!order.includes(k)) order.push(k); }
      let h = 0, ball, vel = [0, 0], strokes = 0, aim = null, pts = 0, sunk = 0, wait = 0, msg = "";
      function startHole() { const H1 = HOLES[order[h]]; ball = H1.tee.slice(); vel = [0, 0]; strokes = 0; sunk = 0; wait = 0; msg = ""; }
      startHole();
      const moving = () => Math.hypot(vel[0], vel[1]) > 4;
      function endHole(inCup) { pts += inCup ? [0, 33, 24, 15, 8][strokes] || 8 : 3; msg = inCup ? (strokes === 1 ? "HOLE IN ONE!" : `In! (${strokes} strokes)`) : "Out of strokes"; A.sfx(inCup ? (strokes === 1 ? "win" : "cash") : "bad"); wait = 1.3; sunk = 1; }
      return {
        update(dt) {
          if (wait > 0) { wait -= dt; if (wait <= 0) { h++; if (h >= 3) A.end(0.1); else startHole(); } return; }
          const H1 = HOLES[order[h]], steps = 4;
          for (let s = 0; s < steps; s++) {
            const d = dt / steps; ball[0] += vel[0] * d; ball[1] += vel[1] * d;
            if (ball[0] < 12) { ball[0] = 12; vel[0] = Math.abs(vel[0]) * 0.8; } if (ball[0] > W - 12) { ball[0] = W - 12; vel[0] = -Math.abs(vel[0]) * 0.8; }
            if (ball[1] < 12) { ball[1] = 12; vel[1] = Math.abs(vel[1]) * 0.8; } if (ball[1] > H - 12) { ball[1] = H - 12; vel[1] = -Math.abs(vel[1]) * 0.8; }
            H1.walls.forEach(w => {
              const cx = clamp(ball[0], w[0], w[0] + w[2]), cy = clamp(ball[1], w[1], w[1] + w[3]), dx = ball[0] - cx, dy = ball[1] - cy, dd = Math.hypot(dx, dy);
              if (dd < 10 && dd > 0) { const nx = dx / dd, ny = dy / dd, dot = vel[0] * nx + vel[1] * ny; if (dot < 0) { vel[0] -= 2 * dot * nx * 0.9; vel[1] -= 2 * dot * ny * 0.9; } ball[0] = cx + nx * 10; ball[1] = cy + ny * 10; }
            });
            const f = Math.pow(0.35, d); vel[0] *= f; vel[1] *= f;
            const dc = Math.hypot(ball[0] - H1.cup[0], ball[1] - H1.cup[1]), sp = Math.hypot(vel[0], vel[1]);
            if (dc < 14 && sp < 520) { ball = H1.cup.slice(); vel = [0, 0]; endHole(true); return; }
          }
          if (!moving()) { vel = [0, 0]; if (strokes >= 4 && !sunk) endHole(false); }
        },
        down(x, y) { if (wait > 0 || moving() || strokes >= 4) return; if (Math.hypot(x - ball[0], y - ball[1]) < 80) aim = [x, y]; },
        move(x, y, held) { if (aim && held) aim = [x, y]; },
        up(x, y) {
          if (!aim) return; const dx = ball[0] - aim[0], dy = ball[1] - aim[1], p = Math.min(140, Math.hypot(dx, dy)); aim = null;
          if (p < 8) return; const k = p * 7.2 / Math.hypot(dx, dy); vel = [dx * k, dy * k]; strokes++; A.sfx("click");
        },
        key() {},
        draw(c) {
          const H1 = HOLES[order[h]];
          sky(c, "#2f8f46", "#3aa456");
          c.fillStyle = "rgba(255,255,255,.05)"; for (let k = 0; k < 10; k++) c.fillRect(0, k * 40, W, 20);
          H1.walls.forEach(w => { rr(c, w[0], w[1], w[2], w[3], 6); c.fillStyle = "#6b4a2a"; c.fill(); });
          c.beginPath(); c.arc(H1.cup[0], H1.cup[1], 15, 0, Math.PI * 2); c.fillStyle = "#0b1a10"; c.fill();
          c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.moveTo(H1.cup[0], H1.cup[1]); c.lineTo(H1.cup[0], H1.cup[1] - 40); c.stroke(); c.fillStyle = "#ff4d5e"; c.beginPath(); c.moveTo(H1.cup[0], H1.cup[1] - 40); c.lineTo(H1.cup[0] + 20, H1.cup[1] - 33); c.lineTo(H1.cup[0], H1.cup[1] - 26); c.fill();
          if (aim) { const dx = ball[0] - aim[0], dy = ball[1] - aim[1], p = Math.min(140, Math.hypot(dx, dy)), ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1); c.setLineDash([6, 6]); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 3; c.beginPath(); c.moveTo(ball[0], ball[1]); c.lineTo(ball[0] + ux * p * 1.4, ball[1] + uy * p * 1.4); c.stroke(); c.setLineDash([]); }
          if (!sunk || wait <= 0) bagel(c, "gold", ball[0], ball[1], 11);
          txt(c, `Hole ${h + 1} / 3 · stroke ${Math.min(4, strokes + 1)} of 4`, 12, 24, 16, "#fff", "left");
          if (msg && wait > 0) stroked(c, msg, W / 2, 200, 30, "#ffd84a");
        },
        score() { return clamp(pts + (pts >= 90 ? 1 : 0), 0, 100); },
      };
    },
  });

  /* 🚂 Harpy Express Switches: route each train to the station of its color by flipping the two switches. */
  add("train", {
    how: "All aboard the Harpy Express! Tap the two switches to send each train to the station of its own color. They get faster!",
    time: 20,
    make(A) {
      // the track: entry → A; A left → red; A right → B; B left → blue; B right → yellow
      const P = { entry: [[200, 410], [200, 270]], aL: [[200, 270], [110, 200], [70, 120], [70, 46]], aR: [[200, 270], [262, 214]], bL: [[262, 214], [210, 150], [200, 46]], bR: [[262, 214], [330, 150], [330, 46]] };
      const ST = { red: [70, 34], blue: [200, 34], yellow: [330, 34] }, COLS = { red: "#ff4d5e", blue: "#4aa3ff", yellow: "#ffd84a" };
      const sw = { A: 0, B: 0 }, SWP = { A: [200, 270], B: [262, 214] };
      const plan = []; let tt = 0.3; while (tt < 18) { plan.push({ t: tt, c: ["red", "blue", "yellow"][Math.floor(A.rng() * 3)] }); tt += Math.max(1.05, 2.1 - tt * 0.07); }
      let t = 0, pi = 0, trains = [], pts = 0, pops = [];
      const segLen = s => { let l = 0; for (let i = 1; i < s.length; i++) l += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return l; };
      const at = (s, d) => { for (let i = 1; i < s.length; i++) { const l = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); if (d <= l) { const f = d / l; return [s[i - 1][0] + (s[i][0] - s[i - 1][0]) * f, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * f]; } d -= l; } return s[s.length - 1]; };
      return {
        update(dt) {
          t += dt;
          while (pi < plan.length && plan[pi].t <= t) { trains.push({ c: plan[pi].c, seg: "entry", d: 0, v: 105 + t * 4 }); pi++; }
          trains.forEach(tr => {
            tr.d += tr.v * dt; const s = P[tr.seg], L = segLen(s);
            if (tr.d >= L) {
              tr.d -= L;
              if (tr.seg === "entry") tr.seg = sw.A ? "aR" : "aL"; else if (tr.seg === "aR") tr.seg = sw.B ? "bR" : "bL";
              else { const where = tr.seg === "aL" ? "red" : tr.seg === "bL" ? "blue" : "yellow", right = where === tr.c; pts += right ? 8 : -4; tr.done = 1; A.sfx(right ? "cash" : "bad"); pops.push({ x: ST[where][0], y: 70, s: right ? "+8" : "−4", c: right ? "#3ddc97" : "#ff6b6b", t: 0.8 }); }
            }
          });
          trains = trains.filter(tr => !tr.done);
          pops.forEach(p => { p.t -= dt; p.y += 30 * dt; }); pops = pops.filter(p => p.t > 0);
          if (pi >= plan.length && !trains.length) A.end(0.6);
        },
        down(x, y) { ["A", "B"].forEach(k => { if (Math.hypot(x - SWP[k][0], y - SWP[k][1]) < 44) { sw[k] = 1 - sw[k]; A.sfx("click"); } }); },
        key(k) { if (k === "ArrowLeft" || k === "a") { sw.A = 1 - sw.A; A.sfx("click"); } if (k === "ArrowRight" || k === "b") { sw.B = 1 - sw.B; A.sfx("click"); } },
        draw(c) {
          sky(c, "#2b2d42", "#3b3f5c");
          const line = (s, on) => { c.strokeStyle = on ? "#c9cde0" : "#565b78"; c.lineWidth = on ? 10 : 8; c.lineJoin = "round"; c.beginPath(); s.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
          line(P.entry, 1); line(P.aL, !sw.A); line(P.aR, sw.A); line(P.bL, sw.A && !sw.B); line(P.bR, sw.A && sw.B);
          Object.keys(ST).forEach(k => { rr(c, ST[k][0] - 36, ST[k][1] - 20, 72, 30, 8); c.fillStyle = COLS[k]; c.fill(); });
          ["A", "B"].forEach(k => { c.beginPath(); c.arc(SWP[k][0], SWP[k][1], 26, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); txt(c, sw[k] ? "▶" : "◀", SWP[k][0], SWP[k][1] + 1, 22, "#14151d"); });
          trains.forEach(tr => { const p = at(P[tr.seg], tr.d); rr(c, p[0] - 14, p[1] - 14, 28, 28, 8); c.fillStyle = COLS[tr.c]; c.fill(); emoji(c, "🚂", p[0], p[1] + 1, 18); });
          pops.forEach(p => stroked(c, p.s, p.x, p.y, 20, p.c));
          txt(c, "🎟️ " + Math.max(0, pts), 12, 380, 18, "#fff", "left");
        },
        score() { return clamp(pts, 0, 100); },
      };
    },
  });

  /* ⚡ Hey, Look! Quick Draw: wait for HEY, LOOK!, then tap as fast as you can. Too early and the round is lost. */
  add("draw", {
    how: "Wait for it… When “HEY, LOOK!” flashes up, tap as fast as you can. Tap too early and you lose that round. Three rounds.",
    time: 30,
    make(A) {
      const delays = [0, 1, 2].map(() => 1.3 + A.rng() * 2.4);
      let r = 0, t = 0, phase = "wait", rts = [], msg = "", foul = 0;
      return {
        update(dt) {
          t += dt;
          if (phase === "wait" && t >= delays[r]) { phase = "go"; t = 0; A.vox("heylook"); }
          else if (phase === "go" && t > 1.2) { rts.push(1.2); msg = "Too slow!"; phase = "rest"; t = 0; }
          else if (phase === "rest" && t > 1.1) { r++; if (r >= 3) { phase = "done"; A.end(0.2); } else { phase = "wait"; t = 0; } }
        },
        down() {
          if (phase === "wait") { rts.push(null); msg = "Too early!"; foul = 0.4; phase = "rest"; t = 0; A.sfx("bad"); }
          else if (phase === "go") { rts.push(t); msg = Math.round(t * 1000) + " ms"; phase = "rest"; t = 0; A.sfx(rts[rts.length - 1] < 0.3 ? "cash" : "click"); }
        },
        key(k) { if (k === " " || k === "Enter") this.down(); },
        draw(c) {
          const go = phase === "go";
          sky(c, go ? "#ffd84a" : "#1c2037", go ? "#ff9a3c" : "#2a2550");
          face(c, A.toks[0] || 0, W / 2, 150, 64, go ? "#fff" : null);
          if (go) stroked(c, "HEY, LOOK!", W / 2, 270, 46, "#ffffff", "#c2410c");
          else if (phase === "wait") txt(c, "Wait for it…", W / 2, 270, 26, "#9aa0ba");
          else if (phase === "rest") stroked(c, msg, W / 2, 270, 32, msg.endsWith("ms") ? "#3ddc97" : "#ff6b6b");
          for (let k = 0; k < 3; k++) { const v = rts[k]; rr(c, 90 + k * 76, 340, 66, 34, 10); c.fillStyle = v === undefined ? "#2a2e45" : v === null ? "#ff6b6b" : v < 0.3 ? "#3ddc97" : "#ffd84a"; c.fill(); txt(c, v === undefined ? "-" : v === null ? "early" : Math.round(v * 1000) + "", 123 + k * 76, 357, 14, "#14151d"); }
          if (foul > 0) { foul -= 1 / 60; c.fillStyle = "rgba(255,60,80,.25)"; c.fillRect(0, 0, W, H); }
        },
        score() { return clamp(Math.round(rts.reduce((a, v) => a + (v === null || v === undefined ? 0 : v <= 0.18 ? 33.4 : v >= 0.6 ? 3 : 3 + 30.4 * (0.6 - v) / 0.42), 0)), 0, 100); },
      };
    },
  });
})();

/* ---------- the player: intro card, countdown, the game, the score; then the waiting screen and the podium ---------- */
(() => {
  const { W, H, GAMES, mulberry, txt, stroked } = Mini;
  let host = null, cv = null, ctx = null, run = null, keys = { left: 0, right: 0, up: 0, down: 0 };
  const esc2 = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function ensure() {
    if (host) return;
    host = document.createElement("div"); host.className = "mg"; host.hidden = true;
    host.innerHTML = `<div class="mgbox"><div class="mghead"><span class="mgic"></span><div class="mgt"><b></b><small></small></div><span class="mgsc"></span></div>
      <div class="mgbar"><i></i></div><div class="mgstage"><canvas width="400" height="400"></canvas><div class="mgcard"></div></div><div class="mgfoot"></div></div>`;
    document.body.appendChild(host);
    cv = host.querySelector("canvas"); ctx = cv.getContext("2d");
    const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    let held = false;
    cv.addEventListener("pointerdown", e => { e.preventDefault(); held = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} if (run && run.phase === "play" && run.g.down) run.g.down(...pt(e)); });
    cv.addEventListener("pointermove", e => { if (run && run.phase === "play" && run.g.move) run.g.move(...pt(e), held); });
    const up = e => { held = false; if (run && run.phase === "play" && run.g.up) run.g.up(...pt(e)); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    host.querySelector(".mgcard").addEventListener("click", () => { if (run && run.phase === "intro") run.go = 1; });
    host.querySelector(".mgfoot").addEventListener("click", e => { const b = e.target.closest("[data-mg]"); if (!b || !run) return; if (b.dataset.mg === "skip") { run.skip = 1; if (run.phase !== "play") run.go = 1; } });
    addEventListener("keydown", e => {
      if (!run || host.hidden) return;
      const k = e.key; if (k === "ArrowLeft") keys.left = 1; if (k === "ArrowRight") keys.right = 1; if (k === "ArrowUp") keys.up = 1; if (k === "ArrowDown") keys.down = 1;
      if (run.phase === "intro" && (k === " " || k === "Enter")) { run.go = 1; e.preventDefault(); return; }
      if (run.phase === "play" && run.g.key) { run.g.key(k); if (k === " " || k.startsWith("Arrow")) e.preventDefault(); }
    });
    addEventListener("keyup", e => { const k = e.key; if (k === "ArrowLeft") keys.left = 0; if (k === "ArrowRight") keys.right = 0; if (k === "ArrowUp") keys.up = 0; if (k === "ArrowDown") keys.down = 0; });
    addEventListener("resize", size);
  }
  function size() {
    if (!cv) return;
    const s = Math.max(240, Math.floor(Math.min(innerWidth - 24, innerHeight - 190, 560)));
    cv.style.width = cv.style.height = s + "px";
    const dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(s * dpr);
    if (cv.width !== px) { cv.width = cv.height = px; }
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  }
  const head = (meta, sub) => { host.querySelector(".mgic").textContent = meta.e; host.querySelector(".mgt b").textContent = meta.n; host.querySelector(".mgt small").innerHTML = sub || ""; };
  const card = (html, solid) => { const c = host.querySelector(".mgcard"); c.innerHTML = html || ""; c.hidden = !html; c.classList.toggle("solid", !!solid); };
  const foot = html => { host.querySelector(".mgfoot").innerHTML = html || ""; };
  /* play one minigame. g = its number in POLY.MINIS. o: { toks (pieces in this game, for faces), sub (a line under the name), duel: "vs Bagel · for ₵200", practice } */
  function play(g, seed, o = {}) {
    ensure(); size(); host.hidden = false; document.body.classList.add("mg-on");
    const meta = POLY.MINIS[g] || POLY.MINIS[0], def = GAMES[meta.id] || GAMES.bridge;
    head(meta, o.sub || (o.duel ? "⚔️ " + esc2(o.duel) : "Minigame"));
    host.querySelector(".mgsc").textContent = "";
    return new Promise(resolve => {
      const A = { rng: mulberry((seed >>> 0) || 1), t: 0, toks: (o.toks && o.toks.length ? o.toks : [0, 2, 5, 1]).slice(), keys, endAt: 0,
        sfx: k => { try { Sfx.play(k); } catch (e) {} }, vox: k => { try { Vox.play(k); } catch (e) {} }, end(delay) { if (!A.endAt) A.endAt = A.t + (delay || 0.01); } };
      const gm = def.make(A);
      run = { g: gm, phase: "intro", go: 0, skip: 0, t0: performance.now(), cd: 0, resolve };   // close() mid-game ends it with 0
      card(`<div class="mgintro"><div class="mgbig">${meta.e}</div><h2>${esc2(meta.n)}</h2><p>${esc2(def.how)}</p>${o.duel ? `<p class="mgduel">⚔️ ${esc2(o.duel)}</p>` : ""}<div class="mgcount">Tap to start</div></div>`);
      foot(`<button class="sm ghost" data-mg="skip">${o.practice ? "✕ Close" : "Skip (score 0)"}</button>`);
      let last = performance.now(), introAt = performance.now(), raf = 0, finished = false;
      const bar = host.querySelector(".mgbar i"), sc = host.querySelector(".mgsc");
      function finish(score) {
        if (finished) return; finished = true; cancelAnimationFrame(raf);
        run.phase = "done"; foot("");
        const s = Math.max(0, Math.min(100, Math.round(score)));
        const word = s >= 90 ? "Incredible!" : s >= 70 ? "Great!" : s >= 45 ? "Nice!" : s >= 20 ? "Not bad" : "Oof";
        card(`<div class="mgintro done"><div class="mgbig">${s >= 70 ? "🏆" : s >= 45 ? "⭐" : "🎮"}</div><h2>${s} points</h2><p>${word}</p></div>`);
        A.sfx(s >= 70 ? "win" : "cash");
        setTimeout(() => { if (run && run.g === gm) run = null; resolve(s); }, o.practice ? 1600 : 1300);   // (resolving twice is harmless)
      }
      function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!run || run.g !== gm) return;
        if (run.skip && run.phase !== "done") { finish(0); return; }
        if (run.phase === "intro") {
          const waited = (now - introAt) / 1000;
          if (run.go || waited > (o.practice ? 999 : 7)) { run.phase = "count"; run.cd = 2.4; card(""); }
        } else if (run.phase === "count") {
          run.cd -= dt; if (run.cd <= 0) { run.phase = "play"; A.sfx("turn"); }
        } else if (run.phase === "play") {
          A.t += dt; gm.update(dt);
          const lim = def.time || 30;
          bar.style.width = Math.max(0, 100 - A.t / lim * 100) + "%";
          sc.textContent = "⭐ " + Math.round(gm.score());
          if ((A.endAt && A.t >= A.endAt) || A.t >= lim) { finish(gm.score()); return; }
        }
        ctx.save(); ctx.clearRect(0, 0, W, H); gm.draw(ctx); ctx.restore();
        if (run.phase === "intro") { ctx.fillStyle = "rgba(10,11,18,.6)"; ctx.fillRect(0, 0, W, H); }
        if (run.phase === "count") { ctx.fillStyle = "rgba(10,11,18,.45)"; ctx.fillRect(0, 0, W, H); const n = Math.ceil(run.cd / 0.8); stroked(ctx, n > 0 ? String(n) : "GO!", W / 2, H / 2, 96, "#ffd84a"); }
        raf = requestAnimationFrame(frame);
      }
      bar.style.width = "100%";
      raf = requestAnimationFrame(frame);
    });
  }
  // after you've played: wait for everyone else, then the podium, then close
  function wait(html) { ensure(); host.hidden = false; document.body.classList.add("mg-on"); card(`<div class="mgintro"><div class="mgbig">⏳</div>${html}</div>`, true); foot(""); }
  function podium(html, onClose) {
    ensure(); host.hidden = false; document.body.classList.add("mg-on");
    card(`<div class="mgintro pod">${html}</div>`, true); foot('<button class="pri" data-mgclose>Continue</button>');
    const b = host.querySelector("[data-mgclose]"); if (b) b.onclick = () => { close(); if (onClose) onClose(); };
  }
  function close() {
    if (!host) return;
    const r = run; run = null; if (r && r.resolve && r.phase !== "done") { try { r.resolve(0); } catch (e) {} }   // a game still going (the table moved on): it scores 0
    host.hidden = true; document.body.classList.remove("mg-on"); card(""); foot("");
  }
  const isOpen = () => !!host && !host.hidden;
  Object.assign(Mini, { play, wait, podium, close, isOpen, head: (g, sub) => { ensure(); head(POLY.MINIS[g] || POLY.MINIS[0], sub); } });
})();
