import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import {
  buildDailyPulseShapleyPage,
  buildGlossaryTermPage,
  buildHomePage,
  FORBIDDEN_EN_INDONESIAN_LEAKS,
  FORBIDDEN_PUBLIC_PATTERNS,
  GLOSSARY_I095,
  sanitizeSyncedMarkdown,
  scrubPublicResearchText
} from "./sync-pages"
import { toKatexLatex } from "./sync/katex"
import { QUANT_GLOSSARY } from "./quant-glossary"
import type { SyncBundle } from "./sync-types"

const DOCS_ROOT = resolve(import.meta.dir, "..")
const CONTENT_DIR = join(DOCS_ROOT, "src", "content", "docs")

function walkFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...walkFiles(abs))
    } else if (entry.isFile()) {
      out.push(abs)
    }
  }
  return out
}

function buildValidRouteSet(files: readonly string[]): Set<string> {
  const routes = new Set<string>(["/", "/id/"])
  for (const file of files) {
    const rel = relative(CONTENT_DIR, file).replaceAll("\\", "/")
    const noExt = rel.replace(/\.(?:md|mdx)$/, "")
    if (noExt === "index") {
      routes.add("/")
    } else if (noExt.endsWith("/index")) {
      routes.add(`/${noExt.slice(0, -"/index".length)}/`)
    } else {
      routes.add(`/${noExt}/`)
    }
  }
  return routes
}

