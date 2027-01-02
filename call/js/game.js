/* ==========================================================================
   game.js  |  THE GAME ENGINE
   Saves, formulas, upgrades, achievements, clicking, random events, golden
   and winter bagels, RNGdle, Legacy (prestige), and the main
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
  ver:DATA_VERSION, sv:SAVE_SCHEMA, ptfix:2, t0:Date.now(), play:0, runPlay:0, runRT:0, runStart:Date.now(),
  secs:0, best:0,                          // call seconds this call / best ever
  commit:0, tot:0, allTot:0,               // commitment: in bank / earned this call / earned ever
  own:CALLERS.map(()=>0), ce:CALLERS.map(()=>0), up:[], ach:[],   // ce = lifetime commitment each caller has earned you
     // callers owned, upgrade ids, achievement ids
  st:0, rs:-1, done:[], trl:0,             // story progress, finished videos, trailer seen
  leg:0, legBonus:0, tree:{}, resets:0, respec:0,   // Legacy points paid out (all time), compensation points, tree nodes, new calls started, tree refund used this call
  clicks:0, gold:0, bossW:0, nbd:0,        // clicks, golden bagels, boss wins, next boss (day)
  evW:0, evDone:{}, evPend:[],             // story events won / done / waiting to appear
  ivV:1, run:0, iv:{}, ivB:{}, ivX:{},    // interruptions: save version, new calls started (incl. ended calls), per-event {n seen, w won}, 'not until a new call' holds for old saves, achievement counters
  gD:{}, gM:{}, gX:{}, gS:{}, gO:{}, gT:{}, gP:[], arc:{},   // minigames: beaten, best medal ever, one-off flags, seen (for the Arcade), offered this call, medal paid this call, waiting, Arcade high scores
  cw:0,   // friend challenges won (the server counts too)
  gs:0,   // daily gifts sent to friends (the server counts too)
  cv:0,  // game version (changelog number) of the last save, for the admin player list
  sc:0,   // suspicious clicks (autoclicker-like), left out of friend challenges
  dmv:0,  // which 100/200/300-day cutscenes you have seen (bit per level), so they can be skipped next time
  dc:0,   // daily bonus days claimed (kept in step with the server's count)
  hp:0, lk:0,   // pressed Pause once, used Lurk Mode once (for two little achievements)
  winters:0, wlong:0, fth:0, frost:0, frostT:0,   // winter: times, longest freeze, frozen now?, seconds frozen
  blessed:0,                               // secretly blessed counterfeit bagels clicked
  bq:1,                                    // buy amount for callers: 1, 10 or 100
  buys:0, cb:0, wr:0, cc:0, revN:0, ff:0, zen:0, qd:0, lc:0, l7:0, thm:0, sd:{}, seen:{},   // achievement counters: purchases, best clicks in 10s, counterfeit bagels, close calls, revives, fastest-call tier, hands-off, quick boss, last cent, 777 clicks, themes used, special days, things opened
  bots:0, ends:0, rv:0,                    // autoclick strikes, calls ended, revive used this call
  rng:{lastDay:"",streak:0,rolls:0,best:-1,hist:[],badges:{}},   // RNGdle
  theme:"", vol:8, mute:0, cvol:60, vm:100, vs:80 }; }   // volumes: music, reels and videos (cvol), master, random clips
let ptNote = "";                                                  // set by the one-time play-time correction in loadSave, shown once at start-up
function loadSave(){
  try { let raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (raw && raw.ver === DATA_VERSION) { if (raw.sv !== SAVE_SCHEMA && typeof BACMigrate !== "undefined") raw = BACMigrate.migrate(raw).save;   // older save: rebalance it once
      const s = Object.assign(newSave(), raw); while (Array.isArray(s.own) && s.own.length < CALLERS.length) s.own.push(0); if (s.own.length === CALLERS.length) {   // a save from before a caller was added just gets zeros for him
      if (raw.ivV !== 1) { s.ivB = {}; INTERRUPTS.forEach(d => { const ri = SEG.findIndex(x => x[3] === d.after) + 1; if (ri > 0 && s.st > ri) s.ivB[d.id] = s.run; }); }   // old save: interruptions whose reel you already passed wait for your next new call
      const d = newSave(); Object.keys(d).forEach(k => { if (typeof d[k] === "number" && !Number.isFinite(s[k])) s[k] = d[k]; });   // repair any NaN/null numbers
      if (!(raw.ptfix >= 2)) { const ex = s.runPlay - s.secs/CALL_SPEED - 120; if (ex > 0) { s.runPlay -= ex; s.play = Math.max(s.runPlay, s.play - ex); const gone = [3600,36000,86400,360000].filter(n => s.play < n && s.ach.includes("pl"+n)); s.ach = s.ach.filter(a => !gone.some(n => a === "pl"+n)); ptNote = "Your play time was corrected: idle time no longer counts." + (gone.length ? " " + gone.length + " time-played achievement" + (gone.length > 1 ? "s" : "") + " will come back as you play." : ""); } s.ptfix = 2; }   // ONE-TIME: old play time also counted idle time (lost-call screen, videos...). The call clock never runs slower than CALL_SPEED, so any play time beyond secs/CALL_SPEED in this call is provably idle and is removed. Earlier calls can't be checked, so they stay as they were.
      if (raw.runRT === undefined) s.runRT = s.runPlay;   // older save: this call's real running time starts from its play time
      s.own = s.own.map(n => Number.isFinite(n) && n >= 0 ? n : 0); s.ce = CALLERS.map((c,i) => Number.isFinite(s.ce && s.ce[i]) && s.ce[i] >= 0 ? s.ce[i] : 0); return s; } }
  } catch(e){}
  return newSave();
}
/* The winter achievements used to share the ids "w1" with the Timrek ones. Give them their own ids once (nobody loses or gains a slot, except one that was hidden behind the clash). */
function fixAch(s){
  if (s.arcV !== 2) { s.arc = {}; s.arcV = 2; }                              // one-time: the minigames were reworked, so everyone's old Arcade bests are cleared
  if (s.ach.includes("w5")) s.ach[s.ach.indexOf("w5")] = "wn5";
  s.ach = s.ach.filter(id => !/^(mg_|gx_|mgn\d|mgp\d)/.test(id) && id !== "top1");       // the minigame achievements were removed: they vanish from old saves (no compensation)
  if (s.ach.includes("w1")) { if (s.winters >= 1 && !s.ach.includes("wn1")) s.ach.push("wn1"); if (!(s.bossW >= 1)) s.ach.splice(s.ach.indexOf("w1"), 1); }
  return s;
}
let S = fixAch(loadSave());
let blockSave = false;                                  // true while wiping/importing so the old state isn't re-saved
const save = () => { if (blockSave) return; try { S.cv = CHANGELOG[0].n; } catch(e){}   // cv = the game version this save was made on (the admin panel shows it next to "last synced")
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch(e){} };

