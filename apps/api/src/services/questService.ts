import { Effect } from "effect"
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm"
import {
  DbService,
  chartQuestAttempts,
  chartQuestCuratorViews,
  chartQuestDebriefComments,
  chartQuestFunnelEvents,
  chartQuestScenarios,
  playbookQuestStudyCases,
  tradingPlaybooks,
  users,
  type PharkDatabase
} from "@phark/db"
import {
  toDayKey,
  type GamificationChartQuestInput,
  type GamificationQuestStats,
  type QuestAction,
  type QuestBlindPayload,
  type QuestDifficulty,
  type QuestKind,
  type QuestOrderType,
  type QuestOutcome,
  type QuestSealedPayload,
  type QuestSourceSurface,
  type QuestStatus,
  type QuestVisibility
} from "@phark/shared"

export const RESERVED_QUEST_SLUGS: ReadonlySet<string> = new Set([
  "public",
  "me",
  "claim",
  "attempts"
])

const VALID_MTF_PHASES = new Set(["htf", "mtf", "ltf"])

export function isReservedQuestSlug(slug: string): boolean {
  return RESERVED_QUEST_SLUGS.has(slug.trim().toLowerCase())
}

export function countValidQuestTimeframes(
  timeframesViewed: readonly string[] | null | undefined
): number {
  if (!Array.isArray(timeframesViewed)) return 0
  const distinct = new Set<string>()
  for (const tf of timeframesViewed) {
    if (typeof tf !== "string") continue
    const norm = tf.trim().toLowerCase()
    if (VALID_MTF_PHASES.has(norm)) {
      distinct.add(norm)
    }
  }
  return distinct.size
}

export interface QuestScenarioRecord {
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
  publishedAt: Date | null
  closesAt: Date | null
  blindPayload: QuestBlindPayload
  sealedPayload: QuestSealedPayload
  createdByUserId: string | null
  createdAt: Date
  updatedAt: Date
}

export interface QuestPublicListSummary {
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
  publishedAt: Date | null
  closesAt: Date | null
  sessionLabel?: string
  htfTf?: string
  mtfTf?: string
  ltfTf?: string
  blindPayload?: QuestBlindPayload
  createdAt: Date
  updatedAt: Date
}

export interface PublicQuestPayload {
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
  publishedAt: Date | null
  closesAt: Date | null
  blindPayload: QuestBlindPayload
  createdAt: Date
  updatedAt: Date
}

export interface QuestUnmaskPayload {
  symbol: string
  assetClass: QuestSealedPayload["assetClass"]
  realCutoffTs: number
  scaleFactor: number
  optimalRegime: QuestSealedPayload["optimalRegime"]
  regimeTag: string
  macroEvent: QuestSealedPayload["macroEvent"]
  mentorNote: string | null
}

export interface QuestAttemptRecord {
  id: string
  scenarioId: string
  userId: string | null
  ipHash: string
  guestClaimTokenHash: string | null
  guestClaimExpiresAt: Date | null
  claimedAt: Date | null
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
  createdAt: Date
}

export interface QuestCohortStats {
  participantCount: number
  verifiedCount: number
  longPct: number
  shortPct: number
  noTradePct: number
  avgR: number | null
  medianPlannedRr: number | null
  topSetupTags: { tag: string; count: number }[]
}

export interface QuestLeaderboardEntry {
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
  createdAt: Date
}

export interface QuestDebriefCommentRecord {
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
  createdAt: Date
}

export interface QuestFunnelEventRecord {
  id: string
  scenarioId: string
  eventType: "view" | "start" | "submit" | "claim" | "register_converted"
  sourceSurface: string
  embedHost: string | null
  utmSource: string | null
  createdAt: Date
}

export interface QuestPlaybookStudyCaseRecord {
  id: string
  playbookId: string
  attemptId: string
  userId: string
  lessonNote: string
  createdAt: Date
}

export interface QuestScenarioEmbedPolicy {
  id: string
  slug: string
  status: QuestStatus
  visibility: QuestVisibility
  embedEnabled: boolean
  embedAllowedOrigins: string[] | null
}

