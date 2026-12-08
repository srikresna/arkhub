import { Effect } from "effect"
import { and, eq, gte, inArray, lt, or, sql } from "drizzle-orm"
import {
  DbService,
  resources,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  tradingPlans,
  userGamificationProfiles,
  userNotifications,
  users,
  weeklyChallengeParticipants,
  weeklyChallenges
} from "@phark/db"
import {
  computeUserGamification,
  evaluateWeeklyChallenge,
  getIsoWeekStartUtc,
  toDayKey,
  toMonthKey,
  toWeekKey,
  type GamificationCommunityActivityInput,
  type PlanAdherence,
  type TradeMetadata,
  type WeeklyChallengeRuleType
} from "@phark/shared"
import { JobQueueService } from "./jobs"

const COMMUNITY_CACHE_TTL_MS = 30_000

export interface CommunityActivitySnapshot {
  todayKey: string
  currentWeekKey: string
  activeMemberCount: number
  publishedResourceCount: number
  todayPlanAndReviewCount: number
  todayParticipantIds: Set<string>
  weekPlanAndJournalCount: number
  weekParticipantIds: Set<string>
}

interface CachedCommunitySnapshot {
  snapshot: CommunityActivitySnapshot
  cachedAtMs: number
  generation: number
}

let cacheGeneration = 0
let cachedCommunitySnapshot: CachedCommunitySnapshot | null = null
let inFlightCommunitySnapshot: Promise<CommunityActivitySnapshot> | null = null

export function invalidateGamificationCaches(): void {
  cacheGeneration += 1
  cachedCommunitySnapshot = null
  inFlightCommunitySnapshot = null
}

export function getGamificationCacheGeneration(): number {
  return cacheGeneration
}

export const tradeMetaFlagsSelection = {
  hasCompleteThesis: sql<boolean>`(
    btrim(coalesce(${tradeJournals.metadata}->>'bias', ''), E' \\t\\n\\r') <> ''
    AND btrim(coalesce(${tradeJournals.metadata}->>'narrative', ''), E' \\t\\n\\r') <> ''
    AND btrim(coalesce(${tradeJournals.metadata}->>'confluence', ''), E' \\t\\n\\r') <> ''
  )`,
  hasPsychReflection: sql<boolean>`(
    btrim(coalesce(${tradeJournals.metadata}->>'executionPsychology', ''), E' \\t\\n\\r') <> ''
    AND btrim(coalesce(${tradeJournals.metadata}->>'postExecutionNotes', ''), E' \\t\\n\\r') <> ''
  )`,
  planAdherence: sql<string | null>`${tradeJournals.metadata}->>'planAdherence'`,
  shareEnabled: sql<boolean>`coalesce((${tradeJournals.metadata}->'share'->>'enabled') = 'true', false)`,
  shareSlug: sql<string | null>`${tradeJournals.metadata}->'share'->>'slug'`
}

export const planStructuredSelection = {
  isStructured: sql<boolean>`(
    btrim(coalesce(${tradingPlans.keyLevels}, ''), E' \\t\\n\\r') <> ''
    AND btrim(coalesce(${tradingPlans.invalidation}, ''), E' \\t\\n\\r') <> ''
    AND btrim(coalesce(${tradingPlans.executionTrigger}, ''), E' \\t\\n\\r') <> ''
  )`
}

export function toSyntheticTradeMetadata(row: {
  hasCompleteThesis?: boolean
  hasPsychReflection?: boolean
  planAdherence: string | null
  shareEnabled?: boolean
  shareSlug?: string | null
}): TradeMetadata {
  const meta: {
    bias?: string
    narrative?: string
    confluence?: string
    executionPsychology?: string
    postExecutionNotes?: string
    planAdherence?: PlanAdherence
    share?: { enabled: boolean; slug: string }
  } = {}

  if (row.hasCompleteThesis) {
    meta.bias = "1"
    meta.narrative = "1"
    meta.confluence = "1"
  }
  if (row.hasPsychReflection) {
    meta.executionPsychology = "1"
    meta.postExecutionNotes = "1"
  }
  if (
    row.planAdherence === "aligned" ||
    row.planAdherence === "revised_plan" ||
    row.planAdherence === "off_plan" ||
    row.planAdherence === "no_plan"
  ) {
    meta.planAdherence = row.planAdherence
  }
  if (row.shareEnabled && row.shareSlug) {
    meta.share = { enabled: true, slug: row.shareSlug }
  }
  return meta
}

