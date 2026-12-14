import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

// The database file lives in server/data/ and is ignored by Git.
// Set DB_FILE to ":memory:" for a throwaway database (useful in tests).
const file = process.env.DB_FILE ?? path.resolve("data", "app.sqlite");

if (file !== ":memory:") {
  fs.mkdirSync(path.dirname(file), { recursive: true });
}

export const db = new Database(file);
db.pragma("foreign_keys = ON");

// Create your tables here, or replace this file with an ORM of your choice.
