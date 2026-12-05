import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parse as parseYaml } from "yaml"
import { WATCH_GLOSSARY, type WatchGlossaryEntry } from "../../../packages/shared/src/watchGlossary.ts"
import { QUANT_GLOSSARY } from "./quant-glossary.ts"
import {
  buildDataCatalogPage,
  buildDataTrapsPage,
  buildDailyPulseShapleyPage,
  buildDecisionsPage,
  buildGlassBoxPage,
  buildGlossaryIndexPage,
  buildGlossaryTermPage,
  buildHomePage,
  buildImpactMatrixPage,
  buildMasterCompassPage,
  buildMethodologiesPage,
  buildParametersPage,
  buildProtocolPage,
  buildResearchQueuePage,
  buildResultsPage,
  FORBIDDEN_EN_INDONESIAN_LEAKS,
  FORBIDDEN_PUBLIC_PATTERNS,
  GLOSSARY_I095,
  sanitizeSyncedMarkdown,
  scrubPublicResearchText,
  type Locale,
} from "./sync-pages.ts"
import type { CalibrationSummaryDoc, ResearchDecisionsDoc, SyncBundle } from "./sync-types.ts"

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const DOCS_ROOT = resolve(SCRIPT_DIR, "..")
const CONTENT_DIR = join(DOCS_ROOT, "src", "content", "docs")
const DATA_DIR = join(DOCS_ROOT, "src", "data")
const ARKWATCH_ROOT = resolve(process.env.ARKWATCH_ROOT || "d:\\remote\\ark-watch")

const EXPLAINED_DESCRIPTIONS: Readonly<Record<string, { en: string; id: string }>> = {
  "00-overview": {
    en: "Zero-to-one macro foundations overview introducing the nine indicator blocks, EOD swing workflow, and ΦARK WATCH architecture.",
    id: "Pengantar kurikulum makro dari nol yang menjelaskan sembilan blok indikator, alur swing EOD, dan arsitektur ΦARK WATCH.",
  },
  "01-block-a-policy-rates-dollar": {
    en: "Block A foundations guide covering central bank policy rates, yield curve slope, r*, and US dollar transmission.",
    id: "Panduan dasar Blok A mengenai suku bunga kebijakan bank sentral, kemiringan kurva yield, r*, dan transmisi Dolar AS.",
  },
  "02-block-b-real-yield": {
    en: "Block B foundations guide explaining US 10Y TIPS real yields, breakeven inflation, and ACM term premia.",
    id: "Panduan dasar Blok B mengenai yield riil TIPS 10Y AS, ekspektasi inflasi breakeven, dan term premium ACM.",
  },
  "03-block-c-inflation": {
    en: "Block C foundations guide covering underlying inflation persistence, Core PCE, MCT, Dallas Trimmed Mean, and inflation regimes.",
    id: "Panduan dasar Blok C mengenai persistensi inflasi inti, Core PCE, MCT, Dallas Trimmed Mean, dan rezim inflasi.",
  },
  "04-block-d-growth": {
    en: "Block D foundations guide covering real economic activity, CFNAI-MA3, Sahm Rule, jobless claims, and growth cycles.",
    id: "Panduan dasar Blok D mengenai aktivitas ekonomi riil, CFNAI-MA3, Sahm Rule, klaim pengangguran, dan siklus pertumbuhan.",
  },
  "05-block-e-liquidity-fiscal": {
    en: "Block E foundations guide explaining US Net Liquidity, TGA, ON RRP, bank reserves, SOMA operations, and global G3 liquidity.",
    id: "Panduan dasar Blok E mengenai Likuiditas Bersih AS, TGA, ON RRP, cadangan bank, operasi SOMA, dan likuiditas global G3.",
  },
  "06-block-f-stress-vol-sentiment": {
    en: "Block F foundations guide covering high-yield credit spreads, ANFCI, CMDI, VIX term structure, live MOVE bond volatility, and sentiment.",
    id: "Panduan dasar Blok F mengenai spread kredit high-yield, ANFCI, CMDI, struktur tenor VIX, volatilitas obligasi MOVE live, dan sentimen.",
  },
  "07-block-g-positioning-cot": {
    en: "Block G foundations guide explaining CFTC Commitments of Traders (TFF & Disaggregated), crowding z-scores, and futures positioning.",
    id: "Panduan dasar Blok G mengenai laporan CFTC Commitments of Traders (TFF & Disaggregated), z-score crowding, dan posisi futures.",
  },
  "08-block-h-flows": {
    en: "Block H foundations guide covering institutional flows, spot ETF demand, physical metal vaults, sovereign gold reserves, and crypto funding.",
    id: "Panduan dasar Blok H mengenai aliran dana institusional, permintaan ETF spot, stok logam fisik, cadangan emas bank sentral, dan funding kripto.",
  },
  "09-block-i-calendar-surprise": {
    en: "Block I foundations guide covering scheduled macro calendars, surprise z-scores, and the US Economic Surprise Index (ESI).",
    id: "Panduan dasar Blok I mengenai kalender rilis makro terjadwal, z-score kejutan ekonomi, dan Economic Surprise Index (ESI) AS.",
  },
  "10-market-data-provenance": {
    en: "Zero-to-one guide explaining end-of-day market data provenance, multi-provider price cross-validation, news & global events, equity breadth, and crypto derivatives.",
    id: "Panduan dari nol mengenai provenance data pasar EOD, validasi silang harga multi-penyedia, berita & peristiwa global, breadth ekuitas, dan derivatif kripto.",
  },
}

