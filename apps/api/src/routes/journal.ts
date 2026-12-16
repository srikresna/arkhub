import { Elysia, t } from "elysia"
import { Effect, Schema } from "effect"
import { eq } from "drizzle-orm"
import { DbService, tradeJournalCharts, tradeJournals } from "@phark/db"
import {
  CreateTradeSchema,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  resolveDefaultTradeMarket,
  type ReviewStatus,
  type TradeShareConfig
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { runEffect } from "../runtime"
import * as gamificationService from "../services/gamification"
import { syncUserMilestonesEffect } from "../services/gamification"
import {
  buildUpdatedTradeMetadata,
  generateShareSlug,
  getJournalTradeDetail,
  listUserJournalTrades,
  loadUserJournalAnalytics,
  mapTradeChartsForInsert,
  resolveValidatedPlanMetadata
} from "./journalHelpers"
import { loadFxQuoteSpotMapForSymbol, resolveTradeExecutionFields } from "./journalSizing"
import { lookupDeskTapeSnapshot } from "../services/watchIntradayDesk"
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
          return yield* listUserJournalTrades(ctx.user.id, query)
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
          const summary = yield* loadUserJournalAnalytics(ctx.user.id, query.assetClass)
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
          return yield* getJournalTradeDetail(ctx.user.id, ctx.isMentor, params.id)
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
        const spotPriceMap = yield* loadFxQuoteSpotMapForSymbol(parsed.symbol)
        const execution = resolveTradeExecutionFields(parsed, now, undefined, spotPriceMap)
        const deskSnapshot =
          validatedMetadata.deskSnapshot === undefined
            ? yield* lookupDeskTapeSnapshot(parsed.symbol, execution.openedAt).pipe(
                Effect.catchAll((err) =>
                  Effect.logWarning("desk snapshot lookup failed; trade saved without it", {
                    symbol: parsed.symbol,
                    error: String(err)
                  }).pipe(Effect.as(null))
                )
              )
            : null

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
                metadata: {
                  market: resolveDefaultTradeMarket(parsed.assetClass),
                  ...validatedMetadata,
                  ...(deskSnapshot ? { deskSnapshot } : {})
                },
                reviewStatus,
                submittedAt: parsed.submitForReview ? now : null
              })
              .returning(),
          "insertTrade"
        )

        if (parsed.charts && parsed.charts.length > 0) {
          yield* dbService.query(
            (db) => db.insert(tradeJournalCharts).values(mapTradeChartsForInsert(id, parsed.charts!)),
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
                  assetClass: tradeJournals.assetClass,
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
                  setupTags: tradeJournals.setupTags,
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
            return yield* Effect.fail(
              new ForbiddenError({ message: "Cannot edit another member's trade" })
            )
          }

          const validatedMetadata = yield* resolveValidatedPlanMetadata(ctx.user.id, parsed.metadata)
          const rMultiple = parsed.rMultiple ?? null
          const netPnl = parsed.netPnl ?? null
          const now = new Date()
          const spotPriceMap = yield* loadFxQuoteSpotMapForSymbol(parsed.symbol)
          const execution = resolveTradeExecutionFields(parsed, now, existing, spotPriceMap)
          const nextSetupTags =
            parsed.setupTags !== undefined ? [...parsed.setupTags] : existing.setupTags
          const nextMetadata = buildUpdatedTradeMetadata(existing, parsed, validatedMetadata)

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
                    setupTags: nextSetupTags,
                    metadata: nextMetadata,
                    updatedAt: now
                  })
                  .where(eq(tradeJournals.id, params.id))
                  .returning()

                if (parsed.charts !== undefined) {
                  await tx
                    .delete(tradeJournalCharts)
                    .where(eq(tradeJournalCharts.journalId, params.id))
                  if (parsed.charts.length > 0) {
                    await tx
                      .insert(tradeJournalCharts)
                      .values(mapTradeChartsForInsert(params.id, parsed.charts))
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
                  assetClass: tradeJournals.assetClass,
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
                    market:
                      existing.metadata?.market ?? resolveDefaultTradeMarket(existing.assetClass),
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
          const invalidateFn = (gamificationService as Record<string, unknown>)
            .invalidateGamificationCaches
          if (typeof invalidateFn === "function") invalidateFn()

          return { deleted: true }
        }),
        set
      ),
    { params: journalIdParamSchema }
  )
