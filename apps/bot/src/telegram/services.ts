import { and, count, desc, eq, gte, ilike, inArray, isNotNull, lt, or, sql } from "drizzle-orm"
import {
  type PharkDatabase,
  chartQuestAttempts,
  chartQuestScenarios,
  resources,
  roles,
  telegramSchedulerSettings,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  tradingPlans,
  userGamificationProfiles,
  userRoles,
  users,
  weeklyChallengeParticipants,
  weeklyChallenges
} from "@phark/db"
import {
  computeUserGamification,
  evaluateWeeklyChallenge,
  getCurrentPeriodKey,
  getRotatingWeeklyChallengeTemplates,
  toDayKey,
  toMonthKey,
  toWeekKey,
  type GamificationChartQuestInput,
  type GamificationSummary,
  type QuestDifficulty,
  type QuestKind,
  type QuestOutcome,
  type WeeklyChallengeRuleType
} from "@phark/shared"
import type { ResolvedMember, SchedulerSettingsRecord } from "./types"
import { getPeriodStartWib } from "./utils"

const VALID_MTF_PHASES = new Set(["htf", "mtf", "ltf"])

export interface CompactQuestAttemptRow {
  readonly id: string
  readonly userId?: string | null
  readonly scenarioId: string
  readonly scenarioKind: QuestKind
  readonly activeDateKey: string | null
  readonly createdAt: Date
  readonly claimedAt: Date | null
  readonly processScore: number
  readonly calibrationScore: number
  readonly outcomeScore: number
  readonly simulatedR: number
  readonly outcome: QuestOutcome
  readonly brierScore: number | null
  readonly timeframesViewed: string[]
}

export interface BotPublicDailyQuest {
  readonly id: string
  readonly slug: string
  readonly questNumber: number | null
  readonly title: string
  readonly difficulty: QuestDifficulty
  readonly activeDateKey: string | null
  readonly sessionLabel: string | null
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

export function mapCompactQuestAttemptToGamificationInput(
  row: CompactQuestAttemptRow
): GamificationChartQuestInput {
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

export async function loadUserQuestAttemptsFromDb(
  db: PharkDatabase,
  userId: string
): Promise<GamificationChartQuestInput[]> {
  const rows = await db
    .select(compactQuestAttemptSelection)
    .from(chartQuestAttempts)
    .innerJoin(chartQuestScenarios, eq(chartQuestAttempts.scenarioId, chartQuestScenarios.id))
    .where(
      and(
        eq(chartQuestAttempts.userId, userId),
        eq(chartQuestAttempts.isVerifiedOfficial, true)
      )
    )
  return rows.map(mapCompactQuestAttemptToGamificationInput)
}

export async function loadActiveDailyQuest(
  db: PharkDatabase,
  now: Date = new Date()
): Promise<BotPublicDailyQuest | null> {
  const todayUtcKey = toDayKey(now)
  const publicDailySelection = {
    id: chartQuestScenarios.id,
    slug: chartQuestScenarios.slug,
    questNumber: chartQuestScenarios.questNumber,
    title: chartQuestScenarios.title,
    difficulty: chartQuestScenarios.difficulty,
    activeDateKey: chartQuestScenarios.activeDateKey,
    sessionLabel: sql<string | null>`${chartQuestScenarios.blindPayload}->>'sessionLabel'`
  }

  const [todayRow] = await db
    .select(publicDailySelection)
    .from(chartQuestScenarios)
    .where(
      and(
        eq(chartQuestScenarios.kind, "daily"),
        eq(chartQuestScenarios.status, "published"),
        eq(chartQuestScenarios.visibility, "public"),
        eq(chartQuestScenarios.activeDateKey, todayUtcKey)
      )
    )
    .limit(1)
  if (todayRow) return todayRow

  const [latestRow] = await db
    .select(publicDailySelection)
    .from(chartQuestScenarios)
    .where(
      and(
        eq(chartQuestScenarios.kind, "daily"),
        eq(chartQuestScenarios.status, "published"),
        eq(chartQuestScenarios.visibility, "public")
      )
    )
    .orderBy(desc(chartQuestScenarios.publishedAt), desc(chartQuestScenarios.createdAt))
    .limit(1)
  return latestRow ?? null
}

export async function resolveTelegramMember(
  db: PharkDatabase,
  tgUserId: string
): Promise<ResolvedMember | null> {
  const [user] = await db.select().from(users).where(eq(users.telegramUserId, tgUserId)).limit(1)
  if (!user) return null
  const assigned = await db
    .select({ role: roles })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, user.id))
  const memberRoles = assigned.map((a) => a.role)
  return {
    user,
    roles: memberRoles,
    roleIds: memberRoles.map((r) => r.id),
    isAdmin: memberRoles.some((r) => r.isAdmin),
    isMentor: memberRoles.some((r) => r.isMentor || r.isAdmin),
    handle: user.telegramUsername || user.discordUsername || user.name
  }
}

