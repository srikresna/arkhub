import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import { recomputeAssetImpact } from "./watchCalcImpact"
import { getWatchGlossaryList, WATCH_GLOSSARY } from "./watchGlossary"
import { RESET_TO_DEFAULT } from "./watchPresets"
import { computeRegimeAnalogues, type PitArchivePoint } from "./watchQuantAnalogues"
import { evaluateFormulaDsl } from "./watchQuantFormulaEval"
import { QUANT_CORE_ASSETS, QUANT_MACRO_FACTORS } from "./watchQuantMatrix"
import type { MultivariateMacroBetasResult } from "./watchQuantRidge"
import { simulateWhatIfMacroShock, ZERO_WHAT_IF_SHOCKS } from "./watchQuantShockLab"
import { computePortfolioStress, normalizeStressPositions } from "./watchQuantStress"
import { computeSystemicRisk } from "./watchQuantSystemic"

function makeWeekdaySeries(
  count: number,
  fn: (idx: number) => number,
  startIso = "2024-01-01"
): SeriesPoint[] {
  const out: SeriesPoint[] = []
  let ms = Date.parse(`${startIso}T00:00:00Z`)
  let idx = 0
  while (out.length < count) {
    const dt = new Date(ms)
    const wd = dt.getUTCDay()
    if (wd !== 0 && wd !== 6) {
      out.push([dt.toISOString().slice(0, 10), fn(idx)] as const)
      idx += 1
    }
    ms += 86_400_000
  }
  return out
}

describe("I-108 P1 Parity: Regime Analogues self-match guard & lowSample flag", () => {
  test("excludes candidate_date > latestDate - minGapDays (eliminates #10 2026-11-24 self-match) and flags lowSample when n < 5", () => {
    const target = [1.2, -0.6, 0.8, -0.4, -0.9, -0.5]
    const archive: PitArchivePoint[] = [
      {
        ts: "2020-03-16",
        z: [1.15, -0.55, 0.78, -0.35, -0.88, -0.45],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: 1.5, ES1: -2.0 },
        fwd20: { XAUUSD: 4.2, ES1: -5.1 },
        fwd60: { XAUUSD: 9.0, ES1: -8.3 }
      },
      {
        ts: "2022-06-15",
        z: [1.18, -0.58, 0.81, -0.38, -0.91, -0.48],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: 0.9, ES1: -1.4 },
        fwd20: { XAUUSD: 2.8, ES1: -3.7 },
        fwd60: { XAUUSD: null, ES1: -6.2 }
      },
      {
        ts: "2024-04-12",
        z: [1.19, -0.59, 0.79, -0.39, -0.89, -0.49],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: 1.1, ES1: -0.9 },
        fwd20: { XAUUSD: 3.1, ES1: -2.2 },
        fwd60: { XAUUSD: 5.5, ES1: -4.1 }
      },
      {
        ts: "2026-10-08",
        z: [1.2, -0.6, 0.8, -0.4, -0.9, -0.5],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: 0.7, ES1: -0.5 },
        fwd20: { XAUUSD: 1.9, ES1: -1.1 },
        fwd60: { XAUUSD: null, ES1: null }
      },
      {
        ts: "2026-11-24",
        z: [1.2, -0.6, 0.8, -0.4, -0.9, -0.5],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: 2.4, ES1: 1.1 },
        fwd20: { XAUUSD: null, ES1: null },
        fwd60: { XAUUSD: null, ES1: null }
      },
      {
        ts: "2026-12-07",
        z: [1.2, -0.6, 0.8, -0.4, -0.9, -0.5],
        quadrant: "STAGFLATION",
        fwd5: {},
        fwd20: {},
        fwd60: {}
      }
    ]

    const res = computeRegimeAnalogues(archive, target, {
      topK: 10,
      minGapDays: 60,
      metric: "mahalanobis",
      assets: ["XAUUSD", "ES1"]
    })

    const dates = res.analogues.map((a) => a.ts)
    expect(dates).not.toContain("2026-11-24")
    expect(dates).not.toContain("2026-12-07")
    expect(dates).toContain("2026-10-08")
    expect(dates.length).toBe(4)

    const xau = res.forwardSummary.XAUUSD!
    expect(xau.fwd5.n).toBe(4)
    expect(xau.fwd5.lowSample).toBe(true)
    expect(xau.fwd60.n).toBe(2)
    expect(xau.fwd60.lowSample).toBe(true)
    expect(xau.lowSample).toBe(true)

    const biggerArchive: PitArchivePoint[] = [...archive]
    for (let y = 2010; y <= 2018; y += 2) {
      biggerArchive.push({
        ts: `${y}-05-10`,
        z: [1.1 + (y - 2010) * 0.01, -0.6, 0.8, -0.4, -0.9, -0.5],
        quadrant: "STAGFLATION",
        fwd5: { XAUUSD: 1.0 },
        fwd20: { XAUUSD: 2.5 },
        fwd60: { XAUUSD: 6.0 }
      })
    }
    const resBig = computeRegimeAnalogues(biggerArchive, target, {
      topK: 10,
      minGapDays: 60,
      metric: "mahalanobis",
      assets: ["XAUUSD"]
    })
    expect(resBig.analogues.map((a) => a.ts)).not.toContain("2026-11-24")
    expect(resBig.forwardSummary.XAUUSD!.fwd5.n).toBeGreaterThanOrEqual(5)
    expect(resBig.forwardSummary.XAUUSD!.fwd5.lowSample).toBe(false)
    expect(resBig.forwardSummary.XAUUSD!.fwd20.lowSample).toBe(false)
    expect(resBig.forwardSummary.XAUUSD!.fwd60.lowSample).toBe(false)
    expect(resBig.forwardSummary.XAUUSD!.lowSample).toBe(false)
  })
})