const QUANT_WORKBENCH_FILES: readonly string[] = [
  "analogues-pit.md",
  "cross-asset-systemic.md",
  "diagnostics-2025.md",
  "seasonality-gli-divergence.md",
  "events-audit-stress.md",
  "formula-api-alerts.md",
]

const INSTITUTIONAL_DESK_FILES: readonly string[] = [
  "treasury-plumbing.md",
  "global-dollar-sovereign.md",
  "crypto-institutional.md",
  "physical-commodities.md",
]

const RQ_STUDY_FILES: ReadonlyArray<{
  filename: string
  slug: string
  order: number
  titleFallback: string
  titleEn: string
  description: string
  descriptionEn: string
}> = [
  {
    filename: "rq01a_fx_long_history_pit_study_2026-12-03.md",
    slug: "rq01a-fx-long-history",
    order: 1,
    titleFallback: "Studi PIT RQ-01a: Audit Long-History DXY & GBPUSD",
    titleEn: "RQ-01a PIT Study: DXY & GBPUSD Long-History Audit",
    description: "Audit empiris PIT 1990–2026 untuk kalibrasi DXY (D7_ICE_CARRY_2S10S) dan GBPUSD (G6_DROP_RATE_ADD_CUAU).",
    descriptionEn: "Empirical 1990–2026 PIT audit calibrating DXY (D7_ICE_CARRY_2S10S) and GBPUSD (G6_DROP_RATE_ADD_CUAU).",
  },
  {
    filename: "rq02_rq03_pit_study_2026-12-02.md",
    slug: "rq02-rq03-metals-crypto",
    order: 2,
    titleFallback: "Studi PIT RQ-02 & RQ-03: Logam Mulia & Kontrol Drawdown Kripto",
    titleEn: "RQ-02 & RQ-03 PIT Study: Precious Metals & Crypto Drawdown Control",
    description: "Validasi PIT layer risiko kripto target-vol 40% + veto Pilar F/G3 (RQ-03) dan overlay defensif logam mulia (RQ-02).",
    descriptionEn: "PIT validation of the 40% target-vol crypto risk layer + Pillar F/G3 veto (RQ-03) and precious metals defensive overlay (RQ-02).",
  },
  {
    filename: "rq04_ym1_pit_study_2026-12-03.md",
    slug: "rq04-ym1-cyclical",
    order: 3,
    titleFallback: "Studi PIT RQ-04: Struktur Driver Khusus YM1 (Dow Jones 30)",
    titleEn: "RQ-04 PIT Study: YM1 (Dow Jones 30) Cyclical Driver Structure",
    description: "Evaluasi PIT 1990–2026 yang melahirkan struktur V3_CYCLICAL_PLUS_PARITY untuk YM1.",
    descriptionEn: "1990–2026 PIT evaluation establishing the V3_CYCLICAL_PLUS_PARITY driver structure for YM1.",
  },
  {
    filename: "rq05_hmm_pit_study_2026-12-02.md",
    slug: "rq05-hmm-regime",
    order: 4,
    titleFallback: "Studi PIT RQ-05: Uji Out-of-Sample 3-State Gaussian HMM",
    titleEn: "RQ-05 PIT Study: Out-of-Sample 3-State Gaussian HMM Test",
    description: "Uji out-of-sample PIT 2010–2026 terhadap 3-state GaussianHMM yang menjadi bukti penolakan untuk produksi.",
    descriptionEn: "2010–2026 out-of-sample PIT evaluation of 3-state GaussianHMM resulting in production rejection.",
  },
]

