/* ==========================================================================
   poly.js  |  BACopoly ONLINE: lobbies, seats, turns, bots, quick chat, leaderboards
   --------------------------------------------------------------------------
   The rules live in polyengine.js, which MUST stay identical to poly/engine.js (the page uses the same file).
   This Worker is the referee: players send actions, the engine checks them, and the new state is saved in D1.
   Nothing here touches Keep the Call Alive (no shared rewards, saves or stats); only the account and friends list are shared.

   How a game moves without a server loop: players' pages long-poll GET /poly/wait. Whenever a page is waiting and a bot is due
   (or a human ran out of time), that request does the bot's moves itself. If nobody has the game open, it simply waits.
   ========================================================================== */
import POLY from "./polyengine.js";
import { stampCross, stampPolyWin, stampPolyLevel } from "./stamps.js";   // stamps from other BAC games can unlock cosmetics here (BACemon dice), and online wins go in BAC News

const MAX_SEATS = 6, MAX_ACTIVE = 6, LOBBY_IDLE = 2 * 3600e3, LIVE_IDLE = 7 * 864e5, DONE_KEEP = 2 * 864e5, INVITE_KEEP = 864e5;
// inactive games time out (2.1): a live game ends with no winner once no PERSON has made a move for an hour (bots and autopilot don't count),
// and a lobby goes once nothing has happened in it for 2 hours (a page that's sitting in the lobby keeps it alive: LOBBY_BUMP)
const LIVE_END = 3600e3, LOBBY_BUMP = 20 * 60e3;
const TIMERS = [45, 90, 150, 300];             // seconds a player gets for each decision before the game plays it for them
const BID_MS = 25000;                          // sealed-bid auctions: time to bid
const OPEN_BID_MS = 20000;                     // open auctions: time for each turn to raise or drop out
const MINI_MS = 90000;                         // 2.0 minigames: time to play and send a score (missing one doesn't count as being away)
const AFK_AUTO = 2;                            // timeouts in a row before a bot takes over the seat (until the player acts again)
const GRACE_MS = 60000;                        // public games: once a bot is playing for someone who stopped, they get this long to tap I'm back. After that anyone watching can take the seat (it stays theirs until someone does)
const WAIT_MAX = 15000, WAIT_STEP = 1100;      // long-poll: hold a request this long, checking the database this often (stays far under 50 queries a request)
const RANKED_ROUNDS = 8;                       // a game only counts for the leaderboards if it reached this round with at least 2 people
const RATED_MIN = 3;                           // ranked games before your rating shows on the Rating leaderboard (the page shows a meter until then)
// Rating drain, only after a LONG break: no ranked game for DRAIN_DAYS while at least DRAIN_GAMES ranked games were played by everyone else.
// Then the part of the rating above 1000 shrinks by DRAIN_WEEKLY every week (it never drains below 1000). One ranked game stops it.
const DRAIN_DAYS = 30, DRAIN_GAMES = 50, DRAIN_WEEKLY = 0.1;
const CODE_CH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const OPEN_MS = 25000;                         // public games: when someone leaves, people watching get this long to take the seat (first to confirm gets it)
const LIVE_SHOW = 30 * 60e3;                   // Browse only lists live games that moved in the last 30 minutes

