import type { WatchGlossaryEntry } from "../../../packages/shared/src/watchGlossary.ts"
import type { SyncBundle } from "./sync-types.ts"

export type Locale = "id" | "en"

const STUDY_SLUG_MAP: Record<string, string> = {
  "docs/research/rq01a_fx_long_history_pit_study_2026-12-03.md": "rq01a-fx-long-history",
  "docs/research/rq02_rq03_pit_study_2026-12-02.md": "rq02-rq03-metals-crypto",
  "docs/research/rq04_ym1_pit_study_2026-12-03.md": "rq04-ym1-cyclical",
  "docs/research/rq05_hmm_pit_study_2026-12-02.md": "rq05-hmm-regime",
}

const PILLAR_FORMULAS: Record<string, { weight: string; latex: string; series: string }> = {
  A: {
    weight: "20%",
    latex: "z_A = 0.45\\cdot\\bigl(-z((r_{\\text{DFF}} - \\pi_{1Y}^{e}) - r^*_{\\text{HLW}}, 1260d)\\bigr) + 0.35\\cdot\\bigl(-z(\\Delta_{60d}\\text{DGS2}, 1260d)\\bigr) + 0.20\\cdot z(\\text{T10Y3M}, 1260d)",
    series: "`FRED:DFF`, `CLEVE:EXPINF_1Y`, `NYFED:HLW_RSTAR`, `FRED:DGS2`, `FRED:T10Y3M`",
  },
  B: {
    weight: "20%",
    latex: "z_B = 0.40\\cdot\\bigl(-z(\\Delta_{60d}\\text{DFII10}, 1260d)\\bigr) + 0.30\\cdot\\bigl(-z(\\text{DFII10}, 1260d)\\bigr) + 0.30\\cdot\\bigl(-z(\\Delta_{60d}\\text{ACMTP10}, 1260d)\\bigr)",
    series: "`FRED:DFII10`, `NYFED:ACMTP10`",
  },
  C: {
    weight: "15%",
    latex: "z_C = 0.40\\cdot\\bigl(-z(|\\text{CorePCE}_{\\text{YoY}} - 2\\%|, 60m)\\bigr) + 0.35\\cdot\\bigl(-z(|\\text{MCT} - 2\\%|, 60m)\\bigr) + 0.25\\cdot\\bigl(-z(|\\text{DallasTrim} - 2\\%|, 60m)\\bigr)",
    series: "`FRED:PCEPILFE`, `NYFED:MCT`, `FRED:DALLAS_TRIM_12M`, `FRED:CPIAUCSL`",
  },
  D: {
    weight: "15%",
    latex: "z_D = 0.45\\cdot z(\\text{CFNAI-MA3}, 60m) + 0.20\\cdot\\bigl(-z(\\text{Sahm}, 60m)\\bigr) + 0.20\\cdot\\bigl(-z(\\text{ICSA}, 260w)\\bigr) + 0.15\\cdot\\bigl(-z(\\text{CCSA}, 260w)\\bigr)",
    series: "`FRED:CFNAIMA3`, `FRED:SAHMREALTIME`, `FRED:ICSA`, `FRED:CCSA`",
  },
  E: {
    weight: "15%",
    latex: "z_E = 0.60\\cdot z\\bigl(\\Delta_{13w}(\\text{WALCL} - \\text{TGA} - 1000\\cdot\\text{RRP}), 260w\\bigr) + 0.40\\cdot z(\\Delta_{13w}\\text{WRESBAL}, 260w)",
    series: "`FRED:WALCL`, `FISCAL:TGA_DAILY`, `FRED:RRPONTSYD`, `FRED:WRESBAL`",
  },
  F: {
    weight: "15%",
    latex: "z_F = 0.45\\cdot\\bigl(-z(\\text{ANFCI}, 520w)\\bigr) + 0.35\\cdot\\bigl(-z(\\text{CMDI}, 520w)\\bigr) + 0.20\\cdot\\bigl(-z(\\text{VIX}/\\text{VXV}, 1260d)\\bigr)",
    series: "`FRED:ANFCI`, `EODHD:CMDI`, `FRED:VIXCLS`, `FRED:VXVCLS`",
  },
}

const IMPACT_ASSET_MATRIX = [
  { symbol: "XAUUSD", group: "METALS", name: "Gold Spot", drivers: "real_yield (20), broad_usd (18), fed_liquidity (15), fed_ebp guard (+16 at ≥0.50), geo_risk (12), move_vol, gvz_vol, china_fx_cny, copper_gold_ratio, cvol_skew (GCVL), cme_options_pcr (OG), pboc_gold_flow, cot_pos, cme_flow (GC), etf_flow (GOLD), news_sentiment + RQ-02 Metals Overlay" },
  { symbol: "XAGUSD", group: "METALS", name: "Silver Spot", drivers: "real_yield (20), broad_usd (18), fed_liquidity (15), cvol_skew (SIVL), cme_options_pcr (SO), cot_pos, cme_flow (SI), etf_flow (SILVER), news_sentiment + RQ-02 Metals Overlay" },
  { symbol: "HG1", group: "METALS", name: "Copper Futures", drivers: "broad_usd (18), fed_liquidity (15), macro_regime (18), china_fx_cny, copper_gold_ratio, cvol_skew (HGVL), cme_options_pcr (HXE), cot_pos, cme_flow (HG), news_sentiment" },
  { symbol: "CL1", group: "ENERGY", name: "WTI Crude Oil", drivers: "broad_usd (24), macro_regime (18), geo_risk (12), ovx_vol, cvol_skew (CLVL), cot_pos, cme_flow (CL), news_sentiment" },
  { symbol: "BZ1", group: "ENERGY", name: "Brent Crude Oil", drivers: "broad_usd (24), macro_regime (18), geo_risk (12), ovx_vol, news_sentiment" },
  { symbol: "NQ1", group: "INDICES", name: "Nasdaq 100", drivers: "real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term (contango +10 / backwardation vol alert), fed_ebp guard (−18 at ≥0.50), vxn_ratio (16), cboe_skew (8), move_vol, equity_breadth, economic_surprise, cnn_fg (12), earnings_event_risk, cme_options_pcr (NQ, 14), cot_pos, cme_flow (NQ), finra_short (QQQ), news_sentiment" },
  { symbol: "ES1", group: "INDICES", name: "S&P 500", drivers: "real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term (contango +10 / backwardation vol alert), fed_ebp guard (−18 at ≥0.50), cboe_skew (8), move_vol, equity_breadth, economic_surprise, cnn_fg (12), earnings_event_risk, cme_options_pcr (ES, 14), cot_pos, cme_flow (ES), finra_short (SPY), news_sentiment" },
  { symbol: "YM1", group: "INDICES", name: "Dow Jones 30", drivers: "RQ-04 V3 Cyclical+Parity: real_yield (20), broad_usd (18), fed_liquidity (15), credit_oas (12), vix_term, fed_ebp guard (−18), fed_fcig (14), copper_gold_ratio (12), yield_curve_2s10s_impulse (12), move_vol (12), cboe_skew (8), equity_breadth, cme_flow (YM), finra_short (DIA), news_sentiment" },
  { symbol: "DXY", group: "FX", name: "US Dollar Index", drivers: "RQ-01a D7: dxy_yield_diff_2y_basket (24, ICE 0.693 DE / 0.164 JP / 0.143 UK), yield_curve_2s10s_impulse (14), xccy_basis, economic_surprise, cot_pos, news_sentiment (real_yield dropped)" },
  { symbol: "EURUSD", group: "FX", name: "Euro / US Dollar", drivers: "broad_usd (18), yield_diff_2y_eurusd (24), rate_diff_eur (6), xccy_basis (14), economic_surprise (inv), cvol_skew (EUVL), cot_pos, news_sentiment" },
  { symbol: "GBPUSD", group: "FX", name: "British Pound / USD", drivers: "RQ-01a G6: broad_usd (18), yield_diff_2y_gbpusd (24), copper_gold_ratio (14), cvol_skew (GBVL), cot_pos, news_sentiment (rate_diff_gbp dropped)" },
  { symbol: "USDJPY", group: "FX", name: "US Dollar / Yen", drivers: "real_yield (20, inv), broad_usd (18, inv), yield_diff_2y_usdjpy (24), rate_diff_jpy (8), move_vol (16), cvol_skew (JPVL inverted), cot_pos, news_sentiment" },
  { symbol: "BTCUSD", group: "CRYPTO", name: "Bitcoin", drivers: "g4_liquidity (20), fed_liquidity (15), fed_fcig 3M impulse (14), credit_oas (12), fed_ebp guard (−12 at ≥0.50), broad_usd (18), etf_flow (BTC, 16), cme_options_pcr (BTC), cme_flow (BTC), cot_pos, news_sentiment + RQ-03 Crypto Risk Layer" },
  { symbol: "ETHUSD", group: "CRYPTO", name: "Ethereum", drivers: "g4_liquidity (20), fed_liquidity (15), fed_fcig 3M impulse (14), credit_oas (12), fed_ebp guard (−12 at ≥0.50), broad_usd (18), etf_flow (ETH, 16), cot_pos, news_sentiment + RQ-03 Crypto Risk Layer" },
]

function fm(fields: Record<string, unknown>): string {
  const lines: string[] = ["---"]
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) {
      continue
    }
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      lines.push(`${key}:`)
      for (const [subKey, subVal] of Object.entries(value as Record<string, unknown>)) {
        if (subVal !== undefined) {
          lines.push(`  ${subKey}: ${JSON.stringify(subVal)}`)
        }
      }
    } else if (Array.isArray(value)) {
      lines.push(`${key}:`)
      for (const item of value) {
        if (typeof item === "object" && item !== null) {
          const entries = Object.entries(item as Record<string, unknown>)
          entries.forEach(([k, v], idx) => {
            const prefix = idx === 0 ? "  - " : "    "
            lines.push(`${prefix}${k}: ${JSON.stringify(v)}`)
          })
        } else {
          lines.push(`  - ${JSON.stringify(item)}`)
        }
      }
    } else {
      lines.push(`${key}: ${JSON.stringify(value)}`)
    }
  }
  lines.push("---", "")
  return lines.join("\n")
}

