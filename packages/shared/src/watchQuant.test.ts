import { describe, expect, test } from "bun:test"
import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import {
  computeCrossAssetQuant,
  computeLeadLagCrossCorrelation,
  computePortfolioStress,
  computeRegimeAnalogues,
  detectSeriesChangeMode,
  evaluateFormulaDsl,
  extractFormulaSeriesIds,
  invertMatrix,
  QUANT_CORE_ASSETS,
  QUANT_MACRO_FACTORS,
  symmetricEigenvalues,
  type PitArchivePoint
} from "./watchQuant"

function makeDailySeries(
  count: number,
  fn: (idx: number) => number,
  startIso = "2020-01-01"
): SeriesPoint[] {
  const startMs = Date.parse(`${startIso}T00:00:00Z`)
  const out: SeriesPoint[] = []
  for (let i = 0; i < count; i += 1) {
    const day = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
    out.push([day, fn(i)] as const)
  }
  return out
}

function buildQuantSeriesMap(options: { readonly inflationBondRegime?: boolean; readonly goldParadox?: boolean } = {}): SeriesMap {
  const n = 420
  const startIso = "2023-06-01"
  const noise = (i: number, seed: number) =>
    Math.sin(i * (0.17 + seed * 0.031)) * 0.7 + Math.cos(i * (0.43 + seed * 0.019)) * 0.4

  const dxy = makeDailySeries(n, (i) => 102 + Math.sin(i * 0.06) * 3 + noise(i, 1) * 0.4, startIso)
  const dfii10 = makeDailySeries(n, (i) => 1.8 + Math.cos(i * 0.05) * 0.35 + noise(i, 2) * 0.06, startIso)
  const dgs2 = makeDailySeries(n, (i) => 4.3 + Math.sin(i * 0.04) * 0.4 + noise(i, 3) * 0.05, startIso)
  const t10yie = makeDailySeries(n, (i) => 2.3 + Math.sin(i * 0.07) * 0.18 + noise(i, 4) * 0.03, startIso)
  const hy = makeDailySeries(n, (i) => 3.6 + Math.cos(i * 0.08) * 0.5 + noise(i, 5) * 0.08, startIso)
  const vix = makeDailySeries(n, (i) => 17 + Math.sin(i * 0.11) * 4 + noise(i, 6) * 1.1, startIso)
  const walcl = makeDailySeries(n, (i) => 7_100_000 - i * 800 + Math.sin(i * 0.09) * 30_000, startIso)
  const tga = makeDailySeries(n, (i) => 720_000 + Math.cos(i * 0.07) * 60_000, startIso)
  const rrp = makeDailySeries(n, (i) => 280 + Math.sin(i * 0.05) * 50, startIso)

  const es1 = makeDailySeries(
    n,
    (i) =>
      4800 +
      i * 1.2 -
      (hy[i]![1] - 3.6) * 140 -
      (vix[i]![1] - 17) * 18 +
      noise(i, 7) * 28,
    startIso
  )

  const dgs10 = makeDailySeries(
    n,
    (i) => {
      const eqMove = (es1[i]![1] - 4800) / 1000
      const sign = options.inflationBondRegime ? -1 : 1
      return 4.1 + sign * eqMove * 1.8 + noise(i, 8) * 0.015
    },
    startIso
  )

  const xau = makeDailySeries(
    n,
    (i) => {
      const base = 2200 + i * 0.8 - (dxy[i]![1] - 102) * 14 - (dfii10[i]![1] - 1.8) * 70
      if (options.goldParadox) {
        return base + (es1[i]![1] - 4800) * 0.55 + noise(i, 9) * 6
      }
      const flip = i >= n - 25 ? -(es1[i]![1] - 4800) * 0.65 : (es1[i]![1] - 4800) * 0.45
      return base + flip + noise(i, 9) * 12
    },
    startIso
  )

  const xag = makeDailySeries(n, (i) => 26 + (xau[i]![1] - 2200) * 0.012 + noise(i, 10) * 0.4, startIso)
  const hg1 = makeDailySeries(n, (i) => 4.1 + (es1[i]![1] - 4800) * 0.0005 + noise(i, 11) * 0.08, startIso)
  const cl1 = makeDailySeries(n, (i) => 76 + Math.sin(i * 0.09) * 7 + noise(i, 12) * 1.2, startIso)
  const bz1 = makeDailySeries(n, (i) => cl1[i]![1] + 4.2 + noise(i, 13) * 0.5, startIso)
  const nq1 = makeDailySeries(n, (i) => 17200 + (es1[i]![1] - 4800) * 4.2 + noise(i, 14) * 90, startIso)
  const ym1 = makeDailySeries(n, (i) => 38000 + (es1[i]![1] - 4800) * 6.5 + noise(i, 15) * 120, startIso)
  const eurusd = makeDailySeries(n, (i) => 1.09 - (dxy[i]![1] - 102) * 0.011 + noise(i, 16) * 0.003, startIso)
  const gbpusd = makeDailySeries(n, (i) => 1.27 - (dxy[i]![1] - 102) * 0.01 + noise(i, 17) * 0.004, startIso)
  const usdjpy = makeDailySeries(n, (i) => 148 + (dxy[i]![1] - 102) * 1.3 + noise(i, 18) * 0.6, startIso)
  const btcusd = makeDailySeries(
    n,
    (i) => 52000 + (es1[i]![1] - 4800) * 22 - (dxy[i]![1] - 102) * 800 + noise(i, 19) * 900,
    startIso
  )
  const ethusd = makeDailySeries(n, (i) => 2800 + (btcusd[i]![1] - 52000) * 0.055 + noise(i, 20) * 70, startIso)

  return {
    "PRICE:XAUUSD": xau,
    "PRICE:XAGUSD": xag,
    "PRICE:HG1": hg1,
    "PRICE:CL1": cl1,
    "PRICE:BZ1": bz1,
    "PRICE:ES1": es1,
    "PRICE:NQ1": nq1,
    "PRICE:YM1": ym1,
    "PRICE:DXY": dxy,
    "PRICE:EURUSD": eurusd,
    "PRICE:GBPUSD": gbpusd,
    "PRICE:USDJPY": usdjpy,
    "PRICE:BTCUSD": btcusd,
    "PRICE:ETHUSD": ethusd,
    "FRED:DFII10": dfii10,
    "FRED:DGS2": dgs2,
    "FRED:DGS10": dgs10,
    "FRED:T10YIE": t10yie,
    "FRED:BAMLH0A0HYM2": hy,
    "FRED:VIXCLS": vix,
    "FRED:WALCL": walcl,
    "FISCAL:TGA_DAILY": tga,
    "FRED:RRPONTSYD": rrp,
    "FRED:DTWEXBGS": dxy
  }
}

