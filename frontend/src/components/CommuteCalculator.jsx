import { useState } from 'react'
import { Car, Train, PersonStanding, Bike, MapPin, Clock, Loader2, AlertCircle } from 'lucide-react'
import { calculateCommute } from '../api/client'
import { formatMinutes } from '../utils/formatters'

const MODES = [
  { key: 'drive_minutes', label: 'Drive', icon: Car },
  { key: 'transit_minutes', label: 'Transit', icon: Train },
  { key: 'walk_minutes', label: 'Walk', icon: PersonStanding },
  { key: 'bike_minutes', label: 'Bike', icon: Bike },
]

export default function CommuteCalculator({
  defaultOrigin = '',
  defaultDestination = '',
  defaultDepartureTime = '08:00',
  apartmentId = null,
  savedResult = null,
  onSaved = null,
}) {
  const [origin, setOrigin] = useState(defaultOrigin)
  const [destination, setDestination] = useState(defaultDestination)
  const [departureTime, setDepartureTime] = useState(defaultDepartureTime)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(savedResult)
  const [error, setError] = useState(null)

  async function handleCalculate() {
    if (!origin.trim() || !destination.trim()) return
    setLoading(true)
    setError(null)
    try {
      const data = await calculateCommute({
        origin: origin.trim(),
        destination: destination.trim(),
        departureTime,
        apartmentId,
      })
      setResult(data)
      if (onSaved) onSaved(data)
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Calculation failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="label">From (apartment address)</label>
          <div className="relative">
            <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              className="input pl-8"
              placeholder="123 Main St, City, ST"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label">To (work address)</label>
          <div className="relative">
            <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-500" />
            <input
              type="text"
              className="input pl-8"
              placeholder="456 Office Blvd, City, ST"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="flex items-end gap-3">
        <div>
          <label className="label">Departure Time</label>
          <div className="relative">
            <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="time"
              className="input pl-8 w-36"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
            />
          </div>
        </div>
        <button
          className="btn-primary"
          onClick={handleCalculate}
          disabled={loading || !origin.trim() || !destination.trim()}
        >
          {loading ? <><Loader2 size={16} className="animate-spin" /> Calculating…</> : 'Calculate Commute'}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
          <AlertCircle size={16} className="shrink-0" />
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {MODES.map(({ key, label, icon: Icon }) => {
              const mins = result[key]
              return (
                <div
                  key={key}
                  className={`card p-3 text-center ${mins == null ? 'opacity-40' : ''}`}
                >
                  <Icon size={18} className="mx-auto mb-1 text-slate-500" />
                  <div className="text-lg font-bold text-slate-800">{formatMinutes(mins)}</div>
                  <div className="text-xs text-slate-400">{label}</div>
                </div>
              )
            })}
          </div>
          <p className="text-xs text-slate-400">
            Source: {result.source === 'google' ? '🗺 Google Maps (live traffic)' : '🗺 OpenStreetMap / OSRM (no live traffic)'}
            {result.source === 'osrm' && ' — Transit time unavailable without Google Maps API key.'}
          </p>
        </div>
      )}
    </div>
  )
}
