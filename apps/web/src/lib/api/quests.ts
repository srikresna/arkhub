import type {
  AssetClass,
  CalibrationBinStat,
  GamificationQuestStats,
  QuestAction,
  QuestBlindPayload,
  QuestCandle,
  QuestDifficulty,
  QuestKind,
  QuestOptimalRegime,
  QuestOrderType,
  QuestOutcome,
  QuestSealedPayload,
  QuestSourceSurface,
  QuestStatus,
  QuestVisibility,
  SniperTicketInput
} from "@phark/shared"
import { request } from "./http"

export type QuestApiMode = "default" | "embed" | "tma"

export interface CreateQuestsApiOptions {
  mode?: QuestApiMode
  tmaInitData?: string | null
}

export interface QuestUserAttemptPreview {
  id: string
  action: QuestAction
  outcome: QuestOutcome
  simulatedR: number
  compositeScore: number
  questPhiPoints: number
  createdAt: string
}

export interface QuestPublicSummaryItem {
  id: string
  slug: string
  questNumber: number | null
  kind: QuestKind
  status: QuestStatus
  visibility: QuestVisibility
  embedEnabled: boolean
  title: string
  difficulty: QuestDifficulty
  activeDateKey: string | null
  publishedAt: string | null
  closesAt: string | null
  sessionLabel: string
  htfTf: string
  mtfTf: string
  ltfTf: string
  participantCount: number
  userCompleted: boolean
  userAttempt: QuestUserAttemptPreview | null
}

export interface QuestPublicListResponse {
  todayDateKey: string
  daily: QuestPublicSummaryItem | null
  campaigns: QuestPublicSummaryItem[]
  pastDailies: QuestPublicSummaryItem[]
}

export interface PublicQuestDetail {
  id: string
  slug: string
  questNumber: number | null
  kind: QuestKind
  status: QuestStatus
  visibility: QuestVisibility
  embedEnabled: boolean
  embedAllowedOrigins: string[] | null
  title: string
  difficulty: QuestDifficulty
  activeDateKey: string | null
  publishedAt: string | null
  closesAt: string | null
  blindPayload: QuestBlindPayload
  createdAt: string
  updatedAt: string
}

export interface QuestUnmaskDto {
  symbol: string
  assetClass: AssetClass
  realCutoffTs: number
  scaleFactor: number
  optimalRegime: QuestOptimalRegime
  regimeTag: string
  macroEvent: {
    title: string
    impact?: string
    actual?: string
    forecast?: string
    previous?: string
  } | null
  mentorNote: string | null
}

export interface QuestRevealPayload {
  futureLtfBars: QuestCandle[]
  fillBarTs: number | null
  exitBarTs: number | null
  fillPriceRebased: number | null
  exitPriceRebased: number | null
  unmask: QuestUnmaskDto
}

export interface QuestAttemptDto {
  id: string
  scenarioId: string
  userId: string | null
  claimedAt: string | null
  isVerifiedOfficial: boolean
  sourceSurface: QuestSourceSurface
  embedHost: string | null
  action: QuestAction
  orderType: QuestOrderType | null
  entryPriceRebased: number | null
  slPriceRebased: number | null
  tpPriceRebased: number | null
  plannedRr: number | null
  confidencePct: number
  playbookTag: string | null
  invalidationNote: string | null
  timeframesViewed: string[]
  outcome: QuestOutcome
  simulatedR: number
  maeR: number
  mfeR: number
  brierScore: number | null
  processScore: number
  calibrationScore: number
  outcomeScore: number
  compositeScore: number
  questPhiPoints: number
  createdAt: string
}

export interface QuestCohortStatsDto {
  participantCount: number
  verifiedCount: number
  longPct: number
  shortPct: number
  noTradePct: number
  avgR: number | null
  medianPlannedRr: number | null
  topSetupTags: { tag: string; count: number }[]
}

