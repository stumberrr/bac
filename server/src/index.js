/* ==========================================================================
   BAC backend: Discord login, cloud saves, leaderboards, profiles.
   Runs on Cloudflare Workers (free plan) with a D1 database. No dependencies.
   Players log in with Discord; the game keeps the session token in the browser
   and sends it as "Authorization: Bearer <token>" (no cookies, so it works on
   phones and Safari, which block cross-site cookies).
   ========================================================================== */

import BACMigrate from "./migrate.js";
import BACFG from "./fgames.js";   // same file as call/js/fgames.js: the rules of the friend games
import { POLY_SCHEMA, polyUpgrade, polyRoute, polyBoard, polyCard, polyVs, polyRivals } from "./poly.js";   // BACopoly online games (its rules: polyengine.js = poly/engine.js)
import { LIFE_SCHEMA, lifeRoute, lifeBoard, lifeCard, lifeAdminPlayers, lifeMerge, lifeForget } from "./life.js";   // BACLife: checks finished lives, leaderboards (its rules: lifeengine.js = life/engine.js)
import { MON_SCHEMA, monUpgrade, monRoute, monBoard, monCard, monAdminPlayers, monAdminSaves, monMerge, monAfterMerge, monForget } from "./mon.js";
import { STAMP_SCHEMA, stampUpgrade, stampRoute, stampMerge, stampForget, stampKtcaSave, stampCard } from "./stamps.js";   // the BAC Stamp Book, the daily golden bagels, BAC News (stamps.js; the catalog is stampdata.js = shared/stampdata.js)   // BACemon: cloud saves, leaderboards, online battles (its rules: mon/battle.js = server/src/mon/battle.js)
import { BB_SCHEMA, bbUpgrade, bbRoute } from "./betterbac.js";   // 📞 BetterBAC: the BAC call tracker's reports, leaderboards and stats (betterbac.js)
import SD from "./stampdata.js";   // the stamps (shared/stampdata.js): their names, for the admin tools
import BACSaves from "./savecmp.js";   // same file as call/js/savecmp.js: which of two saves is further ahead   // the same file the game uses (call/js/migrate.js): rebalances old saves once

const DAY = 864e5;
const SESSION_DAYS = 90;
const MAX_SAVE_CHARS = 150000;      // a normal save is a few KB; this just blocks abuse
const MAX_GOOGLE = 3;               // Google logins per account (one school, one personal, one spare)
const NAME_GAP_MS = 20000;          // one name change per 20 s
const MIN_SAVE_GAP_MS = 10000;      // one upload per 10 s per player
const BOARDS = {                    // board name -> column in the saves table
  tot: "all_tot", best: "best", leg: "leg", ach: "ach", boss: "boss_w", play: "play",
};

