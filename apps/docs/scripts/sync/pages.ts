import type { SyncBundle } from "../sync-types.ts"
import { fm, formatInt, PILLAR_FORMULAS, prefix, type Locale } from "./constants.ts"
import { scrubExplainedContent, scrubPublicResearchText } from "./sanitize.ts"

export function buildHomePage(bundle: SyncBundle, lang: Locale, glossaryCount: number): string {
  const p = prefix(lang)
  const isEn = lang === "en"
  const span = bundle.calibration.protocol.db_span
  const pit = bundle.calibration.protocol.pit_coverage
  const title = isEn ? "Glass-Box Quantitative Documentation" : "Dokumentasi Kuantitatif Glass-Box"
  const tagline = isEn
    ? "Transparent EOD-first quantitative documentation, active formulas, strict point-in-time backtests (1973–2026), and complete institutional glossary for ΦARK WATCH."
    : "Dokumentasi kuantitatif Glass-Box EOD-first, formula model aktif, bukti backtest point-in-time (1973–2026), dan glosarium institusional lengkap untuk ΦARK WATCH."

  const frontmatter = [
    "---",
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(tagline)}`,
    "template: splash",
    "hero:",
    `  title: ${JSON.stringify("ΦARK RESEARCH")}`,
    `  tagline: ${JSON.stringify(tagline)}`,
    "  actions:",
    "    - text: " + JSON.stringify(isEn ? "Read Glass-Box Philosophy" : "Baca Filosofi Glass-Box"),
    `      link: ${JSON.stringify(`${p}/start-here/glass-box/`)}`,
    "      icon: right-arrow",
    "    - text: " + JSON.stringify(isEn ? "Start Learning From Zero" : "Belajar Makro Dari Nol"),
    `      link: ${JSON.stringify(`${p}/start-here/explained/00-overview/`)}`,
    "      variant: secondary",
    "      icon: open-book",
    "    - text: " + JSON.stringify(isEn ? "Open ΦARK WATCH Terminal" : "Buka Terminal ΦARK WATCH"),
    `      link: "https://watch.srikresna.tech/?page=overview"`,
    "      variant: minimal",
    "      icon: external",
    "---",
    "",
  ].join("\n")

  const cards = isEn
    ? [
        {
          title: "1. Start Here: Glass-Box & Foundations",
          href: `${p}/start-here/glass-box/`,
          body: "Glass-Box architecture, strict layer separation, and the zero-to-one macro curriculum covering Blocks A–I and EOD market data provenance.",
        },
        {
          title: "2. Swing Models & Active Formulas",
          href: `${p}/models/master-compass/`,
          body: "Master Compass v2 (Pillars A–F), Dalio Quadrant v2, 39-Asset IMPACT matrix (14 core + 25 G8 FX pairs) with I-075/RQ-01a/RQ-04 calibration, Daily Pulse (Layer 1B), and Exact Shapley R² (Layer 2B).",
        },
        {
          title: "3. Empirical Evidence & PIT Backtests",
          href: `${p}/backtest/results/`,
          body: `${span.start_date} to ${span.end_date} (${formatInt(span.long_business_days, lang)} business days), ${formatInt(pit.first_print_count, lang)} ALFRED first-print vintages, Newey-West HAC, block bootstrap, BH-FDR, and studies RQ-01a through RQ-05.`,
        },
        {
          title: "4. Institutional Quant Workbench",
          href: `${p}/quant/analogues-pit/`,
          body: "1973–2026 Regime Analogues (Mahalanobis/RBP), Cross-Asset Correlation & GFEVD Spillover, PSY BSADF & BIS-105 FX, Seasonality, GLI 0–100, Positioning Divergence, Event-Study CAR, 16-Anchor Macro Fair-Value, CRO Risk, & Formula Lab.",
        },
        {
          title: "5. Institutional Desks (5 Desks)",
          href: `${p}/desks/treasury-plumbing/`,
          body: "Five specialized desks: Treasury Plumbing & Vol, Global Dollar & 7-Pair XCCY CIP, G8 FX & Central Banks (8 G8 / 39 Global CBs, 13/13 official CB RSS feeds), Crypto Institutional (Deribit & On-Chain), and Physical Commodities & Energy.",
        },
        {
          title: `6. Complete Glossary (${glossaryCount} Terms)`,
          href: `${p}/glossary/`,
          body: "Complete bilingual reference with direct links for every macro metric, pillar, institutional flow signal, G8 FX & central-bank term, quant diagnostic, and data audit stage.",
        },
        {
          title: "7. Governance & Data Catalog (1,200+ Series)",
          href: `${p}/governance/data-catalog/`,
          body: "Active model decisions, 1,271 live active series across 28 raw domains and 30+ Tier 0–2 official providers (8 G8 / 39 Global CBs, 22 Multi-Country ESI economies, 31 CFTC COT contracts, BIS, IMF, OFR, Deribit, COMEX, EIA), release lags, and research queue.",
        },
      ]
    : [
        {
          title: "1. Mulai Dari Sini (Glass-Box & Dasar)",
          href: `${p}/start-here/glass-box/`,
          body: "Filosofi Glass-Box, pemisahan empat lapis analitik, serta kurikulum makro dari nol untuk Blok A–I dan provenance data pasar EOD.",
        },
        {
          title: "2. Model Swing & Formula Aktif",
          href: `${p}/models/master-compass/`,
          body: "Kompas Utama v2 (Pilar A–F), Kuadran Dalio v2, Matriks 39 Aset IMPACT (14 inti + 25 pasangan FX G8) beserta kalibrasi I-075/RQ-01a/RQ-04, Lapis 1B Daily Pulse, dan Lapis 2B Exact Shapley R².",
        },
        {
          title: "3. Bukti Empiris & Backtest PIT",
          href: `${p}/backtest/results/`,
          body: `Rentang ${span.start_date} s.d. ${span.end_date} (${formatInt(span.long_business_days, lang)} hari bursa), ${formatInt(pit.first_print_count, lang)} observasi first-print ALFRED, Newey-West HAC, block bootstrap, BH-FDR, dan studi RQ-01a hingga RQ-05.`,
        },
        {
          title: "4. Workbench Kuantitatif Institusional",
          href: `${p}/quant/analogues-pit/`,
          body: "Analog Rezim 1973–2026 (Mahalanobis/RBP), Korelasi Lintas Aset & Spillover GFEVD, PSY BSADF & FX BIS-105, Musiman, Siklus GLI 0–100, Divergensi Posisi, Event-Study CAR, Macro Fair-Value 16 Jangkar, Risiko CRO, & Lab Formula.",
        },
        {
          title: "5. Meja Institusi (5 Meja)",
          href: `${p}/desks/treasury-plumbing/`,
          body: "Lima meja spesialis: Plumbing Treasury & Volatilitas, Dolar Global & Basis XCCY CIP 7-Pasangan, FX G8 & Bank Sentral (8 CB G8 / 39 CB Global, 13/13 umpan RSS resmi CB), Kripto Institusional (Deribit & On-Chain), serta Komoditas Fisik & Energi.",
        },
        {
          title: `6. Glosarium Lengkap (${glossaryCount} Istilah)`,
          href: `${p}/glossary/`,
          body: "Referensi bilingual lengkap dengan tautan langsung per istilah untuk seluruh metrik makro, pilar, aliran institusional, istilah FX G8 & bank sentral, diagnostik kuantitatif, dan audit data.",
        },
        {
          title: "7. Tata Kelola & Katalog Data (1.200+ Seri)",
          href: `${p}/governance/data-catalog/`,
          body: "Keputusan model aktif, 1.271 seri aktif live lintas 28 domain mentah dan 30+ penyedia resmi Tier 0–2 (8 CB G8 / 39 CB Global, 22 ekonomi ESI multi-negara, 31 kontrak CFTC COT, BIS, IMF, OFR, Deribit, COMEX, EIA), jeda publikasi, dan antrean riset.",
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

export function buildGlassBoxPage(bundle: SyncBundle, lang: Locale, glossaryCount = 72): string {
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
      const title = scrubPublicResearchText(isEn ? layer.title_en : layer.title_id, lang)
      const role = scrubPublicResearchText(isEn ? layer.role_en : layer.role_id, lang)
      const formula = scrubPublicResearchText(
        isEn ? (layer.formula_summary_en ?? layer.formula_summary) : layer.formula_summary,
        lang
      )
      const rationale = scrubPublicResearchText(isEn ? layer.rationale_en : layer.rationale_id, lang)
      const boundary = scrubPublicResearchText(isEn ? layer.boundary_note_en : layer.boundary_note_id, lang)
      const refs = layer.references.map((r) => `- ${scrubPublicResearchText(r, lang)}`).join("\n")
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
    '  T0["Tier-0 Official Agencies<br/>Fed, NY Fed, FRED/ALFRED,<br/>ECB, BoE, BoJ, BIS, CFTC, FINRA, OFR"] --> STORE["Verified Historical Data Store<br/>Append-Only Official Vintages"]',
    '  T1["Tier-1 Cross-Validation<br/>Market & EOD Price Feeds"] --> STORE',
    '  T2["Tier-2 Secondary Feeds<br/>Options, ETF Flows, Sentiment"] --> STORE',
    '  STORE --> L1["Layer 1: Master Compass v2<br/>Pillars A-F + Dalio v2"]',
    '  STORE --> L1B["Layer 1B: Daily Pulse<br/>JK Shock + Repo Plumbing"]',
    '  STORE --> L2["Layer 2: IMPACT 39 Assets<br/>14 Core + 25 G8 FX Pairs"]',
    '  STORE --> L2B["Layer 2B: Shapley R2 D=0<br/>+ Fast Daily Bias 1-5D"]',
    '  L1 --> UI["watch.srikresna.tech<br/>Interactive Terminal"]',
    '  L1B --> UI',
    '  L2 --> UI',
    '  L2B --> UI',
    '  STORE -. "Strict PIT Backtest<br/>1973-2026" .-> WIKI["research.srikresna.tech<br/>Quantitative Research Wiki"]',
    "```",
  ].join("\n")

  return [
    header,
    scrubPublicResearchText(isEn ? arch.philosophy_en : arch.philosophy_id, lang),
    "",
    `:::note[${isEn ? "Probabilistic Boundary" : "Batas Probabilistik"}]`,
    scrubPublicResearchText(isEn ? arch.probabilistic_boundary_en : arch.probabilistic_boundary_id, lang),
    ":::",
    "",
    `## ${isEn ? "End-to-End Analytical Flow" : "Alur Analitik End-to-End"}`,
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
      ? `- [Master Compass v2 & Dalio Quadrant](${p}/models/master-compass/): Pillar A–F equations and weights\n- [Macro Foundations Curriculum](${p}/start-here/explained/00-overview/): Zero-to-one educational guide covering Blocks A–I and EOD provenance\n- [39-Asset IMPACT Matrix & I-075](${p}/models/impact-matrix/): Asset-specific scoring (14 core + 25 G8 FX pairs) and risk overlays\n- [Institutional Quant Workbench](${p}/quant/analogues-pit/): Historical Regime Analogues, GFEVD Spillover, BSADF, BIS-105 FX, Seasonality, GLI, & Event-Study CAR\n- [Institutional Desks (5 Desks)](${p}/desks/treasury-plumbing/): Treasury Plumbing, Global Dollar, G8 FX & Central Banks, Crypto Institutional, & Physical Commodities\n- [Empirical PIT Results (1973–2026)](${p}/backtest/results/): Verified Sharpe, IC, HAC, and BH-FDR evidence\n- [Complete Glossary](${p}/glossary/): Definitions for all ${glossaryCount} system terms\n- [Open Today's Overview in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)`
      : `- [Kompas Utama v2 & Kuadran Dalio](${p}/models/master-compass/): Rumus dan bobot Pilar A–F\n- [Matriks 39 Aset IMPACT & I-075](${p}/models/impact-matrix/): Skor per aset (14 inti + 25 pasangan FX G8) dan layer risiko\n- [Workbench Kuantitatif Institusional](${p}/quant/analogues-pit/): Analog Rezim Historis, Spillover GFEVD, BSADF, FX BIS-105, Musiman, GLI, & Event-Study CAR\n- [Meja Institusi (5 Meja)](${p}/desks/treasury-plumbing/): Plumbing Treasury, Dolar Global, FX G8 & Bank Sentral, Kripto Institusional, & Komoditas Fisik\n- [Hasil Empiris PIT (1973–2026)](${p}/backtest/results/): Bukti Sharpe, IC, HAC, dan BH-FDR\n- [Panduan Belajar Dari Nol](${p}/start-here/explained/00-overview/): Kurikulum dasar Blok A–I dan provenance EOD\n- [Glosarium Lengkap](${p}/glossary/): Definisi lengkap ${glossaryCount} istilah sistem\n- [Buka Overview Hari Ini di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview)`,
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
      const title = scrubPublicResearchText(isEn ? spec.name_en : spec.name_id, lang)
      const rationale = scrubPublicResearchText(isEn ? spec.rationale_en : spec.rationale_id, lang)
      const refs = spec.references.map((r) => `- ${scrubPublicResearchText(r, lang)}`).join("\n")
      return [
        `### ${isEn ? "Pillar" : "Pilar"} ${key} (${formula.weight}): ${title}`,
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
    `| \`score ≥ +0.30\` | **RISK-ON** | ${isEn ? "Accommodative macro backdrop supporting cyclical risk exposure" : "Latar makro akomodatif yang menopang eksposur aset risiko siklikal"} |`,
    `| \`−0.30 < score < +0.30\` | **NEUTRAL / TRANSITION** | ${isEn ? "Mixed pillar alignment; avoid directional extrapolation from broad score alone" : "Pilar saling berlawanan atau zona transisi; hindari ekstrapolasi arah dari skor agregat saja"} |`,
    `| \`score ≤ −0.30\` | **RISK-OFF** | ${isEn ? "Restrictive policy, liquidity contraction, or elevated credit stress" : "Kebijakan restriktif, kontraksi likuiditas, atau stres kredit meningkat"} |`,
    "",
    `:::caution[${isEn ? "Empirical Boundary: Do Not Apply Linearly to XAUUSD" : "Batas Empiris: Jangan Terapkan Linear ke XAUUSD"}]`,
    scrubPublicResearchText(
      isEn ? bundle.calibration.kompas_utama.xauusd_warning_en : bundle.calibration.kompas_utama.xauusd_warning_id,
      lang
    ),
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
      ? `See full 1973–2026 empirical quadrant returns on [PIT Backtest Results](${p}/backtest/results/) or inspect live pillar readings on [Regime Compass & Dalio in ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass).`
      : `Lihat statistik return historis 1973–2026 tiap kuadran pada halaman [Hasil Backtest PIT](${p}/backtest/results/) atau pantau bacaan pilar live pada [Kompas Rezim & Dalio di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass).`,
    "",
  ].join("\n")
}