function requireFile(path: string): string {
  if (!existsSync(path)) {
    throw new Error(`Missing required source file: ${path}`)
  }
  return readFileSync(path, "utf8")
}

function writeOut(absPath: string, content: string): void {
  mkdirSync(dirname(absPath), { recursive: true })
  writeFileSync(absPath, content, "utf8")
}

function extractPublicationLagDays(pythonSource: string): Record<string, number> {
  const match = pythonSource.match(/PUBLICATION_LAG_DAYS\s*:\s*dict\[str,\s*int\]\s*=\s*\{([\s\S]*?)\n\}/)
  if (!match || !match[1]) {
    throw new Error("Could not parse publication lags from upstream calibration source")
  }
  const result: Record<string, number> = {}
  const entryRegex = /"([^"]+)"\s*:\s*(\d+)/g
  let m: RegExpExecArray | null = entryRegex.exec(match[1])
  while (m !== null) {
    result[m[1]] = Number(m[2])
    m = entryRegex.exec(match[1])
  }
  if (Object.keys(result).length === 0) {
    throw new Error("Parsed zero publication lag entries")
  }
  return result
}

function deepScrubStrings<T>(value: T, lang: Locale = "en"): T {
  if (typeof value === "string") {
    return scrubPublicResearchText(value, lang) as T
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepScrubStrings(item, lang)) as T
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const nextLang: Locale = k.endsWith("_id") ? "id" : k.endsWith("_en") ? "en" : lang
      out[k] = deepScrubStrings(v, nextLang)
    }
    return out as T
  }
  return value
}

function scrubCalibrationForPublicData(cal: CalibrationSummaryDoc): CalibrationSummaryDoc {
  const scrubbed = deepScrubStrings(cal)
  return {
    ...scrubbed,
    protocol: {
      ...scrubbed.protocol,
      engine: "Strict Point-in-Time Evaluation Framework",
    },
  }
}

function loadSyncBundle(): SyncBundle {
  const decisionsRaw = requireFile(join(ARKWATCH_ROOT, "config", "research_decisions.yaml"))
  const calibrationRaw = requireFile(join(ARKWATCH_ROOT, "docs", "research", "calibration_summary.json"))
  const paramsSignalsRaw = requireFile(join(ARKWATCH_ROOT, "config", "params_signals.yaml"))
  const paramsBlockCRaw = requireFile(join(ARKWATCH_ROOT, "config", "params_block_c.yaml"))
  const backtestPyRaw = requireFile(join(ARKWATCH_ROOT, "arkwatch", "qa", "calibration_backtest.py"))

  const decisions = parseYaml(decisionsRaw) as ResearchDecisionsDoc
  const calibration = scrubCalibrationForPublicData(JSON.parse(calibrationRaw) as CalibrationSummaryDoc)
  const paramsSignals = parseYaml(paramsSignalsRaw) as Record<string, unknown>
  const paramsBlockC = parseYaml(paramsBlockCRaw) as Record<string, unknown>
  const publicationLags = extractPublicationLagDays(backtestPyRaw)

  if (!decisions?.architecture?.layers?.length) {
    throw new Error("Invalid research decisions source: missing architecture.layers")
  }
  if (!calibration?.impact_assets?.length) {
    throw new Error("Invalid calibration summary source: missing impact_assets")
  }

  return {
    decisions,
    calibration,
    paramsSignals,
    paramsBlockC,
    publicationLags,
  }
}

