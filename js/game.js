/* ==========================================================================
   game.js  |  THE GAME ENGINE
   Saves, formulas, upgrades, achievements, clicking, random events, golden
   and winter bagels, Val's RNGdle, Legacy (prestige), and the main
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
  ver:DATA_VERSION, sv:SAVE_SCHEMA, t0:Date.now(), play:0, runPlay:0, runStart:Date.now(),
  secs:0, best:0,                          // call seconds this call / best ever
  commit:0, tot:0, allTot:0,               // commitment: in bank / earned this call / earned ever
  own:CALLERS.map(()=>0), up:[], ach:[],   // callers owned, upgrade ids, achievement ids
  st:0, rs:-1, done:[], trl:0,             // story progress, finished videos, trailer seen
  leg:0, legBonus:0, tree:{}, resets:0, respec:0,   // Legacy points paid out (all time), compensation points, tree nodes, new calls started, tree refund used this call
  clicks:0, gold:0, bossW:0, nbd:0,        // clicks, golden bagels, boss wins, next boss (day)
  evW:0, evDone:{}, evPend:[],             // story events won / done / waiting to appear
  winters:0, wlong:0, fth:0, frost:0, frostT:0,   // winter: times, longest freeze, frozen now?, seconds frozen
  blessed:0,                               // secretly blessed counterfeit bagels clicked
  bq:1,                                    // buy amount for callers: 1, 10 or 100
  bots:0, ends:0, rv:0,                    // autoclick strikes, calls ended, revive used this call
  rng:{lastDay:"",streak:0,rolls:0,best:-1,hist:[],badges:{}},   // Val's RNGdle
  theme:"", vol:8, mute:0, cvol:60 }; }
function loadSave(){
  try { let raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (raw && raw.ver === DATA_VERSION) { if (raw.sv !== SAVE_SCHEMA && typeof BACMigrate !== "undefined") raw = BACMigrate.migrate(raw).save;   // older save: rebalance it once
      const s = Object.assign(newSave(), raw); if (s.own.length === CALLERS.length) {
      const d = newSave(); Object.keys(d).forEach(k => { if (typeof d[k] === "number" && !Number.isFinite(s[k])) s[k] = d[k]; });   // repair any NaN/null numbers
      s.own = s.own.map(n => Number.isFinite(n) && n >= 0 ? n : 0); return s; } }
  } catch(e){}
  return newSave();
}
let S = loadSave();
let blockSave = false;                                  // true while wiping/importing so the old state isn't re-saved
const save = () => { if (blockSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch(e){} };

/* ---------- 2. RUNTIME STATE (not saved) ---------- */
let stab = 100, ended = false, ev = null, boss = null, catchC = null, pickOpen = false;
let bossCd = 0, nextEv = 45, nextGold = 100, nextWinter = 600 + Math.random()*1200, nextSfx = 70, frostAcc = 0;
let lastAct = Date.now(), lastTick = Date.now(), lastSave = 0, botN = 0, cutOn = false;
const buffs = {fr:0, cl:0, sp:0};                       // end-times of frenzy / click frenzy / spoon

/* ---------- 3. BONUSES & FORMULAS ---------- */
let FX = {}, TIER = [], CLICKUPS = 0, TIMEUPS = 0;
function recompute(){                                   // call after buying anything that changes bonuses
  FX = {}; LEG_NODES.forEach(n=>{ if (S.tree[n.id]) FX[n.key] = (FX[n.key]||0) + n.amt; });
  TIER = CALLERS.map((c,i)=>S.up.filter(x=>x.startsWith("b"+i+"_")).length);
  CLICKUPS = S.up.filter(x=>x[0]==="c").length; TIMEUPS = S.up.filter(x=>x[0]==="t").length;
}
const fx = k => FX[k] || 0;                             // total Legacy-tree bonus for an effect key
const speed = () => CALL_SPEED * (1 + .2*TIMEUPS) * (1 + fx("spd"));
const glob = () => (1 + S.ach.length*(.01+fx("achb"))) * (1 + (.02+fx("bossb"))*S.bossW) * (1 + (.01+fx("evw"))*S.evW) * (1 + S.leg*(LEG_POINT_BONUS+fx("legb")))
  * (1 + fx("cps")) * (1 + fx("gl")) * (Date.now()<buffs.fr ? 7+fx("frz") : 1) * (Date.now()<buffs.sp ? 3 : 1);
