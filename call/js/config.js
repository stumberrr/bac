/* ==========================================================================
   BAC: KEEP THE CALL ALIVE  |  config.js
   --------------------------------------------------------------------------
   Almost everything you might want to EDIT lives in this file: numbers,
   callers, upgrade names, story clips, mini story events, Legacy tree, text.
   Open it in any text editor (Notepad works). Keep the punctuation exactly
   as it is: quotes "like this", commas between items, brackets matched.

   File load order (see call.html):   config.js > game.js > ui.js > audio.js
                                      > story.js > account.js > main.js
   ========================================================================== */

/* Timrek's picture: TIMF is his face on a sunny badge (img/timrek-head.png, colors in call/css/style.css .timf), for anywhere an emoji would go.
   His full body (img/timrek.png, no background) shows in the boss fight banner. Shared with BACopoly. */
const TIMF = '<i class="timf" role="img" aria-label="Timrek"></i>';

/* ---------- 1. VERSION / WIPING SAVES ----------------------------------
   To WIPE EVERYONE'S DATA after a balance change, add 1 to DATA_VERSION.
   Old saves AND old backup files stop working automatically. */
const DATA_VERSION = 6;
const SAVE_KEY = "bac-save-v" + DATA_VERSION;
const SAVE_SCHEMA = 2;           // save layout number. call/js/migrate.js upgrades older saves once. Only change it if you also write a migration.

/* ---------- 1b. ACCOUNTS, CLOUD SAVES, LEADERBOARDS (optional) ---------
   Paste your Cloudflare Worker address here (see SETUP.md), with no trailing slash,
   e.g. "https://bac-api.yourname.workers.dev". Leave it as "" to turn accounts off.
   Remember: when you bump DATA_VERSION above, also bump DATA_VERSION in server/wrangler.toml. */
const FEATURE = 6;               // which update this page is. The server only shows a "we added your idea" notice once the page has the feature (see server notices)
const ACCOUNT_API = "https://bac-api.stumberrr.workers.dev";

/* ---------- 2. BALANCE KNOBS ------------------------------------------- */
const DAY = 86400;               // seconds in a day (don't change)
const LURK_MULT = .25;           // Lurk Mode earns this fraction of normal income (the price of a call with no risk)
const CH_MARATHON_MS = 3*60*1000;   // clicking this long with no pause over 1 second stops counting for friend challenges until you pause
const IDLE_PLAY_MS = 10*60*1000;   // "Active time" stops counting after this long with no tap, key or scroll (so leaving the tab open overnight does not add hours)
const CALL_SPEED = 480;          // call-seconds per real second. 480 = one game day per 3 real minutes
const DRAIN_BASE = 0.2;          // stability lost per second at the very start of a call (one Hey, look! every 25 s holds it)...
const DRAIN_PER_DAY = 0.004;     // ...plus this much per day the call has lasted, so it slowly gets harder...
const DAILY_MINUTES = 5;            // the daily bonus pays this many minutes of income...
const DAILY_FLOOR = 2000;           // ...but never less than this much commitment (so brand-new players get something real)
const GIFT_BUFF = [1.5, 300];      // a friend's gift: income x1.5 for 300 s each (the same for everyone, whoever sends it)
const GIFT_MAX_SECS = 900;         // ...and gifts never stack the boost past 15 minutes
const GIFT_SEND_SECS = 30;         // sending: 30 s of your income (at least GIFT_SEND_FLOOR) for your first 3 gifts each day
const GIFT_SEND_FLOOR = 200;
const DAILY_BUFF = [2, 120];        // ...plus income x2 for 120 seconds
const MG_DRAIN_MULT = 0.2;       // while a minigame is open the connection drains this much slower (still drains, and "Hey, look!" still heals it)
const DRAIN_MAX = 0.55;          // ...until it reaches this cap and stops getting worse (5 stability per click / 0.55 = one Hey, look! every ~9 s holds it)
const CLICK_HEAL = 5;            // stability gained by each "Hey, look!" (this is how you keep the call alive)
const COST_GROWTH = 1.15;        // every caller you buy makes the next one 15% pricier
const PASSIVE_BOOST = 3;        // every caller earns this much more than it used to (Dec 2026 rebalance: clicking got much weaker, idle income stronger)
const CLICK_CAP_BASE = 0.03, CLICK_CAP_HEADSET = 0.008, CLICK_CAP_NODE = 0.5;   // ONE Hey, look! can never pay more than (3% + 0.8% per headset) x (1 + 40% for every +100% of Legacy click bonus) of your income per second
const CLICK_NODE_INCOME = 0.35; // every +100% of Legacy "Hey, look! stronger" also gives +15% income to everything, and every headset +8% (veterans put their points and coins there, so they keep their value)
const CLICK_HEADSET_INCOME = 0.08;
const CLICK_SHARE = 0.03;        // each "Hey, look!" also pays this share of your income per second (3% = about 1.5 seconds of income)
const BOSS_HP_MAX = 120;         // Timrek never needs more clicks than this, so late fights stay beatable by hand
const BLESSED_CHANCE = 0.07;     // chance that a counterfeit (red) bagel is secretly BLESSED: looks identical, hugely good
const BOSS_BASE_HP = 40;         // clicks needed to beat Timrek the first time
const BOSS_HP_PER_WIN = 8;       // extra clicks needed per previous win
const BOSS_TIME = 22;            // seconds you get to beat him
const BOSS_REPEAT_DAYS = 40;     // after the first fight he returns every this-many call days
const WINTER_GAP = 1200;         // average seconds between "Winter is coming" bagels (20 min)
const WINTER_THAW_CHANCE = 1/120;// chance per roll that the freeze ends (rolls every 5s => ~10 min average)
const WINTER_ROLL_EVERY = 5;     // seconds between those hidden rolls
const GOLD_SECONDS = 12;         // how long a golden bagel stays on screen

/* ---------- 3. REAL CALL --------------------------------------------- */
const REAL_START = Date.UTC(2026, 0, 1, 5, 0, 0, 226);  // Jan 1 2026, 12:00:00.226 AM EST: when the real call started (its "started a call" message id says so)
const WR_HOURS = 35640;                       // the world record we're chasing (ended April 10, 2025)
const REAL_MILESTONES = [[100,"100 days"],[200,"200 days"],[246,"246 days"],[365,"1 year"],[500,"500 days"],[730,"2 years"],[1000,"1000 days"],[1095,"3 years"],[1460,"4 years"],[1485,"Beat the world record"]];

/* ---------- 4. CALL LOGO COLORS (by hundreds of days) ------------------
   [gradient left, gradient right, text]. Day 399+ keeps the last row. */
const LOGO_COLORS = [["#000000","#3533CD","#D9FFFF"],["#224AA8","#B56FDC","#A7D8FF"],["#6815BB","#F42400","#FFBD59"],["#60FFEC","#E077FF","#FAE46C"]];

/* ---------- 5. CALLERS (the "buildings") ---------------------------------
   To ADD a caller: add a line here, add a number to COSTS and CPS below, and
   add placeholder art named  img/callers/<img>.png  (an .svg works too).
   up = optional list of 5 upgrade [name, flavor text] pairs; if you leave it
   out the game invents placeholder names.                                  */
