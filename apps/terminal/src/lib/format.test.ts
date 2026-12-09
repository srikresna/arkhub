import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  formatCompactTick,
  formatMetricDelta,
  formatMetricValue,
  isIntegerSeries
} from "./format"
import { buildSeriesVerdictInput, normalizeVerdictFreq } from "./seriesHelper"
import { getSeriesPolarity } from "./seriesPolarity"
import { eiaWowPolarityTone } from "./i096Format"
import {
  buildChartData,
  computeCausalBands,
  computeCorrPaneData,
  computeFrequencyAwareDeltas,
  findDelta,
  formatCsvLines,
  getOverlayLatestAsOf,
  inferSeriesFrequency,
  type OverlaySeriesOption
} from "../components/richChartMath"
import { ALL_NAV_ITEMS } from "./navigation"
import { getSeriesBeginnerGuide } from "../components/funnel/seriesEducation"
import { buildPillarConclusion } from "../workspaces/macro/macroSynthesis"
import { WATCH_PRESETS } from "@phark/shared"

describe("Wave A format.ts currency scales, CDS fraction bps, integer series & delta units", () => {
  test("recognizes usd_bn, bn_usd, usd (raw), and pct across formatters", () => {
    expect(formatMetricValue(245, { unit: "usd_bn" })).toBe("$245B")
    expect(formatMetricValue(1250, { unit: "bn_usd" })).toBe("$1.25T")
    expect(formatCompactTick(245, "usd_bn")).toBe("$245B")
    expect(formatCompactTick(1250, "bn_usd")).toBe("$1.25T")
    expect(formatMetricValue(40_810_000_000_000, { unit: "usd (raw)" })).toBe("$40.81T")
    expect(formatCompactTick(40_810_000_000_000, "usd (raw)")).toBe("$40.81T")
    expect(formatMetricValue(4.25, { unit: "pct" })).toBe("4.25%")
    expect(formatCompactTick(4.25, "pct")).toBe("4.25%")
    expect(formatCompactTick(12, "pct")).toBe("12%")
    expect(formatMetricValue(613011.5, { unit: "millions USD (SA)" })).toBe("$613.01B")
    expect(formatMetricValue(450.2, { unit: "millions USD (SA)" })).toBe("$450.2M")
    expect(formatMetricDelta(1139.0, { unit: "millions USD (SA)" })).toBe("+$1.14B")
    expect(formatMetricDelta(-1139.0, { unit: "millions USD (SA)" })).toBe("-$1.14B")
  })

  test("converts fraction CDS units x10,000 into bps", () => {
    expect(formatMetricValue(0.0044, { unit: "fraction", seriesId: "EODHD:SOV_CDS_US" })).toBe("44.0 bps")
    expect(formatCompactTick(0.0044, "fraction", "EODHD:SOV_CDS_US")).toBe("44 bps")
    expect(formatMetricDelta(0.0005, { unit: "fraction", seriesId: "EODHD:SOV_CDS_US" })).toBe("+5.0 bps")
    expect(formatMetricValue(0.0125, { unit: "fraction" })).toBe("125.0 bps")
  })

  test("removes JTSQUR and TOTALSA from integer rounding while preserving claims", () => {
    expect(isIntegerSeries("FRED:JTSQUR")).toBe(false)
    expect(isIntegerSeries("FRED:TOTALSA")).toBe(false)
    expect(isIntegerSeries("FRED:ICSA")).toBe(true)
    expect(formatMetricValue(2.1, { unit: "%", seriesId: "FRED:JTSQUR" })).toBe("2.10%")
    expect(formatMetricValue(15.84, { unit: "M", seriesId: "FRED:TOTALSA" })).toBe("15.84 M")
  })

  test("retains non-currency units %, pct, pp, bp, bps in formatMetricDelta", () => {
    expect(formatMetricDelta(0.25, { unit: "%" })).toBe("+0.25%")
    expect(formatMetricDelta(-0.15, { unit: "pct" })).toBe("-0.15%")
    expect(formatMetricDelta(-0.4, { unit: "pp" })).toBe("-0.40 pp")
    expect(formatMetricDelta(12, { unit: "bp", decimals: 1 })).toBe("+12.0 bp")
    expect(formatMetricDelta(-8.5, { unit: "bps", decimals: 1 })).toBe("-8.5 bps")
    expect(formatMetricDelta(0.25)).toBe("+0.25")
  })
})

