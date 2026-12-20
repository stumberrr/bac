/* ==========================================================================
   story.js  |  VIDEOS, CUTSCENES, BOSSES AND STORY EVENTS
   - STORY: the list of reels (built from SEG in config.js)
   - cutOpen(): fullscreen video player (unskippable the first time)
   - Fx: little corner clips and sound effects for random events
   - bosses / challenges: Timrek the Terrible and the mini story events
   - the opening trailer
   ========================================================================== */
const vsrc = n => `media/BAC${n}.mp4`;                 // where the videos live
const avail = {}; let vchecked = false;                 // which video files were found
const fmtT = s => Math.floor(s/60)+":"+pad2(s%60);

/* ---------- The reel list ----------
   Reel i unlocks when your BEST call reaches (0.5 + 0.33*i + 0.006*i^2.6) days:
   close together early on, much further apart later. Change the numbers to re-pace. */
const REEL_DAYS = i => 0.5 + 0.33*i + 0.006*i**2.6;
const STORY = [{at:0,t:"Prologue",txt:PROLOGUE}].concat(SEG.map((s,i)=>({at:Math.round(REEL_DAYS(i)*DAY),v:s[0],c:[s[1],s[2]],t:s[3],n:i+1})));
const LAST = {}; STORY.forEach((s,i)=>{ if (s.v) LAST[s.v] = i; });                       // index of each video's final reel
const reelCount = n => STORY.filter(s=>s.v===n).length;

/* ---------- Fullscreen cutscene player ----------
   cutOpen(i)            first time: no controls, no skipping, game paused
   cutOpen(i,true)       replay: video controls + Exit button, you can skip around
   cutOpen(0,true,n)     replay the whole of video n                                    */
const cutEl = document.createElement("div"); cutEl.className = "cut";
cutEl.innerHTML = '<video id="cv" playsinline webkit-playsinline disablepictureinpicture disableremoteplayback controlslist="nofullscreen noremoteplayback"></video><div class="cbar"><span id="ct"></span><label id="cvl">🔊 <input id="cvol" type="range" min="0" max="100"></label><button id="ccb" hidden aria-label="Subtitles">CC</button><button id="cx" hidden>✕ Exit</button></div><div class="cm" id="cm"></div>';
document.body.appendChild(cutEl);
const cv = $("cv"); let cutT; $("cvol").value = S.cvol;
$("cvol").oninput = e => { S.cvol = +e.target.value; cv.volume = VOL.reel(); Aud.setVol(); };
function cutOpen(i, replay, full){
  Fx.hide(); cutOn = true; cutEl.classList.add("show"); Aud.hold(true); cv.onseeking = null;
  const c = full ? {v:full,c:[0,1e9],t:VIDEO_NAMES[full],n:0} : STORY[i], skip = !!((replay||full) && c.v); let free = false;
  $("ct").textContent = full ? VIDEO_NAMES[full] : c.v ? `BAC ${c.v} · ${c.n}. ${c.t}` : c.t; $("cm").innerHTML = "";
  cutEl.classList.toggle("free", skip); cv.controls = skip; $("cx").hidden = !skip; $("cvl").style.display = skip ? "none" : "";
  const fin = () => {                                                      // runs when the clip ends (or you press Exit)
    if (!cutOn) return; clearInterval(cutT); cv.pause(); cutEl.classList.remove("show","free"); cv.controls = false; cutOn = false; Aud.hold(false);
    if (!replay) { S.st = Math.max(S.st, i+1); S.rs = S.st; queueStoryEvents(c.t); if (c.t === BOSS_REEL && !S.bossW && !S.nbd) startTimrek(); checkDone(); save(); }
    renderStory(); };
  $("cx").onclick = fin;
  if (!c.v) { cv.style.display = "none"; $("cm").innerHTML = `<p>${c.txt}</p><button class="big" id="cc">Continue</button>`; $("cc").onclick = fin; return; }
  cv.style.display = "block"; cv.volume = VOL.reel(); cv.src = vsrc(c.v); if (typeof capsLoad === "function") capsLoad(c.v);
  cv.onloadedmetadata = () => { cv.currentTime = c.c[0]; setTimeout(()=>{ cv.onseeking = () => { if (skip) free = true; }; },400);
    cv.play().catch(()=>{ $("cm").innerHTML = '<button class="big" id="cc">▶ Play</button>'; $("cc").onclick = () => { $("cm").innerHTML = ""; cv.play(); }; }); };
  cv.onerror = () => { $("cm").innerHTML = `<p>Video not found. Put BAC${c.v}.mp4 in the media folder.</p><button class="big" id="cc">Continue</button>`; $("cc").onclick = fin; };
  clearInterval(cutT); cutT = setInterval(()=>{ if (cv.ended || (!free && cv.currentTime >= c.c[1]-.05)) fin(); }, 100);
}