export interface QuestLeaderboardEntryDto {
  rank: number
  attemptId: string
  userId: string
  handle: string
  action: QuestAction
  outcome: QuestOutcome
  simulatedR: number
  plannedRr: number | null
  maeR: number
  brierScore: number | null
  processScore: number
  calibrationScore: number
  outcomeScore: number
  compositeScore: number
  questPhiPoints: number
  isArchiveEntry: boolean
  createdAt: string
}

export interface QuestDebriefCommentDto {
  id: string
  scenarioId: string
  userId: string
  handle: string
  attemptId: string
  action: QuestAction
  outcome: QuestOutcome
  simulatedR: number
  compositeScore: number
  body: string
  createdAt: string
}

export interface QuestDetailResponse {
  quest: PublicQuestDetail
  participantCount: number
  hasAttempted: boolean
  attempt: QuestAttemptDto | null
  reveal: QuestRevealPayload | null
  cohortStats: QuestCohortStatsDto | null
  percentile: number | null
}

export interface QuestSubmitPayload extends SniperTicketInput {
  sourceSurface?: QuestSourceSurface
  embedHost?: string | null
  utmSource?: string | null
  turnstileToken?: string | null
}

export interface QuestSubmitResponse {
  attempt: QuestAttemptDto
  isCuratorSpoiled: boolean
  reveal: QuestRevealPayload
  cohortStats: QuestCohortStatsDto
  percentile: number | null
  guestClaimToken: string | null
  attemptViewToken?: string | null
}

export interface QuestStatsResponse {
  slug: string
  status: QuestStatus
  participantCount: number
  unlocked: boolean
  cohortStats: QuestCohortStatsDto | null
  leaderboard: QuestLeaderboardEntryDto[]
  callerRank: number | null
  callerPercentile: number | null
}

export interface QuestDebriefListResponse {
  comments: QuestDebriefCommentDto[]
}

export interface QuestDebriefCreateResponse {
  comment: QuestDebriefCommentDto
}

export interface QuestClaimResponse {
  claimed: true
  isVerifiedOfficial: boolean
  isCuratorSpoiled: boolean
  attempt: QuestAttemptDto
}

export interface QuestSavePlaybookResponse {
  studyCase: {
    id: string
    playbookId: string
    attemptId: string
    userId: string
    lessonNote: string
    createdAt: string
  }
}

export interface QuestCalibrationAttemptItem extends QuestAttemptDto {
  slug: string
  title: string
  kind: QuestKind
  activeDateKey: string | null
  symbol: string
  assetClass: AssetClass
  regimeTag: string
  optimalRegime: QuestOptimalRegime
}

export interface QuestCalibrationResponse {
  calibrationBins: CalibrationBinStat[]
  brierTrend: {
    attemptId: string
    slug: string
    title: string
    effectiveAt: string
    brierScore: number
    rollingBrier: number
  }[]
  questStats: GamificationQuestStats
  recentAttempts: QuestCalibrationAttemptItem[]
  perRegime: {
    regimeTag: string
    count: number
    avgR: number
    winRatePct: number
    avgCompositeScore: number
  }[]
}

export interface QuestFunnelCountsDto {
  view: number
  start: number
  submit: number
  claim: number
  register_converted: number
}

export interface QuestFunnelByHostRowDto extends QuestFunnelCountsDto {
  embedHost: string
  total: number
}

export interface AdminQuestListItemDto {
  id: string
  slug: string
  questNumber: number | null
  kind: QuestKind
  status: QuestStatus
  visibility: QuestVisibility
  embedEnabled: boolean
  embedAllowedOrigins: string[] | null
  title: string
  difficulty: QuestDifficulty
  activeDateKey: string | null
  publishedAt: string | null
  closesAt: string | null
  createdByUserId: string | null
  createdAt: string
  updatedAt: string
  sessionLabel: string
  htfTf: string
  mtfTf: string
  ltfTf: string
  symbol: string | null
  assetClass: AssetClass | null
  optimalRegime: QuestOptimalRegime | null
  regimeTag: string | null
  mentorNote: string | null
  attemptCount: number
  funnelSummary: QuestFunnelCountsDto
}

