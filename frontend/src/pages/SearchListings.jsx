import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, Link } from 'react-router-dom'
import { Search, Loader2, AlertTriangle, CheckCircle2, Plus, ExternalLink, Settings } from 'lucide-react'
import { searchRentCast, createApartment } from '../api/client'
import { formatCurrency, formatBedsBaths, formatSqft } from '../utils/formatters'

const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS',
  'KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY',
  'NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY',
]

const BEDS_OPTIONS = [
  { value: '', label: 'Any' },
  { value: 0, label: 'Studio' },
  { value: 1, label: '1 bed' },
  { value: 2, label: '2 beds' },
  { value: 3, label: '3 beds' },
  { value: 4, label: '4+ beds' },
]

export default function SearchListings() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [form, setForm] = useState({
    city: '',
    state: '',
    zipCode: '',
    bedrooms: '',
    minRent: '',
    maxRent: '',
    limit: '50',
  })
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(new Set())
  const [importing, setImporting] = useState(false)
  const [importDone, setImportDone] = useState(0)

  function handleChange(e) {
    const { name, value } = e.target
    setForm((f) => ({ ...f, [name]: value }))
  }

  const searchMut = useMutation({
    mutationFn: searchRentCast,
    onSuccess: (data) => {
      setResults(data)
      setSelected(new Set())
      setError(null)
    },
    onError: (err) => {
      setError(err.response?.data?.error || err.message || 'Search failed')
      setResults(null)
    },
  })

  function handleSearch(e) {
    e.preventDefault()
    setImportDone(0)
    const payload = {}
    if (form.city.trim()) payload.city = form.city.trim()
    if (form.state) payload.state = form.state
    if (form.zipCode.trim()) payload.zipCode = form.zipCode.trim()
    if (form.bedrooms !== '') payload.bedrooms = Number(form.bedrooms)
    if (form.minRent) payload.minRent = Number(form.minRent)
    if (form.maxRent) payload.maxRent = Number(form.maxRent)
    payload.limit = Number(form.limit) || 50
    searchMut.mutate(payload)
  }

  function toggleSelect(id) {
    setSelected((s) => {
      const next = new Set(s)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleAll() {
    if (!results?.listings) return
    if (selected.size === results.listings.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(results.listings.map((l) => l._rentcast_id)))
    }
  }

  async function handleImport() {
    if (!results?.listings || selected.size === 0) return
    setImporting(true)
    setImportDone(0)

    const toImport = results.listings.filter((l) => selected.has(l._rentcast_id))
    let count = 0
    for (const listing of toImport) {
      try {
        const apt = {
          nickname: listing.nickname,
          address: listing.address,
          bedrooms: listing.bedrooms,
          bathrooms: listing.bathrooms,
          sqft: listing.sqft,
          base_rent: listing.base_rent ?? 0,
          source_url: listing.source_url,
          status: 'considering',
        }
        await createApartment(apt)
        count++
        setImportDone(count)
      } catch (_) {}
    }

    await qc.invalidateQueries({ queryKey: ['apartments'] })
    setImporting(false)
    navigate('/apartments')
  }

  const listings = results?.listings ?? []
  const allSelected = listings.length > 0 && selected.size === listings.length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Search Listings</h1>
        <span className="text-sm text-slate-400">Powered by RentCast</span>
      </div>

      {/* Search form */}
      <form onSubmit={handleSearch} className="card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="label">City</label>
            <input
              type="text"
              name="city"
              className="input"
              placeholder="Austin"
              value={form.city}
              onChange={handleChange}
            />
          </div>
          <div>
            <label className="label">State</label>
            <select name="state" className="input" value={form.state} onChange={handleChange}>
              <option value="">— Any —</option>
              {US_STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3 text-sm text-slate-400">
          <div className="flex-1 h-px bg-slate-100" />
          <span>or search by</span>
          <div className="flex-1 h-px bg-slate-100" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="label">Zip Code</label>
            <input
              type="text"
              name="zipCode"
              className="input"
              placeholder="78701"
              value={form.zipCode}
              onChange={handleChange}
            />
          </div>
          <div>
            <label className="label">Bedrooms</label>
            <select name="bedrooms" className="input" value={form.bedrooms} onChange={handleChange}>
              {BEDS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Results</label>
            <select name="limit" className="input" value={form.limit} onChange={handleChange}>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Min Rent</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
              <input
                type="number"
                name="minRent"
                className="input pl-6"
                placeholder="0"
                min="0"
                value={form.minRent}
                onChange={handleChange}
              />
            </div>
          </div>
          <div>
            <label className="label">Max Rent</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
              <input
                type="number"
                name="maxRent"
                className="input pl-6"
                placeholder="No limit"
                min="0"
                value={form.maxRent}
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="btn-primary"
            disabled={searchMut.isPending || (!form.city && !form.zipCode)}
          >
            {searchMut.isPending
              ? <><Loader2 size={16} className="animate-spin" /> Searching…</>
              : <><Search size={16} /> Search</>}
          </button>
        </div>
      </form>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-sm">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">{error}</p>
            {error.includes('API key') && (
              <Link to="/settings" className="flex items-center gap-1 mt-1 text-blue-600 hover:underline text-xs">
                <Settings size={12} /> Go to Settings to add your RentCast API key
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600">
              {listings.length === 0
                ? 'No active listings found for this search.'
                : <><span className="font-semibold text-slate-900">{listings.length}</span> listings found</>}
            </p>
            {listings.length > 0 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="text-sm text-blue-600 hover:underline"
                  onClick={toggleAll}
                >
                  {allSelected ? 'Deselect all' : 'Select all'}
                </button>
                <button
                  type="button"
                  className="btn-primary py-1.5"
                  disabled={selected.size === 0 || importing}
                  onClick={handleImport}
                >
                  {importing
                    ? <><Loader2 size={14} className="animate-spin" /> Importing {importDone}/{selected.size}…</>
                    : <><Plus size={14} /> Import {selected.size > 0 ? `${selected.size} selected` : 'selected'}</>}
                </button>
              </div>
            )}
          </div>

          {listings.length > 0 && (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3 w-8">
                      <input
                        type="checkbox"
                        className="rounded border-slate-300 text-blue-600"
                        checked={allSelected}
                        onChange={toggleAll}
                      />
                    </th>
                    <th className="py-2 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Address</th>
                    <th className="py-2 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Rent</th>
                    <th className="py-2 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Beds/Baths</th>
                    <th className="py-2 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Sqft</th>
                    <th className="py-2 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Type</th>
                    <th className="py-2 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Days Listed</th>
                    <th className="py-2 px-3 w-8"></th>
                  </tr>
                </thead>
                <tbody>
                  {listings.map((listing) => {
                    const id = listing._rentcast_id
                    const isSelected = selected.has(id)
                    return (
                      <tr
                        key={id}
                        className={`border-t border-slate-50 transition-colors cursor-pointer ${isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                        onClick={() => toggleSelect(id)}
                      >
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            className="rounded border-slate-300 text-blue-600"
                            checked={isSelected}
                            onChange={() => toggleSelect(id)}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-900 text-sm">{listing.nickname}</div>
                          <div className="text-xs text-slate-400">{listing._city}, {listing._state} {listing._zip}</div>
                        </td>
                        <td className="py-2 px-3 text-sm font-semibold text-slate-800">
                          {listing.base_rent ? formatCurrency(listing.base_rent) : '—'}
                          {listing.base_rent && <span className="text-xs font-normal text-slate-400">/mo</span>}
                        </td>
                        <td className="py-2 px-3 text-sm text-slate-600">
                          {formatBedsBaths(listing.bedrooms, listing.bathrooms)}
                        </td>
                        <td className="py-2 px-3 text-sm text-slate-600">
                          {formatSqft(listing.sqft)}
                        </td>
                        <td className="py-2 px-3 text-sm text-slate-500">
                          {listing._property_type || '—'}
                        </td>
                        <td className="py-2 px-3 text-sm text-slate-500">
                          {listing._days_on_market != null ? `${listing._days_on_market}d` : '—'}
                        </td>
                        <td className="py-2 px-3">
                          {listing.source_url && (
                            <a
                              href={listing.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-slate-400 hover:text-blue-600 p-1 rounded hover:bg-slate-100 inline-block"
                            >
                              <ExternalLink size={14} />
                            </a>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Sticky import bar when items are selected */}
          {selected.size > 0 && (
            <div className="sticky bottom-4 bg-blue-600 text-white rounded-xl p-3 flex items-center justify-between shadow-lg">
              <div className="flex items-center gap-2 text-sm font-medium">
                <CheckCircle2 size={16} />
                {selected.size} listing{selected.size !== 1 ? 's' : ''} selected
              </div>
              <button
                type="button"
                className="bg-white text-blue-700 font-semibold text-sm px-4 py-1.5 rounded-lg hover:bg-blue-50 transition-colors disabled:opacity-50"
                disabled={importing}
                onClick={handleImport}
              >
                {importing
                  ? `Importing ${importDone}/${selected.size}…`
                  : `Import ${selected.size} to tracker`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