describe("matrix linear algebra primitives", () => {
  test("inverts well-conditioned matrices accurately", () => {
    const m = [
      [4, 2, 1],
      [2, 5, 2],
      [1, 2, 6]
    ]
    const inv = invertMatrix(m)
    expect(inv).not.toBeNull()
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        let dot = 0
        for (let k = 0; k < 3; k += 1) dot += m[i]![k]! * inv![k]![j]!
        expect(Math.abs(dot - (i === j ? 1 : 0))).toBeLessThan(1e-9)
      }
    }
  })

  test("computes symmetric eigenvalues preserving trace", () => {
    const m = [
      [1.0, 0.6, 0.3],
      [0.6, 1.0, 0.4],
      [0.3, 0.4, 1.0]
    ]
    const eig = symmetricEigenvalues(m)
    expect(eig.length).toBe(3)
    expect(eig[0]!).toBeGreaterThanOrEqual(eig[1]!)
    expect(eig[1]!).toBeGreaterThanOrEqual(eig[2]!)
    const trace = eig.reduce((a, b) => a + b, 0)
    expect(Math.abs(trace - 3.0)).toBeLessThan(1e-8)
  })
})

describe("computeRegimeAnalogues", () => {
  test("enforces minGapDays spacing and computes RBP, Mahalanobis, Cosine, and forward stats", () => {
    const startMs = Date.parse("2000-01-03T00:00:00Z")
    const archive: PitArchivePoint[] = []
    for (let i = 0; i < 300; i += 1) {
      const ts = new Date(startMs + i * 7 * 86_400_000).toISOString().slice(0, 10)
      const isClusterA = i >= 10 && i <= 16
      const isClusterB = i >= 120 && i <= 125
      const z = isClusterA || isClusterB
        ? [1.5 + (i % 3) * 0.02, -0.8, 1.1, -0.6, -1.2, -0.9]
        : [
            Math.sin(i * 0.31) * 0.8,
            Math.cos(i * 0.27) * 0.8,
            Math.sin(i * 0.41) * 0.8,
            Math.cos(i * 0.19) * 0.8,
            Math.sin(i * 0.23) * 0.8,
            Math.cos(i * 0.37) * 0.8
          ]
      archive.push({
        ts,
        z,
        quadrant: isClusterA || isClusterB ? "STAGFLATION" : "GOLDILOCKS",
        regimeLabel: isClusterA || isClusterB ? "RISK_OFF" : "RISK_ON",
        fwd5: { XAUUSD: isClusterA || isClusterB ? 1.8 : -0.4, ES1: -1.1 },
        fwd20: { XAUUSD: isClusterA || isClusterB ? 4.5 : 0.2, ES1: -3.4 },
        fwd60: { XAUUSD: isClusterA || isClusterB ? 9.2 : 1.5, ES1: -6.1 }
      })
    }

    const target = [1.5, -0.8, 1.1, -0.6, -1.2, -0.9]
    const rbp = computeRegimeAnalogues(archive, target, {
      topK: 6,
      minGapDays: 60,
      metric: "rbp",
      assets: ["XAUUSD", "ES1"]
    })

    expect(rbp.analogues.length).toBe(6)
    expect(rbp.metric).toBe("rbp")
    expect(rbp.primaryAsset).toBe("XAUUSD")
    expect(rbp.primaryFan.map((p) => p.horizonDays)).toEqual([0, 5, 20, 60])

    for (let i = 0; i < rbp.analogues.length; i += 1) {
      for (let j = i + 1; j < rbp.analogues.length; j += 1) {
        const d1 = Date.parse(`${rbp.analogues[i]!.ts}T00:00:00Z`)
        const d2 = Date.parse(`${rbp.analogues[j]!.ts}T00:00:00Z`)
        expect(Math.abs(d1 - d2) / 86_400_000).toBeGreaterThanOrEqual(60)
      }
    }

    const xauSummary = rbp.forwardSummary["XAUUSD"]
    expect(xauSummary).toBeDefined()
    expect(xauSummary!.fwd20.n).toBe(6)
    expect(xauSummary!.fwd20.median).not.toBeNull()
    expect(xauSummary!.fwd20.iqr).not.toBeNull()
    expect(xauSummary!.fwd20.hitRate).not.toBeNull()
    expect(xauSummary!.fwd20.cvar5).not.toBeNull()

    const maha = computeRegimeAnalogues(archive, target, {
      topK: 5,
      minGapDays: 60,
      metric: "mahalanobis",
      assets: ["XAUUSD"]
    })
    expect(maha.analogues[0]!.distance).toBeLessThan(0.5)

    const cos = computeRegimeAnalogues(archive, target, {
      topK: 5,
      minGapDays: 60,
      metric: "cosine",
      assets: ["XAUUSD"]
    })
    expect(cos.analogues[0]!.cosine).toBeGreaterThan(0.95)
  })
})

