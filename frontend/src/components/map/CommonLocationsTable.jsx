import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Loader2 } from 'lucide-react'
import { calculateLocationCommutes } from '../../api/client'

function fmt(min) {
  if (min == null) return null
  if (min < 60) return `${min}m`
  return `${Math.floor(min / 60)}h ${min % 60}m`
}

function CommuteCell({ commute }) {
  if (!commute) {
    return <span className="text-slate-300">—</span>
  }
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      {commute.drive_minutes != null && (
        <span title="Drive">🚗 {fmt(commute.drive_minutes)}</span>
      )}
      {commute.walk_minutes != null && (
        <span title="Walk" className="text-slate-500">🚶 {fmt(commute.walk_minutes)}</span>
      )}
      {commute.bike_minutes != null && (
        <span title="Bike" className="text-slate-500">🚲 {fmt(commute.bike_minutes)}</span>
      )}
    </div>
  )
}

export default function CommonLocationsTable({ apartments, commonLocations }) {
  const qc = useQueryClient()
  const [calcLoading, setCalcLoading] = useState(null)

  const geocodedApts = apartments.filter((a) => a.address)

  async function handleCalc(locationId) {
    setCalcLoading(locationId)
    try {
      await calculateLocationCommutes(locationId)
      qc.invalidateQueries({ queryKey: ['common-locations'] })
    } catch (_) {
      // ignore — table will just stay empty
    } finally {
      setCalcLoading(null)
    }
  }

  if (commonLocations.length === 0) {
    return (
      <div className="text-center py-12 text-slate-400">
        <p className="text-sm">No common locations added yet.</p>
        <p className="text-xs mt-1">Use "Manage Locations" to add places like Costco or the gym.</p>
      </div>
    )
  }

  // Build lookup: commutesByKey[locationId][apartmentId] = commute row
  const commutesByKey = {}
  for (const loc of commonLocations) {
    commutesByKey[loc.id] = {}
    for (const c of loc.commutes ?? []) {
      commutesByKey[loc.id][c.apartment_id] = c
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm border-separate border-spacing-0">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-white text-left px-4 py-3 font-semibold text-slate-700 border-b border-slate-200 border-r min-w-[160px]">
              Location
            </th>
            {geocodedApts.map((apt) => (
              <th key={apt.id} className="px-4 py-3 font-medium text-slate-700 border-b border-slate-200 text-center min-w-[120px] bg-white">
                <div className="truncate max-w-[120px]" title={apt.nickname}>{apt.nickname}</div>
                {apt.address && (
                  <div className="text-xs font-normal text-slate-400 truncate max-w-[120px]" title={apt.address}>
                    {apt.address.split(',')[0]}
                  </div>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {commonLocations.map((loc, rowIdx) => (
            <tr key={loc.id} className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
              <td className={`sticky left-0 z-10 px-4 py-3 border-b border-r border-slate-100 min-w-[160px] ${rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900">{loc.name}</div>
                    {loc.category && (
                      <div className="text-xs text-slate-400 capitalize">{loc.category}</div>
                    )}
                  </div>
                  <button
                    onClick={() => handleCalc(loc.id)}
                    disabled={calcLoading === loc.id}
                    title="Recalculate commutes"
                    className="p-1 text-slate-400 hover:text-blue-600 rounded hover:bg-blue-50 flex-shrink-0 disabled:opacity-40"
                  >
                    {calcLoading === loc.id
                      ? <Loader2 size={13} className="animate-spin" />
                      : <RefreshCw size={13} />
                    }
                  </button>
                </div>
              </td>
              {geocodedApts.map((apt) => {
                const commute = commutesByKey[loc.id]?.[apt.id] ?? null
                return (
                  <td key={apt.id} className="px-4 py-3 border-b border-slate-100 text-center align-top">
                    <CommuteCell commute={commute} />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {geocodedApts.length === 0 && (
        <div className="text-center py-8 text-slate-400 text-sm">
          No apartments with addresses to show commutes for.
        </div>
      )}
    </div>
  )
}
