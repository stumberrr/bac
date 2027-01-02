BAC: BACK AND COMMITTED
=======================
Everything for the BAC site (https://stumberrr.github.io/bac/), its games, and the BetterBAC Discord plugin.

PAGES (in the main folder; their addresses are public, so they stay where they are)
  index.html        the hub (the front page): pick a game, and the call bar with who's in the call right now
  call.html         Keep the Call Alive, the idle clicker         (its files: js/, css/)
  bacopoly.html     BACopoly, the board game                      (its files: poly/)
  life.html         BACLife, BitLife but BAC                       (its files: life/)
  bacemon.html      BACemon, the BAC Pokemon-style game           (its files: mon/)
  tracker.html      the call's records, leaderboards and history (the same screens as BetterBAC's tab in Discord)
  live.html         the live page and BAC TV (live-sw.js and live.webmanifest make it installable and send its notifications)
  betterbac.html    the BetterBAC download page;   link.html  linking BetterBAC to a BAC account;   privacy.html  what's kept
  manifest*.webmanifest   what each game is called when it's installed as an app

FOLDERS
  shared/     code every game uses: the account bar, friends, the Stamp Book, the call clock, scrolling
  server/     the Cloudflare Worker and database behind everything (server/src/index.js; BetterBAC's side: server/src/betterbac.js)
  betterbac/  the BetterBAC plugin (BetterBAC.plugin.js) and its sounds and ringtones
  img/ music/ media/ audio/ fonts/   pictures, songs, the BAC videos (and their subtitles), voice lines and fonts
  tools/      helper scripts (exporting player data, making subtitles)
  docs/       the notes: docs/GAMES.md (each game's features) and docs/BETTERBAC.md (BetterBAC, newest version first)

PUTTING IT ONLINE (free hosting, Discord login, leaderboards): read SETUP.md
Keep the Call Alive and BACopoly share the account, the friends list and the server; so do BACLife and BACemon.
No game rewards carry over between games (the Stamp Book is the one thing all of them share).

KEEP THE CALL ALIVE
===================

PLAYING
1) Put BAC1.mp4, BAC2.mp4, BAC3.mp4 in the media folder.
2) Music: put your song files in the music folder when playing locally (see music/README.txt). Music is not uploaded when you host the game.
3) Optional: replace the placeholder art in the img folder (see img/README.txt).
4) Open index.html in Chrome, Edge or Firefox. Share the whole folder as a zip.

EDITING THE GAME (no coding experience needed for most things)
  call/js/config.js   <- START HERE. Callers, costs, upgrade names, story clips, mini story events,
                    the Legacy tree, RNGdle badges, text, and balance numbers. Heavily commented.
  call/js/game.js     the rules: saving, bonuses, achievements, autoclicker detection, events, the main loop
  call/js/ui.js       everything on screen: shop, tabs, stats popup, tooltips, themes
  call/js/story.js    videos, cutscenes, the trailer, Timrek boss fights, mini story events
  call/js/audio.js    the soundtrack and which song plays when
  call/js/account.js  Discord login, cloud sync, leaderboards (off until ACCOUNT_API is set in config.js)
  server/        the Cloudflare Worker + database schema behind accounts (see SETUP.md)
  call/js/main.js     start-up
  call/css/style.css  colors, sizes and layout

BACOPOLY (poly/ folder)
  poly/engine.js  the rules: the board (PROPS = the 22 properties with their card text and 5 upgrades, SQ = what is on each square),
                  the cards (CARDS: RNGdle and Call Milestones), the house rules (DEFAULTS) and the bots.
                  server/src/polyengine.js MUST stay identical to it (copy the file over after you edit it, then deploy the server).
  poly/sq/        the picture for each square (square PNG, shown in a circle). Replace one with your own picture of the same name any time.
  img/timrek.png, img/timrek-head.png   Timrek the Terrible (full body, and his face for the round badges). Both games use them.
  poly/audio.js   music (from music/), sound effects, voice lines (VOX, files in poly/sfx/vo-*.mp3), clips from the BAC videos (CLIPS)
  poly/changelog.js  BACopoly's own What's new notes (Keep the Call Alive's are in call/js/changelog.js)
  poly/menu.js    menus, setting up games and house rules, online lobbies, leaderboards, how to play, What's new
  poly/game.js    the game screen;  poly/ui.js the board drawing, the colors (STAGES) and the words for every event;  poly/net.js talking to the server
  poly/poly.css   the look
  server/src/poly.js  the online side: lobbies, codes, invites, turns, timers, bots, quick chat, leaderboards

UPDATE NOTES (one list per game)
  * Keep the Call Alive: call/js/changelog.js.   BACopoly: poly/changelog.js.   A new game gets its own file the same way.
  * Add a new entry at the TOP with the next number. Never renumber an entry that is already live.
  * Players who haven't read the newest entry get a badge in that game, and an "Updated" tag on its card on the hub (index.html).

COMMON EDITS
  * BACopoly: rename a property or change its card text/upgrades: poly/engine.js, PROPS. Then copy poly/engine.js to server/src/polyengine.js and deploy the server.
  * BACopoly: add a card: poly/engine.js, CARDS. Add it at the END of its deck (games in progress remember cards by number).
  * Change a caller's description:   config.js, find the caller in CALLERS, edit desc:"..."
  * Add a caller:                    add a line to CALLERS, add numbers to COSTS and CPS, add img/callers/<img>.png.
                                     A caller's tier (price) is its position in the list: move the line to move the tier.
  * Make progress faster or slower:  config.js section 2 (CALL_SPEED, COST_GROWTH, DRAIN_BASE ...)
  * Add an RNGdle badge:             config.js, RNG_BADGES (copy a line and change the test)
  * Add a story mini event:          config.js, STORY_EVENTS
  * WIPE EVERYONE'S SAVES:           add 1 to DATA_VERSION at the top of config.js. Old saves then stop
                                     working automatically. Bump DATA_VERSION in server/wrangler.toml too.
Tip: after editing, refresh the page (Ctrl+F5). If something breaks, press F12 and look at the Console
for a red error message; it names the file and line.
