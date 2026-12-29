import { useMemo, useState } from 'react'
import { AlertTriangle, BarChart3, Eye, Info, LineChart as LineChartIcon } from 'lucide-react'
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  formatCompactInr,
  formatCurrency,
  formatDate,
  formatFy,
  formatPct,
  formatRawUnitAmount,
  toDisplayAmount,
  unitShortLabel,
} from '../lib/format'
import type {
  CompanyAnalysis,
  DisplayUnit,
  PreviewMode,
  YearFinancialRecord,
} from '../lib/types'
import { StatusBadge } from './StatusBadge'

type ChartTab = 'revenue_profit' | 'margin'

interface ChartDatum {
  financialYear: string
  shortLabel: string
  revenue: number | null
  profit: number | null
  marginPct: number | null
  isMissing: boolean
  isFlaggedUnit: boolean
  isPreviewed: boolean
  isLoss: boolean
  record: YearFinancialRecord
  yoyDisplay: string
  yoySubNote: string | null
}

interface FinancialStoryProps {
  analysis: CompanyAnalysis
  displayUnit: DisplayUnit
  previewMode: PreviewMode
  onPreviewModeChange: (mode: PreviewMode) => void
  onJumpToFiling: (filingId: string) => void
}

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{ payload: ChartDatum }>
  displayUnit: DisplayUnit
  previewMode: PreviewMode
}

