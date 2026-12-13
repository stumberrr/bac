/* mgames3.js | minigames 13-18: BAC Cards (Uno-style), Fruit Loops Crush (match-3), Do Not Use If Glowing (Minesweeper), Pong With Timrek, Octopus Invaders, Best Day Rhythm */

/* ---------- BAC Cards: Uno-style, with a DEAD-AIR TIMER (dither too long and you draw) and ECHOES (play a card identical to the top card and you go again) ---------- */
MGI.uno = M => {
  M.size(480,540); const COL = ["#e04b4b","#e8c13a","#3fb36b","#4a86e8"], EMB = [CI("Jason"),CI("Bagel"),CI("Brandon") >= 0 ? CI("Brandon") : CI("BrandonMP611"),CI("ValorVanquish")];
  let deck = []; for (let c = 0; c < 4; c++) { deck.push({c,v:0}); for (let v = 1; v <= 9; v++) { deck.push({c,v},{c,v}); } for (const v of ["S","R","+"]) deck.push({c,v},{c,v}); } for (let i = 0; i < 4; i++) deck.push({c:-1,v:"W"},{c:-1,v:"4"});
  const shuffle = a => { for (let i = a.length-1; i > 0; i--) { const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }; shuffle(deck);
  const hands = [[],[],[]], names = ["You","Mortimer","Val"], faces = [CI("Jason"),CI("Mortimer"),CI("ValorVanquish")];
  const draw = () => { if (!deck.length) { const top = disc.pop(); deck = shuffle(disc.splice(0)); disc.push(top); for (const k of deck) if (k.c === -1 || k.w) k.c = -1; } return deck.pop(); };
  for (let i = 0; i < 7; i++) for (const h of hands) h.push(deck.pop());
  let disc = []; let top = deck.pop(); while (top.c < 0 || typeof top.v === "string") { deck.unshift(top); top = deck.pop(); } disc.push(top);
  let tLeft = 10, thinkT = 0, cur = top.c, turn = 0, dir = 1, said = false, calledOk = false, st = "me", wait = 0, picking = null, msg = "Your turn", over = false, canDraw = true;
  const ok = c => c.c === -1 || c.c === cur || c.v === disc[disc.length-1].v;
  const setMsg = t => { msg = t; };
  const nextIdx = (from,n) => ((from+dir*n)%3+3)%3;
  function applyCard(p,card){ // returns true if the next player is skipped
    let skip = false; const nxt = nextIdx(p,1);
    if (card.v === "S") skip = true; else if (card.v === "R") { dir = -dir; skip = false; } else if (card.v === "+") { for (let i = 0; i < 2; i++) hands[nxt].push(draw()); skip = true; } else if (card.v === "4") { for (let i = 0; i < 4; i++) hands[nxt].push(draw()); skip = true; }
    return skip; }
  function play(p,i,color){ const card = hands[p].splice(i,1)[0]; disc.push(card); cur = card.c === -1 ? color : card.c; M.beep(card.c === -1 ? 700 : 400,.06,"triangle");
    if (hands[p].length === 0) { over = true; const left = hands[1].length+hands[2].length; if (p === 0) { if (calledOk) M.flag("uno_called"); setTimeout(() => M.end(500+20*Math.min(14,left), `You went out! They held ${left} cards.`), 700); } else setTimeout(() => M.end(0,`${names[p]} went out first.`), 700); return; }
    if (p === 0 && hands[0].length === 1) { if (said) { calledOk = true; } else { for (let k = 0; k < 2; k++) hands[0].push(draw()); setMsg("You forgot to say UNO! Draw 2."); } }
    const echo = disc.length >= 3 && typeof card.v === "number" && disc[disc.length-2].v === card.v && disc[disc.length-2].c === card.c && card.c >= 0; let skip = applyCard(p,card); if (echo) { turn = p; setMsg(p === 0 ? "Echo! Play again" : names[p]+" echoed and plays again"); } else turn = nextIdx(p,skip ? 2 : 1); tLeft = 10; thinkT = 0; st = turn === 0 ? "me" : "ai"; wait = M.rnd(1.3,2.2); if (turn === 0) { canDraw = true; said = false; if (!msg.startsWith("You forgot") && !msg.startsWith("Echo")) setMsg("Your turn"); } }
  const aiPlay = p => { const h = hands[p], opts = h.map((c,i) => [c,i]).filter(([c]) => ok(c));
    if (!opts.length) { const c = draw(); h.push(c); if (ok(c)) opts.push([c,h.length-1]); else { turn = nextIdx(p,1); st = turn === 0 ? "me" : "ai"; wait = M.rnd(1.1,1.8); if (turn === 0) { canDraw = true; said = false; setMsg("Your turn"); } return; } }
    opts.sort((a,b) => (typeof b[0].v === "string" ? 1 : 0)-(typeof a[0].v === "string" ? 1 : 0)); let [c,i] = (Math.random() < .6 ? M.pick(opts) : opts[0]); let color = cur; if (c.c === -1) { const cnt = [0,0,0,0]; h.forEach(k => { if (k.c >= 0) cnt[k.c]++; }); color = cnt.indexOf(Math.max(...cnt)); } play(p,i,color); };
  const layout = () => { const n = hands[0].length, w = 64, step = Math.min(70, (440-w)/Math.max(1,n-1)), x0 = 240-((n-1)*step+w)/2; return hands[0].map((c,i) => ({c,i,x:x0+i*step,y:400,w,h:90})); };
  const btnU = {x:20,y:310,w:90,h:40}, btnD = {x:150,y:240,w:80,h:110};
  return {
    dbg:()=>({hands,st,cur,picking,disc,canDraw,turn}),
    ptr(t,x,y){ if (t !== "d" || over) return;
      if (picking !== null) { for (let k = 0; k < 4; k++) { const bx = 60+k*90; if (x >= bx && x < bx+80 && y >= 230 && y < 300) { const i = picking; picking = null; play(0,i,k); return; } } return; }
      if (st !== "me") return; if (x >= btnU.x && x <= btnU.x+btnU.w && y >= btnU.y && y <= btnU.y+btnU.h) { said = true; M.beep(900,.1); return; }
      if (x >= btnD.x && x <= btnD.x+btnD.w && y >= btnD.y && y <= btnD.y+btnD.h && canDraw) { const c = draw(); hands[0].push(c); canDraw = false; if (!ok(c)) { turn = nextIdx(0,1); st = "ai"; wait = M.rnd(1.1,1.8); setMsg("No play. Next player."); } else setMsg("You can play it!"); return; }
      const L = layout(); for (let k = L.length-1; k >= 0; k--) { const e = L[k]; if (x >= e.x && x < e.x+e.w && y >= e.y-10 && y < e.y+e.h) { if (!ok(e.c)) { setMsg("That card doesn’t match."); M.beep(150,.1); return; } if (e.c.c === -1) { picking = e.i; setMsg("Pick a colour"); return; } play(0,e.i); return; } } },
    key(d,k){ if (d && k === "KeyU") said = true; },
    upd(dt){ if (over) return; thinkT += dt;
      if (st === "me" && picking === null) { tLeft -= dt; if (tLeft <= 0) { const c = draw(); hands[0].push(c); M.beep(140,.2,"sawtooth"); tLeft = 10; if (!ok(c)) { turn = nextIdx(0,1); st = "ai"; wait = 1.2; setMsg("Dead air! You drew a card."); } else { setMsg("Dead air! You drew a playable card."); canDraw = false; } } }
      if (st === "ai") { wait -= dt; if (wait <= 0) { wait = 9; aiPlay(turn); } } },
    drw(c){ M.rect(0,0,480,540,"#10261b"); const card = (x,y,w,h,k,dim) => { c.globalAlpha = dim ? .45 : 1; M.rect(x,y,w,h,k.c < 0 ? "#222" : COL[k.c],8); if (k.c === -1) { for (let q = 0; q < 4; q++) M.rect(x+4+(q%2)*(w/2-4),y+4+(q>>1)*(h/2-4),w/2-4,h/2-4,COL[q],4); } M.rect(x+4,y+4,w-8,h-8,"#ffffff12",6); if (k.c >= 0) M.face(EMB[k.c],x+w/2,y+h-18,10); M.txt(k.v === "S" ? "⦸" : k.v === "R" ? "⇄" : k.v === "+" ? "+2" : k.v === "W" ? "★" : k.v === "4" ? "+4" : String(k.v),x+w/2,y+h/2-6,w > 50 ? 26 : 18,"#fff"); c.globalAlpha = 1; };
      for (let p = 1; p <= 2; p++) { const x = p === 1 ? 20 : 300; M.face(faces[p],x+30,48,26,turn === p ? "#ffd84a" : "#ffffff55"); M.txt(names[p],x+66,40,16,"#fff","left"); M.txt(hands[p].length+" cards",x+66,60,13,"#9db","left"); for (let k = 0; k < Math.min(8,hands[p].length); k++) M.rect(x+k*14,84,22,32,"#33407a",4); }
      M.txt(st === "ai" && !over ? names[turn]+" is thinking"+".".repeat(1+Math.floor(thinkT*2.5)%3) : msg,240,150,17,over ? "#ffd84a" : "#fff"); if (st === "me" && !over) { M.rect(120,168,240,6,"#ffffff1a",3); M.rect(120,168,240*Math.max(0,tLeft/10),6,tLeft > 4 ? "#3ddc97" : "#ff5d73",3); } card(206,200,68,96,disc[disc.length-1]); M.circ(300,248,14,COL[cur] || "#fff"); M.txt("Colour",300,276,11,"#9db"); M.rect(btnD.x,btnD.y,btnD.w,btnD.h,canDraw && st === "me" ? "#2a3f8f" : "#1a244f",10); M.txt("Draw",btnD.x+40,btnD.y+55,18,"#fff");
      M.rect(btnU.x,btnU.y,btnU.w,btnU.h,said ? "#2f9f5f" : "#b8423f",10); M.txt(said ? "UNO! ✓" : "UNO!",btnU.x+45,btnU.y+20,18,"#fff");
      for (const e of layout()) card(e.x,e.y-(st === "me" && ok(e.c) ? 14 : 0),e.w,e.h,e.c,st !== "me" || !ok(e.c)); M.txt("Your cards: "+hands[0].length,240,528,13,"#9db");
      if (picking !== null) { M.rect(30,210,420,110,"#000000cc",14); for (let k = 0; k < 4; k++) M.rect(60+k*90,230,80,70,COL[k],10); } } };
};

/* ---------- Fruit Loops Crush: match-3 where every match KEEPS THE CALL ALIVE (+time per loop cleared). Run out of time and the call drops ---------- */
MGI.m3 = M => {
  /* Eight-by-eight match-three. Each colour has its own SHAPE too. Match 4 in a line = a LINE BLASTER (clears its row or column), match 5 = a RAINBOW (swap it with any loop to clear every loop of that colour),
     match in an L or T shape = a BOMB (clears the 3x3 around it). Every match you get adds a full second to the call; the call also runs out faster the longer it goes on. */
  M.size(480,540); const N = 8, CS = 56, X0 = 16, Y0 = 70, CLR = ["#ff5d73","#ffb347","#ffe45e","#5be28a","#5bb6ff","#c07bff"], RB = 6, MAXT = 45;
  let g = [], sp = [], fall = [], time = 40, el = 0, sel = null, ph = "idle", wait = 0, chain = 0, chainMax = 0, swapped = null, pops = [], drag = null, plus = [], lastMove = null;
  const rnd = () => M.ri(0,5);
  const mk = fn => Array.from({length:N},(_,r) => Array.from({length:N},(_,c) => fn(r,c)));
  function runs(){ const out = [];
    for (let r = 0; r < N; r++) { let c = 0; while (c < N) { const v = g[r][c]; let k = c; while (k < N && g[r][k] === v) k++; if (v >= 0 && v < RB && k-c >= 3) { const cells = []; for (let q = c; q < k; q++) cells.push(r*N+q); out.push({cells,dir:"h",v}); } c = k; } }
    for (let c = 0; c < N; c++) { let r = 0; while (r < N) { const v = g[r][c]; let k = r; while (k < N && g[k][c] === v) k++; if (v >= 0 && v < RB && k-r >= 3) { const cells = []; for (let q = r; q < k; q++) cells.push(q*N+c); out.push({cells,dir:"v",v}); } r = k; } }
    return out; }
  const find = () => { const s = new Set(); runs().forEach(x => x.cells.forEach(i => s.add(i))); return [...s]; };
  function hasMove(){ for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { if (g[r][c] === RB) return true; for (const [dr,dc] of [[0,1],[1,0]]) { const r2 = r+dr, c2 = c+dc; if (r2 >= N || c2 >= N) continue; if (g[r2][c2] === RB) return true; [g[r][c],g[r2][c2]] = [g[r2][c2],g[r][c]]; const f = runs().length > 0; [g[r][c],g[r2][c2]] = [g[r2][c2],g[r][c]]; if (f) return true; } } return false; }
  const init = () => { do { g = mk(rnd); sp = mk(() => 0); fall = mk(() => 0); } while (runs().length || !hasMove()); };
  const swap = (a,b) => { for (const arr of [g,sp]) { const t = arr[a.r][a.c]; arr[a.r][a.c] = arr[b.r][b.c]; arr[b.r][b.c] = t; } };
  /* clear a set of cells: specials inside it fire too (chain reaction), new specials (made) stay behind, time and score are paid */
  function clearSet(first, made, groups, extraPts){
    const clr = new Set(first), q = [...first]; let fired = 0;
    while (q.length) { const i = q.pop(), r = i/N|0, c = i%N, t = sp[r][c]; if (!t) continue; fired++;
      const add = j => { if (!clr.has(j)) { clr.add(j); q.push(j); } };
      if (t === 1) for (let k = 0; k < N; k++) add(r*N+k); else if (t === 2) for (let k = 0; k < N; k++) add(k*N+c);
      else if (t === 3) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r+dr, cc = c+dc; if (rr >= 0 && rr < N && cc >= 0 && cc < N) add(rr*N+cc); } }
    for (const i of made.keys()) clr.delete(i);
    chain++; chainMax = Math.max(chainMax,chain); if (chain >= 5) M.flag("m3_chain");
    const n = clr.size, pts = n*30*chain+(n > 3 ? (n-3)*40 : 0)+fired*100*chain+(extraPts||0); M.add(pts);
    const secs = groups + fired*.5; time = Math.min(MAXT,time+secs); plus.push({x:X0+N*CS/2,y:Y0-6,t:0,s:"+"+(Math.round(secs*10)/10)+"s"});
    M.beep(500+chain*90,.09,"triangle"); if (fired) M.beep(180,.12,"sawtooth",.3);
    clr.forEach(i => { const r = i/N|0, c = i%N; pops.push({x:X0+c*CS+CS/2,y:Y0+r*CS+CS/2,t:0,col:g[r][c] === RB ? "#fff" : CLR[g[r][c]]||"#fff"}); g[r][c] = -1; sp[r][c] = 0; });
    for (const [i,t] of made) { const r = i/N|0, c = i%N; sp[r][c] = t.t; if (t.t === 4) g[r][c] = RB; else g[r][c] = t.v; }   // new specials appear where the match was
    ph = "clear"; wait = .12; }
  const resolve = () => { const rs = runs(); if (!rs.length) { chain = 0; ph = "idle"; if (!hasMove()) init(); return; }
    // group runs that share a loop: that is one "match" (and one second)
    const par = rs.map((_,i) => i), fnd = x => par[x] === x ? x : (par[x] = fnd(par[x])); for (let a = 0; a < rs.length; a++) for (let b = a+1; b < rs.length; b++) if (rs[a].v === rs[b].v && rs[a].cells.some(i => rs[b].cells.includes(i))) par[fnd(a)] = fnd(b);
    const groups = new Set(rs.map((_,i) => fnd(i))).size, cells = new Set(), made = new Map(), pick = (cs) => { const mv = lastMove && cs.find(i => lastMove.includes(i)); return mv !== undefined && mv !== null ? mv : cs[Math.min(1,cs.length-1)]; };
    const put = (i,t,v) => { const o = made.get(i); if (!o || t > o.t) made.set(i,{t,v}); };
    rs.forEach(x => x.cells.forEach(i => cells.add(i)));
    for (const x of rs) { if (x.cells.length >= 5) put(pick(x.cells),4,x.v); else if (x.cells.length === 4) put(pick(x.cells),x.dir === "h" ? 1 : 2,x.v); }
    for (const a of rs) if (a.dir === "h") for (const b of rs) if (b.dir === "v" && b.v === a.v) { const x = a.cells.find(i => b.cells.includes(i)); if (x !== undefined) put(x,3,a.v); }   // L and T shapes make a bomb
    lastMove = null; clearSet(cells,made,groups); };
  const gravity = () => { for (let c = 0; c < N; c++) { let w = N-1; for (let r = N-1; r >= 0; r--) if (g[r][c] >= 0) { if (w !== r) { g[w][c] = g[r][c]; sp[w][c] = sp[r][c]; fall[w][c] = w-r; g[r][c] = -1; sp[r][c] = 0; } w--; } for (let r = w; r >= 0; r--) { g[r][c] = rnd(); sp[r][c] = 0; fall[r][c] = w+2; } } ph = "fall"; wait = .17; };
  const trySwap = (a,b) => { swap(a,b);
    if (g[a.r][a.c] === RB || g[b.r][b.c] === RB) {                    // a rainbow: clears every loop of the colour it was swapped with
      const both = g[a.r][a.c] === RB && g[b.r][b.c] === RB, other = g[a.r][a.c] === RB ? g[b.r][b.c] : g[a.r][a.c], set = new Set([a.r*N+a.c,b.r*N+b.c]);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (both || g[r][c] === other) set.add(r*N+c);
      swapped = null; lastMove = null; clearSet(set,new Map(),1,both ? 600 : 250); return; }
    lastMove = [a.r*N+a.c,b.r*N+b.c];
    if (runs().length) { swapped = null; resolve(); } else { swapped = [a,b]; ph = "back"; wait = .14; M.beep(150,.08); } };
  init();
  return {
    dbg:()=>({g,sp,ph,N,time,RB,clear:clearSet,trySwap,resolve}),
    ptr(t,x,y){ if (t === "u") { drag = null; return; } if (ph !== "idle" || time <= 0) return;
      if (t === "m") { if (!drag || Math.max(Math.abs(x-drag.x),Math.abs(y-drag.y)) < CS*.35) return; const horiz = Math.abs(x-drag.x) > Math.abs(y-drag.y), a = {r:drag.r,c:drag.c}, b = {r:a.r+(horiz ? 0 : y > drag.y ? 1 : -1), c:a.c+(horiz ? (x > drag.x ? 1 : -1) : 0)}; drag = null; if (b.r < 0 || b.r >= N || b.c < 0 || b.c >= N) return; sel = null; trySwap(a,b); return; }
      if (t !== "d") return; const c = Math.floor((x-X0)/CS), r = Math.floor((y-Y0)/CS); if (c < 0 || c >= N || r < 0 || r >= N) { sel = null; drag = null; return; }
      drag = {x,y,r,c};   // SWIPE: drag from a loop toward a neighbour to swap them in one move; two taps still work
      if (!sel) { sel = {r,c}; return; } if (Math.abs(sel.r-r)+Math.abs(sel.c-c) === 1) { const a = sel; sel = null; drag = null; trySwap(a,{r,c}); } else sel = {r,c}; },
    upd(dt){ el += dt; time -= dt*(1+Math.max(0,(el-40)/80)); if (time <= 0 && ph === "idle") { M.end(M.score, chainMax > 1 ? `Best chain: ${chainMax}.` : ""); return; }   // the longer you last, the faster the call drains
      for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < .3); for (const p of plus) p.t += dt; plus = plus.filter(p => p.t < .9); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fall[r][c] > 0) fall[r][c] = Math.max(0,fall[r][c]-dt*14);
      if (ph !== "idle") { wait -= dt; if (wait <= 0) { if (ph === "back") { swap(swapped[0],swapped[1]); ph = "idle"; } else if (ph === "clear") gravity(); else if (ph === "fall") resolve(); } } },
    drw(c){ M.rect(0,0,480,540,"#2a1633"); M.rect(16,18,230,16,"#ffffff1a",8); M.rect(16,18,230*Math.max(0,Math.min(1,time/MAXT)),16,time > 10 ? "#5be28a" : "#ff5d73",8); M.txt(Math.max(0,Math.ceil(time))+"s of call left",132,48,12,"#cdb"); if (chain > 1) M.txt("Chain ×"+chain+"!",400,34,18,"#ffd84a");
      const shape = (v,cx,cy,rad) => { c.beginPath();
        if (v === 0) c.arc(cx,cy,rad,0,7); else if (v === 1) c.rect(cx-rad*.9,cy-rad*.9,rad*1.8,rad*1.8);
        else if (v === 2) { c.moveTo(cx,cy-rad*1.08); c.lineTo(cx+rad*1.08,cy+rad*.85); c.lineTo(cx-rad*1.08,cy+rad*.85); c.closePath(); }
        else if (v === 3) { c.moveTo(cx,cy-rad*1.15); c.lineTo(cx+rad*1.1,cy); c.lineTo(cx,cy+rad*1.15); c.lineTo(cx-rad*1.1,cy); c.closePath(); }
        else if (v === 4) { for (let k = 0; k < 6; k++) { const a = k*Math.PI/3; k ? c.lineTo(cx+Math.cos(a)*rad*1.08,cy+Math.sin(a)*rad*1.08) : c.moveTo(cx+rad*1.08,cy); } c.closePath(); }
        else { for (let k = 0; k < 10; k++) { const a = -Math.PI/2+k*Math.PI/5, rr = k%2 ? rad*.55 : rad*1.2; k ? c.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr) : c.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr); } c.closePath(); } };
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) { const x = X0+q*CS, y = Y0+r*CS; M.rect(x+2,y+2,CS-4,CS-4,(r+q)%2 ? "#3a2349" : "#33203f",8); const v = g[r][q]; if (v >= 0) { const cy = y+CS/2-fall[r][q]*CS, cx = x+CS/2, t = sp[r][q];
          if (v === RB) { for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(cx,cy); c.arc(cx,cy,21,k*Math.PI/3,(k+1)*Math.PI/3); c.closePath(); c.fillStyle = CLR[k]; c.fill(); } c.lineWidth = 3; c.strokeStyle = "#fff"; c.beginPath(); c.arc(cx,cy,21,0,7); c.stroke(); M.txt("★",cx,cy,18,"#fff"); }
          else { shape(v,cx,cy,19); c.moveTo(cx+7,cy); c.arc(cx,cy,7,0,7,true); c.fillStyle = CLR[v]; c.fill("evenodd"); c.beginPath(); c.arc(cx-6,cy-8,4,0,7); c.fillStyle = "#ffffff77"; c.fill();
            if (t) { c.lineWidth = 3; c.strokeStyle = "#fff"; c.beginPath(); c.arc(cx,cy,22,0,7); c.stroke(); M.txt(t === 1 ? "↔" : t === 2 ? "↕" : "✸",cx,cy,22,"#fff"); } } }
        if (sel && sel.r === r && sel.c === q) { c.lineWidth = 3; c.strokeStyle = "#fff"; c.strokeRect(x+3,y+3,CS-6,CS-6); } }
      for (const p of pops) { c.globalAlpha = 1-p.t/.3; M.circ(p.x,p.y,16+p.t*60,p.col); c.globalAlpha = 1; }
      for (const p of plus) { c.globalAlpha = 1-p.t/.9; M.txt(p.s,p.x,p.y-p.t*26,16,"#9dffb8"); c.globalAlpha = 1; }
      M.txt("Swipe or tap · match = +1s · 4 = blaster · 5 = rainbow · L/T = bomb",240,524,11,"#c9a"); } };
};


