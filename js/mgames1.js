/* mgames1.js | minigames 1-6: Bagel Cracker (Breakout), Whack-a-Caller, Run It Back (Simon), Name That Caller (Hangman), Mortimer's Chess, The Long Call (Snake) */
const NC = CALLERS.length, PADS = ["Bagel","Jason","BrandonMP611","ValorVanquish"].map(CI);

/* ---------- Bagel Cracker: Breakout ---------- */
MGI.brk = M => {
  M.size(480,540); const COLS = 8, ROWS = 6, BW = 52, BH = 30, GX = 6, X0 = (480-(COLS*(BW+GX)-GX))/2, Y0 = 70;
  const br = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) br.push({x:X0+c*(BW+GX), y:Y0+r*(BH+GX), ci:(r*COLS+c*3+r)%NC, hue:r*28});
  const P = {x:240, w:92, y:500, h:12}, B = {x:240, y:480, vx:0, vy:0, r:8, on:false}; let lives = 3, left = br.length, speed = 330, lost = false;
  const launch = () => { if (!B.on) { B.on = true; const a = (M.rnd(-.35,.35)); B.vx = Math.sin(a)*speed; B.vy = -Math.cos(a)*speed; } };
  return {
    dbg:()=>({B,P,lives}),
    ptr(t,x){ P.x = x; if (t === "d") launch(); },
    key(d,k){ if (d && (k === "Space" || k === "ArrowUp")) launch(); },
    upd(dt){
      if (M.keys.ArrowLeft) P.x -= 460*dt; if (M.keys.ArrowRight) P.x += 460*dt; P.x = Math.max(P.w/2, Math.min(480-P.w/2, P.x));
      if (!B.on) { B.x = P.x; B.y = P.y-P.h/2-B.r-1; return; }
      const steps = Math.ceil(speed*dt/4);
      for (let s = 0; s < steps; s++) { B.x += B.vx*dt/steps; B.y += B.vy*dt/steps;
        if (B.x < B.r) { B.x = B.r; B.vx = Math.abs(B.vx); } if (B.x > 480-B.r) { B.x = 480-B.r; B.vx = -Math.abs(B.vx); } if (B.y < B.r+40) { B.y = B.r+40; B.vy = Math.abs(B.vy); }
        if (B.vy > 0 && B.y+B.r >= P.y-P.h/2 && B.y-B.r <= P.y+P.h/2 && Math.abs(B.x-P.x) <= P.w/2+B.r) { const k = (B.x-P.x)/(P.w/2), a = k*1.0; speed = Math.min(520, speed+6); B.vx = Math.sin(a)*speed; B.vy = -Math.abs(Math.cos(a)*speed); B.y = P.y-P.h/2-B.r; M.beep(300,.04); }
        for (const b of br) { if (b.dead) continue; if (B.x+B.r > b.x && B.x-B.r < b.x+BW && B.y+B.r > b.y && B.y-B.r < b.y+BH) { b.dead = true; left--; M.add(10); M.beep(500+b.hue,.05);
          const cx = Math.max(b.x, Math.min(B.x, b.x+BW)), cy = Math.max(b.y, Math.min(B.y, b.y+BH)); if (Math.abs(B.x-cx) > Math.abs(B.y-cy)) B.vx = -B.vx; else B.vy = -B.vy; break; } }
      }
      if (left <= 0) { const bonus = lives*50; if (!lost) M.flag("brk_clean"); M.add(bonus); M.end(M.score, `Cleared! +${bonus} for spare bagels.`); return; }
      if (B.y > 560) { lives--; lost = true; M.beep(120,.2,"sawtooth"); B.on = false; speed = Math.max(330, speed-60); if (lives <= 0) M.end(M.score, "No bagels left."); }
    },
    drw(c){
      M.rect(0,0,480,540,"#16132a"); M.rect(0,40,480,2,"#ffffff22");
      for (const b of br) if (!b.dead) { M.rect(b.x,b.y,BW,BH,`hsl(${b.hue+20} 70% 45%)`,6); M.face(b.ci,b.x+BW/2,b.y+BH/2,12); }
      M.rect(P.x-P.w/2,P.y-P.h/2,P.w,P.h,"#e8e8ff",6); M.txt("🥯",B.x,B.y,B.r*2.3);
      M.txt("Bagels "+"🥯".repeat(Math.max(0,lives-(B.on?1:0))),10,20,16,"#fff","left"); if (!B.on) M.txt("Tap or press Space to launch",240,330,18,"#fff");
    } };
};