export async function findMemberByHandle(
  db: PharkDatabase,
  rawHandle: string
): Promise<typeof users.$inferSelect | null> {
  const target = rawHandle.replace(/^@/, "").trim()
  if (!target) return null
  const [matched] = await db
    .select()
    .from(users)
    .where(
      or(
        ilike(users.telegramUsername, target),
        ilike(users.discordUsername, target),
        ilike(users.name, target)
      )
    )
    .limit(1)
  return matched ?? null
}

export async function ensureWeekChallengesSeededDb(
  db: PharkDatabase,
  weekKey: string
): Promise<void> {
  const existing = await db
    .select({ id: weeklyChallenges.id })
    .from(weeklyChallenges)
    .where(and(eq(weeklyChallenges.weekKey, weekKey), eq(weeklyChallenges.isSystem, true)))
    .limit(1)
  if (existing.length > 0) return

  const templates = getRotatingWeeklyChallengeTemplates(weekKey)
  for (const tpl of templates) {
    await db
      .insert(weeklyChallenges)
      .values({
        id: `wch_${weekKey}_${tpl.slug}`,
        weekKey,
        slug: tpl.slug,
        titleId: tpl.titleId,
        titleEn: tpl.titleEn,
        descriptionId: tpl.descriptionId,
        descriptionEn: tpl.descriptionEn,
        ruleType: tpl.ruleType,
        target: tpl.target,
        difficulty: tpl.difficulty,
        rewardPoints: tpl.rewardPoints,
        isSystem: true
      })
      .onConflictDoNothing()
  }
}

