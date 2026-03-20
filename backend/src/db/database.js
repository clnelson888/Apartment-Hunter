const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, '../../data');
const DB_PATH = path.join(DATA_DIR, 'apartments.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

// Initialize schema (idempotent — uses IF NOT EXISTS and INSERT OR IGNORE)
const schema = fs.readFileSync(SCHEMA_PATH, 'utf-8');
db.exec(schema);

// Idempotent column migrations
const aptCols = db.prepare('PRAGMA table_info(apartments)').all().map((c) => c.name);
if (!aptCols.includes('complex_id')) {
  db.exec('ALTER TABLE apartments ADD COLUMN complex_id INTEGER REFERENCES complexes(id) ON DELETE SET NULL');
}

const complexCols = db.prepare('PRAGMA table_info(complexes)').all().map((c) => c.name);
if (!complexCols.includes('template')) {
  db.exec("ALTER TABLE complexes ADD COLUMN template TEXT DEFAULT '{}'");
}

if (!aptCols.includes('latitude'))  db.exec('ALTER TABLE apartments ADD COLUMN latitude REAL');
if (!aptCols.includes('longitude')) db.exec('ALTER TABLE apartments ADD COLUMN longitude REAL');

module.exports = db;
