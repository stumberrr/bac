/* ==========================================================================
   poly/audio.js  |  BACopoly SOUND
   - Music: the SAME files as Keep the Call Alive, from the music/ folder (nothing to copy). Missing songs are skipped.
   - Sound effects: made on the fly by the browser. To use your own instead, drop any of these into poly/sfx/:
       dice.mp3 step.mp3 cash.mp3 pay.mp3 buy.mp3 card.mp3 jail.mp3 build.mp3 bad.mp3 win.mp3 turn.mp3 bagel.mp3 click.mp3
       rattle.mp3 (shaking the dice) flip.mp3 (a card turning over) whoosh.mp3 (a new call day) levelup.mp3 (an upgrade)
     (each one found is used automatically; the rest stay synthesized).
   - Voice stamps: audio/stumberr-approved.mp3 and audio/stumberr-guarantee.mp3 (already in the game).
   - Voice lines: poly/sfx/vo-*.mp3, one-liners cut from the BAC videos ("Let's run it back", "Well, fiddlesticks"...). See VOX.
   - Clips: short moments from media/BAC1.mp4, BAC2.mp4 and BAC3.mp4 play in the corner on big moments (see CLIPS).
   BACLife uses this file too: it sets window.BAC_AUDIO_KEY first (so it keeps its own settings) and adds its own music scenes with Music.scenes().
   ========================================================================== */
