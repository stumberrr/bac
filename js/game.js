/* ==========================================================================
   game.js  |  THE GAME ENGINE
   Saves, formulas, upgrades, achievements, clicking, random events, golden
   and winter bagels, Val's RNGdle, Legacy (prestige), backups, and the main
   tick() that runs once per second.
   Edit numbers in config.js. Only touch this file to change HOW things work.
   ========================================================================== */
const $ = id => document.getElementById(id);

/* ---------- Small helpers ---------- */
const SUFFIX = ["","K","M","B","T","Qa","Qi","Sx","Sp","Oc","No","Dc"];
function nf(n){                                   // 1234567 -> "1.23M"
  if (n < 1e3) return n < 10 ? (Math.round(n*10)/10)+"" : Math.floor(n)+"";
  let i = 0; while (n >= 1e3 && i < SUFFIX.length-1) { n /= 1e3; i++; }
  return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + SUFFIX[i];
}
const pad2 = n => String(Math.floor(n)).padStart(2,"0");
const dur = s => `${Math.floor(s/DAY)}d ${Math.floor(s%DAY/3600)}h ${Math.floor(s%3600/60)}m ${Math.floor(s%60)}s`;
const clock = s => { s = Math.floor(s); return `${Math.floor(s/3600)}:${pad2(s%3600/60)}:${pad2(s%60)}`; };
const hash = str => { let h = 2166136261; for (let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h,16777619); } return (h>>>0).toString(36); };
const todayKey = () => new Date().toLocaleDateString("en-CA");   // e.g. "2026-12-07" in the player's time zone

/* ---------- 1. SAVE DATA ----------
   S is the whole save. Add a new field in newSave() and it saves automatically. */
function newSave(){ return {
  ver:DATA_VERSION, t0:Date.now(), play:0, runPlay:0, runStart:Date.now(),
  secs:0, best:0,                          // call seconds this call / best ever
  commit:0, tot:0, allTot:0,               // commitment: in bank / earned this call / earned ever
  own:CALLERS.map(()=>0), up:[], ach:[],   // callers owned, upgrade ids, achievement ids
  st:0, rs:-1, done:[], trl:0,             // story progress, finished videos, trailer seen
  leg:0, tree:{}, resets:0,                // Legacy points earned, tree nodes, new calls started
  clicks:0, gold:0, bossW:0, nbd:0,        // clicks, golden bagels, boss wins, next boss (day)
  evW:0, evDone:{}, evPend:[],             // story events won / done / waiting to appear
  winters:0, wlong:0, frost:0, frostT:0,   // winter: times, longest freeze, frozen now?, seconds frozen
  blessed:0,                               // secretly blessed counterfeit bagels clicked
  bots:0, ends:0, rv:0,                    // autoclick strikes, calls ended, revive used this call
  rng:{lastDay:"",streak:0,rolls:0,best:-1,hist:[],badges:{}},   // Val's RNGdle
  theme:"", vol:8, mute:0, cvol:60 }; }
