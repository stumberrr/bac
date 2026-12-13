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
    rv: { name: "Reversi", icon: "⚫", blurb: "Flip your friend’s discs. Most discs wins." },
    ck: { name: "Checkers", icon: "👑", blurb: "Jump to capture. You must capture when you can." },
    mc: { name: "Mancala", icon: "🫘", blurb: "Sow stones, steal stones, fill your store." },
    gm: { name: "Gomoku", icon: "🎯", blurb: "Get five in a row on a big board." },
    bs: { name: "Battleship", icon: "🚢", blurb: "Hidden fleets. Sink all five ships first." },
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


  /* ---- Reversi (8x8). b[row*8+col]; player 0 = dark, player 1 = light. Move = square 0..63 that flips at least one disc.
          If the next player has no move they pass (the same player goes again); the game ends when neither can move. ---- */
  const RV_DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  function rvFlips(b, m, who) {
    const r = m >> 3, c = m & 7, out = [];
    for (const [dr, dc] of RV_DIRS) {
      let rr = r + dr, cc = c + dc; const line = [];
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr*8 + cc] === 1 - who) { line.push(rr*8 + cc); rr += dr; cc += dc; }
      if (line.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr*8 + cc] === who) out.push(...line);
    }
    return out;
  }
  const rvMoves = (b, who) => { const o = []; for (let i = 0; i < 64; i++) if (b[i] === -1 && rvFlips(b, i, who).length) o.push(i); return o; };
  const rv = {
    init: first => { const b = Array(64).fill(-1); b[27] = 1; b[36] = 1; b[28] = 0; b[35] = 0; return { g: "rv", t: first, res: null, b, sc: [2, 2] }; },
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m > 63) return { error: "Pick a square." };
      if (s.b[m] !== -1) return { error: "That square is taken." };
      const fl = rvFlips(s.b, m, who); if (!fl.length) return { error: "That move has to flip at least one disc." };
      const n = clone(s); n.b[m] = who; fl.forEach(i => { n.b[i] = who; }); n.last = m; n.fl = fl; delete n.pass;
      n.sc = [n.b.filter(v => v === 0).length, n.b.filter(v => v === 1).length];
      if (rvMoves(n.b, other(who)).length) n.t = other(who);
      else if (rvMoves(n.b, who).length) { n.t = who; n.pass = other(who); }
      else { n.t = -1; n.res = n.sc[0] === n.sc[1] ? "d" : n.sc[0] > n.sc[1] ? 0 : 1; }
      return { state: n };
    },
    hint: (s, who) => (s.res === null && s.t === who ? rvMoves(s.b, who) : []),
  };

  /* ---- Checkers (English draughts, 8x8). b[row*8+col]: -1 empty, 0/1 = a man of that player, 2/3 = a king of player 0/1 (owner = v & 1).
          Player 0 starts at the bottom (rows 5-7) and moves up; player 1 starts at the top. Captures are mandatory, a capturing piece keeps jumping
          if it can (s.must = that piece), a man that reaches the far row becomes a king and stops. Move = from*64 + to. ---- */
  function ckList(s, who) {
    const jumps = [], steps = [], b = s.b;
    const from = s.must != null ? [s.must] : b.map((v, i) => i).filter(i => b[i] !== -1 && (b[i] & 1) === who);
    for (const f of from) {
      const v = b[f], king = v >= 2, r = f >> 3, c = f & 7, fw = who === 0 ? -1 : 1;
      for (const dr of king ? [-1, 1] : [fw]) for (const dc of [-1, 1]) {
        const r1 = r + dr, c1 = c + dc; if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7) continue;
        const o = b[r1*8 + c1];
        if (o === -1) steps.push({ f, t: r1*8 + c1 });
        else if ((o & 1) !== who) { const r2 = r + 2*dr, c2 = c + 2*dc; if (r2 >= 0 && r2 <= 7 && c2 >= 0 && c2 <= 7 && b[r2*8 + c2] === -1) jumps.push({ f, t: r2*8 + c2, cap: r1*8 + c1 }); }
      }
    }
    return jumps.length ? jumps : (s.must != null ? [] : steps);
  }
  const ck = {
    init: first => { const b = Array(64).fill(-1); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) { if (r < 3) b[r*8 + c] = 1; else if (r > 4) b[r*8 + c] = 0; } return { g: "ck", t: first, res: null, b, must: null, nc: 0 }; },
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m > 4095) return { error: "Pick a piece, then where it goes." };
      const f = m >> 6, t = m & 63, mv = ckList(s, who).find(x => x.f === f && x.t === t);
      if (!mv) return { error: ckList(s, who).some(x => x.cap !== undefined) ? "You have to capture when you can." : "That isn’t a legal move." };
      const n = clone(s); let v = n.b[f]; n.b[f] = -1; n.last = [f, t]; n.capd = mv.cap !== undefined ? mv.cap : null;
      let promoted = false; if (mv.cap !== undefined) n.b[mv.cap] = -1;
      if (v < 2 && ((who === 0 && t >> 3 === 0) || (who === 1 && t >> 3 === 7))) { v += 2; promoted = true; }
      n.b[t] = v; n.nc = mv.cap !== undefined || s.b[f] < 2 ? 0 : s.nc + 1;
      if (mv.cap !== undefined && !promoted && ckList({ b: n.b, must: t }, who).length) { n.must = t; n.t = who; return { state: n }; }
      n.must = null; n.t = other(who);
      if (!ckList(n, other(who)).length) { n.res = who; n.t = -1; }
      else if (n.nc >= 80) { n.res = "d"; n.t = -1; }
      return { state: n };
    },
    hint: (s, who) => (s.res === null && s.t === who ? ckList(s, who).map(x => x.f * 64 + x.t) : []),
  };

  /* ---- Mancala (Kalah). h[0..5] = player 0's pits, h[6] = player 0's store, h[7..12] = player 1's pits, h[13] = player 1's store.
          Stones go round counter-clockwise (skipping the other player's store). Last stone in your store = go again. Last stone in an empty pit of yours
          captures the stones opposite. The game ends when one side is empty: the other side keeps its stones. Move = pit 0..5 on your own side. ---- */
  const mc = {
    init: first => ({ g: "mc", t: first, res: null, h: [4,4,4,4,4,4,0,4,4,4,4,4,4,0] }),
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m > 5) return { error: "Pick one of your pits." };
      const idx = who*7 + m; if (s.h[idx] === 0) return { error: "That pit is empty." };
      const n = clone(s), store = who === 0 ? 6 : 13, skip = who === 0 ? 13 : 6; let k = n.h[idx], i = idx; n.h[idx] = 0; n.cap = null;
      while (k > 0) { i = (i + 1) % 14; if (i === skip) continue; n.h[i]++; k--; }
      n.last = idx; n.end = i;
      let again = i === store;
      if (!again && i >= who*7 && i <= who*7 + 5 && n.h[i] === 1 && n.h[12 - i] > 0) { n.cap = [i, 12 - i, n.h[12 - i]]; n.h[store] += n.h[12 - i] + 1; n.h[12 - i] = 0; n.h[i] = 0; }
      const side = p => n.h.slice(p*7, p*7 + 6).reduce((a, b) => a + b, 0);
      if (side(0) === 0 || side(1) === 0) {
        for (let p = 0; p < 2; p++) { n.h[p*7 + 6] += side(p); for (let j = 0; j < 6; j++) n.h[p*7 + j] = 0; }
        n.res = n.h[6] === n.h[13] ? "d" : n.h[6] > n.h[13] ? 0 : 1; n.t = -1;
      } else n.t = again ? who : other(who);
      n.again = again && n.res === null;
      return { state: n };
    },
  };

  /* ---- Gomoku (15x15): first to get five or more in a row (any direction) wins. Move = square 0..224. ---- */
  const GM_N = 15;
  const gm = {
    init: first => ({ g: "gm", t: first, res: null, b: Array(GM_N*GM_N).fill(-1) }),
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m >= GM_N*GM_N) return { error: "Pick a square." };
      if (s.b[m] !== -1) return { error: "That square is taken." };
      const n = clone(s); n.b[m] = who; n.last = m; const r = Math.floor(m / GM_N), c = m % GM_N;
      for (const [dr, dc] of [[0,1],[1,0],[1,1],[1,-1]]) {
        const cells = [m];
        for (const sg of [1, -1]) for (let k = 1; k < 5; k++) { const rr = r + dr*k*sg, cc = c + dc*k*sg; if (rr < 0 || rr >= GM_N || cc < 0 || cc >= GM_N || n.b[rr*GM_N + cc] !== who) break; cells.push(rr*GM_N + cc); }
        if (cells.length >= 5) { n.res = who; n.t = -1; n.cells = cells; break; }
      }
      if (n.res === null) { if (n.b.every(v => v !== -1)) { n.res = "d"; n.t = -1; } else n.t = other(who); }
      return { state: n };
    },
  };

  /* ---- Battleship (10x10, ships 5-4-3-3-2). The server places both fleets at random when the game is created, and view() only ever shows a player
          their own fleet plus the enemy ships they have already sunk. f[p] = player p's ships (lists of squares). sh[p][sq] = what player p fired at
          the enemy there: -1 not fired, 0 miss, 1 hit. Move = square 0..99. ---- */
  const BS_FLEET = [5, 4, 3, 3, 2];
  function bsFleet(rng) {
    const used = new Set(), ships = [];
    for (const len of BS_FLEET) for (let tries = 0; tries < 500; tries++) {
      const horiz = rng() < .5, r = Math.floor(rng() * (horiz ? 10 : 11 - len)), c = Math.floor(rng() * (horiz ? 11 - len : 10)), cells = [];
      for (let k = 0; k < len; k++) cells.push(horiz ? r*10 + c + k : (r + k)*10 + c);
      if (cells.some(x => used.has(x))) continue;
      cells.forEach(x => used.add(x)); ships.push(cells); break;
    }
    return ships;
  }
  const bsSunk = (ships, shots) => ships.filter(sh => sh.every(c => shots[c] === 1));
  const bs = {
    init: (first, rng = Math.random) => ({ g: "bs", t: first, res: null, f: [bsFleet(rng), bsFleet(rng)], sh: [Array(100).fill(-1), Array(100).fill(-1)] }),
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m > 99) return { error: "Pick a square to fire at." };
      if (s.sh[who][m] !== -1) return { error: "You already fired there." };
      const n = clone(s), foe = other(who), ship = n.f[foe].find(x => x.includes(m));
      n.sh[who][m] = ship ? 1 : 0; n.last = m; n.sank = ship && ship.every(c => n.sh[who][c] === 1) ? ship.length : 0;
      if (bsSunk(n.f[foe], n.sh[who]).length === n.f[foe].length) { n.res = who; n.t = -1; } else n.t = foe;
      return { state: n };
    },
    view(s, who) {
      if (s.res !== null) return s;
      const n = clone(s); n.f[other(who)] = bsSunk(n.f[other(who)], n.sh[who]); return n;
    },
  };

  const RULES = { ttt, c4, dab, rps, rv, ck, mc, gm, bs };
  const known = g => Object.prototype.hasOwnProperty.call(RULES, g);
  /** who may act right now? (rps: anyone who hasn't picked yet) */
  function canAct(s, who) { if (s.res !== null) return false; if (s.g === "rps") return s.p[who] === null; return s.t === who; }
  return {
    GAMES,
    known,
    init: (g, first = 0, rng) => RULES[g].init(first, rng),
    hint: (s, who) => (RULES[s.g] && RULES[s.g].hint ? RULES[s.g].hint(s, who) : []),   // legal moves worth highlighting (Reversi, Checkers)
    move(s, who, m) { if (!known(s.g)) return { error: "Unknown game." }; if (who !== 0 && who !== 1) return { error: "Not a player." }; if (!canAct(s, who)) return { error: s.res !== null ? "That game is over." : "It isn’t your turn." }; return RULES[s.g].move(s, who, m); },
    canAct,
    view(s, who) { if (RULES[s.g] && RULES[s.g].view) return RULES[s.g].view(s, who); if (s.g !== "rps") return s; const n = clone(s); n.p = n.p.map((v, i) => (i === who ? v : v === null ? null : 9)); return n; },   // 9 = "picked, but you can't see what"
  };
});
