const express = require('express');
const db = require('../db/database');
const { geocodeAddress } = require('../services/geocoder');

const router = express.Router();

// ─── POST /api/geocode/single ─────────────────────────────────────────────────
// Geocode a single address. Returns { lat, lng } or { error }.

router.post('/single', async (req, res) => {
  const { address } = req.body;
  if (!address) return res.status(400).json({ error: 'address is required' });
  try {
    const coords = await geocodeAddress(address);
    if (!coords) return res.status(404).json({ error: 'Could not geocode address' });
    res.json(coords);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/geocode/batch ──────────────────────────────────────────────────
// Geocode apartments that are missing coordinates.
// Body: { ids?: number[] }  — if omitted, processes all apartments with null lat/lng.
// Respects Nominatim's 1 req/s rate limit with a 1100ms delay between calls.

router.post('/batch', async (req, res) => {
  const { ids } = req.body;

  let apartments;
  if (ids && Array.isArray(ids) && ids.length > 0) {
    const placeholders = ids.map(() => '?').join(',');
    apartments = db.prepare(
      `SELECT id, address, latitude FROM apartments WHERE id IN (${placeholders}) AND address != ''`
    ).all(...ids);
  } else {
    apartments = db.prepare(
      `SELECT id, address, latitude FROM apartments WHERE (latitude IS NULL) AND address != ''`
    ).all();
  }

  const results = { processed: apartments.length, succeeded: 0, failed: [] };

  for (let i = 0; i < apartments.length; i++) {
    const apt = apartments[i];
    try {
      const coords = await geocodeAddress(apt.address);
      if (coords) {
        db.prepare('UPDATE apartments SET latitude = ?, longitude = ? WHERE id = ?')
          .run(coords.lat, coords.lng, apt.id);
        results.succeeded++;
      } else {
        results.failed.push({ id: apt.id, address: apt.address, error: 'No results' });
      }
    } catch (err) {
      results.failed.push({ id: apt.id, address: apt.address, error: err.message });
    }

    // Rate limit: 1 request per second (Nominatim ToS), skip delay after last item
    if (i < apartments.length - 1) {
      await new Promise((r) => setTimeout(r, 1100));
    }
  }

  res.json(results);
});

module.exports = router;
