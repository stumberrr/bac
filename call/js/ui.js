/* ==========================================================================
   ui.js  |  EVERYTHING YOU SEE
   Drawing the screen: portraits, call logo, shop, upgrades, tabs, Legacy tree,
   RNGdle card, hover tips, the Stats popup, light/dark theme.
   ========================================================================== */
const touchy = matchMedia("(hover:none)").matches;       // true on phones and tablets
let upKey = "", achK = "", achN = -1, tcol = -1, selU = null, selN = null, botT = 0, statsTab = "stats", lastLogo = "", lastFit = "";

/* ---------- Pop-ups, toasts, floating numbers ---------- */
function toast(m){ const e=$("toast"); e.textContent=m; e.classList.add("show"); clearTimeout(toast.t); toast.t=setTimeout(()=>e.classList.remove("show"),3200); }
function say(t,e){ $("nt").textContent=t; const n=$("ne"); if(e===TIMF){ n.innerHTML=TIMF; return; } const h=typeof Fx!=="undefined"?Fx.frame():""; if(h) n.innerHTML=h; else n.textContent=e||"🐢"; }   // Timrek always shows his own face
function modal(e,h,p,b,cb){ $("mE").textContent=e; $("mH").textContent=h; $("mP").innerHTML=p; $("mB").textContent=b||"OK"; $("mB").style.display=b===""?"none":""; $("mB").onclick=()=>{ $("modal").classList.remove("show"); cb&&cb(); }; $("modal").classList.add("show"); }
let flN = 0, flAt = 0;
function fl(e,t,c){   // floating "+N": at most 10 alive and one per 45 ms, so spam clicking doesn't pile up animated elements
  const now = performance.now(); if (flN >= 10 || now - flAt < 45) return; flAt = now; flN++;
  const f=document.createElement("div"); f.className="fl"; f.textContent=t; if(c) f.style.color=c; f.style.left=(e.clientX-10)+"px"; f.style.top=(e.clientY-20)+"px";
  f.addEventListener("animationend", () => { f.remove(); flN--; }, {once:true}); document.body.appendChild(f); }
function botShow(){ $("botb").hidden=false; clearTimeout(botT); botT=setTimeout(()=>$("botb").hidden=true,3500); }

/* ---------- Portraits (caller pictures with placeholder fallback) ----------
   Tries img/callers/<name>.png, then .svg, then just the letters.            */
function imgFb(i){ if(!i.dataset.t){ i.dataset.t=1; i.src=i.src.replace(/\.png(\?.*)?$/,".svg"); } else i.style.display="none"; }
/* ---------- Legacy: how far away is the next point? ----------
   Points come from LIFETIME earnings (see config.js section 11), so this looks at everything you have ever earned. */
function arcFresh(){ return MINIGAMES.filter(g => (S.gS[g.id] || S.gD[g.id]) && S.arc[g.id] === undefined && !S.gD[g.id] && !(S.gK || []).includes(g.id)).map(g => g.id); }   // unlocked but never played, and not yet looked at in the Arcade tab
function legNext(){
  const have = legFor(S.allTot), at = legAt(have+1), from = legAt(have);
  const need = Math.max(0, at-S.allTot), rate = cps(), lo = Math.log10(from), hi = Math.log10(at);
  return {at, need, pct: Math.max(0, Math.min(100, (Math.log10(Math.max(1,S.allTot))-lo)/(hi-lo)*100)), eta: rate > 0 ? need/rate : Infinity};
}
function etaStr(sec){          // real seconds -> "about 2h 15m"
  if (!isFinite(sec)) return "once you start earning";
  sec = Math.ceil(sec); const d = Math.floor(sec/86400), h = Math.floor(sec%86400/3600), m = Math.floor(sec%3600/60);
  return sec < 60 ? sec+"s" : sec < 3600 ? m+"m "+pad2(sec%60)+"s" : sec < 86400 ? h+"h "+m+"m" : d+"d "+h+"h";
}
const pw = (i,sz) => `<span class="pw" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz*.4)}px;background:${CALLERS[i].color}"><i>${CALLERS[i].tag}</i><img src="img/callers/${CALLERS[i].img}.png" alt="" onload="this.parentNode.classList.add('hi')" onerror="imgFb(this)"></span>`;

/* ---------- Call logo: size the text to fill the square like the real one ---------- */
const _ctx = document.createElement("canvas").getContext("2d");
function fitText(el,text){
  const box = el.clientWidth || 100, key = text+"|"+box; if (key === lastFit && el.id==="av") return;
  _ctx.font = '700 100px "Comic Sans MS","Comic Sans",cursive'; const w = _ctx.measureText(text).width || 100;
  el.style.fontSize = Math.min(box*.62, 100*box*.84/w) + "px"; if (el.id==="av") lastFit = key;
}
function logoTheme(){                                       // gradient / text color change every 100 days
  const k = Math.min(LOGO_COLORS.length-1, Math.floor(S.secs/DAY/100)); if (k === tcol) return; const prev = tcol; tcol = k;
  const live = prev >= 0 && k > prev && typeof BACMilestone !== "undefined";            // the call just crossed 100 / 200 / 300 days: a short scene plays and switches the colors itself
  if (live) { BACMilestone.queue(k, prev); return; }
  themeLogo(k); if (typeof BACMilestone !== "undefined") BACMilestone.queue(k, -1);
}
function themeLogo(k){ const r = document.documentElement.style; r.setProperty("--g1",LOGO_COLORS[k][0]); r.setProperty("--g2",LOGO_COLORS[k][1]); r.setProperty("--gt",LOGO_COLORS[k][2]); }
const effTheme = () => S.theme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
function applyTheme(){ if (S.theme) document.documentElement.dataset.theme = S.theme; S.thm |= effTheme()==="dark" ? 1 : 2; $("theme").textContent = effTheme()==="dark" ? "🌙" : "☀️"; }

