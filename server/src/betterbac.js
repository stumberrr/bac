/* ==========================================================================
   server/src/betterbac.js  |  📞 BetterBAC: the server side of the BAC call tracker
   The BetterBAC plugin (betterbac/BetterBAC.plugin.js) tells us what the Discord app already shows about the BAC
   group chat: whether the call is going, who's in it, and new messages (their ids and who sent them, never what
   they say). Anyone with the plugin can report (no BAC account needed). From those reports this file keeps:
     - everyone's call time per New York day (and the night part, 12-6 AM), their sessions and message counts
     - the call itself: when it started, the most people in it at once (and who), and when it ended if it ever does
     - a feed of fun moments, the milestones (admins can edit them), and the "last checked" time
   Everyone in the GC counts unless they opt out. Admin tools need a BAC login from an account in ADMIN_IDS.
   Times are kept in milliseconds so nothing ever gets rounded up.
   ========================================================================== */

const GC = "1333547191901622453";            // the BAC group chat
const FIRST_CALL = "1456149942400716800";    // the big call's "started a call" message (Jan 1, 2026, 12:00:00.226 AM)
const TALK_LEAD = 3 * 60e3;    // talking is counted by one BetterBAC at a time; another takes over once that one has been quiet this long
const GAP = 6 * 60e3;          // seen again within 6 minutes = the same session, and the time in between counts
const QUIET = 5 * 60e3;        // call buddies only count while both of them have talked within the last 5 minutes
const LEAVE_AFTER = 20e3;      // a report without someone ends their session if we last saw them 20+ seconds ago
const PROC_EVERY = 60e3;       // count call time at most once a minute when nobody joined or left
const STATS_EVERY = 60e3;      // rebuild the leaderboards at most once a minute
const MSG_WINDOW = 6 * 36e5;   // only count messages sent in the last 6 hours (no making up old ones)
const HOURS_FEED = [10, 50, 100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000];   // "passed 100 hours" moments
const STREAK_FEED = [7, 30, 50, 100, 200, 365, 500, 730, 1000];                     // "a 30-day streak" moments
const MSG_FEED = [1000, 5000, 10000, 25000, 50000, 100000];                           // "passed 10,000 messages" moments
const BB_ADMINS = ["838770130129256489"];   // Discord accounts whose linked BetterBAC installs get the admin tools (ADMIN_IDS accounts do too)
const SNOW = /^\d{17,20}$/;
const snowAt = id => Number((BigInt(id) >> 22n) + 1420070400000n);   // the moment a Discord id was made

export const BB_SCHEMA = [
  // everyone we've seen in the call or chatting. tms/tnight/tmsgs = totals, best = longest session (ms), out = opted out
  "CREATE TABLE IF NOT EXISTS bb_people (uid TEXT PRIMARY KEY, name TEXT, gname TEXT, avatar TEXT, first INTEGER, last INTEGER, out INTEGER NOT NULL DEFAULT 0, merged TEXT, plugin INTEGER, ver TEXT, member INTEGER NOT NULL DEFAULT 0, tms INTEGER NOT NULL DEFAULT 0, tnight INTEGER NOT NULL DEFAULT 0, tmsgs INTEGER NOT NULL DEFAULT 0, best INTEGER NOT NULL DEFAULT 0, best_at INTEGER, streak INTEGER NOT NULL DEFAULT 0, best_streak INTEGER NOT NULL DEFAULT 0, last_day TEXT, days INTEGER NOT NULL DEFAULT 0, first_call INTEGER)",
  // each person's call time (ms), night time (12-6 AM) and messages for each New York day, forever
  "CREATE TABLE IF NOT EXISTS bb_day (uid TEXT NOT NULL, day TEXT NOT NULL, ms INTEGER NOT NULL DEFAULT 0, night INTEGER NOT NULL DEFAULT 0, msgs INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (uid, day))",
  "CREATE INDEX IF NOT EXISTS idx_bbday_day ON bb_day (day)",
  "CREATE INDEX IF NOT EXISTS idx_bbday_ms ON bb_day (ms)",
  "CREATE INDEX IF NOT EXISTS idx_bbday_msgs ON bb_day (msgs)",
  // sessions: the open ones (bb_sess) and the finished ones (bb_sessions)
  "CREATE TABLE IF NOT EXISTS bb_sess (uid TEXT PRIMARY KEY, start INTEGER NOT NULL, last INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS bb_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL, ms INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS idx_bbs_uid ON bb_sessions (uid, ms)",
  "CREATE INDEX IF NOT EXISTS idx_bbs_ms ON bb_sessions (ms)",
  // messages we've counted (so two plugins reporting the same message count it once); pruned after 30 days
  "CREATE TABLE IF NOT EXISTS bb_msg (id TEXT PRIMARY KEY, uid TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS idx_bbmsg_at ON bb_msg (at)",
  // messages from before BetterBAC, typed in by an admin: adj is added to what we count live
  "CREATE TABLE IF NOT EXISTS bb_msgbase (uid TEXT PRIMARY KEY, adj INTEGER NOT NULL, typed INTEGER NOT NULL, at INTEGER NOT NULL)",
  // the first GC message of each New York day, kept forever (uid '' = someone who opted out sent it, so nobody gets that day)
  "CREATE TABLE IF NOT EXISTS bb_first (day TEXT PRIMARY KEY, uid TEXT NOT NULL, at INTEGER NOT NULL, id TEXT NOT NULL)",
  // message streaks: days in a row with a GC message (cur, ending on the day 'last'), and each person's best
  "CREATE TABLE IF NOT EXISTS bb_mstreak (uid TEXT PRIMARY KEY, cur INTEGER NOT NULL, best INTEGER NOT NULL, last TEXT NOT NULL)",
  // the calls: when each started and ended, and its most people at once
  "CREATE TABLE IF NOT EXISTS bb_calls (msg TEXT PRIMARY KEY, start INTEGER NOT NULL, end INTEGER, end_src TEXT, peak INTEGER NOT NULL DEFAULT 0, peak_at INTEGER, peak_list TEXT)",
  // each day for everyone together: the most people at once (and who), person-time, messages, how long a plugin was watching
  "CREATE TABLE IF NOT EXISTS bb_gday (day TEXT PRIMARY KEY, peak INTEGER NOT NULL DEFAULT 0, peak_at INTEGER, peak_list TEXT, pms INTEGER NOT NULL DEFAULT 0, msgs INTEGER NOT NULL DEFAULT 0, covered INTEGER NOT NULL DEFAULT 0)",
  // person-time for each hour of each day (the busiest hour)
  "CREATE TABLE IF NOT EXISTS bb_hour (day TEXT NOT NULL, h INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, h))",
  // how long some plugin was watching in each hour (for the average number of people in the call that hour)
  "CREATE TABLE IF NOT EXISTS bb_hcov (day TEXT NOT NULL, h INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, h))",
  // time zones: the one someone's BetterBAC shares (self, when it last changed; off: they turned sharing off) and one an admin set for them
  "CREATE TABLE IF NOT EXISTS bb_tz (uid TEXT PRIMARY KEY, self TEXT, self_at INTEGER, off INTEGER NOT NULL DEFAULT 0, admin TEXT, admin_at INTEGER)",
  // talking (Discord's speaking light): everyone's for each New York day, as {uid: ms} (all time is in bb_state 'talk')
  "CREATE TABLE IF NOT EXISTS bb_talkday (day TEXT PRIMARY KEY, data TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS bb_speech (uid TEXT PRIMARY KEY, ms INTEGER NOT NULL, at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS bb_polls (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, q TEXT NOT NULL, opts TEXT NOT NULL, created INTEGER NOT NULL, ends INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0)",   // polls in the BAC tab (people in the GC)
  "CREATE TABLE IF NOT EXISTS bb_votes (poll INTEGER NOT NULL, uid TEXT NOT NULL, opt INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (poll, uid))",
  "CREATE TABLE IF NOT EXISTS bb_answers (poll INTEGER NOT NULL, uid TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (poll, uid))",   // written-answer polls   // each person's longest speech (one row each: two reports at once can't undo each other)
  // who rang whom in the BAC call (the ringer's BetterBAC says so, so the other person's BetterBAC can say who it is). Kept a few minutes.
  "CREATE TABLE IF NOT EXISTS bb_rings (id INTEGER PRIMARY KEY AUTOINCREMENT, from_uid TEXT NOT NULL, to_uid TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS bb_rings_to ON bb_rings (to_uid, at)",
  "CREATE TABLE IF NOT EXISTS bb_feed (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, kind TEXT NOT NULL, uid TEXT, data TEXT, hidden INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS bb_ms (id INTEGER PRIMARY KEY AUTOINCREMENT, call TEXT NOT NULL, at INTEGER NOT NULL, e TEXT, name TEXT NOT NULL, note TEXT, exact INTEGER NOT NULL DEFAULT 0)",
  // plugin installs: a random key each (we keep its hash), the Discord account it reports as, and a linked BAC account if any
  "CREATE TABLE IF NOT EXISTS bb_keys (hash TEXT PRIMARY KEY, uid TEXT NOT NULL, account TEXT, created INTEGER NOT NULL, last INTEGER NOT NULL, ver TEXT, blocked INTEGER NOT NULL DEFAULT 0, saw TEXT)",
  "CREATE TABLE IF NOT EXISTS bb_state (k TEXT PRIMARY KEY, v TEXT)",
  "CREATE TABLE IF NOT EXISTS bb_addme (uid TEXT PRIMARY KEY, name TEXT, at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open', by TEXT)",
  // linking an install to a BAC account: a short code the plugin opens on the BAC site (link.html)
  "CREATE TABLE IF NOT EXISTS bb_links (code TEXT PRIMARY KEY, hash TEXT NOT NULL, exp INTEGER NOT NULL)",
  // notifications from the live page (live.html): a browser's push address (no name, no account) and which kinds it wants
  "CREATE TABLE IF NOT EXISTS bb_push_sub (endpoint TEXT PRIMARY KEY, prefs TEXT NOT NULL, at INTEGER NOT NULL, ok INTEGER, fails INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS bb_push_ev (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT)",
];

