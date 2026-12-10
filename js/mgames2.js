/* mgames2.js | minigames 7-12: Four Million Seconds (Dino), Geometry Dash-In, Two Birds (Flappy), Too Incredible Match (Memory), Connect Four vs Mortimer, Crossy Call */

/* ---------- Four Million Seconds: dino runner ---------- */
MGI.dino = M => {
  M.size(480,540); const GY = 400; let ci = M.ri(0,NC-1), y = 0, vy = 0, duck = false, dist = 0, speed = 260, obs = [], nextX = 520, ducked = 0, dead = false;
  const jump = () => { if (y === 0 && !dead) { vy = 800; M.beep(440,.06,"triangle"); } };
  const spawn = () => { const bird = dist > 300 && Math.random() < .28; const o = bird ? {k:"b", w:44, h:24, y:GY-50-(Math.random()<.4 ? 18 : 0), ci:M.ri(0,NC-1)} : {k:"a", w:M.ri(26,44), h:M.ri(34,64), y:0, ci:M.ri(0,NC-1)}; o.x = nextX; obs.push(o); nextX += 240+speed*.55+M.rnd(0,160); };
  return {
    dbg:()=>({y,speed,dead,obs,duck}),
    ptr(t,x,yy){ if (t === "d") { if (yy > 420) duck = true; else jump(); } if (t === "u") duck = false; },
    key(d,k){ if (k === "Space" || k === "ArrowUp" || k === "KeyW") { if (d) jump(); } if (k === "ArrowDown" || k === "KeyS") duck = d; },
    upd(dt){ if (dead) return; speed = Math.min(620, 260+dist*.045); dist += speed*dt; M.set(Math.floor(dist/12)); nextX -= speed*dt;
      if (y > 0 || vy > 0) { vy -= 2300*dt; y += vy*dt; if (y <= 0) { y = 0; vy = 0; } }
      while (nextX < 560) spawn();
      const ph = duck && y === 0 ? 22 : 44, px = 70, pw = 30;
      for (const o of obs) { o.x -= speed*dt; const oy = o.k === "b" ? o.y : GY-o.h;
        if (o.x < px+pw-6 && o.x+o.w > px+6 && GY-y-ph < oy+(o.k === "b" ? o.h : o.h)-4 && GY-y > oy+4) { dead = true; M.beep(110,.3,"sawtooth"); setTimeout(() => M.end(M.score, `You ran ${nf(Math.floor(dist/12))} m.`), 600); return; }
        if (o.k === "b" && !o.p && o.x+o.w < px) { o.p = 1; if (duck && y === 0) { ducked++; if (ducked >= 10) M.flag("dino_duck"); } } }
      obs = obs.filter(o => o.x > -60); },
    drw(c){ M.rect(0,0,480,540,"#1a1830"); M.rect(0,GY,480,2,"#ffffff55"); for (let i = 0; i < 12; i++) M.rect(((i*97-dist*.4)%520+520)%520-20,GY+14+(i%3)*10,18,2,"#ffffff22");
      M.txt("Distance "+nf(Math.floor(dist/12))+" m",10,24,18,"#fff","left");
      const ph = duck && y === 0 ? 22 : 44; if (!dead || true) { M.rect(70,GY-y-ph,30,ph,"#2e3050",6); M.face(ci,85,GY-y-ph/2,duck && y === 0 ? 11 : 17,dead ? "#ff5d73" : "#fff"); }
      for (const o of obs) { if (o.k === "b") { M.rect(o.x,o.y,o.w,o.h,"#7a3b8f",8); M.txt("LAG",o.x+o.w/2,o.y+o.h/2,12,"#fff"); } else { M.rect(o.x,GY-o.h,o.w,o.h,"#b8423f",6); M.txt("AD",o.x+o.w/2,GY-o.h+14,12,"#fff"); M.face(o.ci,o.x+o.w/2,GY-o.h/2+8,Math.min(11,o.w/2-4)); } }
      M.txt("Tap = jump · hold the lower screen or ↓ = duck",240,512,13,"#9ab"); } };
};

