import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Trash2, GitCompare, ChevronUp, ChevronDown, ChevronRight, Search, Building2 } from 'lucide-react'
import { getApartments, getSettings, deleteApartment } from '../api/client'
import { ScoreBadge } from '../components/ScoreBadge'
import StatusBadge from '../components/StatusBadge'
import { calculateScore, parseWeights, calculateTotalMonthly } from '../utils/scoring'
import { formatCurrency, formatMinutes, formatBedsBaths, formatSqft, formatRentRange } from '../utils/formatters'

const STATUSES = ['all', 'considering', 'visited', 'applied', 'rejected']

function SortIcon({ col, sort }) {
  if (sort.col !== col) return <ChevronUp size={12} className="text-slate-300" />
  return sort.dir === 'asc'
    ? <ChevronUp size={12} className="text-blue-500" />
    : <ChevronDown size={12} className="text-blue-500" />
}

export default function ApartmentList() {
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all')
  const [sort, setSort] = useState({ col: 'score', dir: 'desc' })
  const [selected, setSelected] = useState(new Set())
  const [collapsed, setCollapsed] = useState(new Set())
  const qc = useQueryClient()

  const { data: apartments = [], isLoading } = useQuery({
    queryKey: ['apartments'],
    queryFn: getApartments,
  })
  const { data: settings = {} } = useQuery({
    queryKey: ['settings'],
    queryFn: getSettings,
  })

  const deleteMut = useMutation({
    mutationFn: deleteApartment,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['apartments'] }),
  })

  const weights = parseWeights(settings)

  const rows = useMemo(() => {
    let list = apartments.map((a) => ({
      ...a,
      _score: calculateScore(a, weights, apartments),
      _total: calculateTotalMonthly(a),
    }))

    if (statusFilter !== 'all') list = list.filter((a) => a.status === statusFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        (a) =>
          (a.nickname || '').toLowerCase().includes(q) ||
          (a.address || '').toLowerCase().includes(q) ||
          (a.complex?.name || '').toLowerCase().includes(q)
      )
    }

    list.sort((a, b) => {
      let va = a[sort.col === 'score' ? '_score' : sort.col === 'total' ? '_total' : sort.col]
      let vb = b[sort.col === 'score' ? '_score' : sort.col === 'total' ? '_total' : sort.col]
      if (va == null) va = sort.dir === 'asc' ? Infinity : -Infinity
      if (vb == null) vb = sort.dir === 'asc' ? Infinity : -Infinity
      if (typeof va === 'string') return sort.dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va)
      return sort.dir === 'asc' ? va - vb : vb - va
    })

    return list
  }, [apartments, statusFilter, search, sort, weights])

  // Group rows: complexes get a header row, ungrouped go straight to the table
  const { grouped, ungrouped } = useMemo(() => {
    const complexMap = new Map()
    const ungrouped = []
    for (const apt of rows) {
      if (apt.complex_id && apt.complex) {
        if (!complexMap.has(apt.complex_id)) {
          complexMap.set(apt.complex_id, { complex: apt.complex, apts: [] })
        }
        complexMap.get(apt.complex_id).apts.push(apt)
      } else {
        ungrouped.push(apt)
      }
    }
    return { grouped: Array.from(complexMap.values()), ungrouped }
  }, [rows])

  function toggleSort(col) {
    setSort((s) => ({ col, dir: s.col === col && s.dir === 'desc' ? 'asc' : 'desc' }))
  }

  function toggleSelect(id) {
    setSelected((s) => {
      const next = new Set(s)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleCollapsed(complexId) {
    setCollapsed((s) => {
      const next = new Set(s)
      next.has(complexId) ? next.delete(complexId) : next.add(complexId)
      return next
    })
  }

  const th = (col, label) => (
    <th
      className="py-2 px-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide cursor-pointer select-none hover:text-slate-700"
      onClick={() => toggleSort(col)}
    >
      <span className="flex items-center gap-1">{label}<SortIcon col={col} sort={sort} /></span>
    </th>
  )

  async function handleDelete(id, name) {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return
    deleteMut.mutate(id)
    setSelected((s) => { const n = new Set(s); n.delete(id); return n })
  }

  function ApartmentRow({ apt, indented = false }) {
    return (
      <tr
        className={`border-t border-slate-50 hover:bg-slate-50 transition-colors ${selected.has(apt.id) ? 'bg-blue-50' : ''}`}
      >
        <td className="py-2 px-3">
          <input
            type="checkbox"
            className="rounded border-slate-300 text-blue-600"
            checked={selected.has(apt.id)}
            onChange={() => toggleSelect(apt.id)}
          />
        </td>
        <td className="py-2 px-3">
          <Link to={`/apartments/${apt.id}`} className={`font-medium text-slate-900 hover:text-blue-700 block ${indented ? 'pl-5' : ''}`}>
            {indented && <span className="text-slate-300 mr-1.5">└</span>}
            {apt.nickname}
          </Link>
          {apt.address && !indented && (
            <div className="text-xs text-slate-400 truncate max-w-[200px]">{apt.address}</div>
          )}
          {indented && apt.unit_number && (
            <div className="text-xs text-slate-400 pl-5">Unit {apt.unit_number}</div>
          )}
        </td>
        <td className="py-2 px-3 text-sm text-slate-700">{formatCurrency(apt.base_rent)}</td>
        <td className="py-2 px-3 text-sm font-medium text-slate-800">{formatCurrency(apt._total)}</td>
        <td className="py-2 px-3 text-sm text-slate-600">{formatBedsBaths(apt.bedrooms, apt.bathrooms)}</td>
        <td className="py-2 px-3 text-sm text-slate-600">{formatSqft(apt.sqft)}</td>
        <td className="py-2 px-3 text-sm text-slate-600">{formatMinutes(apt.commute_drive_minutes)}</td>
        <td className="py-2 px-3">
          <ScoreBadge score={apt._score} />
        </td>
        <td className="py-2 px-3">
          <StatusBadge status={apt.status} />
        </td>
        <td className="py-2 px-3">
          <div className="flex gap-1">
            <Link to={`/apartments/${apt.id}/edit`} className="p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 text-xs">
              Edit
            </Link>
            <button
              className="p-1.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-600"
              onClick={() => handleDelete(apt.id, apt.nickname)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </td>
      </tr>
    )
  }

  if (isLoading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading…</div>

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Apartments</h1>
        <Link to="/apartments/new" className="btn-primary">
          <Plus size={16} /> Add Apartment
        </Link>
      </div>

      {/* Filters */}
      <div className="card p-3 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input pl-8 py-1.5"
            placeholder="Search by name, address, or complex…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1 flex-wrap">
          {STATUSES.map((s) => (
            <button
              key={s}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
                statusFilter === s
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
              onClick={() => setStatusFilter(s)}
            >
              {s === 'all' ? 'All' : s}
              <span className="ml-1 text-xs opacity-70">
                ({s === 'all' ? apartments.length : apartments.filter((a) => a.status === s).length})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Compare action bar */}
      {selected.size >= 2 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center justify-between">
          <span className="text-sm text-blue-700 font-medium">{selected.size} selected</span>
          <Link
            to={`/compare?ids=${[...selected].join(',')}`}
            className="btn-primary py-1.5"
          >
            <GitCompare size={16} /> Compare Selected
          </Link>
        </div>
      )}

      {/* Table */}
      {rows.length === 0 ? (
        <div className="card p-12 text-center text-slate-400">
          {search || statusFilter !== 'all' ? 'No apartments match your filters.' : 'No apartments yet.'}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="py-2 px-3 w-8"><span className="sr-only">Select</span></th>
                {th('nickname', 'Name')}
                {th('base_rent', 'Base Rent')}
                {th('total', 'Total/mo')}
                {th('bedrooms', 'Beds/Baths')}
                {th('sqft', 'Sqft')}
                {th('commute_drive_minutes', 'Commute')}
                {th('score', 'Score')}
                <th className="py-2 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                <th className="py-2 px-3 w-16"></th>
              </tr>
            </thead>
            <tbody>
              {/* Complex groups */}
              {grouped.map(({ complex, apts }) => {
                const isCollapsed = collapsed.has(complex.id)
                const priceRange = formatRentRange({ base_rent: null, floor_plans: apts.map((a) => ({ base_rent: a.base_rent })) })
                return (
                  <>
                    {/* Complex header row */}
                    <tr key={`complex-${complex.id}`} className="bg-slate-100 border-t border-slate-200">
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          className="rounded border-slate-300 text-blue-600"
                          checked={apts.every((a) => selected.has(a.id))}
                          onChange={() => {
                            const allSelected = apts.every((a) => selected.has(a.id))
                            setSelected((s) => {
                              const next = new Set(s)
                              apts.forEach((a) => allSelected ? next.delete(a.id) : next.add(a.id))
                              return next
                            })
                          }}
                        />
                      </td>
                      <td colSpan={9} className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => toggleCollapsed(complex.id)}
                          className="flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
                        >
                          {isCollapsed
                            ? <ChevronRight size={14} className="text-slate-400" />
                            : <ChevronDown size={14} className="text-slate-400" />}
                          <Building2 size={14} className="text-slate-400" />
                          {complex.name}
                          <span className="font-normal text-slate-400 text-xs">
                            {apts.length} listing{apts.length !== 1 ? 's' : ''}
                          </span>
                          {priceRange && (
                            <span className="font-normal text-slate-500 text-xs">{priceRange}</span>
                          )}
                        </button>
                      </td>
                    </tr>
                    {/* Complex listings (collapsible) */}
                    {!isCollapsed && apts.map((apt) => (
                      <ApartmentRow key={apt.id} apt={apt} indented />
                    ))}
                  </>
                )
              })}

              {/* Ungrouped apartments */}
              {ungrouped.map((apt) => (
                <ApartmentRow key={apt.id} apt={apt} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
