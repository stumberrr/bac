/* ==========================================================================
   life/changelog.js  |  BACLife's "What's new" notes (shown from the BACLife menu)
   Every BAC game keeps its own notes: Keep the Call Alive's are in call/js/changelog.js, BACopoly's in poly/changelog.js.
   TO ADD AN UPDATE: put a new entry at the TOP of the list with the next number (one higher than the entry below it).
   Never change the number of an entry that is already live: players who haven't read it see a NEW badge
   in the BACLife menu and on the hub (index.html reads just the newest number from this file).
   ========================================================================== */
const LIFE_CHANGELOG = [
 {n:6, v:"1.2.3", date:"Dec 30, 2026", title:"Phones and the Home Screen app", items:[
  "📱 On a phone, and in the Home Screen app, a window’s ✕ stays at the top while you scroll, and nothing hides under the notch or the home bar.",
  "⬅️ Your phone’s Back button closes the window on top, or takes you back to the menu."
 ]},
 {n:5, v:"1.2.2", date:"Dec 28, 2026", title:"New profiles and scrollbars", items:[
  "🌐 Player profiles got a makeover, with their stamps (and how rare each one is) and highlights from every BAC game.",
  "📜 New scrollbars: always visible (phones too), so you can tell when your year’s story keeps going."
 ]},
 {n:4, v:"1.2.1", date:"Dec 28, 2026", title:"More stamps", items:[
  "📮 The Stamp Book has 22 new stamps (two of them for BACLife), a 🏆 stamp leaderboard, and an 🎁 Unlocks page where you can turn the headset off."
 ]},
 {n:3, v:"1.2", date:"Dec 28, 2026", title:"Stamps and golden bagels", items:[
  "📮 The BAC Stamp Book: one stamp collection for every BAC game. It’s in the menu.",
  "🥯 The daily golden bagel hunt: keep aging up and today’s golden bagel rolls in. Tap it! It doesn’t change your life at all, and lives still count for the leaderboards the same way.",
  "📰 BAC News: big moments from the other BAC games sometimes show up in your year.",
  "🎧 Win a boss fight in Keep the Call Alive to wear the Call Keeper headset here."
 ]},
 {n:2, v:"1.1", date:"Dec 20, 2026", title:"Blocks joins the call", items:[
  "👑 Blocks, the MCCI streamer of all time, replaces a caller who left the games. If that caller was your friend in a life you’re partway through, that friend is Blocks now, and your closeness carries over."
 ]},
 {n:1, v:"1.0", date:"Dec 20, 2026", title:"Welcome in!", items:[
  "🧬 BACLife is here: live a whole life in the BAC universe, one year at a time. Tap ➕ Age to grow up, and answer whatever life throws at you.",
  "⛏️ Find Minecraft, (maybe) read the terms of service, escape WAC and get the invite to BAC. Then hop in the call, go to the meetups (Vanilla Gorilla, Home 2, Hersheypark), and keep the call alive.",
  "😈 Timrek the Terrible shows up now and then. Beat him with the terms of service or the whole call behind you.",
  "🎬 Make videos and get followers, go to college, climb a career (Utensils Minus CEO, anyone?), find golden bagels and buy Mortimer’s House.",
  "🪦 Every life ends with an obituary and a ribbon. 🏅 35 achievements stay on your account across lives.",
  "🏆 Leaderboards for the richest life, the longest life, the most followers and the most achievements. Log in with your BAC account (the same one as the other games) and every life you finish counts.",
  "👥 Friends, 💡 suggestions and What’s new work just like in the other BAC games."
 ]},
];