/* ---------- Hey, Look! Whack-a-Caller ---------- */
MGI.mole = M => {
  M.size(480,540); const holes = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) holes.push({x:90+c*150, y:170+r*115, o:null});
  let time = 30, spawn = 0, wrath = false;
  const spawnOne = () => { const free = holes.filter(h=>!h.o); if (!free.length) return; const h = M.pick(free), q = Math.random(), el = Math.max(.6, 1.15-(30-time)*.018);
    h.o = q < .14 ? {k:"w", ci:CI("Bagel"), life:el+.2, age:0} : q < .24 ? {k:"g", ci:CI("Timer"), life:el*.8, age:0} : {k:"c", ci:M.ri(0,NC-1), life:el, age:0}; };
  return {
    dbg:()=>({holes,time}),
    ptr(t,x,y){ if (t !== "d") return; for (const h of holes) if (h.o && !h.o.hit && Math.hypot(x-h.x, y-h.y+20) < 46) { const o = h.o; o.hit = 1; o.age = o.life-.18;
      if (o.k === "w") { wrath = true; M.add(-30); M.beep(110,.2,"sawtooth"); } else { M.add(o.k === "g" ? 30 : 10); M.beep(o.k === "g" ? 880 : 520,.05); } return; } },
    upd(dt){ time -= dt; if (time <= 0) { if (!wrath && M.score >= M.g.tiers[0]) M.flag("mole_clean"); M.end(M.score, wrath ? "" : "No wrath bagels hit!"); return; }
      spawn -= dt; if (spawn <= 0) { spawn = Math.max(.3, .75-(30-time)*.015); spawnOne(); if (time < 12 && Math.random() < .5) spawnOne(); }
      for (const h of holes) if (h.o) { h.o.age += dt; if (h.o.age >= h.o.life) h.o = null; } },
    drw(c){
      M.rect(0,0,480,540,"#1d2b1f"); M.txt("⏱ "+Math.ceil(time)+"s",240,28,22,"#fff");
      for (const h of holes) { c.fillStyle = "#0b150d"; c.beginPath(); c.ellipse(h.x,h.y+14,46,17,0,0,7); c.fill();
        if (h.o) { const o = h.o, p = Math.min(1,o.age/.12, (o.life-o.age)/.12), yy = h.y+22-p*46; c.save(); c.beginPath(); c.rect(h.x-60,h.y-70,120,96); c.clip();
          if (o.k === "w") M.circ(h.x,yy,38,"#7a2e2e"); if (o.k === "g") M.circ(h.x,yy,38,"#e6b84a"); M.face(o.ci,h.x,yy,o.k === "c" ? 32 : 30,o.hit ? "#fff" : o.k === "w" ? "#ff4d4d" : o.k === "g" ? "#ffd84a" : null);
          if (o.k === "w") M.txt("✖",h.x+24,yy-22,22,"#ff4d4d"); c.restore(); }
        c.fillStyle = "#2c4a30"; c.beginPath(); c.ellipse(h.x,h.y+22,50,14,0,0,Math.PI); c.fill(); }
      M.txt("Hit callers  ·  gold = +30  ·  don't hit the red bagel",240,512,13,"#cfe",null); } };
};