/* ---------- 2. RUNTIME STATE (not saved) ---------- */
let stab = 100, ended = false, ev = null, boss = null, catchC = null, pickOpen = false, mgOpen = null;
let bossCd = 0, nextEv = 45, nextGold = 100, nextWinter = 600 + Math.random()*1200, nextSfx = 70, frostAcc = 0;
let lastAct = Date.now(), lastTick = Date.now(), lastSave = 0, botN = 0, cutOn = false;
const buffs = {fr:0, cl:0, sp:0, gm:0, gx:1, ivt:0, ts:0};                       // end-times of frenzy / click frenzy / spoon

/* ---------- 3. BONUSES & FORMULAS ---------- */
let FX = {}, TIER = [], CLICKUPS = 0, TIMEUPS = 0;
function recompute(){                                   // call after buying anything that changes bonuses
  FX = {}; LEG_NODES.forEach(n=>{ if (S.tree[n.id]) FX[n.key] = (FX[n.key]||0) + n.amt; });
  TIER = CALLERS.map((c,i)=>S.up.filter(x=>x.startsWith("b"+i+"_")).length);
  CLICKUPS = S.up.filter(x=>x[0]==="c").length; TIMEUPS = S.up.filter(x=>x[0]==="t").length;
}
const fx = k => (FX[k] || 0) + (MAYOR_FX[k] || 0) + (k === "gl" ? CARD_GL : 0);                             // total Legacy-tree bonus for an effect key
/* ---------- device settings (kept on this device, not in the save) ----------
   pauseHidden: freeze the game while the tab/window is in the background (on for everyone by default)
   cc: subtitles on the reels (off by default)   lurk: Lurk Mode (see tick())   Their screen is call/js/settings.js */
const SET = (() => { const d = {pauseHidden:true, cc:false, lurk:false}; try { return Object.assign(d, JSON.parse(localStorage.getItem("bac-set")||"{}")); } catch(e) { return d; } })();
const saveSet = () => { try { localStorage.setItem("bac-set", JSON.stringify(SET)); } catch(e){} };
let paused = false;                                   // the Pause button
const SURGE_X = 8, SURGE_SECS = 20, SURGE_STAB = 25;   // Time surge (golden bagel): the call runs 8x faster for 20s (+ Legacy "frenzy time") and the connection steadies
const speed = () => CALL_SPEED * (1 + .2*TIMEUPS) * (1 + fx("spd")) * (Date.now() < buffs.ts ? SURGE_X : 1);
const glob = () => (1 + achBoost()) * (1 + (.02+fx("bossb"))*S.bossW) * (1 + (.01+fx("evw"))*S.evW) * (1 + fx("medb")*medalsTot()) * (1 + fx("nodeb")*Object.keys(S.tree).length) * (1 + GAME_WIN_BONUS*gCount()) * (1 + GAME_PLAT_BONUS*platTot()) * (1 + S.leg*(LEG_POINT_BONUS+fx("legb")))
  * PASSIVE_BOOST * (1 + CLICK_NODE_INCOME*fx("click")) * (1 + CLICK_HEADSET_INCOME)**CLICKUPS * (1 + fx("cps")) * (1 + fx("gl")) * (Date.now()<buffs.fr ? 7+fx("frz") : 1) * (Date.now()<buffs.sp ? 3 : 1) * (Date.now()<buffs.gm ? buffs.gx : 1) * (Date.now()<buffs.ivt ? .75 : 1) * (SET.lurk ? LURK_MULT : 1);
const cps = () => S.own.reduce((a,n,i)=>a + n*CPS[i]*2**TIER[i], 0) * glob();
const clickV = () => { const c = cps(), raw = (1 + c*CLICK_SHARE) * 2**CLICKUPS * (1 + fx("click")); return Math.min(raw, 1 + CLICKUPS*.5 + c*(CLICK_CAP_BASE + CLICK_CAP_HEADSET*CLICKUPS)*(1 + CLICK_CAP_NODE*fx("click"))) * (Date.now()<buffs.cl ? 777 : 1); };   // one click is capped at a small share of income/s: clicking helps, it is not required
const cost = i => Math.ceil(COSTS[i] * COST_GROWTH**S.own[i] * Math.max(.35, 1 + fx("cost")));
const bq = () => (S.bq === 10 || S.bq === 100) ? S.bq : 1;                       // current buy amount (x1 / x10 / x100)
const costN = (i, q) => { const k = COSTS[i] * Math.max(.35, 1 + fx("cost")) * COST_GROWTH**S.own[i];   // price of the next q callers in one go
  return q <= 1 ? cost(i) : Math.ceil(k * (COST_GROWTH**q - 1) / (COST_GROWTH - 1)); };
const ownTotal = () => S.own.reduce((a,b)=>a+b,0);
const frozen = () => S.frost === 1;
const addStab = x => { if (!frozen()) stab = Math.min(100, stab + x); };   // frozen = stability can't change
let lastIn = Date.now();                                                 // last real tap / key / scroll anywhere on the page: play time stops counting after IDLE_PLAY_MS without one (asleep or away with the tab open)
["pointerdown","keydown","touchstart","wheel"].forEach(ev => addEventListener(ev, e => { if (e.target && e.target.closest && e.target.closest("#hey")) return; lastIn = Date.now(); }, {passive:true, capture:true}));   // (clicks on the big button count only when heyClick judges them human, so an autoclicker can not keep play time running)
const act = () => { lastAct = Date.now(); };                              // call whenever the player really does something
const pay = g => { if (!(g >= 0) || g > Math.max(cps() * 172800, S.allTot * 2 + 1e9)) return; S.commit += g; S.tot += g; S.allTot += g; };   // give commitment. (Nothing in the game pays more than 2 days of income and twice all you've ever earned at once: that's someone typing in the console, and it's ignored. The cloud refuses jumps too.)
const gCount = () => MINIGAMES.filter(g => S.gD[g.id]).length;       // minigames beaten
const ivWins = () => Object.values(S.iv).reduce((a, x) => a + (x.w || 0), 0);   // interruptions won
const ivWon = id => !!(S.iv[id] && S.iv[id].w > 0);
const evCount = () => STORY_EVENTS.filter(e => S.evDone[e.id]).length;   // classic story events done
const menuOpen = () => !!document.querySelector(".modal.show, .tree.show");   // Stats, Legacy, Settings, Account, Cards, Mayor, Suggestions... any full-screen menu
const calm = () => !boss && !catchC && !ev && !pickOpen && !mgOpen && !ivA && !menuOpen() && stab >= 30 && !ended && !Aud.busy();   // safe moment for a random event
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
CLICK_UPGRADES.forEach((u,t)=>UP.push({id:"c"+t,k:"c",need:u[1],cost:100*10**t,name:u[0],ic:"🎧",d:"Hey, look! pays more, and all your income goes up 8%.",f:`Unlocks after ${nf(u[1])} Hey, looks.`}));
TIME_UPGRADES.forEach((u,t)=>UP.push({id:"t"+t,k:"t",need:u[1],cost:1e4*30**t,name:u[0],ic:"⏳",d:"Call time passes 20% faster, so reels and milestones arrive sooner.",f:`Unlocks after a ${u[1]}-day call.`}));
const UPM = Object.fromEntries(UP.map(u=>[u.id,u]));         // look an upgrade up by id
const upUnlocked = u => u.k==="b" ? S.own[u.i]>=u.need : u.k==="c" ? S.clicks>=u.need : S.best>=u.need*DAY;

