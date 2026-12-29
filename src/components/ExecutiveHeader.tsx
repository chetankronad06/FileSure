import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  Landmark,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import {
  formatCompactInr,
  formatCurrency,
  formatDate,
  formatFy,
  formatPct,
} from '../lib/format'
import type { CompanyAnalysis, DisplayUnit, PreviewMode } from '../lib/types'

interface ExecutiveHeaderProps {
  analysis: CompanyAnalysis
  displayUnit: DisplayUnit
  onDisplayUnitChange: (unit: DisplayUnit) => void
  previewMode: PreviewMode
  onJumpToFiling: (filingId: string) => void
  onJumpToSection: (sectionId: string) => void
}

export function ExecutiveHeader({
  analysis,
  displayUnit,
  onDisplayUnitChange,
  previewMode,
  onJumpToFiling,
  onJumpToSection,
}: ExecutiveHeaderProps) {
  const latest = analysis.latestYear
  const loan = analysis.loans[0]
  const totalEquityInr =
    (analysis.incorporationCapitalInr ?? 0) + analysis.totalCapitalRaisedPostIncorpInr
  const verifyCount = analysis.findings.filter((f) => f.category === 'verify').length
  const highSeverityCount = analysis.findings.filter(
    (f) => f.category === 'verify' && f.severity === 'high',
  ).length

  const cumulativeProfit =
    previewMode === 'if_crores'
      ? analysis.cumulativeProfitInrIfCrores
      : analysis.cumulativeProfitInrAsFiled
  const filedYearCount = analysis.years.filter((y) => !y.isMissing).length
  const firstAllotment = analysis.shareAllotments[0] ?? null
  const firstFyShort = analysis.years[0]?.shortLabel ?? ''
  const latestFyShort = latest?.shortLabel ?? ''
  const firstFullFyShort = analysis.firstFullYear?.shortLabel ?? ''
  const revYear = analysis.years.find((y) => y.revision !== null) ?? null
  const missingFysText = analysis.missingYears.map(formatFy).join(', ')
  const incYear = analysis.incorporationDate?.slice(0, 4) ?? ''

  return (
    <>
      {/* Sticky Minimal Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <a
              href="#overview"
              className="flex items-center gap-2 text-slate-900 transition-opacity hover:opacity-80"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F172A] text-white shadow-xs">
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path
                    d="M4.5 3.5h8l3 3v10a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                  <path
                    d="m7.2 10.6 1.9 1.9 3.7-4"
                    stroke="#34D399"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="text-[15px] font-semibold tracking-tight">FileSure</span>
            </a>
            <span className="hidden h-4 w-px bg-slate-200 sm:inline-block" />
            <span className="hidden text-xs font-medium text-slate-500 sm:inline-block">
              Company Briefing
            </span>
          </div>

          <nav className="hidden items-center gap-5 text-xs font-medium text-slate-600 md:flex">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'financials', label: 'Financials' },
              { id: 'data-health', label: `Checks (${verifyCount})` },
              { id: 'timeline', label: 'Milestones' },
              { id: 'ledger', label: `Filings (${analysis.rawFilingCount})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onJumpToSection(item.id)}
                className="cursor-pointer transition-colors hover:text-slate-900"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Global Display Unit Switcher */}
          <div
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
            role="group"
            aria-label="Monetary display unit"
          >
            <button
              type="button"
              onClick={() => onDisplayUnitChange('crores')}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                displayUnit === 'crores'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ₹ Crores
            </button>
            <button
              type="button"
              onClick={() => onDisplayUnitChange('lakhs')}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                displayUnit === 'lakhs'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ₹ Lakhs
            </button>
          </div>
        </div>
      </header>

      {/* Briefing Masthead + 1-Minute Takeaway + KPIs */}
      <section id="overview" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-8 pb-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                Private Limited · Sample Briefing
              </span>
              <span className="inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50/80 px-2.5 py-1 text-[11px] font-medium text-amber-900">
                Fictional company — all figures are made up
              </span>
            </div>

            <h1 className="font-serif text-4xl leading-[1.08] tracking-tight text-slate-950 sm:text-5xl">
              {analysis.companyName}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 sm:text-[13px]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                Incorporated {formatDate(analysis.incorporationDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                Directors: <strong className="font-medium text-slate-800">{analysis.currentDirectors.join(', ')}</strong>
                <span className="text-[11px] text-slate-400">(from filings)</span>
              </span>
              {analysis.latestShareholders && (
                <span>
                  <strong className="font-medium text-slate-800">
                    {analysis.latestShareholders.count} shareholders
                  </strong>{' '}
                  <span className="text-slate-400">
                    (last reported {formatFy(analysis.latestShareholders.financialYear)})
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Data Integrity Summary Pill */}
          <button
            type="button"
            onClick={() => onJumpToSection('data-health')}
            className="inline-flex cursor-pointer items-center gap-2.5 self-start rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-left transition-colors hover:bg-amber-50 lg:self-auto"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <div className="text-xs font-semibold text-amber-950">
                {highSeverityCount} filing discrepancies to verify
              </div>
              <div className="text-[11px] text-amber-800">
                {analysis.rawFilingCount} raw records · {analysis.duplicateCount} duplicate merged ·{' '}
                {analysis.revisionCount} revised
              </div>
            </div>
            <ArrowUpRight className="ml-1 h-3.5 w-3.5 shrink-0 text-amber-700" />
          </button>
        </div>

        {/* 1-Minute Executive Takeaway */}
        <div className="mt-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              One-Minute Story
            </h2>
            <span className="text-[11px] text-slate-400">
              Plain-English summary based strictly on available filings
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-3 md:gap-6">
            <div className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-semibold text-emerald-800">
                1
              </span>
              <p className="text-[13.5px] leading-relaxed text-slate-700">
                <strong className="font-semibold text-slate-900">
                  Strong scale-up (FY {firstFyShort} to FY {latestFyShort}).
                </strong>{' '}
                Started with {formatCompactInr(analysis.incorporationCapitalInr)} in {incYear} and
                grew revenue to{' '}
                <strong className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(latest?.revenueInr, displayUnit)}
                </strong>{' '}
                in {formatFy(latest?.financialYear)} (
                {analysis.revenueMultipleSinceFirstFullYear?.toFixed(1)}× since its first full year,
                ~{formatPct(analysis.fullYearCagrPct)} CAGR).
              </p>
            </div>
            <div className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-[11px] font-semibold text-slate-800">
                2
              </span>
              <p className="text-[13.5px] leading-relaxed text-slate-700">
                <strong className="font-semibold text-slate-900">One tough year & one gap.</strong>{' '}
                Profit swung to a{' '}
                <strong className="font-semibold text-rose-700 tabular-nums">
                  {formatCurrency(analysis.profitDipYear?.profitInr, displayUnit)}
                </strong>{' '}
                loss in {formatFy(analysis.profitDipYear?.financialYear)}
                {analysis.profitDipYear?.isLateFiling ? ' (filed late)' : ''}
                {missingFysText ? `, and ${missingFysText} accounts are missing.` : '.'}{' '}
                {revYear &&
                  `${formatFy(revYear.financialYear)} was later revised slightly upward on revenue and lower on profit.`}
              </p>
            </div>
            <div className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[11px] font-semibold text-amber-800">
                3
              </span>
              <p className="text-[13.5px] leading-relaxed text-slate-700">
                <strong className="font-semibold text-slate-900">Two figures need checking.</strong>{' '}
                {analysis.flaggedUnitYear && (
                  <>
                    {formatFy(analysis.flaggedUnitYear.financialYear)} is filed in{' '}
                    <em>{analysis.flaggedUnitYear.primaryFiling?.originalUnit}</em> (
                    {formatCompactInr(analysis.flaggedUnitYear.revenueInr)}) despite a{' '}
                    {formatPct(analysis.flaggedUnitYear.marginPct)} margin that fits the trend, and
                    the{' '}
                  </>
                )}
                {formatCompactInr(loan?.amountInr)} loan repayment is dated before the loan began.
              </p>
            </div>
          </div>
        </div>

        {/* 4 Key Snapshot KPI Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Revenue */}
          <button
            type="button"
            onClick={() => latest?.primaryFiling && onJumpToFiling(latest.primaryFiling.id)}
            className="group cursor-pointer rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all hover:border-slate-300 hover:shadow-sm"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{formatFy(latest?.financialYear)} Revenue</span>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 tabular-nums">
              {formatCurrency(latest?.revenueInr, displayUnit)}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
              <span className="tabular-nums">
                {formatPct(analysis.fullYearCagrPct)} CAGR (since FY {firstFullFyShort})
              </span>
              <span className="font-mono text-[10.5px] text-slate-400 group-hover:text-slate-700">
                {latest?.primaryFiling?.id}
              </span>
            </div>
          </button>

          {/* Profit */}
          <button
            type="button"
            onClick={() => latest?.primaryFiling && onJumpToFiling(latest.primaryFiling.id)}
            className="group cursor-pointer rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all hover:border-slate-300 hover:shadow-sm"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{formatFy(latest?.financialYear)} Net Profit</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums">
                {formatPct(latest?.marginPct)} margin
              </span>
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
              {formatCurrency(latest?.profitInr, displayUnit)}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
              <span
                className="tabular-nums"
                title={
                  previewMode === 'if_crores'
                    ? `Sum of ${filedYearCount} filed years including unverified ${formatFy(analysis.flaggedUnitYear?.financialYear)} preview`
                    : `Sum of ${filedYearCount} filed years (using revised ${formatFy(revYear?.financialYear)}; missing years excluded)`
                }
              >
                Sum ({filedYearCount} filed yrs): {formatCurrency(cumulativeProfit, displayUnit)}
                {previewMode === 'if_crores' ? '*' : ''}
              </span>
              <span className="font-mono text-[10.5px] text-slate-400 group-hover:text-slate-700">
                {latest?.primaryFiling?.id}
              </span>
            </div>
          </button>

          {/* Equity */}
          <button
            type="button"
            onClick={() =>
              analysis.shareAllotments[0] && onJumpToFiling(analysis.shareAllotments[0].filingId)
            }
            className="group cursor-pointer rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all hover:border-slate-300 hover:shadow-sm"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Recorded Capital</span>
              <Wallet className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 tabular-nums">
              {formatCurrency(totalEquityInr, displayUnit)}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-slate-500">
              <span title="Incorporation paid-up capital plus allotment proceeds; face value vs. securities premium is not split in filings.">
                {formatCompactInr(analysis.incorporationCapitalInr)} init +{' '}
                {formatCompactInr(analysis.totalCapitalRaisedPostIncorpInr)}
                {firstAllotment ? ` (${firstAllotment.isoDate.slice(0, 4)})` : ''}
              </span>
              <span className="font-mono text-[10.5px] text-slate-400 group-hover:text-slate-700">
                {firstAllotment?.filingId ?? ''}
              </span>
            </div>
          </button>

          {/* Loan Status */}
          <button
            type="button"
            onClick={() =>
              loan?.repaidFiling && onJumpToFiling(loan.repaidFiling.id)
            }
            className="group cursor-pointer rounded-2xl border border-amber-200/90 bg-amber-50/40 p-4 text-left transition-all hover:border-amber-300 hover:bg-amber-50/70"
          >
            <div className="flex items-center justify-between text-xs font-medium text-amber-900">
              <span>Sample Bank Loan</span>
              <Landmark className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-slate-950 tabular-nums">
                {formatCurrency(loan?.amountInr, displayUnit)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-amber-900">
              <span className="inline-flex items-center gap-1 font-medium">
                <AlertTriangle className="h-3 w-3" />
                Repayment date conflict
              </span>
              <span className="font-mono text-[10.5px] text-amber-700">
                {loan?.registeredFiling?.id}/{loan?.repaidFiling?.id}
              </span>
            </div>
          </button>
        </div>
      </section>
    </>
  )
}
