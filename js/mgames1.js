/* mgames1.js | minigames 1-6: Bagel Cracker (Breakout), Whack-a-Caller, Run It Back (Simon), Name That Caller (Hangman), Mortimer's Chess, The Long Call (Snake) */
const NC = CALLERS.length, PADS = ["Bagel","Jason","BrandonMP611","ValorVanquish"].map(CI);

/* ---------- Bagel Cracker: Breakout, but the wall of callers keeps ADVANCING on you, and cracked callers drop pickups ---------- */
MGI.brk = M => {
  M.size(480,540); const COLS = 8, ROWS = 6, BW = 52, BH = 30, GX = 6, X0 = (480-(COLS*(BW+GX)-GX))/2, Y0 = 70, LINE = 462;
  const br = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) br.push({x:X0+c*(BW+GX), y:Y0+r*(BH+GX), ci:(r*COLS+c*3+r)%NC, hue:r*28});
  const P = {x:240, w:92, y:500, h:12}, B = {x:240, y:480, vx:0, vy:0, r:8, on:false}; let lives = 3, left = br.length, speed = 330, freeze = 0, wide = 0, drops = [], msg = "";
  const launch = () => { if (!B.on) { B.on = true; const a = (M.rnd(-.35,.35)); B.vx = Math.sin(a)*speed; B.vy = -Math.cos(a)*speed; } };
  return {
    dbg:()=>({B,P,lives,br,drops}),
    ptr(t,x){ P.x = x; if (t === "d") launch(); },
    key(d,k){ if (d && (k === "Space" || k === "ArrowUp")) launch(); },
    upd(dt){
      if (M.keys.ArrowLeft) P.x -= 460*dt; if (M.keys.ArrowRight) P.x += 460*dt; wide = Math.max(0,wide-dt); freeze = Math.max(0,freeze-dt); P.w = wide > 0 ? 140 : 92; P.x = Math.max(P.w/2, Math.min(480-P.w/2, P.x));
      if (B.on && !freeze) { for (const b of br) b.y += 2.6*dt*(1+(48-left)*.012); }                       // the wall moves down on you
      let low = 0; for (const b of br) if (!b.dead) low = Math.max(low,b.y+BH); if (low >= LINE) { M.end(M.score, "The callers reached you. They are on hold no more."); return; }
      for (const d of drops) { d.y += 150*dt; if (d.y > P.y-P.h && d.y < P.y+14 && Math.abs(d.x-P.x) < P.w/2+12) { d.dead = 1; M.add(25); M.beep(880,.08,"triangle"); if (d.k === "t") { freeze = 8; msg = "Wall frozen 8s"; } else { wide = 14; msg = "Wide headset 14s"; } } if (d.y > 560) d.dead = 1; } drops = drops.filter(d => !d.dead);
      if (!B.on) { B.x = P.x; B.y = P.y-P.h/2-B.r-1; return; }
      const steps = Math.ceil(speed*dt/4);
      for (let s = 0; s < steps; s++) { B.x += B.vx*dt/steps; B.y += B.vy*dt/steps;
        if (B.x < B.r) { B.x = B.r; B.vx = Math.abs(B.vx); } if (B.x > 480-B.r) { B.x = 480-B.r; B.vx = -Math.abs(B.vx); } if (B.y < B.r+40) { B.y = B.r+40; B.vy = Math.abs(B.vy); }
        if (B.vy > 0 && B.y+B.r >= P.y-P.h/2 && B.y-B.r <= P.y+P.h/2 && Math.abs(B.x-P.x) <= P.w/2+B.r) { const k = (B.x-P.x)/(P.w/2), a = k*1.0; speed = Math.min(520, speed+6); B.vx = Math.sin(a)*speed; B.vy = -Math.abs(Math.cos(a)*speed); B.y = P.y-P.h/2-B.r; M.beep(300,.04); }
        for (const b of br) { if (b.dead) continue; if (B.x+B.r > b.x && B.x-B.r < b.x+BW && B.y+B.r > b.y && B.y-B.r < b.y+BH) { b.dead = true; left--; M.add(10); M.beep(500+b.hue,.05); if (Math.random() < .22) drops.push({x:b.x+BW/2, y:b.y+BH, k:Math.random() < .5 ? "t" : "w"});
          const cx = Math.max(b.x, Math.min(B.x, b.x+BW)), cy = Math.max(b.y, Math.min(B.y, b.y+BH)); if (Math.abs(B.x-cx) > Math.abs(B.y-cy)) B.vx = -B.vx; else B.vy = -B.vy; break; } }
      }
      if (left <= 0) { const bonus = lives*50; M.add(bonus); M.end(M.score, `Cleared! +${bonus} for spare bagels.`); return; }
      if (B.y > 560) { lives--; M.beep(120,.2,"sawtooth"); B.on = false; speed = Math.max(330, speed-60); if (lives <= 0) M.end(M.score, "No bagels left."); }
    },
    drw(c){
      M.rect(0,0,480,540,"#16132a"); M.rect(0,40,480,2,"#ffffff22"); M.rect(0,LINE,480,2,"#ff5d7366"); M.txt("hold line",440,LINE-8,10,"#ff5d73aa");
      for (const b of br) if (!b.dead) { M.rect(b.x,b.y,BW,BH,`hsl(${b.hue+20} 70% 45%)`,6); M.face(b.ci,b.x+BW/2,b.y+BH/2,12); }
      for (const d of drops) M.txt(d.k === "t" ? "⏳" : "📞",d.x,d.y,24);
      M.rect(P.x-P.w/2,P.y-P.h/2,P.w,P.h,wide > 0 ? "#6ff0b0" : "#e8e8ff",6); M.txt("🥯",B.x,B.y,B.r*2.3);
      M.txt("Bagels "+"🥯".repeat(Math.max(0,lives-(B.on?1:0))),10,20,16,"#fff","left"); if (freeze > 0) M.txt("⏳ "+Math.ceil(freeze),440,20,16,"#9ff"); if (wide > 0) M.txt("📞 "+Math.ceil(wide),380,20,16,"#6ff0b0");
      if (!B.on) M.txt("Tap or press Space to launch",240,330,18,"#fff"); else M.txt("Catch ⏳ (freeze the wall) and 📞 (wide paddle)",240,528,12,"#9ab"); } };
};

