import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, gte, inArray, or } from "drizzle-orm"
import {
  DbService,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  tradingPlans,
  userGamificationProfiles,
  userNotifications,
  users
} from "@phark/db"
import { CreateReviewSchema, NotFoundError, resolveReminderPrefs } from "@phark/shared"
import { JobQueueService } from "../../services/jobs"
import {
  invalidateGamificationCaches,
  syncUserMilestonesEffect
} from "../../services/gamification"
import { requireMentor } from "../../middleware/session"
import { decodeBody, runEffect } from "../../runtime"

const DEFAULT_REVIEW_QUEUE_LIMIT = 100
const MAX_REVIEW_QUEUE_LIMIT = 200
const DUPLICATE_REVIEW_WINDOW_MS = 10_000

const reviewJournalIdParamSchema = t.Object({
  journalId: t.String({ minLength: 1, maxLength: 128 })
})

export const adminReviewsRoutes = new Elysia({ name: "phark.routes.admin.reviews" })
  .get(
    "/reviews",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* requireMentor(request.headers)
          const dbService = yield* DbService
          const targetStatus = query.status === "reviewed" ? "reviewed" : "submitted"
          const rawLimit = query.limit ? Number(query.limit) : DEFAULT_REVIEW_QUEUE_LIMIT
          const limit =
            Number.isFinite(rawLimit) && rawLimit >= 1
              ? Math.min(MAX_REVIEW_QUEUE_LIMIT, Math.floor(rawLimit))
              : DEFAULT_REVIEW_QUEUE_LIMIT

          const items = yield* dbService.query(
            (db) =>
              db
                .select({
                  journal: tradeJournals,
                  traderName: users.name,
                  traderEmail: users.email,
                  traderDiscord: users.discordUsername,
                  traderTelegram: users.telegramUsername
                })
                .from(tradeJournals)
                .innerJoin(users, eq(tradeJournals.userId, users.id))
                .where(eq(tradeJournals.reviewStatus, targetStatus))
                .orderBy(desc(tradeJournals.submittedAt))
                .limit(limit),
            "listReviewQueue"
          )

          if (items.length === 0) {
            return { items: [] }
          }

          const ids = items.map((i) => i.journal.id)
          const userIds = Array.from(new Set(items.map((i) => i.journal.userId)))
          const tradeDays = Array.from(
            new Set(items.map((i) => i.journal.openedAt.toISOString().slice(0, 10)))
          )
          const linkedPlanIds = Array.from(
            new Set(
              items
                .map((i) => i.journal.metadata?.dailyPlanId)
                .filter((id): id is string => typeof id === "string" && id.length > 0)
            )
          )

          const dailyPlanByDateMatch = and(
            inArray(tradingPlans.userId, userIds),
            eq(tradingPlans.periodType, "daily"),
            inArray(tradingPlans.periodKey, tradeDays)
          )
          const dailyPlanWhere =
            linkedPlanIds.length > 0
              ? or(inArray(tradingPlans.id, linkedPlanIds), dailyPlanByDateMatch)
              : dailyPlanByDateMatch

          const [charts, reviews, dailyPlans] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select()
                    .from(tradeJournalCharts)
                    .where(inArray(tradeJournalCharts.journalId, ids))
                    .orderBy(tradeJournalCharts.sortOrder),
                "listReviewCharts"
              ),
              dbService.query(
                (db) =>
                  db
                    .select()
                    .from(tradeReviews)
                    .where(inArray(tradeReviews.journalId, ids))
                    .orderBy(desc(tradeReviews.createdAt)),
                "listExistingReviews"
              ),
              dbService.query(
                (db) =>
                  db
                    .select({
                      id: tradingPlans.id,
                      userId: tradingPlans.userId,
                      periodKey: tradingPlans.periodKey,
                      symbol: tradingPlans.symbol,
                      bias: tradingPlans.bias,
                      version: tradingPlans.version,
                      reviewOutcome: tradingPlans.reviewOutcome,
                      narrative: tradingPlans.narrative,
                      keyLevels: tradingPlans.keyLevels,
                      invalidation: tradingPlans.invalidation,
                      executionTrigger: tradingPlans.executionTrigger,
                      charts: tradingPlans.charts,
                      afterCharts: tradingPlans.afterCharts
                    })
                    .from(tradingPlans)
                    .where(dailyPlanWhere)
                    .orderBy(desc(tradingPlans.updatedAt)),
                "listReviewDailyPlans"
              )
            ],
            { concurrency: "unbounded" }
          )

          const chartsByJournal = new Map<string, typeof charts>()
          for (const chart of charts) {
            const list = chartsByJournal.get(chart.journalId)
            if (list) {
              list.push(chart)
            } else {
              chartsByJournal.set(chart.journalId, [chart])
            }
          }

          const reviewsByJournal = new Map<string, typeof reviews>()
          for (const review of reviews) {
            const list = reviewsByJournal.get(review.journalId)
            if (list) {
              list.push(review)
            } else {
              reviewsByJournal.set(review.journalId, [review])
            }
          }

          const planById = new Map<string, (typeof dailyPlans)[number]>()
          const planByCompositeKey = new Map<string, (typeof dailyPlans)[number]>()
          for (const plan of dailyPlans) {
            planById.set(plan.id, plan)
            const key = `${plan.userId}|${plan.symbol.toUpperCase()}|${plan.periodKey}`
            if (!planByCompositeKey.has(key)) {
              planByCompositeKey.set(key, plan)
            }
          }

          return {
            items: items.map((row) => {
              const linkedId = row.journal.metadata?.dailyPlanId
              const tradeDay = row.journal.openedAt.toISOString().slice(0, 10)
              const compositeKey = `${row.journal.userId}|${row.journal.symbol.toUpperCase()}|${tradeDay}`
              const matchedPlan =
                (linkedId ? planById.get(linkedId) : undefined) ??
                planByCompositeKey.get(compositeKey) ??
                null

              return {
                ...row.journal,
                traderName: row.traderName,
                traderEmail: row.traderEmail,
                traderDiscord: row.traderDiscord,
                traderTelegram: row.traderTelegram,
                charts: chartsByJournal.get(row.journal.id) ?? [],
                reviews: reviewsByJournal.get(row.journal.id) ?? [],
                linkedDailyPlan: matchedPlan
                  ? {
                      id: matchedPlan.id,
                      periodKey: matchedPlan.periodKey,
                      symbol: matchedPlan.symbol,
                      bias: matchedPlan.bias,
                      version: matchedPlan.version,
                      reviewOutcome: matchedPlan.reviewOutcome,
                      narrative: matchedPlan.narrative,
                      keyLevels: matchedPlan.keyLevels,
                      invalidation: matchedPlan.invalidation,
                      executionTrigger: matchedPlan.executionTrigger,
                      charts: matchedPlan.charts,
                      afterCharts: matchedPlan.afterCharts
                    }
                  : null
              }
            })
          }
        }),
        set
      ),
    {
      query: t.Object({
        status: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  )
  .post(
    "/reviews/:journalId",
    ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const mentorCtx = yield* requireMentor(request.headers)
        const parsed = yield* decodeBody(CreateReviewSchema, body)
        const dbService = yield* DbService
        const jobs = yield* JobQueueService

        const txResult = yield* dbService.query(
          (db) =>
            db.transaction(async (tx) => {
              const [journal] = await tx
                .select({
                  id: tradeJournals.id,
                  userId: tradeJournals.userId,
                  symbol: tradeJournals.symbol
                })
                .from(tradeJournals)
                .where(eq(tradeJournals.id, params.journalId))
                .for("update")
                .limit(1)

              if (!journal) {
                return null
              }

              const dedupeSince = new Date(Date.now() - DUPLICATE_REVIEW_WINDOW_MS)
              const [recentDuplicate] = await tx
                .select()
                .from(tradeReviews)
                .where(
                  and(
                    eq(tradeReviews.journalId, journal.id),
                    eq(tradeReviews.mentorId, mentorCtx.user.id),
                    eq(tradeReviews.feedbackMarkdown, parsed.feedbackMarkdown),
                    eq(tradeReviews.disciplineScore, parsed.disciplineScore),
                    gte(tradeReviews.createdAt, dedupeSince)
                  )
                )
                .orderBy(desc(tradeReviews.createdAt))
                .limit(1)

              if (recentDuplicate) {
                return { journal, review: recentDuplicate, deduplicated: true as const }
              }

              const reviewId = crypto.randomUUID()
              const [review] = await tx
                .insert(tradeReviews)
                .values({
                  id: reviewId,
                  journalId: journal.id,
                  mentorId: mentorCtx.user.id,
                  feedbackMarkdown: parsed.feedbackMarkdown,
                  disciplineScore: parsed.disciplineScore,
                  mistakeTags: parsed.mistakeTags ? [...parsed.mistakeTags] : []
                })
                .returning()

              await tx
                .update(tradeJournals)
                .set({ reviewStatus: "reviewed", updatedAt: new Date() })
                .where(eq(tradeJournals.id, journal.id))

              return { journal, review: review!, deduplicated: false as const }
            }),
          "publishTradeReviewTx"
        )

        if (!txResult) {
          return yield* Effect.fail(new NotFoundError({ resource: "Trade journal", id: params.journalId }))
        }

        if (!txResult.deduplicated) {
          invalidateGamificationCaches()

          const notifyEffect =
            parsed.notifyMember !== false
              ? jobs
                  .enqueue("notify_review", {
                    userId: txResult.journal.userId,
                    journalId: txResult.journal.id,
                    symbol: txResult.journal.symbol,
                    mentorName: mentorCtx.user.name,
                    disciplineScore: parsed.disciplineScore
                  })
                  .pipe(Effect.catchAll(() => Effect.void))
              : Effect.void

          const [targetPrefRow] = yield* dbService
            .query(
              (db) =>
                db
                  .select({
                    reminderPreferences: userGamificationProfiles.reminderPreferences
                  })
                  .from(userGamificationProfiles)
                  .where(eq(userGamificationProfiles.userId, txResult.journal.userId))
                  .limit(1),
              "getReviewTargetPrefs"
            )
            .pipe(Effect.catchAll(() => Effect.succeed([])))

          const targetPrefs = resolveReminderPrefs(targetPrefRow?.reminderPreferences)
          const shouldInsertInApp = targetPrefs.mentorReview && targetPrefs.channels.inApp

          yield* Effect.all(
            [
              notifyEffect,
              shouldInsertInApp
                ? dbService
                    .query(
                      (db) =>
                        db
                          .insert(userNotifications)
                          .values({
                            id: crypto.randomUUID(),
                            userId: txResult.journal.userId,
                            category: "mentor_review",
                            title: `Review mentor untuk ${txResult.journal.symbol}`,
                            body: `${mentorCtx.user.name} memberi skor disiplin ${parsed.disciplineScore}/5 pada jurnal trade kamu.`,
                            actionPath: `/app/journal/${txResult.journal.id}`,
                            dedupeKey: `mentor_review:${txResult.review.id}`
                          })
                          .onConflictDoNothing(),
                      "insertReviewNotification"
                    )
                    .pipe(Effect.catchAll(() => Effect.void))
                : Effect.void,
              syncUserMilestonesEffect(txResult.journal.userId).pipe(Effect.catchAll(() => Effect.void))
            ],
            { concurrency: "unbounded" }
          )
        }

        return { review: txResult.review }
      }),
      set
    ),
    { params: reviewJournalIdParamSchema }
  )