/* ---------- 5. ACHIEVEMENTS ----------
   A(category, id, name, description, test). Add a line to add an achievement.
   The LAST one ("100%") needs every other achievement, so it means the game is maxed. */
const ACH = [], ACHID = {}, LINES = [];
/* A(category, id, name, description, test, options) adds one achievement.
   options: nw:1 = added in the achievements update (worth ACH_NEW_BONUS instead of +1%), sec:1 = secret (shows ??? until every visible one is owned),
            prog:()=>[have,goal] = progress shown in the progress window.
   L(...) adds a whole LINE: one number (val) with several tiers. The progress window draws a bar per line. */
const A = (cat,id,name,d,f,o) => { const a = Object.assign({cat,id,name,d,f}, o);  ACH.push(a); ACHID[id] = a; return a; };
const L = (cat,key,title,ic,val,fmt,tiers) => { const ln = {cat,key,title,ic,val,fmt:fmt||nf,tiers:[]}; LINES.push(ln);
  tiers.forEach(t => { const a = A(cat,t.id,t.name,t.d,()=>val()>=t.n,Object.assign({line:ln,n:t.n},t.o)); ln.tiers.push(a); }); return ln; };
const days = d => d >= 10 ? Math.floor(d)+"d" : (Math.floor(d*10)/10)+"d", hrs = s => s >= 36000 ? Math.floor(s/3600)+"h" : (Math.floor(s/360)/10)+"h", mins = s => s >= 3600 ? hrs(s) : Math.floor(s/60)+"m";
const NW = {nw:1};
PROG.forEach(i=>{ const c = CALLERS[i]; const ln = L("Callers","b"+i,c.name,"",()=>S.own[i],nf,[1,25,50,100].map(n=>({id:"b"+i+"_"+n,n,name:c.name+" ×"+n,d:`Own ${n} ${c.name}${n>1?" at once":""}.`}))); ln.caller = i; });
L("Commitment","earn","Total commitment earned","💰",()=>S.allTot,nf,[1e3,1e5,1e7,1e9,1e11,1e13,1e15,1e18,1e21,1e24,1e27,1e30,1e33].map(n=>({id:"t"+n,n,name:"Earned "+nf(n),d:`Earn ${nf(n)} commitment in total, across all calls.`})));
L("Clicking","click","Hey, looks clicked","👆",()=>S.clicks,nf,[[100],[1e3],[1e4],[1e5],[1e6,NW]].map(([n,o])=>({id:"k"+n,n,o,name:nf(n)+" Hey, looks",d:`Click Hey, look! ${nf(n)} times by hand.`})));
L("Clicking","burst","Fastest clicking","⚡",()=>S.cb,v=>v+" in 10s",[[40,"Warm-Up Fingers"],[60,"Click Storm"],[80,"Carpal Tunnel Speedrun"]].map(([n,nm])=>({id:"cb"+n,n,o:NW,name:nm,d:`Click Hey, look! ${n} times in 10 seconds.`})));
L("Clicking","buys","Purchases made","🛒",()=>S.buys,nf,[[100,"Regular Customer"],[1e3,"Big Spender"],[5e3,"Shopaholic"]].map(([n,nm])=>({id:"by"+n,n,o:NW,name:nm,d:`Buy callers and upgrades ${nf(n)} times (each purchase counts once, even ×100).`})));
L("Call length","len","Longest call","📞",()=>S.best/DAY,days,[1,7,30,100,200,246,365,730,1000,1485].map(n=>({id:"d"+n,n,name:n+"-day call",d:`Keep one in-game call going for ${n} day${n>1?"s":""} without it ending.`})));
L("Call length","ff","Fastest long call","⏩",()=>S.ff,v=>v+"/3",[[1,"Fast Forward","a 7-day call in under 20 minutes of play"],[2,"Time Warp","a 30-day call in under an hour of play"],[3,"Speed of Light","a 100-day call in under 3 hours of play"]].map(([n,nm,w])=>({id:"ff"+n,n,o:NW,name:nm,d:`Reach ${w}.`})));
L("Call length","cc","Close calls survived","📶",()=>S.cc,nf,[[1,"Close Call"],[5,"Cat With Nine Lives"],[25,"Unkillable"]].map(([n,nm])=>({id:"cc"+n,n,o:NW,name:nm,d:`Let the connection fall below 5% and then recover to 50% without the call ending (${n}×).`})));
L("Upgrades","upg","Upgrades owned","⬆️",()=>S.up.length,v=>v+"/"+UP.length,[25,50,75,100].map(p=>({id:"up"+p,n:Math.ceil(UP.length*p/100),name:p+"% of upgrades",d:`Own ${p}% of all ${UP.length} upgrades.`})));
L("Legacy","nodes","Legacy tree nodes","🕸️",()=>Object.keys(S.tree).length,v=>v+"/"+LEG_NODES.length,[10,25,50,LEG_BASE_COUNT,LEG_NODES.length].map(n=>({id:"tn"+n,n,name:n===LEG_NODES.length?"Beyond the web":n===LEG_BASE_COUNT?"The whole web":n+" tree nodes",d:`Own ${n===LEG_NODES.length?"every single one of the "+n+" nodes, even the far reaches":n===LEG_BASE_COUNT?"all "+n+" nodes of the original web":n+" nodes"} in the Legacy tree.`})));
L("Legacy","lp","Legacy earned","✨",()=>S.leg,nf,[1,10,25,50,100,250].map(n=>({id:"lp"+n,n,name:n+" Legacy",d:`Earn ${n} Legacy point${n>1?"s":""} in total.`})));
L("Legacy","np","New calls started","🌙",()=>S.resets,nf,[1,5,25].map(n=>({id:"p"+n,n,name:"New call ×"+n,d:`Start a new call at midnight ${n} time${n>1?"s":""} using Legacy.`})));
L("Story","reels","Reels unlocked","🎬",()=>S.st-1,nf,[10,25,50,SEG.length].map(n=>({id:"v"+n,n,name:n+" reels",d:`Unlock ${n} video reels by lasting longer on the call.`})));
[1,2,3].forEach(n=>A("Story","done"+n,"Finished BAC "+n,`Unlock every reel of BAC ${n}.`,()=>S.done.includes(n)));
L("Story","ev","Story events won","🎭",evCount,v=>v+"/"+STORY_EVENTS.length,[1,4,STORY_EVENTS.length].map(n=>({id:"ev"+n,n,name:n+" story events",d:`Win ${n} mini story event${n>1?"s":""}${n===STORY_EVENTS.length?" (all of them)":""}.`})));
L("Bosses","boss","Timrek defeated",TIMF,()=>S.bossW,nf,[[1],[3],[7],[15],[30,NW]].map(([n,o])=>({id:"w"+n,n,o,name:"Timrek defeated ×"+n,d:`Beat Timrek the Terrible in ${n} boss fight${n>1?"s":""} by mashing Hey, look!`})));
L("Bagels","gold","Golden bagels clicked","🥯",()=>S.gold,nf,[[1],[7],[27],[77],[277],[777,NW]].map(([n,o])=>({id:"g"+n,n,o,name:n+" golden bagels",d:`Click ${n} golden bagel${n>1?"s":""}.`})));
L("Bagels","wrath","Counterfeit bagels clicked","🙃",()=>S.wr,nf,[[1,"Fooled Once"],[10,"Fooled Ten Times"],[25,"Counterfeit Collector"]].map(([n,nm])=>({id:"wr"+n,n,o:NW,name:nm,d:`Click ${n} counterfeit bagel${n>1?"s":""} (the ones that look slightly off).`})));
A("Bagels","bl1","Blessed Counterfeit","Click a counterfeit bagel that turns out to be secretly blessed.",()=>S.blessed>=1);
L("Bagels","winter","Times frozen","❄️",()=>S.winters,nf,[[1,"Winter Is Coming","Get frozen by a winter bagel.",0],[5,"Winter Regular","Be frozen by winter 5 times.",0],[10,"Cold Blooded","Be frozen by winter 10 times.",1],[25,"Permafrost","Be frozen by winter 25 times.",1]].map(([n,nm,d,nw])=>({id:"wn"+n,n,o:nw?NW:undefined,name:nm,d})));
A("Bagels","fth","Flash Freeze","Get frozen by a winter bagel and thaw out within a minute.",()=>S.fth>=1);
L("Bagels","freeze","Longest freeze","🧊",()=>S.wlong,mins,[[1200,"wl20","Long Winter","Stay frozen for 20 minutes in a row."],[3600,"wl60","Endless Winter","Stay frozen for a full hour in a row."]].map(([n,id,nm,d])=>({id,n,name:nm,d})));
L("RNGdle","rolls","RNGdle rolls","🎲",()=>S.rng.rolls,nf,[1,10,30,100].map(n=>({id:"rr"+n,n,name:n+" RNGdle rolls",d:`Make ${n} RNGdle roll${n>1?"s":""}.`})));
L("RNGdle","badges","RNGdle badges","🏅",()=>Object.keys(S.rng.badges).length,v=>v+"/"+RNG_BADGES.length,[1,5,10,RNG_BADGES.length].map(n=>({id:"rb"+n,n,name:n+" badges",d:`Earn ${n} different RNGdle badge${n>1?"s":""}${n===RNG_BADGES.length?" (all of them)":""}.`})));
A("RNGdle","rl","Legendary Roll","Roll a Legendary number.",()=>S.rng.best>=4);
L("RNGdle","streak","RNGdle streak","🔥",()=>S.rng.streak,v=>v+" days",[[7,"rs7","Week-Long Streak",0],[14,"rs14","Fortnight Of Fate",1],[30,"rs30","Month Of Maybes",1]].map(([n,id,nm,nw])=>({id,n,o:nw?NW:undefined,name:nm,d:`Roll RNGdle ${n} days in a row.`})));
L("Time","play","Active time","⏱️",()=>S.play,hrs,[[3600,"An Hour In"],[36000,"Ten Hours Deep"],[86400,"A Full Day"],[360000,"Hundred Hour Club"]].map(([n,nm])=>({id:"pl"+n,n,o:NW,name:nm,d:`Play for ${hrs(n)} in total (only counts while you are really playing: it pauses after 10 minutes with no tap or key).`})));
const seenN = keys => keys.filter(k=>S.seen[k]).length;
A("Little things","hello","Hello?","Click Hey, look! for the very first time.",()=>S.clicks>=1,{nw:1});
A("Little things","full","Full House","Own at least one of every caller at the same time.",()=>S.own.every(n=>n>0),{nw:1,prog:()=>[S.own.filter(n=>n>0).length,CALLERS.length]});
A("Little things","zen","Hands Off","Don’t touch anything for 7 minutes, and keep the call alive.",()=>S.zen>=1,{nw:1});
A("Little things","hoard","Dragon Hoard","Hold 1T commitment in the bank at once.",()=>S.commit>=1e12,{nw:1,prog:()=>[S.commit,1e12]});
A("Little things","nest","Nest Egg","Have 10 unspent Legacy points.",()=>legFree()>=10,{nw:1,prog:()=>[legFree(),10]});
A("Little things","spend","Spendthrift","Own 5 or more tree nodes and spend every last Legacy point.",()=>Object.keys(S.tree).length>=5&&legFree()===0,{nw:1});
A("Little things","revive","Back From The Dead","Get saved by the Unending Call just as the call was ending.",()=>S.revN>=1,{nw:1});
A("Little things","qd","Quick Draw","Beat Timrek by clicking an average of 7 times a second or more.",()=>S.qd>=1,{nw:1});
A("Little things","tabs","Window Shopper","Open every tab: Callers, Legacy, RNGdle, Achievements and Reels.",()=>seenN(["shop","leg","val","ach","reels"])>=5,{nw:1,prog:()=>[seenN(["shop","leg","val","ach","reels"]),5]});
A("Little things","nosy","Nosy Neighbor","Open Stats, the Legacy web, achievement progress, the leaderboards and your account.",()=>seenN(["stats","web","achp","lb","acct"])>=5,{nw:1,prog:()=>[seenN(["stats","web","achp","lb","acct"]),5]});
A("Little things","both","Both Sides Now","Play in both light mode and dark mode.",()=>S.thm===3,{nw:1,prog:()=>[(S.thm&1?1:0)+(S.thm&2?1:0),2]});
A("Little things","login","Making It Official","Log in so your save and name are on the leaderboards.",()=>!!S.seen.login,{nw:1});
L("Interruptions","ivw","Interruptions won","📞",ivWins,nf,[[1,"Excuse Me, Quick Interruption"],[5,"Regularly Interrupted"],[15,"Professional Interruptee"],[40,"Hold, Please"]].map(([n,nm])=>({id:"ivw"+n,n,o:NW,name:nm,d:`Win ${n} interruption${n>1?"s":""}.`})));
A("Interruptions","ivall","Seen It All","Win every kind of interruption at least once.",()=>INTERRUPTS.every(d=>ivWon(d.id)),{nw:1,prog:()=>[INTERRUPTS.filter(d=>ivWon(d.id)).length,INTERRUPTS.length]});
A("Interruptions","ivrol","Turtle Tally","Count every Mortimer correctly at roll call.",()=>ivWon("roll"),NW);
A("Interruptions","ivclr","Crystal Clear","Tune a caller back in with at least 15 seconds to spare.",()=>S.ivX.clr>=1,NW);
A("Interruptions","ivfp","Frame Perfect","Stop the countdown within 0.03 seconds of zero.",()=>S.ivX.fp>=1,NW);
A("Interruptions","ivinb","Inbox Zero","Clear all 10 notifications.",()=>S.ivX.inb>=1,NW);
A("Interruptions","ivcor","Corner!","Click the bouncing Hey, look! right as it hits the corner.",()=>S.ivX.cor>=1,NW);
A("Interruptions","ivpop","Have You Tried Restarting?","Close every pop-up before Jakob’s tech support gets to them.",()=>ivWon("pop"),NW);
A("Interruptions","ivzz","Zzzzz","Let Allan sleep through the whole thing.",()=>ivWon("afk"),NW);
A("Interruptions","ivcat","Pspspsps","Find Peter’s cat in under 8 seconds.",()=>S.ivX.cat>=1,NW);
A("Interruptions","ivrev","Reverse Psychology","Read Timrek’s terms and press the right button.",()=>ivWon("tos"),NW);
const SEC = {nw:1,sec:1};
A("Secrets","owl","Night Owl","Be on the call between 2 and 5 in the morning.",()=>S.sd.owl>=1,SEC);
A("Secrets","mid","Midnight Call","Be on the call right as the clock strikes midnight.",()=>S.sd.mid>=1,SEC);
A("Secrets","lc","Down To The Last Cent","Buy a caller that costs at least 1K and leaves you with almost nothing: less than 1 commitment, or less than a quarter of a second of your income.",()=>S.lc>=1,SEC);
A("Secrets","l7","Lucky Clicker","Click Hey, look! 777 times.",()=>S.clicks>=777,SEC);
A("Secrets","ivpine","Actually Read It","Find the pineapple clause hidden in Timrek’s terms of service.",()=>S.ivX.pine>=1,SEC);
A("Secrets","ivvir","Not A Virus","Click the very suspicious download button in the pop-ups.",()=>S.ivX.vir>=1,SEC);
A("Secrets","ivwake","Rude Awakening","Wake Allan up three times.",()=>S.ivX.wake>=3,SEC);
A("Secrets","ivghost","Ghosted","Ignore three interruptions until they give up.",()=>S.ivX.ghost>=3,SEC);
A("Secrets","ivpix","Pixel Perfect","Hit the screensaver corner dead centre.",()=>S.ivX.pix>=1,SEC);
A("Secrets","ivmort","Mortimer Overload","Count a roll call with 7 or more Mortimers in it.",()=>S.ivX.mort>=1,SEC);
L("Real call","real","Real call length","📅",()=>realDays(),days,REAL_MILESTONES.map(([d,l])=>({id:"real"+d,n:d,name:"Real call: "+l,d:`Our real Discord call reaches ${l}.`})));
A("Real call","meta","Back And Committed","Earn EVERY other achievement. The game is maxed out.",()=>ACH.every(a=>a.id==="meta"||S.ach.includes(a.id)));
/* ---- added Dec 2026: Arcade achievements and easy first-hour goals ---- */
const NB = {nw:1};   // the easy early goals: worth the small +0.2% like every newer achievement
const medalsTot = () => MINIGAMES.reduce((a,g) => a + (S.gM[g.id] === undefined ? 0 : S.gM[g.id]+1), 0);
const platTot = () => MINIGAMES.filter(g => S.gM[g.id] === 3).length;
const goldTot = () => MINIGAMES.filter(g => S.gM[g.id] >= 2).length;     // Gold or Platinum
L("Minigames","gwon","Minigames beaten","🕹️",gCount,nf,[[1,"mw1","Player One"],[5,"mw5","Arcade Regular"],[10,"mw10","Cabinet Collector"],[15,"mw15","Joystick Jockey"],[MINIGAMES.length,"mwall","Arcade Legend"]].map(([n,id,nm])=>({id,n,o:NW,name:nm,d:n===MINIGAMES.length?"Beat every minigame (Bronze or better).":`Beat ${n} minigame${n>1?"s":""} (Bronze or better).`})));
L("Minigames","medals","Medals earned","🏅",medalsTot,nf,[[5,"md5","Pocket Change"],[15,"md15","Shelf Space"],[40,"md40","Trophy Case"],[60,"md60","Medal Hoarder"]].map(([n,id,nm])=>({id,n,o:NW,name:nm,d:`Collect ${n} medals across all minigames (each game’s Bronze, Silver, Gold and Platinum count).`})));
L("Minigames","plat","Platinum medals","💎",platTot,nf,[[1,"pt1","Stumberrr Guaranteed"],[5,"pt5","Platinum Habit"],[15,"pt15","Platinum Plated"],[MINIGAMES.length,"ptall","The Perfect Cabinet"]].map(([n,id,nm])=>({id,n,o:NW,name:nm,d:n===MINIGAMES.length?"Earn a Platinum medal in every single minigame.":`Earn a Platinum medal in ${n} different minigame${n>1?"s":""}.`})));
L("Minigames","gold","Gold medals or better","🥇",goldTot,nf,[[3,"gd3","Going for Gold"],[9,"gd9","Golden Arcade"],[MINIGAMES.length,"gdall","Gold Standard"]].map(([n,id,nm])=>({id,n,o:NW,name:nm,d:n===MINIGAMES.length?"Earn at least a Gold medal in every minigame.":`Earn a Gold (or Platinum) medal in ${n} different minigames.`})));
L("Time","daily","Daily bonuses claimed","🎁",()=>S.dc||0,nf,[[1,"dc1","Day One"],[7,"dc7","Week One"],[14,"dc14","Fortnight Regular"],[30,"dc30","Monthly Subscriber"],[60,"dc60","Two Months Strong"]].map(([n,id,nm])=>({id,n,o:NW,name:nm,d:`Claim the daily bonus on ${n} different day${n>1?"s":""} (they don’t have to be in a row).`})));
L("Social","gifts","Daily gifts sent","🎁",()=>S.gs||0,nf,[[1,"gs1","Thoughtful"],[5,"gs5","Generous"],[25,"gs25","Santa"]].map(([n,id,nm])=>({id,n,o:NW,name:nm,d:`Send ${n} daily gift${n>1?"s":""} to friends.`})));
L("Social","chal","Friend challenges won","⚔️",()=>S.cw||0,nf,[[1,"cw1","First Blood"],[5,"cw5","Rival"],[15,"cw15","Nemesis"]].map(([n,id,nm])=>({id,n,o:NW,name:nm,d:`Win ${n} friend challenge${n>1?"s":""}.`})));
A("Time","still10","Still Here","Play for 10 minutes.",()=>S.play>=600,NB);
A("Time","settle30","Settling In","Play for 30 minutes.",()=>S.play>=1800,NB);
A("Story","reel1","Roll Tape","Unlock your first video reel.",()=>S.st>=2,NB);
A("Story","reel5","High Five","Unlock 5 video reels.",()=>S.st>=6,NB);
A("Little things","holdp","Hold, Please","Press the pause button.",()=>S.hp>=1,NW);
A("Little things","lurk1","Out Of Office","Turn on Lurk Mode.",()=>S.lk>=1,NW);
const CD = () => S.cds || {k:0,f:0,l:0,fc:0,fr:0,p:0,tr:0};
A("Cards","cpk1","First Pull","Open your first BAC card pack.",()=>CD().p>=1,NW);
A("Cards","cpk10","Pack Rat","Open 10 BAC card packs.",()=>CD().p>=10,NW);
A("Cards","cpk50","Pack Mule","Open 50 BAC card packs.",()=>CD().p>=50,NW);
A("Cards","cc10","Starter Deck","Collect 10 different BAC cards.",()=>CD().k>=10,NW);
A("Cards","cc26","Quarter Binder","Collect 26 different BAC cards.",()=>CD().k>=26,NW);
A("Cards","cc52","Half The Binder","Collect 52 different BAC cards.",()=>CD().k>=52,NW);
A("Cards","cc104","Full Binder","Collect every BAC card.",()=>CD().k>=CALLERS.length*4,NW);
A("Cards","clg1","Hold The Line","Pull a Legendary BAC card.",()=>CD().l>=1,NW);
A("Cards","cfo1","Shiny!","Pull a foil BAC card.",()=>CD().f>=1,NW);
A("Cards","cfo10","Holo Collector","Collect 10 different foil BAC cards.",()=>CD().f>=10,NW);
A("Cards","cset1","Full Roster","Collect all four tiers of one caller.",()=>CD().fc>=1,NW);
A("Cards","cset10","Casting Call","Complete the card set of 10 callers.",()=>CD().fc>=10,NW);
A("Cards","crar1","All Of A Kind","Collect every caller in one rarity.",()=>CD().fr>=1,NW);
A("Cards","ctr1","Fair Trade","Complete a BAC card trade with a friend.",()=>CD().tr>=1,NW);
A("Cards","ctr10","Deal Maker","Complete 10 BAC card trades.",()=>CD().tr>=10,NW);
/* Income from achievements: the original ones stay +1% each so nobody loses income; the ones from the achievements update give ACH_NEW_BONUS each. */
let achKey = "", achOld = 0, achNew = 0;
function achBoost(){ const k = S.ach.length + "|" + S.ach[S.ach.length-1]; if (k !== achKey) { achKey = k; achOld = achNew = 0; S.ach.forEach(id => { const a = ACHID[id]; a && a.nw ? achNew++ : achOld++; }); }
  const b = fx("achb"); return achOld*(.01+b) + achNew*(ACH_NEW_BONUS + b*ACH_NEW_BONUS/.01); }
