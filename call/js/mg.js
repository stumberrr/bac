/* ==========================================================================
   mg.js  |  MINIGAME FRAMEWORK, OPT-IN OFFERS, REWARDS AND THE ARCADE TAB
   The games themselves are in mgames1.js / mgames2.js / mgames3.js (MGI[id] = M => game).
   A game is { upd(dt), drw(c), ptr(type,x,y), key(down,code) } and calls M.end(score) when it is over.
   The game window is a small docked panel (not full screen) and the call keeps running behind it (time, income and the connection drain all keep going, you can still click Hey, look! to heal it; nothing new pops up while a game is open).
   Each game is OFFERED once, when the story reaches it (Play / No thanks). After that it lives in the Arcade tab.
   Rewards: each medal of each game pays out ONCE EVER (a little income + a short boost); the first clear adds a small permanent bonus.
   ========================================================================== */
const MGI = {};
window.ArcadeNet = { on:false, submit:async()=>null, top:async()=>null };   // account.js fills these in when the server is on
const MGM = Object.fromEntries(MINIGAMES.map(g=>[g.id,g]));
const MEDALS = ["Bronze","Silver","Gold","Platinum"], MEDAL_IC = ["🥉","🥈","🥇","💎"];
const CI = name => CALLERS.findIndex(c=>c.name===name);
const reelOf = g => STORY.findIndex(s=>s.t===g.after);
const medalOf = (g,sc) => g.tiers.filter(t=>sc>=t).length-1;
let mgAcc = 0;
const mgImgs = {};
function mgImg(ci){ if (!mgImgs[ci]) { const im = new Image(); im.src = ci === "tim" ? "img/timrek-head.png" : "img/callers/"+CALLERS[ci].img+".png"; mgImgs[ci] = im; } return mgImgs[ci]; }

/* ---------- 1. Offering games in the story (once each, never forced) ---------- */
function mgQueue(dt){                                    // every few seconds: has the call reached a reel that has a game?
  mgAcc += dt; if (mgAcc < 4) return; mgAcc = 0;
  for (const g of MINIGAMES) { const ri = reelOf(g); if (ri < 0 || S.gS[g.id] || S.gP.includes(g.id)) continue;
    if (S.st > ri && S.secs >= STORY[ri].at) { S.gS[g.id] = 1; S.gP.push(g.id); } }          // gS = seen: from now on it is in the Arcade whatever you answer
}
const mgOff = document.createElement("div"); mgOff.className = "mgoff"; mgOff.hidden = true; document.body.appendChild(mgOff); let mgOffT = 0, mgOffId = null;
function mgOffer(id){ if (!MGM[id] || mgOpen) return; if (!mgOff.hidden) { S.gP.unshift(id); return; } const g = MGM[id]; mgOffId = id;
  mgOff.innerHTML = `<div class="mgot"><span class="mgi2">${g.icon}</span><div><b>New minigame: ${g.name}</b><small>${g.how.split(". ")[0].replace(/\.$/,"")}. Earn a few minutes of income and a short boost if you do well. It is also in the Arcade tab.</small></div></div><div class="mgob"><button class="big" data-o="go">▶ Play</button><button data-o="no">No thanks</button></div>`;
  mgOff.hidden = false; mgOffT = Date.now()+30000; save(); }
function mgOffHide(){ mgOff.hidden = true; mgOffId = null; save(); }
mgOff.onclick = e => { const b = e.target.closest("[data-o]"); if (!b) return; const id = mgOffId; mgOffHide(); if (b.dataset.o === "go" && id && !mgOpen && !ended && !cutOn) mgPlay(id); };
setInterval(() => { if (!mgOff.hidden && (Date.now() > mgOffT || mgOpen)) mgOffHide(); }, 1000);

/* ---------- 2. The game window ---------- */
const mg = document.createElement("div"); mg.className = "mg"; mg.id = "mg";
mg.innerHTML = '<div class="mgb"><div class="mgh"><b id="mgt"></b><span id="mgs"></span><span id="mgm"></span><button id="mgz" aria-label="Change size" title="Bigger / smaller">⤢</button><button id="mgmin" aria-label="Minimise" title="Minimise">—</button><button id="mgq" aria-label="Close">✕</button></div><div class="mgw" id="mgw"><canvas id="mgc"></canvas><div class="mgo" id="mgo"></div></div><div class="mgf" id="mgf"></div></div>';
document.body.appendChild(mg);
const mgc = $("mgc"), mgx = mgc.getContext("2d"), mgo = $("mgo");
let G = null;                                            // the running game: {g, M, obj, story, state, raf, last}
const DPR = Math.min(2, window.devicePixelRatio || 1);
const MGW = [384, 520, 720];
let mgz = Math.max(0, Math.min(2, parseInt((() => { try { return localStorage.getItem("bac-mgz"); } catch (e) { return 0; } })(), 10) || 0));   // window size (device setting)
function mgFit(){ if (!G) return; const [w,h] = G.size, small = innerWidth < 700, maxW = small ? innerWidth-12 : MGW[mgz], maxH = small ? innerHeight*.56 : innerHeight-150, s = Math.max(.3, Math.min(maxW/w, maxH/h));
  mgc.style.width = Math.floor(w*s)+"px"; mgc.style.height = Math.floor(h*s)+"px"; $("mgw").style.width = Math.floor(w*s)+"px"; $("mgw").style.height = Math.floor(h*s)+"px"; }