function syncExplainedDocs(): { en: string[]; id: string[] } {
  const explainedIdDir = join(ARKWATCH_ROOT, "docs", "explained")
  const explainedEnDir = join(DOCS_ROOT, "src", "translations", "en", "explained")
  const explainedLocalIdDir = join(DOCS_ROOT, "src", "translations", "id", "explained")
  const files = readdirSync(explainedIdDir)
    .filter((f) => f.endsWith(".md") && f !== "12-market-intraday-foundation.md")
    .sort((a, b) => a.localeCompare(b))

  const enSlugs: string[] = []
  const idSlugs: string[] = []
  files.forEach((filename, idx) => {
    const slug = filename.replace(/\.md$/, "")
    const desc = EXPLAINED_DESCRIPTIONS[slug]
    const rawId = requireFile(join(explainedIdDir, filename))
    const sanitizedId = sanitizeSyncedMarkdown(rawId, {
      titleFallback: slug,
      description: desc?.id ?? "Panduan edukasi makro dari nol untuk memahami struktur indikator dan model ΦARK WATCH.",
      order: idx + 1,
      calloutTitle: "Catatan Kurikulum",
      calloutNote:
        "Materi kurikulum ini menjelaskan konsep makro dari nol. Untuk formula bobot aktif terkini (Kompas Utama v2, Matriks 14 Aset IMPACT, serta Lapis 1B & 2B), rujuk bagian Model Swing & Formula Aktif.",
      lang: "id",
      explained: true,
    })
    writeOut(join(CONTENT_DIR, "id", "start-here", "explained", `${slug}.md`), sanitizedId)
    idSlugs.push(`/id/start-here/explained/${slug}/`)

    const rawEn = requireFile(join(explainedEnDir, filename))
    const sanitizedEn = sanitizeSyncedMarkdown(rawEn, {
      titleFallback: slug,
      description: desc?.en ?? "Zero-to-one macro education guide explaining indicator structure and ΦARK WATCH models.",
      order: idx + 1,
      calloutTitle: "Curriculum Note",
      calloutNote:
        "This curriculum guide explains macro concepts from first principles. For active production weights (Master Compass v2, 14-Asset IMPACT Matrix, and Layers 1B & 2B), see the Swing Models & Active Formulas section.",
      lang: "en",
      explained: true,
    })
    writeOut(join(CONTENT_DIR, "start-here", "explained", `${slug}.md`), sanitizedEn)
    enSlugs.push(`/start-here/explained/${slug}/`)
  })

  const provSlug = "10-market-data-provenance"
  const provEn = requireFile(join(explainedEnDir, `${provSlug}.md`))
  const provId = requireFile(join(explainedLocalIdDir, `${provSlug}.md`))
  writeOut(join(CONTENT_DIR, "start-here", "explained", `${provSlug}.md`), provEn)
  writeOut(join(CONTENT_DIR, "id", "start-here", "explained", `${provSlug}.md`), provId)
  enSlugs.push(`/start-here/explained/${provSlug}/`)
  idSlugs.push(`/id/start-here/explained/${provSlug}/`)

  return { en: enSlugs, id: idSlugs }
}

function syncInstitutionalDeskDocs(): { en: string[]; id: string[] } {
  const desksEnDir = join(DOCS_ROOT, "src", "translations", "en", "desks")
  const desksIdDir = join(DOCS_ROOT, "src", "translations", "id", "desks")
  const enSlugs: string[] = []
  const idSlugs: string[] = []

  for (const filename of INSTITUTIONAL_DESK_FILES) {
    const slug = filename.replace(/\.md$/, "")
    const rawEn = requireFile(join(desksEnDir, filename))
    const rawId = requireFile(join(desksIdDir, filename))
    writeOut(join(CONTENT_DIR, "desks", filename), rawEn)
    writeOut(join(CONTENT_DIR, "id", "desks", filename), rawId)
    enSlugs.push(`/desks/${slug}/`)
    idSlugs.push(`/id/desks/${slug}/`)
  }

  return { en: enSlugs, id: idSlugs }
}

function syncQuantWorkbenchDocs(): { en: string[]; id: string[] } {
  const quantEnDir = join(DOCS_ROOT, "src", "translations", "en", "quant")
  const quantIdDir = join(DOCS_ROOT, "src", "translations", "id", "quant")
  const enSlugs: string[] = []
  const idSlugs: string[] = []

  for (const filename of QUANT_WORKBENCH_FILES) {
    const slug = filename.replace(/\.md$/, "")
    const rawEn = requireFile(join(quantEnDir, filename))
    const rawId = requireFile(join(quantIdDir, filename))
    writeOut(join(CONTENT_DIR, "quant", filename), rawEn)
    writeOut(join(CONTENT_DIR, "id", "quant", filename), rawId)
    enSlugs.push(`/quant/${slug}/`)
    idSlugs.push(`/id/quant/${slug}/`)
  }

  return { en: enSlugs, id: idSlugs }
}

