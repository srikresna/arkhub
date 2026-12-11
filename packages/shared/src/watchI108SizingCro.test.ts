import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  computeAutoFxNotionalUsd,
  computeCanonicalPositionSizing,
  computeCroPortfolioEventVar,
  computeFxNotionalAndUnits,
  CRO_Z_95,
  extractUpcoming72hEvents,
  fmtUnitValue,
  generateLiveVerdict,
  resolveActionSheetFastScore,
  resolveFxQuoteToUsdRate,
  resolveWatchDecisionConflict
} from "./index"

describe("I-108 Shared: FX Quote-Currency Sizing, Notional, Wrong-Side Stop & Anti-Double-Count", () => {
  test("USDJPY golden check: entry 155, stop 1.55, risk $1,000 -> 100,000 units, 1.00 lot, $100,000 notional", () => {
    const sized = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 155,
      explicitStopPrice: 153.45,
      direction: "LONG",
      assetSymbol: "USDJPY",
      canonicalAtr14: 1.2
    })
    expect(sized.riskUsd).toBeCloseTo(1_000, 2)
    expect(sized.stopDistancePrice).toBeCloseTo(1.55, 6)
    expect(sized.units).toBeCloseTo(100_000, 2)
    expect(sized.lots).toBeCloseTo(1.0, 4)
    expect(sized.notionalUsd).toBeCloseTo(100_000, 2)
    expect(sized.marginLeverageRatio).toBeCloseTo(1.0, 4)

    const fxUnits = computeFxNotionalAndUnits({
      symbol: "USDJPY",
      entryPrice: 155,
      stopDistancePrice: 1.55,
      riskUsd: 1_000
    })
    expect(fxUnits.quoteType).toBe("BASE_USD")
    expect(fxUnits.units).toBeCloseTo(100_000, 2)
    expect(fxUnits.lots).toBeCloseTo(1.0, 4)
    expect(fxUnits.notionalUsd).toBeCloseTo(100_000, 2)
  })

  test("handles XXXUSD majors, USDXXX base-USD pairs, and XXXYYY crosses with explicit/spot/default quote rates", () => {
    const eurusd = computeFxNotionalAndUnits({
      symbol: "EURUSD",
      entryPrice: 1.08,
      stopDistancePrice: 0.01,
      riskUsd: 1_000
    })
    expect(eurusd.quoteType).toBe("QUOTE_USD")
    expect(eurusd.units).toBeCloseTo(100_000, 2)
    expect(eurusd.lots).toBeCloseTo(1.0, 4)
    expect(eurusd.notionalUsd).toBeCloseTo(108_000, 2)

    const usdcad = computeFxNotionalAndUnits({
      symbol: "USDCAD",
      entryPrice: 1.4,
      stopDistancePrice: 0.014,
      riskUsd: 1_000
    })
    expect(usdcad.quoteType).toBe("BASE_USD")
    expect(usdcad.units).toBeCloseTo(100_000, 2)
    expect(usdcad.notionalUsd).toBeCloseTo(100_000, 2)

    const eurjpyExplicit = computeFxNotionalAndUnits({
      symbol: "EURJPY",
      entryPrice: 167.4,
      stopDistancePrice: 1.55,
      riskUsd: 1_000,
      quoteToUsdRate: 1 / 155
    })
    expect(eurjpyExplicit.quoteType).toBe("CROSS")
    expect(eurjpyExplicit.units).toBeCloseTo(100_000, 2)
    expect(eurjpyExplicit.lots).toBeCloseTo(1.0, 4)
    expect(eurjpyExplicit.notionalUsd).toBeCloseTo(108_000, 2)

    const eurjpyFromSpot = resolveFxQuoteToUsdRate("EURJPY", 167.4, null, { USDJPY: 155 })
    expect(eurjpyFromSpot.quoteToUsdRate).toBeCloseTo(1 / 155, 8)

    const eurgbpFromSpot = resolveFxQuoteToUsdRate("EURGBP", 0.85, null, { "PRICE:GBPUSD": 1.27 })
    expect(eurgbpFromSpot.quoteToUsdRate).toBeCloseTo(1.27, 6)

    const audjpyFallback = resolveFxQuoteToUsdRate("AUDJPY", 100.75)
    expect(audjpyFallback.isFx).toBe(true)
    expect(audjpyFallback.quoteType).toBe("CROSS")
    expect(audjpyFallback.quoteToUsdRate).toBeGreaterThan(0.005)
    expect(audjpyFallback.quoteToUsdRate).toBeLessThan(0.01)
  })

  test("computeAutoFxNotionalUsd prices 1 lot USDJPY at $100,000 instead of $15,500,000", () => {
    expect(computeAutoFxNotionalUsd("USDJPY", 155, 1, 100_000)).toBeCloseTo(100_000, 2)
    expect(computeAutoFxNotionalUsd("6J1!", 155, 1, 100_000)).toBeCloseTo(100_000, 2)
    expect(computeAutoFxNotionalUsd("USDCAD", 1.38, 0.5, 100_000)).toBeCloseTo(50_000, 2)
    expect(computeAutoFxNotionalUsd("EURUSD", 1.08, 1, 100_000)).toBeCloseTo(108_000, 2)
    expect(computeAutoFxNotionalUsd("EURJPY", 167.4, 1, 100_000, 1 / 155)).toBeCloseTo(108_000, 2)
    expect(computeAutoFxNotionalUsd("ES1", 6_000, 2, 50)).toBeCloseTo(600_000, 2)
    expect(computeAutoFxNotionalUsd("USDJPY", 0, 1, 100_000)).toBe(0)
    expect(computeAutoFxNotionalUsd("USDJPY", 155, 0, 100_000)).toBe(0)
  })

  test("rejects wrong-side explicitStopPrice and falls back to valid ATR stop", () => {
    const wrongLong = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 100,
      explicitStopPrice: 105,
      direction: "LONG",
      assetSymbol: "XAUUSD",
      canonicalAtr14: 2
    })
    expect(wrongLong.stopPrice).toBeCloseTo(97, 4)
    expect(wrongLong.stopDistancePrice).toBeCloseTo(3, 4)

    const wrongShort = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 100,
      explicitStopPrice: 95,
      direction: "SHORT",
      assetSymbol: "XAUUSD",
      canonicalAtr14: 2
    })
    expect(wrongShort.stopPrice).toBeCloseTo(103, 4)
    expect(wrongShort.stopDistancePrice).toBeCloseTo(3, 4)
  })

  test("eliminates double-counting of walkforward decay and crypto headwind short cap when conflictScalar is supplied", () => {
    const wfNoDouble = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 6_000,
      direction: "LONG",
      assetSymbol: "ES1",
      canonicalAtr14: 40,
      walkforwardStatus: "UNDERPERFORMING",
      conflictScalar: 0.5
    })
    expect(wfNoDouble.effectiveRiskScalar).toBeCloseTo(0.5, 4)
    expect(wfNoDouble.appliedCaps.map((c) => c.code)).toContain("CONFLICT_RULEBOOK_SCALAR")
    expect(wfNoDouble.appliedCaps.map((c) => c.code)).not.toContain("WALKFORWARD_UNDERPERFORMING_HAIRCUT")

    const cryptoShortNoDouble = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 80_000,
      direction: "SHORT",
      assetSymbol: "BTCUSD",
      canonicalAtr14: 1_600,
      verdict: "HEADWIND",
      cryptoRiskContext: { vetoActive: false, headwindMaxShortScale: 0.25 },
      conflictScalar: 0.25
    })
    expect(cryptoShortNoDouble.effectiveRiskScalar).toBeCloseTo(0.25, 4)
    expect(cryptoShortNoDouble.appliedCaps.map((c) => c.code)).toContain("CONFLICT_RULEBOOK_SCALAR")
    expect(cryptoShortNoDouble.appliedCaps.map((c) => c.code)).not.toContain("RQ03_HEADWIND_SHORT_CAP")
  })
})