export function getCommunityActivityForUser(
  snapshot: CommunityActivitySnapshot,
  userId: string
): GamificationCommunityActivityInput {
  return {
    todayPlanAndReviewCount: snapshot.todayPlanAndReviewCount,
    todayUserParticipated: snapshot.todayParticipantIds.has(userId),
    weekPlanAndJournalCount: snapshot.weekPlanAndJournalCount,
    weekUserParticipated: snapshot.weekParticipantIds.has(userId),
    activeMemberCount: Math.max(1, snapshot.activeMemberCount)
  }
}

export function getCommunityActivitySnapshotEffect(now: Date = new Date()) {
  return Effect.gen(function* () {
    const todayKey = toDayKey(now)
    const currentWeekKey = toWeekKey(now)
    const nowMs = Date.now()
    const currentGen = cacheGeneration

    if (
      cachedCommunitySnapshot &&
      cachedCommunitySnapshot.generation === currentGen &&
      cachedCommunitySnapshot.snapshot.todayKey === todayKey &&
      cachedCommunitySnapshot.snapshot.currentWeekKey === currentWeekKey &&
      nowMs - cachedCommunitySnapshot.cachedAtMs < COMMUNITY_CACHE_TTL_MS
    ) {
      return cachedCommunitySnapshot.snapshot
    }

    if (inFlightCommunitySnapshot) {
      const shared = yield* Effect.tryPromise({
        try: () => inFlightCommunitySnapshot!,
        catch: () => null
      }).pipe(Effect.catchAll(() => Effect.succeed(null)))
      if (shared && shared.todayKey === todayKey && shared.currentWeekKey === currentWeekKey) {
        return shared
      }
    }

    const dbService = yield* DbService
    const weekStartUtc = getIsoWeekStartUtc(now)
    const nextWeekStartUtc = new Date(weekStartUtc.getTime() + 7 * 86_400_000)
    const todayStartUtc = new Date(`${todayKey}T00:00:00.000Z`)

    const fetchSnapshotPromise = (async (): Promise<CommunityActivitySnapshot> => {
      const [usersCountRows, resourcesCountRows, scopedPlans, weekTradeAgg] = await Promise.all([
        dbService.db.select({ total: sql<number>`count(*)::int` }).from(users),
        dbService.db
          .select({ total: sql<number>`count(*)::int` })
          .from(resources)
          .where(eq(resources.isPublished, true)),
        dbService.db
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
              gte(tradingPlans.createdAt, weekStartUtc),
              gte(tradingPlans.reviewedAt, todayStartUtc),
              eq(tradingPlans.periodKey, todayKey),
              and(
                eq(tradingPlans.periodType, "weekly"),
                eq(tradingPlans.periodKey, currentWeekKey)
              )
            )
          ),
        dbService.db
          .select({
            userId: tradeJournals.userId,
            tradeCount: sql<number>`count(*)::int`
          })
          .from(tradeJournals)
          .where(
            and(
              gte(tradeJournals.openedAt, weekStartUtc),
              lt(tradeJournals.openedAt, nextWeekStartUtc)
            )
          )
          .groupBy(tradeJournals.userId)
      ])

      let todayPlanAndReviewCount = 0
      const todayParticipantIds = new Set<string>()
      let weekPlanAndJournalCount = 0
      const weekParticipantIds = new Set<string>()

      for (const p of scopedPlans) {
        const createdDay = toDayKey(p.createdAt)
        const createdWeek = toWeekKey(p.createdAt)
        const reviewedDay = p.reviewedAt ? toDayKey(p.reviewedAt) : null

        if (p.periodType === "daily" && p.periodKey === todayKey) {
          todayPlanAndReviewCount += 1
          todayParticipantIds.add(p.userId)
        } else if (createdDay === todayKey) {
          todayPlanAndReviewCount += 1
          todayParticipantIds.add(p.userId)
        }

        if (
          p.reviewOutcome !== "pending" &&
          (reviewedDay === todayKey || p.periodKey === todayKey)
        ) {
          todayPlanAndReviewCount += 1
          todayParticipantIds.add(p.userId)
        }

        if (
          createdWeek === currentWeekKey ||
          (p.periodType === "weekly" && p.periodKey === currentWeekKey)
        ) {
          weekPlanAndJournalCount += 1
          weekParticipantIds.add(p.userId)
        }
      }

      for (const row of weekTradeAgg) {
        const cnt = Number(row.tradeCount) || 0
        if (cnt > 0) {
          weekPlanAndJournalCount += cnt
          weekParticipantIds.add(row.userId)
        }
      }

      const snapshot: CommunityActivitySnapshot = {
        todayKey,
        currentWeekKey,
        activeMemberCount: Math.max(1, Number(usersCountRows[0]?.total ?? 0)),
        publishedResourceCount: Number(resourcesCountRows[0]?.total ?? 0),
        todayPlanAndReviewCount,
        todayParticipantIds,
        weekPlanAndJournalCount,
        weekParticipantIds
      }

      if (cacheGeneration === currentGen) {
        cachedCommunitySnapshot = {
          snapshot,
          cachedAtMs: Date.now(),
          generation: currentGen
        }
      }
      return snapshot
    })()

    fetchSnapshotPromise.catch(() => {})
    inFlightCommunitySnapshot = fetchSnapshotPromise
    try {
      return yield* dbService.query(() => fetchSnapshotPromise, "gamificationCommunitySnapshot")
    } finally {
      if (inFlightCommunitySnapshot === fetchSnapshotPromise) {
        inFlightCommunitySnapshot = null
      }
    }
  }).pipe(Effect.withSpan("gamification.communitySnapshot"))
}