const CALLERS = [
 {name:"Bagel",tag:"B",color:"#f0a04b",img:"bagel",desc:"Hey Look! It's Bagel.",up:[["Extra Crunchy Crackers","Pretty awesome."],["Sesame Seed Surplus","Seeds everywhere."],["Everything Bagel Everywhere","Everything. Everywhere."],["Cream Cheese Overflow","Spread it on thick."],["The Bagel Cracker Guarantee","Guaranteed crunch."]]},
 {name:"Jason",tag:"J",color:"#4aa3ff",img:"jason",desc:"Let's run that back. Fox boy.",up:[["Timeline Snap","Cuts land right on the beat."],["Color Correction Pass","Everything pops."],["Render Farm","Exports while he sleeps."],["All-Nighter Edit","Coffee for breakfast, lunch and dinner."],["Final Cut, Final Final","No, really, the last one."]]},
 {name:"BrandonMP611",tag:"M",color:"#e86bd0",img:"brandon",desc:"BAC owner. A sonic cheeseburger.",up:[["Sonic Cheeseburger","Fuel for inspirational words."],["Inspirational Quote Wall","So many words."],["Moon-Growing Kit","You could grow a moon."],["Two Birds, One Stone","Efficient wisdom."],["MS Paint Masterpiece","Owner of Paint, after all."]]},
 {name:"Blocks",tag:"Bl",color:"#9b5de5",img:"blocks",desc:"The MCCI streamer of all time",up:[["Crown Cosmetic","Wears it everywhere."],["Parkour Warrior Run","No checkpoints needed."],["Battle Box Clutch","1v4. Won it."],["Sky Battle Bridge","Built mid-fight."],["Stream Raid","The whole chat came along."]]},
 {name:"Timer",tag:"T",color:"#ffc857",img:"timer",desc:"His name spelled backwards is Intel.",up:[["Stopwatch Upgrade","Tick, tick, tick."],["Director’s Chair","Wheels included."],["Megaphone","ACTION!"],["Slate Clapper","Scene one, take one."],["Time Is Relative","Especially on a call."]]},
 {name:"Mortimer",tag:"🐢",color:"#6aa84f",img:"mortimer",desc:"Founding BACer without a BACup.",up:[["Self-Recollection","Doing some, lately."],["Morning Coffee Routine","Best news over breakfast."],["Monumental Milestone Speech","Every milestone is monumental."],["The Mortimer Guarantee","Right next to the BAC guarantee."],["Tortoise Wisdom","Slow, steady, committed."]]},
 {name:"Peter from the Theatre",tag:"P",color:"#b07cff",img:"peter",desc:"Put his cat in the heater.",up:[["Dramatic Pause","…"],["Standing Ovation","For a Discord call."],["Velvet Curtain","Opens on cue."],["Spotlight Solo","All eyes on the call."],["Opening Night","Every night is opening night."]]},
 {name:"Allan",tag:"A",color:"#4ad6c9",img:"allan",desc:"THE afker.",up:[["ALL CAPS Draft","LOUD AND CLEAR."],["Plot Twist","Nobody saw it coming."],["Second Draft Panic","Rewrite everything."],["Script Binder","Neatly color-coded."],["The Final Rewrite","This time for real."]]},
 {name:"Finley",tag:"F",color:"#ff8a5c",img:"finley",desc:"Friends with Samuel Seabury.",up:[["Special Thanks","Thanks!"],["Thanks Again","Seriously, thanks."],["Credits Roll","Everybody gets a line."],["Name in Lights","Specially thanked in lights."],["Specially, Specially Thanked","Very specially."]]},
 {name:"Samuel Seabury",tag:"S",color:"#8ab4ff",img:"samuel",desc:"Friends with Finley.",up:[["Refuses to Leave","Not going anywhere."],["Brought Snacks","Everyone stays longer."],["Brought a Chair","Settling in."],["Moved In","Nobody noticed."],["Honorary Host","Mortimer approves."]]},
 {name:"Jakob",tag:"J",color:"#d98cff",img:"jakob",desc:"Swedish Viking.",up:[["Tech Support","Have you tried restarting?"],["Hot Takes","Spicy."],["Spreadsheet Wizard","Pivot tables for days."],["Debug Mode","Found the bug."],["Source Code","It was in the comments."]]},
 {name:"Intell",tag:"I",color:"#b07cd8",img:"intell",desc:"Intel spelled backwards is Timer.",up:[["Inside Voice","Still audible."],["Big Brain Time","Galaxy-brained."],["Footnotes","Citations needed."],["Peer Review","Passed with notes."],["Intel Inside","Powered by thinking."]]},
 {name:"NameWhere",tag:"N",color:"#7be08a",img:"namewhere",desc:"Hello?",up:[["Is That Anyone?","Someone, probably."],["Somewhere-ish","Near enough."],["Anywhere Else","Also here."],["Name Here","Fill in the name."],["Everywhere at Once","Truly NameWhere."]]},
 {name:"Mantatuber",tag:"Mt",color:"#2b9eb3",img:"mantatuber",desc:"Takes ones to knows ones."},
 {name:"kiqsk",tag:"Kq",color:"#8d99ae",img:"kiqsk",desc:"Australian Frew."},
 /* ---- new callers: placeholder descriptions, edit freely ---- */
 {name:"EthanChannel",tag:"EC",color:"#ff6b6b",img:"ethanchannel",desc:"YouTube shorts demon."},
 {name:"Danchorno",tag:"Dn",color:"#5bc0eb",img:"danchorno",desc:"Candhorno."},
 {name:"BaconBrother",tag:"BB",color:"#e07a5f",img:"baconbrother",desc:"Loves Iced Tea."},
 {name:"BryceTheKing",tag:"BK",color:"#f2cc8f",img:"brycetheking",desc:"The Bryce situation is crazy."},
 {name:"AdeptaHeretica",tag:"AH",color:"#9d4edd",img:"adeptaheretica",desc:"Dude he's awesome."},
 {name:"M3tronette",tag:"M3",color:"#00b4d8",img:"m3tronette",desc:"DNDemon."},
 {name:"Jaxosaurus",tag:"Jx",color:"#70e000",img:"jaxosaurus",desc:"Giraffe guy."},
 {name:"Horsey2800",tag:"H2",color:"#b08968",img:"horsey2800",desc:"Avid Horse defender."},
 {name:"DidoDidoDido",tag:"D3",color:"#ff70a6",img:"didodidodido",desc:"Serves his country well."},
 {name:"e3ky2i",tag:"e3",color:"#8338ec",img:"e3ky2i",desc:"Placeholder description. Edit me in call/js/config.js!"},
 {name:"Beaglez",tag:"Bz",color:"#ffb703",img:"beaglez",desc:"GG."},
 /* Added later: kept at the END of this list so nobody's saved callers, cards or votes move, but "after" puts him in the shop and the story right after that caller, and cost/cps set his price. */
 {name:"Foxc08",tag:"Fx",color:"#ff5a36",img:"foxc08",desc:"Pro Rubik's Cuber.",after:"EthanChannel",cost:46e17,cps:4e11,up:[["Lubed Cube","Smooth turns."],["Fingertricks","Every move a flick."],["Sub-20 Average","Cross, F2L, done."],["Blindfolded Solve","Don't look."],["World Record Pace","Judges hold their breath."]]}
];
/* Base cost and commitment-per-second for each caller, IN THE SAME ORDER as CALLERS.
   The first 20 follow Cookie Clicker's curve; any extra are generated (x14.5 cost, x8 output). A caller's tier is its position in CALLERS, so moving a line moves its price. */
const COSTS = [15,100,1100,12e3,13e4,14e5,2e7,33e7,51e8,75e9,1e12,14e12,17e13,21e14,26e15,31e16,71e18,12e21,19e23,54e25];
const CPS   = [.1,1,8,47,260,1400,7800,44e3,26e4,16e5,1e7,65e6,43e7,29e8,21e9,15e10,11e11,83e11,64e12,51e13];
while (COSTS.length < CALLERS.length) { COSTS.push(COSTS[COSTS.length-1]*14.5); CPS.push(CPS[CPS.length-1]*8); }
CALLERS.forEach((c,i)=>{ if (c.cost) { COSTS[i] = c.cost; CPS[i] = c.cps; } });   // callers with their own price (a caller added in the middle of the progression)
/* PROG = caller numbers in PROGRESSION order (the order you meet them and the shop order). RANK[i] = where caller i sits in it. Almost always the same as the list order; a caller with "after" is slotted in behind that caller. Everything that means "callers you have met so far" uses RANK, everything saved still uses the plain list number. */
const PROG = (() => { const o = CALLERS.map((c,i)=>i).filter(i=>!CALLERS[i].after); CALLERS.forEach((c,i)=>{ if (c.after) o.splice(o.indexOf(CALLERS.findIndex(x=>x.name===c.after))+1, 0, i); }); return o; })();
const RANK = []; PROG.forEach((i,r)=>{ RANK[i] = r; });

