// Dynamic soundtrack: files from /music, volume bar + mute, priority-based track choice.
const Aud=(()=>{
const TR={moon:"moon-men",best:"best-day-of-my-life",sky:"mr-blue-sky",cheer:"sweet-caroline",tim:"sunshine-lollipops-rainbows",boss:"we-are-the-champions",panic:"hey-jude",sad:"undertale-fallen-down"};
const RATE={panic:2},EXT=["mp3","ogg","m4a","wav","flac"];
const el={},fails={},pos={};let cur=null,held=0,until=0,bk="cheer",go0=0,fade;
Object.keys(TR).forEach(k=>{fails[k]=0;EXT.forEach(x=>{const a=new Audio();a.preload="metadata";a.src="music/"+TR[k]+"."+x;a.onloadedmetadata=()=>{if(!el[k]){const p=new Audio(a.src);p.loop=true;p.preload="auto";el[k]=p;status()}};a.onerror=()=>{fails[k]++;status()}})});
function status(){const miss=Object.keys(TR).filter(k=>!el[k]&&fails[k]>=EXT.length),n=Object.keys(el).length,chk=Object.keys(TR).length-n-miss.length;
 let mv=[];try{mv=vchecked?[1,2,3].filter(i=>!avail[i]).map(i=>"BAC"+i+".mp4"):[]}catch(e){}
 $("mst").textContent=(chk?`Checking ${chk}… `:"")+(mv.length?"Missing video: "+mv.join(", "):"")}
const vol=()=>S.mute?0:S.vol/100;
function setVol(){if(cur&&el[cur]&&!fade)el[cur].volume=vol();$("mute").textContent=S.mute||!S.vol?"🔇":"🔊";$("vol").value=S.vol}
function stopCur(){const a=el[cur];if(a){pos[cur]=a.currentTime;const o=a;let v=o.volume;const t=setInterval(()=>{v-=.05;if(v<=0.02){o.pause();clearInterval(t)}else o.volume=v},40)}cur=null}
function play(k){const a=el[k];if(!a||!go0||held)return;cur=k;a.playbackRate=RATE[k]||1;a.volume=0;if(pos[k])a.currentTime=pos[k];a.play().catch(()=>{});let v=0;const t=setInterval(()=>{if(cur!==k){clearInterval(t);return}v=Math.min(vol(),v+.03);a.volume=v;if(v>=vol()){clearInterval(t)}},50)}
let baseKey=null,baseUntil=0;
// Calm background music: a pool that widens with progress, rotating every 3-5 minutes so nothing sits on one song.
function baseTrack(){const d=S.secs/DAY,P=d<30?["moon","moon","best"]:d<100?["best","moon","sky","best"]:d<246?["sky","best","moon","cheer","sky"]:["moon","best","sky","cheer"];
 const ok=P.filter(k=>el[k]),pool=ok.length?ok:P;
 if(!baseKey||Date.now()>baseUntil||!pool.includes(baseKey)){const c=pool.filter(k=>k!==baseKey),l=c.length?c:pool;baseKey=l[Math.random()*l.length|0];baseUntil=Date.now()+(180+Math.random()*120)*1e3}
 return baseKey}
function key(){if(ended)return"sad";if(boss&&boss.main)return"boss";if(stab<25)return"panic";if(ev&&ev.id=="tim")return"tim";if(Date.now()<until)return bk;return baseTrack()}
function auto(){if(held||!go0)return;const k=key();if(k!==cur){stopCur();play(k)}}
$("vol").oninput=e=>{S.vol=+e.target.value;S.mute=0;setVol()};
$("mute").onclick=()=>{S.mute=S.mute?0:1;setVol()};
addEventListener("pointerdown",()=>{if(!go0){go0=1;auto()}},{once:true});
setVol();
return{auto,busy:()=>Date.now()<until||cur=="tim",bonus(k,s){bk=k;until=Date.now()+s*1000;auto()},hold(b){held=b;if(b){if(cur){stopCur()}}else auto()},status,setVol}})();
