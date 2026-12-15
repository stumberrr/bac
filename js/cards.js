/* ==========================================================================
   cards.js  |  BAC CARDS
   Every caller has a card in 4 tiers (Common, Rare, Epic, Legendary), and any card can drop as a shiny FOIL. Packs are opened on the server (server/src/index.js, "BAC CARDS"),
   which keeps the odds, the token wallet and the collection. Cards are separate from commitment: everyone earns the same free pack a day, so new players and veterans
   collect at the same speed. Completing sets gives a SMALL income bonus (at most about +6.6%), worked out here from the collection (CARD_GL, read by fx("gl")).
   A card is "<caller index>-<tier>" (for example "12-2"). Prices and odds below are only TEXT: the server decides.
   ========================================================================== */
(() => {
const API = (typeof ACCOUNT_API === "string" ? ACCOUNT_API : "").replace(/\/+$/, "");
if (!API) return;
const pmap = f => PROG.map(i => f(CALLERS[i], i));   // the callers in progression order (Foxc08 sits after EthanChannel)
const NC = CALLERS.length, TIERS = [
  { n: "Common", pts: 1, odds: "62%", rec: 2 }, { n: "Rare", pts: 3, odds: "26%", rec: 8 }, { n: "Epic", pts: 8, odds: "9%", rec: 25 }, { n: "Legendary", pts: 20, odds: "3%", rec: 80 }];
const PACK_COST = 100;
const tok = () => { try { return localStorage.getItem("bac-token"); } catch (e) { return null; } };
const web = async (path, body) => {
  const t = tok(), h = { "Content-Type": "application/json" }; if (t) h.Authorization = "Bearer " + t;
  const r = await fetch(API + path, body === undefined ? { headers: h } : { method: "POST", headers: h, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Error " + r.status); return j;
};
let fDup = false, TR = null, tr = { friend: "", f: false, t: 0, mode: "same", giveL: [], wantL: [] }, friendsL = null, FC = {}, vfr = null, vt = 0, vf = false, vsp = false;
let D = null, tab = "packs", fTier = -1, fFoil = false, sel = null, reveal = null, flipped = new Set(), msg = "", busy = false, sentAch = -1, boardRows = null;
const key = (c, f) => c + "|" + (f ? 1 : 0);
const own = () => { const m = new Map(); if (D) for (const r of D.cards) m.set(key(r.c, r.f), r.n); return m; };
const has = (m, i, t) => (m.get(key(i + "-" + t, 0)) || 0) + (m.get(key(i + "-" + t, 1)) || 0) > 0;
const stats = () => {   // what the collection adds up to
  const m = own(); let k = 0, f = 0, l = 0, fc = 0, fr = 0; const per = [0, 0, 0, 0];
  for (let i = 0; i < NC; i++) { let all = 0; for (let t = 0; t < 4; t++) { if (has(m, i, t)) { k++; all++; per[t]++; if (t === 3) l++; } if (m.get(key(i + "-" + t, 1))) f++; } if (all === 4) fc++; }
  for (let t = 0; t < 4; t++) if (per[t] === NC) fr++;
  const gl = k * .0001 + fc * .001 + fr * .005 + (k === NC * 4 ? .01 : 0);
  return { k, f, l, fc, fr, per, gl, p: D ? D.packs : 0, tr: D ? D.trades || 0 : 0 };
};
function apply() {   // remember the totals in the save (for achievements and the income bonus, also offline) and update the bonus
  if (D) { const s = stats(); S.cds = { k: s.k, f: s.f, l: s.l, fc: s.fc, fr: s.fr, p: s.p, tr: s.tr }; CARD_GL = s.gl; try { checkAch(); } catch (e) {} }
  else if (S.cds) { const c = S.cds; CARD_GL = c.k * .0001 + c.fc * .001 + c.fr * .005 + (c.k >= NC * 4 ? .01 : 0); }
  btn.querySelector(".lb").textContent = " Cards" + (D && D.dailyReady ? " 🎁" : "") + (D && D.tradesIn ? " 🔁" : "");
}
const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const card = (i, t, o = {}) => `<div class="bc t${t}${o.f ? " foil" : ""}${o.lock ? " lock" : ""}${o.big ? " big" : ""}" ${o.attr ? o.attr : o.lock && !o.pick ? "" : `data-card="${i}-${t}" data-f="${o.f ? 1 : 0}"`} style="--cc:${CALLERS[i].color}"><div class="bc-in">
  <div class="bc-top"><b>${esc2(CALLERS[i].name)}</b><i>#${String(i + 1).padStart(2, "0")}</i></div>
  <div class="bc-art"><span>${CALLERS[i].tag}</span><img src="img/callers/${CALLERS[i].img}.png" alt="" loading="lazy" onerror="this.remove()"></div>
  <div class="bc-bot"><span>${TIERS[t].n}${o.f ? " ✦" : ""}</span>${o.n > 1 ? `<em>×${o.n}</em>` : ""}${o.isNew ? `<em class="new">NEW</em>` : ""}</div></div></div>`;
const back = n => `<div class="bc back" data-flip="${n}"><div class="bc-in"><div class="bc-bk">BAC</div></div></div>`;
const hm = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + "h " + m + "m" : Math.max(1, m) + "m"; };

const btn = document.createElement("button"); btn.id = "cards-open"; btn.innerHTML = '<span class="ic">🃏</span><span class="lb"> Cards</span>';
const ml = $("morelist"), mb = $("mayor-open"); ml.insertBefore(btn, mb ? mb.nextSibling : ml.firstChild);
const box = document.createElement("div"); box.className = "modal"; box.id = "cardm"; box.style.zIndex = 171;
box.innerHTML = '<div class="box cardb"><h2>🃏 BAC Cards</h2><div id="cardhd"></div><div class="cardtabs" id="cardtabs"></div><div id="cardbody"></div><div class="mrow"><button id="cardx">Close</button></div></div>';
document.body.appendChild(box);
$("cardx").onclick = () => box.classList.remove("show");
box.addEventListener("click", e => { if (e.target === box) box.classList.remove("show"); });

function head() {
  const s = D ? stats() : null;
  $("cardhd").innerHTML = D ? `<div class="cardwal"><span>🎟️ <b>${D.tokens}</b> tokens</span><span>📖 <b>${s.k}</b>/${NC * 4} cards · ✦ <b>${s.f}</b> foil</span><span>📈 +${(s.gl * 100).toFixed(1)}% income</span></div>` : "";
  $("cardtabs").innerHTML = [["packs", "🎁 Packs"], ["col", "📖 Collection"], ["trade", "🔁 Trade" + (D && D.tradesIn ? " (" + D.tradesIn + ")" : "")], ["sets", "🏅 Sets"], ["board", "🏆 Board"]].map(([k, l]) => `<button data-t="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("");
}
function packsHTML() {
  const w = D.pity;
  let h = `<div class="cardbuy"><button class="big" data-do="daily" ${D.dailyReady ? "" : "disabled"}>${D.dailyReady ? "🎁 Open your free daily pack" : "🎁 Free pack opened. Next in " + hm(D.next)}</button>
  <div class="mrow"><button data-do="buy" data-n="1" ${D.tokens >= PACK_COST ? "" : "disabled"}>Buy a pack · ${PACK_COST} 🎟️</button><button data-do="buy" data-n="5" ${D.tokens >= PACK_COST * 5 ? "" : "disabled"}>Buy 5 · ${PACK_COST * 5} 🎟️</button></div></div>`;
  h += `<p class="small">A pack has 5 cards, always at least one Rare or better. Per card: ${TIERS.map(t => t.n + " " + t.odds).join(" · ")}. 1 card in 12 is a shiny ✦ foil. A Legendary is guaranteed within 30 packs <b>(${w}/30)</b>.</p>
  <p class="small"><b>Getting tokens</b> (the same for everybody, commitment can’t buy them): a free pack every day · 5 🎟️ for each achievement (up to 100 of them) · 5 🎟️ for each finished friend game (up to 20 a day) · recycling spare cards.</p>`;
  return h;
}
function revealHTML() {
  const n = reveal.length, done = flipped.size === n;
  return `<div class="bcgrid pack">${reveal.map((c, k) => { const [i, t] = c.c.split("-").map(Number); return flipped.has(k) ? card(i, t, { f: c.f, isNew: c.new, pick: 1 }) : back(k); }).join("")}</div>
  <div class="mrow">${done ? `<button class="big" data-do="done">Done</button>` : `<button data-do="flipall">Reveal all</button>`}</div><p class="small">Tap a card to flip it.</p>`;
}
function colHTML() {
  const m = own();
  const spareN = D.cards.reduce((a, r) => a + Math.max(0, r.n - 1), 0);
  const chips = ["All", ...TIERS.map(t => t.n)].map((n, k) => `<button data-ft="${k - 1}" class="${fTier === k - 1 ? "on" : ""}">${n}</button>`).join("") + (fDup ? "" : `<button data-foil="1" class="${fFoil ? "on" : ""}">✦ Foil</button>`) + `<button data-dup="1" class="${fDup ? "on" : ""}">♻️ Spares (${spareN})</button>`;
  let h = `<div class="cardchips">${chips}</div>`;
  if (fDup) {   // every card you own more than once, with how many spares you have
    const rows = D.cards.filter(r => r.n > 1 && (fTier < 0 || Number(r.c.split("-")[1]) === fTier)).sort((a, b) => Number(b.c.split("-")[1]) - Number(a.c.split("-")[1]) || b.f - a.f || Number(a.c.split("-")[0]) - Number(b.c.split("-")[0]));
    const val = rows.reduce((a, r) => a + (r.n - 1) * TIERS[Number(r.c.split("-")[1])].rec * (r.f ? 3 : 1), 0);
    return h + `<p class="small">${rows.length ? `${rows.reduce((a, r) => a + r.n - 1, 0)} spare cards${fTier >= 0 ? " (" + TIERS[fTier].n + ")" : ""}, worth ${val} 🎟️ if you recycled them all. Tap a card to recycle a spare, or use Trade to swap spares with friends.` : "No spares here. Duplicates show up once you pull the same card twice."}</p><div class="bcgrid">${rows.map(r => { const [i, t] = r.c.split("-").map(Number); return card(i, t, { f: r.f, n: r.n }); }).join("")}</div>`;
  }
  const slot = (i, t) => { const n = m.get(key(i + "-" + t, fFoil ? 1 : 0)) || 0; return n ? card(i, t, { f: fFoil, n }) : card(i, t, { lock: 1 }); };
  if (fTier >= 0) h += `<div class="bcgrid">${pmap((c, i) => slot(i, fTier)).join("")}</div>`;
  else h += pmap((c, i) => `<div class="bcrow"><div class="bcname">${esc2(c.name)}</div><div class="bcgrid four">${[0, 1, 2, 3].map(t => slot(i, t)).join("")}</div></div>`).join("");
  return h;
}
function setsHTML() {
  const s = stats(), m = own(), bar = (a, b) => `<div class="mbar"><i style="width:${Math.round(a / b * 100)}%"></i></div>`;
  let h = `<p class="small">Sets give small permanent income bonuses: +0.01% per card, +0.1% per complete caller, +0.5% per complete rarity and +1% for the whole collection. Foils count as the same card.</p>
  <div class="bcset"><b>Whole collection</b> <span>${s.k} / ${NC * 4}</span>${bar(s.k, NC * 4)}</div>
  <h3 class="ah">Rarities <small>${s.fr}/4 complete</small></h3>${TIERS.map((t, k) => `<div class="bcset"><b>${t.n}</b> <span>${s.per[k]} / ${NC}</span>${bar(s.per[k], NC)}</div>`).join("")}
  <h3 class="ah">Callers <small>${s.fc}/${NC} complete</small></h3>`;
  h += pmap((c, i) => { const n = [0, 1, 2, 3].filter(t => has(m, i, t)).length; return `<div class="bcset sm ${n === 4 ? "done" : ""}"><b>${esc2(c.name)}</b> <span>${[0, 1, 2, 3].map(t => has(m, i, t) ? "●" : "○").join(" ")}</span></div>`; }).join("");
  return h;
}
const cnt0 = (l, c) => l.filter(x => x === c).length;
const minis = (l, f) => (Array.isArray(l) ? l : [l]).map(c => mini(c, f)).join("");
const mini = (c, f, extra) => { const [i, t] = c.split("-").map(Number); return card(i, t, Object.assign({ f, pick: 1 }, extra || {})); };
const fown = id => { const m = new Map(); if (FC[id]) for (const r of FC[id].cards) m.set(key(r.c, r.f), r.n); return m; };
function viewHTML() {   // a friend's collection, with their spares marked
  const F = FC[vfr], fo = vf ? 1 : 0; if (!F) return '<p class="small">Loading…</p>';
  const m = fown(vfr), nm = esc2(F.name), spN = F.cards.reduce((a, r) => a + Math.max(0, r.n - 1), 0), got = F.cards.filter(r => !r.f).length, gf = F.cards.filter(r => r.f).length;
  let h = `<button data-do="vback">← Back to Trade</button><h3 class="ah">${nm}’s cards</h3><p class="small">${got} / ${NC * 4} cards · ${gf} foil · <b>${spN}</b> spare${spN === 1 ? "" : "s"} they could trade</p>`;
  h += `<div class="cardchips">${TIERS.map((t, k) => `<button data-vt="${k}" class="${vt === k ? "on" : ""}">${t.n}</button>`).join("")}<button data-vfoil="1" class="${vf ? "on" : ""}">✦ Foil</button><button data-vsp="1" class="${vsp ? "on" : ""}">♻️ Spares only</button></div>`;
  const list = pmap((c, i) => [i, m.get(key(i + "-" + vt, fo)) || 0]).filter(([, n]) => !vsp || n > 1);
  return h + (list.length ? `<div class="bcgrid">${list.map(([i, n]) => card(i, vt, { f: vf, n, pick: 1, lock: n === 0, attr: `data-vc="1"` })).join("")}</div>` : `<p class="small">${nm} has no spare ${TIERS[vt].n}${vf ? " foil" : ""} cards.</p>`) + `<p class="small">The number on a card is how many they own. More than 1 means they have spares.</p>`;
}
async function loadFriend(id) {
  if (!id) return; try { FC[id] = await web("/cards/of?friend=" + encodeURIComponent(id)); } catch (e) { msg = e.message; }
  draw();
}
function tradeHTML() {
  if (!TR || !friendsL) return '<p class="small">Loading…</p>';
  if (vfr) return viewHTML();
  const m = own(); let h = `<p class="small">Swap <b>spare</b> cards with a friend: 1 for 1 of the <b>same rarity</b>, or <b>3 spares for 1 card of the next rarity up</b> (or the other way round). Foils only trade for foils. You always keep one of every card. You have <b>${TR.left}</b> of ${TR.max} trades left today.</p>`;
  const nm = x => esc2(x.other.name), pend = TR.list.filter(x => x.status === "pending");
  const inc = pend.filter(x => !x.mine), out = pend.filter(x => x.mine);
  if (inc.length) h += `<h3 class="ah">Offers for you</h3>` + inc.map(x => `<div class="bctr"><div class="bcs"><small>${nm(x)} gives</small>${minis(x.get, x.f)}</div><div class="arr">⇄</div><div class="bcs"><small>you give</small>${minis(x.give, x.f)}</div><div class="bctra"><button class="ok" data-do="tacc" data-id="${x.id}" ${x.ok ? "" : "disabled"}>Accept</button><button data-do="tdec" data-id="${x.id}">Decline</button>${x.ok ? "" : '<small>You don’t have the spare copies they want.</small>'}</div></div>`).join("");
  if (out.length) h += `<h3 class="ah">Your offers</h3>` + out.map(x => `<div class="bctr"><div class="bcs"><small>you give</small>${minis(x.give, x.f)}</div><div class="arr">⇄</div><div class="bcs"><small>${nm(x)} gives</small>${minis(x.get, x.f)}</div><div class="bctra"><button data-do="tcan" data-id="${x.id}">Cancel</button></div></div>`).join("");
  const done = TR.list.filter(x => x.status !== "pending").slice(0, 5).map(x => `<div class="small">${x.status === "done" ? "✅ Traded with" : x.status === "declined" ? (x.mine ? "❌ Declined by" : "❌ You declined") : "• " + x.status + ":"} ${nm(x)}</div>`).join("");
  h += `<h3 class="ah">New offer</h3>`;
  if (!friendsL.length) return h + '<p class="small">Add some friends first (the 👥 button), then you can trade with them.</p>' + done;
  h += `<select id="trfriend"><option value="">Pick a friend…</option>${friendsL.map(f => `<option value="${f.id}" ${tr.friend === f.id ? "selected" : ""}>${esc2(f.name)}</option>`).join("")}</select>
  ${tr.friend ? `<button data-do="tview">👀 See their cards and spares</button>` : ""}
  <div class="cardchips">${TIERS.map((t, k) => `<button data-trt="${k}" class="${tr.t === k ? "on" : ""}">${t.n}</button>`).join("")}<button data-trfoil="1" class="${tr.f ? "on" : ""}">✦ Foil</button></div>`;
  const gt = tr.t, wt = tr.mode === "up" ? gt + 1 : tr.mode === "down" ? gt - 1 : gt, gmax = tr.mode === "up" ? 3 : 1, wmax = tr.mode === "down" ? 3 : 1, fo = tr.f ? 1 : 0;
  const modes = [["same", "1 ⇄ 1 same rarity", true], ["up", "3 ⇄ 1 trade up", gt < 3], ["down", "1 ⇄ 3 trade down", gt > 0]];
  h += `<div class="cardchips">${modes.map(([k, l, ok]) => `<button data-trm="${k}" ${ok ? "" : "disabled"} class="${tr.mode === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const cnt = (l, c) => l.filter(x => x === c).length, spares = []; for (const i of PROG) { const n = (m.get(key(i + "-" + gt, fo)) || 0) - 1; if (n > 0) spares.push([i, n]); }
  h += `<p class="small"><b>1.</b> Your spare ${TIERS[gt].n}${tr.f ? " foil" : ""} cards. You give ${gmax}: <b>${tr.giveL.length}/${gmax}</b> ${tr.giveL.length ? '<button data-trclr="g">clear</button>' : ""}</p>` + (spares.length ? `<div class="bcgrid">${spares.map(([i, n]) => card(i, gt, { f: tr.f, n: n + 1, pick: 1, attr: `data-tg="${i}"` }).replace('class="bc ', `class="bc ${cnt(tr.giveL, i + "-" + gt) ? "sel " : ""}`)).join("")}</div>` : '<p class="small">You have no spares in this rarity yet.</p>');
  if (tr.giveL.length === gmax) {
    const fm = fown(tr.friend), fname = tr.friend && FC[tr.friend] ? esc2(FC[tr.friend].name) : "your friend";
    h += `<p class="small"><b>2.</b> The ${wmax === 1 ? "card" : "3 cards"} you want (${TIERS[wt].n}${tr.f ? " foil" : ""}). Only cards ${fname} has a spare of are shown: <b>${tr.wantL.length}/${wmax}</b> ${tr.wantL.length ? '<button data-trclr="w">clear</button>' : ""}</p>`;
    if (!tr.friend) h += '<p class="small">Pick a friend first.</p>';
    else if (!FC[tr.friend]) h += '<p class="small">Loading their cards…</p>';
    else {
      const av = pmap((c, i) => [i, (fm.get(key(i + "-" + wt, fo)) || 0) - 1]).filter(([i, sp]) => sp > 0 && !(tr.mode === "same" && tr.giveL[0] === i + "-" + gt));
      h += av.length ? `<div class="bcgrid">${av.map(([i, sp]) => card(i, wt, { f: tr.f, n: sp + 1, pick: 1, attr: `data-tw="${i}"` }).replace('class="bc ', `class="bc ${cnt(tr.wantL, i + "-" + wt) ? "sel " : ""}`)).join("")}</div>` : `<p class="small">${fname} has no spare ${TIERS[wt].n}${tr.f ? " foil" : ""} cards to trade right now.</p>`;
    }
  }
  h += `<div class="mrow"><button class="big" data-do="tsend" ${tr.friend && tr.giveL.length === gmax && tr.wantL.length === wmax ? "" : "disabled"}>Send offer</button></div>` + done;
  return h;
}
function boardHTML() {
  if (!boardRows) return '<p class="small">Loading…</p>';
  return `<p class="small">Score: Common 1 · Rare 3 · Epic 8 · Legendary 20 points per different card, foils count double. Only players visible on the leaderboards are shown.</p>` +
    (boardRows.length ? boardRows.map((r, k) => `<div class="mh"><span>#${k + 1}</span><b>${esc2(r.name)}</b><small>${r.v} pts · ${r.k} cards</small></div>`).join("") : '<p class="small">No collectors yet.</p>');
}
function previewHTML() {
  const [i, t] = sel.c.split("-").map(Number), m = own(), n0 = m.get(key(sel.c, 0)) || 0, n1 = m.get(key(sel.c, 1)) || 0, n = sel.f ? n1 : n0, spare = n > 1, val = TIERS[t].rec * (sel.f ? 3 : 1);
  const line = t >= 2 ? MAYORS[i].title : TIERS[t].n === "Rare" ? "Connected and clear" : "On hold";
  return `<button data-do="closeprev">← Back</button><div class="bcbig">${card(i, t, { f: sel.f, big: 1, pick: 1, lock: !n })}</div>
  <p class="small"><b>${esc2(CALLERS[i].name)}</b> · ${TIERS[t].n}${sel.f ? " ✦ foil" : ""} · “${esc2(line)}”<br>${esc2(CALLERS[i].desc)}</p>
  <p class="small">You own: <b>${n0}</b> normal · <b>${n1}</b> foil</p>
  ${spare ? `<button data-do="recycle">♻️ Recycle 1 spare copy · +${val} 🎟️</button>` : n ? '<p class="small">You keep your last copy of every card, so you can only recycle spares.</p>' : '<p class="small">You don’t own this one yet.</p>'}`;
}
function draw() {
  head(); const b = $("cardbody");
  if (!tok()) { b.innerHTML = '<p>🔒 Log in to collect BAC Cards. Your collection lives on your account, so it follows you everywhere.</p>'; return; }
  if (!D) { b.innerHTML = '<p class="small">Loading…</p>'; return; }
  let h = msg ? `<p class="small cardmsg">${esc2(msg)}</p>` : "";
  if (reveal) h += revealHTML(); else if (sel) h += previewHTML();
  else h += tab === "packs" ? packsHTML() : tab === "col" ? colHTML() : tab === "trade" ? tradeHTML() : tab === "sets" ? setsHTML() : boardHTML();
  b.innerHTML = h;
}
async function refresh(force) {
  if (!tok()) { D = null; apply(); if (box.classList.contains("show")) draw(); return; }
  try { const r = await web("/cards"); if (!Array.isArray(r.cards)) return; D = r; } catch (e) { return; }
  tradeNotes(); await sendAchs(); apply(); if (box.classList.contains("show")) draw();
}
function tradeNotes() {   // tell the player about new trade requests, and when a friend accepted or declined one of theirs
  if (!D) return; const msgs = [];
  const look = (key, list, text) => {
    list = Array.isArray(list) ? list : []; let seen = null;
    try { seen = JSON.parse(localStorage.getItem(key)); } catch (e) {}
    const first = !Array.isArray(seen); if (first) seen = [];
    const fresh = list.filter(x => !seen.includes(x.id)); if (!first) fresh.slice(0, 3).forEach(x => msgs.push(text(x)));
    if (first || fresh.length) try { localStorage.setItem(key, JSON.stringify(list.map(x => x.id).concat(seen).slice(0, 60))); } catch (e) {}
  };
  look("bac-trseenin", D.tradeReqs, x => "🔁 " + x.name + " sent you a card trade! Open Cards → Trade.");
  look("bac-trseen", D.tradeNews, x => x.status === "done" ? "🔁 " + x.name + " accepted your card trade!" : "❌ " + x.name + " declined your card trade.");
  if (msgs.length) toast(msgs.slice(0, 3).join("  "));
}
async function sendAchs() {   // 5 tokens for each new achievement
  if (!Array.isArray(S.ach) || S.ach.length === sentAch) return; sentAch = S.ach.length;
  try { const r = await web("/cards/achs", { ids: S.ach.slice(0, 600) }); if (Array.isArray(r.cards)) D = r; if (r.gained) toast("🎟️ +" + r.gained + " card tokens for your achievements!"); } catch (e) { sentAch = -1; }
}
async function act(path, body, openedMsg) {
  if (busy) return; busy = true; msg = "";
  try { const r = await web(path, body); D = r; if (r.opened) { reveal = r.opened; flipped = new Set(); msg = ""; } else if (r.gained) msg = "+" + r.gained + " 🎟️"; apply(); }
  catch (e) { msg = e.message; }
  busy = false; draw();
}
box.addEventListener("click", async ev => {
  const t = ev.target.closest("[data-t]"); if (t) { tab = t.dataset.t; sel = null; vfr = null; if (tab === "trade") loadTrade(); if (tab === "board" && !boardRows) { draw(); try { boardRows = (await web("/cards/board")).rows; } catch (e) { boardRows = []; } } draw(); return; }
  const trt = ev.target.closest("[data-trt]"); if (trt) { tr.t = Number(trt.dataset.trt); if ((tr.mode === "up" && tr.t > 2) || (tr.mode === "down" && tr.t < 1)) tr.mode = "same"; tr.giveL = []; tr.wantL = []; draw(); return; }
  const vtb = ev.target.closest("[data-vt]"); if (vtb) { vt = Number(vtb.dataset.vt); draw(); return; }
  if (ev.target.closest("[data-vfoil]")) { vf = !vf; draw(); return; }
  if (ev.target.closest("[data-vsp]")) { vsp = !vsp; draw(); return; }
  if (ev.target.closest("[data-vc]")) return;
  const trm = ev.target.closest("[data-trm]"); if (trm && !trm.disabled) { tr.mode = trm.dataset.trm; tr.giveL = []; tr.wantL = []; draw(); return; }
  const trc = ev.target.closest("[data-trclr]"); if (trc) { if (trc.dataset.trclr === "g") { tr.giveL = []; tr.wantL = []; } else tr.wantL = []; draw(); return; }
  if (ev.target.closest("[data-trfoil]")) { tr.f = !tr.f; tr.giveL = []; tr.wantL = []; draw(); return; }
  const tg = ev.target.closest("[data-tg]"); if (tg) {
    const c = tg.dataset.tg + "-" + tr.t, gmax = tr.mode === "up" ? 3 : 1, have = (own().get(key(c, tr.f ? 1 : 0)) || 0) - 1;
    if (gmax === 1 || tr.giveL.length >= gmax) tr.giveL = [c]; else if (cnt0(tr.giveL, c) < have) tr.giveL.push(c);
    tr.wantL = []; draw(); return; }
  const tw = ev.target.closest("[data-tw]"); if (tw) {
    const wt = tr.mode === "up" ? tr.t + 1 : tr.mode === "down" ? tr.t - 1 : tr.t, c = tw.dataset.tw + "-" + wt, wmax = tr.mode === "down" ? 3 : 1, fsp = (fown(tr.friend).get(key(c, tr.f ? 1 : 0)) || 0) - 1;
    if (wmax === 1 || tr.wantL.length >= wmax) tr.wantL = [c]; else if (cnt0(tr.wantL, c) < fsp) tr.wantL.push(c);
    draw(); return; }
  const fl = ev.target.closest("[data-flip]"); if (fl && reveal) { flipped.add(Number(fl.dataset.flip)); draw(); return; }
  const ft = ev.target.closest("[data-ft]"); if (ft) { fTier = Number(ft.dataset.ft); draw(); return; }
  if (ev.target.closest("[data-foil]")) { fFoil = !fFoil; draw(); return; }
  if (ev.target.closest("[data-dup]")) { fDup = !fDup; draw(); return; }
  const c = ev.target.closest("[data-card]"); if (c && !reveal && !sel) { sel = { c: c.dataset.card, f: c.dataset.f === "1" }; draw(); return; }
  const d = ev.target.closest("[data-do]"); if (!d) return;
  const a = d.dataset.do;
  if (a === "tview") { vfr = tr.friend; if (!FC[vfr]) loadFriend(vfr); draw(); }
  else if (a === "vback") { vfr = null; draw(); }
  else if (a === "daily") act("/cards/daily", {});
  else if (a === "buy") act("/cards/buy", { n: Number(d.dataset.n) });
  else if (a === "flipall") { reveal.forEach((_, k) => flipped.add(k)); draw(); }
  else if (a === "done") { reveal = null; flipped = new Set(); draw(); }
  else if (a === "closeprev") { sel = null; draw(); }
  else if (a === "tsend") tradeCall("/cards/trade", { friend: tr.friend, give: tr.giveL, want: tr.wantL, f: tr.f ? 1 : 0 }, "Offer sent!", true);
  else if (a === "tacc" || a === "tdec" || a === "tcan") tradeCall("/cards/trade/act", { id: Number(d.dataset.id), act: a === "tacc" ? "accept" : a === "tdec" ? "decline" : "cancel" }, a === "tacc" ? "Trade done! 🎉" : "Done.");
  else if (a === "recycle") { await act("/cards/recycle", { card: sel.c, foil: sel.f ? 1 : 0 }); const m = own(); if ((m.get(key(sel.c, sel.f ? 1 : 0)) || 0) < 1) sel = null; draw(); }
});
box.addEventListener("change", e => { if (e.target.id === "trfriend") { tr.friend = e.target.value; tr.wantL = []; if (tr.friend) loadFriend(tr.friend); draw(); } });
async function loadTrade() {
  try { TR = await web("/cards/trades"); if (!friendsL) friendsL = (await web("/friends/state")).friends || []; } catch (e) { msg = e.message; }
  draw();
}
async function tradeCall(path, body, ok, reset) {
  if (busy) return; busy = true; msg = "";
  try { TR = await web(path, body); msg = ok; if (reset) { tr.giveL = []; tr.wantL = []; } if (TR.traded) { D = await web("/cards"); apply(); } } catch (e) { msg = e.message; }
  busy = false; draw();
}
btn.onclick = async () => { box.classList.add("show"); sel = null; reveal = null; msg = ""; boardRows = null; draw(); await refresh(); };
window.BAC_CARDS = {   // used by the Friends panel for wagers
  tokens: () => (D ? D.tokens : null),
  load: () => { if (!D) refresh(); },
  reload: () => refresh(),
  spares: (tier, foil) => { if (!D || !Array.isArray(D.cards)) return []; const o = []; for (const r of D.cards) { const t = Number(r.c.split("-")[1]); if (r.n > 1 && (tier === undefined || (t === tier && !!r.f === !!foil))) o.push({ c: r.c, f: r.f, n: r.n - 1, t, label: CALLERS[Number(r.c.split("-")[0])].name + " · " + TIERS[t].n + (r.f ? " ✦" : "") }); } return o.sort((a, b) => b.t - a.t); },
};
apply();
setTimeout(refresh, 2500);
setInterval(() => { if (!document.hidden) refresh(); }, 5 * 60e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
addEventListener("bac-login", refresh);
})();
