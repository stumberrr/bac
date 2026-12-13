/* mgames2.js | minigames 7-12: Four Million Seconds (Dino), Geometry Dash-In, Two Birds (Flappy), Too Incredible Match (Memory), Connect Four vs Mortimer, Crossy Call */

/* ---------- Four Million Seconds: a GRAVITY-FLIP runner. Tap to flip between the floor and the ceiling. Ads sit on the floor, lag spikes hang from the ceiling ---------- */
MGI.dino = M => {
  M.size(480,540); const GY = 400, CY = 150, PH = 36; let ci = M.ri(0,NC-1), side = 0, fl = 1, dist = 0, speed = 250, obs = [], nextX = 560, dead = false, flips = 0;     // fl = 1 floor ... 0 ceiling (animated)
  const flip = () => { if (dead) return; side = 1-side; flips++; M.beep(side ? 300 : 460,.06,"triangle"); };
  const spawn = () => { const s2 = Math.random() < .62 ? 1-side0 : side0; side0 = s2; const o = {s:s2, w:M.ri(26,44), h:M.ri(42,78), ci:M.ri(0,NC-1)}; o.x = nextX; obs.push(o); nextX += speed*M.rnd(.5,.95)+90; }; let side0 = 0;
  return {
    dbg:()=>({side,fl,speed,dead,obs}),
    ptr(t){ if (t === "d") flip(); }, key(d,k){ if (d && (k === "Space" || k === "ArrowUp" || k === "ArrowDown" || k === "KeyW" || k === "KeyS")) flip(); },
    upd(dt){ if (dead) return; speed = Math.min(600, 250+dist*.04); dist += speed*dt; M.set(Math.floor(dist/12)); nextX -= speed*dt;
      const goal = side ? 0 : 1; fl += Math.sign(goal-fl)*Math.min(Math.abs(goal-fl),dt/.13);                // the flip itself takes 0.13s; obstacles only sit at the ends, so the middle is safe
      while (nextX < 560) spawn();
      const top = CY+(GY-PH-CY)*fl, px = 70, pw = 30;
      for (const o of obs) { o.x -= speed*dt; const y0 = o.s === 0 ? GY-o.h : CY, y1 = o.s === 0 ? GY : CY+o.h;
        if (o.x < px+pw-6 && o.x+o.w > px+6 && top+PH-4 > y0 && top+4 < y1) { dead = true; M.beep(110,.3,"sawtooth"); setTimeout(() => M.end(M.score, `You ran ${nf(Math.floor(dist/12))} m.`), 600); return; } }
      obs = obs.filter(o => o.x > -60); },
    drw(c){ M.rect(0,0,480,540,"#1a1830"); M.rect(0,GY,480,3,"#ffffff66"); M.rect(0,CY-3,480,3,"#ffffff66"); for (let i = 0; i < 12; i++) { M.rect(((i*97-dist*.4)%520+520)%520-20,GY+14+(i%3)*10,18,2,"#ffffff22"); M.rect(((i*71-dist*.5)%520+520)%520-20,CY-14-(i%3)*10,18,2,"#ffffff22"); }
      M.txt("Distance "+nf(Math.floor(dist/12))+" m",10,24,18,"#fff","left");
      const top = CY+(GY-PH-CY)*fl; M.rect(70,top,30,PH,"#2e3050",6); M.face(ci,85,top+PH/2,16,dead ? "#ff5d73" : "#fff");
      for (const o of obs) { if (o.s === 0) { M.rect(o.x,GY-o.h,o.w,o.h,"#b8423f",6); M.txt("AD",o.x+o.w/2,GY-o.h+14,12,"#fff"); M.face(o.ci,o.x+o.w/2,GY-o.h/2+8,Math.min(11,o.w/2-4)); } else { M.rect(o.x,CY,o.w,o.h,"#7a3b8f",6); M.txt("LAG",o.x+o.w/2,CY+o.h-14,11,"#fff"); M.face(o.ci,o.x+o.w/2,CY+o.h/2-6,Math.min(11,o.w/2-4)); } }
      M.txt("Tap / Space = flip floor ⇄ ceiling",240,512,13,"#9ab"); } };
};

