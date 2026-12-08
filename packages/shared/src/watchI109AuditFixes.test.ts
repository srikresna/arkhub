import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  computeCanonicalPositionSizing,
  computeEventScenarioPlaybook,
  computeExactShapleyFromMatrix,
  computeJournalAnalytics,
  computeLeadLagCrossCorrelation,
  computeLiveExactShapleyR2,
  computePortfolioEventScenarioImpact,
  computePortfolioStress,
  computeRawPrintToSurpriseZ,
  generateLiveVerdict,
  RAW_INSTRUMENT_MULTIPLIERS,
  recomputeAssetImpact,
  recomputeMacroPillars,
  resolveCanonicalContractMultiplier,
  resolveWatchDecisionConflict,
  RESET_TO_DEFAULT,
  WATCH_GLOSSARY,
  yoyPctPairs,
  type CanonicalAssetInput,
  type SeriesMap,
  type SeriesPoint
} from "./index"
import { roundN } from "./watchCalcMath"
import { roundTo } from "./watchQuantMatrix"
import { classifyWatchAlignmentTier, computeWatchSignalAttribution } from "./tradingWatchAttribution"
import { detectStepUnit } from "./watchQuantLeadLagAlign"

function makeMonthlyDates(startYear: number, count: number, skipIso?: string): SeriesPoint[] {
  const out: SeriesPoint[] = []
  let val = 100
  for (let i = 0; i < count; i += 1) {
    const year = startYear + Math.floor(i / 12)
    const month = (i % 12) + 1
    const iso = `${year}-${String(month).padStart(2, "0")}-01`
    val *= 1.002
    if (iso === skipIso) continue
    out.push([iso, val] as const)
  }
  return out
}

function makeWeekdaySeries(
  count: number,
  fn: (idx: number, iso: string) => number,
  startIso = "2024-01-01"
): SeriesPoint[] {
  const out: SeriesPoint[] = []
  let ms = Date.parse(`${startIso}T00:00:00Z`)
  let idx = 0
  while (out.length < count) {
    const dt = new Date(ms)
    const wd = dt.getUTCDay()
    if (wd !== 0 && wd !== 6) {
      const iso = dt.toISOString().slice(0, 10)
      out.push([iso, fn(idx, iso)] as const)
      idx += 1
    }
    ms += 86_400_000
  }
  return out
}

