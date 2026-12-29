/* ==========================================================================
   life.js  |  BACLife on the server: checks finished lives, and keeps the leaderboards
   --------------------------------------------------------------------------
   The rules live in lifeengine.js, which MUST stay identical to life/engine.js (the page uses the same file).
   A life is played on the player's device. It starts with POST /life/start, which hands out the life's seed (so nobody picks a lucky one).
   When the life ends, the page sends every choice it made (POST /life/end). This Worker plays the same life again from that seed
   and keeps only what the replay says: if the choices don't add up to a finished life, nothing is saved.
   Nothing here touches Keep the Call Alive or BACopoly; only the account and the friends list are shared.
   ========================================================================== */
import LIFE from "./lifeengine.js";
import { stampLifeDone } from "./stamps.js";   // big lives go in BAC News

const MAX_ACTS = 6000;          // choices in one life (a long, busy life is around 1,000)
const MIN_MS_PER_ACT = 80;      // a real person needs at least this long per choice (stops scripts from flooding the leaderboards)
const KEEP_LIVES = 30;          // finished lives kept per player (records stay in life_stats)
const START_HOUR = 40;          // new lives per player per hour
const RUN_TTL = 60 * 864e5;     // an unfinished life can still be sent in for 60 days

export const LIFE_SCHEMA = [
  // a life that was started (seed handed out). done = 1 once it was checked and counted
  "CREATE TABLE IF NOT EXISTS life_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, seed INTEGER NOT NULL, name TEXT NOT NULL DEFAULT '', v INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS idx_life_runs_user ON life_runs (user_id, created)",
  // finished lives (id = the run's id), the newest KEEP_LIVES per player
  "CREATE TABLE IF NOT EXISTS life_lives (id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, ended INTEGER NOT NULL, name TEXT NOT NULL, age INTEGER NOT NULL, worth INTEGER NOT NULL, fol INTEGER NOT NULL, ribbon TEXT NOT NULL, sum TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS idx_life_lives_user ON life_lives (user_id, ended)",
  // each player's records (with the name and ribbon of the life that set them) and achievements, for the leaderboards
  "CREATE TABLE IF NOT EXISTS life_stats (user_id TEXT PRIMARY KEY, lives INTEGER NOT NULL DEFAULT 0, best_worth INTEGER, bw_name TEXT, bw_rb TEXT, best_age INTEGER NOT NULL DEFAULT 0, ba_name TEXT, ba_rb TEXT, best_fol INTEGER NOT NULL DEFAULT 0, bf_name TEXT, bf_rb TEXT, ach TEXT NOT NULL DEFAULT '[]', nach INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0)",
  // when each player last opened BACLife while logged in, and which version (for the admin's player list)
  "CREATE TABLE IF NOT EXISTS life_seen (user_id TEXT PRIMARY KEY, at INTEGER NOT NULL, v INTEGER NOT NULL DEFAULT 0)",
];
const J = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
const int = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : NaN; };
const ELIGIBLE = "u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL)";   // the same people every leaderboard shows
const ACH_IDS = new Set(LIFE.ACH.map(a => a[0]));

function statsOut(r) {
  if (!r) return { lives: 0, best_worth: 0, best_age: 0, best_fol: 0, ach: [], nach: 0, total: LIFE.ACH.length };
  return { lives: r.lives, best_worth: r.best_worth || 0, best_age: r.best_age, best_fol: r.best_fol, ach: J(r.ach, []), nach: r.nach, total: LIFE.ACH.length };
}
const statsRow = (env, uid) => env.DB.prepare("SELECT * FROM life_stats WHERE user_id = ?").bind(uid).first();

/* ---------- for a player's page and ⚖️ Compare (index.js /people/:id) ---------- */
export async function lifeCard(env, uid) {
  const r = await statsRow(env, uid);
  return r && r.lives ? { lives: r.lives, worth: r.best_worth || 0, age: r.best_age, fol: r.best_fol, nach: r.nach, total: LIFE.ACH.length } : null;
}

