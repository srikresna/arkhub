import { Elysia, t } from "elysia"
import { Effect, Schema } from "effect"
import { and, desc, eq, inArray, sql } from "drizzle-orm"
import {
  DbService,
  roles,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  tradingPlans,
  userRoles,
  users
} from "@phark/db"
import {
  CreateTradeSchema,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  computeJournalAnalytics,
  type AssetClass,
  type ReviewStatus,
  type TradeMetadata,
  type TradeShareConfig
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { runEffect } from "../runtime"
import { syncUserMilestonesEffect } from "../services/gamification"

function generateShareSlug(symbol: string): string {
  const prefix =
    symbol
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 8) || "trade"
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  const token = Array.from(bytes, (b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 8)
  return `${prefix}-${token}`
}

function resolveValidatedPlanMetadata(userId: string, metadata: TradeMetadata) {
  return Effect.gen(function* () {
    const linkedPlanId = metadata.dailyPlanId?.trim() || ""
    if (!linkedPlanId) {
      return {
        ...metadata,
        dailyPlanId: undefined,
        planAdherenceNote: undefined,
        planAdherence: metadata.planAdherence
      }
    }

    const dbService = yield* DbService
    const [plan] = yield* dbService.query(
      (db) =>
        db
          .select({ id: tradingPlans.id, version: tradingPlans.version })
          .from(tradingPlans)
          .where(
            and(
              eq(tradingPlans.id, linkedPlanId),
              eq(tradingPlans.userId, userId),
              eq(tradingPlans.periodType, "daily")
            )
          ),
      "verifyLinkedDailyPlan"
    )

    if (!plan) {
      return yield* Effect.fail(
        new ValidationError({
          message: "Linked Daily Plan was not found or does not belong to you."
        })
      )
    }

    const adherence =
      metadata.planAdherence && metadata.planAdherence !== "no_plan"
        ? metadata.planAdherence
        : plan.version > 1
          ? "revised_plan"
          : "aligned"

    return {
      ...metadata,
      dailyPlanId: linkedPlanId,
      planAdherence: adherence
    }
  })
}

export const journalRoutes = new Elysia({ prefix: "/api/journal" })
  .get(
    "/",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const conditions = [eq(tradeJournals.userId, ctx.user.id)]
          if (query.assetClass) {
            conditions.push(eq(tradeJournals.assetClass, query.assetClass as AssetClass))
          }
          if (query.reviewStatus) {
            conditions.push(eq(tradeJournals.reviewStatus, query.reviewStatus as ReviewStatus))
          }

          const rows = yield* dbService.query(
            (db) =>
              db
                .select()
                .from(tradeJournals)
                .where(and(...conditions))
                .orderBy(desc(tradeJournals.openedAt)),
            "listJournals"
          )

          const filtered = query.q
            ? rows.filter((r) => {
                const needle = query.q!.toLowerCase()
                const meta = r.metadata ?? {}
                return (
                  r.symbol.toLowerCase().includes(needle) ||
                  r.setupTags.some((tag) => tag.toLowerCase().includes(needle)) ||
                  (meta.bias ?? "").toLowerCase().includes(needle) ||
                  (meta.narrative ?? "").toLowerCase().includes(needle) ||
                  (meta.confluence ?? "").toLowerCase().includes(needle)
                )
              })
            : rows

          const ids = filtered.map((r) => r.id)
          const charts =
            ids.length > 0
              ? yield* dbService.query(
                  (db) =>
                    db
                      .select()
                      .from(tradeJournalCharts)
                      .where(inArray(tradeJournalCharts.journalId, ids)),
                  "listJournalCharts"
                )
              : []

          const chartCountMap = new Map<string, number>()
          const timeframesMap = new Map<string, string[]>()
          for (const c of charts) {
            chartCountMap.set(c.journalId, (chartCountMap.get(c.journalId) ?? 0) + 1)
            const list = timeframesMap.get(c.journalId) ?? []
            const tierLabel = c.phase ? c.phase.toUpperCase() : "TF"
            const tfLabel = c.timeframe === "custom" ? c.customTimeframe ?? "TF" : c.timeframe
            list.push(`${tierLabel}:${tfLabel}`)
            timeframesMap.set(c.journalId, list)
          }

          return {
            trades: filtered.map((row) => ({
              ...row,
              chartCount: chartCountMap.get(row.id) ?? 0,
              timeframes: timeframesMap.get(row.id) ?? []
            }))
          }
        }),
        set
      ),
    {
      query: t.Object({
        assetClass: t.Optional(t.String()),
        reviewStatus: t.Optional(t.String()),
        q: t.Optional(t.String())
      })
    }
  )
  .get(
    "/analytics",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const conditions = [eq(tradeJournals.userId, ctx.user.id)]
          if (query.assetClass) {
            conditions.push(eq(tradeJournals.assetClass, query.assetClass as AssetClass))
          }

          const rows = yield* dbService.query(
            (db) => db.select().from(tradeJournals).where(and(...conditions)),
            "analyticsJournals"
          )

          const rowIds = rows.map((r) => r.id)
          const reviewRows =
            rowIds.length > 0
              ? yield* dbService.query(
                  (db) =>
                    db
                      .select({
                        journalId: tradeReviews.journalId,
                        mistakeTags: tradeReviews.mistakeTags
                      })
                      .from(tradeReviews)
                      .where(inArray(tradeReviews.journalId, rowIds)),
                  "analyticsReviews"
                )
              : []

          const mistakeMap = new Map<string, string[]>()
          for (const rev of reviewRows) {
            if (!rev.mistakeTags || rev.mistakeTags.length === 0) continue
            const prev = mistakeMap.get(rev.journalId) ?? []
            for (const tag of rev.mistakeTags) {
              if (!prev.includes(tag)) prev.push(tag)
            }
            mistakeMap.set(rev.journalId, prev)
          }

          const summary = computeJournalAnalytics(
            rows.map((r) => ({
              id: r.id,
              assetClass: r.assetClass,
              symbol: r.symbol,
              direction: r.direction,
              entryPrice: r.entryPrice,
              stopLoss: r.stopLoss,
              exitPrice: r.exitPrice,
              riskAmount: r.riskAmount,
              netPnl: r.netPnl,
              rMultiple: r.rMultiple,
              openedAt: r.openedAt.toISOString(),
              closedAt: r.closedAt ? r.closedAt.toISOString() : null,
              planAdherence: r.metadata?.planAdherence ?? null,
              dailyPlanId: r.metadata?.dailyPlanId ?? null,
              mistakeTags: mistakeMap.get(r.id) ?? [],
              setupTags: r.setupTags
            }))
          )

          return { analytics: summary }
        }),
        set
      ),
    {
      query: t.Object({
        assetClass: t.Optional(t.String())
      })
    }
  )
  .get("/:id", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [trade] = yield* dbService.query(
          (db) => db.select().from(tradeJournals).where(eq(tradeJournals.id, params.id)),
          "getTrade"
        )
        if (!trade) {
          return yield* Effect.fail(new NotFoundError({ resource: "Trade journal", id: params.id }))
        }
        if (trade.userId !== ctx.user.id && !ctx.isMentor) {
          return yield* Effect.fail(new ForbiddenError({ message: "Trade journal is private" }))
        }

        const charts = yield* dbService.query(
          (db) =>
            db
              .select()
              .from(tradeJournalCharts)
              .where(eq(tradeJournalCharts.journalId, trade.id))
              .orderBy(tradeJournalCharts.sortOrder),
          "getTradeCharts"
        )

        const reviews = yield* dbService.query(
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
          "getTradeReviews"
        )

        return { trade, charts, reviews }
      }),
      set
    )
  )
  .post("/", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* Schema.decodeUnknown(CreateTradeSchema)(body).pipe(
          Effect.mapError(
            (err) => new ValidationError({ message: `Invalid trade payload: ${err.message}` })
          )
        )

        const dbService = yield* DbService
        const validatedMetadata = yield* resolveValidatedPlanMetadata(ctx.user.id, parsed.metadata)
        const id = crypto.randomUUID()
        const rMultiple = parsed.rMultiple ?? null
        const netPnl = parsed.netPnl ?? null
        const now = new Date()

        const reviewStatus: ReviewStatus = parsed.submitForReview ? "submitted" : "private"

        const [created] = yield* dbService.query(
          (db) =>
            db
              .insert(tradeJournals)
              .values({
                id,
                userId: ctx.user.id,
                assetClass: parsed.assetClass,
                symbol: parsed.symbol.toUpperCase().trim(),
                direction: parsed.direction,
                entryPrice: 0,
                stopLoss: null,
                takeProfit: null,
                exitPrice: null,
                riskAmount: null,
                netPnl,
                fees: null,
                rMultiple,
                currency: "USD",
                openedAt: now,
                closedAt: rMultiple !== null || netPnl !== null ? now : null,
                setupTags: [...(parsed.setupTags ?? [])],
                emotion: null,
                notes: null,
                metadata: { market: "futures", ...validatedMetadata },
                reviewStatus,
                submittedAt: parsed.submitForReview ? now : null
              })
              .returning(),
          "insertTrade"
        )

        if (parsed.charts && parsed.charts.length > 0) {
          yield* dbService.query(
            (db) =>
              db.insert(tradeJournalCharts).values(
                parsed.charts!.map((c, idx) => ({
                  id: crypto.randomUUID(),
                  journalId: id,
                  timeframe: c.timeframe,
                  customTimeframe: c.customTimeframe ?? null,
                  phase: c.phase,
                  imageUrl: c.imageUrl,
                  thumbUrl: c.thumbUrl,
                  width: c.width,
                  height: c.height,
                  sizeBytes: c.sizeBytes,
                  caption: c.caption ?? null,
                  sortOrder: c.sortOrder ?? idx
                }))
              ),
            "insertTradeCharts"
          )
        }

        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.catchAll(() => Effect.void))

        return { trade: created }
      }),
      set
    )
  )
  .patch("/:id", ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* Schema.decodeUnknown(CreateTradeSchema)(body).pipe(
          Effect.mapError(
            (err) => new ValidationError({ message: `Invalid trade update: ${err.message}` })
          )
        )
        const dbService = yield* DbService

        const [existing] = yield* dbService.query(
          (db) => db.select().from(tradeJournals).where(eq(tradeJournals.id, params.id)),
          "getTradeForUpdate"
        )
        if (!existing) {
          return yield* Effect.fail(new NotFoundError({ resource: "Trade journal", id: params.id }))
        }
        if (existing.userId !== ctx.user.id) {
          return yield* Effect.fail(new ForbiddenError({ message: "Cannot edit another member's trade" }))
        }

        const validatedMetadata = yield* resolveValidatedPlanMetadata(ctx.user.id, parsed.metadata)
        const rMultiple = parsed.rMultiple ?? null
        const netPnl = parsed.netPnl ?? null
        const now = new Date()

        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(tradeJournals)
              .set({
                assetClass: parsed.assetClass,
                symbol: parsed.symbol.toUpperCase().trim(),
                direction: parsed.direction,
                netPnl,
                rMultiple,
                closedAt: rMultiple !== null || netPnl !== null ? existing.closedAt ?? now : null,
                setupTags: [...(parsed.setupTags ?? [])],
                metadata: {
                  market: "futures",
                  ...(existing.metadata?.share ? { share: existing.metadata.share } : {}),
                  ...validatedMetadata
                },
                updatedAt: now
              })
              .where(eq(tradeJournals.id, params.id))
              .returning(),
          "updateTrade"
        )

        if (parsed.charts !== undefined) {
          yield* dbService.query(
            (db) => db.delete(tradeJournalCharts).where(eq(tradeJournalCharts.journalId, params.id)),
            "clearCharts"
          )
          if (parsed.charts.length > 0) {
            yield* dbService.query(
              (db) =>
                db.insert(tradeJournalCharts).values(
                  parsed.charts!.map((c, idx) => ({
                    id: crypto.randomUUID(),
                    journalId: params.id,
                    timeframe: c.timeframe,
                    customTimeframe: c.customTimeframe ?? null,
                    phase: c.phase,
                    imageUrl: c.imageUrl,
                    thumbUrl: c.thumbUrl,
                    width: c.width,
                    height: c.height,
                    sizeBytes: c.sizeBytes,
                    caption: c.caption ?? null,
                    sortOrder: c.sortOrder ?? idx
                  }))
                ),
              "replaceCharts"
            )
          }
        }

        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.catchAll(() => Effect.void))

        return { trade: updated }
      }),
      set
    )
  )
  .post("/:id/submit-review", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [existing] = yield* dbService.query(
          (db) => db.select().from(tradeJournals).where(eq(tradeJournals.id, params.id)),
          "getTradeForSubmit"
        )
        if (!existing) {
          return yield* Effect.fail(new NotFoundError({ resource: "Trade journal", id: params.id }))
        }
        if (existing.userId !== ctx.user.id) {
          return yield* Effect.fail(new ForbiddenError({ message: "Not allowed" }))
        }

        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(tradeJournals)
              .set({
                reviewStatus: "submitted",
                submittedAt: new Date(),
                updatedAt: new Date()
              })
              .where(eq(tradeJournals.id, params.id))
              .returning(),
          "submitTradeReview"
        )

        return { trade: updated }
      }),
      set
    )
  )
  .patch(
    "/:id/share",
    ({ request, params, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const [existing] = yield* dbService.query(
            (db) => db.select().from(tradeJournals).where(eq(tradeJournals.id, params.id)),
            "getTradeForShare"
          )
          if (!existing) {
            return yield* Effect.fail(new NotFoundError({ resource: "Trade journal", id: params.id }))
          }
          if (existing.userId !== ctx.user.id) {
            return yield* Effect.fail(new ForbiddenError({ message: "Not allowed" }))
          }

          const currentShare = existing.metadata?.share
          const slug = currentShare?.slug || generateShareSlug(existing.symbol)
          const nextShare: TradeShareConfig = {
            enabled: body.enabled,
            slug,
            showPnl: body.showPnl ?? currentShare?.showPnl ?? existing.netPnl !== null,
            showPsychology: body.showPsychology ?? currentShare?.showPsychology ?? false,
            showMentorReview: body.showMentorReview ?? currentShare?.showMentorReview ?? true,
            displayHandle:
              body.displayHandle !== undefined
                ? body.displayHandle.trim().slice(0, 48)
                : currentShare?.displayHandle
          }

          const [updated] = yield* dbService.query(
            (db) =>
              db
                .update(tradeJournals)
                .set({
                  metadata: {
                    market: "futures",
                    ...(existing.metadata ?? {}),
                    share: nextShare
                  },
                  updatedAt: new Date()
                })
                .where(eq(tradeJournals.id, params.id))
                .returning(),
            "updateTradeShare"
          )

          yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.catchAll(() => Effect.void))

        return { share: nextShare, trade: updated }
        }),
        set
      ),
    {
      body: t.Object({
        enabled: t.Boolean(),
        showPnl: t.Optional(t.Boolean()),
        showPsychology: t.Optional(t.Boolean()),
        showMentorReview: t.Optional(t.Boolean()),
        displayHandle: t.Optional(t.String())
      })
    }
  )
  .delete("/:id", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService
        const [existing] = yield* dbService.query(
          (db) => db.select().from(tradeJournals).where(eq(tradeJournals.id, params.id)),
          "getTradeForDelete"
        )
        if (!existing) {
          return yield* Effect.fail(new NotFoundError({ resource: "Trade journal", id: params.id }))
        }
        if (existing.userId !== ctx.user.id && !ctx.isAdmin) {
          return yield* Effect.fail(new ForbiddenError({ message: "Not allowed" }))
        }

        yield* dbService.query(
          (db) => db.delete(tradeJournals).where(eq(tradeJournals.id, params.id)),
          "deleteTrade"
        )

        return { deleted: true }
      }),
      set
    )
  )

export const publicJournalRoutes = new Elysia({ prefix: "/api/public/journal" }).get(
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

        const [authorRow] = yield* dbService.query(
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
        )

        const authorRoles = yield* dbService.query(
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
        )

        const charts = yield* dbService.query(
          (db) =>
            db
              .select()
              .from(tradeJournalCharts)
              .where(eq(tradeJournalCharts.journalId, trade.id))
              .orderBy(tradeJournalCharts.sortOrder),
          "getPublicJournalCharts"
        )

        const reviews = showMentorReview
          ? yield* dbService.query(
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
          : []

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
    )
)
