import {
  AlertTriangle,
  Building2,
  FileText,
  Landmark,
  Users,
  Wallet,
} from 'lucide-react'
import { formatCompactInr, formatDate, formatFy, shortFy } from '../lib/format'
import type { CompanyAnalysis, TimelineItem } from '../lib/types'
import { StatusBadge } from './StatusBadge'

interface CorporateTimelineProps {
  analysis: CompanyAnalysis
  onJumpToFiling: (filingId: string) => void
}

function categoryIcon(category: TimelineItem['category']) {
  switch (category) {
    case 'milestone':
      return Building2
    case 'capital':
      return Wallet
    case 'debt':
      return Landmark
    case 'governance':
      return Users
    case 'filing':
      return FileText
  }
}

export function CorporateTimeline({ analysis, onJumpToFiling }: CorporateTimelineProps) {
  const { presentYears, missingYears, totalYears } = analysis.annualReturnCoverage

  return (
    <section id="timeline" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4">
        <h2 className="text-lg font-semibold tracking-tight text-slate-950">
          Corporate Milestones &amp; Governance
        </h2>
        <p className="text-xs text-slate-500 sm:text-[13px]">
          Key non-financial events arranged chronologically; unverified dates are pinned separately.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Timeline */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-8">
          <ol className="relative space-y-5 border-l border-slate-200 pl-6">
            {analysis.timeline.map((item) => {
              const Icon = categoryIcon(item.category)
              const dotClass = item.dateUncertain
                ? 'border-amber-400 bg-amber-100 text-amber-800'
                : item.badgeKind === 'date_conflict'
                  ? 'border-amber-300 bg-amber-50 text-amber-700'
                  : item.badgeKind === 'late_filing'
                    ? 'border-orange-300 bg-orange-50 text-orange-700'
                    : item.badgeKind === 'revised'
                      ? 'border-sky-300 bg-sky-50 text-sky-700'
                      : 'border-slate-300 bg-white text-slate-600'

              return (
                <li key={item.id} className="relative">
                  <span
                    className={`absolute -left-[35px] flex h-6 w-6 items-center justify-center rounded-full border ${dotClass}`}
                  >
                    {item.dateUncertain ? (
                      <AlertTriangle className="h-3 w-3" />
                    ) : (
                      <Icon className="h-3 w-3" />
                    )}
                  </span>

                  <div
                    className={`rounded-xl border p-3.5 transition-colors ${
                      item.dateUncertain
                        ? 'border-dashed border-amber-300 bg-amber-50/50'
                        : 'border-slate-100 bg-slate-50/50 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-semibold ${
                          item.dateUncertain ? 'text-amber-800' : 'text-slate-500'
                        }`}
                      >
                        {item.displayDate}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.badge && item.badgeKind && (
                          <StatusBadge kind={item.badgeKind} label={item.badge} />
                        )}
                        {item.filingIds.map((fid) => (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => onJumpToFiling(fid)}
                            className="cursor-pointer rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 hover:border-slate-400 hover:text-slate-950"
                          >
                            {fid}
                          </button>
                        ))}
                      </div>
                    </div>

                    <h3 className="mt-1.5 text-[13.5px] font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.subtitle}</p>
                    {item.warningNote && (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-900">
                        {item.warningNote}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </div>

        {/* Right Column: Governance & Coverage Summary */}
        <div className="space-y-4 lg:col-span-4">
          {/* Board Snapshot */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              Board of Directors
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Inferred from incorporation and change filings
            </p>
            <ul className="mt-3 space-y-2">
              {analysis.currentDirectors.map((name) => {
                const isFounder = analysis.foundingDirectors.includes(name)
                const joinEvt = analysis.directorEvents.find(
                  (e) => e.name === name && (e.type === 'joined' || e.type === 'incorporated'),
                )
                return (
                  <li
                    key={name}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{name}</div>
                      <div className="text-[11px] text-slate-500">
                        {isFounder ? 'Founding director' : 'Joined'} ·{' '}
                        {formatDate(joinEvt?.date)}
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700">
                      Current
                    </span>
                  </li>
                )
              })}
              {analysis.directorEvents
                .filter((e) => e.type === 'left')
                .map((evt) => (
                  <li
                    key={`${evt.filingId}-${evt.name}`}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-slate-500"
                  >
                    <div>
                      <div className="text-xs font-medium text-slate-700">{evt.name}</div>
                      <div className="text-[11px] text-slate-400">
                        Exited · {formatDate(evt.date)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJumpToFiling(evt.filingId)}
                      className="cursor-pointer font-mono text-[10px] text-slate-400 underline hover:text-slate-800"
                    >
                      {evt.filingId}
                    </button>
                  </li>
                ))}
            </ul>
          </div>

          {/* Capital Summary */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <Wallet className="h-3.5 w-3.5 text-slate-400" />
              Capital &amp; Ownership Notes
            </div>
            <dl className="mt-3 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Initial capital (2016)</dt>
                <dd className="font-semibold text-slate-900">
                  {formatCompactInr(analysis.incorporationCapitalInr)}
                </dd>
              </div>
              {analysis.shareAllotments.map((allot) => (
                <div key={allot.filingId} className="flex items-center justify-between">
                  <dt className="text-slate-500">
                    Share allotment ({allot.isoDate.slice(0, 4)})
                  </dt>
                  <dd className="font-semibold text-slate-900">
                    {formatCompactInr(allot.raisedInr)}
                  </dd>
                </div>
              ))}
              {analysis.latestShareholders && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <dt className="text-slate-500">Last known shareholders</dt>
                  <dd className="font-semibold text-slate-900">
                    {analysis.latestShareholders.count}{' '}
                    <span className="font-normal text-slate-400">
                      ({formatFy(analysis.latestShareholders.financialYear)})
                    </span>
                  </dd>
                </div>
              )}
            </dl>
            <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
              Filings do not state whether the{' '}
              {analysis.shareAllotments[0]?.isoDate.slice(0, 4) ?? 'share'} allotment added new
              shareholders or how much was face value vs. premium.
            </p>
          </div>

          {/* Filing Coverage Strip */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Annual Return Coverage
              </span>
              <span className="text-xs font-semibold text-slate-900 tabular-nums">
                {presentYears.length} / {totalYears} FYs
              </span>
            </div>
            <div className="mt-3 grid grid-cols-9 gap-1 sm:gap-1.5">
              {analysis.years.map((y) => {
                const hasReturn = y.shareholders !== null
                return (
                  <div
                    key={y.financialYear}
                    title={`${formatFy(y.financialYear)}: ${
                      hasReturn ? `${y.shareholders} shareholders` : 'No annual return'
                    }`}
                    className={`flex h-7 items-center justify-center rounded text-[9px] font-medium sm:text-[10px] ${
                      hasReturn
                        ? 'bg-emerald-600 text-white'
                        : 'border border-dashed border-slate-300 bg-slate-50 text-slate-400'
                    }`}
                  >
                    {shortFy(y.financialYear).slice(0, 2)}
                  </div>
                )
              })}
            </div>
            <p className="mt-2.5 text-[11px] text-slate-500">
              Present: {presentYears.map(shortFy).join(', ')}. Missing:{' '}
              {missingYears.map(shortFy).join(', ')}.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
