import { describe, expect, test } from "bun:test"
import {
  buildNetLiquiditySeries,
  type SeriesMap,
  type SeriesPoint
} from "./watchCalcEngine"
import {
  classifyGoldSafeHavenParadox,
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

  test("rejects vectors whose length is not 6 or contain non-finite numbers", () => {
    const archive: PitArchivePoint[] = [
      { ts: "2020-01-03", z: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6] }
    ]
    expect(() => computeRegimeAnalogues(archive, [1, 2, 3])).toThrow()
    expect(() => computeRegimeAnalogues(archive, new Array(50).fill(0))).toThrow()
    expect(() => computeRegimeAnalogues(archive, [0, 0, Number.NaN, 0, 0, 0])).toThrow()
    expect(() => computeRegimeAnalogues(archive, [0, 0, Infinity, 0, 0, 0])).toThrow()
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
    expect(res.goldSafeHavenParadox.corrXauEs1_60d!).toBeGreaterThanOrEqual(0.3)
    expect(res.goldSafeHavenParadox.status).toBe("CO_MOVING")
    expect(res.goldSafeHavenParadox.paradoxActive).toBe(false)
    expect(res.goldSafeHavenParadox.severity).toBe("WATCH")

    const explosive = classifyGoldSafeHavenParadox({
      corr: 0.26,
      bsadfExplosive: true
    })
    expect(explosive.status).toBe("EXPLOSIVE_PARADOX")
    expect(explosive.paradoxActive).toBe(true)
    expect(explosive.severity).toBe("PARADOX")

    const diverging = classifyGoldSafeHavenParadox({
      corr: 0.27,
      bsadfExplosive: false,
      etfVsCotDiverging: true
    })
    expect(diverging.status).toBe("EXPLOSIVE_PARADOX")
    expect(diverging.paradoxActive).toBe(true)
    expect(diverging.severity).toBe("PARADOX")

    const coMoving = classifyGoldSafeHavenParadox({
      corr: 0.35,
      bsadfExplosive: false,
      etfVsCotDiverging: false
    })
    expect(coMoving.status).toBe("CO_MOVING")
    expect(coMoving.paradoxActive).toBe(false)
    expect(coMoving.severity).toBe("WATCH")

    const normal = classifyGoldSafeHavenParadox({
      corr: 0.15,
      bsadfExplosive: true,
      etfVsCotDiverging: true
    })
    expect(normal.status).toBe("NORMAL")
    expect(normal.paradoxActive).toBe(false)
    expect(normal.severity).toBe("NORMAL")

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
    expect(() => evaluateFormulaDsl("zscore(PRICE:XAUUSD, 505)", seriesMap)).toThrow()

    const tooManyNodes = Array.from({ length: 25 }, () => "PRICE:XAUUSD").join(" + ")
    expect(() => evaluateFormulaDsl(tooManyNodes, seriesMap)).toThrow()
    expect(() => extractFormulaSeriesIds(tooManyNodes)).toThrow()

    const tooManyWindowCalls =
      "ma(PRICE:XAUUSD, 5) + ma(PRICE:XAUUSD, 10) + ma(PRICE:XAUUSD, 15) + ma(PRICE:XAUUSD, 20) + ma(PRICE:XAUUSD, 25) + ma(PRICE:XAUUSD, 30) + ma(PRICE:XAUUSD, 35)"
    expect(() => evaluateFormulaDsl(tooManyWindowCalls, seriesMap)).toThrow()
  })

  test("O(N) rolling zscore and corr match naive exact calculations even on large-offset series", () => {
    const n = 600
    const largeX = makeDailySeries(n, (i) => 7_000_000 + i * 120 + Math.sin(i * 0.19) * 800, "2022-01-01")
    const largeY = makeDailySeries(n, (i) => 3_500_000 + i * 45 + Math.cos(i * 0.13) * 500 + Math.sin(i * 0.19) * 300, "2022-01-01")
    const localMap: SeriesMap = {
      "FRED:WALCL": largeX,
      "PRICE:ES1": largeY
    }
    const w = 60
    const zRes = evaluateFormulaDsl(`zscore(FRED:WALCL, ${w})`, localMap)
    expect(zRes.points.length).toBe(n - w + 1)

    for (const idx of [0, 50, 255, 256, 400, zRes.points.length - 1]) {
      const end = idx + w - 1
      const win = largeX.slice(end - w + 1, end + 1).map((p) => p[1])
      const m = win.reduce((a, b) => a + b, 0) / w
      const v = win.reduce((a, b) => a + (b - m) * (b - m), 0) / (w - 1)
      const expectedZ = (win[w - 1]! - m) / Math.sqrt(v)
      expect(Math.abs(zRes.points[idx]![1] - expectedZ)).toBeLessThan(1e-5)
    }

    const cRes = evaluateFormulaDsl(`corr(FRED:WALCL, PRICE:ES1, ${w})`, localMap)
    expect(cRes.points.length).toBe(n - w + 1)

    for (const idx of [0, 50, 255, 256, 400, cRes.points.length - 1]) {
      const end = idx + w - 1
      const wx = largeX.slice(end - w + 1, end + 1).map((p) => p[1])
      const wy = largeY.slice(end - w + 1, end + 1).map((p) => p[1])
      const mx = wx.reduce((a, b) => a + b, 0) / w
      const my = wy.reduce((a, b) => a + b, 0) / w
      let num = 0
      let vx = 0
      let vy = 0
      for (let k = 0; k < w; k += 1) {
        const dx = wx[k]! - mx
        const dy = wy[k]! - my
        num += dx * dy
        vx += dx * dx
        vy += dy * dy
      }
      const expectedR = num / Math.sqrt(vx * vy)
      expect(Math.abs(cRes.points[idx]![1] - expectedR)).toBeLessThan(1e-5)
    }
  })
})