function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return "—"
  }
  return String(value).replaceAll("|", "\\|").replaceAll("\n", " ")
}

function fmtSigned(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—"
  }
  const fixed = value.toFixed(digits)
  return value >= 0 ? `+${fixed}` : fixed
}

function prefix(lang: Locale): string {
  return lang === "id" ? "/id" : ""
}

export function buildHomePage(bundle: SyncBundle, lang: Locale, glossaryCount: number): string {
  const p = prefix(lang)
  const isEn = lang === "en"
  const span = bundle.calibration.protocol.db_span
  const pit = bundle.calibration.protocol.pit_coverage
  const title = isEn ? "ΦARK RESEARCH" : "ΦARK RESEARCH"
  const tagline = isEn
    ? "Transparent EOD-first quantitative documentation, active formulas, strict point-in-time backtests (1973–2026), and complete institutional glossary for ΦARK WATCH."
    : "Dokumentasi kuantitatif Glass-Box EOD-first, formula model aktif, bukti backtest point-in-time (1973–2026), dan glosarium institusional lengkap untuk ΦARK WATCH."

  const frontmatter = [
    "---",
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(tagline)}`,
    "template: splash",
    "hero:",
    `  tagline: ${JSON.stringify(tagline)}`,
    "  actions:",
    "    - text: " + JSON.stringify(isEn ? "Read Glass-Box Philosophy" : "Baca Filosofi Glass-Box"),
    `      link: ${JSON.stringify(`${p}/start-here/glass-box/`)}`,
    "      icon: right-arrow",
    "    - text: " + JSON.stringify(isEn ? "Open ΦARK WATCH Terminal" : "Buka Terminal ΦARK WATCH"),
    `      link: "https://watch.srikresna.tech"`,
    "      variant: minimal",
    "      icon: external",
    "---",
    "",
  ].join("\n")

  const cards = isEn
    ? [
        {
          title: "1. Start Here",
          href: `${p}/start-here/glass-box/`,
          body: "Glass-Box architecture, Layer 1 vs Layer 2 separation, probabilistic boundaries, and the complete zero-to-one educational curriculum.",
        },
        {
          title: "2. Active Models & Formulas",
          href: `${p}/models/master-compass/`,
          body: "Master Compass v2 (Pillars A–F), Dalio Quadrant v2, 14-Asset IMPACT matrix with I-075/RQ-01a/RQ-04 calibration, Daily Pulse (Layer 1B), and Exact Shapley R² (Layer 2B).",
        },
        {
          title: "3. Empirical Evidence & PIT Backtests",
          href: `${p}/backtest/results/`,
          body: `${span.start_date} to ${span.end_date} (${span.long_business_days.toLocaleString("en-US")} business days), ${pit.first_print_count.toLocaleString("en-US")} ALFRED first-print vintages, Newey-West HAC, block bootstrap, BH-FDR, and studies RQ-01a through RQ-05.`,
        },
        {
          title: `4. Complete Glossary (${glossaryCount} Terms)`,
          href: `${p}/glossary/`,
          body: "Synchronized directly from @phark/shared with individual deep-link routes for every metric, pillar, institutional flow signal, and lineage level.",
        },
        {
          title: "5. Governance & Data Catalog",
          href: `${p}/governance/decisions/`,
          body: "Active decisions (I-*/D-*), superseded archive, Tier 0–2 source hierarchy, publication release lags, known operational traps, and open research queue.",
        },
      ]
    : [
        {
          title: "1. Mulai Dari Sini (Umum)",
          href: `${p}/start-here/glass-box/`,
          body: "Filosofi Glass-Box, pemisahan Lapis 1 & Lapis 2, batas probabilistik sistem, dan panduan belajar makro dari nol (Blok A–I).",
        },
        {
          title: "2. Model & Formula Aktif",
          href: `${p}/models/master-compass/`,
          body: "Kompas Utama v2 (Pilar A–F), Kuadran Dalio v2, Matriks 14 Aset IMPACT beserta changelog I-075/RQ-01a/RQ-04, Lapis 1B Daily Pulse, dan Lapis 2B Exact Shapley R².",
        },
        {
          title: "3. Bukti Empiris & Backtest PIT",
          href: `${p}/backtest/results/`,
          body: `Rentang ${span.start_date} s.d. ${span.end_date} (${span.long_business_days.toLocaleString("en-US")} hari bursa), ${pit.first_print_count.toLocaleString("en-US")} observasi first-print ALFRED, Newey-West HAC, block bootstrap, BH-FDR, dan studi RQ-01a hingga RQ-05.`,
        },
        {
          title: `4. Glosarium Lengkap (${glossaryCount} Istilah)`,
          href: `${p}/glossary/`,
          body: "Disinkronkan langsung dari @phark/shared dengan tautan langsung per istilah untuk seluruh metrik, pilar, aliran institusional, dan audit lineage.",
        },
        {
          title: "5. Tata Kelola & Katalog Data",
          href: `${p}/governance/decisions/`,
          body: "Keputusan aktif (I-*/D-*), arsip superseded, hierarki sumber Tier 0–2, jeda publikasi (PUBLICATION_LAG_DAYS), jebakan data, dan antrean riset terbuka.",
        },
      ]

  const cardGrid = cards
    .map(
      (c) =>
        `  <LinkCard title=${JSON.stringify(c.title)} description=${JSON.stringify(c.body)} href=${JSON.stringify(c.href)} />`
    )
    .join("\n")

  return [
    frontmatter,
    `import { CardGrid, LinkCard } from "@astrojs/starlight/components"`,
    "",
    `<CardGrid>`,
    cardGrid,
    `</CardGrid>`,
    "",
  ].join("\n")
}

export function buildGlassBoxPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const arch = bundle.decisions.architecture
  const p = prefix(lang)

  const header = fm({
    title: isEn ? "Glass-Box Philosophy & System Architecture" : "Filosofi Glass-Box & Arsitektur Sistem",
    description: isEn
      ? "EOD-first Glass-Box architecture, four analytical layers, and probabilistic boundaries of ΦARK WATCH."
      : "Arsitektur Glass-Box berorientasi EOD-first, pemisahan empat lapis analitik, dan batas probabilistik ΦARK WATCH.",
  })

  const layerSections = arch.layers
    .map((layer) => {
      const title = isEn ? layer.title_en : layer.title_id
      const role = isEn ? layer.role_en : layer.role_id
      const formula = isEn ? (layer.formula_summary_en ?? layer.formula_summary) : layer.formula_summary
      const rationale = isEn ? layer.rationale_en : layer.rationale_id
      const boundary = isEn ? layer.boundary_note_en : layer.boundary_note_id
      const refs = layer.references.map((r) => `- ${r}`).join("\n")
      return [
        `### ${title}`,
        "",
        `**${isEn ? "Analytical Role" : "Peran Analitik"}:** ${role}`,
        "",
        "```text",
        formula,
        "```",
        "",
        `**${isEn ? "Design Rationale" : "Rasional Desain"}:** ${rationale}`,
        "",
        `:::caution[${isEn ? "Empirical Boundary" : "Batas Empiris"}]`,
        boundary,
        ":::",
        "",
        `**${isEn ? "References" : "Referensi"}:**`,
        refs,
      ].join("\n")
    })
    .join("\n\n")

  const mermaidDiagram = [
    "```mermaid",
    "flowchart LR",
    '  T0["Tier-0 Official Feeds<br/>Fed, NY Fed, FRED/ALFRED,<br/>ECB, BoE, BoJ, BIS, CFTC, FINRA, OFR"] --> DB["SQLite Analytical Store<br/>raw_observations (append-only)<br/>instrument_prices_clean"]',
    '  T1["Tier-1 Cross-Val & Failover<br/>EODHD, FMP"] --> DB',
    '  T2["Tier-2 Degradable Secondary<br/>CME, Farside, Yahoo, CNN"] --> DB',
    '  DB --> L1["Lapis 1: Kompas Utama v2<br/>Pillars A-F + Dalio v2"]',
    '  DB --> L1B["Lapis 1B: Daily Pulse<br/>JK Shock + OFR/Repo Plumbing"]',
    '  DB --> L2["Lapis 2: IMPACT 14 Assets<br/>20D Calibrated Context"]',
    '  DB --> L2B["Lapis 2B: Shapley R2 D=0<br/>+ Fast Daily Bias 1-5D"]',
    '  L1 --> PG["PostgreSQL Snapshots"]',
    '  L1B --> PG',
    '  L2 --> PG',
    '  L2B --> PG',
    '  PG --> UI["watch.srikresna.tech<br/>Interactive Terminal"]',
    '  DB -. "Strict PIT Backtest<br/>1973-2026" .-> WIKI["research.srikresna.tech<br/>Zero-Drift Research Wiki"]',
    "```",
  ].join("\n")

  return [
    header,
    isEn ? arch.philosophy_en : arch.philosophy_id,
    "",
    `:::note[${isEn ? "Probabilistic Boundary" : "Batas Probabilistik"}]`,
    isEn ? arch.probabilistic_boundary_en : arch.probabilistic_boundary_id,
    ":::",
    "",
    `## ${isEn ? "End-to-End Architecture Flow" : "Alur Arsitektur End-to-End"}`,
    "",
    mermaidDiagram,
    "",
    `## ${isEn ? "Four Strictly Separated Analytical Layers" : "Empat Lapis Analitik yang Dipisahkan Secara Ketat"}`,
    "",
    layerSections,
    "",
    `## ${isEn ? "Next Reading Paths" : "Langkah Baca Berikutnya"}`,
    "",
    isEn
      ? `- [Master Compass v2 & Dalio Quadrant](${p}/models/master-compass/) — Pillar A–F equations and weights\n- [14-Asset IMPACT Matrix & I-075](${p}/models/impact-matrix/) — Asset-specific scoring and risk overlays\n- [Empirical PIT Results (1973–2026)](${p}/backtest/results/) — Verified Sharpe, IC, HAC, and BH-FDR evidence\n- [Complete Glossary](${p}/glossary/) — Definitions for all 62 system terms`
      : `- [Kompas Utama v2 & Kuadran Dalio](${p}/models/master-compass/) — Rumus dan bobot Pilar A–F\n- [Matriks 14 Aset IMPACT & I-075](${p}/models/impact-matrix/) — Skor per aset dan layer risiko\n- [Hasil Empiris PIT (1973–2026)](${p}/backtest/results/) — Bukti Sharpe, IC, HAC, dan BH-FDR\n- [Panduan Belajar Dari Nol](/start-here/explained/00-overview/) — Kurikulum dasar Blok A–I\n- [Glosarium Lengkap](${p}/glossary/) — Definisi lengkap 62 istilah sistem`,
    "",
  ].join("\n")
}

