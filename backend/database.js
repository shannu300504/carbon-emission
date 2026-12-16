const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const relativeDbPath = process.env.DB_PATH || "data/carbon.db";
const dbPath = path.resolve(__dirname, relativeDbPath);

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath, { timeout: 5000 });

// Production concurrency & safety pragmas
db.pragma("journal_mode = WAL");
db.pragma("synchronous = NORMAL");
db.pragma("foreign_keys = ON");

// Schema & index initialization
db.exec(`
  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity TEXT NOT NULL,
    value REAL NOT NULL CHECK(value >= 0),
    emission REAL NOT NULL CHECK(emission >= 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_activities_created_at
  ON activities (created_at DESC, id DESC);
`);

console.log(`Connected to SQLite database at ${dbPath}`);

module.exports = db;