/* ---------- Geometry Dash-In: jump the callers to the beat ---------- */
MGI.dash = M => {
  M.size(480,540); const GY = 400, SPD = 330, T0 = 2, ST = CHART_DASH.filter(t => t >= 4.4), NS = ST.length; let attempt = 1, cal = 0, y = 0, vy = 0, rot = 0, ci = M.ri(0,NC-1), t0 = 0, dead = 0, passed = 0, best = 0, done = false, flash = 0;
  const kinds = ST.map((t,i) => i%5 === 3 ? 2 : i%7 === 5 ? 3 : 1);               // 1 = one spike, 2 = two spikes, 3 = a block
  const clock = () => T0+(M.t-t0)+cal; const jump = () => { if (y === 0 && !dead) { vy = 740; M.beep(520,.05,"triangle"); } };
  const restart = () => { attempt++; y = vy = 0; passed = 0; dead = 0; t0 = M.t; cal = 0; ci = M.ri(0,NC-1); Aud.game(M.g.music[0], M.g.music[1], true); };
  return {
    dbg:()=>({ST,kinds,now:clock(),y,dead,SPD,done}),
    ptr(t){ if (t === "d") jump(); }, key(d,k){ if (d && (k === "Space" || k === "ArrowUp" || k === "KeyW")) jump(); },
    upd(dt){ if (done) return;
      if (dead) { dead -= dt; if (dead <= 0) { if (attempt >= 3) { done = true; M.end(best, best >= M.g.tiers[3] ? "Level complete!" : `Best run: ${Math.round(best/6)}% of the level.`); } else restart(); } return; }
      const pos = Aud.pos(); if (pos > T0+.8 && M.t-t0 > .8) { const want = pos-(T0+(M.t-t0)); cal += Math.max(-.03,Math.min(.03,(want-cal)*.1)); cal = Math.max(-1.2,Math.min(1.2,cal)); }
      const now = clock(); if (y > 0 || vy > 0) { vy -= 2500*dt; y += vy*dt; rot += dt*6.6; if (y <= 0) { y = 0; vy = 0; rot = Math.round(rot/(Math.PI/2))*(Math.PI/2); } }
      passed = 0; for (let i = 0; i < NS; i++) { const cx = 90+(ST[i]-now)*SPD, n = kinds[i], w = n === 2 ? 70 : n === 3 ? 44 : 34, h = n === 3 ? 40 : 34;
        if (cx+w/2 < 76) { passed++; continue; }
        if (cx > 520) break; if (104 > cx-w/2+5 && 76 < cx+w/2-5 && y < h-8) { dead = .9; flash = 1; M.beep(120,.35,"sawtooth"); best = Math.max(best, Math.floor(passed/NS*540)); return; } }
      const sc = Math.floor(passed/NS*540); if (now > ST[NS-1]+1.5) { M.flag("dash_clear"); done = true; M.set(600); setTimeout(() => M.end(600,"Level complete! 100%"), 300); return; } M.set(Math.max(sc,best)); best = Math.max(best,sc); },
    drw(c){ const now = clock(); M.rect(0,0,480,540,"#0d1b3a"); for (let i = 0; i < 8; i++) M.rect(((i*160-now*60)%640+640)%640-80,40+i%4*70,60,60,"#ffffff07",8);
      M.rect(0,GY,480,140,"#16306a"); M.rect(0,GY,480,3,"#6fc3ff"); M.txt(`Attempt ${attempt}/3  ·  ${Math.min(100,Math.round(passed/NS*100))}%`,10,24,16,"#fff","left"); M.rect(0,38,480*Math.min(1,passed/NS),4,"#6fc3ff");
      for (let i = 0; i < NS; i++) { const cx = 90+(ST[i]-now)*SPD, n = kinds[i]; if (cx < -60 || cx > 560) continue;
        if (n === 3) { M.rect(cx-22,GY-40,44,40,"#2a3f8f",4); M.face((i*3)%NC,cx,GY-20,15,"#6fc3ff"); }
        else for (let s = 0; s < n; s++) { const sx = cx+(s-(n-1)/2)*34; c.fillStyle = "#ff4d6d"; c.beginPath(); c.moveTo(sx-17,GY); c.lineTo(sx,GY-34); c.lineTo(sx+17,GY); c.closePath(); c.fill(); M.face((i*5+s)%NC,sx,GY-12,8); } }
      c.save(); c.translate(90,GY-y-15); c.rotate(rot); M.rect(-15,-15,30,30,dead ? "#ff5d73" : "#ffe45e",5); c.restore(); M.face(ci,90,GY-y-15,10);
      if (dead) { c.globalAlpha = Math.min(.5,dead); M.rect(0,0,480,540,"#ff0033"); c.globalAlpha = 1; M.txt("CRASH!",240,250,40,"#fff"); }
      M.txt("Tap or Space to jump",240,512,13,"#9ab"); } };
};