export function buildMasterCompassPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const pillars = bundle.decisions.pillar_catalog

  const header = fm({
    title: isEn ? "Master Compass v2 & Dalio Quadrant v2" : "Kompas Utama v2 & Kuadran Dalio v2",
    description: isEn
      ? "Active formulas, weights, winsorization bounds, and academic references for Pillars A–F and the 4-quadrant Growth × Inflation matrix."
      : "Formula aktif, bobot, batas winsorization, dan referensi akademik untuk Pilar A–F serta matriks 4 kuadran Pertumbuhan × Inflasi.",
  })

  const pillarBlocks = ["A", "B", "C", "D", "E", "F"]
    .map((key) => {
      const spec = pillars[key]
      const formula = PILLAR_FORMULAS[key]
      if (!spec || !formula) {
        return ""
      }
      const title = isEn ? spec.name_en : spec.name_id
      const rationale = isEn ? spec.rationale_en : spec.rationale_id
      const refs = spec.references.map((r) => `- ${r}`).join("\n")
      return [
        `### ${isEn ? "Pillar" : "Pilar"} ${key} (${formula.weight}) — ${title}`,
        "",
        "$$",
        formula.latex,
        "$$",
        "",
        `**${isEn ? "Primary Series" : "Seri Utama"}:** ${formula.series}`,
        "",
        `**${isEn ? "Glossary Reference" : "Referensi Glosarium"}:** [\`${spec.glossary_key}\`](${p}/glossary/${spec.glossary_key}/)`,
        "",
        rationale,
        "",
        `**${isEn ? "References" : "Referensi"}:**`,
        refs,
      ].join("\n")
    })
    .join("\n\n")

  const dalioMermaid = [
    "```mermaid",
    "flowchart TD",
    '  X["Axis X: Pillar D (CFNAI-MA3 + Sahm + Claims)"] --> Q1["GOLDILOCKS<br/>X >= 0, Y < 0<br/>Equities, Crypto, Duration"]',
    '  X --> Q2["REFLATION<br/>X >= 0, Y >= 0<br/>Commodities, Cyclicals, USD"]',
    '  X --> Q3["STAGFLATION<br/>X < 0, Y >= 0<br/>Defensive Cash, Gold, Energy"]',
    '  X --> Q4["DEFLATION<br/>X < 0, Y < 0<br/>Sovereign Duration, Gold (Top Quadrant)"]',
    '  Y["Axis Y: Signed heat_z (Core PCE, MCT, Dallas Trim vs 2%)"] --> Q1',
    '  Y --> Q2',
    '  Y --> Q3',
    '  Y --> Q4',
    "```",
  ].join("\n")

  return [
    header,
    `## ${isEn ? "Composite Regime Score Equation" : "Persamaan Skor Rezim Komposit"}`,
    "",
    isEn
      ? "Master Compass v2 aggregates six orthogonal macro pillars into a bounded composite score from `−2.0` (restrictive / stress) to `+2.0` (accommodative / expansionary). Every sub-factor z-score is winsorized at `±3σ` before weighted aggregation so a single extreme observation cannot hijack the regime reading."
      : "Kompas Utama v2 mengagregasi enam pilar makro ortogonal ke satu skor komposit pada rentang `−2,0` (restriktif / stres) hingga `+2,0` (akomodatif / ekspansif). Setiap sub-faktor z-score di-winsorize pada batas `±3σ` sebelum pembobotan agar satu observasi ekstrem tidak mendominasi skor rezim.",
    "",
    "$$",
    "\\text{Regime Score} = \\operatorname{clip}\\!\\left(\\frac{\\sum_{k \\in \\{A..F\\}} W_k \\cdot z_k}{\\sum_{k \\in \\{A..F\\}} W_k},\\; -2,\\; +2\\right), \\qquad z_i^{\\text{clip}} = \\operatorname{clip}(z_i, -3, +3)",
    "$$",
    "",
    `| ${isEn ? "Regime Band" : "Zona Skor"} | ${isEn ? "Label" : "Label"} | ${isEn ? "Interpretation" : "Interpretasi"} |`,
    "|---|---|---|",
    `| \`score > +0.30\` | **RISK-ON** | ${isEn ? "Accommodative macro backdrop supporting cyclical risk exposure" : "Latar makro akomodatif yang menopang eksposur aset risiko siklikal"} |`,
    `| \`−0.30 ≤ score ≤ +0.30\` | **NEUTRAL / TRANSITION** | ${isEn ? "Mixed pillar alignment; avoid directional extrapolation from broad score alone" : "Pilar saling berlawanan atau zona transisi; hindari ekstrapolasi arah dari skor agregat saja"} |`,
    `| \`score < −0.30\` | **RISK-OFF** | ${isEn ? "Restrictive policy, liquidity contraction, or elevated credit stress" : "Kebijakan restriktif, kontraksi likuiditas, atau stres kredit meningkat"} |`,
    "",
    `:::caution[${isEn ? "Empirical Boundary: Do Not Apply Linearly to XAUUSD" : "Batas Empiris: Jangan Terapkan Linear ke XAUUSD"}]`,
    isEn ? bundle.calibration.kompas_utama.xauusd_warning_en : bundle.calibration.kompas_utama.xauusd_warning_id,
    ":::",
    "",
    `## ${isEn ? "Pillars A–F Specification" : "Spesifikasi Pilar A–F"}`,
    "",
    pillarBlocks,
    "",
    `## ${isEn ? "Dalio Quadrant v2 (Growth × Signed Inflation Heat)" : "Kuadran Dalio v2 (Pertumbuhan × Panas Inflasi Bertanda)"}`,
    "",
    isEn
      ? "Pillar C's stability score penalizes absolute deviation `|π − 2%|` because both overheating and deflation destabilize risk assets. The Dalio Quadrant Y-axis explicitly separates sign via `heat_z` (`+` above 2% mandate, `−` below 2% mandate) crossed against Pillar D real growth."
      : "Skor stabilitas Pilar C memberi penalti pada deviasi absolut `|π − 2%|` karena baik inflasi panas maupun deflasi mengganggu stabilitas aset risiko. Sumbu Y Kuadran Dalio memisahkan tanda secara eksplisit melalui `heat_z` (`+` di atas mandat 2%, `−` di bawah mandat 2%) yang disilangkan dengan sumbu X pertumbuhan riil Pilar D.",
    "",
    "$$",
    "X = z_D, \\qquad Y = \\text{heat\\_z} = 0.40\\cdot z(\\text{CorePCE} - 2\\%) + 0.35\\cdot z(\\text{MCT} - 2\\%) + 0.25\\cdot z(\\text{DallasTrim} - 2\\%)",
    "$$",
    "",
    dalioMermaid,
    "",
    isEn
      ? `See full 1973–2026 empirical quadrant returns on [PIT Backtest Results](${p}/backtest/results/).`
      : `Lihat statistik return historis 1973–2026 tiap kuadran pada halaman [Hasil Backtest PIT](${p}/backtest/results/).`,
    "",
  ].join("\n")
}