export async function syncUserGamificationFromBot(
  db: PharkDatabase,
  userId: string
): Promise<{
  summary: GamificationSummary
  rankedUp: boolean
  newBadges: string[]
} | null> {
  const [[userRow], existingProfiles] = await Promise.all([
    db.select().from(users).where(eq(users.id, userId)).limit(1),
    db
      .select()
      .from(userGamificationProfiles)
      .where(eq(userGamificationProfiles.userId, userId))
      .limit(1)
  ])
  if (!userRow) return null

  let profile = existingProfiles[0]
  if (!profile) {
    const [created] = await db
      .insert(userGamificationProfiles)
      .values({
        userId,
        leaderboardOptIn: true,
        bio: null,
        lastNotifiedRankLevel: 1,
        notifiedBadgeIds: [],
        readResourceIds: [],
        resourceReadDates: {}
      })
      .onConflictDoNothing()
      .returning()
    profile =
      created ??
      (
        await db
          .select()
          .from(userGamificationProfiles)
          .where(eq(userGamificationProfiles.userId, userId))
          .limit(1)
      )[0]
  }

  const now = new Date()
  const todayKey = toDayKey(now)
  const currentWeekKey = toWeekKey(now)
  const currentMonthPrefix = toMonthKey(now)
  const weekLookback = new Date(getPeriodStartWib("week", now).getTime() - 24 * 60 * 60 * 1000)
  const dayLookback = new Date(now.getTime() - 48 * 60 * 60 * 1000)

  const [
    userTrades,
    userPlans,
    publishedResourceCountRows,
    recentCommunityPlans,
    recentCommunityTrades,
    userCountRows,
    userChallengeLinks,
    userQuestAttempts
  ] = await Promise.all([
    db.select().from(tradeJournals).where(eq(tradeJournals.userId, userId)),
    db.select().from(tradingPlans).where(eq(tradingPlans.userId, userId)),
    db
      .select({ total: count() })
      .from(resources)
      .where(eq(resources.isPublished, true)),
    db
      .select({
        userId: tradingPlans.userId,
        periodType: tradingPlans.periodType,
        periodKey: tradingPlans.periodKey,
        reviewOutcome: tradingPlans.reviewOutcome,
        createdAt: tradingPlans.createdAt,
        reviewedAt: tradingPlans.reviewedAt
      })
      .from(tradingPlans)
      .where(
        or(
          gte(tradingPlans.createdAt, weekLookback),
          gte(tradingPlans.reviewedAt, dayLookback),
          eq(tradingPlans.periodKey, todayKey),
          eq(tradingPlans.periodKey, currentWeekKey)
        )
      ),
    db
      .select({ userId: tradeJournals.userId, openedAt: tradeJournals.openedAt })
      .from(tradeJournals)
      .where(gte(tradeJournals.openedAt, weekLookback)),
    db.select({ total: count() }).from(users),
    db
      .select()
      .from(weeklyChallengeParticipants)
      .where(eq(weeklyChallengeParticipants.userId, userId)),
    loadUserQuestAttemptsFromDb(db, userId)
  ])

  const linkedChallengeIds = Array.from(new Set(userChallengeLinks.map((c) => c.challengeId)))
  const tradeIds = userTrades.map((t) => t.id)
  const [charts, reviews, linkedChallenges] = await Promise.all([
    tradeIds.length > 0
      ? db
          .select({ journalId: tradeJournalCharts.journalId, phase: tradeJournalCharts.phase })
          .from(tradeJournalCharts)
          .where(inArray(tradeJournalCharts.journalId, tradeIds))
      : Promise.resolve([]),
    tradeIds.length > 0
      ? db
          .select({
            id: tradeReviews.id,
            journalId: tradeReviews.journalId,
            disciplineScore: tradeReviews.disciplineScore,
            createdAt: tradeReviews.createdAt
          })
          .from(tradeReviews)
          .where(inArray(tradeReviews.journalId, tradeIds))
      : Promise.resolve([]),
    linkedChallengeIds.length > 0
      ? db
          .select()
          .from(weeklyChallenges)
          .where(inArray(weeklyChallenges.id, linkedChallengeIds))
      : Promise.resolve([])
  ])

  const phaseMap = new Map<string, string[]>()
  for (const c of charts) {
    const arr = phaseMap.get(c.journalId) ?? []
    arr.push(c.phase)
    phaseMap.set(c.journalId, arr)
  }

  let todayPlanAndReviewCount = 0
  let todayUserParticipated = false
  let weekPlanAndJournalCount = 0
  let weekUserParticipated = false

  for (const p of recentCommunityPlans) {
    const createdDay = toDayKey(p.createdAt)
    const createdWeek = toWeekKey(p.createdAt)
    const reviewedDay = p.reviewedAt ? toDayKey(p.reviewedAt) : null
    if ((p.periodType === "daily" && p.periodKey === todayKey) || createdDay === todayKey) {
      todayPlanAndReviewCount += 1
      if (p.userId === userId) todayUserParticipated = true
    }
    if (p.reviewOutcome !== "pending" && (reviewedDay === todayKey || p.periodKey === todayKey)) {
      todayPlanAndReviewCount += 1
      if (p.userId === userId) todayUserParticipated = true
    }
    if (createdWeek === currentWeekKey || (p.periodType === "weekly" && p.periodKey === currentWeekKey)) {
      weekPlanAndJournalCount += 1
      if (p.userId === userId) weekUserParticipated = true
    }
  }
  for (const tr of recentCommunityTrades) {
    if (toWeekKey(tr.openedAt) === currentWeekKey) {
      weekPlanAndJournalCount += 1
      if (tr.userId === userId) weekUserParticipated = true
    }
  }

  const tradeInputs = userTrades.map((tr) => ({
    id: tr.id,
    openedAt: tr.openedAt,
    rMultiple: tr.rMultiple,
    reviewStatus: tr.reviewStatus,
    metadata: tr.metadata ?? null,
    chartPhases: phaseMap.get(tr.id) ?? []
  }))
  const planInputs = userPlans.map((p) => ({
    id: p.id,
    periodType: p.periodType,
    periodKey: p.periodKey,
    symbol: p.symbol,
    bias: p.bias,
    version: p.version,
    reviewOutcome: p.reviewOutcome,
    createdAt: p.createdAt,
    reviewedAt: p.reviewedAt,
    keyLevels: p.keyLevels,
    invalidation: p.invalidation,
    executionTrigger: p.executionTrigger
  }))

  const challengeMap = new Map(linkedChallenges.map((c) => [c.id, c]))
  const completedChallengeRewards: { rewardPoints: number; completedInCurrentMonth: boolean }[] = []
  for (const link of userChallengeLinks) {
    const ch = challengeMap.get(link.challengeId)
    if (!ch) continue
    const ev = evaluateWeeklyChallenge(
      ch.ruleType as WeeklyChallengeRuleType,
      ch.target,
      ch.weekKey,
      tradeInputs,
      planInputs,
      userQuestAttempts
    )
    if (ev.completed || link.completedAt) {
      completedChallengeRewards.push({
        rewardPoints: ch.rewardPoints,
        completedInCurrentMonth: ch.weekKey.startsWith(currentMonthPrefix)
      })
    }
  }

  const totalPublishedResources = Number(publishedResourceCountRows[0]?.total ?? 0)
  const totalUsersCount = Number(userCountRows[0]?.total ?? 1)

  const summary = computeUserGamification({
    hasDiscord: Boolean(userRow.discordUserId),
    hasTelegram: Boolean(userRow.telegramUserId),
    readResourceIds: profile?.readResourceIds ?? [],
    resourceReadDates: profile?.resourceReadDates ?? {},
    totalAvailableResources: totalPublishedResources,
    trades: tradeInputs,
    reviews,
    plans: planInputs,
    communityActivity: {
      todayPlanAndReviewCount,
      todayUserParticipated,
      weekPlanAndJournalCount,
      weekUserParticipated,
      activeMemberCount: Math.max(1, totalUsersCount)
    },
    completedChallengeRewards,
    chartQuestAttempts: userQuestAttempts,
    now
  })

  let rankedUp = false
  const newlyEarnedLabels: string[] = []

  if (profile) {
    const earnedTierKeys: string[] = []
    const prevNotifiedSet = new Set(profile.notifiedBadgeIds)
    for (const b of summary.badges) {
      for (const tier of b.tiers) {
        if (!tier.completed) continue
        const tierKey = `${b.id}:t${tier.level}`
        earnedTierKeys.push(tierKey)
        if (!prevNotifiedSet.has(tierKey) && !(tier.level === 1 && prevNotifiedSet.has(b.id))) {
          newlyEarnedLabels.push(`${b.titleId} · Tier ${tier.roman} (${tier.name})`)
        }
      }
    }
    rankedUp = summary.rank.level > profile.lastNotifiedRankLevel
    if (rankedUp || newlyEarnedLabels.length > 0) {
      await db
        .update(userGamificationProfiles)
        .set({
          lastNotifiedRankLevel: Math.max(profile.lastNotifiedRankLevel, summary.rank.level),
          notifiedBadgeIds: Array.from(new Set([...profile.notifiedBadgeIds, ...earnedTierKeys])),
          updatedAt: new Date()
        })
        .where(eq(userGamificationProfiles.userId, userId))
    }
  }

  return { summary, rankedUp, newBadges: newlyEarnedLabels }
}