/* ---------- 6. UPGRADES --------------------------------------------------
   Every caller gets 5 "x2" upgrades. They appear when you own this many of that caller: */
const UPGRADE_NEED = [1,5,25,50,100];
const UPGRADE_COST_MULT = [10,50,500,5e3,5e4];           // x the caller's base cost
const CLICK_UPGRADES = [["Cracked Headset",0],["Gaming Headset",25],["Studio Mic",100],["Noise-Cancelling Cans",400],["Hey, Look Megaphone",1500],["The Golden Headset",5000]]; // [name, clicks needed to unlock] doubles Hey, look!
const TIME_UPGRADES  = [["Faster Clock",1],["Overclocked Timer",10],["Fast-Forward Button",40],["Time Warp Drive",100],["Hourglass Heist",250]];  // [name, best call days needed] +20% call speed each
const AUTO_UP_NAMES  = ["Rookie","Regular","Veteran","Master","Legend"];  // used for callers without their own "up" list

/* ---------- 7. RANDOM EVENTS (the banners that pop up) ---------------- */
const EVENTS = [
 {id:"crash",bad:1,t:"💻 Blocks’ PC crashed mid-stream!",d:"Restart it before the call drops.",b:"Restart PC"},
 {id:"tim",bad:1,t:TIMF+" Timrek the Terrible is reading the terms of service",d:"He wants to host. Distract him with a business card.",b:"Hand over a business card"},
 {id:"spoon",t:"🥄 Sponsor: Utensils Minus",d:"The handleless spoon! Not for soup. Batteries sold separately.",b:"Buy a handleless spoon"},
 {id:"octo",t:"🐙 BrandonMP611’s aquatic fact",d:"Octopi start with zero hearts and grow all three.",b:"Learn something"},
 {id:"rng",t:"🎲 Bonus RNGdle roll",d:"A bonus roll is ready!",b:"Roll the dice"},
 {id:"inc",t:"📣 Rate this on a scale from one to incredible",d:"There is no too incredible.",b:"Incredible!"}
];
const QUIPS = ["I’ve been doing some self-recollection lately.","That’s the BAC guarantee and the Mortimer guarantee.","Hey, look. Hey, look. Hey, look.","Wabadable approved.","Never too incredible. Only incredible.","Enjoy the show.","Timrek the Terrible is definitely not reading the terms of service."];
const BOT_LINES = ["🤖 Timer: those clicks are on a perfect beat. Even Mortimer isn’t that consistent.","🤖 Timrek the Terrible reported you for botting. Commitment confiscated.","🤖 Back And Committed means BY HAND. Commitment removed.","🤖 BrandonMP611 says your clicking has the rhythm of a metronome with no soul.","🤖 RNGdle rolled to check for an autoclicker and got a critical hit.","🤖 Jason reviewed the footage: the cursor hasn’t budged in 20 clicks. Suspicious.","🤖 Mortimer: I’ve been doing some self-recollection, and I don’t recall humans clicking this evenly.","🤖 Autoclickers aren’t committed. They’re just clicking."];

/* ---------- 8. STORY CLIPS ----------------------------------------------
   [video number, start second, end second, title]. They cover the whole of all
   three videos, in order. Each unlocks as your call gets longer. */
const SEG = [
[1,0,8,"Bagel Cracker"],[1,8,17,"Hey, Look"],[1,17,29,"We Did It"],[1,29,41,"Run It Back"],[1,41,59,"Welcome In, Mortimer"],[1,59,72,"Self-Reflection"],[1,72,85,"46 Days"],[1,85,100,"Four Million Seconds"],[1,100,114,"A Joint Effort"],[1,114,124,"Enjoy the Show"],[1,124,138,"Music I"],[1,138,168,"Music II"],[1,168,184,"Alexa"],[1,184,204,"BrandonMP611"],[1,204,226,"Two Birds"],[1,226,242,"The Countdown"],[1,242,266,"Music III"],[1,266,289,"Fade Out"],
[2,0,9,"Opening Music"],[2,9,40,"Do You Ever Feel"],[2,40,54,"100 Days"],[2,54,65,"Too Incredible"],[2,65,84,"You’ll Never Understand"],[2,84,119,"Take It Away"],[2,119,139,"Morning Coffee"],[2,139,164,"Aka Aka Aka"],[2,164,187,"The BAC Guarantee"],[2,187,211,"Utensils Minus"],[2,211,236,"The Handleless Spoon"],[2,236,259,"Fruit Loops"],[2,259,291,"Do Not Use If Glowing"],[2,291,311,"Happy New Year"],[2,311,342,"Heat"],[2,342,358,"Is Everyone Stupid"],[2,358,376,"The Biggest Fan"],[2,376,383,"So Funny"],
[3,0,19,"Fiddlesticks"],[3,19,50,"Sad News"],[3,50,77,"New Year’s Call"],[3,77,92,"World Record Chase"],[3,92,114,"Previously on BAC"],[3,114,130,"Timrek Arrives"],[3,130,154,"Lollipops and Rainbows"],[3,154,170,"So Funny"],[3,170,189,"No Friends"],[3,189,204,"The Terrible"],[3,204,222,"Terms of Service"],[3,222,231,"Probably Nothing"],[3,231,254,"The Call Has Ended"],[3,254,284,"A Beautiful Day"],[3,284,307,"Timrek Waits"],[3,307,353,"246 Days"],[3,353,379,"Mortimer, Are You There"],[3,379,422,"Timrek the Terrible"],[3,422,450,"Enjoy the Show"],[3,450,514,"Best Day of My Life"],[3,514,527,"It’s Going to Be Okay"],[3,527,555,"Goober"],[3,555,576,"Collage"],[3,576,617,"Octopus Hearts"],[3,617,684,"Thank You, Val"],[3,684,700,"I’m Back"],[3,700,725,"RNG Roll"],[3,725,754,"Always Watching"]];
const VIDEO_NAMES = {1:"BAC 1: The 4 Million Second Discord Call",2:"BAC 2: We Survived 100 Days in a Discord Call",3:"BAC 3: 200 Days in a Discord Call Makes You Go Insane"};
const BOSS_REEL = "Timrek the Terrible";   // finishing this reel the first time starts the first boss fight
const PROLOGUE = "The old group, WAC, got way too toxic. So we dipped, regrouped, and came back as Back And Committed. The mission: one Discord call that lasts a very, very, very long time. Don’t let it end.";
// Clips that play in the corner when a random event appears: [video, start, end]
const EVENT_CLIPS = {tim:[3,114,130],spoon:[2,187,236],octo:[3,576,617],inc:[2,54,65]};
// Short sound effects played at random: [video, start, end]
const SFX_CLIPS = [[2,56,62],[1,0,3],[1,3,8],[3,154,160],[1,41,46],[2,40,46],[3,527,533],[3,560,566]];

/* ---------- 9. MINI STORY EVENTS -----------------------------------------
   Small challenges that trigger the first time you finish a reel.
   after   = the reel title that triggers it (must match SEG exactly)
   type    = "pick" (multiple choice) | "mash" (click Hey, look! fast) | "catch" (click targets)
   Finishing one permanently adds +1% income.                                   */
