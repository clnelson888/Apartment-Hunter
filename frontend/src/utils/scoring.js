// ─── Fee calculation ──────────────────────────────────────────────────────────

export const FEE_FIELDS = [
  { key: 'fee_parking', label: 'Parking' },
  { key: 'fee_trash', label: 'Trash / Waste' },
  { key: 'fee_pet', label: 'Pet Fee' },
  { key: 'fee_internet', label: 'Internet' },
  { key: 'fee_electricity', label: 'Electricity' },
  { key: 'fee_gas', label: 'Gas / Heating' },
  { key: 'fee_water', label: 'Water' },
  { key: 'fee_sewer', label: 'Sewer' },
  { key: 'fee_renter_insurance', label: "Renter's Insurance" },
  { key: 'fee_storage', label: 'Storage' },
  { key: 'fee_amenity', label: 'Amenity Fee' },
  { key: 'fee_laundry', label: 'Laundry (est.)' },
  { key: 'fee_other', label: 'Other Fee' },
]

export function calculateTotalMonthly(apt) {
  const base = apt.base_rent || 0
  const extras = FEE_FIELDS.reduce((sum, { key }) => sum + (apt[key] || 0), 0)
  return base + extras
}

// ─── Scoring ──────────────────────────────────────────────────────────────────

/** Normalize value to 1–10. lowerIsBetter: lower raw value → higher score */
function normalize(value, min, max, lowerIsBetter = true) {
  if (!isFinite(value) || !isFinite(min) || !isFinite(max)) return 5
  if (max === min) return 5
  const ratio = (value - min) / (max - min)
  const raw = lowerIsBetter ? 1 + (1 - ratio) * 9 : 1 + ratio * 9
  return Math.max(1, Math.min(10, raw))
}

/**
 * Calculate weighted score (1–10) for one apartment relative to all apartments.
 * weights: { total_cost, commute, sqft_per_dollar, amenities, personal_rating }
 *   each is a number 0–100 (percentage); they don't need to sum to 100
 */
export function calculateScore(apartment, weights, allApartments) {
  const criteria = []
  const all = allApartments.filter((a) => a && a.base_rent != null)
  if (!all.length) return null

  // Total monthly cost (lower = better)
  if ((weights.total_cost || 0) > 0) {
    const costs = all.map(calculateTotalMonthly)
    const myTotal = calculateTotalMonthly(apartment)
    if (isFinite(myTotal)) {
      criteria.push({
        score: normalize(myTotal, Math.min(...costs), Math.max(...costs), true),
        weight: weights.total_cost,
      })
    }
  }

  // Commute driving time (lower = better)
  if ((weights.commute || 0) > 0) {
    const times = all.filter((a) => a.commute_drive_minutes != null).map((a) => a.commute_drive_minutes)
    if (times.length && apartment.commute_drive_minutes != null) {
      criteria.push({
        score: normalize(apartment.commute_drive_minutes, Math.min(...times), Math.max(...times), true),
        weight: weights.commute,
      })
    }
  }

  // Sqft per dollar (higher = better)
  if ((weights.sqft_per_dollar || 0) > 0) {
    const eligible = all.filter((a) => a.sqft && a.base_rent)
    if (eligible.length && apartment.sqft && apartment.base_rent) {
      const ratios = eligible.map((a) => a.sqft / a.base_rent)
      criteria.push({
        score: normalize(apartment.sqft / apartment.base_rent, Math.min(...ratios), Math.max(...ratios), false),
        weight: weights.sqft_per_dollar,
      })
    }
  }

  // Amenities count (higher = better)
  if ((weights.amenities || 0) > 0) {
    const AMENITY_KEYS = [
      'has_gym', 'has_pool', 'has_in_unit_laundry', 'has_laundry_in_building',
      'has_dishwasher', 'has_ac', 'has_heat', 'has_balcony', 'has_yard',
      'has_storage', 'has_ev_charging', 'has_concierge', 'furnished',
    ]
    const count = (a) => AMENITY_KEYS.reduce((s, k) => s + (a[k] ? 1 : 0), 0)
    const counts = all.map(count)
    criteria.push({
      score: normalize(count(apartment), Math.min(...counts), Math.max(...counts), false),
      weight: weights.amenities,
    })
  }

  // Personal rating (higher = better, direct 1–10)
  if ((weights.personal_rating || 0) > 0 && apartment.personal_rating != null) {
    criteria.push({
      score: Math.max(1, Math.min(10, apartment.personal_rating)),
      weight: weights.personal_rating,
    })
  }

  if (!criteria.length) return null

  const totalWeight = criteria.reduce((s, c) => s + c.weight, 0)
  if (!totalWeight) return null
  const raw = criteria.reduce((s, c) => s + c.score * c.weight, 0) / totalWeight
  return parseFloat(raw.toFixed(1))
}

export function scoreColor(score) {
  if (score == null) return 'gray'
  if (score >= 7) return 'green'
  if (score >= 4) return 'yellow'
  return 'red'
}

/** Parse settings weights object (string values) into numbers */
export function parseWeights(settings) {
  return {
    total_cost: parseFloat(settings?.weight_total_cost ?? 40),
    commute: parseFloat(settings?.weight_commute ?? 30),
    sqft_per_dollar: parseFloat(settings?.weight_sqft_per_dollar ?? 10),
    amenities: parseFloat(settings?.weight_amenities ?? 10),
    personal_rating: parseFloat(settings?.weight_personal_rating ?? 10),
  }
}