export interface QuestScenarioMeta {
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
  publishedAt: Date | null
  closesAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface QuestUserCalibrationAttemptRow {
  attempt: QuestAttemptRecord
  scenario: {
    slug: string
    title: string
    kind: QuestKind
    activeDateKey: string | null
    symbol: string
    assetClass: QuestSealedPayload["assetClass"]
    regimeTag: string
    optimalRegime: QuestSealedPayload["optimalRegime"]
  }
}

export interface QuestRepository {
  listPublicScenarios: () => Promise<QuestPublicListSummary[]>
  findScenarioBySlug: (slug: string) => Promise<QuestScenarioRecord | null>
  findScenarioPublicBySlug?: (slug: string) => Promise<PublicQuestPayload | null>
  findScenarioMetaBySlug?: (slug: string) => Promise<QuestScenarioMeta | null>
  findScenarioMetaById?: (id: string) => Promise<QuestScenarioMeta | null>
  findScenarioEmbedPolicyBySlug?: (slug: string) => Promise<QuestScenarioEmbedPolicy | null>
  findScenarioById: (id: string) => Promise<QuestScenarioRecord | null>
  countAttemptsByScenario: (scenarioIds: readonly string[]) => Promise<Map<string, number>>
  findUserAttemptsForScenarios: (
    userId: string,
    scenarioIds: readonly string[]
  ) => Promise<Map<string, QuestAttemptRecord>>
  findUserAttemptForScenario: (
    userId: string,
    scenarioId: string
  ) => Promise<QuestAttemptRecord | null>
  findAttemptById: (attemptId: string) => Promise<QuestAttemptRecord | null>
  countIpAttemptsForScenario: (
    scenarioId: string,
    ipHash: string,
    since?: Date
  ) => Promise<number>
  hasCuratorViewedScenario: (scenarioId: string, userId: string) => Promise<boolean>
  insertAttempt: (record: QuestAttemptRecord) => Promise<QuestAttemptRecord>
  insertGuestAttemptLocked: (params: {
    scenarioId: string
    ipHash: string
    hourlyCap: number
    oneHourAgo: Date
    buildRecord: (isFirstGuestForIp: boolean) => QuestAttemptRecord
  }) => Promise<
    | { ok: true; record: QuestAttemptRecord; isFirstGuestForIp: boolean }
    | { ok: false; reason: "hourly_cap" }
  >
  claimGuestAttempt: (params: {
    attemptId: string
    userId: string
    tokenHash: string
    claimedAt: Date
    isVerifiedOfficial: boolean
    questPhiPoints: number
  }) => Promise<QuestAttemptRecord | null>
  listScenarioAttemptsWithHandles: (
    scenarioId: string
  ) => Promise<{ attempt: QuestAttemptRecord; handle: string }[]>
  listDebriefComments: (scenarioId: string) => Promise<QuestDebriefCommentRecord[]>
  insertDebriefComment: (comment: {
    id: string
    scenarioId: string
    userId: string
    attemptId: string
    body: string
    createdAt: Date
  }) => Promise<QuestDebriefCommentRecord>
  listUserRecentAttemptsWithScenarios: (
    userId: string,
    limit: number
  ) => Promise<QuestUserCalibrationAttemptRow[]>
  findOwnedPlaybook: (
    playbookId: string,
    userId: string
  ) => Promise<{ id: string; userId: string } | null>
  upsertPlaybookStudyCase: (input: {
    id: string
    playbookId: string
    attemptId: string
    userId: string
    lessonNote: string
    createdAt: Date
  }) => Promise<QuestPlaybookStudyCaseRecord>
  insertFunnelEvent: (event: QuestFunnelEventRecord) => Promise<void>
  findUserByTelegramId: (
    telegramUserId: string
  ) => Promise<{ id: string; handle: string } | null>
  onOfficialAttemptRecorded: (userId: string) => Promise<void>
  loadUserQuestStats: (userId: string) => Promise<GamificationQuestStats>
}

export function buildPublicQuestPayload(
  scenario: Omit<QuestScenarioRecord, "sealedPayload" | "createdByUserId"> & {
    sealedPayload?: unknown
    createdByUserId?: string | null
  }
): PublicQuestPayload {
  const blind = scenario.blindPayload
  const safeBlind: QuestBlindPayload = {
    htfTf: blind.htfTf,
    mtfTf: blind.mtfTf,
    ltfTf: blind.ltfTf,
    htfBars: blind.htfBars,
    mtfBars: blind.mtfBars,
    ltfBars: blind.ltfBars,
    cutoffSyntheticTs: blind.cutoffSyntheticTs,
    sessionLabel: blind.sessionLabel,
    atrLtfRebased: blind.atrLtfRebased,
    spreadBps: blind.spreadBps,
    ...(blind.hints !== undefined ? { hints: blind.hints } : {})
  }

  return {
    id: scenario.id,
    slug: scenario.slug,
    questNumber: scenario.questNumber,
    kind: scenario.kind,
    status: scenario.status,
    visibility: scenario.visibility,
    embedEnabled: scenario.embedEnabled,
    embedAllowedOrigins: scenario.embedAllowedOrigins ?? null,
    title: scenario.title,
    difficulty: scenario.difficulty,
    activeDateKey: scenario.activeDateKey,
    publishedAt: scenario.publishedAt,
    closesAt: scenario.closesAt,
    blindPayload: safeBlind,
    createdAt: scenario.createdAt,
    updatedAt: scenario.updatedAt
  }
}

export function buildUnmaskPayload(sealed: QuestSealedPayload): QuestUnmaskPayload {
  return {
    symbol: sealed.symbol,
    assetClass: sealed.assetClass,
    realCutoffTs: sealed.realCutoffTs,
    scaleFactor: sealed.scaleFactor,
    optimalRegime: sealed.optimalRegime,
    regimeTag: sealed.regimeTag,
    macroEvent: sealed.macroEvent ?? null,
    mentorNote: sealed.mentorNote ?? null
  }
}

export function computeQuestCohortStats(
  attempts: readonly QuestAttemptRecord[]
): QuestCohortStats {
  const participantCount = attempts.length
  let verifiedCount = 0
  let longCount = 0
  let shortCount = 0
  let noTradeCount = 0
  let rSum = 0
  const plannedRrs: number[] = []
  const tagCounts = new Map<string, number>()

  for (const a of attempts) {
    if (a.isVerifiedOfficial) verifiedCount += 1
    if (a.action === "long") longCount += 1
    else if (a.action === "short") shortCount += 1
    else noTradeCount += 1
    rSum += a.simulatedR
    if (a.plannedRr !== null && Number.isFinite(a.plannedRr)) {
      plannedRrs.push(a.plannedRr)
    }
    const tag = a.playbookTag?.trim()
    if (tag) {
      const normalized = tag.slice(0, 64)
      tagCounts.set(normalized, (tagCounts.get(normalized) ?? 0) + 1)
    }
  }

  plannedRrs.sort((x, y) => x - y)
  let medianPlannedRr: number | null = null
  if (plannedRrs.length > 0) {
    const mid = Math.floor(plannedRrs.length / 2)
    medianPlannedRr =
      plannedRrs.length % 2 === 1
        ? Number(plannedRrs[mid]!.toFixed(2))
        : Number(((plannedRrs[mid - 1]! + plannedRrs[mid]!) / 2).toFixed(2))
  }

  const topSetupTags = Array.from(tagCounts.entries())
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
    .slice(0, 5)
    .map(([tag, count]) => ({ tag, count }))

  const toPct = (count: number) =>
    participantCount > 0 ? Number(((count / participantCount) * 100).toFixed(1)) : 0

  return {
    participantCount,
    verifiedCount,
    longPct: toPct(longCount),
    shortPct: toPct(shortCount),
    noTradePct: toPct(noTradeCount),
    avgR: participantCount > 0 ? Number((rSum / participantCount).toFixed(2)) : null,
    medianPlannedRr,
    topSetupTags
  }
}

function compareLeaderboardAttempts(a: QuestAttemptRecord, b: QuestAttemptRecord): number {
  if (b.compositeScore !== a.compositeScore) return b.compositeScore - a.compositeScore
  const brierA = a.brierScore ?? Number.POSITIVE_INFINITY
  const brierB = b.brierScore ?? Number.POSITIVE_INFINITY
  if (brierA !== brierB) return brierA - brierB
  return a.createdAt.getTime() - b.createdAt.getTime()
}

export function computeQuestLeaderboardAndRank(
  scenario: Pick<QuestScenarioRecord, "kind" | "activeDateKey">,
  attemptsWithHandles: readonly { attempt: QuestAttemptRecord; handle: string }[],
  callerAttemptId?: string | null
): {
  leaderboard: QuestLeaderboardEntry[]
  callerRank: number | null
  callerPercentile: number | null
} {
  const verified = attemptsWithHandles
    .filter((item) => item.attempt.isVerifiedOfficial && item.attempt.userId !== null)
    .sort((a, b) => compareLeaderboardAttempts(a.attempt, b.attempt))

  const leaderboard: QuestLeaderboardEntry[] = verified.slice(0, 50).map((item, idx) => {
    const effectiveDate = item.attempt.claimedAt ?? item.attempt.createdAt
    const isArchiveEntry =
      scenario.kind === "daily" &&
      scenario.activeDateKey !== null &&
      toDayKey(effectiveDate) > scenario.activeDateKey
    return {
      rank: idx + 1,
      attemptId: item.attempt.id,
      userId: item.attempt.userId!,
      handle: item.handle,
      action: item.attempt.action,
      outcome: item.attempt.outcome,
      simulatedR: item.attempt.simulatedR,
      plannedRr: item.attempt.plannedRr,
      maeR: item.attempt.maeR,
      brierScore: item.attempt.brierScore,
      processScore: item.attempt.processScore,
      calibrationScore: item.attempt.calibrationScore,
      outcomeScore: item.attempt.outcomeScore,
      compositeScore: item.attempt.compositeScore,
      questPhiPoints: item.attempt.questPhiPoints,
      isArchiveEntry,
      createdAt: item.attempt.createdAt
    }
  })

  if (!callerAttemptId) {
    return { leaderboard, callerRank: null, callerPercentile: null }
  }

  const callerEntry = attemptsWithHandles.find((item) => item.attempt.id === callerAttemptId)
  if (!callerEntry) {
    return { leaderboard, callerRank: null, callerPercentile: null }
  }

  const verifiedIdx = verified.findIndex((item) => item.attempt.id === callerAttemptId)
  if (verifiedIdx >= 0) {
    const rank = verifiedIdx + 1
    const total = verified.length
    const percentile =
      total <= 1 ? 100 : Math.max(1, Math.min(100, Math.round(((total - rank) / (total - 1)) * 100)))
    return { leaderboard, callerRank: rank, callerPercentile: percentile }
  }

  const allSorted = [...attemptsWithHandles].sort((a, b) =>
    compareLeaderboardAttempts(a.attempt, b.attempt)
  )
  const allIdx = allSorted.findIndex((item) => item.attempt.id === callerAttemptId)
  const totalAll = allSorted.length
  const percentile =
    allIdx < 0
      ? null
      : totalAll <= 1
        ? 100
        : Math.max(1, Math.min(100, Math.round(((totalAll - (allIdx + 1)) / (totalAll - 1)) * 100)))
  return { leaderboard, callerRank: null, callerPercentile: percentile }
}

const compactQuestAttemptSelection = {
  id: chartQuestAttempts.id,
  userId: chartQuestAttempts.userId,
  scenarioId: chartQuestAttempts.scenarioId,
  scenarioKind: chartQuestScenarios.kind,
  activeDateKey: chartQuestScenarios.activeDateKey,
  createdAt: chartQuestAttempts.createdAt,
  claimedAt: chartQuestAttempts.claimedAt,
  processScore: chartQuestAttempts.processScore,
  calibrationScore: chartQuestAttempts.calibrationScore,
  outcomeScore: chartQuestAttempts.outcomeScore,
  simulatedR: chartQuestAttempts.simulatedR,
  outcome: chartQuestAttempts.outcome,
  brierScore: chartQuestAttempts.brierScore,
  timeframesViewed: chartQuestAttempts.timeframesViewed
}

function mapCompactRowToGamificationInput(row: {
  id: string
  scenarioId: string
  scenarioKind: QuestKind
  activeDateKey: string | null
  createdAt: Date
  claimedAt: Date | null
  processScore: number
  calibrationScore: number
  outcomeScore: number
  simulatedR: number
  outcome: QuestOutcome
  brierScore: number | null
  timeframesViewed: string[]
}): GamificationChartQuestInput {
  return {
    id: row.id,
    scenarioId: row.scenarioId,
    scenarioKind: row.scenarioKind,
    activeDateKey: row.activeDateKey,
    effectiveAt: row.claimedAt ?? row.createdAt,
    processScore: row.processScore,
    calibrationScore: row.calibrationScore,
    outcomeScore: row.outcomeScore,
    simulatedR: row.simulatedR,
    outcome: row.outcome,
    brierScore: row.brierScore,
    timeframesCount: countValidQuestTimeframes(row.timeframesViewed)
  }
}

export function loadUserQuestAttemptsEffect(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const rows = yield* dbService.query(
      (db) =>
        db
          .select(compactQuestAttemptSelection)
          .from(chartQuestAttempts)
          .innerJoin(
            chartQuestScenarios,
            eq(chartQuestAttempts.scenarioId, chartQuestScenarios.id)
          )
          .where(
            and(
              eq(chartQuestAttempts.userId, userId),
              eq(chartQuestAttempts.isVerifiedOfficial, true)
            )
          ),
      "questLoadUserAttempts"
    )
    return rows.map(mapCompactRowToGamificationInput)
  })
}