/* ---------- small helpers ---------- */
const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const randToken = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
async function sha256(s) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map(b => b.toString(16).padStart(2, "0")).join(""); }
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
function safeEqual(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

function allowedOrigins(env) { return [env.SITE_ORIGIN, "http://localhost:8000", "http://127.0.0.1:8000"].filter(Boolean); }
function corsHeaders(req, env) {
  const o = req.headers.get("Origin");
  const h = { "Vary": "Origin" };
  if (o && (allowedOrigins(env).includes(o) || new URL(req.url).pathname.startsWith("/bb/"))) {   // (BetterBAC's data is public and its reports use a key, not a login, so any page may ask)
    h["Access-Control-Allow-Origin"] = o;
    h["Access-Control-Allow-Methods"] = "GET,PUT,POST,DELETE,OPTIONS";
    h["Access-Control-Allow-Headers"] = "Authorization,Content-Type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}
const json = (req, env, obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", ...corsHeaders(req, env), ...extra } });
const fail = (req, env, status, error, extra = {}) => json(req, env, { error, ...extra }, status);

/* ---------- auth ---------- */
async function authUser(req, env) {
  const m = /^Bearer (\S+)$/.exec(req.headers.get("Authorization") || "");
  if (!m) return null;
  const hash = await sha256(m[1]);
  return await env.DB.prepare(
    "SELECT u.id, u.name, u.avatar, u.public, u.banned, u.discord_id, u.discord_name, u.discord_display, u.name_custom, u.name_changed FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires > ? AND u.banned = 0"
  ).bind(hash, Date.now()).first();
}
const isAdmin = (env, id) => (env.ADMIN_IDS || "").split(",").map(s => s.trim()).filter(Boolean).includes(id);

function discordAvatar(u) {
  if (u.avatar) return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64`;
  const idx = Number((BigInt(u.id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}

/* ---------- accounts ----------
   One account (a row in `users`) can have ONE Discord and up to MAX_GOOGLE Google logins (rows in `identities`).
   Name and picture default to Discord's. A player can also pick their own unique name. The tables are created and
   upgraded automatically the first time the Worker runs, so there is no manual SQL step. */
let schemaReady = null;
function ensureSchema(env) {
  if (!schemaReady) schemaReady = (async () => {
    const cols = (await env.DB.prepare("PRAGMA table_info(users)").all()).results.map(c => c.name), had = cols.includes("discord_id");
    for (const [c, def] of [["discord_id", "TEXT"], ["discord_name", "TEXT"], ["discord_display", "TEXT"], ["discord_avatar", "TEXT"], ["name_custom", "INTEGER NOT NULL DEFAULT 0"], ["name_changed", "INTEGER NOT NULL DEFAULT 0"], ["avatar_pref", "INTEGER"]])
      if (!cols.includes(c)) { try { await env.DB.prepare(`ALTER TABLE users ADD COLUMN ${c} ${def}`).run(); } catch { /* another request added it first */ } }
    const icols = (await env.DB.prepare("PRAGMA table_info(identities)").all()).results.map(c => c.name);
    if (icols.length && !icols.includes("pw")) { try { await env.DB.prepare("ALTER TABLE identities ADD COLUMN pw TEXT").run(); } catch { /* another request added it first */ } }
    await env.DB.batch([
      env.DB.prepare("CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS identities (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, provider TEXT NOT NULL, sub TEXT NOT NULL, email TEXT, picture TEXT, created INTEGER NOT NULL, UNIQUE (provider, sub))"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_identities_user ON identities (user_id)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS arcade (game TEXT NOT NULL, user_id TEXT NOT NULL, score INTEGER NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (game, user_id))"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_arcade_top ON arcade (game, score DESC)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS suggestions (id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL, user_id TEXT, name TEXT, kind TEXT, contact TEXT, text TEXT NOT NULL, emailed INTEGER NOT NULL DEFAULT 0)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS friendships (a TEXT NOT NULL, b TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (a, b))"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_friend_b ON friendships (b)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS fgames (id INTEGER PRIMARY KEY AUTOINCREMENT, game TEXT NOT NULL, p0 TEXT NOT NULL, p1 TEXT NOT NULL, state TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', created INTEGER NOT NULL, moved INTEGER NOT NULL, note TEXT)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS mayor_votes (day TEXT NOT NULL, user_id TEXT NOT NULL, cand TEXT NOT NULL, PRIMARY KEY (day, user_id))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS mayor_days (day TEXT PRIMARY KEY, mayor TEXT NOT NULL DEFAULT '', last TEXT, info TEXT)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS ctrades (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, give TEXT NOT NULL, want TEXT NOT NULL, f INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, moved INTEGER NOT NULL, day TEXT)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS fwagers (game_id INTEGER PRIMARY KEY, creator TEXT NOT NULL, kind TEXT NOT NULL, amt INTEGER NOT NULL DEFAULT 0, tier INTEGER NOT NULL DEFAULT 0, foil INTEGER NOT NULL DEFAULT 0, c0 TEXT, c1 TEXT, state TEXT NOT NULL DEFAULT 'offer', late0 INTEGER NOT NULL DEFAULT 0, late1 INTEGER NOT NULL DEFAULT 0, day TEXT, created INTEGER NOT NULL, started INTEGER, result TEXT)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS cards (user_id TEXT NOT NULL, card TEXT NOT NULL, foil INTEGER NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, card, foil))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS cardw (user_id TEXT PRIMARY KEY, tokens INTEGER NOT NULL DEFAULT 0, daily_day TEXT NOT NULL DEFAULT '', packs INTEGER NOT NULL DEFAULT 0, pity INTEGER NOT NULL DEFAULT 0, gday TEXT NOT NULL DEFAULT '', gtok INTEGER NOT NULL DEFAULT 0)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS card_ach (user_id TEXT NOT NULL, ach TEXT NOT NULL, PRIMARY KEY (user_id, ach))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS impeach (term TEXT PRIMARY KEY, hits INTEGER NOT NULL DEFAULT 0, done TEXT)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS impeach_user (term TEXT NOT NULL, user_id TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (term, user_id, day))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS mayor_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_fgames_p0 ON fgames (p0)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_fgames_p1 ON fgames (p1)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS frecord (a TEXT NOT NULL, b TEXT NOT NULL, game TEXT NOT NULL, aw INTEGER NOT NULL DEFAULT 0, bw INTEGER NOT NULL DEFAULT 0, dr INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b, game))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, sug_id INTEGER, kind TEXT NOT NULL, quote TEXT, msg TEXT NOT NULL, need INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_notices_user ON notices (user_id, seen)"),
      env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_notices_once ON notices (sug_id, kind) WHERE sug_id IS NOT NULL AND kind != 'custom'"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS avatars (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS progress_log (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, t INTEGER NOT NULL, play REAL, all_tot REAL, leg INTEGER, ach INTEGER, resets INTEGER, st INTEGER, clicks INTEGER, nodes INTEGER, games INTEGER, medals INTEGER)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_progress_user ON progress_log (user_id, t)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS daily (user_id TEXT PRIMARY KEY, day TEXT NOT NULL, total INTEGER NOT NULL DEFAULT 0)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS gifts (sender TEXT NOT NULL, receiver TEXT NOT NULL, day TEXT NOT NULL, cday TEXT, PRIMARY KEY (sender, receiver, day))"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_gifts_rx ON gifts (receiver, cday)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS challenges (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, stat TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, start INTEGER, endt INTEGER, a0 REAL, b0 REAL, ac REAL, bc REAL, af INTEGER NOT NULL DEFAULT 0, bf INTEGER NOT NULL DEFAULT 0, winner TEXT)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_ch_a ON challenges (a, status)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_ch_b ON challenges (b, status)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS ktca_hold (user_id TEXT PRIMARY KEY, hdata TEXT, hat INTEGER NOT NULL DEFAULT 0, hfirst INTEGER NOT NULL DEFAULT 0, hbase REAL NOT NULL DEFAULT 0, hclaim REAL NOT NULL DEFAULT 0, hcut INTEGER NOT NULL DEFAULT 0)"),   // Keep the Call Alive saves that jumped (see jumpCheck)
      env.DB.prepare("CREATE TABLE IF NOT EXISTS save_backups (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL, why TEXT)"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS playtime (user_id TEXT NOT NULL, game TEXT NOT NULL, ms INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0, sessions INTEGER NOT NULL DEFAULT 0, first INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, game))"),
      env.DB.prepare("CREATE TABLE IF NOT EXISTS play_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, start INTEGER NOT NULL, last INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0, ktca INTEGER NOT NULL DEFAULT 0, poly INTEGER NOT NULL DEFAULT 0, life INTEGER NOT NULL DEFAULT 0, mon INTEGER NOT NULL DEFAULT 0, cur TEXT)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_ps_user ON play_sessions (user_id, last)"),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_ps_last ON play_sessions (last)"),
      ...POLY_SCHEMA.map(q => env.DB.prepare(q)),
      ...LIFE_SCHEMA.map(q => env.DB.prepare(q)),
      ...MON_SCHEMA.map(q => env.DB.prepare(q)),
      ...STAMP_SCHEMA.map(q => env.DB.prepare(q)),
      ...BB_SCHEMA.map(q => env.DB.prepare(q)),
    ]);
    if (!had) await env.DB.batch([   // every account that existed before this update was a Discord account whose id is the Discord id
      env.DB.prepare("UPDATE users SET discord_id = id, discord_display = name, discord_avatar = avatar WHERE discord_id IS NULL"),
      env.DB.prepare("INSERT OR IGNORE INTO identities (user_id, provider, sub, created) SELECT id, 'discord', id, created FROM users"),
    ]);
    await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_discord ON users (discord_id)").run();
    await polyUpgrade(env);
    await monUpgrade(env);
    await stampUpgrade(env);
    await bbUpgrade(env);
    const scols = (await env.DB.prepare("PRAGMA table_info(suggestions)").all()).results.map(c => c.name);
    if (!scols.includes("hidden")) { try { await env.DB.prepare("ALTER TABLE suggestions ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0").run(); } catch { /* another request added it first */ } }
    if (!scols.includes("game")) { try { await env.DB.prepare("ALTER TABLE suggestions ADD COLUMN game TEXT").run(); } catch { /* another request added it first */ } }   // 'poly' = BACopoly, 'life' = BACLife; empty = Keep the Call Alive
    await seedNotices(env);
  })().catch(e => { schemaReady = null; throw e; });
  return schemaReady;
}


/* ---------- notices: "we saw your suggestion #N and fixed/added it" ----------
   A notice quotes the player's own suggestion back to them and is shown once, the next time they load the game while logged in.
   `need` is the game feature level the player's page must have (FEATURE in config.js) before the notice shows, so a notice for
   something that is not live yet waits until the page they load actually has it. Admins create notices from the in-game
   🛠 Admin panel (POST /admin/notice); the ones below were written for suggestions that were answered before the system existed. */
const NOTICE_KINDS = { fixed: "Fixed", added: "Added", thanks: "Seen", declined: "Declined", custom: "Reply" };
const SEEDS = [   // [suggestion id, who sent it (user id, "" = anyone), text must contain, kind, feature level, message]
  [14, "724707771190214756", "", "fixed", 3, "The warning always shows now. Every time the game thinks you might be using an autoclicker you get a warning and some free clicks first, and nobody loses commitment without seeing it."],
  [13, "724707771190214756", "", "fixed", 3, "The autoclicker detection was rewritten. Fast clicking, drag clicking, trackpads and phones are no longer flagged. It only reacts to things no human can do, like perfect robot timing."],
  [5, "724707771190214756", "", "added", 4, "Lurk Mode is in! Open Settings and turn it on: no call-ending events, no bagels, no stability drain, and you can still click and buy upgrades. It earns a lot less, and it won’t count toward the 7-minute no-click achievement. The game can also pause when you switch tabs now."],
  [11, "", "trivia", "added", 5, "Answering trivia correctly now says “Stumberr Approved”, with the voice line to match."],
];
async function seedNotices(env) {
  const now = Date.now();
  await env.DB.batch(SEEDS.map(([id, uid, has, kind, need, msg]) => env.DB.prepare(
    "INSERT OR IGNORE INTO notices (user_id, sug_id, kind, quote, msg, need, created) SELECT user_id, id, ?, substr(text, 1, 300), ?, ?, ? FROM suggestions WHERE id = ? AND user_id IS NOT NULL AND (? = '' OR user_id = ?) AND (? = '' OR lower(text) LIKE '%' || ? || '%')"
  ).bind(kind, msg, need, now, id, uid, uid, has, has)));
}
const GAMES_SUG = ["poly", "life", "mon"];   // the games (besides Keep the Call Alive) whose suggestions and replies are kept apart
const GAME_NAME = { poly: "BACopoly", life: "BACLife", mon: "BACemon" };
async function noticesGet(req, env, url, user) {
  const lvl = Math.max(0, parseInt(url.searchParams.get("v"), 10) || 0);
  const game = GAMES_SUG.includes(url.searchParams.get("game")) ? url.searchParams.get("game") : "ktca";
  const { results } = await env.DB.prepare("SELECT id, sug_id, kind, quote, msg, created FROM notices WHERE user_id = ? AND seen = 0 AND need <= ? AND COALESCE((SELECT s.game FROM suggestions s WHERE s.id = notices.sug_id), 'ktca') = ? ORDER BY id LIMIT 10").bind(user.id, lvl, game).all();
  return json(req, env, { notices: results.map(n => ({ id: n.id, sug: n.sug_id, kind: n.kind, label: NOTICE_KINDS[n.kind] || "Reply", quote: n.quote || "", msg: n.msg, created: n.created })) });
}
async function noticesSeen(req, env, user) {
  const b = await req.json().catch(() => ({})), ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Number.isInteger).slice(0, 20);
  if (ids.length) await env.DB.prepare(`UPDATE notices SET seen = 1 WHERE user_id = ? AND id IN (${ids.map(() => "?").join(",")})`).bind(user.id, ...ids).run();
  return json(req, env, { ok: true });
}
async function adminSuggestions(req, env, user, url) {
  if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
  const all = url.searchParams.get("hidden") === "1";
  const { results } = await env.DB.prepare("SELECT s.id, s.created, s.user_id, s.name, s.kind, s.text, s.hidden, s.game, (SELECT group_concat(n.kind) FROM notices n WHERE n.sug_id = s.id) AS sent FROM suggestions s " + (all ? "" : "WHERE s.hidden = 0 ") + "ORDER BY s.id DESC LIMIT 60").all();
  const held = (await env.DB.prepare("SELECT COUNT(*) AS n FROM ktca_hold h JOIN users u ON u.id = h.user_id WHERE h.hfirst > 0").first()).n;   // Keep the Call Alive saves waiting for a look (👥 Players)
  return json(req, env, { held, suggestions: results.map(r => ({ id: r.id, created: r.created, user: r.user_id, name: r.name, kind: r.kind, text: r.text, hidden: !!r.hidden, game: r.game || "ktca", sent: r.sent ? r.sent.split(",") : [] })) });
}
async function adminPlayers(req, env, user, url) {      // when each player last synced their game (the closest thing we have to "last played")
  if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
  if (url && url.searchParams.get("game") === "life") return json(req, env, await lifeAdminPlayers(env));
  if (url && url.searchParams.get("game") === "mon") return json(req, env, await monAdminPlayers(env));   // BACemon: when they last opened it logged in (and which version), and how far along they are   // BACLife: when they last opened it logged in (and which version), and their lives
  if (url && url.searchParams.get("game") === "poly") {   // BACopoly: when they last opened it logged in (and which version), and their online record
    const { results } = await env.DB.prepare("SELECT u.id, u.name, u.discord_name, u.banned, ps.at, ps.v, p.games, p.wins, p.rating FROM users u LEFT JOIN poly_seen ps ON ps.user_id = u.id LEFT JOIN poly_stats p ON p.user_id = u.id WHERE ps.user_id IS NOT NULL OR p.user_id IS NOT NULL ORDER BY COALESCE(ps.at, p.updated, 0) DESC LIMIT 400").all();
    return json(req, env, { total: results.length, players: results.map(r => ({ id: r.id, name: r.name, discord: r.discord_name || null, last: r.at || 0, cv: r.v || 0, games: r.games || 0, wins: r.wins || 0, rating: r.rating || 0, banned: !!r.banned })) });
  }
  const { results } = await env.DB.prepare("SELECT u.id, u.name, u.discord_name, u.created, u.banned, s.updated, s.play, s.all_tot, json_extract(s.data, '$.cv') AS cv, h.hfirst, h.hat, h.hbase, h.hclaim, h.hcut FROM users u LEFT JOIN saves s ON s.user_id = u.id LEFT JOIN ktca_hold h ON h.user_id = u.id ORDER BY h.hfirst > 0 DESC, s.updated IS NULL, s.updated DESC, u.created DESC LIMIT 400").all();
  return json(req, env, { total: results.length, players: results.map(r => ({ id: r.id, name: r.name, discord: r.discord_name || null, joined: r.created, last: r.updated || 0, play: r.play || 0, tot: r.all_tot || 0, cv: Number(r.cv) || 0, banned: !!r.banned,
    ...(r.hfirst > 0 ? { held: { first: r.hfirst, at: r.hat, from: r.hbase, to: r.hclaim } } : {}), ...(r.hcut && Date.now() - r.hcut < HOLD_CUT_MS ? { cut: r.hcut } : {}) })) });
}
/* ---------- ⏱ play time and play sessions: every BAC game pings about every 2 minutes while it's open, on screen and being played ----------
   The time between two pings counts if it's under PLAY_GAP (so a hidden, closed or idle tab stops counting); "fresh" means the game just
   came back on screen, so the gap before it doesn't count. A session is one sitting: it ends after SESSION_GAP with no pings from ANY game,
   and it remembers how much of it went to each game. Two tabs open at once still only count once (each ping adds the time since the last one). */
const PLAY_GAMES = ["ktca", "poly", "life", "mon"], PLAY_GAP = 5 * 60000, SESSION_GAP = 15 * 60000;
async function presence(req, env, user) {
  let b = {}; try { b = await req.json(); } catch { /* empty body */ }
  const game = PLAY_GAMES.includes(b.game) ? b.game : null; if (!game) return fail(req, env, 400, "Unknown game.");
  const now = Date.now(), fresh = b.fresh ? 1 : 0;
  const ses = await env.DB.prepare("SELECT id, last FROM play_sessions WHERE user_id = ?1 ORDER BY last DESC LIMIT 1").bind(user.id).first();
  const add = `CASE WHEN ?4 = 0 AND ?3 - last BETWEEN 1 AND ${PLAY_GAP} THEN ?3 - last ELSE 0 END`;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO playtime (user_id, game, ms, last, sessions, first) VALUES (?1, ?2, 0, ?3, 1, ?3)
      ON CONFLICT(user_id, game) DO UPDATE SET ms = ms + ${add}, sessions = sessions + CASE WHEN ?3 - last > ${SESSION_GAP} THEN 1 ELSE 0 END, last = MAX(last, ?3)`).bind(user.id, game, now, fresh),
    !ses || now - ses.last > SESSION_GAP
      ? env.DB.prepare("INSERT INTO play_sessions (user_id, start, last, cur) VALUES (?1, ?3, ?3, ?2)").bind(user.id, game, now)
      : env.DB.prepare(`UPDATE play_sessions SET ms = ms + ${add}, ${game} = ${game} + ${add}, last = MAX(last, ?3), cur = ?2 WHERE id = ?1`).bind(ses.id, game, now, fresh),
  ]);
  return json(req, env, { ok: true });
}
/* Admins (the hub's 🛠 Activity window): everyone's recent play sessions (how long, and how much of it went to each game),
   when they last played each game, and their total time. Keep the Call Alive and BACemon keep their own play time in the save,
   so those totals go back to day one; everything else counts from when the pings started. */
async function adminActivity(req, env, user, url) {
  if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
  const now = Date.now(), q = async sql => { try { return (await env.DB.prepare(sql).all()).results; } catch { return []; } };
  try { await env.DB.prepare("DELETE FROM play_sessions WHERE last < ?1").bind(now - 180 * 864e5).run(); } catch { /* keep going */ }
  const [users, play, ktca, monSeen, monStats, lifeSeen, lifeStats, polySeen, polyStats, first, sess] = await Promise.all([
    q("SELECT id, name, discord_name, avatar, banned, created FROM users"),
    q("SELECT user_id, game, ms, last, sessions FROM playtime"),
    q("SELECT user_id, updated, play FROM saves"),
    q("SELECT user_id, at FROM mon_seen"), q("SELECT user_id, play_ms, updated FROM mon_stats"),
    q("SELECT user_id, at FROM life_seen"), q("SELECT user_id, updated FROM life_stats"),
    q("SELECT user_id, at FROM poly_seen"), q("SELECT user_id, updated FROM poly_stats"),
    q("SELECT MIN(start) AS t FROM play_sessions"),
    q(`SELECT user_id, start, last, ms, ktca, poly, life, mon, cur FROM play_sessions WHERE last > ${now - 120 * 864e5} ORDER BY last DESC LIMIT 20000`),
  ]);
  const P = {}, g = (id, k) => { const u = P[id] || (P[id] = {}); return u[k] || (u[k] = { last: 0, ms: 0, n: 0 }); };
  const seen = (rows, k, col) => { for (const r of rows) { const o = g(r.user_id, k); o.last = Math.max(o.last, r[col] || 0); } };
  for (const r of play) { if (!PLAY_GAMES.includes(r.game)) continue; const o = g(r.user_id, r.game); o.last = Math.max(o.last, r.last || 0); o.ms = Math.max(o.ms, r.ms || 0); o.n = r.sessions || 0; }
  for (const r of ktca) { const o = g(r.user_id, "ktca"); o.last = Math.max(o.last, r.updated || 0); o.ms = Math.max(o.ms, Math.round((r.play || 0) * 1000)); }
  for (const r of monStats) { const o = g(r.user_id, "mon"); o.last = Math.max(o.last, r.updated || 0); o.ms = Math.max(o.ms, r.play_ms || 0); }
  seen(monSeen, "mon", "at"); seen(lifeSeen, "life", "at"); seen(lifeStats, "life", "updated"); seen(polySeen, "poly", "at"); seen(polyStats, "poly", "updated");
  // each player's 15 newest sessions: [start, end, ms, ktca ms, poly ms, life ms, mon ms, the game they were last in]
  const S = {};
  for (const r of sess) { const l = S[r.user_id] || (S[r.user_id] = []); if (l.length < 15) l.push([r.start, r.last, r.ms, r.ktca, r.poly, r.life, r.mon, r.cur || ""]); if (!P[r.user_id]) P[r.user_id] = {}; }
  const players = users.filter(u => P[u.id]).map(u => ({ id: u.id, name: u.name, discord: u.discord_name || null, avatar: avUrl(url.origin, u.id, u.avatar), banned: !!u.banned, joined: u.created || 0, g: P[u.id], s: S[u.id] || [] }));
  return json(req, env, { now, since: (first[0] && first[0].t) || 0, gap: SESSION_GAP, players });
}
async function adminHide(req, env, user) {      // hide (or unhide) a suggestion from the admin list. The player is told nothing.
  if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
  const b = await req.json().catch(() => ({})), id = parseInt(b.suggestion, 10);
  if (!id) return fail(req, env, 400, "Need a suggestion number.");
  await env.DB.prepare("UPDATE suggestions SET hidden = ? WHERE id = ?").bind(b.hidden === false ? 0 : 1, id).run();
  return json(req, env, { ok: true });
}
async function adminNotice(req, env, user) {
  if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
  const b = await req.json().catch(() => ({})), id = parseInt(b.suggestion, 10), kind = String(b.status || "");
  if (!id || !NOTICE_KINDS[kind]) return fail(req, env, 400, "Need a suggestion number and a status (fixed, added, thanks or custom).");
  const sg = await env.DB.prepare("SELECT id, user_id, text, game, contact FROM suggestions WHERE id = ?").bind(id).first();
  if (sg && !sg.user_id && sg.game === "bb" && sg.contact) sg.user_id = sg.contact;   // BetterBAC: the reply shows up in BetterBAC for that Discord account
  if (!sg || !sg.user_id) return fail(req, env, 404, "No suggestion with that number.");
  const note = String(b.note || "").replace(/\r/g, "").trim().slice(0, 500);
  if (kind === "custom" && !note) return fail(req, env, 400, "Write the reply first.");
  const msg = note || { fixed: "This has been fixed. Thank you for reporting it!", added: "This has been added to the game. Thank you for the idea!", thanks: "We read this and it’s on the list. Thank you!", declined: "We read this, and it isn’t something we’re going to add right now. Thank you for taking the time to send it!" }[kind];
  const gift = sg.game === "poly" && (kind === "added" || kind === "fixed") ? (kind === "added" ? 200 : 100) : 0;   // BACopoly says thanks in coins (Keep the Call Alive pays income when the pop-up is closed)
  const r = await env.DB.prepare("INSERT OR IGNORE INTO notices (user_id, sug_id, kind, quote, msg, need, created) VALUES (?, ?, ?, ?, ?, 0, ?)").bind(sg.user_id, id, kind, sg.text.slice(0, 300), gift ? msg + " 🎁 +" + gift + " BACopoly coins as a thank-you." : msg, Date.now()).run();
  if (gift && r.meta && r.meta.changes) await env.DB.prepare("INSERT INTO poly_prof (user_id, coins, updated) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET coins = coins + excluded.coins").bind(sg.user_id, gift, Date.now()).run();
  return json(req, env, { ok: true, sent: !!(r.meta && r.meta.changes), already: !(r.meta && r.meta.changes) });
}

const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._'\-]{1,18}[\p{L}\p{N}]$/u;
const BAD_WORDS = /(fuck|shit|bitch|cunt|nigg|fagg|rape|nazi|hitler|whore|slut|dick|cock|pussy|porn)/i;
function cleanName(raw) {
  const n = String(raw ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!NAME_RE.test(n)) return { error: "Names are 3 to 20 letters, numbers, spaces or . _ ' -" };
  if (BAD_WORDS.test(n.replace(/[\s._'\-0-9]/g, ""))) return { error: "Please pick a different name." };
  return { name: n };
}
const newUserId = () => "9" + [...crypto.getRandomValues(new Uint8Array(18))].map(b => b % 10).join("");   // 19 digits, never collides with a Discord id for decades
async function provisionalName(env) {
  for (let i = 0; i < 8; i++) { const n = "Player" + (1000 + Math.floor(Math.random() * 9000)); if (!await env.DB.prepare("SELECT 1 FROM users WHERE lower(name) = lower(?)").bind(n).first()) return n; }
  return "Player" + Date.now().toString().slice(-8);
}
const findIdentity = (env, provider, sub) => env.DB.prepare("SELECT id, user_id FROM identities WHERE provider = ? AND sub = ?").bind(provider, String(sub)).first();

/** Recomputes the name and picture shown to others.
 *  Picture: the player's own upload if there is one; else the Google picture they chose; else the picture of the login they FIRST signed up with. */
async function refreshProfile(env, uid) {
  const u = await env.DB.prepare("SELECT discord_id, discord_display, discord_avatar, name_custom, name, avatar_pref FROM users WHERE id = ?").bind(uid).first(); if (!u) return;
  const ids = (await env.DB.prepare("SELECT id, provider, picture FROM identities WHERE user_id = ? ORDER BY id").bind(uid).all()).results;
  const custom = await env.DB.prepare("SELECT updated FROM avatars WHERE user_id = ?").bind(uid).first();
  const pic = x => x.provider === "discord" ? (u.discord_id && u.discord_avatar ? u.discord_avatar : "") : (x.picture || "");
  const pref = ids.find(x => x.id === u.avatar_pref && x.provider === "google" && x.picture), first = ids.find(x => pic(x));
  const avatar = custom ? "custom:" + custom.updated : pref ? pref.picture : first ? pic(first) : (u.discord_id && u.discord_avatar) || "";
  const name = !u.name_custom && u.discord_id && u.discord_display ? u.discord_display : u.name;
  await env.DB.prepare("UPDATE users SET name = ?, avatar = ? WHERE id = ?").bind(name, avatar, uid).run();
}
/** Pictures are served by this Worker (not straight from Discord/Google), so they still show on networks that block those sites. */
const avHash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) >>> 0; return h.toString(36); };
const avUrl = (origin, id, avatar) => avatar ? `${origin}/avatar/${id}?v=${avHash(avatar)}` : "";
const AV_HOST = /^https:\/\/([a-z0-9-]+\.)*(discordapp\.com|discord\.com|googleusercontent\.com)\//i;
async function avatarImage(req, env, ctx, id) {
  const origin = new URL(req.url).origin, key = new Request(origin + "/avatar/" + id + "?v=" + (new URL(req.url).searchParams.get("v") || "")), cache = caches.default;
  const hit = await cache.match(key); if (hit) return hit;
  const u = await env.DB.prepare("SELECT avatar FROM users WHERE id = ? AND banned = 0").bind(id).first();
  if (!u || !u.avatar) return new Response("", { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
  let res;
  if (u.avatar.startsWith("custom:")) {
    const r = await env.DB.prepare("SELECT data FROM avatars WHERE user_id = ?").bind(id).first(); if (!r) return new Response("", { status: 404 });
    res = new Response(Uint8Array.from(atob(r.data), c => c.charCodeAt(0)), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
  } else {
    if (!AV_HOST.test(u.avatar)) return new Response("", { status: 404 });
    const up = await fetch(u.avatar, { cf: { cacheTtl: 86400, cacheEverything: true } });
    const ct = up.headers.get("Content-Type") || "";
    if (!up.ok || !/^image\//.test(ct)) return new Response("", { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
    res = new Response(up.body, { headers: { "Content-Type": ct, "Cache-Control": "public, max-age=86400" } });
  }
  res.headers.set("Cross-Origin-Resource-Policy", "cross-origin");
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
async function uploadAvatar(req, env, ctx, user) {
  const b = await req.json().catch(() => ({})), now = Date.now(), url = new URL(req.url);
  const purge = () => ctx.waitUntil(Promise.all(Object.keys(BOARDS).map(x => caches.default.delete(new Request(url.origin + "/leaderboard?board=" + x)))));
  if (b.data === null) { await env.DB.prepare("DELETE FROM avatars WHERE user_id = ?").bind(user.id).run(); await refreshProfile(env, user.id); purge(); return json(req, env, { ok: true }); }   // back to the default picture
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ""));
  if (!m || m[1].length > 60000) return fail(req, env, 422, "That picture is too big or the wrong kind.");
  let bytes; try { bytes = Uint8Array.from(atob(m[1]), c => c.charCodeAt(0)); } catch { return fail(req, env, 422, "That picture couldn’t be read."); }
  if (bytes[0] !== 0xFF || bytes[1] !== 0xD8 || bytes[2] !== 0xFF) return fail(req, env, 422, "That picture isn’t a valid image.");
  const old = await env.DB.prepare("SELECT updated FROM avatars WHERE user_id = ?").bind(user.id).first();
  if (old && now - old.updated < 10000) return fail(req, env, 429, "Slow down a little, then try again.");
  await env.DB.prepare("INSERT OR REPLACE INTO avatars (user_id, data, updated) VALUES (?, ?, ?)").bind(user.id, m[1], now).run();
  await refreshProfile(env, user.id); purge();
  return json(req, env, { ok: true });
}
/** p = what the provider told us: {sub, display, handle, avatar} for Discord, {sub, email, picture} for Google. */
async function syncIdentity(env, uid, provider, p) {
  if (provider === "discord") await env.DB.prepare("UPDATE users SET discord_id = ?, discord_name = ?, discord_display = ?, discord_avatar = ? WHERE id = ?").bind(p.sub, p.handle, p.display, p.avatar, uid).run();
  else await env.DB.prepare("UPDATE identities SET email = ?, picture = ? WHERE provider = 'google' AND sub = ?").bind(p.email || null, p.picture || null, p.sub).run();
  await refreshProfile(env, uid);
}

/** Normal login. Finds the account that owns this Discord/Google login, or creates one. */
async function loginUser(env, provider, p) {
  const now = Date.now(), ident = await findIdentity(env, provider, p.sub); let uid;
  if (ident) {
    uid = ident.user_id;
    const b = await env.DB.prepare("SELECT banned FROM users WHERE id = ?").bind(uid).first(); if (b && b.banned) return { error: "banned" };
  } else {
    uid = provider === "discord" ? String(p.sub) : newUserId();
    if (await env.DB.prepare("SELECT 1 FROM users WHERE id = ?").bind(uid).first()) uid = newUserId();
    const name = provider === "discord" ? p.display : await provisionalName(env);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id, name, avatar, created) VALUES (?, ?, '', ?)").bind(uid, String(name).slice(0, 40), now),
      env.DB.prepare("INSERT INTO identities (user_id, provider, sub, email, picture, created) VALUES (?, ?, ?, ?, ?, ?)").bind(uid, provider, String(p.sub), p.email || null, p.picture || null, now),
    ]);
  }
  await syncIdentity(env, uid, provider, p);
  return { uid };
}

/** Joins two accounts into one. The one with a Discord survives (otherwise the current one); the further-ahead save is kept and the other is backed up on the server. */
async function mergeAccounts(env, a, b) {
  const [ua, ub] = await Promise.all([a, b].map(id => env.DB.prepare("SELECT id, banned, discord_id, name, name_custom FROM users WHERE id = ?").bind(id).first()));
  if (!ua || !ub) return { error: "link_expired" };
  if (ua.banned || ub.banned) return { error: "banned" };
  if (ua.discord_id && ub.discord_id) return { error: "other_discord" };
  const keep = ub.discord_id && !ua.discord_id ? ub : ua, drop = keep === ua ? ub : ua;
  const g = await env.DB.prepare("SELECT COUNT(*) AS c FROM identities WHERE provider = 'google' AND user_id IN (?, ?)").bind(a, b).first();
  if (g.c > MAX_GOOGLE) return { error: "google_limit" };
  const sk = await env.DB.prepare("SELECT * FROM saves WHERE user_id = ?").bind(keep.id).first(), sd = await env.DB.prepare("SELECT * FROM saves WHERE user_id = ?").bind(drop.id).first();
  const now = Date.now(), st = [], mt = r => ({ allTot: r.all_tot, best: r.best, ach: r.ach, play: r.play, resets: r.resets });
  if (sd && !sk) st.push(env.DB.prepare("UPDATE saves SET user_id = ?, rev = rev + 1, updated = ? WHERE user_id = ?").bind(keep.id, now, drop.id));
  else if (sd && sk) {
    const dropWins = BACSaves.rank(mt(sk), mt(sd)) === "b";
    st.push(env.DB.prepare("INSERT INTO save_backups (user_id, data, created, why) VALUES (?, ?, ?, 'merge')").bind(keep.id, dropWins ? sk.data : sd.data, now));
    if (dropWins) st.push(env.DB.prepare("UPDATE saves SET data=?, rev=rev+1, updated=?, all_tot=?, best=?, leg=?, ach=?, boss_w=?, ev_w=?, resets=?, play=?, ends=?, winters=? WHERE user_id=?")
      .bind(sd.data, now, sd.all_tot, sd.best, sd.leg, sd.ach, sd.boss_w, sd.ev_w, sd.resets, sd.play, sd.ends, sd.winters, keep.id));
    st.push(env.DB.prepare("DELETE FROM saves WHERE user_id = ?").bind(drop.id));
    st.push(env.DB.prepare("DELETE FROM save_backups WHERE user_id = ? AND id NOT IN (SELECT id FROM save_backups WHERE user_id = ? ORDER BY id DESC LIMIT 3)").bind(keep.id, keep.id));
  }
  st.push(env.DB.prepare("DELETE FROM ktca_hold WHERE user_id = ?").bind(drop.id));   // a save of theirs waiting for a look goes (their game sends it again if it's still a jump)
  if (!keep.name_custom && !keep.discord_id && drop.name_custom) st.push(env.DB.prepare("UPDATE users SET name = ?, name_custom = 1 WHERE id = ?").bind(drop.name, keep.id));
  st.push(env.DB.prepare("UPDATE identities SET user_id = ? WHERE user_id = ?").bind(keep.id, drop.id));
  st.push(env.DB.prepare("UPDATE sessions SET user_id = ? WHERE user_id = ?").bind(keep.id, drop.id));
  st.push(...await lifeMerge(env, keep.id, drop.id));   // BACLife lives and records move to the kept account
  st.push(...await monMerge(env, keep.id, drop.id));    // BACemon: each save file keeps the copy that is further along
  st.push(...await stampMerge(env, keep.id, drop.id));  // stamps, golden bagels and news move to the kept account
  st.push(env.DB.prepare("DELETE FROM avatars WHERE user_id = ?").bind(drop.id));
  st.push(env.DB.prepare("DELETE FROM users WHERE id = ?").bind(drop.id));
  await env.DB.batch(st);
  await monAfterMerge(env, keep.id);
  await refreshProfile(env, keep.id);
  return { ok: true, uid: keep.id };
}

/** Adds a login to the account `uid` (or merges, when that login already belongs to another account). */
async function linkIdentity(env, uid, provider, p) {
  const me = await env.DB.prepare("SELECT id, banned, discord_id FROM users WHERE id = ?").bind(uid).first();
  if (!me) return { error: "link_expired" }; if (me.banned) return { error: "banned" };
  const ident = await findIdentity(env, provider, p.sub);
  if (ident && ident.user_id === uid) { await syncIdentity(env, uid, provider, p); return { ok: true }; }
  if (ident) { const r = await mergeAccounts(env, uid, ident.user_id); if (r.error) return r; await syncIdentity(env, r.uid, provider, p); return { ok: true, merged: true }; }
  if (provider === "discord") { if (me.discord_id) return { error: "has_discord" }; }
  else { const c = await env.DB.prepare("SELECT COUNT(*) AS c FROM identities WHERE user_id = ? AND provider = 'google'").bind(uid).first(); if (c.c >= MAX_GOOGLE) return { error: "google_limit" }; }
  await env.DB.prepare("INSERT INTO identities (user_id, provider, sub, email, picture, created) VALUES (?, ?, ?, ?, ?, ?)").bind(uid, provider, String(p.sub), p.email || null, p.picture || null, Date.now()).run();
  await syncIdentity(env, uid, provider, p);
  return { ok: true };
}

async function unlinkIdentity(req, env, user, identId) {
  const idents = (await env.DB.prepare("SELECT id, provider FROM identities WHERE user_id = ?").bind(user.id).all()).results, t = idents.find(i => i.id === identId);
  if (!t) return fail(req, env, 404, "That login isn’t on your account.");
  if (idents.length <= 1) return fail(req, env, 400, "That’s your only login, so it can’t be removed. Add another one first.");
  const st = [env.DB.prepare("DELETE FROM identities WHERE id = ?").bind(t.id)];
  if (t.provider === "discord") st.push(env.DB.prepare("UPDATE users SET discord_id = NULL, discord_name = NULL, discord_display = NULL, discord_avatar = NULL, name_custom = 1 WHERE id = ?").bind(user.id));   // the Discord name becomes their own chosen name, so they never end up nameless
  else st.push(env.DB.prepare("UPDATE users SET avatar_pref = NULL WHERE id = ? AND avatar_pref = ?").bind(user.id, t.id));
  await env.DB.batch(st); await refreshProfile(env, user.id);
  return json(req, env, { ok: true });
}
async function setName(req, env, user) {
  const b = await req.json().catch(() => ({})), now = Date.now();
  if (now - user.name_changed < NAME_GAP_MS) return fail(req, env, 429, "Slow down a little, then try again.");
  if (b.name === null) {   // go back to the Discord name
    if (!user.discord_id) return fail(req, env, 400, "Link a Discord account to use your Discord name.");
    await env.DB.prepare("UPDATE users SET name_custom = 0, name_changed = ? WHERE id = ?").bind(now, user.id).run(); await refreshProfile(env, user.id);
    return json(req, env, { ok: true });
  }
  const c = cleanName(b.name); if (c.error) return fail(req, env, 422, c.error);
  if (await env.DB.prepare("SELECT 1 FROM users WHERE lower(name) = lower(?) AND id <> ?").bind(c.name, user.id).first()) return fail(req, env, 409, "That name is taken.");
  await env.DB.prepare("UPDATE users SET name = ?, name_custom = 1, name_changed = ? WHERE id = ?").bind(c.name, now, user.id).run();
  return json(req, env, { ok: true, name: c.name });
}
async function setAvatar(req, env, user) {
  const b = await req.json().catch(() => ({})), id = b.id === null ? null : Number(b.id);
  if (id !== null && !await env.DB.prepare("SELECT 1 FROM identities WHERE id = ? AND user_id = ? AND provider = 'google'").bind(id, user.id).first()) return fail(req, env, 404, "That Google account isn’t on your account.");
  await env.DB.prepare("UPDATE users SET avatar_pref = ? WHERE id = ?").bind(id, user.id).run(); await refreshProfile(env, user.id);
  return json(req, env, { ok: true });
}


/* ---------- Username + password (for networks where Discord/Google sign-in is blocked or needs admin approval) ----------
   The browser does the slow part: it stretches the password with PBKDF2 (210,000 rounds, salted with the username) and sends only that 256-bit
   key. The Worker never sees the password, and stores just a salted SHA-256 of the key. (Worker CPU time is tiny on the free plan, so the
   heavy hashing can't be done here.) There is no email, so there is no password reset: that is said clearly in the UI. */
const KEY_RE = /^[A-Za-z0-9_-]{43}$/;
const pwStore = async key => { const salt = randToken().slice(0, 22); return salt + "$" + b64u(await crypto.subtle.digest("SHA-256", enc.encode(salt + "." + key))); };
async function pwCheck(stored, key) {
  const [salt, h] = String(stored || "x$y").split("$"); const x = b64u(await crypto.subtle.digest("SHA-256", enc.encode(salt + "." + key)));
  return stored ? safeEqual(x, h || "") : false;
}
async function rateGet(env, k) { const r = await env.DB.prepare("SELECT n, until FROM rate WHERE k = ?").bind(k).first(); return r && r.until >= Date.now() ? r : null; }
async function rateHit(env, k, windowMs) {
  const now = Date.now(), r = await rateGet(env, k);
  if (!r) await env.DB.prepare("INSERT OR REPLACE INTO rate (k, n, until) VALUES (?, 1, ?)").bind(k, now + windowMs).run();
  else await env.DB.prepare("UPDATE rate SET n = n + 1 WHERE k = ?").bind(k).run();
  if (Math.random() < .02) await env.DB.prepare("DELETE FROM rate WHERE until < ?").bind(now).run();
}
/* ---------- suggestions: saved in D1 and emailed to you (via Resend) ----------
   Limits: 5 per hour per person (by IP, and by account when logged in), 20 seconds between two, and the email goes out for at most 80 a day
   (everything is still saved in the table). The hit limit answers with a cooldown the page counts down. */
const SUG_MAX = 5, SUG_WINDOW = 3600e3, SUG_GAP = 20e3, SUG_DAILY_EMAILS = 80;
async function suggest(req, env, ctx) {
  const b = await req.json().catch(() => ({})), text = String(b.text || "").replace(/\r/g, "").trim(), kind = ["idea", "bug", "other"].includes(b.kind) ? b.kind : "idea", game = GAMES_SUG.includes(b.game) ? b.game : null;
  if (b.website) return json(req, env, { ok: true });                     // honeypot: bots fill every field
  const user = await authUser(req, env);
  if (!user) return fail(req, env, 401, "Log in first, so I know who the suggestion is from.");
  if (text.length < 5) return fail(req, env, 422, "Write at least a few words.");
  if (text.length > 1000) return fail(req, env, 422, "That’s over 1000 characters. Please shorten it.");
  const ip = req.headers.get("CF-Connecting-IP") || "?", who = "sg:" + (await sha256("sug|" + ip)).slice(0, 24), uk = user ? "sg:u:" + user.id : null;
  const cool = async k => { const r = await rateGet(env, k); return r && r.n >= SUG_MAX ? Math.max(1, Math.ceil((r.until - Date.now()) / 1000)) : 0; };
  const wait = Math.max(await cool(who), uk ? await cool(uk) : 0);
  if (wait) return fail(req, env, 429, "That’s a lot of suggestions at once. Please take a break and try again later.", { retryAfter: wait });
  if (await rateGet(env, who + ":g")) return fail(req, env, 429, "Slow down a little. One suggestion every 20 seconds.", { retryAfter: 20 });
  const dup = await env.DB.prepare("SELECT 1 FROM suggestions WHERE text = ? AND created > ? LIMIT 1").bind(text, Date.now() - 864e5).first();
  if (dup) return json(req, env, { ok: true, dup: true });
  await rateHit(env, who, SUG_WINDOW); if (uk) await rateHit(env, uk, SUG_WINDOW);
  await env.DB.prepare("INSERT OR REPLACE INTO rate (k, n, until) VALUES (?, 1, ?)").bind(who + ":g", Date.now() + SUG_GAP).run();
  const name = user.name, res = await env.DB.prepare("INSERT INTO suggestions (created, user_id, name, kind, contact, text, game) VALUES (?, ?, ?, ?, NULL, ?, ?)").bind(Date.now(), user.id, name, kind, text, game).run();
  let emailed = 0;
  if (env.RESEND_API_KEY && env.SUGGEST_TO) {
    const dk = "sgd:" + new Date().toISOString().slice(0, 10), d = await rateGet(env, dk);
    if (!d || d.n < SUG_DAILY_EMAILS) {
      await rateHit(env, dk, 864e5);
      const label = { idea: "Idea", bug: "Bug", other: "Other" }[kind], dc = user.discord_name ? " · Discord @" + user.discord_name : "";
      try {
        const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ from: "BAC Suggestions <onboarding@resend.dev>", to: [env.SUGGEST_TO], subject: `[${GAME_NAME[game] || "BAC"} ${label}] ${text.replace(/\s+/g, " ").slice(0, 60)}`,
            text: `${text}\n\n---\nGame: ${GAME_NAME[game] || "Keep the Call Alive"}\nType: ${label}\nFrom: ${name}${dc} (account ${user.id})\nSaved as suggestion #${res.meta && res.meta.last_row_id}` }) });
        emailed = r.ok ? 1 : 0;
      } catch (e) {}
      if (emailed && res.meta && res.meta.last_row_id) await env.DB.prepare("UPDATE suggestions SET emailed = 1 WHERE id = ?").bind(res.meta.last_row_id).run();
    }
  }
  const left = Math.max(0, SUG_MAX - ((await rateGet(env, who)) || { n: 0 }).n);
  return json(req, env, { ok: true, left });
}
const PW_TRIES = 5, PW_LOCK_MS = 5 * 60000;
async function pwLocked(env, sub) { const r = await rateGet(env, "pwf:" + sub); return !!r && r.n >= PW_TRIES; }
async function newSession(env, uid) {
  const token = randToken(), now = Date.now();
  await env.DB.batch([env.DB.prepare("INSERT INTO sessions (hash, user_id, expires) VALUES (?, ?, ?)").bind(await sha256(token), uid, now + SESSION_DAYS * DAY), env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(now)]);
  return token;
}
const USER_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,18}[A-Za-z0-9]$/;
const USER_MSG = "A username is 3 to 20 letters, numbers, dots, dashes or underscores.";
async function passwordAuth(req, env) {
  const b = await req.json().catch(() => ({})), name = String(b.username || "").trim(), key = String(b.key || "");
  if (!USER_RE.test(name)) return fail(req, env, 422, USER_MSG);
  if (!KEY_RE.test(key)) return fail(req, env, 422, "Something went wrong with the password. Reload the page and try again.");
  const sub = name.toLowerCase(), now = Date.now();
  if (b.mode === "register") {
    const ip = req.headers.get("CF-Connecting-IP") || "?", r = await rateGet(env, "reg:" + ip);
    if (r && r.n >= 30) return fail(req, env, 429, "Too many new accounts from this network. Try again in an hour.");
    if (await findIdentity(env, "password", sub)) return fail(req, env, 409, "That username is taken.");
    const uid = newUserId(), free = !cleanName(name).error && !await env.DB.prepare("SELECT 1 FROM users WHERE lower(name) = lower(?)").bind(name).first();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id, name, avatar, created, name_custom) VALUES (?, ?, '', ?, ?)").bind(uid, free ? name : await provisionalName(env), now, free ? 1 : 0),
      env.DB.prepare("INSERT INTO identities (user_id, provider, sub, email, picture, created, pw) VALUES (?, 'password', ?, ?, NULL, ?, ?)").bind(uid, sub, name, now, await pwStore(key)),
    ]);
    await rateHit(env, "reg:" + ip, 3600000); await refreshProfile(env, uid);
    return json(req, env, { token: await newSession(env, uid) });
  }
  if (await pwLocked(env, sub)) return fail(req, env, 429, "Too many wrong tries. Wait 5 minutes, then try again.");
  const row = await env.DB.prepare("SELECT i.user_id, i.pw, u.banned FROM identities i JOIN users u ON u.id = i.user_id WHERE i.provider = 'password' AND i.sub = ?").bind(sub).first();
  const good = await pwCheck(row && row.pw, key);
  if (!row || !good) { await rateHit(env, "pwf:" + sub, PW_LOCK_MS); return fail(req, env, 401, "Wrong username or password."); }
  if (row.banned) return fail(req, env, 403, "This account is banned.");
  await env.DB.prepare("DELETE FROM rate WHERE k = ?").bind("pwf:" + sub).run();
  return json(req, env, { token: await newSession(env, row.user_id) });
}
/** Logged in: add a username + password to this account, or change the password (the old one must be proven). */
async function setPassword(req, env, user) {
  const b = await req.json().catch(() => ({})), key = String(b.key || ""), cur = await env.DB.prepare("SELECT id, sub, pw FROM identities WHERE user_id = ? AND provider = 'password'").bind(user.id).first();
  if (!KEY_RE.test(key)) return fail(req, env, 422, "Something went wrong with the password. Reload the page and try again.");
  if (cur) {
    if (await pwLocked(env, cur.sub)) return fail(req, env, 429, "Too many wrong tries. Wait 5 minutes, then try again.");
    if (!KEY_RE.test(String(b.current || "")) || !await pwCheck(cur.pw, b.current)) { await rateHit(env, "pwf:" + cur.sub, PW_LOCK_MS); return fail(req, env, 401, "Your current password isn’t right."); }
    await env.DB.prepare("UPDATE identities SET pw = ? WHERE id = ?").bind(await pwStore(key), cur.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND hash <> ?").bind(user.id, await sha256((req.headers.get("Authorization") || "").slice(7))).run();   // other devices have to log in again
    return json(req, env, { ok: true });
  }
  const name = String(b.username || "").trim(); if (!USER_RE.test(name)) return fail(req, env, 422, USER_MSG);
  if (await findIdentity(env, "password", name.toLowerCase())) return fail(req, env, 409, "That username is taken.");
  await env.DB.prepare("INSERT INTO identities (user_id, provider, sub, email, picture, created, pw) VALUES (?, 'password', ?, ?, NULL, ?, ?)").bind(user.id, name.toLowerCase(), name, Date.now(), await pwStore(key)).run();
  return json(req, env, { ok: true });
}

/* ---------- Discord / Google sign-in (OAuth redirect flow: works on Chromebooks and phones, no popups) ---------- */
const PROVIDERS = {
  discord: { id: env => env.DISCORD_CLIENT_ID, ok: env => !!(env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET), cb: "/auth/callback" },
  google:  { id: env => env.GOOGLE_CLIENT_ID,  ok: env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),   cb: "/auth/google/callback" },
};
async function makeState(env, data) { const payload = b64u(enc.encode(JSON.stringify({ ...data, exp: Date.now() + 10 * 60 * 1000 }))); return payload + "." + await hmac(env.STATE_SECRET, payload); }
async function readState(env, state) {
  const [payload, sig] = String(state || "").split("."); if (!payload || !sig || !safeEqual(sig, await hmac(env.STATE_SECRET, payload))) return null;
  try { const st = JSON.parse(new TextDecoder().decode(unb64u(payload))); return st.exp > Date.now() ? st : null; } catch { return null; }
}
function providerUrl(env, url, provider, state) {
  const redirect_uri = url.origin + PROVIDERS[provider].cb;
  if (provider === "discord") return "https://discord.com/oauth2/authorize?" + new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, response_type: "code", scope: "identify", prompt: "none", state, redirect_uri });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, response_type: "code", scope: "openid email profile", prompt: "select_account", state, redirect_uri });
}
async function handleLogin(req, env, url, provider) {
  const n = (url.searchParams.get("n") || "").slice(0, 64).replace(/[^A-Za-z0-9_-]/g, "");
  if (!n) return new Response("Missing nonce", { status: 400 });
  if (!PROVIDERS[provider].ok(env)) return new Response("This login method isn’t set up yet.", { status: 503 });
  return Response.redirect(providerUrl(env, url, provider, await makeState(env, { n, p: provider, mode: "login" })), 302);
}
async function startLink(req, env, url, user) {
  const b = await req.json().catch(() => ({})), provider = b.provider, n = String(b.n || "").slice(0, 64).replace(/[^A-Za-z0-9_-]/g, "");
  if (!PROVIDERS[provider] || !n) return fail(req, env, 400, "Bad request.");
  if (!PROVIDERS[provider].ok(env)) return fail(req, env, 503, "That login method isn’t set up yet.");
  return json(req, env, { url: providerUrl(env, url, provider, await makeState(env, { n, p: provider, mode: "link", uid: user.id })) });
}
/** Asks the provider who this is. Returns {sub, ...} or {error}. */
async function fetchProfile(env, url, provider, code) {
  const redirect_uri = url.origin + PROVIDERS[provider].cb;
  if (provider === "discord") {
    const t = await fetch("https://discord.com/api/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET, grant_type: "authorization_code", code, redirect_uri }) });
    if (!t.ok) return { error: "discord_token" };
    const me = await fetch("https://discord.com/api/users/@me", { headers: { Authorization: "Bearer " + (await t.json()).access_token } });
    if (!me.ok) return { error: "discord_user" };
    const du = await me.json();
    return { sub: String(du.id), display: String(du.global_name || du.username || "Player").slice(0, 40), handle: String(du.username || "").slice(0, 40), avatar: discordAvatar(du) };
  }
  const t = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: "authorization_code", code, redirect_uri }) });
  if (!t.ok) return { error: "google_token" };
  let c; try { c = JSON.parse(new TextDecoder().decode(unb64u(((await t.json()).id_token || "").split(".")[1]))); } catch { return { error: "google_user" }; }   // straight from Google over TLS, so no signature check is needed
  if (c.aud !== env.GOOGLE_CLIENT_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(c.iss || "") || !c.sub) return { error: "google_user" };
  return { sub: String(c.sub), email: String(c.email || "").slice(0, 120), picture: /^https:\/\//.test(c.picture || "") ? String(c.picture).slice(0, 300) : "" };   // the Google display name is deliberately NOT stored
}
async function handleCallback(req, env, url, provider) {
  const back = frag => Response.redirect(env.SITE_URL + "#" + frag, 302);
  const code = url.searchParams.get("code"), st = await readState(env, url.searchParams.get("state"));
  if (!st || st.p !== provider) return back("error=" + (url.searchParams.get("state") ? "bad_state" : "cancelled"));
  const nq = "&n=" + encodeURIComponent(st.n);
  if (url.searchParams.get("error") || !code) return back("error=cancelled" + nq);
  const p = await fetchProfile(env, url, provider, code); if (p.error) return back("error=" + p.error + nq);
  if (st.mode === "link") {
    const r = await linkIdentity(env, st.uid, provider, p);
    return back(r.error ? "error=" + r.error + nq : "linked=" + provider + (r.merged ? "&merged=1" : "") + nq);
  }
  const r = await loginUser(env, provider, p); if (r.error) return back("error=" + r.error + nq);
  const token = randToken(), now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO sessions (hash, user_id, expires) VALUES (?, ?, ?)").bind(await sha256(token), r.uid, now + SESSION_DAYS * DAY),
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(now),
  ]);
  return back("token=" + token + nq);
}

