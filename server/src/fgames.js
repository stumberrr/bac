/* ==========================================================================
   fgames.js  |  TURN-BASED GAME RULES for playing against friends (no prizes)
   --------------------------------------------------------------------------
   Used by the game (to draw boards and check moves before sending them) AND by the server (the real referee).
   The two copies, call/js/fgames.js and server/src/fgames.js, must be identical.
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
    ut: { name: "Tic-Tac-Teleport", icon: "🌀", blurb: "Nine tic-tac-toe boards in one. Where you play sends your friend to that board. No draws." },
    ttt: { name: "Tic-Tac-Toe", icon: "⭕", blurb: "Three in a row.", hidden: true },   // the old game: no longer offered, but games already in progress can be finished
    c4: { name: "Connect Four", icon: "🔴", blurb: "Drop discs, get four in a row." },
    dab: { name: "Dots and Boxes", icon: "🔲", blurb: "Draw lines, close boxes, close a box to go again." },
    rps: { name: "Rock Paper Scissors", icon: "✊", blurb: "First to 3 round wins." },
    rv: { name: "Reversi", icon: "⚫", blurb: "Flip your friend’s discs. Most discs wins." },
    ck: { name: "Checkers", icon: "👑", blurb: "Jump to capture. Captures are optional, but a jump has to be finished." },
    ch: { name: "Chess", icon: "♟️", blurb: "The full game: castling, en passant, promotion. Checkmate wins." },
    mc: { name: "Mancala", icon: "🫘", blurb: "Sow stones, steal stones, fill your store." },
    gm: { name: "Gomoku", icon: "🎯", blurb: "Get five in a row on a big board." },
    bs: { name: "Battleship", icon: "🚢", blurb: "Hidden fleets. Sink all five ships first." },
    bg: { name: "Bacgammon", icon: "🎲", blurb: "Backgammon, BAC style. Roll, race all 15 checkers home, hit lone checkers and bear them off first. No doubling cube." },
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

  /* ---- Tic-Tac-Teleport (ultimate tic-tac-toe): 9 small boards in a 3x3 grid. b[board*9 + cell]. The cell you play in decides which small board your friend must
          play in next. Win a small board to claim that square of the big grid; three claimed squares in a row wins the game (if the big grid fills up with no line, most boards wins, then most squares, then whoever moved second: no draws). If you are sent to a board that is already
          won or full, you may play anywhere. w[board]: -1 open, 0/1 won by that player, 2 full (nobody). s.nx = the board you must play in (-1 = any board). Move = board*9 + cell. ---- */
  const utOpen = (s, bd) => s.w[bd] === -1;
  function utMoves(s) { const o = []; for (let bd = 0; bd < 9; bd++) { if (!utOpen(s, bd) || (s.nx !== -1 && s.nx !== bd)) continue; for (let c = 0; c < 9; c++) if (s.b[bd*9 + c] === -1) o.push(bd*9 + c); } return o; }
  const ut = {
    init: first => ({ g: "ut", t: first, f: first, res: null, b: Array(81).fill(-1), w: Array(9).fill(-1), nx: -1 }),
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m > 80) return { error: "Pick a square." };
      const bd = Math.floor(m / 9), c = m % 9;
      if (s.b[m] !== -1) return { error: "That square is taken." };
      if (!utOpen(s, bd)) return { error: "That board is already finished." };
      if (s.nx !== -1 && s.nx !== bd) return { error: "You have to play in the highlighted board." };
      const n = clone(s); n.b[m] = who; n.last = m; n.won = null;
      const cells = n.b.slice(bd*9, bd*9 + 9), line = TTT_LINES.find(l => l.every(i => cells[i] === who));
      if (line) { n.w[bd] = who; n.won = bd; } else if (cells.every(v => v !== -1)) n.w[bd] = 2;
      const big = TTT_LINES.find(l => l.every(i => n.w[i] === who));
      if (big) { n.res = who; n.t = -1; n.cells = big; n.nx = -1; return { state: n }; }
      if (n.w.every(v => v !== -1)) {   // every board is decided and nobody got three in a row: most boards wins, then most squares, then the player who moved second (it can never be a draw)
        const cnt = (arr, p) => arr.filter(v => v === p).length, a = cnt(n.w, 0), b2 = cnt(n.w, 1), ca = cnt(n.b, 0), cb = cnt(n.b, 1);
        n.res = a !== b2 ? (a > b2 ? 0 : 1) : ca !== cb ? (ca > cb ? 0 : 1) : 1 - n.f; n.t = -1; n.nx = -1; n.tb = a !== b2 ? "boards" : ca !== cb ? "squares" : "second"; return { state: n };
      }
      n.nx = utOpen(n, c) ? c : -1; n.t = other(who);
      return { state: n };
    },
    hint: (s, who) => (s.res === null && s.t === who ? utMoves(s) : []),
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
          Player 0 starts at the bottom (rows 5-7) and moves up; player 1 starts at the top. Captures are optional, but a capturing piece keeps jumping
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
    return s.must != null ? jumps : jumps.concat(steps);   // capturing is optional (you may step instead), but once a piece has jumped and can jump again it has to keep going (s.must)
  }
  const ck = {
    init: first => { const b = Array(64).fill(-1); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) { if (r < 3) b[r*8 + c] = 1; else if (r > 4) b[r*8 + c] = 0; } return { g: "ck", t: first, res: null, b, must: null, nc: 0 }; },
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m > 4095) return { error: "Pick a piece, then where it goes." };
      const f = m >> 6, t = m & 63, mv = ckList(s, who).find(x => x.f === f && x.t === t);
      if (!mv) return { error: s.must != null ? "Keep jumping with the same piece." : "That isn’t a legal move." };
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

  /* ---- Chess. b[row*8+col]: -1 empty, else type*2 + owner (type 0 pawn, 1 knight, 2 bishop, 3 rook, 4 queen, 5 king). Player 0 = white, starts on rows 6-7 and moves up;
          player 1 = black, starts on rows 0-1. Move = promo*4096 + from*64 + to  (promo 0 queen, 1 rook, 2 bishop, 3 knight; only used when a pawn reaches the last row).
          Castling is the king moving two squares. s.cr = castling rights [white short, white long, black short, black long], s.ep = square a pawn can capture en passant onto (-1 none),
          s.hm = half-move clock for the 50-move rule, s.pos = how often each position has happened (threefold repetition). ---- */
  const CH_KN = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]], CH_K = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  const CH_B = [[-1,-1],[-1,1],[1,-1],[1,1]], CH_R = [[-1,0],[1,0],[0,-1],[0,1]];
  const chAttacked = (b, sq, by) => {   // is square sq attacked by player `by`?
    const r = sq >> 3, c = sq & 7;
    const pr = by === 0 ? r + 1 : r - 1;   // a pawn of `by` attacks diagonally forward, so it sits one row behind sq
    for (const dc of [-1, 1]) { const cc = c + dc; if (pr >= 0 && pr < 8 && cc >= 0 && cc < 8 && b[pr*8 + cc] === by) return true; }
    for (const [dr, dc] of CH_KN) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr*8 + cc] === 2 + by) return true; }
    for (const [dr, dc] of CH_K) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr*8 + cc] === 10 + by) return true; }
    for (const [dirs, t1] of [[CH_B, 2], [CH_R, 3]]) for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const v = b[rr*8 + cc]; if (v !== -1) { if ((v & 1) === by && ((v >> 1) === t1 || (v >> 1) === 4)) return true; break; } rr += dr; cc += dc; }
    }
    return false;
  };
  const chKing = (b, who) => b.indexOf(10 + who);
  const chInCheck = (b, who) => chAttacked(b, chKing(b, who), 1 - who);
  /** every legal move as { f, t, promo?, ep?, castle? } */
  function chMoves(s, who) {
    const b = s.b, out = [], foe = 1 - who;
    const add = (f, t, extra) => { const nb = b.slice(); const mv = Object.assign({ f, t }, extra); chApply(nb, mv, who); if (!chInCheck(nb, who)) out.push(mv); };
    for (let f = 0; f < 64; f++) {
      const v = b[f]; if (v === -1 || (v & 1) !== who) continue;
      const ty = v >> 1, r = f >> 3, c = f & 7;
      if (ty === 0) {
        const dr = who === 0 ? -1 : 1, start = who === 0 ? 6 : 1, last = who === 0 ? 0 : 7, r1 = r + dr;
        if (r1 >= 0 && r1 < 8 && b[r1*8 + c] === -1) {
          if (r1 === last) add(f, r1*8 + c, { promo: true }); else add(f, r1*8 + c);
          if (r === start && b[(r + 2*dr)*8 + c] === -1) add(f, (r + 2*dr)*8 + c, { dbl: true });
        }
        for (const dc of [-1, 1]) {
          const cc = c + dc; if (cc < 0 || cc > 7 || r1 < 0 || r1 > 7) continue;
          const t = r1*8 + cc, o = b[t];
          if (o !== -1 && (o & 1) === foe) add(f, t, r1 === last ? { promo: true } : undefined);
          else if (o === -1 && t === s.ep) add(f, t, { ep: true });
        }
      } else if (ty === 1 || ty === 5) {
        for (const [dr, dc] of ty === 1 ? CH_KN : CH_K) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; const o = b[rr*8 + cc]; if (o === -1 || (o & 1) === foe) add(f, rr*8 + cc); }
        if (ty === 5) {   // castling: rights kept, squares between empty, king not in check and not passing through an attacked square
          const home = who === 0 ? 60 : 4, k = who*2;
          if (f === home && !chAttacked(b, f, foe)) {
            if (s.cr[k] && b[f + 1] === -1 && b[f + 2] === -1 && b[f + 3] === 6 + who && !chAttacked(b, f + 1, foe)) add(f, f + 2, { castle: 1 });
            if (s.cr[k + 1] && b[f - 1] === -1 && b[f - 2] === -1 && b[f - 3] === -1 && b[f - 4] === 6 + who && !chAttacked(b, f - 1, foe)) add(f, f - 2, { castle: -1 });
          }
        }
      } else {
        for (const [dr, dc] of ty === 2 ? CH_B : ty === 3 ? CH_R : CH_B.concat(CH_R)) {
          let rr = r + dr, cc = c + dc;
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const o = b[rr*8 + cc]; if (o === -1) add(f, rr*8 + cc); else { if ((o & 1) === foe) add(f, rr*8 + cc); break; } rr += dr; cc += dc; }
        }
      }
    }
    return out;
  }
  function chApply(b, mv, who, promoType) {   // changes the board array b in place
    const v = b[mv.f]; b[mv.f] = -1;
    if (mv.ep) b[mv.t + (who === 0 ? 8 : -8)] = -1;
    b[mv.t] = mv.promo ? (promoType * 2 + who) : v;
    if (mv.castle === 1) { b[mv.f + 1] = b[mv.f + 3]; b[mv.f + 3] = -1; }
    if (mv.castle === -1) { b[mv.f - 1] = b[mv.f - 4]; b[mv.f - 4] = -1; }
  }
  const CH_PROMO = [4, 3, 2, 1];   // queen, rook, bishop, knight
  const chKey = s => s.b.join(",") + "|" + s.t + "|" + s.cr.map(Number).join("") + "|" + s.ep;
  const chDeadMaterial = b => { const left = b.filter(v => v !== -1 && (v >> 1) !== 5); return left.length === 0 || (left.length === 1 && [1, 2].includes(left[0] >> 1)); };   // king vs king, or king and one minor piece vs king
  const ch = {
    init: first => { const b = Array(64).fill(-1), back = [3, 1, 2, 4, 5, 2, 1, 3]; for (let c = 0; c < 8; c++) { b[c] = back[c]*2 + 1; b[8 + c] = 1; b[48 + c] = 0; b[56 + c] = back[c]*2; }
      const s = { g: "ch", t: first, res: null, b, cr: [true, true, true, true], ep: -1, hm: 0, chk: false, pos: {} }; s.pos[chKey(s)] = 1; return s; },
    move(s, who, m) {
      if (!Number.isInteger(m) || m < 0 || m > 16383) return { error: "Pick a piece, then where it goes." };
      const f = (m >> 6) & 63, t = m & 63, pr = m >> 12, mv = chMoves(s, who).find(x => x.f === f && x.t === t);
      if (!mv) return { error: chInCheck(s.b, who) ? "You are in check. Get out of it." : "That isn’t a legal move." };
      const n = clone(s), piece = s.b[f], ty = piece >> 1, captured = s.b[t] !== -1 || mv.ep;
      chApply(n.b, mv, who, CH_PROMO[pr] || 4);
      n.last = [f, t]; n.ep = mv.dbl ? (f + t) >> 1 : -1; n.cap = captured ? 1 : 0; n.hm = (ty === 0 || captured) ? 0 : s.hm + 1;
      if (ty === 5) { n.cr[who*2] = false; n.cr[who*2 + 1] = false; }
      for (const [sq, k] of [[63, 0], [56, 1], [7, 2], [0, 3]]) if (f === sq || t === sq) n.cr[k] = false;
      const foe = 1 - who; n.t = foe; n.chk = chInCheck(n.b, foe); delete n.why;
      const key = chKey(n); n.pos[key] = (n.pos[key] || 0) + 1;
      if (!chMoves(n, foe).length) { n.t = -1; if (n.chk) n.res = who; else { n.res = "d"; n.why = "stalemate"; } }
      else if (chDeadMaterial(n.b)) { n.t = -1; n.res = "d"; n.why = "not enough pieces left"; }
      else if (n.pos[key] >= 3) { n.t = -1; n.res = "d"; n.why = "same position three times"; }
      else if (n.hm >= 100) { n.t = -1; n.res = "d"; n.why = "50 moves with no capture or pawn move"; }
      return { state: n };
    },
    hint: (s, who) => (s.res === null && s.t === who ? chMoves(s, who).map(x => x.f * 64 + x.t) : []),
    promo: (s, who, f, t) => { const mv = chMoves(s, who).find(x => x.f === f && x.t === t); return !!(mv && mv.promo); },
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

  /* ---- Bacgammon (backgammon, no doubling cube). p[0..23] = checkers on each point: positive = player 0, negative = player 1. Player 0 moves from index 23 down to 0
          (home = 0..5) and bears off past 0; player 1 moves from 0 up to 23 (home = 18..23). bar[w] = checkers waiting to come back in, off[w] = checkers borne off.
          r = the two dice just rolled, d = the dice still to play (four of them on doubles). A move is a point to a point; the bar is 24 for player 0 and -1 for
          player 1, and bearing off is -1 for player 0 and 24 for player 1. Encoded for hints as (from + 1) * 64 + (to + 1). Dice are rolled by whoever runs
          the rules (the server). You must play as many dice as you can, and the bigger die if only one can be played. ---- */
  const bgEnc = (f, t) => (f + 1) * 64 + (t + 1);
  const bgSign = w => (w === 0 ? 1 : -1), bgDir = w => (w === 0 ? -1 : 1), bgBar = w => (w === 0 ? 24 : -1), bgOff = w => (w === 0 ? -1 : 24);
  function bgMoves1(st, w, die) {   // every single move with this die: [from, to]
    const sg = bgSign(w), dir = bgDir(w), out = [], p = st.p, open = t => p[t] * sg >= -1;
    if (st.bar[w] > 0) { const t = bgBar(w) + dir * die; if (open(t)) out.push([bgBar(w), t]); return out; }
    let home = true; for (let i = 0; i < 24; i++) if (p[i] * sg > 0 && (w === 0 ? i > 5 : i < 18)) { home = false; break; }
    for (let i = 0; i < 24; i++) {
      if (p[i] * sg <= 0) continue;
      const t = i + dir * die;
      if (t >= 0 && t <= 23) { if (open(t)) out.push([i, t]); continue; }
      if (!home) continue;
      const dist = w === 0 ? i + 1 : 24 - i;
      if (die === dist) out.push([i, bgOff(w)]);
      else if (die > dist) { let back = false; for (let j = 0; j < 24; j++) if (p[j] * sg > 0 && (w === 0 ? j > i : j < i)) { back = true; break; } if (!back) out.push([i, bgOff(w)]); }
    }
    return out;
  }
  function bgApply(st, w, f, t) {   // returns a new board after one checker move (no dice bookkeeping)
    const sg = bgSign(w), n = { p: st.p.slice(), bar: st.bar.slice(), off: st.off.slice() };
    if (f === bgBar(w)) n.bar[w]--; else n.p[f] -= sg;
    if (t === bgOff(w)) n.off[w]++;
    else { if (n.p[t] * sg === -1) { n.p[t] = 0; n.bar[1 - w]++; } n.p[t] += sg; }
    return n;
  }
  const bgDistinct = d => [...new Set(d)].sort((a, b) => a - b);
  const bgRest = (d, v) => { const i = d.indexOf(v), r = d.slice(); r.splice(i, 1); return r; };
  function bgMaxUse(st, w, d, memo) {   // the most dice that can still be played from here
    if (!d.length) return 0;
    const key = st.p.join() + "|" + st.bar + "|" + st.off + "|" + d.join(), seen = memo.get(key); if (seen !== undefined) return seen;
    let best = 0;
    for (const v of bgDistinct(d)) for (const [f, t] of bgMoves1(st, w, v)) { best = Math.max(best, 1 + bgMaxUse(bgApply(st, w, f, t), w, bgRest(d, v), memo)); if (best === d.length) break; }
    memo.set(key, best); return best;
  }
  function bgLegal(s, w) {   // [{f, t, die}] you may play right now
    if (s.res !== null || s.t !== w || !s.d.length) return [];
    const memo = new Map(), best = bgMaxUse(s, w, s.d, memo); if (best === 0) return [];
    let list = [], have = new Set();
    for (const v of bgDistinct(s.d)) for (const [f, t] of bgMoves1(s, w, v)) {
      if (have.has(f + "," + t)) continue;
      if (1 + bgMaxUse(bgApply(s, w, f, t), w, bgRest(s.d, v), memo) === best) { have.add(f + "," + t); list.push({ f, t, die: v }); }
    }
    if (best === 1 && s.d.length === 2 && s.d[0] !== s.d[1]) { const big = Math.max(...s.d); if (list.some(x => x.die === big)) list = list.filter(x => x.die === big); }
    return list;
  }
  function bgAdvance(n, rng) {   // the turn is over: the other player rolls; a player with no legal move at all is skipped (and told so)
    for (let k = 0; k < 12; k++) {
      n.t = 1 - n.t; n.r = [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)]; n.d = n.r[0] === n.r[1] ? [n.r[0], n.r[0], n.r[0], n.r[0]] : n.r.slice();
      if (bgLegal(n, n.t).length) return n;
      n.sk = { w: n.t, r: n.r.slice() };
    }
    n.res = "d"; n.t = -1; n.d = []; n.why = "nobody can move"; return n;
  }
  const bg = {
    init(first, rng = Math.random) {
      const p = Array(24).fill(0); p[23] = 2; p[12] = 5; p[7] = 3; p[5] = 5; p[0] = -2; p[11] = -5; p[16] = -3; p[18] = -5;
      const n = { g: "bg", t: 1 - first, res: null, p, bar: [0, 0], off: [0, 0], r: [0, 0], d: [] };
      return bgAdvance(n, rng);
    },
    move(s, who, m, rng = Math.random) {
      if (!Number.isInteger(m) || m < 0 || m > 26 * 64) return { error: "Pick a checker and where it goes." };
      const f = (m >> 6) - 1, t = (m & 63) - 1, hit = bgLegal(s, who).find(x => x.f === f && x.t === t);
      if (!hit) return { error: "That move isn’t allowed." };
      const b = bgApply(s, who, f, t), n = clone(s); n.p = b.p; n.bar = b.bar; n.off = b.off; n.d = bgRest(s.d, hit.die); n.last = [who, f, t, s.p[t] * bgSign(who) === -1 ? 1 : 0]; delete n.sk;
      if (n.off[who] === 15) { n.res = who; n.t = -1; n.d = []; return { state: n }; }
      if (!n.d.length || !bgLegal(n, who).length) bgAdvance(n, rng);
      return { state: n };
    },
    hint: (s, w) => bgLegal(s, w).map(x => bgEnc(x.f, x.t)),
  };

  const RULES = { ut, ttt, c4, dab, rps, rv, ck, ch, mc, gm, bs, bg };
  const known = g => Object.prototype.hasOwnProperty.call(RULES, g);
  /** who may act right now? (rps: anyone who hasn't picked yet) */
  function canAct(s, who) { if (s.res !== null) return false; if (s.g === "rps") return s.p[who] === null; return s.t === who; }
  return {
    GAMES,
    known,
    init: (g, first = 0, rng) => RULES[g].init(first, rng),
    hint: (s, who) => (RULES[s.g] && RULES[s.g].hint ? RULES[s.g].hint(s, who) : []),   // legal moves worth highlighting (Reversi, Checkers)
    move(s, who, m, rng) { if (!known(s.g)) return { error: "Unknown game." }; if (who !== 0 && who !== 1) return { error: "Not a player." }; if (!canAct(s, who)) return { error: s.res !== null ? "That game is over." : "It isn’t your turn." }; return RULES[s.g].move(s, who, m, rng); },
    canAct,
    needsPromo: (s, who, f, t) => (s.g === "ch" ? ch.promo(s, who, f, t) : false),   // does this chess move need the promotion choice?
    view(s, who) { if (RULES[s.g] && RULES[s.g].view) return RULES[s.g].view(s, who); if (s.g !== "rps") return s; const n = clone(s); n.p = n.p.map((v, i) => (i === who ? v : v === null ? null : 9)); return n; },   // 9 = "picked, but you can't see what"
  };
});
