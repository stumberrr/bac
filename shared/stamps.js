/* ==========================================================================
   shared/stamps.js  |  THE BAC STAMP BOOK, for every BAC page
   One collection for the whole site: stamps from every game, the daily golden bagel hunt and BAC News.
   Needs shared/stampdata.js first (the catalog, window.BAC_STAMPS) and shared/stamps.css.
   Draws its own windows (classes .bs-*), so any page can use it. Everything here is just for show,
   and it all fails quietly (no internet, no login: the book still opens, it's just empty).

     BACStamps.init({ game, lock })   game = "hub" | "ktca" | "poly" | "life" | "mon"; lock(on) is called while a window is open (BACemon stops reading keys)
     BACStamps.open(page)             the book (page = "bac", "ktca", "poly", "life", "mon" or "bagels")
     BACStamps.isOpen()
     BACStamps.check(force)           ask the server again (after a save, a finished game...): new stamps get stamped onto the screen
     BACStamps.bagel(game, at)        today's golden bagel was found in this game (at = {x, y} on screen, or an element)
     BACStamps.found(game)            has today's golden bagel in this game been found already?
     BACStamps.cross()                what other games' stamps unlock here: { dice, sticker, badge, headset }
     BACStamps.claim(id)              one of the two stamps a page reports itself (CLAIMABLE in stampdata.js)
     BACStamps.news() / live()        BAC News items / the live nods data (promises, cached)
     BACStamps.ticker(el)             a scrolling BAC News line inside el
     BACStamps.icon(key, ink, px)     one of the pixel icons as an <svg> string
     BACStamps.on("state", fn)        fn(state) whenever the server answers
     BACStamps.count()                { got, total, unseen }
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
    st = { have: j.have, today: j.today, bagels: j.bagels, cross: j.cross, prog: j.prog, at: Date.now() };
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
      return `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="${sh.d}" fill="#0000000a" stroke="#7d7464" stroke-opacity=".45" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>${faint}</svg>`;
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
      <path d="${sh.d}" fill="${ink}" fill-opacity="${s.r ? .16 : .08}" stroke="${ink}" stroke-width="3.4" stroke-linejoin="round"/>${inner}${text}<g shape-rendering="crispEdges">${iconG}</g></g></svg>`;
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
      } else {   // a golden bagel: two bright chiptune notes
        [[1319, 0], [1976, .09]].forEach(([f, dt]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "square"; o.frequency.value = f; g.gain.setValueAtTime(.18, t + dt); g.gain.exponentialRampToValueAtTime(.001, t + dt + .16); o.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + .18); });
      }
    } catch (e) {}
  }

  /* ---------- the book ---------- */
  let root = null, page = "bac", detail = null;
  const isOpen = () => !!(root && root.classList.contains("on"));
  function build() {
    if (root) return; ensureDefs();
    root = document.createElement("div"); root.className = "bs"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "BAC Stamp Book");
    root.innerHTML = '<div class="bs-book"><div class="bs-head"><div class="bs-title"><span class="bs-logo">' + icon("stamp", "#d9ffff", 22) + '</span><b>BAC Stamp Book</b></div><div class="bs-prog" id="bs-prog"></div><button class="bs-b bs-snd" aria-label="Sound"></button><button class="bs-b bs-x" aria-label="Close">✕</button></div><div class="bs-tabs" id="bs-tabs"></div><div class="bs-page" id="bs-page"></div><div class="bs-detail" id="bs-detail" hidden></div></div>';
    document.body.appendChild(root);
    root.addEventListener("click", onClick);
    addEventListener("keydown", e => { if (!isOpen()) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (detail) closeDetail(); else close(); } }, true);
  }
  function open(p) {
    build();
    if (p && (PAGE[p] || p === "bagels")) page = p;
    else if (!root.classList.contains("was")) page = PAGE[opts.game] ? opts.game : "bac";   // the first time, open on this game's page
    root.classList.add("on", "was"); document.documentElement.classList.add("bs-lock");
    if (opts.lock) try { opts.lock(true); } catch (e) {}
    draw(true);
    if (token()) { check(true).then(() => { if (isOpen()) draw(false); }); if (!have().bac_hello) claim("bac_hello"); }
  }
  function close() {
    if (!root) return; root.classList.remove("on"); closeDetail(); document.documentElement.classList.remove("bs-lock");
    if (opts.lock) try { opts.lock(false); } catch (e) {}
    refreshButtons();
  }
  function onClick(e) {
    if (e.target === root || e.target.closest(".bs-x")) { close(); return; }
    if (e.target.closest(".bs-snd")) { LS.set(MUTE, muted() ? "0" : "1"); drawHead(); if (!muted()) snd("thunk"); return; }
    const t = e.target.closest("[data-tab]"); if (t) { page = t.dataset.tab; draw(true); return; }
    const c = e.target.closest("[data-st]"); if (c) { openDetail(c.dataset.st); return; }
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
      + `<button data-tab="bagels" class="${page === "bagels" ? "on" : ""}" style="--tc:#d9731a">🥯 <span>Bagels</span></button>`;
    const pg = root.querySelector("#bs-page");
    pg.innerHTML = page === "bagels" ? bagelsHTML() : pageHTML(page);
    const paper = (PAGE[page] || { paper: "#f7efd9" }).paper; pg.style.setProperty("--paper", paper); root.querySelector(".bs-book").style.setProperty("--paper-tab", paper);
    if (flip && !reduced()) { pg.classList.remove("flip"); void pg.offsetWidth; pg.classList.add("flip"); }
    pg.scrollTop = 0;
    // stamps you've now seen lose their NEW ribbon next time
    if (PAGE[page]) { let ch = 0; D.LIST.forEach(s => { if (s.g === page && h[s.id] && !seen.has(s.id)) { seen.add(s.id); ch = 1; } }); if (ch) saveSeen(); }
  }
  function loginNote() {
    return `<div class="bs-note">🔐 <b>Log in to collect stamps.</b> Use the account button in any BAC game (it’s the same account everywhere). Everything you’ve already done in the games counts as soon as you do.</div>`;
  }
  function pageHTML(pid) {
    const p = PAGE[pid], h = have(), list = D.LIST.filter(s => s.g === pid), [a, b] = pageCount(pid);
    const head = `<div class="bs-ph"><div><h3>${p.e} ${esc(p.n)}</h3><small>${a} of ${b} stamps${pid === "bac" ? " · stamps for the whole site" : ""}</small></div>${p.href && opts.game !== pid ? `<a class="bs-play" href="${p.href}">Play ▸</a>` : ""}</div>`;
    const cells = list.map(s => {
      const got = !!h[s.id], hide = s.hide && !got, isNew = got && !seen.has(s.id);
      return `<button class="bs-cell${got ? " got" : ""}${s.r ? " r" + s.r : ""}" data-st="${s.id}" style="--r:${tilt(s.id)}" aria-label="${esc(hide ? "Hidden stamp" : s.n)}${got ? " (collected)" : ""}">
        <span class="bs-st">${stampSVG(s, got ? "got" : hide ? "hidden" : "empty")}</span>${isNew ? '<em class="bs-newtag">NEW</em>' : ""}${s.x ? '<em class="bs-gift" title="Unlocks something in another BAC game">🎁</em>' : ""}
        <b>${esc(hide ? "???" : s.n)}</b><small>${got ? when(h[s.id]) : hide ? "Keep playing…" : esc(progText(s) || "")}</small></button>`;
    }).join("");
    return head + (token() ? "" : loginNote()) + `<div class="bs-grid">${cells}</div>`;
  }
  // "7 / 25" under stamps that count something (from the numbers the server sent)
  const NUM = {
    bac_b25: ["b", "total", 25], bac_b100: ["b", "total", 100], bac_b3: ["b", "best", 3], bac_b7: ["b", "best", 7],
    k_boss50: ["k", "boss", 50], k_ach25: ["k", "ach", 25], k_ach100: ["k", "ach", 100], k_card: ["k", "cards", 25],
    p_games25: ["p", "games", 25], p_lvl10: ["p", "level", 10], p_ach10: ["p", "nach", 10], l_lives10: ["l", "lives", 10], l_ach: ["l", "nach", 15], m_dex50: ["m", "dex", 50], m_badge8: ["m", "badges", 8],
  };
  function progOf(s) {
    const n = NUM[s.id], pr = st && st.prog; if (!n || !pr || !pr[n[0]]) return null;
    const v = +pr[n[0]][n[1]] || 0; return v > 0 ? [Math.min(v, n[2]), n[2]] : null;
  }
  function progText(s) {
    const c = count();
    if (s.id === "bac_s10" || s.id === "bac_s25" || s.id === "bac_s40") { const need = +s.id.slice(5); return token() && c.got ? Math.min(c.got, need) + " / " + need : ""; }
    const p = progOf(s); return p ? p[0].toLocaleString("en-US") + " / " + p[1].toLocaleString("en-US") : "";
  }
  function openDetail(id) {
    const s = D.BY_ID[id]; if (!s || !root) return;
    const h = have(), got = !!h[id], hide = s.hide && !got, cr = s.x && D.CROSS[s.x], p = !got && progOf(s);
    const box = root.querySelector("#bs-detail"); detail = id;
    box.innerHTML = `<div class="bs-dcard${got ? " got" : ""}${s.r ? " r" + s.r : ""}">
      <div class="bs-dst" style="--r:${tilt(id)}">${stampSVG(s, got ? "got" : hide ? "hidden" : "empty")}</div>
      <h3>${esc(hide ? "???" : s.n)}</h3>
      <p>${esc(hide ? "A secret stamp. Keep playing " + (PAGE[s.g] || {}).n + " to find out." : s.d)}</p>
      ${got ? `<p class="bs-when">✅ Stamped ${when(h[id])}</p>` : p ? `<div class="bs-bar bs-dprog"><i style="width:${Math.round(p[0] / p[1] * 100)}%"></i></div><p class="bs-when">${p[0].toLocaleString("en-US")} / ${p[1].toLocaleString("en-US")}</p>` : ""}
      ${s.r === 1 ? '<p class="bs-rare">✨ Gold stamp</p>' : s.r === 2 ? '<p class="bs-rare holo">🌈 Holographic stamp</p>' : ""}
      ${cr && !hide ? `<div class="bs-cross">🎁 <b>${got ? "Unlocked" : "Unlocks"}: ${esc(cr.n)}</b><br><small>${esc(cr.d)}</small></div>` : ""}
      <small class="bs-tap">Tap anywhere to close</small></div>`;
    box.hidden = false; box.classList.remove("in"); void box.offsetWidth; box.classList.add("in");
  }
  function closeDetail() { detail = null; if (root) { const b = root.querySelector("#bs-detail"); b.hidden = true; b.innerHTML = ""; } }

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
    const many = it.many, s = many ? null : D.BY_ID[it.id], cr = s && s.x && D.CROSS[s.x];
    const big = many ? `<div class="bs-pile">${many.slice(0, 6).map((id, k) => `<span class="bs-mini" style="--r:${tilt(id)};--d:${.25 + k * .18}s">${stampSVG(D.BY_ID[id], "got")}</span>`).join("")}</div>`
      : `<div class="bs-pbig${s.r ? " r" + s.r : ""}" style="--r:${tilt(s.id)}">${stampSVG(s, "got")}<span class="bs-splat"></span></div>`;
    popEl.innerHTML = `<div class="bs-pcard${s && s.r ? " r" + s.r : ""}" role="status"><div class="bs-ptop">${many ? "📮 " + many.length + " NEW STAMPS!" : s.r === 2 ? "🌈 HOLOGRAPHIC STAMP!" : s.r === 1 ? "✨ GOLD STAMP!" : "📮 NEW STAMP!"}</div>${big}
      <b>${many ? "Your Stamp Book is filling up" : esc(s.n)}</b><small>${many ? "Everything you’d already done in the BAC games counts. Open the book to see them all." : esc(s.d)}</small>
      ${cr ? `<div class="bs-cross sm">🎁 Unlocked: <b>${esc(cr.n)}</b> (${esc(cr.d.replace(/^A /, "a "))})</div>` : ""}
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
    const r = await api("/stamps/claim", { id }); if (r.ok) { setState(r.j); if (isOpen()) draw(false); }
  }

  /* ---------- BAC News and the live nods ---------- */
  let newsP = null, newsAt = 0, liveP = null, liveAt = 0;
  function news() { if (!newsP || Date.now() - newsAt > 60000) { newsAt = Date.now(); newsP = api("/stamps/news").then(r => (r.ok && Array.isArray(r.j.items) ? r.j.items : [])); } return newsP; }
  function live() { if (!liveP || Date.now() - liveAt > 300000) { liveAt = Date.now(); liveP = api("/stamps/live").then(r => (r.ok ? r.j : {})); } return liveP; }
  const GAME_E = { bac: "📮", ktca: "📞", poly: "🎲", life: "🌱", mon: "🎒" };
  async function ticker(el) {
    if (!el) return; const items = (await news()).slice(0, 12);
    if (!items.length) { el.hidden = true; return; }
    const line = items.map(i => `<span>${GAME_E[i.game] || "📰"} ${esc(i.text)}</span>`).join('<span class="bs-dot">·</span>');
    el.hidden = false; el.classList.add("bs-tick");
    el.innerHTML = `<b class="bs-tick-l">📰 BAC News</b><div class="bs-tick-v"><div class="bs-tick-s" style="--t:${Math.max(18, items.length * 7)}s">${line}<span class="bs-dot">·</span>${line}</div></div>`;
  }

  /* ---------- buttons that open the book (each page makes its own; they get a count and a NEW dot) ---------- */
  function refreshButtons() {
    const c = count();
    document.querySelectorAll("[data-bs-count]").forEach(b => { b.textContent = token() ? c.got + "/" + c.total : ""; });
    document.querySelectorAll("[data-bs-dot]").forEach(b => { b.hidden = !(token() && c.unseen); });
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
  }
  return { init, open, close, isOpen, check, bagel, found, cross, claim, news, live, ticker, icon, on: (k, f) => { (subs[k] = subs[k] || []).push(f); }, count, stampSVG: (id, mode) => stampSVG(D.BY_ID[id], mode || "got"), today, refresh: refreshButtons };
})();

window.BACStamps = BACStamps;   // pages check window.BACStamps before using it