describe("I-108 Shared: CRO 72h Event VaR Revival & 95% Scaling", () => {
  test("extracts Python scheduledUtc, unwraps impliedEventMoves.assets, scales decimal sigmaJ and expectedAbsMovePct, and applies CRO_Z_95", () => {
    const nowMs = Date.parse("2026-12-08T00:00:00Z")
    const absFactor = Math.sqrt(2 / Math.PI)
    const eventIntelligence = {
      impliedEventMoves: {
        asOf: "2026-12-07",
        estimator: "DJKS_2019_RFS_VARIANCE_DIFF",
        assets: {
          ES1: { sigmaJ: 0.0125, expectedAbsMovePct: Number((absFactor * 0.0125 * 100).toFixed(4)) },
          XAUUSD: { sigmaJ: null, expectedAbsMovePct: absFactor * 1.0 }
        }
      },
      upcomingNowcasts: [
        {
          eventType: "CPI",
          name: "US CPI MoM",
          scheduledUtc: "2026-12-09 13:30:00"
        },
        {
          eventType: "FOMC",
          name: "Far Out Event",
          scheduledUtc: "2026-12-20T19:00:00Z"
        }
      ]
    }

    const events = extractUpcoming72hEvents(eventIntelligence, nowMs, 72)
    expect(events).toHaveLength(1)
    expect(events[0]!.hoursUntil).toBeCloseTo(37.5, 2)
    expect(events[0]!.sigmaJByAssetPct.ES1).toBeCloseTo(1.25, 4)
    expect(events[0]!.sigmaJByAssetPct.XAUUSD).toBeCloseTo(1.0, 4)

    const singleAssetVar = computeCroPortfolioEventVar({
      symbols: ["ES1"],
      equityWeights: [1.0],
      correlationMatrix: [[1.0]],
      accountEquityUsd: 100_000,
      events
    })
    const expectedVar95Pct = 1.25 * CRO_Z_95
    expect(singleAssetVar.eventCount).toBe(1)
    expect(singleAssetVar.totalEventVarPct).toBeCloseTo(expectedVar95Pct, 2)
    expect(singleAssetVar.totalEventVarUsd).toBeCloseTo((singleAssetVar.totalEventVarPct / 100) * 100_000, 1)
    expect(singleAssetVar.events[0]!.assetShocks[0]!.sigmaJPct).toBeCloseTo(1.25, 3)
    expect(singleAssetVar.events[0]!.assetShocks[0]!.equityShockPct).toBeCloseTo(expectedVar95Pct, 2)

    const twoAssetVar = computeCroPortfolioEventVar({
      symbols: ["ES1", "XAUUSD"],
      equityWeights: [1.0, 1.0],
      correlationMatrix: [
        [1.0, 0.2],
        [0.2, 1.0]
      ],
      accountEquityUsd: 100_000,
      events
    })
    expect(twoAssetVar.totalEventVarPct).toBeLessThan(twoAssetVar.worstCaseEventVarPct)
    const expectedQuad1Sigma = Math.sqrt(1.25 * 1.25 + 1.0 * 1.0 + 2 * 0.2 * 1.25 * 1.0)
    expect(twoAssetVar.totalEventVarPct).toBeCloseTo(expectedQuad1Sigma * CRO_Z_95, 2)
  })
})