describe("Wave A seriesHelper, seriesPolarity & i096Format fixes", () => {
  test("normalizeVerdictFreq maps A and E to Q instead of defaulting to D", () => {
    expect(normalizeVerdictFreq("A")).toBe("Q")
    expect(normalizeVerdictFreq("E")).toBe("Q")
    expect(normalizeVerdictFreq("W")).toBe("W")
    expect(normalizeVerdictFreq("M")).toBe("M")
    expect(normalizeVerdictFreq("Q")).toBe("Q")
    expect(normalizeVerdictFreq("D")).toBe("D")

    const annualInput = buildSeriesVerdictInput({
      metricId: "IMF:COFER_USD_SHARE",
      freq: "A",
      points: [
        ["2024-12-31", 58.2],
        ["2025-12-31", 57.8]
      ],
      lang: "en",
      params: WATCH_PRESETS.swing_20d_default.params
    })
    expect(annualInput.freq).toBe("Q")
    expect(annualInput.deltaWindowLabel).toBe("1y")

    const eventInput = buildSeriesVerdictInput({
      metricId: "FISCAL:AUCTION_10Y",
      freq: "E",
      points: [
        ["2026-01-15", 2.5],
        ["2026-02-15", 2.6]
      ],
      lang: "en",
      params: WATCH_PRESETS.swing_20d_default.params
    })
    expect(eventInput.freq).toBe("Q")
    expect(eventInput.deltaWindowLabel).toBe("1 ev")
  })

  test("seriesPolarity marks Wave A stress series accurately and unmarks SNB:SIGHT_DEPOSITS_TOTAL", () => {
    const newStress = [
      "FEDBOARD:FCIG_3YR",
      "NYFED:HHDC_DQ90_FLOW_CC",
      "NYFED:HHDC_DQ90_FLOW_AUTO",
      "PHILLY:ANXIOUS",
      "FRED:VXNCLS",
      "FRED:GVZCLS",
      "FRED:OVXCLS",
      "FRED:T5YIE",
      "NYFED:ACMTP01",
      "NYFED:ACMTP05",
      "NYFED:ACMTP10",
      "FRED:MORTGAGE30US"
    ]
    for (const sid of newStress) {
      expect(getSeriesPolarity(sid)).toBe("higher_is_stress")
    }
    expect(getSeriesPolarity("SNB:SIGHT_DEPOSITS_TOTAL")).toBe("higher_is_bullish")
    expect(getSeriesPolarity("SNB:SAR3M")).toBe("higher_is_stress")
  })

  test("eiaWowPolarityTone inverts WCSSTUS1 SPR releases to loss/bearish instead of green profit", () => {
    expect(eiaWowPolarityTone(-1500, "EIA:WCSSTUS1")).toBe("loss")
    expect(eiaWowPolarityTone(-1500, "WCSSTUS1")).toBe("loss")
    expect(eiaWowPolarityTone(-1500, "EIA:CRUDE_SPR")).toBe("loss")
    expect(eiaWowPolarityTone(900, "WCSSTUS1")).toBe("profit")
    expect(eiaWowPolarityTone(0, "WCSSTUS1")).toBe("neutral")
    expect(eiaWowPolarityTone(-1500, "EIA:CRUDE_COMMERCIAL")).toBe("profit")
    expect(eiaWowPolarityTone(1500, "EIA:CRUDE_COMMERCIAL")).toBe("loss")
  })
})

