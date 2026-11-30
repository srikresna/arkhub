import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { Effect, Exit, Schema } from "effect"
import { computeJournalAnalytics, computeRMultiple } from "./trading.ts"
import { resolvePhiRank, toDayKey, toMonthKey } from "./gamification.ts"
import {
  CreateTradeSchema,
  CreateTradingPlanSchema,
  CreateWeeklyChallengeSchema,
  UpdatePreferencesSchema
} from "./schemas.ts"

describe("trading analytics", () => {
  it("computes R-multiple from netPnl and riskAmount", () => {
    const r = computeRMultiple({
      direction: "long",
      entryPrice: 2643.6,
      riskAmount: 250,
      netPnl: 600
    })
    assert.equal(r, 2.4)
  })

  it("computes journal summary winrate, totalR, and expectancy", () => {
    const summary = computeJournalAnalytics([
      {
        id: "t1",
        assetClass: "commodities",
        symbol: "XAUUSD",
        direction: "long",
        netPnl: 480,
        rMultiple: 2.4,
        openedAt: "2026-10-01T08:00:00.000Z",
        closedAt: "2026-10-01T10:00:00.000Z"
      },
      {
        id: "t2",
        assetClass: "indices",
        symbol: "NQ1!",
        direction: "short",
        netPnl: -200,
        rMultiple: -1.0,
        openedAt: "2026-10-02T14:00:00.000Z",
        closedAt: "2026-10-02T15:00:00.000Z"
      },
      {
        id: "t3",
        assetClass: "forex",
        symbol: "EURUSD",
        direction: "long",
        netPnl: 534,
        rMultiple: 2.67,
        openedAt: "2026-10-03T09:00:00.000Z",
        closedAt: "2026-10-03T11:30:00.000Z"
      }
    ])

    assert.equal(summary.totalTrades, 3)
    assert.equal(summary.wins, 2)
    assert.equal(summary.losses, 1)
    assert.equal(summary.totalR, 4.07)
    assert.equal(summary.netPnl, 814)
    assert.ok(summary.winrate > 66 && summary.winrate < 67)
  })
})

describe("gamification helpers", () => {
  it("resolves monotonic Phi ranks as points increase", () => {
    const low = resolvePhiRank(0)
    const mid = resolvePhiRank(600)
    const high = resolvePhiRank(5000)
    assert.ok(low.rank.level <= mid.rank.level)
    assert.ok(mid.rank.level <= high.rank.level)
  })

  it("formats day and month keys deterministically", () => {
    const d = new Date("2026-11-30T12:00:00.000Z")
    assert.equal(toDayKey(d), "2026-11-30")
    assert.equal(toMonthKey(d), "2026-11")
  })
})

describe("Effect schemas", () => {
  it("accepts valid trade and trading plan payloads", () => {
    const tradeExit = Effect.runSyncExit(
      Schema.decodeUnknown(CreateTradeSchema)({
        assetClass: "commodities",
        symbol: "XAUUSD",
        direction: "long",
        rMultiple: 2.4,
        metadata: { market: "futures", bias: "bullish" }
      })
    )
    assert.equal(Exit.isSuccess(tradeExit), true)

    const planExit = Effect.runSyncExit(
      Schema.decodeUnknown(CreateTradingPlanSchema)({
        periodType: "daily",
        assetClass: "indices",
        symbol: "NQ1!",
        bias: "bullish",
        narrative: "Sweep Q2 low then expand into Q3/Q4 target."
      })
    )
    assert.equal(Exit.isSuccess(planExit), true)
  })

  it("rejects invalid preference and challenge payloads", () => {
    const badPref = Effect.runSyncExit(
      Schema.decodeUnknown(UpdatePreferencesSchema)({
        locale: "fr"
      })
    )
    assert.equal(Exit.isFailure(badPref), true)

    const badChallenge = Effect.runSyncExit(
      Schema.decodeUnknown(CreateWeeklyChallengeSchema)({
        titleId: "ab",
        descriptionId: "short",
        ruleType: "no_off_plan_week",
        target: 5,
        difficulty: "standard",
        rewardPoints: 100
      })
    )
    assert.equal(Exit.isFailure(badChallenge), true)
  })

  it("enforces Daily Plan adherence invariants in TradeMetadataSchema", () => {
    const alignedWithoutPlan = Effect.runSyncExit(
      Schema.decodeUnknown(CreateTradeSchema)({
        assetClass: "indices",
        symbol: "NQ1!",
        direction: "long",
        metadata: { market: "futures", planAdherence: "aligned" }
      })
    )
    assert.equal(Exit.isFailure(alignedWithoutPlan), true)

    const offPlanWithoutPlan = Effect.runSyncExit(
      Schema.decodeUnknown(CreateTradeSchema)({
        assetClass: "indices",
        symbol: "NQ1!",
        direction: "short",
        metadata: { market: "futures", planAdherence: "off_plan" }
      })
    )
    assert.equal(Exit.isFailure(offPlanWithoutPlan), true)

    const noPlanWithLinkedPlan = Effect.runSyncExit(
      Schema.decodeUnknown(CreateTradeSchema)({
        assetClass: "indices",
        symbol: "NQ1!",
        direction: "long",
        metadata: {
          market: "futures",
          dailyPlanId: "plan-123",
          planAdherence: "no_plan"
        }
      })
    )
    assert.equal(Exit.isFailure(noPlanWithLinkedPlan), true)

    const validNoPlan = Effect.runSyncExit(
      Schema.decodeUnknown(CreateTradeSchema)({
        assetClass: "indices",
        symbol: "NQ1!",
        direction: "long",
        metadata: { market: "futures", planAdherence: "no_plan" }
      })
    )
    assert.equal(Exit.isSuccess(validNoPlan), true)

    const validAlignedWithPlan = Effect.runSyncExit(
      Schema.decodeUnknown(CreateTradeSchema)({
        assetClass: "indices",
        symbol: "NQ1!",
        direction: "long",
        metadata: {
          market: "futures",
          dailyPlanId: "plan-123",
          planAdherence: "aligned"
        }
      })
    )
    assert.equal(Exit.isSuccess(validAlignedWithPlan), true)
  })
})
