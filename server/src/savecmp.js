/* ==========================================================================
   savecmp.js  |  WHICH SAVE IS FURTHER AHEAD?  (used by the game and by the server; the two copies must be identical)
   --------------------------------------------------------------------------
   Progress only ever goes up within one save lineage (lifetime earnings, time played, achievements, new calls, longest
   call). So if one save is ahead and the other isn't ahead in anything, it's simply the newer copy: use it, no question.
   Only when each side is CLEARLY ahead in something ("diverged": two different saves were really played) do we ask.
   compare(a, b) takes {allTot, best, ach, play, resets} for each and returns:
     "a" or "b"  (that one is further ahead), "same" (nothing meaningful differs) or "diverged" (ask the player).
   rank(a, b) always picks a side ("a" / "b"): used when two accounts are merged and one save must be kept.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BACSaves = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const n = v => (typeof v === "number" && isFinite(v) && v > 0 ? v : 0);
  /** flags for "x is ahead of y": weak = any real difference, strong = a big, unmistakable one */
  function flags(x, y) {
    const r = (p, q) => (p + 1) / (q + 1), w = [], s = [];
    const ax = n(x.allTot), ay = n(y.allTot), px = n(x.play), py = n(y.play), pd = px - py, pt = Math.max(120, .03 * Math.max(px, py)), ps = Math.max(1200, .25 * Math.max(px, py));
    if (r(ax, ay) > 1.05) w.push("allTot"); if (r(ax, ay) >= 1.5) s.push("allTot");
    if (pd > pt) w.push("play"); if (pd > ps) s.push("play");
    if (n(x.resets) - n(y.resets) >= 1) w.push("resets"); if (n(x.resets) - n(y.resets) >= 2) s.push("resets");
    if (n(x.ach) - n(y.ach) >= 2) w.push("ach"); if (n(x.ach) - n(y.ach) >= 5) s.push("ach");
    if (r(n(x.best), n(y.best)) > 1.05) w.push("best");
    return { w, s };
  }
  function compare(a, b) {
    const A = flags(a, b), B = flags(b, a);
    if (A.s.length && B.s.length) return "diverged";
    if (!A.w.length && !B.w.length) return "same";
    if (A.w.length && !B.w.length) return "a";
    if (B.w.length && !A.w.length) return "b";
    if (A.s.length !== B.s.length) return A.s.length > B.s.length ? "a" : "b";      // mixed but only one side is clearly ahead
    return rank(a, b);
  }
  function rank(a, b) {
    const A = flags(a, b), B = flags(b, a);
    if (A.w.length !== B.w.length) return A.w.length > B.w.length ? "a" : "b";
    if (n(a.allTot) !== n(b.allTot)) return n(a.allTot) > n(b.allTot) ? "a" : "b";
    return n(a.play) >= n(b.play) ? "a" : "b";
  }
  return { compare, rank, flags };
});
