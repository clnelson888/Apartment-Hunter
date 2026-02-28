const express = require('express');
const { scrapeApartment } = require('../services/scraper');

const router = express.Router();

// POST /api/scrape
router.post('/', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'url is required' });

  try {
    new URL(url); // validate URL format
  } catch {
    return res.status(400).json({ error: 'Invalid URL format' });
  }

  try {
    const data = await scrapeApartment(url);
    res.json({ success: true, data });
  } catch (err) {
    res.status(422).json({ success: false, error: err.message, data: { source_url: url } });
  }
});

module.exports = router;
