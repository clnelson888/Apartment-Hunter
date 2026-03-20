const express = require('express');
const db = require('../db/database');

const router = express.Router();

function parseTemplate(c) {
  return {
    ...c,
    template: (() => { try { return JSON.parse(c.template || '{}'); } catch { return {}; } })(),
  };
}

// ─── GET /api/complexes ───────────────────────────────────────────────────────

router.get('/', (req, res) => {
  const complexes = db.prepare('SELECT * FROM complexes ORDER BY name ASC').all();
  const counts = db.prepare(
    'SELECT complex_id, COUNT(*) as count FROM apartments WHERE complex_id IS NOT NULL GROUP BY complex_id'
  ).all();
  const countById = Object.fromEntries(counts.map((r) => [r.complex_id, r.count]));
  res.json(complexes.map((c) => ({ ...parseTemplate(c), apartment_count: countById[c.id] || 0 })));
});

// ─── GET /api/complexes/:id ───────────────────────────────────────────────────

router.get('/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM complexes WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Complex not found' });
  const count = db.prepare('SELECT COUNT(*) as count FROM apartments WHERE complex_id = ?').get(req.params.id);
  res.json({ ...parseTemplate(c), apartment_count: count.count });
});

// ─── POST /api/complexes ──────────────────────────────────────────────────────

router.post('/', (req, res) => {
  const { name, address = '', website = '', template = {} } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'name is required' });
  const info = db.prepare(
    'INSERT INTO complexes (name, address, website, template) VALUES (?, ?, ?, ?)'
  ).run(name.trim(), address, website, JSON.stringify(template));
  const created = db.prepare('SELECT * FROM complexes WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ...parseTemplate(created), apartment_count: 0 });
});

// ─── PUT /api/complexes/:id ───────────────────────────────────────────────────

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM complexes WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Complex not found' });

  const fields = {};
  if ('name' in req.body) fields.name = req.body.name;
  if ('address' in req.body) fields.address = req.body.address;
  if ('website' in req.body) fields.website = req.body.website;
  if ('template' in req.body) fields.template = JSON.stringify(req.body.template || {});

  if (!Object.keys(fields).length) return res.status(400).json({ error: 'No valid fields provided' });

  const setClause = Object.keys(fields).map((k) => `${k} = ?`).join(', ');
  db.prepare(`UPDATE complexes SET ${setClause} WHERE id = ?`).run(...Object.values(fields), req.params.id);

  const updated = db.prepare('SELECT * FROM complexes WHERE id = ?').get(req.params.id);
  const count = db.prepare('SELECT COUNT(*) as count FROM apartments WHERE complex_id = ?').get(req.params.id);
  res.json({ ...parseTemplate(updated), apartment_count: count.count });
});

// ─── DELETE /api/complexes/:id ────────────────────────────────────────────────

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM complexes WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Complex not found' });
  // FK ON DELETE SET NULL will null out apartments.complex_id automatically
  db.prepare('DELETE FROM complexes WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