/* ---------- Hey, Look! Answer the Phones: callers pop up with a patience ring. Answer them before they hang up. Three missed calls and it is over ---------- */
MGI.mole = M => {
  M.size(480,540); const holes = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) holes.push({x:90+c*150, y:170+r*115, o:null});
  let lives = 3, spawn = .6, elapsed = 0, combo = 0, calm = 0, msg = "";
  const spawnOne = () => { const free = holes.filter(h=>!h.o); if (!free.length) return; const h = M.pick(free), q = Math.random(), el = Math.max(.75, 2.1-elapsed*.022);
    h.o = q < .13 ? {k:"w", ci:CI("Bagel"), life:el*.9, age:0} : q < .22 ? {k:"g", ci:CI("Timer"), life:el, age:0} : {k:"c", ci:M.ri(0,NC-1), life:el, age:0}; };
  return {
    dbg:()=>({holes,lives}),
    ptr(t,x,y){ if (t !== "d") return; for (const h of holes) if (h.o && !h.o.hit && Math.hypot(x-h.x, y-h.y+20) < 46) { const o = h.o; o.hit = 1; o.age = Math.max(o.age, o.life-.18);
      if (o.k === "w") { lives--; combo = 0; M.beep(110,.2,"sawtooth"); msg = "That was the wrath bagel!"; if (lives <= 0) M.end(M.score, "Too many dropped calls."); }
      else { combo = Math.min(combo+1,20); const mult = 1+Math.floor(combo/5)*.5; if (o.k === "g") { calm = 3; msg = "Patience frozen 3s"; } M.add((o.k === "g" ? 30 : 10)*mult); M.beep(o.k === "g" ? 880 : 520,.05); } return; } },
    upd(dt){ elapsed += dt; if (calm > 0) calm -= dt; spawn -= dt; if (spawn <= 0) { spawn = Math.max(.34, 1.0-elapsed*.012); spawnOne(); if (elapsed > 25 && Math.random() < .4) spawnOne(); }
      for (const h of holes) if (h.o) { if (!h.o.hit && calm > 0 && h.o.k !== "w") continue; h.o.age += dt; if (h.o.age >= h.o.life) { const o = h.o; h.o = null; if (!o.hit && o.k !== "w") { lives--; combo = 0; M.beep(140,.2,"sawtooth"); msg = "Missed call!"; if (lives <= 0) { M.end(M.score, `You answered for ${Math.floor(elapsed)}s before the third dropped call.`); return; } } } } },
    drw(c){
      M.rect(0,0,480,540,"#1d2b1f"); M.txt("📞".repeat(Math.max(0,lives)),12,28,22,"#fff","left"); M.txt(combo > 1 ? "Streak ×"+(1+Math.floor(combo/5)*.5)+" ("+combo+")" : "",468,28,16,"#ffd84a","right");
      for (const h of holes) { c.fillStyle = "#0b150d"; c.beginPath(); c.ellipse(h.x,h.y+14,46,17,0,0,7); c.fill();
        if (h.o) { const o = h.o, p = Math.min(1,o.age/.12), yy = h.y+22-p*46; c.save(); c.beginPath(); c.rect(h.x-60,h.y-70,120,96); c.clip();
          if (o.k === "w") M.circ(h.x,yy,38,"#7a2e2e"); if (o.k === "g") M.circ(h.x,yy,38,"#e6b84a"); M.face(o.ci,h.x,yy,o.k === "c" ? 32 : 30,o.hit ? "#fff" : o.k === "w" ? "#ff4d4d" : o.k === "g" ? "#ffd84a" : null);
          if (o.k === "w") M.txt("✖",h.x+24,yy-22,22,"#ff4d4d"); c.restore();
          if (o.k !== "w" && !o.hit) { const f = 1-o.age/o.life; c.beginPath(); c.arc(h.x,h.y-28,40,-Math.PI/2,-Math.PI/2+Math.PI*2*f); c.lineWidth = 5; c.strokeStyle = f > .5 ? "#5be28a" : f > .25 ? "#ffd84a" : "#ff5d73"; c.stroke(); } }
        c.fillStyle = "#2c4a30"; c.beginPath(); c.ellipse(h.x,h.y+22,50,14,0,0,Math.PI); c.fill(); }
      M.txt(msg || "Answer every ring before it runs out  ·  gold = +30 & calm  ·  not the red bagel",240,512,12,"#cfe",null); } };
};

