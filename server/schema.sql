-- BAC backend schema (Cloudflare D1 / SQLite).
-- Designed to keep D1 free-tier WRITES low (100k rows/day): one row per player save, no extra indexes.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,            -- Discord user id
  name TEXT NOT NULL,             -- Discord display name
  avatar TEXT NOT NULL DEFAULT '',-- full avatar URL
  created INTEGER NOT NULL,
  public INTEGER NOT NULL DEFAULT 1,  -- 1 = shows on leaderboards and has a viewable profile
  banned INTEGER NOT NULL DEFAULT 0,
  discord_id TEXT,                -- the linked Discord account (NULL if none); only ONE per account
  discord_name TEXT,              -- their Discord username (shown on profiles so nobody can pass as someone else)
  discord_display TEXT,           -- their Discord display name
  discord_avatar TEXT,
  name_custom INTEGER NOT NULL DEFAULT 0, -- 1 = the player chose their own leaderboard name
  name_changed INTEGER NOT NULL DEFAULT 0,
  avatar_pref INTEGER             -- which linked Google picture to show when there is no Discord
);
CREATE TABLE IF NOT EXISTS sessions (
  hash TEXT PRIMARY KEY,          -- SHA-256 of the session token (the token itself is never stored)
  user_id TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS saves (
  user_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,             -- the whole game save as JSON
  rev INTEGER NOT NULL DEFAULT 1, -- goes up by 1 on every accepted upload (used to detect two devices clashing)
  updated INTEGER NOT NULL,
  -- stats the SERVER reads out of the save (never trusted from the client's own claims)
  all_tot REAL NOT NULL DEFAULT 0,
  best REAL NOT NULL DEFAULT 0,
  leg INTEGER NOT NULL DEFAULT 0,
  ach INTEGER NOT NULL DEFAULT 0,
  boss_w INTEGER NOT NULL DEFAULT 0,
  ev_w INTEGER NOT NULL DEFAULT 0,
  resets INTEGER NOT NULL DEFAULT 0,
  play REAL NOT NULL DEFAULT 0,
  ends INTEGER NOT NULL DEFAULT 0,
  winters INTEGER NOT NULL DEFAULT 0
);

-- Logins that belong to an account: ONE Discord and up to THREE Google accounts per user.
CREATE TABLE IF NOT EXISTS identities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,         -- 'discord' or 'google'
  sub TEXT NOT NULL,              -- the provider's own id for the person
  email TEXT,                     -- Google only, shown only to the account owner
  picture TEXT,
  created INTEGER NOT NULL,
  UNIQUE (provider, sub)
);
CREATE INDEX IF NOT EXISTS idx_identities_user ON identities (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_discord ON users (discord_id);
-- When two accounts are merged, the save that is NOT kept is stored here (latest 3 per user).
CREATE TABLE IF NOT EXISTS save_backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  data TEXT NOT NULL,
  created INTEGER NOT NULL,
  why TEXT
);
-- (The Worker also creates/upgrades all of this by itself the first time it runs, so running this file again is optional.)

-- Arcade (minigame) high scores: one row per player per game. Created automatically by the Worker; listed here for reference.
CREATE TABLE IF NOT EXISTS arcade (
  game TEXT NOT NULL,
  user_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (game, user_id)
);
CREATE INDEX IF NOT EXISTS idx_arcade_top ON arcade (game, score DESC);

-- Players' own uploaded profile pictures (small JPEGs, base64). Created automatically by the Worker too.
CREATE TABLE IF NOT EXISTS avatars (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS suggestions (id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL, user_id TEXT, name TEXT, kind TEXT, contact TEXT, text TEXT NOT NULL, emailed INTEGER NOT NULL DEFAULT 0);

-- Friends: requests (a asked b), turn-based games between friends, and win/loss records per pair (a < b). Created automatically by the Worker too.
CREATE TABLE IF NOT EXISTS friendships (a TEXT NOT NULL, b TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (a, b));
CREATE INDEX IF NOT EXISTS idx_friend_b ON friendships (b);
CREATE TABLE IF NOT EXISTS fgames (id INTEGER PRIMARY KEY AUTOINCREMENT, game TEXT NOT NULL, p0 TEXT NOT NULL, p1 TEXT NOT NULL, state TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', created INTEGER NOT NULL, moved INTEGER NOT NULL, note TEXT);
CREATE INDEX IF NOT EXISTS idx_fgames_p0 ON fgames (p0);
CREATE INDEX IF NOT EXISTS idx_fgames_p1 ON fgames (p1);
CREATE TABLE IF NOT EXISTS frecord (a TEXT NOT NULL, b TEXT NOT NULL, game TEXT NOT NULL, aw INTEGER NOT NULL DEFAULT 0, bw INTEGER NOT NULL DEFAULT 0, dr INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b, game));

-- progress history (about one row per player per 30 minutes of play) so we can see how fast people progress and where they stop
CREATE TABLE IF NOT EXISTS progress_log (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, t INTEGER NOT NULL, play REAL, all_tot REAL, leg INTEGER, ach INTEGER, resets INTEGER, st INTEGER, clicks INTEGER, nodes INTEGER, games INTEGER, medals INTEGER);
CREATE INDEX IF NOT EXISTS idx_progress_user ON progress_log (user_id, t);

-- daily bonus: the last New York day each player claimed, and how many days they have claimed in total
CREATE TABLE IF NOT EXISTS daily (user_id TEXT PRIMARY KEY, day TEXT NOT NULL, total INTEGER NOT NULL DEFAULT 0);

-- daily gifts: one row per (sender, friend, New York day); cday is the day the receiver collected it (empty until then)
CREATE TABLE IF NOT EXISTS gifts (sender TEXT NOT NULL, receiver TEXT NOT NULL, day TEXT NOT NULL, cday TEXT, PRIMARY KEY (sender, receiver, day));
CREATE INDEX IF NOT EXISTS idx_gifts_rx ON gifts (receiver, cday);

-- friend challenges: 24 hours, whoever gains more of one stat wins (a0/b0 = each player's starting number, ac/bc = latest, af/bf = finished)
CREATE TABLE IF NOT EXISTS challenges (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, stat TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, start INTEGER, endt INTEGER, a0 REAL, b0 REAL, ac REAL, bc REAL, af INTEGER NOT NULL DEFAULT 0, bf INTEGER NOT NULL DEFAULT 0, winner TEXT);
CREATE INDEX IF NOT EXISTS idx_ch_a ON challenges (a, status);
CREATE INDEX IF NOT EXISTS idx_ch_b ON challenges (b, status);

-- mayor elections: one vote per player per New York day; mayor_days says who is mayor on each day (and the election that decided it); mayor_meta remembers the first election day
CREATE TABLE IF NOT EXISTS mayor_votes (day TEXT NOT NULL, user_id TEXT NOT NULL, cand TEXT NOT NULL, PRIMARY KEY (day, user_id));
CREATE TABLE IF NOT EXISTS mayor_days (day TEXT PRIMARY KEY, mayor TEXT NOT NULL DEFAULT '', last TEXT, info TEXT);
CREATE TABLE IF NOT EXISTS mayor_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
-- impeachment of a rigged mayor: signatures (won fights) per term, and per player and day (limits how many count)
CREATE TABLE IF NOT EXISTS impeach (term TEXT PRIMARY KEY, hits INTEGER NOT NULL DEFAULT 0, done TEXT);
CREATE TABLE IF NOT EXISTS impeach_user (term TEXT NOT NULL, user_id TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (term, user_id, day));
-- BAC cards: what each player owns (card = "<caller>-<tier>", foil 0/1), their token wallet, and which achievements already paid tokens
CREATE TABLE IF NOT EXISTS cards (user_id TEXT NOT NULL, card TEXT NOT NULL, foil INTEGER NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, card, foil));
CREATE TABLE IF NOT EXISTS cardw (user_id TEXT PRIMARY KEY, tokens INTEGER NOT NULL DEFAULT 0, daily_day TEXT NOT NULL DEFAULT '', packs INTEGER NOT NULL DEFAULT 0, pity INTEGER NOT NULL DEFAULT 0, gday TEXT NOT NULL DEFAULT '', gtok INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS card_ach (user_id TEXT NOT NULL, ach TEXT NOT NULL, PRIMARY KEY (user_id, ach));
-- card trades between friends: a gives one spare card, b gives one card of the same rarity (and the same foil/normal kind)
CREATE TABLE IF NOT EXISTS ctrades (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, give TEXT NOT NULL, want TEXT NOT NULL, f INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, moved INTEGER NOT NULL, day TEXT);
-- wagers on friend games: tokens (kind t) or one spare card each (kind c). state: offer -> live -> settled, or void. late0/late1 shrink each player's move clock
CREATE TABLE IF NOT EXISTS fwagers (game_id INTEGER PRIMARY KEY, creator TEXT NOT NULL, kind TEXT NOT NULL, amt INTEGER NOT NULL DEFAULT 0, tier INTEGER NOT NULL DEFAULT 0, foil INTEGER NOT NULL DEFAULT 0, c0 TEXT, c1 TEXT, state TEXT NOT NULL DEFAULT 'offer', late0 INTEGER NOT NULL DEFAULT 0, late1 INTEGER NOT NULL DEFAULT 0, day TEXT, created INTEGER NOT NULL, started INTEGER, result TEXT);

-- How long and how recently everyone played each game (the games ping while they're open; admins see it in the hub).
CREATE TABLE IF NOT EXISTS playtime (user_id TEXT NOT NULL, game TEXT NOT NULL, ms INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0, sessions INTEGER NOT NULL DEFAULT 0, first INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, game));

-- Play sessions: one row per sitting (ends after 15 minutes with no pings), with how much of it went to each game.
CREATE TABLE IF NOT EXISTS play_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, start INTEGER NOT NULL, last INTEGER NOT NULL, ms INTEGER NOT NULL DEFAULT 0, ktca INTEGER NOT NULL DEFAULT 0, poly INTEGER NOT NULL DEFAULT 0, life INTEGER NOT NULL DEFAULT 0, mon INTEGER NOT NULL DEFAULT 0, cur TEXT);
CREATE INDEX IF NOT EXISTS idx_ps_user ON play_sessions (user_id, last);
CREATE INDEX IF NOT EXISTS idx_ps_last ON play_sessions (last);
