/* ==========================================================================
   migrate.js  |  ONE-TIME SAVE REBALANCE (save layout 1 -> 2)
   --------------------------------------------------------------------------
   The old Legacy was far too strong, and reel rewatching paid up to ~20 hours of income. This
   file turns an OLD save into a fair NEW one, exactly once:

     * lifetime earnings are compressed on a log scale (so the order of the leaderboard stays the same,
       but the gaps shrink to what the new economy can really produce),
     * commitment in the bank and "earned this call" shrink by the same ratio,
     * callers and upgrades are set back a little, more for people the old Legacy helped the most,
     * Legacy is reset: players get what the NEW lifetime formula says they have earned, plus a
       compensation bonus based on how much old Legacy they had,
     * the old Legacy tree is wiped (points are refunded to spend in the new web),
     * achievements that no longer hold (old tree nodes, huge totals, callers/upgrades that were
       set back) are removed. Achievements that are still true stay.

   It is a pure function: save in, new save out. The same file runs in the browser (call/js/migrate.js)
   and in the Cloudflare Worker (server/src/migrate.js is a copy; keep both identical), so a player's
   cloud save and local save come out the same. Running it twice does nothing (sv is checked).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BACMigrate = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const SCHEMA = 2;
  const DEFAULTS = {
    divisor: 1e10, scale: 0.061, power: 3,   // must match PRESTIGE_* in call/js/config.js
    keepBelow: 11,        // lifetime totals below 10^this are left alone
    squash: 0.45,         // above that, every extra order of magnitude counts for this much
    setbackMax: 0.25,     // biggest share of callers/upgrades removed (for the most helped players)
    compPerRoot: 1.5, compMax: 25,   // compensation points = min(compMax, round(compPerRoot x sqrt(old Legacy)))
  };
  // What the OLD tree gave in income, to measure how much the old Legacy helped a player. Branch index -> tier -> amount.
  const OLD_CPS = [.1, .1, .15, .15, .2, .25, .3, .5];            // "Income" row (branch 2)
  const OLD_GL = { 0: .05, 1: .05, 3: .1, 6: .25, 7: .5 };         // "Mastery" row (branch 8)

  const finite = (n, d) => (typeof n === "number" && isFinite(n) ? n : d);
  const legFor = (tot, P) => tot > P.divisor ? Math.floor(P.scale * Math.pow(Math.log10(tot / P.divisor), P.power) + 1e-9) : 0;
  const upCount = own => own.length * 5 + 6 + 5;                    // 5 per caller + 6 headsets + 5 time upgrades

  function oldBoost(s) {
    let cps = 0, gl = 0, legb = 0; const t = s.tree || {};
    Object.keys(t).forEach(k => { const [b, i] = k.split(".").map(Number);
      if (b === 2) cps += OLD_CPS[i] || 0;
      if (b === 8) { gl += OLD_GL[i] || 0; if (i === 4) legb += .01; } });
    return (1 + finite(s.leg, 0) * (.01 + legb)) * (1 + cps) * (1 + gl);
  }

  // Only removes an achievement when the setback itself is what takes it away (it was true before, it is not true after).
  // Achievements earned earlier and kept by an old restart (e.g. "Own 100 of a caller" after starting a new call) stay.
  function pruneAchievements(s, old) {
    const own = s.own || [], upLen = (s.up || []).length, before = (s.ach || []).length;
    const bad = new Set(["tn10", "tn36", "tn72"]);                  // old tree-node achievements (the tree is wiped)
    const keep = (s.ach || []).filter(id => {
      if (bad.has(id)) return false;
      let m;
      if (/^t[0-9.e+]+$/.test(id) && isFinite(Number(id.slice(1)))) { const n = Number(id.slice(1)); return !(old.allTot >= n && s.allTot < n); }   // "Earned 1e24"
      if ((m = /^b(\d+)_(\d+)$/.exec(id))) { const i = +m[1], n = +m[2]; return !(finite(old.own[i], 0) >= n && finite(own[i], 0) < n); }    // "Own N of a caller"
      if ((m = /^up(\d+)$/.exec(id))) { const need = Math.ceil(upCount(own) * +m[1] / 100); return !(old.up.length >= need && upLen < need); }   // "N% of upgrades"
      return true;
    });
    const out = keep.includes("meta") && keep.length < before ? keep.filter(x => x !== "meta") : keep;   // "earn everything" can't survive losing others
    return { list: out, removed: before - out.length };
  }

  function migrate(raw, over) {
    if (!raw || typeof raw !== "object" || (raw.sv | 0) >= SCHEMA) return { save: raw, changed: false };
    const P = Object.assign({}, DEFAULTS, over || {});
    const s = JSON.parse(JSON.stringify(raw));
    const old = { allTot: Math.max(0, finite(s.allTot, 0)), own: (s.own || []).slice(), up: (s.up || []).slice() };
    const oldAll = Math.max(0, finite(s.allTot, 0)), oldLeg = Math.max(0, finite(s.leg, 0));
    const boost = oldBoost(s);

    // 1. lifetime earnings: squash big totals (keeps everyone's order)
    let L = oldAll > 1 ? Math.log10(oldAll) : 0;
    if (L > P.keepBelow) L = P.keepBelow + (L - P.keepBelow) * P.squash;
    const newAll = oldAll > 1 ? Math.min(oldAll, Math.pow(10, L)) : oldAll, r = oldAll > 0 ? newAll / oldAll : 1;
    s.allTot = newAll; s.tot = Math.min(newAll, Math.max(0, finite(s.tot, 0)) * r); s.commit = Math.max(0, finite(s.commit, 0)) * r;

    // 2. setback of callers and upgrades, bigger the more the old Legacy helped
    const t = Math.max(0, Math.min(1, Math.log10(Math.max(1, boost)) / 3)), cut = P.setbackMax * t >= .02 ? P.setbackMax * t : 0;   // tiny effects are ignored
    s.own = (s.own || []).map(n => Math.max(0, Math.floor(finite(n, 0) * (1 - cut))));
    s.up = (s.up || []).slice(0, Math.ceil((s.up || []).length * (1 - cut)));

    // 3. Legacy: reset, then pay what the new formula says + a compensation bonus
    const comp = Math.max(0, Math.min(P.compMax, Math.round(P.compPerRoot * Math.sqrt(oldLeg))));
    const earned = legFor(newAll, P);
    s.leg = earned + comp; s.legBonus = comp; s.tree = {}; s.respec = 0; s.rs = s.st | 0;

    // 4. achievements
    const pr = pruneAchievements(s, old); s.ach = pr.list;

    s.sv = SCHEMA;
    s.mig = { oldLeg, oldAll, newAll, earned, comp, setback: Math.round(cut * 100), achRemoved: pr.removed, boost: Math.round(boost * 10) / 10 };
    return { save: s, changed: true };
  }

  return { migrate, SCHEMA, DEFAULTS, legFor: tot => legFor(tot, DEFAULTS), oldBoost };
});
