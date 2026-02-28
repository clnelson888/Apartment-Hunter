import { useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { GitCompare, Plus, X } from 'lucide-react'
import { getApartments, getSettings } from '../api/client'
import ComparisonTable from '../components/ComparisonTable'
import { ScoreBadge } from '../components/ScoreBadge'
import { calculateScore, parseWeights, calculateTotalMonthly } from '../utils/scoring'
import { formatCurrency } from '../utils/formatters'

export default function Compare() {
  const [searchParams] = useSearchParams()
  const [selectedIds, setSelectedIds] = useState(() => {
    const ids = searchParams.get('ids')
    return ids ? ids.split(',').map(Number).filter(Boolean) : []
  })

  const { data: allApartments = [] } = useQuery({ queryKey: ['apartments'], queryFn: getApartments })
  const { data: settings = {} } = useQuery({ queryKey: ['settings'], queryFn: getSettings })

  const weights = parseWeights(settings)

  const selected = allApartments.filter((a) => selectedIds.includes(a.id))
  const unselected = allApartments.filter((a) => !selectedIds.includes(a.id))

  function addApartment(id) {
    if (selectedIds.length >= 4) return
    setSelectedIds((s) => [...s, id])
  }

  function removeApartment(id) {
    setSelectedIds((s) => s.filter((x) => x !== id))
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <GitCompare size={22} className="text-blue-600" />
          Compare Apartments
        </h1>
        <p className="text-slate-500 text-sm mt-0.5">Select 2–4 apartments to compare side by side.</p>
      </div>

      {/* Selection panel */}
      <div className="card p-4">
        <div className="flex flex-wrap gap-3">
          {/* Selected chips */}
          {selected.map((apt) => {
            const score = calculateScore(apt, weights, allApartments)
            return (
              <div
                key={apt.id}
                className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2"
              >
                <div>
                  <div className="text-sm font-medium text-blue-900">{apt.nickname}</div>
                  <div className="text-xs text-blue-600">{formatCurrency(calculateTotalMonthly(apt))}/mo</div>
                </div>
                <ScoreBadge score={score} size="sm" />
                <button
                  className="ml-1 p-0.5 text-blue-400 hover:text-blue-700 rounded"
                  onClick={() => removeApartment(apt.id)}
                >
                  <X size={14} />
                </button>
              </div>
            )
          })}

          {/* Add more picker */}
          {selectedIds.length < 4 && unselected.length > 0 && (
            <div className="relative">
              <select
                className="input pr-8 py-2 text-sm text-slate-600 cursor-pointer"
                value=""
                onChange={(e) => addApartment(Number(e.target.value))}
              >
                <option value="">+ Add apartment…</option>
                {unselected
                  .sort((a, b) => {
                    const sa = calculateScore(a, weights, allApartments)
                    const sb = calculateScore(b, weights, allApartments)
                    return (sb ?? -1) - (sa ?? -1)
                  })
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nickname} — {formatCurrency(calculateTotalMonthly(a))}/mo
                    </option>
                  ))}
              </select>
            </div>
          )}

          {selectedIds.length === 0 && unselected.length === 0 && (
            <div className="text-sm text-slate-400">
              No apartments yet.{' '}
              <Link to="/apartments/new" className="text-blue-600 hover:underline">Add one first</Link>.
            </div>
          )}
        </div>
      </div>

      {/* Comparison table */}
      {selected.length >= 2 ? (
        <div className="card overflow-hidden">
          <ComparisonTable apartments={selected} settings={settings} />
        </div>
      ) : (
        <div className="card p-16 text-center text-slate-400">
          <GitCompare size={40} className="mx-auto mb-3 text-slate-200" />
          <p className="font-medium">Select at least 2 apartments above to compare.</p>
          {allApartments.length < 2 && (
            <Link to="/apartments/new" className="btn-primary mt-4 mx-auto">
              <Plus size={16} /> Add Apartments
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