/* ---------- Run It Back: Simon ---------- */
MGI.simon = M => {
  M.size(480,540); const seq = [], cols = ["#f0a04b","#4aa3ff","#c35bff","#ff5d73"], fr = [262,330,392,523]; let st = "show", i = 0, tm = .8, lit = -1, litT = 0, round = 0, wait = 0;
  const next = () => { seq.push(M.ri(0,3)); round++; i = 0; st = "show"; tm = .7; lit = -1; };
  const press = k => { lit = k; litT = .28; M.beep(fr[k],.22,"sine",.35); };
  next();
  return {
    dbg:()=>({seq,st,i}),
    ptr(t,x,y){ if (t !== "d" || st !== "in") return; const k = (x > 240 ? 1 : 0)+(y > 290 ? 2 : 0); if (y < 90) return; this.hit(k); },
    key(d,k){ if (!d || st !== "in") return; const m = {Digit1:0,Digit2:1,Digit3:2,Digit4:3,ArrowUp:0,ArrowRight:1,ArrowLeft:2,ArrowDown:3,KeyQ:0,KeyW:1,KeyA:2,KeyS:3}[k]; if (m !== undefined) this.hit(m); },
    hit(k){ press(k); if (seq[i] !== k) { st = "bad"; wait = 1.1; return; } i++; if (i >= seq.length) { st = "gap"; wait = .7; M.set(round); if (round >= 16) M.flag("simon_16"); } },
    upd(dt){ if (litT > 0) { litT -= dt; if (litT <= 0) lit = -1; }
      if (st === "show") { tm -= dt; if (tm <= 0) { if (i < seq.length) { press(seq[i]); i++; tm = Math.max(.28, .6-round*.02); } else { st = "in"; i = 0; } } }
      else if (st === "gap") { wait -= dt; if (wait <= 0) next(); }
      else if (st === "bad") { wait -= dt; if (wait <= 0) M.end(round-1, `You got to round ${round-1}.`); } },
    drw(c){ M.rect(0,0,480,540,"#14172c"); M.txt("Round "+round,240,34,24,"#fff"); M.txt(st === "show" ? "Watch…" : st === "in" ? "Your turn!" : st === "bad" ? "Oops!" : "Nice!",240,66,16,"#cdd");
      for (let k = 0; k < 4; k++) { const x = 20+(k%2)*220, y = 90+(k>>1)*200; c.globalAlpha = lit === k ? 1 : .42; M.rect(x,y,220,190,cols[k],18); c.globalAlpha = 1; M.face(PADS[k],x+110,y+95,lit === k ? 62 : 52,lit === k ? "#fff" : null); }
      M.txt("Tap a caller (or press 1-4)",240,512,13,"#9ab"); } };
};

