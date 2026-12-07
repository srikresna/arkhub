import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import type { QuantEventBucketSlice, QuantSovereignGbond, QuantUpcomingNowcastItem } from "@/lib/api"
import {
  buildCross10yChips,
  extractSovereign30yMeta
} from "./QuantSovereignGbondPanel"
import {
  pickNowcastSources,
  resolveNowcastItemUnit
} from "./QuantEventIntelligenceCard"
import { QuantEventStudyTables } from "./QuantEventStudyTables"
import {
  isImpactAssetSymbol,
  resolveEventStudyAssetAction
} from "./quantUiHelpers"
import {
  deriveDetailWindowMeta,
  formatSummaryWindowBadge,
  formatWindowParityNote
} from "./QuantRevisionsTab"

describe("WARN 2.6 QuantSovereignGbondPanel CN 30Y and US-CN/US-ID 10Y chips", () => {
  test("includes US-CN 10Y and US-ID 10Y chips alongside G10 cross spreads", () => {
    const spreads = {
      btpBund10y: null,
      oatBund10y: null,
      usAu2yCarry: null,
      usCa2yCarry: null,
      usDe10y: { asOf: "2026-04-17", valueBp: 180, chg20dBp: 5, z60d: 0.4, state: "NEUTRAL", nObs: 60 },
      usJp10y: { asOf: "2026-04-17", valueBp: 290, chg20dBp: -2, z60d: -0.1, state: "NEUTRAL", nObs: 60 },
      usUk10y: { asOf: "2026-04-17", valueBp: -15, chg20dBp: 3, z60d: 0.2, state: "NEUTRAL", nObs: 60 },
      usCh10y: { asOf: "2026-04-17", valueBp: 380, chg20dBp: 1, z60d: 0.1, state: "NEUTRAL", nObs: 60 },
      usCn10y: { asOf: "2026-04-17", valueBp: 255, chg20dBp: 8, z60d: 0.9, state: "WIDE", nObs: 60 },
      usId10y: { asOf: "2026-04-17", valueBp: -245, chg20dBp: -6, z60d: -0.7, state: "TIGHT", nObs: 60 }
    } as QuantSovereignGbond["spreads"]

    const chips = buildCross10yChips(spreads)
    expect(chips.map((c) => c.label)).toEqual([
      "US−DE 10Y",
      "US−JP 10Y",
      "US−UK 10Y",
      "US−CH 10Y",
      "US−CN 10Y",
      "US−ID 10Y"
    ])
    expect(chips.find((c) => c.label === "US−CN 10Y")?.entry?.valueBp).toBe(255)
    expect(chips.find((c) => c.label === "US−ID 10Y")?.entry?.valueBp).toBe(-245)
  })

  test("extracts finite 30Y yield metadata for CN tile and returns null when absent", () => {
    const cnRow = {
      y10: 1.82,
      ts10y: "2026-04-17",
      chg20d10yBp: -3.2,
      y2: 1.45,
      ts2y: "2026-04-17",
      chg20d2yBp: -1.5,
      slope2s10sBp: 37,
      y30: 2.04,
      ts30y: "2026-04-17",
      chg20d30yBp: -4.1
    }
    const deRow = {
      y10: 2.48,
      ts10y: "2026-04-17",
      chg20d10yBp: 2.1,
      y2: 2.11,
      ts2y: "2026-04-17",
      chg20d2yBp: 1.0,
      slope2s10sBp: 37
    }
    expect(extractSovereign30yMeta(cnRow)).toEqual({ y30: 2.04, chg20d30yBp: -4.1 })
    expect(extractSovereign30yMeta(deRow)).toBeNull()
  })
})

describe("WARN 4.4 QuantEventIntelligenceCard nowcast unit fallback", () => {
  test("falls back to sources[i].unit when top-level item.unit is null for CPI/Core CPI/Core PCE", () => {
    const cpiItem: QuantUpcomingNowcastItem = {
      eventType: "CPI",
      unit: null,
      ensembleNowcast: 0.31,
      consensus: 0.3,
      sources: [
        {
          source: "CLEVE:NOW_CPI_MOM",
          label: "Cleveland Fed CPI MoM",
          value: 0.31,
          unit: "%"
        }
      ],
      predictionMarkets: {
        impliedMean: 0.32,
        unit: null
      }
    }

    expect(resolveNowcastItemUnit(cpiItem)).toBe("%")
    const badges = pickNowcastSources(cpiItem)
    expect(badges.find((b) => b.label === "Cleveland Fed CPI MoM")?.formatted).toBe("0.31%")
    expect(badges.find((b) => b.label === "Kalshi/Poly Mean")?.formatted).toBe("0.32%")
  })

  test("prefers per-source unit over fallback and normalizes pct/bp/k", () => {
    const mixedItem: QuantUpcomingNowcastItem = {
      eventType: "CORE_PCE",
      unit: null,
      sources: [
        { source: "S1", label: "Core PCE MoM", value: 0.24, unit: "pct" },
        { source: "S2", label: "Spread", value: 12.5, unit: "bps" }
      ]
    }
    expect(resolveNowcastItemUnit(mixedItem)).toBe("%")
    const badges = pickNowcastSources(mixedItem)
    expect(badges.find((b) => b.label === "Core PCE MoM")?.formatted).toBe("0.24%")
    expect(badges.find((b) => b.label === "Spread")?.formatted).toBe("12.50bp")
  })
})