/* ---------- Run It Back: Simon, but the callers SWAP SEATS every round, so follow the person, not the position ---------- */
MGI.simon = M => {
  M.size(480,540); const seq = [], cols = ["#f0a04b","#4aa3ff","#c35bff","#ff5d73"], fr = [262,330,392,523]; let st = "show", i = 0, tm = .8, lit = -1, litT = 0, round = 0, wait = 0, seat = [0,1,2,3];   // seat[pos] = caller (0-3) sitting there
  const shuffle = () => { const old = seat.join(); do { seat = [0,1,2,3].sort(() => Math.random()-.5); } while (seat.join() === old); };
  const next = () => { seq.push(M.ri(0,3)); round++; i = 0; st = "show"; tm = .7; lit = -1; if (round > 1) shuffle(); };
  const press = k => { lit = k; litT = .28; M.beep(fr[k],.22,"sine",.35); };                                 // k = caller; the sound belongs to the caller
  next();
  const posOf = k => seat.indexOf(k);
  return {
    dbg:()=>({seq,st,i,seat}),
    ptr(t,x,y){ if (t !== "d" || st !== "in") return; const p = (x > 240 ? 1 : 0)+(y > 290 ? 2 : 0); if (y < 90) return; this.hit(seat[p]); },
    key(d,k){ if (!d || st !== "in") return; const m = {Digit1:0,Digit2:1,Digit3:2,Digit4:3,ArrowUp:0,ArrowRight:1,ArrowLeft:2,ArrowDown:3,KeyQ:0,KeyW:1,KeyA:2,KeyS:3}[k]; if (m !== undefined) this.hit(seat[m]); },
    hit(k){ press(k); if (seq[i] !== k) { st = "bad"; wait = 1.1; return; } i++; if (i >= seq.length) { st = "gap"; wait = .7; M.set(round); } },
    upd(dt){ if (litT > 0) { litT -= dt; if (litT <= 0) lit = -1; }
      if (st === "show") { tm -= dt; if (tm <= 0) { if (i < seq.length) { press(seq[i]); i++; tm = Math.max(.3, .62-round*.02); } else { st = "in"; i = 0; } } }
      else if (st === "gap") { wait -= dt; if (wait <= 0) next(); }
      else if (st === "bad") { wait -= dt; if (wait <= 0) M.end(round-1, `You got to round ${round-1}.`); } },
    drw(c){ M.rect(0,0,480,540,"#14172c"); M.txt("Round "+round,240,34,24,"#fff"); M.txt(st === "show" ? "Watch who joins…" : st === "in" ? "Your turn! Follow the callers, they moved." : st === "bad" ? "Wrong caller!" : "Nice! They swap seats…",240,66,15,"#cdd");
      for (let p = 0; p < 4; p++) { const k = seat[p], x = 20+(p%2)*220, y = 90+(p>>1)*200; c.globalAlpha = lit === k ? 1 : .42; M.rect(x,y,220,190,cols[k],18); c.globalAlpha = 1; M.face(PADS[k],x+110,y+95,lit === k ? 62 : 52,lit === k ? "#fff" : null); }
      M.txt("Tap a caller (or press 1-4 for the seat)",240,512,13,"#9ab"); } };
};