export const POLY_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS poly_games (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, host TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'lobby', seats TEXT NOT NULL, settings TEXT NOT NULL, state TEXT, rev INTEGER NOT NULL DEFAULT 0, meta TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS idx_poly_code ON poly_games (code)",
  "CREATE TABLE IF NOT EXISTS poly_seats (game_id INTEGER NOT NULL, user_id TEXT NOT NULL, seat INTEGER NOT NULL, PRIMARY KEY (game_id, user_id))",
  "CREATE INDEX IF NOT EXISTS idx_poly_seats_user ON poly_seats (user_id)",
  "CREATE TABLE IF NOT EXISTS poly_invites (game_id INTEGER NOT NULL, user_id TEXT NOT NULL, from_id TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (game_id, user_id))",
  "CREATE INDEX IF NOT EXISTS idx_poly_inv_user ON poly_invites (user_id)",
  "CREATE TABLE IF NOT EXISTS poly_stats (user_id TEXT PRIMARY KEY, games INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, rating INTEGER NOT NULL DEFAULT 1000, best INTEGER NOT NULL DEFAULT 0, rent INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS poly_meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL DEFAULT 0)",   // 'ranked' = how many ranked games have ever finished (for the rating drain)
  // ranked games, kept for rivalries: who played, where they finished (id = the game's id). poly_h2h: every pair's record (a < b; aw = games a finished ahead of b)
  "CREATE TABLE IF NOT EXISTS poly_hist (id INTEGER PRIMARY KEY, ended INTEGER NOT NULL, rounds INTEGER NOT NULL, len TEXT, players TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS poly_hist_u (user_id TEXT NOT NULL, hist_id INTEGER NOT NULL, PRIMARY KEY (user_id, hist_id))",
  "CREATE TABLE IF NOT EXISTS poly_h2h (a TEXT NOT NULL, b TEXT NOT NULL, games INTEGER NOT NULL DEFAULT 0, aw INTEGER NOT NULL DEFAULT 0, bw INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b))",
  "CREATE INDEX IF NOT EXISTS idx_poly_h2h_b ON poly_h2h (b)",
  // when each player last opened BACopoly while logged in, and which version (for the admin's player list)
  "CREATE TABLE IF NOT EXISTS poly_seen (user_id TEXT PRIMARY KEY, at INTEGER NOT NULL, v INTEGER NOT NULL DEFAULT 0)",
  // levels, coins, achievements and cosmetics (the rules for them: PROG in polyengine.js). nach = how many achievements (for the leaderboard)
  "CREATE TABLE IF NOT EXISTS poly_prof (user_id TEXT PRIMARY KEY, xp INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 0, ach TEXT NOT NULL DEFAULT '[]', tot TEXT NOT NULL DEFAULT '{}', owned TEXT NOT NULL DEFAULT '[]', eq TEXT NOT NULL DEFAULT '{}', nach INTEGER NOT NULL DEFAULT 0, solo_day TEXT, solo_n INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS idx_poly_prof_nach ON poly_prof (nach)",
  // solo games (vs bots, on the player's device) that may earn XP: one row per game, so each can only be counted once
  "CREATE TABLE IF NOT EXISTS poly_solo (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, started INTEGER NOT NULL, rounds INTEGER NOT NULL DEFAULT 0, bots INTEGER NOT NULL DEFAULT 1, done INTEGER NOT NULL DEFAULT 0)",
  // what each player got from each game (the game-over screen reads it). Solo games use game_id = minus the poly_solo id
  "CREATE TABLE IF NOT EXISTS poly_rewards (game_id INTEGER NOT NULL, user_id TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (game_id, user_id))",
];
const PG = POLY.PROG, SOLO_DAY = 8;   // solo games that can earn XP per player per day (UTC)
async function profRow(env, uid) { return env.DB.prepare("SELECT * FROM poly_prof WHERE user_id = ?").bind(uid).first(); }
const profObj = r => (r ? { xp: r.xp, coins: r.coins, ach: J(r.ach, []), tot: J(r.tot, {}), owned: J(r.owned, []), eq: J(r.eq, {}), solo_day: r.solo_day, solo_n: r.solo_n } : { xp: 0, coins: 0, ach: [], tot: {}, owned: [], eq: {}, solo_n: 0 });
// a profile plus what stamps from other BAC games unlock here (x = { dice: true, ... }, see CROSS in stampdata.js)
async function profX(env, uid, row) { const p = profObj(row === undefined ? await profRow(env, uid) : row); try { p.x = await stampCross(env, uid); } catch (e) { p.x = {}; } return p; }
// what's equipped (anything no longer unlocked falls back to the default)
const eqOf = p => { const e = p.eq || {}, ok = (slot, d) => (e[slot] && PG.cosUnlocked(p, slot, e[slot]) ? e[slot] : d), D = PG.COS_DEF || { dice: "classic", ring: "none", title: "none" }, o = {}; Object.keys(D).forEach(k => { o[k] = ok(k, D[k]); }); return o; };
function profOut(p) { const L = PG.levelOf(p.xp); return { xp: p.xp, level: L.level, into: L.into, need: L.need, coins: p.coins, ach: p.ach, owned: p.owned, eq: eqOf(p), tot: p.tot, x: p.x || {}, soloLeft: Math.max(0, SOLO_DAY - (p.solo_day === new Date().toISOString().slice(0, 10) ? p.solo_n : 0)) }; }
// cosmetics that a level or an achievement just unlocked
const unlocksBetween = (a, b) => Object.keys(PG.COS).flatMap(slot => PG.COS[slot].filter(c => (c.lvl || c.ach) && !PG.cosUnlocked(a, slot, c.id) && PG.cosUnlocked(b, slot, c.id)).map(c => ({ slot, id: c.id, n: c.n })));
// a finished game's rewards, added to the player's profile (and kept for their game-over screen)
async function grant(env, uid, sum, online, gameId) {
  const p = profObj((await profRow(env, uid)) || (await seedProf(env, uid))), a = PG.award(p, sum, online), after = { ...p, xp: p.xp + a.xp, ach: p.ach.concat(a.ach) };
  await env.DB.prepare("INSERT INTO poly_prof (user_id, xp, coins, ach, tot, nach, updated) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET xp = xp + ?, coins = coins + ?, ach = excluded.ach, tot = excluded.tot, nach = excluded.nach, updated = excluded.updated")
    .bind(uid, after.xp, p.coins + a.coins, JSON.stringify(after.ach), JSON.stringify(a.tot), after.ach.length, Date.now(), a.xp, a.coins).run();
  const out = { xp: a.xp, coins: a.coins, ach: a.ach, lv0: a.lv0, lv1: a.lv1, total: after.xp, unlocks: unlocksBetween(p, after) };
  if (a.lv1 > a.lv0) await stampPolyLevel(env, uid, a.lv0, a.lv1);
  if (gameId) await env.DB.prepare("INSERT OR REPLACE INTO poly_rewards (game_id, user_id, data, created) VALUES (?, ?, ?, ?)").bind(gameId, uid, JSON.stringify(out), Date.now()).run();
  return out;
}
// online games: everyone still at the table when it ends gets XP (whoever took a seat part-way, for the rounds they played)
async function finishRewards(env, g, s, seats) {
  if (s.win < 0) return;
  const people = seats.map((x, i) => (x.u && !x.left ? i : -1)).filter(i => i >= 0);
  for (const i of people) {
    const sum = PG.summary(s, i, people.length - 1);
    if (seats[i].from) sum.rounds = Math.max(0, sum.rounds - seats[i].from);
    if (sum.rounds < 3) continue;   // too short to count
    try { await grant(env, seats[i].u, sum, true, g.id); } catch (e) { /* rewards are a bonus */ }
  }
  const w = seats[s.win]; if (w && w.u && !w.left && people.length >= 2) await stampPolyWin(env, g.id, w.u, people.length);
}
const seatCos = async (env, uid) => eqOf(await profX(env, uid));
// 🎨 changed something mid-game: update your seat in every lobby and game you're in (a quick retry if a move lands at the same moment)
async function seatsWear(env, uid, cos) {
  const rows = (await env.DB.prepare("SELECT g.id FROM poly_seats p JOIN poly_games g ON g.id = p.game_id WHERE p.user_id = ? AND g.status IN ('lobby', 'live')").bind(uid).all()).results || [];
  for (const r of rows.slice(0, MAX_ACTIVE)) {
    for (let k = 0; k < 3; k++) {
      const g = await loadGame(env, r.id); if (!g) break;
      const seats = J(g.seats, []), i = seats.findIndex(x => x.u === uid); if (i < 0) break;
      seats[i].cos = cos;
      const u = await env.DB.prepare("UPDATE poly_games SET seats = ?, rev = rev + 1, updated = ? WHERE id = ? AND rev = ?").bind(JSON.stringify(seats), Date.now(), g.id, g.rev).run();
      if (u.meta && u.meta.changes) break;
    }
  }
}
// players who already played ranked online games before levels existed start with credit for them: 100 XP a game, and the achievements their record already earns
async function seedProf(env, uid) {
  const st = await env.DB.prepare("SELECT games, wins FROM poly_stats WHERE user_id = ?").bind(uid).first();
  if (!st || !st.games) return null;
  const tot = { games: st.games, wins: st.wins, online: st.games, owins: st.wins }, xp = st.games * 100, L = PG.levelOf(xp).level;
  const ach = PG.ACH.filter(a => ["first", "win1", "games10", "win10", "games50", "online", "beatfriend", "lvl5", "lvl10"].includes(a.id) && a.t({}, tot, L)).map(a => a.id);
  const coins = Math.floor(xp / 4) + 50 * (L - 1) + ach.reduce((c, id) => c + (PG.ACH.find(a => a.id === id) || {}).c, 0);
  await env.DB.prepare("INSERT OR IGNORE INTO poly_prof (user_id, xp, coins, ach, tot, nach, updated) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(uid, xp, coins, JSON.stringify(ach), JSON.stringify(tot), ach.length, Date.now()).run();
  return profRow(env, uid);
}
// columns added after the first release (run once from ensureSchema in index.js)
export async function polyUpgrade(env) {
  const cols = (await env.DB.prepare("PRAGMA table_info(poly_stats)").all()).results.map(c => c.name);
  if (!cols.includes("gno")) { try { await env.DB.prepare("ALTER TABLE poly_stats ADD COLUMN gno INTEGER NOT NULL DEFAULT 0").run(); } catch (e) { /* another request added it first */ } }
}
const rankedCount = async env => { const r = await env.DB.prepare("SELECT v FROM poly_meta WHERE k = 'ranked'").first(); return r ? r.v : 0; };
// a player's rating after any drain (see DRAIN_DAYS). Returns { rating, drain, idle (days) }
function drained(r, now, total) {
  if (!r) return { rating: 1000, drain: 0, idle: 0 };
  const idle = r.updated ? now - r.updated : 0, out = { rating: r.rating, drain: 0, idle: Math.floor(idle / 864e5) };
  if (r.rating <= 1000 || !r.updated || idle < DRAIN_DAYS * 864e5 || total - (r.gno || 0) < DRAIN_GAMES) return out;
  const weeks = Math.floor((idle - DRAIN_DAYS * 864e5) / (7 * 864e5)) + 1;
  out.rating = Math.round(1000 + (r.rating - 1000) * Math.pow(1 - DRAIN_WEEKLY, weeks)); out.drain = r.rating - out.rating;
  return out;
}
// what the pages show about your own online record
async function myStats(env, uid) {
  const st = await env.DB.prepare("SELECT games, wins, rating, best, rent, updated, gno FROM poly_stats WHERE user_id = ?").bind(uid).first();
  let pr = null; try { pr = profObj(await profRow(env, uid)); } catch (e) {}
  const lv = pr ? { level: PG.levelOf(pr.xp).level, nach: pr.ach.length, title: (t => (t !== "none" ? (PG.cosOf("title", t) || {}).n || "" : ""))(eqOf(pr).title) } : {};
  if (!st) return { games: 0, wins: 0, rating: 1000, best: 0, rent: 0, need: RATED_MIN, drain: 0, ...lv };
  const d = drained(st, Date.now(), await rankedCount(env));
  return { games: st.games, wins: st.wins, rating: d.rating, best: st.best, rent: st.rent, need: RATED_MIN, drain: d.drain, idle: d.idle, drainDays: DRAIN_DAYS, ...lv };
}

const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const int = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : NaN; };
const J = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
const ELIGIBLE = "u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL)";

function cleanSettings(b, timer) {
  const set = POLY.cleanSet(b || {}), t = int(b && b.timer !== undefined ? b.timer : timer);
  set.timer = TIMERS.includes(t) ? t : 90;
  set.pub = b && (b.pub === 0 || b.pub === false || b.pub === "0") ? 0 : 1;   // public by default: shows in Browse, anyone can join the lobby or watch
  return set;
}
const isPub = g => J(g.settings, {}).pub === 1;
// a person stopped playing, a bot has their seat, and their grace period is over: anyone watching may take the seat
const isAway = (meta, i, x) => !!(x && x.u && !x.left && meta.auto && meta.auto[i] && meta.grace && meta.grace[i] && Date.now() >= meta.grace[i]);   // games made before Browse existed have no flag: they stay private
function newCode() { let c = ""; for (let i = 0; i < 5; i++) c += CODE_CH[Math.floor(rng() * CODE_CH.length)]; return c; }
const freeToken = (seats, pref) => {
  const used = new Set(seats.map(x => x.tok));
  if (Number.isInteger(pref) && pref >= 0 && pref < POLY.CALLERS.length && !used.has(pref)) return pref;
  const free = POLY.CALLERS.map((c, i) => i).filter(i => !used.has(i));
  return free[Math.floor(rng() * free.length)] ?? 0;
};
const isAuto = (s, meta, i) => !!(s.pl[i].bot || (meta.auto && meta.auto[i]));

/* ---------- reading a game ---------- */
function gameOut(g, uid) {
  const seats = J(g.seats, []), meta = J(g.meta, {}), you = seats.findIndex(x => x.u === uid);
  const st = g.state ? POLY.view(J(g.state, null), you) : null;
  return {
    id: g.id, code: g.code, status: g.status, host: g.host === uid, hostSeat: seats.findIndex(x => x.u === g.host), you,
    seats: seats.map((x, i) => ({ n: x.n, tok: x.tok, b: x.b || 0, av: x.av || "", id: x.u || null, me: !!uid && x.u === uid, left: !!x.left, auto: !!(meta.auto && meta.auto[i]), joined: !!x.joined, cos: x.cos || null, gr: (meta.auto && meta.auto[i] && meta.grace && meta.grace[i]) || 0, away: isAway(meta, i, x) })),
    set: J(g.settings, {}), rev: g.rev, crev: meta.crev || 0, state: st, dl: meta.dl || 0, now: Date.now(), chat: meta.chat || [],
    open: g.status === "live" && meta.open && meta.open.until > Date.now() && !(meta.open.away && !(meta.auto && meta.auto[meta.open.seat])) ? meta.open : null, watch: you < 0,
    rematch: meta.rematch || 0,
  };
}
const loadGame = (env, id) => env.DB.prepare("SELECT * FROM poly_games WHERE id = ?").bind(id).first();
const mySeat = async (env, id, uid) => { const r = await env.DB.prepare("SELECT seat FROM poly_seats WHERE game_id = ? AND user_id = ?").bind(id, uid).first(); return r ? r.seat : -1; };

