import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, sql } from "drizzle-orm"
import {
  DbService,
  roles,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  userRoles,
  users
} from "@phark/db"
import { NotFoundError } from "@phark/shared"
import { runEffect } from "../runtime"

const slugParamSchema = t.Object({
  slug: t.String({ minLength: 1, maxLength: 128 })
})

export const publicJournalRoutes = new Elysia({
  name: "phark.routes.publicJournal",
  prefix: "/api/public/journal"
}).get(
  "/:slug",
  ({ params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const dbService = yield* DbService
        const slug = params.slug.trim().toLowerCase()

        const [trade] = yield* dbService.query(
          (db) =>
            db
              .select()
              .from(tradeJournals)
              .where(
                and(
                  sql`${tradeJournals.metadata}->'share'->>'slug' = ${slug}`,
                  sql`${tradeJournals.metadata}->'share'->>'enabled' = 'true'`
                )
              )
              .limit(1),
          "getPublicJournal"
        )

        if (!trade) {
          return yield* Effect.fail(new NotFoundError({ resource: "Public journal", id: slug }))
        }

        const share = trade.metadata?.share
        const showPnl = share?.showPnl ?? false
        const showPsychology = share?.showPsychology ?? false
        const showMentorReview = share?.showMentorReview ?? true

        const [[authorRow], authorRoles, charts, reviews] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .select({
                    name: users.name,
                    image: users.image,
                    discordUsername: users.discordUsername,
                    telegramUsername: users.telegramUsername
                  })
                  .from(users)
                  .where(eq(users.id, trade.userId))
                  .limit(1),
              "getPublicJournalAuthor"
            ),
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
                  .where(eq(userRoles.userId, trade.userId))
                  .orderBy(desc(roles.priority)),
              "getPublicJournalAuthorRoles"
            ),
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(tradeJournalCharts)
                  .where(eq(tradeJournalCharts.journalId, trade.id))
                  .orderBy(tradeJournalCharts.sortOrder),
              "getPublicJournalCharts"
            ),
            showMentorReview
              ? dbService.query(
                  (db) =>
                    db
                      .select({
                        id: tradeReviews.id,
                        feedbackMarkdown: tradeReviews.feedbackMarkdown,
                        disciplineScore: tradeReviews.disciplineScore,
                        createdAt: tradeReviews.createdAt,
                        mentorName: users.name
                      })
                      .from(tradeReviews)
                      .leftJoin(users, eq(tradeReviews.mentorId, users.id))
                      .where(eq(tradeReviews.journalId, trade.id))
                      .orderBy(desc(tradeReviews.createdAt)),
                  "getPublicJournalReviews"
                )
              : Effect.succeed(
                  [] as {
                    id: string
                    feedbackMarkdown: string
                    disciplineScore: number
                    createdAt: Date
                    mentorName: string | null
                  }[]
                )
          ],
          { concurrency: "unbounded" }
        )

        const handle =
          share?.displayHandle ||
          authorRow?.discordUsername ||
          authorRow?.telegramUsername ||
          authorRow?.name ||
          "ΦARK Trader"

        const topRole = authorRoles[0] ?? null
        const meta = trade.metadata ?? {}

        return {
          trade: {
            id: trade.id,
            assetClass: trade.assetClass,
            symbol: trade.symbol,
            direction: trade.direction,
            rMultiple: trade.rMultiple,
            netPnl: showPnl ? trade.netPnl : null,
            openedAt: trade.openedAt,
            setupTags: trade.setupTags,
            reviewStatus: trade.reviewStatus,
            thesis: {
              bias: meta.bias ?? null,
              narrative: meta.narrative ?? null,
              confluence: meta.confluence ?? null,
              executionPsychology: showPsychology ? meta.executionPsychology ?? null : null,
              postExecutionNotes: showPsychology
                ? meta.postExecutionNotes ?? trade.notes ?? null
                : null
            }
          },
          author: {
            handle,
            image: authorRow?.image ?? null,
            roleName: topRole?.name ?? "Member",
            roleBadgeTone: topRole?.badgeTone ?? "neutral"
          },
          charts,
          reviews,
          share: {
            slug,
            showPnl,
            showPsychology,
            showMentorReview
          }
        }
      }),
      set
    ),
  { params: slugParamSchema }
)