export function buildImpactMatrixPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const drivers = bundle.decisions.driver_catalog
  const changelog = bundle.decisions.i075_changelog

  const header = fm({
    title: isEn ? "14-Asset IMPACT Matrix & Calibration Changelog" : "Matriks 14 Aset IMPACT & Changelog Kalibrasi",
    description: isEn
      ? "Cross-asset IMPACT scoring equation, 14-symbol driver coverage, RQ-02/RQ-03 risk overlays, driver catalog, and I-075 calibration changelog."
      : "Persamaan skor konteks IMPACT lintas kelas aset, matriks 14 instrumen, layer risiko RQ-02/RQ-03, katalog driver, dan changelog kalibrasi I-075.",
  })

  const assetRows = IMPACT_ASSET_MATRIX.map(
    (a) => `| **${a.symbol}** | ${a.group} | ${a.name} | ${cell(a.drivers)} |`
  ).join("\n")

  const driverRows = Object.entries(drivers)
    .map(([id, d]) => {
      const label = isEn ? d.label_en : d.label_id
      const rule = isEn ? d.rule_en : d.rule_id
      return `| \`${id}\` | ${cell(label)} | \`${d.driver_type}\` | \`${d.evidence_status}\` | ${cell(rule)} |`
    })
    .join("\n")

  const changeRows = changelog.changes
    .map((c) => {
      const scope = isEn ? (c.scope_en ?? c.scope) : c.scope
      const before = isEn ? (c.before_en ?? c.before) : c.before
      const after = isEn ? (c.after_en ?? c.after) : c.after
      const reason = isEn ? c.reason_en : c.reason_id
      return `| \`${c.action}\` | \`${c.driver_id}\` | ${cell(scope)} | ${cell(before)} | ${cell(after)} | ${cell(reason)} |`
    })
    .join("\n")

  return [
    header,
    `## ${isEn ? "IMPACT Context Score Equation" : "Persamaan Skor Konteks IMPACT"}`,
    "",
    isEn
      ? "Layer 2 aggregates asset-specific macro, institutional flow, and sentiment drivers into a normalized score on `−100` to `+100`. Asymmetric tail-risk guards (`fed_ebp`, `vix_term` backwardation) carry weight `0` during calm regimes so they never inject constant directional drift."
      : "Lapis 2 menggabungkan driver makro, aliran institusional, dan sentimen spesifik per aset ke satu skor ternormalisasi pada rentang `−100` hingga `+100`. Guard asimetris (`fed_ebp`, backwardation `vix_term`) memakai bobot `0` pada rezim tenang agar tidak menghasilkan bias arah permanen.",
    "",
    "$$",
    "\\text{IMPACT Score} = \\operatorname{round}\\!\\left(\\frac{\\sum_i \\text{impact}_i \\cdot w_i}{\\sum_i w_i} \\cdot 100\\right), \\qquad \\text{impact}_i \\in \\{-1, 0, +1\\}",
    "$$",
    "",
    `- **TAILWIND**: \`score ≥ +20\``,
    `- **MIXED**: \`−20 < score < +20\``,
    `- **HEADWIND**: \`score ≤ −20\``,
    "",
    `## ${isEn ? "14-Asset Coverage Matrix" : "Matriks Cakupan 14 Aset"}`,
    "",
    `| ${isEn ? "Symbol" : "Simbol"} | ${isEn ? "Group" : "Grup"} | ${isEn ? "Instrument" : "Instrumen"} | ${isEn ? "Active Drivers & Overlays" : "Driver Aktif & Overlay"} |`,
    "|---|---|---|---|",
    assetRows,
    "",
    `## ${isEn ? "Active PIT Risk Overlays (RQ-02 & RQ-03)" : "Layer Risiko PIT Aktif (RQ-02 & RQ-03)"}`,
    "",
    `### ${isEn ? "Crypto Risk Context (RQ-03 · BTCUSD, ETHUSD)" : "Konteks Risiko Kripto (RQ-03 · BTCUSD, ETHUSD)"}`,
    "",
    "$$",
    "\\sigma_{20d,\\text{ann}} = \\operatorname{std}(r_{t-19..t})\\cdot\\sqrt{252}, \\qquad \\text{vol\\_scale} = \\min\\!\\left(1.0,\\; \\frac{0.40}{\\max(\\sigma_{20d,\\text{ann}},\\; 0.10)}\\right)",
    "$$",
    "",
    isEn
      ? "- **Long Veto**: Active when Pillar F `≤ −0.50` or G3 USD Liquidity 13w change `< −$150B`.\n- **HEADWIND Policy**: Defensive cash or capped short exposure `≤ 0.25×` (eliminating negative-Sharpe symmetric short drawdowns).\n- **Empirical Impact**: Cuts historical MaxDD from `85–87%` down to `30–45%` while keeping Sharpe intact across D=0, D+1, and 25 bps transaction costs. Full evidence in [RQ-02 & RQ-03 PIT Study](/backtest/studies/rq02-rq03-metals-crypto/)."
      : "- **Veto Long**: Aktif saat Pilar F `≤ −0,50` atau perubahan 13 pekan Likuiditas G3 USD `< −$150B`.\n- **Kebijakan HEADWIND**: Defensif kas atau short terbatas `≤ 0,25×` (menghilangkan drawdown negatif kaki short simetris).\n- **Dampak Empiris**: Memangkas MaxDD historis dari `85–87%` menjadi `30–45%` sambil menjaga Sharpe stabil pada D=0, D+1, dan biaya transaksi 25 bps. Bukti lengkap pada [Studi PIT RQ-02 & RQ-03](/backtest/studies/rq02-rq03-metals-crypto/).",
    "",
    `### ${isEn ? "Precious Metals Defensive Overlay (RQ-02 · XAUUSD, XAGUSD)" : "Overlay Defensif Logam Mulia (RQ-02 · XAUUSD, XAGUSD)"}`,
    "",
    isEn
      ? "- **Defensive Long Condition**: `Dalio Quadrant == DEFLATION` OR `FEDBOARD:EBP ≥ +0.50 pp`.\n- **Empirical Impact (1980–2026)**: 20d Sharpe `+0.549` (`p = 0.0156`), cutting MaxDD from `70.5%` (Buy-and-Hold) to `32.0%`, cross-validated on XAGUSD (`+0.503` to `+0.579`).\n- **Sample Maturity Guard**: `etf_flow` (`gld_tonnes` n=82) and `pboc_gold_flow` weight changes remain paused until `≥ 12` months of observations accumulate."
      : "- **Kondisi Defensif Long**: `Kuadran Dalio == DEFLATION` ATAU `FEDBOARD:EBP ≥ +0,50 pp`.\n- **Dampak Empiris (1980–2026)**: Sharpe 20d `+0,549` (`p = 0,0156`), memangkas MaxDD dari `70,5%` (Buy-and-Hold) menjadi `32,0%`, tervalidasi silang di XAGUSD (`+0,503` s.d. `+0,579`).\n- **Guard Kematangan Sampel**: Perubahan bobot `etf_flow` (`gld_tonnes` n=82) dan `pboc_gold_flow` ditahan hingga `≥ 12` bulan observasi terkumpul.",
    "",
    `## ${isEn ? "Complete Driver Catalog" : "Katalog Lengkap Driver IMPACT"}`,
    "",
    `| ID | ${isEn ? "Driver" : "Driver"} | ${isEn ? "Type" : "Tipe"} | ${isEn ? "Evidence" : "Status Bukti"} | ${isEn ? "Active Rule" : "Aturan Aktif"} |`,
    "|---|---|---|---|---|",
    driverRows,
    "",
    `## ${isEn ? `Calibration Changelog (${changelog.issue_id} · ${changelog.date})` : `Changelog Kalibrasi (${changelog.issue_id} · ${changelog.date})`}`,
    "",
    isEn ? changelog.summary_en : changelog.summary_id,
    "",
    `| ${isEn ? "Action" : "Aksi"} | Driver | ${isEn ? "Scope" : "Cakupan"} | ${isEn ? "Before" : "Sebelum"} | ${isEn ? "After" : "Sesudah"} | ${isEn ? "Empirical Rationale" : "Rasional Empiris"} |`,
    "|---|---|---|---|---|---|",
    changeRows,
    "",
    isEn
      ? `Post-I-075 follow-up calibrations completed via PIT studies: [RQ-01a (DXY D7 & GBPUSD G6)](/backtest/studies/rq01a-fx-long-history/) and [RQ-04 (YM1 V3 Cyclical+Parity)](/backtest/studies/rq04-ym1-cyclical/). See full Before/After statistics in [Backtest Results](${p}/backtest/results/).`
      : `Kalibrasi lanjutan pasca-I-075 yang telah selesai diverifikasi PIT: [RQ-01a (DXY D7 & GBPUSD G6)](/backtest/studies/rq01a-fx-long-history/) dan [RQ-04 (YM1 V3 Siklikal+Paritas)](/backtest/studies/rq04-ym1-cyclical/). Lihat statistik lengkap Sebelum/Sesudah di [Hasil Backtest PIT](${p}/backtest/results/).`,
    "",
  ].join("\n")
}

export function buildDailyPulseShapleyPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const layers = bundle.decisions.architecture.layers
  const l1b = layers.find((l) => l.id === "lapis_1b_daily_pulse")
  const l2b = layers.find((l) => l.id === "lapis_2b_active_drivers_fast_bias")

  const header = fm({
    title: isEn ? "Layers 1B & 2B: Daily Pulse, Exact Shapley R² & Fast Bias 1–5D" : "Lapis 1B & 2B: Daily Pulse, Exact Shapley R² & Fast Bias 1–5D",
    description: isEn
      ? "Daily Policy & Liquidity Pulse (Jarociński–Karadi shock, OFR DVP repo, conditional 5BD cash-drain), contemporaneous Exact Shapley R² attribution, and Fast Daily Bias 1–5D."
      : "Daily Policy & Liquidity Pulse (shock Jarociński–Karadi, repo OFR DVP, cash-drain 5 hari kerja), atribusi Exact Shapley R² kontemporer, dan Fast Daily Bias 1–5D.",
  })

  return [
    header,
    `## ${isEn ? "Layer 1B · Daily Policy & Liquidity Pulse" : "Lapis 1B · Daily Policy & Liquidity Pulse"}`,
    "",
    l1b ? (isEn ? l1b.role_en : l1b.role_id) : "",
    "",
    `### ${isEn ? "1. Daily Policy Pulse & Jarociński–Karadi Shock Classification (60d)" : "1. Daily Policy Pulse & Klasifikasi Shock Jarociński–Karadi (60h)"}`,
    "",
    isEn
      ? "Tracks daily monetary repricing without modifying Master Compass v2 (`pillars.py` stays locked): FedWatch `Δ1d` / `Δ5d`, pure 2Y expectations (`DGS2 − ACMTP02`), front-end slope (`1Y − 3M`), and 60-day standardized co-movement of `ΔDGS2`, `ΔES1`, `ΔT10YIE`, and `ΔDFII10` following Jarociński & Karadi (2020)."
      : "Memantau repricing kebijakan moneter harian tanpa mengubah bobot Kompas Utama v2 (`pillars.py` tetap terkunci): FedWatch `Δ1d` / `Δ5d`, ekspektasi 2Y murni (`DGS2 − ACMTP02`), kemiringan front-end (`1Y − 3M`), serta ko-gerakan terstandar 60 hari dari `ΔDGS2`, `ΔES1`, `ΔT10YIE`, dan `ΔDFII10` mengikuti Jarociński & Karadi (2020).",
    "",
    `| ${isEn ? "Daily Regime" : "Rezim Harian"} | ΔDGS2 | ΔES1 | ${isEn ? "Economic Meaning" : "Makna Ekonomi"} |`,
    "|---|---|---|---|",
    `| \`MONETARY_HAWKISH\` | ` + "`+`" + ` | ` + "`−`" + ` | ${isEn ? "Pure hawkish policy tightening shock; rates rise while equities sell off" : "Kejutan pengetatan kebijakan murni; suku bunga naik menekan saham"} |`,
    `| \`MONETARY_DOVISH\` | ` + "`−`" + ` | ` + "`+`" + ` | ${isEn ? "Pure dovish easing shock; yields fall while equities rally" : "Kejutan pelonggaran kebijakan murni; yield turun mendorong saham"} |`,
    `| \`INFO_GROWTH_POSITIVE\` | ` + "`+`" + ` | ` + "`+`" + ` | ${isEn ? "Positive growth news lifts both rates and equities simultaneously" : "Kabar pertumbuhan positif mengangkat suku bunga dan saham bersamaan"} |`,
    `| \`INFO_GROWTH_NEGATIVE\` | ` + "`−`" + ` | ` + "`−`" + ` | ${isEn ? "Recession/growth scare pulls both rates and equities lower" : "Kekhawatiran perlambatan ekonomi menekan suku bunga dan saham bersamaan"} |`,
    "",
    `### ${isEn ? "2. Daily Liquidity Plumbing & Conditional 5BD Cash-Drain" : "2. Daily Liquidity Plumbing & Cash-Drain Kondisional 5 Hari Kerja"}`,
    "",
    isEn
      ? "Monitors daily funding-price scarcity across `SOFR − IORB`, rate dispersion (`P99 − P1`), `TGCR − BGCR`, Standing Repo Facility (`SRF`), Tier-0 Office of Financial Research cleared bilateral repo (`OFR:REPO_DVP_RATE`, `OFR:REPO_DVP_VOL`), primary dealer settlement fails (`PDFTR-USTET`), `MOVE`, `EUR/USD` cross-currency basis, and the 5-business-day Treasury auction settlement calendar."
      : "Memantau kelangkaan harga pendanaan harian melalui `SOFR − IORB`, dispersi suku bunga (`P99 − P1`), `TGCR − BGCR`, Standing Repo Facility (`SRF`), repo bilateral resmi Tier-0 Office of Financial Research (`OFR:REPO_DVP_RATE`, `OFR:REPO_DVP_VOL`), settlement fails primary dealer (`PDFTR-USTET`), `MOVE`, basis cross-currency `EUR/USD`, dan kalender settlement lelang Treasury 5 hari kerja.",
    "",
    "$$",
    "\\text{CashDrainFlag} = (\\text{ONRRP} < 150\\text{B}) \\land \\text{FundingTight} \\land \\bigl(\\text{Settle}_{5\\text{BD}} \\ge 50\\text{B} \\lor \\text{NetIssuance}_{5\\text{D}} \\ge 25\\text{B}\\bigr)",
    "$$",
    "",
    `- **Plumbing States**: \`ABUNDANT\`, \`WATCH\`, \`TIGHTENING\`, \`ACUTE_SCARCITY\`.`,
    `- **Glossary Links**: [\`daily_policy_pulse\`](${p}/glossary/daily_policy_pulse/), [\`jk_daily_shock\`](${p}/glossary/jk_daily_shock/), [\`daily_liquidity_pulse\`](${p}/glossary/daily_liquidity_pulse/), [\`ofr_dvp_repo\`](${p}/glossary/ofr_dvp_repo/).`,
    "",
    `## ${isEn ? "Layer 2B · Strict Separation of D=0 Attribution vs 1–5D Directional Bias" : "Lapis 2B · Pemisahan Ketat Atribusi D=0 vs Fast Daily Bias 1–5D"}`,
    "",
    l2b ? (isEn ? l2b.role_en : l2b.role_id) : "",
    "",
    `### ${isEn ? "1. Active Macro Drivers Now (Exact Shapley R² · D=0)" : "1. Active Macro Drivers Now (Exact Shapley R² · D=0)"}`,
    "",
    isEn
      ? "Decomposes contemporaneous variance explained (`R²`) across up to `K ≤ 7` daily macro factor returns using EWMA weighting (`half-life = 18` trading days, minimum `25` observations, maximum `90` observations) with `1e-6` ridge regularization. Exact Shapley values guarantee non-negative shares summing cleanly to total `R²` even when factors are correlated."
      : "Mendekomposisi proporsi varians kontemporer (`R²`) pada hingga `K ≤ 7` faktor return makro harian memakai pembobotan EWMA (`half-life = 18` hari bursa, minimum `25` observasi, maksimum `90` observasi) dengan regularisasi ridge `1e-6`. Nilai Exact Shapley menjamin pembagian varians non-negatif yang berjumlah persis sama dengan `R²` total meski antar faktor saling berkorelasi.",
    "",
    "$$",
    "\\phi_i = \\sum_{S \\subseteq F \\setminus \\{i\\}} \\frac{|S|!\\,(K - |S| - 1)!}{K!}\\Bigl(R^2_w(S \\cup \\{i\\}) - R^2_w(S)\\Bigr), \\qquad w_a = 2^{-a / 18}",
    "$$",
    "",
    `| ${isEn ? "Target Asset" : "Aset Target"} | ${isEn ? "Excluded Own-Asset Factor" : "Faktor Own-Asset yang Dikecualikan"} | ${isEn ? "Reason" : "Alasan"} |`,
    "|---|---|---|",
    `| \`ES1\`, \`US500\`, \`NQ1\`, \`YM1\` | \`vix_vol\` | ${isEn ? "Prevents tautological equity-index volatility self-explanation" : "Mencegah penjelasan tautologis oleh volatilitas indeks saham sendiri"} |`,
    `| \`XAUUSD\`, \`XAGUSD\` | \`gvz_vol\` | ${isEn ? "Prevents gold implied vol from dominating precious-metals R²" : "Mencegah volatilitas tersirat emas mendominasi R² logam mulia"} |`,
    `| \`CL1\`, \`BZ1\` | \`oil_cl1\` | ${isEn ? "Prevents crude price self-regression" : "Mencegah regresi harga minyak terhadap dirinya sendiri"} |`,
    `| \`DXY\` | \`dxy_daily\` | ${isEn ? "Prevents DXY self-regression" : "Mencegah regresi DXY terhadap dirinya sendiri"} |`,
    "",
    `### ${isEn ? "2. Fast Daily Bias (1–5D)" : "2. Fast Daily Bias (1–5D)"}`,
    "",
    isEn
      ? "Constructed strictly from persistent and conditional state variables (`JK shock`, `FedWatch Δ1d/Δ5d`, `DXY Δ5d`, `2Y spread Δ5d`, `SOFR − IORB` scarcity, `Spot ETF 5d`, `CME VOI/CVOL`, `News Radar`, and credit/liquidity-conditioned gold geopolitical/energy channel per BIS WP 1380). Contemporaneous D=0 Shapley shares are NEVER leaked into 1–5D directional bias."
      : "Dibangun murni dari variabel state persisten dan kondisional (`JK shock`, `FedWatch Δ1d/Δ5d`, `DXY Δ5d`, `spread 2Y Δ5d`, kelangkaan `SOFR − IORB`, `Spot ETF 5d`, `CME VOI/CVOL`, `News Radar`, serta saluran geopolitik/energi emas berkondisi kredit/likuiditas sesuai BIS WP 1380). Atribusi kontemporer D=0 TIDAK PERNAH dicampurkan ke bias arah 1–5D.",
    "",
    `:::caution[${isEn ? "PIT Validation Status (2015–2026)" : "Status Validasi PIT (2015–2026)"}]`,
    isEn ? bundle.calibration.fast_daily_bias_protocol.note_en : bundle.calibration.fast_daily_bias_protocol.note_id,
    ":::",
    "",
    isEn
      ? `See full 14-asset 1–5D PIT table on [Backtest Results](${p}/backtest/results/) and glossary pages [\`active_drivers_shapley\`](${p}/glossary/active_drivers_shapley/) & [\`fast_daily_bias\`](${p}/glossary/fast_daily_bias/).`
      : `Lihat tabel PIT 14 aset 1–5D lengkap di [Hasil Backtest PIT](${p}/backtest/results/) serta halaman glosarium [\`active_drivers_shapley\`](${p}/glossary/active_drivers_shapley/) & [\`fast_daily_bias\`](${p}/glossary/fast_daily_bias/).`,
    "",
  ].join("\n")
}

export function buildMethodologiesPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Core Quantitative Methodologies" : "Metodologi Kuantitatif Inti",
    description: isEn
      ? "Documented problem statements, formulas, empirical evidence, implementation references, and known limitations across 8 core modules."
      : "Rumusan masalah, formula, bukti empiris, implementasi, dan batasan terdokumentasi pada 8 modul kuantitatif inti.",
  })

  const blocks = bundle.decisions.methodologies
    .map((m) => {
      const title = isEn ? m.title_en : m.title_id
      const problem = isEn ? m.problem_en : m.problem_id
      const evidence = isEn ? m.evidence_en : m.evidence_id
      const impl = isEn ? m.implementation_en : m.implementation_id
      const limits = isEn ? m.limitations_en : m.limitations_id
      const refs = m.references.map((r) => `- ${r}`).join("\n")
      return [
        `## ${title}`,
        "",
        `- **ID**: \`${m.id}\` · **${isEn ? "Category" : "Kategori"}**: \`${m.category}\` · **Status**: \`${m.status}\``,
        "",
        `**${isEn ? "Problem Addressed" : "Masalah yang Diselesaikan"}:** ${problem}`,
        "",
        "```text",
        m.formula,
        "```",
        "",
        `**${isEn ? "Empirical Evidence" : "Bukti Empiris"}:** ${evidence}`,
        "",
        `**${isEn ? "Production Implementation" : "Implementasi Produksi"}:** ${impl}`,
        "",
        `**${isEn ? "Known Limitations" : "Batasan Diketahui"}:** ${limits}`,
        "",
        `**${isEn ? "References" : "Referensi"}:**`,
        refs,
      ].join("\n")
    })
    .join("\n\n---\n\n")

  return [header, blocks, ""].join("\n")
}