/* ---------- Finishing a video: celebration + full-video rewatch ---------- */
function checkDone(silent){ [1,2,3].forEach(n=>{ if (S.st > LAST[n] && !S.done.includes(n)) { S.done.push(n); if (!silent) setTimeout(()=>celebrate(n),400); } }); }
function celebrate(n){
  Aud.bonus("cheer",25);
  for (let k=0;k<70;k++){ const e=document.createElement("i"); e.className="spark"; e.style.cssText=`left:${Math.random()*100}vw;top:-12px;width:10px;height:10px;background:hsl(${Math.random()*360},90%,60%);--x:${(Math.random()-.5)*240}px;--y:${300+Math.random()*600}px;animation-duration:${1.6+Math.random()*1.2}s`; document.body.appendChild(e); setTimeout(()=>e.remove(),3000); }
  modal("🎉","You finished BAC "+n+"!",`Every reel of “${VIDEO_NAMES[n]}” is unlocked.${S.done.length===3?" That’s all three BAC videos!":""} You can now watch the whole video start to finish in the Reels tab.`,"Amazing"); renderStory();
}
function renderStory(){
  let h = ""; [1,2,3].forEach(n=>{
    const first = STORY.findIndex(s=>s.v===n), got = Math.max(0, Math.min(reelCount(n), S.st-first));
    h += `<h3 class="ah">${VIDEO_NAMES[n]} · ${got}/${reelCount(n)} reels</h3>` + (S.done.includes(n) ? `<div class="seg"><span>🎉 Finished! Watch the whole video</span><button data-f="${n}">▶ Full</button></div>` : "");
    STORY.forEach((s,i)=>{ if (s.v !== n) return; const u = i < S.st; h += `<div class="seg"><span>${u ? s.n+". "+s.t : "🔒 day "+Math.ceil(s.at/DAY)}</span>${u?`<button data-r="${i}">▶</button>`:""}</div>`; });
  });
  const nx = STORY[S.st]; $("stl").innerHTML = h + (nx ? `<p class="small">Next reel at ${dur(nx.at)} of call time (${Math.max(0,S.st-1)}/${SEG.length} unlocked).</p>` : "<p class='small'>Every reel unlocked!</p>");
}
$("stl").onclick = e => { const t = e.target; if (cutOn) return; if (t.dataset.f) cutOpen(0,true,+t.dataset.f); else if (t.dataset.r !== undefined) cutOpen(+t.dataset.r,true); };