function syncInstitutionalDeskDocs(): { en: string[]; id: string[] } {
  const desksEnDir = join(DOCS_ROOT, "src", "translations", "en", "desks")
  const desksIdDir = join(DOCS_ROOT, "src", "translations", "id", "desks")
  const enSlugs: string[] = []
  const idSlugs: string[] = []

  for (const filename of INSTITUTIONAL_DESK_FILES) {
    const slug = filename.replace(/\.md$/, "")
    const rawEn = requireFile(join(desksEnDir, filename))
    const rawId = requireFile(join(desksIdDir, filename))
    writeOut(join(CONTENT_DIR, "desks", filename), rawEn)
    writeOut(join(CONTENT_DIR, "id", "desks", filename), rawId)
    enSlugs.push(`/desks/${slug}/`)
    idSlugs.push(`/id/desks/${slug}/`)
  }

  return { en: enSlugs, id: idSlugs }
}

function syncResearchStudies(): { en: string[]; id: string[] } {
  const researchDir = join(ARKWATCH_ROOT, "docs", "research")
  const studiesEnDir = join(DOCS_ROOT, "src", "translations", "en", "studies")
  const enSlugs: string[] = []
  const idSlugs: string[] = []

  for (const study of RQ_STUDY_FILES) {
    const rawId = requireFile(join(researchDir, study.filename))
    const sanitizedId = sanitizeSyncedMarkdown(rawId, {
      titleFallback: study.titleFallback,
      description: study.description,
      order: study.order,
      calloutTitle: "Catatan Uji Empiris",
      calloutNote:
        "Laporan studi point-in-time ini menyajikan hasil evaluasi historis terverifikasi tanpa look-ahead bias.",
      lang: "id",
    })
    writeOut(join(CONTENT_DIR, "id", "backtest", "studies", `${study.slug}.md`), sanitizedId)
    idSlugs.push(`/id/backtest/studies/${study.slug}/`)

    const rawEn = requireFile(join(studiesEnDir, `${study.slug}.md`))
    const sanitizedEn = sanitizeSyncedMarkdown(rawEn, {
      titleFallback: study.titleEn,
      description: study.descriptionEn,
      order: study.order,
      calloutTitle: "Empirical Study Note",
      calloutNote:
        "This point-in-time study report presents verified historical evaluation results free of look-ahead bias.",
      lang: "en",
    })
    writeOut(join(CONTENT_DIR, "backtest", "studies", `${study.slug}.md`), sanitizedEn)
    enSlugs.push(`/backtest/studies/${study.slug}/`)
  }

  return { en: enSlugs, id: idSlugs }
}

function syncInstitutionalDeskDocs(): { en: string[]; id: string[] } {
  const desksEnDir = join(DOCS_ROOT, "src", "translations", "en", "desks")
  const desksIdDir = join(DOCS_ROOT, "src", "translations", "id", "desks")
  const enSlugs: string[] = []
  const idSlugs: string[] = []

  for (const filename of INSTITUTIONAL_DESK_FILES) {
    const slug = filename.replace(/\.md$/, "")
    const rawEn = requireFile(join(desksEnDir, filename))
    const rawId = requireFile(join(desksIdDir, filename))
    writeOut(join(CONTENT_DIR, "desks", filename), rawEn)
    writeOut(join(CONTENT_DIR, "id", "desks", filename), rawId)
    enSlugs.push(`/desks/${slug}/`)
    idSlugs.push(`/id/desks/${slug}/`)
  }

  return { en: enSlugs, id: idSlugs }
}

