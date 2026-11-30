import { Effect } from "effect"
import { eq, inArray } from "drizzle-orm"
import {
  DbService,
  resources,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  tradingPlans,
  userGamificationProfiles,
  users,
  weeklyChallengeParticipants,
  weeklyChallenges
} from "@phark/db"
import {
  computeUserGamification,
  evaluateWeeklyChallenge,
  toDayKey,
  toMonthKey,
  toWeekKey,
  type GamificationCommunityActivityInput,
  type WeeklyChallengeRuleType
} from "@phark/shared"
import { JobQueueService } from "./jobs"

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
  options?: { markResourceId?: string; enqueueNotification?: boolean }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const jobs = yield* JobQueueService

    const [[userRow], existingProfiles] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(users).where(eq(users.id, userId)).limit(1),
          "gamificationGetUser"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(userGamificationProfiles)
              .where(eq(userGamificationProfiles.userId, userId))
              .limit(1),
          "gamificationGetProfile"
        )
      ],
      { concurrency: "unbounded" }
    )
    if (!userRow) return null

    let profile = existingProfiles[0]
    const nowIso = new Date().toISOString()

    if (!profile) {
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
            .returning(),
        "gamificationCreateProfile"
      )
      profile =
        created ??
        (yield* dbService.query(
          (db) =>
            db
              .select()
              .from(userGamificationProfiles)
              .where(eq(userGamificationProfiles.userId, userId))
              .limit(1),
          "gamificationRefetchProfile"
        ))[0]
    } else if (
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
            .returning(),
        "gamificationMarkResource"
      )
      if (updated) profile = updated
    }

    const [
      userTrades,
      userPlans,
      publishedResources,
      allCommunityPlans,
      allCommunityTrades,
      allUsersList,
      userChallengeLinks,
      allChallengesList
    ] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(tradeJournals).where(eq(tradeJournals.userId, userId)),
          "gamificationGetTrades"
        ),
        dbService.query(
          (db) => db.select().from(tradingPlans).where(eq(tradingPlans.userId, userId)),
          "gamificationGetPlans"
        ),
        dbService.query(
          (db) =>
            db
              .select({ id: resources.id })
              .from(resources)
              .where(eq(resources.isPublished, true)),
          "gamificationGetResources"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                userId: tradingPlans.userId,
                periodType: tradingPlans.periodType,
                periodKey: tradingPlans.periodKey,
                reviewOutcome: tradingPlans.reviewOutcome,
                createdAt: tradingPlans.createdAt,
                reviewedAt: tradingPlans.reviewedAt
              })
              .from(tradingPlans),
          "gamificationCommunityPlans"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                userId: tradeJournals.userId,
                openedAt: tradeJournals.openedAt
              })
              .from(tradeJournals),
          "gamificationCommunityTrades"
        ),
        dbService.query((db) => db.select({ id: users.id }).from(users), "gamificationUsersCount"),
        dbService.query(
          (db) =>
            db
              .select()
              .from(weeklyChallengeParticipants)
              .where(eq(weeklyChallengeParticipants.userId, userId)),
          "gamificationUserChallenges"
        ),
        dbService.query((db) => db.select().from(weeklyChallenges), "gamificationAllChallenges")
      ],
      { concurrency: "unbounded" }
    )

    const tradeIds = userTrades.map((tr) => tr.id)
    const [charts, reviews] =
      tradeIds.length > 0
        ? yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select({
                      journalId: tradeJournalCharts.journalId,
                      phase: tradeJournalCharts.phase
                    })
                    .from(tradeJournalCharts)
                    .where(inArray(tradeJournalCharts.journalId, tradeIds)),
                "gamificationGetCharts"
              ),
              dbService.query(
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
            ],
            { concurrency: "unbounded" }
          )
        : [[], []]

    const phaseMap = new Map<string, string[]>()
    for (const c of charts) {
      const list = phaseMap.get(c.journalId) ?? []
      list.push(c.phase)
      phaseMap.set(c.journalId, list)
    }

    const now = new Date()
    const currentMonthPrefix = toMonthKey(now)
    const challengeMap = new Map(allChallengesList.map((c) => [c.id, c]))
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

    const communityActivity = buildCommunityActivity(
      userId,
      allUsersList.length,
      allCommunityPlans,
      allCommunityTrades,
      now
    )

    const summary = computeUserGamification({
      hasDiscord: Boolean(userRow.discordUserId),
      hasTelegram: Boolean(userRow.telegramUserId),
      readResourceIds: profile?.readResourceIds ?? [],
      resourceReadDates: profile?.resourceReadDates ?? {},
      totalAvailableResources: publishedResources.length,
      trades: tradeInputs,
      reviews,
      plans: planInputs,
      communityActivity,
      completedChallengeRewards,
      now
    })

    if (profile) {
      const earnedTierKeys: string[] = []
      const newlyEarnedLabels: string[] = []
      const prevNotifiedSet = new Set(profile.notifiedBadgeIds)

      for (const b of summary.badges) {
        for (const tier of b.tiers) {
          if (!tier.completed) continue
          const tierKey = `${b.id}:t${tier.level}`
          earnedTierKeys.push(tierKey)
          if (!prevNotifiedSet.has(tierKey) && !(tier.level === 1 && prevNotifiedSet.has(b.id))) {
            newlyEarnedLabels.push(`${b.titleEn} · Tier ${tier.roman} (${tier.name})`)
          }
        }
      }

      const rankedUp = summary.rank.level > profile.lastNotifiedRankLevel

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