describe("I-109 Shared P0 Fixes: Multipliers, Event Scenario Notional, RQ-03 Short Cap & RQ-02 Metals Parity", () => {
  test("P0 #1: RAW_INSTRUMENT_MULTIPLIERS resolves micro futures, CME crypto/FX futures, and ETFs before canonical alias", () => {
    expect(RAW_INSTRUMENT_MULTIPLIERS["MES1!"]).toBe(5)
    expect(resolveCanonicalContractMultiplier("MES1!")).toBe(5)
    expect(resolveCanonicalContractMultiplier("MNQ1!")).toBe(2)
    expect(resolveCanonicalContractMultiplier("MYM1!")).toBe(0.5)
    expect(resolveCanonicalContractMultiplier("MGC1!")).toBe(10)
    expect(resolveCanonicalContractMultiplier("MBT1!")).toBe(0.1)
    expect(resolveCanonicalContractMultiplier("MET1!")).toBe(0.1)
    expect(resolveCanonicalContractMultiplier("BTC1!")).toBe(5)
    expect(resolveCanonicalContractMultiplier("ETH1!")).toBe(50)
    expect(resolveCanonicalContractMultiplier("SPY")).toBe(1)
    expect(resolveCanonicalContractMultiplier("QQQ")).toBe(1)
    expect(resolveCanonicalContractMultiplier("6E1!")).toBe(125_000)
    expect(resolveCanonicalContractMultiplier("6B1!")).toBe(62_500)
    expect(resolveCanonicalContractMultiplier("6S1!")).toBe(125_000)
    expect(resolveCanonicalContractMultiplier("6J1!")).toBe(12_500_000)
    expect(resolveCanonicalContractMultiplier("ES1")).toBe(50)
    expect(resolveCanonicalContractMultiplier("EURUSD")).toBe(100_000)
    expect(resolveCanonicalContractMultiplier("MES1!", 50)).toBe(50)

    const mesSizing = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 6_000,
      direction: "LONG",
      assetSymbol: "MES1!",
      canonicalAtr14: 40
    })
    expect(mesSizing.contractMultiplier).toBe(5)
  })

  test("P0 #2 & P1 #4 & P2 #14: watchEventScenario fixes 6J1! spot vs native CME notional, preserves explicit equity, and clamps Z to [-5, 5]", () => {
    const scenario = computeEventScenarioPlaybook({
      eventType: "CPI",
      hotZ: 9.0,
      coldZ: -9.0,
      customZ: 4.25,
      assets: [
        { symbol: "USDJPY", spotPrice: 155, activeRegimeSlice: { n: 12, reactionSlope: 0.8 } },
        { symbol: "USDCAD", spotPrice: 1.38, activeRegimeSlice: { n: 12, reactionSlope: 0.5 } }
      ]
    })
    expect(scenario.hotZ).toBe(5)
    expect(scenario.coldZ).toBe(-5)
    expect(scenario.customZ).toBe(4.25)
    expect(computeRawPrintToSurpriseZ(10, 3, 0.1)).toBe(5)

    const impact = computePortfolioEventScenarioImpact(
      scenario,
      [
        {
          id: "spot-6j",
          symbol: "6J1!",
          direction: "long",
          entryPrice: 155,
          positionSize: 1,
          contractMultiplier: 100_000,
          accountEquityAtEntry: 100_000
        },
        {
          id: "native-6j",
          symbol: "6J1!",
          direction: "long",
          entryPrice: 0.00645,
          positionSize: 1
        },
        {
          id: "spot-6c",
          symbol: "6C1!",
          direction: "long",
          entryPrice: 1.38,
          positionSize: 1,
          contractMultiplier: 100_000
        }
      ],
      { accountEquityUsd: 50_000 }
    )

    expect(impact.accountEquityUsd).toBe(50_000)
    const spot6j = impact.hot.byPosition.find((p) => p.id === "spot-6j")!
    expect(spot6j.notionalUsd).toBe(100_000)
    const native6j = impact.hot.byPosition.find((p) => p.id === "native-6j")!
    expect(native6j.notionalUsd).toBeCloseTo(80_625, 2)
    const spot6c = impact.hot.byPosition.find((p) => p.id === "spot-6c")!
    expect(spot6c.notionalUsd).toBe(100_000)
  })

  test("P0 #3: RQ-03 short cap cannot be bypassed by conflictScalar=0.75, and RQ-02 metals overlay caps at 0.25x", () => {
    const btcShortBypass = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 85_000,
      direction: "SHORT",
      assetSymbol: "BTCUSD",
      canonicalAtr14: 2_000,
      verdict: "HEADWIND",
      cryptoRiskContext: { vetoActive: false, headwindMaxShortScale: 0.25 },
      conflictScalar: 0.75
    })
    expect(btcShortBypass.effectiveRiskScalar).toBeCloseTo(0.25, 4)
    expect(btcShortBypass.appliedCaps.map((c) => c.code)).toContain("RQ03_HEADWIND_SHORT_CAP")

    const xauShortWithConflict = computeCanonicalPositionSizing({
      accountEquityUsd: 100_000,
      riskBudgetPct: 1.0,
      entryPrice: 2_700,
      direction: "SHORT",
      assetSymbol: "XAUUSD",
      canonicalAtr14: 27,
      metalsDefensiveOverlay: { active: true },
      conflictScalar: 0.25
    })
    expect(xauShortWithConflict.effectiveRiskScalar).toBeCloseTo(0.25, 4)
    expect(xauShortWithConflict.notionalUsd).toBeGreaterThan(0)
  })
})