/* ---------- Hover / tap tooltips (data-tip="key" -> text in TIPS) ---------- */
const tipEl = document.createElement("div"); tipEl.id = "tip"; document.body.appendChild(tipEl);
function showTip(t){ const text = TIPS[t.dataset.tip] || t.dataset.tip; tipEl.textContent = text; tipEl.style.display = "block";
  const r = t.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = Math.max(8, Math.min(innerWidth-w-8, r.left + r.width/2 - w/2)) + "px";
  tipEl.style.top = (r.bottom + h + 12 < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + "px"; }
const hideTip = () => { if (tipEl.style.display !== "none") tipEl.style.display = "none"; };
document.addEventListener("mouseover", e => { if (touchy) return; const t = e.target.closest("[data-tip]"); t ? showTip(t) : hideTip(); });
document.addEventListener("click", e => { const rr = e.target.closest(".rar[data-id]"); if (rr && window.BACAcct) { e.preventDefault(); e.stopPropagation(); hideTip(); BACAcct.openWho(rr.dataset.id); return; }   // tap a rarity % to see who has it
  const t = e.target.closest("[data-tip]"); if (t && touchy) { tipEl.style.display==="block" && tipEl.dataset.of===t.dataset.tip ? hideTip() : (tipEl.dataset.of=t.dataset.tip, showTip(t)); } else if (!t) hideTip(); }, true);

/* ---------- Building the static parts of the page ---------- */
/* The achievements list: by category (default), or every achievement on its own sorted by how many players have it (each tier of a line is its own row). */
let achMode = "cat"; try { achMode = localStorage.getItem("bac-achsort") || "cat"; } catch (e) {}
function achLayout(){
  let list = ACH.slice(); if (achMode !== "cat") { if (ARS.n > 0) { const ix = new Map(ACH.map((a,i) => [a.id,i])); const dir = achMode === "rare" ? 1 : -1; list.sort((x,y) => dir*((ARS.c[x.id]||0) - (ARS.c[y.id]||0)) || ix.get(x.id) - ix.get(y.id)); } else achMode = "cat"; }
  let h = "", cat = ""; list.forEach(a=>{ if(achMode === "cat" && a.cat!==cat){ cat=a.cat; h+=`<h3 class="ah">${cat}</h3>`; } h+=`<div class="ar" data-a="${a.id}"><b>★</b><div><span>${a.name}</span><small>${a.d}</small><small class="ab">${(achMode === "cat" ? "" : a.cat+" · ")+"+"+((a.nw?ACH_NEW_BONUS:.01)*100).toFixed(1).replace(".0","")+"% income"}</small></div><span class="rr"></span></div>`; });
  $("ach").innerHTML = h; const sel = $("achs"); if (sel) sel.value = achMode; achK = ""; achN = -1; achRarity(); achFilter();
}
let achHide = false; try { achHide = localStorage.getItem("bac-achhide") === "1"; } catch (e) {}
function achFilter(){                        // "Hide the ones I have": hides owned rows, and any category title that has nothing left under it
  const rows = document.querySelectorAll("#ach .ar"); rows.forEach(e => { e.style.display = achHide && S.ach.includes(e.dataset.a) ? "none" : ""; });
  document.querySelectorAll("#ach .ah").forEach(h => { let n = h.nextElementSibling, any = false; while (n && !n.classList.contains("ah")) { if (n.style.display !== "none") any = true; n = n.nextElementSibling; } h.style.display = any ? "" : "none"; });
  document.querySelectorAll("#achh,#aph").forEach(cb => cb.checked = achHide);
}
document.addEventListener("change", e => { if (e.target.id === "achh" || e.target.id === "aph") { achHide = e.target.checked; try { localStorage.setItem("bac-achhide", achHide ? "1" : "0"); } catch (_) {} achFilter(); apLast = ""; if ($("achp").classList.contains("show")) apRender(); return; } if (e.target.id !== "achs") return; const v = e.target.value; if (v !== "cat" && !(ARS.n > 0)) { toast("Rarity numbers haven’t loaded yet. Try again in a moment."); e.target.value = achMode; arsLoad(); return; }
  achMode = v; try { localStorage.setItem("bac-achsort", v); } catch (_) {} achLayout(); });
function build(){
  $("shop").innerHTML = PROG.map(i=>CALLERS[i]).map((c,k)=>{ const i = PROG[k]; return `<button class="item" data-b="${i}">${pw(i,40)}<div><b>${c.name}</b><small>${c.desc}</small><br><em></em><br><span class="cx"></span></div></button>`; }).join("");
  achLayout();
  document.querySelectorAll("[data-tip]").forEach(e=>{ if(!e.getAttribute("tabindex")) e.setAttribute("tabindex","0"); });
  renderRng();
}
const unlockedN = () => { let n = 0; while (n < CALLERS.length && (n === 0 || S.own[PROG[n]] > 0 || S.allTot >= COSTS[PROG[n]]*.3)) n++; return n; };   // how many callers you have met
const ACHM = Object.fromEntries(ACH.map(a=>[a.id,a]));
function achNames(un){                          // achievements for callers you haven't met yet, and secrets, show ??? until you earn or unlock them
  const open = secretsOpen();
  document.querySelectorAll("#ach .ar").forEach(e=>{ const a = ACHM[e.dataset.a], m = a.id.match(/^b(\d+)_\d+$/), own = S.ach.includes(a.id), cal = m && RANK[+m[1]] >= un && !own, sec = a.sec && !own && !open, hide = cal || sec;
    e.querySelector("span").textContent = hide ? "???" : a.name; e.querySelector("small").textContent = cal ? "Meet this caller to find out." : sec ? "A secret achievement. Earn all the others to see its hint." : (a.sec && !own ? "Secret hint: " : "") + a.d; });
}
/* The row of caller sprites is kept in place and only the counts change. Rebuilding it on every purchase reloaded every image, which made the sprites blank out and the page stutter. */
const tileEl = [];
function tiles(){
  const box = $("tiles");
  CALLERS.forEach((c,i)=>{
    const n = S.own[i]|0; let el = tileEl[i];
    if (!n) { if (el && el.parentNode === box) el.remove(); return; }
    if (!el) { const d = document.createElement("div"); d.innerHTML = `<span class="tile" title="${c.name}">${pw(i,32)}<b></b></span>`; el = tileEl[i] = d.firstChild; }
    if (el.parentNode !== box) { let nx = null; for (let r=RANK[i]+1;r<CALLERS.length && !nx;r++) { const j = PROG[r]; if (tileEl[j] && tileEl[j].parentNode === box) nx = tileEl[j]; } box.insertBefore(el, nx); }   // keep the callers in order
    const b = el.lastChild; if (b.__t !== n) { b.__t = n; b.textContent = n; }
  });
}

/* ---------- RNGdle tab ---------- */
const bigNum = n => n.toLocaleString();
function renderRng(){
  const R = S.rng, last = R.hist[0], done = R.lastDay === todayKey();
  let h = `<div class="rcard"><div class="small">${done?"Today’s roll is done. Come back tomorrow!":"You haven’t rolled today."} Streak: <b>${R.streak}</b> day${R.streak===1?"":"s"} <span class="tip" data-tip="streak">ⓘ</span></div>
    <button class="big" id="rollbtn" ${done?"disabled":""}>🎲 Roll today’s number</button></div>`;
  if (last) h += `<div class="rcard rr${last.rar}"><div class="small">Latest roll</div><div class="rnum">${bigNum(last.n)}</div>
    <div><b>Bottom ${Math.max(1,Math.round(last.pct))}%</b> · <b>${RARITIES[last.rar]}</b> <span class="tip" data-tip="rarity">ⓘ</span></div><div class="small">${RARITY_QUIPS[last.rar]}</div>
    <div class="chips">${last.b.length?last.b.map(id=>`<span class="chip" data-tip="${RNG_BADGES.find(b=>b.id===id).desc}">${RNG_BADGES.find(b=>b.id===id).name}</span>`).join(""):'<span class="small">No badges this time.</span>'}</div></div>`;
  h += `<h3 class="ah">Badges ${Object.keys(R.badges).length}/${RNG_BADGES.length}</h3><div class="bgrid">${RNG_BADGES.map(b=>{ const c=R.badges[b.id]; return `<div class="bd ${c?"on":""}" data-tip="${b.desc}"><b>${c?b.name:"???"}</b><small>${c?"x"+c:"locked"}</small></div>`; }).join("")}</div>`;
  if (R.hist.length > 1) h += `<h3 class="ah">Recent rolls</h3>` + R.hist.slice(1,8).map(r=>`<div class="seg"><span>${bigNum(r.n)}</span><b>${RARITIES[r.rar]}${r.b.length?" · "+r.b.length+" badge"+(r.b.length>1?"s":""):""}</b></div>`).join("");
  $("rngp").innerHTML = h;
}

/* ---------- The main screen refresh (runs every tick) ---------- */
/* ui() only redraws once per animation frame (spam clicking used to redraw everything on every click) and every write below skips unchanged values. */
let uiQ = 0;
function ui(){ if (uiQ) return; uiQ = requestAnimationFrame(() => { uiQ = 0; uiNow(); }); }
const sT = (e,t) => { if (e.__t !== t) { e.__t = t; e.textContent = t; } }, sH = (e,h) => { if (e.__h !== h) { e.__h = h; e.innerHTML = h; } };
const pctStr = p => p <= 0 ? "0%" : p < .1 ? "<0.1%" : p < 10 ? p.toFixed(1)+"%" : Math.round(p)+"%";
function uiNow(){
  logoTheme(); const d = String(Math.floor(S.secs/DAY));
  sT($("av"), d); fitText($("av"), d); $("av").classList.toggle("d", stab<25 && !frozen()); $("av").classList.toggle("ice", frozen());
  sT($("clock"), dur(S.secs));
  sH($("sub2"), `<span data-tip="commit">Commitment</span> <b>${nf(S.commit)}</b> · <span data-tip="cps">+${nf(cps())}/s</span><br><span data-tip="click">Hey, look! +${nf(clickV())}</span> · <span data-tip="speed">speed ${(speed()/CALL_SPEED).toFixed(2)}x</span>`);
  $("stab").style.width = Math.max(0,stab)+"%"; $("stab").style.backgroundPosition = (100-stab)+"% 0"; $("stabbar").classList.toggle("ice", frozen());
  sT($("afk"), frozen() ? "❄️ Winter is coming… the call is frozen." : stab < 30 ? "⚠️ Connection dropping! Hey, look! to steady it." : "");
  const q = bq(); document.querySelectorAll("#bq [data-q]").forEach(b=>b.classList.toggle("on", +b.dataset.q === q));
  const un = unlockedN(), gl = glob(), cpsAll = cps();                      // callers shown normally; the next one is a "???" row; the rest stay hidden
  document.querySelectorAll("#shop [data-b]").forEach(b=>{
    const i=+b.dataset.b, lock = RANK[i] === un, nm = b.querySelector("b"), ds = b.querySelector("small"), em = b.querySelector("em"), cx = b.querySelector(".cx");
    b.hidden = RANK[i] > un; b.classList.toggle("lock", lock);
    if (lock) { sT(nm,"???"); sT(ds,"Keep earning to meet the next caller."); sT(em,"???"); sT(cx,""); b.disabled = true; return; }
    const c = costN(i,q); sT(nm,CALLERS[i].name); sT(ds,CALLERS[i].desc); b.disabled = !(S.commit>=c);
    sT(em, `${q>1?"×"+q+" · ":""}${nf(c)} · +${nf(CPS[i]*2**TIER[i]*glob())}/s each · owned ${S.own[i]}`);
    const per = S.own[i]*CPS[i]*2**TIER[i]*gl; sT(cx, S.own[i] ? `Earning ${nf(per)}/s · ${pctStr(cpsAll > 0 ? per/cpsAll*100 : 0)} of your income · ${nf(S.ce[i])} earned in total` : "");
  });
  const ak = S.ach.length + "|" + un; if (ak !== achK) { achK = ak; achNames(un); }
  const vis = UP.filter(u=>!S.up.includes(u.id) && upUnlocked(u)).sort((a,b)=>a.cost-b.cost).slice(0,24), key = vis.map(u=>u.id).join();
  if (key !== upKey) { upKey = key; $("upg").innerHTML = vis.map(u=>`<button data-u="${u.id}" aria-label="${u.name}"><b>${u.ic}</b><small>${nf(u.cost)}</small></button>`).join("") || '<span class="small">Grow the call to unlock upgrades.</span>'; }
  document.querySelectorAll("[data-u]").forEach(b=>b.disabled = S.commit < UPM[b.dataset.u].cost);
  if (achN !== S.ach.length) { achN = S.ach.length; document.querySelectorAll("#ach .ar").forEach(e=>e.classList.toggle("on",S.ach.includes(e.dataset.a))); achFilter(); $("achc").textContent = `${achN}/${ACH.length}`; sT($("achn"), `Achievements add +${(achBoost()*100).toFixed(1)}% to all income so far. Each achievement shows its own bonus.`); }
  if ($("achp").classList.contains("show")) apRender();
  const L = legNext(), lb = S.leg*(LEG_POINT_BONUS+fx("legb"));
  { const lp = $("legp");                                           // a teaser on the Legacy tab until your very first Legacy point: how close you are (log scale, from 1B earned)
    const t = !S.leg && !S.resets && S.allTot >= 1e9 ? (legGain() >= 1 ? "· ready!" : "· " + Math.max(0, Math.min(99, Math.floor((Math.log10(S.allTot) - 9) / (Math.log10(legAt(1)) - 9) * 100))) + "%") : "";
    if (lp.textContent !== t) lp.textContent = t; }
  { const ab = document.querySelector('#tabs [data-t="arc"]'), f = arcFresh().length > 0;   // a dot on the Arcade tab while a minigame you have unlocked has never been played
    if (ab && ab.classList.contains("dotted") !== f) ab.classList.toggle("dotted", f); }
  if (!$("p-leg").hidden) sH($("legt"), `Legacy: <b>${S.leg}</b> points (${legFree()} to spend). Each one gives +${((LEG_POINT_BONUS+fx("legb"))*100).toFixed(2)}% income, spent or not: <b>+${(lb*100).toFixed(1)}%</b> right now.<br>New call now: <b>+${legGain()} Legacy</b>. A new call resets callers, upgrades and commitment; it keeps story, achievements, RNGdle badges and your tree.<br>Legacy is based on everything you have ever earned, so it can’t be farmed by restarting. Next point at <b>${nf(L.at)}</b> earned in total: <b>${nf(L.need)}</b> to go, about <b>${etaStr(L.eta)}</b> at your current income.<span class="bar"><i style="width:${L.pct}%;background:var(--pri)"></i></span>`);
  $("pre").disabled = legGain() < 1;
  if ($("tree").classList.contains("show")) treeHead();
  if ($("stats").classList.contains("show")) statsRender();
}
function upInfo(id){ const u = UPM[id]; if (u) $("upi").innerHTML = `<b>${u.name}</b> · ${nf(u.cost)} commitment${touchy?" · tap again to buy":""}<br>${u.d} <i>${u.f}</i>`; }

/* ---------- Achievement rarity: the % of logged-in players who have each one (from the server, refreshed at most every 10 minutes) ---------- */
const ARS = {n:0, c:{}, at:0, busy:false};
function arsLoad(){
  if (typeof ACCOUNT_API !== "string" || !ACCOUNT_API || ARS.busy || Date.now()-ARS.at < 3e5) return;
  ARS.busy = true;
  fetch(ACCOUNT_API.replace(/\/+$/,"")+"/achstats").then(r => r.ok ? r.json() : null).then(j => { ARS.busy = false; ARS.at = Date.now();
    if (j && j.c && j.n > 0) { ARS.n = j.n; ARS.c = j.c; apLast = ""; lastAch = ""; if (achMode !== "cat") achLayout(); if ($("achp").classList.contains("show")) apRender(); achRarity(); } }).catch(() => { ARS.busy = false; ARS.at = Date.now()-2.5e5; });
}
let lastAch = "";
const rarPct = id => ARS.n > 0 ? (ARS.c[id]||0)/ARS.n*100 : null;
const rarTxt = p => p === null ? "" : p === 0 ? "0%" : ARS.n < 100 ? Math.round(p)+"%" : p < .1 ? "<0.1%" : p < 10 ? p.toFixed(1)+"%" : Math.round(p)+"%";   // with few players, decimals would be fake precision
const rarCls = p => p === null ? "" : p === 0 ? "r0" : p < 10 ? "r4" : p < 25 ? "r3" : p < 50 ? "r2" : "r1";                  // thresholds suit a small community: under 10% = rarest
const rarTip = id => { const k = ARS.c[id]||0, n = ARS.n; return k === 0 ? `👥 0 of ${n} players have earned this. Nobody yet, be the first!` : `👥 ${k} of ${n} player${n===1?"":"s"} ${k===1?"has":"have"} earned this (${rarTxt(rarPct(id))}). Click to see who.`; };
const rarTag = id => { const p = rarPct(id); return p === null ? "" : `<i class="rar ${rarCls(p)}" data-id="${id}" data-tip="${rarTip(id)}">${rarTxt(p)}</i>`; };
setInterval(() => { if (!document.hidden && ($("achp").classList.contains("show") || !$("p-ach").hidden)) arsLoad(); }, 60000);   // keeps the numbers fresh while you are looking at them
function achRarity(){ document.querySelectorAll("#ach .ar").forEach(e => { const t = e.querySelector(".rr"); if (t) t.innerHTML = rarTag(e.dataset.a); }); }
/* ---------- Achievement progress window: one card per line (bar with a tick for every tier), one row per one-off ---------- */
const apOpen = {}; let apLast = "";
const apOwn = a => S.ach.includes(a.id);
function apCard(ln, un){
  const t = ln.tiers, own = t.map(apOwn), done = own.filter(Boolean).length, cur = ln.val(), nx = t.findIndex(a=>!apOwn(a)), all = nx < 0;
  const prev = nx > 0 ? t[nx-1].n : 0, fr = all ? 1 : Math.max(0, Math.min(1, (cur-prev)/Math.max(1e-9, t[nx].n-prev))), w = Math.min(100, (done + (all ? 0 : fr))/t.length*100);
  const masked = ln.caller !== undefined && RANK[ln.caller] >= un && !done, k = ln.key, ex = apOpen[k];
  const head = ln.caller !== undefined ? `<span class="apic">${masked ? '<span class="pw unk" style="width:26px;height:26px"></span>' : pw(ln.caller,26)}</span>` : `<span class="apic">${ln.ic}</span>`;
  const ticks = t.map((a,i)=>`<u class="${own[i]?"on":""}" style="left:${(i+1)/t.length*100}%"></u>`).join("");
  const info = masked ? "Meet this caller to find out." : all ? "Every tier earned ✓" : `Next: <b>${t[nx].name}</b> · ${ln.fmt(cur)} / ${ln.fmt(t[nx].n)}`;
  const rows = ex ? `<div class="apt">${t.map((a,i)=>`<div class="${own[i]?"on":""}"><b>${own[i]?"✓":"○"}</b><span>${masked?"???":a.name}<small>${masked?"":a.d+" · "+ln.fmt(a.n)}</small></span>${rarTag(a.id)}</div>`).join("")}</div>` : "";
  return `<div class="apc${all?" full":""}" data-k="${k}"><div class="aph">${head}<b>${masked?"???":ln.title}</b><em>${masked?"":ln.fmt(cur)}</em></div><div class="apbar"><i style="width:${w}%"></i>${ticks}</div><div class="apn"><span>${info}</span> <span class="apx">${ex?"▲":"▼"} ${done}/${t.length}</span></div>${rows}</div>`;
}
function apRow(a, open){
  const own = apOwn(a), hide = a.sec && !own && !open, pr = !own && !hide && a.prog ? a.prog() : null;
  const bar = pr ? `<div class="apbar sm"><i style="width:${Math.max(0,Math.min(100,pr[0]/pr[1]*100))}%"></i></div>` : "";
  return `<div class="apr${own?" on":""}${a.sec?" sec":""}"><b>${own?"✓":a.sec?"🤫":"○"}</b><span>${hide?"???":a.name}<small>${hide?"A secret achievement. Earn all the others to see its hint.":(a.sec&&!own?"Hint: ":"")+a.d}</small>${bar}</div>${pr?`<em class="apv">${nf(pr[0])} / ${nf(pr[1])}</em>`:""}${rarTag(a.id)}</div>`;
}
function apHTML(){
  const un = unlockedN(), open = secretsOpen(), n = S.ach.length;
  let h = `<div class="apsum"><b>${n}/${ACH.length}</b> achievements · <b>+${(achBoost()*100).toFixed(1)}%</b> income<div class="bar"><i style="width:${n/ACH.length*100}%;background:var(--warn)"></i></div>${ARS.n ? `<div class="small">The % tags show how many of the ${nf(ARS.n)} logged-in players have each achievement (updated every few minutes).</div>` : ""}</div>`;
  const cats = []; ACH.forEach(a => { if (!cats.includes(a.cat)) cats.push(a.cat); });
  cats.forEach(c => { let lines = LINES.filter(l => l.cat === c), singles = ACH.filter(a => a.cat === c && !a.line);
    if (achHide) { lines = lines.filter(l => !l.tiers.every(apOwn)); singles = singles.filter(a => !apOwn(a)); if (!lines.length && !singles.length) return; }   // "Hide completed": finished lines and owned achievements
    h += `<h3 class="ah">${c}</h3>` + (lines.length ? `<div class="apg">${lines.map(l=>apCard(l,un)).join("")}</div>` : "") + (singles.length ? `<div class="aps">${singles.map(a=>apRow(a,open)).join("")}</div>` : ""); });
  return h;
}
function apRender(){ const h = apHTML(); if (h !== apLast) { const b = $("apbody"), y = b.scrollTop; apLast = h; b.innerHTML = h; b.scrollTop = y; } }
$("achp-open").onclick = () => { arsLoad(); see("achp"); $("achp").classList.add("show"); apLast = ""; achFilter(); apRender(); };
$("apclose").onclick = () => $("achp").classList.remove("show");
$("apbody").onclick = e => { const c = e.target.closest(".apc"); if (c) { apOpen[c.dataset.k] = !apOpen[c.dataset.k]; apLast = ""; apRender(); } };

/* ---------- Legacy web (pan with a drag, zoom with a pinch or the mouse wheel) ---------- */
const LV = {x:0, y:0, k:.6, ready:false, drag:null, pts:new Map(), seen:null};
const NS = "http://www.w3.org/2000/svg", NR = {hub:34, main:27, side:24, bridge:22, cap:33, beyond:25, myth:36};
function treeHead(){ const lb = S.leg*(LEG_POINT_BONUS+fx("legb")); $("tleg").innerHTML = `<b>${legFree()}</b> to spend · ${S.leg} total · +${(lb*100).toFixed(1)}% income`; $("trefund").disabled = !!S.respec || !Object.keys(S.tree).length; $("trefund").textContent = S.respec ? "↺ Refund used this call" : "↺ Refund all (free once per call)"; }
function treeApply(){ $("tg").setAttribute("transform", `translate(${LV.x} ${LV.y}) scale(${LV.k})`); $("tweb").classList.toggle("far", LV.k < .45); }
function treeFit(){ const r = $("tweb").getBoundingClientRect(); const ext = Math.max(...LEG_NODES.map(n => Math.max(Math.abs(n.x), Math.abs(n.y)))) + 120; LV.k = Math.max(.12, Math.min(1.1, Math.min(r.width, r.height)/(2*ext))); LV.x = r.width/2; LV.y = r.height/2; treeApply(); }
function treeZoom(f, cx, cy){ const r = $("tweb").getBoundingClientRect(); cx = cx == null ? r.width/2 : cx - r.left; cy = cy == null ? r.height/2 : cy - r.top;
  const k = Math.max(.18, Math.min(2.2, LV.k*f)); LV.x = cx - (cx-LV.x)*k/LV.k; LV.y = cy - (cy-LV.y)*k/LV.k; LV.k = k; treeApply(); }
function nodeState(n){ return S.tree[n.id] ? "own" : treeOK(n.id) ? (legFree() >= n.cost ? "can buy" : "can") : "lock"; }
/* Fog of war: you see a node once you own a neighbour. Nodes one step further show only as "?", everything beyond is hidden. */
function nodeSeen(n){ return !!S.tree[n.id] || !n.req.length || n.req.some(r => S.tree[r]); }
function nodeFog(n){ return !nodeSeen(n) && n.req.some(r => nodeSeen(LEG_BY_ID[r])); }
function treeRender(){
  treeHead();
  const el = (t, a) => { const e = document.createElementNS(NS, t); Object.keys(a||{}).forEach(k => e.setAttribute(k, a[k])); return e; };
  const timSvg = (x, y, r) => {   // Timrek's sunny badge drawn in SVG (same look as .timf in call/css/style.css)
    const g = el("g", {transform:`translate(${x} ${y})`, class:"timsvg"}), d = el("defs"), rg = el("radialGradient", {id:"timgr", cx:"50%", cy:"32%", r:"70%"}), cp = el("clipPath", {id:"timcl"});
    [["0%","#ffe88c"],["58%","#ffaa46"],["100%","#eb5f19"]].forEach(([o,c]) => rg.append(el("stop", {offset:o, "stop-color":c})));
    cp.append(el("circle", {r})); d.append(rg, cp); g.append(d, el("circle", {r, fill:"url(#timgr)"}));
    const im = el("image", {x:-r, y:-r, width:r*2, height:r*2, href:"img/timrek-head.png", "clip-path":"url(#timcl)", preserveAspectRatio:"xMidYMid slice"});
    im.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "img/timrek-head.png"); g.append(im, el("circle", {r, fill:"none", stroke:"#ff2b4a", "stroke-width":2.5}));
    return g; };
  const g = $("tg"); g.textContent = "";
  const lines = el("g"), arms = el("g"), nodes = el("g"); g.append(lines, arms, nodes);
  const seen = new Set(), fog = new Set(); LEG_NODES.forEach(n => { if (nodeSeen(n)) seen.add(n.id); else if (nodeFog(n)) fog.add(n.id); });
  const first = !LV.seen, old = LV.seen || new Set(); LV.seen = new Set([...seen, ...fog]);
  LEG_NODES.forEach(n => { if (!(seen.has(n.id) || fog.has(n.id))) return; n.req.forEach(rq => { if (!(seen.has(rq) || fog.has(rq))) return; const m = LEG_BY_ID[rq];
    lines.append(el("line", {x1:m.x, y1:m.y, x2:n.x, y2:n.y, class:"le"+(fog.has(n.id) || fog.has(rq) ? " fog" : S.tree[n.id] && S.tree[rq] ? " own" : S.tree[rq] ? " can" : "")})); }); });
  const NA = LEG_ARMS.length; LEG_ARMS.forEach((A,a) => { const ang = -Math.PI/2 + a*2*Math.PI/NA, r = 115+88*5+95, open = LEG_NODES.some(n => n.arm === A.name && seen.has(n.id)), t = el("text", {x:Math.cos(ang)*r, y:Math.sin(ang)*r, class:"arm"+(open ? "" : " dim")}), tim = open && A.id === "tv"; t.textContent = open ? (tim ? "" : A.icon+" ")+A.name : "?"; arms.append(t);
    if (tim) arms.append(timSvg(Math.cos(ang)*r, Math.sin(ang)*r - 40, 19)); });   // the Timrek and RNGdle arm shows Timrek's face above its name
  LEG_NODES.forEach(n => { const isFog = fog.has(n.id); if (!seen.has(n.id) && !isFog) return;
    const st = isFog ? "fogged" : nodeState(n), R = NR[n.kind] || 26, fresh = !first && !old.has(n.id) ? " fresh" : "";
    const c = el("g", {class:"nd "+n.kind+" "+st+(selN === n.id ? " sel" : "")+fresh, "data-n":n.id, transform:`translate(${n.x} ${n.y})`});
    c.append(el("circle", {r:R+7, class:"halo"}), el("circle", {r:R, class:"body"}));
    const em = el("text", {y:R*.34, class:"em", "font-size":Math.round(R*.95)}); em.textContent = isFog ? "?" : n.ic; c.append(em);
    if (!isFog) { const nm = el("text", {y:R+16, class:"nm"}); nm.textContent = n.name; c.append(nm);
      const cs = el("text", {y:R+31, class:"cs"}); cs.textContent = S.tree[n.id] ? "owned" : n.cost+" Legacy"; c.append(cs); }
    nodes.append(c); });
}
function treeInfo(id){
  const n = LEG_BY_ID[id]; if (!n) { $("tinfo").textContent = "Tap a node to read what it does."; return; }
  if (nodeFog(n)) { $("tinfo").innerHTML = `<div class="tiw"><div class="tie">?</div><div class="tit"><b>Unknown</b><br>Something is out there. Buy a node next to it to find out what.</div></div>`; return; }
  const own = !!S.tree[id], names = n.req.map(r => LEG_BY_ID[r].name);
  const need = !n.req.length ? "Nothing: this is where the web starts." : n.all ? "Both of: "+names.join(" and ") : names.length > 1 ? "Either of: "+names.join(" or ") : "Needs: "+names[0];
  const can = treeOK(id), afford = legFree() >= n.cost;
  const why = own ? "Owned." : !can ? "Locked. "+need : !afford ? `Not enough Legacy (${legFree()} of ${n.cost}).` : "";
  $("tinfo").innerHTML = `<div class="tiw"><div class="tie">${n.ic}</div><div class="tit"><b>${n.name}</b> <span class="small">· ${n.arm || "Center"} · ${n.cost} Legacy</span><br>${FX_TEXT[n.key](n.amt)}<br><span class="small">${need}</span>${why ? `<br><span class="small" style="color:var(--warn)">${why}</span>` : ""}</div>${own ? "" : `<button class="big" data-buy="${id}" ${can && afford ? "" : "disabled"}>Buy · ${n.cost}</button>`}</div>`;
}
function treePointer(){
  const web = $("tweb");
  web.addEventListener("wheel", e => { e.preventDefault(); treeZoom(e.deltaY < 0 ? 1.12 : 1/1.12, e.clientX, e.clientY); }, {passive:false});
  web.addEventListener("pointerdown", e => { if (e.target.closest(".tzoom")) return; LV.pts.set(e.pointerId, {x:e.clientX, y:e.clientY}); LV.drag = {sx:e.clientX, sy:e.clientY, ox:LV.x, oy:LV.y, moved:false, node:(e.target.closest("[data-n]")||{dataset:{}}).dataset.n, pd:null}; if (LV.pts.size === 2) { const [a,b] = [...LV.pts.values()]; LV.drag.pd = Math.hypot(a.x-b.x, a.y-b.y); LV.drag.moved = true; } });
  web.addEventListener("pointermove", e => { if (!LV.pts.has(e.pointerId) || !LV.drag) return; LV.pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (LV.pts.size === 2) { const [a,b] = [...LV.pts.values()], d = Math.hypot(a.x-b.x, a.y-b.y); if (LV.drag.pd) treeZoom(d/LV.drag.pd, (a.x+b.x)/2, (a.y+b.y)/2); LV.drag.pd = d; LV.drag.sx = (a.x+b.x)/2; LV.drag.sy = (a.y+b.y)/2; LV.drag.ox = LV.x; LV.drag.oy = LV.y; return; }
    const dx = e.clientX - LV.drag.sx, dy = e.clientY - LV.drag.sy;
    if (!LV.drag.moved && Math.hypot(dx, dy) > 6) { LV.drag.moved = true; try { web.setPointerCapture(e.pointerId); } catch(_){} }
    if (LV.drag.moved) { LV.x = LV.drag.ox + dx; LV.y = LV.drag.oy + dy; treeApply(); } });
  const up = e => { const had = LV.pts.delete(e.pointerId); if (!had || !LV.drag) return; const d = LV.drag;
    if (LV.pts.size === 0) { LV.drag = null; if (!d.moved && d.node) { selN = d.node; treeRender(); treeInfo(d.node); } }
    else { const [r] = [...LV.pts.values()]; LV.drag = {sx:r.x, sy:r.y, ox:LV.x, oy:LV.y, moved:true, node:null, pd:null}; } };
  web.addEventListener("pointerup", up); web.addEventListener("pointercancel", up);
}