/* ---------- New York time (its offsets are whole hours, so New York hours line up with UTC hours) ---------- */
const ETF = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
export function et(ms) {
  const p = {}; for (const x of ETF.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { day: `${p.year}-${p.month}-${p.day}`, y: +p.year, mo: +p.month, d: +p.day, h: (+p.hour) % 24, mi: +p.minute, s: +p.second };
}
function etToUtc(y, mo, d, h, mi, s, ms) {   // a New York wall-clock time -> ms
  for (const off of [5, 4]) { const t = Date.UTC(y, mo - 1, d, h + off, mi, s, ms), p = et(t); if (p.y === y && p.mo === mo && p.d === d && p.h === h) return t; }
  return Date.UTC(y, mo - 1, d, h + 5, mi, s, ms);
}
function split(a, b) {   // [a, b) in pieces that stay inside one New York hour: [{ day, h, ms }]
  const out = [];
  while (a < b) { const nb = Math.min(b, (Math.floor(a / 36e5) + 1) * 36e5), p = et(a); out.push({ day: p.day, h: p.h, ms: nb - a }); a = nb; }
  return out;
}
const prevDay = day => { const [y, m, d] = day.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10); };
const addDays = (day, n) => { const [y, m, d] = day.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

/* ---------- the milestones every call starts with (admins can change them) ---------- */
function defaultMilestones(start, first) {
  const S = 1e3, MIN = 6e4, H = 36e5, D = 864e5, p = et(start);
  const cal = (dy, dm) => { let y = p.y + dy, mo = p.mo + dm; while (mo > 12) { mo -= 12; y++; } return etToUtc(y, mo, p.d, p.h, p.mi, p.s, start % 1000); };
  return [
    [start + 7 * D, "📅", "1 week", ""],
    [start + 1e6 * S, "⏱️", "1 million seconds", "", 1],
    [cal(0, 1), "🗓️", "1 month", ""],
    [start + 1000 * H, "🕐", "1,000 hours", "", 1],
    [start + 100 * D, "💯", "100 days", ""],
    [start + 1e7 * S, "🔟", "10 million seconds", "", 1],
    [cal(0, 6), "🌗", "Half a year", ""],
    [start + 200 * D, "✌️", "200 days", ""],
    [start + 5000 * H, "🕔", "5,000 hours", "", 1],
    ...(first ? [[start + 246 * D, "⭐", "246 days", ""]] : []),
    [start + 300 * D, "🔥", "300 days", ""],
    [cal(1, 0), "🎆", "1 year", first ? "New Year's 2027" : ""],
    [start + 400 * D, "🎂", "400 days", ""],
    [start + 1e4 * H, "🧠", "10,000 hours", "", 1],
    [start + 500 * D, "🎉", "500 days", ""],
    [cal(1, 6), "🌗", "1½ years", ""],
    [start + 5e7 * S, "🔢", "50 million seconds", "", 1],
    [start + 600 * D, "🚀", "600 days", ""],
    [start + 1e6 * MIN, "⏳", "1 million minutes", "", 1],
    [cal(2, 0), "🎆", "2 years", ""],
    [start + 2e4 * H, "🕰️", "20,000 hours", "", 1],
    [start + 1000 * D, "💎", "1,000 days", ""],
    [cal(3, 0), "🎆", "3 years", ""],
    [start + 1e8 * S, "💯", "100 million seconds", "", 1],
    [start + 1337 * D, "👾", "1,337 days", ""],
    [cal(4, 0), "🎆", "4 years", ""],
    [start + 35640 * H, "🏆", "Beat the world record", "The record is 35,640 hours (it ended April 10, 2025).", 1],
    [cal(5, 0), "🎆", "5 years", ""],
    [start + 2000 * D, "🌠", "2,000 days", ""],
    [cal(10, 0), "🎆", "10 years", ""],
    [start + 1e9 * S, "🌌", "1 billion seconds", "", 1],
  ];
}
async function seedMilestones(env, msg, start) {
  const have = await env.DB.prepare("SELECT COUNT(*) n FROM bb_ms WHERE call = ?").bind(msg).first();
  if (have && have.n) return;
  await env.DB.batch(defaultMilestones(start, msg === FIRST_CALL).map(m => env.DB.prepare("INSERT INTO bb_ms (call, at, e, name, note, exact) VALUES (?, ?, ?, ?, ?, ?)").bind(msg, m[0], m[1], m[2], m[3], m[4] ? 1 : 0)));
  await bumpMs(env);
}
const bumpMs = env => env.DB.prepare("INSERT INTO bb_state (k, v) VALUES ('msv', '1') ON CONFLICT(k) DO UPDATE SET v = CAST(v AS INTEGER) + 1").run();

export async function bbUpgrade(env) {   // the big call and its milestones are there from the start
  const r = await env.DB.prepare("INSERT OR IGNORE INTO bb_calls (msg, start, peak) VALUES (?, ?, 0)").bind(FIRST_CALL, snowAt(FIRST_CALL)).run();
  await env.DB.prepare("INSERT OR IGNORE INTO bb_state (k, v) VALUES ('cur', ?)").bind(FIRST_CALL).run();
  if (r.meta && r.meta.changes) await seedMilestones(env, FIRST_CALL, snowAt(FIRST_CALL));
  // 0.8.5: first messages of the day and message streaks start with what was counted before them. Tried once (a state flag,
  // set first), never in the way of anything else, and cheap: one pass over the messages, then one indexed lookup a day.
  // (0.8.5 did this with a query that read every message once for each message: millions of rows, far past D1's free daily limit)
  try {
    if (!(await env.DB.prepare("SELECT 1 FROM bb_state WHERE k = 'fill085'").first())) {
      await setState(env, "fill085", String(Date.now())).run();
      if (!(await env.DB.prepare("SELECT 1 FROM bb_first LIMIT 1").first())) {
        const days = (await env.DB.prepare("SELECT day, MIN(at) AS a FROM bb_msg GROUP BY day").all()).results;
        if (days.length) await env.DB.batch(days.map(d => env.DB.prepare("INSERT OR IGNORE INTO bb_first (day, uid, at, id) SELECT day, uid, at, id FROM bb_msg WHERE at = ? AND day = ? ORDER BY id LIMIT 1").bind(d.a, d.day)));
      }
      if (!(await env.DB.prepare("SELECT 1 FROM bb_mstreak LIMIT 1").first())) {
        const by = new Map(); for (const x of (await env.DB.prepare("SELECT uid, day FROM bb_day WHERE msgs > 0 ORDER BY uid, day").all()).results) { if (!by.has(x.uid)) by.set(x.uid, []); by.get(x.uid).push(x.day); }
        const st = [...by].map(([uid, days]) => { const k = streakOf(days); return env.DB.prepare("INSERT OR IGNORE INTO bb_mstreak (uid, cur, best, last) VALUES (?, ?, ?, ?)").bind(uid, k.cur, k.best, k.last); });
        if (st.length) await env.DB.batch(st);
      }
    }
  } catch (e) { /* (the two boards then just start from now) */ }
}
function streakOf(days) {   // days (oldest first) -> the streak ending on the last one, the best streak, and that last day
  let cur = 0, best = 0, prev = null; for (const d of days) { cur = prev && addDays(prev, 1) === d ? cur + 1 : 1; if (cur > best) best = cur; prev = d; }
  return { cur, best, last: prev || "" };
}
async function noteFirsts(env, list) {   // [{ day, uid, at, id }]: keep the earliest message of each New York day
  const early = new Map(); for (const x of list) { const e = early.get(x.day); if (!e || x.at < e.at || (x.at === e.at && x.id < e.id)) early.set(x.day, x); }
  if (early.size) await env.DB.batch([...early.values()].map(x => env.DB.prepare("INSERT INTO bb_first (day, uid, at, id) VALUES (?, ?, ?, ?) ON CONFLICT(day) DO UPDATE SET uid = excluded.uid, at = excluded.at, id = excluded.id WHERE excluded.at < bb_first.at OR (excluded.at = bb_first.at AND excluded.id < bb_first.id)").bind(x.day, x.uid, x.at, x.id)));
}
async function mstreaks(env, days, force) {   // days: Map uid -> Set of days they just messaged on. A streak is worked out again from their days with messages only when it could have changed
  const uids = [...days.keys()]; if (!uids.length) return;
  const had = new Map((await env.DB.prepare(`SELECT uid, last FROM bb_mstreak WHERE uid IN (${inList(uids.length)})`).bind(...uids).all()).results.map(r => [r.uid, r.last]));
  const need = uids.filter(uid => force || !had.has(uid) || ![...days.get(uid)].every(d => d === had.get(uid)));   // (already counted for that day: nothing to do)
  if (!need.length) return;
  const by = new Map(need.map(u => [u, []]));
  for (const x of (await env.DB.prepare(`SELECT uid, day FROM bb_day WHERE uid IN (${inList(need.length)}) AND msgs > 0 ORDER BY uid, day`).bind(...need).all()).results) by.get(x.uid).push(x.day);
  await env.DB.batch(need.map(uid => { const k = streakOf(by.get(uid)); return env.DB.prepare("INSERT INTO bb_mstreak (uid, cur, best, last) VALUES (?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET cur = excluded.cur, best = MAX(bb_mstreak.best, excluded.best), last = excluded.last").bind(uid, k.cur, k.best, k.last); }));
}

/* ---------- small helpers ---------- */
const enc = new TextEncoder();
async function sha(s) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map(b => b.toString(16).padStart(2, "0")).join(""); }
async function states(env, keys) {
  const r = (await env.DB.prepare(`SELECT k, v FROM bb_state WHERE k IN (${keys.map(() => "?").join(",")})`).bind(...keys).all()).results;
  const o = {}; for (const x of r) o[x.k] = x.v; return o;
}
const setState = (env, k, v) => env.DB.prepare("INSERT INTO bb_state (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(k, String(v));
const feedStmt = (env, at, kind, uid, data) => env.DB.prepare("INSERT INTO bb_feed (at, kind, uid, data) VALUES (?, ?, ?, ?)").bind(at, kind, uid || null, data == null ? null : JSON.stringify(data));
const inList = n => Array(n).fill("?").join(",") || "''";
const clean = (v, n) => v == null || v === "" ? null : String(v).slice(0, n);
const okZone = v => {   // a real time zone name (like America/New_York), as the clock knows it; null if it isn't one
  const z = String(v || ""); if (!/^[A-Za-z][A-Za-z0-9_+\-\/]{0,63}$/.test(z)) return null;
  try { return new Intl.DateTimeFormat("en-US", { timeZone: z }).resolvedOptions().timeZone || null; } catch { return null; }
};
const tzPick = r => {   // the time zone to show for someone: theirs or an admin's, whichever changed last (none if they turned sharing off)
  if (!r || r.off) return null;
  if (r.self && r.admin) return (r.admin_at || 0) > (r.self_at || 0) ? r.admin : r.self;
  return r.self || r.admin || null;
};
const unend = (env, msg) => [   // it didn't end after all: clear the end and take "the call ended" out of the feed
  env.DB.prepare("UPDATE bb_calls SET end = NULL, end_src = NULL WHERE msg = ?").bind(msg),
  env.DB.prepare("UPDATE bb_feed SET hidden = 1 WHERE kind = 'end' AND data LIKE ?").bind('%"msg":"' + msg + '"%')];
const callRow = (env, msg) => env.DB.prepare("SELECT * FROM bb_calls WHERE msg = ?").bind(msg).first();
async function endCall(env, c, at, src) {   // the call ended (src: 'discord' = Discord said so, 'plugins' = two plugins stopped seeing it, 'replaced', 'admin')
  if (c.end && (c.end_src === "discord" || c.end_src === "admin")) return;
  await env.DB.batch([
    env.DB.prepare("UPDATE bb_calls SET end = ?, end_src = ? WHERE msg = ?").bind(at, src, c.msg),
    ...(c.end ? [] : [feedStmt(env, at, "end", null, { msg: c.msg, ms: at - c.start })]),
  ]);
  c.end = at; c.end_src = src;
}

/* ---------- POST /bb/report: what one plugin sees right now ---------- */
async function report(req, env, H) {
  const now = Date.now();
  if (+(req.headers.get("Content-Length") || 0) > 100000) return H.fail(req, env, 413, "Too big.");
  let b; try { b = await req.json(); } catch { return H.fail(req, env, 400, "Bad report."); }
  const key = String(b && b.key || ""), me = String(b && b.me || "");
  if (!/^[0-9a-f]{64}$/.test(key) || !SNOW.test(me)) return H.fail(req, env, 400, "Bad report.");
  const hash = await sha(key), ver = clean(b.v, 16);
  let k = await env.DB.prepare("SELECT * FROM bb_keys WHERE hash = ?").bind(hash).first();
  if (k && k.uid !== me) return H.fail(req, env, 403, "This BetterBAC install belongs to another Discord account. Reinstall BetterBAC.");
  if (k && k.blocked) return H.fail(req, env, 403, "This BetterBAC install was blocked by an admin.");
  if (k && now - k.last < 8000) return H.fail(req, env, 429, "Too soon.", { retry: 8000 - (now - k.last) });
  if (!k) {   // a new install: at most 5 a day from one place
    const ip = req.headers.get("CF-Connecting-IP") || "?", rk = "bbkey:" + ip, rl = await H.rateGet(env, rk);
    if (rl && rl.n >= 5) return H.fail(req, env, 429, "Too many new installs.");
    await H.rateHit(env, rk, 864e5);
    await env.DB.prepare("INSERT INTO bb_keys (hash, uid, created, last, ver) VALUES (?, ?, ?, ?, ?)").bind(hash, me, now, now, ver).run();
    k = { hash, uid: me, account: null, last: 0, saw: null };
  }
  const S = await states(env, ["cur", "proc", "set", "gone", "launch", "msv", "hours", "vs", "pairs", "talk", "md", "media", "errs", "health", "camstill", "tlast", "tlastBy"]);
  const st = [env.DB.prepare("UPDATE bb_keys SET last = ?, ver = ? WHERE hash = ?").bind(now, ver, hash),
    env.DB.prepare("INSERT INTO bb_people (uid, first, plugin, ver) VALUES (?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET plugin = excluded.plugin, ver = excluded.ver").bind(me, now, now, ver)];
  if (!S.launch) st.push(setState(env, "launch", now));
  const launch = +(S.launch || now);

  // names and pictures (the plugin sends these when they change)
  if (b.people && typeof b.people === "object") for (const [uid, v] of Object.entries(b.people).slice(0, 80)) {
    if (!SNOW.test(uid) || !Array.isArray(v)) continue;
    st.push(env.DB.prepare("INSERT INTO bb_people (uid, name, gname, avatar, first) VALUES (?, ?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET name = excluded.name, gname = excluded.gname, avatar = excluded.avatar")
      .bind(uid, clean(v[0], 40), clean(v[1], 40), clean(v[2], 60), now));
  }
  // your time zone: BetterBAC sends it when it starts, when it changes and once a day ("" means you turned sharing off)
  if (typeof b.tz === "string") {
    const z = b.tz === "" ? "" : okZone(b.tz);
    if (z !== null) st.push(env.DB.prepare("INSERT INTO bb_tz (uid, self, self_at, off) VALUES (?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET self_at = CASE WHEN bb_tz.self IS excluded.self AND bb_tz.off = excluded.off THEN bb_tz.self_at ELSE excluded.self_at END, self = excluded.self, off = excluded.off")
      .bind(me, z || null, now, z ? 0 : 1));
  }
  // anonymous error counts (what broke and how often, by version) and which parts couldn't find what they need (once an hour)
  if (b.errs && typeof b.errs === "object") {
    const day = et(now).day; let E = {}; try { E = JSON.parse(S.errs || "{}") || {}; } catch { E = {}; } if (E.day !== day) E = { day, v: {} };
    const v = ver || "?", m = E.v[v] = E.v[v] || {};
    for (const [kk, n] of Object.entries(b.errs).slice(0, 20)) { const key = clean(kk, 140); if (!key) continue; if (!(key in m) && Object.keys(m).length >= 60) continue; m[key] = (m[key] || 0) + Math.min(1000, Math.max(1, Math.floor(+n) || 1)); }
    st.push(setState(env, "errs", JSON.stringify(E)));
  }
  if (Array.isArray(b.health)) {
    let Hh = {}; try { Hh = JSON.parse(S.health || "{}") || {}; } catch { Hh = {}; }
    for (const [h, x] of Object.entries(Hh)) if (!x || now - x[1] > 48 * 36e5) delete Hh[h];
    Hh[hash.slice(0, 16)] = [ver || "?", now, b.health.map(x => clean(x, 40)).filter(Boolean).slice(0, 20)];
    st.push(setState(env, "health", JSON.stringify(Hh)));
  }
  // who's muted or deafened in the call (1 muted, 2 deafened, 3 both; only what Discord shows everyone in the call)
  if (b.gc && b.call && b.call.vs && typeof b.call.vs === "object") {
    const vs = {}; for (const [u, f] of Object.entries(b.call.vs).slice(0, 40)) if (SNOW.test(u) && [1, 2, 3].includes(+f)) vs[u] = +f;
    const j = JSON.stringify(vs); if (j !== (S.vs || "{}")) st.push(setState(env, "vs", j));
    S.vsNow = j;   // (for call buddies: the flags now; S.vs is still the ones from before)
    const md = {}; for (const [u, f] of Object.entries((b.call.md && typeof b.call.md === "object" ? b.call.md : {})).slice(0, 40)) if (SNOW.test(u) && +f > 0 && +f < 8) md[u] = +f;   // who's screen sharing (1) or has a camera on (2; 4: the picture hasn't changed for a minute)
    const mj = JSON.stringify(md); if (mj !== (S.md || "{}")) st.push(setState(env, "md", mj));
    S.mdNow = mj;
    // a camera any BetterBAC saw frozen or black stays "not counting" for 3 minutes, whoever reports next (not every install has the camera on screen)
    let cs = {}; try { cs = JSON.parse(S.camstill || "{}") || {}; } catch { cs = {}; } let csCh = false;
    for (const u of Object.keys(cs)) if (cs[u] < now) { delete cs[u]; csCh = true; }
    for (const [u, f] of Object.entries(md)) if ((f & 4) && (!cs[u] || cs[u] - now < 2 * 60e3)) { cs[u] = now + 3 * 60e3; csCh = true; }
    if (csCh) st.push(setState(env, "camstill", JSON.stringify(cs)));
    S.camstillNow = cs;
  }
  // who's in the GC right now (only someone in the GC can see that)
  if (b.gc && Array.isArray(b.members)) {
    const mem = [...new Set(b.members.map(String).filter(x => SNOW.test(x)))].slice(0, 30);
    if (mem.length) {
      st.push(env.DB.prepare(`UPDATE bb_people SET member = 0 WHERE member = 1 AND uid NOT IN (${inList(mem.length)})`).bind(...mem));
      for (const uid of mem) st.push(env.DB.prepare("INSERT INTO bb_people (uid, first, member) VALUES (?, ?, 1) ON CONFLICT(uid) DO UPDATE SET member = 1").bind(uid, now));
    }
  }
  await env.DB.batch(st);

  const opted = new Set((await env.DB.prepare("SELECT uid FROM bb_people WHERE out = 1").all()).results.map(r => r.uid));
  if (b.gc) {
    await countMessages(env, now, b, opted);
    await talkNews(env, now, b, k, S, opted, me);
    await callNews(env, now, b, k, S, opted, launch);
  }
  const cur = S.cur ? await callRow(env, S.cur) : null;
  return H.json(req, env, { ok: true, call: cur ? { msg: cur.msg, start: cur.start, end: cur.end } : null, msv: +(S.msv || 0), out: opted.has(me), sug: await sugStamp(env, H, k, me), t: Date.now() });   // t: the server's clock
}

/* talking (Discord's speaking light, from a BetterBAC that's in the call; never what anyone says): one install at a time counts it, so it
   isn't added twice. That's the one that sent it last; another takes over once that one has been quiet for 3 minutes. */
async function leftLately(env, uid, now) {   // was this person in the call in the last 3 minutes?
  return !!(await env.DB.prepare("SELECT 1 FROM bb_sess WHERE uid = ? AND last >= ? UNION ALL SELECT 1 FROM bb_sessions WHERE uid = ? AND end >= ? LIMIT 1").bind(uid, now - 3 * 60e3, uid, now - 3 * 60e3).first());
}
const verOf = x => String(x || "0").split(".").map(n => parseInt(n, 10) || 0);
const newerVer = (x, y) => { const a = verOf(x), c = verOf(y); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (c[i] || 0)) return (a[i] || 0) > (c[i] || 0); return false; };
async function talkNews(env, now, b, k, S, opted, me) {
  const inCall = !!(b.call && Array.isArray(b.call.in) && b.call.in.map(String).includes(me));
  let T = {}; try { T = JSON.parse(S.talk || "{}") || {}; } catch { T = {}; }
  const lead = T.lead || {}, mine = lead.k === k.hash;
  // a newer BetterBAC that hears everyone is counting talking right now: it hears the same speeches, and counts them better, so an older one's are left out
  const newerLead = !mine && lead.k && now - (lead.at || 0) <= TALK_LEAD && !(lead.lm > 0) && newerVer(lead.v, b.v);
  // the longest speeches: from a BetterBAC in the call, or from one whose person left it in the last 3 minutes (a speech that ended as they left)
  if (b.speech && typeof b.speech === "object" && !newerLead && (inCall || await leftLately(env, me, now))) {
    const sps = []; for (const [u, v] of Object.entries(b.speech).slice(0, 40)) { const ms = Math.floor(+(v && v[0])), at = Math.floor(+(v && v[1])); if (SNOW.test(u) && ms >= 3000 && ms <= 864e5 && at > now - 864e5 && at <= now + 60e3 && !opted.has(u)) sps.push([u, ms, Math.min(at, now)]); }   // (no 20-minute cap anymore: any length up to a day)   // each person's longest speech since its last report (or one still going)
    if (sps.length) {
      const res = await env.DB.batch(sps.map(([u, ms, at]) => env.DB.prepare("INSERT INTO bb_speech (uid, ms, at) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET ms = excluded.ms, at = excluded.at WHERE excluded.ms > bb_speech.ms").bind(u, ms, at)));
      if (res.some(r => r && r.meta && r.meta.changes > 0)) await setState(env, "speechAt", String(now)).run();   // (a new best: the leaderboards show it right away, not when the stats are next rebuilt)
    }
  }
  if (!b.talk || typeof b.talk !== "object" || !inCall) return;
  // when each person in the call last talked, from any BetterBAC in it (call buddies count while both of them have talked in the last 5 minutes); tlast: anyone
  const talkers = Object.entries(b.talk).slice(0, 40).filter(([u, v]) => SNOW.test(u) && +v > 0 && !opted.has(u)).map(([u]) => u);
  if (talkers.length) {
    S.tlastNow = now; if (now - (+S.tlast || 0) >= 20e3) await setState(env, "tlast", String(now)).run();
    let TB = {}; try { TB = JSON.parse(S.tlastBy || "{}") || {}; } catch { TB = {}; } let ch = false;
    for (const u of talkers) if (now - (TB[u] || 0) >= 20e3) { TB[u] = now; ch = true; }
    for (const u of Object.keys(TB)) if (now - TB[u] > 864e5) { delete TB[u]; ch = true; }   // (a day old: forgotten)
    S.tlastByNow = TB; if (ch) await setState(env, "tlastBy", JSON.stringify(TB)).run();
  }
  const cap = mine && lead.at ? Math.min(now - lead.at + 5e3, 5 * 60e3) : 90e3, add = [];   // (never more than the time since its last report)
  for (const [u, v] of Object.entries(b.talk).slice(0, 40)) { const ms = Math.floor(+v); if (SNOW.test(u) && ms > 0 && !opted.has(u)) add.push([u, Math.min(ms, cap)]); }
  const steal = (lead.lm > 0 && !(+b.lm > 0)) || newerVer(b.v, lead.v);   // (a newer BetterBAC counts better: soundboards, noise; and one that hears everyone beats one with someone muted)
  if (lead.k && !mine && now - (lead.at || 0) <= TALK_LEAD && !steal) return;   // (another BetterBAC is counting talking)
  if (!add.length && mine && now - (lead.at || 0) < 60e3) return;   // (nothing new, and it counted a minute ago)
  T.lead = { k: k.hash, at: now, lm: Math.max(0, Math.floor(+b.lm || 0)), v: String(b.v || "").slice(0, 16) }; T.all = T.all || {};
  const st = [], day = et(now).day;
  if (add.length) {
    const row = await env.DB.prepare("SELECT data FROM bb_talkday WHERE day = ?").bind(day).first();
    let D = {}; try { D = row ? JSON.parse(row.data) || {} : {}; } catch { D = {}; }
    for (const [u, ms] of add) { T.all[u] = (T.all[u] || 0) + ms; D[u] = (D[u] || 0) + ms; }
    st.push(env.DB.prepare("INSERT INTO bb_talkday (day, data) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET data = excluded.data").bind(day, JSON.stringify(D)));
  }
  st.push(setState(env, "talk", JSON.stringify(T)));
  await env.DB.batch(st);
}

