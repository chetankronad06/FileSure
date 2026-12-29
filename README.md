# Tarangini Packaging Private Limited — FileSure Company Briefing

A responsive, editorial-style company briefing page that turns raw regulatory filings (`filesure.json`) into a clear **one-minute story** for a business owner—while keeping every original filing immutable and fully auditable.

## Quick Start

```bash
npm install
npm run dev        # Start local development server
npm run build      # Type-check and build production bundle
npm run preview    # Preview the production build locally
npm run verify:data  # Run rule-based data integrity & calculation assertions
```

## Tech Stack

- **React 19 + Vite + TypeScript** — fast builds with strict typing between raw and normalized layers
- **Tailwind CSS v4** — clean, responsive FileSure editorial layout with `tabular-nums` alignment
- **Recharts** — interactive composed Revenue & Profit chart, Net Margin % view, custom tooltips, and explicit gap rendering
- **lucide-react** — minimal iconography

## Architecture

```text
filesure.json              # Original source file (untouched)
src/
├── data/filesure.json     # Verbatim copy bundled for offline use (verified by hash)
├── lib/
│   ├── types.ts           # Strict raw vs. normalized TypeScript types
│   ├── format.ts          # en-IN currency, Lakhs/Crores, date, and FY formatting
│   ├── parseFilings.ts    # Date normalization, schema checks, canonical INR conversion
│   └── analyzeCompany.ts  # Dedupe, revision resolution, gap years, KPIs & anomaly rules
├── components/
│   ├── ExecutiveHeader.tsx   # Sticky nav + global unit toggle + 1-min story + KPI strip
│   ├── FinancialStory.tsx    # Revenue/Profit & Margin charts + FY 23–24 preview toggle + table
│   ├── DataHealthPanel.tsx   # Findings grouped: Needs verification / Cleaned / Real context
│   ├── CorporateTimeline.tsx # Chronological milestones + Board/Capital/Return coverage
│   ├── FilingsLedger.tsx     # Searchable, filterable raw audit trail (all 19 rows)
│   └── StatusBadge.tsx       # Consistent semantic status pills
└── App.tsx
scripts/
└── verify-data.ts         # Automated assertions covering every rule and calculation
```

## How Data Issues & Anomalies Are Handled (Zero Silent Edits)

Every calculation lives in `src/lib/` using **general rules** (no hardcoded filing IDs):

| Issue Found | Filing(s) | How It Is Handled |
| :--- | :--- | :--- |
| **Duplicate filing & mixed date format** | `S1081` (`29/10/2019` vs `2019-10-29`) | Exact duplicates merged in totals/charts; both original entries preserved in the Audit Ledger with normalized ISO date notes. |
| **Revised accounts** | `S1166` → `S1171` (FY 2021–22) | Uses latest revised filing (`S1171`: ₹4.13 Cr rev / ₹0.30 Cr profit) as primary; keeps `S1166` visible as `Superseded` with exact delta. |
| **Inconsistent monetary units** | `S1014` (`rupees`), `S1204` (`crores`), others (`lakhs`) | Converted once to canonical integer INR internally; dynamically formatted in **₹ Crores** (default) or **₹ Lakhs**. |
| **Missing financial year** | FY 2020–21 | Shown as an explicit blank/gap in charts and tables (`No accounts filed`)—never plotted as ₹0. |
| **Suspected unit mislabeling** | `S1239` (FY 2023–24) | Flagged because revenue drops/jumps >10× vs. adjacent years while net margin stays steady (8.64% vs. 8.46% / 9.10%). Shown **as filed** (`₹8.91 L / ₹0.77 L`) by default, with an opt-in **unverified preview** toggle (`if crores`). |
| **Impossible loan chronology** | `S1102` vs `S1190` | Paired by lender + amount; flagged because repayment (`2019-06-30`) precedes registration (`2020-01-20`) by 204 days. Pinned separately in the timeline as **Date conflict** rather than guessing a corrected date. |
| **Sparse annual returns** | 6 of 9 FYs missing | Clearly displayed as `Not reported` with a 9-year coverage bar (`3 / 9 FYs`). |
| **Real business context** | FY 2016–17, FY 2019–20 | Partial first year (264 days) noted alongside full-year CAGR benchmark (FY 2017–18 → FY 2024–25). FY 2019–20 profit swing (−₹22.6 L) and late filing (287 days after FY-end) surfaced as business context, not data errors. |

> **Note:** This project uses fictional sample data provided in `filesure.json` (`"This company and every figure are made up."`).