/* ---------- Name That Caller: the line is scrambled. Unscramble the name before the call fades (faster = more points) ---------- */
MGI.hang = M => {
  M.size(480,540);
  const POOL = [["BAGEL","Bagel"],["MORTIMER","Mortimer"],["TIMREK",null],["DISCORD",null],["COMMITTED",null],["SPOON",null],["OCTOPUS",null],["GOOBER",null],["HORSHAD",null],["GUARANTEE",null],["TERRIBLE",null],["LEGACY",null],["WINTER",null],["LOLLIPOP",null],["RAINBOWS",null],["JAKOB","Jakob"],["FINLEY","Finley"],["ALLAN","Allan"],["INTELL","Intell"],["BRANDON","BrandonMP611"],["ADEPTA","AdeptaHeretica"],["TIMER","Timer"],["JASON","Jason"],["BACON","BaconBrother"]];
  const words = []; const pool = POOL.slice(); while (words.length < 5) words.push(pool.splice(M.ri(0,pool.length-1),1)[0]);
  const LIM = 30; let wi = 0, tiles = [], slots = [], el = 0, st = "play", wait = 0, total = 0, shake = 0, got = 0;
  const word = () => words[wi][0];
  const setup = () => { const w = word(); let a; do { a = [...w].sort(() => Math.random()-.5); } while (a.join("") === w && w.length > 1); tiles = a.map(ch => ({ch, used:false})); slots = Array(w.length).fill(-1); el = 0; st = "play"; shake = 0; };
  setup();
  const SP = () => Math.min(48, 440/word().length);
  const tileXY = i => { const n = tiles.length, sp = SP(); return [240+(i-(n-1)/2)*sp, 380]; }, slotXY = i => { const n = slots.length, sp = SP(); return [240+(i-(n-1)/2)*sp, 250]; };
  const place = ti => { const si = slots.indexOf(-1); if (si < 0 || tiles[ti].used || st !== "play") return; slots[si] = ti; tiles[ti].used = true; M.beep(500+si*30,.04); if (!slots.includes(-1)) check(); };
  const unplace = si => { if (st !== "play" || slots[si] < 0) return; tiles[slots[si]].used = false; slots[si] = -1; };
  const check = () => { if (slots.map(t => tiles[t].ch).join("") === word()) { const pts = 100+3*Math.max(0,Math.ceil(LIM-el)); total += pts; got++; M.set(total); st = "won"; wait = 1.1; M.beep(800,.12,"triangle"); }
    else { st = "bad"; wait = .55; el += 3; shake = .4; M.beep(140,.2,"sawtooth"); } };
  const nextWord = () => { wi++; if (wi >= words.length) { M.end(total, `${got} of 5 solved.`); return; } setup(); };
  return {
    dbg:()=>({words,wi,tiles,slots,st}),
    ptr(t,x,y){ if (t !== "d") return; const sp = SP(); for (let i = 0; i < tiles.length; i++) { const [tx,ty] = tileXY(i); if (Math.abs(x-tx) < sp/2 && Math.abs(y-ty) < 30) { place(i); return; } }
      for (let i = 0; i < slots.length; i++) { const [sx,sy] = slotXY(i); if (Math.abs(x-sx) < sp/2 && Math.abs(y-sy) < 30) { unplace(i); return; } } },
    key(d,k){ if (!d) return; if (k === "Backspace") { for (let i = slots.length-1; i >= 0; i--) if (slots[i] >= 0) { unplace(i); break; } return; } if (/^Key[A-Z]$/.test(k)) { const ti = tiles.findIndex(t => !t.used && t.ch === k[3]); if (ti >= 0) place(ti); } },
    upd(dt){ if (shake > 0) shake -= dt; if (st === "play") { el += dt; if (el >= LIM) { st = "lost"; wait = 1.6; M.beep(120,.3,"sawtooth"); } }
      else { wait -= dt; if (wait <= 0) { if (st === "bad") { slots.fill(-1); tiles.forEach(t => t.used = false); st = "play"; } else nextWord(); } } },
    drw(c){ M.rect(0,0,480,540,"#1a2030"); M.txt(`Line ${wi+1}/5`,70,26,16,"#9ab"); const fr = Math.max(0,1-el/LIM); M.rect(150,18,300,10,"#ffffff1a",5); M.rect(150,18,300*fr,10,fr > .4 ? "#3ddc97" : fr > .2 ? "#ffd84a" : "#ff5d73",5);
      const ci = words[wi][1] ? CI(words[wi][1]) : -1; c.globalAlpha = Math.min(1,.18+el/LIM*.9); if (ci >= 0) M.face(ci,240,130,56,"#fff"); else M.txt("🎤",240,130,70); c.globalAlpha = 1;
      M.txt(st === "won" ? "Connected! +"+(100+3*Math.max(0,Math.ceil(LIM-el))) : st === "lost" ? "The call faded: "+word() : st === "bad" ? "Wrong order! +3s fade" : "Who is on the line? (the picture clears as time runs)",240,206,15,st === "lost" ? "#ff7a8a" : st === "won" ? "#7dffb3" : "#cfe");
      const sp = SP(), ox = shake > 0 ? Math.sin(shake*80)*6 : 0;
      for (let i = 0; i < slots.length; i++) { const [sx,sy] = slotXY(i); M.rect(sx-sp*.44+ox,sy-26,sp*.88,52,slots[i] >= 0 ? "#2f7a5a" : "#2a3350",8); if (slots[i] >= 0) M.txt(tiles[slots[i]].ch,sx+ox,sy+1,28,"#fff"); else if (st === "lost") M.txt(word()[i],sx,sy,26,"#ff7a8a"); }
      for (let i = 0; i < tiles.length; i++) { const [tx,ty] = tileXY(i); M.rect(tx-sp*.44,ty-26,sp*.88,52,tiles[i].used ? "#1e2438" : "#4a5a88",8); if (!tiles[i].used) M.txt(tiles[i].ch,tx,ty+1,28,"#fff"); }
      M.txt("Tap letters in order · tap a filled box to take it back · or type, Backspace",240,512,12,"#9ab"); } };
};