const STORY_EVENTS = [
 {id:"hours",after:"The Call Has Ended",type:"pick",icon:"📵",title:"How Long Did It Last?",text:"The old call finally ended. How long did it run?",options:[["143 days, or 3,440 hours",1],["About two hours",0],["Just a long time, man",0]]},
 {id:"waiting",after:"Timrek Waits",type:"catch",icon:"⏳",title:"The Waiting Game",text:"Timrek is waiting around. Catch the passing seconds!",emoji:"⏳",count:6,time:15},
 {id:"around",after:"246 Days",type:"pick",icon:"🧮",title:"Somewhere Around There",text:"How long did the call take to hit 246 days?",options:[["Somewhere around there",1],["Exactly 246.000 days",0],["Nobody was counting",0]]},
 {id:"spoonqa",after:"Utensils Minus",type:"mash",icon:"🥄",title:"Handleless Spoon Stress Test",text:"Mash Hey, look! to test the spoon!",goal:30,time:12},
 {id:"goober",after:"Goober",type:"catch",icon:"🤪",title:"Goober Whack",text:"Everyone is a goober. Click every goober!",emoji:"🤪",count:10,time:15},
 {id:"hearts",after:"Octopus Hearts",type:"catch",icon:"🐙",title:"Grow Three Hearts",text:"Octopi start with zero hearts. Catch them all!",emoji:"❤️",count:3,time:12},
 {id:"badgequiz",after:"RNG Roll",type:"pick",icon:"🎲",title:"RNGdle Badge Quiz",text:"What does the Horshad badge mean?",options:[["Divisible by its own digit sum",1],["Contains a horse",0],["Ends in 800",0]]}
];

/* ---------- 9a. INTERRUPTIONS ---------------------------------------------
   Short, rare things that happen right on the main screen (no fullscreen, no leaderboards, nothing permanent).
   after = the reel that unlocks it IN EVERY CALL (you have to get that far into the current call again). Titles must match SEG exactly and be unique.
   They appear on their own: a new one soon after it unlocks, then at random about every 8 to 14 minutes of play.
   Winning pays a little commitment (IV_PAY_SECS seconds of income). Failing costs nothing (Timrek's terms cost a short income dip).
   The code is in interrupt.js (one entry per id in IVG).                                                     */
const INTERRUPTS = [
 {id:"roll",name:"Roll Call",icon:"🐢",after:"We Did It",how:"Mortimer is taking attendance. Count how many times he walks by."},
 {id:"tune",name:"Bad Reception",icon:"📡",after:"Alexa",how:"A caller is breaking up. Drag the dial to tune them back in."},
 {id:"count",name:"The Countdown",icon:"⏱️",after:"The Countdown",how:"Stop Timer’s clock at exactly 0.00. It hides before the end."},
 {id:"ping",name:"Notification Storm",icon:"🔔",after:"Do You Ever Feel",how:"Red badges land on the tabs. Open each tab to clear them."},
 {id:"dvd",name:"Screensaver",icon:"💿",after:"Heat",how:"Hey, look! bounces around like a DVD logo. Click it as it hits the glowing corner."},
 {id:"pop",name:"Tech Support",icon:"🪟",after:"Is Everyone Stupid",how:"Jakob’s pop-ups pile up. Close them all, and dodge the fakes."},
 {id:"afk",name:"Shh, Allan Is AFK",icon:"😴",after:"Fiddlesticks",how:"Allan fell asleep. Don’t click, tap or press anything until he wakes up on his own."},
 {id:"cat",name:"Peter’s Cat",icon:"🐈",after:"No Friends",how:"The cat is hiding somewhere in the game. Find it."},
 {id:"tos",name:"Terms of Service",icon:"📜",after:"Terms of Service",how:"Timrek wants you to agree to his terms. Actually read them."}
];
const IV_PAY_SECS = [18, 45];          // a win pays this many seconds of income (worst, best result), with a small flat minimum so early game isn't empty
const IV_PAY_FLOOR = 120;
const IV_GAP = [480, 840];             // seconds of play between two interruptions: random in this range
const IV_NEW_GAP = 300;                // a kind you have never seen can come this soon after the last one

/* ---------- 9b. MINIGAMES -------------------------------------------------
   Classic games with a BAC spin. Each one is offered after the reel named in `after`, in every new call.
   tiers = score needed for Bronze / Silver / Gold / Platinum. Bronze (the first tier) beats the game.
   First win: a one-time permanent bonus (GAME_WIN_BONUS income each) + commitment. Replays in later calls only pay the tier rewards
   (no permanent bonus), once per tier per call. music = [song, part] (see audio.js).
   The code for each game lives in mgames*.js (keyed by id); the framework is mg.js.                         */
const GAME_WIN_BONUS = 0.005;                         // +0.5% income for each minigame beaten (permanent)
const GAME_WIN_MIN = 5;                                // first win pays this many minutes of income
const GAME_TIER_MIN = [3, 6, 12, 20];                    // minutes of income paid the first time you reach Bronze / Silver / Gold / Platinum in a call
const GAME_TIER_PCT = [.003, .007, .015, .03];          // ...or this share of everything you have earned this call, whichever is bigger (so a medal is still worth something late on)
const GAME_PLAT_BONUS = 0.01;                          // +1% income for each minigame you have a Platinum medal in (permanent, counts every game you have ever platinum'd)
const GAME_WIN_PCT = .008;                              // same idea for the first clear
const GAME_TIER_BUFF = [null, [1.5, 60], [2, 120], [2, 180]];   // [income multiplier, seconds] for Silver / Gold / Platinum (the buffs don't stack: the better one wins)
const MINIGAMES = [
 {id:"brk",name:"Bagel Cracker",icon:"🥯",after:"Bagel Cracker",tiers:[150,300,440,580],music:["fire","chorus"],how:"Crack the callers with the bagel, but the wall keeps creeping down on you. Catch ⏳ to freeze it and 📞 for a wide paddle. 3 bagels."},
 {id:"mole",name:"Hey, Look! Answer the Phones",icon:"🔨",after:"Hey, Look",tiers:[300,700,1200,1900],music:["monk","hot"],how:"Callers pop up with a patience ring. Tap them before it runs out. Gold calms everyone; the red bagel costs a life. Three dropped calls and it is over."},
 {id:"simon",name:"Run It Back",icon:"🎶",after:"Run It Back",tiers:[5,8,11,14],music:["terry"],how:"Watch which callers join, then repeat the order. They swap seats every round, so follow the person, not the spot."},
 {id:"hang",name:"Name That Caller",icon:"🔤",after:"Welcome In, Mortimer",tiers:[350,500,600,720],music:["moon"],how:"The line is scrambled. Put the letters in order to name who is on the call before it fades. Faster is worth more. 5 lines."},
 {id:"chess",name:"Mortimer’s Chess",icon:"♟️",after:"Self-Reflection",tiers:[600,700,800,870],music:["story"],how:"Beat Mortimer at chess (you are white). Tap a piece, then where it goes. Once per game you can put him on hold and move twice."},
 {id:"snake",name:"The Long Call",icon:"🐍",after:"46 Days",tiers:[100,200,280,360],music:["sky"],how:"Steer with arrows or swipes. The walls wrap around. Mortimer hunts your head, and gold callers freeze him."},
 {id:"dino",name:"Four Million Seconds",icon:"🦖",after:"Four Million Seconds",tiers:[300,600,1000,1500],music:["crisis"],how:"Tap, Space or ↑/↓ to flip between the floor and the ceiling. Dodge the ads below and the lag above."},
 {id:"dash",name:"Geometry Dash-In",icon:"🔷",after:"Music I",tiers:[150,300,400,520],music:["monk","dash"],how:"Tap on the beat: the cube jumps for exactly one beat of the song, and the spikes follow the music. Hold to keep jumping. Each attempt restarts the song."},
 {id:"flap",name:"Two Birds",icon:"🐦",after:"Two Birds",tiers:[60,150,300,500],music:["best"],how:"Two birds, two lanes. Tap the left half for the top bird and the right half for the bottom bird. If either crashes, the call drops."},
 {id:"mem",name:"Too Incredible Match",icon:"🃏",after:"Too Incredible",tiers:[300,500,650,780],music:["terry"],how:"Flip two cards to find the matching callers. A wrong pair makes two hidden cards swap seats (they flash so you can follow)."},
 {id:"c4",name:"Connect Four, Mortimer",icon:"🔴",after:"Take It Away",tiers:[400,470,540,600],music:["story"],how:"Drop discs and connect four before Mortimer. Pop Out: you can also remove one of your own bottom discs to shift the stack."},
 {id:"cross",name:"Crossy Call",icon:"🚦",after:"Morning Coffee",tiers:[15,30,45,65],music:["monk","hot"],how:"Swipe or use arrow keys to hop. Cars stop at red lights, and ☎ pick-ups push the buffering wall back."},
 {id:"uno",name:"BAC Cards",icon:"🂡",after:"The BAC Guarantee",tiers:[500,560,620,700],music:["sky"],how:"Match colour or number; first out wins. Echo: play a card identical to the top one and go again. 10 seconds a turn or you draw."},
 {id:"m3",name:"Fruit Loops Crush",icon:"🍩",after:"Fruit Loops",tiers:[2500,5000,8000,12000],music:["cheer"],how:"Swipe a loop toward its neighbour (or tap two) to swap and match three or more. Every match adds a second, so keep the call alive (but it drains faster the longer you last). Each colour has its own shape. Match 4 for a line blaster, 5 for a rainbow (swap it with any loop to clear that colour), or an L/T shape for a bomb. Chains score big."},
 {id:"mine",name:"Do Not Use If Glowing",icon:"💥",after:"Do Not Use If Glowing",tiers:[300,500,700,850],music:["crisis"],how:"Minesweeper with 3 lives. A glowing spot costs one. They flicker briefly every 18 seconds. Tap to dig, flag button to mark."},
 {id:"pong",name:"Pong With Timrek",icon:"🏓",after:"Timrek Arrives",tiers:[400,450,550,650],music:["boss","a"],how:"Drag the paddle or use ↑ ↓. Move as you hit to put spin on the ball. Three Hey, look! calls freeze Timrek (Space or the corner). First to 7."},
 {id:"inv",name:"Octopus Invaders",icon:"🐙",after:"Octopus Hearts",tiers:[400,800,1300,1900],music:["boss","b"],how:"Move with ← → or drag, shoot with Space or tap. Ammo is limited and recharges; cracked octopi sometimes drop a 🍩 refill. 3 lives."},
 {id:"rhy",name:"Best Day Rhythm",icon:"🎵",after:"Best Day of My Life",tiers:[11000,19000,27000,33000],music:["best","rhy"],how:"Press D F J K (or tap the lanes) as the notes reach the line. Notes follow the real song."}
];

