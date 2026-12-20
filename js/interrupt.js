/* ==========================================================================
   interrupt.js  |  INTERRUPTIONS
   Short, rare things that happen right on the main screen: a Hey, look! that bounces like a
   DVD logo, red badges on the tabs, Allan falling asleep... None of them is fullscreen, none has a
   leaderboard, none is permanent, and the call keeps earning while they run. There is NO skip button
   (they are short), but ignoring one is fine: it simply gives up on its own and costs nothing.

   - the list of interruptions, their reels and the tuning numbers live in config.js (INTERRUPTS, IV_*)
   - each one is an entry in IVG below: { time, start(c), tick(dt,c), stop(c) }
     c = the running interruption: c.body (card area), c.lay (full-screen overlay layer, pointer-events off),
         c.t / c.T (seconds left / total), c.msg(text) sets the card's line, c.touched = true once the player did something
     finish with ivEnd(true, score 0..1, "text") or ivEnd(false, 0, "text")
   - when a new one unlocks (a reel in THIS call) it can appear soon after; then a random one every 8 to 14 minutes.
   - old saves: interruptions for reels you had already passed wait for your next new call (see loadSave in game.js).
   ========================================================================== */
const IVG = {};
let ivA = null, ivCd = 120 + Math.random()*180, ivGap = 0, ivLast = "", ivRaf = 0, ivPrev = 0, ivDone = 0;
const ivCard = document.createElement("div"); ivCard.className = "ivc"; ivCard.hidden = true;
ivCard.innerHTML = '<div class="ivh"><span id="ivi"></span><b id="ivt"></b></div><p id="ivd"></p><div class="ivbody" id="ivbody"></div><div class="ivbar" id="ivbw"><i id="ivbar"></i></div>';
const ivLay = document.createElement("div"); ivLay.className = "ivl";
document.body.append(ivCard, ivLay);
const rr = (a, b) => a + Math.random()*(b-a);
const ciOf = n => CALLERS.findIndex(c => c.name === n);
const ivPick = list => list[Math.random()*list.length|0];
const ivSeen = d => !!(S.iv[d.id] && S.iv[d.id].n);
const ivReel = d => SEG.findIndex(s => s[3] === d.after) + 1;                      // index into STORY
const ivAvail = d => { const ri = ivReel(d); return ri > 0 && S.st > ri && S.secs >= STORY[ri].at && !(S.ivB[d.id] !== undefined && S.run <= S.ivB[d.id]); };
const ivMeet = () => { const a = []; for (let r = 0; r < Math.max(4, unlockedN()); r++) a.push(PROG[r]); return a; };   // callers to show as sprites

