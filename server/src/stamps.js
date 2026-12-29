/* ==========================================================================
   stamps.js  |  THE BAC STAMP BOOK, THE DAILY GOLDEN BAGEL HUNT, BAC NEWS AND THE LIVE NODS
   --------------------------------------------------------------------------
   One collection for the whole site. Nothing here changes how any game plays: stamps, bagels and news are just for show.
   (The only link between games: a few stamps unlock a cosmetic in another game, see CROSS in stampdata.js.)

   Stamps are worked out HERE from what every game already records (the KtCA cloud save, BACopoly's progress,
   BACLife's checked lives, BACemon's best-ever numbers...), so old progress counts and nobody can claim one by hand.
   The only exceptions are the two harmless ones in CLAIMABLE (opening the book, spotting the KtCA visitor).

     GET  /stamps            your stamps (+ any you just earned), today's bagels, your bagel calendar, what you've unlocked
     POST /stamps/bagel      { game }  you found today's golden bagel in that game
     POST /stamps/claim      { id }    one of the CLAIMABLE stamps
     GET  /stamps/news       BAC News: real highlights from every game (fixed sentences + leaderboard names only)
     GET  /stamps/live       for the "live nods": KtCA's #1, BACopoly's last online winner, this week's longest BACLife

   BAC News never says anything about the daily mayor (that stays inside Keep the Call Alive).
   The catalog (names, looks, rules) is stampdata.js, an IDENTICAL copy of shared/stampdata.js.
   ========================================================================== */
import SD from "./stampdata.js";
import POLY from "./polyengine.js";

export const STAMP_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS stamps (user_id TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, id))",
  // one row per golden bagel found (a game at most once a day), and each player's totals and Bagel Day streak
  "CREATE TABLE IF NOT EXISTS bagels (user_id TEXT NOT NULL, day TEXT NOT NULL, game TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, day, game))",
  "CREATE TABLE IF NOT EXISTS bagel_prof (user_id TEXT PRIMARY KEY, total INTEGER NOT NULL DEFAULT 0, full INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, best INTEGER NOT NULL DEFAULT 0, last TEXT NOT NULL DEFAULT '')",
  // BAC News. k = a key that makes each piece of news happen only once (for example the first time someone reaches 100% in BACemon)
  "CREATE TABLE IF NOT EXISTS news (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, user_id TEXT NOT NULL, game TEXT NOT NULL, kind TEXT NOT NULL, v TEXT, k TEXT)",
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_news_k ON news (k)",
  "CREATE INDEX IF NOT EXISTS idx_news_user ON news (user_id)",
  "CREATE TABLE IF NOT EXISTS live_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
];
const NEWS_KEEP = 150;
// people who show up on leaderboards (and so may show up in the news): public, not banned, and with a name they chose or a linked Discord
const VISIBLE = "u.public = 1 AND u.banned = 0 AND (u.name_custom = 1 OR u.discord_id IS NOT NULL)";
const J = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
const num = v => (Number.isFinite(+v) ? +v : 0);

