# BAC: putting it online for free (GitHub Pages + Cloudflare)

**The pick:** GitHub Pages hosts the game (static files). A free Cloudflare Worker + D1 database
handles Discord login, cloud saves, leaderboards and profiles. Neither needs a credit card.

Limits checked December 2026 (they can change; re-check if something breaks):
- GitHub Pages: published site up to 1 GB, soft bandwidth limit 100 GB/month, deploys time out after 10 min.
- Cloudflare Workers free: 100,000 requests/day, 10 ms CPU per request.
- D1 free: 5 million rows read/day, 100,000 rows written/day, 5 GB storage. Since 1 Sep 2026 queries
  fail (not bill) once you pass the daily limits, and they reset at 00:00 UTC.
- This backend writes ONE database row per cloud save and saves every 5 minutes per open tab, so the
  free tier covers roughly a hundred or more people playing at once. A big spike just makes sync
  fail until midnight UTC; the game itself keeps working offline.

## About the music (please read)

The soundtrack files are NOT part of what gets uploaded, and I can't help host copyrighted songs.
No free host promises to allow them: GitHub, Cloudflare and Discord all take them down on a
copyright complaint, and publishing them is what creates that risk. Instead:

- `.gitignore` keeps `music/*` out of the repo.
- Without the files the game just plays silently.

---

## Part 1: Compress the media

Install ffmpeg: Windows `winget install Gyan.FFmpeg` (then reopen the terminal), Mac `brew install ffmpeg`,
Linux `sudo apt install ffmpeg`. Put your original `BAC1.mp4`, `BAC2.mp4`, `BAC3.mp4` in a folder, open a
terminal there, and run:

```
mkdir small
ffmpeg -i BAC1.mp4 -vf "scale=-2:'min(720,ih)'" -c:v libx264 -preset slow -crf 28 -maxrate 700k -bufsize 1400k -pix_fmt yuv420p -profile:v high -movflags +faststart -c:a aac -b:a 96k -ac 2 small/BAC1.mp4
ffmpeg -i BAC2.mp4 -vf "scale=-2:'min(720,ih)'" -c:v libx264 -preset slow -crf 28 -maxrate 700k -bufsize 1400k -pix_fmt yuv420p -profile:v high -movflags +faststart -c:a aac -b:a 96k -ac 2 small/BAC2.mp4
ffmpeg -i BAC3.mp4 -vf "scale=-2:'min(720,ih)'" -c:v libx264 -preset slow -crf 28 -maxrate 700k -bufsize 1400k -pix_fmt yuv420p -profile:v high -movflags +faststart -c:a aac -b:a 96k -ac 2 small/BAC3.mp4
```

What the settings mean: 720p max, H.264 + AAC (plays everywhere), `-maxrate 700k` caps the video
bitrate so the size is predictable, `+faststart` lets playback begin before the file finishes downloading.

Worst-case sizes at ~800 kbps total (video + audio): BAC1 (4:49) about 29 MB, BAC2 (6:23) about 38 MB,
BAC3 (12:34) about 75 MB, roughly 142 MB for all three. GitHub blocks any single file over 100 MB and
warns above 50 MB, so BAC3 is fine but close to the warning. If you want smaller, change to
`scale=-2:'min(480,ih)'` and `-maxrate 400k -bufsize 800k` (BAC3 drops to about 47 MB).
Copy the results into `media/` (same names).

**Images** (only if you replace the placeholder art): square PNGs, 256x256 is plenty:
`ffmpeg -i in.png -vf "scale=256:256:force_original_aspect_ratio=decrease" out.png`
or drop them into https://squoosh.app (OxiPNG). Aim for under 100 KB each. Keep the file names from
`img/README.txt`; the game tries PNG first, then the SVG placeholder.

## Part 2: GitHub Pages

1. Make a free account at github.com, then create a **public** repository named `bac-game`
   (Pages on a free account needs a public repo).
2. Install Git (git-scm.com). In the unzipped game folder:
   ```
   git init
   git add .
   git commit -m "BAC game"
   git branch -M main
   git remote add origin https://github.com/YOURNAME/bac-game.git
   git push -u origin main
   ```
   Use Git, not the website's upload button: the web uploader refuses files over 25 MB.
   Check `git status` first: `music/*.mp3` must NOT be listed (the `.gitignore` handles that).
3. Repo **Settings > Pages > Build and deployment**: Source "Deploy from a branch", Branch `main`, folder `/ (root)`, Save.
4. After about a minute the game is at `https://YOURNAME.github.io/bac-game/`.
5. To update later: edit, then `git add . && git commit -m "update" && git push`.

## Part 3: Accounts, sync and leaderboards (optional)

Skip this and the Account button simply stays hidden (`ACCOUNT_API` is empty by default).

1. **Cloudflare account:** sign up at dash.cloudflare.com (free). Install Node.js LTS (nodejs.org).
2. In the `server` folder:
   ```
   npm install -g wrangler
   wrangler login
   wrangler d1 create bac-db
   ```
   Copy the `database_id` it prints into `server/wrangler.toml`.
3. Edit `server/wrangler.toml`:
   - `SITE_ORIGIN` = `https://YOURNAME.github.io`
   - `SITE_URL` = `https://YOURNAME.github.io/bac-game/`
   - `DATA_VERSION` must equal `DATA_VERSION` in `js/config.js` (currently 4).
4. Create the tables: `wrangler d1 execute bac-db --remote --file=schema.sql`
5. First deploy: `wrangler deploy`. It prints your Worker address, like
   `https://bac-api.SOMETHING.workers.dev`. Keep it.
6. **Discord app:** discord.com/developers/applications > New Application > **OAuth2**.
   - Copy the **Client ID** into `DISCORD_CLIENT_ID` in `wrangler.toml`.
   - Click Reset Secret and copy the **Client Secret** (shown once).
   - Under **Redirects** add exactly `https://bac-api.SOMETHING.workers.dev/auth/callback` and save.
7. Store the secrets (they are never put in a file or in git):
   ```
   wrangler secret put DISCORD_CLIENT_SECRET     (paste the Client Secret)
   wrangler secret put STATE_SECRET              (paste any long random text)
   ```
8. Deploy again so the new settings apply: `wrangler deploy`
9. In `js/config.js` set `const ACCOUNT_API = "https://bac-api.SOMETHING.workers.dev";` then push to GitHub.
10. Open the game > **👤 Account** > Log in with Discord.

### How it behaves
- Login uses Discord's `identify` scope only (public profile). No email, no servers.
- Your save uploads every 5 minutes while the page is open, when you switch away from the tab/app,
  and when you close it. On another device, log in and the game offers the cloud save.
- If two devices both changed, it shows both side by side and **you choose**. Nothing is overwritten silently.
- A brand-new device (nothing played) takes the cloud save automatically.
- Leaderboards: total commitment, longest call, Legacy, achievements, Timrek defeats, time played.
  Tap a name for their profile. Players can hide themselves or delete their account in the Account tab.
- The login token lives in its own browser key, not in the save, so it never ends up in the save.