export interface AdminQuestScenarioDetailDto extends PublicQuestDetail {
  sealedPayload: QuestSealedPayload
  createdByUserId: string | null
}

export interface AdminQuestBuildRequestDto {
  id: string
  requestedByUserId: string
  symbol: string
  cutoffUtc: string
  horizonMinutes: number
  title: string
  slug: string
  kind: QuestKind
  mentorNote: string | null
  status: "pending" | "processing" | "completed" | "failed"
  scenarioId: string | null
  errorMessage: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminQuestUpdatePayload {
  title?: string
  slug?: string
  status?: QuestStatus
  visibility?: QuestVisibility
  difficulty?: QuestDifficulty
  activeDateKey?: string | null
  closesAt?: string | null
  embedEnabled?: boolean
  embedAllowedOrigins?: string[] | null
  mentorNote?: string | null
  optimalRegime?: QuestOptimalRegime
}

export interface AdminQuestBuildRequestInput {
  symbol: string
  cutoffUtc: string
  horizonMinutes?: number
  title: string
  slug: string
  kind?: QuestKind
  mentorNote?: string | null
}

export function createQuestsApi(options: CreateQuestsApiOptions = {}) {
  const mode: QuestApiMode = options.mode ?? "default"
  const rawInitData = options.tmaInitData?.trim() ?? ""

  function questRequest<T>(path: string, init?: RequestInit): Promise<T> {
    const mergedHeaders: Record<string, string> = {}
    if (init?.headers) {
      if (init.headers instanceof Headers) {
        init.headers.forEach((value, key) => {
          mergedHeaders[key] = value
        })
      } else if (Array.isArray(init.headers)) {
        for (const [key, value] of init.headers) {
          mergedHeaders[key] = value
        }
      } else {
        Object.assign(mergedHeaders, init.headers)
      }
    }

    let credentials: RequestCredentials = "include"

    if (mode === "embed") {
      credentials = "omit"
    } else if (mode === "tma") {
      credentials = "omit"
      if (rawInitData) {
        mergedHeaders.Authorization = `tma ${rawInitData}`
      }
    }

    return request<T>(path, {
      ...init,
      credentials,
      headers: mergedHeaders
    })
  }

  return {
    listPublic: () => questRequest<QuestPublicListResponse>("/api/quests/public"),

    getBySlug: (slug: string, params?: { embed?: boolean }) => {
      const qs = new URLSearchParams()
      if (params?.embed || mode === "embed") {
        qs.set("embed", "1")
      }
      const suffix = qs.toString() ? `?${qs.toString()}` : ""
      return questRequest<QuestDetailResponse>(
        `/api/quests/${encodeURIComponent(slug)}${suffix}`
      )
    },

    submit: (slug: string, payload: QuestSubmitPayload) =>
      questRequest<QuestSubmitResponse>(`/api/quests/${encodeURIComponent(slug)}/submit`, {
        method: "POST",
        body: JSON.stringify(payload)
      }),

    getStats: (slug: string, params?: { attemptId?: string; attemptToken?: string }) => {
      const qs = new URLSearchParams()
      if (params?.attemptId) {
        qs.set("attemptId", params.attemptId)
      }
      if (params?.attemptToken) {
        qs.set("attemptToken", params.attemptToken)
      }
      const suffix = qs.toString() ? `?${qs.toString()}` : ""
      return questRequest<QuestStatsResponse>(
        `/api/quests/${encodeURIComponent(slug)}/stats${suffix}`
      )
    },

    listDebrief: (slug: string, params?: { attemptId?: string; attemptToken?: string }) => {
      const qs = new URLSearchParams()
      if (params?.attemptId) {
        qs.set("attemptId", params.attemptId)
      }
      if (params?.attemptToken) {
        qs.set("attemptToken", params.attemptToken)
      }
      const suffix = qs.toString() ? `?${qs.toString()}` : ""
      return questRequest<QuestDebriefListResponse>(
        `/api/quests/${encodeURIComponent(slug)}/debrief${suffix}`
      )
    },

    postDebrief: (slug: string, body: string) =>
      questRequest<QuestDebriefCreateResponse>(`/api/quests/${encodeURIComponent(slug)}/debrief`, {
        method: "POST",
        body: JSON.stringify({ body })
      }),

    recordFunnel: (
      slug: string,
      payload: {
        eventType: "view" | "start" | "register_converted"
        sourceSurface?: QuestSourceSurface | string
        embedHost?: string | null
        utmSource?: string | null
      }
    ) =>
      questRequest<{ recorded: true }>(`/api/quests/${encodeURIComponent(slug)}/funnel`, {
        method: "POST",
        body: JSON.stringify(payload)
      }),

    claimGuestAttempt: (guestClaimToken: string) =>
      questRequest<QuestClaimResponse>("/api/quests/claim", {
        method: "POST",
        body: JSON.stringify({ guestClaimToken })
      }),

    getMyCalibration: () => questRequest<QuestCalibrationResponse>("/api/quests/me/calibration"),

    saveToPlaybook: (attemptId: string, payload: { playbookId: string; lessonNote: string }) =>
      questRequest<QuestSavePlaybookResponse>(
        `/api/quests/attempts/${encodeURIComponent(attemptId)}/save-playbook`,
        {
          method: "POST",
          body: JSON.stringify(payload)
        }
      ),

    admin: {
      listQuests: (params?: {
        status?: QuestStatus
        kind?: QuestKind
        visibility?: QuestVisibility
      }) => {
        const qs = new URLSearchParams()
        if (params?.status) qs.set("status", params.status)
        if (params?.kind) qs.set("kind", params.kind)
        if (params?.visibility) qs.set("visibility", params.visibility)
        const suffix = qs.toString() ? `?${qs.toString()}` : ""
        return questRequest<{ quests: AdminQuestListItemDto[] }>(`/api/admin/quests${suffix}`)
      },

      getQuest: (id: string) =>
        questRequest<{ quest: AdminQuestScenarioDetailDto; curatorViewRecorded: boolean }>(
          `/api/admin/quests/${encodeURIComponent(id)}`
        ),

      updateQuest: (id: string, patch: AdminQuestUpdatePayload) =>
        questRequest<{ quest: AdminQuestScenarioDetailDto }>(
          `/api/admin/quests/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(patch)
          }
        ),

      deleteQuest: (id: string) =>
        questRequest<{ deleted: true; id: string }>(
          `/api/admin/quests/${encodeURIComponent(id)}`,
          {
            method: "DELETE"
          }
        ),

      getFunnel: (id: string) =>
        questRequest<{
          scenarioId: string
          byEventType: QuestFunnelCountsDto
          byEmbedHost: QuestFunnelByHostRowDto[]
          totalEvents: number
        }>(`/api/admin/quests/${encodeURIComponent(id)}/funnel`),

      listBuildRequests: (params?: {
        status?: "pending" | "processing" | "completed" | "failed"
        limit?: number
      }) => {
        const qs = new URLSearchParams()
        if (params?.status) qs.set("status", params.status)
        if (params?.limit) qs.set("limit", String(params.limit))
        const suffix = qs.toString() ? `?${qs.toString()}` : ""
        return questRequest<{ buildRequests: AdminQuestBuildRequestDto[] }>(
          `/api/admin/quests/build-requests${suffix}`
        )
      },

      createBuildRequest: (payload: AdminQuestBuildRequestInput) =>
        questRequest<{ buildRequest: AdminQuestBuildRequestDto }>(
          "/api/admin/quests/build-requests",
          {
            method: "POST",
            body: JSON.stringify(payload)
          }
        )
    }
  }
}

export type QuestsApiClient = ReturnType<typeof createQuestsApi>

export const questsApi = createQuestsApi()