/* ---------- what each game has recorded about one player ---------- */
async function facts(env, user) {
  const uid = user.id, one = (q, ...a) => env.DB.prepare(q).bind(...a).first().catch(() => null), all = (q, ...a) => env.DB.prepare(q).bind(...a).all().then(r => r.results).catch(() => []);
  const [sv, cards, arc, gift, fr, pp, ps, pseen, ls, lseen, ms, mslot, mseen, mpvp, bp, bg, nw] = await Promise.all([
    one("SELECT all_tot, leg, ach, boss_w FROM saves WHERE user_id = ?", uid),
    one("SELECT COUNT(DISTINCT c.card) AS kinds FROM cards c WHERE c.user_id = ? AND c.n > 0", uid),
    one("SELECT COUNT(*) AS n FROM arcade WHERE user_id = ?", uid),
    one("SELECT 1 AS y FROM gifts WHERE sender = ? LIMIT 1", uid),
    one("SELECT COUNT(*) AS n FROM friendships WHERE (a = ? OR b = ?) AND status = 'accepted'", uid, uid),
    one("SELECT xp, tot, nach FROM poly_prof WHERE user_id = ?", uid),
    one("SELECT games FROM poly_stats WHERE user_id = ?", uid),
    one("SELECT 1 AS y FROM poly_seen WHERE user_id = ?", uid),
    one("SELECT lives, best_age, best_worth, best_fol, nach FROM life_stats WHERE user_id = ?", uid),
    one("SELECT 1 AS y FROM life_seen WHERE user_id = ?", uid),
    one("SELECT dex, badges, champ_ms, golden, pct FROM mon_stats WHERE user_id = ?", uid),
    one("SELECT 1 AS y FROM mon_slots WHERE user_id = ? LIMIT 1", uid),
    one("SELECT 1 AS y FROM mon_seen WHERE user_id = ?", uid),
    one("SELECT wins FROM mon_pvp WHERE user_id = ?", uid),
    one("SELECT total, full, streak, best, last FROM bagel_prof WHERE user_id = ?", uid),
    all("SELECT game, COUNT(*) AS n FROM bagels WHERE user_id = ? GROUP BY game", uid),
    one("SELECT 1 AS y FROM news WHERE user_id = ? LIMIT 1", uid),
  ]);
  const T = pp ? J(pp.tot, {}) : {}, g = { ktca: 0, poly: 0, life: 0, mon: 0 };
  bg.forEach(r => { if (r.game in g) g[r.game] = r.n; });
  const visible = user.public && !user.banned && (user.name_custom || user.discord_id);
  return {
    k: { save: !!sv, tot: sv ? num(sv.all_tot) : 0, leg: sv ? num(sv.leg) : 0, ach: sv ? num(sv.ach) : 0, boss: sv ? num(sv.boss_w) : 0, cards: cards ? num(cards.kinds) : 0, arcade: arc ? num(arc.n) : 0, gift: !!gift },
    p: { seen: !!(pseen || pp || ps), games: Math.max(num(T.games), ps ? num(ps.games) : 0), wins: num(T.wins), online: num(T.online), owins: num(T.owins), tim: num(T.tim), level: pp ? POLY.PROG.levelOf(pp.xp).level : 1, nach: pp ? num(pp.nach) : 0 },
    l: { seen: !!(lseen || ls), lives: ls ? num(ls.lives) : 0, age: ls ? num(ls.best_age) : 0, worth: ls ? num(ls.best_worth) : 0, fol: ls ? num(ls.best_fol) : 0, nach: ls ? num(ls.nach) : 0 },
    m: { seen: !!(mseen || ms || mslot), save: !!(ms || mslot), badges: ms ? num(ms.badges) : 0, dex: ms ? num(ms.dex) : 0, golden: ms ? num(ms.golden) : 0, champ: !!(ms && ms.champ_ms), pct: ms ? num(ms.pct) : 0, pvp: mpvp ? num(mpvp.wins) : 0 },
    b: { total: bp ? num(bp.total) : 0, full: bp ? num(bp.full) : 0, best: bp ? num(bp.best) : 0, streak: bp ? num(bp.streak) : 0, last: bp ? bp.last || "" : "", g },
    x: { friends: fr ? num(fr.n) : 0, news: !!(nw && visible), claim: {} },
  };
}
// what the four cross-game stamps unlock (worked out from the games themselves, so it never lags behind)
const crossFrom = f => ({ dice: f.m.badges >= 1, sticker: f.p.wins >= 1, headset: f.k.boss >= 1 });
export async function stampCross(env, uid) {
  const one = (q, ...a) => env.DB.prepare(q).bind(...a).first().catch(() => null);
  const [ms, pp, sv] = await Promise.all([one("SELECT badges FROM mon_stats WHERE user_id = ?", uid), one("SELECT tot FROM poly_prof WHERE user_id = ?", uid), one("SELECT boss_w FROM saves WHERE user_id = ?", uid)]);
  return { dice: !!(ms && ms.badges >= 1), sticker: num(J(pp && pp.tot, {}).wins) >= 1, headset: !!(sv && sv.boss_w >= 1) };
}