describe("I-108 P1 Parity: Portfolio Stress CRM symbol normalization & multivariateMacroBetas wiring", () => {
  test("normalizes 6J1!, GC1!, SI1!, 6E1! with inverse JPY sign and wires MultivariateMacroBetasResult", () => {
    const normalized = normalizeStressPositions([
      { symbol: "6J1!", weight: 0.4 },
      { symbol: "GC1!", weight: 0.3 },
      { symbol: "XAUUSD", weight: 0.1 },
      { symbol: "SI1!", weight: 0.1 },
      { symbol: "6E1!", weight: 0.1 }
    ])
    expect(normalized).toEqual([
      { symbol: "USDJPY", weight: -0.4 },
      { symbol: "XAUUSD", weight: 0.4 },
      { symbol: "XAGUSD", weight: 0.1 },
      { symbol: "EURUSD", weight: 0.1 }
    ])

    const n = 160
    const seriesMap: SeriesMap = {
      "PRICE:USDJPY": makeWeekdaySeries(n, (i) => 150 + Math.sin(i * 0.14) * 3.5),
      "PRICE:XAUUSD": makeWeekdaySeries(n, (i) => 2400 + Math.cos(i * 0.11) * 45),
      "PRICE:XAGUSD": makeWeekdaySeries(n, (i) => 28 + Math.cos(i * 0.11) * 1.4),
      "PRICE:EURUSD": makeWeekdaySeries(n, (i) => 1.08 + Math.sin(i * 0.13) * 0.025),
      "PRICE:DXY": makeWeekdaySeries(n, (i) => 104 + Math.sin(i * 0.14) * 2.1),
      "FRED:DFII10": makeWeekdaySeries(n, (i) => 2.0 + Math.sin(i * 0.12) * 0.15),
      "FRED:BAMLH0A0HYM2": makeWeekdaySeries(n, (i) => 3.5 + Math.cos(i * 0.09) * 0.2),
      "FRED:VIXCLS": makeWeekdaySeries(n, (i) => 18 + Math.sin(i * 0.15) * 3),
      "YAHOO:MOVE": makeWeekdaySeries(n, (i) => 105 + Math.cos(i * 0.1) * 8),
      "CBOE:COR1M": makeWeekdaySeries(n, (i) => 26 + Math.sin(i * 0.12) * 4)
    }

    const mb: MultivariateMacroBetasResult = {
      method: "multivariate_ridge_ols",
      lambda: 1e-6,
      windowDays: 60,
      assets: ["USDJPY", "XAUUSD", "XAGUSD", "EURUSD"],
      factors: [...QUANT_MACRO_FACTORS],
      cells: [],
      matrix: [
        [0.9, 1.5, 0, 0, 0, 0, 0, 0],
        [-0.7, -2.0, 0, 0, 0, 0, 0, 0],
        [-1.1, -2.5, 0, 0, 0, 0, 0, 0],
        [-0.85, -1.2, 0, 0, 0, 0, 0, 0]
      ],
      r2ByAsset: { USDJPY: 0.6, XAUUSD: 0.6, XAGUSD: 0.5, EURUSD: 0.65 },
      nByAsset: { USDJPY: 60, XAUUSD: 60, XAGUSD: 60, EURUSD: 60 }
    }

    const stress = computePortfolioStress(
      [
        { symbol: "6J1!", weight: 0.5 },
        { symbol: "GC1!", weight: 0.3 },
        { symbol: "SI1!", weight: 0.1 },
        { symbol: "6E1!", weight: 0.1 }
      ],
      seriesMap,
      mb
    )

    expect(stress.positions.map((p) => p.symbol)).toEqual(["USDJPY", "XAUUSD", "XAGUSD", "EURUSD"])
    expect(stress.positions[0]!.weight).toBe(-0.5)
    expect(stress.annualizedVolPct).not.toBeNull()
    expect(stress.annualizedVolPct!).toBeGreaterThan(0)
    const expectedDxyBeta = -0.5 * 0.9 + 0.3 * -0.7 + 0.1 * -1.1 + 0.1 * -0.85
    const expectedDfiiBeta = -0.5 * 1.5 + 0.3 * -2.0 + 0.1 * -2.5 + 0.1 * -1.2
    expect(stress.netMacroBetas.DXY).toBeCloseTo(expectedDxyBeta, 3)
    expect(stress.netMacroBetas.DFII10).toBeCloseTo(expectedDfiiBeta, 3)

    const dxyShock = stress.parametricShocks.find((s) => s.id === "dxy_plus_3pct")!
    expect(dxyShock.portfolioPnlPct).toBeCloseTo(expectedDxyBeta * 3.0, 2)
  })
})