describe("Wave A richChartMath frequency awareness, native windows & overlay staleness", () => {
  const weeklyPts: readonly (readonly [string, number])[] = Array.from({ length: 35 }, (_, i) => {
    const d = new Date(Date.UTC(2025, 0, 3 + i * 7))
    return [d.toISOString().slice(0, 10), 100 + i * 2] as const
  })

  const monthlyPts: readonly (readonly [string, number])[] = Array.from({ length: 18 }, (_, i) => {
    const d = new Date(Date.UTC(2024, 6 + i, 1))
    return [d.toISOString().slice(0, 10), 200 + i * 5] as const
  })

  const quarterlyPts: readonly (readonly [string, number])[] = [
    ["2024-03-31", 100],
    ["2024-06-30", 104],
    ["2024-09-30", 108],
    ["2024-12-31", 112],
    ["2025-03-31", 115],
    ["2025-06-30", 120]
  ]

  test("findDelta enforces max gap and returns native delta labels for W, M, Q", () => {
    expect(inferSeriesFrequency(weeklyPts)).toBe("W")
    expect(inferSeriesFrequency(monthlyPts)).toBe("M")
    expect(inferSeriesFrequency(quarterlyPts)).toBe("Q")

    expect(findDelta(monthlyPts, 7)).toBeNull()

    const wDeltas = computeFrequencyAwareDeltas(weeklyPts)
    expect(wDeltas.short?.label).toBe("1W")
    expect(wDeltas.short?.abs).toBeCloseTo(2, 6)
    expect(wDeltas.long?.label).toBe("4W")
    expect(wDeltas.long?.abs).toBeCloseTo(8, 6)

    const mDeltas = computeFrequencyAwareDeltas(monthlyPts)
    expect(mDeltas.short?.label).toBe("1M")
    expect(mDeltas.short?.abs).toBeCloseTo(5, 6)
    expect(mDeltas.long?.label).toBe("3M")
    expect(mDeltas.long?.abs).toBeCloseTo(15, 6)

    const qDeltas = computeFrequencyAwareDeltas(quarterlyPts)
    expect(qDeltas.short?.label).toBe("1Q")
    expect(qDeltas.short?.abs).toBeCloseTo(5, 6)
  })

  test("computeCausalBands and computeCorrPaneData return native unit window labels", () => {
    const wBands = computeCausalBands(weeklyPts, "p20_p80", false, null, 2)
    expect(wBands.freq).toBe("W")
    expect(wBands.windowLabel).toMatch(/^\d+W$/)

    const mBands = computeCausalBands(monthlyPts, "sigma1", false, null, 2)
    expect(mBands.freq).toBe("M")
    expect(mBands.windowLabel).toMatch(/^\d+M$/)

    const ovWeekly: OverlaySeriesOption = {
      id: "ov-w",
      label: "Weekly Overlay",
      points: weeklyPts.map(([ts, v], i) => [ts, v * 0.5 + (i % 3)] as const)
    }
    const corr = computeCorrPaneData(weeklyPts, weeklyPts, [ovWeekly])
    expect(corr.freq).toBe("W")
    expect(corr.window).toBe(26)
    expect(corr.windowLabel).toBe("26W")
  })

  test("buildChartData stops overlay forward-fill past staleness limit and exposes overlay asOf metadata", () => {
    const primary: readonly (readonly [string, number])[] = [
      ["2026-01-02", 100],
      ["2026-01-15", 105],
      ["2026-02-01", 110],
      ["2026-03-20", 120],
      ["2026-06-01", 130]
    ]
    const dailyOverlay: OverlaySeriesOption = {
      id: "stale-daily",
      label: "Daily",
      freq: "D",
      points: [
        ["2026-01-01", 50],
        ["2026-01-02", 51]
      ]
    }
    const monthlyOverlay: OverlaySeriesOption = {
      id: "stale-monthly",
      label: "Monthly",
      freq: "M",
      points: [
        ["2025-12-01", 4.0],
        ["2026-01-01", 4.1]
      ]
    }
    expect(getOverlayLatestAsOf(dailyOverlay)).toBe("2026-01-02")

    const rows = buildChartData({
      visiblePoints: primary,
      activeOverlays: [dailyOverlay, monthlyOverlay],
      isRebasedActive: false,
      basePrimary: 100,
      decimals: 2
    })
    expect(rows[0].overlay0).toBe(51)
    expect(rows[0].overlay0AsOf).toBe("2026-01-02")
    expect(rows[2].overlay0).toBe(51)
    expect(rows[3].overlay0).toBeUndefined()
    expect(rows[3].overlay0AsOf).toBeUndefined()

    expect(rows[3].overlay1).toBe(4.1)
    expect(rows[3].overlay1AsOf).toBe("2026-01-01")
    expect(rows[4].overlay1).toBeUndefined()

    const csvHeader = formatCsvLines(rows).split("\n")[0]
    expect(csvHeader).not.toContain("AsOf")
  })
})

