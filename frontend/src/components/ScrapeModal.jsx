import { useState } from 'react'
import { X, Loader2, Link as LinkIcon, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { scrapeUrl } from '../api/client'

export default function ScrapeModal({ onApply, onClose }) {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  async function handleFetch() {
    if (!url.trim()) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const resp = await scrapeUrl(url.trim())
      setResult(resp)
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to scrape URL')
    } finally {
      setLoading(false)
    }
  }

  const fieldCount = result?.data ? Object.keys(result.data).filter((k) => k !== 'source_url' && result.data[k] != null).length : 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <LinkIcon size={18} className="text-blue-600" />
            <h2 className="font-semibold text-slate-900">Import from URL</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-500">
            Paste a link from Apartments.com, Zillow, Craigslist, Realtor.com, or any rental listing.
            We'll extract available details — you can fill in anything that's missing.
          </p>

          <div className="flex gap-2">
            <input
              type="url"
              className="input flex-1"
              placeholder="https://www.apartments.com/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
            />
            <button
              className="btn-primary shrink-0"
              onClick={handleFetch}
              disabled={loading || !url.trim()}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : 'Fetch'}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 bg-amber-50 text-amber-800 rounded-lg text-sm">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Could not auto-fill all fields</p>
                <p className="text-amber-700 text-xs mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {result?.success && (
            <div className="p-3 bg-green-50 rounded-lg">
              <div className="flex items-center gap-2 text-green-700 font-medium text-sm">
                <CheckCircle2 size={16} />
                Found {fieldCount} field{fieldCount !== 1 ? 's' : ''}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                {result.data.nickname && <span>Name: <b>{result.data.nickname}</b></span>}
                {result.data.base_rent && <span>Rent: <b>${result.data.base_rent}/mo</b></span>}
                {result.data.bedrooms != null && <span>Beds: <b>{result.data.bedrooms === 0 ? 'Studio' : result.data.bedrooms}</b></span>}
                {result.data.bathrooms && <span>Baths: <b>{result.data.bathrooms}</b></span>}
                {result.data.sqft && <span>Sqft: <b>{result.data.sqft.toLocaleString()}</b></span>}
                {result.data.address && <span className="col-span-2 truncate">Address: <b>{result.data.address}</b></span>}
              </div>
              <p className="text-xs text-slate-400 mt-2">
                These will pre-fill the form — review and edit before saving.
              </p>
            </div>
          )}
        </div>

        <div className="flex gap-2 p-5 border-t border-slate-100">
          <button className="btn-secondary flex-1" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary flex-1"
            disabled={!result?.data}
            onClick={() => {
              onApply(result.data)
              onClose()
            }}
          >
            Apply to Form
          </button>
        </div>
      </div>
    </div>
  )
}
