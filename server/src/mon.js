/* ==========================================================================
   mon.js  |  BACemon on the server: cloud saves (three save files), the leaderboards, and online battles
   --------------------------------------------------------------------------
   BACemon is played on the player's device and saved there (localStorage, up to three save files). When the player
   is logged in, each save file is also kept here (POST /mon/save), so it can be picked up on another device.
   The leaderboards read each player's best numbers across their save files.
   Online battles are decided here: both players send what they want to do, and this Worker plays the turn with
   mon/battle.js (server/src/mon/battle.js and server/src/mon/data.js MUST stay identical copies of mon/battle.js and mon/data.js).
   Teams come from the players' cloud saves, and every BACemon above level 50 battles at level 50.
   Nothing here touches the other games; only the account and the friends list are shared.
   ========================================================================== */
import D from "./mon/data.js";
import B from "./mon/battle.js";
import { stampMonStats } from "./stamps.js";   // big moments go in BAC News

const MAX_SAVE = 400000;          // characters in one save (a full game with every box full is well under this)
const SLOTS = 3;                  // save files per player
const MIN_CHAMP_MS = 3600e3;      // nobody becomes Champion in under an hour of play
const SAVE_EVERY_MS = 15e3;       // one cloud save per player (per save file) every 15 seconds at most
const TURN_MS = 90e3;             // time to pick a move in an online battle (then the game picks one for you)
const MAX_IDLE = 3;               // turns in a row picked for you before you forfeit
const OPEN_MS = 20 * 60e3;        // an open battle or an invite waits this long for someone to join
const MAX_WAITING = 3;            // battles a player can have waiting for an opponent
const SPECIES = Object.keys(D.SPECIES).length;

export const MON_SCHEMA = [
  // each save file of each player (data = the save as JSON text; the numbers are read from it for the leaderboards)
  "CREATE TABLE IF NOT EXISTS mon_slots (user_id TEXT NOT NULL, slot INTEGER NOT NULL, data TEXT NOT NULL, ms INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT 0, v INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL, tname TEXT NOT NULL DEFAULT '', dex INTEGER NOT NULL DEFAULT 0, badges INTEGER NOT NULL DEFAULT 0, champ_ms INTEGER, ranked INTEGER NOT NULL DEFAULT 0, golden INTEGER NOT NULL DEFAULT 0, hof INTEGER NOT NULL DEFAULT 0, pct INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, slot))",
  // each player's best-ever numbers (what the leaderboards read): they only ever go up, even when a save file is deleted
  "CREATE TABLE IF NOT EXISTS mon_stats (user_id TEXT PRIMARY KEY, dex INTEGER NOT NULL DEFAULT 0, dex_at INTEGER NOT NULL DEFAULT 0, badges INTEGER NOT NULL DEFAULT 0, champ_ms INTEGER, ranked INTEGER NOT NULL DEFAULT 0, golden INTEGER NOT NULL DEFAULT 0, hof INTEGER NOT NULL DEFAULT 0, play_ms INTEGER NOT NULL DEFAULT 0, tname TEXT NOT NULL DEFAULT '', updated INTEGER NOT NULL DEFAULT 0, pct INTEGER NOT NULL DEFAULT 0, pct_at INTEGER NOT NULL DEFAULT 0, rank_at INTEGER NOT NULL DEFAULT 0, gold_at INTEGER NOT NULL DEFAULT 0)",
  // when each player last opened BACemon while logged in, and which version (for the admin's player list)
  "CREATE TABLE IF NOT EXISTS mon_seen (user_id TEXT PRIMARY KEY, at INTEGER NOT NULL, v INTEGER NOT NULL DEFAULT 0)",
  // online battles: status open (anyone can join) | invite (one friend can join) | live | done
  "CREATE TABLE IF NOT EXISTS mon_battles (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT, status TEXT NOT NULL, created INTEGER NOT NULL, rev INTEGER NOT NULL DEFAULT 0, state TEXT, pa TEXT, pb TEXT, deadline INTEGER NOT NULL DEFAULT 0, idle_a INTEGER NOT NULL DEFAULT 0, idle_b INTEGER NOT NULL DEFAULT 0, result TEXT, log TEXT, info TEXT)",
  "CREATE INDEX IF NOT EXISTS idx_mon_battles_a ON mon_battles (a, status)",
  "CREATE INDEX IF NOT EXISTS idx_mon_battles_b ON mon_battles (b, status)",
  "CREATE INDEX IF NOT EXISTS idx_mon_battles_s ON mon_battles (status, created)",
  // Nuzlocke and Soul Link runs (one row per run: user + the save file's created time), kept up to date from the saves while the run goes.
  // mode solo | soul. pct = the run's own Trainer Card % (DATA.runCard), only ever goes up. rp = how hard the rules were (runOf).
  // b8 / champ_ms: all 8 badges / the Champion reached while the run was going (champ_ms = the play time then, for the Fastest boards),
  // with how many had been lost by then. won = 100% (a Soul Link: both of you). status live | won | over.
  "CREATE TABLE IF NOT EXISTS mon_nuz (user_id TEXT NOT NULL, created INTEGER NOT NULL, mode TEXT NOT NULL DEFAULT 'solo', rules TEXT NOT NULL DEFAULT '', rp INTEGER NOT NULL DEFAULT 0, hard INTEGER NOT NULL DEFAULT 0, deaths INTEGER NOT NULL DEFAULT 0, pct INTEGER NOT NULL DEFAULT 0, pct_at INTEGER NOT NULL DEFAULT 0, b8 INTEGER NOT NULL DEFAULT 0, b8_deaths INTEGER, champ_ms INTEGER, champ_deaths INTEGER, won INTEGER NOT NULL DEFAULT 0, won_ms INTEGER, status TEXT NOT NULL DEFAULT 'live', partner TEXT, updated INTEGER NOT NULL, PRIMARY KEY (user_id, created))",
  "CREATE INDEX IF NOT EXISTS idx_mon_nuz_mode ON mon_nuz (mode, pct)",
  // Soul Link: two friends' Nuzlocke runs, linked (mon/soullink.js). status invite | live | over | won | cancelled.
  // state: { a: side, b: side, dead: [area...], rel: [areas let go from a PC], team: [pairs on both teams] }, side = { areas: {area: species, "-" missed or "=" no catch},
  //   names: {area: nickname}, meet: {sp, area, at}, starter, badges, champ, oc, steps, got, full, deaths, card, bl, look, grave: [the fallen, short], won, over }
  "CREATE TABLE IF NOT EXISTS mon_links (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, status TEXT NOT NULL, goal TEXT NOT NULL, rules TEXT NOT NULL, a_save INTEGER, b_save INTEGER, state TEXT NOT NULL DEFAULT '{}', rev INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS idx_mon_links_a ON mon_links (a, status)",
  "CREATE INDEX IF NOT EXISTS idx_mon_links_b ON mon_links (b, status)",
  // online battle records and ratings
  "CREATE TABLE IF NOT EXISTS mon_pvp (user_id TEXT PRIMARY KEY, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, draws INTEGER NOT NULL DEFAULT 0, rating INTEGER NOT NULL DEFAULT 1000, updated INTEGER NOT NULL DEFAULT 0)",
];
const int = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : NaN; };
const J = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
const ELIGIBLE = "u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL)";   // the same people every leaderboard shows
const statsRow = (env, uid) => env.DB.prepare("SELECT * FROM mon_stats WHERE user_id = ?").bind(uid).first();
const pvpRow = (env, uid) => env.DB.prepare("SELECT * FROM mon_pvp WHERE user_id = ?").bind(uid).first();
const pvpOut = r => ({ wins: r ? r.wins : 0, losses: r ? r.losses : 0, draws: r ? r.draws : 0, rating: r ? r.rating : 1000 });
function statsOut(r) {
  return r ? { dex: r.dex, badges: r.badges, champ: r.champ_ms || 0, ranked: r.ranked, golden: r.golden, hof: r.hof, play: r.play_ms, pct: r.pct || 0, total: SPECIES } : { dex: 0, badges: 0, champ: 0, ranked: 0, golden: 0, hof: 0, play: 0, pct: 0, total: SPECIES };
}