describe("Wave C antislop copy & code hygiene checks across owned files", () => {
  test("removes banned metaphors, calques, and unlocks from navigation, seriesEducation, and macroSynthesis", () => {
    const navText = ALL_NAV_ITEMS.map((i) => `${i.labelId} ${i.labelEn} ${i.subtitleId} ${i.subtitleEn}`).join(" ")
    expect(navText).not.toMatch(/Cuaca makro|Radar Berita|Bedah 39 Aset|Peta panas|hidup\b/i)

    const dfiiGuide = getSeriesBeginnerGuide("FRED:DFII10")
    expect(dfiiGuide.readId).not.toMatch(/musuh utama|bahan bakar/i)
    const pceGuide = getSeriesBeginnerGuide("FRED:PCEPILFE")
    expect(pceGuide.readEn).not.toMatch(/\bunlocks\b/i)
    const walclGuide = getSeriesBeginnerGuide("FRED:WALCL")
    expect(walclGuide.readId).not.toMatch(/air pasang/i)
    const par7Guide = getSeriesBeginnerGuide("TREASURY:PAR_7Y")
    expect(par7Guide.explainsId).not.toMatch(/perut kurva/i)

    const cStable = buildPillarConclusion("C", -0.8, "STABLE")
    expect(cStable.impactId).not.toMatch(/Inflasi lengket/i)
    const bFalling = buildPillarConclusion("B", 0.5, "FALLING")
    expect(bFalling.impactId).not.toMatch(/Angin pendorong/i)
    const eContract = buildPillarConclusion("E", -0.5, "CONTRACTING")
    expect(eContract.verdictId).not.toMatch(/bahan bakar/i)
  })

  test("enforces zero comments and <= 650 LOC across all edited w2 files", () => {
    const files = [
      resolve(import.meta.dir, "../index.css"),
      resolve(import.meta.dir, "../App.tsx"),
      resolve(import.meta.dir, "../components/ui/dialog.tsx"),
      resolve(import.meta.dir, "../components/ui/tabs.tsx"),
      resolve(import.meta.dir, "../components/ui/select.tsx"),
      resolve(import.meta.dir, "../components/ui/switch.tsx"),
      resolve(import.meta.dir, "../components/ui/button.tsx"),
      resolve(import.meta.dir, "../components/ui/popover.tsx"),
      resolve(import.meta.dir, "../components/ui/tooltip.tsx"),
      resolve(import.meta.dir, "format.ts"),
      resolve(import.meta.dir, "seriesHelper.ts"),
      resolve(import.meta.dir, "seriesPolarity.ts"),
      resolve(import.meta.dir, "../components/richChartMath.ts"),
      resolve(import.meta.dir, "i096Format.ts"),
      resolve(import.meta.dir, "navigation.ts"),
      resolve(import.meta.dir, "../components/funnel/seriesEducation.ts"),
      resolve(import.meta.dir, "../workspaces/macro/macroSynthesis.ts"),
      resolve(import.meta.dir, "../components/TopCommandBar.tsx"),
      resolve(import.meta.dir, "../components/AppSidebar.tsx"),
      resolve(import.meta.dir, "../components/CommandPalette.tsx"),
      resolve(import.meta.dir, "../components/DataHealthDrawer.tsx"),
      resolve(import.meta.dir, "../components/AlertCenterDrawer.tsx"),
      resolve(import.meta.dir, "../components/AlertRulesPanel.tsx"),
      resolve(import.meta.dir, "../components/AlertPresetStrip.tsx"),
      resolve(import.meta.dir, "../components/PresetControlBar.tsx"),
      resolve(import.meta.dir, "../components/SeriesPickerAutocomplete.tsx"),
      resolve(import.meta.dir, "../components/CrmBridgeModal.tsx"),
      resolve(import.meta.dir, "../components/CrmBridgeActions.tsx"),
      resolve(import.meta.dir, "format.test.ts")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const filePath of files) {
      const content = readFileSync(filePath, "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})