/* ---------- Do Not Use If Glowing: Minesweeper ---------- */
MGI.mine = M => {
  M.size(480,540); const N = 9, MINES = 12, CS = 48, X0 = 24, Y0 = 80; let lives = 3, pulse = 0, cells = null, over = false, first = true, flags = 0, time = 0, flagMode = false, pressT = 0, pr = null, revealed = 0;
  const mkCells = () => Array.from({length:N*N},(_,i) => ({m:false,r:false,f:false,n:0}));
  const nb = i => { const r = i/N|0, c = i%N, o = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && r+dr >= 0 && r+dr < N && c+dc >= 0 && c+dc < N) o.push((r+dr)*N+c+dc); return o; };
  cells = mkCells();
  const seed = safe => { const ban = new Set([safe,...nb(safe)]); let k = 0; while (k < MINES) { const i = M.ri(0,N*N-1); if (!cells[i].m && !ban.has(i)) { cells[i].m = true; k++; } } cells.forEach((c,i) => c.n = nb(i).filter(j => cells[j].m).length); };
  const reveal = i => { const q = [i]; while (q.length) { const j = q.pop(), c = cells[j]; if (c.r || c.f) continue; c.r = true; revealed++; if (c.n === 0 && !c.m) q.push(...nb(j)); } };
  const finish = win => { over = true; if (win) { const sc = Math.max(300,Math.round(1000-5*time-60*(3-lives))); if (time < 60) M.flag("mine_fast"); setTimeout(() => M.end(sc, `Cleared in ${Math.floor(time)}s.`), 700); } else { cells.forEach(c => { if (c.m) c.r = true; }); setTimeout(() => M.end(Math.max(0,revealed*3), "Too much radiation."), 900); } };
  const act = (i,flag) => { if (over) return; const c = cells[i]; if (flag) { if (c.r) return; c.f = !c.f; flags += c.f ? 1 : -1; M.beep(300,.04); return; } if (c.f || c.r) return; if (first) { first = false; seed(i); } if (c.m) { c.r = true; lives--; M.beep(100,.35,"sawtooth"); if (lives <= 0) finish(false); return; } reveal(i); M.beep(480,.03); if (revealed === N*N-MINES) finish(true); };
  const FB = {x:340,y:22,w:116,h:40};
  return {
    dbg:()=>({cells,over,N}),
    ptr(t,x,y){ if (t === "d") { if (x >= FB.x && x <= FB.x+FB.w && y >= FB.y && y <= FB.y+FB.h) { flagMode = !flagMode; pr = null; return; } const c = Math.floor((x-X0)/CS), r = Math.floor((y-Y0)/CS); if (c >= 0 && c < N && r >= 0 && r < N) { pr = r*N+c; pressT = performance.now(); } }
      else if (t === "u" && pr !== null) { const long = performance.now()-pressT > 380; act(pr, flagMode !== long); pr = null; } },
    upd(dt){ if (!over && !first) { time += dt; pulse = (time%18) < .8 && time > 6 ? 1 : 0; } },
    drw(c){ M.rect(0,0,480,540,"#161d17"); M.txt("❤️".repeat(Math.max(0,lives))+"  💥 "+(MINES-flags)+"  ⏱ "+Math.floor(time)+"s",24,42,18,"#fff","left"); M.rect(FB.x,FB.y,FB.w,FB.h,flagMode ? "#b8423f" : "#2f3b45",10); M.txt(flagMode ? "🚩 Flag mode" : "⛏ Dig mode",FB.x+FB.w/2,FB.y+FB.h/2,15,"#fff");
      const NC2 = ["","#6fb7ff","#5be28a","#ff7a8a","#a98bff","#ffb347","#4fd6d6","#fff","#aaa"];
      cells.forEach((k,i) => { const x = X0+(i%N)*CS, y = Y0+(i/N|0)*CS; M.rect(x+1,y+1,CS-2,CS-2,k.r ? (k.m ? "#7a1f2b" : "#243326") : "#3d4f40",6);
        if (k.r) { if (k.m) { M.circ(x+CS/2,y+CS/2,14,"#b6ff6a"); M.circ(x+CS/2,y+CS/2,8,"#eaffc0"); } else if (k.n) M.txt(String(k.n),x+CS/2,y+CS/2+1,24,NC2[k.n]); } else if (k.f) M.txt("🚩",x+CS/2,y+CS/2,24); else if (pulse && k.m) { c.globalAlpha = .55; M.circ(x+CS/2,y+CS/2,12,"#b6ff6a"); c.globalAlpha = 1; } });
      M.txt("3 lives · a glowing spot costs one · every 18s they flicker for a moment",240,524,12,"#9ab"); } };
};

