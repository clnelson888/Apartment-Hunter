const CRITERIA = [
  { key: 'weight_total_cost', label: 'Total Monthly Cost', description: 'Lower cost = higher score' },
  { key: 'weight_commute', label: 'Commute Time', description: 'Shorter commute = higher score' },
  { key: 'weight_sqft_per_dollar', label: 'Space per Dollar', description: 'More sqft per $ = higher score' },
  { key: 'weight_amenities', label: 'Amenities', description: 'More amenities = higher score' },
  { key: 'weight_personal_rating', label: 'Personal Rating', description: 'Your direct 1–10 score' },
]

export default function WeightSliders({ values, onChange }) {
  const total = CRITERIA.reduce((s, { key }) => s + Number(values[key] || 0), 0)

  function handleChange(key, val) {
    onChange({ ...values, [key]: Number(val) })
  }

  return (
    <div className="space-y-4">
      {CRITERIA.map(({ key, label, description }) => (
        <div key={key}>
          <div className="flex justify-between items-baseline mb-1">
            <label className="text-sm font-medium text-slate-700">{label}</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="100"
                className="w-16 rounded-md border-slate-200 text-sm text-right py-1 px-2 focus:border-blue-500 focus:ring-blue-500"
                value={values[key] ?? 0}
                onChange={(e) => handleChange(key, e.target.value)}
              />
              <span className="text-sm text-slate-400">%</span>
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            className="w-full accent-blue-600"
            value={values[key] ?? 0}
            onChange={(e) => handleChange(key, e.target.value)}
          />
          <p className="text-xs text-slate-400 mt-0.5">{description}</p>
        </div>
      ))}

      <div className={`flex justify-between text-sm font-medium pt-2 border-t border-slate-100 ${total !== 100 ? 'text-amber-600' : 'text-slate-500'}`}>
        <span>Total weight</span>
        <span>{total}%</span>
      </div>
      {total !== 100 && (
        <p className="text-xs text-amber-600 -mt-2">
          Weights don't need to sum to 100% — they are used as relative proportions.
        </p>
      )}
    </div>
  )
}