/* ---------- Corner mini-clips and sound effects ---------- */
const pip = document.createElement("div"); pip.className = "pip"; pip.innerHTML = '<video id="pv" playsinline webkit-playsinline disablepictureinpicture disableremoteplayback controlslist="nofullscreen noremoteplayback"></video>'; document.body.appendChild(pip);
const pv = $("pv"), sx = document.createElement("video"); sx.setAttribute("playsinline",""); sx.disablePictureInPicture = true; let pr = null, sxEnd = 0;
const Fx = {
  clip(n,s,e,o={}){ pr = {s,e,o}; pv.muted = !!o.mute; pv.volume = VOL.reel(); const go = () => { pv.currentTime = s; pv.play().catch(()=>{}); };
    if (pv.dataset.n == n && pv.readyState > 0) go(); else { pv.dataset.n = n; pv.src = vsrc(n); pv.onloadedmetadata = go; }
    pip.classList.add("show"); if (!o.mute) Aud.hold(true); },
  hide(){ pr = null; pv.pause(); pip.classList.remove("show"); sx.pause(); Aud.hold(cutOn); },
  ev(id){ const c = EVENT_CLIPS[id]; if (c) Fx.clip(c[0],c[1],c[2]); },
  sfx(n,s,e){ if (cutOn || pr) return; sxEnd = e; sx.volume = VOL.sfx(); const go = () => { sx.currentTime = s; sx.play().catch(()=>{}); };
    if (sx.dataset.n == n && sx.readyState > 0) go(); else { sx.dataset.n = n; sx.src = vsrc(n); sx.onloadedmetadata = go; } },
  vol(){ cv.volume = VOL.reel(); pv.volume = VOL.reel(); sx.volume = VOL.sfx(); },
  randSfx(){ Fx.sfx(...SFX_CLIPS[Math.random()*SFX_CLIPS.length|0]); },
  frame(){ const ns = [1,2,3].filter(n=>avail[n]); if (!ns.length || Math.random() > .4) return ""; const n = ns[Math.random()*ns.length|0], g = SEG.filter(s=>s[0]===n), s = g[Math.random()*g.length|0];
    return `<video muted playsinline webkit-playsinline disablepictureinpicture disableremoteplayback controlslist="nofullscreen noremoteplayback" preload="metadata" src="${vsrc(n)}#t=${s[1]+3}"></video>`; }
};
pv.ontimeupdate = () => { if (pr && pv.currentTime > pr.e) { if (pr.o.loop) pv.currentTime = pr.s; else Fx.hide(); } };
pv.onerror = () => Fx.hide(); sx.ontimeupdate = () => { if (sx.currentTime > sxEnd) sx.pause(); };

/* ---------- Random event banner ---------- */
function showEv(){ const e = ev.e; $("ev").hidden = false;
  $("ev").innerHTML = `<div class="evb ${e.bad?"bad":""}"><div><b>${e.t}</b><p>${e.d}</p></div><button id="evb">${e.b}</button><div class="t"><i id="evt" style="width:100%"></i></div></div>`;
  $("evb").onclick = () => resolveEv(true); Fx.ev(e.id); }

/* ---------- Challenges: boss fights ("mash") ----------
   startBoss({name, icon, hp, time, main, clip, onWin, onLose}) shows a banner and
   every Hey, look! click removes 1 hp. main:1 plays the boss music.                */
function startBoss(o){ boss = {name:o.name,icon:o.icon,art:o.art,hp:o.hp,max:o.hp,t:o.time,t0:o.time,main:!!o.main,onWin:o.onWin,onLose:o.onLose}; ev = null; $("ev").hidden = false; showBoss();
  if (o.clip) Fx.clip(o.clip[0],o.clip[1],o.clip[2],{loop:1,mute:1}); }
function showBoss(){ $("ev").innerHTML = `<div class="evb bad">${boss.art ? `<i class="evart ${boss.art}"></i>` : ""}<div><b>${boss.art ? "" : boss.icon + " "}${boss.name}</b><p>Mash “Hey, look!” — ${boss.hp} to go · ${Math.ceil(boss.t)}s left</p></div><div class="t"><i style="width:${boss.hp/boss.max*100}%"></i></div></div>`; }
/* Quick Draw = 7+ clicks a second on average. (The fight gets longer with every win, so "a quarter of the time left" would get harder and harder.) */
function winBoss(){ const o = boss; if (o.main && o.t0 > o.t && o.max/(o.t0-o.t) >= 7) S.qd = 1; boss = null; $("ev").hidden = true; Fx.hide(); o.onWin(); }
function loseBoss(){ const o = boss; boss = null; $("ev").hidden = true; Fx.hide(); o.onLose(); }
function startTimrek(){                                  // the recurring Timrek the Terrible fight
  const hp = Math.min(BOSS_HP_MAX, Math.round((BOSS_BASE_HP + BOSS_HP_PER_WIN*S.bossW) * Math.max(.3, 1+fx("bhp"))));
  startBoss({name:"Timrek the Terrible is taking the host chair!",icon:TIMF,art:"tim",hp,time:BOSS_TIME+fx("bt"),main:1,clip:[3,379,422],
    onWin(){ S.bossW++; S.nbd = S.best/DAY + BOSS_REPEAT_DAYS; const g = cps()*1800*(1+fx("brw")); pay(g); say("The chair is safe! Income +2% permanently, +"+nf(g)+" commitment.","🐢"); toast("Timrek the Terrible defeated!"); Aud.bonus("cheer",15); save(); },
    onLose(){ bossCd = 45; addStab(-35); S.commit *= .85; S.nbd = S.best/DAY + 3; say("Timrek slid into the host chair… for now. He’ll be back.",TIMF); } });
}