describe("WARN 4.5 QuantEventStudyTables non-IMPACT ETF guard", () => {
  const sampleSlice: QuantEventBucketSlice = {
    nEvents: 24,
    assets: {
      XAUUSD: {
        D0: { n: 24, median: 0.45, iqr: 0.9, hitRate: 62, mean: 0.4 },
        "D+1": { n: 24, median: 0.55, iqr: 1.1, hitRate: 64, mean: 0.5 },
        "D+5": { n: 24, median: 1.12, iqr: 1.8, hitRate: 67, mean: 1.0 }
      },
      TLT: {
        D0: { n: 24, median: -0.35, iqr: 0.8, hitRate: 41, mean: -0.3 },
        "D+1": { n: 24, median: -0.4, iqr: 0.9, hitRate: 38, mean: -0.35 },
        "D+5": { n: 24, median: -0.62, iqr: 1.5, hitRate: 42, mean: -0.55 }
      },
      XLE: {
        D0: { n: 24, median: 0.21, iqr: 1.0, hitRate: 54, mean: 0.18 },
        "D+1": { n: 24, median: 0.15, iqr: 1.1, hitRate: 52, mean: 0.12 },
        "D+5": { n: 24, median: 0.48, iqr: 2.1, hitRate: 58, mean: 0.42 }
      }
    }
  }

  test("distinguishes 39-asset IMPACT symbols from non-IMPACT ETFs TLT and XLE", () => {
    expect(isImpactAssetSymbol("XAUUSD")).toBe(true)
    expect(isImpactAssetSymbol("AUDJPY")).toBe(true)
    expect(isImpactAssetSymbol("TLT")).toBe(false)
    expect(isImpactAssetSymbol("XLE")).toBe(false)

    expect(resolveEventStudyAssetAction("XAUUSD")).toEqual({ kind: "deep_dive", symbol: "XAUUSD" })
    expect(resolveEventStudyAssetAction("TLT")).toEqual({ kind: "provenance", seriesId: "PRICE:TLT" })
    expect(resolveEventStudyAssetAction("XLE")).toEqual({ kind: "provenance", seriesId: "PRICE:XLE" })
  })

  test("routes TLT and XLE to PRICE provenance when callback exists and disables deep-dive link otherwise", () => {
    const htmlWithProv = renderToStaticMarkup(
      <QuantEventStudyTables
        eventType="CPI"
        activeSlice={sampleSlice}
        recentPrints={[]}
        isId={false}
        onOpenAssetDeepDive={() => {}}
        onOpenSeriesProvenance={() => {}}
      />
    )
    expect(htmlWithProv).toContain('data-provenance-series="PRICE:TLT"')
    expect(htmlWithProv).toContain('data-provenance-series="PRICE:XLE"')
    expect(htmlWithProv).toContain('data-impact-symbol="XAUUSD"')
    expect(htmlWithProv).not.toContain('data-impact-symbol="TLT"')
    expect(htmlWithProv).not.toContain('data-impact-symbol="XLE"')

    const htmlNoProv = renderToStaticMarkup(
      <QuantEventStudyTables
        eventType="CPI"
        activeSlice={sampleSlice}
        recentPrints={[]}
        isId={false}
        onOpenAssetDeepDive={() => {}}
      />
    )
    expect(htmlNoProv).toContain('data-impact-symbol="XAUUSD"')
    expect(htmlNoProv).not.toContain('data-impact-symbol="TLT"')
    expect(htmlNoProv).not.toContain('data-impact-symbol="XLE"')
    expect(htmlNoProv).not.toContain('data-provenance-series="PRICE:TLT"')
  })
})