/* new and deleted messages in the GC (ids and authors only) */
async function countMessages(env, now, b, opted) {
  const good = [], firsts = [];
  for (const m of Array.isArray(b.msgs) ? b.msgs.slice(0, 500) : []) {
    if (!Array.isArray(m)) continue;
    const id = String(m[0]), uid = String(m[1]);
    if (!SNOW.test(id) || !SNOW.test(uid)) continue;
    const at = snowAt(id); if (at < now - MSG_WINDOW || at > now + 60e3) continue;
    firsts.push({ id, uid: opted.has(uid) ? "" : uid, at, day: et(at).day });   // (someone who opted out sending the day's first message: nobody gets that day)
    if (opted.has(uid)) continue;
    good.push({ id, uid, at, day: et(at).day });
  }
  // the first message after a midnight, from a page of older messages a BetterBAC loaded (it saw the one before midnight too): up to 30 hours old
  for (const m of Array.isArray(b.firsts) ? b.firsts.slice(0, 10) : []) {
    if (!Array.isArray(m)) continue;
    const id = String(m[0]), uid = String(m[1]); if (!SNOW.test(id) || !SNOW.test(uid)) continue;
    const at = snowAt(id); if (at < now - 30 * 36e5 || at > now + 60e3) continue;
    firsts.push({ id, uid: opted.has(uid) ? "" : uid, at, day: et(at).day });
  }
  if (firsts.length) await noteFirsts(env, firsts);
  if (good.length) {
    const ins = await env.DB.batch(good.map(g => env.DB.prepare("INSERT OR IGNORE INTO bb_msg (id, uid, day, at) VALUES (?, ?, ?, ?)").bind(g.id, g.uid, g.day, g.at)));
    const per = new Map(), gd = new Map();
    good.forEach((g, i) => { if (!(ins[i] && ins[i].meta && ins[i].meta.changes)) return; const kk = g.uid + "|" + g.day; per.set(kk, (per.get(kk) || 0) + 1); gd.set(g.day, (gd.get(g.day) || 0) + 1); });
    const st = [];
    for (const [kk, n] of per) {
      const [uid, day] = kk.split("|");
      st.push(env.DB.prepare("INSERT INTO bb_day (uid, day, msgs) VALUES (?, ?, ?) ON CONFLICT(uid, day) DO UPDATE SET msgs = msgs + excluded.msgs").bind(uid, day, n));
      st.push(env.DB.prepare("INSERT INTO bb_people (uid, first, last, tmsgs) VALUES (?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET tmsgs = tmsgs + excluded.tmsgs, last = excluded.last").bind(uid, now, now, n));
    }
    for (const [day, n] of gd) st.push(env.DB.prepare("INSERT INTO bb_gday (day, msgs) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET msgs = msgs + excluded.msgs").bind(day, n));
    // someone passing 1,000 / 10,000 / ... messages (their count from before BetterBAC included) goes in the activity feed
    const addN = new Map(); for (const [kk, n] of per) { const u = kk.split("|")[0]; addN.set(u, (addN.get(u) || 0) + n); }
    if (addN.size) {
      const uids = [...addN.keys()], q = inList(uids.length);
      const before = new Map((await env.DB.prepare(`SELECT p.uid, p.tmsgs + COALESCE((SELECT SUM(b.adj) FROM bb_msgbase b WHERE b.uid = p.uid), 0) AS t FROM bb_people p WHERE p.uid IN (${q})`).bind(...uids).all()).results.map(r => [r.uid, r.t || 0]));
      for (const [u, n] of addN) { const t0 = before.get(u) || 0; for (const mk of MSG_FEED) if (t0 < mk && t0 + n >= mk) st.push(feedStmt(env, now, "msgs", u, { n: mk })); }
    }
    if (st.length) await env.DB.batch(st);
    const md = new Map(); for (const kk of per.keys()) { const [u, day] = kk.split("|"); if (!md.has(u)) md.set(u, new Set()); md.get(u).add(day); }
    await mstreaks(env, md, false);   // (message streaks: someone's first message of a day)
  }
  const del = Array.isArray(b.del) ? [...new Set(b.del.map(String).filter(x => SNOW.test(x)))].slice(0, 500) : [];
  if (del.length) {
    const rows = (await env.DB.prepare(`SELECT id, uid, day FROM bb_msg WHERE id IN (${inList(del.length)})`).bind(...del).all()).results;
    const st = [];
    for (const r of rows) st.push(
      env.DB.prepare("DELETE FROM bb_msg WHERE id = ?").bind(r.id),
      env.DB.prepare("UPDATE bb_day SET msgs = MAX(0, msgs - 1) WHERE uid = ? AND day = ?").bind(r.uid, r.day),
      env.DB.prepare("UPDATE bb_gday SET msgs = MAX(0, msgs - 1) WHERE day = ?").bind(r.day),
      env.DB.prepare("UPDATE bb_people SET tmsgs = MAX(0, tmsgs - 1) WHERE uid = ?").bind(r.uid));
    if (st.length) await env.DB.batch(st);
    // a deleted first message of the day: the next one takes its place
    for (const f of (await env.DB.prepare(`SELECT day, at FROM bb_first WHERE id IN (${inList(del.length)})`).bind(...del).all()).results) {
      const n = await env.DB.prepare("SELECT id, uid, at FROM bb_msg WHERE day = ? AND at >= ? ORDER BY at, id LIMIT 1").bind(f.day, f.at).first();
      await (n ? env.DB.prepare("UPDATE bb_first SET uid = ?, at = ?, id = ? WHERE day = ?").bind(n.uid, n.at, n.id, f.day) : env.DB.prepare("DELETE FROM bb_first WHERE day = ?").bind(f.day)).run();
    }
    const md = new Map(); for (const r of rows) { if (!md.has(r.uid)) md.set(r.uid, new Set()); md.get(r.uid).add(r.day); }
    await mstreaks(env, md, true);
  }
  if (Math.random() < .01) await env.DB.prepare("DELETE FROM bb_msg WHERE at < ?").bind(now - 30 * 864e5).run();
}

/* is the call going, did it end, did a new one start, and who's in it */
async function callNews(env, now, b, k, S, opted, launch) {
  let cur = S.cur || null;
  const call = b.call && typeof b.call === "object" && SNOW.test(String(b.call.msg || "")) ? b.call : null;
  // Discord itself said when a call ended (the plugin saw the call message change): that's exact
  if (b.ended && SNOW.test(String(b.ended.msg || "")) && Number.isFinite(+b.ended.at)) {
    const c = await callRow(env, String(b.ended.msg)), at = +b.ended.at;
    if (c && at >= c.start && at <= now + 60e3) await endCall(env, c, at, "discord");
  }
  if (call) {
    const msg = String(call.msg);
    let c = await callRow(env, msg);
    if (!c) {
      await env.DB.prepare("INSERT OR IGNORE INTO bb_calls (msg, start, peak) VALUES (?, ?, 0)").bind(msg, snowAt(msg)).run();
      await seedMilestones(env, msg, snowAt(msg));
      c = await callRow(env, msg);
    }
    if (c.end && c.end_src === "discord") return;   // Discord already said this one's over
    const st = [];
    if (k.saw !== msg) st.push(env.DB.prepare("UPDATE bb_keys SET saw = ? WHERE hash = ?").bind(msg, k.hash));
    if (cur !== msg) {   // a different call than the one we were following: a new call started
      if (cur) { const old = await callRow(env, cur); if (old && !old.end) await endCall(env, old, Math.min(c.start, now), "replaced"); }
      st.push(feedStmt(env, c.start, "newcall", null, { msg }), setState(env, "cur", msg));
      cur = msg;
    }
    if (c.end) { st.push(...unend(env, msg)); c.end = null; c.end_src = null; }   // it's still going after all
    if (S.gone) st.push(setState(env, "gone", ""));
    if (st.length) await env.DB.batch(st);
    // call time: reports from linked installs win while one is around (harder to fake)
    const trusted = k.account || !(await env.DB.prepare("SELECT 1 FROM bb_keys WHERE account IS NOT NULL AND blocked = 0 AND last > ? AND hash != ? LIMIT 1").bind(now - 3 * 60e3, k.hash).first());
    if (trusted) await presence(env, now, c, call, S, opted, launch);
  } else if (b.callKnown && b.seen && cur && k.saw === cur) {
    // this Discord has seen the call before and doesn't see it now. Two different installs saying so = it ended.
    const c = await callRow(env, cur);
    if (!c || c.end) return;
    let g = {}; try { g = JSON.parse(S.gone || "{}") || {}; } catch { g = {}; }
    if (g.msg !== cur) g = { msg: cur, since: now, at: null, keys: [] };
    if (!g.keys.includes(k.hash)) g.keys.push(k.hash);
    const saw = b.gone && Number.isFinite(+b.gone.at) ? +b.gone.at : null;   // when that Discord saw the call go away
    if (saw && saw >= c.start && saw <= now) g.at = g.at ? Math.min(g.at, saw) : saw;
    if (g.keys.length >= 2) await endCall(env, c, g.at || g.since, "plugins");
    await setState(env, "gone", JSON.stringify(g)).run();
  }
}

async function presence(env, now, c, call, S, opted, launch) {
  const set = [...new Set((Array.isArray(call.in) ? call.in : []).map(String).filter(x => SNOW.test(x) && !opted.has(x)))].slice(0, 40).sort();
  const sig = set.join(","), lastProc = +(S.proc || 0);
  if (sig === (S.set || "") && now - lastProc < PROC_EVERY) return;   // nobody joined or left: count it next time
  const open = new Map((await env.DB.prepare("SELECT uid, start, last FROM bb_sess").all()).results.map(r => [r.uid, r]));
  const ids = [...new Set([...set, ...open.keys()])];
  const pp = new Map(ids.length ? (await env.DB.prepare(`SELECT uid, tms, best, streak, best_streak, last_day, first_call FROM bb_people WHERE uid IN (${inList(ids.length)})`).bind(...ids).all()).results.map(r => [r.uid, r]) : []);
  const st = [], hourAdd = new Map(), dayAdd = new Map(), today = et(now).day;
  const close = (uid, s) => {   // a session ended when we last saw them
    const ms = s.last - s.start;
    st.push(env.DB.prepare("DELETE FROM bb_sess WHERE uid = ?").bind(uid));
    if (ms > 0) st.push(env.DB.prepare("INSERT INTO bb_sessions (uid, start, end, ms) VALUES (?, ?, ?, ?)").bind(uid, s.start, s.last, ms),
      env.DB.prepare("UPDATE bb_people SET best_at = CASE WHEN ? > best THEN ? ELSE best_at END, best = MAX(best, ?) WHERE uid = ?").bind(ms, s.start, ms, uid));
  };
  for (const uid of set) {
    let s = open.get(uid); const p = pp.get(uid) || { tms: 0, streak: 0, best_streak: 0, last_day: null, first_call: null };
    if (!pp.has(uid)) st.push(env.DB.prepare("INSERT OR IGNORE INTO bb_people (uid, first) VALUES (?, ?)").bind(uid, now));
    if (!s) {   // back within a few minutes of their last session (a blip, a reconnect, a report that missed them)? it's the same session, and the time in between counts
      const prev = await env.DB.prepare("SELECT id, start, end FROM bb_sessions WHERE uid = ? ORDER BY end DESC LIMIT 1").bind(uid).first();
      if (prev && now - prev.end <= GAP) {
        st.push(env.DB.prepare("DELETE FROM bb_sessions WHERE id = ?").bind(prev.id), env.DB.prepare("INSERT OR REPLACE INTO bb_sess (uid, start, last) VALUES (?, ?, ?)").bind(uid, prev.start, prev.end));
        s = { uid, start: prev.start, last: prev.end };
      }
    }
    if (!s || now - s.last > GAP) {   // a new session starts now (the time since we last saw them isn't counted)
      if (s) close(uid, s);
      st.push(env.DB.prepare("INSERT OR REPLACE INTO bb_sess (uid, start, last) VALUES (?, ?, ?)").bind(uid, now, now));
      if (!p.first_call) {
        st.push(env.DB.prepare("UPDATE bb_people SET first_call = ? WHERE uid = ?").bind(now, uid));
        if (now - launch > 864e5) st.push(feedStmt(env, now, "first", uid, null));   // (not for everyone on BetterBAC's first day)
      }
      continue;
    }
    // they were here the whole time since we last saw them: count it, split by day and hour
    let add = 0, night = 0, lastDay = p.last_day, streak = p.streak, best = p.best_streak, newDays = 0;
    const perDay = new Map();
    for (const x of split(s.last, now)) {
      add += x.ms; if (x.h < 6) night += x.ms;
      const d = perDay.get(x.day) || { ms: 0, night: 0 }; d.ms += x.ms; if (x.h < 6) d.night += x.ms; perDay.set(x.day, d);
      hourAdd.set(x.day + "|" + x.h, (hourAdd.get(x.day + "|" + x.h) || 0) + x.ms);
      dayAdd.set(x.day, (dayAdd.get(x.day) || 0) + x.ms);
      if (x.day !== lastDay) { streak = lastDay && lastDay === prevDay(x.day) ? streak + 1 : 1; lastDay = x.day; newDays++; if (streak > best) best = streak; if (STREAK_FEED.includes(streak)) st.push(feedStmt(env, now, "streak", uid, { n: streak })); }
    }
    for (const [day, d] of perDay) st.push(env.DB.prepare("INSERT INTO bb_day (uid, day, ms, night) VALUES (?, ?, ?, ?) ON CONFLICT(uid, day) DO UPDATE SET ms = ms + excluded.ms, night = night + excluded.night").bind(uid, day, d.ms, d.night));
    for (const hh of HOURS_FEED) if (p.tms < hh * 36e5 && p.tms + add >= hh * 36e5) st.push(feedStmt(env, now, "hours", uid, { n: hh }));
    st.push(env.DB.prepare("UPDATE bb_sess SET last = ? WHERE uid = ?").bind(now, uid),
      env.DB.prepare("UPDATE bb_people SET tms = tms + ?, tnight = tnight + ?, last = ?, last_day = ?, streak = ?, best_streak = ?, days = days + ? WHERE uid = ?").bind(add, night, now, lastDay, streak, best, newDays, uid));
  }
  for (const [uid, s] of open) if (!set.includes(uid) && now - s.last >= LEAVE_AFTER) close(uid, s);   // they left
  // the most people at once: for this call, and for today
  const n = set.length, list = JSON.stringify(set);
  if (n > (c.peak || 0)) {
    st.push(env.DB.prepare("UPDATE bb_calls SET peak = ?, peak_at = ?, peak_list = ? WHERE msg = ?").bind(n, now, list, c.msg));
    if (c.peak > 0 && n >= 3) st.push(feedStmt(env, now, "peak", null, { n, list: set }));
  }
  st.push(env.DB.prepare("INSERT INTO bb_gday (day, peak, peak_at, peak_list) VALUES (?, ?, ?, ?) ON CONFLICT(day) DO UPDATE SET peak = excluded.peak, peak_at = excluded.peak_at, peak_list = excluded.peak_list WHERE excluded.peak > bb_gday.peak").bind(today, n, now, list));
  for (const [kk, ms] of hourAdd) { const [day, h] = kk.split("|"); st.push(env.DB.prepare("INSERT INTO bb_hour (day, h, ms) VALUES (?, ?, ?) ON CONFLICT(day, h) DO UPDATE SET ms = ms + excluded.ms").bind(day, +h, ms)); }
  for (const [day, ms] of dayAdd) st.push(env.DB.prepare("INSERT INTO bb_gday (day, pms) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET pms = pms + excluded.pms").bind(day, ms));
  // how long some plugin was watching (so a quiet day on the heatmap can say "nobody was watching")
  if (lastProc && now - lastProc <= GAP) for (const x of split(lastProc, now)) st.push(env.DB.prepare("INSERT INTO bb_gday (day, covered) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET covered = covered + excluded.covered").bind(x.day, x.ms),
    env.DB.prepare("INSERT INTO bb_hcov (day, h, ms) VALUES (?, ?, ?) ON CONFLICT(day, h) DO UPDATE SET ms = ms + excluded.ms").bind(x.day, x.h, x.ms));
  if (hourAdd.size) {   // the all-time busiest hours of the day
    let hrs = []; try { hrs = JSON.parse(S.hours || "[]"); } catch { hrs = []; }
    for (let i = 0; i < 24; i++) hrs[i] = hrs[i] || 0;
    for (const [kk, ms] of hourAdd) hrs[+kk.split("|")[1]] += ms;
    st.push(setState(env, "hours", JSON.stringify(hrs)));
  }
  // call buddies: time in the call together while both are unmuted and undeafened (at both ends of the stretch since the last count),
  // and only while both of them have talked in the last 5 minutes (two people asleep in the call, or who never say anything, don't count)
  const dt = lastProc && now - lastProc <= GAP ? now - lastProc : 0;
  if (dt > 0) {
    let was = {}, fl = {}; try { was = JSON.parse(S.vs || "{}") || {}; } catch { was = {}; } try { fl = JSON.parse(S.vsNow || S.vs || "{}") || {}; } catch { fl = {}; }
    const prev = new Set((S.set || "").split(",").filter(Boolean)), act = set.filter(u => prev.has(u) && !was[u] && !fl[u]);
    let TB = S.tlastByNow; if (!TB) { try { TB = JSON.parse(S.tlastBy || "{}") || {}; } catch { TB = {}; } }
    const upTo = (a, c) => Math.min(dt, Math.max(0, Math.min(now, Math.min(TB[a] || 0, TB[c] || 0) + QUIET) - lastProc));   // (up to 5 minutes after the quieter one last talked)
    if (act.length >= 2) {
      let PR = {}; try { PR = JSON.parse(S.pairs || "{}") || {}; } catch { PR = {}; } let ch = false;
      for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) { const add = upTo(act[i], act[j]); if (add > 0) { const kk = act[i] + "|" + act[j]; PR[kk] = (PR[kk] || 0) + add; ch = true; } }   // (set is sorted, so the pair is always in the same order)
      if (ch) st.push(setState(env, "pairs", JSON.stringify(PR)));
    }
    // screen sharing and cameras (a camera with the same picture for a minute doesn't count), at both ends of the stretch
    let mw = {}, mn = {}; try { mw = JSON.parse(S.md || "{}") || {}; } catch { mw = {}; } try { mn = JSON.parse(S.mdNow || S.md || "{}") || {}; } catch { mn = {}; }
    let cst = S.camstillNow; if (!cst) { try { cst = JSON.parse(S.camstill || "{}") || {}; } catch { cst = {}; } }
    const strm = set.filter(u => prev.has(u) && (mw[u] & 1) && (mn[u] & 1)), cams = set.filter(u => prev.has(u) && (mw[u] & 2) && !(mw[u] & 4) && (mn[u] & 2) && !(mn[u] & 4) && !(cst[u] > now));
    if (strm.length || cams.length) {
      let MD = {}; try { MD = JSON.parse(S.media || "{}") || {}; } catch { MD = {}; } MD.s = MD.s || {}; MD.c = MD.c || {};
      for (const u of strm) MD.s[u] = (MD.s[u] || 0) + dt; for (const u of cams) MD.c[u] = (MD.c[u] || 0) + dt;
      st.push(setState(env, "media", JSON.stringify(MD)));
    }
  }
  st.push(setState(env, "proc", now), setState(env, "set", sig));
  await env.DB.batch(st);
}

