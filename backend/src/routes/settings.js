const express = require('express');
const db = require('../db/database');

const router = express.Router();

// GET /api/settings — returns all settings as { key: value } object
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  rows.forEach((r) => { out[r.key] = r.value; });
  res.json(out);
});

// PUT /api/settings — bulk upsert { key: value } pairs
router.put('/', (req, res) => {
  const body = req.body;
  if (typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Body must be a key-value object' });
  }

  const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const upsertMany = db.transaction((pairs) => {
    for (const [key, value] of pairs) upsert.run(key, String(value ?? ''));
  });

  upsertMany(Object.entries(body));

  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  rows.forEach((r) => { out[r.key] = r.value; });
  res.json(out);
});

module.exports = router;
