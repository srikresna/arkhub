import { Elysia, t } from "elysia"
import { Effect, Schema } from "effect"
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm"
import {
  DbService,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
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
  type TradeShareConfig
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { runEffect } from "../runtime"
import * as gamificationService from "../services/gamification"
import { syncUserMilestonesEffect } from "../services/gamification"
import {
  escapeLikePattern,
  generateShareSlug,
  resolveValidatedPlanMetadata
} from "./journalHelpers"
import { resolveTradeExecutionFields } from "./journalSizing"
export { publicJournalRoutes } from "./journalPublic"

const journalIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export const journalRoutes = new Elysia({ name: "phark.routes.journal", prefix: "/api/journal" })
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
          if (query.q) {
            const pattern = `%${escapeLikePattern(query.q)}%`
            conditions.push(
              or(
                ilike(tradeJournals.symbol, pattern),
                sql`EXISTS (SELECT 1 FROM unnest(${tradeJournals.setupTags}) AS tag WHERE tag ILIKE ${pattern})`,
                sql`COALESCE(${tradeJournals.metadata}->>'bias', '') ILIKE ${pattern}`,
                sql`COALESCE(${tradeJournals.metadata}->>'narrative', '') ILIKE ${pattern}`,
                sql`COALESCE(${tradeJournals.metadata}->>'confluence', '') ILIKE ${pattern}`
              )!
            )
          }

          const filtered = yield* dbService.query(
            (db) =>
              db
                .select()
                .from(tradeJournals)
                .where(and(...conditions))
                .orderBy(desc(tradeJournals.openedAt)),
            "listJournals"
          )

          const ids = filtered.map((r) => r.id)
          const charts =
            ids.length > 0
              ? yield* dbService.query(
                  (db) =>
                    db
                      .select({
                        journalId: tradeJournalCharts.journalId,
                        phase: tradeJournalCharts.phase,
                        timeframe: tradeJournalCharts.timeframe,
                        customTimeframe: tradeJournalCharts.customTimeframe
                      })
                      .from(tradeJournalCharts)
                      .where(inArray(tradeJournalCharts.journalId, ids))
                      .orderBy(tradeJournalCharts.sortOrder),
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

          const [rows, reviewRows] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select({
                      id: tradeJournals.id,
                      assetClass: tradeJournals.assetClass,
                      symbol: tradeJournals.symbol,
                      direction: tradeJournals.direction,
                      entryPrice: tradeJournals.entryPrice,
                      stopLoss: tradeJournals.stopLoss,
                      exitPrice: tradeJournals.exitPrice,
                      riskAmount: tradeJournals.riskAmount,
                      netPnl: tradeJournals.netPnl,
                      rMultiple: tradeJournals.rMultiple,
                      openedAt: tradeJournals.openedAt,
                      closedAt: tradeJournals.closedAt,
                      setupTags: tradeJournals.setupTags,
                      planAdherence: sql<string | null>`${tradeJournals.metadata}->>'planAdherence'`,
                      dailyPlanId: sql<string | null>`${tradeJournals.metadata}->>'dailyPlanId'`
                    })
                    .from(tradeJournals)
                    .where(and(...conditions)),
                "analyticsJournals"
              ),
              dbService.query(
                (db) =>
                  db
                    .select({
                      journalId: tradeReviews.journalId,
                      mistakeTags: tradeReviews.mistakeTags
                    })
                    .from(tradeReviews)
                    .innerJoin(tradeJournals, eq(tradeReviews.journalId, tradeJournals.id))
                    .where(
                      and(
                        ...conditions,
                        sql`coalesce(array_length(${tradeReviews.mistakeTags}, 1), 0) > 0`
                      )
                    ),
                "analyticsReviews"
              )
            ],
            { concurrency: "unbounded" }
          )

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
              planAdherence: r.planAdherence ?? null,
              dailyPlanId: r.dailyPlanId ?? null,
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
  .get(
    "/:id",
    ({ request, params, set }) =>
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

        const [charts, reviews] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(tradeJournalCharts)
                  .where(eq(tradeJournalCharts.journalId, trade.id))
                  .orderBy(tradeJournalCharts.sortOrder),
              "getTradeCharts"
            ),
            dbService.query(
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
          ],
          { concurrency: "unbounded" }
        )

        return { trade, charts, reviews }
      }),
      set
    ),
    { params: journalIdParamSchema }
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
        const execution = resolveTradeExecutionFields(parsed, now)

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
                entryPrice: execution.entryPrice,
                stopLoss: execution.stopLoss,
                takeProfit: execution.takeProfit,
                exitPrice: execution.exitPrice,
                riskAmount: execution.riskAmount,
                netPnl,
                fees: execution.fees,
                rMultiple,
                positionSize: execution.positionSize,
                sizeUnit: execution.sizeUnit,
                contractMultiplier: execution.contractMultiplier,
                notionalValue: execution.notionalValue,
                riskPercent: execution.riskPercent,
                accountEquityAtEntry: execution.accountEquityAtEntry,
                initialStopLoss: execution.initialStopLoss,
                currency: execution.currency,
                openedAt: execution.openedAt,
                closedAt: execution.closedAt,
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
  .patch(
    "/:id",
    ({ request, params, body, set }) =>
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
          (db) =>
            db
              .select({
                id: tradeJournals.id,
                userId: tradeJournals.userId,
                entryPrice: tradeJournals.entryPrice,
                stopLoss: tradeJournals.stopLoss,
                takeProfit: tradeJournals.takeProfit,
                exitPrice: tradeJournals.exitPrice,
                riskAmount: tradeJournals.riskAmount,
                fees: tradeJournals.fees,
                currency: tradeJournals.currency,
                openedAt: tradeJournals.openedAt,
                closedAt: tradeJournals.closedAt,
                positionSize: tradeJournals.positionSize,
                sizeUnit: tradeJournals.sizeUnit,
                contractMultiplier: tradeJournals.contractMultiplier,
                notionalValue: tradeJournals.notionalValue,
                riskPercent: tradeJournals.riskPercent,
                accountEquityAtEntry: tradeJournals.accountEquityAtEntry,
                initialStopLoss: tradeJournals.initialStopLoss,
                metadata: tradeJournals.metadata
              })
              .from(tradeJournals)
              .where(eq(tradeJournals.id, params.id))
              .limit(1),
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
        const execution = resolveTradeExecutionFields(parsed, now, existing)

        const updated = yield* dbService.query(
          async (db) =>
            db.transaction(async (tx) => {
              const [upd] = await tx
                .update(tradeJournals)
                .set({
                  assetClass: parsed.assetClass,
                  symbol: parsed.symbol.toUpperCase().trim(),
                  direction: parsed.direction,
                  entryPrice: execution.entryPrice,
                  stopLoss: execution.stopLoss,
                  takeProfit: execution.takeProfit,
                  exitPrice: execution.exitPrice,
                  riskAmount: execution.riskAmount,
                  fees: execution.fees,
                  currency: execution.currency,
                  openedAt: execution.openedAt,
                  positionSize: execution.positionSize,
                  sizeUnit: execution.sizeUnit,
                  contractMultiplier: execution.contractMultiplier,
                  notionalValue: execution.notionalValue,
                  riskPercent: execution.riskPercent,
                  accountEquityAtEntry: execution.accountEquityAtEntry,
                  initialStopLoss: execution.initialStopLoss,
                  netPnl,
                  rMultiple,
                  closedAt: execution.closedAt,
                  setupTags: [...(parsed.setupTags ?? [])],
                  metadata: {
                    market: "futures",
                    ...(existing.metadata?.share ? { share: existing.metadata.share } : {}),
                    ...validatedMetadata
                  },
                  updatedAt: now
                })
                .where(eq(tradeJournals.id, params.id))
                .returning()

              if (parsed.charts !== undefined) {
                await tx
                  .delete(tradeJournalCharts)
                  .where(eq(tradeJournalCharts.journalId, params.id))
                if (parsed.charts.length > 0) {
                  await tx.insert(tradeJournalCharts).values(
                    parsed.charts.map((c, idx) => ({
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
                  )
                }
              }

              return upd
            }),
          "updateTradeTx"
        )

        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.catchAll(() => Effect.void))

        return { trade: updated }
      }),
      set
    ),
    { params: journalIdParamSchema }
  )
  .post(
    "/:id/submit-review",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [existing] = yield* dbService.query(
          (db) =>
            db
              .select({ id: tradeJournals.id, userId: tradeJournals.userId })
              .from(tradeJournals)
              .where(eq(tradeJournals.id, params.id))
              .limit(1),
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

        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.catchAll(() => Effect.void))

        return { trade: updated }
      }),
      set
    ),
    { params: journalIdParamSchema }
  )
  .patch(
    "/:id/share",
    ({ request, params, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const [existing] = yield* dbService.query(
            (db) =>
              db
                .select({
                  id: tradeJournals.id,
                  userId: tradeJournals.userId,
                  symbol: tradeJournals.symbol,
                  netPnl: tradeJournals.netPnl,
                  metadata: tradeJournals.metadata
                })
                .from(tradeJournals)
                .where(eq(tradeJournals.id, params.id))
                .limit(1),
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
      params: journalIdParamSchema,
      body: t.Object({
        enabled: t.Boolean(),
        showPnl: t.Optional(t.Boolean()),
        showPsychology: t.Optional(t.Boolean()),
        showMentorReview: t.Optional(t.Boolean()),
        displayHandle: t.Optional(t.String())
      })
    }
  )
  .delete(
    "/:id",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService
        const [existing] = yield* dbService.query(
          (db) =>
            db
              .select({ id: tradeJournals.id, userId: tradeJournals.userId })
              .from(tradeJournals)
              .where(eq(tradeJournals.id, params.id))
              .limit(1),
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
        const invalidateFn = (gamificationService as Record<string, unknown>).invalidateGamificationCaches
        if (typeof invalidateFn === "function") invalidateFn()

        return { deleted: true }
      }),
      set
    ),
    { params: journalIdParamSchema }
  )
