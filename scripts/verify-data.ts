import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { analyzeCompany } from '../src/lib/analyzeCompany.ts'
import { formatCompactInr, formatCurrency } from '../src/lib/format.ts'
import type { RawDataset } from '../src/lib/types.ts'

const rawPath = resolve('src/data/filesure.json')
const rootPath = resolve('filesure.json')

const rawText = readFileSync(rawPath, 'utf-8')
const rootText = readFileSync(rootPath, 'utf-8')
assert.equal(rawText, rootText, 'src/data/filesure.json must match root filesure.json verbatim')

const dataset = JSON.parse(rawText) as RawDataset
const analysis = analyzeCompany(dataset)

// Core counts
assert.equal(analysis.rawFilingCount, 19, 'Total raw filings should be 19')
assert.equal(analysis.uniqueFilingIdCount, 18, 'Unique filing IDs should be 18')
assert.equal(analysis.duplicateCount, 1, 'Should detect 1 duplicate filing (S1081)')
assert.equal(analysis.revisionCount, 1, 'Should detect 1 revised accounts year (2021-22)')
assert.equal(analysis.ledger.length, 19, 'Audit ledger must preserve all 19 raw records')
assert.deepEqual(analysis.missingYears, ['2020-21'], 'Missing FY should be 2020-21')

// Directors
assert.deepEqual(analysis.currentDirectors, ['Meera Joshi', 'Farah Khan'], 'Current directors mismatch')

// Equity & Loans
assert.equal(analysis.incorporationCapitalInr, 100_000)
assert.equal(analysis.totalCapitalRaisedPostIncorpInr, 4_500_000)
assert.equal(analysis.shareAllotments[0].pricePerShareInr, 300)
assert.equal(analysis.loans.length, 1)
assert.equal(analysis.loans[0].status, 'date_conflict')
assert.equal(analysis.loans[0].conflictDays, 204)
assert.equal(analysis.loans[0].idOrderSuggestsLaterRepayment, true)

// Financial years (2016-17 through 2024-25 = 9 years)
assert.equal(analysis.years.length, 9)

const byFy = (fy: string) => {
  const rec = analysis.years.find((y) => y.financialYear === fy)
  assert.ok(rec, `Missing FY ${fy}`)
  return rec
}

assert.equal(byFy('2016-17').revenueInr, 1_840_000)
assert.equal(byFy('2016-17').profitInr, -310_000)
assert.equal(byFy('2016-17').isPartialYear, true)
assert.equal(byFy('2016-17').operatingDays, 264)

assert.equal(byFy('2017-18').revenueInr, 9_640_000)
assert.equal(byFy('2017-18').profitInr, 410_000)

assert.equal(byFy('2018-19').revenueInr, 21_470_000)
assert.equal(byFy('2018-19').profitInr, 1_820_000)
assert.equal(byFy('2018-19').duplicateFilings.length, 1)

assert.equal(byFy('2019-20').revenueInr, 19_830_000)
assert.equal(byFy('2019-20').profitInr, -2_260_000)
assert.equal(byFy('2019-20').hasBusinessDip, true)
assert.equal(byFy('2019-20').isLateFiling, true)
assert.equal(byFy('2019-20').daysAfterFyEnd, 287)

assert.equal(byFy('2020-21').isMissing, true)
assert.equal(byFy('2020-21').revenueInr, null)

assert.equal(byFy('2021-22').primaryFiling?.id, 'S1171')
assert.equal(byFy('2021-22').revenueInr, 41_290_000)
assert.equal(byFy('2021-22').profitInr, 2_980_000)
assert.equal(byFy('2021-22').revision?.revenueDeltaInr, 1_000_000)
assert.equal(byFy('2021-22').revision?.profitDeltaInr, -170_000)
assert.equal(byFy('2021-22').revision?.daysBetween, 49)

assert.equal(byFy('2022-23').revenueInr, 63_800_000)
assert.equal(byFy('2022-23').profitInr, 5_400_000)

assert.equal(byFy('2023-24').revenueInr, 891_000, 'As-filed FY 2023-24 must remain unaltered')
assert.equal(byFy('2023-24').profitInr, 77_000, 'As-filed FY 2023-24 must remain unaltered')
assert.ok(byFy('2023-24').unitMismatch, 'FY 2023-24 should trigger unit mismatch rule')
assert.equal(byFy('2023-24').unitMismatch?.hypotheticalRevenueInr, 89_100_000)
assert.equal(byFy('2023-24').unitMismatch?.hypotheticalProfitInr, 7_700_000)

