import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm"
import {
  DbService,
  roles,
  tradeJournalCharts,
  tradeJournals,
  tradingPlans,
  userRoles,
  users,
  weeklyChallengeParticipants,
  weeklyChallenges,
  type PharkDatabase
} from "@phark/db"
import {
  CreateWeeklyChallengeSchema,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  evaluateWeeklyChallenge,
  getCurrentPeriodKey,
  getRotatingWeeklyChallengeTemplates,
  shiftPeriodKey,
  toDayKey,
  toWeekKey,
  type GamificationChartQuestInput,
  type GamificationPlanInput,
  type GamificationTradeInput,
  type WeeklyChallengeDifficulty,
  type WeeklyChallengeEvaluation,
  type WeeklyChallengeRuleType,
  type WeeklyChallengeTemplate
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"
import {
  getGamificationCacheGeneration,
  invalidateGamificationCaches,
  planStructuredSelection,
  syncUserMilestonesEffect,
  toSyntheticTradeMetadata
} from "../services/gamification"
import { loadBulkQuestAttempts } from "../services/questService"

export const CHART_QUEST_WEEK_TEMPLATE: WeeklyChallengeTemplate = {
  slug: "blind-mtf-sprint-4",
  titleId: "Blind MTF Sprint 4",
  titleEn: "Blind MTF Sprint 4",
  descriptionId:
    "Selesaikan 4 Blind Chart Quest dengan skor Process + Calibration >= 53 minggu ini.",
  descriptionEn:
    "Complete 4 Blind Chart Quests with Process + Calibration score >= 53 this week.",
  ruleType: "chart_quest_week",
  target: 4,
  difficulty: "standard",
  rewardPoints: 160
}

const CHALLENGES_CACHE_TTL_MS = 25_000
const MAX_CHALLENGES_CACHE_ENTRIES = 32
const MAX_SEEDED_WEEKS_ENTRIES = 64
const seededWeeksCache = new Set<string>()

function rememberSeededWeek(weekKey: string) {
  if (seededWeeksCache.size >= MAX_SEEDED_WEEKS_ENTRIES && !seededWeeksCache.has(weekKey)) {
    const oldest = seededWeeksCache.values().next().value
    if (oldest) seededWeeksCache.delete(oldest)
  }
  seededWeeksCache.add(weekKey)
}

function parseAndNormalizeWeekKey(raw?: string): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null
  const parsed = new Date(`${trimmed}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || toDayKey(parsed) !== trimmed) return null
  return toWeekKey(parsed)
}

interface CachedParticipantSummary {
  userId: string
  handle: string
  roleName: string
  roleBadgeTone: "neutral" | "ink" | "phi" | "profit"
  progress: number
  target: number
  completed: boolean
  disqualified: boolean
  joinedAt: Date
  completedAt: Date | null
  evaluation: WeeklyChallengeEvaluation
}

interface WeekChallengesSnapshot {
  weekKey: string
  cachedAtMs: number
  generation: number
  weekRows: (typeof weeklyChallenges.$inferSelect)[]
  availableWeeks: string[]
  participantsByChallengeId: Map<string, CachedParticipantSummary[]>
}

const weekChallengesCache = new Map<string, WeekChallengesSnapshot>()
const inFlightWeekSnapshots = new Map<
  string,
  { promise: Promise<WeekChallengesSnapshot>; generation: number }
>()

function setWeekChallengesCache(weekKey: string, snapshot: WeekChallengesSnapshot) {
  if (weekChallengesCache.has(weekKey)) {
    weekChallengesCache.delete(weekKey)
  } else if (weekChallengesCache.size >= MAX_CHALLENGES_CACHE_ENTRIES) {
    const oldestKey = weekChallengesCache.keys().next().value
    if (oldestKey) weekChallengesCache.delete(oldestKey)
  }
  weekChallengesCache.set(weekKey, snapshot)
}

function invalidateChallengesCache(weekKey?: string) {
  if (weekKey) {
    weekChallengesCache.delete(weekKey)
    inFlightWeekSnapshots.delete(weekKey)
  } else {
    weekChallengesCache.clear()
    inFlightWeekSnapshots.clear()
  }
}

function getWeekWindow(weekKey: string) {
  const weekStart = new Date(`${weekKey}T00:00:00.000Z`)
  const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000)
  const dayKeys: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart.getTime() + i * 86_400_000)
    dayKeys.push(d.toISOString().slice(0, 10))
  }
  return { weekStart, weekEnd, dayKeys }
}

function getWeekEndsAtIso(weekKey: string): string {
  const start = new Date(`${weekKey}T00:00:00.000Z`)
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 6)
  end.setUTCHours(23, 59, 59, 999)
  return end.toISOString()
}

async function fetchScopedUserActivityForWeek(
  db: PharkDatabase,
  userIds: string[],
  weekKey: string
): Promise<{
  tradesByUser: Map<string, GamificationTradeInput[]>
  plansByUser: Map<string, GamificationPlanInput[]>
  questAttemptsByUser: Map<string, GamificationChartQuestInput[]>
}> {
  const tradesByUser = new Map<string, GamificationTradeInput[]>()
  const plansByUser = new Map<string, GamificationPlanInput[]>()
  const emptyQuests = new Map<string, GamificationChartQuestInput[]>()
  if (userIds.length === 0) {
    return { tradesByUser, plansByUser, questAttemptsByUser: emptyQuests }
  }

  const { weekStart, weekEnd, dayKeys } = getWeekWindow(weekKey)
  const userFilterTrades =
    userIds.length === 1
      ? eq(tradeJournals.userId, userIds[0])
      : inArray(tradeJournals.userId, userIds)
  const userFilterPlans =
    userIds.length === 1
      ? eq(tradingPlans.userId, userIds[0])
      : inArray(tradingPlans.userId, userIds)

  const [weekTrades, weekPlans, questAttemptsByUser] = await Promise.all([
    db
      .select({
        id: tradeJournals.id,
        userId: tradeJournals.userId,
        openedAt: tradeJournals.openedAt,
        rMultiple: tradeJournals.rMultiple,
        reviewStatus: tradeJournals.reviewStatus,
        planAdherence: sql<string | null>`${tradeJournals.metadata}->>'planAdherence'`
      })
      .from(tradeJournals)
      .where(
        and(
          userFilterTrades,
          gte(tradeJournals.openedAt, weekStart),
          lt(tradeJournals.openedAt, weekEnd)
        )
      ),
    db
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
      .where(
        and(
          userFilterPlans,
          or(
            and(eq(tradingPlans.periodType, "weekly"), eq(tradingPlans.periodKey, weekKey)),
            and(eq(tradingPlans.periodType, "daily"), inArray(tradingPlans.periodKey, dayKeys)),
            and(
              eq(tradingPlans.periodType, "monthly"),
              gte(tradingPlans.createdAt, weekStart),
              lt(tradingPlans.createdAt, weekEnd)
            )
          )
        )
      ),
    loadBulkQuestAttempts(db, userIds, { since: weekStart, until: weekEnd })
  ])

  const tradeIds = weekTrades.map((tr) => tr.id)
  const weekCharts =
    tradeIds.length > 0
      ? await db
          .select({
            journalId: tradeJournalCharts.journalId,
            phase: tradeJournalCharts.phase
          })
          .from(tradeJournalCharts)
          .where(inArray(tradeJournalCharts.journalId, tradeIds))
      : []

  const chartMap = new Map<string, string[]>()
  for (const c of weekCharts) {
    const arr = chartMap.get(c.journalId)
    if (arr) {
      arr.push(c.phase)
    } else {
      chartMap.set(c.journalId, [c.phase])
    }
  }

  for (const tr of weekTrades) {
    const item: GamificationTradeInput = {
      id: tr.id,
      openedAt: tr.openedAt,
      rMultiple: tr.rMultiple,
      reviewStatus: tr.reviewStatus,
      metadata: toSyntheticTradeMetadata({ planAdherence: tr.planAdherence }),
      chartPhases: chartMap.get(tr.id) ?? []
    }
    const arr = tradesByUser.get(tr.userId)
    if (arr) {
      arr.push(item)
    } else {
      tradesByUser.set(tr.userId, [item])
    }
  }

  for (const pl of weekPlans) {
    const item: GamificationPlanInput = {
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
    }
    const arr = plansByUser.get(pl.userId)
    if (arr) {
      arr.push(item)
    } else {
      plansByUser.set(pl.userId, [item])
    }
  }

  return { tradesByUser, plansByUser, questAttemptsByUser }
}

export function selectMissingSystemChallengeTemplates(
  weekKey: string,
  existingSystemSlugs: readonly string[]
): WeeklyChallengeTemplate[] {
  if (existingSystemSlugs.length === 0) {
    const rotatingTemplates = getRotatingWeeklyChallengeTemplates(weekKey)
    return rotatingTemplates.some((tpl) => tpl.ruleType === "chart_quest_week")
      ? rotatingTemplates
      : [...rotatingTemplates, CHART_QUEST_WEEK_TEMPLATE]
  }
  if (!existingSystemSlugs.includes(CHART_QUEST_WEEK_TEMPLATE.slug)) {
    return [CHART_QUEST_WEEK_TEMPLATE]
  }
  return []
}

export function ensureWeekChallengesSeeded(weekKey: string) {
  return Effect.gen(function* () {
    if (seededWeeksCache.has(weekKey)) return

    const dbService = yield* DbService
    const existing = yield* dbService.query(
      (db) =>
        db
          .select({ slug: weeklyChallenges.slug })
          .from(weeklyChallenges)
          .where(and(eq(weeklyChallenges.weekKey, weekKey), eq(weeklyChallenges.isSystem, true))),
      "challengesCheckSeeded"
    )

    const templates = selectMissingSystemChallengeTemplates(
      weekKey,
      existing.map((row) => row.slug)
    )
    if (templates.length === 0) {
      rememberSeededWeek(weekKey)
      return
    }

    yield* dbService.query(
      (db) =>
        db
          .insert(weeklyChallenges)
          .values(
            templates.map((tpl) => ({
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
            }))
          )
          .onConflictDoNothing(),
      "challengesSeedInsert"
    )
    rememberSeededWeek(weekKey)
    invalidateChallengesCache(weekKey)
  })
}

function getWeekChallengesSnapshotEffect(selectedWeekKey: string, currentWeekKey: string) {
  return Effect.gen(function* () {
    const currentGen = getGamificationCacheGeneration()
    const nowMs = Date.now()
    const cached = weekChallengesCache.get(selectedWeekKey)
    if (
      cached &&
      cached.generation === currentGen &&
      nowMs - cached.cachedAtMs < CHALLENGES_CACHE_TTL_MS
    ) {
      return cached
    }

    const existingFlight = inFlightWeekSnapshots.get(selectedWeekKey)
    if (existingFlight && existingFlight.generation === currentGen) {
      const shared = yield* Effect.tryPromise({
        try: () => existingFlight.promise,
        catch: () => null
      }).pipe(Effect.catchAll(() => Effect.succeed(null)))
      if (shared && shared.generation === currentGen) {
        return shared
      }
    }

    const dbService = yield* DbService
    const buildPromise = (async (): Promise<WeekChallengesSnapshot> => {
      const [weekRows, allWeeksRows] = await Promise.all([
        dbService.db
          .select()
          .from(weeklyChallenges)
          .where(eq(weeklyChallenges.weekKey, selectedWeekKey))
          .orderBy(weeklyChallenges.createdAt),
        dbService.db
          .selectDistinct({ weekKey: weeklyChallenges.weekKey })
          .from(weeklyChallenges)
          .orderBy(desc(weeklyChallenges.weekKey))
          .limit(12)
      ])

      const challengeIds = weekRows.map((c) => c.id)
      const participantRows =
        challengeIds.length > 0
          ? await dbService.db
              .select({
                challengeId: weeklyChallengeParticipants.challengeId,
                userId: weeklyChallengeParticipants.userId,
                joinedAt: weeklyChallengeParticipants.joinedAt,
                completedAt: weeklyChallengeParticipants.completedAt
              })
              .from(weeklyChallengeParticipants)
              .where(inArray(weeklyChallengeParticipants.challengeId, challengeIds))
          : []

      const participantUserIds = Array.from(new Set(participantRows.map((p) => p.userId)))

      const [participantUsers, participantRoles, activity] =
        participantUserIds.length > 0
          ? await Promise.all([
              dbService.db
                .select({
                  id: users.id,
                  name: users.name,
                  discordUsername: users.discordUsername,
                  telegramUsername: users.telegramUsername
                })
                .from(users)
                .where(inArray(users.id, participantUserIds)),
              dbService.db
                .select({
                  userId: userRoles.userId,
                  name: roles.name,
                  badgeTone: roles.badgeTone,
                  priority: roles.priority
                })
                .from(userRoles)
                .innerJoin(roles, eq(userRoles.roleId, roles.id))
                .where(inArray(userRoles.userId, participantUserIds)),
              fetchScopedUserActivityForWeek(dbService.db, participantUserIds, selectedWeekKey)
            ])
          : [
              [],
              [],
              {
                tradesByUser: new Map<string, GamificationTradeInput[]>(),
                plansByUser: new Map<string, GamificationPlanInput[]>(),
                questAttemptsByUser: new Map<string, GamificationChartQuestInput[]>()
              }
            ]

      const userMap = new Map(participantUsers.map((u) => [u.id, u]))
      const topRoleByUser = new Map<
        string,
        { name: string; badgeTone: "neutral" | "ink" | "phi" | "profit"; priority: number }
      >()
      for (const r of participantRoles) {
        const prev = topRoleByUser.get(r.userId)
        if (!prev || r.priority > prev.priority) {
          topRoleByUser.set(r.userId, {
            name: r.name,
            badgeTone: r.badgeTone,
            priority: r.priority
          })
        }
      }

      const participantsByRawChallenge = new Map<string, typeof participantRows>()
      for (const pr of participantRows) {
        const arr = participantsByRawChallenge.get(pr.challengeId)
        if (arr) {
          arr.push(pr)
        } else {
          participantsByRawChallenge.set(pr.challengeId, [pr])
        }
      }

      const participantsByChallengeId = new Map<string, CachedParticipantSummary[]>()
      for (const ch of weekRows) {
        const ruleType = ch.ruleType as WeeklyChallengeRuleType
        const chParts = participantsByRawChallenge.get(ch.id) ?? []
        const summaries: CachedParticipantSummary[] = chParts
          .map((pr) => {
            const u = userMap.get(pr.userId)
            const topRole = topRoleByUser.get(pr.userId)
            const uEval = evaluateWeeklyChallenge(
              ruleType,
              ch.target,
              ch.weekKey,
              activity.tradesByUser.get(pr.userId) ?? [],
              activity.plansByUser.get(pr.userId) ?? [],
              activity.questAttemptsByUser.get(pr.userId) ?? []
            )
            return {
              userId: pr.userId,
              handle: u?.discordUsername || u?.telegramUsername || u?.name || "Trader",
              roleName: topRole?.name ?? "Member",
              roleBadgeTone: topRole?.badgeTone ?? ("neutral" as const),
              progress: uEval.progress,
              target: uEval.target,
              completed: uEval.completed || Boolean(pr.completedAt),
              disqualified: uEval.disqualified,
              joinedAt: pr.joinedAt,
              completedAt: pr.completedAt,
              evaluation: uEval
            }
          })
          .sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? -1 : 1
            if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1
            return b.progress - a.progress
          })
        participantsByChallengeId.set(ch.id, summaries)
      }

      const weekSet = new Set<string>([
        currentWeekKey,
        shiftPeriodKey("weekly", currentWeekKey, -1),
        shiftPeriodKey("weekly", currentWeekKey, -2)
      ])
      for (const row of allWeeksRows) {
        weekSet.add(row.weekKey)
      }
      const availableWeeks = Array.from(weekSet)
        .sort((a, b) => b.localeCompare(a))
        .slice(0, 12)

      const snapshot: WeekChallengesSnapshot = {
        weekKey: selectedWeekKey,
        cachedAtMs: Date.now(),
        generation: currentGen,
        weekRows,
        availableWeeks,
        participantsByChallengeId
      }

      if (getGamificationCacheGeneration() === currentGen) {
        setWeekChallengesCache(selectedWeekKey, snapshot)
      }
      return snapshot
    })()

    buildPromise.catch(() => {})
    const flightEntry = { promise: buildPromise, generation: currentGen }
    inFlightWeekSnapshots.set(selectedWeekKey, flightEntry)
    try {
      return yield* dbService.query(() => buildPromise, "challengesWeekSnapshot")
    } finally {
      if (inFlightWeekSnapshots.get(selectedWeekKey) === flightEntry) {
        inFlightWeekSnapshots.delete(selectedWeekKey)
      }
    }
  }).pipe(Effect.withSpan("challenges.weekSnapshot"))
}

const challengeIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export const challengeRoutes = new Elysia({
  name: "phark.routes.challenges",
  prefix: "/api/challenges"
})
  .get(
    "/",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)

          const currentWeekKey = getCurrentPeriodKey("weekly")
          const normalizedWeekKey = parseAndNormalizeWeekKey(query.weekKey)
          const selectedWeekKey = normalizedWeekKey ?? currentWeekKey
          const isCurrentWeek = selectedWeekKey === currentWeekKey
          const minAutoSeedWeekKey = shiftPeriodKey("weekly", currentWeekKey, -2)

          yield* ensureWeekChallengesSeeded(currentWeekKey)
          if (
            !isCurrentWeek &&
            selectedWeekKey >= minAutoSeedWeekKey &&
            selectedWeekKey <= currentWeekKey
          ) {
            yield* ensureWeekChallengesSeeded(selectedWeekKey)
          }

          const dbService = yield* DbService
          const snapshot = yield* getWeekChallengesSnapshotEffect(selectedWeekKey, currentWeekKey)

          let needsSelfActivity = false
          for (const ch of snapshot.weekRows) {
            const parts = snapshot.participantsByChallengeId.get(ch.id) ?? []
            if (!parts.some((p) => p.userId === ctx.user.id)) {
              needsSelfActivity = true
              break
            }
          }

          const selfActivity = needsSelfActivity
            ? yield* dbService.query(
                (db) => fetchScopedUserActivityForWeek(db, [ctx.user.id], selectedWeekKey),
                "challengesSelfWeekActivity"
              )
            : null

          const myTrades = selfActivity?.tradesByUser.get(ctx.user.id) ?? []
          const myPlans = selfActivity?.plansByUser.get(ctx.user.id) ?? []
          const myQuestAttempts = selfActivity?.questAttemptsByUser.get(ctx.user.id) ?? []

          const enrichedChallenges = []
          const newlyCompletedChallengeIds: string[] = []
          const completionNow = new Date()

          for (const ch of snapshot.weekRows) {
            const ruleType = ch.ruleType as WeeklyChallengeRuleType
            const chParts = snapshot.participantsByChallengeId.get(ch.id) ?? []
            const myPart = chParts.find((p) => p.userId === ctx.user.id) ?? null
            const myEval = myPart
              ? myPart.evaluation
              : evaluateWeeklyChallenge(
                  ruleType,
                  ch.target,
                  ch.weekKey,
                  myTrades,
                  myPlans,
                  myQuestAttempts
                )

            if (myPart && myEval.completed && !myPart.completedAt) {
              newlyCompletedChallengeIds.push(ch.id)
              myPart.completedAt = completionNow
              myPart.completed = true
            }

            let finisherCount = 0
            for (const p of chParts) {
              if (p.completed) finisherCount += 1
            }

            enrichedChallenges.push({
              ...ch,
              ruleType,
              joined: Boolean(myPart),
              joinedAt: myPart?.joinedAt ?? null,
              completedAt: myPart?.completedAt ?? null,
              evaluation: myEval,
              participantCount: chParts.length,
              finisherCount,
              participants: chParts.slice(0, 20).map((p) => ({
                userId: p.userId,
                handle: p.handle,
                roleName: p.roleName,
                roleBadgeTone: p.roleBadgeTone,
                progress: p.progress,
                target: p.target,
                completed: p.completed,
                disqualified: p.disqualified,
                joinedAt: p.joinedAt,
                completedAt: p.completedAt,
                isCurrentUser: p.userId === ctx.user.id
              }))
            })
          }

          if (newlyCompletedChallengeIds.length > 0) {
            yield* dbService.query(
              (db) =>
                db
                  .update(weeklyChallengeParticipants)
                  .set({ completedAt: completionNow })
                  .where(
                    and(
                      inArray(weeklyChallengeParticipants.challengeId, newlyCompletedChallengeIds),
                      eq(weeklyChallengeParticipants.userId, ctx.user.id)
                    )
                  ),
              "challengesMarkCompleted"
            )
            invalidateChallengesCache(selectedWeekKey)
            invalidateGamificationCaches()
          }

          return {
            currentWeekKey,
            selectedWeekKey,
            isCurrentWeek,
            weekEndsAtIso: getWeekEndsAtIso(selectedWeekKey),
            availableWeeks: snapshot.availableWeeks,
            challenges: enrichedChallenges
          }
        }),
        set
      ),
    {
      query: t.Object({
        weekKey: t.Optional(t.String())
      })
    }
  )
  .post(
    "/:id/join",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [ch] = yield* dbService.query(
          (db) =>
            db
              .select({
                id: weeklyChallenges.id,
                weekKey: weeklyChallenges.weekKey,
                ruleType: weeklyChallenges.ruleType,
                target: weeklyChallenges.target
              })
              .from(weeklyChallenges)
              .where(eq(weeklyChallenges.id, params.id))
              .limit(1),
          "challengesGetForJoin"
        )
        if (!ch) {
          return yield* Effect.fail(
            new NotFoundError({ resource: "WeeklyChallenge", id: params.id })
          )
        }

        const activity = yield* dbService.query(
          (db) => fetchScopedUserActivityForWeek(db, [ctx.user.id], ch.weekKey),
          "challengesJoinScopedActivity"
        )

        const evaluation = evaluateWeeklyChallenge(
          ch.ruleType as WeeklyChallengeRuleType,
          ch.target,
          ch.weekKey,
          activity.tradesByUser.get(ctx.user.id) ?? [],
          activity.plansByUser.get(ctx.user.id) ?? [],
          activity.questAttemptsByUser.get(ctx.user.id) ?? []
        )

        const completedAt = evaluation.completed ? new Date() : null
        yield* dbService.query(
          (db) =>
            db
              .insert(weeklyChallengeParticipants)
              .values({
                challengeId: ch.id,
                userId: ctx.user.id,
                completedAt
              })
              .onConflictDoNothing(),
          "challengesJoinInsert"
        )

        invalidateChallengesCache(ch.weekKey)
        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.ignore)

        return {
          joined: true,
          completed: evaluation.completed,
          evaluation
        }
      }),
      set
    ),
    { params: challengeIdParamSchema }
  )
  .post("/", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        if (!ctx.isAdmin && !ctx.isMentor) {
          return yield* Effect.fail(
            new ForbiddenError({ message: "Only Admin or Mentor can create custom challenges" })
          )
        }
        const parsed = yield* decodeBody(CreateWeeklyChallengeSchema, body)
        const dbService = yield* DbService

        const titleId = parsed.titleId.trim()
        const titleEn = parsed.titleEn?.trim() || titleId
        const descriptionId = parsed.descriptionId.trim()
        const descriptionEn = parsed.descriptionEn?.trim() || descriptionId
        const weekKey = parsed.weekKey?.trim()
          ? parseAndNormalizeWeekKey(parsed.weekKey)
          : getCurrentPeriodKey("weekly")
        if (!weekKey) {
          return yield* Effect.fail(new ValidationError({ message: "Format weekKey tidak valid" }))
        }

        if (titleId.length < 3 || descriptionId.length < 5) {
          return yield* Effect.fail(
            new ValidationError({ message: "Judul dan deskripsi tantangan wajib diisi" })
          )
        }

        const id = `wch_custom_${crypto.randomUUID().slice(0, 10)}`
        const slug = titleId
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")
          .slice(0, 32)

        const [created] = yield* dbService.query(
          (db) =>
            db
              .insert(weeklyChallenges)
              .values({
                id,
                weekKey,
                slug: slug || id,
                titleId,
                titleEn,
                descriptionId,
                descriptionEn,
                ruleType: parsed.ruleType,
                target: Math.max(1, Math.min(30, Math.round(parsed.target))),
                difficulty: parsed.difficulty as WeeklyChallengeDifficulty,
                rewardPoints: Math.max(50, Math.min(1000, Math.round(parsed.rewardPoints))),
                isSystem: false,
                createdBy: ctx.user.id
              })
              .returning(),
          "challengesCreateCustom"
        )

        invalidateChallengesCache()
        invalidateGamificationCaches()

        return { challenge: created }
      }),
      set
    )
  )
  .delete(
    "/:id",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        if (!ctx.isAdmin && !ctx.isMentor) {
          return yield* Effect.fail(
            new ForbiddenError({ message: "Only Admin or Mentor can delete challenges" })
          )
        }
        const dbService = yield* DbService

        const [existing] = yield* dbService.query(
          (db) =>
            db
              .select({
                id: weeklyChallenges.id,
                weekKey: weeklyChallenges.weekKey,
                isSystem: weeklyChallenges.isSystem
              })
              .from(weeklyChallenges)
              .where(eq(weeklyChallenges.id, params.id))
              .limit(1),
          "challengesGetDelete"
        )
        if (!existing) {
          return yield* Effect.fail(
            new NotFoundError({ resource: "WeeklyChallenge", id: params.id })
          )
        }
        yield* dbService.query(
          (db) => db.delete(weeklyChallenges).where(eq(weeklyChallenges.id, existing.id)),
          "challengesDelete"
        )
        if (existing.isSystem) {
          seededWeeksCache.delete(existing.weekKey)
        }
        invalidateChallengesCache()
        invalidateGamificationCaches()
        return { deleted: true }
      }),
      set
    ),
    { params: challengeIdParamSchema }
  )