const PSet = (() => {
  const KEY = (typeof window !== "undefined" && window.BAC_AUDIO_KEY) || "bacopoly-set";
  // pace: how slow your own turns play (bots are always quick). manual: you walk your piece yourself. cam: the board zooms in on your moves.
  const d = { music: 55, sfx: 80, clips: 80, clipsOn: 1, vox: 1, pace: "relaxed", manual: 1, cam: 1 };
  let o = d; try { o = Object.assign({}, d, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  if (o.fast) { o.pace = "quick"; delete o.fast; }   // the old "Fast mode" setting
  o.save = () => { try { const c = Object.assign({}, o); delete c.save; localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} };
  return o;
})();

/* ---------- music ---------- */
const Music = (() => {
  // regions [start s, end s, loudness LUFS] measured from the real files (copied from js/audio.js so both games sound the same)
  const TR = {
    moon: { f: "moon-men", n: "Moon Men", base: [3, 88, -9.5] },
    best: { f: "best-day-of-my-life", n: "Best Day Of My Life", base: [3, 190, -6.0] },
    sky: { f: "mr-blue-sky", n: "Mr. Blue Sky", base: [6, 258, -11.3] },
    cheer: { f: "sweet-caroline", n: "Sweet Caroline", cues: { a: [54, 84, -14.1], b: [132, 168, -15.2] } },
    boss: { f: "we-are-the-champions", n: "We Are The Champions", cues: { a: [30, 73.4, -11.0], b: [120, 176.6, -10.4] } },
    sad: { f: "undertale-fallen-down", n: "Fallen Down", loop: [2, 201, -18.0] },
    danse: { f: "danse-morialta", n: "Danse Morialta", base: [0, 57, -15.9], loop: [0, 219, -13.3] },
    fire: { f: "firework", n: "Firework", base: [6, 222, -11.2], cues: { chorus: [54, 84, -10.5] } },
    monk: { f: "monkeys-spinning-monkeys", n: "Monkeys Spinning Monkeys", base: [2, 124, -17.3], cues: { hot: [72, 124, -15.5] } },
    story: { f: "story-of-my-life", n: "Story of My Life", base: [6, 120, -8.5] },
    crisis: { f: "crisis", n: "Crisis", loop: [6, 57.9, -17.7] },
    terry: { f: "terry-and-june", n: "Terry And June", base: [2, 52, -15.3] },
    tim: { f: "sunshine-lollipops-rainbows", n: "Sunshine, Lollipops and Rainbows", loop: [4, 83, -11.3] },
  };
  const SCENES = {
    menu: { pl: ["sky", "best", "moon", "terry"] },
    game: { pl: ["moon", "best", "sky", "monk", "terry", "story", "danse", "fire"] },
    bid: { k: "monk", cue: "hot" }, owe: { k: "crisis" }, win: { k: "boss" }, lose: { k: "sad" }, board: { k: "boss" }, help: { k: "terry" },
    wac: { k: "sad" },        // you're stuck in We Are Committed
    final: { k: "danse" },    // the last 3 rounds (or the last 2 players in a classic game)
  };
  const EXT = ["mp3", "ogg", "m4a"], el = {}, miss = {}, loading = {};
  let cur = null, reg = null, isBase = false, scene = "menu", base = null, recent = [], go = false, held = 0, heldAt = 0, fadeT = 0, sceneKey = "", bk = null, bkCue = null, until = 0, duckUntil = 0;
  const trim = l => Math.max(0.2, Math.min(2.5, Math.pow(10, (-12 - (l === undefined ? -12 : l)) / 20)));
  const vol = () => (cur && reg ? Math.min(1, PSet.music / 100 * trim(reg[2])) * (Date.now() < duckUntil ? 0.35 : 1) : 0);
  function load(k) {
    if (el[k] || miss[k] || loading[k]) return; loading[k] = 1;
    let i = 0; const tryNext = () => {
      if (i >= EXT.length) { miss[k] = 1; loading[k] = 0; return; }
      const a = new Audio(); a.preload = "auto"; a.src = "music/" + TR[k].f + "." + EXT[i++];
      a.onloadedmetadata = () => { el[k] = a; loading[k] = 0; tick(); }; a.onerror = tryNext;
    };
    tryNext();
  }
  function stop() {
    const a = el[cur]; clearInterval(fadeT); fadeT = 0;
    if (a) { let v = a.volume; const t = setInterval(() => { v -= 0.06; if (v <= 0.02) { a.pause(); clearInterval(t); } else a.volume = v; }, 40); }
    cur = null; reg = null;
  }
  function play(k, region, asBase) {
    const a = el[k]; if (!a) return;
    cur = k; reg = region; isBase = asBase; a.volume = 0;
    try { a.currentTime = region[0]; } catch (e) {}
    a.play().catch(() => {});
    let v = 0; clearInterval(fadeT); fadeT = setInterval(() => { if (cur !== k) { clearInterval(fadeT); return; } v = Math.min(vol(), v + 0.04); a.volume = v; if (v >= vol() - 0.001) { clearInterval(fadeT); fadeT = 0; } }, 60);
  }
  function pick() {
    if (bk && Date.now() < until && !miss[bk]) { load(bk); const T = TR[bk]; return [bk, (bkCue && T.cues && T.cues[bkCue]) || T.loop || T.base || Object.values(T.cues)[0], false]; }   // a short bonus (Timrek showing up, Timrek beaten)
    const sc = SCENES[scene] || SCENES.menu;
    if (sc.k) { load(sc.k); const T = TR[sc.k]; let r = sc.cue && T.cues ? T.cues[sc.cue] : T.loop || T.base; if (!r && T.cues) r = T.cues[sceneKey.endsWith("b") ? "b" : "a"] || Object.values(T.cues)[0]; return [sc.k, r, false]; }
    const pl = sc.pl.filter(k => !miss[k]);
    if (!pl.length) return [null];
    if (!base || !pl.includes(base)) { let c = pl.filter(k => !recent.includes(k)); if (!c.length) c = pl; base = c[Math.floor(Math.random() * c.length)]; recent = [base, ...recent].slice(0, 2); }
    load(base); pl.slice(0, 3).forEach(load);
    return [base, TR[base].base, true];
  }
  function tick() {
    if (!go || held) return;
    const a = el[cur];
    if (a && cur && isBase && (a.ended || a.currentTime >= reg[1] - 1.2)) { base = null; stop(); }
    else if (a && cur && !isBase && reg && a.currentTime >= reg[1]) { try { a.currentTime = reg[0]; } catch (e) {} }
    const [k, r, asBase] = pick();
    if (!k || !el[k] || !r) return;
    if (k !== cur) { stop(); play(k, r, asBase); }
    else if (fadeT === 0 && el[cur]) el[cur].volume = vol();
  }
  setInterval(tick, 500);
  addEventListener("pointerdown", () => { if (!go) { go = true; tick(); } }, { once: true });
  return {
    scenes(more) { Object.assign(SCENES, more); },   // another game's own scenes, e.g. { life: { pl: ["best", "story"] } }
    scene(s) { if (!SCENES[s] || s === scene) return; scene = s; sceneKey = s + (Math.random() < 0.5 ? "a" : "b"); if (s !== "game" && s !== "menu") base = null; tick(); },
    bonus(k, secs, cue) { if (!TR[k]) return; bk = k; bkCue = cue || null; until = Date.now() + secs * 1000; tick(); },
    hold(b) {
      if (b && !held) heldAt = Date.now();
      if (!b && held && bk && until > heldAt) until += Date.now() - heldAt;   // a bonus song doesn't lose its time to a clip
      held = b ? 1 : 0;
      if (b) { if (cur) { const a = el[cur]; if (a) a.pause(); } } else if (cur && el[cur]) { el[cur].play().catch(() => {}); } else tick();
    },
    duck(ms) { duckUntil = Date.now() + ms; if (cur && el[cur] && !fadeT) el[cur].volume = vol(); },   // quieter for a moment, so a voice line can be heard
    vol() { if (cur && el[cur] && !fadeT) el[cur].volume = vol(); if (!PSet.music && cur) stop(); else tick(); },
    now: () => (cur ? TR[cur].n : ""),
  };
})();

/* ---------- sound effects ---------- */
const Sfx = (() => {
  const NAMES = ["dice", "step", "cash", "pay", "buy", "card", "jail", "build", "bad", "win", "turn", "bagel", "click", "rattle", "flip", "whoosh", "levelup"], custom = {};
  let ctx = null, probed = false;
  function probe() {
    if (probed) return; probed = true;
    NAMES.forEach(n => { const a = new Audio(); a.preload = "auto"; a.oncanplaythrough = () => { custom[n] = a; }; a.onerror = () => {}; a.src = "poly/sfx/" + n + ".mp3"; });
  }
  function ac() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (ctx.state === "suspended") ctx.resume().catch(() => {}); return ctx; }
  addEventListener("pointerdown", () => { ac(); probe(); }, { once: true });
  const V = () => PSet.sfx / 100;
  function tone(f, t0, dur, type, g, f2) {
    const c = ac(); if (!c) return; const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + t0;
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(Math.max(0.0002, (g || 0.2) * V()), t + 0.01); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t0, dur, freq, g) {
    const c = ac(); if (!c) return; const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), t = c.currentTime + t0;
    s.buffer = b; f.type = "bandpass"; f.frequency.value = freq || 2500; f.Q.value = 1.2; a.gain.value = (g || 0.3) * V();
    s.connect(f).connect(a).connect(c.destination); s.start(t);
  }
  const SYN = {
    click: () => tone(1200, 0, 0.04, "triangle", 0.12),
    dice: () => { for (let i = 0; i < 6; i++) noise(i * 0.07 + Math.random() * 0.02, 0.05, 1800 + Math.random() * 2500, 0.35); },
    step: () => tone(760, 0, 0.05, "triangle", 0.09),
    cash: () => { tone(1318, 0, 0.12, "square", 0.08); tone(1760, 0.09, 0.28, "square", 0.08); },
    pay: () => { tone(660, 0, 0.12, "triangle", 0.15); tone(440, 0.1, 0.22, "triangle", 0.15); },
    buy: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.07, 0.16, "square", 0.07)); },
    card: () => { noise(0, 0.18, 4200, 0.25); tone(880, 0.12, 0.12, "sine", 0.08); },
    jail: () => tone(620, 0, 0.6, "sawtooth", 0.09, 140),
    build: () => tone(320, 0, 0.14, "sine", 0.2, 940),
    bad: () => { tone(120, 0, 0.28, "square", 0.08); tone(90, 0.12, 0.3, "square", 0.07); },
    win: () => { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * 0.12, 0.22, "square", 0.09)); [523, 659, 784].forEach(f => tone(f, 0.75, 0.9, "triangle", 0.07)); },
    turn: () => { tone(880, 0, 0.18, "sine", 0.14); tone(1320, 0.12, 0.3, "sine", 0.12); },
    bagel: () => { for (let i = 0; i < 5; i++) tone(1500 + Math.random() * 1400, i * 0.06, 0.12, "sine", 0.08); },
    rattle: () => { noise(0, 0.035, 2400 + Math.random() * 1600, 0.2); noise(0.05, 0.03, 3000 + Math.random() * 1500, 0.14); },
    flip: () => { noise(0, 0.09, 5200, 0.16); tone(700, 0.05, 0.1, "triangle", 0.06, 1100); },
    whoosh: () => { for (let i = 0; i < 8; i++) noise(i * 0.05, 0.09, 600 + i * 420, 0.1 + i * 0.02); [392, 523, 659, 784].forEach((f, i) => tone(f, 0.35 + i * 0.09, 0.4, "triangle", 0.07)); },
    levelup: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.06, 0.18, "square", 0.06)); tone(1568, 0.32, 0.35, "triangle", 0.06); },
  };
  return {
    play(n) {
      if (!V()) return;
      const a = custom[n];
      if (a) { try { const b = a.cloneNode(); b.volume = Math.min(1, V()); b.play().catch(() => {}); } catch (e) {} return; }
      if (SYN[n]) try { SYN[n](); } catch (e) {}
    },
  };
})();