/* ---------- after any change: who has to act, and by when ---------- */
function schedule(s, meta, now, newEvents) {
  if (!s || s.ph === "over") { meta.dl = 0; meta.bot = 0; return; }
  meta.grace = meta.grace || {};
  (meta.auto || []).forEach((on, i) => {
    if (!on) { delete meta.grace[i]; return; }
    if (meta.grace[i] || !(meta.set && meta.set.pub === 1) || !s.pl[i] || s.pl[i].out) return;
    meta.grace[i] = now + GRACE_MS;   // the clock starts: tap I'm back before it runs out, or the seat goes up for grabs
    meta.open = { seat: i, at: now + GRACE_MS, until: now + GRACE_MS + OPEN_MS, n: s.pl[i].n, tok: s.pl[i].tok, away: 1 };
  });
  const need = POLY.needs(s), humans = need.filter(i => !isAuto(s, meta, i)), botsDue = POLY.pending(s).filter(i => isAuto(s, meta, i));
  const set = meta.set || {};
  meta.dl = humans.length ? now + (s.ph === "bid" ? (s.auc && s.auc.open ? OPEN_BID_MS : BID_MS) : s.ph === "mini" ? MINI_MS : (set.timer || 90) * 1000) : 0;
  // give everyone's screen time to animate what just happened before the next bot move
  meta.bot = botsDue.length ? now + Math.max(1200, Math.min(6500, 650 + 420 * (newEvents || 0))) : 0;
}

/* The game plays for bots that are due, and for humans whose time ran out. Returns the updated row or null. */
// nobody (no person) has made a move in an hour: the game ends with no winner, and nothing counts from it
const idleOut = (g, now) => !!(g && g.status === "live" && now - (J(g.meta, {}).hu || g.updated || now) > LIVE_END);
async function endIdle(env, g) {
  for (let k = 0; k < 3 && g; k++) {
    const s = J(g.state, null); if (!s || g.status !== "live") return g;
    const ng = await save(env, g, POLY.abandon(POLY.clone(s), "idle"), J(g.meta, {}), J(g.seats, []));
    if (ng) return ng;
    g = await loadGame(env, g.id);   // it changed under us: try again on the fresh copy
  }
  return g;
}
async function tick(env, g) {
  if (!g || g.status !== "live") return null;
  if (idleOut(g, Date.now())) return endIdle(env, g);
  const now = Date.now(), meta = J(g.meta, {}), seats = J(g.seats, []);
  let s = J(g.state, null); if (!s) return null;
  const n0 = s.evn; let steps = 0, changed = false;
  meta.afk = meta.afk || s.pl.map(() => 0); meta.auto = meta.auto || s.pl.map(() => 0); meta.set = meta.set || J(g.settings, {});
  // 1) humans who ran out of time: play the move the game needs for them (safe choices), and count a strike
  if (meta.dl && now >= meta.dl) {
    const miniTO = s.ph === "mini";   // didn't play a minigame in time: it scores 0, but isn't a strike
    for (const i of POLY.needs(s).filter(i => !isAuto(s, meta, i))) {
      for (let k = 0; k < 25 && POLY.needs(s).includes(i) && s.ph !== "over"; k++) {
        const a = POLY.bot(s, i, rng, { afk: true }); if (!a) break;
        const r = POLY.act(s, i, a, rng); if (r.error) break; s = r.state; changed = true;
      }
      if (miniTO) continue;
      meta.afk[i] = (meta.afk[i] || 0) + 1;
      if (meta.afk[i] >= AFK_AUTO && !meta.auto[i]) { meta.auto[i] = 1; pushChat(meta, i, -1); }
    }
  }
  // 2) bots (and seats on autopilot): one bot's turn at a time, so pages can follow along
  if (!changed && meta.bot && now >= meta.bot) {
    let lastBot = -1;
    while (steps < 16 && s.ph !== "over") {
      const need = POLY.needs(s), pend = POLY.pending(s);
      const i = need.find(x => isAuto(s, meta, x)) ?? pend.find(x => isAuto(s, meta, x) && (POLY.botDue ? POLY.botDue(s, x) : s.trades.some(t => t.to === x)));
      if (i === undefined) break;
      if (lastBot >= 0 && i !== lastBot && need.includes(i) && i === s.cur && s.ph === "roll") break;   // the next bot's turn waits for the next tick
      const a = POLY.bot(s, i, rng, meta.auto[i] && !s.pl[i].bot ? { afk: true, reject: true } : {}); if (!a) break;
      const r = POLY.act(s, i, a, rng); if (r.error) break;
      s = r.state; changed = true; steps++; if (i === s.cur || a.a === "end") lastBot = i;
      if (a.a === "end") break;
    }
  }
  if (!changed) { if ((meta.bot && now >= meta.bot) || (meta.dl && now >= meta.dl)) schedule(s, meta, now, 0); else return null; }   // nothing to do after all: clear the stale timer
  else schedule(s, meta, now, s.evn - n0);
  return save(env, g, s, meta, seats);
}
async function save(env, g, s, meta, seats) {
  const now = Date.now(), done = s.ph === "over";
  const r = await env.DB.prepare("UPDATE poly_games SET state = ?, meta = ?, seats = ?, status = ?, rev = rev + 1, updated = ? WHERE id = ? AND rev = ?")
    .bind(JSON.stringify(s), JSON.stringify(meta), JSON.stringify(seats), done ? "done" : g.status, now, g.id, g.rev).run();
  if (!(r.meta && r.meta.changes)) return null;   // someone else got there first
  const ng = { ...g, state: JSON.stringify(s), meta: JSON.stringify(meta), seats: JSON.stringify(seats), status: done ? "done" : g.status, rev: g.rev + 1, updated: now };
  if (done && g.status !== "done") { await finishRewards(env, ng, s, seats); try { await finishStats(env, ng, s, seats); } catch (e) { /* stats are a bonus; the game itself is saved */ } }   // rewards first: a player's first profile is seeded from their record before this game
  return ng;
}
function pushChat(meta, seat, e) { meta.chat = (meta.chat || []).concat([{ s: seat, e, t: Date.now() }]).slice(-15); meta.crev = (meta.crev || 0) + 1; }

