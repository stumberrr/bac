/**
 * @name BetterBAC
 * @author stumberrr
 * @description A live timer for the BAC call, milestone popups, and a Back And Committed tab with leaderboards and stats. Reads what your Discord already shows. Never sends anything to Discord by itself.
 * @version 0.1.4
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
  ["dmTimer", "Timer in the DM list", "Next to the BAC GC in your DMs. Replaces Discord's own call timer there if you have it."],
  ["msgTimer", "Timer on the call message", "On the \"started a call\" message in the GC, in hours:minutes:seconds."],
  ["voiceTimer", "Timer in the voice panel", "The timer under \"Voice Connected\" while you're in the call."],
  ["tab", "Back And Committed tab", "The tab under Quests with the timer, leaderboards and stats."],
  ["milestones", "Milestone popups", "A popup when the call hits a milestone, like 400 days."],
  ["confetti", "Confetti", "Confetti with milestone popups."],
  ["chime", "Milestone chime", "A short sound with milestone popups."],
  ["autoUpdate", "Install updates without asking", "Updates always install when Discord starts or refreshes (Ctrl+R). While Discord stays open: off asks you first (one click), on just installs them.", false],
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
  version: "0.1.4", status: null, serverCall: null, stats: null, statsAt: 0, tickT: 0, obs: null, obsT: 0, me: { out: false },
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
  onReport(j) {
    if (j.call) this.serverCall = j.call;
    if (typeof j.out === "boolean") this.me.out = j.out;
    if (typeof j.msv === "number" && j.msv !== Milestones.msv) Milestones.refresh();
  },
  colorCss: "",
  colors(now) {   // the gradient for how many days the call has lasted (100+, 200+, 300+...), in its own small stylesheet
    const c = this.callInfo(), days = Math.floor(((c.live ? now : c.end) - c.start) / DAY), G = CONFIG.GRADIENTS, k = Math.max(0, Math.min(G.length - 1, Math.floor(days / 100)));
    const css = `:root{--bbac-g1:${G[k][0]};--bbac-g2:${G[k][1]};--bbac-gt:${G[k][2]}}`;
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
// Some people have Discord's own call timer (green, hours:minutes:seconds). Where it shows up, BetterBAC's timer takes its
// place (same look, copied from it) instead of showing a second one. Without it, BetterBAC's timer looks like it anyway.
const NATIVE = /^\d{1,7}:\d{2}:\d{2}$/;
const Spots = {
  make(kind, fmt, like) {
    const el = document.createElement("span"); el.className = "bbac-timer bbac-" + kind + (like ? " bbac-like " + [...like.classList].filter(c => !c.startsWith("bbac")).join(" ") : "");
    el.innerHTML = '<span class="bbac-timer-text"></span>';
    const sp = el.querySelector(".bbac-timer-text"); if (fmt) sp.dataset.fmt = fmt; sp.textContent = App.timerText(Date.now(), fmt); el.title = App.nextText();
    el.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); Tab.open(); }); return el;
  },
  drop(kind) {   // take our timer away (and give Discord's own back)
    for (const el of document.querySelectorAll(".bbac-" + kind)) el.remove();
    for (const el of document.querySelectorAll(`.bbac-native[data-bbac-for="${kind}"]`)) el.classList.remove("bbac-native");
  },
  natives(root, kind) {   // Discord's own call timers inside root: hides them and returns them
    const found = [];
    for (const el of root.querySelectorAll("*")) if (!el.children.length && !el.closest(".bbac-timer") && NATIVE.test(el.textContent.trim())) { el.classList.add("bbac-native"); el.dataset.bbacFor = kind; found.push(el); }
    for (const el of root.querySelectorAll(".bbac-native")) if (!found.includes(el)) found.push(el);
    return found;
  },
  unhide() { for (const el of document.querySelectorAll(".bbac-native")) el.classList.remove("bbac-native"); },
  // put our timer in place of Discord's (if it's there) or at a spot of our choosing
  put(kind, root, fmt, fallback) {
    const nat = this.natives(root, kind)[0], mine = root.querySelector(".bbac-" + kind);
    if (nat) { if (mine && mine.previousElementSibling === nat) return; if (mine) mine.remove(); nat.insertAdjacentElement("afterend", this.make(kind, fmt, nat)); return; }
    if (mine) return;
    fallback(this.make(kind, fmt));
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
    this.put("dm", a, "hms", t => (a.querySelector('[class*="layout"]') || a).appendChild(t));
  },
  voice() {   // under "Voice Connected" while you're in the call
    const status = document.querySelector('[class*="rtcConnectionStatus"]');
    const box = status && (status.closest('[class*="connection_"]') || status.parentElement);
    if (!settings.voiceTimer || Discord.myVoice() !== CONFIG.GC || !box) return this.drop("voice");
    const panel = box.parentElement || box;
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
const Tab = {
  page: null, board: "time", addList: [], addAt: 0,
  place() {   // the item under Quests (copies Discord's own item so it looks the same)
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
    if (svg) { const box = svg.getAttribute("viewBox") ? svg : null; const w = svg.getAttribute("width") || 24, h = svg.getAttribute("height") || 24; svg.outerHTML = `<svg class="bbac-nav-ic" width="${w}" height="${h}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>`; void box; }
    const go = e => { e.preventDefault(); e.stopPropagation(); this.open(); };
    copy.addEventListener("click", go, true); copy.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") go(e); });
    item.insertAdjacentElement("afterend", copy);
  },
  open() {
    if (this.page) return;
    const p = document.createElement("div"); p.className = "bbac-page"; this.page = p;
    p.innerHTML = `<div class="bbac-wrap"><header class="bbac-top"><div><h1>Back And Committed</h1><div class="bbac-sub">BetterBAC ${App.version}</div></div><button class="bbac-x" aria-label="Close">✕</button></header>
      <section class="bbac-card bbac-hero"><div class="bbac-day"></div>
        <div class="bbac-units"><div><b data-u="y">0</b><span>years</span></div><div><b data-u="d">0</b><span>days</span></div><div><b data-u="h">00</b><span>hours</span></div><div><b data-u="m">00</b><span>minutes</span></div><div><b data-u="s">00</b><span>seconds</span></div></div>
        <div class="bbac-secs"><b></b> seconds</div><div class="bbac-or"></div><div class="bbac-started"></div>
        <div class="bbac-next"><div class="bbac-next-t"></div><div class="bbac-bar"><i></i></div><div class="bbac-row"><span class="bbac-next-a"></span><span class="bbac-next-b"></span></div></div>
        <div class="bbac-btns"></div><div class="bbac-last"></div></section>
      <section class="bbac-card bbac-add" hidden></section>
      <section class="bbac-card"><h2>In the call now</h2><div class="bbac-now"><div class="bbac-muted">Loading…</div></div></section>
      <section class="bbac-card"><h2>Leaderboards</h2><div class="bbac-tabs"></div><ol class="bbac-lb"><li class="bbac-muted">Loading…</li></ol></section>
      <section class="bbac-card bbac-soon">Coming soon: the year heatmap with everyone's daily stats, hall of fame, badges, activity feed, today's stats, profile cards, compare, predictions, the ring screen and ringtones.</section></div>`;
    p.querySelector(".bbac-x").onclick = () => this.close();
    p.addEventListener("mousedown", e => { if (e.target === p) this.close(); });   // clicking outside the page closes it
    p.addEventListener("keydown", e => { if (e.key === "Escape") this.close(); });
    document.body.appendChild(p); p.tabIndex = -1; p.focus();
    this.drawButtons(); this.drawTabs(); this.tick(Date.now()); this.load(true);
  },
  close() { if (this.page) { this.page.remove(); this.page = null; } },
  drawButtons() {
    const b = this.page.querySelector(".bbac-btns"); b.innerHTML = "";
    const btn = (text, fn, cls = "") => { const x = document.createElement("button"); x.className = "bbac-btn " + cls; x.textContent = text; x.onclick = fn; b.appendChild(x); return x; };
    if (Discord.gc()) {
      btn("Open the GC", () => { if (Discord.openGC()) this.close(); else P.toast("Couldn't open the GC from here. Find it in your DMs.", "warn"); });
      btn("Join the call", () => {
        const r = Discord.join();
        if (r === "ok") this.close();
        else P.toast(r === "nocall" ? "There's no BAC call going right now." : r === "nobutton" ? "Couldn't find Discord's join button. Join from the GC instead." : "You're not in the GC.", "warn");
      }, "bbac-go");
    } else {
      btn("Ask to be added to the GC", async e => {
        const name = (Discord.person(Discord.me()) || [])[1] || (Discord.person(Discord.me()) || [])[0] || "";
        const r = await P.json(CONFIG.API + "/bb/addme", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key, name }) }).catch(() => ({ ok: false }));
        if (r.ok) { e.target.textContent = "Request sent"; e.target.disabled = true; }
        else P.toast("Couldn't send that. BetterBAC needs to report once first; try again in a minute.", "warn");
      }, "bbac-go");
    }
    btn("Tracker website", () => P.open(CONFIG.SITE + "tracker.html"));
  },
  drawTabs() {
    const T = [["time", "Call time"], ["week", "This week"], ["long", "Longest session"], ["msgs", "Messages"], ["weekMsgs", "Messages this week"], ["streak", "Streaks"]];
    const t = this.page.querySelector(".bbac-tabs"); t.innerHTML = "";
    for (const [k, l] of T) { const x = document.createElement("button"); x.textContent = l; x.className = k === this.board ? "on" : ""; x.onclick = () => { this.board = k; this.drawTabs(); this.drawBoard(); }; t.appendChild(x); }
  },
  async load(force) {
    if (!force && Date.now() - App.statsAt < CONFIG.STATS_EVERY) return;
    App.statsAt = Date.now();
    try { const r = await P.json(CONFIG.API + "/bb/stats"); if (r.ok) { App.stats = r.j; if (r.j.call) App.serverCall = r.j.call; } } catch (e) { /* */ }
    if (Discord.gc() && Date.now() - this.addAt > CONFIG.STATS_EVERY) {
      this.addAt = Date.now();
      try { const r = await P.json(CONFIG.API + "/bb/addme/list?key=" + Reporter.key); if (r.ok) this.addList = r.j.list || []; } catch (e) { /* */ }
    }
    if (this.page) { this.drawBoard(); this.drawNow(); this.drawAdd(); }
  },
  who(uid) {   // a name and picture for someone
    const s = App.stats && App.stats.people && App.stats.people[uid], p = Discord.person(uid);
    const name = (s && s.n) || (p && (p[1] || p[0])) || "someone";
    const pic = (s && s.a) || (p && p[2] ? `https://cdn.discordapp.com/avatars/${uid}/${p[2]}.png?size=64` : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(uid) >> 22n) % 6n)}.png`);
    return { name, pic, plugin: !!(s && s.p) };
  },
  row(uid, value, rank, extra) {
    const w = this.who(uid), li = document.createElement("li"); if (uid === Discord.me()) li.className = "me";
    li.innerHTML = `<span class="bbac-rank"></span><img alt=""><span class="bbac-name"></span><span class="bbac-val"></span>`;
    li.querySelector(".bbac-rank").textContent = "#" + rank; li.querySelector("img").src = w.pic;
    li.querySelector(".bbac-name").textContent = w.name; li.querySelector(".bbac-val").textContent = value;
    if (w.plugin) { const d = document.createElement("i"); d.className = "bbac-has"; d.title = "Has BetterBAC"; li.querySelector(".bbac-name").appendChild(d); }
    if (extra) li.title = extra; return li;
  },
  drawBoard() {
    const ol = this.page && this.page.querySelector(".bbac-lb"); if (!ol) return;
    const s = App.stats; ol.innerHTML = "";
    if (!s) { ol.innerHTML = '<li class="bbac-muted">Couldn\'t reach the BAC server. Trying again soon.</li>'; return; }
    const list = (s.lb && s.lb[this.board]) || [];
    if (!list.length) { ol.innerHTML = '<li class="bbac-muted">Nothing here yet.</li>'; return; }
    const timeBoard = ["time", "week", "long"].includes(this.board);
    const fmt = { msgs: v => nf(v) + " msgs", weekMsgs: v => nf(v) + " msgs", streak: v => v + (v === 1 ? " day" : " days") }[this.board] || (v => hms(v));
    list.slice(0, 25).forEach((x, i) => {
      const li = this.row(x[0], fmt(x[1]), i + 1, this.board === "long" && x[2] ? "Started " + when(x[2], true) : "");
      if (timeBoard) { li.dataset.uid = x[0]; li.dataset.base = x[1]; }   // call time keeps counting for whoever's in the call (Tab.tick)
      ol.appendChild(li);
    });
    this.tickBoard(Date.now());
  },
  tickBoard(now) {   // everyone in the call right now: their time goes up every second (the server's total + the time since it was counted)
    const s = App.stats; if (!s || !this.page || !App.callInfo().live) return;
    const live = new Set(Discord.gc() ? Discord.inCall() : (s.inNow || []).map(x => x[0])), ref = s.proc || s.at, starts = new Map((s.inNow || []).map(x => [x[0], x[1]]));
    for (const li of this.page.querySelectorAll(".bbac-lb li[data-uid]")) {
      const uid = li.dataset.uid; if (!live.has(uid)) continue;
      let v = +li.dataset.base + Math.max(0, now - ref);
      if (this.board === "long") { const st = starts.get(uid); v = st ? Math.max(+li.dataset.base, now - st) : +li.dataset.base; }
      const t = hms(v), el = li.querySelector(".bbac-val"); if (el.textContent !== t) el.textContent = t;
    }
  },
  drawNow() {
    const box = this.page && this.page.querySelector(".bbac-now"); if (!box) return;
    const live = Discord.gc() ? Discord.inCall() : null, s = App.stats;
    const starts = new Map(((s && s.inNow) || []).map(x => [x[0], x[1]]));
    const ids = live && live.length ? live : ((s && s.inNow) || []).map(x => x[0]);
    box.innerHTML = "";
    if (!ids.length) { box.innerHTML = '<div class="bbac-muted">Nobody right now.</div>'; return; }
    for (const uid of ids) {
      const w = this.who(uid), el = document.createElement("div"); el.className = "bbac-person";
      el.innerHTML = `<img alt=""><div><b></b><span class="bbac-sess"></span></div>`;
      el.querySelector("img").src = w.pic; el.querySelector("b").textContent = w.name;
      const st = starts.get(uid); el.querySelector(".bbac-sess").dataset.start = st || ""; el.querySelector(".bbac-sess").textContent = st ? "in for " + hms(Date.now() - st) : "just joined";
      box.appendChild(el);
    }
  },
  drawAdd() {
    const box = this.page && this.page.querySelector(".bbac-add"); if (!box) return;
    if (!this.addList.length) { box.hidden = true; return; }
    box.hidden = false; box.innerHTML = "<h2>Want to join the GC</h2>";
    for (const a of this.addList) {
      const row = document.createElement("div"); row.className = "bbac-person";
      row.innerHTML = `<img alt=""><div><b></b><span class="bbac-muted"></span></div><button class="bbac-btn bbac-go">Added ✓</button><button class="bbac-btn">Dismiss</button>`;
      const w = this.who(a.uid); row.querySelector("img").src = w.pic; row.querySelector("b").textContent = a.name || w.name;
      row.querySelector(".bbac-muted").textContent = "asked " + ago(a.at) + " · add them the normal way (you need to be Discord friends)";
      const done = status => async () => { await P.json(CONFIG.API + "/bb/addme/done", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key, uid: a.uid, status }) }).catch(() => 0); this.addList = this.addList.filter(x => x.uid !== a.uid); this.drawAdd(); };
      const [ok, no] = row.querySelectorAll("button"); ok.onclick = done("done"); no.onclick = done("no");
      box.appendChild(row);
    }
  },
  tick(now) {
    if (!this.page) return;
    const c = App.callInfo(), to = c.live ? now : c.end, q = parts(c.start, to), ms = Math.max(0, to - c.start);
    this.page.querySelector(".bbac-day").textContent = c.live ? "Day " + q.days.toLocaleString("en-US") : "The call ended";
    const u = { y: q.y, d: q.d, h: p2(q.h), m: p2(q.m), s: p2(q.s) };
    for (const el of this.page.querySelectorAll(".bbac-units [data-u]")) el.textContent = u[el.dataset.u];
    this.page.querySelector(".bbac-secs b").textContent = nf(ms / SEC);
    const wk = Math.floor(ms / (7 * DAY)), wd = Math.floor(ms % (7 * DAY) / DAY);   // the same time, counted other ways (never rounded up)
    this.page.querySelector(".bbac-or").innerHTML = [[wk, wk === 1 ? "week" : "weeks", wd ? ` ${wd} ${wd === 1 ? "day" : "days"}` : ""], [ms / DAY, "days"], [ms / HOUR, "hours"], [ms / MIN, "minutes"]].map(([n, l, x]) => `<span><b>${nf(n)}</b> ${l}${x || ""}</span>`).join("");
    this.page.querySelector(".bbac-started").textContent = "Started " + exactTime(c.start) + (c.live ? "" : " · ended " + exactTime(c.end));
    const m = Milestones.next(now), l = Milestones.last(now);
    const nt = this.page.querySelector(".bbac-next");
    if (m && c.live) {
      nt.hidden = false; const a = l ? l.at : c.start, pc = Math.min(100, Math.max(0, (now - a) / (m.at - a) * 100));
      this.page.querySelector(".bbac-next-t").textContent = `Next: ${m.name} in ${dhms(m.at - now)}`;
      this.page.querySelector(".bbac-bar i").style.width = pc.toFixed(2) + "%";
      this.page.querySelector(".bbac-next-a").textContent = l ? l.name : "the start";
      this.page.querySelector(".bbac-next-b").textContent = (Math.floor(pc * 10) / 10).toFixed(1) + "% · " + when(m.at, m.exact);
    } else nt.hidden = true;
    const s = App.stats, last = s && s.last;
    this.page.querySelector(".bbac-last").textContent = last ? `Last checked ${ago(last)}` + (App.me.admin ? ` · ${s.watching || 0} ${s.watching === 1 ? "install" : "installs"} watching` : "") : "";
    for (const el of this.page.querySelectorAll(".bbac-sess[data-start]")) { const st = +el.dataset.start; if (st) el.textContent = "in for " + hms(now - st); }
    this.tickBoard(now);
    if (now - App.statsAt > CONFIG.STATS_EVERY) this.load();
  },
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
  const btns = h("div", "bbac-set-btns");
  const b1 = h("button", "bbac-btn", "Check for updates"); b1.onclick = () => Updater.check(true);
  const b2 = h("button", "bbac-btn", "Open Back And Committed"); b2.onclick = () => Tab.open();
  btns.appendChild(b1); btns.appendChild(b2); root.appendChild(btns);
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
    ].join("\n");
  };
  fill(); const t = setInterval(() => { if (!root.isConnected) return clearInterval(t); fill(); }, 1000);
  return root;
}

/* ============================================ 11. START AND STOP ============================================ */
const CSS = `
.bbac-native{display:none!important}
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
.bbac-card{background:var(--background-secondary,#2b2d31);border-radius:14px;padding:14px;margin-top:12px}
.bbac-card h2{margin:0 0 8px;font-size:16px;color:var(--header-primary,#fff)}
.bbac-hero{background:linear-gradient(90deg,var(--bbac-g1,#000),var(--bbac-g2,#3533CD));color:#fff;text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.55)}
.bbac-day{font-size:20px;font-weight:800;color:var(--bbac-gt,#D9FFFF)}
.bbac-units{display:flex;justify-content:center;gap:8px;margin:10px 0 8px;flex-wrap:wrap}
.bbac-units div{background:rgba(0,0,0,.35);border-radius:12px;padding:10px 6px 7px;min-width:92px}
.bbac-units b{display:block;font-size:44px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;color:#fff}
.bbac-units span{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--bbac-gt,#D9FFFF)}
.bbac-secs{font-size:15px;margin:2px 0 6px}.bbac-secs b{font-size:26px;font-variant-numeric:tabular-nums;color:var(--bbac-gt,#D9FFFF)}
.bbac-or{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-bottom:8px;font-variant-numeric:tabular-nums}
.bbac-or span{background:rgba(0,0,0,.3);border-radius:999px;padding:4px 10px;font-size:13px}.bbac-or b{color:var(--bbac-gt,#D9FFFF)}
.bbac-started{font-size:12px}
.bbac-next{max-width:520px;margin:12px auto 0;text-align:left}.bbac-next-t{font-weight:700;font-variant-numeric:tabular-nums}
.bbac-bar{height:10px;border-radius:999px;background:rgba(0,0,0,.3);overflow:hidden;margin:6px 0 4px}.bbac-bar i{display:block;height:100%;width:0;background:var(--bbac-gt,#D9FFFF)}
.bbac-row{display:flex;justify-content:space-between;font-size:11px}
.bbac-btns{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px}
.bbac-btn{font:inherit;font-weight:700;font-size:13px;border:0;border-radius:10px;padding:9px 14px;cursor:pointer;background:var(--background-modifier-accent,rgba(255,255,255,.12));color:inherit;text-shadow:none}
.bbac-hero .bbac-btn{background:rgba(0,0,0,.35);color:#fff}
.bbac-btn.bbac-go,.bbac-hero .bbac-btn.bbac-go{background:var(--bbac-gt,#D9FFFF);color:#1a1a2e}.bbac-btn:disabled{opacity:.7;cursor:default}
.bbac-last{font-size:12px;margin-top:10px}
.bbac-muted{color:var(--text-muted,#999);font-size:13px}
.bbac-now{display:flex;flex-wrap:wrap;gap:8px}
.bbac-person{display:flex;align-items:center;gap:8px;background:var(--background-primary,#313338);border-radius:12px;padding:6px 10px 6px 6px}
.bbac-person img{width:32px;height:32px;border-radius:50%}.bbac-person b{display:block;font-size:13px;color:var(--header-primary,#fff)}.bbac-sess{font-size:12px;color:var(--text-muted,#aaa);font-variant-numeric:tabular-nums}
.bbac-add .bbac-person{margin-top:6px}.bbac-add .bbac-btn{margin-left:6px}
.bbac-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.bbac-tabs button{font:inherit;font-size:12px;font-weight:700;border:0;border-radius:999px;padding:6px 11px;cursor:pointer;background:var(--background-primary,#313338);color:var(--interactive-normal,#ccc)}
.bbac-tabs button.on{background:linear-gradient(90deg,var(--bbac-g1,#000),var(--bbac-g2,#3533CD));color:var(--bbac-gt,#D9FFFF);text-shadow:0 1px 2px rgba(0,0,0,.5)}
.bbac-lb{list-style:none;margin:0;padding:0}
.bbac-lb li{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:10px}.bbac-lb li:nth-child(odd){background:var(--background-primary,#313338)}
.bbac-lb li.me{outline:2px solid var(--bbac-g2,#3533CD)}
.bbac-lb img{width:28px;height:28px;border-radius:50%}.bbac-rank{width:34px;color:var(--text-muted,#aaa);font-size:12px;font-weight:700}
.bbac-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--header-primary,#fff);font-weight:600}
.bbac-val{font-variant-numeric:tabular-nums;font-weight:700}
.bbac-has{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--text-positive,#23a55a);margin-left:7px;vertical-align:middle}
.bbac-soon{font-size:13px;color:var(--text-muted,#aaa)}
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
