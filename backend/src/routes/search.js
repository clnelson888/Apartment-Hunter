const express = require('express');
const { searchListings } = require('../services/rentcast');

const router = express.Router();

// POST /api/search/rentcast
router.post('/rentcast', async (req, res) => {
  const { city, state, zipCode, bedrooms, minRent, maxRent, limit } = req.body;

  // Require at least city+state or zipCode
  const hasLocation = (city && state) || zipCode;
  if (!hasLocation) {
    return res.status(400).json({ error: 'Provide city + state, or a zip code.' });
  }

  try {
    const listings = await searchListings({ city, state, zipCode, bedrooms, minRent, maxRent, limit });
    res.json({ success: true, count: listings.length, listings });
  } catch (err) {
    const status = err.response?.status === 401 ? 401 : 422;
    res.status(status).json({ success: false, error: err.response?.data?.message || err.message });
  }
});

module.exports = router;