function FinancialTooltip({ active, payload, displayUnit, previewMode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const datum = payload[0].payload
  const rec = datum.record

  if (rec.isMissing) {
    return (
      <div className="max-w-xs rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-lg">
        <div className="font-semibold text-slate-900">{formatFy(rec.financialYear)}</div>
        <div className="mt-1 text-slate-600">
          No Accounts or Annual return filed in this dataset. Shown as a gap—never assumed to be ₹0.
        </div>
      </div>
    )
  }

  const effectiveRevenueInr =
    datum.isPreviewed && rec.unitMismatch
      ? rec.unitMismatch.hypotheticalRevenueInr
      : rec.revenueInr
  const effectiveProfitInr =
    datum.isPreviewed && rec.unitMismatch
      ? rec.unitMismatch.hypotheticalProfitInr
      : rec.profitInr

  return (
    <div className="w-72 rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-xl">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <span className="text-[13px] font-semibold text-slate-900">
          {formatFy(rec.financialYear)}
        </span>
        {rec.primaryFiling && (
          <span className="font-mono text-[11px] text-slate-500">
            {rec.primaryFiling.id} · {formatDate(rec.primaryFiling.isoDate)}
          </span>
        )}
      </div>

      <div className="mt-2.5 space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between">
          <span className="text-slate-500">
            Revenue {datum.isPreviewed ? '(preview*)' : ''}
          </span>
          <span className="font-semibold text-slate-900">
            {formatCurrency(effectiveRevenueInr, displayUnit)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">
            Net profit {datum.isPreviewed ? '(preview*)' : ''}
          </span>
          <span
            className={`font-semibold ${
              (effectiveProfitInr ?? 0) < 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {formatCurrency(effectiveProfitInr, displayUnit)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Net margin</span>
          <span className="font-medium text-slate-800">{formatPct(rec.marginPct)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">YoY revenue</span>
          <span className="font-medium text-slate-700">{datum.yoyDisplay}</span>
        </div>
      </div>

      {rec.primaryFiling && (
        <div className="mt-2.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
          <span className="font-medium text-slate-700">As filed:</span>{' '}
          {formatRawUnitAmount(rec.primaryFiling.raw.revenue, rec.primaryFiling.raw.unit)} /{' '}
          {formatRawUnitAmount(rec.primaryFiling.raw.profit, rec.primaryFiling.raw.unit)}
        </div>
      )}

      {rec.unitMismatch && (
        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
          {previewMode === 'if_crores'
            ? 'Unverified preview: showing ×100 as if unit were "crores". Original JSON remains in lakhs.'
            : 'Possible unit mislabeling: 100× below trend while net margin stays steady at ' +
              formatPct(rec.marginPct) +
              '.'}
        </div>
      )}

      {rec.revision && (
        <div className="mt-2 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] text-sky-900">
          Revised from {rec.revision.supersededFiling.id}:{' '}
          {formatCompactInr(rec.revision.revenueDeltaInr, { showPlus: true })} rev,{' '}
          {formatCompactInr(rec.revision.profitDeltaInr, { showPlus: true })} profit.
        </div>
      )}

      {rec.isPartialYear && rec.operatingDays && (
        <div className="mt-2 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-700">
          Partial first year ({rec.operatingDays} days). Annualized ≈{' '}
          {formatCompactInr(rec.annualizedRevenueInr)}.
        </div>
      )}

      {rec.hasBusinessDip && rec.isLateFiling && (
        <div className="mt-2 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-[11px] text-orange-900">
          Sharp profit swing on modest revenue dip; filed {rec.daysAfterFyEnd} days after FY-end.
        </div>
      )}
    </div>
  )
}

export function FinancialStory({
  analysis,
  displayUnit,
  previewMode,
  onPreviewModeChange,
  onJumpToFiling,
}: FinancialStoryProps) {
  const [chartTab, setChartTab] = useState<ChartTab>('revenue_profit')

  const { chartData, marginDomain } = useMemo(() => {
    const rawPoints = analysis.years.map((rec) => {
      const isFlaggedUnit = rec.unitMismatch !== null
      const isPreviewed = isFlaggedUnit && previewMode === 'if_crores'
      const revInr = isPreviewed
        ? rec.unitMismatch!.hypotheticalRevenueInr
        : rec.revenueInr
      const profInr = isPreviewed
        ? rec.unitMismatch!.hypotheticalProfitInr
        : rec.profitInr

      return {
        financialYear: rec.financialYear,
        shortLabel: rec.shortLabel,
        revenue: revInr !== null ? toDisplayAmount(revInr, displayUnit) : null,
        profit: profInr !== null ? toDisplayAmount(profInr, displayUnit) : null,
        marginPct: rec.marginPct !== null ? Number(rec.marginPct.toFixed(2)) : null,
        isMissing: rec.isMissing,
        isFlaggedUnit,
        isPreviewed,
        isLoss: (profInr ?? 0) < 0,
        record: rec,
        revInr,
      }
    })

    const data: ChartDatum[] = rawPoints.map((pt, idx) => {
      const prev = idx > 0 ? rawPoints[idx - 1] : null
      let yoyDisplay = '—'
      let yoySubNote: string | null = null

      if (pt.isMissing) {
        yoyDisplay = 'No filing'
      } else if (prev?.isMissing) {
        yoyDisplay = 'Gap year'
        // Compute multi-year change from the most recent prior filed year
        let backIdx = idx - 2
        while (backIdx >= 0 && (rawPoints[backIdx].isMissing || !rawPoints[backIdx].revInr)) {
          backIdx--
        }
        if (backIdx >= 0 && pt.revInr !== null) {
          const anchor = rawPoints[backIdx]
          const span = idx - backIdx
          const totalPct = ((pt.revInr - anchor.revInr!) / anchor.revInr!) * 100
          const annualizedPct = (Math.pow(pt.revInr / anchor.revInr!, 1 / span) - 1) * 100
          yoySubNote = `${formatPct(totalPct, { showPlus: true })} vs ${anchor.shortLabel} (${formatPct(annualizedPct)}/yr)`
        }
      } else if (prev && prev.revInr && pt.revInr !== null) {
        const pct = ((pt.revInr - prev.revInr) / prev.revInr) * 100
        if (Math.abs(pct) > 999) {
          yoyDisplay = `${(pt.revInr / prev.revInr).toFixed(0)}× (unit?)`
        } else {
          yoyDisplay = formatPct(pct, { showPlus: true })
        }

        if (pt.isPreviewed) {
          yoySubNote = 'preview if crores*'
        } else if (pt.isFlaggedUnit) {
          yoySubNote = 'as filed (unit?)'
        } else if (prev.isFlaggedUnit && !prev.isPreviewed) {
          yoySubNote = `skewed by ${prev.shortLabel}`
        } else if (prev.record.isPartialYear && prev.record.operatingDays) {
          yoySubNote = `vs ${prev.record.operatingDays}-day ${prev.shortLabel}`
        }
      }

      return {
        financialYear: pt.financialYear,
        shortLabel: pt.shortLabel,
        revenue: pt.revenue,
        profit: pt.profit,
        marginPct: pt.marginPct,
        isMissing: pt.isMissing,
        isFlaggedUnit: pt.isFlaggedUnit,
        isPreviewed: pt.isPreviewed,
        isLoss: pt.isLoss,
        record: pt.record,
        yoyDisplay,
        yoySubNote,
      }
    })

    const margins = data
      .map((d) => d.marginPct)
      .filter((m): m is number => m !== null)
    const minMargin = margins.length ? Math.min(0, ...margins) : -10
    const maxMargin = margins.length ? Math.max(0, ...margins) : 10
    const domain: [number, number] = [
      Math.floor(minMargin / 5) * 5 - 5,
      Math.ceil(maxMargin / 5) * 5 + 5,
    ]

    return { chartData: data, marginDomain: domain }
  }, [analysis.years, displayUnit, previewMode])

  const unitSuffix = unitShortLabel(displayUnit)
  const flaggedYear = analysis.flaggedUnitYear
  const flaggedId = flaggedYear?.primaryFiling?.id ?? null
  const flaggedDatum = flaggedYear
    ? chartData.find((d) => d.financialYear === flaggedYear.financialYear) ?? null
    : null
  const partialYear = analysis.years.find((y) => y.isPartialYear) ?? null
  const firstFyShort = analysis.years[0]?.financialYear
    ? formatFy(analysis.years[0].financialYear)
    : ''
  const latestFyFull = analysis.latestYear?.financialYear
    ? formatFy(analysis.latestYear.financialYear)
    : ''
  const revisedYear = analysis.years.find((y) => y.revision !== null) ?? null
  const missingFysText = analysis.missingYears.map(formatFy).join(', ')
  const prevBeforeFlagged = flaggedYear
    ? analysis.years[analysis.years.findIndex((y) => y.financialYear === flaggedYear.financialYear) - 1] ?? null
    : null
  const previewYoyPct =
    flaggedYear?.unitMismatch && prevBeforeFlagged?.revenueInr
      ? ((flaggedYear.unitMismatch.hypotheticalRevenueInr - prevBeforeFlagged.revenueInr) /
          prevBeforeFlagged.revenueInr) *
        100
      : null

  return (
    <section id="financials" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-6 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        {/* Card Header */}
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-950">
              Revenue &amp; Profit Trajectory
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
              {firstFyShort} through {latestFyFull} in{' '}
              <strong className="font-medium text-slate-700">
                ₹ {displayUnit === 'crores' ? 'Crores' : 'Lakhs'}
              </strong>
              {revisedYear ? ` · Revised ${formatFy(revisedYear.financialYear)} used` : ''}
              {missingFysText ? ` · Missing ${missingFysText} left blank` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Chart View Switch */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
              <button
                type="button"
                onClick={() => setChartTab('revenue_profit')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all ${
                  chartTab === 'revenue_profit'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Revenue &amp; Profit
              </button>
              <button
                type="button"
                onClick={() => setChartTab('margin')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all ${
                  chartTab === 'margin'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LineChartIcon className="h-3.5 w-3.5" />
                Net Margin %
              </button>
            </div>

            {/* Flagged unit-anomaly integrity toggle */}
            {flaggedYear && (
              <div
                className="inline-flex items-center rounded-lg border border-amber-200 bg-amber-50/70 p-0.5"
                role="group"
                aria-label={`${formatFy(flaggedYear.financialYear)} unit interpretation`}
              >
                <button
                  type="button"
                  onClick={() => onPreviewModeChange('as_filed')}
                  className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-all ${
                    previewMode === 'as_filed'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-amber-900 hover:text-slate-900'
                  }`}
                >
                  {flaggedYear.shortLabel}: As filed
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewModeChange('if_crores')}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all ${
                    previewMode === 'if_crores'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-amber-900 hover:text-amber-950'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  Preview if {flaggedYear.unitMismatch?.suspectedUnit ?? 'crores'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Context Banner for suspected unit anomaly */}
        {flaggedYear && flaggedYear.unitMismatch && flaggedId && (
          <div
            className={`flex flex-col gap-1.5 border-b px-5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
              previewMode === 'if_crores'
                ? 'border-amber-200 bg-amber-50 text-amber-950'
                : 'border-slate-100 bg-slate-50/70 text-slate-700'
            }`}
          >
            <div className="flex items-start gap-2">
              {previewMode === 'if_crores' ? (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              ) : (
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              )}
              <span>
                {previewMode === 'if_crores' ? (
                  <>
                    <strong>Unverified preview active:</strong> {formatFy(flaggedYear.financialYear)} (
                    <button
                      type="button"
                      onClick={() => onJumpToFiling(flaggedId)}
                      className="cursor-pointer font-mono underline decoration-amber-400 underline-offset-2 hover:text-amber-900"
                    >
                      {flaggedId}
                    </button>
                    ) is temporarily shown as{' '}
                    <strong>
                      {formatCurrency(flaggedYear.unitMismatch.hypotheticalRevenueInr, displayUnit)} /{' '}
                      {formatCurrency(flaggedYear.unitMismatch.hypotheticalProfitInr, displayUnit)}
                    </strong>
                    {previewYoyPct !== null ? ` (${formatPct(previewYoyPct, { showPlus: true })} YoY)` : ''}.
                    Original data remains filed in <em>{flaggedYear.primaryFiling?.originalUnit}</em> and is never altered.
                  </>
                ) : (
                  <>
                    <strong>Why does {formatFy(flaggedYear.financialYear)} look flat?</strong> Filing{' '}
                    <button
                      type="button"
                      onClick={() => onJumpToFiling(flaggedId)}
                      className="cursor-pointer font-mono font-medium underline decoration-slate-300 underline-offset-2 hover:text-slate-950"
                    >
                      {flaggedId}
                    </button>{' '}
                    reports <strong>{formatCurrency(flaggedYear.revenueInr, 'lakhs')}</strong> revenue and{' '}
                    <strong>{formatCurrency(flaggedYear.profitInr, 'lakhs')}</strong> profit—a{' '}
                    {formatPct(flaggedYear.marginPct, { decimals: 2 })} net margin that matches adjacent years.
                    Switch to <strong>Net Margin %</strong> or toggle{' '}
                    <strong>Preview if {flaggedYear.unitMismatch.suspectedUnit}</strong> to inspect.
                  </>
                )}
              </span>
            </div>
          </div>
        )}

        {/* Chart Area */}
        <div className="p-4 sm:p-6">
          <div className="h-[320px] w-full sm:h-[360px]">
            {chartTab === 'revenue_profit' ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 18, right: 16, left: 0, bottom: 8 }}
                  barGap={4}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={displayUnit === 'crores' ? 68 : 80}
                    tickFormatter={(v: number) =>
                      `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(v)} ${unitSuffix}`
                    }
                  />
                  <ReferenceLine y={0} stroke="#94A3B8" strokeWidth={1} />
                  {analysis.missingYears.map((fy) => (
                    <ReferenceLine
                      key={fy}
                      x={fy.replace('-', '–')}
                      stroke="#CBD5E1"
                      strokeDasharray="4 4"
                      label={{
                        value: 'No filing',
                        position: 'insideTop',
                        fill: '#94A3B8',
                        fontSize: 10.5,
                        fontWeight: 500,
                      }}
                    />
                  ))}
                  <Tooltip
                    cursor={{ fill: '#F1F5F9', opacity: 0.7 }}
                    content={
                      <FinancialTooltip
                        displayUnit={displayUnit}
                        previewMode={previewMode}
                      />
                    }
                  />
                  <Bar
                    dataKey="revenue"
                    name={`Revenue (${unitSuffix})`}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={42}
                    minPointSize={3}
                  >
                    {chartData.map((entry) => {
                      if (entry.isFlaggedUnit && entry.isPreviewed) {
                        return (
                          <Cell
                            key={entry.financialYear}
                            fill="#FDE68A"
                            stroke="#D97706"
                            strokeWidth={1.5}
                            strokeDasharray="4 2"
                          />
                        )
                      }
                      if (entry.isFlaggedUnit) {
                        return (
                          <Cell
                            key={entry.financialYear}
                            fill="#F59E0B"
                            stroke="#B45309"
                            strokeWidth={1}
                          />
                        )
                      }
                      if (entry.record.isPartialYear) {
                        return <Cell key={entry.financialYear} fill="#64748B" />
                      }
                      return <Cell key={entry.financialYear} fill="#0F172A" />
                    })}
                  </Bar>
                  <Line
                    type="monotone"
                    dataKey="profit"
                    name={`Net Profit (${unitSuffix})`}
                    stroke="#059669"
                    strokeWidth={2.5}
                    connectNulls={false}
                    dot={(props) => {
                      const { cx, cy, payload } = props as {
                        cx?: number
                        cy?: number
                        payload?: ChartDatum
                      }
                      if (cx === undefined || cy === undefined || !payload || payload.profit === null) {
                        return <g key={payload?.financialYear ?? 'empty'} />
                      }
                      const fill = payload.isLoss
                        ? '#E11D48'
                        : payload.isFlaggedUnit
                          ? '#D97706'
                          : '#059669'
                      return (
                        <circle
                          key={payload.financialYear}
                          cx={cx}
                          cy={cy}
                          r={payload.isLoss || payload.isFlaggedUnit ? 5.5 : 4.5}
                          fill={fill}
                          stroke="#FFFFFF"
                          strokeWidth={2}
                        />
                      )
                    }}
                    activeDot={{ r: 6.5, strokeWidth: 2, stroke: '#FFFFFF' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={{ top: 18, right: 20, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11.5, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tickFormatter={(v: number) => `${v}%`}
                    domain={marginDomain}
                  />
                  <ReferenceLine y={0} stroke="#94A3B8" strokeDasharray="4 4" />
                  {analysis.missingYears.map((fy) => (
                    <ReferenceLine
                      key={fy}
                      x={fy.replace('-', '–')}
                      stroke="#CBD5E1"
                      strokeDasharray="4 4"
                      label={{
                        value: 'No filing',
                        position: 'insideTop',
                        fill: '#94A3B8',
                        fontSize: 10.5,
                        fontWeight: 500,
                      }}
                    />
                  ))}
                  <Tooltip
                    content={
                      <FinancialTooltip
                        displayUnit={displayUnit}
                        previewMode={previewMode}
                      />
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="marginPct"
                    name="Net Margin %"
                    stroke="#0F172A"
                    strokeWidth={2.5}
                    connectNulls={false}
                    dot={(props) => {
                      const { cx, cy, payload } = props as {
                        cx?: number
                        cy?: number
                        payload?: ChartDatum
                      }
                      if (
                        cx === undefined ||
                        cy === undefined ||
                        !payload ||
                        payload.marginPct === null
                      ) {
                        return <g key={payload?.financialYear ?? 'empty'} />
                      }
                      const fill = payload.isLoss
                        ? '#E11D48'
                        : payload.isFlaggedUnit
                          ? '#D97706'
                          : '#059669'
                      return (
                        <circle
                          key={payload.financialYear}
                          cx={cx}
                          cy={cy}
                          r={payload.isFlaggedUnit ? 6 : 4.5}
                          fill={fill}
                          stroke="#FFFFFF"
                          strokeWidth={2}
                        />
                      )
                    }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Minimal Custom Legend */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-[11.5px] text-slate-600">
            {chartTab === 'revenue_profit' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#0F172A]" />
                  Revenue ({unitSuffix})
                </span>
                {partialYear && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-slate-500" />
                    Partial year ({partialYear.shortLabel})
                  </span>
                )}
                {flaggedYear && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-2.5 w-2.5 rounded-xs border ${
                        previewMode === 'if_crores'
                          ? 'border-dashed border-amber-600 bg-amber-200'
                          : 'border-amber-700 bg-amber-500'
                      }`}
                    />
                    {flaggedYear.shortLabel}{' '}
                    {previewMode === 'if_crores'
                      ? `(preview if ${flaggedYear.unitMismatch?.suspectedUnit ?? 'crores'}*)`
                      : '(check unit)'}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  Profit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                  Net loss
                </span>
                {analysis.missingYears.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    Gap at {analysis.missingYears.map((fy) => fy.replace('-', '–')).join(', ')} = No filing
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  Profitable margin
                </span>
                {flaggedDatum && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                    {flaggedDatum.shortLabel} ({formatPct(flaggedDatum.marginPct)} margin matches trend)
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                  Negative margin (loss year)
                </span>
              </>
            )}
          </div>
        </div>

        {/* Year-by-Year Breakdown Table */}
        <div className="border-t border-slate-100">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="py-2.5 pr-3 pl-5 sm:pl-6">Financial Year</th>
                  <th className="px-3 py-2.5 text-right">
                    Revenue ({unitSuffix})
                  </th>
                  <th className="px-3 py-2.5 text-right">
                    Net Profit ({unitSuffix})
                  </th>
                  <th className="px-3 py-2.5 text-right">Margin</th>
                  <th className="px-3 py-2.5 text-right">YoY Rev</th>
                  <th className="px-3 py-2.5 text-center">Shareholders</th>
                  <th className="px-3 py-2.5">Status / Notes</th>
                  <th className="py-2.5 pr-5 pl-3 text-right sm:pr-6">Filing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {chartData.map((row) => {
                  const rec = row.record
                  const isPreview = row.isPreviewed && rec.unitMismatch
                  const revInr = isPreview
                    ? rec.unitMismatch!.hypotheticalRevenueInr
                    : rec.revenueInr
                  const profInr = isPreview
                    ? rec.unitMismatch!.hypotheticalProfitInr
                    : rec.profitInr

                  if (rec.isMissing) {
                    return (
                      <tr key={rec.financialYear} className="bg-slate-50/50 text-slate-400">
                        <td className="py-2.5 pr-3 pl-5 font-medium text-slate-600 sm:pl-6">
                          {formatFy(rec.financialYear)}
                        </td>
                        <td className="px-3 py-2.5 text-right italic" colSpan={2}>
                          No accounts filed
                        </td>
                        <td className="px-3 py-2.5 text-right">—</td>
                        <td className="px-3 py-2.5 text-right">—</td>
                        <td className="px-3 py-2.5 text-center">Not reported</td>
                        <td className="px-3 py-2.5">
                          <StatusBadge kind="superseded" label="Missing year" />
                        </td>
                        <td className="py-2.5 pr-5 pl-3 text-right sm:pr-6">—</td>
                      </tr>
                    )
                  }

                  return (
                    <tr
                      key={rec.financialYear}
                      className={`transition-colors hover:bg-slate-50/70 ${
                        row.isFlaggedUnit ? 'bg-amber-50/30' : ''
                      }`}
                    >
                      <td className="py-2.5 pr-3 pl-5 font-medium text-slate-900 sm:pl-6">
                        {formatFy(rec.financialYear)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                        {formatCurrency(revInr, displayUnit, { includeUnit: false })}
                        {isPreview && <span className="ml-0.5 text-amber-600">*</span>}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-medium ${
                          (profInr ?? 0) < 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(profInr, displayUnit, { includeUnit: false })}
                        {isPreview && <span className="ml-0.5 text-amber-600">*</span>}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right ${
                          (rec.marginPct ?? 0) < 0 ? 'text-rose-600' : 'text-slate-700'
                        }`}
                      >
                        {formatPct(rec.marginPct)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-600">
                        <div>{row.yoyDisplay}</div>
                        {row.yoySubNote && (
                          <div className="mt-0.5 text-[10px] leading-tight text-slate-400">
                            {row.yoySubNote}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center text-slate-500">
                        {rec.shareholders !== null ? (
                          <span className="font-medium text-slate-800">{rec.shareholders}</span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Not reported</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {rec.isPartialYear && (
                            <StatusBadge
                              kind="partial_year"
                              label={`${rec.operatingDays} days`}
                            />
                          )}
                          {rec.duplicateFilings.length > 0 && (
                            <StatusBadge kind="duplicate" label="1 dup merged" />
                          )}
                          {rec.isLateFiling && (
                            <StatusBadge kind="late_filing" label="Late filing" />
                          )}
                          {rec.revision && <StatusBadge kind="revised" label="Revised" />}
                          {rec.unitMismatch && (
                            <StatusBadge
                              kind="check_unit"
                              label={isPreview ? 'Preview*' : 'Check unit'}
                            />
                          )}
                          {!rec.isPartialYear &&
                            rec.duplicateFilings.length === 0 &&
                            !rec.isLateFiling &&
                            !rec.revision &&
                            !rec.unitMismatch && (
                              <span className="text-[11px] text-slate-400">Standard</span>
                            )}
                        </div>
                        {rec.revision && (
                          <div className="mt-1 text-[10px] leading-tight text-slate-500">
                            was{' '}
                            {formatCurrency(rec.revision.supersededFiling.revenueInr, displayUnit, {
                              includeUnit: false,
                            })}{' '}
                            /{' '}
                            {formatCurrency(rec.revision.supersededFiling.profitInr, displayUnit, {
                              includeUnit: false,
                            })}{' '}
                            (
                            <button
                              type="button"
                              onClick={() => onJumpToFiling(rec.revision!.supersededFiling.id)}
                              className="cursor-pointer font-mono underline decoration-slate-300 underline-offset-1 hover:text-slate-900"
                            >
                              {rec.revision.supersededFiling.id}
                            </button>
                            )
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-5 pl-3 text-right sm:pr-6">
                        {rec.primaryFiling && (
                          <button
                            type="button"
                            onClick={() => onJumpToFiling(rec.primaryFiling!.id)}
                            className="cursor-pointer font-mono text-[11px] font-medium text-slate-500 underline decoration-slate-200 underline-offset-2 hover:text-slate-900 hover:decoration-slate-400"
                          >
                            {rec.primaryFiling.id}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {previewMode === 'if_crores' && flaggedYear && flaggedId && (
            <div className="border-t border-amber-100 bg-amber-50/50 px-5 py-2 text-[11px] text-amber-900 sm:px-6">
              *Unverified preview: {formatFy(flaggedYear.financialYear)} figures shown scaled ×
              {flaggedYear.unitMismatch?.multiplier ?? 100} as if unit were{' '}
              {flaggedYear.unitMismatch?.suspectedUnit ?? 'crores'}. Source filing{' '}
              <button
                type="button"
                onClick={() => onJumpToFiling(flaggedId)}
                className="cursor-pointer font-mono underline underline-offset-2 hover:text-amber-950"
              >
                {flaggedId}
              </button>{' '}
              remains unmodified in {flaggedYear.primaryFiling?.originalUnit}.
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