/* ---------- 10. RNGdle -------------------------------------------------
   Each roll is a random 10-digit number (like the real thing). Its size sets the
   rarity and its digits can earn badges. test(d, n): d = the 10 digits as text,
   n = the number. Return true to award the badge. Add your own badge any time! */
const RARITIES = ["Common","Uncommon","Rare","Epic","Legendary"];
const RARITY_CUTOFFS = [50,78,93,99];   // percent: below 50 = Common, below 78 = Uncommon, ...
const RARITY_QUIPS = ["It was a common. It was always going to be a common.","Not bad. Not good. Uncommon.","A rare roll! Nice.","EPIC! Even the dice look surprised.","LEGENDARY. The whole call heard about it."];
const digitSum = d => [...d].reduce((a,c)=>a+ +c,0);
const count = (d,c) => d.split(c).length-1;
const isPrime = n => { if(n<2)return false; for(let i=2;i*i<=n;i++) if(n%i===0) return false; return true; };
const RNG_BADGES = [
 {id:"horshad",name:"Horshad",desc:"Divisible by the sum of its own digits (a Harshad number).",test:(d,n)=>n>0&&n%digitSum(d)===0},
 {id:"clean",name:"Clean",desc:"Ends in a zero. Sparkling.",test:(d,n)=>n%10===0},
 {id:"twopair",name:"Two Pair",desc:"Two separate pairs of matching neighbors, like 44 and 00.",test:d=>(d.match(/(\d)\1/g)||[]).length>=2},
 {id:"quartet",name:"Quartet",desc:"One digit appears four or more times.",test:d=>[..."0123456789"].some(c=>count(d,c)>=4)},
 {id:"nitrogen",name:"Nitrogen",desc:"Digit sum is a multiple of 7 (nitrogen is element 7).",test:d=>digitSum(d)%7===0},
 {id:"boron",name:"Boron",desc:"Exactly one 5 (boron is element 5).",test:d=>count(d,"5")===1},
 {id:"lucky7",name:"Lucky Seven",desc:"At least two 7s.",test:d=>count(d,"7")>=2},
 {id:"liftoff",name:"Liftoff",desc:"Three digits climbing in a row, like 3-4-5.",test:d=>/(?:012|123|234|345|456|567|678|789)/.test(d)},
 {id:"evenn",name:"Even Neighbors",desc:"Four even digits in a row.",test:d=>/[02468]{4}/.test(d)},
 {id:"six",name:"Six Visions",desc:"At least two 6s.",test:d=>count(d,"6")>=2},
 {id:"mirror",name:"Mirror Mirror",desc:"Reads the same backwards. Absurdly rare.",test:d=>d===[...d].reverse().join("")},
 {id:"unique",name:"Perfectly Unique",desc:"All ten digits are different.",test:d=>new Set(d).size===10},
 {id:"bagel",name:"Bagel Holes",desc:"Five or more zeros.",test:d=>count(d,"0")>=5},
 {id:"nice",name:"Nice",desc:"Contains 69.",test:d=>d.includes("69")},
 {id:"day246",name:"Day 246",desc:"Contains 246.",test:d=>d.includes("246")},
 {id:"prime",name:"Prime Time",desc:"The whole number is prime.",test:(d,n)=>isPrime(n)},
 {id:"square",name:"Square Deal",desc:"A perfect square.",test:(d,n)=>Number.isInteger(Math.sqrt(n))},
 {id:"rock",name:"Rock Bottom",desc:"Under one million.",test:(d,n)=>n<1e6},
 {id:"billion",name:"Almost Ten Billion",desc:"Over 9.9 billion.",test:(d,n)=>n>=9.9e9},
 {id:"triplet",name:"Triplet",desc:"Three of the same digit in a row.",test:d=>/(\d)\1\1/.test(d)}
];

/* ---------- 11. LEGACY ---------------------------------------------------
   HOW LEGACY IS EARNED (the Cookie Clicker idea: based on LIFETIME earnings):
     orders = log10( everything you have EVER earned / PRESTIGE_DIVISOR )          (0 until you pass the divisor)
     Legacy earned in total = PRESTIGE_SCALE x orders ^ PRESTIGE_POWER, rounded down.
   "New call at midnight" pays out the points you have not been paid yet. Restarting calls again and again
   can't farm it, and because this game's income grows ten-fold every few hours, a straight root (like
   Cookie Clicker's cube root) would hand out more and more points as time goes on. Counting orders of
   magnitude keeps the pace steady: roughly the same number of points per hour early and late.
   Each point is worth LEG_POINT_BONUS of income, spent or not. */