/* ---------- Geometry Dash-In: a beat-locked level. The cube jumps for exactly ONE BEAT of the song, so tap on the beat. The song is the clock (and it restarts with every attempt) ---------- */
MGI.dash = M => {
  M.size(480,540); const GY = 400, SPD = 330, T0 = 2, P = DASH_BEAT, ST = CHART_DASH2, NS = ST.length, VY = 680, GRAV = 2*VY/P, MAXA = 4;
  let attempt = 1, y = 0, vy = 0, rot = 0, ci = M.ri(0,NC-1), dead = 0, passed = 0, best = 0, done = false, flash = 0, buf = 0, phase = "ready", est = T0, lastPos = -1, lastWall = 0, readyAt = performance.now(), cal = 0, ring = 0, hits = 0;
  try { cal = parseFloat(localStorage.getItem("bac-dashcal")) || 0; } catch (e) {}
  const jump = () => { if (y === 0 && !dead && phase === "run") { vy = VY; M.beep(520,.05,"triangle"); buf = 0; } else if (phase === "run") buf = .12; };
  const begin = () => { phase = "ready"; readyAt = performance.now(); est = T0; lastPos = -1; };
  const restart = () => { attempt++; y = vy = 0; passed = 0; dead = 0; ci = M.ri(0,NC-1); buf = 0; begin(); Aud.game(M.g.music[0], M.g.music[1], true); };
  const audioNow = () => { const p = Aud.pos(); if (p < 0) return -1; const w = performance.now()/1e3; if (p !== lastPos) { lastPos = p; lastWall = w; } return lastPos+(w-lastWall); };      // the song's own clock, smoothed between audio updates
  const nudge = d => { cal = Math.max(-.25,Math.min(.25,cal+d)); try { localStorage.setItem("bac-dashcal",String(cal)); } catch (e) {} };
  return {
    dbg:()=>({ST,now:est,y,dead,SPD,done,phase,P}),
    ptr(t){ if (t === "d") jump(); }, key(d,k){ if (d && (k === "Space" || k === "ArrowUp" || k === "KeyW")) jump(); if (d && k === "BracketLeft") nudge(-.02); if (d && k === "BracketRight") nudge(.02); },
    upd(dt){ if (done) return;
      if (dead) { dead -= dt; if (dead <= 0) { if (attempt >= MAXA) { done = true; M.end(best, best >= M.g.tiers[3] ? "Level complete!" : `Best run: ${Math.round(best/6)}% of the level.`); } else restart(); } return; }
      if (phase === "ready") { const a = audioNow(); const wait = performance.now()-readyAt;           // wait for the song to actually be playing from the start, then go
        if ((a >= 0 && a >= T0-.05 && a < T0+.6) || wait > (Aud.now() === M.g.music[0] ? 4000 : 1000)) { phase = "run"; est = a >= 0 ? a : T0; } return; }
      const a = audioNow(); est = a >= 0 ? a+cal : est+dt;
      if (buf > 0) buf -= dt;
      if (y > 0 || vy > 0) { vy -= GRAV*dt; y += vy*dt; rot += dt*(Math.PI/2)/P; if (y <= 0) { y = 0; vy = 0; rot = Math.round(rot/(Math.PI/2))*(Math.PI/2); if (buf > 0 || M.down || M.keys.Space || M.keys.ArrowUp) { vy = VY; buf = 0; } } }
      else if (buf > 0 || ((M.down || M.keys.Space || M.keys.ArrowUp) && y === 0)) { vy = VY; buf = 0; }
      const now = est; passed = 0; for (let i = 0; i < NS; i++) { const cx = 90+(ST[i].t-now)*SPD, n = ST[i].k, w = n === 2 ? 64 : n === 3 ? 44 : 34, h = n === 3 ? 40 : 34;
        if (cx+w/2 < 76) { passed++; continue; }
        if (cx > 520) break; if (104 > cx-w/2+5 && 76 < cx+w/2-5 && y < h-8) { dead = .6; flash = 1; M.beep(120,.35,"sawtooth"); best = Math.max(best, Math.floor(passed/NS*540)); return; } }
      const sc = Math.floor(passed/NS*540); if (now > ST[NS-1].t+1.5) { done = true; M.set(600); setTimeout(() => M.end(600,"Level complete! 100%"), 300); return; } M.set(Math.max(sc,best)); best = Math.max(best,sc); },
    drw(c){ const now = est, bp = ((now-DASH_BEAT0)%P+P)%P/P, pulse = Math.max(0,1-bp*3.2); M.rect(0,0,480,540,"#0d1b3a"); c.globalAlpha = pulse*.28; M.rect(0,0,480,540,"#3b6dff"); c.globalAlpha = 1;
      for (let i = 0; i < 8; i++) M.rect(((i*160-now*60)%640+640)%640-80,40+i%4*70,60,60,"#ffffff07",8);
      M.rect(0,GY,480,140,"#16306a"); M.rect(0,GY,480,3+pulse*4,"#6fc3ff"); for (let b = 0; b < 8; b++) { const bx = 90+((b-bp)*P)*SPD; M.rect(bx-1,GY+8,2,10,"#ffffff33"); }          // ground ticks = the beats
      M.txt(`Attempt ${attempt}/${MAXA}  ·  ${Math.min(100,Math.round(passed/NS*100))}%`,10,24,16,"#fff","left"); M.rect(0,38,480*Math.min(1,passed/NS),4,"#6fc3ff");
      for (let i = 0; i < NS; i++) { const cx = 90+(ST[i].t-now)*SPD, n = ST[i].k; if (cx < -60 || cx > 560) continue;
        if (n === 3) { M.rect(cx-22,GY-40,44,40,"#2a3f8f",4); M.face((i*3)%NC,cx,GY-20,15,"#6fc3ff"); }
        else for (let s2 = 0; s2 < n; s2++) { const sx = cx+(s2-(n-1)/2)*30; c.fillStyle = "#ff4d6d"; c.beginPath(); c.moveTo(sx-16,GY); c.lineTo(sx,GY-34); c.lineTo(sx+16,GY); c.closePath(); c.fill(); M.face((i*5+s2)%NC,sx,GY-12,8); } }
      c.save(); c.translate(90,GY-y-15); c.rotate(rot); M.rect(-15,-15,30,30,dead ? "#ff5d73" : "#ffe45e",5); c.restore(); M.face(ci,90,GY-y-15,10);
      if (pulse > .6 && y === 0 && !dead) { c.globalAlpha = (pulse-.6)*1.5; c.beginPath(); c.arc(90,GY-15,22+(1-pulse)*30,0,7); c.lineWidth = 2; c.strokeStyle = "#fff"; c.stroke(); c.globalAlpha = 1; }
      if (dead) { c.globalAlpha = Math.min(.5,dead); M.rect(0,0,480,540,"#ff0033"); c.globalAlpha = 1; M.txt("CRASH!",240,250,40,"#fff"); }
      if (phase === "ready") M.txt("Get ready…",240,230,28,"#fff");
      M.txt("Tap on the beat · hold to keep jumping",240,500,13,"#9ab"); M.txt(`out of sync? [ ] nudge ${cal >= 0 ? "+" : ""}${Math.round(cal*1000)}ms`,240,522,11,"#7a88b8"); } };
};