/* ---------- two accounts joined into one (index.js mergeAccounts): the kept account gets the other one's lives, records and achievements ---------- */
export async function lifeMerge(env, keep, drop) {
  const a = await statsRow(env, keep), b = await statsRow(env, drop), st = [
    env.DB.prepare("UPDATE life_runs SET user_id = ? WHERE user_id = ?").bind(keep, drop),
    env.DB.prepare("UPDATE life_lives SET user_id = ? WHERE user_id = ?").bind(keep, drop),
    env.DB.prepare("DELETE FROM life_seen WHERE user_id = ?").bind(drop),
  ];
  if (b && !a) st.push(env.DB.prepare("UPDATE life_stats SET user_id = ? WHERE user_id = ?").bind(keep, drop));
  else if (a && b) {
    const best = (x, y) => (y.v !== null && y.v !== undefined && (x.v === null || x.v === undefined || y.v > x.v) ? y : x);
    const w = best({ v: a.best_worth, n: a.bw_name, r: a.bw_rb }, { v: b.best_worth, n: b.bw_name, r: b.bw_rb }), g = best({ v: a.best_age, n: a.ba_name, r: a.ba_rb }, { v: b.best_age, n: b.ba_name, r: b.ba_rb }), f = best({ v: a.best_fol, n: a.bf_name, r: a.bf_rb }, { v: b.best_fol, n: b.bf_name, r: b.bf_rb });
    const ach = [...new Set([...J(a.ach, []), ...J(b.ach, [])])].filter(id => ACH_IDS.has(id));
    st.push(env.DB.prepare("UPDATE life_stats SET lives = ?, best_worth = ?, bw_name = ?, bw_rb = ?, best_age = ?, ba_name = ?, ba_rb = ?, best_fol = ?, bf_name = ?, bf_rb = ?, ach = ?, nach = ?, updated = ? WHERE user_id = ?")
      .bind(a.lives + b.lives, w.v, w.n, w.r, g.v, g.n, g.r, f.v, f.n, f.r, JSON.stringify(ach), ach.length, Date.now(), keep),
      env.DB.prepare("DELETE FROM life_stats WHERE user_id = ?").bind(drop));
  }
  return st;
}
// a deleted account takes its BACLife data with it (index.js DELETE /me)
export const lifeForget = (env, uid) => ["life_runs", "life_lives", "life_stats", "life_seen"].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(uid));

/* ---------- the admin's player list (index.js /admin/players?game=life) ---------- */
export async function lifeAdminPlayers(env) {
  const { results } = await env.DB.prepare("SELECT u.id, u.name, u.discord_name, u.banned, ls.at, ls.v, s.lives, s.best_age, s.nach, s.updated FROM users u LEFT JOIN life_seen ls ON ls.user_id = u.id LEFT JOIN life_stats s ON s.user_id = u.id WHERE ls.user_id IS NOT NULL OR s.user_id IS NOT NULL ORDER BY COALESCE(ls.at, s.updated, 0) DESC LIMIT 400").all();
  return { total: results.length, players: results.map(r => ({ id: r.id, name: r.name, discord: r.discord_name || null, last: r.at || r.updated || 0, cv: r.v || 0, lives: r.lives || 0, age: r.best_age || 0, nach: r.nach || 0, banned: !!r.banned })) };
}