function ivCool(dt){ ivCd -= dt; ivGap += dt; }
function ivReady(){
  if (document.querySelector(".tree.show,.modal.show") || (typeof mgOff !== "undefined" && !mgOff.hidden)) return false;
  const av = INTERRUPTS.filter(ivAvail); if (!av.length) return false;
  return ivCd <= 0 || (av.some(d => !ivSeen(d)) && ivGap >= IV_NEW_GAP);
}
function ivBegin(id){
  let d = id && INTERRUPTS.find(x => x.id === id);
  if (!d) { const w = INTERRUPTS.filter(ivAvail).map(x => [x, (ivSeen(x) ? 1 : 6) * (x.id === ivLast ? .1 : 1)]); let r = Math.random()*w.reduce((a, x) => a + x[1], 0);
    for (const [x, k] of w) { if ((r -= k) <= 0) { d = x; break; } } d = d || (w[0] && w[0][0]); }
  if (!d || ivA) return;
  clearTimeout(ivDone); const g = IVG[d.id]; if (!g) return;
  const st = S.iv[d.id] || (S.iv[d.id] = {n:0, w:0}); st.n++;
  ivA = {d, g, t:g.time, T:g.time, fin:false, touched:false, el:0, body:$("ivbody"), lay:ivLay};
  ivA.msg = s => { $("ivd").innerHTML = s; };
  $("ivi").textContent = d.icon; $("ivt").textContent = d.name; $("ivbody").innerHTML = ""; $("ivbw").style.display = ""; ivCard.classList.remove("win", "lose"); ivCard.hidden = false;
  ivLay.innerHTML = ""; ivA.msg(d.how);
  g.start(ivA); $("ivbar").style.width = "100%"; ivPrev = performance.now(); cancelAnimationFrame(ivRaf); ivRaf = requestAnimationFrame(ivLoop); act(); save();
}
function ivLoop(ts){
  const c = ivA; if (!c) return;
  const dt = Math.max(0, Math.min(.1, (ts - ivPrev)/1e3)); ivPrev = ts;
  const paused = cutOn || pickOpen || document.hidden || ended || $("modal").classList.contains("show");
  if (!paused) {
    c.t -= dt; c.el += dt; if (c.g.tick) c.g.tick(dt, c);
    if (ivA === c && !c.fin) { $("ivbar").style.width = Math.max(0, c.t/c.T*100) + "%"; if (c.t <= 0) (c.g.late ? c.g.late(c) : ivEnd(false, 0, "It gave up on its own. No harm done.")); }
  }
  if (ivA === c) ivRaf = requestAnimationFrame(ivLoop);
}
function ivEnd(ok, score, msg){
  const c = ivA; if (!c || c.fin) return; c.fin = true; ivA = null; cancelAnimationFrame(ivRaf);
  try { c.g.stop && c.g.stop(c); } catch (e) {}
  ivLay.innerHTML = ""; ivGap = 0; ivCd = rr(IV_GAP[0], IV_GAP[1]); ivLast = c.d.id;
  const st = S.iv[c.d.id]; let g = 0, sc = Math.max(0, Math.min(1, score || 0));
  if (ok) { st.w++; g = Math.max(IV_PAY_FLOOR*(.5 + sc), cps()*(IV_PAY_SECS[0] + (IV_PAY_SECS[1]-IV_PAY_SECS[0])*sc)); pay(g); Aud.bonus && Aud.bonus("cheer", 3); }
  else if (!c.touched) S.ivX.ghost = (S.ivX.ghost || 0) + 1;
  $("ivbody").innerHTML = ""; $("ivbw").style.display = "none"; ivCard.classList.add(ok ? "win" : "lose");
  $("ivd").innerHTML = (ok ? "✔ " : "") + msg + (ok ? `<br><b>+${nf(g)} commitment</b>` : "");
  say(ok ? `${c.d.name}: ${msg} +${nf(g)} commitment.` : `${c.d.name}: ${msg}`, c.d.icon);
  clearTimeout(ivDone); ivDone = setTimeout(() => { if (!ivA) ivCard.hidden = true; }, ok ? 4200 : 3200);
  save(); checkAch(); ui();
}
function ivAbort(){ const c = ivA; if (!c) return; c.fin = true; ivA = null; cancelAnimationFrame(ivRaf); try { c.g.stop && c.g.stop(c); } catch (e) {} ivLay.innerHTML = ""; ivCard.hidden = true; clearTimeout(ivDone); ivCd = Math.max(ivCd, 240); }

const ivBtn = (txt, cls) => { const b = document.createElement("button"); b.className = cls || ""; b.innerHTML = txt; return b; };
const ivOn = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); return () => t.removeEventListener(ev, fn, o); };
const ivClean = c => { c.off = c.off || []; return f => c.off.push(f); };
const ivStop = c => { (c.off || []).forEach(f => f()); c.off = []; };

