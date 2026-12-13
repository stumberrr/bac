/* ==========================================================================
   main.js  |  START-UP. Runs last, after everything else is loaded.
   ========================================================================== */
recompute();
if (S.rs < 0) S.rs = S.st;            // first launch: start the "replay after a new call" pointer
checkDone(true);
applyTheme(); build(); tiles(); renderStory(); realUi(); fitText($("logo"),"BAC"); ui(); Aud.status(); checkAch();
setInterval(tick, 1000);              // the game loop
setInterval(realUi, 1000);            // the live real-call clock
setInterval(migNotice, 1500);         // one-time Legacy-rework announcement
setInterval(()=>{ if (!cutOn && !ended && !boss && Math.random() < .02) say(QUIPS[Math.random()*QUIPS.length|0]); }, 3000);
addEventListener("pagehide", save);
if (ptNote) setTimeout(() => { toast("⏱️ " + ptNote); ptNote = ""; }, 5000);   // one-time notice after the play-time correction