/* ---------- leaderboards: only real games with at least 2 people that reached round 8 count ---------- */
async function finishStats(env, g, s, seats0) {
  // seats that changed hands (someone left a public game and a watcher took over): the person who left keeps their loss, the one who took over isn't ranked
  const gone = (J(g.meta, {}).gone || []), seats = seats0.map(x => (x.joined ? { ...x, u: null, b: 0 } : x));
  gone.forEach(x => { if (seats[x.seat] && !seats[x.seat].u && !seats.some(y => y.u === x.u)) seats[x.seat] = { ...seats[x.seat], u: x.u, n: x.n, left: 1 }; });
  const humans = seats.map((x, i) => (x.u ? i : -1)).filter(i => i >= 0);
  if (humans.length < 2 || s.round < RANKED_ROUNDS || s.win < 0) return;
  const ids = humans.map(i => seats[i].u), rows = {}, now = Date.now(), total = await rankedCount(env);
  for (const r of (await env.DB.prepare(`SELECT * FROM poly_stats WHERE user_id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all()).results) rows[r.user_id] = r;
  const R = i => drained(rows[seats[i].u], now, total).rating, place = i => (seats[i].left ? 99 : s.pl[i].place || 99), K = 32 / (humans.length - 1);
  const stmts = humans.map(i => {
    let d = 0;
    humans.forEach(j => { if (j === i) return; const e = 1 / (1 + Math.pow(10, (R(j) - R(i)) / 400)), sc = place(i) < place(j) ? 1 : place(i) > place(j) ? 0 : 0.5; d += K * (sc - e); });
    const win = s.win === i && !seats[i].left ? 1 : 0, nw = s.pl[i].out ? 0 : POLY.worth(s, i), big = s.pl[i].st.big || 0;
    return env.DB.prepare("INSERT INTO poly_stats (user_id, games, wins, rating, best, rent, updated, gno) VALUES (?, 1, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET games = games + 1, wins = wins + excluded.wins, rating = excluded.rating, best = MAX(best, excluded.best), rent = MAX(rent, excluded.rent), updated = excluded.updated, gno = excluded.gno")
      .bind(seats[i].u, win, Math.max(100, Math.round(R(i) + d)), nw, big, now, total + 1);   // a drained rating stays drained: the new rating starts from it
  });
  stmts.push(env.DB.prepare("INSERT INTO poly_meta (k, v) VALUES ('ranked', 1) ON CONFLICT(k) DO UPDATE SET v = v + 1"));
  // the game's result for rivalries: everyone at the table (bots too), and a head-to-head record for every pair of people
  const res = seats.map((x, i) => ({ u: x.u || null, n: x.n, tok: x.tok, b: x.b || 0, place: place(i) === 99 ? 0 : place(i), nw: s.pl[i].out ? 0 : POLY.worth(s, i), win: s.win === i && !x.left ? 1 : 0, left: x.left ? 1 : 0 }));
  stmts.push(env.DB.prepare("INSERT OR IGNORE INTO poly_hist (id, ended, rounds, len, players) VALUES (?, ?, ?, ?, ?)").bind(g.id, now, Math.min(s.round, s.set.rounds || s.round), s.set.len || "", JSON.stringify(res)));
  humans.forEach(i => stmts.push(env.DB.prepare("INSERT OR IGNORE INTO poly_hist_u (user_id, hist_id) VALUES (?, ?)").bind(seats[i].u, g.id)));
  humans.forEach((i, k) => humans.slice(k + 1).forEach(j => {
    if (seats[i].u === seats[j].u) return;
    const [x, y] = seats[i].u < seats[j].u ? [i, j] : [j, i], xa = place(x) < place(y) ? 1 : 0, ya = place(y) < place(x) ? 1 : 0;
    stmts.push(env.DB.prepare("INSERT INTO poly_h2h (a, b, games, aw, bw) VALUES (?, ?, 1, ?, ?) ON CONFLICT(a, b) DO UPDATE SET games = games + 1, aw = aw + excluded.aw, bw = bw + excluded.bw").bind(seats[x].u, seats[y].u, xa, ya));
  }));
  await env.DB.batch(stmts);
}
/* ---------- profiles, rivalries and comparing (used by /people/:id in index.js) ---------- */
export const polyCard = (env, uid) => myStats(env, uid);
export async function polyVs(env, me, them) {
  const [a, b] = me < them ? [me, them] : [them, me], r = await env.DB.prepare("SELECT games, aw, bw FROM poly_h2h WHERE a = ? AND b = ?").bind(a, b).first();
  if (!r) return { games: 0, me: 0, them: 0, myWins: 0, theirWins: 0, recent: [] };
  const rows = (await env.DB.prepare("SELECT h.id, h.ended, h.rounds, h.len, h.players FROM poly_hist h JOIN poly_hist_u x ON x.hist_id = h.id AND x.user_id = ? JOIN poly_hist_u y ON y.hist_id = h.id AND y.user_id = ? ORDER BY h.ended DESC LIMIT 300").bind(me, them).all()).results;
  let myWins = 0, theirWins = 0;
  const games = rows.map(h => ({ h, pl: J(h.players, []) }));
  games.forEach(({ pl }) => pl.forEach(x => { if (x.win && x.u === me) myWins++; if (x.win && x.u === them) theirWins++; }));
  const recent = games.slice(0, 8).map(({ h, pl }) => ({ ended: h.ended, rounds: h.rounds, len: h.len, pl: pl.map(x => ({ n: x.n, tok: x.tok, b: x.b, place: x.place, nw: x.nw, win: x.win, left: x.left, me: x.u === me, them: x.u === them })) }));
  return { games: r.games, me: me === a ? r.aw : r.bw, them: me === a ? r.bw : r.aw, myWins, theirWins, recent };
}
export async function polyRivals(env, uid) {   // the people you've played the most ranked games with
  const rs = (await env.DB.prepare("SELECT a, b, games, aw, bw FROM poly_h2h WHERE a = ? OR b = ? ORDER BY games DESC LIMIT 12").bind(uid, uid).all()).results;
  return rs.map(r => ({ id: r.a === uid ? r.b : r.a, games: r.games, me: r.a === uid ? r.aw : r.bw, them: r.a === uid ? r.bw : r.aw }));
}
export async function polyBoard(req, env, url, H) {
  const kind = ["wins", "rating", "rich", "rent", "ach", "lvl"].includes(url.searchParams.get("kind")) ? url.searchParams.get("kind") : "wins";
  const cache = caches.default, key = new Request(url.origin + "/poly/board?kind=" + kind);
  let payload = null;
  try { const hit = await cache.match(key); if (hit) payload = await hit.text(); } catch (e) {}
  if (!payload) {
    if (kind === "ach" || kind === "lvl") {   // from the progress table: most achievements (then XP), or the highest level
      const rows = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name AS d, f.xp, f.nach, f.eq, f.ach, f.owned FROM poly_prof f JOIN users u ON u.id = f.user_id WHERE ${ELIGIBLE} AND ${kind === "ach" ? "f.nach > 0" : "f.xp > 0"} ORDER BY ${kind === "ach" ? "f.nach DESC, f.xp DESC" : "f.xp DESC"} LIMIT 50`).all()).results;
      payload = JSON.stringify({ kind, total: PG.ACH.length, rows: rows.map(r => { const p = profObj(r), t = eqOf(p).title; return { id: r.id, name: r.name, d: r.d, avatar: H.avUrl(url.origin, r.id, r.avatar), nach: r.nach, xp: r.xp, level: PG.levelOf(r.xp).level, title: t !== "none" ? (PG.cosOf("title", t) || {}).n || "" : "" }; }) });
    }
    const order = { wins: "p.wins DESC, p.games ASC", rating: "p.rating DESC", rich: "p.best DESC", rent: "p.rent DESC" }[kind];
    const where = { wins: "p.wins > 0", rating: "p.games >= " + RATED_MIN, rich: "p.best > 0", rent: "p.rent > 0" }[kind];
    if (!payload) { let rows = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name AS d, p.games, p.wins, p.rating, p.best, p.rent, p.updated, p.gno FROM poly_stats p JOIN users u ON u.id = p.user_id WHERE ${ELIGIBLE} AND ${where} ORDER BY ${order} LIMIT ${kind === "rating" ? 200 : 50}`).all()).results;
    if (kind === "rating") {   // ratings after any drain from a long break, re-sorted
      const now = Date.now(), total = await rankedCount(env);
      rows = rows.map(r => { const d = drained(r, now, total); return { ...r, rating: d.rating, drain: d.drain }; }).sort((a, b) => b.rating - a.rating).slice(0, 50);
    }
    payload = JSON.stringify({ kind, need: RATED_MIN, rows: rows.map(({ updated, gno, ...r }) => ({ ...r, avatar: H.avUrl(url.origin, r.id, r.avatar) })) }); }
    try { await cache.put(key, new Response(payload, { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=60" } })); } catch (e) {}
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...H.cors(req, env) } });
}

/* ---------- the routes (all need a logged-in player) ---------- */
export async function polyRoute(req, env, ctx, url, path, m, user, H) {
  const { json, fail } = H, body = async () => { try { return await req.json(); } catch { return {}; } };
  const me = { u: user.id, n: user.name, av: H.avUrl(url.origin, user.id, user.avatar) };

  if (path === "/poly/home" && m === "GET") {
    const now = Date.now(), ver = Math.max(0, Math.min(9999, int(url.searchParams.get("v")) || 0));
    if (ver) { try { await env.DB.prepare("INSERT INTO poly_seen (user_id, at, v) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET at = excluded.at, v = MAX(v, excluded.v)").bind(user.id, now, ver).run(); } catch (e) {} }
    if (Math.random() < 0.1) {   // tidy up: idle lobbies and abandoned games
      await env.DB.batch([
        env.DB.prepare("UPDATE poly_games SET status = 'gone' WHERE status = 'lobby' AND updated < ?").bind(now - LOBBY_IDLE),
        env.DB.prepare("UPDATE poly_games SET status = 'done' WHERE status = 'live' AND updated < ?").bind(now - LIVE_IDLE),
        env.DB.prepare("DELETE FROM poly_invites WHERE created < ?").bind(now - INVITE_KEEP),
        env.DB.prepare("DELETE FROM poly_games WHERE status IN ('done', 'gone') AND updated < ?").bind(now - 14 * 864e5),
        env.DB.prepare("DELETE FROM poly_seats WHERE game_id NOT IN (SELECT id FROM poly_games)"),
      ]);
      const idle = (await env.DB.prepare("SELECT * FROM poly_games WHERE status = 'live' AND COALESCE(json_extract(meta, '$.hu'), updated) < ? LIMIT 10").bind(now - LIVE_END).all()).results || [];
      for (const g of idle) { try { await endIdle(env, g); } catch (e) { /* next time */ } }
    }
    const mine = await env.DB.prepare("SELECT g.* FROM poly_games g JOIN poly_seats p ON p.game_id = g.id WHERE p.user_id = ? AND g.status = 'live'").bind(user.id).all();
    for (const g of mine.results || []) if (idleOut(g, now)) { try { await endIdle(env, g); } catch (e) { /* next time */ } }   // (yours, right away)
    const gs = (await env.DB.prepare("SELECT g.* FROM poly_games g JOIN poly_seats p ON p.game_id = g.id WHERE p.user_id = ? AND (g.status IN ('lobby', 'live') OR (g.status = 'done' AND g.updated > ? AND json_extract(g.state, '$.idle') IS NULL)) ORDER BY g.updated DESC LIMIT 12").bind(user.id, now - DONE_KEEP).all()).results;
    const games = gs.map(g => {
      const seats = J(g.seats, []), s = J(g.state, null), you = seats.findIndex(x => x.u === user.id);
      return { id: g.id, code: g.code, status: g.status, host: g.host === user.id, updated: g.updated, seats: seats.map(x => ({ n: x.n, tok: x.tok, b: x.b || 0 })), you,
        turn: s && s.ph !== "over" ? POLY.needs(s).includes(you) : false, round: s ? s.round : 0, rounds: s ? s.set.rounds : 0, win: s && s.ph === "over" ? s.win : -1 };
    });
    const inv = (await env.DB.prepare("SELECT i.game_id, i.from_id, g.code, g.seats, u.name FROM poly_invites i JOIN poly_games g ON g.id = i.game_id LEFT JOIN users u ON u.id = i.from_id WHERE i.user_id = ? AND g.status = 'lobby' ORDER BY i.created DESC LIMIT 10").bind(user.id).all()).results;
    return json(req, env, { me: { id: user.id, name: user.name, avatar: me.av }, games, invites: inv.filter(r => !J(r.seats, []).some(x => x.u === user.id)).map(r => ({ id: r.game_id, code: r.code, from: r.name || "A friend", seats: J(r.seats, []).length })), stats: await myStats(env, user.id), prof: profOut(await profX(env, user.id, (await profRow(env, user.id)) || (await seedProf(env, user.id)))), freq: (await env.DB.prepare("SELECT COUNT(*) AS n FROM friendships WHERE b = ? AND status = 'pending'").bind(user.id).first()).n, admin: !!(H.isAdmin && H.isAdmin(user.id)) });
  }

  if (path === "/poly/friends" && m === "GET") {
    const rows = (await env.DB.prepare("SELECT u.id, u.name, u.avatar, u.discord_name FROM friendships f JOIN users u ON u.id = (CASE WHEN f.a = ? THEN f.b ELSE f.a END) WHERE f.status = 'accepted' AND (f.a = ? OR f.b = ?) AND u.banned = 0 ORDER BY lower(u.name) LIMIT 80").bind(user.id, user.id, user.id).all()).results;
    return json(req, env, { friends: rows.map(r => H.fInfo(url.origin, r)) });
  }

  if (path === "/poly/new" && m === "POST") {
    const b = await body();
    const act = (await env.DB.prepare("SELECT COUNT(*) AS n FROM poly_seats p JOIN poly_games g ON g.id = p.game_id WHERE p.user_id = ? AND g.status IN ('lobby', 'live')").bind(user.id).first()).n;
    if (act >= MAX_ACTIVE) return fail(req, env, 400, "You’re in " + MAX_ACTIVE + " games already. Finish or leave one first.");
    const k = "pn:" + user.id; if ((await H.rateGet(env, k))?.n >= 20) return fail(req, env, 429, "Slow down a little, then try again.");
    await H.rateHit(env, k, 3600e3);
    const set = cleanSettings(b.set, b.timer), seats = [{ u: user.id, b: 0, n: me.n, av: me.av, tok: 0, cos: await seatCos(env, user.id) }];
    seats[0].tok = freeToken([], int(b.tok));
    const bots = Array.isArray(b.bots) ? b.bots.slice(0, MAX_SEATS - 1) : [];
    bots.forEach(l => { const tok = freeToken(seats); seats.push({ u: null, b: [1, 2, 3].includes(int(l)) ? int(l) : 2, n: POLY.CALLERS[tok][0], tok }); });
    let code = newCode();
    for (let i = 0; i < 5 && await env.DB.prepare("SELECT 1 FROM poly_games WHERE code = ? AND status IN ('lobby', 'live')").bind(code).first(); i++) code = newCode();
    const now = Date.now();
    const r = await env.DB.prepare("INSERT INTO poly_games (code, host, status, seats, settings, rev, meta, created, updated) VALUES (?, ?, 'lobby', ?, ?, 1, ?, ?, ?)").bind(code, user.id, JSON.stringify(seats), JSON.stringify(set), JSON.stringify({ crev: 0, chat: [] }), now, now).run();
    const id = r.meta.last_row_id;
    await env.DB.prepare("INSERT INTO poly_seats (game_id, user_id, seat) VALUES (?, ?, 0)").bind(id, user.id).run();
    return json(req, env, { ok: true, game: gameOut(await loadGame(env, id), user.id) });
  }

  if (path === "/poly/rematch" && m === "POST") {
    const b = await body(), id = int(b.id), old = await loadGame(env, id);
    if (!old) return fail(req, env, 404, "That game is gone.");
    const oseats = J(old.seats, []); if (!oseats.some(x => x.u === user.id)) return fail(req, env, 403, "You weren’t in that game.");
    if (old.status !== "done") return fail(req, env, 409, "That game isn’t over yet.");
    const om = J(old.meta, {});
    if (om.rematch) {   // someone already set it up: join it
      const rg = await loadGame(env, om.rematch);
      if (rg && rg.status === "lobby") {
        const seats = J(rg.seats, []); if (seats.some(x => x.u === user.id)) return json(req, env, { ok: true, game: gameOut(rg, user.id) });
        if (seats.length >= MAX_SEATS) return fail(req, env, 409, "The rematch is full.");
        const mine = oseats.find(x => x.u === user.id);
        seats.push({ u: user.id, b: 0, n: me.n, av: me.av, tok: freeToken(seats, mine ? mine.tok : 0), cos: await seatCos(env, user.id) });
        const r = await env.DB.prepare("UPDATE poly_games SET seats = ?, rev = rev + 1, updated = ? WHERE id = ? AND rev = ? AND status = 'lobby'").bind(JSON.stringify(seats), Date.now(), rg.id, rg.rev).run();
        if (!(r.meta && r.meta.changes)) return fail(req, env, 409, "The lobby just changed. Try again.");
        await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO poly_seats (game_id, user_id, seat) VALUES (?, ?, ?)").bind(rg.id, user.id, seats.length - 1), env.DB.prepare("DELETE FROM poly_invites WHERE game_id = ? AND user_id = ?").bind(rg.id, user.id)]);
        return json(req, env, { ok: true, game: gameOut(await loadGame(env, rg.id), user.id) });
      }
      if (rg && rg.status === "live") return fail(req, env, 409, "The rematch already started.");
    }
    const act = (await env.DB.prepare("SELECT COUNT(*) AS n FROM poly_seats p JOIN poly_games g ON g.id = p.game_id WHERE p.user_id = ? AND g.status IN ('lobby', 'live')").bind(user.id).first()).n;
    if (act >= MAX_ACTIVE) return fail(req, env, 400, "You’re in " + MAX_ACTIVE + " games already. Finish or leave one first.");
    const set = cleanSettings(J(old.settings, {})), mine = oseats.find(x => x.u === user.id);
    const seats = [{ u: user.id, b: 0, n: me.n, av: me.av, tok: mine ? mine.tok : 0, cos: await seatCos(env, user.id) }];
    oseats.filter(x => !x.u && x.b).forEach(x => { const tok = freeToken(seats, x.tok); seats.push({ u: null, b: x.b, n: POLY.CALLERS[tok][0], tok }); });
    let code = newCode();
    for (let i = 0; i < 5 && await env.DB.prepare("SELECT 1 FROM poly_games WHERE code = ? AND status IN ('lobby', 'live')").bind(code).first(); i++) code = newCode();
    const now = Date.now();
    const r = await env.DB.prepare("INSERT INTO poly_games (code, host, status, seats, settings, rev, meta, created, updated) VALUES (?, ?, 'lobby', ?, ?, 1, ?, ?, ?)").bind(code, user.id, JSON.stringify(seats), JSON.stringify(set), JSON.stringify({ crev: 0, chat: [] }), now, now).run();
    const nid = r.meta.last_row_id;
    const others = [...new Set(oseats.filter(x => x.u && x.u !== user.id).map(x => x.u))];
    await env.DB.batch([env.DB.prepare("INSERT INTO poly_seats (game_id, user_id, seat) VALUES (?, ?, 0)").bind(nid, user.id)].concat(others.map(u => env.DB.prepare("INSERT OR REPLACE INTO poly_invites (game_id, user_id, from_id, created) VALUES (?, ?, ?, ?)").bind(nid, u, user.id, now))));
    for (let k = 0; k < 3; k++) {   // the finished game points at the rematch, so everyone's game-over screen can offer it
      const og = await loadGame(env, id), m2 = J(og.meta, {}); m2.rematch = nid;
      const u = await env.DB.prepare("UPDATE poly_games SET meta = ?, rev = rev + 1 WHERE id = ? AND rev = ?").bind(JSON.stringify(m2), id, og.rev).run();
      if (u.meta && u.meta.changes) break;
    }
    return json(req, env, { ok: true, game: gameOut(await loadGame(env, nid), user.id) });
  }

  if (path === "/poly/join" && m === "POST") {
    const b = await body(), code = String(b.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    const g = b.id ? await loadGame(env, int(b.id)) : await env.DB.prepare("SELECT * FROM poly_games WHERE code = ? AND status IN ('lobby', 'live') ORDER BY id DESC LIMIT 1").bind(code).first();
    if (!g || g.status === "gone") return fail(req, env, 404, "No game with that code. Check the letters, or ask for a new code.");
    const seats = J(g.seats, []);
    if (seats.some(x => x.u === user.id)) return json(req, env, { ok: true, game: gameOut(g, user.id) });
    if (b.id && !isPub(g) && !(await env.DB.prepare("SELECT 1 FROM poly_invites WHERE game_id = ? AND user_id = ?").bind(g.id, user.id).first())) return fail(req, env, 403, "That invite has expired. Ask for the game code instead.");
    if (g.status !== "lobby") return fail(req, env, 409, "That game already started.");
    if (seats.length >= MAX_SEATS) return fail(req, env, 409, "That game is full.");
    const act = (await env.DB.prepare("SELECT COUNT(*) AS n FROM poly_seats p JOIN poly_games g ON g.id = p.game_id WHERE p.user_id = ? AND g.status IN ('lobby', 'live')").bind(user.id).first()).n;
    if (act >= MAX_ACTIVE) return fail(req, env, 400, "You’re in " + MAX_ACTIVE + " games already. Finish or leave one first.");
    seats.push({ u: user.id, b: 0, n: me.n, av: me.av, tok: freeToken(seats, int(b.tok)), cos: await seatCos(env, user.id) });
    const r = await env.DB.prepare("UPDATE poly_games SET seats = ?, rev = rev + 1, updated = ? WHERE id = ? AND rev = ? AND status = 'lobby'").bind(JSON.stringify(seats), Date.now(), g.id, g.rev).run();
    if (!(r.meta && r.meta.changes)) return fail(req, env, 409, "The lobby just changed. Try again.");
    await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO poly_seats (game_id, user_id, seat) VALUES (?, ?, ?)").bind(g.id, user.id, seats.length - 1), env.DB.prepare("DELETE FROM poly_invites WHERE game_id = ? AND user_id = ?").bind(g.id, user.id)]);
    return json(req, env, { ok: true, game: gameOut(await loadGame(env, g.id), user.id) });
  }

  if (path === "/poly/invite" && m === "POST") {
    const b = await body(), id = int(b.id), fid = String(b.friend || "");
    const g = await loadGame(env, id); if (!g || g.status !== "lobby") return fail(req, env, 409, "You can only invite people to a game that hasn’t started.");
    if ((await mySeat(env, id, user.id)) < 0) return fail(req, env, 403, "You’re not in that game.");
    if (!/^\d{5,25}$/.test(fid) || !(await H.areFriends(env, user.id, fid))) return fail(req, env, 403, "You can only invite friends.");
    await env.DB.prepare("INSERT OR REPLACE INTO poly_invites (game_id, user_id, from_id, created) VALUES (?, ?, ?, ?)").bind(id, fid, user.id, Date.now()).run();
    return json(req, env, { ok: true });
  }
  if (path === "/poly/decline" && m === "POST") {
    const b = await body(); await env.DB.prepare("DELETE FROM poly_invites WHERE game_id = ? AND user_id = ?").bind(int(b.id), user.id).run();
    return json(req, env, { ok: true });
  }

  if (path === "/poly/lobby" && m === "POST") {
    const b = await body(), id = int(b.id), op = String(b.op || "");
    for (let attempt = 0; attempt < 3; attempt++) {
      const g = await loadGame(env, id); if (!g || g.status !== "lobby") return fail(req, env, 409, "That game isn’t in its lobby any more.", g ? { game: gameOut(g, user.id) } : {});
      const seats = J(g.seats, []), host = g.host === user.id, mine = seats.findIndex(x => x.u === user.id);
      if (mine < 0) return fail(req, env, 403, "You’re not in that game.");
      let set = J(g.settings, {}), status = "lobby", state = null, meta = J(g.meta, {}), removed = null;
      const hostOnly = () => (host ? null : "Only the host can do that.");
      let e = null;
      if (op === "bot") { e = hostOnly() || (seats.length >= MAX_SEATS ? "The game is full." : null); if (!e) { const tok = freeToken(seats); seats.push({ u: null, b: [1, 2, 3].includes(int(b.lvl)) ? int(b.lvl) : 2, n: POLY.CALLERS[tok][0], tok }); } }
      else if (op === "botlvl") { const i = int(b.seat); e = hostOnly() || (!seats[i] || !seats[i].b ? "That seat isn’t a bot." : null); if (!e) seats[i].b = [1, 2, 3].includes(int(b.lvl)) ? int(b.lvl) : 2; }
      else if (op === "unseat") { const i = int(b.seat); e = hostOnly() || (!seats[i] || i === mine ? "You can’t remove that seat." : null); if (!e) removed = seats.splice(i, 1)[0]; }
      else if (op === "tok") { const t = int(b.tok); e = !(t >= 0 && t < POLY.CALLERS.length) ? "Pick a caller." : seats.some((x, i) => i !== mine && x.tok === t) ? "Someone already has that caller." : null; if (!e) { seats[mine].tok = t; } }
      else if (op === "bottok") { const i = int(b.seat), t = int(b.tok); e = hostOnly() || (!seats[i] || !seats[i].b ? "That seat isn’t a bot." : !(t >= 0 && t < POLY.CALLERS.length) || seats.some((x, k) => k !== i && x.tok === t) ? "Someone already has that caller." : null); if (!e) { seats[i].tok = t; seats[i].n = POLY.CALLERS[t][0]; } }
      else if (op === "set") { e = hostOnly(); if (!e) { const was = set.pub; set = cleanSettings(b.set, b.timer); if (b.set && b.set.pub === undefined && was !== undefined) set.pub = was; } }   // a page from before Browse doesn't send the flag: keep it
      else if (op === "leave") { if (host) { status = "gone"; } else { removed = seats.splice(mine, 1)[0]; } }
      else if (op === "start") {
        e = hostOnly() || (seats.length < 2 ? "You need at least 2 players. Add a bot or wait for a friend." : null);
        if (!e) { status = "live"; state = POLY.init(seats.map(x => ({ n: x.n, tok: x.tok, bot: x.b || 0 })), set, rng); meta = { crev: meta.crev || 0, chat: meta.chat || [], afk: seats.map(() => 0), auto: seats.map(() => 0), set, hu: Date.now() }; schedule(state, meta, Date.now(), 4); }
      }
      else e = "Bad request.";
      if (e) return fail(req, env, 400, e, { game: gameOut(g, user.id) });
      const r = await env.DB.prepare("UPDATE poly_games SET seats = ?, settings = ?, status = ?, state = ?, meta = ?, rev = rev + 1, updated = ? WHERE id = ? AND rev = ? AND status = 'lobby'")
        .bind(JSON.stringify(seats), JSON.stringify(set), status, state ? JSON.stringify(state) : null, JSON.stringify(meta), Date.now(), id, g.rev).run();
      if (!(r.meta && r.meta.changes)) continue;   // the lobby changed under us: try again on the fresh copy
      const st = [];
      if (removed && removed.u) st.push(env.DB.prepare("DELETE FROM poly_seats WHERE game_id = ? AND user_id = ?").bind(id, removed.u));
      if (op === "unseat" || op === "leave") seats.forEach((x, i) => { if (x.u) st.push(env.DB.prepare("UPDATE poly_seats SET seat = ? WHERE game_id = ? AND user_id = ?").bind(i, id, x.u)); });
      if (status === "gone") st.push(env.DB.prepare("DELETE FROM poly_invites WHERE game_id = ?").bind(id));
      if (st.length) await env.DB.batch(st);
      if (op === "leave") return json(req, env, { ok: true, left: true });
      return json(req, env, { ok: true, game: gameOut(await loadGame(env, id), user.id) });
    }
    return fail(req, env, 409, "The lobby is busy. Try again.");
  }

  if (path === "/poly/wait" && m === "GET") {
    const id = int(url.searchParams.get("id")), rev = int(url.searchParams.get("rev")), crev = int(url.searchParams.get("crev"));
    const hold = Math.max(0, Math.min(WAIT_MAX, (int(url.searchParams.get("t")) || 0) * 1000)), until = Date.now() + hold;
    const seat = await mySeat(env, id, user.id);
    if (seat < 0) {
      const inv = await env.DB.prepare("SELECT 1 FROM poly_invites WHERE game_id = ? AND user_id = ?").bind(id, user.id).first(), pg = inv ? null : await env.DB.prepare("SELECT settings FROM poly_games WHERE id = ?").bind(id).first();
      if (!inv && !(pg && isPub(pg))) return fail(req, env, 403, "You’re not in that game.");
    }
    for (let k = 0; k < 16; k++) {
      const row = await env.DB.prepare("SELECT id, status, rev, meta, updated FROM poly_games WHERE id = ?").bind(id).first();
      if (!row) return fail(req, env, 404, "That game is gone.");
      const meta = J(row.meta, {}), now = Date.now();
      if (idleOut(row, now)) { const ng = await endIdle(env, await loadGame(env, id)); return json(req, env, { game: gameOut(ng, user.id) }); }
      if (row.status === "lobby" && seat >= 0 && now - row.updated > LOBBY_BUMP) { await env.DB.prepare("UPDATE poly_games SET updated = ? WHERE id = ? AND status = 'lobby'").bind(now, id).run(); row.updated = now; }
      if (row.status === "live" && ((meta.dl && now >= meta.dl) || (meta.bot && now >= meta.bot))) {
        const g = await loadGame(env, id), ng = await tick(env, g);
        if (ng) return json(req, env, { game: gameOut(ng, user.id) });
        await sleep(250); continue;
      }
      if (row.rev !== rev || (meta.crev || 0) !== crev) return json(req, env, { game: gameOut(await loadGame(env, id), user.id) });
      const left = until - Date.now(); if (left <= 0) return json(req, env, { same: 1, rev: row.rev, now: Date.now() });
      let nap = Math.min(WAIT_STEP, left);
      const due = [meta.dl, meta.bot].filter(x => x && x > now).map(x => x - now); if (due.length) nap = Math.max(50, Math.min(nap, Math.min(...due) + 30));
      await sleep(nap);
    }
    return json(req, env, { same: 1, rev, now: Date.now() });
  }

  if (path === "/poly/act" && m === "POST") {
    const b = await body(), id = int(b.id), a = b.a && typeof b.a === "object" ? b.a : null;
    if (!a || typeof a.a !== "string" || a.a === "leave") return fail(req, env, 400, "Bad action.");
    if (a.a === "offer") { const k = "po:" + user.id; if ((await H.rateGet(env, k))?.n >= 30) return fail(req, env, 429, "That’s a lot of offers. Wait a few minutes."); await H.rateHit(env, k, 600e3); }
    for (let attempt = 0; attempt < 4; attempt++) {
      const g = await loadGame(env, id); if (!g) return fail(req, env, 404, "That game is gone.");
      const seats = J(g.seats, []), seat = seats.findIndex(x => x.u === user.id);
      if (seat < 0) return fail(req, env, 403, "You’re not in that game.");
      if (g.status !== "live") return fail(req, env, 409, g.status === "done" ? "That game is over." : "That game hasn’t started.", { game: gameOut(g, user.id) });
      if (seats[seat].left) return fail(req, env, 409, "You left this game, so a bot is playing your seat.", { game: gameOut(g, user.id) });
      const s = J(g.state, null), meta = J(g.meta, {}), n0 = s.evn;
      const r = POLY.act(s, seat, a, rng);
      if (r.error) return fail(req, env, 400, r.error, { game: gameOut(g, user.id) });
      meta.afk = meta.afk || seats.map(() => 0); meta.auto = meta.auto || seats.map(() => 0); meta.set = meta.set || J(g.settings, {});
      const wasAuto = meta.auto[seat]; meta.afk[seat] = 0; meta.auto[seat] = 0; if (wasAuto) { pushChat(meta, seat, -2); if (meta.open && meta.open.away && meta.open.seat === seat) meta.open = null; }
      meta.hu = Date.now();   // someone's playing (see LIVE_END)
      schedule(r.state, meta, Date.now(), r.state.evn - n0);
      const ng = await save(env, g, r.state, meta, seats);
      if (ng) return json(req, env, { ok: true, game: gameOut(ng, user.id) });
    }
    return fail(req, env, 409, "The game is busy. Try again.");
  }

  if (path === "/poly/leave" && m === "POST") {   // a live game: a bot takes your seat and you leave (counts as a loss); a finished game: just hide it
    const b = await body(), id = int(b.id);
    for (let attempt = 0; attempt < 4; attempt++) {
      const g = await loadGame(env, id); if (!g) return json(req, env, { ok: true });
      const seats = J(g.seats, []), seat = seats.findIndex(x => x.u === user.id);
      if (seat < 0) return json(req, env, { ok: true });
      if (g.status !== "live") { await env.DB.prepare("DELETE FROM poly_seats WHERE game_id = ? AND user_id = ?").bind(id, user.id).run(); return json(req, env, { ok: true }); }
      const s = J(g.state, null), meta = J(g.meta, {}), n0 = s.evn;
      let ns = s;
      if (!s.pl[seat].out && !s.pl[seat].bot) { const r = POLY.act(s, seat, { a: "leave" }, rng); if (r.state) ns = r.state; }
      seats[seat].left = 1;
      meta.set = meta.set || J(g.settings, {}); meta.auto = meta.auto || seats.map(() => 0); meta.afk = meta.afk || seats.map(() => 0);
      if (isPub(g) && !ns.pl[seat].out && ns.ph !== "over") { meta.open = { seat, until: Date.now() + OPEN_MS, n: seats[seat].n, tok: seats[seat].tok }; meta.crev = (meta.crev || 0) + 1; }
      schedule(ns, meta, Date.now(), ns.evn - n0);
      if (seats.every(x => !x.u || x.left)) ns = POLY.abandon(POLY.clone(ns), "left");   // everybody left: the game just ends, no stats
      const ng = await save(env, g, ns, meta, seats);
      if (ng) { await env.DB.prepare("DELETE FROM poly_seats WHERE game_id = ? AND user_id = ?").bind(id, user.id).run(); return json(req, env, { ok: true }); }
    }
    return fail(req, env, 409, "The game is busy. Try again.");
  }

  /* ---------- 🔎 Browse: public lobbies to join, and live games to watch ---------- */
  if (path === "/poly/browse" && m === "GET") {
    const now = Date.now();
    const rows = (await env.DB.prepare("SELECT g.id, g.code, g.status, g.seats, g.settings, g.updated, json_extract(g.state, '$.round') AS round, json_extract(g.state, '$.set.rounds') AS rounds, json_extract(g.meta, '$.open') AS open, json_extract(g.meta, '$.auto') AS auto, json_extract(g.meta, '$.grace') AS grace, u.name AS host FROM poly_games g LEFT JOIN users u ON u.id = g.host WHERE ((g.status = 'lobby' AND g.updated > ?) OR (g.status = 'live' AND g.updated > ?)) AND json_extract(g.settings, '$.pub') = 1 ORDER BY g.updated DESC LIMIT 40")
      .bind(now - LOBBY_IDLE, now - LIVE_SHOW).all()).results;
    const out = rows.map(r => {
      const seats = J(r.seats, []), set = J(r.settings, {}), op = J(r.open, null), mt = { auto: J(r.auto, []), grace: J(r.grace, {}) };
      return { id: r.id, code: r.code, status: r.status, host: r.host || "?", updated: r.updated, set: { len: set.len, cash: set.cash, timer: set.timer, deal: set.deal }, round: r.round || 0, rounds: r.rounds || 0,
        seats: seats.map((x, i) => ({ n: x.n, tok: x.tok, b: x.b || 0, left: !!x.left, me: x.u === user.id, away: isAway(mt, i, x) })), you: seats.some(x => x.u === user.id && !x.left), open: op && op.until > now && (op.at || 0) <= now && !(op.away && !(mt.auto && mt.auto[op.seat])) ? op : null };
    });
    return json(req, env, { lobbies: out.filter(x => x.status === "lobby" && x.seats.length < MAX_SEATS).slice(0, 15), live: out.filter(x => x.status === "live").slice(0, 15), now });
  }

  /* ---------- take a seat: watching a public game, you can take over any seat a bot is playing (a seat someone just left is offered to everyone watching) ---------- */
  if (path === "/poly/take" && m === "POST") {
    const b = await body(), id = int(b.id), want = int(b.seat);
    for (let attempt = 0; attempt < 3; attempt++) {
      const g = await loadGame(env, id); if (!g || g.status !== "live") return fail(req, env, 409, "That game isn’t going any more.");
      const seats = J(g.seats, []), meta = J(g.meta, {});
      if (seats.some(x => x.u === user.id && !x.left)) return fail(req, env, 409, "You’re already in this game.");
      if (!isPub(g)) return fail(req, env, 403, "You can only take seats in public games.");
      const act = (await env.DB.prepare("SELECT COUNT(*) AS n FROM poly_seats p JOIN poly_games g ON g.id = p.game_id WHERE p.user_id = ? AND g.status IN ('lobby', 'live')").bind(user.id).first()).n;
      if (act >= MAX_ACTIVE) return fail(req, env, 400, "You’re in " + MAX_ACTIVE + " games already. Finish or leave one first.");
      const s = POLY.clone(J(g.state, null)), x = seats[want];
      if (!x || !s || !s.pl[want] || s.pl[want].out || s.ph === "over") return fail(req, env, 409, "That seat isn’t in the game any more.");
      const away = isAway(meta, want, x);   // they stopped playing and their grace period is over
      if (!away && (!s.pl[want].bot || (x.u && !x.left))) return fail(req, env, 409, "Too late: a person is playing that seat now.");   // bots only: a player on autopilot keeps their seat during the grace period
      meta.gone = (meta.gone || []).concat(x.u ? [{ u: x.u, n: x.n, seat: want }] : []);
      seats.forEach((y, k) => { if (k !== want && y.u === user.id && y.left) { meta.gone.push({ u: y.u, n: y.n, seat: k }); seats[k] = { ...y, u: null }; } });   // back after leaving: the old seat stays a bot (and still counts as your loss)
      seats[want] = { u: user.id, b: 0, n: me.n, av: me.av, tok: x.tok, joined: 1, was: x.n, from: s.round, cos: await seatCos(env, user.id) };
      s.pl[want].bot = 0; delete s.pl[want].left; s.pl[want].n = String(me.n).slice(0, 24);
      if (meta.open && meta.open.seat === want) meta.open = null;
      meta.auto = meta.auto || seats.map(() => 0); meta.afk = meta.afk || seats.map(() => 0); meta.auto[want] = 0; meta.afk[want] = 0;
      if (meta.grace) delete meta.grace[want];
      meta.hu = Date.now();   // someone's playing
      pushChat(meta, want, -3);
      schedule(s, meta, Date.now(), 0);
      const ng = await save(env, g, s, meta, seats);
      if (!ng) continue;   // someone else got there first, or the game moved: look again
      await env.DB.batch([   // whoever stopped playing is out of the game now (it counts as their loss: meta.gone)
        ...(away ? [env.DB.prepare("DELETE FROM poly_seats WHERE game_id = ? AND user_id = ?").bind(id, x.u)] : []),
        env.DB.prepare("INSERT OR REPLACE INTO poly_seats (game_id, user_id, seat) VALUES (?, ?, ?)").bind(id, user.id, want)]);
      return json(req, env, { ok: true, game: gameOut(ng, user.id) });
    }
    return fail(req, env, 409, "Someone else took it first.");
  }

  if (path === "/poly/back" && m === "POST") {
    const b = await body(), id = int(b.id);
    for (let attempt = 0; attempt < 3; attempt++) {
      const g = await loadGame(env, id); if (!g) return fail(req, env, 404, "That game is gone.");
      const seats = J(g.seats, []), seat = seats.findIndex(x => x.u === user.id && !x.left);
      if (seat < 0) return fail(req, env, 403, "You’re not in that game any more. Someone took over your seat while you were away.");
      const meta = J(g.meta, {}), s = J(g.state, null);
      if (g.status !== "live" || !meta.auto || !meta.auto[seat]) return json(req, env, { ok: true, game: gameOut(g, user.id) });   // already back
      meta.auto[seat] = 0; meta.afk[seat] = 0; meta.hu = Date.now(); if (meta.open && meta.open.away && meta.open.seat === seat) meta.open = null;
      pushChat(meta, seat, -2);
      schedule(s, meta, Date.now(), 0);   // if it's your turn, your timer starts again
      const ng = await save(env, g, s, meta, seats);
      if (ng) return json(req, env, { ok: true, game: gameOut(ng, user.id) });
    }
    return fail(req, env, 409, "The game is busy. Try again.");
  }

  if (path === "/poly/chat" && m === "POST") {
    const b = await body(), id = int(b.id), e = int(b.e);
    if (!(e >= 0 && e < POLY.EMOTES.length)) return fail(req, env, 400, "Pick a line.");
    const k = "pc:" + user.id; if ((await H.rateGet(env, k))?.n >= 12) return fail(req, env, 429, "That’s a lot of chatting. Give it a few seconds.");
    await H.rateHit(env, k, 20000);
    for (let attempt = 0; attempt < 3; attempt++) {
      const g = await loadGame(env, id); if (!g || g.status === "gone") return fail(req, env, 404, "That game is gone.");
      const seat = J(g.seats, []).findIndex(x => x.u === user.id); if (seat < 0) return fail(req, env, 403, "You’re not in that game.");
      const meta = J(g.meta, {}); pushChat(meta, seat, e); if (g.status === "live") meta.hu = Date.now();
      const r = await env.DB.prepare("UPDATE poly_games SET meta = ? WHERE id = ? AND rev = ?").bind(JSON.stringify(meta), id, g.rev).run();
      if (r.meta && r.meta.changes) return json(req, env, { ok: true, game: gameOut({ ...g, meta: JSON.stringify(meta) }, user.id) });
    }
    return fail(req, env, 409, "Try again.");
  }

  if (path === "/poly/game" && m === "GET") {   // one game, right now (no waiting)
    const id = int(url.searchParams.get("id")); let g = await loadGame(env, id); if (!g) return fail(req, env, 404, "That game is gone.");
    if (idleOut(g, Date.now())) g = await endIdle(env, g);
    const seat = await mySeat(env, id, user.id);
    if (seat < 0 && !isPub(g) && !(g.status === "lobby" && await env.DB.prepare("SELECT 1 FROM poly_invites WHERE game_id = ? AND user_id = ?").bind(id, user.id).first())) return fail(req, env, 403, "You’re not in that game.");
    return json(req, env, { game: gameOut(g, user.id) });
  }

  /* ---------- 🎖️ progress: rewards, solo games, the shop ---------- */
  if (path === "/poly/reward" && m === "GET") {   // what you got from an online game (the game-over screen asks right after it ends)
    const r = await env.DB.prepare("SELECT data FROM poly_rewards WHERE game_id = ? AND user_id = ?").bind(int(url.searchParams.get("id")), user.id).first();
    return json(req, env, r ? { reward: J(r.data, null), prof: profOut(await profX(env, user.id)) } : { none: 1 });
  }
  if (path === "/poly/solo/start" && m === "POST") {   // a solo game vs bots begins: remember it, so it can earn XP once when it ends
    const b = await body(), k = "ps:" + user.id;
    if ((await H.rateGet(env, k))?.n >= 40) return fail(req, env, 429, "That’s a lot of new games. Try again in a while.");
    await H.rateHit(env, k, 3600e3);
    if (Math.random() < 0.05) await env.DB.prepare("DELETE FROM poly_solo WHERE started < ?").bind(Date.now() - 7 * 864e5).run();
    const rounds = [0, 20, 40, 80].includes(int(b.rounds)) ? int(b.rounds) : 40, bots = Math.max(1, Math.min(5, int(b.bots) || 1));
    const r = await env.DB.prepare("INSERT INTO poly_solo (user_id, started, rounds, bots) VALUES (?, ?, ?, ?)").bind(user.id, Date.now(), rounds, bots).run();
    return json(req, env, { sid: r.meta.last_row_id });
  }
  if (path === "/poly/solo/end" && m === "POST") {   // a solo game ended: the page sends its summary. Checked for sense, at most SOLO_DAY a day, 60% of online XP.
    const b = await body(), sid = int(b.sid), now = Date.now();
    const row = await env.DB.prepare("SELECT * FROM poly_solo WHERE id = ? AND user_id = ?").bind(sid, user.id).first();
    if (!row) return fail(req, env, 404, "That game wasn’t started while you were logged in.");
    const ok = await env.DB.prepare("UPDATE poly_solo SET done = 1 WHERE id = ? AND done = 0").bind(sid).run();
    if (!(ok.meta && ok.meta.changes)) return fail(req, env, 409, "That game already counted.");
    const p = await profX(env, user.id), day = new Date(now).toISOString().slice(0, 10), n = p.solo_day === day ? p.solo_n : 0;
    if (n >= SOLO_DAY) return json(req, env, { capped: true, prof: profOut(p) });
    const x = b.sum && typeof b.sum === "object" ? b.sum : {}, num = (k, max) => Math.max(0, Math.min(max, Math.floor(Number(x[k]) || 0))), bit = k => (x[k] ? 1 : 0);
    const players = row.bots + 1, maxR = row.rounds || 150;
    const sum = { rounds: num("rounds", maxR), len: ["quick", "std", "long", "classic"].includes(x.len) ? x.len : "", place: Math.max(1, Math.min(players, num("place", 6) || players)), worth: num("worth", 100000), props: num("props", 28),
      sets: num("sets", 8), crown: num("crown", 22), ups: num("ups", 110), big: num("big", 20000), rent: num("rent", 1e6), tim: num("tim", 20), bagel: num("bagel", 40), trades: num("trades", 40), auc: num("auc", 28), jail: num("jail", 40),
      dbl: num("dbl", 80), owed: bit("owed"), ko: num("ko", players - 1), laps: num("laps", 60), out: bit("out"), players, humans: 0, gaveUp: bit("gaveUp"),
      minis: num("minis", 40), bets: num("bets", 60), betbig: num("betbig", 100000), rpsw: num("rpsw", 60), items: num("items", 120), tri: num("tri", 40), runin: num("runin", 120), iron: num("iron", 60),
      chaos: bit("chaos"), mini: bit("mini"), ot: bit("ot") };
    sum.win = bit("win") && sum.place === 1 && !sum.out ? 1 : 0; if (sum.win) sum.place = 1;
    if (sum.len === "classic" && row.rounds) sum.len = "";   // a Classic game has no round limit
    if (now - row.started < sum.rounds * 2000) sum.gaveUp = 1;   // finished faster than the bots could play it (skipped to the end): only a little XP
    const reward = await grant(env, user.id, sum, false, -sid);
    await env.DB.prepare("UPDATE poly_prof SET solo_day = ?, solo_n = ? WHERE user_id = ?").bind(day, n + 1, user.id).run();
    return json(req, env, { reward, prof: profOut(await profX(env, user.id)) });
  }
  if (path === "/poly/shop" && m === "POST") {   // buy a cosmetic with coins, or wear one you have
    const b = await body(), slot = String(b.slot || ""), id = String(b.id || ""), c = PG.cosOf(slot, id);
    if (!c) return fail(req, env, 400, "Pick something from the shop.");
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await profRow(env, user.id), p = await profX(env, user.id, r);
      if (b.op === "buy") {
        if (!c.price) return fail(req, env, 400, c.lvl ? "That one unlocks at level " + c.lvl + "." : c.ach ? "That one comes from an achievement." : c.x ? "That one comes from a stamp in another BAC game." : "That one is free.");
        if (p.owned.includes(slot + ":" + id)) return json(req, env, { ok: true, prof: profOut(p) });
        if (p.coins < c.price) return fail(req, env, 400, "You need " + (c.price - p.coins) + " more coins.");
        const owned = p.owned.concat(slot + ":" + id), eq = { ...p.eq, [slot]: id };
        const u = await env.DB.prepare("UPDATE poly_prof SET coins = coins - ?, owned = ?, eq = ?, updated = ? WHERE user_id = ? AND coins >= ? AND owned = ?").bind(c.price, JSON.stringify(owned), JSON.stringify(eq), Date.now(), user.id, c.price, r.owned).run();
        if (u.meta && u.meta.changes) { const np = { ...p, coins: p.coins - c.price, owned, eq }; await seatsWear(env, user.id, eqOf(np)); return json(req, env, { ok: true, prof: profOut(np) }); }
        continue;   // something changed at the same moment: try again
      }
      if (b.op === "equip") {
        if (!PG.cosUnlocked(p, slot, id)) return fail(req, env, 400, "You haven’t unlocked that yet.");
        const eq = { ...p.eq, [slot]: id };
        await env.DB.prepare("INSERT INTO poly_prof (user_id, eq, updated) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET eq = excluded.eq, updated = excluded.updated").bind(user.id, JSON.stringify(eq), Date.now()).run();
        await seatsWear(env, user.id, eqOf({ ...p, eq }));
        return json(req, env, { ok: true, prof: profOut({ ...p, eq }) });
      }
      return fail(req, env, 400, "Bad request.");
    }
    return fail(req, env, 409, "Try again.");
  }

  if (path === "/poly/stats" && m === "GET") {
    return json(req, env, { stats: await myStats(env, user.id) });
  }
  return null;
}