/* ---------------------------------------------------------------- 1. Roll Call */
IVG.roll = { time: 40,
  start(c){
    const k = ivPick([3,3,4,4,4,5,5,6,6,7]), N = 24, mort = ciOf("Mortimer"), slack = N - 2 - (k-1)*3;
    const s = Array.from({length:k}, () => Math.floor(Math.random()*(slack+1))).sort((a,b) => a-b), at = new Set(s.map((v,i) => 1 + v + 3*i));
    const others = ivMeet().filter(i => i !== mort);
    c.k = k; c.q = Array.from({length:N}, (_, i) => at.has(i) ? mort : ivPick(others)); c.i = 0; c.next = .6; c.fl = []; c.phase = "watch";
    c.msg("Mortimer is taking attendance. Count how many times <b>he</b> (the turtle) walks by. Don’t lose count!");
    ivLay.innerHTML = '<div class="ivlane"></div>';
  },
  tick(dt, c){
    if (c.phase === "watch") { c.next -= dt; if (c.next <= 0 && c.i < c.q.length) { c.next += .6; const e = document.createElement("div"); e.className = "ivrs"; e.innerHTML = pw(c.q[c.i++], 58); e.style.transform = `translateX(${innerWidth + 70}px)`; ivLay.appendChild(e); c.fl.push({e, x:innerWidth + 70}); } }
    const sp = Math.max(150, innerWidth/6.5); c.fl.forEach(f => { f.x -= sp*dt; f.e.style.transform = `translateX(${f.x}px)`; }); c.fl = c.fl.filter(f => { if (f.x < -90) { f.e.remove(); return false; } return true; });
    if (c.phase === "watch" && c.i >= c.q.length && !c.fl.length) {
      c.phase = "ask"; c.msg("How many times did Mortimer 🐢 walk past?"); const opts = new Set([c.k]); while (opts.size < 4) { const v = c.k + ((Math.random()*5|0) - 2); if (v >= 1 && v <= 9) opts.add(v); }
      const row = document.createElement("div"); row.className = "ivrow"; [...opts].sort((a,b) => a-b).forEach(v => { const b = ivBtn(v, "big"); b.onclick = () => { c.touched = true; if (v === c.k) { if (c.k >= 7) S.ivX.mort = 1; ivEnd(true, .5 + .5*Math.max(0, c.t)/c.T, `Exactly ${c.k}. Mortimer is honoured.`); } else ivEnd(false, 0, `It was ${c.k}. Mortimer will let it slide.`); }; row.appendChild(b); }); c.body.appendChild(row); }
  },
  late(c){ ivEnd(false, 0, `Roll call ended. It was ${c.k}.`); }
};

/* ---------------------------------------------------------------- 2. Bad Reception */
IVG.tune = { time: 32,
  start(c){
    c.who = ivPick(ivMeet()); c.f0 = rr(32, 68); c.ph = [rr(0, 6.3), rr(0, 6.3)]; c.prog = 0; c.tt = 0;
    c.msg(`<b>${CALLERS[c.who].name}</b> is breaking up! Drag the dial until they come in clear. The signal drifts, so keep nudging it.`);
    c.body.innerHTML = `<div class="ivtv"><div class="ivpic" id="ivpic">${pw(c.who, 84)}</div><div class="ivst" id="ivst"></div></div><input id="ivdial" class="ivdial" type="range" min="0" max="100" step="0.1" value="${Math.random() < .5 ? 6 : 94}"><div class="ivrow"><small id="ivfm"></small><div class="ivprog"><i id="ivpg"></i></div></div>`;
    c.dial = $("ivdial"); c.dial.oninput = () => { c.touched = true; };
  },
  tick(dt, c){
    c.tt += dt; const f = c.f0 + 14*Math.sin(c.tt*.5 + c.ph[0]) + 5*Math.sin(c.tt*1.15 + c.ph[1]), v = +c.dial.value, q = Math.max(0, 1 - Math.abs(v - f)/20);
    $("ivpic").style.filter = `blur(${((1-q)**1.3*11).toFixed(1)}px) saturate(${(.3 + q*.7).toFixed(2)})`; $("ivst").style.opacity = ((1-q)*.85).toFixed(2); $("ivfm").textContent = (88 + v*.2).toFixed(1) + " MHz";
    if (q > .82) c.prog += dt; else c.prog = Math.max(0, c.prog - dt*.4);
    $("ivpg").style.width = Math.min(100, c.prog/3.2*100) + "%";
    if (c.prog >= 3.2) { if (c.t >= 15) S.ivX.clr = 1; ivEnd(true, c.t/c.T, `${CALLERS[c.who].name} is loud and clear.`); }
  },
  late(c){ ivEnd(false, 0, `${CALLERS[c.who].name} dropped off the call. They’ll call back.`); }
};