describe("I-108 P1 Parity: Shock Lab economic sign guardrail, Ridge shrinkage & dgs2Bp/t10yieBp wiring", () => {
  test("blocks counter-economic DFII10 +25bp -> XAUUSD +2.28% shock with transparent annotation and shrinks noisy betas", () => {
    const noisyBetas: MultivariateMacroBetasResult = {
      method: "multivariate_ridge_ols",
      lambda: 1e-6,
      windowDays: 60,
      assets: [...QUANT_CORE_ASSETS],
      factors: [...QUANT_MACRO_FACTORS],
      cells: QUANT_CORE_ASSETS.map(() => QUANT_MACRO_FACTORS.map(() => ({ beta: 0, r2: 0.4, n: 60 }))),
      matrix: QUANT_CORE_ASSETS.map((sym) => {
        if (sym === "XAUUSD") return [0.8, 9.12, 0, 0, 0, 0, 0, 0]
        if (sym === "ES1") return [0, -10.5, 0, 0, 3.2, 0, 1.4, 0]
        if (sym === "BTCUSD") return [0, 0, 0, 0, 0, 0, 0, 2.0]
        return [0, 0, 0, 0, 0, 0, 0, 0]
      }),
      r2ByAsset: Object.fromEntries(
        QUANT_CORE_ASSETS.map((s) => [s, s === "BTCUSD" ? 0.05 : 0.45])
      ),
      nByAsset: Object.fromEntries(QUANT_CORE_ASSETS.map((s) => [s, s === "BTCUSD" ? 20 : 60]))
    }

    const sim = simulateWhatIfMacroShock({
      shocks: { ...ZERO_WHAT_IF_SHOCKS, dfii10Bp: 25, netLiqB: 300 },
      multivariateMacroBetas: noisyBetas
    })

    const xau = sim.assets.find((a) => a.symbol === "XAUUSD")!
    expect(xau.simulatedReturnPct).toBeLessThanOrEqual(0)
    expect(xau.factorContributions.DFII10).toBe(0)
    const dfiiAdj = xau.betaAdjustments.find((a) => a.factor === "DFII10")
    expect(dfiiAdj).toBeDefined()
    expect(dfiiAdj!.reason).toBe("sign_guardrail")
    expect(dfiiAdj!.rawBeta).toBeCloseTo(9.12, 2)
    expect(dfiiAdj!.effectiveBeta).toBe(0)
    expect(dfiiAdj!.noteEn.includes("\u2014")).toBe(false)
    expect(dfiiAdj!.noteId.includes("\u2014")).toBe(false)

    const es1 = sim.assets.find((a) => a.symbol === "ES1")!
    const esCap = es1.betaAdjustments.find((a) => a.factor === "DFII10")
    expect(esCap?.reason).toBe("magnitude_cap")
    expect(esCap?.effectiveBeta).toBe(-6)

    const btc = sim.assets.find((a) => a.symbol === "BTCUSD")!
    const btcShrink = btc.betaAdjustments.find((a) => a.factor === "NET_LIQ")
    expect(btcShrink?.reason).toBe("ridge_shrinkage")
    expect(btcShrink!.effectiveBeta).toBeLessThan(2.0)
    expect(sim.betaGuardrailCount).toBeGreaterThanOrEqual(4)
  })

  test("wires dgs2Bp into Pillar A and t10yieBp into Pillar C and Dalio inflation heat", () => {
    const neutralBetas: MultivariateMacroBetasResult = {
      method: "multivariate_ridge_ols",
      lambda: 1e-6,
      windowDays: 60,
      assets: ["XAUUSD"],
      factors: [...QUANT_MACRO_FACTORS],
      cells: [[...QUANT_MACRO_FACTORS.map(() => ({ beta: 0, r2: 0.5, n: 60 }))]],
      matrix: [[0, 0, -1.0, 0.8, 0, 0, 0, 0]],
      r2ByAsset: { XAUUSD: 0.5 },
      nByAsset: { XAUUSD: 60 }
    }

    const res = simulateWhatIfMacroShock({
      shocks: { ...ZERO_WHAT_IF_SHOCKS, dgs2Bp: 50, t10yieBp: 40 },
      multivariateMacroBetas: neutralBetas,
      baseline: {
        pillars: { A: 0.2, B: 0, C: 0.3, D: 0.4, E: 0, F: 0 },
        pillarCHeatZ: -0.3,
        quadrant: "DISINFLATION"
      }
    })

    const pillarA = res.pillars.find((p) => p.id === "A")!
    const pillarC = res.pillars.find((p) => p.id === "C")!
    expect(pillarA.mappedFactors).toContain("DGS2")
    expect(pillarA.deltaZ).toBeLessThan(-0.5)
    expect(pillarC.mappedFactors).toContain("T10YIE")
    expect(pillarC.deltaZ).toBeLessThan(-0.5)
    expect(res.baselineQuadrantCode).toBe("DISINFLATION")
    expect(res.simulatedQuadrantCode).toBe("REFLATION")
    expect(res.quadrantShifted).toBe(true)
  })
})