/* ---------- Mini story events (config.js: STORY_EVENTS) ---------- */
function queueStoryEvents(title){ STORY_EVENTS.forEach(e=>{ if (e.after===title && !S.evDone[e.id] && !S.evPend.includes(e.id)) S.evPend.push(e.id); }); }
function startStoryEvent(id){
  const d = STORY_EVENTS.find(e=>e.id===id); if (!d) return;
  if (d.type === "pick") showPick(d);
  else if (d.type === "mash") startBoss({name:d.title,icon:d.icon,hp:d.goal,time:d.time,onWin:()=>storyWin(d),onLose:()=>storyLose(d)});
  else startCatch(d);
}
function storyWin(d){ S.evDone[d.id] = 1; S.evW++; const g = cps()*600+500; pay(g); say(`${d.title} complete! +${nf(g)} commitment and +1% income forever.`,d.icon); toast("🎬 Story event complete: "+d.title); Aud.bonus("cheer",10); save(); checkAch(); }
function storyLose(d,wrong){ bossCd = 60; if (!S.evPend.includes(d.id)) S.evPend.push(d.id); addStab(-10); say(wrong ? "Not quite! It’ll come back, try again in a bit." : `${d.title} failed. It will come back!`,d.icon); }
function showPick(d){                                    // multiple-choice popup; the game pauses while it is open
  pickOpen = true;
  modal(d.icon, d.title, `${d.text}<div class="opts">${d.options.map((o,i)=>`<button class="opt" data-o="${i}">${o[0]}</button>`).join("")}</div>`, "");
  $("mP").onclick = e => { const b = e.target.closest("[data-o]"); if (!b) return; const ok = d.options[+b.dataset.o][1];
    $("modal").classList.remove("show"); $("mB").style.display = ""; $("mP").onclick = null; pickOpen = false; if (ok) stamp("approved"); ok ? storyWin(d) : storyLose(d,true); };
}
function startCatch(d){                                  // click every target before time runs out
  catchC = {d, n:d.count, got:0, t:d.time, els:[]}; ev = null;
  for (let k=0;k<d.count;k++){ const b = document.createElement("button"); b.className = "tg"; b.textContent = d.emoji; b.style.cssText = `left:${8+Math.random()*80}%;top:${22+Math.random()*55}%;animation-delay:${k*.15}s`;
    b.onclick = () => { b.remove(); act(); if (++catchC.got >= catchC.n) { const c = catchC; catchC = null; $("ev").hidden = true; storyWin(c.d); } else showCatch(); }; document.body.appendChild(b); catchC.els.push(b); }
  $("ev").hidden = false; showCatch();
}
function showCatch(){ $("ev").innerHTML = `<div class="evb"><div><b>${catchC.d.icon} ${catchC.d.title}</b><p>${catchC.d.text} ${catchC.got}/${catchC.n} · ${Math.ceil(catchC.t)}s left</p></div></div>`; }
function catchFail(){ const c = catchC; catchC = null; c.els.forEach(e=>e.remove()); $("ev").hidden = true; storyLose(c.d); }