/* ---------- saves ---------- */
const META_COLS = "rev, updated, all_tot, best, leg, ach, boss_w, play, resets";
const meta = r => r && ({ rev: r.rev, updated: r.updated, allTot: r.all_tot, best: r.best, leg: r.leg, ach: r.ach, bossW: r.boss_w, play: r.play, resets: r.resets });
const num = (v, max = 1e300) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max;

/** Reads the stats out of a save and rejects obviously broken or impossible saves. Returns {error} or {stats}. */
function checkSave(text, env, now) {
  if (typeof text !== "string" || text.length > MAX_SAVE_CHARS) return { error: "Save is too large." };
  let s; try { s = JSON.parse(text); } catch { return { error: "Save is not valid JSON." }; }
  if (!s || typeof s !== "object") return { error: "Bad save." };
  if (s.ver !== Number(env.DATA_VERSION)) return { error: "Save is from a different game version.", code: "version" };
  if (s.sv !== BACMigrate.SCHEMA) return { error: "Save is from before the Legacy rework.", code: "version" };
  if (!Array.isArray(s.own) || !Array.isArray(s.ach) || !s.own.every(n => num(n, 1e6))) return { error: "Bad save contents." };
  const t0 = s.t0;
  if (!num(t0, now + 60000) || t0 < 1.7e12) return { error: "Bad save start time." };
  const checks = [s.allTot, s.best, s.play, s.leg, s.bossW, s.evW, s.resets, s.ends, s.winters];
  if (!checks.every(v => num(v))) return { error: "Bad save numbers." };
  if (s.best > 1e9) return { error: "Implausible call length." };
  if (s.play > (now - t0) / 1000 + 3600) return { error: "Play time is longer than the time since the game started." };
  if (s.allTot < s.tot - 1) return { error: "Inconsistent totals." };
  // Legacy can only come from lifetime earnings (plus the one-time beta bonus), so refuse a save that claims more.
  const legBonus = Number(s.legBonus) || 0;
  if (legBonus < 0 || legBonus > 25) return { error: "Implausible Legacy bonus." };
  if (s.leg > BACMigrate.legFor(s.allTot) + legBonus + 2) return { error: "Implausible Legacy." };
  return { stats: { t0, all_tot: s.allTot, best: s.best, leg: Math.floor(s.leg), ach: s.ach.length, boss_w: Math.floor(s.bossW), ev_w: Math.floor(s.evW), resets: Math.floor(s.resets), play: s.play, ends: Math.floor(s.ends), winters: Math.floor(s.winters) } };
}

/** Rebalances one old-format save row (no-op for new ones). Keeps rev, so players don't get a false sync conflict. */
function migrateRow(row) {
  let raw; try { raw = JSON.parse(row.data); } catch { return null; }
  const out = BACMigrate.migrate(raw);
  if (!out.changed) return null;
  const s = out.save;
  return { data: JSON.stringify(s), st: { all_tot: s.allTot, best: s.best, leg: Math.floor(s.leg), ach: s.ach.length, boss_w: Math.floor(s.bossW), ev_w: Math.floor(s.evW), resets: Math.floor(s.resets), play: s.play, ends: Math.floor(s.ends), winters: Math.floor(s.winters) }, mig: s.mig };
}
const migStmt = (env, uid, rev, m) => env.DB.prepare(
  "UPDATE saves SET data=?, all_tot=?, best=?, leg=?, ach=?, boss_w=?, ev_w=?, resets=?, play=?, ends=?, winters=? WHERE user_id=? AND rev=?"
).bind(m.data, m.st.all_tot, m.st.best, m.st.leg, m.st.ach, m.st.boss_w, m.st.ev_w, m.st.resets, m.st.play, m.st.ends, m.st.winters, uid, rev);

/** Progress history for balancing: one small row per player about every 30 minutes of play (never anything personal). The save itself only keeps the latest numbers,
    so without this there is no way to see HOW FAST people progress or where they stop. Failing to write it must never fail a save. */
const LOG_EVERY_MS = 30 * 60 * 1000;
async function logProgress(env, uid, raw, st, now) {
  try {
    let d = {}; try { d = JSON.parse(raw) || {}; } catch {}
    const n = o => (o && typeof o === "object" ? Object.keys(o).length : 0), medals = o => (o && typeof o === "object" ? Object.values(o).reduce((a, v) => a + (Number(v) + 1 || 0), 0) : 0);
    await env.DB.prepare("INSERT INTO progress_log (user_id, t, play, all_tot, leg, ach, resets, st, clicks, nodes, games, medals) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM progress_log WHERE user_id = ? AND t > ?)")
      .bind(uid, now, st.play, st.all_tot, st.leg, st.ach, st.resets, Number(d.st) || 0, Math.floor(Number(d.clicks) || 0), n(d.tree), n(d.gD), medals(d.gM), uid, now - LOG_EVERY_MS).run();
  } catch (e) { /* history is a bonus */ }
}
/* ---------- daily bonus: once per New York calendar day (the server decides what day it is, so changing a device clock does nothing) ---------- */
const nyDay = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const secsToNyMidnight = (d = new Date()) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(d).map(x => [x.type, +x.value])); return 86400 - (p.hour * 3600 + p.minute * 60 + p.second); };
/* ---------- MAYOR ELECTIONS ----------
   Every New York day there is an election: 5 candidates (callers, picked by a seeded shuffle of the date, so everyone sees the same five; about 1 in 12 elections one of the
   five is Timrek). Logged-in players vote; at New York midnight the winner becomes mayor for the next day (a Timrek win lasts 3-5 days and the elections during it are closed: "rigged").
   mayor_days has one row per day: who is mayor that day, and the election that decided it. It is filled in lazily and never changes once written.
   MAYOR_N must match the number of callers in call/js/config.js. The perks themselves live in call/js/mayor.js (the server only decides WHO). */