/* ---------- a player's whole stamp book (and any stamps they just earned) ---------- */
async function stampState(env, user, extra) {
  const uid = user.id, now = Date.now(), f = await facts(env, user);
  const rows = (await env.DB.prepare("SELECT id, at FROM stamps WHERE user_id = ?").bind(uid).all()).results;
  const have = {}; rows.forEach(r => { if (SD.BY_ID[r.id]) have[r.id] = r.at; });
  const got = SD.earned(f, Object.keys(have)), fresh = got.filter(id => !have[id]);
  if (fresh.length) {
    await env.DB.batch(fresh.map(id => env.DB.prepare("INSERT OR IGNORE INTO stamps (user_id, id, at) VALUES (?, ?, ?)").bind(uid, id, now)));
    fresh.forEach(id => { have[id] = now; });
    if (fresh.includes("bac_all")) await stampNews(env, uid, "bac", "stamps_all", "", "stamps_all:" + uid);
  }
  const today = SD.nyDay(), from = SD.dayAdd(today, -41);
  const cal = (await env.DB.prepare("SELECT day, game FROM bagels WHERE user_id = ? AND day >= ? ORDER BY day").bind(uid, from).all()).results;
  const days = {}; cal.forEach(r => { days[r.day] = (days[r.day] || "") + r.game[0]; });
  const yday = SD.dayAdd(today, -1), streak = f.b.last === today || f.b.last === yday ? f.b.streak : 0;
  const prog = { k: f.k, p: f.p, l: f.l, m: { badges: f.m.badges, dex: f.m.dex, golden: f.m.golden, pvp: f.m.pvp }, b: { total: f.b.total, full: f.b.full, best: f.b.best }, x: { friends: f.x.friends } };
  return Object.assign({ v: SD.VERSION, today, have, fresh, prog, bagels: { today: days[today] || "", total: f.b.total, full: f.b.full, streak, best: f.b.best, days }, cross: crossFrom(f) }, extra || {});
}

/* ---------- BAC News ---------- */
// add a piece of news (once per key). Never throws: the news is a bonus.
export async function stampNews(env, uid, game, kind, v, key) {
  try {
    const r = await env.DB.prepare("INSERT OR IGNORE INTO news (at, user_id, game, kind, v, k) VALUES (?, ?, ?, ?, ?, ?)").bind(Date.now(), uid, game, kind, String(v ?? ""), key || null).run();
    if (r.meta && r.meta.changes && Math.random() < 0.2) await env.DB.prepare("DELETE FROM news WHERE id <= (SELECT MAX(id) FROM news) - ?").bind(NEWS_KEEP).run();
  } catch (e) { /* the news is a bonus */ }
}
const BIG = [[1e33, "a decillion"], [1e30, "a nonillion"], [1e27, "an octillion"], [1e24, "a septillion"], [1e21, "a sextillion"], [1e18, "a quintillion"], [1e15, "a quadrillion"]];
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
function newsText(kind, v, n) {
  switch (kind) {
    case "mon_badges8": return `${n} earned all 8 badges in BACemon!`;
    case "mon_champ": return `${n} made it into the BACemon Hall of Fame!`;
    case "mon_dex": return `${n} filled in the whole BACedex!`;
    case "mon_pct": return `${n} reached 100% in BACemon!`;
    case "mon_gold": return `${n} caught their first golden BACemon!`;
    case "poly_win": return `${n} won an online game of BACopoly${+v > 1 ? " against " + plural(+v - 1, "other player") : ""}!`;
    case "poly_lvl": return `${n} reached level ${v} in BACopoly!`;
    case "life_age": return `${n} lived to ${v} in BACLife!`;
    case "life_rich": return `${n} became a BACLife millionaire!`;
    case "life_fame": return `${n} hit a million followers in BACLife!`;
    case "ktca_tot": { const b = BIG.find(x => x[0] === +v); return `${n} passed ${b ? b[1] : "a huge amount of"} all-time commitment in Keep the Call Alive!`; }
    case "ktca_boss": return `${n} won their ${(+v).toLocaleString("en-US")}th boss fight in Keep the Call Alive!`;
    case "bagel_day": return `${n} found all four golden bagels today!`;
    case "stamps_all": return `${n} filled the whole BAC Stamp Book!`;
    default: return "";
  }
}
async function newsList(req, env, url, H, ctx) {
  const cache = caches.default, key = new Request(url.origin + "/stamps/news");
  let hit = await cache.match(key), payload;
  if (hit) payload = await hit.text();
  else {
    const rows = (await env.DB.prepare(`SELECT n.id, n.at, n.game, n.kind, n.v, u.name FROM news n JOIN users u ON u.id = n.user_id WHERE ${VISIBLE} ORDER BY n.id DESC LIMIT 30`).all()).results;
    payload = JSON.stringify({ items: rows.map(r => ({ id: r.id, at: r.at, game: r.game, kind: r.kind, name: r.name, text: newsText(r.kind, r.v, r.name) })).filter(r => r.text) });
    ctx.waitUntil(cache.put(key, new Response(payload, { headers: { "Cache-Control": "public, max-age=60" } })));
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...H.cors(req, env) } });
}