describe("computeCrossAssetQuant", () => {
  test("computes 14x14 correlations, 14x8 betas, stock-bond regime, gold paradox, AR, turbulence, and Diebold-Yilmaz GFEVD", () => {
    const mapInflation = buildQuantSeriesMap({ inflationBondRegime: true, goldParadox: true })
    const res = computeCrossAssetQuant(mapInflation)

    expect(res.assets.length).toBe(QUANT_CORE_ASSETS.length)
    expect(res.correlations.w20.length).toBe(14)
    expect(res.correlations.w60.length).toBe(14)
    expect(res.correlations.w252.length).toBe(14)
    expect(res.correlations.delta20vs252.length).toBe(14)
    expect(res.correlations.w60[0]![0]).toBe(1)
    expect(res.correlations.w60[0]![5]).toBe(res.correlations.w60[5]![0])

    expect(res.macroBetas.factors.length).toBe(QUANT_MACRO_FACTORS.length)
    expect(res.macroBetas.matrix.length).toBe(14)
    expect(res.macroBetas.matrix[0]!.length).toBe(8)

    expect(res.stockBondBeta.beta60d).not.toBeNull()
    expect(res.stockBondBeta.regime).toBe("INFLATION_SUPPLY")

    expect(res.goldSafeHavenParadox.corrXauEs1_60d).not.toBeNull()
    expect(res.goldSafeHavenParadox.paradoxActive).toBe(true)
    expect(res.goldSafeHavenParadox.severity).toBe("PARADOX")

    expect(res.systemicRisk.absorptionRatio.current).not.toBeNull()
    expect(res.systemicRisk.absorptionRatio.current!).toBeGreaterThan(0)
    expect(res.systemicRisk.absorptionRatio.current!).toBeLessThanOrEqual(1.0001)
    expect(res.systemicRisk.turbulence.normalizedDt).not.toBeNull()
    expect(res.systemicRisk.turbulence.correlationSurprise).not.toBeNull()
    expect(res.systemicRisk.turbulence.percentile).toBeGreaterThanOrEqual(0)
    expect(res.systemicRisk.turbulence.percentile).toBeLessThanOrEqual(100)

    expect(res.spillover.hubs.length).toBe(8)
    expect(res.spillover.tci).not.toBeNull()
    expect(res.spillover.tci!).toBeGreaterThanOrEqual(0)
    expect(res.spillover.tci!).toBeLessThanOrEqual(100)
    for (const row of res.spillover.matrix) {
      const rowSum = row.reduce((a, b) => a + b, 0)
      expect(Math.abs(rowSum - 100)).toBeLessThan(0.5)
    }
    const netSum = Object.values(res.spillover.net).reduce((a, b) => a + b, 0)
    expect(Math.abs(netSum)).toBeLessThan(1.0)

    const mapGrowth = buildQuantSeriesMap({ inflationBondRegime: false, goldParadox: false })
    const resGrowth = computeCrossAssetQuant(mapGrowth)
    expect(resGrowth.stockBondBeta.regime).toBe("GROWTH_HEDGE")
  })
})