/* ---------- Pong With Timrek: your paddle puts SPIN on the ball (move as you hit), and you have 3 HEY, LOOK! calls that freeze Timrek's paddle ---------- */
MGI.pong = M => {
  M.size(560,400); const W = 560, H = 400, PH = 80; const P = {y:H/2}, T = {y:H/2}; let frz = 0, calls = 3, lastPy = H/2, pv = 0, tY = H/2, ball = {x:W/2,y:H/2,vx:0,vy:0}, me = 0, him = 0, rally = 0, serve = 1, wait = .9, over = false;
  const launch = dir => { rally = 0; const a = M.rnd(-.45,.45), sp = 320; ball = {x:W/2,y:H/2,vx:Math.cos(a)*sp*dir,vy:Math.sin(a)*sp}; };
  const point = who => { M.beep(who ? 600 : 140,.2); if (who) me++; else him++; if (me >= 7 || him >= 7) { over = true; setTimeout(() => { if (me >= 7) { if (him === 0) M.flag("pong_shutout"); M.end(350+50*(7-him), `${me}–${him}. Timrek is out of the host chair.`); } else M.end(0,`Timrek wins ${him}–${me}.`); },700); return; } wait = .9; ball = {x:W/2,y:H/2,vx:0,vy:0}; serve = who ? -1 : 1; };
  const useCall = () => { if (calls > 0 && frz <= 0 && wait <= 0 && !over) { calls--; frz = 1.4; M.beep(900,.15,"triangle"); } };
  return {
    dbg:()=>({ball,P,T,me,him,calls,frz}),
    ptr(t,x,y){ if (t === "d" && x < 120 && y > H-60) { useCall(); return; } P.y = Math.max(PH/2,Math.min(H-PH/2,y)); },
    key(d,k){ if (d && k === "Space") useCall(); },
    upd(dt){ if (over) return; if (M.keys.ArrowUp || M.keys.KeyW) P.y -= 420*dt; if (M.keys.ArrowDown || M.keys.KeyS) P.y += 420*dt; P.y = Math.max(PH/2,Math.min(H-PH/2,P.y));
      if (wait > 0) { wait -= dt; if (wait <= 0) launch(serve); return; }
      pv = (P.y-lastPy)/Math.max(dt,.001); lastPy = P.y; if (frz > 0) frz -= dt;
      const sp = Math.hypot(ball.vx,ball.vy), aiSp = 175+Math.min(60,rally*5); tY += ((ball.vx > 0 && ball.x > W*.38 ? ball.y+Math.sin(M.t*2.3)*34 : H/2)-tY)*Math.min(1,dt*3); const d = tY-T.y; if (frz <= 0) T.y += Math.max(-aiSp*dt,Math.min(aiSp*dt,d)); T.y = Math.max(PH/2,Math.min(H-PH/2,T.y));
      ball.x += ball.vx*dt; ball.y += ball.vy*dt; if (ball.y < 8) { ball.y = 8; ball.vy = Math.abs(ball.vy); } if (ball.y > H-8) { ball.y = H-8; ball.vy = -Math.abs(ball.vy); }
      if (ball.vx < 0 && ball.x < 40 && ball.x > 22 && Math.abs(ball.y-P.y) < PH/2+8) { const k = (ball.y-P.y)/(PH/2), s = Math.min(640,sp+14); rally++; ball.vx = Math.cos(k*.9)*s; ball.vy = Math.sin(k*.9)*s+Math.max(-380,Math.min(380,pv*.55)); ball.x = 40; M.beep(360,.04); }
      if (ball.vx > 0 && ball.x > W-40 && ball.x < W-22 && Math.abs(ball.y-T.y) < PH/2+8) { const k = (ball.y-T.y)/(PH/2), s = Math.min(640,sp+14); rally++; ball.vx = -Math.cos(k*.9)*s; ball.vy = Math.sin(k*.9)*s; ball.x = W-40; M.beep(300,.04); }
      if (ball.x < -10) point(0); else if (ball.x > W+10) point(1); },
    drw(c){ M.rect(0,0,W,H,"#14182b"); for (let i = 0; i < 10; i++) M.rect(W/2-2,10+i*40,4,20,"#ffffff22"); M.txt(String(me),W/2-60,40,40,"#fff"); M.txt(String(him),W/2+60,40,40,"#fff");
      M.rect(22,P.y-PH/2,12,PH,"#6fc3ff",5); M.face(CI("Jason"),60,P.y,16,"#6fc3ff"); M.rect(W-34,T.y-PH/2,12,PH,"#ff7a8a",5); M.txt("🎩",W-60,T.y,26); M.txt("🥯",ball.x,ball.y,20); M.rect(0,H-56,110,56,calls > 0 ? "#2a4f8f66" : "#ffffff10",0); M.txt("📞 Hey, look! ×"+calls,56,H-28,12,"#cfe"); if (frz > 0) M.txt("❄ frozen",W-60,T.y-PH/2-12,12,"#9ef"); M.txt("You",60,H-72,13,"#9ab"); M.txt("Timrek",W-60,H-14,13,"#9ab"); if (wait > 0) M.txt("First to 7 · move while you hit for spin · Space or the corner = freeze Timrek",W/2,H/2+60,13,"#fff"); } };
};