const MAYOR_N = 26, MAYOR_N2 = 27, MAYOR_TIM_CHANCE = 0.08, MAYOR_TIM_BONUS = 1.25;
const TIM_CAP = 9, IMP_OPEN = 3, IMP_TARGET = 100, IMP_PER_DAY = 3;   // Timrek leaves by himself after TIM_CAP days at the latest. From his 4th day (IMP_OPEN) everybody can sign the impeachment: IMP_PER_DAY wins a day each, IMP_TARGET wins in total
const hash32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dayAdd = (day, n) => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayDiff = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
/* Foxc08 (caller 26) joined later. So that no election that already has votes changes under anyone, he only appears on ballots from the day AFTER the first time this code ran (saved as mayor_meta "n27"). */
let MAYOR_CUT = null;
function mayorCands(day, noTim) {
  const r = mulberry(hash32("cands:" + day)), pool = Array.from({ length: MAYOR_CUT && day >= MAYOR_CUT ? MAYOR_N2 : MAYOR_N }, (_, i) => i), out = [];
  while (out.length < 5) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const slot = Math.floor(r() * 5);
  if (r() < MAYOR_TIM_CHANCE && !noTim) out[slot] = "tim";
  return out.map(String);
}
async function mayorTally(env, day, cands) {
  const { results } = await env.DB.prepare("SELECT cand, COUNT(*) AS n FROM mayor_votes WHERE day = ? GROUP BY cand").bind(day).all();
  const t = Object.fromEntries(cands.map(c => [c, 0])); for (const r of results) if (r.cand in t) t[r.cand] = r.n; return t;
}
function mayorWinner(day, cands, tally) {   // most votes wins (Timrek's count is "adjusted"); ties and empty ballots are settled by a seeded dice roll
  const score = c => c === "tim" ? Math.ceil(tally[c] * MAYOR_TIM_BONUS) : tally[c], top = Math.max(...cands.map(score)), tied = cands.filter(c => score(c) === top);
  return tied[hash32("win:" + day) % tied.length];
}
const impDone = async (env, term) => { const r = await env.DB.prepare("SELECT done FROM impeach WHERE term = ?").bind(term).first(); return r ? r.done : null; };
async function mayorFill(env, today) {
  if (!MAYOR_CUT) { await env.DB.prepare("INSERT OR IGNORE INTO mayor_meta (k, v) VALUES ('n27', ?)").bind(dayAdd(today, 1)).run(); MAYOR_CUT = (await env.DB.prepare("SELECT v FROM mayor_meta WHERE k = 'n27'").first()).v; }
  await env.DB.prepare("INSERT OR IGNORE INTO mayor_meta (k, v) VALUES ('first', ?)").bind(today).run();
  const first = (await env.DB.prepare("SELECT v FROM mayor_meta WHERE k = 'first'").first()).v;
  let row = await env.DB.prepare("SELECT day, mayor, last FROM mayor_days ORDER BY day DESC LIMIT 1").first();
  if (!row) { await env.DB.prepare("INSERT OR IGNORE INTO mayor_days (day, mayor, last, info) VALUES (?, '', NULL, NULL)").bind(first).run(); row = { day: first, mayor: "", last: null }; }
  let x = row.day, m = row.mayor ? { id: row.mayor, last: row.last } : null, guard = 0;
  while (x < today && guard++ < 60) {                       // work out the mayor of day x+1 from the election held on day x
    const done = m && m.id === "tim" ? await impDone(env, m.last) : null, timOn = !!(m && m.id === "tim" && x < m.last && !(done && done <= x));
    let info = null, n = m;
    if (!timOn) {
      const cands = mayorCands(x, !!done), tally = await mayorTally(env, x, cands), win = mayorWinner(x, cands, tally);
      if (win === "tim") { const start = dayAdd(x, 1), last = dayAdd(start, TIM_CAP); n = { id: "tim", last }; await env.DB.prepare("INSERT OR IGNORE INTO mayor_meta (k, v) VALUES (?, ?)").bind("ts:" + last, start).run(); }
      else n = { id: win, last: dayAdd(x, 1) };
      info = { day: x, cands, tally, win };
    }
    await env.DB.prepare("INSERT OR IGNORE INTO mayor_days (day, mayor, last, info) VALUES (?, ?, ?, ?)").bind(dayAdd(x, 1), n ? n.id : "", n ? n.last : null, info ? JSON.stringify(info) : null).run();
    m = n; x = dayAdd(x, 1);
  }
  const cur = await env.DB.prepare("SELECT mayor, last, info FROM mayor_days WHERE day = ?").bind(today).first();
  return { first, mayor: cur && cur.mayor ? { id: cur.mayor, last: cur.last } : null, info: cur && cur.info ? JSON.parse(cur.info) : null };
}
async function mayorState(env, today) {   // who is mayor right now, and is Timrek's rigged term (still) running?
  const st = await mayorFill(env, today); let m = st.mayor, rigged = false, impeached = false, term = null, dayNo = 0;
  if (m && m.id === "tim") {
    term = m.last; const done = await impDone(env, term);
    if (done && done <= today) { m = null; impeached = done === today; }       // impeached: the perks end at once, today's ballot has no Timrek
    else if (today < m.last) { rigged = true; const ts = await env.DB.prepare("SELECT v FROM mayor_meta WHERE k = ?").bind("ts:" + term).first(); dayNo = ts ? dayDiff(ts.v, today) : 0; }
  }
  return { st, m, rigged, impeached, term, dayNo };
}
async function mayorTerms(env) {   // how many elections each candidate has won so far ("tim" included)
  const { results } = await env.DB.prepare("SELECT info FROM mayor_days WHERE info IS NOT NULL").all(), t = {};
  for (const r of results) { try { const w = JSON.parse(r.info).win; t[w] = (t[w] || 0) + 1; } catch (e) {} }
  return t;
}
async function mayorHistory(req, env) {   // the last 40 days, newest first. Today is left out, so a running Timrek term never gives away how long it will last
  const today = nyDay(); await mayorFill(env, today);
  const { results } = await env.DB.prepare("SELECT day, mayor, info FROM mayor_days WHERE day < ? ORDER BY day DESC LIMIT 40").bind(today).all();
  const done = new Set((await env.DB.prepare("SELECT done FROM impeach WHERE done IS NOT NULL").all()).results.map(r => r.done)), days = [];
  for (const r of results) {
    const i = r.info ? JSON.parse(r.info) : null, e = i ? { win: i.win === "tim" ? "tim" : Number(i.win), votes: i.tally ? Object.values(i.tally).reduce((a, c) => a + c, 0) : 0, mine: null, top: i.tally ? i.tally[i.win] || 0 : 0 } : null;
    days.push({ day: r.day, mayor: !r.mayor ? null : r.mayor === "tim" ? "tim" : Number(r.mayor), impeached: done.has(r.day) || undefined, won: e ? { by: e.win, votes: e.top, of: e.votes } : undefined });
  }
  return json(req, env, { days, terms: await mayorTerms(env) });
}
async function mayorView(req, env, user) {
  const today = nyDay(), z = await mayorState(env, today), m = z.m;
  const out = {   // (how long Timrek stays is never sent to the page)
    day: today, ends: Date.now() + secsToNyMidnight() * 1000,
    mayor: m ? { id: m.id === "tim" ? "tim" : Number(m.id) } : null, impeached: z.impeached || undefined,
    prev: z.st.info ? { day: z.st.info.day, win: z.st.info.win === "tim" ? "tim" : Number(z.st.info.win), tally: z.st.info.tally } : null,
  };
  if (z.rigged) {
    out.election = { rigged: true, cands: ["tim", "tim", "tim", "tim", "tim"], tally: {}, mine: null };   // the "re-election": five Timreks on the ballot
    if (z.dayNo >= IMP_OPEN) {
      const h = await env.DB.prepare("SELECT hits FROM impeach WHERE term = ?").bind(z.term).first(), u = user ? await env.DB.prepare("SELECT n FROM impeach_user WHERE term = ? AND user_id = ? AND day = ?").bind(z.term, user.id, today).first() : null;
      out.imp = { hits: h ? h.hits : 0, target: IMP_TARGET, left: user ? Math.max(0, IMP_PER_DAY - (u ? u.n : 0)) : null, perDay: IMP_PER_DAY };
    }
    out.terms = await mayorTerms(env);
  } else {
    const cands = mayorCands(today, z.impeached), mine = user ? await env.DB.prepare("SELECT cand FROM mayor_votes WHERE day = ? AND user_id = ?").bind(today, user.id).first() : null;
    out.election = { cands: cands.map(c => c === "tim" ? "tim" : Number(c)), tally: await mayorTally(env, today, cands), mine: mine ? (mine.cand === "tim" ? "tim" : Number(mine.cand)) : null };
    out.terms = await mayorTerms(env);
  }
  return json(req, env, out);
}
async function mayorVote(req, env, user) {
  const b = await req.json().catch(() => ({})), c = String(b.cand), today = nyDay(), z = await mayorState(env, today);
  if (z.rigged) return fail(req, env, 400, "Every candidate on the ballot is Timrek the Terrific. Your vote was counted. Probably.");
  if (!mayorCands(today, z.impeached).includes(c)) return fail(req, env, 400, "That is not one of today’s candidates.");
  await env.DB.prepare("INSERT OR REPLACE INTO mayor_votes (day, user_id, cand) VALUES (?, ?, ?)").bind(today, user.id, c).run();
  return mayorView(req, env, user);
}
async function mayorImpeach(req, env, user) {   // one won impeachment fight = one signature. The fight itself runs in the page, so the server only limits how many count per player and day
  const today = nyDay(), z = await mayorState(env, today);
  if (!z.rigged || z.dayNo < IMP_OPEN) return fail(req, env, 400, "There is nothing to impeach right now.");
  const u = await env.DB.prepare("SELECT n FROM impeach_user WHERE term = ? AND user_id = ? AND day = ?").bind(z.term, user.id, today).first();
  if (u && u.n >= IMP_PER_DAY) return fail(req, env, 429, "You have used all " + IMP_PER_DAY + " of your signatures for today. Come back tomorrow.");
  await env.DB.prepare("INSERT OR IGNORE INTO impeach (term, hits) VALUES (?, 0)").bind(z.term).run();
  await env.DB.prepare("INSERT INTO impeach_user (term, user_id, day, n) VALUES (?, ?, ?, 1) ON CONFLICT (term, user_id, day) DO UPDATE SET n = n + 1").bind(z.term, user.id, today).run();
  await env.DB.prepare("UPDATE impeach SET hits = hits + 1 WHERE term = ?").bind(z.term).run();
  const h = await env.DB.prepare("SELECT hits FROM impeach WHERE term = ?").bind(z.term).first();
  if (h.hits >= IMP_TARGET) await env.DB.prepare("UPDATE impeach SET done = ? WHERE term = ? AND done IS NULL").bind(today, z.term).run();
  return mayorView(req, env, user);
}
/* ---------- BAC CARDS ----------
   Every caller has a card in 4 tiers (0 Common, 1 Rare, 2 Epic, 3 Legendary) and every card can also drop as a FOIL. A card is "<caller index>-<tier>", e.g. "12-2".
   Cards have nothing to do with commitment, so a new player and a veteran earn them at the same speed: a free pack every New York day, a starter gift, tokens for achievements
   (small, once each) and tokens for finished friend games (small, capped per day). Packs are opened HERE so the odds can't be edited in the browser.
   Keep CARD_CALLERS equal to the number of callers in call/js/config.js and the odds/prices equal to what call/js/cards.js says. */
const CARD_CALLERS = 27, PACK_SIZE = 5, PACK_COST = 100, CARD_START = 300;
const TIER_W = [620, 260, 90, 30];        // drop weights per 1000 for Common / Rare / Epic / Legendary
const FOIL_ODDS = 12, PITY_PACKS = 30;    // 1 card in 12 is foil. A Legendary is guaranteed within 30 packs.
const TIER_PTS = [1, 3, 8, 20], RECYCLE = [2, 8, 25, 80], ACH_TOK = 5, ACH_TOK_MAX = 100, GAME_TOK = 5, GAME_TOK_DAY = 20;
const rndInt = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const pickTier = (from = 0) => { let tot = 0; for (let i = from; i < 4; i++) tot += TIER_W[i]; let r = rndInt(tot); for (let i = from; i < 4; i++) { if (r < TIER_W[i]) return i; r -= TIER_W[i]; } return from; };
async function cardWallet(env, uid) {
  await env.DB.prepare("INSERT OR IGNORE INTO cardw (user_id, tokens) VALUES (?, ?)").bind(uid, CARD_START).run();
  return env.DB.prepare("SELECT * FROM cardw WHERE user_id = ?").bind(uid).first();
}
async function cardsOwned(env, uid) { return (await env.DB.prepare("SELECT card, foil, n FROM cards WHERE user_id = ? AND n > 0").bind(uid).all()).results; }
async function openPack(env, uid, w) {   // returns the cards that came out; w = the wallet row (for the legendary guarantee)
  const have = new Map((await cardsOwned(env, uid)).map(r => [r.card + "|" + r.foil, r.n])), out = [];
  let pity = w.pity + 1; const want = pity >= PITY_PACKS ? rndInt(PACK_SIZE) : -1;
  for (let k = 0; k < PACK_SIZE; k++) {
    let t = k === want ? 3 : pickTier(); if (k === PACK_SIZE - 1 && !out.some(c => c.t >= 1) && t < 1) t = pickTier(1);   // every pack holds at least one Rare or better
    const i = rndInt(CARD_CALLERS), foil = rndInt(FOIL_ODDS) === 0 ? 1 : 0, id = i + "-" + t, key = id + "|" + foil;
    out.push({ c: id, f: foil, t, isNew: !have.has(key) }); have.set(key, (have.get(key) || 0) + 1);
    if (t === 3) pity = 0;
  }
  for (const c of out) await env.DB.prepare("INSERT INTO cards (user_id, card, foil, n) VALUES (?, ?, ?, 1) ON CONFLICT (user_id, card, foil) DO UPDATE SET n = n + 1").bind(uid, c.c, c.f).run();
  await env.DB.prepare("UPDATE cardw SET packs = packs + 1, pity = ? WHERE user_id = ?").bind(pity, uid).run();
  return out.map(c => ({ c: c.c, f: c.f, new: c.isNew }));
}
async function cardsView(req, env, user, extra) {
  const w = await cardWallet(env, user.id), today = nyDay(), cards = await cardsOwned(env, user.id);
  return json(req, env, Object.assign({ tokens: w.tokens, packs: w.packs, pity: w.pity, dailyReady: w.daily_day !== today, next: secsToNyMidnight(), cards: cards.map(r => ({ c: r.card, f: r.foil, n: r.n })), gameTok: w.gday === today ? w.gtok : 0, tradesIn: (await env.DB.prepare("SELECT COUNT(*) AS n FROM ctrades WHERE b = ? AND status = 'pending'").bind(user.id).first()).n, trades: (await env.DB.prepare("SELECT COUNT(*) AS n FROM ctrades WHERE status = 'done' AND (a = ? OR b = ?)").bind(user.id, user.id).first()).n, tradeReqs: (await env.DB.prepare("SELECT t.id, u.name FROM ctrades t JOIN users u ON u.id = t.a WHERE t.b = ? AND t.status = 'pending' AND t.created > ? ORDER BY t.id DESC LIMIT 20").bind(user.id, Date.now() - TRADE_EXPIRE_MS).all()).results, tradeNews: (await env.DB.prepare("SELECT t.id, t.status, u.name FROM ctrades t JOIN users u ON u.id = t.b WHERE t.a = ? AND t.status IN ('done', 'declined') AND t.moved > ? ORDER BY t.id DESC LIMIT 20").bind(user.id, Date.now() - 3 * 864e5).all()).results }, extra || {}));
}
async function cardsOf(req, env, url, user) {   // a friend's collection (friends only): every card they own and how many
  const fid = String(url.searchParams.get("friend") || "");
  if (!/^\d{5,25}$/.test(fid)) return fail(req, env, 400, "Pick a friend.");
  if (!(await areFriends(env, user.id, fid))) return fail(req, env, 403, "You can only look at your friends’ cards.");
  const u = await env.DB.prepare("SELECT name FROM users WHERE id = ?").bind(fid).first();
  return json(req, env, { friend: fid, name: u ? u.name : "Friend", cards: (await cardsOwned(env, fid)).map(r => ({ c: r.card, f: r.foil, n: r.n })) });
}
async function cardsDaily(req, env, user) {
  const w = await cardWallet(env, user.id), today = nyDay();
  const r = await env.DB.prepare("UPDATE cardw SET daily_day = ? WHERE user_id = ? AND daily_day != ?").bind(today, user.id, today).run();
  if (!(r.meta && r.meta.changes)) return fail(req, env, 409, "You already opened today’s free pack.");
  return cardsView(req, env, user, { opened: await openPack(env, user.id, w) });
}
async function cardsBuy(req, env, user) {
  const b = await req.json().catch(() => ({})), n = Math.max(1, Math.min(5, Math.floor(Number(b.n) || 1)));
  const w = await cardWallet(env, user.id), r = await env.DB.prepare("UPDATE cardw SET tokens = tokens - ? WHERE user_id = ? AND tokens >= ?").bind(n * PACK_COST, user.id, n * PACK_COST).run();
  if (!(r.meta && r.meta.changes)) return fail(req, env, 400, "Not enough tokens. A pack costs " + PACK_COST + ".");
  const opened = []; let cur = w;
  for (let i = 0; i < n; i++) { opened.push(...await openPack(env, user.id, cur)); cur = await env.DB.prepare("SELECT * FROM cardw WHERE user_id = ?").bind(user.id).first(); }
  return cardsView(req, env, user, { opened });
}
async function cardsAchs(req, env, user) {   // tokens for achievements: ACH_TOK each, once per achievement, for at most ACH_TOK_MAX of them in total
  const b = await req.json().catch(() => ({})), ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String).filter(x => /^[A-Za-z0-9_]{1,40}$/.test(x)))].slice(0, 600);
  await cardWallet(env, user.id);
  const have = (await env.DB.prepare("SELECT COUNT(*) AS n FROM card_ach WHERE user_id = ?").bind(user.id).first()).n; let room = ACH_TOK_MAX - have, got = 0;
  for (const id of ids) {
    if (room <= 0) break;
    const r = await env.DB.prepare("INSERT OR IGNORE INTO card_ach (user_id, ach) VALUES (?, ?)").bind(user.id, id).run();
    if (r.meta && r.meta.changes) { got++; room--; }
  }
  if (got) await env.DB.prepare("UPDATE cardw SET tokens = tokens + ? WHERE user_id = ?").bind(got * ACH_TOK, user.id).run();
  return cardsView(req, env, user, { gained: got * ACH_TOK });
}
async function cardsRecycle(req, env, user) {   // turn a spare copy (you always keep one) into tokens
  const b = await req.json().catch(() => ({})), c = String(b.card), f = b.foil ? 1 : 0, m = /^(\d+)-([0-3])$/.exec(c);
  if (!m || Number(m[1]) >= CARD_CALLERS) return fail(req, env, 400, "Bad card.");
  await cardWallet(env, user.id);
  const r = await env.DB.prepare("UPDATE cards SET n = n - 1 WHERE user_id = ? AND card = ? AND foil = ? AND n > 1").bind(user.id, c, f).run();
  if (!(r.meta && r.meta.changes)) return fail(req, env, 400, "You need a spare copy to recycle.");
  const v = RECYCLE[Number(m[2])] * (f ? 3 : 1);
  await env.DB.prepare("UPDATE cardw SET tokens = tokens + ? WHERE user_id = ?").bind(v, user.id).run();
  return cardsView(req, env, user, { gained: v });
}
async function cardGameTokens(env, uid) {   // +GAME_TOK for a finished friend game, at most GAME_TOK_DAY a day
  const today = nyDay(); await cardWallet(env, uid);
  await env.DB.prepare("UPDATE cardw SET tokens = tokens + ?, gtok = CASE WHEN gday = ? THEN gtok + ? ELSE ? END, gday = ? WHERE user_id = ? AND (gday != ? OR gtok + ? <= ?)").bind(GAME_TOK, today, GAME_TOK, GAME_TOK, today, uid, today, GAME_TOK, GAME_TOK_DAY).run();
}
/* ---------- CARD TRADES ----------
   Friends only. Spares only (you always keep one of every card you own). Foils trade for foils, normal cards for normal cards. Three kinds of trade, all with fixed sizes so nobody can be fleeced:
     1 card  <-> 1 card of the SAME rarity,
     3 cards of one rarity -> 1 card of the NEXT rarity up ("trade up"),
     1 card -> 3 cards of the rarity below ("trade down", the other side of a trade up).
   The cards of an offer are stored as comma lists ("3-1,3-1,8-1"). Each player can finish TRADE_DAY_MAX trades a day. */