describe("I-108 Shared: watchDecisionRules Sync With Python decision_sheet.py", () => {
  test("fixes all 8 divergences against decision_sheet.py", () => {
    const contrarianBear = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 40,
      divergenceClass: "CONTRARIAN_BEARISH"
    })
    expect(contrarianBear.scalar).toBe(0.5)
    expect(contrarianBear.primaryRuleId).toBe("INST_DIVERGENCE_CONFLICT_CAP_0_50")

    const contrarianBullShort = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: -40,
      divergenceClass: "CONTRARIAN_BULLISH"
    })
    expect(contrarianBullShort.scalar).toBe(0.5)

    const neutral18 = resolveWatchDecisionConflict({ symbol: "ES1", score20d: 18 })
    expect(neutral18.direction).toBe("FLAT")
    expect(neutral18.bucket).toBe("FLAT_VETOED")

    const verdictMixedOverride = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 25,
      verdict20d: "MIXED"
    })
    expect(verdictMixedOverride.direction).toBe("FLAT")

    expect(resolveActionSheetFastScore({ scoreFast1_5d: -24, score1_5d: 10 })).toBe(-24)
    expect(resolveActionSheetFastScore({ score1_5d: 22 })).toBe(22)

    const metalsShortCap = resolveWatchDecisionConflict({
      symbol: "XAUUSD",
      score20d: -40,
      hardVetos: { metalsDefensiveOverlay: true }
    })
    expect(metalsShortCap.vetoActive).toBe(false)
    expect(metalsShortCap.direction).toBe("SHORT")
    expect(metalsShortCap.scalar).toBe(0.25)
    expect(metalsShortCap.appliedRules.some((r) => r.ruleId === "RQ02_METALS_DEFENSIVE_SHORT_CAP_0_25")).toBe(true)

    const dxyRiskOffLong = resolveWatchDecisionConflict({ symbol: "DXY", regimeScore: -0.8, score20d: 40 })
    const cadRiskOffLong = resolveWatchDecisionConflict({ symbol: "USDCAD", regimeScore: -0.8, score20d: 40 })
    const jpyRiskOffShort = resolveWatchDecisionConflict({ symbol: "USDJPY", regimeScore: -0.8, score20d: -40 })
    const chfRiskOffShort = resolveWatchDecisionConflict({ symbol: "USDCHF", regimeScore: -0.8, score20d: -40 })
    const jpyRiskOffLong = resolveWatchDecisionConflict({ symbol: "USDJPY", regimeScore: -0.8, score20d: 40 })
    expect(dxyRiskOffLong.scalar).toBe(1.0)
    expect(cadRiskOffLong.scalar).toBe(1.0)
    expect(jpyRiskOffShort.scalar).toBe(1.0)
    expect(chfRiskOffShort.scalar).toBe(1.0)
    expect(jpyRiskOffLong.scalar).toBe(0.5)
    expect(jpyRiskOffLong.primaryRuleId).toBe("COMPASS_REGIME_CONFLICT_CAP_0_50")

    const cashDrainSofrVeto = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 45,
      hardVetos: { cashDrainAlert: true, sofrScarcityGate: true }
    })
    expect(cashDrainSofrVeto.vetoActive).toBe(true)
    expect(cashDrainSofrVeto.scalar).toBe(0)
    expect(cashDrainSofrVeto.primaryRuleId).toBe("HARD_VETO_CASH_DRAIN_SOFR")

    const ebpAcuteVeto = resolveWatchDecisionConflict({
      symbol: "NQ1",
      score20d: 45,
      hardVetos: { ebpTailGuard: true, ebpVal: 1.15 }
    })
    expect(ebpAcuteVeto.vetoActive).toBe(true)
    expect(ebpAcuteVeto.primaryRuleId).toBe("HARD_VETO_EBP_TAIL_RISK")

    const ebpModerateCap = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 45,
      hardVetos: { ebpTailGuard: true, ebpVal: 0.65 }
    })
    expect(ebpModerateCap.vetoActive).toBe(false)
    expect(ebpModerateCap.scalar).toBe(0.5)

    const fastOnlyConflict = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: 0.6,
      score20d: 40,
      scoreFast1_5d: -25
    })
    expect(fastOnlyConflict.scalar).toBe(1.0)
    expect(fastOnlyConflict.horizonCap).toBe("20-60D")
    expect(fastOnlyConflict.bucket).toBe("TOP_LONGS")
    expect(fastOnlyConflict.primaryRuleId).toBe("FAST_1_5D_CONFLICT_DISPLAY_ONLY")

    const dualConflict = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: -0.6,
      score20d: 40,
      scoreFast1_5d: -25
    })
    expect(dualConflict.scalar).toBe(0.5)
    expect(dualConflict.horizonCap).toBe("5-20D")
    expect(dualConflict.primaryRuleId).toBe("COMPASS_REGIME_CONFLICT_CAP_0_50")

    const fastNeutralNoPenalty = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: 0.6,
      score20d: 40,
      scoreFast1_5d: 10
    })
    expect(fastNeutralNoPenalty.scalar).toBe(1.0)

    const arElevated = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 40,
      systemicDeltaArZ: 1.2
    })
    expect(arElevated.scalar).toBe(0.75)

    const arSevere = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 40,
      systemicDeltaArZ: 1.6
    })
    expect(arSevere.scalar).toBe(0.5)

    const oversoldLongNotStretched = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 40,
      stretch20Atr: -2.5
    })
    expect(oversoldLongNotStretched.stretchDowngraded).toBe(false)
    expect(oversoldLongNotStretched.bucket).toBe("TOP_LONGS")
    expect(oversoldLongNotStretched.scalar).toBe(1.0)

    const oversoldShortStretched = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: -40,
      stretch20Atr: -2.5
    })
    expect(oversoldShortStretched.stretchDowngraded).toBe(true)
    expect(oversoldShortStretched.bucket).toBe("WAIT_PULLBACK")
  })
})