/* ---------------------------------------------------------------- 3. The Countdown */
IVG.count = { time: 12,
  start(c){
    c.from = rr(5.5, 8.5); c.T = c.t = c.from + 1.3; c.done = false; $("ivbw").style.display = "none";
    c.msg("Timer is counting down to midnight. Hit <b>STOP</b> at exactly <b>0.00</b>. The numbers vanish before the end, so feel the rhythm. (Space also works.)");
    c.body.innerHTML = '<div class="ivbig" id="ivcn"></div><button class="big ivstop" id="ivstop">⏹ STOP</button>'; ivClean(c)(ivOn(window, "keydown", e => { if ((e.code === "Space" || e.key === "Enter") && ivA === c) { e.preventDefault(); c.go(); } }, true));
    c.go = () => { if (c.done) return; c.done = true; c.touched = true; const rem = c.from - c.el - Math.min(.034, (performance.now() - ivPrev)/1e3), err = Math.abs(rem), side = rem > 0 ? "early" : "late";
      $("ivcn").textContent = rem.toFixed(2);
      if (err < .03) S.ivX.fp = 1;
      if (err < .5) ivEnd(true, err < .03 ? 1 : err < .12 ? .85 : err < .3 ? .55 : .25, err < .03 ? `${err.toFixed(2)}s ${side}. Frame perfect!` : `${err.toFixed(2)}s ${side}. Close enough for Timer.`);
      else ivEnd(false, 0, `${err.toFixed(1)}s ${side}. Timer has seen better.`); };
    $("ivstop").onclick = c.go;
  },
  tick(dt, c){ const rem = c.from - c.el; $("ivcn").textContent = c.done ? $("ivcn").textContent : rem > 2.6 ? rem.toFixed(2) : "?.??"; },
  stop(c){ ivStop(c); },
  late(c){ ivEnd(false, 0, "Midnight came and went. Happy New Year anyway."); }
};

/* ---------------------------------------------------------------- 4. Notification Storm */
IVG.ping = { time: 26,
  start(c){
    c.tabs = [...document.querySelectorAll("#tabs button")]; c.cnt = new Map(c.tabs.map(b => [b, 0])); c.sent = 0; c.cleared = 0; c.next = 1;
    c.msg("The call is blowing up! 🔔 Red badges land on the tabs. Open each tab to clear it. Get all 10.");
    c.body.innerHTML = '<div class="ivbig" id="ivpn"></div>';
    ivClean(c)(ivOn($("tabs"), "click", e => { const b = e.target.closest("button"); if (!b || !c.cnt.has(b)) return; const n = c.cnt.get(b); if (n) { c.cnt.set(b, 0); b.removeAttribute("data-ping"); c.cleared += n; c.touched = true; } }, true));
    c.show = () => { $("ivpn").textContent = `${c.cleared}/10 cleared`; };
    c.show();
  },
  tick(dt, c){
    c.next -= dt; if (c.sent < 10 && c.next <= 0) { c.next = rr(.8, 1.7); const b = ivPick(c.tabs), n = c.cnt.get(b) + 1; c.cnt.set(b, n); b.dataset.ping = n; c.sent++; b.scrollIntoView && b.scrollIntoView({block:"nearest", inline:"nearest"}); }
    c.show(); const open = [...c.cnt.values()].reduce((a, n) => a + n, 0);
    if (c.sent >= 10 && !open) { if (c.cleared === 10) S.ivX.inb = 1; ivEnd(true, .4 + .6*c.t/c.T, "Inbox zero. Peace at last."); }
  },
  stop(c){ ivStop(c); c.tabs.forEach(b => b.removeAttribute("data-ping")); },
  late(c){ const open = [...c.cnt.values()].reduce((a, n) => a + n, 0); if (c.cleared >= 8) ivEnd(true, .3, `Cleared ${c.cleared} of 10. Good enough.`); else ivEnd(false, 0, `${open || 10 - c.cleared} notifications left unread. Muted.`); }
};

