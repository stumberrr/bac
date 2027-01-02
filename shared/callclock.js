/* ==========================================================================
   shared/callclock.js  |  📞 THE CALL: how long the real BAC Discord call has been going, and what's next
   Counted from the exact moment the call started: January 1, 2026 at 12:00:00.226 AM EST (the "started a call" message's
   id says so; Keep the Call Alive's "Real call" clock, call/js/config.js REAL_START, uses the same moment). Used by the live bar at the top of the hub and by tracker.html.
   BetterBAC (the Discord plugin) tells the BAC server what Discord shows about the call, so state() knows if it ended (the clock
   stops there), if a new one started (it counts that one), and when someone last checked. Until the server answers, or if it
   can't be reached, the clock counts from the start like before.
   ========================================================================== */
(function () {
  const START = Date.UTC(2026, 0, 1, 5, 0, 0, 226), S = 1e3, MIN = 6e4, H = 36e5, D = 864e5;
  // the call-day colors, same as Keep the Call Alive's LOGO_COLORS: a new gradient every 100 days [left, right, text]
  const GRADIENTS = [["#000000", "#3533CD", "#D9FFFF"], ["#224AA8", "#B56FDC", "#A7D8FF"], ["#6815BB", "#F42400", "#FFBD59"], ["#60FFEC", "#E077FF", "#FAE46C"]];
  const WR = 35640 * H;   // the world record we're chasing: 35,640 hours (ended April 10, 2025), like call/js/config.js WR_HOURS
  const year = n => Date.UTC(2026 + n, 0, 1, 5, 0, 0, 226), half = n => Date.UTC(2026 + n, 6, 1, 4, 0, 0, 226);
  // [when, emoji, name, a note, show the time too]
  const MS = [
    [START + 7 * D, "📅", "1 week", ""],
    [START + 1e6 * S, "⏱️", "1 million seconds", "", 1],
    [Date.UTC(2026, 1, 1, 5, 0, 0, 226), "🗓️", "1 month", ""],
    [START + 1000 * H, "🕐", "1,000 hours", "", 1],
    [START + 100 * D, "💯", "100 days", ""],
    [START + 1e7 * S, "🔟", "10 million seconds", "", 1],
    [half(0), "🌗", "Half a year", ""],
    [START + 200 * D, "✌️", "200 days", ""],
    [START + 5000 * H, "🕔", "5,000 hours", "", 1],
    [START + 246 * D, "⭐", "246 days", ""],
    [START + 300 * D, "🔥", "300 days", ""],
    [year(1), "🎆", "1 year", "New Year's 2027"],
    [START + 400 * D, "🎂", "400 days", ""],
    [START + 1e4 * H, "🧠", "10,000 hours", "", 1],
    [START + 500 * D, "🎉", "500 days", ""],
    [half(1), "🌗", "1½ years", ""],
    [START + 5e7 * S, "🔢", "50 million seconds", "", 1],
    [START + 600 * D, "🚀", "600 days", ""],
    [START + 1e6 * MIN, "⏳", "1 million minutes", "", 1],
    [year(2), "🎆", "2 years", ""],
    [START + 2e4 * H, "🕰️", "20,000 hours", "", 1],
    [START + 1000 * D, "💎", "1,000 days", ""],
    [year(3), "🎆", "3 years", ""],
    [START + 1e8 * S, "💯", "100 million seconds", "", 1],
    [START + 1337 * D, "👾", "1,337 days", ""],
    [year(4), "🎆", "4 years", ""],
    [START + WR, "🏆", "Beat the world record", "The record is 35,640 hours (it ended April 10, 2025).", 1],
    [year(5), "🎆", "5 years", ""],
    [START + 2000 * D, "🌠", "2,000 days", ""],
    [year(10), "🎆", "10 years", ""],
    [START + 1e9 * S, "🌌", "1 billion seconds", "", 1],
  ].sort((a, b) => a[0] - b[0]).map(m => ({ at: m[0], e: m[1], n: m[2], note: m[3], exact: !!m[4] }));
  const p2 = n => String(n).padStart(2, "0");
  function parts(now) {   // years (by the calendar), days, hours, minutes, seconds
    now = now || Date.now(); let y = 0; while (year(y + 1) <= now) y++;
    const r = Math.max(0, now - year(y));
    return { y, d: Math.floor(r / D), h: Math.floor(r % D / H), m: Math.floor(r % H / MIN), s: Math.floor(r % MIN / S), day: Math.floor(Math.max(0, now - START) / D), ms: Math.max(0, now - START) };
  }
  function short(now) { const q = parts(now); return (q.y ? q.y + "y " : "") + q.d + "d " + p2(q.h) + ":" + p2(q.m) + ":" + p2(q.s); }
  function next(now) { now = now || Date.now(); return MS.find(m => m.at > now) || null; }
  function last(now) { now = now || Date.now(); let l = null; for (const m of MS) if (m.at <= now) l = m; return l; }
  function left(ms) {   // "34d 05:12:09" (or "05:12:09" under a day)
    const s = Math.max(0, Math.floor(ms / S)), d = Math.floor(s / 86400);   // (never rounds up)
    return (d ? d + "d " : "") + p2(Math.floor(s % 86400 / 3600)) + ":" + p2(Math.floor(s % 3600 / 60)) + ":" + p2(s % 60);
  }
  const colors = now => GRADIENTS[Math.min(GRADIENTS.length - 1, Math.floor(parts(now).day / 100))];   // [left, right, text] for today
  const dhms = ms => { const s = Math.max(0, Math.floor(ms / S)); return Math.floor(s / 86400) + ":" + p2(Math.floor(s % 86400 / 3600)) + ":" + p2(Math.floor(s % 3600 / 60)) + ":" + p2(s % 60); };   // 365:01:10:14

  /* ---- what the BAC server says about the call (from BetterBAC) ---- */
  const API = "https://bac-api.stumberrr.workers.dev", FIRST = "1456149942400716800", srv = { call: null, ms: null, checked: null, at: 0 }, subs = [];
  const ann = (start, n) => { const d = new Date(start); d.setUTCFullYear(d.getUTCFullYear() + n); return d.getTime(); };
  function partsFrom(start, now) {   // like parts(), for any call's start
    let y = 0; while (ann(start, y + 1) <= now) y++;
    const r = Math.max(0, now - ann(start, y));
    return { y, d: Math.floor(r / D), h: Math.floor(r % D / H), m: Math.floor(r % H / MIN), s: Math.floor(r % MIN / S), day: Math.floor(Math.max(0, now - start) / D), ms: Math.max(0, now - start) };
  }
  function feed(j) {   // what the server said (from /bb/status?ms=1, or /bb/live on the live page)
    srv.at = Date.now(); srv.checked = j.last || null;
    if (j.call && j.call.msg) {
      srv.call = { msg: String(j.call.msg), start: +j.call.start, end: j.call.end ? +j.call.end : null };
      srv.ms = Array.isArray(j.ms) && j.ms.length ? j.ms.map(m => ({ at: +m.at, e: m.e || "⭐", n: m.name, note: m.note || "", exact: !!m.exact })).sort((a, b) => a.at - b.at) : null;
    }
    subs.forEach(f => { try { f(); } catch (e) { /* */ } });
  }
  async function refresh() {
    try {
      const r = await fetch(API + "/bb/status?ms=1", { cache: "no-store" }); if (!r.ok) return;
      feed(await r.json());
    } catch (e) { /* offline: keep counting from the start */ }
  }
  function state(now) {   // the call as best we know it
    now = now || Date.now();
    const c = srv.call, first = !c || c.msg === FIRST, start = c ? c.start : START, end = c && c.end ? c.end : null, to = end ? Math.min(end, now) : now;
    const list = srv.ms || (first ? MS : []), q = partsFrom(start, to);
    let lst = null; for (const m of list) if (m.at <= to) lst = m;
    return { start, to, end, ended: !!end, first, parts: q, ms: list, next: end ? null : list.find(m => m.at > now) || null, last: lst,
      colors: GRADIENTS[Math.min(GRADIENTS.length - 1, Math.floor(q.day / 100))], checked: srv.checked, known: !!c };
  }
  let watching = false;
  function watch(fn) { if (fn) subs.push(fn); if (watching) return; watching = true; refresh(); setInterval(refresh, 60000); }   // ask the server now and every minute
  const ago = t => { const s = Math.max(0, Math.floor((Date.now() - t) / S)); return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + " min ago" : s < 86400 ? Math.floor(s / 3600) + " h ago" : (d => d === 1 ? "1 day ago" : d + " days ago")(Math.floor(s / 86400)); };   // (never rounds up)
  window.BACCall = { START, WR, MS, GRADIENTS, colors, dhms, parts, short, next, last, left, year, partsFrom, state, watch, refresh, feed, ago, API };
})();