export function buildCommunityActivity(
  targetUserId: string,
  allUsersCount: number,
  allPlans: {
    userId: string
    periodType: string
    periodKey: string
    reviewOutcome: string
    createdAt: Date
    reviewedAt: Date | null
  }[],
  allTrades: { userId: string; openedAt: Date }[],
  now: Date
): GamificationCommunityActivityInput {
  const todayKey = toDayKey(now)
  const currentWeekKey = toWeekKey(now)

  let todayPlanAndReviewCount = 0
  let todayUserParticipated = false
  let weekPlanAndJournalCount = 0
  let weekUserParticipated = false

  for (const p of allPlans) {
    const createdDay = toDayKey(p.createdAt)
    const createdWeek = toWeekKey(p.createdAt)
    const reviewedDay = p.reviewedAt ? toDayKey(p.reviewedAt) : null

    if (p.periodType === "daily" && p.periodKey === todayKey) {
      todayPlanAndReviewCount += 1
      if (p.userId === targetUserId) todayUserParticipated = true
    } else if (createdDay === todayKey) {
      todayPlanAndReviewCount += 1
      if (p.userId === targetUserId) todayUserParticipated = true
    }

    if (p.reviewOutcome !== "pending" && (reviewedDay === todayKey || p.periodKey === todayKey)) {
      todayPlanAndReviewCount += 1
      if (p.userId === targetUserId) todayUserParticipated = true
    }

    if (
      createdWeek === currentWeekKey ||
      (p.periodType === "weekly" && p.periodKey === currentWeekKey)
    ) {
      weekPlanAndJournalCount += 1
      if (p.userId === targetUserId) weekUserParticipated = true
    }
  }

  for (const tr of allTrades) {
    const trWeek = toWeekKey(tr.openedAt)
    if (trWeek === currentWeekKey) {
      weekPlanAndJournalCount += 1
      if (tr.userId === targetUserId) weekUserParticipated = true
    }
  }

  return {
    todayPlanAndReviewCount,
    todayUserParticipated,
    weekPlanAndJournalCount,
    weekUserParticipated,
    activeMemberCount: Math.max(1, allUsersCount)
  }
}

