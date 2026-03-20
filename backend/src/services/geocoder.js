const axios = require('axios');

/**
 * Geocode an address using Nominatim (OpenStreetMap).
 * Returns { lat, lng } or null if the address could not be geocoded.
 * Callers must handle null gracefully.
 *
 * Note: Nominatim's ToS requires at most 1 request/second.
 * For batch operations, add a 1100ms delay between calls.
 */
async function geocodeAddress(address) {
  const resp = await axios.get('https://nominatim.openstreetmap.org/search', {
    params: { q: address, format: 'json', limit: 1 },
    headers: { 'User-Agent': 'ApartmentHunterApp/1.0' },
    timeout: 8000,
  });
  const results = resp.data;
  if (!results || results.length === 0) return null;
  return { lat: parseFloat(results[0].lat), lng: parseFloat(results[0].lon) };
}

module.exports = { geocodeAddress };
