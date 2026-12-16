import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const databasePath: string =
  process.env.DB_FILE === ":memory:"
    ? ":memory:"
    : process.env.DB_FILE ||
      fileURLToPath(new URL("../data/app.sqlite", import.meta.url));

if (databasePath !== ":memory:") {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
}

export const db = new Database(databasePath);

db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 100),
    description TEXT NOT NULL CHECK(length(trim(description)) > 0),
    requester_email TEXT NOT NULL,
    priority TEXT NOT NULL CHECK(priority IN ('low', 'medium', 'high')),
    status TEXT NOT NULL DEFAULT 'open'
      CHECK(status IN ('open', 'in_progress', 'resolved')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER NOT NULL,
    content TEXT NOT NULL CHECK(length(trim(content)) > 0),
    created_at TEXT NOT NULL,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_tickets_created_at
  ON tickets(created_at DESC);

  CREATE INDEX IF NOT EXISTS idx_tickets_status
  ON tickets(status);

  CREATE INDEX IF NOT EXISTS idx_comments_ticket_id
  ON comments(ticket_id, created_at ASC);
`);
