// Dynamic soundtrack. Files live in /music (see music/README.txt). The music picks itself from what is happening:
// a calm background playlist that widens with progress (each song plays through once, then the next), plus "scenes"
// (panic, winter, events, windows you open) and short bonus tracks that jump straight to a good part of a song.
// Every song is loudness-matched, and the quiet intros and fade-outs are skipped (all numbers below were measured from the real files).
// Volume: VOL.* below. Master multiplies everything, then each group has its own slider (music, reels and videos, random clips).
const VOL = {
  master: () => (S.vm === undefined ? 100 : S.vm) / 100,
  music: () => S.mute ? 0 : VOL.master() * S.vol / 100,
  reel: () => VOL.master() * S.cvol / 100,
  sfx: () => VOL.master() * (S.vs === undefined ? 80 : S.vs) / 100
};
const Aud=(()=>{
// Regions are [start s, end s, loudness LUFS]. base = the part played in the background playlist (plays once). loop = what a scene repeats. cues = named parts to jump to.
// A scene uses its cue, else its loop, else its base region, and repeats it until the scene is over.
const TR={
 moon:{f:"moon-men",n:"Moon Men (Jake Chudnow)",base:[3,88,-9.5]},
 best:{f:"best-day-of-my-life",n:"Best Day Of My Life",base:[3,190,-6.0],cues:{rhy:[3,190,-6.0]}},
 sky:{f:"mr-blue-sky",n:"Mr. Blue Sky",base:[6,258,-11.3]},
 cheer:{f:"sweet-caroline",n:"Sweet Caroline",cues:{a:[54,84,-14.1],b:[132,168,-15.2],c:[168,198,-14.5]}},          // very dynamic song, so only its loud chorus parts are used
 tim:{f:"sunshine-lollipops-rainbows",n:"Sunshine, Lollipops and Rainbows",loop:[4,83,-11.3]},
 boss:{f:"we-are-the-champions",n:"We Are The Champions",cues:{a:[30,73.4,-11.0],b:[120,176.6,-10.4]}},               // skips the quiet piano intro
 panic:{f:"hey-jude",n:"Hey Jude (fast)",loop:[2,228,-9.0]},
 sad:{f:"undertale-fallen-down",n:"Fallen Down (rainy)",loop:[2,201,-18.0]},
 danse:{f:"danse-morialta",n:"Danse Morialta (Kevin MacLeod)",base:[0,57,-15.9],loop:[0,219,-13.3],cues:{climax:[78,138,-10.6]}},   // calm first act in the playlist, whole piece in winter, loud climax for Mortimer
 fire:{f:"firework",n:"Firework",base:[6,222,-11.2],cues:{intro:[6,50,-13.6],chorus:[54,84,-10.5],final:[120,180,-10.2]}},
 monk:{f:"monkeys-spinning-monkeys",n:"Monkeys Spinning Monkeys (Kevin MacLeod)",base:[2,124,-17.3],cues:{hot:[72,124,-15.5],dash:[2,74,-17.3]}},
 story:{f:"story-of-my-life",n:"Story of My Life (Arlo Young)",base:[6,120,-8.5]},
 crisis:{f:"crisis",n:"Crisis (Kevin MacLeod)",loop:[6,57.9,-17.7]},                                                    // loops before its closing flourish
 terry:{f:"terry-and-june",n:"Terry And June (John Lloyd Shakespeare)",base:[2,52,-15.3]}};
const RATE={panic:2},EXT=["mp3","ogg","m4a","wav","flac"],TARGET=-12;
const trim=(k,lufs)=>Math.max(.2,Math.min(2.5,Math.pow(10,(TARGET-(lufs===undefined?-12:lufs))/20)));      // evens out loud and quiet songs
const el={},fails={},pos={};let cur=null,curReg=null,curBase=false,curCue=null,baseDone=false,held=0,until=0,bk="cheer",bkCue=null,go0=0,fadeT,endK=null,panK=null,scK=null,scT=0,recent=[];
Object.keys(TR).forEach(k=>{fails[k]=0;EXT.forEach(x=>{const a=new Audio();a.preload="metadata";a.src="music/"+TR[k].f+"."+x;a.onloadedmetadata=()=>{if(!el[k]){const p=new Audio(a.src);p.loop=false;p.preload="auto";el[k]=p;status()}};a.onerror=()=>{fails[k]++;status()}})});
function status(){const miss=Object.keys(TR).filter(k=>!el[k]&&fails[k]>=EXT.length),n=Object.keys(el).length,chk=Object.keys(TR).length-n-miss.length;
 let mv=[];try{mv=vchecked?[1,2,3].filter(i=>!avail[i]).map(i=>"BAC"+i+".mp4"):[]}catch(e){}
 $("mst").textContent=(chk?`Checking ${chk}… `:"")+(mv.length?"Missing video: "+mv.join(", "):"")}
const lv=()=>cur?Math.min(1,VOL.music()*trim(cur,curReg&&curReg[2])):0;
function setVol(){
  if(cur&&el[cur]&&!fadeT)el[cur].volume=lv();
  $("mute").textContent=S.mute||!S.vol||!VOL.master()?"🔇":"🔊";
  [["vm",S.vm===undefined?100:S.vm],["vol",S.vol],["vr",S.cvol],["vs",S.vs===undefined?80:S.vs]].forEach(([i,v])=>{const e=$(i);if(e&&document.activeElement!==e)e.value=v;const o=$(i+"o");if(o)o.textContent=Math.round(v)+"%"});
  $("vmm").textContent=S.mute?"Unmute music":"Mute music";
  if(typeof Fx!=="undefined"&&Fx.vol)Fx.vol();
}
let snz=null;                                                                    // the song that was paused because the tab went to the background (see snooze)
function stopCur(){clearInterval(fadeT);fadeT=0;const a=el[cur];if(a){if(curBase)pos[cur]=a.currentTime;const o=a;let v=o.volume;const t=setInterval(()=>{v-=.05;if(v<=0.02){o.pause();clearInterval(t)}else o.volume=v},40)}cur=null;curReg=null;$("vmn").textContent="♪ nothing playing"}
// k = song, cue = named part (or null), asBase = playing as the background playlist
function play(k,cue,asBase){const a=el[k],T=TR[k];if(!a||!go0||held)return;
 let reg=cue&&T.cues&&T.cues[cue]?T.cues[cue]:null;
 if(!reg&&!asBase&&!T.loop&&!T.base&&T.cues){const ns=Object.keys(T.cues);cue=ns[Math.random()*ns.length|0];reg=T.cues[cue]}                      // cue-only songs (Sweet Caroline, Champions): pick one of their parts
 if(!reg)reg=asBase&&T.base?T.base:(T.loop||T.base);
 cur=k;curReg=reg;curCue=reg===T.base?null:cue;curBase=!!asBase&&reg===T.base;baseDone=false;
 a.playbackRate=RATE[k]||1;a.volume=0;
 let st=reg[0];if(curBase&&pos[k]>=reg[0]&&pos[k]<reg[1]-8)st=pos[k];                  // the playlist resumes where a scene interrupted it
 a.currentTime=st;a.play().catch(()=>{});
 $("vmn").textContent="♪ "+T.n;let v=0;clearInterval(fadeT);fadeT=setInterval(()=>{if(cur!==k){clearInterval(fadeT);fadeT=0;return}const t=lv();v=Math.min(t,v+.04);a.volume=v;if(v>=t-.001){clearInterval(fadeT);fadeT=0}},60)}
setInterval(()=>{const a=el[cur];if(a&&a.ended&&curBase&&!baseDone){baseDone=true;auto();return}if(!a||a.paused||!curReg)return;
 const end=curReg[1]/(RATE[cur]||1)*(RATE[cur]||1);                                                            // (positions are in song time, whatever the speed)
 if(curBase){if(a.currentTime>=end-1.2&&!baseDone){baseDone=true;auto()}}else if(a.currentTime>=end)a.currentTime=curReg[0]},200);   // playlist: next song near the end; scenes: loop
// Calm background playlist: a pool that widens with progress. Each song plays through once, then a different one starts (never repeating the last two).
function pool(){const d=S.secs/DAY;return d<30?["moon","best","terry","monk"]:d<100?["best","moon","sky","monk","terry","story"]:d<246?["sky","best","moon","monk","terry","story","danse"]:["moon","best","sky","monk","terry","story","danse","fire"]}
function baseTrack(){const P=pool(),ok=P.filter(k=>el[k]&&TR[k].base),pl=ok.length?ok:P.filter(k=>TR[k].base);
 if(!baseKey||baseDone||!pl.includes(baseKey)){let c=pl.filter(k=>!recent.includes(k));if(!c.length)c=pl.filter(k=>k!==baseKey);if(!c.length)c=pl;baseKey=c[Math.random()*c.length|0];recent=[baseKey,...recent].slice(0,2)}
 return baseKey}
let baseKey=null,gm=null;
const tab=()=>{const b=document.querySelector("#tabs .on");return b?b.dataset.t:""},isOpen=i=>{const e=$(i);return e&&e.classList.contains("show")};
// What is happening right now decides the song: [song, cue or null, asBase]. Earlier lines win.
function scene(){
  if(isOpen("achp"))return["fire","chorus"];if(isOpen("lbd"))return["boss"];if(isOpen("stats"))return["monk"];if(isOpen("tree"))return["story"];
  const t=tab();return t==="reels"?["terry"]:t==="val"?["sky"]:t==="leg"?["story"]:null}
function pick(){
  if(gm)return[gm[0],gm[1]];                          // a minigame is open: its own song
  if(ended){if(!endK)endK=Math.random()<.35?"story":"sad";return[endK]}endK=null;
  if(boss&&boss.main)return["boss"];
  if(stab<25){if(!panK)panK=Math.random()<.55?"crisis":"panic";return[panK]}if(stab>=32)panK=null;
  if(ev&&ev.id=="tim")return["tim"];
  if(Date.now()<until)return[bk,bkCue];
  if(boss)return["crisis"];if(catchC)return["monk","hot"];if(pickOpen)return["terry"];
  if(frozen())return["danse"];
  const s=scene();                                    // windows and tabs only count after 2 seconds, so flipping through them doesn't change the song every click
  if(s){const id=s.join();if(id!==scK){scK=id;scT=Date.now()}if(Date.now()-scT>=2000)return s}else scK=null;
  return[baseTrack(),null,true]}
function auto(){if(held||!go0)return;let[k,cue,b]=pick();if(!el[k]){k=baseTrack();cue=null;b=true}if(!el[k])return;
 if(k!==cur||(baseDone&&curBase)){const was=baseDone;stopCur();if(was)baseKey=null;play(k,cue,b)}}
// ---- volume menu ----
$("vm").oninput=e=>{S.vm=+e.target.value;setVol()};
$("vol").oninput=e=>{S.vol=+e.target.value;S.mute=0;setVol()};
$("vr").oninput=e=>{S.cvol=+e.target.value;const c=$("cvol");if(c)c.value=S.cvol;setVol()};
$("vs").oninput=e=>{S.vs=+e.target.value;setVol()};
$("mute").onclick=$("vmm").onclick=()=>{S.mute=S.mute?0:1;setVol()};
addEventListener("pointerdown",()=>{if(!go0){go0=1;auto()}},{once:true});
setInterval(auto,500);                       // notice windows and tabs quickly (the 2 second wait starts when you open them)
setVol();
return{game(k,cue,restart){if(!k){gm=null;stopCur();auto();return}gm=[k,cue||null];if(restart&&cur===k&&el[k]){const T=TR[k];let reg=(cue&&T.cues&&T.cues[cue])||T.loop||T.base;if(!reg&&T.cues)reg=Object.values(T.cues)[0];curReg=reg;curCue=cue||null;curBase=false;baseDone=false;el[k].currentTime=reg[0];el[k].play().catch(()=>{});return}auto()},pos:()=>cur&&el[cur]&&!el[cur].paused?el[cur].currentTime:-1,auto,busy:()=>Date.now()<until||cur=="tim",bonus(k,s,cue){if(!TR[k])return;bk=k;bkCue=cue||null;until=Date.now()+s*1000;auto()},snooze(b){const a=el[cur];if(b){if(a&&!a.paused){a.pause();snz=cur}}else{if(snz&&cur===snz&&a&&a.paused&&!held)a.play().catch(()=>{});snz=null}},hold(b){held=b;if(b){if(cur){stopCur()}}else auto()},status,setVol,now:()=>cur,reg:()=>curReg,want:()=>pick()[0],wantFull:pick,tracks:TR,trim,loaded:()=>Object.keys(el)}})();