/* ---------- voice stamps (from Keep the Call Alive's audio folder) ---------- */
const Stamp = (() => {
  const S = { approved: { src: "audio/stumberr-approved.mp3", text: "Stumberr Approved", cls: "ok", ms: 1900 }, guarantee: { src: "audio/stumberr-guarantee.mp3", text: "The Stumberrr guarantee has been given", cls: "gd", ms: 3200 } }, au = {};
  Object.keys(S).forEach(k => { try { const a = new Audio(S[k].src); a.preload = "auto"; au[k] = a; } catch (e) {} });
  return k => {
    const d = S[k]; if (!d) return;
    const a = au[k]; if (a && PSet.sfx) { try { a.volume = Math.min(1, PSet.sfx / 100); a.currentTime = 0; a.play().catch(() => {}); } catch (e) {} }
    const el = document.createElement("div"); el.className = "stamp " + d.cls; el.textContent = d.text; document.body.appendChild(el); setTimeout(() => el.remove(), d.ms);
  };
})();

/* ---------- clips from the BAC videos ----------
   [video, start second, end second, label, how many times a game]. Timestamps come from the reels in Keep the Call Alive (js/config.js SEG). */
const CLIPS = {
  start: [1, 53.4, 59.3, "Welcome In, Mortimer", 1],
  jail: [3, 231, 240, "The Call Has Ended", 2],
  back: [3, 684, 690, "I’m Back", 2],
  bac1: [1, 0, 8, "BAC 1", 1], bac2: [2, 0, 9, "BAC 2", 1], bac3: [3, 0, 9, "BAC 3", 1],
  spoon: [2, 191.5, 201.5, "Utensils Minus", 1], glow: [2, 259, 269, "Do Not Use If Glowing", 1],
  set: [1, 17, 29, "We Did It", 2], max: [1, 114, 124, "Enjoy the Show", 2],
  rng: [3, 700, 708, "RNG Roll", 1], octo: [3, 576, 588, "Octopus Hearts", 1], inc: [2, 54, 65, "Too Incredible", 1],
  welcome: [1, 45.4, 53.6, "Welcome In", 1], bac: [3, 53.6, 60.0, "We’re Back And Committed", 1],
  timlab: [3, 121.5, 126.4, "My Name’s Timrek", 1], sonic: [1, 197.0, 210.3, "A Sonic Cheeseburger", 1],
  hlspoon: [2, 205.0, 214.4, "The Handle-less Spoon", 1], illinois: [2, 280.6, 289.7, "Available in 17 States", 1],
  bridge: [2, 347.9, 351.6, "Complete the Bridge!", 1], guarantee: [2, 176.4, 182.4, "The Mortimer Guarantee", 1],
  milestone: [1, 2.0, 15.0, "4 Million Seconds", 1], lookwhat: [3, 312.2, 317.1, "Look What We Hit", 1],
  out: [3, 19, 29, "Sad News", 2], win: [3, 450, 466, "Best Day of My Life", 1],
  timup: [3, 114, 130, "Timrek Arrives", 1], timmeet: [3, 379, 389, "Timrek the Terrible", 1], timwin: [3, 204, 214, "Terms of Service", 1],
  timbeat: [3, 514, 524, "It’s Going to Be Okay", 1], timleave: [3, 284, 294, "Timrek Waits", 1],
};
const Clips = (() => {
  const pip = document.createElement("div"); pip.className = "pip"; pip.title = "Tap to close";
  pip.innerHTML = '<video playsinline webkit-playsinline disablepictureinpicture disableremoteplayback preload="metadata"></video><span></span>';
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(pip));
  const v = pip.querySelector("video"), lab = pip.querySelector("span"), bad = {};
  let end = 0, on = false, lastAt = 0, played = {}, curV = 0, safety = 0;
  function hide() { clearTimeout(safety); if (!on) return; on = false; v.pause(); pip.classList.remove("show"); Music.hold(false); }
  v.ontimeupdate = () => { if (on && v.currentTime >= end) hide(); };
  v.onended = hide;
  v.onerror = () => { if (curV) bad[curV] = 1; hide(); };
  pip.onclick = hide;
  return {
    // returns true if the clip is going to play (so the caller can fall back to a voice line when it doesn't)
    play(key, force) {
      const c = CLIPS[key]; if (!c || !PSet.clipsOn || !PSet.clips || bad[c[0]] || document.hidden) return false;
      if (!force && (on || Date.now() - lastAt < 9000)) return false;
      if ((played[key] || 0) >= c[4]) return false;
      played[key] = (played[key] || 0) + 1; lastAt = Date.now();
      end = c[2]; on = true; lab.textContent = "🎬 " + c[3];
      clearTimeout(safety); safety = setTimeout(hide, (c[2] - c[1] + 6) * 1000);   // never stuck on screen, even if the video is shorter or stalls
      v.volume = Math.min(1, PSet.clips / 100);
      const go = () => { try { v.currentTime = c[1]; } catch (e) {} v.play().then(() => { pip.classList.add("show"); Music.hold(true); }).catch(() => hide()); };
      if (curV === c[0] && v.readyState > 0) go(); else { curV = c[0]; v.src = "media/BAC" + c[0] + ".mp4"; v.onloadedmetadata = go; }
      return true;
    },
    get on() { return on; },
    reset() { played = {}; hide(); },
    vol() { v.volume = Math.min(1, PSet.clips / 100); if (!PSet.clipsOn) hide(); },
    hide,
  };
})();