export async function loadBulkQuestAttempts(
  db: PharkDatabase,
  userIds: readonly string[] | "all",
  options?: { since?: Date; until?: Date }
): Promise<Map<string, GamificationChartQuestInput[]>> {
  const map = new Map<string, GamificationChartQuestInput[]>()
  if (userIds !== "all" && userIds.length === 0) {
    return map
  }

  const conditions = [
    eq(chartQuestAttempts.isVerifiedOfficial, true),
    isNotNull(chartQuestAttempts.userId)
  ]
  if (userIds !== "all") {
    conditions.push(
      userIds.length === 1
        ? eq(chartQuestAttempts.userId, userIds[0]!)
        : inArray(chartQuestAttempts.userId, [...userIds])
    )
  }
  if (options?.since) {
    conditions.push(
      sql`COALESCE(${chartQuestAttempts.claimedAt}, ${chartQuestAttempts.createdAt}) >= ${options.since}`
    )
  }
  if (options?.until) {
    conditions.push(
      sql`COALESCE(${chartQuestAttempts.claimedAt}, ${chartQuestAttempts.createdAt}) < ${options.until}`
    )
  }

  const rows = await db
    .select(compactQuestAttemptSelection)
    .from(chartQuestAttempts)
    .innerJoin(chartQuestScenarios, eq(chartQuestAttempts.scenarioId, chartQuestScenarios.id))
    .where(and(...conditions))

  for (const row of rows) {
    if (!row.userId) continue
    const item = mapCompactRowToGamificationInput(row)
    const list = map.get(row.userId)
    if (list) {
      list.push(item)
    } else {
      map.set(row.userId, [item])
    }
  }
  return map
}

