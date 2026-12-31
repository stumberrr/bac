/* ==========================================================================
   mon/soullink.js  |  BACemon: Soul Link runs
   --------------------------------------------------------------------------
   A Soul Link is a Nuzlocke (mon/nuzlocke.js) played by two friends at the same time, each in their own game,
   linked through the BAC server (POST /mon/link/*, server/src/mon.js). On top of the Nuzlocke rules:
     - the two catches from the same area are a pair (the first picks too): when one falls, so does the other. A catch that's
       missed (knocked out, ran from, got away) takes the partner's catch from that area with it, even one caught already
     - partners can't own the same BACemon, a whole evolution line counting as one: one your partner has (or met first, when you
       both meet one at once) can't be caught, and you keep looking. If it's a one-of-a-kind encounter, that area has no catch for you
     - you play in step: you can't take a new step while your partner is behind you. A step is an area's catch, or a row
       filled on the run's Trainer Card page (a badge, the Champion, a post-game battle). Catching up on steps your partner
       has already taken is always fine, and so is anything that can't fill a new row, so nobody gets stuck.
     - if either team is wiped out, both runs are over. And it's won together: once both of your cards are at 100%.
   The save holds G.nuz.link = { id, with (partner's id), name, side, theirs (what we last heard), seen, out (things to tell the server) }.
   Every BACemon caught in an area remembers it (m.nuzArea), so its partner can be found. You get a heads-up when your partner catches,
   names or misses something, and when they've caught up. A linked BACemon that falls while you're battling falls right there.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, D = DATA, START_AREA = "Mortimer's House";
  let link = null, linkAt = 0, busyPoll = false, applying = false, lastErr = 0, missing = false;
  const told = {};   // "waiting" messages, once in a while per place

  const nz = () => M.G && M.G.nuz;
  const soul = () => { const n = nz(); return !!(n && n.mode === "soul" && n.link && M.nuzOn() && !M.viewOnly); };
  // names on the game screen: the pixel font has letters, numbers and the usual marks, not emoji
  const clean = s => String(s || "").replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim().slice(0, 16);
  const pname = () => clean((link && link.partner.name) || (nz() && nz().link && nz().link.name)) || "your partner";
  const spn = id => (D.SPECIES[id] ? D.SPECIES[id].name : "?");
  const once = (k, msg) => { const t = Date.now(); if (told[k] && t - told[k] < 20000) return ""; told[k] = t; return msg; };
  const badges = G => new Set((G.badges || []).filter(b => Number.isInteger(b) && b >= 0 && b < 8)).size;
  const fresh = () => (link && Date.now() - linkAt < 60000 ? link : null);

  /* ---------- talking to the server ----------
     The two games stay in sync through a long wait (/mon/link/wait): the server answers the moment anything changes in the run
     (either player's catch, name, fall...), so news gets across in a second or two. Every request gives up after a while, so a
     dropped connection never stops the syncing, and it says so if the server can't be reached for a bit. */
  const api = (path, body, ms) => {   // Net.api with a time limit
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 10000);
    return Net.api(path, body, { signal: ctl.signal }).finally(() => clearTimeout(t));
  };
  // a fresh copy of the run from the server: what your partner did gets done here too
  function got(L) {
    if (!L || !nz() || !nz().link || L.id !== nz().link.id) return;
    link = L; linkAt = Date.now(); missing = false; online(); keep(); reconcile();
  }
  async function poll() {
    if (busyPoll || !soul() || !Net.token()) return link;
    busyPoll = true;
    try {
      const r = await api("/mon/link/get?id=" + nz().link.id);
      if (r.ok) got(r.j.link);
      else if (r.status === 404) missing = true;   // another account logged in, or the run is gone: wait (END LINK on RUN goes solo)
      else { lastErr = Date.now(); offline(); }
    } finally { busyPoll = false; }
    return link;
  }
  async function act(kind, data) {
    if (!nz() || !nz().link || !Net.token()) return { ok: false, status: 0, j: {} };
    const r = await api("/mon/link/act", Object.assign({ id: nz().link.id, kind }, data || {}));
    if (r.j && r.j.link && nz() && nz().link && r.j.link.id === nz().link.id) { link = r.j.link; linkAt = Date.now(); online(); }
    else if (!r.status) offline();
    return r;
  }
  // the long wait, over and over while a Soul Link run is going (an old server without it: a quick check every few seconds)
  let waiting = false, waitCtl = null, oldServer = 0;
  const nap = ms => new Promise(r => setTimeout(r, ms));
  async function waitLoop() {
    if (waiting) return; waiting = true;
    try {
      while (soul() && Net.token()) {
        const n = nz(), id = n.link.id;
        if (!link || link.id !== id || link.rev === undefined || Date.now() < oldServer) { await poll(); await nap(link && link.rev !== undefined && Date.now() >= oldServer ? 300 : 4000); continue; }
        waitCtl = new AbortController(); const ctl = waitCtl, t = setTimeout(() => ctl.abort(), 25000);
        const r = await Net.api("/mon/link/wait?id=" + id + "&rev=" + link.rev + "&t=14", undefined, { signal: ctl.signal });
        clearTimeout(t); waitCtl = null;
        if (nz() !== n || !soul()) break;
        if (r.ok && r.j.link) got(r.j.link);
        else if (r.ok && r.j.same) { linkAt = Date.now(); online(); }
        else if (r.status === 404) { oldServer = Date.now() + 120000; await poll(); }   // (no long wait on this server yet, or the run's gone: poll says which)
        else if (r.j && r.j.error === "aborted" && ctl.why === "look") continue;   // (back on this tab: ask again right away)
        else { offline(); await nap(2500); }
      }
    } finally { waiting = false; waitCtl = null; }
  }
  setInterval(() => { if (!waiting && soul()) waitLoop(); }, 1500);
  M.nuzSoulSync = () => ({ waiting, oldServer, busyPoll, linkAt, queue: queue.length, rev: link && link.rev, down: downAt });   // (what the syncing is up to, for checking)
  // can't reach the server for a while: say so once, and again when it's back (so a late fall or name makes sense)
  let downAt = 0, downTold = false, okAt = 0;
  function offline() {
    if (!downAt) downAt = okAt || Date.now();   // (counted from the last time it heard from the server)
    if (!downTold && Date.now() - downAt > 20000 && soul()) { downTold = true; M.toast("🔗 Your Soul Link can't reach the BAC server. Falls, catches and names sync as soon as it's back.", { life: 420, col: "#6a3a9a" }); }
  }
  function online() {
    if (downTold && soul()) M.toast("🔗 Your Soul Link is back in sync.", { life: 240, col: "#6a3a9a" });
    downAt = 0; downTold = false; okAt = Date.now();
  }
  // what the partner has to hear about (an area's catch, a name, a death, the end): kept in the save and sent until the server has it,
  // so a dropped connection never loses one
  function send(kind, data) { const n = nz(); if (!n || !n.link) return; (n.link.out = n.link.out || []).push(Object.assign({ kind }, data)); flush(); }
  let flushing = false;
  async function flush() {
    const n = nz(); if (flushing || !n || !n.link || !n.link.out || !n.link.out.length || !Net.token()) return;
    flushing = true;
    try {
      while (n.link.out.length) {
        const q = n.link.out[0], r = await act(q.kind, q);
        if (!r.ok && (!r.status || r.status >= 500)) break;   // offline or busy: try again later
        n.link.out.shift();
        if (q.kind === "area" && !r.ok && r.j && r.j.taken) taken(q);
        if (q.kind === "team" && q.on && !r.ok && r.j && r.j.full) teamFull(q.area);
      }
    } finally { flushing = false; }
  }
  // your partner got that one first (their encounter came first, or they caught it a moment before you): yours goes free, and
  // you keep looking in that area (unless it was one of a kind: then there's no catch there for you)
  function taken(q) {
    const n = nz(), f = findMon(q.area); if (!n) return;
    const sp = f ? f.m.id : q.sp;
    if (f) { if (f.where === "party") M.G.party.splice(M.G.party.indexOf(f.m), 1); else f.box.splice(f.box.indexOf(f.m), 1); }
    if (q.one) { n.areas[q.area] = { id: null, got: 0, at: Date.now(), skip: 1 }; send("area", { area: q.area, sp: "=" }); }
    else delete n.areas[q.area];
    M.toast(pname() + " got to their " + spn(sp) + " first. You can't both have one, so yours went free." + (q.one ? "" : " Your catch in " + q.area + " is still open."), { life: 420, col: "#6a3a9a" });
    M.save(true);
  }
  // what we last heard about your partner, kept in the save: their card (the shared % and their Trainer Card page work offline too)
  function keep() {
    const n = nz(), t = link && link.theirs; if (!n || !n.link || !t) return;
    n.link.theirs = { name: pname(), status: link.status, got: t.got | 0, full: t.full ? 1 : 0, steps: t.steps | 0, card: t.card || null, bl: t.bl || [], deaths: t.deaths | 0,
      areas: Object.keys(t.areas || {}).length, look: t.look || null, champ: t.champ ? 1 : 0, names: t.names || {}, at: Date.now(),
      grave: Array.isArray(t.grave) ? t.grave : [], amap: t.areas || {}, rel: link.rel || [] };   // (for the GRAVEYARD: theirs, and why a pair has nobody on their side)
  }
  // the link is gone (your friend said no to the invite, or it can't be found): carry on as a normal Nuzlocke
  function gone(msg) {
    const n = nz(); if (!n || n.mode !== "soul") return;
    n.mode = "solo"; n.linkGone = n.link; delete n.link; link = null; missing = false;
    M.toast(msg || "Your Soul Link isn't there any more. This run carries on as a regular Nuzlocke.", { life: 400, col: "#6a3a9a" });
    M.save(true);
  }

  /* ---------- keeping in step: what the partner did, done here too ---------- */
  const queue = [];
  function reconcile() {
    const n = nz(); if (!n || !link) return;
    if (link.status === "cancelled") { gone(pname() + " said no to the Soul Link, so this run carries on as a regular Nuzlocke."); return; }
    if (link.status === "over" && !n.over && M.nuzOn()) {
      // the falls that came along with it land first, on the GRAVEYARD (the run's ending, so the fallen are back right away: the
      // BACemon itself stays where it is)
      for (const area of link.dead || []) {
        const f = findMon(area); if (!f) continue;
        const m = f.m; n.grave.push({ id: m.id, nick: m.nick || "", lv: m.lv, gold: !!m.gold, at: Date.now(), ms: M.G.ms || 0, where: area, by: "Soul Link", area });
        n.deaths++;
      }
      const why = link.theirs.over ? link.theirs.over.why : "";
      M.nuzEnd("partner"); if (n.over) n.over.partner = why || "wipe";
      graveSend(); M.save(true);
      M.nuzGameOver();   // (right away, over whatever's going on: a battle steps aside for it)
    }
    for (const area of link.dead || []) {
      if (queue.some(q => q.k === "dead" && q.area === area)) continue;
      if (findMon(area)) queue.push({ k: "dead", area });
    }
    flush();
    if (!M.nuzOn()) return;
    news(syncNames());
    // an area your partner missed in, or whose catch of theirs is gone already: there's no catch there for you either
    // (so nobody has to go there to keep in step, and you never catch one that's linked to a fallen BACemon)
    for (const [a, v] of Object.entries(link.theirs.areas || {})) {
      const gone = caught(v) && (link.dead || []).includes(a);
      if ((v !== "-" && !gone) || n.areas[a] !== undefined) continue;
      n.areas[a] = { id: null, got: 0, at: Date.now(), skip: 1 };
      send("area", { area: a, sp: "=" });
      if (gone) M.toast("🔗 " + ((link.rel || []).includes(a) ? pname() + " let their " + theirName(a) + " from " + a + " go" : pname() + "'s " + theirName(a) + " from " + a + " is gone") + ", so there's no catch for you there.", { life: 340, col: "#6a3a9a" });
    }
    // you were waiting, and your partner's caught up
    if (waited && !ahead(link)) { waited = 0; M.toast("🔗 " + pname() + " caught up. You can move on!", { life: 300, col: "#6a3a9a" }); }
    // badges, Champion, The Old Call and the run's Trainer Card page (its steps, how much is filled, full yet?): tell the server when they go up
    const G = M.G, f = G.flags || {}, rep = n.link.rep || (n.link.rep = { b: 0, c: 0, o: 0 }), cd = card();
    const b = badges(G), c = f.champion ? 1 : 0, o = f.ocDone ? 1 : 0, k = cd.steps, g = cd.got, u = cd.full ? 1 : 0, d = n.deaths | 0, mine = link.mine;
    const dx = Object.keys((G.dex && G.dex.caught) || {}).length, mdx = Array.isArray(mine.dex) ? mine.dex.length : -1;
    if (b > rep.b || c > rep.c || o > rep.o || k > (rep.k | 0) || g > (rep.g | 0) || u > (rep.u | 0) || d > (rep.d | 0) || !rep.lk || dx > (rep.dx | 0)
      || b > mine.badges || c > mine.champ || k > (mine.steps | 0) || g > (mine.got | 0) || u > (mine.full | 0) || d > (mine.deaths | 0) || !mine.look || (mdx >= 0 && dx > mdx)) {
      Object.assign(rep, { b, c, o, k, g, u, d, dx }); rep.lk = 1;
      act("prog", { badges: b, champ: c, oc: o, steps: k, got: g, full: u, card: cd.keys, deaths: d, bl: (G.badges || []).slice(0, 8), look: G.look, dex: Object.keys((G.dex && G.dex.caught) || {}) })
        .then(r => { if (!r || !r.ok) rep.dx = 0; });   // (didn't get there: your BACedex goes again next time)
    }
    // your GRAVEYARD, for your partner's (when someone falls, or the server's copy is behind)
    const gl = Math.min(n.grave.length, 120), mg = Array.isArray(mine.grave) ? mine.grave.length : -1;
    if (gl !== (rep.gl | 0) || (mg >= 0 && gl !== mg && !(n.link.out || []).some(q => q.kind === "grave"))) { rep.gl = gl; graveSend(); }
    if (free() && M.nuzSoulReady() && M.nuzCheck) M.nuzCheck();   // both cards full: you've both won
  }
  // heads-ups: what your partner just caught (and named), named or missed. The first time, what came before is just noted.
  // renamed: your BACemon that just took their pair's name (syncNames), told along with the news (or on their own)
  let waited = 0;
  function news(renamed) {
    const n = nz(), t = link.theirs, names = t.names || {}, now = {}, pn = link.pn || {}, ren = {};
    for (const r of renamed || []) ren[r.area] = r;
    for (const [a, v] of Object.entries(t.areas || {})) now[a] = v + "|" + (names[a] || "");
    const was = n.link.seen; n.link.seen = now;
    if (was) for (const a of Object.keys(now)) {
      if (was[a] === now[a]) continue;
      const v = t.areas[a], nick = names[a], before = was[a], r = ren[a], byMe = pn[a] && pn[a].by === link.me;
      const too = r ? (r.was ? " Theirs got its name first, so your " + spn(r.m.id) + " is called " + nick + " too: a pair shares one name." : " Your " + spn(r.m.id) + " from there is called " + nick + " too.")
        : nick && !byMe && n.areas[a] === undefined ? " Your catch there will be called " + nick + " too." : "";
      if (caught(v)) {
        if (before && before.split("|")[0] === v) { if (!byMe) M.toast("🔗 " + pname() + " named their " + spn(v) + " " + nick + "." + too, { life: 340, col: "#6a3a9a" }); }
        else M.toast("🔗 " + pname() + " caught a " + spn(v) + (a === START_AREA ? " as their first BACemon" : " in " + a) + (!nick ? "!" : byMe ? ". It's called " + nick + " too, like yours!" : " and named it " + nick + "!") + too, { life: 380, col: "#6a3a9a" });
        delete ren[a];
      } else if (v === "-") {
        const mine = n.areas[a];
        M.toast("🔗 " + pname() + " lost their encounter in " + a + (mine && mine.got ? "." : ", so there's no catch for you there either."), { life: 340, col: "#6a3a9a" });
      }
    }
    // a rename with no news to go with it (you both named yours at about the same time and theirs got there first, or a run from
    // before pairs shared names)
    for (const r of Object.values(ren)) {
      const v = t.areas[r.area];
      M.toast("🔗 Your " + spn(r.m.id) + " is called " + r.m.nick + " now, like " + pname() + "'s " + (caught(v) ? spn(v) : "BACemon") + ": a pair shares one name" + (r.was ? ", and theirs was named first." : "."), { life: 380, col: "#6a3a9a" });
    }
  }
  // the two BACemon in a pair share one name (link.pn: the first name either of you gave it). Yours takes it if it's different.
  function syncNames() {
    const out = [], pn = link && link.pn, G = M.G; if (!pn || !G) return out;
    for (const m of G.party.concat(...(G.boxes || []))) {
      if (!m || !m.nuzArea) continue;
      const x = pn[m.nuzArea]; if (!x || !x.n || m.nick === x.n) continue;
      out.push({ area: m.nuzArea, m, was: m.nick || "" });
      m.nick = x.n; m.named = 1;
    }
    if (out.length) M.save(true);
    return out;
  }
  // a catch (or first pick) whose pair already has a name: it gets that name, no naming screen (battlescene.js, story.js)
  M.nuzSoulPairName = function (area) {
    const L = fresh() || link; if (!soul() || !L || !area || !L.pn) return null;
    const x = L.pn[area]; if (!x || !x.n) return null;
    const v = L.theirs.areas[area];
    return { nick: x.n, text: "It's paired with " + pname() + "'s " + (caught(v) ? spn(v) : "BACemon") + ", so it's called " + x.n + " too. A pair shares one name." };
  };
  const caught = v => !!(v && v !== "-" && v !== "=" && D.SPECIES[v]);
  const theirName = a => { const t = link && link.theirs, v = t && t.areas[a]; return (t && t.names && t.names[a]) || (caught(v) ? spn(v) : "BACemon"); };
  const pairGone = (L, a) => caught(L.theirs.areas[a]) && (L.dead || []).includes(a);
  // your partner has one from that evolution line (a whole line counts as one BACemon)
  const theirsHas = (L, sp) => theirIds(L).some(v => D.familyOf(v) === D.familyOf(sp));
  // everything your partner has had: their first pick, their area catches and their whole BACedex (gifts too)
  const theirIds = L => [L.theirs.starter].concat(Object.values(L.theirs.areas || {}), Array.isArray(L.theirs.dex) ? L.theirs.dex : []).filter(caught);
  M.nuzSoulFams = function () { const L = fresh() || link; return soul() && L ? new Set(theirIds(L).map(v => D.familyOf(v))) : null; };
  const card = () => M.nuzCard(M.G) || { got: 0, need: 96, steps: 0, stepsNeed: 27, full: false };
  // in step: the badges, the Champion and the post-game battles (DATA.runCard steps). Discs and side quests never make anyone wait.
  const myCard = () => card().steps;
  const theirCard = L => (typeof L.theirs.steps === "number" ? L.theirs.steps : (L.theirs.badges | 0) + (L.theirs.champ ? 1 : 0));
  // a Soul Link is won together: are both of your cards at 100%?
  M.nuzSoulReady = function () {
    const L = fresh(), c = card();
    return !!(L && c.full && L.theirs.full);
  };
  // the BACemon caught in that area, if it's still with you (party first, then the PC)
  function findMon(area) {
    const G = M.G; if (!G) return null;
    for (const m of G.party) if (m && m.nuzArea === area) return { m, where: "party" };
    for (const box of G.boxes) for (const m of box) if (m && m.nuzArea === area) return { m, where: "box", box };
    return null;
  }
  // only when you're free: just walking around, no text box, menu or battle
  const free = () => M.G && M.scene === M.overworld && !M.layers.some(L => !L.passthrough && !L.invisible) && !M.busy && !M.inputLocked;
  // how a linked fall is told: your partner's BACemon fell, or they missed the catch from that area
  function fallText(area, m) {
    const t = link && link.theirs, v = t && t.areas[area], nick = m.nick || spn(m.id);
    if (v === "-") return pname() + " lost their encounter in " + area + ", so your " + nick + " is gone too. They were linked.";
    const theirs = theirName(area);
    if ((link.rel || []).includes(area)) return pname() + " let their " + theirs + " go, so your " + nick + " is gone too. They were linked.";
    return pname() + "'s " + theirs + " fell... and so did your " + nick + ". They were linked.";
  }
  // the falls happen the moment you're free (or before a battle), all at once: what's to be said about them comes after, so a fall
  // never waits on a message still being read
  const toSay = [];
  function fallsNow() {
    const n = nz(); if (!n || !M.nuzOn()) return;
    for (let i = 0; i < queue.length; i++) {
      const q = queue[i]; if (q.k !== "dead") continue;
      queue.splice(i--, 1);
      const f = findMon(q.area); if (!f) continue;
      const m = f.m; toSay.push(fallText(q.area, m));
      if (f.where === "party") M.G.party.splice(M.G.party.indexOf(m), 1); else f.box.splice(f.box.indexOf(m), 1);
      n.grave.push({ m, at: Date.now(), ms: M.G.ms || 0, where: q.area, by: "Soul Link" });
      n.deaths++;
    }
  }
  async function applyQueue(force) {
    if ((!queue.length && !toSay.length) || (!force && !free())) return;
    const had = toSay.length; fallsNow(); if (toSay.length > had) M.save(true);
    if (applying) return;
    applying = true; M.busy++;
    try {
      while (toSay.length) { M.sfx && M.sfx("faint"); await M.say(toSay.shift()); }
      if (M.nuzOn() && !M.G.party.length) await refill();
      while (queue.length) {
        const q = queue.shift(), n = nz(); if (!n || !M.nuzOn()) { queue.length = 0; break; }
        if (q.k === "dead") { queue.unshift(q); fallsNow(); while (toSay.length) { M.sfx && M.sfx("faint"); await M.say(toSay.shift()); } if (M.nuzOn() && !M.G.party.length) await refill(); }
        else if (q.k === "over") {
          M.nuzEnd("partner"); if (n.over) n.over.partner = q.why || "wipe"; graveSend(); M.save(true);
          await M.nuzGameOver();
          return;
        }
      }
      M.save(true);
    } finally { M.busy--; applying = false; }
  }
  // the whole party fell through links: the next one in the PC steps up (or the run is over)
  async function refill() {
    const G = M.G, r = teamFix();   // (a pair from the PC steps up, and its partner joins your partner's team)
    if (r === "none") { await noneLeft(); return; }
    if (G.party.length) return;
    if (M.nuzWipe && M.nuzWipe()) await M.nuzOverSay();
  }
  setInterval(() => applyQueue(), 250);
  // the run is over and your partner pressed TRY AGAIN first: say their new invite is waiting (once, for a couple of days after the run ended)
  M.nuzSoulRetryCheck = async function () {
    const n = nz();
    if (!n || n.mode !== "soul" || !n.link || !n.over || n.won || n.retryTold || !Net.token() || !free() || Date.now() - (n.over.at || 0) > 2 * 864e5) return;
    const r = await Net.api("/mon/link/list"); if (!r.ok || nz() !== n) return;
    const inv = (r.j.links || []).find(L => L.status === "invite" && L.me === "b" && L.partner.id === n.link.with && L.id > n.link.id);
    if (!inv) return;
    n.retryTold = inv.id;
    M.toast("🔗 " + (clean(n.link.name) || "Your partner") + " wants to try again! TRY AGAIN on RUN (START menu) joins their new Soul Link.", { life: 480, col: "#6a3a9a" });
  };
  setInterval(M.nuzSoulRetryCheck, 45000);
  // a linked BACemon that fell in your partner's game while you're battling falls right there, at the start of your next turn
  // (battlescene.js plays what this returns): out it goes, the next one comes in, or the battle's lost if nobody's left
  // is a linked fall waiting for a BACemon on your team? (the battle menus step aside for it, so a fallen one never gets another turn)
  M.nuzSoulFallNow = function () {
    if (!queue.length || !soul()) return false;
    return queue.some(q => { if (q.k !== "dead") return false; const f = findMon(q.area); return !!(f && f.where === "party" && f.m.hp > 0); });
  };
  M.nuzSoulMidBattle = function (st) {
    if (!soul() || !queue.length) return null;
    const ev = [], P = st.sides[0];
    for (let i = 0; i < queue.length; i++) {
      const q = queue[i]; if (q.k !== "dead") continue;
      const f = findMon(q.area); if (!f || f.where !== "party" || f.m.hp <= 0) continue;
      queue.splice(i--, 1);
      const m = f.m, active = P.party[P.act] === m;
      ev.push({ t: "text", s: fallText(q.area, m) });
      m.hp = 0; m.st = null; m._fainted = true; m._link = 1;   // (nuzAfter puts it on the FALLEN list as a Soul Link fall)
      if (active) ev.push({ t: "hp", side: 0, hp: 0, max: BATTLE.maxHp(m) }, { t: "faint", side: 0 });
    }
    if (!ev.length) return null;
    M.sfx && M.sfx("faint");
    if (!P.party.some(x => x.hp > 0)) { st.over = "lose"; ev.push({ t: "lose" }); }
    else if (P.party[P.act].hp <= 0) st.need = "switch";
    return ev;
  };
  document.addEventListener("visibilitychange", () => {   // back on this tab: catch up right away (a phone may have paused the wait)
    if (document.hidden || !soul()) return;
    if (waitCtl) { waitCtl.why = "look"; try { waitCtl.abort(); } catch (e) { /* */ } }
    poll();
  });

  /* ---------- the rules on top of the Nuzlocke ones (mon/nuzlocke.js calls these) ---------- */
  // ahead = you've taken a step your partner hasn't: an area's catch, or a row on the run's Trainer Card page
  function ahead(L) {
    const n = nz();
    return Object.keys(n.areas).some(a => L.theirs.areas[a] === undefined) || myCard() > theirCard(L);
  }
  const waitMsg = what => "Your Soul Link is waiting for " + pname() + " to " + what + ". Play on, catch up anywhere they've been, or wait a moment.";
  M.nuzSoul = function (foe, area, o) {
    if (!soul()) return null;
    o = o || {};
    if (missing) { poll(); return { wait: once("missing", "Your Soul Link run isn't on the BAC account you're logged in with. Log in with the one you started it on, or end the link from RUN on the START menu."), can: false }; }
    const L = fresh(); if (!L) { poll(); return { wait: once("net", "Your Soul Link can't move on right now: it can't reach the BAC server. Try again in a moment."), can: false }; }
    if (Date.now() - linkAt > (waiting && Date.now() >= oldServer ? 20000 : 4000)) poll();   // (the long wait keeps it fresh; a quick check if it's been quiet)
    if (L.status === "invite" && !L.theirs.starter) return { wait: once("join", "Your Soul Link is waiting for " + pname() + " to join and pick a first BACemon."), can: false };
    if (L.theirs.areas[area] === "-") return { can: false, skip: true, area, why: lostMsg(area), note: lostMsg(area) };
    if (pairGone(L, area)) return { can: false, skip: true, area, why: goneMsg(area), note: goneMsg(area) };
    if (L.theirs.areas[area] === undefined && ahead(L)) { waited = Date.now(); return { wait: once("w:" + area, waitMsg("catch up with you")), can: false }; }
    if (theirsHas(L, foe.id)) return hasIt(foe, area, !M.nuzAnyLeft(foe.id));   // (keep looking, unless nothing else here is new to either of you)
    return null;
  };
  const lostMsg = area => pname() + " lost their encounter in " + area + ", so there's no catch for you here either.";
  const goneMsg = area => ((link && link.rel || []).includes(area) ? pname() + " let their " + theirName(area) + " go" : pname() + "'s " + theirName(area) + " from " + area + " is gone") + ", so there's no catch for you here.";
  // one your partner has (or met first): you can't catch it. Keep looking, unless it's one of a kind (then this area has no catch for you)
  function hasIt(foe, area, one, met) {
    const L = fresh() || link, exact = L && theirIds(L).includes(foe.id);
    const what = pname() + (met ? " found a " + spn(foe.id) + " first" : " already has " + (exact ? "a " + spn(foe.id) : "one from the " + spn(D.familyOf(foe.id)) + " line"));
    return one ? { can: false, skip: true, one: true, first: true, area, why: what + ". You can't both have one, and nothing else here is new to either of you, so there's no catch for you in " + area + ".", note: what + ". Nothing else here is new, so there's no catch for you in " + area + "." }
      : { can: false, dupe: true, first: false, area, why: what + ". You can't both have one, so you can't catch this one. Keep looking in " + area + "!", note: what + ", so you can't catch this one. Your catch in " + area + " is still open." };
  }
  // the moment you meet a BACemon you could catch: claim it on the server, so if you both meet one at once, it's whoever met theirs first
  M.nuzSoulMeet = async function (foe, z, o) {
    if (!soul() || !z || !z.can) return;
    const r = await act("meet", { area: z.area, sp: foe.id });
    if (!r.ok && r.j && r.j.taken) Object.assign(z, hasIt(foe, z.area, !M.nuzAnyLeft(foe.id), !!r.j.met));
  };
  // just before a ball: is it still yours? (your partner might have caught one since, or the claim couldn't get through)
  M.nuzSoulBall = async function (o) {
    const z = o.nuz; if (!soul() || !z || !z.can) return;
    if (z.claim) await z.claim;
    if (!z.can) return;
    const L = await poll(); if (!L) return;
    const foe = o.foe[0];
    if (L.theirs.areas[z.area] === "-") Object.assign(z, { can: false, skip: true, first: false, why: lostMsg(z.area) });
    else if (pairGone(L, z.area)) Object.assign(z, { can: false, skip: true, first: false, why: goneMsg(z.area) });
    else if (theirsHas(L, foe.id)) Object.assign(z, hasIt(foe, z.area, !M.nuzAnyLeft(foe.id)));
  };
  // after a wild battle that didn't end in a catch: if your partner has that BACemon now, the area isn't used up (keep looking)
  M.nuzSoulKeepLooking = function (foe) { const L = fresh(); return !!(soul() && L && theirsHas(L, foe.id)); };
  // an area's catch is done: tell the server (a species and its name, "-" missed, "=" no catch). If your partner got that one first, yours goes free.
  M.nuzSoulArea = function (area, a, m, one) {
    if (!soul()) return;
    send("area", { area, sp: a.skip ? "=" : a.got ? a.id : "-", nick: m && a.got ? m.nick || "" : undefined, one: one ? 1 : 0 });
  };
  M.nuzSoulName = function (area, nick) { if (soul() && nick) send("name", { area, nick }); };
  M.nuzSoulDeath = function (m) { if (soul() && m.nuzArea && !m._link) send("dead", { area: m.nuzArea }); };
  // letting a BACemon go from the PC: its partner goes too (menus.js asks first, naming the one that goes with it)
  M.nuzSoulPair = function (m) {
    const L = fresh() || link, a = m && m.nuzArea;
    if (!soul() || !L || !a || !caught(L.theirs.areas[a]) || (L.dead || []).includes(a)) return null;
    return pname() + "'s " + theirName(a);
  };
  // what to ask before letting one go (null: the usual question). One still waiting for its partner takes your partner's catch there with it.
  M.nuzSoulReleaseAsk = function (m) {
    const L = fresh() || link, a = m && m.nuzArea; if (!soul() || !L || !a || (L.dead || []).includes(a)) return null;
    const pair = M.nuzSoulPair(m); if (pair) return "Release " + nm(m) + " for good? " + pair + " goes too, since they're linked.";
    if (L.theirs.areas[a] === undefined) return "Release " + nm(m) + " for good? Then " + pname() + " gets no catch in " + a + " either.";
    return null;
  };
  M.nuzSoulRelease = function (m) { const L = fresh() || link; if (soul() && m.nuzArea && !(L && (L.dead || []).includes(m.nuzArea))) send("dead", { area: m.nuzArea, why: "release" }); };
  const graveSend = () => { if (M.nuzGraveOut) send("grave", { grave: M.nuzGraveOut() }); };
  M.nuzSoulOver = function (why) { if (nz() && nz().mode === "soul" && nz().link) { graveSend(); send("over", { why }); } };
  M.nuzSoulWon = function () { if (nz() && nz().mode === "soul" && nz().link) { graveSend(); send("won", {}); } };
  // the GRAVEYARD, opened: the latest from your partner (a run that's over doesn't keep in touch by itself)
  M.nuzSoulRefresh = async function () {
    const n = nz(); if (!n || !n.link || !Net.token()) return;
    flush();
    const r = await Net.api("/mon/link/get?id=" + n.link.id);
    if (r.ok && nz() === n) { link = r.j.link; linkAt = Date.now(); keep(); }
  };
  // the first pick: claimed on the server first, so you two can't both take the same one
  M.soulStarterClaim = async function (sp) {
    if (!soul()) return null;
    const r = await act("starter", { area: START_AREA, sp });
    if (r.ok) { nz().areas[START_AREA] = { id: sp, got: 1, at: Date.now() }; return null; }
    if (r.j && r.j.taken) return pname() + " already picked " + spn(sp) + ". In a Soul Link you can't both have the same BACemon, so pick another one!";
    return "Your Soul Link can't reach the BAC server right now, so it can't save your pick. Try again in a moment.";
  };
  /* ---------- the big battles wait for your partner too: any battle that can fill a row of the run's Trainer Card page you
     haven't filled yet, while you've filled more rows than they have. "badge" and "champion": the Gyms and the League. ---------- */
  const ROW_IDS = { stumberr: "stumWin", ranked: "rk10", oc_timrek: "ocDone" };   // (the BACoffs Cup isn't on a run's page, so it never waits)
  function rowOf(tr) {
    const id = String(tr.id || "");
    if (tr.row) return tr.row;
    if (/^re_/.test(id)) return "rm_" + id.slice(3);   // a Gym Leader rematch
    if (/^(elite|champion)$/.test(tr.cls)) return /_r$/.test(id) ? "champAgain" : "champion";
    if (tr.cls === "leader") return "badge";
    return ROW_IDS[id] || null;
  }
  // can you take this step now? false = not yet (it says why). Rows you've filled already are always fine.
  M.nuzGate = async function (row) {
    if (!soul() || !row) return true;
    if (row !== "badge" && row !== "champion" && M.flag(row)) return true;
    const L = fresh() || await poll();
    if (!L) { await M.say("Your Soul Link can't reach the BAC server right now. Try again in a moment."); return false; }
    const mine = myCard(), theirs = theirCard(L);
    if (mine <= theirs) return true;
    waited = Date.now();
    if (row === "badge") await M.say(waitMsg("earn their badge number " + badges(M.G)));
    else if (row === "champion") await M.say(waitMsg("earn all 8 badges"));
    else await M.say(waitMsg("catch up. Of the run's " + card().stepsNeed + " badges and big battles, they've done " + theirs + " and you've done " + mine));
    return false;
  };
  // before any battle: anything that fell in your partner's game falls here first, so a fallen BACemon never battles
  const before = async () => {
    if (!soul()) return;
    if (Date.now() - linkAt > 3000) await poll();
    if (queue.length) await applyQueue(true);
    if (teamFix() === "none") await noneLeft();
  };
  const battle0 = M.S.battle;
  M.S.battle = async function (tr) {
    if (soul() && tr && !(await M.nuzGate(rowOf(tr)))) return "wait";
    await before();
    return battle0.apply(this, arguments);
  };
  // the Old Call's Hosts (the trials and the Host Showdown) say which row they fill (mon/oldcall.js)
  const wild0 = M.S.wild;
  M.S.wild = async function (id, lv, o) {
    if (soul() && o && o.row && !(await M.nuzGate(o.row))) return "wait";
    await before();
    return wild0.apply(this, arguments);
  };

  /* ---------- your teams match: only pairs can be on a team, and a pair is on both teams or neither ----------
     A pair is the two BACemon caught in the same area, both alive. L.team (the server's) lists the pairs on the team, 6 at most. Moving one
     in or out of the PC moves its partner too, in the other game, the next time that player is free: never in a battle, and never healed on
     the way, so nobody can heal anyone from afar. Gifts have no partner, so they stay in the PC; a catch waits there until its partner is
     caught, then they join together. Until your partner has a first pick, yours stays with you. Checked before every battle too. */
  // "pair" (its partner is alive in your partner's game), "wait" (your partner hasn't caught theirs yet) or "solo" (no partner: a gift,
  // or your partner got no catch there)
  function kindOf(m, L) {
    const a = m && m.nuzArea; if (!a || (L.dead || []).includes(a)) return "solo";
    const v = L.theirs.areas[a];
    return v === undefined ? "wait" : caught(v) ? "pair" : "solo";
  }
  const started = L => L && L.status === "live" && caught(L.theirs.areas[START_AREA]);   // you both have a first pick
  // the team as it'll be once what you've sent gets there (a pair you just put in the PC isn't pulled back out meanwhile)
  const teamOf = L => {
    if (!Array.isArray(L.team)) return null;
    const out = (nz().link.out || []).filter(q => q.kind === "team");
    let t = L.team.slice();
    for (const q of out) { t = t.filter(a => a !== q.area); if (q.on) t.push(q.area); }
    return t;
  };
  const outbox = k => (nz().link.out || []).filter(q => q.kind === k);
  const toBox = m => {   // into the PC as it is (no healing)
    const G = M.G;
    for (let k = 0; k < G.boxes.length; k++) { const b = (G.box + k) % G.boxes.length; if (G.boxes[b].length < 30) { G.boxes[b].push(m); return b; } }
    G.boxes.push([m]); return G.boxes.length - 1;
  };
  const nm = m => m.nick || spn(m.id);
  const whyOut = (m, L, k) => k === "solo" ? (m.nuzArea ? pname() + " got no catch in " + m.nuzArea + ", so " + nm(m) + " has no partner. It went to the PC: only pairs can be on your team."
      : nm(m) + " has no partner (it was a gift), so it went to the PC. In a Soul Link, only pairs can be on your team.")
    : k === "wait" ? nm(m) + " waits in the PC until " + pname() + " catches theirs in " + m.nuzArea + ". Then they join your teams together."
    : "Your teams match: " + pname() + "'s " + theirName(m.nuzArea) + " is in their PC, so your " + nm(m) + " went to yours.";
  M.nuzSoulKind = m => { const L = fresh() || link; return soul() && started(L) ? kindOf(m, L) : null; };
  // puts your team right. Returns "none" if you have no pair left to battle with (the run is over), else whether anything moved.
  function teamFix() {
    const L = fresh(), G = M.G; if (!soul() || !L || !G) return false;
    const said = [], out = (m, why) => { G.party.splice(G.party.indexOf(m), 1); delete m._joinTeam; toBox(m); said.push(why); };
    if (!started(L)) {   // before your partner has a first pick: yours stays with you, gifts still go to the PC
      for (const m of G.party.slice()) if (G.party.length > 1 && kindOf(m, L) === "solo") out(m, whyOut(m, L, "solo"));
      said.forEach(t => M.toast("🔗 " + t, { life: 340, col: "#6a3a9a" }));
      return said.length > 0;
    }
    const team = teamOf(L);
    if (!team) {   // the first time: the pairs on your team now start the list (a run from before teams matched, or a brand new one)
      if (!outbox("teaminit").length) send("teaminit", { init: G.party.filter(m => m.hp > 0 && kindOf(m, L) === "pair").map(m => m.nuzArea).slice(0, 6) });
      return false;
    }
    for (const m of G.party) if (m._joinTeam && team.includes(m.nuzArea)) delete m._joinTeam;   // (it made it onto the team)
    // (everyone, fainted or not: the FALLEN list is the Nuzlocke rules' job, and the first battle with Bagel doesn't count)
    const all = G.party.concat(...G.boxes), up = m => m.hp > 0;
    const isTeam = m => kindOf(m, L) === "pair" && (team.includes(m.nuzArea) || m._joinTeam);
    let want = all.filter(m => kindOf(m, L) === "pair" && team.includes(m.nuzArea)).concat(all.filter(m => isTeam(m) && !team.includes(m.nuzArea)));
    let joinNote = null;
    if (!want.length) {   // nobody on the team: one of your pairs joins it (its partner joins your partner's team), else one still waiting for its partner
      const kind = k => G.party.find(m => kindOf(m, L) === k) || all.find(m => up(m) && kindOf(m, L) === k) || all.find(m => kindOf(m, L) === k);
      const p = kind("pair"), w = !p && kind("wait");
      if (p) { p._joinTeam = 1; want = [p]; if (!G.party.includes(p)) joinNote = nm(p) + " joined your team, so you have a pair to battle with. " + pname() + "'s " + theirName(p.nuzArea) + " joins theirs."; }
      else if (w) want = [w];
      else return "none";
    }
    want = want.slice(0, 6);
    // out: anything that can't be on your team (always keeping one, so there's someone to walk around with)
    for (const m of G.party.slice()) if (!want.includes(m)) { if (G.party.length <= 1) break; out(m, whyOut(m, L, kindOf(m, L))); }
    // in: the pairs on the team that are in the PC
    for (const m of want) {
      if (G.party.includes(m)) continue;
      if (G.party.length >= 6) { const x = G.party.find(y => !want.includes(y)); if (!x) continue; out(x, whyOut(x, L, kindOf(x, L))); }
      const f = findMon(m.nuzArea); if (!f || f.where !== "box") continue;
      f.box.splice(f.box.indexOf(m), 1); G.party.push(m);
      said.push(joinNote && m === want[0] ? joinNote : "Your teams match: " + pname() + "'s " + theirName(m.nuzArea) + " is on their team, so your " + nm(m) + " joined yours.");
    }
    for (const m of G.party.slice()) if (!want.includes(m) && G.party.length > 1 && want.some(w => G.party.includes(w))) out(m, whyOut(m, L, kindOf(m, L)));
    // a pair you just caught, or one that joined because nobody was left: onto the shared team (if there's room: 6 pairs at most)
    for (const m of G.party) if (m._joinTeam && !team.includes(m.nuzArea)) send("team", { area: m.nuzArea, on: 1 });
    said.forEach(t => M.toast("🔗 " + t, { life: 380, col: "#6a3a9a" }));
    if (said.length) M.save(true);
    return said.length > 0;
  }
  // the server said the team already has 6 pairs: the one you just caught waits in the PC
  function teamFull(area) {
    const f = findMon(area); if (!f) return;
    delete f.m._joinTeam;
    if (f.where === "party" && M.G.party.length > 1) { M.G.party.splice(M.G.party.indexOf(f.m), 1); toBox(f.m); }
    M.toast("🔗 Your Soul Link team already has 6 pairs, so " + nm(f.m) + " is in the PC. Swap it in at a PC whenever you like.", { life: 380, col: "#6a3a9a" });
    M.save(true);
  }
  // no pair left to battle with (and none waiting for a partner): the run is over, for both of you
  let ending = false;
  async function noneLeft() {
    if (ending || !M.nuzOn()) return;
    ending = true; M.busy++;
    try {
      M.nuzEnd("wipe"); if (nz().over) nz().over.none = 1; if (M.nuzSoulOver) M.nuzSoulOver("wipe");
      await M.nuzGameOver();
    } finally { M.busy--; ending = false; }
  }
  setInterval(() => { if (!ending && !applying && !queue.length && soul() && free() && teamFix() === "none") noneLeft(); }, 700);
  // a new BACemon: a gift (no partner) goes straight to the PC; so does a catch still waiting for its partner. A pair joins the team.
  const add1 = M.addMon;
  M.addMon = function (m) {
    let r = add1.apply(this, arguments);
    const L = fresh() || link, G = M.G;
    if (!soul() || !L || !m || !r || r.where !== "party") return r;
    const k = kindOf(m, L);
    if (k === "pair" && started(L)) m._joinTeam = 1;
    else if (G.party.length > 1 && (k === "solo" || (k === "wait" && started(L)))) {
      G.party.splice(G.party.indexOf(m), 1); const box = toBox(m); r = Object.assign({}, r, { where: "box", box });
      M.toast("🔗 " + (k === "solo" ? nm(m) + " has no partner (it was a gift), so it's in the PC. In a Soul Link, only pairs can be on your team." : whyOut(m, L, "wait").replace(" waits in the PC until", " is in the PC until")), { life: 380, col: "#6a3a9a" });
    }
    return r;
  };
  // the PC: taking one out (only a pair, and its partner joins your partner's team: null = fine, else what to say)
  M.nuzSoulJoin = async function (m) {
    if (!soul()) return null;
    const L = fresh() || await poll();
    if (!L) return "Your Soul Link can't reach the BAC server right now. Try again in a moment.";
    const k = kindOf(m, L);
    if (!started(L)) return k === "solo" ? nm(m) + " has no partner (it was a gift). In a Soul Link, only pairs can be on your team." : null;
    if (k === "solo") return m.nuzArea ? pname() + " got no catch in " + m.nuzArea + ", so " + nm(m) + " has no partner. In a Soul Link, only pairs can be on your team." : nm(m) + " has no partner (it was a gift). In a Soul Link, only pairs can be on your team.";
    if (k === "wait") return nm(m) + " is waiting for its partner: " + pname() + " hasn't caught theirs in " + m.nuzArea + " yet.";
    if ((teamOf(L) || []).includes(m.nuzArea)) return null;
    const r = await act("team", { area: m.nuzArea, on: 1 });
    if (r.ok) { M.toast("🔗 " + pname() + "'s " + theirName(m.nuzArea) + " joins their team too.", { life: 300, col: "#6a3a9a" }); return null; }
    if (r.j && r.j.full) return "Your Soul Link team already has 6 pairs. Put one in the PC first.";
    if (!r.status || r.status >= 500) return "Your Soul Link can't reach the BAC server right now. Try again in a moment.";
    return nm(m) + " can't join your team right now.";
  };
  // ...and putting one in (its partner goes to your partner's PC). Your last pair stays.
  M.nuzSoulLeave = function (m) {
    const L = fresh() || link; if (!soul() || !L || !started(L) || kindOf(m, L) !== "pair") return null;
    const team = teamOf(L) || [];
    if (!team.includes(m.nuzArea) && !m._joinTeam) return null;
    if (!M.G.party.some(x => x !== m && x.hp > 0 && kindOf(x, L) === "pair" && (team.includes(x.nuzArea) || x._joinTeam))) return "That's the last pair on your team. Take another pair out of the PC first.";
    delete m._joinTeam;
    send("team", { area: m.nuzArea, on: 0 });
    M.toast("🔗 " + pname() + "'s " + theirName(m.nuzArea) + " goes to their PC too.", { life: 300, col: "#6a3a9a" });
    return null;
  };

  /* ---------- starting one: NEW GAME → SOUL LINK (returns the new G.nuz, or null) ---------- */
  M.soulSetup = async function () {
    if (!Net.token()) { await M.say("Soul Link is played online with a friend. Log in first with ☁️ above the game."); return null; }
    await M.say("Checking for Soul Link invites...", { auto: 30 });
    const [lr, fr] = await Promise.all([Net.api("/mon/link/list"), Net.api("/friends/state")]);
    if (!lr.ok || !fr.ok) { await M.say("Couldn't reach the BAC server. Try again in a moment."); return null; }
    const invites = lr.j.links.filter(L => L.status === "invite" && L.me === "b");
    const friends = (fr.j.friends || []).slice(0, 30);
    for (;;) {
      const items = invites.map(L => "JOIN " + (clean(L.partner.name).toUpperCase().slice(0, 10) || "A FRIEND")).concat(["NEW SOUL LINK", "BACK"]);
      const c = await M.menu(items, { x: 120, y: 8, w: 116, rows: 7, info: k => {
        M.box(4, 8, 112, 100);
        const txt = k < invites.length ? (clean(invites[k].partner.name) || "A friend") + " invited you to a Soul Link run. You go for 100% together." : k === invites.length ? "Invite a friend. You both play your own game at the same time." : "";
        M.wrap(txt, 96).slice(0, 7).forEach((ln, j) => M.text(ln, 12, 16 + j * 13));
      } });
      if (c < 0 || c === items.length - 1) return null;
      if (c < invites.length) {   // joining a friend's run: their rules
        const L = invites[c], who = clean(L.partner.name) || "your friend";
        await M.say("Here are " + who + "'s rules. Move over each one to see what it does. They're locked.");
        await M.nuzRulesView(L.rules, { soul: true, title: (who.toUpperCase().slice(0, 12) + "'S RULES") });
        const pick = await M.menu(["JOIN", "SAY NO", "BACK"], { x: 168, y: 66, w: 68 });
        if (pick === 1) { if (await M.yesno("Say no to " + who + "'s invite?", { no: true })) { await Net.api("/mon/link/cancel", { id: L.id }); invites.splice(c, 1); } continue; }
        if (pick !== 0) continue;
        const r = await Net.api("/mon/link/accept", { id: L.id });
        if (!r.ok) { await M.say(r.j.error || "Couldn't join. Try again in a moment."); return null; }
        link = r.j.link; linkAt = Date.now();
        return { v: 2, mode: "soul", rules: Object.assign({}, L.rules), start: Date.now(), areas: {}, grave: [], deaths: 0, marks: {}, over: null, won: null, link: { id: L.id, with: L.partner.id, name: L.partner.name, side: "b" } };
      }
      // a new one: pick a friend, then the rules
      if (!friends.length) { await M.say("You need a friend on BAC first. Add one with 👥 above the game."); continue; }
      const k = await M.menu(friends.map(f => clean(f.name).slice(0, 14) || "A friend").concat(["BACK"]), { x: 120, y: 8, w: 116, rows: 7 });
      if (k < 0 || k >= friends.length) continue;
      const f = friends[k], fn = clean(f.name) || "your friend";
      await M.say("Soul Link with " + fn + ". You both play your own Nuzlocke, linked: the two catches from the same area live and fall together, and you can't both have the same BACemon.");
      await M.say("You also play in step: neither of you can get ahead of the other. If either team is wiped out, both runs are over. It's won together: once both your Trainer Cards are at 100%.");
      await M.say("And your teams match: only pairs can be on a team, so gifts stay in the PC. When one of you puts a pair in the PC or takes one out, the other one's does the same.");
      const nuz = await M.nuzSetup({ mode: "soul", title: "SOUL LINK RULES", quiet: true });
      if (!nuz) continue;
      const r = await Net.api("/mon/link/new", { friend: f.id, rules: nuz.rules });
      if (!r.ok) { await M.say(r.j.error || "Couldn't start it. Try again in a moment."); return null; }
      link = r.j.link; linkAt = Date.now();
      await M.say("Invite sent! " + fn + " can join from NEW GAME → SOUL LINK. You can start now: pick your first BACemon, then wait for them to catch up.");
      nuz.link = { id: link.id, with: f.id, name: f.name, side: "a" };
      return nuz;
    }
  };

  /* ---------- RUN on the START menu: who you're linked with ---------- */
  M.nuzSoulLines = function () {
    const n = nz(); if (!n || !n.link) return [];
    const L = link, theirs = L ? L.theirs.areas : {}, out = [];
    const areas = [...new Set(Object.keys(n.areas).concat(Object.keys(theirs)))];
    const dead = L ? L.dead || [] : [];
    const names = L ? L.theirs.names || {} : {}, short = s => (s.length > 9 ? s.slice(0, 8) + "." : s);
    for (const a of areas) {
      const mine = n.areas[a], t = theirs[a], f = findMon(a), g = !f && n.grave.find(x => x.m && x.m.nuzArea === a);
      const myName = mine && mine.got ? (f ? f.m.nick : g ? g.m.nick : "") || spn(mine.id) : null;
      const ms = mine ? (mine.got ? short(myName) : mine.skip ? "none" : "missed") : "?", ts = t === undefined ? "?" : t === "-" ? "missed" : t === "=" ? "none" : short(names[a] || spn(t));
      out.push([a.length > 13 ? a.slice(0, 12) + ".." : a, ms + " + " + ts, dead.includes(a) ? "#a04050" : mine && mine.got && caught(t) ? undefined : "#a0a0b0"]);
    }
    return out;
  };
  M.nuzSoulTheirs = function (g) {
    const n = g && g.nuz; if (!n || n.mode !== "soul" || !n.link) return null;
    if (g === M.G && fresh()) keep();
    return n.link.theirs || { name: clean(n.link.name) || "your partner", status: "?", got: 0, full: 0, steps: 0, card: null, bl: [], deaths: 0, areas: 0, look: null, champ: 0 };
  };
  M.nuzSoulPartner = () => {
    const L = link; if (!L) return null;
    const g = L.theirs.got | 0, need = card().need;
    return { name: pname(), badges: L.theirs.badges, areas: Object.keys(L.theirs.areas).length, status: L.status, steps: theirCard(L), pct: L.theirs.full ? 100 : Math.min(99, Math.floor(g * 100 / need)) };
  };
  M.nuzSoulPoll = poll;
  // TRY AGAIN in a Soul Link (mon/nuzlocke.js): a new run with the same partner. If they pressed TRY AGAIN first, you join theirs (their rules);
  // if not, they get an invite with your rules. The server sorts out who was first, so you never end up with two invites waiting on each other.
  M.nuzSoulRetry = async function (old) {
    const L0 = old.link; if (!L0) return null;
    if (!Net.token()) { await M.say("Soul Link is played online. Log in first with ☁️ above the game."); return null; }
    const r = await Net.api("/mon/link/new", { friend: L0.with, rules: old.rules, retry: 1 });
    if (!r.ok) { await M.say(r.j.error || "Couldn't reach the BAC server. Try again in a moment."); return null; }
    link = r.j.link; linkAt = Date.now();
    const who = clean(L0.name) || "your partner", base = { v: 2, mode: "soul", start: Date.now(), areas: {}, grave: [], deaths: 0, marks: {}, over: null, won: null };
    const rules = Object.assign({}, link.rules), side = link.me;
    if (side === "b") await M.say(who + " already started a new Soul Link, so you're joining theirs. Their rules: " + (M.NUZ_RULES.filter(x => rules[x[0]]).map(x => x[1].toLowerCase()).join(", ") || "just the three main ones") + ".");
    else await M.say("Invite sent! " + who + " can join with TRY AGAIN on their run, or from NEW GAME → SOUL LINK.");
    return Object.assign(base, { rules, link: { id: link.id, with: L0.with, name: L0.name, side } });
  };
  // GAME OVER → NEW RULES (game.js, on a fresh page): the rules screen, then the same as TRY AGAIN with those rules
  M.nuzSoulRetryRules = async function (next) {
    if (!next || !next.with) return null;
    const r = await M.nuzSetup({ title: "SOUL LINK RULES" }); if (!r) return null;
    return M.nuzSoulRetry({ link: { with: next.with, name: next.name }, rules: r.rules });
  };
  // END LINK: "ok" (ended for you both), "solo" (it couldn't be found: this file carries on as a regular Nuzlocke), or false
  M.nuzSoulQuit = async function () {
    const n = nz(); if (!n || !n.link) return false;
    const r = await Net.api("/mon/link/cancel", { id: n.link.id });
    if (r.ok) return "ok";
    if (r.status === 404) { gone("Your Soul Link run couldn't be found, so this file carries on as a regular Nuzlocke."); return "solo"; }
    return false;
  };
})();