function generateLocalizedPages(
  bundle: SyncBundle,
  lang: Locale,
  glossaryEntries: Readonly<Record<string, WatchGlossaryEntry>>
): void {
  const baseDir = lang === "id" ? join(CONTENT_DIR, "id") : CONTENT_DIR
  const entriesList = Object.values(glossaryEntries)

  writeOut(join(baseDir, "index.mdx"), buildHomePage(bundle, lang, entriesList.length))
  writeOut(join(baseDir, "start-here", "glass-box.md"), buildGlassBoxPage(bundle, lang, entriesList.length))
  writeOut(join(baseDir, "models", "master-compass.md"), buildMasterCompassPage(bundle, lang))
  writeOut(join(baseDir, "models", "impact-matrix.md"), buildImpactMatrixPage(bundle, lang))
  writeOut(join(baseDir, "models", "daily-pulse-shapley.md"), buildDailyPulseShapleyPage(bundle, lang))
  writeOut(join(baseDir, "models", "methodologies.md"), buildMethodologiesPage(bundle, lang))
  writeOut(join(baseDir, "models", "parameters.md"), buildParametersPage(bundle, lang))
  writeOut(join(baseDir, "backtest", "protocol.md"), buildProtocolPage(bundle, lang))
  writeOut(join(baseDir, "backtest", "results.mdx"), buildResultsPage(bundle, lang))
  writeOut(join(baseDir, "glossary", "index.mdx"), buildGlossaryIndexPage(lang, entriesList.length))

  for (const entry of entriesList) {
    writeOut(join(baseDir, "glossary", `${entry.key}.md`), buildGlossaryTermPage(entry, lang, entriesList))
  }

  writeOut(join(baseDir, "governance", "decisions.md"), buildDecisionsPage(bundle, lang))
  writeOut(join(baseDir, "governance", "data-catalog.md"), buildDataCatalogPage(bundle, lang))
  writeOut(join(baseDir, "governance", "data-traps.md"), buildDataTrapsPage(bundle, lang))
  writeOut(join(baseDir, "governance", "research-queue.md"), buildResearchQueuePage(bundle, lang))
}

function collectFilesRecursive(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...collectFilesRecursive(abs))
    } else if (entry.isFile()) {
      out.push(abs)
    }
  }
  return out
}

function collectJsonStringValues(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    out.push(value)
  } else if (Array.isArray(value)) {
    for (const item of value) collectJsonStringValues(item, out)
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectJsonStringValues(v, out)
    }
  }
  return out
}

function assertPublicDocsHygiene(dirs: readonly string[]): void {
  const violations: string[] = []
  for (const dir of dirs) {
    for (const file of collectFilesRecursive(dir)) {
      const rawContent = readFileSync(file, "utf8")
      const content = file.endsWith(".mdx")
        ? rawContent
            .split("\n")
            .filter((line) => !line.trim().startsWith("import "))
            .join("\n")
        : file.endsWith(".json")
          ? collectJsonStringValues(JSON.parse(rawContent)).join("\n")
          : rawContent
      const rel = relative(DOCS_ROOT, file).replaceAll("\\", "/")
      for (const rule of FORBIDDEN_PUBLIC_PATTERNS) {
        const match = content.match(rule.regex)
        if (match) {
          violations.push(`${rel}: matched [${rule.label}] -> ${JSON.stringify(match[0])}`)
        }
      }
      const isEnglishContentPage =
        rel.startsWith("src/content/docs/") &&
        !rel.startsWith("src/content/docs/id/")
      if (isEnglishContentPage) {
        for (const rule of FORBIDDEN_EN_INDONESIAN_LEAKS) {
          const match = content.match(rule.regex)
          if (match) {
            violations.push(`${rel}: matched [${rule.label}] -> ${JSON.stringify(match[0])}`)
          }
        }
      }
    }
  }
  if (violations.length > 0) {
    throw new Error(`Public docs hygiene check failed (${violations.length} leaks):\n${violations.slice(0, 30).join("\n")}`)
  }
}