export function loadBulkQuestAttemptsEffect(userIds: readonly string[]) {
  return Effect.gen(function* () {
    if (userIds.length === 0) {
      return new Map<string, GamificationChartQuestInput[]>()
    }
    const dbService = yield* DbService
    return yield* dbService.query(
      (db) => loadBulkQuestAttempts(db, userIds),
      "questLoadBulkAttempts"
    )
  })
}

export function createPgQuestRepository(deps: {
  db: PharkDatabase
  onOfficialAttemptRecorded: (userId: string) => Promise<void>
  loadUserQuestStats: (userId: string) => Promise<GamificationQuestStats>
}): QuestRepository {
  const { db } = deps
  return {
    listPublicScenarios: async () => {
      const selection = {
        id: chartQuestScenarios.id,
        slug: chartQuestScenarios.slug,
        questNumber: chartQuestScenarios.questNumber,
        kind: chartQuestScenarios.kind,
        status: chartQuestScenarios.status,
        visibility: chartQuestScenarios.visibility,
        embedEnabled: chartQuestScenarios.embedEnabled,
        title: chartQuestScenarios.title,
        difficulty: chartQuestScenarios.difficulty,
        activeDateKey: chartQuestScenarios.activeDateKey,
        publishedAt: chartQuestScenarios.publishedAt,
        closesAt: chartQuestScenarios.closesAt,
        sessionLabel: sql<string>`${chartQuestScenarios.blindPayload}->>'sessionLabel'`,
        htfTf: sql<string>`${chartQuestScenarios.blindPayload}->>'htfTf'`,
        mtfTf: sql<string>`${chartQuestScenarios.blindPayload}->>'mtfTf'`,
        ltfTf: sql<string>`${chartQuestScenarios.blindPayload}->>'ltfTf'`,
        createdAt: chartQuestScenarios.createdAt,
        updatedAt: chartQuestScenarios.updatedAt
      }
      const [dailyRows, campaignRows] = await Promise.all([
        db
          .select(selection)
          .from(chartQuestScenarios)
          .where(
            and(
              eq(chartQuestScenarios.visibility, "public"),
              eq(chartQuestScenarios.kind, "daily"),
              inArray(chartQuestScenarios.status, ["published", "archived"])
            )
          )
          .orderBy(desc(chartQuestScenarios.publishedAt), desc(chartQuestScenarios.createdAt))
          .limit(60),
        db
          .select(selection)
          .from(chartQuestScenarios)
          .where(
            and(
              eq(chartQuestScenarios.visibility, "public"),
              eq(chartQuestScenarios.kind, "campaign"),
              inArray(chartQuestScenarios.status, ["published", "archived"])
            )
          )
          .orderBy(desc(chartQuestScenarios.publishedAt), desc(chartQuestScenarios.createdAt))
      ])
      return [...dailyRows, ...campaignRows]
    },
    findScenarioBySlug: async (slug) => {
      const [row] = await db
        .select()
        .from(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.slug, slug),
            inArray(chartQuestScenarios.status, ["published", "archived"])
          )
        )
        .limit(1)
      return row ?? null
    },
    findScenarioPublicBySlug: async (slug) => {
      const [row] = await db
        .select({
          id: chartQuestScenarios.id,
          slug: chartQuestScenarios.slug,
          questNumber: chartQuestScenarios.questNumber,
          kind: chartQuestScenarios.kind,
          status: chartQuestScenarios.status,
          visibility: chartQuestScenarios.visibility,
          embedEnabled: chartQuestScenarios.embedEnabled,
          embedAllowedOrigins: chartQuestScenarios.embedAllowedOrigins,
          title: chartQuestScenarios.title,
          difficulty: chartQuestScenarios.difficulty,
          activeDateKey: chartQuestScenarios.activeDateKey,
          publishedAt: chartQuestScenarios.publishedAt,
          closesAt: chartQuestScenarios.closesAt,
          blindPayload: chartQuestScenarios.blindPayload,
          createdAt: chartQuestScenarios.createdAt,
          updatedAt: chartQuestScenarios.updatedAt
        })
        .from(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.slug, slug),
            inArray(chartQuestScenarios.status, ["published", "archived"])
          )
        )
        .limit(1)
      return row ? buildPublicQuestPayload(row) : null
    },
    findScenarioEmbedPolicyBySlug: async (slug) => {
      const [row] = await db
        .select({
          id: chartQuestScenarios.id,
          slug: chartQuestScenarios.slug,
          status: chartQuestScenarios.status,
          visibility: chartQuestScenarios.visibility,
          embedEnabled: chartQuestScenarios.embedEnabled,
          embedAllowedOrigins: chartQuestScenarios.embedAllowedOrigins
        })
        .from(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.slug, slug),
            inArray(chartQuestScenarios.status, ["published", "archived"])
          )
        )
        .limit(1)
      return row ?? null
    },
    findScenarioMetaBySlug: async (slug) => {
      const [row] = await db
        .select({
          id: chartQuestScenarios.id,
          slug: chartQuestScenarios.slug,
          questNumber: chartQuestScenarios.questNumber,
          kind: chartQuestScenarios.kind,
          status: chartQuestScenarios.status,
          visibility: chartQuestScenarios.visibility,
          embedEnabled: chartQuestScenarios.embedEnabled,
          embedAllowedOrigins: chartQuestScenarios.embedAllowedOrigins,
          title: chartQuestScenarios.title,
          difficulty: chartQuestScenarios.difficulty,
          activeDateKey: chartQuestScenarios.activeDateKey,
          publishedAt: chartQuestScenarios.publishedAt,
          closesAt: chartQuestScenarios.closesAt,
          createdAt: chartQuestScenarios.createdAt,
          updatedAt: chartQuestScenarios.updatedAt
        })
        .from(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.slug, slug),
            inArray(chartQuestScenarios.status, ["published", "archived"])
          )
        )
        .limit(1)
      return row ?? null
    },
    findScenarioMetaById: async (id) => {
      const [row] = await db
        .select({
          id: chartQuestScenarios.id,
          slug: chartQuestScenarios.slug,
          questNumber: chartQuestScenarios.questNumber,
          kind: chartQuestScenarios.kind,
          status: chartQuestScenarios.status,
          visibility: chartQuestScenarios.visibility,
          embedEnabled: chartQuestScenarios.embedEnabled,
          embedAllowedOrigins: chartQuestScenarios.embedAllowedOrigins,
          title: chartQuestScenarios.title,
          difficulty: chartQuestScenarios.difficulty,
          activeDateKey: chartQuestScenarios.activeDateKey,
          publishedAt: chartQuestScenarios.publishedAt,
          closesAt: chartQuestScenarios.closesAt,
          createdAt: chartQuestScenarios.createdAt,
          updatedAt: chartQuestScenarios.updatedAt
        })
        .from(chartQuestScenarios)
        .where(eq(chartQuestScenarios.id, id))
        .limit(1)
      return row ?? null
    },
    findScenarioById: async (id) => {
      const [row] = await db
        .select()
        .from(chartQuestScenarios)
        .where(eq(chartQuestScenarios.id, id))
        .limit(1)
      return row ?? null
    },
    countAttemptsByScenario: async (scenarioIds) => {
      const counts = new Map<string, number>()
      if (scenarioIds.length === 0) return counts
      const rows = await db
        .select({
          scenarioId: chartQuestAttempts.scenarioId,
          total: sql<number>`count(*)::int`
        })
        .from(chartQuestAttempts)
        .where(inArray(chartQuestAttempts.scenarioId, [...scenarioIds]))
        .groupBy(chartQuestAttempts.scenarioId)
      for (const row of rows) {
        counts.set(row.scenarioId, Number(row.total) || 0)
      }
      return counts
    },
    findUserAttemptsForScenarios: async (userId, scenarioIds) => {
      const map = new Map<string, QuestAttemptRecord>()
      if (scenarioIds.length === 0) return map
      const rows = await db
        .select()
        .from(chartQuestAttempts)
        .where(
          and(
            eq(chartQuestAttempts.userId, userId),
            inArray(chartQuestAttempts.scenarioId, [...scenarioIds])
          )
        )
      for (const row of rows) {
        map.set(row.scenarioId, row)
      }
      return map
    },
    findUserAttemptForScenario: async (userId, scenarioId) => {
      const [row] = await db
        .select()
        .from(chartQuestAttempts)
        .where(
          and(
            eq(chartQuestAttempts.userId, userId),
            eq(chartQuestAttempts.scenarioId, scenarioId)
          )
        )
        .limit(1)
      return row ?? null
    },
    findAttemptById: async (attemptId) => {
      const [row] = await db
        .select()
        .from(chartQuestAttempts)
        .where(eq(chartQuestAttempts.id, attemptId))
        .limit(1)
      return row ?? null
    },
    countIpAttemptsForScenario: async (scenarioId, ipHash, since) => {
      const conditions = [
        eq(chartQuestAttempts.scenarioId, scenarioId),
        eq(chartQuestAttempts.ipHash, ipHash)
      ]
      if (since) {
        conditions.push(gte(chartQuestAttempts.createdAt, since))
      }
      const [row] = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(chartQuestAttempts)
        .where(and(...conditions))
      return Number(row?.total ?? 0)
    },
    hasCuratorViewedScenario: async (scenarioId, userId) => {
      const [row] = await db
        .select({ scenarioId: chartQuestCuratorViews.scenarioId })
        .from(chartQuestCuratorViews)
        .where(
          and(
            eq(chartQuestCuratorViews.scenarioId, scenarioId),
            eq(chartQuestCuratorViews.userId, userId)
          )
        )
        .limit(1)
      return Boolean(row)
    },
    insertAttempt: async (record) => {
      const [inserted] = await db
        .insert(chartQuestAttempts)
        .values(record)
        .returning()
      return inserted!
    },
    insertGuestAttemptLocked: async (params) =>
      db.transaction(async (tx) => {
        const lockKey = `${params.scenarioId}:${params.ipHash}`
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`)
        const [counts] = await tx
          .select({
            total: sql<number>`count(*)::int`,
            hourly: sql<number>`count(*) FILTER (WHERE ${chartQuestAttempts.createdAt} >= ${params.oneHourAgo})::int`
          })
          .from(chartQuestAttempts)
          .where(
            and(
              eq(chartQuestAttempts.scenarioId, params.scenarioId),
              eq(chartQuestAttempts.ipHash, params.ipHash)
            )
          )
        const hourlyCount = Number(counts?.hourly ?? 0)
        if (hourlyCount >= params.hourlyCap) {
          return { ok: false as const, reason: "hourly_cap" as const }
        }
        const totalCount = Number(counts?.total ?? 0)
        const isFirstGuestForIp = totalCount === 0
        const record = params.buildRecord(isFirstGuestForIp)
        const [inserted] = await tx
          .insert(chartQuestAttempts)
          .values(record)
          .returning()
        return { ok: true as const, record: inserted!, isFirstGuestForIp }
      }),
    claimGuestAttempt: async (params) => {
      const [updated] = await db
        .update(chartQuestAttempts)
        .set({
          userId: params.userId,
          claimedAt: params.claimedAt,
          guestClaimTokenHash: null,
          isVerifiedOfficial: params.isVerifiedOfficial,
          questPhiPoints: params.questPhiPoints
        })
        .where(
          and(
            eq(chartQuestAttempts.id, params.attemptId),
            isNull(chartQuestAttempts.userId),
            eq(chartQuestAttempts.guestClaimTokenHash, params.tokenHash)
          )
        )
        .returning()
      return updated ?? null
    },
    listScenarioAttemptsWithHandles: async (scenarioId) => {
      const rows = await db
        .select({
          attempt: chartQuestAttempts,
          userName: users.name,
          discordUsername: users.discordUsername,
          telegramUsername: users.telegramUsername
        })
        .from(chartQuestAttempts)
        .leftJoin(users, eq(chartQuestAttempts.userId, users.id))
        .where(eq(chartQuestAttempts.scenarioId, scenarioId))
        .orderBy(
          desc(chartQuestAttempts.compositeScore),
          asc(chartQuestAttempts.brierScore),
          asc(chartQuestAttempts.createdAt)
        )
      return rows.map((row) => ({
        attempt: row.attempt,
        handle: row.discordUsername || row.telegramUsername || row.userName || "Guest"
      }))
    },
    listDebriefComments: async (scenarioId) => {
      const rows = await db
        .select({
          id: chartQuestDebriefComments.id,
          scenarioId: chartQuestDebriefComments.scenarioId,
          userId: chartQuestDebriefComments.userId,
          attemptId: chartQuestDebriefComments.attemptId,
          body: chartQuestDebriefComments.body,
          createdAt: chartQuestDebriefComments.createdAt,
          userName: users.name,
          discordUsername: users.discordUsername,
          telegramUsername: users.telegramUsername,
          action: chartQuestAttempts.action,
          outcome: chartQuestAttempts.outcome,
          simulatedR: chartQuestAttempts.simulatedR,
          compositeScore: chartQuestAttempts.compositeScore
        })
        .from(chartQuestDebriefComments)
        .innerJoin(users, eq(chartQuestDebriefComments.userId, users.id))
        .innerJoin(
          chartQuestAttempts,
          eq(chartQuestDebriefComments.attemptId, chartQuestAttempts.id)
        )
        .where(eq(chartQuestDebriefComments.scenarioId, scenarioId))
        .orderBy(desc(chartQuestDebriefComments.createdAt))
        .limit(100)
      return rows.map((row) => ({
        id: row.id,
        scenarioId: row.scenarioId,
        userId: row.userId,
        handle: row.discordUsername || row.telegramUsername || row.userName || "Trader",
        attemptId: row.attemptId,
        action: row.action,
        outcome: row.outcome,
        simulatedR: row.simulatedR,
        compositeScore: row.compositeScore,
        body: row.body,
        createdAt: row.createdAt
      }))
    },
    insertDebriefComment: async (comment) => {
      const [inserted] = await db
        .insert(chartQuestDebriefComments)
        .values(comment)
        .returning()
      const [meta] = await db
        .select({
          userName: users.name,
          discordUsername: users.discordUsername,
          telegramUsername: users.telegramUsername,
          action: chartQuestAttempts.action,
          outcome: chartQuestAttempts.outcome,
          simulatedR: chartQuestAttempts.simulatedR,
          compositeScore: chartQuestAttempts.compositeScore
        })
        .from(chartQuestAttempts)
        .innerJoin(users, eq(users.id, comment.userId))
        .where(eq(chartQuestAttempts.id, comment.attemptId))
        .limit(1)
      return {
        id: inserted!.id,
        scenarioId: inserted!.scenarioId,
        userId: inserted!.userId,
        handle: meta?.discordUsername || meta?.telegramUsername || meta?.userName || "Trader",
        attemptId: inserted!.attemptId,
        action: meta!.action,
        outcome: meta!.outcome,
        simulatedR: meta!.simulatedR,
        compositeScore: meta!.compositeScore,
        body: inserted!.body,
        createdAt: inserted!.createdAt
      }
    },
    listUserRecentAttemptsWithScenarios: async (userId, limit) => {
      const rows = await db
        .select({
          attempt: chartQuestAttempts,
          slug: chartQuestScenarios.slug,
          title: chartQuestScenarios.title,
          kind: chartQuestScenarios.kind,
          activeDateKey: chartQuestScenarios.activeDateKey,
          symbol: sql<string>`${chartQuestScenarios.sealedPayload}->>'symbol'`,
          assetClass: sql<QuestSealedPayload["assetClass"]>`${chartQuestScenarios.sealedPayload}->>'assetClass'`,
          regimeTag: sql<string>`${chartQuestScenarios.sealedPayload}->>'regimeTag'`,
          optimalRegime: sql<QuestSealedPayload["optimalRegime"]>`${chartQuestScenarios.sealedPayload}->>'optimalRegime'`
        })
        .from(chartQuestAttempts)
        .innerJoin(
          chartQuestScenarios,
          eq(chartQuestAttempts.scenarioId, chartQuestScenarios.id)
        )
        .where(eq(chartQuestAttempts.userId, userId))
        .orderBy(
          sql`COALESCE(${chartQuestAttempts.claimedAt}, ${chartQuestAttempts.createdAt}) DESC`
        )
        .limit(limit)
      return rows.map((row) => ({
        attempt: row.attempt,
        scenario: {
          slug: row.slug,
          title: row.title,
          kind: row.kind,
          activeDateKey: row.activeDateKey,
          symbol: row.symbol,
          assetClass: row.assetClass,
          regimeTag: row.regimeTag,
          optimalRegime: row.optimalRegime
        }
      }))
    },
    findOwnedPlaybook: async (playbookId, userId) => {
      const [row] = await db
        .select({ id: tradingPlaybooks.id, userId: tradingPlaybooks.userId })
        .from(tradingPlaybooks)
        .where(
          and(eq(tradingPlaybooks.id, playbookId), eq(tradingPlaybooks.userId, userId))
        )
        .limit(1)
      return row ?? null
    },
    upsertPlaybookStudyCase: async (input) => {
      const [row] = await db
        .insert(playbookQuestStudyCases)
        .values({
          id: input.id,
          playbookId: input.playbookId,
          attemptId: input.attemptId,
          userId: input.userId,
          lessonNote: input.lessonNote,
          createdAt: input.createdAt
        })
        .onConflictDoUpdate({
          target: [playbookQuestStudyCases.playbookId, playbookQuestStudyCases.attemptId],
          set: { lessonNote: input.lessonNote }
        })
        .returning()
      return row!
    },
    insertFunnelEvent: async (event) => {
      await db.insert(chartQuestFunnelEvents).values(event)
    },
    findUserByTelegramId: async (telegramUserId) => {
      const [row] = await db
        .select({
          id: users.id,
          name: users.name,
          discordUsername: users.discordUsername,
          telegramUsername: users.telegramUsername
        })
        .from(users)
        .where(eq(users.telegramUserId, telegramUserId))
        .limit(1)
      if (!row) return null
      return {
        id: row.id,
        handle: row.telegramUsername || row.discordUsername || row.name
      }
    },
    onOfficialAttemptRecorded: deps.onOfficialAttemptRecorded,
    loadUserQuestStats: deps.loadUserQuestStats
  }
}