/* ---------- the live nods (BACemon's arcade cabinet, board game and TV) ---------- */
export async function stampLive(env, key, val) { try { await env.DB.prepare("INSERT OR REPLACE INTO live_meta (k, v) VALUES (?, ?)").bind(key, JSON.stringify(val)).run(); } catch (e) {} }
async function liveData(req, env, url, H, ctx) {
  const cache = caches.default, key = new Request(url.origin + "/stamps/live");
  let hit = await cache.match(key), payload;
  if (hit) payload = await hit.text();
  else {
    const one = q => env.DB.prepare(q).first().catch(() => null), out = { ktca: null, poly: null, life: null };
    const k = await one(`SELECT u.name, s.all_tot FROM saves s JOIN users u ON u.id = s.user_id WHERE ${VISIBLE} ORDER BY s.all_tot DESC LIMIT 1`);
    if (k) out.ktca = { name: k.name, tot: k.all_tot };
    const pl = await env.DB.prepare("SELECT v FROM live_meta WHERE k = 'poly_last'").first().catch(() => null), pv = pl ? J(pl.v, null) : null;
    if (pv && pv.u) { const u = await env.DB.prepare(`SELECT u.name FROM users u WHERE u.id = ? AND ${VISIBLE}`).bind(pv.u).first().catch(() => null); if (u) out.poly = { name: u.name, at: pv.at, n: pv.n || 2 }; }
    const week = Date.now() - 7 * 86400e3;
    const l = await env.DB.prepare(`SELECT u.name, l.age FROM life_lives l JOIN users u ON u.id = l.user_id WHERE l.ended > ? AND ${VISIBLE} ORDER BY l.age DESC, l.ended LIMIT 1`).bind(week).first().catch(() => null);
    if (l) out.life = { name: l.name, age: l.age, week: 1 };
    else { const a = await one(`SELECT u.name, s.best_age FROM life_stats s JOIN users u ON u.id = s.user_id WHERE ${VISIBLE} ORDER BY s.best_age DESC LIMIT 1`); if (a) out.life = { name: a.name, age: a.best_age, week: 0 }; }
    payload = JSON.stringify(out);
    ctx.waitUntil(cache.put(key, new Response(payload, { headers: { "Cache-Control": "public, max-age=300" } })));
  }
  return new Response(payload, { headers: { "Content-Type": "application/json", ...H.cors(req, env) } });
}

