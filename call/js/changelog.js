/* ==========================================================================
   changelog.js  |  "WHAT'S NEW" WINDOW + THE UNREAD BADGE
   TO ADD AN UPDATE: put a new entry at the TOP of CHANGELOG below, with the next number `n` (n always goes up by one). That's it:
   everyone who hasn't read it sees a glowing 🆕 button until they open the window. Brand-new players (under 2 minutes of play) never see a badge.
   ========================================================================== */
const CHANGELOG = [
 {n:68, v:"1.65", date:"Dec 30, 2026", title:"Phones and the Home Screen app", items:[
  "📱 Playing from your Home Screen (or on any phone)? Every window now keeps a way out in reach, and your phone’s Back button closes the window on top instead of leaving the game.",
  "🏠 Tap the BAC logo to get to all the BAC games."
 ]},
 {n:67, v:"1.64", date:"Dec 28, 2026", title:"Stamp rarity, new profiles and scrollbars", items:[
  "👥 Every stamp shows what % of players have it, just like achievements here. Tap a stamp to see how many players have it, and who.",
  "🌐 BAC profiles got a makeover: highlights from every game, their Stamp Book with their rarest stamps, and their place on the stamp leaderboard. Open one with 🌐 BAC profile on a leaderboard profile, or tap someone on the stamp leaderboard.",
  "📜 New scrollbars everywhere: always visible (phones too), so you can tell when there’s more to scroll. You can drag them, too.",
  "📮 In the Stamp Book, ‹ › arrows show when there are more tabs, and ▼ More stamps shows when a page keeps going."
 ]},
 {n:66, v:"1.63", date:"Dec 28, 2026", title:"More stamps and a stamp leaderboard", items:[
  "📮 22 new stamps (75 in all), with a few new shapes. Everything you’ve already done counts, so check your book: you might have new ones waiting.",
  "🏆 A stamp leaderboard: the 🏆 tab in the Stamp Book. The most stamps wins, and a tie goes to whoever got there first.",
  "🐾 Call Buddy: earn a Gym badge in BACemon and a BACemon hangs out next to your call. Tap it to meet another one.",
  "✨ Have a Bagel Day seven days in a row and your Hey, look! button turns gold.",
  "🎁 A new Unlocks page in the Stamp Book shows everything stamps unlock in each BAC game, with switches to turn things off.",
  "🧭 Each page shows the stamp you’re closest to, a finished page gets a postmark, and the book itself gets fancier as it fills up.",
  "Stamps are still just for fun: they don’t change your income or anything else in the game."
 ]},
 {n:65, v:"1.62", date:"Dec 28, 2026", title:"Stamps, bagels and visitors", items:[
  "📮 The BAC Stamp Book: one stamp collection for every BAC game, in fun shapes (some are gold, a few are holographic). Open it from the ⋯ menu. Everything you’ve already done counts, so you might have stamps waiting!",
  "🥯 The daily golden bagel hunt: one golden bagel hides in each BAC game every day. Here, the day’s first golden bagel wears a little 📮. Find all four in one day for a Bagel Day, and keep a streak going.",
  "🐾 Every so often, something from BACemon wanders along the bottom of the call. Keep an eye out.",
  "📰 BAC News: big moments from the other BAC games now and then show up in the ticker line.",
  "🎧 Win a boss fight here to unlock a headset for your character in BACLife.",
  "Stamps are just for fun: they don’t change your income or anything else in the game."
 ]},
 {n:64, v:"1.61", date:"Dec 20, 2026", title:"Blocks joins the call", items:[
  "👑 Say hi to Blocks, the MCCI streamer of all time! Blocks replaces a caller who left the games, with his own picture and upgrades. Anything you had for that caller, callers, upgrades, cards and achievements, is Blocks now, so nothing is lost.",
  "🎲 RNGdle stays exactly the same, it just goes by RNGdle now. Your rolls, badges and streak are untouched.",
  "🗳️ Blocks’ mayor perk is \"Crown Grind\": more critical hits, more lucky bagels and a little extra income."
 ]},
 {n:63, v:"1.60", date:"Dec 20, 2026", title:"Compare, and friends everywhere", items:[
  "⚖️ Compare: open anyone’s profile and tap ⚖️ Compare to see your stats side by side, including BACopoly and your friend game record against them.",
  "👥 Your friends list works everywhere now: the BAC home page has a 👥 Friends button next to your account, and BACopoly has one in its menu."
 ]},
 {n:62, v:"1.59", date:"Dec 20, 2026", title:"Out of beta (version fix)", items:[
  "🛠️ Fixed: the version number still looked like a beta (0.61). Keep the Call Alive left beta with the Legacy rework on Dec 9, so that update is now v1.0 and every update since counts up from there. This one is v1.59.",
  "That’s all: your save, Legacy and cards are untouched."
 ]},
 {n:61, v:"1.58", date:"Dec 18, 2026", title:"BACopoly and the game hub", items:[
  "🎲 New game: BACopoly! The BAC board game: buy BAC’s best moments and inside jokes, upgrade them and bankrupt your friends. Play against bots, or online with friends using your BAC account and friends list. Watch out for Timrek the Terrible. BACopoly has its own 📰 What’s new in its menu.",
  "🐸 Timrek the Terrible finally shows his face: his picture replaces the 🎩 in his boss fight, his events, Pong With Timrek and everywhere else he turns up.",
  "🏠 The front page is now a game hub where you pick Keep the Call Alive or BACopoly. Keep the Call Alive works exactly as before, and ⋯ → 🏠 All BAC games takes you back to the hub.",
  "The two games are separate: nothing you win in one carries over to the other, and your Keep the Call Alive save, Legacy and cards are untouched."
 ]},
 {n:60, v:"1.57", date:"Dec 16, 2026", title:"Bacgammon, menus and warnings", items:[
  "🎲 New friend game: Bacgammon! Real backgammon against a friend: roll, hit lone checkers, bring all 15 home and bear them off first. Draw offers and wagers work in it too (suggested by Horsey2800).",
  "🛑 Menus are safe now. While you have Stats, Legacy, Settings, Cards and the other menus open, your connection holds steady and no events, bosses or call-ending surprises start (suggested by Horsey2800). If you wander off for 10+ minutes with a menu open, the call carries on normally.",
  "⚠️ If you are in a minigame or the Friends window and your call is about to end, a warning banner drops down from the top with a countdown (suggested by BrandonMP611).",
  "🐴 The Horsey2800 mayor perk is now \"Hey, Look Stampede\": stronger Hey, look! clicks, more critical hits and easier bosses (suggested by Horsey2800)."
 ]},
 {n:59, v:"1.56", date:"Dec 14, 2026", title:"New caller: Foxc08", items:[
  "🧊 Meet Foxc08, the pro Rubik's cuber! He joins the shop right after EthanChannel, filling the big price gap before Dan, and he sits in the right order in achievements and cards too. He has his own upgrades, achievements, BAC cards (4 new cards, so the full binder is now 108) and a mayor perk (Speedcuber).",
  "🗳️ Foxc08 can run for mayor starting with tomorrow's election.",
  "⏩ Reworked the golden bagel's Time surge. It used to give a flat +6 call hours (under a minute of waiting). Now the call runs 8x faster for 20 seconds (about a day of call time, more with Frenzy Forever) and your connection steadies by 25. It shows up as a chip with a countdown like the other boosts."
 ]},
 {n:58, v:"1.55", date:"Dec 13, 2026", title:"Trade notifications", items:[
  "🔔 You now get a pop-up when a friend sends you a card trade, and when a friend accepts or declines one of yours. It shows up the next time the game checks (when you come back to the tab, or every few minutes)."
 ]},
 {n:57, v:"1.54", date:"Dec 13, 2026", title:"See your friends' cards", items:[
  "👀 In Cards → Trade, pick a friend and press “See their cards and spares” to browse their whole collection and which cards they have spares of.",
  "🔁 When you ask for a card in a trade, you now only see cards your friend actually has a spare of, so you can't ask for something they can't give."
 ]},
 {n:56, v:"1.53", date:"Dec 13, 2026", title:"Trade up and down", items:[
  "🔁 Mixed-rarity trades! In Cards → Trade you can now trade up: give 3 spare cards of one rarity for 1 card of the next rarity up, or trade down: 1 card for 3 of the rarity below. 1 for 1 swaps of the same rarity still work too (suggested by BrandonMP611).",
  "💰 Card wagers can be mixed the same way: wager 3 spares and your friend matches with 1 card of the next rarity up (or 3 of the same), or wager 1 card and they match with 1 of the same rarity or 3 of the rarity below. The winner takes all."
 ]},
 {n:55, v:"1.52", date:"Dec 13, 2026", title:"Wagers in friend games", items:[
  "💰 You can now wager on friend games! When you press Play, pick a wager: 5, 10 or 25 🎟️ tokens, or one of your spare BAC Cards. Your friend has to accept first. The winner takes everything, and a draw gives it all back. Wagers are the same size for both of you, so players at any level can play each other fairly. You can start 3 wagered games a day.",
  "⏱️ Wagered games have a move clock: 24 hours per move. If you keep waiting until the last minute, your own clock gets shorter (down to 6 hours). If your clock runs out you lose the game, so nobody can stall a wager forever (suggested by BrandonMP611).",
  "♻️ New “Spares” view in Cards → Collection: see every duplicate you own, how many spares, and what they are worth if you recycle them."
 ]},
 {n:54, v:"1.51", date:"Dec 13, 2026", title:"Trading BAC Cards", items:[
  "🔁 You can now trade BAC Cards with your friends! Open Cards, then Trade: offer one of your spare cards for a card of the same rarity (foils only for foils). You always keep one copy of every card you own, and you can finish 5 trades a day.",
  "🏅 Two new Cards achievements for trading (suggested by BrandonMP611)."
 ]},
 {n:53, v:"1.50", date:"Dec 13, 2026", title:"BAC Cards", items:[
  "🃏 BAC Cards! Every caller now has a collectable card in 4 rarities (Common, Rare, Epic, Legendary) and any card can drop as a shiny ✦ foil. Open “Cards” in the ⋯ menu. You need to be logged in, because your collection lives on your account.",
  "🎁 Everyone gets a free pack every day (New York time) plus a starter gift. Cards have nothing to do with commitment, so new players and veterans collect at the same speed. You also earn 🎟️ tokens for achievements and for finished friend games, and tokens buy more packs.",
  "🏅 Collect sets (all of one caller, all of one rarity, the whole binder) for small permanent income bonuses, new Cards achievements, and a Cards leaderboard. Trading and wagers are coming in the next updates (suggested by BrandonMP611)."
 ]},
 {n:52, v:"1.49", date:"Dec 13, 2026", title:"Mayor history", items:[
  "📜 The Mayor screen now has a “Mayor history” button: who was mayor on each past day, how many votes they won with, and who has been mayor the most.",
  "🏛️ Every candidate now shows whether they have been mayor before and how many times."
 ]},
 {n:51, v:"1.48", date:"Dec 13, 2026", title:"Offer a draw in friend games", items:[
  "🤝 You can now offer a draw in any friend game, Tic-Tac-Teleport included. Your friend gets Accept and Decline buttons, and just making a move counts as a no. You can offer up to 3 times per game (suggested by BrandonMP611)."
 ]},
 {n:50, v:"1.47", date:"Dec 13, 2026", title:"Mayors: a new election every day", items:[
  "🏛️ Mayor elections! Every day (New York time) 5 callers run for mayor. Open “Mayor” in the ⋯ menu, check their perks and vote (you need to be logged in to vote, and you can change your vote until midnight). The winner becomes mayor for the next day and their small perks apply to everyone, logged in or not. Every caller has their own mayor with 3 perks. The first mayor takes office at midnight tonight, so voting is open now.",
  "❌ The ✕ button on the Friends panel can no longer get hidden behind your phone’s address bar, and it is bigger (suggested by BrandonMP611)."
 ]},
 {n:49, v:"1.46", date:"Dec 13, 2026", title:"Rebalance fix for click builds, Lurk Mode income and bagels over the Friends panel", items:[
  "⚖️ Rebalance, round two: callers earn more (about 15% more than the last version) and Legacy \u201CHey, look! stronger\u201D nodes give a lot more income, so players who built around clicking are back to about the income they had before the first rebalance. Hey, look! can also pay more with a big click build.",
  "🌙 Lurk Mode now keeps a trickle of income (a quarter of normal) coming in while you are around. It pauses after 10 minutes with no tap or click, so it can't be left on overnight, and the banner counts down (suggested by Horsey2800).",
  "🎁 When an idea of yours is added you now get a thank-you gift of an hour of income, and half an hour when a bug you reported is fixed (suggested by Horsey2800).",
  "🥯 Bagels now appear in front of the Friends panel instead of hiding behind it."]},
 {n:48, v:"1.45", date:"Dec 13, 2026", title:"Chess, Tic-Tac-Teleport, effect timers and automatic updates", items:[
  "♟️ New friend game: Chess! The whole game: castling, en passant, promotion, check, checkmate and draws.",
  "🌀 Tic-Tac-Toe is now Tic-Tac-Teleport: nine tic-tac-toe boards in one. The square you play in sends your friend to that board. Win boards to win the game. If nobody gets three boards in a row, whoever has the most boards wins, so it never ends in a tie. (Tic-Tac-Toe games you already started can still be finished.)",
  "👑 Checkers: you no longer have to capture when you can. A jump you have started still has to be finished.",
  "⏱ Frenzies, boosts and penalties now show up as little timers under your connection bar, with a countdown. A frozen call shows how long it has been frozen (suggested by Horsey2800).",
  "🥯 New pictures for the golden, counterfeit and winter bagels.",
  "🔄 When a new version is out, the banner now counts down from 5:00. At zero the game reloads itself, but only at a quiet moment (never in the middle of an event, boss, minigame, cutscene or popup). Your progress is saved first, and you can tap the banner to update right away."]},
 {n:47, v:"1.44", date:"Dec 13, 2026", title:"Hey, look! buffed for Legacy click builds", items:[
  "🖱 Your Legacy \u201CHey, look! stronger\u201D nodes now raise how much one Hey, look! can pay a lot more, so a big click build really pays off again (a heavy build can earn about as much from clicking as from its callers).",
  "📈 Callers earn a bit more again (+18%). Players who don't click much are not affected by the click change."]},
 {n:46, v:"1.43", date:"Dec 13, 2026", title:"Rebalance: callers earn more, Hey, look! matters less", items:[
  "🧘 Clicking is no longer the main way to earn. Every Hey, look! now pays a small share of your income per second, so you can click less and still do well. It still helps, it just isn't required (suggested by bagel❄️).",
  "📈 All callers earn much more commitment, so the game moves faster, especially early on.",
  "🎧 Headsets now also give +8% income each, and Legacy \u201CHey, look! stronger\u201D nodes also give extra income, so your upgrades and Legacy points keep their value.",
  "Call stability is unchanged: Hey, look! still heals it the same, and the drain is the same."]},
 {n:45, v:"1.42", date:"Dec 13, 2026", title:"Fairer late-game achievements and Hide completed in the progress page", items:[
  "☑️ The Achievement progress page has a “Hide completed” checkbox too (it shares the setting with the main list).",
  "🔧 One of the secret achievements could get out of reach late in the game. It is fair at any stage now (no spoilers!).",
  "⚡ Quick Draw is now “beat Timrek averaging 7 clicks a second”. Timrek gets more clicks to beat with every win, so the old “3/4 of the time left” got harder the more you won.",
  "Fast Forward and Time Warp now use real running time for the call, so leaving the game idle can’t shorten them."]},
 {n:44, v:"1.41", date:"Dec 13, 2026", title:"Hide the achievements you already have", items:[
  "☑️ The Achievements page has a “Hide the ones I have” checkbox, so you only see what is left to earn."]},
 {n:43, v:"1.40", date:"Dec 13, 2026", title:"Fruit Loops Crush: shapes, powerups and a second per match", items:[
  "🍩 Every colour in Fruit Loops Crush now has its own shape (circle, square, triangle, diamond, hexagon, star), so they are easy to tell apart.",
  "💥 Powerups: match 4 in a row for a line blaster (clears its row or column), match 5 for a rainbow (swap it with any loop to clear every loop of that colour), or match an L or T shape for a bomb (clears the 3x3 around it). They set each other off in chains.",
  "⏱ Every match now adds a full second to the call. To keep it from going on forever, the call also drains faster the longer you last.",
  "Medals stay at 2,500 / 5,000 / 8,000 / 12,000."]},
 {n:42, v:"1.39", date:"Dec 13, 2026", title:"Day 100/200/300 scene, rarity sort and a fairer Fruit Loops Crush", items:[
  "🎆 Reaching 100, 200 and 300 days in a call now plays a short scene: the logo counts up, flashes and turns into its new colors. You watch it the first time; after that you can skip it.",
  "📊 The Achievements page has an Order menu: by category, most common first, or rarest first. Every tier of a line is its own row.",
  "🍩 Fruit Loops Crush: the call time ran out far too fast, so you now start with 40 seconds instead of 22, every cleared loop gives more time back, and you can hold up to 45 seconds. You can also swipe a loop toward its neighbour to swap (two taps still work), and animations are quicker. Medals are now 2,500 / 5,000 / 8,000 / 12,000.",
  "⏱ Active time now pauses after 10 minutes with no tap or key, so leaving the tab open overnight no longer adds hours. The old play-time check (time that counted while the call clock was not running) ran again for everyone, so anyone it missed gets corrected on their next load.",
  "👆 Clicks that look like an autoclicker (a flagged run, or 3+ minutes of clicking with no pause at all) no longer count toward friend challenges, and they no longer keep Active time running. Normal clicking is unaffected.",
  "🐛 Fixed (reported by Horsey2800): clicking through the suggestion pop-ups and What’s new could cost you the call if an event started meanwhile. The game now pauses while those pop-ups are open, and suggestion notices wait for a quiet moment.",
  "Achievement tooltips no longer say every achievement gives +1%."]},
 {n:41, v:"1.38", date:"Dec 13, 2026", title:"Easier Platinum medals in the arcade", items:[
  "🐦 Two Birds is much gentler: bigger gaps, softer flaps, slower pipes. Medals are now 60 / 150 / 300 / 500.",
  "🍩 Fruit Loops Crush gives more time back for every loop you clear, so Gold and Platinum are reachable.",
  "🂡 BAC Cards pays 20 per card your opponents are still holding (was 15). Medals are now 500 / 560 / 620 / 700, so Platinum means winning while they hold 10 cards between them.",
  "Platinum is a bit lower in Crossy Call (65), Geometry Dash-In (520), Name That Caller (720) and The Long Call (360). Octopus Invaders is now 400 / 800 / 1,300 / 1,900, so Platinum means clearing all three waves (a full clear always scores at least 1,980). Medals you already have stay yours."]},
 {n:40, v:"1.37", date:"Dec 13, 2026", title:"More arcade achievements", items:[
  "🏆 New arcade achievements: Platinum in every minigame (The Perfect Cabinet), and Gold or better in 3, 9 and every minigame.",
  "The top medal achievement used to ask for 80 medals, but there are only 72 to find, so it now asks for 60 (Medal Hoarder). Likewise “Joystick Jockey” asked for 20 beaten minigames when there are 18, so it now asks for 15. Nobody could have had either.",
  "Every achievement now shows its own income bonus on its row, instead of the old “original vs newer” explanation. The four easy early ones (10 and 30 minutes played, first video reel, 5 reels) used to give nothing and now give +0.2% like the rest."]},
 {n:38, v:"1.35", date:"Dec 12, 2026", title:"What’s new opens after an update", items:[
  "After an update, the What’s new window now opens by itself the first time you play (once the call is quiet), so you can see what changed without hunting for the button."]},
 {n:37, v:"1.34", date:"Dec 12, 2026", title:"Faster update notice", items:[
  "The “new version is out” banner now checks every minute (and when you come back to the tab), so it shows up soon after an update is published."]},
 {n:36, v:"1.33", date:"Dec 12, 2026", title:"Platinum medals give permanent income", items:[
  "💎 Every minigame you have a Platinum medal in now gives +1% income forever (on top of the +0.5% for beating it). It counts for everyone who already has Platinums."]},
 {n:35, v:"1.32", date:"Dec 12, 2026", title:"Movable and resizable windows", items:[
  "🪟 On a computer you can now drag the Friends panel and the minigame window by their title bars to move them (double-click the title bar to put it back). The spot is remembered.",
  "A ⤢ button on both makes them bigger. The Friends panel has three sizes; on a phone it just goes full height."]},
 {n:34, v:"1.31", date:"Dec 12, 2026", title:"Update button really updates", items:[
  "The “A new version is out” button now does a full refresh (like Ctrl+Shift+R), so it can’t keep showing the old version from the browser’s cache."]},
 {n:33, v:"1.30", date:"Dec 12, 2026", title:"Gift senders and a tidier Stats page", items:[
  "🎁 Gifts now tell you who sent them, both when they are waiting and when you open them.",
  "The Stats page now lists every income bonus (minigame clears, medals and Legacy nodes were missing), so the rows add up to the total multiplier."]},
 {n:32, v:"1.29", date:"Dec 12, 2026", title:"Buy buttons follow the call color", items:[
  "The ×1 / ×10 / ×100 buy buttons now change color with the call, like the rest of the game. Thanks BrandonMP611!"]},
 {n:31, v:"1.28", date:"Dec 12, 2026", title:"Play time clean-up", items:[
  "Players who stopped playing before the active time fix now have their idle time removed too, so the Active time leaderboard is fair for everyone."]},
 {n:30, v:"1.27", date:"Dec 12, 2026", title:"Legacy: the far reaches", items:[
  "🕸️ The Legacy web keeps going! Past the tip of every arm there is now a chain of five new nodes, then four Mythic nodes that join neighbouring arms, and one last node at the very end. 45 new nodes in all.",
  "New kinds of bonus: critical Hey, look! clicks, a second revive, longer frenzies, income from every minigame medal and every Legacy node you own, a bigger daily bonus, and slower minigame drain.",
  "They cost a lot on purpose, and each step costs about 1.5x the one before. Nothing you own changed. A new achievement for owning every single node; “The whole web” still means the original 93."]},
 {n:29, v:"1.26", date:"Dec 12, 2026", title:"Friend challenges", items:[
  "⚔️ Challenge a friend from the Friends panel: for 24 hours, whoever gains more Hey, look clicks (or active time) wins. Everyone starts from zero, so being far ahead gives no head start. It is just for fun, with no reward except bragging rights.",
  "New achievements for challenges won."]},
 {n:28, v:"1.25", date:"Dec 12, 2026", title:"Daily gifts for friends", items:[
  "🎁 You can now send each friend one free gift a day from the Friends panel. A gift gives them income ×1.5 for 5 minutes, and it is the same for everyone no matter who sends it. You can open up to 3 gifts a day, and the boost never builds past 15 minutes.",
  "Your first 3 gifts each day also give you a little commitment. New achievements for gifts sent."]},
 {n:27, v:"1.24", date:"Dec 12, 2026", title:"Friends leaderboard", items:[
  "👥 The leaderboards now have a Friends tab (when you are logged in): see how you rank against just your friends on every board, even if they keep their profile private."]},
 {n:26, v:"1.23", date:"Dec 12, 2026", title:"Daily bonus pop-up", items:[
  "🎁 The first time you open the game each day, a pop-up now tells you exactly what the daily bonus gives you and lets you claim it right there. It waits for videos, minigames and other pop-ups to finish first."]},
 {n:25, v:"1.22", date:"Dec 12, 2026", title:"Daily bonus", items:[
  "🎁 A daily bonus is in the ⋯ menu: a few minutes of income plus a short ×2 boost, once per day. Log in to claim it. The day resets at midnight New York time.",
  "New achievements for days claimed (they don’t have to be in a row, so there is no streak to lose)."]},
 {n:24, v:"1.21", date:"Dec 12, 2026", title:"Update notice", items:[
  "When a new version of the game is out while you’re playing, a small banner now lets you reload with one tap, so you never run an old version by accident."]},
 {n:23, v:"1.20", date:"Dec 12, 2026", title:"18 new achievements", items:[
  "New 🕹️ Minigames achievements: games beaten, medals earned and Platinum medals.",
  "Easy early goals for your first hour (play for 10 and 30 minutes, unlock your first reels), plus two silly ones: pause the game, and try Lurk Mode.",
  "If you already qualify you get them straight away."]},
 {n:22, v:"1.19", date:"Dec 12, 2026", title:"Arcade dot and Legacy preview", items:[
  "A red dot now shows on the 🕹️ Arcade tab when you have a minigame you haven’t tried yet.",
  "Until your first Legacy point, the Legacy tab shows how close you are to it (it appears once you’ve earned 1 billion)."]},
 {n:21, v:"1.18", date:"Dec 12, 2026", title:"Fairer play time", items:[
  "Play time now only counts while your call is actually running. Time spent paused, on the lost-call screen, watching a video or popup, or in Lurk Mode no longer adds to it. The “Time played” leaderboard and stats are now called “Active time”. Play time that was already counted while idle has been corrected once, so a time-played achievement or two may need to be earned again."]},
 {n:20, v:"1.17", date:"Dec 12, 2026", title:"Safer minigames", items:[
  "While a minigame is open, your connection now drains five times slower, so you won’t lose the call in the middle of a game. It still drains, and “Hey, look!” still heals it. Thanks Ahlaan and BrandonMP611!"]},
 {n:19, v:"1.16", date:"Dec 12, 2026", title:"Friends list order", items:[
  "Your friends list now shows whoever synced most recently at the top. Friends who are online around the same time are sorted A to Z."]},
 {n:18, v:"1.15", date:"Dec 12, 2026", title:"Snow Day rework", items:[
  "Legacy node 🌨️ Snow Day (formerly Winter Coat) now makes winter bagels show up twice as often (it used to make freezes thaw faster). Everyone who already owns it gets the new effect automatically, nothing to refund."]},
 {n:17, v:"1.14", date:"Dec 12, 2026", title:"Better arcade medals", items:[
  "Arcade medals now pay more the further you are: up to 20 minutes of income, or a share of everything you have earned, whichever is bigger. Thanks Horsey2800!",
  "Medals still pay once ever, so replaying the arcade never farms anything."]},
 {n:16, v:"1.13", date:"Dec 12, 2026", title:"Menus you can always close", items:[
  "Fixed menus (like Account) that couldn’t be closed on phones: the Close button no longer hides under the status bar or notch.",
  "Your phone’s Back button now closes the open menu instead of leaving the game."]},
 {n:15, v:"1.12", date:"Dec 12, 2026", title:"Five new games with friends", items:[
  "Reversi, Checkers, Mancala, Gomoku and Battleship, all turn-based against your friends, with win records like the others.",
  "Battleship keeps both fleets hidden. Checkers makes you capture when you can, and the board turns so your pieces are always at the bottom."]},
 {n:14, v:"1.11", date:"Dec 12, 2026", title:"The cleanup update", items:[
  "⚙️ Settings screen: volume controls moved here, plus “Pause when I switch tabs” (on for everyone) and reel subtitles (off by default).",
  "⏸ Pause button, and 🌙 Lurk Mode: put the call on hold with no events, bosses or bagels. You can still click and buy, but nothing comes in by itself (only clicks earn, and for less), and it doesn’t count for Hands Off.",
  "CC subtitles on the reels (when the subtitle files are installed).",
  "Autoclicker detector rebuilt: fast clicking, drag clicking, trackpads and phones are no longer flagged, and you always get a warning first.",
  "“Stumberr Approved” on every right trivia answer, and “The Stumberrr guarantee has been given” on your first Platinum medal.",
  "When you send a suggestion and it gets fixed or added, you’ll get a pop-up about it.",
  "The real Comic Sans look everywhere, a new BAC icon, and a much cleaner phone layout. The buttons across the top stay one size.",
  "Removed the “Perfect connection!” golden bagel result.",
  "New: this What’s new window."]},
 {n:13, v:"1.10", date:"Dec 10, 2026", title:"Friends", items:[
  "Friend requests, a friends-only leaderboard, and a browsable A to Z list of players to add.",
  "Turn-based games against friends: Tic-Tac-Toe, Connect Four, Dots and Boxes and Rock Paper Scissors, with win records."]},
 {n:12, v:"1.9", date:"Dec 10, 2026", title:"Richer profiles, and minigames keep the call going", items:[
  "Profile pages show much more, and anything you haven’t met yet shows as “?” so nothing gets spoiled.",
  "Unknown callers show a “?” picture. The achievement tooltip shows how rare each one is, and rarity lists show who has it.",
  "Minigames no longer pause the call. Stability drains while you play, so pick your moment, and the connection can fall below 35% now."]},
 {n:11, v:"1.8", date:"Dec 10, 2026", title:"Interruptions and suggestions", items:[
  "Nine rare interruptions that happen on the main screen, each with its own achievement.",
  "A 💡 Suggestions button (log in to send one)."]},
 {n:10, v:"1.7", date:"Dec 10, 2026", title:"Profile pictures and password login", items:[
  "Pick a profile picture for your account.",
  "Log in with just a username and password, for networks where Discord and Google are blocked."]},
 {n:9, v:"1.6", date:"Dec 9, 2026", title:"Achievement rarity", items:[
  "Every achievement shows what percent of players have it.",
  "The numbers stay accurate as more people play."]},
 {n:8, v:"1.5", date:"Dec 9, 2026", title:"Minigames and the Arcade", items:[
  "18 minigames you meet through the story, with Bronze to Platinum medals that pay out once.",
  "An Arcade tab with high scores and leaderboards."]},
 {n:7, v:"1.4", date:"Dec 9, 2026", title:"A new soundtrack", items:[
  "Six new songs, and music is more present around the game.",
  "A volume mixer: master, music, reels and random clips."]},
 {n:6, v:"1.3", date:"Dec 9, 2026", title:"Achievements and caller earnings", items:[
  "New achievements, and the date-specific secret achievements were removed.",
  "Each caller shows how much it has earned for you.",
  "A gentle reminder to log in if you’re playing logged out."]},
 {n:5, v:"1.2", date:"Dec 9, 2026", title:"Speed fixes", items:[
  "Several rounds of lag fixes so the game stays smooth during long calls."]},
 {n:4, v:"1.1", date:"Dec 9, 2026", title:"Accounts", items:[
  "Log in with Discord or Google (up to three Google logins per account, one Discord).",
  "Unique custom leaderboard names, with the linked Discord name shown on profiles so nobody can impersonate someone.",
  "Cloud saves, and a privacy page."]},
 {n:3, v:"1.0", date:"Dec 9, 2026", title:"Legacy rework", items:[
  "Legacy is now a web of nodes you spend points in, balanced so it never snowballs.",
  "Reel rewatch income was removed. Everyone was rebalanced and compensated."]},
 {n:2, v:"0.2", date:"Dec 9, 2026", title:"Balance passes", items:[
  "Connection drain and Legacy were tuned so long calls stay challenging."]},
 {n:1, v:"0.1", date:"Dec 9, 2026", title:"Open beta", items:[
  "Keep the call alive with Hey, look!, buy callers and upgrades, and survive Timrek and the events.",
  "Watch the story reels, collect achievements, and climb the leaderboards."]}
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
let showAll = false;
function render(was) {
  const list = showAll ? CHANGELOG : CHANGELOG.filter((e, i) => i === 0 || e.n > was), older = CHANGELOG.length - list.length;
  $("newsl").innerHTML = list.map(e => `<section class="nws${e.n > was ? " fresh" : ""}"><h3>v${esc(e.v)} · ${esc(e.title)}${e.n > was ? ' <span class="newtag">NEW</span>' : ""}</h3>${e.date ? `<div class="small">${esc(e.date)}</div>` : ""}<ul>${e.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul></section>`).join("")
    + (older > 0 ? `<button class="big" id="newsall">📜 Past updates (${older} more)</button>` : (showAll ? '<button id="newsall">Show less</button>' : ""));
  const b = $("newsall"); if (b) b.onclick = () => { showAll = !showAll; render(was); if (showAll) $("newsl").scrollTop = 0; };
}
function show() {
  showAll = false; render(seen); m.classList.add("show"); $("newsl").scrollTop = 0;
  seen = top; ls.set(top); badge();                      // the NEW tags stay for this viewing, the badge goes away
}
btn.onclick = () => { const mm = $("more"); if (mm) mm.classList.remove("open"); show(); };
/* The first time you are on the game after an update (for example right after pressing the "new version" banner), the What's new window opens by itself once, as soon as nothing else is going on. */
let wantNews = seen < top;
setInterval(() => {
  if (!wantNews || document.hidden || m.classList.contains("show")) return;
  if (cutOn || ended || pickOpen || mgOpen || boss || catchC || ev || document.querySelector(".modal.show, .frp.show")) return;
  wantNews = false; show();
}, 2500);
$("newsx").onclick = () => m.classList.remove("show"); m.onclick = e => { if (e.target === m) m.classList.remove("show"); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && m.classList.contains("show")) m.classList.remove("show"); });
badge();