const TRADE_DAY_MAX = 5, TRADE_PENDING_MAX = 5, TRADE_EXPIRE_MS = 3 * 864e5, TRADE_UP = 3;
const parseCard = c => { const m = /^(\d+)-([0-3])$/.exec(String(c)); return m && Number(m[1]) < CARD_CALLERS ? { i: Number(m[1]), t: Number(m[2]) } : null; };
const cardList = x => (Array.isArray(x) ? x : String(x || "").split(",")).map(c => String(c).trim()).filter(Boolean);
const countOf = list => { const m = {}; for (const c of list) m[c] = (m[c] || 0) + 1; return m; };
function tradeShape(give, want) {   // is this a trade we allow? returns an error text or null
  const g = give.map(parseCard), w = want.map(parseCard);
  if (!g.length || !w.length || g.some(x => !x) || w.some(x => !x) || g.length > TRADE_UP || w.length > TRADE_UP) return "That is not a trade you can make.";
  const tg = g[0].t, tw = w[0].t;
  if (g.some(x => x.t !== tg) || w.some(x => x.t !== tw)) return "Each side of a trade has to be one rarity.";
  if (g.length === 1 && w.length === 1) return tg === tw && give[0] !== want[0] ? null : "A 1 for 1 trade swaps two different cards of the same rarity.";
  if (g.length === TRADE_UP && w.length === 1) return tw === tg + 1 ? null : "3 cards trade for 1 card of the next rarity up.";
  if (g.length === 1 && w.length === TRADE_UP) return tg === tw + 1 ? null : "1 card trades for 3 cards of the rarity below.";
  return "That is not a trade you can make.";
}
const tradesToday = (env, uid, day) => env.DB.prepare("SELECT COUNT(*) AS n FROM ctrades WHERE status = 'done' AND day = ? AND (a = ? OR b = ?)").bind(day, uid, uid).first().then(r => r.n);
const spareOf = async (env, uid, card, f) => { const r = await env.DB.prepare("SELECT n FROM cards WHERE user_id = ? AND card = ? AND foil = ?").bind(uid, card, f).first(); return r ? r.n - 1 : 0; };
const hasSpares = async (env, uid, list, f) => { for (const [c, n] of Object.entries(countOf(list))) if ((await spareOf(env, uid, c, f)) < n) return false; return true; };
async function tradesView(req, env, url, user, extra) {
  const now = Date.now(), today = nyDay();
  await env.DB.prepare("UPDATE ctrades SET status = 'expired', moved = ? WHERE status = 'pending' AND created < ? AND (a = ? OR b = ?)").bind(now, now - TRADE_EXPIRE_MS, user.id, user.id).run();
  const rows = (await env.DB.prepare("SELECT * FROM ctrades WHERE (a = ? OR b = ?) AND (status = 'pending' OR moved > ?) ORDER BY id DESC LIMIT 40").bind(user.id, user.id, now - 2 * 864e5).all()).results;
  const ids = [...new Set(rows.map(r => (r.a === user.id ? r.b : r.a)))], who = {};
  if (ids.length) for (const r of (await env.DB.prepare(`SELECT id, name, avatar, discord_name FROM users WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all()).results) who[r.id] = fInfo(url.origin, r);
  const list = [];
  for (const r of rows) {
    const mine = r.a === user.id, o = who[mine ? r.b : r.a] || { id: mine ? r.b : r.a, name: "Player" }, gv = cardList(r.give), wt = cardList(r.want);
    list.push({ id: r.id, mine, other: o, give: mine ? gv : wt, get: mine ? wt : gv, f: r.f, status: r.status, ok: r.status === "pending" && !mine ? await hasSpares(env, user.id, wt, r.f) : undefined });
  }
  return json(req, env, Object.assign({ list, left: Math.max(0, TRADE_DAY_MAX - await tradesToday(env, user.id, today)), max: TRADE_DAY_MAX }, extra || {}));
}
async function tradeNew(req, env, url, user) {
  const b = await req.json().catch(() => ({})), to = String(b.friend || ""), give = cardList(b.give), want = cardList(b.want), f = b.f ? 1 : 0;
  if (!/^\d{5,25}$/.test(to)) return fail(req, env, 400, "Pick a friend.");
  const bad = tradeShape(give, want); if (bad) return fail(req, env, 400, bad);
  if (!(await areFriends(env, user.id, to))) return fail(req, env, 403, "You can only trade with friends.");
  if (!(await hasSpares(env, user.id, give, f))) return fail(req, env, 400, "You can only trade spare copies. You keep one of every card.");
  const pend = (await env.DB.prepare("SELECT COUNT(*) AS n FROM ctrades WHERE a = ? AND status = 'pending'").bind(user.id).first()).n;
  if (pend >= TRADE_PENDING_MAX) return fail(req, env, 400, "You already have " + TRADE_PENDING_MAX + " offers waiting.");
  const gs = give.join(","), ws = want.join(",");
  if (await env.DB.prepare("SELECT 1 FROM ctrades WHERE a = ? AND b = ? AND give = ? AND want = ? AND f = ? AND status = 'pending'").bind(user.id, to, gs, ws, f).first()) return fail(req, env, 400, "You already sent that offer.");
  const now = Date.now();
  await env.DB.prepare("INSERT INTO ctrades (a, b, give, want, f, status, created, moved) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)").bind(user.id, to, gs, ws, f, now, now).run();
  return tradesView(req, env, url, user);
}
const addCard = (env, uid, card, f, n = 1) => env.DB.prepare("INSERT INTO cards (user_id, card, foil, n) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, card, foil) DO UPDATE SET n = n + ?").bind(uid, card, f, n, n).run();
const takeSpare = async (env, uid, card, f, n = 1) => { const r = await env.DB.prepare("UPDATE cards SET n = n - ? WHERE user_id = ? AND card = ? AND foil = ? AND n > ?").bind(n, uid, card, f, n).run(); return !!(r.meta && r.meta.changes); };
async function takeAll(env, uid, list, f) {   // take every card of the list (spares only); if one fails, put back what was taken
  const done = [];
  for (const [c, n] of Object.entries(countOf(list))) { if (!(await takeSpare(env, uid, c, f, n))) { for (const [d, k] of done) await addCard(env, uid, d, f, k); return false; } done.push([c, n]); }
  return true;
}
const giveAll = async (env, uid, list, f) => { for (const [c, n] of Object.entries(countOf(list))) await addCard(env, uid, c, f, n); };
async function tradeAct(req, env, url, user) {
  const b = await req.json().catch(() => ({})), id = Math.floor(Number(b.id)), act = String(b.act), now = Date.now(), today = nyDay();
  const t = await env.DB.prepare("SELECT * FROM ctrades WHERE id = ? AND (a = ? OR b = ?)").bind(id, user.id, user.id).first();
  if (!t) return fail(req, env, 404, "That offer is gone.");
  if (t.status !== "pending") return fail(req, env, 409, "That offer is already over.");
  if (act === "cancel" || act === "decline") {
    if ((act === "cancel") !== (t.a === user.id)) return fail(req, env, 403, "Not yours to do.");
    await env.DB.prepare("UPDATE ctrades SET status = ?, moved = ? WHERE id = ? AND status = 'pending'").bind(act === "cancel" ? "cancelled" : "declined", now, id).run();
    return tradesView(req, env, url, user);
  }
  if (act !== "accept" || t.b !== user.id) return fail(req, env, 400, "Bad request.");
  const give = cardList(t.give), want = cardList(t.want);
  if (tradeShape(give, want)) return fail(req, env, 400, "That offer isn’t valid.");
  if (!(await areFriends(env, t.a, t.b))) return fail(req, env, 403, "You are not friends any more.");
  if (await tradesToday(env, t.a, today) >= TRADE_DAY_MAX || await tradesToday(env, t.b, today) >= TRADE_DAY_MAX) return fail(req, env, 429, "One of you has used all " + TRADE_DAY_MAX + " trades for today.");
  const claim = await env.DB.prepare("UPDATE ctrades SET status = 'done', moved = ?, day = ? WHERE id = ? AND status = 'pending'").bind(now, today, id).run();
  if (!(claim.meta && claim.meta.changes)) return fail(req, env, 409, "That offer is already over.");
  const undo = () => env.DB.prepare("UPDATE ctrades SET status = 'pending', day = NULL WHERE id = ?").bind(id).run();
  if (!(await takeAll(env, t.a, give, t.f))) { await env.DB.prepare("UPDATE ctrades SET status = 'cancelled' WHERE id = ?").bind(id).run(); return fail(req, env, 409, "They no longer have those spare copies. The offer was cancelled."); }
  if (!(await takeAll(env, t.b, want, t.f))) { await giveAll(env, t.a, give, t.f); await undo(); return fail(req, env, 409, "You don’t have spare copies of the cards they want."); }
  await giveAll(env, t.b, give, t.f); await giveAll(env, t.a, want, t.f);
  return tradesView(req, env, url, user, { traded: true });
}
let cardBoardMemo = null;
async function cardsBoard(req, env, url) {
  if (!cardBoardMemo || Date.now() - cardBoardMemo.t > 60e3) {
    const rows = (await env.DB.prepare(
      `SELECT u.id, u.name, u.avatar, u.discord_name AS d, SUM(c.pts) AS v, COUNT(*) AS k FROM (SELECT user_id, (CASE substr(card, instr(card, '-') + 1) WHEN '0' THEN 1 WHEN '1' THEN 3 WHEN '2' THEN 8 ELSE 20 END) * (1 + foil) AS pts FROM cards WHERE n > 0) c
       JOIN users u ON u.id = c.user_id WHERE u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL) GROUP BY u.id ORDER BY v DESC, k DESC LIMIT 50`).all()).results;
    cardBoardMemo = { t: Date.now(), rows: rows.map(r => ({ ...r, avatar: avUrl(url.origin, r.id, r.avatar) })) };
  }
  return json(req, env, { rows: cardBoardMemo.rows });
}
async function dailyGet(req, env, user) {
  const r = await env.DB.prepare("SELECT day, total FROM daily WHERE user_id = ?").bind(user.id).first(), today = nyDay();
  return json(req, env, { day: today, claimed: !!r && r.day === today, total: r ? r.total : 0, next: secsToNyMidnight() });
}
async function dailyClaim(req, env, user) {
  const today = nyDay(), r = await env.DB.prepare("SELECT day, total FROM daily WHERE user_id = ?").bind(user.id).first();
  if (r && r.day === today) return json(req, env, { ok: false, already: true, day: today, total: r.total, next: secsToNyMidnight() });
  const w = r
    ? await env.DB.prepare("UPDATE daily SET day = ?, total = total + 1 WHERE user_id = ? AND day != ?").bind(today, user.id, today).run()
    : await env.DB.prepare("INSERT OR IGNORE INTO daily (user_id, day, total) VALUES (?, ?, 1)").bind(user.id, today).run();
  const now = await env.DB.prepare("SELECT total FROM daily WHERE user_id = ?").bind(user.id).first();
  if (!(w.meta && w.meta.changes)) return json(req, env, { ok: false, already: true, day: today, total: now ? now.total : 0, next: secsToNyMidnight() });   // a second tap at the same moment
  return json(req, env, { ok: true, day: today, total: now.total, next: secsToNyMidnight() });
}
/* ---------- friend challenges: 24 hours, one stat, whoever GAINS more wins. Scores are gains from each player's own starting number, so being far ahead
   gives no head start. Just for fun: no income reward, only a win record and achievements. The numbers come from each player's game (like the rest of the
   save), but every report is clamped to what is humanly possible in the time, so the most anyone can fake is "an extremely fast clicker". ---------- */
const CH_MAX = 3, CH_MS = 24 * 3600e3, CH_GRACE = 6 * 3600e3, CH_PER_SEC = { clicks: 12, play: 1 };
const chCap = (stat, ms) => Math.floor(CH_PER_SEC[stat] * Math.max(0, ms) / 1000) + (stat === "clicks" ? 100 : 60);
const chNum = v => { v = Number(v); return Number.isFinite(v) && v >= 0 && v < 1e15 ? v : null; };
function chResolve(row, now) {   // returns the winner letter if this challenge is over now, else null
  if (row.status !== "active" || now < row.endt) return null;
  if (!((row.af && row.bf) || now > row.endt + CH_GRACE)) return null;
  const da = row.a0 == null ? 0 : Math.max(0, (row.ac == null ? row.a0 : row.ac) - row.a0), db = row.b0 == null ? 0 : Math.max(0, (row.bc == null ? row.b0 : row.bc) - row.b0);
  return da > db ? "a" : db > da ? "b" : "t";
}
async function chSettle(env, rows, now) {
  for (const r of rows) { const w = chResolve(r, now); if (w) { await env.DB.prepare("UPDATE challenges SET status = 'done', winner = ? WHERE id = ? AND status = 'active'").bind(w, r.id).run(); r.status = "done"; r.winner = w; } }
}
async function chState(env, uid, info) {
  const now = Date.now();
  await env.DB.prepare("DELETE FROM challenges WHERE status = 'pending' AND created < ?").bind(now - CH_MS).run();
  if (Math.random() < .02) await env.DB.prepare("DELETE FROM challenges WHERE status = 'done' AND endt < ?").bind(now - 30 * 24 * 3600e3).run();
  const rows = (await env.DB.prepare("SELECT * FROM challenges WHERE (a = ? OR b = ?) AND (status != 'done' OR endt > ?) ORDER BY created DESC LIMIT 20").bind(uid, uid, now - 2 * 24 * 3600e3).all()).results;
  await chSettle(env, rows, now);
  const wins = (await env.DB.prepare("SELECT COUNT(*) AS n FROM challenges WHERE status = 'done' AND ((a = ? AND winner = 'a') OR (b = ? AND winner = 'b'))").bind(uid, uid).first()).n;
  const list = [];
  for (const r of rows) {
    const me = r.a === uid ? "a" : "b", opp = me === "a" ? r.b : r.a, oi = info[opp]; if (!oi) continue;
    const mine = { base: r[me + "0"], cur: r[me + "c"], fin: !!r[me + "f"] }, theirs = { base: r[(me === "a" ? "b" : "a") + "0"], cur: r[(me === "a" ? "b" : "a") + "c"], fin: !!r[(me === "a" ? "b" : "a") + "f"] };
    list.push({ id: r.id, stat: r.stat, status: r.status, mine_invite: r.status === "pending" && r.a === uid, created: r.created, start: r.start, end: r.endt, opp: oi, my: mine, their: theirs, result: r.status === "done" ? (r.winner === "t" ? "tie" : r.winner === me ? "win" : "loss") : null });
  }
  return { list, wins };
}
async function chNew(req, env, user) {
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad request."); }
  const to = String(b.to || ""), stat = String(b.stat || "");
  if (!CH_PER_SEC[stat]) return fail(req, env, 400, "Unknown challenge type.");
  if (!to || to === user.id || !(await areFriends(env, user.id, to))) return fail(req, env, 403, "You can only challenge friends.");
  const rx = await env.DB.prepare("SELECT banned FROM users WHERE id = ?").bind(to).first(); if (!rx || rx.banned) return fail(req, env, 404, "Player not found.");
  const now = Date.now();
  if ((await env.DB.prepare("SELECT 1 FROM challenges WHERE status IN ('pending','active') AND ((a = ? AND b = ?) OR (a = ? AND b = ?))").bind(user.id, to, to, user.id).first())) return fail(req, env, 400, "You already have a challenge going with them.");
  const mine = (await env.DB.prepare("SELECT COUNT(*) AS n FROM challenges WHERE status IN ('pending','active') AND (a = ? OR b = ?)").bind(user.id, user.id).first()).n;
  if (mine >= CH_MAX) return fail(req, env, 400, "You can have up to " + CH_MAX + " challenges at a time.");
  await env.DB.prepare("INSERT INTO challenges (a, b, stat, status, created) VALUES (?, ?, ?, 'pending', ?)").bind(user.id, to, stat, now).run();
  return json(req, env, { ok: true });
}
async function chRespond(req, env, user) {
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad request."); }
  const id = Math.floor(Number(b.id)), now = Date.now(), r = await env.DB.prepare("SELECT * FROM challenges WHERE id = ?").bind(id).first();
  if (!r || r.status !== "pending" || (r.a !== user.id && r.b !== user.id) || r.created < now - CH_MS) return fail(req, env, 404, "That challenge is gone.");
  if (b.accept && r.a === user.id) return fail(req, env, 404, "That challenge is gone.");   // only the invited friend can accept
  if (!b.accept) { await env.DB.prepare("DELETE FROM challenges WHERE id = ? AND status = 'pending'").bind(id).run(); return json(req, env, { ok: true, gone: true }); }
  const mine = (await env.DB.prepare("SELECT COUNT(*) AS n FROM challenges WHERE status IN ('pending','active') AND (a = ? OR b = ?) AND id != ?").bind(user.id, user.id, id).first()).n;
  if (mine >= CH_MAX) return fail(req, env, 400, "You can have up to " + CH_MAX + " challenges at a time.");
  const w = await env.DB.prepare("UPDATE challenges SET status = 'active', start = ?, endt = ? WHERE id = ? AND b = ? AND status = 'pending'").bind(now, now + CH_MS, id, user.id).run();
  return json(req, env, { ok: !!(w.meta && w.meta.changes) });
}
async function chReport(req, env, user) {
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad request."); }
  const id = Math.floor(Number(b.id)), kind = String(b.kind || ""), v = chNum(b.v), now = Date.now();
  const r = await env.DB.prepare("SELECT * FROM challenges WHERE id = ?").bind(id).first();
  if (!r || r.status !== "active" || v === null || (r.a !== user.id && r.b !== user.id)) return json(req, env, { ok: false });
  const me = r.a === user.id ? "a" : "b";
  if (r[me + "f"]) return json(req, env, { ok: true, done: true });
  if (kind === "base") { if (r[me + "0"] == null) await env.DB.prepare(`UPDATE challenges SET ${me}0 = ?, ${me}c = ? WHERE id = ? AND ${me}0 IS NULL`).bind(v, v, id).run(); return json(req, env, { ok: true }); }
  if (r[me + "0"] == null || (kind !== "cur" && kind !== "fin")) return json(req, env, { ok: false });
  if (kind === "fin" && now < r.endt - 60e3) return json(req, env, { ok: false, early: true });
  const base = r[me + "0"], cap = chCap(r.stat, Math.min(now, r.endt) - r.start), cur = Math.max(r[me + "c"] == null ? base : r[me + "c"], Math.min(v, base + cap));
  await env.DB.prepare(`UPDATE challenges SET ${me}c = ?${kind === "fin" ? `, ${me}f = 1` : ""} WHERE id = ? AND status = 'active'`).bind(cur, id).run();
  if (kind === "fin") { const row = await env.DB.prepare("SELECT * FROM challenges WHERE id = ?").bind(id).first(); await chSettle(env, [row], now); }
  return json(req, env, { ok: true });
}

/* ---------- daily gifts: one free gift per friend per New York day. The receiver gets a FIXED boost (the client decides the size, the server
   only counts), so a rich player gifting a new one changes nothing. Receiving is capped per day; the sender gets a tiny reward for their first few gifts of the day. ---------- */
const GIFT_CAP = 3, GIFT_REWARD_N = 3;
async function giftInfo(env, uid, today = nyDay()) {
  const sent = (await env.DB.prepare("SELECT receiver FROM gifts WHERE sender = ? AND day = ?").bind(uid, today).all()).results.map(r => r.receiver);
  const yday = nyDay(new Date(Date.now() - 24 * 3600e3));
  const wait = (await env.DB.prepare("SELECT COUNT(*) AS n FROM gifts WHERE receiver = ? AND cday IS NULL AND day IN (?, ?)").bind(uid, today, yday).first()).n;
  const got = (await env.DB.prepare("SELECT COUNT(*) AS n FROM gifts WHERE receiver = ? AND cday = ?").bind(uid, today).first()).n;
  const tot = (await env.DB.prepare("SELECT COUNT(*) AS n FROM gifts WHERE sender = ?").bind(uid).first()).n;
  const w = Math.min(wait, Math.max(0, GIFT_CAP - got));
  const from = w ? (await env.DB.prepare("SELECT u.name FROM gifts g JOIN users u ON u.id = g.sender WHERE g.receiver = ? AND g.cday IS NULL AND g.day IN (?, ?) ORDER BY g.day, g.sender LIMIT ?").bind(uid, today, yday, w).all()).results.map(r => r.name) : [];
  return { sentTo: sent, waiting: w, from, gotToday: got, cap: GIFT_CAP, sentTotal: tot, rewardLeft: Math.max(0, GIFT_REWARD_N - sent.length) };
}
async function giftSend(req, env, user) {
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad request."); }
  const to = String(b.to || "");
  if (!to || to === user.id) return fail(req, env, 400, "Pick a friend.");
  if (!(await areFriends(env, user.id, to))) return fail(req, env, 403, "You can only gift friends.");
  const rx = await env.DB.prepare("SELECT banned FROM users WHERE id = ?").bind(to).first();
  if (!rx || rx.banned) return fail(req, env, 404, "Player not found.");
  const today = nyDay(), w = await env.DB.prepare("INSERT OR IGNORE INTO gifts (sender, receiver, day) VALUES (?, ?, ?)").bind(user.id, to, today).run();
  const info = await giftInfo(env, user.id, today);
  if (!(w.meta && w.meta.changes)) return json(req, env, { ok: false, already: true, ...info });
  return json(req, env, { ok: true, reward: info.sentTo.length <= GIFT_REWARD_N, ...info });   // reward: this was one of the first few gifts today
}
async function giftClaim(req, env, user) {
  const today = nyDay(), yday = nyDay(new Date(Date.now() - 24 * 3600e3));
  const got = (await env.DB.prepare("SELECT COUNT(*) AS n FROM gifts WHERE receiver = ? AND cday = ?").bind(user.id, today).first()).n;
  const room = Math.max(0, GIFT_CAP - got);
  let n = 0; const from = [];
  if (room) {
    const rows = (await env.DB.prepare("SELECT sender, day FROM gifts WHERE receiver = ? AND cday IS NULL AND day IN (?, ?) ORDER BY day, sender LIMIT ?").bind(user.id, today, yday, room).all()).results;
    for (const r of rows) {   // each row is claimed by an UPDATE that only works once, so two taps at the same time can't double up
      const w = await env.DB.prepare("UPDATE gifts SET cday = ? WHERE sender = ? AND receiver = ? AND day = ? AND cday IS NULL").bind(today, r.sender, user.id, r.day).run();
      if (w.meta && w.meta.changes) { n++; from.push(r.sender); }
    }
  }
  const names = from.length ? (await env.DB.prepare(`SELECT name FROM users WHERE id IN (${from.map(() => "?").join(",")})`).bind(...from).all()).results.map(r => r.name) : [];
  return json(req, env, { ...(await giftInfo(env, user.id, today)), ok: true, n, claimedFrom: names });
}
async function putSave(req, env, user) {
  let body; try { body = await req.json(); } catch { return fail(req, env, 400, "Bad request."); }
  const baseRev = Number(body.baseRev) || 0, now = Date.now();
  const chk = checkSave(body.data, env, now);
  if (chk.error) return fail(req, env, 422, chk.error, chk.code ? { code: chk.code } : {});
  const st = chk.stats;
  const cur = await env.DB.prepare("SELECT " + META_COLS + ", json_extract(data, '$.t0') AS t0, (SELECT hfirst FROM ktca_hold WHERE user_id = ?1) AS hfirst, (SELECT hcut FROM ktca_hold WHERE user_id = ?1) AS hcut FROM saves WHERE user_id = ?1").bind(user.id).first();
  if (cur && baseRev !== cur.rev) return json(req, env, { error: "conflict", cloud: meta(cur) }, 409);
  if (cur && now - cur.updated < MIN_SAVE_GAP_MS) return fail(req, env, 429, "Too fast, try again in a few seconds.");
  const jump = await jumpCheck(env, user.id, cur, st, now);
  if (jump === "cut") return fail(req, env, 422, "An admin put your cloud save back to before a jump the game can’t make. This device still has that jump, so the cloud didn’t take it.", { code: "jump", cloud: meta(cur) });
  if (jump === "hold") {   // kept aside for an admin to look at: the game on this device carries on and syncs as normal, but the leaderboards, stamps and BAC News don't see it
    await env.DB.prepare("INSERT INTO ktca_hold (user_id, hdata, hat, hfirst, hbase, hclaim, hcut) VALUES (?1, ?2, ?3, ?3, ?4, ?5, 0) ON CONFLICT(user_id) DO UPDATE SET hdata = excluded.hdata, hat = excluded.hat, hclaim = excluded.hclaim, "
      + "hbase = CASE WHEN ktca_hold.hfirst > 0 THEN ktca_hold.hbase ELSE excluded.hbase END, hfirst = CASE WHEN ktca_hold.hfirst > 0 THEN ktca_hold.hfirst ELSE excluded.hfirst END")
      .bind(user.id, body.data, now, cur ? Number(cur.all_tot) || 0 : 0, st.all_tot).run();
    return json(req, env, { ok: true, rev: cur ? cur.rev : 0, updated: now, held: true });
  }
  let changes;
  if (cur) {
    const r = await env.DB.prepare(
      "UPDATE saves SET data=?, rev=rev+1, updated=?, all_tot=?, best=?, leg=?, ach=?, boss_w=?, ev_w=?, resets=?, play=?, ends=?, winters=? WHERE user_id=? AND rev=?"
    ).bind(body.data, now, st.all_tot, st.best, st.leg, st.ach, st.boss_w, st.ev_w, st.resets, st.play, st.ends, st.winters, user.id, cur.rev).run();
    changes = r.meta.changes;
  } else {
    const r = await env.DB.prepare(
      "INSERT INTO saves (user_id, data, rev, updated, all_tot, best, leg, ach, boss_w, ev_w, resets, play, ends, winters) VALUES (?,?,1,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO NOTHING"
    ).bind(user.id, body.data, now, st.all_tot, st.best, st.leg, st.ach, st.boss_w, st.ev_w, st.resets, st.play, st.ends, st.winters).run();
    changes = r.meta.changes;
  }
  if (!changes) {   // someone else (another device) wrote between our read and our write
    const now2 = await env.DB.prepare("SELECT " + META_COLS + " FROM saves WHERE user_id = ?").bind(user.id).first();
    return json(req, env, { error: "conflict", cloud: meta(now2) }, 409);
  }
  await logProgress(env, user.id, body.data, st, now);
  await stampKtcaSave(env, user.id, cur, st);   // big milestones go in BAC News
  return json(req, env, { ok: true, rev: cur ? cur.rev + 1 : 1, updated: now });
}

/* ---------- Keep the Call Alive: saves that jump faster than the game can ----------
   A total earned that grows faster than the game allows (a console cheat, an edited save) never reaches the leaderboards, stamps or BAC News. The save is
   kept aside in ktca_hold instead, and the player's game carries on syncing as normal, so nothing is ever lost when the check is wrong (two devices with
   different progress, say). An admin looks at it in 🛠 Admin → 👥 Players and either lets it count or throws it away. Once a save is waiting, every later
   save of theirs that is still well above their cloud save waits too, however long it takes (so waiting it out doesn't work).
   After an admin throws a jump away (or undoes a cheat that got in before this check), that player's jumps are refused for 30 days, with a box that offers
   them their cloud save.
   The allowance is huge: the total can grow 1,000 times for each hour since the last cloud save (and half an hour extra), plus 10 billion. Normal play
   grows a few times an hour at most. It goes by real time, not play time: income keeps coming in while the game is open and you are away. A save from
   another game (a different start time, like a second device's own game) is measured from that game's start. */
const HOLD_CUT_MS = 30 * 864e5;
async function jumpCheck(env, uid, cur, st, now) {   // → null (save it), "hold" (keep it aside for an admin) or "cut" (refuse it)
  const same = !!cur && Number(cur.t0) === Number(st.t0);
  const base = same ? Math.max(0, Number(cur.all_tot) || 0) : 0, after = Number(st.all_tot) || 0;
  if (after <= base * 2 + 1e10) return null;   // (nearly every save)
  const h = cur ? cur : await env.DB.prepare("SELECT hfirst, hcut FROM ktca_hold WHERE user_id = ?").bind(uid).first();
  if (h && now - (Number(h.hcut) || 0) < HOLD_CUT_MS) return "cut";
  if (h && Number(h.hfirst) > 0) return "hold";
  const hours = Math.max(0, now - (same ? Number(cur.updated) || now : Number(st.t0) || now)) / 36e5;
  return after > (base + 1e10) * Math.pow(1000, hours + 0.5) ? "hold" : null;
}

/** 🛠 A save that was kept aside: "count" puts it in the cloud (it was real), "drop" throws it away (it was a cheat: their jumps are then refused for 30 days). */
async function adminKtcaHold(req, env, user, ctx) {
  if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad request."); }
  const id = String(b.id || ""), now = Date.now();
  const h = await env.DB.prepare("SELECT * FROM ktca_hold WHERE user_id = ?").bind(id).first();
  if (!h || !(h.hfirst > 0) || !h.hdata) return fail(req, env, 404, "Nothing of theirs is waiting.");
  if (b.act === "drop") {
    await env.DB.prepare("UPDATE ktca_hold SET hdata = NULL, hfirst = 0, hcut = ? WHERE user_id = ?").bind(now, id).run();
    return json(req, env, { ok: true, dropped: true });
  }
  if (b.act !== "count") return fail(req, env, 400, "Bad request.");
  const chk = checkSave(h.hdata, env, now);
  if (chk.error) return fail(req, env, 422, "That save can’t be used any more: " + chk.error);
  const st = chk.stats, cur = await env.DB.prepare("SELECT data, " + META_COLS + " FROM saves WHERE user_id = ?").bind(id).first();
  const cols = [st.all_tot, st.best, st.leg, st.ach, st.boss_w, st.ev_w, st.resets, st.play, st.ends, st.winters];
  const q = [];
  if (cur) q.push(env.DB.prepare("INSERT INTO save_backups (user_id, data, created, why) VALUES (?, ?, ?, 'hold')").bind(id, cur.data, now),
    env.DB.prepare("UPDATE saves SET data=?, rev=rev+1, updated=?, all_tot=?, best=?, leg=?, ach=?, boss_w=?, ev_w=?, resets=?, play=?, ends=?, winters=? WHERE user_id=?").bind(h.hdata, now, ...cols, id),
    env.DB.prepare("DELETE FROM save_backups WHERE user_id = ? AND id NOT IN (SELECT id FROM save_backups WHERE user_id = ? ORDER BY created DESC LIMIT 3)").bind(id, id));
  else q.push(env.DB.prepare("INSERT INTO saves (user_id, data, rev, updated, all_tot, best, leg, ach, boss_w, ev_w, resets, play, ends, winters) VALUES (?,?,1,?,?,?,?,?,?,?,?,?,?,?)").bind(id, h.hdata, now, ...cols));
  q.push(env.DB.prepare("UPDATE ktca_hold SET hdata = NULL, hfirst = 0 WHERE user_id = ?").bind(id));
  await env.DB.batch(q);
  await logProgress(env, id, h.hdata, st, now);
  await stampKtcaSave(env, id, cur, st);
  return json(req, env, { ok: true, counted: true });
}

/* ---------- 🛠 undo a cheat in Keep the Call Alive (admins only: the 👥 Players list in the game's Admin menu) ----------
   Puts a player's save back to how it was before a jump that the game can't make (a console cheat). The total earned, Legacy, achievements and new calls go
   back to the last progress snapshot before it (progress_log keeps one about every 30 minutes). The current call starts over, since its callers and upgrades
   were bought with the fake commitment, and if Legacy went down, the Legacy tree is emptied so the real points can buy it again. The stamps and BAC News items
   that the fake total earned go too. Everything else stays (the story, minigames, cards, Arcade, friends). The save from before the undo is kept in
   save_backups. body: id, dry (only say what it would do), at (use the last snapshot before this time; else the one before the first jump),
   total (the total earned to go back to, when there's no snapshot). */
const KTCA_TOT_STAMPS = [["k_mil", 1e6], ["k_bil", 1e9], ["k_quad", 1e15], ["k_sext", 1e21], ["k_dec", 1e33]], KTCA_ACH_STAMPS = [["k_ach25", 25], ["k_ach100", 100], ["k_ach200", 200]];
async function adminKtcaRollback(req, env, user, url, ctx) {
  if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
  const b = await req.json().catch(() => ({})), id = String(b.id || ""), now = Date.now();
  if (!/^[\w-]{1,64}$/.test(id)) return fail(req, env, 400, "Bad id.");
  const cur = await env.DB.prepare("SELECT data, " + META_COLS + " FROM saves WHERE user_id = ?").bind(id).first();
  if (!cur) return fail(req, env, 404, "That player has no cloud save.");
  let d; try { d = JSON.parse(cur.data); } catch { return fail(req, env, 500, "Their save can’t be read."); }
  const log = (await env.DB.prepare("SELECT t, play, all_tot, leg, ach, resets FROM progress_log WHERE user_id = ? ORDER BY t").bind(id).all()).results;
  let jumpAt = null;   // the first snapshot over 1,000 times the one before it (and a trillion more)
  for (let i = 1; i < log.length; i++) if (log[i].all_tot > log[i - 1].all_tot * 1000 && log[i].all_tot - log[i - 1].all_tot > 1e12) { jumpAt = log[i].t; break; }
  const at = Number(b.at) > 0 ? Number(b.at) : jumpAt, manual = b.total != null && b.total !== "" && Number(b.total) >= 0;
  let snap = at ? [...log].reverse().find(r => r.t < at) || null : null;
  if (manual) snap = { t: at || now, all_tot: Number(b.total), leg: null, ach: null, resets: null };
  const points = log.slice(-60).map(r => [r.t, r.all_tot, r.leg, r.ach]);
  if (!snap) return json(req, env, { ok: false, needTotal: true, jumpAt, points, now: { tot: cur.all_tot, leg: cur.leg, ach: cur.ach } });
  const A = Math.max(0, Math.min(Number(d.allTot) || 0, snap.all_tot)), legB = Number(d.legBonus) || 0, oldLeg = Number(d.leg) || 0, ach = Array.isArray(d.ach) ? d.ach : [];
  const L = Math.max(0, Math.min(oldLeg, snap.leg != null ? snap.leg : BACMigrate.legFor(A) + legB));
  const nd = Object.assign({}, d, { allTot: A, tot: 0, commit: 0, own: (d.own || []).map(() => 0), up: [], leg: L,
    ach: ach.slice(0, snap.ach != null ? Math.min(ach.length, snap.ach) : ach.length), resets: snap.resets != null ? Math.min(Number(d.resets) || 0, snap.resets) : Number(d.resets) || 0,
    ce: (d.ce || []).map(v => Math.min(Math.max(0, Number(v) || 0), A)) });
  if (L < oldLeg) { nd.tree = {}; nd.respec = 0; }
  const chk = checkSave(JSON.stringify(nd), env, now);
  if (chk.error) return fail(req, env, 422, "The undone save wouldn’t pass the checks: " + chk.error);
  const st = chk.stats, gone = [...KTCA_TOT_STAMPS.filter(([, t]) => A < t).map(([k]) => k), ...(L < 1 ? ["k_leg"] : []), ...KTCA_ACH_STAMPS.filter(([, n]) => st.ach < n).map(([k]) => k)];
  const stamps = gone.length ? (await env.DB.prepare(`SELECT id FROM stamps WHERE user_id = ? AND id IN (${gone.map(() => "?").join(",")})`).bind(id, ...gone).all()).results.map(r => r.id) : [];
  const news = (await env.DB.prepare("SELECT id, v FROM news WHERE user_id = ? AND game = 'ktca' AND kind = 'ktca_tot'").bind(id).all()).results.filter(n => Number(n.v) > A);
  const later = log.filter(r => r.t > snap.t).length;
  const out = { ok: true, dry: !!b.dry, jumpAt, snapshot: snap.t, manual, points,
    before: { tot: cur.all_tot, leg: cur.leg, ach: cur.ach, resets: cur.resets }, after: { tot: st.all_tot, leg: st.leg, ach: st.ach, resets: st.resets },
    treeEmptied: L < oldLeg, stamps: stamps.map(k => ({ id: k, name: (SD.BY_ID[k] || {}).n || k })), news: news.length, logRows: later };
  if (b.dry) return json(req, env, out);
  const same = "EXISTS (SELECT 1 FROM saves WHERE user_id = ? AND rev = ?)";   // every step only happens if they haven't synced since we read their save (the save itself goes last)
  const r = await env.DB.batch([
    env.DB.prepare(`INSERT INTO save_backups (user_id, data, created, why) SELECT ?, ?, ?, 'rollback' WHERE ${same}`).bind(id, cur.data, now, id, cur.rev),
    ...(stamps.length ? [env.DB.prepare(`DELETE FROM stamps WHERE user_id = ? AND id IN (${stamps.map(() => "?").join(",")}) AND ${same}`).bind(id, ...stamps, id, cur.rev)] : []),
    ...(news.length ? [env.DB.prepare(`DELETE FROM news WHERE id IN (${news.map(() => "?").join(",")}) AND ${same}`).bind(...news.map(n => n.id), id, cur.rev)] : []),
    env.DB.prepare(`DELETE FROM progress_log WHERE user_id = ? AND t > ? AND ${same}`).bind(id, snap.t, id, cur.rev),
    env.DB.prepare(`INSERT INTO ktca_hold (user_id, hcut) SELECT ?, ? WHERE ${same} ON CONFLICT(user_id) DO UPDATE SET hcut = excluded.hcut, hdata = NULL, hfirst = 0`).bind(id, now, id, cur.rev),   // their next jumps are refused for 30 days
    env.DB.prepare("UPDATE saves SET data=?, rev=rev+1, updated=?, all_tot=?, best=?, leg=?, ach=?, boss_w=?, ev_w=?, resets=?, play=?, ends=?, winters=? WHERE user_id=? AND rev=?")
      .bind(JSON.stringify(nd), now, st.all_tot, st.best, st.leg, st.ach, st.boss_w, st.ev_w, st.resets, st.play, st.ends, st.winters, id, cur.rev),
    env.DB.prepare("DELETE FROM save_backups WHERE user_id = ? AND id NOT IN (SELECT id FROM save_backups WHERE user_id = ? ORDER BY id DESC LIMIT 3)").bind(id, id),
  ]);
  const upd = r[r.length - 2];
  if (!(upd && upd.meta && upd.meta.changes)) return fail(req, env, 409, "They synced just now. Try again.");
  ctx.waitUntil(Promise.all([...Object.keys(BOARDS).map(x => "/leaderboard?board=" + x), "/stamps/news", "/stamps/top", "/stamps/stats"].map(p => caches.default.delete(new Request(url.origin + p)))));
  return json(req, env, out);
}

/* ---------- public data ---------- */
/** Rebalances any saves still in the old layout (up to 40 per call). Runs when the leaderboard is rebuilt, so players who never come back still get set back
    and the boards show the new numbers by themselves. Once everyone is migrated this finds nothing. Returns how many it changed. */
async function migrateOld(env, url) {
  const { results } = await env.DB.prepare("SELECT user_id, rev, data FROM saves WHERE data NOT LIKE '%\"sv\":2%' LIMIT 40").all();
  const stmts = [];
  for (const row of results) { const mg = migrateRow(row); if (mg) stmts.push(migStmt(env, row.user_id, row.rev, mg)); }
  if (stmts.length) {
    await env.DB.batch(stmts);
    await Promise.all(Object.keys(BOARDS).map(b => caches.default.delete(new Request(url.origin + "/leaderboard?board=" + b))));
  }
  return stmts.length;
}

/** Fills in Discord usernames that are still missing (accounts from before the update, who haven't logged in since). Needs the optional DISCORD_BOT_TOKEN secret:
    a bot can look up any user's PUBLIC profile by id, so nobody has to log in again. A few per leaderboard rebuild, until none are left. */
async function fillDiscordNames(env, url) {
  if (!env.DISCORD_BOT_TOKEN) return 0;
  const { results } = await env.DB.prepare("SELECT id, discord_id FROM users WHERE discord_id IS NOT NULL AND discord_name IS NULL LIMIT 5").all();
  let n = 0;
  for (const u of results) {
    let du = null;
    try { const r = await fetch("https://discord.com/api/v10/users/" + u.discord_id, { headers: { Authorization: "Bot " + env.DISCORD_BOT_TOKEN } }); if (r.status === 429) break; if (r.ok) du = await r.json(); } catch { break; }
    await env.DB.prepare("UPDATE users SET discord_name = ?, discord_display = COALESCE(?, discord_display), discord_avatar = COALESCE(?, discord_avatar) WHERE id = ?")   // "" = looked up but nothing found, so we don't ask again
      .bind(du ? String(du.username || "").slice(0, 40) : "", du ? String(du.global_name || du.username || "").slice(0, 40) : null, du ? discordAvatar(du) : null, u.id).run();
    await refreshProfile(env, u.id); n++;
  }
  if (n) await Promise.all(Object.keys(BOARDS).map(b => caches.default.delete(new Request(url.origin + "/leaderboard?board=" + b))));
  return n;
}

async function leaderboard(req, env, url, ctx) {
  const board = url.searchParams.get("board") || "tot";
  const col = BOARDS[board];
  if (!col) return fail(req, env, 400, "Unknown board.");
  const cache = caches.default, key = new Request(url.origin + "/leaderboard?board=" + board);
  let hit = await cache.match(key);
  let payload;
  if (hit) payload = await hit.text();
  else {
    await migrateOld(env, url);
    await fillDiscordNames(env, url);
    const rows = await env.DB.prepare(
      `SELECT u.id, u.name, u.avatar, u.discord_name AS d, s.${col} AS v FROM saves s JOIN users u ON u.id = s.user_id WHERE u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL) ORDER BY s.${col} DESC LIMIT 50`
    ).all();
    payload = JSON.stringify({ board, rows: rows.results.map(r => ({ ...r, avatar: avUrl(url.origin, r.id, r.avatar) })) });
    ctx.waitUntil(cache.put(key, new Response(payload, { headers: { "Cache-Control": "public, max-age=60" } })));
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...corsHeaders(req, env) } });
}

/** Just you and your accepted friends, ranked on one board. Friends already see each other's profiles, so this ignores the "hidden from leaderboards" switch. */
async function friendBoard(req, env, url, user) {
  const board = url.searchParams.get("board") || "tot", col = BOARDS[board];
  if (!col) return fail(req, env, 400, "Unknown board.");
  const ids = [...new Set([user.id, ...(await friendIds(env, user.id))])];
  const rows = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name AS d, s.${col} AS v FROM users u JOIN saves s ON s.user_id = u.id WHERE u.banned = 0 AND u.id IN (${ids.map(() => "?").join(",")}) ORDER BY s.${col} DESC, u.name LIMIT 100`).bind(...ids).all()).results;
  return json(req, env, { board, rows: rows.map(r => ({ ...r, avatar: avUrl(url.origin, r.id, r.avatar) })) });
}

