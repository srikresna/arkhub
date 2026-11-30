import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, inArray } from "drizzle-orm"
import {
  DbService,
  roles,
  tradeJournalCharts,
  tradeJournals,
  tradingPlans,
  userRoles,
  users,
  weeklyChallengeParticipants,
  weeklyChallenges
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
  type WeeklyChallengeDifficulty,
  type WeeklyChallengeRuleType
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"
import { syncUserMilestonesEffect } from "../services/gamification"

export function ensureWeekChallengesSeeded(weekKey: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const existing = yield* dbService.query(
      (db) =>
        db
          .select({ id: weeklyChallenges.id })
          .from(weeklyChallenges)
          .where(and(eq(weeklyChallenges.weekKey, weekKey), eq(weeklyChallenges.isSystem, true)))
          .limit(1),
      "challengesCheckSeeded"
    )
    if (existing.length > 0) return

    const templates = getRotatingWeeklyChallengeTemplates(weekKey)
    for (const tpl of templates) {
      const id = `wch_${weekKey}_${tpl.slug}`
      yield* dbService.query(
        (db) =>
          db
            .insert(weeklyChallenges)
            .values({
              id,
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
            .onConflictDoNothing(),
        "challengesSeedInsert"
      )
    }
  })
}

function getWeekEndsAtIso(weekKey: string): string {
  const start = new Date(`${weekKey}T00:00:00.000Z`)
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 6)
  end.setUTCHours(23, 59, 59, 999)
  return end.toISOString()
}

