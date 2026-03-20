import { Map, Navigation, Loader2 } from 'lucide-react'

const COLOR_MODES = [
  { value: 'score',   label: 'Score',   description: 'Green = higher score' },
  { value: 'price',   label: 'Price',   description: 'Green = lower price' },
  { value: 'commute', label: 'Commute', description: 'Green = shorter drive' },
]

const ROUTE_MODES = [
  { value: 'driving', label: '🚗 Driving' },
  { value: 'walking', label: '🚶 Walking' },
  { value: 'cycling', label: '🚲 Cycling' },
]

export default function MapControls({
  colorMode,
  onColorModeChange,
  routeMode,
  onRouteModeChange,
  selectedLocationId,
  onLocationSelect,
  commonLocations,
  onManageLocations,
  ungeocodedCount,
  onBatchGeocode,
  isBatchGeocoding,
  apartments,
  apartmentColors,
}) {
  const geocodedApts = apartments.filter((a) => a.latitude != null)

  return (
    <div className="flex flex-col gap-4 overflow-y-auto">

      {/* Geocoding warning */}
      {ungeocodedCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
          <div className="font-medium text-amber-800 mb-1">
            {ungeocodedCount} apartment{ungeocodedCount > 1 ? 's' : ''} not on map
          </div>
          <p className="text-amber-700 text-xs mb-2">Missing coordinates — run batch geocode to locate them.</p>
          <button
            onClick={onBatchGeocode}
            disabled={isBatchGeocoding}
            className="flex items-center gap-1.5 text-xs font-medium text-amber-800 hover:text-amber-900 disabled:opacity-50"
          >
            {isBatchGeocoding ? (
              <><Loader2 size={12} className="animate-spin" /> Geocoding…</>
            ) : (
              <><Map size={12} /> Batch Geocode</>
            )}
          </button>
        </div>
      )}

      {/* Marker color mode */}
      <div>
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          Color Markers By
        </div>
        <div className="space-y-1">
          {COLOR_MODES.map(({ value, label, description }) => (
            <label key={value} className="flex items-start gap-2 cursor-pointer group">
              <input
                type="radio"
                name="colorMode"
                value={value}
                checked={colorMode === value}
                onChange={() => onColorModeChange(value)}
                className="mt-0.5"
              />
              <div>
                <span className="text-sm font-medium text-slate-800 group-hover:text-blue-700">
                  {label}
                </span>
                <div className="text-xs text-slate-400">{description}</div>
              </div>
            </label>
          ))}
        </div>

        {/* Color scale legend */}
        <div className="mt-2 flex items-center gap-1.5">
          <div className="h-2 flex-1 rounded" style={{
            background: colorMode === 'score'
              ? 'linear-gradient(to right, #dc2626, #eab308, #16a34a)'
              : 'linear-gradient(to right, #16a34a, #eab308, #dc2626)'
          }} />
          <div className="flex justify-between text-xs text-slate-400 w-full absolute" />
        </div>
        <div className="flex justify-between text-xs text-slate-400 mt-0.5">
          <span>{colorMode === 'score' ? 'Low' : 'Good'}</span>
          <span>{colorMode === 'score' ? 'High' : 'Bad'}</span>
        </div>
      </div>

      {/* Route display */}
      <div>
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          Show Routes To
        </div>
        <select
          value={selectedLocationId ?? ''}
          onChange={(e) => onLocationSelect(e.target.value ? Number(e.target.value) : null)}
          className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">— None —</option>
          {commonLocations.map((loc) => (
            <option key={loc.id} value={loc.id} disabled={!loc.latitude}>
              {loc.name}{!loc.latitude ? ' (no coords)' : ''}
            </option>
          ))}
        </select>

        {selectedLocationId != null && (
          <div className="mt-2 flex gap-1">
            {ROUTE_MODES.map(({ value, label }) => (
              <button
                key={value}
                onClick={() => onRouteModeChange(value)}
                className={`flex-1 text-xs py-1 px-1.5 rounded border transition-colors ${
                  routeMode === value
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Route legend (when routes are shown) */}
      {selectedLocationId != null && geocodedApts.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
            Route Legend
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {geocodedApts.map((apt, idx) => (
              <div key={apt.id} className="flex items-center gap-2 text-xs">
                <div
                  className="w-4 h-2 rounded-sm flex-shrink-0"
                  style={{ background: apartmentColors[apartments.indexOf(apt)] ?? '#888' }}
                />
                <span className="text-slate-700 truncate">{apt.nickname}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Common locations management */}
      <div>
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          Common Locations
        </div>
        <div className="space-y-1 mb-2 max-h-32 overflow-y-auto">
          {commonLocations.length === 0 ? (
            <p className="text-xs text-slate-400">No locations added yet.</p>
          ) : (
            commonLocations.map((loc) => (
              <div key={loc.id} className="flex items-center gap-1.5 text-xs text-slate-600">
                <Navigation size={10} className="flex-shrink-0 text-slate-400" />
                <span className="truncate">{loc.name}</span>
                {!loc.latitude && <span className="text-amber-500 text-xs">!</span>}
              </div>
            ))
          )}
        </div>
        <button
          onClick={onManageLocations}
          className="w-full text-xs font-medium text-blue-600 hover:text-blue-800 border border-blue-200 hover:border-blue-400 rounded-lg py-1.5 transition-colors"
        >
          + Manage Locations
        </button>
      </div>
    </div>
  )
}
