/* ==========================================================================
   mon/soullink.js  |  BACemon: Soul Link runs
   --------------------------------------------------------------------------
   A Soul Link is a Nuzlocke (mon/nuzlocke.js) played by two friends at the same time, each in their own game,
   linked through the BAC server (POST /mon/link/*, server/src/mon.js). On top of the Nuzlocke rules:
     - the two catches from the same area are a pair (the first picks too): when one falls, so does the other
     - partners can't own the same species (a BACemon your partner has doesn't count, so you keep looking)
     - you play in step: you can't take a new step while your partner is behind you. A step is an area's catch, or a row
       filled on the run's Trainer Card page (a badge, the Champion, a post-game battle). Catching up on steps your partner
       has already taken is always fine, and so is anything that can't fill a new row, so nobody gets stuck.
     - if either team is wiped out, both runs are over. And it's won together: once both of your cards are at 100%.
   The save holds G.nuz.link = { id, with (partner's id), name, side }; BAC Center visits etc. need nothing special.
   Every BACemon caught in an area remembers it (m.nuzArea), so its partner can be found.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M, D = DATA, START_AREA = "Mortimer's House";
  let link = null, linkAt = 0, busyPoll = false, applying = false, lastErr = 0, missing = false;
  const told = {};   // "waiting" messages, once in a while per place

  const nz = () => M.G && M.G.nuz;
  const soul = () => { const n = nz(); return !!(n && n.mode === "soul" && n.link && M.nuzOn()); };
  // names on the game screen: the pixel font has letters, numbers and the usual marks, not emoji
  const clean = s => String(s || "").replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim().slice(0, 16);
  const pname = () => clean((link && link.partner.name) || (nz() && nz().link && nz().link.name)) || "your partner";
  const spn = id => (D.SPECIES[id] ? D.SPECIES[id].name : "?");
  const once = (k, msg) => { const t = Date.now(); if (told[k] && t - told[k] < 20000) return ""; told[k] = t; return msg; };
  const badges = G => new Set((G.badges || []).filter(b => Number.isInteger(b) && b >= 0 && b < 8)).size;
  const fresh = () => (link && Date.now() - linkAt < 60000 ? link : null);

  /* ---------- talking to the server ---------- */
  async function poll() {
    if (busyPoll || !soul() || !Net.token()) return link;
    busyPoll = true;
    try {
      const r = await Net.api("/mon/link/get?id=" + nz().link.id);
      if (r.ok) { link = r.j.link; linkAt = Date.now(); missing = false; keep(); reconcile(); }
      else if (r.status === 404) missing = true;   // another account logged in, or the run is gone: wait (END LINK on RUN goes solo)
      else lastErr = Date.now();
    } finally { busyPoll = false; }
    return link;
  }
  async function act(kind, data) {
    if (!nz() || !nz().link || !Net.token()) return { ok: false, status: 0, j: {} };
    const r = await Net.api("/mon/link/act", Object.assign({ id: nz().link.id, kind }, data || {}));
    if (r.j && r.j.link) { link = r.j.link; linkAt = Date.now(); }
    return r;
  }
  // what we last heard about your partner, kept in the save: their card (the shared % and their Trainer Card page work offline too)
  function keep() {
    const n = nz(), t = link && link.theirs; if (!n || !n.link || !t) return;
    n.link.theirs = { name: pname(), status: link.status, got: t.got | 0, full: t.full ? 1 : 0, steps: t.steps | 0, card: t.card || null, bl: t.bl || [], deaths: t.deaths | 0,
      areas: Object.keys(t.areas || {}).length, look: t.look || null, champ: t.champ ? 1 : 0, at: Date.now() };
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
    if (link.status === "over" && !n.over) {
      const why = link.theirs.over ? link.theirs.over.why : "";
      if (!queue.some(q => q.k === "over")) queue.push({ k: "over", why });
    }
    for (const area of link.dead || []) {
      if (queue.some(q => q.k === "dead" && q.area === area)) continue;
      if (findMon(area)) queue.push({ k: "dead", area });
    }
    // badges, Champion, The Old Call and the run's Trainer Card page (its steps, how much is filled, full yet?): tell the server when they go up
    if (!M.nuzOn()) return;
    const G = M.G, f = G.flags || {}, rep = n.link.rep || (n.link.rep = { b: 0, c: 0, o: 0 }), cd = card();
    const b = badges(G), c = f.champion ? 1 : 0, o = f.ocDone ? 1 : 0, k = cd.steps, g = cd.got, u = cd.full ? 1 : 0, d = n.deaths | 0, mine = link.mine;
    if (b > rep.b || c > rep.c || o > rep.o || k > (rep.k | 0) || g > (rep.g | 0) || u > (rep.u | 0) || d > (rep.d | 0) || !rep.lk
      || b > mine.badges || c > mine.champ || k > (mine.steps | 0) || g > (mine.got | 0) || u > (mine.full | 0) || d > (mine.deaths | 0) || !mine.look) {
      Object.assign(rep, { b, c, o, k, g, u, d }); rep.lk = 1;
      act("prog", { badges: b, champ: c, oc: o, steps: k, got: g, full: u, card: cd.keys, deaths: d, bl: (G.badges || []).slice(0, 8), look: G.look });
    }
    if (free() && M.nuzSoulReady() && M.nuzCheck) M.nuzCheck();   // both cards full: you've both won
  }
  const card = () => M.nuzCard(M.G) || { got: 0, need: 98, steps: 0, stepsNeed: 28, full: false };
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
    for (const m of G.party) if (m.nuzArea === area) return { m, where: "party" };
    for (const box of G.boxes) for (const m of box) if (m.nuzArea === area) return { m, where: "box", box };
    return null;
  }
  // only when you're free: just walking around, no text box, menu or battle
  const free = () => M.G && M.scene === M.overworld && !M.layers.some(L => !L.passthrough && !L.invisible) && !M.busy && !M.inputLocked;
  async function applyQueue() {
    if (applying || !queue.length || !free()) return;
    applying = true; M.busy++;
    try {
      while (queue.length) {
        const q = queue.shift(), n = nz(); if (!n || !M.nuzOn()) { queue.length = 0; break; }
        if (q.k === "dead") {
          const f = findMon(q.area); if (!f) continue;
          const m = f.m, nick = m.nick || spn(m.id), theirs = link && link.theirs.areas[q.area];
          if (f.where === "party") M.G.party.splice(M.G.party.indexOf(m), 1); else f.box.splice(f.box.indexOf(m), 1);
          n.grave.push({ m, at: Date.now(), ms: M.G.ms || 0, where: q.area, by: "Soul Link" });
          n.deaths++;
          M.sfx && M.sfx("faint");
          await M.say(pname() + "'s " + (theirs && theirs !== "-" ? spn(theirs) : "BACemon") + " fell... and so did your " + nick + ". They were linked.");
          if (!M.G.party.length) await refill();
        } else if (q.k === "over") {
          const why = q.why === "quit" ? pname() + " ended your Soul Link run." : pname() + "'s team was wiped out.";
          M.nuzEnd("partner");
          await M.say(why + " Your Soul Link run is over too, at " + n.over.pct + "%.");
          await M.say("Your fallen BACemon are back, and the rules are off. You can keep playing this file as a normal game.");
          n.overSaid = 1;
        }
      }
      M.save(true);
    } finally { M.busy--; applying = false; }
  }
  // the whole party fell through links: the next one in the PC steps up (or the run is over)
  async function refill() {
    const G = M.G;
    for (const box of G.boxes) { const m = box.find(x => x.hp > 0); if (m) { box.splice(box.indexOf(m), 1); G.party.push(m); await M.say((m.nick || spn(m.id)) + " came out of the PC to join your team."); return; } }
    if (M.nuzWipe && M.nuzWipe()) await M.nuzOverSay();
  }
  setInterval(poll, 6000);
  setInterval(applyQueue, 500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });

  /* ---------- the rules on top of the Nuzlocke ones (mon/nuzlocke.js calls these) ---------- */
  // ahead = you've taken a step your partner hasn't: an area's catch, or a row on the run's Trainer Card page
  function ahead(L) {
    const n = nz();
    return Object.keys(n.areas).some(a => L.theirs.areas[a] === undefined) || myCard() > theirCard(L);
  }
  const waitMsg = what => "Your Soul Link is waiting for " + pname() + " to " + what + ". Play on, catch up anywhere they've been, or wait a moment.";
  M.nuzSoul = function (foe, area) {
    if (!soul()) return null;
    if (missing) { poll(); return { wait: once("missing", "Your Soul Link run isn't on the BAC account you're logged in with. Log in with the one you started it on, or end the link from RUN on the START menu."), can: false }; }
    const L = fresh(); if (!L) { poll(); return { wait: once("net", "Your Soul Link can't move on right now: it can't reach the BAC server. Try again in a moment."), can: false }; }
    if (Date.now() - linkAt > 4000) poll();
    if (L.status === "invite" && !L.theirs.starter) return { wait: once("join", "Your Soul Link is waiting for " + pname() + " to join and pick a first BACemon."), can: false };
    if (L.theirs.areas[area] === undefined && ahead(L)) return { wait: once("w:" + area, waitMsg("catch up with you")), can: false };
    if (L.theirs.starter === foe.id || Object.values(L.theirs.areas).includes(foe.id))
      return { can: false, dupe: true, area, why: pname() + " already has a " + spn(foe.id) + ". You can't both have one, so you can't catch this one. Keep looking in " + area + "!", note: pname() + " already has a " + spn(foe.id) + ", so you can't catch this one. Your catch in " + area + " is still open." };
    return null;
  };
  // an area's catch is done: tell the server (if your partner got the same species a moment before you, yours goes free)
  M.nuzSoulArea = async function (area, a, m) {
    if (!soul()) return;
    const r = await act("area", { area, sp: a.got ? a.id : "-" });
    if (!r.ok && r.j && r.j.taken && m) {
      const G = M.G, i = G.party.indexOf(m);
      if (i >= 0) G.party.splice(i, 1); else for (const box of G.boxes) { const k = box.indexOf(m); if (k >= 0) { box.splice(k, 1); break; } }
      a.got = 0; act("area", { area, sp: "-" });
      M.toast(pname() + " caught a " + spn(m.id) + " just before you. You can't both have one, so yours went free.", { life: 360, col: "#6a3a9a" });
    }
  };
  M.nuzSoulDeath = function (m) { if (soul() && m.nuzArea) act("dead", { area: m.nuzArea }); };
  M.nuzSoulOver = function (why) { if (nz() && nz().mode === "soul" && nz().link) act("over", { why }); };
  M.nuzSoulWon = function () { if (nz() && nz().mode === "soul" && nz().link) act("won"); };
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
    if (row === "badge") await M.say(waitMsg("earn their badge number " + badges(M.G)));
    else if (row === "champion") await M.say(waitMsg("earn all 8 badges"));
    else await M.say(waitMsg("catch up. Of the run's " + card().stepsNeed + " badges and big battles, they've done " + theirs + " and you've done " + mine));
    return false;
  };
  const battle0 = M.S.battle;
  M.S.battle = async function (tr) {
    if (soul() && tr && !(await M.nuzGate(rowOf(tr)))) return "wait";
    return battle0.apply(this, arguments);
  };
  // the Old Call's Hosts (the trials and the Host Showdown) say which row they fill (mon/oldcall.js)
  const wild0 = M.S.wild;
  M.S.wild = async function (id, lv, o) {
    if (soul() && o && o.row && !(await M.nuzGate(o.row))) return "wait";
    return wild0.apply(this, arguments);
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
    for (const a of areas) {
      const mine = n.areas[a], t = theirs[a];
      const ms = mine ? (mine.got ? spn(mine.id) : "-") : "?", ts = t === undefined ? "?" : t === "-" ? "-" : spn(t);
      out.push([a.length > 15 ? a.slice(0, 14) + ".." : a, ms + " + " + ts, dead.includes(a) ? "#a04050" : mine && mine.got && t && t !== "-" ? undefined : "#a0a0b0"]);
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
  // END LINK: "ok" (ended for you both), "solo" (it couldn't be found: this file carries on as a regular Nuzlocke), or false
  M.nuzSoulQuit = async function () {
    const n = nz(); if (!n || !n.link) return false;
    const r = await Net.api("/mon/link/cancel", { id: n.link.id });
    if (r.ok) return "ok";
    if (r.status === 404) { gone("Your Soul Link run couldn't be found, so this file carries on as a regular Nuzlocke."); return "solo"; }
    return false;
  };
})();
