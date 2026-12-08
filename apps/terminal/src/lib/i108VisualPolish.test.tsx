import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import { WATCH_GLOSSARY } from "@phark/shared"
import {
  formatSignedZeroSafe,
  getDeltaToneColor,
  getSeriesPolarity,
  isDeltaFavorable,
  normalizeSeriesDisplayValue,
  stripNegativeZero
} from "./seriesPolarity"
import { formatCompactTick, formatMetricDelta, formatMetricValue, formatSigned } from "./format"
import { DEFAULT_OPEN_GROUPS } from "../components/AppSidebar"
import { parseStructuredGuideText } from "../components/funnel/ProvenanceDrawer"
import { filterInternalTooltipPayload } from "../components/RichChartTooltip"
import { MICRO_KEY_TO_GLOSSARY, resolveGlossaryTermKey } from "../components/MicroGlossaryTerm"
import { computeGexMarkerPlacements } from "../workspaces/quant/QuantGexProfileChart"
import { resolveCotCrowdingDisplay } from "../workspaces/flow/FlowI096CotExpandedCard"
import { detectHyperliquidDominatedOi } from "../workspaces/flow/FlowI095CryptoInstCard"
import { computeRrgLabelOffsets } from "../workspaces/flow/FlowI106SectorClockCard"

describe("Milestone B Wave 3.1: seriesPolarity, scale, and negative-zero fixes", () => {
  test("classifies BREADTH:EW_CW_SPREAD as higher_is_bullish and fixes 100x bp->% display scale", () => {
    expect(getSeriesPolarity("BREADTH:EW_CW_SPREAD")).toBe("higher_is_bullish")
    expect(isDeltaFavorable("BREADTH:EW_CW_SPREAD", 25)).toBe(true)
    expect(isDeltaFavorable("BREADTH:EW_CW_SPREAD", -25)).toBe(false)

    expect(normalizeSeriesDisplayValue("BREADTH:EW_CW_SPREAD", -300, "%")).toBeCloseTo(-3, 6)
    expect(normalizeSeriesDisplayValue("BREADTH:EW_CW_SPREAD", 142, "%")).toBeCloseTo(1.42, 6)
    expect(normalizeSeriesDisplayValue("BREADTH:EW_CW_SPREAD", -300, "bp")).toBe(-300)

    expect(formatMetricValue(-300, { unit: "%", seriesId: "BREADTH:EW_CW_SPREAD" })).toBe("-3.00%")
    expect(formatCompactTick(300, "%", "BREADTH:EW_CW_SPREAD")).toBe("3%")
    expect(formatMetricDelta(50, { unit: "%", seriesId: "BREADTH:EW_CW_SPREAD" })).toBe("+0.50%")
  })

  test("separates COMEX delivery demand (bullish) from COMEX warehouse inventory build (stress)", () => {
    expect(getSeriesPolarity("COMMOD_ALT:COMEX_GOLD_MTD")).toBe("higher_is_bullish")
    expect(getSeriesPolarity("COMMOD_ALT:COMEX_SILVER_DAILY")).toBe("higher_is_bullish")
    expect(getSeriesPolarity("COMEX:GC_REG_PCT")).toBe("higher_is_bullish")

    expect(getSeriesPolarity("COMEX:GC_TOTAL")).toBe("higher_is_stress")
    expect(getSeriesPolarity("COMEX:SI_REG")).toBe("higher_is_stress")
    expect(getSeriesPolarity("COMEX:HG_ELIG")).toBe("higher_is_stress")
    expect(getDeltaToneColor("COMEX:GC_TOTAL", -5000)).toBe("var(--semantic-profit)")
    expect(getDeltaToneColor("COMEX:GC_TOTAL", 5000)).toBe("var(--semantic-loss)")
  })

  test("separates EIA demand/refinery/exports/SPR (bullish) from commercial inventory build (stress) and unifies ESI:*", () => {
    for (const sid of [
      "EIA:REFINERY_UTIL_PCT",
      "EIA:GASOLINE_SUPPLIED_KBD",
      "EIA:DISTILLATE_SUPPLIED_KBD",
      "EIA:CRUDE_EXPORTS_KBD",
      "EIA:STEO_WORLD_CONS_MMBD",
      "EIA:CRUDE_SPR",
      "EIA:WCSSTUS1"
    ]) {
      expect(getSeriesPolarity(sid)).toBe("higher_is_bullish")
    }
    for (const sid of [
      "EIA:CRUDE_COMMERCIAL",
      "EIA:CRUDE_CUSHING",
      "EIA:GASOLINE",
      "EIA:DISTILLATES",
      "EIA:NATGAS_STORAGE",
      "EIA:CRUDE_PROD_KBD"
    ]) {
      expect(getSeriesPolarity(sid)).toBe("higher_is_stress")
    }
    for (const sid of ["ESI:US", "ESI:EU", "ESI:US_MINUS_EU", "ESI:SPREAD_US_JP", "esi:jp"]) {
      expect(getSeriesPolarity(sid)).toBe("higher_is_bullish")
    }
  })

  test("strips negative zero -0.00 -> 0.00 everywhere formatted", () => {
    expect(Object.is(stripNegativeZero(-0.001, 2), 0)).toBe(true)
    expect(Object.is(stripNegativeZero(-0, 2), 0)).toBe(true)
    expect(formatSignedZeroSafe(-0.001, 2, "σ")).toBe("0.00σ")
    expect(formatSigned(-0.001, 2)).toBe("0.00")
    expect(formatSigned(-0.0001, 3)).toBe("0.000")
    expect(formatMetricValue(-0.001, { unit: "%", decimals: 2 })).toBe("0.00%")
    expect(formatMetricDelta(-0.001, { unit: "%", decimals: 2 })).toBe("0.00%")
  })
})