### Cheating, honestly
This is an idle game that runs in the player's browser, so a determined person can edit their own save.
The server rejects broken or impossible saves (wrong version, negative numbers, play time longer than
the time since the game started, uploads faster than every 10 s) and reads the leaderboard numbers out of
the save itself, but it can't prove a huge score was earned. To remove someone, get their Discord ID
(shown at the bottom of their profile when you're logged in as an admin) and run:
```
curl -X POST -H "Authorization: Bearer YOUR_TOKEN" -d "{\"id\":\"THEIR_ID\",\"banned\":1}" https://bac-api.SOMETHING.workers.dev/admin/ban
```
`YOUR_TOKEN` is the `bac-token` entry in your browser's localStorage (DevTools > Application), and your own
Discord ID must be listed in `ADMIN_IDS` in `wrangler.toml` (Discord > Settings > Advanced > Developer
Mode, then right-click yourself > Copy User ID).

### Wiping everyone later
Add 1 to `DATA_VERSION` in `js/config.js` **and** in `server/wrangler.toml`, run `wrangler deploy`, push the
site. To also clear the old rows: `wrangler d1 execute bac-db --remote --command "DELETE FROM saves"`.

### Test it locally first (optional)
`wrangler dev` runs the Worker on your computer; the game's allowed origins already include
`http://localhost:8000` (run `python -m http.server 8000` in the game folder).

---

## Troubleshooting (Windows)

- **"running scripts is disabled on this system"** when you run `npm` or `wrangler` in PowerShell: run
  `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`, answer Y, then close and reopen PowerShell.
  (Or use `npm.cmd` instead of `npm`, or use Command Prompt.)
- **Commands run together:** paste one command per line. Two commands pasted onto one line (for example
  `wrangler d1 create bac-dbnpm install ...`) fail with "Unknown arguments".
- **"register a workers.dev subdomain" prompt:** type only the name (for example `stumberrr`), not the whole address.
- **`git push` says "Repository not found":** the remote still points at the guide's placeholder. Check it with
  `git remote -v`, then set the real one: `git remote set-url origin https://github.com/YOURNAME/YOURREPO.git`.
  Use your real repo name everywhere the guide says `bac-game` (including `SITE_URL` in `server/wrangler.toml`).
- **`git push` says 403 / "account is flagged":** GitHub has restricted the account. Only GitHub Support can lift that
  (support.github.com/contact). Nothing in this project can fix it.
- **A `.git` folder inside `media/`:** delete it (`Remove-Item -Recurse -Force media\.git`). Only the top-level game
  folder should be a Git repository.
- **Discord login:** the Redirect in the Discord developer portal must match
  `https://YOUR-WORKER.workers.dev/auth/callback` exactly. The Discord account you log in with must not be restricted.

## Legacy rework: migrating everyone (do this once, right after deploying)

1. Deploy the Worker (`cd server && npx wrangler deploy`) and push the game files to GitHub Pages.
2. Put your own Discord user id in `ADMIN_IDS` in `server/wrangler.toml`, then deploy again. Log in on the game page once.
3. Open the game page, press F12, open the Console and run a **dry run** (changes nothing, shows what would happen):
   `fetch("https://bac-api.stumberrr.workers.dev/admin/migrate?dry=1",{method:"POST",headers:{Authorization:"Bearer "+localStorage["bac-token"]}}).then(r=>r.json()).then(console.log)`
4. If it looks right, run the real one (remove `?dry=1`). It rebalances every old save in the database and updates the leaderboard numbers, even for players who never come back. Running it twice is harmless.
5. Players who return later get their own migration and a one-time popup explaining what changed. Old cached copies of the game can no longer upload (the Worker answers "reload the page").

Take a D1 backup first (`npx wrangler d1 export bac-db --remote --output backup.sql`).

**Automatic option:** you can skip the console steps. The first time anyone opens a leaderboard after the Worker is deployed, every old save (up to 40 per rebuild, repeated until none are left) is rebalanced and the boards update by themselves. The admin run above just does it all at once, with a dry run to preview.

## Google login (for school Chromebooks where Discord is blocked)

Players can add up to 3 Google accounts to their account (one Discord max). Google is only used to log in, and to borrow the profile picture when there is no Discord. The Google name is never stored or shown.

1. Go to https://console.cloud.google.com and create a project (free).
2. **APIs & Services > OAuth consent screen**: choose **External**, app name "BAC: Keep the Call Alive", your email for support/developer contact. Under scopes add `openid`, `email` and `profile` (these basic scopes need no Google review). Then press **Publish app** so anyone can log in (not only test users).
3. **APIs & Services > Credentials > Create credentials > OAuth client ID**: type **Web application**. Under **Authorized redirect URIs** add exactly:
   `https://bac-api.stumberrr.workers.dev/auth/google/callback`
   (use your own Worker address if it differs). Create it and copy the **Client ID** and **Client secret**.
4. In `server/wrangler.toml` set `GOOGLE_CLIENT_ID = "paste the client id"` (add the line if it is missing).
5. From the `server` folder run `npx wrangler secret put GOOGLE_CLIENT_SECRET` and paste the secret, then `npx wrangler deploy`.
6. Reload the game: the Account window now shows a "Log in with Google" button. Leave `GOOGLE_CLIENT_ID` empty to switch Google off.

Heads-up: a school's Google Workspace admin can block students from using outside apps ("Access blocked"). If that happens on a school account, the school's IT has to allow the app; nothing in the game can get around it. Test with a real school account early.

The new account tables (logins, merge backups, name columns) are created and upgraded by the Worker itself the first time it runs, so there is no SQL to run. When two accounts are combined (for example a school Google account links a Discord that already has a save), the save that is further ahead is kept and the other is stored in the `save_backups` table (latest 3 per account).


## Discord usernames for everyone (optional, no re-login needed)

Players from before the accounts update only get their Discord username shown after they log in with Discord again. To fill everyone in at once:

1. Go to https://discord.com/developers/applications and open the SAME application you use for login.
2. Open **Bot** in the left menu, then **Reset Token**, then copy the token with the copy button. Never paste it in chat or commit it.
3. In the Cloudflare dashboard open Workers > bac-api > Settings > Variables and Secrets > Add. Name it `DISCORD_BOT_TOKEN`, type **Secret**, paste the token, then Deploy.
4. Open the leaderboard a few times (it refreshes every 60 seconds). Five names are filled in per refresh until none are left.

The bot needs no permissions and does not have to join any server. It only reads each user's public username by their ID. Without the secret nothing happens and nothing breaks.

## Minigames and the Arcade (new Worker version)

The Worker now also serves Arcade high scores (`GET /arcade?game=ID`, `POST /arcade`). **Nothing to set up by hand:** the `arcade` table is created automatically the first time the new Worker runs (it is also listed at the bottom of `schema.sql` for reference). Just redeploy the Worker:

```
cd server
npx wrangler deploy
```

If you skip the redeploy the game still works completely; the Arcade tab just shows no leaderboard until you deploy.

The 18 games live in `js/mgames1.js`, `js/mgames2.js` and `js/mgames3.js`; their names, reels, medal scores and music are listed in `MINIGAMES` in `js/config.js`. The rhythm game and Geometry Dash-In use note charts measured from the real songs (`js/charts.js`), so if you ever replace Best Day Of My Life or Monkeys Spinning Monkeys with a different edit, their notes will no longer line up with the music.

How the games are offered: when the story reaches a game's reel, a small card (bottom right) asks "Play / No thanks". Nothing is forced and the call is never paused by it; every game is also in the Arcade tab from then on, and is never re-offered. The game window is a small docked panel, not full screen; while it is open the call is "on hold" (income keeps running, stability does not drain, nothing interrupts). Each medal of each game pays a little income and a short boost ONCE EVER, and the first clear gives a small permanent income bonus (`GAME_*` constants in `js/config.js`). There are no minigame achievements any more; they are stripped from old saves on load (`fixAch` in `js/game.js`).

Geometry Dash-In is locked to the song: Monkeys is 144 BPM, beats fall on 2.148 s + k x 0.4166 s (`DASH_BEAT`, `DASH_BEAT0` in `js/charts.js`), the cube jumps for exactly one beat, and the level clock is the audio element's own clock. Players can nudge sync with the `[` and `]` keys (saved in the browser).

## Username and password login (optional, for school networks)

Some schools block Discord and Google or require an administrator to approve OAuth apps. Players can instead pick a username and password in the account panel (logged out: "Use a username and password instead"; logged in: "Add one"). It needs no setup and no secrets: just deploy the Worker (`cd server; npx wrangler deploy`). The `rate` table and `identities.pw` column are created automatically.

- The browser stretches the password with PBKDF2 (210,000 rounds, salted with the username) and sends only that key. The Worker stores a salted SHA-256 of it, because the free plan has too little CPU time for slow hashing on the server.
- 5 wrong tries lock that username for 5 minutes. Registration is limited to 30 per IP per hour.
- There is no email, so **no password reset**. Tell players to add Discord or Google as a backup. You can remove a stuck account with `npx wrangler d1 execute bac-db --remote --command "SELECT user_id FROM identities WHERE provider='password' AND sub='theirname'"` and then delete or ban that user as usual.

## Interruptions (small events on the main screen)

Nine short, rare events that happen right in the game (no fullscreen, no leaderboards, nothing permanent): Roll Call, Bad Reception, The Countdown, Notification Storm, Screensaver (the Hey, look! button bounces like a DVD logo), Tech Support pop-ups, Shh Allan Is AFK, Peter's Cat and Terms of Service. They need no server changes.

- **Unlocking:** each one unlocks at a story reel, in every call (`INTERRUPTS` in `config.js`, field `after`). Players who already had passed that reel when this update arrived won't see it until their next new call (`S.ivB`, set once in `loadSave`).
- **Pacing:** a kind they have never seen comes about 5 minutes after the previous one, otherwise one every 8 to 14 minutes of play (`IV_GAP`, `IV_NEW_GAP`). There is no skip button; ignoring one is fine and costs nothing.
- **Rewards:** a win pays 18 to 45 seconds of income (`IV_PAY_SECS`, minimum `IV_PAY_FLOOR`). The only penalty is Timrek's terms: income -25% for 20 seconds.
- **Achievements:** 11 normal and 6 secret ones (ids start with `iv`).
- **Adding one:** add a line to `INTERRUPTS` and an entry `IVG.<id> = {time, start(c), tick(dt,c), stop(c), late(c)}` in `interrupt.js`; finish it with `ivEnd(true/false, score 0..1, "text")`.

## Suggestions button (emails you)

Players must be logged in, then tap "💡 Suggestions" at the top and write a note. The email shows their leaderboard name, Discord username (if linked) and account ID. It is saved in the database (table `suggestions`) and emailed to you. Sending email from a free Worker needs a free Resend account:

1. Sign up at resend.com with **the email you want suggestions sent to**. Create an API key (Sending access).
2. In the Cloudflare dashboard open Workers & Pages, `bac-api`, Settings, Variables and Secrets. Add a **Secret** `RESEND_API_KEY` (the key) and a **Text** variable `SUGGEST_TO` (your email). Keeping it there instead of `wrangler.toml` stops your address ending up in the public repo. Then redeploy (`cd server; npx wrangler deploy`).
3. Free Resend sends only to the email you signed up with, from `onboarding@resend.dev`: that is exactly what this needs. Check your spam folder the first time.

Limits (in `suggest()` in `server/src/index.js`): 5 per hour per person (by IP, and by account when logged in) with a cooldown the page counts down, 20 seconds between two, duplicate messages are ignored, and at most 80 emails a day (everything is still saved). Until the two settings above exist, suggestions are only saved. Read them with:
`npx wrangler d1 execute bac-db --remote --command "SELECT id, datetime(created/1000,'unixepoch') t, name, kind, text FROM suggestions ORDER BY id DESC LIMIT 20"`


## Friends (new Worker version)
Nothing to configure. Redeploy the Worker (`cd server`, `npx wrangler deploy`): the Worker creates the tables `friendships`, `fgames` and `frecord` by itself the first time it runs (`schema.sql` lists them too).
- Friends are added by name search or from a profile; both sides see requests in the 👥 Friends panel. Limits: 60 friends, 30 waiting requests, 25 requests/hour, 12 running games each.
- Games (Tic-Tac-Toe, Connect Four, Dots and Boxes, Rock Paper Scissors) are refereed by the Worker using `server/src/fgames.js`, which must stay identical to `js/fgames.js`. A game with no move for 14 days ends quietly and counts for nobody.
- The panel polls the Worker (3s while you wait on a friend's move, 5s with games running, 10 to 45s otherwise, slower in a hidden tab). That is all well inside the free plan for a community this size; if you ever grow a lot, raise the intervals in `interval()` in `js/friends.js`.

## Daily bonus, gifts and challenges (Worker version 0.25+)
Nothing to configure, just redeploy the Worker. It creates the tables `daily`, `gifts` and `challenges` by itself (`schema.sql` lists them too).
- Daily bonus: once per New York day per account; the server keeps the date. Gifts: one per friend per New York day, 3 can be opened per day, fixed size. Challenges: 24 hours, whoever gains more of one stat wins; the numbers are clamped to what is humanly possible.
- Admin panel: 🧹 Fix play time lists and applies the one-time idle-time clean-up for players who have not synced in a day.
- The export script (`tools/export_data.ps1`) also writes `daily.json`, `gifts.json` and `challenges.json`.

## Fonts, icons and the phone layout
- **Real Comic Sans:** copy `comic.ttf` (regular) and `comicbd.ttf` (bold) from `C:\Windows\Fonts` into the game's `fonts` folder (right-click the file in File Explorer, Copy, paste into `bac-game\fonts`). The site serves them to everyone as "Comic Sans MS", so every phone and computer shows the same font. Until you add them the free lookalike Comic Relief (already in `fonts`) is used. Nunito (the body font) is now served from `fonts` too, so the game no longer contacts Google Fonts.
- **Icons:** `img/icons` holds the BAC logo as the tab icon, the home-screen icon (`apple-touch-icon.png`, `icon-192`, `icon-512`, a padded `icon-maskable-512` for Android) and `manifest.webmanifest` names the installed app "Back And Committed" (it opens the hub; the hub and Keep the Call Alive use it). BACopoly, BACLife and BACemon each have their own (`manifest-bacopoly.webmanifest`, `manifest-baclife.webmanifest`, `manifest-bacemon.webmanifest`), so adding one of them to the Home Screen opens that game; all of them cover the whole site, so the BAC logo still goes to the hub inside the app. Phones cache home-screen icons, so remove and re-add the shortcut to see the new one.
- **Phones:** the call card (clock, stability, Hey, look!) stays pinned at the top while you scroll the shop; the header buttons are icons with a "⋯" menu for Trailer, Credits, Suggestions and the theme.

## Telling players their suggestion was fixed (notices)
Your account (the one whose id is in `ADMIN_IDS`) gets a **🛠 Admin** button in the game. It lists the latest suggestions with **Fixed / Added / Seen / Reply…** buttons. Press one and that player gets a pop-up the next time they load the game while logged in, quoting their own suggestion ("Your report was fixed!"). Each is shown once. `FEATURE` in `js/config.js` is the update level of the page; notices for features that are not live yet wait until the player's page has them. After changing the Worker run `cd server` then `npx wrangler deploy`.

## Settings, Pause, Lurk Mode and reel subtitles
- The ⚙️ button opens **Settings**: the volume sliders (moved from the old 🎚️ menu), "Pause the game when I switch tabs or windows" (on for everyone by default), and "Show subtitles on the reels" (off by default). They are saved on the player's own device. ⏸ pauses the call (not allowed during videos, popups, minigames or interruptions).
- **Lurk Mode** (in Settings): the call is on hold. No stability drain, the call clock stands still, no events, bosses, bagels or minigames. Clicking and buying still work and it counts as play time, but income is `LURK_MULT` of normal (0.25 in `js/config.js`) and it never counts toward the "Hands Off" achievement. It can't be turned on during an event, boss, minigame or winter freeze.
- **Subtitles:** run `python tools/make_subs.py` on your own computer (needs `pip install faster-whisper`). It writes `media/subs/BAC1.vtt` etc. plus `BACn.review.txt` to proofread. The game's CC button only appears for a video that has a `.vtt`. Commit the `media/subs` folder. See the top of `tools/make_subs.py` for details.

## Exporting player data for balancing
`powershell -ExecutionPolicy Bypass -File tools\export_data.ps1` writes players, progress history, arcade scores, friend-game counts and suggestions into an `export` folder (read-only, no emails or tokens). The progress history starts filling after the Worker is deployed with `progress_log` (one small row per player about every 30 minutes of play).

---

## BACopoly and the game hub (December 2026)

- **Pages:** `index.html` is now the game hub. Keep the Call Alive moved to `call.html` (same folder, so every path still works), and BACopoly is `bacopoly.html` with its own files in `poly/`.
- **Logins still come back to `SITE_URL`** (the hub). Before sending a player to Discord or Google, each game writes which page to return to (`localStorage` key `bac-ret`), and the hub forwards the login result there. With no note it goes to Keep the Call Alive, so tabs still running the old code keep working. Nothing to change in `wrangler.toml` or the Discord/Google settings.
- **Old tabs:** a Keep the Call Alive tab that was open at the old address reloads itself after an update; the hub sends that reload straight back to `call.html`.
- **Server:** BACopoly runs on the same Worker and database. New files `server/src/poly.js` (routes) and `server/src/polyengine.js` (the rules, which must stay identical to `poly/engine.js`). The tables `poly_games`, `poly_seats`, `poly_invites` and `poly_stats` are created automatically. Deploy as usual with `npx wrangler deploy`.
- **How online games move:** there is no server loop. Open pages long-poll `GET /poly/wait` (one request per ~15 seconds, or sooner when something changes), and whichever waiting request finds a bot due, or a player out of time, makes that move. If nobody has a game open, it just waits.
- **Free tier use:** one database write per move; a waiting page reads one small row about once a second inside its long-poll. A 4-person, 30-minute game is a few thousand requests.
- **Leaderboards** count online games with at least 2 people that reach round 8. Games against bots on your own device are local only (they could be faked, so they never touch the leaderboards).
- **Sound:** BACopoly plays the same `music/` files as Keep the Call Alive, clips from `media/BAC1-3.mp4`, the voice stamps from `audio/`, and short voice lines cut from the BAC videos (`poly/sfx/vo-*.mp3`, listed in `VOX` in `poly/audio.js`). Optional custom sound effects go in `poly/sfx/` (see the README there).
- **Timrek's picture:** `img/timrek.png` (full body, transparent) and `img/timrek-head.png` (his face, shown on a sunny badge with a red ring). Both games use them wherever the 🎩 used to be: boss fights, events, Pong, BACopoly's board and cards. The badge colors are `.timf` in `css/style.css` and `poly/poly.css`.
- **Board art:** each square's picture is `poly/sq/<name>.png` (square, drawn in a circle). Swap in a real photo with the same file name whenever you like; if a picture is missing, the square shows an emoji instead.
- **Update notes, one list per game:** Keep the Call Alive keeps using `js/changelog.js`; BACopoly has `poly/changelog.js` (📰 What’s new in its menu). To add a note, put a new entry at the top of that game’s list with the next number. The hub reads only the newest number from each file and shows an "Updated" tag on that game’s card for players who haven’t read it yet. A future game gets its own `changelog.js` and one more `newsTag(...)` line at the bottom of `index.html`.

## BACopoly 1.1

- **New file `poly/fx.js`** holds the board's animations: the camera that zooms in on your piece (`Cam`), the 3D dice (`Dice3`), the big property cards that open when you land somewhere (`Spot`), and the one-off effects (`FX`: confetti, coins, the "Day 100" sweep, Timrek's entrance, upgrade names, trade results). It loads after `poly/ui.js` in `bacopoly.html`.
- **Your turn vs bot turns:** your own moves are slow and hands-on (hold Roll to shake, tap the board to walk), and bots play quickly. The speeds live at the top of `poly/game.js` (`PACE` for you, `mul` for everyone) and in `Dice3.roll` in `poly/fx.js`.
- **Settings players can change** (⚙️ in BACopoly, saved on their device under `bacopoly-set`): pace (relaxed, normal, quick), "Move my piece myself", and "Zoom in on my moves". Old saves that had the fast setting turn into the quick pace.
- **New rules, all in `poly/engine.js` (and its copy `server/src/polyengine.js`, so deploy the Worker):** Welcome In! pays ₵100 for passing and ₵200 for landing on it by default (`go: "bac"`; the other choices are `classic`, ₵200 either way, and `double`, ₵200 or ₵400). Game lengths are 20, 40 (the new default) or 80 rounds, or `classic`: play until one player is left. Games started before 1.1 keep the rules they started with.
- **Ways to play:** the presets on the house rules screen (Quick, Standard, Long, Classic and BAC chaos) are just saved groups of those rules, in `PRESETS` in `poly/menu.js`.
- **Player colors:** each seat has its own color (`PCOL` in `poly/ui.js`): seat 1 red, seat 2 blue, seat 3 green, then yellow, purple and orange. The board frames every owned property in its owner's color.


## BACopoly 1.2

- **Owing money:** a window (`openRaise` in `poly/game.js`) lets players choose what to sell or mortgage. 🏦 Raise it for me only appears on the quick pace. The rules engine refuses `bankrupt` while the player could still cover the debt (`raisable` and `canBankrupt` in `poly/engine.js`), so bots and timed-out players always sell first, exactly as before.
- **Give up:** a bot takes the seat (the engine's `leave` action). Online this is the same as 🚪 Leave. In solo, ⏩ Skip to the end plays every bot move at once.
- **House rule `toBank`** (off by default): a bankrupt player's properties go back on the market; whoever they owed still gets their cash.
- **Rating:** shows on the leaderboard after `RATED_MIN` (3) ranked games, with a meter until then. The drain (`DRAIN_DAYS`, `DRAIN_GAMES`, `DRAIN_WEEKLY` at the top of `server/src/poly.js`) only starts after 30 days without a ranked game while at least 50 ranked games were played by others. It pulls the part above 1000 down 10% a week and is worked out when the rating is read, so nothing runs on a timer. New column `poly_stats.gno` and table `poly_meta` are added automatically.

## BACopoly 1.3: friends, rivalries, compare, suggestions

- **`shared/social.js` + `shared/social.css`:** the friends window, player pages and ⚖️ Compare, used by the hub (👥 Friends next to your account), BACopoly (👥 Friends, tapping players) and Keep the Call Alive (⚖️ Compare on a profile). It draws its own window (classes `.sx-*`), so it works on any page. Keep the Call Alive keeps its own fuller friends window in `js/friends.js`.
- **Server:** `GET /people/<id>` returns a player's stats from both games plus, for someone else, your BACopoly rivalry and friend game record and your own stats for comparing. `GET /people/rivals` lists who you've played the most ranked games with. Private players only show to their friends.
- **Rivalries** come from new tables `poly_hist` / `poly_hist_u` (every ranked game's result) and `poly_h2h` (each pair's "who finished ahead" record). They start empty: only games played after this update count.
- **Suggestions from BACopoly** (`poly/social.js`) go to the same `suggestions` table with `game = 'poly'` (new column), and the email subject says BACopoly. Replies (notices) show in the game the suggestion came from (`/notices?game=poly`).
- **Admin:** BACopoly has the same 🛠 Admin panel. 👥 Players sits above the suggestions in both games, and lists BACopoly players from `poly_seen` (when they last opened BACopoly logged in, and which version). The one-time 🧹 Fix play time tool and its `/admin/trim-play` route are gone.

## BACopoly 1.4: public games

- **Public by default:** new online games get `pub: 1` in their settings (the host can switch it off in the rules). Games made before this update have no flag and stay private.
- **`GET /poly/browse`** lists public lobbies (joinable by id without an invite) and live games that moved in the last 30 minutes. It reads the round with `json_extract` in the database, so the Worker doesn't parse whole game states.
- **Watching:** anyone logged in can open (`/poly/game`) and long-poll (`/poly/wait`) a public game without a seat. Watchers can't act or chat.
- **`POST /poly/take`** puts a watcher into any seat a bot is playing (a seat someone left, or an original bot). Never a seat a player is on autopilot in: that player can still come back. When someone leaves a public game, watchers get an offer for `OPEN_MS` (25 s). The seat keeps its cash, properties and caller. The person who took it isn't ranked for that game, and whoever left still gets their loss (`meta.gone`).

## BACopoly 1.5: levels, coins, achievements and the shop

- **The rules live in `POLY.PROG` in `poly/engine.js`** (and its copy `server/src/polyengine.js`): the XP for a game (`gameXP`), the level curve (`XP_NEED`), the 27 achievements (`ACH`), and the shop catalog (`COS`: dice skins, rings, titles, each with a coin `price`, a `lvl` or an `ach` that unlocks it). The page and the server read the same list, so add or change things there. During a game the engine keeps running totals per player in `pl[i].st` (sets, upgrades, Timrek wins, bagels, trades and so on).
- **The server hands everything out.** Online games: when a game ends, everyone still at the table gets their reward, worked out from the server's own copy of the game (table `poly_rewards`, read by the game-over screen through `GET /poly/reward`). Solo games: the page asks `POST /poly/solo/start` at the start (a row in `poly_solo`) and sends a summary to `POST /poly/solo/end` at the end. Each solo game counts once, at 60% XP, at most `SOLO_DAY` (8) a day. Numbers are capped, and a game finished faster than the bots could play it (2 seconds a round) only gets the tiny "skipped" reward.
- **Progress** is in `poly_prof`: xp, coins, achievements, totals, owned and equipped cosmetics. `POST /poly/shop` buys (`op: "buy"`) or wears (`op: "equip"`). Seats in online games copy what the player wears when they sit down (`seats[i].cos`), so everyone sees the same dice, ring and title.
- **Players who played ranked games before 1.5** get 100 XP per ranked game, plus the achievements their record already earns, the first time their progress is read (`seedProf`).
- **Leaderboards:** `GET /poly/board?kind=ach` (most achievements) and `kind=lvl` (highest level).
- **Thank-you coins:** marking a BACopoly suggestion Added gives the player 200 coins (Fixed: 100), once per suggestion, and the pop-up says so.

## BACopoly 1.6: seats for players who stop playing

- **Two timeouts in a row** still put a bot on the seat (`AFK_AUTO`). In a public game the player then gets `GRACE_MS` (60 s, top of `server/src/poly.js`) to tap 👋 I'm back (`POST /poly/back`, which works even when it isn't their turn). After that the seat counts as "away": anyone watching can take it with `/poly/take`, and the player who stopped gets the loss (`meta.gone`). If nobody has taken it yet, they can still come back. Private games never open the seat.
- The grace clock starts in `schedule()`, which every save goes through. So seats that were already on autopilot when this update went live get their minute at the next move in that game.

## BACopoly 1.7: open auctions

- **`bidMode`** in the rules: `"open"` (the default) or `"sealed"`. Open auctions keep `s.auc = { open: 1, in, turn, lead, hi, hist }`. Bidding starts with whoever passed on the property and goes around the table. A bid is the `bid` action with the new highest amount (at least `AUC_STEP`, ₵10, more), and `v: 0` drops out. Anyone who can't afford a raise is skipped. It ends when the turn comes back to the leader. Games that started before this have no `bidMode` and keep sealed bids. Online, each auction turn gets `OPEN_BID_MS` (20 s), and timing out drops you out.
- **Move events** now say how far the piece walks in `d`. It used to be `n`, which every event already uses for its number, so a "go back 3" card walked forward the long way.

## BACLife (December 2026)

- **Pages:** `life.html`, with its own files in `life/`: `engine.js` (the rules: every event, job, item, achievement and ribbon), `game.js` (the page, plus its suggestions and admin panel), `life.css` and `changelog.js` (📰 What’s new, read by the hub for the "Updated" tag). It reuses `poly/audio.js` (music, clips, voice lines; BACLife sets `window.BAC_AUDIO_KEY` so its sound settings are saved apart, under `baclife-set`, and adds its own music scenes with `Music.scenes`), `poly/net.js` (logins; it now sends the login back to whichever page started it) and `shared/social.js` (friends, player pages, ⚖️ Compare, which now show BACLife too).
- **A life is played on the device** and saved in `localStorage` under `baclife`: the life in progress with every choice made in it, the last 40 lives (the 8 newest keep their whole story) and the achievements. Nothing about the life is sent while it’s being played.
- **How the leaderboards stay honest:** when a logged-in player starts a life, `POST /life/start` hands out the life’s random seed (table `life_runs`). When the life ends, the page sends every choice to `POST /life/end`, and the Worker plays the same life again with `server/src/lifeengine.js`, which must stay identical to `life/engine.js` (copy it after every edit, like the BACopoly engine). Only what that replay says is saved: the life’s summary (`life_lives`, newest 30 per player) and the player’s records and achievements (`life_stats`). Choices that don’t add up, lives that aren’t over, lives sent twice and lives played faster than a person could (`MIN_MS_PER_ACT`) are refused. If the connection drops at the end, the page keeps the life and sends it the next time BACLife opens. Lives started while logged out (or while the server couldn’t be reached) never count. Replaying a whole life takes about a millisecond of Worker time.
- **When you change the rules** in a way that would make an old life play out differently, raise `VERSION` at the top of `life/engine.js`. Lives started under the old number are then refused at the end with a clear message instead of being counted wrong.
- **Routes:** `GET /life/home` (your stats, friend requests, admin flag; records `life_seen` for the admin’s player list), `GET /life/board?kind=worth|age|fol|ach|lives` (public, cached for a minute), `GET /life/lives`, plus `life` in `/people/<id>`, `/admin/players?game=life`, `/notices?game=life` and suggestions with `game = 'life'`. The four `life_*` tables are created automatically. Joining two accounts moves BACLife records to the kept one, and deleting an account deletes them.
- **Pictures:** the story uses the caller pictures (`img/callers/`), the lore art in `poly/sq/` (Vanilla Gorilla, Home 2, Hersheypark, the BAC videos, Timrek’s Lab, Mortimer’s House and the rest), Timrek (`img/timrek.png`) and the bagel pictures in `img/`. A missing picture just leaves the emoji.
- **Family-friendly on purpose:** no dating, no fighting people, and the callers only ever show up as friends being themselves. Kids in a life always pull through; lives end in old age or a sudden illness.

## BACemon (December 2026)

- **Pages:** `bacemon.html`, with its own files in `mon/`: `art.js`, `pix.js`, `tiles.js`, `decor.js`, `sprites.js`, `handsprites.js` (all the pixel art, drawn in code), `data.js` (BACemon, moves, items, classes), `battle.js` (the battle rules), `engine.js` (screen, text boxes, menus, input), `audio.js` (8-bit music, sound effects, voice clips, the radio; the MUSIC, RADIO and SOUND volumes, 0 to 20 each, are saved per device in localStorage `bacemon-audio`, not in a save file), `world.js` (maps, walking, field moves), `battlescene.js` (battles, including online ones), `menus.js`, `game.js` (title, save files), `story.js` (every map, everything that happens, the side quests and the QUESTS list), `changelog.js` (📰 What’s new, read by the hub for the "Updated" tag) and `net.js` (online). It reuses `poly/net.js` (logins) and `shared/social.js` (friends).
- **Save files:** up to three, in `localStorage` under `bacemon-save` (file 1, the key saves had before save files existed), `bacemon-save-2` and `bacemon-save-3`; `bacemon-slot` remembers the last one played. The title screen has CONTINUE, SAVE FILES (play or delete; deleting asks twice) and NEW GAME (picks an empty file first; replacing a full one asks twice).
- **Cloud saves:** when logged in, the file being played goes up to `POST /mon/save` (with its file number) at most once a minute while playing, and right away on a manual save. On start-up the page reads `GET /mon/home` (which lists the cloud files) and downloads any file that has more play time in the cloud (`GET /mon/slot?n=`). A different game, or a copy further behind than the cloud one, is refused with a 409 and the player picks which one to keep. Deleting a file deletes its cloud copy (`POST /mon/delete`); if that happens while logged out, it’s remembered and done at the next log in.
- **Leaderboards** (`GET /mon/board?kind=dex|complete|champ|ranked|golden|pvp`, public, cached for a minute) use each player’s best-ever numbers (table `mon_stats`). Saving can only raise them and deleting a save file never lowers them, so a record stays even after the file is gone (deleting the whole account removes it). The boards: BACedex caught (only real BACemon count), completion % (the Trainer Card number; the rules are `completion()` in `mon/data.js`, shared by the game and the Worker, and 100% needs a real Champion run), the play time when they first became Champion (only with all 8 badges and at least an hour of play), the best Ranked Ladder streak, Golden BACemon caught, and the online battle rating (after 3 battles). Ties go to whoever got there first.
- **The all-time BACedex:** every species ever seen, caught and caught golden in any save file, kept after a file is deleted. On the device it's localStorage `bacemon-everdex` (`M.ever()` / `M.everAdd()` in `mon/game.js`, filled by `M.seen`/`M.caught` and from every save file on the title screen). On the account it's `mon_stats.ever` (JSON lists `s`, `c`, `g`): each `POST /mon/save` adds the save's dex plus the device's list (`ever` in the body), `/mon/home` returns it (built from the saved files the first time), and merging accounts keeps both. Shown by BACEDEX on the title screen, and SELECT in the in-game BACedex. The AREA page lists gifts, prizes and special encounters from the `SPECIAL` table in `mon/menus.js` (add new ones there), plus evolutions and the wild.
- **🛠 Save viewer (admins):** `bacemon.html?view=PLAYER_ID` (`mon/adminview.js`, linked from the hub: 🛠 Activity → a player → "Open their BACemon saves"; `?view` alone lists players). It loads a player's cloud saves from `GET /admin/mon/saves?u=ID` (admins only; `&slot=N&since=UPDATED` answers `{same}` until that file has a newer save) and shows each file's team, PC, bag, Trainer Card and Nuzlocke / Soul Link run, plus their world where they last saved. It's read-only (`M.viewOnly`: no keys, no saving, no map scripts, no Soul Link talk, no play-time pings), and FOLLOW checks for a newer cloud save every 20 s (a player's game sends one at most every 15 s).
- **Lucky Bagels and the Arcade prize counter:** eating a Lucky Bagel sets `G.lucky` (the play time, `G.ms`, it runs out at: 30 minutes a bagel, 3 hours at most); battles pass `xpMul: 1.5` to `BATTLE.start` while it lasts, and the Nuzlocke level cap still applies after it. The BAC Arcade's prizes restock in real time after each purchase (`G.arcCd`: prize → when the next one is in), and the Plagiarizard can be bought once per save file (flag `arcPlag`).
- **Nuzlocke runs:** `mon/nuzlocke.js` (loaded after the other `mon/` files). A run is a save file with `G.nuz` = `{ v: 2, mode, rules: {nick, caps, noitems}, areas: {area: {id, got}}, grave: [...], deaths, marks: {b8, champ}, card, over, won }`, picked on NEW GAME → NUZLOCKE and locked after. The three main rules (one catch per area, fainted = gone, team wipe = run over) are always on: the code never reads a setting for them. Dupes don't count: a wild BACemon whose evolution line is already in your BACedex (`G.dex.caught`, gifts included; in a Soul Link, your partner's too) isn't the area's first encounter, so you keep looking (`M.nuzHave`); if nothing in a table you can reach right now is new (`M.nuzAnyLeft`: grass and caves always, the water with the Shark Onesie or a rod, fishing with a rod, cracked rocks with the Pickaxe), the area is settled as no catch, so a run never gets stuck. The rules you pick only ever make a run harder: there's no golden clause. There are no finish lines: every run goes for its own 100%, its page on the Trainer Card (`DATA.runCard` in `mon/data.js`, shared with the server): everything in the normal 100% but the BACedex, done while the run is going, minus what a run can't always do so it can never get stuck: the quests and discs that need particular BACemon caught, and the BACoffs Cup (level 30 or under) and the quest that needs its cup (`DATA.COMPLETE.runSkip`). `G.nuz.marks` keeps when the run reached 8 badges and the Champion (and how many were lost by then); `G.nuz.card` is what the page had when the run ended (won at 100%, or over: wipe, partner, quit, or END RUN on RUN). The hooks: `S.wild` asks `M.nuzWild` whether this is the area's one catch (an area is a map's name), `run()` calls `M.nuzEndWild` / `M.nuzAfter` (fainted BACemon go to the graveyard; only the first battle with Bagel, `rival1`, is free; his later battles, `rival2`–`rival5`, are ordinary trainer battles everywhere: a loss blacks out and the event waits for a rematch, and in a run he doesn't heal you after them) / `M.nuzWipe` (`M.nuzEnd`: the fallen come back, the save carries on as a normal game), the bag blocks revives and (with that rule) every item but balls in battle, the battle engine stops EXP at `st.cap` (`M.nuzCap`: the next leader's strongest BACemon: 13, 21, 27, 32, 37, 43, 48, 56, then 65 for the Elite Four and Champion, then 78 for the post-game), and `M.nuzCheck` (on every save, and every second when you're free) keeps the marks and ends the run at 100%. A lost run shows GAME OVER (`M.nuzGameOver`): right after your own wipe, or the moment a Soul Link partner's run ends (a battle in progress steps aside: `M.nuzOverNow`); TRY AGAIN, NEW RULES and TITLE SCREEN write localStorage `bacemon-next` and reload the page, and `title()` in `mon/game.js` starts the new run in that save file (after the rules screen for NEW RULES), so nothing that was going on can get in the way. With the nicknames rule, catches and the first pick are named on the spot and gifts (`M.addMon`) are asked for a name as soon as you're free. On the server, `mon_nuz` has a row per run, kept up to date from cloud saves while the run goes (`runOf` checks it against the rest of the save; the % only goes up); `/mon/board?kind=nuz|nuzfast` (best run, fastest Champion) and the stamps `m_nuz`, `m_nuzchamp`, `m_nuzclean`, `m_nuzhard`, `m_nuz100` read it, counting Soul Link runs too (BACopoly titles: Nuzlocker, Hardcore, Nuzlocke Legend).
- **Soul Link runs:** `mon/soullink.js` (after `mon/nuzlocke.js`). Two friends each play a Nuzlocke save (`G.nuz.mode = "soul"`, `G.nuz.link = { id, with, name, side, theirs }`) linked by a row in `mon_links` (state: each side's area catches, first pick, badges, Champion, the run page's steps / filled / full and its parts, badges, look and losses, won/over, plus the shared list of dead areas). Endpoints: `GET /mon/link/list`, `POST /mon/link/new {friend, rules, retry}` (friends only, 3 going at once; `retry` is TRY AGAIN after a run ended: it joins the friend's new invite if they sent one first, or returns the one you already sent, so there are never two invites waiting on each other), `/mon/link/accept`, `/mon/link/cancel` (say no, or end a run for both), `GET /mon/link/get`, `POST /mon/link/act {kind: area|starter|meet|name|dead|prog|won|over}` (written with a `rev` check so the two games can't overwrite each other). An area's value is a species, `-` (missed: knocked out, ran or got away; it goes on the dead list, so the partner's catch there falls even if it was caught first) or `=` (no catch, nobody's fault: the partner missed there first, or the only one there is one the partner has). `names` keeps each side's nicknames (cleaned to plain letters, 12 at most). Partners can't own the same BACemon, counting a whole evolution line as one (`DATA.familyOf`; the server refuses a second one; a first pick is claimed before it's given), and `meet` claims a wild one the moment it appears, so if both meet one at once it's whoever met theirs first (a claim lasts 5 minutes or until that area is settled). The game keeps what the partner must hear about (catches, names, deaths, the end) in `G.nuz.link.out` and sends it until the server has it; if the server says the partner got there first, yours goes free and the area reopens (or, for a one-of-a-kind encounter, has no catch). Each side's whole BACedex goes to the server with its progress (`prog` → `dex`), so a partner's gifts count too (the server's check includes it). After one that doesn't count you keep looking, unless nothing you can reach in that place is new to either of you (then the area has no catch). The two games stay in sync through a long wait, `GET /mon/link/wait?id=&rev=&t=14`: the Worker holds it open (checking the row's `rev` about once a second, at most 15 s) and answers the moment anything in the run changes, so news gets across in a second or two with one request every ~15 s while nothing happens (`/mon/link/get` is the one-off check; every Soul Link request gives up after a while, and the game says so if it can't reach the server for 20 s; with an old Worker that has no long wait it checks every few seconds instead). The two BACemon in a pair share one name: `st.pn` (area → `{n, by, at}`) is the first name either player gave it, and the server writes it into both sides' `names`; a later name for that pair takes the pair's name instead, and each game renames its own BACemon to match (runs from before shared names: a pair where only one was named shares that name). It keeps what it last heard in `G.nuz.link.theirs` (and what it has already told you about in `G.nuz.link.seen`, for the heads-ups when the partner catches, names or loses one); a death on one side kills the BACemon caught in the same area on the other (`m.nuzArea`), right away in the middle of a battle too (`M.nuzSoulFallNow` makes the battle menus step aside, then `M.nuzSoulMidBattle` plays the fall), and a wipe or END LINK ends both runs. Teams match (`teamFix` in `mon/soullink.js`, run whenever you're free and before every battle): only pairs (both halves caught and alive) can be on a team; `st.team` on the server lists the pairs on both teams (6 at most, acts `team {area, on}` and `teaminit {init}` the first time; a pair that falls comes off). The PC asks the server before taking a pair out (`M.nuzSoulJoin`) and tells it when one goes in (`M.nuzSoulLeave`; your last pair stays); the other game follows the next time it's free, never in a battle and without healing, so nobody can heal anyone from afar. Gifts (no `m.nuzArea`) go straight to the PC and a catch waits there until its partner is caught (`m._joinTeam` marks a pair that's about to go on the team). If you have no pair left and nothing waiting for one, the run is over. Releasing a linked BACemon sends `dead {why: "release"}`, so its partner goes too (or, if your partner hasn't caught there yet, there's no catch for them there). The GRAVEYARD (RUN → GRAVEYARD, `M.nuzGraveyard` in `mon/nuzlocke.js`) shows `G.nuz.grave` as headstones; in a Soul Link each cell is a pair (matched by the area each was caught in), with the partner's fallen from `act grave` (sent whenever someone falls and once more when the run ends; the server takes it even after a run is over, 120 at most). TRY AGAIN on RUN (`M.nuzTryAgain`, also offered when a run ends) deletes that save file and starts a new game there with the same rules (`M.restartRun`); in a Soul Link it goes through `M.nuzSoulRetry`, and a partner whose run is over hears when the other one has pressed it. In step: you can't take a new step while your partner is behind: a new area's catch, or a battle that can fill a new row of the run page's badges, Champion and post-game (`M.nuzGate`; the Old Call's Hosts say their row with `row:`). Discs and side quests never make anyone wait, and catching up is always allowed. The % is the two cards averaged (`DATA.soulPct`), you can see your partner's Trainer Card, and it's won together, once both cards are full. Boards `/mon/board?kind=soul|soulfast` (the shared %); stamps `m_soul`, `m_soulchamp`, `m_soul100` (BACopoly titles: Soul Bound, Unbreakable).
- **Online battles:** players open a battle (anyone can join) or challenge a friend from the ⚔️ window, the Link Mod in any BAC Center, or ONLINE on the menu. Teams come from the players’ cloud saves (the file being played), and every BACemon above level 50 battles at level 50. The Worker plays every turn itself with `server/src/mon/battle.js` and `server/src/mon/data.js`, which **must stay identical copies of `mon/battle.js` and `mon/data.js`** (copy them after every edit, like the BACopoly and BACLife engines). Each player gets 90 seconds per move; if time runs out the game picks a move for them, and three in a row is a forfeit. Records and an Elo-style rating are kept in `mon_pvp`. Routes: `GET /mon/pvp/list`, `POST /mon/pvp/new`, `/mon/pvp/join`, `/mon/pvp/cancel`, `GET /mon/pvp/get`, `POST /mon/pvp/act`. No trading (yet).
- **Routes and tables:** plus `mon` in `/people/<id>`, `/admin/players?game=mon`, `/notices?game=mon` and suggestions with `game = 'mon'`. The `mon_*` tables (`mon_slots`, `mon_stats`, `mon_seen`, `mon_battles`, `mon_pvp`) are created automatically. Joining two accounts keeps, for each file, the copy with more play time; deleting an account deletes its BACemon saves and battles.
- **No spoilers:** keep the hub card, changelog entries and commit messages vague about the story.

## BACopoly 1.9: no round limit by default, mortgage for auctions

- **Defaults:** `DEFAULTS.len` is `"classic"` (no round limit, with the 150-round hard stop) in `poly/engine.js` (and its copy `server/src/polyengine.js`). The menu's 🎲 Standard preset is now that game; the old 40-round game is the ⏱️ 40 rounds preset. Rules a player's browser remembered from before keep everything except the old default length, which becomes the new one once (`upgradeCfg` in `poly/menu.js`).
- **`aucMort`** (a house rule, on by default): the player whose turn it is to bid (open auctions) or who hasn't bid yet (sealed bids) may sell upgrades and mortgage (`raiseOK`), and what someone could raise counts toward whether they can take part (`aucCan`). Bids still have to be cash in hand. Games started before the rule have no `aucMort` and keep the old way. Regular and Committed bots mortgage other things only to win the last property of their own set (`botFinish`, `botAucRaise`).
- Two cards were added at the END of the decks (games send card numbers): a wild BACemon in Chance, Mortimer’s Aide in the other deck.

## The BAC Stamp Book, daily golden bagels and BAC News (December 2026)

- **Files:** `shared/stampdata.js` (every stamp: look, rules, the cross-game unlocks; IDENTICAL copy in `server/src/stampdata.js`), `shared/stamps.js` + `shared/stamps.css` (the book, the stamp-down animation, the bagel tracker, the news ticker; loaded by all five pages), `server/src/stamps.js` (routes and tables), `js/cross.js` (Keep the Call Alive), `mon/cross.js` (BACemon), `img/visitors/` (the BACemon that wander through Keep the Call Alive, drawn by BACemon's own art code).
- **Stamps are worked out on the server** from what each game already records (KtCA cloud save, cards, arcade, gifts, friends; BACopoly `poly_prof`; BACLife `life_stats`; BACemon `mon_stats`/`mon_pvp`; the bagel tables), every time a page asks for `GET /stamps`. So old progress counts and nothing can be claimed by hand, except the two harmless stamps in `CLAIMABLE` (opening the book, spotting the KtCA visitor). Only ever ADD stamps: their ids are saved (table `stamps`).
- **The daily golden bagel** (one per game per New York day): `POST /stamps/bagel {game}`. Tables `bagels` (one row per find) and `bagel_prof` (totals and the Bagel Day streak). KtCA: the day's first golden bagel wears a stamp. BACopoly: grabbing a gold or blessed bagel off the board. BACLife: a bagel rolls in after 2 to 6 age-ups (outside the life itself, so lives still replay the same on the server). BACemon: a spot in a town you've visited (`SPOTS` in `mon/cross.js`), remembered per save file in `G.gbDay`; it isn't an item and doesn't count toward the completion %.
- **Cross-game cosmetics** (`CROSS`): a BACemon badge unlocks BACemon dice in BACopoly (checked by the server when equipping), a BACopoly win unlocks a sticker on the BACemon Trainer Card, and a KtCA boss win unlocks a headset next to your name in BACLife. Nothing changes how any game plays.
- **BAC News:** table `news`, written by hooks in each game's server code (`stampKtcaSave`, `stampMonStats`, `stampLifeDone`, `stampPolyWin`, `stampPolyLevel`) from fixed sentences only, shown with leaderboard names of visible players (`GET /stamps/news`, cached a minute). It never says anything about the daily mayor. `GET /stamps/live` feeds BACemon's arcade cabinet, BACopoly table and BACLife TV.
- Account merges move stamps, bagels and news to the kept account; deleting an account deletes them.
- **Follow-up (75 stamps):** no secret stamps (every stamp shows from the start). `CROSS` in stampdata.js lists every unlock (a stamp can unlock several; nothing is unlocked BY a BACLife stamp); unlocks come from the stamps you hold, so they never go away. Players can switch the non-BACopoly ones off in the book's 🎁 Unlocks page (`BACStamps.xOn(key)`; BACopoly's are equipped in its shop).
- **🏆 Stamp leaderboard:** `GET /stamps/top` (public, cached 60 s; your place too when logged in). Only players who show on leaderboards are listed. A tie goes to whoever reached the count first.
- **🛠 Admin news:** admins (`ADMIN_IDS`) get a 🛠 News tab in the Stamp Book (also from each game's 🛠 Admin panel, and the 🛠 on the hub's BAC News label). It lists every headline with who/when and whether it's in the feed (or why not). Hide/Unhide sets `news.hidden` (`POST /stamps/admin/hide`); a hidden headline leaves the feed within a minute and doesn't count for the Front Page stamp. The `hidden` column is added automatically.
- **Stamp %s and profiles:** `GET /stamps/stats` (public, cached 5 min) counts, for each stamp, how many leaderboard players have it, out of the leaderboard players who have any stamp (= everyone who has opened a BAC game logged in since the Stamp Book came out). `GET /stamps/who?id=` lists who has one (first to stamp it first). BAC profiles (`/people/:id`, shared/social.js) include `stamps` (which ones and when, gold/holo, stamp leaderboard place); the revamped profile shows their rarest stamps and the whole book.
- **Phones and the Home Screen app (every page):** `shared/app.js`, loaded in each page's `<head>`. It adds the class `bac-app` to `<html>` when the page runs as a Home Screen app (no browser around it: no Back button, address bar or reload) and `bac-ios` on iPhones and iPads, and it makes the phone's Back button (Android, and browsers) close the window on top instead of leaving the page. Each game lists its windows with `BACApp.layer({ el, close, z })` or `BACApp.layers([[selector, close button], ...])` (Keep the Call Alive in `js/settings.js`, BACopoly at the end of `poly/menu.js`, BACLife at the end of `life/game.js`, BACemon at the end of `mon/net.js`); the Stamp Book, Friends and Player activity are built in. A window that has to be answered (a story choice, a save conflict) just stays open, a minigame run in progress is never ended by Back, and in a BACopoly game Back has to be pressed twice. Every window keeps its ✕ (or header) at the top while it scrolls, and everything is padded clear of the notch and the home bar (`env(safe-area-inset-*)`).
- **Custom scrollbars (every page):** `shared/scroll.js` + `shared/scroll.css`. Each page calls `BACScroll.auto("selectors")` (in its HTML, before stampdata.js) with the boxes that scroll; the page itself gets one too. Bars are always visible when there's something to scroll (phones included), can be dragged, and hide when something covers their box. A box only gets a bar if its CSS makes it scroll. New scrolling boxes: add their selector to that page's `BACScroll.auto(...)`.
- **BACopoly "Mortgage to buy or bid"** (the `aucMort` rule): also lets the player who landed on something they can't afford sell upgrades/mortgage to buy it (engine `buyRaise`).

## BACopoly 2.1: how often, items explained, keys and timeouts

- **How often:** `mini` (minigames every N rounds) can be 3, 5, 8, 10 or 15. Chaos has a new rule `chaosEvery` (2, 3, 5 or 10): with `chaos: 1` it fires on rounds N+1, 2N+1… (never the first round). `chaos: 2` is still every round, and a game from 2.0 (no `chaosEvery`) keeps the old "sometimes" (about 2 rounds in 5). The rules screen shows both as a row of buttons under the words (`chaosmode` in `poly/menu.js` sets the two rules at once). New preset 🎈 Chill party (minigames every 10, chaos every 5, items).
- **Items:** the bar above 🎲 Roll lists every item you hold (the ones that work by themselves too) with a line on how items work; tapping one opens what it does and a Use it button (`itemInfo` in `poly/game.js`). A player's window lists their items. The first item you ever get shows a tip once (`bacopoly-itemtip`).
- **Keys (on a computer):** Space or Enter rolls, takes a step while you walk your piece (hold to keep going), and ends your turn, as long as no window or minigame is open and nothing is being typed. A focused button in the action bar keeps its own Enter.
- **Locker:** every cosmetic says how you get it (level, achievement, stamp, or the shop price), the ones you have too.
- **Inactive games time out:** a live online game ends with no winner once no person has made a move for an hour (`LIVE_END`; `meta.hu` is when someone last moved, took a seat, came back or chatted; bots and autopilot don't count). It ends through `POLY.abandon(state, "idle")`, so pages play a proper end and say it timed out; nothing counts from it and it leaves My games. Checked when anyone looks at the game, by the bots' timer, and in the tidy-up on `/poly/home`. A lobby goes after 2 hours with nothing happening (`LOBBY_IDLE`), but a page sitting in the lobby keeps it alive (`LOBBY_BUMP`). Everybody leaving also ends a game through `POLY.abandon(state, "left")` now.
- **The BAC jar:** its square shows just the amount (no emoji).

## BetterBAC: the Discord plugin that tracks the BAC call (January 2027)
An optional BetterDiscord plugin. It reads what the Discord app already has about the BAC group chat and reports it to the
Worker. It never sends anything to Discord by itself. The only things that act in Discord are two buttons you click in its tab
(Open the GC, Join the call), and they do exactly what Discord's own buttons do.

Files:
- `betterbac/BetterBAC.plugin.js` is the plugin. It's one file and made to be edited: the settings are at the top (CONFIG and
  FEATURES), then the numbered parts. `GC` and `FIRST_CALL` are the group chat and the big call's "started a call" message.
- `server/src/betterbac.js` is the server side (routes under `/bb/`, tables named `bb_*`, made automatically).
- `shared/activity.js` holds your admin tools: hub → 🛠 Activity → 🔌 BetterBAC.
- `shared/callclock.js`, `tracker.html` and the hub bar use the same exact start (Jan 1, 2026, 12:00:00.226 AM, from the message
  id) and the same call-day gradients as Keep the Call Alive (`LOGO_COLORS`; a new one every 100 days).

Installing (for anyone): BetterDiscord only works on the old Discord desktop app, not Discord's new Phoenix app (switch back in
Discord's settings). Install BetterDiscord from betterdiscord.app, then Settings → Plugins → Open Plugins Folder, drop
`BetterBAC.plugin.js` in and turn it on. Phones and Chromebooks can't run it, but they still get counted.

Shipping an update: change the plugin, raise `@version` at the top (0.1.0 → 0.1.1), commit and push to main. Every install checks
`raw.githubusercontent.com/stumberrr/bac/main/betterbac/BetterBAC.plugin.js` when Discord starts and every hour after. It shows a
"BetterBAC X is available" bar with an Update button, or installs by itself if that person turned on "Install updates without asking".

How the counting works:
- Each install reports every 75 seconds during a call (5 minutes otherwise), plus a few seconds after someone joins or leaves.
  It reports even when that person is only in Discord and not in the call, so one install being open covers everyone, phones included.
- The server counts call time at most once a minute, splits it by New York day (and the 12-6 AM part), and keeps sessions. If
  nobody with BetterBAC had Discord open for over 6 minutes, that gap isn't counted (the tracked days show how long someone was watching).
- Muted and deafened time count like any other time. Times are kept in milliseconds, and nothing ever rounds up.
- Messages: only ids and senders, counted once even when several installs report them; deleted ones come off.
- The call ending: Discord's own end time (the call message changes when a call ends) wins. Without it, two different installs
  that had seen the call both have to stop seeing it. If it shows up again, it never ended. A new call gets followed by itself,
  with its own milestones.
- Installs linked to a BAC account win over unlinked ones for call time while one is around (linking comes in a later update).

Your admin tools (hub → 🛠 Activity → 🔌 BetterBAC, needs your admin login):
- Who has BetterBAC and whether they used it in the last 2 days (no exact times), and their version.
- Messages from before BetterBAC: one line per person, Discord user ID then their count from Discord search (from: @them in the GC).
  Look it up right before saving; only messages after the save are added. 🔒 Lock for good hides the box forever (everyone new
  starts at 0; merges still add up). To undo a lock, delete the `lock` row from `bb_state` in the D1 console.
- Merge accounts (old ID → new ID), with Undo.
- Milestones, hiding feed items, blocking an install and fixing the call's end time have routes already (`/bb/admin/ms`, `/feed`,
  `/block`, `/call`); their buttons come with the Back And Committed tab's admin part.