/* ---------- Achievement rarity: how many of the players shown on the leaderboards have each achievement (recounted at most every 5 minutes) ---------- */
async function achStats(req, env, ctx) {
  const cache = caches.default, key = new Request(new URL(req.url).origin + "/achstats");
  const hit = await cache.match(key); let payload;
  if (hit) payload = await hit.text();
  else {
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM saves s JOIN users u ON u.id = s.user_id WHERE u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL)").first()).n;   // exactly the players the leaderboards show, so the numbers match
    const rows = (await env.DB.prepare("SELECT j.value AS id, COUNT(*) AS c FROM saves s JOIN users u ON u.id = s.user_id, json_each(s.data, '$.ach') j WHERE u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL) GROUP BY j.value").all()).results;
    const c = {}; for (const r of rows) if (typeof r.id === "string" && r.id.length < 40) c[r.id] = r.c;
    payload = JSON.stringify({ n, c, t: Date.now() });
    ctx.waitUntil(cache.put(key, new Response(payload, { headers: { "Cache-Control": "public, max-age=300" } })));
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...corsHeaders(req, env) } });
}

/* ---------- Arcade high scores (minigames; nothing here counts toward anything real) ---------- */
const ARCADE_MAX = { brk: 5000, mole: 3000, simon: 60, hang: 2000, snake: 4000, dino: 100000, flap: 5000, mem: 2000, c4: 2000, cross: 5000, uno: 2000, m3: 100000, mine: 2000, pong: 500, inv: 20000, rhy: 100000, dash: 5000, chess: 2000 };   // sanity caps per game
async function arcadeTop(req, env, url) {
  const g = url.searchParams.get("game");
  if (!ARCADE_MAX[g]) return fail(req, env, 400, "Unknown game.");
  const rows = (await env.DB.prepare(
    "SELECT u.id, u.name, u.avatar, u.discord_name AS d, a.score AS v FROM arcade a JOIN users u ON u.id = a.user_id WHERE a.game = ? AND u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL) ORDER BY a.score DESC, a.updated ASC LIMIT 25"
  ).bind(g).all()).results;
  return json(req, env, { game: g, rows: rows.map(r => ({ ...r, avatar: avUrl(url.origin, r.id, r.avatar) })) });
}
async function arcadeSubmit(req, env, user) {
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad JSON."); }
  const g = String(b.game || ""), sc = Math.floor(Number(b.score));
  if (!ARCADE_MAX[g]) return fail(req, env, 400, "Unknown game.");
  if (!Number.isFinite(sc) || sc < 0 || sc > ARCADE_MAX[g]) return fail(req, env, 400, "That score is out of range.");
  const old = await env.DB.prepare("SELECT score FROM arcade WHERE game = ? AND user_id = ?").bind(g, user.id).first();
  if (!old) await env.DB.prepare("INSERT OR IGNORE INTO arcade (game, user_id, score, updated) VALUES (?, ?, ?, ?)").bind(g, user.id, sc, Date.now()).run();
  else if (sc > old.score) await env.DB.prepare("UPDATE arcade SET score = ?, updated = ? WHERE game = ? AND user_id = ?").bind(sc, Date.now(), g, user.id).run();
  const best = Math.max(sc, old ? old.score : 0);
  const named = !!(user.name_custom || user.discord_id);
  const r = await env.DB.prepare("SELECT COUNT(*) + 1 AS rank FROM arcade a JOIN users u ON u.id = a.user_id WHERE a.game = ? AND u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL) AND a.score > ?").bind(g, best).first();
  return json(req, env, { best, rank: user.public && named ? r.rank : null });
}

async function myRank(req, env, url, user) {
  const col = BOARDS[url.searchParams.get("board") || "tot"];
  if (!col) return fail(req, env, 400, "Unknown board.");
  const mine = await env.DB.prepare(`SELECT ${col} AS v FROM saves WHERE user_id = ?`).bind(user.id).first();
  if (!mine) return json(req, env, { rank: null });
  const r = await env.DB.prepare(
    `SELECT COUNT(*) + 1 AS rank FROM saves s JOIN users u ON u.id = s.user_id WHERE u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL) AND s.${col} > ?`
  ).bind(mine.v).first();
  const named = !!(user.name_custom || user.discord_id);
  return json(req, env, { rank: user.public && named ? r.rank : null, value: mine.v, hidden: !user.public, needName: !named });
}

/* Who has this achievement? Only players the leaderboards show; recounted at most every 5 minutes per achievement. */
async function achWho(req, env, ctx, url) {
  const id = url.searchParams.get("id") || "";
  if (!/^[A-Za-z0-9_]{1,40}$/.test(id)) return fail(req, env, 400, "Bad achievement id.");
  const cache = caches.default, key = new Request(url.origin + "/achwho?id=" + id);
  const hit = await cache.match(key); let payload;
  if (hit) payload = await hit.text();
  else {
    const rows = (await env.DB.prepare("SELECT u.id, u.name, u.avatar, u.discord_name AS d FROM saves s JOIN users u ON u.id = s.user_id WHERE u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL) AND EXISTS (SELECT 1 FROM json_each(s.data, '$.ach') j WHERE j.value = ?) ORDER BY s.all_tot DESC LIMIT 200").bind(id).all()).results;
    payload = JSON.stringify({ id, rows: rows.map(r => ({ ...r, avatar: avUrl(url.origin, r.id, r.avatar) })) });
    ctx.waitUntil(cache.put(key, new Response(payload, { headers: { "Cache-Control": "public, max-age=300" } })));
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...corsHeaders(req, env) } });
}

/* A small, safe view of the save for the profile page: only counters, ids and medals (never anything personal). */
function profileExtra(raw) {
  let s; try { s = JSON.parse(raw); } catch { return null; }
  if (!s || typeof s !== "object") return null;
  const n = (v, mx = 1e300) => (typeof v === "number" && isFinite(v) && v >= 0 ? Math.min(v, mx) : 0);
  const obj = o => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
  const medals = {}, beaten = {}, ivw = {};
  for (const [k, v] of Object.entries(obj(s.gM)).slice(0, 40)) if (/^[a-z0-9]{1,12}$/.test(k)) if (typeof v === "number" && v >= 0) medals[k] = Math.min(3, Math.floor(v));
  for (const k of Object.keys(obj(s.gD)).slice(0, 40)) if (/^[a-z0-9]{1,12}$/.test(k) && s.gD[k]) beaten[k] = 1;
  for (const [k, v] of Object.entries(obj(s.iv)).slice(0, 40)) if (/^[a-z0-9]{1,12}$/.test(k)) ivw[k] = Math.floor(n(v && v.w, 1e6));
  const rng = obj(s.rng);
  return {
    ach: (Array.isArray(s.ach) ? s.ach : []).filter(a => typeof a === "string" && a.length < 40).slice(0, 600),
    own: (Array.isArray(s.own) ? s.own : []).slice(0, 100).map(v => Math.floor(n(v, 1e6))),
    allTot: n(s.allTot), st: Math.floor(n(s.st, 500)), done: (Array.isArray(s.done) ? s.done : []).filter(v => v === 1 || v === 2 || v === 3),
    up: Array.isArray(s.up) ? Math.min(s.up.length, 1000) : 0, tree: Object.keys(obj(s.tree)).length,
    clicks: Math.floor(n(s.clicks)), gold: Math.floor(n(s.gold)), buys: Math.floor(n(s.buys)),
    medals, beaten, ivw, rngRolls: Math.floor(n(rng.rolls, 1e6)), rngBadges: Object.keys(obj(rng.badges)).length,
  };
}

async function profile(req, env, id) {
  if (!/^\d{5,25}$/.test(id)) return fail(req, env, 400, "Bad id.");
  const r = await env.DB.prepare(
    "SELECT u.id, u.name, u.avatar, u.created, u.discord_name, s.data, s.all_tot, s.best, s.leg, s.ach, s.boss_w, s.ev_w, s.resets, s.play, s.ends, s.winters, s.updated FROM users u JOIN saves s ON s.user_id = u.id WHERE u.id = ? AND u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL)"
  ).bind(id).first();
  if (!r) return fail(req, env, 404, "Profile not found or private.");
  return json(req, env, { id: r.id, name: r.name, avatar: avUrl(new URL(req.url).origin, r.id, r.avatar), discord: r.discord_name || null, joined: r.created, lastSync: r.updated,
    stats: { allTot: r.all_tot, best: r.best, leg: r.leg, ach: r.ach, bossW: r.boss_w, evW: r.ev_w, resets: r.resets, play: r.play, ends: r.ends, winters: r.winters }, x: profileExtra(r.data) },
    200, { "Cache-Control": "public, max-age=30" });
}

/* ---------- A player's page in every BAC game (the hub, BACopoly and the ⚖️ compare window): their stats from both games, and their record against you ---------- */
async function relOf(env, me, them) {
  const r = await env.DB.prepare("SELECT a, status FROM friendships WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)").bind(me, them, them, me).first();
  return !r ? null : r.status === "accepted" ? "friend" : r.a === me ? "sent" : "incoming";
}
async function ktcaCard(env, id) {
  const r = await env.DB.prepare("SELECT all_tot, best, leg, ach, boss_w, ev_w, play, ends, winters, updated FROM saves WHERE user_id = ?").bind(id).first();
  if (!r) return null;
  const c = await env.DB.prepare("SELECT COUNT(DISTINCT card) AS n FROM cards WHERE user_id = ? AND n > 0").bind(id).first().catch(() => null);
  return { allTot: r.all_tot || 0, best: r.best || 0, leg: r.leg || 0, ach: r.ach || 0, bossW: r.boss_w || 0, evW: r.ev_w || 0, play: r.play || 0, ends: r.ends || 0, winters: r.winters || 0, cards: c ? c.n : 0, last: r.updated || 0 };
}
async function people(req, env, url, user, id) {
  const self = id === user.id;
  const u = await env.DB.prepare("SELECT id, name, avatar, discord_name, created, public, banned, name_custom, discord_id FROM users WHERE id = ?").bind(id).first();
  if (!u || u.banned) return fail(req, env, 404, "That player isn’t available.");
  const rel = self ? "me" : await relOf(env, user.id, id);
  if (!self && rel !== "friend" && !(u.public && (u.name_custom || u.discord_id))) return fail(req, env, 404, "That profile is private.");
  const out = { p: { ...fInfo(url.origin, u), joined: u.created, rel }, ktca: await ktcaCard(env, id), poly: await polyCard(env, id), life: await lifeCard(env, id), mon: await monCard(env, id), stamps: await stampCard(env, id) };
  if (!self) {
    const [a, b] = pairKey(user.id, id), fg = (await env.DB.prepare("SELECT game, aw, bw, dr FROM frecord WHERE a = ? AND b = ?").bind(a, b).all()).results;
    out.vs = { poly: await polyVs(env, user.id, id), fg: fg.map(r => ({ game: r.game, name: (BACFG.GAMES[r.game] || {}).name || r.game, icon: (BACFG.GAMES[r.game] || {}).icon || "🎮", me: user.id === a ? r.aw : r.bw, them: user.id === a ? r.bw : r.aw, dr: r.dr })) };
    out.mine = { ktca: await ktcaCard(env, user.id), poly: await polyCard(env, user.id), life: await lifeCard(env, user.id), mon: await monCard(env, user.id), stamps: await stampCard(env, user.id) };
  }
  return json(req, env, out);
}
async function rivals(req, env, url, user) {   // BACopoly: the people you've played the most ranked games with, and your record against each
  const list = await polyRivals(env, user.id);
  if (!list.length) return json(req, env, { rivals: [] });
  const info = {}; for (const r of (await env.DB.prepare(`SELECT id, name, avatar, discord_name FROM users WHERE banned = 0 AND id IN (${list.map(() => "?").join(",")})`).bind(...list.map(x => x.id)).all()).results) info[r.id] = fInfo(url.origin, r);
  return json(req, env, { rivals: list.filter(x => info[x.id]).map(x => ({ ...info[x.id], games: x.games, me: x.me, them: x.them })) });
}