/* ---------- Two Birds: TWO birds, two lanes, one hand each. Tap the LEFT half to flap the top bird, the RIGHT half for the bottom bird. If either one crashes, the call drops ---------- */
const FP = {gap:150, imp:215, grav:600, s0:110, smax:150, acc:.6, sp:[250,310]};   // Two Birds tuning: gap size, flap strength, gravity, start/top speed, speed-up per gap, pipe spacing
MGI.flap = M => {
  M.size(480,540); const LH = [[48,278],[300,530]], GAP = FP.gap, BX = 130; const mkB = ci => ({y:0, vy:0, ci}); const birds = [mkB(M.ri(0,NC-1)), mkB((M.ri(0,NC-1)+7)%NC)]; birds[0].y = 163; birds[1].y = 415;
  const lanes = [{pipes:[], dist:60},{pipes:[], dist:190}]; let pass = 0, started = false, dead = false, spd = FP.s0, el = 0;
  const flap = i => { if (dead) return; started = true; birds[i].vy = -FP.imp; M.beep(i ? 520 : 640,.04,"triangle"); };
  const die = msg => { if (dead) return; dead = true; M.beep(110,.3,"sawtooth"); setTimeout(() => M.end(M.score, msg+` You flew through ${pass} gaps.`), 600); };
  return {
    dbg:()=>({birds,lanes,started,dead,LH,GAP}),
    ptr(t,x){ if (t === "d") flap(x < 240 ? 0 : 1); }, key(d,k){ if (!d) return; if (k === "KeyA" || k === "ArrowLeft") flap(0); else if (k === "KeyL" || k === "KeyD" || k === "ArrowRight") flap(1); else if (k === "Space" || k === "ArrowUp") { flap(0); flap(1); } },
    upd(dt){ if (dead) return; if (!started) { birds.forEach((b,i) => b.y = (LH[i][0]+LH[i][1])/2+Math.sin(M.t*4+i)*6); return; }
      el += dt; spd = Math.min(FP.smax,FP.s0+pass*FP.acc);
      birds.forEach((b,i) => { b.vy += FP.grav*dt; b.y += b.vy*dt; const [lo,hi] = LH[i]; if (b.y-13 < lo) { b.y = lo+13; b.vy = Math.max(0,b.vy); } if (b.y+13 > hi) die(i ? "The bottom bird hit the floor." : "The top bird hit the floor."); });
      lanes.forEach((L,i) => { L.dist -= spd*dt; if (L.dist <= 0) { L.dist = M.rnd(FP.sp[0],FP.sp[1]); const [lo,hi] = LH[i]; L.pipes.push({x:510, gy:M.rnd(lo+GAP/2+20,hi-GAP/2-20), p:0}); }
        for (const p of L.pipes) { p.x -= spd*dt; const b = birds[i]; if (BX+12 > p.x && BX-12 < p.x+56 && (b.y-12 < p.gy-GAP/2 || b.y+12 > p.gy+GAP/2)) { die(i ? "The bottom bird hit a pipe." : "The top bird hit a pipe."); return; }
          if (!p.p && p.x+56 < BX) { p.p = 1; pass++; M.add(10); M.beep(800+i*120,.04); } }
        L.pipes = L.pipes.filter(p => p.x > -80); }); },
    drw(c){ M.rect(0,0,480,540,"#2b6f8f"); LH.forEach(([lo,hi],i) => { M.rect(0,lo,480,hi-lo,i ? "#2f7596" : "#357d9e"); M.rect(0,hi,480,6,"#7a5a2e"); });
      lanes.forEach((L,i) => { const [lo,hi] = LH[i]; for (const p of L.pipes) { M.rect(p.x,lo,56,p.gy-GAP/2-lo,"#4aa04a",6); M.rect(p.x,p.gy+GAP/2,56,hi-(p.gy+GAP/2),"#4aa04a",6); M.rect(p.x-4,p.gy-GAP/2-14,64,14,"#5fc05f",4); M.rect(p.x-4,p.gy+GAP/2,64,14,"#5fc05f",4); } });
      birds.forEach(b => M.face(b.ci,BX,b.y,15,"#fff")); M.txt("Gaps "+pass,240,26,22,"#fff"); M.txt("◀ LEFT half = top bird",120,290,11,"#ffffff99"); M.txt("RIGHT half = bottom bird ▶",360,290,11,"#ffffff99");
      if (!started) M.txt("Tap a side to start!",240,160,22,"#fff"); } };
};