const cps = () => S.own.reduce((a,n,i)=>a + n*CPS[i]*2**TIER[i], 0) * glob();
const clickV = () => (1 + cps()*CLICK_SHARE) * 2**CLICKUPS * (1 + fx("click")) * (Date.now()<buffs.cl ? 777 : 1);
const cost = i => Math.ceil(COSTS[i] * COST_GROWTH**S.own[i] * Math.max(.35, 1 + fx("cost")));
const bq = () => (S.bq === 10 || S.bq === 100) ? S.bq : 1;                       // current buy amount (x1 / x10 / x100)
const costN = (i, q) => { const k = COSTS[i] * Math.max(.35, 1 + fx("cost")) * COST_GROWTH**S.own[i];   // price of the next q callers in one go
  return q <= 1 ? cost(i) : Math.ceil(k * (COST_GROWTH**q - 1) / (COST_GROWTH - 1)); };
const ownTotal = () => S.own.reduce((a,b)=>a+b,0);
const frozen = () => S.frost === 1;
const addStab = x => { if (!frozen()) stab = Math.min(100, stab + x); };   // frozen = stability can't change
const act = () => { lastAct = Date.now(); };                              // call whenever the player really does something
const pay = g => { S.commit += g; S.tot += g; S.allTot += g; };           // give commitment
const calm = () => !boss && !catchC && !ev && !pickOpen && stab >= 30 && !ended && !Aud.busy();   // safe moment for a random event
const legSpent = () => LEG_NODES.reduce((a,n)=>a + (S.tree[n.id] ? n.cost : 0), 0);
const legFree = () => S.leg - legSpent();
const legFor = tot => tot > PRESTIGE_DIVISOR ? Math.floor(PRESTIGE_SCALE * Math.pow(Math.log10(tot / PRESTIGE_DIVISOR), PRESTIGE_POWER) + 1e-9) : 0;   // Legacy earned in total for a lifetime of `tot` commitment
const legAt = n => PRESTIGE_DIVISOR * Math.pow(10, Math.pow(n / PRESTIGE_SCALE, 1 / PRESTIGE_POWER));                                                   // lifetime commitment needed to have n points
const legGain = () => Math.max(0, legFor(S.allTot) + S.legBonus - S.leg);                                                                              // points a new call would pay out right now
const treeOK = id => { const n = LEG_BY_ID[id]; return !!n && !S.tree[id] && (!n.req.length || (n.all ? n.req.every(r=>S.tree[r]) : n.req.some(r=>S.tree[r]))); };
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
[10,25,50,LEG_NODES.length].forEach(n=>A("Legacy","tn"+n,n===LEG_NODES.length?"The whole web":n+" tree nodes",`Own ${n===LEG_NODES.length?"every one of the "+n+" nodes":n+" nodes"} in the Legacy tree.`,()=>Object.keys(S.tree).length>=n));
[1,10,25,50,100,250].forEach(n=>A("Legacy","lp"+n,n+" Legacy",`Earn ${n} Legacy point${n>1?"s":""} in total.`,()=>S.leg>=n));
[1,5,25].forEach(n=>A("Legacy","p"+n,"New call ×"+n,`Start a new call at midnight ${n} time${n>1?"s":""} using Legacy.`,()=>S.resets>=n));
[10,25,50,SEG.length].forEach(n=>A("Story","v"+n,n+" reels",`Unlock ${n} video reels by lasting longer on the call.`,()=>S.st-1>=n));
[1,2,3].forEach(n=>A("Story","done"+n,"Finished BAC "+n,`Unlock every reel of BAC ${n}.`,()=>S.done.includes(n)));
[1,4,STORY_EVENTS.length].forEach(n=>A("Story","ev"+n,n+" story events",`Win ${n} mini story event${n>1?"s":""}${n===STORY_EVENTS.length?" (all of them)":""}.`,()=>Object.keys(S.evDone).length>=n));
[1,3,7,15].forEach(n=>A("Bosses","w"+n,"Timrek defeated ×"+n,`Beat Timrek the Terrible in ${n} boss fight${n>1?"s":""} by mashing Hey, look!`,()=>S.bossW>=n));
[1,7,27,77,277].forEach(n=>A("Bagels","g"+n,n+" golden bagels",`Click ${n} golden bagel${n>1?"s":""}.`,()=>S.gold>=n));
A("Bagels","bl1","Blessed Counterfeit","Click a counterfeit bagel that turns out to be secretly blessed.",()=>S.blessed>=1);
A("Bagels","w1","Winter Is Coming","Get frozen by a winter bagel.",()=>S.winters>=1);
A("Bagels","w5","Winter Regular","Be frozen by winter 5 times.",()=>S.winters>=5);
A("Bagels","fth","Flash Freeze","Get frozen by a winter bagel and thaw out within a minute.",()=>S.fth>=1);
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
   Goal: catch autoclickers (even ones that jiggle the mouse or randomize their timing)
   WITHOUT punishing people who just click fast. Fast clicking is fine; being a robot isn't.

   Every Hey, look! click adds "evidence points" based on the last 40 clicks. Points come from:
     * very even timing              (humans are messy; the spread of click gaps is wide)
     * inhuman speed                 (more than BOT.maxCps clicks a second)
     * never stopping                (minutes of nonstop clicking; humans take breaks)
     * tiny press times              (a robot's mouse-down to mouse-up is a few milliseconds;
                                      a human finger takes about 60-120 ms)
     * the cursor not moving at all  (only a small extra clue)
   It takes BOT.need points, held for several clicks in a row, to be flagged. One weak clue never counts.
   The FIRST time someone is flagged they get a warning and BOT.warnClicks free clicks (in case it's a
   false alarm). If they keep going, clicks start REMOVING commitment. Pausing for ~3 seconds clears it. */
