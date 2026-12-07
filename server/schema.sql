-- BAC backend schema (Cloudflare D1 / SQLite).
-- Designed to keep D1 free-tier WRITES low (100k rows/day): one row per player save, no extra indexes.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,            -- Discord user id
  name TEXT NOT NULL,             -- Discord display name
  avatar TEXT NOT NULL DEFAULT '',-- full avatar URL
  created INTEGER NOT NULL,
  public INTEGER NOT NULL DEFAULT 1,  -- 1 = shows on leaderboards and has a viewable profile
  banned INTEGER NOT NULL DEFAULT 0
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