/* ---------- Name That Caller: Hangman ---------- */
MGI.hang = M => {
  M.size(480,540);
  const POOL = [["BAGEL","Bagel"],["MORTIMER","Mortimer"],["TIMREK",null],["DISCORD",null],["COMMITTED",null],["SPOON",null],["OCTOPUS",null],["GOOBER",null],["HORSHAD",null],["GUARANTEE",null],["TERRIBLE",null],["LEGACY",null],["WINTER",null],["LOLLIPOP",null],["RAINBOWS",null],["JAKOB","Jakob"],["FINLEY","Finley"],["ALLAN","Allan"],["INTELL","Intell"],["BRANDON","BrandonMP611"],["ADEPTA","AdeptaHeretica"],["TIMER","Timer"],["JASON","Jason"],["BACON","BaconBrother"]];
  const words = []; const pool = POOL.slice(); while (words.length < 5) words.push(pool.splice(M.ri(0,pool.length-1),1)[0]);
  let wi = 0, guessed = new Set(), miss = 0, st = "play", wait = 0, total = 0, perfect = false;
  const word = () => words[wi][0], done = () => [...word()].every(ch => guessed.has(ch));
  const keys = []; "QWERTYUIOPASDFGHJKLZXCVBNM".split("").forEach((ch,i) => { const rows = [10,9,7], r = i < 10 ? 0 : i < 19 ? 1 : 2, c = r === 0 ? i : r === 1 ? i-10 : i-19, off = (480-rows[r]*44)/2; keys.push({ch, x:off+c*44, y:360+r*54}); });
  const guess = ch => { if (st !== "play" || guessed.has(ch)) return; guessed.add(ch);
    if (!word().includes(ch)) { miss++; M.beep(130,.15,"sawtooth"); if (miss >= 6) { st = "lost"; wait = 1.5; } } else { M.beep(600,.05); if (done()) { const pts = 100+15*(6-miss); total += pts; M.set(total); if (miss === 0) M.flag("hang_perfect"); st = "won"; wait = 1.1; } } };
  const nextWord = () => { wi++; if (wi >= words.length) { M.end(total); return; } guessed = new Set(); miss = 0; st = "play"; };
  return {
    dbg:()=>({words,wi,guessed,st}),
    ptr(t,x,y){ if (t !== "d") return; for (const k of keys) if (x >= k.x && x < k.x+40 && y >= k.y && y < k.y+48) guess(k.ch); },
    key(d,k){ if (d && /^Key[A-Z]$/.test(k)) guess(k[3]); },
    upd(dt){ if (st === "won" || st === "lost") { wait -= dt; if (wait <= 0) nextWord(); } },
    drw(c){ M.rect(0,0,480,540,"#1a2030"); M.txt(`Word ${wi+1}/5`,70,26,16,"#9ab"); M.txt("Signal",400,26,14,"#9ab");
      for (let b = 0; b < 6; b++) M.rect(350+b*16,60-b*6-6,10,10+b*6,b < 6-miss ? "#3ddc97" : "#3a3f55",2);
      const ci = words[wi][1] ? CI(words[wi][1]) : -1; if (ci >= 0) { c.globalAlpha = Math.max(.25, 1-miss*.12); M.face(ci,240,120,52,"#fff"); c.globalAlpha = 1; } else M.txt("🎤",240,120,64);
      const w = word(), sp = Math.min(44, 440/w.length); [...w].forEach((ch,i) => { const x = 240+(i-(w.length-1)/2)*sp; M.rect(x-sp*.4,236,sp*.8,3,"#fff"); if (guessed.has(ch) || st === "lost") M.txt(ch,x,222,30,guessed.has(ch) ? "#fff" : "#ff7a8a"); });
      M.txt(st === "won" ? "Got it! +"+(100+15*(6-miss)) : st === "lost" ? "The call dropped!" : miss ? `${6-miss} mistakes left` : "6 mistakes allowed",240,290,18,st === "lost" ? "#ff7a8a" : "#cfe");
      for (const k of keys) M.rect(k.x,k.y,40,48,!guessed.has(k.ch) ? "#34405e" : word().includes(k.ch) ? "#1f7a52" : "#5a2b35",8) || M.txt(k.ch,k.x+20,k.y+25,20,guessed.has(k.ch) ? "#aaa" : "#fff"); } };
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
  M.size(480,540); let pos = CH.start(), sel = -1, opts = [], moves = 0, st = "me", msg = "Your move (white)", last = null, wait = 0, res = null, thinking = false;
  const SYM = {K:"♚",Q:"♛",R:"♜",B:"♝",N:"♞",P:"♟"}, CELL = 56, X0 = 16, Y0 = 56; const resign = {x:360,y:496,w:104,h:32};
  const finish = (win, text, draw) => { st = "end"; res = {win,text,draw}; wait = 1.4; };
  const check = () => { const ms = CH.legal(pos); if (!ms.length) { if (CH.inCheck(pos,pos.s)) finish(pos.s === "b", pos.s === "b" ? "Checkmate! You beat Mortimer." : "Checkmate. Mortimer wins."); else finish(false,"Stalemate.",true); return true; }
    if (pos.half >= 100 || moves >= 100) { finish(false,"Draw.",true); return true; } return false; };
  const play = m => { pos = CH.make(pos,m); last = [m.f,m.t]; M.beep(m ? 260 : 200,.06,"triangle"); };
  const aiMove = () => { thinking = true; setTimeout(() => { if (!G || G.M !== M || st === "end") return; const m = CH.ai(pos,2,35); thinking = false; if (m) play(m); if (!check()) { st = "me"; msg = CH.inCheck(pos,"w") ? "Check! Your move" : "Your move (white)"; } }, 60); };
  return {
    dbg:()=>({pos,st,CH}),
    ptr(t,x,y){ if (t !== "d" || st !== "me") return; if (x >= resign.x && x <= resign.x+resign.w && y >= resign.y && y <= resign.y+resign.h) { M.end(0,"You resigned."); return; }
      const c = Math.floor((x-X0)/CELL), r = Math.floor((y-Y0)/CELL); if (c < 0 || c > 7 || r < 0 || r > 7) return; const sq = r*8+c;
      const mv = opts.find(m => m.t === sq); if (sel >= 0 && mv) { play(mv); sel = -1; opts = []; moves++; if (!check()) { st = "ai"; msg = "Mortimer is thinking…"; aiMove(); } return; }
      if (pos.b[sq] !== "." && CH.own(pos.b[sq],"w")) { sel = sq; opts = CH.legal(pos).filter(m => m.f === sq); } else { sel = -1; opts = []; } },
    upd(dt){ if (st === "end") { wait -= dt; if (wait <= 0) { if (res.win) { if (moves <= 25) M.flag("chess_fast"); M.end(Math.max(600,900-Math.max(0,moves-15)*6), res.text+` (${moves} moves)`); } else M.end(res.draw ? 150 : 0, res.text); } } },
    drw(c){ M.rect(0,0,480,540,"#1b1a26"); M.face(CI("Mortimer"),30,28,20,"#ddd"); M.txt(msg,60,28,16,"#fff","left"); M.txt("Moves "+moves,462,28,13,"#9ab","right");
      for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) { const sq = r*8+q; M.rect(X0+q*CELL,Y0+r*CELL,CELL,CELL,(r+q)%2 ? "#6b5b8f" : "#d9d2ee");
        if (last && (last[0] === sq || last[1] === sq)) M.rect(X0+q*CELL,Y0+r*CELL,CELL,CELL,"#ffe06655"); if (sel === sq) M.rect(X0+q*CELL,Y0+r*CELL,CELL,CELL,"#4ade8099");
        const p = pos.b[sq]; if (p !== ".") { const w = p === p.toUpperCase(); c.font = "44px 'Segoe UI Symbol','Noto Sans Symbols2','Apple Symbols',serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 3; c.strokeStyle = w ? "#2a2540" : "#f4f0ff"; c.strokeText(SYM[p.toUpperCase()],X0+q*CELL+CELL/2,Y0+r*CELL+CELL/2+3); c.fillStyle = w ? "#fff" : "#1a1630"; c.fillText(SYM[p.toUpperCase()],X0+q*CELL+CELL/2,Y0+r*CELL+CELL/2+3); }
        const o = opts.find(m => m.t === sq); if (o) M.circ(X0+q*CELL+CELL/2,Y0+r*CELL+CELL/2,pos.b[sq] !== "." ? 24 : 8,pos.b[sq] !== "." ? "#ff5d7388" : "#4ade80aa"); }
      M.face(CI("Jason"),30,512,16,"#ddd"); M.txt("You (white)",54,512,14,"#cdd","left"); M.rect(resign.x,resign.y,resign.w,resign.h,"#3b2f4d",10); M.txt("Resign",resign.x+resign.w/2,resign.y+resign.h/2,14,"#ffb4c0"); } };
};

