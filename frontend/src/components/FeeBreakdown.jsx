import { FEE_FIELDS, calculateTotalMonthly } from '../utils/scoring'
import { formatCurrency } from '../utils/formatters'

export default function FeeBreakdown({ apartment, compact = false }) {
  const total = calculateTotalMonthly(apartment)
  const activeFees = FEE_FIELDS.filter(({ key }) => apartment[key] > 0)

  if (compact) {
    return (
      <div className="text-sm">
        <div className="flex justify-between font-medium">
          <span>Base rent</span>
          <span>{formatCurrency(apartment.base_rent)}</span>
        </div>
        {activeFees.length > 0 && (
          <div className="flex justify-between text-slate-500 mt-1">
            <span>+ {activeFees.length} extra fee{activeFees.length !== 1 ? 's' : ''}</span>
            <span>+ {formatCurrency(total - apartment.base_rent)}</span>
          </div>
        )}
        <div className="flex justify-between font-semibold text-blue-700 mt-2 pt-2 border-t border-slate-100">
          <span>Total / month</span>
          <span>{formatCurrency(total)}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1 text-sm">
      <div className="flex justify-between py-1">
        <span className="text-slate-600">Base Rent</span>
        <span className="font-medium">{formatCurrency(apartment.base_rent)}</span>
      </div>

      {activeFees.map(({ key, label }) => (
        <div key={key} className="flex justify-between py-1 text-slate-500">
          <span>{label}</span>
          <span>{formatCurrency(apartment[key])}</span>
        </div>
      ))}

      {apartment.fee_other > 0 && apartment.fee_other_description && (
        <div className="text-xs text-slate-400 -mt-1 pl-0">
          ({apartment.fee_other_description})
        </div>
      )}

      <div className="flex justify-between py-2 mt-2 border-t-2 border-slate-200 font-semibold text-base text-blue-700">
        <span>Total / Month</span>
        <span>{formatCurrency(total)}</span>
      </div>

      {apartment.deposit > 0 && (
        <div className="flex justify-between py-1 text-slate-500 text-xs border-t border-slate-100 mt-1 pt-1">
          <span>Security Deposit {apartment.deposit_refundable ? '(refundable)' : '(non-refundable)'}</span>
          <span>{formatCurrency(apartment.deposit)}</span>
        </div>
      )}
      {apartment.application_fee > 0 && (
        <div className="flex justify-between py-1 text-slate-500 text-xs">
          <span>Application Fee (one-time)</span>
          <span>{formatCurrency(apartment.application_fee)}</span>
        </div>
      )}
      {apartment.pet_deposit > 0 && (
        <div className="flex justify-between py-1 text-slate-500 text-xs">
          <span>Pet Deposit (one-time)</span>
          <span>{formatCurrency(apartment.pet_deposit)}</span>
        </div>
      )}
    </div>
  )
}
