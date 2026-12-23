import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { hashPassword } from "./password";

let db: DatabaseSync | undefined;

/** Opens the SQLite file (creating it and its tables on first use). */
export function getDb() {
  if (db) return db;

  const dir = path.join(process.env.STORAGE_DIR || "./storage", "db");
  mkdirSync(dir, { recursive: true });
  const d = new DatabaseSync(path.join(dir, "labels.db"));
  d.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS labels (
      code TEXT PRIMARY KEY,
      prefix TEXT NOT NULL,
      shipment TEXT NOT NULL,
      mark TEXT NOT NULL,
      date TEXT NOT NULL,
      unit TEXT NOT NULL,
      ctn TEXT NOT NULL,
      tw TEXT NOT NULL,
      pw TEXT NOT NULL,
      nw TEXT NOT NULL,
      shop TEXT NOT NULL,
      item TEXT NOT NULL,
      print_count INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_by TEXT,
      updated_at TEXT,
      last_printed_at TEXT
    );
    PRAGMA foreign_keys = ON;
  `);

  // First start: create the admin account from the environment.
  const { n } = d.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  const password = process.env.ADMIN_PASSWORD;
  if (n === 0 && password) {
    d.prepare("INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 1)").run(
      process.env.ADMIN_USERNAME || "admin",
      hashPassword(password),
    );
  }

  db = d;
  return d;
}

/** True until the first account exists (ADMIN_PASSWORD not set yet). */
export function needsSetup() {
  const { n } = getDb().prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  return n === 0;
}