/* ---------- The Long Call: Snake ---------- */
MGI.snake = M => {
  M.size(480,540); const N = 20, CS = 24, OY = 50; let body = [{x:10,y:10},{x:9,y:10},{x:8,y:10}], dir = {x:1,y:0}, nd = {x:1,y:0}, acc = 0, food = null, foodCi = 0, foods = 0, sx = 0, sy = 0, hd = M.ri(0,NC-1);
  const put = () => { let p; do { p = {x:M.ri(0,N-1), y:M.ri(0,N-1)}; } while (body.some(s => s.x === p.x && s.y === p.y)); food = p; foodCi = M.ri(0,NC-1); }; put();
  const turn = (x,y) => { if (x && dir.x === 0) nd = {x,y:0}; if (y && dir.y === 0) nd = {x:0,y}; };
  return {
    dbg:()=>({body,food,dir,N}),
    ptr(t,x,y){ if (t === "d") { sx = x; sy = y; } else if (t === "m" && M.down) { const dx = x-sx, dy = y-sy; if (Math.abs(dx) > 22 || Math.abs(dy) > 22) { Math.abs(dx) > Math.abs(dy) ? turn(Math.sign(dx),0) : turn(0,Math.sign(dy)); sx = x; sy = y; } } },
    key(d,k){ if (!d) return; if (k === "ArrowLeft" || k === "KeyA") turn(-1,0); if (k === "ArrowRight" || k === "KeyD") turn(1,0); if (k === "ArrowUp" || k === "KeyW") turn(0,-1); if (k === "ArrowDown" || k === "KeyS") turn(0,1); },
    upd(dt){ acc += dt; const step = Math.max(.065, .14-foods*.0017);
      while (acc >= step) { acc -= step; dir = nd; const h = {x:body[0].x+dir.x, y:body[0].y+dir.y};
        if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= N || body.slice(0,-1).some(s => s.x === h.x && s.y === h.y)) { M.beep(110,.3,"sawtooth"); M.end(foods*10, `The call reached ${body.length} callers.`); return; }
        body.unshift(h); if (h.x === food.x && h.y === food.y) { foods++; M.add(10); M.beep(700,.06); if (body.length >= 30) M.flag("snake_30"); put(); } else body.pop(); } },
    drw(c){ M.rect(0,0,480,540,"#101a22"); M.rect(0,OY,480,480,"#16242e"); for (let i = 0; i <= N; i++) { M.rect(i*CS,OY,1,480,"#ffffff0a"); M.rect(0,OY+i*CS,480,1,"#ffffff0a"); }
      M.txt("Callers: "+body.length,10,26,18,"#fff","left"); M.face(foodCi,food.x*CS+CS/2,OY+food.y*CS+CS/2,CS/2+1,"#ffd84a");
      for (let i = body.length-1; i >= 1; i--) M.circ(body[i].x*CS+CS/2,OY+body[i].y*CS+CS/2,CS/2-2,`hsl(${150+i*7} 60% ${48-Math.min(18,i)}%)`);
      M.face(hd,body[0].x*CS+CS/2,OY+body[0].y*CS+CS/2,CS/2+1,"#fff"); } };
};