describe("computePortfolioStress", () => {
  test("computes VaR/ES, macro betas, 4 parametric shocks, and 4 historical episodes", () => {
    const seriesMap = buildQuantSeriesMap()
    const stress = computePortfolioStress(
      [
        { symbol: "ES1", weight: 0.5 },
        { symbol: "XAUUSD", weight: 0.3 },
        { symbol: "BTCUSD", weight: 0.2 }
      ],
      seriesMap
    )

    expect(stress.grossExposure).toBe(1)
    expect(stress.netExposure).toBe(1)
    expect(stress.annualizedVolPct).not.toBeNull()
    expect(stress.annualizedVolPct!).toBeGreaterThan(0)
    expect(stress.historicalVar99Pct!).toBeGreaterThanOrEqual(stress.historicalVar95Pct!)
    expect(stress.historicalEs95Pct!).toBeGreaterThanOrEqual(stress.historicalVar95Pct! - 0.01)
    expect(stress.parametricVar99Pct!).toBeGreaterThanOrEqual(stress.parametricVar95Pct!)
    expect(stress.parametricEs99Pct!).toBeGreaterThanOrEqual(stress.parametricVar99Pct!)
    expect(stress.parametricShocks.map((s) => s.id)).toEqual([
      "ebp_plus_50bp",
      "dfii10_plus_50bp",
      "vix_to_35",
      "dxy_plus_3pct"
    ])
    expect(stress.historicalEpisodes.map((e) => e.id)).toEqual([
      "2022_qt",
      "2020_dash_for_cash",
      "2023_svb",
      "2024_yen_carry"
    ])
  })
})