const PRESTIGE_DIVISOR = 1e10;   // lifetime commitment where "orders" starts counting
const PRESTIGE_SCALE = 0.061;    // points per (order of magnitude)^PRESTIGE_POWER
const PRESTIGE_POWER = 3;        // above 1 = later orders of magnitude are worth more, which offsets the economy slowing down late on
const ACH_NEW_BONUS = 0.002;     // achievements from the achievements update give +0.2% income each (the original ones stay at +1% each)
const LEG_POINT_BONUS = 0.005;   // every Legacy point gives +0.5% income (spent or not)

/* THE LEGACY WEB. Eight arms around a hub, plus bridges between neighbouring arms and capstones far out.
   An arm is: main = a chain of 6, side1 = grows off main[2], side2 = grows off main[4].
   Each node is [name, emoji, effect key, amount]. A node can be bought when you own ANY of the nodes it
   hangs off (capstones need ALL of theirs). Costs and positions are worked out below. */
const FX_TEXT = {
 spd:v=>`Call time passes ${Math.round(v*100)}% faster`,
 drain:v=>`Connection drains ${Math.round(-v*100)}% slower`, heal:v=>`Hey, look! restores ${v} extra stability`,
 revive:()=>`Once per call, a dropped connection revives at 50% instead of ending the call`,
 cps:v=>`+${Math.round(v*100)}% commitment from all callers`, click:v=>`Hey, look! is ${Math.round(v*100)}% stronger and all income +${Math.round(v*CLICK_NODE_INCOME*100)}%`,
 gbf:v=>`Golden bagels appear ${Math.round(v*100)}% more often`, gbd:v=>`Golden bagels stay ${v}s longer`,
 frz:v=>`Frenzy multiplier +${v}x`, wrath:v=>`${Math.round(-v*100)}% fewer counterfeit bagels`, lucky:v=>`Lucky bagels pay ${v+1}x`,
 cost:v=>`Callers cost ${Math.round(-v*100)}% less`, start:v=>`Every new call starts with ${v>=1e3?v.toLocaleString():v} commitment`,
 bhp:v=>`Timrek has ${Math.round(-v*100)}% less health`, bt:v=>`+${v}s to beat Timrek`, brw:v=>`Boss rewards ${v+1}x`,
 luck:v=>`RNGdle rolls skew ${Math.round(v*100)}% luckier`, rwd:v=>`RNGdle roll rewards ${v+1}x`,
 gl:v=>`+${Math.round(v*100)}% to ALL income`, achb:v=>`Each achievement gives +${(v*100).toFixed(1)}% more income`, legb:v=>`Each Legacy point gives +${(v*100).toFixed(2)}% more income`,
 bless:v=>`Blessed counterfeit bagels are ${Math.round(v*100)}% more common`, wfreq:v=>`Winter bagels show up ${Math.round(v*100)}% more often`,
 evw:v=>`Each story event win gives +${(v*100).toFixed(1)}% more income`, bossb:v=>`Each Timrek defeat gives +${(v*100).toFixed(1)}% more income`,
 kept:v=>`When a call ends you keep ${Math.round(v*100)}% more of your commitment`,
 crit:v=>`${Math.round(v*100)}% of Hey, look! clicks are critical hits (10x)`, frzt:v=>`Frenzies last ${v}s longer`, rev2:()=>`The Unending Call can revive you a second time per call`,
 medb:v=>`Each minigame medal gives +${(v*100).toFixed(1)}% more income`, nodeb:v=>`Each Legacy node you own gives +${(v*100).toFixed(1)}% more income`,
 mgs:v=>`Minigames drain the connection ${Math.round(-v*100)}% slower`, dbn:v=>`The daily bonus pays ${v} more minutes of income`
};
const LEG_ARMS = [
 {id:"tm",name:"Time",icon:"⏳",
  main:[["Faster Dial-Up","📡","spd",.08],["Fiber Optic","🔌","spd",.08],["Overclocked Router","⚙️","spd",.1],["Time Dilation Field","🌀","spd",.12],["Chrono Cables","🧵","spd",.15],["Temporal Headset","🎧","spd",.2]],
  side1:[["Night Owl","🦉","spd",.07],["Insomnia","😵","drain",-.05]], side2:[["Hourglass Heart","⌛","spd",.1],["Eternal Midnight","🕛","spd",.2]]},
 {id:"sb",name:"Stability",icon:"📶",
  main:[["Long Leash","🪢","heal",1],["Sturdy Cables","🔗","drain",-.08],["Backup Router","🛜","heal",1],["Mortimer’s Patience","🐢","drain",-.08],["Bagel Break","🥯","heal",2],["Call Insurance","📜","drain",-.1]],
  side1:[["Deep Breaths","🌬️","heal",1],["Calm Server","🧘","drain",-.05]], side2:[["Fiber Backbone","🦴","heal",1],["The Unending Call","♾️","revive",1]]},
 {id:"in",name:"Income",icon:"💰",
  main:[["Bagel Budget","💵","cps",.08],["Cream Cheese Fund","🧀","cps",.08],["Sponsorship Deal","🤝","cps",.1],["Utensils Minus Contract","🍴","cps",.12],["Merch Table","👕","cps",.15],["World Tour","🌍","cps",.2]],
  side1:[["Tip Jar","🫙","cps",.05],["Patreon Page","🎨","cps",.1]], side2:[["Streaming Rights","📺","cps",.15],["Commit-onomy","🏦","cps",.3]]},
 {id:"ck",name:"Clicking",icon:"👆",
  main:[["Warm-Up Fingers","✋","click",.5],["Ergonomic Mouse","🖱️","click",.5],["Hey, Look Reflexes","⚡","click",1],["Drumroll","🥁","click",1],["Double-Click Dojo","🥋","click",1.5],["Carpal Tunnel Cure","🩹","click",2]],
  side1:[["Mechanical Switches","⌨️","click",.5],["Stronger Heals","💪","heal",1]], side2:[["Mouse of Legend","🐭","click",3],["The Look","👀","click",5]]},
 {id:"lk",name:"Bagel Luck",icon:"🍀",
  main:[["Bagel Radar","🔭","gbf",.15],["Slow-Motion Bagels","🐌","gbd",3],["Frenzy Fuel","🔥","frz",2],["Counterfeit Detector","🔍","wrath",-.25],["Bagel Bonanza","🎁","gbf",.25],["Sticky Bagels","🍯","gbd",5]],
  side1:[["Lucky Seven","7️⃣","lucky",1],["Four-Leaf Clover","☘️","lucky",1]], side2:[["Mega Frenzy","💥","frz",4],["Golden Era","👑","lucky",2]]},
 {id:"cl",name:"Callers",icon:"📞",
  main:[["Group Discount","🏷️","cost",-.04],["Bulk Invites","📨","cost",-.04],["Head Start","🏁","start",5e4],["Friend of a Friend","👥","cost",-.06],["Cheap Headsets","🔈","cost",-.06],["Free Trial","🎟️","start",5e7]],
  side1:[["Referral Bonus","📣","cost",-.04],["Group Chat","💬","start",5e5]], side2:[["Loyalty Program","💳","cost",-.06],["Everyone’s Invited","🎉","cost",-.08]]},
 {id:"tv",name:"Timrek and RNGdle",icon:"🎩",
  main:[["Timrek Repellent","🧴","bhp",-.08],["Extra Time","⏱️","bt",4],["Spoils of War","⚔️","brw",1],["Lucky Dice","🎲","luck",.1],["Timrek’s Weakness","🎯","bhp",-.12],["Victory Parade","🎺","brw",2]],
  side1:[["Pocket Sand","🏖️","bhp",-.05],["Boss Bonus","🏅","bossb",.01]], side2:[["Roll Jackpot","🎰","rwd",2],["Legendary Luck","🌈","luck",.2]]},
 {id:"ms",name:"Mastery",icon:"⭐",
  main:[["Veteran","🎖️","gl",.04],["Collector","🗃️","gl",.04],["Completionist","✅","achb",.004],["Old Reliable","🧰","gl",.08],["Legacy Echo","🔔","legb",.002],["Overachiever","🏆","achb",.004]],
  side1:[["Story Buff","📖","evw",.01],["Event Planner","🗓️","evw",.01]], side2:[["Grand Master","🥇","gl",.15],["Back And Committed","🪩","gl",.3]]}
];
/* One-offs: bridges sit between two neighbouring arms (buy either side to reach them). Capstones are far out and need BOTH tips. */
const LEG_HUB = ["Midnight","🌙","gl",.02];
/* THE FAR REACHES: a chain of five off the tip of each arm (every step costs about 1.5x the one before), four Mythic nodes that need two neighbouring chains, and one final node that needs all four.
   They cost a lot on purpose: the points come from lifetime earnings, which take exponentially longer to grow, so these last a long time. Each effect is small on its own. */
