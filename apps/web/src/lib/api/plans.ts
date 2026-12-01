import type {
  AssetClass,
  GamificationQuestResult,
  GamificationSummary,
  PlanBias,
  PlanChartItem,
  PlanPeriodType,
  PlanReviewOutcome,
  WeeklyChallengeDifficulty,
  WeeklyChallengeEvaluation,
  WeeklyChallengeRuleType
} from "@phark/shared"
import { request } from "./http"
import type {
  CommunityConsensusItem,
  CommunityPlanItem,
  LeaderboardCategory,
  LeaderboardEntry,
  MemberProfileResponse,
  TradingPlanRecord,
  TradingPlanRevisionRecord,
  WeeklyChallengeRecord
} from "./types"

export const plansApi = {
  mine: (params?: { periodType?: PlanPeriodType; periodKey?: string; symbol?: string }) => {
    const qs = new URLSearchParams()
    if (params?.periodType) qs.set("periodType", params.periodType)
    if (params?.periodKey) qs.set("periodKey", params.periodKey)
    if (params?.symbol) qs.set("symbol", params.symbol)
    const suffix = qs.toString() ? `?${qs.toString()}` : ""
    return request<{
      currentPeriods: { daily: string; weekly: string; monthly: string }
      plans: TradingPlanRecord[]
      parentOptions: {
        id: string
        periodType: PlanPeriodType
        periodKey: string
        symbol: string
        bias: PlanBias
      }[]
    }>(`/api/plans/mine${suffix}`)
  },
  activeDaily: (symbol?: string) => {
    const suffix = symbol ? `?symbol=${encodeURIComponent(symbol)}` : ""
    return request<{
      todayKey: string
      matched: {
        id: string
        periodKey: string
        symbol: string
        assetClass: AssetClass
        bias: PlanBias
        version: number
        reviewOutcome: PlanReviewOutcome
        narrative: string
        keyLevels: string | null
        invalidation: string | null
        executionTrigger: string | null
      } | null
      recentDailyPlans: {
        id: string
        periodKey: string
        symbol: string
        assetClass: AssetClass
        bias: PlanBias
        version: number
        reviewOutcome: PlanReviewOutcome
        narrative: string
        keyLevels: string | null
        invalidation: string | null
        executionTrigger: string | null
      }[]
    }>(`/api/plans/active-daily${suffix}`)
  },
  community: (params?: {
    periodType?: PlanPeriodType
    periodKey?: string
    symbol?: string
    bias?: string
    outcome?: string
  }) => {
    const qs = new URLSearchParams()
    if (params?.periodType) qs.set("periodType", params.periodType)
    if (params?.periodKey) qs.set("periodKey", params.periodKey)
    if (params?.symbol) qs.set("symbol", params.symbol)
    if (params?.bias) qs.set("bias", params.bias)
    if (params?.outcome) qs.set("outcome", params.outcome)
    const suffix = qs.toString() ? `?${qs.toString()}` : ""
    return request<{
      periodType: PlanPeriodType
      periodKey: string
      currentKey: string
      isCurrentPeriod: boolean
      unlocked: boolean
      userHasPublished: boolean
      participantCount: number
      totalPlanCount: number
      symbolCount: number
      availablePeriods: string[]
      consensus: CommunityConsensusItem[]
      plans: CommunityPlanItem[]
    }>(`/api/plans/community${suffix}`)
  },
  create: (payload: {
    periodType: PlanPeriodType
    periodKey?: string
    assetClass: AssetClass
    symbol: string
    bias: PlanBias
    narrative: string
    keyLevels?: string | null
    invalidation?: string | null
    executionTrigger?: string | null
    charts?: PlanChartItem[]
    parentPlanId?: string | null
  }) =>
    request<{ plan: TradingPlanRecord }>("/api/plans", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  revise: (
    id: string,
    payload: {
      reason: string
      bias: PlanBias
      narrative: string
      keyLevels?: string | null
      invalidation?: string | null
      executionTrigger?: string | null
      charts?: PlanChartItem[]
    }
  ) =>
    request<{ plan: TradingPlanRecord; revision: TradingPlanRevisionRecord }>(
      `/api/plans/${id}/revise`,
      {
        method: "PATCH",
        body: JSON.stringify(payload)
      }
    ),
  review: (
    id: string,
    payload: {
      reviewOutcome: Exclude<PlanReviewOutcome, "pending">
      reviewNotes?: string | null
      beforeCharts?: PlanChartItem[]
      afterCharts?: PlanChartItem[]
    }
  ) =>
    request<{ plan: TradingPlanRecord }>(`/api/plans/${id}/review`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  delete: (id: string) => request<{ deleted: boolean }>(`/api/plans/${id}`, { method: "DELETE" })
}

export const challengesApi = {
  list: (weekKey?: string) => {
    const suffix = weekKey ? `?weekKey=${encodeURIComponent(weekKey)}` : ""
    return request<{
      currentWeekKey: string
      selectedWeekKey: string
      isCurrentWeek: boolean
      weekEndsAtIso: string
      availableWeeks: string[]
      challenges: WeeklyChallengeRecord[]
    }>(`/api/challenges${suffix}`)
  },
  join: (id: string) =>
    request<{
      joined: boolean
      completed: boolean
      evaluation: WeeklyChallengeEvaluation
    }>(`/api/challenges/${encodeURIComponent(id)}/join`, { method: "POST" }),
  create: (payload: {
    weekKey?: string
    titleId: string
    titleEn?: string
    descriptionId: string
    descriptionEn?: string
    ruleType: WeeklyChallengeRuleType
    target: number
    difficulty: WeeklyChallengeDifficulty
    rewardPoints: number
  }) =>
    request<{ challenge: WeeklyChallengeRecord }>("/api/challenges", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  delete: (id: string) =>
    request<{ deleted: boolean }>(`/api/challenges/${encodeURIComponent(id)}`, {
      method: "DELETE"
    })
}

export const gamificationApi = {
  me: () =>
    request<{
      userId: string
      gamification: GamificationSummary
      leaderboardOptIn: boolean
      bio: string | null
      handle: string
    }>("/api/gamification/me"),
  profile: (userId: string) =>
    request<MemberProfileResponse>(`/api/gamification/profile/${encodeURIComponent(userId)}`),
  leaderboard: (params?: {
    period?: "monthly" | "all"
    category?: LeaderboardCategory
  }) => {
    const period = params?.period ?? "monthly"
    const category = params?.category ?? "points"
    return request<{
      period: "monthly" | "all"
      category: LeaderboardCategory
      entries: LeaderboardEntry[]
      currentUserPosition: number | null
      leaderboardOptIn: boolean
      communityQuests: GamificationQuestResult[]
    }>(`/api/gamification/leaderboard?period=${period}&category=${category}`)
  },
  updatePreferences: (payload: { leaderboardOptIn?: boolean; bio?: string | null }) =>
    request<{ leaderboardOptIn: boolean; bio: string | null }>("/api/gamification/preferences", {
      method: "PATCH",
      body: JSON.stringify(payload)
    })
}
