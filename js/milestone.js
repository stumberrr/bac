/* ==========================================================================
   milestone.js  |  THE 100 / 200 / 300 DAY SCENE
   When the call reaches 100, 200 and 300 days the logo colors change (LOGO_COLORS in config.js). Instead of an abrupt switch, a short
   scene plays: the logo counts up, flashes, and turns into its new colors. The first time you see each one you watch it; after that
   (a new call that gets there again) there is a Skip button. S.dmv remembers which ones you have seen (one bit per level).
   ui.js logoTheme() calls BACMilestone.queue(level, previousLevel).
   ========================================================================== */
const BACMilestone = (() => {
  const LINES = [
    null,
    ["100 DAYS", "Triple digits. Nobody said this call would end."],
    ["200 DAYS", "Two hundred days. Mortimer would be proud."],
    ["300 DAYS", "Three hundred days. This is a lifestyle now."]
  ];
  let want = 0, live = false, playing = false, tm = 0;

  const seen = k => ((S.dmv | 0) & (1 << k)) !== 0;
  const quiet = () => !(cutOn || ended || pickOpen || mgOpen || boss || catchC || ev || (typeof ivA !== "undefined" && ivA) || document.querySelector(".modal.show, .frp.show, .trl.show, .cut.show"));

  function queue(k, prev) {
    if (k < 1) { want = 0; return; }
    if (prev >= 0) { want = k; live = true; return; }          // crossed while playing: the old colors stay until the scene turns them
    if (!seen(k)) { want = k; live = false; }                    // loaded a save that is past a milestone you never saw
  }

  function beep(f, d, type, v) { try { if (typeof mgBeep === "function") mgBeep(f, d, type, v); } catch (e) {} }

  function play(k, liveCross) {
    playing = true; cutOn = true; const canSkip = seen(k), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const old = LOGO_COLORS[Math.max(0, k - 1)], nw = LOGO_COLORS[k], days = k * 100, T = reduce ? 2.4 : 7.4, FLASH = reduce ? .6 : 3.4;
    const el = document.createElement("div"); el.id = "msc"; el.innerHTML = `<canvas></canvas><button class="mskip" hidden>Skip ⏭</button>`; document.body.appendChild(el);
    const cv = el.querySelector("canvas"), cx = cv.getContext("2d"), skip = el.querySelector(".mskip"); skip.hidden = !canSkip;
    let W = 0, H = 0, DPRr = Math.min(2, window.devicePixelRatio || 1); const fit = () => { W = innerWidth; H = innerHeight; cv.width = W * DPRr; cv.height = H * DPRr; cv.style.width = W + "px"; cv.style.height = H + "px"; cx.setTransform(DPRr, 0, 0, DPRr, 0, 0); }; fit(); addEventListener("resize", fit);
    const parts = []; let t0 = 0, last = 0, flashed = false, applied = false, done = false, nextTick = 0, ticks = 0;
    const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    const grad = (c, x, y, w) => { const g = cx.createLinearGradient(x, y, x + w, y); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); return g; };
    const rr = (x, y, w, h, r) => { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); };
    const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); removeEventListener("resize", fit); removeEventListener("keydown", onKey);
      if (!applied) { applied = true; themeLogo(k); } S.dmv = (S.dmv | 0) | (1 << k); try { save(); } catch (e) {}
      el.classList.add("out"); setTimeout(() => { el.remove(); playing = false; cutOn = false; act(); ui(); }, 500); };
    const onKey = e => { if (canSkip && (e.key === "Escape" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); finish(); } };
    addEventListener("keydown", onKey); skip.onclick = e => { e.stopPropagation(); finish(); };
    const burst = () => { for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, v = 140 + Math.random() * 520; parts.push({ x: W / 2, y: H / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 420, life: 1.6 + Math.random() * 1.4, age: 0, s: 3 + Math.random() * 6, c: [nw[0], nw[1], nw[2], "#ffffff"][i % 4], rot: Math.random() * 6 }); } };
    let raf = 0;
    const frame = now => {
      if (done) return; if (!t0) { t0 = now; last = now; } const t = (now - t0) / 1e3, dt = Math.min(.05, (now - last) / 1e3); last = now;
      cx.clearRect(0, 0, W, H);
      const vig = ease(t / .7) * (t > T - .6 ? ease((T - t) / .6) : 1); cx.fillStyle = `rgba(0,0,0,${.92 * vig})`; cx.fillRect(0, 0, W, H);
      const size = Math.min(W, H) * (W < H ? .5 : .34), x = W / 2 - size / 2, y = H * (W < H ? .36 : .42) - size / 2, cxm = W / 2, cym = y + size / 2;
      const buildT = Math.max(0, t - .5), approach = Math.min(1, buildT / (FLASH - .5));
      // shake and glow grow as the counter nears the milestone
      let sx = 0, sy = 0; if (!flashed && approach > .55) { const m = (approach - .55) / .45 * 7; sx = (Math.random() - .5) * m; sy = (Math.random() - .5) * m; }
      const sc = 1 + (flashed ? Math.max(0, .18 - (t - FLASH) * .25) * Math.exp(-(t - FLASH) * 3) * 4 : approach * .08);
      cx.save(); cx.translate(cxm + sx, cym + sy); cx.scale(sc, sc); cx.translate(-cxm, -cym);
      const glow = flashed ? 60 : 8 + approach * 46; cx.shadowColor = flashed ? nw[1] : old[1]; cx.shadowBlur = glow * vig;
      rr(x, y, size, size, size * .1); cx.fillStyle = grad(old, x, y, size); cx.fill(); cx.shadowBlur = 0;
      if (flashed) { const rv = ease((t - FLASH) / .9); cx.save(); rr(x, y, size, size, size * .1); cx.clip(); cx.beginPath(); cx.arc(cxm, cym, rv * size * .8, 0, 7); cx.clip(); cx.fillStyle = grad(nw, x, y, size); cx.fillRect(x - 4, y - 4, size + 8, size + 8); cx.restore(); }
      // the counter on the logo
      const shown = flashed ? days : Math.floor(days - 12 + 12 * ease(approach)) , tc = flashed && t - FLASH > .5 ? nw[2] : old[2];
      cx.fillStyle = flashed ? (t - FLASH > .45 ? nw[2] : "#fff") : tc; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.font = `700 ${size * .42}px "Comic Sans MS","Comic Sans",cursive`; cx.fillText(String(shown), cxm, cym - size * .04);
      cx.font = `700 ${size * .12}px "Comic Sans MS","Comic Sans",cursive`; cx.globalAlpha = .8; cx.fillText("days", cxm, cym + size * .30); cx.globalAlpha = 1; cx.restore();
      // tick sounds, faster as it nears
      if (!flashed && t > .6 && t >= nextTick) { ticks++; beep(300 + ticks * 38, .05, "square", .12); nextTick = t + Math.max(.12, .5 - approach * .4); }
      if (!flashed && t >= FLASH) { flashed = true; burst(); beep(98, .6, "sawtooth", .35); beep(196, .5, "triangle", .3); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .7, "triangle", .22), 120 + i * 90)); }
      if (flashed) {
        const ft = t - FLASH; if (ft < .35) { cx.fillStyle = `rgba(255,255,255,${1 - ft / .35})`; cx.fillRect(0, 0, W, H); }
        for (let r = 0; r < 3; r++) { const rt = ft - r * .18; if (rt > 0 && rt < 1.2) { cx.strokeStyle = nw[r % 2]; cx.globalAlpha = (1 - rt / 1.2) * .8; cx.lineWidth = 6 - r * 1.5; cx.beginPath(); cx.arc(cxm, cym, rt * Math.max(W, H) * .6, 0, 7); cx.stroke(); cx.globalAlpha = 1; } }
        if (!applied && ft > .6) { applied = true; themeLogo(k); }
        const ta = ease((ft - .5) / .6) * (t > T - .7 ? ease((T - t) / .7) : 1);
        cx.globalAlpha = ta; cx.fillStyle = "#fff"; cx.textAlign = "center"; cx.textBaseline = "alphabetic"; cx.shadowColor = nw[1]; cx.shadowBlur = 24;
        const big = Math.min(W * .13, 84); cx.font = `700 ${big}px "Comic Sans MS","Comic Sans",cursive`; cx.fillText(LINES[k][0], W / 2, y + size + big * 1.25); cx.shadowBlur = 0;
        cx.font = `600 ${Math.min(W * .045, 20)}px system-ui,sans-serif`; cx.fillStyle = "#e8e8f4"; const maxw = W * .86; const words = LINES[k][1].split(" "); let ln = "", yy = y + size + big * 1.25 + big * .7; for (const w of words) { const tt = ln ? ln + " " + w : w; if (cx.measureText(tt).width > maxw) { cx.fillText(ln, W / 2, yy); yy += 28; ln = w; } else ln = tt; } cx.fillText(ln, W / 2, yy);
        cx.globalAlpha = ta * .75; cx.font = `600 ${Math.min(W * .035, 15)}px system-ui,sans-serif`; cx.fillStyle = nw[2]; cx.fillText("The logo has new colors.", W / 2, yy + 34); cx.globalAlpha = 1;
      }
      for (const p of parts) { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .992; const a = Math.max(0, 1 - p.age / p.life) * (t > T - .6 ? ease((T - t) / .6) : 1); if (a <= 0) continue; cx.save(); cx.globalAlpha = a; cx.translate(p.x, p.y); cx.rotate(p.rot + p.age * 4); cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); cx.restore(); }
      if (t >= T) { finish(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function tick() {
    if (!want || playing || !S || typeof cutOn === "undefined") return; if (!quiet()) return;
    const k = want, lv = live; want = 0; live = false; play(k, lv);
  }
  tm = setInterval(tick, 1500);
  return { queue, dbg: () => ({ want, live, playing }) };
})();
