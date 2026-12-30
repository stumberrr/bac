/* BACemon: What's new. Newest first. Never change an entry once it's out (n is how the game knows what you've read). */
const MON_CHANGELOG = [
 {n:16, v:"1.3.6", date:"Dec 30, 2026", title:"Game over", items:[
  "🪦 Losing a Nuzlocke or Soul Link run brings up a proper GAME OVER screen with your fallen BACemon on it. It comes up right away, even in the middle of a battle, and in a Soul Link also when it's your partner's team that's wiped out.",
  "🔁 From there: TRY AGAIN (same rules, and in a Soul Link with the same partner), NEW RULES, a look at the GRAVEYARD, KEEP PLAYING the file as a normal game, or back to the TITLE SCREEN."
 ]},
 {n:15, v:"1.3.5", date:"Dec 30, 2026", title:"Bagel means business", items:[
  "🥊 After your first battle with Bagel, losing to him counts: you black out like in any trainer battle, and he waits where you met him for a rematch. What he has for you comes once you beat him.",
  "🛡️ In a Nuzlocke or Soul Link, Bagel doesn't heal your team after your battles with him anymore, so the damage carries over."
 ]},
 {n:14, v:"1.3.4", date:"Dec 30, 2026", title:"Soul Links in sync", items:[
  "🔗 Soul Links sync in about a second now: catches, names and falls get across right away. If the connection drops, it says so, and everything catches up once it's back.",
  "💔 When your partner's BACemon falls, yours falls right away, even in the middle of a battle (it doesn't get another turn), and no battle starts until a fall that's on its way has happened.",
  "🏷️ The two BACemon in a pair share one name. If your partner named theirs first, yours gets that name with no naming screen. If you both name yours at the same moment, the first name to reach the server is the one for both.",
  "⚖️ Anything you both do at the same moment goes to whoever did it first: meeting the same BACemon, naming a pair, catching from the same evolution line.",
  "💬 The messages that slide in at the top of the screen show in full now (long ones were cut off), and the ? marks in them are gone."
 ]},
 {n:13, v:"1.3.3", date:"Dec 30, 2026", title:"Fair finds", items:[
  "🔁 Nuzlocke and Soul Link: a BACemon you already have doesn't count as an area's first encounter. A whole evolution line counts, and in a Soul Link so does anything in your partner's BACedex. Keep looking, and if nothing you can find there is new, that area just has no catch for you, so you never get stuck.",
  "🐛 Fixed: in a Soul Link, a wild BACemon you met right after a \"waiting for your partner\" message could turn into a battle where you couldn't catch it, with no reason given."
 ]},
 {n:12, v:"1.3.2", date:"Dec 30, 2026", title:"Lucky Bagels and the Arcade", items:[
  "🥯 Lucky Bagels work differently now: eat one and your BACemon get 1.5x EXP from battles for the next 30 minutes of play. Each one after that adds 30 more minutes, up to 3 hours, and the bag shows how long is left.",
  "🎟️ The Arcade's prizes restock a while after you buy one, from 15 minutes for an Ultra Call to 12 hours for a Moon Seed, and there's one Plagiarizard per save file. The prize list shows when each one is back."
 ]},
 {n:11, v:"1.3.1", date:"Dec 30, 2026", title:"Smoother Soul Links", items:[
  "🏷️ Soul Link partners see each other's nicknames now (on RUN → LINKED too), and you get a heads-up when your partner catches, names or loses a BACemon.",
  "🏁 Met the same BACemon at the same time? Whoever met theirs first can catch it. The other one is told why and keeps looking, and their catch in that area stays open.",
  "💔 If your partner's BACemon in an area gets away (knocked out or ran from), your catch from that area is gone too, even if you caught yours first. If it happens before you get there, there's no catch for you there, so nobody has to wait.",
  "🌱 A whole evolution line counts as one BACemon, so you can't both end up with one. And if the only one in a place is one your partner already has, that place just has no catch for you.",
  "⚔️ If your partner's BACemon falls while you're in a battle, the one linked to it falls right there, before it gets another turn.",
  "👥 Your teams match now: only pairs can be on a team. Gifts stay in the PC, and a catch waits there until its partner is caught, then they join your teams together. Put a pair in the PC or take one out, and its partner does the same in the other game.",
  "🕊️ Letting a linked BACemon go from the PC takes its partner with it (it asks first). And if you have no pair left to battle with, the run is over.",
  "🪦 The GRAVEYARD, on RUN in the START menu: everyone who fell on your run, what got them and where. In a Soul Link, each one stands next to the partner it was linked to, so you see your partner's fallen too.",
  "🔁 Run over? TRY AGAIN on RUN starts a fresh one in that save file with the same rules. In a Soul Link it invites your partner again, or joins their new run if they pressed it first.",
  "✏️ With the nicknames rule on, you name your first pick too (and gifts, in a Nuzlocke).",
  "⌨️ Naming with a keyboard works properly now: Z and X type letters instead of pressing buttons. Enter is OK and Backspace deletes.",
  "🔊 Volumes go down in smaller steps, all the way to off, and stay set after a refresh. The BAC Radio has its own volume now, separate from the music."
 ]},
 {n:10, v:"1.3", date:"Dec 30, 2026", title:"Nuzlocke and Soul Link runs", items:[
  "🛡️ Nuzlocke runs: pick NUZLOCKE after NEW GAME. You can only catch the first wild BACemon you meet in each area, a BACemon that faints is gone for good, and if your whole team faints the run is over.",
  "📋 Pick extra rules when you start: nicknames, and the hardcore ones, level caps and no items in battle. Every rule only makes the run harder, each one says what it does on the rules screen, and they all lock once the run starts.",
  "💯 Every run goes for its own 100%, on a new page of your Trainer Card: badges, the Champion, discs, side quests and the post-game, done while the run is still going. It leaves out the BACedex and anything a run can't always do, like the BACoffs Cup, so a run can always get there. It's separate from the normal 100%.",
  "🔗 Soul Link: a Nuzlocke with a friend. Pick SOUL LINK after NEW GAME and invite a BAC friend (or join their invite). The two BACemon from the same area are a pair: when one falls, so does the other. And you can't both have the same BACemon.",
  "⏳ In a Soul Link you play in step: neither of you can catch in a new area or take on the next big battle while the other is behind. You share one % (your two cards averaged), you can see each other's Trainer Card, and you win together.",
  "📖 RUN on the START menu shows your rules, the level cap, every area you've used and the BACemon you've lost. END RUN stops a run whenever you like, and the file carries on as a normal game.",
  "🏆 New leaderboards (best run and fastest Champion, for Nuzlocke and for Soul Link) and 8 new stamps, including Nuzlocke 100% and Soul Link 100%. Soul Link runs count for the Nuzlocke stamps too, and five of the stamps unlock titles in BACopoly.",
  "🃏 The Trainer Card's POST-GAME page fits on the screen again."
 ]},
 {n:9, v:"1.2.2", date:"Dec 30, 2026", title:"The all-time BACedex", items:[
  "📖 New on the title screen: BACEDEX, with every BACemon you've seen or caught in any of your save files. From now on it keeps them even if you delete a save file, and when you're logged in it follows you to every device.",
  "🌟 It remembers your golden BACemon too, and once you've caught what something evolves into, it shows when it evolves.",
  "🗺️ The AREA page lists every way to get a BACemon now: gifts, prizes, special encounters and what it evolves from, as well as the wild.",
  "🔀 In a game, press SELECT in the BACedex to switch between that save file and all time.",
  "🏷️ Long type names like FIGHTING and ELECTRIC aren't cut off on their badges anymore."
 ]},
 {n:8, v:"1.2.1", date:"Dec 30, 2026", title:"Phones and the Home Screen app", items:[
  "📱 Every button above the game fits on a phone now (a few were cut off the edge).",
  "✖️ Every window has a ✕ at the top that stays put while you scroll.",
  "⬅️ Your phone’s Back button closes windows, and in the game it works like B.",
  "🔄 Sideways in the Home Screen app, the touch buttons stay clear of the notch. On Android, the Home Screen app can turn sideways now too."
 ]},
 {n:7, v:"1.2", date:"Dec 29, 2026", title:"The Old Call", items:[
  "🏝️ The Old Call: a whole new story after the Hall of Fame. Once you're the Champion, head back to Lobby Town. Somebody is waiting at Mortimer's door.",
  "🐾 48 new BACemon (the BACedex now goes up to 162), 30 new moves and 10 new Move Discs.",
  "⛵ New islands to explore, each with its own trial, new trainers and new places. Plus a few BACemon nobody has seen in a very long time.",
  "🕹️ The BAC Arcade is open in Vanilla Gorilla City: retro Keep the Call Alive, BACopoly Jr. and BACLife Pocket. Win tickets and trade them for prizes, including a BACemon you can't get anywhere else.",
  "📸 A camera, a photo album and 16 picture spots. Did you get a picture?",
  "📜 11 new side quests. And some of the new BACemon have moved onto routes you already know.",
  "🗺️ The Town Map and Fly know all the new places.",
  "Your save keeps everything. Your completion % just has more to fill now: more BACemon, Discs, quests and post-game goals."
 ]},
 {n:6, v:"1.1.3", date:"Dec 29, 2026", title:"No more getting stuck", items:[
  "🏭 Ride the belts to the top of the Utensils Minus Factory and you couldn't get back down. Now a conveyor on the right side takes you back to the factory floor.",
  "🚂 Fainting or using a Leave Call partway through a one-way trip could leave you with no way back. Now there's always a ride back.",
  "💾 Closing the game in the middle of one story scene could leave you stuck. Now the scene picks up where it left off.",
  "⚔️ Some trainers counted as beaten when you beat a different trainer. Now every trainer battles you.",
  "🔍 We also checked every spot on every map for other places you could get stuck."
 ]},
 {n:5, v:"1.1.2", date:"Dec 29, 2026", title:"Stamp rarity and new profiles", items:[
  "👥 Every stamp in the Stamp Book shows what % of players have it, and who.",
  "🌐 Player profiles show their stamps and highlights from every BAC game, including their BACemon progress.",
  "📜 Windows with more in them now show a scrollbar."
 ]},
 {n:4, v:"1.1.1", date:"Dec 28, 2026", title:"Shiny new badges and more stamps", items:[
  "🏅 Every Gym badge has its own design now, matching its Gym. They glint on your Trainer Card, and winning one shows it off big.",
  "📮 More stamps for BACemon (and 22 new ones across the BAC games), plus a 🏆 stamp leaderboard in the Stamp Book.",
  "🥯 A Bagel Day and 📞 100 achievements in Keep the Call Alive each add a sticker to your Trainer Card. Your first badge here also brings a buddy to Keep the Call Alive.",
  "Don’t want a sticker? Turn it off in the Stamp Book’s 🎁 Unlocks page.",
  "None of this changes your adventure or your completion %."
 ]},
 {n:3, v:"1.1", date:"Dec 28, 2026", title:"Stamps and golden bagels", items:[
  "📮 The BAC Stamp Book: one stamp collection for every BAC game. Open it from ONLINE, then STAMPS.",
  "🥯 The daily golden bagel hunt: today’s golden bagel sparkles somewhere in a town you’ve been to. The Bagel Detector knows which one. Find one in every BAC game for a Bagel Day.",
  "📺 The TVs, the arcade cabinet and the BACopoly table now show real news and scores from the other BAC games.",
  "⭐ Win a game of BACopoly to put a sticker on your Trainer Card. 🎲 And your first badge here unlocks BACemon dice in BACopoly.",
  "None of this changes your adventure or your completion %."
 ]},
 {n:2, v:"1.0.1", date:"Dec 25, 2026", title:"Less guessing", items:[
  "See each starter before you pick it.",
  "Battles show how many BACemon each trainer has, with balls that go grey when one faints.",
  "Before you use a move, see its category, accuracy, what it does, and whether it's super effective.",
  "Move details also show in the summary (press A on MOVES), when learning a new move, for discs in the bag, and in shops (with how many you already have).",
  "BACedex entries have an AREA page showing where each BACemon lives. Evolutions show up once you've caught what it evolves into.",
  "Little pop-ups for new quests, finished quests, Trainer Card progress, rewards waiting at Mortimer's Aide, and the Callback recharging.",
  "QUESTS now shows the next step of the story, so you always know where to go.",
  "Controls: a ⌨️ button, CONTROLS in OPTIONS, and the keys on the title screen. Plus a full screen button (or press F).",
  "The bag shows if the Group Call is on and how charged the Callback is.",
  "Hidden items: pressing A while standing right on top of one picks it up now.",
  "Fixed: a BACemon you switch in no longer shows its damage before it's actually hit.",
 ]},
 {n:1, v:"1.0", date:"Dec 24, 2026", title:"A new BAC adventure", items:[
  "Welcome in! A brand-new BAC game: pick your first BACemon, battle trainers, earn badges and fill the BACedex.",
  "Over 100 BACemon to catch, a whole region to explore, and plenty to do once you've seen the credits.",
  "Three save files: keep up to three games going, and delete one from the title screen when you want a fresh start.",
  "Side quests all over the region, from little favors to BAC trivia. Check QUESTS on the menu to see the ones you've found.",
  "Your Trainer Card tracks your completion. Getting to 100% takes a long time, and there's a reward waiting when you do.",
  "Pick up the Callback early on to rematch trainers you've already beaten. They get stronger as you do.",
  "Online battles: battle other BAC trainers with your team from the Link Mod in any BAC Center, or from ONLINE on the menu. Everyone battles at level 50.",
  "Log in to keep your save files in the cloud and get on the leaderboards: BACedex, Completion, Fastest Champion, Ranked streak, Golden BACemon and online battles. Your best ever counts, even from a save file you've deleted.",
  "Plays on phones and tablets too: tap 🎮 for the touch buttons.",
 ]},
];
