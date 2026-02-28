const express = require('express');
const db = require('../db/database');
const { getCommuteTimes } = require('../services/commute');

const router = express.Router();

// POST /api/commute
// Body: { origin, destination, departureTime, apartmentId? }
// Calculates commute and optionally saves to apartment record
router.post('/', async (req, res) => {
  const { origin, destination, departureTime, apartmentId } = req.body;
  if (!origin || !destination) {
    return res.status(400).json({ error: 'origin and destination are required' });
  }

  const settingRow = db.prepare("SELECT value FROM settings WHERE key = 'google_maps_api_key'").get();
  const googleApiKey = settingRow?.value || '';

  try {
    const result = await getCommuteTimes(origin, destination, departureTime || '08:00', googleApiKey);

    // Optionally persist the commute data back to the apartment
    if (apartmentId) {
      const existing = db.prepare('SELECT id FROM apartments WHERE id = ?').get(apartmentId);
      if (existing) {
        db.prepare(`
          UPDATE apartments SET
            commute_work_address = ?,
            commute_departure_time = ?,
            commute_drive_minutes = ?,
            commute_transit_minutes = ?,
            commute_walk_minutes = ?,
            commute_bike_minutes = ?,
            commute_source = ?,
            commute_last_calculated = datetime('now'),
            updated_at = datetime('now')
          WHERE id = ?
        `).run(
          destination,
          departureTime || '08:00',
          result.drive_minutes,
          result.transit_minutes,
          result.walk_minutes,
          result.bike_minutes,
          result.source,
          apartmentId
        );
      }
    }

    res.json(result);
  } catch (err) {
    res.status(422).json({ error: err.message });
  }
});

module.exports = router;
