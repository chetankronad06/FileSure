import {
  formatCompactInr,
  formatDate,
  formatFy,
  formatNumber,
  formatPct,
  formatRawUnitAmount,
  shortFy,
} from './format.ts'
import { daysBetweenIso, parseAllFilings, toCanonicalInr } from './parseFilings.ts'
import type {
  CompanyAnalysis,
  DataFinding,
  DirectorEvent,
  FilingBadgeKind,
  LedgerEntry,
  LoanRecord,
  ParsedFiling,
  RawDataset,
  TimelineItem,
  UnitMismatchFlag,
  YearFinancialRecord,
} from './types'

const SCALE_JUMP_THRESHOLD = 10
const MARGIN_SIMILARITY_TOLERANCE_PP = 5
const LATE_FILING_DAYS_THRESHOLD = 240

function fyStartYear(fy: string): number {
  const m = /^(\d{4})-(\d{2})$/.exec(fy)
  return m ? Number(m[1]) : 0
}

function makeFy(startYear: number): string {
  const endShort = String((startYear + 1) % 100).padStart(2, '0')
  return `${startYear}-${endShort}`
}

function fyFromIsoDate(isoDate: string): string {
  const year = Number(isoDate.slice(0, 4))
  const month = Number(isoDate.slice(5, 7))
  return month >= 4 ? makeFy(year) : makeFy(year - 1)
}

function fyEndIso(fy: string): string {
  return `${fyStartYear(fy) + 1}-03-31`
}

function fyStartIso(fy: string): string {
  return `${fyStartYear(fy)}-04-01`
}

function numericId(id: string): number {
  const m = /\d+/.exec(id)
  return m ? Number(m[0]) : -1
}

function computeCagr(startVal: number, endVal: number, periods: number): number | null {
  if (startVal <= 0 || endVal <= 0 || periods <= 0) return null
  return (Math.pow(endVal / startVal, 1 / periods) - 1) * 100
}

function detectUnitMismatch(
  current: YearFinancialRecord,
  prev: YearFinancialRecord | null,
  next: YearFinancialRecord | null,
): UnitMismatchFlag | null {
  if (
    current.isMissing ||
    !current.primaryFiling ||
    current.revenueInr === null ||
    current.profitInr === null ||
    current.revenueInr <= 0 ||
    current.primaryFiling.originalUnit !== 'lakhs'
  ) {
    return null
  }

  const prevRev = prev && !prev.isMissing ? prev.revenueInr : null
  const nextRev = next && !next.isMissing ? next.revenueInr : null
  const currentMargin = current.marginPct
  const prevMargin = prev && !prev.isMissing ? prev.marginPct : null
  const nextMargin = next && !next.isMissing ? next.marginPct : null

  if (prevRev === null && nextRev === null) return null

  const dropFromPrev = prevRev !== null && prevRev > 0 ? prevRev / current.revenueInr : null
  const jumpToNext = nextRev !== null && nextRev > 0 ? nextRev / current.revenueInr : null

  const severeDrop =
    (dropFromPrev !== null && dropFromPrev >= SCALE_JUMP_THRESHOLD) ||
    (jumpToNext !== null && jumpToNext >= SCALE_JUMP_THRESHOLD)

  if (!severeDrop) return null

  // Strong corroborating evidence: net margin remains closely aligned with neighbors
  const marginCloseToPrev =
    currentMargin !== null &&
    prevMargin !== null &&
    Math.abs(currentMargin - prevMargin) <= MARGIN_SIMILARITY_TOLERANCE_PP
  const marginCloseToNext =
    currentMargin !== null &&
    nextMargin !== null &&
    Math.abs(currentMargin - nextMargin) <= MARGIN_SIMILARITY_TOLERANCE_PP

  if (!marginCloseToPrev && !marginCloseToNext) return null

  const rawRev = current.primaryFiling.raw.revenue
  const rawProf = current.primaryFiling.raw.profit
  if (typeof rawRev !== 'number' || typeof rawProf !== 'number') return null

  const hypotheticalRevenueInr = toCanonicalInr(rawRev, 'crores')
  const hypotheticalProfitInr = toCanonicalInr(rawProf, 'crores')

  return {
    suspectedUnit: 'crores',
    multiplier: 100,
    hypotheticalRevenueInr,
    hypotheticalProfitInr,
    marginPct: currentMargin,
    prevMarginPct: prevMargin,
    nextMarginPct: nextMargin,
    explanation:
      `Filed as ${formatRawUnitAmount(rawRev, 'lakhs')} revenue and ${formatRawUnitAmount(rawProf, 'lakhs')} profit, ` +
      `a 100× scale divergence from adjacent years—yet the net margin (${formatPct(currentMargin)}) aligns closely with ` +
      `neighboring years (${prevMargin !== null ? formatPct(prevMargin) : '—'} and ${nextMargin !== null ? formatPct(nextMargin) : '—'}). ` +
      `If the unit label were "crores" instead of "lakhs", revenue would be ${formatCompactInr(hypotheticalRevenueInr)} and profit ${formatCompactInr(hypotheticalProfitInr)}.`,
  }
}

