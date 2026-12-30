/* ==========================================================================
   poly/progress.js  |  BACopoly: 🎖️ levels, coins, achievements and the cosmetic shop
   The server keeps everyone's progress (poly_prof) and hands out XP, coins and achievements when a game ends:
   online games from its own copy of the game, solo games from the summary this page sends (checked, and at most 8 a day).
   The rules (XP, achievements, the shop's catalog) live in POLY.PROG (poly/engine.js), so the page and the server agree.
   Cosmetics: dice skins (everyone sees your dice when you roll), a ring around your piece, and a title under your name.
   ========================================================================== */
const PolyProg = (() => {
  const G = POLY.PROG;
  let prof = null, tab = "prog";
  const set = p => { if (p) { prof = p; setTimeout(applyBoard, 0); } return prof; };
  const titleName = id => (id && id !== "none" ? (G.cosOf("title", id) || {}).n || "" : "");
  const coins = n => "🪙 " + Math.max(0, Math.round(n || 0)).toLocaleString("en-US");
  // the little level bar (menu, game-over screen)
  function bar(p, o = {}) {
    if (!p) return "";
    const pct = Math.max(0, Math.min(100, Math.round(p.into / p.need * 100)));
    return `<div class="lvbar${o.big ? " big" : ""}" ${o.tap ? 'data-pg="open" role="button" tabindex="0"' : ""}><b class="lv">Lv ${p.level}</b><div class="lvt"><i style="width:${pct}%"></i><span>${p.into} / ${p.need} XP</span></div><b class="cn">${coins(p.coins)}</b></div>`;
  }
  function menuCard(logged) {
    if (!logged) return `<div class="lvbar ghost" data-m="online" role="button"><b class="lv">Lv ?</b><span class="small">🎖️ Log in to earn XP, coins and achievements, and spend coins on dice, rings and titles.</span></div>`;
    return prof ? bar(prof, { tap: true }) : "";
  }
  /* ---------- the progress window: progress, achievements, shop ---------- */
  function open(which) {
    if (which) tab = which;
    if (!Net.token()) { modal(`<h2>🎖️ Levels and the shop</h2><p>Log in (🌐 Play online) to earn XP and coins from your games, unlock achievements, and dress up your dice, piece and name.</p><div class="row end"><button data-x="1">OK</button></div>`); return; }
    if (!prof) { modal('<h2>🎖️ Progress</h2><p class="muted"><span class="spin"></span> Loading…</p>', { wide: true, kind: "prog" }); Net.api("/poly/home").then(r => { if (r.ok && r.j.prof) { prof = r.j.prof; if (modalOpen("prog")) open(); } }); return; }
    const T = [["prog", "🎖️ Progress"], ["ach", `🏅 Achievements <small>${prof.ach.length}/${G.ACH.length}</small>`], ["shop", "🛍️ Shop"]];
    let h = `<h2>🎖️ Your BACopoly progress</h2>${bar(prof, { big: true })}<nav class="tabs" style="margin-top:10px">${T.map(([k, n]) => `<button data-pg="tab" data-v="${k}" class="${tab === k ? "on" : ""}">${n}</button>`).join("")}</nav>`;
    if (tab === "prog") {
      const t = prof.tot || {}, st = (n, v) => `<div class="stat"><b>${v}</b><span>${n}</span></div>`;
      h += `<div class="stats" style="justify-content:flex-start;margin:10px 0">${st("games", t.games || 0)}${st("wins", t.wins || 0)}${st("online games", t.online || 0)}${st("rounds played", t.rounds || 0)}${st("Timrek defeats", t.tim || 0)}</div>
        <p class="small muted">Every game you finish earns XP: more for longer games, a win, a 2nd place and other people at the table. Solo games against bots give 60% (up to 8 a day: ${prof.soloLeft} left today), and games you skip to the end of give almost nothing. Each level gives 🪙 50, and so does every 4 XP. Spend coins in the 🛍️ Shop. Some looks unlock at a level or with an achievement instead.</p>
        ${titleName(prof.eq.title) ? `<p>Your title: <b class="ttl">${esc(titleName(prof.eq.title))}</b></p>` : ""}`;
    } else if (tab === "ach") {
      h += `<div class="achg">${G.ACH.map(a => { const got = prof.ach.includes(a.id); return `<div class="ach${got ? " got" : ""}"><b>${got ? "🏅" : "🔒"} ${esc(a.n)}</b><small>${esc(a.d)}</small>${a.c ? `<span class="small">${coins(a.c)}</span>` : ""}</div>`; }).join("")}</div>
        <p class="small muted">The 🏆 Leaderboards have an Achievements tab.</p>`;
    } else {
      h += `<p class="small muted" style="margin:8px 0">You have <b>${coins(prof.coins)}</b>. Other players see your dice when you roll, your ring on the board and your title next to your name in online games.</p>`;
      h += Object.keys(G.COS).map(slot => `<div class="ghead">${SLOTN[slot]}</div><div class="shopg">${G.COS[slot].map(c => itemHTML(slot, c)).join("")}</div>`).join("");
    }
    modal(h, { wide: true, kind: "prog" });
  }
  const unlocked = (slot, c) => G.cosUnlocked({ xp: prof.xp, ach: prof.ach, owned: prof.owned, x: Object.assign({}, prof.x || {}, window.BACStamps ? BACStamps.cross() : {}) }, slot, c.id);
  // what earns a cosmetic that comes from a stamp in another BAC game (see shared/stampdata.js)
  const crossHow = x => { const D = window.BAC_STAMPS, cr = D && D.CROSS[x], s = cr && D.BY_ID[cr.stamp]; return s ? "📮 " + s.d.replace(/\.$/, "") : "📮 A stamp from another BAC game"; };
  const SLOTN = { dice: "🎲 Dice", ring: "⭕ Ring around your piece", title: "🏷️ Title", trail: "✨ Trail behind your piece", fx: "🎉 Win effect (buying, sets, winning)", board: "🖼️ Board theme (only you see it)" };
  const TRAILP = { none: "—", sparkle: "✨⭐✨", fire: "🔥🔥🔥", snow: "❄️❄️❄️", notes: "🎵🎶🎵", coins: "🪙🪙🪙", stars: "⭐🌟⭐", slime: "🟢🟢🟢", bagel: "🥯🥯🥯", pixel: "🟪🟦🟩", flutter: "🦋🦋🦋", cards: "🃏🃏🃏" };
  const FXP = { confetti: "🎊", bagels: "🥯🥯", sharks: "🦈🎉", glitch: "📵⚡", gold: "🪙✨", hearts: "💜🐙", fireworks: "🎆🎇", cardburst: "🃏🎴", pixels: "🟨🟥", stamps: "📮✉️" };
  function preview(slot, id) {
    if (slot === "dice") return `<span class="dprev sk-${id}"><i></i><i></i><i></i><i></i><i></i></span>`;
    if (slot === "ring") return `<span class="rprev r-${id}">${av(0, "md")}</span>`;
    if (slot === "trail") return `<span class="tprev">${TRAILP[id] || "✨"}</span>`;
    if (slot === "fx") return `<span class="tprev">${FXP[id] || "🎊"}</span>`;
    if (slot === "board") return `<span class="bprev bt-${id}"><i></i><i></i><i></i><i></i></span>`;
    return `<span class="ttl">${id === "none" ? "—" : esc(titleName(id))}</span>`;
  }
  // how a cosmetic is earned: shown on every one, the ones you have too
  function howTo(c, has) {
    if (c.x) return crossHow(c.x);
    if (c.lvl) return "🎖️ Reach level " + c.lvl;
    if (c.ach) { const a = G.ACH.find(x => x.id === c.ach); return "🏅 " + (a ? a.n + ": " + a.d.replace(/\.$/, "") : "An achievement"); }
    if (c.price) return (has ? "Bought for " : "🛍️ Buy it for ") + coins(c.price);
    return "Everyone has this one";
  }
  function itemHTML(slot, c) {
    const on = prof.eq[slot] === c.id, has = unlocked(slot, c);
    const btn = on ? '<span class="small ok-t">✔ Wearing</span>' : has ? `<button class="sm" data-pg="equip" data-slot="${slot}" data-id="${c.id}">Wear</button>`
      : c.price ? `<button class="sm ${prof.coins >= c.price ? "ok" : ""}" data-pg="buy" data-slot="${slot}" data-id="${c.id}" ${prof.coins >= c.price ? "" : "disabled"}>${coins(c.price)}</button>`
      : '<span class="small muted">🔒 Locked</span>';
    return `<div class="shopi${on ? " on" : ""}${has ? "" : " locked"}">${preview(slot, c.id)}<b>${esc(c.n)}</b><small class="how">${has ? "✔ " : ""}${esc(howTo(c, has))}</small>${btn}</div>`;
  }
  async function shop(op, slot, id, b) {
    if (b) b.disabled = true;
    const r = await Net.api("/poly/shop", { op, slot, id });
    if (!r.ok) { toast(esc(r.j.error || "That didn’t work.")); if (b) b.disabled = false; return; }
    prof = r.j.prof; Sfx.play(op === "buy" ? "cash" : "click"); if (op === "buy") toast("🛍️ Yours! You’re wearing it now.");
    applyBoard(); if (window.Game && Game.cosChanged) Game.cosChanged(prof.eq);
    if (modalOpen("locker")) openLocker(); else open();
  }
  /* ---------- 🎨 the locker: change (or buy) what you wear without leaving your game ---------- */
  let lslot = "dice";
  function openLocker(s) {
    if (s) lslot = s;
    if (!Net.token()) { modal(`<h2>🎨 Locker</h2><p>Log in (🌐 Play online) to earn coins and unlock dice, rings, trails, win effects, titles and board themes. Some of them come from stamps in the other BAC games.</p><div class="row end"><button data-x="1">OK</button></div>`, { kind: "locker" }); return; }
    if (!prof) { modal('<h2>🎨 Locker</h2><p class="muted"><span class="spin"></span> Loading…</p>', { kind: "locker" }); Net.api("/poly/home").then(r => { if (r.ok && r.j.prof) { prof = r.j.prof; if (modalOpen("locker")) openLocker(); } }); return; }
    const slots = Object.keys(G.COS), list = G.COS[lslot] || [];
    const have = list.filter(c => unlocked(lslot, c)), rest = list.filter(c => !unlocked(lslot, c));
    modal(`<h2>🎨 Locker <span class="small muted" style="font-weight:700">${coins(prof.coins)}</span></h2>
      <nav class="tabs lock">${slots.map(k => `<button data-pg="lslot" data-v="${k}" class="${k === lslot ? "on" : ""}">${{ dice: "🎲 Dice", ring: "⭕ Ring", title: "🏷️ Title", trail: "✨ Trail", fx: "🎉 Win effect", board: "🖼️ Board" }[k] || k}</button>`).join("")}</nav>
      <p class="small muted" style="margin:8px 0">${lslot === "board" ? "Changes how the board looks on your screen only." : "Everyone in your online games sees it, straight away."}</p>
      <div class="shopg">${have.concat(rest).map(c => itemHTML(lslot, c)).join("")}</div>
      <div class="row end" style="margin-top:10px"><button data-pg="open">🎖️ Progress & shop</button><button class="pri" data-x="1">Done</button></div>`, { wide: true, kind: "locker" });
  }
  // the board theme you picked (only on your screen)
  function applyBoard() { const id = prof && prof.eq && prof.eq.board; document.body.dataset.board = id && id !== "night" ? id : ""; }
  /* ---------- after a game: what you earned ---------- */
  function rewardHTML(rw, p) {
    if (!rw) return "";
    const lvUp = rw.lv1 > rw.lv0;
    return `<div class="rwd"><div class="rwt"><b>+${rw.xp} XP</b><b>+${rw.coins} 🪙</b></div>${p ? bar(p) : ""}${lvUp ? `<div class="lvup">⬆️ Level ${rw.lv1}!</div>` : ""}
      ${rw.ach.length ? `<div class="rwa">${rw.ach.map(id => { const a = G.ACH.find(x => x.id === id); return a ? `<span>🏅 <b>${esc(a.n)}</b>${a.c ? " +" + a.c + " 🪙" : ""}</span>` : ""; }).join("")}</div>` : ""}
      ${rw.unlocks && rw.unlocks.length ? `<div class="small">🎁 Unlocked: ${rw.unlocks.map(u => esc(u.n)).join(", ")} (wear ${rw.unlocks.length > 1 ? "them" : "it"} from 🎖️ in the menu)</div>` : ""}</div>`;
  }
  function showReward(el, rw, p) {
    if (window.BACStamps) setTimeout(() => BACStamps.check(true), 1500);   // a finished game can earn stamps (📮 Stamp Book)
    if (!el || !rw) return; set(p);
    el.innerHTML = rewardHTML(rw, p);
    Sfx.play("cash"); if (rw.lv1 > rw.lv0) { Sfx.play("win"); FX.confetti(["#ffd84a", "#60ffec", "#8ab4ff", "#fff"], 70); }
  }
  // solo: tell the server a game started (so it can earn XP once when it ends)
  async function soloStart(set0, bots) { if (!Net.token()) return 0; const r = await Net.api("/poly/solo/start", { rounds: set0.rounds !== undefined ? set0.rounds : ({ quick: 20, std: 40, long: 80, classic: 0 }[set0.len] ?? 40), bots }); return r.ok ? r.j.sid : 0; }
  async function soloEnd(sid, sum, el) {
    if (!sid || !Net.token()) { if (el) el.innerHTML = '<p class="small muted">🎖️ Log in before your next game to earn XP, coins and achievements from it.</p>'; return; }
    if (el) el.innerHTML = '<p class="small muted"><span class="spin"></span> Adding up your XP…</p>';
    const r = await Net.api("/poly/solo/end", { sid, sum });
    if (!r.ok) { if (el) el.innerHTML = `<p class="small muted">${esc(r.j.error || "Couldn’t count this game.")}</p>`; return; }
    if (r.j.capped) { set(r.j.prof); if (el) el.innerHTML = '<p class="small muted">🎖️ That’s 8 solo games today, the most that earn XP in a day. Online games still count!</p>'; return; }
    showReward(el, r.j.reward, r.j.prof);
  }
  // online: the server already counted it when the game ended; ask for the result
  async function onlineEnd(gameId, el) {
    if (!el) return;
    el.innerHTML = '<p class="small muted"><span class="spin"></span> Adding up your XP…</p>';
    for (let k = 0; k < 5; k++) {
      const r = await Net.api("/poly/reward?id=" + gameId);
      if (r.ok && r.j.reward) { showReward(el, r.j.reward, r.j.prof); return; }
      await new Promise(res => setTimeout(res, 1500));
    }
    el.innerHTML = '<p class="small muted">No XP for this one (it ended too early, or you left before the end).</p>';
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-pg]"); if (!b) return;
    const k = b.dataset.pg;
    if (k === "open") { Sfx.play("click"); open(); return; }
    if (k === "tab") { tab = b.dataset.v; Sfx.play("click"); open(); return; }
    if (k === "buy" || k === "equip") { shop(k, b.dataset.slot, b.dataset.id, b); return; }
    if (k === "locker") { Sfx.play("click"); openLocker(); return; }
    if (k === "lslot") { lslot = b.dataset.v; Sfx.play("click"); openLocker(); return; }
  });
  return { set, get prof() { return prof; }, eq: () => (prof ? prof.eq : {}), titleName, bar, menuCard, open, soloStart, soloEnd, onlineEnd, locker: openLocker, applyBoard, preview };
})();
