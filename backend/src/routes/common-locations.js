const express = require('express');
const db = require('../db/database');
const { geocodeAddress } = require('../services/geocoder');
const { getCommuteTimes, osrmRouteWithGeometry } = require('../services/commute');

const router = express.Router();

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// ─── GET /api/common-locations ────────────────────────────────────────────────
// Returns all locations with their stored commute data for all apartments.

router.get('/', (req, res) => {
  const locations = db.prepare('SELECT * FROM common_locations ORDER BY name ASC').all();
  const commutes = db.prepare('SELECT * FROM common_location_commutes').all();

  const commutesByLocation = {};
  for (const c of commutes) {
    if (!commutesByLocation[c.location_id]) commutesByLocation[c.location_id] = [];
    commutesByLocation[c.location_id].push(c);
  }

  res.json(locations.map((loc) => ({
    ...loc,
    commutes: commutesByLocation[loc.id] || [],
  })));
});

// ─── POST /api/common-locations ───────────────────────────────────────────────

router.post('/', async (req, res) => {
  const { name, address, category } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  if (!address) return res.status(400).json({ error: 'address is required' });

  let lat = null, lng = null;
  try {
    const coords = await geocodeAddress(address);
    if (coords) { lat = coords.lat; lng = coords.lng; }
  } catch (_) {}

  const info = db.prepare(
    'INSERT INTO common_locations (name, address, category, latitude, longitude) VALUES (?, ?, ?, ?, ?)'
  ).run(name, address, category || '', lat, lng);

  const created = db.prepare('SELECT * FROM common_locations WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ...created, commutes: [] });
});

// ─── PUT /api/common-locations/:id ───────────────────────────────────────────

router.put('/:id', async (req, res) => {
  const existing = db.prepare('SELECT * FROM common_locations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Location not found' });

  const { name, address, category } = req.body;
  const updates = {};
  if (name !== undefined)     updates.name = name;
  if (category !== undefined) updates.category = category;
  if (address !== undefined)  updates.address = address;

  // Re-geocode if address changed
  if (address !== undefined && address !== existing.address) {
    try {
      const coords = await geocodeAddress(address);
      updates.latitude  = coords ? coords.lat : null;
      updates.longitude = coords ? coords.lng : null;
    } catch (_) {
      updates.latitude  = null;
      updates.longitude = null;
    }
  }

  if (Object.keys(updates).length === 0) {
    return res.json(existing);
  }

  const setClause = Object.keys(updates).map((k) => `${k} = ?`).join(', ');
  db.prepare(`UPDATE common_locations SET ${setClause} WHERE id = ?`)
    .run(...Object.values(updates), req.params.id);

  const updated = db.prepare('SELECT * FROM common_locations WHERE id = ?').get(req.params.id);
  const commutes = db.prepare('SELECT * FROM common_location_commutes WHERE location_id = ?').all(req.params.id);
  res.json({ ...updated, commutes });
});

// ─── DELETE /api/common-locations/:id ────────────────────────────────────────

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM common_locations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Location not found' });
  db.prepare('DELETE FROM common_locations WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── POST /api/common-locations/:id/calculate-commutes ───────────────────────
// Calculates commute from every geocoded apartment to this location.

router.post('/:id/calculate-commutes', async (req, res) => {
  const location = db.prepare('SELECT * FROM common_locations WHERE id = ?').get(req.params.id);
  if (!location) return res.status(404).json({ error: 'Location not found' });
  if (!location.address) return res.status(400).json({ error: 'Location has no address' });

  const apartments = db.prepare(
    'SELECT id, address, latitude, longitude FROM apartments WHERE address != \'\''
  ).all();

  const settings = getSettings();
  const googleApiKey = settings.google_maps_api_key || '';

  const results = { processed: apartments.length, succeeded: 0, failed: [] };

  for (const apt of apartments) {
    try {
      const times = await getCommuteTimes(apt.address, location.address, '08:00', googleApiKey);
      db.prepare(`
        INSERT INTO common_location_commutes
          (apartment_id, location_id, drive_minutes, walk_minutes, bike_minutes, source, calculated_at)
        VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(apartment_id, location_id) DO UPDATE SET
          drive_minutes = excluded.drive_minutes,
          walk_minutes  = excluded.walk_minutes,
          bike_minutes  = excluded.bike_minutes,
          source        = excluded.source,
          calculated_at = excluded.calculated_at
      `).run(
        apt.id, location.id,
        times.drive_minutes, times.walk_minutes, times.bike_minutes,
        times.source
      );
      results.succeeded++;
    } catch (err) {
      results.failed.push({ apartment_id: apt.id, error: err.message });
    }
  }

  res.json(results);
});

// ─── GET /api/common-locations/:id/route ─────────────────────────────────────
// Returns OSRM route geometry between a location and an apartment.
// Query: ?apartmentId=N&mode=driving|walking|cycling

router.get('/:id/route', async (req, res) => {
  const { apartmentId, mode = 'driving' } = req.query;
  if (!apartmentId) return res.status(400).json({ error: 'apartmentId is required' });

  const location = db.prepare('SELECT * FROM common_locations WHERE id = ?').get(req.params.id);
  if (!location) return res.status(404).json({ error: 'Location not found' });
  if (!location.latitude || !location.longitude) {
    return res.status(400).json({ error: 'Location has no coordinates' });
  }

  const apt = db.prepare('SELECT id, latitude, longitude FROM apartments WHERE id = ?').get(apartmentId);
  if (!apt) return res.status(404).json({ error: 'Apartment not found' });
  if (!apt.latitude || !apt.longitude) {
    return res.status(400).json({ error: 'Apartment has no coordinates' });
  }

  try {
    const route = await osrmRouteWithGeometry(
      { lat: apt.latitude, lng: apt.longitude },
      { lat: location.latitude, lng: location.longitude },
      mode
    );
    res.json(route);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