export function syncUserMilestonesEffect(
  userId: string,
  options?: { markResourceId?: string; enqueueNotification?: boolean; readOnly?: boolean }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const jobs = yield* JobQueueService
    const isReadOnly = options?.readOnly === true
    const isMutationPath =
      !isReadOnly && options?.enqueueNotification !== false && !options?.markResourceId
    if (isMutationPath) {
      invalidateGamificationCaches()
    }

    const now = new Date()

    const [
      [userRow],
      existingProfiles,
      userTrades,
      userPlans,
      userChallengeLinks,
      communitySnapshot
    ] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select({
                id: users.id,
                name: users.name,
                locale: users.locale,
                image: users.image,
                discordUserId: users.discordUserId,
                discordUsername: users.discordUsername,
                telegramUserId: users.telegramUserId,
                telegramUsername: users.telegramUsername,
                createdAt: users.createdAt
              })
              .from(users)
              .where(eq(users.id, userId))
              .limit(1),
          "gamificationGetUser"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                userId: userGamificationProfiles.userId,
                leaderboardOptIn: userGamificationProfiles.leaderboardOptIn,
                bio: userGamificationProfiles.bio,
                lastNotifiedRankLevel: userGamificationProfiles.lastNotifiedRankLevel,
                notifiedBadgeIds: userGamificationProfiles.notifiedBadgeIds,
                readResourceIds: userGamificationProfiles.readResourceIds,
                resourceReadDates: userGamificationProfiles.resourceReadDates
              })
              .from(userGamificationProfiles)
              .where(eq(userGamificationProfiles.userId, userId))
              .limit(1),
          "gamificationGetProfile"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                id: tradeJournals.id,
                symbol: tradeJournals.symbol,
                assetClass: tradeJournals.assetClass,
                direction: tradeJournals.direction,
                openedAt: tradeJournals.openedAt,
                rMultiple: tradeJournals.rMultiple,
                reviewStatus: tradeJournals.reviewStatus,
                ...tradeMetaFlagsSelection
              })
              .from(tradeJournals)
              .where(eq(tradeJournals.userId, userId)),
          "gamificationGetTrades"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                id: tradingPlans.id,
                periodType: tradingPlans.periodType,
                periodKey: tradingPlans.periodKey,
                assetClass: tradingPlans.assetClass,
                symbol: tradingPlans.symbol,
                bias: tradingPlans.bias,
                version: tradingPlans.version,
                reviewOutcome: tradingPlans.reviewOutcome,
                createdAt: tradingPlans.createdAt,
                reviewedAt: tradingPlans.reviewedAt,
                ...planStructuredSelection
              })
              .from(tradingPlans)
              .where(eq(tradingPlans.userId, userId)),
          "gamificationGetPlans"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                challengeId: weeklyChallengeParticipants.challengeId,
                completedAt: weeklyChallengeParticipants.completedAt
              })
              .from(weeklyChallengeParticipants)
              .where(eq(weeklyChallengeParticipants.userId, userId)),
          "gamificationUserChallenges"
        ),
        getCommunityActivitySnapshotEffect(now)
      ],
      { concurrency: "unbounded" }
    )
    if (!userRow) return null

    let profile = existingProfiles[0]
    const nowIso = now.toISOString()

    if (!profile && !isReadOnly) {
      const initialReadDates = options?.markResourceId
        ? { [options.markResourceId]: nowIso }
        : {}
      const [created] = yield* dbService.query(
        (db) =>
          db
            .insert(userGamificationProfiles)
            .values({
              userId,
              leaderboardOptIn: true,
              bio: null,
              lastNotifiedRankLevel: 1,
              notifiedBadgeIds: [],
              readResourceIds: options?.markResourceId ? [options.markResourceId] : [],
              resourceReadDates: initialReadDates
            })
            .onConflictDoNothing()
            .returning({
              userId: userGamificationProfiles.userId,
              leaderboardOptIn: userGamificationProfiles.leaderboardOptIn,
              bio: userGamificationProfiles.bio,
              lastNotifiedRankLevel: userGamificationProfiles.lastNotifiedRankLevel,
              notifiedBadgeIds: userGamificationProfiles.notifiedBadgeIds,
              readResourceIds: userGamificationProfiles.readResourceIds,
              resourceReadDates: userGamificationProfiles.resourceReadDates
            }),
        "gamificationCreateProfile"
      )
      if (created) {
        profile = created
        if (options?.markResourceId) {
          invalidateGamificationCaches()
        }
      } else {
        profile = (yield* dbService.query(
          (db) =>
            db
              .select({
                userId: userGamificationProfiles.userId,
                leaderboardOptIn: userGamificationProfiles.leaderboardOptIn,
                bio: userGamificationProfiles.bio,
                lastNotifiedRankLevel: userGamificationProfiles.lastNotifiedRankLevel,
                notifiedBadgeIds: userGamificationProfiles.notifiedBadgeIds,
                readResourceIds: userGamificationProfiles.readResourceIds,
                resourceReadDates: userGamificationProfiles.resourceReadDates
              })
              .from(userGamificationProfiles)
              .where(eq(userGamificationProfiles.userId, userId))
              .limit(1),
          "gamificationRefetchProfile"
        ))[0]
      }
    }

    if (
      profile &&
      options?.markResourceId &&
      !profile.readResourceIds.includes(options.markResourceId)
    ) {
      const nextRead = [...profile.readResourceIds, options.markResourceId]
      const nextDates = {
        ...(profile.resourceReadDates ?? {}),
        [options.markResourceId]: nowIso
      }
      const [updated] = yield* dbService.query(
        (db) =>
          db
            .update(userGamificationProfiles)
            .set({
              readResourceIds: nextRead,
              resourceReadDates: nextDates,
              updatedAt: new Date()
            })
            .where(eq(userGamificationProfiles.userId, userId))
            .returning({
              userId: userGamificationProfiles.userId,
              leaderboardOptIn: userGamificationProfiles.leaderboardOptIn,
              bio: userGamificationProfiles.bio,
              lastNotifiedRankLevel: userGamificationProfiles.lastNotifiedRankLevel,
              notifiedBadgeIds: userGamificationProfiles.notifiedBadgeIds,
              readResourceIds: userGamificationProfiles.readResourceIds,
              resourceReadDates: userGamificationProfiles.resourceReadDates
            }),
        "gamificationMarkResource"
      )
      if (updated) {
        profile = updated
        invalidateGamificationCaches()
      }
    }

    const tradeIds = userTrades.map((tr) => tr.id)
    const linkedChallengeIds = Array.from(new Set(userChallengeLinks.map((c) => c.challengeId)))

    const [charts, reviews, linkedChallenges] = yield* Effect.all(
      [
        tradeIds.length > 0
          ? dbService.query(
              (db) =>
                db
                  .select({
                    journalId: tradeJournalCharts.journalId,
                    phase: tradeJournalCharts.phase
                  })
                  .from(tradeJournalCharts)
                  .where(inArray(tradeJournalCharts.journalId, tradeIds)),
              "gamificationGetCharts"
            )
          : Effect.succeed([]),
        tradeIds.length > 0
          ? dbService.query(
              (db) =>
                db
                  .select({
                    id: tradeReviews.id,
                    journalId: tradeReviews.journalId,
                    disciplineScore: tradeReviews.disciplineScore,
                    createdAt: tradeReviews.createdAt
                  })
                  .from(tradeReviews)
                  .where(inArray(tradeReviews.journalId, tradeIds)),
              "gamificationGetReviews"
            )
          : Effect.succeed([]),
        linkedChallengeIds.length > 0
          ? dbService.query(
              (db) =>
                db
                  .select({
                    id: weeklyChallenges.id,
                    weekKey: weeklyChallenges.weekKey,
                    ruleType: weeklyChallenges.ruleType,
                    target: weeklyChallenges.target,
                    rewardPoints: weeklyChallenges.rewardPoints
                  })
                  .from(weeklyChallenges)
                  .where(inArray(weeklyChallenges.id, linkedChallengeIds)),
              "gamificationLinkedChallenges"
            )
          : Effect.succeed([])
      ],
      { concurrency: "unbounded" }
    )

    const phaseMap = new Map<string, string[]>()
    for (const c of charts) {
      const list = phaseMap.get(c.journalId) ?? []
      list.push(c.phase)
      phaseMap.set(c.journalId, list)
    }

    const currentMonthPrefix = toMonthKey(now)
    const challengeMap = new Map(linkedChallenges.map((c) => [c.id, c]))
    const tradeInputs = userTrades.map((tr) => ({
      id: tr.id,
      openedAt: tr.openedAt,
      rMultiple: tr.rMultiple,
      reviewStatus: tr.reviewStatus,
      metadata: toSyntheticTradeMetadata(tr),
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
      keyLevels: p.isStructured ? "1" : null,
      invalidation: p.isStructured ? "1" : null,
      executionTrigger: p.isStructured ? "1" : null
    }))

    const completedChallengeRewards: { rewardPoints: number; completedInCurrentMonth: boolean }[] = []
    for (const link of userChallengeLinks) {
      const ch = challengeMap.get(link.challengeId)
      if (!ch) continue
      const ev = evaluateWeeklyChallenge(
        ch.ruleType as WeeklyChallengeRuleType,
        ch.target,
        ch.weekKey,
        tradeInputs,
        planInputs
      )
      if (ev.completed || link.completedAt) {
        completedChallengeRewards.push({
          rewardPoints: ch.rewardPoints,
          completedInCurrentMonth: ch.weekKey.startsWith(currentMonthPrefix)
        })
      }
    }

    const communityActivity = getCommunityActivityForUser(communitySnapshot, userId)

    const summary = computeUserGamification({
      hasDiscord: Boolean(userRow.discordUserId),
      hasTelegram: Boolean(userRow.telegramUserId),
      readResourceIds: profile?.readResourceIds ?? [],
      resourceReadDates: profile?.resourceReadDates ?? {},
      totalAvailableResources: communitySnapshot.publishedResourceCount,
      trades: tradeInputs,
      reviews,
      plans: planInputs,
      communityActivity,
      completedChallengeRewards,
      now
    })

    if (profile && !isReadOnly) {
      const earnedTierKeys: string[] = []
      const newlyEarnedLabels: string[] = []
      const newlyEarnedNotifs: {
        id: string
        userId: string
        category: "badge_unlock" | "rank_up"
        title: string
        body: string
        actionPath: string
        dedupeKey: string
      }[] = []
      const prevNotifiedSet = new Set(profile.notifiedBadgeIds)
      const isId = userRow.locale !== "en"

      for (const b of summary.badges) {
        for (const tier of b.tiers) {
          if (!tier.completed) continue
          const tierKey = `${b.id}:t${tier.level}`
          earnedTierKeys.push(tierKey)
          if (!prevNotifiedSet.has(tierKey) && !(tier.level === 1 && prevNotifiedSet.has(b.id))) {
            newlyEarnedLabels.push(`${b.titleEn} · Tier ${tier.roman} (${tier.name})`)
            newlyEarnedNotifs.push({
              id: crypto.randomUUID(),
              userId,
              category: "badge_unlock",
              title: isId
                ? `${b.titleId} · Tier ${tier.roman} (${tier.name})`
                : `${b.titleEn} · Tier ${tier.roman} (${tier.name})`,
              body: isId
                ? `${b.descriptionId} · +${tier.rewardPoints.toLocaleString()} ΦP`
                : `${b.descriptionEn} · +${tier.rewardPoints.toLocaleString()} ΦP`,
              actionPath: "/app/profile",
              dedupeKey: `badge_unlock:${tierKey}`
            })
          }
        }
      }

      const rankedUp = summary.rank.level > profile.lastNotifiedRankLevel

      if (rankedUp) {
        newlyEarnedNotifs.unshift({
          id: crypto.randomUUID(),
          userId,
          category: "rank_up",
          title: isId
            ? `Naik Rank Φ · ${summary.rank.roman} ${summary.rank.name}`
            : `Rank Up Φ · ${summary.rank.roman} ${summary.rank.name}`,
          body: isId
            ? `${summary.phiPoints.toLocaleString()} ΦP tercapai. ${summary.rank.taglineId}`
            : `${summary.phiPoints.toLocaleString()} ΦP reached. ${summary.rank.taglineEn}`,
          actionPath: "/app/profile",
          dedupeKey: `rank_up:${summary.rank.level}`
        })
      }

      if (rankedUp || newlyEarnedLabels.length > 0) {
        const nextNotifiedBadges = Array.from(
          new Set([...profile.notifiedBadgeIds, ...earnedTierKeys])
        )
        const nextRankLevel = Math.max(profile.lastNotifiedRankLevel, summary.rank.level)
        yield* dbService.query(
          (db) =>
            db
              .update(userGamificationProfiles)
              .set({
                lastNotifiedRankLevel: nextRankLevel,
                notifiedBadgeIds: nextNotifiedBadges,
                updatedAt: new Date()
              })
              .where(eq(userGamificationProfiles.userId, userId)),
          "gamificationPersistMilestones"
        )

        if (newlyEarnedNotifs.length > 0) {
          yield* dbService
            .query(
              (db) =>
                db
                  .insert(userNotifications)
                  .values(newlyEarnedNotifs)
                  .onConflictDoNothing(),
              "gamificationInsertMilestoneNotifs"
            )
            .pipe(Effect.catchAll(() => Effect.void))
        }

        if (
          options?.enqueueNotification !== false &&
          (userRow.discordUserId || userRow.telegramUserId)
        ) {
          yield* jobs.enqueue("notify_milestone", {
            userId,
            rankRoman: rankedUp ? summary.rank.roman : null,
            rankName: rankedUp ? summary.rank.name : null,
            phiPoints: summary.phiPoints,
            newBadges: newlyEarnedLabels
          })
        }
      }
    }

    return {
      summary,
      leaderboardOptIn: profile?.leaderboardOptIn ?? true,
      bio: profile?.bio ?? null,
      handle: userRow.discordUsername || userRow.telegramUsername || userRow.name,
      user: userRow,
      userTrades,
      userPlans
    }
  }).pipe(Effect.withSpan("gamification.syncUserMilestones"))
}