const BOT = {
  window: 40,       // how many recent clicks we study
  minClicks: 30,    // clicks in a row needed before we judge anyone
  gap: 1200,        // ms. a pause this long starts the study over
  resetGap: 2500,   // ms. a pause this long also clears a flag
  need: 3,          // evidence points needed to look robotic
  confirm: 10,      // robotic-looking clicks in a row before we flag
  clear: 6,         // human-looking clicks in a row before we unflag
  warnClicks: 8,    // free clicks after the first warning
  maxCps: 14        // faster than this is not humanly sustainable
};
let ck = {t:[], x:[], y:[], d:[], since:0, hits:0, ok:0, flagged:false, warned:0};   // recent click history
let botWarned = false, pdown = 0, pup = -1e9, pdur = null, timerRes = 0;           // pointer press timing
$("hey").addEventListener("pointerdown", e => { pdown = e.timeStamp; });
$("hey").addEventListener("pointerup",   e => { pup = e.timeStamp; pdur = e.timeStamp - pdown; });
const pct = (a,p) => { const s = [...a].sort((x,y)=>x-y); return s[Math.min(s.length-1, Math.floor(p*(s.length-1)+.5))]; };   // p = 0..1 percentile
function timerCoarse(){        // some privacy browsers round clocks to 100 ms. Then timing clues are meaningless, so we skip them.
  if (!timerRes) { const t0 = Date.now(); let a = performance.now(), b = a; while (b === a && Date.now()-t0 < 150) b = performance.now(); timerRes = b === a ? 150 : Math.max(b-a,.001); }
  return timerRes >= 4;
}
function botPoints(now){       // evidence points for the clicks currently in the window
  const iv = []; for (let i=1;i<ck.t.length;i++) iv.push(ck.t[i]-ck.t[i-1]);
  const med = Math.max(pct(iv,.5),1), spread = (pct(iv,.9)-pct(iv,.1))/med;      // spread: how uneven the gaps are (humans ~0.4+)
  const cps = 1000/med, streak = (now-ck.since)/1000, coarse = timerCoarse();
  let pts = 0;
  if (!coarse) pts += spread < .18 ? 2 : spread < .28 ? 1 : 0;                   // robotic regularity
  if (!coarse && med < 1000/BOT.maxCps) pts += 3;                                // inhumanly fast
  pts += streak>=600 && cps>=3 ? 3 : streak>=120 && cps>=6 ? 2 : (streak>=60 && cps>=8) || (streak>=300 && cps>=3) ? 1 : 0;   // nonstop clicking
  const d = ck.d.filter(x => x !== null);                                        // how long each press lasted
  if (!coarse && d.length >= 15) { const md = pct(d,.5), ds = (pct(d,.9)-pct(d,.1))/Math.max(md,1); pts += md < 8 ? 2 : (md < 25 && ds < .25) ? 1 : 0; }
  if (spread < .28 && ck.x.every((x,i) => x === ck.x[0] && ck.y[i] === ck.y[0])) pts += 1;   // cursor never moved
  return pts;
}
function botCheck(e){          // returns "ok" | "ignore" | "warn" | "bot"
  const t = e.timeStamp;
  if (!e.isTrusted) return "bot";                                                // a script pressed the button
  const last = ck.t[ck.t.length-1];
  if (e.detail === 0 && last !== undefined && t-last < 150) return "ignore";     // holding Enter/Space: ignore
  if (last !== undefined && t-last > BOT.gap) {                                  // a pause: start the study over
    ck.t = []; ck.x = []; ck.y = []; ck.d = []; ck.hits = 0; ck.ok = 0; if (t-last > BOT.resetGap) ck.flagged = false; }
  if (!ck.t.length) ck.since = t;
  ck.t.push(t); ck.x.push(e.clientX); ck.y.push(e.clientY);
  ck.d.push(e.detail > 0 && t-pup < 300 && pdur !== null && pdur >= 0 && pdur < 2000 ? pdur : null);
  if (ck.t.length > BOT.window+1) { ck.t.shift(); ck.x.shift(); ck.y.shift(); ck.d.shift(); }
  if (ck.t.length >= (botWarned ? 15 : BOT.minClicks)) {                         // people already warned once get judged faster
    if (botPoints(t) >= BOT.need) { ck.hits++; ck.ok = 0; } else { ck.ok++; ck.hits = 0; }
    if (!ck.flagged && ck.hits >= (botWarned ? 4 : BOT.confirm)) { ck.flagged = true; ck.warned = 0; }
    else if (ck.flagged && ck.ok >= BOT.clear) ck.flagged = false;
  }
  if (!ck.flagged) return "ok";
  if (!botWarned) { if (ck.warned++ < BOT.warnClicks) return "warn"; botWarned = true; }   // one-time grace period
  return "bot";
}
function heyClick(e){
  const v = botCheck(e); if (v === "ignore") return;
  const g = clickV();
  if (v === "bot") {                                    // caught: REMOVE commitment instead
    S.bots++; const loss = Math.min(S.commit, g*3 + S.commit*.003); S.commit -= loss; fl(e,"-"+nf(loss),"var(--bad)");
    if (botN++ % 6 === 0) { const l = BOT_LINES[Math.random()*BOT_LINES.length|0]; say(l,"🤖"); toast(l); }
    botShow(); ui(); return;
  }
  if (v === "warn" && ck.warned === 1) { const m = "⚠ Those clicks look like an autoclicker. If that isn’t you, just pause for a few seconds. If it is, clicks will start costing commitment!"; say(m,"⚠"); toast(m); }
  act();
  if (boss) { boss.hp--; showBoss(); if (boss.hp <= 0) winBoss(); }
  pay(g); S.clicks++; addStab(CLICK_HEAL + fx("heal")); fl(e,"+"+nf(g)); ui();
}