describe("I-108 P1 Parity: watchCalcImpact USD-base FX polarity & G8 2Y rate differentials", () => {
  test("inverts real_yield and broad_usd polarity for USDJPY, USDCAD, USDCHF and scores all G8 2Y rate diffs", () => {
    const n = 45
    const seriesMap: SeriesMap = {
      "FRED:DFII10": makeWeekdaySeries(n, (i) => 1.8 + i * 0.015),
      "FRED:DTWEXBGS": makeWeekdaySeries(n, (i) => 120 + i * 0.25),
      "FRED:DGS2": makeWeekdaySeries(n, (i) => 4.2 + i * 0.015),
      "GLOBAL:YIELD_2Y_JP": makeWeekdaySeries(n, () => 0.4),
      "BOC:GOC_2Y": makeWeekdaySeries(n, () => 3.1),
      "SNB:CONFED_2Y": makeWeekdaySeries(n, () => 0.5),
      "GLOBAL:YIELD_2Y_DE": makeWeekdaySeries(n, () => 2.2),
      "RBA:ACGB_2Y": makeWeekdaySeries(n, (i) => 3.8 + i * 0.025),
      "RBNZ:NZGB_2Y": makeWeekdaySeries(n, (i) => 3.9 + i * 0.02)
    }

    const customParams = { ...RESET_TO_DEFAULT, presetId: "custom" as const, deltaLookbackDays: 15 }

    for (const sym of ["USDJPY", "USDCAD", "USDCHF"] as const) {
      const res = recomputeAssetImpact(
        {
          symbol: sym,
          name: sym,
          group: "FX",
          score: 0,
          verdict: "MIXED",
          drivers: [
            {
              id: "real_yield",
              domain: "MACRO",
              label: "US 10Y Real Yield",
              reading: "0%",
              impact: 0,
              weight: 20,
              reason_id: "",
              reason_en: ""
            },
            {
              id: "broad_usd",
              domain: "MACRO",
              label: "Broad USD",
              reading: "120",
              impact: 0,
              weight: 20,
              reason_id: "",
              reason_en: ""
            },
            {
              id: `yield_diff_2y_${sym.toLowerCase()}`,
              domain: "MACRO",
              label: "2Y Spread",
              reading: "0 bp",
              impact: 0,
              weight: 24,
              reason_id: "",
              reason_en: ""
            }
          ]
        },
        seriesMap,
        customParams
      )
      expect(res.drivers[0]!.impact).toBe(1)
      expect(res.drivers[1]!.impact).toBe(1)
      expect(res.drivers[2]!.impact).toBe(1)
    }

    const eurRes = recomputeAssetImpact(
      {
        symbol: "EURUSD",
        name: "EURUSD",
        group: "FX",
        score: 0,
        verdict: "MIXED",
        drivers: [
          {
            id: "broad_usd",
            domain: "MACRO",
            label: "Broad USD",
            reading: "120",
            impact: 0,
            weight: 20,
            reason_id: "",
            reason_en: ""
          },
          {
            id: "yield_diff_2y_eurusd",
            domain: "MACRO",
            label: "2Y Spread",
            reading: "0 bp",
            impact: 0,
            weight: 24,
            reason_id: "",
            reason_en: ""
          }
        ]
      },
      seriesMap,
      customParams
    )
    expect(eurRes.drivers[0]!.impact).toBe(-1)
    expect(eurRes.drivers[1]!.impact).toBe(-1)

    const audJpyRes = recomputeAssetImpact(
      {
        symbol: "AUDJPY",
        name: "AUDJPY",
        group: "FX_CROSS",
        score: 0,
        verdict: "MIXED",
        drivers: [
          {
            id: "fx_rate_diff_2y",
            domain: "MACRO",
            label: "G8 2Y Rate Diff",
            reading: "0 bp",
            impact: 0,
            weight: 24,
            reason_id: "",
            reason_en: ""
          }
        ]
      },
      seriesMap,
      customParams
    )
    expect(audJpyRes.drivers[0]!.impact).toBe(1)
    expect(audJpyRes.drivers[0]!.recomputedFromRaw).toBe(true)
  })
})