/* Secrets stay hidden until every visible achievement (except the final 100% one) is owned; then their hints appear so a completionist can finish them. */
const secretsOpen = () => ACH.every(a => a.sec || a.id === "meta" || S.ach.includes(a.id));
const see = k => { if (!S.seen[k]) { S.seen[k] = 1; checkAch(); } };   // remember that the player opened something (for the little-things achievements)
function checkAch(){ let first=null; ACH.forEach(a=>{ if(!S.ach.includes(a.id)&&a.f()){ S.ach.push(a.id); first=first||a; } }); if(first) toast("🏆 "+first.name+": "+first.d); }

/* ---------- 6. AUTOCLICKER DETECTION ----------
   The detector itself lives in call/js/botcheck.js (pure code, tested separately). It only reacts to things no human can do
   (perfect metronome timing, 15 minutes without a pause, 25+ clicks a second for 15 seconds, scripted clicks), so fast
   clickers, drag clickers, trackpads and phones are never flagged. Every flagged run gets a WARNING first. */
const botDet = BotCheck.create({coarse: (() => { const t0 = Date.now(); let a = performance.now(), b = a; while (b === a && Date.now()-t0 < 20) b = performance.now(); return b === a || b-a >= 4; })()});
function botCheck(e){          // returns "ok" | "ignore" | "warn" | "bot" (plus .first on the warning that starts a run)
  return botDet.click({t: e.timeStamp, trusted: e.isTrusted, detail: e.detail});
}
let runT0 = 0, lastClickT = -1e9;                          // start of the current unbroken streak of clicks (no pause over 1 s)
let cw = [];                                                   // timestamps of recent clicks (for the best-in-10-seconds counter)
function heyClick(e){
  const bc = botCheck(e), v = bc.v; if (v === "ignore") return;
  const g = clickV(); const nt = e.timeStamp; if (nt - lastClickT > 1000) runT0 = nt; lastClickT = nt;
  const clean = v === "ok" && nt - runT0 < CH_MARATHON_MS;   // clicks that look suspicious (flagged run, or 3+ minutes of clicking with no pause at all) still earn, but do not count for friend challenges or keep play time running
  if (clean) lastIn = Date.now(); else if (v !== "bot") S.sc = (S.sc || 0) + 1;
  if (v === "bot") {                                    // caught: REMOVE commitment instead
    S.bots++; const loss = Math.min(S.commit, g*3 + S.commit*.003); S.commit -= loss; fl(e,"-"+nf(loss),"var(--bad)");
    if (botN++ % 6 === 0) { const l = BOT_LINES[Math.random()*BOT_LINES.length|0]; say(l,"🤖"); toast(l); }
    botShow(); ui(); return;
  }
  if (v === "warn" && bc.first) { const m = "⚠ Those clicks look like an autoclicker. If that isn’t you, just pause for a few seconds. If it is, clicks will start costing commitment!"; say(m,"⚠"); toast(m); }
  act();
  if (boss) { boss.hp--; showBoss(); if (boss.hp <= 0) winBoss(); }
  const crit = fx("crit") > 0 && Math.random() < fx("crit"), gc = crit ? g*10 : g; pay(gc); S.clicks++; addStab(CLICK_HEAL + fx("heal")); fl(e,(crit ? "💥 +" : "+")+nf(gc), crit ? "var(--warn)" : undefined);
  cw.push(e.timeStamp); while (cw[0] < e.timeStamp - 1e4) cw.shift(); if (cw.length > S.cb) S.cb = cw.length;
  ui();
}

