/* ==========================================================================
   BAC backend: Discord login, cloud saves, leaderboards, profiles.
   Runs on Cloudflare Workers (free plan) with a D1 database. No dependencies.
   Players log in with Discord; the game keeps the session token in the browser
   and sends it as "Authorization: Bearer <token>" (no cookies, so it works on
   phones and Safari, which block cross-site cookies).
   ========================================================================== */

import BACMigrate from "./migrate.js";   // the same file the game uses (js/migrate.js): rebalances old saves once

const DAY = 864e5;
const SESSION_DAYS = 90;
const MAX_SAVE_CHARS = 150000;      // a normal save is a few KB; this just blocks abuse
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
  if (o && allowedOrigins(env).includes(o)) {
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
    "SELECT u.id, u.name, u.avatar, u.public, u.banned FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires > ? AND u.banned = 0"
  ).bind(hash, Date.now()).first();
}
const isAdmin = (env, id) => (env.ADMIN_IDS || "").split(",").map(s => s.trim()).filter(Boolean).includes(id);

function discordAvatar(u) {
  if (u.avatar) return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64`;
  const idx = Number((BigInt(u.id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}

async function handleLogin(req, env, url) {
  const n = (url.searchParams.get("n") || "").slice(0, 64).replace(/[^A-Za-z0-9_-]/g, "");
  if (!n) return new Response("Missing nonce", { status: 400 });
  const payload = b64u(enc.encode(JSON.stringify({ n, exp: Date.now() + 10 * 60 * 1000 })));
  const state = payload + "." + await hmac(env.STATE_SECRET, payload);
  const q = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID, response_type: "code", scope: "identify", prompt: "none", state,
    redirect_uri: url.origin + "/auth/callback",
  });
  return Response.redirect("https://discord.com/oauth2/authorize?" + q, 302);
}

async function handleCallback(req, env, url) {
  const back = (frag) => Response.redirect(env.SITE_URL + "#" + frag, 302);
  const code = url.searchParams.get("code"), state = url.searchParams.get("state") || "";
  if (url.searchParams.get("error") || !code) return back("error=cancelled");
  const [payload, sig] = state.split(".");
  if (!payload || !sig || !safeEqual(sig, await hmac(env.STATE_SECRET, payload))) return back("error=bad_state");
  let st; try { st = JSON.parse(new TextDecoder().decode(unb64u(payload))); } catch { return back("error=bad_state"); }
  if (!st.exp || st.exp < Date.now()) return back("error=expired");

  const tokRes = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET, grant_type: "authorization_code",
      code, redirect_uri: url.origin + "/auth/callback",
    }),
  });
  if (!tokRes.ok) return back("error=discord_token");
  const { access_token } = await tokRes.json();
  const meRes = await fetch("https://discord.com/api/users/@me", { headers: { Authorization: "Bearer " + access_token } });
  if (!meRes.ok) return back("error=discord_user");
  const du = await meRes.json();
  const name = String(du.global_name || du.username || "Player").slice(0, 40);
  const avatar = discordAvatar(du);

  const now = Date.now();
  const existing = await env.DB.prepare("SELECT banned FROM users WHERE id = ?").bind(du.id).first();
  if (existing && existing.banned) return back("error=banned");
  const token = randToken();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users (id, name, avatar, created) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, avatar = excluded.avatar").bind(du.id, name, avatar, now),
    env.DB.prepare("INSERT INTO sessions (hash, user_id, expires) VALUES (?, ?, ?)").bind(await sha256(token), du.id, now + SESSION_DAYS * DAY),
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(now),
  ]);
  return back("token=" + token + "&n=" + encodeURIComponent(st.n));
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
  return { stats: { all_tot: s.allTot, best: s.best, leg: Math.floor(s.leg), ach: s.ach.length, boss_w: Math.floor(s.bossW), ev_w: Math.floor(s.evW), resets: Math.floor(s.resets), play: s.play, ends: Math.floor(s.ends), winters: Math.floor(s.winters) } };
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

async function putSave(req, env, user) {
  let body; try { body = await req.json(); } catch { return fail(req, env, 400, "Bad request."); }
  const baseRev = Number(body.baseRev) || 0, now = Date.now();
  const chk = checkSave(body.data, env, now);
  if (chk.error) return fail(req, env, 422, chk.error, chk.code ? { code: chk.code } : {});
  const st = chk.stats;
  const cur = await env.DB.prepare("SELECT " + META_COLS + " FROM saves WHERE user_id = ?").bind(user.id).first();
  if (cur && baseRev !== cur.rev) return json(req, env, { error: "conflict", cloud: meta(cur) }, 409);
  if (cur && now - cur.updated < MIN_SAVE_GAP_MS) return fail(req, env, 429, "Too fast, try again in a few seconds.");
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
  return json(req, env, { ok: true, rev: cur ? cur.rev + 1 : 1, updated: now });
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
    const rows = await env.DB.prepare(
      `SELECT u.id, u.name, u.avatar, s.${col} AS v FROM saves s JOIN users u ON u.id = s.user_id WHERE u.public = 1 AND u.banned = 0 ORDER BY s.${col} DESC LIMIT 50`
    ).all();
    payload = JSON.stringify({ board, rows: rows.results });
    ctx.waitUntil(cache.put(key, new Response(payload, { headers: { "Cache-Control": "public, max-age=60" } })));
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...corsHeaders(req, env) } });
}

async function myRank(req, env, url, user) {
  const col = BOARDS[url.searchParams.get("board") || "tot"];
  if (!col) return fail(req, env, 400, "Unknown board.");
  const mine = await env.DB.prepare(`SELECT ${col} AS v FROM saves WHERE user_id = ?`).bind(user.id).first();
  if (!mine) return json(req, env, { rank: null });
  const r = await env.DB.prepare(
    `SELECT COUNT(*) + 1 AS rank FROM saves s JOIN users u ON u.id = s.user_id WHERE u.public = 1 AND u.banned = 0 AND s.${col} > ?`
  ).bind(mine.v).first();
  return json(req, env, { rank: user.public ? r.rank : null, value: mine.v, hidden: !user.public });
}

async function profile(req, env, id) {
  if (!/^\d{5,25}$/.test(id)) return fail(req, env, 400, "Bad id.");
  const r = await env.DB.prepare(
    "SELECT u.id, u.name, u.avatar, u.created, s.all_tot, s.best, s.leg, s.ach, s.boss_w, s.ev_w, s.resets, s.play, s.ends, s.winters, s.updated FROM users u JOIN saves s ON s.user_id = u.id WHERE u.id = ? AND u.public = 1 AND u.banned = 0"
  ).bind(id).first();
  if (!r) return fail(req, env, 404, "Profile not found or private.");
  return json(req, env, { id: r.id, name: r.name, avatar: r.avatar, joined: r.created, lastSync: r.updated,
    stats: { allTot: r.all_tot, best: r.best, leg: r.leg, ach: r.ach, bossW: r.boss_w, evW: r.ev_w, resets: r.resets, play: r.play, ends: r.ends, winters: r.winters } },
    200, { "Cache-Control": "public, max-age=30" });
}

/* ---------- router ---------- */
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname, m = req.method;
    try {
      if (m === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req, env) });
      if (path === "/" ) return json(req, env, { ok: true, service: "bac-api" });
      if (path === "/auth/login" && m === "GET") return handleLogin(req, env, url);
      if (path === "/auth/callback" && m === "GET") return handleCallback(req, env, url);
      if (path === "/leaderboard" && m === "GET") return leaderboard(req, env, url, ctx);
      const pm = /^\/profile\/(\d+)$/.exec(path);
      if (pm && m === "GET") return profile(req, env, pm[1]);

      const user = await authUser(req, env);
      if (!user) return fail(req, env, 401, "Not logged in.");

      if (path === "/me" && m === "GET") {
        const c = await env.DB.prepare("SELECT " + META_COLS + " FROM saves WHERE user_id = ?").bind(user.id).first();
        return json(req, env, { user: { id: user.id, name: user.name, avatar: user.avatar, public: !!user.public, admin: isAdmin(env, user.id) }, cloud: meta(c) || null });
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
        await env.DB.prepare("DELETE FROM saves WHERE user_id = ?").bind(user.id).run();
        ctx.waitUntil(Promise.all(Object.keys(BOARDS).map(b => caches.default.delete(new Request(url.origin + "/leaderboard?board=" + b)))));
        return json(req, env, { ok: true });
      }
      if (path === "/rank" && m === "GET") return myRank(req, env, url, user);
      if (path === "/settings" && m === "POST") {
        const b = await req.json().catch(() => ({}));
        await env.DB.prepare("UPDATE users SET public = ? WHERE id = ?").bind(b.public ? 1 : 0, user.id).run();
        return json(req, env, { ok: true, public: !!b.public });
      }
      if (path === "/me" && m === "DELETE") {
        await env.DB.batch([
          env.DB.prepare("DELETE FROM saves WHERE user_id = ?").bind(user.id),
          env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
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