/* ---------- GET /bb/status: the small one (the call, last checked, milestones version) ---------- */
async function status(req, env, H, url) {
  const now = Date.now(), S = await states(env, ["cur", "msv", "set"]);
  const c = S.cur ? await callRow(env, S.cur) : null;
  const last = await env.DB.prepare("SELECT MAX(last) t, SUM(CASE WHEN last > ? THEN 1 ELSE 0 END) n FROM bb_keys WHERE blocked = 0").bind(now - 3 * 60e3).first();
  const out = { now, call: c && { msg: c.msg, start: c.start, end: c.end, endSrc: c.end_src, peak: c.peak, peakAt: c.peak_at, peakList: JSON.parse(c.peak_list || "[]") }, last: last && last.t || null, watching: last && last.n || 0, msv: +(S.msv || 0), in: S.set ? S.set.split(",").filter(Boolean) : [] };
  if (url.searchParams.get("ms") === "1" && c) out.ms = (await env.DB.prepare("SELECT id, at, e, name, note, exact FROM bb_ms WHERE call = ? ORDER BY at").bind(c.msg).all()).results;
  return H.json(req, env, out);
}

/* ---------- GET /bb/stats: every leaderboard and stat (rebuilt at most once a minute) ---------- */
function roots(people) {   // merged accounts count as the account they were merged into
  const by = new Map(people.map(p => [p.uid, p])), root = uid => { let u = uid; for (let i = 0; i < 6; i++) { const p = by.get(u); if (!p || !p.merged || p.merged === u) return u; u = p.merged; } return u; };
  return root;
}
async function buildStats(env, now) {
  const S = await states(env, ["cur", "set", "lock", "hours", "proc", "vs", "talk", "pairs", "media", "md", "tlast", "tlastBy", "camstill"]), today = et(now).day;
  const [ty, tm, td0] = today.split("-").map(Number), weekFrom = addDays(today, -new Date(Date.UTC(ty, tm - 1, td0)).getUTCDay()), monthFrom = today.slice(0, 8) + "01";   // this week = since Sunday, this month = since the 1st (New York)
  const all = (await env.DB.prepare("SELECT * FROM bb_people").all()).results, root = roots(all);
  const outSet = new Set(all.filter(p => p.out).map(p => root(p.uid)));
  const base = new Map((await env.DB.prepare("SELECT uid, adj FROM bb_msgbase").all()).results.map(r => [r.uid, r.adj]));
  const add = (m, uid, v) => { const r = root(uid); if (outSet.has(r)) return; m.set(r, (m.get(r) || 0) + v); };
  const time = new Map(), night = new Map(), msgs = new Map(), longest = new Map(), streak = new Map(), best = new Map();
  for (const p of all) {
    add(time, p.uid, p.tms); add(night, p.uid, p.tnight); add(msgs, p.uid, p.tmsgs + (base.get(p.uid) || 0));
    const r = root(p.uid); if (outSet.has(r)) continue;
    if (p.best > (longest.get(r) || [0])[0]) longest.set(r, [p.best, p.best_at]);
    if (p.best_streak > (best.get(r) || 0)) best.set(r, p.best_streak);
    const live = p.last_day === today || p.last_day === prevDay(today) ? p.streak : 0; if (live > (streak.get(r) || 0)) streak.set(r, live);
  }
  const open = (await env.DB.prepare("SELECT uid, start, last FROM bb_sess").all()).results;
  const inNow = (S.set || "").split(",").filter(Boolean);
  for (const s of open) { const r = root(s.uid); if (!outSet.has(r) && s.last - s.start > (longest.get(r) || [0])[0]) longest.set(r, [s.last - s.start, s.start]); }
  const wk = (await env.DB.prepare("SELECT uid, SUM(ms) ms, SUM(msgs) msgs FROM bb_day WHERE day >= ? GROUP BY uid").bind(weekFrom).all()).results;
  const week = new Map(), weekMsgs = new Map(); for (const r of wk) { add(week, r.uid, r.ms); add(weekMsgs, r.uid, r.msgs); }
  const mo = (await env.DB.prepare("SELECT uid, SUM(ms) ms, SUM(msgs) msgs FROM bb_day WHERE day >= ? GROUP BY uid").bind(monthFrom).all()).results;
  const month = new Map(), monthMsgs = new Map(); for (const r of mo) { add(month, r.uid, r.ms); add(monthMsgs, r.uid, r.msgs); }
  const td = (await env.DB.prepare("SELECT uid, ms, msgs FROM bb_day WHERE day = ?").bind(today).all()).results;
  const todayMs = new Map(), todayMsgs = new Map(); for (const r of td) { add(todayMs, r.uid, r.ms); add(todayMsgs, r.uid, r.msgs); }
  const top = m => [...m].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  // talking (the Yapper leaderboards): all time, and each day since the earlier of Sunday and the 1st
  let TK = {}; try { TK = JSON.parse(S.talk || "{}") || {}; } catch { TK = {}; }
  const talkAll = new Map(), talkToday = new Map(), talkWeek = new Map(), talkMonth = new Map();
  for (const [u, ms] of Object.entries(TK.all || {})) add(talkAll, u, ms);
  const speech = new Map(), spk = (u, v) => { const r = root(u); if (!outSet.has(r) && (!speech.has(r) || v[0] > speech.get(r)[0])) speech.set(r, v); };   // longest speech: each person's best
  for (const [u, v] of Object.entries(TK.best || {})) spk(u, v);   // (the first ones were kept here)
  for (const r of (await env.DB.prepare("SELECT uid, ms, at FROM bb_speech").all()).results) spk(r.uid, [r.ms, r.at]);
  for (const r of (await env.DB.prepare("SELECT day, data FROM bb_talkday WHERE day >= ?").bind(weekFrom < monthFrom ? weekFrom : monthFrom).all()).results) {
    let d = {}; try { d = JSON.parse(r.data) || {}; } catch { d = {}; }
    for (const [u, ms] of Object.entries(d)) { if (r.day === today) add(talkToday, u, ms); if (r.day >= weekFrom) add(talkWeek, u, ms); if (r.day >= monthFrom) add(talkMonth, u, ms); }
  }
  const gdays = (await env.DB.prepare("SELECT day, peak, peak_at, peak_list, pms, msgs, covered FROM bb_gday ORDER BY day").all()).results;
  const hoursToday = (await env.DB.prepare("SELECT h, ms FROM bb_hour WHERE day = ?").bind(today).all()).results;
  const covToday = new Map((await env.DB.prepare("SELECT h, ms FROM bb_hcov WHERE day = ?").bind(today).all()).results.map(r => [r.h, r.ms]));
  const calls = (await env.DB.prepare("SELECT * FROM bb_calls ORDER BY start").all()).results;
  const cur = calls.find(c => c.msg === S.cur) || null;
  const ok = r => r && !outSet.has(root(r.uid));   // (records skip anyone who opted out)
  const rLong = (await env.DB.prepare("SELECT uid, start, end, ms FROM bb_sessions ORDER BY ms DESC LIMIT 8").all()).results.find(ok);
  let recLong = rLong && { uid: root(rLong.uid), ms: rLong.ms, start: rLong.start, end: rLong.end };
  for (const s of open) if (s.last - s.start > (recLong ? recLong.ms : 0) && !outSet.has(root(s.uid))) recLong = { uid: root(s.uid), ms: s.last - s.start, start: s.start, end: null };
  const rMsgDay = (await env.DB.prepare("SELECT uid, day, msgs FROM bb_day ORDER BY msgs DESC LIMIT 8").all()).results.find(ok);
  const rTimeDay = (await env.DB.prepare("SELECT uid, day, ms FROM bb_day ORDER BY ms DESC LIMIT 8").all()).results.find(ok);
  const bestStreak = top(best)[0];
  const peakCall = calls.reduce((a, c) => (!a || c.peak > a.peak ? c : a), null);
  const feed = (await env.DB.prepare("SELECT id, at, kind, uid, data FROM bb_feed WHERE hidden = 0 ORDER BY at DESC, id DESC LIMIT 60").all()).results;
  const ms = cur ? (await env.DB.prepare("SELECT id, at, e, name, note, exact FROM bb_ms WHERE call = ? ORDER BY at").bind(cur.msg).all()).results : [];
  for (const m of ms) if (m.at <= now && m.at >= now - 30 * 864e5) feed.push({ id: "m" + m.id, at: m.at, kind: "ms", uid: null, data: JSON.stringify({ e: m.e, name: m.name }) });   // milestones show up in the feed too
  feed.sort((a, b) => b.at - a.at);
  const keys = await env.DB.prepare("SELECT MAX(last) t, SUM(CASE WHEN last > ? THEN 1 ELSE 0 END) n FROM bb_keys WHERE blocked = 0").bind(now - 3 * 60e3).first();
  const people = {}, daysIn = new Map(), firstOf = new Map(), plug = new Set();
  for (const p of all) { const r = root(p.uid); if (outSet.has(r)) continue; daysIn.set(r, (daysIn.get(r) || 0) + (p.days || 0)); const f = p.first_call || p.first; if (f && (!firstOf.get(r) || f < firstOf.get(r))) firstOf.set(r, f); if (p.plugin && p.plugin > now - 7 * 864e5) plug.add(r); }   // active: used BetterBAC in the past 7 days
  for (const p of all) {
    if (p.merged || outSet.has(root(p.uid))) continue;
    const r = p.uid;   // totals for badges: t time, nt night, ms messages, bs longest session, st best streak, cs streak now, d days in the call
    people[r] = { n: p.gname || p.name || null, u: p.name || null, a: avatarUrl(p.uid, p.avatar), p: plug.has(r) ? 1 : 0, m: p.member ? 1 : 0, f: firstOf.get(r) || null, d: daysIn.get(r) || 0,
      t: time.get(r) || 0, nt: night.get(r) || 0, ms: msgs.get(r) || 0, bs: (longest.get(r) || [0])[0], st: best.get(r) || 0, cs: streak.get(r) || 0 };
  }
  let hours = []; try { hours = JSON.parse(S.hours || "[]"); } catch { hours = []; }
  // best duos: the pairs with the most time in the call together, both unmuted and undeafened
  let PR = {}; try { PR = JSON.parse(S.pairs || "{}") || {}; } catch { PR = {}; }
  let MDS = {}; try { MDS = JSON.parse(S.media || "{}") || {}; } catch { MDS = {}; }
  const strmM = new Map(), camM = new Map(); for (const [u, ms] of Object.entries(MDS.s || {})) add(strmM, u, ms); for (const [u, ms] of Object.entries(MDS.c || {})) add(camM, u, ms);   // screen sharing, cameras
  const duoM = new Map(); for (const [kk, ms] of Object.entries(PR)) { const [a, c] = kk.split("|").map(root); if (a === c || outSet.has(a) || outSet.has(c)) continue; const d = a < c ? a + "|" + c : c + "|" + a; duoM.set(d, (duoM.get(d) || 0) + ms); }
  // first message of the day (today, this week, this month, all time) and message streaks (live ones: a message today or yesterday)
  const firstAll = new Map(), firstWeek = new Map(), firstMonth = new Map(); let firstToday = null;
  for (const r of (await env.DB.prepare("SELECT uid, COUNT(*) n FROM bb_first WHERE uid != '' GROUP BY uid").all()).results) { const u = root(r.uid); if (!outSet.has(u)) add(firstAll, u, r.n); }
  for (const r of (await env.DB.prepare("SELECT day, uid, at FROM bb_first WHERE day >= ? AND uid != ''").bind(weekFrom < monthFrom ? weekFrom : monthFrom).all()).results) {
    const u = root(r.uid); if (outSet.has(u)) continue;
    if (r.day >= weekFrom) add(firstWeek, u, 1); if (r.day >= monthFrom) add(firstMonth, u, 1); if (r.day === today) firstToday = [u, r.at];
  }
  const mstreak = new Map(), mbest = new Map();
  for (const r of (await env.DB.prepare("SELECT uid, cur, best, last FROM bb_mstreak").all()).results) {
    const u = root(r.uid); if (outSet.has(u)) continue;
    const live = r.last === today || r.last === prevDay(today) ? r.cur : 0; if (live > (mstreak.get(u) || 0)) mstreak.set(u, live); if (r.best > (mbest.get(u) || 0)) mbest.set(u, r.best);
  }
  let TBy = {}; try { TBy = JSON.parse(S.tlastBy || "{}") || {}; } catch { TBy = {}; }
  const tlastBy = {}; for (const [u, t] of Object.entries(TBy)) { const r = root(u); if (now - t <= 15 * 60e3 && !outSet.has(r) && t > (tlastBy[r] || 0)) tlastBy[r] = t; }
  const mx = await env.DB.prepare("SELECT MAX(id) AS m FROM bb_msg").first();   // the newest message counted (BetterBAC adds the ones it saw after it, so the numbers move right away)
  return {
    at: now, day: today, proc: +(S.proc || 0) || null, tlast: +(S.tlast || 0) || null, tlastBy, quiet: QUIET, msgMax: (mx && mx.m) || null,   // tlastBy: when each person last talked (a duo counts up to 5 minutes after the quieter one did); tlast: anyone (for BetterBAC 0.8.4 to 0.8.6)   // day: today's New York date   // proc: when call time was last counted (the tab keeps counting from there)
    call: cur && { msg: cur.msg, start: cur.start, end: cur.end, endSrc: cur.end_src, peak: cur.peak, peakAt: cur.peak_at, peakList: JSON.parse(cur.peak_list || "[]").map(root).filter(u => !outSet.has(u)) },
    calls: calls.map(c => ({ msg: c.msg, start: c.start, end: c.end, peak: c.peak })),
    last: keys && keys.t || null, watching: keys && keys.n || 0,
    people,
    duos: [...duoM].sort((x, y) => y[1] - x[1]).slice(0, 50).map(([d, ms]) => [...d.split("|"), ms]),   // [one, the other, time together]
    md: (() => { try { const m = JSON.parse(S.md || "{}") || {}, cs = JSON.parse(S.camstill || "{}") || {}; for (const [u, t] of Object.entries(cs)) if (t > now && (m[u] & 2)) m[u] |= 4; return m; } catch { return {}; } })(),   // who's screen sharing (1) or has a camera on (2) now; 4: the same picture, as any BetterBAC that has it on screen saw in the last 3 minutes (the last report alone may come from one that can't see it)
    lb: { stream: top(strmM), cam: top(camM), speech: [...speech].sort((a, b) => b[1][0] - a[1][0]).map(([u, v]) => [u, v[0], v[1]]), days: top(daysIn), time: top(time), week: top(week), night: top(night), long: [...longest].filter(([, v]) => v[0] > 0).sort((a, b) => b[1][0] - a[1][0]).map(([u, v]) => [u, v[0], v[1]]), msgs: top(msgs), weekMsgs: top(weekMsgs), month: top(month), monthMsgs: top(monthMsgs), streak: top(streak), mstreak: top(mstreak), mbest: top(mbest), first: { day: firstToday ? [firstToday] : [], week: top(firstWeek), month: top(firstMonth), all: top(firstAll) }, bestStreak: top(best) },
    talk: { all: top(talkAll), week: top(talkWeek), month: top(talkMonth), day: top(talkToday), at: (TK.lead && TK.lead.at) || 0 },   // time actually talking (Discord's speaking light)
    today: { time: top(todayMs), msgs: top(todayMsgs), hours: hoursToday.map(h => [h.h, h.ms, covToday.has(h.h) ? covToday.get(h.h) : null]) },   // [hour, everyone's time, how long BetterBAC watched (null: from before that was counted)]
    tot: Object.fromEntries([["day", todayMs, todayMsgs], ["week", week, weekMsgs], ["month", month, monthMsgs], ["all", time, msgs]].map(([k, t, m]) => [k, [[...t.values()].reduce((a, v) => a + v, 0), [...m.values()].reduce((a, v) => a + v, 0), [...t.values()].filter(v => v > 0).length]])),   // everyone together: [call time, messages, people in the call]
    inNow: inNow.map(u => [root(u), (open.find(s => s.uid === u) || {}).start || null]).filter(([u]) => !outSet.has(u)),
    heat: gdays.map(g => [g.day, g.pms, g.peak, g.msgs, g.covered]),
    dayPeaks: gdays.filter(g => g.peak > 0).slice(-60).map(g => [g.day, g.peak, g.peak_at, JSON.parse(g.peak_list || "[]").map(root).filter(u => !outSet.has(u))]),
    rec: {
      long: recLong,
      peak: peakCall && peakCall.peak ? { n: peakCall.peak, at: peakCall.peak_at, list: JSON.parse(peakCall.peak_list || "[]").map(root).filter(u => !outSet.has(u)), msg: peakCall.msg } : null,
      msgDay: rMsgDay && rMsgDay.msgs ? { uid: root(rMsgDay.uid), day: rMsgDay.day, n: rMsgDay.msgs } : null,
      timeDay: rTimeDay && rTimeDay.ms ? { uid: root(rTimeDay.uid), day: rTimeDay.day, ms: rTimeDay.ms } : null,
      streak: bestStreak ? { uid: bestStreak[0], n: bestStreak[1] } : null,
    },
    hours,
    vs: (() => { try { const v = JSON.parse(S.vs || "{}"), o = {}; for (const u of inNow) if (v[u]) o[root(u)] = v[u]; return o; } catch { return {}; } })(),   // who's muted (1) or deafened (2) in the call now
    feed: feed.filter(f => !f.uid || !outSet.has(root(f.uid))).slice(0, 60).map(f => { const d = f.data ? JSON.parse(f.data) : null; if (d && Array.isArray(d.list)) d.list = d.list.map(root).filter(u => !outSet.has(u)); return [f.id, f.at, f.kind, f.uid ? root(f.uid) : null, d]; }),
    ms: ms.map(m => [m.id, m.at, m.e, m.name, m.note, m.exact]),
    lock: S.lock === "1",
  };
}
function avatarUrl(uid, hash) {
  if (hash) return `https://cdn.discordapp.com/avatars/${uid}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}?size=64`;
  try { return `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(uid) >> 22n) % 6n)}.png`; } catch { return null; }
}
async function stats(req, env, H) {
  const now = Date.now(), rows = (await env.DB.prepare("SELECT k, v FROM bb_state WHERE k IN ('stats', 'speechAt')").all()).results, c = rows.find(r => r.k === "stats"), sa = +((rows.find(r => r.k === "speechAt") || {}).v || 0);
  if (c) { try { const j = JSON.parse(c.v); if (now - j.at < STATS_EVERY) { if (sa > j.at) await freshSpeech(env, j); return H.json(req, env, j); } } catch { /* rebuild */ } }
  const j = await buildStats(env, now);
  await setState(env, "stats", JSON.stringify(j)).run();
  return H.json(req, env, j);
}