/* ---------- 7. BUYING ---------- */
function buyCaller(i){ if (!CALLERS[i]) return; const q = bq(), c = costN(i, q); if (!(S.commit >= c)) return; const firstOne = S.own[i] === 0; S.commit -= c; S.own[i] += q; S.buys++; if (firstOne && CALLERS[i].name === "Mortimer") Aud.bonus("danse",50,"climax"); if (c >= 1e3 && S.commit < Math.max(1, cps()*.25)) S.lc = 1; act(); recompute(); say(CALLERS[i].desc, CALLERS[i].tag.length>1?CALLERS[i].tag:"🎙️"); tiles(); ui(); }
function buyUpgrade(id){ const u = UPM[id]; if (!u || S.up.includes(id) || !(S.commit >= u.cost)) return; S.commit -= u.cost; S.up.push(id); S.buys++; act(); recompute(); ui(); }
function buyNode(id){ const n = LEG_BY_ID[id]; if (!n || !treeOK(id) || legFree() < n.cost) return false; S.tree[id] = 1; act(); recompute(); save(); checkAch(); return true; }
function respecTree(){ if (S.respec || !Object.keys(S.tree).length) return false; S.tree = {}; S.respec = 1; recompute(); save(); ui(); return true; }   // one free refund per call

/* ---------- 8. RANDOM EVENTS ---------- */
function spawnEv(){ const e = EVENTS[Math.random()*EVENTS.length|0]; ev = {id:e.id,e,t:10}; nextEv = 40 + Math.random()*50; showEv(); }
function resolveEv(ok){
  const e = ev.e; ev = null; $("ev").hidden = true; Fx.hide(); if (ok) act();
  if (e.id==="crash") { if (ok) say("Blocks: I’m back. My PC crashed mid-stream.","🎮"); else { addStab(-30); say("Blocks’ PC stayed crashed.","💥"); } }
  if (e.id==="tim")   { if (ok) say("Timrek: Oh, that is just so funny.",TIMF); else { addStab(-20); S.commit *= .9; say("Timrek: I’ll be taking the position of BAC’s new host.",TIMF); } }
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
  const daily = kind === "gold" && typeof ktcaDailyBagel === "function" && ktcaDailyBagel();   // today's golden bagel for the BAC Stamp Book (call/js/cross.js): just for show
  g.className = "gold " + kind + (daily ? " daily" : ""); g.setAttribute("aria-label", daily ? "Today’s golden bagel" : kind==="ice"?"Winter bagel":"Golden bagel");
  g.innerHTML = (kind==="ice"?"❄️":"🥯") + `<img src="${bagelSrc(file)}" alt="" decoding="async" onload="this.parentNode.classList.add('hi')" onerror="imgFb(this)">` + (daily ? '<span class="dtag" aria-hidden="true">📮</span>' : "");
  g.style.cssText = `left:${10+Math.random()*75}%;top:${20+Math.random()*55}%`;
  g.onclick = () => { const r = g.getBoundingClientRect(); g.remove(); act(); bagelEffect(kind, blessed); ui(); if (daily && typeof ktcaFoundBagel === "function") ktcaFoundBagel({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); };
  document.body.appendChild(g); setTimeout(()=>g.remove(), (GOLD_SECONDS + fx("gbd"))*1000);
}
function bagelEffect(kind, blessed){
  const n = Date.now(), r = Math.random();
  if (kind === "ice") { S.frost = 1; S.frostT = 0; S.winters++; frostAcc = 0; toast("❄️ Winter is coming…"); return; }
  S.gold++; if (kind === "wrath") S.wr++;
  if (kind === "wrath" && blessed) {                       // looks exactly like a counterfeit bagel, but it is the best one in the game
    S.blessed++; addStab(100); buffs.fr = n+9e4; buffs.cl = n+3e4; S.secs += DAY; S.best = Math.max(S.best, S.secs);
    const x = (Math.min(cps()*3600, S.commit*.5)+1e3)*(1+fx("lucky")); pay(x);
    Aud.bonus("fire",45,"final");
    toast(`🌟 It was BLESSED! Full connection, +1 call day, Income x${7+fx("frz")} for 90s, Hey, look! x777 for 30s, +${nf(x)} commitment`);
  }
  else if (kind === "wrath") { addStab(-20); S.commit *= .95; toast("Timrek’s counterfeit bagel! -20 stability."); Aud.bonus("crisis",18); }
  else if (r < .35) { buffs.fr = n+3e4+fx("frzt")*1e3; toast(`Frenzy! Income x${7+fx("frz")} for ${30+fx("frzt")}s`); Aud.bonus("fire",30,"chorus"); }
  else if (r < .6) { const x = (Math.min(cps()*900, S.commit*.15)+13)*(1+fx("lucky")); pay(x); toast("Lucky! +"+nf(x)+" commitment"); Aud.bonus("cheer",12); }
  else if (r < .8) { buffs.cl = n+1e4; toast("Click frenzy! Hey, look! x777 for 10s"); Aud.bonus("monk",20,"hot"); }
  else { buffs.ts = n + (SURGE_SECS + fx("frzt"))*1e3; addStab(SURGE_STAB); toast(`⏩ Time surge! The call runs ${SURGE_X}x faster for ${SURGE_SECS + fx("frzt")}s and the connection steadies`); Aud.bonus("fire",SURGE_SECS,"hot"); }
}
function thaw(){ if (S.frostT < 60) S.fth = 1; S.frost = 0; S.wlong = Math.max(S.wlong, S.frostT); toast("🌤️ The ice begins to crack…"); }   // hidden dice roll decides WHEN this happens

/* ---------- 10. RNGdle ---------- */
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
    S.run++; S.secs = 0; S.runPlay = 0; S.runRT = 0; S.runStart = Date.now(); S.commit *= Math.max(0, Math.min(1, .5 + fx("kept"))); S.rv = 0; stab = 100; ended = false; ev = null; $("ev").hidden = true; act();
    say("We started a new call on New Year’s. We can only go up from here."); save(); ui(); });
}
function ascend(){                                        // "New call at midnight": the Legacy prestige
  if (typeof ivAbort === "function") ivAbort(); S.run++;
  S.leg += legGain(); S.resets++; S.rs = S.st; S.respec = 0; S.rv = 0; S.secs = 0; S.runPlay = 0; S.runRT = 0; S.runStart = Date.now();
  S.own = CALLERS.map(()=>0); S.up = []; S.tot = 0; recompute(); S.commit = fx("start"); stab = 100; act();
  tiles(); say("A new call at midnight. Our legacy grows."); (Math.random() < .6 ? Aud.bonus("fire",60,"intro") : Aud.bonus("sky",30)); save(); checkAch(); ui();
}
function wipeEverything(){ blockSave = true; try { localStorage.removeItem(SAVE_KEY); } catch(e){} location.reload(); }