export function buildParametersPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "YAML Parameters & Calibration Provenance" : "Parameter YAML & Provenance Kalibrasi",
    description: isEn
      ? "Active signal thresholds synced from params_signals.yaml and params_block_c.yaml alongside empirical provenance status."
      : "Ambang sinyal aktif yang disinkronkan dari params_signals.yaml dan params_block_c.yaml lengkap dengan status provenance empiris.",
  })

  const makeRows = (sourceName: string, params: Record<string, unknown>) =>
    Object.entries(params)
      .map(([key, val]) => {
        const prov = bundle.decisions.parameter_provenance[key]
        const status = prov?.status ?? "UNCLASSIFIED"
        const rationale = prov ? (isEn ? prov.rationale_en : prov.rationale_id) : "—"
        const ref = prov?.reference ?? sourceName
        return `| \`${key}\` | \`${String(val)}\` | \`${status}\` | ${cell(rationale)} | ${cell(ref)} |`
      })
      .join("\n")

  return [
    header,
    isEn
      ? "Every operational threshold in `ark-watch` lives in YAML configuration files rather than hardcoded magic constants. Each parameter carries an explicit provenance status (`EMPIRICALLY_VALIDATED`, `LITERATURE_PRIOR`, or `DAY1_PLACEHOLDER`)."
      : "Seluruh ambang operasional `ark-watch` disimpan terpusat di berkas konfigurasi YAML, bukan konstanta tersembunyi di kode. Setiap parameter memiliki status provenance eksplisit (`EMPIRICALLY_VALIDATED`, `LITERATURE_PRIOR`, atau `DAY1_PLACEHOLDER`).",
    "",
    `## \`config/params_signals.yaml\``,
    "",
    `| ${isEn ? "Parameter" : "Parameter"} | ${isEn ? "Value" : "Nilai"} | Status | ${isEn ? "Rationale" : "Rasional"} | ${isEn ? "Reference" : "Referensi"} |`,
    "|---|---|---|---|---|",
    makeRows("config/params_signals.yaml", bundle.paramsSignals),
    "",
    `## \`config/params_block_c.yaml\``,
    "",
    `| ${isEn ? "Parameter" : "Parameter"} | ${isEn ? "Value" : "Nilai"} | Status | ${isEn ? "Rationale" : "Rasional"} | ${isEn ? "Reference" : "Referensi"} |`,
    "|---|---|---|---|---|",
    makeRows("config/params_block_c.yaml", bundle.paramsBlockC),
    "",
  ].join("\n")
}

export function buildProtocolPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const proto = bundle.calibration.protocol

  const header = fm({
    title: isEn ? "Anti Look-Ahead Protocol (Strict PIT)" : "Protokol Anti Look-Ahead (Strict PIT)",
    description: isEn
      ? "Point-in-time evaluation methodology: ALFRED first-print vintages, PUBLICATION_LAG_DAYS, Newey-West HAC, block bootstrap, BH-FDR, and D=0 vs D+1 lag checks."
      : "Metodologi evaluasi point-in-time: vintage first-print ALFRED, PUBLICATION_LAG_DAYS, Newey-West HAC, block bootstrap, BH-FDR, dan uji D=0 vs D+1.",
  })

  const methodBlocks = proto.methods
    .map((m) => {
      const title = isEn ? m.title_en : m.title_id
      const detail = isEn ? m.detail_en : m.detail_id
      return [
        `### ${title}`,
        "",
        "```text",
        m.formula,
        "```",
        "",
        detail,
        "",
        `**${isEn ? "Reference" : "Referensi"}:** ${m.reference}`,
      ].join("\n")
    })
    .join("\n\n")

  const lagRows = Object.entries(bundle.publicationLags)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([sid, days]) => `| \`${sid}\` | ${days} ${isEn ? "days" : "hari"} |`)
    .join("\n")

  return [
    header,
    `## ${isEn ? "Engine & Coverage Summary" : "Ringkasan Mesin & Cakupan PIT"}`,
    "",
    `| ${isEn ? "Dimension" : "Dimensi"} | ${isEn ? "Verified Value" : "Nilai Terverifikasi"} |`,
    "|---|---|",
    `| ${isEn ? "Engine Module" : "Modul Mesin"} | \`${proto.engine}\` (${proto.read_only_mode ? "read-only" : "rw"}) |`,
    `| ${isEn ? "Long History Span" : "Rentang Histori Panjang"} | \`${proto.db_span.start_date}\` .. \`${proto.db_span.end_date}\` (**${proto.db_span.long_business_days.toLocaleString("en-US")}** ${isEn ? "business days" : "hari bursa"}) |`,
    `| ${isEn ? "Phase 1+2 Overlap Span" : "Rentang Overlap Fase 1+2"} | \`${proto.db_span.overlap_start_date}\` .. \`${proto.db_span.overlap_end_date}\` (**${proto.db_span.overlap_business_days}** ${isEn ? "business days" : "hari bursa"}) |`,
    `| ${isEn ? "ALFRED First-Print Observations" : "Observasi First-Print ALFRED"} | **${proto.pit_coverage.first_print_count.toLocaleString("en-US")}** |`,
    `| ${isEn ? "Lag-Modeled Observations" : "Observasi Ber-Lag Publikasi"} | **${proto.pit_coverage.lag_modeled_count.toLocaleString("en-US")}** |`,
    `| ${isEn ? "Bootstrap Resamples" : "Resampling Bootstrap"} | \`D=0\`: **${proto.pit_coverage.bootstrap_d0}×** · \`D+1\`: **${proto.pit_coverage.bootstrap_d1}×** (seed \`${proto.pit_coverage.seed}\`) |`,
    "",
    `## ${isEn ? "Core Statistical Gates" : "Gerbang Statistik Inti"}`,
    "",
    "$$",
    "\\widehat{\\operatorname{Var}}_{\\text{HAC}} = \\hat{\\gamma}_0 + 2\\sum_{\\ell=1}^{L}\\left(1 - \\frac{\\ell}{L+1}\\right)\\hat{\\gamma}_\\ell, \\qquad q_{(i)} = \\min_{k \\ge i}\\left(\\frac{m}{k}\\,p_{(k)}\\right)",
    "$$",
    "",
    methodBlocks,
    "",
    `## ${isEn ? "Exact Publication Lag Table (`PUBLICATION_LAG_DAYS`)" : "Tabel Jeda Publikasi Eksak (`PUBLICATION_LAG_DAYS`)"}`,
    "",
    isEn
      ? "Synced directly from `arkwatch/qa/calibration_backtest.py`. For series without ALFRED first-print vintages, the as-of engine enforces `ts + PUBLICATION_LAG_DAYS ≤ evaluation_date`."
      : "Disinkronkan langsung dari `arkwatch/qa/calibration_backtest.py`. Untuk seri tanpa vintage first-print ALFRED, mesin as-of menerapkan syarat ketat `ts + PUBLICATION_LAG_DAYS ≤ tanggal_evaluasi`.",
    "",
    `| ${isEn ? "Series ID" : "ID Seri"} | ${isEn ? "Enforced Lag" : "Jeda Publikasi"} |`,
    "|---|---:|",
    lagRows,
    "",
  ].join("\n")
}

