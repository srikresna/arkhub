import { describe, expect, test } from "bun:test"
import type { SeriesPoint } from "./watchCalcEngine"
import {
  computeCrossAssetQuant,
  computeMultivariateRidgeMacroBetas,
  QUANT_CORE_ASSETS,
  QUANT_MACRO_FACTORS,
  simulateWhatIfMacroShock,
  WHAT_IF_SHOCK_PRESETS,
  ZERO_WHAT_IF_SHOCKS,
  type MultivariateMacroBetasResult
} from "./watchQuant"
import { olsBeta } from "./watchQuantMatrix"

function makeDailyMap(count: number, fn: (i: number) => number): Map<string, number> {
  const startMs = Date.parse("2025-01-01T00:00:00Z")
  const out = new Map<string, number>()
  for (let i = 0; i < count; i += 1) {
    const day = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
    out.set(day, fn(i))
  }
  return out
}

function makeDailySeries(count: number, fn: (i: number) => number): SeriesPoint[] {
  const startMs = Date.parse("2025-01-01T00:00:00Z")
  const out: SeriesPoint[] = []
  for (let i = 0; i < count; i += 1) {
    const day = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
    out.push([day, fn(i)] as const)
  }
  return out
}

describe("computeMultivariateRidgeMacroBetas", () => {
  test("eliminates univariate collinearity double-counting via joint Ridge OLS", () => {
    const n = 90
    const x1Vals: number[] = []
    const x2Vals: number[] = []
    const yVals: number[] = []

    const f1Map = makeDailyMap(n, (i) => {
      const v = Math.sin(i * 0.27) * 1.4 + Math.cos(i * 0.61) * 0.8
      x1Vals.push(v)
      return v
    })
    const f2Map = makeDailyMap(n, (i) => {
      const v = x1Vals[i]! * 0.95 + Math.sin(i * 1.37) * 0.18
      x2Vals.push(v)
      return v
    })
    const assetMap = makeDailyMap(n, (i) => {
      const v = 0.05 + 2.0 * x1Vals[i]! + 0.0 * x2Vals[i]!
      yVals.push(v)
      return v
    })

    const uni1 = olsBeta(yVals, x1Vals).beta!
    const uni2 = olsBeta(yVals, x2Vals).beta!
    expect(uni1 + uni2).toBeGreaterThan(3.5)

    const multi = computeMultivariateRidgeMacroBetas(
      ["XAUUSD"],
      new Map([["XAUUSD", assetMap]]),
      new Map([
        ["DXY", f1Map],
        ["DFII10", f2Map]
      ]),
      { factors: ["DXY", "DFII10"], windowDays: 90, lambda: 1e-6 }
    )

    const b1 = multi.matrix[0]![0]!
    const b2 = multi.matrix[0]![1]!
    expect(b1).toBeCloseTo(2.0, 2)
    expect(Math.abs(b2)).toBeLessThan(0.05)
    expect(b1 + b2).toBeCloseTo(2.0, 2)
    expect(multi.r2ByAsset.XAUUSD).toBeCloseTo(1.0, 3)
  })

  test("computeCrossAssetQuant exposes 14x8 multivariateMacroBetas alongside legacy macroBetas", () => {
    const n = 120
    const noise = (i: number, k: number) =>
      Math.sin(i * (0.19 + k * 0.03)) * 0.9 + Math.cos(i * (0.47 + k * 0.02)) * 0.5
    const seriesMap: Record<string, readonly SeriesPoint[]> = {
      "FRED:DFII10": makeDailySeries(n, (i) => 1.9 + noise(i, 1) * 0.12),
      "FRED:DGS2": makeDailySeries(n, (i) => 4.2 + noise(i, 2) * 0.1),
      "FRED:DGS10": makeDailySeries(n, (i) => 4.4 + noise(i, 3) * 0.11),
      "FRED:T10YIE": makeDailySeries(n, (i) => 2.3 + noise(i, 4) * 0.06),
      "FRED:BAMLH0A0HYM2": makeDailySeries(n, (i) => 3.5 + noise(i, 5) * 0.18),
      "FRED:VIXCLS": makeDailySeries(n, (i) => 18 + noise(i, 6) * 2.4),
      "FRED:WALCL": makeDailySeries(n, (i) => 7_000_000 + i * 500 + noise(i, 7) * 40_000),
      "FISCAL:TGA_DAILY": makeDailySeries(n, (i) => 700_000 + noise(i, 8) * 30_000),
      "FRED:RRPONTSYD": makeDailySeries(n, (i) => 250 + noise(i, 9) * 20)
    }
    for (let idx = 0; idx < QUANT_CORE_ASSETS.length; idx += 1) {
      const sym = QUANT_CORE_ASSETS[idx]!
      seriesMap[`PRICE:${sym}`] = makeDailySeries(
        n,
        (i) => 100 + idx * 10 + i * 0.15 + noise(i, idx + 10) * 3.2
      )
    }

    const res = computeCrossAssetQuant(seriesMap)
    expect(res.macroBetas.matrix.length).toBe(14)
    expect(res.multivariateMacroBetas.method).toBe("multivariate_ridge_ols")
    expect(res.multivariateMacroBetas.lambda).toBe(1e-6)
    expect(res.multivariateMacroBetas.assets.length).toBe(14)
    expect(res.multivariateMacroBetas.factors).toEqual([...QUANT_MACRO_FACTORS])
    expect(res.multivariateMacroBetas.matrix.length).toBe(14)
    expect(res.multivariateMacroBetas.matrix[0]!.length).toBe(8)
  })
})

