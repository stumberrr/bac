/* ==========================================================================
   shared/newyear.js  |  🎆 ONE YEAR IN THE CALL: New Year 2027 on every BAC page
   The last ten minutes of 2026 (New York time) count down at the top of the screen, the last ten seconds in big numbers,
   and at midnight fireworks go off with "Happy New Year!". All through New Year's week, opening any BAC page sets off a
   short show (once a day on each page), and while you're logged in it puts the "One Year in the Call" stamp in your Stamp
   Book for good (the server only takes it during that week). It never gets in the way: it's drawn over the page and lets
   every tap and click through. Try it early with ?nytest=1 (20 seconds before midnight) or ?nytest=2 (New Year's week).
   ========================================================================== */
(function () {
  const START = Date.UTC(2027, 0, 1, 5, 0, 0), END = Date.UTC(2027, 0, 8, 5, 0, 0);   // midnight in New York, and a week after
  const test = new URLSearchParams(location.search).get("nytest");
  const skew = test === "1" ? START - 20000 - Date.now() : test === "2" ? START + 3600e3 - Date.now() : 0;
  const now = () => Date.now() + skew;
  if (now() >= END || now() < START - 10 * 60e3 - 6 * 3600e3) return;   // (only from New Year's Eve evening to the end of the week)
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ktca = /call\.html/.test(location.pathname);
  const css = document.createElement("style");
  css.textContent = `
#nyfx{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9990}
#nytop{position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:9991;pointer-events:none;background:linear-gradient(90deg,#000,#3533CD);color:#D9FFFF;font:800 15px/1.3 Nunito,system-ui,sans-serif;padding:8px 16px;border-radius:999px;box-shadow:0 6px 24px #0008;white-space:nowrap}
#nybig{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:9991;pointer-events:none;font:900 min(40vw,260px)/1 Nunito,system-ui,sans-serif;color:#fff;text-shadow:0 0 30px #6a6cff,0 8px 0 #0006}
#nyhi{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:9992;pointer-events:none;text-align:center;color:#fff;font:900 clamp(34px,8vw,84px)/1.05 Nunito,system-ui,sans-serif;text-shadow:0 0 24px #ff5fd2,0 6px 0 #0007;transition:opacity 1.2s;width:92vw}
#nyhi small{display:block;font-size:.36em;font-weight:800;margin-top:.5em;text-shadow:0 2px 0 #0008}
html.grey.nyshow{filter:none}
@media (prefers-reduced-motion:reduce){#nyhi{transition:none}}`;
  document.head.appendChild(css);
  const el = (id, html) => { let e = document.getElementById(id); if (!e) { e = document.createElement("div"); e.id = id; document.body.appendChild(e); } if (html !== undefined) e.innerHTML = html; return e; };
  const gone = id => { const e = document.getElementById(id); if (e) e.remove(); };

  /* ---------- fireworks ---------- */
  let cv = null, cx = null, parts = [], rockets = [], showUntil = 0, raf = 0, last = 0;
  const COLS = ["#ff5fd2", "#ffd84a", "#6a6cff", "#3ddc97", "#ff7a3d", "#D9FFFF", "#ffffff", "#b07aff"];
  function fireworks(ms) {
    if (calm) return;
    showUntil = Math.max(showUntil, now() + ms);
    if (!cv) { cv = document.createElement("canvas"); cv.id = "nyfx"; document.body.appendChild(cv); cx = cv.getContext("2d"); fit(); addEventListener("resize", fit); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function fit() { if (!cv) return; const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  function launch() {
    const W = innerWidth, H = innerHeight;
    rockets.push({ x: W * (0.12 + Math.random() * 0.76), y: H + 10, vx: (Math.random() - 0.5) * 60, vy: -(H * (0.75 + Math.random() * 0.35)), top: H * (0.12 + Math.random() * 0.35), c: COLS[Math.random() * COLS.length | 0] });
  }
  function boom(r) {
    const n = 46 + (Math.random() * 30 | 0), c2 = COLS[Math.random() * COLS.length | 0], sp = 120 + Math.random() * 140;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.2, v = sp * (0.55 + Math.random() * 0.5); parts.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: i % 3 ? r.c : c2, s: 2 + Math.random() * 1.6 }); }
  }
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    const on = now() < showUntil;
    if (on && Math.random() < dt * (innerWidth > 700 ? 3.2 : 2.2)) launch();
    cx.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.x += r.vx * dt; r.y += r.vy * dt; r.vy += 380 * dt;
      cx.fillStyle = r.c; cx.fillRect(r.x - 1.5, r.y - 4, 3, 8);
      if (r.y <= r.top || r.vy >= 0) { boom(r); rockets.splice(i, 1); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.vx *= 1 - dt * 0.9; p.vy *= 1 - dt * 0.4; p.life -= dt * 0.55;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      cx.globalAlpha = Math.max(0, p.life); cx.fillStyle = p.c; cx.fillRect(p.x, p.y, p.s, p.s);
    }
    cx.globalAlpha = 1;
    if (on || rockets.length || parts.length) raf = requestAnimationFrame(frame);
    else { raf = 0; cx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  /* ---------- the words ---------- */
  function hello(big) {
    const e = el("nyhi", "Happy New Year!<small>🎆 One year in the call 🎆" + mayorLine() + "</small>");
    e.style.opacity = "1"; if (!big) e.style.fontSize = "clamp(28px,6vw,60px)";
    const H = document.documentElement;   // Timrek's grey city gets its color back for the show
    if (ktca && !calm) { H.classList.add("nyshow"); clearTimeout(hello.t); hello.t = setTimeout(() => H.classList.remove("nyshow"), big ? 40000 : 9000); }
    setTimeout(() => { e.style.opacity = "0"; setTimeout(() => gone("nyhi"), 1400); }, big ? 14000 : 7000);
  }
  // in Keep the Call Alive, today's mayor joins in (whoever it is right now)
  function mayorLine() {
    if (!ktca) return "";
    const b = document.getElementById("mayor-open"), lb = b && b.querySelector(".lb"), t = lb ? lb.textContent.trim() : "";
    if (b && b.classList.contains("tyrant")) return "<br>🎩 Timrek tried to cancel New Year's. It didn't work.";
    const m = /^Mayor: (.+)$/.exec(t); return m ? "<br>🏛️ Mayor " + m[1].replace(/[<>&]/g, "") + " declares a citywide holiday!" : "";
  }
  // the stamp, for good (logged in; the server only takes it during New Year's week)
  let claimed = false;
  function stamp() {
    if (claimed || now() < START) return;
    const S = window.BACStamps; if (!S || !S.claim) return;
    claimed = true;
    try { const D = window.BAC_STAMPS; if (D && D.CLAIMABLE && !D.CLAIMABLE.includes("bac_year1")) D.CLAIMABLE.push("bac_year1"); } catch (e) { /* (an older cached stamp list) */ }
    try { S.claim("bac_year1"); } catch (e) { /* */ }
  }

  /* ---------- the clock ---------- */
  let wasBefore = now() < START, toldWeek = false;
  function tick() {
    const t = now(), left = START - t;
    if (left > 0) {
      if (left <= 10 * 60e3) {
        const s = Math.ceil(left / 1000);
        el("nytop").textContent = "🎆 2027 in " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
        if (s <= 10) el("nybig").textContent = s; else gone("nybig");
      }
      return;
    }
    gone("nytop"); gone("nybig");
    if (wasBefore) { wasBefore = false; fireworks(40000); hello(true); stamp(); return; }   // midnight, right here
    if (!toldWeek) {   // New Year's week: a short show once a day on each page
      toldWeek = true;
      const k = "bac-ny-" + location.pathname.replace(/\W+/g, "") + "-" + new Date(t).toISOString().slice(0, 10);
      let seen = false; try { seen = !!localStorage.getItem(k); localStorage.setItem(k, "1"); } catch (e) { /* */ }
      if (!seen || test) { fireworks(9000); hello(false); }
    }
    stamp();
  }
  const go = () => { tick(); setInterval(tick, 250); setInterval(() => { claimed = false; stamp(); }, 60000); };
  if (document.body) go(); else addEventListener("DOMContentLoaded", go);
})();