const LEG_FAR = {
 tm:[["Leap Second","⏱️","spd",.15],["Daylight Saving","🌅","kept",.05],["Time Zone Hopper","🗺️","spd",.2],["Groundhog Day","🦫","legb",.001],["The Eternal Call","🕰️","spd",.3]],
 sb:[["Shock Absorbers","🧰","drain",-.1],["Second Wind","💨","rev2",1],["Bagel Airbag","🛟","heal",3],["Fortress of Wi-Fi","🏰","drain",-.15],["Mortimer’s Blessing","🙏","mgs",-.4]],
 in:[["Bagel Franchise","🏪","cps",.1],["Corporate Sponsor","🏢","gl",.04],["Bagel Stock Exchange","📈","cps",.15],["Bagel Empire","🏛️","cps",.2],["Monopoly","🎩","gl",.08]],
 ck:[["Autograph Fingers","✍️","click",4],["Lucky Strike","🎯","crit",.02],["Finger Gym","🏋️","click",6],["Critical Look","💢","crit",.03],["The Hand of God","🖐️","click",10]],
 lk:[["Bagel Magnet","🧲","gbf",.3],["Everlasting Bagels","🥖","gbd",8],["Frenzy Forever","♾️","frzt",15],["Hot Streak","🔥","frz",4],["Event Horizon","🕳️","gbf",.5]],
 cl:[["Mass Invite","📬","cost",-.06],["Call Center","☎️","dbn",5],["Wholesale","📦","cost",-.08],["Loyalty Gold","🏅","dbn",10],["Speed Dial","⚡","cost",-.1]],
 tv:[["Boss Rush","🏃","brw",3],["Timrek’s Nightmare","😱","bossb",.01],["Dice Mastery","🎲","luck",.25],["RNGdle Casino","🎰","rwd",4],["The Final Showdown","🥊","bossb",.02]],
 ms:[["Arcade Regular","🕹️","medb",.01],["Trophy Case","🏆","achb",.002],["Web Weaver","🕸️","nodeb",.002],["High Scorer","🎯","medb",.015],["Living Legend","🌟","legb",.002]]};
const LEG_FAR_COSTS = [8, 12, 18, 27, 40];
const LEG_MYTHIC = [["The Long Distance Call","🌌","legb",.002],["Golden Handshake","🤲","gl",.2],["Bagel Dynasty","🏯","cps",.25],["Hall of Fame","🏛️","nodeb",.004]];   // each needs the tips of two neighbouring chains
const LEG_END = ["The End of the Line","🔚","gl",.3];                                                                                       // needs all four Mythics
const LEG_MYTHIC_COST = 80, LEG_END_COST = 150;
const LEG_BRIDGES = [   // between arm i and arm i+1
 ["Hold Music","🎼","kept",.15], ["Snow Day","🌨️","wfreq",1], ["Hey, Look Merch","🧢","click",1], ["Counterfeit Whisperer","🕯️","bless",.5],
 ["Rolodex","📒","start",5e8], ["Hired Muscle","🦾","bhp",-.1], ["Cutscene Pass","🎬","evw",.02], ["Midnight Oil","🛢️","legb",.002]];
const LEG_CAPS = [      // each needs the side2 tips of two neighbouring arms
 ["Perfect Connection","💎","drain",-.1], ["Golden Ratio","🪙","gl",.15], ["Lucky Break","🎆","kept",.2], ["The Last Call","☎️","gl",.25]];
const LEG_COSTS = {hub:1, main:[1,1,2,3,4,6], side1:[1,2], side2:[3,5], bridge:4, cap:16};

const LEG_NODES = [], LEG_BY_ID = {};
let LEG_BASE_COUNT = 0;   // how many nodes the web had before the far reaches (the old "whole web" achievement still means these)
(function buildLegacyWeb(){
  const add = (id, n, cost, req, all, r, ang, kind, arm) => { const o = {id, name:n[0], ic:n[1], key:n[2], amt:n[3], cost, req, all:!!all, x:Math.round(r*Math.cos(ang)), y:Math.round(r*Math.sin(ang)), kind, arm}; LEG_NODES.push(o); LEG_BY_ID[id] = o; };
  const N = LEG_ARMS.length, ang = a => -Math.PI/2 + a*2*Math.PI/N, R0 = 115, STEP = 88, OFF = .3;
  add("hub", LEG_HUB, LEG_COSTS.hub, [], false, 0, 0, "hub", "");
  LEG_ARMS.forEach((A,a)=>{
    A.main.forEach((n,i)=>add(A.id+i, n, LEG_COSTS.main[i], [i ? A.id+(i-1) : "hub"], false, R0+STEP*i, ang(a), "main", A.name));
    A.side1.forEach((n,i)=>add(A.id+"a"+i, n, LEG_COSTS.side1[i], [i ? A.id+"a0" : A.id+"2"], false, R0+STEP*2+STEP*(i+1), ang(a)-OFF, "side", A.name));
    A.side2.forEach((n,i)=>add(A.id+"b"+i, n, LEG_COSTS.side2[i], [i ? A.id+"b0" : A.id+"4"], false, R0+STEP*4+STEP*(i+1), ang(a)+OFF, "side", A.name));
  });
  LEG_BRIDGES.forEach((n,a)=>{ const b = (a+1)%N, A = LEG_ARMS[a], B = LEG_ARMS[b], mid = ang(a) + Math.PI/N;
    add("br"+a, n, LEG_COSTS.bridge, [A.id+"1", B.id+"1"], false, R0+STEP*1+42, mid, "bridge", A.name+" / "+B.name); });
  LEG_CAPS.forEach((n,c)=>{ const a = c*2, b = a+1, A = LEG_ARMS[a], B = LEG_ARMS[b];
    add("cp"+c, n, LEG_COSTS.cap, [A.id+"b1", B.id+"b1"], true, R0+STEP*6+90, (ang(a)+OFF + ang(b)+OFF)/2, "cap", A.name+" + "+B.name); });
  LEG_BASE_COUNT = LEG_NODES.length;
  const RB = R0+STEP*6;   // the tip of side2 is here; the far chain continues straight out from it
  LEG_ARMS.forEach((A,a)=>{ LEG_FAR[A.id].forEach((n,i)=>add(A.id+"f"+i, n, LEG_FAR_COSTS[i], [i ? A.id+"f"+(i-1) : A.id+"b1"], false, RB+STEP*(i+1), ang(a)+OFF, "beyond", A.name)); });
  LEG_MYTHIC.forEach((n,c)=>{ const a = c*2, b = a+1, A = LEG_ARMS[a], B = LEG_ARMS[b];
    add("my"+c, n, LEG_MYTHIC_COST, [A.id+"f4", B.id+"f4"], true, RB+STEP*5+120, (ang(a)+OFF + ang(b)+OFF)/2, "myth", A.name+" + "+B.name); });
  add("end", LEG_END, LEG_END_COST, ["my0","my1","my2","my3"], true, RB+STEP*5+280, -Math.PI/2, "myth", "The very end");
})();
const LEG_TOTAL_COST = LEG_NODES.reduce((a,n)=>a+n.cost, 0);