describe("simulateWhatIfMacroShock and Non-Linear Veto Switches", () => {
  const synthMultiBetas: MultivariateMacroBetasResult = {
    method: "multivariate_ridge_ols",
    lambda: 1e-6,
    windowDays: 60,
    assets: [...QUANT_CORE_ASSETS],
    factors: [...QUANT_MACRO_FACTORS],
    cells: QUANT_CORE_ASSETS.map(() =>
      QUANT_MACRO_FACTORS.map(() => ({ beta: 0, r2: 0.5, n: 60 }))
    ),
    matrix: QUANT_CORE_ASSETS.map((sym) => {
      if (sym === "XAUUSD") return [-0.6, -2.2, 0, 0, -0.4, 0.2, 0.05, 0.3]
      if (sym === "ES1") return [-0.5, -1.5, 0, 0, -2.5, -0.1, -0.35, 0.4]
      if (sym === "BTCUSD") return [-1.0, -2.0, 0, 0, -3.0, 0, -0.4, 1.2]
      return [-0.2, -0.5, 0, 0, -0.5, 0.1, -0.1, 0.2]
    }),
    r2ByAsset: Object.fromEntries(QUANT_CORE_ASSETS.map((s) => [s, 0.55])),
    nByAsset: Object.fromEntries(QUANT_CORE_ASSETS.map((s) => [s, 60]))
  }

  test("computes exact sum(beta_multi * delta_f), direct vs proxy pillar mapping, and portfolio PnL", () => {
    const res = simulateWhatIfMacroShock({
      shocks: {
        dfii10Bp: 50,
        hyOasBp: 0,
        dxyPct: 2.0,
        oilPct: 0,
        vixPts: 0,
        netLiqB: 0
      },
      multivariateMacroBetas: synthMultiBetas,
      portfolioWeights: { XAUUSD: 0.5, ES1: 0.5 }
    })

    const xau = res.assets.find((a) => a.symbol === "XAUUSD")!
    const es1 = res.assets.find((a) => a.symbol === "ES1")!
    expect(xau.simulatedReturnPct).toBeCloseTo(-0.6 * 2.0 + -2.2 * 0.5, 3)
    expect(es1.simulatedReturnPct).toBeCloseTo(-0.5 * 2.0 + -1.5 * 0.5, 3)
    expect(res.portfolioSimulatedPnlPct).toBeCloseTo(
      0.5 * xau.simulatedReturnPct + 0.5 * es1.simulatedReturnPct,
      2
    )

    const pillarB = res.pillars.find((p) => p.id === "B")!
    const pillarA = res.pillars.find((p) => p.id === "A")!
    const pillarE = res.pillars.find((p) => p.id === "E")!
    const pillarF = res.pillars.find((p) => p.id === "F")!
    expect(pillarB.mappingKind).toBe("direct")
    expect(pillarE.mappingKind).toBe("direct")
    expect(pillarF.mappingKind).toBe("direct")
    expect(pillarA.mappingKind).toBe("proxy")
    expect(pillarB.deltaZ).toBeLessThan(0)
  })

  test("triggers RQ-03 Crypto Veto via Pillar F <= -0.5 OR G3 delta < -150", () => {
    const byG3 = simulateWhatIfMacroShock({
      shocks: { ...ZERO_WHAT_IF_SHOCKS, netLiqB: -200 },
      multivariateMacroBetas: synthMultiBetas,
      baseline: {
        pillars: { A: 0, B: 0, C: 0, D: 0.4, E: 0.3, F: 0.5 },
        g3Delta13wB: 10,
        assetBaselines: {
          BTCUSD: { score: 45, verdict: "TAILWIND", group: "CRYPTO" }
        }
      }
    })
    expect(byG3.vetoes.rq03CryptoVeto.active).toBe(true)
    const btc = byG3.assets.find((a) => a.symbol === "BTCUSD")!
    expect(btc.activeVetoes).toContain("RQ-03")
    expect(btc.simulatedVerdict).toBe("HEADWIND")
    expect(btc.verdictFlipped).toBe(true)

    const byPillarF = simulateWhatIfMacroShock({
      shocks: { ...ZERO_WHAT_IF_SHOCKS, hyOasBp: 100 },
      multivariateMacroBetas: synthMultiBetas,
      baseline: {
        pillars: { A: 0, B: 0, C: 0, D: 0.2, E: 0.2, F: 0.0 },
        g3Delta13wB: 50
      }
    })
    expect(byPillarF.vetoes.rq03CryptoVeto.active).toBe(true)
  })

  test("triggers RQ-02 Metals Defensive Overlay and BIS-1380 Gold Dash-for-Cash Veto deterministically", () => {
    const rq02Only = simulateWhatIfMacroShock({
      shocks: { ...ZERO_WHAT_IF_SHOCKS, hyOasBp: 120, oilPct: -5 },
      multivariateMacroBetas: synthMultiBetas,
      baseline: {
        pillars: { A: 0, B: 0, C: 0, D: -0.2, E: 0, F: 0 },
        pillarCHeatZ: -0.4,
        ebpLevel: 0.1,
        hyOasLevel: 3.0,
        assetBaselines: {
          XAUUSD: { score: 0, verdict: "MIXED", group: "METALS" }
        }
      }
    })
    expect(rq02Only.vetoes.rq02MetalsDefensiveOverlay.active).toBe(true)
    expect(rq02Only.vetoes.bis1380GoldDashForCashVeto.active).toBe(false)
    const xauDef = rq02Only.assets.find((a) => a.symbol === "XAUUSD")!
    expect(xauDef.activeVetoes).toContain("RQ-02")
    expect(xauDef.simulatedVerdict).toBe("TAILWIND")

    const bisPreset = WHAT_IF_SHOCK_PRESETS.find((p) => p.id === "credit_crunch_dash_for_cash")!
    const bisSim = simulateWhatIfMacroShock({
      shocks: bisPreset.shocks,
      multivariateMacroBetas: synthMultiBetas,
      baseline: {
        pillars: { A: 0, B: 0, C: 0, D: 0.2, E: 0, F: 0.1 },
        hyOasLevel: 3.2,
        ebpLevel: 0.1,
        assetBaselines: {
          XAUUSD: { score: 35, verdict: "TAILWIND", group: "METALS" }
        }
      }
    })
    expect(bisSim.vetoes.bis1380GoldDashForCashVeto.active).toBe(true)
    const xauBis = bisSim.assets.find((a) => a.symbol === "XAUUSD")!
    expect(xauBis.activeVetoes).toContain("BIS-1380")
    expect(xauBis.simulatedScore).toBeLessThanOrEqual(-15)
    expect(xauBis.verdictFlipped).toBe(true)
  })
})