describe("public research wiki sanitizer", () => {
  test("strips internal server paths, code filenames, pragma flags, and owner approval notes", () => {
    const dirty = [
      "**Database:** `/home/kresna/ark-watch/data/arkwatch.db` (produksi, strictly read-only `?mode=ro` + `PRAGMA query_only=ON`)",
      "**Mesin PIT:** `arkwatch/qa/calibration_backtest.py` (`AsOfMarketStore`, `PUBLICATION_LAG_DAYS`)",
      "**Status Kode Produksi:** `arkwatch/signals/pillars.py` **TIDAK DIUBAH** (menunggu persetujuan desain owner).",
      "## Rekomendasi Tindak Lanjut (Menunggu Persetujuan Owner)",
      "Hasil dari `asset_impact.py` dan `config/params_signals.yaml` lulus pytest dan pyright.",
      "| `buy_and_hold` | +1,248 | — | 93,2% |",
      "Latar makro sedang ketat — hindari agresivitas."
    ].join("\n")

    const clean = scrubPublicResearchText(dirty)

    for (const rule of FORBIDDEN_PUBLIC_PATTERNS) {
      expect(rule.regex.test(clean)).toBe(false)
    }
    expect(clean).toContain("| `buy_and_hold` | +1,248 | — | 93,2% |")
    expect(clean).toContain("## Rekomendasi Tindak Lanjut")
    expect(clean).not.toContain("Menunggu Persetujuan")
    expect(clean).toContain("Latar makro sedang ketat: hindari agresivitas.")
  })

  test("omits internal Sinkronisasi Sumber banner in sanitizeSyncedMarkdown", () => {
    const out = sanitizeSyncedMarkdown("# Judul Uji\n\nIsi dari `pillars.py`.", {
      titleFallback: "Fallback",
      description: "Deskripsi `docs/research/rq01.md`",
      order: 1,
      calloutTitle: "Catatan Uji Empiris",
      calloutNote: "Ringkasan hasil PIT terverifikasi."
    })
    expect(out).not.toContain("Sinkronisasi Sumber")
    expect(out).not.toContain("pillars.py")
    expect(out).not.toContain("docs/research/")
    expect(out).toContain(":::note[Catatan Uji Empiris]")
  })

  test("preserves English prose without Indonesian scrub leaks and never corrupts .json into terminalon", () => {
    const enDirty = [
      "Applied findings to `asset_impact.py` and `pillars.py` (unit-tested).",
      "See `hmm-regime-detection.md` and `nowcast.json` plus `propositions.json`.",
      "Line with trailing em dash —\n— leading em dash continues."
    ].join("\n")

    const cleanEn = scrubPublicResearchText(enDirty, "en")
    for (const rule of FORBIDDEN_PUBLIC_PATTERNS) {
      expect(rule.regex.test(cleanEn)).toBe(false)
    }
    for (const rule of FORBIDDEN_EN_INDONESIAN_LEAKS) {
      expect(rule.regex.test(cleanEn)).toBe(false)
    }
    expect(cleanEn).not.toContain("terminalon")
    expect(cleanEn).toContain("IMPACT Matrix model")
    expect(cleanEn).toContain("6-Pillar Compass model")
    expect(cleanEn).not.toContain("—")
  })

  test("cleans legacy operational phrases, rewrites relative DATA-SPEC/BUILD-PLAN links, and enforces zero EN leaks", () => {
    const enDirty = [
      "CME Group & QuikStrike (Impersonating Client)",
      "PHILLY:ADS has only 16 DB rows; Kompas agreement was 50%.",
      "Watcher staleness applies a dedicated override in instrument_prices.",
      "Every morning it builds \"US Session Brief\" using Bobot resmi v1.",
      "See [DATA-SPEC.md](../DATA-SPEC.md) and [BUILD-PLAN.md](../BUILD-PLAN.md).",
      "FCI-G [>0 ketat / headwind PDB, <0 longgar] and rate_diff_gbp (statis) in Lapis 1B & Lapis 2B Architecture."
    ].join("\n")

    const cleanEn = scrubPublicResearchText(enDirty, "en")
    for (const rule of FORBIDDEN_PUBLIC_PATTERNS) {
      expect(rule.regex.test(cleanEn)).toBe(false)
    }
    for (const rule of FORBIDDEN_EN_INDONESIAN_LEAKS) {
      expect(rule.regex.test(cleanEn)).toBe(false)
    }
    expect(cleanEn).not.toContain("Impersonating Client")
    expect(cleanEn).not.toContain("16 DB rows")
    expect(cleanEn).toContain("Compass agreement")
    expect(cleanEn).toContain("Freshness monitoring accounts for this official release schedule")
    expect(cleanEn).toContain("Daily Macro Overview")
    expect(cleanEn).toContain("Baseline v1 weights")
    expect(cleanEn).toContain("(/models/master-compass/)")
    expect(cleanEn).toContain("(/models/methodologies/)")
    expect(cleanEn).not.toContain("../DATA-SPEC.md")
    expect(cleanEn).not.toContain("../BUILD-PLAN.md")
    expect(cleanEn).toContain("[>0 tight / GDP headwind, <0 accommodative]")
    expect(cleanEn).toContain("(static)")
    expect(cleanEn).toContain("Layer 1B & Layer 2B Architecture")
  })

  test("preserves currency literals ($150B, $50B, $25B, $B, $M) in KaTeX formulas without $1 corruption", () => {
    const page = buildGlossaryTermPage(
      {
        key: "daily_liquidity_pulse",
        stage: "main",
        domain: "macro",
        titleEn: "Daily Liquidity Plumbing",
        titleId: "Pipa Likuiditas Harian",
        plainEn: "Cash-drain trigger check.",
        plainId: "Uji pemicu cash-drain.",
        formula: "Cash_Drain_Flag = (ON_RRP < $150B) ∧ Funding_Tight ∧ (Settle_5BD ≥ $50B ∨ Net_Issuance_5D ≥ $25B) · NetLiq($B) = WALCL($M)/1000",
        foundationEn: "Reserve demand framework.",
        foundationId: "Kerangka permintaan cadangan.",
        marketImpactEn: "Tightening dollar funding.",
        marketImpactId: "Mengetatkan pendanaan dolar."
      },
      "en"
    )
    expect(page).not.toMatch(/\\\$1\b/)
    expect(page).toContain("\\$150B")
    expect(page).toContain("\\$50B")
    expect(page).toContain("\\$25B")
    expect(page).toContain("\\$B")
    expect(page).toContain("\\$M")
    expect(page).toContain("https://watch.srikresna.tech/?page=liq_plumbing")
  })

  test("converts theta-tilde and set-difference braces cleanly for KaTeX", () => {
    const shapley = toKatexLatex("φ_i = Σ_{S⊆F\\{i}} [|S|!(K−|S|−1)!/K!] · (R²_w(S∪{i}) − R²_w(S))")
    expect(shapley).toContain("\\setminus \\{i\\}")
    expect(shapley).not.toContain("\\setminus \\{i}}")
    const gfevd = toKatexLatex("TCI = (1/N) Σ_{i≠j} θ̃_{ij}^g(H)")
    expect(gfevd).toContain("\\tilde{\\theta}_{ij}^g(H)")
    expect(gfevd).not.toContain("\u0303")
  })

  test("renders production JK shock regimes, non-duplicate home titles, 7 balanced cards, and ID dot separators", () => {
    const mockBundle = {
      decisions: {
        architecture: {
          layers: []
        }
      },
      calibration: {
        protocol: {
          db_span: {
            start_date: "1973-01-01",
            end_date: "2026-12-01",
            long_business_days: 13535,
            overlap_start_date: "2026-09-02",
            overlap_end_date: "2026-12-01",
            overlap_business_days: 61
          },
          pit_coverage: {
            first_print_count: 52835,
            lag_modeled_count: 201422,
            bootstrap_d0: 500,
            bootstrap_d1: 500,
            seed: 42
          }
        },
        fast_daily_bias_protocol: {
          note_en: "Verified PIT context.",
          note_id: "Konteks PIT terverifikasi."
        }
      }
    } as unknown as SyncBundle

    const homeEn = buildHomePage(mockBundle, "en", 72)
    expect(homeEn).toContain('title: "Glass-Box Quantitative Documentation"')
    expect(homeEn).toContain('  title: "ΦARK RESEARCH"')
    expect(homeEn).toContain('"Start Learning From Zero"')
    expect(homeEn).toContain("13,535 business days")
    expect(homeEn).toContain("52,835 ALFRED")
    expect(homeEn).toContain("4. Institutional Quant Workbench")
    expect(homeEn).toContain("5. Institutional Desks (5 Desks)")
    expect(homeEn).toContain("6. Complete Glossary (72 Terms)")
    expect(homeEn).toContain("7. Governance & Data Catalog (1,200+ Series)")
    expect(homeEn.match(/<LinkCard /g)?.length).toBe(7)

    const homeId = buildHomePage(mockBundle, "id", 72)
    expect(homeId).toContain('title: "Dokumentasi Kuantitatif Glass-Box"')
    expect(homeId).toContain('  title: "ΦARK RESEARCH"')
    expect(homeId).toContain('"Belajar Makro Dari Nol"')
    expect(homeId).toContain("13.535 hari bursa")
    expect(homeId).toContain("52.835 observasi first-print ALFRED")
    expect(homeId).toContain("4. Workbench Kuantitatif Institusional")
    expect(homeId).toContain("5. Meja Institusi (5 Meja)")
    expect(homeId).toContain("6. Glosarium Lengkap (72 Istilah)")
    expect(homeId).toContain("7. Tata Kelola & Katalog Data (1.200+ Seri)")
    expect(homeId.match(/<LinkCard /g)?.length).toBe(7)

    for (const lang of ["en", "id"] as const) {
      const dailyPage = buildDailyPulseShapleyPage(mockBundle, lang)
      for (const regime of [
        "MONETARY_HAWKISH",
        "DOVISH_EASING",
        "GROWTH_UP",
        "INFLATION_SUPPLY",
        "RISK_OFF_FLIGHT",
        "QUIET"
      ]) {
        expect(dailyPage).toContain(`\`${regime}\``)
      }
      expect(dailyPage).not.toContain("MONETARY_DOVISH")
      expect(dailyPage).not.toContain("INFO_GROWTH_POSITIVE")
      expect(dailyPage).not.toContain("INFO_GROWTH_NEGATIVE")
    }
  })

  test("generated content has zero $1 corruption, zero broken internal links, zero EN Indonesian leaks, zero forbidden jargon, and 100% EN/ID parity", () => {
    expect(existsSync(CONTENT_DIR)).toBe(true)
    const files = walkFiles(CONTENT_DIR)
    expect(files.length).toBeGreaterThan(200)

    const validRoutes = buildValidRouteSet(files)
    const enRelFiles = new Set<string>()
    const idRelFiles = new Set<string>()

    const brokenLinks: string[] = []
    const dollarCorruptions: string[] = []
    const jargonViolations: string[] = []
    const indonesianLeaks: string[] = []

    const linkRe = /\[[^\]]+\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g

    for (const file of files) {
      const rel = relative(CONTENT_DIR, file).replaceAll("\\", "/")
      if (rel.startsWith("id/")) {
        idRelFiles.add(rel.slice(3))
      } else {
        enRelFiles.add(rel)
      }

      const raw = readFileSync(file, "utf8")
      const content = file.endsWith(".mdx")
        ? raw
            .split("\n")
            .filter((line) => !line.trim().startsWith("import "))
            .join("\n")
        : raw

      if (/\\\$1\b/.test(content)) {
        dollarCorruptions.push(rel)
      }

      for (const rule of FORBIDDEN_PUBLIC_PATTERNS) {
        const m = content.match(rule.regex)
        if (m) {
          jargonViolations.push(`${rel} [${rule.label}] -> ${JSON.stringify(m[0])}`)
        }
      }

      if (!rel.startsWith("id/")) {
        for (const rule of FORBIDDEN_EN_INDONESIAN_LEAKS) {
          const m = content.match(rule.regex)
          if (m) {
            indonesianLeaks.push(`${rel} [${rule.label}] -> ${JSON.stringify(m[0])}`)
          }
        }
      }

      let match: RegExpExecArray | null = linkRe.exec(content)
      while (match !== null) {
        const target = match[1] ?? ""
        if (
          target.startsWith("http://") ||
          target.startsWith("https://") ||
          target.startsWith("mailto:") ||
          target.startsWith("#")
        ) {
          match = linkRe.exec(content)
          continue
        }
        const pathOnly = target.split("#")[0]?.split("?")[0] ?? ""
        if (!pathOnly) {
          match = linkRe.exec(content)
          continue
        }
        let normalized = pathOnly
        if (pathOnly.startsWith("..")) {
          const resolved = resolve(dirname(file), pathOnly)
          normalized = `/${relative(CONTENT_DIR, resolved).replaceAll("\\", "/")}`
        } else if (!pathOnly.startsWith("/")) {
          const resolved = resolve(dirname(file), pathOnly)
          normalized = `/${relative(CONTENT_DIR, resolved).replaceAll("\\", "/")}`
        }
        if (!normalized.endsWith("/")) {
          normalized = `${normalized}/`
        }
        if (!validRoutes.has(normalized)) {
          brokenLinks.push(`${rel} -> ${target} (normalized: ${normalized})`)
        }
        match = linkRe.exec(content)
      }
    }

    expect(dollarCorruptions).toEqual([])
    expect(brokenLinks).toEqual([])
    expect(jargonViolations).toEqual([])
    expect(indonesianLeaks).toEqual([])
    expect(Array.from(enRelFiles).sort()).toEqual(Array.from(idRelFiles).sort())

    for (const quantSlug of [
      "quant/analogues-pit.md",
      "quant/cross-asset-systemic.md",
      "quant/diagnostics-2025.md",
      "quant/seasonality-gli-divergence.md",
      "quant/events-audit-stress.md",
      "quant/event-intelligence.md",
      "quant/decision-derivatives-cro.md",
      "quant/formula-api-alerts.md"
    ]) {
      expect(enRelFiles.has(quantSlug)).toBe(true)
      expect(idRelFiles.has(quantSlug)).toBe(true)
    }

    for (const i101Key of [
      "dealer_gex_zero_gamma",
      "cta_trend_pivots",
      "vol_control_deleveraging",
      "meucci_pca_neff",
      "macro_fair_value_z",
      "g7_cb_pricing_matrix",
      "biggs_credit_impulse",
      "ici_weekly_flows",
      "relative_esi_spread",
      "rv_pair_matrix"
    ]) {
      expect(enRelFiles.has(`glossary/${i101Key}.md`)).toBe(true)
      expect(idRelFiles.has(`glossary/${i101Key}.md`)).toBe(true)
    }

    for (const key of Object.keys(QUANT_GLOSSARY)) {
      expect(enRelFiles.has(`glossary/${key}.md`)).toBe(true)
      expect(idRelFiles.has(`glossary/${key}.md`)).toBe(true)
    }

    for (const deskSlug of [
      "desks/treasury-plumbing.md",
      "desks/global-dollar-sovereign.md",
      "desks/g8-fx-central-banks.md",
      "desks/crypto-institutional.md",
      "desks/physical-commodities.md"
    ]) {
      expect(enRelFiles.has(deskSlug)).toBe(true)
      expect(idRelFiles.has(deskSlug)).toBe(true)
    }

    const validWatchPages = new Set([
      "risk_vol",
      "liq_plumbing",
      "liq_fiscal",
      "liq_global",
      "flow_crypto",
      "flow_cme",
      "flow_etf",
      "desk_plumbing",
      "desk_global_fx",
      "desk_crypto_inst",
      "desk_commodities"
    ])
    const expectedI095Keys = [
      "vvix_cor_vol",
      "ofr_stfm_fsi",
      "primary_dealer_capacity",
      "fiscal_mts_allotments",
      "mof_jp_weekly_flows",
      "tic_capital_flows",
      "imf_cofer_irfcl",
      "deribit_dvol_skew",
      "cme_rnsk_basis_momentum",
      "comex_registered_eligible",
      "fx_xccy_cip_basis",
      "stablecoin_onchain_mvrv",
      "treasury_basis_trade_squeeze"
    ]
    expect(Object.keys(GLOSSARY_I095).sort()).toEqual([...expectedI095Keys].sort())
    for (const key of expectedI095Keys) {
      expect(enRelFiles.has(`glossary/${key}.md`)).toBe(true)
      expect(idRelFiles.has(`glossary/${key}.md`)).toBe(true)
      for (const relPath of [`glossary/${key}.md`, `id/glossary/${key}.md`]) {
        const md = readFileSync(join(CONTENT_DIR, relPath), "utf8")
        const watchMatch = md.match(/https:\/\/watch\.srikresna\.tech\/\?page=([a-z0-9_]+)/)
        expect(watchMatch?.[1]).toBeDefined()
        expect(validWatchPages.has(watchMatch?.[1] ?? "")).toBe(true)
      }
    }

    for (const catalogRel of ["governance/data-catalog.md", "id/governance/data-catalog.md"]) {
      const catalogMd = readFileSync(join(CONTENT_DIR, catalogRel), "utf8")
      const isId = catalogRel.startsWith("id/")
      expect(catalogMd).not.toContain("268+")
      expect(catalogMd).not.toContain("600+")
      expect(catalogMd).not.toContain("750+")
      expect(catalogMd).not.toContain("900+")
      for (const token of [
        isId ? "1.200+" : "1,200+",
        isId ? "1.271" : "1,271",
        "28",
        "30+",
        "39",
        "22",
        "13/13",
        "RBNZ",
        "WCSSTUS1",
        "BoE SONIA OIS",
        "JSDA",
        "BIS SDMX v2",
        "ECB Data Portal",
        "BoE IADB",
        "Japan MoF",
        "US Treasury TIC",
        "IMF SDMX 3.0",
        "Deribit Public v2",
        "Coin Metrics Community v4",
        "COMEX Daily Stocks",
        "EIA API v2",
        "31",
        "CFETS",
        "ZILLOW:US_ZORI",
        "ICI:FLOW_TOTAL_M",
        "DIY:REGIONAL_FED_MFG_5",
        "FRED:WEI",
        "EODHD:SOV_CDS_",
        "EUU/6E",
        "Biggs"
      ]) {
        expect(catalogMd).toContain(token)
      }
    }
  }, 15000)

  test("contains zero code comments in docs sync scripts, config, and components", () => {
    const syncDir = resolve(import.meta.dir, "sync")
    const syncModuleFiles = readdirSync(syncDir)
      .filter((name) => name.endsWith(".ts"))
      .map((name) => resolve(syncDir, name))
    const files = [
      resolve(import.meta.dir, "sync-pages.ts"),
      resolve(import.meta.dir, "sync-arkwatch.ts"),
      resolve(import.meta.dir, "sync-pages.test.ts"),
      resolve(import.meta.dir, "quant-glossary.ts"),
      ...syncModuleFiles,
      resolve(DOCS_ROOT, "astro.config.mjs"),
      resolve(DOCS_ROOT, "src", "components", "GlossaryBrowser.tsx")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const file of files) {
      const content = readFileSync(file, "utf8")
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})