assert.equal(byFy('2024-25').revenueInr, 112_460_000)
assert.equal(byFy('2024-25').profitInr, 10_230_000)

// Growth / CAGR
assert.equal(analysis.fullYearCagrPct?.toFixed(1), '42.0')
assert.equal(analysis.overallCagrPct?.toFixed(1), '67.2')
assert.equal(analysis.revenueMultipleSinceFirstFullYear?.toFixed(2), '11.67')
assert.equal(analysis.latestShareholders?.count, 5)
assert.equal(analysis.annualReturnCoverage.missingYears.length, 6)

// Cumulative profits
assert.equal(analysis.cumulativeProfitInrAsFiled, 18_347_000)
assert.equal(analysis.cumulativeProfitInrIfCrores, 25_970_000)

// Ensure ledger keeps S1081 duplicate + S1166 superseded + S1171 revised
const s1081Rows = analysis.ledger.filter((e) => e.parsed.id === 'S1081')
assert.equal(s1081Rows.length, 2)
assert.equal(s1081Rows.filter((e) => e.includedInTotals).length, 1)

// Formatting precision checks (small values + explicit + signs on deltas)
assert.equal(formatCurrency(byFy('2023-24').revenueInr, 'lakhs'), '₹8.91 L')
assert.equal(formatCurrency(byFy('2023-24').profitInr, 'lakhs'), '₹0.77 L')
assert.equal(formatCurrency(byFy('2023-24').revenueInr, 'crores'), '₹0.0891 Cr')
assert.equal(formatCurrency(byFy('2023-24').profitInr, 'crores'), '₹0.0077 Cr')
assert.equal(formatCurrency(byFy('2016-17').profitInr, 'crores'), '−₹0.031 Cr')
assert.equal(formatCurrency(byFy('2017-18').profitInr, 'crores'), '₹0.041 Cr')
assert.equal(formatCurrency(byFy('2017-18').revenueInr, 'lakhs'), '₹96.4 L')
assert.equal(formatCurrency(byFy('2024-25').revenueInr, 'lakhs'), '₹1,124.6 L')
assert.equal(formatCurrency(byFy('2024-25').revenueInr, 'crores'), '₹11.25 Cr')
assert.equal(formatCurrency(analysis.cumulativeProfitInrAsFiled, 'lakhs'), '₹183.47 L')
assert.equal(formatCurrency(analysis.cumulativeProfitInrIfCrores, 'lakhs'), '₹259.7 L')

// Revision delta signs
const fy2122Rev = byFy('2021-22').revision!
assert.equal(formatCompactInr(fy2122Rev.revenueDeltaInr, { showPlus: true }), '+₹10 L')
assert.equal(formatCompactInr(fy2122Rev.profitDeltaInr, { showPlus: true }), '−₹1.7 L')
assert.equal(formatCompactInr(0, { showPlus: true }), '₹0')
assert.equal(formatCompactInr(byFy('2023-24').revenueInr), '₹8.91 L')
assert.equal(formatCompactInr(byFy('2023-24').profitInr), '₹77,000')

// Verify rendered UI text from analysis contains explicit + sign for revision delta
const revFinding = analysis.findings.find((f) => f.id === 'revision-S1171')
assert.ok(revFinding?.summary.includes('+₹10 L revenue, −₹1.7 L profit'), `Unexpected summary: ${revFinding?.summary}`)
const revTimeline = analysis.timeline.find((t) => t.id === 'tl-rev-S1171')
assert.ok(revTimeline?.subtitle.includes('revenue +₹10 L, profit −₹1.7 L'), `Unexpected timeline subtitle: ${revTimeline?.subtitle}`)

console.log('ALL DATA VERIFICATION CHECKS PASSED ✓')
console.log({
  rawFilings: analysis.rawFilingCount,
  uniqueIds: analysis.uniqueFilingIdCount,
  currentDirectors: analysis.currentDirectors,
  fullYearCagrPct: Number(analysis.fullYearCagrPct?.toFixed(1)),
  findingsVerify: analysis.findings.filter((f) => f.category === 'verify').length,
  findingsHandled: analysis.findings.filter((f) => f.category === 'handled').length,
  findingsContext: analysis.findings.filter((f) => f.category === 'context').length,
})
