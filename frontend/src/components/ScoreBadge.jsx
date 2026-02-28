import { scoreColor } from '../utils/scoring'

const colorMap = {
  green: 'bg-green-100 text-green-700 ring-green-200',
  yellow: 'bg-amber-100 text-amber-700 ring-amber-200',
  red: 'bg-red-100 text-red-700 ring-red-200',
  gray: 'bg-slate-100 text-slate-500 ring-slate-200',
}

const barColorMap = {
  green: 'bg-green-500',
  yellow: 'bg-amber-400',
  red: 'bg-red-500',
  gray: 'bg-slate-300',
}

/** Shows a colored score pill, e.g. "8.4" */
export function ScoreBadge({ score, size = 'md' }) {
  const color = scoreColor(score)
  const cls = colorMap[color]
  const text = score != null ? score.toFixed ? score.toFixed(1) : score : '—'
  const sizeMap = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-2.5 py-1',
    lg: 'text-base px-3 py-1.5 font-semibold',
  }
  return (
    <span className={`inline-flex items-center rounded-full font-medium ring-1 ring-inset ${cls} ${sizeMap[size]}`}>
      {text}
    </span>
  )
}

/** Shows a horizontal score bar with label */
export function ScoreBar({ score, label, showLabel = true }) {
  const color = scoreColor(score)
  const pct = score != null ? Math.round((score / 10) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      {showLabel && <span className="text-sm text-slate-500 w-16 text-right">{score != null ? `${score}/10` : '—'}</span>}
      <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${barColorMap[color]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {label && <span className="text-xs text-slate-500">{label}</span>}
    </div>
  )
}

export default ScoreBadge
