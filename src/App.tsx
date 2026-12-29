import { useMemo, useState } from 'react'
import rawDataset from './data/filesure.json'
import { CorporateTimeline } from './components/CorporateTimeline'
import { DataHealthPanel } from './components/DataHealthPanel'
import { ExecutiveHeader } from './components/ExecutiveHeader'
import { FilingsLedger } from './components/FilingsLedger'
import { FinancialStory } from './components/FinancialStory'
import { analyzeCompany } from './lib/analyzeCompany'
import type { DisplayUnit, PreviewMode, RawDataset } from './lib/types'

export default function App() {
  const [displayUnit, setDisplayUnit] = useState<DisplayUnit>('crores')
  const [previewMode, setPreviewMode] = useState<PreviewMode>('as_filed')
  const [highlightedFilingId, setHighlightedFilingId] = useState<string | null>(null)
  const [highlightSeq, setHighlightSeq] = useState(0)

  const analysis = useMemo(() => analyzeCompany(rawDataset as RawDataset), [])

  const handleJumpToFiling = (filingId: string) => {
    setHighlightedFilingId(filingId)
    setHighlightSeq((s) => s + 1)
  }

  const handleJumpToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A]">
      <ExecutiveHeader
        analysis={analysis}
        displayUnit={displayUnit}
        onDisplayUnitChange={setDisplayUnit}
        previewMode={previewMode}
        onJumpToFiling={handleJumpToFiling}
        onJumpToSection={handleJumpToSection}
      />

      <main>
        <FinancialStory
          analysis={analysis}
          displayUnit={displayUnit}
          previewMode={previewMode}
          onPreviewModeChange={setPreviewMode}
          onJumpToFiling={handleJumpToFiling}
        />

        <DataHealthPanel
          analysis={analysis}
          onJumpToFiling={handleJumpToFiling}
        />

        <CorporateTimeline
          analysis={analysis}
          onJumpToFiling={handleJumpToFiling}
        />

        <FilingsLedger
          analysis={analysis}
          highlightedFilingId={highlightedFilingId}
          highlightSeq={highlightSeq}
        />
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            <strong className="font-semibold text-slate-800">FileSure Briefing</strong> ·{' '}
            {analysis.companyName}
          </p>
          <p className="text-[11.5px] text-slate-400">
            {analysis.note} Built for clarity, auditability, and zero silent data edits.
          </p>
        </div>
      </footer>
    </div>
  )
}
