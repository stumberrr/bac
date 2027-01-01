/**
 * @name BetterBAC
 * @author stumberrr
 * @description A live timer for the BAC call, milestone popups, and a Back And Committed tab with leaderboards and stats. Reads what your Discord already shows. Never sends anything to Discord by itself.
 * @version 0.2.2
 * @website https://stumberrr.github.io/bac/tracker.html
 * @source https://github.com/stumberrr/bac/tree/main/betterbac
 * @updateUrl https://raw.githubusercontent.com/stumberrr/bac/main/betterbac/BetterBAC.plugin.js
 */

/* =====================================================================================================
   BetterBAC  |  the BAC call, right in Discord
   Made to be read and changed. The parts, in order (search for the ==== lines):
      1. SETTINGS YOU CAN CHANGE      the GC, the server, how often it reports, the features (all on at first)
      2. BETTERDISCORD                the few BetterDiscord things it uses: saving, popups, CSS, web requests
      3. READING DISCORD              what it reads from Discord. Read only: it never asks Discord for anything
      4. TIME                         New York days and how long the call has been going (never rounds up)
      5. THE REPORTER                 what it sends to the BAC server (never to Discord), and when
      6. THE TIMERS                   the GC header, DM list and voice panel timers
      7. MILESTONES                   the popup, confetti and chime
      8. THE BACK AND COMMITTED TAB   the item under Quests and its page
      9. UPDATES                      gets new versions from the repo, so nobody has to reinstall
     10. THE SETTINGS PANEL           the switches in BetterDiscord's plugin settings
     11. START AND STOP
   What it sends to the BAC server: whether the GC's call is going, who's in it, who's in the GC, names and
   profile pictures, and the ids and senders of new GC messages. Never what anyone says.
   The only things that ever touch Discord are your own clicks: "Open the GC" and "Join the call" do exactly
   what Discord's own buttons do.
   ===================================================================================================== */

/* ===================================== 1. SETTINGS YOU CAN CHANGE ===================================== */
const CONFIG = {
  GC: "1333547191901622453",            // the BAC group chat
  ADMINS: ["838770130129256489"],       // Discord accounts that get the admin tools once they link their BAC account (the server checks this too)
  FIRST_CALL: "1456149942400716800",    // the big call's "started a call" message (Jan 1, 2026)
  API: "https://bac-api.stumberrr.workers.dev",
  SITE: "https://stumberrr.github.io/bac/",
  UPDATE_URL: "https://raw.githubusercontent.com/stumberrr/bac/main/betterbac/BetterBAC.plugin.js",
  UPDATE_API: "https://api.github.com/repos/stumberrr/bac/contents/betterbac/BetterBAC.plugin.js?ref=main",   // GitHub's API has the newest push right away (raw can lag a few minutes)
  DOWNLOAD: "https://stumberrr.github.io/bac/betterbac.html",   // the download page (if an update can't install by itself)
  REPORT_EVERY: 75e3,          // while there's a call, tell the server what we see every 75 seconds
  REPORT_QUIET: 5 * 60e3,      // every 5 minutes when there's no call (or you're not in the GC)
  CHANGE_WAIT: 3e3,            // someone joined or left: wait 3 seconds for more changes, then tell the server
  SERVER_GAP: 9e3,             // the server takes one report per install every 8 seconds
  STATS_EVERY: 60e3,           // the tab refreshes its leaderboards every minute while it's open
  UPDATE_EVERY: 36e5,          // look for a new version every hour (and when Discord starts)
  // the call-day colors, same as Keep the Call Alive's LOGO_COLORS: a new gradient every 100 days [left, right, text]
  GRADIENTS: [["#000000", "#3533CD", "#D9FFFF"], ["#224AA8", "#B56FDC", "#A7D8FF"], ["#6815BB", "#F42400", "#FFBD59"], ["#60FFEC", "#E077FF", "#FAE46C"]],
};
// Every feature has a switch (in BetterDiscord: Plugins > BetterBAC > settings). [setting, label, what it does, starts on?]
const FEATURES = [
  ["headerTimer", "Timer in the GC header", "How long the call has been going, at the top of the BAC GC."],
  ["dmTimer", "Timer in the DM list", "Next to the BAC GC in your DMs, when Discord doesn't show its own call timer there."],
  ["msgTimer", "Timer on the call message", "On the \"started a call\" message in the GC, in hours:minutes:seconds."],
  ["voiceTimer", "Timer in the voice panel", "The timer under \"Voice Connected\" while you're in the call."],
  ["tab", "Back And Committed tab", "The tab under Quests with the timer, leaderboards and stats."],
  ["milestones", "Milestone popups", "A popup when the call hits a milestone, like 400 days."],
  ["confetti", "Confetti", "Confetti with milestone popups."],
  ["chime", "Milestone chime", "A short sound with milestone popups."],
  ["autoUpdate", "Install updates without asking", "Updates always install when Discord starts or refreshes (Ctrl+R). While Discord stays open: off asks you first (one click), on just installs them."],
];

/* ============================================ 2. BETTERDISCORD ============================================ */
const NAME = "BetterBAC";
const P = {
  load(k, d) { try { const v = BdApi.Data.load(NAME, k); return v === undefined || v === null ? d : v; } catch (e) { return d; } },
  save(k, v) { try { BdApi.Data.save(NAME, k, v); } catch (e) { /* */ } },
  toast(text, type = "info") { try { BdApi.UI.showToast(text, { type }); } catch (e) { console.log("[BetterBAC]", text); } },
  css(id, s) { try { BdApi.DOM.addStyle(id, s); } catch (e) { /* */ } },
  uncss(id) { try { BdApi.DOM.removeStyle(id); } catch (e) { /* */ } },
  // web requests go to the BAC server and GitHub only. BetterDiscord's fetch runs outside the page (no CORS).
  fetch(url, opt) { const f = BdApi.Net && BdApi.Net.fetch ? BdApi.Net.fetch.bind(BdApi.Net) : window.fetch.bind(window); return f(url, opt); },
  async json(url, opt) { const r = await P.fetch(url, opt); let j = {}; try { j = await r.json(); } catch (e) { j = {}; } return { ok: P.ok(r), status: r.status, j }; },
  ok: r => (typeof r.ok === "boolean" ? r.ok : r.status >= 200 && r.status < 300),
  log(...a) { console.log("%c[BetterBAC]", "color:#8b8dff;font-weight:bold", ...a); },
  open(url) { try { window.open(url, "_blank"); } catch (e) { /* */ } },
};
const settings = Object.assign(Object.fromEntries(FEATURES.map(f => [f[0], f[3] !== false])), P.load("settings", {}));
const saveSettings = () => P.save("settings", settings);
if (P.load("settingsV", 1) < 2) { settings.autoUpdate = true; P.save("settingsV", 2); if (P.load("settings", null)) saveSettings(); }   // 0.2.1: updates install without asking (the old default was to ask)

/* ============================================ 3. READING DISCORD ============================================ */
// Everything here only READS what your Discord app already has in memory. Nothing here sends anything to Discord,
// except join() and openGC(), which run only when you click them, and do the same as Discord's own buttons.
const Discord = {
  connectedAt: Date.now(), subs: [],
  init() {
    const W = BdApi.Webpack, F = W.Filters, find = (f, o) => { try { return W.getModule(f, o); } catch (e) { return null; } };
    const store = n => { try { return W.getStore(n); } catch (e) { return null; } };
    this.Users = store("UserStore"); this.Channels = store("ChannelStore"); this.Voice = store("VoiceStateStore");
    this.Calls = store("CallStore"); this.Selected = store("SelectedChannelStore");
    this.Dispatcher = find(F.byKeys("dispatch", "subscribe", "unsubscribe"), { searchExports: true }) || find(m => m && typeof m.dispatch === "function" && typeof m.subscribe === "function");
    this.VoiceActions = find(F.byKeys("selectVoiceChannel"), { searchExports: true }) || find(F.byKeys("selectVoiceChannel"));
    this.transitionTo = find(F.byStrings("transitionTo - Transitioning to"), { searchExports: true });
  },
  on(type, fn) { if (!this.Dispatcher) return; const f = e => { try { fn(e || {}); } catch (err) { P.log(type, err); } }; this.Dispatcher.subscribe(type, f); this.subs.push([type, f]); },
  offAll() { for (const [t, f] of this.subs) { try { this.Dispatcher.unsubscribe(t, f); } catch (e) { /* */ } } this.subs = []; },
  me() { try { const u = this.Users.getCurrentUser(); return u ? u.id : null; } catch (e) { return null; } },
  gc() { try { return this.Channels.getChannel(CONFIG.GC) || null; } catch (e) { return null; } },   // null = you're not in the GC
  members() {   // everyone in the GC (you included)
    const c = this.gc(); if (!c) return [];
    const ids = [...(c.recipients || [])].map(String), me = this.me(); if (me && !ids.includes(me)) ids.push(me); return ids;
  },
  call() {   // the GC's call as Discord knows it: { msg, ringing }, null if there's no call, undefined if we can't tell
    const C = this.Calls; if (!C) return undefined;
    let c = null;
    try { c = C.getCall ? C.getCall(CONFIG.GC) : null; if (!c && C.getCalls) c = (C.getCalls() || []).find(x => x && x.channelId === CONFIG.GC) || null; } catch (e) { return undefined; }
    if (!c) return null;
    return { msg: String(c.messageId || c.message_id || ""), ringing: (c.ringing || []).map(String) };
  },
  inCall() {   // who's in the GC's call right now
    const V = this.Voice; if (!V) return [];
    let s = null;
    try { s = V.getVoiceStatesForChannel ? V.getVoiceStatesForChannel(CONFIG.GC) : null; } catch (e) { s = null; }
    if (Array.isArray(s)) return s.map(x => String(x.userId || x.user_id)).filter(Boolean);
    if (!s && V.getAllVoiceStates) { try { s = {}; for (const g of Object.values(V.getAllVoiceStates() || {})) for (const [uid, v] of Object.entries(g || {})) if (v && v.channelId === CONFIG.GC) s[uid] = v; } catch (e) { s = null; } }
    return Object.keys(s || {});
  },
  myVoice() { try { return this.Selected.getVoiceChannelId(); } catch (e) { return null; } },
  viewing() { try { return this.Selected.getChannelId(); } catch (e) { return null; } },
  person(uid) { try { const u = this.Users.getUser(uid); return u ? [u.username || null, u.globalName || u.global_name || null, u.avatar || null] : null; } catch (e) { return null; } },
  // ---- the two things you can click that act in Discord (same as Discord's own buttons) ----
  openGC() {
    if (this.transitionTo) { try { this.transitionTo("/channels/@me/" + CONFIG.GC); return true; } catch (e) { /* try the link */ } }
    const a = document.querySelector(`a[href="/channels/@me/${CONFIG.GC}"]`); if (a) { a.click(); return true; }
    return false;
  },
  join() {   // joins the call that's already going. If your Discord doesn't show a call, it does nothing (it never starts one, so it never rings anyone)
    const c = this.call(); if (!c) return "nocall";
    if (!this.gc()) return "notin";
    if (!this.VoiceActions || !this.VoiceActions.selectVoiceChannel) return "nobutton";
    this.VoiceActions.selectVoiceChannel(CONFIG.GC); return "ok";
  },
};

/* ================================================= 4. TIME ================================================= */
const SEC = 1e3, MIN = 6e4, HOUR = 36e5, DAY = 864e5;
const snowAt = id => Number((BigInt(id) >> 22n) + 1420070400000n);   // when a Discord id was made
const ETF = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
function et(ms) { const p = {}; for (const x of ETF.formatToParts(new Date(ms))) p[x.type] = x.value; return { day: `${p.year}-${p.month}-${p.day}`, y: +p.year, mo: +p.month, d: +p.day, h: (+p.hour) % 24, mi: +p.minute, s: +p.second }; }
function etToUtc(y, mo, d, h, mi, s, ms) { for (const off of [5, 4]) { const t = Date.UTC(y, mo - 1, d, h + off, mi, s, ms), p = et(t); if (p.y === y && p.mo === mo && p.d === d && p.h === h) return t; } return Date.UTC(y, mo - 1, d, h + 5, mi, s, ms); }
const annivCache = new Map();
function anniv(start, n) {   // the n-th anniversary of a call (same New York date and time)
  if (!n) return start; const k = start + ":" + n; if (annivCache.has(k)) return annivCache.get(k);
  const p = et(start), t = etToUtc(p.y + n, p.mo, p.d, p.h, p.mi, p.s, start % 1000); annivCache.set(k, t); return t;
}
function parts(start, now) {   // years (by the calendar), days, hours, minutes, seconds. Always rounded down.
  let y = 0; while (anniv(start, y + 1) <= now) y++;
  const r = Math.max(0, now - anniv(start, y));
  return { y, d: Math.floor(r / DAY), h: Math.floor(r % DAY / HOUR), m: Math.floor(r % HOUR / MIN), s: Math.floor(r % MIN / SEC), days: Math.floor(Math.max(0, now - start) / DAY) };
}
const p2 = n => String(n).padStart(2, "0");
const clock = (start, now) => { const q = parts(start, now); return (q.y ? q.y + "y " : "") + q.d + "d " + p2(q.h) + ":" + p2(q.m) + ":" + p2(q.s); };
const dhms = ms => { const s = Math.max(0, Math.floor(ms / SEC)); return Math.floor(s / 86400) + ":" + p2(Math.floor(s % 86400 / 3600)) + ":" + p2(Math.floor(s % 3600 / 60)) + ":" + p2(s % 60); };   // 365:01:10:14
const hms = ms => { const s = Math.max(0, Math.floor(ms / SEC)); return Math.floor(s / 3600) + ":" + p2(Math.floor(s % 3600 / 60)) + ":" + p2(s % 60); };   // 8761:10:14 (like Discord on phones)
const left = ms => { const s = Math.max(0, Math.floor(ms / SEC)), d = Math.floor(s / 86400); return (d ? d + "d " : "") + p2(Math.floor(s % 86400 / 3600)) + ":" + p2(Math.floor(s % 3600 / 60)) + ":" + p2(s % 60); };
const hm = ms => { const m = Math.floor(Math.max(0, ms) / MIN); return Math.floor(m / 60).toLocaleString("en-US") + "h " + p2(m % 60) + "m"; };
const nf = n => Math.floor(n).toLocaleString("en-US");
const when = (ms, exact) => new Date(ms).toLocaleString(undefined, exact ? { dateStyle: "medium", timeStyle: "short" } : { year: "numeric", month: "short", day: "numeric" });
const exactTime = ms => { const d = new Date(ms); return d.toLocaleString(undefined, { dateStyle: "long", timeStyle: "medium" }).replace(/(\d{1,2}:\d{2}:\d{2})/, "$1." + String(d.getMilliseconds()).padStart(3, "0")); };
const ago = ms => { const s = Math.floor((Date.now() - ms) / SEC); return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + " min ago" : s < 86400 ? Math.floor(s / 3600) + " h ago" : Math.floor(s / 86400) + " days ago"; };