describe("Milestone B Wave 3.1: Sidebar, Provenance, Tooltip, Glossary, GEX, COT, Crypto & RRG helpers", () => {
  test("DEFAULT_OPEN_GROUPS opens Gambaran Besar + Aset + Kalender only", () => {
    expect(DEFAULT_OPEN_GROUPS.overview_group).toBe(true)
    expect(DEFAULT_OPEN_GROUPS.assets_group).toBe(true)
    expect(DEFAULT_OPEN_GROUPS.events_group).toBe(true)
    expect(DEFAULT_OPEN_GROUPS.desks_group).toBe(false)
    expect(DEFAULT_OPEN_GROUPS.macro_group).toBe(false)
  })

  test("parseStructuredGuideText splits raw [MEANING] and [HOW TO READ] markers cleanly", () => {
    const sections = parseStructuredGuideText(
      "[MEANING] 10Y real yield level. [HOW TO READ] Rising values tighten conditions.",
      false
    )
    expect(sections).toHaveLength(2)
    expect(sections[0]).toEqual({
      kind: "meaning",
      label: "Meaning",
      body: "10Y real yield level."
    })
    expect(sections[1]).toEqual({
      kind: "how_to_read",
      label: "How to Read",
      body: "Rising values tighten conditions."
    })
  })

  test("filterInternalTooltipPayload strips bandRange, bandHi, bandLo and overlayAsOf keys", () => {
    const filtered = filterInternalTooltipPayload([
      { dataKey: "bandRange", name: "bandRange", value: 1 },
      { dataKey: "bandHi", name: "bandHi", value: 2 },
      { dataKey: "bandLo", name: "bandLo", value: 3 },
      { dataKey: "overlay0AsOf", name: "overlay0AsOf", value: "2026-12-01" },
      { dataKey: "primary", name: "US 10Y Real Yield", value: 1.95 }
    ])
    expect(filtered).toHaveLength(1)
    expect(filtered[0]?.dataKey).toBe("primary")
  })

  test("MicroGlossaryTerm expands to >= 30 terms and every target key exists in WATCH_GLOSSARY", () => {
    const entries = Object.entries(MICRO_KEY_TO_GLOSSARY)
    expect(entries.length).toBeGreaterThanOrEqual(30)
    expect(MICRO_KEY_TO_GLOSSARY.Contango).toBe("contango")
    expect(resolveGlossaryTermKey("gli_liquidity_cycle")).toBe("gli_liquidity_cycle")
    expect(WATCH_GLOSSARY["gli_liquidity_cycle"]).toBeDefined()
    for (const [, targetKey] of entries) {
      expect(WATCH_GLOSSARY[targetKey]).toBeDefined()
    }
  })

  test("computeGexMarkerPlacements de-overlaps inverted USDJPY CW/PW walls", () => {
    const inverted = computeGexMarkerPlacements({
      minSpot: 145,
      maxSpot: 160,
      spotPrice: 152,
      zeroGammaFlip: 153,
      callWall: 150,
      putWall: 151
    })
    expect(inverted.cw.position).toBe("insideBottomLeft")
    expect(inverted.pw.position).toBe("insideBottomRight")
    expect(inverted.pw.dy).not.toBe(inverted.cw.dy)
  })

  test("resolveCotCrowdingDisplay clarifies BTC net-short with high +2.50σ 3Y Z instead of Crowded Long", () => {
    const btc = resolveCotCrowdingDisplay({ net: -868, z_3y: 2.5, crowded: "CROWDED_LONG" }, false)
    expect(btc.kind).toBe("net_short_high_z")
    expect(btc.label).toContain("Net Short")
    expect(btc.label).toContain("+2.50σ")
    expect(btc.label).not.toContain("Crowded Long")

    const trueLong = resolveCotCrowdingDisplay({ net: 45000, z_3y: 2.1, crowded: true }, false)
    expect(trueLong.kind).toBe("crowded_long")
    expect(trueLong.label).toBe("Crowded Long")
  })

  test("detectHyperliquidDominatedOi flags missing Binance/Bybit OI and clears when all venues present", () => {
    expect(
      detectHyperliquidDominatedOi({
        i098_cross_asset: {
          hyperliquidFunding: {
            rows: [
              { coin: "BTC", venue: "HLPERP", oiUsd: 4_200_000_000 },
              { coin: "BTC", venue: "BINPERP", oiUsd: null }
            ]
          }
        }
      })
    ).toBe(true)

    expect(
      detectHyperliquidDominatedOi({
        i098_cross_asset: {
          hyperliquidFunding: {
            rows: [
              { coin: "BTC", venue: "HLPERP", oiUsd: 4_200_000_000 },
              { coin: "BTC", venue: "BINPERP", oiUsd: 8_100_000_000 },
              { coin: "BTC", venue: "BYBITPERP", oiUsd: 3_500_000_000 }
            ]
          }
        }
      })
    ).toBe(false)
  })

  test("computeRrgLabelOffsets assigns distinct non-overlapping placements to clustered RRG sectors", () => {
    const offsets = computeRrgLabelOffsets(
      [
        { symbol: "XLK", rs_ratio: 101.0, rs_momentum: 101.0, is_favored_now: true },
        { symbol: "XLF", rs_ratio: 101.1, rs_momentum: 101.0, is_favored_now: false },
        { symbol: "XLI", rs_ratio: 101.0, rs_momentum: 101.1, is_favored_now: false }
      ],
      [96, 104]
    )
    const keys = new Set(
      ["XLK", "XLF", "XLI"].map((s) => {
        const o = offsets.get(s)!
        return `${o.dx}:${o.dy}:${o.anchor}`
      })
    )
    expect(keys.size).toBe(3)
  })

  test("enforces <= 650 LOC, zero comments, and zero Recharts Fragments across all Wave 3.1 edited files", () => {
    const edited = [
      "seriesPolarity.ts",
      "format.ts",
      "../components/TopCommandBar.tsx",
      "../components/AppSidebar.tsx",
      "../components/funnel/ProvenanceDrawer.tsx",
      "../components/funnel/ProvenanceSeriesView.tsx",
      "../components/AuditExportMenu.tsx",
      "../components/RichMetricChart.tsx",
      "../components/RichChartTooltip.tsx",
      "../components/RichChartToolbar.tsx",
      "../components/LiquidityCycleGauge.tsx",
      "../components/MicroGlossaryTerm.tsx",
      "../workspaces/quant/QuantWhatIfShockLab.tsx",
      "../workspaces/quant/QuantWalkForwardCard.tsx",
      "../workspaces/quant/QuantGexCtaRvPanel.tsx",
      "../workspaces/quant/QuantGexProfileChart.tsx",
      "../workspaces/flow/FlowI096CotExpandedCard.tsx",
      "../workspaces/flow/FlowI095CryptoInstCard.tsx",
      "../workspaces/flow/FlowI106SectorClockCard.tsx",
      "../workspaces/flow/FlowI095MetalsEnergyCard.tsx",
      "i108VisualPolish.test.tsx"
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g

    for (const rel of edited) {
      const content = readFileSync(resolve(import.meta.dir, rel), "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      const blocks = content.match(chartBlockRe) ?? []
      for (const blk of blocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(blk)).toBe(false)
      }
    }
  })
})
