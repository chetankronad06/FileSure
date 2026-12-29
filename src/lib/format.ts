import type { DisplayUnit, MonetaryUnit } from './types'

const LAKH = 100_000
const CRORE = 10_000_000

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
})

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
})

const lakhFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
})

const croreFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const smallCroreFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})

/** Proper typographic minus sign for crisp financial presentation. */
function signPrefix(value: number, showPlus = false): string {
  if (value < 0) return '−'
  if (value > 0 && showPlus) return '+'
  return ''
}

export function toDisplayAmount(inr: number, unit: DisplayUnit): number {
  return unit === 'crores' ? inr / CRORE : inr / LAKH
}

export function unitShortLabel(unit: DisplayUnit): string {
  return unit === 'crores' ? 'Cr' : 'L'
}

export function unitLongLabel(unit: DisplayUnit): string {
  return unit === 'crores' ? '₹ Crores' : '₹ Lakhs'
}

export function formatCurrency(
  inr: number | null | undefined,
  unit: DisplayUnit,
  options?: { showPlus?: boolean; decimals?: number; includeUnit?: boolean },
): string {
  if (inr === null || inr === undefined || Number.isNaN(inr)) return '—'
  const showPlus = options?.showPlus ?? false
  const includeUnit = options?.includeUnit ?? true
  const absScaled = Math.abs(toDisplayAmount(inr, unit))
  let formatted: string

  if (options?.decimals !== undefined) {
    formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: options.decimals,
      maximumFractionDigits: options.decimals,
    }).format(absScaled)
  } else {
    formatted =
      unit === 'crores'
        ? absScaled > 0 && absScaled < 0.1
          ? smallCroreFormatter.format(absScaled)
          : croreFormatter.format(absScaled)
        : lakhFormatter.format(absScaled)
  }

  const suffix = includeUnit ? ` ${unitShortLabel(unit)}` : ''
  return `${signPrefix(inr, showPlus)}₹${formatted}${suffix}`
}

export function formatCompactInr(
  inr: number | null | undefined,
  options?: { showPlus?: boolean },
): string {
  if (inr === null || inr === undefined || Number.isNaN(inr)) return '—'
  const abs = Math.abs(inr)
  const sign = signPrefix(inr, options?.showPlus ?? false)
  if (abs >= CRORE) {
    return `${sign}₹${croreFormatter.format(abs / CRORE)} Cr`
  }
  if (abs >= LAKH) {
    const val = abs / LAKH
    const decimals = Number.isInteger(Math.round(val * 10) / 10) && Math.abs(val - Math.round(val)) < 0.001 ? 0 : 1
    return `${sign}₹${new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: 2,
    }).format(val)} L`
  }
  return `${sign}₹${inrFormatter.format(abs)}`
}

export function formatExactInr(inr: number | null | undefined): string {
  if (inr === null || inr === undefined || Number.isNaN(inr)) return '—'
  return `${signPrefix(inr)}₹${inrFormatter.format(Math.abs(inr))}`
}

export function formatRawUnitAmount(
  value: number | undefined,
  unit: MonetaryUnit | string | null | undefined,
): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—'
  const sign = signPrefix(value)
  const formatted = inrDecimalFormatter.format(Math.abs(value))
  return `${sign}${formatted}${unit ? ` ${unit}` : ''}`
}

export function formatPct(
  value: number | null | undefined,
  options?: { showPlus?: boolean; decimals?: number },
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const decimals = options?.decimals ?? 1
  const absVal = Math.abs(value).toFixed(decimals)
  return `${signPrefix(value, options?.showPlus ?? false)}${absVal}%`
}

export function formatFy(fy: string | null | undefined): string {
  if (!fy) return '—'
  return `FY ${fy.replace('-', '–')}`
}

export function shortFy(fy: string): string {
  return fy.replace('-', '–')
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—'
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return isoDate
  const year = Number(match[1])
  const monthIdx = Number(match[2]) - 1
  const day = Number(match[3])
  if (monthIdx < 0 || monthIdx > 11) return isoDate
  return `${String(day).padStart(2, '0')} ${MONTHS[monthIdx]} ${year}`
}

export function formatMonthYear(isoDate: string | null | undefined): string {
  if (!isoDate) return '—'
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return isoDate
  const year = Number(match[1])
  const monthIdx = Number(match[2]) - 1
  if (monthIdx < 0 || monthIdx > 11) return isoDate
  return `${MONTHS[monthIdx]} ${year}`
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return inrFormatter.format(value)
}
