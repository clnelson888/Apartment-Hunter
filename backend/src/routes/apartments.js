const express = require('express');
const path = require('path');
const fs = require('fs');
const db = require('../db/database');
const { geocodeAddress } = require('../services/geocoder');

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
  'complex_id',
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

function attachComplex(apt, complexById) {
  return { ...apt, complex: apt.complex_id ? (complexById[apt.complex_id] || null) : null };
}

function getAllComplexesById() {
  const complexes = db.prepare('SELECT * FROM complexes').all();
  return Object.fromEntries(complexes.map((c) => [c.id, c]));
}

// ─── GET /api/apartments ──────────────────────────────────────────────────────

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM apartments ORDER BY created_at DESC').all();
  const complexById = getAllComplexesById();
  res.json(rows.map((r) => attachComplex(enrichApartment(r), complexById)));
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
  const complexById = getAllComplexesById();
  res.json(rows.map((r) => attachComplex(enrichApartment(r), complexById)));
});

// ─── GET /api/apartments/:id ──────────────────────────────────────────────────

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM apartments WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Apartment not found' });
  const complexById = getAllComplexesById();
  res.json(attachComplex(enrichApartment(row), complexById));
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
  const newId = info.lastInsertRowid;
  const created = db.prepare('SELECT * FROM apartments WHERE id = ?').get(newId);
  const complexById = getAllComplexesById();

  // Fire-and-forget geocoding
  if (data.address) {
    geocodeAddress(data.address)
      .then((coords) => {
        if (coords) {
          db.prepare('UPDATE apartments SET latitude = ?, longitude = ? WHERE id = ?')
            .run(coords.lat, coords.lng, newId);
        }
      })
      .catch(() => {});
  }

  res.status(201).json(attachComplex(enrichApartment(created), complexById));
});

// ─── PUT /api/apartments/:id ──────────────────────────────────────────────────

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM apartments WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Apartment not found' });

  const data = pickAllowed(req.body);
  data.updated_at = new Date().toISOString();

  // Re-geocode if address is changing
  const currentApt = db.prepare('SELECT address FROM apartments WHERE id = ?').get(req.params.id);
  const addressChanged = 'address' in data && data.address !== currentApt.address;

  const setClause = Object.keys(data).map((k) => `${k} = ?`).join(', ');
  const vals = [...Object.values(data), req.params.id];
  db.prepare(`UPDATE apartments SET ${setClause} WHERE id = ?`).run(...vals);

  if (addressChanged && data.address) {
    geocodeAddress(data.address)
      .then((coords) => {
        if (coords) {
          db.prepare('UPDATE apartments SET latitude = ?, longitude = ? WHERE id = ?')
            .run(coords.lat, coords.lng, req.params.id);
        } else {
          db.prepare('UPDATE apartments SET latitude = NULL, longitude = NULL WHERE id = ?')
            .run(req.params.id);
        }
      })
      .catch(() => {});
  }

  const updated = db.prepare('SELECT * FROM apartments WHERE id = ?').get(req.params.id);
  const complexById = getAllComplexesById();
  res.json(attachComplex(enrichApartment(updated), complexById));
});

// ─── DELETE /api/apartments/:id ───────────────────────────────────────────────

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM apartments WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Apartment not found' });
  db.prepare('DELETE FROM apartments WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── POST /api/apartments/:id/duplicate ───────────────────────────────────────

router.post('/:id/duplicate', (req, res) => {
  const src = db.prepare('SELECT * FROM apartments WHERE id = ?').get(req.params.id);
  if (!src) return res.status(404).json({ error: 'Apartment not found' });
  const { id, created_at, updated_at, ...fields } = src;
  fields.nickname = `${fields.nickname} (Copy)`;
  const cols = Object.keys(fields);
  const info = db.prepare(
    `INSERT INTO apartments (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`
  ).run(...Object.values(fields));
  const created = db.prepare('SELECT * FROM apartments WHERE id = ?').get(info.lastInsertRowid);
  const complexById = getAllComplexesById();
  res.status(201).json(attachComplex(enrichApartment(created), complexById));
});

// ─── POST /api/apartments/:id/images/upload ───────────────────────────────────

router.post('/:id/images/upload', (req, res, next) => {
  const upload = req.app.locals.upload;
  upload.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, (req, res) => {
  const apt = db.prepare('SELECT id, images FROM apartments WHERE id = ?').get(req.params.id);
  if (!apt) return res.status(404).json({ error: 'Apartment not found' });
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

  const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
  const filename = `apt-${apt.id}-${Date.now()}${ext}`;
  const destPath = path.join(uploadsDir, filename);
  fs.renameSync(req.file.path, destPath);

  const imageUrl = `/uploads/${filename}`;
  const images = (() => { try { return JSON.parse(apt.images || '[]'); } catch { return []; } })();
  images.push(imageUrl);
  db.prepare('UPDATE apartments SET images = ? WHERE id = ?').run(JSON.stringify(images), apt.id);

  res.json({ url: imageUrl, images });
});

// ─── DELETE /api/apartments/:id/images ────────────────────────────────────────

router.delete('/:id/images', (req, res) => {
  const apt = db.prepare('SELECT id, images FROM apartments WHERE id = ?').get(req.params.id);
  if (!apt) return res.status(404).json({ error: 'Apartment not found' });
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'url is required' });

  const images = (() => { try { return JSON.parse(apt.images || '[]'); } catch { return []; } })();
  const filtered = images.filter((u) => u !== url);
  db.prepare('UPDATE apartments SET images = ? WHERE id = ?').run(JSON.stringify(filtered), apt.id);

  // Delete local file if it's an uploaded file
  if (url.startsWith('/uploads/')) {
    const filePath = path.join(__dirname, '..', '..', url);
    fs.unlink(filePath, () => {}); // ignore error if file missing
  }

  res.json({ images: filtered });
});

module.exports = router;
