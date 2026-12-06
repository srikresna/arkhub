import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  computeLiveExactShapleyR2,
  recomputeAssetImpact,
  recomputeMacroPillars,
  rollingCorrelation,
  type CanonicalAssetInput,
  type SeriesMap,
  type SeriesPoint
} from "./watchCalcEngine"
import { RESET_TO_DEFAULT } from "./watchPresets"
import { WATCH_GLOSSARY } from "./watchGlossary"
import {
  computeBestLagCorrelation,
  computeCrossAssetQuant,
  computePortfolioStress,
  computeRollingCorrelation,
  detectSeriesChangeMode,
  evaluateFormulaDsl,
  extractFormulaSeriesIds
} from "./watchQuant"
import { generateLiveVerdict } from "./watchVerdicts"

function makeCalendarSeries(
  count: number,
  fn: (dayIndex: number, dateIso: string, dow: number) => number,
  startIso = "2024-01-01"
): SeriesPoint[] {
  const startMs = Date.parse(`${startIso}T00:00:00Z`)
  const out: SeriesPoint[] = []
  for (let i = 0; i < count; i += 1) {
    const dt = new Date(startMs + i * 86_400_000)
    const iso = dt.toISOString().slice(0, 10)
    out.push([iso, fn(i, iso, dt.getUTCDay())] as const)
  }
  return out
}

function makeWeekdaySeries(
  count: number,
  fn: (idx: number, dateIso: string) => number,
  startIso = "2024-01-01"
): SeriesPoint[] {
  const startMs = Date.parse(`${startIso}T00:00:00Z`)
  const out: SeriesPoint[] = []
  let cursor = startMs
  while (out.length < count) {
    const dt = new Date(cursor)
    const dow = dt.getUTCDay()
    if (dow !== 0 && dow !== 6) {
      const iso = dt.toISOString().slice(0, 10)
      out.push([iso, fn(out.length, iso)] as const)
    }
    cursor += 86_400_000
  }
  return out
}

