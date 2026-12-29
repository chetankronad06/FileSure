import { Fragment, useEffect, useMemo, useState } from 'react'
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Search,
} from 'lucide-react'
import { formatDate, formatFy } from '../lib/format'
import type { CompanyAnalysis, LedgerEntry } from '../lib/types'
import { StatusBadge } from './StatusBadge'

type LedgerFilter = 'all' | 'accounts' | 'flagged' | 'excluded' | 'events'
type SortOrder = 'original' | 'newest' | 'oldest'

interface FilingsLedgerProps {
  analysis: CompanyAnalysis
  highlightedFilingId: string | null
  highlightSeq: number
}

const FLAG_BADGES = new Set(['check_unit', 'date_conflict', 'late_filing', 'non_iso_date'])

function isFlagged(entry: LedgerEntry): boolean {
  return entry.badges.some((b) => FLAG_BADGES.has(b.kind))
}

export function FilingsLedger({
  analysis,
  highlightedFilingId,
  highlightSeq,
}: FilingsLedgerProps) {
  const [filter, setFilter] = useState<LedgerFilter>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('original')
  const [query, setQuery] = useState('')
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set())
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [flashingIds, setFlashingIds] = useState<string | null>(null)

  // When parent jumps to a filing ID, reset filter so the row is guaranteed visible & expand it
  useEffect(() => {
    if (!highlightedFilingId) return
    setFilter('all')
    setQuery('')
    setFlashingIds(highlightedFilingId)

    const matching = analysis.ledger.filter((e) => e.parsed.id === highlightedFilingId)
    if (matching.length > 0) {
      setExpandedKeys((prev) => {
        const next = new Set(prev)
        matching.forEach((m) => next.add(m.key))
        return next
      })
    }

    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`filing-row-${highlightedFilingId}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }, 60)

    const clearFlash = window.setTimeout(() => setFlashingIds(null), 1900)
    return () => {
      window.clearTimeout(scrollTimer)
      window.clearTimeout(clearFlash)
    }
  }, [highlightedFilingId, highlightSeq, analysis.ledger])

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = analysis.ledger.filter((entry) => {
      if (filter === 'accounts' && entry.parsed.form !== 'Accounts') return false
      if (filter === 'flagged' && !isFlagged(entry)) return false
      if (filter === 'excluded' && entry.includedInTotals) return false
      if (
        filter === 'events' &&
        (entry.parsed.form === 'Accounts' || entry.parsed.form === 'Annual return')
      ) {
        return false
      }

      if (!q) return true
      const rawJson = JSON.stringify(entry.parsed.raw).toLowerCase()
      return (
        entry.parsed.id.toLowerCase().includes(q) ||
        entry.parsed.form.toLowerCase().includes(q) ||
        (entry.parsed.financialYear ?? '').toLowerCase().includes(q) ||
        rawJson.includes(q) ||
        (entry.auditNote ?? '').toLowerCase().includes(q)
      )
    })

    if (sortOrder === 'newest') {
      return [...list].sort((a, b) =>
        (b.parsed.isoDate ?? '').localeCompare(a.parsed.isoDate ?? ''),
      )
    }
    if (sortOrder === 'oldest') {
      return [...list].sort((a, b) =>
        (a.parsed.isoDate ?? '').localeCompare(b.parsed.isoDate ?? ''),
      )
    }
    return list
  }, [analysis.ledger, filter, sortOrder, query])

  const counts = useMemo(
    () => ({
      all: analysis.ledger.length,
      accounts: analysis.ledger.filter((e) => e.parsed.form === 'Accounts').length,
      flagged: analysis.ledger.filter(isFlagged).length,
      excluded: analysis.ledger.filter((e) => !e.includedInTotals).length,
      events: analysis.ledger.filter(
        (e) => e.parsed.form !== 'Accounts' && e.parsed.form !== 'Annual return',
      ).length,
    }),
    [analysis.ledger],
  )

  const toggleRow = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const copyRawJson = (entry: LedgerEntry) => {
    navigator.clipboard?.writeText(JSON.stringify(entry.parsed.raw, null, 2))
    setCopiedKey(entry.key)
    window.setTimeout(() => setCopiedKey(null), 1500)
  }

  return (
    <section id="ledger" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-6 pb-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-950">
                Source Filings Audit Ledger
              </h2>
              <p className="text-xs text-slate-500 sm:text-[13px]">
                Every raw record from <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11.5px] text-slate-700">filesure.json</code> preserved verbatim. Click any row to compare raw vs. normalized fields.
              </p>
            </div>
            <span className="text-[11.5px] font-medium text-slate-500 tabular-nums">
              Showing {filteredEntries.length} of {analysis.rawFilingCount} raw records
            </span>
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${counts.all})` },
                  { id: 'accounts', label: `Accounts (${counts.accounts})` },
                  { id: 'flagged', label: `Flagged (${counts.flagged})` },
                  { id: 'excluded', label: `Excluded (${counts.excluded})` },
                  { id: 'events', label: `Corporate events (${counts.events})` },
                ] as Array<{ id: LedgerFilter; label: string }>
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    filter === chip.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-56 sm:flex-none">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ID, form, FY…"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  setSortOrder((prev) =>
                    prev === 'original' ? 'newest' : prev === 'newest' ? 'oldest' : 'original',
                  )
                }
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900"
                title="Cycle sort order"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                {sortOrder === 'original'
                  ? 'Raw order'
                  : sortOrder === 'newest'
                    ? 'Newest first'
                    : 'Oldest first'}
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="w-8 py-2.5 pl-4" aria-label="Expand" />
                <th className="px-3 py-2.5">ID</th>
                <th className="px-3 py-2.5">Form</th>
                <th className="px-3 py-2.5">Filed Date</th>
                <th className="px-3 py-2.5">FY</th>
                <th className="px-3 py-2.5">Normalized Summary</th>
                <th className="py-2.5 pr-5 pl-3 sm:pr-6">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    No filings match your filter.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('all')
                        setQuery('')
                      }}
                      className="cursor-pointer font-medium text-slate-900 underline"
                    >
                      Reset filters
                    </button>
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const isOpen = expandedKeys.has(entry.key)
                  const isFlashing = flashingIds === entry.parsed.id
                  const isFirstOfId =
                    analysis.ledger.find((e) => e.parsed.id === entry.parsed.id)?.key === entry.key

                  return (
                    <Fragment key={entry.key}>
                      <tr
                        id={isFirstOfId ? `filing-row-${entry.parsed.id}` : undefined}
                        onClick={() => toggleRow(entry.key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            toggleRow(entry.key)
                          }
                        }}
                        tabIndex={0}
                        aria-expanded={isOpen}
                        className={`cursor-pointer transition-colors hover:bg-slate-50/90 focus-visible:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400 ${
                          !entry.includedInTotals ? 'bg-slate-50/50 text-slate-500' : 'text-slate-800'
                        } ${isFlashing ? 'row-flash' : ''}`}
                      >
                        <td className="py-2.5 pl-4 text-slate-400">
                          <button
                            type="button"
                            tabIndex={-1}
                            aria-label={
                              isOpen
                                ? `Collapse details for ${entry.parsed.id}`
                                : `Expand details for ${entry.parsed.id}`
                            }
                            aria-expanded={isOpen}
                            className="flex h-5 w-5 items-center justify-center rounded text-slate-400"
                          >
                            {isOpen ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11.5px] font-semibold text-slate-900">
                          {entry.parsed.id}
                        </td>
                        <td className="px-3 py-2.5 font-medium">{entry.parsed.form}</td>
                        <td className="px-3 py-2.5 tabular-nums">
                          <span>{formatDate(entry.parsed.isoDate)}</span>
                          {entry.parsed.dateWasNonIso && (
                            <span className="ml-1.5 text-[10.5px] text-violet-700">
                              (raw: {entry.parsed.raw.filed})
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 tabular-nums">
                          {entry.linkedFy ? formatFy(entry.linkedFy) : '—'}
                        </td>
                        <td
                          className={`px-3 py-2.5 tabular-nums ${
                            !entry.includedInTotals ? 'line-through decoration-slate-300' : ''
                          }`}
                        >
                          {entry.normalizedDisplay}
                        </td>
                        <td className="py-2.5 pr-5 pl-3 sm:pr-6">
                          <div className="flex flex-wrap gap-1">
                            {entry.badges.map((b, idx) => (
                              <StatusBadge key={`${b.kind}-${idx}`} kind={b.kind} label={b.label} />
                            ))}
                          </div>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={7} className="px-5 py-4 sm:px-8">
                            <div className="grid gap-4 md:grid-cols-2">
                              <div className="space-y-2 text-xs">
                                <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                                  Raw vs. Normalized
                                </div>
                                <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5">
                                  <div>
                                    <span className="font-medium text-slate-500">Raw value: </span>
                                    <span className="text-slate-900">{entry.rawDisplay}</span>
                                  </div>
                                  <div>
                                    <span className="font-medium text-slate-500">Normalized: </span>
                                    <span className="text-slate-900">{entry.normalizedDisplay}</span>
                                  </div>
                                  <div>
                                    <span className="font-medium text-slate-500">
                                      Counted in totals:{' '}
                                    </span>
                                    <span
                                      className={
                                        entry.includedInTotals
                                          ? 'font-medium text-emerald-700'
                                          : 'font-medium text-slate-600'
                                      }
                                    >
                                      {entry.includedInTotals ? 'Yes' : 'No (preserved for audit)'}
                                    </span>
                                  </div>
                                  {entry.auditNote && (
                                    <div className="mt-2 rounded border border-amber-200/80 bg-amber-50/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-950">
                                      {entry.auditNote}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                                    Original JSON Record (Row #{entry.rawIndex + 1})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      copyRawJson(entry)
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900"
                                  >
                                    {copiedKey === entry.key ? (
                                      <>
                                        <Check className="h-3 w-3 text-emerald-600" />
                                        Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" />
                                        Copy JSON
                                      </>
                                    )}
                                  </button>
                                </div>
                                <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-[#0F172A] p-3 font-mono text-[11px] leading-relaxed text-slate-100">
                                  {JSON.stringify(entry.parsed.raw, null, 2)}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Audit Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[11.5px] text-slate-500 sm:px-6">
          <span>
            {analysis.rawFilingCount} raw records · {analysis.uniqueFilingIdCount} unique IDs ·{' '}
            {analysis.duplicateCount} duplicate merged · {analysis.revisionCount} superseded revision
          </span>
          <span className="font-medium text-slate-600">Original dataset remains unmodified</span>
        </div>
      </div>
    </section>
  )
}