export async function findMatchingDailyPlanId(
  db: PharkDatabase,
  userId: string,
  symbol: string
): Promise<string | null> {
  const todayKey = getCurrentPeriodKey("daily")
  const dailyPlans = await db
    .select({ id: tradingPlans.id, symbol: tradingPlans.symbol })
    .from(tradingPlans)
    .where(
      and(
        eq(tradingPlans.userId, userId),
        eq(tradingPlans.periodType, "daily"),
        eq(tradingPlans.periodKey, todayKey)
      )
    )
    .orderBy(desc(tradingPlans.updatedAt))
  const exact = dailyPlans.find((p) => p.symbol.toUpperCase() === symbol.toUpperCase())
  return exact?.id ?? null
}

export interface LeaderboardRowItem {
  userId: string
  handle: string
  rankRoman: string
  rankName: string
  phiPoints: number
  planAccuracyPct: number | null
  bestRMultiple: number | null
  totalR: number
  winrate: number
  tradesCount: number
  dailyStreak: number
}

export type LeaderboardCategory = "phi" | "accuracy" | "rr" | "streak"
export type LeaderboardPeriod = "month" | "all"

export async function buildLeaderboardRows(
  db: PharkDatabase,
  period: LeaderboardPeriod,
  category: LeaderboardCategory
): Promise<LeaderboardRowItem[]> {
  const [
    allUsers,
    allProfiles,
    allTrades,
    allCharts,
    allReviews,
    allPlans,
    publishedResources,
    allChallenges,
    allParticipants,
    allQuestAttemptRows
  ] = await Promise.all([
    db.select().from(users),
    db.select().from(userGamificationProfiles),
    db.select().from(tradeJournals),
    db
      .select({ journalId: tradeJournalCharts.journalId, phase: tradeJournalCharts.phase })
      .from(tradeJournalCharts),
    db
      .select({
        id: tradeReviews.id,
        journalId: tradeReviews.journalId,
        disciplineScore: tradeReviews.disciplineScore,
        createdAt: tradeReviews.createdAt
      })
      .from(tradeReviews),
    db.select().from(tradingPlans),
    db.select({ id: resources.id }).from(resources).where(eq(resources.isPublished, true)),
    db.select().from(weeklyChallenges),
    db.select().from(weeklyChallengeParticipants),
    db
      .select(compactQuestAttemptSelection)
      .from(chartQuestAttempts)
      .innerJoin(chartQuestScenarios, eq(chartQuestAttempts.scenarioId, chartQuestScenarios.id))
      .where(
        and(
          eq(chartQuestAttempts.isVerifiedOfficial, true),
          isNotNull(chartQuestAttempts.userId)
        )
      )
  ])

  const profileMap = new Map(allProfiles.map((p) => [p.userId, p]))
  const chartMap = new Map<string, string[]>()
  for (const c of allCharts) {
    const arr = chartMap.get(c.journalId) ?? []
    arr.push(c.phase)
    chartMap.set(c.journalId, arr)
  }
  const reviewMap = new Map<
    string,
    { id: string; journalId: string; disciplineScore: number; createdAt: Date }[]
  >()
  for (const r of allReviews) {
    const arr = reviewMap.get(r.journalId) ?? []
    arr.push(r)
    reviewMap.set(r.journalId, arr)
  }

  const tradesByUser = new Map<string, (typeof tradeJournals.$inferSelect)[]>()
  for (const t of allTrades) {
    const arr = tradesByUser.get(t.userId) ?? []
    arr.push(t)
    tradesByUser.set(t.userId, arr)
  }
  const plansByUser = new Map<string, (typeof tradingPlans.$inferSelect)[]>()
  for (const p of allPlans) {
    const arr = plansByUser.get(p.userId) ?? []
    arr.push(p)
    plansByUser.set(p.userId, arr)
  }
  const challengeMap = new Map(allChallenges.map((c) => [c.id, c]))
  const partsByUser = new Map<string, (typeof weeklyChallengeParticipants.$inferSelect)[]>()
  for (const pt of allParticipants) {
    const arr = partsByUser.get(pt.userId) ?? []
    arr.push(pt)
    partsByUser.set(pt.userId, arr)
  }
  const questAttemptsByUser = new Map<string, GamificationChartQuestInput[]>()
  for (const row of allQuestAttemptRows) {
    if (!row.userId) continue
    const arr = questAttemptsByUser.get(row.userId) ?? []
    arr.push(mapCompactQuestAttemptToGamificationInput(row))
    questAttemptsByUser.set(row.userId, arr)
  }

  const now = new Date()
  const monthStart = getPeriodStartWib("month", now)
  const currentMonthPrefix = toMonthKey(now)
  const rows: LeaderboardRowItem[] = []

  for (const u of allUsers) {
    const prof = profileMap.get(u.id)
    if (prof && !prof.leaderboardOptIn) continue

    const uTrades = tradesByUser.get(u.id) ?? []
    const uPlans = plansByUser.get(u.id) ?? []
    const uReviews = uTrades.flatMap((t) => reviewMap.get(t.id) ?? [])
    const uQuestAttempts = questAttemptsByUser.get(u.id) ?? []

    const tradeInputs = uTrades.map((tr) => ({
      id: tr.id,
      openedAt: tr.openedAt,
      rMultiple: tr.rMultiple,
      reviewStatus: tr.reviewStatus,
      metadata: tr.metadata ?? null,
      chartPhases: chartMap.get(tr.id) ?? []
    }))
    const planInputs = uPlans.map((p) => ({
      id: p.id,
      periodType: p.periodType,
      periodKey: p.periodKey,
      symbol: p.symbol,
      bias: p.bias,
      version: p.version,
      reviewOutcome: p.reviewOutcome,
      createdAt: p.createdAt,
      reviewedAt: p.reviewedAt,
      keyLevels: p.keyLevels,
      invalidation: p.invalidation,
      executionTrigger: p.executionTrigger
    }))

    const completedChallengeRewards: { rewardPoints: number; completedInCurrentMonth: boolean }[] = []
    for (const link of partsByUser.get(u.id) ?? []) {
      const ch = challengeMap.get(link.challengeId)
      if (!ch) continue
      const ev = evaluateWeeklyChallenge(
        ch.ruleType as WeeklyChallengeRuleType,
        ch.target,
        ch.weekKey,
        tradeInputs,
        planInputs,
        uQuestAttempts
      )
      if (ev.completed || link.completedAt) {
        completedChallengeRewards.push({
          rewardPoints: ch.rewardPoints,
          completedInCurrentMonth: ch.weekKey.startsWith(currentMonthPrefix)
        })
      }
    }

    const summary = computeUserGamification({
      hasDiscord: Boolean(u.discordUserId),
      hasTelegram: Boolean(u.telegramUserId),
      readResourceIds: prof?.readResourceIds ?? [],
      resourceReadDates: prof?.resourceReadDates ?? {},
      totalAvailableResources: publishedResources.length,
      trades: tradeInputs,
      reviews: uReviews,
      plans: planInputs,
      completedChallengeRewards,
      chartQuestAttempts: uQuestAttempts,
      now
    })

    const scopedTrades =
      period === "month" ? uTrades.filter((t) => t.openedAt >= monthStart) : uTrades
    const closed = scopedTrades.filter((t) => t.rMultiple !== null || t.netPnl !== null)
    const wins = closed.filter((t) => (t.rMultiple !== null ? t.rMultiple : (t.netPnl ?? 0)) > 0).length
    const totalR = Number(
      scopedTrades.reduce((acc, t) => acc + (t.rMultiple ?? 0), 0).toFixed(2)
    )
    const bestR = scopedTrades.reduce<number | null>(
      (best, t) => (t.rMultiple !== null ? (best === null ? t.rMultiple : Math.max(best, t.rMultiple)) : best),
      null
    )
    const winrate = closed.length > 0 ? Number(((wins / closed.length) * 100).toFixed(1)) : 0

    rows.push({
      userId: u.id,
      handle: u.telegramUsername || u.discordUsername || u.name,
      rankRoman: summary.rank.roman,
      rankName: summary.rank.name,
      phiPoints: period === "month" ? summary.monthlyPhiPoints : summary.phiPoints,
      planAccuracyPct: summary.stats.planAccuracyPct,
      bestRMultiple: bestR,
      totalR,
      winrate,
      tradesCount: scopedTrades.length,
      dailyStreak: summary.dailyStreak.current
    })
  }

  rows.sort((a, b) => {
    if (category === "accuracy") {
      return (b.planAccuracyPct ?? -1) - (a.planAccuracyPct ?? -1) || b.phiPoints - a.phiPoints
    }
    if (category === "rr") {
      return b.totalR - a.totalR || (b.bestRMultiple ?? -99) - (a.bestRMultiple ?? -99)
    }
    if (category === "streak") {
      return b.dailyStreak - a.dailyStreak || b.phiPoints - a.phiPoints
    }
    return b.phiPoints - a.phiPoints
  })

  return rows.slice(0, 10)
}