describe("I-108 P1 Parity: Systemic Risk out-of-sample lagging covariance baseline", () => {
  test("prevents current-day shock from contaminating baseline covariance and history", () => {
    const dates = makeWeekdaySeries(120, (i) => i).map((p) => p[0])
    const buildMaps = (shockFinalDay: boolean): Map<string, Map<string, number>> => {
      const assets = ["A", "B", "C", "D"]
      const out = new Map<string, Map<string, number>>()
      for (let a = 0; a < assets.length; a += 1) {
        const mp = new Map<string, number>()
        for (let t = 0; t < dates.length; t += 1) {
          const base = Math.sin(t * (0.21 + a * 0.09)) * 0.8 + Math.cos(t * (0.37 + a * 0.07)) * 0.5
          const isLast = t === dates.length - 1
          const val = shockFinalDay && isLast ? (a % 2 === 0 ? 18.0 : -18.0) : base
          mp.set(dates[t]!, val)
        }
        out.set(assets[a]!, mp)
      }
      return out
    }

    const calm = computeSystemicRisk(["A", "B", "C", "D"], buildMaps(false))
    const shocked = computeSystemicRisk(["A", "B", "C", "D"], buildMaps(true))

    expect(calm.turbulence.history.length).toBeGreaterThan(10)
    expect(shocked.turbulence.history.length).toBe(calm.turbulence.history.length)
    for (let i = 0; i < calm.turbulence.history.length - 1; i += 1) {
      expect(shocked.turbulence.history[i]!.dt).toBe(calm.turbulence.history[i]!.dt)
    }
    expect(shocked.turbulence.normalizedDt!).toBeGreaterThan(calm.turbulence.normalizedDt! * 25)
    expect(shocked.turbulence.percentile).toBe(100)
    expect(shocked.turbulence.regimeShiftAlert).toBe(true)
  })
})