async function freshSpeech(env, j) {   // a longest speech that's newer than these stats: added in (each person's best, people on the leaderboards only)
  try {
    const ppl = j.people || {}, m = new Map(((j.lb || {}).speech || []).map(x => [x[0], x]));
    for (const r of (await env.DB.prepare("SELECT uid, ms, at FROM bb_speech").all()).results) if (ppl[r.uid] && (!m.has(r.uid) || r.ms > m.get(r.uid)[1])) m.set(r.uid, [r.uid, r.ms, r.at]);
    j.lb.speech = [...m.values()].sort((a, b) => b[1] - a[1]);
  } catch { /* (as it was) */ }
  return j;
}

/* ---------- GET /bb/person?uid=…: one person's every day, forever (with accounts merged into theirs) ---------- */
async function person(req, env, H, url) {
  const uid = String(url.searchParams.get("uid") || "");
  if (!SNOW.test(uid)) return H.fail(req, env, 400, "Bad id.");
  const all = (await env.DB.prepare("SELECT uid, merged, out FROM bb_people").all()).results, root = roots(all), r = root(uid);
  const group = all.filter(p => root(p.uid) === r).map(p => p.uid);
  if (!group.length || all.some(p => group.includes(p.uid) && p.out)) return H.json(req, env, { uid: r, out: true, days: [] });
  const q = inList(group.length);
  const days = (await env.DB.prepare(`SELECT day, SUM(ms) ms, SUM(night) night, SUM(msgs) msgs FROM bb_day WHERE uid IN (${q}) GROUP BY day ORDER BY day`).bind(...group).all()).results;
  const sessions = (await env.DB.prepare(`SELECT start, end, ms FROM bb_sessions WHERE uid IN (${q}) ORDER BY ms DESC LIMIT 10`).bind(...group).all()).results;
  const open = (await env.DB.prepare(`SELECT start, last FROM bb_sess WHERE uid IN (${q})`).bind(...group).all()).results;
  const pr = (await env.DB.prepare(`SELECT * FROM bb_people WHERE uid IN (${q})`).bind(...group).all()).results;
  const base = (await env.DB.prepare(`SELECT SUM(adj) a FROM bb_msgbase WHERE uid IN (${q})`).bind(...group).first()) || {};
  const sum = k => pr.reduce((a, p) => a + (p[k] || 0), 0), main = pr.find(p => p.uid === r) || pr[0];
  const SP = await states(env, ["pairs", "talk"]), outSet = new Set(all.filter(p => p.out).map(p => root(p.uid))), bud = new Map();
  let PR = {}, TK = {}; try { PR = JSON.parse(SP.pairs || "{}") || {}; } catch { PR = {}; } try { TK = JSON.parse(SP.talk || "{}") || {}; } catch { TK = {}; }
  for (const [kk, ms] of Object.entries(PR)) { const [a, c] = kk.split("|"), ra = root(a), rc = root(c), other = ra === r && rc !== r ? rc : rc === r && ra !== r ? ra : null; if (other && !outSet.has(other)) bud.set(other, (bud.get(other) || 0) + ms); }
  return H.json(req, env, {
    uid: r, merged: group.filter(u => u !== r), n: main && (main.gname || main.name), a: main && avatarUrl(main.uid, main.avatar),
    tms: sum("tms"), tnight: sum("tnight"), msgs: sum("tmsgs") + (base.a || 0), best: Math.max(0, ...pr.map(p => p.best)), bestStreak: Math.max(0, ...pr.map(p => p.best_streak)),
    streak: Math.max(0, ...pr.map(p => p.last_day === et(Date.now()).day || p.last_day === prevDay(et(Date.now()).day) ? p.streak : 0)),
    first: Math.min(...pr.map(p => p.first_call || p.first || Infinity)), plugin: pr.some(p => p.plugin && p.plugin > Date.now() - 7 * 864e5), bac: await bacOf(env, H, url, group),
    days: days.map(d => [d.day, d.ms, d.night, d.msgs]), sessions: sessions.map(s => [s.start, s.end, s.ms]), open: open.map(s => [s.start, s.last]),
    buddies: [...bud].sort((x, y) => y[1] - x[1]).slice(0, 8),   // [who, time together in the call, both unmuted and undeafened]
    talk: group.reduce((a, u) => a + ((TK.all || {})[u] || 0), 0),   // time talking, all time
  });
}

/* ---------- GET /bb/day?day=YYYY-MM-DD: one day for everyone (who was in, for how long, messages, the busiest hour, the most at once) ---------- */
async function dayInfo(req, env, H, url) {
  const day = String(url.searchParams.get("day") || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return H.fail(req, env, 400, "Bad day.");
  const all = (await env.DB.prepare("SELECT uid, merged, out FROM bb_people").all()).results, root = roots(all), outSet = new Set(all.filter(p => p.out).map(p => root(p.uid)));
  const rows = (await env.DB.prepare("SELECT uid, ms, night, msgs FROM bb_day WHERE day = ?").bind(day).all()).results;
  const per = new Map(); for (const r of rows) { const u = root(r.uid); if (outSet.has(u)) continue; const o = per.get(u) || [u, 0, 0]; o[1] += r.ms; o[2] += r.msgs; per.set(u, o); }
  const g = await env.DB.prepare("SELECT peak, peak_at, peak_list, pms, msgs, covered FROM bb_gday WHERE day = ?").bind(day).first();
  const hours = (await env.DB.prepare("SELECT h, ms FROM bb_hour WHERE day = ? ORDER BY h").bind(day).all()).results.map(h => [h.h, h.ms]);
  return H.json(req, env, { day, people: [...per.values()].sort((a, b) => b[1] - a[1]), peak: g ? { n: g.peak, at: g.peak_at, list: JSON.parse(g.peak_list || "[]").map(root).filter(u => !outSet.has(u)) } : null, pms: g ? g.pms : 0, msgs: g ? g.msgs : 0, covered: g ? g.covered : 0, hours });
}

/* ---------- GET /bb/range?from=YYYY-MM-DD&to=YYYY-MM-DD: any stretch of days (a week, a month, all time) for everyone ---------- */
const RANGE_KEEP = 3 * 60e3, rangeCache = new Map();   // the same stretch asked again within 3 minutes: the same answer (All time is a lot to add up)
function rangeOut(req, env, H, ck, j) { rangeCache.set(ck, { at: Date.now(), j }); if (rangeCache.size > 40) rangeCache.delete(rangeCache.keys().next().value); return H.json(req, env, j); }
/* ---------- GET /bb/busy: when the call is busiest: each day of the week and hour (New York time), everyone's time and how long BetterBAC watched ---------- */
let busyCache = null;   // (the same answer for 10 minutes: it changes slowly)
async function busyInfo(req, env, H) {
  const now = Date.now();
  if (busyCache && now - busyCache.at < 10 * 60e3) return H.json(req, env, busyCache.j);
  const [hr, hc, gd] = await Promise.all([env.DB.prepare("SELECT day, h, ms FROM bb_hour").all(), env.DB.prepare("SELECT day, h, ms FROM bb_hcov").all(), env.DB.prepare("SELECT day, covered FROM bb_gday WHERE covered > 0").all()]);
  const hour = new Map(hr.results.map(r => [r.day + "|" + r.h, r.ms])), cov = new Map(hc.results.map(r => [r.day + "|" + r.h, r.ms]));
  const full = new Set(gd.results.filter(g => g.covered >= 0.98 * 864e5).map(g => g.day));   // (days from before each hour's watching was counted: all of it, if BetterBAC watched all day)
  const days = [...new Set([...gd.results.map(g => g.day), ...hc.results.map(r => r.day)])].sort(), n = et(now), cells = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => [0, 0]));
  let used = 0;
  for (const d of days) {
    const wd = new Date(d + "T12:00:00Z").getUTCDay(); let any = false;
    for (let h = 0; h < 24; h++) {
      if (d > n.day || (d === n.day && h >= n.h)) continue;   // (the hour that's still going, and later)
      const c = cov.has(d + "|" + h) ? cov.get(d + "|" + h) : full.has(d) ? 36e5 : 0; if (c <= 0) continue;
      cells[wd][h][0] += hour.get(d + "|" + h) || 0; cells[wd][h][1] += c; any = true;
    }
    if (any) used++;
  }
  const j = { days: used, from: days[0] || null, cells };   // cells[day of the week, 0 = Sunday][hour] = [everyone's time, watched]
  busyCache = { at: now, j }; return H.json(req, env, j);
}

async function rangeInfo(req, env, H, url) {
  const from = String(url.searchParams.get("from") || ""), to = String(url.searchParams.get("to") || from);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return H.fail(req, env, 400, "Bad dates.");
  if ((Date.parse(to) - Date.parse(from)) / 864e5 > 3700) return H.fail(req, env, 400, "Ten years at most.");
  const ck = from + "|" + to, hit = rangeCache.get(ck); if (hit && Date.now() - hit.at < RANGE_KEEP) return H.json(req, env, hit.j);
  const ip = req.headers.get("CF-Connecting-IP") || "?", rk = "bbr:" + (await sha("r|" + ip)).slice(0, 20), rl = await H.rateGet(env, rk);
  if (rl && rl.n >= 40) return H.fail(req, env, 429, "Slow down a little.", { retryAfter: Math.max(1, Math.ceil((rl.until - Date.now()) / 1000)) });
  await H.rateHit(env, rk, 60e3);
  const all = (await env.DB.prepare("SELECT uid, merged, out FROM bb_people").all()).results, root = roots(all), outSet = new Set(all.filter(p => p.out).map(p => root(p.uid)));
  const rows = (await env.DB.prepare("SELECT uid, day, ms, msgs FROM bb_day WHERE day >= ? AND day <= ?").bind(from, to).all()).results;
  const per = new Map(), seenDay = new Set();
  for (const r of rows) { const u = root(r.uid); if (outSet.has(u)) continue; const o = per.get(u) || [u, 0, 0, 0]; o[1] += r.ms; o[2] += r.msgs; if (r.ms > 0 && !seenDay.has(u + r.day)) { seenDay.add(u + r.day); o[3]++; } per.set(u, o); }
  const g = (await env.DB.prepare("SELECT day, peak, peak_at, peak_list, pms, msgs, covered FROM bb_gday WHERE day >= ? AND day <= ? ORDER BY day").bind(from, to).all()).results;
  let pk = null; for (const d of g) if (d.peak > 0 && (!pk || d.peak > pk.peak)) pk = d;   // the most at once (the first time it happened)
  // each hour: everyone's time, and (for the average) their time and BetterBAC's watching in the hours it watched (counted since 0.4.6)
  const cov = new Map((await env.DB.prepare("SELECT c.h AS h, SUM(c.ms) AS cov, SUM(COALESCE(b.ms, 0)) AS ms FROM bb_hcov c LEFT JOIN bb_hour b ON b.day = c.day AND b.h = c.h WHERE c.day >= ? AND c.day <= ? GROUP BY c.h").bind(from, to).all()).results.map(r => [r.h, [r.ms, r.cov]]));
  const hours = (await env.DB.prepare("SELECT h, SUM(ms) ms FROM bb_hour WHERE day >= ? AND day <= ? GROUP BY h ORDER BY h").bind(from, to).all()).results.map(h => [h.h, h.ms, ...(cov.get(h.h) || [0, 0])]);
  return rangeOut(req, env, H, ck, { from, to, people: [...per.values()].sort((a, b) => b[1] - a[1]),
    peak: pk ? { n: pk.peak, at: pk.peak_at, day: pk.day, list: JSON.parse(pk.peak_list || "[]").map(root).filter(u => !outSet.has(u)) } : null,
    pms: g.reduce((a, d) => a + d.pms, 0), msgs: g.reduce((a, d) => a + d.msgs, 0), covered: g.reduce((a, d) => a + d.covered, 0), hours, days: g.map(d => [d.day, d.pms, d.peak, d.msgs, d.covered]) });
}

/* ---------- the BAC game account someone linked (name and picture), if it's public ---------- */
async function bacOf(env, H, url, group) {
  try {
    const q = inList(group.length);
    const k = await env.DB.prepare(`SELECT account FROM bb_keys WHERE uid IN (${q}) AND account IS NOT NULL AND blocked = 0 ORDER BY last DESC LIMIT 1`).bind(...group).first();
    if (!k) return null;
    const u = await env.DB.prepare("SELECT id, name, avatar, public, banned FROM users WHERE id = ?").bind(k.account).first();
    if (!u || !u.public || u.banned) return null;
    return { name: u.name, avatar: H.avUrl ? H.avUrl(url.origin, u.id, u.avatar || "") : "" };
  } catch (e) { return null; }
}

