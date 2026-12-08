import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { Schema } from "effect"
import {
  computeCanonicalPositionSizing,
  computeCroPortfolioRisk,
  computeJournalAnalytics,
  computeMeucciCorrelationPca,
  computeWilderTrueRangeAtr14,
  normalizeCrmSymbolWithSign,
  resolveWatchDecisionConflict,
  symmetricEigenDecomp,
  TradeMetadataSchema,
  WATCH_GLOSSARY,
  WATCH_GLOSSARY_I095,
  WATCH_GLOSSARY_I098,
  WATCH_GLOSSARY_I101,
  type CanonicalOhlcBar,
  type SeriesMap,
  type SeriesPoint
} from "./index"

function makeWeekdayDates(count: number, startIso = "2025-01-01"): string[] {
  const out: string[] = []
  let cursor = Date.parse(`${startIso}T00:00:00Z`)
  while (out.length < count) {
    const dt = new Date(cursor)
    const dow = dt.getUTCDay()
    if (dow !== 0 && dow !== 6) {
      out.push(dt.toISOString().slice(0, 10))
    }
    cursor += 86_400_000
  }
  return out
}

function makePriceSeriesFromLogRets(
  dates: readonly string[],
  startPrice: number,
  logRets: readonly number[]
): SeriesPoint[] {
  const out: SeriesPoint[] = [[dates[0]!, startPrice] as const]
  let px = startPrice
  for (let i = 1; i < dates.length; i += 1) {
    px *= Math.exp(logRets[i - 1] ?? 0)
    out.push([dates[i]!, px] as const)
  }
  return out
}

function makeOhlcFromSeries(pts: readonly SeriesPoint[], halfRangePct = 0.01): CanonicalOhlcBar[] {
  return pts.map(([ts, close]) => ({
    ts,
    open: close * (1 - halfRangePct * 0.25),
    high: close * (1 + halfRangePct),
    low: close * (1 - halfRangePct),
    close
  }))
}