describe("WARN 5.2 ALFRED Revision Workbench card vs detail window parity", () => {
  test("surfaces explicit full-history and detail paired window labels with n", () => {
    expect(formatSummaryWindowBadge(443, false)).toBe("Full Hist · n=443")
    expect(formatSummaryWindowBadge(443, true)).toBe("Histori Penuh · n=443")

    const pts = [
      { ts: "2014-12-01", revision: null },
      { ts: "2015-01-01", revision: -12.5 },
      { ts: "2026-03-01", revision: -41.0 }
    ]
    const enMeta = deriveDetailWindowMeta(pts, 143, false)
    expect(enMeta.startYear).toBe("2015")
    expect(enMeta.endYear).toBe("2026")
    expect(enMeta.badgeLabel).toBe("2015+ Paired · n=143")

    const idMeta = deriveDetailWindowMeta(pts, 143, true)
    expect(idMeta.badgeLabel).toBe("2015+ Pasangan · n=143")

    const parityEn = formatWindowParityNote(443, enMeta, false)
    expect(parityEn).toContain("443")
    expect(parityEn).toContain("143")
    expect(parityEn).toContain("2015")

    const parityId = formatWindowParityNote(443, idMeta, true)
    expect(parityId).toContain("443")
    expect(parityId).toContain("143")

    expect(formatWindowParityNote(143, enMeta, false)).toBeNull()
  })
})

describe("Research Wiki EN/ID footer and multi-line KaTeX display blocks", () => {
  const docsRoot = resolve(import.meta.dir, "../../../../docs/src/content/docs")

  test("physical-commodities.md EN and ID reference 39-Asset IMPACT Matrix", () => {
    const en = readFileSync(resolve(docsRoot, "desks/physical-commodities.md"), "utf8")
    const id = readFileSync(resolve(docsRoot, "id/desks/physical-commodities.md"), "utf8")

    expect(en).toContain("[39-Asset IMPACT Matrix](/models/impact-matrix/)")
    expect(en).not.toContain("14-Asset IMPACT Matrix")
    expect(id).toContain("[Matriks 39 Aset IMPACT](/id/models/impact-matrix/)")
    expect(id).not.toContain("Matriks 14 Aset IMPACT")
  })

  test("decision-derivatives-cro.md EN and ID break long KaTeX equations into aligned multiline blocks", () => {
    for (const rel of ["quant/decision-derivatives-cro.md", "id/quant/decision-derivatives-cro.md"]) {
      const md = readFileSync(resolve(docsRoot, rel), "utf8")
      const blocks = Array.from(md.matchAll(/\$\$([\s\S]*?)\$\$/g)).map((m) => m[1]!.trim())
      expect(blocks.length).toBeGreaterThanOrEqual(6)

      const targets = [
        blocks.find((b) => b.includes("s_{h,t}")),
        blocks.find((b) => b.includes("L_{\\max}")),
        blocks.find((b) => b.includes("Z_{\\text{FV},t}")),
        blocks.find((b) => b.includes("\\text{CI}_{4Q,t}"))
      ]
      for (const blk of targets) {
        expect(blk).toBeDefined()
        expect(blk).toContain("\\begin{aligned}")
        expect(blk).toContain("\\end{aligned}")
        expect(blk).toContain("\\\\")
        expect(blk).not.toContain("\\qquad")
        for (const line of blk!.split("\n")) {
          expect(line.trim().length).toBeLessThanOrEqual(130)
        }
      }

      const stripped = md.replace(/\$\$[\s\S]*?\$\$/g, "")
      expect(/(^|[^\\])\$[^$\n]+\$/.test(stripped)).toBe(false)
    }
  })
})

describe("Quant polish code hygiene: zero comments, <= 650 LOC, zero Recharts fragments", () => {
  const editedFiles = [
    resolve(import.meta.dir, "QuantSovereignGbondPanel.tsx"),
    resolve(import.meta.dir, "QuantEventIntelligenceCard.tsx"),
    resolve(import.meta.dir, "QuantEventStudyTables.tsx"),
    resolve(import.meta.dir, "QuantEventStudyCard.tsx"),
    resolve(import.meta.dir, "QuantEventsAuditWorkspace.tsx"),
    resolve(import.meta.dir, "QuantRevisionsTab.tsx"),
    resolve(import.meta.dir, "quantUiHelpers.ts"),
    resolve(import.meta.dir, "quantPolishDocs.test.tsx")
  ]

  test("enforces zero comments, LOC <= 650, and zero Recharts fragments", () => {
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const rechartsFragmentRe = /<(LineChart|AreaChart|BarChart|ComposedChart)[^>]*>[\s\S]*?<>[\s\S]*?<(Line|Area|Bar|ReferenceLine)\b/
    for (const filePath of editedFiles) {
      const content = readFileSync(filePath, "utf8")
      const lineCount = content.split("\n").length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(rechartsFragmentRe.test(content)).toBe(false)
    }
  })
})