Free plan use: with about 10 installs open, roughly 15k requests and 35k D1 row writes a day (limits: 100k each). The leaderboards
are built at most once a minute and saved in `bb_state` (the Cache API doesn't work on workers.dev).

Can't be tested outside real Discord: whether Discord lists who's in a group chat call when you're not in it. BetterBAC's settings
have a diagnostics box ("People BetterBAC sees in it") to check that.

### BetterBAC 0.2 (January 2027): the full Back And Committed tab, linking, admin tools in Discord
- The tab is `StatsUI` in the plugin (section 8): the clock, in the call now, today, leaderboards (hours:minutes:seconds that keep
  counting for whoever's in the call), the year (a square per day; click one for who was in), hall of fame, milestones, activity,
  profiles (badges, predictions, every day, longest sessions, Copy card, Compare) and links. Badges are the `BADGES` list at the
  top of section 8. StatsUI only talks to the server through `env.api`, so the website can show the same page.
- New routes: `GET /bb/day?day=YYYY-MM-DD` (one day for everyone), `/bb/link/start|info|confirm|remove` (linking).
- Linking: the tab's Settings → You → Link BAC account opens `link.html#CODE` on the site; confirming there (logged in) links that install.
  A BAC account that has a Discord linked can only link installs of that same Discord account.
- Admin tools in Discord: a linked install is an admin if its BAC account is in ADMIN_IDS, or if its Discord account is in
  `BB_ADMINS` (server/src/betterbac.js, 838770130129256489) and the BAC account it's linked to has that same Discord. The tab's
  Admin part has: who has it (block/unblock), old message counts + lock, merge/undo, milestones (add/edit/remove), the call's end,
  leaving someone out, everyone's user IDs, and Hide on activity items. The hub's 🛠 Activity → 🔌 BetterBAC still works too.

### BetterBAC 0.2.1 and 0.2.2 (January 2027): timers
- Discord's own call timer is found by what it says (like `8761:05:09`), however Discord builds it (split digits, redrawn every
  second, outside the link in the DM row, odd colons). Where it shows up it stays, and BetterBAC's timer only fills the spots where
  Discord has none. Each spot is watched with a MutationObserver, so ours steps aside or fills in before the screen updates.
- Settings → **Copy timer info** copies what the four spots look like (no messages, no pictures) if a timer ever looks wrong.
- "Install updates without asking" is on by default (0.2.1 turned it on for everyone once; `settingsV` in the plugin's data).

### BetterBAC 0.3 (January 2027): achievements, history, suggestions, the ring screen, the profile badge
- **Leaderboards:** call time and messages for today, this week (since Sunday), this month (since the 1st) and all time, with
  everyone-together totals (`lb.month`, `lb.monthMsgs`, `tot` in `/bb/stats`).
- **Achievements** are the `BADGES` list (with a goal each, for "how far along"). No "how many people have it" numbers on purpose.
  Clicking any badge or achievement shows what it takes and who has it.
- **History** (replaces "the year"): Day / Week / Month / Year from January 1, 2027 (`HIST_START` in StatsUI). Stretches of days
  come from `GET /bb/range?from=&to=` (a year at most, rate limited).
- **Suggestions** from the tab go in the same `suggestions` table as the games' (game `bb`, contact `discord:<id>`). They show in
  every game's admin list (labeled BetterBAC) and in the tab's Admin part; replies from either show up in BetterBAC
  (`/bb/suggest`, `/bb/suggest/mine`, `/bb/admin/suggestions|reply|suggest-hide`).
- **Ring screen and ringtones:** when the BAC call rings you (and you're not in it). Ringtones are made in code (`RINGTONES`) or
  your own sound files (kept in a separate BetterDiscord data file, "BetterBAC ringtones"). One for everyone, one per person.
  While BetterBAC's plays, Discord's looping ring plays muted (a wrapper around `HTMLMediaElement.play` that only mutes).
- **Who rang you:** when you ring people in the BAC call, BetterBAC watches Discord's own `ring` call (BdApi.Patcher.before: it
  only looks) and tells the server (`POST /bb/ring`, kept 5 minutes). The other person's BetterBAC asks (`GET /bb/ring`).
  Discord doesn't say who rang you in a GC, so this only works when the ringer has BetterBAC. Untested in real Discord: whether
  Discord's ring module is found (`ring` + `stopRinging`). If it isn't, the ring screen just says "The BAC call is ringing you".
- **Active BetterBAC User** = used it in the past 7 days (`p` in `/bb/stats`). A badge in Discord profiles (a copy of Discord's own
  badge, next to theirs; after the name if they have none) and a dot next to names in the GC. Both open `Tab.profile(uid)`: just
  their BetterBAC profile, on top.
- **BAC account on profiles:** `/bb/person` has `bac: {name, avatar}` when someone linked and their BAC account is public.
- **The BetterBAC stamp** (`bac_betterbac`, `extra: 1` so it isn't needed for the all-stamps one): given on linking, and by the
  stamp book's own check (`x.bb`: a linked, unblocked install) for anyone linked before it existed.

### BetterBAC 0.3.1 and the website (January 2027)
- The tab item opens a page **beside the DM list** (in the same area as Friends / Nitro Home: `Tab.openSide`, placed in the
  sidebar's next sibling). Going anywhere else in Discord closes it. The timers still open the popup (`Tab.open`).
- Badges have a color per kind (`f-h`, `f-m`, ...). A profile's numbers open that leaderboard, scrolled to them (`goBoard`).
- **Ringtones:** "BAC sounds" come from `betterbac/ringtones.json` (id, name, file on the site). Add a sound (like a Mortimer
  line): put the mp3 in the repo (betterbac/ringtones/ is a good place) and add a line there. No plugin update needed. Sound
  files (those and your own) play through Web Audio, fetched with BetterDiscord's fetch.
- The Active BetterBAC User badge goes before Discord's "+1", and into Discord's "their badges" list too.
- **The website:** `shared/callclock.js` asks `/bb/status` every minute (`BACCall.state()`): if the call ended, the clock stops
  there; if a new call started, it counts that one; and it says when someone last checked. The hub bar and tracker use it.
  The tracker loads the plugin file and shows its page (StatsUI) without its clock and milestones (`noHero`, `noMs`).
  Logged in with a Discord-linked BAC account, `/me` gives your Discord id, so your row and achievements are yours.
- **BAC News** gets BetterBAC headlines from `bb_feed` (records, milestones, 100+ hours, 30+ day streaks, 5,000+ messages, a new
  call, the call ending), merged in `/stamps/news` (`bbNews` in server/src/stamps.js). Message marks are new feed items ("msgs").
- Fixed: the tracker threw an error on load within a day of a milestone (the party ran before the fireworks existed), which
  also broke its Celebrate button.

### BetterBAC 0.3.2 (January 2027)
- **Sessions:** someone missing from a report and back within 6 minutes (a blip, a reconnect) continues the same session, and the
  time in between counts (the server reopens their last session instead of starting a new one). Longest session was short before.
- **At this pace** is per day of the time BetterBAC has actually been seeing someone (2 weeks at most), and skips anything more
  than 5 years away.
- **Catch-up:** when Discord loads the GC's messages (someone opens it), messages from the last 6 hours that came in before this
  BetterBAC started are counted (the server skips ones it has). The call's exact end time is read from the call message too.
- **Admin:** the Admin part says whether someone else's BetterBAC is running right now (`/bb/admin/live`: just a count, no names
  or history), and which versions people use (old ones marked).
- **BAC News:** who had the most messages each of the last 3 days (25+ messages). Not time: lots of people tie at 24 hours.
- The tab item is placed the moment Discord draws the DM list (in the page watcher), so it doesn't pop in a second later.
- The download page asks for the plugin file with a cache-buster, so it always shows (and downloads) the newest version.

### BetterBAC 0.5.4 (January 2027)
- **Talking (the Yapper leaderboards):** Leaderboards → Talking, for today, this week, this month and all time, and a Talking
  box on profiles. It's time actually talking: Discord's speaking light (the green ring), from `SPEAKING` events, voice and
  priority speaker only (a stream's sound doesn't count). BetterBAC only sees it while you're in the BAC call, and sends
  each person's talking since the last report with the report (`talk`; `{}` keeps its turn while nobody talks).
  - Server: one BetterBAC at a time counts it (the one that sent it last, in `bb_state` `talk` with everyone's all-time
    totals); another takes over once that one has been quiet for 3 minutes, so two people with BetterBAC in the call don't
    count it twice. Each report adds at most the time since that BetterBAC's last one (90 seconds for a first). Each day is
    one row in `bb_talkday` (`{uid: ms}`, made by itself). `/bb/stats` has `talk: {day, week, month, all}` and
    `/bb/person` has `talk`. People who opted out aren't counted.
- **Call buddies** on profiles: the people you've spent the most time in the call with, both unmuted and undeafened (the
  top 8). Counted in each call-time count (at most once a minute) for everyone who was in the call at both ends of the
  stretch and unmuted and undeafened at both ends, in `bb_state` `pairs` (`{"uidA|uidB": ms}`), and given by `/bb/person`
  as `buddies` (old merged accounts added in; people who opted out left out). Both start from 0 with this version.
- privacy.html says so.
- "In the call now" says the total too ("11 people in the call · 4 deafened · 2 muted").
- **Suggestion replies** (Settings → Alerts and reminders, on): a card when an admin answers a suggestion you sent from
  BetterBAC (added, fixed, seen, declined, or their own words), with See it (the Suggestions page). Admins also get a card
  for each new suggestion, BetterBAC's and the games' (`POST /bb/admin/sugnew`: the newest 20). Checked 20 seconds after
  Discord starts and every 10 minutes; the first check only remembers what's there (`sugSeen`, `sugAdminSeen`).

### BetterBAC 0.5.5 (live leaderboards)
- The leaderboards and Records move while they're open: call time and longest session tick, and messages and talking add what
  this install saw after the server last counted. The stats now include `msgMax` (the newest counted message) and `talk.at`.
  Records show a new "most people at once" or "most messages in one day" right away, and today counts toward the most active
  day, week and month as it goes.
- Soundboard sounds don't count as talking: after a `VOICE_CHANNEL_EFFECT_SEND` with a sound, that person's ring is ignored for 6 seconds.
- Suggestion reply cards come within about a minute: every report answer has `sug` (the newest reply to your suggestions, and
  for admins the newest suggestion), and BetterBAC only asks for the list when it changes. Report answers also have `t`, the server's clock.

### BetterBAC 0.5.6 and 0.5.7
- 0.5.6 fixes 0.5.5's leaderboards not loading (and everything drawn after them: achievements, history, records).
- 0.5.7: **Longest speech** leaderboard: each person's longest stretch of talking where every pause is under 2 seconds
  (sent as `speech` with reports, kept as `best` in `bb_state` `talk`; only the install counting talking is taken).
  A ring that stays on for 30 seconds straight is noise (white noise, music, a fan): past 30 seconds it isn't talking
  either, and that speech doesn't count. Soundboard rings never count. The stats also have `lb.days` (days in the call)
  and `duos` (the pairs with the most time together) for the next update.

### BetterBAC 0.5.8
- **Leaderboard passes** (Settings → Alerts and reminders, on): a card when someone passes you on an all-time leaderboard
  (call time, messages, talking, longest speech, longest session, streaks), or you pass someone. **Top 3 changes** (on): a card
  for everyone when the top 3 of one of those changes (not when it's about you: the pass card says it). Checked every
  2 minutes from the stats; the first look only remembers; the same two people swapping back and forth: once per 30 minutes.
- Longest speech moves live: a speech going on right now (or one that just ended) shows before the server has it.
- Right after Discord starts, a starred person who's already in the call shows as "is in the BAC call", not "joined".

### BetterBAC 0.5.9
- **Temp mute** (Settings → Temp mute, on): right-click anyone → Temp mute → 10 minutes, 1 hour, Rest of the day (your
  midnight) or Custom (minutes, hours or days, up to 30 days). It's Discord's own "Mute" (just for you: `toggleLocalMute`),
  and BetterBAC unmutes them when the time's up, even after a restart (`tempMutes` in its saved data). While it's on, the
  menu says Temp muted, with "Unmute now" and the time left.

### BetterBAC 0.6.0
- Numbers going up right now glow green and pulse: call times of people in the call (leaderboards, profiles), a longest
  session that's still going, talking while someone's ring is on, a longest speech being beaten, and a new message (4 seconds).

### BetterBAC 0.6.1 and 0.6.2
- Suggestion reply sounds (on): "we did it" or "Stumberr approved" (50/50) when your suggestion is added or fixed,
  "that is just so funny" when it's declined (BACopoly's and KTCA's clips, from the site).
- Leaderboard passes now use the live leaderboards (every 5 seconds, every leaderboard and period): a card when you pass
  someone or someone passes you, at any spot, with a good sound up (BACopoly's "hooray") and a bad one down ("ohhh");
  and for everyone in the GC, a card when two people in a top 10 switch places. At most 4 cards a minute (yours first),
  the same two people on the same leaderboard once per 15 minutes, nothing on the first look or when a new day starts.
- Longest speech fixes: speeches are taken from every BetterBAC in the call (before, only from the one counting talking,
  which could be an older version that doesn't send them); a newer BetterBAC takes over counting talking from an older
  one, and one that hears everyone from one with someone temp muted (`lm`); the noise rule is a ring on for 90 seconds
  straight (30 was catching real talking and push-to-talk); the glow only shows while a number is going up.

### BetterBAC 0.6.3
- Two new leaderboards: **Days in the call** (`lb.days`, from each person's day count) and **Best duos** (`duos`: the
  pairs with the most time in the call together, both unmuted and undeafened; counting up live while both are).
- A **Call buddies** page in the BAC tab: the top 15 duos, and anyone's call buddies (pick a person) with the share of
  their call time and who's in the call with them right now.

### BetterBAC 0.6.4
- Longest speech is saved for real: each person's best is its own row in `bb_speech` (new table, made by the deploy),
  written with "only if longer", from every BetterBAC in the call, so reports landing together can't undo each other.
  Speeches still going are sent too (not while the ring's been on 20 seconds straight, and only with about a pause
  every 20 seconds), so reloading Discord doesn't lose them; a new best is sent right away instead of at the next report.
- Pass alerts include Best duos ("E & F passed you and X on Best duos", and top 10 switches for everyone).

### BetterBAC 0.6.5 and 0.6.6
- **Screen sharing** and **Camera** leaderboards (`lb.stream`, `lb.cam`, counted from `md` in reports: 1 sharing,
  2 camera, 4 the camera's picture hasn't changed for a minute). A frozen, covered or still camera doesn't count: an install
  that has the camera on screen in the call compares 16x9 thumbnails every 10 seconds (nothing leaves the computer).
- The Longest speech board shows "Your speech right now" while you talk.
- Temp mute is easier to find: a Temp mute picker on everyone's profile in the BAC tab, and a hint under who's in the call.
- 0.6.6, longest speech after a reload: today's speeches are kept through a reload (and sent again), a speech beating a
  best is sent every 10 seconds or so, and the stats add any new best straight away (`speechAt` in `bb_state`: the stats
  are rebuilt once a minute, but a newer best from `bb_speech` is added to them when they're sent).

### BetterBAC 0.6.7
- Longest speech keeps counting live (green) for as long as the speech goes on: the noise rule is now a ring on for
  5 minutes straight (90 seconds cut off real long speeches, so they stopped showing while still going). Speeches still
  going are sent while the ring hasn't been on a minute straight, with a pause about every 30 seconds.
- The profile card (Copy card on a profile) already existed; BAC TV refreshes its leaderboards every minute (live.html).

### BetterBAC 0.6.8
- Leaderboard pass sounds for everyone's cards too: "hey look" (BACopoly) when two others in a top 10 switch places
  (your own moves still play "hooray" up and "ohhh" down, and win when both happen; one sound per 15 seconds at most).

### BetterBAC 0.6.9
- **Daily trivia**, tucked at the bottom of the Overview (closed until you open it): one question a day made from the
  call's own numbers (the same for everyone: seeded by the New York date), four choices, "Stumberr approved" when right,
  and your score and streak (kept in BetterBAC's own saved data: `trivia`, `triviaStats`).
- Profiles list every leaderboard placement (each period for call time, messages and talking; best duo); click one to go there.

### BetterBAC 0.7.0
- **Polls** (a Polls page in the BAC tab): anyone in the GC asks a question with 2 to 4 choices, open for 1 hour to 3 days
  (3 polls a day each); everyone in the GC votes once (and can change it while it's open); results show after you vote or
  when it ends. Whoever asked it, or an admin, can remove it. New tables `bb_polls` and `bb_votes` (made by the deploy);
  routes `GET /bb/polls`, `POST /bb/polls/new`, `/bb/polls/vote`, `/bb/polls/remove` (BetterBAC key, GC members).
- **New polls** (Settings → Alerts and reminders, on): a card when someone posts one (the report answer's `sug.poll`).

### BetterBAC 0.7.1 (health and errors)
- **Anonymous error counts**: errors inside BetterBAC are counted (a short message and where, with Discord ids blanked)
  and sent with reports as `errs`; the server keeps today's counts by version (`errs` in `bb_state`). One part failing
  no longer stops the others (each spot is placed on its own, and the every-second tick catches its own errors).
- **Health**: once an hour, a report says which parts couldn't find what they need in Discord (`health`: Discord's
  modules BetterBAC uses, right-click menus, the top bar button), kept for 2 days per install (`health` in `bb_state`).
- Admins: a **Health** card at the top of the Admin page (`POST /bb/admin/health`), and a **BetterBAC alarm** card in
  Discord when a part isn't working on 2 or more installs, or an error happens 20 or more times in a day.

### BetterBAC 0.7.2 (polls, more)
- Poll types: **Choices** (2 to 6) or **Written answers** (everyone writes their own, up to 200 characters, changeable
  while it's open; new table `bb_answers`, route `POST /bb/polls/answer`; a written poll's `opts` is `{"kind":"text"}`).
- Results show **who chose what** (faces under each choice) and **who wrote what**, once you've answered or it's ended;
  "Asked by" shows who posted it. Any length of time from 5 minutes to 7 days (`minutes` when posting).
- A little red number on Polls in the BAC tab, and on the Back And Committed item in the DM list: open polls you haven't
  answered (the report answer's `sug.polls`).

### BetterBAC 0.7.3
- **Progress badges** (top of Achievements, and on every profile): six badges that level up through tiers and colors
  (Bronze, Silver, Gold, Platinum, Emerald, Ruby, Amethyst, Diamond, Legend) for call time, messages, streak, longest
  session, talking and days in the call, each with a ring showing how close the next tier is. Worked out from the stats.

### BetterBAC 0.7.4
- **BAC Wrapped**: a button on every profile. Slides (click to go on) for this month or any year: time in the call and
  days, biggest day, longest session, messages, night owl time, top call buddy, call time rank, best progress badge.
  Made from the profile's own data (`/bb/person`), nothing new on the server.

### BetterBAC 0.7.5
- **Wheel of names** (a Wheel page in the BAC tab): one wheel for the whole GC (`wheel` in `bb_state`). Anyone in the GC
  adds names (or everyone in the call at once), removes them, or spins; the server picks where it lands and starts the
  spin 1.5 seconds later, so everyone with the page open sees the same spin (the page checks every 1.5 seconds and
  matches the server's clock). "Ready, set, go" when it starts and "hooray" when it lands. **Wheel spins** (Settings,
  on): a card with where it landed, for whoever wasn't watching. Routes `GET /bb/wheel`, `POST /bb/wheel/names`, `/bb/wheel/spin`.
- Pass cards: yours on every period, top 10 switches between others only on This month and All time by default; both,
  and which leaderboards make pass cards at all, can be changed in Settings → Alerts and reminders.
- Declined suggestions: 50/50 "that is just so funny" or "Mortimer said no, I can't join the show" (cut from BAC 3:
  `betterbac/sounds/mortimer-cant-join.mp3`).

### BetterBAC 0.7.6 and 0.7.7
- Camera leaderboard: the frozen check now finds camera tiles by the name on the tile (Discord doesn't mark them with an
  id anymore), skips screen shares (marked LIVE), and also counts a camera that's black for a minute as not counting.
  The server remembers a camera any BetterBAC saw frozen or black for 3 minutes (`camstill` in `bb_state`), so an install
  that can't see the camera doesn't count it back in.
- Speeches carry on through a Discord reload (what was going on is kept every few seconds, `speechLive`), and BetterBAC
  asks Discord who's talking right now when it starts, when you join the call, and every 30 seconds (`SpeakingStore`).
- Best duos you're part of are highlighted. Pass cards: the same pass on several periods at once is one card (the longest:
  all time reads without a period), and Best duos passes use the server's numbers only (no more pairs swapping back and forth).

### The live page, January 2027 update
- **Tonight's "weather"** under the clock: "Tonight: busy · usually 4.1 people around 9 PM" (from `/bb/busy`, every 30
  minutes, in your time when you're a whole number of hours from New York). Tonight is 6 PM to midnight (the rest of it after
  6 PM); after midnight it says Overnight (until 6 AM). Busy is 20% or more above how busy the call usually is overall, quiet
  20% or more below, otherwise about usual. Customize → Show → "How busy tonight usually is".
- **A banner when a milestone is close:** a day before any milestone, a week before the big ones (every 100 days, and years),
  above the clock with a countdown. It stays in TV mode.
- **The whole screen celebrates a milestone** (TV mode too): "The BAC call just hit 400 days" with confetti, for a minute or
  until you click. It shows if the page is open when it happens, or opened within 10 minutes after; each milestone once per
  device (`bac-live-party` in its storage).
- **TV mode:** two more panels, Busiest times (the same grid as the BAC tab's) and Last week (the week's totals, up or down
  from the week before, the busiest day, and the top 5 in the call and in messages; from January 1, 2027, like the tab).
  Panels with nothing to show yet are skipped. A **QR code** in the bottom right opens the live page on your phone (made
  ahead of time, in the page: no library). `?hist=YYYY-MM-DD` changes where history starts (for testing).

### BetterBAC 0.5.3 (January 2027)
- Ctrl+Shift+B takes the place of Discord's own Ctrl+Shift+B (the soundboard) cleanly: BetterBAC listens on the window in
  the capture phase (before anything else in the page) and stops the keys there (keydown, keypress and keyup), so the
  soundboard doesn't open too. With the shortcut off, Discord's soundboard shortcut works as usual.

### BetterBAC 0.5.2 (January 2027)
- Ctrl+Shift+B (the shortcut to the BAC GC) is on by default, and turned on once for everyone who had 0.5.1 (`settingsV` 3).
  Turn it off in Settings → Around Discord.

### BetterBAC 0.5.1 (January 2027)
- **Right-click the BAC GC button:** Open the BAC GC, Join the call (when you're not in it), Open the BAC tab, Live page.
  Escape, clicking elsewhere or leaving the window closes it.
- **Shortcut:** Ctrl+Shift+B (Cmd+Shift+B on a Mac) opens the BAC GC from anywhere in Discord (Settings → Around Discord →
  "Shortcut to the BAC GC"; on by default since 0.5.2).
- **Join alerts:** Star people from their profile in the tab (Star / Starred, next to their name; the list is in Settings →
  Alerts and reminders, with Remove). While you're not in the call, a card in the top right says when someone starred joins
  the call, or unmutes or undeafens after being muted or deafened for a minute or more (quick toggles don't count), with
  Join the call. Straight from Discord's voice states, so it's right away. The same person: joins at most every 2 minutes,
  unmutes at most every 5. On to start (it does nothing until you star someone); the chime plays if the chime is on.
- **Streak reminder** (off to start): if you're on a streak of 2 days or more and haven't been in the call yet today, a card
  at 9 PM New York time (streak days end at midnight there), once a day, with how long is left and Join the call.
- **While you were away** (on): when Discord opens 3 hours or more after it was last open, one card with what happened
  since: new achievements (grouped like the celebrations), new records, first-timers, the call's milestones, and how many
  are in the call now. BetterBAC saves what it knows (everyone's achievements) every 2 minutes while Discord is open
  (`away` in its data), and checks the leaderboards every 10 minutes for it.
- The cards (join alerts, the reminder, while you were away) stack in the top right and go by themselves.

### BetterBAC 0.5.0 (January 2027)
- **Last week** on the Overview: the last full week (Sunday to Saturday; nothing before `HIST_START`, so the first one is
  January 1–2 and shows from Sunday, January 3). Everyone's time together (up or down from the week before, in whole percents
  rounded toward 0, when BetterBAC has both whole weeks), the most at once, messages, the average number of people, the
  busiest day, the top 3 in the call and in messages (`/bb/range`, asked once per week), and what happened that week (from
  the activity feed). It hides when there's nothing to show.
- **Busiest times** on History: each day of the week and hour, the average number of people in the call (everyone's time ÷
  the time BetterBAC watched, never rounded up), with the busiest hour, what right now is usually like, and a square on now.
  Shown in your time when you're a whole number of hours from New York (otherwise in New York time, and it says so).
  - Server: `GET /bb/busy` (the same answer for 10 minutes): `cells[day of the week][hour] = [everyone's time, watched]`, in
    New York hours, from `bb_hour` and `bb_hcov`. Days from before each hour's watching was counted count in full when
    BetterBAC watched at least 98% of the day; the hour that's still going doesn't count yet.
- **Celebrations when several happen at once:** the same achievement for several people is one popup ("BrandonMP611 and
  stumberrr both got it", up to 3 pictures); while more are waiting, each shows shorter (7 seconds, 5 for big numbers);
  Mortimer says his line once per 30 seconds (the chime for the rest); more than 5 waiting: the first 4, then "And 3 more".
  The live record crowd popup words its names the same way.
- **BAC GC button** in Discord's top bar, just before Inbox: takes you straight to the BAC GC, with Discord's tooltip ("BAC
  GC"). It copies Inbox's look, and only shows if you're in the GC. Settings → Around Discord → "BAC GC button" (on). It's
  found by Inbox's label (English Discord) or Help's link to Discord's support site; Copy timer info now includes the top
  bar's buttons, in case Discord moves them.

### BetterBAC 0.4.9 (January 2027)
- **Time zones** page in the tab (The call → Time zones, only in Discord and only for people in the GC): everyone whose time
  zone is known, grouped by the time it is for them, west to east. Each group shows their time now (with "tomorrow" or
  "yesterday" when their date isn't yours, and a sun or moon for day or night), the zone's name and UTC offset, how far ahead
  or behind you it is, and who's in it (click someone for their profile). It moves on each minute. People with no known time
  zone don't show.
- **Where time zones come from:**
  - BetterBAC sends yours (from the computer's clock settings, like `America/New_York`) with a report: when BetterBAC starts
    with a new one, when it changes, and once a day. Settings → You → "Share my time zone" (on by default); off sends `""`,
    which hides you even if an admin added one.
  - Admins add one for someone (Admin → Time zones: pick the person, type or pick the zone). If both exist, the one that
    changed last shows, so an admin can fix a wrong one and it stays until that person's own computer changes zones.
- Server: `bb_tz` (made by itself): `self`, `self_at` (only when it changes), `off`, `admin`, `admin_at`. Zones are checked
  against the clock's own list (anything else is ignored or refused). `GET /bb/tz?key=` is for installs of people in the GC
  (people who opted out don't show), `POST /bb/admin/tz {uid, tz}` adds or removes (`tz: ""`) the admin one, and
  `/bb/admin/people` includes everyone's `tz` rows. privacy.html says so (and mentions muted and deafened from 0.4.8).
- The admin part's notes ("Saved.") stay for a few seconds after a change instead of disappearing right away.
- The live page's TV mode: the Today and This week lists are centered at the same width (they sat at the left, the first one
  wider), and their call times keep counting for whoever's in the call (never going back between checks).

### BetterBAC 0.4.8 (January 2027)
- **Today / This week / This month / All time** on the Overview's Today card. The totals and the list are the same numbers as
  the leaderboards (`tot` and `lb` in `/bb/stats`, so they keep counting the same way); "most at once" is the period's biggest
  day (All time: the record, from the calls); the hours of the day come from `/bb/range` (All time: every hour since the start).
  Week and month show their dates next to the title.
- **Muted and deafened:** a small icon next to anyone muted or deafened, and a line like "2 deafened · 1 muted", in the tab's
  "In the call now" and on the live page. The count still says everyone in the call.
  - BetterBAC reads it from Discord's voice states (what everyone in the call can see anyway) and sends it with its reports
    (`call.vs`: 1 muted, 2 deafened, 3 both). A mute or deafen sends a report 8 to 12 seconds later (a few in a row go in one).
  - Server: kept in `bb_state` `vs` (only when it changes); `/bb/live` gives each person a fifth number (0 none, 1 muted,
    2 or 3 deafened) and `/bb/stats` has `vs`. Older BetterBACs send nothing, which changes nothing.
  - In Discord the tab shows it live from Discord itself; the web tracker and the live page show the server's (up to about
    15 seconds behind, plus the report).
- `/bb/range` allows up to ten years (was one), each hour is `[hour, time, time in watched hours, watched]`, and the same range
  asked again within 3 minutes gets the same answer.

### BetterBAC 0.4.7 (January 2027)
- **Celebrations right on time:** between its checks of the leaderboards (every 2 minutes), BetterBAC counts call time forward
  for whoever's still in the call (the server's number + the time since it counted), so call time achievements, days and
  hundreds of hours pop up the second they happen instead of a few minutes later. A new record crowd shows the moment the call
  has more people than ever (and isn't said again when the leaderboards catch up).
- **Mortimer for achievements** (Settings → Sounds, on): Mortimer's guarantee line (`poly/sfx/vo-guarantee.mp3`) plays with each
  achievement celebration, in place of the chime, at the Sounds volume.
- The tab always opens on Overview (it doesn't remember the last page any more).

### BetterBAC 0.4.6 (January 2027)
- **The average number of people in the call** now shows wherever everyone's time added up does: each hour of Today (point at a
  bar), the leaderboards' Today / This week / This month / All time summary, and the calendar's days (History). It's everyone's
  time ÷ the time BetterBAC was watching (rounded down, never up).
- Server: BetterBAC now counts how long it watched each hour (`bb_hcov`, made by itself). For today's hours from before this
  update: if BetterBAC watched all day so far, each hour counts as watched in full; otherwise those hours show no average.

### BetterBAC 0.4.5 (January 2027)
- **Achievements get a special celebration:** every achievement (10 hours too) gets its own bigger popup in the achievement's
  color: "New achievement", its name, who got it and how many have it, with more confetti. The big numbers stay the normal one.
- **The BAC badge is in Discord's badges window** ("BrandonMP611's badges", from clicking the badges on a profile): the last
  square, same size as the rest. It's found by the window's title. Clicking it opens their BetterBAC profile.
- The Jump to Call Start button left by 0.4.2 (with the browser's plain hover text) is replaced, and it goes away when BetterBAC
  stops or updates.

### BetterBAC 0.4.4 (January 2027)
- **Celebrations** (Settings → Milestones and celebrations → Celebrate each other, on): a popup when someone in the GC earns an
  achievement or hits a big number: every 1,000 messages, every day in the call (and it says the hours when that's also a
  hundred), every 100 hours, a 12/24/72-hour session, a 7/30/100/365-day streak, and a new record crowd (one popup for everyone
  in it). Only while you're in the call or looking at the GC, and only for what happens while you're there: it checks the
  leaderboards every 2 minutes and compares. Clicking one opens that person's profile. It uses the confetti and chime settings,
  and waits for a milestone popup to finish.

### BetterBAC 0.4.3 (January 2027)
- The Jump to the start button shows "Jump to Call Start" when you point at it, in Discord's own tooltip (like Pinned Messages).

### BetterBAC 0.4.2 (January 2027)
- **The tab looks selected for real:** 0.4.1 highlighted Friends instead. Now it compares Discord's selected item with a plain one
  part by part (the row's background, the name, the icon) and swaps those colors: ours gets the selected ones, Friends the plain
  ones. If it can't tell, ours gets Discord's own "selected" colors anyway.
- **Jump to the start:** a button next to the timer at the top of the GC goes to the "started a call" message (the same as a
  message link). Settings → Timers → Jump to the start (on).
- **Mortimer every hour:** each time the call reaches another hour, Mortimer says "We reached another hour in the call!", only
  while you're in the call (not when Discord opens or wakes up later). Settings → Sounds (on), with a volume and Play it. The
  line is `betterbac/sounds/mortimer-another-hour.mp3` (your ElevenLabs file, renamed, the silence at the end trimmed and the
  volume matched to the other BAC clips).

### BetterBAC 0.4.1 (January 2027)
- **The tab is a proper tab:** clicking Back And Committed leaves wherever you were, like Discord's own tabs (it goes to Friends
  underneath, so the GC or a DM isn't left open and read). It looks selected, and the item Discord had selected doesn't. The
  looks are copied from Discord's own items as inline styles, put back every second while the page is open (Discord redraws).
  Going anywhere else closes it.
- **Live tracker** (live.html) is in the Links at the bottom of Overview.
- **Longest session** in Records keeps counting while it's still going.

### BetterBAC 0.4.0 (January 2027)
- **Pages with a menu:** the tab (and the tracker's stats) is split into Overview, Leaderboards, Achievements, History, Profile,
  and in Discord also Suggestions, Settings and Admin. The menu is on the left when there's room and a bar on top when there
  isn't (under 760px wide). The page you were on is remembered (not Settings). The popup from a timer always opens on Overview.
- **Settings are in the tab** (Settings in its menu), grouped: Timers, When the call rings you (with the ringtones), Milestones,
  Around Discord, You (leaderboards, BAC account), Updates, Help (Copy timer info, what BetterBAC sees). BetterDiscord's plugin
  settings are just a button that closes Discord's settings (Escape) and opens that page (the popup if something's still in the way).
- **Profile page:** yours by default, or pick anyone. Clicking a number goes to that leaderboard.
- **Records** (History page): most active day, week and month (everyone's time added up, and the average number of people in the
  call: everyone's time ÷ the time BetterBAC was watching, never rounded up). Each shows once there are two to compare, so the
  day from January 2, the week from January 3, the month from February. Click one to see it in the calendar. Today and the
  calendar's summaries say the average too.
- **Achievements** say how many have each: call ones out of everyone who's been in the call, message ones out of everyone who's
  sent a message in the GC (rounded down).

### The live page (live.html, January 2027)
- **live.html** is the call, live, made to be left open: LIVE or ENDED, the clock, who's in the call (and for how long), the next
  milestone, today's totals and the average number of people, and "last checked". It links to the leaderboards (the tracker) but
  nothing on the site links to it (it's `noindex` too). Share the link: `https://stumberrr.github.io/bac/live.html`.
- **Customize** (the sliders button, saved on the device): theme (Call colors, Dark, Black, Light), clock (Boxes, Days, Hours),
  size, what shows, keep the screen on, hide the buttons when idle, full screen. A screen set up once can use the address:
  `live.html?theme=black&clock=line&size=l`.
- **TV mode** (Customize → TV mode, off until turned on): the page takes turns showing the clock, today's leaderboards (call time
  and messages), this week's and the records, for a second screen or a meetup. Each one shows for 15 seconds, 30 seconds or a
  minute, with dots at the bottom. It uses `/bb/stats` (the same as the tracker, every 5 minutes). A still-going longest session
  keeps counting. Address: `live.html?tv=1&every=30&size=l`.
- **It's an app:** `live.webmanifest` + `live-sw.js` (the service worker, registered for live.html only, so the games aren't
  touched). Add to Home Screen works on phones and computers, and it opens offline (the clock keeps counting). Icons:
  `img/icons/live-*.png`.
- **Notifications** (the bell, opt-in): the call ended, a new call, milestones, records (the most people at once). The browser's
  own push: the server keeps just the push address and what was picked (`bb_push_sub`). When something happens (checked after
  reports, at most every 15 seconds), it sends an empty push (nothing to encrypt) and the service worker asks `/bb/push/latest`
  what happened (`bb_push_ev`). "The call ended" waits until it's 2 minutes old, in case it's taken back. Nothing older than 30
  minutes is sent. The VAPID key is made by the server the first time (kept in `bb_state`, nothing to set up), and the token is
  made again at most every 6 hours (Apple asks for no more than once an hour). On iPhone and iPad, notifications need the page
  added to the Home Screen first (iOS 16.4 or newer), which the page says.
- Server: `GET /bb/live` (the same answer for 15 seconds), `GET /bb/push/key`, `GET /bb/push/latest`, `POST /bb/push/sub`
  (`{ endpoint, prefs: "enmr" }`, push services only: Google, Mozilla, Apple, Microsoft), `/bb/push/unsub`, `/bb/push/test`.

## Keep the Call Alive: console cheats (January 2027)
- **The game ignores impossible payments.** `pay()` (every bit of commitment goes through it) skips anything bigger than 2 days of
  income and twice everything you've ever earned, which nothing in the game comes close to. So typing `pay(1e33)` in the console
  does nothing. Someone who edits the save itself can still get past the game, which is why the server checks too.
- **The server keeps jumps aside.** When a save's total earned grows faster than the game allows since the last cloud save
  (1,000 times for each hour, plus half an hour and 10 billion extra; normal play grows a few times an hour at most), it is not
  put in the cloud save. It waits in `ktca_hold` (made by itself, nothing to set up): the leaderboards, stamps and BAC News don't
  see it, but the player's game gets an OK and carries on syncing, so a wrong guess (two devices with very different progress,
  say) never costs anyone their progress. Later saves from them that are still way above their cloud save wait too, however long
  it takes. It goes by real time, since income keeps coming in while the game is open and nobody's there. A save from another
  game of theirs (a different start time) is measured from that game's start.
- **🛠 Admin → 👥 Players:** a waiting save is at the top, with what the total jumped from and to. **It's real: let it count** puts
  it in their cloud save (the old one is kept as a backup) and it gets its BAC News and stamps. **It's a cheat: throw it away**
  drops it, and for 30 days any jump from them is refused with a box that offers them their cloud save. The 🛠 Admin button's
  number counts waiting saves too.
- **Undo a cheat** (on each synced player in 👥 Players) is for a cheat that got in before this check, like Intell's. It shows
  first what would change: it goes back to the last progress snapshot before the jump (one about every 30 minutes; you can pick
  another, or type a total). Total earned, Legacy, achievements and new calls go back, the current call starts over (its callers
  and upgrades were bought with the fake commitment), the Legacy tree is emptied if Legacy went down, and the stamps and BAC News
  items the fake total earned are taken back. Their save from before is kept as a backup, and their jumps are refused for 30 days.
- Server: `POST /admin/ktca/rollback` (`{ id, dry, at, total }`), `POST /admin/ktca/hold` (`{ id, act: "count" | "drop" }`).
  Reset all progress and deleting an account clear a waiting save.
