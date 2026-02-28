import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Building2, DollarSign, Clock, Star, Plus, ArrowRight } from 'lucide-react'
import { getApartments } from '../api/client'
import { getSettings } from '../api/client'
import ApartmentCard from '../components/ApartmentCard'
import { ScoreBar } from '../components/ScoreBadge'
import { calculateScore, parseWeights, calculateTotalMonthly } from '../utils/scoring'
import { formatCurrency, formatMinutes, pluralize } from '../utils/formatters'

const STATUS_TABS = ['All', 'considering', 'visited', 'applied', 'rejected']

function StatCard({ icon: Icon, label, value, sub, color = 'blue' }) {
  const colorMap = {
    blue: 'text-blue-600 bg-blue-50',
    green: 'text-green-600 bg-green-50',
    amber: 'text-amber-600 bg-amber-50',
    purple: 'text-purple-600 bg-purple-50',
  }
  return (
    <div className="stat-card">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${colorMap[color]}`}>
        <Icon size={18} />
      </div>
      <div className="text-2xl font-bold text-slate-900 mt-2">{value}</div>
      <div className="text-sm font-medium text-slate-700">{label}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  )
}

export default function Dashboard() {
  const { data: apartments = [], isLoading: aptsLoading } = useQuery({
    queryKey: ['apartments'],
    queryFn: getApartments,
  })
  const { data: settings = {} } = useQuery({
    queryKey: ['settings'],
    queryFn: getSettings,
  })

  const weights = parseWeights(settings)

  const scored = apartments.map((a) => ({
    ...a,
    _score: calculateScore(a, weights, apartments),
  }))

  const topPicks = [...scored]
    .filter((a) => a._score != null && a.status !== 'rejected')
    .sort((a, b) => b._score - a._score)
    .slice(0, 3)

  const avgRent =
    apartments.length
      ? apartments.reduce((s, a) => s + (a.base_rent || 0), 0) / apartments.length
      : null

  const avgTotal =
    apartments.length
      ? apartments.reduce((s, a) => s + calculateTotalMonthly(a), 0) / apartments.length
      : null

  const avgCommute =
    apartments.filter((a) => a.commute_drive_minutes != null).length
      ? apartments.filter((a) => a.commute_drive_minutes != null).reduce((s, a) => s + a.commute_drive_minutes, 0) /
        apartments.filter((a) => a.commute_drive_minutes != null).length
      : null

  const statusCounts = apartments.reduce((acc, a) => {
    acc[a.status] = (acc[a.status] || 0) + 1
    return acc
  }, {})

  if (aptsLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        Loading…
      </div>
    )
  }

  if (!apartments.length) {
    return (
      <div className="text-center py-20">
        <div className="text-5xl mb-4">🏠</div>
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Welcome to Apartment Hunter</h1>
        <p className="text-slate-500 mb-8 max-w-md mx-auto">
          Start by adding your first apartment. Import from a listing URL or fill in the details manually.
        </p>
        <Link to="/apartments/new" className="btn-primary text-base px-6 py-3">
          <Plus size={18} />
          Add Your First Apartment
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Tracking {pluralize(apartments.length, 'apartment')}
          </p>
        </div>
        <Link to="/apartments/new" className="btn-primary">
          <Plus size={16} />
          Add Apartment
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Building2}
          label="Apartments Tracked"
          value={apartments.length}
          sub={`${statusCounts.applied || 0} applied, ${statusCounts.visited || 0} visited`}
          color="blue"
        />
        <StatCard
          icon={DollarSign}
          label="Avg Base Rent"
          value={formatCurrency(avgRent)}
          sub={avgTotal ? `${formatCurrency(avgTotal)} avg total/mo` : undefined}
          color="green"
        />
        <StatCard
          icon={Clock}
          label="Avg Commute"
          value={formatMinutes(avgCommute ? Math.round(avgCommute) : null)}
          sub={`${apartments.filter((a) => a.commute_drive_minutes != null).length} of ${apartments.length} calculated`}
          color="amber"
        />
        <StatCard
          icon={Star}
          label="Top Score"
          value={topPicks[0]?._score != null ? `${topPicks[0]._score}/10` : '—'}
          sub={topPicks[0]?.nickname}
          color="purple"
        />
      </div>

      {/* Top Picks */}
      {topPicks.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">🏆 Top Picks</h2>
            <Link to="/apartments" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {topPicks.map((apt) => (
              <ApartmentCard
                key={apt.id}
                apartment={apt}
                allApartments={apartments}
                settings={settings}
              />
            ))}
          </div>
        </div>
      )}

      {/* Score overview for all apartments */}
      {scored.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Score Overview</h2>
          <div className="card divide-y divide-slate-100">
            {[...scored]
              .sort((a, b) => (b._score ?? -1) - (a._score ?? -1))
              .map((apt) => (
                <Link
                  key={apt.id}
                  to={`/apartments/${apt.id}`}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="w-32 shrink-0 font-medium text-sm text-slate-800 truncate">{apt.nickname}</div>
                  <div className="flex-1">
                    <ScoreBar score={apt._score} />
                  </div>
                  <div className="text-sm text-slate-500 shrink-0">{formatCurrency(calculateTotalMonthly(apt))}/mo</div>
                </Link>
              ))}
          </div>
        </div>
      )}

      {/* Status breakdown */}
      {Object.keys(statusCounts).length > 1 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {['considering', 'visited', 'applied', 'rejected'].map((status) => (
            <Link
              key={status}
              to={`/apartments?status=${status}`}
              className="card p-4 text-center hover:shadow-md transition-shadow"
            >
              <div className="text-2xl font-bold text-slate-800">{statusCounts[status] || 0}</div>
              <div className="text-sm text-slate-500 capitalize">{status}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