/* ---------- 12. THE MAIN LOOP (runs once a second) ---------- */
let lowSeen = false;
const FFT = [[7,1200],[30,3600],[100,10800]];            // [call days, real seconds of play] for the Fast Forward line
function specials(now){                                   // clock-based achievements; only count while the tab is in front
  FFT.forEach(([d,t],i) => { if (S.secs >= d*DAY && (S.runRT === undefined ? S.runPlay : S.runRT) <= t && S.ff < i+1) S.ff = i+1; });
  if (!frozen() && (now - lastAct) >= 42e4) S.zen = 1;
  if (document.hidden) return;
  const d = new Date(), h = d.getHours();
  if (h >= 2 && h < 5) S.sd.owl = 1;
  if (h === 0 && d.getMinutes() < 5) S.sd.mid = 1;
}
function creditCallers(dt){                               // adds each caller's share of this second's passive income to its lifetime total
  const g = glob(); for (let i = 0; i < S.own.length; i++) if (S.own[i]) S.ce[i] += S.own[i]*CPS[i]*2**TIER[i]*g*dt;
}
const drainRate = () => Math.min(DRAIN_MAX, DRAIN_BASE + DRAIN_PER_DAY*(S.secs/DAY)) * Math.max(.15, 1+fx("drain")) * (mgOpen ? MG_DRAIN_MULT * Math.max(.2, 1 + fx("mgs")) : 1);   // stability lost per second right now
/* WARNING while you are busy in a game: a minigame or the Friends window can hide the connection bar, so a banner tells you when the call is about to end */
let gwEl = null, gwOn = false;
function callWarn() {
  const fr = document.getElementById("frp"), busy = !!mgOpen || !!(fr && fr.classList.contains("show")), left = stab / Math.max(1e-6, drainRate());
  const on = busy && !frozen() && !ended && !cutOn && (left <= 90 || stab < 25);
  if (!on) { if (gwOn && gwEl) gwEl.classList.remove("show"); gwOn = false; return; }
  if (!gwEl) { gwEl = document.createElement("div"); gwEl.id = "gwarn"; gwEl.setAttribute("role", "alert"); document.body.appendChild(gwEl); }
  gwEl.className = "show" + (left <= 90 ? " hot" : "");
  gwEl.textContent = left <= 90 ? `⚠️ Your call is about to end! About ${Math.max(1, Math.ceil(left))}s left. Tap Hey, look! to hold it.` : `📶 Your connection is getting low (${Math.round(stab)}%). Tap Hey, look! to heal it.`;
  if (!gwOn) { gwOn = true; try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch (e) {} }
}
function tick(){
  const now = Date.now(), dt = Math.min(5, (now-lastTick)/1e3); lastTick = now;
  if (paused || (document.hidden && SET.pauseHidden)) { lastAct += dt*1e3; return; }   // paused by the player, or the tab is in the background (setting)
  if (cutOn || ended || pickOpen || document.querySelector("#ntcm.show, #newsm.show, #dailym.show")) { lastAct += dt*1e3; return; }       // video / popup open: the game is paused (also while a suggestion notice, What's new or the daily bonus box is open, so clicking through them can never cost you the call)
  if (SET.lurk) {                                                       // LURK MODE: the call is on hold. No stability drain, the call clock stands still, no events, bosses, bagels or minigames.
    lastAct = now;                                                      // clicking and buying still work, and it never counts toward "Hands Off". Income is LURK_MULT of normal.
    if (now - lastIn < IDLE_PLAY_MS) { pay(cps()*dt); creditCallers(dt); }   // passive income keeps trickling in, but ONLY while you are around (a tap, click or key in the last 10 minutes): leave it overnight and it stops
    specials(now); Aud.auto(); checkAch(); ui();
    if (now - lastSave > 5e3) { lastSave = now; save(); } return;
  }
  if (!document.hidden) S.runRT = (S.runRT || 0) + dt;               // the real time this call has been running (not gated on input): the Fast Forward achievements use this one
  if (!document.hidden && now - lastIn < IDLE_PLAY_MS) { S.play += dt; S.runPlay += dt; }               // PLAY TIME only counts while the call is really running: not paused, on the lost-call screen, in a video or popup, or in Lurk Mode (the connection is not at risk in any of those)
  S.secs += speed()*dt; if (S.secs > S.best) S.best = S.secs;
  pay(cps()*dt); creditCallers(dt);
  ivCool(dt);
  if (ivA || (menuOpen() && now - lastIn < IDLE_PLAY_MS)) { specials(now); Aud.auto(); checkAch(); ui(); if (now - lastSave > 5e3) { lastSave = now; save(); } return; }   // an interruption is running, or you are looking at a menu (and are really there, not away for 10+ minutes): the connection holds steady and nothing else pops up, but you keep playing normally
  // --- connection stability ---
  const days = S.secs/DAY;
  if (frozen()) {                                                       // winter: nothing changes, and we secretly roll to thaw
    S.frostT += dt; frostAcc += dt;
    while (frostAcc >= WINTER_ROLL_EVERY) { frostAcc -= WINTER_ROLL_EVERY; if (S.frost && Math.random() < WINTER_THAW_CHANCE) thaw(); }
  } else addStab(-drainRate() * dt);   // the connection always drains; "Hey, look!" clicks heal it
  callWarn();
  if (stab < 5) lowSeen = true; else if (lowSeen && stab >= 50) { lowSeen = false; S.cc++; }
  if (stab <= 0) { if (fx("revive") && (S.rv || 0) < 1 + (fx("rev2") ? 1 : 0)) { S.rv = (S.rv || 0) + 1; S.revN++; stab = 50; toast("📶 The Unending Call revived your connection!"); } else { endCall(); return; } }
  // --- challenges and events ---
  if (bossCd > 0) bossCd -= dt;
  mgQueue(dt);
  if (boss) { boss.t -= dt; if (boss.t <= 0) loseBoss(); else showBoss(); }
  else if (catchC) { catchC.t -= dt; if (catchC.t <= 0) catchFail(); else showCatch(); }
  else if (ev) { ev.t -= dt; if (ev.t <= 0) resolveEv(false); else { const t = $("evt"); if (t) t.style.width = ev.t*10+"%"; } }
  else {
    if (!mgOpen && !menuOpen() && S.st < STORY.length && S.best >= STORY[S.st].at && bossCd <= 0 && stab >= 15) cutOpen(S.st);        // next first-time reel (reels no longer replay for pay after a new call)
    else if (calm()) {
      if (S.evPend.length && bossCd <= 0) startStoryEvent(S.evPend.shift());
      else if (S.gP.length && bossCd <= 0) mgOffer(S.gP.shift());
      else if (bossCd <= 0 && ivReady()) ivBegin();
      else if (S.nbd > 0 && S.best/DAY >= S.nbd) startTimrek();
      else if ((nextEv -= dt) <= 0) spawnEv();
      else if ((nextGold -= dt) <= 0) { nextGold = (70+Math.random()*80)/(1+fx("gbf")); spawnGold(Math.random() < .2*Math.max(0,1+fx("wrath")) ? "wrath" : "gold"); }
      else if (!frozen() && (nextWinter -= dt) <= 0) { nextWinter = WINTER_GAP*(.5+Math.random())/(1+fx("wfreq")); spawnGold("ice"); }
      else if ((nextSfx -= dt) <= 0) { nextSfx = 45+Math.random()*60; Fx.randSfx(); }
    }
  }
  specials(now); Aud.auto(); checkAch(); ui();
  if (now - lastSave > 5e3) { lastSave = now; save(); }
}