/* ---------- Real call strip (header) ---------- */
// call milestones never round up: percents and days are cut down, and "time left" counts only whole days/hours/minutes
const floorTo = (v,n) => (Math.floor(v*10**n)/10**n).toFixed(n);
const realLeft = ms => { const d = Math.floor(ms/864e5), h = Math.floor(ms/36e5), m = Math.floor(ms/6e4); return d >= 1 ? d+(d===1?" day":" days") : h >= 1 ? h+(h===1?" hour":" hours") : m >= 1 ? m+(m===1?" minute":" minutes") : "under a minute"; };
function realText(){ const t = Math.floor(realMs()/1e3); return `${Math.floor(t/DAY)}d ${Math.floor(t%DAY/3600)}h ${Math.floor(t%3600/60)}m ${t%60}s`; }
function realUi(){ const wr = WR_HOURS*36e5; $("rt").textContent = `Real call: ${realText()} · ${floorTo(realMs()/wr*100,1)}% of the world record`; }

/* ---------- STATS POPUP (Cookie Clicker style) ---------- */
const Row = (l,v,tip) => `<div class="sr"><span${tip?` data-tip="${tip}"`:""}>${l}</span><b>${v}</b></div>`;
const Head = t => `<h3 class="ah">${t}</h3>`;
const Prog = (l,a,b,tip) => { const p = b ? Math.min(100,Math.floor(a/b*100)) : 0; return `<div class="pb"><div class="pbh"><span${tip?` data-tip="${tip}"`:""}>${l}</span><b>${nf(a)}/${nf(b)} · ${p}%</b></div><div class="bar"><i style="width:${p}%;background:var(--ok)"></i></div></div>`; };
const dateStr = t => new Date(t).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"});
function completion(){      // [label, have, total, tip] used by the Progress tab AND the overall percentage
  return [["Callers maxed (100 each)",CALLERS.reduce((a,c,i)=>a+Math.min(100,S.own[i]),0),CALLERS.length*100,"callers"],
    ["Upgrades",S.up.length,UP.length,"upgrades"],["Achievements",S.ach.length,ACH.length,"ach"],
    ["Reels unlocked",Math.max(0,Math.min(SEG.length,S.st-1)),SEG.length,"reels"],["Videos finished",S.done.length,3,"reels"],
    ["Legacy tree nodes",Object.keys(S.tree).length,LEG_NODES.length,"tree"],["RNGdle badges",Object.keys(S.rng.badges).length,RNG_BADGES.length,"val"],
    ["Story events",evCount(),STORY_EVENTS.length,"events"],["Minigames beaten",gCount(),MINIGAMES.length,"events"],["Longest call (to the record)",Math.min(S.best/DAY,WR_HOURS/24),WR_HOURS/24,"real"]];
}
function statsHTML(){
  const bonus = x => "+"+((x-1)*100).toFixed(1)+"%";
  if (statsTab === "stats") return `${Head("General")}
    ${Row("Commitment in the bank",nf(S.commit),"commit")}${Row("Earned this call",nf(S.tot))}${Row("Earned all time",nf(S.allTot))}
    ${Row("Commitment per second",nf(cps()),"cps")}${Row("Commitment per Hey, look!",nf(clickV()),"click")}${Row("Call speed",(speed()/CALL_SPEED).toFixed(2)+"x","speed")}
    ${Row("Current call",dur(S.secs))}${Row("Longest call ever",dur(S.best))}${Row("This call started",dateStr(S.runStart))}
    ${Row("Active time (all time)",clock(S.play),"playtime")}${Row("Active time this call",clock(S.runPlay),"playtime")}${Row("Game started",dateStr(S.t0))}
    ${Head("Counters")}${Row("Hey, looks clicked",nf(S.clicks))}${Row("Golden bagels clicked",S.gold,"gold")}${Row("Winters survived",S.winters,"winter")}${Row("Longest freeze",clock(S.wlong),"winter")}
    ${Row("Timrek defeats",S.bossW,"boss")}${Row("Story events won",evCount()+"/"+STORY_EVENTS.length,"events")}${Row("Minigames beaten",gCount()+"/"+MINIGAMES.length,"events")}${Row("Interruptions won",ivWins()+" of "+Object.values(S.iv).reduce((x,y)=>x+(y.n||0),0)+" seen","events")}${Row("Minigame medals",MINIGAMES.reduce((a,g)=>a+(S.gM[g.id]>=0?S.gM[g.id]+1:0),0)+"/"+MINIGAMES.length*4,"events")}${Row("Platinum medals",MINIGAMES.filter(g=>S.gM[g.id]>=3).length+"/"+MINIGAMES.length,"events")}${Row("Calls ended",S.ends)}${Row("Autoclicker strikes",S.bots,"click")}
    ${Head("Callers")}${Row("Callers owned",ownTotal())}${Row("Different callers",S.own.filter(n=>n>0).length+"/"+CALLERS.length)}
    ${Head("Bonuses")}${Row("Achievements ("+S.ach.length+")",bonus(1+achBoost()),"ach")}${Row("Legacy ("+S.leg+")",bonus(1+S.leg*(LEG_POINT_BONUS+fx("legb"))),"legacy")}${Row("Timrek wins",bonus(1+(.02+fx("bossb"))*S.bossW),"boss")}${Row("Story events",bonus(1+(.01+fx("evw"))*S.evW),"events")}${Row("Minigame clears ("+gCount()+")",bonus(1+GAME_WIN_BONUS*gCount()))}${Row("Platinum medals ("+platTot()+")",bonus(1+GAME_PLAT_BONUS*platTot()))}${fx("medb") ? Row("Minigame medals ("+medalsTot()+")",bonus(1+fx("medb")*medalsTot())) : ""}${fx("nodeb") ? Row("Legacy nodes ("+Object.keys(S.tree).length+")",bonus(1+fx("nodeb")*Object.keys(S.tree).length)) : ""}${Row("Legacy tree income",bonus((1+fx("cps"))*(1+fx("gl"))),"tree")}${Row("Total multiplier",bonus(glob()))}
    ${Head("Legacy")}${Row("Legacy earned",S.leg,"legacy")}${Row("Spent / free",legSpent()+" / "+legFree())}${Row("New calls started",S.resets)}${Row("New call would give","+"+legGain())}${Row("Next Legacy point in",etaStr(legNext().eta))}${Row("Lifetime needed for it",nf(legNext().at))}
    ${Head("RNGdle")}${Row("Rolls made",S.rng.rolls,"val")}${Row("Best rarity",S.rng.best>=0?RARITIES[S.rng.best]:"none yet","rarity")}${Row("Daily streak",S.rng.streak,"streak")}`;
  if (statsTab === "progress") { const c = completion(), all = Math.floor(c.reduce((a,x)=>a+Math.min(1,x[1]/x[2]),0)/c.length*100);
    return `<div class="bigp" data-tip="progress"><b>${all}%</b><span>overall completion</span></div>` + c.map(x=>Prog(x[0],x[1],x[2],x[3])).join("") + `<p class="small">Earning every achievement means you’ve maxed out the whole game.</p>`; }
  if (statsTab === "real") { const wr = WR_HOURS*36e5, wd = new Date(REAL_START+wr).toLocaleDateString(undefined,{year:"numeric",month:"long",day:"numeric"}), d = realDays();
    return `<div class="clock" style="text-align:center">${realText()}</div><div class="small" style="text-align:center">Started January 1, 2026 at midnight EST (assuming we’re still on it)</div>
      <div class="bar"><i style="width:${Math.min(100,realMs()/wr*100)}%"></i></div>
      <div class="small">${realMs()>=wr?`🏆 We beat the world record (35,640 hours) by ${floorTo((realMs()-wr)/864e5,1)} days!`:`The record (35,640 hours, ended April 10, 2025) falls on ${wd}: ${realLeft(wr-realMs())} to go.`}</div>
      ${Head("Real milestones")}<div class="ms">${REAL_MILESTONES.map(([n,l])=>`<div class="${d>=n?"on":""}"><span>${l}${d>=n?"":" · in "+realLeft((n-d)*864e5)}</span></div>`).join("")}</div>`; }
  return "";
}
let lastStats = "";
function statsRender(){ $("sbody").dataset.t = statsTab; const h = statsHTML(); if (h !== lastStats) { lastStats = h; $("sbody").innerHTML = h; } document.querySelectorAll("#stabs button").forEach(b=>b.classList.toggle("on",b.dataset.s===statsTab)); }
$("stabs").onclick = e => { const b = e.target.closest("button"); if (b) { statsTab = b.dataset.s; $("sbody").dataset.t = ""; lastStats = ""; statsRender(); } };
$("stats-open").onclick = () => { see("stats"); $("stats").classList.add("show"); $("sbody").dataset.t = ""; lastStats = ""; statsRender(); };
$("sclose").onclick = () => $("stats").classList.remove("show");

