/* ==========================================================================
   mon/audio.js  |  BACemon: the 8-bit sound chip
   --------------------------------------------------------------------------
   Everything you hear is made here with the Web Audio API, like an old
   handheld: two pulse channels (12.5/25/50/75% duty), a triangle bass and a
   noise drum channel. Songs are written as a melody plus chords; the bass,
   the arpeggios and the drums are built from the chords.
   Also here: sound effects, a cry for every BACemon (made from its name and
   size), voice lines from the BAC videos (poly/sfx, with a retro filter) and
   the BAC Radio, which plays the songs in music/ through an 8-bit crusher.
   All songs here are original.
   ========================================================================== */
(function () {
  "use strict";
  const M = window.M;
  let ac = null, out, musicBus, sfxBus, voBus, radioBus, crushCurve;
  const DUTY = [0.125, 0.25, 0.5, 0.75], waves = [];
  let noiseBuf = null;

  function init() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ac = new AC(); } catch (e) { return null; }
    setupNodes();
    setVolume();
    return ac;
  }
  function setupNodes() {
    out = ac.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 4; out.connect(ac.destination);
    musicBus = ac.createGain(); sfxBus = ac.createGain(); voBus = ac.createGain(); radioBus = ac.createGain();
    [musicBus, sfxBus, voBus, radioBus].forEach(g => g.connect(out));
    DUTY.forEach((d, i) => { const n = 48, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * d); waves[i] = ac.createPeriodicWave(re, im); });
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const nd = noiseBuf.getChannelData(0); let lfsr = 1;
    for (let i = 0; i < nd.length; i++) { const bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1; lfsr = (lfsr >> 1) | (bit << 14); nd[i] = (lfsr & 1) ? 0.9 : -0.9; if (i % 3) nd[i] = nd[i - 1]; }
    crushCurve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; crushCurve[i] = Math.round(x * 7) / 7; }
  }
  const opt = (k, d) => (M.G && M.G.opts && M.G.opts[k] !== undefined ? M.G.opts[k] : d);
  /* volume: music, the radio (songs from music/: the BAC Radio and the places with speakers) and sound (effects and voice lines).
     0-20 (5% steps), one setting for this device: kept through a refresh, the same on the title screen and in every save file.
     Until it's first set, it follows the old per-save setting (0-10). */
  const AKEY = "bacemon-audio", VDEF = { music: 12, radio: 12, sfx: 14 };
  let vols = null; try { vols = JSON.parse(localStorage.getItem(AKEY) || "null"); } catch (e) { vols = null; }
  M.vol = k => {
    if (vols && Number.isFinite(vols[k])) return vols[k];
    const g = M.G && M.G.opts; if (k !== "radio" && g && Number.isFinite(g[k])) return g[k] * 2;
    return k === "radio" && g && Number.isFinite(g.music) ? g.music * 2 : VDEF[k];
  };
  M.setVol = (k, v) => {
    vols = vols || { music: M.vol("music"), radio: M.vol("radio"), sfx: M.vol("sfx") };
    vols[k] = Math.max(0, Math.min(20, Math.round(v)));
    try { localStorage.setItem(AKEY, JSON.stringify(vols)); } catch (e) { /* private mode: just for now */ }
    setVolume();
  };
  function setVolume() {
    if (!ac) return;
    const mv = M.vol("music") / 20, rv = M.vol("radio") / 20, sv = M.vol("sfx") / 20;
    musicBus.gain.value = 0.34 * mv * mv; sfxBus.gain.value = 0.42 * sv * sv; radioBus.gain.value = 0.55 * rv * rv; voBus.gain.value = 0.9 * sv * sv;
  }
  M.setVolume = setVolume;
  M.unlockAudio = () => {
    const c = init(); if (!c) return;
    const go = () => { if (pendingSong !== null && c.state === "running") { const p = pendingSong; pendingSong = null; current = null; M.music(p); } };
    if (c.state === "suspended") c.resume().then(go, () => {}); else go();
  };
  ["pointerdown", "keydown", "touchstart"].forEach(ev => window.addEventListener(ev, () => M.unlockAudio(), { passive: true }));

  /* ---------------- notes ---------------- */
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const freq = midi => 440 * Math.pow(2, (midi - 69) / 12);
  function parseNote(tok) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(tok); if (!m) return null; return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); }
  // melody: "E5:8 G5 C6:4." ; "-" is a rest, "_" holds the last note longer
  function parseMelody(src) {
    const ev = []; let t = 0, len = 4;
    for (const tok of src.trim().split(/\s+/)) {
      if (!tok) continue;
      const [n, l] = tok.split(":");
      if (l) { len = parseFloat(l); }
      let beats = 4 / len; if (l && /\.$/.test(l)) beats *= 1.5;
      if (n === "-") { t += beats; continue; }
      if (n === "_") { if (ev.length) ev[ev.length - 1].d += beats; t += beats; continue; }
      const m = parseNote(n); if (m !== null) ev.push({ t, d: beats, m });
      t += beats;
    }
    return { ev, len: t };
  }
  // chords: "C Am F G" (one per bar) or "Dm,G" (two in a bar)
  const QUAL = { "": [0, 4, 7], m: [0, 3, 7], "7": [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10], dim: [0, 3, 6], sus4: [0, 5, 7], "5": [0, 7], aug: [0, 4, 8] };
  function chord(sym) { const m = /^([A-G])([#b]?)(.*)$/.exec(sym); const root = NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); return { root: (root + 12) % 12, iv: QUAL[m[3]] || QUAL[""] }; }
  function parseChords(src) { const out = []; let t = 0; for (const bar of src.trim().split(/\s+/)) { const parts = bar.split(","); for (const p of parts) { out.push({ t, d: 4 / parts.length, c: chord(p) }); t += 4 / parts.length; } } return { ev: out, len: t }; }
  const DRUMS = {
    basic: ["k...h...s...h...", "k...h...s...h.k."],
    rock: ["k.h.s.h.k.k.s.h.", "k.h.s.h.k.h.s.hs"],
    march: ["k...k...s.s.s...", "k...k...s.s.ssss"],
    battle: ["k.hkshh.k.hkshhs", "k.hkshh.kkhkshss"],
    calm: ["k.......h.......", "k.......h...h..."],
    shuffle: ["k..h..s..h..k..h", "k..h..s..h..s..s"],
    bossa: ["k..h.hk.h.h.k.h.", "k..h.hk.h.hhk.h."],
    none: ["................"],
  };
  // build a song from melody + chords + style
  const cache = {};
  function compile(name) {
    if (cache[name]) return cache[name];
    const S = SONGS[name]; if (!S) return null;
    const ch = [], mel = parseMelody(S.mel), chs = parseChords(S.chords), len = Math.max(mel.len, chs.len);
    ch.push({ kind: "pulse", duty: S.duty !== undefined ? S.duty : 2, vol: S.mv || 0.55, ev: mel.ev, env: S.menv || "pluck" });
    if (S.mel2) ch.push({ kind: "pulse", duty: S.duty2 !== undefined ? S.duty2 : 1, vol: 0.3, ev: parseMelody(S.mel2).ev, env: "pluck" });
    // arpeggio / harmony channel
    const arp = [], style = S.arp || "arp8", o4 = 60;
    for (const c of chs.ev) {
      const notes = c.c.iv.map(i => o4 + ((c.c.root + i) % 12)).sort((a, b) => a - b);
      if (style === "arp8" || style === "arp16") { const step = style === "arp8" ? 0.5 : 0.25, seq = notes.concat(notes.slice(1, -1).reverse()); for (let k = 0, t = c.t; t < c.t + c.d - 1e-6; t += step, k++) arp.push({ t, d: step * 0.9, m: seq[k % seq.length] }); }
      else if (style === "off") { for (let t = c.t + 0.5; t < c.t + c.d; t += 1) notes.slice(0, 2).forEach(n => arp.push({ t, d: 0.3, m: n })); }
      else if (style === "pad") { arp.push({ t: c.t, d: c.d * 0.95, m: notes[1] || notes[0] }); }
      else if (style === "stab") { for (let t = c.t; t < c.t + c.d; t += 2) arp.push({ t, d: 0.25, m: notes[2] || notes[1] }); }
    }
    if (S.arp !== "none") ch.push({ kind: "pulse", duty: S.adut !== undefined ? S.adut : 1, vol: S.av || 0.18, ev: arp, env: style === "pad" ? "pad" : "pluck" });
    // bass
    const bass = [], bs = S.bass || "root4";
    for (const c of chs.ev) {
      const r = 36 + c.c.root + (c.c.root > 6 ? -12 : 0) + 12, fifth = r + 7, oct = r + 12;
      const pat = bs === "root8" ? [r, r] : bs === "oct8" ? [r, oct] : bs === "walk" ? [r, fifth, oct, fifth] : bs === "root2" ? [r] : [r];
      const step = bs === "root8" || bs === "oct8" ? 0.5 : bs === "walk" ? 1 : bs === "root2" ? 2 : 1;
      for (let k = 0, t = c.t; t < c.t + c.d - 1e-6; t += step, k++) bass.push({ t, d: step * (bs === "root2" ? 0.95 : 0.8), m: pat[k % pat.length] });
    }
    ch.push({ kind: "tri", vol: S.bv || 0.4, ev: bass, env: "flat" });
    // drums
    const drum = [], dp = DRUMS[S.drums || "basic"] || DRUMS.basic;
    for (let bar = 0; bar * 4 < len; bar++) { const p = dp[bar % dp.length]; for (let s = 0; s < 16; s++) { const c = p[s]; if (c !== ".") drum.push({ t: bar * 4 + s / 4, d: 0.2, n: c }); } }
    if (S.drums !== "none") ch.push({ kind: "noise", vol: S.dv || 0.35, ev: drum });
    // swing: push offbeat eighths late
    if (S.swing) for (const c of ch) for (const e of c.ev) { const f = e.t % 1; if (Math.abs(f - 0.5) < 1e-6) { e.t += S.swing * 0.5; e.d *= 0.7; } }
    return (cache[name] = { name, bpm: S.bpm, len, ch, loop: S.loop !== false });
  }

  /* ---------------- playing notes ---------------- */
  function tone(bus, t, d, f, vol, o) {
    o = o || {};
    const osc = ac.createOscillator(), g = ac.createGain();
    if (o.wave === "tri") osc.type = "triangle"; else if (o.wave === "sine") osc.type = "sine"; else osc.setPeriodicWave(waves[o.duty !== undefined ? o.duty : 2]);
    osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + d);
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 6; lg.gain.value = f * 0.012; l.connect(lg); lg.connect(osc.frequency); l.start(t + 0.12); l.stop(t + d + 0.1); }
    const env = o.env || "pluck";
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
    if (env === "pluck") g.gain.setTargetAtTime(vol * 0.55, t + 0.01, 0.12);
    else if (env === "pad") g.gain.setTargetAtTime(vol * 0.8, t + 0.05, 0.4);
    g.gain.setTargetAtTime(0.0001, t + d, 0.02);
    osc.connect(g); g.connect(bus); osc.start(t); osc.stop(t + d + 0.12);
  }
  function drum(bus, t, kind, vol) {
    if (kind === "k") { const o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); g.gain.setValueAtTime(vol * 1.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.16); return; }
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = noiseBuf; src.playbackRate.value = kind === "h" ? 1 : 0.6;
    f.type = "highpass"; f.frequency.value = kind === "h" ? 6000 : 1200;
    const dur = kind === "h" ? 0.04 : 0.14;
    g.gain.setValueAtTime(vol * (kind === "h" ? 0.5 : 1), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  /* ---------------- the music player ---------------- */
  let current = null, pendingSong = null, timer = null, sceneName = null, radioUser = false;
  function schedule() {
    if (!current || !ac) return;
    const song = current.song, spb = 60 / song.bpm, ahead = ac.currentTime + 0.25;
    if (!(song.len > 0)) { current = null; return; }
    while (true) {
      const base = current.t0 + current.loopN * song.len * spb;
      let next = null;
      for (let ci = 0; ci < song.ch.length; ci++) { const c = song.ch[ci], i = current.idx[ci]; if (i < c.ev.length) { const tt = base + c.ev[i].t * spb; if (next === null || tt < next.tt) next = { ci, tt }; } }
      if (!next) { if (!song.loop) { current = null; return; } current.loopN++; current.idx = song.ch.map(() => 0); continue; }
      if (next.tt > ahead) break;
      const c = song.ch[next.ci], e = c.ev[current.idx[next.ci]++];
      if (next.tt < ac.currentTime - 0.05) continue;
      if (c.kind === "noise") drum(musicBus, next.tt, e.n, c.vol);
      else tone(musicBus, next.tt, Math.max(0.03, e.d * spb * 0.92), freq(e.m), c.vol * (c.kind === "tri" ? 1.1 : 1), { duty: c.duty, wave: c.kind === "tri" ? "tri" : null, env: c.env, vib: c.kind === "pulse" && e.d >= 1.5 });
    }
  }
  // a few big moments use a real song from music/ (8-bit filtered) when it's there
  const SCENE_FILES = { champions: "we-are-the-champions", crisis: "crisis", fame: "story-of-my-life" };
  M.music = function (name) {
    if (radioOn && radioUser && name) return;   // you turned on the BAC Radio
    if (radioOn && !radioUser) { if (sceneName === name) return; stopRadio(true); }
    if (!ac || ac.state !== "running") { pendingSong = name; return; }
    if (name && SCENE_FILES[name]) { current = null; sceneName = name; fileSong(SCENE_FILES[name], false, SONGS[name] && SONGS[name].alias); return; }
    if (name && SONGS[name] && SONGS[name].alias) name = SONGS[name].alias;
    if (current && current.song.name === name) return;
    current = null;
    if (!name || !SONGS[name]) return;
    const song = compile(name); if (!song) return;
    current = { song, t0: ac.currentTime + 0.06, loopN: 0, idx: song.ch.map(() => 0) };
    if (!timer) timer = setInterval(schedule, 40);
    schedule();
  };
  M.musicName = () => (current ? current.song.name : null);

  // render a song or a list of sound effects to raw samples (for previews)
  M.renderOffline = async function (what, secs) {
    const sr = 44100, oc = new OfflineAudioContext(1, Math.ceil(sr * secs), sr);
    const saved = [ac, out, musicBus, sfxBus, voBus, radioBus, waves.slice(), noiseBuf, crushCurve, current];
    ac = oc; setupNodes(); setVolume();
    if (what.song) {
      const song = compile(what.song), spb = 60 / song.bpm;
      for (let loop = 0; loop * song.len * spb < secs; loop++) {
        const base = 0.05 + loop * song.len * spb;
        for (const c of song.ch) for (const e of c.ev) { const tt = base + e.t * spb; if (tt > secs) continue; if (c.kind === "noise") drum(musicBus, tt, e.n, c.vol); else tone(musicBus, tt, Math.max(0.03, e.d * spb * 0.92), freq(e.m), c.vol * (c.kind === "tri" ? 1.1 : 1), { duty: c.duty, wave: c.kind === "tri" ? "tri" : null, env: c.env, vib: c.kind === "pulse" && e.d >= 1.5 }); }
        if (!song.loop) break;
      }
    }
    if (what.sfx) { let t = 0.05; for (const n of what.sfx) { const list = SFX[n] || []; let end = 0; for (const x of list) { if (x[0] === "n") { const [, tt, d, v, o] = x; const src = oc.createBufferSource(), f = oc.createBiquadFilter(), g = oc.createGain(); src.buffer = noiseBuf; f.type = "highpass"; f.frequency.value = (o && o.hp) || 1000; g.gain.setValueAtTime(v, t + tt); g.gain.exponentialRampToValueAtTime(0.0001, t + tt + d); src.connect(f); f.connect(g); g.connect(sfxBus); src.start(t + tt); src.stop(t + tt + d + 0.02); end = Math.max(end, tt + d); } else { const [tt, d, f, v, o] = x; tone(sfxBus, t + tt, d, f, v, Object.assign({ env: "flat" }, o || {})); end = Math.max(end, tt + d); } } t += end + 0.35; } }
    if (what.cries) { const realAc = ac; let t = 0.05; for (const id of what.cries) { const save = ac.currentTime; void save; cryAt(id, t); t += 0.9; } void realAc; }
    [ac, out, musicBus, sfxBus, voBus, radioBus] = saved; saved[6].forEach((w, i) => { waves[i] = w; }); noiseBuf = saved[7]; crushCurve = saved[8]; current = saved[9];
    const buf = await oc.startRendering(); return buf.getChannelData(0);
  };

  /* ---------------- the songs (all original) ---------------- */
  const SONGS = M.SONGS = {
    title: { bpm: 132, chords: "C G Am F C G F,G C", bass: "oct8", drums: "rock", arp: "arp8",
      mel: "E5:8 G5 C6:4 B5:8 C6 D6:4 E6:4 D6:8 C6 B5:4 G5:4 A5:8 C6 E6:4 D6:8 C6 A5:4 F5:8 A5 C6:4 B5:8 A5 G5:4 E5:8 G5 C6:4 B5:8 C6 E6:4 D6:4 C6:8 B5 D6:4 G5:4 F5:8 A5 C6 A5 G5 B5 D6 B5 C6:2 -:4 G5:4" },
    intro: { bpm: 88, chords: "G D Em C G D C D", bass: "root2", drums: "none", arp: "arp8", av: 0.14,
      mel: "B4:4 D5:8 G5 F#5:4 E5:4 D5:4. A4:8 F#4:2 G4:4 B4:8 E5 D5:4 B4:4 C5:4. E5:8 G4:2 B4:4 D5:8 G5 A5:4 G5:4 F#5:4. E5:8 D5:2 E5:4 D5:8 C5 B4:4 A4:4 A4:4. B4:8 C5:4 F#4:4" },
    home: { bpm: 96, chords: "F Dm Bb C F Dm Gm,C F", bass: "root4", drums: "calm", arp: "arp8", av: 0.14,
      mel: "A4:4 C5 F5 E5:8 D5 C5:4 A4 D5:2 D5:4 F5:8 E5 D5:4 Bb4 C5:2. -:4 A4:4 C5 F5 G5:8 A5 G5:4 F5 D5:2 Bb4:4 D5 C5 E5 F5:2. -:4" },
    house: { alias: "home" },
    lobby: { bpm: 104, chords: "G C G D G C D G Em C G D Em C D D", bass: "walk", drums: "calm", arp: "arp8", av: 0.15,
      mel: "D5:4 G5:8 B5 A5:4 G5:8 F#5 E5:4 C5 E5 G5 D5:4 B4:8 D5 G5:4 B4 A4:2 F#4:4 A4 D5:4 G5:8 B5 A5:4 G5:8 A5 B5:4 C6:8 B5 A5:4 G5 F#5:4 E5:8 F#5 A5:4 F#5 G5:2. -:4 B4:4 E5:8 G5 F#5:4 E5 E5:4 C5 G5 E5 D5:4 B4 G5 D5 F#5:4. E5:8 D5:2 G5:4 E5:8 G5 B5:4 G5 A5:4 G5:8 E5 C5:4 E5 D5:4 F#5 A5 C6 B5:4 A5 F#5 D5" },
    route1: { bpm: 140, chords: "D G A D Bm G A A D G A F#m Bm G Em,A D", bass: "oct8", drums: "rock", arp: "arp8",
      mel: "F#5:8 A5 D6:4 C#6:8 B5 A5:4 B5:8 A5 G5:4 B5 D6 C#6:4 B5:8 A5 E5:4 A5 F#5:2 -:4 A4:8 D5 F#5:8 E5 D5:4 F#5:8 B5 A5:4 G5:8 F#5 E5:4 G5 B5 A5:4 C#6:8 A5 E5:4 C#5 E5:2 A4:4 C#5 D5:8 F#5 A5:4 D6 A5 B5:8 D6 B5:4 G5 D5 E5:8 A5 C#6:4 E6 C#6 C#6:4 A5:8 F#5 C#5:2 D5:8 F#5 B5:4 D6 B5 B5:8 A5 G5:4 D5 G5 E5:4 G5 A5 C#6 D6:2. -:4" },
    city: { bpm: 120, swing: 0.33, chords: "Bbmaj7 Gm7 Cm7 F7 Bbmaj7 Gm7 Cm7,F7 Bb Ebmaj7 Ebm Bb G7 Cm7 F7 Bb,G7 Cm7,F7", bass: "walk", drums: "shuffle", arp: "off", av: 0.16, duty: 1,
      mel: "D5:8 F5 A5 Bb5 A5:4 F5 G5:8 Bb5 D6:4 C6:8 Bb5 G5:4 Eb5:8 G5 Bb5:4 A5:8 G5 Eb5:4 F5:4 A5:8 C6 Eb6:4 C6 D6:4 C6:8 Bb5 A5 F5 D5:4 Bb5:4 A5:8 G5 D5:4 G5 Eb5:4 G5 F5 A5 Bb5:2. -:4 G5:8 Bb5 D6:4 Bb5 G5 Gb5:8 Bb5 Db6:4 Bb5 Gb5 F5:8 Bb5 D6:4 F6 D6 B5:4 D6:8 B5 G5:4 F5 Eb5:8 G5 C6:4 Bb5:8 G5 Eb5:4 F5:8 A5 C6:4 Eb6 A5 Bb5:4 D6 B5 G5 C6:4 Eb6 F6 A5" },
    center: { bpm: 92, chords: "C Am F G C Am Dm,G C", bass: "root2", drums: "none", arp: "arp8", av: 0.13, duty: 1,
      mel: "E5:4 G5 C6 G5 A5:4 E5 C5 E5 F5:4 A5 C6 A5 G5:4. F5:8 E5:4 D5 E5:4 G5 C6 E6 D6:4 C6 A5 E5 F5:4 A5 G5 B5 C6:2. -:4" },
    mart: { bpm: 128, chords: "F Bb C F F Bb C F", bass: "oct8", drums: "basic", arp: "off", duty: 1,
      mel: "C5:8 F5 A5 F5 C6:4 A5 Bb5:8 D6 Bb5 F5 D5:4 F5 E5:8 G5 C6 G5 E5:4 C5 F5:4 A5 F5 -:4 A5:8 C6 F6:4 E6:8 D6 C6:4 D6:8 Bb5 F5:4 Bb5 D6 C6:8 E6 G6:4 E6:8 C6 G5:4 F5:2 -:2" },
    lab: { bpm: 100, chords: "Eb Cm Ab Bb Eb Cm Fm,Bb Eb", bass: "walk", drums: "calm", arp: "arp8", av: 0.14,
      mel: "G5:4 Bb5:8 G5 Eb5:4 Bb4 C5:4 Eb5:8 G5 C6:4 G5 Ab5:4 C6:8 Ab5 Eb5:4 C5 D5:4 F5 Bb5 D6 Eb6:4 D6:8 C6 Bb5:4 G5 C6:4 Bb5:8 G5 Eb5:4 C5 F5:4 Ab5 D5 F5 Eb5:2. -:4" },
    cafe: { bpm: 108, swing: 0.25, chords: "Am7 D7 Gmaj7 Cmaj7 F#m7b5 B7 Em7 E7", bass: "root2", drums: "bossa", arp: "off", av: 0.15, duty: 3,
      mel: "E5:4. C5:8 E5:4 G5 F#5:4. D5:8 C5:4 A4 B4:4. D5:8 F#5:4 A5 G5:2 E5:4 -:4 A5:4. F#5:8 E5:4 C5 D#5:4. F#5:8 A5:4 B5 G5:4. E5:8 D5:4 B4 G#4:2 B4:4 D5" },
    wild: { bpm: 150, chords: "Am F G Am Am F G E Dm Am F E Dm Am F,G E", bass: "oct8", drums: "battle", arp: "arp16", av: 0.14,
      mel: "A5:8 E5 A5 C6 B5 A5 E5:4 F5:8 A5 C6 F6 E6 C6 A5:4 G5:8 B5 D6 G6 F6 D6 B5:4 A5:4 C6 E6 A5 E6:8 D6 C6 B5 A5:4 E5 F5:8 G5 A5 C6 F6:4 C6 D6:8 C6 B5 A5 G5:4 B5 G#5:4 B5 E6 G#5 D6:4 A5:8 D6 F6:4 D6 C6:4 A5:8 C6 E6:4 C6 A5:4 F5:8 A5 C6:4 A5 B5:4 G#5:8 B5 E6:4 B5 F6:8 E6 D6 C6 A5:4 D6 E6:8 D6 C6 B5 A5:4 C6 C6:4 A5 D6 B5 E6:2 G#5:4 B5" },
    trainer: { bpm: 156, chords: "Dm Bb C A Dm Bb Gm A F C Dm A Bb F Gm,A Dm", bass: "oct8", drums: "battle", arp: "arp16", av: 0.14,
      mel: "D6:8 A5 F5 A5 D6:4 F6 E6:8 D6 Bb5:4 F5 Bb5 C6:8 G5 E5 G5 C6:4 E6 C#6:4 E6 A6 E6 F6:8 E6 D6 C6 A5:4 D6 D6:8 C6 Bb5 A5 F5:4 Bb5 G5:8 Bb5 D6 G6 F6:4 D6 E6:4 C#6 A5 E5 A5:4 C6:8 F6 E6:4 C6 G5:4 C6:8 E6 D6:4 C6 F6:4 D6:8 A5 F5:4 A5 E6:4 C#6:8 A5 E5:4 A5 D6:8 F6 D6 Bb5 F5:4 Bb5 C6:8 F6 C6 A5 F5:4 A5 Bb5:4 D6 C#6 E6 D6:2 A5:4 F5" },
    gym: { bpm: 162, chords: "Em C D B Em C Am B C D Em Em C D B B", bass: "oct8", drums: "battle", arp: "arp16", av: 0.14,
      mel: "E6:8 B5 G5 B5 E6 G6 F#6:4 E6:8 C6 G5 C6 E6:4 G6 F#6:8 D6 A5 D6 F#6:4 A6 G6:4 F#6 D#6 B5 B5:8 E6 G6 B6 A6 G6 E6:4 G6:8 E6 C6 G5 C6:4 E6 A5:8 C6 E6 A6 G6:4 E6 F#6:4 D#6 B5 F#5 G5:4 C6 E6 G6 F#6:4 D6 A5 F#5 G5:8 B5 E6 G6 B6:4 G6 E6:2 B5:4 G5 C6:8 E6 G6 E6 C6:4 G5 D6:8 F#6 A6 F#6 D6:4 A5 B5:8 D#6 F#6 B6 A6:4 F#6 D#6:4 F#6 B6 F#6" },
    rival: { bpm: 150, chords: "Gm Eb F D Gm Eb Cm,D Gm", bass: "oct8", drums: "rock", arp: "arp16", av: 0.13,
      mel: "G5:8 Bb5 D6 G6 F6 D6 Bb5:4 Eb6:8 D6 Bb5 G5 Eb5:4 G5 F5:8 A5 C6 F6 Eb6 C6 A5:4 D6:4 F#6 A6 F#6 G6:8 F6 D6 Bb5 G5:4 D6 Eb6:8 G6 Eb6 Bb5 G5:4 Bb5 C6:4 Eb6 D6 F#6 G6:2 D6:4 Bb5" },
    terrible: { bpm: 154, chords: "Cm Ab Fm G Cm Ab Db G", bass: "oct8", drums: "march", arp: "arp16", av: 0.13, duty: 1,
      mel: "C6:8 C6 Eb6 C6 G6:4 F#6 Ab5:8 C6 Eb6 Ab6 G6:4 Eb6 F5:8 Ab5 C6 F6 Eb6:4 C6 D6:4 B5 G5 B5 C6:8 G5 C6 Eb6 G6:4 C7 Bb6:8 Ab6 G6 Eb6 C6:4 Ab5 Db6:4 F6 Ab6 F6 G6:4 F6 D6 B5" },
    champions: { alias: "terrible" },
    crisis: { alias: "spotted" },
    fame: { alias: "victory" },
    victory: { bpm: 120, chords: "C F G C Am F G C", bass: "root4", drums: "march", arp: "arp8", av: 0.14,
      mel: "G5:8 G5 G5 E5 G5:4 C6 A5:8 A5 A5 F5 A5:4 C6 B5:8 B5 B5 G5 B5:4 D6 C6:2 G5 E6:4 C6:8 E6 A5:4 C6 F6:4 C6:8 F6 A5:4 C6 D6:4 B5:8 D6 G6:4 F6 E6:2 C6" },
    victoryWild: { bpm: 120, chords: "F Bb C F", bass: "root4", drums: "basic", arp: "arp8", av: 0.14,
      mel: "C6:8 A5 F5 A5 C6:4 F6 D6:8 Bb5 F5 Bb5 D6:4 F6 E6:8 C6 G5 C6 E6:4 G6 F6:2. -:4" },
    spotted: { bpm: 140, chords: "Em Em", bass: "oct8", drums: "rock", arp: "arp16", av: 0.12,
      mel: "E6:8 E6 - E6 G6 F#6 E6 D6 E6:4 B5 E6 -" },
    caught: { bpm: 120, loop: false, chords: "C C", bass: "root4", drums: "none", arp: "arp8", av: 0.14,
      mel: "C6:8 E6 G6 C7 B6 G6 E6 G6 C7:2. -:4" },
    evolve: { bpm: 110, chords: "Ab Fm Db Eb", bass: "root2", drums: "calm", arp: "none", duty: 1,
      mel: "C6:8 Eb6 Ab6 Eb6 C6 Eb6 Ab6 Eb6 C6 F6 Ab6 F6 C6 F6 Ab6 F6 Db6 F6 Ab6 F6 Db6 F6 Ab6 F6 Eb6 G6 Bb6 G6 Eb6 G6 Bb6 G6" },
    gymBuilding: { bpm: 120, chords: "E A B E C#m A B B", bass: "walk", drums: "basic", arp: "arp8", av: 0.14,
      mel: "B5:4 G#5:8 B5 E6:4 B5 C#6:4 A5:8 C#6 E6:4 C#6 D#6:4 B5 F#5 B5 G#5:2. -:4 E6:4 C#6:8 E6 G#6:4 E6 A5:4 C#6 E6 A6 F#6:4 D#6 B5 F#5 F#5:2 A5:4 D#6" },
    terribleBase: { bpm: 112, chords: "Cm Cm Ab G Cm Cm Db G", bass: "oct8", drums: "march", arp: "arp8", av: 0.13, duty: 1,
      mel: "C5:8 - Eb5 - G5:4 F#5 G5:8 - Eb5 - C5:4 B4 Ab4:4 C5:8 Eb5 Ab5:4 G5:8 F5 G5:2 B4:4 D5 C5:8 - Eb5 - G5:4 C6 Bb5:8 Ab5 G5 Eb5 C5:4 G4 Db5:4 F5 Ab5 F5 G5:4 F5:8 Eb5 D5:4 B4" },
    mccIsland: { bpm: 126, chords: "F Bb C F Dm Bb C C", bass: "walk", drums: "bossa", arp: "off", av: 0.15, duty: 0, mv: 0.5,
      mel: "C6:8 A5 F5 A5 C6:4 A5 D6:8 Bb5 F5 Bb5 D6:4 F6 E6:8 C6 G5 C6 E6:4 G6 F6:4 C6 A5 F5 D6:8 F6 A6:4 G6:8 F6 D6:4 Bb5:8 D6 F6:4 E6:8 D6 Bb5:4 C6:8 E6 G6:4 F6:8 E6 C6:4 E6:4 G6 Bb6 G6" },
    home2: { bpm: 112, swing: 0.2, chords: "Cmaj7 Am7 Dm7 G7 Cmaj7 A7 Dm7 G7", bass: "walk", drums: "shuffle", arp: "off", av: 0.14, duty: 1,
      mel: "E5:8 G5 B5:4 A5:8 G5 E5:4 C6:4. A5:8 G5:4 E5 F5:8 A5 C6:4 D6:8 C6 A5:4 B5:4. G5:8 F5:4 D5 E5:8 G5 C6:4 E6:8 D6 C6:4 C#6:4. E6:8 C#6:4 A5 D6:8 F6 E6 D6 C6:4 A5 B5:4 D6 G6:2" },
    harpy: { bpm: 132, swing: 0.15, chords: "Dm Dm A7 Dm Gm Dm A7 A7", bass: "oct8", drums: "shuffle", arp: "off", av: 0.13, duty: 2,
      mel: "D5:8 F5 A5:4 G5:8 F5 E5:4 D5:4 A4 D5:2 C#5:8 E5 A5:4 G5:8 E5 C#5:4 D5:2. A4:4 Bb5:8 A5 G5:4 D5:8 G5 Bb5:4 A5:4. F5:8 D5:4 F5 E5:8 G5 Bb5:4 A5:8 G5 E5:4 C#5:4 E5 A4:2" },
    hollow: { bpm: 92, chords: "C Am F G C Am Dm G", bass: "root2", drums: "calm", arp: "arp8", av: 0.12, duty: 1,
      mel: "E5:4 G5 C6:2 B5:4 A5 E5:2 F5:4 A5 C6:4. B5:8 D6:2 B5:2 G5:4 E5 C5 E5 A5:4. G5:8 E5:2 F5:4 A5 D6 C6 B5:2 G5:2" },
    choco: { bpm: 116, chords: "F Am Bb C F Dm Gm,C F", bass: "walk", drums: "bossa", arp: "arp8", av: 0.12, duty: 1,
      mel: "A5:4 C6 A5 F5 E5 A5 C6:2 D6:4 C6 Bb5 A5 G5:2. E5:4 A5:8 Bb5 C6:4 F6 C6 D6 A5 F5:2 G5:4 Bb5 E5 G5 F5:2 -:2" },
    park: { bpm: 140, chords: "C C G7 C F C G7 C", bass: "oct8", drums: "march", arp: "arp8", av: 0.11, duty: 2,
      mel: "G5:8 G5 E5:4 G5 C6 B5:8 C6 D6:4 C6:2 F5:8 F5 D5:4 F5 B5 A5:8 B5 C6:4 G5:2 A5:4 C6 F6 C6 E6:4 D6:8 C6 G5:2 F5:4 D6 B5 G5 C6:2 -:2" },
    boss: { bpm: 100, chords: "Cm Cm Ab G Cm Cm Fm G", bass: "oct8", drums: "march", arp: "arp8", av: 0.12, duty: 2,
      mel: "C5:4 Eb5 G5 Eb5 C5 G4 C5:2 Ab4:4 C5 Eb5 Ab5 G5:2 F5:4 D5 Eb5:8 F5 G5:4 C6 G5 Eb5 D5 C5:2 F5:4 Ab5 C6 F5 B4:2 G4:2" },
    league: { bpm: 126, chords: "Am F G Em Am F E E", bass: "oct8", drums: "march", arp: "arp8", av: 0.12, duty: 2,
      mel: "A5:4 C6 E6 C6 F6:4. E6:8 D6:4 C6 B5:4 D6 G6 F6 E6:2 B5:2 A5:4 C6 E6 A6 F6:4 E6 D6 C6 B5:4 E6 G#5 B5 E6:2 -:2" },
    champion: { bpm: 150, chords: "C G Am F C G F G", bass: "oct8", drums: "battle", arp: "arp16", av: 0.11, duty: 2,
      mel: "G5:8 C6 E6:4 G6 E6 D6:8 C6 B5:4 G5:2 A5:8 C6 E6:4 A6 G6 F6:4. E6:8 D6:2 E6:8 G6 C7:4 B6 G6 D6:8 E6 D6:4 B5:2 A5:4 C6 F6 A6 G6:4 F6 E6 D6" },
    wacroad: { bpm: 132, chords: "Dm Bb C Am Dm Bb A A", bass: "oct8", drums: "march", arp: "arp8", av: 0.11, duty: 2,
      mel: "D5:4 F5 A5 F5 Bb5:4. A5:8 G5:4 F5 E5:4 G5 C6 G5 A5:2 E5:2 D5:4 F5 A5 D6 D6:4. C6:8 Bb5:4 A5 A5:4 E5 C#5 E5 A5:2 -:2" },
    sad: { bpm: 80, chords: "Am F C G Am F G G", bass: "root2", drums: "none", arp: "arp8", av: 0.12,
      mel: "E5:2 C5:4 A4 F5:2 E5:4 C5 G5:2 E5:4 C5 D5:1 E5:2 C5:4 A4 C5:2 A4:4 F4 G4:2 B4:2 D5:1" },
  };

  /* ---------------- sound effects ---------------- */
  // each one is a list of [time(s), duration(s), freq, volume, options]
  const SFX = {
    move: [[0, 0.03, 1320, 0.25, { duty: 1 }]],
    tick: [[0, 0.02, 1760, 0.18, { duty: 1 }]],
    text: [[0, 0.015, 990, 0.1, { duty: 1 }]],
    select: [[0, 0.04, 990, 0.3, { duty: 2 }], [0.04, 0.06, 1480, 0.3, { duty: 2 }]],
    menu: [[0, 0.04, 784, 0.3, { duty: 2 }], [0.04, 0.05, 1175, 0.3, { duty: 2 }]],
    back: [[0, 0.04, 880, 0.3, { duty: 2 }], [0.04, 0.06, 587, 0.3, { duty: 2 }]],
    bump: [[0, 0.09, 110, 0.5, { duty: 2, slide: 70 }]],
    door: [[0, 0.06, 220, 0.3, { duty: 3, slide: 440 }], ["n", 0.05, 0.12, 0.25]],
    stairs: [[0, 0.05, 523, 0.3, { duty: 1 }], [0.07, 0.05, 440, 0.3, { duty: 1 }], [0.14, 0.05, 349, 0.3, { duty: 1 }]],
    jump: [[0, 0.12, 300, 0.3, { duty: 2, slide: 900 }]],
    spot: [[0, 0.05, 880, 0.35, { duty: 1 }], [0.06, 0.12, 1760, 0.35, { duty: 1 }]],
    run: [["n", 0, 0.25, 0.35, { hp: 2000 }], [0, 0.2, 600, 0.15, { duty: 1, slide: 200 }]],
    buy: [[0, 0.05, 1568, 0.3, { duty: 2 }], [0.06, 0.18, 2093, 0.3, { duty: 2 }]],
    item: [[0, 0.06, 1047, 0.3], [0.07, 0.06, 1319, 0.3], [0.14, 0.2, 1568, 0.3]],
    throw: [[0, 0.3, 400, 0.25, { duty: 1, slide: 1400 }]],
    shake: [[0, 0.04, 220, 0.4, { duty: 2 }], ["n", 0, 0.04, 0.3]],
    ballPop: [["n", 0, 0.08, 0.4, { hp: 800 }], [0, 0.1, 700, 0.3, { duty: 2, slide: 1400 }]],
    smash: [["n", 0, 0.3, 0.6, { hp: 300 }], [0, 0.15, 160, 0.3, { duty: 2, slide: 60 }]],
    cut: [["n", 0, 0.12, 0.45, { hp: 3000 }], [0.02, 0.1, 1200, 0.15, { duty: 0, slide: 2400 }]],
    push: [["n", 0, 0.35, 0.5, { hp: 120 }]],
    pc: [[0, 0.06, 1319, 0.25, { duty: 1 }], [0.08, 0.06, 1760, 0.25, { duty: 1 }], [0.16, 0.1, 2637, 0.25, { duty: 1 }]],
    pcOff: [[0, 0.06, 1760, 0.25, { duty: 1 }], [0.08, 0.12, 880, 0.25, { duty: 1 }]],
    save: [[0, 0.07, 784, 0.3], [0.08, 0.07, 988, 0.3], [0.16, 0.07, 1175, 0.3], [0.24, 0.22, 1568, 0.3]],
    hit: [["n", 0, 0.12, 0.6, { hp: 400 }], [0, 0.08, 220, 0.3, { duty: 2, slide: 90 }]],
    hitSuper: [["n", 0, 0.2, 0.8, { hp: 300 }], [0, 0.06, 330, 0.35, { duty: 2, slide: 110 }], [0.07, 0.1, 247, 0.35, { duty: 2, slide: 70 }]],
    hitWeak: [["n", 0, 0.08, 0.35, { hp: 1500 }]],
    faint: [[0, 0.5, 600, 0.3, { duty: 1, slide: 80 }]],
    exp: [[0, 0.5, 400, 0.15, { duty: 1, slide: 1600 }]],
    levelUp: [[0, 0.08, 1047, 0.3], [0.09, 0.08, 1319, 0.3], [0.18, 0.08, 1568, 0.3], [0.27, 0.3, 2093, 0.3, { vib: 1 }]],
    keyitem: [[0, 0.1, 784, 0.32], [0.1, 0.1, 784, 0.32], [0.2, 0.1, 784, 0.32], [0.3, 0.3, 1047, 0.32], [0.62, 0.12, 1319, 0.32], [0.74, 0.5, 1568, 0.32, { vib: 1 }], [0, 0.6, 196, 0.35, { wave: "tri" }], [0.62, 0.6, 262, 0.35, { wave: "tri" }]],
    heal: [[0, 0.12, 1047, 0.3], [0.13, 0.12, 1319, 0.3], [0.26, 0.12, 1568, 0.3], [0.39, 0.25, 2093, 0.3], [0.7, 0.12, 1568, 0.3], [0.83, 0.5, 2093, 0.3, { vib: 1 }], [0, 0.4, 262, 0.35, { wave: "tri" }], [0.39, 0.4, 392, 0.35, { wave: "tri" }], [0.83, 0.5, 523, 0.35, { wave: "tri" }]],
    heal2: [[0, 0.06, 1568, 0.25], [0.07, 0.06, 1760, 0.25], [0.14, 0.2, 2093, 0.25]],
    caught: [[0, 0.05, 1568, 0.3], [0.06, 0.25, 2093, 0.3]],
    evolved: [[0, 0.1, 1047, 0.3], [0.1, 0.1, 1319, 0.3], [0.2, 0.1, 1568, 0.3], [0.3, 0.1, 2093, 0.3], [0.45, 0.6, 2637, 0.3, { vib: 1 }]],
    shiny: [[0, 0.05, 2637, 0.25, { duty: 1 }], [0.06, 0.05, 3136, 0.25, { duty: 1 }], [0.12, 0.05, 3520, 0.25, { duty: 1 }], [0.2, 0.25, 4186, 0.25, { duty: 1 }]],
    whistle: [["n", 0, 1.0, 0.1, { hp: 3000 }], [0, 0.2, 587, 0.2, { duty: 2 }], [0, 0.2, 740, 0.16, { duty: 2 }], [0, 0.2, 880, 0.12, { duty: 1 }], [0.28, 0.7, 587, 0.2, { duty: 2, vib: 1 }], [0.28, 0.7, 740, 0.16, { duty: 2, vib: 1 }], [0.28, 0.7, 880, 0.12, { duty: 1, vib: 1 }]],
    screech: [["n", 0, 0.9, 0.35, { hp: 4000 }], [0, 0.85, 2600, 0.13, { duty: 1, slide: 1700 }], [0.05, 0.8, 3100, 0.1, { duty: 1, slide: 2300 }]],
    badge: [[0, 0.12, 784, 0.32], [0.13, 0.12, 988, 0.32], [0.26, 0.12, 1175, 0.32], [0.39, 0.3, 1568, 0.32], [0.72, 0.15, 1319, 0.32], [0.88, 0.7, 1568, 0.32, { vib: 1 }], [0, 0.39, 196, 0.35, { wave: "tri" }], [0.39, 0.33, 247, 0.35, { wave: "tri" }], [0.72, 0.85, 262, 0.35, { wave: "tri" }]],
    error: [[0, 0.1, 220, 0.3, { duty: 3 }], [0.11, 0.15, 185, 0.3, { duty: 3 }]],
  };
  M.sfx = function (name) {
    const c = init(); if (!c || c.state !== "running") return;
    const list = SFX[name]; if (!list) return;
    const t0 = c.currentTime + 0.01;
    for (const s of list) {
      if (s[0] === "n") { const [, t, d, v, o] = s; const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = noiseBuf; f.type = "highpass"; f.frequency.value = (o && o.hp) || 1000; g.gain.setValueAtTime(v, t0 + t); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + d); src.connect(f); f.connect(g); g.connect(sfxBus); src.start(t0 + t); src.stop(t0 + t + d + 0.02); continue; }
      const [t, d, f, v, o] = s; tone(sfxBus, t0 + t, d, f, v, Object.assign({ env: "flat" }, o || {}));
    }
  };

  /* ---------------- BACemon cries ---------------- */
  // every species gets its own cry from its name (so it never changes) and its size (big = low)
  function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
  M.cry = function (id, low) {
    const c = init(); if (!c || c.state !== "running") return;
    cryAt(id, c.currentTime + 0.01, low);
  };
  function cryAt(id, start, low) {
    const c = ac, sp = (window.DATA && DATA.SPECIES[id]) || {}, r = seeded(String(id));
    const wt = sp.wt || 20, base = 1100 / Math.pow(Math.max(0.5, wt), 0.22) * (0.8 + r() * 0.5) * (low ? 0.6 : 1);
    const parts = 2 + Math.floor(r() * 3), duty = Math.floor(r() * 4);
    let t = start;
    for (let i = 0; i < parts; i++) {
      const d = 0.06 + r() * 0.12, f1 = base * (0.7 + r() * 0.9), f2 = f1 * (0.5 + r() * 1.3);
      tone(sfxBus, t, d, f1, 0.28, { duty, slide: f2, env: "flat", vib: r() < 0.3 });
      if (r() < 0.35) { const src = c.createBufferSource(), g = c.createGain(); src.buffer = noiseBuf; src.playbackRate.value = 0.5 + r(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); src.connect(g); g.connect(sfxBus); src.start(t); src.stop(t + d + 0.02); }
      t += d * (0.7 + r() * 0.4);
    }
  };

  /* ---------------- voice lines from the BAC videos ---------------- */
  const voCache = {};
  async function loadBuf(url) {
    if (voCache[url] !== undefined) return voCache[url];
    voCache[url] = null;
    try { const res = await fetch(url); if (!res.ok) return null; const ab = await res.arrayBuffer(); voCache[url] = await new Promise((ok, no) => ac.decodeAudioData(ab, ok, no)); } catch (e) { voCache[url] = null; }
    return voCache[url];
  }
  function retroChain(dest) {
    const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), ws = ac.createWaveShaper();
    hp.type = "highpass"; hp.frequency.value = 220; lp.type = "lowpass"; lp.frequency.value = 3400; ws.curve = crushCurve;
    hp.connect(ws); ws.connect(lp); lp.connect(dest); return hp;
  }
  const VO_FILES = { approved: "audio/stumberr-approved.mp3", stumguarantee: "audio/stumberr-guarantee.mp3" };
  const voLast = {};
  // o.chance: how often it plays (0-1); o.cool: seconds before the same clip can play again
  M.vo = async function (name, o) {
    o = o || {};
    const c = init(); if (!c || c.state !== "running" || opt("vo", 1) === 0) return;
    if (o.chance !== undefined && Math.random() > o.chance) return;
    const now = c.currentTime, cool = o.cool === undefined ? 20 : o.cool;
    if (voLast[name] !== undefined && now - voLast[name] < cool) return;
    voLast[name] = now;
    const buf = await loadBuf(VO_FILES[name] || "poly/sfx/vo-" + name + ".mp3"); if (!buf) return;
    const src = c.createBufferSource(); src.buffer = buf;
    if (opt("retro", 1)) src.connect(retroChain(voBus)); else src.connect(voBus);
    src.start();
  };

  /* ---------------- the BAC Radio: songs from music/ through an 8-bit crusher ---------------- */
  // (the songs aren't part of BACemon; if a file isn't there, that station is just static)
  const STATIONS = M.RADIO = [
    { id: "moon-men", name: "Moon Men" }, { id: "best-day-of-my-life", name: "Best Day of My Life" }, { id: "mr-blue-sky", name: "Mr. Blue Sky" },
    { id: "monkeys-spinning-monkeys", name: "Monkeys Spinning Monkeys" }, { id: "terry-and-june", name: "Terry and June" }, { id: "story-of-my-life", name: "Story of My Life" },
    { id: "danse-morialta", name: "Danse Morialta" }, { id: "firework", name: "Firework" }, { id: "sweet-caroline", name: "Sweet Caroline" },
  ];
  let radioOn = null, radioEl = null, radioSrc = null;
  function crusher(dest) {
    const hp = ac.createBiquadFilter(), ws = ac.createWaveShaper(), lp = ac.createBiquadFilter(), lp2 = ac.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = 90; ws.curve = crushCurve; lp.type = "lowpass"; lp.frequency.value = 3800; lp.Q.value = 2; lp2.type = "lowpass"; lp2.frequency.value = 5200;
    hp.connect(ws); ws.connect(lp); lp.connect(lp2); lp2.connect(dest); return hp;
  }
  function fileSong(id, user, fallback, once) {
    const c = init(); if (!c) return false;
    stopRadio(true);
    const el = new Audio("music/" + id + ".mp3"); el.loop = !once;
    if (once) el.onended = () => { if (radioEl !== el) return; stopRadio(true); const m = M.curMap && M.curMap(); M.music(m ? m.def.music : fallback); };
    el.onerror = () => { if (radioEl !== el) return; stopRadio(true); if (user) { M.say && M.run && M.run(() => M.say("Just static... no signal on this station.")); const m = M.curMap && M.curMap(); M.music(m ? m.def.music : null); } else if (fallback) M.music(fallback); };
    try { radioSrc = c.createMediaElementSource(el); radioSrc.connect(crusher(radioBus)); } catch (e) { return false; }
    radioEl = el; el.play().catch(() => {});
    current = null; radioOn = id; radioUser = !!user;
    return true;
  }
  function stopRadio(quiet) { if (radioEl) { try { radioEl.pause(); } catch (e) { /* */ } radioEl = null; } if (radioSrc) { try { radioSrc.disconnect(); } catch (e) { /* */ } radioSrc = null; } radioOn = null; radioUser = false; sceneName = null; if (!quiet) { const m = M.curMap && M.curMap(); M.music(m ? m.def.music : "title"); } }
  // Songs from music/ also come on by themselves in places that would have speakers (the cafe, the pool party,
  // the theme park...): only sometimes, never back to back, and not the same few songs over and over.
  const avail = {}, amb = { last: -1e9, recent: [] };
  function hasFile(id) {
    if (avail[id] !== undefined) return Promise.resolve(avail[id]);
    return fetch("music/" + id + ".mp3", { method: "HEAD" }).then(r => (avail[id] = r.ok)).catch(() => (avail[id] = false));
  }
  M.ambientSong = async function (songs, o) {
    o = o || {};
    if (!ac || ac.state !== "running" || opt("amb", 1) === 0 || radioOn) return null;
    const now = ac.currentTime; if (now - amb.last < (o.cool || 180)) return null;
    if (Math.random() > (o.chance === undefined ? 0.35 : o.chance)) return null;
    const fresh = songs.filter(id => !amb.recent.includes(id)), pool = fresh.length ? fresh : songs;
    const id = pool[Math.floor(Math.random() * pool.length)];
    amb.last = now;
    if (!(await hasFile(id))) return null;
    for (let t = 0; t < 40 && M.busy; t++) await new Promise(r => setTimeout(r, 50));   // not in the middle of a cutscene
    if (M.busy || radioOn || (o.map && (!M.curMap() || M.curMap().id !== o.map)) || M.scene !== M.overworld) return null;
    if (!fileSong(id, false, o.fallback, true)) return null;
    amb.recent = [id].concat(amb.recent.filter(x => x !== id)).slice(0, 4);
    return (STATIONS.find(s => s.id === id) || { name: id }).name;
  };
  M.radio = { stations: STATIONS, play: id => { if (!ac || ac.state !== "running") return false; return fileSong(id, true); }, stop: () => stopRadio(false), on: () => (radioUser ? radioOn : null) };
})();
