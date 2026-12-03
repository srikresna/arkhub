import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parse as parseYaml } from "yaml"
import { WATCH_GLOSSARY } from "../../../packages/shared/src/watchGlossary.ts"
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
  sanitizeSyncedMarkdown,
  type Locale,
} from "./sync-pages.ts"
import type { CalibrationSummaryDoc, ResearchDecisionsDoc, SyncBundle } from "./sync-types.ts"

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const DOCS_ROOT = resolve(SCRIPT_DIR, "..")
const CONTENT_DIR = join(DOCS_ROOT, "src", "content", "docs")
const DATA_DIR = join(DOCS_ROOT, "src", "data")
const ARKWATCH_ROOT = resolve(process.env.ARKWATCH_ROOT || "d:\\remote\\ark-watch")

const RQ_STUDY_FILES: ReadonlyArray<{
  filename: string
  slug: string
  order: number
  titleFallback: string
  description: string
}> = [
  {
    filename: "rq01a_fx_long_history_pit_study_2026-12-03.md",
    slug: "rq01a-fx-long-history",
    order: 1,
    titleFallback: "Studi PIT RQ-01a: Audit Long-History DXY & GBPUSD",
    description: "Audit empiris PIT 1990–2026 untuk kalibrasi DXY (D7_ICE_CARRY_2S10S) dan GBPUSD (G6_DROP_RATE_ADD_CUAU).",
  },
  {
    filename: "rq02_rq03_pit_study_2026-12-02.md",
    slug: "rq02-rq03-metals-crypto",
    order: 2,
    titleFallback: "Studi PIT RQ-02 & RQ-03: Logam Mulia & Kontrol Drawdown Kripto",
    description: "Validasi PIT layer risiko kripto target-vol 40% + veto Pilar F/G3 (RQ-03) dan overlay defensif logam mulia (RQ-02).",
  },
  {
    filename: "rq04_ym1_pit_study_2026-12-03.md",
    slug: "rq04-ym1-cyclical",
    order: 3,
    titleFallback: "Studi PIT RQ-04: Struktur Driver Khusus YM1 (Dow Jones 30)",
    description: "Evaluasi PIT 1990–2026 yang melahirkan struktur V3_CYCLICAL_PLUS_PARITY untuk YM1.",
  },
  {
    filename: "rq05_hmm_pit_study_2026-12-02.md",
    slug: "rq05-hmm-regime",
    order: 4,
    titleFallback: "Studi PIT RQ-05: Uji Out-of-Sample 3-State Gaussian HMM",
    description: "Uji out-of-sample PIT 2010–2026 terhadap 3-state GaussianHMM yang menjadi bukti penolakan untuk produksi.",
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
    throw new Error("Could not parse PUBLICATION_LAG_DAYS from calibration_backtest.py")
  }
  const result: Record<string, number> = {}
  const entryRegex = /"([^"]+)"\s*:\s*(\d+)/g
  let m: RegExpExecArray | null = entryRegex.exec(match[1])
  while (m !== null) {
    result[m[1]] = Number(m[2])
    m = entryRegex.exec(match[1])
  }
  if (Object.keys(result).length === 0) {
    throw new Error("Parsed zero entries from PUBLICATION_LAG_DAYS")
  }
  return result
}

function loadSyncBundle(): SyncBundle {
  const decisionsRaw = requireFile(join(ARKWATCH_ROOT, "config", "research_decisions.yaml"))
  const calibrationRaw = requireFile(join(ARKWATCH_ROOT, "docs", "research", "calibration_summary.json"))
  const paramsSignalsRaw = requireFile(join(ARKWATCH_ROOT, "config", "params_signals.yaml"))
  const paramsBlockCRaw = requireFile(join(ARKWATCH_ROOT, "config", "params_block_c.yaml"))
  const backtestPyRaw = requireFile(join(ARKWATCH_ROOT, "arkwatch", "qa", "calibration_backtest.py"))

  const decisions = parseYaml(decisionsRaw) as ResearchDecisionsDoc
  const calibration = JSON.parse(calibrationRaw) as CalibrationSummaryDoc
  const paramsSignals = parseYaml(paramsSignalsRaw) as Record<string, unknown>
  const paramsBlockC = parseYaml(paramsBlockCRaw) as Record<string, unknown>
  const publicationLags = extractPublicationLagDays(backtestPyRaw)

  if (!decisions?.architecture?.layers?.length) {
    throw new Error("Invalid research_decisions.yaml: missing architecture.layers")
  }
  if (!calibration?.impact_assets?.length) {
    throw new Error("Invalid calibration_summary.json: missing impact_assets")
  }

  return {
    decisions,
    calibration,
    paramsSignals,
    paramsBlockC,
    publicationLags,
  }
}

function syncExplainedDocs(): string[] {
  const explainedDir = join(ARKWATCH_ROOT, "docs", "explained")
  const files = readdirSync(explainedDir)
    .filter((f) => f.endsWith(".md"))
    .sort((a, b) => a.localeCompare(b))

  const slugs: string[] = []
  files.forEach((filename, idx) => {
    const raw = requireFile(join(explainedDir, filename))
    const slug = filename.replace(/\.md$/, "")
    const sanitized = sanitizeSyncedMarkdown(raw, {
      titleFallback: slug,
      description: `Panduan edukasi makro dari nol (${slug}) disinkronkan dari ark-watch/docs/explained/${filename}.`,
      order: idx + 1,
      sourceRelPath: `docs/explained/${filename}`,
      calloutNote:
        "Materi kurikulum edukasi ini disinkronkan otomatis dari `ark-watch`. Untuk formula bobot produksi terkini (Kompas Utama v2, 14 Aset IMPACT I-075/RQ-01a/RQ-04, serta Lapis 1B & 2B), rujuk bagian Model & Formula Aktif.",
    })
    writeOut(join(CONTENT_DIR, "start-here", "explained", `${slug}.md`), sanitized)
    slugs.push(`/start-here/explained/${slug}/`)
  })

  return slugs
}