describe("evaluateFormulaDsl", () => {
  const seriesMap = buildQuantSeriesMap()

  test("evaluates arithmetic, spreads, unary operators, and all 6 transforms safely", () => {
    const spread = evaluateFormulaDsl("FRED:DGS10 - FRED:DGS2", seriesMap)
    expect(spread.referencedSeries).toEqual(["FRED:DGS10", "FRED:DGS2"])
    expect(spread.points.length).toBeGreaterThan(300)
    expect(spread.latest).not.toBeNull()

    const ratio = evaluateFormulaDsl("zscore(PRICE:XAUUSD / PRICE:HG1, 60)", seriesMap)
    expect(ratio.points.length).toBeGreaterThan(200)
    expect(ratio.stats.std).toBeGreaterThan(0)

    const rocRes = evaluateFormulaDsl("roc(PRICE:ES1, 20)", seriesMap)
    expect(rocRes.points.length).toBe(400)

    const diffRes = evaluateFormulaDsl("-diff(FRED:DFII10, 5) * 100", seriesMap)
    expect(diffRes.points.length).toBe(415)

    const maRes = evaluateFormulaDsl("ma(PRICE:XAUUSD, 20)", seriesMap)
    expect(maRes.points.length).toBe(401)

    const pctRes = evaluateFormulaDsl("pctrank(PRICE:DXY, 60)", seriesMap)
    expect(pctRes.latest!.value).toBeGreaterThanOrEqual(0)
    expect(pctRes.latest!.value).toBeLessThanOrEqual(100)

    const corrRes = evaluateFormulaDsl("corr(PRICE:XAUUSD, PRICE:ES1, 30)", seriesMap)
    expect(corrRes.latest!.value).toBeGreaterThanOrEqual(-1)
    expect(corrRes.latest!.value).toBeLessThanOrEqual(1)

    expect(extractFormulaSeriesIds("ma(PRICE:XAUUSD / PRICE:XAGUSD, 20) + 1")).toEqual([
      "PRICE:XAUUSD",
      "PRICE:XAGUSD"
    ])
  })

  test("rejects unsafe or malformed formulas", () => {
    expect(() => evaluateFormulaDsl("eval('1+1')", seriesMap)).toThrow()
    expect(() => evaluateFormulaDsl("process.exit(1)", seriesMap)).toThrow()
    expect(() => evaluateFormulaDsl("PRICE:XAUUSD + ; alert(1)", seriesMap)).toThrow()
    expect(() => evaluateFormulaDsl("unknownfn(PRICE:XAUUSD, 10)", seriesMap)).toThrow()
    expect(() => evaluateFormulaDsl("zscore(PRICE:XAUUSD, 1)", seriesMap)).toThrow()
    expect(() => evaluateFormulaDsl("PRICE:MISSING_SERIES + 1", seriesMap)).toThrow()
  })
})