/* ---------- things a plugin install can do for its own Discord account ---------- */
async function keyOf(env, key) {
  if (!/^[0-9a-f]{64}$/.test(String(key || ""))) return null;
  const k = await env.DB.prepare("SELECT * FROM bb_keys WHERE hash = ?").bind(await sha(String(key))).first();
  return k && !k.blocked ? k : null;
}
async function sugStamp(env, H, k, me) {   // has anything changed with your suggestions (a reply from an admin), or (admins) is there a new one? BetterBAC only asks for the list when this moves
  try {
    const n = await env.DB.prepare("SELECT MAX(created) AS m FROM notices WHERE user_id IN (?, ?, ?)").bind(me, "discord:" + me, (k && k.account) || me).first();
    const out = { mine: (n && n.m) || 0 };
    if (await keyIsAdmin(env, H, k)) { const s = await env.DB.prepare("SELECT id FROM suggestions WHERE hidden = 0 ORDER BY id DESC LIMIT 1").first(); out.new = (s && s.id) || 0; }
    try {
      const pl = await env.DB.prepare("SELECT id, uid FROM bb_polls WHERE hidden = 0 ORDER BY id DESC LIMIT 1").first(); if (pl) out.poll = [pl.id, pl.uid];
      const nw = await env.DB.prepare("SELECT COUNT(*) AS n FROM bb_polls p WHERE p.hidden = 0 AND p.ends > ? AND p.uid != ? AND NOT EXISTS (SELECT 1 FROM bb_votes v WHERE v.poll = p.id AND v.uid = ?) AND NOT EXISTS (SELECT 1 FROM bb_answers a WHERE a.poll = p.id AND a.uid = ?)").bind(Date.now(), me, me, me).first();
      out.polls = (nw && nw.n) || 0;   // (open polls you haven't answered: the little number on Polls)
      const wr = await env.DB.prepare("SELECT v FROM bb_state WHERE k = 'wheels'").first();   // (the newest spin of any wheel: a card for whoever wasn't watching)
      if (wr) { const WS = JSON.parse(wr.v || "{}"), w = (WS.list || []).filter(x => x.spin).sort((a, c) => c.spin.id - a.spin.id)[0]; if (w) { const nm = w.spin.names[w.spin.target]; out.wheel = [w.spin.id, w.spin.by, Array.isArray(nm) ? nm[0] : nm, w.spin.at + w.spin.dur, w.name, w.id]; } }
    } catch { /* (no polls tables yet) */ }
    if (out.new !== undefined) { const hi = await healthInfo(env, Date.now()); out.alarm = [...hi.health.filter(x => x[2] >= 2).map(x => `${x[0]} isn't working on ${x[2]} installs (${x[1]})`), ...hi.errs.filter(x => x[2] >= 20).map(x => `${x[0]} ×${x[2]} today (${x[1]})`)]; }   // (admins: an alarm when Discord seems to have changed)   // the newest poll (BetterBAC shows a card for a new one)
    return out;
  } catch { return null; }   // (the games' tables aren't there yet: nothing to say)
}
async function healthInfo(env, now) {   // [[part, versions, installs]] from the last day, and [[error, version, count]] today
  const rows = (await env.DB.prepare("SELECT k, v FROM bb_state WHERE k IN ('health', 'errs')").all()).results, get = k => { try { return JSON.parse((rows.find(r => r.k === k) || {}).v || "{}") || {}; } catch { return {}; } };
  const Hh = get("health"), E = get("errs"), parts = new Map();
  for (const x of Object.values(Hh)) if (x && now - x[1] < 864e5) for (const p of x[2] || []) { const c = parts.get(p) || { n: 0, v: new Set() }; c.n++; c.v.add(x[0]); parts.set(p, c); }
  const health = [...parts].map(([p, c]) => [p, [...c.v].sort().join(", "), c.n]).sort((a, b) => b[2] - a[2]);
  const errs = []; if (E.day === et(now).day) for (const [v, m] of Object.entries(E.v || {})) for (const [kk, n] of Object.entries(m)) errs.push([kk, v, n]);
  return { health, errs: errs.sort((a, b) => b[2] - a[2]) };
}
async function keyIsAdmin(env, H, k) {   // a linked install of an admin (ADMIN_IDS), or of a BB_ADMINS Discord account whose BAC account is that same Discord
  if (!k || !k.account) return false;
  if (H.isAdmin(k.account)) return true;
  if (!BB_ADMINS.includes(k.uid)) return false;
  const u = await env.DB.prepare("SELECT discord_id FROM users WHERE id = ?").bind(k.account).first();
  return !!(u && u.discord_id === k.uid);
}
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
async function link(req, env, H, url, m) {
  let b = {}; if (m === "POST") { try { b = await req.json(); } catch { b = {}; } }
  const now = Date.now(), path = url.pathname;
  if (path === "/bb/link/start" && m === "POST") {   // the plugin asks for a code, then opens link.html#CODE on the BAC site
    const k = await keyOf(env, b.key); if (!k) return H.fail(req, env, 403, "Unknown BetterBAC install.");
    const code = [...crypto.getRandomValues(new Uint8Array(10))].map(x => CODE_ABC[x % CODE_ABC.length]).join("");
    await env.DB.batch([env.DB.prepare("DELETE FROM bb_links WHERE exp < ? OR hash = ?").bind(now, k.hash), env.DB.prepare("INSERT INTO bb_links (code, hash, exp) VALUES (?, ?, ?)").bind(code, k.hash, now + 15 * 60e3)]);
    return H.json(req, env, { code });
  }
  if (path === "/bb/link/info" && m === "GET") {   // for link.html: which Discord account this code is for
    const row = await env.DB.prepare("SELECT hash FROM bb_links WHERE code = ? AND exp > ?").bind(String(url.searchParams.get("code") || "").toUpperCase(), now).first();
    if (!row) return H.fail(req, env, 404, "That link ran out. Click Link BAC account in BetterBAC again.");
    const k = await env.DB.prepare("SELECT uid FROM bb_keys WHERE hash = ?").bind(row.hash).first(), p = k && await env.DB.prepare("SELECT name, gname FROM bb_people WHERE uid = ?").bind(k.uid).first();
    return H.json(req, env, { uid: k && k.uid, name: p && (p.gname || p.name), user: p && p.name });
  }
  if (path === "/bb/link/confirm" && m === "POST") {   // the BAC site, logged in, says yes
    const user = await H.authUser(req, env).catch(() => null); if (!user) return H.fail(req, env, 401, "Log in to BAC first.");
    const row = await env.DB.prepare("SELECT hash FROM bb_links WHERE code = ? AND exp > ?").bind(String(b.code || "").toUpperCase(), now).first();
    if (!row) return H.fail(req, env, 404, "That link ran out. Click Link BAC account in BetterBAC again.");
    const k = await env.DB.prepare("SELECT uid FROM bb_keys WHERE hash = ?").bind(row.hash).first();
    if (user.discord_id && k && user.discord_id !== k.uid) return H.fail(req, env, 400, "This BAC account is linked to a different Discord account than the one BetterBAC is on.");
    const r = await env.DB.batch([env.DB.prepare("UPDATE bb_keys SET account = ? WHERE hash = ?").bind(user.id, row.hash), env.DB.prepare("DELETE FROM bb_links WHERE code = ?").bind(String(b.code).toUpperCase()),
      env.DB.prepare("INSERT OR IGNORE INTO stamps (user_id, id, at) VALUES (?, 'bac_betterbac', ?)").bind(user.id, now)]).catch(() => null);   // the BetterBAC stamp
    if (!r) return H.fail(req, env, 500, "Couldn't link right now. Try again in a minute.");
    return H.json(req, env, { ok: true, uid: k && k.uid, stamp: !!(r[2] && r[2].meta && r[2].meta.changes) });
  }
  if (path === "/bb/link/remove" && m === "POST") {
    const k = await keyOf(env, b.key); if (!k) return H.fail(req, env, 403, "Unknown BetterBAC install.");
    await env.DB.prepare("UPDATE bb_keys SET account = NULL WHERE hash = ?").bind(k.hash).run();
    return H.json(req, env, { ok: true });
  }
  return null;
}
async function mine(req, env, H, url, m) {
  let b = {}; if (m === "POST") { try { b = await req.json(); } catch { b = {}; } }
  const k = await keyOf(env, m === "POST" ? b.key : url.searchParams.get("key"));
  if (!k) return H.fail(req, env, 403, "Unknown BetterBAC install.");
  const path = url.pathname;
  if (path.startsWith("/bb/wheel")) {   // wheels of names: the GC's shared wheel, and anyone's own (locked ones only their owner changes or spins); everyone sees every wheel and every spin
    const p = await env.DB.prepare("SELECT member FROM bb_people WHERE uid = ?").bind(k.uid).first(), admin = await keyIsAdmin(env, H, k), now = Date.now();
    if (!(p && p.member) && !admin) return H.fail(req, env, 403, "The wheels are for people in the BAC GC.");
    const rows = (await env.DB.prepare("SELECT k, v FROM bb_state WHERE k IN ('wheels', 'wheel')").all()).results, js = key => { try { return JSON.parse((rows.find(r => r.k === key) || {}).v || "null"); } catch { return null; } };
    const wgt = x => Math.min(100, Math.max(0.1, Math.round((+x || 1) * 10) / 10)), lab = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, 40);
    let WS = js("wheels"); if (!WS || !Array.isArray(WS.list)) { const old = js("wheel") || {}; WS = { n: 1, s: (old.spin && old.spin.id) || 0, v: old.v || 0, list: [{ id: 1, owner: null, name: "The GC's wheel", locked: false, names: (old.names || []).map(x => [lab(x), 1]), spin: old.spin ? Object.assign(old.spin, { names: (old.spin.names || []).map(x => (Array.isArray(x) ? x : [x, 1])), pos: 0.5 }) : null }] }; }   // (the one shared wheel from before becomes the GC's wheel)
    for (const w of WS.list) w.names = (w.names || []).map(x => (Array.isArray(x) ? [lab(x[0]), wgt(x[1])] : [lab(x), 1])).filter(x => x[0]);
    const out = () => ({ wheels: WS.list, v: WS.v || 0, now }), save = async () => { WS.v = (WS.v || 0) + 1; await setState(env, "wheels", JSON.stringify(WS)).run(); return H.json(req, env, Object.assign({ ok: true }, out())); };
    if (path === "/bb/wheel" && m === "GET") return H.json(req, env, out());
    if (path === "/bb/wheel/new" && m === "POST") {
      if (!admin && WS.list.filter(x => x.owner === k.uid).length >= 5) return H.fail(req, env, 429, "You have 5 wheels already. Delete one first.");
      if (WS.list.length >= 40) return H.fail(req, env, 429, "There are 40 wheels already. Some need deleting first.");
      const pp = await env.DB.prepare("SELECT name, gname FROM bb_people WHERE uid = ?").bind(k.uid).first();
      WS.n = (WS.n || 1) + 1; WS.list.push({ id: WS.n, owner: k.uid, name: lab(b.name) || `${(pp && (pp.gname || pp.name)) || "My"}'s wheel`, locked: b.locked !== false, names: [], spin: null });
      return save();
    }
    const w = WS.list.find(x => x.id === (parseInt(b.id, 10) || 1)); if (!w) return H.fail(req, env, 404, "That wheel is gone.");
    const owner = w.owner === k.uid || admin, can = !w.locked || owner, spinning = w.spin && now < w.spin.at + w.spin.dur;
    if (path === "/bb/wheel/names" && m === "POST") {
      if (!can) return H.fail(req, env, 403, "Only whoever made this wheel can change it.");
      if (spinning) return H.fail(req, env, 409, "Wait for the wheel to stop.");
      if (Array.isArray(b.set)) w.names = b.set.map(x => (Array.isArray(x) ? [lab(x[0]), wgt(x[1])] : [lab(x), 1])).filter(x => x[0]).slice(0, 60);
      if (b.add != null) for (const x of (Array.isArray(b.add) ? b.add : [b.add])) { const it = Array.isArray(x) ? [lab(x[0]), wgt(x[1])] : [lab(x), wgt(b.weight)]; if (it[0] && w.names.length < 60) w.names.push(it); }
      if (b.remove != null) { const i = parseInt(b.remove, 10); if (i >= 0 && i < w.names.length) w.names.splice(i, 1); }
      if (b.weight != null && b.index != null) { const i = parseInt(b.index, 10); if (i >= 0 && i < w.names.length) w.names[i][1] = wgt(b.weight); }
      w.spin = null; return save();
    }
    if (path === "/bb/wheel/spin" && m === "POST") {
      if (!can) return H.fail(req, env, 403, "Only whoever made this wheel can spin it.");
      if (spinning) return H.fail(req, env, 409, "It's already spinning.");
      if (w.names.length < 2) return H.fail(req, env, 422, "Add at least 2 names first.");
      const r = new Uint32Array(4); crypto.getRandomValues(r);
      const tot = w.names.reduce((a, x) => a + x[1], 0); let x = r[0] / 4294967296 * tot, i = 0; for (; i < w.names.length - 1; i++) { if (x < w.names[i][1]) break; x -= w.names[i][1]; }   // (a name with twice the weight is twice as likely, and gets twice the slice)
      WS.s = (WS.s || 0) + 1; w.spin = { id: WS.s, at: now + 3000, dur: 7000 + r[1] % 3000, target: i, pos: 0.15 + 0.7 * (r[3] / 4294967296), turns: 5 + r[2] % 4, by: k.uid, names: w.names.map(y => y.slice()) };   // (starts in 3 seconds, so everyone watching starts it together)
      return save();
    }
    if (path === "/bb/wheel/edit" && m === "POST") {   // rename it, or lock it (only whoever made it, or an admin)
      if (!owner || !w.owner) return H.fail(req, env, 403, "Only whoever made this wheel can change that.");
      if (b.name != null && lab(b.name)) w.name = lab(b.name);
      if (typeof b.locked === "boolean") w.locked = b.locked;
      return save();
    }
    if (path === "/bb/wheel/delete" && m === "POST") {
      if (!w.owner) return H.fail(req, env, 403, "The GC's wheel stays.");
      if (!owner) return H.fail(req, env, 403, "Only whoever made this wheel can delete it.");
      WS.list = WS.list.filter(x => x !== w); return save();
    }
    return H.fail(req, env, 404, "Not found.");
  }
  if (path.startsWith("/bb/polls")) {   // polls: people in the GC ask, everyone in the GC votes (one vote each, changeable while it's open)
    const p = await env.DB.prepare("SELECT member FROM bb_people WHERE uid = ?").bind(k.uid).first(), admin = await keyIsAdmin(env, H, k), now = Date.now();
    if (!(p && p.member) && !admin) return H.fail(req, env, 403, "Polls are for people in the BAC GC.");
    if (path === "/bb/polls" && m === "GET") {
      const polls = (await env.DB.prepare("SELECT id, uid, q, opts, created, ends FROM bb_polls WHERE hidden = 0 ORDER BY id DESC LIMIT 12").all()).results;
      const ids = polls.map(x => x.id), voters = {}, answers = {};
      if (ids.length) {
        const qs = ids.map(() => "?").join(",");
        for (const r of (await env.DB.prepare(`SELECT poll, opt, uid FROM bb_votes WHERE poll IN (${qs}) ORDER BY at`).bind(...ids).all()).results) { const v = voters[r.poll] = voters[r.poll] || {}; (v[r.opt] = v[r.opt] || []).push(r.uid); }
        for (const r of (await env.DB.prepare(`SELECT poll, uid, text FROM bb_answers WHERE poll IN (${qs}) ORDER BY at`).bind(...ids).all()).results) (answers[r.poll] = answers[r.poll] || []).push([r.uid, r.text]);
      }
      return H.json(req, env, { now, admin, list: polls.map(x => {
        let o = []; try { o = JSON.parse(x.opts); } catch { o = []; }
        const text = !Array.isArray(o), v = voters[x.id] || {}, opts = text ? [] : o, who = opts.map((_, i) => v[i] || []), mine = text ? null : (i => (i >= 0 ? i : null))(who.findIndex(l => l.includes(k.uid)));
        return { id: x.id, uid: x.uid, q: x.q, kind: text ? "text" : "choice", opts, created: x.created, ends: x.ends, counts: who.map(l => l.length), voters: who, mine, answers: text ? answers[x.id] || [] : undefined, myAnswer: text ? ((answers[x.id] || []).find(a => a[0] === k.uid) || [])[1] || null : undefined };
      }) });
    }
    if (path === "/bb/polls/new" && m === "POST") {
      const q = String(b.q || "").replace(/\s+/g, " ").trim(), text = b.kind === "text", opts = text ? [] : (Array.isArray(b.opts) ? b.opts : []).map(o => String(o || "").replace(/\s+/g, " ").trim()).filter(Boolean);
      const mins = Math.min(7 * 1440, Math.max(5, Math.floor(+b.minutes || (+b.hours || 24) * 60)));   // (5 minutes to 7 days)
      if (q.length < 3 || q.length > 140) return H.fail(req, env, 422, "The question needs 3 to 140 characters.");
      if (!text && (opts.length < 2 || opts.length > 6 || opts.some(o => o.length > 60) || new Set(opts.map(o => o.toLowerCase())).size !== opts.length)) return H.fail(req, env, 422, "Give 2 to 6 different choices, 60 characters or less each.");
      const rk = "bbpoll:" + k.uid, rl = await H.rateGet(env, rk); if (rl && rl.n >= 3 && !admin) return H.fail(req, env, 429, "That's 3 polls today already. Try again tomorrow.");
      await H.rateHit(env, rk, 864e5);
      const r = await env.DB.prepare("INSERT INTO bb_polls (uid, q, opts, created, ends) VALUES (?, ?, ?, ?, ?)").bind(k.uid, q, JSON.stringify(text ? { kind: "text" } : opts), now, now + mins * 60e3).run();
      return H.json(req, env, { ok: true, id: r.meta && r.meta.last_row_id });
    }
    if (path === "/bb/polls/vote" && m === "POST") {
      const id = parseInt(b.id, 10) || 0, opt = parseInt(b.opt, 10), pl = await env.DB.prepare("SELECT opts, ends, hidden FROM bb_polls WHERE id = ?").bind(id).first();
      if (!pl || pl.hidden) return H.fail(req, env, 404, "That poll is gone.");
      if (now >= pl.ends) return H.fail(req, env, 409, "That poll has ended.");
      let o = []; try { o = JSON.parse(pl.opts); } catch { o = []; } if (!(opt >= 0 && opt < o.length)) return H.fail(req, env, 400, "Pick one of the choices.");
      await env.DB.prepare("INSERT INTO bb_votes (poll, uid, opt, at) VALUES (?, ?, ?, ?) ON CONFLICT(poll, uid) DO UPDATE SET opt = excluded.opt, at = excluded.at").bind(id, k.uid, opt, now).run();
      return H.json(req, env, { ok: true });
    }
    if (path === "/bb/polls/answer" && m === "POST") {   // a written answer (changeable while it's open)
      const id = parseInt(b.id, 10) || 0, txt = String(b.text || "").replace(/\s+/g, " ").trim(), pl = await env.DB.prepare("SELECT opts, ends, hidden FROM bb_polls WHERE id = ?").bind(id).first();
      if (!pl || pl.hidden) return H.fail(req, env, 404, "That poll is gone.");
      if (now >= pl.ends) return H.fail(req, env, 409, "That poll has ended.");
      if (!txt || txt.length > 200) return H.fail(req, env, 422, "Write an answer, 200 characters or less.");
      await env.DB.prepare("INSERT INTO bb_answers (poll, uid, text, at) VALUES (?, ?, ?, ?) ON CONFLICT(poll, uid) DO UPDATE SET text = excluded.text, at = excluded.at").bind(id, k.uid, txt, now).run();
      return H.json(req, env, { ok: true });
    }
    if (path === "/bb/polls/remove" && m === "POST") {   // the one who asked it, or an admin
      const id = parseInt(b.id, 10) || 0, pl = await env.DB.prepare("SELECT uid FROM bb_polls WHERE id = ?").bind(id).first();
      if (!pl || (pl.uid !== k.uid && !admin)) return H.fail(req, env, 403, "Only whoever asked it (or an admin) can remove it.");
      await env.DB.prepare("UPDATE bb_polls SET hidden = 1 WHERE id = ?").bind(id).run();
      return H.json(req, env, { ok: true });
    }
    return H.fail(req, env, 404, "Not found.");
  }
  if (path === "/bb/optout" && m === "POST") {   // count me / don't count me
    const out = b.out ? 1 : 0;
    await env.DB.batch([env.DB.prepare("INSERT INTO bb_people (uid, first, out) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET out = excluded.out").bind(k.uid, Date.now(), out),
      ...(out ? [env.DB.prepare("DELETE FROM bb_sess WHERE uid = ?").bind(k.uid)] : []), env.DB.prepare("DELETE FROM bb_state WHERE k = 'stats'")]);
    return H.json(req, env, { ok: true, out: !!out });
  }
  if (path === "/bb/addme" && m === "POST") {   // someone not in the GC asks to be added (it goes to the GC's plugin users, not to Discord)
    const name = clean(b.name, 40);
    await env.DB.prepare("INSERT INTO bb_addme (uid, name, at, status) VALUES (?, ?, ?, 'open') ON CONFLICT(uid) DO UPDATE SET name = excluded.name, at = excluded.at, status = 'open', by = NULL").bind(k.uid, name, Date.now()).run();
    return H.json(req, env, { ok: true });
  }
  if (path === "/bb/addme/list" && m === "GET") {   // for people in the GC
    const p = await env.DB.prepare("SELECT member FROM bb_people WHERE uid = ?").bind(k.uid).first();
    if (!p || !p.member) return H.json(req, env, { list: [] });
    return H.json(req, env, { list: (await env.DB.prepare("SELECT uid, name, at FROM bb_addme WHERE status = 'open' ORDER BY at").all()).results });
  }
  if (path === "/bb/addme/done" && m === "POST") {   // someone in the GC added them (or waved it off)
    const p = await env.DB.prepare("SELECT member FROM bb_people WHERE uid = ?").bind(k.uid).first();
    if (!p || !p.member || !SNOW.test(String(b.uid || ""))) return H.fail(req, env, 403, "Only people in the GC can do that.");
    await env.DB.prepare("UPDATE bb_addme SET status = ?, by = ? WHERE uid = ?").bind(b.status === "no" ? "no" : "done", k.uid, String(b.uid)).run();
    return H.json(req, env, { ok: true });
  }
  if (path === "/bb/suggest" && m === "POST") {   // a suggestion from BetterBAC: it lands with the games' suggestions, marked BetterBAC
    const text = String(b.text || "").replace(/\r/g, "").trim(), kind = ["idea", "bug", "other"].includes(b.kind) ? b.kind : "idea";
    if (text.length < 5) return H.fail(req, env, 422, "Write at least a few words.");
    if (text.length > 1000) return H.fail(req, env, 422, "That's over 1000 characters. Please shorten it.");
    const rk = "bbsug:" + k.uid, rl = await H.rateGet(env, rk);
    if (rl && rl.n >= 5) return H.fail(req, env, 429, "That's a lot of suggestions at once. Try again later.", { retryAfter: Math.max(1, Math.ceil((rl.until - Date.now()) / 1000)) });
    const dup = await env.DB.prepare("SELECT 1 FROM suggestions WHERE text = ? AND created > ? LIMIT 1").bind(text, Date.now() - 864e5).first();
    if (dup) return H.json(req, env, { ok: true, dup: true });
    await H.rateHit(env, rk, 60 * 60e3);
    const p = await env.DB.prepare("SELECT name, gname FROM bb_people WHERE uid = ?").bind(k.uid).first();
    const name = clean((p && (p.gname || p.name)) || "Discord user", 40);
    await env.DB.prepare("INSERT INTO suggestions (created, user_id, name, kind, contact, text, game) VALUES (?, ?, ?, ?, ?, ?, 'bb')").bind(Date.now(), k.account || null, name, kind, "discord:" + k.uid, text).run();
    return H.json(req, env, { ok: true });
  }
  if (path === "/bb/suggest/mine" && m === "GET") {   // your BetterBAC suggestions and any replies to them
    const rows = (await env.DB.prepare("SELECT s.id, s.created, s.kind, s.text, s.game, (SELECT group_concat(n.kind || '|' || n.created || '|' || replace(n.msg, '|', '/'), '\n') FROM notices n WHERE n.sug_id = s.id) AS re FROM suggestions s WHERE s.game = 'bb' AND s.contact = ? ORDER BY s.created DESC LIMIT 20").bind("discord:" + k.uid).all()).results;
    return H.json(req, env, { list: rows.map(r => ({ id: r.id, at: r.created, kind: r.kind, text: r.text, game: r.game || "ktca", replies: (r.re ? r.re.split("\n") : []).map(x => { const [kind, at, ...msg] = x.split("|"); return { kind, at: +at, msg: msg.join("|") }; }) })) });
  }
  if (path === "/bb/ring" && m === "POST") {   // I just rang these people in the BAC call (my own click in Discord)
    const to = (Array.isArray(b.to) ? b.to : []).map(String).filter(u => SNOW.test(u) && u !== k.uid).slice(0, 30);
    const rk = "bbring:" + k.uid, rl = await H.rateGet(env, rk);
    if (!to.length || (rl && rl.n >= 20)) return H.json(req, env, { ok: true });
    await H.rateHit(env, rk, 60e3);
    const now = Date.now();
    await env.DB.batch([env.DB.prepare("DELETE FROM bb_rings WHERE at < ?").bind(now - 5 * 60e3), ...to.map(u => env.DB.prepare("INSERT INTO bb_rings (from_uid, to_uid, at) VALUES (?, ?, ?)").bind(k.uid, u, now))]);
    return H.json(req, env, { ok: true });
  }
  if (path === "/bb/ring" && m === "GET") {   // who rang me just now (only people with BetterBAC can be known)
    const r = await env.DB.prepare("SELECT from_uid, at FROM bb_rings WHERE to_uid = ? AND at > ? ORDER BY at DESC LIMIT 1").bind(k.uid, Date.now() - 90e3).first();
    return H.json(req, env, { from: r ? r.from_uid : null, at: r ? r.at : null });
  }
  if (path === "/bb/tz" && m === "GET") {   // everyone's time zone, for people in the GC: only ones shared or added by an admin (never people who turned it off or opted out)
    const all = (await env.DB.prepare("SELECT uid, merged, out, member FROM bb_people").all()).results, root = roots(all);
    const mem = new Set(all.filter(p => p.member).map(p => root(p.uid))), outSet = new Set(all.filter(p => p.out).map(p => root(p.uid)));
    if (!mem.has(root(k.uid))) return H.fail(req, env, 403, "Time zones are for people in the BAC GC.");
    const rows = (await env.DB.prepare("SELECT uid, self, self_at, off, admin, admin_at FROM bb_tz").all()).results, by = new Map(), at = r => Math.max(r.self_at || 0, r.admin_at || 0);
    for (const r of rows) { const u = root(r.uid), c = by.get(u); if (!c || (r.uid === u && c.uid !== u) || (c.uid !== u && at(r) > at(c))) by.set(u, r); }   // (their own account's, or an old merged account's if that's all there is)
    const zones = []; for (const u of mem) { if (outSet.has(u)) continue; const z = tzPick(by.get(u)); if (z) zones.push([u, z]); }
    const mine = rows.find(r => r.uid === k.uid);
    return H.json(req, env, { zones, me: mine ? { self: mine.self || null, off: !!mine.off, admin: mine.admin || null } : null });
  }
  if (path === "/bb/me" && m === "GET") {
    const p = await env.DB.prepare("SELECT out, member FROM bb_people WHERE uid = ?").bind(k.uid).first();
    return H.json(req, env, { uid: k.uid, out: !!(p && p.out), member: !!(p && p.member), linked: !!k.account, admin: await keyIsAdmin(env, H, k) });
  }
  return null;
}