/* ---------- Clicks and taps ---------- */
$("hey").onclick = heyClick;
$("bq").onclick = e => { const b = e.target.closest("[data-q]"); if (b) { S.bq = +b.dataset.q; save(); ui(); } };
$("pre").onclick = () => { const b = $("pre"); if (!b.dataset.c) { b.dataset.c = 1; b.textContent = "Tap again to confirm"; setTimeout(()=>{ b.dataset.c = ""; b.textContent = "New call at midnight"; },2500); return; } b.dataset.c = ""; b.textContent = "New call at midnight"; ascend(); };
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.b !== undefined && b.closest("#shop")) buyCaller(+d.b);
  if (d.u) { if (touchy && selU !== d.u) { selU = d.u; upInfo(d.u); return; } selU = null; $("upi").textContent = "Hover or tap an upgrade to see what it does."; buyUpgrade(d.u); }
  if (b.id === "rollbtn") rngRoll("daily");
});
$("upg").onmouseover = $("upg").onfocusin = e => { const b = e.target.closest("[data-u]"); if (b) upInfo(b.dataset.u); };
$("tinfo").onclick = e => { const b = e.target.closest("[data-buy]"); if (b && buyNode(b.dataset.buy)) { treeRender(); treeInfo(b.dataset.buy); ui(); } };
$("trefund").onclick = () => { const b = $("trefund"); if (!b.dataset.c) { b.dataset.c = 1; b.textContent = "Tap again: refund everything"; setTimeout(()=>{ b.dataset.c = ""; treeHead(); },3000); return; } b.dataset.c = ""; respecTree(); selN = null; treeRender(); treeInfo(null); };
$("tzin").onclick = () => treeZoom(1.3); $("tzout").onclick = () => treeZoom(1/1.3); $("tzfit").onclick = treeFit;
treePointer();
$("tree-open").onclick = () => { see("web"); selN = null; $("tree").classList.add("show"); if (!LV.ready) { treeFit(); LV.ready = true; } treeRender(); treeInfo(null); };
$("tclose").onclick = () => $("tree").classList.remove("show");
$("tabs").onclick = e => { const b = e.target.closest("button"); if (!b) return; see(b.dataset.t); if (b.dataset.t === "arc") S.gK = arcFresh().concat(S.gK || []); document.querySelectorAll("#tabs button").forEach(x=>x.classList.toggle("on",x===b)); document.querySelectorAll(".pane").forEach(p=>p.hidden = p.id !== "p-"+b.dataset.t); if (b.dataset.t === "arc") renderArc(); if (b.dataset.t === "ach") arsLoad(); ui(); };
$("theme").onclick = () => { S.theme = effTheme()==="dark" ? "light" : "dark"; applyTheme(); save(); };
$("crd").onclick = () => modal("🎬","Credits",'<div style="text-align:left;font-size:13px;color:var(--muted)"><b>BAC videos</b><br>Directed by Timer, Peter from the Theatre and Jason. Produced by Jason, Bagel and Brandon. Thumbnails by Brandon. Featuring Jason, Bagel, Mortimer, Brandon, ValorVanquish, Timrek, Jakob, Intell, NameWhere and [REDACTED]. Special thanks to Finley, Samuel Seabury, Allan and everyone who stayed on the call.<br><br><br><br><b>Music</b><br>Danse Morialta, Monkeys Spinning Monkeys and Crisis by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0). Terry And June by John Lloyd Shakespeare. Story of My Life by Arlo Young. Moon Men by Jake Chudnow. Firework, Sweet Caroline, Best Day Of My Life, Mr. Blue Sky, Hey Jude, We Are The Champions and others belong to their artists.<br><br>Together, we are #BAC.</div>',"Back to the call");
addEventListener("resize", () => { lastFit = ""; fitText($("logo"),"BAC"); });