function loadSave(){
  try { const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (raw && raw.ver === DATA_VERSION) { const s = Object.assign(newSave(), raw); if (s.own.length === CALLERS.length) return s; }
  } catch(e){}
  return newSave();
}
let S = loadSave();
let blockSave = false;                                  // true while wiping/importing so the old state isn't re-saved
const save = () => { if (blockSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch(e){} };

/* ---------- 2. RUNTIME STATE (not saved) ---------- */
let stab = 100, ended = false, ev = null, boss = null, catchC = null, pickOpen = false;
let bossCd = 0, nextEv = 45, nextGold = 100, nextWinter = 600 + Math.random()*1200, nextSfx = 70, frostAcc = 0;
let lastAct = Date.now(), lastTick = Date.now(), lastSave = 0, CT = [], botN = 0, cutOn = false;
const buffs = {fr:0, cl:0, sp:0};                       // end-times of frenzy / click frenzy / spoon

/* ---------- 3. BONUSES & FORMULAS ---------- */
let FX = {}, TIER = [], CLICKUPS = 0, TIMEUPS = 0;
function recompute(){                                   // call after buying anything that changes bonuses
  FX = {}; BRANCHES.forEach((B,b)=>B.nodes.forEach((n,t)=>{ if (S.tree[b+"."+t]) FX[n[1]] = (FX[n[1]]||0) + n[2]; }));
  TIER = CALLERS.map((c,i)=>S.up.filter(x=>x.startsWith("b"+i+"_")).length);
  CLICKUPS = S.up.filter(x=>x[0]==="c").length; TIMEUPS = S.up.filter(x=>x[0]==="t").length;
}
const fx = k => FX[k] || 0;                             // total Legacy-tree bonus for an effect key
const speed = () => CALL_SPEED * (1 + .2*TIMEUPS) * (1 + fx("spd"));
const glob = () => (1 + S.ach.length*(.01+fx("achb"))) * (1 + .02*S.bossW) * (1 + .01*S.evW) * (1 + S.leg*(.01+fx("legb")))
  * (1 + fx("cps")) * (1 + fx("gl")) * (Date.now()<buffs.fr ? 7+fx("frz") : 1) * (Date.now()<buffs.sp ? 3 : 1);
const cps = () => S.own.reduce((a,n,i)=>a + n*CPS[i]*2**TIER[i], 0) * glob();
const clickV = () => (1 + cps()*CLICK_SHARE) * 2**CLICKUPS * (1 + fx("click")) * (Date.now()<buffs.cl ? 777 : 1);
const cost = i => Math.ceil(COSTS[i] * COST_GROWTH**S.own[i] * Math.max(.35, 1 + fx("cost")));
const ownTotal = () => S.own.reduce((a,b)=>a+b,0);
const frozen = () => S.frost === 1;
const addStab = x => { if (!frozen()) stab = Math.min(100, stab + x); };   // frozen = stability can't change
const act = () => { lastAct = Date.now(); };                              // call whenever the player really does something
const pay = g => { S.commit += g; S.tot += g; S.allTot += g; };           // give commitment
const calm = () => !boss && !catchC && !ev && !pickOpen && stab >= 30 && !ended && !Aud.busy();   // safe moment for a random event
const legSpent = () => { let s=0; BRANCHES.forEach((B,b)=>B.nodes.forEach((n,t)=>{ if (S.tree[b+"."+t]) s += TREE_COST[t]; })); return s; };
const legFree = () => S.leg - legSpent();
const legGain = () => Math.max(0, Math.floor(Math.cbrt(S.allTot / PRESTIGE_DIVISOR)) - S.leg);   // lifetime-based: waiting longer pays more, restarting early does not
const treeOK = (b,t) => (t===0 || S.tree[b+"."+(t-1)]) && (t<3 || S.tree[((b+1)%BRANCHES.length)+"."+(t-2)]);
const realMs = () => Date.now() - REAL_START;
const realDays = () => realMs() / 864e5;

/* ---------- 4. UPGRADES (built from config.js) ---------- */
const UP = [];
CALLERS.forEach((c,i)=>UPGRADE_NEED.forEach((n,t)=>{
  const u = c.up ? c.up[t] : [`${c.name} ${AUTO_UP_NAMES[t]} Pass`, "Placeholder flavor text. Edit it in config.js."];
  UP.push({id:"b"+i+"_"+t,k:"b",i,need:n,cost:COSTS[i]*UPGRADE_COST_MULT[t],name:u[0],ic:c.tag,d:`Doubles everything ${c.name} produce.`,f:`${u[1]} (unlocks at ${n} ${c.name} owned)`});
}));
CLICK_UPGRADES.forEach((u,t)=>UP.push({id:"c"+t,k:"c",need:u[1],cost:100*10**t,name:u[0],ic:"🎧",d:"Hey, look! earns twice as much commitment.",f:`Unlocks after ${nf(u[1])} Hey, looks.`}));
TIME_UPGRADES.forEach((u,t)=>UP.push({id:"t"+t,k:"t",need:u[1],cost:1e4*30**t,name:u[0],ic:"⏳",d:"Call time passes 20% faster, so reels and milestones arrive sooner.",f:`Unlocks after a ${u[1]}-day call.`}));
const UPM = Object.fromEntries(UP.map(u=>[u.id,u]));         // look an upgrade up by id
const upUnlocked = u => u.k==="b" ? S.own[u.i]>=u.need : u.k==="c" ? S.clicks>=u.need : S.best>=u.need*DAY;

/* ---------- 5. ACHIEVEMENTS ----------
   A(category, id, name, description, test). Add a line to add an achievement.
   The LAST one ("100%") needs every other achievement, so it means the game is maxed. */
const ACH = [];
const A = (cat,id,name,d,f) => ACH.push({cat,id,name,d,f});
CALLERS.forEach((c,i)=>[1,25,50,100].forEach(n=>A("Callers","b"+i+"_"+n,c.name+" ×"+n,`Own ${n} ${c.name}${n>1?" at once":""}.`,()=>S.own[i]>=n)));
[1e3,1e5,1e7,1e9,1e11,1e13,1e15,1e18,1e21,1e24,1e27,1e30,1e33].forEach(n=>A("Commitment","t"+n,"Earned "+nf(n),`Earn ${nf(n)} commitment in total, across all calls.`,()=>S.allTot>=n));
[100,1e3,1e4,1e5].forEach(n=>A("Clicking","k"+n,nf(n)+" Hey, looks",`Click Hey, look! ${nf(n)} times by hand.`,()=>S.clicks>=n));
[1,7,30,100,200,246,365,730,1000,1485].forEach(n=>A("Call length","d"+n,n+"-day call",`Keep one in-game call going for ${n} day${n>1?"s":""} without it ending.`,()=>S.best>=n*DAY));
[25,50,75,100].forEach(p=>A("Upgrades","up"+p,p+"% of upgrades",`Own ${p}% of all ${UP.length} upgrades.`,()=>S.up.length>=Math.ceil(UP.length*p/100)));
[10,36,72].forEach(n=>A("Legacy","tn"+n,n+" tree nodes",`Own ${n} nodes in the Legacy tree${n===72?" (all of them)":""}.`,()=>Object.keys(S.tree).length>=n));
[1,5,25].forEach(n=>A("Legacy","p"+n,"New call ×"+n,`Start a new call at midnight ${n} time${n>1?"s":""} using Legacy.`,()=>S.resets>=n));
[10,25,50,SEG.length].forEach(n=>A("Story","v"+n,n+" reels",`Unlock ${n} video reels by lasting longer on the call.`,()=>S.st-1>=n));
[1,2,3].forEach(n=>A("Story","done"+n,"Finished BAC "+n,`Unlock every reel of BAC ${n}.`,()=>S.done.includes(n)));
[1,4,STORY_EVENTS.length].forEach(n=>A("Story","ev"+n,n+" story events",`Win ${n} mini story event${n>1?"s":""}${n===STORY_EVENTS.length?" (all of them)":""}.`,()=>Object.keys(S.evDone).length>=n));
[1,3,7,15].forEach(n=>A("Bosses","w"+n,"Timrek defeated ×"+n,`Beat Timrek the Terrible in ${n} boss fight${n>1?"s":""} by mashing Hey, look!`,()=>S.bossW>=n));
[1,7,27,77,277].forEach(n=>A("Bagels","g"+n,n+" golden bagels",`Click ${n} golden bagel${n>1?"s":""}.`,()=>S.gold>=n));
A("Bagels","bl1","Blessed Counterfeit","Click a counterfeit bagel that turns out to be secretly blessed.",()=>S.blessed>=1);
A("Bagels","w1","Winter Is Coming","Get frozen by a winter bagel.",()=>S.winters>=1);
A("Bagels","w5","Winter Regular","Be frozen by winter 5 times.",()=>S.winters>=5);
A("Bagels","wl20","Long Winter","Stay frozen for 20 minutes in a row.",()=>S.wlong>=1200);
A("Bagels","wl60","Endless Winter","Stay frozen for a full hour in a row.",()=>S.wlong>=3600);
[1,10,30,100].forEach(n=>A("Val’s RNGdle","rr"+n,n+" RNGdle rolls",`Make ${n} RNGdle roll${n>1?"s":""}.`,()=>S.rng.rolls>=n));
[1,5,10,RNG_BADGES.length].forEach(n=>A("Val’s RNGdle","rb"+n,n+" badges",`Earn ${n} different RNGdle badge${n>1?"s":""}${n===RNG_BADGES.length?" (all of them)":""}.`,()=>Object.keys(S.rng.badges).length>=n));
A("Val’s RNGdle","rl","Legendary Roll","Roll a Legendary number.",()=>S.rng.best>=4);
A("Val’s RNGdle","rs7","Week-Long Streak","Roll RNGdle 7 days in a row.",()=>S.rng.streak>=7);
REAL_MILESTONES.forEach(([d,l])=>A("Real call","real"+d,"Real call: "+l,`Our real Discord call reaches ${l}.`,()=>realDays()>=d));
A("Real call","meta","Back And Committed","Earn EVERY other achievement. The game is maxed out.",()=>ACH.every(a=>a.id==="meta"||S.ach.includes(a.id)));
function checkAch(){ let first=null; ACH.forEach(a=>{ if(!S.ach.includes(a.id)&&a.f()){ S.ach.push(a.id); first=first||a; } }); if(first) toast("🏆 "+first.name+": "+first.d); }

/* ---------- 6. AUTOCLICKER DETECTION ----------
   Real people click unevenly. We only punish clicks that are robotically regular
   (or fake clicks sent by a script), never just fast clicking.                    */
function botCheck(e){      // returns 0 = fine, 1 = autoclicker, 2 = ignore this click
  const t = performance.now();
  if (!e.isTrusted) return 1;                                              // a script pressed the button
  if (e.detail===0 && CT.length && t-CT[CT.length-1][0] < 150) return 2;   // holding Enter/Space: ignore
  if (CT.length && t-CT[CT.length-1][0] > 1500) CT = [];                   // a pause resets the window
  CT.push([t,e.clientX,e.clientY]); if (CT.length > 22) CT.shift();
  if (CT.length < 16) return 0;                                            // need 16 clicks before judging
  const iv = []; for (let i=1;i<CT.length;i++) iv.push(CT[i][0]-CT[i-1][0]);
  const m = iv.reduce((a,b)=>a+b)/iv.length;
  const cv = Math.sqrt(iv.reduce((a,b)=>a+(b-m)**2,0)/iv.length)/m;        // how uneven the timing is (humans: 0.15+)
  const samePos = CT.every(c=>c[1]===CT[0][1] && c[2]===CT[0][2]);
  return m < 600 && (cv < .045 || (samePos && cv < .12)) ? 1 : 0;
}
function heyClick(e){
  const b = botCheck(e); if (b === 2) return;
  const g = clickV();
  if (b) {                                              // caught: REMOVE commitment instead
    S.bots++; const loss = Math.min(S.commit, g*3 + S.commit*.003); S.commit -= loss; fl(e,"-"+nf(loss),"var(--bad)");
    if (botN++ % 6 === 0) { const l = BOT_LINES[Math.random()*BOT_LINES.length|0]; say(l,"🤖"); toast(l); }
    botShow(); ui(); return;
  }
  act();
  if (boss) { boss.hp--; showBoss(); if (boss.hp <= 0) winBoss(); }
  pay(g); S.clicks++; addStab(CLICK_HEAL + fx("heal")); fl(e,"+"+nf(g)); ui();
}

/* ---------- 7. BUYING ---------- */
function buyCaller(i){ const c = cost(i); if (S.commit < c) return; S.commit -= c; S.own[i]++; act(); recompute(); say(CALLERS[i].desc, CALLERS[i].tag.length>1?CALLERS[i].tag:"🎙️"); tiles(); ui(); }
function buyUpgrade(id){ const u = UPM[id]; if (!u || S.up.includes(id) || S.commit < u.cost) return; S.commit -= u.cost; S.up.push(id); act(); recompute(); ui(); }
function buyNode(id){ const [b,t] = id.split(".").map(Number); if (S.tree[id] || !treeOK(b,t) || legFree() < TREE_COST[t]) return false; S.tree[id] = 1; act(); recompute(); save(); checkAch(); return true; }

/* ---------- 8. RANDOM EVENTS ---------- */
function spawnEv(){ const e = EVENTS[Math.random()*EVENTS.length|0]; ev = {id:e.id,e,t:10}; nextEv = 40 + Math.random()*50; showEv(); }
function resolveEv(ok){
  const e = ev.e; ev = null; $("ev").hidden = true; Fx.hide(); if (ok) act();
  if (e.id==="crash") { if (ok) say("Val: I’m back. My PC crashed.","🎮"); else { addStab(-30); say("Val’s PC stayed crashed.","💥"); } }
  if (e.id==="tim")   { if (ok) say("Timrek: Oh, that is just so funny.","🎩"); else { addStab(-20); S.commit *= .9; say("Timrek: I’ll be taking the position of BAC’s new host.","🎩"); } }
  if (e.id==="spoon" && ok) { buffs.sp = Date.now()+15000; say("Warning: do not use if glowing. Income x3!","🥄"); }
  if (e.id==="octo" && ok)  { const g = cps()*90+60; pay(g); say("Octopi grow all three hearts. +"+nf(g)+" commitment.","🐙"); }
  if (e.id==="inc" && ok)   { const g = cps()*120+100; pay(g); Fx.sfx(2,56,62); say("Never too incredible. +"+nf(g)+" commitment.","📣"); }
  if (e.id==="rng" && ok)   { rngRoll("event"); }
  ui();
}

/* ---------- 9. GOLDEN, COUNTERFEIT AND WINTER BAGELS ---------- */
function spawnGold(kind, blessed){      // kind: "gold" | "wrath" | "ice". blessed: a wrath bagel that is secretly the good kind
  if (kind === "wrath" && blessed === undefined) blessed = Math.random() < BLESSED_CHANCE;
  const g = document.createElement("button"), file = {gold:"golden",wrath:"wrath",ice:"winter"}[kind];
  g.className = "gold " + kind; g.setAttribute("aria-label", kind==="ice"?"Winter bagel":"Golden bagel");
  g.innerHTML = (kind==="ice"?"❄️":"🥯") + `<img src="img/${file}-bagel.png" alt="" onload="this.parentNode.classList.add('hi')" onerror="imgFb(this)">`;
  g.style.cssText = `left:${10+Math.random()*75}%;top:${20+Math.random()*55}%`;
  g.onclick = () => { g.remove(); act(); bagelEffect(kind, blessed); ui(); };
  document.body.appendChild(g); setTimeout(()=>g.remove(), (GOLD_SECONDS + fx("gbd"))*1000);
}
function bagelEffect(kind, blessed){
  const n = Date.now(), r = Math.random();
  if (kind === "ice") { S.frost = 1; S.frostT = 0; S.winters++; frostAcc = 0; toast("❄️ Winter is coming…"); return; }
  S.gold++;
  if (kind === "wrath" && blessed) {                       // looks exactly like a counterfeit bagel, but it is the best one in the game
    S.blessed++; addStab(100); buffs.fr = n+9e4; buffs.cl = n+3e4; S.secs += DAY; S.best = Math.max(S.best, S.secs);
    const x = (Math.min(cps()*3600, S.commit*.5)+1e3)*(1+fx("lucky")); pay(x);
    toast(`🌟 It was BLESSED! Full connection, +1 call day, Income x${7+fx("frz")} for 90s, Hey, look! x777 for 30s, +${nf(x)} commitment`);
  }
  else if (kind === "wrath") { addStab(-20); S.commit *= .95; toast("Timrek’s counterfeit bagel! -20 stability."); }
  else if (r < .3) { buffs.fr = n+3e4; toast(`Frenzy! Income x${7+fx("frz")} for 30s`); }
  else if (r < .5) { const x = (Math.min(cps()*900, S.commit*.15)+13)*(1+fx("lucky")); pay(x); toast("Lucky! +"+nf(x)+" commitment"); }
  else if (r < .7) { buffs.cl = n+1e4; toast("Click frenzy! Hey, look! x777 for 10s"); }
  else if (r < .85) { addStab(100); toast("Perfect connection!"); }
  else { S.secs += DAY*.25; S.best = Math.max(S.best, S.secs); toast("Time surge! +6 call hours"); }
}
function thaw(){ S.frost = 0; S.wlong = Math.max(S.wlong, S.frostT); toast("🌤️ The ice begins to crack…"); }   // hidden dice roll decides WHEN this happens

/* ---------- 10. VAL'S RNGdle ---------- */
function rngRoll(src){                                  // src: "daily" or "event"
  const u = Math.pow(Math.random(), 1/(1+fx("luck")*3));          // Legacy luck nudges rolls upward
  const n = Math.floor(u*1e10), d = String(n).padStart(10,"0"), pct = n/1e8;
  const rar = RARITY_CUTOFFS.filter(c=>pct>=c).length;
  const badges = RNG_BADGES.filter(b=>b.test(d,n)).map(b=>b.id);
  const g = (cps()*60*(rar+1)**2 + 100) * (1 + badges.length*.25) * (1 + fx("rwd"));
  const R = S.rng; R.rolls++; R.best = Math.max(R.best, rar); badges.forEach(b=>R.badges[b] = (R.badges[b]||0)+1);
  R.hist.unshift({n,rar,pct,b:badges,src,t:Date.now()}); R.hist.length = Math.min(R.hist.length, 20);
  if (src === "daily") { const y = new Date(Date.now()-864e5).toLocaleDateString("en-CA"); R.streak = R.lastDay === y ? R.streak+1 : 1; R.lastDay = todayKey(); }
  pay(g); act(); say(`RNGdle: ${n.toLocaleString()}. ${RARITIES[rar]}! ${badges.length} badge${badges.length===1?"":"s"}. +${nf(g)} commitment.`,"🎲");
  save(); checkAch(); renderRng(); ui();
}

/* ---------- 11. CALL ENDING, NEW CALL (LEGACY), BACKUPS ---------- */
function endCall(){
  ended = true; S.ends++; const s = S.secs;
  modal("📵","The call ended",`It lasted ${dur(s)}. Timrek the Terrible is already looking for Mortimer’s body. Start a new call at midnight? You keep your callers but lose half your commitment.`,"Start a new call",()=>{
    S.secs = 0; S.runPlay = 0; S.runStart = Date.now(); S.commit *= .5; S.rv = 0; stab = 100; ended = false; ev = null; $("ev").hidden = true; act();
    say("We started a new call on New Year’s. We can only go up from here."); save(); ui(); });
}
function ascend(){                                        // "New call at midnight": the Legacy prestige
  S.leg += legGain(); S.resets++; S.rs = 1; S.rv = 0; S.secs = 0; S.runPlay = 0; S.runStart = Date.now();
  S.own = CALLERS.map(()=>0); S.up = []; S.tot = 0; recompute(); S.commit = fx("start"); stab = 100; act();
  tiles(); say("A new call at midnight. Our legacy grows."); Aud.bonus("sky",25); save(); checkAch(); ui();
}
function exportBackup(){                                  // returns the text of a backup file
  const data = JSON.stringify(S);
  return JSON.stringify({game:"BAC Keep the Call Alive", ver:DATA_VERSION, saved:Date.now(), sum:hash(SAVE_KEY+data), data});
}
function importBackup(text){                              // returns "" on success, otherwise the error message to show
  try {
    const p = JSON.parse(text);
    if (p.ver !== DATA_VERSION) return "This backup is from an older version of the game. Everyone’s data was wiped in an update, so old backups can’t be imported.";
    if (p.sum !== hash(SAVE_KEY + p.data)) return "This backup file looks damaged or edited, so it can’t be imported.";
    const d = JSON.parse(p.data);
    if (d.ver !== DATA_VERSION || !d.own || d.own.length !== CALLERS.length) return "This backup doesn’t match the current game.";
    blockSave = true; localStorage.setItem(SAVE_KEY, p.data); location.reload(); return "";
  } catch(e) { return "That file isn’t a valid backup."; }
}
function wipeEverything(){ blockSave = true; try { localStorage.removeItem(SAVE_KEY); } catch(e){} location.reload(); }

/* ---------- 12. THE MAIN LOOP (runs once a second) ---------- */
function tick(){
  const now = Date.now(), dt = Math.min(5, (now-lastTick)/1e3); lastTick = now;
  if (!document.hidden) { S.play += dt; S.runPlay += dt; }
  if (cutOn || ended || pickOpen) { lastAct += dt*1e3; return; }       // video / popup open: the game is paused
  S.secs += speed()*dt; if (S.secs > S.best) S.best = S.secs;
  pay(cps()*dt);
  // --- connection stability ---
  const days = S.secs/DAY;
  if (frozen()) {                                                       // winter: nothing changes, and we secretly roll to thaw
    S.frostT += dt; frostAcc += dt;
    while (frostAcc >= WINTER_ROLL_EVERY) { frostAcc -= WINTER_ROLL_EVERY; if (S.frost && Math.random() < WINTER_THAW_CHANCE) thaw(); }
  } else if ((now-lastAct)/1e3 < AFK_GRACE + fx("grace")) addStab(ACTIVE_REGEN*dt);
  else addStab(-(DRAIN_BASE + DRAIN_PER_DAY*days) * Math.max(.15, 1+fx("drain")) * dt);
  if (stab <= 0) { if (fx("revive") && !S.rv) { S.rv = 1; stab = 50; toast("📶 The Unending Call revived your connection!"); } else { endCall(); return; } }
  // --- challenges and events ---
  if (bossCd > 0) bossCd -= dt;
  if (boss) { boss.t -= dt; if (boss.t <= 0) loseBoss(); else showBoss(); }
  else if (catchC) { catchC.t -= dt; if (catchC.t <= 0) catchFail(); else showCatch(); }
  else if (ev) { ev.t -= dt; if (ev.t <= 0) resolveEv(false); else { const t = $("evt"); if (t) t.style.width = ev.t*10+"%"; } }
  else {
    if (S.rs < S.st && S.secs >= STORY[S.rs].at && stab >= 15) { const k = S.rs++; pay(cps()*60*fx("rep")); cutOpen(k,true); }      // replay a reel after a new call
    else if (S.rs >= S.st && S.st < STORY.length && S.best >= STORY[S.st].at && bossCd <= 0 && stab >= 15) cutOpen(S.st);        // first-time reel
    else if (calm()) {
      if (S.evPend.length && bossCd <= 0) startStoryEvent(S.evPend.shift());
      else if (S.nbd > 0 && S.best/DAY >= S.nbd) startTimrek();
      else if ((nextEv -= dt) <= 0) spawnEv();
      else if ((nextGold -= dt) <= 0) { nextGold = (70+Math.random()*80)/(1+fx("gbf")); spawnGold(Math.random() < .2*Math.max(0,1+fx("wrath")) ? "wrath" : "gold"); }
      else if (!frozen() && (nextWinter -= dt) <= 0) { nextWinter = WINTER_GAP*(.5+Math.random()); spawnGold("ice"); }
      else if ((nextSfx -= dt) <= 0) { nextSfx = 45+Math.random()*60; Fx.randSfx(); }
    }
  }
  Aud.auto(); checkAch(); ui();
  if (now - lastSave > 5e3) { lastSave = now; save(); }
}
