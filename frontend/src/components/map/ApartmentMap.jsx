import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Link } from 'react-router-dom'
import { markerColor, ROUTE_COLORS } from '../../utils/mapColors'

// ─── Custom SVG marker icons ──────────────────────────────────────────────────

function createPinIcon(color, label = '') {
  return L.divIcon({
    className: '',
    html: `<svg width="28" height="36" viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg">
      <path d="M14 0C6.268 0 0 6.268 0 14c0 9.333 14 22 14 22S28 23.333 28 14C28 6.268 21.732 0 14 0z"
            fill="${color}" stroke="white" stroke-width="2"/>
      <text x="14" y="18" text-anchor="middle" fill="white" font-size="8" font-family="sans-serif"
            font-weight="bold" dominant-baseline="middle">${label}</text>
    </svg>`,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    popupAnchor: [0, -38],
  })
}

function createLocationIcon(category) {
  const colors = {
    grocery: '#16a34a',   // green
    gym: '#2563eb',       // blue
    work: '#7c3aed',      // violet
    shopping: '#d97706',  // amber
    other: '#475569',     // slate
  }
  const color = colors[category] || colors.other
  const emoji = { grocery: '🛒', gym: '💪', work: '🏢', shopping: '🛍', other: '📍' }[category] || '📍'
  return L.divIcon({
    className: '',
    html: `<div style="background:${color};border:2px solid white;border-radius:50%;width:28px;height:28px;
           display:flex;align-items:center;justify-content:center;font-size:13px;box-shadow:0 2px 4px rgba(0,0,0,0.3)">
           ${emoji}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  })
}

function createWorkIcon() {
  return L.divIcon({
    className: '',
    html: `<div style="background:#7c3aed;border:2px solid white;border-radius:50%;width:32px;height:32px;
           display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 2px 4px rgba(0,0,0,0.3)">
           🏢</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  })
}

// ─── Map auto-fit helper ──────────────────────────────────────────────────────

function FitBounds({ positions }) {
  const map = useMap()
  const fitted = useRef(false)

  useEffect(() => {
    if (!fitted.current && positions.length > 0) {
      if (positions.length === 1) {
        map.setView(positions[0], 13)
      } else {
        map.fitBounds(positions, { padding: [40, 40] })
      }
      fitted.current = true
    }
  }, [map, positions])

  return null
}

// ─── Format helpers ───────────────────────────────────────────────────────────

function fmt(min) {
  if (min == null) return '—'
  if (min < 60) return `${min}m`
  return `${Math.floor(min / 60)}h ${min % 60}m`
}

function fmtPrice(n) {
  if (n == null) return '—'
  return `$${n.toLocaleString()}/mo`
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function ApartmentMap({
  apartments,
  commonLocations,
  colorMode,
  selectedLocationId,
  routeMode,
  routes,        // Map<apartmentId, { geometry, duration_seconds }>
  workCoords,    // { lat, lng } | null
  workAddress,
  apartmentColors, // array of colors aligned to apartments[]
}) {
  const geocoded = apartments.filter((a) => a.latitude != null && a.longitude != null)
  const markerPositions = geocoded.map((a) => [a.latitude, a.longitude])

  // Include common location and work coords in fit bounds
  const allPositions = [
    ...markerPositions,
    ...commonLocations
      .filter((l) => l.latitude != null && l.longitude != null)
      .map((l) => [l.latitude, l.longitude]),
    ...(workCoords ? [[workCoords.lat, workCoords.lng]] : []),
  ]

  return (
    <MapContainer
      center={[39.5, -98.35]}
      zoom={4}
      className="h-full w-full rounded-lg"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {allPositions.length > 0 && <FitBounds positions={allPositions} />}

      {/* ── Apartment markers ── */}
      {geocoded.map((apt, idx) => {
        const color = markerColor(apt, colorMode, apartments)
        const label = apt._score != null ? String(Math.round(apt._score)) : ''
        const icon = createPinIcon(color, label)
        return (
          <Marker key={apt.id} position={[apt.latitude, apt.longitude]} icon={icon}>
            <Popup minWidth={200}>
              <div className="text-sm">
                <div className="font-semibold text-slate-900 mb-1">{apt.nickname}</div>
                {apt.address && (
                  <div className="text-slate-500 text-xs mb-2">{apt.address}</div>
                )}
                <div className="flex gap-3 mb-2">
                  {apt.total_monthly != null && (
                    <span className="text-slate-700 font-medium">{fmtPrice(apt.total_monthly)}</span>
                  )}
                  {apt._score != null && (
                    <span className="font-bold" style={{ color }}>
                      Score: {apt._score}
                    </span>
                  )}
                </div>
                {apt.commute_drive_minutes != null && (
                  <div className="text-xs text-slate-600 mb-2">
                    🚗 {fmt(apt.commute_drive_minutes)}
                    {apt.commute_transit_minutes != null && ` · 🚌 ${fmt(apt.commute_transit_minutes)}`}
                    {apt.commute_walk_minutes != null && ` · 🚶 ${fmt(apt.commute_walk_minutes)}`}
                  </div>
                )}
                <Link
                  to={`/apartments/${apt.id}`}
                  className="text-blue-600 hover:underline text-xs font-medium"
                >
                  View details →
                </Link>
              </div>
            </Popup>
          </Marker>
        )
      })}

      {/* ── Route polylines ── */}
      {selectedLocationId != null &&
        geocoded.map((apt, idx) => {
          const route = routes.get(apt.id)
          if (!route?.geometry?.coordinates) return null
          // OSRM returns [lng, lat]; Leaflet expects [lat, lng]
          const positions = route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
          const color = apartmentColors[idx] ?? ROUTE_COLORS[idx % ROUTE_COLORS.length]
          return (
            <Polyline
              key={`route-${apt.id}`}
              positions={positions}
              color={color}
              weight={4}
              opacity={0.75}
            />
          )
        })}

      {/* ── Common location markers ── */}
      {commonLocations
        .filter((loc) => loc.latitude != null && loc.longitude != null)
        .map((loc) => (
          <Marker
            key={`loc-${loc.id}`}
            position={[loc.latitude, loc.longitude]}
            icon={createLocationIcon(loc.category)}
          >
            <Popup minWidth={160}>
              <div className="text-sm">
                <div className="font-semibold text-slate-900">{loc.name}</div>
                {loc.address && (
                  <div className="text-slate-500 text-xs mt-1">{loc.address}</div>
                )}
                {loc.category && (
                  <div className="text-slate-400 text-xs capitalize mt-0.5">{loc.category}</div>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

      {/* ── Work address marker ── */}
      {workCoords && (
        <Marker position={[workCoords.lat, workCoords.lng]} icon={createWorkIcon()}>
          <Popup>
            <div className="text-sm font-semibold text-slate-900">Work</div>
            {workAddress && <div className="text-xs text-slate-500 mt-1">{workAddress}</div>}
          </Popup>
        </Marker>
      )}
    </MapContainer>
  )
}