/* ---------- VOICE STAMPS ----------
   "Stumberr Approved" plays (with a big green stamp) every time a trivia question is answered right (the story quiz popups).
   "The Stumberrr guarantee has been given" plays on a first Platinum medal in any minigame. Volume follows the "Random clips" slider. */
const STAMPS = {
  approved:  {src:"audio/stumberr-approved.mp3",  text:"STUMBERR APPROVED", mark:"✔", cls:"ok",  ms:1900},
  guarantee: {src:"audio/stumberr-guarantee.mp3", text:"The Stumberrr guarantee has been given", mark:"🤝", cls:"gd", ms:3200}
};
const stampAud = {};
Object.keys(STAMPS).forEach(k => { try { const a = new Audio(STAMPS[k].src); a.preload = "auto"; stampAud[k] = a; } catch (e) {} });
function stamp(k){
  const d = STAMPS[k]; if (!d) return;
  const a = stampAud[k]; if (a) { try { a.volume = Math.min(1, VOL.sfx()); a.currentTime = 0; a.play().catch(() => {}); } catch (e) {} }
  const el = document.createElement("div"); el.className = "stamp " + d.cls; el.setAttribute("role", "status");
  el.innerHTML = `<span class="sm">${d.mark}</span><span class="st">${d.text}</span>`;
  document.body.appendChild(el); setTimeout(() => el.remove(), d.ms);
}
