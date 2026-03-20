import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Building2 } from 'lucide-react'
import { getComplexes, deleteComplex } from '../api/client'

export default function ComplexList() {
  const qc = useQueryClient()
  const { data: complexes = [], isLoading } = useQuery({ queryKey: ['complexes'], queryFn: getComplexes })

  const deleteMut = useMutation({
    mutationFn: deleteComplex,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['complexes'] }),
  })

  function handleDelete(c) {
    if (!confirm(`Delete "${c.name}"? Apartments linked to this complex will become ungrouped.`)) return
    deleteMut.mutate(c.id)
  }

  if (isLoading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading…</div>

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Complexes</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage building complexes and their shared default values.
          </p>
        </div>
        <Link to="/complexes/new" className="btn-primary">
          <Plus size={16} /> New Complex
        </Link>
      </div>

      {complexes.length === 0 ? (
        <div className="card p-12 text-center">
          <Building2 size={40} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500 font-medium">No complexes yet</p>
          <p className="text-sm text-slate-400 mt-1">
            Create a complex to group apartments and share default values like fees and amenities.
          </p>
          <Link to="/complexes/new" className="btn-primary mt-4 inline-flex">
            <Plus size={16} /> New Complex
          </Link>
        </div>
      ) : (
        <div className="card divide-y divide-slate-100">
          {complexes.map((c) => (
            <div key={c.id} className="flex items-center justify-between p-4 gap-4">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900">{c.name}</div>
                {c.address && <div className="text-sm text-slate-500 truncate">{c.address}</div>}
                {c.website && (
                  <a
                    href={c.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-blue-600 hover:underline truncate block"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {c.website}
                  </a>
                )}
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="text-sm text-slate-400">
                  {c.apartment_count} listing{c.apartment_count !== 1 ? 's' : ''}
                </span>
                <Link to={`/complexes/${c.id}/edit`} className="btn-secondary text-sm py-1.5 px-3">
                  <Pencil size={14} /> Edit
                </Link>
                <button
                  className="btn-danger text-sm py-1.5 px-3"
                  onClick={() => handleDelete(c)}
                  disabled={deleteMut.isPending}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