/* ---------- Mortimer's Chess (real chess, you are white) ---------- */
const CH = (() => {
  const V = {P:100,N:320,B:330,R:500,Q:900,K:0}, own = (p,s) => p && (s === "w" ? p === p.toUpperCase() : p === p.toLowerCase()), op = (p,s) => p && !own(p,s);
  const start = () => ({b:"rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR".split(""), s:"w", cs:{K:1,Q:1,k:1,q:1}, ep:-1, half:0});
  const N8 = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]], K8 = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  function attacked(b,sq,by){ const r = sq>>3, c = sq&7, P = by === "w" ? "P" : "p";
    const pr = by === "w" ? r+1 : r-1; if (pr >= 0 && pr < 8) for (const dc of [-1,1]) { const cc = c+dc; if (cc >= 0 && cc < 8 && b[pr*8+cc] === P) return true; }
    for (const [dr,dc] of N8) { const rr = r+dr, cc = c+dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr*8+cc] === (by === "w" ? "N" : "n")) return true; }
    for (const [dr,dc] of K8) { const rr = r+dr, cc = c+dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr*8+cc] === (by === "w" ? "K" : "k")) return true; }
    for (const [dr,dc] of K8) { let rr = r+dr, cc = c+dc; const diag = dr && dc; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const p = b[rr*8+cc]; if (p !== ".") { const u = p.toUpperCase(); if ((by === "w") === (p === u) && (u === "Q" || (diag ? u === "B" : u === "R"))) return true; break; } rr += dr; cc += dc; } }
    return false; }
  const king = (b,s) => b.indexOf(s === "w" ? "K" : "k");
  const inCheck = (pos,s) => attacked(pos.b, king(pos.b,s), s === "w" ? "b" : "w");
  function pseudo(pos){ const {b,s,cs,ep} = pos, out = [], dir = s === "w" ? -1 : 1;
    for (let i = 0; i < 64; i++) { const p = b[i]; if (p === "." || !own(p,s)) continue; const u = p.toUpperCase(), r = i>>3, c = i&7;
      if (u === "P") { const r1 = r+dir; if (r1 < 0 || r1 > 7) continue; const promo = r1 === 0 || r1 === 7;
        if (b[r1*8+c] === ".") { out.push({f:i,t:r1*8+c,pr:promo}); if ((s === "w" ? r === 6 : r === 1) && b[(r+2*dir)*8+c] === ".") out.push({f:i,t:(r+2*dir)*8+c,dp:1}); }
        for (const dc of [-1,1]) { const cc = c+dc; if (cc < 0 || cc > 7) continue; const t = r1*8+cc; if (op(b[t],s) && b[t] !== ".") out.push({f:i,t,pr:promo}); else if (t === ep) out.push({f:i,t,ep:1}); } }
      else if (u === "N" || u === "K") { for (const [dr,dc] of (u === "N" ? N8 : K8)) { const rr = r+dr, cc = c+dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; const t = rr*8+cc; if (b[t] === "." || op(b[t],s)) out.push({f:i,t}); }
        if (u === "K") { const home = s === "w" ? 60 : 4, e = s === "w" ? "w" : "b", oth = s === "w" ? "b" : "w"; if (i === home && !attacked(b,i,oth)) {
          if (cs[s === "w" ? "K" : "k"] && b[home+1] === "." && b[home+2] === "." && b[home+3] === (s === "w" ? "R" : "r") && !attacked(b,home+1,oth) && !attacked(b,home+2,oth)) out.push({f:i,t:home+2,cas:1});
          if (cs[s === "w" ? "Q" : "q"] && b[home-1] === "." && b[home-2] === "." && b[home-3] === "." && b[home-4] === (s === "w" ? "R" : "r") && !attacked(b,home-1,oth) && !attacked(b,home-2,oth)) out.push({f:i,t:home-2,cas:-1}); } } }
      else for (const [dr,dc] of K8) { const diag = dr && dc; if (u === "B" && !diag) continue; if (u === "R" && diag) continue; let rr = r+dr, cc = c+dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const t = rr*8+cc; if (b[t] === ".") out.push({f:i,t}); else { if (op(b[t],s)) out.push({f:i,t}); break; } rr += dr; cc += dc; } } }
    return out; }
  function make(pos,m){ const b = pos.b.slice(), p = b[m.f], u = p.toUpperCase(), s = pos.s, cs = Object.assign({},pos.cs); const cap = b[m.t] !== "." || m.ep; let ep = -1;
    b[m.t] = p; b[m.f] = "."; if (m.ep) b[m.t+(s === "w" ? 8 : -8)] = "."; if (m.pr) b[m.t] = s === "w" ? "Q" : "q"; if (m.dp) ep = (m.f+m.t)/2;
    if (m.cas) { const home = m.f; if (m.cas > 0) { b[home+1] = b[home+3]; b[home+3] = "."; } else { b[home-1] = b[home-4]; b[home-4] = "."; } }
    if (u === "K") { if (s === "w") cs.K = cs.Q = 0; else cs.k = cs.q = 0; }
    for (const [sq,k] of [[63,"K"],[56,"Q"],[7,"k"],[0,"q"]]) if (m.f === sq || m.t === sq) cs[k] = 0;
    return {b, s:s === "w" ? "b" : "w", cs, ep, half:(u === "P" || cap) ? 0 : pos.half+1}; }
  const legal = pos => pseudo(pos).filter(m => !inCheck(make(pos,m),pos.s));
  function evalPos(pos){ let sc = 0; for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (p === ".") continue; const u = p.toUpperCase(), r = i>>3, c = i&7, cen = 3-Math.max(Math.abs(c-3.5),Math.abs(r-3.5))+.5;
    let v = V[u]+(u === "N" || u === "B" || u === "P" ? cen*6 : 0); if (u === "P") v += (p === "P" ? 6-r : r-1)*6; sc += p === u ? v : -v; } return sc; }
  function search(pos,d,a,b2){ const ms = legal(pos); if (!ms.length) return inCheck(pos,pos.s) ? -30000-d : 0; if (d === 0) return (pos.s === "w" ? 1 : -1)*evalPos(pos);
    ms.sort((x,y) => (pos.b[y.t] !== "." ? V[pos.b[y.t].toUpperCase()] : 0)-(pos.b[x.t] !== "." ? V[pos.b[x.t].toUpperCase()] : 0));
    let best = -1e9; for (const m of ms) { const v = -search(make(pos,m),d-1,-b2,-a); if (v > best) best = v; if (best > a) a = best; if (a >= b2) break; } return best; }
  function ai(pos,depth,noise){ const ms = legal(pos); let best = null, bv = -1e9; for (const m of ms) { const v = -search(make(pos,m),depth-1,-1e9,1e9)+Math.random()*noise; if (v > bv) { bv = v; best = m; } } return best; }
  function perft(pos,d){ if (d === 0) return 1; let n = 0; for (const m of legal(pos)) n += perft(make(pos,m),d-1); return n; }
  return {start, legal, make, inCheck, ai, perft, own, attacked};
})();
MGI.chess = M => {
  M.size(480,540); let pos = CH.start(), sel = -1, opts = [], moves = 0, st = "me", msg = "Your move (white)", last = null, wait = 0, res = null, thinking = false, holds = 1, holdOn = false, thinkT = 0;
  const SYM = {K:"♚",Q:"♛",R:"♜",B:"♝",N:"♞",P:"♟"}, CELL = 56, X0 = 16, Y0 = 56; const resign = {x:360,y:496,w:104,h:32}, holdB = {x:226,y:496,w:120,h:32};
  const finish = (win, text, draw) => { st = "end"; res = {win,text,draw}; wait = 1.4; };
  const check = () => { const ms = CH.legal(pos); if (!ms.length) { if (CH.inCheck(pos,pos.s)) finish(pos.s === "b", pos.s === "b" ? "Checkmate! You beat Mortimer." : "Checkmate. Mortimer wins."); else finish(false,"Stalemate.",true); return true; }
    if (pos.half >= 100 || moves >= 100) { finish(false,"Draw.",true); return true; } return false; };
  const play = m => { pos = CH.make(pos,m); last = [m.f,m.t]; M.beep(m ? 260 : 200,.06,"triangle"); };
  const aiMove = () => { thinking = true; thinkT = 0; setTimeout(() => { if (!G || G.M !== M || st === "end") return; const ms = CH.legal(pos); const m = Math.random() < .2 ? M.pick(ms) : CH.ai(pos,1,70); thinking = false; if (m) play(m); if (!check()) { st = "me"; msg = CH.inCheck(pos,"w") ? "Check! Your move" : "Your move (white)"; } }, M.ri(1300,2600)); };   // Mortimer is a depth-1 player who blunders, and he takes a moment to think
  return {
    dbg:()=>({pos,st,CH}),
    ptr(t,x,y){ if (t !== "d" || st !== "me") return; if (x >= resign.x && x <= resign.x+resign.w && y >= resign.y && y <= resign.y+resign.h) { M.end(0,"You resigned."); return; }
      if (x >= holdB.x && x <= holdB.x+holdB.w && y >= holdB.y && y <= holdB.y+holdB.h) { if (holds > 0 && !holdOn) { holds--; holdOn = true; msg = "Mortimer goes on hold after your next move"; } return; }
      const c = Math.floor((x-X0)/CELL), r = Math.floor((y-Y0)/CELL); if (c < 0 || c > 7 || r < 0 || r > 7) return; const sq = r*8+c;
      const mv = opts.find(m => m.t === sq); if (sel >= 0 && mv) { play(mv); sel = -1; opts = []; moves++; if (!check()) { if (holdOn && !CH.inCheck(pos,"b")) { holdOn = false; pos = Object.assign({},pos,{s:"w",ep:-1}); if (!check()) { st = "me"; msg = "Mortimer was on hold. Move again!"; } } else { st = "ai"; msg = "Mortimer is thinking…"; aiMove(); } } return; }
      if (pos.b[sq] !== "." && CH.own(pos.b[sq],"w")) { sel = sq; opts = CH.legal(pos).filter(m => m.f === sq); } else { sel = -1; opts = []; } },
    upd(dt){ thinkT += dt; if (st === "end") { wait -= dt; if (wait <= 0) { if (res.win) { if (moves <= 25) M.flag("chess_fast"); M.end(Math.max(600,900-Math.max(0,moves-15)*6), res.text+` (${moves} moves)`); } else M.end(res.draw ? 150 : 0, res.text); } } },
    drw(c){ M.rect(0,0,480,540,"#1b1a26"); M.face(CI("Mortimer"),30,28,20,"#ddd"); M.txt(st === "ai" ? "Mortimer is thinking"+".".repeat(1+Math.floor(thinkT*2.5)%3) : msg,60,28,15,"#fff","left"); M.txt("Moves "+moves,462,28,13,"#9ab","right");
      for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) { const sq = r*8+q; M.rect(X0+q*CELL,Y0+r*CELL,CELL,CELL,(r+q)%2 ? "#6b5b8f" : "#d9d2ee");
        if (last && (last[0] === sq || last[1] === sq)) M.rect(X0+q*CELL,Y0+r*CELL,CELL,CELL,"#ffe06655"); if (sel === sq) M.rect(X0+q*CELL,Y0+r*CELL,CELL,CELL,"#4ade8099");
        const p = pos.b[sq]; if (p !== ".") { const w = p === p.toUpperCase(); c.font = "44px 'Segoe UI Symbol','Noto Sans Symbols2','Apple Symbols',serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 3; c.strokeStyle = w ? "#2a2540" : "#f4f0ff"; c.strokeText(SYM[p.toUpperCase()],X0+q*CELL+CELL/2,Y0+r*CELL+CELL/2+3); c.fillStyle = w ? "#fff" : "#1a1630"; c.fillText(SYM[p.toUpperCase()],X0+q*CELL+CELL/2,Y0+r*CELL+CELL/2+3); }
        const o = opts.find(m => m.t === sq); if (o) M.circ(X0+q*CELL+CELL/2,Y0+r*CELL+CELL/2,pos.b[sq] !== "." ? 24 : 8,pos.b[sq] !== "." ? "#ff5d7388" : "#4ade80aa"); }
      M.face(CI("Jason"),30,512,16,"#ddd"); M.txt("You (white)",54,512,13,"#cdd","left"); M.rect(resign.x,resign.y,resign.w,resign.h,"#3b2f4d",10); M.txt("Resign",resign.x+resign.w/2,resign.y+resign.h/2,14,"#ffb4c0");
      M.rect(holdB.x,holdB.y,holdB.w,holdB.h,holds > 0 || holdOn ? (holdOn ? "#2f7a5a" : "#2a4f8f") : "#2a2f40",10); M.txt(holdOn ? "On hold ✓" : holds > 0 ? "📞 Put on hold" : "Hold used",holdB.x+holdB.w/2,holdB.y+holdB.h/2,13,"#fff"); } };
};