/* ============================================== 5. THE REPORTER ============================================== */
// Tells the BAC server what this Discord sees. Never talks to Discord.
const Reporter = {
  key: null, queue: [], dels: [], ended: null, goneAt: null, lastSent: 0, okAt: 0, status: "starting", lastMembers: "", lastPeople: "", peopleAt: 0, lastSet: "", timer: 0, soon: 0,
  init() {
    this.key = P.load("key", null);
    if (!/^[0-9a-f]{64}$/.test(this.key || "")) { this.key = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, "0")).join(""); P.save("key", this.key); }
    this.queue = P.load("queue", []); this.dels = P.load("dels", []);
  },
  schedule() { clearTimeout(this.timer); this.timer = setTimeout(() => this.send(), Discord.call() ? CONFIG.REPORT_EVERY : CONFIG.REPORT_QUIET); },
  soonish(ms = CONFIG.CHANGE_WAIT) { clearTimeout(this.soon); this.soon = setTimeout(() => this.send(), ms); },
  async send() {
    clearTimeout(this.soon);
    const now = Date.now(), gap = now - this.lastSent;
    if (gap < CONFIG.SERVER_GAP) return this.soonish(CONFIG.SERVER_GAP - gap);
    const me = Discord.me(); if (!me) return this.schedule();
    const gc = !!Discord.gc(), call = Discord.call();
    const body = { v: App.version, key: this.key, me, gc, callKnown: call !== undefined, seen: now - Discord.connectedAt > 60e3 };
    let mk = "", pk = "";
    if (gc) {
      if (call && call.msg) body.call = { msg: call.msg, in: Discord.inCall() };
      else if (call === null) { body.call = null; if (this.goneAt) body.gone = { at: this.goneAt }; }
      if (this.ended) body.ended = this.ended;
      const members = Discord.members(), ids = new Set([...members, ...(body.call ? body.call.in : []), me]), people = {};
      for (const id of ids) { const p = Discord.person(id); if (p) people[id] = p; }
      mk = members.slice().sort().join(","); pk = JSON.stringify(people);
      const stale = now - this.peopleAt > 30 * MIN;
      if (mk !== this.lastMembers || stale) body.members = members;
      if (pk !== this.lastPeople || stale) body.people = people;
      body.msgs = this.queue.slice(0, 500); body.del = this.dels.slice(0, 500);
    } else { const p = Discord.person(me); if (p) body.people = { [me]: p }; }
    this.lastSent = now;
    try {
      const r = await P.json(CONFIG.API + "/bb/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.status === 429) this.status = "waiting";
      else if (!r.ok) this.status = "error: " + (r.j.error || r.status);
      else {
        this.status = "ok"; this.okAt = now;
        if (body.msgs) this.queue.splice(0, body.msgs.length);
        if (body.del) this.dels.splice(0, body.del.length);
        if (body.ended) this.ended = null;
        if (body.members) this.lastMembers = mk;
        if (body.people) { this.lastPeople = pk; this.peopleAt = now; }
        App.onReport(r.j);
      }
    } catch (e) { this.status = "offline"; }
    P.save("queue", this.queue.slice(-2000)); P.save("dels", this.dels.slice(-2000));
    this.schedule();
  },
  listen() {
    const GC = CONFIG.GC, isGC = id => String(id || "") === GC;
    Discord.on("CONNECTION_OPEN", () => { Discord.connectedAt = Date.now(); this.soonish(5000); });
    Discord.on("MESSAGE_CREATE", e => {   // a new GC message: only its id and who sent it
      if (!isGC(e.channelId) || e.optimistic || e.isPushNotification || !e.message) return;
      const m = e.message; if (!m.id || !m.author || ![0, 19].includes(m.type)) return;
      this.queue.push([String(m.id), String(m.author.id)]); if (this.queue.length >= 100) this.soonish(1000);
    });
    Discord.on("MESSAGE_DELETE", e => { if (isGC(e.channelId) && e.id) this.dels.push(String(e.id)); });
    Discord.on("MESSAGE_DELETE_BULK", e => { if (isGC(e.channelId) && Array.isArray(e.ids)) this.dels.push(...e.ids.map(String)); });
    Discord.on("MESSAGE_UPDATE", e => {   // Discord changes the "started a call" message when the call ends: that's the exact end time
      const m = e.message; if (!m || !isGC(m.channel_id || m.channelId) || !m.call || !m.call.ended_timestamp) return;
      this.ended = { msg: String(m.id), at: Date.parse(m.call.ended_timestamp) }; this.soonish();
    });
    Discord.on("CALL_CREATE", e => { if (isGC(e.channelId)) { this.goneAt = null; this.soonish(); App.tick(); } });
    Discord.on("CALL_UPDATE", e => { if (isGC(e.channelId)) { this.soonish(); App.tick(); } });
    Discord.on("CALL_DELETE", e => { if (isGC(e.channelId)) { this.goneAt = Date.now(); this.soonish(); App.tick(); } });
    Discord.on("VOICE_STATE_UPDATES", () => { const sig = Discord.inCall().sort().join(","); if (sig !== this.lastSet) { this.lastSet = sig; this.soonish(); App.tick(); } });
  },
};

/* ============================================== 6. THE TIMERS ============================================== */
const App = {
  version: "0.2.2", status: null, serverCall: null, stats: null, statsAt: 0, tickT: 0, obs: null, obsT: 0, me: { out: false },
  callInfo() {   // the call to show: what our Discord sees first, then what the server knows
    const c = Discord.call();
    if (c && c.msg) return { msg: c.msg, start: snowAt(c.msg), end: null, live: true };
    const s = this.serverCall;
    if (s && s.msg) return { msg: s.msg, start: s.start, end: s.end || null, live: !s.end };
    return { msg: CONFIG.FIRST_CALL, start: snowAt(CONFIG.FIRST_CALL), end: null, live: true };
  },
  timerText(now = Date.now(), fmt) {   // days:hours:minutes:seconds, or fmt "hms": hours:minutes:seconds
    const c = this.callInfo(), ms = (c.live ? now : c.end) - c.start;
    return fmt === "hms" ? hms(ms) : dhms(ms);
  },
  nextText(now = Date.now()) { const m = Milestones.next(now), c = this.callInfo(); return (c.live ? "" : "The call ended. ") + (m && c.live ? `Next: ${m.name} in ${dhms(m.at - now)}` : ""); },
  async loadMe() {   // opted out? linked to a BAC account? admin?
    try { const r = await P.json(CONFIG.API + "/bb/me?key=" + Reporter.key); if (r.ok) { const was = this.me.admin; this.me = r.j; if (was !== this.me.admin) Tab.redraw(); } } catch (e) { /* later */ }
  },
  async link() {   // opens the BAC site to link this install to your BAC account, then watches for it
    const r = await P.json(CONFIG.API + "/bb/link/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key }) }).catch(() => ({ ok: false, j: {} }));
    if (!r.ok) return P.toast(r.j.error || "Couldn't start linking. Try again in a minute.", "error");
    P.open(CONFIG.SITE + "link.html#" + r.j.code);
    const t0 = Date.now(), poll = async () => { await this.loadMe(); if (this.me.linked) { P.toast("Linked to your BAC account." + (this.me.admin ? " Admin tools are in the Back And Committed tab." : ""), "success"); Tab.redraw(); return; } if (Date.now() - t0 < 10 * MIN) setTimeout(poll, 3000); };
    setTimeout(poll, 4000);
  },
  async unlink() { await P.json(CONFIG.API + "/bb/link/remove", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key }) }).catch(() => 0); await this.loadMe(); Tab.redraw(); },
  onReport(j) {
    if (!this.meAt || Date.now() - this.meAt > 10 * MIN) { this.meAt = Date.now(); this.loadMe(); }
    if (j.call) this.serverCall = j.call;
    if (typeof j.out === "boolean") this.me.out = j.out;
    if (typeof j.msv === "number" && j.msv !== Milestones.msv) Milestones.refresh();
  },
  colorCss: "",
  tierColors(now = Date.now()) {   // [left, right, text]: the gradient for how many days the call has lasted (100+, 200+, 300+...)
    const c = this.callInfo(), days = Math.floor(((c.live ? now : c.end) - c.start) / DAY), G = CONFIG.GRADIENTS;
    return G[Math.max(0, Math.min(G.length - 1, Math.floor(days / 100)))];
  },
  colors(now) {   // ...in its own small stylesheet (Discord rewrites the page's own style)
    const g = this.tierColors(now), css = `:root{--bbac-g1:${g[0]};--bbac-g2:${g[1]};--bbac-gt:${g[2]}}`;
    if (css !== this.colorCss || !document.getElementById("bd-" + NAME + "-colors") && !document.querySelector(`style[id$="${NAME}-colors"]`)) { this.colorCss = css; P.css(NAME + "-colors", css); }
  },
  tick() {   // every second: the timers, colors and milestone checks
    const now = Date.now(); this.colors(now);
    const text = this.timerText(now), h = this.timerText(now, "hms"), tip = this.nextText(now);
    for (const el of document.querySelectorAll(".bbac-timer-text")) { const t = el.dataset.fmt === "hms" ? h : text; if (el.textContent !== t) el.textContent = t; }
    for (const el of document.querySelectorAll(".bbac-timer")) el.title = tip;
    Milestones.check(now);
    Tab.tick(now);
  },
  place() {   // put the timers (and the tab) where they belong; Discord redraws often, so this runs whenever the page changes
    Spots.header(); Spots.dm(); Spots.voice(); Spots.message(); Tab.place();
  },
};
// Some people have Discord's own call timer (green, hours:minutes:seconds). Where it shows up, it stays, and BetterBAC
// adds nothing there. BetterBAC's timer (made to look like Discord's) only fills the spots where Discord has none.
// Discord's timer is found by what it says (a time like 8761:05:09), however Discord builds it. Each spot is watched, so
// if Discord's timer shows up or goes away, BetterBAC's steps aside or fills in before the screen updates.
const NATIVE = /^\d{1,7}(:\d{2}){2,3}$/;
const bare = t => String(t || "").replace(/[\u2236\uFE13\uFE55\uFF1A]/g, ":").replace(/[\s,.'\u2019\u066C\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "");
const saysTime = el => NATIVE.test(bare(el.textContent));
const Spots = {
  spots: {},   // kind: { root (the part of Discord's page), fmt, place (where ours goes if Discord's isn't there), watcher }
  seen: {},    // kind: true once Discord's own timer was found there (shown in the settings)
  make(kind, fmt, like) {
    const el = document.createElement("span"); el.className = "bbac-timer bbac-" + kind + (like ? " bbac-like " + [...like.classList].filter(c => !c.startsWith("bbac")).join(" ") : "");
    el.innerHTML = '<span class="bbac-timer-text"></span>';
    const sp = el.querySelector(".bbac-timer-text"); if (fmt) sp.dataset.fmt = fmt; sp.textContent = App.timerText(Date.now(), fmt); el.title = App.nextText();
    el.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); Tab.open(); }); return el;
  },
  natives(root, kind) {   // Discord's own call timers inside root (the smallest piece that says the whole time)
    const found = [];
    for (const el of root.querySelectorAll("*")) if (!el.closest(".bbac-timer") && saysTime(el) && ![...el.children].some(saysTime)) found.push(el);
    if (found.length) this.seen[kind] = true;
    return found;
  },
  fix(kind) {   // Discord's timer there? Then ours steps aside. If not, ours shows (once).
    const sp = this.spots[kind]; if (!sp || !sp.root.isConnected) return;
    const mine = [...sp.root.querySelectorAll(".bbac-" + kind)];
    if (this.natives(sp.root, kind).length) { for (const x of mine) x.remove(); return; }
    for (const x of mine.slice(1)) x.remove();
    if (!mine[0]) sp.place(this.make(kind, sp.fmt));
  },
  put(kind, root, fmt, place) {   // keep our timer in that part of Discord's page, and watch it for changes
    let sp = this.spots[kind];
    if (!sp || sp.root !== root) {
      this.unwatch(kind);
      for (const el of document.querySelectorAll(".bbac-" + kind)) if (!root.contains(el)) el.remove();
      sp = this.spots[kind] = { root, fmt, place, watcher: new MutationObserver(recs => { if (recs.some(r => !this.ours(r.target))) this.fix(kind); }) };
      sp.watcher.observe(root, { childList: true, subtree: true, characterData: true });
    } else { sp.fmt = fmt; sp.place = place; }
    this.fix(kind);
  },
  ours(node) { const el = node.nodeType === 1 ? node : node.parentElement; return !!(el && el.closest(".bbac-timer")); },
  unwatch(kind) { const sp = this.spots[kind]; if (sp) { sp.watcher.disconnect(); delete this.spots[kind]; } },
  drop(kind) {   // take our timer away
    this.unwatch(kind);
    for (const el of document.querySelectorAll(".bbac-" + kind)) el.remove();
  },
  unhide() {   // stop watching (and undo how older versions hid Discord's timer, in case any of it was left)
    for (const k of Object.keys(this.spots)) this.unwatch(k);
    for (const el of document.querySelectorAll("[data-bbac-hide]")) el.removeAttribute("data-bbac-hide");
    for (const el of document.querySelectorAll(".bbac-native")) el.classList.remove("bbac-native");
  },
  header() {
    const head = document.querySelector('section[aria-label="Channel header"]') || document.querySelector('[class*="chat_"] section[class*="title"]');
    if (!settings.headerTimer || !App.callInfo().live || Discord.viewing() !== CONFIG.GC || !head) return this.drop("head");
    const bar = head.querySelector('[class*="toolbar"]') || head;
    this.put("head", head, null, t => bar.prepend(t));
  },
  dm() {   // the GC's row in the DM list: on the right, in hours:minutes:seconds like Discord's own call timer
    const a = document.querySelector(`a[href="/channels/@me/${CONFIG.GC}"]`);
    if (!a || !settings.dmTimer || !App.callInfo().live) { this.drop("dm"); return; }
    const row = a.closest('li, [role="listitem"]') || a.parentElement || a;   // the whole row: Discord's timer may sit outside the link
    this.put("dm", row, "hms", t => (a.querySelector('[class*="layout"]') || a).appendChild(t));
  },
  voice() {   // under "Voice Connected" while you're in the call
    const status = document.querySelector('[class*="rtcConnectionStatus"]');
    const box = status && (status.closest('[class*="connection_"]') || status.parentElement);
    if (!settings.voiceTimer || Discord.myVoice() !== CONFIG.GC || !box) return this.drop("voice");
    const panel = box.closest("section") || box.parentElement || box;
    this.put("voice", panel, null, t => box.insertAdjacentElement("afterend", t));
  },
  message() {   // the "started a call" message itself, in hours:minutes:seconds (like Discord on phones)
    const c = App.callInfo(), li = document.getElementById(`chat-messages-${CONFIG.GC}-${c.msg}`);
    if (!settings.msgTimer || !li) return this.drop("msg");
    this.put("msg", li, "hms", t => {
      const spot = [...li.querySelectorAll("*")].find(el => /started a call/i.test(el.textContent) && ![...el.children].some(k => /started a call/i.test(k.textContent))) || li.querySelector('[class*="content"]') || li;
      spot.appendChild(t);
    });
  },
  info() {   // what the timer spots look like in your Discord (no messages, no pictures), to fix BetterBAC when Discord changes
    const a = document.querySelector(`a[href="/channels/@me/${CONFIG.GC}"]`), status = document.querySelector('[class*="rtcConnectionStatus"]');
    const parts = [["DM list", a && (a.closest('li, [role="listitem"]') || a)], ["Top bar", document.querySelector('section[aria-label="Channel header"]')],
      ["Call message", document.getElementById(`chat-messages-${CONFIG.GC}-${App.callInfo().msg}`)], ["Voice panel", status && (status.closest("section") || status.parentElement)]];
    const out = [`BetterBAC ${App.version}. Discord's own timer found: ${Object.keys(this.seen).map(k => ({ dm: "DM list", head: "top bar", msg: "call message", voice: "voice panel" })[k] || k).join(", ") || "nowhere"}.`];
    for (const [name, el] of parts) {
      if (!el) { out.push(`--- ${name}: not on screen`); continue; }
      const c = el.cloneNode(true);
      for (const x of [c, ...c.querySelectorAll("*")]) { for (const at of [...x.attributes]) if (!/^(class|role|aria-label|data-bbac-hide)$/.test(at.name)) x.removeAttribute(at.name); if (x.tagName.toLowerCase() === "svg") x.innerHTML = ""; }
      out.push(`--- ${name}:\n` + c.outerHTML.slice(0, 6000));
    }
    return out.join("\n");
  },
};

