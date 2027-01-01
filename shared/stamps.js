/* ==========================================================================
   shared/stamps.js  |  THE BAC STAMP BOOK, for every BAC page
   One collection for the whole site: stamps from every game, the daily golden bagel hunt and BAC News.
   Needs shared/stampdata.js first (the catalog, window.BAC_STAMPS) and shared/stamps.css.
   Draws its own windows (classes .bs-*), so any page can use it. Everything here is just for show,
   and it all fails quietly (no internet, no login: the book still opens, it's just empty).

     BACStamps.init({ game, lock })   game = "hub" | "ktca" | "poly" | "life" | "mon"; lock(on) is called while a window is open (BACemon stops reading keys)
     BACStamps.open(page)             the book (page = "bac", "ktca", "poly", "life", "mon", "bagels", "unlocks", "top", or "admin" for admins)
     BACStamps.isOpen()
     BACStamps.check(force)           ask the server again (after a save, a finished game...): new stamps get stamped onto the screen
     BACStamps.bagel(game, at)        today's golden bagel was found in this game (at = {x, y} on screen, or an element)
     BACStamps.found(game)            has today's golden bagel in this game been found already?
     BACStamps.cross()                what stamps unlock in the games (CROSS in stampdata.js): { dice: true, buddy: false, ... }
     BACStamps.xOn(key)               unlocked AND not switched off in the book's 🎁 Unlocks page (use this to show one)
     BACStamps.claim(id)              one of the two stamps a page reports itself (CLAIMABLE in stampdata.js)
     BACStamps.news() / live()        BAC News items / the live nods data (promises, cached)
     BACStamps.ticker(el)             a scrolling BAC News line inside el
     BACStamps.icon(key, ink, px)     one of the pixel icons as an <svg> string
     BACStamps.on("state", fn)        fn(state) whenever the server answers
     BACStamps.count()                { got, total, unseen }
     BACStamps.rarity() / rarTag(id)  how many players have each stamp (a promise for { n, c }) / a colored "12%" tag (once loaded)
   ========================================================================== */