/* ---------- admin tools (a BAC login from an ADMIN_IDS account) ---------- */
async function admin(req, env, H, url, m) {   // from the BAC site (a login) or from BetterBAC in Discord (an admin's linked install: key)
  let b = {}; try { b = await req.json(); } catch { b = {}; }
  const user = await H.authUser(req, env).catch(() => null);
  if (!(user && H.isAdmin(user.id)) && !(b.key && await keyIsAdmin(env, H, await keyOf(env, b.key)))) return H.fail(req, env, 403, "Admins only.");
  const path = url.pathname, now = Date.now(), done = async (o = {}) => { await env.DB.prepare("DELETE FROM bb_state WHERE k = 'stats'").run(); return H.json(req, env, { ok: true, ...o }); };
  if (path === "/bb/admin/suggestions" && m === "POST") {   // BetterBAC's suggestions (the games' admin lists show them too)
    const rows = (await env.DB.prepare("SELECT s.id, s.created, s.user_id, s.name, s.kind, s.contact, s.text, s.hidden, (SELECT group_concat(n.kind) FROM notices n WHERE n.sug_id = s.id) AS sent FROM suggestions s WHERE s.game = 'bb'" + (b.hidden ? "" : " AND s.hidden = 0") + " ORDER BY s.created DESC LIMIT 100").all()).results;
    return H.json(req, env, { list: rows.map(r => ({ id: r.id, at: r.created, name: r.name, kind: r.kind, uid: String(r.contact || "").replace(/^discord:/, ""), text: r.text, hidden: !!r.hidden, sent: r.sent ? r.sent.split(",") : [] })) });
  }
  if (path === "/bb/admin/reply" && m === "POST") {   // fixed / added / seen / declined / your own words: they see it in BetterBAC
    const id = parseInt(b.id, 10), kind = String(b.status || ""), MSG = { fixed: "This has been fixed in BetterBAC. Thank you for reporting it!", added: "This has been added to BetterBAC. Thank you for the idea!", thanks: "We read this and it's on the list. Thank you!", declined: "We read this, and it isn't something we're going to add. Thank you for the idea anyway!" };
    if (!id || !(MSG[kind] || kind === "custom")) return H.fail(req, env, 400, "Need a suggestion and a reply.");
    const sg = await env.DB.prepare("SELECT id, user_id, contact, text FROM suggestions WHERE id = ? AND game = 'bb'").bind(id).first();
    if (!sg) return H.fail(req, env, 404, "No BetterBAC suggestion with that number.");
    const note = String(b.note || "").replace(/\r/g, "").trim().slice(0, 500); if (kind === "custom" && !note) return H.fail(req, env, 400, "Write the reply first.");
    const r = await env.DB.prepare("INSERT OR IGNORE INTO notices (user_id, sug_id, kind, quote, msg, need, created) VALUES (?, ?, ?, ?, ?, 0, ?)").bind(sg.user_id || sg.contact || "bb", id, kind, sg.text.slice(0, 300), note || MSG[kind], now).run();
    return H.json(req, env, { ok: true, sent: !!(r.meta && r.meta.changes) });
  }
  if (path === "/bb/admin/suggest-hide" && m === "POST") {
    await env.DB.prepare("UPDATE suggestions SET hidden = ? WHERE id = ? AND game = 'bb'").bind(b.hidden === false ? 0 : 1, parseInt(b.id, 10) || 0).run();
    return H.json(req, env, { ok: true });
  }
  if (path === "/bb/admin/merge" && m === "POST") {   // count an old account as a new one (or undo with to: null)
    const from = String(b.from || ""), to = b.to == null ? null : String(b.to);
    if (!SNOW.test(from) || (to && (!SNOW.test(to) || to === from))) return H.fail(req, env, 400, "Bad ids.");
    if (to) { const t = await env.DB.prepare("SELECT merged FROM bb_people WHERE uid = ?").bind(to).first(); if (t && t.merged) return H.fail(req, env, 400, "That account is merged into another one already. Merge into that one instead."); }
    await env.DB.batch([env.DB.prepare("INSERT INTO bb_people (uid, first, merged) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET merged = excluded.merged").bind(from, now, to),
      ...(to ? [env.DB.prepare("UPDATE bb_people SET merged = ? WHERE merged = ?").bind(to, from)] : [])]);
    return done();
  }
  if (path === "/bb/admin/msgbase" && m === "POST") {   // messages from before BetterBAC: [[uid, count], ...]
    const S = await states(env, ["lock"]);
    if (S.lock === "1") return H.fail(req, env, 400, "Message counts are locked.");
    const rows = (Array.isArray(b.rows) ? b.rows : []).filter(r => Array.isArray(r) && SNOW.test(String(r[0])) && Number.isInteger(+r[1]) && +r[1] >= 0).slice(0, 100);
    const st = [];
    for (const [uid, n] of rows) {
      const live = await env.DB.prepare("SELECT tmsgs FROM bb_people WHERE uid = ?").bind(String(uid)).first();
      st.push(env.DB.prepare("INSERT INTO bb_msgbase (uid, adj, typed, at) VALUES (?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET adj = excluded.adj, typed = excluded.typed, at = excluded.at").bind(String(uid), +n - (live ? live.tmsgs : 0), +n, now),
        env.DB.prepare("INSERT OR IGNORE INTO bb_people (uid, first) VALUES (?, ?)").bind(String(uid), now));
    }
    if (st.length) await env.DB.batch(st);
    return done({ saved: rows.length });
  }
  if (path === "/bb/admin/msgbase/list" && m === "POST") return H.json(req, env, { rows: (await env.DB.prepare("SELECT uid, typed, at FROM bb_msgbase ORDER BY at").all()).results, lock: (await states(env, ["lock"])).lock === "1" });
  if (path === "/bb/admin/msglock" && m === "POST") {   // for good: no more typing in old counts, everyone new starts at 0
    if (b.sure !== true) return H.fail(req, env, 400, "Send sure: true.");
    await setState(env, "lock", "1").run();
    return done({ lock: true });
  }
  if (path === "/bb/admin/ms" && m === "POST") {   // add, change or remove a milestone of the current call
    const S = await states(env, ["cur"]);
    if (b.del && Number.isInteger(+b.id)) { await env.DB.prepare("DELETE FROM bb_ms WHERE id = ?").bind(+b.id).run(); await bumpMs(env); return done(); }
    const at = +b.at, name = clean(b.name, 60);
    if (!Number.isFinite(at) || !name) return H.fail(req, env, 400, "A milestone needs a time and a name.");
    if (Number.isInteger(+b.id) && b.id != null) await env.DB.prepare("UPDATE bb_ms SET at = ?, e = ?, name = ?, note = ?, exact = ? WHERE id = ?").bind(at, clean(b.e, 8), name, clean(b.note, 140), b.exact ? 1 : 0, +b.id).run();
    else await env.DB.prepare("INSERT INTO bb_ms (call, at, e, name, note, exact) VALUES (?, ?, ?, ?, ?, ?)").bind(S.cur || FIRST_CALL, at, clean(b.e, 8), name, clean(b.note, 140), b.exact ? 1 : 0).run();
    await bumpMs(env); return done();
  }
  if (path === "/bb/admin/health" && m === "POST") return H.json(req, env, await healthInfo(env, now));
  if (path === "/bb/admin/sugnew" && m === "POST") {   // the newest suggestions from BetterBAC and every game (admins get a card in Discord for each new one)
    const rows = (await env.DB.prepare("SELECT id, created, game, name, kind, substr(text, 1, 200) AS text FROM suggestions WHERE hidden = 0 ORDER BY id DESC LIMIT 20").all()).results;
    return H.json(req, env, { list: rows.map(r => ({ id: r.id, at: r.created, game: r.game || "ktca", name: r.name || null, kind: r.kind || null, text: r.text || "" })) });
  }
  if (path === "/bb/admin/tz" && m === "POST") {   // add (or change) someone's time zone for them, or take the admin one away (tz: "")
    const uid = String(b.uid || ""); if (!SNOW.test(uid)) return H.fail(req, env, 400, "Bad id.");
    const z = b.tz == null || b.tz === "" ? "" : okZone(b.tz); if (z === null) return H.fail(req, env, 400, "That isn't a time zone BetterBAC knows. Pick one from the list.");
    await env.DB.prepare("INSERT INTO bb_tz (uid, admin, admin_at) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET admin = excluded.admin, admin_at = excluded.admin_at").bind(uid, z || null, now).run();
    return H.json(req, env, { ok: true, tz: z || null });
  }
  if (path === "/bb/admin/optout" && m === "POST") {
    if (!SNOW.test(String(b.uid || ""))) return H.fail(req, env, 400, "Bad id.");
    await env.DB.prepare("INSERT INTO bb_people (uid, first, out) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET out = excluded.out").bind(String(b.uid), now, b.out ? 1 : 0).run();
    return done();
  }
  if (path === "/bb/admin/call" && m === "POST") {   // say when the call ended (or that it didn't: end: null)
    const c = await callRow(env, String(b.msg || "")); if (!c) return H.fail(req, env, 404, "No such call.");
    if (b.end == null) await env.DB.batch(unend(env, c.msg));
    else await env.DB.prepare("UPDATE bb_calls SET end = ?, end_src = 'admin' WHERE msg = ?").bind(+b.end, c.msg).run();
    return done();
  }
  if (path === "/bb/admin/block" && m === "POST") {   // stop a Discord account's installs from reporting
    if (!SNOW.test(String(b.uid || ""))) return H.fail(req, env, 400, "Bad id.");
    await env.DB.prepare("UPDATE bb_keys SET blocked = ? WHERE uid = ?").bind(b.blocked ? 1 : 0, String(b.uid)).run();
    return done();
  }
  if (path === "/bb/admin/feed" && m === "POST") {   // hide a feed item
    if (!Number.isInteger(+b.id)) return H.fail(req, env, 400, "Bad id.");
    await env.DB.prepare("UPDATE bb_feed SET hidden = ? WHERE id = ?").bind(b.hidden === false ? 0 : 1, +b.id).run();
    return done();
  }
  if (path === "/bb/admin/live" && m === "POST") {   // is anyone besides you tracking right now? (just how many: no names, no history)
    const me = b.key ? await keyOf(env, b.key) : null, uid = me ? me.uid : (user && user.discord_id) || "";
    const r = await env.DB.prepare("SELECT COUNT(DISTINCT uid) n FROM bb_keys WHERE blocked = 0 AND last > ? AND uid != ?").bind(now - 6 * 60e3, uid).first();
    return H.json(req, env, { others: (r && r.n) || 0 });
  }
  if (path === "/bb/admin/installs" && m === "POST") {   // who has BetterBAC, and whether they've used it in the last 2 days (no exact times)
    const keys = (await env.DB.prepare("SELECT uid, created, last, ver, blocked, account FROM bb_keys ORDER BY last DESC").all()).results;
    const by = new Map();
    for (const k of keys) { const o = by.get(k.uid) || { uid: k.uid, ver: k.ver, installs: 0, since: k.created, active: false, blocked: false, linked: false }; o.installs++; o.since = Math.min(o.since, k.created); o.active = o.active || k.last > now - 2 * 864e5; o.blocked = o.blocked || !!k.blocked; o.linked = o.linked || !!k.account; by.set(k.uid, o); }
    const ids = [...by.keys()], names = ids.length ? (await env.DB.prepare(`SELECT uid, name, gname, avatar FROM bb_people WHERE uid IN (${inList(ids.length)})`).bind(...ids).all()).results : [];
    for (const p of names) Object.assign(by.get(p.uid), { name: p.gname || p.name || null, user: p.name || null, avatar: avatarUrl(p.uid, p.avatar) });
    return H.json(req, env, { installs: [...by.values()].map(o => ({ ...o, since: et(o.since).day })) });
  }
  if (path === "/bb/admin/people" && m === "POST") {   // everyone, merged and opted out included, with their installs
    return H.json(req, env, { people: (await env.DB.prepare("SELECT uid, name, gname, out, merged, member, plugin, ver, tms, tmsgs FROM bb_people ORDER BY tms DESC").all()).results, tz: (await env.DB.prepare("SELECT uid, self, self_at, off, admin, admin_at FROM bb_tz").all()).results, keys: (await env.DB.prepare("SELECT uid, account, created, last, ver, blocked FROM bb_keys ORDER BY last DESC").all()).results });
  }
  return null;
}