/* =============================================== 7. MILESTONES =============================================== */
const Milestones = {
  list: P.load("ms", []), msv: P.load("msv", -1), done: new Set(P.load("msDone", [])), busy: false,
  async refresh() {
    if (this.busy) return; this.busy = true;
    try {
      const r = await P.json(CONFIG.API + "/bb/status?ms=1");
      if (r.ok && Array.isArray(r.j.ms)) {
        this.list = r.j.ms.map(m => ({ id: m.id, at: m.at, e: m.e, name: m.name, note: m.note, exact: !!m.exact })).sort((a, b) => a.at - b.at);
        this.msv = r.j.msv; P.save("ms", this.list); P.save("msv", this.msv);
        App.status = r.j; if (r.j.call) App.serverCall = r.j.call;
        if (!P.load("msSeeded", false)) { for (const m of this.list) if (m.at <= Date.now() - DAY) this.done.add(String(m.id)); P.save("msDone", [...this.done]); P.save("msSeeded", true); }   // (old ones don't pop up on install)
      }
    } catch (e) { /* try again later */ }
    this.busy = false;
  },
  next(now) { return this.list.find(m => m.at > now) || null; },
  last(now) { let l = null; for (const m of this.list) if (m.at <= now) l = m; return l; },
  check(now) {
    if (!settings.milestones) return;
    for (const m of this.list) {
      if (m.at > now || now - m.at > DAY || this.done.has(String(m.id))) continue;
      this.done.add(String(m.id)); P.save("msDone", [...this.done]);
      celebrate(m, now - m.at > 2 * MIN);
    }
  },
};
function celebrate(m, late) {   // the popup, confetti and chime
  const box = document.createElement("div"); box.className = "bbac-pop";
  box.innerHTML = `<div><b class="bbac-pop-t"></b><div class="bbac-pop-n"></div></div><button class="bbac-pop-x" aria-label="Close">✕</button>`;
  box.querySelector(".bbac-pop-t").textContent = "The call hit " + m.name;
  box.querySelector(".bbac-pop-n").textContent = [m.note, late ? ago(m.at) : ""].filter(Boolean).join(" · ");
  const bye = () => { box.classList.add("bye"); setTimeout(() => box.remove(), 400); };
  box.querySelector(".bbac-pop-x").onclick = bye; box.addEventListener("click", e => { if (e.target === box) Tab.open(); });
  document.body.appendChild(box); setTimeout(bye, 12000);
  if (settings.confetti && !matchMedia("(prefers-reduced-motion: reduce)").matches) confetti(4500);
  if (settings.chime) chime();
}
function confetti(ms) {
  const cv = document.createElement("canvas"); cv.className = "bbac-confetti"; document.body.appendChild(cv);
  const cx = cv.getContext("2d"), d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.scale(d, d);
  const cols = ["#ff5fd2", "#ffd84a", "#6a6cff", "#3ddc97", "#ff7a3d", "#D9FFFF", "#b07aff"], bits = [];
  for (let i = 0; i < 160; i++) bits.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .5, vx: (Math.random() - .5) * 80, vy: 80 + Math.random() * 160, r: Math.random() * 6, vr: (Math.random() - .5) * 8, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: cols[i % cols.length] });
  const t0 = performance.now(); let last = t0;
  (function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t; cx.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.fillStyle = b.c; cx.globalAlpha = Math.max(0, 1 - (t - t0) / ms * .6); cx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); cx.restore(); }
    if (t - t0 < ms) requestAnimationFrame(frame); else cv.remove();
  })(t0);
}
function chime() {   // a little rising chime, made here (no sound files)
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)(), t = A.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0, t + i * .11); g.gain.linearRampToValueAtTime(.16, t + i * .11 + .02); g.gain.exponentialRampToValueAtTime(.0001, t + i * .11 + .6); o.connect(g).connect(A.destination); o.start(t + i * .11); o.stop(t + i * .11 + .65); });
    setTimeout(() => A.close(), 1500);
  } catch (e) { /* no sound */ }
}

/* ======================================== 8. THE BACK AND COMMITTED TAB ======================================== */
// The item under Quests opens a page with the stats page (StatsUI) inside it. StatsUI only needs a way to ask the BAC server for
// data and a few answers about Discord (env), so the BAC website shows the same page on its tracker.

