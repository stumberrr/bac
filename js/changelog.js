/* ==========================================================================
   changelog.js  |  "WHAT'S NEW" WINDOW + THE UNREAD BADGE
   TO ADD AN UPDATE: put a new entry at the TOP of CHANGELOG below, with the next number `n` (n always goes up by one). That's it:
   everyone who hasn't read it sees a glowing 🆕 button until they open the window. Brand-new players (under 2 minutes of play) never see a badge.
   ========================================================================== */
const CHANGELOG = [
 {n:12, v:"0.12", date:"Dec 12, 2026", title:"The cleanup update", items:[
  "⚙️ Settings screen: volume controls moved here, plus “Pause when I switch tabs” (on for everyone) and reel subtitles (off by default).",
  "⏸ Pause button, and 🌙 Lurk Mode: put the call on hold with no events, bosses or bagels. You still click and buy, but earn only 25%, and it doesn’t count for Hands Off.",
  "CC subtitles on the reels (when the subtitle files are installed).",
  "Autoclicker detector rebuilt: fast clicking, drag clicking, trackpads and phones are no longer flagged, and you always get a warning first.",
  "“Stumberr Approved” on every right trivia answer, and “The Stumberrr guarantee has been given” on your first Platinum medal.",
  "When you send a suggestion and it gets fixed or added, you’ll get a pop-up about it.",
  "The real Comic Sans look everywhere, a new BAC icon, and a much cleaner phone layout.",
  "Removed the “Perfect connection!” golden bagel result.",
  "New: this What’s new window."]},
 {n:11, v:"0.11", date:"Dec 11, 2026", title:"Friends", items:[
  "Friend requests, a friends-only leaderboard, and a browsable list of players to add.",
  "Turn-based games against friends: Tic-Tac-Toe, Connect Four, Dots and Boxes and Rock Paper Scissors, with win records."]},
 {n:10, v:"0.10", title:"Minigames keep the call going", items:[
  "Minigames no longer pause the call. Stability drains while you play, so pick your moment.",
  "Connection stability can drop below 35% now."]},
 {n:9, v:"0.9", title:"Profiles and interruptions", items:[
  "Richer profile pages (things you haven’t met yet show as “?”) and clickable “who has this achievement” lists.",
  "Nine rare interruptions that pop up on the main screen, each with its own achievement.",
  "A 💡 Suggestions button. Log in to send one."]},
 {n:8, v:"0.8", title:"Arcade and achievement rarity", items:[
  "18 minigames you meet through the story, with medals and an Arcade tab for leaderboards.",
  "Achievement rarity percentages among logged-in players.",
  "Profile pictures."]},
 {n:7, v:"0.7", title:"Accounts and music", items:[
  "Log in with Discord, Google, or a username and password. Cloud saves and leaderboards.",
  "A new soundtrack and a volume mixer."]},
 {n:6, v:"0.6", title:"Legacy rework", items:[
  "Legacy is now a web of nodes you spend points in, balanced so it never snowballs.",
  "Reel rewatch income removed. Everyone was rebalanced and compensated."]}
];
(() => {
const KEY = "bac-seen-news", top = CHANGELOG[0].n;
const ls = { get: () => { try { return +localStorage.getItem(KEY) || 0; } catch (e) { return 0; } }, set: v => { try { localStorage.setItem(KEY, String(v)); } catch (e) {} } };
let seen = ls.get();
if (!seen && S.play < 120) { seen = top; ls.set(top); }                // a brand-new player has nothing to catch up on
const btn = document.createElement("button"); btn.id = "news-open"; btn.innerHTML = '<span class="ic">🆕</span><span class="lb"> What’s new</span><i class="newsdot" id="newsdot" hidden></i>';
btn.setAttribute("aria-label", "What’s new"); $("morelist").insertBefore(btn, $("morelist").firstChild);
const m = document.createElement("div"); m.className = "modal"; m.id = "newsm";
m.innerHTML = '<div class="box newsb"><div class="vmh"><h2>🆕 What’s new</h2><button id="newsx" aria-label="Close">✕</button></div><div id="newsl"></div></div>';
document.body.appendChild(m);
const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
function badge() { const un = seen < top; $("newsdot").hidden = !un; $("more-btn").classList.toggle("hasnew", un); btn.classList.toggle("glow", un); }
function show() {
  $("newsl").innerHTML = CHANGELOG.map(e => `<section class="nws${e.n > seen ? " fresh" : ""}"><h3>v${esc(e.v)} · ${esc(e.title)}${e.n > seen ? ' <span class="newtag">NEW</span>' : ""}</h3>${e.date ? `<div class="small">${esc(e.date)}</div>` : ""}<ul>${e.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul></section>`).join("");
  m.classList.add("show"); $("newsl").scrollTop = 0;
  seen = top; ls.set(top); badge();                                       // the NEW tags stay for this viewing, the badge goes away
}
btn.onclick = () => { const mm = $("more"); if (mm) mm.classList.remove("open"); show(); };
$("newsx").onclick = () => m.classList.remove("show"); m.onclick = e => { if (e.target === m) m.classList.remove("show"); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && m.classList.contains("show")) m.classList.remove("show"); });
badge();
})();