/* ---------- the daily golden bagel ---------- */
async function foundBagel(env, user, game) {
  const uid = user.id, day = SD.nyDay(), now = Date.now();
  const r = await env.DB.prepare("INSERT OR IGNORE INTO bagels (user_id, day, game, at) VALUES (?, ?, ?, ?)").bind(uid, day, game, now).run();
  if (!(r.meta && r.meta.changes)) return { already: 1 };
  const cnt = (await env.DB.prepare("SELECT COUNT(*) AS n FROM bagels WHERE user_id = ? AND day = ?").bind(uid, day).first()).n;
  const p = (await env.DB.prepare("SELECT total, full, streak, best, last FROM bagel_prof WHERE user_id = ?").bind(uid).first()) || { total: 0, full: 0, streak: 0, best: 0, last: "" };
  let { full, streak, best, last } = p, bagelDay = 0;
  if (cnt >= SD.BAGEL_GAMES.length && last !== day) { streak = last === SD.dayAdd(day, -1) ? streak + 1 : 1; best = Math.max(best, streak); full++; last = day; bagelDay = 1; }
  await env.DB.prepare("INSERT INTO bagel_prof (user_id, total, full, streak, best, last) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET total = excluded.total, full = excluded.full, streak = excluded.streak, best = excluded.best, last = excluded.last")
    .bind(uid, p.total + 1, full, streak, best, last).run();
  if (bagelDay) await stampNews(env, uid, "bac", "bagel_day", "", "bagel_day:" + uid + ":" + day);
  return { added: 1, bagelDay, streak };
}

/* ---------- routes ---------- */
export async function stampRoute(req, env, ctx, url, path, m, user, H) {
  if (path === "/stamps/news" && m === "GET") return newsList(req, env, url, H, ctx);
  if (path === "/stamps/live" && m === "GET") return liveData(req, env, url, H, ctx);
  if (!user) return H.fail(req, env, 401, "Log in to collect stamps.");
  if (user.banned) return H.fail(req, env, 403, "This account can’t collect stamps.");
  if (path === "/stamps" && m === "GET") return H.json(req, env, await stampState(env, user));
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  if (path === "/stamps/bagel" && m === "POST") {
    const b = await body(), game = String(b.game || "");
    if (!SD.BAGEL_GAMES.some(g => g.id === game)) return H.fail(req, env, 400, "That isn’t a BAC game.");
    const rk = "bagel:" + user.id, r = await H.rateGet(env, rk); if (r && r.n >= 40) return H.fail(req, env, 429, "Slow down a little.");
    await H.rateHit(env, rk, 3600e3);
    const res = await foundBagel(env, user, game);
    return H.json(req, env, await stampState(env, user, { found: game, ...res }));
  }
  if (path === "/stamps/claim" && m === "POST") {
    const b = await body(), id = String(b.id || "");
    if (!SD.CLAIMABLE.includes(id)) return H.fail(req, env, 400, "That stamp can’t be claimed.");
    const r = await env.DB.prepare("INSERT OR IGNORE INTO stamps (user_id, id, at) VALUES (?, ?, ?)").bind(user.id, id, Date.now()).run();
    const st = await stampState(env, user);
    if (r.meta && r.meta.changes && !st.fresh.includes(id)) st.fresh.unshift(id);   // it was new just now: show it
    return H.json(req, env, st);
  }
  return null;
}