/* ---------- Too Incredible Match: memory ---------- */
MGI.mem = M => {
  M.size(480,540); const ids = []; while (ids.length < 8) { const k = M.ri(0,NC-1); if (!ids.includes(k)) ids.push(k); } const cards = ids.concat(ids).sort(() => Math.random()-.5).map(ci => ({ci, up:false, done:false}));
  let first = -1, second = -1, wait = 0, moves = 0, time = 0, left = 8, flash = [], swaps = 0; const CW = 100, CH2 = 110, GX = 16, X0 = 28, Y0 = 70;
  const score = () => Math.max(0, 1000-35*Math.max(0,moves-10)-3*Math.floor(time));
  return {
    dbg:()=>({cards}),
    ptr(t,x,y){ if (t !== "d" || wait > 0) return; const c = Math.floor((x-X0)/(CW+GX)), r = Math.floor((y-Y0)/(CH2+GX)); if (c < 0 || c > 3 || r < 0 || r > 3) return; const i = r*4+c, k = cards[i]; if (k.done || k.up) return;
      k.up = true; M.beep(420+i*8,.05); if (first < 0) first = i; else { second = i; moves++; if (cards[first].ci === k.ci) { cards[first].done = k.done = true; left--; first = second = -1; M.beep(900,.1); M.set(score()); if (!left) { if (moves <= 11) M.flag("mem_pro"); setTimeout(() => M.end(score(), `${moves} tries in ${Math.floor(time)}s.`), 500); } } else wait = .8; } },
    upd(dt){ if (left) time += dt; M.set(score()); if (wait > 0) { wait -= dt; if (wait <= 0) { cards[first].up = cards[second].up = false; first = second = -1;
      const open = cards.map((k,i) => k.done ? -1 : i).filter(i => i >= 0); if (open.length > 3) { const a = M.pick(open); let b; do { b = M.pick(open); } while (b === a); [cards[a],cards[b]] = [cards[b],cards[a]]; swaps++; flash = [{i:a,t:.9},{i:b,t:.9}]; M.beep(240,.12,"triangle"); } } }          // after every wrong pair, two face-down callers swap seats (they flash so you can follow them)
      flash.forEach(f => f.t -= dt); flash = flash.filter(f => f.t > 0); },
    drw(c){ M.rect(0,0,480,540,"#241a33"); M.txt(`Tries ${moves}   ·   ${Math.floor(time)}s`,240,30,20,"#fff"); M.txt("A wrong pair makes two hidden cards swap seats (they flash)",240,54,12,"#cdb");
      cards.forEach((k,i) => { const x = X0+(i%4)*(CW+GX), y = Y0+(i>>2)*(CH2+GX); if (k.up || k.done) { M.rect(x,y,CW,CH2,k.done ? "#1f5f43" : "#3a3f66",12); M.face(k.ci,x+CW/2,y+CH2/2-8,36,"#fff"); M.txt(CALLERS[k.ci].name.length > 11 ? CALLERS[k.ci].name.slice(0,10)+"…" : CALLERS[k.ci].name,x+CW/2,y+CH2-14,12,"#fff"); } else { M.rect(x,y,CW,CH2,"#6d4cff",12); M.txt("?",x+CW/2,y+CH2/2,44,"#ffffffaa"); const f = flash.find(f => f.i === i); if (f) { c.globalAlpha = Math.min(1,f.t*1.4); c.lineWidth = 4; c.strokeStyle = "#ffd84a"; c.strokeRect(x,y,CW,CH2); c.globalAlpha = 1; } } }); } };
};

