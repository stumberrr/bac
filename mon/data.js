/* ==========================================================================
   mon/data.js  |  BACemon: the rules data
   --------------------------------------------------------------------------
   Types and the type chart, every move, every BACemon (stats, evolutions,
   BACedex entries), items and Discs. Works in the browser (window.DATA) and in
   Node (the tests and the battle checks use the same file).
   Learnsets are built from a BACemon's types (TYPE_POOL) plus its own moves (x),
   so every BACemon of a type learns the same family of moves at sensible levels.
   ========================================================================== */
(function (root, f) { const D = f(); if (typeof module === "object" && module.exports) module.exports = D; else root.DATA = D; })(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------------- types ---------------- */
  const TYPES = ["normal", "fire", "water", "grass", "electric", "ice", "fighting", "poison", "ground", "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy"];
  const TYPE_COLOR = { normal: "#a8a878", fire: "#f08030", water: "#6890f0", grass: "#78c850", electric: "#e8c020", ice: "#68c8d8", fighting: "#c03028", poison: "#a040a0", ground: "#d8b060", flying: "#a890f0", psychic: "#f85888", bug: "#a8b820", rock: "#b8a038", ghost: "#705898", dragon: "#7038f8", dark: "#705848", steel: "#a0a0c0", fairy: "#ee99ac" };
  const SE = { // attacking type: [double damage against], [half], [none]
    normal: [[], ["rock", "steel"], ["ghost"]],
    fire: [["grass", "ice", "bug", "steel"], ["fire", "water", "rock", "dragon"], []],
    water: [["fire", "ground", "rock"], ["water", "grass", "dragon"], []],
    grass: [["water", "ground", "rock"], ["fire", "grass", "poison", "flying", "bug", "dragon", "steel"], []],
    electric: [["water", "flying"], ["electric", "grass", "dragon"], ["ground"]],
    ice: [["grass", "ground", "flying", "dragon"], ["fire", "water", "ice", "steel"], []],
    fighting: [["normal", "ice", "rock", "dark", "steel"], ["poison", "flying", "psychic", "bug", "fairy"], ["ghost"]],
    poison: [["grass", "fairy"], ["poison", "ground", "rock", "ghost"], ["steel"]],
    ground: [["fire", "electric", "poison", "rock", "steel"], ["grass", "bug"], ["flying"]],
    flying: [["grass", "fighting", "bug"], ["electric", "rock", "steel"], []],
    psychic: [["fighting", "poison"], ["psychic", "steel"], ["dark"]],
    bug: [["grass", "psychic", "dark"], ["fire", "fighting", "poison", "flying", "ghost", "steel", "fairy"], []],
    rock: [["fire", "ice", "flying", "bug"], ["fighting", "ground", "steel"], []],
    ghost: [["psychic", "ghost"], ["dark"], ["normal"]],
    dragon: [["dragon"], ["steel"], ["fairy"]],
    dark: [["psychic", "ghost"], ["fighting", "dark", "fairy"], []],
    steel: [["ice", "rock", "fairy"], ["fire", "water", "electric", "steel"], []],
    fairy: [["fighting", "dragon", "dark"], ["fire", "poison", "steel"], []],
  };
  function eff(atk, defTypes) {
    let m = 1; const e = SE[atk]; if (!e) return 1;
    for (const d of defTypes) { if (!d) continue; if (e[2].includes(d)) return 0; if (e[0].includes(d)) m *= 2; else if (e[1].includes(d)) m *= 0.5; }
    return m;
  }

  /* ---------------- moves ----------------
     [id, name, type, category p/s/t (physical, special, status), power, accuracy (0 = never misses), pp, effects]
     effects: st+ch status chance, conf, flinch, stat (target) / self (user) stage changes with ch/sch chance, drain, recoil,
     heal, crit (high crit), acrit (always crits), prio, multi [min,max], fixed "lv", rest, protect, endure, roar,
     reversal, cure, random, nothing, fakeout */
  const MOVE_LIST = [
    // normal
    ["tackle", "Tackle", "normal", "p", 40, 100, 35], ["scratch", "Scratch", "normal", "p", 40, 100, 35], ["quickattack", "Quick Attack", "normal", "p", 40, 100, 30, { prio: 1 }],
    ["bageltoss", "Bagel Toss", "normal", "p", 65, 95, 20, { crit: 1 }], ["headbutt", "Headbutt", "normal", "p", 70, 100, 15, { flinch: 30 }], ["bodyslam", "Body Slam", "normal", "p", 85, 100, 15, { st: "par", ch: 30 }],
    ["doubleedge", "Double-Edge", "normal", "p", 120, 100, 15, { recoil: 0.33 }], ["swift", "Swift", "normal", "s", 60, 0, 20], ["hypervoice", "Hyper Voice", "normal", "s", 90, 100, 10],
    ["micdrop", "Mic Drop", "normal", "s", 120, 90, 5, { self: [["spa", -2]] }], ["growl", "Growl", "normal", "t", 0, 100, 40, { stat: [["atk", -1]] }], ["tailwhip", "Tail Whip", "normal", "t", 0, 100, 30, { stat: [["def", -1]] }],
    ["leer", "Leer", "normal", "t", 0, 100, 30, { stat: [["def", -1]] }], ["screech", "Screech", "normal", "t", 0, 85, 40, { stat: [["def", -2]] }], ["supersonic", "Supersonic", "normal", "t", 0, 55, 20, { conf: 100 }],
    ["giraffefact", "Giraffe Fact", "normal", "t", 0, 90, 15, { conf: 100 }], ["speedrun", "Speedrun", "normal", "t", 0, 0, 30, { self: [["spe", 2]] }], ["sworddance", "Sword Dance", "normal", "t", 0, 0, 20, { self: [["atk", 2]] }],
    ["welcomein", "Welcome In", "normal", "t", 0, 0, 10, { heal: 0.5 }], ["keepalive", "Keep Alive", "normal", "t", 0, 0, 10, { endure: 1, prio: 4 }], ["protect", "Protect", "normal", "t", 0, 0, 10, { protect: 1, prio: 4 }],
    ["afk", "AFK", "normal", "t", 0, 0, 10, { rest: 1 }], ["recover", "Recover", "normal", "t", 0, 0, 10, { heal: 0.5 }], ["placeholder", "Placeholder", "normal", "t", 0, 0, 10, { random: 1 }],
    ["comingsoon", "Coming Soon", "normal", "t", 0, 0, 40, { nothing: 1 }], ["beanstalkbarber", "Beanstalk Barber", "normal", "t", 0, 100, 20, { roar: 1, prio: -6 }], ["hyperfang", "Hyper Fang", "normal", "p", 80, 90, 15, { flinch: 10 }],
    // fire
    ["ember", "Ember", "fire", "s", 40, 100, 25, { st: "brn", ch: 10 }], ["flamewheel", "Flame Wheel", "fire", "p", 60, 100, 25, { st: "brn", ch: 10 }], ["firefang", "Fire Fang", "fire", "p", 65, 95, 15, { st: "brn", ch: 10, flinch: 10 }],
    ["firepunch", "Fire Punch", "fire", "p", 75, 100, 15, { st: "brn", ch: 10 }], ["flamethrower", "Flamethrower", "fire", "s", 90, 100, 15, { st: "brn", ch: 10 }], ["fireblast", "Fire Blast", "fire", "s", 110, 85, 5, { st: "brn", ch: 10 }],
    ["flarecharge", "Flare Charge", "fire", "p", 120, 100, 15, { recoil: 0.33, st: "brn", ch: 10 }], ["willowisp", "Will-o-Wisp", "fire", "t", 0, 85, 15, { st: "brn", ch: 100 }], ["top7revival", "Top 7 Revival", "fire", "s", 110, 95, 5, { st: "brn", ch: 30 }],
    ["baconsizzle", "Bacon Sizzle", "fire", "p", 70, 100, 20, { self: [["spe", 1]], sch: 30 }],
    // water
    ["watergun", "Water Gun", "water", "s", 40, 100, 25], ["aquajet", "Aqua Jet", "water", "p", 40, 100, 20, { prio: 1 }], ["bubblebeam", "Bubble Beam", "water", "s", 65, 100, 20, { stat: [["spe", -1]], ch: 10 }],
    ["waterpulse", "Water Pulse", "water", "s", 60, 100, 20, { conf: 20 }], ["waterfall", "Waterfall", "water", "p", 80, 100, 15, { flinch: 20 }], ["aquatail", "Aqua Tail", "water", "p", 90, 90, 10],
    ["surf", "Surf", "water", "s", 90, 100, 15], ["hydropump", "Hydro Pump", "water", "s", 110, 80, 5], ["sipicedtea", "Sip Iced Tea", "water", "t", 0, 0, 10, { heal: 0.5 }],
    ["spincycle", "Spin Cycle", "water", "s", 70, 100, 15, { self: [["spe", 1]], sch: 50 }],
    // grass
    ["vinewhip", "Vine Whip", "grass", "p", 45, 100, 25], ["megadrain", "Mega Drain", "grass", "s", 40, 100, 15, { drain: 0.5 }], ["razorleaf", "Razor Leaf", "grass", "p", 55, 95, 25, { crit: 1 }],
    ["gigadrain", "Giga Drain", "grass", "s", 75, 100, 10, { drain: 0.5 }], ["seedbomb", "Seed Bomb", "grass", "p", 80, 100, 15], ["energyball", "Energy Ball", "grass", "s", 90, 100, 10, { stat: [["spd", -1]], ch: 10 }],
    ["leafblade", "Leaf Blade", "grass", "p", 90, 100, 15, { crit: 1 }], ["petalstorm", "Petal Storm", "grass", "s", 120, 90, 5, { self: [["spa", -2]] }], ["sleeppowder", "Sleep Powder", "grass", "t", 0, 75, 15, { st: "slp", ch: 100 }],
    ["stunspore", "Stun Spore", "grass", "t", 0, 75, 30, { st: "par", ch: 100 }], ["rootslam", "Root Slam", "grass", "p", 100, 90, 10, { stat: [["spe", -1]], ch: 30 }],
    // electric
    ["thundershock", "Thunder Shock", "electric", "s", 40, 100, 30, { st: "par", ch: 10 }], ["ping", "Ping", "electric", "p", 40, 100, 30, { prio: 1 }], ["spark", "Spark", "electric", "p", 65, 100, 20, { st: "par", ch: 30 }],
    ["thunderfang", "Thunder Fang", "electric", "p", 65, 95, 15, { st: "par", ch: 10, flinch: 10 }], ["thunderbolt", "Thunderbolt", "electric", "s", 90, 100, 15, { st: "par", ch: 10 }], ["wildcharge", "Wild Charge", "electric", "p", 90, 100, 15, { recoil: 0.25 }],
    ["thunder", "Thunder", "electric", "s", 110, 70, 10, { st: "par", ch: 30 }], ["staticnoise", "Static Noise", "electric", "t", 0, 90, 20, { st: "par", ch: 100 }], ["looptheloop", "Loop the Loop", "electric", "p", 90, 100, 10, { self: [["spe", 1]], sch: 100 }],
    ["eternalcall", "Eternal Call", "electric", "s", 120, 100, 5, { self: [["spa", 1]], sch: 30 }],
    // ice
    ["powdersnow", "Powder Snow", "ice", "s", 40, 100, 25, { st: "frz", ch: 10 }], ["iceshard", "Ice Shard", "ice", "p", 40, 100, 30, { prio: 1 }], ["icefang", "Ice Fang", "ice", "p", 65, 95, 15, { st: "frz", ch: 10, flinch: 10 }],
    ["snowballfight", "Snowball Fight", "ice", "p", 25, 100, 20, { multi: [2, 5] }], ["iciclecrash", "Icicle Crash", "ice", "p", 85, 90, 10, { flinch: 30 }], ["icebeam", "Ice Beam", "ice", "s", 90, 100, 10, { st: "frz", ch: 10 }],
    ["blizzard", "Blizzard", "ice", "s", 110, 70, 5, { st: "frz", ch: 10 }],
    // fighting
    ["lowkick", "Low Kick", "fighting", "p", 50, 100, 20], ["karatechop", "Karate Chop", "fighting", "p", 50, 100, 25, { crit: 1 }], ["brickbreak", "Brick Break", "fighting", "p", 75, 100, 15],
    ["clutch", "Clutch", "fighting", "p", 0, 100, 15, { reversal: 1 }], ["parkour", "Parkour", "fighting", "p", 75, 0, 15], ["battlebox", "Battle Box", "fighting", "p", 85, 100, 10, { self: [["def", 1]], sch: 30 }],
    ["aurasphere", "Aura Sphere", "fighting", "s", 80, 0, 20], ["closecombat", "Close Combat", "fighting", "p", 120, 100, 5, { self: [["def", -1], ["spd", -1]] }], ["salute", "Salute", "fighting", "t", 0, 0, 20, { self: [["atk", 1], ["def", 1]] }],
    ["ragequit", "Rage Quit", "fighting", "p", 130, 85, 5, { recoil: 0.5 }],
    // poison
    ["poisonsting", "Poison Sting", "poison", "p", 15, 100, 35, { st: "psn", ch: 30 }], ["acid", "Acid", "poison", "s", 40, 100, 30, { stat: [["spd", -1]], ch: 10 }], ["sludge", "Sludge", "poison", "s", 65, 100, 20, { st: "psn", ch: 30 }],
    ["poisonjab", "Poison Jab", "poison", "p", 80, 100, 20, { st: "psn", ch: 30 }], ["sludgebomb", "Sludge Bomb", "poison", "s", 90, 100, 10, { st: "psn", ch: 30 }], ["gunkshot", "Gunk Shot", "poison", "p", 120, 80, 5, { st: "psn", ch: 30 }],
    ["toxic", "Toxic", "poison", "t", 0, 90, 10, { st: "tox", ch: 100 }], ["poisonpowder", "Poison Powder", "poison", "t", 0, 75, 35, { st: "psn", ch: 100 }], ["slimyjoke", "Slimy Joke", "poison", "s", 80, 100, 15, { conf: 30 }],
    // ground
    ["mudslap", "Mud-Slap", "ground", "s", 20, 100, 10, { stat: [["acc", -1]], ch: 100 }], ["sandattack", "Sand Attack", "ground", "t", 0, 100, 15, { stat: [["acc", -1]] }], ["bulldoze", "Bulldoze", "ground", "p", 60, 100, 20, { stat: [["spe", -1]], ch: 100 }],
    ["earthpower", "Earth Power", "ground", "s", 90, 100, 10, { stat: [["spd", -1]], ch: 10 }], ["earthquake", "Earthquake", "ground", "p", 100, 100, 10], ["horsedefense", "Horse Defense", "ground", "t", 0, 0, 15, { self: [["def", 2]] }],
    ["stampede", "Stampede", "ground", "p", 95, 95, 10, { flinch: 20 }],
    // flying
    ["peck", "Peck", "flying", "p", 35, 100, 35], ["gust", "Gust", "flying", "s", 40, 100, 35], ["wingattack", "Wing Attack", "flying", "p", 60, 100, 35],
    ["aircutter", "Air Cutter", "flying", "s", 60, 95, 25, { crit: 1 }], ["airslash", "Air Slash", "flying", "s", 75, 95, 15, { flinch: 30 }], ["drillpeck", "Drill Peck", "flying", "p", 80, 100, 20],
    ["bravebird", "Brave Bird", "flying", "p", 120, 100, 15, { recoil: 0.33 }], ["expressrush", "Express Rush", "flying", "p", 100, 100, 10, { recoil: 0.25 }],
    ["capeflourish", "Cape Flourish", "flying", "s", 90, 100, 10, { self: [["atk", 1], ["def", 1], ["spa", 1], ["spd", 1], ["spe", 1]], sch: 10 }],
    // psychic
    ["confusion", "Confusion", "psychic", "s", 50, 100, 25, { conf: 10 }], ["psybeam", "Psybeam", "psychic", "s", 65, 100, 20, { conf: 10 }], ["zenheadbutt", "Zen Headbutt", "psychic", "p", 80, 90, 15, { flinch: 20 }],
    ["psychic", "Psychic", "psychic", "s", 90, 100, 10, { stat: [["spd", -1]], ch: 10 }], ["hypnosis", "Hypnosis", "psychic", "t", 0, 60, 20, { st: "slp", ch: 100 }], ["dramaticpause", "Dramatic Pause", "psychic", "t", 0, 0, 20, { self: [["spa", 1], ["spd", 1]] }],
    ["natural20", "Natural 20", "psychic", "s", 60, 100, 15, { acrit: 1 }], ["spoonbend", "Spoon Bend", "psychic", "s", 75, 100, 15, { conf: 20 }], ["abduct", "Abduct", "psychic", "s", 85, 100, 10, { stat: [["spd", -1]], ch: 20 }],
    // bug
    ["bugbite", "Bug Bite", "bug", "p", 60, 100, 20], ["strugglebug", "Struggle Bug", "bug", "s", 50, 100, 20, { stat: [["spa", -1]], ch: 100 }], ["stringshot", "String Shot", "bug", "t", 0, 95, 40, { stat: [["spe", -2]] }],
    ["signalbeam", "Signal Beam", "bug", "s", 75, 100, 15, { conf: 10 }], ["xscissor", "X-Scissor", "bug", "p", 80, 100, 15], ["bugbuzz", "Bug Buzz", "bug", "s", 90, 100, 10, { stat: [["spd", -1]], ch: 10 }],
    ["buffering", "Buffering", "bug", "t", 0, 0, 20, { self: [["def", 1], ["spd", 1]] }],
    // rock
    ["rockthrow", "Rock Throw", "rock", "p", 50, 90, 15], ["rocktomb", "Rock Tomb", "rock", "p", 60, 95, 15, { stat: [["spe", -1]], ch: 100 }], ["rockslide", "Rock Slide", "rock", "p", 75, 90, 10, { flinch: 30 }],
    ["powergem", "Power Gem", "rock", "s", 80, 100, 20], ["stoneedge", "Stone Edge", "rock", "p", 100, 80, 5, { crit: 1 }], ["holeinthewall", "Hole in the Wall", "rock", "p", 90, 85, 10, { flinch: 20 }],
    ["cobblestorm", "Cobble Storm", "rock", "s", 95, 90, 10],
    // ghost
    ["lick", "Lick", "ghost", "p", 30, 100, 30, { st: "par", ch: 30 }], ["astonish", "Astonish", "ghost", "p", 30, 100, 15, { flinch: 30 }], ["jumpscare", "Jumpscare", "ghost", "p", 40, 100, 10, { fakeout: 1, prio: 3 }],
    ["shadowsneak", "Shadow Sneak", "ghost", "p", 40, 100, 30, { prio: 1 }], ["shadowclaw", "Shadow Claw", "ghost", "p", 70, 100, 15, { crit: 1 }], ["shadowball", "Shadow Ball", "ghost", "s", 80, 100, 15, { stat: [["spd", -1]], ch: 20 }],
    ["disconnect", "Disconnect", "ghost", "s", 90, 0, 10],
    // dragon
    ["twister", "Twister", "dragon", "s", 40, 100, 20, { flinch: 20 }], ["dragonbreath", "Dragon Breath", "dragon", "s", 60, 100, 20, { st: "par", ch: 30 }], ["dragonclaw", "Dragon Claw", "dragon", "p", 80, 100, 15],
    ["dragonpulse", "Dragon Pulse", "dragon", "s", 85, 100, 10], ["dragonrush", "Dragon Rush", "dragon", "p", 100, 75, 10, { flinch: 20 }], ["servercrash", "Server Crash", "dragon", "s", 130, 90, 5, { self: [["spa", -2]] }],
    // dark
    ["bite", "Bite", "dark", "p", 60, 100, 25, { flinch: 30 }], ["feintattack", "Feint Attack", "dark", "p", 60, 0, 20], ["lagspike", "Lag Spike", "dark", "s", 0, 100, 15, { fixed: "lv" }],
    ["nightslash", "Night Slash", "dark", "p", 70, 100, 15, { crit: 1 }], ["crunch", "Crunch", "dark", "p", 80, 100, 15, { stat: [["def", -1]], ch: 20 }], ["darkpulse", "Dark Pulse", "dark", "s", 80, 100, 15, { flinch: 20 }],
    ["shortsspam", "Shorts Spam", "dark", "p", 20, 100, 15, { multi: [2, 5] }], ["ravebite", "Rave Bite", "dark", "p", 85, 100, 10, { crit: 1 }],
    // steel
    ["metalclaw", "Metal Claw", "steel", "p", 50, 95, 35, { self: [["atk", 1]], sch: 10 }], ["magnetbomb", "Magnet Bomb", "steel", "s", 60, 0, 20], ["ironhead", "Iron Head", "steel", "p", 80, 100, 15, { flinch: 30 }],
    ["flashcannon", "Flash Cannon", "steel", "s", 80, 100, 10, { stat: [["spd", -1]], ch: 10 }], ["meteormash", "Meteor Mash", "steel", "p", 90, 90, 10, { self: [["atk", 1]], sch: 20 }], ["irondefense", "Iron Defense", "steel", "t", 0, 0, 15, { self: [["def", 2]] }],
    ["isthatironman", "Is That Ironman?", "steel", "t", 0, 90, 15, { conf: 100 }], ["banhammer", "Ban Hammer", "steel", "p", 120, 100, 5], ["barbercut", "Barber Cut", "steel", "p", 75, 100, 15, { crit: 1 }],
    // fairy
    ["fairywind", "Fairy Wind", "fairy", "s", 40, 100, 30], ["disarmingvoice", "Disarming Voice", "fairy", "s", 40, 0, 15], ["drainingkiss", "Draining Kiss", "fairy", "s", 50, 100, 10, { drain: 0.75 }],
    ["crowntake", "Crown Take", "fairy", "s", 80, 100, 15, { self: [["spa", 1]], sch: 30 }], ["dazzlinggleam", "Dazzling Gleam", "fairy", "s", 80, 100, 10], ["playrough", "Play Rough", "fairy", "p", 90, 90, 10, { stat: [["atk", -1]], ch: 10 }],
    ["moonblast", "Moonblast", "fairy", "s", 95, 100, 15, { stat: [["spa", -1]], ch: 30 }], ["zebrabread", "Zebra Bread", "fairy", "t", 0, 0, 10, { heal: 0.5, cure: 1 }], ["cocoarush", "Cocoa Rush", "fairy", "p", 90, 100, 10, { self: [["spe", 1]], sch: 30 }],
    // added in 1.2: moves from the BAC videos and the callers
    ["twobirds", "Two Birds", "flying", "p", 35, 100, 20, { multi: [2, 2] }], ["growamoon", "Grow a Moon", "fairy", "s", 95, 100, 10, { drain: 0.5 }], ["fiddlesticks", "Fiddlesticks", "bug", "s", 85, 100, 10, { stat: [["spd", -1]], ch: 20 }],
    ["tooincredible", "Too Incredible", "normal", "p", 110, 90, 5, { recoil: 0.25 }], ["macarena", "Macarena", "fighting", "t", 0, 0, 20, { self: [["atk", 1], ["spe", 1]] }], ["fruitloops", "Fruit Loops", "water", "s", 25, 100, 15, { multi: [2, 5] }],
    ["nobatteries", "No Batteries", "electric", "s", 120, 100, 5, { self: [["spa", -2]] }], ["clickspam", "Click Spam", "electric", "p", 20, 100, 20, { multi: [2, 5] }], ["popupspam", "Pop-Up Spam", "electric", "s", 75, 100, 15, { conf: 30 }],
    ["hotsoup", "Hot Soup", "water", "s", 90, 100, 10, { st: "brn", ch: 30 }], ["newyears", "New Year's", "fire", "s", 110, 90, 5, { self: [["spa", -1]] }], ["smudge", "Smudge", "dark", "s", 75, 100, 15, { stat: [["spa", -1]], ch: 30 }],
    ["paintbucket", "Paint Bucket", "fairy", "s", 90, 100, 10, { stat: [["spd", -1]], ch: 20 }], ["goober", "Goober", "poison", "p", 80, 100, 15, { conf: 20 }], ["peekaboo", "Peekaboo", "ghost", "p", 70, 100, 15, { flinch: 30 }],
    ["frewkick", "Frew Kick", "fighting", "p", 100, 90, 10, { flinch: 20 }], ["threehearts", "Three Hearts", "fairy", "s", 85, 100, 10, { drain: 0.5 }], ["fanmail", "Fan Mail", "flying", "s", 80, 100, 15, { conf: 20 }],
    ["resume", "Resume", "psychic", "p", 70, 100, 15, { crit: 1 }], ["flashphoto", "Flash Photo", "normal", "s", 80, 100, 15, { flinch: 30 }], ["joincall", "Join Call", "ghost", "s", 95, 100, 10],
    ["sofunny", "So Funny", "dark", "s", 80, 100, 10, { conf: 30 }], ["itsokay", "It's Okay", "fairy", "t", 0, 0, 10, { heal: 0.5, cure: 1 }], ["plagiarism", "Plagiarism", "normal", "t", 0, 0, 20, { copy: 1 }],
    ["itsnothing", "It's Nothing", "ghost", "s", 85, 100, 10, { conf: 20 }], ["callended", "Call Ended", "ghost", "s", 120, 85, 5], ["worldrecord", "World Record", "dragon", "p", 120, 100, 5, { self: [["atk", -1]] }],
    ["tenthousand", "Ten Thousand", "ground", "s", 110, 95, 5, { stat: [["spe", -1]], ch: 100 }], ["selfreflect", "Self-Reflect", "psychic", "t", 0, 0, 10, { heal: 0.5 }], ["imwatching", "I'm Watching", "dark", "s", 100, 0, 10],
  ];
  const MOVES = {};
  for (const [id, name, type, cat, pow, acc, pp, fx] of MOVE_LIST) MOVES[id] = { id, name, type, cat, pow, acc, pp, fx: fx || {}, prio: (fx && fx.prio) || 0 };

  /* ---------------- learnsets from types ----------------
     [level, move, who learns it: p = physical attackers, s = special attackers, b = everyone] */
  const TYPE_POOL = {
    normal: [[1, "tackle", "b"], [6, "quickattack", "p"], [9, "swift", "s"], [15, "headbutt", "p"], [22, "bodyslam", "p"], [30, "hypervoice", "s"], [38, "doubleedge", "p"]],
    fire: [[5, "ember", "s"], [8, "flamewheel", "p"], [14, "firefang", "p"], [20, "firepunch", "p"], [27, "flamethrower", "s"], [33, "willowisp", "b"], [40, "flarecharge", "p"], [46, "fireblast", "s"]],
    water: [[5, "watergun", "s"], [8, "aquajet", "p"], [13, "bubblebeam", "s"], [18, "waterpulse", "s"], [22, "waterfall", "p"], [29, "surf", "s"], [36, "aquatail", "p"], [44, "hydropump", "s"]],
    grass: [[5, "vinewhip", "p"], [7, "megadrain", "s"], [11, "sleeppowder", "b"], [13, "razorleaf", "p"], [21, "gigadrain", "s"], [25, "seedbomb", "p"], [33, "energyball", "s"], [35, "leafblade", "p"], [46, "petalstorm", "s"]],
    electric: [[1, "thundershock", "s"], [7, "ping", "p"], [11, "staticnoise", "b"], [15, "spark", "p"], [20, "thunderfang", "p"], [28, "thunderbolt", "s"], [34, "wildcharge", "p"], [44, "thunder", "s"]],
    ice: [[5, "powdersnow", "s"], [9, "iceshard", "p"], [16, "icefang", "p"], [24, "snowballfight", "p"], [30, "icebeam", "s"], [34, "iciclecrash", "p"], [46, "blizzard", "s"]],
    fighting: [[5, "lowkick", "p"], [9, "karatechop", "p"], [16, "salute", "b"], [19, "brickbreak", "p"], [26, "aurasphere", "s"], [32, "clutch", "p"], [42, "closecombat", "p"]],
    poison: [[1, "poisonsting", "p"], [6, "acid", "s"], [12, "poisonpowder", "b"], [17, "sludge", "s"], [24, "poisonjab", "p"], [30, "toxic", "b"], [34, "sludgebomb", "s"], [44, "gunkshot", "p"]],
    ground: [[4, "sandattack", "b"], [7, "mudslap", "s"], [15, "bulldoze", "p"], [27, "earthpower", "s"], [36, "earthquake", "p"]],
    flying: [[5, "gust", "s"], [5, "peck", "p"], [12, "wingattack", "p"], [16, "aircutter", "s"], [25, "airslash", "s"], [28, "drillpeck", "p"], [42, "bravebird", "p"]],
    psychic: [[5, "confusion", "s"], [12, "hypnosis", "b"], [16, "psybeam", "s"], [23, "zenheadbutt", "p"], [28, "dramaticpause", "b"], [33, "psychic", "s"], [40, "recover", "b"]],
    bug: [[1, "stringshot", "b"], [6, "bugbite", "p"], [9, "strugglebug", "s"], [18, "signalbeam", "s"], [26, "xscissor", "p"], [34, "bugbuzz", "s"]],
    rock: [[4, "rockthrow", "p"], [10, "sandattack", "b"], [14, "rocktomb", "p"], [22, "rockslide", "p"], [28, "powergem", "s"], [40, "stoneedge", "p"]],
    ghost: [[1, "lick", "p"], [5, "astonish", "b"], [12, "shadowsneak", "p"], [19, "willowisp", "s"], [24, "shadowclaw", "p"], [30, "shadowball", "s"], [40, "disconnect", "s"]],
    dragon: [[5, "twister", "s"], [12, "dragonbreath", "s"], [24, "dragonclaw", "p"], [31, "dragonpulse", "s"], [39, "dragonrush", "p"]],
    dark: [[4, "bite", "p"], [8, "leer", "b"], [14, "feintattack", "p"], [20, "nightslash", "p"], [26, "crunch", "p"], [30, "darkpulse", "s"]],
    steel: [[5, "metalclaw", "p"], [12, "magnetbomb", "s"], [17, "irondefense", "b"], [25, "ironhead", "p"], [30, "flashcannon", "s"], [40, "meteormash", "p"]],
    fairy: [[1, "fairywind", "s"], [6, "disarmingvoice", "s"], [12, "drainingkiss", "s"], [22, "dazzlinggleam", "s"], [30, "playrough", "p"], [38, "moonblast", "s"]],
  };

  /* ---------------- BACemon ----------------
     [id, name, types, base stats (hp atk def spa spd spe), growth (f fast, m medium, s slow), catch rate, base exp,
      evolution {lv, to} or {item, to} (list for branches), category, height m, weight kg, BACedex entry, extra moves [[lv, move]]] */
  const SPECIES_LIST = [
    ["bacorn", "Bacorn", ["grass"], [45, 49, 49, 65, 65, 45], "m", 45, 64, { lv: 16, to: "saplink" }, "Acorn Squirrel", 0.4, 6.2, "It wears its acorn shell like a hat and never takes it off, even to sleep. Prof. Mortimer's first pick.", [[1, "growl"], [4, "vinewhip"], [10, "quickattack"]]],
    ["saplink", "Saplink", ["grass"], [60, 62, 63, 80, 80, 60], "m", 45, 142, { lv: 36, to: "committree" }, "Sapling", 0.9, 18, "The acorn cracked open and a sapling grew from its tail. It plants seeds wherever it naps.", [[1, "growl"], [4, "vinewhip"], [10, "quickattack"]]],
    ["committree", "Committree", ["grass", "ground"], [85, 90, 95, 95, 90, 70], "m", 45, 236, null, "Committed", 2.1, 155, "Once it puts down roots, nothing moves it. It has stayed in the same call for over a hundred years.", [[1, "growl"], [4, "vinewhip"], [36, "rootslam"]]],
    ["sizzlet", "Sizzlet", ["fire"], [44, 58, 44, 58, 44, 61], "m", 45, 62, { lv: 16, to: "sizzlehog" }, "Sizzle Piglet", 0.5, 9, "The stripes on its back sizzle when it's happy. It smells like breakfast all the time.", [[1, "growl"], [10, "baconsizzle"]]],
    ["sizzlehog", "Sizzlehog", ["fire"], [60, 80, 58, 72, 58, 77], "m", 45, 142, { lv: 36, to: "searhog" }, "Sizzle Hog", 1.0, 42, "Its tusks get hot enough to toast bread. Fights by charging in with its mane blazing.", [[1, "growl"], [10, "baconsizzle"]]],
    ["searhog", "Searhog", ["fire", "fighting"], [80, 110, 75, 95, 70, 100], "m", 45, 240, null, "Champion Hog", 1.8, 120, "It won its belt in a match nobody remembers. It has never taken it off since.", [[1, "growl"], [36, "brickbreak"], [44, "closecombat"]]],
    ["ravepup", "Ravepup", ["water"], [50, 52, 55, 50, 56, 50], "m", 45, 63, { lv: 16, to: "raverfin" }, "Onesie Pup", 0.4, 8, "It found a shark onesie at a party and never took it off. Members of The Ravers love it.", [[1, "growl"], [9, "bite"]]],
    ["raverfin", "Raverfin", ["water"], [65, 70, 70, 65, 70, 65], "m", 45, 142, { lv: 36, to: "ravershark" }, "Raver", 1.1, 30, "The onesie fins have started to become real. Its stripes glow when music plays.", [[1, "growl"], [9, "bite"]]],
    ["ravershark", "Ravershark", ["water", "dark"], [85, 110, 85, 90, 80, 80], "m", 45, 239, null, "Rave Shark", 2.0, 130, "The party never ends while it's around. Its neon stripes can be seen from across the sea.", [[1, "growl"], [9, "bite"], [36, "ravebite"]]],
    ["coocall", "Coocall", ["normal", "flying"], [40, 45, 40, 35, 35, 56], "f", 255, 50, { lv: 18, to: "hootcall" }, "Pigeon", 0.3, 1.8, "It coos into every call at exactly the wrong moment. Seen in every town in the BAC region.", [[1, "growl"]]],
    ["hootcall", "Hootcall", ["normal", "flying"], [63, 60, 55, 50, 50, 71], "f", 120, 122, { lv: 36, to: "megaphowl" }, "Night Owl", 0.9, 22, "It stays up all night in the call. Its eyes never close, even when it's AFK.", [[1, "growl"]]],
    ["megaphowl", "Megaphowl", ["normal", "flying"], [83, 80, 75, 90, 70, 101], "f", 45, 216, null, "Megaphone", 1.5, 39, "Its chest is a speaker and its beak is a megaphone. It ends every argument with a mic drop.", [[1, "growl"], [36, "micdrop"]]],
    ["hellocat", "Hellocat", ["normal"], [45, 48, 42, 40, 42, 68], "f", 190, 58, { lv: 26, to: "hellynx" }, "Hello", 0.4, 4.2, "\"Hello?\" It says it to everyone it meets, mostly to see who will answer.", [[1, "growl"], [12, "bite"], [20, "screech"]]],
    ["hellynx", "Hellynx", ["normal"], [70, 80, 65, 65, 65, 100], "f", 90, 148, null, "Hello", 1.0, 30, "It picks up every call on the first ring. \"Hello? HELLO?\" Nobody has ever heard it say anything else.", [[1, "growl"], [12, "bite"], [20, "screech"], [34, "hyperfang"]]],
    ["beaglet", "Beaglet", ["normal"], [55, 60, 45, 35, 45, 60], "m", 190, 61, { lv: 28, to: "beaglord" }, "Hoodie Pup", 0.5, 9, "It wears a little blue hoodie. It follows explorers around BeagleSMP until they let it join.", [[1, "tailwhip"], [11, "bite"]]],
    ["beaglord", "Beaglord", ["normal"], [80, 95, 70, 55, 70, 90], "m", 75, 156, null, "Guardian Dog", 1.3, 40, "The guardian of BeagleSMP. It says \"GG\" after every battle, win or lose.", [[1, "tailwhip"], [11, "bite"], [28, "crunch"]]],
    ["loadpillar", "Loadpillar", ["bug"], [45, 30, 35, 20, 20, 45], "f", 255, 39, { lv: 7, to: "bufferpod" }, "Loading", 0.3, 2.9, "Each segment fills in like a loading bar. It has never once reached 100%.", [[1, "tackle"]]],
    ["bufferpod", "Bufferpod", ["bug"], [50, 20, 55, 25, 25, 30], "f", 120, 72, { lv: 10, to: "bufferfly" }, "Buffering", 0.7, 10, "It spins in place like a loading wheel while it thinks. It thinks for a long time.", [[1, "buffering"]]],
    ["bufferfly", "Bufferfly", ["bug", "psychic"], [60, 45, 50, 90, 80, 70], "f", 45, 178, null, "Spinner", 1.1, 32, "The spinning wheels on its wings hypnotize anyone who stares too long. Please wait...", [[10, "confusion"], [14, "stunspore"], [16, "sleeppowder"]]],
    ["bagelet", "Bagelet", ["normal"], [55, 55, 50, 45, 65, 55], "m", 45, 65, [{ item: "sesame", to: "everybagel" }, { item: "icecube", to: "frostbagel" }, { item: "hotsauce", to: "wrathbagel" }], "Bagel", 0.3, 6.5, "An everything bagel that learned to walk. It changes depending on what you top it with.", [[1, "tailwhip"], [8, "bageltoss"], [20, "welcomein"]]],
    ["everybagel", "Everybagel", ["normal"], [100, 95, 85, 60, 95, 90], "m", 45, 184, null, "Everything", 0.8, 25, "It has every topping at once. Bagel rates it ten out of ten. Bagel approved.", [[1, "bageltoss"], [20, "welcomein"], [36, "doubleedge"]]],
    ["frostbagel", "Frostbagel", ["ice"], [65, 60, 110, 130, 95, 65], "m", 45, 184, null, "Winter Bagel", 0.8, 25, "It only shows up when the call is frozen. Its frosting never melts.", [[1, "bageltoss"], [20, "welcomein"], [30, "icebeam"]]],
    ["wrathbagel", "Wrathbagel", ["fire", "dark"], [65, 130, 60, 95, 65, 110], "m", 45, 184, null, "Wrath Bagel", 0.8, 25, "It's furious, and nobody knows why. Too much hot sauce, probably.", [[1, "bageltoss"], [20, "welcomein"], [30, "flarecharge"]]],
    ["fakebagel", "Fakebagel", ["ghost", "dark"], [60, 80, 80, 60, 80, 40], "m", 90, 150, null, "Counterfeit", 0.3, 0.1, "It pretends to be an item on the ground. Trainers who pick it up get a nasty surprise.", [[1, "astonish"], [10, "feintattack"]]],
    ["staticat", "Staticat", ["electric"], [40, 50, 40, 60, 50, 90], "m", 190, 60, { lv: 26, to: "voltabby" }, "Static", 0.4, 4, "Petting it gives you a shock. It naps on top of routers to stay warm.", [[1, "growl"], [9, "quickattack"]]],
    ["voltabby", "Voltabby", ["electric"], [60, 75, 60, 100, 75, 120], "m", 75, 158, null, "Tabby", 0.9, 21, "It moves so fast it leaves lightning stripes in the air. The Wi-Fi drops whenever it sneezes.", [[1, "growl"], [9, "quickattack"]]],
    ["vanillape", "Vanillape", ["fighting"], [70, 80, 50, 35, 35, 35], "m", 120, 66, { lv: 28, to: "gorillatte" }, "Vanilla", 0.8, 32, "It hangs around the Vanilla Gorilla Cafe hoping for a free latte. It usually gets one.", [[1, "leer"], [12, "headbutt"]]],
    ["gorillatte", "Gorillatte", ["fighting"], [95, 120, 80, 50, 65, 65], "m", 45, 158, null, "Barista", 1.8, 160, "It makes a Mocha Chilla with one hand and wins fights with the other.", [[1, "leer"], [12, "headbutt"], [36, "ragequit"]]],
    ["pastrino", "Pastrino", ["normal", "fairy"], [75, 50, 60, 70, 80, 45], "m", 120, 120, null, "Pastry", 0.4, 1.2, "A warm sandwich with a mozzarella heart. Smelling it heals your worries. Eating it is not allowed.", [[1, "welcomein"], [10, "disarmingvoice"]]],
    ["stumpling", "Stumpling", ["grass", "ground"], [60, 70, 80, 30, 50, 30], "m", 120, 67, { lv: 32, to: "stumperor" }, "Stump", 0.6, 30, "It was born on StumSMP and acts like it owns the place. It kind of does.", [[1, "leer"]]],
    ["stumperor", "Stumperor", ["grass", "ground"], [95, 115, 120, 50, 80, 50], "m", 45, 166, null, "Stump King", 1.7, 210, "The ruler of every stump on StumSMP. Its rings say it's older than the server.", [[1, "leer"], [32, "rootslam"]]],
    ["snipsprout", "Snipsprout", ["grass"], [45, 60, 40, 40, 40, 70], "m", 190, 60, { lv: 28, to: "beanbarber" }, "Snip", 0.4, 3, "It trims grass with its leaf scissors. It's practicing for something big.", [[1, "leer"], [16, "barbercut"]]],
    ["beanbarber", "Beanbarber", ["grass", "steel"], [70, 110, 80, 55, 60, 105], "m", 60, 162, null, "Barber", 1.4, 41, "Its name is a codeword. When someone shouts it, everyone runs downhill as fast as they can.", [[1, "leer"], [16, "barbercut"], [28, "beanstalkbarber"]]],
    ["jokeslime", "Jokeslime", ["poison"], [70, 45, 50, 55, 50, 30], "m", 190, 64, { lv: 30, to: "slimester" }, "Jokemaker", 0.6, 12, "The Slimy Jokemaker. It makes the best jokes. Everyone says so, including the Slimy Jokemaker.", [[1, "growl"], [12, "slimyjoke"]]],
    ["slimester", "Slimester", ["poison", "psychic"], [100, 65, 75, 95, 80, 55], "m", 75, 160, null, "Jester", 1.3, 40, "Its jokes are so good they're dangerous. Nobody has ever heard the end of one.", [[1, "growl"], [12, "slimyjoke"]]],
    ["spoonless", "Spoonless", ["steel", "psychic"], [30, 30, 25, 90, 45, 90], "m", 200, 62, { lv: 22, to: "forkless" }, "Handle-less", 0.4, 2, "A spoon with no handle, made by Utensils Minus. Available in 17 states. Illinois is one of them.", [[1, "spoonbend"]]],
    ["forkless", "Forkless", ["steel", "psychic"], [45, 40, 35, 110, 65, 105], "m", 100, 140, { lv: 40, to: "utensilord" }, "Handle-less", 0.9, 9, "It bends spoons with its mind, which is easy, because they don't have handles.", [[1, "spoonbend"]]],
    ["utensilord", "Utensilord", ["steel", "psychic"], [60, 50, 50, 135, 95, 120], "m", 50, 225, null, "Cutlery", 1.6, 48, "The Utensils Minus mascot. It promises the cutlery of the future: no handles at all.", [[1, "spoonbend"]]],
    ["lakelet", "Lakelet", ["water"], [25, 15, 45, 15, 25, 80], "s", 255, 40, { lv: 20, to: "leviafin" }, "Puddle", 0.3, 4, "It flops around the shores of Lake Michigan and gets nothing done. Its time will come.", [[1, "comingsoon"], [15, "tackle"]]],
    ["leviafin", "Leviafin", ["water", "dragon"], [95, 125, 79, 60, 100, 81], "s", 45, 189, null, "Lake Serpent", 6.0, 235, "All that flopping was training. It now rules the lake and lets nobody forget it.", [[20, "bite"], [24, "twister"]]],
    ["mantide", "Mantide", ["water", "flying"], [45, 40, 50, 55, 70, 60], "m", 120, 66, { lv: 30, to: "mantarray" }, "Manta", 0.6, 15, "It glides just under the water. \"Takes ones to knows ones,\" it seems to say.", [[1, "watergun"]]],
    ["mantarray", "Mantarray", ["water", "flying"], [75, 60, 80, 90, 110, 90], "m", 45, 168, null, "Big Manta", 2.4, 150, "It takes one, then knows one. Mantatuber's partner since day one.", [[1, "watergun"]]],
    ["octocall", "Octocall", ["water", "psychic"], [70, 60, 70, 85, 75, 60], "m", 75, 140, { lv: 46, to: "heartopus" }, "Octopus", 1.0, 25, "It holds eight phones at once and is in eight calls. It pays attention to none of them.", [[1, "watergun"], [20, "psybeam"]]],
    ["teaturtle", "Teaturtle", ["water"], [60, 50, 70, 55, 65, 30], "m", 120, 66, { lv: 34, to: "icedtortoise" }, "Iced Tea", 0.5, 20, "Its shell is a pitcher of iced tea. BaconBrother says it's the best drink ever made.", [[1, "sipicedtea"]]],
    ["icedtortoise", "Icedtortoise", ["water", "ice"], [95, 80, 110, 85, 95, 40], "m", 45, 166, null, "Iced Tea", 1.6, 190, "It pours everyone an iced tea, whether they asked or not. Nobody has ever said no.", [[1, "sipicedtea"]]],
    ["crownling", "Crownling", ["fairy"], [50, 45, 50, 60, 60, 55], "m", 90, 64, { lv: 36, to: "crownarch" }, "Crown", 0.4, 3, "It was born on MCC Island and dreams of taking the crown.", [[1, "growl"], [14, "crowntake"]]],
    ["crownarch", "Crownarch", ["fairy", "psychic"], [75, 70, 75, 105, 105, 90], "m", 45, 172, null, "Crown", 1.3, 30, "It took the crown. Again. It streams every game and wins most of them.", [[1, "growl"], [14, "crowntake"]]],
    ["parkourat", "Parkourat", ["fighting"], [45, 65, 40, 30, 40, 80], "m", 190, 62, { lv: 30, to: "freerunner" }, "Parkour", 0.4, 4, "It practices on Parkour Warrior courses all day. It has never once taken the stairs.", [[1, "tailwhip"], [10, "parkour"]]],
    ["freerunner", "Freerunner", ["fighting", "flying"], [70, 105, 65, 50, 65, 120], "m", 75, 160, null, "Free Runner", 1.2, 28, "It clears entire courses without touching the ground. Checkpoints are for everyone else.", [[1, "tailwhip"], [10, "parkour"]]],
    ["kitbox", "Kitbox", ["fighting", "steel"], [55, 75, 80, 30, 50, 40], "m", 120, 66, { lv: 32, to: "battlebox" }, "Kit", 0.6, 40, "It carries a different kit every round. Today it picked a sword.", [[1, "tackle"], [14, "battlebox"]]],
    ["battlebox", "Battlebox", ["fighting", "steel"], [80, 110, 115, 45, 75, 60], "m", 45, 162, null, "Arena", 1.6, 180, "A whole Battle Box arena in one BACemon. Four teams fight inside it at all times.", [[1, "tackle"], [14, "battlebox"]]],
    ["slimewall", "Slimewall", ["poison", "rock"], [90, 80, 110, 50, 70, 20], "m", 90, 150, null, "Wall", 2.5, 300, "A giant wall of slime with a hole in it. It barrels toward you until you fit through or fall.", [[1, "tackle"], [20, "holeinthewall"]]],
    ["tickling", "Tickling", ["electric", "steel"], [45, 40, 60, 65, 55, 55], "m", 120, 66, { lv: 30, to: "timeclock" }, "Clock", 0.4, 6, "It counts down to everything. It brings a slate clapper everywhere for no reason.", [[1, "tackle"]]],
    ["timeclock", "Timeclock", ["electric", "steel"], [70, 60, 95, 100, 85, 80], "m", 45, 164, null, "Timer", 1.3, 60, "Read its name backwards and you get something else. It will remind you of this constantly.", [[1, "tackle"]]],
    ["bulbbrain", "Bulbbrain", ["electric", "psychic"], [40, 30, 45, 80, 60, 65], "m", 120, 66, { lv: 30, to: "intellibulb" }, "Idea", 0.4, 2, "A lightbulb in a top hat. It lights up whenever it has an idea, which is often.", [[1, "growl"]]],
    ["intellibulb", "Intellibulb", ["electric", "psychic"], [60, 40, 65, 125, 95, 100], "m", 45, 164, null, "Genius", 1.2, 15, "Big brain time. It uses its inside voice, even in battle.", [[1, "growl"]]],
    ["bellhopper", "Bellhopper", ["normal", "flying"], [60, 70, 55, 45, 55, 90], "m", 120, 120, null, "Bellhop", 0.7, 9, "It works at Home 2 carrying bags. It's in the Oasis lobby whenever you need it.", [[1, "peck"], [12, "quickattack"]]],
    ["spinwash", "Spinwash", ["electric", "water"], [60, 50, 80, 85, 80, 65], "m", 75, 140, null, "Laundry", 1.0, 70, "It lives in the Spin2 Cycle room. It washes your clothes and works out at the same time.", [[1, "watergun"], [15, "spincycle"]]],
    ["bombacon", "Bombacon", ["electric", "fire"], [40, 30, 50, 55, 55, 100], "m", 120, 66, { lv: 30, to: "kaboombox" }, "Bomb", 0.5, 10, "A purple bomb that sits on a plate. It's waiting for something. Nobody knows what.", [[1, "tackle"], [10, "ember"]]],
    ["kaboombox", "Kaboombox", ["electric", "fire"], [60, 50, 70, 90, 80, 140], "m", 60, 164, null, "Kaboom", 1.0, 40, "It finally found out what it was waiting for. Stand back.", [[1, "tackle"], [10, "ember"]]],
    ["harpling", "Harpling", ["flying"], [50, 60, 45, 40, 45, 70], "m", 120, 64, { lv: 35, to: "harpexpress" }, "Harpy", 0.5, 6, "It rides on the roof of the Harpy Express. It hums the train horn to itself.", [[1, "peck"], [10, "quickattack"]]],
    ["harpexpress", "Harpexpress", ["flying", "steel"], [85, 105, 90, 65, 80, 95], "m", 45, 172, null, "Express", 2.2, 160, "Half harpy, half locomotive. When its horn sounds at night, the mystery begins.", [[1, "peck"], [35, "expressrush"]]],
    ["suspectre", "Suspectre", ["ghost", "dark"], [60, 85, 65, 85, 65, 90], "m", 60, 155, null, "Suspect", 1.5, 0.5, "Nobody ever sees it, but something always goes missing on the train. Everyone is a suspect.", [[1, "jumpscare"], [15, "feintattack"]]],
    ["flurrball", "Flurrball", ["ice"], [50, 45, 50, 55, 50, 50], "m", 190, 62, { lv: 32, to: "blizzaball" }, "Snowball", 0.3, 1, "It sits on a plate at the end of the Harpy Express. Throwing it is encouraged.", [[1, "tackle"], [12, "snowballfight"]]],
    ["blizzaball", "Blizzaball", ["ice"], [80, 70, 75, 100, 80, 70], "m", 75, 160, null, "Blizzard", 1.4, 80, "A snowball that kept rolling. It's big enough to stop a train, and it has.", [[1, "tackle"], [12, "snowballfight"]]],
    ["pingwing", "Pingwing", ["ice", "flying"], [50, 50, 45, 55, 55, 60], "m", 120, 64, { lv: 33, to: "emperping" }, "Ping", 0.5, 8, "The antenna on its head checks the ping of everyone nearby. It's never under 200.", [[1, "peck"], [7, "ping"]]],
    ["emperping", "Emperping", ["ice", "steel"], [85, 85, 90, 90, 90, 60], "m", 45, 168, null, "Emperor", 1.6, 70, "It rules the coldest servers in the region. Its ping is perfect. It will tell you.", [[1, "peck"], [7, "ping"]]],
    ["idlewisp", "Idlewisp", ["ghost"], [30, 35, 30, 80, 35, 80], "m", 190, 62, { lv: 25, to: "afkghast" }, "AFK", 0.4, 0.1, "It joined the call, then went AFK. It has been floating there ever since.", [[1, "afk"]]],
    ["afkghast", "Afkghast", ["ghost"], [45, 50, 45, 115, 55, 95], "m", 90, 142, { lv: 42, to: "disconnect" }, "AFK", 1.2, 0.2, "It unmutes, types something in ALL CAPS, and goes AFK again.", [[1, "afk"]]],
    ["disconnect", "Disconnect", ["ghost", "dark"], [60, 65, 60, 130, 75, 110], "m", 45, 225, null, "Disconnect", 1.6, 0.4, "THE afker. It was AFK so long it disconnected from the world itself.", [[1, "afk"], [42, "disconnect"]]],
    ["petalien", "Petalien", ["psychic"], [40, 30, 40, 75, 60, 65], "m", 120, 64, { lv: 33, to: "saucerlord" }, "Pet Alien", 0.4, 1, "A plushie alien from another world. Brandon carries one everywhere and shows it to everyone.", [[1, "growl"]]],
    ["saucerlord", "Saucerlord", ["psychic", "steel"], [70, 60, 80, 115, 95, 85], "m", 45, 170, null, "Mothership", 1.4, 90, "It finally called its spaceship home. It still comes back for Brandon every weekend.", [[1, "growl"], [33, "abduct"]]],
    ["cocoadrop", "Cocoadrop", ["fairy"], [60, 50, 50, 60, 60, 40], "m", 120, 64, { lv: 38, to: "chocolossus" }, "Chocolate", 0.3, 2, "A drop of chocolate from Hersheypark. It's always a little melty in summer.", [[1, "growl"], [16, "cocoarush"]]],
    ["chocolossus", "Chocolossus", ["fairy", "ground"], [100, 110, 100, 70, 90, 40], "m", 45, 170, null, "Chocolate", 3.0, 500, "A giant made of chocolate. It rides the coasters all day and never gets sick.", [[1, "growl"], [16, "cocoarush"]]],
    ["loopython", "Loopython", ["steel", "electric"], [70, 90, 80, 80, 70, 110], "m", 45, 168, null, "Coaster", 4.0, 300, "A roller coaster that came alive. It does a loop every time it gets excited.", [[1, "tackle"], [20, "looptheloop"]]],
    ["ironmaybe", "Ironmaybe", ["steel"], [50, 70, 80, 30, 50, 40], "m", 120, 64, { lv: 36, to: "ironyes" }, "Is That?", 0.8, 60, "\"Is that Ironman?\" Everyone asks when they see it. It doesn't know either.", [[1, "tackle"], [12, "isthatironman"]]],
    ["ironyes", "Ironyes", ["steel", "fighting"], [80, 120, 115, 50, 80, 65], "m", 45, 170, null, "It's Him", 1.9, 180, "A kid at Hersheypark said yes, it is Ironman. Everyone was in awe.", [[1, "tackle"], [12, "isthatironman"]]],
    ["dicelet", "Dicelet", ["normal", "psychic"], [50, 50, 50, 60, 60, 50], "m", 120, 64, { lv: 30, to: "natural20" }, "Dice", 0.3, 1, "A twenty-sided die that rolls itself. It always seems to land on the number it wants.", [[1, "tackle"], [10, "natural20"]]],
    ["natural20", "Natural20", ["psychic", "fairy"], [70, 80, 70, 100, 80, 100], "m", 45, 166, null, "Critical", 1.0, 3, "The DNDemon's favorite. It only ever rolls natural 20s, so its hits always land critical.", [[1, "tackle"], [10, "natural20"]]],
    ["mimesk", "Mimesk", ["fairy", "psychic"], [40, 30, 45, 70, 70, 65], "m", 120, 64, { lv: 34, to: "dramask" }, "Theatre", 0.5, 4, "A theatre mask that floats. It does a dramatic pause before every move.", [[1, "growl"], [16, "dramaticpause"]]],
    ["dramask", "Dramask", ["fairy", "psychic"], [65, 45, 70, 115, 115, 95], "m", 45, 168, null, "Theatre", 1.4, 20, "Its dramatic pauses last four minutes. The crowd gives it a standing ovation anyway.", [[1, "growl"], [16, "dramaticpause"]]],
    ["hornut", "Hornut", ["fairy"], [70, 80, 70, 80, 90, 60], "m", 75, 150, null, "Candhorno", 0.6, 4, "A sprinkled donut with a horn. Danchorno Classic. Double Horno.", [[1, "tackle"], [14, "drainingkiss"]]],
    ["scrollimp", "Scrollimp", ["dark", "ghost"], [45, 55, 40, 60, 40, 80], "m", 120, 64, { lv: 30, to: "shortsdemon" }, "Doomscroll", 0.3, 1, "It sends you forty short videos in a row. You can't stop watching.", [[1, "leer"], [10, "shortsspam"]]],
    ["shortsdemon", "Shortsdemon", ["dark", "ghost"], [70, 85, 60, 105, 60, 115], "m", 45, 166, null, "Shorts", 1.2, 4, "It entered Shorts Demon Mode and never came back. Its feed goes on forever.", [[1, "leer"], [10, "shortsspam"]]],
    ["cubit", "Cubit", ["rock"], [40, 80, 100, 30, 30, 20], "m", 190, 60, { lv: 28, to: "cobblegen" }, "Block", 0.4, 40, "A small cube of cobblestone from SkyBlock. Every island started with one of these.", [[1, "tackle"]]],
    ["cobblegen", "Cobblegen", ["rock", "fire"], [55, 95, 115, 45, 45, 35], "m", 120, 137, { lv: 42, to: "islandor" }, "Generator", 1.0, 120, "Lava on one side, water on the other. It makes a new cobblestone every second.", [[1, "tackle"], [28, "cobblestorm"]]],
    ["islandor", "Islandor", ["rock", "flying"], [80, 120, 130, 55, 65, 45], "m", 45, 223, null, "Sky Island", 3.0, 900, "A whole SkyBlock island that floats on its own. There's a tree and a chest on its back.", [[1, "tackle"], [28, "cobblestorm"]]],
    ["giraffact", "Giraffact", ["normal", "psychic"], [75, 70, 65, 90, 75, 85], "m", 90, 155, null, "Fact", 4.8, 900, "It knows every fact about giraffes. It will share all of them. Long neck.", [[1, "tackle"], [10, "giraffefact"]]],
    ["raptorock", "Raptorock", ["rock", "dragon"], [60, 90, 70, 45, 50, 75], "s", 45, 70, { lv: 38, to: "rexcavator" }, "Fossil", 0.9, 30, "It was dug out of the SkyBlock bedrock. It's been waiting a long time to stomp.", [[1, "leer"], [10, "bite"]]],
    ["rexcavator", "Rexcavator", ["rock", "dragon"], [85, 125, 105, 60, 70, 85], "s", 45, 230, null, "Excavator", 2.6, 270, "Jaxosaurus's ace. It digs through mountains with its jaws.", [[1, "leer"], [10, "bite"]]],
    ["coltdust", "Coltdust", ["ground"], [55, 75, 50, 40, 50, 90], "m", 120, 66, { lv: 36, to: "mustampede" }, "Colt", 1.0, 80, "It kicks up dust everywhere it runs. The Horse Defense League protects it.", [[1, "tailwhip"]]],
    ["mustampede", "Mustampede", ["ground"], [85, 115, 80, 50, 70, 110], "m", 45, 170, null, "Stampede", 1.8, 450, "Horsey2800 defended it for forty minutes straight. It has never forgotten.", [[1, "tailwhip"], [36, "stampede"]]],
    ["wacklet", "Wacklet", ["poison"], [50, 55, 45, 55, 45, 60], "m", 190, 62, { lv: 34, to: "toxiwac" }, "Toxic", 0.4, 6, "It came out of the old WAC ruins. It's kind of terrible, and it knows it.", [[1, "leer"]]],
    ["toxiwac", "Toxiwac", ["poison", "dark"], [75, 90, 70, 90, 70, 90], "m", 75, 166, null, "Toxic", 1.4, 45, "The spirit of We Are Committed. It's toxic to everyone, including itself.", [[1, "leer"]]],
    ["lagcoon", "Lagcoon", ["dark", "electric"], [45, 60, 45, 55, 45, 70], "m", 120, 64, { lv: 30, to: "lagbandit" }, "Lag", 0.5, 8, "It steals your connection while you're not looking. It teleports around at 2 frames per second.", [[1, "tackle"], [10, "lagspike"]]],
    ["lagbandit", "Lagbandit", ["dark", "electric"], [70, 95, 70, 90, 70, 100], "m", 45, 166, null, "Lag", 1.1, 30, "When it's nearby, every call freezes. It wears a mask so nobody can report it.", [[1, "tackle"], [10, "lagspike"]]],
    ["shadepup", "Shadepup", ["dark"], [50, 65, 45, 40, 45, 75], "m", 120, 64, { lv: 32, to: "coolhound" }, "Shades", 0.5, 10, "It sits on a chair in sunglasses and stays up until 3 AM. It's from Australia.", [[1, "leer"]]],
    ["coolhound", "Coolhound", ["dark"], [75, 100, 70, 60, 70, 105], "m", 45, 166, null, "Too Cool", 1.2, 40, "The coolest dog in the region. It has strong opinions about Vegemite toast.", [[1, "leer"]]],
    ["foxkit", "Foxkit", ["fire"], [45, 50, 45, 65, 55, 70], "m", 120, 64, { lv: 30, to: "foxblaze" }, "Fox", 0.5, 9, "It practices speedrunning in its sleep. It's always on world record pace.", [[1, "tailwhip"]]],
    ["foxblaze", "Foxblaze", ["fire"], [70, 70, 65, 110, 80, 110], "m", 45, 168, null, "Blaze Fox", 1.2, 30, "It solves puzzles blindfolded while on fire. It's faster than you.", [[1, "tailwhip"], [30, "speedrun"]]],
    ["cubik", "Cubik", ["psychic", "steel"], [60, 60, 100, 100, 100, 40], "m", 60, 160, null, "Puzzle Cube", 0.4, 20, "A puzzle cube that solves itself. It gets bored if you watch.", [[1, "tackle"], [15, "confusion"]]],
    ["vikitten", "Vikitten", ["ice", "fighting"], [50, 65, 50, 40, 50, 65], "m", 120, 64, { lv: 34, to: "vikingcat" }, "Viking", 0.4, 5, "A kitten in a tiny horned helmet. It teaches you a Swedish word every day.", [[1, "growl"]]],
    ["vikingcat", "Vikingcat", ["ice", "fighting"], [80, 110, 85, 50, 75, 90], "m", 45, 168, null, "Viking", 1.3, 50, "A Swedish Viking cat. It can fix any setting in Debug Mode.", [[1, "growl"]]],
    ["gasmasque", "Gasmasque", ["poison", "dark"], [70, 80, 90, 80, 90, 60], "m", 45, 160, null, "Gas Mask", 1.8, 60, "It wears a gas mask and says nothing. Dude, it's awesome.", [[1, "leer"], [15, "poisonpowder"]]],
    ["saluton", "Saluton", ["fighting"], [75, 100, 80, 40, 70, 85], "m", 60, 150, null, "Salute", 1.6, 70, "It salutes everyone it meets. It serves its country well. Dido. Dido Dido.", [[1, "salute"], [12, "karatechop"]]],
    ["placeholdr", "Placeholdr", ["normal"], [50, 50, 50, 50, 50, 50], "m", 45, 100, null, "Placeholder", 0.0, 0.0, "Its description still says \"placeholder.\" Coming soon.", [[1, "comingsoon"], [5, "placeholder"]]],
    ["serverpent", "Serverpent", ["dragon"], [41, 64, 45, 50, 50, 50], "s", 45, 60, { lv: 30, to: "datadrake" }, "Server", 1.8, 3, "It lives inside server racks and keeps them warm. It hisses at anyone who unplugs things.", [[1, "leer"]]],
    ["datadrake", "Datadrake", ["dragon"], [61, 84, 65, 70, 70, 70], "s", 45, 147, { lv: 50, to: "mainframe" }, "Data", 4.0, 16, "It carries every saved world in the region. It never forgets a save file.", [[1, "leer"]]],
    ["mainframe", "Mainframe", ["dragon", "steel"], [91, 134, 95, 100, 100, 80], "s", 45, 270, null, "Mainframe", 2.2, 210, "The dragon that runs the region's servers. When it crashes, everything crashes.", [[1, "leer"], [50, "servercrash"]]],
    ["capeling", "Capeling", ["flying", "steel"], [70, 90, 90, 70, 90, 90], "s", 3, 220, null, "Cape", 1.2, 2, "A green cape from 2013 with a piston on it. Donovan, we really like your cape.", [[1, "gust"], [30, "capeflourish"]]],
    ["zebread", "Zebread", ["normal", "fairy"], [100, 100, 100, 100, 100, 100], "s", 3, 270, null, "Dessert", 0.5, 1, "Baked Zebra Bread, the most delicious dessert of BAC. It started as a typo for BRB.", [[1, "welcomein"], [40, "zebrabread"]]],
    ["revivyre", "Revivyre", ["fire", "flying"], [90, 100, 90, 125, 85, 90], "s", 3, 290, null, "Revival", 2.0, 60, "The Top 7 Revival was promised but never happened. Everyone still says they really liked it.", [[1, "ember"], [50, "top7revival"]]],
    ["keepalive", "Keepalive", ["electric", "psychic"], [100, 90, 100, 130, 110, 100], "s", 3, 306, null, "The Call", 3.0, 99, "The spirit of the call that has stayed alive for four million seconds. As long as it's here, the call never ends.", [[1, "keepalive"], [50, "eternalcall"]]],
    ["admiron", "Admiron", ["steel", "dragon"], [100, 130, 120, 110, 100, 110], "s", 3, 340, null, "Admin", 3.5, 700, "The admin of StumSMP. One swing of its hammer and you're banned from the server.", [[1, "irondefense"], [60, "banhammer"]]],
    // added in 1.2
    ["twobird", "Twobird", ["normal", "flying"], [40, 55, 40, 35, 35, 65], "m", 200, 55, { item: "moonseed", to: "growmoon" }, "Two Birds", 0.4, 6, "Two little birds that share one stone. They argue about who gets the left side. Hand them a Moon Seed and see what grows.", [[1, "peck"], [12, "twobirds"]]],
    ["growmoon", "Growmoon", ["grass", "fairy"], [85, 70, 85, 105, 100, 60], "m", 45, 200, null, "Grown Moon", 1.4, 40, "Why eat two birds with one stone when you could grow a moon? So they did. It glows softly all night.", [[1, "twobirds"], [40, "growamoon"]]],
    ["fiddlestick", "Fiddlestick", ["bug"], [40, 45, 50, 50, 45, 55], "m", 190, 58, { lv: 30, to: "cellostick" }, "Stick Bug", 0.5, 1.2, "A stick bug that plays its own leg like a fiddle. Step on it by accident and it just says \"Well, fiddlesticks.\"", [[1, "stringshot"]]],
    ["cellostick", "Cellostick", ["bug", "fairy"], [65, 70, 80, 95, 90, 75], "m", 75, 170, null, "Cello", 1.3, 22, "It made a hollow log into a cello. Its music is so sad that Prof. Mortimer starts doing some self-reflection.", [[30, "fiddlesticks"]]],
    ["credicalf", "Credicalf", ["normal"], [55, 65, 50, 30, 45, 50], "m", 190, 60, { lv: 34, to: "incredibull" }, "One", 0.8, 70, "On a scale from one to incredible, it's a one. For now. It wears an ear tag with a big 1 on it.", [[1, "growl"]]],
    ["incredibull", "Incredibull", ["normal", "fighting"], [95, 120, 85, 50, 70, 80], "m", 60, 190, null, "Incredible", 1.6, 390, "There's never two incredible, there's only incredible. It disagrees, and it's too incredible to argue with.", [[34, "tooincredible"]]],
    ["newtwist", "Newtwist", ["water"], [45, 50, 45, 50, 45, 65], "m", 190, 60, { lv: 30, to: "macarenewt" }, "Dance", 0.4, 2.4, "A newt that can't stop dancing. It knows exactly one dance, and it does it whenever a song comes on.", [[1, "growl"]]],
    ["macarenewt", "Macarenewt", ["water", "fighting"], [75, 95, 70, 70, 70, 100], "m", 75, 175, null, "Macarena", 1.2, 28, "It can do the Macarena. It will do the Macarena. Nothing in the world can stop it from doing the Macarena.", [[30, "macarena"]]],
    ["loopling", "Loopling", ["water", "fairy"], [50, 35, 45, 60, 60, 50], "m", 190, 58, { lv: 30, to: "cerealoop" }, "Cereal", 0.2, 0.1, "One loop of cereal that floated out of the bowl. Utensils Minus says a handle-less spoon will collect it.", [[1, "watergun"]]],
    ["cerealoop", "Cerealoop", ["water", "fairy"], [85, 60, 80, 95, 95, 70], "m", 75, 170, null, "Cereal Bowl", 0.9, 6, "It floats on a handle-less spoon and collects every loop in the bowl. The future is now, thanks to science.", [[30, "fruitloops"]]],
    ["lowbatt", "Lowbatt", ["electric"], [40, 35, 50, 55, 50, 70], "m", 190, 60, { lv: 30, to: "fullcharge" }, "Low Battery", 0.4, 1.5, "It came out of the box with no batteries. Batteries sold separately. It's always on 1% but never dies.", [[1, "thundershock"]]],
    ["fullcharge", "Fullcharge", ["electric", "steel"], [70, 75, 95, 105, 80, 75], "m", 75, 175, null, "Battery", 1.3, 58, "Somebody finally bought it batteries. It runs at 100% all day and buzzes when it's happy.", [[30, "nobatteries"]]],
    ["clickit", "Clickit", ["electric"], [40, 40, 40, 55, 45, 80], "m", 190, 60, { lv: 30, to: "doubleclick" }, "Mouse", 0.3, 0.2, "\"I like computer mouses.\" This one likes you back. It clicks when it's happy and scrolls when it's bored.", [[1, "thundershock"]]],
    ["doubleclick", "Doubleclick", ["electric", "normal"], [65, 70, 65, 95, 75, 115], "m", 75, 172, null, "Gaming Mouse", 1.0, 9, "Its lights spin faster when it gets excited. It can click twelve times a second without breaking a sweat.", [[30, "clickspam"]]],
    ["popuppy", "Popuppy", ["electric"], [45, 50, 40, 55, 40, 70], "m", 190, 60, { lv: 33, to: "windowolf" }, "Pop-Up", 0.5, 3, "A puppy made of pop-up windows. Close it and two more appear. Jakob says never to click the ads.", [[1, "thundershock"]]],
    ["windowolf", "Windowolf", ["electric", "dark"], [70, 95, 65, 95, 65, 100], "m", 60, 178, null, "Window", 1.4, 45, "It hunts in packs of windows. Some of them are fakes, so check the X before you click it.", [[33, "popupspam"]]],
    ["brothlet", "Brothlet", ["water", "fire"], [60, 40, 55, 60, 60, 35], "m", 190, 62, { lv: 36, to: "souperior" }, "Soup", 0.4, 3, "A bowl of soup that's always too hot. The warning label says never to use a handle-less spoon on it.", [[1, "watergun"]]],
    ["souperior", "Souperior", ["water", "fire"], [100, 70, 90, 100, 95, 55], "m", 60, 180, null, "Souperior", 1.5, 120, "A big pot of soup that thinks it's better than everyone. To be fair, it is very good soup.", [[36, "hotsoup"]]],
    ["fizzwork", "Fizzwork", ["fire"], [40, 55, 35, 70, 40, 70], "m", 190, 62, { lv: 38, to: "midnova" }, "Firework", 0.5, 1.8, "A firework that counts down from ten whenever it gets excited. It has been waiting all year.", [[1, "ember"]]],
    ["midnova", "Midnova", ["fire", "fairy"], [70, 75, 65, 115, 85, 100], "m", 60, 180, null, "Midnight", 1.4, 20, "It bursts at exactly midnight on New Year's. The new call started the second it went off.", [[38, "newyears"]]],
    ["smudgeon", "Smudgeon", ["normal", "flying"], [50, 55, 45, 40, 45, 60], "m", 200, 56, { lv: 34, to: "inkognito" }, "Smudge", 0.4, 2, "A pigeon that got ink all over itself. It tries to read the fine print but can only make out a few words.", [[1, "peck"]]],
    ["inkognito", "Inkognito", ["dark", "flying"], [75, 100, 65, 70, 65, 105], "m", 75, 172, null, "Incognito", 1.1, 14, "Nobody knows who it really is. It hides the smudged part of the Terms of Service under its coat.", [[34, "smudge"]]],
    ["pixling", "Pixling", ["normal"], [45, 35, 45, 60, 55, 60], "m", 190, 60, { lv: 32, to: "fillbucket" }, "Pixel", 0.3, 0.5, "It hatched from one pixel in a paint program. It's very proud that it can draw a perfect circle.", [[1, "growl"]]],
    ["fillbucket", "Fillbucket", ["normal", "fairy"], [75, 60, 80, 100, 95, 75], "m", 75, 172, null, "Paint Bucket", 0.9, 12, "One splash fills everything in one color. BrandonMP611 owns Microsoft Paint, so technically it's his.", [[32, "paintbucket"]]],
    ["goobling", "Goobling", ["poison"], [60, 50, 50, 40, 50, 40], "m", 190, 58, { lv: 30, to: "goobro" }, "Goober", 0.4, 5, "It's such a goober. It trips over nothing and laughs about it for ten minutes.", [[1, "poisonsting"]]],
    ["goobro", "Goobro", ["poison", "normal"], [100, 90, 85, 60, 75, 65], "m", 75, 170, null, "Goober Bro", 1.3, 110, "\"You're such a goober, bro.\" It says it to everyone, and everyone says it back.", [[30, "goober"]]],
    ["peekitten", "Peekitten", ["normal"], [45, 50, 40, 40, 45, 75], "m", 190, 60, { lv: 32, to: "peekat" }, "Hiding", 0.3, 2.5, "It's always hiding somewhere. Peter from the Theatre lost one for a whole day. It was in a box.", [[1, "growl"]]],
    ["peekat", "Peekat", ["normal", "ghost"], [70, 90, 65, 70, 70, 115], "m", 60, 172, null, "Curtain Call", 0.9, 9, "It waits behind the curtain for its cue, then vanishes again. Nobody has ever found it on the first try.", [[32, "peekaboo"]]],
    ["joeyq", "Joeyq", ["fighting"], [50, 65, 45, 30, 40, 60], "m", 190, 60, { lv: 32, to: "kickaroo" }, "Joey", 0.5, 6, "A tiny kangaroo that came to the BAC region in someone's pocket. It practices its kicks on everything.", [[1, "lowkick"]]],
    ["kickaroo", "Kickaroo", ["fighting"], [85, 115, 75, 45, 65, 105], "m", 60, 178, null, "Kick", 1.7, 80, "kiqsk's partner. It once kicked a Call Ball so hard that it landed in Australia.", [[32, "frewkick"]]],
    ["zeroctopus", "Zeroctopus", ["water"], [45, 35, 45, 55, 55, 45], "m", 190, 56, { lv: 25, to: "octocall" }, "Zero Hearts", 0.3, 3, "Octopi start with zero hearts. It hasn't grown any yet, but it's okay to be heartless at first.", [[1, "watergun"]]],
    ["heartopus", "Heartopus", ["water", "fairy"], [95, 70, 90, 110, 105, 70], "m", 45, 200, null, "Three Hearts", 1.5, 55, "It grew all three hearts. If we just love enough, it says, we can all be a family as one.", [[1, "watergun"], [20, "psybeam"], [46, "threehearts"]]],
    ["fanlet", "Fanlet", ["electric", "flying"], [45, 40, 40, 55, 45, 75], "m", 190, 60, { lv: 34, to: "biggestfan" }, "Fan", 0.4, 2, "A little desk fan that spins faster when it sees someone it likes. It likes everyone.", [[1, "gust"]]],
    ["biggestfan", "Biggestfan", ["electric", "flying"], [70, 65, 70, 105, 80, 110], "m", 60, 180, null, "Biggest Fan", 1.6, 30, "\"I'm your biggest fan.\" It brought a resume, a business card and pom-poms. It really wants to be on the show.", [[34, "fanmail"]]],
    ["resumite", "Resumite", ["bug"], [45, 40, 50, 45, 50, 50], "m", 190, 56, { lv: 30, to: "resumoth" }, "Resume", 0.3, 0.1, "It's made of an old resume. It crawls up to strangers and asks if they're hiring.", [[1, "stringshot"]]],
    ["resumoth", "Resumoth", ["bug", "psychic"], [70, 55, 75, 100, 95, 85], "m", 60, 172, null, "Business", 1.1, 3, "One wing is a resume, the other is a business card. It hands both to anyone who looks its way.", [[30, "resume"]]],
    ["snapcrab", "Snapcrab", ["water"], [50, 65, 70, 45, 45, 40], "m", 190, 62, { lv: 34, to: "shutterclaw" }, "Camera", 0.4, 6, "\"Did you get a picture?\" It always got the picture. It carries an old camera instead of a shell.", [[1, "watergun"]]],
    ["shutterclaw", "Shutterclaw", ["water", "steel"], [75, 105, 105, 70, 70, 60], "m", 60, 178, null, "Photo", 1.2, 70, "\"Yeah, I got a picture. Look, it's right there.\" Its flash is so bright that everyone in the photo blinks.", [[34, "flashphoto"]]],
    ["lonecall", "Lonecall", ["ghost"], [40, 40, 45, 65, 60, 55], "m", 120, 64, { lv: 40, to: "crowdcall" }, "One-Person Call", 0.6, 0.1, "It stayed in a one-person call for hours just to keep the call alive. It's so happy when anyone joins.", [[1, "astonish"]]],
    ["crowdcall", "Crowdcall", ["ghost", "normal"], [75, 70, 80, 110, 100, 75], "m", 45, 185, null, "Full Call", 1.5, 0.5, "Everyone finally joined. It can't hear itself think anymore, and it loves it.", [[40, "joincall"]]],
    ["hahyena", "Hahyena", ["normal", "dark"], [80, 100, 70, 75, 65, 100], "m", 75, 172, null, "So Funny", 0.9, 35, "\"Oh, that is just so funny!\" It laughs at everything, even things that aren't jokes. Especially those.", [[1, "bite"], [30, "sofunny"]]],
    ["okaypi", "Okaypi", ["normal", "fairy"], [110, 60, 85, 75, 110, 60], "m", 45, 180, null, "It's Okay", 1.6, 200, "When someone is sad, it stands next to them and says \"It's gonna be okay\" six times in a row. It works.", [[1, "growl"], [30, "itsokay"]]],
    ["plagiarizard", "Plagiarizard", ["normal"], [70, 70, 70, 70, 70, 70], "m", 75, 150, null, "Copycat", 1.0, 12, "It copies whatever it sees and says it thought of it first. Plagiarism.", [[42, "plagiarism"]]],
    ["probabee", "Probabee", ["bug", "ghost"], [60, 75, 70, 85, 70, 90], "m", 45, 165, null, "Probably", 0.4, 0.1, "You hear a buzzing behind you. You turn around and nothing's there. It's probably nothing.", [[1, "astonish"], [30, "itsnothing"]]],
    ["fadeout", "Fadeout", ["ghost", "electric"], [90, 85, 90, 130, 110, 95], "s", 3, 290, null, "Old Call", 2.4, 0.1, "The spirit of the old call that ended after 3,440 hours. It drifts out at sea, waiting for someone to say something.", [[1, "astonish"], [60, "callended"]]],
    ["recordrake", "Recordrake", ["dragon", "normal"], [95, 125, 95, 100, 90, 105], "s", 3, 300, null, "World Record", 3.1, 410, "The dragon that guards the longest call in the world. Every time the record breaks, it grows a little bigger.", [[1, "leer"], [60, "worldrecord"]]],
    ["myriatort", "Myriatort", ["ground", "psychic"], [120, 100, 130, 90, 120, 50], "s", 3, 300, null, "Ten Thousand", 2.0, 900, "The smudged words said \"10,000\" and \"Mortimer.\" Some say they meant this tortoise. It's been doing some self-recollection.", [[1, "selfreflect"], [60, "tenthousand"]]],
    ["everwatch", "Everwatch", ["dark", "psychic"], [80, 90, 90, 120, 100, 120], "s", 3, 300, null, "Watching", 0.8, 0.5, "Nobody has ever seen it watching. But it's always watching.", [[1, "imwatching"]]],
  ];
  const SPECIES = {}, DEX = [];
  SPECIES_LIST.forEach((r, i) => {
    const [id, name, types, bs, grow, cr, bx, evo, cat, ht, wt, dex, x] = r;
    SPECIES[id] = { id, no: i + 1, name, types, bs, grow, cr, bx, evo: evo ? (Array.isArray(evo) ? evo : [evo]) : [], cat, ht, wt, dex, x: x || [] };
    DEX.push(id);
  });
  // who evolves into whom (for the BACedex and for learnsets of evolved forms)
  for (const id of DEX) for (const e of SPECIES[id].evo) if (SPECIES[e.to]) SPECIES[e.to].from = id;

  function learnset(id) {
    const s = SPECIES[id]; if (!s) return [];
    if (s._ls) return s._ls;
    const lean = s.bs[1] >= s.bs[3] * 1.1 ? "p" : s.bs[3] >= s.bs[1] * 1.1 ? "s" : "b";
    const out = [], seen = new Set(), add = (lv, m) => { if (!MOVES[m] || seen.has(m)) return; seen.add(m); out.push([lv, m]); };
    for (const [lv, m] of s.x) if (lv <= 1) add(1, m);
    add(1, "tackle");
    const pools = s.types.map((t, i) => [t, i]);
    for (const [t, i] of pools) for (const [lv, m, who] of TYPE_POOL[t] || []) if (who === "b" || lean === "b" || who === lean) add(Math.max(1, lv + (i ? 3 : 0)), m);
    for (const [lv, m] of s.x) add(lv, m);
    out.sort((a, b) => a[0] - b[0]);
    return (s._ls = out);
  }
  // the moves a BACemon knows at a level: the last four it would have learned
  function movesAt(id, lv) { const ls = learnset(id).filter(e => e[0] <= lv).map(e => e[1]); return ls.slice(-4); }

  /* ---------------- experience ---------------- */
  const expFor = (grow, lv) => { lv = Math.max(1, lv); const n3 = lv * lv * lv; return lv <= 1 ? 0 : Math.floor(grow === "f" ? n3 * 0.8 : grow === "s" ? n3 * 1.25 : n3); };

  /* ---------------- items ----------------
     [id, name, pocket (item, ball, disc, key), price (0 = can't buy, sells for half), description, effect] */
  const ITEM_LIST = [
    ["callball", "Call Ball", "ball", 200, "A ball for catching wild BACemon. Ring ring.", { ball: 1 }],
    ["greatcall", "Great Call", "ball", 600, "Better at catching than a Call Ball.", { ball: 1.5 }],
    ["ultracall", "Ultra Call", "ball", 1200, "Much better at catching wild BACemon.", { ball: 2 }],
    ["quickcall", "Quick Call", "ball", 1000, "Works best if you throw it on the first turn.", { ball: 1, quick: 5 }],
    ["admincall", "Admin Call", "ball", 0, "Admin powers. Catches any wild BACemon, every time.", { ball: 255 }],
    ["icedtea", "Iced Tea", "item", 300, "BaconBrother's favorite. Heals 20 HP.", { heal: 20 }],
    ["largetea", "Large Iced Tea", "item", 700, "A big cup of iced tea. Heals 60 HP.", { heal: 60 }],
    ["sweettea", "Sweet Tea", "item", 1200, "So sweet. Heals 120 HP.", { heal: 120 }],
    ["endlesstea", "Endless Tea", "item", 2500, "It never runs out. Heals all HP.", { heal: 9999 }],
    ["zebrabread", "Baked Zebra Bread", "item", 3000, "The most delicious dessert of BAC. Heals all HP and status.", { heal: 9999, cure: "all" }],
    ["pastrino", "Pastrino", "item", 500, "A warm Vanilla Gorilla sandwich. Heals 50 HP.", { heal: 50 }],
    ["mochachilla", "Mocha Chilla", "item", 900, "A Vanilla Gorilla iced mocha. Heals 80 HP.", { heal: 80 }],
    ["rejoin", "Rejoin Link", "item", 1500, "Brings a fainted BACemon back to the call with half its HP.", { revive: 0.5 }],
    ["maxrejoin", "Max Rejoin", "item", 0, "Brings a fainted BACemon back with all of its HP.", { revive: 1 }],
    ["cheeseburger", "Cheeseburger", "item", 600, "A Sonic cheeseburger. Cures any status problem.", { cure: "all" }],
    ["antidote", "Antidote", "item", 100, "Cures poison.", { cure: "psn" }],
    ["aloe", "Aloe Gel", "item", 250, "Cures a burn.", { cure: "brn" }],
    ["alarmclock", "Alarm Clock", "item", 250, "Wakes up a sleeping BACemon.", { cure: "slp" }],
    ["handwarmer", "Hand Warmer", "item", 250, "Thaws out a frozen BACemon.", { cure: "frz" }],
    ["musclerub", "Muscle Rub", "item", 300, "Cures paralysis.", { cure: "par" }],
    ["energydrink", "Energy Drink", "item", 1200, "Restores 10 PP to one move.", { pp: 10 }],
    ["maxenergy", "Max Energy", "item", 0, "Restores all PP to one move.", { pp: 99 }],
    ["luckybagel", "Lucky Bagel", "item", 0, "Eat it for 1.5x EXP from battles for the next 30 minutes of play.", { lucky: 30 }],
    ["dnd", "Do Not Disturb", "item", 350, "Wild BACemon leave you alone for 100 steps.", { repel: 100 }],
    ["superdnd", "Super DND", "item", 500, "Wild BACemon leave you alone for 200 steps.", { repel: 200 }],
    ["maxdnd", "Max DND", "item", 700, "Wild BACemon leave you alone for 250 steps.", { repel: 250 }],
    ["leavecall", "Leave Call", "item", 550, "Leave a cave or building and go back to the last way in.", { escape: 1 }],
    ["sesame", "Sesame Seeds", "item", 2100, "Every topping at once. A Bagelet that gets these evolves.", { evo: 1 }],
    ["icecube", "Ice Cube", "item", 2100, "So cold. A Bagelet that gets this evolves.", { evo: 1 }],
    ["hotsauce", "Hot Sauce", "item", 2100, "Way too spicy. A Bagelet that gets this evolves.", { evo: 1 }],
    ["moonseed", "Moon Seed", "item", 2100, "Why throw a stone when you could plant a moon? A Twobird that gets this evolves.", { evo: 1 }],
    ["goldenbagel", "Golden Bagel", "item", 0, "A real golden bagel. It sells for a lot.", { sell: 10000 }],
    ["bagelcrumbs", "Bagel Crumbs", "item", 0, "Crumbs from a bagel. Someone might buy these.", { sell: 500 }],
    ["bacedex", "BACedex", "key", 0, "Records every BACemon you see and catch.", {}],
    ["shears", "Barber Shears", "key", 0, "Cuts down small trees. Made by Utensils Minus. These ones have handles.", { field: "cut" }],
    ["onesie", "Shark Onesie", "key", 0, "The Ravers' shark onesie. Lets you swim across water.", { field: "surf" }],
    ["grip", "Gorilla Grip", "key", 0, "From the Vanilla Gorilla. Lets you push big boulders.", { field: "push" }],
    ["pickaxe", "Pickaxe", "key", 0, "Breaks cracked rocks.", { field: "smash" }],
    ["whistle", "Harpy Whistle", "key", 0, "Call a harpy to fly you to any town you've been to.", { field: "fly" }],
    ["shoes", "Speedrun Shoes", "key", 0, "Hold B to run. On world record pace.", {}],
    ["groupcall", "Group Call", "key", 0, "When it's on, your whole team gets a share of the EXP from battles.", { toggle: "group" }],
    ["radio", "BAC Radio", "key", 0, "Plays songs from the BAC soundtrack, 8-bit style.", { use: "radio" }],
    ["detector", "Bagel Detector", "key", 0, "Beeps near hidden items.", { use: "detect" }],
    ["rod", "Fishing Rod", "key", 0, "Fish for BACemon in any water.", { use: "fish" }],
    ["goldencharm", "Golden Charm", "key", 0, "Makes Golden BACemon show up twice as often.", {}],
    ["callback", "Callback", "key", 0, "Calls nearby trainers you've beaten, for rematches. Recharges as you walk.", { use: "callback" }],
    ["diploma", "BAC Diploma", "key", 0, "Proof that you did literally everything in BACemon. 100%. Signed by Prof. Mortimer.", { use: "diploma" }],
    ["bacup", "BACup", "key", 0, "Mortimer still doesn't have one. Maybe you should give it to him.", {}],
    ["ferrypass", "Ferry Pass", "key", 0, "A pass for the ferry to MCC Island.", {}],
    ["spoon", "Handle-less Spoon", "item", 10, "A spoon with no handle, by Utensils Minus. You can't use it. It's the best seller anyway.", { use: "spoon" }],
    ["ticket", "Harpy Ticket", "key", 0, "A ticket for The Last Voyage of the Harpy Express.", {}],
    ["roomkey", "Room Key", "key", 0, "The key to cabin 7 on the Harpy Express.", {}],
    ["liftkey", "Lift Key", "key", 0, "Opens the staff lift at Home 2.", {}],
    ["beanseed", "Beanstalk Seed", "key", 0, "A magic seed. Plant it somewhere with lots of sky.", {}],
    ["serverinvite", "StumSMP Invite", "key", 0, "An invite to StumSMP, Stumberr's server. The blimp pilot at PVPHQ knows the way.", {}],
    ["protospoon", "Golden Spoon", "key", 0, "The very first Handle-less Spoon ever made. Utensils Minus wants it back.", {}],
    ["alienplush", "Alien Plushie", "key", 0, "A little alien plushie. It looks a lot like Brandon's pet alien.", {}],
    ["jokepage", "Joke Page", "key", 0, "A page from the Slimy Jokemaker's joke book, Volume 4. He lost five of them.", {}],
    ["ravecard", "Rave Card", "key", 0, "A card for the signatures of the three original Ravers.", {}],
    ["wacmug", "WAC Mug", "key", 0, "An old mug that says \"WE ARE COMMITTED.\" Someone on the WAC Road wants these.", {}],
    ["suitcase", "Lost Suitcase", "key", 0, "A suitcase covered in Harpy Express stickers. Someone's missing it.", {}],
    ["nametag", "Name Tag", "key", 0, "A tiny cat name tag. It doesn't say NameWhere.", {}],
    ["invite", "Top 7 Invite", "key", 0, "An invite to the Top 7 Revival. It's finally happening. Probably.", {}],
    ["mapcard", "BAC Map", "key", 0, "A map of the BAC region.", { use: "map" }],
    // added in 1.2: the Old Call
    ["camera", "Camera", "key", 0, "Did you get a picture? Yeah, you got a picture. Look, it's right there.", { use: "camera" }],
    ["pin46", "46 Days Pin", "key", 0, "From DidoDidoDido's Roll Call. 46 days, AKA 66,666 minutes, AKA 4 million seconds.", {}],
    ["pin100", "100 Days Pin", "key", 0, "From Finley's trial. On a scale from one to incredible, it's incredible.", {}],
    ["pin143", "143 Days Pin", "key", 0, "From Jakob's trial on the Old Call. 3,440 hours. Rest easy, old call.", {}],
    ["pinny", "New Year's Pin", "key", 0, "From EthanChannel's trial. The new call started exactly at midnight.", {}],
    ["pintos", "Terms Pin", "key", 0, "From kiqsk's trial. It says \"I have read and agree to the Terms of Service.\" You haven't.", {}],
  ];
  const ITEMS = {};
  for (const [id, name, pocket, price, desc, fx] of ITEM_LIST) ITEMS[id] = { id, name, pocket, price, desc, fx };

  /* ---------------- Discs (teach a move, can be used again and again) ---------------- */
  const DISCS = ["headbutt", "protect", "afk", "toxic", "bodyslam", "sworddance", "speedrun", "flamethrower", "surf", "gigadrain", "thunderbolt", "icebeam", "brickbreak", "sludgebomb", "earthquake",
    "airslash", "psychic", "xscissor", "rockslide", "shadowball", "dragonclaw", "darkpulse", "flashcannon", "dazzlinggleam", "willowisp", "staticnoise", "hypervoice", "seedbomb", "aquatail", "dramaticpause",
    "salute", "bulldoze", "waterpulse", "icefang", "thunderfang", "firefang", "poisonjab", "zenheadbutt", "ironhead", "keepalive",
    "flashphoto", "macarena", "sofunny", "goober", "hotsoup", "newyears", "popupspam", "fanmail", "smudge", "itsokay"];
  DISCS.forEach((m, i) => { const id = "disc" + String(i + 1).padStart(2, "0"); ITEMS[id] = { id, name: "Disc " + String(i + 1).padStart(2, "0"), pocket: "disc", price: 3000, desc: "Teaches " + MOVES[m].name + ". Can be used again.", fx: { teach: m }, disc: i + 1 }; });
  // who can learn a Disc: its type matches the move, the move is for everyone, or it's a normal move and the BACemon is strong enough
  const UNIVERSAL = new Set(["protect", "afk", "toxic", "keepalive", "headbutt", "hypervoice", "bodyslam"]);
  function canLearnDisc(id, move) {
    const s = SPECIES[id], m = MOVES[move]; if (!s || !m) return false;
    if (id === "placeholdr" || id === "lakelet" || id === "bufferpod" || id === "loadpillar") return move === "protect";
    if (UNIVERSAL.has(move)) return true;
    if (s.types.includes(m.type)) return true;
    if (learnset(id).some(e => e[1] === move)) return true;
    const lean = s.bs[1] >= s.bs[3] ? "p" : "s";
    if (["sworddance", "speedrun", "salute", "macarena"].includes(move)) return lean === "p";
    if (move === "dramaticpause") return lean === "s";
    return false;
  }

  /* ---------------- trainers' kinds (for names in battle) ---------------- */
  const CLASSES = {
    youngster: "Youngster", lass: "Lass", camper: "Camper", picnicker: "Picnicker", bugcatcher: "Bug Catcher", hiker: "Hiker", swimmer: "Swimmer", fisher: "Fisher",
    gamer: "Gamer", streamer: "Streamer", speedrunner: "Speedrunner", barista: "Barista", raver: "Raver", grunt: "Terrible Grunt", admin: "Terrible Admin", boss: "Team Terrible Boss",
    leader: "Gym Leader", elite: "Elite Four", champion: "Champion", rival: "Rival", scientist: "Scientist", conductor: "Conductor", passenger: "Passenger", detective: "Detective",
    bellhop: "Bellhop", tourist: "Tourist", coaster: "Coaster Fan", pvper: "PVPer", builder: "Builder", ace: "Ace Trainer", owner: "Server Owner", caller: "BAC Caller", kid: "Kid",
    crew: "Film Crew", guest: "Hotel Guest", psychic: "Psychic", farmer: "Farmer", gymrat: "Gym Rat",
  };

  /* ---------- 100%: what counts (the game's Trainer Card and the server's Completion leaderboard both use this) ---------- */
  const COMPLETE = {
    // side quest -> the flags that mean it's done
    quests: { mile: ["mile10", "mile20", "mile35", "mile50", "mile70", "mile90", "mile110", "mile130", "mile150"], iron: ["ironYes"], latte: ["gotVanillape"], spoon: ["spoonDone"], tag: ["tagDone"], remit: ["remitDone"],
      run: ["runDone"], rave: ["raveDone"], burger: ["burgerDone"], jokes: ["jokesDone"], centers: ["centersDone"], suit: ["suitDone"], bzb: ["bzbDone"], alien: ["alienDone"], giraffe: ["giraffeDone"],
      bryce: ["bryceDone"], mugs: ["mugsDone"], bacup: ["gaveBacup"], cape: ["capeGiven"], top7: ["revCaught"],
      // added in 1.2: the Old Call and the BAC Arcade
      occat: ["ocCatDone"], ocfan: ["oc100Fan"], ocphoto: ["photosDone"], oclegend: ["caughtEver"], arcktca: ["arcKtca"], arcpoly: ["arcPoly"], arclife: ["arcLife"],
      octea: ["teaDone"], oclogs: ["logsDone"], ocwr: ["wrDone"], ocresume: ["resumeDone"] },
    leaders: ["beaglez", "mantatuber", "blocks", "timer", "allan", "brandon", "jax", "bryce"],   // gym rematches (flag rm_<id>)
  };
  function completion(G) {
    const o = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
    const fl = o(G && G.flags), bag = o(G && G.bag), caught = o(G && G.dex && G.dex.caught);
    const discs = Object.keys(ITEMS).filter(id => ITEMS[id].pocket === "disc");
    const badges = Array.isArray(G && G.badges) ? new Set(G.badges.filter(b => Number.isInteger(b) && b >= 0 && b < 8)).size : 0;
    const post = [
      ["Gym Leader rematches", COMPLETE.leaders.filter(id => fl["rm_" + id]).length, COMPLETE.leaders.length, "rematches"],
      ["Elite Four and Champion again", fl.champAgain ? 1 : 0, 1, "champAgain"],
      ["Beat Stumberr", fl.stumWin ? 1 : 0, 1, "stumberr"],
      ["Win the BACoffs Cup", fl.bacoffsWon ? 1 : 0, 1, "bacoffs"],
      ["Ranked: 10 wins in a row", fl.rk10 ? 1 : 0, 1, "ranked"],
      ["Old Call trials", ["trial46", "trial100", "trial143", "trialny", "trialtos"].filter(f => fl[f]).length, 5, "trials"],
      ["Find Mortimer", fl.ocDone ? 1 : 0, 1, "mortimer"],
      ["Host Showdown", fl.hostShowdown ? 1 : 0, 1, "showdown"],
    ];
    const rows = [
      ["Gym badges", badges, 8],
      ["Champion", fl.champion ? 1 : 0, 1],
      ["BACedex caught", DEX.filter(id => caught[id]).length, DEX.length],
      ["Move discs", discs.filter(id => (bag[id] | 0) > 0).length, discs.length],
      ["Side quests", Object.values(COMPLETE.quests).filter(fs => fs.every(f => fl[f])).length, Object.keys(COMPLETE.quests).length],
      ["Post-game", post.reduce((a, r) => a + Math.min(r[1], r[2]), 0), post.reduce((a, r) => a + r[2], 0)],
    ];
    const got = rows.reduce((a, r) => a + Math.min(r[1], r[2]), 0), need = rows.reduce((a, r) => a + r[2], 0);
    return { rows, post, got, need, pct: got >= need ? 100 : Math.min(99, Math.floor(got * 100 / need)), champ: !!fl.champion };
  }
  /* ---------- a Nuzlocke or Soul Link run's own 100% (G.nuz, mon/nuzlocke.js): its page on the Trainer Card. Everything above but the
     BACedex, done while the run is going, minus what a Nuzlocke can't always do, so a run that's still going can always get to 100%:
     - what needs particular BACemon caught (one catch per area, and in a Soul Link only one of you can have each kind): the quests below,
       Mortimer's Aide's discs for catching lots of kinds (MILES in story.js) and the Biggest Fan's disc
     - the BACoffs Cup (only BACemon at level 30 or under: a run may have none left by then) and the quest that needs its cup
     It doesn't count for the normal 100% above. A live run counts the save; a run that's over keeps what it had when it ended
     (G.nuz.card, never more than the save has). steps = the badges, the Champion and the post-game battles: what a Soul Link keeps in
     step (mon/soullink.js). The server reads all of it for the Nuzlocke boards and stamps. ---------- */
  COMPLETE.runSkip = { quests: ["mile", "top7", "oclegend", "ocfan", "bacup"], discs: ["disc05", "disc10", "disc12", "disc16", "disc22", "disc28", "disc48"], post: ["bacoffs"] };
  const RUN_KEYS = ["badges", "champion", "discs", "quests"].concat(completion(null).post.map(r => r[3]).filter(k => !COMPLETE.runSkip.post.includes(k)));
  // the run page's parts for a save, in RUN_KEYS order: [label, how many the save has, how many it takes, key]
  function runParts(G) {
    const o = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
    const c = completion(G), fl = o(G && G.flags), bag = o(G && G.bag), skip = COMPLETE.runSkip;
    const discs = Object.keys(ITEMS).filter(id => ITEMS[id].pocket === "disc" && !skip.discs.includes(id));
    const quests = Object.keys(COMPLETE.quests).filter(k => !skip.quests.includes(k));
    return [c.rows[0].concat("badges"), c.rows[1].concat("champion"), ["Move discs", discs.filter(id => (bag[id] | 0) > 0).length, discs.length, "discs"],
      ["Side quests", quests.filter(k => COMPLETE.quests[k].every(f => fl[f])).length, quests.length, "quests"]]
      .concat(c.post.filter(r => !skip.post.includes(r[3]))).map(r => [r[0], Math.min(r[1], r[2]), r[2], r[3]]);
  }
  function runBuild(all, won) {
    const post = all.slice(4), sum = (list, i) => list.reduce((a, r) => a + r[i], 0);
    const got = sum(all, 1), need = sum(all, 2), full = got >= need;
    const keys = {}; all.forEach(r => { keys[r[3]] = r[1]; });
    return { rows: all.slice(0, 4).concat([["Post-game", sum(post, 1), sum(post, 2), "post"]]), post, got, need, full, keys,
      steps: all[0][1] + all[1][1] + sum(post, 1), stepsNeed: all[0][2] + all[1][2] + sum(post, 2),
      pct: full || won ? 100 : Math.min(99, Math.floor(got * 100 / need)), champ: all[1][1] >= 1 };
  }
  const keyOf = (keys, k, max) => Math.max(0, Math.min(max, Math.floor(Number(keys && keys[k])) || 0));
  function runCard(G) {
    const n = G && G.nuz && typeof G.nuz === "object" ? G.nuz : {}, live = runParts(G);
    const snap = (n.won || n.over) && n.card && typeof n.card === "object" ? n.card : null;
    return runBuild(snap ? live.map(r => [r[0], keyOf(snap, r[3], r[1]), r[2], r[3]]) : live, !!n.won);
  }
  // a Soul Link partner's card, from the numbers their game sends (mon/soullink.js): the same rows as yours
  function runCardOf(keys, won) { return runBuild(runParts(null).map(r => [r[0], keyOf(keys, r[3], r[2]), r[2], r[3]]), !!won); }
  // the first BACemon of an evolution line (a Soul Link counts a whole line as the same BACemon: mon/soullink.js, server/src/mon.js)
  const FAMILY = {};
  for (const id of Object.keys(SPECIES)) for (const e of SPECIES[id].evo || []) if (e.to && !FAMILY[e.to]) FAMILY[e.to] = id;
  function familyOf(id) { let k = id, n = 0; while (FAMILY[k] && n++ < 6) k = FAMILY[k]; return k; }
  // a Soul Link's % is the two of you averaged, so it's the same number in both games: a = { got, need, full }, b = { got, full }
  function soulPct(a, b) {
    if (a.full && b.full) return 100;
    return Math.min(99, Math.floor((a.got + Math.max(0, Math.min(a.need, b.got | 0))) * 100 / (2 * a.need)));
  }

  return { TYPES, TYPE_COLOR, eff, MOVES, TYPE_POOL, SPECIES, DEX, learnset, movesAt, expFor, ITEMS, DISCS, canLearnDisc, CLASSES, COMPLETE, completion, RUN_KEYS, runCard, runCardOf, soulPct, familyOf };
});
