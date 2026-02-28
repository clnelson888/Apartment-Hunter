const express = require('express');
const db = require('../db/database');

const router = express.Router();

// ─── Helpers ──────────────────────────────────────────────────────────────────

const FEE_FIELDS = [
  'fee_parking', 'fee_trash', 'fee_pet', 'fee_internet',
  'fee_electricity', 'fee_gas', 'fee_water', 'fee_sewer',
  'fee_renter_insurance', 'fee_storage', 'fee_amenity', 'fee_laundry', 'fee_other',
];

function computeTotalMonthly(apt) {
  return (apt.base_rent || 0) + FEE_FIELDS.reduce((sum, f) => sum + (apt[f] || 0), 0);
}

function enrichApartment(apt) {
  return {
    ...apt,
    total_monthly: computeTotalMonthly(apt),
    images: (() => { try { return JSON.parse(apt.images || '[]'); } catch { return []; } })(),
  };
}

const ALLOWED_FIELDS = [
  'nickname', 'address', 'unit_number', 'floor', 'source_url', 'status',
  'bedrooms', 'bathrooms', 'sqft', 'available_date', 'lease_term_months',
  'application_fee', 'deposit', 'deposit_refundable', 'base_rent',
  ...FEE_FIELDS,
  'fee_other_description',
  'parking_type', 'parking_spots',
  'pet_friendly', 'pet_deposit', 'pet_restrictions',
  'has_gym', 'has_pool', 'has_in_unit_laundry', 'has_laundry_in_building',
  'has_dishwasher', 'has_ac', 'has_heat', 'has_balcony', 'has_yard',
  'has_storage', 'has_ev_charging', 'has_concierge', 'furnished', 'smoking_allowed',
  'commute_work_address', 'commute_departure_time',
  'commute_drive_minutes', 'commute_transit_minutes', 'commute_walk_minutes',
  'commute_bike_minutes', 'commute_source', 'commute_last_calculated',
  'personal_rating', 'pros', 'cons', 'notes', 'images',
];

function pickAllowed(body) {
  const out = {};
  for (const key of ALLOWED_FIELDS) {
    if (key in body) {
      if (key === 'images') {
        out[key] = Array.isArray(body[key]) ? JSON.stringify(body[key]) : body[key];
      } else {
        out[key] = body[key];
      }
    }
  }
  return out;
}

// ─── GET /api/apartments ──────────────────────────────────────────────────────

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM apartments ORDER BY created_at DESC').all();
  res.json(rows.map(enrichApartment));
});

// ─── POST /api/apartments/compare ────────────────────────────────────────────
// Must come before /:id to avoid route conflict

router.post('/compare', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length < 2) {
    return res.status(400).json({ error: 'Provide at least 2 apartment IDs' });
  }
  const placeholders = ids.map(() => '?').join(',');
  const rows = db.prepare(`SELECT * FROM apartments WHERE id IN (${placeholders})`).all(...ids);
  if (!rows.length) return res.status(404).json({ error: 'No apartments found' });
  res.json(rows.map(enrichApartment));
});

// ─── GET /api/apartments/:id ──────────────────────────────────────────────────

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM apartments WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Apartment not found' });
  res.json(enrichApartment(row));
});

// ─── POST /api/apartments ─────────────────────────────────────────────────────

router.post('/', (req, res) => {
  const data = pickAllowed(req.body);
  if (!data.nickname) return res.status(400).json({ error: 'nickname is required' });
  if (data.base_rent === undefined) data.base_rent = 0;

  const cols = Object.keys(data);
  const vals = Object.values(data);
  const placeholders = cols.map(() => '?').join(', ');
  const sql = `INSERT INTO apartments (${cols.join(', ')}) VALUES (${placeholders})`;

  const info = db.prepare(sql).run(...vals);
  const created = db.prepare('SELECT * FROM apartments WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(enrichApartment(created));
});

// ─── PUT /api/apartments/:id ──────────────────────────────────────────────────

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM apartments WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Apartment not found' });

  const data = pickAllowed(req.body);
  data.updated_at = new Date().toISOString();

  const setClause = Object.keys(data).map((k) => `${k} = ?`).join(', ');
  const vals = [...Object.values(data), req.params.id];
  db.prepare(`UPDATE apartments SET ${setClause} WHERE id = ?`).run(...vals);

  const updated = db.prepare('SELECT * FROM apartments WHERE id = ?').get(req.params.id);
  res.json(enrichApartment(updated));
});

// ─── DELETE /api/apartments/:id ───────────────────────────────────────────────

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM apartments WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Apartment not found' });
  db.prepare('DELETE FROM apartments WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