/* ---------- Opening trailer: fast jump cuts across all three videos ---------- */
const trl = document.createElement("div"); trl.className = "trl show";
trl.innerHTML = '<video id="tv1" playsinline webkit-playsinline disablepictureinpicture disableremoteplayback controlslist="nofullscreen noremoteplayback"></video><video id="tv2" playsinline webkit-playsinline disablepictureinpicture disableremoteplayback controlslist="nofullscreen noremoteplayback"></video><video id="tv3" playsinline webkit-playsinline disablepictureinpicture disableremoteplayback controlslist="nofullscreen noremoteplayback"></video><div class="tfl" id="tfl"></div><div class="ttx" id="ttx"></div><div class="tst" id="tst"><h1>BAC</h1><p>Keep the Call Alive</p><button class="big" id="tgo">▶ Play</button><button id="tsk" hidden>Skip trailer</button></div><button class="tskip" id="tskip" hidden>Skip</button>';
document.body.appendChild(trl); cutOn = true;            // the game stays paused until the trailer ends
const TV = [null,$("tv1"),$("tv2"),$("tv3")]; let tt;
[1,2,3].forEach(n=>{ TV[n].src = vsrc(n); TV[n].preload = "auto"; });
const TRAILER_POINTS = {1:[0,8,17,41,66,85,150,184,215,230],2:[40,54,119,187,215,259,311,342,358,376],3:[19,96,189,222,231,307,379,450,576,700]};   // where each jump cut starts
const TRAILER_WORDS = {0:"BAC",4:"4 MILLION SECONDS",8:"100 DAYS",12:"246 DAYS",16:"WORLD RECORD?",20:"BACK",21:"AND",22:"COMMITTED",25:"ONE CALL",27:"DON’T LET IT END"};
function trailerEnd(){ clearTimeout(tt); TV.forEach(v=>v&&v.pause()); trl.classList.remove("show"); $("tskip").hidden = true; $("tst").style.display = ""; cutOn = false; Aud.hold(false); }
function retrig(el,c){ el.className = c; void el.offsetWidth; el.className = c+" go"; }
function trailerPlay(){
  const ns = [1,2,3].filter(n=>avail[n]); if (!ns.length) { trailerEnd(); return; }
  $("tst").style.display = "none"; $("tskip").hidden = !S.trl; trl.classList.add("show"); cutOn = true; Aud.hold(true);
  const cuts = []; for (let k=0;k<10;k++) ns.forEach(n=>cuts.push({v:n,s:TRAILER_POINTS[n][k]}));
  cuts.forEach((c,i)=>c.l = Math.max(280, 1500*.92**(i*3/ns.length)));      // cuts get shorter and shorter
  let i = 0;
  const fin = () => { S.trl = 1; save(); TV.forEach(v=>v&&(v.style.opacity=0,v.pause())); retrig($("tfl"),"tfl"); $("ttx").textContent = "KEEP THE CALL ALIVE"; retrig($("ttx"),"ttx"); tt = setTimeout(trailerEnd,1900); };
  const show = () => { if (i >= cuts.length) { fin(); return; } const c = cuts[i], v = TV[c.v];
    TV.forEach((x,n)=>{ if (x) { x.style.opacity = n===c.v?1:0; if (n!==c.v) x.pause(); } });
    v.volume = VOL.reel(); v.muted = false; v.play().catch(()=>{});
    v.style.transform = `scale(${1.05+Math.random()*.35}) rotate(${(Math.random()-.5)*7}deg) translate(${(Math.random()-.5)*4}%,${(Math.random()-.5)*4}%)`;
    retrig($("tfl"),"tfl"); $("ttx").textContent = TRAILER_WORDS[i]||""; $("ttx").className = "ttx"; if (TRAILER_WORDS[i]) retrig($("ttx"),"ttx");
    const nx = cuts[i+1]; if (nx && nx.v !== c.v) { TV[nx.v].pause(); TV[nx.v].currentTime = nx.s; }       // pre-seek the next video so cuts are instant
    tt = setTimeout(()=>{ i++; show(); }, c.l); };
  TV[cuts[0].v].currentTime = cuts[0].s; tt = setTimeout(show,450);
}
$("tgo").onclick = trailerPlay; $("tsk").hidden = !S.trl; $("tsk").onclick = trailerEnd; $("tskip").onclick = trailerEnd;
try { if (sessionStorage.getItem("bac-skip-intro")) { sessionStorage.removeItem("bac-skip-intro"); trailerEnd(); } } catch (e) {}   // came back from a login / cloud-save reload: go straight into the game
$("trb").onclick = () => { if (!cutOn && !ended) { $("tst").style.display = "none"; trl.classList.add("show"); trailerPlay(); } };
[1,2,3].forEach(n=>{ const v = document.createElement("video"); v.preload = "metadata"; v.src = vsrc(n); v.onloadedmetadata = () => { avail[n] = 1; Aud.status(); }; });
setTimeout(()=>{ vchecked = true; Aud.status(); }, 4000);
