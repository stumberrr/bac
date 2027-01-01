/* ==========================================================================
   shared/callclock.js  |  📞 THE CALL: how long the real BAC Discord call has been going, and what's next
   Counted from January 1, 2026 at midnight EST (the same start as Keep the Call Alive's "Real call" clock, js/config.js
   REAL_START), assuming we're still on it. Used by the live bar at the top of the hub and by tracker.html.
   ========================================================================== */
(function () {
  const START = Date.UTC(2026, 0, 1, 5), S = 1e3, MIN = 6e4, H = 36e5, D = 864e5;
  const WR = 35640 * H;   // the world record we're chasing: 35,640 hours (ended April 10, 2025), like js/config.js WR_HOURS
  const year = n => Date.UTC(2026 + n, 0, 1, 5), half = n => Date.UTC(2026 + n, 6, 1, 4);
  // [when, emoji, name, a note, show the time too]
  const MS = [
    [START + 7 * D, "📅", "1 week", ""],
    [START + 1e6 * S, "⏱️", "1 million seconds", "", 1],
    [Date.UTC(2026, 1, 1, 5), "🗓️", "1 month", ""],
    [START + 1000 * H, "🕐", "1,000 hours", "", 1],
    [START + 100 * D, "💯", "100 days", ""],
    [START + 1e7 * S, "🔟", "10 million seconds", "", 1],
    [half(0), "🌗", "Half a year", ""],
    [START + 200 * D, "✌️", "200 days", ""],
    [START + 5000 * H, "🕔", "5,000 hours", "", 1],
    [START + 246 * D, "⭐", "246 days", ""],
    [START + 300 * D, "🔥", "300 days", ""],
    [year(1), "🎆", "1 year", "The call turned one at the stroke of midnight on New Year's."],
    [START + 400 * D, "🎂", "400 days", ""],
    [START + 1e4 * H, "🧠", "10,000 hours", "They say 10,000 hours makes you an expert. Experts at being in a call.", 1],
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
    [START + 1337 * D, "👾", "1,337 days", "Leet."],
    [year(4), "🎆", "4 years", ""],
    [START + WR, "🏆", "Beat the world record", "The record is 35,640 hours (it ended April 10, 2025).", 1],
    [year(5), "🎆", "5 years", ""],
    [START + 2000 * D, "🌠", "2,000 days", ""],
    [year(10), "🎆", "10 years", "A whole decade in one call."],
    [START + 1e9 * S, "🌌", "1 billion seconds", "The billion-second club.", 1],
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
  window.BACCall = { START, WR, MS, parts, short, next, last, left, year };
})();
