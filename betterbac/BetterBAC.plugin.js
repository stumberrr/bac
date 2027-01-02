/**
 * @name BetterBAC
 * @author stumberrr
 * @description A live timer for the BAC call, milestone popups, a BAC ring screen, and a Back And Committed tab with leaderboards, achievements and history. Reads what your Discord already shows. Never sends anything to Discord by itself.
 * @version 0.8.7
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
      7b. THE RING SCREEN             when the BAC call rings you: who's ringing, Join / Dismiss, your ringtones
      7c. WHO HAS BETTERBAC           the dot next to names in the GC and the badge in Discord profiles
      8. THE BACK AND COMMITTED TAB   the item under Quests and its page
      9. UPDATES                      gets new versions from the repo, so nobody has to reinstall
     10. THE SETTINGS                 the Settings page in the tab (BetterDiscord's plugin settings just open it)
     11. START AND STOP
   What it sends to the BAC server: whether the GC's call is going, who's in it, who's in the GC, names and
   profile pictures, the ids and senders of new GC messages (never what anyone says), who you rang in the BAC
   call (so their BetterBAC can say it was you; can be turned off), and suggestions you send.
   The only things that ever touch Discord are your own clicks: "Open the GC" and "Join the call" do exactly
   what Discord's own buttons do. (When you ring someone, BetterBAC only looks at it. It doesn't change it.)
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
  UPDATE_EVERY: 15 * 60e3,     // look for a new version every 15 minutes (and when Discord starts)
  // the call-day colors, same as Keep the Call Alive's LOGO_COLORS: a new gradient every 100 days [left, right, text]
  GRADIENTS: [["#000000", "#3533CD", "#D9FFFF"], ["#224AA8", "#B56FDC", "#A7D8FF"], ["#6815BB", "#F42400", "#FFBD59"], ["#60FFEC", "#E077FF", "#FAE46C"]],
};
// Every feature has a switch (in BetterDiscord: Plugins > BetterBAC > settings). [setting, label, what it does, starts on?]
const BAC_ICON = "M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z";   // a phone (the call): the tab and the top bar button
const FEATURES = [
  ["headerTimer", "Timer in the GC header", "How long the call has been going, at the top of the BAC GC."],
  ["jumpStart", "Jump to the start", "A button next to that timer that takes you to the \u201cstarted a call\u201d message."],
  ["dmTimer", "Timer in the DM list", "Next to the BAC GC in your DMs, when Discord doesn't show its own call timer there."],
  ["msgTimer", "Timer on the call message", "On the \"started a call\" message in the GC, in hours:minutes:seconds."],
  ["voiceTimer", "Timer in the voice panel", "The timer under \"Voice Connected\" while you're in the call."],
  ["tab", "Back And Committed tab", "The tab under Quests with the timer, leaderboards and stats."],
  ["gcButton", "BAC GC button", "A button in Discord's top bar, next to Inbox, that takes you straight to the BAC GC. Right-click it for more."],
  ["gcShortcut", "Shortcut to the BAC GC", "Ctrl+Shift+B (Cmd+Shift+B on a Mac) takes you to the BAC GC from anywhere in Discord, in place of Discord's soundboard shortcut."],
  ["joinAlerts", "Join alerts", "When someone you starred joins the BAC call, or unmutes or undeafens after a minute or more, while you're not in it. Star people from their profile in the tab."],
  ["streakSaver", "Streak reminder", "If you're on a streak and haven't been in the call yet today, a reminder at 9 PM New York time (streak days end at midnight there).", false],
  ["awaySummary", "While you were away", "When you open Discord after 3 hours or more, one popup with what happened in the BAC call since."],
  ["tempMute", "Temp mute", "Right-click someone: mute them just for you for 10 minutes, an hour, the rest of the day, or as long as you pick. They're unmuted by themselves when it's up."],
  ["passAlerts", "Leaderboard passes", "A card when you pass someone or someone passes you, on any leaderboard, at any spot."],
  ["passSounds", "Leaderboard pass sounds", "A good sound when you move up a leaderboard, a bad one when you move down, and \u201chey look\u201d when two others in a top 10 switch places."],
  ["top3Alerts", "Top 10 changes", "A card when two people in the top 10 of any leaderboard switch places."],
  ["sugSounds", "Suggestion reply sounds", "A BAC voice line with the card when your suggestion is added or fixed (\u201cwe did it\u201d or \u201cStumberr approved\u201d), or declined (\u201cthat is just so funny\u201d or \u201cMortimer said no, I can't join the show\u201d)."],
  ["tierAlerts", "Badge tiers", "A card when one of your progress badges reaches a new tier."],
  ["pollAlerts", "New polls", "A card when someone in the GC posts a poll."],
  ["wheelAlerts", "Wheel spins", "A card with where the GC's wheel of names landed, when you weren't watching."],
  ["sugAlerts", "Suggestion replies", "A card when an admin answers a suggestion you sent from BetterBAC: added, fixed, seen, declined, or a reply in their own words. Admins also get one for each new suggestion."],
  ["milestones", "Milestone popups", "A popup when the call hits a milestone, like 400 days."],
  ["cheers", "Celebrate each other", "A popup when someone in the GC earns an achievement or hits a big number: every 1,000 messages, every day and every 100 hours in the call. Only while you're in the call or looking at the GC."],
  ["confetti", "Confetti", "Confetti with milestone popups and celebrations."],
  ["ringScreen", "BAC ring screen", "When the BAC call rings you: who's ringing you, the call's clock, who's in it, Join and Dismiss (instead of Discord's small popup)."],
  ["ringtone", "BAC ringtones", "When the BAC call rings you, plays the ringtone you pick below instead of Discord's ring: one for everyone, or one per person."],
  ["ringTell", "Say it's me when I ring someone", "When you ring people in the BAC call, their BetterBAC can say it's you (and play the ringtone they picked for you). This goes through the BAC server, never Discord."],
  ["nameBadges", "Dots next to names in the GC", "A small dot next to Active BetterBAC Users (people who used it in the past 7 days), with their call time when you hover it."],
  ["profileBadge", "Active BetterBAC User badge", "A badge in the Discord profiles of Active BetterBAC Users. Click it to see their BetterBAC profile."],
  ["chime", "Milestone chime", "A short sound with milestone popups and celebrations."],
  ["achSound", "Mortimer for achievements", "Mortimer's guarantee line with each achievement celebration (in place of the chime)."],
  ["hourly", "Mortimer every hour", "Each time the call reaches another hour, Mortimer says \u201cWe reached another hour in the call!\u201d Only while you're in the call."],
  ["longCalls", "Longest group calls board", "Every 5 minutes, tells the longest group calls board (a separate website) that the BAC call is still going, as live proof. It sends the GC's id and name, how many people are in the GC and in the call, and which call it is. Only for the BAC GC, and not while the LongestCalls plugin is on (it sends its own)."],
  ["lcAlerts", "Longest calls board moves", "A card when BAC moves up or down on the longest group calls board, with why (checked every 5 minutes)."],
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
  // web requests go to the BAC server, GitHub and the longest group calls board only. BetterDiscord's fetch runs outside the page (no CORS).
  fetch(url, opt) { const f = BdApi.Net && BdApi.Net.fetch ? BdApi.Net.fetch.bind(BdApi.Net) : window.fetch.bind(window); return f(url, opt); },
  async json(url, opt) { const r = await P.fetch(url, opt); let j = {}; try { j = await r.json(); } catch (e) { j = {}; } return { ok: P.ok(r), status: r.status, j }; },
  ok: r => (typeof r.ok === "boolean" ? r.ok : r.status >= 200 && r.status < 300),
  log(...a) { console.log("%c[BetterBAC]", "color:#8b8dff;font-weight:bold", ...a); if (a[1] instanceof Error) Errs.add(a[0], a[1]); },
  open(url) { try { window.open(url, "_blank"); } catch (e) { /* */ } },
};
const settings = Object.assign(Object.fromEntries(FEATURES.map(f => [f[0], f[3] !== false])), P.load("settings", {}));
const saveSettings = () => P.save("settings", settings);
if (P.load("settingsV", 1) < 2) { settings.autoUpdate = true; P.save("settingsV", 2); if (P.load("settings", null)) saveSettings(); }   // 0.2.1: updates install without asking (the old default was to ask)
if (P.load("settingsV", 1) < 3) { settings.gcShortcut = true; P.save("settingsV", 3); if (P.load("settings", null)) saveSettings(); }   // 0.5.2: Ctrl+Shift+B is on for everyone (0.5.1 had it off)

/* ============================================ 3. READING DISCORD ============================================ */
// Everything here only READS what your Discord app already has in memory. Nothing here sends anything to Discord,
// except join() and openGC(), which run only when you click them, and do the same as Discord's own buttons.
const Discord = {
  connectedAt: Date.now(), subs: [],
  init() {
    const W = BdApi.Webpack, F = W.Filters, find = (f, o) => { try { return W.getModule(f, o); } catch (e) { return null; } };
    const store = n => { try { return W.getStore(n); } catch (e) { return null; } };
    this.Users = store("UserStore"); this.Channels = store("ChannelStore"); this.Voice = store("VoiceStateStore");
    this.Calls = store("CallStore"); this.Selected = store("SelectedChannelStore"); this.Messages = store("MessageStore");
    this.Dispatcher = find(F.byKeys("dispatch", "subscribe", "unsubscribe"), { searchExports: true }) || find(m => m && typeof m.dispatch === "function" && typeof m.subscribe === "function");
    this.VoiceActions = find(F.byKeys("selectVoiceChannel"), { searchExports: true }) || find(F.byKeys("selectVoiceChannel"));
    this.transitionTo = find(F.byStrings("transitionTo - Transitioning to"), { searchExports: true });
    this.Jump = find(F.byKeys("jumpToMessage"), { searchExports: true }) || find(F.byKeys("jumpToMessage"));
    this.Audio = find(F.byKeys("toggleLocalMute"), { searchExports: true }) || find(F.byKeys("toggleLocalMute")); this.Media = store("MediaEngineStore"); this.Speaking = store("SpeakingStore");   // (temp mute: Discord's own "Mute" for one person, just for you)
  },
  jumpTo(msg) {   // a message in the GC, the way a message link goes there (only when you click the button)
    if (!msg) return false;
    if (this.transitionTo) { try { this.transitionTo(`/channels/@me/${CONFIG.GC}/${msg}`); return true; } catch (e) { /* try the other way */ } }
    if (this.Jump && this.Jump.jumpToMessage) { try { this.Jump.jumpToMessage({ channelId: CONFIG.GC, messageId: msg, flash: true }); return true; } catch (e) { /* */ } }
    return false;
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
  voiceStates() {   // Discord's voice state for everyone in the GC's call, by user
    const V = this.Voice; if (!V) return {};
    let s = null;
    try { s = V.getVoiceStatesForChannel ? V.getVoiceStatesForChannel(CONFIG.GC) : null; } catch (e) { s = null; }
    if (Array.isArray(s)) return Object.fromEntries(s.filter(x => x && (x.userId || x.user_id)).map(x => [String(x.userId || x.user_id), x]));
    if (!s && V.getAllVoiceStates) { try { s = {}; for (const g of Object.values(V.getAllVoiceStates() || {})) for (const [uid, v] of Object.entries(g || {})) if (v && v.channelId === CONFIG.GC) s[uid] = v; } catch (e) { s = null; } }
    return s || {};
  },
  inCall() { return Object.keys(this.voiceStates()); },   // who's in the GC's call right now
  voiceFlags() {   // who's muted (1) or deafened (2, or 3 with both) in the GC's call: what Discord shows everyone in the call
    const out = {};
    for (const [u, v] of Object.entries(this.voiceStates())) { const f = v ? (v.selfMute || v.mute || v.self_mute ? 1 : 0) | (v.selfDeaf || v.deaf || v.self_deaf ? 2 : 0) : 0; if (f) out[String(u)] = f; }
    return out;
  },
  media() {   // who's screen sharing (1) or has a camera on (2), and 4 when this install can see their camera hasn't changed for a minute
    const out = {};
    for (const [u, v] of Object.entries(this.voiceStates())) { if (!v) continue; const s = v.selfStream || v.self_stream, c = v.selfVideo || v.self_video, f = (s ? 1 : 0) | (c ? 2 : 0) | (c && CamCheck.still(String(u)) ? 4 : 0); if (f) out[String(u)] = f; }
    return out;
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
const ago = ms => { const s = Math.floor((Date.now() - ms) / SEC); return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + " min ago" : s < 86400 ? Math.floor(s / 3600) + " h ago" : (d => d === 1 ? "1 day ago" : d + " days ago")(Math.floor(s / 86400)); };

/* ============================================== 5. THE REPORTER ============================================== */
// Tells the BAC server what this Discord sees. Never talks to Discord.
const Reporter = {
  seen: [], skew: 0, firsts: [], firstSent: new Set(),
  seenAfter(id) {   // messages seen here that are newer than the server's newest counted one: {uid: count}
    const out = {}; let top; try { top = BigInt(id); } catch { return out; }
    for (let i = this.seen.length - 1; i >= 0; i--) { const [m, u] = this.seen[i]; let v; try { v = BigInt(m); } catch { continue; } if (v <= top) break; out[u] = (out[u] || 0) + 1; }
    return out;
  },
  key: null, queue: [], dels: [], sent: new Set(), startedAt: Date.now(), ended: null, goneAt: null, lastSent: 0, okAt: 0, status: "starting", lastMembers: "", lastPeople: "", peopleAt: 0, lastSet: "", lastVs: "{}", vsT: 0, timer: 0, soon: 0, tzSent: null, tzAt: 0,
  init() {
    this.key = P.load("key", null);
    if (!/^[0-9a-f]{64}$/.test(this.key || "")) { this.key = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, "0")).join(""); P.save("key", this.key); }
    this.queue = P.load("queue", []); this.dels = P.load("dels", []);
    const tz = P.load("tzSent", null); if (Array.isArray(tz)) { this.tzSent = tz[0]; this.tzAt = +tz[1] || 0; }
  },
  schedule() { clearTimeout(this.timer); this.timer = setTimeout(() => this.send(), Discord.call() ? CONFIG.REPORT_EVERY : CONFIG.REPORT_QUIET); },
  soonish(ms = CONFIG.CHANGE_WAIT) { clearTimeout(this.soon); this.soon = setTimeout(() => this.send(), ms); },
  async send() {
    clearTimeout(this.soon); clearTimeout(this.vsT);
    const now = Date.now(), gap = now - this.lastSent;
    if (gap < CONFIG.SERVER_GAP) return this.soonish(CONFIG.SERVER_GAP - gap);
    const me = Discord.me(); if (!me) return this.schedule();
    const gc = !!Discord.gc(), call = Discord.call();
    const body = { v: App.version, key: this.key, me, gc, callKnown: call !== undefined, seen: now - Discord.connectedAt > 60e3 };
    let mk = "", pk = "";
    if (gc) {
      if (call && call.msg) body.call = { msg: call.msg, in: Discord.inCall(), vs: Discord.voiceFlags(), md: Discord.media() };
      else if (call === null) { body.call = null; if (this.goneAt) body.gone = { at: this.goneAt }; }
      if (this.ended) body.ended = this.ended;
      const members = Discord.members(), ids = new Set([...members, ...(body.call ? body.call.in : []), me]), people = {};
      for (const id of ids) { const p = Discord.person(id); if (p) people[id] = p; }
      mk = members.slice().sort().join(","); pk = JSON.stringify(people);
      const stale = now - this.peopleAt > 30 * MIN;
      if (mk !== this.lastMembers || stale) body.members = members;
      if (pk !== this.lastPeople || stale) body.people = people;
      body.msgs = this.queue.slice(0, 500); body.del = this.dels.slice(0, 500); if (this.firsts.length) body.firsts = this.firsts.slice(0, 10);
    } else { const p = Discord.person(me); if (p) body.people = { [me]: p }; }
    const talk = gc && body.call && body.call.in && body.call.in.includes(me) ? Talk.take(now) : (Talk.take(now), null); if (talk) { body.talk = talk; const sp = Talk.takeBest(now); if (sp) body.speech = sp; body.lm = body.call.in.filter(u => u !== me && TempMute.muted(u)).length; } else { const sp = Talk.takeBest(now); if (sp) body.speech = sp; }   // lm: how many in the call you've muted for yourself (the server takes talking from someone who hears everyone when it can)
    const er = Errs.take(); if (er) body.errs = er;
    if (!this.healthAt || now - this.healthAt > HOUR) { this.healthAt = now; body.health = Health.check(); }   // (once an hour: which parts couldn't be found)
    const tz = settings.shareTz === false ? "" : TZ.here();   // your time zone (like America/New_York): when it's new or changed, and once a day
    if (tz !== null && (tz !== this.tzSent || now - this.tzAt > 864e5)) body.tz = tz;
    this.lastSent = now;
    try {
      const r = await P.json(CONFIG.API + "/bb/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) { Talk.back(body.talk, body.speech); Errs.back(body.errs); if (body.health) this.healthAt = 0; }
      if (r.ok && r.j && +r.j.t) { const back = Date.now(); if (back - now < 5000) this.skew = +r.j.t - (now + back) / 2; }   // (how far the server's clock is from this one: the live talking numbers line up with the server's)
      if (r.status === 429) this.status = "waiting";
      else if (!r.ok) this.status = "error: " + (r.j.error || r.status);
      else {
        this.status = "ok"; this.okAt = now;
        if (body.msgs) this.queue.splice(0, body.msgs.length);
        if (body.firsts) this.firsts.splice(0, body.firsts.length);
        if (body.del) this.dels.splice(0, body.del.length);
        if (body.ended) this.ended = null;
        if (body.members) this.lastMembers = mk;
        if (body.people) { this.lastPeople = pk; this.peopleAt = now; }
        if ("tz" in body) { this.tzSent = body.tz; this.tzAt = now; P.save("tzSent", [body.tz, now]); for (const u of [Tab.ui, Tab.sideUi, Tab.soloUi]) if (u && u.tzStale) u.tzStale(); }
        App.onReport(r.j);
      }
    } catch (e) { this.status = "offline"; Talk.back(body.talk); }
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
      this.seen.push([String(m.id), String(m.author.id)]); if (this.seen.length > 4000) this.seen.splice(0, 1000);
    });
    Discord.on("LOAD_MESSAGES_SUCCESS", e => {   // the GC's messages loaded: count the recent ones nobody with BetterBAC saw come in (the server skips ones it has)
      if (!isGC(e.channelId) || !Array.isArray(e.messages)) return;
      const since = Date.now() - 6 * HOUR + 60e3, cur = App.callInfo(); let n = 0;
      for (const m of e.messages) {
        if (!m || !/^\d{17,20}$/.test(String(m.id))) continue;
        if (m.call && m.call.ended_timestamp && String(m.id) === cur.msg && cur.live) this.ended = { msg: String(m.id), at: Date.parse(m.call.ended_timestamp) };   // (the exact end, if it ended while nobody watched)
        const at = snowAt(String(m.id));
        if (!m.author || ![0, 19].includes(m.type) || at < since || at > this.startedAt || this.sent.has(String(m.id))) continue;   // (after this started, they came in live)
        this.sent.add(String(m.id)); this.queue.push([String(m.id), String(m.author.id)]); n++;
      }
      // the first real message after a midnight (New York time), when this page also has the one before it: the first of that day, sent even if it's too old to count (up to 30 hours)
      const page = e.messages.filter(m => m && /^\d{17,20}$/.test(String(m.id))).map(m => [snowAt(String(m.id)), m]).sort((a, b) => a[0] - b[0]);
      for (let i = 1, day = null; i < page.length; i++) {
        const [at, m] = page[i]; if (et(page[i - 1][0]).day !== et(at).day) day = et(at).day;
        if (day && day === et(at).day && m.author && [0, 19].includes(m.type)) { if (at > Date.now() - 30 * HOUR && !this.firstSent.has(String(m.id))) { this.firstSent.add(String(m.id)); this.firsts.push([String(m.id), String(m.author.id)]); n++; } day = null; }
      }
      if (n || this.ended) this.soonish(3000);
    });
    Discord.on("MESSAGE_DELETE", e => { if (isGC(e.channelId) && e.id) this.dels.push(String(e.id)); });
    Discord.on("MESSAGE_DELETE_BULK", e => { if (isGC(e.channelId) && Array.isArray(e.ids)) this.dels.push(...e.ids.map(String)); });
    Discord.on("MESSAGE_UPDATE", e => {   // Discord changes the "started a call" message when the call ends: that's the exact end time
      const m = e.message; if (!m || !isGC(m.channel_id || m.channelId) || !m.call || !m.call.ended_timestamp) return;
      this.ended = { msg: String(m.id), at: Date.parse(m.call.ended_timestamp) }; this.soonish();
    });
    Discord.on("CALL_CREATE", e => { if (isGC(e.channelId)) { this.goneAt = null; this.soonish(); App.tick(); Ring.check(); } });
    Discord.on("CALL_UPDATE", e => { if (isGC(e.channelId)) { this.soonish(); App.tick(); Ring.check(); } });
    Discord.on("CALL_DELETE", e => { if (isGC(e.channelId)) { this.goneAt = Date.now(); this.soonish(); App.tick(); Ring.check(); } });
    Discord.on("VOICE_STATE_UPDATES", () => { Ring.check(); const sig = Discord.inCall().sort().join(","), vs = JSON.stringify(Discord.voiceFlags());
      if (sig !== this.lastSet) { this.lastSet = sig; this.lastVs = vs; this.soonish(); App.tick(); }
      else if (vs !== this.lastVs) { this.lastVs = vs; clearTimeout(this.vsT); this.vsT = setTimeout(() => this.send(), 8e3 + Math.random() * 4e3); } });   // (someone muted or deafened: no rush, and a few changes in a row go in one report)
  },
};

/* ============================================== 6. THE TIMERS ============================================== */
const App = {
  version: "0.8.7", status: null, serverCall: null, stats: null, statsAt: 0, tickT: 0, obs: null, obsT: 0, me: { out: false },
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
    if (!Reporter.okAt) return;   // (the server doesn't know this install until its first report)
    try { const r = await P.json(CONFIG.API + "/bb/me?key=" + Reporter.key); if (r.ok) { const was = this.me.admin; this.me = r.j; if (was !== this.me.admin) Tab.redraw(); } } catch (e) { /* later */ }
  },
  async link() {   // opens the BAC site to link this install to your BAC account, then watches for it
    const r = await P.json(CONFIG.API + "/bb/link/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key }) }).catch(() => ({ ok: false, j: {} }));
    if (!r.ok) return P.toast(r.j.error || "Couldn't start linking. Try again in a minute.", "error");
    P.open(CONFIG.SITE + "link.html#" + r.j.code);
    const t0 = Date.now(), poll = async () => { await this.loadMe(); if (this.me.linked) { P.toast("Linked to your BAC account." + (this.me.admin ? " Admin tools are in the Back And Committed tab, under Admin." : ""), "success"); Tab.redraw(); return; } if (Date.now() - t0 < 10 * MIN) setTimeout(poll, 3000); };
    setTimeout(poll, 4000);
  },
  async unlink() { await P.json(CONFIG.API + "/bb/link/remove", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key }) }).catch(() => 0); await this.loadMe(); Tab.redraw(); },
  onReport(j) {
    if (!this.meAt || Date.now() - this.meAt > 10 * MIN) { this.meAt = Date.now(); this.loadMe(); }
    if (j.call) this.serverCall = j.call;
    if (typeof j.out === "boolean") this.me.out = j.out;
    if (j.sug) { Reporter.sug = j.sug; if (typeof j.sug.polls === "number") this.polls = j.sug.polls; }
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
  tick() { try { this.tick1(); } catch (e) { P.log("tick", e); } },   // (an error is counted, and the next second tries again)
  tick1() {   // every second: the timers, colors and milestone checks
    const now = Date.now(); this.colors(now);
    const text = this.timerText(now), h = this.timerText(now, "hms"), tip = this.nextText(now);
    for (const el of document.querySelectorAll(".bbac-timer-text")) { const t = el.dataset.fmt === "hms" ? h : text; if (el.textContent !== t) el.textContent = t; }
    for (const nav of document.querySelectorAll(".bbac-nav")) { let b = nav.querySelector(".bbac-badge"); const n = this.polls || 0; if (!n) { if (b) b.remove(); continue; } if (!b) { b = document.createElement("span"); b.className = "bbac-badge"; (nav.querySelector("a") || nav).appendChild(b); } if (b.textContent !== String(n)) b.textContent = n; b.title = n === 1 ? "A new poll" : n + " new polls"; }   // (polls you haven't answered)
    for (const el of document.querySelectorAll(".bbac-timer")) el.title = tip;
    Milestones.check(now);
    Hourly.check(now);
    Cheers.tick(now);
    Alerts.check(now); Streak.check(now); Away.tick(now); SugAlerts.tick(now); PollAlerts.tick(now); WheelAlerts.tick(now); Alarm.tick(now); Passes.tick(now); LcAlerts.tick(now); TempMute.tick(now); CamCheck.tick(now);
    if (Talk.here()) { Talk.keep(now); if (!Talk.wasHere || now - (Talk.seedAt || 0) > 30e3) { Talk.seedAt = now; Talk.seed(now, false); } } Talk.wasHere = Talk.here();
    Ring.check();
    Tab.tick(now);
  },
  place() {   // put the timers (and the tab) where they belong; Discord redraws often, so this runs whenever the page changes
    for (const [k, f] of [["header", () => Spots.header()], ["dm", () => Spots.dm()], ["voice", () => Spots.voice()], ["message", () => Spots.message()], ["tab", () => Tab.place()], ["top bar", () => TopBtn.place()], ["name badges", () => NameBadges.place()], ["profile badges", () => ProfileBadges.place()]]) { try { f(); } catch (e) { P.log("place " + k, e); } }   // (one part failing doesn't stop the others)
  },
};
// The BAC GC button: in Discord's top bar, just before Inbox (and Help). Those are found by what they are (Inbox's label, Help's
// link to Discord's support site), not by Discord's class names, and the button copies Inbox's look so it matches.
const TopBtn = {
  find() {   // Inbox (or Help) in the top bar, and the outermost box around it
    const top = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.top < 90; };
    const inbox = [...document.querySelectorAll('[aria-label="Inbox"]')].find(el => top(el) && !el.closest(".bbac-gcbtn"));
    const help = [...document.querySelectorAll('a[href^="https://support.discord.com"]')].find(top);
    const btn = inbox || help; if (!btn) return null;
    let box = btn; while (box.parentElement && box.parentElement.children.length === 1 && box.parentElement !== document.body) box = box.parentElement;   // (a wrapper around it, like Inbox's popout)
    return { btn, box };
  },
  place() {
    const old = document.querySelector(".bbac-gcbtn");
    if (!settings.gcButton || !Discord.gc()) { if (old) old.remove(); return; }
    const f = this.find(); if (!f) return;
    if (old && old.nextElementSibling === f.box && old.dataset.v === App.version) return;
    if (old) old.remove();
    const b = document.createElement("div"), s = f.btn.querySelector("svg");
    b.className = [...f.btn.classList].filter(c => !/selected|active|open/i.test(c)).join(" ") + " bbac-gcbtn";
    b.dataset.v = App.version; b.setAttribute("role", "button"); b.setAttribute("tabindex", "0"); b.setAttribute("aria-label", "BAC GC");
    b.innerHTML = `<svg${s && s.getAttribute("class") ? ` class="${esc(s.getAttribute("class"))}"` : ""} width="${(s && s.getAttribute("width")) || 20}" height="${(s && s.getAttribute("height")) || 20}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${BAC_ICON}"/></svg>`;
    try { BdApi.UI.createTooltip(b, "BAC GC", { side: "bottom" }); } catch (e) { b.title = "BAC GC"; }   // (Discord's own tooltip, like Inbox's)
    const go = e => { e.preventDefault(); e.stopPropagation(); if (!Discord.openGC()) P.toast("Couldn't open the BAC GC from here. Find it in your DMs.", "warn"); };
    b.addEventListener("click", go); b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") go(e); });
    b.addEventListener("contextmenu", e => this.menu(e));
    f.box.insertAdjacentElement("beforebegin", b);
  },
  menu(e) {   // right-click: the GC, join the call, the tab, the live page
    e.preventDefault(); e.stopPropagation();
    for (const o of document.querySelectorAll(".bbac-menu")) o.remove();
    const inIt = Discord.inCall().includes(Discord.me()), items = [["Open the BAC GC", () => Discord.openGC()], Discord.call() && !inIt ? ["Join the call", joinNow] : null, ["Open the BAC tab", () => Tab.openSide()], ["Live page", () => P.open(CONFIG.SITE + "live.html")]].filter(Boolean);
    const m = document.createElement("div"); m.className = "bbac-menu"; m.setAttribute("role", "menu");
    const close = () => { m.remove(); document.removeEventListener("mousedown", away, true); document.removeEventListener("keydown", key, true); window.removeEventListener("blur", close); };
    const away = ev => { if (!m.contains(ev.target)) close(); }, key = ev => { if (ev.key === "Escape") { ev.stopPropagation(); close(); } };
    for (const [label, fn] of items) { const b = document.createElement("button"); b.className = "bbac-menu-i"; b.setAttribute("role", "menuitem"); b.textContent = label; b.onclick = ev => { ev.stopPropagation(); close(); fn(); }; m.appendChild(b); }
    document.body.appendChild(m);
    m.style.left = Math.max(8, Math.min(e.clientX, innerWidth - m.offsetWidth - 8)) + "px"; m.style.top = Math.max(8, Math.min(e.clientY, innerHeight - m.offsetHeight - 8)) + "px";
    setTimeout(() => { document.addEventListener("mousedown", away, true); document.addEventListener("keydown", key, true); window.addEventListener("blur", close); });
  },
  stop() { for (const el of document.querySelectorAll(".bbac-gcbtn,.bbac-menu")) el.remove(); },
};
// Talking (the Yapper leaderboards): how long each person talks, from Discord's speaking light (the green ring everyone in the
// call sees), only while you're in the BAC call. Nothing about what's said: only when the ring is on. Sent with each report;
// the server counts one BetterBAC's at a time, so two people with BetterBAC in the call don't count it twice.
const Talk = {
  on: {}, run: {}, acc: {}, log: [], sb: {}, sp: {}, best: {}, done: {}, known: {},
  load() {
    const s = P.load("speechDone", null); if (s && s.day === et(Date.now()).day && s.done) { this.done = s.done; this.best = Object.assign({}, s.done); }   // (after a reload: today's speeches again, and sent again in case the server missed them)
    const l = P.load("speechLive", null), now = Date.now();   // speeches that were going on when Discord reloaded (within 30 seconds): they carry on if that person is still talking
    if (l && l.sp && now - l.at < 30e3) for (const [u, c] of Object.entries(l.sp)) if (c && !c.noise) this.sp[u] = Object.assign({}, c, { e: l.at });
    this.seed(now, true);
  },
  seed(now, bridge) {   // who's talking right now (Discord only says when it changes, so after a reload or joining the call it's asked)
    if (!this.here() || !Discord.Speaking) return;
    for (const u of Discord.inCall()) {
      let on = false; try { on = !!Discord.Speaking.isSpeaking(u); } catch (e) { on = false; }
      if (!on || this.on[u] || this.sb[u] > now) continue;
      this.on[u] = this.run[u] = now;
      const c = this.sp[u]; if (c && (bridge || now - c.e <= this.GAP)) c.e = now; else { this.finish(u); this.sp[u] = { s: now, e: now, noise: false }; }   // (a reload in the middle of a speech: the speech goes on)
    }
  },
  keep(now) {   // every 5 seconds at most (saving writes a file): what's going on, for a reload, and today's finished speeches when they changed
    if (now - (this.keptAt || 0) < 5000) return; this.keptAt = now;
    const sp = {}; for (const [u, c] of Object.entries(this.sp)) if (!c.noise) sp[u] = { s: c.s, e: this.on[u] ? now : c.e, br: c.br || 0 };
    const any = Object.keys(sp).length > 0; if (any || this.keptAny) P.save("speechLive", { at: now, sp }); this.keptAny = any;
    if (this.doneDirty) { this.doneDirty = false; P.save("speechDone", { day: et(now).day, done: this.done }); }
  },
  NOISE: 5 * MIN, GAP: 2e3, LONG: 24 * HOUR,   // (no real limit on how long a speech can be: only the 5-minute stuck ring rule)   // a ring that stays on for 5 minutes straight is noise (white noise, music, a fan), not talking; a speech goes on while every pause is under 2 seconds
  here() { return Discord.myVoice() === CONFIG.GC; },
  speak(e) {
    if (!e || (e.context && e.context !== "default") || !this.here()) return;
    const u = String(e.userId || ""), f = e.speakingFlags != null ? +e.speakingFlags : e.speaking ? 1 : 0, now = Date.now(); if (!u) return;
    if ((f & 5) && !(this.sb[u] > now)) {   // (1 the voice, 4 priority speaker; 2 is a stream's sound, not talking)
      if (this.on[u]) return; this.on[u] = this.run[u] = now;
      const c = this.sp[u]; if (!c || now - c.e > this.GAP) { this.finish(u); this.sp[u] = { s: now, e: now, noise: false }; }
    } else this.end(u, now);
  },
  part(u, now) {   // the ring's time from the last count to now that counts (none past 5 minutes straight)
    const t = this.on[u], r = this.run[u] || t; let c = this.sp[u];
    if (now - r > this.NOISE && c && !c.noise) { c.e = r; this.finish(u); c = this.sp[u] = { s: r, e: r, noise: true, br: 0 }; }   // (a ring stuck on for 5 minutes, like music or a fan: the talking before it is still a speech, and from where it got stuck it's noise)
    const d = Math.max(0, Math.min(now, r + this.NOISE, t + 10 * MIN) - t);
    if (d) { this.acc[u] = (this.acc[u] || 0) + d; this.log.push([u, t, t + d]); }
    if (c) c.e = now;
  },
  end(u, now) { if (!this.on[u]) return; this.part(u, now); delete this.on[u]; delete this.run[u]; const c = this.sp[u]; if (c) c.br = (c.br || 0) + 1; },   // (br: the pauses in it; real talking has lots, a stuck mic has none)
  finish(u) {   // a speech is over: the longest one since the last report is sent (noise never counts)
    const c = this.sp[u]; delete this.sp[u]; if (!c || c.noise) return;
    const ms = c.e - c.s; if (ms < 3000 || ms > this.LONG) return;
    if (!this.best[u] || ms > this.best[u][0]) this.best[u] = [ms, c.s];
    if (!this.done[u] || ms > this.done[u][0]) this.done[u] = [ms, c.s];   // (kept here too: the leaderboard shows it before the server has it)
    if (ms > (this.known[u] || 0)) Reporter.soonish(2000);   // (a new best: tell the server now, not at the next report)
    this.doneDirty = true;   // (saved with the next keep(): a reload of Discord keeps today's, till the server has them)
  },
  effect(e) {   // a soundboard sound: Discord lights their ring while it plays, but that's not talking (sounds are 5 seconds at most)
    if (!e || !e.soundId || !this.here()) return; const u = String(e.userId || ""); if (!u) return;
    const now = Date.now(); this.sb[u] = now + 6000; this.end(u, now);
  },
  take(now) {   // everyone's talking since the last report (whoever's talking right now: up to now), or null when you're not in the call
    if (!this.here()) { for (const u of Object.keys(this.sp)) this.finish(u); this.on = {}; this.run = {}; this.acc = {}; this.log = []; this.sp = {}; return null; }   // (left the call: speeches going on end where they were last heard, and still go out with the next report)
    for (const u of Object.keys(this.on)) { this.part(u, now); this.on[u] = now; }
    for (const [u, c] of Object.entries(this.sp)) if (!this.on[u] && now - c.e > this.GAP) this.finish(u);
    this.log = this.log.filter(x => x[2] > now - 20 * MIN);
    const out = this.acc; this.acc = {}; return out;
  },
  current(now) {   // speeches going on right now: {uid: ms} (not noise; any length up to a day)
    const out = {}; for (const [u, v] of Object.entries(this.done)) out[u] = v[0];   // (speeches that ended, whether or not the server has them yet)
    if (!this.here()) return out;
    for (const [u, c] of Object.entries(this.sp)) {
      if (!this.on[u] && now - c.e > this.GAP) { this.finish(u); if (this.done[u]) out[u] = Math.max(out[u] || 0, this.done[u][0]); continue; }   // (it just ended)
      if (c.noise || (this.on[u] && now - (this.run[u] || now) > this.NOISE)) continue;
      const ms = (this.on[u] ? now : c.e) - c.s; if (ms >= 3000 && ms <= this.LONG && ms > (out[u] || 0)) out[u] = ms;
      if (ms > (this.known[u] || 0) + 3000 && ms - ((this.sentMs || (this.sentMs = {}))[u] || 0) >= 10000) { this.sentMs[u] = ms; Reporter.soonish(2000); }   // (beating their best right now: the server gets it every 10 seconds or so)
    }
    return out;
  },
  ongoing(u, now) { const c = this.sp[u]; if (!c || c.noise || !this.here() || (this.on[u] && now - (this.run[u] || now) > this.NOISE) || (!this.on[u] && now - c.e > this.GAP)) return 0; return (this.on[u] ? now : c.e) - c.s; },   // (your speech going on right now)
  talking(now) { const out = new Set(); if (!this.here()) return out; for (const [u, t] of Object.entries(this.on)) if (now - (this.run[u] || t) <= this.NOISE) out.add(u); return out; },
  lasts(now) {   // when each person in the call last talked, on the server's clock (a duo counts while both of them have in the last 5 minutes)
    const out = {}; if (!this.here()) return out; const k = Reporter.skew || 0;
    for (const x of this.log) if (x[2] + k > (out[x[0]] || 0)) out[x[0]] = x[2] + k;
    for (const [u, s] of Object.entries(this.on)) if (now - (this.run[u] || s) <= this.NOISE) out[u] = now + k;
    return out;
  },
  lastAny(now) {   // when anyone in the call last talked, on the server's clock (0: not in the call, or nobody in the last 20 minutes). Call buddies stop counting 5 minutes after it
    if (!this.here()) return 0; let t = 0;
    for (const x of this.log) if (x[2] > t) t = x[2];
    for (const [u, s] of Object.entries(this.on)) if (now - (this.run[u] || s) <= this.NOISE) t = now;
    return t ? t + (Reporter.skew || 0) : 0;
  },
  takeBest(now) {   // the longest speeches since the last report, and ones still going (so a restart doesn't lose them): only with a pause every 30 seconds or so
    const b = this.best; this.best = {};
    for (const [u, c] of Object.entries(this.sp)) {
      if (c.noise) continue;
      const r = this.run[u], e = this.on[u] ? (now - (r || now) > 20e3 ? r : now) : c.e;   // (a ring that's been on for a while could be getting stuck: up to where it came on for now, the rest once it goes off)
      const ms = e - c.s; if (ms < 3000 || ms > this.LONG || (c.br || 0) < Math.floor(ms / 30e3)) continue;
      if (!b[u] || ms > b[u][0]) b[u] = [ms, c.s];
    }
    return Object.keys(b).length ? b : null;
  },
  back(t, sp) {   // (the report didn't go through: next time)
    for (const [u, ms] of Object.entries(t || {})) this.acc[u] = (this.acc[u] || 0) + ms;
    for (const [u, v] of Object.entries(sp || {})) if (!this.best[u] || v[0] > this.best[u][0]) this.best[u] = v;
  },
  since(from, now) {   // talking seen here after a time (the server's clock): {uid: ms}. Only while you're in the call
    const out = {}; if (!from || !this.here()) return out;
    const T = from - (Reporter.skew || 0), add = (u, a, b) => { const s = Math.max(a, T); if (b > s) out[u] = (out[u] || 0) + b - s; };
    for (const [u, a, b] of this.log) if (b > T) add(u, a, b);
    for (const [u, t] of Object.entries(this.on)) add(u, t, Math.min(now, t + 10 * MIN, (this.run[u] || t) + this.NOISE));
    return out;
  },
};

// Small cards in the top right (join alerts, the streak reminder, while you were away): they stack, and go by themselves.
const Notes = {
  box() { let b = document.querySelector(".bbac-notes"); if (!b) { b = document.createElement("div"); b.className = "bbac-notes"; document.body.appendChild(b); } return b; },
  show({ pic, title, text, lines, buttons = [], ms = 12000, key, cls = "" }) {
    if (key) for (const o of document.querySelectorAll(".bbac-note")) if (o.dataset.k === key) o.remove();
    const n = document.createElement("div"); n.className = "bbac-note" + (cls ? " " + cls : ""); if (key) n.dataset.k = key;
    n.innerHTML = `${pic ? `<img class="bbac-note-pic" alt="" src="${esc(pic)}">` : ""}<div class="bbac-note-b"><b></b><div class="bbac-note-t"></div>${lines ? '<ul class="bbac-note-l"></ul>' : ""}<div class="bbac-note-btns"></div></div><button class="bbac-note-x" aria-label="Close">\u2715</button>`;
    n.querySelector("b").textContent = title; n.querySelector(".bbac-note-t").textContent = text || "";
    if (lines) for (const l of lines) { const li = document.createElement("li"); li.textContent = l; n.querySelector(".bbac-note-l").appendChild(li); }
    const bye = () => { if (!n.isConnected) return; n.classList.add("bye"); setTimeout(() => n.remove(), 300); };
    for (const [label, fn, main] of buttons) { const b = document.createElement("button"); b.className = "bbac-note-btn" + (main ? " go" : ""); b.textContent = label; b.onclick = () => { bye(); try { fn(); } catch (e) { P.log(e); } }; n.querySelector(".bbac-note-btns").appendChild(b); }
    n.querySelector(".bbac-note-x").onclick = bye;
    this.box().appendChild(n); if (ms) setTimeout(bye, ms);
    return n;
  },
  stop() { for (const el of document.querySelectorAll(".bbac-notes,.bbac-menu")) el.remove(); },
};
const picOf = uid => { const p = Discord.person(uid) || [], s = ((Cheers.latest() || {}).people || {})[uid]; if (p[2]) return `https://cdn.discordapp.com/avatars/${uid}/${p[2]}.png?size=64`; if (s && s.a) return s.a; try { return `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(uid) >> 22n) % 6n)}.png`; } catch (e) { return ""; } };
const nameOf = uid => { const p = Discord.person(uid) || [], s = ((Cheers.latest() || {}).people || {})[uid]; return p[1] || (s && s.n) || p[0] || "Someone"; };
const joinNow = () => { const r = Discord.join(); if (r !== "ok") P.toast(r === "nocall" ? "There's no BAC call going right now." : r === "nobutton" ? "Couldn't find Discord's join button. Join from the GC instead." : "You're not in the BAC GC.", "warn"); };

// Ctrl+Shift+B (Cmd+Shift+B on a Mac): the BAC GC from anywhere in Discord (on unless you turn it off). It takes the place of
// Discord's own Ctrl+Shift+B (the soundboard): BetterBAC sees the keys first (on the window, before anything else in the page)
// and Discord never gets them, so the soundboard doesn't open too. Turned off, Discord's shortcut works as it always did.
const Keys = {
  mine(e) { return settings.gcShortcut && e.code === "KeyB" && e.shiftKey && !e.altKey && (e.ctrlKey || e.metaKey); },
  on(e) {
    if (!this.mine(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type !== "keydown" || e.repeat) return;   // (the key coming back up, or held down: just kept from Discord)
    if (!Discord.gc()) return P.toast("You're not in the BAC GC.", "warn");
    Discord.openGC();
  },
  start() { this.fn = e => this.on(e); for (const t of ["keydown", "keypress", "keyup"]) window.addEventListener(t, this.fn, true); },
  stop() { if (this.fn) for (const t of ["keydown", "keypress", "keyup"]) window.removeEventListener(t, this.fn, true); },
};

// Join alerts: people you starred. When they join the call, or unmute/undeafen after a minute or more of being muted or
// deafened, while you're not in the call (straight from Discord, so it's right away).
const Alerts = {
  last: null, quiet: {}, said: {},
  stars() { return Array.isArray(settings.stars) ? settings.stars.map(String) : []; },
  has(uid) { return this.stars().includes(String(uid)); },
  toggle(uid) { const u = String(uid), l = this.stars(), on = !l.includes(u); settings.stars = on ? l.concat(u) : l.filter(x => x !== u); saveSettings(); try { SettingsPage.again2 && SettingsPage.again2(); } catch (e) { /* */ } return on; },
  check(now = Date.now()) {
    if (!this.t0) this.t0 = now;
    const cur = {}; for (const [u, v] of Object.entries(Discord.voiceStates())) cur[u] = v ? (v.selfMute || v.mute ? 1 : 0) | (v.selfDeaf || v.deaf ? 2 : 0) : 0;
    for (const [u, f] of Object.entries(cur)) { if (f) { if (!this.quiet[u]) this.quiet[u] = [now, f]; else this.quiet[u][1] |= f; } }   // (since when, and whether it was deafened or just muted)
    const was = this.last; this.last = cur;
    const start = !was || (!Object.keys(was).length && now - this.t0 < 60e3);   // (Discord just started: whoever's there was already in, not joining; the call can take a moment to show up)
    const me = Discord.me(), stars = this.stars(), away = !(me && me in cur), alert = (u, kind, title, text) => {
      if (now - (this.said[u + kind] || 0) < (kind === "join" ? 2 : 5) * MIN) return; this.said[u + kind] = now;
      Notes.show({ pic: picOf(u), title, text, buttons: Discord.call() ? [["Join the call", joinNow, true]] : [], key: "alert" + u, ms: 15000 });
      if (settings.chime) chime();
    };
    for (const u of settings.joinAlerts && away ? stars : []) {
      if (u === me || !(u in cur)) continue;
      const n = Object.keys(cur).length, f = cur[u], q = this.quiet[u];
      if (start) { alert(u, "join", `${nameOf(u)} is in the BAC call`, (f & 2 ? "Deafened for now. " : f & 1 ? "Muted for now. " : "") + `${n} ${n === 1 ? "person" : "people"} in it now.`); continue; }
      if (!(u in was)) alert(u, "join", `${nameOf(u)} joined the BAC call`, (f & 2 ? "Deafened for now. " : f & 1 ? "Muted for now. " : "") + `${n} ${n === 1 ? "person" : "people"} in it now.`);
      else if (was[u] && !f && q && now - q[0] >= 60e3) alert(u, "talk", `${nameOf(u)} ${q[1] & 2 ? "undeafened" : "unmuted"} in the BAC call`, `${n} ${n === 1 ? "person" : "people"} in it now.`);
    }
    for (const u of Object.keys(this.quiet)) if (!cur[u]) delete this.quiet[u];   // (unmuted, undeafened or gone: start over)
  },
};

// The streak reminder: you're on a streak (2 days or more) and haven't been in the call yet today. At 9 PM New York time,
// once a day, since streak days end at midnight there (off unless you turn it on).
const Streak = {
  check(now) {
    if (!settings.streakSaver) return;
    const e = et(now); if (e.h < 21 || P.load("streakSaid", "") === e.day) return;
    const s = Cheers.latest(), me = Discord.me(); if (!s || !me || s.day !== e.day) return;
    const p = (s.people || {})[me]; if (!p || (p.cs || 0) < 2) return;
    if (Discord.inCall().includes(me) || ((s.today && s.today.time) || []).some(x => x[0] === me && x[1] > 0)) return;   // (today counts already)
    P.save("streakSaid", e.day);
    const [y, mo, d] = addDay(e.day, 1).split("-").map(Number), end = etToUtc(y, mo, d, 0, 0, 0, 0);
    Notes.show({ pic: picOf(me), title: `Your ${p.cs}-day streak ends at midnight`, text: `New York time, in ${hms(end - now)}. Be in the call before then to keep it going.`, buttons: Discord.call() ? [["Join the call", joinNow, true]] : [], key: "streak", ms: 60000 });
  },
};

// While you were away: when Discord opens after 3 hours or more, one card with what happened since (new achievements, new
// records, new people, the call's milestones). What's known is saved every 2 minutes while Discord is open.
const Away = {
  stats: null, at: 0, busy: false, shown: false, savedAt: 0,
  tick(now) {
    if (!this.busy && now - this.at >= 10 * MIN) {   // the leaderboards every 10 minutes (the celebrations have fresher ones while you're around)
      this.busy = true; this.at = now;
      Stats.get(5 * MIN).then(r => { if (r.ok) this.stats = r.j; }).catch(() => {}).then(() => { this.busy = false; });
    }
    const s = Cheers.latest(); if (!s) return;
    if (!this.shown) { this.shown = true; try { this.summary(s, now); } catch (e) { P.log("away", e); } }
    if (now - this.savedAt >= 2 * MIN) { this.savedAt = now; const b = {}; for (const [u, n] of Object.entries(Cheers.numbers(s, now))) b[u] = [...n.b]; P.save("away", { at: now, b }); }
  },
  summary(s, now) {
    const was = P.load("away", null); if (!settings.awaySummary || !was || !was.at || now - was.at < 3 * HOUR) return;
    const lines = [], byBadge = new Map(), had = was.b && Object.keys(was.b).length;
    for (const [u, n] of Object.entries(Cheers.numbers(s, now))) { const o = was.b && was.b[u]; if (!o) continue; for (const id of n.b) if (!o.includes(id)) { const g = byBadge.get(id) || []; g.push(n.n); byBadge.set(id, g); } }
    for (const [id, names] of byBadge) { const b = BADGES.find(x => x[0] === id); if (b && b[1] !== "c") lines.push(`${Cheers.names(names)} got the ${b[2]} achievement`); }
    const who = uid => ((s.people || {})[uid] || {}).n || "Someone";
    for (const [, at, kind, uid, dd] of (s.feed || []).slice().reverse()) {
      if (at <= was.at) continue; const d = dd || {};
      if (kind === "peak") lines.push(`New record: ${nf(d.n)} people in the call at once`);
      else if (kind === "first") lines.push(`${who(uid)} joined the call for the first time`);
      else if (kind === "ms") lines.push(`The call hit ${d.name}`);
      else if (kind === "newcall") lines.push("A new call started");
      else if (kind === "end") lines.push("The call ended");
      else if (!had && (kind === "hours" || kind === "msgs" || kind === "streak")) lines.push(`${who(uid)} ${kind === "hours" ? `passed ${nf(d.n)} hours in the call` : kind === "msgs" ? `passed ${nf(d.n)} messages` : `is on a ${d.n}-day streak`}`);
    }
    if (!lines.length) return;
    const n = Discord.inCall().length, since = new Date(was.at).toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" });
    Notes.show({ title: "While you were away", text: `Since ${since}.${n ? ` ${n} ${n === 1 ? "person is" : "people are"} in the call now.` : ""}`, lines: lines.length > 6 ? lines.slice(0, 5).concat(`And ${lines.length - 5} more`) : lines, buttons: [["Open the BAC tab", () => Tab.openSide(), true]], key: "away", ms: 45000, cls: "away" });
  },
};
// Suggestions: a card when an admin answers one you sent (added, fixed, seen, declined, or their own words), and for admins a
// card for each new suggestion (BetterBAC's and the games'). Checked 20 seconds after Discord starts and every 10 minutes after;
// what's been seen once isn't said again (the first check only remembers what's there).
const Passes = {   // every leaderboard as it is right now (the server's numbers + what this install saw since), every 5 seconds
  at: 0, sAt: 0, busy: false, s: null, prev: null, day: null, said: {}, snd: 0, shown: [],
  M: { time: "Call time", msgs: "Messages", mstreak: "Message streak", first: "First message of the day", talk: "Talking", speech: "Longest speech", long: "Longest session", streak: "Streaks", duos: "Best duos", stream: "Screen sharing", cam: "Camera" },
  PER: { day: " today", week: " this week", month: " this month", all: "" },
  tick(now) {
    if ((!settings.passAlerts && !settings.top3Alerts) || !Reporter.okAt || !Discord.gc()) { this.prev = null; return; }
    const every = Talk.here() ? 60e3 : 4 * MIN;   // (in the call: every minute; otherwise every 4 minutes, with what's seen here added in between)
    if (!this.busy && now - this.sAt >= every) { this.busy = true; this.sAt = now; Stats.get(every - 5e3).then(r => { if (r.ok) { this.s = r.j; Talk.known = Object.fromEntries(((r.j.lb || {}).speech || []).map(x => [x[0], x[1]])); TierUp.check(r.j); } }).catch(() => {}).then(() => { this.busy = false; }); }
    if (!this.s || now - this.at < 5000) return; this.at = now;
    try { this.look(this.s, now); } catch (e) { P.log("passes", e); }
  },
  boards(s, now) {
    const lb = s.lb || {}, td = s.today || {}, tk = s.talk || {}, ppl = s.people || {}, ok = u => !!ppl[u], same = s.day === et(now).day;
    const live = new Set(Discord.inCall()), on = !!Discord.call(), ref = s.proc || s.at, starts = new Map((s.inNow || []).map(x => [x[0], x[1]]));
    const msgs = same && s.msgMax ? Reporter.seenAfter(s.msgMax) : {}, talk = same && tk.at ? Talk.since(tk.at, now) : {}, sp = Talk.current(now);
    const src = { "time|day": td.time, "time|week": lb.week, "time|month": lb.month, "time|all": lb.time, "msgs|day": td.msgs, "msgs|week": lb.weekMsgs, "msgs|month": lb.monthMsgs, "msgs|all": lb.msgs, "talk|day": tk.day, "talk|week": tk.week, "talk|month": tk.month, "talk|all": tk.all, "speech|": lb.speech, "long|": lb.long, "streak|": lb.streak, "mstreak|": lb.mstreak, "first|week": (lb.first || {}).week, "first|month": (lb.first || {}).month, "first|all": (lb.first || {}).all };
    const out = {};
    for (const [key, list] of Object.entries(src)) {
      const m = key.split("|")[0], add = m === "msgs" ? msgs : m === "talk" ? talk : m === "speech" ? sp : null, vals = new Map();
      for (const x of list || []) {
        let v = x[1]; const u = String(x[0]);
        if (m === "time" && on && live.has(u)) v += Math.max(0, now - ref);
        if (m === "long" && on && live.has(u) && starts.get(u)) v = Math.max(v, now - starts.get(u));
        if (add && (m === "speech" ? (add[u] || 0) > v : add[u])) v = m === "speech" ? add[u] : v + add[u];
        vals.set(u, v);
      }
      if (add) for (const [u, v] of Object.entries(add)) if (!vals.has(u) && v > 0 && ok(u)) vals.set(u, v);
      out[key] = [...vals].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    }
    const md = Discord.media() || {};
    for (const [m, ok] of [["stream", f => f & 1], ["cam", f => (f & 2) && !(f & 4)]]) { const vals = new Map(((s.lb || {})[m] || []).map(x => [String(x[0]), x[1] + (on && live.has(String(x[0])) && ok(md[x[0]] || 0) ? Math.max(0, now - ref) : 0)])); out[m + "|"] = [...vals].sort((a, b) => b[1] - a[1]).map(x => x[0]); }
    const fl = Discord.voiceFlags() || {}, both = (a, b) => on && live.has(a) && live.has(b) && !fl[a] && !fl[b];   // best duos: pairs ("a&b"), counting up while both are in, unmuted and undeafened
    out["duos|"] = (s.duos || []).map(([a, b, ms]) => [a + "&" + b, ms]).sort((x, y) => y[1] - x[1]).map(x => x[0]);   // (the server's numbers only: pairs in the call all count up together, so only real changes show)
    return out;
  },
  label(key) { const [m, p] = key.split("|"); return this.M[m] + (p ? this.PER[p] : ""); },
  per() { return settings.passPer || { me: { day: 1, week: 1, month: 1, all: 1 }, others: { day: 0, week: 0, month: 1, all: 1 } }; },   // (which periods make cards: yours all of them, others' this month and all time)
  boardOn(m) { const b = settings.passBoards || {}; return b[m] !== 0; },
  cool(k, now, ms) { if (this.said[k] && now - this.said[k] < ms) return false; this.said[k] = now; return true; },   // (two people close together swapping back and forth: once in a while, not every time)
  open(key, u) { const [m, p] = key.split("|"); Tab.openSide("boards"); setTimeout(() => { const s = Tab.sideUi; if (s && s.goBoard) s.goBoard(m, p || "all", u.split("&")[0]); }, 700); },
  look(s, now) {
    const me = Discord.me(), cur = this.boards(s, now);
    if (!this.prev || this.day !== s.day) { this.prev = cur; this.day = s.day; return; }   // (the first look, or a new day: only remember)
    const prev = this.prev; this.prev = cur;
    const cards = [], mineOf = x => x === me || x.split("&").includes(me), nm = x => x.split("&").map(nameOf).join(" & "), pic = x => picOf(x.split("&").find(u => u !== me) || x), other = x => nameOf(x.split("&").find(u => u !== me));
    const PP = this.per();
    for (const key of Object.keys(cur)) {
      const a = prev[key] || [], b = cur[key] || []; if (!a.length || !b.length) continue;
      const [bm, bp] = key.split("|"), per = bp || "all"; if (!this.boardOn(bm)) continue;
      const ra = new Map(a.map((u, i) => [u, i])), rb = new Map(b.map((u, i) => [u, i])), r = u => (ra.has(u) ? ra.get(u) : 1e9), label = this.label(key);
      // you (or a pair with you in it), at any spot: up or down
      if (settings.passAlerts && PP.me[per]) for (const m of b.filter(mineOf)) {
        if (r(m) === rb.get(m)) continue;
        const at = rb.get(m), up = at < r(m), who = b.filter(u => !mineOf(u) && (up ? r(u) < r(m) && rb.get(u) > at : r(u) > r(m) && rb.get(u) < at));
        if (!who.length || !this.cool(`${key}|${m}|${who[0]}`, now, 15 * MIN)) continue;
        const more = who.length > 1 ? ` and ${who.length - 1} more` : "", you = m === me ? "You" : `You and ${other(m)}`, youO = m === me ? "you" : `you and ${other(m)}`;
        cards.push({ grp: `${bm}|${m}|${who[0]}|${up}`, pr: ["day", "week", "month", "all"].indexOf(per), u: who[0], p: pic(who[0]), key, good: up, title: up ? `${you} passed ${nm(who[0])}${more} on ${label}` : `${nm(who[0])}${more} passed ${youO} on ${label}`, text: `${m === me ? "You're" : "You two are"} #${at + 1} now.` });
      }
      // everyone: two in the top 10 switching places
      if (settings.top3Alerts && PP.others[per]) for (const u of b.slice(0, 10)) {
        if (mineOf(u)) continue; const i = rb.get(u);
        const v = a.find(x => !mineOf(x) && x !== u && r(x) < 10 && r(x) < r(u) && rb.get(x) > i);   // (they were above u, now below)
        if (v && this.cool(`${key}|${u}|${v}`, now, 15 * MIN)) { cards.push({ grp: `${bm}|${u}|${v}`, pr: ["day", "week", "month", "all"].indexOf(per), u, p: pic(u), key, title: `${nm(u)} passed ${nm(v)} on ${label}`, text: `${nm(u)} ${u.includes("&") ? "are" : "is"} #${i + 1} now.` }); break; }   // (one per leaderboard at a time)
      }
    }
    if (!cards.length) return;
    { const by = new Map(); for (const c of cards) { const o = by.get(c.grp); if (!o || c.pr > o.pr) by.set(c.grp, c); } cards.length = 0; cards.push(...by.values()); }   // (the same pass on today, this week, this month and all time: one card, the longest)
    this.shown = this.shown.filter(x => now - x < MIN);
    const room = Math.max(0, 4 - this.shown.length), mine = cards.filter(c => c.good !== undefined), rest = cards.filter(c => c.good === undefined), pick = [...mine, ...rest].slice(0, room);   // (at most 4 cards a minute: yours first)
    for (const c of pick) { this.shown.push(now); Notes.show({ pic: c.p, title: c.title, text: c.text, buttons: [["See it", () => this.open(c.key, c.u)]], key: "pass:" + c.key + c.u, ms: 15000 }); }
    if (cards.length > pick.length && room) Notes.show({ title: `And ${cards.length - pick.length} more leaderboard ${cards.length - pick.length === 1 ? "change" : "changes"}`, text: "They're on the Leaderboards page.", buttons: [["See it", () => Tab.openSide("boards")]], key: "pass+", ms: 15000 });
    const m = pick.find(c => c.good !== undefined) || pick[0];
    if (m && settings.passSounds !== false && now - this.snd > 15000) { this.snd = now; Clips.play(m.good === undefined ? "poly/sfx/vo-heylook.mp3" : m.good ? "poly/sfx/vo-hooray.mp3" : "poly/sfx/vo-ohhh.mp3").catch(() => {}); }   // (a good sound when you move up, a bad one down, "hey look" when two others switch)
  },
};

const Stats = {   // the server's leaderboards, shared: whoever asks gets the copy that's new enough, or one request for everyone
  j: null, at: 0, p: null,
  get(maxAge) {
    if (this.j && Date.now() - this.at < maxAge) return Promise.resolve({ ok: true, j: this.j });
    if (!this.p) this.p = P.json(CONFIG.API + "/bb/stats").then(r => { if (r.ok) { this.j = r.j; this.at = Date.now(); } return r; }).catch(() => ({ ok: false, j: {} })).then(r => { this.p = null; return r; });
    return this.p;
  },
};
// Anonymous error counts: what broke (a short message), how many times, and which version. Never who, or anything of theirs.
const Errs = {
  map: {},
  add(where, e) { const k = `${String(where || "").slice(0, 30)}: ${String((e && e.message) || e || "").replace(/\d{15,21}/g, "#").slice(0, 100)}`; this.map[k] = (this.map[k] || 0) + 1; },
  take() { const m = this.map; this.map = {}; return Object.keys(m).length ? m : null; },
  back(m) { for (const [k, n] of Object.entries(m || {})) this.map[k] = (this.map[k] || 0) + n; },
};
// Is everything still working? Discord changes its insides now and then, and parts of BetterBAC can stop finding things.
// Once an hour the report says which parts couldn't be found (names of parts only); admins get an alarm.
const Health = {
  check() {
    const bad = [];
    for (const k of ["Dispatcher", "Users", "Channels", "Voice", "Selected", "VoiceActions", "transitionTo", "Jump", "Audio", "Media"]) if (!Discord[k]) bad.push("module: " + k);
    if (!(BdApi.ContextMenu && BdApi.ContextMenu.patch)) bad.push("right-click menus");
    if (settings.gcButton && document.querySelector('[aria-label="Inbox"], a[href^="https://support.discord.com"]') && !document.querySelector(".bbac-gcbtn")) bad.push("top bar button");
    return bad;
  },
};

// A camera showing the same picture for a minute (frozen, covered, pointed at a wall) doesn't count on the Camera leaderboard.
// Only a camera that's already on your screen in the call is looked at: a 128x72 thumbnail every 10 seconds, and nothing of it leaves your computer.
// Grain and flickering light don't count as movement: the thumbnail is averaged into a 32x18 grid, each square is compared against the
// picture's own brightness and contrast, and only squares that changed more than that can explain count.
const CamCheck = {
  last: {}, diffs: {}, dark: {}, at: 0, cv: null,
  W: 128, H: 72, GW: 32, GH: 18, MOVE: 0.35, MIN_SD: 16, MOVED: 4,
  grid(px) {   // each square's brightness (32x18), and whether the picture is almost black (covered, or a camera that sends nothing)
    const { W, H, GW, GH } = this, bw = W / GW, bh = H / GH, g = new Float64Array(GW * GH); let sum = 0;
    for (let y = 0; y < H; y++) { const row = ((y / bh) | 0) * GW; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; g[row + ((x / bw) | 0)] += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; sum += px[i] + px[i + 1] + px[i + 2]; } }
    for (let i = 0; i < g.length; i++) g[i] /= bw * bh;
    return { g, dark: sum / (W * H * 3) < 12 };
  },
  norm(g) {   // each square against the picture's average and contrast, so the same picture in brighter or dimmer light looks the same
    let m = 0; for (const v of g) m += v; m /= g.length;
    let sd = 0; for (const v of g) sd += (v - m) * (v - m); sd = Math.max(Math.sqrt(sd / g.length), this.MIN_SD);
    return Array.from(g, v => (v - m) / sd);
  },
  moved(a, b) { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > this.MOVE) n++; return n; },   // how many squares really changed
  names(u) {   // what a tile's label could say for someone: their name in the GC, display name, username
    const p = Discord.person(u) || [], ch = (() => { try { return Discord.Channels && Discord.Channels.getChannel(CONFIG.GC); } catch (e) { return null; } })(), nick = ch && ch.nicks && ch.nicks[u];
    return [nick, p[1], p[0]].filter(Boolean).map(s => String(s).trim());
  },
  tiles() {   // [video, uid] for each camera on the screen: the tile's own id if Discord has one, or its name label matched to someone in the call (screen shares, marked LIVE, are left out)
    const people = Discord.inCall().map(u => [String(u), this.names(u)]), out = [];
    for (const v of document.querySelectorAll("video")) {
      let el = v, uid = null, live = false;
      for (let i = 0; i < 9 && el && !uid; i++) {
        el = el.parentElement; if (!el || el === document.body) break;
        const id = el.getAttribute("data-selenium-video-tile") || el.getAttribute("data-user-id"); if (id && /^\d{15,21}$/.test(id)) { uid = id; break; }
        const txt = (el.innerText || "").trim(); if (!txt || txt.length > 300) continue;
        const lines = txt.split("\n").map(s => s.trim()).filter(Boolean); if (lines.some(l => /^LIVE$/i.test(l))) live = true;
        const m = people.filter(([, ns]) => ns.some(n => lines.includes(n))); if (m.length === 1) uid = m[0][0]; else if (m.length > 1) break;
      }
      if (uid && !live) out.push([v, uid]);
    }
    return out;
  },
  tick(now) {
    if (now - this.at < 10e3) return; this.at = now;
    const seen = new Set();
    for (const [v, u] of this.tiles()) {
      if (seen.has(u) || v.readyState < 2 || !v.videoWidth) continue; seen.add(u);
      try {
        const c = this.cv || (this.cv = document.createElement("canvas")); if (c.width !== this.W) { c.width = this.W; c.height = this.H; }
        const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(v, 0, 0, this.W, this.H);
        const r = this.grid(g.getImageData(0, 0, this.W, this.H).data), z = this.norm(r.g), prev = this.last[u]; this.last[u] = z;
        this.dark[u] = (this.dark[u] || []).concat(r.dark).slice(-6);
        if (prev) this.diffs[u] = (this.diffs[u] || []).concat(this.moved(z, prev)).slice(-6);
      } catch (e) { /* (can't look at this one) */ }
    }
    for (const u of Object.keys(this.last)) if (!seen.has(u)) { delete this.last[u]; delete this.diffs[u]; delete this.dark[u]; }
  },
  still(u) { const l = this.diffs[u], k = this.dark[u]; return !!((l && l.length >= 6 && l.every(n => n < this.MOVED)) || (k && k.length >= 6 && k.every(Boolean))); },   // (no real movement for a minute, or black for a minute)
};

const TIERS = [["Bronze", "#cd7f32"], ["Silver", "#b8c2cc"], ["Gold", "#f5c542"], ["Platinum", "#7fd8e8"], ["Emerald", "#3ccf7e"], ["Ruby", "#f0506e"], ["Amethyst", "#a97bf5"], ["Diamond", "#9ef0ff"], ["Legend", "#ff8a3d"]];
const PROG = [   // [family, name, steps, value of a person, how a value reads]
  ["h", "Call time", [10, 50, 100, 250, 500, 1000, 2000, 5000, 10000].map(h => h * HOUR), (p, s, u) => p.t || 0, v => nf(Math.floor(v / HOUR)) + " hours"],
  ["m", "Messages", [100, 500, 1000, 5000, 10000, 25000, 50000, 100000], p => p.ms || 0, v => nf(v) + " messages"],
  ["s", "Streak", [3, 7, 14, 30, 60, 100, 200, 365], p => p.st || 0, v => nf(v) + (v === 1 ? " day" : " days")],
  ["l", "Longest session", [1, 3, 6, 12, 24, 48, 72].map(h => h * HOUR), p => p.bs || 0, v => hms(v)],
  ["t", "Talking", [1, 5, 10, 25, 50, 100, 250, 500].map(h => h * HOUR), (p, s, u) => (((s.talk || {}).all || []).find(x => x[0] === u) || [0, 0])[1], v => hms(v)],
  ["d", "Days in the call", [7, 30, 50, 100, 200, 300, 365, 500], (p, s, u) => (((s.lb || {}).days || []).find(x => x[0] === u) || [0, 0])[1], v => nf(v) + (v === 1 ? " day" : " days")],
];
// A badge that levels up: a card (and "hooray") when you reach a new tier of a progress badge (checked with the leaderboards, every minute)
const TierUp = {
  check(s) {
    const me = Discord.me(), p = s && s.people && s.people[me]; if (!p || !settings.tierAlerts) return;
    const now = {}; for (const [f, name, steps, val] of PROG) { let v = 0; try { v = val(p, s, me) || 0; } catch (e) { v = 0; } now[f] = steps.filter(x => v >= x).length - 1; }
    const was = P.load("tiersSeen", null); if (JSON.stringify(was) !== JSON.stringify(now)) P.save("tiersSeen", now); if (!was) return;   // (the first time: only remember; saved only when a tier changes)
    for (const [f, name, steps, , fmt] of PROG) if (now[f] > (was[f] ?? -1) && now[f] >= 0) {
      const [tn, col] = TIERS[now[f]];
      Notes.show({ title: `New badge tier: ${name}, ${tn}`, text: `Tier ${now[f] + 1} of ${steps.length}: ${fmt(steps[now[f]])}.${steps[now[f] + 1] ? ` Next: ${fmt(steps[now[f] + 1])}.` : " That's the top."}`, buttons: [["See it", () => Tab.openSide("ach")]], key: "tier" + f, ms: 15000, cls: "bbac-tier" });
      if (settings.achSound !== false) Clips.play("poly/sfx/vo-hooray.mp3").catch(() => {});
    }
  },
};

// Temp mute: Discord's own right-click "Mute" (just for you), with a timer that unmutes them again, even after a restart.
const TempMute = {
  l: null,
  list() { if (!this.l) this.l = P.load("tempMutes", {}) || {}; return this.l; },
  muted(uid) { try { return !!(Discord.Media && Discord.Media.isLocalMute(uid, "default")); } catch (e) { return false; } },
  set(uid, on) { try { if (this.muted(uid) !== on && Discord.Audio) Discord.Audio.toggleLocalMute(uid, "default"); } catch (e) { P.log("temp mute", e); } },
  mute(uid, ms) {
    const until = Date.now() + ms; this.list()[uid] = until; P.save("tempMutes", this.l); this.set(uid, true);
    const d = new Date(until), same = d.toDateString() === new Date().toDateString();
    P.toast(`${nameOf(uid)} is muted for you until ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}${same ? "" : " " + d.toLocaleDateString(undefined, { weekday: "short" })}.`, "info");
  },
  unmute(uid, said) { delete this.list()[uid]; P.save("tempMutes", this.l); this.set(uid, false); if (said) P.toast(`${nameOf(uid)} isn't muted for you anymore.`, "info"); },
  tick(now) { for (const [u, t] of Object.entries(this.list())) if (now >= t) this.unmute(u, true); },
  left(uid) { const t = this.list()[uid]; return t ? Math.max(0, t - Date.now()) : 0; },
  custom(uid) {   // how long: a number and minutes or hours
    const o = document.createElement("div"); o.className = "bbac-tm";
    o.innerHTML = `<div class="bbac-tm-box"><b>Mute ${esc(nameOf(uid))} for you</b><div class="bbac-tm-row"><input type="number" min="1" max="999" value="30"><select><option value="60000">minutes</option><option value="3600000">hours</option><option value="86400000">days</option></select></div><div class="bbac-tm-row"><button class="bbac-tm-no">Cancel</button><button class="bbac-tm-go">Mute</button></div></div>`;
    const close = () => o.remove(), [inp, sel] = [o.querySelector("input"), o.querySelector("select")];
    o.onclick = e => { if (e.target === o) close(); };
    o.querySelector(".bbac-tm-no").onclick = close;
    o.querySelector(".bbac-tm-go").onclick = () => { const n = +inp.value; if (!(n > 0)) return inp.focus(); this.mute(uid, Math.min(n * +sel.value, 30 * 864e5)); close(); };
    inp.onkeydown = e => { if (e.key === "Enter") o.querySelector(".bbac-tm-go").click(); if (e.key === "Escape") close(); };
    document.body.appendChild(o); inp.focus(); inp.select();
  },
  start() {
    const CM = BdApi.ContextMenu; if (!CM || !CM.patch) return;
    this.un = CM.patch("user-context", (tree, props) => {
      const u = props && props.user && props.user.id; if (!settings.tempMute || !u || u === Discord.me() || !Discord.Audio) return;
      const kids = tree && tree.props && tree.props.children; if (!Array.isArray(kids)) return;
      const left = this.left(u), eod = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return d - Date.now(); };
      const items = left ? [{ label: `Unmute now (${hms(left)} left)`, action: () => this.unmute(u, true) }] : [];
      items.push({ label: "10 minutes", action: () => this.mute(u, 10 * MIN) }, { label: "1 hour", action: () => this.mute(u, HOUR) }, { label: "Rest of the day", action: () => this.mute(u, eod()) }, { label: "Custom\u2026", action: () => this.custom(u) });
      kids.push(CM.buildItem({ type: "separator" }), CM.buildItem({ type: "submenu", label: left ? "Temp muted" : "Temp mute", items }));
    });
  },
  stop() { if (this.un) { this.un(); this.un = null; } for (const el of document.querySelectorAll(".bbac-tm")) el.remove(); },
};

const LongCalls = {   // the longest group calls board (its own website): a check for the BAC call every 5 minutes, the same one the LongestCalls plugin sends, so nobody in BAC needs that plugin too
  API: "https://longest-calls.stumberrr.workers.dev", SITE: "https://stumberrr.github.io/longest-calls/", EVERY: 5 * MIN, MIN_CALL: 100 * HOUR,
  data: null, dataAt: 0, pend: null, off: 0, sentAt: 0,
  board(maxAge = 60e3) {   // the board as it is, shared by the tab, the Overview card and the rank cards: a new copy only when the last one is older than maxAge
    if (this.data && Date.now() - this.dataAt < maxAge) return Promise.resolve(this.data);
    if (!this.pend) this.pend = P.json(this.API + "/lc/board").then(r => { if (r.ok && r.j && Array.isArray(r.j.live) && r.j.record && r.j.record.hours > 0) { this.data = r.j; this.dataAt = Date.now(); this.off = (r.j.now || Date.now()) - Date.now(); } return this.data; }).catch(() => this.data).finally(() => { this.pend = null; });
    return this.pend;
  },
  ranked(d, now) {   // the calls going right now, longest first, counted the way the board counts them (a group that missed its checks stops at its last one)
    const fresh = (d.every || this.EVERY) + 2 * MIN;
    return (d.live || []).map(g => { const ok = now - g.checked <= fresh; return Object.assign({}, g, { ok, ms: (ok ? now : g.checked) - g.start }); }).sort((a, b) => b.ms - a.ms);
  },
  status() { return !settings.longCalls ? { why: "off" } : this.other() ? { why: "plugin" } : !Discord.gc() ? { why: "notin" } : { on: true, at: this.sentAt }; },   // (this install's checks, for the tab)
  start() {
    this.seen = {}; this.gone = 0;
    const on = e => { if (String(e.channelId || "") !== CONFIG.GC) return; if (e.type === "CALL_DELETE") this.gone = Date.now(); this.soon(5000); };   // (the BAC call started, changed or ended: check in a few seconds)
    for (const t of ["CALL_CREATE", "CALL_UPDATE", "CALL_DELETE"]) Discord.on(t, on);
    this.soon(20e3); this.timer = setInterval(() => this.send(), this.EVERY);
  },
  stop() { clearInterval(this.timer); clearTimeout(this.soonT); },
  soon(ms) { clearTimeout(this.soonT); this.soonT = setTimeout(() => this.send(), ms); },
  other() { try { return !!BdApi.Plugins.isEnabled("LongestCalls"); } catch (e) { return false; } },   // (that plugin sends its own checks)
  key() { let k = P.load("lcKey", null); if (!/^[0-9a-f]{64}$/.test(k || "")) { k = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, "0")).join(""); P.save("lcKey", k); } return k; },   // (its own key, not the one for the BAC server)
  endedAt(msg) {   // when the call ended, if that's known; otherwise null, and the board counts it up to its last check
    try { const m = Discord.Messages && Discord.Messages.getMessage(CONFIG.GC, msg), e = m && m.call && (m.call.endedTimestamp || m.call.ended_timestamp), t = e ? new Date(e).getTime() : 0; if (t > 0) return t; } catch (e) { /* */ }
    const seen = this.seen[msg]; if (!seen) return null;   // (this session never saw it going)
    const t = this.gone || Date.now(); return t - seen <= this.EVERY + MIN ? t : null;   // (it saw it going, then saw it end, within one check)
  },
  async post(call) {
    const ch = Discord.gc(), body = { key: this.key(), me: Discord.me(), v: "bb-" + App.version, group: { id: CONFIG.GC, name: Array.from(String((ch && ch.name) || "")).slice(0, 100).join(""), size: ch ? (ch.recipients || []).length + 1 : 0, icon: ch && /^(a_)?[0-9a-f]{32}$/.test(String(ch.icon || "")) ? String(ch.icon) : null }, call };   // (icon: the GC's picture, for the board)
    const r = await P.fetch(this.API + "/lc/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return P.ok(r);
  },
  async send() {
    try {
      if (!settings.longCalls || this.other() || !Discord.me() || !Discord.gc()) return;
      const c = Discord.call(); if (c === undefined) return;   // (can't tell right now)
      const last = P.load("lcLast", null), now = Date.now();
      if (last && last.msg && !last.done && (!c || c.msg !== last.msg)) {   // the call it checked last time is over (or there's a new one): tell the board first
        if (await this.post({ msg: last.msg, active: false, ended: this.endedAt(last.msg) })) P.save("lcLast", { msg: last.msg, done: true });
      }
      if (c && /^\d{15,21}$/.test(c.msg) && now - snowAt(c.msg) >= this.MIN_CALL) {   // (only calls of 100 hours or more count)
        this.seen[c.msg] = now;
        if (await this.post({ msg: c.msg, active: true, in: Discord.inCall().length })) this.sentAt = Date.now();
        if (!last || last.msg !== c.msg || last.done) P.save("lcLast", { msg: c.msg });
      }
    } catch (e) { P.log("longest calls", e); }
  },
};
const LcAlerts = {   // a card when BAC moves up or down on the longest calls board, and why (checked every 5 minutes, while you're in the GC)
  at: 0, prev: null,
  tick(now) {
    if (now - this.at < 5 * MIN) return; this.at = now;
    if (!settings.lcAlerts || !Discord.gc()) { this.prev = null; return; }
    LongCalls.board(4 * MIN).then(d => { try { if (d) this.check(d); } catch (e) { P.log("longest calls cards", e); } });
  },
  check(d) {
    const c = App.callInfo(); if (!c.live) { this.prev = null; return; }
    const list = LongCalls.ranked(d, Date.now() + LongCalls.off), i = list.findIndex(g => g.start === c.start);   // (BAC on the board: the call that started when BAC's did)
    if (i < 0) { this.prev = null; return; }
    const id = g => g.start + "|" + g.name, nm = k => k.slice(k.indexOf("|") + 1), ahead = list.slice(0, i).map(id), all = list.map(id), p = this.prev;
    this.prev = { rank: i + 1, ahead, all };
    if (!p || p.rank === i + 1) return;   // (the first look only remembers)
    const up = i + 1 < p.rank, why = up
      ? p.ahead.filter(k => !ahead.includes(k)).map(k => all.includes(k) ? `BAC passed ${nm(k)}` : `${nm(k)} is off the board (its call ended or stopped being checked)`)
      : ahead.filter(k => !p.ahead.includes(k)).map(k => p.all.includes(k) ? `${nm(k)} passed BAC` : `${nm(k)} joined the board with a longer call`);
    Notes.show({ title: `BAC moved ${up ? "up" : "down"} to #${i + 1} on the longest calls board`, text: why.slice(0, 2).join(". ") + (why.length > 2 ? `, and ${why.length - 2} more` : "") + ".", buttons: [["See it", () => Tab.openSide("lc"), true]], key: "lc-rank", ms: 15000 });
    if (settings.passSounds !== false) Clips.play(up ? "poly/sfx/vo-hooray.mp3" : "poly/sfx/vo-ohhh.mp3").catch(() => {});
  },
};
const Alarm = {   // admins: a card when parts of BetterBAC stop working on 2 or more installs, or an error keeps happening (Discord may have changed)
  tick() {
    const a = Reporter.sug && Reporter.sug.alarm; if (!a || !App.me.admin) return;
    const key = JSON.stringify(a), seen = P.load("alarmSeen", ""); if (seen === key) return; P.save("alarmSeen", key);
    if (!a.length) return;
    Notes.show({ title: "BetterBAC alarm", text: a.slice(0, 3).join(" · "), lines: a.length > 3 ? [`And ${a.length - 3} more`] : [], buttons: [["See it", () => Tab.openSide("admin")]], key: "alarm", ms: 30000 });
  },
};

const WheelAlerts = {   // someone spun the GC's wheel: a card with where it landed (from the report answer)
  tick() {
    const w = Reporter.sug && Reporter.sug.wheel; if (!w || !settings.wheelAlerts) return;
    const seen = P.load("wheelSeen", null); if (seen === w[0] || Date.now() < w[3]) return; P.save("wheelSeen", w[0]);
    if (seen == null || w[1] === Discord.me() || Date.now() - w[3] > 10 * MIN) return;
    Notes.show({ pic: picOf(w[1]), title: `${nameOf(w[1])} spun ${w[4] || "the wheel"}`, text: `It landed on ${w[2]}.`, buttons: [["See the wheel", () => { Tab.openSide("wheel"); setTimeout(() => { const s = Tab.sideUi; if (s && s.selWheel) s.selWheel(w[5]); }, 700); }]], key: "wheel", ms: 15000 });
  },
};

const PollAlerts = {   // a card when someone in the GC posts a poll (from the report answer: the newest poll)
  tick() {
    const p = Reporter.sug && Reporter.sug.poll; if (!p || !settings.pollAlerts) return;
    const seen = P.load("pollSeen", null); if (seen === p[0]) return; P.save("pollSeen", p[0]);
    if (seen == null || p[1] === Discord.me()) return;   // (the first time: only remember; your own: no card)
    P.json(CONFIG.API + "/bb/polls?key=" + Reporter.key).then(r => { const x = r.ok && (r.j.list || []).find(y => y.id === p[0]); if (x) Notes.show({ pic: picOf(x.uid), title: `New poll from ${nameOf(x.uid)}`, text: x.q, buttons: [["Vote", () => Tab.openSide("polls")]], key: "poll" + x.id, ms: 20000 }); }).catch(() => {});
  },
};

const SugAlerts = {
  t0: 0, at: 0, busy: false,
  tick(now) {
    if (!this.t0) this.t0 = now;
    if (!settings.sugAlerts || this.busy || now - this.t0 < 20e3 || !Reporter.okAt) return;
    const st = JSON.stringify(Reporter.sug || null);   // (moves when an admin answers one of yours, or there's a new one for admins)
    if (this.at && st === this.st && now - this.at < 30 * MIN) return;
    this.busy = true; this.at = now; this.st = st;
    this.mine().then(() => App.me.admin ? this.admin() : null).catch(e => P.log("suggestions", e)).then(() => { this.busy = false; });
  },
  clip: (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + "\u2026" : t; },
  async mine() {
    const r = await P.json(CONFIG.API + "/bb/suggest/mine?key=" + Reporter.key); if (!r.ok) return;
    const seen = P.load("sugSeen", null), keys = [], fresh = [], WORD = { fixed: "was fixed", added: "was added", thanks: "was seen", declined: "was declined" };
    for (const sg of r.j.list || []) for (const x of sg.replies || []) { const k = `${sg.id}|${x.kind}|${x.at}`; keys.push(k); if (seen && !seen.includes(k)) fresh.push([sg, x]); }
    P.save("sugSeen", keys.slice(-300));
    for (const [sg, x] of fresh.slice(-3)) Notes.show({ title: x.kind === "custom" ? "A reply to your suggestion" : `Your suggestion ${WORD[x.kind] || "got a reply"}`, text: x.msg, lines: [`You wrote: \u201c${this.clip(sg.text, 90)}\u201d`], buttons: [["See it", () => Tab.openSide("suggest"), true]], key: "sug" + sg.id, ms: 30000 });
    const last = fresh.length ? fresh[fresh.length - 1][1] : null, SND = { added: ["poly/sfx/vo-wedidit.mp3", "audio/stumberr-approved.mp3"], fixed: ["poly/sfx/vo-wedidit.mp3", "audio/stumberr-approved.mp3"], declined: ["poly/sfx/vo-sofunny.mp3", "betterbac/sounds/mortimer-cant-join.mp3"] };
    if (last && settings.sugSounds !== false && SND[last.kind]) { const l = SND[last.kind]; Clips.play(l[Math.floor(Math.random() * l.length)]).catch(() => {}); }   // (50/50 when there are two)
  },
  async admin() {
    const r = await P.json(CONFIG.API + "/bb/admin/sugnew", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key }) }); if (!r.ok) return;
    const list = r.j.list || [], seen = P.load("sugAdminSeen", null), fresh = seen ? list.filter(x => !seen.includes(x.id)) : [];
    P.save("sugAdminSeen", [...new Set([...(seen || []), ...list.map(x => x.id)])].slice(-300));
    const GAME = { bb: "BetterBAC", poly: "BACopoly", life: "BACLife", mon: "BACemon", ktca: "Keep the Call Alive" };
    for (const x of fresh.slice(0, 3).reverse()) Notes.show({ title: `New suggestion for ${GAME[x.game] || "Keep the Call Alive"}`, text: `${x.name ? x.name + ": " : ""}\u201c${this.clip(x.text, 140)}\u201d`, buttons: [x.game === "bb" ? ["See it", () => Tab.openSide("admin"), true] : ["Open the BAC site", () => P.open(CONFIG.SITE), true]], key: "sugA" + x.id, ms: 30000 });
    if (fresh.length > 3) Notes.show({ title: `And ${fresh.length - 3} more new suggestions`, text: "They're in the admin lists.", key: "sugA+", ms: 20000 });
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
    const here = App.callInfo().live && Discord.viewing() === CONFIG.GC && head;
    if (!settings.headerTimer || !here) this.drop("head");
    else { const bar = head.querySelector('[class*="toolbar"]') || head; this.put("head", head, null, t => bar.prepend(t)); }
    this.jump(here ? head : null);
  },
  jump(head) {   // next to the header timer: a button that goes to the "started a call" message
    const c = App.callInfo();
    if (!head || !settings.jumpStart || !c.msg) { for (const el of document.querySelectorAll(".bbac-jump")) el.remove(); return; }
    const bar = head.querySelector('[class*="toolbar"]') || head;
    let b = document.querySelector(".bbac-jump");
    if (b && (!bar.contains(b) || b.dataset.v !== App.version)) { b.remove(); b = null; }   // (one left by an older BetterBAC goes: 0.4.2's didn't have Discord's tooltip)
    if (!b) {
      b = document.createElement("button"); b.type = "button"; b.className = "bbac-jump"; b.dataset.v = App.version;
      b.setAttribute("aria-label", "Jump to Call Start");
      try { BdApi.UI.createTooltip(b, "Jump to Call Start", { side: "bottom" }); } catch (e) { b.title = "Jump to Call Start"; }   // (Discord's own tooltip, like Pinned Messages)
      b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 3h14a1 1 0 1 1 0 2H5a1 1 0 0 1 0-2Zm7 4a1 1 0 0 1 .7.3l5 5a1 1 0 0 1-1.4 1.4L13 10.4V20a1 1 0 1 1-2 0v-9.6l-3.3 3.3a1 1 0 0 1-1.4-1.4l5-5A1 1 0 0 1 12 7Z"/></svg>';
      b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); if (!Discord.jumpTo(App.callInfo().msg)) P.toast("Couldn't jump there from here.", "warn"); });
    }
    const t = bar.querySelector(".bbac-head");
    if (t) { if (t.nextElementSibling !== b) t.insertAdjacentElement("afterend", b); } else if (bar.firstElementChild !== b) bar.prepend(b);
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
      ["Call message", document.getElementById(`chat-messages-${CONFIG.GC}-${App.callInfo().msg}`)], ["Voice panel", status && (status.closest("section") || status.parentElement)], ["Top bar buttons", (() => { const f = TopBtn.find(); return f && f.box.parentElement; })()]];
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
let celebratedAt = 0;   // (so Mortimer waits for the chime when a milestone lands on the hour)
function celebrate(m, late) {   // the popup, confetti and chime
  celebratedAt = Date.now();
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

/* Celebrations: when someone in the GC earns an achievement or hits a big number (every 1,000 messages, every day and every 100
   hours in the call), a popup says so, with a little confetti. Only while you're in the call or looking at the GC, and only for
   what happens while you're there (nothing saved up from before). The numbers come from the leaderboards, every 2 minutes. */
const Cheers = {
  snap: null, stats: null, at: 0, busy: false, queue: [], showing: false, recN: 0, saidAt: 0,
  latest() { const a = this.stats, b = Away.stats; return !a ? b : !b ? a : (b.at || 0) > (a.at || 0) ? b : a; },
  names(l) { return l.length <= 1 ? l.join("") : l.length <= 4 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l.slice(0, 4).join(", ") + ` and ${l.length - 4} more`; },
  fold() {   // a lot at once: the first few, then one "And 3 more" (so it isn't a minute of popups)
    if (this.queue.length <= 5) return;
    const extra = this.queue.splice(4), k = extra.reduce((a, x) => a + (x.fold || 1), 0);
    this.queue.push({ uid: null, pic: "", t: `And ${nf(k)} more`, sub: "Click to open the BAC tab.", fold: k });
  },
  here() { return Discord.inCall().includes(Discord.me()) || Discord.viewing() === CONFIG.GC; },
  tick(now) {
    if (!settings.cheers || !this.here()) { this.snap = null; this.stats = null; return; }   // (off or away: start over, so nothing from while you were gone shows up)
    if (!this.busy && now - this.at >= 2 * MIN) {   // the leaderboards every 2 minutes (messages, streaks)
      this.at = now; this.busy = true;
      Stats.get(90e3).then(r => { if (r.ok && settings.cheers && this.here()) { this.stats = r.j; this.look(r.j, Date.now()); } }).catch(() => {}).then(() => { this.busy = false; });
    } else if (this.stats && this.snap) this.look(this.stats, now);   // in between: call time keeps counting for whoever's in the call, so those show right on time
    this.record();
  },
  numbers(s, now) {   // for everyone: their achievements, and how many thousands of messages, days and hundreds of hours in the call
    const out = {}, peak = s.rec && s.rec.peak, live = new Set(Discord.inCall()), ref = s.proc || s.at || now, starts = new Map((s.inNow || []).map(x => [x[0], x[1]]));
    for (const [uid, p] of Object.entries(s.people || {})) {
      const going = live.has(uid) && starts.has(uid);   // still in the call: the server's number + the time since it counted
      const q = { t: (p.t || 0) + (going ? Math.max(0, now - ref) : 0), ms: p.ms || 0, bs: going ? Math.max(p.bs || 0, now - starts.get(uid)) : p.bs || 0, st: p.st || 0, p: !!p.p, crowd: !!(peak && (peak.list || []).includes(uid)) };
      out[uid] = { b: new Set(badgesOf(q, true).map(b => b[0]).filter(id => id !== "bb")), k: Math.floor(q.ms / 1000), d: Math.floor(q.t / DAY), h: Math.floor(q.t / (100 * HOUR)), n: p.n || p.u || "Someone", a: p.a || "", q };
    }
    return out;
  },
  record() {   // more people in the call than ever: right away (the leaderboards catch up later, and that one isn't said twice)
    const s = this.stats, peak = s && s.rec && s.rec.peak; if (!peak || !this.snap) return;
    const ids = Discord.inCall(); if (ids.length <= Math.max(peak.n || 0, this.recN) || ids.length < 3) return;
    this.recN = ids.length;
    const names = ids.map(u => (this.snap[u] || {}).n).filter(Boolean), b = BADGES.find(x => x[1] === "c");
    this.queue.push({ ach: true, uid: null, pic: "", fam: "c", name: `Record crowd: ${nf(ids.length)} people at once`, who: this.names(names) || "Everyone in it", n: names.length || 3, what: b ? b[3] : "", share: "" });
    this.fold(); this.next(true);
  },
  look(s, at) {
    const now = this.numbers(s, at || Date.now()), was = this.snap;
    if (!was) { this.snap = now; return; }
    this.snap = Object.assign({}, was);   // what's known: the most of each (so the leaderboards catching up doesn't say it again)
    for (const [uid, n] of Object.entries(now)) { const o = was[uid]; this.snap[uid] = o ? Object.assign({}, n, { b: new Set([...o.b, ...n.b]), k: Math.max(o.k, n.k), d: Math.max(o.d, n.d), h: Math.max(o.h, n.h) }) : n; }
    const all = Object.values(now), crowd = [], byBadge = new Map(), numItems = [];
    const share = b => { const base = all.filter(p => b[1] === "m" ? p.q.ms > 0 : p.q.t > 0), has = base.filter(p => { try { return b[4](p.q); } catch (e) { return false; } }).length; return base.length ? Math.floor(has / base.length * 100) + "% have it" : ""; };
    for (const [uid, n] of Object.entries(now)) {
      const o = was[uid]; if (!o) continue;   // (someone new: their whole history isn't news)
      const got = [...n.b].filter(id => !o.b.has(id)).map(id => BADGES.find(b => b[0] === id)).filter(Boolean);
      if (got.some(b => b[1] === "c")) crowd.push(uid);
      const nums = [];   // the big numbers: [family, what happened]
      if (n.k > o.k && n.k - o.k <= 3) nums.push(["m", `${n.n} has sent ${nf(n.k * 1000)} messages in the GC`]);
      if (n.d > o.d && n.d - o.d <= 1) nums.push(["h", `${n.n} has spent ${nf(n.d)} ${n.d === 1 ? "day" : "days"} in the call` + (n.h > o.h ? ` (${nf(n.h * 100)} hours)` : "")]);
      else if (n.h > o.h && n.h - o.h <= 1) nums.push(["h", `${n.n} has spent ${nf(n.h * 100)} hours in the call`]);
      // achievements (every one, 10 hours too) get the special popup; a big number that came with one is part of it
      for (const b of got.filter(b => b[1] !== "c")) {
        const i = nums.findIndex(x => x[0] === b[1] && (b[1] !== "h" || !/ days? /.test(x[1]))); if (i >= 0) nums.splice(i, 1);
        const g = byBadge.get(b[0]) || { b, uids: [] }; g.uids.push(uid); byBadge.set(b[0], g);
      }
      for (const [, text] of nums) numItems.push({ uid, pic: n.a, t: text, sub: "" });
    }
    for (const { b, uids } of byBadge.values()) this.queue.push(uids.length === 1
      ? { ach: true, uid: uids[0], pic: now[uids[0]].a, fam: b[1], name: b[2], who: now[uids[0]].n, what: b[3], share: share(b) }
      : { ach: true, uid: null, pics: uids.slice(0, 3).map(u => now[u].a), fam: b[1], name: b[2], who: this.names(uids.map(u => now[u].n)), n: uids.length, what: b[3], share: share(b) });
    this.queue.push(...numItems);
    if (crowd.length && ((s.rec && s.rec.peak && s.rec.peak.n) || 0) > this.recN) {   // a new record crowd: one popup for everyone in it (unless it was just said, live)
      this.recN = s.rec.peak.n;
      const who = crowd.map(u => now[u].n), b = BADGES.find(x => x[1] === "c");
      this.queue.push({ ach: true, uid: null, pic: "", fam: "c", name: `Record crowd: ${nf(s.rec.peak.n)} people at once`, who: this.names(who), n: who.length, what: b ? b[3] : "", share: "" });
    }
    this.fold(); this.next(true);
  },
  next(first) {   // one at a time, and not on top of a milestone popup
    if (this.showing || !this.queue.length) return;
    if (document.querySelector(".bbac-pop")) { setTimeout(() => this.next(first), 1500); return; }
    const c = this.queue.shift(); this.showing = true;
    const box = document.createElement("div");
    if (c.ach) {   // an achievement: the special one
      box.className = "bbac-pop bbac-cheer bbac-ach f-" + c.fam;
      box.innerHTML = `<div class="bbac-ach-pic${c.pics ? " many" : ""}">${c.pics ? c.pics.map(p => `<img alt="" src="${esc(p || ProfileBadges.icon())}">`).join("") : c.pic ? `<img alt="" src="${esc(c.pic)}">` : `<img alt="" src="${ProfileBadges.icon()}">`}</div><div class="bbac-ach-body"><div class="bbac-ach-k">New achievement</div><b class="bbac-ach-n"></b><div class="bbac-ach-w"></div><div class="bbac-ach-s"></div></div><button class="bbac-pop-x" aria-label="Close">✕</button>`;
      box.querySelector(".bbac-ach-n").textContent = c.name;
      box.querySelector(".bbac-ach-w").textContent = c.uid ? `${c.who} · ${c.what}` : c.who + ((c.n || 1) === 2 ? " both got it" : (c.n || 1) > 2 ? " all got it" : " got it");
      box.querySelector(".bbac-ach-s").textContent = c.share;
    } else {
      box.className = "bbac-pop bbac-cheer";
      box.innerHTML = `${c.pic ? `<img class="bbac-cheer-pic" alt="" src="${esc(c.pic)}">` : ""}<div><b class="bbac-pop-t"></b><div class="bbac-pop-n"></div></div><button class="bbac-pop-x" aria-label="Close">✕</button>`;
      box.querySelector(".bbac-pop-t").textContent = c.t; box.querySelector(".bbac-pop-n").textContent = c.sub;
    }
    const bye = () => { if (!box.isConnected) return; box.classList.add("bye"); setTimeout(() => { box.remove(); this.showing = false; this.next(false); }, 400); };
    box.querySelector(".bbac-pop-x").onclick = bye;
    box.addEventListener("click", e => { if (e.target.closest(".bbac-pop-x")) return; if (c.uid) Tab.profile(c.uid); else Tab.open(); });
    const more = this.queue.length > 0;   // (more waiting: each shows a little shorter)
    document.body.appendChild(box); setTimeout(bye, c.ach ? (more ? 7000 : 11000) : (more ? 5000 : 8000));
    if (settings.confetti && !matchMedia("(prefers-reduced-motion: reduce)").matches) confetti(c.ach ? 4500 : 2600);
    if (c.ach && settings.achSound && Date.now() - this.saidAt > 30e3) { this.saidAt = Date.now(); Clips.play("poly/sfx/vo-guarantee.mp3"); }   // (Mortimer once for a bunch in a row; the chime for the rest)
    else if (settings.chime && (first || c.ach)) chime();
  },
};

/* Mortimer, every hour: each time the call clock passes another hour while you're in the call, Mortimer says "We reached another
   hour in the call!" (Stumberr made the line with ElevenLabs; it's on the BAC site, in betterbac/sounds). On until you turn it off. */
const Clips = {   // BAC sound files from the site, played at the Sounds volume (kept after the first time)
  bufs: new Map(), ctx: null,
  async play(file) {
    const url = CONFIG.SITE + file; let buf = this.bufs.get(url);
    if (!buf) {
      try { const r = await P.fetch(url); if (P.ok(r)) buf = await r.arrayBuffer(); } catch (e) { buf = null; }
      if (!buf) { try { const r = await fetch(url); if (r.ok) buf = await r.arrayBuffer(); } catch (e) { buf = null; } }
      if (!buf) return false; this.bufs.set(url, buf);
    }
    try {
      if (!this.ctx || this.ctx.state === "closed") this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === "suspended") await this.ctx.resume().catch(() => {});
      const ab = await this.ctx.decodeAudioData(buf.slice(0)), src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      g.gain.value = Math.max(0, Math.min(1, (settings.soundVolume ?? 80) / 100)); src.buffer = ab; src.connect(g); g.connect(this.ctx.destination); src.start();
      return true;
    } catch (e) { return false; }
  },
};
const Hourly = {
  FILE: "betterbac/sounds/mortimer-another-hour.mp3", hour: null,
  check(now) {
    const c = App.callInfo(), hr = c && c.start && c.live ? Math.floor((now - c.start) / HOUR) : null, was = this.hour;
    this.hour = hr;
    if (hr === null || was === null || hr !== was + 1) return;   // (only right as it passes: not when Discord opens or wakes up)
    if (!settings.hourly || !Discord.inCall().includes(Discord.me())) return;
    setTimeout(() => this.play(), now - celebratedAt < 3000 ? 1500 : 0);
  },
  play() { return Clips.play(this.FILE); },
};

/* ================================== 7b. WHEN BAC CALLS YOU: THE RING SCREEN AND RINGTONES ================================== */
// When the BAC call rings you (and you're not in it), BetterBAC can show its own screen (who's ringing you, the call's
// clock, who's in it, Join and Dismiss) and play a ringtone you picked: one for everyone, or one per person.
// How it knows who rang you: when someone with BetterBAC rings people in the BAC call, their BetterBAC tells the BAC server
// (never Discord) who they rang, and yours asks. Discord itself doesn't say who rang you in a GC, so if the person who
// rang you doesn't have BetterBAC, it just says the BAC call is ringing you.
// The ringtones are made right here (no sound files), or you can use your own sound file.
const RINGTONES = {   // name: [label, how long one loop is (s), notes: [start (s), frequency, length (s), wave]]
  bac: ["BAC (the notes B, A, C)", 2.4, [[0, 493.88, .22, "triangle"], [.26, 440, .22, "triangle"], [.52, 523.25, .5, "triangle"], [1.2, 493.88, .22, "triangle"], [1.46, 440, .22, "triangle"], [1.72, 523.25, .5, "triangle"]]],
  classic: ["Classic phone", 3, [...Array(10)].map((_, i) => [i * .05, i % 2 ? 480 : 440, .05, "sine"]).concat([...Array(10)].map((_, i) => [.6 + i * .05, i % 2 ? 480 : 440, .05, "sine"]))],
  chime: ["Chime", 2.6, [[0, 783.99, .9, "sine"], [.3, 987.77, .9, "sine"], [.6, 1174.66, 1.2, "sine"]]],
  arcade: ["Arcade", 1.6, [[0, 523.25, .1, "square"], [.12, 659.25, .1, "square"], [.24, 783.99, .1, "square"], [.36, 1046.5, .18, "square"], [.8, 783.99, .1, "square"], [.92, 1046.5, .24, "square"]]],
  marimba: ["Marimba", 2, [[0, 587.33, .3, "triangle"], [.18, 739.99, .3, "triangle"], [.36, 880, .3, "triangle"], [.54, 739.99, .3, "triangle"], [.9, 587.33, .3, "triangle"], [1.08, 880, .45, "triangle"]]],
  pulse: ["Soft pulse", 1.5, [[0, 660, .18, "sine"], [.3, 660, .18, "sine"]]],
  rise: ["Rising", 2.2, [[0, 392, .16, "sine"], [.16, 493.88, .16, "sine"], [.32, 587.33, .16, "sine"], [.48, 783.99, .4, "sine"]]],
};
// BAC sounds: clips from the BAC site, listed in betterbac/ringtones.json (add more there, no BetterBAC update needed)
const RingPool = {
  list: P.load("ringPool", []), bytes: new Map(),
  async load() { try { const r = await P.json(CONFIG.SITE + "betterbac/ringtones.json?t=" + Math.floor(Date.now() / 36e5)); if (r.ok && Array.isArray(r.j.list)) { this.list = r.j.list.filter(x => Array.isArray(x) && x.length >= 3); P.save("ringPool", this.list); } } catch (e) { /* the last list we had */ } },
  find(id) { return this.list.find(x => "bac:" + x[0] === id); },
  async get(id) {   // the sound file's bytes (kept while Discord is open)
    const it = this.find(id); if (!it) return null;
    const url = CONFIG.SITE + it[2]; if (this.bytes.has(url)) return this.bytes.get(url);
    let buf = null;
    try { const r = await P.fetch(url); if (P.ok(r)) buf = await r.arrayBuffer(); } catch (e) { buf = null; }
    if (!buf) { try { const r = await fetch(url); if (r.ok) buf = await r.arrayBuffer(); } catch (e) { buf = null; } }
    if (buf) this.bytes.set(url, buf); return buf;
  },
};
const RING_CHOICES = () => [   // [group, [[value, name], ...]]
  ["Made by BetterBAC", Object.entries(RINGTONES).map(([k, v]) => [k, v[0]])],
  ["BAC sounds", RingPool.list.map(x => ["bac:" + x[0], x[1]])],
  ["Other", [["custom", "Your own sound file"], ["discord", "Discord's own ring"]]],
];
const RingFiles = {   // your own sound files, kept apart from the settings (so the settings file stays small): "general" or a user id
  get(k) { try { return BdApi.Data.load(NAME + " ringtones", k) || null; } catch (e) { return null; } },
  set(k, v) { try { BdApi.Data.save(NAME + " ringtones", k, v); } catch (e) { /* */ } },
};
const Ring = {
  on: false, quiet: false, from: null, startAt: 0, playId: 0, ctx: null, gain: null, loopT: 0, audio: null, box: null, sound: null, muted: [], recent: [],
  ringingMe() {   // is the BAC call ringing me right now (and I'm not in it)?
    const c = Discord.call(), me = Discord.me();
    return !!(c && me && c.ringing.includes(me)) && Discord.myVoice() !== CONFIG.GC;
  },
  pick(from) {   // which ringtone: theirs if you picked one for them, otherwise your general one
    const per = (settings.ringFor || {})[from || ""];
    if (from && per) return { sound: per, file: per === "custom" ? from : null };
    const g = settings.ringSound || "bac"; return { sound: g, file: g === "custom" ? "general" : null };
  },
  check() {
    const r = this.ringingMe();
    if (!r) { if (this.on || this.quiet) this.stop(); return; }
    if (!this.on && !this.quiet && (settings.ringScreen || settings.ringtone)) this.start();
    if (this.box) { const el = this.box.querySelector(".bbac-ring-clock"); if (el) el.textContent = App.timerText(); }
  },
  start() {
    this.on = true; this.from = null; this.startAt = Date.now();
    if (settings.ringScreen) this.show();
    this.playFor(null);
    this.ask(0); setTimeout(() => this.ask(1), 1500); setTimeout(() => this.ask(2), 4000);   // who rang me? (their BetterBAC may tell the server a moment after the ring starts)
    clearTimeout(this.maxT); this.maxT = setTimeout(() => this.dismiss(), 75e3);   // Discord stops ringing after about a minute anyway
  },
  async ask() {
    if (!this.on || this.from || !Reporter.key || !Reporter.okAt) return;
    try {
      const r = await P.json(CONFIG.API + "/bb/ring?key=" + Reporter.key);
      if (!this.on || this.from || !r.ok || !r.j.from || r.j.at < this.startAt - 15e3) return;
      this.from = String(r.j.from);
      if (this.box) this.fill();
      this.playFor(this.from);
    } catch (e) { /* the general ringtone keeps playing */ }
  },
  playFor(from) {   // start (or switch to) the right ringtone
    if (!settings.ringtone) return;
    const p = this.pick(from), key = p.sound + "|" + (p.file || "");
    if (this.sound === key && (this.ctx || this.audio || p.sound === "discord")) return;
    this.sound = key; this.silence();
    if (p.sound === "discord") { this.unmute(); return; }
    this.play(p.sound, p.file); this.muteDiscord();
  },
  dismiss() {   // stops BetterBAC's screen and sound, and keeps Discord's ring quiet until this ring is over (nothing is sent to Discord)
    const keepHidden = !!this.box;
    this.on = false; this.quiet = true; clearTimeout(this.maxT); this.silence(); this.hide(keepHidden); this.muteDiscord(true);
  },
  stop() {   // the ring is over
    this.on = false; this.quiet = false; this.from = null; this.sound = null; clearTimeout(this.maxT); this.silence(); this.hide(false);
    setTimeout(() => this.unmute(), 1500);   // after Discord has stopped its own ring
  },
  hide(keepDiscordsHidden) {
    if (this.box) { this.box.remove(); this.box = null; }
    if (!keepDiscordsHidden) document.documentElement.classList.remove("bbac-ringing");
    document.removeEventListener("keydown", this.onKey, true);
  },
  onKey(e) { if (e.key === "Escape" && Ring.box) { e.stopPropagation(); Ring.dismiss(); } },
  show() {   // the ring screen
    const box = document.createElement("div"); box.className = "bbac-ring"; this.box = box;
    box.innerHTML = `<div class="bbac-ring-card" role="dialog" aria-label="The BAC call is ringing you"><div class="bbac-ring-from"></div><div class="bbac-ring-clock bbac-timer-text"></div><div class="bbac-ring-who"></div><div class="bbac-ring-sub"></div>
      <div class="bbac-ring-btns"><button class="bbac-ring-no">Dismiss</button><button class="bbac-ring-yes">Join</button></div></div>`;
    box.querySelector(".bbac-ring-yes").onclick = () => { const r = Discord.join(); if (r !== "ok") P.toast("Couldn't join from here. Join from the GC.", "warn"); this.stop(); };
    box.querySelector(".bbac-ring-no").onclick = () => this.dismiss();
    box.addEventListener("mousedown", e => { if (e.target === box) this.dismiss(); });   // clicking outside the card dismisses it
    this.fill();
    document.body.appendChild(box);
    document.documentElement.classList.add("bbac-ringing");   // hides Discord's own incoming call popup while this one shows
    document.addEventListener("keydown", this.onKey, true);
  },
  fill() {
    const box = this.box; if (!box) return;
    const pic = uid => { const p = Discord.person(uid) || []; return p[2] ? `https://cdn.discordapp.com/avatars/${uid}/${p[2]}.png?size=128` : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(uid) >> 22n) % 6n)}.png`; };
    const nm = uid => { const p = Discord.person(uid) || []; return p[1] || p[0] || "Someone"; };
    box.querySelector(".bbac-ring-from").innerHTML = this.from ? `<img src="${esc(pic(this.from))}" alt=""><span><b>${esc(nm(this.from))}</b> is ringing you</span>` : `<span><b>The BAC call</b> is ringing you</span>`;
    const ids = Discord.inCall();
    box.querySelector(".bbac-ring-who").innerHTML = ids.slice(0, 12).map(uid => `<span><img src="${esc(pic(uid))}" alt="">${esc(nm(uid))}</span>`).join("") + (ids.length > 12 ? `<span>+${ids.length - 12} more</span>` : "");
    box.querySelector(".bbac-ring-sub").textContent = ids.length === 1 ? "1 person in the call" : ids.length + " people in the call";
    box.querySelector(".bbac-ring-clock").textContent = App.timerText();
  },
  // ---- the sound ----
  play(name, file) {
    const vol = Math.max(0, Math.min(1, (settings.ringVolume ?? 70) / 100)), id = ++this.playId;
    if (name === "custom" || String(name).startsWith("bac:")) {   // a sound file: yours, or one of the BAC sounds
      const bytes = name === "custom" ? async () => { const src = RingFiles.get(file || "general"); if (!src) return null; const bin = atob(String(src).split(",")[1] || ""); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8.buffer; } : () => RingPool.get(name);
      (async () => {
        try {
          const buf = await bytes(); if (id !== this.playId) return;
          if (!buf) { this.play("bac"); return; }
          const ctx = new (window.AudioContext || window.webkitAudioContext)(), ab = await ctx.decodeAudioData(buf.slice(0));
          if (id !== this.playId) { ctx.close(); return; }
          this.ctx = ctx; this.gain = ctx.createGain(); this.gain.gain.value = vol; this.gain.connect(ctx.destination);
          const loop = () => { if (this.ctx !== ctx) return; const src = ctx.createBufferSource(); src.buffer = ab; src.connect(this.gain); src.start(); this.loopT = setTimeout(loop, Math.max(2500, ab.duration * 1000 + 900)); };   // again and again, with a little gap
          loop();
        } catch (e) { P.log("ringtone file", e); if (id === this.playId) this.play("bac"); }
      })();
      return;
    }
    const tone = RINGTONES[name] || RINGTONES.bac;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.gain = this.ctx.createGain(); this.gain.gain.value = vol * .5; this.gain.connect(this.ctx.destination);
      const ctx = this.ctx, loop = () => {
        if (this.ctx !== ctx) return;
        const t0 = ctx.currentTime + .05;
        for (const [at, f, len, wave] of tone[2]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = wave; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(1, t0 + at + .015); g.gain.exponentialRampToValueAtTime(.001, t0 + at + len); o.connect(g).connect(this.gain); o.start(t0 + at); o.stop(t0 + at + len + .05); }
        this.loopT = setTimeout(loop, tone[1] * 1000);
      };
      loop();
    } catch (e) { P.log("ringtone", e); }
  },
  silence() {
    this.playId = (this.playId || 0) + 1; clearTimeout(this.loopT); this.loopT = 0;
    if (this.ctx) { try { this.ctx.close(); } catch (e) { /* */ } this.ctx = null; }
    if (this.audio) { try { this.audio.pause(); } catch (e) { /* */ } this.audio = null; }
  },
  preview(name, file) { this.silence(); this.play(name, file); clearTimeout(this.prevT); this.prevT = setTimeout(() => { if (!this.on) this.silence(); }, 5000); },
  // ---- Discord's own ring: a looping sound. While BetterBAC's ringtone plays (or after you dismiss), Discord's plays muted. ----
  hook() {
    if (this.origPlay) return;
    const self = this, orig = this.origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...a) {
      try {
        if (this.loop && !this.__bbac) {
          self.recent.push([this, Date.now()]); if (self.recent.length > 20) self.recent.shift();
          if ((settings.ringScreen || settings.ringtone) && self.ringingMe() && (self.quiet || (settings.ringtone && self.pick(self.from).sound !== "discord"))) self.mute(this);
        }
      } catch (e) { /* never get in Discord's way */ }
      return orig.apply(this, a);
    };
  },
  unhook() { if (this.origPlay) { HTMLMediaElement.prototype.play = this.origPlay; this.origPlay = null; } },
  mute(a) { if (this.muted.some(x => x[0] === a)) return; this.muted.push([a, a.muted]); try { a.muted = true; } catch (e) { /* */ } },
  muteDiscord(all) {   // Discord's looping sounds that started since the ring began
    for (const [a, t] of this.recent) if (!a.paused && t >= this.startAt - 5000 && (all || true)) this.mute(a);
  },
  unmute() { for (const [a, was] of this.muted) { try { a.muted = was; } catch (e) { /* */ } } this.muted = []; },
  // ---- when YOU ring people in the BAC call, BetterBAC tells the BAC server who (so their BetterBAC can say it's you) ----
  watchMyRings() {
    try {
      const W = BdApi.Webpack, mod = W.getModule(m => m && typeof m.ring === "function" && typeof m.stopRinging === "function") || W.getModule(W.Filters.byKeys("ring", "stopRinging"), { searchExports: true });
      if (!mod || !BdApi.Patcher) return;
      BdApi.Patcher.before(NAME, mod, "ring", (_, args) => { try { this.rang(args[0], args[1]); } catch (e) { /* */ } });   // only looks at what you clicked; doesn't change it
      this.watching = true;
    } catch (e) { P.log("ring watch", e); }
  },
  rang(channelId, recipients) {
    if (String(channelId) !== CONFIG.GC || !settings.ringTell || !Reporter.key) return;
    let to = Array.isArray(recipients) ? recipients.map(String) : [];
    if (!to.length) { const inc = Discord.inCall(); to = Discord.members().filter(u => u !== Discord.me() && !inc.includes(u)); }   // rang everyone who isn't in the call
    P.json(CONFIG.API + "/bb/ring", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key, to }) }).catch(() => {});
  },
};

/* ================================== 7c. WHO HAS BETTERBAC: THE DOT IN THE GC, THE BADGE IN PROFILES ================================== */
// People who used BetterBAC in the past 7 days are Active BetterBAC Users. In the GC, a small dot shows next to their name.
// In their Discord profile, an "Active BetterBAC User" badge shows next to Discord's own badges; click it to see their
// BetterBAC profile on top. Only people with BetterBAC see either one.
const People = {   // who's active (and their numbers), from the same leaderboards the tab uses. Every 10 minutes.
  map: {}, at: 0,
  refresh() { if (Date.now() - this.at < 10 * MIN) return; this.at = Date.now(); Stats.get(5 * MIN).then(r => { if (r.ok) { this.map = r.j.people || {}; this.stamp++; } }).catch(() => {}); },
  stamp: 0,
  active(uid) { const p = this.map[uid]; return !!(p && p.p); },
};
const reactUid = el => {   // the Discord user behind a part of Discord's page (from React's data, or an avatar picture)
  let uid = null;
  try {
    let f = BdApi.ReactUtils.getInternalInstance(el);
    for (let i = 0; f && i < 40 && !uid; i++, f = f.return) {
      const p = f.memoizedProps || {};
      uid = (p.user && p.user.id && p.user.username !== undefined && p.user.id) || (typeof p.userId === "string" && SNOW_RE.test(p.userId) && p.userId) || (p.displayProfile && p.displayProfile.userId) || (p.message && p.message.author && p.message.author.id) || null;
    }
  } catch (e) { uid = null; }
  if (!uid) { const img = el.querySelector('img[src*="/avatars/"]') || (el.closest("li, [class*='member']") || el).querySelector('img[src*="/avatars/"]'); const m = img && /\/avatars\/(\d+)\//.exec(img.src); uid = m ? m[1] : null; }
  return uid ? String(uid) : null;
};
const SNOW_RE = /^\d{17,20}$/;
const NameBadges = {   // the dot next to names in the GC
  place() {
    if (!settings.nameBadges || Discord.viewing() !== CONFIG.GC) { for (const d of document.querySelectorAll(".bbac-dot")) d.remove(); return; }
    People.refresh();
    for (const el of document.querySelectorAll('[id^="message-username-"], [class*="member_"] [class*="username_"], [class*="member_"] [class*="name_"]')) {
      if (el.closest(".bbac-page,.bbs,.bbac-ring")) continue;
      const holder = el.closest('li, [class*="member_"]') || el.parentElement;
      if (holder && holder.querySelector(".bbac-dot")) { const d = holder.querySelector(".bbac-dot"); if (d.dataset.s !== String(People.stamp)) this.title(d); continue; }
      const uid = el.dataset.bbacUid || (el.dataset.bbacUid = reactUid(el) || "");
      if (!uid || !People.active(uid)) continue;
      const d = document.createElement("i"); d.className = "bbac-dot"; d.dataset.uid = uid; this.title(d);
      d.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); Tab.profile(uid); });
      el.appendChild(d);
    }
  },
  title(d) { const p = People.map[d.dataset.uid] || {}; d.title = "Active BetterBAC User · " + hms(p.t || 0) + " in the call"; d.dataset.s = String(People.stamp); },
};
const ProfileBadges = {   // the badge in Discord profiles
  icon() {   // a headset on Discord's blurple, drawn here
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#5865F2"/><path fill="#fff" d="M12 5.2a6.3 6.3 0 0 0-6.3 6.3v3.6c0 1 .8 1.8 1.8 1.8h1.1v-5H7.4v-.4a4.6 4.6 0 0 1 9.2 0v.4h-1.2v5h1.1c1 0 1.8-.8 1.8-1.8v-3.6A6.3 6.3 0 0 0 12 5.2z"/><circle cx="17.6" cy="17.6" r="3.2" fill="#23A55A" stroke="#5865F2" stroke-width="1.4"/></svg>');
  },
  place() {
    if (!settings.profileBadge) { for (const b of document.querySelectorAll(".bbac-pbadge")) b.remove(); return; }
    People.refresh();
    // profiles with Discord badges: ours goes in with theirs, as a copy of one of theirs (same size and spacing). That's the
    // row on the profile (before the "+1" when some are hidden) and the "their badges" list you get by clicking it.
    const rows = new Set(), known = '[role="group"], [class*="badgeList"], [class*="badges"], [class*="Badges"], [class*="grid"], [class*="Grid"]';
    for (const img of document.querySelectorAll('img[src*="/badge-icons/"]')) {
      let top = img;
      for (let i = 0; i < 4 && top.parentElement && !top.parentElement.matches(known) && top.parentElement.querySelectorAll('img[src*="/badge-icons/"]').length === 1; i++) top = top.parentElement;
      const row = top.parentElement; if (row && !row.closest(".bbac-page,.bbs,.bbac-solo,.bbac-side")) rows.add(row);
    }
    const avatarUid = el => { const img = el && el.querySelector('img[src*="/avatars/"]'); const m = img && /\/avatars\/(\d+)\//.exec(img.src); return m ? m[1] : null; };
    for (const row of rows) {
      if (row.querySelector(".bbac-pbadge") || this.explorerOf(row)) continue;   // (Discord's badges window: explorer() below)
      const dlg = row.closest('[role="dialog"]'), uid = reactUid(row) || avatarUid(dlg);
      if (!uid || !People.active(uid)) continue;
      const b = this.make(uid, row), more = [...row.children].find(c => !c.querySelector("img") && /^\+\s?\d+$/.test(c.textContent.trim()));
      if (more) row.insertBefore(b, more); else row.appendChild(b);
    }
    this.explorer();
    // profiles with no Discord badges: ours goes right after their name
    for (const pr of document.querySelectorAll('[class*="userPopout"], [class*="userProfile"], [class*="user-profile"]')) {
      if (pr.querySelector(".bbac-pbadge") || pr.querySelector('img[src*="/badge-icons/"]') || pr.closest(".bbac-page,.bbs") || pr.parentElement && pr.parentElement.closest('[class*="userPopout"], [class*="userProfile"], [class*="user-profile"]')) continue;
      const uid = reactUid(pr); if (!uid || !People.active(uid)) continue;
      const u = Discord.person(uid) || [], names = [u[1], u[0]].filter(Boolean);
      const el = [...pr.querySelectorAll("h1,h2,h3,span,div")].find(x => x.children.length === 0 && names.includes(x.textContent.trim()));
      if (el) el.insertAdjacentElement("afterend", this.make(uid, null));
    }
  },
  // Discord's badges window ("BrandonMP611's badges": click the badges on a profile): a grid of badge squares on the left and
  // the picked one's details on the right. Ours goes in the grid as a copy of the last square; clicking it opens their BetterBAC
  // profile. It's found by its title, so it doesn't matter how Discord draws the badges themselves.
  explorerOf(el) { const d = el.closest('[role="dialog"]') || el.closest('[class*="layer"]'); return d && this.titleOf(d) ? d : null; },
  titleOf(d) { return [...d.querySelectorAll("h1, h2, h3, [class*='title'], [class*='Title']")].map(h => /^(.+?)['\u2019]s badges$/i.exec(h.textContent.trim())).find(Boolean) || null; },
  explorer() {
    for (const d of document.querySelectorAll('[role="dialog"]')) {
      const t = this.titleOf(d); if (!t || d.closest(".bbac-page,.bbs,.bbac-solo,.bbac-side")) continue;
      const uid = this.uidByName(t[1]) || reactUid(d.querySelector("h1, h2, h3") || d); if (!uid || !People.active(uid)) continue;
      const grid = this.gridIn(d); if (!grid || grid.querySelector(".bbac-pbadge")) continue;
      const tiles = [...grid.children].filter(c => !c.classList.contains("bbac-pbadge")), last = tiles[tiles.length - 1]; if (!last) continue;
      const b = last.cloneNode(true); b.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
      for (const x of [b, ...b.querySelectorAll("[class]")]) for (const c of [...x.classList]) if (/selected|active|checked/i.test(c)) x.classList.remove(c);
      for (const x of [b, ...b.querySelectorAll("[aria-selected],[aria-pressed],[aria-checked],[aria-current]")]) for (const a of ["aria-selected", "aria-pressed", "aria-checked", "aria-current"]) x.removeAttribute(a);
      // its picture: ours, the same size as theirs
      const pic = b.querySelector("img, svg"), r = pic ? pic.getBoundingClientRect() : null;
      const img = document.createElement("img"); img.src = this.icon(); img.alt = "Active BetterBAC User"; img.className = pic && pic.tagName === "IMG" ? pic.className : "";
      if (r && r.width) { img.width = Math.round(r.width); img.height = Math.round(r.height); }
      if (pic) pic.replaceWith(img); else b.appendChild(img);
      for (const x of b.querySelectorAll("*")) if (!x.children.length && /\S/.test(x.textContent) && !x.closest("svg")) x.textContent = "";
      for (const x of b.querySelectorAll("img")) if (x !== img) x.remove();   // (a second picture, like a glow, would still be theirs)
      b.classList.add("bbac-pbadge"); b.dataset.uid = uid; b.setAttribute("aria-label", "Active BetterBAC User"); b.removeAttribute("style"); if (last.getAttribute("style")) b.setAttribute("style", last.getAttribute("style").replace(/border[^;]*;?/g, ""));
      try { BdApi.UI.createTooltip(b, "Active BetterBAC User", { side: "top" }); } catch (e) { b.title = "Active BetterBAC User"; }
      const open = e => { e.preventDefault(); e.stopPropagation(); Tab.profile(uid); };
      b.addEventListener("click", open, true); b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") open(e); });
      grid.appendChild(b);
    }
  },
  uidByName(name) {   // the person in the title: someone in the GC, by their name or username
    const want = String(name || "").trim().toLowerCase(); if (!want) return null;
    for (const [uid, p] of Object.entries(People.map)) { const u = Discord.person(uid) || []; if ([p.n, p.u, u[0], u[1]].some(x => x && String(x).toLowerCase() === want)) return uid; }
    return null;
  },
  gridIn(d) {   // the badge squares: the box holding the most same-size clickable squares that each have a picture
    let best = null, most = 1;
    for (const box of d.querySelectorAll("*")) {
      const kids = [...box.children].filter(c => !c.classList.contains("bbac-pbadge") && (c.matches('button, [role="button"], [role="tab"], [role="option"], [role="radio"], [tabindex]') || c.querySelector('button, [role="button"]')) && c.querySelector("img, svg"));
      if (kids.length <= most) continue;
      const rs = kids.map(k => k.getBoundingClientRect()), w = rs[0].width, h = rs[0].height;
      if (w < 24 || w > 140 || Math.abs(w - h) > w * 0.35 || rs.some(q => Math.abs(q.width - w) > 3 || Math.abs(q.height - h) > 3)) continue;
      best = box; most = kids.length;
    }
    return best;
  },
  make(uid, row) {
    let b; const sample = row && [...row.querySelectorAll('img[src*="/badge-icons/"]')].pop();   // (the last one: the first is often the one Discord has picked)
    if (sample) {
      let top = sample; while (top.parentElement && top.parentElement !== row) top = top.parentElement;
      b = top.cloneNode(true); b.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
      for (const x of [b, ...b.querySelectorAll("[class]")]) for (const c of [...x.classList]) if (/selected|active/i.test(c)) x.classList.remove(c);   // (not the one Discord has picked)
      for (const x of [b, ...b.querySelectorAll("[aria-selected],[aria-pressed]")]) { x.removeAttribute("aria-selected"); x.removeAttribute("aria-pressed"); }
      for (const t of b.querySelectorAll("*")) if (!t.children.length && /\S/.test(t.textContent) && !t.closest("svg")) t.textContent = "Active BetterBAC User";   // (a tile that says its badge's name)
      for (const a of [b, ...b.querySelectorAll("a")]) if (a.tagName === "A") { a.removeAttribute("href"); a.removeAttribute("target"); }
      const img = b.querySelector("img"); img.src = this.icon(); img.alt = "Active BetterBAC User"; img.setAttribute("aria-label", "Active BetterBAC User");
    } else { b = document.createElement("span"); b.className = "bbac-pbadge-lone"; b.innerHTML = `<img src="${this.icon()}" alt="Active BetterBAC User" width="18" height="18">`; }
    b.classList.add("bbac-pbadge"); b.dataset.uid = uid; b.setAttribute("role", "button"); b.tabIndex = 0;
    try { BdApi.UI.createTooltip(b, "Active BetterBAC User", { side: "top" }); } catch (e) { b.title = "Active BetterBAC User"; }
    const open = e => { e.preventDefault(); e.stopPropagation(); Tab.profile(uid); };
    b.addEventListener("click", open, true); b.addEventListener("keydown", e => { if (e.key === "Enter") open(e); });
    return b;
  },
};

/* ======================================== 8. THE BACK AND COMMITTED TAB ======================================== */
// The item under Quests opens a page with the stats page (StatsUI) inside it. StatsUI only needs a way to ask the BAC server for
// data and a few answers about Discord (env), so the BAC website shows the same page on its tracker.

// Badges. [id, family, label, how you get it, test]. Only the best one of each family shows next to a name.
const BADGES = [   // [id, family, name, what it takes, has it?, goal (for "how far along")]
  ["h10", "h", "10 hours", "10 hours in the call", p => p.t >= 10 * HOUR, 10 * HOUR],
  ["h100", "h", "100 hours", "100 hours in the call", p => p.t >= 100 * HOUR, 100 * HOUR],
  ["h500", "h", "500 hours", "500 hours in the call", p => p.t >= 500 * HOUR, 500 * HOUR],
  ["h1000", "h", "1,000 hours", "1,000 hours in the call", p => p.t >= 1000 * HOUR, 1000 * HOUR],
  ["h5000", "h", "5,000 hours", "5,000 hours in the call", p => p.t >= 5000 * HOUR, 5000 * HOUR],
  ["l12", "l", "12-hour session", "12 hours in the call without leaving", p => p.bs >= 12 * HOUR, 12 * HOUR],
  ["l24", "l", "24-hour session", "24 hours in the call without leaving", p => p.bs >= 24 * HOUR, 24 * HOUR],
  ["l72", "l", "72-hour session", "72 hours in the call without leaving", p => p.bs >= 72 * HOUR, 72 * HOUR],
  ["s7", "s", "7-day streak", "In the call 7 days in a row", p => p.st >= 7, 7],
  ["s30", "s", "30-day streak", "In the call 30 days in a row", p => p.st >= 30, 30],
  ["s100", "s", "100-day streak", "In the call 100 days in a row", p => p.st >= 100, 100],
  ["s365", "s", "365-day streak", "In the call every day for a year", p => p.st >= 365, 365],
  ["m1k", "m", "1,000 messages", "1,000 messages in the GC", p => p.ms >= 1000, 1000],
  ["m10k", "m", "10,000 messages", "10,000 messages in the GC", p => p.ms >= 10000, 10000],
  ["m50k", "m", "50,000 messages", "50,000 messages in the GC", p => p.ms >= 50000, 50000],
  ["crowd", "c", "Record crowd", "In the call when it had its most people at once", p => p.crowd, 1],
  ["bb", "b", "Active BetterBAC User", "Used BetterBAC in the past 7 days", p => p.p, 1],
];
const ACH_FAMILIES = [   // the achievement groups: [family, name, their number, how to say it]
  ["h", "Call time", p => p.t, v => nf(v / HOUR) + " hours"], ["l", "Longest session", p => p.bs, v => hms(v)],
  ["s", "Streaks", p => p.st, v => nf(v) + (v === 1 ? " day" : " days")], ["m", "Messages", p => p.ms, v => nf(v)], ["c", "Record crowd", p => (p.crowd ? 1 : 0), v => (v ? "in it" : "not yet")]];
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

const VF_MUTE = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a3 3 0 0 0-3 3v5.2l6 6V5a3 3 0 0 0-3-3Zm-7 8a1 1 0 0 1 2 0 5 5 0 0 0 .4 2L5.9 13.6A7 7 0 0 1 5 10Zm14 0a7 7 0 0 1-6 6.9V20h3a1 1 0 1 1 0 2H8a1 1 0 1 1 0-2h3v-3.1a7 7 0 0 1-2.2-.8l1.5-1.5A5 5 0 0 0 17 10a1 1 0 1 1 2 0ZM3.3 2.3a1 1 0 0 1 1.4 0l16 16a1 1 0 0 1-1.4 1.4l-16-16a1 1 0 0 1 0-1.4Z"/></svg>';
const VF_DEAF = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 0 0-9 9v6a3 3 0 0 0 3 3h1a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2H5a7 7 0 0 1 11.5-5.4l1.4-1.4A9 9 0 0 0 12 3Zm7.6 4.6-1.5 1.5A7 7 0 0 1 19 12h-2a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1a3 3 0 0 0 3-3v-6a9 9 0 0 0-1.4-4.4ZM3.3 2.3a1 1 0 0 1 1.4 0l16 16a1 1 0 0 1-1.4 1.4l-16-16a1 1 0 0 1 0-1.4Z"/></svg>';
const TZ = {   // time zones, from the computer's own clock settings
  here() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) { return null; } },
  parts(tz, t) { return Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(t).map(x => [x.type, x.value])); },
  off(tz, t = Date.now()) { try { const p = this.parts(tz, t); return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(t / 6e4) * 6e4) / 6e4); } catch (e) { return null; } },   // minutes ahead of UTC
  day(tz, t = Date.now()) { try { const p = this.parts(tz, t); return `${p.year}-${p.month}-${p.day}`; } catch (e) { return null; } },
  hour(tz, t = Date.now()) { try { return +this.parts(tz, t).hour % 24; } catch (e) { return 12; } },
  time(tz, t = Date.now()) { try { return new Date(t).toLocaleTimeString(undefined, { timeZone: tz, hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } },
  name(tz, t = Date.now()) { for (const style of ["longGeneric", "long"]) { try { const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: style }).formatToParts(t).find(x => x.type === "timeZoneName"); if (p && p.value) return p.value; } catch (e) { /* the next way */ } } return tz; },
  utc(off) { const a = Math.abs(off); return "UTC" + (off < 0 ? "\u2212" : "+") + Math.floor(a / 60) + (a % 60 ? ":" + String(a % 60).padStart(2, "0") : ""); },
  gap(min) { const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60; return [h ? h + (h === 1 ? " hour" : " hours") : "", m ? m + (m === 1 ? " minute" : " minutes") : ""].filter(Boolean).join(" "); },
  pick(r) { if (!r || r.off) return null; if (r.self && r.admin) return (r.admin_at || 0) > (r.self_at || 0) ? r.admin : r.self; return r.self || r.admin || null; },   // (the same as the server: the newest of theirs and an admin's; none if they turned it off)
  all() { try { return Intl.supportedValuesOf("timeZone"); } catch (e) { return []; } },
};
const TZ_SUN = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const TZ_MOON = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z"/></svg>';
const StatsUI = {
  mount(root, env) {
    const ui = { root, env, stats: null, metric: "time", period: "all", t0: 0, hmode: "day", rcache: {}, pd: new WeakMap() };
    root.classList.add("bbs"); if (env.solo) root.classList.add("bbs-solo"); if (env.noHero) root.classList.add("bbs-nohero"); if (env.noMs) root.classList.add("bbs-noms");
    const PAGES = [["overview", "Overview"], ["boards", "Leaderboards"], ["ach", "Achievements"], ["history", "History"], ["lc", "Longest calls"], ["polls", "Polls"], ["wheel", "Wheel"], ["profile", "Profile"], ["buddies", "Call buddies"], ["tz", "Time zones"], ["suggest", "Suggestions"], ["settings", "Settings"], ["admin", "Admin"]];
    root.innerHTML = `
      <div class="bbs-shell">
      <nav class="bbs-menu" aria-label="Back And Committed"><div class="bbs-mh">The call</div>${PAGES.map(([k, l]) => `${k === "suggest" ? '<div class="bbs-mh" data-mh="bb">BetterBAC</div>' : ""}<button data-go="${k}">${l}</button>`).join("")}</nav>
      <div class="bbs-pages">
      <div class="bbs-pg" data-pg="overview">
      <section class="bbs-card bbs-hero">
        <div class="bbs-day"></div>
        <div class="bbs-units"><div><b data-u="y">0</b><span>years</span></div><div><b data-u="d">0</b><span>days</span></div><div><b data-u="h">00</b><span>hours</span></div><div><b data-u="m">00</b><span>minutes</span></div><div><b data-u="s">00</b><span>seconds</span></div></div>
        <div class="bbs-or"></div><div class="bbs-started"></div>
        <div class="bbs-next"><div class="bbs-next-t"></div><div class="bbs-bar"><i></i></div><div class="bbs-row"><span class="bbs-next-a"></span><span class="bbs-next-b"></span></div></div>
        <div class="bbs-btns"></div><div class="bbs-last"></div>
      </section>
      <section class="bbs-card bbs-add" hidden></section>
      <section class="bbs-card"><h2>In the call now</h2><div class="bbs-now"><div class="bbs-muted">Loading…</div></div></section>
      <section class="bbs-card bbs-lcov" hidden></section>
      <section class="bbs-card"><div class="bbs-cardh"><h2 class="bbs-ovh">Today</h2><div class="bbs-tabs bbs-ovp"></div></div><div class="bbs-today"><div class="bbs-muted">Loading…</div></div></section>
      <section class="bbs-card bbs-recap" hidden><div class="bbs-cardh"><h2>Last week<span class="bbs-ovd bbs-recapd"></span></h2></div><div class="bbs-recapb"></div></section>
      <section class="bbs-card"><h2>Activity</h2><ol class="bbs-feed"></ol></section>
      <section class="bbs-card"><h2>Links</h2><div class="bbs-links"></div><div class="bbs-foot"></div></section>
      <details class="bbs-card bbs-trivia"><summary><h2>Daily trivia</h2><span class="bbs-muted bbs-trivst"></span></summary><div class="bbs-triv"></div></details>
      </div>
      <div class="bbs-pg" data-pg="boards">
      <section class="bbs-card"><h2>Leaderboards</h2><div class="bbs-tabs bbs-metric"></div><div class="bbs-tabs bbs-period"></div><div class="bbs-lbsum"></div><ol class="bbs-lb"><li class="bbs-muted">Loading…</li></ol></section>
      </div>
      <div class="bbs-pg" data-pg="ach">
      <section class="bbs-card"><h2>Progress badges</h2><p class="bbs-muted bbs-talknote">Badges that level up as you go, like Discord's. Each tier gets a new color.</p><div class="bbs-prog"><div class="bbs-muted">Loading…</div></div></section>
      <section class="bbs-card"><h2>Achievements</h2><div class="bbs-ach"><div class="bbs-muted">Loading…</div></div></section>
      </div>
      <div class="bbs-pg" data-pg="history">
      <section class="bbs-card"><h2>Records</h2><div class="bbs-fame"></div></section>
      <section class="bbs-card"><h2>Busiest times<span class="bbs-ovd bbs-busyz"></span></h2><div class="bbs-busy"><div class="bbs-muted">Loading…</div></div></section>
      <section class="bbs-card"><h2>Calendar</h2><div class="bbs-hist"></div><div class="bbs-hsum"></div></section>
      <section class="bbs-card bbs-mssec"><h2>Milestones</h2><ol class="bbs-ms"></ol></section>
      </div>
      <div class="bbs-pg" data-pg="lc"><section class="bbs-card bbs-lcme"><h2>The longest calls board</h2><div class="bbs-muted">Loading…</div></section>
        <section class="bbs-card"><h2>Going right now</h2><ol class="bbs-mini bbs-lclive"></ol></section>
        <section class="bbs-card"><h2>Longest calls of all time</h2><ol class="bbs-mini bbs-lchof"></ol></section>
        <section class="bbs-card bbs-lcyou"></section></div>
      <div class="bbs-pg" data-pg="profile"><section class="bbs-card"><div class="bbs-ppick"></div><div class="bbs-ppage"></div></section></div>
      <div class="bbs-pg" data-pg="polls"><section class="bbs-card"><h2>Polls</h2><div class="bbs-polls"><div class="bbs-muted">Loading…</div></div></section>
        <section class="bbs-card bbs-pollnew"><h2>Ask the GC something</h2><div class="bbs-tabs bbs-pkind"><button class="on" data-pkind="choice">Choices</button><button data-pkind="text">Written answers</button></div><input class="bbs-in" data-pq maxlength="140" placeholder="Your question"><div class="bbs-pollopts">${[1, 2, 3, 4, 5, 6].map(i => `<input class="bbs-in" data-po maxlength="60" placeholder="Choice ${i}${i > 2 ? " (if you want)" : ""}">`).join("")}</div><p class="bbs-muted bbs-ptextnote" hidden>Everyone writes their own answer. Answers show with names once you've answered, or when it ends.</p><div class="bbs-btns left"><span class="bbs-muted">Open for</span><input class="bbs-in bbs-pnum" data-pn type="number" min="1" max="999" value="1"><select class="bbs-sel" data-pu><option value="1">minutes</option><option value="60">hours</option><option value="1440" selected>days</option></select><button class="bbs-btn go" data-pnew>Post the poll</button><span class="bbs-muted bbs-pnote"></span></div></section></div>
      <div class="bbs-pg" data-pg="wheel"><section class="bbs-card"><h2>Wheels of names</h2><p class="bbs-muted bbs-talknote">Everyone sees every wheel and every spin. The GC's wheel is for anyone; a locked wheel only its maker can change or spin.</p>
        <div class="bbs-tabs bbs-wtabs2"></div><div class="bbs-wnew" hidden><input class="bbs-in" data-wnname maxlength="40" placeholder="Name of the wheel"><label class="bbs-pcb"><input type="checkbox" data-wnlock checked> Only I can change and spin it</label><button class="bbs-btn go" data-wncreate>Make it</button></div>
        <div class="bbs-wheelbox"><div class="bbs-wheelw"><canvas class="bbs-wheel" width="520" height="520"></canvas><i class="bbs-wptr"></i></div><div class="bbs-wres"></div><button class="bbs-btn go bbs-wspin" data-wspin>Spin</button><div class="bbs-muted bbs-wlocknote"></div></div></section>
        <section class="bbs-card"><h2>Names</h2><div class="bbs-wedit"><div class="bbs-btns left"><input class="bbs-in" data-wadd maxlength="40" placeholder="Add a name"><input class="bbs-in bbs-pnum" data-waddw type="number" min="0.1" max="100" step="0.1" value="1" title="Weight: 2 is twice as likely as 1"><button class="bbs-btn" data-waddb>Add</button><button class="bbs-btn" data-wcall>Add everyone in the call</button><button class="bbs-btn" data-wclear>Clear</button></div><p class="bbs-muted bbs-talknote">The number is the weight: a name with 2 is twice as likely as a name with 1, and gets twice the slice.</p></div><div class="bbs-wnames"></div><div class="bbs-wown"></div></section></div>
      <div class="bbs-pg" data-pg="buddies"><section class="bbs-card"><h2>Best duos</h2><p class="bbs-muted bbs-budnote">The most time in the call together, both unmuted and undeafened (counted since BetterBAC 0.5.4). Since 0.8.7 it only counts while both of them have talked in the last 5 minutes.</p><ol class="bbs-mini bbs-duos"><li class="bbs-muted">Loading…</li></ol></section><section class="bbs-card"><h2>Call buddies</h2><div class="bbs-bpick"></div><div class="bbs-bud"><div class="bbs-muted">Loading…</div></div></section></div>
      <div class="bbs-pg" data-pg="tz"><section class="bbs-card"><h2>Time zones</h2><div class="bbs-tz"><div class="bbs-muted">Loading…</div></div><p class="bbs-muted bbs-tzfoot">People in the GC whose time zone is known: shared by their BetterBAC, or added by an admin. You can stop sharing yours in Settings, under You.</p></section></div>
      <div class="bbs-pg" data-pg="suggest"><section class="bbs-card bbs-sugs" hidden><h2>Suggestions</h2><div class="bbs-sugbox"></div><ol class="bbs-mini bbs-mysug"></ol></section></div>
      <div class="bbs-pg" data-pg="settings"><div class="bbs-setbox"></div></div>
      <div class="bbs-pg" data-pg="admin"><section class="bbs-card bbs-admin" hidden></section></div>
      </div>
      </div>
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
    const canSee = k => k === "lc" ? !!env.lc : k === "tz" ? !!(env.tz && env.gc && env.gc()) : k === "suggest" ? !!(env.key && env.key()) : k === "settings" ? !!env.settings : k === "admin" ? !!(env.admin && env.admin()) : true;
    function menu() {
      for (const b of $$(".bbs-menu [data-go]")) { b.hidden = !canSee(b.dataset.go); b.classList.toggle("on", b.dataset.go === ui.page); }
      const two = ["suggest", "settings", "admin"].some(canSee); for (const mh of $$(".bbs-mh")) mh.hidden = !two;   // (just the one group: no headings)
      const on = $(".bbs-menu .on"), m = $(".bbs-menu"); if (on && m && root.classList.contains("bbs-narrow")) m.scrollLeft = Math.max(0, on.offsetLeft - (m.clientWidth - on.offsetWidth) / 2);
    }
    function go(p, keepScroll) {   // show one page
      if (!PAGES.some(x => x[0] === p)) p = "overview";
      if (!canSee(p)) { if (p === "admin" || p === "suggest") ui.wantPage = p; p = "overview"; }
      ui.page = p; try { if (env.savePage) env.savePage(p); else localStorage.setItem("bbs-page", p); } catch (e) { /* */ }
      for (const el of $$(".bbs-pg")) el.classList.toggle("on", el.dataset.pg === p);
      menu();
      if (p === "profile") drawProfilePage();
      if (p === "settings" && env.settings) { if (!ui.setDone) { ui.setDone = true; env.settings($(".bbs-setbox")); } else if (env.settingsAgain) env.settingsAgain(); }   // (again: your account, freshly)
      if (p === "suggest") { ui.sugAt = Date.now(); drawSug(); }
      if (p === "buddies") drawBuddies();
      if (p === "polls") drawPolls();
      if (p === "wheel") { ui.wTouch = Date.now(); loadWheel(); }
      if (p === "tz") drawTz(!ui.tzAt || Date.now() - ui.tzAt > 30e3);
      if (p === "history") drawBusy();
      if (p === "lc") drawLc(20e3);
      if (!keepScroll) { const sh = $(".bbs-shell"), sc = root.closest(".bbac-sidebody,.bbac-page"), top = sc ? sc.getBoundingClientRect().top : 0; if (sh && sh.getBoundingClientRect().top < top - 1) sh.scrollIntoView({ block: "start" }); }
    }
    function recheck() { menu(); if (ui.wantPage && canSee(ui.wantPage)) { const w = ui.wantPage; ui.wantPage = null; go(w, true); } }
    ui.go = go;
    new ResizeObserver(() => root.classList.toggle("bbs-narrow", root.clientWidth < 760)).observe(root);   // (a narrow window: the menu goes on top)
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
    const badgeHtml = (list, big) => list.map(b => `<span class="bbs-badge f-${b[1]}${big ? " big" : ""}" data-ach="${esc(b[0])}" data-tip="${esc(b[3])}">${esc(b[2])}</span>`).join("");
    const avatar = (uid, cls = "") => `<img class="bbs-av ${cls}" src="${esc(who(uid).pic)}" alt="" loading="lazy">`;
    const nameLink = uid => `<button class="bbs-who" data-p="${esc(uid)}">${esc(who(uid).name)}</button>`;

    /* ---- the clock ---- */
    function drawButtons() {
      const box = $(".bbs-btns"); box.innerHTML = "";
      for (const b of (env.buttons ? env.buttons() : [])) { const x = document.createElement("button"); x.className = "bbs-btn" + (b.go ? " go" : ""); x.textContent = b.label; x.onclick = e => b.onClick(e, x); box.appendChild(x); }
      const card = document.createElement("button"); card.className = "bbs-btn"; card.textContent = "Copy card"; card.onclick = () => copyCard(null); box.appendChild(card);
      const me = env.me ? env.me() : null;
      if (me) { const mp = document.createElement("button"); mp.className = "bbs-btn"; mp.textContent = "My profile"; mp.onclick = () => { ui.pUid = me; go("profile"); }; box.appendChild(mp); }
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
        $(".bbs-next-a").textContent = "";
        $(".bbs-next-b").textContent = (Math.floor(pc * 10) / 10).toFixed(1) + "% · " + when(m.at, m.exact);
      } else nt.hidden = true;
      const s = ui.stats;
      $(".bbs-last").textContent = env.lastChecked && s && s.last ? "Last checked " + ago(s.last) : "";
    }
    const msList = () => ((ui.stats && ui.stats.ms) || []).map(m => ({ id: m[0], at: m[1], name: m[3], note: m[4], exact: !!m[5] }));

    /* ---- who's in the call, and today ---- */
    const flagsNow = () => (env.voiceFlags && env.voiceFlags()) || (ui.stats && ui.stats.vs) || {};
    function drawNow() {
      const box = $(".bbs-now"), s = ui.stats, starts = new Map(((s && s.inNow) || []).map(x => [x[0], x[1]]));
      const ids = [...liveSet()];
      if (!call().live) { box.innerHTML = '<div class="bbs-muted">The call ended.</div>'; return; }
      if (!ids.length) { box.innerHTML = '<div class="bbs-muted">Nobody right now.</div>'; return; }
      const vf = flagsNow(), deaf = ids.filter(u => vf[u] & 2).length, mute = ids.filter(u => vf[u] === 1).length;
      box.innerHTML = `<div class="bbs-nowsum">${[`${ids.length} ${ids.length === 1 ? "person" : "people"} in the call`, deaf ? deaf + " deafened" : "", mute ? mute + " muted" : ""].filter(Boolean).join(" · ")}</div>` + ids.map(uid => `<div class="bbs-person${vf[uid] & 2 ? " deaf" : ""}" data-p="${esc(uid)}">${avatar(uid)}<div><b>${esc(who(uid).name)}${vf[uid] ? ` <i class="bbs-vf" data-tip="${vf[uid] & 2 ? "Deafened" : "Muted"}">${vf[uid] & 2 ? VF_DEAF : VF_MUTE}</i>` : ""}</b><span class="bbs-sess" data-start="${starts.get(uid) || ""}">${starts.get(uid) ? "" : "just joined"}</span></div></div>`).join("");
      if (env.tempMute && ids.length > 1) box.insertAdjacentHTML("beforeend", '<div class="bbs-muted bbs-tmhint">Someone too loud? Click their name for Temp mute (just for you), or right-click them in Discord.</div>');
    }
    const OVP = [["day", "Today"], ["week", "This week"], ["month", "This month"], ["all", "All time"]];
    const ovFrom = k => { const t = sday(); return k === "week" ? addDay(t, -new Date(t + "T12:00:00Z").getUTCDay()) : k === "month" ? t.slice(0, 8) + "01" : "2026-01-01"; };   // (All time: every hour BetterBAC has)
    const ovPeak = k => {   // the most at once in the period (the first time it happened) and who was in
      const s = ui.stats || {};
      if (k === "all") return s.rec && s.rec.peak ? { kind: "rec", n: s.rec.peak.n, list: s.rec.peak.list } : null;
      const from = ovFrom(k), t = sday(); let b = null;
      for (const d of s.dayPeaks || []) if (d[0] >= from && d[0] <= t && (!b || d[1] > b[1])) b = d;
      return b && { kind: "ov", n: b[1], at: b[2], list: b[3], label: k === "week" ? "this week" : "this month" };
    };
    async function ovHours(k, box) {   // the hours of the day over the period, from the server (kept 3 minutes)
      const from = ovFrom(k), to = sday(), key = from + "|" + to, c = ui.rcache[key];
      let d = c && Date.now() - c.at < 3 * MIN ? c.d : null;
      if (!d) {
        const r = await api(`/bb/range?from=${from}&to=${to}`).catch(() => ({ ok: false }));
        if ((ui.ovp || "day") !== k || !box.isConnected) return;   // (they picked something else meanwhile)
        if (!r.ok) { box.innerHTML = '<span class="bbs-muted bbs-hfail">Couldn\'t load the hours. Trying again soon.</span>'; return; }
        d = r.j; ui.rcache[key] = { at: Date.now(), d };
      }
      const rows = new Map((d.hours || []).map(x => [x[0], x])), val = i => (rows.get(i) || [i, 0])[1], mx = Math.max(1, ...[...rows.values()].map(x => x[1]));
      const avg = i => { const x = rows.get(i), a = x ? avgPeople(x[2] || 0, x[3] || 0) : null; return a === null ? "" : ` · average ${a.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${a === 1 ? "person" : "people"}`; };
      box.innerHTML = Array.from({ length: 24 }, (_, i) => `<i style="height:${Math.max(2, Math.round(val(i) / mx * 40))}px" data-tip="${hourName(i)} to ${hourName((i + 1) % 24)} · ${hms(val(i))} in the call, everyone together${avg(i)}"></i>`).join("");
      let bh = -1, bv = 0; for (const [h, x] of rows) if (x[1] > bv) { bv = x[1]; bh = h; }
      const chip = box.parentNode && box.parentNode.querySelector("[data-busy]"); if (chip && bh >= 0) { chip.innerHTML = `busiest hour <b>${hourName(bh)}</b>`; chip.hidden = false; }
    }
    function drawPeriod(k) {   // This week / This month / All time: the same numbers as the leaderboards, and the hours of the day
      const box = $(".bbs-today"), s = ui.stats, tot = (s.tot || {})[k] || [0, 0, 0], lb = s.lb || {};
      const times = ({ week: lb.week, month: lb.month, all: lb.time }[k] || []).slice(0, 12), msgs = { week: lb.weekMsgs, month: lb.monthMsgs, all: lb.msgs }[k] || [];
      const from = ovFrom(k), t = sday(), days = (s.heat || []).filter(x => x[0] >= from && x[0] <= t && x[0] >= HIST_START);
      const av = avgText(days.reduce((a, x) => a + (x[1] || 0), 0), days.reduce((a, x) => a + (x[4] || 0), 0)), pk = ovPeak(k);
      ui.ovPk = pk;
      box.innerHTML = `<div class="bbs-chips"><span><b data-tot="${k}" data-base="${tot[0]}">${hms(tot[0])}</b> in the call, everyone together</span>${pk && pk.list && pk.list.length ? `<span class="bbs-peak" data-peak="${pk.kind}" data-tip="Click to see who was in"><b>${nf(pk.n)}</b> most at once</span>` : `<span><b>${pk ? nf(pk.n) : 0}</b> most at once</span>`}<span><b>${nf(tot[1])}</b> messages</span>${av ? `<span>${av.replace(/^average ([\d.,]+)/, "average <b>$1</b>")}</span>` : ""}<span data-busy hidden></span></div>
        <div class="bbs-hours" data-ovh>${'<i class="later" style="height:2px"></i>'.repeat(24)}</div>
        ${times.length ? `<ol class="bbs-mini">${times.map(([uid, ms]) => `<li data-p="${esc(uid)}">${avatar(uid)}<span class="bbs-name">${esc(who(uid).name)}</span><span class="bbs-val" data-uid="${esc(uid)}" data-base="${ms}">${hms(ms)}</span><span class="bbs-val2">${nf((msgs.find(x => x[0] === uid) || [0, 0])[1])} msgs</span></li>`).join("")}</ol>` : `<div class="bbs-muted">Nobody's been in the call ${k === "week" ? "this week" : k === "month" ? "this month" : ""} yet.</div>`}`;
      ovHours(k, box.querySelector("[data-ovh]"));
      tickTimes(Date.now());
    }
    function drawToday() {
      const box = $(".bbs-today"), s = ui.stats; if (!s) return;
      $(".bbs-ovp").innerHTML = OVP.map(([k, l]) => `<button data-ovp="${k}" class="${k === (ui.ovp || "day") ? "on" : ""}">${l}</button>`).join("");
      { const k = ui.ovp || "day", f = ovFrom(k), t = sday(), span = k === "week" || k === "month" ? (f === t ? shortDay(t) : `${shortDay(f)} – ${shortDay(t)}`) : "";
        $(".bbs-ovh").innerHTML = esc((OVP.find(x => x[0] === k) || OVP[0])[1]) + (span ? `<span class="bbs-ovd">${esc(span)}</span>` : "");
        if (k !== "day") return drawPeriod(k); }
      const h = s.heat.find(x => x[0] === sday()) || [sday(), 0, 0, 0, 0], hours = new Map((s.today.hours || []).map(x => [x[0], x[1]])), cov = new Map((s.today.hours || []).filter(x => x[2] != null).map(x => [x[0], x[2]]));
      // how long BetterBAC watched each hour: counted since 0.4.6 (for the hours before that: all of it, if it watched all day so far)
      const nowE = et(Date.now()), sinceMidnight = (nowE.h * 60 + nowE.mi) * 60e3, allDay = h[4] >= sinceMidnight * 0.98;
      const hourAvg = i => { const c = cov.has(i) ? cov.get(i) : allDay && i < nowE.h ? HOUR : null, a = c ? avgPeople(hours.get(i) || 0, c) : null; return a === null ? "" : ` · average ${a.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${a === 1 ? "person" : "people"}`; };
      let bh = -1, bv = 0; for (const [k, v] of hours) if (v > bv) { bv = v; bh = k; }
      const mx = Math.max(1, ...hours.values()), rows = s.today.time.slice(0, 12), nowH = et(Date.now()).h;
      box.innerHTML = `<div class="bbs-chips"><span><b data-live="pms">${hms(h[1])}</b> in the call, everyone together</span>${(s.dayPeaks || []).some(x => x[0] === sday() && x[3].length) ? `<span class="bbs-peak" data-peak="today" data-tip="Click to see who was in"><b>${h[2] || 0}</b> most at once</span>` : `<span><b>${h[2] || 0}</b> most at once</span>`}<span><b>${nf(h[3] || 0)}</b> messages</span>${avgPeople(h[1], h[4]) !== null ? `<span>${avgText(h[1], h[4]).replace(/^average ([\d.,]+)/, "average <b>$1</b>")}</span>` : ""}${bh >= 0 ? `<span>busiest hour <b>${hourName(bh)}</b></span>` : ""}</div>
        <div class="bbs-hours">${Array.from({ length: 24 }, (_, i) => `<i${i > nowH ? ' class="later"' : ""} style="height:${Math.max(2, Math.round((hours.get(i) || 0) / mx * 40))}px" data-tip="${hourName(i)} to ${hourName((i + 1) % 24)} · ${i > nowH ? "later today" : hms(hours.get(i) || 0) + " in the call, everyone together" + hourAvg(i)}"></i>`).join("")}</div>
        ${rows.length ? `<ol class="bbs-mini">${rows.map(([uid, ms]) => { const m = (s.today.msgs.find(x => x[0] === uid) || [0, 0])[1]; return `<li data-p="${esc(uid)}">${avatar(uid)}<span class="bbs-name">${esc(who(uid).name)}</span><span class="bbs-val" data-uid="${esc(uid)}" data-base="${ms}">${hms(ms)}</span><span class="bbs-val2">${nf(m)} msgs</span></li>`; }).join("")}</ol>` : '<div class="bbs-muted">Nobody yet today.</div>'}`;
    }

    /* ---- leaderboards ---- */
    const METRICS = [["time", "Call time"], ["msgs", "Messages"], ["mstreak", "Message streak"], ["first", "First message of the day"], ["talk", "Talking"], ["speech", "Longest speech"], ["long", "Longest session"], ["streak", "Streaks"], ["days", "Days in the call"], ["duos", "Best duos"], ["stream", "Screen sharing"], ["cam", "Camera"]], PERIODS = [["day", "Today"], ["week", "This week"], ["month", "This month"], ["all", "All time"]];
    const boardList = s => {   // the list for the metric and period picked
      const lb = s.lb || {}, t = s.today || {};
      if (ui.metric === "time") return { day: t.time, week: lb.week, month: lb.month, all: lb.time }[ui.period] || [];
      if (ui.metric === "msgs") return { day: t.msgs, week: lb.weekMsgs, month: lb.monthMsgs, all: lb.msgs }[ui.period] || [];
      if (ui.metric === "talk") return (s.talk || {})[ui.period] || [];
      if (ui.metric === "first") return (lb.first || {})[ui.period] || [];
      return lb[ui.metric] || [];
    };
    function liveAdd(s) {   // messages and talking seen here since the server counted them (in Discord only): {msgs, talk}
      const ok = u => !!people()[u], same = s.day === sday();
      const m = same && env.msgsAfter && s.msgMax ? env.msgsAfter(s.msgMax) : {}, tk = same && env.talkSince && s.talk && s.talk.at ? env.talkSince(s.talk.at) : {};
      const sp = env.speechNow ? env.speechNow() : {};
      for (const o of [m, tk, sp]) for (const u of Object.keys(o)) if (!ok(u)) delete o[u];
      return { msgs: m, talk: tk, sp };
    }
    const mdNow = () => (env.media ? env.media() : (ui.stats && ui.stats.md) || {}), mdOn = (metric, u) => { const f = mdNow()[u] || 0; return metric === "stream" ? !!(f & 1) : (f & 2) && !(f & 4); };
    function liveList(list, metric, s, la) {   // a leaderboard as it is right now: [uid, value now, the server's value, ...], biggest first
      const now = Date.now(), live = liveSet(), ref = s.proc || s.at, starts = new Map((s.inNow || []).map(x => [x[0], x[1]])), on = call().live;
      const out = list.map(x => {
        let v = x[1];
        if (metric === "time" && on && live.has(x[0])) v += Math.max(0, now - ref);
        if (metric === "long" && on && live.has(x[0]) && starts.get(x[0])) v = Math.max(v, now - starts.get(x[0]));
        if (metric === "msgs") v += la.msgs[x[0]] || 0;
        if (metric === "talk") v += la.talk[x[0]] || 0;
        if (metric === "speech" && (la.sp[x[0]] || 0) > v) v = la.sp[x[0]];   // (a speech going on right now, longer than their best)
        if ((metric === "stream" || metric === "cam") && on && live.has(x[0]) && mdOn(metric, x[0])) v += Math.max(0, now - ref);
        return [x[0], v, x[1], ...x.slice(2)];
      });
      const add = metric === "msgs" ? la.msgs : metric === "talk" ? la.talk : metric === "speech" ? la.sp : null;
      if ((metric === "stream" || metric === "cam") && on) { const has = new Set(list.map(x => x[0])); for (const u of live) if (!has.has(u) && people()[u] && mdOn(metric, u)) out.push([u, Math.max(0, now - ref), 0]); }   // (started today: shows right away)
      if (add) { const has = new Set(list.map(x => x[0])); for (const [u, v] of Object.entries(add)) if (!has.has(u) && v > 0) out.push([u, v, 0]); }
      return out.sort((a, b) => b[1] - a[1]);
    }
    function liveDuos(s) {   // [one, the other, time together now, the server's time, counting up], most first
      const now = Date.now(), live = liveSet(), fl = flagsNow(), ref = s.proc || s.at, on = call().live, both = (a, b) => on && live.has(a) && live.has(b) && !fl[a] && !fl[b];
      const q = s.quiet || 5 * MIN, L = Object.assign({}, s.tlastBy || {}); if (env.talkLasts) for (const [u, t] of Object.entries(env.talkLasts() || {})) if (t > (L[u] || 0)) L[u] = t;
      const anyone = "tlast" in s ? Math.max(s.tlast || 0, env.talkLast ? env.talkLast() || 0 : 0) + q : Infinity;   // (from a server before 0.8.7: anyone talking)
      const till = (a, b) => "tlastBy" in s ? Math.min(L[a] || 0, L[b] || 0) + q : anyone;   // (a duo counts up to 5 minutes after the quieter of the two last talked)
      return (s.duos || []).map(([a, b, ms]) => { const t = till(a, b), on2 = both(a, b); return [a, b, ms + (on2 ? Math.max(0, Math.min(now, t) - ref) : 0), ms, on2 && t > now]; }).sort((x, y) => y[2] - x[2]);
    }
    const duoRow = (d, i) => `<li class="bbs-duo${env.me && (d[0] === env.me() || d[1] === env.me()) ? " me" : ""}"><span class="bbs-rank">#${i + 1}</span><span class="bbs-duoav">${avatar(d[0])}${avatar(d[1])}</span><span class="bbs-name"><span data-p="${esc(d[0])}">${esc(who(d[0]).name)}</span> &amp; <span data-p="${esc(d[1])}">${esc(who(d[1]).name)}</span></span><span class="bbs-val${d[4] ? " bbs-up" : ""}" data-duo="${esc(d[0])}|${esc(d[1])}" data-dbase="${d[3]}">${hms(d[2])}</span></li>`;
    function trivia() {   // today's question: {q, opts, a (the right option), note}
      const s = ui.stats, day = sday(), saved = P.load("trivia", null); if (saved && saved.day === day && saved.q) return saved;
      if (!s) return null;
      let seed = [...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7); const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
      const shuffle = l => l.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), lb = s.lb || {}, nm = u => who(u).name;
      const pickPeople = (list, q, note) => { if (!list || list.length < 4) return null; const a = list[0][0], opts = shuffle([a, ...shuffle(list.slice(1, 8).map(x => x[0])).slice(0, 3)]); return { q, opts: opts.map(nm), a: opts.indexOf(a), note: note(list[0]) }; };
      const pickNum = (n, q, note, step) => { if (!(n > 0)) return null; const d = Math.max(1, step || Math.ceil(n * 0.15)), set = new Set([n]); let k = 1; while (set.size < 4) { set.add(rnd() < 0.5 ? n + d * k : Math.max(0, n - d * k)); k++; } const opts = shuffle([...set]); return { q, opts: opts.map(v => nf(v)), a: opts.indexOf(n), note }; };
      const Q = [
        () => pickPeople(lb.week, "Who has the most call time this week so far?", x => `${nm(x[0])}, with ${hms(x[1])}.`),
        () => pickPeople(lb.msgs, "Who has sent the most messages in the BAC GC, ever?", x => `${nm(x[0])}, with ${nf(x[1])}.`),
        () => pickPeople(lb.long, "Who has the longest session in the call, ever?", x => `${nm(x[0])}: ${hms(x[1])} without leaving.`),
        () => pickPeople(lb.streak, "Who has the longest streak going right now?", x => `${nm(x[0])}: ${x[1]} days in a row.`),
        () => pickPeople((s.talk || {}).all, "Who has talked the most in the call?", x => `${nm(x[0])}, with ${hms(x[1])} of talking.`),
        () => pickPeople(lb.monthMsgs, "Who has sent the most messages this month?", x => `${nm(x[0])}, with ${nf(x[1])}.`),
        () => s.rec && s.rec.peak ? pickNum(s.rec.peak.n, "What's the most people ever in the call at once?", `${s.rec.peak.n} people, ${when(s.rec.peak.at, true)}.`, 1) : null,
        () => { const c = call(); if (!c.start) return null; const n = Math.floor((Date.now() - c.start) / DAY); return pickNum(n, "How many whole days has the call been going?", `${nf(n)} days.`, Math.max(3, Math.round(n * 0.05))); },
        () => { const bp = bestPeriods(s); return bp.day ? (() => { const d = (s.heat || []).filter(x => x[1] > 0 && x[0] !== bp.day.day).slice(-12).map(x => x[0]); if (d.length < 3) return null; const opts = shuffle([bp.day.day, ...shuffle(d).slice(0, 3)]); return { q: "Which day had the most time in the call, everyone together?", opts: opts.map(dayName), a: opts.indexOf(bp.day.day), note: `${dayName(bp.day.day)}: ${hms(bp.day.pms)}.` }; })() : null; },
      ];
      for (const i of shuffle(Q.map((_, i) => i))) { const q = Q[i](); if (q && q.a >= 0) { const o = Object.assign({ day }, q); P.save("trivia", o); return o; } }
      return null;
    }
    function drawTrivia() {
      const box = $(".bbs-triv"); if (!box) return;
      const q = trivia(), st = P.load("triviaStats", { right: 0, played: 0, streak: 0 });
      $(".bbs-trivst").textContent = st.played ? `${st.right} right of ${st.played} · streak ${st.streak}` : "";
      if (!q) { box.innerHTML = '<div class="bbs-muted">No question yet today.</div>'; return; }
      box.innerHTML = `<p class="bbs-trivq">${esc(q.q)}</p><div class="bbs-trivo">${q.opts.map((o, i) => `<button class="bbs-btn${q.pick != null ? (i === q.a ? " right" : i === q.pick ? " wrong" : "") : ""}" data-triv="${i}"${q.pick != null ? " disabled" : ""}>${esc(o)}</button>`).join("")}</div>${q.pick != null ? `<p class="bbs-muted">${q.pick === q.a ? "Stumberr Approved. " : "Not this time. "}${esc(q.note || "")} A new one tomorrow.</p>` : '<p class="bbs-muted">One question a day, from the call\'s own numbers.</p>'}`;
    }
    function answerTrivia(i) {
      const q = trivia(); if (!q || q.pick != null) return; q.pick = i; P.save("trivia", q);
      const st = P.load("triviaStats", { right: 0, played: 0, streak: 0, last: null }), ok = i === q.a;
      st.played++; if (ok) { st.right++; st.streak = st.last === addDay(q.day, -1) || st.last === q.day ? st.streak + 1 : 1; } else st.streak = 0; st.last = q.day; P.save("triviaStats", st);
      if (ok && env.clip) env.clip("audio/stumberr-approved.mp3");   // (the trivia voice line from Keep the Call Alive)
      drawTrivia();
    }
    const WCOL = ["#5865f2", "#eb459e", "#f5c542", "#3ccf7e", "#f0506e", "#a97bf5", "#4fc3f7", "#ff8a3d", "#7fd8e8", "#c0ca33"];
    async function loadWheel() {   // every wheel, and the spins everyone sees (on the server's clock, so they start together)
      if (!env.key || !env.key()) { $(".bbs-wres").textContent = "The wheels are in BetterBAC, in Discord."; return; }
      const t0 = Date.now(), r = await api("/bb/wheel?key=" + env.key()).catch(() => ({ ok: false })); if (!r.ok) { $(".bbs-wres").textContent = (r.j && r.j.error) || "Couldn't reach the wheels."; return; }
      ui.wOff = r.j.now - (t0 + Date.now()) / 2; setWheels(r.j);
    }
    const curWheel = () => (ui.wheels || []).find(w => w.id === ui.wSel) || (ui.wheels || [])[0] || null;
    function setWheels(j) {
      const was = ui.wv, me = env.me ? env.me() : null; ui.wheels = j.wheels || []; ui.wv = j.v;
      if (!ui.wheels.some(w => w.id === ui.wSel)) ui.wSel = (ui.wheels[0] || {}).id;
      const w = curWheel(); if (!w) return;
      if (was !== j.v || ui.wDrawn !== ui.wSel) {
        ui.wDrawn = ui.wSel;
        $(".bbs-wtabs2").innerHTML = ui.wheels.map(x => `<button data-wsel="${x.id}" class="${x.id === ui.wSel ? "on" : ""}">${esc(x.name)}${x.locked ? " (locked)" : ""}${x.spin && Date.now() + (ui.wOff || 0) < x.spin.at + x.spin.dur ? " · spinning" : ""}</button>`).join("") + '<button data-wnewb>+ New wheel</button>';
        const owner = w.owner && w.owner === me, can = !w.locked || owner || (env.admin && env.admin()), tot = w.names.reduce((a, n) => a + n[1], 0);
        $(".bbs-wedit").hidden = !can;
        $(".bbs-wnames").innerHTML = w.names.length ? w.names.map(([n, wt], i) => `<span class="bbs-wn" style="--wc:${WCOL[i % WCOL.length]}">${esc(n)}<small>${tot ? Math.round(wt / tot * 100) : 0}%</small>${can ? `<a data-wwt="${i}|-1" title="Less likely">\u2212</a><b>${wt}</b><a data-wwt="${i}|1" title="More likely">+</a><a data-wrm="${i}" title="Remove">\u2715</a>` : `<b>${wt}</b>`}</span>`).join("") : '<div class="bbs-muted">No names yet.</div>';
        $(".bbs-wlocknote").textContent = can ? "" : `Only ${who(w.owner).name} can change or spin this wheel.`;
        $(".bbs-wown").innerHTML = owner ? `<div class="bbs-btns left"><input class="bbs-in" data-wren maxlength="40" value="${esc(w.name)}"><button class="bbs-btn" data-wrenb>Rename</button><label class="bbs-pcb"><input type="checkbox" data-wlock${w.locked ? " checked" : ""}> Only I can change and spin it</label><button class="bbs-btn" data-wdel>Delete this wheel</button></div>` : w.owner ? `<p class="bbs-muted">Made by ${esc(who(w.owner).name)}.</p>` : "";
      }
      const sp = w.spin; if (sp && ui.wSeen !== sp.id && Date.now() + (ui.wOff || 0) < sp.at + sp.dur) { ui.wSeen = sp.id; ui.wSaid = null; if (env.clip) env.clip("poly/sfx/vo-readysetgo.mp3"); }
      if (!ui.wRaf) { const f = () => { ui.wRaf = ui.page === "wheel" ? requestAnimationFrame(f) : 0; drawWheel(); }; ui.wRaf = requestAnimationFrame(f); }
    }
    function drawWheel() {
      const w = curWheel(), cv = $(".bbs-wheel"); if (!w || !cv) return;
      const now = Date.now() + (ui.wOff || 0), sp = w.spin, live = sp && now < sp.at + sp.dur + 4000, names = live ? sp.names : w.names, n = names.length, g = cv.getContext("2d"), R = 250, C = 260;
      const tot = names.reduce((a, x) => a + x[1], 0) || 1, starts = []; let acc = 0; for (const x of names) { starts.push(acc / tot * 360); acc += x[1]; }
      let ang = (ui.wRest || {})[w.id] || 0, done = false;
      if (live) { const span = names[sp.target][1] / tot * 360, final = sp.turns * 360 + (360 - (starts[sp.target] + (sp.pos ?? 0.5) * span)), p = Math.max(0, Math.min(1, (now - sp.at) / sp.dur)); ang = final * (1 - Math.pow(1 - p, 4)); done = p >= 1; }
      g.clearRect(0, 0, 520, 520);
      if (!n) { g.fillStyle = "rgba(255,255,255,.06)"; g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.fill(); }
      for (let i = 0; i < n; i++) {
        const a0 = (ang + starts[i] - 90) * Math.PI / 180, a1 = (ang + starts[i] + names[i][1] / tot * 360 - 90) * Math.PI / 180;
        g.beginPath(); g.moveTo(C, C); g.arc(C, C, R, a0, a1); g.closePath(); g.fillStyle = WCOL[i % WCOL.length]; g.fill();
        if (a1 - a0 < 0.06) continue;   // (too thin to write in)
        g.save(); g.translate(C, C); g.rotate((a0 + a1) / 2); g.fillStyle = "#fff"; g.font = `700 ${n > 24 ? 13 : n > 12 ? 16 : 20}px "gg sans","Segoe UI",sans-serif`; g.textAlign = "right"; g.textBaseline = "middle";
        g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 4; const s = names[i][0].length > 18 ? names[i][0].slice(0, 17) + "\u2026" : names[i][0]; g.fillText(s, R - 14, 0); g.restore();
      }
      g.beginPath(); g.arc(C, C, 26, 0, Math.PI * 2); g.fillStyle = "#1e1f22"; g.fill();
      const res = $(".bbs-wres"), me = env.me ? env.me() : null, can = !w.locked || (w.owner && w.owner === me) || (env.admin && env.admin()), spinning = sp && now >= sp.at - 3500 && now < sp.at + sp.dur;
      $(".bbs-wspin").disabled = !!spinning || w.names.length < 2 || !can;
      if (live) {
        if (now < sp.at) res.textContent = `${who(sp.by).name} is spinning ${w.name}\u2026`;
        else if (!done) res.textContent = "Spinning\u2026";
        else { (ui.wRest = ui.wRest || {})[w.id] = ang % 360; res.innerHTML = `It landed on <b>${esc(names[sp.target][0])}</b> <span class="bbs-muted">(spun by ${esc(who(sp.by).name)})</span>`; if (ui.wSaid !== sp.id) { ui.wSaid = sp.id; if (now - (sp.at + sp.dur) < 3000 && env.clip) env.clip("poly/sfx/vo-hooray.mp3"); } }
      } else if (!spinning) res.textContent = w.names.length < 2 ? (can ? "Add at least 2 names." : "") : "";
    }
    async function wheelAct(t) {
      ui.wTouch = Date.now();
      const w = curWheel(), id = w ? w.id : 1, post = (p, b) => api(p, Object.assign({ key: env.key(), id }, b)), done = r => { if (!r.ok) { if (env.toast) env.toast((r.j && r.j.error) || "Didn't work.", "error"); return; } if (r.j.wheels) { ui.wOff = r.j.now - Date.now(); ui.wv = null; setWheels(r.j); } };
      const sel = t.closest("[data-wsel]"); if (sel) { ui.wSel = +sel.dataset.wsel; ui.wv = null; $(".bbs-wnew").hidden = true; return setWheels({ wheels: ui.wheels, v: -1, now: Date.now() + (ui.wOff || 0) }); }
      if (t.closest("[data-wnewb]")) { const f = $(".bbs-wnew"); f.hidden = !f.hidden; if (!f.hidden) $("[data-wnname]").focus(); return; }
      if (t.closest("[data-wncreate]")) { const r = await api("/bb/wheel/new", { key: env.key(), name: $("[data-wnname]").value, locked: $("[data-wnlock]").checked }); if (r.ok) { $(".bbs-wnew").hidden = true; $("[data-wnname]").value = ""; const mine = (r.j.wheels || []).filter(x => x.owner === (env.me && env.me())).pop(); if (mine) ui.wSel = mine.id; } return done(r); }
      if (t.closest("[data-wspin]")) return done(await post("/bb/wheel/spin", {}));
      const rm = t.closest("[data-wrm]"); if (rm) return done(await post("/bb/wheel/names", { remove: +rm.dataset.wrm }));
      const wt = t.closest("[data-wwt]"); if (wt && w) { const [i, d] = wt.dataset.wwt.split("|").map(Number), cur = w.names[i] ? w.names[i][1] : 1, nx = d > 0 ? (cur < 1 ? Math.round((cur + 0.1) * 10) / 10 : cur + 1) : (cur <= 1 ? Math.max(0.1, Math.round((cur - 0.1) * 10) / 10) : cur - 1); return done(await post("/bb/wheel/names", { index: i, weight: nx })); }
      if (t.closest("[data-waddb]")) { const i = $("[data-wadd]"), ww = $("[data-waddw]"), v = i.value.trim(); if (!v) return i.focus(); const wgt = +ww.value || 1; i.value = ""; ww.value = 1; i.focus(); return done(await post("/bb/wheel/names", { add: [[v, wgt]] })); }
      if (t.closest("[data-wcall]")) { const have = new Set(((w && w.names) || []).map(x => x[0])), add = [...liveSet()].map(u => who(u).name).filter(x => x && !have.has(x)).map(x => [x, 1]); if (!add.length) return env.toast && env.toast("Everyone in the call is on the wheel already.", "info"); return done(await post("/bb/wheel/names", { add })); }
      if (t.closest("[data-wclear]")) { if (!confirm("Take every name off this wheel?")) return; return done(await post("/bb/wheel/names", { set: [] })); }
      if (t.closest("[data-wrenb]")) return done(await post("/bb/wheel/edit", { name: $("[data-wren]").value }));
      if (t.closest("[data-wdel]")) { if (!confirm("Delete this wheel for everyone?")) return; return done(await post("/bb/wheel/delete", {})); }
    }
    async function drawPolls() {
      const box = $(".bbs-polls"); if (!box) return;
      if (!env.key || !env.key()) { box.innerHTML = '<div class="bbs-muted">Polls are in BetterBAC, in Discord.</div>'; $(".bbs-pollnew").hidden = true; return; }
      const r = await api("/bb/polls?key=" + env.key()).catch(() => ({ ok: false }));
      if (!r.ok) { box.innerHTML = `<div class="bbs-muted">${esc((r.j && r.j.error) || "Couldn't load the polls. Trying again soon.")}</div>`; return; }
      const now = Date.now(), me = env.me ? env.me() : null, list = r.j.list || [], left = ms => { const m = Math.ceil(ms / 60e3); return m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : Math.floor(m / 1440) + "d " + Math.floor(m % 1440 / 60) + "h"; };
      const faces = l => l.length ? `<span class="bbs-pvoters">${l.slice(0, 10).map(u => `<span data-p="${esc(u)}" data-tip="${esc(who(u).name)}">${avatar(u, "sm")}</span>`).join("")}${l.length > 10 ? `<small>+${l.length - 10}</small>` : ""}</span>` : "";
      if (env.setPolls) env.setPolls(list.filter(p => now < p.ends && p.uid !== me && p.mine == null && !p.myAnswer).length);   // (the little number)
      box.innerHTML = list.length ? list.map(p => {
        const open = now < p.ends, text = p.kind === "text", tot = text ? (p.answers || []).length : p.counts.reduce((a, n) => a + n, 0), show = !open || (text ? !!p.myAnswer : p.mine != null);
        const head = `<div class="bbs-pollq">${esc(p.q)}</div><div class="bbs-muted bbs-pollby">Asked by ${avatar(p.uid, "sm")} <span data-p="${esc(p.uid)}">${esc(who(p.uid).name)}</span> · ${open ? left(p.ends - now) + " left" : "ended " + esc(when(p.ends, true))} · ${nf(tot)} ${text ? (tot === 1 ? "answer" : "answers") : tot === 1 ? "vote" : "votes"}${p.uid === me || r.j.admin ? ` · <a data-prm="${p.id}">remove</a>` : ""}</div>`;
        if (text) return `<div class="bbs-poll${open ? "" : " done"}">${head}${open ? `<div class="bbs-pans"><input class="bbs-in" data-pa="${p.id}" maxlength="200" placeholder="Your answer" value="${esc(p.myAnswer || "")}"><button class="bbs-btn go" data-pas="${p.id}">${p.myAnswer ? "Change" : "Send"}</button></div>` : ""}${show ? `<ol class="bbs-mini bbs-panswers">${(p.answers || []).map(([u, a]) => `<li>${avatar(u)}<span class="bbs-name"><span data-p="${esc(u)}">${esc(who(u).name)}</span><small>${esc(a)}</small></span></li>`).join("") || '<li class="bbs-muted">No answers yet.</li>'}</ol>` : `<p class="bbs-muted">Answer to see everyone's.</p>`}</div>`;
        return `<div class="bbs-poll${open ? "" : " done"}">${head}<div class="bbs-pollo">${p.opts.map((o, i) => { const pc = tot ? Math.round(p.counts[i] / tot * 100) : 0; return `<div class="bbs-pollrow"><button class="bbs-pollb${p.mine === i ? " mine" : ""}" data-pv="${p.id}|${i}"${open ? "" : " disabled"}>${show ? `<i style="width:${pc}%"></i>` : ""}<span>${esc(o)}${p.mine === i ? " \u2713" : ""}</span>${show ? `<b>${pc}% · ${nf(p.counts[i])}</b>` : ""}</button>${show ? faces(p.voters[i] || []) : ""}</div>`; }).join("")}</div></div>`;
      }).join("") : '<div class="bbs-muted">No polls yet. Ask the first one below.</div>';
    }
    async function pollAct(t) {
      const v = t.closest("[data-pv]"), rm = t.closest("[data-prm]"), nw = t.closest("[data-pnew]"), kd = t.closest("[data-pkind]"), as = t.closest("[data-pas]");
      if (kd) { for (const b of $$("[data-pkind]")) b.classList.toggle("on", b === kd); const tx = kd.dataset.pkind === "text"; $(".bbs-pollopts").hidden = tx; $(".bbs-ptextnote").hidden = !tx; return; }
      if (v && !v.disabled) { const [id, opt] = v.dataset.pv.split("|"); const r = await api("/bb/polls/vote", { key: env.key(), id: +id, opt: +opt }); if (!r.ok && env.toast) env.toast((r.j && r.j.error) || "Couldn't vote.", "error"); return drawPolls(); }
      if (as) { const inp = $(`[data-pa="${as.dataset.pas}"]`), r = await api("/bb/polls/answer", { key: env.key(), id: +as.dataset.pas, text: inp ? inp.value : "" }); if (!r.ok && env.toast) env.toast((r.j && r.j.error) || "Couldn't send it.", "error"); return drawPolls(); }
      if (rm) { if (!confirm("Remove this poll?")) return; await api("/bb/polls/remove", { key: env.key(), id: +rm.dataset.prm }); return drawPolls(); }
      if (nw) {
        const kind = ($(".bbs-pkind .on") || {}).dataset ? $(".bbs-pkind .on").dataset.pkind : "choice", q = $("[data-pq]").value, opts = $$("[data-po]").map(i => i.value), minutes = Math.round(+$("[data-pn]").value * +$("[data-pu]").value), note = $(".bbs-pnote");
        if (!(minutes >= 5)) { note.textContent = "Give it at least 5 minutes."; return; }
        const r = await api("/bb/polls/new", { key: env.key(), kind, q, opts, minutes });
        if (!r.ok) { note.textContent = (r.j && r.j.error) || "Couldn't post it."; return; }
        note.textContent = "Posted."; $("[data-pq]").value = ""; for (const i of $$("[data-po]")) i.value = ""; return drawPolls();
      }
    }
    function drawBuddies() {
      const s = ui.stats; if (!s) return;
      const dl = liveDuos(s).slice(0, 15); $(".bbs-duos").innerHTML = dl.length ? dl.map(duoRow).join("") : '<li class="bbs-muted">Nobody\'s been counted together yet.</li>';
      const me = env.me ? env.me() : null, ppl = people(), uid = ui.bUid || (me && ppl[me] ? me : Object.keys(ppl)[0]); if (!uid) return;
      $(".bbs-bpick").innerHTML = `<select class="bbs-sel" data-bpick>${Object.keys(ppl).sort((a, b) => who(a).name.localeCompare(who(b).name)).map(u => `<option value="${esc(u)}"${u === uid ? " selected" : ""}>${esc(who(u).name)}${u === me ? " (you)" : ""}</option>`).join("")}</select>`;
      const c = (ui.bCache = ui.bCache || {})[uid], show = d => {
        const live = liveSet(), tot = d.tms || 0, list = d.buddies || [];
        $(".bbs-bud").innerHTML = list.length ? `<p class="bbs-muted bbs-budnote">${esc(who(uid).name)}'s most time in the call with each person, both unmuted and undeafened, and how much of ${uid === me ? "your" : "their"} call time that is.</p><ol class="bbs-mini">${list.map(([u, ms], i) => `<li data-p="${esc(u)}"><span class="bbs-rank">#${i + 1}</span>${avatar(u)}<span class="bbs-name">${esc(who(u).name)}${live.has(u) && live.has(uid) ? ' <small class="bbs-muted">· in the call together now</small>' : ""}</span><span class="bbs-val2">${tot ? Math.floor(ms / tot * 100) + "%" : ""}</span><span class="bbs-val">${hms(ms)}</span></li>`).join("")}</ol>` : `<div class="bbs-muted">No call buddies counted for ${esc(who(uid).name)} yet.</div>`;
      };
      if (c && Date.now() - c.at < 60e3) return show(c.d);
      api("/bb/person?uid=" + uid).then(r => { if (!r.ok) return; ui.bCache[uid] = { at: Date.now(), d: r.j }; if (ui.page === "buddies" && (ui.bUid || uid) === uid) show(r.j); }).catch(() => {});
    }
    function listFor(s, metric, period) {   // a leaderboard's list, as on the Leaderboards page
      const lb = s.lb || {}, td = s.today || {};
      if (metric === "time") return { day: td.time, week: lb.week, month: lb.month, all: lb.time }[period] || [];
      if (metric === "msgs") return { day: td.msgs, week: lb.weekMsgs, month: lb.monthMsgs, all: lb.msgs }[period] || [];
      if (metric === "talk") return (s.talk || {})[period] || [];
      if (metric === "first") return (lb.first || {})[period] || [];
      return lb[metric] || [];
    }
    function placesHtml(uid) {   // where someone is on every leaderboard, right now
      const s = ui.stats; if (!s) return "";
      const la = liveAdd(s), PER = [["day", "Today"], ["week", "This week"], ["month", "This month"], ["all", "All time"]], rows = [];
      for (const [m, label] of METRICS) {
        if (m === "duos") { const dl = liveDuos(s), i = dl.findIndex(d => d[0] === uid || d[1] === uid); if (i >= 0) { const d = dl[i]; rows.push(`<div class="bbs-place"><span>${esc(label)}</span><span class="bbs-chips"><span data-goboard="duos|">#${i + 1} with ${esc(who(d[0] === uid ? d[1] : d[0]).name)}</span></span></div>`); } continue; }
        const pers = ["time", "msgs", "talk", "first"].includes(m) ? PER : [["", ""]], chips = [];
        for (const [p, pl] of pers) { const ll = liveList(listFor(s, m, p || "all"), m, s, la), i = ll.findIndex(x => x[0] === uid); if (i >= 0) chips.push(`<span data-goboard="${m}|${p}">${pl ? esc(pl) + " " : ""}<b>#${i + 1}</b></span>`); }
        if (chips.length) rows.push(`<div class="bbs-place"><span>${esc(label)}</span><span class="bbs-chips">${chips.join("")}</span></div>`);
      }
      return rows.length ? `<h3>Leaderboards</h3><div class="bbs-places">${rows.join("")}</div>` : "";
    }
    const lbSig = ll => ui.metric + "|" + ui.period + "|" + ll.slice(0, 50).map(x => x[0]).join(",");
    function drawBoard() {
      $(".bbs-metric").innerHTML = METRICS.map(([k, l]) => `<button data-metric="${k}" class="${k === ui.metric ? "on" : ""}">${l}</button>`).join("");
      const byPeriod = ui.metric === "time" || ui.metric === "msgs" || ui.metric === "talk" || ui.metric === "first";
      $(".bbs-period").hidden = !byPeriod;
      $(".bbs-period").innerHTML = PERIODS.map(([k, l]) => `<button data-period="${k}" class="${k === ui.period ? "on" : ""}">${l}</button>`).join("");
      const ol = $(".bbs-lb"), s = ui.stats, sum = $(".bbs-lbsum");
      if (!s) { ol.innerHTML = '<li class="bbs-muted">Couldn\'t reach the BAC server. Trying again soon.</li>'; sum.innerHTML = ""; return; }
      if (ui.metric === "duos") { const dl = liveDuos(s); ui.lbSig = "duos|" + dl.slice(0, 50).map(d => d[0] + "&" + d[1]).join(","); sum.innerHTML = '<p class="bbs-muted bbs-talknote">The most time in the call together, both unmuted and undeafened (counted since BetterBAC 0.5.4). Since 0.8.7 it only counts while both of them have talked in the last 5 minutes.</p>'; ol.innerHTML = dl.length ? dl.slice(0, 50).map(duoRow).join("") : '<li class="bbs-muted">Nobody\'s been counted together yet.</li>'; return; }
      const la = liveAdd(s), list = liveList(boardList(s), ui.metric, s, la), tot = (s.tot || {})[ui.period];   // everyone together, for the period
      ui.lbSig = lbSig(list);
      const pAvg = (() => {   // everyone's time ÷ the time BetterBAC watched, over the period's days
        const t = sday(), from = ui.period === "day" ? t : ui.period === "week" ? addDay(t, -new Date(t + "T12:00:00Z").getUTCDay()) : ui.period === "month" ? t.slice(0, 8) + "01" : "";
        const rows = (s.heat || []).filter(x => x[0] >= from && x[0] <= t && x[0] >= HIST_START); return avgText(rows.reduce((a, x) => a + (x[1] || 0), 0), rows.reduce((a, x) => a + (x[4] || 0), 0));
      })();
      sum.innerHTML = byPeriod && tot ? `<div class="bbs-chips"><span><b data-tot="${ui.period}" data-base="${tot[0]}">${hms(tot[0])}</b> in the call, everyone together</span><span><b data-lvm="${tot[1]}">${nf(tot[1] + Object.values(la.msgs).reduce((a, v) => a + v, 0))}</b> messages</span><span><b>${nf(tot[2] || 0)}</b> ${tot[2] === 1 ? "person" : "people"} in the call</span>${pAvg ? `<span>${pAvg.replace(/^average ([\d.,]+)/, "average <b>$1</b>")}</span>` : ""}</div>` : "";
      if (ui.metric === "stream") sum.innerHTML = '<p class="bbs-muted bbs-talknote">Time screen sharing in the call. Counted since BetterBAC 0.6.5.</p>';
      if (ui.metric === "cam") sum.innerHTML = '<p class="bbs-muted bbs-talknote">Time with a camera on in the call. Counted since BetterBAC 0.6.5. A camera showing the same picture for a minute (frozen, covered or pointed at a wall) doesn\'t count, even when grain or flickering light changes it a little: BetterBAC checks a tiny thumbnail on the screen of someone in the call, and nothing of it leaves their computer.</p>';
      if (ui.metric === "speech") sum.innerHTML = '<p class="bbs-muted bbs-talknote">Each person\'s longest stretch of talking, where every pause is under 2 seconds. Counted since BetterBAC 0.5.7. Soundboard sounds don\'t count, and neither does a ring that stays on for 5 minutes straight (like white noise or music in a mic), though the talking before it still does.</p>' + (env.mySpeech ? '<div class="bbs-chips"><span>Your speech right now: <b data-myspeech>not talking</b></span></div>' : "");
      if (ui.metric === "mstreak") sum.innerHTML = '<p class="bbs-muted bbs-talknote">Days in a row with at least one message in the BAC GC (New York days), counted since BetterBAC started counting messages. A streak leaves the board after a whole day with no message.</p>';
      if (ui.metric === "first") sum.innerHTML = ui.period === "day" ? '<p class="bbs-muted bbs-talknote">Who sent the GC\'s first message after midnight today (New York time).</p>' : '<p class="bbs-muted bbs-talknote">How many days each person sent the GC\'s first message after midnight (New York time), counted since BetterBAC started counting messages. If someone who isn\'t on the leaderboards sent it, nobody gets that day.</p>';
      if (ui.metric === "talk") sum.innerHTML = '<p class="bbs-muted bbs-talknote">Time actually talking: Discord\'s green speaking ring, counted while someone with BetterBAC 0.5.4 or newer is in the call. Only when the ring is on, never what anyone says.</p>';
      if (!list.length) { ol.innerHTML = `<li class="bbs-muted">${ui.metric === "talk" ? "Nobody's been counted talking yet." : ui.metric === "speech" ? "No speeches counted yet." : ui.metric === "stream" ? "Nobody's been counted screen sharing yet." : ui.metric === "cam" ? "Nobody's been counted with a camera on yet." : ui.metric === "mstreak" ? "No message streaks yet." : ui.metric === "first" ? (ui.period === "day" ? "Nobody has sent a message since midnight yet." : "No first messages counted yet.") : "Nothing here yet."}</li>`; return; }
      const timeBoard = ui.metric === "time" || ui.metric === "long", me = env.me ? env.me() : null;
      const nyTime = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }), days = v => nf(v) + (v === 1 ? " day" : " days");
      const fmt = { msgs: v => nf(v) + " msgs", streak: days, mstreak: days, days, first: ui.period === "day" ? v => nyTime.format(v) + " ET" : days }[ui.metric] || (v => hms(v));
      const fl = ui.flash && ui.flash.until > Date.now() ? ui.flash.uid : null;
      ol.innerHTML = list.slice(0, 50).map((x, i) => `<li data-p="${esc(x[0])}" class="${x[0] === me ? "me" : ""}${x[0] === fl ? " flash" : ""}"><span class="bbs-rank">#${i + 1}</span>${avatar(x[0])}<span class="bbs-name">${esc(who(x[0]).name)}${who(x[0]).plugin ? '<i class="bbs-has" data-tip="Active BetterBAC User"></i>' : ""}<span class="bbs-bl">${badgeHtml(badgesOf(person(x[0])).filter(b => b[1] !== "b").slice(0, 3))}</span></span><span class="bbs-val"${timeBoard ? ` data-uid="${esc(x[0])}" data-base="${x[2]}" data-kind="${ui.metric}"` : ["msgs", "talk", "speech", "stream", "cam"].includes(ui.metric) ? ` data-lvu="${esc(x[0])}"` : ""}>${fmt(x[1])}</span></li>`).join("");
      tickTimes(Date.now());
    }
    function tickTimes(now) {   // call time keeps counting for whoever's in the call: the server's number + the time since it was counted
      const s = ui.stats; if (!s || !call().live) { for (const el of $$("[data-base].bbs-up")) el.classList.remove("bbs-up"); return; }
      const live = liveSet(), ref = s.proc || s.at, starts = new Map((s.inNow || []).map(x => [x[0], x[1]]));
      for (const el of $$("[data-base]")) {
        const uid = el.dataset.uid, st = uid && starts.get(uid), up = uid ? live.has(uid) && (el.dataset.kind !== "long" || (st && now - st >= +el.dataset.base)) : false;
        if (el.classList.contains("bbs-up") !== up) el.classList.toggle("bbs-up", up);   // (going up right now: it glows)
        if (uid && !live.has(uid)) continue;
        let v = +el.dataset.base + Math.max(0, now - ref);
        if (el.dataset.kind === "long") { const st = starts.get(uid); v = st ? Math.max(+el.dataset.base, now - st) : +el.dataset.base; }
        if (el.dataset.live === "pms" || el.dataset.tot) continue;
        const t = hms(v); if (el.textContent !== t) el.textContent = t;
      }
      for (const el of $$("[data-tot]")) el.textContent = hms(+el.dataset.base + live.size * Math.max(0, now - ref));
      const pms = $('[data-live="pms"]'); if (pms) { const h = s.heat.find(x => x[0] === sday()); pms.textContent = hms((h ? h[1] : 0) + live.size * Math.max(0, now - ref)); }
      for (const el of $$(".bbs-sess[data-start]")) { const st = +el.dataset.start; if (st) el.textContent = "in for " + hms(now - st); }
    }

    /* ---- the year: a square for every day, darker = more time in the call ---- */
    function heatGrid(values, year, fmt, onDay, color, from) {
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
          html += `<i data-day="${key}" class="${key === today ? "t" : ""}${key > today || (from && key < from) ? " f" : ""}" style="${lv ? `background:rgba(${r},${g},${b},${[0, .3, .5, .75, 1][lv]})` : ""}" data-tip="${esc(dayName(key))}${v ? " · " + esc(fmt(v, key)) : key > today ? "" : " · nothing"}"></i>`;
        }
        html += "</div>";
      }
      const el = document.createElement("div"); el.innerHTML = html + `</div><div class="bbs-hm-months">${months}</div></div>`;
      el.firstElementChild.style.setProperty("--cols", el.querySelectorAll(".bbs-hm-col").length);   // the squares share the width, so it always fits
      el.addEventListener("click", e => { const c = e.target.closest("[data-day]"); if (c) onDay(c.dataset.day); });
      return el;
    }
    /* ---- hall of fame, milestones, activity ---- */
    const avgPeople = (pms, covered) => covered > 60e3 ? Math.floor(pms / covered * 10) / 10 : null;   // everyone's time ÷ the time BetterBAC watched (never rounds up)
    const avgText = (pms, covered) => { const a = avgPeople(pms, covered); return a === null ? "" : `average ${a.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${a === 1 ? "person" : "people"} in the call`; };
    function bestPeriods(s) {   // the most active day, week (Sunday to Saturday) and month, by everyone's time together
      const h = (s.heat || []).filter(x => x[0] >= HIST_START && x[1] > 0), wk = new Map(), mo = new Map(); let day = null;
      for (const x of h) {
        if (!day || x[1] > day[1]) day = x;
        const w = addDay(x[0], -dow(x[0])), a = wk.get(w) || [w, 0, 0, 0]; a[1] += x[1]; a[2] += x[4]; a[3] += x[3]; wk.set(w, a);
        const k = x[0].slice(0, 7), b = mo.get(k) || [k, 0, 0, 0]; b[1] += x[1]; b[2] += x[4]; b[3] += x[3]; mo.set(k, b);
      }
      const top = m => m.size > 1 ? [...m.values()].reduce((a, v) => !a || v[1] > a[1] ? v : a, null) : null;
      if (h.length < 2) day = null;
      return { day: day && { day: day[0], pms: day[1], covered: day[4], msgs: day[3] }, week: (w => w && { from: w[0], pms: w[1], covered: w[2], msgs: w[3] })(top(wk)), month: (m => m && { month: m[0], pms: m[1], covered: m[2], msgs: m[3] })(top(mo)) };
    }
    function fameItems() {   // the Records card's items, with what's happening right now: [title, value, people, note, peak, calendar, still going, counting base]
      const s = ui.stats, r = s.rec || {}, items = [], now = Date.now(), on = call().live, live = on ? liveSet() : new Set(), ref = s.proc || s.at, lp = on ? live.size * Math.max(0, now - ref) : 0, td = sday();
      const heat = (s.heat || []).map(x => x[0] === td && on ? [x[0], x[1] + lp, x[2], x[3], x[4] + Math.max(0, now - ref)] : x), bp = bestPeriods({ heat });
      const inc = (from, to) => from <= td && td <= to, base = v => (on ? v - lp : null);
      if (bp.day) items.push(["Most active day", hms(bp.day.pms), [], [bp.day.day === td ? "Today" : dayName(bp.day.day), avgText(bp.day.pms, bp.day.covered)].filter(Boolean).join(" · "), null, "day:" + bp.day.day, null, bp.day.day === td ? base(bp.day.pms) : null]);
      if (bp.week) { const f = clampDay(bp.week.from), e = clampDay(addDay(bp.week.from, 6)); items.push(["Most active week", hms(bp.week.pms), [], [`${shortDay(f)}${f === e ? "" : " – " + shortDay(e)}, ${e.slice(0, 4)}`, avgText(bp.week.pms, bp.week.covered)].filter(Boolean).join(" · "), null, "week:" + f, null, inc(bp.week.from, addDay(bp.week.from, 6)) ? base(bp.week.pms) : null]); }
      if (bp.month) items.push(["Most active month", hms(bp.month.pms), [], [monthName(bp.month.month), avgText(bp.month.pms, bp.month.covered)].filter(Boolean).join(" · "), null, "month:" + bp.month.month + "-01", null, td.slice(0, 7) === bp.month.month ? base(bp.month.pms) : null]);
      if (r.long) items.push(["Longest session", hms(r.long.ms), [r.long.uid], (r.long.end ? "" : "still going · ") + "started " + when(r.long.start, true), null, null, r.long.end ? null : r.long]);   // (still going: it keeps counting, like the other call times)
      const pkNow = live.size > (r.peak ? r.peak.n : 0);
      if (pkNow) items.push(["Most people at once", live.size + " people", [...live], "right now · click to see who", "live"]);
      else if (r.peak) items.push(["Most people at once", r.peak.n + " people", r.peak.list, when(r.peak.at, true) + " · click to see who", "rec"]);
      const la = liveAdd(s), tm = new Map(((s.today && s.today.msgs) || []).map(x => [x[0], x[1]])); for (const [u, n] of Object.entries(la.msgs)) tm.set(u, (tm.get(u) || 0) + n);
      let mt = null; for (const [u, n] of tm) if (!mt || n > mt[1]) mt = [u, n];
      const mNow = mt && mt[1] > (r.msgDay ? r.msgDay.n : 0);
      if (mNow) items.push(["Most messages in one day", nf(mt[1]), [mt[0]], "Today · still counting"]);
      else if (r.msgDay) items.push(["Most messages in one day", nf(r.msgDay.n), [r.msgDay.uid], dayName(r.msgDay.day)]);
      const spl = liveList((s.lb || {}).speech || [], "speech", s, la)[0], spLive = spl && spl[1] > spl[2];   // the longest speech ever (still going: it counts up here)
      if (spl) items.push(["Longest speech", hms(spl[1]), [spl[0]], spLive ? "going on right now" : (spl[3] ? "started " + when(spl[3], true) : "")]);
      return { items, sig: JSON.stringify([bp.day && bp.day.day, bp.week && bp.week.from, bp.month && bp.month.month, pkNow ? [...live].sort() : 0, mNow ? mt : 0, spl ? [spl[0], spLive ? Math.floor(spl[1] / 1000) : spl[1]] : 0]) };
    }
    function drawFame() {
      const s = ui.stats, box = $(".bbs-fame"); if (!s) return;
      const fi = fameItems(), items = fi.items; ui.fameSig = fi.sig;
      const st = Object.entries(people()).filter(([, p]) => p.st > 0), top = Math.max(0, ...st.map(([, p]) => p.st)), tied = st.filter(([, p]) => p.st === top).map(([u]) => u);
      if (top && tied.length <= 5) items.push(["Longest streak", top + (top === 1 ? " day" : " days"), tied, tied.length > 1 ? "days in a row in the call (tied)" : "days in a row in the call"]);   // (while more than 5 share it, it isn't shown: that'd be everyone)
      box.innerHTML = items.length ? items.map(([t, v, list, note, peak, hgo, going, tb]) => `<div class="bbs-fame-i${peak || hgo ? " bbs-peak" : ""}"${peak ? ` data-peak="${peak}" data-tip="Click to see who was in"` : hgo ? ` data-hgo="${hgo}" data-tip="See it in the calendar"` : ""}><div class="bbs-muted">${esc(t)}</div><b class="bbs-fame-v"${going ? ` data-base="${+going.ms || 0}" data-uid="${esc(going.uid)}" data-kind="long"` : tb != null ? ` data-tot="1" data-base="${tb}"` : ""}>${esc(v)}</b><div class="bbs-fame-who">${(peak ? list.slice(0, 6) : list).map(uid => `<span data-p="${esc(uid)}">${avatar(uid, "sm")}${esc(who(uid).name)}</span>`).join("")}${peak && list.length > 6 ? `<span>+${list.length - 6} more</span>` : ""}</div><div class="bbs-muted">${esc(note)}</div></div>`).join("") : '<div class="bbs-muted">Nothing yet.</div>';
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
      if (kind === "msgs") return `${n} passed ${nf(d.n)} messages`;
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
      const L = [["BAC site", ""], ["Tracker", "tracker.html"], ["Live tracker", "live.html"], ["Keep the Call Alive", "call.html"], ["BACopoly", "bacopoly.html"], ["BACLife", "life.html"], ["BACemon", "bacemon.html"], ["BetterBAC page", "betterbac.html"]];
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

    /* ---- achievements: the badges, what each takes, how far along you are (no "how many have it" numbers yet: not everyone has BetterBAC) ---- */
    const meP = () => { const me = env.me ? env.me() : null; return me && people()[me] ? person(me) : null; };
    const achShare = b => {   // [people who have it, out of how many]: call things out of everyone who's been in the call, messages out of everyone who's sent one
      const all = Object.keys(people()).map(person), base = all.filter(p => b[1] === "m" ? p.ms > 0 : p.t > 0);
      return [base.filter(p => { try { return b[4](p); } catch (e) { return false; } }).length, base.length];
    };
    const pct = (n, of) => of ? Math.floor(n / of * 100) + "%" : "";
    const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
    function progOf(uid) {   // [{name, tier (-1: not yet), color, value, next, frac}]
      const s = ui.stats, p = people()[uid]; if (!s || !p) return [];
      return PROG.map(([f, name, steps, val, fmt]) => {
        const v = val(p, s, uid) || 0, i = steps.filter(x => v >= x).length - 1, nx = steps[i + 1], lo = i >= 0 ? steps[i] : 0;
        return { f, name, tier: i, tn: i >= 0 ? TIERS[i][0] : "Not yet", color: i >= 0 ? TIERS[i][1] : "#4e5058", v, vt: fmt(v), next: nx, nt: nx ? fmt(nx) : null, frac: nx ? Math.max(0, Math.min(1, (v - lo) / (nx - lo))) : 1, max: steps.length };
      });
    }
    const progHtml = (uid, small) => progOf(uid).map(b => `<div class="bbs-pb${small ? " sm" : ""}${b.tier >= 7 ? " shine" : ""}" style="--pc:${b.color}" data-tip="${esc(b.name)}: ${esc(b.tn)}${b.tier >= 0 ? ` (tier ${b.tier + 1} of ${b.max})` : ""}. ${esc(b.vt)}${b.nt ? ` · next at ${esc(b.nt)}` : " · the top tier"}"><div class="bbs-pbi"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" class="bg"/><circle cx="18" cy="18" r="16" class="fg" stroke-dasharray="${(b.frac * 100.5).toFixed(1)} 100.5"/></svg><b>${b.tier >= 0 ? ROMAN[b.tier] : "–"}</b></div>${small ? "" : `<div class="bbs-pbt"><b>${esc(b.name)}</b><span>${esc(b.tn)}${b.tier >= 0 ? ` · tier ${b.tier + 1} of ${b.max}` : ""}</span><small>${esc(b.vt)}${b.nt ? ` · next: ${esc(b.nt)}` : " · top tier"}</small></div>`}</div>`).join("");
    function drawProg() {
      const box = $(".bbs-prog"); if (!box || !ui.stats) return;
      const me = env.me ? env.me() : null;
      box.innerHTML = me && people()[me] ? progHtml(me) : '<div class="bbs-muted">Once you\'ve been in the call, your badges show here. Everyone\'s are on their profiles.</div>';
    }
    function drawAch() {
      drawProg();
      const box = $(".bbs-ach"); if (!ui.stats) return;
      const me = meP();
      box.innerHTML = (me ? "" : '<div class="bbs-muted bbs-hint">Click one to see what it takes and who has it.</div>') + ACH_FAMILIES.map(([f, name, val, say]) => `<div class="bbs-achf"><h3>${esc(name)}</h3><div class="bbs-achl">${BADGES.filter(b => b[1] === f).map(b => {
        const got = me && b[4](me), v = me ? val(me) : 0, w = me ? Math.min(100, Math.floor(v / b[5] * 100)) : 0;
        const [hn, hof] = achShare(b);
        return `<button class="bbs-acht f-${f}${got ? " got" : ""}" data-ach="${esc(b[0])}" data-tip="${esc(b[3])}"><b>${esc(b[2])}</b><em class="bbs-pct">${hof ? pct(hn, hof) + " have it" : ""}</em>${me ? `<i class="bbs-achbar"><i style="width:${w}%"></i></i><small>${got ? "Earned" : f === "c" ? "Not yet" : esc(say(Math.min(v, b[5]))) + " of " + esc(say(b[5]))}</small>` : ""}</button>`; }).join("")}</div></div>`).join("");
    }
    function openAch(id) {
      const b = BADGES.find(x => x[0] === id); if (!b) return;
      const fam = ACH_FAMILIES.find(f => f[0] === b[1]), me = meP();
      const has = Object.keys(people()).map(person).filter(p => { try { return b[4](p); } catch (e) { return false; } });
      if (fam) has.sort((x, y) => fam[2](y) - fam[2](x));
      const mine = me ? (b[4](me) ? "You have it." : fam ? `You: ${fam[3](fam[2](me))} of ${fam[3](b[5])}.` : "You don't have it yet.") : "";
      const [hn, hof] = achShare(b), share = b[1] !== "b" && hof ? `${pct(hn, hof)} of the ${nf(hof)} people who've ${b[1] === "m" ? "sent a message in the GC" : "been in the call"} have it.` : "";
      modal(`<h2>${esc(b[2])}</h2><div class="bbs-muted">${esc(fam ? fam[1] : "BetterBAC")} · ${esc(b[3])}</div>
        ${me && fam && !b[4](me) ? `<div class="bbs-achbar big"><i style="width:${Math.min(100, Math.floor(fam[2](me) / b[5] * 100))}%"></i></div>` : ""}${mine ? `<p>${esc(mine)}</p>` : ""}${share ? `<p class="bbs-muted">${esc(share)}</p>` : ""}
        <h3>Who has it${has.length ? ` (${has.length})` : ""}</h3>${has.length ? `<ol class="bbs-mini">${has.map(p => `<li data-p="${esc(p.uid)}">${avatar(p.uid)}<span class="bbs-name">${esc(who(p.uid).name)}</span><span class="bbs-val2">${fam && fam[0] !== "c" ? esc(fam[3](fam[2](p))) : ""}</span></li>`).join("")}</ol>` : '<div class="bbs-muted">Nobody yet.</div>'}`);
    }

    /* ---- history: every tracked day, week, month and year, from January 1, 2027 ---- */
    const HIST_START = "2027-01-01";
    const monthName = ym => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" }); };
    const shortDay = d => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd, 12)).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }); };
    const dow = d => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd)).getUTCDay(); };
    const clampDay = d => { const t = sday(); return d < HIST_START ? HIST_START : d > t ? t : d; };
    function period() {   // [from, to, label] of what's picked
      const t = sday(), d = ui.hsel;
      if (ui.hmode === "week") { const a = addDay(d, -dow(d)), b = addDay(a, 6), f = clampDay(a), e = clampDay(b); return [f, e, `Week of ${shortDay(f)}${f === e ? "" : " – " + shortDay(e)}, ${e.slice(0, 4)}`]; }
      if (ui.hmode === "month") { const [y, m] = ui.hmonth.split("-").map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return [clampDay(ui.hmonth + "-01"), clampDay(`${ui.hmonth}-${p2(last)}`), monthName(ui.hmonth)]; }
      if (ui.hmode === "year") { const y = d.slice(0, 4); return [clampDay(y + "-01-01"), clampDay(y + "-12-31"), y]; }
      return [d, d, dayName(d, true) + (d === t ? " (today)" : "")];
    }
    function drawHist() {
      const s = ui.stats, box = $(".bbs-hist"); if (!s) return;
      const t = sday(); if (!ui.hsel) ui.hsel = clampDay(t); if (!ui.hmonth) ui.hmonth = ui.hsel.slice(0, 7);
      const vals = new Map(s.heat.map(h => [h[0], h[1]])), covOf = new Map(s.heat.map(h => [h[0], h[4] || 0]));
      const nav = (label, prev, next) => `<div class="bbs-hnav"><button class="bbs-btn sm" data-hnav="-1"${prev ? "" : " disabled"} aria-label="Back">‹</button><b>${esc(label)}</b><button class="bbs-btn sm" data-hnav="1"${next ? "" : " disabled"} aria-label="Next">›</button></div>`;
      let html = `<div class="bbs-histbar"><div class="bbs-tabs">${[["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"]].map(([k, l]) => `<button data-hmode="${k}" class="${k === ui.hmode ? "on" : ""}">${l}</button>`).join("")}</div>`;
      if (ui.hmode === "year") {
        const y = +ui.hsel.slice(0, 4);
        box.innerHTML = html + nav(String(y), y > +HIST_START.slice(0, 4), y < +t.slice(0, 4)) + "</div>";
        const covBy = new Map((s.heat || []).map(x => [x[0], x[4] || 0]));
        box.appendChild(heatGrid(vals, y, (v, day) => hms(v) + " in the call, everyone together" + (avgText(v, covBy.get(day) || 0) ? " · " + avgText(v, covBy.get(day)) : ""), day => { if (day < HIST_START || day > t) return; ui.hmode = "day"; ui.hsel = day; ui.hmonth = day.slice(0, 7); drawHist(); }, "#5865F2", HIST_START));
      } else {
        const [y, m] = ui.hmonth.split("-").map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
        const keys = Array.from({ length: n }, (_, i) => `${ui.hmonth}-${p2(i + 1)}`), max = Math.max(1, ...keys.map(k => vals.get(k) || 0)), [pf, pt] = period();
        let g = '<div class="bbs-cal"><div class="bbs-calh">' + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<span>${d}</span>`).join("") + '</div><div class="bbs-calg">' + '<i class="x"></i>'.repeat(lead);
        for (const k of keys) {
          const v = vals.get(k) || 0, off = k < HIST_START || k > t, lv = v && !off ? [0, .22, .4, .62, .85][Math.min(4, 1 + Math.floor(v / max * 3.999))] : 0, on = ui.hmode !== "month" && k >= pf && k <= pt;
          g += `<button data-hday="${k}" class="${off ? "off" : ""}${k === t ? " t" : ""}${on ? " on" : ""}"${off ? " disabled" : ""} style="${lv ? `background:rgba(88,101,242,${lv})` : ""}" data-tip="${esc(dayName(k))}${off ? (k > t ? "" : " · before BetterBAC's history") : v ? " · " + esc(hms(v)) + " in the call, everyone together" + (avgText(v, covOf.get(k) || 0) ? " · " + esc(avgText(v, covOf.get(k))) : "") : " · nothing"}">${+k.slice(8)}</button>`;
        }
        box.innerHTML = html + nav(monthName(ui.hmonth), ui.hmonth > HIST_START.slice(0, 7), ui.hmonth < t.slice(0, 7)) + "</div>" + g + "</div></div>";
      }
      showPeriod();
    }
    async function showPeriod() {
      const box = $(".bbs-hsum"), [from, to, label] = period(), key = from + "|" + to, c = ui.rcache[key];
      if (from > to) { box.innerHTML = ""; return; }
      let d = c && Date.now() - c.at < CONFIG.STATS_EVERY ? c.d : null;
      if (!d) {
        box.innerHTML = `<div class="bbs-dayh"><b>${esc(label)}</b></div><div class="bbs-muted">Loading…</div>`;
        const r = await api(from === to ? "/bb/day?day=" + from : `/bb/range?from=${from}&to=${to}`).catch(() => ({ ok: false }));
        if (period()[0] !== from || period()[1] !== to) return;   // (they picked something else meanwhile)
        if (!r.ok) { box.innerHTML = `<div class="bbs-dayh"><b>${esc(label)}</b></div><div class="bbs-muted">Couldn't load that.</div>`; return; }
        d = r.j; ui.rcache[key] = { at: Date.now(), d };
      }
      let bh = -1, bv = 0; for (const [h, v] of d.hours || []) if (v > bv) { bv = v; bh = h; }
      ui.rangePeak = d.peak && d.peak.list && d.peak.list.length ? Object.assign({ one: from === to, label }, d.peak) : null;
      const multi = from !== to, ppl = d.people || [];
      box.innerHTML = `<div class="bbs-dayh"><b>${esc(label)}</b></div>
        <div class="bbs-chips"><span><b>${hms(d.pms || 0)}</b> in the call, everyone together</span>${ui.rangePeak ? `<span class="bbs-peak" data-peak="range" data-tip="Click to see who was in"><b>${d.peak.n}</b> most at once</span>` : `<span><b>${d.peak ? d.peak.n : 0}</b> most at once</span>`}<span><b>${nf(d.msgs || 0)}</b> messages</span>${avgPeople(d.pms || 0, d.covered || 0) !== null ? `<span>${avgText(d.pms, d.covered).replace(/^average ([\d.,]+)/, "average <b>$1</b>")}</span>` : ""}${bh >= 0 ? `<span>busiest hour <b>${hourName(bh)}</b></span>` : ""}<span><b>${nf(ppl.filter(r => r[1] > 0).length)}</b> ${ppl.filter(r => r[1] > 0).length === 1 ? "person" : "people"} in the call</span></div>
        ${ppl.length ? `<ol class="bbs-mini">${ppl.map(r => `<li data-p="${esc(r[0])}">${avatar(r[0])}<span class="bbs-name">${esc(who(r[0]).name)}</span><span class="bbs-val">${hms(r[1])}</span><span class="bbs-val2">${nf(r[2])} msgs${multi && r[3] != null ? ` · ${r[3]} ${r[3] === 1 ? "day" : "days"}` : ""}</span></li>`).join("")}</ol>` : '<div class="bbs-muted">Nobody was counted then.</div>'}`;
    }

    /* ---- suggestions (from Discord: they go to the BAC admins, and their replies show up here) ---- */
    async function drawSug() {
      const sec = $(".bbs-sugs"); if (!env.key || !env.key()) { sec.hidden = true; return; }
      if (env.ready && !env.ready()) { sec.hidden = true; clearTimeout(ui.sugT); ui.sugT = setTimeout(drawSug, 5000); return; }   // (until this install has reported once, the server doesn't know it yet)
      sec.hidden = false;
      const box = $(".bbs-sugbox");
      if (!box.dataset.ready) {
        box.dataset.ready = "1"; ui.sugKind = "idea";
        box.innerHTML = `<p class="bbs-muted">Ideas, bugs, anything about BetterBAC. It goes to the BAC admins, and their reply shows up here.</p>
          <div class="bbs-tabs">${[["idea", "Idea"], ["bug", "Bug"], ["other", "Other"]].map(([k, l]) => `<button data-sugkind="${k}" class="${k === "idea" ? "on" : ""}">${l}</button>`).join("")}</div>
          <textarea class="bbs-in bbs-sugt" maxlength="1000" placeholder="What should BetterBAC do, or what went wrong?"></textarea>
          <div class="bbs-row"><span class="bbs-muted bbs-sugn">0 / 1000</span><button class="bbs-btn go sm" data-sugsend>Send</button></div>`;
      }
      const r = await api("/bb/suggest/mine?key=" + env.key()).catch(() => ({ ok: false }));
      const list = (r.ok && r.j.list) || [];
      $(".bbs-mysug").innerHTML = list.length ? "<h3>Yours</h3>" + list.map(x => `<li class="bbs-sugi"><div><div class="bbs-muted">${esc({ idea: "Idea", bug: "Bug", other: "Other" }[x.kind] || x.kind)} · ${esc(ago(x.at))}</div><div>${esc(x.text)}</div>${x.replies.map(rp => `<div class="bbs-reply"><b>${esc({ fixed: "Fixed", added: "Added", thanks: "Seen", declined: "Not planned", custom: "Reply" }[rp.kind] || "Reply")}</b> ${esc(rp.msg)}</div>`).join("")}</div></li>`).join("") : "";
    }
    async function sendSug() {
      const t = $(".bbs-sugt"), text = t.value.trim(), btn = $("[data-sugsend]");
      if (text.length < 5) return (env.toast || (() => {}))("Write at least a few words.", "warn");
      btn.disabled = true;
      const r = await api("/bb/suggest", { key: env.key(), kind: ui.sugKind || "idea", text }).catch(() => ({ ok: false }));
      btn.disabled = false;
      if (r.ok) { t.value = ""; $(".bbs-sugn").textContent = "0 / 1000"; (env.toast || (() => {}))("Sent. Thanks!", "success"); drawSug(); if (env.admin && env.admin()) drawAdmin(); }
      else (env.toast || (() => {}))((r.j && r.j.error) || "Couldn't send that. Try again in a minute.", "warn");
    }

    /* ---- profiles, compare ---- */
    function openPeak(kind) {   // everyone who was in the call at a most-people-at-once moment
      const s = ui.stats || {}; let pk = null, what = "";
      if (kind === "rec") { pk = s.rec && s.rec.peak; what = "The most people ever in the call at once"; }
      else if (kind === "live") { const l = [...liveSet()]; pk = { n: l.length, at: Date.now(), list: l, one: true }; what = "A new record for the most people in the call at once, right now"; }
      else if (kind === "today") { const d = (s.dayPeaks || []).find(x => x[0] === sday()); pk = d && { n: d[1], at: d[2], list: d[3], one: true }; what = "The most people in the call at once today"; }
      else if (kind === "ov" && ui.ovPk && ui.ovPk.kind === "ov") { pk = ui.ovPk; what = "The most people in the call at once " + pk.label; }
      else if (kind === "range" && ui.rangePeak) { pk = ui.rangePeak; what = "The most people in the call at once, " + pk.label; }
      if (!pk || !pk.list) return;
      const gone = pk.n - pk.list.length;
      modal(`<h2>${nf(pk.n)} ${pk.n === 1 ? "person" : "people"} in the call</h2><div class="bbs-muted">${esc(what)}, at ${esc(pk.one ? new Date(pk.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : when(pk.at, true))}</div>
        <ol class="bbs-mini bbs-peaklist">${pk.list.map(uid => `<li data-p="${esc(uid)}">${avatar(uid)}<span class="bbs-name">${esc(who(uid).name)}</span><span class="bbs-val2">${esc(who(uid).user ? "@" + who(uid).user : "")}</span></li>`).join("")}</ol>
        ${gone > 0 ? `<div class="bbs-muted">And ${gone} more who ${gone === 1 ? "isn't" : "aren't"} on the leaderboards.</div>` : ""}`);
    }
    const modal = html => { $(".bbs-modal-body").innerHTML = html; $(".bbs-modal").hidden = false; $(".bbs-modal-box").scrollTop = 0; };
    const closeModal = () => { $(".bbs-modal").hidden = true; if (env.solo && env.onClose) env.onClose(); };
    function openProfile(uid) { modal('<div class="bbs-muted">Loading…</div>'); return renderProfile(uid, null); }
    async function drawProfilePage() {   // the Profile page: you (or whoever you pick)
      const pick = $(".bbs-ppick"), box = $(".bbs-ppage"), me = env.me ? env.me() : null, ppl = people(); if (!ui.stats) return;
      ui.pDrawn = true; if (!ui.pUid && me && ppl[me]) ui.pUid = me;
      const ids = Object.keys(ppl).sort((a, b) => who(a).name.localeCompare(who(b).name));
      pick.innerHTML = `<div class="bbs-phead"><h2>${ui.pUid === me ? "Your profile" : "Profile"}</h2><select class="bbs-sel" data-ppick><option value="">${ui.pUid ? "See someone else" : "Pick someone"}</option>${me && ppl[me] && ui.pUid !== me ? `<option value="${esc(me)}">You</option>` : ""}${ids.filter(u => u !== ui.pUid).map(u => `<option value="${esc(u)}">${esc(who(u).name)}</option>`).join("")}</select></div>`;
      if (!ui.pUid) { box.innerHTML = `<p class="bbs-muted">${me ? "You're not on the leaderboards yet. Once you've been in the call with BetterBAC running, you'll show up here." : "Pick someone to see their profile."}</p>`; return; }
      box.innerHTML = '<div class="bbs-muted">Loading…</div>'; await renderProfile(ui.pUid, box);
    }
    async function renderProfile(uid, into) {
      const put = html => { if (into) into.innerHTML = html; else modal(html); };
      const [r] = await Promise.all([api("/bb/person?uid=" + uid).catch(() => ({ ok: false })), ui.stats ? null : ui.loadP]);   // (the ranks need the leaderboards)
      if (!r.ok) return put('<div class="bbs-muted">Couldn\'t load that profile.</div>');
      const d = r.j; if (d.out) return put('<div class="bbs-muted">This person isn\'t on the leaderboards.</div>');
      ui.profile = d;
      const s = ui.stats, pp = Object.assign(person(d.uid), { t: d.tms, nt: d.tnight, ms: d.msgs, bs: d.best, st: d.bestStreak, p: d.plugin });
      const rank = k => { const l = (s && s.lb[k]) || [], i = l.findIndex(x => x[0] === d.uid); return i >= 0 ? `#${i + 1} of ${l.length}` : "-"; };
      const week = ((s && s.lb.week) || []).find(x => x[0] === d.uid);
      const today = sday();
      const from = addDay(today, -13), [fy, fm, fd] = from.split("-").map(Number), fromMs = etToUtc(fy, fm, fd, 0, 0, 0, 0);
      const since = Math.max(fromMs, d.first && isFinite(d.first) ? d.first : fromMs), span = Math.max(HOUR, Date.now() - since) / DAY;   // days BetterBAC has been seeing them (2 weeks at most)
      let recent = 0, recentM = 0; for (const row of d.days) if (row[0] >= from) { recent += row[1]; recentM += row[3]; }
      const pace = recent / span, paceM = recentM / span, lines = [], soon = t => t - Date.now() < 5 * 365 * DAY;
      const nh = HOUR_STEPS.find(h => h * HOUR > d.tms), th = nh && pace > 0 ? Date.now() + (nh * HOUR - d.tms) / pace * DAY : 0; if (th && soon(th)) lines.push(`${nf(nh)} hours on ${when(th)}`);
      const nm = MSG_STEPS.find(m => m > d.msgs), tm = nm && paceM > 0 ? Date.now() + (nm - d.msgs) / paceM * DAY : 0; if (tm && soon(tm)) lines.push(`${nf(nm)} messages on ${when(tm)}`);
      const paceWhen = since > fromMs ? "since " + when(since) : "over the last 2 weeks";
      const w = who(d.uid), all = badgesOf(pp, true);
      const years = [...new Set(d.days.map(x => +x[0].slice(0, 4)).concat([+today.slice(0, 4)]))].sort();
      const starOn = env.stars && env.stars.has(d.uid), starB = env.stars && d.uid !== (env.me && env.me()) ? `<button class="bbs-btn sm bbs-starb${starOn ? " on" : ""}" data-star="${esc(d.uid)}" data-tip="Join alerts: BetterBAC tells you when they join the call, or unmute or undeafen"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8 2.9-6Z"/></svg><span>${starOn ? "Starred" : "Star"}</span></button>` : "";
      const tmL = env.tempMute && d.uid !== (env.me && env.me()) ? env.tempMute.left(d.uid) : null;
      const tmB = tmL == null ? "" : `<select class="bbs-sel sm bbs-tmsel" data-tmute="${esc(d.uid)}" data-tip="Mute them just for you for a while (they're unmuted by themselves when it's up). Also in Discord: right-click them, Temp mute"><option value="">${tmL ? "Temp muted · " + hms(tmL) + " left" : "Temp mute"}</option>${tmL ? '<option value="off">Unmute now</option>' : ""}<option value="600000">10 minutes</option><option value="3600000">1 hour</option><option value="eod">Rest of the day</option><option value="custom">Custom\u2026</option></select>`;
      put(`<div class="bbs-profwrap"><div class="bbs-prof"><img class="bbs-av big" src="${esc(d.a || w.pic)}" alt=""><div><h2>${esc(d.n || w.name)}${starB}${tmB}</h2><div class="bbs-muted">${w.user ? "@" + esc(w.user) : ""}${d.plugin ? " · Active BetterBAC User" : ""}${d.merged.length ? ` · includes ${d.merged.length} older ${d.merged.length === 1 ? "account" : "accounts"}` : ""}</div>${d.bac ? `<div class="bbs-bac" data-tip="Their BAC game account">${d.bac.avatar ? `<img src="${esc(d.bac.avatar)}" alt="">` : ""}<span>BAC: <b>${esc(d.bac.name)}</b></span></div>` : ""}<div class="bbs-bl">${badgeHtml(all, true) || '<span class="bbs-muted">No badges yet</span>'}</div></div></div>
        <div class="bbs-grid">
          <div data-goboard="time|all" data-tip="See the call time leaderboard"><span>Call time</span><b data-uid="${esc(d.uid)}" data-base="${d.tms}">${hms(d.tms)}</b><small>${rank("time")}</small></div>
          <div data-goboard="time|week" data-tip="See this week's leaderboard"><span>This week</span><b data-uid="${esc(d.uid)}" data-base="${week ? week[1] : 0}">${hms(week ? week[1] : 0)}</b><small>${rank("week")}</small></div>
          <div data-goboard="msgs|all" data-tip="See the messages leaderboard"><span>Messages</span><b>${nf(d.msgs)}</b><small>${rank("msgs")}</small></div>
          <div data-goboard="long|" data-tip="See the longest session leaderboard"><span>Longest session</span><b>${hms(d.best)}</b><small>${rank("long")}</small></div>
          <div data-goboard="talk|all" data-tip="See the talking leaderboard"><span>Talking</span><b>${hms(d.talk || 0)}</b><small>${(() => { const l = (s && s.talk && s.talk.all) || [], i = l.findIndex(x => x[0] === d.uid); return i >= 0 ? `#${i + 1} of ${l.length}` : "-"; })()}</small></div>
          <div data-goboard="streak|" data-tip="See the streaks leaderboard"><span>Streak now</span><b>${d.streak} ${d.streak === 1 ? "day" : "days"}</b><small>best ${d.bestStreak}</small></div>
          <div><span>Days in the call</span><b>${nf(d.days.filter(x => x[1] > 0).length)}</b><small>since ${d.first && isFinite(d.first) ? esc(when(d.first)) : "-"}</small></div>
        </div>
        ${lines.length ? `<p class="bbs-muted">At this pace (${hms(pace)} a day ${esc(paceWhen)}): ${lines.map(esc).join(", ")}.</p>` : ""}
        <h3>Progress badges</h3><div class="bbs-prog sm">${progHtml(d.uid, true)}</div>
        ${placesHtml(d.uid)}
        ${(d.buddies || []).length ? `<h3>Call buddies</h3><p class="bbs-muted bbs-budnote">Most time in the call together, both unmuted and undeafened (counted since BetterBAC 0.5.4). Since 0.8.7 it only counts while both of them have talked in the last 5 minutes.</p><ol class="bbs-mini">${d.buddies.map(([u, ms]) => `<li data-p="${esc(u)}">${avatar(u)}<span class="bbs-name">${esc(who(u).name)}</span><span class="bbs-val">${hms(ms)}</span></li>`).join("")}</ol>` : ""}
        <h3>Every day</h3>${years.length > 1 ? `<div class="bbs-tabs">${years.map(y => `<button data-pyear="${y}" class="${y === +today.slice(0, 4) ? "on" : ""}">${y}</button>`).join("")}</div>` : ""}<div class="bbs-pheat"></div><div class="bbs-pday bbs-muted"></div>
        ${d.sessions.length ? `<h3>Longest sessions</h3><ol class="bbs-mini">${d.sessions.slice(0, 5).map(x => `<li><span class="bbs-name">${esc(when(x[0], true))}</span><span class="bbs-val">${hms(x[2])}</span></li>`).join("")}</ol>` : ""}
        <div class="bbs-btns left"><button class="bbs-btn go" data-wrapped>BAC Wrapped</button><button class="bbs-btn go" data-pcard>Copy card</button><select class="bbs-sel" data-cmp><option value="">Compare with someone</option>${Object.keys(people()).filter(u => u !== d.uid).sort((a, b) => who(a).name.localeCompare(who(b).name)).map(u => `<option value="${esc(u)}">${esc(who(u).name)}</option>`).join("")}</select></div></div>`);
      const wrap = (into || $(".bbs-modal-body")).querySelector(".bbs-profwrap"); ui.pd.set(wrap, d);
      drawPHeat(+today.slice(0, 4), wrap);
      tickTimes(Date.now());
    }
    function drawPHeat(year, wrap) {
      const d = wrap && ui.pd.get(wrap), box = wrap && wrap.querySelector(".bbs-pheat"); if (!d || !box) return;
      const days = new Map(d.days.map(x => [x[0], x[1]]));
      box.innerHTML = ""; box.appendChild(heatGrid(days, year, v => hms(v), day => { const row = d.days.find(x => x[0] === day); wrap.querySelector(".bbs-pday").textContent = dayName(day, true) + ": " + (row ? `${hms(row[1])} in the call, ${nf(row[3])} messages` : "not in the call"); }, "#5865F2"));
      for (const b of wrap.querySelectorAll("[data-pyear]")) b.classList.toggle("on", +b.dataset.pyear === year);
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
    function openWrapped(d, per) {   // someone's month or year in the call, as slides (click to go on)
      if (!d || !d.days) return; ui.wrapD = d;
      const years = [...new Set(d.days.map(x => x[0].slice(0, 4)))].sort(), td = sday(), month = td.slice(0, 7);
      per = per || month;
      const inP = day => (per.length === 4 ? day.slice(0, 4) === per : day.slice(0, 7) === per), days = d.days.filter(x => inP(x[0]) && x[1] > 0);
      const label = per.length === 4 ? per : monthName(per), ms = days.reduce((a, x) => a + x[1], 0), msgs = d.days.filter(x => inP(x[0])).reduce((a, x) => a + (x[3] || 0), 0), night = days.reduce((a, x) => a + (x[2] || 0), 0);
      const big = days.reduce((a, x) => (!a || x[1] > a[1] ? x : a), null), sess = (d.sessions || []).filter(x => inP(et(x[0]).day)).reduce((a, x) => (!a || x[2] > a[2] ? x : a), null);
      const bud = (d.buddies || [])[0], name = who(d.uid).name, me = env.me && env.me() === d.uid, you = me ? "You" : name, your = me ? "Your" : name + "'s";
      const rank = ((ui.stats && ui.stats.lb && ui.stats.lb.time) || []).findIndex(x => x[0] === d.uid), ppl = Object.keys(people()).length, pb = progOf(d.uid).filter(b => b.tier >= 0).sort((a, b) => b.tier - a.tier)[0];
      const S = [
        [`${your} ${label} in the BAC call`, ms ? hms(ms) : "0:00:00", ms ? `in the call, across ${days.length} ${days.length === 1 ? "day" : "days"}` : `Nothing in ${label} yet.`],
        big ? [`${your} biggest day`, dayName(big[0], true), `${hms(big[1])} in the call`] : null,
        sess ? [`${your} longest session`, hms(sess[2]), `without leaving, starting ${when(sess[0], true)}`] : null,
        msgs ? [`${you} sent`, nf(msgs), `messages in the BAC GC`] : null,
        night ? [`Night owl`, hms(night), `in the call between midnight and 6 AM`] : null,
        bud ? [`${your} top call buddy`, who(bud[0]).name, `${hms(bud[1])} in the call together, both unmuted (all time)`] : null,
        rank >= 0 ? [`On the call time leaderboard`, `#${rank + 1}`, `of ${ppl} people, all time${rank < 3 ? ". Top 3!" : ""}`] : null,
        pb ? [`${your} best badge`, `${pb.name}: ${pb.tn}`, `tier ${pb.tier + 1} of ${pb.max} · ${pb.vt}`] : null,
        [`That's ${label}`, "Back And Committed", `Thanks for keeping the call alive${me ? "" : ", " + name}.`],
      ].filter(Boolean);
      const G = env.colors ? env.colors() : CONFIG.GRADIENTS[0];
      modal(`<div class="bbs-wrap" style="--w1:${G[0]};--w2:${G[1]};--w3:${G[2]}"><div class="bbs-wtabs">${[...years.map(y => [y, y]), [month, "This month"]].map(([k, l]) => `<button data-wper="${k}" class="${k === per ? "on" : ""}">${esc(l)}</button>`).join("")}</div>${S.map((s, i) => `<div class="bbs-wslide"${i ? " hidden" : ""}><small>${esc(s[0])}</small><b>${esc(s[1])}</b><span>${esc(s[2])}</span>${i < S.length - 1 ? '<em>Click to keep going</em>' : ""}</div>`).join("")}<div class="bbs-wdots">${S.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div></div>`);
    }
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
    const form = { counts: "", from: "", to: "", tzu: "", tzz: "" };
    /* ---- last week: a recap on the Overview (from the Sunday before last to last Saturday; history starts at HIST_START) ---- */
    async function drawRecap() {
      const card = $(".bbs-recap"), s = ui.stats; if (!card || !s) return;
      const t = sday(), sun = addDay(t, -dow(t)), wk0 = addDay(sun, -7), from = wk0 < HIST_START ? HIST_START : wk0, to = addDay(sun, -1);
      const rows = (s.heat || []).filter(x => x[0] >= from && x[0] <= to), sum = (r, i) => r.reduce((a, x) => a + (x[i] || 0), 0), pms = sum(rows, 1);
      if (to < from || !pms) { card.hidden = true; return; }
      const key = from + "|" + to; let d = ui.recap && ui.recap.key === key ? ui.recap.d : null;   // (last week doesn't change: asked for once)
      if (!d && !ui.recapBusy) { ui.recapBusy = true; const r = await api(`/bb/range?from=${from}&to=${to}`).catch(() => ({ ok: false })); ui.recapBusy = false; if (r.ok) { d = r.j; ui.recap = { key, d }; } }
      const pf = addDay(wk0, -7), prev = pf >= HIST_START ? (s.heat || []).filter(x => x[0] >= pf && x[0] < wk0) : [], ppms = prev.length === 7 ? sum(prev, 1) : 0;
      const chg = from === wk0 && ppms > 0 ? Math.trunc((pms - ppms) / ppms * 100) : null;   // (the whole week against the whole week before, rounded toward 0)
      const best = rows.reduce((a, x) => (!a || x[1] > a[1] ? x : a), null), peak = Math.max(0, ...rows.map(x => x[2] || 0)), av = avgText(pms, sum(rows, 4));
      const ppl = d ? d.people || [] : [], topT = ppl.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3), topM = ppl.filter(x => x[2] > 0).sort((a, b) => b[2] - a[2]).slice(0, 3);
      const wd = day => new Date(day + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "long", timeZone: "UTC" });
      const happened = (s.feed || []).filter(([, at, kind]) => ["peak", "hours", "msgs", "streak", "first", "ms"].includes(kind) && et(at).day >= from && et(at).day <= to).reverse().slice(0, 6);
      const mini = (list, fmt) => list.length ? `<ol class="bbs-mini">${list.map(([uid, ms, m]) => `<li data-p="${esc(uid)}">${avatar(uid)}<span class="bbs-name">${esc(who(uid).name)}</span><span class="bbs-val">${fmt(ms, m)}</span></li>`).join("")}</ol>` : `<div class="bbs-muted">${d ? "Nobody." : "Loading…"}</div>`;
      card.hidden = false;
      $(".bbs-recapd").textContent = from === to ? shortDay(from) : `${shortDay(from)} – ${shortDay(to)}`;
      $(".bbs-recapb").innerHTML = `<div class="bbs-chips"><span><b>${hms(pms)}</b> in the call, everyone together${chg === null ? "" : chg === 0 ? ", the same as the week before" : `, ${chg > 0 ? "up" : "down"} <b>${Math.abs(chg)}%</b> from the week before`}</span>${peak ? `<span><b>${peak}</b> most at once</span>` : ""}<span><b>${nf(sum(rows, 3))}</b> messages</span>${av ? `<span>${av.replace(/^average ([\d.,]+)/, "average <b>$1</b>")}</span>` : ""}${best && rows.length > 1 ? `<span>busiest day <b>${esc(wd(best[0]))}</b></span>` : ""}</div>
        <div class="bbs-rcols"><div><h3>Most in the call</h3>${mini(topT, ms => hms(ms))}</div><div><h3>Most messages</h3>${mini(topM, (ms, m) => nf(m))}</div></div>
        ${happened.length ? `<h3>What happened</h3><ol class="bbs-feed bbs-rfeed">${happened.map(([id, at, kind, uid, dd]) => `<li><span>${feedText(kind, uid, dd || {})}</span><span class="bbs-val2">${esc(wd(et(at).day))}</span></li>`).join("")}</ol>` : ""}`;
    }

    /* ---- busiest times: each day of the week and hour, the average number of people in the call (your time when it's a whole number of hours from New York) ---- */
    async function drawBusy() {
      if (!$(".bbs-busy")) return;
      if (!ui.busy || Date.now() - ui.busyAt > 10 * MIN) {
        if (ui.busyGet) return; ui.busyGet = true;
        const r = await api("/bb/busy").catch(() => ({ ok: false })); ui.busyGet = false;
        if (r.ok) { ui.busy = r.j; ui.busyAt = Date.now(); } else if (!ui.busy) { $(".bbs-busy").innerHTML = '<div class="bbs-muted">Couldn\'t load this. Trying again soon.</div>'; return; }
      }
      renderBusy();
    }
    function renderBusy() {
      const box = $(".bbs-busy"), d = ui.busy; if (!box || !d) return;
      const now = Date.now(), here = TZ.here(), ny = "America/New_York", df = here ? (TZ.off(here, now) ?? 0) - (TZ.off(ny, now) ?? 0) : 0, yours = df % 60 === 0, shift = yours ? df / 60 : 0;
      const cell = (w, h) => { const x = ((w * 24 + h - shift) % 168 + 168) % 168; return d.cells[Math.floor(x / 24)][x % 24]; };   // (this day and hour in the time shown → New York's)
      const avg = (w, h) => { const [m, c] = cell(w, h); return c >= 30 * 60e3 ? Math.floor(m / c * 10) / 10 : null; };   // (once BetterBAC watched at least half an hour of it; never rounded up)
      const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], zone = yours && here ? here : ny;
      const nowW = new Date(TZ.day(zone, now) + "T12:00:00Z").getUTCDay(), nowH = TZ.hour(zone, now);
      let mx = 0, mn = Infinity, best = null; for (let w = 0; w < 7; w++) for (let h = 0; h < 24; h++) { const a = avg(w, h); if (a === null) continue; if (a < mn) mn = a; if (a > mx) { mx = a; best = [w, h]; } }
      const shade = a => (mx > mn ? 0.12 + 0.88 * (a - mn) / (mx - mn) : 0.6).toFixed(3);   // (quietest to busiest: the most contrast)
      $(".bbs-busyz").textContent = yours ? (here === ny ? "New York time" : "your time") : "New York time";
      if (!best) { box.innerHTML = '<div class="bbs-muted">Not enough yet. This fills in as BetterBAC watches the call.</div>'; return; }
      const ppl = a => `${a.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${a === 1 ? "person" : "people"}`, span = (w, h) => `${DAYS[w]}s, ${hourName(h)} to ${hourName((h + 1) % 24)}`;
      let html = '<div class="bbs-bz"><span></span>' + [0, 3, 6, 9, 12, 15, 18, 21].map(h => `<span class="bbs-bzh">${hourName(h)}</span>`).join("");
      for (let w = 0; w < 7; w++) {
        html += `<span class="bbs-bzd">${DAYS[w].slice(0, 3)}</span>`;
        for (let h = 0; h < 24; h++) { const a = avg(w, h); html += `<i class="${a === null ? "none" : ""}${w === nowW && h === nowH ? " now" : ""}" style="--a:${a === null ? 0 : shade(a)}" data-tip="${span(w, h)} · ${a === null ? "not watched enough yet" : "average " + ppl(a)}${w === nowW && h === nowH ? " (now)" : ""}"></i>`; }
      }
      const an = avg(nowW, nowH);
      box.innerHTML = html + `</div><p class="bbs-bzs">Busiest: <b>${span(best[0], best[1])}</b>, average ${ppl(mx)}.${an !== null ? ` Right now it's usually ${ppl(an)}.` : ""}</p><p class="bbs-muted bbs-bzf">Everyone's time in the call ÷ the time BetterBAC was watching, from ${nf(d.days)} ${d.days === 1 ? "day" : "days"}.</p>`;
    }

    /* ---- time zones: what time it is for everyone in the GC whose time zone is known ---- */
    async function drawTz(force) {
      if (!env.tz) return;
      if (!force && ui.tzData) return renderTz();
      if (ui.tzBusy) return; ui.tzBusy = true;
      const r = await env.tz().catch(() => ({ ok: false, status: 0 }));
      ui.tzBusy = false; ui.tzAt = Date.now();
      if (r.ok) { ui.tzData = r.j; ui.tzErr = null; } else ui.tzErr = r.status === 403 ? "gc" : "net";
      renderTz();
    }
    function renderTz() {
      const box = $(".bbs-tz"), d = ui.tzData; if (!box) return;
      if (!d) { box.innerHTML = `<div class="bbs-muted">${ui.tzErr === "gc" ? "Time zones are for people in the BAC GC." : ui.tzErr ? "Couldn't reach the BAC server. Trying again soon." : "Loading…"}</div>`; return; }
      const now = Date.now(), mine = TZ.here(), myOff = mine ? TZ.off(mine, now) : null, myDay = mine ? TZ.day(mine, now) : null, meId = env.me ? env.me() : null, groups = new Map();
      for (const [uid, z] of d.zones || []) { const o = TZ.off(z, now); if (o === null) continue; const g = groups.get(o) || { off: o, zones: [], people: [] }; if (!g.zones.includes(z)) g.zones.push(z); g.people.push(uid); groups.set(o, g); }
      const list = [...groups.values()].sort((a, b) => a.off - b.off), off = d.me && d.me.off;
      const note = off ? '<div class="bbs-muted bbs-tznote">You turned off sharing yours, so you don\'t show here.</div>' : "";
      if (!list.length) { box.innerHTML = note + '<div class="bbs-muted">Nobody\'s time zone is known yet.</div>'; return; }
      box.innerHTML = note + list.map(g => {
        const z = g.zones[0], names = [...new Set(g.zones.map(x => TZ.name(x, now)))], dday = TZ.day(z, now), h = TZ.hour(z, now), night = h >= 22 || h < 6;
        const rel = myOff === null ? "" : g.off === myOff ? "Same time as you" : `${TZ.gap(g.off - myOff)} ${g.off > myOff ? "ahead of" : "behind"} you`;
        const when = myDay && dday && dday !== myDay ? (dday > myDay ? "tomorrow" : "yesterday") : "";
        const ppl = g.people.slice().sort((a, b) => (b === meId) - (a === meId) || who(a).name.localeCompare(who(b).name));
        return `<div class="bbs-tzg${ppl.includes(meId) ? " me" : ""}">
          <div class="bbs-tzt"><span class="bbs-tzi${night ? " night" : ""}" data-tip="${night ? "Night there" : "Daytime there"}">${night ? TZ_MOON : TZ_SUN}</span><div><b>${esc(TZ.time(z, now))}</b>${when ? `<small>${when}</small>` : ""}</div></div>
          <div class="bbs-tzm"><b>${esc(names.join(" / "))}</b> · ${esc(TZ.utc(g.off))}${rel ? `<div>${esc(rel)}</div>` : ""}</div>
          <div class="bbs-tzp">${ppl.map(uid => `<span data-p="${esc(uid)}">${avatar(uid, "sm")}${esc(who(uid).name)}${uid === meId ? " <i>(you)</i>" : ""}</span>`).join("")}</div>
        </div>`;
      }).join("");
    }
    ui.tzStale = () => { ui.tzAt = 0; if (ui.page === "tz") drawTz(true); };
    async function drawAdmin() {
      const box = $(".bbs-admin"), on = env.admin && env.admin();
      if (!on) { box.hidden = true; return; }
      box.hidden = false;
      const post = (p, b = {}) => api(p, Object.assign({ key: env.key() }, b));
      post("/bb/admin/health").then(r => {   // what's broken, and errors (anonymous: parts and messages only)
        let hb = $(".bbs-health"); if (!hb) { hb = document.createElement("section"); hb.className = "bbs-card bbs-health"; box.prepend(hb); }
        const h = (r.ok && r.j.health) || [], e = (r.ok && r.j.errs) || [];
        hb.innerHTML = `<h2>Health</h2><p class="bbs-muted">Parts of BetterBAC that couldn't find what they need in Discord (installs seen in the last day), and errors today. No names: only parts, messages and versions.</p>${h.length ? `<ol class="bbs-mini">${h.map(x => `<li><span class="bbs-name">${esc(x[0])}</span><span class="bbs-val2">${esc(x[1])}</span><span class="bbs-val">${nf(x[2])} ${x[2] === 1 ? "install" : "installs"}</span></li>`).join("")}</ol>` : '<p>Everything is working on every install that reported.</p>'}${e.length ? `<h3>Errors today</h3><ol class="bbs-mini">${e.slice(0, 15).map(x => `<li><span class="bbs-name">${esc(x[0])}</span><span class="bbs-val2">${esc(x[1])}</span><span class="bbs-val">×${nf(x[2])}</span></li>`).join("")}</ol>` : "<p>No errors today.</p>"}`;
      }).catch(() => {});
      const [inst, base, ppl, sug, live] = await Promise.all([post("/bb/admin/installs"), post("/bb/admin/msgbase/list"), post("/bb/admin/people"), post("/bb/admin/suggestions"), post("/bb/admin/live")]).catch(() => [{}, {}, {}, {}, {}]);
      const others = live && live.j && typeof live.j.others === "number" ? live.j.others : null;
      const vnum = v => String(v || "0").split(".").map(Number), older = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };
      const ins = (inst.j && inst.j.installs) || [], vers = {}; for (const i of ins) if (i.active) vers[i.ver || "?"] = (vers[i.ver || "?"] || 0) + 1;
      const lock = !!(base.j && base.j.lock), everyone = (ppl.j && ppl.j.people) || [], nm = uid => { const p = everyone.find(x => x.uid === uid); return esc(p ? (p.gname || p.name || uid) : uid); };
      const c = call(), ms = msList();
      const sl = (sug.j && sug.j.list) || [], sNew = sl.filter(x => !x.sent.length).length;
      const tzBy = new Map(((ppl.j && ppl.j.tz) || []).map(r => [r.uid, r])), tzPeople = everyone.filter(p => p.member && !p.merged).sort((a, b) => String(a.gname || a.name || "").localeCompare(String(b.gname || b.name || "")));
      if (!ui.tzListId) ui.tzListId = "bbs-tzl-" + Math.random().toString(36).slice(2, 8);
      box.innerHTML = `<h2>Admin</h2>
        ${others === null ? "" : `<div class="bbs-live${others ? " on" : ""}"><i></i><span>${others ? `${others} other ${others === 1 ? "person's BetterBAC is" : "people's BetterBACs are"} running right now, so tracking keeps going if you close Discord.` : "Only your BetterBAC is running right now. If you close Discord, tracking pauses until someone else opens theirs."}</span></div>`}
        <details${sNew ? " open" : ""}><summary>Suggestions${sNew ? ` (${sNew} new)` : ""}</summary>${sl.length ? `<ol class="bbs-mini">${sl.map(x => `<li class="bbs-sugi" data-sid="${x.id}"><div style="flex:1"><div class="bbs-muted">${x.sent.length ? "" : "<b>New</b> · "}#${x.id} · ${esc(x.name || "?")} · ${esc(x.kind)} · ${esc(ago(x.at))}</div><div>${esc(x.text)}</div>
          <div class="bbs-btns left">${["fixed", "added", "thanks", "declined"].map(k => `<button class="bbs-btn sm" data-sadm="${k}">${x.sent.includes(k) ? "Sent: " : ""}${{ fixed: "Fixed", added: "Added", thanks: "Seen", declined: "Decline" }[k]}</button>`).join("")}<input class="bbs-in sm" data-sreply placeholder="Or write a reply"><button class="bbs-btn sm" data-sadm="custom">Send</button><button class="bbs-btn sm" data-sadm="hide">Hide</button></div></div></li>`).join("")}</ol>` : '<p class="bbs-muted">None yet.</p>'}</details>
        <details open><summary>Who has BetterBAC</summary><p class="bbs-muted">Versions used in the last 2 days: ${Object.entries(vers).sort((a, b) => (older(a[0], b[0]) ? 1 : -1)).map(([v, n]) => `${esc(v)} (${n})`).join(" · ") || "none"}. Newest: ${esc(App.version)}.</p><ol class="bbs-mini">${ins.map(i => `<li>${avatar(i.uid)}<span class="bbs-name">${esc(i.name || i.uid)} <small class="${older(i.ver, App.version) ? "bbs-old" : ""}">v${esc(i.ver || "?")}${older(i.ver, App.version) ? " (old)" : ""}${i.linked ? " · linked" : ""}${i.blocked ? " · blocked" : ""}</small></span><span class="bbs-val2">${i.active ? "used in the last 2 days" : "not lately"}</span><button class="bbs-btn sm" data-block="${esc(i.uid)}" data-b="${i.blocked ? 0 : 1}">${i.blocked ? "Unblock" : "Block"}</button></li>`).join("")}</ol></details>
        <details ${lock ? "" : "open"}><summary>Messages from before BetterBAC</summary>${lock ? '<p class="bbs-muted">Locked for good. Everyone new starts from 0, and merging still adds accounts together.</p>' : `<p class="bbs-muted">One line per person: their user ID, a space, then their count from Discord search (from: @them in the GC). Save right after looking it up; only messages after the save get added.</p><textarea class="bbs-in" data-f="counts" placeholder="838770130129256489 12345">${esc(form.counts)}</textarea><div class="bbs-btns left"><button class="bbs-btn go sm" data-act="msgsave">Save counts</button><button class="bbs-btn sm warn" data-act="msglock">Lock for good</button></div>`}
          <ol class="bbs-mini">${((base.j && base.j.rows) || []).map(r => `<li><span class="bbs-name">${nm(r.uid)} <small>${esc(r.uid)}</small></span><span class="bbs-val">${nf(r.typed)}</span><span class="bbs-val2">${esc(when(r.at))}</span></li>`).join("")}</ol></details>
        <details><summary>Merge accounts</summary><p class="bbs-muted">Count an old account as a new one. Their time, messages and records add together.</p><div class="bbs-btns left"><input class="bbs-in" data-f="from" placeholder="old account's user ID" value="${esc(form.from)}"><input class="bbs-in" data-f="to" placeholder="new account's user ID" value="${esc(form.to)}"><button class="bbs-btn go sm" data-act="merge">Merge</button></div>
          <ol class="bbs-mini">${everyone.filter(p => p.merged).map(p => `<li><span class="bbs-name">${nm(p.uid)} → ${nm(p.merged)}</span><button class="bbs-btn sm" data-unmerge="${esc(p.uid)}">Undo</button></li>`).join("")}</ol></details>
        <details><summary>Milestones</summary><ol class="bbs-mini">${ms.map(m => `<li><span class="bbs-name">${esc(m.name)} <small>${esc(when(m.at, true))}</small></span><button class="bbs-btn sm" data-msedit="${m.id}">Edit</button><button class="bbs-btn sm warn" data-msdel="${m.id}">Remove</button></li>`).join("")}</ol>
          <div class="bbs-msform"><input class="bbs-in" data-m="name" placeholder="Name"><input class="bbs-in" data-m="at" type="datetime-local" step="1"><input class="bbs-in" data-m="note" placeholder="Note (optional)"><input type="hidden" data-m="id"><button class="bbs-btn go sm" data-act="mssave">Save milestone</button></div></details>
        <details><summary>The call's end</summary><p class="bbs-muted">${c.live ? "The call is going." : "The call ended " + esc(exactTime(c.end)) + "."} Set when it ended, or say it didn't.</p><div class="bbs-btns left"><input class="bbs-in" data-f="end" type="datetime-local" step="1"><button class="bbs-btn sm warn" data-act="endset">It ended then</button><button class="bbs-btn sm" data-act="endclear">It didn't end</button></div></details>
        <details><summary>Time zones</summary><p class="bbs-muted">Add someone's time zone for them (people without BetterBAC, or to fix a wrong one). If their BetterBAC shares a different one later, theirs shows. If they turned sharing off, nothing shows.</p>
          <div class="bbs-btns left"><select class="bbs-in" data-f="tzu">${tzPeople.map(p => `<option value="${esc(p.uid)}"${form.tzu === p.uid ? " selected" : ""}>${esc(p.gname || p.name || p.uid)}</option>`).join("")}</select><input class="bbs-in" data-f="tzz" list="${ui.tzListId}" placeholder="Time zone, like America/Chicago" value="${esc(form.tzz)}"><button class="bbs-btn sm go" data-act="tzset">Save</button></div>
          <datalist id="${ui.tzListId}">${TZ.all().map(z => `<option value="${esc(z)}"></option>`).join("")}</datalist>
          <ol class="bbs-mini">${tzPeople.map(p => { const r = tzBy.get(p.uid), z = TZ.pick(r); return `<li><span class="bbs-name">${esc(p.gname || p.name || p.uid)}</span><span class="bbs-val2">${r && r.off ? "turned sharing off" : z ? `${esc(TZ.name(z))} · ${esc(TZ.time(z))} · ${z === r.self ? "from their BetterBAC" : "added by an admin"}` : "not known"}</span>${r && r.admin ? `<button class="bbs-btn sm" data-tzclear="${esc(p.uid)}">Remove the admin one</button>` : ""}</li>`; }).join("")}</ol></details>
        <details><summary>Leave someone out</summary><div class="bbs-btns left"><input class="bbs-in" data-f="out" placeholder="user ID"><button class="bbs-btn sm warn" data-act="outon">Leave out</button><button class="bbs-btn sm" data-act="outoff">Count again</button></div>
          <ol class="bbs-mini">${everyone.filter(p => p.out).map(p => `<li><span class="bbs-name">${nm(p.uid)} <small>${esc(p.uid)}</small></span><span class="bbs-val2">left out</span></li>`).join("")}</ol></details>
        <details><summary>Everyone (user IDs)</summary><ol class="bbs-mini">${everyone.filter(p => !p.merged).map(p => `<li><span class="bbs-name">${esc(p.gname || p.name || "?")} <small>${esc(p.uid)}</small></span><span class="bbs-val">${hms(p.tms)}</span><span class="bbs-val2">${nf(p.tmsgs)} msgs</span></li>`).join("")}</ol></details>
        <div class="bbs-note">${ui.admNote && Date.now() - ui.admNote[1] < 8e3 ? esc(ui.admNote[0]) : ""}</div>`;
    }
    async function adminAct(el) {
      const post = (p, b = {}) => api(p, Object.assign({ key: env.key() }, b)), note = t => { ui.admNote = [t, Date.now()]; const n = $(".bbs-note"); if (n) n.textContent = t; };
      const val = k => (root.querySelector(`[data-f="${k}"]`) || {}).value || "", mval = k => (root.querySelector(`[data-m="${k}"]`) || {}).value || "";
      const toMs = v => (v ? new Date(v).getTime() : NaN), done = async (r, ok) => { note(r && r.ok ? ok : (r && r.j && r.j.error) || "Didn't work."); if (r && r.ok) await ui.load(true); };
      const act = el.dataset.act;
      if (el.dataset.sadm) {   // a reply to a suggestion (they see it in BetterBAC), or hide it
        const li = el.closest("[data-sid]"), id = +li.dataset.sid, k = el.dataset.sadm;
        if (k === "hide") return done(await post("/bb/admin/suggest-hide", { id }), "Hidden.");
        const text = k === "custom" ? (li.querySelector("[data-sreply]").value || "").trim() : "";
        if (k === "custom" && !text) return note("Write the reply first.");
        const r = await post("/bb/admin/reply", { id, status: k, note: text }); note(r.ok ? (r.j.sent ? "Sent. They'll see it in BetterBAC." : "Already sent.") : (r.j && r.j.error) || "Didn't work."); if (r.ok && env.sugCheck) setTimeout(env.sugCheck, 1500); return drawAdmin();
      }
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
      if (act === "tzset") { const uid = val("tzu"), z = val("tzz").trim(); form.tzu = uid; form.tzz = z; if (!uid) return note("Pick someone."); if (!z) return note("Type or pick a time zone."); const r = await post("/bb/admin/tz", { uid, tz: z }); if (r.ok) form.tzz = ""; ui.tzAt = 0; return done(r, "Saved."); }
      if (el.dataset.tzclear) { ui.tzAt = 0; return done(await post("/bb/admin/tz", { uid: el.dataset.tzclear, tz: "" }), "Removed."); }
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
      const gp = t.closest("[data-go]"); if (gp) return go(gp.dataset.go);
      if (t.closest("[data-lcopen]")) return env.lc && env.lc.open();
      const hg = t.closest("[data-hgo]"); if (hg) { const [md, d] = hg.dataset.hgo.split(":"); ui.hmode = md; ui.hsel = clampDay(d); ui.hmonth = ui.hsel.slice(0, 7); if (md === "month") { ui.hmonth = d.slice(0, 7); ui.hsel = clampDay(d); } go("history"); drawHist(); const c = $(".bbs-hist"); if (c && c.scrollIntoView) c.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      const mt = t.closest("[data-metric]"); if (mt) { ui.metric = mt.dataset.metric; return drawBoard(); }
      const pe = t.closest("[data-period]"); if (pe) { ui.period = pe.dataset.period; return drawBoard(); }
      const op = t.closest("[data-ovp]"); if (op) { ui.ovp = op.dataset.ovp; return drawToday(); }
      const sb = t.closest("[data-star]"); if (sb && env.stars) { const on = env.stars.toggle(sb.dataset.star); sb.classList.toggle("on", on); sb.querySelector("span").textContent = on ? "Starred" : "Star"; if (env.toast) env.toast(on ? "Starred. BetterBAC tells you when they join the call." : "Not starred anymore.", on ? "success" : "info"); return; }
      const ach = t.closest("[data-ach]"); if (ach) return openAch(ach.dataset.ach);
      const hm = t.closest("[data-hmode]"); if (hm) { ui.hmode = hm.dataset.hmode; if (ui.hmode === "month") ui.hsel = clampDay(ui.hmonth + "-01"); return drawHist(); }
      const hn = t.closest("[data-hnav]"); if (hn && !hn.disabled) {
        const dir = +hn.dataset.hnav;
        if (ui.hmode === "year") ui.hsel = clampDay(`${+ui.hsel.slice(0, 4) + dir}-${dir > 0 ? "01-01" : "12-31"}`);
        else { const [yy, mm] = ui.hmonth.split("-").map(Number), d = new Date(Date.UTC(yy, mm - 1 + dir, 1)); ui.hmonth = d.toISOString().slice(0, 7); if (ui.hmode === "month") ui.hsel = clampDay(ui.hmonth + "-01"); }
        return drawHist();
      }
      const hd = t.closest("[data-hday]"); if (hd && !hd.disabled) { ui.hsel = hd.dataset.hday; if (ui.hmode === "month") ui.hmode = "day"; return drawHist(); }
      const sk = t.closest("[data-sugkind]"); if (sk) { ui.sugKind = sk.dataset.sugkind; for (const x of $$("[data-sugkind]")) x.classList.toggle("on", x === sk); return; }
      if (t.closest("[data-sugsend]")) return sendSug();
      const pw = t.closest(".bbs-profwrap"), pdat = pw && ui.pd.get(pw);
      const py = t.closest("[data-pyear]"); if (py) return drawPHeat(+py.dataset.pyear, pw);
      if (t.closest("[data-pcard]")) return copyCard(pdat || ui.profile);
      if (t.closest("[data-wrapped]")) return openWrapped(pdat || ui.profile);
      const wk = t.closest("[data-wper]"); if (wk) return openWrapped(ui.wrapD, wk.dataset.wper);
      if (t.closest(".bbs-wslide")) { const sl = $$(".bbs-wslide"), i = sl.findIndex(x => !x.hidden); if (i >= 0 && i < sl.length - 1) { sl[i].hidden = true; sl[i + 1].hidden = false; const dots = $$(".bbs-wdots i"); dots.forEach((x, j) => x.classList.toggle("on", j === i + 1)); } return; }
      const o = t.closest("[data-open]"); if (o) return env.open(CONFIG.SITE + o.dataset.open);
      const add = t.closest("[data-add]"); if (add) return (async () => { await api("/bb/addme/done", { key: env.key(), uid: add.dataset.add, status: add.dataset.st }); ui.addList = (ui.addList || []).filter(x => x.uid !== add.dataset.add); drawAdd(ui.addList); })();
      const a = t.closest("[data-act],[data-unmerge],[data-block],[data-msdel],[data-hide],[data-msedit],[data-sadm],[data-tzclear]"); if (a) return adminAct(a);
      const gb = t.closest("[data-goboard]"); if (gb) { const [m, pe] = gb.dataset.goboard.split("|"); return goBoard(m, pe, pdat ? pdat.uid : ui.profile && ui.profile.uid); }
      const bp = t.closest("[data-bpick]"); if (bp) return;
      const tv = t.closest("[data-triv]"); if (tv && !tv.disabled) return answerTrivia(+tv.dataset.triv);
      if (t.closest("[data-pv],[data-prm],[data-pnew],[data-pkind],[data-pas]")) return pollAct(t);
      if (t.closest("[data-wspin],[data-wrm],[data-waddb],[data-wcall],[data-wclear],[data-wsel],[data-wnewb],[data-wncreate],[data-wwt],[data-wrenb],[data-wdel]")) return wheelAct(t);
      const pk = t.closest("[data-peak]"); if (pk && !t.closest("[data-p]")) return openPeak(pk.dataset.peak);
      const p = t.closest("[data-p]"); if (p && !t.closest("summary")) return openProfile(p.dataset.p);
    });
    root.addEventListener("keydown", e => { const wa = e.target.closest && e.target.closest("[data-wadd]"); if (wa && e.key === "Enter") { const b = $("[data-waddb]"); if (b) b.click(); return; } const a = e.target.closest && e.target.closest("[data-pa]"); if (a && e.key === "Enter") { const b = $(`[data-pas="${a.dataset.pa}"]`); if (b) b.click(); } });
    root.addEventListener("change", e => {
      const c = e.target.closest("[data-cmp]"), pw = c && c.closest(".bbs-profwrap"), d = pw && ui.pd.get(pw); if (c && c.value && d) openCompare(d.uid, c.value);
      const pk = e.target.closest("[data-ppick]"); if (pk && pk.value) { ui.pUid = pk.value; drawProfilePage(); }
      const bp = e.target.closest("[data-bpick]"); if (bp && bp.value) { ui.bUid = bp.value; drawBuddies(); }
      const wl = e.target.closest("[data-wlock]"); if (wl) { const w = curWheel(); if (w) api("/bb/wheel/edit", { key: env.key(), id: w.id, locked: wl.checked }).then(r => { if (r.ok && r.j.wheels) { ui.wv = null; setWheels(r.j); } }); }
      const tm = e.target.closest("[data-tmute]"); if (tm && tm.value && env.tempMute) {
        const u = tm.dataset.tmute, v = tm.value, T = env.tempMute;
        if (v === "off") T.unmute(u); else if (v === "custom") T.custom(u); else if (v === "eod") { const dd = new Date(); dd.setHours(24, 0, 0, 0); T.mute(u, dd - Date.now()); } else T.mute(u, +v);
        const l = T.left(u); tm.options[0].textContent = l ? "Temp muted · " + hms(l) + " left" : "Temp mute"; tm.value = "";
      }
    });
    root.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.f; if (k && k in form) form[k] = e.target.value; if (e.target.classList.contains("bbs-sugt")) $(".bbs-sugn").textContent = e.target.value.length + " / 1000"; });

    /* ---- loading and the clock ---- */
    async function drawLc(maxAge) {   // the Longest calls page: BAC's place on the board, everything going, the longest calls of all time, this install's checks
      if (!env.lc) return;
      ui.lcAt = Date.now(); const d = await env.lc.board(maxAge);
      if (d) ui.lc = d;
      if (ui.page === "lc") { if (ui.lc) renderLc(); else $(".bbs-lcme").innerHTML = '<h2>The longest calls board</h2><p class="bbs-muted">Couldn\'t reach the board. Trying again soon.</p>'; }
      drawLcOv();
    }
    const lcgi = g => { const w = String(g.name || "").split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x)), f = s => Array.from(s.replace(/^[^\p{L}\p{N}]+/u, ""))[0] || "", ini = ((w[0] ? f(w[0]) : "") + (w[1] ? f(w[1]) : "")).toUpperCase() || "#"; let hu = 0; for (const c of String(g.name || "")) hu = (hu * 31 + c.codePointAt(0)) % 360;
      return `<span class="bbs-lcgi" style="background:hsl(${hu} 45% 38%)" aria-hidden="true">${esc(ini)}${g.icon ? `<img src="${esc(g.icon)}" alt="" onerror="this.remove()">` : ""}</span>`; };   // (the group chat's picture, or its initials when it has none: like on the board)
    function lcView(d) {   // BAC's place: the board's calls, longest first, and which one is BAC's
      const now = Date.now() + env.lc.off(), list = env.lc.ranked(d, now), c = call(), i = c && c.live ? list.findIndex(g => g.start === c.start) : -1;
      const R = d.record, rms = R.hours * HOUR, best = list.concat(d.hof || []).sort((a, b) => b.ms - a.ms)[0] || null;
      return { now, list, i, me: list[i] || null, R, rms, best, passed: !!best && best.ms >= rms, rEnd: when(Date.parse(R.ended + "T12:00:00Z")) };
    }
    function renderLc() {
      const d = ui.lc, v = lcView(d), { list, i, me, R, rms, best, passed, rEnd } = v;
      let h = '<div class="bbs-cardh"><h2>The longest calls board</h2><button class="bbs-btn sm" data-lcopen>Open the board</button></div>';
      if (me) {
        h += `<div class="bbs-lcrank">#${i + 1}<span> of ${list.length} ${list.length === 1 ? "call" : "calls"} going right now</span></div><div class="bbs-lctime"${me.ok ? ` data-lcstart="${me.start}"` : ""}>${left(me.ms)}</div>`;
        h += `<p class="bbs-muted">${me.ok ? "" : "Stopped at its last check: it catches up when it's checked again. "}Checked ${esc(ago(me.checked))}${me.checkers > 1 ? ` by ${me.checkers} people` : ""}. ${me.inCall != null ? me.inCall + " in the call, " : ""}${me.size} in the GC.</p>`;
        if (!passed) { const pct = Math.min(100, me.ms / rms * 100); h += `<div class="bbs-bar bbs-lcbar"><i style="width:${pct.toFixed(2)}%"></i></div><div class="bbs-row"><span>${pct.toFixed(1)}% of the world record</span><span${me.ok ? ` data-lcleft="${me.start + rms}"` : ""}>${left(rms - me.ms)}</span></div><p class="bbs-muted">The world record is ${esc(R.name)}, ${esc(R.by)}'s group: ${nf(R.hours)} hours, ended ${esc(rEnd)}. BAC reaches it ${esc(when(me.start + rms, true))} if the call keeps going.</p>`; }
        else h += `<p>${best === me ? "BAC" : esc(best.name)} passed the world record (${esc(R.name)}, ${esc(R.by)}'s group, ${nf(R.hours)} hours) on ${esc(when(best.start + rms))}.</p>`;
      } else h += '<p class="bbs-muted">BAC isn\'t on the board right now. It shows up within a few minutes of a check, as long as the call is going and has lasted 100 hours or more.</p>';
      $(".bbs-lcme").innerHTML = h;
      $(".bbs-lclive").innerHTML = list.length ? list.map((g, k) => `<li class="${k === i ? "me" : ""}"><span class="bbs-rank">${k + 1}</span>${lcgi(g)}<span class="bbs-lcn">${esc(g.name)}<small>${g.ok ? "checked " + esc(ago(g.checked)) : "stopped at its last check, " + esc(ago(g.checked))}${g.checkers > 1 ? ` · ${g.checkers} people checking` : ""}${g.size ? ` · ${g.size} in the group` : ""}</small></span><span class="bbs-val2"${g.ok ? ` data-lcstart="${g.start}"` : ""}>${left(g.ms)}</span></li>`).join("") : '<li class="bbs-muted">No calls of 100 hours or more going right now.</li>';
      const calls = list.map((g, k) => ({ x: g, ms: g.ms, going: true, mine: k === i })).concat((d.hof || []).map(x => ({ x, ms: x.ms, going: false }))).sort((a, b) => b.ms - a.ms).slice(0, 20);   // (every call, going or ended, longest first)
      const rows = calls.concat([{ wr: true, ms: rms }]).sort((a, b) => b.ms - a.ms); let n = 0;
      $(".bbs-lchof").innerHTML = rows.map(({ x, ms, wr, going, mine }) => wr ? `<li><span class="bbs-rank">${++n}</span><span class="bbs-lcgi star" aria-hidden="true">★</span><span class="bbs-lcn">${esc(R.name)}<small>${esc(R.by)}'s group · ${passed ? "the previous world record" : "the world record"} · ended ${esc(rEnd)}</small></span><span class="bbs-val2">${left(ms)}</span></li>`
        : `<li class="${mine ? "me" : ""}"><span class="bbs-rank">${++n}</span>${lcgi(x)}<span class="bbs-lcn">${esc(x.name)}<small>started ${esc(when(x.start))} · ${going ? (x.ok ? "going" : "going, stopped at its last check") : x.lost ? "last checked " + esc(when(x.checked)) : "ended " + esc(when(x.end))}</small></span><span class="bbs-val2"${going && x.ok ? ` data-lcstart="${x.start}"` : ""}>${left(ms)}</span></li>`).join("");
      const st = env.lc.status();
      $(".bbs-lcyou").innerHTML = `<h2>Your checks</h2><p class="bbs-muted">${st.on ? `BetterBAC checks the BAC call for the board every 5 minutes${st.at ? ` (last check ${esc(ago(st.at))})` : ""}. The more people check, the more it's trusted.` : st.why === "plugin" ? "The LongestCalls plugin is checking your group chats for the board, the BAC GC included, so BetterBAC leaves it to that." : st.why === "notin" ? "You're not in the BAC GC, so there's nothing for you to check." : "Off. Turn on \"Longest group calls board\" in Settings to help keep BAC checked."}</p>`;
    }
    function drawLcOv() {   // the small card on Overview
      const box = $(".bbs-lcov"); if (!box) return;
      const d = ui.lc || (env.lc && env.lc.cached && env.lc.cached()); if (!d) { box.hidden = true; return; }
      const v = lcView(d); if (!v.me) { box.hidden = true; return; }
      box.hidden = false;
      box.innerHTML = `<div class="bbs-cardh"><h2>Longest calls board</h2><button class="bbs-btn sm" data-go="lc">See it</button></div><p>BAC is <b>#${v.i + 1}</b> of ${v.list.length} ${v.list.length === 1 ? "call" : "calls"} going${v.passed ? ", past the world record." : v.me.ok ? ` · <b data-lcleft="${v.me.start + v.rms}">${left(v.rms - v.me.ms)}</b> until the world record` : ` · ${left(v.rms - v.me.ms)} until the world record (stopped at its last check)`}</p>`;
    }
    ui.load = async force => {
      if (!force && Date.now() - ui.t0 < CONFIG.STATS_EVERY) return;
      ui.t0 = Date.now();
      const r = await api(force ? "/bb/stats?fresh=" + Date.now() : "/bb/stats").catch(() => ({ ok: false }));   // (forced, like after an admin change: straight from the server)
      if (r.ok) ui.stats = r.j;
      if (env.addme) { try { ui.addList = await env.addme(); } catch (e) { ui.addList = []; } drawAdd(ui.addList); }
      drawNow(); drawToday(); drawRecap(); drawTrivia(); drawBoard(); drawAch(); drawHist(); drawFame(); drawMs(); drawFeed(); drawLinks(); drawAdmin(); if (!ui.sugAt || Date.now() - ui.sugAt > 5 * MIN) { ui.sugAt = Date.now(); drawSug(); } ui.tick(Date.now());
      if (ui.pendingBoard && ui.stats) { const pb = ui.pendingBoard; ui.pendingBoard = null; goBoard(...pb); }
      recheck(); if (ui.page === "profile" && !ui.pDrawn) drawProfilePage();
    };
    ui.tick = now => {
      tickHero(now); tickTimes(now);
      { const sig = [...liveSet()].join(",") + "|" + JSON.stringify(flagsNow()); if (sig !== ui.nowSig) { ui.nowSig = sig; if (ui.stats) drawNow(); } }   // (someone joined, left, muted or deafened)
      for (const el of $$("[data-at]")) el.textContent = dhms(+el.dataset.at - now);
      if (env.lc) {
        const ln = now + env.lc.off();
        for (const el of $$("[data-lcstart]")) { const tx = left(ln - +el.dataset.lcstart); if (el.textContent !== tx) el.textContent = tx; }
        let due = false; for (const el of $$("[data-lcleft]")) { const tx = left(+el.dataset.lcleft - ln); if (el.textContent !== tx) el.textContent = tx; if (+el.dataset.lcleft <= ln) due = true; }
        if (due && ui.lc) { if (ui.page === "lc") renderLc(); drawLcOv(); }   // (BAC just reached the world record: the page switches over right away)
        if (ui.page === "lc" && now - (ui.lcAt || 0) > 60e3) drawLc(50e3);
        if (ui.page === "overview" && now - (ui.lcAt || 0) > 5 * MIN) drawLc(4 * MIN);
      }
      if (now - ui.t0 > CONFIG.STATS_EVERY) ui.load();
      if (ui.stats && (ui.page === "boards" && ui.metric === "duos" || ui.page === "buddies")) {   // best duos: counting up while both are in, unmuted and undeafened; a new order redraws
        const dl = liveDuos(ui.stats), sig = "duos|" + dl.slice(0, 50).map(d => d[0] + "&" + d[1]).join(",");
        if (ui.page === "boards" && sig !== ui.lbSig) drawBoard();
        const by = new Map(dl.map(d => [d[0] + "|" + d[1], d]));
        for (const el of $$("[data-duo]")) { const d = by.get(el.dataset.duo); if (!d) continue; const tx = hms(d[2]); if (el.textContent !== tx) el.textContent = tx; if (el.classList.contains("bbs-up") !== !!d[4]) el.classList.toggle("bbs-up", !!d[4]); }
      }
      if (ui.page === "boards" && ui.stats && ui.metric !== "duos") {   // the leaderboards move while you look: a new order redraws, new messages and talking change the numbers in place
        const s = ui.stats, la = liveAdd(s), ll = liveList(boardList(s), ui.metric, s, la);
        if (lbSig(ll) !== ui.lbSig) drawBoard();
        if (["msgs", "talk", "speech", "stream", "cam"].includes(ui.metric)) {
          const f = ui.metric === "msgs" ? v => nf(v) + " msgs" : v => hms(v), by = new Map(ll.map(x => [x[0], [x[1], x[2]]])), talking = env.talkingNow ? env.talkingNow() : new Set();
          ui.upTill = ui.upTill || {};
          for (const el of $$(".bbs-lb [data-lvu]")) {
            const u = el.dataset.lvu, r = by.get(u); if (!r) continue; const tx = f(r[0]);
            if (el.textContent !== tx) { if (el.textContent) ui.upTill[u] = now + (ui.metric === "msgs" ? 4000 : 1600); el.textContent = tx; }
            const up = (ui.upTill[u] || 0) > now;   // (glows only while the number is actually going up)
            if (el.classList.contains("bbs-up") !== up) el.classList.toggle("bbs-up", up);
          }
        }
        const msp = $(".bbs-lbsum [data-myspeech]"); if (msp) { const ms = env.mySpeech(), tx = ms >= 1000 ? hms(ms) : "not talking"; if (msp.textContent !== tx) msp.textContent = tx; msp.classList.toggle("bbs-up", ms >= 1000); }
        const mc = $(".bbs-lbsum [data-lvm]"); if (mc) { const tx = nf(+mc.dataset.lvm + Object.values(la.msgs).reduce((a, v) => a + v, 0)); if (mc.textContent !== tx) mc.textContent = tx; }
      }
      if (ui.page === "history" && ui.stats) { const f = fameItems(); if (f.sig !== ui.fameSig) drawFame(); }
      if (ui.page === "polls" && now - (ui.pollAt || 0) > 30e3) { ui.pollAt = now; drawPolls(); }
      if (ui.page === "wheel") {   // how often to look: every second while it spins, every 3 seconds for 5 minutes after you opened it or touched it, then every 20 seconds (it's one request each time)
        const sn = now + (ui.wOff || 0), spin = (ui.wheels || []).some(w => w.spin && sn < w.spin.at + w.spin.dur + 2000), busy = now - (ui.wTouch || 0) < 5 * MIN;
        const every = document.hidden ? 60e3 : spin ? 1000 : busy ? 3000 : 20e3;
        if (now - (ui.wheelAt || 0) > every) { ui.wheelAt = now; loadWheel(); }
      }
      { const n = env.polls ? env.polls() : 0, b = $('.bbs-menu [data-go="polls"]'); if (b && b.dataset.n !== String(n)) { b.dataset.n = n; b.innerHTML = "Polls" + (n ? `<i class="bbs-badge">${n}</i>` : ""); } }   // (new votes every 30 seconds while you look)   // (Records: a new record right now shows right away)
      if (ui.page === "history" && ui.busy) { const hk = Math.floor(now / 36e5); if (hk !== ui.busyHour) { ui.busyHour = hk; if (now - ui.busyAt > 10 * MIN) drawBusy(); else renderBusy(); } }   // (the "now" square moves on each hour)
      if (ui.page === "tz") { const mk = Math.floor(now / 6e4); if (mk !== ui.tzMin) { ui.tzMin = mk; if (now - (ui.tzAt || 0) > 5 * MIN) drawTz(true); else renderTz(); } }   // (the clocks move on each minute)
    };
    if (!env.key) for (const k of ["polls", "wheel"]) { const mb = $(`.bbs-menu [data-go="${k}"]`); if (mb) mb.hidden = true; }   // (on the website: polls and the wheels are in Discord only)
    ui.redraw = () => { drawButtons(); drawAdmin(); drawLinks(); recheck(); };
    ui.openProfile = openProfile; ui.closeModal = closeModal; ui.goBoard = (m, p, u) => goBoard(m, p, u); ui.selWheel = id => { if (id) { ui.wSel = id; ui.wv = null; } loadWheel(); };
    function goBoard(metric, period, uid) {   // from a profile: that leaderboard, scrolled to, with their row lit up
      if (env.solo) { if (env.openTab) return env.openTab(metric, period, uid); return closeModal(); }
      closeModal(); ui.metric = metric; if (period) ui.period = period; go("boards", true);
      if (!ui.stats) { ui.pendingBoard = [metric, period, uid]; return; }
      drawBoard();
      const sec = $(".bbs-lb").closest("section"); if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      ui.flash = uid ? { uid, until: Date.now() + 2200 } : null;
      const row = uid && [...$$(".bbs-lb li[data-p]")].find(li => li.dataset.p === uid);
      if (row) { row.classList.remove("flash"); void row.offsetWidth; row.classList.add("flash"); }
    }
    ui.goBoard = goBoard;
    let first = "overview"; try { first = (env.loadPage ? env.loadPage() : localStorage.getItem("bbs-page")) || "overview"; } catch (e) { /* */ }
    if (!env.solo) go(env.page || first, true);
    drawButtons(); ui.loadP = ui.load(true); ui.tick(Date.now());   // (load first: it marks when it started, so the clock doesn't start a second one)
    return ui;
  },
};
const addDay = (day, n) => { const [y, m, d] = day.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

// The Discord side of the tab: the item under Quests, the page around StatsUI, and what StatsUI needs from Discord.
const Tab = {
  page: null, ui: null, side: null, sideUi: null,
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
    if (svg) { const w = svg.getAttribute("width") || 24, h = svg.getAttribute("height") || 24; svg.outerHTML = `<svg class="bbac-nav-ic" width="${w}" height="${h}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${BAC_ICON}"/></svg>`; }
    const go = e => { e.preventDefault(); e.stopPropagation(); this.openSide(); };
    copy.addEventListener("click", go, true); copy.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") go(e); });
    item.insertAdjacentElement("afterend", copy);
    if (this.side) this.select(true);   // (Discord redrew the list while the page was open)
  },
  // The page: it shows in the big area to the right of the DM list, where Friends, Nitro Home and Shop show, and goes away
  // when you go anywhere else in Discord. (The timers open the same thing as a popup instead.)
  area() {
    const mine = document.querySelector(".bbac-nav"); if (!mine) return null;
    const side = mine.closest('[class*="sidebar"]');
    let area = side && side.nextElementSibling;
    if (!area || area.getBoundingClientRect().width < 300) area = document.querySelector('[class*="page_"]');
    return area && area.getBoundingClientRect().width >= 300 ? area : null;
  },
  openSide(page, moved) {
    if (this.side && this.side.isConnected) { if (page && this.sideUi) this.sideUi.go(page); return; }
    // Like Discord's own tabs, it leaves wherever you were (the GC, a DM, Shop): Friends goes under it, so nothing else is open.
    // (So the GC isn't left open underneath, reading its messages.)
    if (!moved && location.pathname !== "/channels/@me" && Discord.transitionTo) {
      try { Discord.transitionTo("/channels/@me"); } catch (e) { /* then it opens over where you are */ }
      return setTimeout(() => this.openSide(page, true), 150);
    }
    const area = this.area(); if (!area) return this.open(page);   // (couldn't find that area: the popup instead)
    this.closeSide(true);
    const sp = document.createElement("div"); sp.className = "bbac-side"; this.side = sp; this.sideArea = area; this.sidePath = location.pathname;
    let bg = ""; for (let el = area; el && !bg; el = el.parentElement) { const c = getComputedStyle(el).backgroundColor; if (c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c)) bg = c; }
    if (bg) sp.style.background = bg;   // the same background as Discord's own pages
    sp.innerHTML = `<header class="bbac-sidetop"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg><h1>Back And Committed</h1><span class="bbac-sub">BetterBAC ${App.version}</span></header><div class="bbac-sidebody"><div class="bbac-sidein"></div></div>`;
    if (getComputedStyle(area).position === "static") { area.style.position = "relative"; this.areaPos = true; }
    area.appendChild(sp);
    this.select(true);
    this.sideUi = StatsUI.mount(sp.querySelector(".bbac-sidein"), Object.assign(this.env(), page ? { page } : {}));
    this.offNav = e => {   // clicking anything that goes somewhere else in Discord closes the page
      const t = e.target; if (!t || !t.closest || t.closest(".bbac-side,.bbac-nav,.bbac-solo,.bbac-page,.bbac-ring")) return;
      if (t.closest('a[href], [role="treeitem"], [data-list-item-id]')) this.closeSide();
    };
    document.addEventListener("click", this.offNav, true);
  },
  closeSide(quiet) {
    const had = !!this.side;
    if (this.side) this.side.remove();
    this.side = null; this.sideUi = null;
    if (this.areaPos && this.sideArea) this.sideArea.style.position = "";
    this.areaPos = false; this.sideArea = null;
    if (this.offNav) { document.removeEventListener("click", this.offNav, true); this.offNav = null; }
    this.select(false);
  },
  // While the page is open, our item looks selected and the one Discord has selected doesn't. Discord's items are all built the
  // same way, so it compares the selected one with a plain one, part by part: wherever their colors differ (the row's background,
  // the name, the icon), the selected one gets the plain colors and ours gets the selected ones. They're inline styles, which
  // Discord leaves alone when it redraws; it does put its own look back now and then, so this runs again every second.
  select(on) {
    const PROP = { Bg: "background-color", Fg: "color" };
    const put = (el, k, v) => { if (!(("bbacWas" + k) in el.dataset)) el.dataset["bbacWas" + k] = el.style.getPropertyValue(PROP[k]); el.style.setProperty(PROP[k], v, "important"); };
    const undo = el => { for (const k of ["Bg", "Fg"]) if (("bbacWas" + k) in el.dataset) { const w = el.dataset["bbacWas" + k]; if (w) el.style.setProperty(PROP[k], w); else el.style.removeProperty(PROP[k]); delete el.dataset["bbacWas" + k]; } delete el.dataset.bbacTab; };
    if (!on) { for (const el of document.querySelectorAll("[data-bbac-tab]")) undo(el); this.look = null; return; }
    const mine = document.querySelector(".bbac-nav"), list = mine && mine.parentElement; if (!list) return;
    const cls = el => el.getAttribute("class") || "";
    const marked = el => /selected/i.test(cls(el)) || el.getAttribute("aria-current") === "page" || el.getAttribute("aria-selected") === "true";
    const nodes = root => [root, ...root.querySelectorAll("*")];
    const pathOf = (root, el) => { const p = []; while (el && el !== root) { p.unshift([...el.parentElement.children].indexOf(el)); el = el.parentElement; } return p; };
    const at = (root, p) => p.reduce((e, i) => e && e.children[i], root);
    const scope = mine.closest('ul, [role="list"]') || list;
    const items = [...scope.querySelectorAll('li, [role="listitem"]')].filter(el => el !== mine && !mine.contains(el) && !el.contains(mine) && el.querySelector("a") && !el.querySelector('li, [role="listitem"]'));
    const chosen = items.filter(el => nodes(el).some(marked)), plain = items.filter(el => !chosen.includes(el) && !el.matches(":hover"));
    const ref = plain.find(el => el.querySelector('a[href="/message-requests"]')) || plain.find(el => !/\/channels\/@me\/\d/.test((el.querySelector("a") || {}).getAttribute ? el.querySelector("a").getAttribute("href") || "" : "")) || plain[0];
    if (ref) for (const it of chosen) {
      const w = it.getBoundingClientRect().width || 1, diffs = [];
      for (const e of nodes(it)) {
        if (e.dataset.bbacTab) continue;
        const p = pathOf(it, e), t = at(ref, p); if (!t) continue;
        const a = getComputedStyle(e), b = getComputedStyle(t), wide = e.getBoundingClientRect().width >= w * 0.6;
        const bg = wide && a.backgroundColor !== b.backgroundColor, fg = a.color !== b.color;
        if (bg || fg) diffs.push({ e, p, bg: bg ? [a.backgroundColor, b.backgroundColor] : null, fg: fg ? [a.color, b.color] : null });
      }
      if (diffs.length && !this.look) this.look = diffs.map(d => ({ p: d.p, bg: d.bg && d.bg[0], fg: d.fg && d.fg[0] }));   // what "selected" looks like, for ours
      for (const d of diffs) { if (d.bg) put(d.e, "Bg", d.bg[1]); if (d.fg) put(d.e, "Fg", d.fg[1]); d.e.dataset.bbacTab = "off"; }
    }
    const paint = (t, bg, fg) => { if (!t || t.dataset.bbacTab) return; if (bg) put(t, "Bg", bg); if (fg) put(t, "Fg", fg); t.dataset.bbacTab = "on"; };
    if (this.look && this.look.some(x => x.bg)) for (const x of this.look) paint(at(mine, x.p), x.bg, x.fg);
    else {   // (nothing to copy from, or Discord draws its highlight some other way: Discord's own colors for a selected item)
      if (this.look) for (const x of this.look) if (x.fg) paint(at(mine, x.p), null, x.fg);
      const t = [...mine.querySelectorAll("*")].find(e => /interactive/i.test(cls(e))) || (mine.querySelector("a") || mine).parentElement || mine;
      if (t && !t.dataset.bbacTab) { put(t, "Bg", "var(--background-modifier-selected, rgba(78, 80, 88, 0.6))"); put(t, "Fg", "var(--interactive-active, #fff)"); t.dataset.bbacTab = "on"; }
    }
  },
  open(page) {
    if (this.page) { if (this.ui) this.ui.go(page || "overview"); return; }
    const p = document.createElement("div"); p.className = "bbac-page"; this.page = p;
    p.innerHTML = `<div class="bbac-wrap"><header class="bbac-top"><div><h1>Back And Committed</h1><div class="bbac-sub">BetterBAC ${App.version}</div></div><button class="bbac-x" aria-label="Close">✕</button></header><div class="bbac-body"></div></div>`;
    p.querySelector(".bbac-x").onclick = () => this.close();
    p.addEventListener("mousedown", e => { if (e.target === p) this.close(); });   // clicking outside the page closes it
    p.addEventListener("keydown", e => { if (e.key === "Escape") { const m = p.querySelector(".bbs-modal:not([hidden])"); if (m) m.hidden = true; else this.close(); } });
    document.body.appendChild(p); p.tabIndex = -1; p.focus();
    this.ui = StatsUI.mount(p.querySelector(".bbac-body"), Object.assign(this.env(), { page: page || "overview" }));
  },
  covered() {   // is something of Discord's (its settings, a box) on top of where the page goes?
    const a = this.area(); if (!a) return true;
    const r = a.getBoundingClientRect(), el = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 240));
    return !el || !a.contains(el);
  },
  openSettings() {   // from BetterDiscord's plugin list: close Discord's settings (Escape, like you'd press it) and open ours
    if (!document.querySelector(".bbac-nav")) return this.open("settings");   // (the tab is off: the popup)
    const esc = () => { for (const type of ["keydown", "keyup"]) document.dispatchEvent(new KeyboardEvent(type, { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true })); };
    const t0 = Date.now(); let sent = 0, last = 0;
    const step = () => {
      if (!this.covered()) return this.openSide("settings");
      if (Date.now() - t0 > 2500) return this.open("settings");   // (Discord's settings are still in the way: ours go on top)
      if (sent < 3 && Date.now() - last > 350) { esc(); sent++; last = Date.now(); }
      setTimeout(step, 50);
    };
    step();
  },
  profile(uid) {   // just someone's BetterBAC profile, on top of whatever's open (the Discord profile badge and the dots open this)
    if (this.side && this.sideUi) return this.sideUi.openProfile(uid);
    if (this.page && this.ui) return this.ui.openProfile(uid);
    if (this.solo) this.solo.remove();
    const p = document.createElement("div"); p.className = "bbac-solo"; this.solo = p; document.body.appendChild(p);
    const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    const close = () => { p.remove(); if (this.solo === p) { this.solo = null; this.soloUi = null; } document.removeEventListener("keydown", onKey, true); };
    document.addEventListener("keydown", onKey, true);
    p.addEventListener("mousedown", e => e.stopPropagation());   // so Discord doesn't take clicks in it as clicks outside its profile
    this.soloUi = StatsUI.mount(p, Object.assign(this.env(), { solo: true, onClose: close, openTab: (m, pe, u) => { close(); this.openSide(); const ui = this.sideUi || this.ui; if (ui) ui.goBoard(m, pe, u); } }));
    this.soloUi.openProfile(uid);
  },
  env() {   // what StatsUI needs from Discord
    return {
      api: (path, body) => body ? P.json(CONFIG.API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) : path === "/bb/stats" ? Stats.get(55e3) : P.json(CONFIG.API + path),   // (the leaderboards: the copy the rest of BetterBAC shares)
      me: () => Discord.me(), who: uid => Discord.person(uid), key: () => Reporter.key, ready: () => !!Reporter.okAt,
      call: () => App.callInfo(), inCall: () => (Discord.gc() ? Discord.inCall() : null), voiceFlags: () => (Discord.gc() ? Discord.voiceFlags() : null),
      sugCheck: () => { SugAlerts.at = 0; SugAlerts.st = null; },
      msgsAfter: id => (Discord.gc() && id ? Reporter.seenAfter(id) : {}), talkSince: at => Talk.since(at, Date.now()), speechNow: () => Talk.current(Date.now()), talkingNow: () => Talk.talking(Date.now()), talkLast: () => Talk.lastAny(Date.now()), talkLasts: () => Talk.lasts(Date.now()), mySpeech: () => Talk.ongoing(Discord.me(), Date.now()), polls: () => App.polls || 0, setPolls: n => { App.polls = n; }, clip: f => Clips.play(f).catch(() => {}),
      tempMute: settings.tempMute && Discord.Audio ? { left: u => TempMute.left(u), mute: (u, ms) => TempMute.mute(u, ms), unmute: u => TempMute.unmute(u, true), custom: u => TempMute.custom(u) } : null, media: () => (Discord.gc() ? Discord.media() : null),   // (what's happened since the server counted: the leaderboards move right away)
      stars: { has: uid => Alerts.has(uid), toggle: uid => Alerts.toggle(uid) },
      lc: { board: ms => LongCalls.board(ms), cached: () => LongCalls.data, ranked: (d, now) => LongCalls.ranked(d, now), off: () => LongCalls.off, status: () => LongCalls.status(), open: () => P.open(LongCalls.SITE) },
      gc: () => !!Discord.gc(), tz: () => (Discord.gc() && Reporter.key ? P.json(CONFIG.API + "/bb/tz?key=" + Reporter.key) : Promise.resolve({ ok: false, status: 403, j: {} })),
      colors: () => App.tierColors(), admin: () => !!App.me.admin, open: url => P.open(url), toast: (t, type) => P.toast(t, type),
      settings: box => SettingsPage.draw(box), settingsAgain: () => SettingsPage.again && SettingsPage.again(), savePage: () => {}, loadPage: () => null,   // (the tab always opens on Overview: nothing's remembered)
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
      foot: () => App.me.linked ? "BAC account linked." + (App.me.admin ? " You have the admin tools." : "") : (CONFIG.ADMINS.includes(Discord.me()) ? "Admin tools show up after you link your BAC account (Settings → You → Link BAC account)." : ""),
    };
  },
  close() { if (this.page) { this.page.remove(); this.page = null; this.ui = null; } },
  tick(now) {
    if (this.ui) this.ui.tick(now); if (this.soloUi) this.soloUi.tick(now);
    if (this.side) { if (!this.side.isConnected || location.pathname !== this.sidePath) this.closeSide(); else { this.select(true); if (this.sideUi) this.sideUi.tick(now); } }   // (went somewhere else some other way)
  },
  redraw() { if (this.ui) this.ui.redraw(); if (this.sideUi) this.sideUi.redraw(); },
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

/* ============================================== 10. THE SETTINGS ============================================== */
// The settings are a page in the Back And Committed tab (Settings, in its menu). BetterDiscord's plugin settings just open it.
const SUBS = { confetti: "milestones", chime: "milestones" };   // these only matter while the one they're under is on
const SettingsPage = {
  draw(box) {
    box.innerHTML = "";
    const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const card = (title, note) => { const c = h("section", "bbs-card bbs-scard"); c.appendChild(h("h2", null, title)); if (note) c.appendChild(h("p", "bbs-snote", note)); box.appendChild(c); return c; };
    const row = (into, label, desc, control, cls) => {
      const r = h(control && control.type === "checkbox" ? "label" : "div", "bbs-srow" + (cls ? " " + cls : "")), t = h("div", "bbs-stxt");
      t.appendChild(h("b", null, label)); const d = h("small", null, desc || ""); d.hidden = !desc; t.appendChild(d); r.appendChild(t); if (control) r.appendChild(control); into.appendChild(r); return r;
    };
    const sw = (on, fn) => { const i = document.createElement("input"); i.type = "checkbox"; i.className = "bbs-sw"; i.checked = !!on; i.onchange = () => fn(i.checked, i); return i; };
    const feat = Object.fromEntries(FEATURES.map(([k, l, d]) => [k, [l, d]])), rows = {};
    const dim = () => { for (const [k, up] of Object.entries(SUBS)) if (rows[k]) rows[k].classList.toggle("off", !settings[up] && !(up === "milestones" && settings.cheers)); if (this.rings) this.rings.classList.toggle("off", !settings.ringtone); };
    const toggles = (c, keys) => { for (const k of keys) { const [l, d] = feat[k]; rows[k] = row(c, l, d, sw(settings[k], on => { settings[k] = on; saveSettings(); App.place(); dim(); }), SUBS[k] ? "sub" : ""); } };
    box.appendChild(h("p", "bbs-sintro", "BetterBAC reads what your Discord already shows about the BAC GC and tells the BAC server (never Discord). Turn off anything you don't want."));
    toggles(card("Timers", "Wherever Discord shows its own call timer, Discord's stays and BetterBAC's stays out."), ["headerTimer", "jumpStart", "dmTimer", "msgTimer", "voiceTimer"]);
    const ring = card("When the call rings you"); toggles(ring, ["ringScreen", "ringtone"]); this.rings = h("div", "bbs-rings"); ring.appendChild(this.rings); this.drawRings(); toggles(ring, ["ringTell"]);
    toggles(card("Milestones and celebrations"), ["milestones", "cheers", "confetti", "chime"]);
    const snd = card("Sounds"); toggles(snd, ["hourly", "achSound"]);
    const sv = document.createElement("input"); sv.type = "range"; sv.min = 0; sv.max = 100; sv.value = settings.soundVolume ?? 80; sv.className = "bbs-vol"; sv.setAttribute("aria-label", "Sounds volume");
    sv.onchange = () => { settings.soundVolume = +sv.value; saveSettings(); };
    const hear = h("button", "bbs-btn", "Play it"); hear.onclick = async () => { hear.disabled = true; if (!(await Hourly.play())) P.toast("Couldn't play it. Check your connection.", "warn"); setTimeout(() => { hear.disabled = false; }, 3600); };
    const sc = h("div", "bbs-ringc"); sc.appendChild(h("span", "bbs-muted", "Volume")); sc.appendChild(sv); sc.appendChild(hear);
    row(snd, "Hear it", "Mortimer's hourly line, at this volume.", sc);
    toggles(card("Around Discord"), ["tab", "gcButton", "gcShortcut", "nameBadges", "profileBadge"]);
    const lc = card("Longest group calls board"); toggles(lc, ["longCalls", "lcAlerts"]); const lcb = h("button", "bbs-btn", "Open the board"); lcb.onclick = () => P.open(LongCalls.SITE); row(lc, "The board", "Live proof of the longest Discord group calls, on its own website.", lcb);
    const tm = card("Temp mute"); toggles(tm, ["tempMute"]);
    const al = card("Alerts and reminders"); toggles(al, ["joinAlerts"]);
    const starBox = h("div", "bbs-stars"); al.appendChild(starBox);
    const fillStars = () => {   // the people you starred (names from Discord, or the leaderboards)
      starBox.innerHTML = ""; const list = Alerts.stars();
      if (!list.length) { starBox.appendChild(h("p", "bbs-snote", "Nobody starred yet. Open someone's profile in the tab and press Star.")); return; }
      for (const uid of list) { const p = Discord.person(uid) || [], n = p[1] || p[0] || ((Cheers.latest() || {}).people || {})[uid]?.n || uid, rm = h("button", "bbs-btn sm", "Remove"); rm.onclick = () => { Alerts.toggle(uid); fillStars(); }; row(starBox, n, "", rm, "sub"); }
    };
    fillStars(); this.again2 = fillStars;
    toggles(al, ["streakSaver", "awaySummary", "passAlerts", "passSounds", "top3Alerts"]);
    {   // which leaderboards and periods make pass cards
      const g = h("div", "bbs-passgrid"), PER = [["day", "Today"], ["week", "This week"], ["month", "This month"], ["all", "All time"]], BOARDS = Object.entries(Passes.M);
      const pp = () => { if (!settings.passPer) settings.passPer = JSON.parse(JSON.stringify(Passes.per())); return settings.passPer; }, pb = () => settings.passBoards || (settings.passBoards = {});
      const cb = (label, on, set) => { const l = h("label", "bbs-pcb"), i = document.createElement("input"); i.type = "checkbox"; i.checked = !!on; i.onchange = () => { set(i.checked); saveSettings(); }; l.appendChild(i); l.appendChild(document.createTextNode(" " + label)); return l; };
      g.appendChild(h("div", "bbs-pgl", "Pass cards for you, on:")); const r1 = h("div", "bbs-pgr"); for (const [k, l] of PER) r1.appendChild(cb(l, Passes.per().me[k], v => { pp().me[k] = v ? 1 : 0; })); g.appendChild(r1);
      g.appendChild(h("div", "bbs-pgl", "Top 10 switches between others, on:")); const r2 = h("div", "bbs-pgr"); for (const [k, l] of PER) r2.appendChild(cb(l, Passes.per().others[k], v => { pp().others[k] = v ? 1 : 0; })); g.appendChild(r2);
      g.appendChild(h("div", "bbs-pgl", "Leaderboards that make pass cards (the ones without Today/This week count as All time):")); const r3 = h("div", "bbs-pgr"); for (const [k, l] of BOARDS) r3.appendChild(cb(l, Passes.boardOn(k), v => { pb()[k] = v ? 1 : 0; })); g.appendChild(r3);
      al.appendChild(g);
    }
    toggles(al, ["tierAlerts", "pollAlerts", "wheelAlerts", "sugAlerts", "sugSounds"]);
    const you = card("You");
    row(you, "Count me on the leaderboards", "Your call time and message count show on the BAC leaderboards. Turn this off to be left out (your messages are never read either way).", sw(!App.me.out, async (on, el) => {
      const r = await P.json(CONFIG.API + "/bb/optout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: Reporter.key, out: !on }) }).catch(() => ({ ok: false }));
      if (r.ok) { App.me.out = !on; P.toast(on ? "You're counted again." : "You're off the leaderboards.", "success"); } else { el.checked = !on; P.toast("Couldn't reach the BAC server. Try again in a minute.", "error"); }
    }));
    const tzd = row(you, "Share my time zone", "", sw(settings.shareTz !== false, on => { settings.shareTz = on; saveSettings(); Reporter.soonish(1500); fillTz(); })).querySelector("small");
    const fillTz = () => { const z = TZ.here(); tzd.hidden = false; tzd.textContent = "People in the GC with BetterBAC can see what time it is for you, on the Time zones page." + (z ? ` Yours: ${TZ.name(z)} (${TZ.utc(TZ.off(z))}).` : "") + (settings.shareTz === false ? " Off: you don't show there, even if an admin added yours." : ""); };
    fillTz();
    const ab = h("button", "bbs-btn"), acct = row(you, "BAC account", "", ab), ad = acct.querySelector("small");
    const fillAcct = () => { ad.hidden = false; ad.textContent = App.me.linked ? "Linked." + (App.me.admin ? " You have the admin tools." : "") : "Optional. Linking makes this install's reports count as yours, gives you the BetterBAC stamp, and gives admins their tools in Discord."; ab.textContent = App.me.linked ? "Unlink" : "Link BAC account"; ab.classList.toggle("go", !App.me.linked); };
    ab.onclick = async () => { ab.disabled = true; try { if (App.me.linked) await App.unlink(); else await App.link(); } finally { ab.disabled = false; fillAcct(); } };
    this.again = () => App.loadMe().then(() => { if (ab.isConnected) fillAcct(); });
    fillAcct(); this.again();
    const up = card("Updates"); toggles(up, ["autoUpdate"]);
    const ub = h("button", "bbs-btn", "Check for updates"); ub.onclick = () => Updater.check(true);
    const ur = row(up, "BetterBAC " + App.version, "", ub), ud = ur.querySelector("small");
    const help = card("Help");
    const cb = h("button", "bbs-btn", "Copy timer info"); cb.onclick = () => copyTimerInfo();
    row(help, "A timer looks wrong?", "This copies what the timer spots look like in your Discord (no messages), so it can be fixed.", cb);
    const det = h("details", "bbs-diagd"); det.appendChild(h("summary", null, "What BetterBAC sees right now")); const pre = h("pre", "bbs-diag"); det.appendChild(pre); help.appendChild(det);
    const fill = () => {
      ud.hidden = false; ud.textContent = "Last check: " + Updater.last;
      if (!det.open) return;
      const c = Discord.call(), inc = Discord.inCall();
      pre.textContent = [
        "Version " + App.version + " · install …" + (Reporter.key || "").slice(-6),
        "In the BAC GC: " + (Discord.gc() ? "yes" : "no"),
        "Call Discord shows: " + (c === undefined ? "can't tell" : c ? "yes (" + c.msg + ")" : "none"),
        "People BetterBAC sees in it: " + inc.length,
        "Last report: " + (Reporter.okAt ? ago(Reporter.okAt) : "not yet") + " · " + Reporter.status + " · " + Reporter.queue.length + " messages waiting",
        "Milestones known: " + Milestones.list.length,
        "Discord's own call timer: " + (Object.keys(Spots.seen).length ? "found (" + Object.keys(Spots.seen).map(k => ({ dm: "DM list", head: "top bar", msg: "call message", voice: "voice panel" })[k] || k).join(", ") + "), so BetterBAC's stays out of there" : "not seen"),
      ].join("\n");
    };
    det.addEventListener("toggle", fill);
    fill(); const t = setInterval(() => { if (!box.isConnected) return clearInterval(t); fill(); }, 1000);
    dim();
  },
  // ringtones: one for everyone, and one per person if you like (try them, or use your own sound files)
  drawRings() {
    const box = this.rings; if (!box) return; box.innerHTML = "";
    const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const ringRow = (label, sub, value, onPick, fileKey, onRemove) => {
      const row = h("div", "bbs-srow bbs-ringrow"), t = h("div", "bbs-stxt"); t.appendChild(h("b", null, label)); if (sub) t.appendChild(h("small", null, sub));
      const sel = document.createElement("select"); sel.className = "bbs-sel";
      for (const [g, list] of RING_CHOICES()) { if (!list.length) continue; const og = document.createElement("optgroup"); og.label = g; for (const [k, l] of list) og.appendChild(new Option(l, k)); sel.appendChild(og); }
      sel.value = value || "bac"; if (sel.value !== (value || "bac")) sel.value = "bac";   // (a BAC sound that isn't on the list anymore)
      const tryB = h("button", "bbs-btn sm", "Try it"), file = document.createElement("input"); file.type = "file"; file.accept = "audio/*"; file.hidden = true;
      const fileB = h("button", "bbs-btn sm", RingFiles.get(fileKey) ? "Change file" : "Pick a file"); fileB.hidden = sel.value !== "custom";
      sel.onchange = () => { onPick(sel.value); fileB.hidden = sel.value !== "custom"; if (sel.value === "custom" && !RingFiles.get(fileKey)) file.click(); };
      tryB.onclick = () => { if (sel.value === "discord") return P.toast("That's Discord's own ring. Nothing to try here.", "info"); Ring.preview(sel.value, fileKey); };
      fileB.onclick = () => file.click();
      file.onchange = () => { const f = file.files && file.files[0]; if (!f) return; if (f.size > 2e6) return P.toast("That file is too big. Pick one under 2 MB.", "error"); const rd = new FileReader(); rd.onload = () => { RingFiles.set(fileKey, rd.result); fileB.textContent = "Change file"; P.toast("Ringtone saved.", "success"); }; rd.readAsDataURL(f); };
      const c = h("div", "bbs-ringc"); for (const x of [sel, tryB, fileB, file]) c.appendChild(x);
      if (onRemove) { const rm = h("button", "bbs-btn sm", "Remove"); rm.onclick = onRemove; c.appendChild(rm); }
      row.appendChild(t); row.appendChild(c); return row;
    };
    const head = h("div", "bbs-srow bbs-ringhead"), ht = h("div", "bbs-stxt"); ht.appendChild(h("b", null, "Ringtones")); ht.appendChild(h("small", null, "One made by BetterBAC, a BAC sound, or your own sound file. Pick one for everyone, and one for certain people if you like (that works when they have BetterBAC too)."));
    const vol = document.createElement("input"); vol.type = "range"; vol.min = 0; vol.max = 100; vol.value = settings.ringVolume ?? 70; vol.className = "bbs-vol"; vol.setAttribute("aria-label", "Ringtone volume"); vol.onchange = () => { settings.ringVolume = +vol.value; saveSettings(); };
    const hc = h("div", "bbs-ringc"); hc.appendChild(h("span", "bbs-muted", "Volume")); hc.appendChild(vol); head.appendChild(ht); head.appendChild(hc); box.appendChild(head);
    box.appendChild(ringRow("Everyone", "Anyone you didn't pick one for, and people without BetterBAC.", settings.ringSound, v => { settings.ringSound = v; saveSettings(); }, "general"));
    const per = settings.ringFor || {}, name = uid => { const p = Discord.person(uid) || []; return p[1] || p[0] || uid; };
    for (const uid of Object.keys(per)) box.appendChild(ringRow(name(uid), null, per[uid], v => { settings.ringFor = Object.assign({}, settings.ringFor, { [uid]: v }); saveSettings(); }, uid, () => { const n = Object.assign({}, settings.ringFor); delete n[uid]; settings.ringFor = n; RingFiles.set(uid, null); saveSettings(); this.drawRings(); }));
    const add = document.createElement("select"); add.className = "bbs-sel"; add.add(new Option("Add a ringtone for someone", ""));
    for (const uid of Discord.members().filter(u => u !== Discord.me() && !per[u]).sort((x, y) => name(x).localeCompare(name(y)))) add.add(new Option(name(uid), uid));
    add.onchange = () => { if (!add.value) return; settings.ringFor = Object.assign({}, settings.ringFor, { [add.value]: "chime" }); saveSettings(); this.drawRings(); };
    const ar = h("div", "bbs-srow bbs-ringadd"); ar.appendChild(add); box.appendChild(ar);
  },
};
async function copyTimerInfo() {
  const t = Spots.info();
  try { await navigator.clipboard.writeText(t); } catch (e) { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
  P.toast("Copied. Send it to whoever keeps BetterBAC running.", "success");
}
function settingsPanel() {   // BetterDiscord's plugin settings: a button to the real ones
  const root = document.createElement("div"); root.className = "bbac-set";
  root.innerHTML = `<p class="bbac-set-intro">BetterBAC's settings are in the Back And Committed tab, under Settings.</p><div class="bbac-set-btns"><button class="bbac-btn go" data-a="open">Open BetterBAC settings</button><button class="bbac-btn" data-a="upd">Check for updates</button></div><div class="bbac-set-desc">BetterBAC ${App.version}</div>`;
  root.querySelector('[data-a="open"]').onclick = () => Tab.openSettings();
  root.querySelector('[data-a="upd"]').onclick = () => Updater.check(true);
  return root;
}

/* ============================================ 11. START AND STOP ============================================ */
const CSS = `
.bbs-lcrank{font-size:30px;font-weight:800;color:var(--bbs-head);line-height:1.1}.bbs-lcrank span{font-size:14px;font-weight:600;color:var(--bbs-muted)}
.bbs-lctime{font-size:34px;font-weight:800;color:var(--bbs-head);font-variant-numeric:tabular-nums;margin:4px 0 2px}
.bbs-lcn{flex:1;min-width:0;color:var(--bbs-head);font-weight:600;overflow-wrap:anywhere}.bbs-lcn small{display:block;color:var(--bbs-muted);font-weight:400;font-size:12px}
.bbs-lclive li.me,.bbs-lchof li.me{box-shadow:inset 3px 0 0 var(--bbs-accent);background:var(--bbs-accent-bg)}
.bbs-lcgi{flex:none;display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;overflow:hidden;position:relative;color:#fff;font-size:10px;font-weight:800}
.bbs-lcgi img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.bbs-lcgi.star{background:rgba(245,176,65,.18);color:#f5b041;font-size:13px}
.bbac-timer{cursor:pointer;white-space:nowrap}
.bbac-timer:not(.bbac-like){display:inline-flex;align-items:center;font-family:var(--font-code,"gg mono",Consolas,"Courier New",monospace);font-size:14px;font-weight:500;line-height:1;font-variant-numeric:tabular-nums;color:var(--text-positive,#23a55a)}
.bbac-timer:hover{text-decoration:underline}
.bbac-head:not(.bbac-like){margin-right:10px;font-size:15px}
.bbac-dm:not(.bbac-like){margin-left:auto;padding-left:8px;flex:none}
.bbac-voice:not(.bbac-like){display:flex;margin:2px 10px 6px;font-size:13px}
.bbac-msg:not(.bbac-like){margin-left:8px;font-size:13px}
.bbac-pop{position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:10000;display:flex;align-items:center;gap:12px;max-width:min(560px,92vw);padding:14px 16px;border-radius:16px;background:linear-gradient(90deg,var(--bbac-g1,#000),var(--bbac-g2,#3533CD));color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.5);box-shadow:0 14px 40px rgba(0,0,0,.5);font-family:var(--font-primary,inherit);animation:bbacIn .35s ease;cursor:pointer}
.bbac-cheer{cursor:pointer}.bbac-cheer-pic{width:40px;height:40px;border-radius:50%;flex:none;object-fit:cover;background:rgba(0,0,0,.25)}
.bbac-pop.bbac-ach{padding:16px 18px;gap:16px;border-radius:18px;background:linear-gradient(135deg,rgba(var(--fc),.96),rgba(var(--fc),.78) 55%,rgba(17,18,20,.96));color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.35) inset,0 10px 40px rgba(var(--fc),.55);overflow:hidden;animation:bbacAchIn .55s cubic-bezier(.2,1.4,.4,1)}
.bbac-pop.bbac-ach::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.35) 45%,transparent 60%);transform:translateX(-120%);animation:bbacShine 1.6s .4s ease-out;pointer-events:none}
.bbac-ach.f-h{--fc:59,165,92}.bbac-ach.f-l{--fc:26,188,156}.bbac-ach.f-s{--fc:240,136,62}.bbac-ach.f-m{--fc:88,101,242}.bbac-ach.f-c{--fc:235,69,158}.bbac-ach.f-b{--fc:35,165,90}
.bbac-badge{margin-left:auto;min-width:16px;height:16px;padding:0 5px;border-radius:8px;background:#f23f43;color:#fff;font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center}.bbac-notes{position:fixed;top:44px;right:16px;z-index:10001;display:flex;flex-direction:column;gap:10px;width:min(340px,calc(100vw - 32px));pointer-events:none}
.bbac-tm{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center}.bbac-tm-box{background:var(--background-base-low,#2b2d31);color:var(--text-normal,#dbdee1);border-radius:10px;padding:18px;min-width:280px;display:flex;flex-direction:column;gap:12px;font-size:15px}.bbac-tm-row{display:flex;gap:8px;justify-content:flex-end}.bbac-tm-row input,.bbac-tm-row select{flex:1;background:var(--input-background,#1e1f22);color:inherit;border:0;border-radius:6px;padding:8px;font-size:15px}.bbac-tm-row button{border:0;border-radius:6px;padding:8px 14px;font-weight:600;cursor:pointer;background:#4e5058;color:#fff}.bbac-tm-go{background:#5865f2!important}.bbac-note{pointer-events:auto;display:flex;gap:12px;align-items:flex-start;padding:12px 10px 12px 14px;border-radius:12px;background:var(--background-floating,#111214);color:var(--text-normal,#dbdee1);box-shadow:0 8px 24px rgba(0,0,0,.35),0 0 0 1px rgba(255,255,255,.06);font-size:14px;line-height:1.35;animation:bbacNoteIn .25s ease-out}
.bbac-note.bye{opacity:0;transform:translateX(12px);transition:.25s}@keyframes bbacNoteIn{from{opacity:0;transform:translateX(16px)}}
.bbac-note-pic{width:36px;height:36px;border-radius:50%;flex:none;object-fit:cover}.bbac-note-b{flex:1;min-width:0}.bbac-note-b>b{display:block;color:var(--header-primary,#f2f3f5);font-size:15px}
.bbac-note-t{color:var(--text-muted,#949ba4);font-size:13px;margin-top:2px}.bbac-note-l{margin:8px 0 0;padding-left:18px;font-size:13px}.bbac-note-l li{margin:3px 0}
.bbac-note-btns{display:flex;gap:8px;margin-top:10px}.bbac-note-btns:empty{display:none}
.bbac-note-btn{font:inherit;font-size:13px;font-weight:600;border:0;border-radius:8px;padding:6px 12px;cursor:pointer;background:var(--background-modifier-accent,rgba(78,80,88,.48));color:var(--text-normal,#dbdee1)}.bbac-note-btn.go{background:var(--brand-500,#5865f2);color:#fff}
.bbac-note-x{background:transparent;border:0;color:var(--interactive-normal,#b5bac1);cursor:pointer;font-size:14px;padding:2px 4px;flex:none}.bbac-note-x:hover{color:var(--interactive-hover,#dbdee1)}
.bbac-menu{position:fixed;z-index:10002;min-width:190px;padding:6px;border-radius:8px;background:var(--background-floating,#111214);box-shadow:0 8px 16px rgba(0,0,0,.24),0 0 0 1px rgba(255,255,255,.06);display:flex;flex-direction:column}
.bbac-menu-i{font:inherit;font-size:14px;font-weight:500;text-align:left;border:0;background:transparent;color:var(--interactive-normal,#b5bac1);padding:8px 10px;border-radius:4px;cursor:pointer}.bbac-menu-i:hover,.bbac-menu-i:focus-visible{background:var(--brand-500,#5865f2);color:#fff;outline:none}
.bbac-ach-pic{position:relative;flex:none}.bbac-ach-pic.many{display:flex;padding-left:6px}.bbac-ach-pic.many img{width:44px;height:44px;margin-left:-16px}.bbac-ach-pic.many img:first-child{margin-left:0}.bbac-ach-pic img{width:56px;height:56px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 3px #fff,0 0 0 6px rgba(var(--fc),.9);background:rgba(0,0,0,.25)}
.bbac-ach-k{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;opacity:.9}.bbac-ach-n{display:block;font-size:22px;line-height:1.15;margin:2px 0 3px;text-shadow:0 1px 8px rgba(0,0,0,.25)}
.bbac-ach-w{font-size:13px}.bbac-ach-s{font-size:12px;opacity:.85;margin-top:2px}.bbac-ach-s:empty{display:none}
@keyframes bbacAchIn{from{opacity:0;transform:translate(-50%,-14px) scale(.86)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
@keyframes bbacShine{to{transform:translateX(120%)}}
@media (prefers-reduced-motion:reduce){.bbac-pop.bbac-ach,.bbac-pop.bbac-ach::after{animation:none}}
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
[data-bbac-tab="off"]::before,[data-bbac-tab="off"]::after{background:transparent!important;box-shadow:none!important}
.bbac-jump{display:inline-flex;align-items:center;justify-content:center;height:24px;min-width:24px;margin:0 6px 0 2px;padding:0 2px;background:none;border:0;border-radius:4px;color:var(--interactive-normal,#b5bac1);cursor:pointer}.bbac-jump:hover{color:var(--interactive-hover,#dbdee1)}
.bbac-side{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;background:var(--background-primary,#313338);color:var(--text-normal,#dbdee1);font-family:var(--font-primary,inherit)}
.bbac-sidetop{flex:none;height:48px;display:flex;align-items:center;gap:10px;padding:0 16px;border-bottom:1px solid var(--background-modifier-accent,rgba(255,255,255,.08));color:var(--interactive-normal,#b5bac1)}
.bbac-sidetop h1{margin:0;font-size:16px;font-weight:600;color:var(--header-primary,#fff)}.bbac-sidetop .bbac-sub{margin-left:2px}
.bbac-sidebody{flex:1;overflow:auto;padding:16px 20px 28px}.bbac-sidein{max-width:1060px;margin:0 auto}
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
.bbs-hero .bbs-btn{background:rgba(0,0,0,.35);color:#fff}.bbs-btn.go{background:var(--brand-500,#5865F2);color:#fff}.bbs-hero .bbs-btn.go{background:var(--bbac-gt,#D9FFFF);color:#1a1a2e}.bbs-btn.sm{padding:5px 10px;font-size:12px}.bbs-btn.warn{background:#5a2330;color:#ffd2d9}.bbs-btn:disabled{opacity:.7;cursor:default}
.bbs-last{font-size:12px;margin-top:10px}.bbs-last:empty{display:none}
.bbs-period{margin-top:-4px}.bbs-period[hidden]{display:none}.bbs-lbsum .bbs-chips{margin:2px 0 8px}
.bbs-achf{margin-bottom:10px}.bbs-achf h3{margin:4px 0 6px;font-size:13px;color:var(--bbs-muted);text-transform:uppercase;letter-spacing:.06em}
.bbs-achl{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.bbs-acht{font:inherit;text-align:left;border:0;border-radius:12px;padding:10px;background:var(--bbs-card2);color:var(--bbs-muted);cursor:pointer;display:flex;flex-direction:column;gap:6px}
.bbs-acht b{color:var(--bbs-ink);font-size:14px}.bbs-acht small{font-size:11.5px;font-variant-numeric:tabular-nums}.bbs-acht:hover{filter:brightness(1.15)}
.bbs-acht.got{box-shadow:inset 0 0 0 1.5px var(--bbs-accent)}.bbs-acht.got b{color:var(--bbs-head)}.bbs-acht.got small{color:var(--bbs-ink)}
.bbs-achbar{display:block;height:5px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden}.bbs-achbar>i{display:block;height:100%;background:var(--bbs-accent)}.bbs-achbar.big{height:8px;margin:10px 0 4px}
.bbs-histbar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.bbs-histbar .bbs-tabs{margin:0}
.bbs-hnav{display:flex;align-items:center;gap:10px}.bbs-hnav b{min-width:140px;text-align:center;color:var(--bbs-head)}.bbs-hnav .bbs-btn{min-width:34px}
.bbs-cal{max-width:560px;margin:0 auto 6px}.bbs-calh,.bbs-calg{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}.bbs-calh span{text-align:center;font-size:11px;color:var(--bbs-muted);padding-bottom:2px}
.bbs-calg i.x{visibility:hidden}.bbs-calg button{font:inherit;font-size:13px;font-weight:600;aspect-ratio:1.5;border:0;border-radius:9px;background:rgba(255,255,255,.06);color:var(--bbs-ink);cursor:pointer;font-variant-numeric:tabular-nums}
.bbs-calg button:hover{filter:brightness(1.3)}.bbs-calg button.t{outline:2px solid rgba(255,255,255,.7);outline-offset:-2px}.bbs-calg button.on{box-shadow:0 0 0 2px #fff}.bbs-calg button.off{opacity:.3;cursor:default;filter:none}
.bbs-hsum{margin-top:10px}.bbs-bac{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--bbs-muted);margin:2px 0 4px}.bbs-bac img{width:20px;height:20px;border-radius:50%}.bbs-bac b{color:var(--bbs-ink)}
.bbs-badge{cursor:pointer}
.bbs .f-h{--fc:59,165,92;--ft:#95e3ae}.bbs .f-l{--fc:26,188,156;--ft:#86e6d2}.bbs .f-s{--fc:240,136,62;--ft:#ffc491}.bbs .f-m{--fc:88,101,242;--ft:#b9c0ff}.bbs .f-c{--fc:235,69,158;--ft:#ffa3d4}.bbs .f-b{--fc:35,165,90;--ft:#95e3ae}
.bbs .bbs-badge[class*=" f-"]{background:rgba(var(--fc),.17);color:var(--ft);box-shadow:inset 0 0 0 1px rgba(var(--fc),.38)}.bbs .bbs-badge[class*=" f-"]:hover{background:rgba(var(--fc),.27);color:#fff}
.bbs .bbs-acht.got[class*=" f-"]{box-shadow:inset 0 0 0 1.5px rgba(var(--fc),.75)}.bbs .bbs-acht[class*=" f-"] .bbs-achbar>i{background:rgb(var(--fc))}.bbs-sugt{width:100%;min-height:80px;resize:vertical;margin:6px 0}.bbs-sugi{align-items:flex-start}.bbs-reply{margin-top:6px;padding:6px 9px;border-radius:8px;background:var(--bbs-accent-bg);font-size:13px}.bbs-in.sm{padding:5px 8px;font-size:12px;min-width:160px}
.bbs.bbs-solo .bbs-shell{display:none}
.bbs-shell{display:grid;grid-template-columns:176px minmax(0,1fr);gap:20px;align-items:start}
.bbs-menu{position:sticky;top:0;display:flex;flex-direction:column;gap:2px;padding:12px 0 4px;z-index:3}
.bbs-menu button{font:inherit;font-size:15px;font-weight:500;text-align:left;border:0;border-radius:6px;padding:7px 10px;background:none;color:var(--interactive-normal,var(--bbs-muted));cursor:pointer;white-space:nowrap;line-height:20px}
.bbs-menu button:hover{background:var(--background-modifier-hover,rgba(128,132,142,.14));color:var(--interactive-hover,var(--bbs-ink))}.bbs-menu button.on{background:var(--background-modifier-selected,rgba(128,132,142,.26));color:var(--interactive-active,var(--bbs-head))}.bbs-menu button[hidden]{display:none}
.bbs-mh{font-size:12px;font-weight:700;letter-spacing:.02em;text-transform:uppercase;color:var(--channels-default,var(--bbs-muted));padding:6px 10px 4px}.bbs-mh+button{margin-top:0}.bbs-mh[data-mh="bb"]{margin-top:12px}.bbs-mh[hidden],.bbs.bbs-narrow .bbs-mh{display:none}
.bbs-pg{display:none;min-width:0}.bbs-pg.on{display:block}
.bbs.bbs-narrow .bbs-shell{grid-template-columns:minmax(0,1fr);gap:4px}.bbs.bbs-narrow .bbs-menu{flex-direction:row;overflow-x:auto;scrollbar-width:none;background:var(--bbs-card2);padding:8px 0;gap:4px}.bbs.bbs-narrow .bbs-menu::-webkit-scrollbar{display:none}.bbs.bbs-narrow .bbs-menu button{margin-top:0!important;flex:none}
.bbs-phead{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px}.bbs-phead h2{margin:0}
.bbs-pct{font-style:normal;font-size:11px;font-weight:600;opacity:.8;margin-top:-3px}
.bbs-live{display:flex;align-items:center;gap:8px;font-size:13px;background:var(--bbs-card2);border-radius:10px;padding:8px 10px;margin:4px 0 10px}.bbs-live i{flex:none;width:9px;height:9px;border-radius:50%;background:#f0b232}.bbs-live.on i{background:var(--text-positive,#23a55a)}.bbs-old{color:#f0b232}.bbs.bbs-nohero .bbs-hero,.bbs.bbs-noms .bbs-mssec{display:none}
.bbs-sintro{margin:2px 2px 0;font-size:13px;color:var(--bbs-muted);line-height:1.4}.bbs-snote{margin:-2px 0 6px;font-size:13px;color:var(--bbs-muted);line-height:1.4}
.bbs-srow{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid var(--background-modifier-accent,rgba(255,255,255,.08))}.bbs-scard h2+.bbs-srow,.bbs-scard .bbs-snote+.bbs-srow{border-top:0}
label.bbs-srow{cursor:pointer}.bbs-stxt{min-width:0}.bbs-stxt b{display:block;font-size:15px;font-weight:600;color:var(--bbs-head)}.bbs-stxt small{display:block;font-size:13px;color:var(--bbs-muted);margin-top:3px;line-height:1.38}
.bbs-srow>.bbs-btn{flex:none;white-space:nowrap}.bbs-srow.sub{margin-left:18px;padding-left:12px;border-left:2px solid var(--background-modifier-accent,rgba(255,255,255,.1))}.bbs-srow.off,.bbs-rings.off{opacity:.45}
.bbs-sw{appearance:none;-webkit-appearance:none;flex:none;width:40px;height:24px;margin:0;border-radius:12px;background:var(--bbs-sw-off,#80848e);position:relative;cursor:pointer;transition:background .15s}
.bbs-sw::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.25)}
.bbs-sw:checked{background:var(--brand-500,#5865F2)}.bbs-sw:checked::after{transform:translateX(16px)}.bbs-sw:focus-visible{outline:2px solid var(--focus-primary,#00a8fc);outline-offset:2px}
.bbs-rings{border-top:1px solid var(--background-modifier-accent,rgba(255,255,255,.08));padding-top:2px}.bbs-rings .bbs-srow{border-top:0;padding:8px 0}.bbs-ringrow,.bbs-ringhead{flex-wrap:wrap}.bbs-ringc{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.bbs-ringc .bbs-sel{min-width:200px}.bbs-vol{width:140px;accent-color:var(--brand-500,#5865F2)}.bbs-ringadd{justify-content:flex-end}
.bbs-diagd{margin-top:8px}.bbs-diagd summary{cursor:pointer;font-size:13px;color:var(--bbs-muted)}.bbs-diag{white-space:pre-wrap;font-size:12px;background:var(--bbs-card2);border-radius:10px;padding:10px;margin:8px 0 0;color:var(--bbs-ink)}
.bbac-set-btns{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.bbac-set .bbac-btn{font:inherit;font-weight:600;font-size:14px;border:0;border-radius:6px;padding:8px 16px;cursor:pointer;background:var(--button-secondary-background,#4e5058);color:#fff}.bbac-set .bbac-btn.go{background:var(--brand-500,#5865F2)}
.bbs-grid>div[data-goboard]{cursor:pointer;transition:filter .1s}.bbs-grid>div[data-goboard]:hover{filter:brightness(1.18)}
@keyframes bbsFlash{0%,60%{box-shadow:inset 0 0 0 2px var(--bbs-accent);background:var(--bbs-accent-bg)}100%{}}.bbs-lb li.flash{animation:bbsFlash 2.2s ease-out}.bbac-solo{position:fixed;top:0;left:0;z-index:10001}
.bbs-tip{position:fixed;left:0;top:0;z-index:1010;pointer-events:none;background:var(--background-floating,#111214);color:var(--text-normal,#f2f3f5);font-size:12.5px;font-weight:600;line-height:1.3;padding:6px 9px;border-radius:7px;box-shadow:0 6px 18px rgba(0,0,0,.45);white-space:nowrap;max-width:340px}.bbs-tip[hidden]{display:none}
.bbs-hm-col i[data-day]:hover{outline:1.5px solid rgba(255,255,255,.65)}
.bbs-peak{cursor:pointer}.bbs-chips .bbs-peak{box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}.bbs-chips .bbs-peak:hover,.bbs-fame-i.bbs-peak:hover{filter:brightness(1.2)}
.bbs-muted{color:var(--bbs-muted);font-size:13px}.bbs-hint{margin-bottom:8px}
.bbs-now{display:flex;flex-wrap:wrap;gap:8px}
.bbs-cardh{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px}.bbs-cardh h2{margin:0}.bbs-cardh .bbs-tabs{margin:0}
.bbs-ovd{font-size:12px;font-weight:600;color:var(--bbs-muted);margin-left:8px}.bbs-chips [hidden]{display:none}.bbs-hfail{font-size:12px;align-self:center}
.bbs-rcols{display:grid;grid-template-columns:1fr 1fr;gap:14px}.bbs-recap h3{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--bbs-muted);margin:10px 0 6px}.bbs-narrow .bbs-rcols{grid-template-columns:1fr}.bbs-rfeed li{font-size:13px}
.bbs-bz{display:grid;grid-template-columns:34px repeat(24,minmax(0,1fr));gap:3px;align-items:center;font-size:11px;color:var(--bbs-muted)}.bbs-bzh{grid-column:span 3;white-space:nowrap;overflow:hidden}.bbs-bzd{font-weight:700}
.bbs-bz i{display:block;aspect-ratio:1/1;border-radius:4px;background:color-mix(in srgb,var(--bbs-accent) calc(var(--a) * 100%),transparent);min-height:10px}.bbs-bz i.none{background:transparent;box-shadow:inset 0 0 0 1px var(--bbs-card2)}.bbs-bz i.now{outline:2px solid var(--bbs-head);outline-offset:1px}
.bbs-bzs{margin:10px 0 2px;font-size:13px}.bbs-bzs b{color:var(--bbs-head)}.bbs-bzf{font-size:12px;margin:0}
.bbs-starb{margin-left:10px;vertical-align:middle;display:inline-flex;align-items:center;gap:5px;font-size:12px}.bbs-starb.on{color:#f0b232}.bbs-starb svg{flex:none}
@keyframes bbsUp{0%,100%{text-shadow:0 0 0 transparent}50%{text-shadow:0 0 10px currentColor}}.bbs-up{color:#43d17a!important;animation:bbsUp 1.6s ease-in-out infinite}.bbs-duoav{display:inline-flex;margin-right:8px}.bbs-duoav .bbs-av+.bbs-av{margin-left:-10px;box-shadow:0 0 0 2px var(--background-base-lower,#1e1f22)}.bbs-duo .bbs-name span[data-p]{cursor:pointer}.bbs-duo .bbs-name span[data-p]:hover{text-decoration:underline}.bbs-tmsel{margin-left:8px;vertical-align:middle;font-size:13px;padding:3px 6px;height:auto}.bbs-tmhint{font-size:12px;margin-top:8px}.bbs-trivia summary{display:flex;align-items:baseline;gap:10px;cursor:pointer;list-style:none}.bbs-trivia summary::-webkit-details-marker{display:none}.bbs-trivia summary h2{margin:0}.bbs-trivia summary h2::before{content:"▸  ";font-size:.8em}.bbs-trivia[open] summary h2::before{content:"▾  "}.bbs-trivq{font-size:16px;font-weight:600;margin:12px 0 10px}.bbs-trivo{display:grid;grid-template-columns:1fr 1fr;gap:8px}.bbs-trivo .bbs-btn{justify-content:center;white-space:normal;min-height:40px}.bbs-trivo .right{background:#248046!important;color:#fff!important;opacity:1!important}.bbs-trivo .wrong{background:#da373c!important;color:#fff!important;opacity:1!important}.bbs-trivst{font-size:13px}.bbs-places{display:flex;flex-direction:column;gap:6px;margin-bottom:8px}.bbs-place{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.bbs-place>span:first-child{min-width:130px;font-weight:600;font-size:14px}.bbs-place [data-goboard]{cursor:pointer}.bbs-place [data-goboard]:hover{filter:brightness(1.25)}.bbs-in{width:100%;box-sizing:border-box;background:var(--input-background,#1e1f22);color:inherit;border:0;border-radius:6px;padding:9px 10px;font-size:14px;margin:6px 0}.bbs-pollopts{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}.bbs-poll{padding:12px 0;border-bottom:1px solid rgba(255,255,255,.06)}.bbs-poll:last-child{border-bottom:0}.bbs-pollq{font-size:16px;font-weight:700}.bbs-pollby{font-size:12px;margin:4px 0 8px;display:flex;align-items:center;gap:4px;flex-wrap:wrap}.bbs-pollby [data-p],.bbs-pollby [data-prm]{cursor:pointer}.bbs-pollby [data-prm]{color:#f0787a}.bbs-pollo{display:flex;flex-direction:column;gap:6px}.bbs-pollb{position:relative;overflow:hidden;display:flex;justify-content:space-between;align-items:center;gap:8px;border:0;border-radius:8px;padding:10px 12px;background:rgba(255,255,255,.06);color:inherit;font-size:14px;cursor:pointer;text-align:left}.bbs-pollb:hover:not([disabled]){background:rgba(255,255,255,.1)}.bbs-pollb[disabled]{cursor:default}.bbs-pollb i{position:absolute;left:0;top:0;bottom:0;background:rgba(88,101,242,.35);z-index:0}.bbs-pollb.mine i{background:rgba(67,209,122,.35)}.bbs-pollb span,.bbs-pollb b{position:relative;z-index:1}.bbs-pollb b{font-size:12px;white-space:nowrap}.bbs-poll.done{opacity:.8}.bbs-badge{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 5px;margin-left:6px;border-radius:8px;background:#f23f43;color:#fff;font-size:11px;font-weight:800;font-style:normal;vertical-align:middle}.bbs-pollrow{display:flex;flex-direction:column;gap:4px}.bbs-pvoters{display:flex;align-items:center;gap:2px;padding-left:6px}.bbs-pvoters [data-p]{cursor:pointer}.bbs-pvoters small{margin-left:4px;font-size:11px;opacity:.8}.bbs-pans{display:flex;gap:8px;align-items:center}.bbs-pans .bbs-in{flex:1}.bbs-panswers small{display:block;white-space:normal;opacity:.9;font-size:13px}.bbs-pnum{width:70px!important;margin:0 4px!important}.bbs-prog{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}.bbs-prog.sm{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px}.bbs-pb{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid color-mix(in srgb,var(--pc) 45%,transparent)}.bbs-pb.sm{padding:4px;border-radius:50%;background:none;border:0}.bbs-pbi{position:relative;width:48px;height:48px;flex:none}.bbs-pb.sm .bbs-pbi{width:40px;height:40px}.bbs-pbi svg{width:100%;height:100%;transform:rotate(-90deg)}.bbs-pbi circle{fill:none;stroke-width:3.5}.bbs-pbi .bg{stroke:rgba(255,255,255,.12)}.bbs-pbi .fg{stroke:var(--pc);stroke-linecap:round}.bbs-pbi b{position:absolute;inset:6px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--pc);color:#111;font-size:13px;font-weight:900}.bbs-pb.sm .bbs-pbi b{font-size:11px;inset:5px}.bbs-pbt{display:flex;flex-direction:column;min-width:0}.bbs-pbt span{font-size:13px;color:var(--pc)}.bbs-pbt small{font-size:12px;opacity:.75}.bbs-pb.shine .bbs-pbi b{box-shadow:0 0 12px var(--pc)}.bbs-wrap{border-radius:14px;padding:18px;background:linear-gradient(135deg,var(--w1),var(--w2));color:#fff;min-height:320px;display:flex;flex-direction:column}.bbs-wtabs{display:flex;gap:6px;flex-wrap:wrap}.bbs-wtabs button{border:0;border-radius:14px;padding:5px 12px;background:rgba(0,0,0,.3);color:#fff;font-weight:700;cursor:pointer}.bbs-wtabs button.on{background:#fff;color:#111}.bbs-wslide{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:8px;cursor:pointer;padding:24px 8px;animation:bbsWIn .45s ease}.bbs-wslide[hidden]{display:none}.bbs-wslide small{font-size:16px;font-weight:700;opacity:.9;text-transform:uppercase;letter-spacing:.06em}.bbs-wslide b{font-size:46px;font-weight:900;line-height:1.1;color:var(--w3);text-shadow:0 2px 14px rgba(0,0,0,.35)}.bbs-wslide span{font-size:16px;opacity:.95}.bbs-wslide em{font-size:12px;opacity:.7;margin-top:10px}.bbs-wdots{display:flex;gap:6px;justify-content:center}.bbs-wdots i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.35)}.bbs-wdots i.on{background:#fff}@keyframes bbsWIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}.bbs-passgrid{margin:4px 0 12px 4px;display:flex;flex-direction:column;gap:4px}.bbs-pgl{font-size:13px;opacity:.85;margin-top:4px}.bbs-pgr{display:flex;flex-wrap:wrap;gap:4px 14px}.bbs-pcb{font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:4px}.bbs-wheelbox{display:flex;flex-direction:column;align-items:center;gap:12px}.bbs-wheelw{position:relative;width:min(100%,420px);aspect-ratio:1}.bbs-wheel{width:100%;height:100%}.bbs-wptr{position:absolute;left:50%;top:-6px;transform:translateX(-50%);width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-top:26px solid #fff;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))}.bbs-wres{font-size:18px;min-height:26px;text-align:center}.bbs-wspin{min-width:160px;justify-content:center;font-size:16px}.bbs-wnames{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.bbs-wn{display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 10px;border-radius:12px;background:color-mix(in srgb,var(--wc) 30%,transparent);border:1px solid var(--wc);font-size:13px}.bbs-wn a{cursor:pointer;opacity:.7;font-size:11px}.bbs-wn a:hover{opacity:1}.bbs-duo.me{background:rgba(88,101,242,.18)!important;box-shadow:inset 3px 0 0 #5865f2;border-radius:8px}.bbs-wtabs2{flex-wrap:wrap;margin-bottom:8px}.bbs-wnew[hidden]{display:none}.bbs-wnew{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.bbs-wnew .bbs-in{flex:1;min-width:160px}.bbs-wn small{opacity:.75;font-size:11px}.bbs-wn b{font-size:12px;min-width:14px;text-align:center}.bbs-wlocknote{font-size:13px}.bbs-wown{margin-top:10px}.bbs-wown .bbs-in{width:220px}.bbs-talknote{font-size:12px;margin:2px 0 8px}.bbs-budnote{font-size:12px;margin:-4px 0 8px}
.bbs-tz{display:flex;flex-direction:column;gap:8px}.bbs-tznote{margin-bottom:2px}.bbs-tzfoot{font-size:12px;margin:12px 0 0}
.bbs-tzg{display:grid;grid-template-columns:128px minmax(0,1fr);gap:6px 14px;background:var(--bbs-card2);border-radius:12px;padding:10px 12px;align-items:start}
.bbs-tzg.me{box-shadow:inset 0 0 0 1px var(--bbs-accent)}
.bbs-tzt{display:flex;align-items:center;gap:8px;grid-row:span 2;min-height:32px}.bbs-tzt b{display:block;font-size:20px;line-height:1.15;color:var(--bbs-head);font-variant-numeric:tabular-nums;white-space:nowrap}.bbs-tzt small{display:block;font-size:11px;color:var(--bbs-muted)}
.bbs-tzi{display:inline-flex;color:#f0b232;flex:none}.bbs-tzi.night{color:#949cf7}
.bbs-tzm{font-size:13px;color:var(--bbs-muted);line-height:1.35}.bbs-tzm b{color:var(--bbs-head);font-weight:700}
.bbs-tzp{display:flex;flex-wrap:wrap;gap:6px}.bbs-tzp span{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--bbs-head);background:var(--bbs-card);border-radius:999px;padding:3px 10px 3px 3px;cursor:pointer}.bbs-tzp i{font-style:normal;color:var(--bbs-muted)}
.bbs-av.sm{width:20px;height:20px}
.bbs-narrow .bbs-tzg{grid-template-columns:minmax(0,1fr)}.bbs-narrow .bbs-tzt{grid-row:auto}
.bbs-nowsum{width:100%;font-size:12px;color:var(--bbs-muted);margin:-2px 0 2px}
.bbs-vf{display:inline-flex;vertical-align:-2px;margin-left:3px;color:#f23f43;font-style:normal}.bbs-person.deaf{opacity:.78}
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
.bbs-hm{display:grid;grid-template-columns:26px minmax(0,1fr);gap:4px 6px;max-width:100%}
.bbs-hm-days{display:grid;grid-template-rows:repeat(7,1fr);row-gap:3px;font-size:10px;color:var(--bbs-muted);grid-row:1;align-items:center}
.bbs-hm-grid{display:grid;grid-template-columns:repeat(var(--cols,53),minmax(0,1fr));column-gap:3px;grid-row:1}.bbs-hm-col{display:grid;grid-template-rows:repeat(7,auto);row-gap:3px}
.bbs-hm-col i{display:block;width:100%;aspect-ratio:1;border-radius:3px;background:rgba(255,255,255,.1);cursor:pointer}.bbs-hm-col i.x{visibility:hidden}.bbs-hm-col i.t{outline:2px solid #fff;outline-offset:-1px}.bbs-hm-col i.f{opacity:.3;cursor:default}
.bbs-hm-months{grid-column:2;display:grid;grid-template-columns:repeat(var(--cols,53),minmax(0,1fr));column-gap:3px;font-size:10px;color:var(--bbs-muted);white-space:nowrap}
.bbs-dayinfo:not(:empty){margin-top:10px;background:var(--bbs-card2);border-radius:12px;padding:10px}.bbs-dayh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.bbs-dayinfo .bbs-mini li:nth-child(odd){background:var(--bbs-card)}
.bbs-fame{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.bbs-fame-i{background:var(--bbs-card2);border-radius:12px;padding:10px}.bbs-fame-v{display:block;font-size:20px;color:var(--bbs-head);font-variant-numeric:tabular-nums;margin:2px 0 4px}
.bbs-fame-who{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:13px;margin-bottom:2px}.bbs-fame-who span{cursor:pointer}
.bbs-ms li,.bbs-feed li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 8px;border-radius:10px}.bbs-ms li.done{opacity:.75}.bbs-ms li.nxt{outline:2px solid var(--bbac-gt,#fff)}
.bbs-feed li:nth-child(odd),.bbs-ms li:nth-child(odd){background:var(--bbs-card2)}
.bbs-who{font:inherit;font-weight:700;color:var(--bbs-head);background:none;border:0;padding:0;cursor:pointer}.bbs-who:hover{text-decoration:underline}
.bbs-links{display:flex;flex-wrap:wrap;gap:6px}.bbs-foot{margin-top:10px;font-size:12px;color:var(--bbs-muted)}
.bbs-modal{position:fixed;inset:0;z-index:1003;background:rgba(0,0,0,.55);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:40px 12px}.bbs-modal[hidden]{display:none}
.bbs-modal-box{position:relative;width:min(880px,100%);background:var(--bbs-card2);border-radius:16px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.bbs-x{position:absolute;top:12px;right:12px;background:var(--bbs-card);border:0;color:var(--bbs-ink);width:32px;height:32px;border-radius:10px;cursor:pointer}
.bbs-prof{display:flex;gap:14px;align-items:center}.bbs-prof h2{margin:0;font-size:22px;color:var(--bbs-head)}
.bbs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px;margin-top:14px}
.bbs-grid div{background:var(--bbs-card);border-radius:12px;padding:10px}.bbs-grid span{font-size:12px;color:var(--bbs-muted)}.bbs-grid b{display:block;font-size:20px;color:var(--bbs-head);font-variant-numeric:tabular-nums}.bbs-grid small{color:var(--bbs-muted)}
.bbs-pday{margin-top:6px}
.bbs-sel{min-width:200px;height:36px}.bbs-sel,.bbs-in{font:inherit;font-size:13px;background:var(--bbs-card);color:var(--bbs-ink);border:1px solid var(--background-modifier-accent,rgba(255,255,255,.15));border-radius:10px;padding:7px 10px}
.bbs-in{flex:1 1 160px;min-width:0}textarea.bbs-in{width:100%;min-height:80px;font-family:var(--font-code,Consolas,monospace)}
.bbs-cmp{width:100%;border-collapse:collapse;margin-top:8px}.bbs-cmp th,.bbs-cmp td{padding:8px;text-align:center;border-bottom:1px solid var(--background-modifier-accent,rgba(255,255,255,.08))}.bbs-cmp th{cursor:pointer;color:var(--bbs-head)}.bbs-cmp td:first-child{text-align:left;color:var(--bbs-muted)}.bbs-cmp td.win{color:var(--bbs-head);font-weight:800}
.bbs-admin details{background:var(--bbs-card2);border-radius:12px;padding:8px 12px;margin-top:8px}.bbs-admin summary{cursor:pointer;font-weight:700;color:var(--bbs-head)}.bbs-admin .bbs-mini li{cursor:default}
.bbs-msform{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.bbs-note{margin-top:8px;font-size:13px;color:var(--text-positive,#3ddc97)}
.bbac-set{color:var(--text-normal,#dbdee1);font-family:var(--font-primary,inherit)}
.bbac-set-intro{font-size:14px;color:var(--text-normal,#dbdee1);margin:0 0 4px}.bbac-set-desc{font-size:12px;color:var(--text-muted,#aaa)}
.bbac-ring{position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font-family:var(--font-primary,inherit)}
.bbac-ring-card{width:min(440px,92vw);border-radius:22px;padding:22px;text-align:center;color:#fff;background:linear-gradient(90deg,var(--bbac-g1,#000),var(--bbac-g2,#3533CD));box-shadow:0 20px 60px rgba(0,0,0,.6);text-shadow:0 1px 3px rgba(0,0,0,.55);animation:bbacRing 1.4s ease-in-out infinite}
@keyframes bbacRing{0%,100%{box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 0 0 rgba(255,255,255,.35)}60%{box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 0 14px rgba(255,255,255,0)}}
.bbac-ring-from{display:flex;flex-direction:column;align-items:center;gap:8px;font-size:20px;color:var(--bbac-gt,#D9FFFF)}.bbac-ring-from img{width:72px;height:72px;border-radius:50%;box-shadow:0 0 0 3px rgba(255,255,255,.7)}.bbac-ring-from b{color:#fff}
.bbac-ring-t{font-size:22px;font-weight:800;color:var(--bbac-gt,#D9FFFF)}.bbac-ring-clock{font-family:var(--font-code,Consolas,monospace);font-size:34px;font-weight:700;margin:8px 0 12px;font-variant-numeric:tabular-nums}
.bbac-ring-who{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 10px;font-size:13px}.bbac-ring-who span{display:inline-flex;align-items:center;gap:5px;background:rgba(0,0,0,.3);border-radius:999px;padding:3px 9px 3px 3px}.bbac-ring-who img{width:24px;height:24px;border-radius:50%}
.bbac-ring-sub{font-size:13px;margin-top:10px}.bbac-ring-btns{display:flex;gap:10px;justify-content:center;margin-top:16px}
.bbac-ring-btns button{font:inherit;font-weight:800;font-size:15px;border:0;border-radius:999px;padding:11px 22px;cursor:pointer;text-shadow:none}.bbac-ring-no{background:#ed4245;color:#fff}.bbac-ring-yes{background:#23a55a;color:#fff}
html.bbac-ringing [class*="incomingCall"]{display:none!important}
.bbac-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--text-positive,#23a55a);margin-left:6px;vertical-align:middle;cursor:pointer}
.bbac-pbadge{cursor:pointer}.bbac-pbadge-lone{display:inline-flex;vertical-align:middle;margin-left:6px}.bbac-pbadge-lone img{display:block}
@media (prefers-reduced-motion:reduce){.bbac-ring-card{animation:none}}
@media (prefers-reduced-motion:reduce){.bbac-pop{animation:none}}`;

module.exports = class BetterBAC {
  constructor(meta) { if (meta && meta.version) App.version = meta.version; }
  start() {
    P.css(NAME, CSS);
    Discord.init(); Reporter.init(); Reporter.listen(); Talk.load(); Discord.on("SPEAKING", e => Talk.speak(e)); Discord.on("VOICE_CHANNEL_EFFECT_SEND", e => Talk.effect(e));
    if (!Discord.Dispatcher || !Discord.Users) P.toast("BetterBAC couldn't find parts of Discord it needs. It may need an update.", "warn");
    Milestones.refresh();
    Ring.hook(); Ring.watchMyRings(); RingPool.load();
    App.tickT = setInterval(() => App.tick(), 1000);
    App.obs = new MutationObserver(recs => {
      if (settings.tab && !document.querySelector(".bbac-nav")) for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1 && (n.matches('a[href="/quest-home"]') || n.querySelector('a[href="/quest-home"]'))) { try { Tab.place(); } catch (e) { P.log(e); } break; }   // (the DM list just showed up: no waiting)
      if (App.obsT) return; App.obsT = setTimeout(() => { App.obsT = 0; try { App.place(); } catch (e) { P.log(e); } }, 300); });
    App.obs.observe(document.body, { childList: true, subtree: true });
    App.place(); App.tick(); Keys.start(); TempMute.start(); LongCalls.start();
    Reporter.soonish(4000);
    Updater.start();
    P.log("started", App.version);
  }
  stop() {
    clearInterval(App.tickT); clearTimeout(App.obsT); App.obsT = 0; if (App.obs) App.obs.disconnect();
    clearTimeout(Reporter.timer); clearTimeout(Reporter.soon); clearTimeout(Reporter.vsT); Discord.offAll(); Updater.stop(); TopBtn.stop(); Keys.stop(); Notes.stop(); TempMute.stop(); LongCalls.stop();
    P.save("queue", Reporter.queue.slice(-2000)); P.save("dels", Reporter.dels.slice(-2000));
    Tab.close(); Tab.closeSide(true); Ring.stop(); Ring.unmute(); Ring.unhook(); try { BdApi.Patcher.unpatchAll(NAME); } catch (e) { /* */ }
    for (const el of document.querySelectorAll(".bbac-timer,.bbac-nav,.bbac-pop,.bbac-confetti,.bbac-dot,.bbac-ring,.bbac-pbadge,.bbac-solo,.bbac-jump")) el.remove();
    Spots.unhide();
    P.uncss(NAME); P.uncss(NAME + "-colors");
  }
  getSettingsPanel() { return settingsPanel(); }
};