export interface WeeklyCommunitySummary {
  weekStart: Date
  weekEnd: Date
  totalTrades: number
  closedTrades: number
  activeTraders: number
  communityWinrate: number
  totalR: number
  totalPlans: number
  reviewedPlans: number
  mostTradedSymbol: string | null
  topPerformers: { handle: string; totalR: number; winrate: number; trades: number }[]
}

export async function getWeeklyCommunityReport(
  db: PharkDatabase,
  now: Date = new Date()
): Promise<WeeklyCommunitySummary> {
  const weekStart = getPeriodStartWib("week", now)
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000)

  const [weekTrades, weekPlans] = await Promise.all([
    db
      .select({
        userId: tradeJournals.userId,
        symbol: tradeJournals.symbol,
        rMultiple: tradeJournals.rMultiple,
        netPnl: tradeJournals.netPnl
      })
      .from(tradeJournals)
      .where(and(gte(tradeJournals.openedAt, weekStart), lt(tradeJournals.openedAt, weekEnd))),
    db
      .select({
        userId: tradingPlans.userId,
        reviewOutcome: tradingPlans.reviewOutcome
      })
      .from(tradingPlans)
      .where(and(gte(tradingPlans.createdAt, weekStart), lt(tradingPlans.createdAt, weekEnd)))
  ])

  const traderIds = Array.from(new Set(weekTrades.map((t) => t.userId)))
  const traderRows =
    traderIds.length > 0
      ? await db
          .select({
            id: users.id,
            name: users.name,
            telegramUsername: users.telegramUsername,
            discordUsername: users.discordUsername
          })
          .from(users)
          .where(inArray(users.id, traderIds))
      : []

  const userMap = new Map(traderRows.map((u) => [u.id, u]))

  const activeSet = new Set<string>()
  const symbolCounts = new Map<string, number>()
  const byUser = new Map<string, { totalR: number; wins: number; closed: number; total: number }>()

  let closedTrades = 0
  let totalWins = 0
  let totalR = 0

  for (const t of weekTrades) {
    activeSet.add(t.userId)
    symbolCounts.set(t.symbol, (symbolCounts.get(t.symbol) ?? 0) + 1)
    const bucket = byUser.get(t.userId) ?? { totalR: 0, wins: 0, closed: 0, total: 0 }
    bucket.total += 1
    const hasOutcome = t.rMultiple !== null || t.netPnl !== null
    if (hasOutcome) {
      closedTrades += 1
      bucket.closed += 1
      const score = t.rMultiple !== null ? t.rMultiple : (t.netPnl ?? 0)
      if (score > 0) {
        totalWins += 1
        bucket.wins += 1
      }
    }
    if (t.rMultiple !== null) {
      totalR += t.rMultiple
      bucket.totalR += t.rMultiple
    }
    byUser.set(t.userId, bucket)
  }
  for (const p of weekPlans) {
    activeSet.add(p.userId)
  }

  let mostTradedSymbol: string | null = null
  let topCount = 0
  for (const [sym, cnt] of symbolCounts.entries()) {
    if (cnt > topCount) {
      topCount = cnt
      mostTradedSymbol = sym
    }
  }

  const topPerformers = Array.from(byUser.entries())
    .map(([uid, stat]) => {
      const u = userMap.get(uid)
      const handle = u?.telegramUsername || u?.discordUsername || u?.name || "Trader"
      return {
        handle,
        totalR: Number(stat.totalR.toFixed(2)),
        winrate: stat.closed > 0 ? Number(((stat.wins / stat.closed) * 100).toFixed(1)) : 0,
        trades: stat.total
      }
    })
    .sort((a, b) => b.totalR - a.totalR || b.winrate - a.winrate)
    .slice(0, 5)

  return {
    weekStart,
    weekEnd,
    totalTrades: weekTrades.length,
    closedTrades,
    activeTraders: activeSet.size,
    communityWinrate: closedTrades > 0 ? Number(((totalWins / closedTrades) * 100).toFixed(1)) : 0,
    totalR: Number(totalR.toFixed(2)),
    totalPlans: weekPlans.length,
    reviewedPlans: weekPlans.filter((p) => p.reviewOutcome !== "pending").length,
    mostTradedSymbol,
    topPerformers
  }
}

