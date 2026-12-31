/* ==========================================================================
   mon/adminview.js  |  🛠 SAVE VIEWER (admins only): bacemon.html?view=PLAYER_ID
   A player's BACemon cloud saves: each save file's team, PC, bag, Trainer Card and Nuzlocke / Soul Link run, and their world
   where they last saved. It's read-only: this page can't save, walk, battle or change anything (M.viewOnly, M.noSave), and it
   doesn't count as your own play time. FOLLOW checks their newest cloud save every 20 seconds (their game sends one at most
   every 15 seconds while they play), so watching costs their game nothing. Opened from the hub (🛠 → BACemon → a player).
   The server only answers admins (ADMIN_IDS in server/wrangler.toml).
   ========================================================================== */
(function () {
  const q = new URLSearchParams(location.search);
  if (!q.has("view")) return;
  const M = window.M, D = window.DATA;
  M.viewOnly = true; M.noSave = true; window.BAC_VIEW_ONLY = true;
  M.music = () => {}; M.ambientSong = () => Promise.resolve(null); M.sfx = () => {}; M.toast = () => {};
  const FOLLOW_MS = 20000;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ago = t => { if (!t) return "never"; const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + " s ago" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " d ago"; };
  const spName = id => (D.SPECIES[id] ? D.SPECIES[id].name : id);
  const sprite = (() => { const c = {}; return (id, gold, size) => { const k = id + (gold ? "*" : "") + size; if (!c[k]) { try { c[k] = M.monC(id, { gold, size }).toDataURL(); } catch (e) { c[k] = ""; } } return c[k]; }; })();
  const hasNet = () => typeof Net !== "undefined";   // (poly/net.js: a global const, not on window)
  const api = path => hasNet() ? Net.api(path) : Promise.resolve({ ok: false, status: 0, j: {} });

  /* ---------- the panel ---------- */
  const css = `
body.av-on #pad,body.av-on #bar{display:none!important}
@media (min-width:900px){body.av-on #game{width:calc(100% - 400px)}}
@media (max-width:899px){body.av-on #game{height:44vh;justify-content:center}}
#av{position:fixed;z-index:60;background:#1f212d;color:#f2f3f7;font:600 14px/1.4 Nunito,system-ui,sans-serif;display:flex;flex-direction:column;box-shadow:0 0 30px #000a;user-select:text;-webkit-user-select:text}
@media (min-width:900px){#av{top:0;right:0;bottom:0;width:400px}}
@media (max-width:899px){#av{left:0;right:0;bottom:0;height:56vh;border-radius:16px 16px 0 0}}
#av .h{display:flex;align-items:center;gap:8px;padding:12px 14px 6px;flex:none}#av .h b{font-size:17px;flex:1}
#av button,#av a.b{font:inherit;font-weight:800;border:0;border-radius:10px;background:#2a2d3d;color:#e6e8f2;padding:7px 11px;cursor:pointer;text-decoration:none;min-height:34px}
#av button.on{background:linear-gradient(90deg,#000,#3533CD);color:#D9FFFF}
#av .who{padding:0 14px 6px;flex:none;color:#c8ccdf}#av .who b{color:#fff;font-size:16px}
#av .row{display:flex;gap:6px;flex-wrap:wrap;padding:4px 14px;flex:none}
#av .slot{display:grid;text-align:left;line-height:1.25;padding:6px 10px}#av .slot small{color:#9aa0ba;font-weight:600}
#av .fol{display:flex;align-items:center;gap:8px;padding:6px 14px;flex:none;color:#c8ccdf;font-size:13px}#av .live{color:#3ddc97}
#av .body{flex:1;min-height:0;overflow:auto;padding:4px 12px 16px;overscroll-behavior:contain}
#av .mon{display:grid;grid-template-columns:56px minmax(0,1fr);gap:4px 10px;background:#262938;border-radius:12px;padding:8px 10px;margin-top:8px}
#av .mon img{width:56px;height:56px;image-rendering:pixelated;grid-row:span 3}
#av .nm{font-weight:800;color:#fff}#av .nm small{color:#9aa0ba;font-weight:600}
#av .hp{height:6px;background:#14151d;border-radius:3px;overflow:hidden}#av .hp i{display:block;height:100%}
#av .mv{display:flex;flex-wrap:wrap;gap:4px}#av .mv span,#av .chip{background:#14151d;border-radius:999px;padding:1px 8px;font-size:12px;color:#c8ccdf}
#av .muted{color:#9aa0ba}#av h4{margin:12px 2px 4px;font-size:13px;color:#9aa0ba;text-transform:none}
#av .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:4px}
#av .cell{background:#262938;border:0;border-radius:10px;padding:3px 0 2px;display:grid;justify-items:center;cursor:pointer;color:#c8ccdf;font-size:11px;font-weight:800}
#av .cell img{width:40px;height:40px;image-rendering:pixelated}#av .cell.sel{box-shadow:inset 0 0 0 2px #6a6cff}
#av table{width:100%;border-collapse:collapse;font-size:13px}#av td{padding:4px 2px;border-bottom:1px solid #2c3044;vertical-align:top}#av td:last-child{text-align:right;color:#fff}
#av .pl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;width:100%;text-align:left;margin-top:6px;padding:8px 10px}#av .pl small{color:#9aa0ba;font-weight:600}
#av input{font:inherit;width:100%;background:#14151d;border:1px solid #3a3e52;color:#f2f3f7;border-radius:10px;padding:8px 10px;margin-top:6px}
#avtag{position:fixed;z-index:59;left:8px;top:8px;background:#000c;color:#fff;font:700 12px/1.3 Nunito,system-ui,sans-serif;padding:5px 9px;border-radius:8px;pointer-events:none;max-width:60vw}
#avkeys{position:fixed;z-index:61;left:50%;transform:translateX(-50%);top:8px;background:#3533CD;color:#fff;font:700 13px Nunito,system-ui,sans-serif;padding:6px 8px 6px 12px;border-radius:10px;display:none;align-items:center;gap:8px}
#avkeys button{font:inherit;border:0;border-radius:8px;background:#fff3;color:#fff;padding:4px 10px;cursor:pointer}
`;
  let el, P = { user: null, slots: [], cur: 0, tab: "team", follow: false, pick: null, players: null, find: "" }, timer = 0, busy = false;
  const G0 = () => { const s = P.slots.find(x => x.slot === P.cur); return s && s.G; };

  M.viewMode = function () { start(); return true; };

  async function start() {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    document.body.classList.add("av-on");
    el = document.createElement("div"); el.id = "av"; document.body.appendChild(el);
    const tag = document.createElement("div"); tag.id = "avtag"; tag.hidden = true; document.body.appendChild(tag);
    const keys = document.createElement("div"); keys.id = "avkeys"; keys.innerHTML = '<span id="avkt"></span><button id="avkx">Close</button>'; document.body.appendChild(keys);
    keys.querySelector("#avkx").onclick = () => { const L = M.layers[M.layers.length - 1]; if (L) M.finish(L, -1); };
    M.viewPanel = innerWidth >= 900 ? { w: 400, h: 0 } : { w: 0, h: Math.round(innerHeight * 0.56) };
    addEventListener("resize", () => { M.viewPanel = innerWidth >= 900 ? { w: 400, h: 0 } : { w: 0, h: Math.round(innerHeight * 0.56) }; });
    dispatchEvent(new Event("resize"));
    M.scene = M.titleScene;
    el.addEventListener("click", onClick); el.addEventListener("input", e => { if (e.target.id === "avq") { P.find = e.target.value; drawPlayers(); } });
    setInterval(() => { const f = el.querySelector("#avago"); if (f && P.cur) { const s = P.slots.find(x => x.slot === P.cur); if (s) f.textContent = ago(s.updated); } }, 1000);
    if (!hasNet() || !Net.token()) { el.innerHTML = head() + '<div class="body"><p>Log in with your admin account first (the ONLINE menu in BACemon, or the hub), then open this again.</p></div>'; return; }
    const id = q.get("view");
    if (id) await loadPlayer(id); else await players();
  }
  const head = () => '<div class="h"><b>🛠 Save viewer</b><button data-a="players">👥 Players</button><a class="b" href="index.html" title="Back to the BAC hub">✕</a></div>';

  /* ---------- players ---------- */
  async function players() {
    P.user = null; stopFollow(); document.getElementById("avtag").hidden = true;
    el.innerHTML = head() + '<div class="body"><input id="avq" type="search" placeholder="Find a player…" autocomplete="off" value="' + esc(P.find) + '"><div id="avpl"><p class="muted">Loading players…</p></div></div>';
    if (!P.players) {
      const r = await api("/admin/players?game=mon");
      if (!r.ok) { el.querySelector("#avpl").innerHTML = '<p>' + esc(r.status === 403 ? "This is for admins only." : (r.j && r.j.error) || "Couldn't reach the BAC server.") + '</p>'; return; }
      P.players = (r.j.players || []).sort((a, b) => (b.last || 0) - (a.last || 0));
    }
    drawPlayers();
  }
  function drawPlayers() {
    const box = el.querySelector("#avpl"); if (!box || !P.players) return;
    const t = P.find.trim().toLowerCase();
    const list = P.players.filter(p => !t || (p.name || "").toLowerCase().includes(t) || (p.discord || "").toLowerCase().includes(t));
    box.innerHTML = list.length ? list.slice(0, 200).map(p => '<button class="pl" data-p="' + esc(p.id) + '"><b>' + esc(p.name) + (p.discord ? ' <small>@' + esc(p.discord) + '</small>' : '') + '</b><small>' + esc(ago(p.last)) + '</small><small>' + (p.dex || 0) + ' caught · ' + (p.badges || 0) + ' badges' + (p.champ ? ' · Champion' : '') + '</small><small>' + esc(M.playTime(p.play || 0)) + '</small></button>').join("") : '<p class="muted">Nobody by that name.</p>';
  }

  /* ---------- one player's save files ---------- */
  async function loadPlayer(id) {
    el.innerHTML = head() + '<div class="body"><p class="muted">Loading their saves…</p></div>';
    const r = await api("/admin/mon/saves?u=" + encodeURIComponent(id));
    if (!r.ok) { el.innerHTML = head() + '<div class="body"><p>' + esc(r.status === 403 ? "This is for admins only." : r.status === 404 ? "There's no player with that ID." : (r.j && r.j.error) || "Couldn't reach the BAC server.") + '</p></div>'; return; }
    P.user = r.j.user; P.slots = (r.j.slots || []).map(s => ({ slot: s.slot, updated: s.updated, ms: s.ms, v: s.v, G: parse(s.data) })).filter(s => s.G);
    try { history.replaceState(null, "", "?view=" + encodeURIComponent(id)); } catch (e) { /* */ }
    if (!P.slots.length) { P.cur = 0; draw(); document.getElementById("avtag").hidden = true; return; }
    P.cur = P.slots.slice().sort((a, b) => b.updated - a.updated)[0].slot; P.pick = null;
    draw(); await world();
  }
  const parse = data => { try { return M.loadSave(data); } catch (e) { return null; } };

  function draw() {
    const u = P.user, s = P.slots.find(x => x.slot === P.cur), G = s && s.G;
    let h = head() + '<div class="who"><b>' + esc(u.name) + '</b>' + (u.discord ? ' · @' + esc(u.discord) : '') + (u.banned ? ' · <span style="color:#ff7a7a">banned</span>' : '') + '</div>';
    if (!P.slots.length) { el.innerHTML = h + '<div class="body"><p>No BACemon cloud saves. They haven\'t played BACemon logged in yet (or deleted their save files).</p></div>'; return; }
    h += '<div class="row">' + [1, 2, 3].map(n => { const x = P.slots.find(y => y.slot === n); return x ? '<button class="slot' + (n === P.cur ? ' on' : '') + '" data-s="' + n + '">Save ' + n + ': ' + esc(x.G.name || "?") + '<small>' + esc(M.playTime(x.G.ms)) + ' · ' + esc(ago(x.updated)) + '</small></button>' : ''; }).join("") + '</div>';
    const fresh = s && Date.now() - s.updated < 120000;
    h += '<div class="fol"><button data-a="follow" class="' + (P.follow ? 'on' : '') + '">' + (P.follow ? '👀 Following' : '👀 Follow') + '</button><span>Last cloud save <b id="avago">' + esc(ago(s.updated)) + '</b>' + (fresh ? ' · <span class="live">playing now</span>' : '') + '</span></div>';
    const tabs = [["team", "Team"], ["pc", "PC"], ["bag", "Bag"], ["card", "Card"]].concat(G.nuz ? [["run", G.nuz.mode === "soul" ? "Soul Link" : "Nuzlocke"]] : []);
    if (!tabs.some(t => t[0] === P.tab)) P.tab = "team";
    h += '<div class="row">' + tabs.map(([k, n]) => '<button data-t="' + k + '" class="' + (P.tab === k ? 'on' : '') + '">' + n + '</button>').join("") + '</div>';
    h += '<div class="body">' + ({ team, pc, bag, card, run }[P.tab])(G) + '</div>';
    const keep = el.querySelector(".body") ? el.querySelector(".body").scrollTop : 0;
    el.innerHTML = h; if (el.querySelector(".body")) el.querySelector(".body").scrollTop = keep;
    const tag = document.getElementById("avtag"), mp = M.MAPS[G.map];
    tag.hidden = false; tag.textContent = "👀 " + (G.name || "?") + " · " + (mp ? mp.name : G.map) + " · where they last saved (read-only)";
  }

  /* ---------- the tabs ---------- */
  function monCard(m, k, where) {
    const s = D.SPECIES[m.id]; if (!s) return "";
    const mx = BATTLE.maxHp(m), pct = Math.max(0, Math.min(100, Math.round(100 * m.hp / mx))), col = pct > 50 ? "#3ddc97" : pct > 20 ? "#f0c040" : "#ff6a6a";
    const next = m.lv < 100 ? D.expFor(s.grow, m.lv + 1) - m.exp : 0;
    const it = m.item && D.ITEMS[m.item] ? D.ITEMS[m.item].name : "";
    return '<div class="mon"><img alt="" src="' + sprite(m.id, m.gold, 56) + '"><div class="nm">' + esc(m.nick || s.name) + (m.nick ? ' <small>' + esc(s.name) + '</small>' : '') + (m.gold ? ' <small>✨ golden</small>' : '') + ' <small>Lv ' + m.lv + '</small></div>' +
      '<div><div class="hp"><i style="width:' + pct + '%;background:' + col + '"></i></div><small class="muted">HP ' + Math.max(0, m.hp) + '/' + mx + (m.st ? ' · ' + esc(String(m.st).toUpperCase()) : '') + (next ? ' · ' + next.toLocaleString("en-US") + ' EXP to Lv ' + (m.lv + 1) : '') + (it ? ' · holds ' + esc(it) : '') + (m.nuzArea ? ' · from ' + esc(m.nuzArea) : '') + '</small></div>' +
      '<div class="mv">' + (m.moves || []).map(v => { const mv = D.MOVES[v.id]; return '<span>' + esc(mv ? mv.name : v.id) + ' ' + (v.pp | 0) + '/' + (v.max || (mv ? mv.pp : 0)) + '</span>'; }).join("") + (where !== undefined ? ' <button data-sum="' + where + '" data-k="' + k + '" style="min-height:24px;padding:2px 8px;font-size:12px">Summary</button>' : '') + '</div></div>';
  }
  function team(G) {
    return G.party.length ? G.party.map((m, k) => monCard(m, k, "party")).join("") : '<p class="muted">No BACemon in the party.</p>';
  }
  function pc(G) {
    const boxes = G.boxes || []; let h = "", any = false;
    boxes.forEach((b, bi) => {
      if (!b || !b.length) return; any = true;
      h += '<h4>Box ' + (bi + 1) + ' · ' + b.length + '</h4><div class="grid">' + b.map((m, k) => '<button class="cell' + (P.pick && P.pick[0] === bi && P.pick[1] === k ? ' sel' : '') + '" data-b="' + bi + '" data-k="' + k + '"><img alt="" src="' + sprite(m.id, m.gold, 40) + '">Lv ' + m.lv + '</button>').join("") + '</div>';
      if (P.pick && P.pick[0] === bi && b[P.pick[1]]) h += monCard(b[P.pick[1]], P.pick[1]);
    });
    return any ? h : '<p class="muted">Nothing in the PC.</p>';
  }
  function bag(G) {
    const POCK = [["item", "Items"], ["ball", "Balls"], ["disc", "Discs"], ["key", "Key items"]];
    let h = '<table><tr><td>Money</td><td>₵' + (G.money || 0).toLocaleString("en-US") + '</td></tr>' + (G.tickets ? '<tr><td>Arcade tickets</td><td>' + G.tickets.toLocaleString("en-US") + '</td></tr>' : '') + '</table>';
    for (const [pk, name] of POCK) {
      const rows = Object.entries(G.bag || {}).filter(([id, n]) => n > 0 && D.ITEMS[id] && D.ITEMS[id].pocket === pk);
      if (!rows.length) continue;
      h += '<h4>' + name + '</h4><table>' + rows.map(([id, n]) => '<tr><td>' + esc(D.ITEMS[id].name) + '</td><td>' + (pk === "key" ? "" : "×" + n) + '</td></tr>').join("") + '</table>';
    }
    return h;
  }
  function card(G) {
    const c = (() => { try { return D.completion(G); } catch (e) { return null; } })(), mp = M.MAPS[G.map];
    const badges = (G.badges || []).map(b => (M.BADGES && M.BADGES[b] ? M.BADGES[b][0] : "Badge " + (b + 1)));
    const rows = [["Name", G.name], ["ID No.", G.tid], ["Money", "₵" + (G.money || 0).toLocaleString("en-US")], ["BACedex", Object.keys(G.dex.caught).length + " caught, " + Object.keys(G.dex.seen).length + " seen"], ["Golden", Object.keys(G.dex.gold || {}).length], ["Play time", M.playTime(G.ms)], ["Steps", (G.steps || 0).toLocaleString("en-US")], ["Badges", badges.length + (badges.length ? ": " + badges.join(", ") : "")], ["Champion", G.flags && G.flags.champion ? "yes" : "not yet"], ["Completion", c ? c.pct + "%" : "?"], ["Where", (mp ? mp.name : G.map) + " (" + G.x + ", " + G.y + ")"], ["Started", G.created ? new Date(G.created).toLocaleDateString() : "?"]];
    return '<table>' + rows.map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + esc(v) + '</td></tr>').join("") + '</table><p><button data-a="tcard">Open their Trainer Card</button> <span class="muted">(on the game screen: arrows to turn the pages)</span></p>';
  }
  function run(G) {
    const n = G.nuz; if (!n) return "";
    const soul = n.mode === "soul", L = n.link || n.linkGone || {};
    const status = n.won ? "Won" + (n.won.ms ? " at " + M.playTime(n.won.ms) : "") : n.over ? "Over (" + ({ wipe: "the whole team fainted", partner: "their partner's team fell", quit: "the link was ended", retired: "they ended it" }[n.over.why] || n.over.why) + ")" : "In progress";
    const pct = (() => { try { return M.nuzRunPct ? M.nuzRunPct(G) : null; } catch (e) { return null; } })();
    const rules = Object.entries(n.rules || {}).filter(([, v]) => v).map(([k]) => k);
    let h = '<table><tr><td>Run</td><td>' + (soul ? "Soul Link" + (L.name ? " with " + esc(L.name) : "") : "Nuzlocke") + '</td></tr><tr><td>Status</td><td>' + esc(status) + '</td></tr>' + (pct != null ? '<tr><td>Run %</td><td>' + pct + '%</td></tr>' : '') + '<tr><td>Fallen</td><td>' + (n.deaths || 0) + '</td></tr><tr><td>Rules on</td><td>' + esc(rules.join(", ") || "only the three that are always on") + '</td></tr></table>';
    const areas = Object.entries(n.areas || {});
    if (areas.length) h += '<h4>Areas</h4><table>' + areas.map(([a, v]) => '<tr><td>' + esc(a) + '</td><td>' + esc(v.skip ? "no catch" : v.got ? spName(v.id) : v.id ? "got away (" + spName(v.id) + ")" : "?") + '</td></tr>').join("") + '</table>';
    const grave = (n.grave || []).map(g => { const m = g.m || g; return { id: m.id, nick: m.nick, lv: m.lv, where: g.where, by: g.by, gold: m.gold }; }).filter(g => D.SPECIES[g.id]);
    h += '<h4>Graveyard · ' + grave.length + '</h4>' + (grave.length ? '<div class="grid">' + grave.map(g => '<div class="cell" title="' + esc((g.nick || spName(g.id)) + ", Lv " + g.lv + (g.where ? ", " + g.where : "") + (g.by ? ", by " + g.by : "")) + '"><img alt="" src="' + sprite(g.id, g.gold, 40) + '">' + esc((g.nick || spName(g.id)).slice(0, 8)) + '</div>').join("") + '</div>' : '<p class="muted">Nobody has fallen.</p>');
    return h;
  }

  /* ---------- their world, where they last saved (read-only) ---------- */
  async function world() {
    const G = G0(); if (!G) return;
    M.layers.length = 0; M.busy = 0; M.G = JSON.parse(JSON.stringify(G));
    try { await M.enter(M.MAPS[G.map] ? G.map : "home_up", G.x | 0, G.y | 0, G.dir || "down", { instant: true }); }
    catch (e) { document.getElementById("avtag").textContent = "👀 " + (G.name || "?") + " · (their map couldn't be drawn)"; }
  }
  // an in-game screen (their Trainer Card, a BACemon's summary): the keys work while it's open, then it's read-only again
  async function screen(fn, hint) {
    if (busy) return; busy = true;
    const keys = document.getElementById("avkeys"); keys.style.display = "flex"; keys.querySelector("#avkt").textContent = hint;
    M.viewOnly = false;
    try { await fn(); } catch (e) { /* */ }
    M.viewOnly = true; keys.style.display = "none"; busy = false;
  }

  /* ---------- follow: their newest cloud save every 20 seconds ---------- */
  function stopFollow() { P.follow = false; clearInterval(timer); timer = 0; }
  async function poll() {
    const s = P.slots.find(x => x.slot === P.cur); if (!s || !P.user || busy) return;
    const r = await api("/admin/mon/saves?u=" + encodeURIComponent(P.user.id) + "&slot=" + s.slot + "&since=" + s.updated);
    if (!r.ok || r.j.same || r.j.gone || !r.j.slots || !r.j.slots[0]) return;
    const n = r.j.slots[0], G = parse(n.data); if (!G) return;
    Object.assign(s, { updated: n.updated, ms: n.ms, v: n.v, G });
    if (s.slot !== P.cur) return;
    draw();
    const same = M.curMap && M.curMap() && M.curMap().id === G.map && M.layers.length === 0;
    if (same && M.P) { M.G = JSON.parse(JSON.stringify(G)); M.P.x = G.x; M.P.y = G.y; M.P.dir = G.dir || M.P.dir; } else await world();
  }

  function onClick(e) {
    const b = e.target.closest("button,a"); if (!b || !el.contains(b)) return;
    if (b.dataset.a === "players") { players(); return; }
    if (b.dataset.p) { loadPlayer(b.dataset.p); return; }
    if (b.dataset.s) { P.cur = Number(b.dataset.s); P.pick = null; draw(); world(); return; }
    if (b.dataset.t) { P.tab = b.dataset.t; draw(); return; }
    if (b.dataset.a === "follow") { if (P.follow) stopFollow(); else { P.follow = true; poll(); timer = setInterval(poll, FOLLOW_MS); } draw(); return; }
    if (b.dataset.b !== undefined && b.classList.contains("cell")) { const bi = Number(b.dataset.b), k = Number(b.dataset.k); P.pick = P.pick && P.pick[0] === bi && P.pick[1] === k ? null : [bi, k]; draw(); return; }
    if (b.dataset.a === "tcard") { screen(() => M.trainerCard(), "Their Trainer Card: ← → to turn the pages"); return; }
    if (b.dataset.sum) { const G = M.G; if (!G) return; const k = Number(b.dataset.k); screen(() => M.summary(G.party, k), "Summary: ← → pages, ↑ ↓ other BACemon"); return; }
  }
})();