/* ---------------------------------------------------------------- 5. Screensaver (the real Hey, look! bounces like a DVD logo) */
IVG.dvd = { time: 34,
  start(c){
    const h = $("hey"), r = h.getBoundingClientRect(), ph = document.createElement("div"); ph.style.height = r.height + "px"; ph.style.marginTop = getComputedStyle(h).marginTop; ph.style.gridColumn = "1/-1"; h.parentNode.insertBefore(ph, h); document.body.appendChild(h);   // moved to the page itself so no card can paint over it
    c.ph = ph; c.h = h; c.bw = 150; c.bh = 62; h.classList.add("ivdvd"); h.style.width = c.bw + "px"; h.style.height = c.bh + "px";
    c.W = () => Math.max(60, document.documentElement.clientWidth - c.bw); c.H = () => Math.max(60, innerHeight - c.bh);
    c.x = Math.min(c.W(), Math.max(0, r.left)); c.y = Math.min(c.H(), Math.max(0, r.top)); c.dx = Math.random() < .5 ? 1 : -1; c.dy = Math.random() < .5 ? 1 : -1;
    c.mark = document.createElement("div"); c.mark.className = "ivcorner"; ivLay.appendChild(c.mark); c.plans = 0; c.pt = 0;
    c.msg("Timer left the screensaver on! Click <b>Hey, look!</b> right as it hits the <b>glowing corner</b>. (You can still click it any time for normal income.)");
    c.plan = () => {                                             // choose speeds so the button reaches a corner exactly T seconds from now
      const W = c.W(), H = c.H(); let best = null;
      for (let k = 0; k < 60 && !best; k++) { const T = rr(6.5, 9.5), dx = Math.random() < .5 ? 1 : -1, dy = Math.random() < .5 ? 1 : -1, bx = dx > 0 ? W - c.x : c.x, by = dy > 0 ? H - c.y : c.y;
        let vx = 0, vy = 0, nx = -1, ny = -1; for (let n = 0; n < 4; n++) { const v = (bx + n*W)/T; if (v >= 90 && v <= 270) { vx = v; nx = n; break; } } for (let n = 0; n < 4; n++) { const v = (by + n*H)/T; if (v >= 55 && v <= 230) { vy = v; ny = n; break; } }
        if (nx >= 0 && ny >= 0) best = {T, dx, dy, vx, vy, ex: (dx > 0) === (nx % 2 === 0) ? W : 0, ey: (dy > 0) === (ny % 2 === 0) ? H : 0}; }
      best = best || {T:8, dx:1, dy:1, vx:W/8*2.0, vy:H/8*2.0, ex:W, ey:H};
      c.dx = best.dx; c.dy = best.dy; c.vx = best.vx; c.vy = best.vy; c.pt = best.T; c.plans++; c.cx = best.ex; c.cy = best.ey; c.mark.style.transform = `translate(${c.cx - 14}px,${c.cy - 14}px)`; c.mark.classList.remove("on"); void c.mark.offsetWidth; c.mark.classList.add("on"); };
    c.plan();
    ivClean(c)(ivOn(h, "click", () => { c.touched = true; const W = c.W(), H = c.H(), dx = Math.min(c.x, W - c.x), dy = Math.min(c.y, H - c.y), d = Math.hypot(dx, dy);
      if (dx <= 85 && dy <= 85) { S.ivX.cor = 1; if (d < 26) S.ivX.pix = 1; ivEnd(true, d < 26 ? 1 : d < 55 ? .8 : .55, d < 26 ? "💥 DEAD CENTRE CORNER!" : "💥 Corner hit!"); } }));
    c.place = () => { c.h.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`; }; c.place();
  },
  tick(dt, c){
    const W = c.W(), H = c.H(); c.x += c.dx*c.vx*dt; c.y += c.dy*c.vy*dt;
    if (c.x < 0) { c.x = -c.x; c.dx = 1; } if (c.x > W) { c.x = 2*W - c.x; c.dx = -1; } if (c.y < 0) { c.y = -c.y; c.dy = 1; } if (c.y > H) { c.y = 2*H - c.y; c.dy = -1; }
    c.x = Math.max(0, Math.min(W, c.x)); c.y = Math.max(0, Math.min(H, c.y));
    c.pt -= dt; if (c.pt <= -1.1) { if (c.plans >= 3) { c.t = Math.min(c.t, .01); } else c.plan(); }
    c.place();
  },
  stop(c){ ivStop(c); const h = c.h; h.classList.remove("ivdvd"); h.style.width = h.style.height = h.style.transform = ""; if (c.ph) c.ph.replaceWith(h); },
  late(c){ ivEnd(false, 0, "No corner this time. The logo bounces on without you.") }
};

/* ---------------------------------------------------------------- 6. Tech Support */
const IV_POPS = [["🎉 Congratulations!", "You are the 1,000,000th caller. Your prize: one (1) bagel."], ["⬆️ Update available", "Wabadable 2.0 is ready. Have you tried restarting?"], ["👀 Timrek viewed your profile", "He has read your terms of service."], ["🔥 Hot callers near you", "Mortimer is 0 km away."], ["🥄 Spoon.exe stopped responding", "The handleless spoon could not be found."], ["🔋 Battery low", "Your handleless spoon needs batteries. Sold separately."], ["📢 Rate us", "Scale of one to incredible?"], ["🛒 Flash sale", "Utensils Minus: now 100% less handle."], ["⚠️ Warning", "Your call will end in 0 days. It’s fine."]];
IVG.pop = { time: 34,
  start(c){
    c.total = 7; c.spawned = 0; c.open = 0; c.next = .6; c.z = 187; c.wins = new Set();
    c.msg("Jakob’s tech support! Close every pop-up before they pile up. Watch out for the fakes.");
    c.spawn = virus => {
      const e = document.createElement("div"), m = virus ? ["💾 FREE RAM", "Download more RAM! 100% safe. Definitely not a virus."] : ivPick(IV_POPS), W = innerWidth, H = innerHeight, w = Math.min(250, W - 20);
      const sneaky = !virus && Math.random() < .35;
      e.className = "ivw"; e.style.cssText = `width:${w}px;left:${rr(8, Math.max(9, W - w - 8))}px;top:${rr(60, Math.max(61, H - 260))}px;z-index:${++c.z}`;
      e.innerHTML = `<div class="ivwt"><span>${m[0]}</span>${sneaky ? '<button class="ivfake" aria-label="close">✕</button>' : '<button class="ivx" aria-label="close">✕</button>'}</div><div class="ivwb"><p>${m[1]}</p>${virus ? '<button class="ivdl">⬇ DOWNLOAD</button>' : ""}${sneaky ? '<button class="ivx ivxs" aria-label="close">✕</button>' : ""}</div>`;
      e.onclick = ev => { const b = ev.target.closest("button"); if (!b) return; c.touched = true;
        if (b.classList.contains("ivx")) { e.remove(); c.open--; }
        else if (b.classList.contains("ivfake")) { e.classList.remove("shake"); void e.offsetWidth; e.classList.add("shake"); }
        else if (b.classList.contains("ivdl")) { S.ivX.vir = 1; e.remove(); c.open--; c.spawn(); c.spawn(); } };
      ivLay.appendChild(e); c.open++; c.spawned++; };
    ivLay.className = "ivl ivlp";
  },
  tick(dt, c){
    c.next -= dt; if (c.spawned < c.total && c.next <= 0) { c.next = rr(1, 1.7); c.spawn(c.spawned === 3); }
    if (c.spawned >= c.total && c.open <= 0) ivEnd(true, .4 + .6*c.t/c.T, "All closed. Have you tried restarting? Jakob says yes.");
    else if (c.open >= 9) ivEnd(false, 0, "Too many windows. Jakob will take it from here.");
  },
  stop(c){ ivLay.className = "ivl"; },
  late(c){ ivEnd(false, 0, "The pop-ups won. Jakob closes them for you.") }
};

/* ---------------------------------------------------------------- 7. Shh, Allan is AFK */
IVG.afk = { time: 16,
  start(c){
    c.touched = true; c.who = ciOf("Allan"); c.w = 0;
    c.msg("Allan fell asleep on the call. Don’t wake him: <b>no clicking, tapping or typing</b> until he wakes up on his own.");
    ivLay.innerHTML = `<div class="ivdim"></div><div class="ivsl">${pw(c.who, 92)}<div class="ivz"><i>z</i><i>Z</i><i>z</i></div></div>`;
    c.body.innerHTML = '<div class="ivbig" id="ivsh"></div>';
    const wake = e => { if (c.el < 1.2 || c.fin || ivA !== c) return; ivEnd(false, 0, "😳 He woke up. Rude."); S.ivX.wake = (S.ivX.wake || 0) + 1; document.body.classList.add("ivshake"); setTimeout(() => document.body.classList.remove("ivshake"), 500); };
    ivClean(c)(ivOn(window, "pointerdown", wake, true)); ivClean(c)(ivOn(window, "keydown", wake, true)); ivClean(c)(ivOn(window, "wheel", wake, {capture:true, passive:true})); ivClean(c)(ivOn(window, "touchstart", wake, {capture:true, passive:true}));
  },
  tick(dt, c){ $("ivsh").textContent = "Shhh… " + Math.ceil(Math.max(0, c.t)) + "s"; },
  stop(c){ ivStop(c); },
  late(c){ ivEnd(true, .6 + (c.el > 0 ? .0 : 0), "Allan slept through it. Everyone breathes out.") }
};

/* ---------------------------------------------------------------- 8. Peter's Cat */
IVG.cat = { time: 34,
  start(c){
    c.msg("Peter’s cat got into the game! Find it. It’s hiding on top of something. Move around and the hints get warmer.");
    c.hint = document.createElement("div"); c.hint.className = "ivbig"; c.hint.style.fontSize = "20px"; c.body.appendChild(c.hint); c.px = -999; c.py = -999; c.mv = 0;
    const b = document.createElement("button"); b.className = "ivcat"; b.textContent = "🐈"; b.setAttribute("aria-label", "the cat"); b.style.pointerEvents = "auto"; ivLay.appendChild(b); c.cat = b;
    b.onclick = e => { e.stopPropagation(); c.touched = true; if (c.el < 8) S.ivX.cat = 1; ivEnd(true, 1 - c.el/c.T*.8, c.el < 8 ? `Found in ${c.el.toFixed(1)}s. Pspspsps!` : "Found it. Peter sends his thanks."); };
    const upd = e => { c.px = e.clientX; c.py = e.clientY; c.touched = true; }; ivClean(c)(ivOn(window, "pointermove", upd, true)); ivClean(c)(ivOn(window, "pointerdown", upd, true));
    c.move = () => { const sel = "#tabs button,#upg > *,#shop > *,.tiles > *,.nar,#av,.clock,#stabbar,#sub2,.small,.bq button"; const els = [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 24 && r.height > 14 && r.top > 40 && r.bottom < innerHeight - 24 && r.left > 0 && r.right < innerWidth && e.offsetParent; });
      c.on = els.length ? ivPick(els) : null; c.fx = rr(.1, .9); c.fy = rr(.2, .85); c.mv = rr(9, 12); };
    c.move();
  },
  tick(dt, c){
    c.mv -= dt; if (c.mv <= 0) { c.move(); c.flash = 1.6; }
    let x = innerWidth/2, y = innerHeight/2; if (c.on && c.on.isConnected) { const r = c.on.getBoundingClientRect(); if (r.width) { x = r.left + r.width*c.fx; y = r.top + r.height*c.fy; } else c.move(); } else c.move();
    c.cat.style.transform = `translate(${(x - 15).toFixed(0)}px,${(y - 15).toFixed(0)}px)`; c.flash = Math.max(0, (c.flash || 0) - dt);
    const d = Math.hypot(c.px - x, c.py - y); c.hint.textContent = c.flash > 0 ? "😼 It moved!" : c.px < -900 ? "👆 Tap or point around for hints" : d < 70 ? "🔥 Burning!" : d < 160 ? "🌡️ Hot" : d < 340 ? "🙂 Warm" : "🥶 Cold";
  },
  late(c){ ivEnd(false, 0, "The cat is fine. It was on the clock the whole time.") }
};

/* ---------------------------------------------------------------- 9. Terms of Service */
const IV_TERMS = ["§1. By continuing to exist on this call you accept these terms.", "§2. Timrek the Terrible is not reading these terms. He wrote them.", "§3. All bagels remain the property of the bagel.", "§4. Mortimer reserves the right to do some self-recollection.", "§5. The handleless spoon is not for soup.", "§6. Any mention of the word “incredible” must be followed by “never too”.", "§7. The BAC guarantee does not apply to guarantees.", "§8. Hey, look. That is the whole clause.", "§9. Val’s RNGdle rolls are final, unless they are Legendary, in which case they are loud.", "§10. Octopi start with zero hearts. This is not legal advice.", "§11. If the call ends, Timrek takes the chair and also the snacks.", "§12. Wabadable.", "§13. Allan may be AFK at any time. Do not ping him.", "§14. Peter’s cat may sit on any part of this document.", "§15. Goobers are exempt from § 3, § 4 and § 5.", "§16. Terms are subject to change without notice, or with notice in a very small font.", "§17. Brandon will provide an aquatic fact on request. Nobody will request one.", "§18. Everything above is binding, except the parts that are not."];
IVG.tos = { time: 45,
  start(c){
    const rev = Math.random() < .5, key = rev ? "§★. Clause of Opposites. For this document only, pressing AGREE counts as disagreeing and pressing DISAGREE counts as agreeing. Timrek would like you to agree." : "§★. Clause of Plainness. Agree means agree and disagree means disagree. Timrek would like you to agree. He is tired.";
    c.ok = rev ? "dis" : "agr"; const pool = IV_TERMS.slice().sort(() => Math.random() - .5).slice(0, 12).sort((x, y) => parseInt(x.slice(1)) - parseInt(y.slice(1))), pine = "§☆. If you have read this far, click the <span class=\"ivpine\" role=\"button\" tabindex=\"0\">🍍 pineapple</span> for a free bagel.";
    const at = 3 + (Math.random()*5|0), at2 = at + 2 + (Math.random()*4|0); const rows = pool.map(t => `<p>${t}</p>`); rows.splice(at, 0, `<p>${key}</p>`); rows.splice(at2, 0, `<p>${pine}</p>`);
    c.msg(TIMF + " <b>Timrek the Terrible</b> says agree to his terms or he’s hosting. Read them. Then press the right button.");
    c.body.innerHTML = `<div class="ivtos" id="ivtos">${rows.join("")}<div class="ivrow"><button class="big" data-r="agr">Agree</button><button class="big" data-r="dis">Disagree</button></div></div><small>↓ scroll</small>`;
    $("ivtos").onclick = e => { c.touched = true; if (e.target.classList.contains("ivpine")) { if (!c.pine) { c.pine = 1; S.ivX.pine = 1; const g = cps()*12 + 100; pay(g); toast("🍍 You read the fine print! Free bagel: +" + nf(g)); e.target.textContent = "🍍 (eaten)"; } return; }
      const b = e.target.closest("[data-r]"); if (!b) return; if (b.dataset.r === c.ok) ivEnd(true, .6 + .4*c.t/c.T, "You read it. Timrek is furious."); else c.lost("You pressed the wrong one. He’s hosting."); };
    c.lost = m => { buffs.ivt = Date.now() + 20000; ivEnd(false, 0, m + " Income −25% for 20s."); };
  },
  late(c){ c.lost("Too slow. Timrek just took the chair.") }
};