export function buildResultsPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const cal = bundle.calibration
  const dataImportPath = lang === "id" ? "../../../../data/calibration.json" : "../../../data/calibration.json"
  const compImportPath = lang === "id" ? "../../../../components/CalibrationMatrix.tsx" : "../../../components/CalibrationMatrix.tsx"

  const header = fm({
    title: isEn ? "Empirical PIT Backtest Results (1973–2026 & 1–5D)" : "Hasil Empiris Backtest PIT (1973–2026 & 1–5D)",
    description: isEn
      ? "Verified 1973–2026 PIT calibration results across Master Compass, Dalio Quadrants, 14 IMPACT assets, EBP/FCI-G case studies, and 2015–2026 Fast Daily Bias 1–5D."
      : "Hasil kalibrasi PIT terverifikasi 1973–2026 untuk Kompas Utama, Kuadran Dalio, 14 aset IMPACT, studi kasus EBP/FCI-G, serta Fast Daily Bias 1–5D (2015–2026).",
  })

  const kompasRows = cal.kompas_utama.rows
    .map(
      (r) =>
        `| ${cell(r.component)} | **${r.asset}** | ${r.n_signals.toLocaleString("en-US")} | ${r.win_rate !== null ? `${r.win_rate.toFixed(1)}%` : "—"} | ${r.mean_ret_20d !== null ? `${fmtSigned(r.mean_ret_20d, 2)}%` : "—"} | **${fmtSigned(r.sharpe_d0, 2)}** | ${r.hac_p.toFixed(4)} | ${r.fdr_p.toFixed(4)} | ${cell(isEn ? r.note_en : r.note_id)} |`
    )
    .join("\n")

  const dalioRows = cal.dalio_quadrants
    .map(
      (q) =>
        `| **${q.quadrant}** | ${q.asset} | ${q.horizon}d | ${q.n_signals.toLocaleString("en-US")} | ${q.win_rate.toFixed(1)}% | ${fmtSigned(q.mean_ret, 2)}% | **${fmtSigned(q.sharpe_d0, 2)}** | ${fmtSigned(q.sharpe_d1, 2)} | ${q.fdr_p.toFixed(4)} | ${cell(isEn ? q.verdict_en : q.verdict_id)} |`
    )
    .join("\n")

  const ebpRows = cal.ebp_case_study.regimes
    .map(
      (r) =>
        `| **${cell(r.regime)}** | ${cell(isEn ? r.label_en : r.label_id)} | ${r.n_months} | ${r.us500_1m_win.toFixed(1)}% | ${fmtSigned(r.us500_1m_mean, 2)}% | ${r.us500_1m_std.toFixed(2)}% | ${fmtSigned(r.xauusd_1m_mean, 2)}% | ${fmtSigned(r.dxy_1m_mean, 2)}% |`
    )
    .join("\n")

  const edgeRows = cal.edge_vs_noise
    .map(
      (e) =>
        `| ${e.group} | ${cell(e.name)} | \`${e.classification}\` | ${e.n.toLocaleString("en-US")} | ${fmtSigned(e.ic, 4)} | ${e.fdr_p !== null ? e.fdr_p.toFixed(4) : "—"} | ${fmtSigned(e.delta_sharpe, 3)} | ${cell(isEn ? e.note_en : e.note_id)} |`
    )
    .join("\n")

  const fastRows = cal.fast_daily_bias_protocol.assets
    .map(
      (a) =>
        `| **${a.symbol}** | ${a.group} | ${a.n_signals.toLocaleString("en-US")} | **${fmtSigned(a.d0_sharpe, 2)}** | ${a.d0_win_rate_pct.toFixed(1)}% | ${fmtSigned(a.d0_ic, 4)} | ${a.d0_hac_p.toFixed(4)} | ${a.d0_fdr_p.toFixed(4)} | ${fmtSigned(a.d1_sharpe, 2)} | ${a.d1_fdr_p.toFixed(4)} |`
    )
    .join("\n")

  return [
    header,
    `import calibration from ${JSON.stringify(dataImportPath)}`,
    `import { CalibrationMatrix } from ${JSON.stringify(compImportPath)}`,
    "",
    `:::caution[${isEn ? "Phase 1+2 Overlap Sample Maturity Warning" : "Peringatan Kematangan Sampel Overlap Fase 1+2"}]`,
    isEn ? cal.cohorts.fase1_fase2_overlap.warning_en : cal.cohorts.fase1_fase2_overlap.warning_id,
    ":::",
    "",
    `## ${isEn ? "1. 14-Asset IMPACT Calibration (Before vs After I-075 / RQ-01a / RQ-04)" : "1. Kalibrasi 14 Aset IMPACT (Sebelum vs Sesudah I-075 / RQ-01a / RQ-04)"}`,
    "",
    `<CalibrationMatrix client:load rows={calibration.impact_assets} lang=${JSON.stringify(lang)} />`,
    "",
    `## ${isEn ? "2. Master Compass v2 & Pillar Breakdown (1973–2026)" : "2. Kompas Utama v2 & Kontribusi Pilar (1973–2026)"}`,
    "",
    `:::caution[${isEn ? "Gold Non-Directionality Warning" : "Peringatan Non-Directional Emas"}]`,
    isEn ? cal.kompas_utama.xauusd_warning_en : cal.kompas_utama.xauusd_warning_id,
    ":::",
    "",
    `| ${isEn ? "Component" : "Komponen"} | ${isEn ? "Asset" : "Aset"} | n | Win Rate | Mean 20d | Sharpe D0 | HAC p | BH-FDR p | ${isEn ? "Note" : "Catatan"} |`,
    "|---|---|---:|---:|---:|---:|---:|---:|---|",
    kompasRows,
    "",
    `## ${isEn ? "3. Dalio Quadrant Empirical Performance (1973–2026)" : "3. Kinerja Empiris Kuadran Dalio (1973–2026)"}`,
    "",
    `| ${isEn ? "Quadrant" : "Kuadran"} | ${isEn ? "Asset" : "Aset"} | Horizon | n | Win Rate | Mean Ret | Sharpe D0 | Sharpe D1 | BH-FDR p | ${isEn ? "Verdict" : "Kesimpulan"} |`,
    "|---|---|---|---:|---:|---:|---:|---:|---:|---|",
    dalioRows,
    "",
    `## ${isEn ? "4. Non-Linear Tail-Risk Case Study: Excess Bond Premium (645 Months)" : "4. Studi Kasus Non-Linier: Excess Bond Premium (645 Bulan)"}`,
    "",
    isEn ? cal.ebp_case_study.takeaway_en : cal.ebp_case_study.takeaway_id,
    "",
    `| ${isEn ? "EBP Regime" : "Rezim EBP"} | ${isEn ? "Label" : "Label"} | ${isEn ? "Months" : "Bulan"} | US500 1M Win | US500 1M Mean | US500 1M Std | XAUUSD 1M Mean | DXY 1M Mean |`,
    "|---|---|---:|---:|---:|---:|---:|---:|",
    ebpRows,
    "",
    `## ${isEn ? `5. ${cal.fcig_case_study.title_en}` : `5. ${cal.fcig_case_study.title_id}`}`,
    "",
    isEn ? cal.fcig_case_study.explanation_en : cal.fcig_case_study.explanation_id,
    "",
    `- **Raw Level IC (BTC)**: \`${fmtSigned(cal.fcig_case_study.raw_level_ic_btc, 3)}\``,
    `- **3M Impulse IC (BTC)**: \`${fmtSigned(cal.fcig_case_study.impulse_3m_ic_btc, 3)}\``,
    `- **3M Impulse IC (ETH)**: \`${fmtSigned(cal.fcig_case_study.impulse_3m_ic_eth, 3)}\``,
    `- **Threshold**: \`±${cal.fcig_case_study.threshold_pp.toFixed(2)} pp\``,
    "",
    `## ${isEn ? "6. Edge vs Noise Classification Matrix" : "6. Matriks Klasifikasi Edge vs Noise"}`,
    "",
    `| ${isEn ? "Group" : "Grup"} | Driver / Factor | ${isEn ? "Class" : "Klasifikasi"} | n | IC | BH-FDR p | ΔSharpe | ${isEn ? "Evidence Note" : "Catatan Bukti"} |`,
    "|---|---|---|---:|---:|---:|---:|---|",
    edgeRows,
    "",
    `## ${isEn ? "7. Fast Daily Bias (1–5D) Production PIT Backtest (2015–2026)" : "7. Backtest PIT Produksi Fast Daily Bias 1–5D (2015–2026)"}`,
    "",
    isEn ? cal.fast_daily_bias_protocol.note_en : cal.fast_daily_bias_protocol.note_id,
    "",
    `| ${isEn ? "Asset" : "Aset"} | ${isEn ? "Group" : "Grup"} | n | D0 Sharpe | D0 Win | D0 IC | D0 HAC p | D0 FDR p | D1 Sharpe | D1 FDR p |`,
    "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    fastRows,
    "",
  ].join("\n")
}

export function buildGlossaryIndexPage(lang: Locale, totalCount: number): string {
  const isEn = lang === "en"
  const dataImportPath = lang === "id" ? "../../../../data/glossary.json" : "../../../data/glossary.json"
  const compImportPath = lang === "id" ? "../../../../components/GlossaryBrowser.tsx" : "../../../components/GlossaryBrowser.tsx"

  const header = fm({
    title: isEn ? `Complete Glossary (${totalCount} Terms)` : `Glosarium Lengkap (${totalCount} Istilah)`,
    description: isEn
      ? "Auto-synced bilingual reference for every macro metric, pillar, flow signal, and lineage level in @phark/shared."
      : "Referensi bilingual tersinkronisasi otomatis untuk seluruh metrik makro, pilar, aliran institusional, dan audit lineage di @phark/shared.",
    sidebar: {
      order: 0,
      label: isEn ? `Glossary Index (${totalCount} Terms)` : `Indeks Glosarium (${totalCount} Istilah)`,
    },
  })

  return [
    header,
    `import glossaryItems from ${JSON.stringify(dataImportPath)}`,
    `import { GlossaryBrowser } from ${JSON.stringify(compImportPath)}`,
    "",
    isEn
      ? `Every card below is generated directly from \`WATCH_GLOSSARY\` in \`@phark/shared\` and maps 1:1 to a stable deep-link URL (\`/glossary/<key>/\` and \`/id/glossary/<key>/\`) used by \`watch.srikresna.tech\`.`
      : `Setiap entri di bawah ini dihasilkan langsung dari \`WATCH_GLOSSARY\` pada \`@phark/shared\` dan dipetakan 1:1 ke URL deep-link stabil (\`/glossary/<key>/\` dan \`/id/glossary/<key>/\`) yang dipakai oleh \`watch.srikresna.tech\`.`,
    "",
    `<GlossaryBrowser client:load items={glossaryItems} lang=${JSON.stringify(lang)} />`,
    "",
  ].join("\n")
}

export function buildGlossaryTermPage(entry: WatchGlossaryEntry, lang: Locale): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  const title = isEn ? entry.titleEn : entry.titleId
  const plain = isEn ? entry.plainEn : entry.plainId
  const foundation = isEn ? entry.foundationEn : entry.foundationId
  const impact = isEn ? entry.marketImpactEn : entry.marketImpactId
  const refs = entry.references ?? []

  const header = fm({
    title,
    description: plain,
    sidebar: {
      label: entry.key,
    },
  })

  const lines: string[] = [
    header,
    `- **${isEn ? "Glossary Key" : "Kunci Glosarium"}**: \`${entry.key}\``,
    `- **${isEn ? "Domain" : "Domain"}**: \`${entry.domain}\``,
    `- **${isEn ? "Layer Stage" : "Tahap Lapis"}**: \`${entry.stage}\``,
    "",
    `## ${isEn ? "Definition" : "Definisi"}`,
    "",
    plain,
    "",
  ]

  if (entry.formula) {
    lines.push(
      `## ${isEn ? "Formula & Specification" : "Formula & Spesifikasi"}`,
      "",
      "```text",
      entry.formula,
      "```",
      ""
    )
  }

  lines.push(
    `## ${isEn ? "Analytical Foundation" : "Landasan Analitik"}`,
    "",
    foundation,
    "",
    `## ${isEn ? "Market Impact" : "Dampak Pasar"}`,
    "",
    impact,
    ""
  )

  if (refs.length > 0) {
    lines.push(
      `## ${isEn ? "References" : "Referensi"}`,
      "",
      ...refs.map((r) => `- ${r}`),
      ""
    )
  }

  lines.push(
    "---",
    "",
    isEn
      ? `[← Back to Glossary Index](${p}/glossary/) · [Open ΦARK WATCH Terminal ↗](https://watch.srikresna.tech)`
      : `[← Kembali ke Indeks Glosarium](${p}/glossary/) · [Buka Terminal ΦARK WATCH ↗](https://watch.srikresna.tech)`,
    ""
  )

  return lines.join("\n")
}

