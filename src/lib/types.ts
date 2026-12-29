export type MonetaryUnit = 'rupees' | 'lakhs' | 'crores'
export type DisplayUnit = 'crores' | 'lakhs'
export type PreviewMode = 'as_filed' | 'if_crores'

export type FilingForm =
  | 'Incorporation'
  | 'Accounts'
  | 'Annual return'
  | 'Share allotment'
  | 'Loan registered'
  | 'Loan repaid'
  | 'Director left'
  | 'Director joined'

export interface RawFiling {
  id: string
  form: FilingForm | string
  filed: string
  financial_year: string | null
  directors?: string[]
  capital_inr?: number
  unit?: MonetaryUnit | string
  revenue?: number
  profit?: number
  shareholders?: number
  shares?: number
  raised_inr?: number
  lender?: string
  amount_inr?: number
  name?: string
  note?: string
}

export interface RawDataset {
  note: string
  company: string
  filings: RawFiling[]
}

export type FilingBadgeKind =
  | 'active'
  | 'revised'
  | 'superseded'
  | 'duplicate'
  | 'check_unit'
  | 'date_conflict'
  | 'late_filing'
  | 'partial_year'
  | 'non_iso_date'

export interface ParsedFiling {
  rawIndex: number
  raw: RawFiling
  id: string
  form: string
  financialYear: string | null
  isoDate: string | null
  dateWasNonIso: boolean
  dateFormatNote: string | null
  revenueInr: number | null
  profitInr: number | null
  originalUnit: MonetaryUnit | null
  parseIssues: string[]
}

export interface RevisionInfo {
  supersededFiling: ParsedFiling
  revenueDeltaInr: number
  profitDeltaInr: number
  daysBetween: number
}

export interface UnitMismatchFlag {
  suspectedUnit: MonetaryUnit
  multiplier: number
  hypotheticalRevenueInr: number
  hypotheticalProfitInr: number
  marginPct: number | null
  explanation: string
  prevMarginPct: number | null
  nextMarginPct: number | null
}

export interface YearFinancialRecord {
  financialYear: string
  shortLabel: string
  isMissing: boolean
  isPartialYear: boolean
  operatingDays: number | null
  annualizedRevenueInr: number | null
  primaryFiling: ParsedFiling | null
  duplicateFilings: ParsedFiling[]
  revision: RevisionInfo | null
  revenueInr: number | null
  profitInr: number | null
  marginPct: number | null
  yoyRevenuePct: number | null
  yoyComparisonNote: string | null
  daysAfterFyEnd: number | null
  isLateFiling: boolean
  unitMismatch: UnitMismatchFlag | null
  annualReturnFiling: ParsedFiling | null
  shareholders: number | null
  hasBusinessDip: boolean
  dipNote: string | null
}

export interface LoanRecord {
  lender: string
  amountInr: number
  registeredFiling: ParsedFiling | null
  repaidFiling: ParsedFiling | null
  status: 'active' | 'repaid' | 'date_conflict'
  conflictDays: number | null
  idOrderSuggestsLaterRepayment: boolean
  explanation: string
}

export interface DirectorEvent {
  date: string
  type: 'incorporated' | 'joined' | 'left'
  name: string
  filingId: string
}

export interface DataFinding {
  id: string
  category: 'verify' | 'handled' | 'context'
  severity: 'high' | 'medium' | 'info'
  title: string
  summary: string
  detail: string
  filingIds: string[]
  financialYear: string | null
}

export interface TimelineItem {
  id: string
  sortDate: string
  displayDate: string
  dateUncertain: boolean
  financialYear: string | null
  category: 'milestone' | 'capital' | 'governance' | 'debt' | 'filing'
  title: string
  subtitle: string
  badge?: string
  badgeKind?: FilingBadgeKind
  filingIds: string[]
  warningNote?: string
}

export interface LedgerEntry {
  key: string
  rawIndex: number
  parsed: ParsedFiling
  badges: Array<{ kind: FilingBadgeKind; label: string }>
  includedInTotals: boolean
  rawDisplay: string
  normalizedDisplay: string
  auditNote: string | null
  linkedFy: string | null
}

export interface CompanyAnalysis {
  note: string
  companyName: string
  rawFilingCount: number
  uniqueFilingIdCount: number
  incorporationDate: string | null
  incorporationCapitalInr: number | null
  foundingDirectors: string[]
  currentDirectors: string[]
  directorEvents: DirectorEvent[]
  latestShareholders: {
    count: number
    financialYear: string
    filingId: string
  } | null
  annualReturnCoverage: {
    presentYears: string[]
    missingYears: string[]
    totalYears: number
  }
  shareAllotments: Array<{
    filingId: string
    isoDate: string
    shares: number
    raisedInr: number
    pricePerShareInr: number | null
  }>
  totalCapitalRaisedPostIncorpInr: number
  loans: LoanRecord[]
  years: YearFinancialRecord[]
  latestYear: YearFinancialRecord | null
  firstFullYear: YearFinancialRecord | null
  fullYearCagrPct: number | null
  overallCagrPct: number | null
  revenueMultipleSinceFirstFullYear: number | null
  revenueMultipleSinceFirstYear: number | null
  cumulativeProfitInrAsFiled: number
  cumulativeProfitInrIfCrores: number
  flaggedUnitYear: YearFinancialRecord | null
  profitDipYear: YearFinancialRecord | null
  missingYears: string[]
  duplicateCount: number
  revisionCount: number
  findings: DataFinding[]
  timeline: TimelineItem[]
  ledger: LedgerEntry[]
}