/* ---------- Octopus Invaders: you have LIMITED AMMO that recharges slowly. Cracked octopi sometimes drop a 🍩 refill ---------- */
MGI.inv = M => {
  M.size(480,540); const PY = 490; let ammo = 12, drops = [], px = 240, shots = [], bombs = [], oct = [], dirx = 1, wave = 0, lives = 3, cd = 0, inv = 0, lost = false, gap = 0, ship = CI("Jason"), tm = 0, waveMsg = 0, over = false;
  const WAVES = 3; const spawn = () => { oct = []; const rows = 3+wave, cols = 7; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) oct.push({x:60+c*54,y:90+r*42,ci:(r*cols+c*5)%NC,hp:1}); dirx = 1; waveMsg = 1.4; };
  spawn();
  const fire = () => { if (cd <= 0 && !over && ammo >= 1) { ammo -= 1; shots.push({x:px,y:PY-24}); cd = .3; M.beep(900,.03); } else if (ammo < 1 && cd <= 0) { cd = .3; M.beep(150,.05); } };
  return {
    dbg:()=>({px,oct,bombs,lives,wave,drops,ammo}),
    ptr(t,x){ px = Math.max(24,Math.min(456,x)); if (t === "d") fire(); }, key(d,k){ if (d && k === "Space") fire(); },
    upd(dt){ if (over) return; tm += dt; cd -= dt; inv -= dt; ammo = Math.min(12,ammo+dt*1.7); if (waveMsg > 0) waveMsg -= dt; if (M.keys.ArrowLeft) px -= 330*dt; if (M.keys.ArrowRight) px += 330*dt; px = Math.max(24,Math.min(456,px)); if (M.keys.Space || M.down) fire();
      const sp = 52+wave*20+(1-oct.length/(7*(3+wave)))*120; let edge = false; for (const o of oct) { o.x += dirx*sp*dt; if (o.x > 456 || o.x < 24) edge = true; } if (edge) { dirx = -dirx; for (const o of oct) { o.y += 16; o.x += dirx*4; } }
      for (const s of shots) s.y -= 520*dt; shots = shots.filter(s => s.y > 40);
      for (const s of shots) for (const o of oct) if (!o.dead && Math.abs(s.x-o.x) < 20 && Math.abs(s.y-o.y) < 18) { o.dead = true; s.y = -99; M.add(20); M.beep(260,.05,"sawtooth"); if (Math.random() < .3) drops.push({x:o.x,y:o.y}); }
      oct = oct.filter(o => !o.dead); for (const d of drops) { d.y += 170*dt; if (Math.abs(d.x-px) < 26 && d.y > PY-26 && d.y < PY+20) { d.dead = 1; ammo = Math.min(12,ammo+5); M.add(10); M.beep(880,.06,"triangle"); } if (d.y > 560) d.dead = 1; } drops = drops.filter(d => !d.dead);
      gap -= dt; if (gap <= 0 && oct.length) { gap = Math.max(.35,1.1-wave*.25-(1-oct.length/(7*(3+wave)))*.5); const o = M.pick(oct); bombs.push({x:o.x,y:o.y+14}); }
      for (const b of bombs) { b.y += (200+wave*30)*dt; if (inv <= 0 && Math.abs(b.x-px) < 18 && b.y > PY-18 && b.y < PY+14) { b.y = 999; lives--; lost = true; inv = 1.4; M.beep(100,.4,"sawtooth"); if (lives <= 0) { over = true; setTimeout(() => M.end(M.score,"The octopi got through."),600); return; } } } bombs = bombs.filter(b => b.y < 560);
      if (oct.some(o => o.y > PY-30)) { over = true; setTimeout(() => M.end(M.score,"The octopi reached the ship."),600); return; }
      if (!oct.length) { M.add(100); wave++; if (wave >= WAVES) { over = true; if (!lost) M.flag("inv_clean"); const b = lives*100; M.add(b); setTimeout(() => M.end(M.score,`All waves cleared! +${b} for spare lives.`),500); return; } shots = []; bombs = []; spawn(); } },
    drw(c){ M.rect(0,0,480,540,"#0b1030"); for (let i = 0; i < 30; i++) M.rect((i*73)%480,(i*131+tm*10)%540,2,2,"#ffffff66"); M.txt(`Wave ${Math.min(wave+1,WAVES)}/${WAVES}`,10,22,16,"#fff","left"); M.txt("❤️".repeat(Math.max(0,lives)),470,22,16,"#fff","right");
      for (const o of oct) { M.txt("🐙",o.x,o.y,30); } for (const s of shots) M.txt("❤️",s.x,s.y,16); for (const d of drops) M.txt("🍩",d.x,d.y,22); M.rect(10,36,120,8,"#ffffff1a",4); M.rect(10,36,120*ammo/12,8,ammo >= 1 ? "#5be28a" : "#ff5d73",4); M.txt("ammo",136,40,11,"#9ab","left"); for (const b of bombs) M.circ(b.x,b.y,5,"#9a6bff");
      if (inv <= 0 || Math.floor(inv*8)%2) M.face(ship,px,PY,18,"#6fc3ff"); if (waveMsg > 0) M.txt("Wave "+(wave+1),240,300,34,"#fff"); M.txt("Drag or ← → · hold or Space to shoot · catch 🍩 to refill",240,528,12,"#9ab"); } };
};