export function buildDecisionsPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Active Decisions & Superseded Archive" : "Keputusan Aktif & Arsip Superseded",
    description: isEn
      ? "Auditable record of active model, data-policy, product, and operational decisions alongside superseded and rejected items."
      : "Catatan audit keputusan aktif (model, kebijakan data, produk, operasional) beserta arsip item yang dihentikan atau ditolak.",
  })

  const activeBlocks = bundle.decisions.decisions.active
    .map((d) => {
      const title = isEn ? d.title_en : d.title_id
      const summary = isEn ? d.summary_en : d.summary_id
      const rationale = isEn ? d.rationale_en : d.rationale_id
      return [
        `### ${d.id} — ${title}`,
        "",
        `- **${isEn ? "Date" : "Tanggal"}**: \`${d.date}\` · **${isEn ? "Category" : "Kategori"}**: \`${d.category}\` · **Status**: \`${d.status}\` · **Commit**: \`${d.commit}\``,
        "",
        `**${isEn ? "Summary" : "Ringkasan"}:** ${summary}`,
        "",
        `**${isEn ? "Rationale" : "Rasional"}:** ${rationale}`,
        "",
        `**${isEn ? "Verification Evidence" : "Bukti Verifikasi"}:** ${d.evidence}`,
      ].join("\n")
    })
    .join("\n\n")

  const supersededBlocks = bundle.decisions.decisions.superseded
    .map((s) => {
      const title = isEn ? s.title_en : s.title_id
      const reason = isEn ? s.reason_en : s.reason_id
      return [
        `### ${s.id} — ${title}`,
        "",
        `- **${isEn ? "Date" : "Tanggal"}**: \`${s.date}\` · **Status**: \`${s.status}\``,
        "",
        reason,
      ].join("\n")
    })
    .join("\n\n")

  return [
    header,
    `## ${isEn ? "Active Decisions (I-* / D-* / A-* / O-*)" : "Keputusan Aktif (I-* / D-* / A-* / O-*)"}`,
    "",
    activeBlocks,
    "",
    `## ${isEn ? "Superseded, Rejected & Archived Decisions" : "Arsip Superseded & Ditolak"}`,
    "",
    supersededBlocks,
    "",
  ].join("\n")
}

export function buildDataCatalogPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Tier 0–2 Source Hierarchy & Release Lags" : "Hierarki Sumber Tier 0–2 & Jeda Publikasi",
    description: isEn
      ? "Primary official Tier-0 sources, Tier-1 paid validation providers, Tier-2 degradable feeds, append-only substrate rules, and enforced publication lags."
      : "Sumber resmi primer Tier-0, provider validasi berbayar Tier-1, feed degradable Tier-2, aturan penyimpanan append-only, dan jeda publikasi.",
  })

  const tierBlocks = bundle.decisions.source_hierarchy
    .map((tier) => {
      const label = isEn ? tier.label_en : tier.label_id
      const policy = isEn ? tier.policy_en : tier.policy_id
      const rows = tier.sources
        .map((s) => `| **${cell(s.name)}** | ${cell(s.data)} |`)
        .join("\n")
      return [
        `## ${label}`,
        "",
        policy,
        "",
        `| ${isEn ? "Provider" : "Penyedia"} | ${isEn ? "Datasets Harvested" : "Dataset yang Dipanen"} |`,
        "|---|---|",
        rows,
      ].join("\n")
    })
    .join("\n\n")

  const lagRows = Object.entries(bundle.publicationLags)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([sid, days]) => `| \`${sid}\` | ${days} ${isEn ? "days" : "hari"} |`)
    .join("\n")

  return [
    header,
    tierBlocks,
    "",
    `## ${isEn ? "Storage Policy: Append-Only Substrate vs Payload Retention" : "Kebijakan Penyimpanan: Substrate Append-Only vs Retensi Payload"}`,
    "",
    isEn
      ? "- **Permanent Append-Only Analytical Substrate**: `raw_observations`, `instrument_prices`, `events`, `computed_signals`, and `news_intelligence` are never pruned by retention.\n- **High-Churn Payload Tables**: `gdelt_*` (isolated in `data/gdelt.db`, 1-day retention), raw `market_news_payloads`, `fetch_log`, and crypto trade/orderbook payloads rotate on per-table windows with optional Parquet cold archiving (`ARKWATCH_COLD_STORE=1`)."
      : "- **Substrate Analitik Append-Only Permanen**: `raw_observations`, `instrument_prices`, `events`, `computed_signals`, dan `news_intelligence` tidak pernah dihapus oleh retensi.\n- **Tabel Payload High-Churn**: `gdelt_*` (diisolasi di `data/gdelt.db`, retensi 1 hari), `market_news_payloads`, `fetch_log`, serta payload trade/orderbook kripto dirotasi terjadwal dengan opsi arsip Parquet (`ARKWATCH_COLD_STORE=1`).",
    "",
    `## ${isEn ? "Enforced Publication Lags (`PUBLICATION_LAG_DAYS`)" : "Daftar Jeda Publikasi (`PUBLICATION_LAG_DAYS`)"}`,
    "",
    `| ${isEn ? "Series ID" : "ID Seri"} | ${isEn ? "Lag" : "Jeda"} |`,
    "|---|---:|",
    lagRows,
    "",
  ].join("\n")
}

export function buildDataTrapsPage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Known Data Traps & Operational Boundaries" : "Jebakan Data & Batasan Operasional",
    description: isEn
      ? "Documented data traps, license truncations, inverted futures quoting conventions, and sample-maturity caveats."
      : "Daftar jebakan data terdokumentasi, pemotongan lisensi, konvensi kutipan futures terbalik, dan peringatan kematangan sampel.",
  })

  const trapBlocks = bundle.decisions.known_traps
    .map((t) => {
      const title = isEn ? t.title_en : t.title_id
      const detail = isEn ? t.detail_en : t.detail_id
      const calloutType = t.severity === "HIGH" ? "caution" : "note"
      return [
        `## ${title}`,
        "",
        `:::${calloutType}[ID: ${t.id} · ${isEn ? "Severity" : "Tingkat"}: ${t.severity}]`,
        detail,
        ":::",
      ].join("\n")
    })
    .join("\n\n")

  return [header, trapBlocks, ""].join("\n")
}

export function buildResearchQueuePage(bundle: SyncBundle, lang: Locale): string {
  const isEn = lang === "en"
  const header = fm({
    title: isEn ? "Open Research Queue & Empirical Study Tracker" : "Antrean Riset Terbuka & Status Uji Empiris",
    description: isEn
      ? "Structured queue (RQ-01 through RQ-05) tracking hypotheses, empirical outcomes, activation triggers, and statistical pass criteria."
      : "Antrean riset terstruktur (RQ-01 hingga RQ-05) yang melacak hipotesis, hasil empiris, pemicu evaluasi ulang, dan kriteria kelulusan statistik.",
  })

  const rows = bundle.decisions.open_research_queue
    .map(
      (q) =>
        `| **${q.id}** | \`${q.priority}\` | \`${q.status}\` | ${q.assets.join(", ")} | ${cell(isEn ? q.title_en : q.title_id)} |`
    )
    .join("\n")

  const blocks = bundle.decisions.open_research_queue
    .map((q) => {
      const title = isEn ? q.title_en : q.title_id
      const hyp = isEn ? q.hypothesis_en : q.hypothesis_id
      const out = isEn ? q.outcome_en : q.outcome_id
      const trig = isEn ? q.trigger_en : q.trigger_id
      const pass = isEn ? q.pass_criteria_en : q.pass_criteria_id
      const studySlug = q.study_doc ? STUDY_SLUG_MAP[q.study_doc] : undefined
      const lines = [
        `### ${q.id} — ${title}`,
        "",
        `- **${isEn ? "Priority" : "Prioritas"}**: \`${q.priority}\` · **Status**: \`${q.status}\` · **${isEn ? "Assets" : "Aset"}**: ${q.assets.map((a) => `\`${a}\``).join(", ")}`,
        "",
        `**${isEn ? "Hypothesis" : "Hipotesis"}:** ${hyp}`,
        "",
      ]
      if (out) {
        lines.push(`**${isEn ? "Empirical Outcome" : "Hasil Empiris"}:** ${out}`, "")
      }
      lines.push(
        `**${isEn ? "Re-Evaluation Trigger" : "Pemicu Evaluasi"}:** ${trig}`,
        "",
        `**${isEn ? "Pass Criteria" : "Kriteria Kelulusan"}:** ${pass}`
      )
      if (studySlug) {
        lines.push(
          "",
          isEn
            ? `**Full PIT Study Report:** [Read ${q.id} Study](/backtest/studies/${studySlug}/)`
            : `**Laporan Studi PIT Lengkap:** [Baca Studi ${q.id}](/backtest/studies/${studySlug}/)`
        )
      }
      return lines.join("\n")
    })
    .join("\n\n")

  return [
    header,
    `| ID | ${isEn ? "Priority" : "Prioritas"} | Status | ${isEn ? "Assets" : "Aset"} | ${isEn ? "Title" : "Judul"} |`,
    "|---|---|---|---|---|",
    rows,
    "",
    blocks,
    "",
  ].join("\n")
}

export function sanitizeSyncedMarkdown(
  raw: string,
  options: {
    titleFallback: string
    description: string
    order: number
    sourceRelPath: string
    calloutNote?: string
  }
): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n")
  let title = options.titleFallback
  let startIdx = 0
  if (lines[0]?.startsWith("# ")) {
    title = lines[0].slice(2).trim().replaceAll("`", "")
    startIdx = 1
    while (startIdx < lines.length && lines[startIdx]?.trim() === "") {
      startIdx += 1
    }
  }

  let body = lines.slice(startIdx).join("\n")

  body = body.replace(
    /\[([^\]]+)\]\(\.\.\/\.\.\/(arkwatch\/[^)]+)\)/g,
    (_, label: string, rel: string) => (label.includes(rel) ? `\`${rel}\`` : `${label} (\`${rel}\`)`)
  )
  body = body.replace(
    /\[([^\]]+)\]\(\.\.\/(docs\/[^)]+|config\/[^)]+)\)/g,
    (_, label: string, rel: string) => `${label} (\`${rel}\`)`
  )
  body = body.replace(
    /\]\((?:\.\/)?(0[0-9]|12)-([a-z0-9-]+)\.md(#[^)]*)?\)/g,
    (_, num: string, rest: string, anchor: string | undefined) =>
      `](/start-here/explained/${num}-${rest}/${anchor ?? ""})`
  )

  const header = fm({
    title,
    description: options.description,
    sidebar: {
      order: options.order,
    },
  })

  const banner = options.calloutNote
    ? [`:::note[Sinkronisasi Sumber: ${options.sourceRelPath}]`, options.calloutNote, ":::", ""].join("\n")
    : ""

  return [header, banner, body.trim(), ""].join("\n")
}