describe("Phase 1 Shared: Canonical Sizing Engine", () => {
  test("computes exact Wilder True Range ATR(14) with OHLC and honest close-only fallback without OHLC", () => {
    const dates = makeWeekdayDates(40)
    const pts: SeriesPoint[] = dates.map((d, i) => [d, 100 + i * 0.5] as const)
    const bars = makeOhlcFromSeries(pts, 0.02)

    const atr = computeWilderTrueRangeAtr14(bars)
    expect(atr).not.toBeNull()
    expect(atr!).toBeGreaterThan(3.5)

    const withOhlc = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 120,
      direction: "LONG",
      assetSymbol: "XAUUSD",
      ohlcBars: bars,
      pricePoints: pts
    })
    expect(withOhlc.atrMethod).toBe("wilder_tr")
    expect(withOhlc.isCloseOnlyFallback).toBe(false)
    expect(withOhlc.annDays).toBe(252)
    expect(withOhlc.stopPrice).toBeCloseTo(120 - withOhlc.atr14 * 1.5, 4)

    const closeOnly = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 120,
      direction: "LONG",
      assetSymbol: "XAUUSD",
      pricePoints: pts
    })
    expect(closeOnly.atrMethod).toBe("close_only_proxy")
    expect(closeOnly.isCloseOnlyFallback).toBe(true)
    expect(closeOnly.atr14).toBeCloseTo(0.5, 4)
  })

  test("enforces RQ-03 crypto caps (40% vol cap <=1x, 0x veto, <=0.25x headwind short), RQ-02 metals overlay, walk-forward & correlation haircuts", () => {
    const startMs = Date.parse("2025-01-01T00:00:00Z")
    const btcPts: SeriesPoint[] = []
    let px = 80_000
    for (let i = 0; i < 40; i += 1) {
      const iso = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
      if (i > 0) px *= i % 2 === 0 ? 1.005 : 0.995
      btcPts.push([iso, px] as const)
    }

    const cappedVol = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 80_000,
      direction: "LONG",
      assetSymbol: "BTCUSD",
      pricePoints: btcPts,
      verdict: "TAILWIND",
      cryptoRiskContext: { vetoActive: false, targetVolPct: 40 }
    })
    expect(cappedVol.isCrypto).toBe(true)
    expect(cappedVol.annDays).toBe(365)
    expect(cappedVol.effectiveRiskScalar).toBeLessThanOrEqual(1.0)
    expect(cappedVol.appliedCaps.some((c) => c.code === "RQ03_TARGET_VOL_CAP")).toBe(true)

    const vetoed = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 80_000,
      direction: "LONG",
      assetSymbol: "BTCUSD",
      pricePoints: btcPts,
      verdict: "TAILWIND",
      cryptoRiskContext: { vetoActive: true }
    })
    expect(vetoed.effectiveRiskScalar).toBe(0)
    expect(vetoed.riskUsd).toBe(0)
    expect(vetoed.units).toBe(0)
    expect(vetoed.appliedCaps.some((c) => c.code === "RQ03_CRYPTO_VETO")).toBe(true)

    const headwindShort = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 80_000,
      direction: "SHORT",
      assetSymbol: "BTCUSD",
      pricePoints: btcPts,
      verdict: "HEADWIND",
      cryptoRiskContext: { vetoActive: false, headwindMaxShortScale: 0.25 }
    })
    expect(headwindShort.effectiveRiskScalar).toBeLessThanOrEqual(0.25)
    expect(headwindShort.effectiveRiskScalar).toBeGreaterThan(0)

    const metalsShortBlocked = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 2700,
      direction: "SHORT",
      assetSymbol: "XAUUSD",
      canonicalAtr14: 27,
      metalsDefensiveOverlay: { active: true, reason: "EBP >= 0.50pp" }
    })
    expect(metalsShortBlocked.effectiveRiskScalar).toBe(0)
    expect(metalsShortBlocked.appliedCaps.some((c) => c.code === "RQ02_METALS_DEFENSIVE_SHORT_VETO")).toBe(true)

    const haircuts = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 2.0,
      entryPrice: 6000,
      direction: "LONG",
      assetSymbol: "ES1",
      canonicalAtr14: 40,
      walkforwardStatus: "UNDERPERFORMING",
      conflictScalar: 0.5,
      maxCorrWithOpenBook: 0.85,
      currentBookHeatPct: 1.5
    })
    expect(haircuts.effectiveRiskScalar).toBeCloseTo(0.25, 4)
    expect(haircuts.riskUsd).toBeCloseTo(500, 2)
    expect(haircuts.projectedBookHeatPct).toBeCloseTo(2.0, 4)
    expect(haircuts.lots).toBeCloseTo(haircuts.units / 50, 4)
    expect(haircuts.appliedCaps.map((c) => c.code)).not.toContain("WALKFORWARD_UNDERPERFORMING_HAIRCUT")
    expect(haircuts.appliedCaps.map((c) => c.code)).toContain("OPEN_BOOK_CORR_HAIRCUT")
    expect(haircuts.appliedCaps.map((c) => c.code)).toContain("CONFLICT_RULEBOOK_SCALAR")

    const standaloneWf = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 2.0,
      entryPrice: 6000,
      direction: "LONG",
      assetSymbol: "ES1",
      canonicalAtr14: 40,
      walkforwardStatus: "UNDERPERFORMING",
      maxCorrWithOpenBook: 0.85,
      currentBookHeatPct: 1.5
    })
    expect(standaloneWf.effectiveRiskScalar).toBeCloseTo(0.25, 4)
    expect(standaloneWf.appliedCaps.map((c) => c.code)).toContain("WALKFORWARD_UNDERPERFORMING_HAIRCUT")
    expect(standaloneWf.appliedCaps.map((c) => c.code)).toContain("OPEN_BOOK_CORR_HAIRCUT")
  })
})