// read the numbers out of a save, and only keep the ones that make sense
function statsOf(G) {
  const obj = o => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
  const caught = obj(G.dex && G.dex.caught), gold = obj(G.dex && G.dex.gold), flags = obj(G.flags);
  const play = Math.max(0, int(G.ms) || 0);
  const dex = Object.keys(caught).filter(k => D.SPECIES[k]).length;
  const badges = Math.min(8, Array.isArray(G.badges) ? new Set(G.badges.filter(b => Number.isInteger(b) && b >= 0 && b < 8)).size : 0);
  const champMs = int(G.champMs);
  const champ = flags.champion && badges === 8 && champMs >= MIN_CHAMP_MS && champMs <= play + 60e3 ? champMs : null;
  const ranked = Math.min(999, Math.max(0, int(G.ranked && G.ranked.best) || 0));
  const golden = Object.keys(gold).filter(k => D.SPECIES[k]).length;
  const hof = Math.min(9999, Array.isArray(G.fame) ? G.fame.length : 0);
  const tname = String(G.name || "").replace(/[^\w .'-]/g, "").slice(0, 12);
  let pct = 0; try { pct = Math.max(0, Math.min(100, D.completion(G).pct | 0)); } catch (e) {}
  if (pct >= 100 && !champ) pct = 99;   // 100% needs a real Champion run behind it
  return { dex, badges, champ, ranked: champ ? ranked : 0, golden, hof, play, tname, pct };
}
// a Nuzlocke or Soul Link run (G.nuz, mon/nuzlocke.js), checked against the rest of the save; null if there isn't one (or nothing to show yet)
function runOf(G, st) {
  const obj = o => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
  const n = G && G.nuz; if (!n || typeof n !== "object" || !n.rules || typeof n.rules !== "object") return null;
  const r = n.rules, on = k => (r[k] ? 1 : 0), clamp = v => Math.min(999, Math.max(0, int(v) || 0));
  const rules = { nick: on("nick"), caps: on("caps"), noitems: on("noitems") };
  // how hard the rules were (ties on the leaderboards): level caps +5, no items in battle +5
  const rp = rules.caps * 5 + rules.noitems * 5;
  let card; try { card = D.runCard(G); } catch (e) { return null; }
  if (!card.got) return null;   // not even a badge yet
  const marks = obj(n.marks), m8 = obj(marks.b8), mc = obj(marks.champ), over = obj(n.over), won = obj(n.won);
  const ended = int(over.at) || Infinity, inRun = m => int(m.at) > 0 && int(m.at) <= ended && int(m.ms) >= 0 && int(m.ms) <= st.play + 60e3;   // reached while the run was going
  const b8 = st.badges >= 8 && card.rows[0][1] >= 8 && inRun(m8) && int(m8.ms) >= 20 * 60e3 ? 1 : 0;
  const champ = st.champ && card.champ && inRun(mc) ? st.champ : null;   // a real Champion (statsOf): the play time then
  const isWon = !!(n.won && card.full && int(won.ms) > 0 && int(won.ms) <= st.play + 60e3 && champ);
  const soul = n.mode === "soul" && n.link && typeof n.link === "object";
  return { mode: soul ? "soul" : "solo", rules, rp, hard: rules.caps && rules.noitems ? 1 : 0, deaths: clamp(n.deaths), pct: isWon ? 100 : Math.min(99, Math.floor(card.got * 100 / card.need)), got: card.got, need: card.need, full: card.full,
    b8, b8d: b8 ? clamp(m8.deaths) : null, champ, champd: champ ? clamp(mc.deaths) : null, won: isWon ? 1 : 0, wonMs: isWon ? int(won.ms) : null,
    status: isWon ? "won" : n.over ? "over" : "live", partner: soul && typeof n.link.with === "string" ? n.link.with.slice(0, 40) : null };
}
// a Soul Link's % is the two of you averaged (DATA.soulPct): your card from your save, your partner's from what their game told the link
async function soulShare(env, uid, G, run) {
  const L = await env.DB.prepare("SELECT * FROM mon_links WHERE id = ?").bind(int(G.nuz.link.id) || 0).first(), me = L ? sideOf(L, uid) : null;
  const t = me ? linkState(L)[me === "a" ? "b" : "a"] : { got: 0, full: 0 };
  run.pct = run.won ? 100 : Math.min(99, D.soulPct({ got: run.got, need: run.need, full: run.full }, { got: t.got | 0, full: !!t.full }));
}
async function saveRun(env, uid, created, run, now) {
  await env.DB.prepare(`INSERT INTO mon_nuz (user_id, created, mode, rules, rp, hard, deaths, pct, pct_at, b8, b8_deaths, champ_ms, champ_deaths, won, won_ms, status, partner, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, created) DO UPDATE SET mode = excluded.mode, partner = excluded.partner, deaths = excluded.deaths,
      pct_at = CASE WHEN excluded.pct > mon_nuz.pct THEN excluded.pct_at ELSE mon_nuz.pct_at END, pct = MAX(mon_nuz.pct, excluded.pct),
      b8 = MAX(mon_nuz.b8, excluded.b8), b8_deaths = COALESCE(mon_nuz.b8_deaths, excluded.b8_deaths), champ_ms = COALESCE(mon_nuz.champ_ms, excluded.champ_ms), champ_deaths = COALESCE(mon_nuz.champ_deaths, excluded.champ_deaths),
      won = MAX(mon_nuz.won, excluded.won), won_ms = COALESCE(mon_nuz.won_ms, excluded.won_ms), status = CASE WHEN mon_nuz.status = 'live' THEN excluded.status ELSE mon_nuz.status END, updated = excluded.updated`)
    .bind(uid, created, run.mode, JSON.stringify(run.rules), run.rp, run.hard, run.deaths, run.pct, now, run.b8, run.b8d, run.champ, run.champd, run.won, run.wonMs, run.status, run.partner, now).run();
}

// the leaderboard row: a player's best-ever numbers. Saving can only raise them; deleting a save file never lowers them.
const better = (a, b) => Math.max(a || 0, b || 0), faster = (a, b) => (a == null ? (b == null ? null : b) : b == null ? a : Math.min(a, b));
async function restat(env, uid, now) {
  const a = await env.DB.prepare("SELECT MAX(dex) AS dex, MAX(badges) AS badges, MIN(champ_ms) AS champ, MAX(ranked) AS ranked, MAX(golden) AS golden, MAX(hof) AS hof, MAX(ms) AS ms, MAX(pct) AS pct, COUNT(*) AS n FROM mon_slots WHERE user_id = ?").bind(uid).first();
  const prev = await statsRow(env, uid), has = a && a.n;
  if (!has && !prev) return;
  const p = prev || {}, s = has ? a : {};
  const dex = better(p.dex, s.dex), pct = better(p.pct, s.pct), ranked = better(p.ranked, s.ranked), golden = better(p.golden, s.golden);
  const top = has ? await env.DB.prepare("SELECT tname FROM mon_slots WHERE user_id = ? ORDER BY dex DESC, ms DESC LIMIT 1").bind(uid).first() : null;
  await env.DB.prepare(`INSERT INTO mon_stats (user_id, dex, dex_at, badges, champ_ms, ranked, golden, hof, play_ms, tname, updated, pct, pct_at, rank_at, gold_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET dex = excluded.dex, dex_at = excluded.dex_at, badges = excluded.badges, champ_ms = excluded.champ_ms, ranked = excluded.ranked, golden = excluded.golden, hof = excluded.hof, play_ms = excluded.play_ms, tname = excluded.tname, updated = excluded.updated, pct = excluded.pct, pct_at = excluded.pct_at, rank_at = excluded.rank_at, gold_at = excluded.gold_at`)
    .bind(uid, dex, !prev || dex > (p.dex || 0) ? now : p.dex_at, better(p.badges, s.badges), faster(p.champ_ms, s.champ), ranked, golden, better(p.hof, s.hof), better(p.play_ms, s.ms),
      top ? top.tname : p.tname || "", now, pct, !prev || pct > (p.pct || 0) ? now : p.pct_at, !prev || ranked > (p.ranked || 0) ? now : p.rank_at, !prev || golden > (p.golden || 0) ? now : p.gold_at).run();
  await stampMonStats(env, uid, prev, { badges: better(p.badges, s.badges), champ: faster(p.champ_ms, s.champ), dex, pct, golden });
}
/* ---------- the all-time BACedex: every species a player has ever seen, caught and caught golden, in any save file (even ones they've
   deleted since). Kept in mon_stats.ever as {"s": [...], "c": [...], "g": [...]} and only ever grows. It grows from every save that comes
   in, and from the list the game keeps on the player's device (sent with each save). The game shows it on BACemon's title screen. ---------- */
function everOf(t) {
  const e = J(t, null) || {}, out = { s: [], c: [], g: [] };
  for (const k of ["s", "c", "g"]) if (Array.isArray(e[k])) out[k] = [...new Set(e[k].filter(id => typeof id === "string" && D.SPECIES[id]))];
  return out;
}
function everUnion(a, b) {   // b: lists { s, c, g } or a save's dex { seen, caught, gold } (objects keyed by species)
  const out = { s: new Set(a.s), c: new Set(a.c), g: new Set(a.g) };
  const add = (k, v) => { if (!v || typeof v !== "object") return; for (const id of (Array.isArray(v) ? v : Object.keys(v)).slice(0, 2000)) if (typeof id === "string" && D.SPECIES[id]) out[k].add(id); };
  if (b && typeof b === "object") { add("s", b.s || b.seen); add("c", b.c || b.caught); add("g", b.g || b.gold); }
  out.g.forEach(id => out.c.add(id)); out.c.forEach(id => out.s.add(id));   // caught golden = caught = seen
  return { s: [...out.s], c: [...out.c], g: [...out.g] };
}
async function everAdd(env, uid, ...srcs) {
  const r = await env.DB.prepare("SELECT ever FROM mon_stats WHERE user_id = ?").bind(uid).first();
  if (!r) return null;
  const was = everOf(r.ever); let e = was;
  for (const x of srcs) e = everUnion(e, x);
  if (!r.ever || e.s.length !== was.s.length || e.c.length !== was.c.length || e.g.length !== was.g.length) await env.DB.prepare("UPDATE mon_stats SET ever = ? WHERE user_id = ?").bind(JSON.stringify(e), uid).run();
  return e;
}

// columns added after the first version of these tables
export async function monUpgrade(env) {
  const add = async (table, cols) => {
    const have = (await env.DB.prepare(`PRAGMA table_info(${table})`).all()).results.map(c => c.name);
    for (const [c, def] of cols) if (!have.includes(c)) { try { await env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${c} ${def}`).run(); } catch { /* another request added it first */ } }
  };
  await add("mon_slots", [["pct", "INTEGER NOT NULL DEFAULT 0"]]);
  await add("mon_stats", [["pct", "INTEGER NOT NULL DEFAULT 0"], ["pct_at", "INTEGER NOT NULL DEFAULT 0"], ["rank_at", "INTEGER NOT NULL DEFAULT 0"], ["gold_at", "INTEGER NOT NULL DEFAULT 0"],
    ["ever", "TEXT NOT NULL DEFAULT ''"]]);   // the all-time BACedex (everOf below)
}

/* ---------- for a player's page (index.js /people/:id) ---------- */
export async function monCard(env, uid) {
  const r = await statsRow(env, uid), p = await pvpRow(env, uid);
  return r || p ? { dex: r ? r.dex : 0, total: SPECIES, badges: r ? r.badges : 0, champ: r ? r.champ_ms || 0 : 0, ranked: r ? r.ranked : 0, golden: r ? r.golden : 0, play: r ? r.play_ms : 0, pct: r ? r.pct || 0 : 0, pvp: pvpOut(p) } : null;
}

/* ---------- two accounts joined into one (index.js mergeAccounts): each save file keeps whichever copy has more play time ---------- */
export async function monMerge(env, keep, drop) {
  const st = [env.DB.prepare("DELETE FROM mon_seen WHERE user_id = ?").bind(drop)];
  const ks = (await env.DB.prepare("SELECT slot, ms FROM mon_slots WHERE user_id = ?").bind(keep).all()).results, ds = (await env.DB.prepare("SELECT slot, ms FROM mon_slots WHERE user_id = ?").bind(drop).all()).results;
  for (const d of ds) {
    const k = ks.find(x => x.slot === d.slot);
    if (!k || d.ms > k.ms) st.push(env.DB.prepare("DELETE FROM mon_slots WHERE user_id = ? AND slot = ?").bind(keep, d.slot), env.DB.prepare("UPDATE mon_slots SET user_id = ? WHERE user_id = ? AND slot = ?").bind(keep, drop, d.slot));
  }
  // best-ever records: the kept account gets the better of the two
  const sk = await statsRow(env, keep), sd = await statsRow(env, drop);
  if (sd) {
    const k = sk || {}, pick = (x, y, at1, at2) => ((y || 0) > (x || 0) ? [y, at2] : [x || 0, at1 || 0]);
    const [dex, dexAt] = pick(k.dex, sd.dex, k.dex_at, sd.dex_at), [pct, pctAt] = pick(k.pct, sd.pct, k.pct_at, sd.pct_at), [ranked, rankAt] = pick(k.ranked, sd.ranked, k.rank_at, sd.rank_at), [golden, goldAt] = pick(k.golden, sd.golden, k.gold_at, sd.gold_at);
    st.push(env.DB.prepare(`INSERT INTO mon_stats (user_id, dex, dex_at, badges, champ_ms, ranked, golden, hof, play_ms, tname, updated, pct, pct_at, rank_at, gold_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET dex = excluded.dex, dex_at = excluded.dex_at, badges = excluded.badges, champ_ms = excluded.champ_ms, ranked = excluded.ranked, golden = excluded.golden, hof = excluded.hof, play_ms = excluded.play_ms, tname = excluded.tname, updated = excluded.updated, pct = excluded.pct, pct_at = excluded.pct_at, rank_at = excluded.rank_at, gold_at = excluded.gold_at`)
      .bind(keep, dex, dexAt, better(k.badges, sd.badges), faster(k.champ_ms, sd.champ_ms), ranked, golden, better(k.hof, sd.hof), better(k.play_ms, sd.play_ms), k.tname || sd.tname || "", Date.now(), pct, pctAt, rankAt, goldAt));
    st.push(env.DB.prepare("UPDATE mon_stats SET ever = ? WHERE user_id = ?").bind(JSON.stringify(everUnion(everOf(k.ever), everOf(sd.ever))), keep));   // the all-time BACedex: both
  }
  st.push(env.DB.prepare("UPDATE OR IGNORE mon_nuz SET user_id = ? WHERE user_id = ?").bind(keep, drop), env.DB.prepare("DELETE FROM mon_nuz WHERE user_id = ?").bind(drop));   // Nuzlocke runs
  st.push(env.DB.prepare("DELETE FROM mon_slots WHERE user_id = ?").bind(drop), env.DB.prepare("DELETE FROM mon_stats WHERE user_id = ?").bind(drop));
  const a = await pvpRow(env, keep), b = await pvpRow(env, drop);
  if (b && !a) st.push(env.DB.prepare("UPDATE mon_pvp SET user_id = ? WHERE user_id = ?").bind(keep, drop));
  else if (a && b) st.push(env.DB.prepare("UPDATE mon_pvp SET wins = ?, losses = ?, draws = ?, rating = ? WHERE user_id = ?").bind(a.wins + b.wins, a.losses + b.losses, a.draws + b.draws, Math.max(a.rating, b.rating), keep), env.DB.prepare("DELETE FROM mon_pvp WHERE user_id = ?").bind(drop));
  st.push(env.DB.prepare("UPDATE mon_battles SET status = 'done', result = 'gone' WHERE (a = ? OR b = ?) AND status != 'done'").bind(drop, drop));
  st.push(env.DB.prepare("UPDATE mon_links SET a = ? WHERE a = ?").bind(keep, drop), env.DB.prepare("UPDATE mon_links SET b = ? WHERE b = ?").bind(keep, drop));   // Soul Link runs
  return st;
}
// after the merge has run: the kept account's leaderboard row from its save files
export async function monAfterMerge(env, keep) { await restat(env, keep, Date.now()); }
// a deleted account takes its BACemon saves and battles with it (index.js DELETE /me)
export const monForget = (env, uid) => ["mon_slots", "mon_stats", "mon_seen", "mon_pvp", "mon_nuz"].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(uid))
  .concat([env.DB.prepare("DELETE FROM mon_battles WHERE a = ? OR b = ?").bind(uid, uid), env.DB.prepare("DELETE FROM mon_links WHERE a = ? OR b = ?").bind(uid, uid)]);

/* ---------- the admin's player list (index.js /admin/players?game=mon) ---------- */
// admins only (the save viewer, bacemon.html?view=ID): a player's cloud save files, whole. With a slot and since (an updated
// time), just {same} until that file has a newer save, so following someone's game stays light.
export async function monAdminSaves(env, uid, slot, since) {
  const u = await env.DB.prepare("SELECT id, name, discord_name, banned FROM users WHERE id = ?").bind(uid).first();
  if (!u) return null;
  const user = { id: u.id, name: u.name, discord: u.discord_name || null, banned: !!u.banned };
  if (slot) {
    const r = await env.DB.prepare("SELECT slot, data, ms, created, v, updated FROM mon_slots WHERE user_id = ? AND slot = ?").bind(uid, slot).first();
    if (!r) return { user, slot, gone: 1 };
    if (since && r.updated <= since) return { user, slot, same: 1, updated: r.updated };
    return { user, slots: [{ slot: r.slot, ms: r.ms, created: r.created, v: r.v, updated: r.updated, data: r.data }] };
  }
  const { results } = await env.DB.prepare("SELECT slot, data, ms, created, v, updated FROM mon_slots WHERE user_id = ? ORDER BY slot").bind(uid).all();
  return { user, slots: results.map(r => ({ slot: r.slot, ms: r.ms, created: r.created, v: r.v, updated: r.updated, data: r.data })) };
}
export async function monAdminPlayers(env) {
  const { results } = await env.DB.prepare("SELECT u.id, u.name, u.discord_name, u.banned, ms.at, ms.v, s.dex, s.badges, s.champ_ms, s.play_ms, s.updated, p.wins, p.losses FROM users u LEFT JOIN mon_seen ms ON ms.user_id = u.id LEFT JOIN mon_stats s ON s.user_id = u.id LEFT JOIN mon_pvp p ON p.user_id = u.id WHERE ms.user_id IS NOT NULL OR s.user_id IS NOT NULL ORDER BY COALESCE(ms.at, s.updated, 0) DESC LIMIT 400").all();
  return { total: results.length, players: results.map(r => ({ id: r.id, name: r.name, discord: r.discord_name || null, last: r.at || r.updated || 0, cv: r.v || 0, dex: r.dex || 0, badges: r.badges || 0, champ: !!r.champ_ms, play: r.play_ms || 0, pvp: (r.wins || 0) + (r.losses || 0), banned: !!r.banned })) };
}

/* ---------- Soul Link: two friends play their own Nuzlocke runs at the same time, linked (mon/soullink.js) ----------
   The same area's catches are a pair: when one falls, so does the other. Partners can't own the same species. Each player's
   game holds itself back until the other catches up (it reads both sides here). A wipe on either side ends both runs. */
const LINK_WAIT = 15000, LINK_STEP = 900;   // the long wait (/mon/link/wait): held this long at most, checking this often (well under 50 queries a request)
const MEET_MS = 5 * 60e3;   // how long meeting a BACemon holds it for you (the battle), if your game never says how it went
const LINK_ACTIVE = 3, AREA_RE = /^[\w .'&!,()-]{1,40}$/;
const sideOf = (L, uid) => (L.a === uid ? "a" : L.b === uid ? "b" : null);
const blankSide = () => ({ areas: {}, names: {}, starter: "", badges: 0, champ: 0, oc: 0, steps: 0, got: 0, full: 0, deaths: 0, card: null, bl: [], look: null, grave: [], won: 0, over: null });
const nickOf = v => String(v || "").replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);   // the pixel font's letters only
function linkState(L) { const st = J(L.state, {}) || {}; st.a = Object.assign(blankSide(), st.a || {}); st.b = Object.assign(blankSide(), st.b || {}); st.dead = Array.isArray(st.dead) ? st.dead : []; return st; }
async function linkOut(env, L, uid) {
  const me = sideOf(L, uid), them = me === "a" ? "b" : "a", st = linkState(L);
  const p = await env.DB.prepare("SELECT id, name FROM users WHERE id = ?").bind(L[them]).first();
  const pn = pairNames(st);
  for (const side of [st.a, st.b]) for (const [a, x] of Object.entries(pn)) if (caughtSp(side.areas[a])) side.names[a] = x.n;
  return { id: L.id, rev: L.rev | 0, status: L.status, goal: L.goal, rules: J(L.rules, {}), me, mine: st[me], theirs: st[them], dead: st.dead, rel: st.rel || [], team: Array.isArray(st.team) ? st.team : null, pn, partner: { id: L[them], name: p ? p.name : "?" }, save: L[me + "_save"] || 0, created: L.created, updated: L.updated };
}
// the two BACemon in a pair share one name: the first name either player gives it (st.pn: area -> {n, by, at}). Runs from before shared
// names: a pair where only one of the two was named shares that name; a pair where both were named already keeps both.
const caughtSp = v => !!(v && v !== "-" && v !== "=" && D.SPECIES[v]);
function pairNames(st) {
  const pn = Object.assign({}, st.pn && typeof st.pn === "object" ? st.pn : {});
  for (const a of new Set(Object.keys(st.a.names || {}).concat(Object.keys(st.b.names || {})))) {
    if (pn[a]) continue;
    const na = caughtSp(st.a.areas[a]) && st.a.names[a], nb = caughtSp(st.b.areas[a]) && st.b.names[a];
    if (na && !nb) pn[a] = { n: na, by: "a", at: 0 }; else if (nb && !na) pn[a] = { n: nb, by: "b", at: 0 };
  }
  return pn;
}
// a name given to the catch from an area: the first one becomes the pair's name (a later one, from either side, takes the pair's name instead)
function nameIt(st, me, area, nick, now) {
  const pn = st.pn = pairNames(st);
  if (nick && !pn[area]) pn[area] = { n: nick, by: me, at: now };
  const n = pn[area] ? pn[area].n : nick;
  if (n) for (const side of [st.a, st.b]) if (caughtSp(side.areas[area])) side.names[area] = n;
}
async function linkRoute(req, env, url, path, m, user, H, body) {
  const { json, fail } = H, now = Date.now();
  const get = id => env.DB.prepare("SELECT * FROM mon_links WHERE id = ?").bind(id).first();
  if (path === "/mon/link/list" && m === "GET") {
    const rows = (await env.DB.prepare("SELECT * FROM mon_links WHERE (a = ? OR b = ?) AND (status IN ('invite', 'live') OR updated > ?) ORDER BY id DESC LIMIT 20").bind(user.id, user.id, now - 7 * 864e5).all()).results;
    return json(req, env, { links: await Promise.all(rows.map(L => linkOut(env, L, user.id))) });
  }
  if (path === "/mon/link/new" && m === "POST") {
    const b = await body(), fid = String(b.friend || ""), goal = "all";   // always "all": every run goes for 100%
    if (!fid || fid === user.id || !(await H.areFriends(env, user.id, fid))) return fail(req, env, 403, "You can only start a Soul Link with a friend.");
    if (b.retry) {   // TRY AGAIN after a run ended: join the friend's new invite if they sent one first, or keep the one you already sent (never two invites)
      const inv = await env.DB.prepare("SELECT * FROM mon_links WHERE status = 'invite' AND ((a = ? AND b = ?) OR (a = ? AND b = ?)) ORDER BY id DESC LIMIT 1").bind(fid, user.id, user.id, fid).first();
      if (inv && inv.a === fid) {
        await env.DB.prepare("UPDATE mon_links SET status = 'live', b_save = ?, updated = ?, rev = rev + 1 WHERE id = ? AND status = 'invite'").bind(int(b.save) || 0, now, inv.id).run();
        return json(req, env, { link: await linkOut(env, await get(inv.id), user.id), joined: true });
      }
      if (inv) return json(req, env, { link: await linkOut(env, inv, user.id) });
    }
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM mon_links WHERE (a = ? OR b = ?) AND status IN ('invite', 'live')").bind(user.id, user.id).first()).n;
    if (n >= LINK_ACTIVE) return fail(req, env, 429, "You already have " + LINK_ACTIVE + " Soul Link runs going. Finish or end one first.");
    const r0 = b.rules && typeof b.rules === "object" ? b.rules : {}, rules = {}; for (const k of ["nick", "caps", "noitems"]) rules[k] = r0[k] ? 1 : 0;
    const st = { a: blankSide(), b: blankSide(), dead: [] };
    const r = await env.DB.prepare("INSERT INTO mon_links (a, b, status, goal, rules, a_save, state, created, updated) VALUES (?, ?, 'invite', ?, ?, ?, ?, ?, ?)").bind(user.id, fid, goal, JSON.stringify(rules), int(b.save) || 0, JSON.stringify(st), now, now).run();
    return json(req, env, { link: await linkOut(env, await get(r.meta.last_row_id), user.id) });
  }
  const b = m === "POST" ? await body() : {}, id = int(m === "POST" ? b.id : url.searchParams.get("id"));
  const L = id ? await get(id) : null, me = L ? sideOf(L, user.id) : null;
  if (!L || !me) return fail(req, env, 404, "That Soul Link run isn't there any more.");
  if (path === "/mon/link/get" && m === "GET") return json(req, env, { link: await linkOut(env, L, user.id) });
  if (path === "/mon/link/wait" && m === "GET") {
    // held open until the run changes (a catch, a name, a fall, either player), checked about once a second, or t seconds pass:
    // the two games hear about each other within a second or two, with one request every ~15 seconds while nothing happens
    const rev = int(url.searchParams.get("rev")), until = now + Math.max(0, Math.min(LINK_WAIT, (int(url.searchParams.get("t")) || 0) * 1000));
    let row = L;
    for (let k = 0; k < 20; k++) {
      if (!row) return fail(req, env, 404, "That Soul Link run isn't there any more.");
      if ((row.rev | 0) !== rev) return json(req, env, { link: await linkOut(env, k ? await get(id) : L, user.id) });
      const left = until - Date.now(); if (left <= 0) break;
      await new Promise(r => setTimeout(r, Math.min(LINK_STEP, left)));
      row = await env.DB.prepare("SELECT rev FROM mon_links WHERE id = ?").bind(id).first();
    }
    return json(req, env, { same: 1, rev });
  }
  if (path === "/mon/link/accept" && m === "POST") {
    if (me !== "b" || L.status !== "invite") return fail(req, env, 409, "That invite isn't open any more.");
    await env.DB.prepare("UPDATE mon_links SET status = 'live', b_save = ?, updated = ?, rev = rev + 1 WHERE id = ? AND status = 'invite'").bind(int(b.save) || 0, now, id).run();
    return json(req, env, { link: await linkOut(env, await get(id), user.id) });
  }
  if (path === "/mon/link/cancel" && m === "POST") {   // say no to an invite, take yours back, or end a run for both of you
    if (L.status === "invite") await env.DB.prepare("UPDATE mon_links SET status = 'cancelled', updated = ? WHERE id = ?").bind(now, id).run();
    else if (L.status === "live") { const st = linkState(L); st[me].over = { why: "quit", at: now }; await env.DB.prepare("UPDATE mon_links SET status = 'over', state = ?, updated = ?, rev = rev + 1 WHERE id = ?").bind(JSON.stringify(st), now, id).run(); }
    return json(req, env, { link: await linkOut(env, await get(id), user.id) });
  }
  if (path === "/mon/link/act" && m === "POST") {
    // one thing happened in this player's game. Read, change, write back only if nobody else wrote in between (else try again)
    for (let tries = 0; tries < 4; tries++) {
      const cur = tries ? await get(id) : L;
      // the one who sent the invite can start playing before the friend joins (the friend's game catches up after)
      // (the GRAVEYARD can still be brought up to date once a run is over, so your partner sees who fell at the very end)
      const late = String(b.kind || "") === "grave" && (cur.status === "over" || cur.status === "won");
      if (!late && !(cur.status === "live" || (cur.status === "invite" && me === "a"))) return fail(req, env, 409, cur.status === "invite" ? "Your friend hasn't joined yet." : "This Soul Link run isn't going any more.", { link: await linkOut(env, cur, user.id) });
      const st = linkState(cur), mine = st[me], theirs = st[me === "a" ? "b" : "a"], k = String(b.kind || "");
      // your partner has one from the same evolution line (a whole line counts as the same BACemon)
      const caught = v => v && v !== "-" && v !== "=" && D.SPECIES[v];
      const has = sp => caught(sp) && [theirs.starter].concat(Object.values(theirs.areas), Array.isArray(theirs.dex) ? theirs.dex : []).some(v => caught(v) && D.familyOf(v) === D.familyOf(sp));   // (their whole BACedex, gifts too)
      // your partner met one from the same line first (a few minutes ago at most, and that area isn't settled yet)
      const tm = theirs.meet, metFirst = sp => !!(tm && now - tm.at < MEET_MS && theirs.areas[tm.area] === undefined && caught(sp) && D.familyOf(tm.sp) === D.familyOf(sp));
      let status = cur.status;
      if (k === "area" || k === "starter") {
        // an area's catch: a species, "-" (missed: knocked out, ran, got away; the partner's catch there falls too) or "=" (no catch, nobody's fault:
        // the partner missed there first, or the only BACemon there is one the partner has)
        const area = String(b.area || "").slice(0, 40), sp = String(b.sp || "");
        if (!AREA_RE.test(area) || !(sp === "-" || sp === "=" || D.SPECIES[sp])) return fail(req, env, 400, "That doesn't look right.");
        if (mine.areas[area] !== undefined) return json(req, env, { link: await linkOut(env, cur, user.id) });   // told already
        if (has(sp) || metFirst(sp)) return fail(req, env, 409, "Your partner already has that BACemon.", { taken: true, met: metFirst(sp), link: await linkOut(env, cur, user.id) });
        mine.areas[area] = sp; if (k === "starter") mine.starter = sp;
        if (mine.meet && mine.meet.area === area) mine.meet = null;
        if (caught(sp)) nameIt(st, me, area, b.nick !== undefined ? nickOf(b.nick) : "", now);   // (the pair's name, if the partner named theirs first)
        if (sp === "-" && !st.dead.includes(area)) st.dead.push(area);   // a missed catch: the partner's catch from that area is gone too
        if (sp === "-" && Array.isArray(st.team)) st.team = st.team.filter(a => a !== area);
      } else if (k === "meet") {   // a wild BACemon you could catch, the moment you meet it: if you both meet one at once, it's whoever met theirs first
        const area = String(b.area || "").slice(0, 40), sp = String(b.sp || "");
        if (!AREA_RE.test(area) || !D.SPECIES[sp]) return fail(req, env, 400, "That doesn't look right.");
        if (has(sp) || metFirst(sp)) return fail(req, env, 409, "Your partner got to that BACemon first.", { taken: true, met: metFirst(sp), link: await linkOut(env, cur, user.id) });
        mine.meet = { sp, area, at: now };
      } else if (k === "name") {   // a name given after the catch (your first pick)
        const area = String(b.area || "").slice(0, 40);
        if (AREA_RE.test(area) && caught(mine.areas[area])) nameIt(st, me, area, nickOf(b.nick), now);
      } else if (k === "dead") {   // a BACemon from that area fainted, or was let go from the PC (why: "release"): its partner goes too
        const area = String(b.area || "").slice(0, 40);
        if (AREA_RE.test(area) && !st.dead.includes(area)) { st.dead.push(area); if (b.why === "release") (st.rel = st.rel || []).push(area); }
        if (Array.isArray(st.team)) st.team = st.team.filter(a => a !== area);
      } else if (k === "team" || k === "teaminit") {
        // your teams match: st.team is the list of pairs on both teams (the two BACemon from one area, both alive), 6 at most.
        // "team" puts one on or takes one off; "teaminit" starts the list once (a run from before teams matched, or a new one)
        const pair = a => typeof a === "string" && AREA_RE.test(a) && caught(st.a.areas[a]) && caught(st.b.areas[a]) && !st.dead.includes(a);
        if (k === "teaminit") { if (!Array.isArray(st.team)) st.team = [...new Set(Array.isArray(b.init) ? b.init : [])].filter(pair).slice(0, 6); }
        else {
          const area = String(b.area || "").slice(0, 40), team = Array.isArray(st.team) ? st.team : [];
          if (!b.on) st.team = team.filter(a => a !== area);
          else if (!team.includes(area)) {
            if (!pair(area)) return fail(req, env, 409, "Those two aren't a pair.", { link: await linkOut(env, cur, user.id) });
            if (team.length >= 6) return fail(req, env, 409, "Your team already has 6 pairs.", { full: true, link: await linkOut(env, cur, user.id) });
            st.team = team.concat([area]);
          }
        }
      } else if (k === "prog") {
        mine.badges = Math.max(mine.badges, Math.min(8, int(b.badges) || 0)); mine.champ = mine.champ || (b.champ ? 1 : 0); mine.oc = mine.oc || (b.oc ? 1 : 0);
        // the run's Trainer Card page: its steps (badges, Champion, post-game battles: what they keep in step), how much is filled, and full yet
        const up = (k, v) => { mine[k] = Math.max(mine[k] | 0, Math.min(999, Math.max(0, int(v) || 0))); };
        up("steps", b.steps); up("got", b.got); up("deaths", b.deaths); mine.full = mine.full || (b.full ? 1 : 0);
        // and the rest of their Trainer Card, so the partner can see it: each part of the run's page, their badges and their look
        if (b.card && typeof b.card === "object") { const c = mine.card && typeof mine.card === "object" ? mine.card : {}; for (const k of D.RUN_KEYS) c[k] = Math.max(c[k] | 0, Math.min(999, Math.max(0, int(b.card[k]) || 0))); mine.card = c; }
        if (Array.isArray(b.bl)) mine.bl = [...new Set(b.bl.filter(x => Number.isInteger(x) && x >= 0 && x < 8))].sort((x, y) => x - y);
        if (b.look && typeof b.look === "object") mine.look = lookOf({ look: b.look });
        if (Array.isArray(b.dex)) mine.dex = [...new Set(b.dex.map(String).filter(id => D.SPECIES[id]))].slice(0, 300);   // their BACedex: your partner can't catch any of those lines

      } else if (k === "grave") {   // the GRAVEYARD: who fell, so the partner can see them. [species, name, level, where, to whom, play time, area caught in, golden, when]
        const txt = (v, n) => String(v || "").replace(/[^\x20-\x7E]/g, "").slice(0, n);
        if (Array.isArray(b.grave)) mine.grave = b.grave.slice(-120).filter(g => Array.isArray(g) && D.SPECIES[g[0]])
          .map(g => [String(g[0]), nickOf(g[1]), Math.max(1, Math.min(100, int(g[2]) || 1)), txt(g[3], 40), txt(g[4], 40), Math.max(0, int(g[5]) || 0), AREA_RE.test(String(g[6] || "")) ? String(g[6]) : "", g[7] ? 1 : 0, Math.max(0, int(g[8]) || 0)]);
      } else if (k === "won") {
        mine.won = 1; if (theirs.won) status = "won";
      } else if (k === "over") {
        mine.over = { why: String(b.why || "wipe").slice(0, 12), at: now }; status = "over";
      } else return fail(req, env, 400, "Unknown thing to tell.");
      const r = await env.DB.prepare("UPDATE mon_links SET state = ?, status = ?, updated = ?, rev = rev + 1 WHERE id = ? AND rev = ?").bind(JSON.stringify(st), status, now, id, cur.rev).run();
      if (r.meta.changes) return json(req, env, { link: await linkOut(env, await get(id), user.id) });
    }
    return fail(req, env, 503, "Busy right now. Try again in a moment.");
  }
  return null;
}

/* ---------- leaderboards (anyone can look; cached for a minute) ---------- */
export async function monBoard(req, env, url, H) {
  const q = url.searchParams.get("kind"), kind = ["dex", "complete", "champ", "ranked", "golden", "pvp", "nuz", "nuzfast", "soul", "soulfast"].includes(q) ? q : "dex";
  const cache = caches.default, key = new Request(url.origin + "/mon/board?kind=" + kind);
  let payload = null;
  try { const hit = await cache.match(key); if (hit) payload = await hit.text(); } catch (e) {}
  if (!payload) {
    let rows;
    if (kind === "nuz" || kind === "nuzfast" || kind === "soul" || kind === "soulfast") {
      // Nuzlocke (or Soul Link): each player's best run (the furthest %, then the harder rules, then fewer lost), or their fastest to the Champion
      const fast = kind === "nuzfast" || kind === "soulfast", mode = kind === "soul" || kind === "soulfast" ? "soul" : "solo";
      const FROM = `FROM mon_nuz r JOIN users u ON u.id = r.user_id LEFT JOIN users pu ON pu.id = r.partner WHERE ${ELIGIBLE} AND r.mode = ?`;
      const sql = fast
        ? `SELECT u.id, u.name, u.avatar, u.discord_name AS d, r.*, pu.name AS pname ${FROM} AND r.champ_ms IS NOT NULL AND r.created = (SELECT x.created FROM mon_nuz x WHERE x.user_id = r.user_id AND x.mode = r.mode AND x.champ_ms IS NOT NULL ORDER BY x.champ_ms ASC LIMIT 1) ORDER BY r.champ_ms ASC LIMIT 50`
        : `SELECT u.id, u.name, u.avatar, u.discord_name AS d, r.*, pu.name AS pname ${FROM} AND r.pct > 0 AND r.created = (SELECT x.created FROM mon_nuz x WHERE x.user_id = r.user_id AND x.mode = r.mode ORDER BY x.pct DESC, x.rp DESC, x.deaths ASC, x.pct_at ASC LIMIT 1) ORDER BY r.pct DESC, r.rp DESC, r.deaths ASC, r.pct_at ASC LIMIT 50`;
      rows = (await env.DB.prepare(sql).bind(mode).all()).results
        .map(r => ({ id: r.user_id, name: r.name, d: r.d, avatar: H.avUrl(url.origin, r.user_id, r.avatar), v: fast ? r.champ_ms : r.pct, deaths: fast ? r.champ_deaths : r.deaths, hard: r.hard, rp: r.rp, won: r.won, status: r.status, mode: r.mode, rules: J(r.rules, {}), partner: mode === "soul" ? r.pname || "" : undefined }));
    } else if (kind === "pvp") {
      rows = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name AS d, p.* FROM mon_pvp p JOIN users u ON u.id = p.user_id WHERE ${ELIGIBLE} AND p.wins + p.losses + p.draws >= 3 ORDER BY p.rating DESC, p.wins DESC LIMIT 50`).all()).results
        .map(r => ({ id: r.user_id, name: r.name, d: r.d, avatar: H.avUrl(url.origin, r.user_id, r.avatar), v: r.rating, wins: r.wins, losses: r.losses }));
    } else {
      const where = { dex: "s.dex > 0", complete: "s.pct > 0", champ: "s.champ_ms IS NOT NULL", ranked: "s.ranked > 0", golden: "s.golden > 0" }[kind];
      const order = { dex: "s.dex DESC, s.dex_at ASC", complete: "s.pct DESC, s.pct_at ASC", champ: "s.champ_ms ASC", ranked: "s.ranked DESC, s.rank_at ASC", golden: "s.golden DESC, s.gold_at ASC" }[kind];
      rows = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name AS d, s.* FROM mon_stats s JOIN users u ON u.id = s.user_id WHERE ${ELIGIBLE} AND ${where} ORDER BY ${order} LIMIT 50`).all()).results
        .map(r => ({ id: r.user_id, name: r.name, d: r.d, avatar: H.avUrl(url.origin, r.user_id, r.avatar), v: kind === "dex" ? r.dex : kind === "complete" ? r.pct : kind === "champ" ? r.champ_ms : kind === "ranked" ? r.ranked : r.golden, badges: r.badges, dex: r.dex }));
    }
    payload = JSON.stringify({ kind, total: SPECIES, rows });
    try { await cache.put(key, new Response(payload, { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=60" } })); } catch (e) {}
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...H.cors(req, env) } });
}

/* ================= online battles ================= */
const COLOR = /^#[0-9a-fA-F]{6}$/, WORD = /^[a-z]{2,12}$/;
function lookOf(G) {   // the trainer's look from their save (only colors and known style words)
  const L = G && G.look && typeof G.look === "object" ? G.look : {}, out = {};
  for (const k of ["hat", "shirt", "pants", "hair", "skin", "accC", "patC", "band", "straw", "tieC", "apronC", "shoes"]) if (typeof L[k] === "string" && COLOR.test(L[k])) out[k] = L[k];
  for (const k of ["style", "pat"]) if (typeof L[k] === "string" && WORD.test(L[k])) out[k] = L[k];
  const acc = [].concat(L.acc || []).filter(a => typeof a === "string" && WORD.test(a)).slice(0, 3); if (acc.length) out.acc = acc;
  return out;
}
function teamOf(G) {   // the party from a save, cleaned up, and capped at level 50
  const party = G && Array.isArray(G.party) ? G.party.slice(0, 6) : [], out = [];
  for (const m of party) {
    if (!m || typeof m !== "object" || !D.SPECIES[m.id]) continue;
    const moves = (Array.isArray(m.moves) ? m.moves : []).slice(0, 4).filter(x => x && D.MOVES[x.id]).map(x => ({ id: x.id, pp: D.MOVES[x.id].pp, max: D.MOVES[x.id].pp }));
    if (!moves.length) continue;
    const iv = Array.isArray(m.iv) && m.iv.length === 6 ? m.iv.map(v => Math.max(0, Math.min(31, int(v) || 0))) : [15, 15, 15, 15, 15, 15];
    const mon = { uid: out.length + 1, id: m.id, lv: Math.max(1, Math.min(50, int(m.lv) || 1)), iv, st: null, slp: 0, tox: 0, moves, gold: !!m.gold, nick: typeof m.nick === "string" ? m.nick.replace(/[^\w .'-]/g, "").slice(0, 12) || null : null, ball: typeof m.ball === "string" && WORD.test(m.ball) ? m.ball : "callball", exp: 0 };
    mon.hp = B.maxHp(mon);
    out.push(mon);
  }
  return out;
}
const pub = m => ({ uid: m.uid, id: m.id, lv: m.lv, iv: m.iv, hp: m.hp, max: B.maxHp(m), st: m.st, gold: m.gold, nick: m.nick, ball: m.ball, moves: [] });   // the other player's BACemon: no moves
const needs = st => (st.need || st.need1 ? [!!st.need, !!st.need1] : [true, true]);
function cleanAction(st, side, a) {
  if (!a || typeof a !== "object") return null;
  if (a.k === "forfeit") return { k: "forfeit" };
  const s = st.sides[side], must = side ? st.need1 : st.need, other = side ? st.need : st.need1;
  if (!must && other) return null;   // the other player is picking their next BACemon first
  if (a.k === "switch") { const to = int(a.to); return s.party[to] && s.party[to].hp > 0 && to !== s.act ? { k: "switch", to } : null; }
  if (must) return null;
  if (a.k === "move") {
    const m = s.party[s.act], i = int(a.i);
    if (!m.moves.some(x => x.pp > 0)) return { k: "move", i: 0, struggle: true };
    return m.moves[i] && m.moves[i].pp > 0 ? { k: "move", i } : null;
  }
  return null;
}
function autoAction(st, side) {   // picked for a player who ran out of time
  const s = st.sides[side];
  if (side ? st.need1 : st.need) return { k: "switch", to: s.party.findIndex((m, k) => m.hp > 0 && k !== s.act) };
  const m = s.party[s.act], ok = m.moves.map((x, k) => [x, k]).filter(([x]) => x.pp > 0);
  return ok.length ? { k: "move", i: ok[Math.floor(Math.random() * ok.length)][1] } : { k: "move", i: 0, struggle: true };
}
const loadState = row => { const st = J(row.state, null); if (st) st.took = new Set(); return st; };
const saveState = st => JSON.stringify(st, (k, v) => (k === "took" ? undefined : v));

// what one player sees: always from their own side (side 0); the other player's moves stay hidden
function viewFor(row, uid) {
  const me = row.a === uid ? 0 : 1, info = J(row.info, {}), st = row.status === "live" || row.status === "done" ? loadState(row) : null;
  const flip = a => (me ? [a[1], a[0]] : a);
  const out = { id: row.id, status: row.status, rev: row.rev, deadline: row.deadline, now: Date.now(), names: flip(info.names || ["?", "?"]), looks: flip(info.looks || [{}, {}]) };
  if (st && st.sides) {
    const my = st.sides[me], th = st.sides[1 - me];
    Object.assign(out, { mine: my.party, act: my.act, theirs: th.party.map(pub), tact: th.act,
      needMe: !!(me ? st.need1 : st.need), needThem: !!(me ? st.need : st.need1), acted: !!(me ? row.pb : row.pa), theyActed: !!(me ? row.pa : row.pb) });
    const log = J(row.log, null);
    if (log) out.log = { rev: log.rev, ev: log.ev.map(e => (me && e && typeof e.side === "number" ? Object.assign({}, e, { side: 1 - e.side }) : e)) };
  }
  if (row.result) {
    out.result = row.result === "draw" ? "draw" : row.result === (me ? "b" : "a") ? "win" : row.result === (me ? "a" : "b") ? "lose" : row.result;
    if (info.dr) out.rating = { before: info.rb ? info.rb[me] : 1000, change: info.dr[me] };
    if (info.why) out.why = info.why;
  }
  return out;
}
async function finish(env, row, result, why) {   // a battle ended: records and ratings (only real finishes count)
  const info = J(row.info, {}); info.why = why || "";
  if (result === "a" || result === "b" || result === "draw") {
    const ra = pvpOut(await pvpRow(env, row.a)).rating, rb = pvpOut(await pvpRow(env, row.b)).rating;
    const ea = 1 / (1 + Math.pow(10, (rb - ra) / 400)), sa = result === "a" ? 1 : result === "b" ? 0 : 0.5;
    const da = Math.round(32 * (sa - ea)), db = -da, now = Date.now();
    info.rb = [ra, rb]; info.dr = [da, db];
    const up = (uid, w, l, d, dr) => env.DB.prepare("INSERT INTO mon_pvp (user_id, wins, losses, draws, rating, updated) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET wins = wins + excluded.wins, losses = losses + excluded.losses, draws = draws + excluded.draws, rating = MAX(100, rating + ?), updated = excluded.updated").bind(uid, w, l, d, 1000 + dr, now, dr);
    await env.DB.batch([up(row.a, sa === 1 ? 1 : 0, sa === 0 ? 1 : 0, sa === 0.5 ? 1 : 0, da), up(row.b, sa === 0 ? 1 : 0, sa === 1 ? 1 : 0, sa === 0.5 ? 1 : 0, db)]);
  }
  return info;
}
// play whatever is ready: a turn once both players have picked, the forced switches after a faint, and moves for anyone who ran out of time
async function advance(env, row) {
  if (row.status !== "live") return row;
  const now = Date.now(), st = loadState(row), late = now > row.deadline, gone = now > row.deadline + 10 * 60e3;
  let pa = J(row.pa, null), pb = J(row.pb, null), ia = row.idle_a, ib = row.idle_b;
  const [na, nb] = needs(st);
  if (late && !gone) {   // out of time: pick for them; too many in a row and they forfeit
    if (na && !pa) { pa = autoAction(st, 0); ia++; }
    if (nb && !pb) { pb = autoAction(st, 1); ib++; }
  }
  const aOut = (pa && pa.k === "forfeit") || ia >= MAX_IDLE, bOut = (pb && pb.k === "forfeit") || ib >= MAX_IDLE;
  if (!gone && !aOut && !bOut && ((na && !pa) || (nb && !pb))) return row;   // still waiting for someone
  let ev = [], result = null, why = "";
  if (gone || aOut || bOut) {
    result = gone || (aOut && bOut) ? "abandoned" : aOut ? "b" : "a";
    why = gone ? "left" : ia >= MAX_IDLE || ib >= MAX_IDLE ? "time" : "forfeit";
    ev = [{ t: "text", s: result === "abandoned" ? "The battle was called off." : st.names[result === "a" ? 1 : 0] + (why === "time" ? " ran out of time too many times!" : " forfeited the battle!") }];
  } else {
    if (st.need || st.need1) { if (st.need) ev = ev.concat(B.switchIn(st, pa.to, 0)); if (st.need1) ev = ev.concat(B.switchIn(st, pb.to, 1)); }
    else ev = B.turn(st, pa, pb);
    if (st.over) result = st.over === "win" ? "a" : st.over === "lose" ? "b" : "draw";
  }
  // only one request gets to save the new turn; the other one sees it on its next look
  const fresh = await env.DB.prepare("SELECT rev FROM mon_battles WHERE id = ?").bind(row.id).first();
  if (!fresh || fresh.rev !== row.rev) return await env.DB.prepare("SELECT * FROM mon_battles WHERE id = ?").bind(row.id).first();
  const info = result ? await finish(env, row, result, why) : J(row.info, {});
  const rev = row.rev + 1, keepA = pa && !late, keepB = pb && !late;
  await env.DB.prepare("UPDATE mon_battles SET state = ?, rev = ?, pa = NULL, pb = NULL, idle_a = ?, idle_b = ?, deadline = ?, status = ?, result = ?, log = ?, info = ? WHERE id = ? AND rev = ?")
    .bind(saveState(st), rev, keepA ? 0 : ia, keepB ? 0 : ib, now + TURN_MS, result ? "done" : "live", result, JSON.stringify({ rev, ev }), JSON.stringify(info), row.id, row.rev).run();
  return await env.DB.prepare("SELECT * FROM mon_battles WHERE id = ?").bind(row.id).first();
}
async function slotSave(env, uid, slot) {
  const r = await env.DB.prepare("SELECT data FROM mon_slots WHERE user_id = ? AND slot = ?").bind(uid, slot).first();
  return r ? J(r.data, null) : null;
}

/* ---------- the routes (all need a logged-in player) ---------- */
export async function monRoute(req, env, ctx, url, path, m, user, H) {
  const { json, fail } = H, body = async () => { try { return await req.json(); } catch { return {}; } };

  if (path === "/mon/home" && m === "GET") {
    const now = Date.now(), ver = Math.max(0, Math.min(9999, int(url.searchParams.get("v")) || 0));
    if (ver) { try { await env.DB.prepare("INSERT INTO mon_seen (user_id, at, v) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET at = excluded.at, v = MAX(v, excluded.v)").bind(user.id, now, ver).run(); } catch (e) {} }
    const slots = (await env.DB.prepare("SELECT slot, ms, created, updated, tname, dex, badges FROM mon_slots WHERE user_id = ? ORDER BY slot").bind(user.id).all()).results;
    const freq = (await env.DB.prepare("SELECT COUNT(*) AS n FROM friendships WHERE b = ? AND status = 'pending'").bind(user.id).first()).n;
    const inv = (await env.DB.prepare("SELECT COUNT(*) AS n FROM mon_battles WHERE b = ? AND status = 'invite' AND created > ?").bind(user.id, now - OPEN_MS).first()).n;
    let ever = null;
    try {
      const er = await env.DB.prepare("SELECT ever FROM mon_stats WHERE user_id = ?").bind(user.id).first();
      if (er && er.ever) ever = everOf(er.ever);
      else if (er) {   // the first time since the all-time BACedex came out: start it from the save files kept here
        const all = (await env.DB.prepare("SELECT data FROM mon_slots WHERE user_id = ?").bind(user.id).all()).results;
        ever = await everAdd(env, user.id, ...all.map(x => (J(x.data, null) || {}).dex));
      }
    } catch (e) { ever = null; }
    let linkInv = 0; try { linkInv = (await env.DB.prepare("SELECT COUNT(*) AS n FROM mon_links WHERE b = ? AND status = 'invite'").bind(user.id).first()).n; } catch (e) {}
    return json(req, env, { me: { id: user.id, name: user.name, avatar: H.avUrl(url.origin, user.id, user.avatar) }, slots, ever, linkInv, stats: statsOut(await statsRow(env, user.id)), pvp: pvpOut(await pvpRow(env, user.id)), invites: inv, freq, admin: !!(H.isAdmin && H.isAdmin(user.id)) });
  }

  if (path === "/mon/slot" && m === "GET") {
    const slot = int(url.searchParams.get("n"));
    if (!(slot >= 1 && slot <= SLOTS)) return fail(req, env, 400, "No such save file.");
    const r = await env.DB.prepare("SELECT data, ms, created, updated FROM mon_slots WHERE user_id = ? AND slot = ?").bind(user.id, slot).first();
    return json(req, env, { save: r || null });
  }

  if (path === "/mon/save" && m === "POST") {
    const b = await body(), data = typeof b.data === "string" ? b.data : "", slot = int(b.slot) || 1;
    if (!(slot >= 1 && slot <= SLOTS)) return fail(req, env, 400, "No such save file.");
    if (!data || data.length > MAX_SAVE) return fail(req, env, 413, "That save is too big to keep.");
    let G; try { G = JSON.parse(data); } catch { return fail(req, env, 400, "That save doesn’t look right."); }
    if (!G || typeof G !== "object" || !G.dex || !Array.isArray(G.party)) return fail(req, env, 400, "That save doesn’t look right.");
    const k = "ms:" + user.id + ":" + slot;
    if ((await H.rateGet(env, k))?.n >= 1 && !b.force) return json(req, env, { ok: true, later: true });   // saved a moment ago; the next one will catch up
    await H.rateHit(env, k, SAVE_EVERY_MS);
    const now = Date.now(), st = statsOf(G), created = int(G.created) || 0;
    const old = await env.DB.prepare("SELECT ms, created, updated FROM mon_slots WHERE user_id = ? AND slot = ?").bind(user.id, slot).first();
    // a different game, or a save that's further behind than the one here (another device?), only goes in when the player says so
    if (old && !b.force && old.created && created && old.created !== created && old.ms > st.play) return fail(req, env, 409, "Your cloud save is a different game.", { cloud: { ms: old.ms, updated: old.updated }, other: true, slot });
    if (old && !b.force && old.ms > st.play + 120e3 && Number(b.base) !== old.updated) return fail(req, env, 409, "Your cloud save is further along.", { cloud: { ms: old.ms, updated: old.updated }, slot });
    await env.DB.prepare(`INSERT INTO mon_slots (user_id, slot, data, ms, created, v, updated, tname, dex, badges, champ_ms, ranked, golden, hof, pct) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, slot) DO UPDATE SET data = excluded.data, ms = excluded.ms, created = excluded.created, v = excluded.v, updated = excluded.updated, tname = excluded.tname, dex = excluded.dex, badges = excluded.badges, champ_ms = excluded.champ_ms, ranked = excluded.ranked, golden = excluded.golden, hof = excluded.hof, pct = excluded.pct`)
      .bind(user.id, slot, data, st.play, created, Math.max(0, int(b.v) || 0), now, st.tname, st.dex, st.badges, st.champ, st.ranked, st.golden, st.hof, st.pct).run();
    await restat(env, user.id, now);
    let ever = null; try { ever = await everAdd(env, user.id, G.dex, b.ever); } catch (e) {}
    const run = runOf(G, st);   // a Nuzlocke or Soul Link run: how far it's got (the leaderboards and stamps)
    if (run && created) { try { if (run.mode === "soul") await soulShare(env, user.id, G, run); await saveRun(env, user.id, created, run, now); } catch (e) {} }
    return json(req, env, { ok: true, updated: now, stats: statsOut(await statsRow(env, user.id)), ever });
  }

  if (path === "/mon/delete" && m === "POST") {   // a save file deleted on the title screen goes from the cloud too
    const b = await body(), slot = int(b.slot), created = int(b.created) || 0;
    if (!(slot >= 1 && slot <= SLOTS)) return fail(req, env, 400, "No such save file.");
    if (created) await env.DB.prepare("DELETE FROM mon_slots WHERE user_id = ? AND slot = ? AND created = ?").bind(user.id, slot, created).run();
    else await env.DB.prepare("DELETE FROM mon_slots WHERE user_id = ? AND slot = ?").bind(user.id, slot).run();
    await restat(env, user.id, Date.now());
    return json(req, env, { ok: true });
  }

  if (path.startsWith("/mon/link/")) return linkRoute(req, env, url, path, m, user, H, body);

  /* ----- online battles ----- */
  if (path === "/mon/pvp/list" && m === "GET") {
    const now = Date.now();
    const mine = (await env.DB.prepare("SELECT b.id, b.a, b.b, b.status, b.created, ua.name AS an, ub.name AS bn FROM mon_battles b JOIN users ua ON ua.id = b.a LEFT JOIN users ub ON ub.id = b.b WHERE (b.a = ? OR b.b = ?) AND (b.status = 'live' OR ((b.status = 'open' OR b.status = 'invite') AND b.created > ?)) ORDER BY b.id DESC LIMIT 20").bind(user.id, user.id, now - OPEN_MS).all()).results;
    const open = (await env.DB.prepare("SELECT b.id, b.created, u.name, u.avatar, u.id AS uid, p.rating FROM mon_battles b JOIN users u ON u.id = b.a LEFT JOIN mon_pvp p ON p.user_id = b.a WHERE b.status = 'open' AND b.a != ? AND b.created > ? ORDER BY b.id DESC LIMIT 20").bind(user.id, now - OPEN_MS).all()).results;
    return json(req, env, {
      mine: mine.map(r => ({ id: r.id, status: r.status, made: r.a === user.id, vs: r.a === user.id ? r.bn || null : r.an, created: r.created })),
      open: open.map(r => ({ id: r.id, name: r.name, avatar: H.avUrl(url.origin, r.uid, r.avatar), rating: r.rating || 1000, created: r.created })),
      pvp: pvpOut(await pvpRow(env, user.id)),
    });
  }

  if (path === "/mon/pvp/new" && m === "POST") {
    const b = await body(), slot = int(b.slot) || 1, fid = b.friend ? String(b.friend) : null, now = Date.now();
    const waiting = (await env.DB.prepare("SELECT COUNT(*) AS n FROM mon_battles WHERE a = ? AND (status = 'open' OR status = 'invite') AND created > ?").bind(user.id, now - OPEN_MS).first()).n;
    if (waiting >= MAX_WAITING) return fail(req, env, 429, "You already have " + MAX_WAITING + " battles waiting. Cancel one first.");
    if (fid && (fid === user.id || !(await H.areFriends(env, user.id, fid)))) return fail(req, env, 403, "You can only invite your friends.");
    const G = await slotSave(env, user.id, slot), team = teamOf(G);
    if (!team.length) return fail(req, env, 422, "Save your game to the cloud first, with at least one BACemon in your party.");
    const info = { names: [user.name, ""], looks: [lookOf(G), {}] };
    const r = await env.DB.prepare("INSERT INTO mon_battles (a, b, status, created, state, info) VALUES (?, ?, ?, ?, ?, ?)").bind(user.id, fid, fid ? "invite" : "open", now, JSON.stringify({ teamA: team }), JSON.stringify(info)).run();
    if (Math.random() < 0.1) await env.DB.prepare("DELETE FROM mon_battles WHERE (status IN ('open', 'invite') AND created < ?) OR (status = 'done' AND created < ?)").bind(now - OPEN_MS * 3, now - 7 * 864e5).run();   // tidy up
    return json(req, env, { id: r.meta.last_row_id });
  }

  if (path === "/mon/pvp/join" && m === "POST") {
    const b = await body(), id = int(b.id), slot = int(b.slot) || 1, now = Date.now();
    const row = await env.DB.prepare("SELECT * FROM mon_battles WHERE id = ?").bind(id).first();
    if (!row || row.created < now - OPEN_MS || !(row.status === "open" ? row.a !== user.id : row.status === "invite" && row.b === user.id)) return fail(req, env, 404, "That battle isn’t open any more.");
    const G = await slotSave(env, user.id, slot), teamB = teamOf(G);
    if (!teamB.length) return fail(req, env, 422, "Save your game to the cloud first, with at least one BACemon in your party.");
    const teamA = (J(row.state, {}) || {}).teamA || [];
    if (!teamA.length) return fail(req, env, 404, "That battle isn’t open any more.");
    const info = J(row.info, {}); info.names[1] = user.name; info.looks[1] = lookOf(G);
    const st = B.start({ kind: "trainer", party: teamA, foe: teamB, trainer: { name: user.name } });
    st.pvp = true; st.names = info.names; st.took = new Set();
    st.sides[0].act = Math.max(0, teamA.findIndex(x => x.hp > 0)); st.sides[1].act = Math.max(0, teamB.findIndex(x => x.hp > 0));
    const ev = [{ t: "text", s: info.names[0] + " sent out " + B.name(B.act(st, 0)) + "!" }, { t: "send", side: 0, idx: st.sides[0].act, hp: B.act(st, 0).hp },
      { t: "text", s: info.names[1] + " sent out " + B.name(B.act(st, 1)) + "!" }, { t: "send", side: 1, idx: st.sides[1].act, hp: B.act(st, 1).hp }];
    const r = await env.DB.prepare("UPDATE mon_battles SET b = ?, status = 'live', state = ?, info = ?, rev = 1, log = ?, deadline = ? WHERE id = ? AND (status = 'open' OR status = 'invite')")
      .bind(user.id, saveState(st), JSON.stringify(info), JSON.stringify({ rev: 1, ev }), now + TURN_MS, id).run();
    if (!r.meta || !r.meta.changes) return fail(req, env, 409, "Someone else joined first.");
    return json(req, env, { ok: true, id });
  }

  if (path === "/mon/pvp/cancel" && m === "POST") {   // the maker takes it back, or the friend says no
    const b = await body(), id = int(b.id);
    await env.DB.prepare("UPDATE mon_battles SET status = 'done', result = 'cancelled' WHERE id = ? AND (status = 'open' OR status = 'invite') AND (a = ? OR b = ?)").bind(id, user.id, user.id).run();
    return json(req, env, { ok: true });
  }

  if (path === "/mon/pvp/get" && m === "GET") {
    const id = int(url.searchParams.get("id")), rev = int(url.searchParams.get("rev"));
    let row = await env.DB.prepare("SELECT * FROM mon_battles WHERE id = ? AND (a = ? OR b = ?)").bind(id, user.id, user.id).first();
    if (!row) return fail(req, env, 404, "That battle is gone.");
    if (row.status === "live" && Date.now() > row.deadline) row = await advance(env, row);
    if (Number.isFinite(rev) && rev === row.rev && row.status === "live") {
      const me = row.a === user.id ? 0 : 1;
      return json(req, env, { same: true, rev: row.rev, deadline: row.deadline, now: Date.now(), theyActed: !!(me ? row.pa : row.pb) });
    }
    return json(req, env, viewFor(row, user.id));
  }

  if (path === "/mon/pvp/act" && m === "POST") {
    const b = await body(), id = int(b.id), rev = int(b.rev);
    let row = await env.DB.prepare("SELECT * FROM mon_battles WHERE id = ? AND (a = ? OR b = ?)").bind(id, user.id, user.id).first();
    if (!row || row.status !== "live") return fail(req, env, 404, "That battle is over.");
    if (rev !== row.rev) return fail(req, env, 409, "The battle moved on.", { view: viewFor(row, user.id) });
    const me = row.a === user.id ? 0 : 1, st = loadState(row), a = cleanAction(st, me, b.a);
    if (!a) return fail(req, env, 422, "You can’t do that right now.");
    const col = me ? "pb" : "pa";
    const r = await env.DB.prepare(`UPDATE mon_battles SET ${col} = ? WHERE id = ? AND rev = ? AND ${col} IS NULL`).bind(JSON.stringify(a), id, rev).run();
    if (!r.meta || !r.meta.changes) return fail(req, env, 409, "You already picked this turn.");
    row = await advance(env, await env.DB.prepare("SELECT * FROM mon_battles WHERE id = ?").bind(id).first());
    return json(req, env, viewFor(row, user.id));
  }
  return null;
}
