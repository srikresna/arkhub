import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm"
import {
  DbService,
  roles,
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
  DEFAULT_REMINDER_PREFERENCES,
  DatabaseError,
  ForbiddenError,
  MAX_BIO_LENGTH,
  NotFoundError,
  PUBLIC_HANDLE_RE,
  RESERVED_PUBLIC_HANDLES,
  UpdateTraderProfileSchema,
  ValidationError,
  computeUserGamification,
  evaluateWeeklyChallenge,
  getCurrentPeriodKey,
  resolveReminderPrefs,
  toDayKey,
  toMonthKey,
  toWeekKey,
  type GamificationChartQuestInput,
  type WeeklyChallengeRuleType
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"
import { invalidatePerformanceOgCache } from "./og"
import { invalidatePublicProfileCache } from "./publicProfile"
import {
  getCommunityActivityForUser,
  getCommunityActivitySnapshotEffect,
  getGamificationCacheGeneration,
  invalidateGamificationCaches,
  planStructuredSelection,
  syncUserMilestonesEffect,
  toSyntheticTradeMetadata,
  tradeMetaFlagsSelection,
  type CommunityActivitySnapshot
} from "../services/gamification"
import { loadBulkQuestAttempts } from "../services/questService"

const LEADERBOARD_CACHE_TTL_MS = 30_000

interface CachedLeaderboardBaseEntry {
  userId: string
  handle: string
  roleName: string
  roleBadgeTone: "neutral" | "ink" | "phi" | "profit"
  rankRoman: string
  rankName: string
  rankLevel: number
  monthlyPhiPoints: number
  totalPhiPoints: number
  avgDisciplineScore: number | null
  dailyStreak: number
  longestDailyStreak: number
  weeklyStreak: number
  bestRMultiple: number | null
  planAccuracyPct: number | null
  validPlans: number
  reviewedPlans: number
  planAdherencePct: number | null
  unlockedBadges: number
  totalBadgeTiersUnlocked: number
  maxTotalBadgeTiers: number
  totalTrades: number
}

interface LeaderboardSnapshot {
  cachedAtMs: number
  generation: number
  todayKey: string
  currentWeekKey: string
  communitySnapshot: CommunityActivitySnapshot
  optInByUserId: Map<string, boolean>
  entries: CachedLeaderboardBaseEntry[]
}

let cachedLeaderboardSnapshot: LeaderboardSnapshot | null = null
let inFlightLeaderboardSnapshot: {
  promise: Promise<LeaderboardSnapshot>
  generation: number
} | null = null

function getLeaderboardSnapshotEffect(now: Date) {
  return Effect.gen(function* () {
    const todayKey = toDayKey(now)
    const currentWeekKey = toWeekKey(now)
    const currentGen = getGamificationCacheGeneration()
    const nowMs = Date.now()

    if (
      cachedLeaderboardSnapshot &&
      cachedLeaderboardSnapshot.generation === currentGen &&
      cachedLeaderboardSnapshot.todayKey === todayKey &&
      cachedLeaderboardSnapshot.currentWeekKey === currentWeekKey &&
      nowMs - cachedLeaderboardSnapshot.cachedAtMs < LEADERBOARD_CACHE_TTL_MS
    ) {
      return cachedLeaderboardSnapshot
    }

    const activeFlight = inFlightLeaderboardSnapshot
    if (activeFlight && activeFlight.generation === currentGen) {
      const shared = yield* Effect.tryPromise({
        try: () => activeFlight.promise,
        catch: () => null
      }).pipe(Effect.catchAll(() => Effect.succeed(null)))
      if (
        shared &&
        shared.generation === currentGen &&
        shared.todayKey === todayKey &&
        shared.currentWeekKey === currentWeekKey
      ) {
        return shared
      }
    }

    const dbService = yield* DbService
    const communitySnapshot = yield* getCommunityActivitySnapshotEffect(now)

    const buildPromise = (async (): Promise<LeaderboardSnapshot> => {
      const [
        allUsers,
        allProfiles,
        roleRows,
        allChallenges,
        allChallengeParticipants
      ] = await Promise.all([
        dbService.db
          .select({
            id: users.id,
            name: users.name,
            discordUserId: users.discordUserId,
            discordUsername: users.discordUsername,
            telegramUserId: users.telegramUserId,
            telegramUsername: users.telegramUsername
          })
          .from(users),
        dbService.db
          .select({
            userId: userGamificationProfiles.userId,
            leaderboardOptIn: userGamificationProfiles.leaderboardOptIn,
            readResourceIds: userGamificationProfiles.readResourceIds,
            resourceReadDates: userGamificationProfiles.resourceReadDates
          })
          .from(userGamificationProfiles),
        dbService.db
          .select({
            userId: userRoles.userId,
            name: roles.name,
            badgeTone: roles.badgeTone,
            priority: roles.priority
          })
          .from(userRoles)
          .innerJoin(roles, eq(userRoles.roleId, roles.id)),
        dbService.db
          .select({
            id: weeklyChallenges.id,
            weekKey: weeklyChallenges.weekKey,
            ruleType: weeklyChallenges.ruleType,
            target: weeklyChallenges.target,
            rewardPoints: weeklyChallenges.rewardPoints
          })
          .from(weeklyChallenges),
        dbService.db
          .select({
            challengeId: weeklyChallengeParticipants.challengeId,
            userId: weeklyChallengeParticipants.userId,
            completedAt: weeklyChallengeParticipants.completedAt
          })
          .from(weeklyChallengeParticipants)
      ])

      const profileMap = new Map(allProfiles.map((p) => [p.userId, p]))
      const optInByUserId = new Map<string, boolean>()
      const optedInUsers = allUsers.filter((u) => {
        const p = profileMap.get(u.id)
        const optIn = p ? p.leaderboardOptIn : true
        optInByUserId.set(u.id, optIn)
        return optIn
      })

      const optedInUserIds = optedInUsers.map((u) => u.id)
      const allUsersOptedIn = optedInUserIds.length === allUsers.length

      const [allTrades, allCharts, allReviews, allPlans, questAttemptsByUser] =
        optedInUserIds.length > 0
          ? await Promise.all([
              allUsersOptedIn
                ? dbService.db
                    .select({
                      id: tradeJournals.id,
                      userId: tradeJournals.userId,
                      openedAt: tradeJournals.openedAt,
                      rMultiple: tradeJournals.rMultiple,
                      reviewStatus: tradeJournals.reviewStatus,
                      ...tradeMetaFlagsSelection
                    })
                    .from(tradeJournals)
                : dbService.db
                    .select({
                      id: tradeJournals.id,
                      userId: tradeJournals.userId,
                      openedAt: tradeJournals.openedAt,
                      rMultiple: tradeJournals.rMultiple,
                      reviewStatus: tradeJournals.reviewStatus,
                      ...tradeMetaFlagsSelection
                    })
                    .from(tradeJournals)
                    .where(inArray(tradeJournals.userId, optedInUserIds)),
              allUsersOptedIn
                ? dbService.db
                    .select({
                      journalId: tradeJournalCharts.journalId,
                      phase: tradeJournalCharts.phase
                    })
                    .from(tradeJournalCharts)
                : dbService.db
                    .select({
                      journalId: tradeJournalCharts.journalId,
                      phase: tradeJournalCharts.phase
                    })
                    .from(tradeJournalCharts)
                    .innerJoin(tradeJournals, eq(tradeJournalCharts.journalId, tradeJournals.id))
                    .where(inArray(tradeJournals.userId, optedInUserIds)),
              allUsersOptedIn
                ? dbService.db
                    .select({
                      id: tradeReviews.id,
                      journalId: tradeReviews.journalId,
                      disciplineScore: tradeReviews.disciplineScore,
                      createdAt: tradeReviews.createdAt
                    })
                    .from(tradeReviews)
                : dbService.db
                    .select({
                      id: tradeReviews.id,
                      journalId: tradeReviews.journalId,
                      disciplineScore: tradeReviews.disciplineScore,
                      createdAt: tradeReviews.createdAt
                    })
                    .from(tradeReviews)
                    .innerJoin(tradeJournals, eq(tradeReviews.journalId, tradeJournals.id))
                    .where(inArray(tradeJournals.userId, optedInUserIds)),
              allUsersOptedIn
                ? dbService.db
                    .select({
                      id: tradingPlans.id,
                      userId: tradingPlans.userId,
                      periodType: tradingPlans.periodType,
                      periodKey: tradingPlans.periodKey,
                      symbol: tradingPlans.symbol,
                      bias: tradingPlans.bias,
                      version: tradingPlans.version,
                      reviewOutcome: tradingPlans.reviewOutcome,
                      createdAt: tradingPlans.createdAt,
                      reviewedAt: tradingPlans.reviewedAt,
                      ...planStructuredSelection
                    })
                    .from(tradingPlans)
                : dbService.db
                    .select({
                      id: tradingPlans.id,
                      userId: tradingPlans.userId,
                      periodType: tradingPlans.periodType,
                      periodKey: tradingPlans.periodKey,
                      symbol: tradingPlans.symbol,
                      bias: tradingPlans.bias,
                      version: tradingPlans.version,
                      reviewOutcome: tradingPlans.reviewOutcome,
                      createdAt: tradingPlans.createdAt,
                      reviewedAt: tradingPlans.reviewedAt,
                      ...planStructuredSelection
                    })
                    .from(tradingPlans)
                    .where(inArray(tradingPlans.userId, optedInUserIds)),
              loadBulkQuestAttempts(dbService.db, allUsersOptedIn ? "all" : optedInUserIds)
            ])
          : ([
              [],
              [],
              [],
              [],
              new Map<string, GamificationChartQuestInput[]>()
            ] as [
              never[],
              never[],
              never[],
              never[],
              Map<string, GamificationChartQuestInput[]>
            ])

      const topRoleByUser = new Map<
        string,
        { name: string; badgeTone: "neutral" | "ink" | "phi" | "profit"; priority: number }
      >()
      for (const r of roleRows) {
        const prev = topRoleByUser.get(r.userId)
        if (!prev || r.priority > prev.priority) {
          topRoleByUser.set(r.userId, {
            name: r.name,
            badgeTone: r.badgeTone,
            priority: r.priority
          })
        }
      }

      const chartMap = new Map<string, string[]>()
      for (const c of allCharts) {
        const arr = chartMap.get(c.journalId)
        if (arr) {
          arr.push(c.phase)
        } else {
          chartMap.set(c.journalId, [c.phase])
        }
      }

      const reviewByJournal = new Map<
        string,
        { id: string; journalId: string; disciplineScore: number; createdAt: Date }[]
      >()
      for (const r of allReviews) {
        const arr = reviewByJournal.get(r.journalId)
        if (arr) {
          arr.push(r)
        } else {
          reviewByJournal.set(r.journalId, [r])
        }
      }

      const tradesByUser = new Map<string, typeof allTrades>()
      for (const tr of allTrades) {
        const arr = tradesByUser.get(tr.userId)
        if (arr) {
          arr.push(tr)
        } else {
          tradesByUser.set(tr.userId, [tr])
        }
      }

      const plansByUser = new Map<string, typeof allPlans>()
      for (const pl of allPlans) {
        const arr = plansByUser.get(pl.userId)
        if (arr) {
          arr.push(pl)
        } else {
          plansByUser.set(pl.userId, [pl])
        }
      }

      const lbChallengeMap = new Map(allChallenges.map((c) => [c.id, c]))
      const challengePartsByUser = new Map<string, typeof allChallengeParticipants>()
      for (const cp of allChallengeParticipants) {
        const arr = challengePartsByUser.get(cp.userId)
        if (arr) {
          arr.push(cp)
        } else {
          challengePartsByUser.set(cp.userId, [cp])
        }
      }

      const currentMonthPrefix = toMonthKey(now)
      const entries: CachedLeaderboardBaseEntry[] = optedInUsers.map((u) => {
        const p = profileMap.get(u.id)
        const uTrades = tradesByUser.get(u.id) ?? []
        const uPlans = plansByUser.get(u.id) ?? []
        const uReviews: { id: string; journalId: string; disciplineScore: number; createdAt: Date }[] = []
        for (const tr of uTrades) {
          const revs = reviewByJournal.get(tr.id)
          if (revs) {
            for (const rv of revs) uReviews.push(rv)
          }
        }

        const commAct = getCommunityActivityForUser(communitySnapshot, u.id)
        const uTradeInputs = uTrades.map((tr) => ({
          id: tr.id,
          openedAt: tr.openedAt,
          rMultiple: tr.rMultiple,
          reviewStatus: tr.reviewStatus,
          metadata: toSyntheticTradeMetadata(tr),
          chartPhases: chartMap.get(tr.id) ?? []
        }))
        const uPlanInputs = uPlans.map((pl) => ({
          id: pl.id,
          periodType: pl.periodType,
          periodKey: pl.periodKey,
          symbol: pl.symbol,
          bias: pl.bias,
          version: pl.version,
          reviewOutcome: pl.reviewOutcome,
          createdAt: pl.createdAt,
          reviewedAt: pl.reviewedAt,
          keyLevels: pl.isStructured ? "1" : null,
          invalidation: pl.isStructured ? "1" : null,
          executionTrigger: pl.isStructured ? "1" : null
        }))

        const uQuestAttempts = questAttemptsByUser.get(u.id) ?? []
        const uCompletedChallengeRewards: {
          rewardPoints: number
          completedInCurrentMonth: boolean
        }[] = []
        for (const cp of challengePartsByUser.get(u.id) ?? []) {
          const ch = lbChallengeMap.get(cp.challengeId)
          if (!ch) continue
          const ev = evaluateWeeklyChallenge(
            ch.ruleType as WeeklyChallengeRuleType,
            ch.target,
            ch.weekKey,
            uTradeInputs,
            uPlanInputs,
            uQuestAttempts
          )
          if (ev.completed || cp.completedAt) {
            uCompletedChallengeRewards.push({
              rewardPoints: ch.rewardPoints,
              completedInCurrentMonth: ch.weekKey.startsWith(currentMonthPrefix)
            })
          }
        }

        const summary = computeUserGamification({
          hasDiscord: Boolean(u.discordUserId),
          hasTelegram: Boolean(u.telegramUserId),
          readResourceIds: p?.readResourceIds ?? [],
          resourceReadDates: p?.resourceReadDates ?? {},
          totalAvailableResources: communitySnapshot.publishedResourceCount,
          trades: uTradeInputs,
          reviews: uReviews,
          plans: uPlanInputs,
          communityActivity: commAct,
          completedChallengeRewards: uCompletedChallengeRewards,
          chartQuestAttempts: uQuestAttempts,
          now
        })

        const topRole = topRoleByUser.get(u.id)

        return {
          userId: u.id,
          handle: u.discordUsername || u.telegramUsername || u.name,
          roleName: topRole?.name ?? "Member",
          roleBadgeTone: topRole?.badgeTone ?? ("neutral" as const),
          rankRoman: summary.rank.roman,
          rankName: summary.rank.name,
          rankLevel: summary.rank.level,
          monthlyPhiPoints: summary.monthlyPhiPoints,
          totalPhiPoints: summary.phiPoints,
          avgDisciplineScore: summary.stats.avgDisciplineScore,
          dailyStreak: summary.dailyStreak.current,
          longestDailyStreak: summary.dailyStreak.longest,
          weeklyStreak: summary.weeklyStreak.current,
          bestRMultiple: summary.stats.bestRMultiple,
          planAccuracyPct: summary.stats.planAccuracyPct,
          validPlans: summary.stats.validPlans,
          reviewedPlans: summary.stats.reviewedPlans,
          planAdherencePct: summary.stats.planAdherencePct,
          unlockedBadges: summary.stats.unlockedBadges,
          totalBadgeTiersUnlocked: summary.stats.totalBadgeTiersUnlocked,
          maxTotalBadgeTiers: summary.stats.maxTotalBadgeTiers,
          totalTrades: summary.stats.totalTrades
        }
      })

      const snapshot: LeaderboardSnapshot = {
        cachedAtMs: Date.now(),
        generation: currentGen,
        todayKey,
        currentWeekKey,
        communitySnapshot,
        optInByUserId,
        entries
      }

      if (getGamificationCacheGeneration() === currentGen) {
        cachedLeaderboardSnapshot = snapshot
      }
      return snapshot
    })()

    buildPromise.catch(() => {})
    const flightEntry = { promise: buildPromise, generation: currentGen }
    inFlightLeaderboardSnapshot = flightEntry
    try {
      return yield* dbService.query(() => buildPromise, "lbComputeSnapshot")
    } finally {
      if (inFlightLeaderboardSnapshot === flightEntry) {
        inFlightLeaderboardSnapshot = null
      }
    }
  }).pipe(Effect.withSpan("gamification.leaderboardSnapshot"))
}

const profileUserIdParamSchema = t.Object({
  userId: t.String({ minLength: 1, maxLength: 128 })
})

export const gamificationRoutes = new Elysia({
  name: "phark.routes.gamification",
  prefix: "/api/gamification"
})
  .get("/me", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const result = yield* syncUserMilestonesEffect(ctx.user.id, {
          enqueueNotification: false
        })
        return {
          userId: ctx.user.id,
          gamification: result!.summary,
          leaderboardOptIn: result!.leaderboardOptIn,
          bio: result!.bio,
          handle: result!.handle
        }
      }),
      set
    )
  )
  .get(
    "/profile/:userId",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const targetUserId = params.userId === "me" ? ctx.user.id : params.userId
        const isOwnProfile = targetUserId === ctx.user.id
        const dbService = yield* DbService

        const currentDaily = getCurrentPeriodKey("daily")
        const currentWeekly = getCurrentPeriodKey("weekly")
        const currentMonthly = getCurrentPeriodKey("monthly")

        const [result, topRoleRows, viewerTodayPlans, identityRows] = yield* Effect.all(
          [
            syncUserMilestonesEffect(targetUserId, {
              enqueueNotification: false,
              readOnly: !isOwnProfile
            }),
            dbService.query(
              (db) =>
                db
                  .select({
                    name: roles.name,
                    badgeTone: roles.badgeTone,
                    priority: roles.priority
                  })
                  .from(userRoles)
                  .innerJoin(roles, eq(userRoles.roleId, roles.id))
                  .where(eq(userRoles.userId, targetUserId))
                  .orderBy(desc(roles.priority))
                  .limit(1),
              "profileTopRole"
            ),
            isOwnProfile
              ? Effect.succeed([])
              : dbService.query(
                  (db) =>
                    db
                      .select({
                        periodType: tradingPlans.periodType,
                        periodKey: tradingPlans.periodKey
                      })
                      .from(tradingPlans)
                      .where(
                        and(
                          eq(tradingPlans.userId, ctx.user.id),
                          inArray(tradingPlans.periodKey, [
                            currentDaily,
                            currentWeekly,
                            currentMonthly
                          ])
                        )
                      ),
                  "profileViewerPlans"
                ),
            dbService.query(
              (db) =>
                db
                  .select({
                    publicProfileOptIn: userGamificationProfiles.publicProfileOptIn,
                    publicHandle: userGamificationProfiles.publicHandle,
                    tradingStyle: userGamificationProfiles.tradingStyle,
                    primarySymbols: userGamificationProfiles.primarySymbols,
                    favoriteSession: userGamificationProfiles.favoriteSession,
                    timezone: userGamificationProfiles.timezone,
                    tradingRules: userGamificationProfiles.tradingRules,
                    reminderPreferences: userGamificationProfiles.reminderPreferences
                  })
                  .from(userGamificationProfiles)
                  .where(eq(userGamificationProfiles.userId, targetUserId))
                  .limit(1),
              "profileIdentityRow"
            )
          ],
          { concurrency: "unbounded" }
        )

        if (!result) {
          return yield* Effect.fail(new NotFoundError({ resource: "MemberProfile", id: targetUserId }))
        }

        const topRole = topRoleRows[0]
        const viewerUnlockedSet = new Set(
          viewerTodayPlans.map((p) => `${p.periodType}:${p.periodKey}`)
        )

        const visiblePlansBase = result.userPlans
          .filter((p) => {
            if (isOwnProfile) return true
            const isActiveCurrent =
              (p.periodType === "daily" && p.periodKey === currentDaily) ||
              (p.periodType === "weekly" && p.periodKey === currentWeekly) ||
              (p.periodType === "monthly" && p.periodKey === currentMonthly)
            if (!isActiveCurrent) return true
            return viewerUnlockedSet.has(`${p.periodType}:${p.periodKey}`)
          })
          .sort((a, b) => b.periodKey.localeCompare(a.periodKey))
          .slice(0, 12)

        const visiblePlanIds = visiblePlansBase.map((p) => p.id)
        const narrativeRows =
          visiblePlanIds.length > 0
            ? yield* dbService.query(
                (db) =>
                  db
                    .select({
                      id: tradingPlans.id,
                      narrative: tradingPlans.narrative
                    })
                    .from(tradingPlans)
                    .where(inArray(tradingPlans.id, visiblePlanIds)),
                "profilePlanNarratives"
              )
            : []
        const narrativeMap = new Map(narrativeRows.map((r) => [r.id, r.narrative]))

        const visiblePlans = visiblePlansBase.map((p) => ({
          id: p.id,
          periodType: p.periodType,
          periodKey: p.periodKey,
          assetClass: p.assetClass,
          symbol: p.symbol,
          bias: p.bias,
          narrative: narrativeMap.get(p.id) ?? "",
          version: p.version,
          reviewOutcome: p.reviewOutcome,
          reviewedAt: p.reviewedAt
        }))

        const publicDossiers = result.userTrades
          .filter((tr) => Boolean(tr.shareEnabled && tr.shareSlug))
          .sort((a, b) => b.openedAt.getTime() - a.openedAt.getTime())
          .slice(0, 12)
          .map((tr) => ({
            id: tr.id,
            symbol: tr.symbol,
            assetClass: tr.assetClass,
            direction: tr.direction,
            rMultiple: tr.rMultiple,
            openedAt: tr.openedAt,
            slug: tr.shareSlug!
          }))

        const identity = identityRows[0]
        const canViewProfile =
          isOwnProfile ||
          ctx.isMentor ||
          ctx.isAdmin ||
          result.leaderboardOptIn ||
          Boolean(identity?.publicProfileOptIn)

        if (!canViewProfile) {
          return yield* Effect.fail(
            new ForbiddenError({ message: "This member profile is private." })
          )
        }

        return {
          profile: {
            userId: targetUserId,
            handle: result.handle,
            publicHandle: identity?.publicHandle ?? null,
            publicProfileOptIn: identity?.publicProfileOptIn ?? false,
            bio: result.bio,
            image: result.user.image,
            tradingStyle: identity?.tradingStyle ?? null,
            primarySymbols: identity?.primarySymbols ?? [],
            favoriteSession: identity?.favoriteSession ?? null,
            timezone: identity?.timezone ?? "Asia/Jakarta",
            tradingRules: identity?.tradingRules ?? [],
            reminderPreferences: isOwnProfile
              ? resolveReminderPrefs(identity?.reminderPreferences)
              : undefined,
            roleName: topRole?.name ?? "Member",
            roleBadgeTone: topRole?.badgeTone ?? ("neutral" as const),
            memberSince: result.user.createdAt,
            isOwnProfile,
            leaderboardOptIn: result.leaderboardOptIn,
            hasDiscord: Boolean(result.user.discordUserId),
            hasTelegram: Boolean(result.user.telegramUserId)
          },
          gamification: result.summary,
          recentPlans: visiblePlans,
          publicDossiers
        }
      }),
      set
    ),
    { params: profileUserIdParamSchema }
  )
  .get(
    "/leaderboard",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const period = query.period === "all" ? "all" : "monthly"
          const category =
            query.category === "accuracy" ||
            query.category === "best_rr" ||
            query.category === "streak"
              ? query.category
              : "points"

          const now = new Date()
          const snapshot = yield* getLeaderboardSnapshotEffect(now)

          const myCommunityQuests = computeUserGamification({
            hasDiscord: false,
            hasTelegram: false,
            readResourceIds: [],
            trades: [],
            reviews: [],
            plans: [],
            communityActivity: getCommunityActivityForUser(
              snapshot.communitySnapshot,
              ctx.user.id
            ),
            now
          }).communityQuests

          const sorted = snapshot.entries
            .map((e) => ({
              userId: e.userId,
              handle: e.handle,
              roleName: e.roleName,
              roleBadgeTone: e.roleBadgeTone,
              rankRoman: e.rankRoman,
              rankName: e.rankName,
              rankLevel: e.rankLevel,
              points: period === "monthly" ? e.monthlyPhiPoints : e.totalPhiPoints,
              totalPhiPoints: e.totalPhiPoints,
              avgDisciplineScore: e.avgDisciplineScore,
              dailyStreak: e.dailyStreak,
              longestDailyStreak: e.longestDailyStreak,
              weeklyStreak: e.weeklyStreak,
              bestRMultiple: e.bestRMultiple,
              planAccuracyPct: e.planAccuracyPct,
              validPlans: e.validPlans,
              reviewedPlans: e.reviewedPlans,
              planAdherencePct: e.planAdherencePct,
              unlockedBadges: e.unlockedBadges,
              totalBadgeTiersUnlocked: e.totalBadgeTiersUnlocked,
              maxTotalBadgeTiers: e.maxTotalBadgeTiers,
              totalTrades: e.totalTrades,
              isCurrentUser: e.userId === ctx.user.id
            }))
            .sort((a, b) => {
              if (category === "accuracy") {
                const accA = a.planAccuracyPct ?? -1
                const accB = b.planAccuracyPct ?? -1
                if (accB !== accA) return accB - accA
                if (b.validPlans !== a.validPlans) return b.validPlans - a.validPlans
                return b.totalPhiPoints - a.totalPhiPoints
              }
              if (category === "best_rr") {
                const rrA = a.bestRMultiple ?? -999
                const rrB = b.bestRMultiple ?? -999
                if (rrB !== rrA) return rrB - rrA
                return b.totalPhiPoints - a.totalPhiPoints
              }
              if (category === "streak") {
                if (b.dailyStreak !== a.dailyStreak) return b.dailyStreak - a.dailyStreak
                if (b.longestDailyStreak !== a.longestDailyStreak) {
                  return b.longestDailyStreak - a.longestDailyStreak
                }
                return b.totalPhiPoints - a.totalPhiPoints
              }
              if (b.points !== a.points) return b.points - a.points
              const scoreDiff = (b.avgDisciplineScore ?? 0) - (a.avgDisciplineScore ?? 0)
              if (scoreDiff !== 0) return scoreDiff
              return b.dailyStreak - a.dailyStreak
            })
            .slice(0, 50)
            .map((entry, idx) => ({
              position: idx + 1,
              ...entry
            }))

          const currentUserEntry = sorted.find((e) => e.isCurrentUser) ?? null
          const leaderboardOptIn = snapshot.optInByUserId.get(ctx.user.id) ?? true

          return {
            period,
            category,
            entries: sorted,
            currentUserPosition: currentUserEntry?.position ?? null,
            leaderboardOptIn,
            communityQuests: myCommunityQuests
          }
        }),
        set
      ),
    {
      query: t.Object({
        period: t.Optional(t.String()),
        category: t.Optional(t.String())
      })
    }
  )
  .patch("/preferences", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* decodeBody(UpdateTraderProfileSchema, body)
        const dbService = yield* DbService

        const [existing] = yield* dbService.query(
          (db) =>
            db
              .select({
                leaderboardOptIn: userGamificationProfiles.leaderboardOptIn,
                publicProfileOptIn: userGamificationProfiles.publicProfileOptIn,
                publicHandle: userGamificationProfiles.publicHandle,
                bio: userGamificationProfiles.bio,
                tradingStyle: userGamificationProfiles.tradingStyle,
                primarySymbols: userGamificationProfiles.primarySymbols,
                favoriteSession: userGamificationProfiles.favoriteSession,
                timezone: userGamificationProfiles.timezone,
                tradingRules: userGamificationProfiles.tradingRules,
                reminderPreferences: userGamificationProfiles.reminderPreferences
              })
              .from(userGamificationProfiles)
              .where(eq(userGamificationProfiles.userId, ctx.user.id))
              .limit(1),
          "gamificationPrefExisting"
        )

        let nextHandle = existing?.publicHandle ?? null
        if (parsed.publicHandle !== undefined) {
          const cleaned = parsed.publicHandle?.trim().replace(/^@/, "").toLowerCase() || null
          if (cleaned !== null) {
            if (!PUBLIC_HANDLE_RE.test(cleaned)) {
              return yield* Effect.fail(
                new ValidationError({
                  message:
                    "Handle must be 3-24 characters using lowercase letters, numbers, underscores, or hyphens.",
                  field: "publicHandle"
                })
              )
            }
            if (RESERVED_PUBLIC_HANDLES.has(cleaned)) {
              return yield* Effect.fail(
                new ValidationError({
                  message: "That @handle is reserved. Choose another handle.",
                  field: "publicHandle"
                })
              )
            }
            const [taken] = yield* dbService.query(
              (db) =>
                db
                  .select({ userId: userGamificationProfiles.userId })
                  .from(userGamificationProfiles)
                  .where(
                    and(
                      sql`lower(${userGamificationProfiles.publicHandle}) = ${cleaned}`,
                      ne(userGamificationProfiles.userId, ctx.user.id)
                    )
                  )
                  .limit(1),
              "gamificationCheckHandle"
            )
            if (taken) {
              return yield* Effect.fail(
                new ValidationError({
                  message: "That @handle is already taken. Choose another handle.",
                  field: "publicHandle"
                })
              )
            }
          }
          nextHandle = cleaned
        }

        const nextOptIn =
          parsed.leaderboardOptIn !== undefined
            ? parsed.leaderboardOptIn
            : existing?.leaderboardOptIn ?? true
        const nextPublicOptIn =
          parsed.publicProfileOptIn !== undefined
            ? parsed.publicProfileOptIn
            : existing?.publicProfileOptIn ?? false
        const nextBio =
          parsed.bio !== undefined
            ? parsed.bio?.trim().slice(0, MAX_BIO_LENGTH) || null
            : existing?.bio ?? null
        const nextStyle =
          parsed.tradingStyle !== undefined
            ? parsed.tradingStyle
            : existing?.tradingStyle ?? null
        const nextSymbols =
          parsed.primarySymbols !== undefined
            ? Array.from(
                new Set(
                  parsed.primarySymbols
                    .map((s) => s.trim().toUpperCase())
                    .filter((s) => s.length > 0)
                )
              ).slice(0, 10)
            : existing?.primarySymbols ?? []
        const nextSession =
          parsed.favoriteSession !== undefined
            ? parsed.favoriteSession
            : existing?.favoriteSession ?? null
        const nextTimezone =
          parsed.timezone !== undefined
            ? parsed.timezone.trim() || "Asia/Jakarta"
            : existing?.timezone ?? "Asia/Jakarta"
        const nextRules =
          parsed.tradingRules !== undefined
            ? parsed.tradingRules
                .map((r) => ({
                  id: r.id.trim(),
                  text: r.text.trim(),
                  category: r.category
                }))
                .filter((r) => r.text.length >= 2)
                .slice(0, 20)
            : existing?.tradingRules ?? []
        const nextReminders =
          parsed.reminderPreferences !== undefined
            ? parsed.reminderPreferences
            : existing?.reminderPreferences ?? DEFAULT_REMINDER_PREFERENCES

        yield* dbService
          .query(
            (db) =>
              db
                .insert(userGamificationProfiles)
                .values({
                  userId: ctx.user.id,
                  leaderboardOptIn: nextOptIn,
                  publicProfileOptIn: nextPublicOptIn,
                  publicHandle: nextHandle,
                  bio: nextBio,
                  tradingStyle: nextStyle,
                  primarySymbols: nextSymbols,
                  favoriteSession: nextSession,
                  timezone: nextTimezone,
                  tradingRules: nextRules,
                  reminderPreferences: nextReminders
                })
                .onConflictDoUpdate({
                  target: userGamificationProfiles.userId,
                  set: {
                    leaderboardOptIn: nextOptIn,
                    publicProfileOptIn: nextPublicOptIn,
                    publicHandle: nextHandle,
                    bio: nextBio,
                    tradingStyle: nextStyle,
                    primarySymbols: nextSymbols,
                    favoriteSession: nextSession,
                    timezone: nextTimezone,
                    tradingRules: nextRules,
                    reminderPreferences: nextReminders,
                    updatedAt: new Date()
                  }
                }),
            "gamificationUpdatePreferences"
          )
          .pipe(
            Effect.mapError((err: DatabaseError): ValidationError | DatabaseError => {
              const cause = (err as { cause?: { code?: string } }).cause
              if (cause?.code === "23505" || String(err.message).includes("23505")) {
                return new ValidationError({
                  message: "That @handle is already taken. Choose another handle.",
                  field: "publicHandle"
                })
              }
              return err
            })
          )

        if (nextOptIn !== (existing?.leaderboardOptIn ?? true)) {
          invalidateGamificationCaches()
          cachedLeaderboardSnapshot = null
          inFlightLeaderboardSnapshot = null
        }

        const cacheIds = [ctx.user.id, existing?.publicHandle, nextHandle]
        invalidatePerformanceOgCache(cacheIds)
        invalidatePublicProfileCache(cacheIds)

        return {
          leaderboardOptIn: nextOptIn,
          publicProfileOptIn: nextPublicOptIn,
          publicHandle: nextHandle,
          bio: nextBio,
          tradingStyle: nextStyle,
          primarySymbols: nextSymbols,
          favoriteSession: nextSession,
          timezone: nextTimezone,
          tradingRules: nextRules,
          reminderPreferences: nextReminders
        }
      }),
      set
    )
  )