/* ---------- Two Birds: flappy ---------- */
MGI.flap = M => {
  M.size(480,540); let y = 270, vy = 0, pipes = [], dist = 150, pass = 0, started = false, dead = false, a = M.ri(0,NC-1), b2 = (a+7)%NC, spd = 170;
  const flap = () => { if (dead) return; started = true; vy = -420; M.beep(600,.04,"triangle"); };
  const die = () => { if (dead) return; dead = true; M.beep(110,.3,"sawtooth"); setTimeout(() => M.end(M.score, `You flew through ${pass} gaps.`), 600); };
  return {
    dbg:()=>({y,vy,pipes,started,dead}),
    ptr(t){ if (t === "d") flap(); }, key(d,k){ if (d && (k === "Space" || k === "ArrowUp")) flap(); },
    upd(dt){ if (dead) return; if (!started) { y = 270+Math.sin(M.t*4)*8; return; }
      vy += 1350*dt; y += vy*dt; spd = Math.min(250,170+pass*2); dist += spd*dt; if (dist >= 230) { dist = 0; pipes.push({x:500, gy:M.rnd(160,380), p:0}); }
      for (const p of pipes) { p.x -= spd*dt; const bx = 120, gap = 200;
        for (const off of [-22,22]) { const by = y+off; if (bx+14 > p.x && bx-14 < p.x+60 && (by-14 < p.gy-gap/2 || by+14 > p.gy+gap/2)) return die(); }
        if (!p.p && p.x+60 < bx) { p.p = 1; pass++; M.add(10); M.beep(800,.04); if (pass >= 30) M.flag("flap_30"); } }
      pipes = pipes.filter(p => p.x > -80); if (y-36 < 0 || y+36 > 500) die(); },
    drw(c){ M.rect(0,0,480,540,"#2b6f8f"); M.rect(0,500,480,40,"#7a5a2e"); for (const p of pipes) { M.rect(p.x,0,60,p.gy-100,"#4aa04a",6); M.rect(p.x,p.gy+100,60,540,"#4aa04a",6); M.rect(p.x-4,p.gy-116,68,16,"#5fc05f",4); M.rect(p.x-4,p.gy+100,68,16,"#5fc05f",4); }
      M.face(a,120,y-22,15,"#fff"); M.face(b2,120,y+22,15,"#fff"); M.txt("Gaps "+pass,240,40,26,"#fff"); if (!started) M.txt("Tap to flap!",240,330,22,"#fff"); } };
};

/* ---------- Too Incredible Match: memory ---------- */
MGI.mem = M => {
  M.size(480,540); const ids = []; while (ids.length < 8) { const k = M.ri(0,NC-1); if (!ids.includes(k)) ids.push(k); } const cards = ids.concat(ids).sort(() => Math.random()-.5).map(ci => ({ci, up:false, done:false}));
  let first = -1, second = -1, wait = 0, moves = 0, time = 0, left = 8; const CW = 100, CH2 = 110, GX = 16, X0 = 28, Y0 = 70;
  const score = () => Math.max(0, 1000-50*Math.max(0,moves-8)-3*Math.floor(time));
  return {
    dbg:()=>({cards}),
    ptr(t,x,y){ if (t !== "d" || wait > 0) return; const c = Math.floor((x-X0)/(CW+GX)), r = Math.floor((y-Y0)/(CH2+GX)); if (c < 0 || c > 3 || r < 0 || r > 3) return; const i = r*4+c, k = cards[i]; if (k.done || k.up) return;
      k.up = true; M.beep(420+i*8,.05); if (first < 0) first = i; else { second = i; moves++; if (cards[first].ci === k.ci) { cards[first].done = k.done = true; left--; first = second = -1; M.beep(900,.1); M.set(score()); if (!left) { if (moves <= 11) M.flag("mem_pro"); setTimeout(() => M.end(score(), `${moves} tries in ${Math.floor(time)}s.`), 500); } } else wait = .8; } },
    upd(dt){ if (left) time += dt; M.set(score()); if (wait > 0) { wait -= dt; if (wait <= 0) { cards[first].up = cards[second].up = false; first = second = -1; } } },
    drw(c){ M.rect(0,0,480,540,"#241a33"); M.txt(`Tries ${moves}   ·   ${Math.floor(time)}s`,240,36,20,"#fff");
      cards.forEach((k,i) => { const x = X0+(i%4)*(CW+GX), y = Y0+(i>>2)*(CH2+GX); if (k.up || k.done) { M.rect(x,y,CW,CH2,k.done ? "#1f5f43" : "#3a3f66",12); M.face(k.ci,x+CW/2,y+CH2/2-8,36,"#fff"); M.txt(CALLERS[k.ci].name.length > 11 ? CALLERS[k.ci].name.slice(0,10)+"…" : CALLERS[k.ci].name,x+CW/2,y+CH2-14,12,"#fff"); } else { M.rect(x,y,CW,CH2,"#6d4cff",12); M.txt("?",x+CW/2,y+CH2/2,44,"#ffffffaa"); } }); } };
};

