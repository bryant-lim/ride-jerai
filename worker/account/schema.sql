-- Kayuh accounts. No email address is kept: only Google's number for the account and the first name.
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, sub TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '', made INTEGER NOT NULL, prefs TEXT, at INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL, until INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user);
CREATE TABLE IF NOT EXISTS rides (user TEXT NOT NULL, id INTEGER NOT NULL, info TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (user, id)) WITHOUT ROWID;
-- The first riders to sign in and ride. A number is given once and never again: deleting an account only empties its row. seal: see pass in account.js
CREATE TABLE IF NOT EXISTS early (no INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT UNIQUE, at INTEGER NOT NULL, seal TEXT NOT NULL);
