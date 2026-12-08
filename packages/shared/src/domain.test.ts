import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { Effect, Exit, Schema } from "effect"
import { computeJournalAnalytics, computeRMultiple } from "./trading.ts"
import { resolvePhiRank, toDayKey, toMonthKey } from "./gamification.ts"
import {
  CreatePeriodReviewSchema,
  CreatePlaybookSchema,
  CreateTradeSchema,
  CreateTradingPlanSchema,
  CreateWeeklyChallengeSchema,
  DEFAULT_REMINDER_PREFERENCES,
  PUBLIC_HANDLE_RE,
  PlanChartItemSchema,
  RESERVED_PUBLIC_HANDLES,
  ReminderPreferencesSchema,
  SAFE_CHART_URL_RE,
  TradeChartInputSchema,
  UpdatePreferencesSchema,
  UpdateTraderProfileSchema,
  resolveDefaultTradeMarket,
  resolveReminderPrefs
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

  it("accepts widened TradeMarket values in TradeMetadataSchema and resolves assetClass defaults", () => {
    for (const market of ["futures", "forex", "crypto", "commodities", "indices"] as const) {
      const ok = Effect.runSyncExit(
        Schema.decodeUnknown(CreateTradeSchema)({
          assetClass: market === "futures" ? "commodities" : market,
          symbol: market === "forex" ? "USDJPY" : market === "crypto" ? "BTCUSD" : "XAUUSD",
          direction: "long",
          metadata: { market }
        })
      )
      assert.equal(Exit.isSuccess(ok), true)
    }

    const bad = Effect.runSyncExit(
      Schema.decodeUnknown(CreateTradeSchema)({
        assetClass: "forex",
        symbol: "EURUSD",
        direction: "long",
        metadata: { market: "options" }
      })
    )
    assert.equal(Exit.isFailure(bad), true)

    assert.equal(resolveDefaultTradeMarket("forex"), "forex")
    assert.equal(resolveDefaultTradeMarket("crypto"), "crypto")
    assert.equal(resolveDefaultTradeMarket("commodities"), "commodities")
    assert.equal(resolveDefaultTradeMarket("indices"), "indices")
    assert.equal(resolveDefaultTradeMarket("unknown"), "futures")
  })

  it("validates trader profile, playbook, period review, and reminder schemas", () => {
    const profileOk = Effect.runSyncExit(
      Schema.decodeUnknown(UpdateTraderProfileSchema)({
        publicProfileOptIn: true,
        publicHandle: "srikresna",
        tradingStyle: "intraday",
        primarySymbols: ["NQ1!", "ES1!"],
        favoriteSession: "ny_am",
        timezone: "Asia/Jakarta",
        tradingRules: [{ id: "r1", text: "Max 2 trades per day", category: "risk" }]
      })
    )
    assert.equal(Exit.isSuccess(profileOk), true)

    const playbookOk = Effect.runSyncExit(
      Schema.decodeUnknown(CreatePlaybookSchema)({
        name: "Q2 Sweep + M5 CISD",
        assetClass: "indices",
        entryCriteria: "Wait for London Low sweep followed by M5 CISD.",
        checklistItems: ["HTF bias aligned", "No red news in 15m"]
      })
    )
    assert.equal(Exit.isSuccess(playbookOk), true)

    const reviewOk = Effect.runSyncExit(
      Schema.decodeUnknown(CreatePeriodReviewSchema)({
        periodType: "weekly",
        periodKey: "2026-W49",
        biggestLesson: "Patience during Q2 manipulation saved 2R.",
        submittedToMentor: true
      })
    )
    assert.equal(Exit.isSuccess(reviewOk), true)

    const reminderOk = Effect.runSyncExit(
      Schema.decodeUnknown(ReminderPreferencesSchema)(DEFAULT_REMINDER_PREFERENCES)
    )
    assert.equal(Exit.isSuccess(reminderOk), true)

    const badReminderHour = Effect.runSyncExit(
      Schema.decodeUnknown(ReminderPreferencesSchema)({
        ...DEFAULT_REMINDER_PREFERENCES,
        dailyCheckInHourWib: 25
      })
    )
    assert.equal(Exit.isFailure(badReminderHour), true)
  })

  it("rejects unsafe chart URLs and path traversal in chart schemas", () => {
    const safeUrl = "/media/charts/abc123_chart.webp"
    assert.equal(SAFE_CHART_URL_RE.test(safeUrl), true)

    const validPlanChart = Effect.runSyncExit(
      Schema.decodeUnknown(PlanChartItemSchema)({
        imageUrl: safeUrl,
        thumbUrl: "/media/charts/abc123_thumb.webp",
        timeframe: "M15"
      })
    )
    assert.equal(Exit.isSuccess(validPlanChart), true)

    const unsafeUrls = [
      "javascript:alert(1)",
      "data:image/svg+xml,<svg onload=alert(1)>",
      "https://evil.example/tracker.png",
      "/media/charts/../../etc/passwd",
      "//evil.example/a.webp"
    ]
    for (const bad of unsafeUrls) {
      assert.equal(SAFE_CHART_URL_RE.test(bad), false)
      const planRes = Effect.runSyncExit(
        Schema.decodeUnknown(PlanChartItemSchema)({ imageUrl: bad })
      )
      assert.equal(Exit.isFailure(planRes), true)

      const tradeRes = Effect.runSyncExit(
        Schema.decodeUnknown(TradeChartInputSchema)({
          timeframe: "M15",
          phase: "htf",
          imageUrl: bad,
          thumbUrl: safeUrl
        })
      )
      assert.equal(Exit.isFailure(tradeRes), true)
    }
  })

  it("enforces public handle format, reserved handles, and reminder defaults", () => {
    assert.equal(PUBLIC_HANDLE_RE.test("srikresna_01"), true)
    assert.equal(PUBLIC_HANDLE_RE.test("ab"), false)
    assert.equal(PUBLIC_HANDLE_RE.test("BadHandle"), false)
    assert.equal(PUBLIC_HANDLE_RE.test("has space"), false)
    assert.equal(RESERVED_PUBLIC_HANDLES.has("admin"), true)
    assert.equal(RESERVED_PUBLIC_HANDLES.has("me"), true)

    const defaults = resolveReminderPrefs(null)
    assert.deepEqual(defaults, DEFAULT_REMINDER_PREFERENCES)

    const partial = resolveReminderPrefs({
      killzone30m: false,
      channels: { telegram: true }
    })
    assert.equal(partial.killzone30m, false)
    assert.equal(partial.redNews30m, DEFAULT_REMINDER_PREFERENCES.redNews30m)
    assert.equal(partial.channels.telegram, true)
    assert.equal(partial.channels.inApp, DEFAULT_REMINDER_PREFERENCES.channels.inApp)
    assert.equal(partial.channels.discord, DEFAULT_REMINDER_PREFERENCES.channels.discord)
  })
})