describe("I-108 P1 Parity: Formula DSL NaN/Infinity, divide-by-zero & unsafe window guards", () => {
  test("blocks scalar/series divide-by-zero, overflow to Infinity, NaN propagation, and unsafe windows", () => {
    const clean = makeWeekdaySeries(30, (i) => 100 + i * 2)
    const dirtyWithZeros: SeriesPoint[] = clean.map(([ts, v], i) => {
      if (i === 5) return [ts, Number.NaN] as const
      if (i === 6) return [ts, Number.POSITIVE_INFINITY] as const
      if (i === 10) return [ts, 0] as const
      return [ts, v] as const
    })
    const hugeSeries = makeWeekdaySeries(30, () => 1e305)
    const map: SeriesMap = {
      "PRICE:A": clean,
      "PRICE:B": dirtyWithZeros,
      "PRICE:HUGE": hugeSeries
    }

    expect(() => evaluateFormulaDsl("10 / 0", map)).toThrow()
    expect(() => evaluateFormulaDsl("PRICE:A / 0", map)).toThrow()
    expect(() => evaluateFormulaDsl("corr(PRICE:A, PRICE:B, 2)", map)).toThrow()
    expect(() => evaluateFormulaDsl("ma(PRICE:A, 5.5)", map)).toThrow()
    expect(() => evaluateFormulaDsl("zscore(PRICE:A, 0)", map)).toThrow()
    expect(() => evaluateFormulaDsl("ma(PRICE:A, 999)", map)).toThrow()

    const divRes = evaluateFormulaDsl("PRICE:A / PRICE:B", map)
    expect(divRes.points.length).toBeGreaterThan(0)
    expect(divRes.points.every(([, v]) => Number.isFinite(v))).toBe(true)

    const overflowRes = evaluateFormulaDsl("PRICE:HUGE * 1000000", map)
    expect(overflowRes.points.length).toBe(0)
    expect(overflowRes.latest).toBeNull()
    expect(overflowRes.stats.mean).toBeNull()

    const hugeDirect = evaluateFormulaDsl("PRICE:HUGE", map)
    expect(hugeDirect.points.every(([, v]) => Number.isFinite(v))).toBe(true)
    expect(hugeDirect.stats.max).not.toBe(Number.POSITIVE_INFINITY)
  })
})

