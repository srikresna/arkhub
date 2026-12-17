import { describe, expect, test } from "bun:test"
import {
  computeCalibrationBins,
  computeQuestSingleAttemptPhi,
  evaluateQuestAttempt,
  validateSniperTicket,
  type QuestBlindPayload,
  type QuestSealedPayload
} from "./chartQuest"

const baseBlind: QuestBlindPayload = {
  htfTf: "4H",
  mtfTf: "1H",
  ltfTf: "15m",
  htfBars: [],
  mtfBars: [],
  ltfBars: [{ t: 1000, o: 99.5, h: 100.2, l: 99.4, c: 100.0, v: 100 }],
  cutoffSyntheticTs: 1000,
  sessionLabel: "Wednesday · NY AM",
  atrLtfRebased: 1.0,
  spreadBps: 2
}

const baseSealed: QuestSealedPayload = {
  symbol: "XAUUSD",
  assetClass: "commodities",
  realCutoffTs: 1700000000,
  scaleFactor: 0.05,
  optimalRegime: "directional_long",
  regimeTag: "Trend Continuation",
  futureLtfBars: [],
  future1mBars: [
    { t: 1060, o: 100.0, h: 102.5, l: 98.5, c: 101.0, v: 50 }
  ]
}

describe("chartQuest engine", () => {
  test("rejects micro-stop below 0.15 ATR, distant limit above 2.0 ATR, and invalid confidencePct", () => {
    const microSl = validateSniperTicket(
      {
        action: "long",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 99.9,
        tpPriceRebased: 101,
        confidencePct: 70,
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind
    )
    expect(microSl.ok).toBe(false)

    const farLimit = validateSniperTicket(
      {
        action: "long",
        orderType: "limit",
        entryPriceRebased: 97.5,
        slPriceRebased: 96.5,
        tpPriceRebased: 100,
        confidencePct: 70,
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind
    )
    expect(farLimit.ok).toBe(false)

    const lowConf = validateSniperTicket(
      {
        action: "no_trade",
        confidencePct: 45,
        timeframesViewed: ["htf"]
      },
      baseBlind
    )
    expect(lowConf.ok).toBe(false)

    const nonStepConf = validateSniperTicket(
      {
        action: "no_trade",
        confidencePct: 73,
        timeframesViewed: ["htf"]
      },
      baseBlind
    )
    expect(nonStepConf.ok).toBe(false)

    const floatConf = validateSniperTicket(
      {
        action: "no_trade",
        confidencePct: 70.5,
        timeframesViewed: ["htf"]
      },
      baseBlind
    )
    expect(floatConf.ok).toBe(false)

    const badShortLevels = validateSniperTicket(
      {
        action: "short",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 99.0,
        tpPriceRebased: 102.0,
        confidencePct: 70,
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind
    )
    expect(badShortLevels.ok).toBe(false)

    const validLong = validateSniperTicket(
      {
        action: "long",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 99.0,
        tpPriceRebased: 102.0,
        confidencePct: 75,
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind
    )
    expect(validLong).toEqual({ ok: true, plannedRr: 2 })
  })

  test("resolves same-1m-bar SL and TP collision conservatively to SL first with directional spread applied", () => {
    const longCollision = evaluateQuestAttempt(
      {
        action: "long",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 99.0,
        tpPriceRebased: 102.0,
        confidencePct: 80,
        playbookTag: "BOS / Retest",
        invalidationNote: "Close below LTF HL",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind,
      baseSealed
    )
    expect(longCollision.outcome).toBe("sl")
    expect(longCollision.simulatedR).toBe(-1)
    expect(longCollision.brierScore).toBeCloseTo(0.64, 4)
    expect(longCollision.processScore).toBe(50)
    expect(longCollision.outcomeScore).toBe(0)
    expect(longCollision.fillBarTs).toBe(1060)
    expect(longCollision.exitBarTs).toBe(1060)
    expect(longCollision.questPhiPoints).toBe(computeQuestSingleAttemptPhi(longCollision))

    const shortCollision = evaluateQuestAttempt(
      {
        action: "short",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 101.0,
        tpPriceRebased: 98.0,
        confidencePct: 75,
        playbookTag: "Liquidity Sweep",
        invalidationNote: "Break above swing high",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      { ...baseBlind, spreadBps: 20 },
      {
        ...baseSealed,
        optimalRegime: "directional_short",
        future1mBars: [
          { t: 1060, o: 100.0, h: 100.92, l: 97.5, c: 98.0, v: 80 }
        ]
      }
    )
    expect(shortCollision.outcome).toBe("sl")
    expect(shortCollision.simulatedR).toBe(-1)
    expect(shortCollision.fillPriceRebased).toBeCloseTo(99.9, 6)
    expect(shortCollision.exitPriceRebased).toBe(101.0)
  })

  test("applies adverse spread on long SL boundary without false TP", () => {
    const res = evaluateQuestAttempt(
      {
        action: "long",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 99.0,
        tpPriceRebased: 102.0,
        confidencePct: 70,
        playbookTag: "BOS",
        invalidationNote: "HL break",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      { ...baseBlind, spreadBps: 20 },
      {
        ...baseSealed,
        future1mBars: [
          { t: 1060, o: 100.0, h: 102.05, l: 99.08, c: 101.5, v: 40 }
        ]
      }
    )
    expect(res.outcome).toBe("sl")
    expect(res.simulatedR).toBe(-1)
  })

  test("grades unfilled limit order with neutral calibration 10 and null Brier", () => {
    const res = evaluateQuestAttempt(
      {
        action: "long",
        orderType: "limit",
        entryPriceRebased: 98.2,
        slPriceRebased: 97.2,
        tpPriceRebased: 100.5,
        confidencePct: 75,
        playbookTag: "Pullback",
        invalidationNote: "Sweep low",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind,
      baseSealed
    )
    expect(res.outcome).toBe("unfilled")
    expect(res.brierScore).toBeNull()
    expect(res.calibrationScore).toBe(10)
    expect(res.outcomeScore).toBe(0)
    expect(res.simulatedR).toBe(0)
    expect(res.maeR).toBe(0)
    expect(res.mfeR).toBe(0)
    expect(res.fillBarTs).toBeNull()
    expect(res.exitBarTs).toBeNull()
    expect(res.questPhiPoints).toBe(computeQuestSingleAttemptPhi(res))
  })

  test("fills limit orders and tracks TP hit and capped 60 Phi points", () => {
    const longLimitTp = evaluateQuestAttempt(
      {
        action: "long",
        orderType: "limit",
        entryPriceRebased: 99.0,
        slPriceRebased: 98.0,
        tpPriceRebased: 101.5,
        confidencePct: 95,
        playbookTag: "Retest",
        invalidationNote: "Below demand",
        timeframesViewed: ["HTF", "MTF", "LTF"]
      },
      baseBlind,
      {
        ...baseSealed,
        future1mBars: [
          { t: 1060, o: 100.0, h: 100.2, l: 99.5, c: 99.6, v: 20 },
          { t: 1120, o: 99.6, h: 99.8, l: 98.9, c: 99.7, v: 30 },
          { t: 1180, o: 99.7, h: 101.6, l: 99.5, c: 101.4, v: 40 }
        ]
      }
    )
    expect(longLimitTp.outcome).toBe("tp")
    expect(longLimitTp.fillBarTs).toBe(1120)
    expect(longLimitTp.exitBarTs).toBe(1180)
    expect(longLimitTp.fillPriceRebased).toBeCloseTo(99.01, 6)
    expect(longLimitTp.simulatedR).toBe(2.5)
    expect(longLimitTp.outcomeScore).toBe(25)
    expect(longLimitTp.calibrationScore).toBe(25)
    expect(longLimitTp.processScore).toBe(50)
    expect(longLimitTp.compositeScore).toBe(100)
    expect(longLimitTp.questPhiPoints).toBe(60)
  })

  test("rewards NO-TRADE on no_trade_trap regime and zero execution bonus on no_trade_missed", () => {
    const trapRes = evaluateQuestAttempt(
      {
        action: "no_trade",
        confidencePct: 85,
        playbookTag: "Range / Chop Trap",
        invalidationNote: "Clean range breakout",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind,
      { ...baseSealed, optimalRegime: "no_trade_trap" }
    )
    expect(trapRes.outcome).toBe("no_trade_good")
    expect(trapRes.outcomeScore).toBe(22)
    expect(trapRes.questPhiPoints).toBe(57)

    const missedRes = evaluateQuestAttempt(
      {
        action: "no_trade",
        confidencePct: 70,
        playbookTag: "Event Risk Pass",
        invalidationNote: "Post-event trend",
        timeframesViewed: ["htf", "mtf", "ltf"]
      },
      baseBlind,
      baseSealed
    )
    expect(missedRes.outcome).toBe("no_trade_missed")
    expect(missedRes.outcomeScore).toBe(8)
    expect(missedRes.questPhiPoints).toBe(Math.round((missedRes.processScore + missedRes.calibrationScore) * 0.6))
  })

  test("handles expired outcomes with positive/negative R clamping, MAE/MFE tracking, and calibration bins", () => {
    const positiveExpired = evaluateQuestAttempt(
      {
        action: "long",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 99.0,
        tpPriceRebased: 102.0,
        confidencePct: 70,
        playbookTag: "Trend",
        invalidationNote: "Break HL",
        timeframesViewed: ["htf", "mtf"]
      },
      baseBlind,
      {
        ...baseSealed,
        future1mBars: [
          { t: 1060, o: 100.0, h: 100.8, l: 99.51, c: 100.5, v: 20 },
          { t: 1120, o: 100.5, h: 101.21, l: 100.1, c: 101.01, v: 30 }
        ]
      }
    )
    expect(positiveExpired.outcome).toBe("expired")
    expect(positiveExpired.simulatedR).toBeCloseTo(1.0, 4)
    expect(positiveExpired.maeR).toBeCloseTo(0.51, 4)
    expect(positiveExpired.mfeR).toBeCloseTo(1.19, 4)
    expect(positiveExpired.brierScore).toBeCloseTo(0.09, 4)
    expect(positiveExpired.processScore).toBe(40)
    expect(positiveExpired.questPhiPoints).toBe(computeQuestSingleAttemptPhi(positiveExpired))

    const negativeClampedExpired = evaluateQuestAttempt(
      {
        action: "short",
        orderType: "market",
        entryPriceRebased: 100,
        slPriceRebased: 101.0,
        tpPriceRebased: 98.0,
        confidencePct: 60,
        timeframesViewed: ["ltf"]
      },
      baseBlind,
      {
        ...baseSealed,
        future1mBars: [
          { t: 1060, o: 100.0, h: 100.5, l: 99.6, c: 101.2, v: 25 }
        ]
      }
    )
    expect(negativeClampedExpired.outcome).toBe("expired")
    expect(negativeClampedExpired.simulatedR).toBe(-1)
    expect(negativeClampedExpired.brierScore).toBeCloseTo(0.36, 4)
    expect(negativeClampedExpired.questPhiPoints).toBe(
      Math.round((negativeClampedExpired.processScore + negativeClampedExpired.calibrationScore) * 0.6)
    )

    const bins = computeCalibrationBins([
      { confidencePct: 55, brierScore: 0.3025, hit: false },
      { confidencePct: 60, brierScore: 0.16, hit: true },
      { confidencePct: 70, brierScore: 0.09, hit: true },
      { confidencePct: 75, brierScore: null, hit: null },
      { confidencePct: 85, brierScore: 0.0225, hit: true }
    ])
    expect(bins).toHaveLength(3)
    expect(bins[0]).toEqual({
      label: "50-60",
      minPct: 50,
      maxPct: 60,
      count: 2,
      avgPredictedPct: 57.5,
      realizedHitPct: 50
    })
    expect(bins[1]).toEqual({
      label: "65-75",
      minPct: 65,
      maxPct: 75,
      count: 1,
      avgPredictedPct: 70,
      realizedHitPct: 100
    })
    expect(bins[2]).toEqual({
      label: "80-95",
      minPct: 80,
      maxPct: 95,
      count: 1,
      avgPredictedPct: 85,
      realizedHitPct: 100
    })

    const emptyBins = computeCalibrationBins([
      { confidencePct: 80, brierScore: null, hit: null }
    ])
    expect(emptyBins[2]).toEqual({
      label: "80-95",
      minPct: 80,
      maxPct: 95,
      count: 0,
      avgPredictedPct: null,
      realizedHitPct: null
    })
  })
})