/* ---------- voice lines from the BAC videos (poly/sfx/vo-<name>.mp3) ----------
   They play on big moments when no clip is on screen: one at a time, a few seconds apart, and only a few times each per game.
   [name]: how many times a game. Turn them off in ⚙️ Sound and speed. */
const VOX = {
  runback: 3,      // "Let's run it back." (BAC 1): doubles
  heylook: 3,      // "Hey look, hey look" (BAC 1): a bagel turns up
  hooray: 3,       // "Hooray" (BAC 1): a good bagel, a finished set
  watching: 2,     // "I'm always watching." (BAC 3): Timrek takes the host chair
  sofunny: 2,      // Timrek laughing (BAC 3): he wins a fight
  ohhh: 3,         // "OHHH" (BAC 3): huge rent, Timrek beaten
  sadnews: 3,      // "We have some sad news to share with you." (BAC 3): call dropped, off to WAC
  fiddle: 3,       // "Well, fiddlesticks." (BAC 3): someone goes bankrupt
  guarantee: 2,    // "That's the BAC Guarantee and the Mortimer Guarantee." (BAC 2): a trade goes through
  committed: 2,    // "We're Back And Committed." (BAC 3): landing on Back And Committed
  nothing: 2,      // "Hey, it's probably nothing." (BAC 3): Timrek is busy
  readysetgo: 2,   // "Ready, set, go" (BAC 3): a sealed-bid auction
  enjoyshow: 3,    // "Enjoy the show." (BAC 2): a property maxed out
  wedidit: 1,      // "We did it" (BAC 1): you win
  bagelcracker: 2, // "Bagel, Cracker, that's pretty awesome" (BAC 1): a card
  seeyou: 2,       // "We'll see you. Soon." (BAC 3): a player leaves an online game
  lookwhat: 2,     // "Look what we hit." (BAC 3): a card
  bridge: 1,       // "NO! BRANDON, YOU DIDN'T COMPLETE THE BRIDGE!" (BAC 2): a card
};
const Vox = (() => {
  const au = {}; let lastAt = 0, played = {};
  const get = k => { if (!au[k]) { try { const a = new Audio("poly/sfx/vo-" + k + ".mp3"); a.preload = "auto"; au[k] = a; } catch (e) { return null; } } return au[k]; };
  addEventListener("pointerdown", () => Object.keys(VOX).forEach(get), { once: true });
  return {
    play(k, force) {
      if (!VOX[k] || !PSet.vox || !PSet.sfx || document.hidden || Clips.on) return false;
      if (!force && Date.now() - lastAt < 6000) return false;
      if ((played[k] || 0) >= VOX[k]) return false;
      const a = get(k); if (!a) return false;
      played[k] = (played[k] || 0) + 1; lastAt = Date.now();
      try { a.volume = Math.min(1, PSet.sfx / 100); a.currentTime = 0; a.play().catch(() => {}); Music.duck(((a.duration || 3) + 0.6) * 1000); } catch (e) {}
      return true;
    },
    reset() { played = {}; lastAt = 0; },
  };
})();
