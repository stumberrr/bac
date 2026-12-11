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
