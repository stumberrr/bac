/* ==========================================================================
   shared/activity.js  |  🛠 PLAYER ACTIVITY (admins only, opened from the hub)
   Everyone's play sessions: when they played, how long that sitting lasted, and how much of it went to each game.
   Tabs: Overall and one per game. Tap a player to see their recent sessions (and a link to their BACemon saves: mon/adminview.js).
   The server only answers admins (ADMIN_IDS in server/wrangler.toml); everyone else never sees the button.
     BACActivity.open()
   ========================================================================== */
const BACActivity = (() => {
  const API = "https://bac-api.stumberrr.workers.dev";
  const token = () => { try { return localStorage.getItem("bac-token"); } catch (e) { return null; } };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const GAMES = [["all", "Overall", "🌐"], ["ktca", "Keep the Call Alive", "📞"], ["poly", "BACopoly", "🎲"], ["life", "BACLife", "🧬"], ["mon", "BACemon", "🐾"], ["bb", "BetterBAC", "🔌"]];
  const KEYS = ["ktca", "poly", "life", "mon"], ICON = { ktca: "📞", poly: "🎲", life: "🧬", mon: "🐾" }, NAME = { ktca: "Keep the Call Alive", poly: "BACopoly", life: "BACLife", mon: "BACemon" };
  const GI = { ktca: 3, poly: 4, life: 5, mon: 6 };   // where each game's time sits in a session: [start, end, ms, ktca, poly, life, mon, last game]
  const LIVE = 150000;                                 // a ping in the last 2.5 minutes = playing right now
  let el = null, data = null, tab = "all", sort = "last", find = "", busy = false, keepScroll = false, bb = null, bbBusy = false;   // bb: who has the BetterBAC plugin (the 🔌 tab)
  const bbForm = { counts: "", from: "", to: "", note: "" };   // what's typed into the BetterBAC admin tools
  const bbOpen = {};                                           // which of its boxes are open
  const open1 = new Set();                             // players whose session list is showing

  const css = `
.ba-bg{position:fixed;inset:0;background:#0009;z-index:9000;display:flex;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top,0px)) max(12px,env(safe-area-inset-right,0px)) max(12px,env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px))}.ba-bg[hidden]{display:none}
.ba{background:#1f212d;color:#f2f3f7;border-radius:20px;box-shadow:0 20px 60px #000a;width:min(780px,100%);max-height:min(90vh,880px,100%);display:flex;flex-direction:column;overflow:hidden;font-family:Nunito,system-ui,sans-serif;font-weight:600}
.ba-h,.ba-tabs,.ba-ctl,.ba-sum{flex-shrink:0}.ba-h{display:flex;align-items:center;gap:10px;padding:14px 16px 6px}.ba-h h3{margin:0;font-family:"Comic Sans MS","Comic Relief",cursive;font-size:22px;flex:1}
.ba-x{border:0;background:#2a2d3d;color:#f2f3f7;border-radius:999px;width:34px;height:34px;font:inherit;font-size:16px;cursor:pointer}
.ba-tabs{display:flex;gap:6px;padding:6px 14px;overflow-x:auto;scrollbar-width:none}.ba-tabs::-webkit-scrollbar{display:none}
.ba-tabs button{flex:0 0 auto;border:0;border-radius:999px;background:#2a2d3d;color:#c8ccdf;font:inherit;font-weight:800;font-size:13px;padding:7px 12px;cursor:pointer}
.ba-tabs button.on{background:linear-gradient(90deg,#000,#3533CD);color:#D9FFFF}
.ba-ctl{display:flex;gap:8px;align-items:center;padding:4px 14px 8px;flex-wrap:wrap}.ba-ctl input{flex:1 1 150px;min-width:0;background:#14151d;border:1px solid #3a3e52;color:#f2f3f7;border-radius:10px;padding:7px 10px;font:inherit}
.ba-seg{display:flex;gap:6px;flex:0 0 auto}.ba-ctl button{border:0;border-radius:10px;background:#2a2d3d;color:#c8ccdf;font:inherit;font-weight:800;font-size:12px;padding:7px 10px;cursor:pointer}.ba-ctl button.on{background:#3ddc97;color:#06281a}
.ba-sum{padding:0 16px 8px;color:#9aa0ba;font-size:12.5px;line-height:1.45}.ba-sum b{color:#f2f3f7}
.ba-l{overflow-y:auto;padding:0 10px 12px;flex:1 1 auto;min-height:0}
.ba-p{border-radius:12px}.ba-p:nth-child(odd){background:#262938}.ba-p.op{background:#2c3044}
.ba-r{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 8px;cursor:pointer;border-radius:12px}.ba-r:hover{background:#ffffff08}
.ba-r img,.ba-r .ba-av{width:36px;height:36px;border-radius:50%;object-fit:cover;background:#3a3e52;display:flex;align-items:center;justify-content:center;font-size:16px}
.ba-n{min-width:0}.ba-n b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ba-n small{color:#9aa0ba;font-size:11.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ba-t{text-align:right;font-size:12.5px;line-height:1.35;white-space:nowrap}.ba-t .w{color:#f2f3f7;font-weight:800}.ba-t .d{color:#c8ccdf}.ba-t .e,.ba-s .e{color:#9aa0ba;font-size:11.5px;font-weight:600}
.ba-sum .ba-now,.ba-now{color:#3ddc97!important}.ba-ban{opacity:.5}
.ba-mini{display:flex;gap:5px;flex-wrap:wrap;margin-top:3px}.ba-mini span{background:#14151d;border-radius:999px;padding:1px 7px;font-size:11px;color:#c8ccdf;white-space:nowrap}.ba-mini span.hi{box-shadow:inset 0 0 0 1px #3ddc9799;color:#f2f3f7}
.ba-ss{padding:0 10px 10px 54px;display:flex;flex-direction:column;gap:5px}
.ba-open{align-self:flex-start;background:#3533CD;color:#fff;border-radius:10px;padding:6px 12px;font-weight:800;font-size:12.5px;text-decoration:none}
.ba-s{background:#14151d;border-radius:10px;padding:6px 9px;font-size:12px}.ba-s .top{display:flex;gap:8px;justify-content:space-between;color:#c8ccdf}.ba-s .top b{color:#f2f3f7;white-space:nowrap}
.ba-s .ba-mini{margin-top:4px}.ba-s .ba-mini span{background:#262938}.ba-s.live{box-shadow:inset 0 0 0 1px #3ddc9799}
.ba-none{color:#9aa0ba;font-size:12px;padding:2px 2px 4px}
.ba-msg{padding:30px 16px;text-align:center;color:#9aa0ba}
.ba-bbt{display:flex;flex-direction:column;gap:8px;margin:2px 2px 12px}.ba-bbt details{background:#14151d;border-radius:12px;padding:8px 12px}.ba-bbt summary{cursor:pointer;font-weight:800}
.ba-bbt p{margin:6px 0;color:#9aa0ba;font-size:12.5px;line-height:1.45}.ba-bbt textarea,.ba-bbt input{width:100%;background:#1f212d;border:1px solid #3a3e52;color:#f2f3f7;border-radius:10px;padding:7px 10px;font:inherit;font-size:13px}
.ba-bbt textarea{min-height:84px;font-family:ui-monospace,Consolas,monospace}.ba-bbt .row{display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap}.ba-bbt .row input{flex:1 1 160px;width:auto}
.ba-bbt button{border:0;border-radius:10px;background:#3533CD;color:#fff;font:inherit;font-weight:800;font-size:12.5px;padding:7px 12px;cursor:pointer}.ba-bbt button.warn{background:#5a2330;color:#ffd2d9}.ba-bbt button.sm{background:#2a2d3d;color:#c8ccdf;padding:3px 9px;font-size:11.5px}
.ba-bbt .saved{font-size:12px;color:#c8ccdf;display:flex;flex-direction:column;gap:3px;margin-top:6px}.ba-bbt .note{color:#3ddc97;font-size:12.5px}.ba-bbt .lock{color:#ffd84a;font-size:12.5px}`;

  /* ---------- formatting ---------- */
  const dur = ms => { const m = Math.round((ms || 0) / 60000); if (m < 1) return (ms || 0) > 0 ? "<1m" : "0m"; if (m < 60) return m + "m"; const h = Math.floor(m / 60); return h < 100 ? h + "h " + String(m % 60).padStart(2, "0") + "m" : h.toLocaleString("en-US") + "h"; };
  const ago = t => {
    if (!t) return "never";
    const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " h ago";
    const d = Math.round(s / 86400); return d < 60 ? d + (d === 1 ? " day ago" : " days ago") : Math.round(d / 30) + " months ago";
  };
  const clock = t => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); };
  function day(t) {
    const now = Date.now(); if (dayKey(t) === dayKey(now)) return "Today"; if (dayKey(t) === dayKey(now - 864e5)) return "Yesterday";
    return now - t < 6 * 864e5 ? new Date(t).toLocaleDateString([], { weekday: "long" }) : new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
  }
  const span = s => dayKey(s[0]) === dayKey(s[1]) ? day(s[1]) + " · " + clock(s[0]) + " – " + clock(s[1]) : day(s[0]) + " " + clock(s[0]) + " – " + day(s[1]) + " " + clock(s[1]);
  const when = t => (t ? new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");
  const live = s => !!s && Date.now() - s[1] < LIVE;
  const chips = (s, hi) => KEYS.filter(k => s[GI[k]] > 0).sort((a, b) => s[GI[b]] - s[GI[a]]).map(k => `<span class="${k === hi ? "hi" : ""}" title="${esc(NAME[k])}">${ICON[k]} ${dur(s[GI[k]])}</span>`).join("");

  /* ---------- one player's numbers for a tab ---------- */
  function stat(p, k) {
    const ss = p.s || [];
    if (k === "all") {
      let last = 0, tot = 0, any = ss.length > 0;
      for (const g of KEYS) { const o = p.g[g]; if (!o) continue; any = any || !!(o.last || o.ms); last = Math.max(last, o.last || 0); tot += o.ms || 0; }
      if (ss[0]) last = Math.max(last, ss[0][1]);
      return any ? { last, tot, ses: ss[0] || null, sesMs: ss[0] ? ss[0][2] : 0, list: ss } : null;
    }
    const o = p.g[k] || {}, list = ss.filter(s => s[GI[k]] > 0), ses = list[0] || null;
    const last = Math.max(o.last || 0, ses ? ses[1] : 0);
    if (!last && !o.ms && !ses) return null;
    return { last, tot: o.ms || 0, ses, sesMs: ses ? ses[GI[k]] : 0, list };
  }

  function rowHTML(p, st) {
    const k = tab, ses = st.ses, on = live(ses) && (k === "all" || ses[7] === k), opened = open1.has(p.id);
    const av = p.avatar ? `<img src="${esc(p.avatar)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=ba-av>👤</span>'">` : `<span class="ba-av">👤</span>`;
    const n = st.list.length, sub = (p.discord ? "@" + esc(p.discord) : "no Discord linked") + (n ? " · " + (n >= 15 ? "15+" : n) + (n === 1 ? " session" : " sessions") : "");
    const mini = k === "all" && ses ? `<div class="ba-mini">${chips(ses)}</div>` : "";
    const top = on ? `<div class="w ba-now">● playing now ${ICON[ses[7]] || ""}</div>` : `<div class="w" title="${esc(when(st.last))}">${ago(st.last)}</div>`;
    const mid = ses ? `<div class="d">⏱ ${dur(st.sesMs)} ${on ? "so far" : "last session"}${k !== "all" && ses[2] > st.sesMs + 30000 ? ` <span class="e">(of ${dur(ses[2])})</span>` : ""}</div>` : `<div class="d e">no sessions yet</div>`;
    const bot = `<div class="e">Total ${st.tot >= 60000 ? dur(st.tot) : "–"}</div>`;
    let more = "";
    if (opened) {
      const list = st.list.slice(0, 15);
      more = `<div class="ba-ss"><a class="ba-open" href="bacemon.html?view=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">🐾 Open their BACemon saves</a>${list.length ? list.map(s => {
        const g = k === "all" ? "" : ` <span class="e">${ICON[k]} ${dur(s[GI[k]])} of it</span>`;
        return `<div class="ba-s${live(s) ? " live" : ""}"><div class="top"><span>${esc(span(s))}${live(s) ? " · <b class=ba-now>now</b>" : ""}</span><b>${dur(s[2])}${g}</b></div><div class="ba-mini">${chips(s, k === "all" ? "" : k)}</div></div>`;
      }).join("") : `<div class="ba-none">No sessions${k === "all" ? "" : " with " + esc(NAME[k])} since tracking started.</div>`}</div>`;
    }
    return `<div class="ba-p${p.banned ? " ba-ban" : ""}${opened ? " op" : ""}"><div class="ba-r" data-p="${esc(p.id)}">${av}<div class="ba-n"><b>${esc(p.name)}${p.banned ? " (banned)" : ""}</b><small>${sub}</small>${mini}</div><div class="ba-t">${top}${mid}${bot}</div></div>${more}</div>`;
  }

  /* ---------- the 🔌 BetterBAC tab: who has the plugin, and whether they used it in the last 2 days (the server gives no exact times) ---------- */
  function drawBB() {
    if (!bb) return { body: `<div class="ba-msg">${bbBusy ? "Loading…" : "Couldn’t load."}</div>`, sum: "" };
    if (bb.err) return { body: `<div class="ba-msg">${esc(bb.err)}</div>`, sum: "" };
    const f = find.trim().toLowerCase();
    const rows = bb.installs.filter(i => !f || ((i.name || "") + " " + (i.user || "") + " " + i.uid).toLowerCase().includes(f)).sort((a, b) => (b.active - a.active) || String(a.name || "").localeCompare(String(b.name || "")));
    const act = bb.installs.filter(i => i.active).length, nm = uid => { const p = (bb.people || []).find(x => x.uid === uid); return p ? esc(p.gname || p.name || uid) + " <span class=e>(" + esc(uid) + ")</span>" : esc(uid); };
    const saved = (bb.base || []).map(r => `<div>${nm(r.uid)}: <b>${Number(r.typed).toLocaleString("en-US")}</b> <span class="e">saved ${esc(new Date(r.at).toLocaleDateString([], { dateStyle: "medium" }))}</span></div>`).join("");
    const merged = (bb.people || []).filter(p => p.merged).map(p => `<div>${nm(p.uid)} → ${nm(p.merged)} <button class="sm" data-bb="unmerge" data-u="${esc(p.uid)}">Undo</button></div>`).join("");
    const tools = `<div class="ba-bbt">
      <details data-d="msgs" ${(bbOpen.msgs ?? !bb.lock) ? "open" : ""}><summary>📝 Messages from before BetterBAC</summary>${bb.lock ? `<p class="lock">🔒 Locked for good. Everyone new starts from 0, and merging still adds accounts together.</p>` : `
        <p>One line per person: their Discord user ID, then how many messages they've sent in the GC. Get the number from Discord's search (<b>from: @them</b> in the GC shows "X results") right before you save it. Only messages sent after you save get added, so nothing counts twice. Saving someone again replaces their number.</p>
        <textarea data-bbt="counts" placeholder="838770130129256489 12345&#10;123456789012345678 6789">${esc(bbForm.counts)}</textarea>
        <div class="row"><button data-bb="msgsave">Save counts</button><button class="warn" data-bb="msglock">🔒 Lock for good</button></div>`}
        ${saved ? `<div class="saved">${saved}</div>` : ""}</details>
      <details data-d="merge" ${bbOpen.merge ? "open" : ""}><summary>🔗 Merge accounts</summary><p>Someone got a new account? Count the old one as the new one. Their call time, messages and records add together on every leaderboard.</p>
        <div class="row"><input data-bbt="from" placeholder="old account's user ID" value="${esc(bbForm.from)}"><span>→</span><input data-bbt="to" placeholder="new account's user ID" value="${esc(bbForm.to)}"><button data-bb="merge">Merge</button></div>
        ${merged ? `<div class="saved">${merged}</div>` : ""}</details>
      ${bbForm.note ? `<div class="note">${esc(bbForm.note)}</div>` : ""}</div>`;
    const sum = `<b>${bb.installs.length}</b> ${bb.installs.length === 1 ? "person has" : "people have"} BetterBAC · <b class="ba-now">${act}</b> used it in the last 2 days`;
    const body = rows.length ? rows.map(i => {
      const av = i.avatar ? `<img src="${esc(i.avatar)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=ba-av>👤</span>'">` : `<span class="ba-av">👤</span>`;
      const sub = (i.user ? "@" + esc(i.user) : esc(i.uid)) + " · installed " + esc(i.since) + (i.installs > 1 ? " · " + i.installs + " computers" : "") + (i.linked ? " · 🔗 BAC account linked" : "");
      return `<div class="ba-p${i.blocked ? " ba-ban" : ""}"><div class="ba-r" style="cursor:default">${av}<div class="ba-n"><b>${esc(i.name || "Unknown")}${i.blocked ? " (blocked)" : ""}</b><small>${sub}</small></div><div class="ba-t"><div class="w${i.active ? " ba-now" : ""}">${i.active ? "✅ used in the last 2 days" : "⚪ not lately"}</div><div class="e">version ${esc(i.ver || "?")}</div></div></div></div>`;
    }).join("") : `<div class="ba-msg">Nobody has BetterBAC yet${f ? " with that name" : ""}.</div>`;
    return { body: tools + body, sum };
  }
  async function loadBB() {
    bbBusy = true; if (!bb) draw();
    try {
      const post = p => fetch(API + p, { method: "POST", headers: { Authorization: "Bearer " + token(), "Content-Type": "application/json" }, body: "{}" });
      const [r, r2, r3] = await Promise.all([post("/bb/admin/installs"), post("/bb/admin/msgbase/list"), post("/bb/admin/people")]);
      let j = {}, j2 = {}, j3 = {}; try { j = await r.json(); j2 = await r2.json(); j3 = await r3.json(); } catch (e) {}
      bb = r.ok ? { installs: j.installs || [], base: j2.rows || [], lock: !!j2.lock, people: j3.people || [] } : { err: r.status === 403 ? "Only admins can see this." : j.error || "Couldn’t load BetterBAC installs." };
    } catch (e) { bb = { err: "Can’t reach the server right now." }; }
    bbBusy = false; keepScroll = true; draw();
  }

  async function bbAction(what, btn) {   // the BetterBAC admin buttons
    const post = (p, body) => fetch(API + p, { method: "POST", headers: { Authorization: "Bearer " + token(), "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(async r => ({ ok: r.ok, j: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, j: { error: "Can’t reach the server." } }));
    let r = null;
    if (what === "msgsave") {
      const rows = [], bad = [];
      for (const line of bbForm.counts.split(/\n/).map(s => s.trim()).filter(Boolean)) { const m = /^(\d{17,20})\D+([\d,]+)$/.exec(line); if (m) rows.push([m[1], Number(m[2].replace(/,/g, ""))]); else bad.push(line); }
      if (!rows.length) { bbForm.note = "Couldn’t read any lines. Each line needs a user ID, a space, and a number."; draw(); return; }
      r = await post("/bb/admin/msgbase", { rows });
      bbForm.note = r.ok ? `Saved ${rows.length} ${rows.length === 1 ? "count" : "counts"}.` + (bad.length ? ` Skipped ${bad.length} ${bad.length === 1 ? "line" : "lines"} I couldn’t read.` : "") : (r.j.error || "Couldn’t save.");
      if (r.ok) bbForm.counts = bad.join("\n");
    } else if (what === "msglock") {
      if (!confirm("Lock the message counts for good?\n\nAfter this you can’t type in old counts anymore, and everyone new starts from 0. Merging still works.")) return;
      r = await post("/bb/admin/msglock", { sure: true }); bbForm.note = r.ok ? "🔒 Locked." : (r.j.error || "Couldn’t lock.");
    } else if (what === "merge") {
      r = await post("/bb/admin/merge", { from: bbForm.from.trim(), to: bbForm.to.trim() });
      bbForm.note = r.ok ? "Merged." : (r.j.error || "Couldn’t merge."); if (r.ok) { bbForm.from = ""; bbForm.to = ""; }
    } else if (what === "unmerge") {
      r = await post("/bb/admin/merge", { from: btn.dataset.u, to: null }); bbForm.note = r.ok ? "Unmerged." : (r.j.error || "Couldn’t undo that.");
    }
    loadBB();
  }

  function draw() {
    if (!el) return;
    const tabs = GAMES.map(([k, n, i]) => `<button data-t="${k}" class="${k === tab ? "on" : ""}">${i} ${esc(n)}</button>`).join("");
    let body = "", sum = "";
    el.querySelector(".ba-seg").hidden = tab === "bb";
    if (tab === "bb") ({ body, sum } = drawBB());
    else if (!data) body = `<div class="ba-msg">${busy ? "Loading…" : "Couldn’t load."}</div>`;
    else if (data.err) body = `<div class="ba-msg">${esc(data.err)}</div>`;
    else {
      const f = find.trim().toLowerCase(), now = Date.now(), k = tab;
      const rows = data.players.map(p => ({ p, st: stat(p, k) })).filter(r => r.st && (!f || (r.p.name + " " + (r.p.discord || "")).toLowerCase().includes(f)));
      const by = { last: r => r.st.last, session: r => r.st.sesMs, total: r => r.st.tot }[sort];
      rows.sort((a, b) => (by(b) - by(a)) || (b.st.last - a.st.last));
      const playing = rows.filter(r => live(r.st.ses) && (k === "all" || r.st.ses[7] === k)).length;
      const day1 = rows.filter(r => now - r.st.last < 864e5).length, week = rows.filter(r => now - r.st.last < 7 * 864e5).length;
      const wk = rows.flatMap(r => r.st.list.filter(s => now - s[1] < 7 * 864e5).map(s => (k === "all" ? s[2] : s[GI[k]]))).filter(ms => ms >= 60000);
      const avg = wk.length ? wk.reduce((a, b) => a + b, 0) / wk.length : 0;
      const since = data.since ? new Date(data.since).toLocaleDateString([], { dateStyle: "medium" }) : "this update";
      sum = `<b>${rows.length}</b> ${rows.length === 1 ? "player" : "players"} · <b class="ba-now">${playing}</b> playing now · <b>${day1}</b> in the last 24 hours · <b>${week}</b> this week`
        + (wk.length ? ` · average session this week: <b>${dur(avg)}</b>` : "")
        + `<br>A session ends after ${Math.round((data.gap || 9e5) / 60000)} minutes away from every BAC game, and only counts time a game is on screen and being played. Tracked since ${esc(since)} (the Keep the Call Alive and BACemon totals go back further). Tap a player to see their sessions.`;
      body = rows.length ? rows.map(r => rowHTML(r.p, r.st)).join("") : `<div class="ba-msg">Nobody has played ${k === "all" ? "yet" : "this one yet"}${f ? " with that name" : ""}.</div>`;
    }
    el.querySelector(".ba-tabs").innerHTML = tabs;
    el.querySelector(".ba-sum").innerHTML = sum;
    // a fresh list box each time, so shared/scroll.js gives it the BAC scrollbar once it's long enough to scroll (and keep the scroll spot when a row opens)
    const old = el.querySelector(".ba-l"), top = old.scrollTop, box = document.createElement("div"); box.className = "ba-l"; box.innerHTML = body; old.replaceWith(box);
    box.scrollTop = keepScroll ? top : 0; keepScroll = false;
    if (window.BACScroll && BACScroll.attach) requestAnimationFrame(() => { try { BACScroll.attach(box); } catch (e) {} });
    el.querySelectorAll(".ba-ctl [data-s]").forEach(b => b.classList.toggle("on", b.dataset.s === sort));
  }
  async function load() {
    busy = true; if (!data) draw();
    try {
      const r = await fetch(API + "/admin/activity", { headers: { Authorization: "Bearer " + token() } });
      let j = {}; try { j = await r.json(); } catch (e) {}
      data = r.ok ? j : { err: r.status === 403 ? "Only admins can see this." : j.error || "Couldn’t load the activity." };
    } catch (e) { data = { err: "Can’t reach the server right now." }; }
    busy = false; keepScroll = true; draw();
  }
  function open() {
    if (!el) {
      const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
      el = document.createElement("div"); el.className = "ba-bg";
      el.innerHTML = `<div class="ba" role="dialog" aria-label="Player activity"><div class="ba-h"><h3>🛠 Player activity</h3><button class="ba-x" data-r title="Refresh">↻</button><button class="ba-x" data-x aria-label="Close">✕</button></div>`
        + `<div class="ba-tabs"></div><div class="ba-ctl"><input type="search" placeholder="Find a player" aria-label="Find a player"><span class="ba-seg"><button data-s="last">Last played</button><button data-s="session">Session</button><button data-s="total">Total</button></span></div><div class="ba-sum"></div><div class="ba-l"></div></div>`;
      el.addEventListener("click", e => {
        const bbb = e.target.closest("[data-bb]"); if (bbb) { bbAction(bbb.dataset.bb, bbb); return; }
        if (e.target.closest("summary")) return;
        if (e.target === el || e.target.closest("[data-x]")) { el.hidden = true; return; }
        if (e.target.closest("[data-r]")) { if (tab === "bb") loadBB(); else load(); return; }
        const t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; draw(); if (tab === "bb" && !bb && !bbBusy) loadBB(); return; }
        const s = e.target.closest("[data-s]"); if (s) { sort = s.dataset.s; draw(); return; }
        const p = e.target.closest("[data-p]"); if (p) { const id = p.dataset.p; if (open1.has(id)) open1.delete(id); else open1.add(id); keepScroll = true; draw(); }
      });
      el.querySelector("input").addEventListener("input", e => { find = e.target.value; draw(); });
      el.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.bbt; if (k) bbForm[k] = e.target.value; });
      el.addEventListener("toggle", e => { const d = e.target.dataset && e.target.dataset.d; if (d) bbOpen[d] = e.target.open; }, true);
      addEventListener("keydown", e => { if (e.key === "Escape" && el && !el.hidden) el.hidden = true; });
      document.body.appendChild(el);
    }
    el.hidden = false; draw(); load();
  }
  return { open };
})();
window.BACActivity = BACActivity;
