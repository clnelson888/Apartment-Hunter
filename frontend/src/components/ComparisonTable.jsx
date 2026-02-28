import { Link } from 'react-router-dom'
import { CheckCircle2, XCircle, MinusCircle } from 'lucide-react'
import { ScoreBadge } from './ScoreBadge'
import FeeBreakdown from './FeeBreakdown'
import { formatCurrency, formatMinutes, formatBedsBaths, formatSqft, formatDate } from '../utils/formatters'
import { calculateScore, parseWeights, calculateTotalMonthly } from '../utils/scoring'

const bool = (v) => {
  if (v == null) return <MinusCircle size={14} className="text-slate-300" />
  return v
    ? <CheckCircle2 size={14} className="text-green-500" />
    : <XCircle size={14} className="text-slate-300" />
}

function Row({ label, cells, highlight = 'high' }) {
  // highlight: 'high' = highest value is best, 'low' = lowest value is best, false = no highlight
  const nums = cells.map((c) => (typeof c === 'number' ? c : null))
  const validNums = nums.filter((n) => n != null)
  const best =
    highlight === 'high' ? Math.max(...validNums) :
    highlight === 'low'  ? Math.min(...validNums) : null

  return (
    <tr className="border-t border-slate-100 hover:bg-slate-50/50">
      <td className="py-2.5 px-3 text-sm font-medium text-slate-600 bg-slate-50 w-40">{label}</td>
      {cells.map((cell, i) => {
        const isNum = typeof cell === 'number'
        const isBest = highlight && isNum && cell === best && validNums.length > 1
        return (
          <td
            key={i}
            className={`py-2.5 px-4 text-sm text-center ${isBest ? 'bg-green-50 font-semibold text-green-700' : 'text-slate-700'}`}
          >
            {cell == null ? <span className="text-slate-300">—</span> : typeof cell === 'boolean' ? bool(cell) : String(cell)}
          </td>
        )
      })}
    </tr>
  )
}

