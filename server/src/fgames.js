/* ==========================================================================
   fgames.js  |  TURN-BASED GAME RULES for playing against friends (no prizes)
   --------------------------------------------------------------------------
   Used by the game (to draw boards and check moves before sending them) AND by the server (the real referee).
   The two copies, js/fgames.js and server/src/fgames.js, must be identical.
   A game state is a small plain object:  { g:"c4", t:0|1|-1, res:null|0|1|"d", ...board }
     t   = whose turn it is (player index 0 or 1; -1 when it is over or both can move at once)
     res = null while playing, 0 or 1 = that player won, "d" = draw
   init(game, first)           -> new state   (first = index of the player who starts)
   move(state, who, m)         -> { state } or { error }      (does not change the old state)
   view(state, who)            -> what that player may see (hides the other side's secret pick in Rock Paper Scissors)
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BACFG = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const GAMES = {
    ttt: { name: "Tic-Tac-Toe", icon: "⭕", blurb: "Three in a row." },
    c4: { name: "Connect Four", icon: "🔴", blurb: "Drop discs, get four in a row." },
    dab: { name: "Dots and Boxes", icon: "🔲", blurb: "Draw lines, close boxes, close a box to go again." },
    rps: { name: "Rock Paper Scissors", icon: "✊", blurb: "First to 3 round wins." },
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  const other = w => 1 - w;

  /* ---- Tic-Tac-Toe ---- */
  const TTT_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const ttt = {
    init: first => ({ g: "ttt", t: first, res: null, b: Array(9).fill(-1) }),
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m > 8) return { error: "Pick a square." };
      if (s.b[m] !== -1) return { error: "That square is taken." };
      const n = clone(s); n.b[m] = who; n.last = m;
      if (TTT_LINES.some(l => l.every(i => n.b[i] === who))) { n.res = who; n.t = -1; n.line = TTT_LINES.find(l => l.every(i => n.b[i] === who)); }
      else if (n.b.every(v => v !== -1)) { n.res = "d"; n.t = -1; }
      else n.t = other(who);
      return { state: n };
    },
  };

  /* ---- Connect Four (7 columns, 6 rows; b[col][row], row 0 = bottom) ---- */
  const C4W = 7, C4H = 6;
  function c4Win(b, c, r, who) {
    for (const [dc, dr] of [[1,0],[0,1],[1,1],[1,-1]]) {
      const cells = [[c, r]];
      for (const sgn of [1, -1]) for (let k = 1; k < 4; k++) { const cc = c + dc*k*sgn, rr = r + dr*k*sgn; if (cc < 0 || cc >= C4W || rr < 0 || rr >= C4H || b[cc][rr] !== who) break; cells.push([cc, rr]); }
      if (cells.length >= 4) return cells;
    }
    return null;
  }
  const c4 = {
    init: first => ({ g: "c4", t: first, res: null, b: Array.from({ length: C4W }, () => []) }),
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m >= C4W) return { error: "Pick a column." };
      if (s.b[m].length >= C4H) return { error: "That column is full." };
      const n = clone(s); n.b[m].push(who); n.last = m;
      const win = c4Win(n.b, m, n.b[m].length - 1, who);
      if (win) { n.res = who; n.t = -1; n.cells = win; }
      else if (n.b.every(c => c.length >= C4H)) { n.res = "d"; n.t = -1; }
      else n.t = other(who);
      return { state: n };
    },
  };

  /* ---- Dots and Boxes (5x5 boxes). Lines 0..29 are horizontal (row*5+col, rows 0..5), 30..59 vertical (30 + row*6 + col, rows 0..4, cols 0..5) ---- */
  const DN = 5, DH = 30, DTOTAL = 60;
  const boxLines = (r, c) => [r*DN + c, (r+1)*DN + c, DH + r*(DN+1) + c, DH + r*(DN+1) + c + 1];   // top, bottom, left, right
  const dab = {
    init: first => ({ g: "dab", t: first, res: null, e: Array(DTOTAL).fill(-1), bx: Array(DN*DN).fill(-1), sc: [0, 0] }),
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m >= DTOTAL) return { error: "Pick a line." };
      if (s.e[m] !== -1) return { error: "That line is drawn already." };
      const n = clone(s); n.e[m] = who; n.last = m; let got = 0;
      for (let r = 0; r < DN; r++) for (let c = 0; c < DN; c++) if (n.bx[r*DN + c] === -1 && boxLines(r, c).every(i => n.e[i] !== -1)) { n.bx[r*DN + c] = who; n.sc[who]++; got++; }
      if (n.e.every(v => v !== -1)) { n.res = n.sc[0] > n.sc[1] ? 0 : 1; n.t = -1; }
      else n.t = got ? who : other(who);        // closing a box earns another line
      return { state: n };
    },
  };

  /* ---- Rock Paper Scissors: both pick in secret, first to 3 round wins. 0 rock, 1 paper, 2 scissors ---- */
  const rps = {
    init: () => ({ g: "rps", t: -1, res: null, p: [null, null], sc: [0, 0], rd: 1, hist: [] }),
    move(s, who, m) {
      if (![0, 1, 2].includes(m)) return { error: "Pick rock, paper or scissors." };
      if (s.p[who] !== null) return { error: "You already picked this round." };
      const n = clone(s); n.p[who] = m;
      if (n.p[0] !== null && n.p[1] !== null) {
        const a = n.p[0], b = n.p[1], w = a === b ? "d" : (a - b + 3) % 3 === 1 ? 0 : 1;
        n.hist.push([a, b, w]); if (w !== "d") n.sc[w]++; n.p = [null, null]; n.rd++;
        if (n.sc[0] >= 3 || n.sc[1] >= 3) n.res = n.sc[0] >= 3 ? 0 : 1;
      }
      return { state: n };
    },
  };

  const RULES = { ttt, c4, dab, rps };
  const known = g => Object.prototype.hasOwnProperty.call(RULES, g);
  /** who may act right now? (rps: anyone who hasn't picked yet) */
  function canAct(s, who) { if (s.res !== null) return false; if (s.g === "rps") return s.p[who] === null; return s.t === who; }
  return {
    GAMES,
    known,
    init: (g, first = 0) => RULES[g].init(first),
    move(s, who, m) { if (!known(s.g)) return { error: "Unknown game." }; if (who !== 0 && who !== 1) return { error: "Not a player." }; if (!canAct(s, who)) return { error: s.res !== null ? "That game is over." : "It isn’t your turn." }; return RULES[s.g].move(s, who, m); },
    canAct,
    view(s, who) { if (s.g !== "rps") return s; const n = clone(s); n.p = n.p.map((v, i) => (i === who ? v : v === null ? null : 9)); return n; },   // 9 = "picked, but you can't see what"
  };
});