export async function getSchedulerSettings(db: PharkDatabase): Promise<SchedulerSettingsRecord> {
  const [existing] = await db
    .select()
    .from(telegramSchedulerSettings)
    .where(eq(telegramSchedulerSettings.id, "default"))
    .limit(1)
  if (existing) return existing

  const [created] = await db
    .insert(telegramSchedulerSettings)
    .values({
      id: "default",
      targetChatId: null,
      targetThreadId: null,
      weeklyReportEnabled: true,
      weeklyReportDay: 0,
      weeklyReportHourWib: 20,
      challengeAnnounceEnabled: true,
      challengeAnnounceHourWib: 8,
      newsAlertEnabled: true,
      newsAlertMinutesBefore: 30,
      newsAlertCurrencies: ["USD", "EUR", "GBP", "JPY", "AUD", "CAD"],
      dailyReminderEnabled: true
    })
    .onConflictDoNothing()
    .returning()

  if (created) return created

  const [refetched] = await db
    .select()
    .from(telegramSchedulerSettings)
    .where(eq(telegramSchedulerSettings.id, "default"))
    .limit(1)
  return refetched
}

export async function updateSchedulerSettings(
  db: PharkDatabase,
  patch: Partial<{
    targetChatId: string | null
    targetThreadId: number | null
    weeklyReportEnabled: boolean
    weeklyReportDay: number
    weeklyReportHourWib: number
    challengeAnnounceEnabled: boolean
    challengeAnnounceHourWib: number
    newsAlertEnabled: boolean
    newsAlertMinutesBefore: number
    newsAlertCurrencies: string[]
    dailyReminderEnabled: boolean
    updatedBy: string | null
  }>
): Promise<SchedulerSettingsRecord> {
  await getSchedulerSettings(db)
  const [updated] = await db
    .update(telegramSchedulerSettings)
    .set({
      ...patch,
      updatedAt: new Date()
    })
    .where(eq(telegramSchedulerSettings.id, "default"))
    .returning()
  return updated
}

export async function resolveBroadcastTargetChats(
  db: PharkDatabase,
  settings: SchedulerSettingsRecord
): Promise<{ chatId: string; threadId?: number }[]> {
  if (settings.targetChatId) {
    return [
      {
        chatId: settings.targetChatId,
        threadId: settings.targetThreadId ?? undefined
      }
    ]
  }
  const allRoles = await db.select().from(roles)
  const uniqueChats = Array.from(
    new Set(allRoles.map((r) => r.broadcastTelegramChatId).filter(Boolean) as string[])
  )
  return uniqueChats.map((chatId) => ({ chatId }))
}