const BACStamps = (() => {
  const D = window.BAC_STAMPS; if (!D) return null;
  const API = "https://bac-api.stumberrr.workers.dev";
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const J = (t, d) => { try { return JSON.parse(t) ?? d; } catch (e) { return d; } };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CACHE = "bac-stamps", SEEN = "bac-stamps-seen", MUTE = "bac-stamps-mute";
  const token = () => LS.get("bac-token");
  const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  async function api(path, body) {
    const t = token(), headers = {}; if (t) headers.Authorization = "Bearer " + t; if (body !== undefined) headers["Content-Type"] = "application/json";
    try {
      const r = await fetch(API + path, { method: body !== undefined ? "POST" : "GET", headers, body: body !== undefined ? JSON.stringify(body) : undefined });
      let j = {}; try { j = await r.json(); } catch (e) {}
      return { ok: r.ok, status: r.status, j };
    } catch (e) { return { ok: false, status: 0, j: { error: "Can’t reach the server right now." } }; }
  }

  /* ---------- state: what the server said last (kept on this device, so the book opens straight away) ---------- */
  let opts = { game: "hub", lock: null }, st = J(LS.get(CACHE), null), lastAsk = 0, asking = null, inited = false;
  const subs = { state: [] };
  const emit = (k, x) => (subs[k] || []).forEach(f => { try { f(x); } catch (e) {} });
  const seen = new Set(J(LS.get(SEEN), []));
  const saveSeen = () => LS.set(SEEN, JSON.stringify([...seen]));
  const have = () => (st && token() ? st.have || {} : {});
  const today = () => D.nyDay();
  function setState(j) {
    if (!j || !j.have) return;
    st = { have: j.have, today: j.today, bagels: j.bagels, cross: j.cross, prog: j.prog, at: Date.now(), admin: j.admin ? 1 : 0, newsTop: j.newsTop || 0 };
    LS.set(CACHE, JSON.stringify(st)); emit("state", st); refreshButtons();
    if (j.fresh && j.fresh.length) celebrate(j.fresh.filter(id => D.BY_ID[id]));
  }
  async function check(force) {
    if (!token()) { if (st) { st = null; refreshButtons(); emit("state", null); } return null; }
    if (asking) return asking;
    if (!force && Date.now() - lastAsk < 15000) return st;
    lastAsk = Date.now();
    asking = api("/stamps").then(r => { asking = null; if (r.ok) setState(r.j); else if (r.status === 401) { st = null; LS.set(CACHE, "null"); refreshButtons(); } return st; });
    return asking;
  }
  // logged out, a bagel can still be found (it just isn't kept): remember it on this device for the day, so it doesn't keep coming back
  const LOFF = "bac-bagels-lo", localFound = () => { const o = J(LS.get(LOFF), null); return o && o.day === today() ? String(o.g || "") : ""; };
  const found = game => (token() ? !!(st && st.today === today() && st.bagels && st.bagels.today.includes(game[0])) : localFound().includes(game[0]));
  const cross = () => (st && token() && st.cross) || {};
  // the 🎁 Unlocks page can switch an unlock off on this device (BACopoly's ones are equipped in its own shop instead)
  const XOFF = "bac-x-off", xOff = () => new Set(J(LS.get(XOFF), []));
  const xOn = k => !!cross()[k] && !xOff().has(k);
  function xSet(k, on) { const o = xOff(); if (on) o.delete(k); else o.add(k); LS.set(XOFF, JSON.stringify([...o])); emit("state", st); if (root) draw(false); }
  const isAdmin = () => !!(st && token() && st.admin);
  const ADMSEEN = "bac-news-adm", adminNew = () => isAdmin() && (st.newsTop || 0) > (+LS.get(ADMSEEN) || 0);
  function count() { const h = have(), got = Object.keys(h).filter(id => D.BY_ID[id]).length; return { got, total: D.LIST.length, unseen: Object.keys(h).filter(id => D.BY_ID[id] && !seen.has(id)).length }; }

  /* ---------- drawing: pixel icons and stamp shapes (one <svg> each; shared gradients and the ink texture live in one hidden <svg>) ---------- */
  const iconRows = key => (D.ICONS[key] || "").split("/").map(r => (r + "................").slice(0, 16));
  function iconRects(key, x0, y0, px, ink, light) {   // runs of pixels on a row become one rect each
    let h = "";
    iconRows(key).forEach((row, y) => {
      for (let x = 0; x < 16;) {
        const c = row[x]; if (c === ".") { x++; continue; }
        let e = x; while (e < 16 && row[e] === c) e++;
        h += `<rect x="${(x0 + x * px).toFixed(2)}" y="${(y0 + y * px).toFixed(2)}" width="${((e - x) * px + .05).toFixed(2)}" height="${(px + .05).toFixed(2)}" fill="${ink}"${c === "+" ? ` fill-opacity="${light}"` : ""}/>`;
        x = e;
      }
    });
    return h;
  }
  function icon(key, ink, size) { size = size || 16; return `<svg class="bs-ic" viewBox="0 0 16 16" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true">${iconRects(key, 0, 0, 1, ink || "currentColor", .4)}</svg>`; }
  const P = pts => "M" + pts.map(p => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L") + " Z";
  const ring = (n, R, rot, r2) => Array.from({ length: n * (r2 ? 2 : 1) }, (_, k) => { const a = rot + k * Math.PI * 2 / (n * (r2 ? 2 : 1)), rr = r2 && k % 2 ? r2 : R; return [60 + rr * Math.cos(a), 60 + rr * Math.sin(a)]; });
  function perfRect(x, y, w, h, b, step) {   // a postage stamp: little bites all the way round
    let d = `M${x} ${y + b}`;
    const edge = (len, dx, dy) => { const n = Math.max(2, Math.round(len / step)), seg = len / n; let s = ""; for (let k = 0; k < n; k++) { const l1 = (seg - 2 * b) / 2; s += ` l${(dx * l1).toFixed(2)} ${(dy * l1).toFixed(2)} a${b} ${b} 0 0 0 ${(dx * 2 * b).toFixed(2)} ${(dy * 2 * b).toFixed(2)} l${(dx * l1).toFixed(2)} ${(dy * l1).toFixed(2)}`; } return s; };
    d += ` a${b} ${b} 0 0 1 ${b} ${-b}` + edge(w - 2 * b, 1, 0) + ` a${b} ${b} 0 0 1 ${b} ${b}` + edge(h - 2 * b, 0, 1) + ` a${b} ${b} 0 0 1 ${-b} ${b}` + edge(w - 2 * b, -1, 0) + ` a${b} ${b} 0 0 1 ${-b} ${-b}` + edge(h - 2 * b, 0, -1) + " Z";
    return d;
  }
  const SHAPES = {
    round: { d: "M60 5 A55 55 0 1 1 59.9 5 Z", inner: "M60 15 A45 45 0 1 1 59.9 15 Z", ic: 38, text: 1 },
    post: { d: perfRect(10, 10, 100, 100, 3.4, 10), inner: "M20 20 H100 V100 H20 Z", ic: 52 },
    star: { d: P(ring(5, 59, -Math.PI / 2, 29)), sc: .78, ic: 34, cy: 63 },
    burst: { d: P(ring(16, 58, -Math.PI / 2, 49)), inner: "M60 18 A42 42 0 1 1 59.9 18 Z", ic: 44 },
    heart: { d: "M60 106 C34 88 8 70 8 42 C8 22 24 10 40 10 C50 10 56 16 60 24 C64 16 70 10 80 10 C96 10 112 22 112 42 C112 70 86 88 60 106 Z", sc: .8, ic: 38, cy: 52 },
    hex: { d: P(ring(6, 57, 0)), sc: .84, ic: 46 },
    octagon: { d: P(ring(8, 57, Math.PI / 8)), sc: .85, ic: 46 },
    shield: { d: "M60 6 L106 20 V56 C106 84 88 102 60 114 C32 102 14 84 14 56 V20 Z", sc: .84, ic: 44, cy: 56 },
    ticket: { d: "M14 22 H106 A8 8 0 0 1 114 30 V50 A10 10 0 0 0 114 70 V90 A8 8 0 0 1 106 98 H14 A8 8 0 0 1 6 90 V70 A10 10 0 0 0 6 50 V30 A8 8 0 0 1 14 22 Z", inner: "M18 30 H102 V90 H18 Z", dash: 1, ic: 46 },
    oval: { d: "M60 16 A54 44 0 1 1 59.9 16 Z", inner: "M60 25 A45 35 0 1 1 59.9 25 Z", ic: 44 },
    diamond: { d: P(ring(4, 58, -Math.PI / 2)), sc: .8, ic: 38 },
    flag: { d: "M8 24 H112 L96 60 L112 96 H8 Z", inner: "M16 32 H98 L86 60 L98 88 H16 Z", ic: 44, cx: 54 },
    cloud: { d: "M32 92 A22 22 0 0 1 26 49 A28 28 0 0 1 78 34 A24 24 0 0 1 104 62 A16 16 0 0 1 96 92 Z", sc: .82, ic: 42, cy: 64 },
    pill: { d: "M38 28 H82 A32 32 0 0 1 82 92 H38 A32 32 0 0 1 38 28 Z", inner: "M40 36 H80 A24 24 0 0 1 80 84 H40 A24 24 0 0 1 40 36 Z", ic: 44 },
    scallop: { d: P(Array.from({ length: 144 }, (_, k) => { const a = -Math.PI / 2 + k * Math.PI * 2 / 144, rr = 52 + 4.4 * Math.cos(k * Math.PI * 2 / 144 * 18); return [60 + rr * Math.cos(a), 60 + rr * Math.sin(a)]; })), inner: "M60 18 A42 42 0 1 1 59.9 18 Z", ic: 42 },   // a bottle cap
    arch: { d: "M14 112 V56 A46 46 0 0 1 106 56 V112 Z", inner: "M23 104 V57 A37 37 0 0 1 97 57 V104 Z", ic: 44, cy: 68 },
    tag: { d: "M38 20 H112 V100 H38 L8 60 Z", inner: "M43 28 H104 V92 H43 L19 60 Z", ic: 44, cx: 68, hole: [28, 60, 5.5] },   // a luggage tag
  };
  let defsDone = false;
  function ensureDefs() {
    if (defsDone || !document.body) return; defsDone = true;
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("width", "0"); s.setAttribute("height", "0"); s.setAttribute("aria-hidden", "true"); s.style.position = "absolute";
    s.innerHTML = `<defs>
      <linearGradient id="bs-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5c00"/><stop offset=".35" stop-color="#d9a520"/><stop offset=".5" stop-color="#fff1a8"/><stop offset=".65" stop-color="#d9a520"/><stop offset="1" stop-color="#8a5c00"/>
        <animateTransform attributeName="gradientTransform" type="translate" values="-1 -1;1 1" dur="3.2s" repeatCount="indefinite"/></linearGradient>
      <linearGradient id="bs-holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5d73"/><stop offset=".2" stop-color="#ffc857"/><stop offset=".4" stop-color="#3ddc97"/><stop offset=".6" stop-color="#4aa3ff"/><stop offset=".8" stop-color="#b07cff"/><stop offset="1" stop-color="#ff5d73"/>
        <animateTransform attributeName="gradientTransform" type="translate" values="-1 0;1 0" dur="4s" repeatCount="indefinite"/></linearGradient>
      <filter id="bs-ink" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="n"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.25 1.5" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
    </defs>`;
    document.body.appendChild(s);
  }
  const PAGE = {}; D.PAGES.forEach(p => { PAGE[p.id] = p; });
  const SHORT = { bac: "BAC", ktca: "KEEP THE CALL ALIVE", poly: "BACOPOLY", life: "BACLIFE", mon: "BACEMON" };
  let uidN = 0;
  // one stamp. mode: "got" (inked), "empty" (an outline to fill), "hidden" (an outline with ?)
  function stampSVG(s, mode) {
    const sh = SHAPES[s.sh] || SHAPES.round, ink = s.r === 1 ? "url(#bs-gold)" : s.r === 2 ? "url(#bs-holo)" : s.ink, got = mode === "got";
    const cx = sh.cx || 60, cy = sh.cy || 60, size = sh.ic, px = size / 16, x0 = cx - size / 2, y0 = cy - size / 2;
    const inner = sh.inner ? `<path d="${sh.inner}" fill="none" stroke="${ink}" stroke-width="1.6"${sh.dash ? ' stroke-dasharray="4 3"' : ""}/>` : `<path d="${sh.d}" transform="translate(60 60) scale(${sh.sc}) translate(-60 -60)" fill="none" stroke="${ink}" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    if (!got) {
      const faint = mode === "hidden" ? `<text x="60" y="72" text-anchor="middle" font-size="34" font-weight="800" fill="#7d7464" fill-opacity=".35">?</text>` : `<g opacity=".13">${iconRects(s.ic, x0, y0, px, "#3a3428", .5)}</g>`;
      const hole = sh.hole ? `<circle cx="${sh.hole[0]}" cy="${sh.hole[1]}" r="${sh.hole[2]}" fill="none" stroke="#7d7464" stroke-opacity=".45" stroke-width="1.6" stroke-dasharray="3 3"/>` : "";
      return `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="${sh.d}" fill="#0000000a" stroke="#7d7464" stroke-opacity=".45" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>${hole}${faint}</svg>`;
    }
    let text = "";
    if (sh.text) {
      const id = "bst" + (++uidN), top = esc(s.n.toUpperCase()), bot = "★ " + (SHORT[s.g] || "BAC") + " ★";
      text = `<defs><path id="${id}a" d="M14 60 A46 46 0 0 1 106 60"/><path id="${id}b" d="M10 60 A50 50 0 0 0 110 60"/></defs>
        <text font-size="${top.length > 16 ? 7.4 : 8.6}" font-weight="800" letter-spacing="1.2" fill="${ink}" text-anchor="middle"><textPath href="#${id}a" startOffset="50%">${top}</textPath></text>
        <text font-size="6.4" font-weight="800" letter-spacing="1.4" fill="${ink}" text-anchor="middle"><textPath href="#${id}b" startOffset="50%">${bot}</textPath></text>`;
    }
    const iconG = sh.text ? iconRects(s.ic, 60 - 19, 60 - 19, 38 / 16, ink, .42) : iconRects(s.ic, x0, y0, px, ink, .42);
    return `<svg viewBox="0 0 120 120" aria-hidden="true" shape-rendering="geometricPrecision"><g${s.r ? "" : ' filter="url(#bs-ink)"'}>
      <path d="${sh.d}" fill="${ink}" fill-opacity="${s.r ? .16 : .08}" stroke="${ink}" stroke-width="3.4" stroke-linejoin="round"/>${inner}${sh.hole ? `<circle cx="${sh.hole[0]}" cy="${sh.hole[1]}" r="${sh.hole[2]}" fill="#fffef6" stroke="${ink}" stroke-width="2.4"/>` : ""}${text}<g shape-rendering="crispEdges">${iconG}</g></g></svg>`;
  }
  const seed = id => { let h = 2166136261; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const tilt = id => ((seed(id) * 14 - 7).toFixed(1)) + "deg";
  const when = t => { try { return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); } catch (e) { return ""; } };

  /* ---------- sounds (tiny, made on the spot; 🔇 in the book turns them off) ---------- */
  let ac = null;
  const muted = () => LS.get(MUTE) === "1";
  function snd(kind) {
    if (muted()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
      const t = ac.currentTime, out = ac.createGain(); out.gain.value = .22; out.connect(ac.destination);
      if (kind === "thunk") {   // a rubber stamp: a low thump and a little slap
        const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + .16);
        g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g); g.connect(out); o.start(t); o.stop(t + .22);
        const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * .06, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const ng = ac.createGain(); ng.gain.value = .35; n.buffer = b; n.connect(ng); ng.connect(out); n.start(t);
      } else if (kind === "flip") {   // turning a page: a soft paper swish
        const len = Math.floor(ac.sampleRate * .17), n = ac.createBufferSource(), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < len; i++) { const x = i / len; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * x) * (1 - x * .4); }
        const f = ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = .8; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3400, t + .15);
        const g = ac.createGain(); g.gain.value = .55; n.buffer = b; n.connect(f); f.connect(g); g.connect(out); n.start(t);
      } else {   // a golden bagel: two bright chiptune notes
        [[1319, 0], [1976, .09]].forEach(([f, dt]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "square"; o.frequency.value = f; g.gain.setValueAtTime(.18, t + dt); g.gain.exponentialRampToValueAtTime(.001, t + dt + .16); o.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + .18); });
      }
    } catch (e) {}
  }

  /* ---------- the book ---------- */
  const SPECIAL = ["bagels", "unlocks", "top", "admin"];   // pages that aren't a game's stamps
  let root = null, page = "bac", detail = null;
  const isOpen = () => !!(root && root.classList.contains("on"));
  function build() {
    if (root) return; ensureDefs();
    root = document.createElement("div"); root.className = "bs"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "BAC Stamp Book");
    root.innerHTML = '<div class="bs-book"><div class="bs-head"><div class="bs-title"><span class="bs-logo">' + icon("stamp", "#d9ffff", 22) + '</span><b>BAC Stamp Book</b></div><div class="bs-prog" id="bs-prog"></div><button class="bs-b bs-snd" aria-label="Sound"></button><button class="bs-b bs-x" aria-label="Close">✕</button></div><div class="bs-tabw"><button class="bs-tarr l" aria-label="More tabs to the left" hidden>‹</button><div class="bs-tabs" id="bs-tabs"></div><button class="bs-tarr r" aria-label="More tabs to the right" hidden>›</button></div><div class="bs-pagew"><div class="bs-page" id="bs-page"></div><button class="bs-more" hidden>▼ More</button></div><div class="bs-detail" id="bs-detail" hidden></div></div>';
    document.body.appendChild(root);
    root.addEventListener("click", onClick);
    root.addEventListener("change", e => { const x = e.target.closest("[data-x]"); if (x) xSet(x.dataset.x, x.checked); });
    // finding the rest: the tab row scrolls sideways (‹ › and a scrollbar), the page scrolls down (a scrollbar and "▼ More")
    const tabs = root.querySelector("#bs-tabs"), pg = root.querySelector("#bs-page");
    tabs.addEventListener("scroll", hints, { passive: true }); pg.addEventListener("scroll", hints, { passive: true }); addEventListener("resize", hints);
    tabs.addEventListener("wheel", e => { if (tabs.scrollWidth > tabs.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tabs.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    root.querySelectorAll(".bs-tarr").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); tabs.scrollBy({ left: (b.classList.contains("l") ? -1 : 1) * Math.max(120, tabs.clientWidth * 0.6), behavior: reduced() ? "auto" : "smooth" }); }));
    root.querySelector(".bs-more").addEventListener("click", e => { e.stopPropagation(); pg.scrollBy({ top: pg.clientHeight * 0.8, behavior: reduced() ? "auto" : "smooth" }); });
    if (window.BACScroll) { BACScroll.attach(tabs, { axis: "x", color: "#60ffec", track: "#ffffff26" }); BACScroll.attach(pg, { color: "#3533cd", track: "#5b4a2a26" }); }
    addEventListener("keydown", e => { if (!isOpen()) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (detail) closeDetail(); else close(); } }, true);
  }
  function open(p) {
    build();
    if (p && (PAGE[p] || SPECIAL.includes(p))) page = p;
    else if (!root.classList.contains("was")) page = PAGE[opts.game] ? opts.game : "bac";   // the first time, open on this game's page
    root.classList.add("on", "was"); document.documentElement.classList.add("bs-lock");
    if (opts.lock) try { opts.lock(true); } catch (e) {}
    draw(true);
    rarity();
    if (token()) { check(true).then(() => { if (isOpen()) draw(false); }); if (!have().bac_hello) claim("bac_hello"); }
  }
  // the ‹ › arrows on the tab row and the "▼ More" button on the page show only when there's more that way
  function hints() {
    if (!root) return;
    const tabs = root.querySelector("#bs-tabs"), pg = root.querySelector("#bs-page"), more = root.querySelector(".bs-more"), mx = tabs.scrollWidth - tabs.clientWidth;
    root.querySelector(".bs-tarr.l").hidden = !(mx > 2 && tabs.scrollLeft > 4);
    root.querySelector(".bs-tarr.r").hidden = !(mx > 2 && tabs.scrollLeft < mx - 4);
    const left = pg.scrollHeight - pg.clientHeight - pg.scrollTop;
    more.hidden = !(left > 40);
    more.textContent = PAGE[page] ? "▼ More stamps" : "▼ More";
    if (window.BACScroll) BACScroll.refresh();
  }
  function tabIntoView() {   // the open tab is never hidden off the edge
    const tabs = root.querySelector("#bs-tabs"), on = tabs.querySelector("button.on"); if (!on) return;
    const a = on.offsetLeft - 34, b = on.offsetLeft + on.offsetWidth + 34;
    if (a < tabs.scrollLeft) tabs.scrollLeft = Math.max(0, a); else if (b > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = b - tabs.clientWidth;
  }
  function close() {
    if (!root) return; root.classList.remove("on"); closeDetail(); document.documentElement.classList.remove("bs-lock");
    if (opts.lock) try { opts.lock(false); } catch (e) {}
    refreshButtons();
  }
  function onClick(e) {
    if (e.target === root || e.target.closest(".bs-x")) { close(); return; }
    if (e.target.closest(".bs-snd")) { LS.set(MUTE, muted() ? "0" : "1"); drawHead(); if (!muted()) snd("thunk"); return; }
    const t = e.target.closest("[data-tab]"); if (t) { if (page !== t.dataset.tab) snd("flip"); page = t.dataset.tab; draw(true); return; }
    const ad = e.target.closest("[data-adm]"); if (ad) { admAct(ad); return; }
    if (e.target.closest(".bs-sw")) return;   // the on/off switches (handled on change)
    const c = e.target.closest("[data-st]"); if (c) { openDetail(c.dataset.st); return; }
    const wb = e.target.closest("[data-who]"); if (wb) { e.stopPropagation(); whoList(wb.dataset.who, wb); return; }
    const pf = e.target.closest("[data-prof]"); if (pf) { e.stopPropagation(); if (window.BACSocial) { const id = pf.dataset.prof; close(); BACSocial.profile(id); } return; }
    if (e.target.closest(".bs-wholist")) return;
    if (e.target.closest(".bs-detail")) { closeDetail(); return; }
  }
  function drawHead() {
    const n = count(), pct = Math.round(n.got / n.total * 100);
    root.querySelector("#bs-prog").innerHTML = `<div class="bs-bar"><i style="width:${pct}%"></i></div><span>${n.got} / ${n.total}</span>`;
    root.querySelector(".bs-snd").textContent = muted() ? "🔇" : "🔊";
  }
  function pageCount(pid) { const h = have(), l = D.LIST.filter(s => s.g === pid); return [l.filter(s => h[s.id]).length, l.length]; }
  function draw(flip) {
    if (!root) return; drawHead();
    const h = have(), unseenIn = pid => D.LIST.some(s => s.g === pid && h[s.id] && !seen.has(s.id));
    root.querySelector("#bs-tabs").innerHTML = D.PAGES.map(p => { const [a, b] = pageCount(p.id); return `<button data-tab="${p.id}" class="${page === p.id ? "on" : ""}" style="--tc:${p.col}">${p.e} <span>${esc(p.id === "ktca" ? "KtCA" : p.n)}</span> <small>${a}/${b}</small>${unseenIn(p.id) ? "<i></i>" : ""}</button>`; }).join("")
      + `<button data-tab="bagels" class="${page === "bagels" ? "on" : ""}" style="--tc:#d9731a">🥯 <span>Bagels</span></button>`
      + `<button data-tab="unlocks" class="${page === "unlocks" ? "on" : ""}" style="--tc:#e0559a">🎁 <span>Unlocks</span></button>`
      + `<button data-tab="top" class="${page === "top" ? "on" : ""}" style="--tc:#d9a520">🏆 <span>Top</span></button>`
      + (isAdmin() ? `<button data-tab="admin" class="${page === "admin" ? "on" : ""}" style="--tc:#138a8a">🛠 <span>News</span>${adminNew() ? "<i></i>" : ""}</button>` : "");
    if (page === "admin" && !isAdmin() && !admD) page = "bac";
    const pg = root.querySelector("#bs-page");
    pg.innerHTML = page === "bagels" ? bagelsHTML() : page === "unlocks" ? unlocksHTML() : page === "top" ? topHTML() : page === "admin" ? adminHTML() : pageHTML(page);
    const cov = coverOf(), bk = root.querySelector(".bs-book"); bk.classList.toggle("cov-gold", cov === "gold"); bk.classList.toggle("cov-holo", cov === "holo");
    const paper = (PAGE[page] || { paper: "#f7efd9" }).paper; pg.style.setProperty("--paper", paper); root.querySelector(".bs-book").style.setProperty("--paper-tab", paper);
    if (flip && !reduced()) { pg.classList.remove("flip"); void pg.offsetWidth; pg.classList.add("flip"); }
    if (flip) { pg.scrollTop = 0; tabIntoView(); }
    requestAnimationFrame(hints);
    // stamps you've now seen lose their NEW ribbon next time
    if (PAGE[page]) { let ch = 0; D.LIST.forEach(s => { if (s.g === page && h[s.id] && !seen.has(s.id)) { seen.add(s.id); ch = 1; } }); if (ch) saveSeen(); }
  }
  function loginNote() {
    return `<div class="bs-note">🔐 <b>Log in to collect stamps.</b> Use the account button in any BAC game (it’s the same account everywhere). Everything you’ve already done in the games counts as soon as you do.</div>`;
  }
  function pageHTML(pid) {
    const p = PAGE[pid], h = have(), list = D.LIST.filter(s => s.g === pid), [a, b] = pageCount(pid);
    const done = token() && a === b, last = done ? Math.max(...list.map(s => +h[s.id] || 0)) : 0;
    const head = `<div class="bs-ph"><div><h3>${p.e} ${esc(p.n)}</h3><small>${a} of ${b} stamps${pid === "bac" ? " · stamps for the whole site" : ""}</small></div>${done ? postmark(pid, last) : ""}${p.href && opts.game !== pid ? `<a class="bs-play" href="${p.href}">Play ▸</a>` : ""}</div>`;
    const nx = token() && !done ? closest(list) : null;
    const hint = nx ? `<button class="bs-next" data-st="${nx.s.id}">🎯 Closest: <b>${esc(nx.s.n)}</b> <span>${esc(fmtPair(nx.s, nx.p))}</span><i style="--w:${Math.round(nx.p[0] / nx.p[1] * 100)}%"></i></button>` : "";
    const cells = list.map(s => {
      const got = !!h[s.id], hide = s.hide && !got, isNew = got && !seen.has(s.id);
      return `<button class="bs-cell${got ? " got" : ""}${s.r ? " r" + s.r : ""}" data-st="${s.id}" style="--r:${tilt(s.id)}" aria-label="${esc(hide ? "Hidden stamp" : s.n)}${got ? " (collected)" : ""}">
        <span class="bs-st">${stampSVG(s, got ? "got" : hide ? "hidden" : "empty")}${rarTag(s.id)}</span>${isNew ? '<em class="bs-newtag">NEW</em>' : ""}${s.x ? '<em class="bs-gift" title="Unlocks something in another BAC game">🎁</em>' : ""}
        <b>${esc(hide ? "???" : s.n)}</b><small>${got ? when(h[s.id]) : hide ? "Keep playing…" : esc(progText(s) || "")}</small></button>`;
    }).join("");
    return head + (token() ? hint : loginNote()) + `<div class="bs-grid">${cells}</div>`;
  }
  // the unearned stamp on this page you're closest to (only ones that count something)
  function closest(list) {
    const h = have(); let best = null;
    list.forEach(s => { if (h[s.id]) return; const p = progPair(s); if (!p || p[0] <= 0 || p[0] >= p[1]) return; const f = p[0] / p[1]; if (!best || f > best.f) best = { s, p, f }; });
    return best;
  }
  // a postmark for a finished page
  const PM = { bac: "BAC", ktca: "KTCA", poly: "BACOPOLY", life: "BACLIFE", mon: "BACEMON" };
  function postmark(pid, t) {
    const id = "bsp" + (++uidN), c = "#b8323f", d = when(t).toUpperCase().replace(",", "");
    const wave = y => `<path d="M2 ${y} q9 -6 18 0 t18 0 t18 0 t18 0"/>`;
    return `<span class="bs-done" title="Every stamp on this page!"><svg viewBox="0 0 150 80" aria-label="Page complete"><g fill="none" stroke="${c}" stroke-width="2.2">${wave(22)}${wave(34)}${wave(46)}${wave(58)}
      <circle cx="110" cy="40" r="36"/><circle cx="110" cy="40" r="27" stroke-width="1.3"/></g>
      <defs><path id="${id}a" d="M83 40 A27 27 0 0 1 137 40"/><path id="${id}b" d="M80 40 A30 30 0 0 0 140 40"/></defs>
      <g fill="${c}" font-weight="900" text-anchor="middle" font-family="Nunito,system-ui,sans-serif"><text font-size="10.5" letter-spacing="1.2"><textPath href="#${id}a" startOffset="50%">COMPLETE</textPath></text>
      <text font-size="7.2" letter-spacing="1.1"><textPath href="#${id}b" startOffset="50%">★ ${PM[pid] || "BAC"} ★</textPath></text><text x="110" y="44" font-size="8">${esc(d)}</text></g></svg></span>`;
  }
  // the book's cover: gold at 25 stamps, holographic with every stamp (switch it off in 🎁 Unlocks)
  const coverOf = () => { if (!token() || xOff().has("cover")) return ""; const h = have(); return h.bac_all ? "holo" : h.bac_s25 ? "gold" : ""; };

  /* ---------- 🎁 Unlocks: what stamps unlock in the other games ---------- */
  const GAME_N = { ktca: "📞 Keep the Call Alive", poly: "🎲 BACopoly", life: "🌱 BACLife", mon: "🎒 BACemon" };
  function unlocksHTML() {
    const h = have(), cr = cross(), off = xOff(), keys = Object.keys(D.CROSS);
    const got = keys.filter(k => cr[k] || h[D.CROSS[k].stamp]).length;
    const card = k => {
      const c = D.CROSS[k], s = D.BY_ID[c.stamp], on = !!(cr[k] || h[c.stamp]), p = !on && progPair(s);
      const sw = on ? (c.game === "poly" ? `<span class="bs-unnote">Equip it in BACopoly’s 🛍️ shop</span>` : `<label class="bs-sw" title="Show it in the game"><input type="checkbox" data-x="${k}"${off.has(k) ? "" : " checked"}><i></i></label>`) : "";
      return `<div class="bs-un${on ? " got" : ""}"><button class="bs-unst" data-st="${s.id}" style="--r:${tilt(s.id)}" aria-label="${esc(s.n)}">${stampSVG(s, on ? "got" : "empty")}</button>
        <div class="bs-unt"><b>${c.e || "🎁"} ${esc(c.n)}</b><small>${esc(c.d)}</small><small class="bs-unhow">${on ? "✅ From" : "🔒 Get"} <b>${esc(s.n)}</b>: ${esc(s.d)}${p ? " " + esc(fmtPair(s, p)) : ""}</small></div>${sw}</div>`;
    };
    const groups = Object.keys(GAME_N).map(g => { const ks = keys.filter(k => D.CROSS[k].game === g); return ks.length ? `<h4 class="bs-unh">${GAME_N[g]}</h4>${ks.map(card).join("")}` : ""; }).join("");
    const cov = D.COVERS.map(c => { const s = D.BY_ID[c.stamp], on = !!h[c.stamp]; return `<div class="bs-un${on ? " got" : ""}"><span class="bs-cov ${c.id}"></span><div class="bs-unt"><b>${esc(c.n)}</b><small class="bs-unhow">${on ? "✅ From" : "🔒 Get"} <b>${esc(s.n)}</b>: ${esc(s.d)}</small></div></div>`; }).join("");
    const anyCov = D.COVERS.some(c => h[c.stamp]);
    return `<div class="bs-ph"><div><h3>🎁 Unlocks</h3><small>Some stamps unlock a little something in another BAC game. It’s all just for fun: nothing here changes how a game plays. ${token() ? `<b>${got} of ${keys.length}</b> unlocked.` : ""}</small></div></div>${token() ? "" : loginNote()}
      ${groups}<h4 class="bs-unh">📮 This book</h4>${cov}${anyCov ? `<label class="bs-swrow"><span>Show the fancy cover</span><span class="bs-sw"><input type="checkbox" data-x="cover"${off.has("cover") ? "" : " checked"}><i></i></span></label>` : ""}`;
  }

  /* ---------- 🏆 the stamp leaderboard ---------- */
  let topD = null, topAt = 0, topBusy = false;
  function loadTop(force) {
    if (topBusy || (!force && topD && !topD.err && Date.now() - topAt < 60000)) return;
    topBusy = true;
    api("/stamps/top").then(r => { topBusy = false; topD = r.ok ? r.j : { err: r.j.error || "Couldn’t load the leaderboard." }; topAt = Date.now(); if (isOpen() && page === "top") draw(false); });
  }
  function topHTML() {
    loadTop();
    const head = `<div class="bs-ph"><div><h3>🏆 Stamp leaderboard</h3><small>Most stamps from every BAC game. A tie goes to whoever got there first. Players who hide from leaderboards don’t show up.</small></div></div>`;
    if (!topD) return head + '<div class="bs-load">Loading…</div>';
    if (topD.err) return head + `<div class="bs-note">${esc(topD.err)}</div>`;
    const me = topD.me, rows = topD.rows || [], tot = topD.total || D.LIST.length;
    const mine = me ? (me.hidden ? `<div class="bs-note">🙈 Your profile is hidden from leaderboards, so you aren’t on this one. You have <b>${me.n}</b> stamps.</div>`
      : me.rank ? `<div class="bs-me">You’re <b>#${me.rank}</b>${me.of ? " of " + me.of : ""} with <b>${me.n}</b> stamps${me.rank > 1 && rows[me.rank - 2] ? ` · ${rows[me.rank - 2].n - me.n + 1} more to pass ${esc(rows[me.rank - 2].name)}` : me.rank === 1 ? " · the most in BAC! 👑" : ""}</div>` : `<div class="bs-note">Collect a stamp to get on the board!</div>`) : (token() ? "" : loginNote());
    const medal = k => (k < 3 ? ["🥇", "🥈", "🥉"][k] : "#" + (k + 1));
    const list = rows.length ? rows.map((r, k) => `<div class="bs-lb${me && r.id === me.id ? " me" : ""}${k < 3 ? " t" + (k + 1) : ""}"${window.BACSocial ? ` data-prof="${esc(r.id)}" role="button" tabindex="0" title="See ${esc(r.name)}’s profile"` : ""}><span class="bs-lbr">${medal(k)}</span>
        <span class="bs-lbav" data-l="${esc((r.name || "?").slice(0, 1).toUpperCase())}">${r.av ? `<img src="${esc(r.av)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
        <div class="bs-lbn"><b>${esc(r.name)}</b><div class="bs-bar"><i style="width:${Math.round(r.n / tot * 100)}%"></i></div></div>
        <span class="bs-lbc"><b>${r.n}</b><small>/ ${tot}</small>${r.gold || r.holo ? `<em>${r.gold ? "✨" + r.gold : ""}${r.holo ? " 🌈" + r.holo : ""}</em>` : ""}</span></div>`).join("")
      : `<div class="bs-note">Nobody’s on the board yet. Be the first!</div>`;
    return head + mine + `<div class="bs-lbl">${list}</div>`;
  }

  /* ---------- 🛠 admins: every BAC News headline ---------- */
  let admD = null, admBusy = false, admSeen0 = -1;
  const WHY = { "": "📢 in the feed", older: "older (past the newest ones in the feed)", hidden: "🙈 hidden", private: "not shown: private profile", banned: "not shown: banned", noname: "not shown: no name chosen yet", gone: "account deleted", old: "headline type no longer used" };
  const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) === 1 ? "1 day ago" : Math.round(m / 1440) + " days ago"; };
  function loadAdm(force) {
    if (admBusy || (admD && !force)) return;
    admBusy = true;
    api("/stamps/admin/news").then(r => {
      admBusy = false; admD = r.ok ? r.j : { err: r.status === 403 ? "Only admins can see this." : r.j.error || "Couldn’t load the news." };
      if (r.ok && admD.items.length) { const top = admD.items[0].id; if (st) st.newsTop = Math.max(st.newsTop || 0, top); }
      if (isOpen() && page === "admin") draw(false);
    });
  }
  function adminHTML() {
    if (admSeen0 < 0) admSeen0 = +LS.get(ADMSEEN) || 0;
    loadAdm();
    const head = `<div class="bs-ph"><div><h3>🛠 BAC News</h3><small>Only admins see this page. Every headline, newest first, the moment a player does something that makes the news. <b>📢 in the feed</b> = showing in the games right now. <b>Hide</b> takes one out of every game’s feed (give it a minute) and tells the player nothing.</small></div><button class="bs-play" data-adm="reload" aria-label="Reload">↻</button></div>`;
    if (!admD) return head + '<div class="bs-load">Loading…</div>';
    if (admD.err) return head + `<div class="bs-note">${esc(admD.err)}</div>`;
    const items = admD.items || [];
    if (items.length) LS.set(ADMSEEN, String(Math.max(+LS.get(ADMSEEN) || 0, items[0].id)));
    const feed = items.filter(i => i.feed).length;
    const rows = items.map(i => `<div class="bs-ad${i.hidden ? " hid" : i.feed ? " on" : ""}"><div class="bs-adt">${GAME_E[i.game] || "📰"} ${esc(i.text)}${i.id > admSeen0 ? ' <em class="bs-newtag sm">NEW</em>' : ""}</div>
      <small>${esc(i.name || "?")}${i.discord ? " (" + esc(i.discord) + ")" : ""} · ${ago(i.at)} · ${new Date(i.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · <b>${WHY[i.why] || WHY[""]}</b></small>
      <button class="bs-adb" data-adm="${i.hidden ? "unhide" : "hide"}" data-id="${i.id}">${i.hidden ? "Unhide" : "Hide"}</button></div>`).join("");
    return head + `<div class="bs-me">${items.length} headline${items.length === 1 ? "" : "s"} kept · ${feed} in the feed now</div>` + (rows || '<div class="bs-note">No headlines yet. They appear when someone hits a big milestone (a Bagel Day, the BACemon Hall of Fame, an online BACopoly win, living to 100 in BACLife…).</div>');
  }
  async function admAct(b) {
    const k = b.dataset.adm;
    if (k === "reload") { admD = null; loadAdm(true); draw(false); return; }
    const id = +b.dataset.id; b.disabled = true;
    const r = await api("/stamps/admin/hide", { id, hidden: k === "hide" });
    if (!r.ok) { b.disabled = false; b.textContent = "⚠ " + (r.j.error || "Try again"); return; }
    const it = admD && admD.items.find(x => x.id === id);
    if (it) { it.hidden = k === "hide"; if (it.hidden) { it.feed = false; it.why = "hidden"; } else it.why = "older"; }   // ("older" until the list is reloaded)
    newsP = null;   // the ticker asks again next time
    if (isOpen() && page === "admin") draw(false);
  }
  // "7 / 25" under stamps that count something (from the numbers the server sent)
  const NUM = {
    bac_b25: ["b", "total", 25], bac_b100: ["b", "total", 100], bac_b3: ["b", "best", 3], bac_b7: ["b", "best", 7], bac_friend5: ["x", "friends", 5],
    k_boss50: ["k", "boss", 50], k_boss250: ["k", "boss", 250], k_ach25: ["k", "ach", 25], k_ach100: ["k", "ach", 100], k_ach200: ["k", "ach", 200], k_card: ["k", "cards", 25], k_arcade10: ["k", "arcade", 10], k_play: ["k", "play", 86400, "h"],
    p_games25: ["p", "games", 25], p_wins10: ["p", "wins", 10], p_owin5: ["p", "owins", 5], p_tim10: ["p", "tim", 10], p_lvl10: ["p", "level", 10], p_lvl20: ["p", "level", 20], p_ach10: ["p", "nach", 10],
    l_lives10: ["l", "lives", 10], l_lives25: ["l", "lives", 25], l_ach: ["l", "nach", 15], l_ach30: ["l", "nach", 30],
    m_dex25: ["m", "dex", 25], m_dex50: ["m", "dex", 50], m_dex100: ["m", "dex", 100], m_dex: ["m", "dex", 114], m_badge4: ["m", "badges", 4], m_badge8: ["m", "badges", 8], m_gold3: ["m", "golden", 3], m_pvp10: ["m", "pvp", 10],
  };
  // [have, need] for a stamp that counts something (from the numbers the server sent), or null
  function progPair(s) {
    if (/^bac_s\d+$/.test(s.id)) { const need = +s.id.slice(5), c = count().got; return token() && c ? [Math.min(c, need), need] : null; }
    const n = NUM[s.id], pr = st && st.prog; if (!n || !pr || !pr[n[0]]) return null;
    const v = +pr[n[0]][n[1]] || 0; return v > 0 ? [Math.min(v, n[2]), n[2]] : null;
  }
  function fmtPair(s, p) {
    const n = NUM[s.id];
    if (n && n[3] === "h") return Math.floor(p[0] / 3600) + " / " + Math.round(p[1] / 3600) + " hours";
    return p[0].toLocaleString("en-US") + " / " + p[1].toLocaleString("en-US");
  }
  function progText(s) { const p = progPair(s); return p ? fmtPair(s, p) : ""; }
  function openDetail(id) {
    const s = D.BY_ID[id]; if (!s || !root) return;
    const h = have(), got = !!h[id], hide = s.hide && !got, crs = (s.x || []).map(k => D.CROSS[k]).filter(Boolean), p = !got && progPair(s);
    const box = root.querySelector("#bs-detail"); detail = id;
    box.innerHTML = `<div class="bs-dcard${got ? " got" : ""}${s.r ? " r" + s.r : ""}">
      <div class="bs-dst" style="--r:${tilt(id)}">${stampSVG(s, got ? "got" : hide ? "hidden" : "empty")}</div>
      <h3>${esc(hide ? "???" : s.n)}</h3>
      <p>${esc(hide ? "A secret stamp. Keep playing " + (PAGE[s.g] || {}).n + " to find out." : s.d)}</p>
      ${got ? `<p class="bs-when">✅ Stamped ${when(h[id])}</p>` : p ? `<div class="bs-bar bs-dprog"><i style="width:${Math.round(p[0] / p[1] * 100)}%"></i></div><p class="bs-when">${esc(fmtPair(s, p))}</p>` : ""}
      ${s.r === 1 ? '<p class="bs-rare">✨ Gold stamp</p>' : s.r === 2 ? '<p class="bs-rare holo">🌈 Holographic stamp</p>' : ""}
      ${RS.n ? `<div class="bs-rarline">👥 ${esc(rarSay(id).replace(/ \([^)]*\)$/, ""))} ${rarTag(id)}${RS.c[id] ? ` <button class="bs-who" data-who="${id}">See who</button>` : ""}</div><div class="bs-wholist" id="bs-wholist"></div>` : ""}
      ${crs.length && !hide ? crs.map(cr => `<div class="bs-cross">${cr.e || "🎁"} <b>${got ? "Unlocked" : "Unlocks"}: ${esc(cr.n)}</b><br><small>${esc(cr.d)}</small></div>`).join("") : ""}
      <small class="bs-tap">Tap anywhere to close</small></div>`;
    box.hidden = false; box.classList.remove("in"); void box.offsetWidth; box.classList.add("in");
    if (window.BACScroll) { BACScroll.attach(box.querySelector(".bs-dcard"), { color: "#3533cd", track: "#5b4a2a26" }); setTimeout(BACScroll.refresh, 340); }
  }
  function closeDetail() { detail = null; if (root) { const b = root.querySelector("#bs-detail"); b.hidden = true; b.innerHTML = ""; } }
  // who has a stamp (first to stamp it first). Tap a name for their BAC profile
  async function whoList(id, btn) {
    const box = root && root.querySelector("#bs-wholist"); if (!box) return;
    btn.disabled = true; box.innerHTML = '<p class="bs-load sm">Loading…</p>';
    const r = await api("/stamps/who?id=" + encodeURIComponent(id));
    if (detail !== id) return;
    btn.remove();
    if (!r.ok) { box.innerHTML = `<p class="bs-load sm">${esc(r.j.error || "Couldn’t load that list.")}</p>`; return; }
    const rows = r.j.rows || [];
    box.innerHTML = rows.length ? rows.map((p, k) => `<button class="bs-wrow" data-prof="${esc(p.id)}"${window.BACSocial ? "" : " disabled"}><span class="bs-lbav" data-l="${esc((p.name || "?").slice(0, 1).toUpperCase())}">${p.av ? `<img src="${esc(p.av)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span><b>${esc(p.name)}</b><small>${k === 0 ? "🥇 first · " : ""}${when(p.at)}</small></button>`).join("") : '<p class="bs-load sm">Nobody on the leaderboards has it yet.</p>';
    if (window.BACScroll) BACScroll.refresh();
  }

  /* ---------- the bagel page: today's four, your streak, and a calendar ---------- */
  const GAME_IC = { ktca: "phone", poly: "die", life: "baby", mon: "sprout" };
  function bagelsHTML() {
    const b = st && token() && st.bagels, day = today(), got = b && st.today === day ? b.today : "";
    const cards = D.BAGEL_GAMES.map(g => { const has = got.includes(g.id[0]); return `<div class="bs-bg${has ? " got" : ""}"><span class="bs-bgi">${has ? icon("bagel", "#b8860b", 34) : icon(GAME_IC[g.id], "#7d7464", 30)}</span><div><b>${esc(g.n)}</b><small>${has ? "Found today ✔" : esc(g.how)}</small></div></div>`; }).join("");
    let cal = "";
    if (b) {
      const start = D.dayAdd(day, -41), names = ["S", "M", "T", "W", "T", "F", "S"], d0 = new Date(start + "T12:00:00Z").getUTCDay();
      cal = '<div class="bs-cal">' + names.map(n => `<span class="bs-cw">${n}</span>`).join("") + "<span></span>".repeat(d0);
      for (let k = 0; k < 42; k++) {
        const d = D.dayAdd(start, k), f = (b.days || {})[d] || "", full = f.length >= D.BAGEL_GAMES.length, dd = +d.slice(8);
        cal += `<span class="bs-cd${full ? " full" : f ? " part" : ""}${d === day ? " today" : ""}" title="${d}${f ? ": " + f.length + " of 4" : ""}">${full ? icon("bagel", "#b8860b", 22) : `<i>${dd}</i>${f ? `<u>${"•".repeat(f.length)}</u>` : ""}`}</span>`;
      }
      cal += "</div>";
    }
    const streak = b ? b.streak : 0;
    return `<div class="bs-ph"><div><h3>🥯 The daily golden bagel hunt</h3><small>One golden bagel hides in every BAC game, every day (it resets at midnight, New York time). Find all four for a Bagel Day.</small></div></div>
      ${token() ? "" : loginNote()}
      <div class="bs-today"><div class="bs-tt">Today: <b>${got.length} / 4</b></div><div class="bs-bgs">${cards}</div></div>
      ${b ? `<div class="bs-stats"><div><b>${streak ? "🔥 " + streak : "–"}</b><span>Bagel Day streak</span></div><div><b>${b.best || 0}</b><span>best streak</span></div><div><b>${b.full || 0}</b><span>Bagel Days</span></div><div><b>${b.total || 0}</b><span>golden bagels</span></div></div>
      <div class="bs-ph" style="margin-top:12px"><div><h3 style="font-size:15px">The last six weeks</h3><small>A stamped bagel = a Bagel Day. Dots = bagels found that day.</small></div></div>${cal}` : ""}`;
  }

  /* ---------- new stamps: stamped right onto the screen ---------- */
  let popQ = [], popping = false, popEl = null;
  function celebrate(ids) {
    if (!ids.length) return;
    if (ids.length > 3) { popQ.push({ many: ids }); } else ids.forEach(id => popQ.push({ id }));
    if (!popping) nextPop();
  }
  function nextPop() {
    const it = popQ.shift(); if (!it) { popping = false; return; }
    popping = true; ensureDefs();
    if (!popEl) { popEl = document.createElement("div"); popEl.className = "bs-pop"; document.body.appendChild(popEl); }
    const many = it.many, s = many ? null : D.BY_ID[it.id], crs = s && s.x ? s.x.map(k => D.CROSS[k]).filter(Boolean) : [];
    const big = many ? `<div class="bs-pile">${many.slice(0, 6).map((id, k) => `<span class="bs-mini" style="--r:${tilt(id)};--d:${.25 + k * .18}s">${stampSVG(D.BY_ID[id], "got")}</span>`).join("")}</div>`
      : `<div class="bs-pbig${s.r ? " r" + s.r : ""}" style="--r:${tilt(s.id)}">${stampSVG(s, "got")}<span class="bs-splat"></span></div>`;
    popEl.innerHTML = `<div class="bs-pcard${s && s.r ? " r" + s.r : ""}" role="status"><div class="bs-ptop">${many ? "📮 " + many.length + " NEW STAMPS!" : s.r === 2 ? "🌈 HOLOGRAPHIC STAMP!" : s.r === 1 ? "✨ GOLD STAMP!" : "📮 NEW STAMP!"}</div>${big}
      <b>${many ? "Your Stamp Book is filling up" : esc(s.n)}</b><small>${many ? "Everything you’d already done in the BAC games counts. Open the book to see them all." : esc(s.d)}</small>
      ${crs.map(cr => `<div class="bs-cross sm">${cr.e || "🎁"} Unlocked: <b>${esc(cr.n)}</b> (${esc(cr.d.replace(/^(A|An|Your) /, m => m.toLowerCase()))})</div>`).join("")}
      <div class="bs-pbtn"><button class="bs-open">📖 Open the book</button><button class="bs-ok">OK</button></div></div>`;
    const card = popEl.firstChild; popEl.classList.add("on");
    let tm = null;
    const done = () => { clearTimeout(tm); card.classList.add("out"); setTimeout(() => { popEl.classList.remove("on"); popEl.innerHTML = ""; nextPop(); }, 260); };
    card.querySelector(".bs-ok").onclick = done;
    card.querySelector(".bs-open").onclick = () => { done(); popQ = []; open(s ? s.g : "bac"); };
    card.addEventListener("mouseenter", () => clearTimeout(tm));
    card.addEventListener("mouseleave", () => { clearTimeout(tm); tm = setTimeout(done, 2500); });
    setTimeout(() => { snd("thunk"); if (!reduced()) { card.classList.add("shake"); } }, many ? 300 : 380);
    tm = setTimeout(done, many ? 7000 : 5200);
  }

  /* ---------- the golden bagel: it flies into the little tracker in the corner ---------- */
  let trk = null, trkT = null;
  function tracker(gotStr, msg, gameJust) {
    if (!trk) { trk = document.createElement("div"); trk.className = "bs-track"; document.body.appendChild(trk); trk.addEventListener("click", () => open("bagels")); }
    trk.innerHTML = `<div class="bs-trk-t">🥯 Golden bagels today</div><div class="bs-slots">${D.BAGEL_GAMES.map(g => `<span class="bs-slot${gotStr.includes(g.id[0]) ? " got" : ""}${g.id === gameJust ? " just" : ""}" title="${esc(g.n)}">${gotStr.includes(g.id[0]) ? icon("bagel", "#ffcf4a", 28) : icon(GAME_IC[g.id], "#9aa0ba", 20)}</span>`).join("")}</div><div class="bs-trk-m">${msg}</div>`;
    trk.classList.add("on"); clearTimeout(trkT); trkT = setTimeout(() => trk.classList.remove("on"), 5200);
  }
  function flyBagel(at, cb) {
    ensureDefs();
    let x = innerWidth / 2, y = innerHeight / 2;
    if (at && at.getBoundingClientRect) { const r = at.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; } else if (at && isFinite(at.x)) { x = at.x; y = at.y; }
    const b = document.createElement("div"); b.className = "bs-fly"; b.innerHTML = icon("bagel", "#e0a21a", 56);
    b.style.left = x + "px"; b.style.top = y + "px"; document.body.appendChild(b);
    snd("bagel");
    if (reduced()) { setTimeout(() => { b.remove(); cb(); }, 250); return; }
    requestAnimationFrame(() => { b.classList.add("pop"); setTimeout(() => { b.classList.add("go"); b.style.left = (innerWidth - 90) + "px"; b.style.top = "42px"; setTimeout(() => { b.remove(); cb(); }, 650); }, 520); });
  }
  async function bagel(game, at) {
    if (!D.BAGEL_GAMES.some(g => g.id === game)) return { ok: false };
    const t0 = st && st.today === today() && st.bagels ? st.bagels.today : "";
    if (!token()) { const lf = localFound(); if (!lf.includes(game[0])) LS.set(LOFF, JSON.stringify({ day: today(), g: lf + game[0] })); flyBagel(at, () => tracker(localFound(), "🔐 Log in to keep your golden bagels (and stamps)!", game)); return { ok: false, logged: false }; }
    const p = api("/stamps/bagel", { game });
    flyBagel(at, async () => {
      const r = await p;
      if (!r.ok) { tracker(t0, esc(r.j.error || "Couldn’t save that bagel. Try again later."), ""); return; }
      const fresh = r.j.fresh || []; r.j.fresh = [];
      setState(r.j);
      const g = r.j.bagels.today, n = g.length;
      tracker(g, r.j.bagelDay ? `🎉 <b>BAGEL DAY!</b> All four found${r.j.bagels.streak > 1 ? " · 🔥 " + r.j.bagels.streak + " days in a row" : ""}` : r.j.already ? "Already found today’s bagel here." : `<b>${n} / 4</b> found today${n < 4 ? " · keep hunting in the other games!" : ""}`, game);
      if (fresh.length) setTimeout(() => celebrate(fresh.filter(id => D.BY_ID[id])), 900);
    });
    return { ok: true, logged: true };
  }
  async function claim(id) {
    if (!token() || !D.CLAIMABLE.includes(id) || have()[id]) return;
    const r = await api("/stamps/claim", { id }); if (r.ok) { setState(r.j); if (isOpen()) draw(false); if (id === "bac_year1" && D.BY_ID[id] && (r.j.fresh || []).includes(id)) setTimeout(() => celebrate([id]), 1500); }   // (the New Year stamp gets its popup)
    return r;
  }

  /* ---------- BAC News and the live nods ---------- */
  let newsP = null, newsAt = 0, liveP = null, liveAt = 0;
  function news() { if (!newsP || Date.now() - newsAt > 60000) { newsAt = Date.now(); newsP = api("/stamps/news").then(r => (r.ok && Array.isArray(r.j.items) ? r.j.items : [])); } return newsP; }
  function live() { if (!liveP || Date.now() - liveAt > 300000) { liveAt = Date.now(); liveP = api("/stamps/live").then(r => (r.ok ? r.j : {})); } return liveP; }
  const GAME_E = { bac: "📮", ktca: "📞", poly: "🎲", life: "🌱", mon: "🎒", bb: "🎧" };
  async function ticker(el) {
    if (!el) return; const items = (await news()).slice(0, 12);
    if (!items.length) { el.hidden = true; return; }
    const line = items.map(i => `<span>${GAME_E[i.game] || "📰"} ${esc(i.text)}</span>`).join('<span class="bs-dot">·</span>');
    el.hidden = false; el.classList.add("bs-tick");
    el.innerHTML = `<b class="bs-tick-l">📰 BAC News</b><div class="bs-tick-v"><div class="bs-tick-s" style="--t:${Math.max(18, items.length * 7)}s">${line}<span class="bs-dot">·</span>${line}</div></div>`;
    tickAdm();
  }
  function tickAdm() {   // admins: the label opens the admin news page (a dot = headlines you haven't seen)
    document.querySelectorAll(".bs-tick-l").forEach(l => {
      const a = isAdmin(); l.classList.toggle("adm", a); l.title = a ? "Admin: see every headline" : "";
      l.innerHTML = "📰 BAC News" + (a ? ' <span class="bs-tadm">🛠' + (adminNew() ? "<i></i>" : "") + "</span>" : "");
    });
  }
  document.addEventListener("click", e => { const l = e.target.closest && e.target.closest(".bs-tick-l.adm"); if (l) open("admin"); });

  /* ---------- how rare each stamp is (the % of players on the leaderboards who have it, like Keep the Call Alive's achievements) ---------- */
  const RS = { n: 0, c: {}, at: 0, p: null };
  function rarity(force) {
    if (!RS.p || force || Date.now() - RS.at > 300000) { RS.at = Date.now(); RS.p = api("/stamps/stats").then(r => { if (r.ok && r.j && r.j.c) { RS.n = r.j.n || 0; RS.c = r.j.c; if (isOpen()) draw(false); } return RS; }); }
    return RS.p;
  }
  const rarPct = id => (RS.n > 0 ? (RS.c[id] || 0) / RS.n * 100 : null);
  const rarTxt = p => (p === null ? "" : p === 0 ? "0%" : RS.n < 100 ? Math.round(p) + "%" : p < 0.1 ? "<0.1%" : p < 10 ? p.toFixed(1) + "%" : Math.round(p) + "%");   // few players: no fake decimals
  const rarCls = p => (p === null ? "" : p === 0 ? "r0" : p < 10 ? "r4" : p < 25 ? "r3" : p < 50 ? "r2" : "r1");   // under 10% = the rarest
  const rarSay = id => { const k = RS.c[id] || 0, n = RS.n; return k === 0 ? `Nobody has this one yet (of ${n} player${n === 1 ? "" : "s"}). Be the first!` : `${k} of ${n} player${n === 1 ? "" : "s"} ${k === 1 ? "has" : "have"} this stamp (${rarTxt(rarPct(id))})`; };
  const rarTag = id => { const p = rarPct(id); return p === null ? "" : `<i class="bs-rar ${rarCls(p)}" title="${esc(rarSay(id))}">${rarTxt(p)}</i>`; };

  /* ---------- buttons that open the book (each page makes its own; they get a count and a NEW dot) ---------- */
  function refreshButtons() {
    const c = count();
    document.querySelectorAll("[data-bs-count]").forEach(b => { b.textContent = token() ? c.got + "/" + c.total : ""; });
    document.querySelectorAll("[data-bs-dot]").forEach(b => { b.hidden = !(token() && c.unseen); });
    tickAdm();
  }

  /* ---------- start ---------- */
  function init(o) {
    opts = Object.assign(opts, o || {});
    if (inited) return; inited = true;
    refreshButtons(); ensureDefs();
    setTimeout(() => check(true), 1200);
    setInterval(() => { if (!document.hidden) check(false); }, 6 * 60e3);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastAsk > 60000) check(false); });
    addEventListener("storage", e => { if (e.key === "bac-token") check(true); });
    addEventListener("bac-login", () => check(true));
    playTime();
  }
  // ⏱ while a game is open, on screen and being played, tell the server every 2 minutes (admins see how long everyone plays, in the hub).
  // Going off screen sends one last ping, and coming back sends a "fresh" one, so time away doesn't count.
  function playTime() {
    if (!opts.game || opts.game === "hub") return;
    const ping = fresh => {   // keepalive: the last one still gets there when the tab is closing
      const t = token(); if (!t || window.BAC_VIEW_ONLY) return;   // (BACemon's save viewer for admins isn't playing)
      try { fetch(API + "/presence", { method: "POST", keepalive: true, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ game: opts.game, fresh: fresh ? 1 : 0 }) }).catch(() => {}); } catch (e) {}
    };
    // away from the keyboard with the game still open: after 10 minutes with no tap, key or scroll it stops counting (like Keep the Call Alive's own play time)
    let lastIn = Date.now();
    ["pointerdown", "keydown", "touchstart", "wheel"].forEach(k => addEventListener(k, () => { lastIn = Date.now(); }, { passive: true, capture: true }));
    setTimeout(() => ping(true), 4000);
    setInterval(() => { if (!document.hidden && Date.now() - lastIn < 10 * 60e3) ping(false); }, 120e3);
    document.addEventListener("visibilitychange", () => ping(!document.hidden));
    addEventListener("pagehide", () => { if (!document.hidden) ping(false); });
  }

  return { init, open, close, isOpen, check, bagel, found, cross, xOn, claim, news, live, ticker, icon, on: (k, f) => { (subs[k] = subs[k] || []).push(f); }, count, stampSVG: (id, mode) => { ensureDefs(); return stampSVG(D.BY_ID[id], mode || "got"); }, today, refresh: refreshButtons, isAdmin,
    rarity, rarTag, rarPct, rarTxt, rarSay };
})();

window.BACStamps = BACStamps;   // pages check window.BACStamps before using it