describe("I-108 Shared: Verdict Formatting, usd_t -> usd_b Delta & FX Spot Display", () => {
  test("formats usd_m sign before $ and converts usd_t delta to usd_b before threshold comparisons", () => {
    expect(fmtUnitValue(-50, "usd_m", "en")).toBe("-$50.0M")
    expect(fmtUnitValue(50, "usd_m", "en")).toBe("+$50.0M")
    expect(fmtUnitValue(0, "usd_m", "en")).toBe("$0.0M")
    expect(fmtUnitValue(-50, "usd_m", "id")).toBe("-$50,0M")

    const drainT = generateLiveVerdict({
      metricId: "NET_LIQUIDITY",
      lang: "en",
      value: 6.1,
      unit: "usd_t",
      asOf: "2026-12-07",
      nowUtc: "2026-12-08T00:00:00Z",
      freq: "W",
      delta: -0.04,
      deltaWindowLabel: "4w"
    })
    expect(drainT.severity).toBe("stress")
    expect(drainT.headline).toContain("$6.10T")
    expect(drainT.headline).toContain("−40B")

    const expandT = generateLiveVerdict({
      metricId: "NET_LIQUIDITY",
      lang: "en",
      value: 6.1,
      unit: "usd_t",
      asOf: "2026-12-07",
      nowUtc: "2026-12-08T00:00:00Z",
      freq: "W",
      delta: 0.02,
      deltaWindowLabel: "4w"
    })
    expect(expandT.severity).toBe("opportunity")
    expect(expandT.headline).toContain("+20B")
  })

  test("unifies ASSET_IMPACT fastAligned/fastOpposing to ±20 and removes fake $ prefix on FX pairs", () => {
    const usdjpy = generateLiveVerdict({
      metricId: "ASSET_IMPACT",
      lang: "en",
      value: 32,
      unit: "score",
      asOf: "2026-12-07",
      nowUtc: "2026-12-08T00:00:00Z",
      freq: "D",
      delta: null,
      deltaWindowLabel: "5d",
      state: "TAILWIND",
      extra: { symbol: "USDJPY", price: 160.38, fastScore: 16 }
    })
    expect(usdjpy.headline).toContain("USDJPY (160.38)")
    expect(usdjpy.headline).not.toContain("$160")
    expect(usdjpy.headline).toContain("neutral 1–5D fast bias")

    const eurusd = generateLiveVerdict({
      metricId: "ASSET_IMPACT",
      lang: "en",
      value: -35,
      unit: "score",
      asOf: "2026-12-07",
      nowUtc: "2026-12-08T00:00:00Z",
      freq: "D",
      delta: null,
      deltaWindowLabel: "5d",
      state: "HEADWIND",
      extra: { symbol: "EURUSD", price: 1.0819, fastScore: 22 }
    })
    expect(eurusd.headline).toContain("EURUSD (1.0819)")
    expect(eurusd.headline).not.toContain("$1.0819")
    expect(eurusd.headline).toContain("diverging from 1–5D fast bias")
  })

  test("hygiene: all I-108 edited/new shared files have zero comments, zero em-dashes, and <= 650 LOC", () => {
    const sourceFiles = [
      "watchCanonicalSizing.ts",
      "watchCroVarEvents.ts",
      "watchDecisionRules.ts",
      "watchVerdictsTypes.ts",
      "watchVerdictsFlow.ts",
      "watchVerdictsAssets.ts",
      "index.ts"
    ]
    const baseDir = resolve(import.meta.dir)
    const commentRe = new RegExp("(^|[^:\\\\])//|/\\*")
    const emDash = "\u2014"
    for (const file of sourceFiles) {
      const content = readFileSync(resolve(baseDir, file), "utf8")
      const lines = content.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      expect(content.includes(emDash)).toBe(false)
      for (const line of lines) {
        expect(commentRe.test(line)).toBe(false)
      }
    }
    const selfContent = readFileSync(resolve(baseDir, "watchI108SizingCro.test.ts"), "utf8")
    const selfLines = selfContent.split(/\r?\n/)
    expect(selfLines.length).toBeLessThanOrEqual(650)
    expect(selfContent.includes(emDash)).toBe(false)
  })
})