export function sanitizeSyncedMarkdown(
  raw: string,
  options: {
    titleFallback: string
    description: string
    order: number
    calloutTitle?: string
    calloutNote?: string
    lang?: Locale
    explained?: boolean
  }
): string {
  const lang = options.lang ?? "id"
  const lines = raw.replace(/\r\n/g, "\n").split("\n")
  let title = options.titleFallback
  let startIdx = 0
  if (lines[0]?.startsWith("# ")) {
    title = scrubPublicResearchText(lines[0].slice(2).trim().replaceAll("`", ""), lang)
    startIdx = 1
    while (startIdx < lines.length && lines[startIdx]?.trim() === "") {
      startIdx += 1
    }
  }

  const rawBody = lines.slice(startIdx).join("\n")
  const preBody = options.explained ? scrubExplainedContent(rawBody, lang) : rawBody
  const body = scrubPublicResearchText(preBody, lang)

  const header = fm({
    title,
    description: scrubPublicResearchText(options.description, lang),
    sidebar: {
      order: options.order,
    },
  })

  const banner = options.calloutNote
    ? [
        `:::note[${options.calloutTitle ?? (lang === "en" ? "Methodology Note" : "Catatan Metodologi")}]`,
        scrubPublicResearchText(options.calloutNote, lang),
        ":::",
        "",
      ].join("\n")
    : ""

  return [header, banner, body, ""].join("\n")
}
