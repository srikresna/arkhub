import { describe, expect, test } from "bun:test"
import { computeUserGamification, evaluateWeeklyChallenge } from "./gamification"
import type { GamificationChartQuestInput } from "./chartQuest"

function mkAttempt(
  overrides: Partial<GamificationChartQuestInput> = {}
): GamificationChartQuestInput {
  return {
    id: crypto.randomUUID(),
    scenarioId: crypto.randomUUID(),
    scenarioKind: "daily",
    activeDateKey: "2026-12-14",
    effectiveAt: "2026-12-14T10:00:00Z",
    processScore: 50,
    calibrationScore: 25,
    outcomeScore: 25,
    simulatedR: 2.5,
    outcome: "tp",
    brierScore: 0.04,
    timeframesCount: 3,
    ...overrides
  }
}

function baseUserInput(
  chartQuestAttempts?: GamificationChartQuestInput[],
  now: Date = new Date("2026-12-14T12:00:00Z")
) {
  return {
    hasDiscord: false,
    hasTelegram: false,
    readResourceIds: [] as string[],
    trades: [],
    reviews: [],
    plans: [],
    ...(chartQuestAttempts !== undefined ? { chartQuestAttempts } : {}),
    now
  }
}

describe("gamification chart quest integration", () => {
  test("enforces 2 verified quests per UTC day cap and keeps main dailyStreak separate", () => {
    const attempts = [
      mkAttempt({
        effectiveAt: "2026-12-14T08:00:00Z",
        processScore: 50,
        calibrationScore: 25,
        outcomeScore: 25,
        outcome: "tp",
        simulatedR: 2.5
      }),
      mkAttempt({
        effectiveAt: "2026-12-14T09:00:00Z",
        scenarioKind: "campaign",
        activeDateKey: null,
        processScore: 40,
        calibrationScore: 20,
        outcomeScore: 0,
        outcome: "sl",
        simulatedR: -1
      }),
      mkAttempt({
        effectiveAt: "2026-12-14T10:00:00Z",
        scenarioKind: "campaign",
        activeDateKey: null,
        processScore: 20,
        calibrationScore: 10,
        outcomeScore: 0,
        outcome: "sl",
        simulatedR: -1
      })
    ]

    const result = computeUserGamification(
      baseUserInput(attempts, new Date("2026-12-14T12:00:00Z"))
    )

    expect(result.dailyStreak.current).toBe(0)
    expect(result.dailyStreak.longest).toBe(0)
    expect(result.dailyStreak.activeToday).toBe(false)
    expect(result.questStats.totalCompleted).toBe(3)
    expect(result.questStats.questStreak).toBe(1)
    expect(result.questStats.longestQuestStreak).toBe(1)
    expect(result.questStats.streakFreezesAvailable).toBe(0)
    expect(result.questStats.todayDailyQuestDone).toBe(true)

    const dailyQuestSlot = result.dailyQuests.find((q) => q.id === "daily_chart_quest")
    expect(dailyQuestSlot).toBeDefined()
    expect(dailyQuestSlot?.scope).toBe("daily")
    expect(dailyQuestSlot?.rewardPoints).toBe(25)
    expect(dailyQuestSlot?.target).toBe(1)
    expect(dailyQuestSlot?.progress).toBe(1)
    expect(dailyQuestSlot?.completed).toBe(true)
    expect(dailyQuestSlot?.actionPath).toBe("/app/quest")
    expect(dailyQuestSlot?.titleId).toBe("Selesaikan Blind MTF Quest Hari Ini")
    expect(dailyQuestSlot?.titleEn).toBe("Complete Today's Blind MTF Quest")

    expect(result.phiPoints).toBe(60 + 36 + 25)
    expect(result.monthlyPhiPoints).toBe(60 + 36 + 25)
  })

  test("excludes prior-month quest ΦP from monthlyPhiPoints and handles omitted chartQuestAttempts", () => {
    const emptyResult = computeUserGamification(
      baseUserInput(undefined, new Date("2026-12-14T12:00:00Z"))
    )
    expect(emptyResult.phiPoints).toBe(0)
    expect(emptyResult.monthlyPhiPoints).toBe(0)
    expect(emptyResult.questStats).toEqual({
      totalCompleted: 0,
      questStreak: 0,
      longestQuestStreak: 0,
      streakFreezesAvailable: 0,
      rolling20Brier: null,
      avgProcessScore: null,
      todayDailyQuestDone: false
    })
    const emptySlot = emptyResult.dailyQuests.find((q) => q.id === "daily_chart_quest")
    expect(emptySlot?.completed).toBe(false)
    expect(emptySlot?.progress).toBe(0)

    const crossMonth = computeUserGamification(
      baseUserInput(
        [
          mkAttempt({
            scenarioKind: "campaign",
            activeDateKey: null,
            effectiveAt: "2026-11-28T10:00:00Z",
            processScore: 50,
            calibrationScore: 25,
            outcomeScore: 25,
            outcome: "tp",
            simulatedR: 2.5
          }),
          mkAttempt({
            scenarioKind: "campaign",
            activeDateKey: null,
            effectiveAt: "2026-12-10T10:00:00Z",
            processScore: 40,
            calibrationScore: 20,
            outcomeScore: 0,
            outcome: "sl",
            simulatedR: -1
          })
        ],
        new Date("2026-12-14T12:00:00Z")
      )
    )
    expect(crossMonth.phiPoints).toBe(60 + 36)
    expect(crossMonth.monthlyPhiPoints).toBe(36)
  })

  test("skips UTC weekends and deterministically earns and auto-consumes 1 streak freeze after 5 weekdays", () => {
    const days = [
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-15"
    ]
    const attempts = days.map((d) =>
      mkAttempt({ activeDateKey: d, effectiveAt: `${d}T09:00:00Z` })
    )

    const afterConsume = computeUserGamification(
      baseUserInput(attempts, new Date("2026-12-15T12:00:00Z"))
    )
    expect(afterConsume.dailyStreak.current).toBe(0)
    expect(afterConsume.questStats.questStreak).toBe(6)
    expect(afterConsume.questStats.longestQuestStreak).toBe(6)
    expect(afterConsume.questStats.streakFreezesAvailable).toBe(0)

    const beforeMissEnds = computeUserGamification(
      baseUserInput(attempts.slice(0, 5), new Date("2026-12-14T12:00:00Z"))
    )
    expect(beforeMissEnds.questStats.questStreak).toBe(5)
    expect(beforeMissEnds.questStats.streakFreezesAvailable).toBe(1)
    expect(beforeMissEnds.questStats.todayDailyQuestDone).toBe(false)

    const afterTwoMisses = computeUserGamification(
      baseUserInput(attempts.slice(0, 5), new Date("2026-12-16T12:00:00Z"))
    )
    expect(afterTwoMisses.questStats.questStreak).toBe(0)
    expect(afterTwoMisses.questStats.longestQuestStreak).toBe(5)
    expect(afterTwoMisses.questStats.streakFreezesAvailable).toBe(0)

    const fifteenWeekdays = [
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11"
    ]
    const cappedFreezes = computeUserGamification(
      baseUserInput(
        fifteenWeekdays.map((d) =>
          mkAttempt({ activeDateKey: d, effectiveAt: `${d}T09:00:00Z` })
        ),
        new Date("2026-12-11T15:00:00Z")
      )
    )
    expect(cappedFreezes.questStats.questStreak).toBe(15)
    expect(cappedFreezes.questStats.streakFreezesAvailable).toBe(2)

    const lateAndCampaign = computeUserGamification(
      baseUserInput(
        [
          mkAttempt({
            scenarioKind: "daily",
            activeDateKey: "2026-12-10",
            effectiveAt: "2026-12-14T10:00:00Z"
          }),
          mkAttempt({
            scenarioKind: "campaign",
            activeDateKey: null,
            effectiveAt: "2026-12-14T11:00:00Z"
          })
        ],
        new Date("2026-12-14T12:00:00Z")
      )
    )
    expect(lateAndCampaign.questStats.questStreak).toBe(0)
    expect(lateAndCampaign.questStats.todayDailyQuestDone).toBe(false)
  })

  test("unlocks calibrated_mind monotonically from rolling-20 Brier <= 0.20 without revoking", () => {
    const good25 = Array.from({ length: 25 }, (_, i) =>
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(),
        brierScore: 0.1
      })
    )
    const bad5 = Array.from({ length: 5 }, (_, i) =>
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: new Date(Date.UTC(2026, 10, 26 + i)).toISOString(),
        brierScore: 0.9
      })
    )
    const unfilled = mkAttempt({
      scenarioKind: "campaign",
      activeDateKey: null,
      effectiveAt: new Date(Date.UTC(2026, 11, 1)).toISOString(),
      outcome: "unfilled",
      brierScore: null
    })

    const result = computeUserGamification(
      baseUserInput([...bad5, unfilled, ...good25], new Date("2026-12-02T12:00:00Z"))
    )
    const badge = result.badges.find((b) => b.id === "calibrated_mind")
    expect(badge).toBeDefined()
    expect(badge?.category).toBe("sniper")
    expect(badge?.icon).toBe("target")
    expect(badge?.tiers.map((t) => t.target)).toEqual([5, 15, 35, 75, 150])
    expect(badge?.unlocked).toBe(true)
    expect(badge?.currentTier).toBe(1)
    expect(badge?.metricValue).toBe(8)
    expect(result.questStats.rolling20Brier).toBe(0.3)

    const exactBoundary24 = Array.from({ length: 24 }, (_, i) =>
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(),
        brierScore: 0.2
      })
    )
    const boundaryResult = computeUserGamification(
      baseUserInput(exactBoundary24, new Date("2026-12-02T12:00:00Z"))
    )
    const boundaryBadge = boundaryResult.badges.find((b) => b.id === "calibrated_mind")
    expect(boundaryBadge?.unlocked).toBe(true)
    expect(boundaryBadge?.metricValue).toBe(5)
    expect(boundaryResult.questStats.rolling20Brier).toBe(0.2)
  })

  test("counts blind_tape_reader and patience_sentinel badges and computes avgProcessScore", () => {
    const attempts: GamificationChartQuestInput[] = [
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: "2026-12-01T10:00:00Z",
        timeframesCount: 3,
        outcome: "no_trade_good",
        processScore: 50,
        brierScore: 0.04
      }),
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: "2026-12-02T10:00:00Z",
        timeframesCount: 3,
        outcome: "no_trade_good",
        processScore: 40,
        brierScore: 0.06
      }),
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: "2026-12-03T10:00:00Z",
        timeframesCount: 3,
        outcome: "no_trade_good",
        processScore: 45,
        brierScore: 0.1
      }),
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: "2026-12-04T10:00:00Z",
        timeframesCount: 3,
        outcome: "no_trade_missed",
        processScore: 35,
        brierScore: 0.4
      }),
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: "2026-12-05T10:00:00Z",
        timeframesCount: 3,
        outcome: "tp",
        processScore: 50,
        brierScore: 0.04
      }),
      mkAttempt({
        scenarioKind: "campaign",
        activeDateKey: null,
        effectiveAt: "2026-12-06T10:00:00Z",
        timeframesCount: 2,
        outcome: "sl",
        processScore: 20,
        brierScore: 0.56
      })
    ]

    const result = computeUserGamification(
      baseUserInput(attempts, new Date("2026-12-14T12:00:00Z"))
    )

    const tapeBadge = result.badges.find((b) => b.id === "blind_tape_reader")
    expect(tapeBadge).toBeDefined()
    expect(tapeBadge?.category).toBe("process")
    expect(tapeBadge?.icon).toBe("eye")
    expect(tapeBadge?.tiers.map((t) => t.target)).toEqual([5, 20, 50, 120, 250])
    expect(tapeBadge?.metricValue).toBe(5)
    expect(tapeBadge?.unlocked).toBe(true)
    expect(tapeBadge?.currentTier).toBe(1)

    const patienceBadge = result.badges.find((b) => b.id === "patience_sentinel")
    expect(patienceBadge).toBeDefined()
    expect(patienceBadge?.category).toBe("plan")
    expect(patienceBadge?.icon).toBe("pause")
    expect(patienceBadge?.tiers.map((t) => t.target)).toEqual([3, 10, 25, 60, 120])
    expect(patienceBadge?.metricValue).toBe(3)
    expect(patienceBadge?.unlocked).toBe(true)
    expect(patienceBadge?.currentTier).toBe(1)

    expect(result.questStats.avgProcessScore).toBe(40)
    expect(result.questStats.rolling20Brier).toBe(0.2)
  })

  test("evaluates chart_quest_week weekly challenge for attempts with processScore + calibrationScore >= 53", () => {
    const evaluation = evaluateWeeklyChallenge(
      "chart_quest_week",
      2,
      "2026-12-14",
      [],
      [],
      [
        mkAttempt({
          effectiveAt: "2026-12-14T10:00:00Z",
          processScore: 45,
          calibrationScore: 25
        }),
        mkAttempt({
          effectiveAt: "2026-12-15T10:00:00Z",
          processScore: 35,
          calibrationScore: 18
        }),
        mkAttempt({
          effectiveAt: "2026-12-16T10:00:00Z",
          processScore: 34,
          calibrationScore: 18
        }),
        mkAttempt({
          effectiveAt: "2026-12-07T10:00:00Z",
          processScore: 50,
          calibrationScore: 25
        })
      ]
    )

    expect(evaluation.progress).toBe(2)
    expect(evaluation.target).toBe(2)
    expect(evaluation.completed).toBe(true)
    expect(evaluation.disqualified).toBe(false)

    const partial = evaluateWeeklyChallenge("chart_quest_week", 4, "2026-12-14", [], [])
    expect(partial.progress).toBe(0)
    expect(partial.completed).toBe(false)
    expect(partial.disqualified).toBe(false)
  })
})