/* ---------- Friends: requests, friends-only leaderboards, and turn-based games (no prizes, no messaging) ---------- */
const ELIGIBLE = "u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL)";   // same people the leaderboards show
const MAX_FRIENDS = 60, MAX_PENDING_OUT = 30, MAX_ACTIVE_GAMES = 12, GAME_EXPIRE_MS = 14 * DAY, FR_DONE_KEEP_MS = 2 * DAY;
const fInfo = (origin, r) => ({ id: r.id, name: r.name, avatar: avUrl(origin, r.id, r.avatar), d: r.discord_name || null });
const hasName = u => !!(u.name_custom || u.discord_id);
const pairKey = (x, y) => (x < y ? [x, y] : [y, x]);
async function friendIds(env, uid) {   // everyone I have an accepted friendship with
  const rs = (await env.DB.prepare("SELECT a, b FROM friendships WHERE status = 'accepted' AND (a = ? OR b = ?)").bind(uid, uid).all()).results;
  return rs.map(r => (r.a === uid ? r.b : r.a));
}
const areFriends = async (env, x, y) => !!(await env.DB.prepare("SELECT 1 FROM friendships WHERE status = 'accepted' AND ((a = ? AND b = ?) OR (a = ? AND b = ?))").bind(x, y, y, x).first());

/* Friends list order: most recently synced first. Friends whose syncs are within SAME_WINDOW of each other (so they could both be playing right now)
   count as a tie and go alphabetically. A tie group starts at its newest friend and takes everyone synced within the window of that friend. */
const SAME_WINDOW = 6 * 60 * 1000;      // the game syncs about every 5 minutes while open, so 6 minutes means "playing at the same time"
function friendOrder(x, y) { return (y.seen - x.seen) || x.name.localeCompare(y.name); }
function sortFriends(list) {
  const byTime = [...list].sort(friendOrder), out = [];
  for (let i = 0; i < byTime.length;) {
    const head = byTime[i].seen; let j = i; while (j < byTime.length && (head - byTime[j].seen) < SAME_WINDOW) j++;
    out.push(...byTime.slice(i, j).sort((x, y) => x.name.localeCompare(y.name))); i = j;
  }
  return out;
}
async function friendsState(req, env, url, user) {
  const rs = (await env.DB.prepare("SELECT a, b, status FROM friendships WHERE a = ? OR b = ?").bind(user.id, user.id).all()).results;
  const ids = [...new Set(rs.map(r => (r.a === user.id ? r.b : r.a)))];
  const info = {};
  if (ids.length) {
    const q = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name, s.updated AS seen, s.all_tot FROM users u LEFT JOIN saves s ON s.user_id = u.id WHERE u.banned = 0 AND u.id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all()).results;
    for (const r of q) info[r.id] = { ...fInfo(url.origin, r), seen: r.seen || 0, tot: r.all_tot || 0 };
  }
  const out = { friends: [], incoming: [], outgoing: [] };
  for (const r of rs) {
    const other = r.a === user.id ? r.b : r.a, i = info[other]; if (!i) continue;
    if (r.status === "accepted") out.friends.push(i); else if (r.a === user.id) out.outgoing.push(i); else out.incoming.push(i);
  }
  out.friends = sortFriends(out.friends);
  try { out.gifts = await giftInfo(env, user.id); } catch (e) { out.gifts = null; }
  try { const c = await chState(env, user.id, info); out.challenges = c.list; out.cwins = c.wins; } catch (e) { out.challenges = null; }
  return json(req, env, out);
}
async function friendSearch(req, env, url, user) {
  const q = String(url.searchParams.get("q") || "").normalize("NFKC").trim().slice(0, 24);
  let rel = null;
  const relMap = async rows => { const m = {}; if (rows.length) for (const r of (await env.DB.prepare("SELECT a, b, status FROM friendships WHERE a = ? OR b = ?").bind(user.id, user.id).all()).results) m[r.a === user.id ? r.b : r.a] = r.status === "accepted" ? "friend" : r.a === user.id ? "sent" : "incoming"; return m; };
  if (q.length < 2) {   // no search text: a scrollable list of everyone who can be added (A to Z), 30 at a time
    const off = Math.max(0, Math.min(5000, Math.floor(Number(url.searchParams.get("offset")) || 0)));
    const all = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name FROM users u WHERE ${ELIGIBLE} AND u.id != ? ORDER BY lower(u.name) ASC, u.id ASC LIMIT 31 OFFSET ?`).bind(user.id, off).all()).results;
    const m = await relMap(all), page = all.slice(0, 30);
    return json(req, env, { rows: page.map(r => ({ ...fInfo(url.origin, r), rel: m[r.id] || null })), more: all.length > 30, next: off + 30 });
  }
  const like = "%" + q.replace(/[\\%_]/g, c => "\\" + c) + "%";
  const rows = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name FROM users u WHERE ${ELIGIBLE} AND u.id != ? AND (u.name LIKE ? ESCAPE '\\' OR u.discord_name LIKE ? ESCAPE '\\') ORDER BY (lower(u.name) = lower(?)) DESC, length(u.name) ASC LIMIT 12`).bind(user.id, like, like, q).all()).results;
  rel = await relMap(rows);
  return json(req, env, { rows: rows.map(r => ({ ...fInfo(url.origin, r), rel: rel[r.id] || null })) });
}
async function friendAction(req, env, user, action) {
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad JSON."); }
  const id = String(b.id || ""); if (!/^\d{5,25}$/.test(id) || id === user.id) return fail(req, env, 400, "Bad player.");
  const row = (x, y) => env.DB.prepare("SELECT status FROM friendships WHERE a = ? AND b = ?").bind(x, y).first();
  if (action === "add") {
    if (!hasName(user)) return fail(req, env, 403, "Pick a leaderboard name in your account first.");
    const t = await env.DB.prepare(`SELECT u.id FROM users u WHERE ${ELIGIBLE} AND u.id = ?`).bind(id).first();
    if (!t) return fail(req, env, 404, "That player isn’t available.");
    const mine = await row(user.id, id), theirs = await row(id, user.id);
    if ((mine && mine.status === "accepted") || (theirs && theirs.status === "accepted")) return json(req, env, { ok: true, rel: "friend" });
    if (theirs) {   // they already asked me: adding them back just accepts
      if ((await friendIds(env, user.id)).length >= MAX_FRIENDS) return fail(req, env, 400, "Your friend list is full (" + MAX_FRIENDS + ").");
      await env.DB.prepare("UPDATE friendships SET status = 'accepted' WHERE a = ? AND b = ?").bind(id, user.id).run();
      return json(req, env, { ok: true, rel: "friend" });
    }
    if (mine) return json(req, env, { ok: true, rel: "sent" });
    const k = "fr:" + user.id; if ((await rateGet(env, k))?.n >= 25) return fail(req, env, 429, "That’s a lot of friend requests. Try again in a while.");
    if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM friendships WHERE a = ? AND status = 'pending'").bind(user.id).first()).n >= MAX_PENDING_OUT) return fail(req, env, 400, "You have too many waiting requests. Cancel some first.");
    if ((await friendIds(env, user.id)).length >= MAX_FRIENDS) return fail(req, env, 400, "Your friend list is full (" + MAX_FRIENDS + ").");
    await rateHit(env, k, 3600e3);
    await env.DB.prepare("INSERT OR IGNORE INTO friendships (a, b, status, created) VALUES (?, ?, 'pending', ?)").bind(user.id, id, Date.now()).run();
    return json(req, env, { ok: true, rel: "sent" });
  }
  if (action === "accept") {
    if ((await friendIds(env, user.id)).length >= MAX_FRIENDS) return fail(req, env, 400, "Your friend list is full (" + MAX_FRIENDS + ").");
    const r = await env.DB.prepare("UPDATE friendships SET status = 'accepted' WHERE a = ? AND b = ? AND status = 'pending'").bind(id, user.id).run();
    return r.meta && r.meta.changes ? json(req, env, { ok: true }) : fail(req, env, 404, "That request is gone.");
  }
  if (action === "decline") {   // also cancels a request I sent
    await env.DB.prepare("DELETE FROM friendships WHERE status = 'pending' AND ((a = ? AND b = ?) OR (a = ? AND b = ?))").bind(id, user.id, user.id, id).run();
    return json(req, env, { ok: true });
  }
  if (action === "remove") {
    await env.DB.prepare("DELETE FROM friendships WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)").bind(id, user.id, user.id, id).run();
    await env.DB.prepare("DELETE FROM fgames WHERE status = 'active' AND ((p0 = ? AND p1 = ?) OR (p0 = ? AND p1 = ?))").bind(id, user.id, user.id, id).run();
    await env.DB.prepare("DELETE FROM challenges WHERE status != 'done' AND ((a = ? AND b = ?) OR (a = ? AND b = ?))").bind(id, user.id, user.id, id).run();
    return json(req, env, { ok: true });
  }
  return fail(req, env, 400, "Unknown action.");
}
async function friendsBoard(req, env, url, user) {
  const col = BOARDS[url.searchParams.get("board") || "tot"];
  if (!col) return fail(req, env, 400, "Unknown board.");
  const ids = [user.id, ...(await friendIds(env, user.id))];
  const rows = (await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.discord_name AS d, s.${col} AS v FROM saves s JOIN users u ON u.id = s.user_id WHERE u.banned = 0 AND (u.id = ? OR u.public = 1) AND u.id IN (${ids.map(() => "?").join(",")}) ORDER BY s.${col} DESC LIMIT 100`).bind(user.id, ...ids).all()).results;
  return json(req, env, { board: url.searchParams.get("board") || "tot", rows: rows.map(r => ({ ...r, avatar: avUrl(url.origin, r.id, r.avatar) })) });
}

/* ---- friend games ---- */
/* ---------- WAGERS on friend games ----------
   A game can carry a wager: kind "t" = tokens (WAGER_TOK amounts) or "c" = one spare card each of the same rarity (and foil kind). It stays an OFFER until the friend accepts; then both stakes are held
   (escrow) and the winner gets both. A draw gives everyone their own stake back. Every wagered game also has a move clock: you have W_BASE per move, and each time you wait past
   W_LATE of it your own clock shrinks (x W_SHRINK, never below W_FLOOR). If a clock runs out, that player forfeits (checked whenever someone looks at the game). */
const WAGER_TOK = [5, 10, 25], WAGER_DAY_MAX = 3, W_BASE = 24 * 3600e3, W_FLOOR = 6 * 3600e3, W_LATE = .75, W_SHRINK = .7;
const wAllow = late => Math.max(W_FLOOR, Math.round(W_BASE * Math.pow(W_SHRINK, late)));
const getW = (env, id) => env.DB.prepare("SELECT * FROM fwagers WHERE game_id = ?").bind(id).first();
function wagerOut(w, g) {
  if (!w) return null;
  const st = JSON.parse(g.state), allow = [wAllow(w.late0), wAllow(w.late1)], live = w.state === "live" && g.status === "active";
  return { kind: w.kind, amt: w.amt, tier: w.tier, foil: w.foil, state: w.state, c0: w.c0, c1: w.c1, creator: w.creator === g.p0 ? 0 : 1, allow, dl: live ? [0, 1].map(p => BACFG.canAct(st, p) ? g.moved + allow[p] : null) : null, result: w.result };
}
const stakeTake = async (env, uid, w, card) => w.kind === "t"
  ? !!((await env.DB.prepare("UPDATE cardw SET tokens = tokens - ? WHERE user_id = ? AND tokens >= ?").bind(w.amt, uid, w.amt).run()).meta || {}).changes
  : await takeAll(env, uid, cardList(card), w.foil);
const stakeGive = (env, uid, w, card, mult = 1) => w.kind === "t" ? env.DB.prepare("UPDATE cardw SET tokens = tokens + ? WHERE user_id = ?").bind(w.amt * mult, uid).run() : giveAll(env, uid, cardList(card), w.foil);
// a card wager is 1 card each of the same rarity, or the same sizes as a trade: 3 of one rarity against 1 of the next rarity up (or 3 of the same rarity)
const wagerMatch = (a, b) => {
  const pa = a.map(parseCard), pb = b.map(parseCard);
  if (!pa.length || !pb.length || pa.some(x => !x) || pb.some(x => !x) || pa.some(x => x.t !== pa[0].t) || pb.some(x => x.t !== pb[0].t)) return "Each side of the wager has to be one rarity.";
  if (a.length === b.length && (a.length === 1 || a.length === TRADE_UP)) return pa[0].t === pb[0].t ? null : "Match the same rarity.";
  if (a.length === TRADE_UP && b.length === 1) return pb[0].t === pa[0].t + 1 ? null : "3 cards are matched by 1 card of the next rarity up.";
  if (a.length === 1 && b.length === TRADE_UP) return pa[0].t === pb[0].t + 1 ? null : "1 card is matched by 3 cards of the rarity below.";
  return "That is not a fair match.";
};
async function settleWager(env, g, res) {   // the game just ended with res = 0 / 1 / "d"
  const w = await getW(env, g.id); if (!w || w.state !== "live") return;
  const claim = await env.DB.prepare("UPDATE fwagers SET state = 'settled', result = ? WHERE game_id = ? AND state = 'live'").bind(String(res), g.id).run();
  if (!(claim.meta && claim.meta.changes)) return;
  const creator = w.creator, other = creator === g.p0 ? g.p1 : g.p0;
  if (res === "d") { await stakeGive(env, creator, w, w.c0); await stakeGive(env, other, w, w.c1); return; }
  const win = res === 0 ? g.p0 : g.p1;
  await stakeGive(env, win, w, w.c0, w.kind === "t" ? 2 : 1); if (w.kind === "c") await stakeGive(env, win, w, w.c1);
}
async function wagerOverdue(env, g, w) {   // true if the clock ran out and the game was just ended
  if (!w || w.state !== "live" || g.status !== "active") return false;
  const st = JSON.parse(g.state), now = Date.now(), over = [0, 1].filter(p => BACFG.canAct(st, p) && now - g.moved > wAllow(p === 0 ? w.late0 : w.late1));
  if (!over.length) return false;
  const res = over.length === 1 ? 1 - over[0] : "d"; st.res = res; st.t = -1; if (over.length === 1) st.timeout = over[0];
  const r = await env.DB.prepare("UPDATE fgames SET state = ?, rev = rev + 1, status = 'done', moved = ?, note = 'timeout' WHERE id = ? AND rev = ? AND status = 'active'").bind(JSON.stringify(st), now, g.id, g.rev).run();
  if (r.meta && r.meta.changes) { await finishRecord(env, g, res); return true; }
  return false;
}
async function wagerAct(req, env, url, user) {   // accept / decline (the friend) or cancel (whoever started it) a wager offer
  const b = await req.json().catch(() => ({})), id = Math.floor(Number(b.id)), act = String(b.act), now = Date.now();
  const g = await env.DB.prepare("SELECT * FROM fgames WHERE id = ? AND (p0 = ? OR p1 = ?)").bind(id, user.id, user.id).first(), w = g && await getW(env, id);
  if (!g || !w || g.status !== "active" || w.state !== "offer") return fail(req, env, 409, "That wager is already settled.");
  const mineCreate = w.creator === user.id;
  if (act === "decline" || act === "cancel") {
    if ((act === "cancel") !== mineCreate) return fail(req, env, 403, "Not yours to do.");
    await env.DB.prepare("UPDATE fwagers SET state = 'void' WHERE game_id = ?").bind(id).run();
    await env.DB.prepare("UPDATE fgames SET status = 'done', note = ?, rev = rev + 1, moved = ? WHERE id = ?").bind(act === "cancel" ? "cancelled" : "declined", now, id).run();
  } else if (act === "accept") {
    if (mineCreate) return fail(req, env, 403, "Your friend has to accept.");
    let c1 = null;
    if (w.kind === "c") { const l = cardList(b.cards || b.card), bad = wagerMatch(cardList(w.c0), l); if (bad) return fail(req, env, 400, bad); c1 = l.join(","); }
    await cardWallet(env, w.creator); await cardWallet(env, user.id);
    if (!(await stakeTake(env, w.creator, w, w.c0))) return fail(req, env, 409, "They can’t cover the wager any more. Ask them to start a new one.");
    if (!(await stakeTake(env, user.id, w, c1))) { await stakeGive(env, w.creator, w, w.c0); return fail(req, env, 400, w.kind === "t" ? "You don’t have " + w.amt + " tokens." : "You need a spare copy of that card (you keep one of each)."); }
    const r = await env.DB.prepare("UPDATE fwagers SET state = 'live', c1 = ?, started = ? WHERE game_id = ? AND state = 'offer'").bind(c1, now, id).run();
    if (!(r.meta && r.meta.changes)) { await stakeGive(env, w.creator, w, w.c0); await stakeGive(env, user.id, w, c1); return fail(req, env, 409, "That wager is already settled."); }
    await env.DB.prepare("UPDATE fgames SET moved = ?, rev = rev + 1 WHERE id = ?").bind(now, id).run();
  } else return fail(req, env, 400, "Bad request.");
  const gg = await env.DB.prepare("SELECT * FROM fgames WHERE id = ?").bind(id).first(), oid = gg.p0 === user.id ? gg.p1 : gg.p0, o = await env.DB.prepare("SELECT id, name, avatar, discord_name FROM users WHERE id = ?").bind(oid).first();
  return json(req, env, { ok: true, game: gameOut(gg, user.id, { [oid]: o ? fInfo(url.origin, o) : undefined }, url.origin, await getW(env, id)) });
}
function gameOut(g, uid, who, origin, w) {
  const me = g.p0 === uid ? 0 : 1, st = JSON.parse(g.state), o = who[me === 0 ? g.p1 : g.p0] || { id: me === 0 ? g.p1 : g.p0, name: "Player", avatar: null };
  return { id: g.id, game: g.game, me, opp: o, rev: g.rev, status: g.status, note: g.note || null, moved: g.moved, state: BACFG.view(st, me), mine: g.status === "active" && !(w && w.state === "offer") && BACFG.canAct(st, me), wager: wagerOut(w, g) };
}
async function finishRecord(env, g, res) {   // res: 0 / 1 (player index) or "d"
  try { await settleWager(env, g, res); } catch (e) {}
  const [a, b] = pairKey(g.p0, g.p1), col = res === "d" ? "dr" : (res === 0 ? g.p0 : g.p1) === a ? "aw" : "bw";
  await env.DB.prepare(`INSERT INTO frecord (a, b, game, ${col}) VALUES (?, ?, ?, 1) ON CONFLICT(a, b, game) DO UPDATE SET ${col} = ${col} + 1`).bind(a, b, g.game).run();
  if (g.rev >= 4) { await cardGameTokens(env, g.p0); await cardGameTokens(env, g.p1); }   // card tokens for a real game (not an instant resign)
}
async function gamesList(req, env, url, user) {
  const now = Date.now();
  for (const g of (await env.DB.prepare("SELECT g.* FROM fgames g JOIN fwagers w ON w.game_id = g.id WHERE g.status = 'active' AND w.state = 'live' AND (g.p0 = ? OR g.p1 = ?)").bind(user.id, user.id).all()).results) await wagerOverdue(env, g, await getW(env, g.id));
  // stale games quietly end without counting for anyone
  await env.DB.prepare("UPDATE fgames SET status = 'done', note = 'expired' WHERE status = 'active' AND moved < ? AND (p0 = ? OR p1 = ?)").bind(now - GAME_EXPIRE_MS, user.id, user.id).run();
  if (Math.random() < .05) await env.DB.prepare("DELETE FROM fgames WHERE status = 'done' AND moved < ?").bind(now - FR_DONE_KEEP_MS * 4).run();
  const gs = (await env.DB.prepare("SELECT * FROM fgames WHERE (p0 = ? OR p1 = ?) AND (status = 'active' OR moved > ?) ORDER BY moved DESC LIMIT 60").bind(user.id, user.id, now - FR_DONE_KEEP_MS).all()).results;
  const rec = (await env.DB.prepare("SELECT a, b, game, aw, bw, dr FROM frecord WHERE a = ? OR b = ?").bind(user.id, user.id).all()).results;
  const ids = [...new Set([...gs.flatMap(g => [g.p0, g.p1]), ...rec.flatMap(r => [r.a, r.b])])].filter(i => i !== user.id);
  const who = {};
  if (ids.length) for (const r of (await env.DB.prepare(`SELECT id, name, avatar, discord_name FROM users WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all()).results) who[r.id] = fInfo(url.origin, r);
  const records = {};
  for (const r of rec) { const me = r.a === user.id, o = me ? r.b : r.a; (records[o] ||= {})[r.game] = { w: me ? r.aw : r.bw, l: me ? r.bw : r.aw, d: r.dr }; }
  const wm = {}; if (gs.length) for (const w of (await env.DB.prepare(`SELECT * FROM fwagers WHERE game_id IN (${gs.map(() => "?").join(",")})`).bind(...gs.map(g => g.id)).all()).results) wm[w.game_id] = w;
  return json(req, env, { games: gs.map(g => gameOut(g, user.id, who, url.origin, wm[g.id])), records, now });
}
async function gameNew(req, env, url, user) {
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad JSON."); }
  const fid = String(b.friend || ""), game = String(b.game || "");
  if (!/^\d{5,25}$/.test(fid) || !BACFG.known(game)) return fail(req, env, 400, "Bad request.");
  if (!(await areFriends(env, user.id, fid))) return fail(req, env, 403, "You can only play friends.");
  const dup = await env.DB.prepare("SELECT id FROM fgames WHERE status = 'active' AND game = ? AND ((p0 = ? AND p1 = ?) OR (p0 = ? AND p1 = ?))").bind(game, user.id, fid, fid, user.id).first();
  const wg = b.wager && typeof b.wager === "object" ? b.wager : null; let wk = null;
  if (wg) {
    if (dup) return fail(req, env, 400, "You already have a game of that going with them. Finish it first.");
    await cardWallet(env, user.id);
    if (wg.k === "t") { const amt = Math.floor(Number(wg.amt)); if (!WAGER_TOK.includes(amt)) return fail(req, env, 400, "Pick a wager from the list."); if ((await cardWallet(env, user.id)).tokens < amt) return fail(req, env, 400, "You don’t have " + amt + " tokens."); wk = { kind: "t", amt, tier: 0, foil: 0, c0: null }; }
    else if (wg.k === "c") {
      const l = cardList(wg.cards || wg.card), f = wg.f ? 1 : 0, ps = l.map(parseCard);
      if (!(l.length === 1 || l.length === TRADE_UP) || ps.some(x => !x || x.t !== ps[0].t)) return fail(req, env, 400, "Wager 1 card, or 3 cards of one rarity.");
      if (!(await hasSpares(env, user.id, l, f))) return fail(req, env, 400, "You can only wager spare copies.");
      wk = { kind: "c", amt: 0, tier: ps[0].t, foil: f, c0: l.join(",") };
    }
    else return fail(req, env, 400, "Bad wager.");
    if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM fwagers WHERE creator = ? AND day = ?").bind(user.id, nyDay()).first()).n >= WAGER_DAY_MAX) return fail(req, env, 429, "You can start " + WAGER_DAY_MAX + " wagered games a day.");
  }
  if (dup) return json(req, env, { ok: true, id: dup.id, existing: true });
  if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM fgames WHERE status = 'active' AND (p0 = ? OR p1 = ?)").bind(user.id, user.id).first()).n >= MAX_ACTIVE_GAMES) return fail(req, env, 400, "You have " + MAX_ACTIVE_GAMES + " games going. Finish one first.");
  if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM fgames WHERE status = 'active' AND (p0 = ? OR p1 = ?)").bind(fid, fid).first()).n >= MAX_ACTIVE_GAMES) return fail(req, env, 400, "That friend has too many games going.");
  const k = "fg:" + user.id; if ((await rateGet(env, k))?.n >= 40) return fail(req, env, 429, "Slow down a little, then try again.");
  await rateHit(env, k, 3600e3);
  const first = Math.random() < .5 ? 0 : 1, now = Date.now();   // p0 is the player who started the game; the first mover is random
  const st = BACFG.init(game, first);
  const r = await env.DB.prepare("INSERT INTO fgames (game, p0, p1, state, rev, status, created, moved) VALUES (?, ?, ?, ?, 0, 'active', ?, ?)").bind(game, user.id, fid, JSON.stringify(st), now, now).run();
  if (wk) await env.DB.prepare("INSERT INTO fwagers (game_id, creator, kind, amt, tier, foil, c0, state, day, created) VALUES (?, ?, ?, ?, ?, ?, ?, 'offer', ?, ?)").bind(r.meta.last_row_id, user.id, wk.kind, wk.amt, wk.tier, wk.foil, wk.c0, nyDay(), now).run();
  return json(req, env, { ok: true, id: r.meta.last_row_id });
}
async function gameMove(req, env, url, user, action) {
  let b; try { b = await req.json(); } catch { return fail(req, env, 400, "Bad JSON."); }
  const id = Math.floor(Number(b.id));
  if (!Number.isFinite(id) || id < 1) return fail(req, env, 400, "Bad game.");
  const g = await env.DB.prepare("SELECT * FROM fgames WHERE id = ? AND (p0 = ? OR p1 = ?)").bind(id, user.id, user.id).first();
  if (!g) return fail(req, env, 404, "That game is gone.");
  const out = async gg => { const oid = gg.p0 === user.id ? gg.p1 : gg.p0, o = await env.DB.prepare("SELECT id, name, avatar, discord_name FROM users WHERE id = ?").bind(oid).first(); return gameOut(gg, user.id, { [oid]: o ? fInfo(url.origin, o) : undefined }, url.origin, await getW(env, gg.id)); };
  if (g.status !== "active") return fail(req, env, 409, "That game is over.", { game: await out(g) });
  const me = g.p0 === user.id ? 0 : 1, now = Date.now(), wg = await getW(env, id);
  if (wg && wg.state === "offer") return fail(req, env, 409, "Waiting for the wager to be accepted.", { game: await out(g) });
  if (wg && wg.state === "live" && await wagerOverdue(env, g, wg)) return fail(req, env, 409, "The clock ran out, so that game just ended.", { game: await out(await env.DB.prepare("SELECT * FROM fgames WHERE id = ?").bind(id).first()) });
  if (action === "draw") {   // draw offers: b.act = "offer" | "accept" | "decline". The offer sits in the game state (st.dr = who offered); a move by the other player counts as a "no". Each player can offer at most 3 times a game.
    const st = JSON.parse(g.state), o = 1 - me, act = String(b.act);
    st.dn = st.dn || [0, 0];
    if (act === "offer") {
      if (st.dr !== undefined && st.dr !== null) return fail(req, env, 400, st.dr === me ? "You already offered a draw." : "They already offered a draw. Accept it or decline.");
      if (st.dn[me] >= 3) return fail(req, env, 400, "You have used your 3 draw offers in this game.");
      st.dn[me]++; st.dr = me;
    } else if (act === "accept") {
      if (st.dr !== o) return fail(req, env, 400, "There is no draw offer to accept.", { game: await out(g) });
      st.dr = null; st.res = "d"; st.t = -1; st.why = "agreed";
    } else if (act === "decline") {
      if (st.dr !== o) return fail(req, env, 400, "There is no draw offer to decline.", { game: await out(g) });
      st.dr = null;
    } else return fail(req, env, 400, "Bad request.");
    const fin = st.res === "d", r = await env.DB.prepare("UPDATE fgames SET state = ?, rev = rev + 1, status = ?, moved = ?, note = ? WHERE id = ? AND rev = ? AND status = 'active'").bind(JSON.stringify(st), fin ? "done" : "active", fin ? now : g.moved, fin ? "draw" : g.note, id, g.rev).run();
    if (!(r.meta && r.meta.changes)) return fail(req, env, 409, "The board changed. Here is the latest.", { game: await out(await env.DB.prepare("SELECT * FROM fgames WHERE id = ?").bind(id).first()) });
    if (fin) await finishRecord(env, g, "d");
    return json(req, env, { ok: true, game: await out(await env.DB.prepare("SELECT * FROM fgames WHERE id = ?").bind(id).first()) });
  }
  if (action === "resign") {
    const res = me === 0 ? 1 : 0, st = JSON.parse(g.state); st.res = res; st.t = -1; st.resigned = me;
    const r = await env.DB.prepare("UPDATE fgames SET state = ?, rev = rev + 1, status = 'done', moved = ?, note = 'resigned' WHERE id = ? AND rev = ? AND status = 'active'").bind(JSON.stringify(st), now, id, g.rev).run();
    if (r.meta && r.meta.changes) await finishRecord(env, g, res);
    return json(req, env, { ok: true, game: await out(await env.DB.prepare("SELECT * FROM fgames WHERE id = ?").bind(id).first()) });
  }
  if (Number(b.rev) !== g.rev) return fail(req, env, 409, "The board changed. Here is the latest.", { game: await out(g) });
  const res = BACFG.move(JSON.parse(g.state), me, b.move);
  if (res.error) return fail(req, env, 400, res.error);
  if (wg && wg.state === "live" && now - g.moved > W_LATE * wAllow(me === 0 ? wg.late0 : wg.late1)) await env.DB.prepare(`UPDATE fwagers SET late${me} = late${me} + 1 WHERE game_id = ?`).bind(id).run();   // cutting it close shrinks your clock
  if (res.state.dr === 1 - me) res.state.dr = null;   // moving on = turning down their draw offer
  const done = res.state.res !== null;
  const r = await env.DB.prepare("UPDATE fgames SET state = ?, rev = rev + 1, status = ?, moved = ? WHERE id = ? AND rev = ? AND status = 'active'").bind(JSON.stringify(res.state), done ? "done" : "active", now, id, g.rev).run();
  const cur = await env.DB.prepare("SELECT * FROM fgames WHERE id = ?").bind(id).first();
  if (!(r.meta && r.meta.changes)) return fail(req, env, 409, "The board changed. Here is the latest.", { game: await out(cur) });
  if (done) await finishRecord(env, g, res.state.res);
  return json(req, env, { ok: true, game: await out(cur) });
}

