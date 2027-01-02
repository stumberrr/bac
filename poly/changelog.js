/* ==========================================================================
   poly/changelog.js  |  BACopoly's "What's new" notes (shown from the BACopoly menu)
   Every BAC game keeps its own notes: Keep the Call Alive's are in call/js/changelog.js.
   TO ADD AN UPDATE: put a new entry at the TOP of the list with the next number (one higher than the entry below it).
   Never change the number of an entry that is already live: players who haven't read it see a NEW badge
   in the BACopoly menu and on the hub (index.html reads just the newest number from this file).
   ========================================================================== */
const POLY_CHANGELOG = [
 {n:16, v:"2.1", date:"Dec 30, 2026", title:"Your pace, your keys", items:[
  "🌀 Pick how often chaos events happen: every round, or every 2, 3, 5 or 10 rounds. Minigames can be rarer too: every 10 or 15 rounds.",
  "🎈 A new way to play, Chill party: a minigame every 10 rounds, a chaos event every 5, items and bets.",
  "🎁 Items are easier to use: tap one in the bar above Roll to see what it does and use it. Items that work by themselves show there too, and a player's window lists their items.",
  "⌨️ On a computer, press Space or Enter to roll, walk your piece and end your turn.",
  "🎨 The Locker shows how you get every cosmetic, even the ones you already have.",
  "⏱️ Inactive games time out: an online game ends once nobody has made a move for an hour (nothing counts from it), and an empty lobby closes after 2 hours. No more piles of old games.",
  "The BAC jar shows just its amount on its square now."
 ]},
 {n:15, v:"2.0.2", date:"Dec 30, 2026", title:"New titles from BACemon", items:[
  "🏷️ Five new titles in the 🎨 Locker, unlocked by BACemon's new Nuzlocke and Soul Link stamps: Nuzlocker, Hardcore, Soul Bound, Nuzlocke Legend and Unbreakable."
 ]},
 {n:14, v:"2.0.1", date:"Dec 30, 2026", title:"Phones and the Home Screen app", items:[
  "📱 On a phone, and in the Home Screen app, a window’s ✕ stays at the top while you scroll, and nothing hides under the notch or the home bar.",
  "⬅️ Your phone’s Back button closes the window on top or goes back a screen. In a game, press it twice to leave, so a stray swipe can’t take you out."
 ]},
 {n:13, v:"2.0", date:"Dec 30, 2026", title:"BACopoly 2.0", items:[
  "🎮 Minigames! Turn them on in the rules (or play 🎉 Party or 🌀 BAC chaos) and every few rounds everyone plays the same quick minigame for a little ₵. There are 15, from Complete the Bridge to Bagel Golf. Practice any of them from 🎮 Minigames in the menu.",
  "⚔️ Bets, on by default: instead of a trade, put something up against someone else’s and settle it with a coin flip, a high roll, rock paper scissors, a quick draw or a minigame. Bots bet too, and they trade more.",
  "🌀 BAC chaos, rebuilt: a chaos spinner opens every round with one of 22 events, like Rent Frenzy, Reverse Call, Bagel Rain, Robin Hood and Server Hop.",
  "🎁 Items: mystery boxes on the board hold 20 different items, from Triple Dice to an Ironman Suit that blocks a rent. Hold three, use one a turn.",
  "🎲 Lots of new house rules, now in tidy sections: the BAC die, housing shortage, auction everything, overtime, comeback bonus, welcome home, snake eyes, PVPHQ run-ins, taxes by worth, bail and BAC jar amounts, and how terrible Timrek is.",
  "✨ A makeover: property names on two lines, clearer owners, the 🏺 BAC jar’s amount right on its square, net-worth bars, dice that darken the sides they didn’t land on, and a roomier phone layout.",
  "🏅 The end of a game shows awards, a net-worth chart and 🔁 Rematch (online too).",
  "🎨 The Locker: change or buy cosmetics without leaving your game. New dice, rings, titles, piece trails, win effects and board themes, and lots of them unlock with stamps from the other BAC games.",
  "📮 3 new stamps, 14 new achievements and 28 new cards.",
  "👀 Switching tabs no longer pauses your game, and when you come back you skip straight to now instead of watching everyone’s moves."
 ]},
 {n:12, v:"1.11", date:"Dec 28, 2026", title:"New profiles and scrollbars", items:[
  "🌐 Player profiles got a makeover: highlights from every BAC game, their stamps (with how rare each one is) and their place on the stamp leaderboard.",
  "📜 New scrollbars: always visible (phones too), so you can tell when there’s more to scroll, like in the For sale card or the game log.",
  "👥 Every stamp in the Stamp Book shows what % of players have it."
 ]},
 {n:11, v:"1.10", date:"Dec 28, 2026", title:"Mortgage to buy", items:[
  "🏦 The Mortgage for auctions rule is now Mortgage to buy or bid (still on by default). Land on a property you can’t afford and you can mortgage right in its For sale card and buy it, so it never goes to auction. 🏦 Mortgage & buy does it in one tap, or pick what to mortgage yourself.",
  "🔨 Auctions are easier too: type the bid you want, even more than your cash. The window shows what it will mortgage, and 🏦 Mortgage & bid does it in one tap.",
  "🤖 Bots mortgage to buy the last property of a set as well.",
  "🥯 New in the 🛍️ Shop, unlocked by stamps from the other BAC games: a Bagel Day ring, and the BACemon Champion and Boss Hunter titles.",
  "📮 The Stamp Book has 22 new stamps and a 🏆 stamp leaderboard."
 ]},
 {n:10, v:"1.9", date:"Dec 28, 2026", title:"No time limit, and stamps", items:[
  "♾️ New games have no round limit by default: play until one player is left. Want a time limit? Pick 20, 40 or 80 rounds in the rules (the old 40-round game is the ⏱️ 40 rounds preset now).",
  "🏦 New house rule, on by default: Mortgage for auctions. On your turn to bid you can sell upgrades and mortgage properties to raise the money first (🏦 in the auction window). Turn it off to bid only with the cash you have. Bots use it too, to finish their sets. Games already going keep their old rules.",
  "📮 The BAC Stamp Book: one stamp collection for every BAC game, from the menu.",
  "🥯 The daily golden bagel hunt: grab a golden bagel off the board in any game to find today’s BACopoly bagel. Find all four (one in each BAC game) for a Bagel Day.",
  "🎲 BACemon dice: earn a Gym badge in BACemon to unlock them in the 🛍️ Shop.",
  "📰 BAC News on the menu, and a new card in each deck."
 ]},
 {n:9, v:"1.8", date:"Dec 20, 2026", title:"Blocks joins the board", items:[
  "👑 Blocks, the MCCI streamer of all time, is a new piece! Blocks replaces a caller who left the games, in the same spot on the piece list.",
  "🎲 The RNGdle cards and squares are still here, same as before."
 ]},
 {n:8, v:"1.7", date:"Dec 20, 2026", title:"Going once, going twice", items:[
  "🔨 Auctions are out loud now: starting with whoever passed on the property, the bidding goes around the table. On your turn, raise by at least ₵10 or drop out. The last bidder standing buys it.",
  "Liked the old way? Pick Sealed bids under Auctions in the house rules. (Games already going keep the auctions they started with.)",
  "🛠️ Fixed: “Go back 3 spaces” walked your piece almost all the way around the board instead of 3 squares back.",
  "🛠️ Fixed: the +10 and −10 buttons in an auction could add up more than 10 after a few auctions."
 ]},
 {n:7, v:"1.6", date:"Dec 20, 2026", title:"Use it or lose it", items:[
  "💤 Stop playing your turns in an online game and a bot takes over for you, like before. Now there’s a 👋 I’m back button that works any time, even when it isn’t your turn.",
  "⏱️ In public games you get one minute to tap it. After that your seat is up for grabs: anyone watching can take it over, and if someone does, it counts as a loss for you. Come back before anyone takes it and it’s still yours."
 ]},
 {n:6, v:"1.5", date:"Dec 20, 2026", title:"Levels, coins and the shop", items:[
  "🎖️ Levels: every game you finish earns XP, and your level bar sits at the top of the menu. Longer games, wins and playing against other people earn more. Solo games against bots count too (60%, up to 8 a day). Log in to start earning.",
  "🪙 Coins come from XP, from every new level and from achievements. Spend them in the 🛍️ Shop on dice skins, a ring around your piece and a title under your name. Everyone sees them in online games, and some only unlock at a level or with an achievement.",
  "🏅 27 achievements, from Full Set and Crowned to Timrek’s Nightmare and Wrecking Ball. The 🏆 Leaderboards have new Achievements and Level tabs.",
  "Already played ranked online games? You start with 100 XP for each one, plus the achievements your record already earns.",
  "💡 A suggestion that gets added now earns 200 coins as a thank-you (a bug report that gets fixed: 100)."
 ]},
 {n:5, v:"1.4", date:"Dec 20, 2026", title:"Public games", items:[
  "🔎 Browse games: online games are public now (unless you switch off 🌐 Public game in the rules). 🌐 Play online lists open lobbies you can join and games you can watch.",
  "👀 Watch any public game live. While you watch, you can take over any seat a bot is playing, and if someone leaves you get first dibs on their seat (whoever says yes first gets it).",
  "Taking over a seat part-way is just for fun: those games don’t count for your spot on the leaderboards. Leaving still counts as a loss for whoever left."
 ]},
 {n:4, v:"1.3", date:"Dec 20, 2026", title:"Friends and rivals", items:[
  "👥 Friends, right in the BACopoly menu: see your friends, answer requests and add people. It’s the same list as Keep the Call Alive’s, and the BAC home page has a 👥 Friends button next to your account too.",
  "⚔️ Rivalries: tap any player on the leaderboards, in a lobby or in a game to see their page. It shows their stats from both games, who finished ahead each time you two played a ranked game together, and your last few games against them. Records start counting with this update.",
  "⚖️ Compare: put your stats next to anyone’s, row by row, for BACopoly and Keep the Call Alive.",
  "💡 Suggest something: send ideas and bug reports from the menu. You’ll get a pop-up here when they’re answered."
 ]},
 {n:3, v:"1.2", date:"Dec 20, 2026", title:"Pay your way", items:[
  "💸 Owe more than you have? A window opens where you pick which upgrades to sell and which properties to mortgage, with a meter showing how close you are. 🏦 Raise it for me is only on the quick pace now.",
  "🏳️ No more going bankrupt while you could still pay: Go bankrupt only shows up when even selling everything wouldn’t cover it. Had enough? 🏳️ Give up, and a bot plays your seat for the rest of the game.",
  "🏦 New house rule, off unless you turn it on: Bankruptcy goes to the bank. A bankrupt player’s properties go back on the market for anyone to buy, instead of to whoever they owed.",
  "🔒 Online ratings now show a meter: your rating appears on the leaderboard after 3 ranked games. After a long break (a month without a ranked game while lots of others are played) a rating slowly drains back toward 1000.",
  "🤝 Trade offers don’t tell you whether they look good or bad any more. You still see what a deal does to everyone’s sets.",
  "🛠️ Fixed: the camera could stay zoomed in and cut off cards, pop-ups now stay in the middle of the board, and the Trades tab updates as soon as someone answers."
 ]},
 {n:2, v:"1.1", date:"Dec 20, 2026", title:"Your turn, your hands", items:[
  "🎲 Roll for real: hold Roll (or shake your phone), let go, and 3D dice tumble across the board. Then tap the board to walk your piece yourself (you can turn that off in ⚙️).",
  "🔍 Landing somewhere opens it up big: the full picture, the inside joke behind it, the rent and all five upgrades.",
  "🏠 Upgrades you can see: houses and a crown on the board, a name for every upgrade, and an 🏗️ Upgrade button as soon as you own a whole set.",
  "🎨 Every player has a color, and each property is framed in its owner’s color with their face on it. The ones still for sale show their price.",
  "⛶ A bigger board, a full screen button, and a camera that follows your piece.",
  "🐢 Your turns are slower and easier to follow (relaxed, normal or quick in ⚙️). Bot turns stay quick.",
  "⏳ Longer games: 40 rounds by default, or 20, 80, or until one player is left. Pick a way to play: Quick, Standard, Long, Classic or BAC chaos.",
  "👋 Welcome In! now pays ₵100 for passing it and ₵200 for landing right on it (you can change that in the house rules).",
  "🤝 Trades show what a deal does to everyone’s sets, offers you get come with a quick verdict, and you’ll see a big DEAL! or NOPE when someone answers. No more peeking at what a bot will say.",
  "🎬 New moments for new call days, Timrek’s entrance, doubles, completed sets, upgrades and more.",
  "🛠️ Fixed: Welcome In! and the BACopoly logo were cut off at the bottom, and player colors never showed up."
 ]},
 {n:1, v:"1.0", date:"Dec 19, 2026", title:"BACopoly is here!", items:[
  "🎲 The BAC board game: buy BAC’s places, moments and inside jokes, upgrade them, and bankrupt your friends.",
  "🤖 Play against up to 5 bots with no login, or 🌐 online with friends using your BAC account: invite them from your friends list or share a 5-letter code.",
  "🏠 22 properties in 8 sets, from Humble Abodes (Mortimer’s House, Timrek’s Lab) to Meetup Spots (Vanilla Gorilla, Home 2), plus the four BAC videos and the two SMPs.",
  "🃏 RNGdle and Call Milestones cards full of callers and moments from the call. Get stuck in We Are Committed, and watch out for Timrek the Terrible and his counterfeit bagels.",
  "🎬 Clips, music and voice lines from the BAC videos, and colors that move from Day 0 to Day 300 as a game goes on.",
  "⚙️ House rules: auctions, the BAC jar, first lap, rent in WAC, even upgrades, three doubles and more.",
  "🏆 Leaderboards for online games."
 ]},
];
