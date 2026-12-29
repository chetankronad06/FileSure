import type { MonetaryUnit, ParsedFiling, RawFiling } from './types'

export const UNIT_MULTIPLIERS: Record<MonetaryUnit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }
  const d = new Date(Date.UTC(year, month - 1, day))
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  )
}

export function parseFilingDate(rawDate: string): {
  isoDate: string | null
  wasNonIso: boolean
  note: string | null
} {
  const trimmed = rawDate.trim()

  // ISO format: YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (isoMatch) {
    const y = Number(isoMatch[1])
    const m = Number(isoMatch[2])
    const d = Number(isoMatch[3])
    if (isValidCalendarDate(y, m, d)) {
      return { isoDate: trimmed, wasNonIso: false, note: null }
    }
    return { isoDate: null, wasNonIso: true, note: `Invalid ISO date "${rawDate}"` }
  }

  // Indian/UK slash format: DD/MM/YYYY
  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed)
  if (dmyMatch) {
    const d = Number(dmyMatch[1])
    const m = Number(dmyMatch[2])
    const y = Number(dmyMatch[3])
    if (isValidCalendarDate(y, m, d)) {
      const isoDate = `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`
      return {
        isoDate,
        wasNonIso: true,
        note: `Raw date "${rawDate}" (DD/MM/YYYY) normalized to ${isoDate}`,
      }
    }
  }

  return {
    isoDate: null,
    wasNonIso: true,
    note: `Unrecognized date format "${rawDate}"`,
  }
}

export function normalizeUnit(rawUnit: string | undefined): MonetaryUnit | null {
  if (!rawUnit) return null
  const lower = rawUnit.trim().toLowerCase()
  if (lower === 'rupees' || lower === 'rupee' || lower === 'inr') return 'rupees'
  if (lower === 'lakhs' || lower === 'lakh') return 'lakhs'
  if (lower === 'crores' || lower === 'crore') return 'crores'
  return null
}

/** Convert a monetary value to exact integer rupees to avoid floating-point drift. */
export function toCanonicalInr(amount: number, unit: MonetaryUnit): number {
  return Math.round(amount * UNIT_MULTIPLIERS[unit])
}

export function daysBetweenIso(startIso: string, endIso: string): number {
  const start = Date.parse(`${startIso}T00:00:00Z`)
  const end = Date.parse(`${endIso}T00:00:00Z`)
  return Math.round((end - start) / 86_400_000)
}

export function parseFiling(raw: RawFiling, rawIndex: number): ParsedFiling {
  const parseIssues: string[] = []

  if (!raw.id || typeof raw.id !== 'string') {
    parseIssues.push('Missing filing ID')
  }
  if (!raw.form || typeof raw.form !== 'string') {
    parseIssues.push('Missing form name')
  }

  const dateResult = parseFilingDate(String(raw.filed ?? ''))
  if (!dateResult.isoDate) {
    parseIssues.push(dateResult.note ?? 'Invalid filing date')
  }

  let revenueInr: number | null = null
  let profitInr: number | null = null
  let originalUnit: MonetaryUnit | null = null

  if (raw.form === 'Accounts') {
    originalUnit = normalizeUnit(raw.unit)
    if (!originalUnit) {
      parseIssues.push(`Unknown monetary unit "${raw.unit ?? ''}"`)
    } else {
      if (typeof raw.revenue === 'number' && Number.isFinite(raw.revenue)) {
        revenueInr = toCanonicalInr(raw.revenue, originalUnit)
      } else {
        parseIssues.push('Missing or non-numeric revenue')
      }
      if (typeof raw.profit === 'number' && Number.isFinite(raw.profit)) {
        profitInr = toCanonicalInr(raw.profit, originalUnit)
      } else {
        parseIssues.push('Missing or non-numeric profit')
      }
    }
  }

  return {
    rawIndex,
    raw,
    id: raw.id,
    form: raw.form,
    financialYear: raw.financial_year ?? null,
    isoDate: dateResult.isoDate,
    dateWasNonIso: dateResult.wasNonIso,
    dateFormatNote: dateResult.note,
    revenueInr,
    profitInr,
    originalUnit,
    parseIssues,
  }
}

export function parseAllFilings(filings: RawFiling[]): ParsedFiling[] {
  return filings.map((raw, idx) => parseFiling(raw, idx))
}
