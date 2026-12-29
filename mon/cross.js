/* ==========================================================================
   mon/cross.js  |  BACemon and the other BAC games (the 📮 Stamp Book, shared/stamps.js)
   All of it is just for show: nothing here changes battles, items, quests or the completion %.
   The only thing a save file remembers is the day you last found the golden bagel (G.gbDay).
     🥯 today's golden bagel: it sparkles on a free spot in a town you've been to (a different one each day).
        Step on it or press A. The Bagel Detector knows which town it's in.
     📺 BAC News breaks in on the TVs, and the live nods: the KEEP THE CALL ALIVE cabinet shows the real #1,
        the BACopoly table the last online winner, and the BACLife TV this week's longest life.
     ⭐ the Winner sticker on page 1 of the Trainer Card (a BACopoly stamp unlocks it)
     📮 STAMPS in the ONLINE menu opens the book (net.js)
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M; if (!M) return;
  const BS = () => window.BACStamps || null;
  const say = (t, who) => M.say(t, who);
  // free spots in each town you can fly to (worked out from the maps: reachable, out of the way of doors, signs, people and grass)
  const SPOTS = {
    lobby: [[18, 15], [18, 9], [14, 11], [2, 16], [15, 6], [11, 2]],
    vanilla: [[30, 11], [27, 14], [29, 21], [28, 6], [24, 22], [24, 9]],
    illinois: [[2, 23], [7, 24], [5, 20], [10, 21], [13, 24], [8, 18]],
    mcc: [[3, 1], [1, 5], [10, 1], [1, 11], [5, 7], [1, 19]],
    home2: [[1, 19], [27, 18], [4, 16], [7, 19], [23, 20], [2, 11]],
    harpy_hollow: [[28, 7], [27, 15], [21, 21], [23, 6], [24, 12], [21, 15]],
  };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const today = () => (BS() ? BS().today() : new Date().toISOString().slice(0, 10));
  const townName = id => { try { return M.build(id).def.name || id; } catch (e) { return id; } };
  // text from the server, cut down to letters the game's font has (names can have emoji and such)
  M.plain = function (s, max) {
    const F = window.ART && ART.FONT; let out = "";
    for (const ch of String(s || "")) out += !F || F[ch] || "’‘“”—–".includes(ch) ? ch : "";
    out = out.replace(/\s+/g, " ").trim();
    return max && out.length > max ? out.slice(0, max - 3) + "..." : out;
  };

  /* ---------- 🥯 today's golden bagel ---------- */
  let memo = { k: "", v: null };
  function spot() {
    const G = M.G; if (!G || !BS()) return null;
    const day = today();
    if (G.gbDay === day || BS().found("mon")) return null;
    const towns = Object.keys(SPOTS).filter(t => G.visited && G.visited[t]); if (!towns.length) return null;
    const k = day + ":" + towns.join(",") + ":" + (G.tid || 0);
    if (memo.k !== k) {
      const h = hash(k), t = towns[h % towns.length], list = SPOTS[t], p = list[(h >>> 8) % list.length];
      memo = { k, v: { map: t, x: p[0], y: p[1] } };
    }
    return memo.v;
  }
  M.dailySpot = spot;
  const BAGEL = (window.BAC_STAMPS && BAC_STAMPS.ICONS.bagel || "").split("/");
  function drawBagel(sx, sy) {
    const ctx = M.ctx(), f = Math.floor(Date.now() / 160) % 8;
    const img = M.getc("gbagel", () => ART.fromRows(BAGEL.map(r => (r + "................").slice(0, 16).replace(/#/g, "k").replace(/\+/g, "Y")), { k: "#7a4a00", Y: "#f8c838" }, 16));
    const bob = f < 4 ? 0 : -1;
    ctx.globalAlpha = .35; ctx.fillStyle = "#000"; ctx.fillRect(sx + 3, sy + 13, 10, 2); ctx.globalAlpha = 1;
    ctx.drawImage(img, sx, sy - 2 + bob);
    // a sparkle that moves around it
    const pts = [[1, 1], [13, 0], [14, 9], [2, 11]], [px, py] = pts[Math.floor(Date.now() / 420) % 4];
    if (f % 2 === 0) { ctx.fillStyle = "#fff"; ctx.fillRect(sx + px, sy + py - 1 + bob, 1, 3); ctx.fillRect(sx + px - 1, sy + py + bob, 3, 1); }
  }
  M.dailyItem = id => { const s = spot(); return s && s.map === id ? { x: s.x, y: s.y, draw: drawBagel } : null; };
  M.dailyAt = (id, x, y) => { const s = spot(); return !!(s && s.map === id && s.x === x && s.y === y); };
  M.dailyPick = async function () {
    const s = spot(); if (!s) return;
    M.G.gbDay = today();
    M.sfx && M.sfx("keyitem");
    const cv = document.getElementById("scr"), r = cv && cv.getBoundingClientRect();
    if (BS()) BS().bagel("mon", r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null);
    await say("{p} found today's GOLDEN BAGEL!");
    await say(window.Net && Net.token() ? "It went straight into your BAC Stamp Book. Find the other three in the other BAC games for a Bagel Day!" : "Log in (ONLINE menu) to keep golden bagels in your BAC Stamp Book.");
    M.save && M.save();
  };
  // a little heads-up when you walk into the town where it is
  let lastMap = "", toldDay = "";
  setInterval(() => {
    const m = M.curMap && M.curMap(); if (!m || !M.G) return;
    if (m.id !== lastMap) {
      lastMap = m.id; const s = spot();
      if (s && s.map === m.id && toldDay !== today() && M.toast) { toldDay = today(); M.toast("Today's golden bagel is somewhere in this town!", { col: "#f8d038", life: 260 }); }
    }
  }, 700);
  // the Bagel Detector points at it too
  const detect0 = M.keyItems && M.keyItems.detect;
  if (detect0) M.keyItems.detect = async function () {
    const s = spot(), m = M.curMap();
    if (s && m && s.map === m.id) {
      const P = M.P, dx = s.x - P.x, dy = s.y - P.y, d = Math.abs(dx) + Math.abs(dy);
      M.sfx && M.sfx("tick"); for (let k = 0; k < 3; k++) { M.sfx && M.sfx("spot"); await M.wait(10); }
      if (d === 0) { await say("BEEP BEEP BEEP! Today's golden bagel is right under your feet!"); return; }
      P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      await say(d <= 4 ? "BEEP! BEEP! Today's golden bagel is close by, this way!" : "beep... beep... Today's golden bagel is somewhere this way."); return;
    }
    await detect0();
    if (s) await say("The Bagel Detector also picks up today's golden bagel. It's in " + townName(s.map) + "!");
  };

  /* ---------- 📺 BAC News and the live nods ---------- */
  let live = {}, news = [], newsK = 0;
  function fetchAll() {
    if (!BS()) return;
    BS().live().then(j => { live = j || {}; }).catch(() => {});
    BS().news().then(a => { news = Array.isArray(a) ? a : []; }).catch(() => {});
  }
  setTimeout(fetchAll, 2500); setInterval(fetchAll, 5 * 60e3);
  const big = n => { n = +n || 0; const S = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"]; let i = 0; while (n >= 1000 && i < S.length - 1) { n /= 1000; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : Math.round(n)) + S[i]; };
  const LIVE = {
    n_arcade: orig => { const k = live.ktca, n = k && M.plain(k.name, 16); if (!n) return orig; return [orig[0], "The high score is held by " + n.toUpperCase() + ": " + big(k.tot) + " commitment." + (/merit ?master/i.test(n) ? " Of course it is." : "")]; },
    n_bacopoly: orig => { const p = live.poly, n = p && M.plain(p.name, 16); if (!n) return orig; return [orig[0], "A sticky note on the box: \"Last online winner: " + n + "!\""]; },
    bactv: orig => { const l = live.life, n = l && M.plain(l.name, 16); if (!n) return orig; return ["BACLife is on the TV. " + n + "'s character lived to " + l.age + (l.week ? " this week!" : "!")]; },
  };
  const withNews = orig => {
    if (!news.length) return orig;
    const it = news[newsK++ % Math.min(news.length, 8)], t = M.plain(it.text, 90);
    return t ? [].concat(orig, "BAC NEWS breaks in: " + t) : orig;
  };
  // swap in live text on those tiles (the maps aren't built yet when this runs)
  if (M.MAPS || window.MAPS) {
    const maps = M.MAPS || window.MAPS;
    for (const id in maps) {
      const leg = maps[id] && maps[id].legend; if (!leg) continue;
      for (const ch in leg) {
        const L = leg[ch]; if (!L || typeof L !== "object") continue;
        const dsc = Object.getOwnPropertyDescriptor(L, "say"); if (!dsc || !("value" in dsc) || !dsc.value || typeof dsc.value === "function") continue;   // leave getters and functions alone
        const orig = [].concat(L.say);
        if (L.t === "n_arcade") L.say = () => LIVE.n_arcade(orig);
        else if (L.t === "n_bacopoly") L.say = () => LIVE.n_bacopoly(orig);
        else if ((L.t === "n_tv" || L.t === "y_tv") && /^BACLife is on the TV/.test(orig[0])) L.say = () => withNews(LIVE.bactv(orig));
        else if (L.t === "n_tv" || L.t === "y_tv") L.say = () => withNews(orig);
      }
    }
  }

  /* ---------- stickers on the Trainer Card (Stamp Book unlocks): ⭐ Winner (BACopoly), 🥯 golden bagel (Bagel Day), 📞 call (100 KtCA achievements) ---------- */
  // each is a 20x20 round sticker: a white rim, a dark outline, and a picture in the middle
  function sticker(key, inner, pal) {
    return M.getc(key, () => {
      const rows = [];
      for (let j = 0; j < 20; j++) {
        let r = "";
        for (let i = 0; i < 20; i++) { const d = Math.hypot(i - 9.5, j - 9.5); r += d <= 7.3 ? inner(i, j, d) : d <= 8.7 ? "W" : d <= 9.7 ? "k" : "."; }
        rows.push(r);
      }
      return ART.fromRows(rows, Object.assign({ W: "#f8f8f8", k: "#283040" }, pal), 20);
    });
  }
  const winner = () => sticker("sticker", (i, j) => {
    let c = "Y";
    if (j >= 3 && j <= 4 && i >= 7 && i <= 10) c = "o";   // a shine
    if (i >= 6 && i <= 13 && j >= 6 && j <= 13) c = i === 6 || i === 13 || j === 6 || j === 13 ? "k" : "w";   // a little die showing five
    if ([[8, 8], [11, 8], [8, 11], [11, 11]].some(([a, b]) => i === a && j === b)) c = "k";
    if ((i === 9 || i === 10) && (j === 9 || j === 10)) c = i === j ? "k" : "w";
    return c;
  }, { Y: "#e8b020", w: "#ffffff", o: "#fff4b0" });
  const bagelSt = () => sticker("sticker_bagel", (i, j, d) => {
    const b = Math.hypot(i - 9.5, j - 9.8);
    if (b < 2.2) return "c";                                       // the hole
    if (b < 6.3) {                                                 // the bagel: golden, darker underneath, a few sesame seeds
      if ([[7, 6], [12, 6], [6, 10], [13, 9], [9, 13], [11, 13]].some(([a, q]) => a === i && q === j)) return "s";
      if (b > 5.2 && j > 10) return "y"; if (b < 3.2 && j < 9) return "y";
      return (i < 9 && j < 8 && b > 4) ? "o" : "Y";
    }
    return "c";
  }, { c: "#c8e0f8", Y: "#e8a830", y: "#b87818", o: "#f8d878", s: "#fff8e0" });
  const PHONE = ["...........", ".##........", ".###.......", ".###.......", "..##.......", "..###......", "...###.....", "....####.##", ".....######", "......#####", ".........##"];
  const callSt = () => sticker("sticker_call", (i, j) => { const r = PHONE[j - 4], c = r && r[i - 4]; return c === "#" ? "w" : (i + j) % 7 === 0 && j < 8 ? "B" : "b"; }, { b: "#3858c8", B: "#5878e0", w: "#ffffff" });
  M.cardSticker = function (x, y) {
    const bs = BS(); if (!bs) return;
    const on = k => (bs.xOn ? bs.xOn(k) : !!bs.cross()[k]), ctx = M.ctx();
    if (on("sticker_bagel")) ctx.drawImage(bagelSt(), x - 40, y - 28);
    if (on("sticker_call")) ctx.drawImage(callSt(), x - 38, y);
    if (on("sticker")) ctx.drawImage(winner(), x, y);
  };

  /* ---------- the book: STAMPS in the ONLINE menu (net.js), and the game stops reading keys while it's open ---------- */
  if (BS()) BS().init({ game: "mon", lock: on => { if (on) M.inputLocked = true; else if (!document.querySelector("#modal.on") && !(window.BACSocial && BACSocial.isOpen())) M.inputLocked = false; } });
})();