/* ---------- hooks the games call (each one never throws) ---------- */
// Keep the Call Alive: a cloud save went up. old = the row before, st = the new numbers
export async function stampKtcaSave(env, uid, old, st) {
  try {
    if (!old) return;
    for (const [t] of BIG) if (num(old.all_tot) < t && num(st.all_tot) >= t) { await stampNews(env, uid, "ktca", "ktca_tot", t, "ktca_tot:" + uid + ":" + t); break; }
    for (const b of [1000, 500, 250, 100]) if (num(old.boss_w) < b && num(st.boss_w) >= b) { await stampNews(env, uid, "ktca", "ktca_boss", b, "ktca_boss:" + uid + ":" + b); break; }
  } catch (e) {}
}
// BACemon: the best-ever numbers changed. prev = the old mon_stats row (or null), now = the new values
export async function stampMonStats(env, uid, prev, now) {
  try {
    const p = prev || {};
    if ((p.badges || 0) < 8 && now.badges >= 8) await stampNews(env, uid, "mon", "mon_badges8", "", "mon_badges8:" + uid);
    if (p.champ_ms == null && now.champ != null) await stampNews(env, uid, "mon", "mon_champ", "", "mon_champ:" + uid);
    if ((p.dex || 0) < 114 && now.dex >= 114) await stampNews(env, uid, "mon", "mon_dex", "", "mon_dex:" + uid);
    if ((p.pct || 0) < 100 && now.pct >= 100) await stampNews(env, uid, "mon", "mon_pct", "", "mon_pct:" + uid);
    if (!(p.golden > 0) && now.golden > 0) await stampNews(env, uid, "mon", "mon_gold", "", "mon_gold:" + uid);
  } catch (e) {}
}
// BACLife: a life was checked and counted. st = the player's records before it, sum = the life
export async function stampLifeDone(env, uid, st, sum) {
  try {
    const s = st || {};
    if (sum.age >= 100 && sum.age > (s.best_age || 0)) await stampNews(env, uid, "life", "life_age", sum.age, "life_age:" + uid + ":" + sum.age);
    if (sum.worth >= 1e6 && !((s.best_worth || 0) >= 1e6)) await stampNews(env, uid, "life", "life_rich", "", "life_rich:" + uid);
    if (sum.fol >= 1e6 && !((s.best_fol || 0) >= 1e6)) await stampNews(env, uid, "life", "life_fame", "", "life_fame:" + uid);
  } catch (e) {}
}
// BACopoly: an online game ended (winner = their account, humans = how many people played) / someone levelled up
export async function stampPolyWin(env, gameId, uid, humans) {
  try {
    await stampLive(env, "poly_last", { u: uid, at: Date.now(), n: humans });
    if (humans >= 2) await stampNews(env, uid, "poly", "poly_win", humans, "poly_win:" + gameId);
  } catch (e) {}
}
export async function stampPolyLevel(env, uid, lv0, lv1) {
  try { for (const L of [50, 30, 20, 10]) if (lv0 < L && lv1 >= L) { await stampNews(env, uid, "poly", "poly_lvl", L, "poly_lvl:" + uid + ":" + L); break; } } catch (e) {}
}

/* ---------- two accounts joined into one, and a deleted account ---------- */
export async function stampMerge(env, keep, drop) {
  const a = await env.DB.prepare("SELECT * FROM bagel_prof WHERE user_id = ?").bind(keep).first().catch(() => null), b = await env.DB.prepare("SELECT * FROM bagel_prof WHERE user_id = ?").bind(drop).first().catch(() => null);
  const st = [
    env.DB.prepare("INSERT OR IGNORE INTO stamps (user_id, id, at) SELECT ?, id, at FROM stamps WHERE user_id = ?").bind(keep, drop),
    env.DB.prepare("DELETE FROM stamps WHERE user_id = ?").bind(drop),
    env.DB.prepare("INSERT OR IGNORE INTO bagels (user_id, day, game, at) SELECT ?, day, game, at FROM bagels WHERE user_id = ?").bind(keep, drop),
    env.DB.prepare("DELETE FROM bagels WHERE user_id = ?").bind(drop),
    env.DB.prepare("UPDATE news SET user_id = ? WHERE user_id = ?").bind(keep, drop),
  ];
  if (b) {
    const x = a || { streak: 0, best: 0, last: "" }, later = (b.last || "") > (x.last || "") ? b : x;
    // totals are counted again from the merged bagels (a bagel both accounts found on the same day counts once)
    st.push(env.DB.prepare(`INSERT INTO bagel_prof (user_id, total, full, streak, best, last) VALUES (?, (SELECT COUNT(*) FROM bagels WHERE user_id = ?), (SELECT COUNT(*) FROM (SELECT day FROM bagels WHERE user_id = ? GROUP BY day HAVING COUNT(*) >= ?)), ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET total = excluded.total, full = excluded.full, streak = excluded.streak, best = excluded.best, last = excluded.last`)
      .bind(keep, keep, keep, SD.BAGEL_GAMES.length, later.streak || 0, Math.max(x.best || 0, b.best || 0), later.last || ""));
    st.push(env.DB.prepare("DELETE FROM bagel_prof WHERE user_id = ?").bind(drop));
  }
  return st;
}
export const stampForget = (env, uid) => ["stamps", "bagels", "bagel_prof", "news"].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(uid));