/* ---------- 7. BUYING ---------- */
function buyCaller(i){ if (!CALLERS[i]) return; const q = bq(), c = costN(i, q); if (!(S.commit >= c)) return; S.commit -= c; S.own[i] += q; act(); recompute(); say(CALLERS[i].desc, CALLERS[i].tag.length>1?CALLERS[i].tag:"🎙️"); tiles(); ui(); }
function buyUpgrade(id){ const u = UPM[id]; if (!u || S.up.includes(id) || !(S.commit >= u.cost)) return; S.commit -= u.cost; S.up.push(id); act(); recompute(); ui(); }
function buyNode(id){ const n = LEG_BY_ID[id]; if (!n || !treeOK(id) || legFree() < n.cost) return false; S.tree[id] = 1; act(); recompute(); save(); checkAch(); return true; }
function respecTree(){ if (S.respec || !Object.keys(S.tree).length) return false; S.tree = {}; S.respec = 1; recompute(); save(); ui(); return true; }   // one free refund per call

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
/* Bagel pictures are looked up ONCE at start-up (your PNG if it exists, otherwise the placeholder SVG) and decoded early, so a bagel appearing never waits on the network or on decoding a big image. */
const BAGEL_SRC = {}, BAGEL_KEEP = [];
const bagelSrc = f => BAGEL_SRC[f] || "img/"+f+"-bagel.png";
(function preloadBagels(){ if (typeof Image === "undefined") return;
  ["golden","wrath","winter"].forEach(f => { const done = i => { BAGEL_SRC[f] = i.src; BAGEL_KEEP.push(i); if (i.decode) i.decode().catch(()=>{}); };
    const i = new Image(); i.decoding = "async"; i.onload = () => done(i); i.onerror = () => { const s = new Image(); s.decoding = "async"; s.onload = () => done(s); s.src = "img/"+f+"-bagel.svg"; }; i.src = "img/"+f+"-bagel.png"; }); })();