describe("I-108 P1 Parity: Glossary completeness, aliases, API parity & strict hygiene", () => {
  test("exposes gli_liquidity_cycle, shapley_r2 alias, contango, and backwardation with 0 em-dashes", () => {
    for (const key of ["gli_liquidity_cycle", "contango", "backwardation"] as const) {
      const entry = WATCH_GLOSSARY[key]
      expect(entry).toBeDefined()
      expect(entry!.key).toBe(key)
      expect(entry!.titleId.length).toBeGreaterThan(5)
      expect(entry!.titleEn.length).toBeGreaterThan(5)
      expect(entry!.plainId.length).toBeGreaterThan(40)
      expect(entry!.plainEn.length).toBeGreaterThan(40)
      expect(entry!.foundationId.length).toBeGreaterThan(40)
      expect(entry!.foundationEn.length).toBeGreaterThan(40)
      expect(entry!.references?.length ?? 0).toBeGreaterThanOrEqual(1)
    }

    expect(WATCH_GLOSSARY.contango!.titleEn).not.toContain("CME FUTURES FLOW")
    expect(WATCH_GLOSSARY.backwardation!.titleEn).not.toContain("CME FUTURES FLOW")
    expect(WATCH_GLOSSARY.shapley_r2).toBe(WATCH_GLOSSARY.active_drivers_shapley)

    const listKeys = getWatchGlossaryList().map((e) => e.key)
    expect(listKeys.filter((k) => k === "active_drivers_shapley").length).toBe(1)

    for (const entry of Object.values(WATCH_GLOSSARY)) {
      for (const txt of [
        entry.titleId,
        entry.titleEn,
        entry.plainId,
        entry.plainEn,
        entry.foundationId,
        entry.foundationEn,
        entry.marketImpactId,
        entry.marketImpactEn
      ]) {
        expect(txt.includes("\u2014")).toBe(false)
      }
    }
  })

  test("hygiene: all Wave 2 owned TS files have zero code comments, <= 650 LOC, and zero prose em-dashes", () => {
    const repoRoot = resolve(import.meta.dir, "../../..")
    const ownedFiles = [
      "packages/shared/src/watchQuantAnalogues.ts",
      "packages/shared/src/watchQuantStress.ts",
      "packages/shared/src/watchQuantShockLab.ts",
      "packages/shared/src/watchCalcImpact.ts",
      "packages/shared/src/watchQuantSystemic.ts",
      "packages/shared/src/watchQuantFormulaEval.ts",
      "packages/shared/src/watchGlossary.ts",
      "packages/shared/src/watchGlossaryMacro.ts",
      "packages/shared/src/watchGlossaryQuant.ts",
      "packages/shared/src/watchI108P1Parity.test.ts",
      "apps/api/src/services/watchQuantWorkbench.ts",
      "apps/api/src/routes/watch.ts"
    ]

    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m

    for (const rel of ownedFiles) {
      const content = readFileSync(resolve(repoRoot, rel), "utf8")
      const lineCount = content.split(/\r?\n/).length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      if (!rel.endsWith(".test.ts")) {
        expect(content.includes("\u2014")).toBe(false)
      }
    }

    const workbenchSrc = readFileSync(
      resolve(repoRoot, "apps/api/src/services/watchQuantWorkbench.ts"),
      "utf8"
    )
    expect(workbenchSrc).toContain("normalizeCrmSymbolWithSign")
    expect(workbenchSrc).toContain("computePortfolioStress(cleaned, seriesMap, multivariateMacroBetas)")

    const watchRouteSrc = readFileSync(resolve(repoRoot, "apps/api/src/routes/watch.ts"), "utf8")
    expect(watchRouteSrc).toContain("export function sanitizeCfdOffsets")
    expect(watchRouteSrc).toContain("cfdOffsets: t.Optional(t.Record(")
  })
})
