export function formatCurrency(value, fallback = '—') {
  if (value == null || value === '' || isNaN(Number(value))) return fallback
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value))
}

export function formatMinutes(minutes, fallback = '—') {
  if (minutes == null || isNaN(Number(minutes))) return fallback
  const m = Math.round(Number(minutes))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rem = m % 60
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`
}

export function formatBedsBaths(beds, baths) {
  const b = beds === 0 ? 'Studio' : beds != null ? `${beds} bd` : null
  const ba = baths != null ? `${baths} ba` : null
  return [b, ba].filter(Boolean).join(' / ') || '—'
}

export function formatDate(dateStr, fallback = '—') {
  if (!dateStr) return fallback
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return fallback
  }
}

export function formatSqft(sqft, fallback = '—') {
  if (sqft == null || isNaN(Number(sqft))) return fallback
  return `${Number(sqft).toLocaleString()} sqft`
}

export function statusLabel(status) {
  const map = {
    considering: 'Considering',
    visited: 'Visited',
    applied: 'Applied',
    rejected: 'Rejected',
  }
  return map[status] || status
}

export function statusColor(status) {
  const map = {
    considering: 'blue',
    visited: 'purple',
    applied: 'green',
    rejected: 'red',
  }
  return map[status] || 'gray'
}

export function pluralize(n, word) {
  return `${n} ${word}${n !== 1 ? 's' : ''}`
}

export function formatRentRange(apt) {
  const plans = apt.floor_plans
  if (!plans || plans.length === 0) return formatCurrency(apt.base_rent)
  const rents = plans.map((p) => p.base_rent).filter((r) => r != null && r > 0)
  if (rents.length === 0) return formatCurrency(apt.base_rent)
  const min = Math.min(...rents)
  const max = Math.max(...rents)
  return min === max ? formatCurrency(min) : `${formatCurrency(min)}–${formatCurrency(max)}`
}
