import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, inArray } from "drizzle-orm"
import {
  DbService,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  tradingPlans,
  users
} from "@phark/db"
import { CreateReviewSchema, NotFoundError } from "@phark/shared"
import { JobQueueService } from "../../services/jobs"
import { syncUserMilestonesEffect } from "../../services/gamification"
import { requireMentor } from "../../middleware/session"
import { decodeBody, runEffect } from "../../runtime"

export const adminReviewsRoutes = new Elysia()
  .get(
    "/reviews",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* requireMentor(request.headers)
          const dbService = yield* DbService
          const targetStatus = query.status === "reviewed" ? "reviewed" : "submitted"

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
                .orderBy(desc(tradeJournals.submittedAt)),
            "listReviewQueue"
          )

          const ids = items.map((i) => i.journal.id)
          const userIds = Array.from(new Set(items.map((i) => i.journal.userId)))
          const [charts, reviews, dailyPlans] =
            ids.length > 0
              ? yield* Effect.all(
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
                          .select()
                          .from(tradingPlans)
                          .where(
                            and(
                              inArray(tradingPlans.userId, userIds),
                              eq(tradingPlans.periodType, "daily")
                            )
                          )
                          .orderBy(desc(tradingPlans.updatedAt)),
                      "listReviewDailyPlans"
                    )
                  ],
                  { concurrency: "unbounded" }
                )
              : [[], [], []]

          const planById = new Map(dailyPlans.map((p) => [p.id, p]))

          return {
            items: items.map((row) => {
              const linkedId = row.journal.metadata?.dailyPlanId
              const tradeDay = row.journal.openedAt.toISOString().slice(0, 10)
              const matchedPlan =
                (linkedId ? planById.get(linkedId) : undefined) ??
                dailyPlans.find(
                  (p) =>
                    p.userId === row.journal.userId &&
                    p.symbol.toUpperCase() === row.journal.symbol.toUpperCase() &&
                    p.periodKey === tradeDay
                ) ??
                null

              return {
                ...row.journal,
                traderName: row.traderName,
                traderEmail: row.traderEmail,
                traderDiscord: row.traderDiscord,
                traderTelegram: row.traderTelegram,
                charts: charts.filter((c) => c.journalId === row.journal.id),
                reviews: reviews.filter((r) => r.journalId === row.journal.id),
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
        status: t.Optional(t.String())
      })
    }
  )
  .post("/reviews/:journalId", ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const mentorCtx = yield* requireMentor(request.headers)
        const parsed = yield* decodeBody(CreateReviewSchema, body)
        const dbService = yield* DbService
        const jobs = yield* JobQueueService

        const [journal] = yield* dbService.query(
          (db) => db.select().from(tradeJournals).where(eq(tradeJournals.id, params.journalId)),
          "getJournalForReview"
        )
        if (!journal) {
          return yield* Effect.fail(new NotFoundError({ resource: "Trade journal", id: params.journalId }))
        }

        const reviewId = crypto.randomUUID()
        const [review] = yield* dbService.query(
          (db) =>
            db
              .insert(tradeReviews)
              .values({
                id: reviewId,
                journalId: journal.id,
                mentorId: mentorCtx.user.id,
                feedbackMarkdown: parsed.feedbackMarkdown,
                disciplineScore: parsed.disciplineScore,
                mistakeTags: parsed.mistakeTags ? [...parsed.mistakeTags] : []
              })
              .returning(),
          "insertTradeReview"
        )

        yield* dbService.query(
          (db) =>
            db
              .update(tradeJournals)
              .set({ reviewStatus: "reviewed", updatedAt: new Date() })
              .where(eq(tradeJournals.id, journal.id)),
          "markJournalReviewed"
        )

        if (parsed.notifyMember !== false) {
          yield* jobs.enqueue("notify_review", {
            userId: journal.userId,
            journalId: journal.id,
            symbol: journal.symbol,
            mentorName: mentorCtx.user.name,
            disciplineScore: parsed.disciplineScore
          })
        }

        yield* syncUserMilestonesEffect(journal.userId).pipe(Effect.catchAll(() => Effect.void))

        return { review }
      }),
      set
    )
  )