/* ---------- the router ---------- */
/* ---------- GET /bb/live: everything the live page (live.html) shows, in one small answer ---------- */
let liveCache = null;   // (the same answer for 15 seconds, however many pages ask)
async function live(req, env, H) {
  const now = Date.now();
  if (liveCache && now - liveCache.at < 15e3) return H.json(req, env, liveCache.j);
  const S = await states(env, ["cur", "set", "msv", "vs"]), c = S.cur ? await callRow(env, S.cur) : null;
  let vs = {}; try { vs = JSON.parse(S.vs || "{}"); } catch { vs = {}; }
  const last = await env.DB.prepare("SELECT MAX(last) t FROM bb_keys WHERE blocked = 0").first();
  const ids = S.set ? S.set.split(",").filter(Boolean) : [];
  const all = ids.length ? (await env.DB.prepare("SELECT uid, name, gname, avatar, merged, out FROM bb_people").all()).results : [], root = roots(all), by = new Map(all.map(p => [p.uid, p]));
  const sess = ids.length ? new Map((await env.DB.prepare(`SELECT uid, start FROM bb_sess WHERE uid IN (${inList(ids.length)})`).bind(...ids).all()).results.map(r => [r.uid, r.start])) : new Map();
  const shown = ids.filter(u => { const r = by.get(root(u)); return !(r && r.out) && !(by.get(u) || {}).out; }).map(u => { const p = by.get(root(u)) || by.get(u) || {}; return [root(u), p.gname || p.name || "Someone", avatarUrl(p.uid || u, p.avatar), sess.get(u) || null, vs[u] || 0]; });   // [who, name, picture, in since, 1 muted / 2 deafened / 3 both]
  const day = et(now).day, g = await env.DB.prepare("SELECT peak, pms, msgs, covered FROM bb_gday WHERE day = ?").bind(day).first();
  const ms = c ? (await env.DB.prepare("SELECT id, at, e, name, note, exact FROM bb_ms WHERE call = ? ORDER BY at").bind(c.msg).all()).results : [];
  const j = { now, call: c && { msg: c.msg, start: c.start, end: c.end, peak: c.peak, peakAt: c.peak_at }, last: last && last.t || null, count: ids.length, in: shown,
    today: { day, peak: g ? g.peak : 0, pms: g ? g.pms : 0, msgs: g ? g.msgs : 0, covered: g ? g.covered : 0 }, ms, msv: +(S.msv || 0) };
  liveCache = { at: now, j };
  return H.json(req, env, j);
}

/* ---------- notifications for the live page: the call ended, a new call, milestones, records ----------
   Someone turns them on in live.html: their browser gives us a push address (no name, no account) and the kinds they want.
   When one of those things happens we poke each of those addresses with an empty push (nothing rides along, so there's
   nothing to encrypt), and the page's service worker (live-sw.js) asks /bb/push/latest what happened and shows it.
   The key that proves the pokes are from us (VAPID) is made here the first time it's needed and kept in bb_state. */
const PUSH_KINDS = { e: "the call ended", n: "a new call", m: "milestones", r: "records" };
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /\.notify\.windows\.com$/];
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const dhmsS = ms => { const t = Math.max(0, Math.floor(ms / 1e3)), p = n => String(n).padStart(2, "0"); return Math.floor(t / 86400) + ":" + p(Math.floor(t % 86400 / 3600)) + ":" + p(Math.floor(t % 3600 / 60)) + ":" + p(t % 60); };   // (never rounds up)
async function vapid(env) {
  let row = await env.DB.prepare("SELECT v FROM bb_state WHERE k = 'vapid'").first();
  if (!row) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey), raw = await crypto.subtle.exportKey("raw", kp.publicKey);
    await env.DB.prepare("INSERT OR IGNORE INTO bb_state (k, v) VALUES ('vapid', ?)").bind(JSON.stringify({ pub: b64u(raw), jwk })).run();   // (two at once: the first one wins)
    row = await env.DB.prepare("SELECT v FROM bb_state WHERE k = 'vapid'").first();
  }
  return JSON.parse(row.v);
}
async function vapidAuth(v, endpoint, cache) {   // "vapid t=<a token signed with our key>, k=<our public key>": one token per push service, made at most every 6 hours (Apple asks for no more than once an hour)
  const aud = new URL(endpoint).origin, now = Date.now(), had = cache.toks[aud];
  if (had && now - had[1] < 6 * 36e5) return had[0];
  if (!cache.key) cache.key = await crypto.subtle.importKey("jwk", v.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = o => b64u(enc.encode(JSON.stringify(o)));
  const data = part({ typ: "JWT", alg: "ES256" }) + "." + part({ aud, exp: Math.floor(now / 1e3) + 12 * 3600, sub: "mailto:stumberrr@gmail.com" });   // (good for 12 hours: the most is 24)
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cache.key, enc.encode(data));
  cache.toks[aud] = [`vapid t=${data}.${b64u(sig)}, k=${v.pub}`, now]; cache.changed = true;
  return cache.toks[aud][0];
}
async function pushSend(env, kinds, only) {   // poke everyone who wants one of these kinds (or just one address)
  const v = await vapid(env), now = Date.now(), tk = await env.DB.prepare("SELECT v FROM bb_state WHERE k = 'vapid_tok'").first();
  const cache = { toks: {}, changed: false }; try { cache.toks = JSON.parse(tk && tk.v || "{}") || {}; } catch (e) { /* new ones */ }
  let subs = only ? [{ endpoint: only }] : (await env.DB.prepare("SELECT endpoint, prefs FROM bb_push_sub ORDER BY fails, at").all()).results.filter(x => kinds.some(k => x.prefs.includes(k)));
  subs = subs.slice(0, 45);   // (a Worker gets 50 requests to other places at a time)
  const gone = [], ok = [], bad = [];
  await Promise.all(subs.map(async x => {
    try {
      const r = await fetch(x.endpoint, { method: "POST", headers: { TTL: "3600", Urgency: "high", Authorization: await vapidAuth(v, x.endpoint, cache) }, body: "" });
      (r.status === 404 || r.status === 410 ? gone : r.ok ? ok : bad).push(x.endpoint);
    } catch (e) { bad.push(x.endpoint); }
  }));
  const st = [...gone.map(e => env.DB.prepare("DELETE FROM bb_push_sub WHERE endpoint = ?").bind(e)), ...ok.map(e => env.DB.prepare("UPDATE bb_push_sub SET ok = ?, fails = 0 WHERE endpoint = ?").bind(now, e)),
    ...bad.map(e => env.DB.prepare("UPDATE bb_push_sub SET fails = fails + 1 WHERE endpoint = ?").bind(e))];
  if (bad.length) st.push(env.DB.prepare("DELETE FROM bb_push_sub WHERE fails >= 20"));   // (an address that's failed 20 times in a row is dead)
  if (cache.changed) st.push(setState(env, "vapid_tok", JSON.stringify(cache.toks)));
  if (st.length) await env.DB.batch(st);
  return { sent: ok.length, gone: gone.length, failed: bad.length };
}
function feedPush(r) {   // a feed item -> [kind, title, text]
  let d = {}; try { d = JSON.parse(r.data || "{}") || {}; } catch (e) { /* */ }
  if (r.kind === "end") return ["e", "The BAC call ended", d.ms ? `It lasted ${dhmsS(d.ms)}.` : "Tap to see how long it lasted."];
  if (r.kind === "newcall") return ["n", "A new BAC call started", "Tap to watch the new clock."];
  return ["r", `New record: ${d.n} people in the BAC call at once`, "The most at once in this call so far."];
}
let pushAt = 0;
async function pushCheck(env) {   // after reports: anything new to tell people about? (each thing is told once, even with lots of reports at once)
  const now = Date.now(); if (now - pushAt < 15e3) return; pushAt = now;
  const S = await states(env, ["cur", "push_feed", "push_ms"]), mx = ((await env.DB.prepare("SELECT MAX(id) m FROM bb_feed").first()) || {}).m || 0, evs = [];
  if (S.push_feed == null || S.push_ms == null) {   // the first time: start from now (nothing old)
    await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO bb_state (k, v) VALUES ('push_feed', ?)").bind(String(mx)), env.DB.prepare("INSERT OR IGNORE INTO bb_state (k, v) VALUES ('push_ms', ?)").bind(String(now))]);
    return;
  }
  // the feed: a new call, a record crowd, and the call ending (once that's 2 minutes old and still true: it can be taken back)
  if (mx > +S.push_feed) {
    const rows = (await env.DB.prepare("SELECT id, at, kind, data, hidden FROM bb_feed WHERE id > ? AND kind IN ('end', 'newcall', 'peak') ORDER BY id").bind(+S.push_feed).all()).results;
    let upto = mx; const got = [];
    for (const r of rows) { if (r.kind === "end" && !r.hidden && now - r.at < 120e3) { upto = r.id - 1; break; } if (!r.hidden && now - r.at < 30 * 60e3) got.push(r); }
    if (upto > +S.push_feed) {
      const cas = await env.DB.prepare("UPDATE bb_state SET v = ? WHERE k = 'push_feed' AND v = ?").bind(String(upto), S.push_feed).run();
      if (cas.meta && cas.meta.changes === 1) for (const r of got) evs.push(feedPush(r));
    }
  }
  // milestones that just passed, for the call going now
  const c = S.cur ? await callRow(env, S.cur) : null;
  if (c && !c.end) {
    const ms = (await env.DB.prepare("SELECT at, name, note FROM bb_ms WHERE call = ? AND at <= ? AND at > ? ORDER BY at").bind(c.msg, now, +S.push_ms).all()).results;
    if (ms.length) {
      const cas = await env.DB.prepare("UPDATE bb_state SET v = ? WHERE k = 'push_ms' AND v = ?").bind(String(ms[ms.length - 1].at), S.push_ms).run();
      if (cas.meta && cas.meta.changes === 1) for (const x of ms) if (now - x.at < 30 * 60e3) evs.push(["m", `The BAC call hit ${x.name}`, x.note || "Tap to see the clock."]);
    }
  }
  if (!evs.length) return;
  await env.DB.batch(evs.map(([kind, title, body]) => env.DB.prepare("INSERT INTO bb_push_ev (at, kind, title, body) VALUES (?, ?, ?, ?)").bind(now, kind, title, body)));
  await pushSend(env, [...new Set(evs.map(e => e[0]))]);
  if (Math.random() < .05) await env.DB.prepare("DELETE FROM bb_push_ev WHERE at < ?").bind(now - 7 * 864e5).run();
}
async function pushRoute(req, env, H, path, m) {
  if (path === "/bb/push/key" && m === "GET") return H.json(req, env, { key: (await vapid(env)).pub });
  if (path === "/bb/push/latest" && m === "GET")   // what the service worker shows when it's poked
    return H.json(req, env, { now: Date.now(), ev: (await env.DB.prepare("SELECT id, at, kind, title, body FROM bb_push_ev WHERE at > ? ORDER BY id DESC LIMIT 6").bind(Date.now() - 30 * 60e3).all()).results });
  if (m !== "POST") return null;
  let b; try { b = await req.json(); } catch { return H.fail(req, env, 400, "Bad request."); }
  const ep = String(b && b.endpoint || ""); let u = null; try { u = new URL(ep); } catch (e) { /* */ }
  if (!u || u.protocol !== "https:" || ep.length > 1000 || !PUSH_HOSTS.some(r => r.test(u.hostname))) return H.fail(req, env, 400, "That push address isn't one we know.");
  const ip = req.headers.get("CF-Connecting-IP") || "?", rk = "bbpush:" + (await sha("p|" + ip)).slice(0, 20), rl = await H.rateGet(env, rk);
  if (rl && rl.n >= 30) return H.fail(req, env, 429, "Slow down a little.", { retryAfter: Math.max(1, Math.ceil((rl.until - Date.now()) / 1000)) });
  await H.rateHit(env, rk, 60 * 60e3);
  if (path === "/bb/push/sub") {
    const prefs = [...new Set(String(b.prefs || "").split(""))].filter(k => PUSH_KINDS[k]).sort().join("");
    if (!prefs) { await env.DB.prepare("DELETE FROM bb_push_sub WHERE endpoint = ?").bind(ep).run(); return H.json(req, env, { ok: true, prefs: "" }); }
    const have = await env.DB.prepare("SELECT 1 FROM bb_push_sub WHERE endpoint = ?").bind(ep).first();
    if (!have && ((await env.DB.prepare("SELECT COUNT(*) n FROM bb_push_sub").first()) || {}).n >= 2000) return H.fail(req, env, 503, "Too many people have notifications on right now.");
    await env.DB.prepare("INSERT INTO bb_push_sub (endpoint, prefs, at, fails) VALUES (?, ?, ?, 0) ON CONFLICT(endpoint) DO UPDATE SET prefs = excluded.prefs, fails = 0").bind(ep, prefs, Date.now()).run();
    return H.json(req, env, { ok: true, prefs });
  }
  if (path === "/bb/push/unsub") { await env.DB.prepare("DELETE FROM bb_push_sub WHERE endpoint = ?").bind(ep).run(); return H.json(req, env, { ok: true }); }
  if (path === "/bb/push/test") {   // a test notification, just to this address
    if (!(await env.DB.prepare("SELECT 1 FROM bb_push_sub WHERE endpoint = ?").bind(ep).first())) return H.fail(req, env, 404, "Turn notifications on first.");
    await env.DB.prepare("INSERT INTO bb_push_ev (at, kind, title, body) VALUES (?, 't', ?, ?)").bind(Date.now(), "Notifications are on", "This is what they'll look like.").run();
    return H.json(req, env, await pushSend(env, [], ep));
  }
  return null;
}

export async function bbRoute(req, env, ctx, url, path, m, H) {
  const later = () => { if (ctx && ctx.waitUntil) ctx.waitUntil(pushCheck(env).catch(() => {})); };   // (anything to tell the live page's notifications about?)
  if (path === "/bb/report" && m === "POST") { const r = await report(req, env, H); if (r.status === 200) later(); return r; }
  if (path === "/bb/status" && m === "GET") return status(req, env, H, url);
  if (path === "/bb/live" && m === "GET") return live(req, env, H);
  if (path.startsWith("/bb/push/")) { const r = await pushRoute(req, env, H, path, m); if (r) return r; }
  if (path === "/bb/stats" && m === "GET") return stats(req, env, H);
  if (path === "/bb/person" && m === "GET") return person(req, env, H, url);
  if (path === "/bb/day" && m === "GET") return dayInfo(req, env, H, url);
  if (path === "/bb/range" && m === "GET") return rangeInfo(req, env, H, url);
  if (path === "/bb/busy" && m === "GET") return busyInfo(req, env, H);
  if (path.startsWith("/bb/admin/")) { const r = await admin(req, env, H, url, m); if (path === "/bb/admin/call" && r.status === 200) later(); return r; }
  if (path.startsWith("/bb/link/")) { const r = await link(req, env, H, url, m); if (r) return r; }
  const r = await mine(req, env, H, url, m); if (r) return r;
  return H.fail(req, env, 404, "Not found.");
}
export { GC as BB_GC, FIRST_CALL as BB_FIRST_CALL, snowAt as bbSnowAt, split as bbSplit };