describe("Phase 1 Shared: Meucci (2009) Correlation PCA & CRO Portfolio Risk", () => {
  test("Jacobi symmetric eigensolver achieves < 1e-10 orthonormality and spectral reconstruction", () => {
    const corr = [
      [1.0, 0.82, -0.35, 0.15],
      [0.82, 1.0, -0.28, 0.22],
      [-0.35, -0.28, 1.0, 0.41],
      [0.15, 0.22, 0.41, 1.0]
    ]
    const res = symmetricEigenDecomp(corr)
    expect(res.maxOffDiagonalResidual).toBeLessThan(1e-10)
    const n = corr.length
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        let dot = 0
        let recon = 0
        for (let k = 0; k < n; k += 1) {
          dot += res.eigenvectors[k]![i]! * res.eigenvectors[k]![j]!
          recon += res.eigenvectors[i]![k]! * res.eigenvalues[k]! * res.eigenvectors[j]![k]!
        }
        expect(Math.abs(dot - (i === j ? 1 : 0))).toBeLessThan(1e-10)
        expect(Math.abs(recon - corr[i]![j]!)).toBeLessThan(1e-10)
      }
    }
  })

  test("preserves true equity-relative weights, handles inverse 6J1!, computes Meucci N_eff + Macro PCA labels + 5D/20D Component VaR + Event-VaR + Pre-Trade Marginal Risk", () => {
    const dates = makeWeekdayDates(265)
    const fRisk: number[] = []
    const fGold: number[] = []
    const fOil: number[] = []
    const fUsd: number[] = []
    for (let i = 0; i < dates.length - 1; i += 1) {
      fRisk.push(0.011 * Math.sin(i * 0.23) + 0.004 * Math.cos(i * 0.67))
      fGold.push(0.009 * Math.cos(i * 0.31) + 0.003 * Math.sin(i * 0.89))
      fOil.push(0.014 * Math.sin(i * 0.47 + 1.1) - 0.005 * Math.cos(i * 0.13))
      fUsd.push(-0.006 * Math.sin(i * 0.23) + 0.005 * Math.cos(i * 0.53))
    }

    const esRets = fRisk.map((r, i) => r + 0.0015 * Math.sin(i * 1.3))
    const nqRets = fRisk.map((r, i) => 1.25 * r + 0.002 * Math.cos(i * 1.7))
    const xauRets = fGold.map((r, i) => r + 0.001 * Math.sin(i * 1.9))
    const clRets = fOil.map((r, i) => r + 0.0015 * Math.cos(i * 2.1))
    const jpyRets = fUsd.map((r, i) => 0.8 * r + 0.002 * Math.sin(i * 0.91))

    const seriesMap: SeriesMap = {
      "PRICE:ES1": makePriceSeriesFromLogRets(dates, 5500, esRets),
      "PRICE:NQ1": makePriceSeriesFromLogRets(dates, 19500, nqRets),
      "PRICE:XAUUSD": makePriceSeriesFromLogRets(dates, 2600, xauRets),
      "PRICE:CL1": makePriceSeriesFromLogRets(dates, 72, clRets),
      "PRICE:DXY": makePriceSeriesFromLogRets(dates, 104, fUsd),
      "PRICE:USDJPY": makePriceSeriesFromLogRets(dates, 152, jpyRets),
      "FRED:DGS10": dates.map((d, i) => [d, 4.2 + 0.15 * Math.sin(i * 0.19)] as const)
    }

    const nowMs = Date.parse("2026-12-06T12:00:00Z")
    const eventIntelligence = {
      upcomingNowcasts: [
        {
          id: "cpi_2026_12",
          title: "US CPI YoY",
          eventType: "CPI",
          scheduledAtUtc: "2026-12-08T13:30:00Z",
          sigmaJByAssetPct: { ES1: 1.4, XAUUSD: 1.1, USDJPY: 0.9 }
        }
      ]
    }

    const crowded = computeCroPortfolioRisk({
      accountEquityUsd: 100_000,
      positions: [
        { symbol: "ES1", direction: "LONG", notionalUsd: 150_000, riskUsd: 1_500 },
        { symbol: "NQ1", direction: "LONG", notionalUsd: 100_000, riskUsd: 1_500 },
        { symbol: "6J1!", direction: "LONG", notionalUsd: 50_000, riskUsd: 500 }
      ],
      seriesMap,
      eventIntelligence,
      nowMs,
      candidateTrade: {
        symbol: "XAUUSD",
        direction: "LONG",
        notionalUsd: 80_000,
        riskUsd: 1_000
      }
    })

    expect(crowded.grossNotionalUsd).toBe(300_000)
    expect(crowded.grossLeverageRatio).toBeCloseTo(3.0, 3)
    const jpyPos = crowded.positions.find((p) => p.symbol === "USDJPY")
    expect(jpyPos).toBeDefined()
    expect(jpyPos!.direction).toBe("SHORT")
    expect(jpyPos!.equityWeight).toBeCloseTo(-0.5, 4)

    expect(crowded.pca.nEffHhi).toBeLessThanOrEqual(crowded.pca.nEffShannon + 1e-6)
    expect(crowded.pca.nEffShannon).toBeGreaterThanOrEqual(1)
    expect(crowded.pca.pc1RiskSharePct).toBeGreaterThan(65)
    expect(crowded.pca.concentrationAlert).toBe(true)
    expect(crowded.pca.factors[0]!.label).toContain("PC1:")
    expect(crowded.pca.factors[0]!.primaryAnchor).toBe("US500")

    const compSum = crowded.positions.reduce((s, p) => s + p.componentVarPct, 0)
    expect(compSum).toBeCloseTo(100, 1)
    expect(crowded.var20d.parametricVar95Pct).toBeCloseTo(crowded.var5d.parametricVar95Pct * 2, 1)
    expect(crowded.eventVar.eventCount).toBe(1)
    expect(crowded.eventVar.totalEventVarUsd).toBeGreaterThan(0)

    expect(crowded.preTradeSimulation).not.toBeNull()
    expect(crowded.preTradeSimulation!.verdict).toBe("DIVERSIFYING")
    expect(crowded.preTradeSimulation!.deltaNEffShannon).toBeGreaterThan(0.05)

    const crowdingCandidate = computeCroPortfolioRisk({
      accountEquityUsd: 100_000,
      positions: [{ symbol: "ES1", direction: "LONG", notionalUsd: 150_000, riskUsd: 2_000 }],
      seriesMap,
      candidateTrade: { symbol: "NQ1", direction: "LONG", notionalUsd: 120_000, riskUsd: 1_500 }
    })
    expect(crowdingCandidate.preTradeSimulation!.verdict).toBe("CONCENTRATING_WARNING")
    expect(crowdingCandidate.preTradeSimulation!.maxCorrWithOpenBook!).toBeGreaterThan(0.7)

    const shortPanelDates = dates.slice(0, 8)
    const shortPanel = Array.from({ length: 8 }, (_, t) => [
      esRets[t]!,
      nqRets[t]!,
      xauRets[t]!,
      clRets[t]!
    ])
    const shrunkPca = computeMeucciCorrelationPca({
      symbols: ["ES1", "NQ1", "XAUUSD", "CL1"],
      equityWeights: [0.5, 0.5, 0.5, 0.5],
      alignedDates: shortPanelDates,
      returnPanel: shortPanel,
      seriesMap
    })
    expect(shrunkPca.shrinkageApplied).toBe(true)
    expect(shrunkPca.shrinkageAlpha).toBeGreaterThan(0)
  })
})

