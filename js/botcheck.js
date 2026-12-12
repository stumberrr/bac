/* ==========================================================================
   botcheck.js  |  AUTOCLICKER DETECTION for the Hey, look! button
   --------------------------------------------------------------------------
   The goal is "never punish a human, still catch a robot". So this only looks for things a person physically cannot do,
   and it never uses clues that real hardware fakes by accident (how long a press lasts, whether the cursor moved, how fast a
   burst is): fast clickers, drag clickers, trackpad tappers and phone players all look different from the three robot patterns below.

   A click run is "a streak of clicks with no pause longer than 1 second". Three signals can flag a run:
     1. METRONOME  : over the last ~6 seconds (30+ clicks, at 5+ clicks a second) the gaps between clicks are almost identical
                     (trimmed spread under 6%). Human timing always wobbles by 15-30% at that speed, even for drag clickers.
                     It has to stay that perfect for 25 clicks in a row before it counts.
     2. ENDURANCE  : 15 minutes of clicking with no pause over 1 second, averaging 6+ clicks a second. Hands get tired.
     3. SUPERSPEED : 25+ clicks a second held for 15 seconds straight. Drag clicking bursts last a couple of seconds.
     (+ SCRIPT     : five clicks in 3 seconds that the browser says did not come from a real mouse or finger.)
   A single odd signal never matters on its own, because each signal on its own is already "inhuman".

   What happens next (the page decides): the first time a run is flagged you get a WARNING and 10 free clicks (a pause of a few
   seconds clears everything). If it keeps going, clicks are judged "bot". Every new run gets its own warning, so nobody ever loses
   commitment without having seen the warning for that run.

   verdict(click) -> { v: "ok" | "ignore" | "warn" | "bot", first: true on the first warned click of a run, why: "metronome"|... }
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BotCheck = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const CFG = {
    gap: 1000,            // ms. a pause longer than this ends a streak of clicks
    clearGap: 2500,       // ms. a pause this long also clears a flag completely
    winMs: 6000,          // metronome: how far back we look
    minN: 30,             // metronome: clicks needed inside that window
    minCps: 5,            // metronome: only judged at 5+ clicks a second (nobody is "too steady" at a slow tap)
    cvMax: .06,           // metronome: trimmed spread of the gaps (std / mean) below this looks mechanical
    metroNeed: 25,        // metronome: consecutive suspicious clicks before it counts
    endureMs: 900e3, endureCps: 6,           // endurance
    superCps: 25, superMs: 15e3,             // superspeed
    scriptN: 5, scriptMs: 3000,              // untrusted clicks
    warnClicks: 10,       // free clicks after the first warning of a run
    warnAgain: 6,         // free clicks after later warnings
    clearOk: 8,           // clean clicks in a row that lift a flag
    coarseMs: 4           // if the browser clock is this blurry (privacy mode) we don't trust timing signals at all
  };
  /** std / mean of the middle 80% of the gaps (the extreme 10% each side are thrown away so one hiccup can't hide a robot) */
  function trimmedCV(gaps) {
    const s = gaps.slice().sort((a, b) => a - b), k = Math.floor(s.length * .1), m = s.slice(k, s.length - k);
    if (m.length < 5) return 1;
    const mean = m.reduce((a, b) => a + b, 0) / m.length; if (mean <= 0) return 1;
    let v = 0; for (const x of m) v += (x - mean) * (x - mean);
    return Math.sqrt(v / m.length) / mean;
  }
  function create(opts) {
    const cfg = Object.assign({}, CFG, opts || {});
    let streakN = 0, ts = [], runStart = 0, metro = 0, fastSince = 0, flagged = false, grace = 0, ok = 0, episodes = 0, ut = [], coarse = !!cfg.coarse;
    const reset = full => { ts = []; metro = 0; fastSince = 0; if (full) { flagged = false; ok = 0; } };
    function click(c) {
      const t = c.t;
      if (c.trusted === false) {                                 // a script pressed the button
        ut = ut.filter(x => t - x < cfg.scriptMs); ut.push(t);
        if (ut.length < cfg.scriptN) return { v: "ignore" };      // one stray synthetic click: no reward, no penalty
        return { v: "bot", why: "script" };
      }
      if (c.detail === 0 && ts.length && t - ts[ts.length - 1] < 150) return { v: "ignore" };   // holding Enter/Space: no reward, no penalty
      const last = ts.length ? ts[ts.length - 1] : undefined;
      if (last !== undefined && t - last > cfg.gap) {             // a pause: a new streak starts
        if (t - last > cfg.clearGap) flagged = false;
        reset(false); ok = 0; runStart = 0; streakN = 0;
      }
      if (!runStart) runStart = t;
      ts.push(t);
      // keep the window to the last winMs of clicks (the streak length is tracked separately)
      while (ts.length > 1 && ts[0] < t - cfg.winMs) ts.shift();
      let why = null;
      if (!coarse) {
        // 1. METRONOME
        let sus = false;
        if (ts.length >= cfg.minN && (ts[ts.length - 1] - ts[0]) / (ts.length - 1) <= 1000 / cfg.minCps) {
          const gaps = []; for (let i = 1; i < ts.length; i++) gaps.push(ts[i] - ts[i - 1]);
          sus = trimmedCV(gaps) < cfg.cvMax;
        }
        metro = sus ? metro + 1 : Math.max(0, metro - 3);
        if (metro >= cfg.metroNeed) why = "metronome";
        // 3. SUPERSPEED: 25+ cps held for 15 s (counted over the last second of clicks)
        let n1 = 0; for (let i = ts.length - 1; i >= 0 && ts[i] > t - 1000; i--) n1++;
        if (n1 >= cfg.superCps) { if (!fastSince) fastSince = t; } else fastSince = 0;
        if (!why && fastSince && t - fastSince >= cfg.superMs) why = "superspeed";
      }
      // 2. ENDURANCE (uses clicks counted for the whole streak)
      streakN++;
      if (!why && t - runStart >= cfg.endureMs && streakN / ((t - runStart) / 1000) >= cfg.endureCps) why = "endurance";
      return judge(!!why, why, c);
    }
    function judge(sig, why, c) {
      if (sig) { ok = 0; if (!flagged) { flagged = true; grace = episodes++ === 0 ? cfg.warnClicks : cfg.warnAgain; return { v: "warn", first: true, why }; } }
      else if (flagged && ++ok >= cfg.clearOk) { flagged = false; ok = 0; }
      if (!flagged) return { v: "ok" };
      if (grace > 0) { grace--; return { v: "warn", first: false, why }; }
      return { v: "bot", why };
    }
    return { click, state: () => ({ flagged, grace, metro, episodes }), reset: () => { reset(true); runStart = 0; streakN = 0; ut = []; } };
  }
  return { create, CFG, trimmedCV };
});
