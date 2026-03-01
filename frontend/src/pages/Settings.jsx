import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, Loader2, Eye, EyeOff, CheckCircle2, Key, MapPin, Scale } from 'lucide-react'
import { getSettings, updateSettings } from '../api/client'
import WeightSliders from '../components/WeightSliders'

const DEFAULT_SETTINGS = {
  google_maps_api_key: '',
  rentcast_api_key: '',
  default_work_address: '',
  default_departure_time: '08:00',
  weight_total_cost: '40',
  weight_commute: '30',
  weight_sqft_per_dollar: '10',
  weight_amenities: '10',
  weight_personal_rating: '10',
}

export default function Settings() {
  const qc = useQueryClient()
  const [form, setForm] = useState(DEFAULT_SETTINGS)
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)

  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: getSettings,
  })

  useEffect(() => {
    if (settings) setForm({ ...DEFAULT_SETTINGS, ...settings })
  }, [settings])

  const saveMut = useMutation({
    mutationFn: updateSettings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    },
  })

  function handleChange(e) {
    const { name, value } = e.target
    setForm((f) => ({ ...f, [name]: value }))
  }

  function handleWeightChange(newWeights) {
    setForm((f) => ({ ...f, ...newWeights }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    saveMut.mutate(form)
  }

  const weightValues = {
    weight_total_cost: form.weight_total_cost,
    weight_commute: form.weight_commute,
    weight_sqft_per_dollar: form.weight_sqft_per_dollar,
    weight_amenities: form.weight_amenities,
    weight_personal_rating: form.weight_personal_rating,
  }

  if (isLoading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading…</div>

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <button type="submit" className="btn-primary" disabled={saveMut.isPending}>
          {saveMut.isPending
            ? <><Loader2 size={16} className="animate-spin" /> Saving…</>
            : saved
              ? <><CheckCircle2 size={16} /> Saved!</>
              : <><Save size={16} /> Save Settings</>}
        </button>
      </div>

      {saveMut.isError && (
        <div className="p-3 bg-red-50 text-red-700 rounded-xl text-sm">
          Failed to save: {saveMut.error?.message}
        </div>
      )}

      {/* API Keys */}
      <div className="card p-5">
        <h2 className="section-title flex items-center gap-2">
          <Key size={16} className="text-blue-600" />
          Google Maps API Key
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Optional but recommended for accurate commute estimates with live traffic data.
          Without a key, OpenStreetMap / OSRM is used as a free fallback (no live traffic, driving only).
        </p>
        <p className="text-sm text-slate-500 mb-4">
          Get a key at{' '}
          <span className="text-blue-600 font-medium">Google Cloud Console</span> → Enable{' '}
          <em>Distance Matrix API</em>.
        </p>
        <div className="relative">
          <input
            type={showKey ? 'text' : 'password'}
            name="google_maps_api_key"
            className="input pr-10"
            placeholder="AIzaSy…"
            value={form.google_maps_api_key}
            onChange={handleChange}
            autoComplete="off"
          />
          <button
            type="button"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            onClick={() => setShowKey(!showKey)}
          >
            {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {form.google_maps_api_key && (
          <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
            <CheckCircle2 size={12} /> API key saved — Google Maps will be used for commute calculations.
          </p>
        )}
        {!form.google_maps_api_key && (
          <p className="text-xs text-slate-400 mt-1">
            No key set — using free OSRM fallback (driving time only, no live traffic).
          </p>
        )}
      </div>

      {/* RentCast API Key */}
      <div className="card p-5">
        <h2 className="section-title flex items-center gap-2">
          <Key size={16} className="text-blue-600" />
          RentCast API Key
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Required for the Search Listings feature — bulk-pull active rental listings by city, state, or zip code.
          Get a free key (50 calls/month) at{' '}
          <a
            href="https://app.rentcast.io/app/api"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 font-medium hover:underline"
          >
            app.rentcast.io/app/api
          </a>.
        </p>
        <input
          type="password"
          name="rentcast_api_key"
          className="input"
          placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
          value={form.rentcast_api_key}
          onChange={handleChange}
          autoComplete="off"
        />
        {form.rentcast_api_key ? (
          <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
            <CheckCircle2 size={12} /> API key saved — Search Listings is enabled.
          </p>
        ) : (
          <p className="text-xs text-slate-400 mt-1">
            No key set — Search Listings will not be available.
          </p>
        )}
      </div>

      {/* Default work address */}
      <div className="card p-5">
        <h2 className="section-title flex items-center gap-2">
          <MapPin size={16} className="text-blue-600" />
          Commute Defaults
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          These are pre-filled when adding a new apartment or calculating a commute.
        </p>
        <div className="space-y-4">
          <div>
            <label className="label">Default Work Address</label>
            <input
              type="text"
              name="default_work_address"
              className="input"
              placeholder="456 Office Blvd, City, ST 12345"
              value={form.default_work_address}
              onChange={handleChange}
            />
          </div>
          <div>
            <label className="label">Default Departure Time</label>
            <input
              type="time"
              name="default_departure_time"
              className="input w-40"
              value={form.default_departure_time}
              onChange={handleChange}
            />
            <p className="text-xs text-slate-400 mt-1">
              Used to estimate traffic conditions. Google Maps uses this for live traffic; OSRM ignores it.
            </p>
          </div>
        </div>
      </div>

      {/* Evaluation weights */}
      <div className="card p-5">
        <h2 className="section-title flex items-center gap-2">
          <Scale size={16} className="text-blue-600" />
          Evaluation Matrix Weights
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Adjust how much each criterion matters in the overall apartment score (1–10).
          Higher weights = more influence on the final score.
          Weights don't need to sum to 100%.
        </p>
        <WeightSliders
          values={weightValues}
          onChange={handleWeightChange}
        />
      </div>

      {/* About */}
      <div className="card p-5 bg-slate-50 border-slate-100">
        <h2 className="section-title">About Apartment Hunter</h2>
        <div className="text-sm text-slate-500 space-y-1">
          <p>All data is stored locally in a SQLite database (<code>backend/data/apartments.db</code>).</p>
          <p>No data is sent to any server — everything runs on your machine.</p>
          <p>Backend API runs on port 3001 · Frontend runs on port 5173.</p>
        </div>
      </div>

      <div className="flex justify-end pb-8">
        <button type="submit" className="btn-primary" disabled={saveMut.isPending}>
          {saveMut.isPending
            ? <><Loader2 size={16} className="animate-spin" /> Saving…</>
            : saved
              ? <><CheckCircle2 size={16} /> Saved!</>
              : <><Save size={16} /> Save Settings</>}
        </button>
      </div>
    </form>
  )
}