/* ---------- BACopoly (server/src/poly.js) borrows these helpers ---------- */
const stampHelpers = { json, fail, cors: corsHeaders, rateGet, rateHit, isAdmin, avUrl };
const polyHelpers = env => ({ json, fail, cors: corsHeaders, areFriends, fInfo, avUrl, rateGet, rateHit, isAdmin: id => isAdmin(env, id) });
/* ---------- and so does BACLife (server/src/life.js), plus the name check (a life's name shows on the leaderboards) ---------- */
const lifeHelpers = env => ({ ...polyHelpers(env), badName: n => BAD_WORDS.test(String(n).replace(/[\s._'\-0-9]/g, "")) });

/* ---------- router ---------- */
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname, m = req.method;
    try {
      if (m === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req, env) });
      if (path === "/" ) return json(req, env, { ok: true, service: "bac-api" });
      await ensureSchema(env);
      if (path === "/providers" && m === "GET") return json(req, env, { discord: PROVIDERS.discord.ok(env), google: PROVIDERS.google.ok(env), password: true });
      if (path === "/auth/password" && m === "POST") return passwordAuth(req, env);
      if (path === "/suggest" && m === "POST") return suggest(req, env, ctx);
      if (path === "/auth/login" && m === "GET") return handleLogin(req, env, url, "discord");
      if (path === "/auth/callback" && m === "GET") return handleCallback(req, env, url, "discord");
      if (path === "/auth/google/login" && m === "GET") return handleLogin(req, env, url, "google");
      if (path === "/auth/google/callback" && m === "GET") return handleCallback(req, env, url, "google");
      if (path === "/leaderboard" && m === "GET") return leaderboard(req, env, url, ctx);
      if (path === "/arcade" && m === "GET") return arcadeTop(req, env, url);
      if (path === "/cards/board" && m === "GET") return cardsBoard(req, env, url);
      if (path === "/mayor/history" && m === "GET") return mayorHistory(req, env);
      if (path === "/mayor" && m === "GET") return mayorView(req, env, await authUser(req, env).catch(() => null));
      if (path === "/achstats" && m === "GET") return achStats(req, env, ctx);
      if (path === "/achwho" && m === "GET") return achWho(req, env, ctx, url);
      const avm = /^\/avatar\/(\d+)$/.exec(path);
      if (avm && m === "GET") return avatarImage(req, env, ctx, avm[1]);
      const pm = /^\/profile\/(\d+)$/.exec(path);
      if (pm && m === "GET") return profile(req, env, pm[1]);

      if (path === "/poly/board" && m === "GET") return polyBoard(req, env, url, polyHelpers(env));
      if (path === "/life/board" && m === "GET") return lifeBoard(req, env, url, lifeHelpers(env));
      if (path === "/mon/board" && m === "GET") return monBoard(req, env, url, polyHelpers(env));
      if ((path === "/stamps/news" || path === "/stamps/live" || path === "/stamps/stats" || path === "/stamps/who") && m === "GET") return stampRoute(req, env, ctx, url, path, m, null, stampHelpers);
      if (path === "/stamps/top" && m === "GET") return stampRoute(req, env, ctx, url, path, m, await authUser(req, env).catch(() => null), stampHelpers);   // public, plus your place if you're logged in
      if (path.startsWith("/bb/")) return bbRoute(req, env, ctx, url, path, m, { json, fail, rateGet, rateHit, authUser, isAdmin: id => isAdmin(env, id), avUrl });   // BetterBAC (no login needed; its admin tools check for one)
      const user = await authUser(req, env);
      if (!user) return fail(req, env, 401, "Not logged in.");
      if (path.startsWith("/poly/")) { const r = await polyRoute(req, env, ctx, url, path, m, user, polyHelpers(env)); if (r) return r; }
      if (path.startsWith("/life/")) { const r = await lifeRoute(req, env, ctx, url, path, m, user, lifeHelpers(env)); if (r) return r; }
      if (path.startsWith("/mon/")) { const r = await monRoute(req, env, ctx, url, path, m, user, polyHelpers(env)); if (r) return r; }
      if (path === "/stamps" || path.startsWith("/stamps/")) { const r = await stampRoute(req, env, ctx, url, path, m, user, stampHelpers); if (r) return r; }
      { const pp = /^\/people\/(\d+)$/.exec(path); if (pp && m === "GET") return people(req, env, url, user, pp[1]); }
      if (path === "/people/rivals" && m === "GET") return rivals(req, env, url, user);

      if (path === "/notices" && m === "GET") return noticesGet(req, env, url, user);
      if (path === "/notices/seen" && m === "POST") return noticesSeen(req, env, user);
      if (path === "/mayor/vote" && m === "POST") return mayorVote(req, env, user);
      if (path === "/mayor/impeach" && m === "POST") return mayorImpeach(req, env, user);
      if (path === "/cards" && m === "GET") return cardsView(req, env, user);
      if (path === "/cards/of" && m === "GET") return cardsOf(req, env, url, user);
      if (path === "/cards/daily" && m === "POST") return cardsDaily(req, env, user);
      if (path === "/cards/buy" && m === "POST") return cardsBuy(req, env, user);
      if (path === "/cards/achs" && m === "POST") return cardsAchs(req, env, user);
      if (path === "/cards/recycle" && m === "POST") return cardsRecycle(req, env, user);
      if (path === "/cards/trades" && m === "GET") return tradesView(req, env, url, user);
      if (path === "/cards/trade" && m === "POST") return tradeNew(req, env, url, user);
      if (path === "/cards/trade/act" && m === "POST") return tradeAct(req, env, url, user);
      if (path === "/daily" && m === "GET") return dailyGet(req, env, user);
      if (path === "/daily" && m === "POST") return dailyClaim(req, env, user);
      if (path === "/admin/suggestions" && m === "GET") return adminSuggestions(req, env, user, url);
      if (path === "/admin/notice" && m === "POST") return adminNotice(req, env, user);
      if (path === "/admin/players" && m === "GET") return adminPlayers(req, env, user, url);
      if (path === "/admin/mon/saves" && m === "GET") {   // 🛠 the BACemon save viewer (admins only): a player's save files
        if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
        const uid = String(url.searchParams.get("u") || "").slice(0, 64), slot = Number(url.searchParams.get("slot")) || 0, since = Number(url.searchParams.get("since")) || 0;
        const r = uid ? await monAdminSaves(env, uid, slot >= 1 && slot <= 3 ? slot : 0, since) : null;
        return r ? json(req, env, r) : fail(req, env, 404, "No such player.");
      }
      if (path === "/admin/activity" && m === "GET") return adminActivity(req, env, user, url);
      if (path === "/presence" && m === "POST") return presence(req, env, user);
      if (path === "/admin/hide" && m === "POST") return adminHide(req, env, user);
      if (path === "/challenges/new" && m === "POST") return chNew(req, env, user);
      if (path === "/challenges/respond" && m === "POST") return chRespond(req, env, user);
      if (path === "/challenges/report" && m === "POST") return chReport(req, env, user);
      if (path === "/friends/gift" && m === "POST") return giftSend(req, env, user);
      if (path === "/gifts/claim" && m === "POST") return giftClaim(req, env, user);
      if (path === "/friends/state" && m === "GET") return friendsState(req, env, url, user);
      if (path === "/friends/search" && m === "GET") return friendSearch(req, env, url, user);
      if (path === "/friends/board" && m === "GET") return friendsBoard(req, env, url, user);
      { const fa = /^\/friends\/(add|accept|decline|remove)$/.exec(path); if (fa && m === "POST") return friendAction(req, env, user, fa[1]); }
      if (path === "/fgames" && m === "GET") return gamesList(req, env, url, user);
      if (path === "/fgames/new" && m === "POST") return gameNew(req, env, url, user);
      if (path === "/fgames/move" && m === "POST") return gameMove(req, env, url, user, "move");
      if (path === "/fgames/wager" && m === "POST") return wagerAct(req, env, url, user);
      if (path === "/fgames/resign" && m === "POST") return gameMove(req, env, url, user, "resign");
      if (path === "/fgames/draw" && m === "POST") return gameMove(req, env, url, user, "draw");
      if (path === "/me" && m === "GET") {
        const c = await env.DB.prepare("SELECT " + META_COLS + " FROM saves WHERE user_id = ?").bind(user.id).first();
        const ids = (await env.DB.prepare("SELECT id, provider, email, picture FROM identities WHERE user_id = ? ORDER BY id").bind(user.id).all()).results;
        return json(req, env, { user: { id: user.id, name: user.name, avatar: avUrl(url.origin, user.id, user.avatar), avatarCustom: String(user.avatar || "").startsWith("custom:"), public: !!user.public, admin: isAdmin(env, user.id), nameCustom: !!user.name_custom, needName: !user.name_custom && !user.discord_id,
          discord: user.discord_id ? { name: user.discord_name || "", display: user.discord_display || "", id: user.discord_id } : null }, identities: ids.map(i => ({ id: i.id, provider: i.provider, email: i.email || "", picture: i.picture || "" })), cloud: meta(c) || null });
      }
      if (path === "/save" && m === "GET") {
        const c = await env.DB.prepare("SELECT data, " + META_COLS + " FROM saves WHERE user_id = ?").bind(user.id).first();
        if (!c) return fail(req, env, 404, "No cloud save yet.");
        const mg = migrateRow(c);                       // an old save is rebalanced the first time it is read
        if (mg) { await migStmt(env, user.id, c.rev, mg).run(); Object.assign(c, { data: mg.data }, mg.st); ctx.waitUntil(Promise.all(Object.keys(BOARDS).map(b => caches.default.delete(new Request(url.origin + "/leaderboard?board=" + b))))); }
        return json(req, env, { data: c.data, cloud: meta(c) });
      }
      if (path === "/save" && m === "PUT") return putSave(req, env, user);
      if (path === "/save" && m === "DELETE") {          // "Reset all progress": drop the save so the leaderboards forget the old numbers
        await env.DB.batch([env.DB.prepare("DELETE FROM saves WHERE user_id = ?").bind(user.id), env.DB.prepare("UPDATE ktca_hold SET hdata = NULL, hfirst = 0 WHERE user_id = ?").bind(user.id)]);   // (and a save waiting for a look, so it can't come back)
        ctx.waitUntil(Promise.all(Object.keys(BOARDS).map(b => caches.default.delete(new Request(url.origin + "/leaderboard?board=" + b)))));
        return json(req, env, { ok: true });
      }
      if (path === "/link/start" && m === "POST") return startLink(req, env, url, user);
      if (path === "/me/name" && m === "POST") return setName(req, env, user);
      if (path === "/me/avatar" && m === "POST") return setAvatar(req, env, user);
      if (path === "/me/password" && m === "POST") return setPassword(req, env, user);
      if (path === "/me/avatar/upload" && m === "POST") return uploadAvatar(req, env, ctx, user);
      const im = /^\/identity\/(\d+)$/.exec(path);
      if (im && m === "DELETE") return unlinkIdentity(req, env, user, Number(im[1]));
      if (path === "/arcade" && m === "POST") return arcadeSubmit(req, env, user);
      if (path === "/rank" && m === "GET") return myRank(req, env, url, user);
      if (path === "/leaderboard/friends" && m === "GET") return friendBoard(req, env, url, user);
      if (path === "/settings" && m === "POST") {
        const b = await req.json().catch(() => ({}));
        await env.DB.prepare("UPDATE users SET public = ? WHERE id = ?").bind(b.public ? 1 : 0, user.id).run();
        return json(req, env, { ok: true, public: !!b.public });
      }
      if (path === "/me" && m === "DELETE") {
        await env.DB.batch([
          env.DB.prepare("DELETE FROM saves WHERE user_id = ?").bind(user.id),
          env.DB.prepare("DELETE FROM save_backups WHERE user_id = ?").bind(user.id),
          env.DB.prepare("DELETE FROM ktca_hold WHERE user_id = ?").bind(user.id),
          env.DB.prepare("DELETE FROM avatars WHERE user_id = ?").bind(user.id),
          env.DB.prepare("DELETE FROM identities WHERE user_id = ?").bind(user.id),
          env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
          ...lifeForget(env, user.id),
          ...monForget(env, user.id),
          ...stampForget(env, user.id),
          env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
        ]);
        return json(req, env, { ok: true });
      }
      if (path === "/logout" && m === "POST") {
        const t = /^Bearer (\S+)$/.exec(req.headers.get("Authorization") || "")[1];
        await env.DB.prepare("DELETE FROM sessions WHERE hash = ?").bind(await sha256(t)).run();
        return json(req, env, { ok: true });
      }
      if (path === "/admin/migrate" && m === "POST") {   // rebalance EVERY old save now (so the leaderboards update for people who haven't come back). ?dry=1 only reports.
        if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
        const dry = url.searchParams.get("dry") === "1";
        const { results } = await env.DB.prepare("SELECT user_id, rev, data FROM saves").all();
        const report = [], stmts = [];
        for (const row of results) {
          const mg = migrateRow(row); if (!mg) continue;
          report.push({ id: row.user_id, ...mg.mig, newLeg: mg.st.leg, newAll: mg.st.all_tot });
          stmts.push(migStmt(env, row.user_id, row.rev, mg));
        }
        if (!dry) {
          for (let i = 0; i < stmts.length; i += 40) await env.DB.batch(stmts.slice(i, i + 40));
          ctx.waitUntil(Promise.all(Object.keys(BOARDS).map(b => caches.default.delete(new Request(url.origin + "/leaderboard?board=" + b)))));
        }
        return json(req, env, { dry, total: results.length, migrated: report.length, report });
      }
      if (path === "/admin/ktca/rollback" && m === "POST") return adminKtcaRollback(req, env, user, url, ctx);
      if (path === "/admin/ktca/hold" && m === "POST") { const r = await adminKtcaHold(req, env, user, ctx); if (r.status === 200) ctx.waitUntil(Promise.all([...Object.keys(BOARDS).map(x => "/leaderboard?board=" + x), "/stamps/news", "/stamps/top", "/stamps/stats"].map(p => caches.default.delete(new Request(url.origin + p))))); return r; }
      if (path === "/admin/ban" && m === "POST") {
        if (!isAdmin(env, user.id)) return fail(req, env, 403, "Not an admin.");
        const b = await req.json().catch(() => ({}));
        if (!/^\d{5,25}$/.test(String(b.id))) return fail(req, env, 400, "Bad id.");
        await env.DB.batch([
          env.DB.prepare("UPDATE users SET banned = ? WHERE id = ?").bind(b.banned ? 1 : 0, String(b.id)),
          env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND ? = 1").bind(String(b.id), b.banned ? 1 : 0),
        ]);
        return json(req, env, { ok: true });
      }
      return fail(req, env, 404, "Not found.");
    } catch (e) {
      return fail(req, env, 500, "Server error.");
    }
  },
};