/* ---------- One-time "Legacy was reworked" announcement (shown after a save is migrated) ---------- */
function migNotice(){
  const m = S.mig; if (!m || $("modal").classList.contains("show") || $("tree").classList.contains("show")) return;
  const f = x => x >= 1e6 ? nf(x) : String(x);
  const lines = [
    `<b>Legacy was reworked.</b> It is now a big web you spend points in (open it from the Legacy tab). Points come from <b>everything you have ever earned</b>, so restarting can’t farm them, and each point is a small +${(LEG_POINT_BONUS*100).toFixed(1)}% income. Reel rewatching no longer pays out, and every old tree and reel node is gone.`,
    m.oldLeg > 0 ? `Your old <b>${m.oldLeg} Legacy</b> was reset. Your lifetime earnings are now worth <b>${m.earned} Legacy</b>${m.comp ? `, plus <b>${m.comp} bonus Legacy</b> as thanks for playing the beta` : ""}. All of it is free to spend in the new web.` : (m.comp ? `You get <b>${m.comp} bonus Legacy</b> as thanks for playing the beta.` : ""),
    m.setback > 0 ? `The old Legacy was giving you about <b>×${m.boost}</b> income, so we set you back about <b>${m.setback}%</b> on callers and upgrades, and scaled your lifetime total down to ${f(m.newAll)}. Your place on the leaderboard is kept.` : "",
    m.achRemoved > 0 ? `<b>${m.achRemoved}</b> achievements that depended on the old numbers were removed. You can earn them again.` : "",
    `Sorry for the shake-up, and thank you for testing! 💛`
  ].filter(Boolean).map(t => `<p style="margin:0 0 8px">${t}</p>`).join("");
  modal("🌙", "Legacy has changed", `<div style="text-align:left;font-size:13px;line-height:1.45;max-height:55vh;overflow:auto">${lines}</div>`, "Open the Legacy web", () => { delete S.mig; save(); ui(); checkAch(); $("tree-open").click(); });
}

