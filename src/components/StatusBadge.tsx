import type { FilingBadgeKind } from '../lib/types'

const BADGE_STYLES: Record<FilingBadgeKind, string> = {
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  revised: 'bg-sky-50 text-sky-800 border-sky-200/80',
  superseded: 'bg-slate-100 text-slate-600 border-slate-200',
  duplicate: 'bg-slate-100 text-slate-600 border-slate-200',
  check_unit: 'bg-amber-50 text-amber-900 border-amber-300/80',
  date_conflict: 'bg-amber-50 text-amber-900 border-amber-300/80',
  late_filing: 'bg-orange-50 text-orange-800 border-orange-200/80',
  partial_year: 'bg-slate-100 text-slate-700 border-slate-200',
  non_iso_date: 'bg-violet-50 text-violet-800 border-violet-200/80',
}

interface StatusBadgeProps {
  kind: FilingBadgeKind
  label: string
}

export function StatusBadge({ kind, label }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 ${BADGE_STYLES[kind]}`}
    >
      {label}
    </span>
  )
}