// Badges. [id, family, label, how you get it, test]. Only the best one of each family shows next to a name.
const BADGES = [
  ["h10", "h", "10 hours", "10 hours in the call", p => p.t >= 10 * HOUR],
  ["h100", "h", "100-hour club", "100 hours in the call", p => p.t >= 100 * HOUR],
  ["h500", "h", "500 hours", "500 hours in the call", p => p.t >= 500 * HOUR],
  ["h1000", "h", "1,000 hours", "1,000 hours in the call", p => p.t >= 1000 * HOUR],
  ["h5000", "h", "5,000 hours", "5,000 hours in the call", p => p.t >= 5000 * HOUR],
  ["s7", "s", "7-day streak", "In the call 7 days in a row", p => p.st >= 7],
  ["s30", "s", "30-day streak", "In the call 30 days in a row", p => p.st >= 30],
  ["s100", "s", "100-day streak", "In the call 100 days in a row", p => p.st >= 100],
  ["s365", "s", "365-day streak", "In the call every day for a year", p => p.st >= 365],
  ["l12", "l", "12-hour session", "12 hours in the call without leaving", p => p.bs >= 12 * HOUR],
  ["l24", "l", "24-hour session", "24 hours in the call without leaving", p => p.bs >= 24 * HOUR],
  ["l72", "l", "72-hour session", "72 hours in the call without leaving", p => p.bs >= 72 * HOUR],
  ["m1k", "m", "1,000 messages", "1,000 messages in the GC", p => p.ms >= 1000],
  ["m10k", "m", "10,000 messages", "10,000 messages in the GC", p => p.ms >= 10000],
  ["m50k", "m", "50,000 messages", "50,000 messages in the GC", p => p.ms >= 50000],
  ["owl", "o", "Night owl", "50 hours in the call between midnight and 6 AM", p => p.nt >= 50 * HOUR],
  ["crowd", "c", "Record crowd", "In the call when it had its most people at once", p => p.crowd],
  ["bb", "b", "BetterBAC", "Has BetterBAC", p => p.p],
];
const HOUR_STEPS = [10, 50, 100, 250, 500, 1000, 2000, 5000, 10000], MSG_STEPS = [1000, 5000, 10000, 25000, 50000, 100000];
function badgesOf(p, all) {   // every badge someone has (all) or just the best of each family
  const got = BADGES.filter(b => { try { return b[4](p); } catch (e) { return false; } });
  if (all) return got;
  const best = new Map(); for (const b of got) best.set(b[1], b); return [...best.values()];
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hexRgb = h => { const n = parseInt(String(h).replace("#", ""), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const hourName = h => (h % 12 || 12) + (h < 12 ? " AM" : " PM");
const dayName = (day, long) => { const [y, m, d] = day.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString(undefined, long ? { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" } : { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }); };

const StatsUI = {
  mount(root, env) {
    const ui = { root, env, stats: null, board: "time", year: null, t0: 0 };
    root.classList.add("bbs");
    root.innerHTML = `
      <section class="bbs-card bbs-hero">
        <div class="bbs-day"></div>
        <div class="bbs-units"><div><b data-u="y">0</b><span>years</span></div><div><b data-u="d">0</b><span>days</span></div><div><b data-u="h">00</b><span>hours</span></div><div><b data-u="m">00</b><span>minutes</span></div><div><b data-u="s">00</b><span>seconds</span></div></div>
        <div class="bbs-or"></div><div class="bbs-started"></div>
        <div class="bbs-next"><div class="bbs-next-t"></div><div class="bbs-bar"><i></i></div><div class="bbs-row"><span class="bbs-next-a"></span><span class="bbs-next-b"></span></div></div>
        <div class="bbs-btns"></div><div class="bbs-last"></div>
      </section>
      <section class="bbs-card bbs-add" hidden></section>
      <section class="bbs-card"><h2>In the call now</h2><div class="bbs-now"><div class="bbs-muted">Loading…</div></div></section>
      <section class="bbs-card"><h2>Today</h2><div class="bbs-today"><div class="bbs-muted">Loading…</div></div></section>
      <section class="bbs-card"><h2>Leaderboards</h2><div class="bbs-tabs" data-k="board"></div><ol class="bbs-lb"><li class="bbs-muted">Loading…</li></ol></section>
      <section class="bbs-card"><h2>The year</h2><div class="bbs-heat"></div><div class="bbs-dayinfo"></div></section>
      <section class="bbs-card"><h2>Hall of fame</h2><div class="bbs-fame"></div></section>
      <section class="bbs-card"><h2>Milestones</h2><ol class="bbs-ms"></ol></section>
      <section class="bbs-card"><h2>Activity</h2><ol class="bbs-feed"></ol></section>
      <section class="bbs-card bbs-admin" hidden></section>
      <section class="bbs-card"><h2>Links</h2><div class="bbs-links"></div><div class="bbs-foot"></div></section>
      <div class="bbs-tip" hidden></div>
      <div class="bbs-modal" hidden><div class="bbs-modal-box"><button class="bbs-x" aria-label="Close">✕</button><div class="bbs-modal-body"></div></div></div>`;
    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const tip = root.querySelector(".bbs-tip");   // hover anything with data-tip and it says what it is, next to the mouse
    root.addEventListener("mousemove", e => {
      const t = e.target.closest && e.target.closest("[data-tip]");
      if (!t || !t.dataset.tip) { tip.hidden = true; return; }
      if (tip.textContent !== t.dataset.tip) tip.textContent = t.dataset.tip;
      tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY - h - 12;
      if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y < 8) y = e.clientY + 18;
      tip.style.transform = `translate(${Math.max(8, x)}px,${y}px)`;
    });
    root.addEventListener("mouseleave", () => { tip.hidden = true; });
    const api = (path, body) => env.api(path, body);
    const people = () => (ui.stats && ui.stats.people) || {};
    const sday = () => (ui.stats && ui.stats.day) || et(Date.now()).day;   // today's New York date
    const who = uid => {   // a name and picture for someone
      const s = people()[uid], d = env.who ? env.who(uid) : null;
      const name = (s && s.n) || (d && (d[1] || d[0])) || "someone";
      let pic = s && s.a; if (!pic && d && d[2]) pic = `https://cdn.discordapp.com/avatars/${uid}/${d[2]}.png?size=64`;
      if (!pic) { try { pic = `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(uid) >> 22n) % 6n)}.png`; } catch (e) { pic = ""; } }
      return { name, pic, user: (s && s.u) || (d && d[0]) || "", plugin: !!(s && s.p) };
    };
    const call = () => { const c = env.call ? env.call(ui.stats) : null; if (c) return c; const s = ui.stats && ui.stats.call; return s ? { msg: s.msg, start: s.start, end: s.end, live: !s.end } : { msg: CONFIG.FIRST_CALL, start: snowAt(CONFIG.FIRST_CALL), end: null, live: true }; };
    const liveSet = () => { const l = env.inCall ? env.inCall() : null; return new Set(l || ((ui.stats && ui.stats.inNow) || []).map(x => x[0])); };
    const person = uid => {   // numbers for badges and profiles, from the leaderboards
      const s = people()[uid] || {}, rec = ui.stats && ui.stats.rec;
      return { uid, t: s.t || 0, nt: s.nt || 0, ms: s.ms || 0, bs: s.bs || 0, st: s.st || 0, cs: s.cs || 0, d: s.d || 0, f: s.f || null, p: !!s.p, crowd: !!(rec && rec.peak && rec.peak.list.includes(uid)) };
    };
    const badgeHtml = (list, big) => list.map(b => `<span class="bbs-badge${big ? " big" : ""}" data-tip="${esc(b[3])}">${esc(b[2])}</span>`).join("");
    const avatar = (uid, cls = "") => `<img class="bbs-av ${cls}" src="${esc(who(uid).pic)}" alt="" loading="lazy">`;
    const nameLink = uid => `<button class="bbs-who" data-p="${esc(uid)}">${esc(who(uid).name)}</button>`;

    /* ---- the clock ---- */
    function drawButtons() {
      const box = $(".bbs-btns"); box.innerHTML = "";
      for (const b of (env.buttons ? env.buttons() : [])) { const x = document.createElement("button"); x.className = "bbs-btn" + (b.go ? " go" : ""); x.textContent = b.label; x.onclick = e => b.onClick(e, x); box.appendChild(x); }
      const card = document.createElement("button"); card.className = "bbs-btn"; card.textContent = "Copy card"; card.onclick = () => copyCard(null); box.appendChild(card);
    }
    function tickHero(now) {
      const c = call(), to = c.live ? now : c.end, q = parts(c.start, to), ms = Math.max(0, to - c.start);
      $(".bbs-day").textContent = c.live ? "Day " + q.days.toLocaleString("en-US") : "The call ended";
      const u = { y: q.y, d: q.d, h: p2(q.h), m: p2(q.m), s: p2(q.s) };
      for (const el of $$(".bbs-units [data-u]")) { const t = String(u[el.dataset.u]); if (el.textContent !== t) el.textContent = t; }
      const wk = Math.floor(ms / (7 * DAY)), wd = Math.floor(ms % (7 * DAY) / DAY);
      $(".bbs-or").innerHTML = [[wk, wk === 1 ? "week" : "weeks", wd ? ` ${wd} ${wd === 1 ? "day" : "days"}` : ""], [ms / DAY, "days"], [ms / HOUR, "hours"], [ms / MIN, "minutes"], [ms / SEC, "seconds"]].map(([n, l, x]) => `<span><b>${nf(n)}</b> ${l}${x || ""}</span>`).join("");
      $(".bbs-started").textContent = "Started " + exactTime(c.start) + (c.live ? "" : " · ended " + exactTime(c.end));
      const list = msList(), m = list.find(x => x.at > now);
      const nt = $(".bbs-next");
      if (m && c.live) {
        nt.hidden = false; const pc = Math.min(100, Math.max(0, (now - c.start) / (m.at - c.start) * 100));   // from 0 (the start of the call)
        $(".bbs-next-t").textContent = `Next: ${m.name} in ${dhms(m.at - now)}`;
        $(".bbs-bar i").style.width = Math.floor(pc * 100) / 100 + "%";
        $(".bbs-next-a").textContent = "0";
        $(".bbs-next-b").textContent = (Math.floor(pc * 10) / 10).toFixed(1) + "% · " + when(m.at, m.exact);
      } else nt.hidden = true;
      const s = ui.stats;
      $(".bbs-last").textContent = env.lastChecked && s && s.last ? "Last checked " + ago(s.last) : "";
    }
    const msList = () => ((ui.stats && ui.stats.ms) || []).map(m => ({ id: m[0], at: m[1], name: m[3], note: m[4], exact: !!m[5] }));

    /* ---- who's in the call, and today ---- */
    function drawNow() {
      const box = $(".bbs-now"), s = ui.stats, starts = new Map(((s && s.inNow) || []).map(x => [x[0], x[1]]));
      const ids = [...liveSet()];
      if (!call().live) { box.innerHTML = '<div class="bbs-muted">The call ended.</div>'; return; }
      if (!ids.length) { box.innerHTML = '<div class="bbs-muted">Nobody right now.</div>'; return; }
      box.innerHTML = ids.map(uid => `<div class="bbs-person" data-p="${esc(uid)}">${avatar(uid)}<div><b>${esc(who(uid).name)}</b><span class="bbs-sess" data-start="${starts.get(uid) || ""}">${starts.get(uid) ? "" : "just joined"}</span></div></div>`).join("");
    }
    function drawToday() {
      const box = $(".bbs-today"), s = ui.stats; if (!s) return;
      const h = s.heat.find(x => x[0] === sday()) || [sday(), 0, 0, 0, 0], hours = new Map((s.today.hours || []).map(x => [x[0], x[1]]));
      let bh = -1, bv = 0; for (const [k, v] of hours) if (v > bv) { bv = v; bh = k; }
      const mx = Math.max(1, ...hours.values()), rows = s.today.time.slice(0, 12), nowH = et(Date.now()).h;
      box.innerHTML = `<div class="bbs-chips"><span><b data-live="pms">${hms(h[1])}</b> in the call, everyone together</span>${(s.dayPeaks || []).some(x => x[0] === sday() && x[3].length) ? `<span class="bbs-peak" data-peak="today" data-tip="Click to see who was in"><b>${h[2] || 0}</b> most at once</span>` : `<span><b>${h[2] || 0}</b> most at once</span>`}<span><b>${nf(h[3] || 0)}</b> messages</span>${bh >= 0 ? `<span>busiest hour <b>${hourName(bh)}</b></span>` : ""}</div>
        <div class="bbs-hours">${Array.from({ length: 24 }, (_, i) => `<i${i > nowH ? ' class="later"' : ""} style="height:${Math.max(2, Math.round((hours.get(i) || 0) / mx * 40))}px" data-tip="${hourName(i)} to ${hourName((i + 1) % 24)} · ${i > nowH ? "later today" : hms(hours.get(i) || 0) + " in the call, everyone together"}"></i>`).join("")}</div>
        ${rows.length ? `<ol class="bbs-mini">${rows.map(([uid, ms]) => { const m = (s.today.msgs.find(x => x[0] === uid) || [0, 0])[1]; return `<li data-p="${esc(uid)}">${avatar(uid)}<span class="bbs-name">${esc(who(uid).name)}</span><span class="bbs-val" data-uid="${esc(uid)}" data-base="${ms}">${hms(ms)}</span><span class="bbs-val2">${nf(m)} msgs</span></li>`; }).join("")}</ol>` : '<div class="bbs-muted">Nobody yet today.</div>'}`;
    }

    /* ---- leaderboards ---- */
    const BOARDS = [["time", "Call time"], ["week", "This week"], ["long", "Longest session"], ["msgs", "Messages"], ["weekMsgs", "Messages this week"], ["streak", "Streaks"]];
    function drawBoard() {
      $(".bbs-tabs").innerHTML = BOARDS.map(([k, l]) => `<button data-board="${k}" class="${k === ui.board ? "on" : ""}">${l}</button>`).join("");
      const ol = $(".bbs-lb"), s = ui.stats;
      if (!s) { ol.innerHTML = '<li class="bbs-muted">Couldn\'t reach the BAC server. Trying again soon.</li>'; return; }
      const list = (s.lb && s.lb[ui.board]) || [];
      if (!list.length) { ol.innerHTML = '<li class="bbs-muted">Nothing here yet.</li>'; return; }
      const timeBoard = ["time", "week", "long"].includes(ui.board), me = env.me ? env.me() : null;
      const fmt = { msgs: v => nf(v) + " msgs", weekMsgs: v => nf(v) + " msgs", streak: v => v + (v === 1 ? " day" : " days") }[ui.board] || (v => hms(v));
      ol.innerHTML = list.slice(0, 50).map((x, i) => `<li data-p="${esc(x[0])}" class="${x[0] === me ? "me" : ""}"><span class="bbs-rank">#${i + 1}</span>${avatar(x[0])}<span class="bbs-name">${esc(who(x[0]).name)}${who(x[0]).plugin ? '<i class="bbs-has" title="Has BetterBAC"></i>' : ""}<span class="bbs-bl">${badgeHtml(badgesOf(person(x[0])).filter(b => b[1] !== "b").slice(0, 3))}</span></span><span class="bbs-val"${timeBoard ? ` data-uid="${esc(x[0])}" data-base="${x[1]}" data-kind="${ui.board}"` : ""}>${fmt(x[1])}</span></li>`).join("");
      tickTimes(Date.now());
    }
    function tickTimes(now) {   // call time keeps counting for whoever's in the call: the server's number + the time since it was counted
      const s = ui.stats; if (!s || !call().live) return;
      const live = liveSet(), ref = s.proc || s.at, starts = new Map((s.inNow || []).map(x => [x[0], x[1]]));
      for (const el of $$("[data-base]")) {
        const uid = el.dataset.uid; if (uid && !live.has(uid)) continue;
        let v = +el.dataset.base + Math.max(0, now - ref);
        if (el.dataset.kind === "long") { const st = starts.get(uid); v = st ? Math.max(+el.dataset.base, now - st) : +el.dataset.base; }
        if (el.dataset.live === "pms") continue;
        const t = hms(v); if (el.textContent !== t) el.textContent = t;
      }
      const pms = $('[data-live="pms"]'); if (pms) { const h = s.heat.find(x => x[0] === sday()); pms.textContent = hms((h ? h[1] : 0) + live.size * Math.max(0, now - ref)); }
      for (const el of $$(".bbs-sess[data-start]")) { const st = +el.dataset.start; if (st) el.textContent = "in for " + hms(now - st); }
    }

    /* ---- the year: a square for every day, darker = more time in the call ---- */
    function heatGrid(values, year, fmt, onDay, color) {
      const [r, g, b] = hexRgb(color), today = et(Date.now()).day;
      const first = new Date(Date.UTC(year, 0, 1)), start = new Date(first); start.setUTCDate(1 - first.getUTCDay());
      const last = new Date(Date.UTC(year, 11, 31)), max = Math.max(1, ...values.values());
      let html = '<div class="bbs-hm"><div class="bbs-hm-days"><span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span></div><div class="bbs-hm-grid">', month = -1, months = "";
      for (let w = 0, d = new Date(start); d <= last; w++) {
        html += '<div class="bbs-hm-col">';
        for (let i = 0; i < 7; i++, d.setUTCDate(d.getUTCDate() + 1)) {
          const key = d.toISOString().slice(0, 10), inYear = d.getUTCFullYear() === year;
          if (inYear && d.getUTCDate() <= 7 && i === 0 && d.getUTCMonth() !== month) { month = d.getUTCMonth(); months += `<span style="grid-column:${w + 1}">${d.toLocaleDateString(undefined, { month: "short", timeZone: "UTC" })}</span>`; }
          if (!inYear) { html += '<i class="x"></i>'; continue; }
          const v = values.get(key) || 0, lv = v ? Math.min(4, 1 + Math.floor(v / max * 3.999)) : 0;
          html += `<i data-day="${key}" class="${key === today ? "t" : ""}${key > today ? " f" : ""}" style="${lv ? `background:rgba(${r},${g},${b},${[0, .3, .5, .75, 1][lv]})` : ""}" data-tip="${esc(dayName(key))}${v ? " · " + esc(fmt(v)) : key > today ? "" : " · nothing"}"></i>`;
        }
        html += "</div>";
      }
      const el = document.createElement("div"); el.innerHTML = html + `</div><div class="bbs-hm-months">${months}</div></div>`;
      el.querySelector(".bbs-hm-months").style.gridTemplateColumns = `repeat(${el.querySelectorAll(".bbs-hm-col").length}, 14px)`;
      el.addEventListener("click", e => { const c = e.target.closest("[data-day]"); if (c) onDay(c.dataset.day); });
      return el;
    }
    function drawHeat() {
      const s = ui.stats, box = $(".bbs-heat"); if (!s) return;
      const values = new Map(s.heat.map(h => [h[0], h[1]])), years = [...new Set([...values.keys()].map(d => +d.slice(0, 4)).concat([+sday().slice(0, 4)]))].sort();
      if (!ui.year || !years.includes(ui.year)) ui.year = +sday().slice(0, 4);
      box.innerHTML = (years.length > 1 ? `<div class="bbs-tabs">${years.map(y => `<button data-year="${y}" class="${y === ui.year ? "on" : ""}">${y}</button>`).join("")}</div>` : "") + '<div class="bbs-muted bbs-hint">Everyone\'s time in the call together, each day. Click a day for who was in.</div>';
      box.appendChild(heatGrid(values, ui.year, v => hms(v) + " in the call", openDay, "#5865F2"));
    }
    async function openDay(day) {
      const box = $(".bbs-dayinfo"); box.innerHTML = '<div class="bbs-muted">Loading…</div>';
      const r = await api("/bb/day?day=" + day).catch(() => ({ ok: false }));
      if (!r.ok) { box.innerHTML = '<div class="bbs-muted">Couldn\'t load that day.</div>'; return; }
      const d = r.j; let bh = -1, bv = 0; for (const [h, v] of d.hours) if (v > bv) { bv = v; bh = h; }
      ui.dayPeak = d.peak ? Object.assign({ day }, d.peak) : null;
      box.innerHTML = `<div class="bbs-dayh"><b>${esc(dayName(day, true))}</b><button class="bbs-btn sm" data-close-day>Close</button></div>
        <div class="bbs-chips"><span><b>${hms(d.pms)}</b> in the call, everyone together</span>${d.peak && d.peak.list.length ? `<span class="bbs-peak" data-peak="day" data-tip="Click to see who was in"><b>${d.peak.n}</b> most at once</span>` : `<span><b>${d.peak ? d.peak.n : 0}</b> most at once</span>`}<span><b>${nf(d.msgs)}</b> messages</span>${bh >= 0 ? `<span>busiest hour <b>${hourName(bh)}</b></span>` : ""}${d.covered < 23 * HOUR && day < sday() ? `<span class="bbs-muted">BetterBAC watched ${hms(d.covered)} of it</span>` : ""}</div>
        ${d.peak && d.peak.list.length ? `<div class="bbs-muted">Most at once: ${d.peak.list.map(nameLink).join(", ")}</div>` : ""}
        ${d.people.length ? `<ol class="bbs-mini">${d.people.map(([uid, ms, m]) => `<li data-p="${esc(uid)}">${avatar(uid)}<span class="bbs-name">${esc(who(uid).name)}</span><span class="bbs-val">${hms(ms)}</span><span class="bbs-val2">${nf(m)} msgs</span></li>`).join("")}</ol>` : '<div class="bbs-muted">Nobody was counted that day.</div>'}`;
    }

    /* ---- hall of fame, milestones, activity ---- */
    function drawFame() {
      const s = ui.stats, box = $(".bbs-fame"); if (!s) return;
      const r = s.rec || {}, items = [];
      if (r.long) items.push(["Longest session", hms(r.long.ms), [r.long.uid], (r.long.end ? "" : "still going · ") + "started " + when(r.long.start, true)]);
      if (r.peak) items.push(["Most people at once", r.peak.n + " people", r.peak.list, when(r.peak.at, true) + " · click to see who", "rec"]);
      if (r.msgDay) items.push(["Most messages in one day", nf(r.msgDay.n), [r.msgDay.uid], dayName(r.msgDay.day)]);
      const st = Object.entries(people()).filter(([, p]) => p.st > 0), top = Math.max(0, ...st.map(([, p]) => p.st)), tied = st.filter(([, p]) => p.st === top).map(([u]) => u);
      if (top && tied.length <= 5) items.push(["Longest streak", top + (top === 1 ? " day" : " days"), tied, tied.length > 1 ? "days in a row in the call (tied)" : "days in a row in the call"]);   // (while more than 5 share it, it isn't shown: that'd be everyone)
      box.innerHTML = items.length ? items.map(([t, v, list, note, peak]) => `<div class="bbs-fame-i${peak ? " bbs-peak" : ""}"${peak ? ` data-peak="${peak}" data-tip="Click to see who was in"` : ""}><div class="bbs-muted">${esc(t)}</div><b class="bbs-fame-v">${esc(v)}</b><div class="bbs-fame-who">${(peak ? list.slice(0, 6) : list).map(uid => `<span data-p="${esc(uid)}">${avatar(uid, "sm")}${esc(who(uid).name)}</span>`).join("")}${peak && list.length > 6 ? `<span>+${list.length - 6} more</span>` : ""}</div><div class="bbs-muted">${esc(note)}</div></div>`).join("") : '<div class="bbs-muted">Nothing yet.</div>';
    }
    function drawMs() {
      const ol = $(".bbs-ms"), now = Date.now(), list = msList(); if (!ui.stats) return;
      const next = list.find(m => m.at > now);
      ol.innerHTML = list.map(m => { const done = m.at <= now; return `<li class="${done ? "done" : ""}${m === next ? " nxt" : ""}"><span class="bbs-name">${esc(m.name)}${m.note ? `<small>${esc(m.note)}</small>` : ""}</span><span class="bbs-val2">${done ? "Reached " + esc(when(m.at, m.exact)) : `${esc(when(m.at, m.exact))} · in <span data-at="${m.at}">${dhms(m.at - now)}</span>`}</span></li>`; }).join("") || '<li class="bbs-muted">No milestones.</li>';
    }
    function feedText(kind, uid, d) {
      const n = uid ? nameLink(uid) : "";
      if (kind === "ms") return `The call hit ${esc(d && d.name)}`;
      if (kind === "peak") return `New record: ${d.n} people in the call at once` + (d.list && d.list.length ? ` (${d.list.map(nameLink).join(", ")})` : "");
      if (kind === "hours") return `${n} passed ${nf(d.n)} hours in the call`;
      if (kind === "streak") return `${n} is on a ${d.n}-day streak`;
      if (kind === "first") return `${n} joined the call for the first time`;
      if (kind === "newcall") return "A new call started";
      if (kind === "end") return `The call ended after ${dhms(d && d.ms)}`;
      return esc(kind);
    }
    function drawFeed() {
      const s = ui.stats, ol = $(".bbs-feed"); if (!s) return;
      const admin = env.admin && env.admin();
      ol.innerHTML = s.feed.length ? s.feed.map(([id, at, kind, uid, d]) => `<li><span>${feedText(kind, uid, d || {})}</span><span class="bbs-val2">${esc(ago(at))}${admin && typeof id === "number" ? ` <button class="bbs-btn sm" data-hide="${id}">Hide</button>` : ""}</span></li>`).join("") : '<li class="bbs-muted">Nothing yet.</li>';
    }
    function drawLinks() {
      const L = [["BAC site", ""], ["Tracker", "tracker.html"], ["Keep the Call Alive", "call.html"], ["BACopoly", "bacopoly.html"], ["BACLife", "life.html"], ["BACemon", "bacemon.html"], ["BetterBAC page", "betterbac.html"]];
      $(".bbs-links").innerHTML = L.map(([t, p]) => `<button class="bbs-btn" data-open="${esc(p)}">${esc(t)}</button>`).join("");
      $(".bbs-foot").innerHTML = env.foot ? env.foot() : "";
    }

    /* ---- the join requests (people in the GC see them) ---- */
    function drawAdd(list) {
      const box = $(".bbs-add");
      if (!list || !list.length) { box.hidden = true; return; }
      box.hidden = false;
      box.innerHTML = "<h2>Want to join the GC</h2>" + list.map(a => `<div class="bbs-person wide">${avatar(a.uid)}<div><b>${esc(a.name || who(a.uid).name)}</b><span class="bbs-muted">asked ${esc(ago(a.at))} · add them the normal way (you need to be Discord friends)</span></div><button class="bbs-btn go sm" data-add="${esc(a.uid)}" data-st="done">Added</button><button class="bbs-btn sm" data-add="${esc(a.uid)}" data-st="no">Dismiss</button></div>`).join("");
    }

    /* ---- profiles, compare ---- */
    function openPeak(kind) {   // everyone who was in the call at a most-people-at-once moment
      const s = ui.stats || {}; let pk = null, what = "";
      if (kind === "rec") { pk = s.rec && s.rec.peak; what = "The most people ever in the call at once"; }
      else if (kind === "today") { const d = (s.dayPeaks || []).find(x => x[0] === sday()); pk = d && { n: d[1], at: d[2], list: d[3] }; what = "The most people in the call at once today"; }
      else if (kind === "day" && ui.dayPeak) { pk = ui.dayPeak; what = "The most people in the call at once on " + dayName(ui.dayPeak.day, true); }
      if (!pk || !pk.list) return;
      const gone = pk.n - pk.list.length;
      modal(`<h2>${nf(pk.n)} ${pk.n === 1 ? "person" : "people"} in the call</h2><div class="bbs-muted">${esc(what)}, at ${esc(kind === "rec" ? when(pk.at, true) : new Date(pk.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }))}</div>
        <ol class="bbs-mini bbs-peaklist">${pk.list.map(uid => `<li data-p="${esc(uid)}">${avatar(uid)}<span class="bbs-name">${esc(who(uid).name)}</span><span class="bbs-val2">${esc(who(uid).user ? "@" + who(uid).user : "")}</span></li>`).join("")}</ol>
        ${gone > 0 ? `<div class="bbs-muted">And ${gone} more who ${gone === 1 ? "isn't" : "aren't"} on the leaderboards.</div>` : ""}`);
    }
    const modal = html => { $(".bbs-modal-body").innerHTML = html; $(".bbs-modal").hidden = false; $(".bbs-modal-box").scrollTop = 0; };
    const closeModal = () => { $(".bbs-modal").hidden = true; };
    async function openProfile(uid) {
      modal('<div class="bbs-muted">Loading…</div>');
      const r = await api("/bb/person?uid=" + uid).catch(() => ({ ok: false }));
      if (!r.ok) return modal('<div class="bbs-muted">Couldn\'t load that profile.</div>');
      const d = r.j; if (d.out) return modal('<div class="bbs-muted">This person isn\'t on the leaderboards.</div>');
      ui.profile = d;
      const s = ui.stats, pp = Object.assign(person(d.uid), { t: d.tms, nt: d.tnight, ms: d.msgs, bs: d.best, st: d.bestStreak, p: d.plugin });
      const rank = k => { const l = (s && s.lb[k]) || [], i = l.findIndex(x => x[0] === d.uid); return i >= 0 ? `#${i + 1} of ${l.length}` : "-"; };
      const week = ((s && s.lb.week) || []).find(x => x[0] === d.uid);
      const today = sday();
      let recent = 0, recentM = 0; for (let i = 0; i < 14; i++) { const k = addDay(today, -i), row = d.days.find(x => x[0] === k); if (row) { recent += row[1]; recentM += row[3]; } }
      const pace = recent / 14, paceM = recentM / 14, lines = [];
      const nh = HOUR_STEPS.find(h => h * HOUR > d.tms); if (nh && pace > 0) lines.push(`${nf(nh)} hours on ${when(Date.now() + (nh * HOUR - d.tms) / pace * DAY)}`);
      const nm = MSG_STEPS.find(m => m > d.msgs); if (nm && paceM > 0) lines.push(`${nf(nm)} messages on ${when(Date.now() + (nm - d.msgs) / paceM * DAY)}`);
      const w = who(d.uid), all = badgesOf(pp, true);
      const years = [...new Set(d.days.map(x => +x[0].slice(0, 4)).concat([+today.slice(0, 4)]))].sort();
      modal(`<div class="bbs-prof"><img class="bbs-av big" src="${esc(d.a || w.pic)}" alt=""><div><h2>${esc(d.n || w.name)}</h2><div class="bbs-muted">${w.user ? "@" + esc(w.user) : ""}${d.plugin ? " · has BetterBAC" : ""}${d.merged.length ? ` · includes ${d.merged.length} older ${d.merged.length === 1 ? "account" : "accounts"}` : ""}</div><div class="bbs-bl">${badgeHtml(all, true) || '<span class="bbs-muted">No badges yet</span>'}</div></div></div>
        <div class="bbs-grid">
          <div><span>Call time</span><b data-uid="${esc(d.uid)}" data-base="${d.tms}">${hms(d.tms)}</b><small>${rank("time")}</small></div>
          <div><span>This week</span><b data-uid="${esc(d.uid)}" data-base="${week ? week[1] : 0}">${hms(week ? week[1] : 0)}</b><small>${rank("week")}</small></div>
          <div><span>Messages</span><b>${nf(d.msgs)}</b><small>${rank("msgs")}</small></div>
          <div><span>Longest session</span><b>${hms(d.best)}</b><small>${rank("long")}</small></div>
          <div><span>Streak now</span><b>${d.streak} ${d.streak === 1 ? "day" : "days"}</b><small>best ${d.bestStreak}</small></div>
          <div><span>Days in the call</span><b>${nf(d.days.filter(x => x[1] > 0).length)}</b><small>since ${d.first && isFinite(d.first) ? esc(when(d.first)) : "-"}</small></div>
        </div>
        ${lines.length ? `<p class="bbs-muted">At this pace (${hms(pace)} a day over the last 2 weeks): ${lines.map(esc).join(", ")}.</p>` : ""}
        <h3>Every day</h3>${years.length > 1 ? `<div class="bbs-tabs">${years.map(y => `<button data-pyear="${y}" class="${y === +today.slice(0, 4) ? "on" : ""}">${y}</button>`).join("")}</div>` : ""}<div class="bbs-pheat"></div><div class="bbs-pday bbs-muted"></div>
        ${d.sessions.length ? `<h3>Longest sessions</h3><ol class="bbs-mini">${d.sessions.slice(0, 5).map(x => `<li><span class="bbs-name">${esc(when(x[0], true))}</span><span class="bbs-val">${hms(x[2])}</span></li>`).join("")}</ol>` : ""}
        <div class="bbs-btns left"><button class="bbs-btn go" data-pcard>Copy card</button><select class="bbs-sel" data-cmp><option value="">Compare with…</option>${Object.keys(people()).filter(u => u !== d.uid).sort((a, b) => who(a).name.localeCompare(who(b).name)).map(u => `<option value="${esc(u)}">${esc(who(u).name)}</option>`).join("")}</select></div>`);
      drawPHeat(+today.slice(0, 4));
      tickTimes(Date.now());
    }
    function drawPHeat(year) {
      const d = ui.profile, box = $(".bbs-pheat"); if (!d || !box) return;
      const days = new Map(d.days.map(x => [x[0], x[1]]));
      box.innerHTML = ""; box.appendChild(heatGrid(days, year, v => hms(v), day => { const row = d.days.find(x => x[0] === day); $(".bbs-pday").textContent = dayName(day, true) + ": " + (row ? `${hms(row[1])} in the call, ${nf(row[3])} messages` : "not in the call"); }, "#5865F2"));
      for (const b of $$("[data-pyear]")) b.classList.toggle("on", +b.dataset.pyear === year);
    }
    async function openCompare(a, b) {
      modal('<div class="bbs-muted">Loading…</div>');
      const [ra, rb] = await Promise.all([api("/bb/person?uid=" + a), api("/bb/person?uid=" + b)]).catch(() => [{ ok: false }, { ok: false }]);
      if (!ra.ok || !rb.ok) return modal('<div class="bbs-muted">Couldn\'t load them.</div>');
      const A = ra.j, B = rb.j, s = ui.stats, wk = u => (((s && s.lb.week) || []).find(x => x[0] === u) || [0, 0])[1];
      const rows = [["Call time", A.tms, B.tms, hms], ["This week", wk(A.uid), wk(B.uid), hms], ["Messages", A.msgs, B.msgs, nf], ["Longest session", A.best, B.best, hms], ["Best streak", A.bestStreak, B.bestStreak, v => v + " days"], ["Days in the call", A.days.filter(x => x[1] > 0).length, B.days.filter(x => x[1] > 0).length, nf]];
      modal(`<h2>Compare</h2><table class="bbs-cmp"><tr><th></th><th data-p="${esc(A.uid)}">${avatar(A.uid)}<br>${esc(A.n || who(A.uid).name)}</th><th data-p="${esc(B.uid)}">${avatar(B.uid)}<br>${esc(B.n || who(B.uid).name)}</th></tr>${rows.map(([l, x, y, f]) => `<tr><td>${esc(l)}</td><td class="${x > y ? "win" : ""}">${esc(f(x))}</td><td class="${y > x ? "win" : ""}">${esc(f(y))}</td></tr>`).join("")}</table>`);
    }

    /* ---- cards you can paste into a chat ---- */
    async function copyCard(d) {
      const cv = document.createElement("canvas"); cv.width = 1000; cv.height = 500; const x = cv.getContext("2d"), G = env.colors ? env.colors() : CONFIG.GRADIENTS[0];
      const g = x.createLinearGradient(0, 0, 1000, 0); g.addColorStop(0, G[0]); g.addColorStop(1, G[1]); x.fillStyle = g; x.fillRect(0, 0, 1000, 500);
      x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, 0, 1000, 500);
      const font = (w, s) => `${w} ${s}px "gg sans","Nunito","Segoe UI",sans-serif`; x.textBaseline = "alphabetic";
      const c = call(), now = Date.now();
      if (!d) {   // the call
        const q = parts(c.start, c.live ? now : c.end);
        x.fillStyle = G[2]; x.font = font(800, 40); x.fillText(c.live ? "Day " + nf(q.days) : "The call ended", 60, 100);
        x.fillStyle = "#fff"; x.font = font(800, 110); x.fillText(dhms((c.live ? now : c.end) - c.start), 60, 250);
        x.font = font(600, 30); x.fillText(nf(((c.live ? now : c.end) - c.start) / SEC) + " seconds", 60, 310);
        const m = msList().find(y => y.at > now); if (m && c.live) { x.fillStyle = G[2]; x.fillText(`Next: ${m.name} in ${dhms(m.at - now)}`, 60, 370); }
      } else {   // someone's profile
        let img = null; try { img = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = rej; i.src = d.a || who(d.uid).pic; }); } catch (e) { img = null; }
        if (img) { x.save(); x.beginPath(); x.arc(130, 130, 70, 0, Math.PI * 2); x.clip(); x.drawImage(img, 60, 60, 140, 140); x.restore(); }
        x.fillStyle = "#fff"; x.font = font(800, 56); x.fillText(d.n || who(d.uid).name, img ? 230 : 60, 125);
        x.fillStyle = G[2]; x.font = font(700, 28); x.fillText(badgesOf(Object.assign(person(d.uid), { t: d.tms, ms: d.msgs, bs: d.best, st: d.bestStreak, p: d.plugin })).map(b => b[2]).join(" · "), img ? 230 : 60, 170);
        const stat = (l, v, px, py) => { x.fillStyle = "rgba(255,255,255,.75)"; x.font = font(600, 24); x.fillText(l, px, py); x.fillStyle = "#fff"; x.font = font(800, 44); x.fillText(v, px, py + 50); };
        stat("Call time", hms(d.tms), 60, 270); stat("Messages", nf(d.msgs), 540, 270); stat("Longest session", hms(d.best), 60, 390); stat("Best streak", d.bestStreak + " days", 540, 390);
      }
      x.fillStyle = "rgba(255,255,255,.7)"; x.font = font(600, 22); x.fillText("Back And Committed · " + new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }), 60, 465);
      try {
        const blob = await new Promise(res => cv.toBlob(res, "image/png"));
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        (env.toast || (() => {}))("Copied. Paste it in a chat.", "success");
      } catch (e) {
        const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = "back-and-committed.png"; a.click();
        (env.toast || (() => {}))("Couldn't copy, so it downloaded instead.", "info");
      }
    }

    /* ---- admin tools (only admins see them; the server checks too) ---- */
    const form = { counts: "", from: "", to: "" };
    async function drawAdmin() {
      const box = $(".bbs-admin"), on = env.admin && env.admin();
      if (!on) { box.hidden = true; return; }
      box.hidden = false;
      const post = (p, b = {}) => api(p, Object.assign({ key: env.key() }, b));
      const [inst, base, ppl] = await Promise.all([post("/bb/admin/installs"), post("/bb/admin/msgbase/list"), post("/bb/admin/people")]).catch(() => [{}, {}, {}]);
      const lock = !!(base.j && base.j.lock), everyone = (ppl.j && ppl.j.people) || [], nm = uid => { const p = everyone.find(x => x.uid === uid); return esc(p ? (p.gname || p.name || uid) : uid); };
      const c = call(), ms = msList();
      box.innerHTML = `<h2>Admin</h2>
        <details open><summary>Who has BetterBAC</summary><ol class="bbs-mini">${((inst.j && inst.j.installs) || []).map(i => `<li>${avatar(i.uid)}<span class="bbs-name">${esc(i.name || i.uid)} <small>v${esc(i.ver || "?")}${i.linked ? " · linked" : ""}${i.blocked ? " · blocked" : ""}</small></span><span class="bbs-val2">${i.active ? "used in the last 2 days" : "not lately"}</span><button class="bbs-btn sm" data-block="${esc(i.uid)}" data-b="${i.blocked ? 0 : 1}">${i.blocked ? "Unblock" : "Block"}</button></li>`).join("")}</ol></details>
        <details ${lock ? "" : "open"}><summary>Messages from before BetterBAC</summary>${lock ? '<p class="bbs-muted">Locked for good. Everyone new starts from 0, and merging still adds accounts together.</p>' : `<p class="bbs-muted">One line per person: their user ID, a space, then their count from Discord search (from: @them in the GC). Save right after looking it up; only messages after the save get added.</p><textarea class="bbs-in" data-f="counts" placeholder="838770130129256489 12345">${esc(form.counts)}</textarea><div class="bbs-btns left"><button class="bbs-btn go sm" data-act="msgsave">Save counts</button><button class="bbs-btn sm warn" data-act="msglock">Lock for good</button></div>`}
          <ol class="bbs-mini">${((base.j && base.j.rows) || []).map(r => `<li><span class="bbs-name">${nm(r.uid)} <small>${esc(r.uid)}</small></span><span class="bbs-val">${nf(r.typed)}</span><span class="bbs-val2">${esc(when(r.at))}</span></li>`).join("")}</ol></details>
        <details><summary>Merge accounts</summary><p class="bbs-muted">Count an old account as a new one. Their time, messages and records add together.</p><div class="bbs-btns left"><input class="bbs-in" data-f="from" placeholder="old account's user ID" value="${esc(form.from)}"><input class="bbs-in" data-f="to" placeholder="new account's user ID" value="${esc(form.to)}"><button class="bbs-btn go sm" data-act="merge">Merge</button></div>
          <ol class="bbs-mini">${everyone.filter(p => p.merged).map(p => `<li><span class="bbs-name">${nm(p.uid)} → ${nm(p.merged)}</span><button class="bbs-btn sm" data-unmerge="${esc(p.uid)}">Undo</button></li>`).join("")}</ol></details>
        <details><summary>Milestones</summary><ol class="bbs-mini">${ms.map(m => `<li><span class="bbs-name">${esc(m.name)} <small>${esc(when(m.at, true))}</small></span><button class="bbs-btn sm" data-msedit="${m.id}">Edit</button><button class="bbs-btn sm warn" data-msdel="${m.id}">Remove</button></li>`).join("")}</ol>
          <div class="bbs-msform"><input class="bbs-in" data-m="name" placeholder="Name"><input class="bbs-in" data-m="at" type="datetime-local" step="1"><input class="bbs-in" data-m="note" placeholder="Note (optional)"><input type="hidden" data-m="id"><button class="bbs-btn go sm" data-act="mssave">Save milestone</button></div></details>
        <details><summary>The call's end</summary><p class="bbs-muted">${c.live ? "The call is going." : "The call ended " + esc(exactTime(c.end)) + "."} Set when it ended, or say it didn't.</p><div class="bbs-btns left"><input class="bbs-in" data-f="end" type="datetime-local" step="1"><button class="bbs-btn sm warn" data-act="endset">It ended then</button><button class="bbs-btn sm" data-act="endclear">It didn't end</button></div></details>
        <details><summary>Leave someone out</summary><div class="bbs-btns left"><input class="bbs-in" data-f="out" placeholder="user ID"><button class="bbs-btn sm warn" data-act="outon">Leave out</button><button class="bbs-btn sm" data-act="outoff">Count again</button></div>
          <ol class="bbs-mini">${everyone.filter(p => p.out).map(p => `<li><span class="bbs-name">${nm(p.uid)} <small>${esc(p.uid)}</small></span><span class="bbs-val2">left out</span></li>`).join("")}</ol></details>
        <details><summary>Everyone (user IDs)</summary><ol class="bbs-mini">${everyone.filter(p => !p.merged).map(p => `<li><span class="bbs-name">${esc(p.gname || p.name || "?")} <small>${esc(p.uid)}</small></span><span class="bbs-val">${hms(p.tms)}</span><span class="bbs-val2">${nf(p.tmsgs)} msgs</span></li>`).join("")}</ol></details>
        <div class="bbs-note"></div>`;
    }
    async function adminAct(el) {
      const post = (p, b = {}) => api(p, Object.assign({ key: env.key() }, b)), note = t => { const n = $(".bbs-note"); if (n) n.textContent = t; };
      const val = k => (root.querySelector(`[data-f="${k}"]`) || {}).value || "", mval = k => (root.querySelector(`[data-m="${k}"]`) || {}).value || "";
      const toMs = v => (v ? new Date(v).getTime() : NaN), done = async (r, ok) => { note(r && r.ok ? ok : (r && r.j && r.j.error) || "Didn't work."); if (r && r.ok) await ui.load(true); };
      const act = el.dataset.act;
      if (act === "msgsave") {
        const rows = [], bad = [];
        for (const line of val("counts").split(/\n/).map(s => s.trim()).filter(Boolean)) { const m = /^(\d{17,20})\D+([\d,]+)$/.exec(line); if (m) rows.push([m[1], Number(m[2].replace(/,/g, ""))]); else bad.push(line); }
        if (!rows.length) return note("Couldn't read any lines. Each line needs a user ID, a space, and a number.");
        form.counts = bad.join("\n"); return done(await post("/bb/admin/msgbase", { rows }), `Saved ${rows.length}.` + (bad.length ? ` Skipped ${bad.length} I couldn't read.` : ""));
      }
      if (act === "msglock") { if (!confirm("Lock the message counts for good? After this you can't type in old counts, and everyone new starts from 0.")) return; return done(await post("/bb/admin/msglock", { sure: true }), "Locked."); }
      if (act === "merge") { const r = await post("/bb/admin/merge", { from: val("from").trim(), to: val("to").trim() }); if (r.ok) { form.from = ""; form.to = ""; } return done(r, "Merged."); }
      if (act === "mssave") { const at = toMs(mval("at")), id = mval("id"); if (!mval("name") || !isFinite(at)) return note("A milestone needs a name and a time."); return done(await post("/bb/admin/ms", { id: id ? +id : undefined, name: mval("name"), at, note: mval("note"), exact: 1 }), "Milestone saved."); }
      if (act === "endset") { const at = toMs(val("end")); if (!isFinite(at)) return note("Pick when it ended."); return done(await post("/bb/admin/call", { msg: call().msg, end: at }), "Saved."); }
      if (act === "endclear") return done(await post("/bb/admin/call", { msg: call().msg, end: null }), "The call is going again.");
      if (act === "outon" || act === "outoff") return done(await post("/bb/admin/optout", { uid: val("out").trim(), out: act === "outon" }), act === "outon" ? "Left out." : "Counted again.");
      if (el.dataset.unmerge) return done(await post("/bb/admin/merge", { from: el.dataset.unmerge, to: null }), "Unmerged.");
      if (el.dataset.block) return done(await post("/bb/admin/block", { uid: el.dataset.block, blocked: el.dataset.b === "1" }), "Saved.");
      if (el.dataset.msdel) { if (!confirm("Remove this milestone?")) return; return done(await post("/bb/admin/ms", { id: +el.dataset.msdel, del: true }), "Removed."); }
      if (el.dataset.hide) return done(await post("/bb/admin/feed", { id: +el.dataset.hide }), "Hidden.");
      if (el.dataset.msedit) {
        const m = msList().find(x => x.id === +el.dataset.msedit); if (!m) return;
        const set = (k, v) => { const f = root.querySelector(`[data-m="${k}"]`); if (f) f.value = v; };
        const local = new Date(m.at - new Date(m.at).getTimezoneOffset() * 6e4).toISOString().slice(0, 19);
        set("name", m.name); set("at", local); set("note", m.note || ""); set("id", m.id); root.querySelector('[data-m="name"]').focus();
      }
    }

    /* ---- clicks ---- */
    root.addEventListener("click", e => {
      const t = e.target;
      if (t.closest(".bbs-x") || t.classList.contains("bbs-modal")) return closeModal();
      const b = t.closest("[data-board]"); if (b) { ui.board = b.dataset.board; return drawBoard(); }
      const y = t.closest("[data-year]"); if (y) { ui.year = +y.dataset.year; return drawHeat(); }
      const py = t.closest("[data-pyear]"); if (py) return drawPHeat(+py.dataset.pyear);
      if (t.closest("[data-close-day]")) { $(".bbs-dayinfo").innerHTML = ""; return; }
      if (t.closest("[data-pcard]")) return copyCard(ui.profile);
      const o = t.closest("[data-open]"); if (o) return env.open(CONFIG.SITE + o.dataset.open);
      const add = t.closest("[data-add]"); if (add) return (async () => { await api("/bb/addme/done", { key: env.key(), uid: add.dataset.add, status: add.dataset.st }); ui.addList = (ui.addList || []).filter(x => x.uid !== add.dataset.add); drawAdd(ui.addList); })();
      const a = t.closest("[data-act],[data-unmerge],[data-block],[data-msdel],[data-hide],[data-msedit]"); if (a) return adminAct(a);
      const pk = t.closest("[data-peak]"); if (pk && !t.closest("[data-p]")) return openPeak(pk.dataset.peak);
      const p = t.closest("[data-p]"); if (p && !t.closest("summary")) return openProfile(p.dataset.p);
    });
    root.addEventListener("change", e => { const c = e.target.closest("[data-cmp]"); if (c && c.value && ui.profile) openCompare(ui.profile.uid, c.value); });
    root.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.f; if (k && k in form) form[k] = e.target.value; });

    /* ---- loading and the clock ---- */
    ui.load = async force => {
      if (!force && Date.now() - ui.t0 < CONFIG.STATS_EVERY) return;
      ui.t0 = Date.now();
      const r = await api("/bb/stats").catch(() => ({ ok: false }));
      if (r.ok) ui.stats = r.j;
      if (env.addme) { try { ui.addList = await env.addme(); } catch (e) { ui.addList = []; } drawAdd(ui.addList); }
      drawNow(); drawToday(); drawBoard(); drawHeat(); drawFame(); drawMs(); drawFeed(); drawLinks(); drawAdmin(); ui.tick(Date.now());
    };
    ui.tick = now => {
      tickHero(now); tickTimes(now);
      for (const el of $$("[data-at]")) el.textContent = dhms(+el.dataset.at - now);
      if (now - ui.t0 > CONFIG.STATS_EVERY) ui.load();
    };
    ui.redraw = () => { drawButtons(); drawAdmin(); drawLinks(); };
    drawButtons(); ui.tick(Date.now()); ui.load(true);
    return ui;
  },
};
const addDay = (day, n) => { const [y, m, d] = day.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

// The Discord side of the tab: the item under Quests, the page around StatsUI, and what StatsUI needs from Discord.
const Tab = {
  page: null, ui: null,
  place() {   // the item under Quests (a copy of Discord's own item, so it looks the same)
    if (!settings.tab) { for (const el of document.querySelectorAll(".bbac-nav")) el.remove(); return; }
    if (document.querySelector(".bbac-nav")) return;
    const link = document.querySelector('a[href="/quest-home"]') || document.querySelector('a[href="/shop"]') || document.querySelector('a[href="/store"]');
    if (!link) return;
    const item = link.closest('[role="listitem"]') || link.closest("li") || link.parentElement;
    if (!item || !item.parentElement) return;
    const copy = item.cloneNode(true);
    copy.classList.add("bbac-nav");
    copy.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
    copy.querySelectorAll("[class]").forEach(el => [...el.classList].forEach(c => { if (/selected/i.test(c)) el.classList.remove(c); }));
    const a = copy.querySelector("a") || copy; a.removeAttribute("href"); a.removeAttribute("aria-current"); a.setAttribute("role", "button"); a.setAttribute("tabindex", "0");
    const label = [...copy.querySelectorAll("*")].find(el => el.children.length === 0 && /\S/.test(el.textContent) && el.textContent.trim() === link.textContent.trim()) || [...copy.querySelectorAll("*")].reverse().find(el => el.children.length === 0 && /\S/.test(el.textContent));
    if (label) label.textContent = "Back And Committed";
    const svg = copy.querySelector("svg");
    if (svg) { const w = svg.getAttribute("width") || 24, h = svg.getAttribute("height") || 24; svg.outerHTML = `<svg class="bbac-nav-ic" width="${w}" height="${h}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>`; }
    const go = e => { e.preventDefault(); e.stopPropagation(); this.open(); };
    copy.addEventListener("click", go, true); copy.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") go(e); });
    item.insertAdjacentElement("afterend", copy);
  },
  open() {
    if (this.page) return;
    const p = document.createElement("div"); p.className = "bbac-page"; this.page = p;
    p.innerHTML = `<div class="bbac-wrap"><header class="bbac-top"><div><h1>Back And Committed</h1><div class="bbac-sub">BetterBAC ${App.version}</div></div><button class="bbac-x" aria-label="Close">✕</button></header><div class="bbac-body"></div></div>`;
    p.querySelector(".bbac-x").onclick = () => this.close();
    p.addEventListener("mousedown", e => { if (e.target === p) this.close(); });   // clicking outside the page closes it
    p.addEventListener("keydown", e => { if (e.key === "Escape") { const m = p.querySelector(".bbs-modal:not([hidden])"); if (m) m.hidden = true; else this.close(); } });
    document.body.appendChild(p); p.tabIndex = -1; p.focus();
    this.ui = StatsUI.mount(p.querySelector(".bbac-body"), {
      api: (path, body) => body ? P.json(CONFIG.API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) : P.json(CONFIG.API + path),
      me: () => Discord.me(), who: uid => Discord.person(uid), key: () => Reporter.key,
      call: () => App.callInfo(), inCall: () => (Discord.gc() ? Discord.inCall() : null),
      colors: () => App.tierColors(), admin: () => !!App.me.admin, open: url => P.open(url), toast: (t, type) => P.toast(t, type),
      addme: async () => { if (!Discord.gc() || !Reporter.okAt) return []; const r = await P.json(CONFIG.API + "/bb/addme/list?key=" + Reporter.key); return r.ok ? r.j.list || [] : []; },
      buttons: () => {
        const b = [];
        if (Discord.gc()) {
          b.push({ label: "Open the GC", onClick: () => { if (Discord.openGC()) this.close(); else P.toast("Couldn't open the GC from here. Find it in your DMs.", "warn"); } });
          b.push({ label: "Join the call", go: true, onClick: () => { const r = Discord.join(); if (r === "ok") this.close(); else P.toast(r === "nocall" ? "There's no BAC call going right now." : r === "nobutton" ? "Couldn't find Discord's join button. Join from the GC instead." : "You're not in the GC.", "warn"); } });
        } else b.push({ label: "Ask to be added to the GC", go: true, onClick: async (e, btn) => {
          const me = Discord.person(Discord.me()) || [], r = await P.json(CONFIG.API + "/bb/addme", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key, name: me[1] || me[0] || "" }) }).catch(() => ({ ok: false }));
          if (r.ok) { btn.textContent = "Request sent"; btn.disabled = true; } else P.toast("Couldn't send that. Try again in a minute.", "warn");
        } });
        return b;
      },
      foot: () => App.me.linked ? "BAC account linked." + (App.me.admin ? " You have the admin tools." : "") : (CONFIG.ADMINS.includes(Discord.me()) ? "Admin tools show up after you link your BAC account (BetterBAC settings → Link BAC account)." : ""),
    });
  },
  close() { if (this.page) { this.page.remove(); this.page = null; this.ui = null; } },
  tick(now) { if (this.ui) this.ui.tick(now); },
  redraw() { if (this.ui) this.ui.redraw(); },
};