/* ---------- the "⋯" menu in the header (phones) ---------- */
{ const m = $("more"), b = $("more-btn"), setO = o => { m.classList.toggle("open", o); b.setAttribute("aria-expanded", o ? "true" : "false"); };
  b.onclick = e => { e.stopPropagation(); setO(!m.classList.contains("open")); };
  document.addEventListener("click", e => { if (!m.contains(e.target)) setO(false); });
  $("morelist").addEventListener("click", () => setO(false)); }
/* ---------- reels are never allowed to pop into the phone's own fullscreen player ---------- */
document.addEventListener("fullscreenchange", () => { const f = document.fullscreenElement; if (f && f.tagName === "VIDEO") document.exitFullscreen().catch(() => {}); });
document.addEventListener("webkitbeginfullscreen", e => { if (e.target.webkitExitFullscreen) e.target.webkitExitFullscreen(); }, true);
/* the main font loads after the first paint on a slow phone: re-fit the big call number once it is ready */
if (document.fonts && document.fonts.load) document.fonts.load('700 20px "Comic Sans MS"').then(() => { lastFit = ""; if (typeof ui === "function") ui(); }).catch(() => {});

/* ---------- ACTIVE EFFECTS: a chip for every boost or penalty that is running, with a countdown (the frozen call counts up) ---------- */
const BUFTOT = {};   // how long each effect lasted when we first saw it (for the little bar)
function buffList() {
  const n = Date.now(), L = [];
  const add = (key, icon, name, end, bad) => { const left = end - n; if (left <= 0) { delete BUFTOT[key]; return; } if (!(BUFTOT[key] >= left)) BUFTOT[key] = left; L.push({ key, icon, name, left, tot: BUFTOT[key], bad }); };
  add("fr", "⚡", "Frenzy ×" + (7 + fx("frz")), buffs.fr);
  add("cl", "🖱️", "Click frenzy ×777", buffs.cl);
  add("ts", "⏩", "Time surge ×" + SURGE_X, buffs.ts);
  add("sp", "🥄", "Spoon ×3", buffs.sp);
  add("gm", "🎁", "Income boost ×" + (Math.round(buffs.gx * 100) / 100), buffs.gm);
  add("ivt", "📉", "Terms of service −25%", buffs.ivt, true);
  return L;
}
const bfClock = ms => { const t = Math.ceil(ms / 1000); return t >= 3600 ? Math.floor(t / 3600) + ":" + String(Math.floor(t % 3600 / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0") : Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
let bfLast = "";
function renderBuffs() {
  const el = document.getElementById("buffs"); if (!el) return;
  let h = buffList().map(b => `<span class="bf ${b.bad ? "dn" : "up"}" title="${b.name}"><i>${b.icon}</i><b>${b.name}</b><em>${bfClock(b.left)}</em><u style="width:${Math.max(0, Math.min(100, b.left / b.tot * 100)).toFixed(1)}%"></u></span>`).join("");
  if (S.frost === 1) h += `<span class="bf ice" title="Your call is frozen: stability can't change. Counting how long."><i>❄️</i><b>Call frozen</b><em>${bfClock(S.frostT * 1000)}</em></span>`;
  if (h !== bfLast) { bfLast = h; el.innerHTML = h; el.hidden = !h; }
}
setInterval(renderBuffs, 250); renderBuffs();
