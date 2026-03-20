const axios = require('axios');
const { geocodeAddress } = require('./geocoder');

// ─── OSRM routing (free, no key needed) ──────────────────────────────────────

async function osrmRoute(originCoords, destCoords, profile = 'driving') {
  // OSRM profiles: driving, walking, cycling
  const profileMap = { driving: 'driving', walking: 'walking', cycling: 'cycling', transit: 'driving' };
  const osrmProfile = profileMap[profile] || 'driving';
  const url =
    `https://router.project-osrm.org/route/v1/${osrmProfile}/` +
    `${originCoords.lng},${originCoords.lat};${destCoords.lng},${destCoords.lat}` +
    `?overview=false&steps=false`;

  const resp = await axios.get(url, { timeout: 10000 });
  const route = resp.data?.routes?.[0];
  if (!route) throw new Error('No route found');
  return {
    duration_seconds: route.duration,
    distance_meters: route.distance,
  };
}

/**
 * Fetch a route with full GeoJSON geometry for map display.
 * Returns { duration_seconds, distance_meters, geometry } where geometry is a
 * GeoJSON LineString { type: 'LineString', coordinates: [[lng, lat], ...] }.
 * Note: Leaflet expects [lat, lng] — callers must swap coordinates.
 */
async function osrmRouteWithGeometry(originCoords, destCoords, profile = 'driving') {
  const profileMap = { driving: 'driving', walking: 'walking', cycling: 'cycling' };
  const osrmProfile = profileMap[profile] || 'driving';
  const url =
    `https://router.project-osrm.org/route/v1/${osrmProfile}/` +
    `${originCoords.lng},${originCoords.lat};${destCoords.lng},${destCoords.lat}` +
    `?overview=full&geometries=geojson&steps=false`;

  const resp = await axios.get(url, { timeout: 10000 });
  const route = resp.data?.routes?.[0];
  if (!route) throw new Error('No route found');
  return {
    duration_seconds: route.duration,
    distance_meters: route.distance,
    geometry: route.geometry, // GeoJSON LineString
  };
}

// ─── Google Maps Distance Matrix ──────────────────────────────────────────────

function toUnixTimestamp(timeStr, dayOffset = 1) {
  // timeStr = "08:00", dayOffset = days from now (1 = tomorrow)
  const now = new Date();
  const target = new Date(now);
  target.setDate(now.getDate() + dayOffset);
  const [hours, minutes] = timeStr.split(':').map(Number);
  target.setHours(hours, minutes, 0, 0);
  // Ensure it's a future weekday (skip to Monday if weekend)
  while (target.getDay() === 0 || target.getDay() === 6) {
    target.setDate(target.getDate() + 1);
  }
  if (target <= Date.now()) target.setDate(target.getDate() + 7);
  return Math.floor(target.getTime() / 1000);
}

async function googleMapsCommute(origin, destination, departureTime, apiKey) {
  const modes = ['driving', 'transit', 'walking', 'bicycling'];
  const results = {};
  const departureUnix = toUnixTimestamp(departureTime);

  await Promise.allSettled(
    modes.map(async (mode) => {
      const params = {
        origins: origin,
        destinations: destination,
        mode,
        key: apiKey,
        ...(mode === 'driving' || mode === 'transit'
          ? { departure_time: departureUnix, traffic_model: 'best_guess' }
          : {}),
      };
      try {
        const resp = await axios.get(
          'https://maps.googleapis.com/maps/api/distancematrix/json',
          { params, timeout: 10000 }
        );
        const element = resp.data?.rows?.[0]?.elements?.[0];
        if (element?.status === 'OK') {
          const seconds =
            element.duration_in_traffic?.value || element.duration?.value || 0;
          results[mode] = Math.round(seconds / 60);
        }
      } catch (_) {}
    })
  );

  return {
    drive_minutes: results.driving ?? null,
    transit_minutes: results.transit ?? null,
    walk_minutes: results.walking ?? null,
    bike_minutes: results.bicycling ?? null,
    source: 'google',
  };
}

// ─── Main commute function ─────────────────────────────────────────────────────

async function getCommuteTimes(origin, destination, departureTime, googleApiKey) {
  if (!origin || !destination) {
    throw new Error('Origin and destination are required');
  }

  // Try Google Maps if API key is provided
  if (googleApiKey && googleApiKey.trim()) {
    try {
      return await googleMapsCommute(origin, destination, departureTime || '08:00', googleApiKey.trim());
    } catch (err) {
      console.warn('Google Maps API failed, falling back to OSRM:', err.message);
    }
  }

  // OSRM fallback (driving only — no live traffic)
  try {
    const [originCoords, destCoords] = await Promise.all([
      geocodeAddress(origin),
      geocodeAddress(destination),
    ]);

    if (!originCoords) throw new Error(`Could not geocode origin: "${origin}"`);
    if (!destCoords) throw new Error(`Could not geocode destination: "${destination}"`);

    const [drivingRoute, walkingRoute, cyclingRoute] = await Promise.allSettled([
      osrmRoute(originCoords, destCoords, 'driving'),
      osrmRoute(originCoords, destCoords, 'walking'),
      osrmRoute(originCoords, destCoords, 'cycling'),
    ]);

    return {
      drive_minutes: drivingRoute.status === 'fulfilled'
        ? Math.round(drivingRoute.value.duration_seconds / 60) : null,
      transit_minutes: null, // OSRM doesn't support transit
      walk_minutes: walkingRoute.status === 'fulfilled'
        ? Math.round(walkingRoute.value.duration_seconds / 60) : null,
      bike_minutes: cyclingRoute.status === 'fulfilled'
        ? Math.round(cyclingRoute.value.duration_seconds / 60) : null,
      source: 'osrm',
    };
  } catch (err) {
    throw new Error(`Commute calculation failed: ${err.message}`);
  }
}

module.exports = { getCommuteTimes, osrmRouteWithGeometry };
