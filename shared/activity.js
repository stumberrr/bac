/* ==========================================================================
   shared/activity.js  |  🛠 PLAYER ACTIVITY (admins only, opened from the hub)
   When every player last played each BAC game, and for how long. One tab per game and an Overall tab.
   The server only answers admins (ADMIN_IDS in server/wrangler.toml); everyone else never sees the button.
     BACActivity.open()
   ========================================================================== */
const BACActivity = (() => {
  const API = "https://bac-api.stumberrr.workers.dev";
  const token = () => { try { return localStorage.getItem("bac-token"); } catch (e) { return null; } };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const GAMES = [["all", "Overall", "🌐"], ["ktca", "Keep the Call Alive", "📞"], ["poly", "BACopoly", "🎲"], ["life", "BACLife", "🧬"], ["mon", "BACemon", "🐾"]];
  const ICON = { ktca: "📞", poly: "🎲", life: "🧬", mon: "🐾" };
  let el = null, data = null, tab = "all", sort = "last", find = "", busy = false;

  const css = `
.ba-bg{position:fixed;inset:0;background:#0009;z-index:9000;display:flex;align-items:center;justify-content:center;padding:12px}.ba-bg[hidden]{display:none}
.ba{background:#1f212d;color:#f2f3f7;border-radius:20px;box-shadow:0 20px 60px #000a;width:min(760px,100%);max-height:min(88vh,860px);display:flex;flex-direction:column;overflow:hidden;font-family:Nunito,system-ui,sans-serif;font-weight:600}
.ba-h,.ba-tabs,.ba-ctl,.ba-sum{flex-shrink:0}.ba-h{display:flex;align-items:center;gap:10px;padding:14px 16px 6px}.ba-h h3{margin:0;font-family:"Comic Sans MS","Comic Relief",cursive;font-size:22px;flex:1}
.ba-x{border:0;background:#2a2d3d;color:#f2f3f7;border-radius:999px;width:34px;height:34px;font:inherit;font-size:16px;cursor:pointer}
.ba-tabs{display:flex;gap:6px;padding:6px 14px;overflow-x:auto;scrollbar-width:none}.ba-tabs::-webkit-scrollbar{display:none}
.ba-tabs button{flex:0 0 auto;border:0;border-radius:999px;background:#2a2d3d;color:#c8ccdf;font:inherit;font-weight:800;font-size:13px;padding:7px 12px;cursor:pointer}
.ba-tabs button.on{background:linear-gradient(90deg,#000,#3533CD);color:#D9FFFF}
.ba-ctl{display:flex;gap:8px;align-items:center;padding:4px 14px 8px;flex-wrap:wrap}.ba-ctl input{flex:1 1 160px;min-width:0;background:#14151d;border:1px solid #3a3e52;color:#f2f3f7;border-radius:10px;padding:7px 10px;font:inherit}
.ba-seg{display:flex;gap:6px;flex:0 0 auto}.ba-ctl button{border:0;border-radius:10px;background:#2a2d3d;color:#c8ccdf;font:inherit;font-weight:800;font-size:12px;padding:7px 10px;cursor:pointer}.ba-ctl button.on{background:#3ddc97;color:#06281a}
.ba-sum{padding:0 16px 8px;color:#9aa0ba;font-size:12.5px;line-height:1.45}.ba-sum b{color:#f2f3f7}
.ba-l{overflow-y:auto;padding:0 10px 12px;flex:1 1 auto;min-height:0}
.ba-r{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 8px;border-radius:12px}.ba-r:nth-child(odd){background:#262938}
.ba-r img,.ba-r .ba-av{width:36px;height:36px;border-radius:50%;object-fit:cover;background:#3a3e52;display:flex;align-items:center;justify-content:center;font-size:16px}
.ba-n{min-width:0}.ba-n b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ba-n small{color:#9aa0ba;font-size:11.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ba-t{text-align:right;font-size:12.5px;line-height:1.35;white-space:nowrap}.ba-t .w{color:#f2f3f7;font-weight:800}.ba-t .d{color:#9aa0ba}
.ba-now{color:#3ddc97!important}.ba-ban{opacity:.5}
.ba-mini{display:flex;gap:6px;flex-wrap:wrap;margin-top:2px}.ba-mini span{background:#14151d;border-radius:999px;padding:1px 7px;font-size:11px;color:#c8ccdf}
.ba-msg{padding:30px 16px;text-align:center;color:#9aa0ba}`;

  const ago = t => {
    if (!t) return "never";
    const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (s < 150) return "now"; if (s < 3600) return Math.round(s / 60) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " h ago";
    const d = Math.round(s / 86400); return d < 60 ? d + (d === 1 ? " day ago" : " days ago") : Math.round(d / 30) + " months ago";
  };
  const dur = ms => { const m = Math.round((ms || 0) / 60000); if (m < 1) return "0m"; if (m < 60) return m + "m"; const h = Math.floor(m / 60); return h < 100 ? h + "h " + String(m % 60).padStart(2, "0") + "m" : h.toLocaleString("en-US") + "h"; };
  const when = t => (t ? new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");
  // one player's numbers for a tab: { last, ms }, or null if they never played that game
  function stat(p, k) {
    if (k !== "all") { const o = p.g[k]; return o && (o.last || o.ms) ? o : null; }
    let last = 0, ms = 0, any = false; for (const g of Object.keys(ICON)) { const o = p.g[g]; if (!o) continue; any = true; last = Math.max(last, o.last || 0); ms += o.ms || 0; }
    return any ? { last, ms } : null;
  }
  function draw() {
    if (!el) return;
    const tabs = GAMES.map(([k, n, i]) => `<button data-t="${k}" class="${k === tab ? "on" : ""}">${i} ${esc(n)}</button>`).join("");
    let body = "", sum = "";
    if (!data) body = `<div class="ba-msg">${busy ? "Loading…" : "Couldn’t load."}</div>`;
    else if (data.err) body = `<div class="ba-msg">${esc(data.err)}</div>`;
    else {
      const f = find.trim().toLowerCase();
      let rows = data.players.map(p => ({ p, s: stat(p, tab) })).filter(r => r.s && (!f || (r.p.name + " " + (r.p.discord || "")).toLowerCase().includes(f)));
      rows.sort((a, b) => sort === "time" ? (b.s.ms - a.s.ms) || (b.s.last - a.s.last) : (b.s.last - a.s.last) || (b.s.ms - a.s.ms));
      const day = rows.filter(r => Date.now() - r.s.last < 864e5).length, week = rows.filter(r => Date.now() - r.s.last < 7 * 864e5).length, tot = rows.reduce((a, r) => a + (r.s.ms || 0), 0);
      const since = data.since ? new Date(data.since).toLocaleDateString([], { dateStyle: "medium" }) : "this update";
      sum = `<b>${rows.length}</b> ${rows.length === 1 ? "player" : "players"} · <b>${day}</b> played in the last 24 hours · <b>${week}</b> this week · <b>${dur(tot)}</b> played in total`
        + `<br>Time counts while a game is open, on screen and being played (10 minutes without a tap or key stops it). Keep the Call Alive and BACemon go back to day one (their saves keep it); BACopoly and BACLife count from ${esc(since)}.`;
      body = rows.length ? rows.map(({ p, s }) => {
        const mini = tab === "all" ? `<div class="ba-mini">${Object.keys(ICON).filter(g => p.g[g] && (p.g[g].last || p.g[g].ms)).map(g => `<span title="${esc(when(p.g[g].last))}">${ICON[g]}${p.g[g].ms >= 60000 ? " " + dur(p.g[g].ms) : ""}</span>`).join("")}</div>` : "";
        const hot = Date.now() - s.last < 150000;
        return `<div class="ba-r${p.banned ? " ba-ban" : ""}">${p.avatar ? `<img src="${esc(p.avatar)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=ba-av>👤</span>'">` : `<span class="ba-av">👤</span>`}`
          + `<div class="ba-n"><b>${esc(p.name)}${p.banned ? " (banned)" : ""}</b><small>${p.discord ? "@" + esc(p.discord) : "no Discord linked"}${tab !== "all" && s.n ? " · " + s.n + (s.n === 1 ? " session" : " sessions") : ""}</small>${mini}</div>`
          + `<div class="ba-t"><div class="w${hot ? " ba-now" : ""}" title="${esc(when(s.last))}">${hot ? "● playing now" : ago(s.last)}</div><div class="d">⏱ ${s.ms >= 60000 ? dur(s.ms) : "–"}</div></div></div>`;
      }).join("") : `<div class="ba-msg">Nobody has played ${tab === "all" ? "yet" : "this one yet"}${f ? " with that name" : ""}.</div>`;
    }
    el.querySelector(".ba-tabs").innerHTML = tabs;
    el.querySelector(".ba-sum").innerHTML = sum;
    // a fresh list box each time, so shared/scroll.js gives it the BAC scrollbar once it's long enough to scroll
    const old = el.querySelector(".ba-l"), box = document.createElement("div"); box.className = "ba-l"; box.innerHTML = body; old.replaceWith(box);
    if (window.BACScroll && BACScroll.attach) requestAnimationFrame(() => { try { BACScroll.attach(box); } catch (e) {} });
    el.querySelectorAll(".ba-ctl [data-s]").forEach(b => b.classList.toggle("on", b.dataset.s === sort));
  }
  async function load() {
    busy = true; draw();
    try {
      const r = await fetch(API + "/admin/activity", { headers: { Authorization: "Bearer " + token() } });
      let j = {}; try { j = await r.json(); } catch (e) {}
      data = r.ok ? j : { err: r.status === 403 ? "Only admins can see this." : j.error || "Couldn’t load the activity." };
    } catch (e) { data = { err: "Can’t reach the server right now." }; }
    busy = false; draw();
  }
  function open() {
    if (!el) {
      const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
      el = document.createElement("div"); el.className = "ba-bg";
      el.innerHTML = `<div class="ba" role="dialog" aria-label="Player activity"><div class="ba-h"><h3>🛠 Player activity</h3><button class="ba-x" data-r title="Refresh">↻</button><button class="ba-x" data-x aria-label="Close">✕</button></div>`
        + `<div class="ba-tabs"></div><div class="ba-ctl"><input type="search" placeholder="Find a player" aria-label="Find a player"><span class="ba-seg"><button data-s="last">Last played</button><button data-s="time">Time played</button></span></div><div class="ba-sum"></div><div class="ba-l"></div></div>`;
      el.addEventListener("click", e => {
        if (e.target === el || e.target.closest("[data-x]")) { el.hidden = true; return; }
        if (e.target.closest("[data-r]")) { load(); return; }
        const t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; draw(); return; }
        const s = e.target.closest("[data-s]"); if (s) { sort = s.dataset.s; draw(); }
      });
      el.querySelector("input").addEventListener("input", e => { find = e.target.value; draw(); });
      addEventListener("keydown", e => { if (e.key === "Escape" && el && !el.hidden) el.hidden = true; });
      document.body.appendChild(el);
    }
    el.hidden = false; draw(); load();
  }
  return { open };
})();
window.BACActivity = BACActivity;