describe("Phase 1 Shared: Decision Conflict Rulebook, I-101 Glossary & Watch Signal Attribution", () => {
  test("resolves conflict matrix deterministically into discrete scalars, horizons, and bilingual rationales", () => {
    const aligned = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: 0.8,
      score20d: 48,
      score1_5d: 35,
      stretch20Atr: 0.6
    })
    expect(aligned.scalar).toBe(1.0)
    expect(aligned.bucket).toBe("TOP_LONGS")
    expect(aligned.horizonCap).toBe("20-60D")

    const stretched = resolveWatchDecisionConflict({
      symbol: "XAUUSD",
      regimeScore: 0.4,
      score20d: 45,
      score1_5d: 25,
      stretch20Atr: 2.35
    })
    expect(stretched.bucket).toBe("WAIT_PULLBACK")
    expect(stretched.stretchDowngraded).toBe(true)
    expect(stretched.scalar).toBeLessThanOrEqual(0.5)

    const decayedSystemic = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: 0.35,
      score20d: 35,
      score1_5d: 25,
      systemicDeltaArZ: 1.4,
      walkforwardStatus: "UNDERPERFORMING",
      eventWithin48hHighSigma: true
    })
    expect([0, 0.25, 0.5, 0.75, 1.0]).toContain(decayedSystemic.scalar)
    expect(decayedSystemic.scalar).toBe(0.25)
    expect(decayedSystemic.horizonCap).toBe("1-5D")
    expect(decayedSystemic.rationaleId.length).toBeGreaterThan(20)
    expect(decayedSystemic.rationaleEn.length).toBeGreaterThan(20)

    const fourWayConflict = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: -0.7,
      score20d: 35,
      score1_5d: -20,
      systemicDeltaArZ: 1.4,
      walkforwardStatus: "UNDERPERFORMING",
      eventWithin48hHighSigma: true
    })
    expect(fourWayConflict.scalar).toBe(0)
    expect(fourWayConflict.bucket).toBe("FLAT_VETOED")
    expect(fourWayConflict.horizonCap).toBe("FLAT")

    const cryptoVeto = resolveWatchDecisionConflict({
      symbol: "BTCUSD",
      assetGroup: "CRYPTO",
      score20d: 60,
      score1_5d: 40,
      hardVetos: { rq03CryptoVeto: true }
    })
    expect(cryptoVeto.scalar).toBe(0)
    expect(cryptoVeto.bucket).toBe("FLAT_VETOED")
    expect(cryptoVeto.horizonCap).toBe("FLAT")
  })

  test("registers all 10 I-101 bilingual glossary keys without altering I095/I098 key counts", () => {
    const requiredI101Keys = [
      "dealer_gex_zero_gamma",
      "cta_trend_pivots",
      "vol_control_deleveraging",
      "meucci_pca_neff",
      "macro_fair_value_z",
      "g7_cb_pricing_matrix",
      "biggs_credit_impulse",
      "ici_weekly_flows",
      "relative_esi_spread",
      "rv_pair_matrix"
    ]
    expect(Object.keys(WATCH_GLOSSARY_I101)).toHaveLength(10)
    for (const key of requiredI101Keys) {
      const entry = WATCH_GLOSSARY[key]
      expect(entry).toBeDefined()
      expect(entry!.titleId.length).toBeGreaterThan(4)
      expect(entry!.titleEn.length).toBeGreaterThan(4)
      expect(entry!.plainId.length).toBeGreaterThan(20)
      expect(entry!.plainEn.length).toBeGreaterThan(20)
    }
    expect(Object.keys(WATCH_GLOSSARY_I095).length).toBeGreaterThan(0)
    expect(Object.keys(WATCH_GLOSSARY_I098).length).toBeGreaterThan(0)
    expect(normalizeCrmSymbolWithSign("6J1!")).toEqual({ asset: "USDJPY", sign: -1 })
  })

  test("validates watchSnapshot in TradeMetadataSchema and computes closed-loop watchAttribution alpha", () => {
    const decoded = Schema.decodeUnknownSync(TradeMetadataSchema)({
      market: "futures",
      watchSnapshot: {
        score20d: 42,
        score1_5d: 25,
        regimeScore: 0.65,
        quadrant: "Disinflationary Growth",
        alignmentStatus: "ALIGNED",
        divergenceClass: "INST_ACCUM_RETAIL_FADE",
        walkforwardStatus: "VALIDATED",
        vetoActive: false,
        recommendedScale: 1.0,
        fairValueZ: -0.45,
        stretch20Atr: 0.7,
        capturedAt: "2026-12-05T09:00:00Z"
      }
    })
    expect(decoded.watchSnapshot?.alignmentStatus).toBe("ALIGNED")
    expect(decoded.watchSnapshot?.score20d).toBe(42)

    const analytics = computeJournalAnalytics([
      {
        id: "t1",
        assetClass: "indices",
        symbol: "ES1",
        direction: "long",
        netPnl: 2400,
        rMultiple: 2.4,
        openedAt: "2026-12-01T10:00:00Z",
        closedAt: "2026-12-02T15:00:00Z",
        planAdherence: "aligned",
        dailyPlanId: "p1",
        watchSnapshot: {
          score20d: 50,
          score1_5d: 30,
          quadrant: "Disinflationary Growth",
          alignmentStatus: "ALIGNED",
          vetoActive: false
        }
      },
      {
        id: "t2",
        assetClass: "commodities",
        symbol: "XAUUSD",
        direction: "long",
        netPnl: 1200,
        rMultiple: 1.2,
        openedAt: "2026-12-02T10:00:00Z",
        closedAt: "2026-12-03T15:00:00Z",
        planAdherence: "off_plan",
        watchSnapshot: {
          score20d: 35,
          score1_5d: -20,
          quadrant: "Reflation",
          alignmentStatus: "PULLBACK",
          vetoActive: false
        }
      },
      {
        id: "t3",
        assetClass: "crypto",
        symbol: "BTCUSD",
        direction: "long",
        netPnl: -1500,
        rMultiple: -1.5,
        openedAt: "2026-12-03T10:00:00Z",
        closedAt: "2026-12-04T15:00:00Z",
        watchSnapshot: {
          score20d: -30,
          score1_5d: -40,
          quadrant: "Stagflation",
          alignmentStatus: "OFF_SIGNAL",
          vetoActive: true
        }
      },
      {
        id: "t4",
        assetClass: "forex",
        symbol: "EURUSD",
        direction: "short",
        netPnl: 500,
        rMultiple: 0.5,
        openedAt: "2026-12-04T10:00:00Z",
        closedAt: "2026-12-05T15:00:00Z",
        watchSnapshot: null
      }
    ])

    expect(analytics.watchAttribution.taggedTrades).toBe(3)
    expect(analytics.watchAttribution.untaggedTrades).toBe(1)
    expect(analytics.watchAttribution.coveragePct).toBe(75)
    expect(analytics.watchAttribution.byAlignmentTier.find((r) => r.key === "ALIGNED")?.avgR).toBe(2.4)
    expect(analytics.watchAttribution.byAlignmentTier.find((r) => r.key === "PULLBACK")?.avgR).toBe(1.2)
    expect(analytics.watchAttribution.byAlignmentTier.find((r) => r.key === "OFF_SIGNAL")?.avgR).toBe(-1.5)
    expect(analytics.watchAttribution.byQuadrant.length).toBe(3)
    expect(analytics.watchAttribution.alphaDecomposition.followingWatch.expectancyR).toBe(1.8)
    expect(analytics.watchAttribution.alphaDecomposition.offSignalOrVetoFighting.expectancyR).toBe(-1.5)
    expect(analytics.watchAttribution.alphaDecomposition.signalAlphaR).toBe(3.3)
    expect(analytics.watchAttribution.alphaDecomposition.executionAlphaR).toBe(1.2)
    expect(analytics.watchAttribution.alphaDecomposition.vetoFightingTrades).toBe(1)
    expect(analytics.watchAttribution.alphaDecomposition.verdict).toBe("WATCH_ALPHA_POSITIVE")
  })

  test("hygiene: all new and edited Phase 1 shared source files have zero comments and <= 650 LOC", () => {
    const files = [
      "watchCanonicalSizing.ts",
      "watchCroPcaMath.ts",
      "watchCroVarEvents.ts",
      "watchCroPortfolioRisk.ts",
      "watchDecisionRules.ts",
      "watchGlossaryI101.ts",
      "watchGlossary.ts",
      "tradingWatchAttribution.ts",
      "trading.ts",
      "schemas.ts",
      "index.ts"
    ]
    const baseDir = resolve(import.meta.dir)
    const commentRe = /(^|[^:\\])\/\/|\/\*/
    for (const file of files) {
      const content = readFileSync(resolve(baseDir, file), "utf8")
      const lines = content.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      for (const line of lines) {
        expect(commentRe.test(line)).toBe(false)
      }
    }
  })
})