/* ---------- leaderboards (anyone can look; cached for a minute) ---------- */
export async function lifeBoard(req, env, url, H) {
  const q = url.searchParams.get("kind"), kind = ["worth", "age", "fol", "ach", "lives"].includes(q) ? q : "worth";
  const cache = caches.default, key = new Request(url.origin + "/life/board?kind=" + kind);
  let payload = null;
  try { const hit = await cache.match(key); if (hit) payload = await hit.text(); } catch (e) {}
  if (!payload) {
    const where = { worth: "s.lives > 0 AND s.best_worth IS NOT NULL", age: "s.best_age > 0", fol: "s.best_fol > 0", ach: "s.nach > 0", lives: "s.lives > 0" }[kind];
    const order = { worth: "s.best_worth DESC", age: "s.best_age DESC, s.lives ASC", fol: "s.best_fol DESC", ach: "s.nach DESC, s.lives ASC", lives: "s.lives DESC, s.nach DESC" }[kind];
    const rows = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name AS d, s.* FROM life_stats s JOIN users u ON u.id = s.user_id WHERE ${ELIGIBLE} AND ${where} ORDER BY ${order} LIMIT 50`).all()).results;
    const pick = r => kind === "worth" ? { v: r.best_worth, ln: r.bw_name, rb: r.bw_rb } : kind === "age" ? { v: r.best_age, ln: r.ba_name, rb: r.ba_rb } : kind === "fol" ? { v: r.best_fol, ln: r.bf_name, rb: r.bf_rb } : kind === "ach" ? { v: r.nach } : { v: r.lives };
    payload = JSON.stringify({ kind, total: LIFE.ACH.length, rows: rows.map(r => ({ id: r.user_id, name: r.name, d: r.d, avatar: H.avUrl(url.origin, r.user_id, r.avatar), lives: r.lives, age: r.best_age, nach: r.nach, ...pick(r) })) });
    try { await cache.put(key, new Response(payload, { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=60" } })); } catch (e) {}
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...H.cors(req, env) } });
}

/* ---------- the routes (all need a logged-in player) ---------- */
export async function lifeRoute(req, env, ctx, url, path, m, user, H) {
  const { json, fail } = H, body = async () => { try { return await req.json(); } catch { return {}; } };

  if (path === "/life/home" && m === "GET") {
    const now = Date.now(), ver = Math.max(0, Math.min(9999, int(url.searchParams.get("v")) || 0));
    if (ver) { try { await env.DB.prepare("INSERT INTO life_seen (user_id, at, v) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET at = excluded.at, v = MAX(v, excluded.v)").bind(user.id, now, ver).run(); } catch (e) {} }
    const freq = (await env.DB.prepare("SELECT COUNT(*) AS n FROM friendships WHERE b = ? AND status = 'pending'").bind(user.id).first()).n;
    return json(req, env, { me: { id: user.id, name: user.name, avatar: H.avUrl(url.origin, user.id, user.avatar) }, stats: statsOut(await statsRow(env, user.id)), freq, admin: !!(H.isAdmin && H.isAdmin(user.id)) });
  }

  if (path === "/life/start" && m === "POST") {
    const b = await body(), name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 24);
    if (name && H.badName(name)) return fail(req, env, 422, "Please pick a different name.");
    const k = "ls:" + user.id;
    if ((await H.rateGet(env, k))?.n >= START_HOUR) return fail(req, env, 429, "That’s a lot of lives in one hour! Take a little break, then try again.");
    await H.rateHit(env, k, 3600e3);
    const seed = crypto.getRandomValues(new Uint32Array(1))[0], now = Date.now();
    const r = await env.DB.prepare("INSERT INTO life_runs (user_id, seed, name, v, created) VALUES (?, ?, ?, ?, ?)").bind(user.id, seed, name, LIFE.VERSION, now).run();
    if (Math.random() < 0.05) await env.DB.prepare("DELETE FROM life_runs WHERE done = 0 AND created < ?").bind(now - RUN_TTL).run();   // tidy up lives nobody finished
    return json(req, env, { lid: r.meta.last_row_id, seed });
  }

  if (path === "/life/end" && m === "POST") {
    const b = await body(), lid = int(b.lid), acts = b.acts;
    if (!lid || !Array.isArray(acts)) return fail(req, env, 400, "Missing the life.");
    if (acts.length > MAX_ACTS) return fail(req, env, 400, "that life is too long to check");
    const run = await env.DB.prepare("SELECT * FROM life_runs WHERE id = ? AND user_id = ?").bind(lid, user.id).first();
    if (!run) return fail(req, env, 404, "the server doesn’t have this life any more");
    if (run.done) return json(req, env, { ok: true, again: true, pb: [], stats: statsOut(await statsRow(env, user.id)) });   // already counted (the page retried after a lost answer)
    if (run.v !== LIFE.VERSION) return fail(req, env, 409, "BACLife was updated while this life was going");
    for (const a of acts) if (!Array.isArray(a) || a.length < 1 || a.length > 3 || a.some(x => typeof x !== "string" && typeof x !== "number") || String(a[0]).length > 8) return fail(req, env, 400, "that life doesn’t look right");
    const now = Date.now();
    if (now - run.created < Math.min(60000, acts.length * MIN_MS_PER_ACT)) return fail(req, env, 422, "that life went by too fast to be real");
    const rp = LIFE.replay(run.seed >>> 0, { name: run.name }, acts);
    if (rp.error) return fail(req, env, 422, "it didn’t add up (" + rp.error + ")");
    if (!rp.s.dead) return fail(req, env, 422, "that life isn’t over yet");
    if (rp.used !== acts.length) return fail(req, env, 422, "there were choices after the end");
    const sum = rp.s.sum || LIFE.summary(rp.s);
    const st = await statsRow(env, user.id), first = !st || !st.lives;
    const pb = first ? [] : [sum.worth > (st.best_worth ?? -Infinity) ? "worth" : "", sum.age > st.best_age ? "age" : "", sum.fol > st.best_fol ? "fol" : ""].filter(Boolean);
    const ach = [...new Set([...(st ? J(st.ach, []) : []), ...sum.ach])].filter(id => ACH_IDS.has(id));
    // claim the run first, so the same life can never be counted twice (even if the page sends it twice at once)
    const claim = await env.DB.prepare("UPDATE life_runs SET done = 1 WHERE id = ? AND done = 0").bind(lid).run();
    if (!claim.meta || !claim.meta.changes) return json(req, env, { ok: true, again: true, pb: [], stats: statsOut(await statsRow(env, user.id)) });
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO life_lives (id, user_id, ended, name, age, worth, fol, ribbon, sum) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(lid, user.id, now, sum.name, sum.age, sum.worth, sum.fol, sum.ribbon, JSON.stringify(sum)),
      // records keep the name and ribbon of the life that set them (in an UPDATE, every CASE reads the old row, so each pair stays together)
      env.DB.prepare(`INSERT INTO life_stats (user_id, lives, best_worth, bw_name, bw_rb, best_age, ba_name, ba_rb, best_fol, bf_name, bf_rb, ach, nach, updated) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET lives = lives + 1,
          best_worth = CASE WHEN best_worth IS NULL OR excluded.best_worth > best_worth THEN excluded.best_worth ELSE best_worth END,
          bw_name = CASE WHEN best_worth IS NULL OR excluded.best_worth > best_worth THEN excluded.bw_name ELSE bw_name END,
          bw_rb = CASE WHEN best_worth IS NULL OR excluded.best_worth > best_worth THEN excluded.bw_rb ELSE bw_rb END,
          best_age = MAX(best_age, excluded.best_age),
          ba_name = CASE WHEN excluded.best_age > best_age THEN excluded.ba_name ELSE ba_name END,
          ba_rb = CASE WHEN excluded.best_age > best_age THEN excluded.ba_rb ELSE ba_rb END,
          best_fol = MAX(best_fol, excluded.best_fol),
          bf_name = CASE WHEN excluded.best_fol > best_fol THEN excluded.bf_name ELSE bf_name END,
          bf_rb = CASE WHEN excluded.best_fol > best_fol THEN excluded.bf_rb ELSE bf_rb END,
          ach = excluded.ach, nach = excluded.nach, updated = excluded.updated`)
        .bind(user.id, sum.worth, sum.name, sum.ribbon, sum.age, sum.name, sum.ribbon, sum.fol, sum.name, sum.ribbon, JSON.stringify(ach), ach.length, now),
      env.DB.prepare("DELETE FROM life_lives WHERE user_id = ? AND id NOT IN (SELECT id FROM life_lives WHERE user_id = ? ORDER BY ended DESC LIMIT " + KEEP_LIVES + ")").bind(user.id, user.id),
    ]);
    await stampLifeDone(env, user.id, st, sum);
    return json(req, env, { ok: true, pb, sum, stats: statsOut(await statsRow(env, user.id)) });
  }

  if (path === "/life/lives" && m === "GET") {   // your newest finished lives (that the server checked)
    const rows = (await env.DB.prepare("SELECT id, ended, sum FROM life_lives WHERE user_id = ? ORDER BY ended DESC LIMIT " + KEEP_LIVES).bind(user.id).all()).results;
    return json(req, env, { lives: rows.map(r => ({ id: r.id, ended: r.ended, sum: J(r.sum, null) })) });
  }
  return null;
}