/* ---------- Connect Four, Mortimer ---------- */
MGI.c4 = M => {
  M.size(480,540); const W = 7, H = 6, CS = 60, X0 = 30, Y0 = 110; const bd = Array.from({length:H},() => Array(W).fill(0)); let turn = 1, myMoves = 0, over = false, hov = 3, anim = null, popMode = false, thinkT = 0, pops = 0, ci = CI("Jason"), mi = CI("Mortimer");
  const drop = (b,c,p) => { for (let r = H-1; r >= 0; r--) if (!b[r][c]) { b[r][c] = p; return r; } return -1; };
  const win = (b,p) => { for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]) { let k = 0; for (; k < 4; k++) { const rr = r+dr*k, cc = c+dc*k; if (rr < 0 || rr >= H || cc < 0 || cc >= W || b[rr][cc] !== p) break; } if (k === 4) return true; } return false; };
  const full = b => b[0].every(v => v);
  const evalB = (b,p) => { let s = 0; const o = 3-p; for (let r = 0; r < H; r++) { if (b[r][3] === p) s += 3; else if (b[r][3] === o) s -= 3; }
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]) { let a = 0, e = 0, ok = true; for (let k = 0; k < 4; k++) { const rr = r+dr*k, cc = c+dc*k; if (rr < 0 || rr >= H || cc < 0 || cc >= W) { ok = false; break; } const v = b[rr][cc]; if (v === p) a++; else if (v === o) e++; }
      if (ok) { if (a && !e) s += [0,1,5,40][a-1] || 0; if (e && !a) s -= [0,1,5,40][e-1] || 0; } } return s; };
  const nega = (b,d,al,be,p) => { if (win(b,3-p)) return -100000-d; if (full(b)) return 0; if (d === 0) return evalB(b,p);
    let best = -1e9; for (const c of [3,2,4,1,5,0,6]) { if (b[0][c]) continue; const r = drop(b,c,p); const v = -nega(b,d-1,-be,-al,3-p); b[r][c] = 0; if (v > best) best = v; if (best > al) al = best; if (al >= be) break; } return best; };
  const aiCol = () => { const open = [0,1,2,3,4,5,6].filter(c => !bd[0][c]); if (Math.random() < .22) return M.pick(open); let best = -1, bv = -1e9; for (const c of [3,2,4,1,5,0,6]) { if (bd[0][c]) continue; const r = drop(bd,c,2); const v = -nega(bd,2,-1e9,1e9,1)+Math.random()*14; bd[r][c] = 0; if (v > bv) { bv = v; best = c; } } return best; };
  const POPB = {x:352,y:490,w:116,h:34};
  const popOut = c => { if (bd[H-1][c] !== 1 || over || anim || turn !== 1) return false; for (let r = H-1; r > 0; r--) bd[r][c] = bd[r-1][c]; bd[0][c] = 0; pops++; myMoves++; M.beep(200,.1,"square"); popMode = false;
    if (win(bd,1)) { over = true; setTimeout(() => M.end(Math.max(400,700-14*Math.max(0,myMoves-4)), `Connected four after popping a disc!`), 900); return true; }
    turn = 2; thinkT = 0; setTimeout(() => { if (!G || G.M !== M || over) return; if (win(bd,2)) { over = true; setTimeout(() => M.end(0,"Your pop connected Mortimer."), 500); return; } place(aiCol(),2); turn = 1; }, M.ri(1000,2000)); return true; };
  const place = (c,p) => { const r = drop(bd,c,p); M.beep(p === 1 ? 330 : 250,.08,"triangle"); anim = {r, c, p, t:0}; return r; };
  const after = p => { if (win(bd,p)) { over = true; if (p === 1) { if (myMoves <= 8) M.flag("c4_fast"); setTimeout(() => M.end(Math.max(400,700-14*Math.max(0,myMoves-4)), `Connected four in ${myMoves} moves!`), 900); } else setTimeout(() => M.end(0,"Mortimer connected four."), 900); return true; }
    if (full(bd)) { over = true; setTimeout(() => M.end(150,"A draw."), 700); return true; } return false; };
  return {
    dbg:()=>({bd,turn,over}),
    ptr(t,x,y){ const c = Math.floor((x-X0)/CS); if (c >= 0 && c < W) hov = c; if (t !== "d" || turn !== 1 || over || anim) return; if (x >= POPB.x && x <= POPB.x+POPB.w && y >= POPB.y && y <= POPB.y+POPB.h) { popMode = !popMode; return; }
      if (c < 0 || c >= W) return; if (popMode) { if (!popOut(c)) M.beep(150,.08); return; } if (bd[0][c]) return; myMoves++; place(c,1); },
    key(d,k){ if (!d) return; if (k === "ArrowLeft") hov = Math.max(0,hov-1); if (k === "ArrowRight") hov = Math.min(W-1,hov+1); if ((k === "Space" || k === "ArrowDown" || k === "Enter") && turn === 1 && !over && !anim && !bd[0][hov]) { myMoves++; place(hov,1); } },
    upd(dt){ thinkT += dt; if (anim) { anim.t += dt; if (anim.t > .35) { const p = anim.p; anim = null; if (!after(p) && p === 1) { turn = 2; thinkT = 0; setTimeout(() => { if (!G || G.M !== M || over) return; place(aiCol(),2); turn = 1; }, M.ri(1000,2000)); } } } },
    drw(c){ M.rect(0,0,480,540,"#14202e"); M.face(mi,40,40,24,"#ffd84a"); M.txt("Mortimer",74,40,16,"#ffd84a","left"); M.face(ci,440,40,24,"#ff5d73"); M.txt(turn === 1 && !over ? (popMode ? "Pop one of YOUR bottom discs" : "Your move") : "Mortimer is thinking"+".".repeat(1+Math.floor(thinkT*2.5)%3),420-30,40,13,"#fff","right");
      M.rect(X0-6,Y0-6,W*CS+12,H*CS+12,"#2457c9",14); if (turn === 1 && !over && !anim) M.circ(X0+hov*CS+CS/2,Y0-34,18,"#ff5d7388");
      for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) { const v = bd[r][q], cx = X0+q*CS+CS/2, cy = Y0+r*CS+CS/2; M.circ(cx,cy,24,"#0d1a33"); if (v && !(anim && anim.r === r && anim.c === q)) M.face(v === 1 ? ci : mi,cx,cy,24,v === 1 ? "#ff5d73" : "#ffd84a"); }
      if (anim) { const cx = X0+anim.c*CS+CS/2, ty = Y0+anim.r*CS+CS/2, cy = Y0-34+(ty-Y0+34)*Math.min(1,anim.t/.3); M.face(anim.p === 1 ? ci : mi,cx,cy,24,anim.p === 1 ? "#ff5d73" : "#ffd84a"); }
      M.rect(POPB.x,POPB.y,POPB.w,POPB.h,popMode ? "#b8423f" : "#2a4f8f",10); M.txt(popMode ? "✖ Cancel pop" : "⬇ Pop out",POPB.x+POPB.w/2,POPB.y+POPB.h/2,14,"#fff"); M.txt("Tap a column to drop · POP removes your bottom disc",190,507,12,"#9ab"); } };
};