export const challengeRoutes = new Elysia({ prefix: "/api/challenges" })
  .get(
    "/",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
        
          const currentWeekKey = getCurrentPeriodKey("weekly")
          const selectedWeekKey = query.weekKey?.trim() || currentWeekKey
          const isCurrentWeek = selectedWeekKey === currentWeekKey

          yield* ensureWeekChallengesSeeded(currentWeekKey)
          if (!isCurrentWeek) {
            yield* ensureWeekChallengesSeeded(selectedWeekKey)
          }

          const dbService = yield* DbService
          const [
            weekRows,
            allWeeksRows,
            allUsers,
            allAssignments,
            allRoles,
            allTrades,
            allCharts,
            allPlans
          ] = yield* Effect.all([
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(weeklyChallenges)
                  .where(eq(weeklyChallenges.weekKey, selectedWeekKey))
                  .orderBy(weeklyChallenges.createdAt),
              "challengesListForWeek"
            ),
            dbService.query(
              (db) =>
                db
                  .select({ weekKey: weeklyChallenges.weekKey })
                  .from(weeklyChallenges)
                  .orderBy(desc(weeklyChallenges.weekKey)),
              "challengesListWeeks"
            ),
            dbService.query((db) => db.select().from(users), "challengesUsers"),
            dbService.query((db) => db.select().from(userRoles), "challengesUserRoles"),
            dbService.query((db) => db.select().from(roles), "challengesRoles"),
            dbService.query((db) => db.select().from(tradeJournals), "challengesTrades"),
            dbService.query(
              (db) =>
                db
                  .select({
                    journalId: tradeJournalCharts.journalId,
                    phase: tradeJournalCharts.phase
                  })
                  .from(tradeJournalCharts),
              "challengesCharts"
            ),
            dbService.query((db) => db.select().from(tradingPlans), "challengesPlans")
          ],
          { concurrency: "unbounded" }
        )

          const challengeIds = weekRows.map((c) => c.id)
          const participantRows =
            challengeIds.length > 0
              ? yield* dbService.query(
                  (db) =>
                    db
                      .select()
                      .from(weeklyChallengeParticipants)
                      .where(inArray(weeklyChallengeParticipants.challengeId, challengeIds)),
                  "challengesParticipants"
                )
              : []

          const userMap = new Map(allUsers.map((u) => [u.id, u]))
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

          const tradesByUser = new Map<
            string,
            {
              id: string
              openedAt: Date
              rMultiple: number | null
              reviewStatus: string
              metadata: (typeof tradeJournals.$inferSelect)["metadata"]
              chartPhases: string[]
            }[]
          >()
          for (const tr of allTrades) {
            const arr = tradesByUser.get(tr.userId) ?? []
            arr.push({
              id: tr.id,
              openedAt: tr.openedAt,
              rMultiple: tr.rMultiple,
              reviewStatus: tr.reviewStatus,
              metadata: tr.metadata ?? null,
              chartPhases: chartMap.get(tr.id) ?? []
            })
            tradesByUser.set(tr.userId, arr)
          }

          const plansByUser = new Map<string, (typeof tradingPlans.$inferSelect)[]>()
          for (const pl of allPlans) {
            const arr = plansByUser.get(pl.userId) ?? []
            arr.push(pl)
            plansByUser.set(pl.userId, arr)
          }

          const participantsByChallenge = new Map<
            string,
            (typeof weeklyChallengeParticipants.$inferSelect)[]
          >()
          for (const pr of participantRows) {
            const arr = participantsByChallenge.get(pr.challengeId) ?? []
            arr.push(pr)
            participantsByChallenge.set(pr.challengeId, arr)
          }

          const enrichedChallenges = []
          for (const ch of weekRows) {
            const ruleType = ch.ruleType as WeeklyChallengeRuleType
            const myTrades = tradesByUser.get(ctx.user.id) ?? []
            const myPlans = plansByUser.get(ctx.user.id) ?? []
            const myEval = evaluateWeeklyChallenge(
              ruleType,
              ch.target,
              ch.weekKey,
              myTrades,
              myPlans
            )

            const chParts = participantsByChallenge.get(ch.id) ?? []
            const myPart = chParts.find((p) => p.userId === ctx.user.id) ?? null

            if (myPart && myEval.completed && !myPart.completedAt) {
              const now = new Date()
              yield* dbService.query(
                (db) =>
                  db
                    .update(weeklyChallengeParticipants)
                    .set({ completedAt: now })
                    .where(
                      and(
                        eq(weeklyChallengeParticipants.challengeId, ch.id),
                        eq(weeklyChallengeParticipants.userId, ctx.user.id)
                      )
                    ),
                "challengesMarkCompleted"
              )
              myPart.completedAt = now
            }

            const participantSummaries = chParts
              .map((pr) => {
                const u = userMap.get(pr.userId)
                const topRole = (userRoleMap.get(pr.userId) ?? []).sort(
                  (a, b) => b.priority - a.priority
                )[0]
                const uEval = evaluateWeeklyChallenge(
                  ruleType,
                  ch.target,
                  ch.weekKey,
                  tradesByUser.get(pr.userId) ?? [],
                  plansByUser.get(pr.userId) ?? []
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
                  isCurrentUser: pr.userId === ctx.user.id
                }
              })
              .sort((a, b) => {
                if (a.completed !== b.completed) return a.completed ? -1 : 1
                if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1
                return b.progress - a.progress
              })

            enrichedChallenges.push({
              ...ch,
              ruleType,
              joined: Boolean(myPart),
              joinedAt: myPart?.joinedAt ?? null,
              completedAt: myPart?.completedAt ?? null,
              evaluation: myEval,
              participantCount: participantSummaries.length,
              finisherCount: participantSummaries.filter((p) => p.completed).length,
              participants: participantSummaries.slice(0, 20)
            })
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

          return {
            currentWeekKey,
            selectedWeekKey,
            isCurrentWeek,
            weekEndsAtIso: getWeekEndsAtIso(selectedWeekKey),
            availableWeeks,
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
  .post("/:id/join", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
            const dbService = yield* DbService

        const [ch] = yield* dbService.query(
          (db) =>
            db
              .select()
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

        const [myTrades, myPlans] = yield* Effect.all([
          dbService.query(
            (db) => db.select().from(tradeJournals).where(eq(tradeJournals.userId, ctx.user.id)),
            "challengesJoinTrades"
          ),
          dbService.query(
            (db) => db.select().from(tradingPlans).where(eq(tradingPlans.userId, ctx.user.id)),
            "challengesJoinPlans"
          )
        ],
        { concurrency: "unbounded" }
      )

        const tradeIds = myTrades.map((tr) => tr.id)
        const myCharts =
          tradeIds.length > 0
            ? yield* dbService.query(
                (db) =>
                  db
                    .select({
                      journalId: tradeJournalCharts.journalId,
                      phase: tradeJournalCharts.phase
                    })
                    .from(tradeJournalCharts)
                    .where(inArray(tradeJournalCharts.journalId, tradeIds)),
                "challengesJoinCharts"
              )
            : []

        const phaseMap = new Map<string, string[]>()
        for (const c of myCharts) {
          const arr = phaseMap.get(c.journalId) ?? []
          arr.push(c.phase)
          phaseMap.set(c.journalId, arr)
        }

        const evaluation = evaluateWeeklyChallenge(
          ch.ruleType as WeeklyChallengeRuleType,
          ch.target,
          ch.weekKey,
          myTrades.map((tr) => ({
            id: tr.id,
            openedAt: tr.openedAt,
            rMultiple: tr.rMultiple,
            reviewStatus: tr.reviewStatus,
            metadata: tr.metadata ?? null,
            chartPhases: phaseMap.get(tr.id) ?? []
          })),
          myPlans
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

        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.ignore)

        return {
          joined: true,
          completed: evaluation.completed,
          evaluation
        }
      }),
      set
    )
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
        const weekKey = parsed.weekKey?.trim() || getCurrentPeriodKey("weekly")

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

        return { challenge: created }
      }),
      set
    )
  )
  .delete("/:id", ({ request, params, set }) =>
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
              .select()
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
        return { deleted: true }
      }),
      set
    )
  )
