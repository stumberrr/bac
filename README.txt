BAC: Keep the Call Alive
========================
PUTTING IT ONLINE (free hosting, Discord login, leaderboards): read SETUP.md

PLAYING
1) Put BAC1.mp4, BAC2.mp4, BAC3.mp4 in the media folder.
2) Music: put your song files in the music folder when playing locally (see music/README.txt). Music is not uploaded when you host the game.
3) Optional: replace the placeholder art in the img folder (see img/README.txt).
4) Open index.html in Chrome, Edge or Firefox. Share the whole folder as a zip.

EDITING THE GAME (no coding experience needed for most things)
  js/config.js   <- START HERE. Callers, costs, upgrade names, story clips, mini story events,
                    the Legacy tree, RNGdle badges, text, and balance numbers. Heavily commented.
  js/game.js     the rules: saving, bonuses, achievements, autoclicker detection, events, the main loop
  js/ui.js       everything on screen: shop, tabs, stats popup, tooltips, themes
  js/story.js    videos, cutscenes, the trailer, Timrek boss fights, mini story events
  js/audio.js    the soundtrack and which song plays when
  js/account.js  Discord login, cloud sync, leaderboards (off until ACCOUNT_API is set in config.js)
  server/        the Cloudflare Worker + database schema behind accounts (see SETUP.md)
  js/main.js     start-up
  css/style.css  colors, sizes and layout

COMMON EDITS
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


BALANCE CHANGES (December 2026)
- Legacy points are now based on ALL commitment ever earned (PRESTIGE_DIVISOR in js/config.js, now 1e13).
  Before, each new call paid out from that call alone, so restarting again and again compounded without limit
  (tens of millions of Legacy within hours in testing). Points you already have are kept.
- New knobs in js/config.js: CLICK_SHARE (income share per click), BOSS_HP_MAX (Timrek never needs more than
  120 clicks), BLESSED_CHANCE (see below).
- Rare blessed bagel: about 7% of red counterfeit bagels are secretly blessed. They look identical. Clicking one
  restores the connection, adds a call day, gives a 90s income frenzy, a 30s click frenzy and a big commitment payout.
  The rest are still counterfeit. There is a new achievement for finding one.

LEGACY REWORK (this update)
- Legacy is now a big web (93 nodes, 321 Legacy to buy everything) spent from the Legacy tab. Layout, costs and effects live in js/config.js, section 11.
- Points come from LIFETIME earnings: floor(0.061 * log10(allTot / 1e10)^3). Restarting cannot farm them. Each point is +0.5% income whether spent or not.
- Reel rewatching no longer pays anything.
- js/migrate.js rebalances every old (save layout 1) save once: squashes lifetime totals on a log scale (leaderboard order stays), sets back callers/upgrades by how much the old Legacy helped, resets Legacy to what lifetime earnings are worth plus a beta bonus (max 25), and removes only the achievements that setback took away. server/src/migrate.js MUST stay identical to js/migrate.js.

ACCOUNTS UPDATE
- Accounts can have 1 Discord + up to 3 Google logins (server/src/index.js, js/account.js). Name/picture default to Discord; players can pick a unique name. Linked Discord usernames show on profiles.
- js/savecmp.js decides which save is further ahead (automatic cloud/local choice; the popup only appears when both are clearly ahead in something). server/src/savecmp.js MUST stay identical to it.
- UI is now drawn once per frame and skips unchanged writes (lag fix); floating numbers are capped; bagel pictures are looked up once at start-up.
