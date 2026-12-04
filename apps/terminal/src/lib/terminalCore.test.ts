import { describe, expect, test } from "bun:test"
import { getChartPalette, useChartPalette } from "./chartPalette"
import {
  ALL_NAV_ITEMS,
  NAV_GROUPS,
  RESEARCH_WIKI_BASE,
  buildWikiUrl,
  findNavGroup,
  findNavItem,
  legacyWorkspaceToPage,
  type PageId
} from "./navigation"
import { getDeltaToneColor, getSeriesPolarity, isDeltaFavorable } from "./seriesPolarity"
import { VALID_PAGE_IDS, parsePageFromSearch } from "../context/terminalCalcHelpers"
import {
  buildChartData,
  filterByRange,
  findDelta,
  formatCsvLines,
  haveMismatchedOverlayScales,
  type OverlaySeriesOption
} from "../components/richChartMath"

function hexToRgb(hex: string): readonly [number, number, number] {
  const clean = hex.replace(/^#/, "")
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return [r, g, b]
}

function channelLuminance(channel: number): number {
  const s = channel / 255
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b)
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex)
  const l2 = relativeLuminance(bgHex)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

describe("chartPalette WCAG AA contrast", () => {
  test("getChartPalette('light') meets >= 4.5:1 contrast against #ffffff for all primary series colors", () => {
    const light = getChartPalette("light")
    const primaryKeys = [
      "gold",
      "emerald",
      "rose",
      "blue",
      "cyan",
      "amber",
      "violet",
      "slate"
    ] as const

    for (const key of primaryKeys) {
      const hex = light[key]
      expect(hex).toMatch(/^#[0-9a-fA-F]{6}$/)
      const ratio = contrastRatio(hex, "#ffffff")
      expect(ratio).toBeGreaterThanOrEqual(4.5)
    }
  })

  test("getChartPalette('dark') provides distinct high-visibility dark-mode colors", () => {
    const dark = getChartPalette("dark")
    const light = getChartPalette("light")
    expect(dark.gold).not.toBe(light.gold)
    expect(dark.emerald).not.toBe(light.emerald)
    expect(typeof useChartPalette).toBe("function")
    expect(contrastRatio(dark.gold, "#0b0d12")).toBeGreaterThanOrEqual(4.5)
  })
})

describe("richChartMath pure helpers", () => {
  const samplePoints: readonly (readonly [string, number])[] = [
    ["2025-01-02", 100],
    ["2025-06-15", 110],
    ["2025-12-20", 120],
    ["2026-01-05", 125],
    ["2026-02-01", 130],
    ["2026-02-20", 140],
    ["2026-03-01", 150]
  ]

  test("filterByRange slices 1M, YTD, and MAX accurately", () => {
    const oneMonth = filterByRange(samplePoints, "1M")
    expect(oneMonth.length).toBe(3)
    expect(oneMonth[0][0]).toBe("2026-02-01")
    expect(oneMonth[oneMonth.length - 1][0]).toBe("2026-03-01")

    const ytd = filterByRange(samplePoints, "YTD")
    expect(ytd.every(([ts]) => ts >= "2026-01-01")).toBe(true)
    expect(ytd.length).toBe(4)

    const max = filterByRange(samplePoints, "MAX")
    expect(max.length).toBe(samplePoints.length)
    expect(filterByRange([], "1Y")).toEqual([])
  })

  test("findDelta computes absolute and percentage deltas for nearest lookback point", () => {
    const d7 = findDelta(samplePoints, 7)
    expect(d7).not.toBeNull()
    expect(d7!.abs).toBeCloseTo(10, 6)
    expect(d7!.pct).toBeCloseTo((10 / 140) * 100, 4)

    const d28 = findDelta(samplePoints, 28)
    expect(d28).not.toBeNull()
    expect(d28!.abs).toBeCloseTo(20, 6)
    expect(d28!.pct).toBeCloseTo((20 / 130) * 100, 4)

    expect(findDelta([["2026-03-01", 100]], 7)).toBeNull()
  })

  test("buildChartData applies Base 100 normalization to primary and overlay series", () => {
    const visible: readonly (readonly [string, number])[] = [
      ["2026-02-01", 200],
      ["2026-02-15", 220],
      ["2026-03-01", 250]
    ]
    const overlay: OverlaySeriesOption = {
      id: "dxy",
      label: "DXY",
      unit: "idx",
      points: [
        ["2026-02-01", 100],
        ["2026-02-15", 105],
        ["2026-03-01", 95]
      ]
    }

    const rebasedRows = buildChartData({
      visiblePoints: visible,
      activeOverlays: [overlay],
      isRebasedActive: true,
      basePrimary: 200,
      decimals: 2
    })

    expect(rebasedRows).toHaveLength(3)
    expect(rebasedRows[0].primary).toBe(100)
    expect(rebasedRows[1].primary).toBe(110)
    expect(rebasedRows[2].primary).toBe(125)
    expect(rebasedRows[0].overlay0).toBe(100)
    expect(rebasedRows[1].overlay0).toBe(105)
    expect(rebasedRows[2].overlay0).toBe(95)

    const rawRows = buildChartData({
      visiblePoints: visible,
      activeOverlays: [overlay],
      isRebasedActive: false,
      basePrimary: 200,
      decimals: 2
    })
    expect(rawRows[0].primary).toBe(200)
    expect(rawRows[2].primary).toBe(250)
    expect(rawRows[2].overlay0).toBe(95)

    const csv = formatCsvLines(rebasedRows)
    expect(csv.split("\n")[0]).toBe("ts,primary,overlay0")
    expect(csv).toContain("2026-03-01,125,95")
  })

  test("haveMismatchedOverlayScales detects unit and magnitude mismatches", () => {
    const a: OverlaySeriesOption = {
      id: "a",
      label: "Yield",
      unit: "%",
      points: [["2026-03-01", 4.2]]
    }
    const b: OverlaySeriesOption = {
      id: "b",
      label: "Gold",
      unit: "USD",
      points: [["2026-03-01", 2900]]
    }
    const c: OverlaySeriesOption = {
      id: "c",
      label: "Yield2",
      unit: "%",
      points: [["2026-03-01", 4.5]]
    }
    expect(haveMismatchedOverlayScales(a, b)).toBe(true)
    expect(haveMismatchedOverlayScales(a, c)).toBe(false)
  })
})

describe("navigation routing and VALID_PAGE_IDS coverage", () => {
  test("buildWikiUrl handles EN and ID locale routing cleanly", () => {
    expect(buildWikiUrl(undefined, "en")).toBe(`${RESEARCH_WIKI_BASE}/`)
    expect(buildWikiUrl("/", "en")).toBe(`${RESEARCH_WIKI_BASE}/`)
    expect(buildWikiUrl(undefined, "id")).toBe(`${RESEARCH_WIKI_BASE}/id/`)
    expect(buildWikiUrl("/", "id")).toBe(`${RESEARCH_WIKI_BASE}/id/`)
    expect(buildWikiUrl("/models/master-compass/", "en")).toBe(
      `${RESEARCH_WIKI_BASE}/models/master-compass/`
    )
    expect(buildWikiUrl("/models/master-compass/", "id")).toBe(
      `${RESEARCH_WIKI_BASE}/id/models/master-compass/`
    )
    expect(buildWikiUrl("glossary/ofr_dvp_repo/", "id")).toBe(
      `${RESEARCH_WIKI_BASE}/id/glossary/ofr_dvp_repo/`
    )
  })

  test("VALID_PAGE_IDS covers every NAV_GROUPS item uniquely and parsePageFromSearch validates", () => {
    const expectedPages: readonly PageId[] = [
      "overview",
      "macro_compass",
      "catalog",
      "macro_rates",
      "macro_curve",
      "macro_inflation",
      "macro_growth",
      "liq_global",
      "liq_plumbing",
      "liq_fiscal",
      "risk_credit",
      "risk_vol",
      "flow_cot",
      "flow_cme",
      "flow_etf",
      "flow_equity",
      "flow_crypto",
      "flow_divergence",
      "events_calendar",
      "events_news",
      "asset_deepdive",
      "quant_analogues",
      "quant_matrix",
      "quant_seasonality",
      "quant_events_audit",
      "quant_formula_api"
    ]

    expect(ALL_NAV_ITEMS.length).toBe(expectedPages.length)
    expect(VALID_PAGE_IDS.size).toBe(expectedPages.length)
    expect(NAV_GROUPS.flatMap((g) => g.items).length).toBe(expectedPages.length)

    for (const id of expectedPages) {
      expect(VALID_PAGE_IDS.has(id)).toBe(true)
      const item = findNavItem(id)
      expect(item.id).toBe(id)
      expect(item.wikiSlug.startsWith("/")).toBe(true)
      expect(findNavGroup(id).id).toBe(item.groupId)
      expect(parsePageFromSearch(`?page=${id}`)).toBe(id)
    }

    expect(parsePageFromSearch("?page=nonexistent_page")).toBe("overview")
    expect(legacyWorkspaceToPage("IMPACT")).toBe("asset_deepdive")
    expect(legacyWorkspaceToPage("FLOW")).toBe("flow_cot")
    expect(legacyWorkspaceToPage("INTEL")).toBe("events_calendar")
  })
})

describe("seriesPolarity direction for stress/yields vs risk assets", () => {
  test("classifies stress, credit spreads, volatility, and yields as higher_is_stress", () => {
    const stressSeries = [
      "FRED:BAMLH0A0HYM2",
      "FRED:DFII10",
      "FRED:DGS10",
      "FRED:VIXCLS",
      "YAHOO:MOVE",
      "FRED:ICSA",
      "FRED:CPIAUCSL",
      "CUSTOM:HY_OAS_SPREAD"
    ]
    for (const id of stressSeries) {
      expect(getSeriesPolarity(id)).toBe("higher_is_stress")
      expect(isDeltaFavorable(id, -0.15)).toBe(true)
      expect(isDeltaFavorable(id, 0.25)).toBe(false)
      expect(getDeltaToneColor(id, -0.15)).toBe("var(--semantic-profit)")
      expect(getDeltaToneColor(id, 0.25)).toBe("var(--semantic-loss)")
    }
  })

  test("classifies risk assets, growth, and liquidity as higher_is_bullish", () => {
    const bullishSeries = [
      "PRICE:XAUUSD",
      "PRICE:ES1",
      "PRICE:BTCUSD",
      "FRED:CFNAIMA3",
      "FRED:WALCL",
      "PHILLY:ADS"
    ]
    for (const id of bullishSeries) {
      expect(getSeriesPolarity(id)).toBe("higher_is_bullish")
      expect(isDeltaFavorable(id, 1.5)).toBe(true)
      expect(isDeltaFavorable(id, -1.5)).toBe(false)
      expect(getDeltaToneColor(id, 1.5)).toBe("var(--semantic-profit)")
      expect(getDeltaToneColor(id, -1.5)).toBe("var(--semantic-loss)")
    }

    expect(getDeltaToneColor("PRICE:XAUUSD", 0)).toBe("var(--ink-secondary)")
    expect(isDeltaFavorable("PRICE:XAUUSD", 1.0, true)).toBe(false)
    expect(isDeltaFavorable("FRED:VIXCLS", 1.0, false)).toBe(true)
  })
})
