const axios = require('axios');
const db = require('../db/database');

const BASE_URL = 'https://api.rentcast.io/v1';

function getApiKey() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'rentcast_api_key'").get();
  return row?.value?.trim() || null;
}

/**
 * Search rental listings via RentCast API.
 * At least one of city+state or zipCode is required.
 */
async function searchListings({ city, state, zipCode, bedrooms, minRent, maxRent, limit = 50 }) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('RentCast API key not configured. Add it in Settings.');

  const params = { limit, status: 'Active' };
  if (city) params.city = city;
  if (state) params.state = state;
  if (zipCode) params.zipCode = zipCode;
  if (bedrooms != null && bedrooms !== '') params.bedrooms = bedrooms;
  if (minRent) params.minPrice = minRent;
  if (maxRent) params.maxPrice = maxRent;

  const resp = await axios.get(`${BASE_URL}/listings/rental/long-term`, {
    headers: { 'X-Api-Key': apiKey },
    params,
    timeout: 15000,
  });

  const listings = Array.isArray(resp.data) ? resp.data : [];
  return listings.map(mapToApartment);
}

function mapToApartment(listing) {
  return {
    nickname: listing.addressLine1 || listing.formattedAddress || 'Unknown',
    address: listing.formattedAddress || '',
    bedrooms: listing.bedrooms ?? null,
    bathrooms: listing.bathrooms ?? null,
    sqft: listing.squareFootage ?? null,
    base_rent: listing.price ?? null,
    source_url: listing.listingUrl || '',
    // Metadata surfaced in the search UI but not stored in the DB
    _rentcast_id: listing.id,
    _days_on_market: listing.daysOnMarket,
    _listed_date: listing.listedDate,
    _property_type: listing.propertyType,
    _status: listing.status,
    _city: listing.city,
    _state: listing.state,
    _zip: listing.zipCode,
    _lat: listing.latitude,
    _lon: listing.longitude,
  };
}

module.exports = { searchListings };
