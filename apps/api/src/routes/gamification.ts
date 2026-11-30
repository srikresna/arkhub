import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { eq } from "drizzle-orm"
import {
  DbService,
  resources,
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
  NotFoundError,
  computeUserGamification,
  evaluateWeeklyChallenge,
  getCurrentPeriodKey,
  toMonthKey,
  type WeeklyChallengeRuleType
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { buildCommunityActivity, syncUserMilestonesEffect } from "../services/gamification"
import { runEffect } from "../runtime"

export const gamificationRoutes = new Elysia({ prefix: "/api/gamification" })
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
  .get("/profile/:userId", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const targetUserId = params.userId === "me" ? ctx.user.id : params.userId
        const isOwnProfile = targetUserId === ctx.user.id
        const result = yield* syncUserMilestonesEffect(targetUserId, {
          enqueueNotification: false
        })
        if (!result) {
          return yield* Effect.fail(new NotFoundError({ resource: "MemberProfile", id: targetUserId }))
        }

        const dbService = yield* DbService
        const [assignments, allRoles, viewerTodayPlans] = yield* Effect.all([
          dbService.query(
            (db) => db.select().from(userRoles).where(eq(userRoles.userId, targetUserId)),
            "profileUserRoles"
          ),
          dbService.query((db) => db.select().from(roles), "profileRoles"),
          isOwnProfile
            ? Effect.succeed([])
            : dbService.query(
                (db) =>
                  db
                    .select({ periodType: tradingPlans.periodType, periodKey: tradingPlans.periodKey })
                    .from(tradingPlans)
                    .where(eq(tradingPlans.userId, ctx.user.id)),
                "profileViewerPlans"
              )
        ],
        { concurrency: "unbounded" }
      )

        const roleMap = new Map(allRoles.map((r) => [r.id, r]))
        const topRole = assignments
          .map((a) => roleMap.get(a.roleId))
          .filter((r): r is NonNullable<typeof r> => Boolean(r))
          .sort((a, b) => b.priority - a.priority)[0]

        const currentDaily = getCurrentPeriodKey("daily")
        const currentWeekly = getCurrentPeriodKey("weekly")
        const currentMonthly = getCurrentPeriodKey("monthly")
        const viewerUnlockedSet = new Set(
          viewerTodayPlans.map((p) => `${p.periodType}:${p.periodKey}`)
        )

        const visiblePlans = result.userPlans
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
          .map((p) => ({
            id: p.id,
            periodType: p.periodType,
            periodKey: p.periodKey,
            assetClass: p.assetClass,
            symbol: p.symbol,
            bias: p.bias,
            narrative: p.narrative,
            version: p.version,
            reviewOutcome: p.reviewOutcome,
            reviewedAt: p.reviewedAt
          }))

        const publicDossiers = result.userTrades
          .filter((tr) => Boolean(tr.metadata?.share?.enabled && tr.metadata?.share?.slug))
          .sort((a, b) => b.openedAt.getTime() - a.openedAt.getTime())
          .slice(0, 12)
          .map((tr) => ({
            id: tr.id,
            symbol: tr.symbol,
            assetClass: tr.assetClass,
            direction: tr.direction,
            rMultiple: tr.rMultiple,
            openedAt: tr.openedAt,
            slug: tr.metadata!.share!.slug
          }))

        return {
          profile: {
            userId: targetUserId,
            handle: result.handle,
            bio: result.bio,
            image: result.user.image,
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
    )
  )
  .get(
    "/leaderboard",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const [
            allUsers,
            allProfiles,
            allTrades,
            allCharts,
            allReviews,
            allPlans,
            publishedResources,
            allAssignments,
            allRoles,
            allChallenges,
            allChallengeParticipants
          ] = yield* Effect.all([
            dbService.query((db) => db.select().from(users), "lbUsers"),
            dbService.query((db) => db.select().from(userGamificationProfiles), "lbProfiles"),
            dbService.query((db) => db.select().from(tradeJournals), "lbTrades"),
            dbService.query(
              (db) =>
                db
                  .select({
                    journalId: tradeJournalCharts.journalId,
                    phase: tradeJournalCharts.phase
                  })
                  .from(tradeJournalCharts),
              "lbCharts"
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
                  .from(tradeReviews),
              "lbReviews"
            ),
            dbService.query((db) => db.select().from(tradingPlans), "lbPlans"),
            dbService.query(
              (db) =>
                db
                  .select({ id: resources.id })
                  .from(resources)
                  .where(eq(resources.isPublished, true)),
              "lbResources"
            ),
            dbService.query((db) => db.select().from(userRoles), "lbUserRoles"),
            dbService.query((db) => db.select().from(roles), "lbRoles"),
            dbService.query((db) => db.select().from(weeklyChallenges), "lbChallenges"),
            dbService.query((db) => db.select().from(weeklyChallengeParticipants), "lbChallengeParts")
          ],
          { concurrency: "unbounded" }
        )

          const profileMap = new Map(allProfiles.map((p) => [p.userId, p]))
          const roleMap = new Map(allRoles.map((r) => [r.id, r]))
          const userRoleMap = new Map<string, (typeof roles.$inferSelect)[]>()
          for (const a of allAssignments) {
            const role = roleMap.get(a.roleId)
            if (!role) continue
            const arr = userRoleMap.get(a.userId) ?? []
            arr.push(role)
            userRoleMap.set(a.userId, arr)
          }

          const chartMap = new Map<string, string[]>()
          for (const c of allCharts) {
            const arr = chartMap.get(c.journalId) ?? []
            arr.push(c.phase)
            chartMap.set(c.journalId, arr)
          }

          const reviewByJournal = new Map<
            string,
            { id: string; journalId: string; disciplineScore: number; createdAt: Date }[]
          >()
          for (const r of allReviews) {
            const arr = reviewByJournal.get(r.journalId) ?? []
            arr.push(r)
            reviewByJournal.set(r.journalId, arr)
          }

          const tradesByUser = new Map<string, (typeof tradeJournals.$inferSelect)[]>()
          for (const tr of allTrades) {
            const arr = tradesByUser.get(tr.userId) ?? []
            arr.push(tr)
            tradesByUser.set(tr.userId, arr)
          }

          const plansByUser = new Map<string, (typeof tradingPlans.$inferSelect)[]>()
          for (const pl of allPlans) {
            const arr = plansByUser.get(pl.userId) ?? []
            arr.push(pl)
            plansByUser.set(pl.userId, arr)
          }

          const lbChallengeMap = new Map(allChallenges.map((c) => [c.id, c]))
          const challengePartsByUser = new Map<
            string,
            (typeof weeklyChallengeParticipants.$inferSelect)[]
          >()
          for (const cp of allChallengeParticipants) {
            const arr = challengePartsByUser.get(cp.userId) ?? []
            arr.push(cp)
            challengePartsByUser.set(cp.userId, arr)
          }

          const period = query.period === "all" ? "all" : "monthly"
          const category =
            query.category === "accuracy" ||
            query.category === "best_rr" ||
            query.category === "streak"
              ? query.category
              : "points"

          const now = new Date()
          const currentMonthPrefix = toMonthKey(now)
          let myCommunityQuests = computeUserGamification({
            hasDiscord: false,
            hasTelegram: false,
            readResourceIds: [],
            trades: [],
            reviews: [],
            plans: [],
            communityActivity: buildCommunityActivity(
              ctx.user.id,
              allUsers.length,
              allPlans,
              allTrades,
              now
            ),
            now
          }).communityQuests

          const computedEntries = allUsers
            .filter((u) => {
              const p = profileMap.get(u.id)
              return p ? p.leaderboardOptIn : true
            })
            .map((u) => {
              const p = profileMap.get(u.id)
              const uTrades = tradesByUser.get(u.id) ?? []
              const uPlans = plansByUser.get(u.id) ?? []
              const uReviews = uTrades.flatMap((tr) => reviewByJournal.get(tr.id) ?? [])
              const commAct = buildCommunityActivity(
                u.id,
                allUsers.length,
                allPlans,
                allTrades,
                now
              )
              const uTradeInputs = uTrades.map((tr) => ({
                id: tr.id,
                openedAt: tr.openedAt,
                rMultiple: tr.rMultiple,
                reviewStatus: tr.reviewStatus,
                metadata: tr.metadata ?? null,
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
                keyLevels: pl.keyLevels,
                invalidation: pl.invalidation,
                executionTrigger: pl.executionTrigger
              }))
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
                  uPlanInputs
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
                totalAvailableResources: publishedResources.length,
                trades: uTradeInputs,
                reviews: uReviews,
                plans: uPlanInputs,
                communityActivity: commAct,
                completedChallengeRewards: uCompletedChallengeRewards,
                now
              })

              if (u.id === ctx.user.id) {
                myCommunityQuests = summary.communityQuests
              }

              const topRole = (userRoleMap.get(u.id) ?? []).sort(
                (a, b) => b.priority - a.priority
              )[0]

              return {
                userId: u.id,
                handle: u.discordUsername || u.telegramUsername || u.name,
                roleName: topRole?.name ?? "Member",
                roleBadgeTone: topRole?.badgeTone ?? ("neutral" as const),
                rankRoman: summary.rank.roman,
                rankName: summary.rank.name,
                rankLevel: summary.rank.level,
                points: period === "monthly" ? summary.monthlyPhiPoints : summary.phiPoints,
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
                totalTrades: summary.stats.totalTrades,
                isCurrentUser: u.id === ctx.user.id
              }
            })

          const sorted = computedEntries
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
          const myProfile = profileMap.get(ctx.user.id)

          return {
            period,
            category,
            entries: sorted,
            currentUserPosition: currentUserEntry?.position ?? null,
            leaderboardOptIn: myProfile ? myProfile.leaderboardOptIn : true,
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
  .patch(
    "/preferences",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const [existing] = yield* dbService.query(
            (db) =>
              db
                .select()
                .from(userGamificationProfiles)
                .where(eq(userGamificationProfiles.userId, ctx.user.id))
                .limit(1),
            "gamificationPrefExisting"
          )

          const nextOptIn =
            body.leaderboardOptIn !== undefined
              ? body.leaderboardOptIn
              : existing?.leaderboardOptIn ?? true
          const nextBio =
            body.bio !== undefined ? body.bio?.trim().slice(0, 240) || null : existing?.bio ?? null

          yield* dbService.query(
            (db) =>
              db
                .insert(userGamificationProfiles)
                .values({
                  userId: ctx.user.id,
                  leaderboardOptIn: nextOptIn,
                  bio: nextBio
                })
                .onConflictDoUpdate({
                  target: userGamificationProfiles.userId,
                  set: {
                    leaderboardOptIn: nextOptIn,
                    bio: nextBio,
                    updatedAt: new Date()
                  }
                }),
            "gamificationUpdatePreferences"
          )

          return { leaderboardOptIn: nextOptIn, bio: nextBio }
        }),
        set
      ),
    {
      body: t.Object({
        leaderboardOptIn: t.Optional(t.Boolean()),
        bio: t.Optional(t.Nullable(t.String()))
      })
    }
  )