/* ================================================= 9. UPDATES ================================================= */
const Updater = {
  timer: 0, asked: null, close: null,
  newer(a, b) { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) > (y[i] || 0)) return true; if ((x[i] || 0) < (y[i] || 0)) return false; } return false; },
  last: "not yet",
  async latest() {   // the newest BetterBAC.plugin.js on GitHub: the API first (no delay after a push), then raw and the BAC site as backups
    const tries = [["GitHub API", CONFIG.UPDATE_API, { headers: { Accept: "application/vnd.github.raw", "User-Agent": "BetterBAC" } }], ["GitHub raw", CONFIG.UPDATE_URL + "?t=" + Date.now(), {}], ["BAC site", CONFIG.SITE + "betterbac/BetterBAC.plugin.js?t=" + Date.now(), {}]];
    const notes = [];
    for (const [name, url, opt] of tries) {
      try {
        const r = await P.fetch(url, opt); let txt = await r.text();
        if (P.ok(r) && txt.trim().startsWith("{")) { try { const j = JSON.parse(txt); if (j.content) txt = new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g, "")), c => c.charCodeAt(0))); } catch (e) { /* not JSON after all */ } }
        const v = (/@version\s+([\d.]+)/.exec(txt) || [])[1];
        if (P.ok(r) && v && txt.includes("module.exports")) { this.last = `${name} has ${v} (${new Date().toLocaleTimeString()})`; return txt; }
        notes.push(name + ": " + r.status);
      } catch (e) { notes.push(name + ": " + (e && e.message || e)); }
    }
    this.last = "failed: " + notes.join(", ");
    return null;
  },
  async check(manual, startup) {   // startup: Discord just started or refreshed, so a new version installs right away
    try {
      const txt = await this.latest(), v = txt && (/@version\s+([\d.]+)/.exec(txt) || [])[1];
      if (!v) { if (manual) P.toast("Couldn't check for updates right now.", "warn"); return; }
      if (!this.newer(v, App.version)) { if (manual) P.toast("BetterBAC is up to date (" + App.version + ").", "success"); return; }
      if (startup || settings.autoUpdate || manual) return this.install(txt, v);
      this.ask(txt, v);
    } catch (e) { P.log("update check failed", e); if (manual) P.toast("Couldn't check for updates right now.", "warn"); }
  },
  ask(txt, v) {   // a bar at the top of Discord with an Update button (it stays until you click it)
    if (this.asked === v) return; this.asked = v;
    try { if (this.close) this.close(); this.close = BdApi.UI.showNotice(`BetterBAC ${v} is available.`, { type: "info", buttons: [{ label: "Update", onClick: () => { try { this.close && this.close(); } catch (e) { /* */ } this.install(txt, v); } }] }); }
    catch (e) { try { BdApi.UI.showConfirmationModal("BetterBAC update", `BetterBAC ${v} is available. Update now?`, { confirmText: "Update", cancelText: "Later", onConfirm: () => this.install(txt, v) }); } catch (e2) { P.toast(`BetterBAC ${v} is available. Update it in its settings.`, "info"); } }
  },
  install(txt, v) {   // writes the new version over this file; BetterDiscord sees the change and reloads BetterBAC by itself
    const failed = e => { P.log("update failed", e); P.toast("BetterBAC couldn't update by itself. Get the new version from the BAC site.", "error"); P.open(CONFIG.DOWNLOAD); };
    try {
      const fs = require("fs"), path = require("path");
      const info = BdApi.Plugins.get ? BdApi.Plugins.get(NAME) : null;
      const file = path.join(BdApi.Plugins.folder, (info && info.filename) || "BetterBAC.plugin.js");
      const done = () => P.toast(`BetterBAC updated to ${v}.`, "success");
      if (typeof fs.writeFileSync === "function") { fs.writeFileSync(file, txt); done(); }
      else fs.writeFile(file, txt, err => (err ? failed(err) : done()));
    } catch (e) { failed(e); }
  },
  start() { setTimeout(() => this.check(false, true), 3e3); this.timer = setInterval(() => this.check(false), CONFIG.UPDATE_EVERY); },
  stop() { clearInterval(this.timer); try { this.close && this.close(); } catch (e) { /* */ } },
};

