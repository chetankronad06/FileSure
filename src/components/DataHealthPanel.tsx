import { AlertTriangle, CheckCircle2, FileSearch, Sparkles } from 'lucide-react'
import type { CompanyAnalysis, DataFinding } from '../lib/types'

interface DataHealthPanelProps {
  analysis: CompanyAnalysis
  onJumpToFiling: (filingId: string) => void
}

function FindingCard({
  finding,
  onJumpToFiling,
}: {
  finding: DataFinding
  onJumpToFiling: (filingId: string) => void
}) {
  const borderClass =
    finding.category === 'verify'
      ? finding.severity === 'high'
        ? 'border-amber-200 bg-amber-50/40'
        : 'border-slate-200 bg-white'
      : 'border-slate-200/80 bg-white'

  return (
    <article className={`rounded-xl border p-4 transition-colors hover:border-slate-300 ${borderClass}`}>
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-[13px] font-semibold leading-snug text-slate-900">
          {finding.title}
        </h4>
        {finding.category === 'verify' && finding.severity === 'high' && (
          <span className="shrink-0 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-900 uppercase">
            Verify
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{finding.summary}</p>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">{finding.detail}</p>
      {finding.filingIds.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] text-slate-400">Source:</span>
          {finding.filingIds.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onJumpToFiling(id)}
              className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-medium text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-950"
            >
              {id}
            </button>
          ))}
        </div>
      )}
    </article>
  )
}

export function DataHealthPanel({ analysis, onJumpToFiling }: DataHealthPanelProps) {
  const verifyFindings = analysis.findings.filter((f) => f.category === 'verify')
  const handledFindings = analysis.findings.filter((f) => f.category === 'handled')
  const contextFindings = analysis.findings.filter((f) => f.category === 'context')

  return (
    <section id="data-health" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-950">
            Data Quality &amp; Transparency Checks
          </h2>
          <p className="text-xs text-slate-500 sm:text-[13px]">
            Issues are surfaced openly—original filings are never silently rewritten or guessed.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-500">
          <FileSearch className="h-3.5 w-3.5 text-slate-400" />
          Rule-based automated checks
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Needs Verification Column (wider, higher visual priority) */}
        <div className="space-y-3 lg:col-span-6">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-900 uppercase">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Needs verification ({verifyFindings.length})
          </div>
          <div className="space-y-2.5">
            {verifyFindings.map((f) => (
              <FindingCard key={f.id} finding={f} onJumpToFiling={onJumpToFiling} />
            ))}
          </div>
        </div>

        {/* Cleaned Automatically + Business Context */}
        <div className="space-y-5 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-800 uppercase">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Cleaned transparently for display ({handledFindings.length})
            </div>
            <div className="space-y-2.5">
              {handledFindings.map((f) => (
                <FindingCard key={f.id} finding={f} onJumpToFiling={onJumpToFiling} />
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <Sparkles className="h-4 w-4 text-slate-500" />
              Real business context — not errors ({contextFindings.length})
            </div>
            <div className="space-y-2.5">
              {contextFindings.map((f) => (
                <FindingCard key={f.id} finding={f} onJumpToFiling={onJumpToFiling} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