function main(): void {
  const bundle = loadSyncBundle()
  const mergedGlossary: Readonly<Record<string, WatchGlossaryEntry>> = {
    ...WATCH_GLOSSARY,
    ...QUANT_GLOSSARY,
    ...GLOSSARY_I095,
  }
  const glossaryList = Object.values(mergedGlossary).map((entry) => ({
    key: entry.key,
    stage: entry.stage,
    domain: entry.domain,
    titleId: scrubPublicResearchText(entry.titleId, "id"),
    titleEn: scrubPublicResearchText(entry.titleEn, "en"),
    plainId: scrubPublicResearchText(entry.plainId, "id"),
    plainEn: scrubPublicResearchText(entry.plainEn, "en"),
    formula: entry.formula ? scrubPublicResearchText(entry.formula, "en") : undefined,
  }))

  rmSync(CONTENT_DIR, { recursive: true, force: true })
  mkdirSync(CONTENT_DIR, { recursive: true })
  mkdirSync(DATA_DIR, { recursive: true })

  writeOut(join(DATA_DIR, "glossary.json"), `${JSON.stringify(glossaryList, null, 2)}\n`)
  writeOut(join(DATA_DIR, "calibration.json"), `${JSON.stringify(bundle.calibration, null, 2)}\n`)

  generateLocalizedPages(bundle, "id", mergedGlossary)
  generateLocalizedPages(bundle, "en", mergedGlossary)

  const explainedUrls = syncExplainedDocs()
  const quantUrls = syncQuantWorkbenchDocs()
  const deskUrls = syncInstitutionalDeskDocs()
  const studyUrls = syncResearchStudies()

  const syncMeta = {
    synced_at_utc: new Date().toISOString(),
    research_decisions_updated_at: bundle.decisions.updated_at,
    calibration_audit_date: bundle.calibration.audit_date,
    counts: {
      glossary_entries: glossaryList.length,
      explained_guides: explainedUrls.en.length,
      quant_workbench_guides: quantUrls.en.length,
      institutional_desks: deskUrls.en.length,
      pit_studies: studyUrls.en.length,
      publication_lag_series: Object.keys(bundle.publicationLags).filter((sid) => sid !== "EODHD:POLICY_BOE").length,
      active_decisions: bundle.decisions.decisions.active.length,
      superseded_decisions: bundle.decisions.decisions.superseded.length,
      methodologies: bundle.decisions.methodologies.length,
      drivers: Object.keys(bundle.decisions.driver_catalog).length,
    },
    routes: {
      base: "https://research.srikresna.tech",
      en: {
        home: "/",
        glass_box: "/start-here/glass-box/",
        explained: explainedUrls.en,
        master_compass: "/models/master-compass/",
        impact_matrix: "/models/impact-matrix/",
        daily_pulse_shapley: "/models/daily-pulse-shapley/",
        methodologies: "/models/methodologies/",
        parameters: "/models/parameters/",
        backtest_protocol: "/backtest/protocol/",
        backtest_results: "/backtest/results/",
        pit_studies: studyUrls.en,
        quant_workbench: quantUrls.en,
        institutional_desks: deskUrls.en,
        glossary_index: "/glossary/",
        glossary_pattern: "/glossary/<key>/",
        decisions: "/governance/decisions/",
        data_catalog: "/governance/data-catalog/",
        data_traps: "/governance/data-traps/",
        research_queue: "/governance/research-queue/",
      },
      id: {
        home: "/id/",
        glass_box: "/id/start-here/glass-box/",
        explained: explainedUrls.id,
        master_compass: "/id/models/master-compass/",
        impact_matrix: "/id/models/impact-matrix/",
        daily_pulse_shapley: "/id/models/daily-pulse-shapley/",
        methodologies: "/id/models/methodologies/",
        parameters: "/id/models/parameters/",
        backtest_protocol: "/id/backtest/protocol/",
        backtest_results: "/id/backtest/results/",
        pit_studies: studyUrls.id,
        quant_workbench: quantUrls.id,
        institutional_desks: deskUrls.id,
        glossary_index: "/id/glossary/",
        glossary_pattern: "/id/glossary/<key>/",
        decisions: "/id/governance/decisions/",
        data_catalog: "/id/governance/data-catalog/",
        data_traps: "/id/governance/data-traps/",
        research_queue: "/id/governance/research-queue/",
      },
    },
  }

  writeOut(join(DATA_DIR, "sync-meta.json"), `${JSON.stringify(syncMeta, null, 2)}\n`)

  assertPublicDocsHygiene([CONTENT_DIR, DATA_DIR])

  console.log(
    JSON.stringify(
      {
        status: "ok",
        hygiene: "passed",
        counts: syncMeta.counts,
      },
      null,
      2
    )
  )
}

main()