/* ============================================ 10. THE SETTINGS PANEL ============================================ */
function settingsPanel() {
  const root = document.createElement("div"); root.className = "bbac-set";
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  root.appendChild(h("p", "bbac-set-intro", "BetterBAC reads what your Discord already shows about the BAC GC and tells the BAC server (never Discord). Turn off anything you don't want."));
  const toggle = (label, desc, on, fn) => {
    const row = h("label", "bbac-set-row"), box = document.createElement("input"); box.type = "checkbox"; box.checked = on;
    const txt = h("div"); txt.appendChild(h("b", null, label)); txt.appendChild(h("div", "bbac-set-desc", desc));
    box.onchange = () => fn(box.checked); row.appendChild(box); row.appendChild(txt); root.appendChild(row);
  };
  toggle("Count me on the leaderboards", "Your call time and message count show on the BAC leaderboards. Turn off to be left out (your messages are never read either way).", !App.me.out, async on => {
    const r = await P.json(CONFIG.API + "/bb/optout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key, out: !on }) }).catch(() => ({ ok: false }));
    if (r.ok) { App.me.out = !on; P.toast(on ? "You're counted again." : "You're off the leaderboards.", "success"); } else P.toast("Couldn't reach the BAC server. Try again in a minute.", "error");
  });
  for (const [k, label, desc] of FEATURES) toggle(label, desc, settings[k], on => { settings[k] = on; saveSettings(); App.place(); });
  const acct = h("div", "bbac-set-row bbac-set-acct"), at = h("div"), ab = h("button", "bbac-btn");
  const fillAcct = () => { at.innerHTML = ""; at.appendChild(h("b", null, "BAC account")); at.appendChild(h("div", "bbac-set-desc", App.me.linked ? "Linked." + (App.me.admin ? " You have the admin tools." : "") : "Optional. Linking makes this install's reports count as yours, and gives admins their tools in Discord.")); ab.textContent = App.me.linked ? "Unlink" : "Link BAC account"; };
  ab.onclick = async () => { if (App.me.linked) await App.unlink(); else await App.link(); fillAcct(); };
  acct.appendChild(at); acct.appendChild(ab); root.appendChild(acct); fillAcct(); App.loadMe().then(fillAcct);
  const btns = h("div", "bbac-set-btns");
  const b1 = h("button", "bbac-btn", "Check for updates"); b1.onclick = () => Updater.check(true);
  const b2 = h("button", "bbac-btn", "Open Back And Committed"); b2.onclick = () => Tab.open();
  const b3 = h("button", "bbac-btn", "Copy timer info"); b3.title = "If a timer ever looks wrong: this copies what the timer spots look like in your Discord (no messages), so it can be fixed.";
  b3.onclick = async () => { const t = Spots.info(); try { await navigator.clipboard.writeText(t); } catch (e) { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); } P.toast("Copied. Send it to whoever keeps BetterBAC running.", "success"); };
  btns.appendChild(b1); btns.appendChild(b2); btns.appendChild(b3); root.appendChild(btns);
  const diag = h("pre", "bbac-diag"); root.appendChild(diag);
  const fill = () => {
    const c = Discord.call(), inc = Discord.inCall();
    diag.textContent = [
      "Version " + App.version + " · install …" + (Reporter.key || "").slice(-6),
      "In the BAC GC: " + (Discord.gc() ? "yes" : "no"),
      "Call Discord shows: " + (c === undefined ? "can't tell" : c ? "yes (" + c.msg + ")" : "none"),
      "People BetterBAC sees in it: " + inc.length,
      "Last report: " + (Reporter.okAt ? ago(Reporter.okAt) : "not yet") + " · " + Reporter.status + " · " + Reporter.queue.length + " messages waiting",
      "Milestones known: " + Milestones.list.length,
      "Update check: " + Updater.last,
      "Discord's own call timer: " + (Object.keys(Spots.seen).length ? "found (" + Object.keys(Spots.seen).map(k => ({ dm: "DM list", head: "top bar", msg: "call message", voice: "voice panel" })[k] || k).join(", ") + "), so BetterBAC's stays out of there" : "not seen"),
    ].join("\n");
  };
  fill(); const t = setInterval(() => { if (!root.isConnected) return clearInterval(t); fill(); }, 1000);
  return root;
}