describe("computeLeadLagCrossCorrelation", () => {
  function pseudoRandomShocks(n: number, seedInit: number): number[] {
    let state = seedInit >>> 0
    const out: number[] = []
    for (let i = 0; i < n; i += 1) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      const u1 = Math.max(1e-6, state / 0xffffffff)
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      const u2 = state / 0xffffffff
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
      out.push(z)
    }
    return out
  }

  function buildPriceFromReturns(returnsPct: readonly number[], startPrice = 100): SeriesPoint[] {
    const startMs = Date.parse("2022-01-03T00:00:00Z")
    const out: SeriesPoint[] = []
    let px = startPrice
    for (let i = 0; i < returnsPct.length; i += 1) {
      if (i > 0) px = px * (1 + returnsPct[i]! / 100)
      const day = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
      out.push([day, px] as const)
    }
    return out
  }

  test("detects synthetic 5-day lead (k = +5) where Series A leads Series B", () => {
    const n = 360
    const baseShocks = pseudoRandomShocks(n, 42)
    const eps = pseudoRandomShocks(n, 99)
    const rA = baseShocks.map((z) => z * 0.9)
    const rB = baseShocks.map((_, i) => (i >= 5 ? rA[i - 5]! * 0.92 : 0) + eps[i]! * 0.15)
    const seriesA = buildPriceFromReturns(rA, 2000)
    const seriesB = buildPriceFromReturns(rB, 100)

    const res = computeLeadLagCrossCorrelation(seriesA, seriesB, {
      maxLag: 20,
      seriesIdA: "PRICE:XAUUSD",
      seriesIdB: "PRICE:XAGUSD"
    })

    expect(res.modeA).toBe("pct")
    expect(res.modeB).toBe("pct")
    expect(res.lags.length).toBe(41)
    expect(res.bestLag.k).toBe(5)
    expect(res.bestLag.leader).toBe("A")
    expect(res.bestLag.corr).not.toBeNull()
    expect(res.bestLag.corr!).toBeGreaterThan(0.9)
    expect(res.bestLag.n).toBeGreaterThanOrEqual(30)
    expect(res.rolling60.length).toBeGreaterThan(250)
    expect(res.rolling252.length).toBeGreaterThan(80)
  })

  test("detects synthetic 4-day lag (k = -4) where Series B leads Series A", () => {
    const n = 340
    const baseShocks = pseudoRandomShocks(n, 1234)
    const eps = pseudoRandomShocks(n, 5678)
    const rB = baseShocks.map((z) => z * 0.12)
    const rA = baseShocks.map((_, i) => (i >= 4 ? -rB[i - 4]! * 6.5 : 0) + eps[i]! * 0.1)

    const startMs = Date.parse("2022-06-01T00:00:00Z")
    const seriesA = buildPriceFromReturns(rA, 2300)
    const seriesB: SeriesPoint[] = []
    let yld = 2.0
    for (let i = 0; i < n; i += 1) {
      if (i > 0) yld += rB[i]!
      const day = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
      seriesB.push([day, yld] as const)
    }
    const alignedA: SeriesPoint[] = seriesA.map(([, val], idx) => [seriesB[idx]![0], val] as const)

    const res = computeLeadLagCrossCorrelation(alignedA, seriesB, {
      maxLag: 20,
      seriesIdA: "PRICE:XAUUSD",
      seriesIdB: "FRED:DFII10"
    })

    expect(res.modeA).toBe("pct")
    expect(res.modeB).toBe("diff")
    expect(res.bestLag.k).toBe(-4)
    expect(res.bestLag.leader).toBe("B")
    expect(res.bestLag.corr).not.toBeNull()
    expect(res.bestLag.corr!).toBeLessThan(-0.9)
    expect(res.bestLag.n).toBeGreaterThanOrEqual(30)
    expect(detectSeriesChangeMode([[ "2024-01-01", -0.5 ]], undefined)).toBe("diff")
    expect(detectSeriesChangeMode([[ "2024-01-01", 100 ]], "PRICE:DXY")).toBe("pct")
  })
})