/* ---------- Connect Four, Mortimer ---------- */
MGI.c4 = M => {
  M.size(480,540); const W = 7, H = 6, CS = 60, X0 = 30, Y0 = 110; const bd = Array.from({length:H},() => Array(W).fill(0)); let turn = 1, myMoves = 0, over = false, hov = 3, anim = null, ci = CI("Jason"), mi = CI("Mortimer");
  const drop = (b,c,p) => { for (let r = H-1; r >= 0; r--) if (!b[r][c]) { b[r][c] = p; return r; } return -1; };
  const win = (b,p) => { for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]) { let k = 0; for (; k < 4; k++) { const rr = r+dr*k, cc = c+dc*k; if (rr < 0 || rr >= H || cc < 0 || cc >= W || b[rr][cc] !== p) break; } if (k === 4) return true; } return false; };
  const full = b => b[0].every(v => v);
  const evalB = (b,p) => { let s = 0; const o = 3-p; for (let r = 0; r < H; r++) { if (b[r][3] === p) s += 3; else if (b[r][3] === o) s -= 3; }
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]) { let a = 0, e = 0, ok = true; for (let k = 0; k < 4; k++) { const rr = r+dr*k, cc = c+dc*k; if (rr < 0 || rr >= H || cc < 0 || cc >= W) { ok = false; break; } const v = b[rr][cc]; if (v === p) a++; else if (v === o) e++; }
      if (ok) { if (a && !e) s += [0,1,5,40][a-1] || 0; if (e && !a) s -= [0,1,5,40][e-1] || 0; } } return s; };
  const nega = (b,d,al,be,p) => { if (win(b,3-p)) return -100000-d; if (full(b)) return 0; if (d === 0) return evalB(b,p);
    let best = -1e9; for (const c of [3,2,4,1,5,0,6]) { if (b[0][c]) continue; const r = drop(b,c,p); const v = -nega(b,d-1,-be,-al,3-p); b[r][c] = 0; if (v > best) best = v; if (best > al) al = best; if (al >= be) break; } return best; };
  const aiCol = () => { let best = -1, bv = -1e9; for (const c of [3,2,4,1,5,0,6]) { if (bd[0][c]) continue; const r = drop(bd,c,2); const v = -nega(bd,3,-1e9,1e9,1)+Math.random()*6; bd[r][c] = 0; if (v > bv) { bv = v; best = c; } } return best; };
  const place = (c,p) => { const r = drop(bd,c,p); M.beep(p === 1 ? 330 : 250,.08,"triangle"); anim = {r, c, p, t:0}; return r; };
  const after = p => { if (win(bd,p)) { over = true; if (p === 1) { if (myMoves <= 8) M.flag("c4_fast"); setTimeout(() => M.end(Math.max(400,700-14*Math.max(0,myMoves-4)), `Connected four in ${myMoves} moves!`), 900); } else setTimeout(() => M.end(0,"Mortimer connected four."), 900); return true; }
    if (full(bd)) { over = true; setTimeout(() => M.end(150,"A draw."), 700); return true; } return false; };
  return {
    dbg:()=>({bd,turn,over}),
    ptr(t,x){ const c = Math.floor((x-X0)/CS); if (c >= 0 && c < W) hov = c; if (t !== "d" || turn !== 1 || over || anim || c < 0 || c >= W || bd[0][c]) return; myMoves++; place(c,1); },
    key(d,k){ if (!d) return; if (k === "ArrowLeft") hov = Math.max(0,hov-1); if (k === "ArrowRight") hov = Math.min(W-1,hov+1); if ((k === "Space" || k === "ArrowDown" || k === "Enter") && turn === 1 && !over && !anim && !bd[0][hov]) { myMoves++; place(hov,1); } },
    upd(dt){ if (anim) { anim.t += dt; if (anim.t > .35) { const p = anim.p; anim = null; if (!after(p) && p === 1) { turn = 2; setTimeout(() => { if (!G || G.M !== M || over) return; place(aiCol(),2); turn = 1; }, 350); } } } },
    drw(c){ M.rect(0,0,480,540,"#14202e"); M.face(mi,40,40,24,"#ffd84a"); M.txt("Mortimer",74,40,16,"#ffd84a","left"); M.face(ci,440,40,24,"#ff5d73"); M.txt(turn === 1 && !over ? "Your move" : "…",366,40,16,"#fff","right");
      M.rect(X0-6,Y0-6,W*CS+12,H*CS+12,"#2457c9",14); if (turn === 1 && !over && !anim) M.circ(X0+hov*CS+CS/2,Y0-34,18,"#ff5d7388");
      for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) { const v = bd[r][q], cx = X0+q*CS+CS/2, cy = Y0+r*CS+CS/2; M.circ(cx,cy,24,"#0d1a33"); if (v && !(anim && anim.r === r && anim.c === q)) M.face(v === 1 ? ci : mi,cx,cy,24,v === 1 ? "#ff5d73" : "#ffd84a"); }
      if (anim) { const cx = X0+anim.c*CS+CS/2, ty = Y0+anim.r*CS+CS/2, cy = Y0-34+(ty-Y0+34)*Math.min(1,anim.t/.3); M.face(anim.p === 1 ? ci : mi,cx,cy,24,anim.p === 1 ? "#ff5d73" : "#ffd84a"); }
      M.txt("Tap a column (or ← → and Space)",240,512,13,"#9ab"); } };
};