/* ============================================ 11. START AND STOP ============================================ */
const CSS = `
.bbac-timer{cursor:pointer;white-space:nowrap}
.bbac-timer:not(.bbac-like){display:inline-flex;align-items:center;font-family:var(--font-code,"gg mono",Consolas,"Courier New",monospace);font-size:14px;font-weight:500;line-height:1;font-variant-numeric:tabular-nums;color:var(--text-positive,#23a55a)}
.bbac-timer:hover{text-decoration:underline}
.bbac-head:not(.bbac-like){margin-right:10px;font-size:15px}
.bbac-dm:not(.bbac-like){margin-left:auto;padding-left:8px;flex:none}
.bbac-voice:not(.bbac-like){display:flex;margin:2px 10px 6px;font-size:13px}
.bbac-msg:not(.bbac-like){margin-left:8px;font-size:13px}
.bbac-pop{position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:10000;display:flex;align-items:center;gap:12px;max-width:min(560px,92vw);padding:14px 16px;border-radius:16px;background:linear-gradient(90deg,var(--bbac-g1,#000),var(--bbac-g2,#3533CD));color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.5);box-shadow:0 14px 40px rgba(0,0,0,.5);font-family:var(--font-primary,inherit);animation:bbacIn .35s ease;cursor:pointer}
.bbac-pop.bye{opacity:0;transform:translate(-50%,-12px);transition:.35s}
.bbac-pop-t{font-size:17px;color:var(--bbac-gt,#D9FFFF)}.bbac-pop-n{font-size:13px;margin-top:2px}
.bbac-pop-x{background:rgba(0,0,0,.3);border:0;color:#fff;border-radius:10px;width:28px;height:28px;cursor:pointer;flex:none}
@keyframes bbacIn{from{opacity:0;transform:translate(-50%,-14px)}}
.bbac-confetti{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:10001}
.bbac-page{position:fixed;inset:0;z-index:1002;background:rgba(0,0,0,.6);display:flex;justify-content:center;overflow:auto;font-family:var(--font-primary,inherit);color:var(--text-normal,#dbdee1);outline:none}
.bbac-wrap{width:min(920px,94vw);margin:32px 0;background:var(--background-primary,#313338);border-radius:18px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.6);height:max-content}
.bbac-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px}
.bbac-top h1{margin:0;font-size:24px;color:var(--header-primary,#fff)}.bbac-sub{font-size:12px;color:var(--text-muted,#aaa)}
.bbac-x{background:var(--background-secondary,#2b2d31);border:0;color:var(--interactive-normal,#ccc);width:36px;height:36px;border-radius:10px;font-size:16px;cursor:pointer}
.bbac-body{margin-top:4px}
.bbs{--bbs-accent:#5865F2;--bbs-accent-bg:rgba(88,101,242,.13)}
.bbs{--bbs-card:var(--background-secondary,#2b2d31);--bbs-card2:var(--background-primary,#313338);--bbs-ink:var(--text-normal,#dbdee1);--bbs-head:var(--header-primary,#f2f3f5);--bbs-muted:var(--text-muted,#949ba4);color:var(--bbs-ink);font-family:var(--font-primary,inherit)}
.bbs-card{background:var(--bbs-card);border-radius:14px;padding:14px;margin-top:12px}
.bbs-card h2{margin:0 0 8px;font-size:16px;color:var(--bbs-head)}.bbs h3{margin:14px 0 6px;font-size:14px;color:var(--bbs-head)}
.bbs-hero{background:linear-gradient(90deg,var(--bbac-g1,#000),var(--bbac-g2,#3533CD));color:#fff;text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.55)}
.bbs-day{font-size:20px;font-weight:800;color:var(--bbac-gt,#D9FFFF)}
.bbs-units{display:flex;justify-content:center;gap:8px;margin:10px 0 8px;flex-wrap:wrap}
.bbs-units div{background:rgba(0,0,0,.35);border-radius:12px;padding:10px 6px 7px;min-width:92px}
.bbs-units b{display:block;font-size:44px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;color:#fff}
.bbs-units span{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--bbac-gt,#D9FFFF)}
.bbs-secs{font-size:15px;margin:2px 0 6px}.bbs-secs b{font-size:26px;font-variant-numeric:tabular-nums;color:var(--bbac-gt,#D9FFFF)}
.bbs-or,.bbs-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-bottom:8px;font-variant-numeric:tabular-nums}
.bbs-or span{background:rgba(0,0,0,.3);border-radius:999px;padding:4px 10px;font-size:13px}.bbs-or b{color:var(--bbac-gt,#D9FFFF)}
.bbs-chips{justify-content:flex-start}.bbs-chips span{background:var(--bbs-card2);border-radius:999px;padding:5px 11px;font-size:13px}.bbs-chips b{color:var(--bbs-head)}
.bbs-started{font-size:12px}
.bbs-next{max-width:520px;margin:12px auto 0;text-align:left}.bbs-next-t{font-weight:700;font-variant-numeric:tabular-nums}
.bbs-bar{height:10px;border-radius:999px;background:rgba(0,0,0,.3);overflow:hidden;margin:6px 0 4px}.bbs-bar i{display:block;height:100%;width:0;background:var(--bbac-gt,#D9FFFF)}
.bbs-row{display:flex;justify-content:space-between;font-size:11px}
.bbs-btns{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px}.bbs-btns.left{justify-content:flex-start}
.bbs-btn{font:inherit;font-weight:700;font-size:13px;border:0;border-radius:10px;padding:9px 14px;cursor:pointer;background:var(--background-modifier-accent,rgba(255,255,255,.12));color:inherit;text-shadow:none}
.bbs-hero .bbs-btn{background:rgba(0,0,0,.35);color:#fff}.bbs-btn.go,.bbs-hero .bbs-btn.go{background:var(--bbac-gt,#D9FFFF);color:#1a1a2e}.bbs-btn.sm{padding:5px 10px;font-size:12px}.bbs-btn.warn{background:#5a2330;color:#ffd2d9}.bbs-btn:disabled{opacity:.7;cursor:default}
.bbs-last{font-size:12px;margin-top:10px}.bbs-last:empty{display:none}
.bbs-tip{position:fixed;left:0;top:0;z-index:1010;pointer-events:none;background:var(--background-floating,#111214);color:var(--text-normal,#f2f3f5);font-size:12.5px;font-weight:600;line-height:1.3;padding:6px 9px;border-radius:7px;box-shadow:0 6px 18px rgba(0,0,0,.45);white-space:nowrap;max-width:340px}.bbs-tip[hidden]{display:none}
.bbs-hm-col i[data-day]:hover{outline:1.5px solid rgba(255,255,255,.65)}
.bbs-peak{cursor:pointer}.bbs-chips .bbs-peak{box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}.bbs-chips .bbs-peak:hover,.bbs-fame-i.bbs-peak:hover{filter:brightness(1.2)}
.bbs-muted{color:var(--bbs-muted);font-size:13px}.bbs-hint{margin-bottom:8px}
.bbs-now{display:flex;flex-wrap:wrap;gap:8px}
.bbs-person{display:flex;align-items:center;gap:8px;background:var(--bbs-card2);border-radius:12px;padding:6px 10px 6px 6px;cursor:pointer}.bbs-person.wide{cursor:default;margin-top:6px}
.bbs-person b{display:block;font-size:13px;color:var(--bbs-head)}.bbs-sess{font-size:12px;color:var(--bbs-muted);font-variant-numeric:tabular-nums}
.bbs-av{width:32px;height:32px;border-radius:50%;flex:none;object-fit:cover}.bbs-av.sm{width:22px;height:22px;vertical-align:middle;margin-right:5px}.bbs-av.big{width:72px;height:72px}
.bbs-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.bbs-tabs button{font:inherit;font-size:12px;font-weight:700;border:0;border-radius:999px;padding:6px 11px;cursor:pointer;background:var(--bbs-card2);color:var(--interactive-normal,#ccc)}
.bbs-tabs button.on{background:var(--background-modifier-selected,rgba(255,255,255,.13));color:var(--interactive-active,#fff)}
.bbs-lb,.bbs-mini,.bbs-ms,.bbs-feed{list-style:none;margin:0;padding:0}
.bbs-lb li,.bbs-mini li{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:10px;cursor:pointer}.bbs-lb li:nth-child(odd),.bbs-mini li:nth-child(odd){background:var(--bbs-card2)}
.bbs-lb li.me{box-shadow:inset 3px 0 0 var(--bbs-accent);background:var(--bbs-accent-bg)}
.bbs-rank{width:34px;color:var(--bbs-muted);font-size:12px;font-weight:700;flex:none}
.bbs-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--bbs-head);font-weight:600}.bbs-name small{display:block;color:var(--bbs-muted);font-weight:500;font-size:11.5px;white-space:normal}
.bbs-val{font-variant-numeric:tabular-nums;font-weight:700;flex:none}.bbs-val2{font-size:12px;color:var(--bbs-muted);flex:none;font-variant-numeric:tabular-nums;text-align:right}
.bbs-has{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--text-positive,#23a55a);margin-left:7px;vertical-align:middle}
.bbs-bl{display:inline-flex;gap:4px;margin-left:8px;flex-wrap:wrap;vertical-align:middle}.bbs-prof .bbs-bl{margin:6px 0 0}
.bbs-badge{font-size:10.5px;font-weight:700;border-radius:999px;padding:2px 7px;background:rgba(255,255,255,.06);color:var(--bbs-muted);font-weight:600;white-space:nowrap;cursor:default}.bbs-badge:hover{color:var(--bbs-ink);background:rgba(255,255,255,.1)}.bbs-badge.big{font-size:12px;padding:3px 9px}
.bbs-hours{display:flex;align-items:flex-end;gap:3px;height:44px;margin:6px 0 10px}.bbs-hours i{flex:1;background:var(--bbs-accent);border-radius:3px 3px 0 0;min-height:2px;opacity:.85;transition:filter .1s}.bbs-hours i:hover{filter:brightness(1.4)}.bbs-hours i.later{opacity:.25}
.bbs-hm{overflow-x:auto;padding-bottom:4px;display:grid;grid-template-columns:auto 1fr;gap:4px 6px}
.bbs-hm-days{display:grid;grid-template-rows:repeat(7,14px);gap:0;font-size:10px;color:var(--bbs-muted);grid-row:1}.bbs-hm-days span{line-height:14px}
.bbs-hm-grid{display:flex;gap:0;grid-row:1}.bbs-hm-col{display:grid;grid-template-rows:repeat(7,14px)}
.bbs-hm-col i{width:11px;height:11px;margin:1.5px;border-radius:3px;background:rgba(255,255,255,.07);cursor:pointer}.bbs-hm-col i.x{visibility:hidden}.bbs-hm-col i.t{outline:1.5px solid var(--bbac-gt,#fff)}.bbs-hm-col i.f{opacity:.35;cursor:default}
.bbs-hm-months{grid-column:2;display:grid;font-size:10px;color:var(--bbs-muted)}
.bbs-dayinfo:not(:empty){margin-top:10px;background:var(--bbs-card2);border-radius:12px;padding:10px}.bbs-dayh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.bbs-dayinfo .bbs-mini li:nth-child(odd){background:var(--bbs-card)}
.bbs-fame{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.bbs-fame-i{background:var(--bbs-card2);border-radius:12px;padding:10px}.bbs-fame-v{display:block;font-size:20px;color:var(--bbs-head);font-variant-numeric:tabular-nums;margin:2px 0 4px}
.bbs-fame-who{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:13px;margin-bottom:2px}.bbs-fame-who span{cursor:pointer}
.bbs-ms li,.bbs-feed li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 8px;border-radius:10px}.bbs-ms li.done{opacity:.75}.bbs-ms li.nxt{outline:2px solid var(--bbac-gt,#fff)}
.bbs-feed li:nth-child(odd),.bbs-ms li:nth-child(odd){background:var(--bbs-card2)}
.bbs-who{font:inherit;font-weight:700;color:var(--bbs-head);background:none;border:0;padding:0;cursor:pointer}.bbs-who:hover{text-decoration:underline}
.bbs-links{display:flex;flex-wrap:wrap;gap:6px}.bbs-foot{margin-top:10px;font-size:12px;color:var(--bbs-muted)}
.bbs-modal{position:fixed;inset:0;z-index:1003;background:rgba(0,0,0,.55);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:40px 12px}.bbs-modal[hidden]{display:none}
.bbs-modal-box{position:relative;width:min(760px,100%);background:var(--bbs-card2);border-radius:16px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.bbs-x{position:absolute;top:12px;right:12px;background:var(--bbs-card);border:0;color:var(--bbs-ink);width:32px;height:32px;border-radius:10px;cursor:pointer}
.bbs-prof{display:flex;gap:14px;align-items:center}.bbs-prof h2{margin:0;font-size:22px;color:var(--bbs-head)}
.bbs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:14px}
.bbs-grid div{background:var(--bbs-card);border-radius:12px;padding:10px}.bbs-grid span{font-size:12px;color:var(--bbs-muted)}.bbs-grid b{display:block;font-size:20px;color:var(--bbs-head);font-variant-numeric:tabular-nums}.bbs-grid small{color:var(--bbs-muted)}
.bbs-pday{margin-top:6px}
.bbs-sel,.bbs-in{font:inherit;font-size:13px;background:var(--bbs-card);color:var(--bbs-ink);border:1px solid var(--background-modifier-accent,rgba(255,255,255,.15));border-radius:10px;padding:7px 10px}
.bbs-in{flex:1 1 160px;min-width:0}textarea.bbs-in{width:100%;min-height:80px;font-family:var(--font-code,Consolas,monospace)}
.bbs-cmp{width:100%;border-collapse:collapse;margin-top:8px}.bbs-cmp th,.bbs-cmp td{padding:8px;text-align:center;border-bottom:1px solid var(--background-modifier-accent,rgba(255,255,255,.08))}.bbs-cmp th{cursor:pointer;color:var(--bbs-head)}.bbs-cmp td:first-child{text-align:left;color:var(--bbs-muted)}.bbs-cmp td.win{color:var(--bbs-head);font-weight:800}
.bbs-admin details{background:var(--bbs-card2);border-radius:12px;padding:8px 12px;margin-top:8px}.bbs-admin summary{cursor:pointer;font-weight:700;color:var(--bbs-head)}.bbs-admin .bbs-mini li{cursor:default}
.bbs-msform{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.bbs-note{margin-top:8px;font-size:13px;color:var(--text-positive,#3ddc97)}
.bbac-set{color:var(--text-normal,#dbdee1);font-family:var(--font-primary,inherit)}
.bbac-set-intro{font-size:13px;color:var(--text-muted,#aaa);margin:0 0 10px}
.bbac-set-row{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--background-modifier-accent,rgba(255,255,255,.08));cursor:pointer}
.bbac-set-row input{margin-top:3px;width:16px;height:16px;flex:none}.bbac-set-row b{color:var(--header-primary,#fff);font-size:14px}.bbac-set-desc{font-size:12px;color:var(--text-muted,#aaa)}
.bbac-set-btns{display:flex;gap:8px;margin:12px 0}
.bbac-diag{font-size:11px;background:var(--background-secondary,#2b2d31);border-radius:10px;padding:10px;white-space:pre-wrap;color:var(--text-muted,#aaa)}
@media (prefers-reduced-motion:reduce){.bbac-pop{animation:none}}`;