/* ---------- The Long Call: Snake with wrap-around walls, and MORTIMER hunts the head. Gold Timer callers freeze him ---------- */
MGI.snake = M => {
  M.size(480,540); const N = 20, CS = 24, OY = 50; let body = [{x:10,y:10},{x:9,y:10},{x:8,y:10}], dir = {x:1,y:0}, nd = {x:1,y:0}, acc = 0, food = null, foodCi = 0, foodGold = false, foods = 0, sx = 0, sy = 0, hd = M.ri(0,NC-1), mort = {x:1,y:1}, mAcc = 0, frozen = 0, grace = 5, steps = 0, msg = "";
  const put = () => { let p; do { p = {x:M.ri(0,N-1), y:M.ri(0,N-1)}; } while (body.some(s => s.x === p.x && s.y === p.y) || (p.x === mort.x && p.y === mort.y)); food = p; foodGold = Math.random() < .2; foodCi = foodGold ? CI("Timer") : M.ri(0,NC-1); }; put();
  const turn = (x,y) => { if (x && dir.x === 0) nd = {x,y:0}; if (y && dir.y === 0) nd = {x:0,y}; };
  const wrapD = (a,b) => { let d = b-a; if (d > N/2) d -= N; if (d < -N/2) d += N; return d; };        // shortest way round the wrapping board
  const mortStep = () => { const h = body[0], dx = wrapD(mort.x,h.x), dy = wrapD(mort.y,h.y); if (Math.abs(dx) >= Math.abs(dy) && dx) mort.x = (mort.x+Math.sign(dx)+N)%N; else if (dy) mort.y = (mort.y+Math.sign(dy)+N)%N; else if (dx) mort.x = (mort.x+Math.sign(dx)+N)%N; };
  const mortHit = () => { const h = body[0]; if (mort.x === h.x && mort.y === h.y) return "head"; const k = body.findIndex((s,i) => i > 0 && s.x === mort.x && s.y === mort.y); return k > 0 ? k : false; };
  return {
    dbg:()=>({body,food,dir,N,mort,frozen}),
    ptr(t,x,y){ if (t === "d") { sx = x; sy = y; } else if (t === "m" && M.down) { const dx = x-sx, dy = y-sy; if (Math.abs(dx) > 22 || Math.abs(dy) > 22) { Math.abs(dx) > Math.abs(dy) ? turn(Math.sign(dx),0) : turn(0,Math.sign(dy)); sx = x; sy = y; } } },
    key(d,k){ if (!d) return; if (k === "ArrowLeft" || k === "KeyA") turn(-1,0); if (k === "ArrowRight" || k === "KeyD") turn(1,0); if (k === "ArrowUp" || k === "KeyW") turn(0,-1); if (k === "ArrowDown" || k === "KeyS") turn(0,1); },
    upd(dt){ if (frozen > 0) frozen -= dt; if (grace > 0) grace -= dt; acc += dt; const step = Math.max(.07, .14-foods*.0016);
      if (grace <= 0 && frozen <= 0) { mAcc += dt; const mstep = Math.max(.2, .36-foods*.003); while (mAcc >= mstep) { mAcc -= mstep; mortStep(); const hit = mortHit(); if (hit === "head") { M.beep(110,.3,"sawtooth"); M.end(M.score, "Mortimer caught the call."); return; } if (hit) { body.length = Math.max(3,hit); mort = {x:M.pick([0,N-1]), y:M.pick([0,N-1])}; msg = "Mortimer cut your call short!"; M.beep(150,.2,"sawtooth"); } } }
      while (acc >= step) { acc -= step; dir = nd; const h = {x:(body[0].x+dir.x+N)%N, y:(body[0].y+dir.y+N)%N};
        if (body.slice(0,-1).some(s => s.x === h.x && s.y === h.y)) { M.beep(110,.3,"sawtooth"); M.end(M.score, `The call reached ${body.length} callers.`); return; }
        body.unshift(h); if (h.x === mort.x && h.y === mort.y) { M.beep(110,.3,"sawtooth"); M.end(M.score, "You ran into Mortimer."); return; }
        if (h.x === food.x && h.y === food.y) { foods++; M.add(foodGold ? 20 : 10); M.beep(foodGold ? 900 : 700,.06); if (foodGold) { frozen = 5; msg = "Mortimer frozen 5s"; } put(); } else body.pop(); } },
    drw(c){ M.rect(0,0,480,540,"#101a22"); M.rect(0,OY,480,480,"#16242e"); for (let i = 0; i <= N; i++) { M.rect(i*CS,OY,1,480,"#ffffff0a"); M.rect(0,OY+i*CS,480,1,"#ffffff0a"); }
      M.txt("Callers: "+body.length,10,26,18,"#fff","left"); M.txt(frozen > 0 ? "❄ Mortimer "+Math.ceil(frozen)+"s" : grace > 0 ? "Mortimer wakes in "+Math.ceil(grace) : msg,470,26,13,"#9ef","right");
      M.face(foodCi,food.x*CS+CS/2,OY+food.y*CS+CS/2,CS/2+1,foodGold ? "#ffd84a" : "#7ddf9f");
      for (let i = body.length-1; i >= 1; i--) M.circ(body[i].x*CS+CS/2,OY+body[i].y*CS+CS/2,CS/2-2,`hsl(${150+i*7} 60% ${48-Math.min(18,i)}%)`);
      M.face(hd,body[0].x*CS+CS/2,OY+body[0].y*CS+CS/2,CS/2+1,"#fff"); c.globalAlpha = grace > 0 ? .45 : 1; M.face(CI("Mortimer"),mort.x*CS+CS/2,OY+mort.y*CS+CS/2,CS/2+2,frozen > 0 ? "#6fd8ff" : "#ff4d6d"); c.globalAlpha = 1; M.txt("Walls wrap around · gold callers freeze Mortimer",240,528,12,"#9ab"); } };
};