/* ---------- 12. HOVER / TAP EXPLANATIONS ----------------------------------
   Put data-tip="key" on any HTML element and the matching text shows up on hover (or tap on phones). */
const TIPS = {
 commit:"Commitment is the money of this game. Callers and clicking earn it. You spend it on callers and upgrades.",
 cps:"Commitment per second, from all your callers combined, with every bonus included.",
 click:"How much commitment one Hey, look! gives. One click is worth at most a few percent of your income per second, so clicking helps but the callers do the heavy lifting. Headsets and Legacy raise that limit. Autoclickers are detected and punished!",
 stab:"Connection stability. It is always draining, and every Hey, look! refills some, so just keep clicking and it holds. The longer the call lasts, the faster it drains, but only up to a limit, and at zero the call ends. Callers do NOT keep it up for you.",
 speed:"How fast call time passes. The day counter drives reels, milestones and difficulty. Time upgrades and Legacy speed it up.",
 callers:"Callers make commitment every second. Each one you buy costs 15% more than the last. Upgrades appear as you own more of them.",
 upgrades:"One-time purchases. Caller upgrades double that caller’s output. Headsets make Hey, look! pay more. Time upgrades speed up the call. Hover for details, tap twice on phones to buy.",
 legacy:"Legacy is prestige. Starting a NEW CALL resets your callers, upgrades and commitment, and pays out the Legacy points your lifetime earnings have earned so far (so restarting over and over does not help, and points keep getting harder to earn). Every point gives a small permanent income bonus, spent or not, and you also spend points in the Legacy web.",
 tree:"The Legacy web. Start at the Midnight node in the center and grow outward along the arms. A node needs ANY node it is attached to; the far capstones need BOTH of theirs. Drag to pan, pinch or scroll to zoom, tap a node to read it, then press Buy. You can refund the whole web once per call.",
 val:"RNGdle! You get one roll a day, plus bonus rolls from a random event. Each roll is a 10-digit number. Its size sets the rarity and its digits can earn badges. Collect all 20 badges.",
 rarity:"Rarity depends on how big your number is out of 10 billion: bottom 50% is Common, up to 78% Uncommon, 93% Rare, 99% Epic, and the top 1% is Legendary.",
 streak:"Roll on consecutive real days to build a streak.",
 arc:"The Arcade: every minigame you have met in the story, any time you like. Each medal pays a small reward once, ever; after that it is high scores and leaderboards.",
 ach:"Achievements. Each one adds a little income (its bonus is shown on it). Getting every single one means you have maxed out the whole game.",
 reels:"Clips from the three BAC videos. They unlock as your call gets longer. Finish all the reels of a video to unlock the full video.",
 boss:"Timrek the Terrible tries to take the host chair. Mash Hey, look! before time runs out. He comes back every 40 call days, and tougher each time.",
 winter:"Winter is coming… A rare icy bagel freezes your connection. How long it lasts is up to luck.",
 gold:"Golden bagels float across the screen. Click them quickly for frenzies, luck and more. Counterfeit red ones are Timrek’s and usually hurt you… usually.",
 real:"Our REAL Discord call, counted from January 1, 2026. This is separate from your in-game call.",
 playtime:"Time you are really playing: the page is open and you tapped, clicked or pressed a key in the last 10 minutes.",
 progress:"Your overall completion, averaged across callers, upgrades, achievements, reels, the Legacy tree, RNGdle badges and story events.",
 events:"Little challenges that unlock when you finish certain reels. Finishing one adds +1% income forever."
};

/* ---------- MAYORS ----------
   The daily election (call/js/mayor.js, server in index.js) picks one of 5 callers. Each mayor gives a few SMALL perks, using the same effect keys as the Legacy tree (see FX_TEXT).
   MAYORS[i] belongs to CALLERS[i], so keep the order. The text of each perk is made from FX_TEXT. To tune a mayor, change the numbers here (nothing on the server).
   TIMREK is the rare evil one: slightly worse income, a connection that drains faster, rarer golden bagels, a tougher boss, and the game goes grey. His text is written by hand because the numbers are negative. */
const MAYORS = [
 {title:"Everything Bagel",fx:{gbf:0.15,gbd:2,lucky:0.2}},
 {title:"Cut To The Beat",fx:{gl:0.03,spd:0.04,frzt:5}},
 {title:"Owner's Orders",fx:{gl:0.04,achb:0.001,cost:-0.02}},
 {title:"Crown Grind",fx:{crit:0.015,lucky:0.15,gl:0.03}},
 {title:"Time Lord",fx:{spd:0.05,frz:1,bt:2}},
 {title:"Founder's Patience",fx:{drain:-0.05,heal:0.5,kept:0.05}},
 {title:"Cat In The Heater",fx:{evw:0.005,wrath:-0.15,crit:0.01}},
 {title:"The Afker",fx:{kept:0.08,drain:-0.04,dbn:5}},
 {title:"Best Friends (Finley)",fx:{dbn:5,gl:0.02,cost:-0.02}},
 {title:"Best Friends (Seabury)",fx:{drain:-0.06,heal:0.5,kept:0.05}},
 {title:"Viking Raid",fx:{bhp:-0.05,brw:0.25,bt:2}},
 {title:"Mirror Mirror",fx:{achb:0.001,luck:0.1,cps:0.03}},
 {title:"Hello? Anyone?",fx:{cost:-0.04,gbd:2,dbn:5}},
 {title:"Takes One To Know One",fx:{crit:0.02,frzt:5,luck:0.1}},
 {title:"Aussie Frew",fx:{wrath:-0.2,gbf:0.1,bless:0.25}},
 {title:"Shorts Demon",fx:{spd:0.04,frzt:5,crit:0.01}},
 {title:"Candhorno Rising",fx:{frz:1,gbf:0.1,gl:0.02}},
 {title:"Iced Tea Break",fx:{heal:0.5,drain:-0.04,cost:-0.02}},
 {title:"The Bryce Situation",fx:{gl:0.03,lucky:0.25,bhp:-0.04}},
 {title:"Dude He's Awesome",fx:{gl:0.04,achb:0.001,evw:0.005}},
 {title:"DNDemon",fx:{luck:0.15,rwd:0.25,crit:0.01}},
 {title:"Giraffe Guy",fx:{gbd:3,gbf:0.1,bt:2}},
 {title:"Hey, Look Stampede",fx:{click:0.12,crit:0.02,bhp:-0.05}},
 {title:"Serves His Country",fx:{cost:-0.04,dbn:5,kept:0.05}},
 {title:"Placeholder Party",fx:{gl:0.02,luck:0.1,crit:0.01}},
 {title:"GG",fx:{medb:0.001,gl:0.02,brw:0.25}},
 {title:"Speedcuber",fx:{spd:0.04,crit:0.01,luck:0.1}}
];
const TIMREK = {title:"Rigged Election", slogan:"The votes were counted. Twice.", fx:{gl:-.1,drain:.1,gbf:-.25,bhp:.15},
  // on the ballot he is "Timrek the Terrific" and promises nonsense; in office he is "Timrek the Terrible" and these (real) lines apply
  promises:["A free bagel for everyone*","The call will never drop**","Absolutely no rigging whatsoever","*terms apply  **until it does"],
  lines:["-10% to ALL income (taxes)","Connection drains 10% faster (budget cuts)","Golden bagels appear 25% less often (confiscated)","Timrek has 15% more health (re-election fund)","Everything is… grey (mandatory)"]};
let MAYOR_FX = {};   // the perks of today's mayor (set by call/js/mayor.js); fx() adds them to the Legacy tree
let CARD_GL = 0;   // small income bonus from the BAC card collection (call/js/cards.js); added to fx("gl")
