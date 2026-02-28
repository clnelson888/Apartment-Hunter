import { Link } from 'react-router-dom'
import { MapPin, Clock, DollarSign, Maximize2 } from 'lucide-react'
import { ScoreBadge } from './ScoreBadge'
import StatusBadge from './StatusBadge'
import { formatCurrency, formatMinutes, formatBedsBaths, formatSqft } from '../utils/formatters'
import { calculateTotalMonthly, calculateScore, parseWeights } from '../utils/scoring'

export default function ApartmentCard({ apartment, allApartments, settings }) {
  const weights = parseWeights(settings)
  const score = calculateScore(apartment, weights, allApartments)
  const total = calculateTotalMonthly(apartment)

  return (
    <Link
      to={`/apartments/${apartment.id}`}
      className="card block p-5 hover:shadow-md transition-shadow group"
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-900 group-hover:text-blue-700 truncate">
            {apartment.nickname || 'Untitled Apartment'}
          </h3>
          {apartment.address && (
            <p className="text-sm text-slate-500 flex items-center gap-1 mt-0.5 truncate">
              <MapPin size={12} className="shrink-0" />
              {apartment.address}
              {apartment.unit_number && ` #${apartment.unit_number}`}
            </p>
          )}
        </div>
        <div className="shrink-0 flex flex-col items-end gap-1">
          <ScoreBadge score={score} size="lg" />
          <StatusBadge status={apartment.status} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div className="flex items-center gap-1.5 text-slate-700">
          <DollarSign size={14} className="text-slate-400 shrink-0" />
          <span className="font-medium text-slate-900">{formatCurrency(apartment.base_rent)}</span>
          <span className="text-slate-400">/mo base</span>
        </div>
        {total > apartment.base_rent && (
          <div className="flex items-center gap-1.5 text-slate-700">
            <DollarSign size={14} className="text-amber-400 shrink-0" />
            <span className="font-medium">{formatCurrency(total)}</span>
            <span className="text-slate-400">/mo total</span>
          </div>
        )}
        <div className="text-slate-600">
          {formatBedsBaths(apartment.bedrooms, apartment.bathrooms)}
        </div>
        {apartment.sqft && (
          <div className="flex items-center gap-1.5 text-slate-600">
            <Maximize2 size={14} className="text-slate-400 shrink-0" />
            {formatSqft(apartment.sqft)}
          </div>
        )}
        {apartment.commute_drive_minutes != null && (
          <div className="flex items-center gap-1.5 text-slate-600">
            <Clock size={14} className="text-slate-400 shrink-0" />
            {formatMinutes(apartment.commute_drive_minutes)} drive
          </div>
        )}
      </div>

      {(apartment.pros || apartment.cons) && (
        <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 line-clamp-2">
          {apartment.pros && <span className="text-green-600">+ {apartment.pros.split('\n')[0]}</span>}
        </div>
      )}
    </Link>
  )
}