/* ---------- "A new version is out": every few minutes, look at the published changelog.js. If its newest update number is higher than the one this page loaded with,
   the page is out of date, so show a small banner (never an automatic reload: the player decides when). Pushing an update with a new changelog entry is all it takes (it can take a minute or two for GitHub Pages to publish it, then the banner shows within a minute). ---------- */
let stale = false, lastCheck = 0;
const bar = document.createElement("button"); bar.id = "newver"; bar.hidden = true; bar.textContent = "✨ A new version is out. Tap to reload.";
let staleAt = 0, auto = 0, warned = false;   // staleAt: when we first saw the banner. After AUTO_MS the page reloads itself, but only at a quiet moment (never during an event, boss, minigame, cutscene or popup)
const AUTO_MS = 5 * 60 * 1000;
const quiet = () => { try { return !document.querySelector(".modal.show, #ntcm.show, #newsm.show, #dailym.show, #msc.show") && !cutOn && !boss && !catchC && !ev && !pickOpen && !mgOpen && !ivA && !ended && stab >= 30 && !Aud.busy(); } catch (e) { return false; } };
bar.onclick = async () => {   // like Ctrl+Shift+R: first re-download every file of the game past the browser cache, THEN reload (a plain reload can keep using the old cached scripts)
  try { save(); } catch (e) {}
  bar.textContent = "Updating…"; bar.disabled = true;
  const urls = [location.pathname, ...[...document.querySelectorAll("script[src], link[rel=stylesheet][href], link[rel=manifest][href]")].map(e => e.getAttribute("src") || e.getAttribute("href"))].filter(u => u && !/^([a-z]+:)?\/\//i.test(u));
  try { await Promise.race([Promise.all(urls.map(u => fetch(u, { cache: "reload" }).catch(() => {}))), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
  location.reload();
}; document.body.appendChild(bar);
function autoTick() {   // the countdown on the banner; at zero it waits for a quiet moment, then reloads like the button does
  if (bar.disabled) return;
  const left = AUTO_MS - (Date.now() - staleAt), sec = Math.max(0, Math.ceil(left / 1000));
  bar.classList.toggle("urgent", left < 60000);
  if (left > 0) bar.textContent = "✨ New version out. Updating in " + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0") + " (tap to update now)";
  else { bar.textContent = "✨ Updating at the next quiet moment… (tap to update now)"; if (quiet()) { clearInterval(auto); bar.onclick(); } }
  if (left < 60000 && !warned) { warned = true; try { toast("The game will reload in about a minute to get the new version. Your progress is saved."); } catch (e) {} }
}
async function versionCheck() {
  if (stale || document.hidden || Date.now() - lastCheck < 30000) return; lastCheck = Date.now();
  try {
    const r = await fetch("call/js/changelog.js?_=" + Date.now(), { cache: "no-store" }); if (!r.ok) return;
    const m = (await r.text()).match(/CHANGELOG\s*=\s*\[\s*\{\s*n\s*:\s*(\d+)/);
    if (m && +m[1] > top) { stale = true; bar.hidden = false; staleAt = Date.now(); auto = setInterval(autoTick, 1000); autoTick(); }
  } catch (e) {}
}
setTimeout(versionCheck, 15000); setInterval(versionCheck, 60 * 1000);   // GitHub Pages needs a minute or two after a push to publish, so look every minute (it is one small file)
document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(versionCheck, 1500); });
addEventListener("focus", () => setTimeout(versionCheck, 1500)); addEventListener("online", () => setTimeout(versionCheck, 1500));
})();
