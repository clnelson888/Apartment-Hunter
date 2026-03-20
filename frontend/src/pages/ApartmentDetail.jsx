import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Edit, Trash2, GitCompare, MapPin, Calendar, ExternalLink, CheckCircle2, XCircle, Star, Car, Copy, Building2 } from 'lucide-react'
import { getApartment, getApartments, getSettings, deleteApartment, duplicateApartment } from '../api/client'
import { ScoreBadge, ScoreBar } from '../components/ScoreBadge'
import StatusBadge from '../components/StatusBadge'
import FeeBreakdown from '../components/FeeBreakdown'
import CommuteCalculator from '../components/CommuteCalculator'
import { calculateScore, parseWeights } from '../utils/scoring'
import { formatBedsBaths, formatSqft, formatDate, formatCurrency } from '../utils/formatters'

const check = (v, label) => (
  <div className={`flex items-center gap-2 text-sm ${v ? 'text-slate-700' : 'text-slate-300'}`}>
    {v
      ? <CheckCircle2 size={14} className="text-green-500 shrink-0" />
      : <XCircle size={14} className="text-slate-200 shrink-0" />}
    {label}
  </div>
)

export default function ApartmentDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data: apt, isLoading } = useQuery({ queryKey: ['apartment', id], queryFn: () => getApartment(id) })
  const { data: allApts = [] } = useQuery({ queryKey: ['apartments'], queryFn: getApartments })
  const { data: settings = {} } = useQuery({ queryKey: ['settings'], queryFn: getSettings })

  const deleteMut = useMutation({
    mutationFn: deleteApartment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['apartments'] })
      navigate('/apartments')
    },
  })

  const dupMut = useMutation({
    mutationFn: duplicateApartment,
    onSuccess: (newApt) => {
      qc.invalidateQueries({ queryKey: ['apartments'] })
      navigate(`/apartments/${newApt.id}/edit`)
    },
  })

  if (isLoading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading…</div>
  if (!apt) return <div className="text-center py-16 text-slate-400">Apartment not found.</div>

  const weights = parseWeights(settings)
  const score = calculateScore(apt, weights, allApts)

  const images = Array.isArray(apt.images) ? apt.images : []

  async function handleDelete() {
    if (!confirm(`Delete "${apt.nickname}"? This cannot be undone.`)) return
    deleteMut.mutate(id)
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900">{apt.nickname}</h1>
            <StatusBadge status={apt.status} />
            {score != null && <ScoreBadge score={score} size="lg" />}
          </div>
          {apt.complex && (
            <p className="flex items-center gap-1.5 text-slate-500 text-sm mt-0.5">
              <Building2 size={13} className="shrink-0" />
              {apt.complex.name}
            </p>
          )}
          {apt.address && (
            <p className="flex items-center gap-1.5 text-slate-500 text-sm mt-0.5">
              <MapPin size={14} className="shrink-0" />
              {apt.address}
              {apt.unit_number && ` — Unit #${apt.unit_number}`}
              {apt.floor && ` (Floor ${apt.floor})`}
            </p>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          {apt.source_url && (
            <a href={apt.source_url} target="_blank" rel="noopener noreferrer" className="btn-secondary">
              <ExternalLink size={15} /> Listing
            </a>
          )}
          <Link to={`/compare?ids=${id}`} className="btn-secondary">
            <GitCompare size={15} /> Compare
          </Link>
          <button
            className="btn-secondary"
            onClick={() => dupMut.mutate(id)}
            disabled={dupMut.isPending}
            title="Duplicate this listing"
          >
            <Copy size={15} /> {dupMut.isPending ? 'Duplicating…' : 'Duplicate'}
          </button>
          <Link to={`/apartments/${id}/edit`} className="btn-secondary">
            <Edit size={15} /> Edit
          </Link>
          <button className="btn-danger" onClick={handleDelete} disabled={deleteMut.isPending}>
            <Trash2 size={15} /> Delete
          </button>
        </div>
      </div>

      {/* Images */}
      {images.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {images.map((src, i) => (
            <img key={i} src={src} alt={`Photo ${i + 1}`} className="h-48 rounded-xl object-cover shrink-0" />
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Key facts */}
          <div className="card p-5">
            <h2 className="section-title">Key Facts</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-xs text-slate-400 mb-0.5">Beds / Baths</div>
                <div className="font-semibold text-slate-800">{formatBedsBaths(apt.bedrooms, apt.bathrooms)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-0.5">Square Footage</div>
                <div className="font-semibold text-slate-800">{formatSqft(apt.sqft)}</div>
              </div>
              {apt.available_date && (
                <div>
                  <div className="text-xs text-slate-400 mb-0.5">Available</div>
                  <div className="font-semibold text-slate-800 flex items-center gap-1">
                    <Calendar size={13} className="text-slate-400" />
                    {formatDate(apt.available_date)}
                  </div>
                </div>
              )}
              {apt.lease_term_months && (
                <div>
                  <div className="text-xs text-slate-400 mb-0.5">Lease Term</div>
                  <div className="font-semibold text-slate-800">
                    {apt.lease_term_months === 1 ? 'Month-to-month' : `${apt.lease_term_months} months`}
                  </div>
                </div>
              )}
              {apt.sqft && apt.base_rent && (
                <div>
                  <div className="text-xs text-slate-400 mb-0.5">Price per sqft</div>
                  <div className="font-semibold text-slate-800">${(apt.base_rent / apt.sqft).toFixed(2)}</div>
                </div>
              )}
              {apt.floor && (
                <div>
                  <div className="text-xs text-slate-400 mb-0.5">Floor</div>
                  <div className="font-semibold text-slate-800">{apt.floor}</div>
                </div>
              )}
            </div>
          </div>

          {/* Amenities */}
          <div className="card p-5">
            <h2 className="section-title">Amenities</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-2 gap-x-4">
              {check(apt.has_in_unit_laundry, 'In-Unit Laundry')}
              {check(apt.has_laundry_in_building, 'Laundry in Building')}
              {check(apt.has_dishwasher, 'Dishwasher')}
              {check(apt.has_ac, 'Air Conditioning')}
              {check(apt.has_heat, 'Heat Included')}
              {check(apt.has_gym, 'Gym')}
              {check(apt.has_pool, 'Pool')}
              {check(apt.has_balcony, 'Balcony / Patio')}
              {check(apt.has_yard, 'Yard')}
              {check(apt.has_storage, 'Storage')}
              {check(apt.has_ev_charging, 'EV Charging')}
              {check(apt.has_concierge, 'Concierge')}
              {check(apt.furnished, 'Furnished')}
              {check(apt.pet_friendly, 'Pet Friendly')}
              {check(!apt.smoking_allowed, 'Non-smoking')}
            </div>
            {apt.parking_type && (
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2 text-sm text-slate-600">
                <Car size={14} className="text-slate-400" />
                Parking: {apt.parking_type}
                {apt.parking_spots > 0 && ` (${apt.parking_spots} spot${apt.parking_spots !== 1 ? 's' : ''})`}
              </div>
            )}
            {apt.pet_friendly && apt.pet_restrictions && (
              <p className="mt-2 text-xs text-slate-400">Pet restrictions: {apt.pet_restrictions}</p>
            )}
          </div>

          {/* Commute Calculator */}
          <div className="card p-5">
            <h2 className="section-title">Commute Calculator</h2>
            <CommuteCalculator
              defaultOrigin={apt.address || ''}
              defaultDestination={apt.commute_work_address || settings.default_work_address || ''}
              defaultDepartureTime={apt.commute_departure_time || settings.default_departure_time || '08:00'}
              apartmentId={apt.id}
              savedResult={
                apt.commute_drive_minutes != null
                  ? {
                      drive_minutes: apt.commute_drive_minutes,
                      transit_minutes: apt.commute_transit_minutes,
                      walk_minutes: apt.commute_walk_minutes,
                      bike_minutes: apt.commute_bike_minutes,
                      source: apt.commute_source || 'osrm',
                    }
                  : null
              }
              onSaved={() => qc.invalidateQueries({ queryKey: ['apartment', id] })}
            />
          </div>

          {/* Notes */}
          {(apt.pros || apt.cons || apt.notes) && (
            <div className="card p-5">
              <h2 className="section-title">Notes</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {apt.pros && (
                  <div>
                    <div className="text-xs font-semibold text-green-600 uppercase tracking-wide mb-1">Pros</div>
                    <ul className="space-y-1">
                      {apt.pros.split('\n').filter(Boolean).map((p, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-sm text-slate-700">
                          <span className="text-green-500 mt-0.5">+</span>{p}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {apt.cons && (
                  <div>
                    <div className="text-xs font-semibold text-red-500 uppercase tracking-wide mb-1">Cons</div>
                    <ul className="space-y-1">
                      {apt.cons.split('\n').filter(Boolean).map((c, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-sm text-slate-700">
                          <span className="text-red-400 mt-0.5">−</span>{c}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              {apt.notes && (
                <p className="mt-3 text-sm text-slate-600 whitespace-pre-wrap border-t border-slate-100 pt-3">{apt.notes}</p>
              )}
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-5">
          {/* Cost breakdown */}
          <div className="card p-5">
            <h2 className="section-title">Monthly Cost</h2>
            <FeeBreakdown apartment={apt} />
          </div>

          {/* Score breakdown */}
          {score != null && (
            <div className="card p-5">
              <h2 className="section-title">Score</h2>
              <div className="text-4xl font-bold text-center mb-3" style={{ color: score >= 7 ? '#16a34a' : score >= 4 ? '#d97706' : '#dc2626' }}>
                {score}<span className="text-xl text-slate-300">/10</span>
              </div>
              <ScoreBar score={score} showLabel={false} />
              {apt.personal_rating && (
                <div className="mt-3 flex items-center justify-between text-sm text-slate-500 pt-3 border-t border-slate-100">
                  <span className="flex items-center gap-1"><Star size={13} className="text-amber-400" /> Your rating</span>
                  <span className="font-medium">{apt.personal_rating}/10</span>
                </div>
              )}
            </div>
          )}

          {/* One-time costs */}
          {(apt.deposit > 0 || apt.application_fee > 0 || apt.pet_deposit > 0) && (
            <div className="card p-5">
              <h2 className="section-title">One-Time Costs</h2>
              <div className="space-y-2 text-sm">
                {apt.deposit > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Deposit {apt.deposit_refundable ? '(refundable)' : ''}</span>
                    <span className="font-medium">{formatCurrency(apt.deposit)}</span>
                  </div>
                )}
                {apt.application_fee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Application Fee</span>
                    <span className="font-medium">{formatCurrency(apt.application_fee)}</span>
                  </div>
                )}
                {apt.pet_deposit > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Pet Deposit</span>
                    <span className="font-medium">{formatCurrency(apt.pet_deposit)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-100 font-semibold">
                  <span>Total move-in</span>
                  <span>{formatCurrency((apt.deposit || 0) + (apt.application_fee || 0) + (apt.pet_deposit || 0))}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
