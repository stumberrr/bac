# BetterBAC: the Discord plugin that tracks the BAC call

Setting it up is at the top; then every version, newest first; then the live page (live.html).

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

## Versions, newest first

### BetterBAC 0.8.7 (duos need both of them talking, the newest BetterBAC wins)
- **Call buddies only count while both of them have talked in the last 5 minutes** (0.8.4 counted while anyone in the
  call had). Any BetterBAC in the call tells the server who talks, whatever its version, and the server keeps when each
  person last talked (state `tlastBy`); a duo's time counts up to 5 minutes after the quieter of the two last talked. This
  is worked out on the server, so it applies to everyone as soon as the server has it, not only to people with 0.8.7. The
  stats send `tlastBy`, so the tab counts duos up the same way (older versions keep counting up while anyone talks, and
  settle on the server's numbers at the next refresh).
- **The newest BetterBAC takes priority for speeches.** While a newer BetterBAC that hears everyone is counting talking
  (the talk lead, which a newer version already took over straight away), speeches from older versions are left out, so
  an older version's count can never beat a newer one's. With only older versions in the call, theirs still count.

### BetterBAC 0.8.6 (speeches that used to get lost)
- **A mic stuck on no longer wipes out a speech.** A ring that stays on for 5 minutes straight is still noise, but the
  talking before it now ends there and counts as a speech, instead of the whole speech being thrown out.
- **A speech that ends as someone leaves the call still counts.** Leaving the call used to wipe the speeches BetterBAC
  hadn't sent yet. Now the ones going on end where they were last heard and go out with the next report, and the server
  takes speeches from a BetterBAC whose person was in the call in the last 3 minutes.
- Speeches still going are sent up to where the ring last came on when it has been on for over 20 seconds (the rest
  counts once it goes off), so a mic starting to get stuck never adds a minute of noise to someone's best.

### BetterBAC 0.8.5 (message streaks, first message of the day)
- **Message streak** leaderboard: days in a row with at least one message in the GC (New York days). Each person's
  streak is worked out again from their days with messages (`bb_day`) the first time they message on a new day, or when a
  message is deleted, and kept in `bb_mstreak` (current streak, the day it ends on, best). The board shows streaks still
  going (a message today or yesterday), like the call Streaks board.
- **First message of the day** leaderboard: who sent the GC's first message after midnight (New York time), today, this
  week, this month and all time. Kept in `bb_first`, one row per day, forever (`bb_msg` is only kept 30 days). An earlier
  message that shows up later takes the day; a deleted first message hands it to the next one. If someone who opted out
  sent it, nobody gets that day. A BetterBAC that loads a page of older GC messages with a midnight in it also sends the
  first message after that midnight (`firsts` in reports), up to 30 hours old, so a first message nobody with BetterBAC
  saw come in still counts.
- Both start with the messages already counted (filled once, when the tables are empty), and both make pass cards.
- BetterBAC looks for a new version every 15 minutes instead of every hour.

### BetterBAC 0.8.4 (quiet calls, steadier camera check)
- **Call buddies stop counting once nobody in the call has talked for 5 minutes.** Any BetterBAC in the call tells the
  server when someone talks (the same speaking light the Talking board uses, noise and soundboards left out), and the
  server counts time together only up to 5 minutes after the last time anyone talked (state `tlast`). The stats send
  `tlast` and `quiet`, so the tab stops counting duos up live at the same moment. A BetterBAC that isn't in the call
  can't hear anyone, so with no BetterBAC in the call, call buddies don't count. Time counted before 0.8.4 stays.
- **The camera check ignores grain and flickering light.** It looks at a 128x72 thumbnail averaged into a 32x18 grid,
  compares each square against the picture's own brightness and contrast, and only counts squares that changed more than
  that can explain. A still picture in a dark, grainy room, or with the light changing, now counts as the same picture
  (it didn't before: a 16x9 thumbnail was compared pixel by pixel, so grain alone looked like movement). Someone moving
  even a little still counts.

### BetterBAC 0.8.3 (longest group calls board)
- **Longest group calls board**: every 5 minutes, and a few seconds after the call starts or ends, BetterBAC tells the
  longest group calls board (https://stumberrr.github.io/longest-calls/, its own site) that the BAC call is still going:
  the same check the LongestCalls plugin sends, so nobody in BAC needs that plugin too. It only ever checks the BAC GC
  (never anyone's other group chats), only once the call is 100 hours or longer, and not at all while the LongestCalls
  plugin is on. It has its own key (`lcKey`), separate from the one for the BAC server. When the call ends, it sends the
  end time if it saw it (Discord's own, or the moment the call went), so the board counts it right.
- Switch: Settings > Longest group calls board (on at first), with a button that opens the board.
- A **Longest calls** page in the BAC tab (Discord only, hidden on the website): BAC's place on the board (its rank among
  the calls going, its time counting live, how many people checked it and when, how far it is from the world record
  and when it gets there), everything going right now with BAC's row lit up, the longest calls of all time (going and
  ended, with the world record in its place), and whether this install is checking. BAC is found on the board by its call's start time (the board shows no group ids).
- Overview: a small card with BAC's place and the countdown to the world record (when BAC is on the board).
- **Longest calls board moves** (Settings, on at first): a card when BAC moves up or down on the board, with why (BAC
  passed a group, a group ahead went off the board, a group passed BAC or joined with a longer call). Checked every
  5 minutes while you're in the GC; the good and bad sounds go with "Leaderboard pass sounds".
- The board is asked for once a minute while the page is open, and every 5 minutes otherwise, shared by all of these.
- Group chat pictures: the checks send the GC's picture (Discord's id for its icon), and the Longest calls page shows each
  group's picture, or its initials on a color when it has none.

### BetterBAC 0.8.2 (wheels)
- **Many wheels**: the GC's wheel (anyone can change or spin it) and anyone's own wheels (5 each, 40 in all). A wheel
  can be **locked** (the default for a new one): then only whoever made it can change or spin it. Everyone sees every
  wheel and every spin. The owner can rename, lock or unlock, or delete their wheel.
- **Weights**: each name has a weight (0.1 to 100); a name with 2 is twice as likely as one with 1 and gets twice the
  slice. The server picks by weight, and the wheel stops somewhere inside the winner's slice (not always the middle).
- Stored as `wheels` in `bb_state` (the old single `wheel` becomes "The GC's wheel" by itself). Routes: `GET /bb/wheel`,
  `POST /bb/wheel/new`, `/bb/wheel/names` (add/remove/set/weight), `/bb/wheel/spin`, `/bb/wheel/edit`, `/bb/wheel/delete`.
- On the website, the Polls and Wheel pages are hidden (they only work in Discord). The download page lists the new features.

### BetterBAC 0.8.1
- Fewer disk writes: speeches going on are saved for a reload at most every 5 seconds (and only while there are some),
  finished ones with them, and badge tiers only when a tier changes (saving writes BetterBAC's whole settings file).
- BAC TV's Records panel shows the longest speech (live.html).

### BetterBAC 0.8.0
- Records (History) shows the **longest speech** ever, counting up live while a record speech is going on.
- The Wheel page asks the server less: every second while the wheel spins, every 3 seconds for 5 minutes after you open
  or use it, then every 20 seconds (a minute when Discord isn't showing). Spins start 3 seconds after someone presses Spin
  (it was 1.5), so people who are just watching still catch the start.

### BetterBAC 0.7.9
- **No 20-minute cap on longest speech** (the plugin and the server take a speech of any length, up to a day). The only
  rule left is the stuck ring: on for 5 minutes straight without a break is noise, and that speech doesn't count.
- The leaderboards are asked for once and shared by every part of BetterBAC (the tab, pass alerts, celebrations, names):
  pass alerts check every minute in the call and every 4 minutes otherwise (what's seen in Discord is added in between),
  so each install asks the server a lot less often.

### BetterBAC 0.7.8
- **Badge tiers** (Settings → Alerts and reminders, on): a card (and "hooray", with the achievement sound setting) when
  one of your progress badges reaches a new tier, checked with the leaderboards every minute (`tiersSeen` in BetterBAC's
  saved data; the first check only remembers). The badge families and tiers are shared by the card and the Achievements page.

### BetterBAC 0.7.6 and 0.7.7
- Camera leaderboard: the frozen check now finds camera tiles by the name on the tile (Discord doesn't mark them with an
  id anymore), skips screen shares (marked LIVE), and also counts a camera that's black for a minute as not counting.
  The server remembers a camera any BetterBAC saw frozen or black for 3 minutes (`camstill` in `bb_state`), so an install
  that can't see the camera doesn't count it back in.
- Speeches carry on through a Discord reload (what was going on is kept every few seconds, `speechLive`), and BetterBAC
  asks Discord who's talking right now when it starts, when you join the call, and every 30 seconds (`SpeakingStore`).
- Best duos you're part of are highlighted. Pass cards: the same pass on several periods at once is one card (the longest:
  all time reads without a period), and Best duos passes use the server's numbers only (no more pairs swapping back and forth).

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

### BetterBAC 0.7.4
- **BAC Wrapped**: a button on every profile. Slides (click to go on) for this month or any year: time in the call and
  days, biggest day, longest session, messages, night owl time, top call buddy, call time rank, best progress badge.
  Made from the profile's own data (`/bb/person`), nothing new on the server.

### BetterBAC 0.7.3
- **Progress badges** (top of Achievements, and on every profile): six badges that level up through tiers and colors
  (Bronze, Silver, Gold, Platinum, Emerald, Ruby, Amethyst, Diamond, Legend) for call time, messages, streak, longest
  session, talking and days in the call, each with a ring showing how close the next tier is. Worked out from the stats.

### BetterBAC 0.7.2 (polls, more)
- Poll types: **Choices** (2 to 6) or **Written answers** (everyone writes their own, up to 200 characters, changeable
  while it's open; new table `bb_answers`, route `POST /bb/polls/answer`; a written poll's `opts` is `{"kind":"text"}`).
- Results show **who chose what** (faces under each choice) and **who wrote what**, once you've answered or it's ended;
  "Asked by" shows who posted it. Any length of time from 5 minutes to 7 days (`minutes` when posting).
- A little red number on Polls in the BAC tab, and on the Back And Committed item in the DM list: open polls you haven't
  answered (the report answer's `sug.polls`).

### BetterBAC 0.7.1 (health and errors)
- **Anonymous error counts**: errors inside BetterBAC are counted (a short message and where, with Discord ids blanked)
  and sent with reports as `errs`; the server keeps today's counts by version (`errs` in `bb_state`). One part failing
  no longer stops the others (each spot is placed on its own, and the every-second tick catches its own errors).
- **Health**: once an hour, a report says which parts couldn't find what they need in Discord (`health`: Discord's
  modules BetterBAC uses, right-click menus, the top bar button), kept for 2 days per install (`health` in `bb_state`).
- Admins: a **Health** card at the top of the Admin page (`POST /bb/admin/health`), and a **BetterBAC alarm** card in
  Discord when a part isn't working on 2 or more installs, or an error happens 20 or more times in a day.

### BetterBAC 0.7.0
- **Polls** (a Polls page in the BAC tab): anyone in the GC asks a question with 2 to 4 choices, open for 1 hour to 3 days
  (3 polls a day each); everyone in the GC votes once (and can change it while it's open); results show after you vote or
  when it ends. Whoever asked it, or an admin, can remove it. New tables `bb_polls` and `bb_votes` (made by the deploy);
  routes `GET /bb/polls`, `POST /bb/polls/new`, `/bb/polls/vote`, `/bb/polls/remove` (BetterBAC key, GC members).
- **New polls** (Settings → Alerts and reminders, on): a card when someone posts one (the report answer's `sug.poll`).

### BetterBAC 0.6.9
- **Daily trivia**, tucked at the bottom of the Overview (closed until you open it): one question a day made from the
  call's own numbers (the same for everyone: seeded by the New York date), four choices, "Stumberr approved" when right,
  and your score and streak (kept in BetterBAC's own saved data: `trivia`, `triviaStats`).
- Profiles list every leaderboard placement (each period for call time, messages and talking; best duo); click one to go there.

### BetterBAC 0.6.8
- Leaderboard pass sounds for everyone's cards too: "hey look" (BACopoly) when two others in a top 10 switch places
  (your own moves still play "hooray" up and "ohhh" down, and win when both happen; one sound per 15 seconds at most).

### BetterBAC 0.6.7
- Longest speech keeps counting live (green) for as long as the speech goes on: the noise rule is now a ring on for
  5 minutes straight (90 seconds cut off real long speeches, so they stopped showing while still going). Speeches still
  going are sent while the ring hasn't been on a minute straight, with a pause about every 30 seconds.
- The profile card (Copy card on a profile) already existed; BAC TV refreshes its leaderboards every minute (live.html).

### BetterBAC 0.6.5 and 0.6.6
- **Screen sharing** and **Camera** leaderboards (`lb.stream`, `lb.cam`, counted from `md` in reports: 1 sharing,
  2 camera, 4 the camera's picture hasn't changed for a minute). A frozen, covered or still camera doesn't count: an install
  that has the camera on screen in the call compares 16x9 thumbnails every 10 seconds (nothing leaves the computer).
- The Longest speech board shows "Your speech right now" while you talk.
- Temp mute is easier to find: a Temp mute picker on everyone's profile in the BAC tab, and a hint under who's in the call.
- 0.6.6, longest speech after a reload: today's speeches are kept through a reload (and sent again), a speech beating a
  best is sent every 10 seconds or so, and the stats add any new best straight away (`speechAt` in `bb_state`: the stats
  are rebuilt once a minute, but a newer best from `bb_speech` is added to them when they're sent).

### BetterBAC 0.6.4
- Longest speech is saved for real: each person's best is its own row in `bb_speech` (new table, made by the deploy),
  written with "only if longer", from every BetterBAC in the call, so reports landing together can't undo each other.
  Speeches still going are sent too (not while the ring's been on 20 seconds straight, and only with about a pause
  every 20 seconds), so reloading Discord doesn't lose them; a new best is sent right away instead of at the next report.
- Pass alerts include Best duos ("E & F passed you and X on Best duos", and top 10 switches for everyone).

### BetterBAC 0.6.3
- Two new leaderboards: **Days in the call** (`lb.days`, from each person's day count) and **Best duos** (`duos`: the
  pairs with the most time in the call together, both unmuted and undeafened; counting up live while both are).
- A **Call buddies** page in the BAC tab: the top 15 duos, and anyone's call buddies (pick a person) with the share of
  their call time and who's in the call with them right now.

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

### BetterBAC 0.6.0
- Numbers going up right now glow green and pulse: call times of people in the call (leaderboards, profiles), a longest
  session that's still going, talking while someone's ring is on, a longest speech being beaten, and a new message (4 seconds).

### BetterBAC 0.5.9
- **Temp mute** (Settings → Temp mute, on): right-click anyone → Temp mute → 10 minutes, 1 hour, Rest of the day (your
  midnight) or Custom (minutes, hours or days, up to 30 days). It's Discord's own "Mute" (just for you: `toggleLocalMute`),
  and BetterBAC unmutes them when the time's up, even after a restart (`tempMutes` in its saved data). While it's on, the
  menu says Temp muted, with "Unmute now" and the time left.

### BetterBAC 0.5.8
- **Leaderboard passes** (Settings → Alerts and reminders, on): a card when someone passes you on an all-time leaderboard
  (call time, messages, talking, longest speech, longest session, streaks), or you pass someone. **Top 3 changes** (on): a card
  for everyone when the top 3 of one of those changes (not when it's about you: the pass card says it). Checked every
  2 minutes from the stats; the first look only remembers; the same two people swapping back and forth: once per 30 minutes.
- Longest speech moves live: a speech going on right now (or one that just ended) shows before the server has it.
- Right after Discord starts, a starred person who's already in the call shows as "is in the BAC call", not "joined".

### BetterBAC 0.5.6 and 0.5.7
- 0.5.6 fixes 0.5.5's leaderboards not loading (and everything drawn after them: achievements, history, records).
- 0.5.7: **Longest speech** leaderboard: each person's longest stretch of talking where every pause is under 2 seconds
  (sent as `speech` with reports, kept as `best` in `bb_state` `talk`; only the install counting talking is taken).
  A ring that stays on for 30 seconds straight is noise (white noise, music, a fan): past 30 seconds it isn't talking
  either, and that speech doesn't count. Soundboard rings never count. The stats also have `lb.days` (days in the call)
  and `duos` (the pairs with the most time together) for the next update.

### BetterBAC 0.5.5 (live leaderboards)
- The leaderboards and Records move while they're open: call time and longest session tick, and messages and talking add what
  this install saw after the server last counted. The stats now include `msgMax` (the newest counted message) and `talk.at`.
  Records show a new "most people at once" or "most messages in one day" right away, and today counts toward the most active
  day, week and month as it goes.
- Soundboard sounds don't count as talking: after a `VOICE_CHANNEL_EFFECT_SEND` with a sound, that person's ring is ignored for 6 seconds.
- Suggestion reply cards come within about a minute: every report answer has `sug` (the newest reply to your suggestions, and
  for admins the newest suggestion), and BetterBAC only asks for the list when it changes. Report answers also have `t`, the server's clock.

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

### BetterBAC 0.2.1 and 0.2.2 (January 2027): timers
- Discord's own call timer is found by what it says (like `8761:05:09`), however Discord builds it (split digits, redrawn every
  second, outside the link in the DM row, odd colons). Where it shows up it stays, and BetterBAC's timer only fills the spots where
  Discord has none. Each spot is watched with a MutationObserver, so ours steps aside or fills in before the screen updates.
- Settings → **Copy timer info** copies what the four spots look like (no messages, no pictures) if a timer ever looks wrong.
- "Install updates without asking" is on by default (0.2.1 turned it on for everyone once; `settingsV` in the plugin's data).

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

## The live page (live.html) and BAC TV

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