describe("Phase 0 shared bugfixes", () => {
  test("BUG-P1-01: default preset preserves canonical impact without WALCL/NetLiq drift", () => {
    const asset: CanonicalAssetInput = {
      symbol: "BTCUSD",
      name: "Bitcoin",
      group: "CRYPTO",
      score: 100,
      verdict: "TAILWIND",
      drivers: [
        {
          id: "fed_liquidity",
          domain: "MACRO",
          label: "Fed Balance Sheet Flow (4W)",
          reading: "$6.80T (+25.0B/4w)",
          impact: 1,
          weight: 15,
          reason_id: "Neraca Fed naik.",
          reason_en: "Fed balance sheet expanded."
        }
      ]
    }
    const walcl = makeCalendarSeries(35, (i) => 6_800_000 - i * 5000, "2025-01-01")
    const tga = makeCalendarSeries(35, (i) => 500_000 + i * 20_000, "2025-01-01")
    const rrp = makeCalendarSeries(35, () => 200, "2025-01-01")
    const macroCtx = recomputeMacroPillars({ "FRED:WALCL": walcl }, RESET_TO_DEFAULT)

    const res = recomputeAssetImpact(
      asset,
      { "FRED:WALCL": walcl, "FISCAL:TGA_DAILY": tga, "FRED:RRPONTSYD": rrp },
      RESET_TO_DEFAULT,
      macroCtx
    )
    expect(res.score).toBe(100)
    expect(res.deltaFromBaseline).toBe(0)
    expect(res.drivers[0]?.recomputedFromRaw).toBe(false)
    expect(res.drivers[0]?.impact).toBe(1)
  })

  test("BUG-P1-05 & BUG-P2-04: 365D crypto vol, weekday regression alignment, and leveraged DD clamp <= 100%", () => {
    const nDays = 400
    let btcPx = 50_000
    const btc7d: SeriesPoint[] = []
    const startMs = Date.parse("2024-01-01T00:00:00Z")
    for (let i = 0; i < nDays; i += 1) {
      const dt = new Date(startMs + i * 86_400_000)
      const iso = dt.toISOString().slice(0, 10)
      if (i > 0) {
        const dailyRet = i % 2 === 0 ? 0.02 : -0.02
        btcPx *= 1 + dailyRet
      }
      btc7d.push([iso, btcPx] as const)
    }

    const soloStress = computePortfolioStress([{ symbol: "BTCUSD", weight: 1 }], {
      "PRICE:BTCUSD": btc7d
    })
    expect(soloStress.observationDays).toBe(365)
    expect(soloStress.annualizedVolPct).not.toBeNull()
    expect(soloStress.annualizedVolPct!).toBeGreaterThan(36)
    expect(soloStress.annualizedVolPct!).toBeLessThan(40.5)

    const es5d = makeWeekdaySeries(290, (i) => 5000 * Math.pow(1.0005, i), "2024-01-01")
    const mixedStress = computePortfolioStress(
      [{ symbol: "ES1", weight: 0.5 }, { symbol: "BTCUSD", weight: 0.5 }],
      { "PRICE:ES1": es5d, "PRICE:BTCUSD": btc7d }
    )
    expect(mixedStress.observationDays).toBeLessThanOrEqual(252)

    const crashDays = 20
    const crashStart = Date.parse("2020-02-20T00:00:00Z")
    const crashBtc: SeriesPoint[] = []
    let px = 10_000
    for (let i = 0; i < crashDays; i += 1) {
      const iso = new Date(crashStart + i * 86_400_000).toISOString().slice(0, 10)
      if (i > 0) px *= i === 10 ? 0.6 : 0.97
      crashBtc.push([iso, px] as const)
    }
    const levStress = computePortfolioStress([{ symbol: "BTCUSD", weight: 5 }], {
      "PRICE:BTCUSD": crashBtc
    })
    for (const ep of levStress.historicalEpisodes) {
      expect(ep.maxDrawdownPct).toBeGreaterThanOrEqual(-100)
      expect(ep.maxDrawdownPct).toBeLessThanOrEqual(0)
    }

    const dxy5d = makeWeekdaySeries(120, (i) => 100 + Math.sin(i * 0.25) * 3, "2025-01-01")
    const dxyByDate = new Map(dxy5d.map(([d, v]) => [d, v]))
    const btcWithWildWeekend: SeriesPoint[] = []
    let lastValid = 60_000
    const shapStart = Date.parse("2025-01-01T00:00:00Z")
    for (let i = 0; i < 170; i += 1) {
      const dt = new Date(shapStart + i * 86_400_000)
      const iso = dt.toISOString().slice(0, 10)
      const dow = dt.getUTCDay()
      const dxyV = dxyByDate.get(iso)
      if (dow === 0 || dow === 6) {
        btcWithWildWeekend.push([iso, lastValid * 1.45] as const)
      } else if (dxyV !== undefined) {
        lastValid = 60_000 * Math.exp(-(dxyV - 100) * 0.04)
        btcWithWildWeekend.push([iso, lastValid] as const)
      }
    }
    const shap = computeLiveExactShapleyR2(
      btcWithWildWeekend,
      { dxy_daily: dxy5d },
      90,
      18,
      { symbol: "BTCUSD" }
    )
    expect(shap).not.toBeNull()
    expect(shap!.totalR2).toBeGreaterThan(0.95)

    const cross = computeCrossAssetQuant({
      "PRICE:BTCUSD": btcWithWildWeekend,
      "PRICE:DXY": dxy5d,
      "PRICE:ES1": makeWeekdaySeries(120, (i) => 5000 + Math.cos(i * 0.2) * 50, "2025-01-01")
    })
    const btcIdx = cross.assets.indexOf("BTCUSD")
    const dxyIdx = cross.assets.indexOf("DXY")
    expect(cross.correlations.w60[btcIdx]![dxyIdx]!).toBeLessThan(-0.9)
  })

  test("BUG-P1-06: rolling and best-lag correlations operate on stationary changes by default", () => {
    const n = 140
    let state = 1337
    const nextRand = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return (state / 0xffffffff) - 0.5
    }
    let levelA = 100
    let levelB = 200
    const trendA: SeriesPoint[] = []
    const trendB: SeriesPoint[] = []
    const startMs = Date.parse("2024-01-01T00:00:00Z")
    for (let i = 0; i < n; i += 1) {
      const iso = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
      levelA = levelA * (1 + 0.005 + nextRand() * 0.03)
      levelB = levelB * (1 + 0.005 + nextRand() * 0.03)
      trendA.push([iso, levelA] as const)
      trendB.push([iso, levelB] as const)
    }

    const rawLevelCorr = rollingCorrelation(trendA, trendB, 60, { stationary: false })
    const stationaryCorr = rollingCorrelation(trendA, trendB, 60)
    expect(rawLevelCorr[rawLevelCorr.length - 1]![1]).toBeGreaterThan(0.85)
    expect(Math.abs(stationaryCorr[stationaryCorr.length - 1]![1])).toBeLessThan(0.4)

    const rawLag = computeBestLagCorrelation(trendA, trendB, 10, { stationary: false })
    const statLag = computeBestLagCorrelation(trendA, trendB, 10)
    expect(Math.abs(rawLag.bestCorr!)).toBeGreaterThan(0.85)
    expect(Math.abs(statLag.bestCorr!)).toBeLessThan(0.4)

    const rollQuant = computeRollingCorrelation(trendA, trendB, 60)
    expect(Math.abs(rollQuant[rollQuant.length - 1]!.value)).toBeLessThan(0.4)
    expect(detectSeriesChangeMode([["2025-01-01", 1.15]], "BAA_AAA")).toBe("diff")
  })

  test("BUG-P1-09: RQ-03 veto watchNext cites Pillar F Z > -0.50 AND G3 Liquidity delta13W >= -$150B", () => {
    const resEn = generateLiveVerdict({
      metricId: "asset_impact",
      lang: "en",
      value: -10,
      unit: "score",
      asOf: "2026-12-05",
      nowUtc: "2026-12-06T00:00:00Z",
      freq: "D",
      delta: null,
      deltaWindowLabel: "20d",
      state: "HEADWIND",
      extra: { symbol: "BTCUSD", vetoActive: true }
    })
    expect(resEn.watchNextEn).toContain("Pillar F Z > −0.50")
    expect(resEn.watchNextEn).toContain("G3 Liquidity Δ13W ≥ −$150B")
    expect(resEn.watchNextEn).not.toContain("EBP")
    expect(resEn.watchNextEn).not.toContain("60D drawdown")
    expect(resEn.watchNextId).toContain("Pilar F Z > −0,50")
    expect(resEn.watchNextId).toContain("G3 Δ13W ≥ −$150B")
  })

  test("BUG-P2-03: WATCH_GLOSSARY exposes crypto_risk_gate, metals_defensive_overlay, and eia_weekly_inventory", () => {
    for (const key of ["crypto_risk_gate", "metals_defensive_overlay", "eia_weekly_inventory"] as const) {
      const entry = WATCH_GLOSSARY[key]
      expect(entry).toBeDefined()
      expect(entry!.plainId.length).toBeGreaterThan(40)
      expect(entry!.plainEn.length).toBeGreaterThan(40)
      expect(entry!.formula?.length).toBeGreaterThan(5)
      expect(entry!.plainId.toLowerCase()).not.toContain("analogi")
    }
  })

  test("BUG-P2-07: formula parser allows hyphenated Series IDs without breaking binary subtraction", () => {
    expect(extractFormulaSeriesIds("NYFED:PDPOSGS-BFRN")).toEqual(["NYFED:PDPOSGS-BFRN"])
    expect(extractFormulaSeriesIds("PD:PDPOSGSC-L2 + PD:PDPOSGSC-G2L3")).toEqual([
      "PD:PDPOSGSC-L2",
      "PD:PDPOSGSC-G2L3"
    ])
    expect(extractFormulaSeriesIds("PD:PDPOSGSC-L2 - PD:PDPOSGSC-G2L3")).toEqual([
      "PD:PDPOSGSC-L2",
      "PD:PDPOSGSC-G2L3"
    ])
    expect(extractFormulaSeriesIds("FRED:DGS10-FRED:DGS2")).toEqual(["FRED:DGS10", "FRED:DGS2"])
    expect(extractFormulaSeriesIds("NYFED:PDPOSGS-BFRN-10")).toEqual(["NYFED:PDPOSGS-BFRN"])
    expect(extractFormulaSeriesIds("zscore(NYFED:PDPOSGS-BFRN, 20)")).toEqual(["NYFED:PDPOSGS-BFRN"])

    const sMap: SeriesMap = {
      "NYFED:PDPOSGS-BFRN": makeWeekdaySeries(40, (i) => 100 + i * 2),
      "PD:PDPOSGSC-L2": makeWeekdaySeries(40, (i) => 50 + i)
    }
    const evaluated = evaluateFormulaDsl("NYFED:PDPOSGS-BFRN - PD:PDPOSGSC-L2", sMap)
    expect(evaluated.points.length).toBe(40)
    expect(evaluated.points[0]![1]).toBe(50)
    expect(evaluated.points[39]![1]).toBe(89)

    const tightSub = evaluateFormulaDsl("NYFED:PDPOSGS-BFRN-PD:PDPOSGSC-L2", sMap)
    expect(tightSub.points[39]![1]).toBe(89)
  })

  test("enforces zero comments and <= 650 LOC across all edited shared files", () => {
    const files = [
      "watchCalcImpact.ts",
      "watchCalcMath.ts",
      "watchCalcShapley.ts",
      "watchGlossaryFlow.ts",
      "watchGlossaryQuant.ts",
      "watchQuant.ts",
      "watchQuantCrossAsset.ts",
      "watchQuantFormulaParser.ts",
      "watchQuantLeadLag.ts",
      "watchQuantMatrix.ts",
      "watchQuantStress.ts",
      "watchVerdictsAssets.ts",
      "watchPhase0Bugfix.test.ts"
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const f of files) {
      const content = readFileSync(resolve(import.meta.dir, f), "utf8")
      const lines = content.split("\n").length
      expect(lines).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})
