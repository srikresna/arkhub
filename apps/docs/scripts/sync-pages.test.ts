import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  buildDailyPulseShapleyPage,
  buildHomePage,
  FORBIDDEN_EN_INDONESIAN_LEAKS,
  FORBIDDEN_PUBLIC_PATTERNS,
  sanitizeSyncedMarkdown,
  scrubPublicResearchText
} from "./sync-pages"
import type { SyncBundle } from "./sync-types"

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

  test("cleans legacy operational phrases and enforces zero EN Indonesian leaks", () => {
    const enDirty = [
      "CME Group & QuikStrike (Impersonating Client)",
      "PHILLY:ADS has only 16 DB rows; Kompas agreement was 50%.",
      "Watcher staleness applies a dedicated override in instrument_prices.",
      "Every morning it builds \"US Session Brief\" using Bobot resmi v1.",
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
  })

  test("renders production JK shock regimes, non-duplicate home titles, 6 balanced cards, and ID dot separators", () => {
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

    const homeEn = buildHomePage(mockBundle, "en", 62)
    expect(homeEn).toContain('title: "Glass-Box Quantitative Documentation"')
    expect(homeEn).toContain('  title: "ΦARK RESEARCH"')
    expect(homeEn).toContain('"Start Learning From Zero"')
    expect(homeEn).toContain("13,535 business days")
    expect(homeEn).toContain("52,835 ALFRED")
    expect(homeEn.match(/<LinkCard /g)?.length).toBe(6)

    const homeId = buildHomePage(mockBundle, "id", 62)
    expect(homeId).toContain('title: "Dokumentasi Kuantitatif Glass-Box"')
    expect(homeId).toContain('  title: "ΦARK RESEARCH"')
    expect(homeId).toContain('"Belajar Makro Dari Nol"')
    expect(homeId).toContain("13.535 hari bursa")
    expect(homeId).toContain("52.835 observasi first-print ALFRED")
    expect(homeId.match(/<LinkCard /g)?.length).toBe(6)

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

  test("contains zero code comments in docs sync scripts", () => {
    const files = [
      resolve(import.meta.dir, "sync-pages.ts"),
      resolve(import.meta.dir, "sync-arkwatch.ts"),
      resolve(import.meta.dir, "sync-pages.test.ts")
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