module.exports = class BetterBAC {
  constructor(meta) { if (meta && meta.version) App.version = meta.version; }
  start() {
    P.css(NAME, CSS);
    Discord.init(); Reporter.init(); Reporter.listen();
    if (!Discord.Dispatcher || !Discord.Users) P.toast("BetterBAC couldn't find parts of Discord it needs. It may need an update.", "warn");
    Milestones.refresh();
    App.tickT = setInterval(() => App.tick(), 1000);
    App.obs = new MutationObserver(() => { if (App.obsT) return; App.obsT = setTimeout(() => { App.obsT = 0; try { App.place(); } catch (e) { P.log(e); } }, 300); });
    App.obs.observe(document.body, { childList: true, subtree: true });
    App.place(); App.tick();
    Reporter.soonish(4000);
    Updater.start();
    P.log("started", App.version);
  }
  stop() {
    clearInterval(App.tickT); clearTimeout(App.obsT); App.obsT = 0; if (App.obs) App.obs.disconnect();
    clearTimeout(Reporter.timer); clearTimeout(Reporter.soon); Discord.offAll(); Updater.stop();
    P.save("queue", Reporter.queue.slice(-2000)); P.save("dels", Reporter.dels.slice(-2000));
    Tab.close(); for (const el of document.querySelectorAll(".bbac-timer,.bbac-nav,.bbac-pop,.bbac-confetti")) el.remove();
    Spots.unhide();
    P.uncss(NAME); P.uncss(NAME + "-colors");
  }
  getSettingsPanel() { return settingsPanel(); }
};
