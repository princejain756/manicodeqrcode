import { createRequire } from 'node:module'
import path from 'node:path'
import fs from 'node:fs'

const require = createRequire(import.meta.url)
const Database = require('better-sqlite3')

const dataDir = path.resolve(process.cwd(), 'data')
const dbPath = path.join(dataDir, 'app.db')
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir)

export const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL,
    ip TEXT,
    user_agent TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`)

export function getUserByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username)
}

export function insertUser(username, password_hash) {
  return db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(username, password_hash)
}

export function upsertAdmin(username, password_hash) {
  const existing = getUserByUsername(username)
  if (!existing) {
    insertUser(username, password_hash)
    return getUserByUsername(username)
  }
  return existing
}

export function createSession({ id, user_id, expires_at, ip, user_agent }) {
  db.prepare('INSERT INTO sessions (id, user_id, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?)')
    .run(id, user_id, expires_at, ip || null, user_agent || null)
}

export function getSession(id) {
  return db.prepare('SELECT * FROM sessions WHERE id = ?').get(id)
}

export function deleteSession(id) {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id)
}

export function deleteExpiredSessions() {
  db.exec("DELETE FROM sessions WHERE expires_at <= datetime('now')")
}