export default function ComparisonTable({ apartments, settings }) {
  if (!apartments || apartments.length < 2) return null
  const weights = parseWeights(settings)
  const scores = apartments.map((a) => calculateScore(a, weights, apartments))
  const totals = apartments.map((a) => calculateTotalMonthly(a))

  const SECTIONS = [
    {
      title: 'Score & Cost',
      rows: [
        { label: 'Score', cells: scores.map((s) => s), render: (v, i) => <ScoreBadge score={scores[i]} size="md" />, highlight: 'high', numeric: true },
        { label: 'Base Rent', cells: apartments.map((a) => a.base_rent), render: (v) => formatCurrency(v), highlight: 'low', numeric: true },
        { label: 'Total / Month', cells: totals, render: (v) => formatCurrency(v), highlight: 'low', numeric: true },
        { label: 'Deposit', cells: apartments.map((a) => a.deposit), render: (v) => formatCurrency(v, '—'), highlight: 'low', numeric: true },
        { label: 'Application Fee', cells: apartments.map((a) => a.application_fee), render: (v) => formatCurrency(v, '—'), highlight: 'low', numeric: true },
      ],
    },
    {
      title: 'Size',
      rows: [
        { label: 'Bedrooms', cells: apartments.map((a) => a.bedrooms), render: (v) => v === 0 ? 'Studio' : v ?? '—', highlight: 'high', numeric: true },
        { label: 'Bathrooms', cells: apartments.map((a) => a.bathrooms), render: (v) => v ?? '—', highlight: 'high', numeric: true },
        { label: 'Sq Ft', cells: apartments.map((a) => a.sqft), render: (v) => formatSqft(v), highlight: 'high', numeric: true },
        { label: '$ / Sqft', cells: apartments.map((a) => a.sqft && a.base_rent ? parseFloat((a.base_rent / a.sqft).toFixed(2)) : null), render: (v) => v != null ? `$${v}` : '—', highlight: 'low', numeric: true },
        { label: 'Available', cells: apartments.map((a) => a.available_date), render: (v) => formatDate(v), highlight: false },
        { label: 'Lease Term', cells: apartments.map((a) => a.lease_term_months), render: (v) => v ? `${v} mo` : '—', highlight: false },
      ],
    },
    {
      title: 'Commute',
      rows: [
        { label: 'Drive', cells: apartments.map((a) => a.commute_drive_minutes), render: (v) => formatMinutes(v), highlight: 'low', numeric: true },
        { label: 'Transit', cells: apartments.map((a) => a.commute_transit_minutes), render: (v) => formatMinutes(v), highlight: 'low', numeric: true },
        { label: 'Walk', cells: apartments.map((a) => a.commute_walk_minutes), render: (v) => formatMinutes(v), highlight: 'low', numeric: true },
        { label: 'Bike', cells: apartments.map((a) => a.commute_bike_minutes), render: (v) => formatMinutes(v), highlight: 'low', numeric: true },
      ],
    },
    {
      title: 'Amenities',
      rows: [
        { label: 'In-Unit Laundry', cells: apartments.map((a) => !!a.has_in_unit_laundry), highlight: 'high' },
        { label: 'Laundry in Bldg', cells: apartments.map((a) => !!a.has_laundry_in_building), highlight: 'high' },
        { label: 'Dishwasher', cells: apartments.map((a) => !!a.has_dishwasher), highlight: 'high' },
        { label: 'A/C', cells: apartments.map((a) => !!a.has_ac), highlight: 'high' },
        { label: 'Heat', cells: apartments.map((a) => !!a.has_heat), highlight: 'high' },
        { label: 'Gym', cells: apartments.map((a) => !!a.has_gym), highlight: 'high' },
        { label: 'Pool', cells: apartments.map((a) => !!a.has_pool), highlight: 'high' },
        { label: 'Parking', cells: apartments.map((a) => !!a.has_parking || !!a.parking_type), highlight: 'high' },
        { label: 'Balcony', cells: apartments.map((a) => !!a.has_balcony), highlight: 'high' },
        { label: 'Yard', cells: apartments.map((a) => !!a.has_yard), highlight: 'high' },
        { label: 'Storage', cells: apartments.map((a) => !!a.has_storage), highlight: 'high' },
        { label: 'EV Charging', cells: apartments.map((a) => !!a.has_ev_charging), highlight: 'high' },
        { label: 'Pet Friendly', cells: apartments.map((a) => !!a.pet_friendly), highlight: false },
        { label: 'Furnished', cells: apartments.map((a) => !!a.furnished), highlight: false },
      ],
    },
    {
      title: 'Monthly Fees',
      rows: [
        { label: 'Parking', cells: apartments.map((a) => a.fee_parking), render: (v) => v != null ? formatCurrency(v) : '—', highlight: 'low', numeric: true },
        { label: 'Trash', cells: apartments.map((a) => a.fee_trash), render: (v) => v != null ? formatCurrency(v) : '—', highlight: 'low', numeric: true },
        { label: 'Internet', cells: apartments.map((a) => a.fee_internet), render: (v) => v != null ? formatCurrency(v) : '—', highlight: 'low', numeric: true },
        { label: 'Electricity', cells: apartments.map((a) => a.fee_electricity), render: (v) => v != null ? formatCurrency(v) : '—', highlight: 'low', numeric: true },
        { label: 'Gas', cells: apartments.map((a) => a.fee_gas), render: (v) => v != null ? formatCurrency(v) : '—', highlight: 'low', numeric: true },
        { label: 'Water', cells: apartments.map((a) => a.fee_water), render: (v) => v != null ? formatCurrency(v) : '—', highlight: 'low', numeric: true },
        { label: "Renter's Ins.", cells: apartments.map((a) => a.fee_renter_insurance), render: (v) => v != null ? formatCurrency(v) : '—', highlight: 'low', numeric: true },
        { label: 'Pet Fee', cells: apartments.map((a) => a.fee_pet), render: (v) => v != null ? formatCurrency(v) : '—', highlight: 'low', numeric: true },
      ],
    },
    {
      title: 'Your Notes',
      rows: [
        { label: 'Rating', cells: apartments.map((a) => a.personal_rating), render: (v) => v ? `${v}/10` : '—', highlight: 'high', numeric: true },
        { label: 'Status', cells: apartments.map((a) => a.status), render: (v) => v ?? '—', highlight: false },
      ],
    },
  ]

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] border-collapse">
        <thead>
          <tr className="bg-slate-800 text-white">
            <th className="py-3 px-3 text-left text-sm font-medium w-40">Criteria</th>
            {apartments.map((a) => (
              <th key={a.id} className="py-3 px-4 text-center text-sm font-medium">
                <Link to={`/apartments/${a.id}`} className="hover:underline">
                  {a.nickname}
                </Link>
                <div className="text-xs font-normal text-slate-300 mt-0.5 truncate max-w-[150px] mx-auto">
                  {a.address || 'No address'}
                </div>
              </th>
            ))}
          </tr>
        </thead>

        {SECTIONS.map((section) => (
          <tbody key={section.title}>
            <tr className="bg-slate-100">
              <td colSpan={apartments.length + 1} className="py-2 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {section.title}
              </td>
            </tr>
            {section.rows.map((row, ri) => {
              const renderFn = row.render || ((v) => v ?? '—')
              const validNums = row.numeric
                ? row.cells.filter((c) => c != null && !isNaN(Number(c))).map(Number)
                : []
              const bestNum =
                row.highlight === 'high' && validNums.length > 1 ? Math.max(...validNums) :
                row.highlight === 'low'  && validNums.length > 1 ? Math.min(...validNums) : null

              return (
                <tr key={ri} className="border-t border-slate-100 hover:bg-slate-50/50">
                  <td className="py-2.5 px-3 text-sm font-medium text-slate-600 bg-slate-50">{row.label}</td>
                  {row.cells.map((cell, ci) => {
                    const numVal = row.numeric && cell != null ? Number(cell) : null
                    const isBest = bestNum != null && numVal != null && numVal === bestNum
                    return (
                      <td
                        key={ci}
                        className={`py-2.5 px-4 text-sm text-center ${isBest ? 'bg-green-50 font-semibold text-green-700' : 'text-slate-700'}`}
                      >
                        {typeof cell === 'boolean'
                          ? bool(cell)
                          : row.render
                            ? row.render(cell, ci)
                            : cell ?? <span className="text-slate-300">—</span>}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>
    </div>
  )
}