export function analyzeCompany(dataset: RawDataset): CompanyAnalysis {
  const parsed = parseAllFilings(dataset.filings)
  const uniqueIds = new Set(parsed.map((p) => p.id))

  // 1. Incorporation & Directors
  const incorporation = parsed.find((p) => p.form === 'Incorporation') ?? null
  const incorporationDate = incorporation?.isoDate ?? null
  const incorporationCapitalInr = incorporation?.raw.capital_inr ?? null
  const foundingDirectors = incorporation?.raw.directors ? [...incorporation.raw.directors] : []

  const directorSet = new Set(foundingDirectors)
  const directorEvents: DirectorEvent[] = foundingDirectors.map((name) => ({
    date: incorporationDate ?? '',
    type: 'incorporated',
    name,
    filingId: incorporation?.id ?? '',
  }))

  const boardChanges = parsed
    .filter((p) => p.form === 'Director left' || p.form === 'Director joined')
    .sort((a, b) => {
      const dateCmp = (a.isoDate ?? '').localeCompare(b.isoDate ?? '')
      if (dateCmp !== 0) return dateCmp
      // Process exits before entries on the same date for clean handover display
      if (a.form !== b.form) return a.form === 'Director left' ? -1 : 1
      return numericId(a.id) - numericId(b.id)
    })

  for (const change of boardChanges) {
    const name = change.raw.name?.trim()
    if (!name) continue
    if (change.form === 'Director left') {
      directorSet.delete(name)
      directorEvents.push({
        date: change.isoDate ?? '',
        type: 'left',
        name,
        filingId: change.id,
      })
    } else {
      directorSet.add(name)
      directorEvents.push({
        date: change.isoDate ?? '',
        type: 'joined',
        name,
        filingId: change.id,
      })
    }
  }
  const currentDirectors = Array.from(directorSet)

  // 2. Share Allotments
  const shareAllotments = parsed
    .filter((p) => p.form === 'Share allotment')
    .sort((a, b) => (a.isoDate ?? '').localeCompare(b.isoDate ?? ''))
    .map((p) => {
      const shares = p.raw.shares ?? 0
      const raisedInr = p.raw.raised_inr ?? 0
      return {
        filingId: p.id,
        isoDate: p.isoDate ?? '',
        shares,
        raisedInr,
        pricePerShareInr: shares > 0 ? Math.round(raisedInr / shares) : null,
      }
    })
  const totalCapitalRaisedPostIncorpInr = shareAllotments.reduce((sum, s) => sum + s.raisedInr, 0)

  // 3. Loans (pair registered & repaid by lender + amount)
  const loanReg = parsed.filter((p) => p.form === 'Loan registered')
  const loanRep = parsed.filter((p) => p.form === 'Loan repaid')
  const matchedRepIndices = new Set<number>()
  const loans: LoanRecord[] = []

  for (const reg of loanReg) {
    const lender = reg.raw.lender ?? 'Unknown lender'
    const amountInr = reg.raw.amount_inr ?? 0
    const rep = loanRep.find(
      (r) =>
        !matchedRepIndices.has(r.rawIndex) &&
        (r.raw.lender ?? '') === lender &&
        (r.raw.amount_inr ?? 0) === amountInr,
    )
    if (rep) matchedRepIndices.add(rep.rawIndex)

    let status: LoanRecord['status'] = 'active'
    let conflictDays: number | null = null
    let idOrderSuggestsLaterRepayment = false
    let explanation = `Registered on ${formatDate(reg.isoDate)} with no matching repayment filing.`

    if (rep) {
      if (reg.isoDate && rep.isoDate && rep.isoDate < reg.isoDate) {
        status = 'date_conflict'
        conflictDays = daysBetweenIso(rep.isoDate, reg.isoDate)
        idOrderSuggestsLaterRepayment = numericId(rep.id) > numericId(reg.id)
        explanation =
          `Repayment (${rep.id}) is dated ${formatDate(rep.isoDate)}, which is ${conflictDays} days before ` +
          `registration (${reg.id}, ${formatDate(reg.isoDate)}). ` +
          (idOrderSuggestsLaterRepayment
            ? `However, filing ID ${rep.id} falls after ${reg.id}, so the repayment year may have been mis-entered—do not assume the true payoff date without the source document.`
            : 'Verify both dates against the original charge documents.')
      } else {
        status = 'repaid'
        explanation = `Registered on ${formatDate(reg.isoDate)} and repaid on ${formatDate(rep.isoDate)}.`
      }
    }

    loans.push({
      lender,
      amountInr,
      registeredFiling: reg,
      repaidFiling: rep ?? null,
      status,
      conflictDays,
      idOrderSuggestsLaterRepayment,
      explanation,
    })
  }

  for (const rep of loanRep) {
    if (matchedRepIndices.has(rep.rawIndex)) continue
    loans.push({
      lender: rep.raw.lender ?? 'Unknown lender',
      amountInr: rep.raw.amount_inr ?? 0,
      registeredFiling: null,
      repaidFiling: rep,
      status: 'date_conflict',
      conflictDays: null,
      idOrderSuggestsLaterRepayment: false,
      explanation: `Repayment (${rep.id}) has no matching loan registration in the dataset.`,
    })
  }

  // 4. Deduplicate Accounts & group by Financial Year
  const accountsFilings = parsed.filter((p) => p.form === 'Accounts')
  const duplicateRawIndices = new Set<number>()
  const duplicatesByPrimaryId = new Map<string, ParsedFiling[]>()
  const seenAccountKeys = new Map<string, ParsedFiling>()

  // Prefer ISO-dated records when keeping the canonical copy of an exact duplicate
  const accountsForDedup = [...accountsFilings].sort((a, b) => {
    if (a.dateWasNonIso !== b.dateWasNonIso) return a.dateWasNonIso ? 1 : -1
    return a.rawIndex - b.rawIndex
  })

  const uniqueAccounts: ParsedFiling[] = []
  for (const acc of accountsForDedup) {
    const key = [
      acc.id,
      acc.form,
      acc.financialYear ?? '',
      acc.isoDate ?? '',
      acc.revenueInr ?? '',
      acc.profitInr ?? '',
    ].join('|')

    const existing = seenAccountKeys.get(key)
    if (existing) {
      duplicateRawIndices.add(acc.rawIndex)
      const list = duplicatesByPrimaryId.get(existing.id) ?? []
      list.push(acc)
      duplicatesByPrimaryId.set(existing.id, list)
    } else {
      seenAccountKeys.set(key, acc)
      uniqueAccounts.push(acc)
    }
  }

  // Group unique Accounts by FY & resolve revisions
  const accountsByFy = new Map<string, ParsedFiling[]>()
  for (const acc of uniqueAccounts) {
    if (!acc.financialYear) continue
    const list = accountsByFy.get(acc.financialYear) ?? []
    list.push(acc)
    accountsByFy.set(acc.financialYear, list)
  }

  // Annual returns by FY
  const annualReturnsByFy = new Map<string, ParsedFiling>()
  for (const p of parsed) {
    if (p.form === 'Annual return' && p.financialYear) {
      annualReturnsByFy.set(p.financialYear, p)
    }
  }

  // Build continuous FY range from incorporation FY (or earliest accounts FY) to latest FY
  const knownStartYears: number[] = []
  if (incorporationDate) knownStartYears.push(fyStartYear(fyFromIsoDate(incorporationDate)))
  for (const fy of accountsByFy.keys()) knownStartYears.push(fyStartYear(fy))
  for (const fy of annualReturnsByFy.keys()) knownStartYears.push(fyStartYear(fy))

  const minStartYear = knownStartYears.length > 0 ? Math.min(...knownStartYears) : 2016
  const maxStartYear = knownStartYears.length > 0 ? Math.max(...knownStartYears) : 2024

  const supersededRawIndices = new Set<number>()
  const supersededByMap = new Map<number, string>()
  const revisedPrimaryIds = new Set<string>()
  const years: YearFinancialRecord[] = []

  for (let sy = minStartYear; sy <= maxStartYear; sy++) {
    const fy = makeFy(sy)
    const fyAccounts = (accountsByFy.get(fy) ?? []).sort((a, b) => {
      const dateCmp = (a.isoDate ?? '').localeCompare(b.isoDate ?? '')
      if (dateCmp !== 0) return dateCmp
      const aRev = a.raw.note?.toLowerCase() === 'revised' ? 1 : 0
      const bRev = b.raw.note?.toLowerCase() === 'revised' ? 1 : 0
      if (aRev !== bRev) return aRev - bRev
      return numericId(a.id) - numericId(b.id)
    })

    const annualReturn = annualReturnsByFy.get(fy) ?? null
    const isMissing = fyAccounts.length === 0

    let primary: ParsedFiling | null = null
    let revision: YearFinancialRecord['revision'] = null
    let duplicateFilings: ParsedFiling[] = []

    if (!isMissing) {
      primary = fyAccounts[fyAccounts.length - 1]
      duplicateFilings = duplicatesByPrimaryId.get(primary.id) ?? []
      if (fyAccounts.length > 1) {
        const prev = fyAccounts[fyAccounts.length - 2]
        revisedPrimaryIds.add(primary.id)
        for (let i = 0; i < fyAccounts.length - 1; i++) {
          supersededRawIndices.add(fyAccounts[i].rawIndex)
          supersededByMap.set(fyAccounts[i].rawIndex, primary.id)
        }
        revision = {
          supersededFiling: prev,
          revenueDeltaInr: (primary.revenueInr ?? 0) - (prev.revenueInr ?? 0),
          profitDeltaInr: (primary.profitInr ?? 0) - (prev.profitInr ?? 0),
          daysBetween:
            prev.isoDate && primary.isoDate ? daysBetweenIso(prev.isoDate, primary.isoDate) : 0,
        }
      }
    }

    const revenueInr = primary?.revenueInr ?? null
    const profitInr = primary?.profitInr ?? null
    const marginPct =
      revenueInr !== null && revenueInr !== 0 && profitInr !== null
        ? (profitInr / revenueInr) * 100
        : null

    // Partial first year check
    let isPartialYear = false
    let operatingDays: number | null = null
    let annualizedRevenueInr: number | null = null
    if (incorporationDate && fy === fyFromIsoDate(incorporationDate)) {
      const start = fyStartIso(fy)
      if (incorporationDate > start) {
        isPartialYear = true
        operatingDays = daysBetweenIso(incorporationDate, fyEndIso(fy)) + 1
        if (revenueInr !== null && operatingDays > 0) {
          annualizedRevenueInr = Math.round((revenueInr * 365) / operatingDays)
        }
      }
    }

    // Filing lag after FY end (31 Mar)
    const daysAfterFyEnd =
      primary?.isoDate ? daysBetweenIso(fyEndIso(fy), primary.isoDate) : null
    const isLateFiling = daysAfterFyEnd !== null && daysAfterFyEnd > LATE_FILING_DAYS_THRESHOLD

    years.push({
      financialYear: fy,
      shortLabel: shortFy(fy),
      isMissing,
      isPartialYear,
      operatingDays,
      annualizedRevenueInr,
      primaryFiling: primary,
      duplicateFilings,
      revision,
      revenueInr,
      profitInr,
      marginPct,
      yoyRevenuePct: null,
      yoyComparisonNote: null,
      daysAfterFyEnd,
      isLateFiling,
      unitMismatch: null,
      annualReturnFiling: annualReturn,
      shareholders: annualReturn?.raw.shareholders ?? null,
      hasBusinessDip: false,
      dipNote: null,
    })
  }

  // 5. Pass 2: Compute YoY growth, detect unit mismatch, and flag real profit dips
  for (let i = 0; i < years.length; i++) {
    const curr = years[i]
    const prev = i > 0 ? years[i - 1] : null
    const next = i < years.length - 1 ? years[i + 1] : null

    // Detect suspected unit mismatch relative to neighboring valid years
    curr.unitMismatch = detectUnitMismatch(curr, prev, next)

    if (curr.isMissing || curr.revenueInr === null) continue

    if (prev && !prev.isMissing && prev.revenueInr !== null && prev.revenueInr > 0) {
      curr.yoyRevenuePct = ((curr.revenueInr - prev.revenueInr) / prev.revenueInr) * 100
      if (prev.isPartialYear && prev.operatingDays) {
        curr.yoyComparisonNote = `vs. partial ${prev.shortLabel} (${prev.operatingDays} days)`
      } else if (prev.unitMismatch) {
        curr.yoyComparisonNote = `skewed by ${prev.shortLabel} unit anomaly`
      } else if (curr.unitMismatch) {
        curr.yoyComparisonNote = 'as filed (suspected unit error)'
      }
    } else if (prev && prev.isMissing) {
      curr.yoyComparisonNote = `no accounts for ${prev.shortLabel}`
    }

    // Highlight sharp profit swing into loss despite modest revenue dip
    if (
      prev &&
      !prev.isMissing &&
      prev.profitInr !== null &&
      curr.profitInr !== null &&
      prev.profitInr > 0 &&
      curr.profitInr < 0 &&
      curr.yoyRevenuePct !== null &&
      curr.yoyRevenuePct > -25
    ) {
      curr.hasBusinessDip = true
      const swing = curr.profitInr - prev.profitInr
      curr.dipNote =
        `Revenue dipped only ${formatPct(curr.yoyRevenuePct)} YoY, yet profit swung ${formatCompactInr(swing)} ` +
        `into a ${formatCompactInr(curr.profitInr)} loss (${formatPct(curr.marginPct)} margin). ` +
        (curr.isLateFiling && curr.daysAfterFyEnd
          ? `Filed ${curr.daysAfterFyEnd} days after FY-end (${formatDate(curr.primaryFiling?.isoDate)}), later than the usual late-October window.`
          : '')
    }
  }

  // 6. Summary metrics
  const presentYears = years.filter((y) => !y.isMissing && y.revenueInr !== null)
  const firstYear = presentYears[0] ?? null
  const firstFullYear = presentYears.find((y) => !y.isPartialYear) ?? firstYear
  const latestYear = presentYears[presentYears.length - 1] ?? null

  const fullYearCagrPct =
    firstFullYear && latestYear && firstFullYear.revenueInr && latestYear.revenueInr
      ? computeCagr(
          firstFullYear.revenueInr,
          latestYear.revenueInr,
          fyStartYear(latestYear.financialYear) - fyStartYear(firstFullYear.financialYear),
        )
      : null

  const overallCagrPct =
    firstYear && latestYear && firstYear.revenueInr && latestYear.revenueInr
      ? computeCagr(
          firstYear.revenueInr,
          latestYear.revenueInr,
          fyStartYear(latestYear.financialYear) - fyStartYear(firstYear.financialYear),
        )
      : null

  const revenueMultipleSinceFirstFullYear =
    firstFullYear?.revenueInr && latestYear?.revenueInr
      ? latestYear.revenueInr / firstFullYear.revenueInr
      : null

  const revenueMultipleSinceFirstYear =
    firstYear?.revenueInr && latestYear?.revenueInr
      ? latestYear.revenueInr / firstYear.revenueInr
      : null

  const cumulativeProfitInrAsFiled = presentYears.reduce((sum, y) => sum + (y.profitInr ?? 0), 0)
  const cumulativeProfitInrIfCrores = presentYears.reduce(
    (sum, y) => sum + (y.unitMismatch ? y.unitMismatch.hypotheticalProfitInr : (y.profitInr ?? 0)),
    0,
  )

  const annualReturnYears = years.filter((y) => y.shareholders !== null)
  const latestAnnualReturn = annualReturnYears[annualReturnYears.length - 1] ?? null
  const latestShareholders =
    latestAnnualReturn?.annualReturnFiling && latestAnnualReturn.shareholders !== null
      ? {
          count: latestAnnualReturn.shareholders,
          financialYear: latestAnnualReturn.financialYear,
          filingId: latestAnnualReturn.annualReturnFiling.id,
        }
      : null

  const presentReturnFys = annualReturnYears.map((y) => y.financialYear)
  const missingReturnFys = years
    .filter((y) => y.shareholders === null)
    .map((y) => y.financialYear)

  const missingYears = years.filter((y) => y.isMissing).map((y) => y.financialYear)
  const flaggedUnitYear = years.find((y) => y.unitMismatch !== null) ?? null
  const profitDipYear = years.find((y) => y.hasBusinessDip) ?? null

  // 7. Data Health Findings (separated into verify / handled / context)
  const findings: DataFinding[] = []

  if (flaggedUnitYear?.unitMismatch && flaggedUnitYear.primaryFiling) {
    findings.push({
      id: `unit-mismatch-${flaggedUnitYear.financialYear}`,
      category: 'verify',
      severity: 'high',
      title: `${formatFy(flaggedUnitYear.financialYear)}: Possible unit mislabeling (${flaggedUnitYear.primaryFiling.id})`,
      summary: `Reported as ${formatCompactInr(flaggedUnitYear.revenueInr)} revenue / ${formatCompactInr(flaggedUnitYear.profitInr)} profit—looks 100× below trend while net margin stays steady at ${formatPct(flaggedUnitYear.marginPct)}.`,
      detail: flaggedUnitYear.unitMismatch.explanation,
      filingIds: [flaggedUnitYear.primaryFiling.id],
      financialYear: flaggedUnitYear.financialYear,
    })
  }

  for (const loan of loans) {
    if (loan.status === 'date_conflict') {
      const ids = [loan.registeredFiling?.id, loan.repaidFiling?.id].filter(Boolean) as string[]
      findings.push({
        id: `loan-conflict-${ids.join('-')}`,
        category: 'verify',
        severity: 'high',
        title: `Loan repayment dated before registration (${ids.join(' / ')})`,
        summary: `${loan.lender} ${formatCompactInr(loan.amountInr)} shows repaid ${loan.conflictDays} days before it was registered.`,
        detail: loan.explanation,
        filingIds: ids,
        financialYear: null,
      })
    }
  }

  if (missingYears.length > 0) {
    findings.push({
      id: 'missing-accounts-years',
      category: 'verify',
      severity: 'medium',
      title: `Missing accounts for ${missingYears.map(formatFy).join(', ')}`,
      summary: 'No Accounts or Annual return filings appear in this dataset for that year. Left as a visible gap—never plotted as ₹0.',
      detail:
        'A missing year in a regulatory export could mean a pending/unfetched filing or an incomplete extract. Charts leave an explicit gap rather than plotting ₹0.',
      filingIds: [],
      financialYear: missingYears[0],
    })
  }

  if (missingReturnFys.length > 0) {
    findings.push({
      id: 'sparse-annual-returns',
      category: 'verify',
      severity: 'info',
      title: `Annual returns missing for ${missingReturnFys.length} of ${years.length} financial years`,
      summary: `Shareholder counts are only reported for ${presentReturnFys.map(shortFy).join(', ')}.`,
      detail: `Missing years: ${missingReturnFys.map(shortFy).join(', ')}. We cannot determine from these filings alone the exact year shareholders increased from 2 to 5.`,
      filingIds: annualReturnYears.map((y) => y.annualReturnFiling?.id ?? '').filter(Boolean),
      financialYear: null,
    })
  }

  // Handled automatically
  const duplicateYears = years.filter((y) => y.duplicateFilings.length > 0)
  for (const y of duplicateYears) {
    if (!y.primaryFiling) continue
    const dupDates = y.duplicateFilings
      .map((d) => `"${d.raw.filed}"`)
      .join(', ')
    findings.push({
      id: `dedup-${y.primaryFiling.id}`,
      category: 'handled',
      severity: 'info',
      title: `Duplicate merged & date normalized (${y.primaryFiling.id})`,
      summary: `${formatFy(y.financialYear)} Accounts appeared twice with identical figures and different date formats (${dupDates} vs "${y.primaryFiling.raw.filed}").`,
      detail:
        'Counted once in charts and totals. Both raw records remain visible in the audit ledger below so nothing is silently deleted.',
      filingIds: [y.primaryFiling.id],
      financialYear: y.financialYear,
    })
  }

  const revisedYears = years.filter((y) => y.revision !== null && y.primaryFiling !== null)
  for (const y of revisedYears) {
    const rev = y.revision!
    const prim = y.primaryFiling!
    findings.push({
      id: `revision-${prim.id}`,
      category: 'handled',
      severity: 'info',
      title: `Revised accounts applied (${rev.supersededFiling.id} → ${prim.id})`,
      summary: `${formatFy(y.financialYear)} uses the revised filing (${formatCompactInr(rev.revenueDeltaInr, { showPlus: true })} revenue, ${formatCompactInr(rev.profitDeltaInr, { showPlus: true })} profit vs. original).`,
      detail:
        `Original filing ${rev.supersededFiling.id} (${formatDate(rev.supersededFiling.isoDate)}) was followed ${rev.daysBetween} days later by ` +
        `${prim.id} (${formatDate(prim.isoDate)}, note: "${prim.raw.note ?? 'Revised'}"). The original remains preserved as "Superseded".`,
      filingIds: [rev.supersededFiling.id, prim.id],
      financialYear: y.financialYear,
    })
  }

  const unitYears = new Map<string, string[]>()
  for (const y of presentYears) {
    const u = y.primaryFiling?.originalUnit
    if (!u) continue
    const list = unitYears.get(u) ?? []
    list.push(shortFy(y.financialYear))
    unitYears.set(u, list)
  }
  const unitSummaryParts = Array.from(unitYears.entries()).map(
    ([u, fys]) => `${u} (${fys.length > 3 ? `${fys.length} yrs` : fys.join(', ')})`,
  )

  findings.push({
    id: 'units-normalized',
    category: 'handled',
    severity: 'info',
    title: 'Mixed monetary units standardized to canonical INR',
    summary: `Source Accounts mix ${unitSummaryParts.join(', ')}; event forms use raw INR.`,
    detail:
      'Every figure is converted once to integer INR rupees internally and formatted dynamically in your chosen display unit (₹ Crores or ₹ Lakhs) without rounding drift.',
    filingIds: [],
    financialYear: null,
  })

  // Real business context (not data errors)
  if (profitDipYear?.primaryFiling && profitDipYear.dipNote) {
    findings.push({
      id: `profit-dip-${profitDipYear.financialYear}`,
      category: 'context',
      severity: 'info',
      title: `${formatFy(profitDipYear.financialYear)} loss swing & delayed filing (${profitDipYear.primaryFiling.id})`,
      summary: `Revenue slipped only ${formatPct(profitDipYear.yoyRevenuePct)}, but net profit dropped into a ${formatCompactInr(profitDipYear.profitInr)} loss.`,
      detail: `${profitDipYear.dipNote} This looks like a real operational setback rather than a data-entry error.`,
      filingIds: [profitDipYear.primaryFiling.id],
      financialYear: profitDipYear.financialYear,
    })
  }

  const partialYear = years.find((y) => y.isPartialYear) ?? null
  if (partialYear?.primaryFiling && partialYear.operatingDays) {
    findings.push({
      id: `partial-year-${partialYear.financialYear}`,
      category: 'context',
      severity: 'info',
      title: `${formatFy(partialYear.financialYear)} was a partial first year (${partialYear.operatingDays} days)`,
      summary: `Company was incorporated on ${formatDate(incorporationDate)}, so Year 1 covers ~${Math.round((partialYear.operatingDays / 365) * 100)}% of a financial year.`,
      detail: `Annualized run-rate would be roughly ${formatCompactInr(partialYear.annualizedRevenueInr)} vs. ${formatCompactInr(partialYear.revenueInr)} reported. That's why full-year CAGR is benchmarked from ${formatFy(firstFullYear?.financialYear)}.`,
      filingIds: [incorporation?.id ?? '', partialYear.primaryFiling.id].filter(Boolean),
      financialYear: partialYear.financialYear,
    })
  }

  // 8. Corporate Milestones Timeline
  const timeline: TimelineItem[] = []

  if (incorporation) {
    timeline.push({
      id: 'tl-incorp',
      sortDate: incorporation.isoDate ?? '2016-01-01',
      displayDate: formatDate(incorporation.isoDate),
      dateUncertain: false,
      financialYear: null,
      category: 'milestone',
      title: 'Company incorporated',
      subtitle: `Founded by ${foundingDirectors.join(' & ')} with ${formatCompactInr(incorporationCapitalInr)} paid-up capital.`,
      badge: 'Incorporation',
      badgeKind: 'active',
      filingIds: [incorporation.id],
    })
  }

  for (const allot of shareAllotments) {
    timeline.push({
      id: `tl-allot-${allot.filingId}`,
      sortDate: allot.isoDate,
      displayDate: formatDate(allot.isoDate),
      dateUncertain: false,
      financialYear: null,
      category: 'capital',
      title: `Raised ${formatCompactInr(allot.raisedInr)} in equity`,
      subtitle: `Allotted ${formatNumber(allot.shares)} shares${allot.pricePerShareInr ? ` at ₹${formatNumber(allot.pricePerShareInr)}/share` : ''}.`,
      badge: 'Share allotment',
      badgeKind: 'active',
      filingIds: [allot.filingId],
    })
  }

  for (const loan of loans) {
    if (loan.registeredFiling) {
      timeline.push({
        id: `tl-loan-reg-${loan.registeredFiling.id}`,
        sortDate: loan.registeredFiling.isoDate ?? '',
        displayDate: formatDate(loan.registeredFiling.isoDate),
        dateUncertain: false,
        financialYear: null,
        category: 'debt',
        title: `${formatCompactInr(loan.amountInr)} loan registered`,
        subtitle: `Lender: ${loan.lender}.`,
        badge: loan.status === 'date_conflict' ? 'Date conflict' : 'Loan registered',
        badgeKind: loan.status === 'date_conflict' ? 'date_conflict' : 'active',
        filingIds: [loan.registeredFiling.id],
        warningNote:
          loan.status === 'date_conflict' && loan.repaidFiling
            ? `Matching repayment (${loan.repaidFiling.id}) carries an earlier date: ${formatDate(loan.repaidFiling.isoDate)}. Verify source records.`
            : undefined,
      })
    }
  }

  // Combine same-day director handover cleanly
  const changesByDate = new Map<string, ParsedFiling[]>()
  for (const c of boardChanges) {
    const key = c.isoDate ?? c.id
    const list = changesByDate.get(key) ?? []
    list.push(c)
    changesByDate.set(key, list)
  }
  for (const [date, list] of changesByDate.entries()) {
    const left = list.filter((p) => p.form === 'Director left').map((p) => p.raw.name).filter(Boolean)
    const joined = list.filter((p) => p.form === 'Director joined').map((p) => p.raw.name).filter(Boolean)
    let title = 'Board update'
    let subtitle = ''
    if (left.length && joined.length) {
      title = `Director handover: ${left.join(', ')} → ${joined.join(', ')}`
      subtitle = `${left.join(', ')} stepped down and ${joined.join(', ')} joined on the same day.`
    } else if (joined.length) {
      title = `${joined.join(', ')} joined the board`
    } else if (left.length) {
      title = `${left.join(', ')} left the board`
    }
    timeline.push({
      id: `tl-board-${date}`,
      sortDate: date,
      displayDate: formatDate(date),
      dateUncertain: false,
      financialYear: null,
      category: 'governance',
      title,
      subtitle,
      badge: 'Directors',
      badgeKind: 'active',
      filingIds: list.map((p) => p.id),
    })
  }

  if (profitDipYear?.primaryFiling) {
    timeline.push({
      id: `tl-dip-${profitDipYear.primaryFiling.id}`,
      sortDate: profitDipYear.primaryFiling.isoDate ?? '',
      displayDate: formatDate(profitDipYear.primaryFiling.isoDate),
      dateUncertain: false,
      financialYear: profitDipYear.financialYear,
      category: 'filing',
      title: `${formatFy(profitDipYear.financialYear)} accounts filed late (loss year)`,
      subtitle: `Revenue ${formatCompactInr(profitDipYear.revenueInr)}, loss ${formatCompactInr(profitDipYear.profitInr)} — filed ${profitDipYear.daysAfterFyEnd} days after FY-end.`,
      badge: 'Late filing',
      badgeKind: 'late_filing',
      filingIds: [profitDipYear.primaryFiling.id],
    })
  }

  if (revisedYears.length > 0) {
    for (const ry of revisedYears) {
      if (!ry.primaryFiling || !ry.revision) continue
      timeline.push({
        id: `tl-rev-${ry.primaryFiling.id}`,
        sortDate: ry.primaryFiling.isoDate ?? '',
        displayDate: formatDate(ry.primaryFiling.isoDate),
        dateUncertain: false,
        financialYear: ry.financialYear,
        category: 'filing',
        title: `${formatFy(ry.financialYear)} accounts revised`,
        subtitle: `Replaced ${ry.revision.supersededFiling.id}: revenue ${formatCompactInr(ry.revision.revenueDeltaInr, { showPlus: true })}, profit ${formatCompactInr(ry.revision.profitDeltaInr, { showPlus: true })}.`,
        badge: 'Revised',
        badgeKind: 'revised',
        filingIds: [ry.revision.supersededFiling.id, ry.primaryFiling.id],
      })
    }
  }

  if (latestAnnualReturn?.annualReturnFiling && latestShareholders) {
    const prevAnnualReturn =
      annualReturnYears.length > 1 ? annualReturnYears[annualReturnYears.length - 2] : null
    const priorNote =
      prevAnnualReturn && prevAnnualReturn.shareholders !== null
        ? `up from ${prevAnnualReturn.shareholders} in ${formatFy(prevAnnualReturn.financialYear)}`
        : 'first recorded annual return'
    const hasGapSincePrev =
      prevAnnualReturn !== null &&
      fyStartYear(latestShareholders.financialYear) -
        fyStartYear(prevAnnualReturn.financialYear) >
        1

    timeline.push({
      id: `tl-ar-${latestAnnualReturn.annualReturnFiling.id}`,
      sortDate: latestAnnualReturn.annualReturnFiling.isoDate ?? '',
      displayDate: formatDate(latestAnnualReturn.annualReturnFiling.isoDate),
      dateUncertain: false,
      financialYear: latestShareholders.financialYear,
      category: 'governance',
      title: `Shareholders rose to ${latestShareholders.count}`,
      subtitle: `Reported in ${formatFy(latestShareholders.financialYear)} annual return (${priorNote}${hasGapSincePrev ? '; intervening returns missing' : ''}).`,
      badge: 'Annual return',
      badgeKind: 'active',
      filingIds: [latestAnnualReturn.annualReturnFiling.id],
    })
  }

  // Sort confirmed items chronologically; pin conflicting loan repayment at end with warning
  timeline.sort((a, b) => a.sortDate.localeCompare(b.sortDate))

  for (const loan of loans) {
    if (loan.status === 'date_conflict' && loan.repaidFiling) {
      timeline.push({
        id: `tl-loan-rep-${loan.repaidFiling.id}`,
        sortDate: '9999-12-31',
        displayDate: `Date conflict (raw: ${formatDate(loan.repaidFiling.isoDate)})`,
        dateUncertain: true,
        financialYear: null,
        category: 'debt',
        title: `${formatCompactInr(loan.amountInr)} loan repayment — verify date`,
        subtitle: `Lender: ${loan.lender}. Filing ID ${loan.repaidFiling.id} precedes ${loan.registeredFiling?.id ?? 'registration'} in date, which is chronologically impossible.`,
        badge: 'Date conflict',
        badgeKind: 'date_conflict',
        filingIds: [loan.repaidFiling.id],
        warningNote: loan.explanation,
      })
    }
  }

  // 9. Audit Ledger — ALL original filings preserved verbatim
  const conflictingLoanNotes = new Map<string, string>()
  for (const loan of loans) {
    if (loan.status === 'date_conflict') {
      if (loan.registeredFiling) {
        conflictingLoanNotes.set(
          loan.registeredFiling.id,
          loan.repaidFiling && loan.conflictDays !== null
            ? `Matching repayment (${loan.repaidFiling.id}) is dated ${loan.conflictDays} days earlier than this registration.`
            : loan.explanation,
        )
      }
      if (loan.repaidFiling) {
        conflictingLoanNotes.set(
          loan.repaidFiling.id,
          loan.registeredFiling && loan.conflictDays !== null
            ? `Dated ${loan.conflictDays} days BEFORE matching loan registration (${loan.registeredFiling.id}).`
            : loan.explanation,
        )
      }
    }
  }

  const ledger: LedgerEntry[] = parsed.map((p) => {
    const badges: Array<{ kind: FilingBadgeKind; label: string }> = []
    let includedInTotals = true
    const notes: string[] = []

    const isDup = duplicateRawIndices.has(p.rawIndex)
    const isSuperseded = supersededRawIndices.has(p.rawIndex)
    const isRevised = revisedPrimaryIds.has(p.id)
    const fyRecord = p.financialYear ? years.find((y) => y.financialYear === p.financialYear) ?? null : null

    if (isDup) {
      badges.push({ kind: 'duplicate', label: 'Duplicate' })
      includedInTotals = false
      notes.push(`Exact duplicate of ISO-dated ${p.id} entry; excluded from totals.`)
    }
    if (isSuperseded) {
      badges.push({ kind: 'superseded', label: 'Superseded' })
      includedInTotals = false
      notes.push(`Replaced by revised filing ${supersededByMap.get(p.rawIndex)}.`)
    }
    if (isRevised) {
      badges.push({ kind: 'revised', label: 'Revised' })
      notes.push(`Supersedes ${fyRecord?.revision?.supersededFiling.id}; note: "${p.raw.note ?? 'Revised'}".`)
    }
    if (p.dateWasNonIso && p.dateFormatNote) {
      badges.push({ kind: 'non_iso_date', label: 'DD/MM/YYYY' })
      notes.push(p.dateFormatNote)
    }
    if (
      p.form === 'Accounts' &&
      !isDup &&
      !isSuperseded &&
      fyRecord?.unitMismatch &&
      fyRecord.primaryFiling?.rawIndex === p.rawIndex
    ) {
      badges.push({ kind: 'check_unit', label: 'Check unit' })
      notes.push(`Reported in "${p.originalUnit}"; margin matches neighbors but revenue/profit are 100× off trend.`)
    }
    if (
      p.form === 'Accounts' &&
      !isDup &&
      !isSuperseded &&
      fyRecord?.isLateFiling &&
      fyRecord.primaryFiling?.rawIndex === p.rawIndex
    ) {
      badges.push({ kind: 'late_filing', label: 'Late filing' })
      notes.push(`Filed ${fyRecord.daysAfterFyEnd} days after FY-end (vs. ~210–213 days typical).`)
    }
    if (
      p.form === 'Accounts' &&
      !isDup &&
      !isSuperseded &&
      fyRecord?.isPartialYear &&
      fyRecord.primaryFiling?.rawIndex === p.rawIndex
    ) {
      badges.push({ kind: 'partial_year', label: 'Partial year' })
      notes.push(`Covers ${fyRecord.operatingDays} days from incorporation (${formatDate(incorporationDate)}).`)
    }
    if (conflictingLoanNotes.has(p.id)) {
      badges.push({ kind: 'date_conflict', label: 'Date conflict' })
      notes.push(conflictingLoanNotes.get(p.id)!)
    }

    if (badges.length === 0) {
      badges.push({ kind: 'active', label: 'Verified' })
    }

    let rawDisplay = '—'
    let normalizedDisplay = '—'

    switch (p.form) {
      case 'Accounts':
        rawDisplay = `Rev: ${formatRawUnitAmount(p.raw.revenue, p.raw.unit)} · Profit: ${formatRawUnitAmount(p.raw.profit, p.raw.unit)}`
        normalizedDisplay = `Rev: ${formatCompactInr(p.revenueInr)} · Profit: ${formatCompactInr(p.profitInr)}`
        break
      case 'Annual return':
        rawDisplay = `Shareholders: ${p.raw.shareholders ?? '—'}`
        normalizedDisplay = `${p.raw.shareholders ?? '—'} shareholders`
        break
      case 'Incorporation':
        rawDisplay = `Capital: ₹${formatNumber(p.raw.capital_inr)} · ${(p.raw.directors ?? []).join(', ')}`
        normalizedDisplay = `${formatCompactInr(p.raw.capital_inr)} · ${(p.raw.directors ?? []).length} directors`
        break
      case 'Share allotment':
        rawDisplay = `${formatNumber(p.raw.shares)} shares · Raised: ₹${formatNumber(p.raw.raised_inr)}`
        normalizedDisplay = `${formatCompactInr(p.raw.raised_inr)} (${p.raw.shares ? `₹${formatNumber(Math.round((p.raw.raised_inr ?? 0) / p.raw.shares))}/sh` : '—'})`
        break
      case 'Loan registered':
      case 'Loan repaid':
        rawDisplay = `${p.raw.lender ?? '—'} · ₹${formatNumber(p.raw.amount_inr)}`
        normalizedDisplay = `${p.raw.lender ?? '—'} · ${formatCompactInr(p.raw.amount_inr)}`
        break
      case 'Director left':
      case 'Director joined':
        rawDisplay = p.raw.name ?? '—'
        normalizedDisplay = `${p.form === 'Director left' ? 'Exited' : 'Appointed'}: ${p.raw.name ?? '—'}`
        break
    }

    return {
      key: `${p.id}-${p.rawIndex}`,
      rawIndex: p.rawIndex,
      parsed: p,
      badges,
      includedInTotals,
      rawDisplay,
      normalizedDisplay,
      auditNote: notes.length > 0 ? notes.join(' ') : null,
      linkedFy: p.financialYear,
    }
  })

  return {
    note: dataset.note,
    companyName: dataset.company,
    rawFilingCount: parsed.length,
    uniqueFilingIdCount: uniqueIds.size,
    incorporationDate,
    incorporationCapitalInr,
    foundingDirectors,
    currentDirectors,
    directorEvents,
    latestShareholders,
    annualReturnCoverage: {
      presentYears: presentReturnFys,
      missingYears: missingReturnFys,
      totalYears: years.length,
    },
    shareAllotments,
    totalCapitalRaisedPostIncorpInr,
    loans,
    years,
    latestYear,
    firstFullYear,
    fullYearCagrPct,
    overallCagrPct,
    revenueMultipleSinceFirstFullYear,
    revenueMultipleSinceFirstYear,
    cumulativeProfitInrAsFiled,
    cumulativeProfitInrIfCrores,
    flaggedUnitYear,
    profitDipYear,
    missingYears,
    duplicateCount: duplicateRawIndices.size,
    revisionCount: revisedPrimaryIds.size,
    findings,
    timeline,
    ledger,
  }
}