describe("canonical buildNetLiquiditySeries", () => {
  test("does not emit points before both WALCL and TGA are observed", () => {
    const netLiq = buildNetLiquiditySeries({
      "FRED:WALCL": [
        ["2024-01-03", 7_700_000],
        ["2024-01-10", 7_680_000],
        ["2024-01-17", 7_660_000]
      ],
      "FISCAL:TGA_DAILY": [
        ["2024-01-10", 750_000],
        ["2024-01-17", 760_000]
      ],
      "FRED:RRPONTSYD": [
        ["2024-01-10", 600],
        ["2024-01-17", 580]
      ]
    })

    expect(netLiq).toEqual([
      ["2024-01-10", 6_330_000],
      ["2024-01-17", 6_320_000]
    ])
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

  function buildPriceFromReturns(
    returnsPct: readonly number[],
    startPrice = 100,
    options: { readonly startIso?: string; readonly weekdaysOnly?: boolean; readonly stepDays?: number } = {}
  ): SeriesPoint[] {
    const startMs = Date.parse(`${options.startIso ?? "2022-01-03"}T00:00:00Z`)
    const weekdaysOnly = options.weekdaysOnly ?? true
    const stepDays = options.stepDays ?? 1
    const out: SeriesPoint[] = []
    let px = startPrice
    let cursorMs = startMs
    for (let i = 0; i < returnsPct.length; i += 1) {
      while (weekdaysOnly) {
        const wd = new Date(cursorMs).getUTCDay()
        if (wd !== 0 && wd !== 6) break
        cursorMs += 86_400_000
      }
      if (i > 0) px = px * (1 + returnsPct[i]! / 100)
      const day = new Date(cursorMs).toISOString().slice(0, 10)
      out.push([day, px] as const)
      cursorMs += stepDays * 86_400_000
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
    expect(res.stepUnit).toBe("trading_days")
    expect(res.lags.length).toBe(41)
    expect(res.bestLag.k).toBe(5)
    expect(res.bestLag.leader).toBe("A")
    expect(res.bestLag.significant).toBe(true)
    expect(res.bestLag.corr).not.toBeNull()
    expect(res.bestLag.corr!).toBeGreaterThan(0.9)
    expect(res.bestLag.se).not.toBeNull()
    expect(res.bestLag.crit95).not.toBeNull()
    expect(res.bestLag.critBonf95).not.toBeNull()
    expect(res.bestLag.critBonf95!).toBeGreaterThan(res.bestLag.crit95!)
    expect(res.bestLag.pValue!).toBeLessThan(0.001)
    expect(res.bestLag.bonfPValue!).toBeLessThan(0.01)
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

    const seriesA = buildPriceFromReturns(rA, 2300, { startIso: "2022-06-01", weekdaysOnly: true })
    const seriesB: SeriesPoint[] = []
    let yld = 2.0
    for (let i = 0; i < n; i += 1) {
      if (i > 0) yld += rB[i]!
      seriesB.push([seriesA[i]![0], yld] as const)
    }

    const res = computeLeadLagCrossCorrelation(seriesA, seriesB, {
      maxLag: 20,
      seriesIdA: "PRICE:XAUUSD",
      seriesIdB: "FRED:DFII10"
    })

    expect(res.modeA).toBe("pct")
    expect(res.modeB).toBe("diff")
    expect(res.stepUnit).toBe("trading_days")
    expect(res.bestLag.k).toBe(-4)
    expect(res.bestLag.leader).toBe("B")
    expect(res.bestLag.significant).toBe(true)
    expect(res.bestLag.corr).not.toBeNull()
    expect(res.bestLag.corr!).toBeLessThan(-0.9)
    expect(res.bestLag.n).toBeGreaterThanOrEqual(30)
  })

  test("returns leader NONE for pure noise and applies weekend filtering, stepUnit, and pct change modes", () => {
    const n = 220
    const noiseA = pseudoRandomShocks(n, 111)
    const noiseB = pseudoRandomShocks(n, 99999)
    const sA = buildPriceFromReturns(noiseA, 100, { weekdaysOnly: true })
    const sB = buildPriceFromReturns(noiseB, 100, { weekdaysOnly: true })
    const noiseRes = computeLeadLagCrossCorrelation(sA, sB, {
      maxLag: 20,
      seriesIdA: "PRICE:XAUUSD",
      seriesIdB: "PRICE:ES1"
    })
    expect(noiseRes.bestLag.significant).toBe(false)
    expect(noiseRes.bestLag.leader).toBe("NONE")

    const cryptoA = buildPriceFromReturns(noiseA, 50000, { weekdaysOnly: false })
    const cryptoB = buildPriceFromReturns(noiseB, 3000, { weekdaysOnly: false })
    const cryptoPair = computeLeadLagCrossCorrelation(cryptoA, cryptoB, {
      maxLag: 10,
      seriesIdA: "PRICE:BTCUSD",
      seriesIdB: "PRICE:ETHUSD"
    })
    expect(cryptoPair.stepUnit).toBe("calendar_days")
    expect(cryptoPair.alignedObs).toBe(n - 1)

    const mixedPair = computeLeadLagCrossCorrelation(cryptoA, cryptoB, {
      maxLag: 10,
      seriesIdA: "PRICE:BTCUSD",
      seriesIdB: "PRICE:XAUUSD"
    })
    expect(mixedPair.stepUnit).toBe("trading_days")
    expect(mixedPair.alignedObs).toBeLessThan(n - 1)

    const weeklyA = buildPriceFromReturns(noiseA.slice(0, 120), 7_000_000, {
      weekdaysOnly: false,
      stepDays: 7
    })
    const weeklyB = buildPriceFromReturns(noiseB.slice(0, 120), 2000, {
      weekdaysOnly: false,
      stepDays: 7
    })
    const weeklyRes = computeLeadLagCrossCorrelation(weeklyA, weeklyB, {
      maxLag: 8,
      seriesIdA: "FRED:WALCL",
      seriesIdB: "PRICE:XAUUSD"
    })
    expect(weeklyRes.stepUnit).toBe("weeks")

    const pctSeries = [
      "FRED:CPIAUCSL",
      "FRED:PAYEMS",
      "FRED:WRESBAL",
      "FRED:ECBASSETSW",
      "FRED:WALCL",
      "FRED:M2SL",
      "FRED:DEXUSEU",
      "FRED:DEXJPUS",
      "FRED:DTWEXBGS",
      "GLOBAL:G3_USD_LIQ",
      "NET_LIQ"
    ]
    for (const sid of pctSeries) {
      expect(detectSeriesChangeMode([["2024-01-01", 100]], sid)).toBe("pct")
    }
    expect(detectSeriesChangeMode([["2024-01-01", 2.0]], "FRED:DFII10")).toBe("diff")
    expect(detectSeriesChangeMode([["2024-01-01", -0.5]], undefined)).toBe("diff")
    expect(detectSeriesChangeMode([["2024-01-01", 100]], "PRICE:DXY")).toBe("pct")
  })
})