function spawnGold(kind, blessed){      // kind: "gold" | "wrath" | "ice". blessed: a wrath bagel that is secretly the good kind
  if (kind === "wrath" && blessed === undefined) blessed = Math.random() < BLESSED_CHANCE*(1+fx("bless"));
  const g = document.createElement("button"), file = {gold:"golden",wrath:"wrath",ice:"winter"}[kind];
  g.className = "gold " + kind; g.setAttribute("aria-label", kind==="ice"?"Winter bagel":"Golden bagel");
  g.innerHTML = (kind==="ice"?"❄️":"🥯") + `<img src="${bagelSrc(file)}" alt="" decoding="async" onload="this.parentNode.classList.add('hi')" onerror="imgFb(this)">`;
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
function thaw(){ if (S.frostT < 60) S.fth = 1; S.frost = 0; S.wlong = Math.max(S.wlong, S.frostT); toast("🌤️ The ice begins to crack…"); }   // hidden dice roll decides WHEN this happens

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

/* ---------- 11. CALL ENDING, NEW CALL (LEGACY), RESET ---------- */
function endCall(){
  ended = true; S.ends++; const s = S.secs;
  modal("📵","The call ended",`It lasted ${dur(s)}. Timrek the Terrible is already looking for Mortimer’s body. Start a new call at midnight? You keep your callers but lose ${Math.round((.5-fx("kept"))*100)}% of your commitment.`,"Start a new call",()=>{
    S.secs = 0; S.runPlay = 0; S.runStart = Date.now(); S.commit *= Math.max(0, Math.min(1, .5 + fx("kept"))); S.rv = 0; stab = 100; ended = false; ev = null; $("ev").hidden = true; act();
    say("We started a new call on New Year’s. We can only go up from here."); save(); ui(); });
}
function ascend(){                                        // "New call at midnight": the Legacy prestige
  S.leg += legGain(); S.resets++; S.rs = S.st; S.respec = 0; S.rv = 0; S.secs = 0; S.runPlay = 0; S.runStart = Date.now();
  S.own = CALLERS.map(()=>0); S.up = []; S.tot = 0; recompute(); S.commit = fx("start"); stab = 100; act();
  tiles(); say("A new call at midnight. Our legacy grows."); Aud.bonus("sky",25); save(); checkAch(); ui();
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
    while (frostAcc >= WINTER_ROLL_EVERY) { frostAcc -= WINTER_ROLL_EVERY; if (S.frost && Math.random() < WINTER_THAW_CHANCE*(1+fx("wthaw"))) thaw(); }
  } else addStab(-Math.min(DRAIN_MAX, DRAIN_BASE + DRAIN_PER_DAY*days) * Math.max(.15, 1+fx("drain")) * dt);   // the connection always drains; "Hey, look!" clicks heal it
  if (stab <= 0) { if (fx("revive") && !S.rv) { S.rv = 1; stab = 50; toast("📶 The Unending Call revived your connection!"); } else { endCall(); return; } }
  // --- challenges and events ---
  if (bossCd > 0) bossCd -= dt;
  if (boss) { boss.t -= dt; if (boss.t <= 0) loseBoss(); else showBoss(); }
  else if (catchC) { catchC.t -= dt; if (catchC.t <= 0) catchFail(); else showCatch(); }
  else if (ev) { ev.t -= dt; if (ev.t <= 0) resolveEv(false); else { const t = $("evt"); if (t) t.style.width = ev.t*10+"%"; } }
  else {
    if (S.st < STORY.length && S.best >= STORY[S.st].at && bossCd <= 0 && stab >= 15) cutOpen(S.st);        // next first-time reel (reels no longer replay for pay after a new call)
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