/* ---------- Best Day Rhythm ---------- */
MGI.rhy = M => {
  M.size(480,540); const LX = 40, LW = 100, HY = 450, FALL = 1.5, T0 = 3, KEYS = ["KeyD","KeyF","KeyJ","KeyK"], LC = ["#ff5d73","#ffb347","#5be28a","#5bb6ff"], notes = CHART_RHY.map((n,i) => ({t:n.t,l:n.l,ci:(i*3+n.l)%NC,hit:0})); let cal = 0, life = 100, combo = 0, bestC = 0, perf = 0, good = 0, miss = 0, fx = [], done = false, last = "", lastT = 0, t0 = 0, press = [0,0,0,0], ended = false;
  const now = () => T0+(M.t-t0)+cal;
  const hit = l => { press[l] = .12; const t = now(); let best = null; for (const n of notes) { if (n.hit) continue; const d = Math.abs(n.t-t); if (n.l === l && d < .18 && (!best || d < Math.abs(best.t-t))) best = n; if (n.t > t+.25) break; }
    if (!best) { combo = 0; life = Math.max(0,life-3); return; } const d = Math.abs(best.t-t); if (d <= .085) { best.hit = 2; perf++; M.add(100); last = "PERFECT"; } else { best.hit = 1; good++; M.add(60); last = "GOOD"; } lastT = .5; combo++; bestC = Math.max(bestC,combo); if (combo >= 100) M.flag("rhy_combo"); life = Math.min(100,life+1.5); fx.push({x:LX+l*LW+LW/2,t:0,c:LC[l]}); M.beep(500+l*110,.05,"triangle",.2); };
  return {
    dbg:()=>({notes,now:now()}),
    ptr(t,x,y){ if (t !== "d") return; const l = Math.floor((x-LX)/LW); if (l >= 0 && l < 4) hit(l); }, key(d,k){ const l = KEYS.indexOf(k); if (d && l >= 0) hit(l); },
    upd(dt){ if (ended) return; const pos = Aud.pos(); if (pos > T0+.8 && M.t-t0 > .8) { const want = pos-(T0+(M.t-t0)); cal += Math.max(-.03,Math.min(.03,(want-cal)*.08)); cal = Math.max(-1.2,Math.min(1.2,cal)); }
      const t = now(); for (let i = 0; i < 4; i++) if (press[i] > 0) press[i] -= dt; fx.forEach(f => f.t += dt); fx = fx.filter(f => f.t < .35); if (lastT > 0) lastT -= dt;
      for (const n of notes) { if (!n.hit && t-n.t > .18) { n.hit = -1; miss++; combo = 0; life = Math.max(0,life-7); last = "MISS"; lastT = .5; } if (n.t > t+FALL) break; }
      if (life <= 0 || t > notes[notes.length-1].t+1.5) { ended = true; setTimeout(() => M.end(M.score, `${perf} perfect · ${good} good · ${miss} missed · best combo ${bestC}`), 400); } },
    drw(c){ const t = now(); M.rect(0,0,480,540,"#14102b"); for (let l = 0; l < 4; l++) { M.rect(LX+l*LW+2,60,LW-4,HY+40,press[l] > 0 ? "#ffffff22" : "#ffffff0d",8); M.rect(LX+l*LW+8,HY-3,LW-16,6,LC[l],3); M.txt(KEYS[l][3],LX+l*LW+LW/2,HY+40,18,"#ffffffaa"); }
      for (const n of notes) { const y = HY-(n.t-t)/FALL*(HY-80); if (n.hit > 0 || y < 40) { if (n.t > t+FALL) break; continue; } if (y > 540) continue; c.globalAlpha = n.hit < 0 ? .3 : 1; M.rect(LX+n.l*LW+10,y-16,LW-20,32,LC[n.l],10); M.face(n.ci,LX+n.l*LW+LW/2,y,12); c.globalAlpha = 1; if (n.t > t+FALL) break; }
      for (const f of fx) { c.globalAlpha = 1-f.t/.35; M.circ(f.x,HY,20+f.t*100,f.c); c.globalAlpha = 1; }
      M.rect(10,20,12,160,"#ffffff22",4); M.rect(10,20+160*(1-life/100),12,160*life/100,life > 30 ? "#5be28a" : "#ff5d73",4); if (combo > 4) M.txt(combo+" combo",250,40,22,"#ffd84a"); if (lastT > 0) M.txt(last,250,78,20,last === "PERFECT" ? "#ffd84a" : last === "GOOD" ? "#9ff" : "#ff7a8a"); M.txt("D F J K  or tap the lanes",240,528,12,"#9ab"); } };
};