addEventListener("resize", mgFit);
function mgSize(w,h){ G.size = [w,h]; mgc.width = w*DPR; mgc.height = h*DPR; mgFit(); }

/* helpers every game can use (M.*) */
function mgMake(g, story){
  const M = { id:g.id, g, story, score:0, t:0, keys:{}, x:0, y:0, down:false, over:false, w:480, h:540, c:mgx };
  M.size = (w,h) => { M.w = w; M.h = h; mgSize(w,h); };
  M.set = n => { M.score = Math.floor(n); $("mgs").textContent = "Score "+nf(M.score); mgMedalBar(); };
  M.add = n => M.set(M.score+n);
  M.rnd = (a,b) => a + Math.random()*(b-a); M.ri = (a,b) => Math.floor(M.rnd(a,b+1)); M.pick = a => a[Math.floor(Math.random()*a.length)];
  M.flag = () => {};                                        // (the one-off minigame achievements were removed)
  M.end = (sc, note) => { if (G && G.M === M) mgEnd(sc === undefined ? M.score : sc, note); };      // a late timer from a game you already left does nothing
  M.face = (ci,x,y,r,ring) => { const c = mgx, cl = CALLERS[ci], im = mgImg(ci); c.save(); c.beginPath(); c.arc(x,y,r,0,7); c.closePath(); c.fillStyle = cl.color; c.fill();
    if (im.complete && im.naturalWidth) { c.clip(); c.drawImage(im,x-r,y-r,r*2,r*2); } else { c.fillStyle = "#fff"; c.font = "bold "+Math.round(r)+"px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(cl.tag,x,y+1); }
    c.restore(); if (ring) { c.beginPath(); c.arc(x,y,r,0,7); c.lineWidth = 2; c.strokeStyle = ring; c.stroke(); } };
  M.tim = (x,y,r) => { const c = mgx, im = mgImg("tim"); c.save(); c.beginPath(); c.arc(x,y,r,0,7); c.closePath();   // Timrek's sunny badge (like .timf in call/css/style.css)
    const gr = c.createRadialGradient(x,y-r*.36,0,x,y,r*1.15); gr.addColorStop(0,"#ffe88c"); gr.addColorStop(.58,"#ffaa46"); gr.addColorStop(1,"#eb5f19"); c.fillStyle = gr; c.fill();
    if (im.complete && im.naturalWidth) { c.clip(); c.drawImage(im,x-r,y-r,r*2,r*2); } c.restore(); c.beginPath(); c.arc(x,y,r,0,7); c.lineWidth = 2.5; c.strokeStyle = "#ff2b4a"; c.stroke(); };
  M.txt = (s,x,y,size,col,al,w) => { const c = mgx; c.font = (w||"800")+" "+size+"px Nunito,system-ui,sans-serif"; c.fillStyle = col||"#fff"; c.textAlign = al||"center"; c.textBaseline = "middle"; c.fillText(s,x,y); };
  M.rect = (x,y,w,h,col,r) => { const c = mgx; c.fillStyle = col; if (r && c.roundRect) { c.beginPath(); c.roundRect(x,y,w,h,r); c.fill(); } else c.fillRect(x,y,w,h); };
  M.circ = (x,y,r,col) => { const c = mgx; c.beginPath(); c.arc(x,y,r,0,7); c.fillStyle = col; c.fill(); };
  M.beep = (f,d,type,v) => mgBeep(f,d||.08,type,v);
  M.cps = () => cps();
  return M;
}
let mgAC = null;
function mgBeep(f,d,type,v){ try { if (!mgAC) mgAC = new (window.AudioContext||window.webkitAudioContext)(); const vol = VOL.sfx()*(v||.25); if (vol <= 0) return;
  const o = mgAC.createOscillator(), g = mgAC.createGain(); o.type = type||"square"; o.frequency.value = f; g.gain.value = vol*.3; o.connect(g); g.connect(mgAC.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, mgAC.currentTime+d); o.stop(mgAC.currentTime+d+.02); } catch (e) {} }

function mgMedalBar(){ if (!G) return; const g = G.g, sc = G.M.score, m = medalOf(g,sc);
  $("mgm").textContent = (m >= 0 ? MEDAL_IC[m]+" "+MEDALS[m] : "—")+(m < 3 ? "  ·  next "+nf(g.tiers[m+1])+" "+MEDAL_IC[m+1] : ""); }

/* open a game in the docked window (from the offer card or from the Arcade tab) */
function mgPlay(id){
  const g = MGM[id]; if (!g || !MGI[id] || mgOpen) return;
  if (boss || catchC || ev) { toast("Finish what’s happening on the call first!"); return; }
  if (typeof ivA !== "undefined" && ivA) ivAbort();                  // an interruption in progress just gives up quietly
  mgOpen = id; G = {g, size:[480,540], state:"intro", beaten:!!S.gD[id]}; mgOffHide();
  Fx.hide && Fx.hide(); act();
  mg.classList.remove("min"); mg.classList.add("show"); $("mgw").hidden = false; $("mgt").textContent = g.icon+" "+g.name; $("mgs").textContent = ""; $("mgm").textContent = ""; mgSize(480,540);
  mgx.setTransform(DPR,0,0,DPR,0,0); mgx.clearRect(0,0,480,540);
  Aud.game(g.music[0], g.music[1]); mgIntro();
}
const rwTxt = t => { const b = GAME_TIER_BUFF[t]; return "+"+GAME_TIER_MIN[t]+" min of income (at least "+(GAME_TIER_PCT[t]*100).toFixed(1)+"% of what you have earned)"+(b ? " and ×"+b[0]+" for "+(b[1] >= 60 ? Math.round(b[1]/60)+" min" : b[1]+"s") : ""); };
function mgIntro(){
  const g = G.g, got = S.gM[g.id] === undefined ? -1 : S.gM[g.id];
  const tier = g.tiers.map((t,i)=>`<span class="${i <= got ? "got" : ""}" title="${rwTxt(i)}">${MEDAL_IC[i]} ${nf(t)}${i <= got ? " ✓" : ""}</span>`).join("");
  let h = `<div class="mgc"><div class="mgi">${g.icon}</div><h3>${g.name}</h3><p>${g.how}</p><div class="mgtiers">${tier}</div>`;
  h += `<p class="small">${S.gD[g.id] ? "" : `First clear (${MEDAL_IC[0]}): <b>+${(GAME_WIN_BONUS*100).toFixed(1)}% income forever</b>. `}${got >= 3 ? "" : `Platinum (${MEDAL_IC[3]}) also gives <b>+${(GAME_PLAT_BONUS*100).toFixed(0)}% income forever</b>. `}Each medal pays once, ever: ${MEDAL_IC.map((ic,i)=>i <= got ? "" : ic+" "+rwTxt(i)).filter(Boolean).join(" · ") || "you have them all"}.</p>`;
  mgo.innerHTML = h+`<button class="big" data-m="go">▶ Start</button><button data-m="x">Back</button></div>`; mgo.hidden = false;
}
mgo.onclick = e => { const b = e.target.closest("[data-m]"); if (!b || !G) return; const m = b.dataset.m; if (m === "go" || m === "again") mgBegin(); else if (m === "x") mgClose(); };
$("mgq").onclick = () => mgClose();
$("mgz").onclick = () => { mgz = (mgz + 1) % 3; try { localStorage.setItem("bac-mgz", mgz); } catch (e) {} mgFit(); };
$("mgmin").onclick = () => { if (!G) return; const m = !mg.classList.contains("min"); mg.classList.toggle("min", m); $("mgw").hidden = m; $("mgmin").textContent = m ? "▢" : "—";
  if (G.state === "run") { if (m) { G.paused = true; cancelAnimationFrame(G.raf); } else if (G.paused) { G.paused = false; G.last = performance.now(); G.raf = requestAnimationFrame(mgLoop); } } };

function mgBegin(){
  const g = G.g, M = mgMake(g, false); G.M = M; G.state = "run"; G.played = true; mgo.hidden = true; M.size(480,540); mgx.setTransform(DPR,0,0,DPR,0,0);
  M.set(0); try { G.obj = MGI[g.id](M); } catch (e) { console.error(e); mgClose(); return; }
  Aud.game(g.music[0], g.music[1], true); G.last = performance.now(); cancelAnimationFrame(G.raf); G.raf = requestAnimationFrame(mgLoop);
}
function mgLoop(now){
  if (!G || G.state !== "run") return; const M = G.M; let dt = Math.min(.05,(now-G.last)/1e3); G.last = now; M.t += dt;
  try { mgx.setTransform(DPR,0,0,DPR,0,0); mgx.clearRect(0,0,M.w,M.h); G.obj.upd(dt); if (G && G.M === M) G.obj.drw(mgx); } catch (e) { console.error(e); }
  if (G && G.state === "run") G.raf = requestAnimationFrame(mgLoop);
}
function mgEnd(score, note){
  if (!G || G.state !== "run") return; G.state = "over"; cancelAnimationFrame(G.raf); score = Math.max(0, Math.floor(score)); const g = G.g, M = G.M;
  const m = medalOf(g,score), lines = []; M.set(score);
  if (m >= 0) {                                           // ---- rewards: every medal of every game pays once, ever ----
    if (!S.gD[g.id]) { S.gD[g.id] = 1; const v = Math.max(cps()*60*GAME_WIN_MIN, S.tot*GAME_WIN_PCT)+500; pay(v); lines.push(`🎉 First clear! +${(GAME_WIN_BONUS*100).toFixed(1)}% income forever and +${nf(v)} commitment.`); say(`${g.name} beaten! +${(GAME_WIN_BONUS*100).toFixed(1)}% income forever.`, g.icon); }
    const had = S.gM[g.id] === undefined ? -1 : S.gM[g.id];
    if (m > had) { let tot = 0, buff = null; for (let t = had+1; t <= m; t++) { tot += Math.max(cps()*60*GAME_TIER_MIN[t], S.tot*GAME_TIER_PCT[t]); if (GAME_TIER_BUFF[t]) buff = GAME_TIER_BUFF[t]; }
      pay(tot); const parts = [`+${nf(tot)} commitment`];
      if (buff) { const on = Date.now() < buffs.gm; buffs.gx = on ? Math.max(buffs.gx,buff[0]) : buff[0]; buffs.gm = Math.max(on ? buffs.gm : 0, Date.now()+buff[1]*1000); parts.push(`income ×${buff[0]} for ${buff[1]>=60 ? Math.round(buff[1]/60)+" min" : buff[1]+"s"}`); }
      S.gM[g.id] = m; lines.push(`${MEDAL_IC[m]} ${MEDALS[m]} medal reward: ${parts.join(" and ")}.`); if (m === 3) { lines.push(`💎 Platinum! +${(GAME_PLAT_BONUS*100).toFixed(0)}% income forever.`); say(`${g.name}: Platinum! +${(GAME_PLAT_BONUS*100).toFixed(0)}% income forever.`, g.icon); } Aud.bonus("cheer", 8); if (m === 3) setTimeout(() => stamp("guarantee"), 600); }
    else lines.push(`${MEDAL_IC[m]} ${MEDALS[m]}. This medal's reward is already collected.`);
  } else lines.push(`Reach ${MEDAL_IC[0]} Bronze (${nf(g.tiers[0])}) for a reward.`);
  const old = S.arc[g.id] || 0, best = score > old; S.arc[g.id] = Math.max(old,score); S.gS[g.id] = 1;
  if (score > 0 && typeof ArcadeNet !== "undefined") ArcadeNet.submit(g.id, score).then(r => { if (r && r.rank && G && G.g === g) { const e = $("mgrk"); if (e) e.textContent = "🌍 Leaderboard rank #"+r.rank; } });
  save(); checkAch(); ui();
  mgo.innerHTML = `<div class="mgc"><div class="mgi">${m >= 0 ? MEDAL_IC[m] : "💭"}</div><h3>${m >= 0 ? MEDALS[m]+"!" : "Run over"}</h3><p class="mgbig">Score ${nf(score)}</p>${note ? `<p>${note}</p>` : ""}<p class="small">${best ? "🏆 New personal best! " : ""}Best: ${nf(S.arc[g.id])}</p>${lines.map(l=>`<p class="small">${l}</p>`).join("")}<p class="small" id="mgrk"></p><button class="big" data-m="again">↻ Play again</button><button data-m="x">Close</button></div>`;
  mgo.hidden = false;
  if (mg.classList.contains("min")) $("mgmin").click();
}
function mgClose(){
  if (!G) return; cancelAnimationFrame(G.raf); if (G.state === "run") G.state = "over";
  mg.classList.remove("show","min"); mgo.hidden = true; G = null; mgOpen = null; $("mgmin").textContent = "—"; Aud.game(null);
  bossCd = Math.max(bossCd, 20); save(); ui(); if ($("p-arc") && !$("p-arc").hidden) renderArc();
}
/* ---------- 3. Input ---------- */
const mgPt = e => { const r = mgc.getBoundingClientRect(); return [(e.clientX-r.left)*G.M.w/r.width, (e.clientY-r.top)*G.M.h/r.height]; };
["pointerdown","pointermove","pointerup","pointercancel"].forEach(t => mgc.addEventListener(t, e => { if (!G || G.state !== "run") return; const [x,y] = mgPt(e), M = G.M;
  M.x = x; M.y = y; if (t === "pointerdown") { M.down = true; try { mgc.setPointerCapture(e.pointerId); } catch (_) {} } if (t === "pointerup" || t === "pointercancel") M.down = false;
  if (G.obj.ptr) G.obj.ptr(t === "pointerdown" ? "d" : t === "pointermove" ? "m" : "u", x, y); if (t !== "pointermove") e.preventDefault(); }));
mgc.style.touchAction = "none";
const MGKEYS = new Set(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"]);
addEventListener("keydown", e => { if (!G || G.state !== "run") return; if (MGKEYS.has(e.code)) e.preventDefault(); if (e.repeat) { return; } G.M.keys[e.code] = true; if (G.obj.key) G.obj.key(true, e.code); });
addEventListener("keyup", e => { if (!G || G.state !== "run") return; G.M.keys[e.code] = false; if (G.obj.key) G.obj.key(false, e.code); });
addEventListener("blur", () => { if (G && G.M) G.M.keys = {}; });

/* ---------- 4. Arcade tab ---------- */
let arcOpen = null, arcRows = {};
function renderArc(){
  const box = $("arcb"); if (!box) return; const seen = MINIGAMES.filter(g=>S.gS[g.id] || S.gD[g.id]);
  let h = `<p class="small">Optional extras. Each medal pays a small reward once, ever; after that it is high scores and leaderboards. Games unlock as you meet them in the story (${seen.length}/${MINIGAMES.length}).</p><div class="arcg">`;
  h += MINIGAMES.map(g => { const ok = S.gS[g.id] || S.gD[g.id];
    return ok ? `<button class="arcc ${arcOpen===g.id?"on":""}" data-g="${g.id}"><span class="mgi2">${g.icon}</span><b>${g.name}</b><small>${S.arc[g.id] ? "Best "+nf(S.arc[g.id])+" "+(medalOf(g,S.arc[g.id])>=0?MEDAL_IC[medalOf(g,S.arc[g.id])]:"") : "Not played yet"}</small></button>`
      : `<button class="arcc lock" disabled><span class="mgi2">❔</span><b>???</b><small>Not seen yet</small></button>`; }).join("")+"</div>";
  if (arcOpen && MGM[arcOpen]) { const g = MGM[arcOpen], rows = arcRows[arcOpen];
    h += `<div class="arcd"><h3>${g.icon} ${g.name}</h3><p class="small">${g.how}</p><button class="big" data-p="${g.id}">▶ Play</button><h4>🌍 Leaderboard</h4>`;
    h += rows === undefined ? '<p class="small">Loading…</p>' : rows === null ? `<p class="small">${typeof ArcadeNet !== "undefined" && ArcadeNet.on ? "Couldn’t load the leaderboard right now." : "Leaderboards need an account (Log in to see and join them)."}</p>` : rows.length ? `<ol class="arcl">${rows.map(r=>`<li><span><a href="#" class="arcu" data-uid="${esc2(r.id)}">${esc2(r.name)}</a>${r.d ? ` <small>@${esc2(r.d)}</small>` : ""}</span><b>${nf(r.v)}</b></li>`).join("")}</ol>` : '<p class="small">No scores yet. Be the first!</p>'; h += "</div>"; }
  if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
}
const esc2 = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
if ($("arcb")) $("arcb").onclick = e => { const u = e.target.closest("[data-uid]"); if (u) { e.preventDefault(); if (window.BACAcct) BACAcct.openProfile(u.dataset.uid); return; }
  const p = e.target.closest("[data-p]"), c = e.target.closest("[data-g]");
  if (p) { if (!mgOpen && !ended && !cutOn) { mgPlay(p.dataset.p); } return; }
  if (c) { arcOpen = c.dataset.g === arcOpen ? null : c.dataset.g; renderArc(); if (arcOpen && typeof ArcadeNet !== "undefined") { const id = arcOpen; ArcadeNet.top(id).then(r => { arcRows[id] = r; renderArc(); }); } } };
