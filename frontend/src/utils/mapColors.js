// 3-stop RGB color interpolation for map marker coloring.
// No external dependencies.

function lerp(a, b, t) {
  return Math.round(a + t * (b - a));
}

function interpolateColor(value, stops) {
  const clamped = Math.max(0, Math.min(1, value));
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (clamped >= a.at && clamped <= b.at) {
      const t = (clamped - a.at) / (b.at - a.at);
      const r = lerp(a.r, b.r, t).toString(16).padStart(2, '0');
      const g = lerp(a.g, b.g, t).toString(16).padStart(2, '0');
      const bl = lerp(a.b, b.b, t).toString(16).padStart(2, '0');
      return `#${r}${g}${bl}`;
    }
  }
  return '#888888';
}

// Score: red (low) → yellow (mid) → green (high)
const SCORE_STOPS = [
  { at: 0,    r: 220, g: 38,  b: 38  }, // red-600
  { at: 0.44, r: 234, g: 179, b: 8   }, // yellow-500
  { at: 1,    r: 22,  g: 163, b: 74  }, // green-600
];

// Price/Commute: green (low = good) → yellow → red (high = bad)
const COST_STOPS = [
  { at: 0,    r: 22,  g: 163, b: 74  }, // green-600
  { at: 0.5,  r: 234, g: 179, b: 8   }, // yellow-500
  { at: 1,    r: 220, g: 38,  b: 38  }, // red-600
];

/** Returns a hex color string for an apartment marker based on the selected display mode. */
export function markerColor(apartment, colorMode, allApartments) {
  const UNKNOWN = '#94a3b8'; // slate-400 for missing data

  if (colorMode === 'score') {
    if (apartment._score == null) return UNKNOWN;
    return interpolateColor((apartment._score - 1) / 9, SCORE_STOPS);
  }

  if (colorMode === 'price') {
    const prices = allApartments.map((a) => a.total_monthly).filter((v) => v != null && v > 0);
    if (!prices.length || !apartment.total_monthly) return UNKNOWN;
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    if (max === min) return interpolateColor(0.5, COST_STOPS);
    return interpolateColor((apartment.total_monthly - min) / (max - min), COST_STOPS);
  }

  if (colorMode === 'commute') {
    const times = allApartments
      .map((a) => a.commute_drive_minutes)
      .filter((v) => v != null);
    if (!times.length || apartment.commute_drive_minutes == null) return UNKNOWN;
    const min = Math.min(...times);
    const max = Math.max(...times);
    if (max === min) return interpolateColor(0.5, COST_STOPS);
    return interpolateColor((apartment.commute_drive_minutes - min) / (max - min), COST_STOPS);
  }

  return '#3b82f6'; // blue-500 default (no mode selected)
}

/** A fixed palette of distinct colors for route polylines, one per apartment. */
export const ROUTE_COLORS = [
  '#3b82f6', // blue
  '#ef4444', // red
  '#22c55e', // green
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#06b6d4', // cyan
  '#f97316', // orange
  '#ec4899', // pink
  '#84cc16', // lime
  '#a855f7', // purple
];