/* ---------- Crossy Call ---------- */
MGI.cross = M => {
  M.size(480,540); const CS = 40, COLS = 12; const rows = {}; let px = 6, py = 0, fy = 0, face = M.ri(0,NC-1), hopT = 0, best = 0, dead = false, lag = -4, moved = false, sx = 0, sy = 0, cam = -2;
  const mk = r => { if (rows[r]) return rows[r]; let o; if (r < 3 || (Math.random() < .4 && !(rows[r-1] && rows[r-1].k === "g"))) o = {k:"g", cars:[], spd:0};
    else { const dir = Math.random() < .5 ? -1 : 1, spd = (60+Math.random()*70+Math.min(r,70)*1.2)*dir, cars = []; let x = Math.random()*100; while (x < 640) { const w = M.pick([48,48,84]); cars.push({x, w, ci:M.ri(0,NC-1)}); x += w+120+Math.random()*170-Math.min(50,r*.6); } o = {k:"r", spd, cars}; } rows[r] = o; return o; };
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
      for (let r = py-4; r < py+16; r++) { const row = rows[r]; if (!row) continue; for (const c of row.cars) { c.x += row.spd*dt; if (row.spd > 0 && c.x > 600) c.x = -c.w-80; if (row.spd < 0 && c.x < -c.w-80) c.x = 600; } }
      const row = rows[py]; if (row.k === "r") { const lx = px*CS+8, rx = px*CS+CS-8; for (const c of row.cars) if (lx < c.x+c.w && rx > c.x) return die("Hit by a lag spike!"); } },
    drw(c){ M.rect(0,0,480,540,"#14201a"); const ys = r => 440-(r-cam)*CS;
      for (let r = Math.floor(cam)-2; r < cam+14; r++) { const row = mk(r), y = ys(r); if (y < -CS || y > 540) continue;
        M.rect(0,y,480,CS,row.k === "g" ? ((r&1) ? "#2f6b3a" : "#2a6034") : "#3b3f4a"); if (row.k === "r") { for (let i = 0; i < 12; i++) M.rect(i*44+10,y+CS/2-1,22,2,"#ffffff33");
          for (const car of row.cars) { M.rect(car.x,y+5,car.w,CS-10,"#8a3f9f",8); M.face(car.ci,car.x+(row.spd > 0 ? car.w-18 : 18),y+CS/2,13,"#fff"); M.txt("LAG",car.x+car.w/2+(row.spd > 0 ? -8 : 8),y+CS/2,10,"#fff"); } } }
      const hp = hopT > 0 ? hopT/.09 : 0, yy = ys(py+(fy-py)*hp); M.face(face,px*CS+CS/2,yy+CS/2-(hp > 0 ? 8 : 0),16,"#fff");
      const ly = ys(lag); if (ly < 540) { c.globalAlpha = .5; M.rect(0,ly,480,540-ly+CS,"#ff2d55"); c.globalAlpha = 1; M.txt("buffering…",240,Math.min(520,ly+16),14,"#fff"); }
      M.txt("Lanes "+best,10,22,20,"#fff","left"); M.txt("Swipe, arrow keys or tap to hop",240,524,12,"#9ab"); } };
};