/* ---------- Crossy Call: hop the lanes. Some lanes have TRAFFIC LIGHTS (cars stop on red), and ☎ pick-ups push the buffering wall back ---------- */
MGI.cross = M => {
  M.size(480,540); const CS = 40, COLS = 12; const rows = {}; let px = 6, py = 0, fy = 0, face = M.ri(0,NC-1), hopT = 0, best = 0, dead = false, lag = -4, moved = false, sx = 0, sy = 0, cam = -2;
  const mk = r => { if (rows[r]) return rows[r]; let o; if (r < 3 || (Math.random() < .4 && !(rows[r-1] && rows[r-1].k === "g"))) o = {k:"g", cars:[], spd:0, coin:(r >= 4 && Math.random() < .3) ? M.ri(0,COLS-1) : -1};
    else { const dir = Math.random() < .5 ? -1 : 1, spd = (60+Math.random()*70+Math.min(r,70)*1.2)*dir, cars = []; let x = Math.random()*100; while (x < 640) { const w = M.pick([48,48,84]); cars.push({x, w, ci:M.ri(0,NC-1)}); x += w+120+Math.random()*170-Math.min(50,r*.6); } o = {k:"r", spd, cars, per:r > 5 && Math.random() < .5 ? M.rnd(3.2,5) : 0, ph:M.rnd(0,5)}; } rows[r] = o; return o; };
  const die = msg => { if (dead) return; dead = true; M.beep(110,.3,"sawtooth"); setTimeout(() => M.end(best, msg+` You crossed ${best} lanes.`), 500); };
  const hop = (dx,dy) => { if (dead || hopT > 0) return; const nx = px+dx; if (nx < 0 || nx >= COLS) return; fy = py; px = nx; py += dy; hopT = .09; moved = true; M.beep(380+Math.max(0,py)*4,.03,"triangle"); if (py > best) { best = py; M.set(best); if (best >= 100) M.flag("cross_100"); } };
  for (let r = -4; r < 16; r++) mk(r);
  return {
    dbg:()=>({px,py,rows,lag,dead}),
    ptr(t,x,y){ if (t === "d") { sx = x; sy = y; } else if (t === "u") { const dx = x-sx, dy = y-sy; if (Math.abs(dx) < 14 && Math.abs(dy) < 14) hop(0,1); else if (Math.abs(dx) > Math.abs(dy)) hop(Math.sign(dx),0); else hop(0,dy < 0 ? 1 : -1); } },
    key(d,k){ if (!d) return; if (k === "ArrowUp" || k === "KeyW" || k === "Space") hop(0,1); if (k === "ArrowDown" || k === "KeyS") hop(0,-1); if (k === "ArrowLeft" || k === "KeyA") hop(-1,0); if (k === "ArrowRight" || k === "KeyD") hop(1,0); },
    upd(dt){ if (dead) return; if (hopT > 0) hopT -= dt; cam += (py-2-cam)*Math.min(1,dt*6);
      if (moved) lag += Math.min(.9,.22+best*.005)*dt; if (py <= lag+.1) return die("The call caught up with you.");
      for (let r = py-4; r < py+16; r++) mk(r);
      for (let r = py-4; r < py+16; r++) { const row = rows[r]; if (!row) continue; const red = row.per && ((M.t+row.ph)%row.per) > row.per*.6; if (red) continue; for (const c of row.cars) { c.x += row.spd*dt; if (row.spd > 0 && c.x > 600) c.x = -c.w-80; if (row.spd < 0 && c.x < -c.w-80) c.x = 600; } }
      const row = rows[py]; if (row.k === "g" && row.coin === px) { row.coin = -1; lag -= 1.4; M.beep(900,.08,"triangle"); } if (row.k === "r") { const lx = px*CS+8, rx = px*CS+CS-8; for (const c of row.cars) if (lx < c.x+c.w && rx > c.x) return die("Hit by a lag spike!"); } },
    drw(c){ M.rect(0,0,480,540,"#14201a"); const ys = r => 440-(r-cam)*CS;
      for (let r = Math.floor(cam)-2; r < cam+14; r++) { const row = mk(r), y = ys(r); if (y < -CS || y > 540) continue;
        M.rect(0,y,480,CS,row.k === "g" ? ((r&1) ? "#2f6b3a" : "#2a6034") : "#3b3f4a"); if (row.k === "g" && row.coin >= 0) M.txt("☎️",row.coin*CS+CS/2,y+CS/2,22);
        if (row.k === "r" && row.per) { const red = ((M.t+row.ph)%row.per) > row.per*.6; M.circ(14,y+CS/2,8,red ? "#ff3b4d" : "#37e07a"); }
        if (row.k === "r") { for (let i = 0; i < 12; i++) M.rect(i*44+10,y+CS/2-1,22,2,"#ffffff33");
          for (const car of row.cars) { M.rect(car.x,y+5,car.w,CS-10,"#8a3f9f",8); M.face(car.ci,car.x+(row.spd > 0 ? car.w-18 : 18),y+CS/2,13,"#fff"); M.txt("LAG",car.x+car.w/2+(row.spd > 0 ? -8 : 8),y+CS/2,10,"#fff"); } } }
      const hp = hopT > 0 ? hopT/.09 : 0, yy = ys(py+(fy-py)*hp); M.face(face,px*CS+CS/2,yy+CS/2-(hp > 0 ? 8 : 0),16,"#fff");
      const ly = ys(lag); if (ly < 540) { c.globalAlpha = .5; M.rect(0,ly,480,540-ly+CS,"#ff2d55"); c.globalAlpha = 1; M.txt("buffering…",240,Math.min(520,ly+16),14,"#fff"); }
      M.txt("Lanes "+best,10,22,20,"#fff","left"); M.txt("Hop · red light = cars stop · ☎ pushes the buffering back",240,524,12,"#9ab"); } };
};