describe("I-109 Shared P1 & P2 Fixes: Decision Rules, Pillars, Impact, Shapley, Stress, Lead-Lag, Verdicts & Journal", () => {
  test("P1 #5: watchDecisionRules matches Python decision_sheet.py across all 5 parity rules", () => {
    const pullback = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: 0.7,
      score20d: 45,
      scoreFast1_5d: 30,
      stretch20Atr: 2.3
    })
    expect(pullback.bucket).toBe("WAIT_PULLBACK")
    expect(pullback.scalar).toBe(1.0)
    expect(pullback.primaryRuleId).toBe("EXECUTION_STRETCH_WAIT_PULLBACK")

    const fxCrossEbp = resolveWatchDecisionConflict({
      symbol: "EURGBP",
      score20d: 45,
      hardVetos: { ebpTailGuard: true, cashDrainAlert: true, sofrScarcityGate: true }
    })
    expect(fxCrossEbp.scalar).toBe(1.0)

    const event48h = resolveWatchDecisionConflict({
      symbol: "ES1",
      score20d: 45,
      eventWithin48hHighSigma: true
    })
    expect(event48h.horizonCap).toBe("5-20D")
    expect(event48h.scalar).toBe(0.5)

    const multiRules = resolveWatchDecisionConflict({
      symbol: "ES1",
      regimeScore: 0.6,
      score20d: 45,
      scoreFast1_5d: -30,
      eventWithin48hHighSigma: true
    })
    expect(multiRules.primaryRuleId).toBe("HIGH_SIGMA_EVENT_48H_CAP")

    const cryptoVol = resolveWatchDecisionConflict({
      symbol: "BTCUSD",
      score20d: 45,
      cryptoVolScale: 0.5
    })
    expect(cryptoVol.scalar).toBe(0.5)
    expect(cryptoVol.primaryRuleId).toBe("RQ03_CRYPTO_VOL_SCALE_CAP")
  })

  test("P1 #6: yoyPctPairs and Pillar C handle missing monthly BLS observations without 13M drift", () => {
    const cpiWithGap = makeMonthlyDates(2020, 72, "2024-10-01")
    const yoyRes = yoyPctPairs(cpiWithGap, 15)
    expect(yoyRes.latest).not.toBeNull()
    expect(yoyRes.latest!).toBeCloseTo((Math.pow(1.002, 12) - 1) * 100, 2)

    const pillars = recomputeMacroPillars({ "FRED:CPIAUCSL": cpiWithGap }, RESET_TO_DEFAULT)
    expect(pillars.pillars.C.detail).toContain("YoY 2.4%")
    expect(pillars.pillars.C.detail).not.toContain("YoY 2.6%")
  })

  test("P1 #7: watchCalcImpact uses Net Liquidity for fed_liquidity and matches exact yield_diff_2y for G8 FX", () => {
    const dates = makeWeekdaySeries(40, (i) => i)
    const seriesMap: SeriesMap = {
      "FRED:WALCL": dates.map(([ts], i) => [ts, 7_000_000 - i * 250] as const),
      "FISCAL:TGA_DAILY": dates.map(([ts], i) => [ts, 600_000 - i * 10_000] as const),
      "FRED:RRPONTSYD": dates.map(([ts]) => [ts, 100] as const),
      "RBA:ACGB_2Y": dates.map(([ts], i) => [ts, 3.8 + i * 0.02] as const),
      "GLOBAL:YIELD_2Y_JP": dates.map(([ts]) => [ts, 0.4] as const)
    }
    const customParams = { ...RESET_TO_DEFAULT, presetId: "custom" as const, deltaLookbackDays: 15 }

    const btc: CanonicalAssetInput = {
      symbol: "BTCUSD",
      name: "Bitcoin",
      group: "CRYPTO",
      score: 0,
      verdict: "MIXED",
      drivers: [
        {
          id: "fed_liquidity",
          domain: "MACRO",
          label: "Fed Net Liquidity",
          reading: "$6.30T (+0.0B/4w)",
          impact: 0,
          weight: 15,
          reason_id: "",
          reason_en: ""
        }
      ]
    }
    const btcRes = recomputeAssetImpact(btc, seriesMap, customParams)
    expect(btcRes.drivers[0]!.recomputedFromRaw).toBe(true)
    expect(btcRes.drivers[0]!.impact).toBe(1)

    const audjpy: CanonicalAssetInput = {
      symbol: "AUDJPY",
      name: "AUD/JPY",
      group: "FX_CROSS",
      score: 0,
      verdict: "MIXED",
      drivers: [
        {
          id: "yield_diff_2y",
          domain: "MACRO",
          label: "2Y Rate Diff",
          reading: "+340 bp",
          impact: 0,
          weight: 24,
          reason_id: "",
          reason_en: ""
        }
      ]
    }
    const fxRes = recomputeAssetImpact(audjpy, seriesMap, customParams)
    expect(fxRes.drivers[0]!.recomputedFromRaw).toBe(true)
    expect(fxRes.drivers[0]!.impact).toBe(1)
  })

  test("P1 #8: watchCalcShapley guards NaN, normalizes symbol case for own-vol exclusion, and returns Kish nEff & adjR2", () => {
    const n = 45
    const yGood = Array.from({ length: n }, (_, i) => Math.sin(i * 0.3) * 0.01)
    const yNan = [...yGood]
    yNan[10] = Number.NaN
    const xRows = Array.from({ length: n }, (_, i) => [Math.sin(i * 0.3) * 0.02, Math.cos(i * 0.2) * 0.01])

    expect(computeExactShapleyFromMatrix(yNan, xRows, ["f1", "f2"], 10)).toBeNull()

    const xWithNanCol = xRows.map((row, i) => [i === 5 ? Number.NaN : row[0]!, row[1]!])
    const cleaned = computeExactShapleyFromMatrix(yGood, xWithNanCol, ["f1", "f2"], 10)
    expect(cleaned).not.toBeNull()
    expect(cleaned!.factors.map((f) => f.id)).toEqual(["f2"])
    expect(Number.isFinite(cleaned!.factors[0]!.ewmaCorr)).toBe(true)
    expect(cleaned!.nEff).toBeGreaterThan(20)
    expect(cleaned!.nEff).toBeLessThan(35)
    expect(cleaned!.adjR2).not.toBeNull()

    const dxyPts = makeWeekdaySeries(70, (i) => 100 + Math.sin(i * 0.2) * 2)
    const oilPts = makeWeekdaySeries(70, (i) => 70 + Math.cos(i * 0.15) * 3)
    const live = computeLiveExactShapleyR2(
      dxyPts,
      { dxy_daily: dxyPts, oil_cl1: oilPts },
      60,
      15,
      { symbol: " dxy " }
    )
    expect(live).not.toBeNull()
    expect(live!.excludedOwnVol).toContain("dxy_daily")
    expect(live!.factors.map((f) => f.id)).not.toContain("dxy_daily")
  })

  test("P1 #9: watchQuantStress uses strict common dates on cross-asset holidays and guards VaR on <10 obs", () => {
    const btcAll = makeWeekdaySeries(40, (i) => 50_000 * Math.pow(1.005, i))
    const esWithHoliday = btcAll.filter((_, i) => i !== 20)
    const btcSpikedHoliday = btcAll.map(([d, v], i) =>
      i === 20 ? ([d, v * 1.15] as const) : ([d, v] as const)
    )
    const hedged = computePortfolioStress(
      [
        { symbol: "ES1", weight: 1 },
        { symbol: "BTCUSD", weight: -1 }
      ],
      { "PRICE:ES1": esWithHoliday, "PRICE:BTCUSD": btcSpikedHoliday }
    )
    expect(hedged.historicalVar99Pct).not.toBeNull()
    expect(hedged.historicalVar99Pct!).toBeLessThan(2.0)

    const shortPosOnly = makeWeekdaySeries(5, (i) => 100 * Math.pow(1.01, i))
    const shortStress = computePortfolioStress([{ symbol: "ES1", weight: 1 }], {
      "PRICE:ES1": shortPosOnly
    })
    expect(shortStress.historicalVar95Pct).toBeNull()
    expect(shortStress.historicalVar99Pct).toBeNull()
    expect(shortStress.historicalEs95Pct).toBeNull()
  })

  test("P1 #10 & P2 #11-14: weekend weekday bucket, UNALIGNED tier, executionAlphaR, monthly/quarterly stepUnit, FINANCIAL_CONDITIONS allowStats, MaxPain, and -0 guards", () => {
    const satTrade = computeJournalAnalytics([
      {
        id: "sat-btc",
        assetClass: "crypto",
        symbol: "BTCUSD",
        direction: "long",
        netPnl: -500,
        rMultiple: -1.0,
        openedAt: "2026-12-05T15:00:00Z",
        closedAt: "2026-12-05T18:00:00Z"
      }
    ])
    expect(satTrade.weekdayBreakdown[0]!.trades).toBe(0)
    expect(satTrade.weekdayBreakdown[0]!.netPnl).toBe(0)

    expect(classifyWatchAlignmentTier({ alignmentStatus: "UNALIGNED" }, "ES1", "long")).toBe("OFF_SIGNAL")
    expect(classifyWatchAlignmentTier({ alignmentStatus: "MISALIGNED" }, "ES1", "long")).toBe("OFF_SIGNAL")
    expect(classifyWatchAlignmentTier({ alignmentStatus: "NON_ALIGNED" }, "ES1", "long")).toBe("OFF_SIGNAL")
    expect(classifyWatchAlignmentTier({ alignmentStatus: "ALIGNED" }, "ES1", "long")).toBe("ALIGNED")

    const attrMissingOffPlan = computeWatchSignalAttribution(
      [
        {
          symbol: "ES1",
          direction: "long",
          r: 2.0,
          pnl: 1000,
          hasOutcome: true,
          isOnPlan: true,
          watchSnapshot: { alignmentStatus: "ALIGNED", vetoActive: false }
        }
      ],
      0.5
    )
    expect(attrMissingOffPlan.alphaDecomposition.executionAlphaR).toBeNull()

    expect(detectStepUnit(["2025-01-01", "2025-02-01", "2025-03-01"], false)).toBe("months")
    expect(detectStepUnit(["2025-01-01", "2025-04-01", "2025-07-01"], false)).toBe("quarters")
    const monthlyA = makeMonthlyDates(2020, 48)
    const monthlyB = makeMonthlyDates(2020, 48)
    const ll = computeLeadLagCrossCorrelation(monthlyA, monthlyB, {
      seriesIdA: "FRED:CPIAUCSL",
      seriesIdB: "FRED:PCEPILFE"
    })
    expect(ll.stepUnit).toBe("months")

    const lowSampleFci = generateLiveVerdict({
      metricId: "FINANCIAL_CONDITIONS",
      lang: "en",
      value: 1.2,
      unit: "index",
      asOf: "2026-12-07",
      nowUtc: "2026-12-08T00:00:00Z",
      freq: "W",
      delta: null,
      deltaWindowLabel: "4w",
      zScore: 2.1,
      percentile: 95,
      nObs: 10,
      minObsWindow: 520
    })
    expect(lowSampleFci.severity).toBe("watch")

    expect(WATCH_GLOSSARY.cme_options_walls!.formula).toBe(
      "PCR = Put_OI / Call_OI · MaxPain = argmin_S [Σ Call_OI·max(0, S−K) + Σ Put_OI·max(0, K−S)]"
    )

    expect(Object.is(roundN(-0.00001, 4), -0)).toBe(false)
    expect(roundN(-0.00001, 4)).toBe(0)
    expect(roundN(Number.NaN, 4)).toBe(0)
    expect(Object.is(roundTo(-0.00001, 4), -0)).toBe(false)
    expect(roundTo(Number.POSITIVE_INFINITY, 4)).toBe(0)
  })

  test("hygiene: all I-109 shared edited/new files have zero comments, zero em-dashes, and <= 650 LOC", () => {
    const files = [
      "watchCanonicalSizing.ts",
      "watchEventScenario.ts",
      "watchDecisionRules.ts",
      "watchCalcMath.ts",
      "watchCalcPillars.ts",
      "watchCalcImpact.ts",
      "watchCalcShapley.ts",
      "watchCalcTypes.ts",
      "watchQuantMatrix.ts",
      "watchQuantShockLab.ts",
      "watchQuantStress.ts",
      "watchQuantLeadLagAlign.ts",
      "watchVerdictsAssets.ts",
      "watchGlossaryFlow.ts",
      "trading.ts",
      "tradingWatchAttribution.ts",
      "watch.ts",
      "watchI109AuditFixes.test.ts"
    ]
    const baseDir = resolve(import.meta.dir)
    const commentRe = /(^|[^:"'\\])\/\/|\/\*/
    const emDash = "\u2014"
    for (const file of files) {
      const src = readFileSync(resolve(baseDir, file), "utf8")
      const lines = src.split(/\r?\n/)
      expect(lines.length).toBeLessThanOrEqual(650)
      expect(src.includes(emDash)).toBe(false)
      for (const line of lines) {
        expect(commentRe.test(line)).toBe(false)
      }
    }
  })
})
