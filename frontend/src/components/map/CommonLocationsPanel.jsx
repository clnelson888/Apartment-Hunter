import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X, Trash2, RefreshCw, Edit2, Check, Loader2 } from 'lucide-react'
import {
  createCommonLocation,
  updateCommonLocation,
  deleteCommonLocation,
  calculateLocationCommutes,
} from '../../api/client'

const CATEGORIES = ['grocery', 'gym', 'shopping', 'work', 'other']

function LocationRow({ loc, onCalcCommutes, calcLoading }) {
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: loc.name, address: loc.address, category: loc.category })

  const updateMut = useMutation({
    mutationFn: (data) => updateCommonLocation(loc.id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['common-locations'] }); setEditing(false) },
  })

  const deleteMut = useMutation({
    mutationFn: () => deleteCommonLocation(loc.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['common-locations'] }),
  })

  if (editing) {
    return (
      <div className="border border-blue-200 rounded-lg p-3 bg-blue-50 space-y-2">
        <input
          className="w-full text-sm border border-slate-200 rounded px-2 py-1"
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="w-full text-sm border border-slate-200 rounded px-2 py-1"
          placeholder="Address"
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
        />
        <select
          className="w-full text-sm border border-slate-200 rounded px-2 py-1 bg-white"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        >
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-2">
          <button
            onClick={() => updateMut.mutate(form)}
            disabled={updateMut.isPending || !form.name || !form.address}
            className="flex items-center gap-1 text-xs bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {updateMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
            Save
          </button>
          <button onClick={() => setEditing(false)} className="text-xs text-slate-500 hover:text-slate-700 px-2 py-1">
            Cancel
          </button>
        </div>
        {updateMut.isError && (
          <p className="text-xs text-red-600">{updateMut.error?.message}</p>
        )}
      </div>
    )
  }

  return (
    <div className="border border-slate-200 rounded-lg p-3 flex items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-900 truncate">{loc.name}</span>
          {loc.category && (
            <span className="text-xs bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded capitalize">
              {loc.category}
            </span>
          )}
          {!loc.latitude && (
            <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">
              No coords
            </span>
          )}
        </div>
        <div className="text-xs text-slate-500 mt-0.5 truncate">{loc.address}</div>
        <div className="text-xs text-slate-400 mt-0.5">
          {loc.commutes?.length ?? 0} commutes calculated
        </div>
      </div>
      <div className="flex gap-1 flex-shrink-0">
        <button
          onClick={() => onCalcCommutes(loc.id)}
          disabled={calcLoading === loc.id}
          title="Calculate commutes from all apartments"
          className="p-1.5 text-slate-400 hover:text-blue-600 disabled:opacity-50 rounded hover:bg-blue-50"
        >
          {calcLoading === loc.id
            ? <Loader2 size={14} className="animate-spin" />
            : <RefreshCw size={14} />
          }
        </button>
        <button
          onClick={() => setEditing(true)}
          title="Edit"
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100"
        >
          <Edit2 size={14} />
        </button>
        <button
          onClick={() => { if (confirm(`Delete "${loc.name}"?`)) deleteMut.mutate() }}
          title="Delete"
          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  )
}

export default function CommonLocationsPanel({ onClose, locations }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({ name: '', address: '', category: 'other' })
  const [calcLoading, setCalcLoading] = useState(null)
  const [calcResult, setCalcResult] = useState(null)

  const createMut = useMutation({
    mutationFn: () => createCommonLocation(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['common-locations'] })
      setForm({ name: '', address: '', category: 'other' })
    },
  })

  async function handleCalcCommutes(locationId) {
    setCalcLoading(locationId)
    setCalcResult(null)
    try {
      const result = await calculateLocationCommutes(locationId)
      qc.invalidateQueries({ queryKey: ['common-locations'] })
      setCalcResult(`Done: ${result.succeeded}/${result.processed} succeeded`)
    } catch (err) {
      setCalcResult(`Error: ${err.message}`)
    } finally {
      setCalcLoading(null)
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] flex">
      {/* Backdrop */}
      <div className="flex-1 bg-black/40" onClick={onClose} />

      {/* Panel */}
      <div className="w-96 bg-white shadow-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">Common Locations</h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 rounded">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Add new */}
          <div className="border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Add Location</div>
            <input
              className="w-full text-sm border border-slate-200 rounded px-2 py-1.5"
              placeholder="Name (e.g. Costco)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              className="w-full text-sm border border-slate-200 rounded px-2 py-1.5"
              placeholder="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <select
              className="w-full text-sm border border-slate-200 rounded px-2 py-1.5 bg-white"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <button
              onClick={() => createMut.mutate()}
              disabled={createMut.isPending || !form.name || !form.address}
              className="w-full text-sm font-medium bg-blue-600 text-white py-1.5 rounded hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {createMut.isPending && <Loader2 size={14} className="animate-spin" />}
              Add Location
            </button>
            {createMut.isError && (
              <p className="text-xs text-red-600">{createMut.error?.message}</p>
            )}
          </div>

          {calcResult && (
            <div className="text-xs text-center text-slate-600 bg-slate-50 rounded py-2 px-3">
              {calcResult}
            </div>
          )}

          {/* Existing locations */}
          <div className="space-y-2">
            {locations.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">No locations added yet.</p>
            ) : (
              locations.map((loc) => (
                <LocationRow
                  key={loc.id}
                  loc={loc}
                  onCalcCommutes={handleCalcCommutes}
                  calcLoading={calcLoading}
                />
              ))
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 text-xs text-slate-400">
          Click <RefreshCw size={10} className="inline" /> on a location to calculate commute times from all apartments.
        </div>
      </div>
    </div>
  )
}