function syncResearchStudies(): string[] {
  const researchDir = join(ARKWATCH_ROOT, "docs", "research")
  const slugs: string[] = []

  for (const study of RQ_STUDY_FILES) {
    const raw = requireFile(join(researchDir, study.filename))
    const sanitized = sanitizeSyncedMarkdown(raw, {
      titleFallback: study.titleFallback,
      description: study.description,
      order: study.order,
      sourceRelPath: `docs/research/${study.filename}`,
      calloutNote:
        "Laporan studi PIT ini disinkronkan langsung dari arsip riset `ark-watch` dengan mode database read-only tanpa modifikasi angka.",
    })
    writeOut(join(CONTENT_DIR, "backtest", "studies", `${study.slug}.md`), sanitized)
    slugs.push(`/backtest/studies/${study.slug}/`)
  }

  return slugs
}

function generateLocalizedPages(bundle: SyncBundle, lang: Locale, glossaryEntries: typeof WATCH_GLOSSARY): void {
  const baseDir = lang === "id" ? join(CONTENT_DIR, "id") : CONTENT_DIR
  const entriesList = Object.values(glossaryEntries)

  writeOut(join(baseDir, "index.mdx"), buildHomePage(bundle, lang, entriesList.length))
  writeOut(join(baseDir, "start-here", "glass-box.md"), buildGlassBoxPage(bundle, lang))
  writeOut(join(baseDir, "models", "master-compass.md"), buildMasterCompassPage(bundle, lang))
  writeOut(join(baseDir, "models", "impact-matrix.md"), buildImpactMatrixPage(bundle, lang))
  writeOut(join(baseDir, "models", "daily-pulse-shapley.md"), buildDailyPulseShapleyPage(bundle, lang))
  writeOut(join(baseDir, "models", "methodologies.md"), buildMethodologiesPage(bundle, lang))
  writeOut(join(baseDir, "models", "parameters.md"), buildParametersPage(bundle, lang))
  writeOut(join(baseDir, "backtest", "protocol.md"), buildProtocolPage(bundle, lang))
  writeOut(join(baseDir, "backtest", "results.mdx"), buildResultsPage(bundle, lang))
  writeOut(join(baseDir, "glossary", "index.mdx"), buildGlossaryIndexPage(lang, entriesList.length))

  for (const entry of entriesList) {
    writeOut(join(baseDir, "glossary", `${entry.key}.md`), buildGlossaryTermPage(entry, lang))
  }

  writeOut(join(baseDir, "governance", "decisions.md"), buildDecisionsPage(bundle, lang))
  writeOut(join(baseDir, "governance", "data-catalog.md"), buildDataCatalogPage(bundle, lang))
  writeOut(join(baseDir, "governance", "data-traps.md"), buildDataTrapsPage(bundle, lang))
  writeOut(join(baseDir, "governance", "research-queue.md"), buildResearchQueuePage(bundle, lang))
}

function main(): void {
  const bundle = loadSyncBundle()
  const glossaryList = Object.values(WATCH_GLOSSARY).map((entry) => ({
    key: entry.key,
    stage: entry.stage,
    domain: entry.domain,
    titleId: entry.titleId,
    titleEn: entry.titleEn,
    plainId: entry.plainId,
    plainEn: entry.plainEn,
    formula: entry.formula,
  }))

  rmSync(CONTENT_DIR, { recursive: true, force: true })
  mkdirSync(CONTENT_DIR, { recursive: true })
  mkdirSync(DATA_DIR, { recursive: true })

  writeOut(join(DATA_DIR, "glossary.json"), `${JSON.stringify(glossaryList, null, 2)}\n`)
  writeOut(join(DATA_DIR, "calibration.json"), `${JSON.stringify(bundle.calibration, null, 2)}\n`)

  generateLocalizedPages(bundle, "id", WATCH_GLOSSARY)
  generateLocalizedPages(bundle, "en", WATCH_GLOSSARY)

  const explainedUrls = syncExplainedDocs()
  const studyUrls = syncResearchStudies()

  const syncMeta = {
    synced_at_utc: new Date().toISOString(),
    arkwatch_root: ARKWATCH_ROOT,
    research_decisions_updated_at: bundle.decisions.updated_at,
    calibration_audit_date: bundle.calibration.audit_date,
    counts: {
      glossary_entries: glossaryList.length,
      explained_guides: explainedUrls.length,
      pit_studies: studyUrls.length,
      publication_lag_series: Object.keys(bundle.publicationLags).length,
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
        explained: explainedUrls,
        master_compass: "/models/master-compass/",
        impact_matrix: "/models/impact-matrix/",
        daily_pulse_shapley: "/models/daily-pulse-shapley/",
        methodologies: "/models/methodologies/",
        parameters: "/models/parameters/",
        backtest_protocol: "/backtest/protocol/",
        backtest_results: "/backtest/results/",
        pit_studies: studyUrls,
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
        master_compass: "/id/models/master-compass/",
        impact_matrix: "/id/models/impact-matrix/",
        daily_pulse_shapley: "/id/models/daily-pulse-shapley/",
        methodologies: "/id/models/methodologies/",
        parameters: "/id/models/parameters/",
        backtest_protocol: "/id/backtest/protocol/",
        backtest_results: "/id/backtest/results/",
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

  console.log(
    JSON.stringify(
      {
        status: "ok",
        arkwatch_root: ARKWATCH_ROOT,
        counts: syncMeta.counts,
      },
      null,
      2
    )
  )
}

main()
