/* ==========================================================================
   life/game.js  |  BACLife: the page. Menus, the life screen, the obituary, leaderboards, suggestions and admin.
   The rules are in life/engine.js (the server has an identical copy, and plays every finished life again before it goes on a leaderboard).
   Saved on this device in localStorage "baclife": the life you're living (with every choice you made), your past lives and achievements.
   Music, sounds, clips and voice lines come from poly/audio.js (the same files as BACopoly), with BACLife's own settings ("baclife-set").
   ========================================================================== */
const Life = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const L = LIFE, money = L.money;
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const KEY = "baclife", NEWS_KEY = "baclife-seen-news";
  const newsTop = () => (typeof LIFE_CHANGELOG !== "undefined" && LIFE_CHANGELOG.length ? LIFE_CHANGELOG[0].n : 0);
  const SUF = ["", "K", "M", "B", "T"];
  const nf = n => { n = +n || 0; if (Math.abs(n) < 1e4) return Math.round(n).toLocaleString("en-US"); let i = 0; while (Math.abs(n) >= 1e3 && i < SUF.length - 1) { n /= 1e3; i++; } return n.toFixed(Math.abs(n) < 10 ? 2 : Math.abs(n) < 100 ? 1 : 0) + SUF[i]; };
  const big = n => (Math.abs(n) >= 1e6 ? (n < 0 ? "−" : "") + "₵" + nf(Math.abs(n)) : money(n));
  const CAL = {}; L.CALLERS.forEach(c => { CAL[c[0]] = c; });

  /* ---------- small helpers (the same as BACopoly's) ---------- */
  function toast(msg, ms) { const t = $("toast"); t.innerHTML = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), ms || 2600); }
  let modalLock = false, modalKind = "";
  function modal(html, o = {}) {
    const m = $("modal"), box = $("mbox"); box.className = "box" + (o.wide ? " wide" : ""); modalLock = !!o.lock; modalKind = o.kind || "";
    box.innerHTML = (o.lock ? "" : '<button class="x" data-x="1" aria-label="Close">✕</button>') + html; m.classList.add("show"); return box;
  }
  function closeModal(kind) { if (kind && modalKind !== kind) return; $("modal").classList.remove("show"); $("mbox").innerHTML = ""; modalKind = ""; modalLock = false; }
  const modalOpen = kind => $("modal").classList.contains("show") && (!kind || modalKind === kind);
  $("modal").addEventListener("click", e => { if (e.target.id === "modal" && !modalLock) closeModal(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && modalOpen() && !modalLock) closeModal(); });
  // a caller's face: PNG first, then the SVG placeholder, then their initials (the same pictures as the other games)
  function face(id, cls) {
    const c = CAL[id]; if (!c) return "";
    const ini = c[1].replace(/[^A-Za-z0-9]/g, "").slice(0, 2);
    return `<span class="av ${cls || ""}" style="background:${c[2]}" title="${esc(c[1])}">${esc(ini)}<img src="img/callers/${c[4] || c[0]}.png" alt="" loading="lazy" onerror="if(!this.dataset.s){this.dataset.s=1;this.src='img/callers/${c[4] || c[0]}.svg'}else this.remove()"></span>`;
  }
  const famFace = (r, cls) => `<span class="av ${cls || ""}" style="background:${r.k === "mom" ? "#c86b98" : r.k === "dad" ? "#4a7fc8" : "#6aa84f"}">${r.k === "mom" ? "👩" : r.k === "dad" ? "👨" : "🧒"}</span>`;
  const stat = (n, v) => `<div class="stat"><b>${v}</b><span>${n}</span></div>`;
  const grade = g => (g >= 90 ? "A+" : g >= 80 ? "A" : g >= 70 ? "B" : g >= 58 ? "C" : g >= 45 ? "D" : "F");

  /* ---------- what's saved on this device: "baclife" (the life you're living, achievements, lives waiting to be checked; saved after every choice)
     and "baclife-past" (past lives and their stories; only saved when a life ends) ---------- */
  let S = load();
  function load() {
    const J = k => { try { const o = JSON.parse(LS.get(k) || "null"); return o && typeof o === "object" ? o : null; } catch (e) { return null; } };
    const o = J(KEY) || {}, past = J(KEY + "-past");
    // a caller who was renamed (ValorVanquish became Blocks) shows up under the new name in a life you're partway through
    if (o.cur && o.cur.s && Array.isArray(o.cur.s.rel)) o.cur.s.rel.forEach(r => { const c = r && r.k === "bac" && LIFE.CALLERS.find(x => x[0] === r.c); if (c) r.n = c[1]; });
    return { cur: o.cur && o.cur.s ? o.cur : null, past: Array.isArray(past) ? past : [], ach: Array.isArray(o.ach) ? o.ach : [], lives: +o.lives || 0, pend: Array.isArray(o.pend) ? o.pend : [] };
  }
  function persist() {
    const { past, ...main } = S;
    if (!LS.set(KEY, JSON.stringify(main))) { S.past.forEach((p, i) => { if (i >= 2) delete p.story; }); persistPast(); if (!LS.set(KEY, JSON.stringify(main))) toast("⚠️ This device is out of storage, so BACLife can’t save.", 4000); }
  }
  function persistPast() {
    if (LS.set(KEY + "-past", JSON.stringify(S.past))) return;
    S.past.forEach((p, i) => { if (i >= 2) delete p.story; });   // full? old stories go first
    LS.set(KEY + "-past", JSON.stringify(S.past));
  }

  /* ---------- the account (the same one as the other BAC games) ---------- */
  let home = null, providers = null, pwMode = "";
  async function loadHome() {
    if (!Net.token()) { home = null; return null; }
    const r = await Net.api("/life/home?v=" + newsTop());
    if (r.ok) { home = r.j; if (home.admin) LifeSocial.setAdmin(true); }
    else if (r.status === 401) home = null;
    return home;
  }
  const allAch = () => [...new Set([...S.ach, ...((home && home.stats && home.stats.ach) || [])])];
  async function loginModal(why) {
    if (!providers) { modal('<h2>Log in</h2><p><span class="spin"></span></p>', { kind: "login" }); providers = await Net.providers(); if (!modalOpen("login")) return; }
    modal(`<h2>Log in</h2><p class="muted" style="margin-top:0">${esc(why || "One BAC account works in every BAC game. If you’re logged in to Keep the Call Alive or BACopoly on this device, you’re already logged in here.")}</p>
      <div class="col">${providers.discord !== false ? '<button class="pri big" data-m="login" data-p="discord">Log in with Discord</button>' : ""}${providers.google ? '<button class="big" data-m="login" data-p="google">Log in with Google</button>' : ""}
      <button data-m="pw" data-v="login">Log in with a username and password</button></div>
      ${pwMode ? `<div class="col" style="margin-top:10px"><input id="pwu" placeholder="Username" autocomplete="username"><input id="pwp" type="password" placeholder="Password" autocomplete="${pwMode === "register" ? "new-password" : "current-password"}"><div class="row"><button class="pri" data-m="pwgo">${pwMode === "register" ? "Create account" : "Log in"}</button><button class="ghost sm" data-m="pw" data-v="${pwMode === "register" ? "login" : "register"}">${pwMode === "register" ? "I already have one" : "Make a new account instead"}</button></div><div class="small bad-t" id="pwmsg"></div></div>` : ""}
      <p class="small muted" style="margin-top:12px">You can play without an account. Logged in, every life you finish goes on the leaderboards, and your achievements are kept on your account.</p>`, { kind: "login" });
  }

  /* ---------- screens ---------- */
  let cur = "";
  function show(name) { cur = name; document.querySelectorAll(".scr").forEach(s => s.classList.toggle("on", s.id === "scr-" + name)); scrollTo(0, 0); }
  const head = (title, sub) => `<header class="top"><a class="logo" href="index.html" title="All BAC games">BAC</a><div><h1>${title}</h1><div class="sub">${sub || ""}</div></div><span class="sp"></span>${acctChip()}<button data-m="menu" aria-label="Menu">🏠</button></header>`;
  const acctChip = () => (home ? `<span class="chip">${home.me.avatar ? `<img src="${esc(home.me.avatar)}" alt="" onerror="this.remove()">` : ""}${esc(home.me.name)}</span>` : "");

  function menu() {
    show("menu"); Music.scene("lmenu");
    const c = S.cur, s = c && c.s, seen = +LS.get(NEWS_KEY) || 0, fresh = (typeof LIFE_CHANGELOG !== "undefined" ? LIFE_CHANGELOG : []).filter(u => u.n > seen).length;
    const st = home && home.stats, mine = S.past;
    const best = (f, d) => Math.max(d || 0, ...mine.map(p => +p.sum[f] || 0), st ? +st["best_" + f] || 0 : 0);
    const faces = ["bagel", "jason", "brandon", "mortimer", "val", "timer", "allan"].map(id => face(id, "md")).join("");
    const adm = LifeSocial.isAdmin;
    $("scr-menu").innerHTML = `<div class="wrap"><header class="top"><a class="logo" href="index.html" title="All BAC games">BAC</a><div><h1>BACLife</h1><div class="sub">A whole life in the BAC universe</div></div><span class="sp"></span>${home ? acctChip() : Net.token() ? "" : '<button class="sm" data-m="loginbox">Log in</button>'}</header>
      <div class="hero"><div class="t">BACLife</div><p>Grow up, find Minecraft, join the call, go to the meetups, beat Timrek. One year at a time.</p><div class="faces">${faces}</div></div>
      <div class="menu">
        ${s ? `<button class="pri" data-m="cont"><i>▶</i><span>Continue<small>${esc(s.name)}, age ${s.age}${L.title(s) ? " · " + esc(L.title(s)) : ""}</small></span></button>` : ""}
        <button class="${s ? "" : "pri"}" data-m="new"><i>👶</i><span>${s ? "Start a new life" : "Start a life"}<small>${s ? "Your current life will be gone" : "From the very beginning"}</small></span></button>
        <div class="mgrid">
          <button data-m="board"><i>🏆</i><span>Leaderboards</span></button>
          <button data-m="ach"><i>🏅</i><span>Achievements<small>${allAch().length} of ${L.ACH.length}</small></span></button>
          <button data-m="past"><i>🪦</i><span>Past lives<small>${S.past.length ? S.past.length + (S.past.length === 1 ? " life" : " lives") : "None yet"}</small></span></button>
          <button data-m="friends"><i>👥</i><span>Friends</span>${home && home.freq ? `<span class="badge">${home.freq}</span>` : ""}</button>
          <button data-m="stamps"><i>📮</i><span>Stamp Book<small data-bs-count></small></span><span class="badge" data-bs-dot hidden>NEW</span></button>
          <button data-m="news"><i>📰</i><span>What’s new</span>${fresh ? `<span class="badge">${fresh}</span>` : ""}</button>
          <button data-m="help"><i>❓</i><span>How to play</span></button>
          <button data-m="suggest"><i>💡</i><span>Suggest</span></button>
          <button data-m="settings"><i>⚙️</i><span>Sound</span></button>
          ${adm ? `<button data-m="admin"><i>🛠</i><span>Admin</span>${LifeSocial.newCount ? `<span class="badge">${LifeSocial.newCount}</span>` : ""}</button>` : ""}
        </div>
      </div>
      ${S.past.length || st ? `<div class="stats">${stat("lives lived", Math.max(S.lives, st ? st.lives : 0))}${stat("oldest", best("age"))}${stat("richest", big(best("worth")))}${stat("most followers", nf(best("fol")))}</div>` : ""}
      <p class="small muted" style="text-align:center;margin-top:14px">${home ? "✅ Logged in as <b>" + esc(home.me.name) + "</b>: every life you finish goes on the leaderboards." : Net.token() ? "Logged in. (Can’t reach the BAC server right now.)" : 'Not logged in. <a href="#" data-m="loginbox">Log in</a> to put your lives on the leaderboards (the same account as the other BAC games).'}<br>v${esc((typeof LIFE_CHANGELOG !== "undefined" && LIFE_CHANGELOG[0] && LIFE_CHANGELOG[0].v) || "1.0")} · <a href="index.html">All BAC games</a></p></div>`;
    if (window.BACStamps) BACStamps.refresh();
  }

  /* ---------- a new life ---------- */
  function newLife() {
    if (S.cur) {
      modal(`<h2>Start over?</h2><p><b>${esc(S.cur.s.name)}</b> (age ${S.cur.s.age}) will be gone for good. This life won’t get an obituary or count for anything.</p><div class="row end"><button data-x="1">Keep living</button><button class="bad" data-m="abandon">Start a new life</button></div>`, { kind: "confirm" });
      return;
    }
    modal(`<h2>👶 A new life</h2><p class="small muted" style="margin-top:0">What’s your name? Leave it empty for a random one. (Everything else is up to chance: where you’re born, your family, your looks… just kidding, there are no looks.)</p>
      <input id="nlname" maxlength="24" placeholder="A random name" style="width:100%" autocomplete="off">
      <p class="small ${Net.token() ? "ok-t" : "muted"}">${Net.token() ? "✅ You’re logged in, so this life will count for the leaderboards." : 'Not logged in, so this life won’t be on the leaderboards. <a href="#" data-m="loginbox">Log in</a>'}</p>
      <div class="small bad-t" id="nlmsg"></div><div class="row end"><button data-x="1">Cancel</button><button class="pri" data-m="born">👶 Be born</button></div>`, { kind: "newlife" });
    setTimeout(() => { const i = $("nlname"); if (i) i.focus(); }, 50);
  }
  async function born(b) {
    const name = (($("nlname") || {}).value || "").replace(/\s+/g, " ").trim().slice(0, 24), msg = $("nlmsg");
    b.disabled = true; if (msg) msg.textContent = "";
    let lid = null, seed = null;
    if (Net.token()) {
      const r = await Net.api("/life/start", { name, v: L.VERSION });
      if (r.ok) { lid = r.j.lid; seed = r.j.seed >>> 0; }
      else if (r.status === 422 || r.status === 429) { b.disabled = false; if (msg) msg.textContent = r.j.error || "Try a different name."; return; }
      else toast("Can’t reach the BAC server, so this life won’t be on the leaderboards.", 3500);
    }
    if (seed === null) seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const s = L.newLife(seed, { name });
    S.cur = { s, acts: [], lid, name, t0: Date.now() }; persist();
    Clips.reset(); Vox.reset(); closeModal();
    play(); Sfx.play("levelup");
  }

  /* ---------- the life screen ---------- */
  let shown = 0, asked = "", lastPick = -1;
  function play() {
    const c = S.cur; if (!c) { menu(); return; }
    if (c.s.dead) { endLife(); return; }
    show("life"); Music.scene("life");
    $("scr-life").innerHTML = `<div class="wrap"><header class="top lt"><a class="logo" href="index.html" title="All BAC games">BAC</a><div class="who"><b id="lname"></b><small id="lsub"></small></div><span class="sp"></span><span class="cash" id="lcash"></span><button data-l="settings" aria-label="Sound">⚙️</button><button data-m="menu" aria-label="Menu">🏠</button></header>
      <div class="feed" id="feed" aria-live="polite"></div><div class="bars" id="bars"></div><div class="minis" id="minis"></div>
      <nav class="dock"><button data-l="career">💼<span>Career</span></button><button data-l="people">👥<span>People</span></button><button class="age" data-l="age" id="agebtn">➕<span>Age</span></button><button data-l="do">⚡<span>Do</span><i class="en" id="enb"></i></button><button data-l="stuff">🏠<span>Stuff</span></button></nav></div>`;
    shown = 0; drawFeed(); drawStats();
    if (L.pending(c.s)) schedAsk(300);
  }
  // show the open question a moment later (whatever it is by then: it may already have been answered)
  function schedAsk(ms) { clearTimeout(schedAsk.t); schedAsk.t = setTimeout(() => { const c = S.cur; if (!c || c.s.dead || modalOpen("ask")) return; const q = L.pending(c.s); if (q) ask(q); }, ms); }
  const ageLabel = a => (a === 0 ? "Born" : "Age " + a);
  function lineHTML(l, isNew) {
    const cls = /^🏅/.test(l.t) ? " ach" : /^I passed away/.test(l.t) ? " end" : "";
    const pic = l.c ? face(l.c, "sm") : l.i ? `<img class="lim" src="${esc(l.i)}" alt="" loading="lazy" onerror="this.remove()">` : "";
    return `<div class="ln${cls}${isNew ? " new" : ""}">${pic}<span>${esc(l.t)}</span></div>`;
  }
  function drawFeed() {
    const f = $("feed"), log = S.cur.s.log; if (!f) return;
    if (shown === 0) {   // everything, grouped by age
      let h = "", a = -1;
      log.forEach(l => { if (l.a !== a) { if (a >= 0) h += "</div>"; a = l.a; h += `<div class="yr" data-a="${a}"><div class="yh">${ageLabel(a)}</div>`; } h += lineHTML(l); });
      f.innerHTML = h + (a >= 0 ? "</div>" : "");
    } else {
      for (let i = shown; i < log.length; i++) {
        const l = log[i]; let y = f.lastElementChild;
        if (!y || +y.dataset.a !== l.a) { y = document.createElement("div"); y.className = "yr"; y.dataset.a = l.a; y.innerHTML = `<div class="yh">${ageLabel(l.a)}</div>`; f.appendChild(y); }
        y.insertAdjacentHTML("beforeend", lineHTML(l, true));
      }
    }
    shown = log.length;
    requestAnimationFrame(() => { f.scrollTop = f.scrollHeight; });
  }
  function drawStats() {
    const s = S.cur.s; if (!$("lname")) return;
    $("lname").textContent = s.name;
    if (window.BACStamps && (BACStamps.xOn ? BACStamps.xOn("headset") : BACStamps.cross().headset)) $("lname").insertAdjacentHTML("beforeend", headset());
    const what = L.title(s) || (s.edu.uni ? "College: " + L.MAJ[s.edu.uni.m][0] : s.f.retired ? "Retired" : s.age < 5 ? (s.age < 2 ? "Baby" : "Toddler") : s.edu.lvl && s.edu.lvl < 4 ? ["", "Elementary school", "Middle school", "High school"][s.edu.lvl] : s.age >= 18 ? "No job" : "");
    $("lsub").textContent = "Age " + s.age + (what ? " · " + what : "") + (s.f.bac ? " · 🎙️ BAC" : "");
    const cash = $("lcash"); cash.textContent = big(s.money); cash.classList.toggle("neg", s.money < 0);
    const bar = (k, n, ico, off) => `<div class="bar ${k}${s[k] < 20 && !off ? " low" : ""}"${off ? ` title="${esc(off)}"` : ""}><div class="bl"><span>${ico} ${n}</span><b>${off ? "–" : s[k] + "%"}</b></div><div class="bt"><div class="bf" style="width:${off ? 0 : s[k]}%"></div></div></div>`;
    $("bars").innerHTML = bar("hap", "Happiness", "😊") + bar("hea", "Health", "❤️") + bar("sma", "Smarts", "🧠") + bar("com", "Commitment", "🎙️", s.f.bac ? "" : "Not in BAC yet");
    $("minis").innerHTML = `<span>📈 <b>${nf(s.fol)}</b> followers</span><span>💰 worth <b>${big(L.worth(s))}</b></span>${s.f.bac ? `<span>🤝 <b>${s.rel.filter(r => r.k === "bac").length}</b> caller friends</span>` : ""}`;
    const en = $("enb"); en.textContent = s.en; en.classList.toggle("zero", !s.en);
    $("agebtn").classList.toggle("ask", !!s.q.length);
    $("agebtn").querySelector("span").textContent = s.q.length ? "Answer" : "Age";
  }

  /* ---------- the other BAC games (shared/stamps.js). All of this is just for show and stays OUTSIDE the life:
     the life's choices and story are untouched, so the server still plays it again exactly the same. ---------- */
  // 🎧 the Call Keeper headset: a stamp from Keep the Call Alive (win a boss fight) unlocks it
  const headset = () => ` <span class="hset" title="Call Keeper headset (a Keep the Call Alive stamp unlocked it)">${BACStamps.icon("headset", "currentColor", 18)}</span>`;
  const dayHash = d => { let h = 7; for (let i = 0; i < d.length; i++) h = (h * 31 + d.charCodeAt(i)) >>> 0; return h; };
  function extras() {
    if (!window.BACStamps) return;
    const day = BACStamps.today(); let o = null; try { o = JSON.parse(LS.get("baclife-bagel") || "null"); } catch (e) {}
    if (!o || o.day !== day) o = { day, n: 0, at: 2 + dayHash(day) % 5 };   // 🥯 today's golden bagel rolls in after 2 to 6 years of aging up (any life)
    o.n++; LS.set("baclife-bagel", JSON.stringify(o));
    if (o.n >= o.at && !BACStamps.found("life") && !document.querySelector(".lbagel")) setTimeout(dropBagel, 700);
    else if (o.n % 6 === 4) newsLine();   // 📰 now and then, a real highlight from another BAC game
  }
  const lastYear = () => { const f = $("feed"); return f && (f.lastElementChild || f); };
  function dropBagel() {
    const y = lastYear(); if (!y || cur !== "life") return;
    const b = document.createElement("button"); b.className = "lbagel";
    b.innerHTML = `${BACStamps.icon("bagel", "#e0a21a", 40)}<span><b>A golden bagel rolled in!</b><small>Today’s BACLife golden bagel. Tap it!</small></span>`;
    b.onclick = () => { const r = b.getBoundingClientRect(); b.classList.add("got"); setTimeout(() => b.remove(), 300); BACStamps.bagel("life", { x: r.left + 30, y: r.top + r.height / 2 }); };
    y.appendChild(b); b.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  async function newsLine() {
    let shown = []; try { shown = JSON.parse(LS.get("baclife-news-shown") || "[]"); } catch (e) {}
    const it = (await BACStamps.news()).find(i => !shown.includes(i.id) && Date.now() - (i.at || 0) < 3 * 86400e3); if (!it || cur !== "life") return;
    shown.push(it.id); LS.set("baclife-news-shown", JSON.stringify(shown.slice(-80)));
    const y = lastYear(); if (y) y.insertAdjacentHTML("beforeend", `<div class="ln bnews new"><span>📰 <b>BAC News:</b> ${esc(it.text)}</span></div>`);
  }

  // do one thing in the life (every choice is saved, so the server can play the same life again)
  function doAct(a) {
    const c = S.cur; if (!c || c.s.dead) return false;
    const r = L.act(c.s, a);
    if (r.error) { toast(esc(r.error)); Sfx.play("bad"); return false; }
    c.acts.push(a); persist();
    cues(r.cues || [], a);
    drawFeed(); drawStats();
    if (a[0] === "age" && !c.s.dead) extras();
    if (c.s.dead) { closeModal(); setTimeout(endLife, 1600); return true; }
    if (L.pending(c.s)) { if (!modalOpen("ask")) closeModal(); schedAsk(a[0] === "age" ? 450 : 200); }
    return true;
  }
  function ageUp() {
    const c = S.cur; if (!c || c.s.dead) return;
    const p = L.pending(c.s); if (p) { ask(p); return; }
    doAct(["age"]);
  }

  /* ---------- questions ---------- */
  function ask(p) {
    const c = S.cur; if (!c || c.s.dead || cur !== "life") return;
    if (modalOpen() && !modalOpen("ask")) closeModal();
    const key = c.s.age + ":" + p.id + ":" + c.s.log.length;
    if (asked !== key) { asked = key; askCue(p); }
    const pic = p.img ? `<img class="evi${/\/bac-\d/.test(p.img) ? " wide" : ""}" src="${esc(p.img)}" alt="" onerror="this.nextElementSibling.hidden=false;this.remove()"><div class="eve" hidden>${p.e}</div>` : p.c ? `<div style="margin:6px 0 10px">${face(p.c, "lg")}</div>` : `<div class="eve">${p.e}</div>`;
    modal(`<div class="ev"><div class="age">${ageLabel(c.s.age)}</div>${pic}<p>${esc(p.t)}</p><div class="opts">${p.o.map(o => `<button class="${o.k === 0 && o.ok ? "pri" : ""}" data-pick="${o.k}" ${o.ok ? "" : "disabled"}>${o.c ? face(o.c, "sm") : ""}<span>${esc(o.l)}${o.why ? ` <small>(${esc(o.why)})</small>` : ""}</span></button>`).join("")}</div></div>`, { lock: true, kind: "ask" });
  }
  function askCue(p) {
    const f = S.cur.s.f;
    switch (p.id) {
      case "tim": Music.bonus("tim", 45); if (!Clips.play(f.tim ? "timup" : "timlab")) Vox.play("watching"); break;
      case "sonic": Clips.play("sonic"); break;
      case "spoonad": if (!Clips.play("hlspoon")) Clips.play("spoon"); break;
      case "glow": Clips.play("glow"); break;
      case "bacvid": if (p.x >= 1 && p.x <= 3) Clips.play("bac" + p.x); else Sfx.play("card"); break;
      case "firstcall": Clips.play("bac"); break;
      case "meet1": case "meet2": case "hershey": case "meetx": Music.bonus("cheer", 45, "a"); Sfx.play("card"); break;
      case "wac": Music.bonus("sad", 12); Sfx.play("card"); break;
      default: Sfx.play("card");
    }
  }
  // sounds, clips and voice lines for what just happened
  function cues(list, a) {
    const newAch = [];
    list.forEach(k => {
      if (k.startsWith("ach:")) { const id = k.slice(4); if (!allAch().includes(id)) newAch.push(id); return; }
      switch (k) {
        case "bac": Stamp("approved"); setTimeout(() => Clips.play("welcome"), 1200); break;
        case "timwin": Music.bonus("boss", 30, "a"); if (!Clips.play(lastPick === 0 ? "timwin" : "timbeat")) Vox.play("ohhh"); Sfx.play("win"); break;
        case "timlose": Vox.play("sofunny"); Sfx.play("bad"); break;
        case "nothing": Vox.play("nothing"); break;
        case "golden": Sfx.play("bagel"); Vox.play("heylook"); break;
        case "winter": case "bagel": Sfx.play("bagel"); break;
        case "wrath": Sfx.play("bad"); break;
        case "promo": Sfx.play("levelup"); Vox.play("hooray"); break;
        case "grad": Sfx.play("levelup"); Vox.play("wedidit"); break;
        case "job": case "cash": Sfx.play("cash"); break;
        case "buy": Sfx.play("buy"); break;
        case "mort": Sfx.play("buy"); Clips.play("guarantee"); break;
        case "viral": Sfx.play("win"); Vox.play("lookwhat"); break;
        case "wacleave": Vox.play("hooray"); break;
        case "meetup": Music.bonus("cheer", 35, "a"); break;
        case "day300": Clips.play("milestone"); break;
        case "anniv": Vox.play("committed"); break;
        case "illinois": Clips.play("illinois"); break;
        case "retire": Sfx.play("whoosh"); break;
        case "bad": Sfx.play("bad"); break;
        case "death": Music.scene("end"); if (!Clips.play("out", true)) Vox.play("sadnews", true); break;
      }
    });
    if (newAch.length) { Sfx.play("levelup"); newAch.forEach((id, i) => setTimeout(() => toast("🏅 New achievement: <b>" + esc(L.achName(id)) + "</b>", 2600), i * 2800)); }
    if (a[0] === "age" && !list.length) Sfx.play("turn");
  }

  /* ---------- the menus inside a life ---------- */
  const enLine = s => `<p class="enl">⚡ <b>${s.en}</b> energy left this year${s.en ? "" : ". Age up to get more"}.</p>`;
  const lastLines = (s, from) => s.log.slice(from).filter(l => !/^🏅/.test(l.t)).map(l => esc(l.t)).join("<br>");
  let panel = "", panelFrom = 0;
  function openPanel(k) { panel = k; panelFrom = S.cur.s.log.length; drawPanel(); }
  function drawPanel() {
    const c = S.cur; if (!c || !panel) return; const s = c.s;
    const last = lastLines(s, panelFrom), lastH = last ? `<div class="ntcq" style="font-style:normal">${last}</div>` : "";
    if (panel === "do") {
      modal(`<h2>⚡ Things to do</h2>${enLine(s)}${lastH}<div class="acts">${L.acts(s).map(a => `<button data-do="${a.id}" ${a.ok && s.en > 0 ? "" : "disabled"}><i>${a.e}</i><span><b>${esc(a.n)}</b><small>${esc(a.ok ? a.d : a.why)}</small></span></button>`).join("")}</div>`, { kind: "panel" });
    } else if (panel === "people") {
      const ps = L.people(s), fam = ps.filter(p => p.k !== "bac"), fr = ps.filter(p => p.k === "bac").sort((a, b) => b.cl - a.cl);
      const row = p => `<div class="li"><span>${p.k === "bac" ? face(p.c, "md") : famFace(p, "md")}</span><div class="grow"><b>${esc(p.n)}</b><small>${p.k === "mom" ? "Mom" : p.k === "dad" ? "Dad" : p.k === "sib" ? "Sibling" : "BAC friend"}${p.age !== undefined && !p.gone ? " · age " + p.age : ""}${p.gone ? " · retired to Florida" : ""}</small>${p.gone ? "" : `<div class="meter" title="How close you are"><i style="width:${p.cl}%;background:${p.cl < 30 ? "var(--bad)" : p.cl < 60 ? "var(--warn)" : "var(--ok)"}"></i></div>`}
        ${p.acts.length ? `<div class="row" style="margin-top:6px;gap:4px">${p.acts.map(x => `<button class="sm" data-rel="${p.i}" data-ra="${x.id}" ${s.en > 0 ? "" : "disabled"}>${esc(x.n)}</button>`).join("")}</div>` : ""}</div></div>`;
      modal(`<h2>👥 People</h2>${enLine(s)}${lastH}<div class="ghead">Family</div><div class="list">${fam.map(row).join("")}</div>
        <div class="ghead">BAC friends ${fr.length ? "(" + fr.length + ")" : ""}</div>${fr.length ? `<div class="list">${fr.map(row).join("")}</div>` : `<p class="small muted">${s.f.bac ? "Hop in the call to make some friends." : "Once you join BAC, the callers you meet show up here."}</p>`}`, { kind: "panel", wide: true });
    } else if (panel === "career") {
      const e = s.edu, j = s.job, J = L.jobs(s);
      let school = "";
      if (s.age < 5) school = '<p class="small muted">Too young for school.</p>';
      else if (e.lvl && e.lvl < 4) school = `<div class="li"><span style="font-size:26px">📚</span><div class="grow"><b>${["", "Elementary school", "Middle school", "High school"][e.lvl]}</b><small>Grades: ${grade(e.gr)} · study (⚡ Do) to raise them. Staying up in the call lowers them.</small><div class="meter"><i style="width:${Math.round(e.gr)}%"></i></div></div></div>`;
      if (e.uni) school += `<div class="li"><span style="font-size:26px">🎓</span><div class="grow"><b>College: ${esc(L.MAJ[e.uni.m][0])}</b><small>Year ${e.uni.y + 1} of ${L.MAJ[e.uni.m][1]} · grades ${grade(e.gr)} · ${money(14000)} a year</small><div class="meter"><i style="width:${Math.round(e.gr)}%"></i></div></div></div>`;
      if (e.hs || e.deg.length) school += `<p class="small">${e.hs ? "✔ High school diploma" : ""}${e.deg.length ? (e.hs ? " · " : "") + "🎓 " + e.deg.map(m => esc(L.MAJ[m][0])).join(", ") : ""}</p>`;
      const jobH = j ? `<div class="li job"><span class="je">${J.find(x => x.id === j.id).e}</span><div class="grow"><b>${esc(L.title(s))}</b><small>${money(L.payOf(s))} a year · ${j.yrs} year${j.yrs === 1 ? "" : "s"} in this role · step ${j.lvl + 1} of 5</small><div class="meter" title="Performance"><i style="width:${j.perf}%"></i></div><small>Performance (good grades and happiness help; 💪 Work hard to push for a promotion)</small></div></div>
        <div class="row" style="margin-top:8px"><button data-do="work" ${s.en > 0 ? "" : "disabled"}>💪 Work hard</button><button class="ghost" data-m="quit">Quit</button></div>` : s.f.retired ? '<p>🏖️ Retired, with a pension of ₵18,000 a year.</p>' : `<p class="small muted">${s.age < 16 ? "You can get a job at 16." : "No job right now."}</p>`;
      modal(`<h2>💼 School and work</h2>${enLine(s)}${lastH}${school}<div class="ghead">Your job</div>${jobH}
        <div class="ghead">Jobs</div><p class="small muted" style="margin-top:0">Applying uses 1 energy. You might not get it.</p><div class="list">${J.map(x => `<div class="li job"><span class="je">${x.e}</span><div class="grow"><b>${esc(x.n)}</b><small>Up to ${esc(x.top)} · from ${money(x.pay)} a year${x.ok ? "" : " · needs: " + esc(x.need)}</small></div>${x.cur ? '<span class="small ok-t">Your job</span>' : `<button class="sm ${x.ok ? "pri" : ""}" data-job="${x.id}" ${x.ok && s.en > 0 ? "" : "disabled"}>Apply</button>`}</div>`).join("")}</div>`, { kind: "panel", wide: true });
    } else if (panel === "stuff") {
      const sh = L.shop(s), own = sh.filter(x => x.own), buy = sh.filter(x => !x.own);
      const pic = x => (x.img ? `<img class="shopi" src="${esc(x.img)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=shopi>${x.e}</span>'">` : `<span class="shopi">${x.e}</span>`);
      modal(`<h2>🏠 Stuff</h2><p class="enl">💰 <b>${money(s.money)}</b>${s.age < 18 ? " · Buying things doesn’t use energy. (Under 18, your parents pay for doctor visits and meetups, but not for stuff.)" : " · Buying things doesn’t use energy."}</p>${lastH}
        ${own.length ? `<div class="ghead">Yours</div><div class="list">${own.map(x => `<div class="li">${pic(x)}<div class="grow"><b>${esc(x.n)}</b><small>${esc(x.d)}</small></div><button class="sm" data-sell="${x.id}">Sell ${money(x.v)}</button></div>`).join("")}</div>` : ""}
        <div class="ghead">Shop</div><div class="list">${buy.map(x => `<div class="li">${pic(x)}<div class="grow"><b>${esc(x.n)}</b><small>${esc(x.d)}${s.age < x.age ? " · age " + x.age + "+" : ""}</small></div><button class="sm ${x.ok ? "pri" : ""}" data-buy="${x.id}" ${x.ok ? "" : "disabled"}>${big(x.p)}</button></div>`).join("")}</div>`, { kind: "panel", wide: true });
    }
  }
  function panelAct(a) {
    const before = S.cur.s.log.length;
    if (!doAct(a)) return;
    if (S.cur && !S.cur.s.dead && !S.cur.s.q.length && panel) { if (before === S.cur.s.log.length) panelFrom = before; drawPanel(); }
    else panel = "";
  }

  /* ---------- the end of a life ---------- */
  function endLife() {
    const c = S.cur; if (!c) return;
    const s = c.s, sum = s.sum || L.summary(s);
    const newAch = s.ach.filter(id => !allAch().includes(id));
    S.ach = [...new Set([...S.ach, ...s.ach])]; S.lives++;
    const p = { t: Date.now(), sum, story: s.log, ranked: c.lid ? 0 : -1, out: !Net.token() };
    S.past.unshift(p); S.past = S.past.slice(0, 40); S.past.forEach((x, i) => { if (i >= 8) delete x.story; });
    if (c.lid) S.pend.push({ lid: c.lid, name: c.name, acts: c.acts, t: p.t });
    S.cur = null; panel = ""; closeModal(); persistPast(); persist();
    showEnd(p, newAch);
    flush();
  }
  function rankHTML(p) {
    if (p.ranked === 1) return `✅ <b>On the leaderboards!</b>${(p.pb || []).length ? "<br>🎉 New personal best: " + p.pb.map(k => ({ worth: "richest life", age: "longest life", fol: "most followers" })[k]).join(", ") + "!" : ""}`;
    if (p.ranked === 0) return '<span class="spin"></span> Checking this life with the BAC server…';
    if (p.ranked === -2) return `⚠️ The server couldn’t check this life (${esc(p.err || "it didn’t match")}), so it isn’t on the leaderboards.`;
    return Net.token() ? "📵 Not on the leaderboards: this life started while you were logged out, or while the server couldn’t be reached." : '📵 Not on the leaderboards. <a href="#" data-m="loginbox">Log in</a> (the same BAC account as the other games) and the lives you start after that will count.';
  }
  let endShown = 0;
  function showEnd(p, newAch) {
    show("end"); endShown = p.t; Music.scene("end");
    const s = p.sum, rb = L.ribbon(s.ribbon), mine = s.ach || [];
    $("scr-end").innerHTML = `<div class="wrap">${head("BACLife", "Rest in peace")}
      <div class="tomb"><div class="stone">🪦</div><h1>${esc(s.name)}${window.BACStamps && (BACStamps.xOn ? BACStamps.xOn("headset") : BACStamps.cross().headset) ? headset() : ""}</h1><div class="yrs">Age 0 – ${s.age} · born in ${esc(s.place)}</div><div class="cause">Passed away from ${esc(s.cause)}.</div>
        <div class="ribbon"><i>${rb.e}</i><div><b>${esc(rb.n)}</b>${rb.d ? `<small>${esc(rb.d)}</small>` : ""}</div></div></div>
      <div class="stats">${stat("net worth", big(s.worth))}${stat("followers", nf(s.fol))}${stat("years in BAC", s.joined ? s.bac : "never joined")}${stat("Timrek beaten", s.tim)}${stat("bagels", s.bagels)}${stat("videos", s.vids)}${stat("caller friends", s.friends)}${stat("meetups", s.meetups + " of 3")}${s.deg.length ? stat("degrees", s.deg.length) : ""}${s.job ? stat("last job", esc(s.job)) : ""}${s.smp ? stat("their server", esc(s.smp)) : ""}</div>
      <div class="card" style="margin-top:12px" id="erank">${rankHTML(p)}</div>
      ${mine.length ? `<div class="card" style="margin-top:12px"><h2 style="font-size:17px;margin-bottom:8px">🏅 Achievements in this life${newAch.length ? ` <span class="small warn-t">(${newAch.length} new!)</span>` : ""}</h2><div class="achs">${mine.map(id => achHTML(id, true, newAch.includes(id))).join("")}</div></div>` : ""}
      <div class="big-btn-row"><button class="pri big" data-m="new">👶 Live another life</button><button data-m="story" data-t="${p.t}">📖 Read their whole story</button><button data-m="menu">🏠 Menu</button></div></div>`;
    if (newAch.length) setTimeout(() => Sfx.play("levelup"), 700);
  }
  // finished lives that still need checking by the server (kept until the server answers, so a bad connection loses nothing)
  let flushing = false;
  async function flush() {
    if (flushing || !S.pend.length || !Net.token()) return; flushing = true;
    for (const x of S.pend.slice()) {
      const r = await Net.api("/life/end", { lid: x.lid, acts: x.acts, v: L.VERSION });
      if (r.status === 0 || r.status >= 500 || r.status === 429) break;   // try again later
      S.pend = S.pend.filter(y => y !== x);
      const p = S.past.find(y => y.t === x.t);
      if (p) { if (r.ok) { p.ranked = 1; p.pb = r.j.pb || []; } else { p.ranked = -2; p.err = r.j.error || "error " + r.status; } persistPast(); }
      if (r.ok && r.j.stats && home) home.stats = r.j.stats;
      if (r.ok && window.BACStamps) setTimeout(() => BACStamps.check(true), 1200);   // a checked life can earn stamps
      persist();
      if (p && cur === "end" && endShown === p.t && $("erank")) $("erank").innerHTML = rankHTML(p);
    }
    flushing = false;
  }

  /* ---------- achievements, past lives, stories ---------- */
  const ACH_E = { first: "🪦", bac: "🎙️", committed: "💯", tos: "📜", wac: "🚪", vg: "☕", hp: "🎢", meetups: "🎟️", ironman: "🦾", barber: "💈", sonic: "🍔", spoon: "🥄", illinois: "🌽", cape: "🧣", top7: "7️⃣", ravers: "🦈", skyblock: "🏝️", bacoffs: "🐢", harpy: "🚂", smp: "🧱", bzb: "🦓", slimy: "🃏", molecular: "🧬", golden: "🥯", timrek: "⚔️", timrek3: "😈", viral: "🔥", famous: "🌟", millionaire: "💰", degree: "🎓", boss: "👔", mortimer: "🏡", friends10: "🤝", day300: "🎉", century: "🎂" };
  function achHTML(id, got, isNew) { const a = L.ACH.find(x => x[0] === id); if (!a) return ""; return `<div class="achi${got ? "" : " off"}${isNew ? " new" : ""}"><i>${ACH_E[id] || "🏅"}</i><div><b>${esc(a[1])}</b><small>${esc(a[2])}</small></div></div>`; }
  function achModal() {
    const got = allAch();
    modal(`<h2>🏅 Achievements</h2><p class="small muted" style="margin-top:0">${got.length} of ${L.ACH.length}. They stay on your ${home ? "account" : "device (log in to keep them on your account)"} across lives.</p><div class="achs">${L.ACH.map(a => achHTML(a[0], got.includes(a[0]))).join("")}</div>`, { wide: true, kind: "ach" });
  }
  function pastModal() {
    modal(`<h2>🪦 Past lives</h2>${S.past.length ? `<div class="list">${S.past.map(p => { const s = p.sum, rb = L.ribbon(s.ribbon); return `<div class="li tap" data-m="story" data-t="${p.t}"><span style="font-size:26px">${rb.e}</span><div class="grow"><b>${esc(s.name)}</b><small>0–${s.age} · ${esc(rb.n)} · ${big(s.worth)} · ${nf(s.fol)} followers${p.ranked === 1 ? " · 🏆 ranked" : ""}</small></div></div>`; }).join("")}</div><p class="small muted">The 8 newest keep their whole story on this device.</p>` : '<p class="muted">No lives yet. Go live one!</p>'}`, { wide: true, kind: "past" });
  }
  function storyModal(t) {
    const p = S.past.find(x => x.t === +t); if (!p) return;
    let h = "", a = -1;
    (p.story || []).forEach(l => { if (l.a !== a) { if (a >= 0) h += "</div>"; a = l.a; h += `<div class="yr"><div class="yh">${ageLabel(a)}</div>`; } h += lineHTML(l); });
    modal(`<h2>📖 ${esc(p.sum.name)}</h2><p class="small muted" style="margin-top:0">0–${p.sum.age} · ${esc(L.ribbon(p.sum.ribbon).n)}</p>${p.story ? `<div class="story">${h}${a >= 0 ? "</div>" : ""}</div>` : '<p class="muted">Only the 8 newest lives keep their whole story.</p>'}`, { wide: true, kind: "story" });
  }

  /* ---------- leaderboards ---------- */
  let lbKind = "worth";
  const LB = {
    worth: ["💰 Richest", r => big(r.v), r => (r.ln ? r.ln + " · " : "") + "net worth at the end"],
    age: ["🎂 Oldest", r => r.v + " yrs", r => (r.ln ? r.ln + " · " : "") + "lived to " + r.v],
    fol: ["🌟 Followers", r => nf(r.v), r => (r.ln ? r.ln + " · " : "") + "most followers in one life"],
    ach: ["🏅 Achievements", r => "🏅 " + r.v, r => r.lives + " li" + (r.lives === 1 ? "fe" : "ves") + " lived"],
    lives: ["🪦 Most lives", r => r.v, r => "oldest " + r.age + " · " + r.nach + " achievements"],
  };
  async function board() {
    show("board"); Music.scene("lboard");
    $("scr-board").innerHTML = `<div class="wrap">${head("Leaderboards", "Lives finished while logged in. Tap a player to see their page.")}<div class="card"><nav class="tabs">${Object.keys(LB).map(k => `<button data-m="lbk" data-v="${k}" class="${k === lbKind ? "on" : ""}">${LB[k][0]}</button>`).join("")}</nav><div id="lbl"><span class="spin"></span></div></div></div>`;
    const r = await Net.api("/life/board?kind=" + lbKind);
    if (cur !== "board") return;
    const rows = r.ok ? r.j.rows : null, k = LB[lbKind], rb = id => (id ? L.ribbon(id).e + " " : "");
    $("lbl").innerHTML = !rows ? '<p class="muted">Can’t load the leaderboard right now.</p>' : !rows.length ? '<p class="muted">Nobody yet! Log in and finish a life to be first.</p>' :
      `<div class="list">${rows.map((x, i) => `<div class="li tap" data-m="who" data-id="${esc(x.id)}"><b style="width:26px">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</b><span class="av md" style="background:#444">${x.avatar ? `<img src="${esc(x.avatar)}" alt="" onerror="this.remove()">` : esc((x.name || "?")[0])}</span><div class="grow"><b>${esc(x.name)}</b><small>${rb(x.rb)}${esc(k[2](x))}</small></div><b>${esc(k[1](x))}</b></div>`).join("")}</div>`;
  }

  /* ---------- What's new, help, settings ---------- */
  function news() {
    const seen = +LS.get(NEWS_KEY) || 0, list = typeof LIFE_CHANGELOG !== "undefined" ? LIFE_CHANGELOG : [];
    modal(`<h2>📰 What’s new in BACLife</h2><div class="news">${list.map(u => `<div class="nu"><div class="nh"><b>${esc(u.title)}</b>${u.n > seen ? ' <span class="badge" style="position:static;display:inline-block">NEW</span>' : ""}<span class="muted small"> v${esc(u.v)} · ${esc(u.date)}</span></div><ul>${u.items.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`).join("") || '<p class="muted">Nothing yet.</p>'}</div><p class="small muted">Keep the Call Alive and BACopoly have their own update notes.</p>`, { wide: true, kind: "news" });
    LS.set(NEWS_KEY, String(newsTop()));
    if (cur === "menu") document.querySelectorAll('[data-m="news"] .badge').forEach(b => b.remove());
  }
  function help() {
    modal(`<h2>❓ How to play</h2><div class="help"><p>You live one life, from birth to the end, one year at a time. It’s BitLife, but everything is BAC.</p><ul>
      <li><b>➕ Age</b>: a year goes by. Things happen every year: school, Minecraft, the invite to BAC, the call, meetups, Timrek… When life asks you something, pick an answer.</li>
      <li><b>⚡ Do</b>: you get a few energy every year (3 as a kid, 5 as an adult). Spend it on things: hop in the call, play Minecraft, make videos, study, work out, get a bagel, go to a meetup… Doing the same thing over and over in one year helps less.</li>
      <li><b>💼 School and work</b>: good grades get you through school (study!). After high school, pick a college major or go straight to work. Jobs have 5 steps; good performance gets you promoted.</li>
      <li><b>👥 People</b>: your family and the callers you become friends with. Spend time with them so you stay close.</li>
      <li><b>🏠 Stuff</b>: things to buy, from a Handle-less Spoon to Mortimer’s House. A home means no rent.</li></ul>
      <p><b>Your stats:</b> 😊 Happiness, ❤️ Health (keep it up to live longer), 🧠 Smarts (school and jobs) and 🎙️ Commitment (how into BAC you are: calls and meetups keep it up). 📈 Followers come from videos. Net worth is your money plus what you own.</p>
      <p><b>The end:</b> every life ends with an obituary and a ribbon that sums it up. 🏅 Achievements stay with you across lives.</p>
      <p><b>Leaderboards:</b> log in with your BAC account (the same one as the other games). When a life ends, the BAC server plays the same life again with your choices to check it, then puts it on the leaderboards.</p>
      <p class="small muted">BACLife is family-friendly: there’s no dating, and the callers are always your friends. It’s its own game: nothing carries over to or from Keep the Call Alive or BACopoly.</p></div>`, { wide: true, kind: "help" });
  }
  function settings() {
    const sl = (k, n) => `<div class="opt"><label>${n}</label><input type="range" min="0" max="100" value="${PSet[k]}" data-sv="${k}"><output>${PSet[k]}%</output></div>`;
    modal(`<h2>⚙️ Sound</h2>${sl("music", "Music")}${sl("sfx", "Sound effects")}${sl("clips", "Video clips")}
      <div class="opt"><label for="s-clips">Play clips from the BAC videos<small>Short moments on big life events</small></label><input type="checkbox" id="s-clips" data-sc="clipsOn" ${PSet.clipsOn ? "checked" : ""}></div>
      <div class="opt"><label for="s-vox">Voice lines from the BAC videos<small>“Hey look!”, “Hooray”… (uses the sound effects volume)</small></label><input type="checkbox" id="s-vox" data-sc="vox" ${PSet.vox ? "checked" : ""}></div>
      <p class="small muted">${Music.now() ? "♪ " + esc(Music.now()) : "Music plays from the same files as the other BAC games."}</p>
      ${Net.token() ? '<button class="ghost sm" data-m="logout">Log out on this device (every BAC game)</button>' : ""}`, { kind: "settings" });
  }
  document.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.sv; if (!k) return; PSet[k] = +e.target.value; e.target.nextElementSibling.textContent = PSet[k] + "%"; PSet.save(); Music.vol(); Clips.vol(); });
  document.addEventListener("change", e => { const t = e.target; if (t.dataset && t.dataset.sc) { PSet[t.dataset.sc] = t.checked ? 1 : 0; PSet.save(); Clips.vol(); } });

  /* ---------- every button ---------- */
  document.addEventListener("click", async e => {
    if (e.target.closest("[data-x]")) { closeModal(); panel = ""; Sfx.play("click"); return; }
    const pk = e.target.closest("[data-pick]");
    if (pk && !pk.disabled) { lastPick = +pk.dataset.pick; closeModal("ask"); doAct(["pick", lastPick]); return; }
    const d = e.target.closest("[data-do]"); if (d && !d.disabled) { panelAct(["do", d.dataset.do]); return; }
    const rl = e.target.closest("[data-rel]"); if (rl && !rl.disabled) { panelAct(["rel", +rl.dataset.rel, rl.dataset.ra]); return; }
    const jb = e.target.closest("[data-job]"); if (jb && !jb.disabled) { panelAct(["job", jb.dataset.job]); return; }
    const by = e.target.closest("[data-buy]"); if (by && !by.disabled) { panelAct(["buy", by.dataset.buy]); return; }
    const sl = e.target.closest("[data-sell]"); if (sl && !sl.disabled) { panelAct(["sell", sl.dataset.sell]); return; }
    const l = e.target.closest("[data-l]");
    if (l) {
      Sfx.play("click");
      const k = l.dataset.l;
      if (k === "age") ageUp(); else if (k === "settings") settings(); else openPanel(k);
      return;
    }
    const b = e.target.closest("[data-m]"); if (!b || b.disabled) return;
    if (b.tagName === "A") e.preventDefault();
    const m = b.dataset.m; Sfx.play("click");
    if (m === "menu") { closeModal(); panel = ""; menu(); }
    else if (m === "cont") play();
    else if (m === "new") newLife();
    else if (m === "abandon") { S.cur = null; persist(); closeModal(); newLife(); }
    else if (m === "born") born(b);
    else if (m === "quit") panelAct(["quit"]);
    else if (m === "board") board();
    else if (m === "lbk") { lbKind = b.dataset.v; board(); }
    else if (m === "who") { if (window.BACSocial) BACSocial.profile(b.dataset.id); }
    else if (m === "ach") achModal();
    else if (m === "past") pastModal();
    else if (m === "story") storyModal(b.dataset.t);
    else if (m === "friends") { if (window.BACSocial) BACSocial.open(home && home.freq ? "req" : "friends"); }
    else if (m === "stamps") { if (window.BACStamps) BACStamps.open("life"); }
    else if (m === "news") news();
    else if (m === "help") help();
    else if (m === "settings") settings();
    else if (m === "suggest") LifeSocial.suggest();
    else if (m === "admin") LifeSocial.admin();
    else if (m === "loginbox") loginModal();
    else if (m === "login") Net.login(b.dataset.p);
    else if (m === "pw") { pwMode = b.dataset.v; loginModal(); setTimeout(() => { const u = $("pwu"); if (u) u.focus(); }, 30); }
    else if (m === "pwgo") { const msg = $("pwmsg"); b.disabled = true; msg.textContent = "Working…"; const err = await Net.pwLogin(pwMode, $("pwu").value.trim(), $("pwp").value); b.disabled = false; if (err) { msg.textContent = err; return; } pwMode = ""; closeModal(); toast("✔ Logged in."); await loadHome(); flush(); if (cur === "menu") menu(); }
    else if (m === "logout") { await Net.logout(); home = null; closeModal(); toast("Logged out."); if (cur === "menu") menu(); }
  });
  addEventListener("keydown", e => {   // Space or Enter ages up (when nothing else is open)
    if (cur !== "life" || modalOpen() || e.repeat || (window.BACSocial && BACSocial.isOpen())) return;
    if ((e.key === " " || e.key === "Enter") && !/INPUT|TEXTAREA|BUTTON|SELECT/.test((document.activeElement || {}).tagName || "")) { e.preventDefault(); ageUp(); }
  });

  /* ---------- "A new version is out": like the other games, read the newest number in life/changelog.js every minute ---------- */
  let stale = 0, lastCheck = 0;
  async function versionCheck() {
    if (stale || document.hidden || Date.now() - lastCheck < 30000) return; lastCheck = Date.now();
    try {
      const r = await fetch("life/changelog.js?_=" + Date.now(), { cache: "no-store" }); if (!r.ok) return;
      const m = (await r.text()).match(/LIFE_CHANGELOG\s*=\s*\[\s*\{\s*n\s*:\s*(\d+)/);
      if (m && +m[1] > newsTop()) showStale();
    } catch (e) {}
  }
  function showStale() {
    stale = Date.now();
    const b = document.createElement("button"); b.className = "newver"; b.textContent = "✨ A new version of BACLife is out. Tap to update (your life is saved).";
    b.onclick = async () => {
      b.textContent = "Updating…"; b.disabled = true;
      const urls = [location.pathname, ...[...document.querySelectorAll("script[src], link[rel=stylesheet][href]")].map(x => x.getAttribute("src") || x.getAttribute("href"))].filter(u => u && !/^([a-z]+:)?\/\//i.test(u));
      try { await Promise.race([Promise.all(urls.map(u => fetch(u, { cache: "reload" }).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
      location.reload();
    };
    document.body.appendChild(b);
    setInterval(() => { if (!b.disabled && cur !== "life" && !modalOpen() && Date.now() - stale > 5 * 60 * 1000) b.onclick(); }, 5000);
  }
  setTimeout(versionCheck, 15000); setInterval(versionCheck, 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { setTimeout(versionCheck, 1500); flush(); } });

  /* ---------- start-up ---------- */
  async function boot() {
    Music.scenes({ lmenu: { pl: ["story", "sky", "best", "terry"] }, life: { pl: ["best", "sky", "moon", "monk", "terry", "story", "fire", "danse"] }, end: { k: "sad" }, lboard: { k: "boss" } });
    if (LS.get(NEWS_KEY) === null && !LS.get(KEY)) LS.set(NEWS_KEY, String(newsTop()));   // brand-new players have nothing to catch up on
    const n = Net.note();
    if (n === "ok") toast("✔ Logged in."); else if (n) toast(esc(n), 4000);
    if (S.cur && S.cur.s.dead) { endLife(); } else menu();
    if (Net.token()) { await loadHome(); if (cur === "menu" && !modalOpen()) menu(); flush(); }
    if (window.BACSocial) BACSocial.init({ game: "life", playHint: "", onChange: k => { if (home) { home.freq = k; if (cur === "menu" && !modalOpen()) menu(); } } });
  }
  return { boot, menu, isLiving: () => cur === "life", isMenu: () => cur === "menu", modalOpen, modal, closeModal, toast, esc, $ };
})();

/* ==========================================================================
   💡 suggestions, the replies to them, and the 🛠 admin panel: the same as the other BAC games (tagged as BACLife)
   ========================================================================== */
const LifeSocial = (() => {
  const { modal, closeModal, modalOpen, toast, esc, $ } = Life;
  let kind = "idea";
  function suggest() {
    if (!Net.token()) { modal(`<h2>💡 Suggest something</h2><p>Log in first (from the menu), so we know who it’s from and can answer you.</p><div class="row end"><button data-x="1">OK</button></div>`); return; }
    modal(`<h2>💡 Suggest something</h2><p class="small muted" style="margin-top:0">An idea, a bug, anything about BACLife. When it’s answered you’ll get a pop-up here.</p>
      <span class="seg">${[["idea", "💡 Idea"], ["bug", "🐛 Bug"], ["other", "💬 Other"]].map(([k, n]) => `<button data-sgk="${k}" class="${kind === k ? "on" : ""}">${n}</button>`).join("")}</span>
      <textarea id="sgt" maxlength="1000" rows="5" placeholder="What should BACLife have, or what went wrong?" style="width:100%;margin-top:10px"></textarea>
      <div class="row" style="margin-top:8px"><span class="small muted" id="sgn">0 / 1000</span><span style="flex:1"></span><button data-x="1">Cancel</button><button class="pri" data-sg="send">Send</button></div><div class="small" id="sgm" style="margin-top:6px"></div>`, { kind: "suggest" });
  }
  async function send(b) {
    const t = ($("sgt").value || "").trim(), m = $("sgm");
    if (t.length < 5) { m.innerHTML = '<span class="bad-t">Write at least a few words.</span>'; return; }
    b.disabled = true; m.textContent = "Sending…";
    const r = await Net.api("/suggest", { text: t, kind, game: "life" });
    b.disabled = false;
    if (!r.ok) { m.innerHTML = `<span class="bad-t">${esc(r.j.error || "That didn’t send. Try again in a minute.")}</span>`; return; }
    modal(`<h2>💡 Thank you!</h2><p>${r.j.dup ? "Someone already suggested exactly that today, so it’s on the list." : "Got it. You’ll get a pop-up here in BACLife when it’s answered."}</p><div class="row end"><button class="pri" data-x="1">OK</button></div>`);
  }
  // the replies: shown once, on the menus (never in the middle of a question)
  const ICON = { fixed: "🔧", added: "🎉", thanks: "👀", declined: "💬", custom: "💬" };
  let queue = [], showing = null, checking = false;
  async function check() {
    if (checking || !Net.token()) return; checking = true;
    const r = await Net.api("/notices?v=0&game=life");
    if (r.ok) (r.j.notices || []).forEach(n => { if (!queue.some(q => q.id === n.id) && !(showing && showing.id === n.id)) queue.push(n); });
    checking = false; next();
  }
  function next() {
    if (showing || !queue.length || modalOpen() || Life.isLiving() || (window.BACSocial && BACSocial.isOpen())) return;
    const n = showing = queue.shift();
    modal(`<div style="text-align:center"><div style="font-size:42px">${ICON[n.kind] || "💬"}</div><h2>${n.kind === "fixed" ? "Your report was fixed!" : n.kind === "added" ? "Your idea was added!" : n.kind === "thanks" ? "We saw your suggestion" : n.kind === "declined" ? "About your suggestion" : "A reply to your suggestion"}</h2>
      ${n.quote ? `<blockquote class="ntcq">“${esc(n.quote)}”</blockquote>` : ""}<p>${esc(n.msg)}</p><div class="small muted">${n.sug ? "Suggestion #" + n.sug : ""}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="pri" data-sg="seen">OK</button></div></div>`, { kind: "notice", lock: true });
  }
  function seen() { const n = showing; showing = null; closeModal(); if (n) Net.api("/notices/seen", { ids: [n.id] }); setTimeout(next, 400); }
  setTimeout(check, 3000); setInterval(next, 2500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });

  // 🛠 admin: 👥 Players at the top, then every suggestion from every BAC game, with the reply buttons
  let newCount = 0, adminOn = false, showHidden = false;
  async function pending() { if (!adminOn) return 0; const r = await Net.api("/admin/suggestions"); newCount = r.ok ? r.j.suggestions.filter(x => !x.sent.length).length : newCount; return newCount; }
  const GAME = { poly: "🎲 BACopoly", life: "🧬 BACLife", mon: "🐾 BACemon", ktca: "📞 Keep the Call Alive", bb: "BetterBAC" };
  const verOf = n => { const e = typeof LIFE_CHANGELOG !== "undefined" ? LIFE_CHANGELOG.find(c => c.n === n) : null; return e ? "v" + e.v : n ? "?" + n : "version unknown"; };
  const when = t => { if (!t) return "never"; const s = Math.max(0, (Date.now() - t) / 1000); return s < 90 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 172800 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago"; };
  async function admin() {
    modal(`<h2>🛠 Admin</h2><div class="row" style="justify-content:center;margin:2px 0 8px"><button data-ad="players">👥 Players</button><button data-ad="news">📰 BAC News</button></div>
      <p class="small muted" style="margin:0 0 6px">Every suggestion from every BAC game. Tap a button to send that player a pop-up the next time they open that game (it quotes their suggestion). ✔ = already sent. <b>Hide</b> just removes it from this list.</p>
      <label class="small"><input type="checkbox" data-ad="hidden" ${showHidden ? "checked" : ""}> Show hidden</label><div id="adl" style="margin-top:8px"><span class="spin"></span></div>`, { wide: true, kind: "admin" });
    const r = await Net.api("/admin/suggestions" + (showHidden ? "?hidden=1" : ""));
    const el = $("adl"); if (!el) return;
    if (!r.ok) { el.textContent = "Couldn’t load: " + (r.j.error || "error"); return; }
    el.innerHTML = r.j.suggestions.map(s => `<div class="adr" data-s="${s.id}"><div class="small">${s.sent.length ? "" : '<span class="badge" style="position:static;display:inline-block">NEW</span> '}<b>#${s.id}</b> · ${GAME[s.game] || GAME.ktca} · ${esc(s.name || "?")} · ${esc(s.kind || "")} · ${new Date(s.created).toLocaleDateString()}</div>
      <div style="margin:4px 0;white-space:pre-wrap">${esc(s.text)}</div><div class="row">${["fixed", "added", "thanks", "declined"].map(k => `<button class="sm" data-adk="${k}">${s.sent.includes(k) ? "✔ " : ""}${{ fixed: "Fixed", added: "Added", thanks: "Seen", declined: "Decline" }[k]}</button>`).join("")}<button class="sm" data-adk="custom">${s.sent.includes("custom") ? "✔ " : ""}Reply…</button><button class="sm ghost" data-adk="hide">${s.hidden ? "Unhide" : "Hide"}</button></div></div>`).join("") || '<p class="muted">No suggestions yet.</p>';
  }
  async function players() {
    modal(`<h2>👥 Players</h2><p class="small muted" style="margin-top:0">Who opened BACLife while logged in, newest first, with the version they had and their lives. (Players without an account don’t show up.)</p><div id="adp"><span class="spin"></span></div><div class="row end" style="margin-top:10px"><button data-ad="back">← Suggestions</button></div>`, { wide: true, kind: "admin" });
    const r = await Net.api("/admin/players?game=life"), el = $("adp"); if (!el) return;
    if (!r.ok) { el.textContent = "Couldn’t load: " + (r.j.error || "error"); return; }
    const top = typeof LIFE_CHANGELOG !== "undefined" ? LIFE_CHANGELOG[0].n : 0;
    el.innerHTML = `<p class="small"><b>${r.j.total}</b> players · ${r.j.players.filter(p => p.last && Date.now() - p.last < 864e5).length} in the last 24 hours</p><div class="list">` + r.j.players.map(p => `<div class="li"><div class="grow"><b>${esc(p.name || "?")}</b>${p.discord ? ` <span class="small muted">(@${esc(p.discord)})</span>` : ""}${p.banned ? " 🚫" : ""}<small>opened ${when(p.last)}${p.cv ? ` · <b style="${p.cv < top ? "color:var(--warn)" : ""}">${verOf(p.cv)}</b>${p.cv < top ? " (behind)" : ""}` : ""} · ${p.lives} li${p.lives === 1 ? "fe" : "ves"}${p.lives ? ", oldest " + p.age + ", " + p.nach + " achievements" : ""}</small></div></div>`).join("") + "</div>";
  }
  document.addEventListener("click", async e => {
    const k = e.target.closest("[data-sgk]"); if (k) { kind = k.dataset.sgk; document.querySelectorAll("[data-sgk]").forEach(b => b.classList.toggle("on", b === k)); return; }
    const g = e.target.closest("[data-sg]");
    if (g) { if (g.dataset.sg === "send") send(g); if (g.dataset.sg === "seen") seen(); return; }
    const a = e.target.closest("[data-ad]");
    if (a && a.tagName === "BUTTON") { if (a.dataset.ad === "players") players(); if (a.dataset.ad === "back") admin(); if (a.dataset.ad === "news" && window.BACStamps) { closeModal(); BACStamps.open("admin"); } return; }
    const ak = e.target.closest("[data-adk]"); if (!ak) return;
    const row = ak.closest("[data-s]"), id = +row.dataset.s, kk = ak.dataset.adk;
    if (kk === "hide") {
      ak.disabled = true; const un = ak.textContent === "Unhide", r = await Net.api("/admin/hide", { suggestion: id, hidden: !un });
      if (!r.ok) { ak.textContent = "⚠ " + (r.j.error || "error"); ak.disabled = false; return; }
      if (showHidden) { ak.textContent = un ? "Hide" : "Unhide"; ak.disabled = false; } else row.remove();
      pending(); return;
    }
    let note = ""; if (kk === "custom") { note = (prompt("Reply to show this player (they see it with their suggestion quoted):") || "").trim(); if (!note) return; }
    ak.disabled = true;
    const r = await Net.api("/admin/notice", { suggestion: id, status: kk, note });
    if (r.ok) { ak.textContent = r.j.already ? "✔ already sent" : "✔ sent"; const nb = row.querySelector(".badge"); if (nb) nb.remove(); pending(); } else { ak.textContent = "⚠ " + (r.j.error || "error"); ak.disabled = false; }
  });
  document.addEventListener("input", e => { if (e.target.id === "sgt") { const n = $("sgn"); if (n) n.textContent = e.target.value.length + " / 1000"; } });
  document.addEventListener("change", e => { if (e.target.dataset && e.target.dataset.ad === "hidden") { showHidden = e.target.checked; admin(); } });
  return {
    suggest, admin, check,
    setAdmin(on) { if (on && !adminOn) { adminOn = true; pending().then(() => { if (!modalOpen() && Life.isMenu()) Life.menu(); }); } },
    get isAdmin() { return adminOn; },
    get newCount() { return newCount; },
  };
})();
Life.boot();

/* ---------- the phone's Back button (shared/app.js): it closes the window on top, or goes back to the menu ---------- */
if (window.BACApp) {
  BACApp.layer({ el: () => document.querySelector("#modal.show"), close(el) { const x = el.querySelector("[data-x]"); if (x) x.click(); else el.click(); } });   // a choice you have to make stays open
  BACApp.layer({ el: () => document.querySelector("#scr-life.on,#scr-end.on,#scr-board.on"), z: 1, close(el) { const h = el.querySelector('[data-m="menu"]'); if (h) h.click(); } });
}
