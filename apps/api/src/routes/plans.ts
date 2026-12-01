import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, inArray } from "drizzle-orm"
import {
  DbService,
  roles,
  tradeJournals,
  tradingPlanRevisions,
  tradingPlans,
  userRoles,
  users
} from "@phark/db"
import {
  CreateTradingPlanSchema,
  ForbiddenError,
  NotFoundError,
  ReviewTradingPlanSchema,
  ReviseTradingPlanSchema,
  ValidationError,
  getCurrentPeriodKey,
  resolvePhiRank,
  toMonthKey,
  toWeekKey,
  type AssetClass,
  type PlanBias,
  type PlanChartItem,
  type PlanPeriodType,
  type PlanReviewOutcome
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"
import { syncUserMilestonesEffect } from "../services/gamification"

function normalizeCharts(items?: PlanChartItem[]): PlanChartItem[] {
  if (!items || !Array.isArray(items)) return []
  return items.slice(0, 4).map((item) => ({
    imageUrl: item.imageUrl,
    thumbUrl: item.thumbUrl || item.imageUrl,
    timeframe: item.timeframe?.trim() || undefined,
    caption: item.caption?.trim() || undefined,
    width: item.width,
    height: item.height
  }))
}

export const planRoutes = new Elysia({ prefix: "/api/plans" })
  .get(
    "/mine",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const allMyPlans = yield* dbService.query(
            (db) =>
              db
                .select()
                .from(tradingPlans)
                .where(eq(tradingPlans.userId, ctx.user.id))
                .orderBy(desc(tradingPlans.periodKey), desc(tradingPlans.updatedAt)),
            "plansListMine"
          )

          const planIds = allMyPlans.map((p) => p.id)
          const [allRevisions, userTrades] =
            planIds.length > 0
              ? yield* Effect.all([
                  dbService.query(
                    (db) =>
                      db
                        .select()
                        .from(tradingPlanRevisions)
                        .where(inArray(tradingPlanRevisions.planId, planIds))
                        .orderBy(tradingPlanRevisions.version),
                    "plansMineRevisions"
                  ),
                  dbService.query(
                    (db) =>
                      db
                        .select({ id: tradeJournals.id, metadata: tradeJournals.metadata })
                        .from(tradeJournals)
                        .where(eq(tradeJournals.userId, ctx.user.id)),
                    "plansMineTrades"
                  )
                ],
                { concurrency: "unbounded" }
              )
              : [[], []]

          const revMap = new Map<string, (typeof tradingPlanRevisions.$inferSelect)[]>()
          for (const rev of allRevisions) {
            const list = revMap.get(rev.planId) ?? []
            list.push(rev)
            revMap.set(rev.planId, list)
          }

          const linkedCountMap = new Map<string, number>()
          for (const tr of userTrades) {
            const pid = tr.metadata?.dailyPlanId
            if (pid) {
              linkedCountMap.set(pid, (linkedCountMap.get(pid) ?? 0) + 1)
            }
          }

          const filtered = allMyPlans.filter((p) => {
            if (query.periodType && p.periodType !== query.periodType) return false
            if (query.periodKey && p.periodKey !== query.periodKey) return false
            if (query.symbol && p.symbol.toUpperCase() !== query.symbol.trim().toUpperCase()) {
              return false
            }
            return true
          })

          const parentOptions = allMyPlans
            .filter((p) => p.periodType === "monthly" || p.periodType === "weekly")
            .slice(0, 30)
            .map((p) => ({
              id: p.id,
              periodType: p.periodType,
              periodKey: p.periodKey,
              symbol: p.symbol,
              bias: p.bias
            }))

          return {
            currentPeriods: {
              daily: getCurrentPeriodKey("daily"),
              weekly: getCurrentPeriodKey("weekly"),
              monthly: getCurrentPeriodKey("monthly")
            },
            plans: filtered.map((p) => ({
              ...p,
              revisions: revMap.get(p.id) ?? [],
              linkedTradeCount: linkedCountMap.get(p.id) ?? 0
            })),
            parentOptions
          }
        }),
        set
      ),
    {
      query: t.Object({
        periodType: t.Optional(t.String()),
        periodKey: t.Optional(t.String()),
        symbol: t.Optional(t.String())
      })
    }
  )
  .get(
    "/active-daily",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const dailyPlans = yield* dbService.query(
            (db) =>
              db
                .select()
                .from(tradingPlans)
                .where(
                  and(
                    eq(tradingPlans.userId, ctx.user.id),
                    eq(tradingPlans.periodType, "daily")
                  )
                )
                .orderBy(desc(tradingPlans.periodKey), desc(tradingPlans.updatedAt))
                .limit(20),
            "plansActiveDaily"
          )

          const todayKey = getCurrentPeriodKey("daily")
          const targetSymbol = query.symbol?.trim().toUpperCase()

          const matched = targetSymbol
            ? dailyPlans.find(
                (p) => p.symbol.toUpperCase() === targetSymbol && p.periodKey === todayKey
              ) ??
              dailyPlans.find((p) => p.symbol.toUpperCase() === targetSymbol) ??
              null
            : dailyPlans.find((p) => p.periodKey === todayKey) ?? dailyPlans[0] ?? null

          return {
            todayKey,
            matched,
            recentDailyPlans: dailyPlans.map((p) => ({
              id: p.id,
              periodKey: p.periodKey,
              symbol: p.symbol,
              assetClass: p.assetClass,
              bias: p.bias,
              version: p.version,
              reviewOutcome: p.reviewOutcome,
              narrative: p.narrative,
              keyLevels: p.keyLevels,
              invalidation: p.invalidation,
              executionTrigger: p.executionTrigger
            }))
          }
        }),
        set
      ),
    {
      query: t.Object({
        symbol: t.Optional(t.String())
      })
    }
  )
  .get(
    "/community",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const periodType: PlanPeriodType =
            query.periodType === "monthly" || query.periodType === "weekly"
              ? query.periodType
              : "daily"
          const currentKey = getCurrentPeriodKey(periodType)
          const periodKey = query.periodKey?.trim() || currentKey
          const isCurrentPeriod = periodKey === currentKey

          const [allPlansOfType, allUsers, allAssignments, allRoles, allReviewedPlans] =
            yield* Effect.all([
              dbService.query(
                (db) =>
                  db
                    .select()
                    .from(tradingPlans)
                    .where(eq(tradingPlans.periodType, periodType))
                    .orderBy(desc(tradingPlans.updatedAt)),
                "plansCommunityByType"
              ),
              dbService.query((db) => db.select().from(users), "plansCommunityUsers"),
              dbService.query((db) => db.select().from(userRoles), "plansCommunityUserRoles"),
              dbService.query((db) => db.select().from(roles), "plansCommunityRoles"),
              dbService.query(
                (db) =>
                  db
                    .select({
                      userId: tradingPlans.userId,
                      symbol: tradingPlans.symbol,
                      reviewOutcome: tradingPlans.reviewOutcome
                    })
                    .from(tradingPlans),
                "plansCommunityAccuracy"
              )
            ],
            { concurrency: "unbounded" }
          )

          const periodSet = new Set<string>([currentKey])
          for (const p of allPlansOfType) {
            periodSet.add(p.periodKey)
          }
          const availablePeriods = Array.from(periodSet).sort((a, b) => b.localeCompare(a)).slice(0, 30)

          const periodPlans = allPlansOfType.filter((p) => p.periodKey === periodKey)
          const participantIds = new Set(periodPlans.map((p) => p.userId))
          const symbolSet = new Set(periodPlans.map((p) => p.symbol.toUpperCase()))
          const userHasPublished = periodPlans.some((p) => p.userId === ctx.user.id)
          const unlocked = !isCurrentPeriod || userHasPublished

          if (!unlocked) {
            return {
              periodType,
              periodKey,
              currentKey,
              isCurrentPeriod,
              unlocked: false,
              userHasPublished: false,
              participantCount: participantIds.size,
              totalPlanCount: periodPlans.length,
              symbolCount: symbolSet.size,
              availablePeriods,
              consensus: [],
              plans: []
            }
          }

          const planIds = periodPlans.map((p) => p.id)
          const revisions =
            planIds.length > 0
              ? yield* dbService.query(
                  (db) =>
                    db
                      .select()
                      .from(tradingPlanRevisions)
                      .where(inArray(tradingPlanRevisions.planId, planIds))
                      .orderBy(tradingPlanRevisions.version),
                  "plansCommunityRevisions"
                )
              : []

          const revMap = new Map<string, (typeof tradingPlanRevisions.$inferSelect)[]>()
          for (const r of revisions) {
            const arr = revMap.get(r.planId) ?? []
            arr.push(r)
            revMap.set(r.planId, arr)
          }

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

          const symbolHistoryMap = new Map<string, { valid: number; invalidated: number }>()
          const userAccuracyMap = new Map<string, { valid: number; invalidated: number; total: number }>()
          for (const row of allReviewedPlans) {
            const sym = row.symbol.toUpperCase()
            const sStat = symbolHistoryMap.get(sym) ?? { valid: 0, invalidated: 0 }
            const uStat = userAccuracyMap.get(row.userId) ?? { valid: 0, invalidated: 0, total: 0 }
            uStat.total += 1
            if (row.reviewOutcome === "valid") {
              sStat.valid += 1
              uStat.valid += 1
            } else if (row.reviewOutcome === "invalidated") {
              sStat.invalidated += 1
              uStat.invalidated += 1
            }
            symbolHistoryMap.set(sym, sStat)
            userAccuracyMap.set(row.userId, uStat)
          }

          const consensusMap = new Map<
            string,
            {
              symbol: string
              assetClass: AssetClass
              totalPlans: number
              bullishCount: number
              bearishCount: number
              neutralCount: number
              validCount: number
              invalidatedCount: number
              noTradeCount: number
              participants: Set<string>
            }
          >()

          for (const plan of periodPlans) {
            const sym = plan.symbol.toUpperCase()
            const entry = consensusMap.get(sym) ?? {
              symbol: sym,
              assetClass: plan.assetClass,
              totalPlans: 0,
              bullishCount: 0,
              bearishCount: 0,
              neutralCount: 0,
              validCount: 0,
              invalidatedCount: 0,
              noTradeCount: 0,
              participants: new Set<string>()
            }
            entry.totalPlans += 1
            entry.participants.add(plan.userId)
            if (plan.bias === "bullish") entry.bullishCount += 1
            else if (plan.bias === "bearish") entry.bearishCount += 1
            else entry.neutralCount += 1

            if (plan.reviewOutcome === "valid") entry.validCount += 1
            else if (plan.reviewOutcome === "invalidated") entry.invalidatedCount += 1
            else if (plan.reviewOutcome === "no_trade") entry.noTradeCount += 1

            consensusMap.set(sym, entry)
          }

          const consensus = Array.from(consensusMap.values())
            .map((c) => {
              const hist = symbolHistoryMap.get(c.symbol) ?? { valid: 0, invalidated: 0 }
              const histDenom = hist.valid + hist.invalidated
              return {
                symbol: c.symbol,
                assetClass: c.assetClass,
                totalPlans: c.totalPlans,
                participantCount: c.participants.size,
                bullishCount: c.bullishCount,
                bearishCount: c.bearishCount,
                neutralCount: c.neutralCount,
                bullishPct: Math.round((c.bullishCount / c.totalPlans) * 100),
                bearishPct: Math.round((c.bearishCount / c.totalPlans) * 100),
                neutralPct: Math.round((c.neutralCount / c.totalPlans) * 100),
                validCount: c.validCount,
                invalidatedCount: c.invalidatedCount,
                noTradeCount: c.noTradeCount,
                historicalAccuracyPct:
                  histDenom > 0 ? Math.round((hist.valid / histDenom) * 100) : null
              }
            })
            .sort((a, b) => b.totalPlans - a.totalPlans)

          const symbolFilter = query.symbol?.trim().toUpperCase()
          const biasFilter = query.bias?.trim().toLowerCase()
          const outcomeFilter = query.outcome?.trim().toLowerCase()

          const filteredPlans = periodPlans
            .filter((p) => {
              if (symbolFilter && p.symbol.toUpperCase() !== symbolFilter) return false
              if (biasFilter && p.bias !== biasFilter) return false
              if (outcomeFilter && p.reviewOutcome !== outcomeFilter) return false
              return true
            })
            .map((p) => {
              const u = userMap.get(p.userId)
              const topRole = (userRoleMap.get(p.userId) ?? []).sort(
                (a, b) => b.priority - a.priority
              )[0]
              const uAcc = userAccuracyMap.get(p.userId)
              const accDenom = (uAcc?.valid ?? 0) + (uAcc?.invalidated ?? 0)
              const estPoints = (uAcc?.total ?? 0) * 50 + (uAcc?.valid ?? 0) * 30
              const estRank = resolvePhiRank(estPoints).rank

              return {
                ...p,
                revisions: revMap.get(p.id) ?? [],
                isMine: p.userId === ctx.user.id,
                author: {
                  userId: p.userId,
                  handle: u?.discordUsername || u?.telegramUsername || u?.name || "Trader",
                  roleName: topRole?.name ?? "Member",
                  roleBadgeTone: topRole?.badgeTone ?? ("neutral" as const),
                  rankRoman: estRank.roman,
                  rankName: estRank.name,
                  planAccuracyPct:
                    accDenom > 0 ? Math.round(((uAcc?.valid ?? 0) / accDenom) * 100) : null
                }
              }
            })

          return {
            periodType,
            periodKey,
            currentKey,
            isCurrentPeriod,
            unlocked: true,
            userHasPublished,
            participantCount: participantIds.size,
            totalPlanCount: periodPlans.length,
            symbolCount: symbolSet.size,
            availablePeriods,
            consensus,
            plans: filteredPlans
          }
        }),
        set
      ),
    {
      query: t.Object({
        periodType: t.Optional(t.String()),
        periodKey: t.Optional(t.String()),
        symbol: t.Optional(t.String()),
        bias: t.Optional(t.String()),
        outcome: t.Optional(t.String())
      })
    }
  )
  .post("/", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* decodeBody(CreateTradingPlanSchema, body)
        const dbService = yield* DbService

        const periodType = parsed.periodType as PlanPeriodType
        const periodKey = parsed.periodKey?.trim() || getCurrentPeriodKey(periodType)
        const symbol = parsed.symbol.trim().toUpperCase()
        const narrative = parsed.narrative.trim()

        if (!symbol) {
          return yield* Effect.fail(new ValidationError({ message: "Symbol is required" }))
        }
        if (narrative.length < 5) {
          return yield* Effect.fail(
            new ValidationError({ message: "Narrative minimal 5 karakter" })
          )
        }

        let resolvedParentId = parsed.parentPlanId?.trim() || null
        if (!resolvedParentId && periodType !== "monthly") {
          const parentType: PlanPeriodType = periodType === "daily" ? "weekly" : "monthly"
          const refDate =
            periodType === "daily" || periodType === "weekly"
              ? new Date(`${periodKey}T00:00:00Z`)
              : new Date()
          const targetParentKey =
            parentType === "weekly" ? toWeekKey(refDate) : toMonthKey(refDate)

          const [autoParent] = yield* dbService.query(
            (db) =>
              db
                .select({ id: tradingPlans.id })
                .from(tradingPlans)
                .where(
                  and(
                    eq(tradingPlans.userId, ctx.user.id),
                    eq(tradingPlans.periodType, parentType),
                    eq(tradingPlans.periodKey, targetParentKey),
                    eq(tradingPlans.symbol, symbol)
                  )
                )
                .orderBy(desc(tradingPlans.updatedAt))
                .limit(1),
            "plansAutoParent"
          )
          if (autoParent) {
            resolvedParentId = autoParent.id
          }
        }

        const id = crypto.randomUUID()
        const [created] = yield* dbService.query(
          (db) =>
            db
              .insert(tradingPlans)
              .values({
                id,
                userId: ctx.user.id,
                periodType,
                periodKey,
                assetClass: parsed.assetClass as AssetClass,
                symbol,
                bias: parsed.bias as PlanBias,
                narrative,
                keyLevels: parsed.keyLevels?.trim() || null,
                invalidation: parsed.invalidation?.trim() || null,
                executionTrigger: parsed.executionTrigger?.trim() || null,
                charts: normalizeCharts(parsed.charts ? [...parsed.charts] : undefined),
                parentPlanId: resolvedParentId,
                version: 1,
                reviewOutcome: "pending"
              })
              .returning(),
          "plansCreate"
        )

        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.ignore)

        return {
          plan: {
            ...created,
            revisions: [],
            linkedTradeCount: 0
          }
        }
      }),
      set
    )
  )
  .patch("/:id/revise", ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* decodeBody(ReviseTradingPlanSchema, body)
        const dbService = yield* DbService

        const reason = parsed.reason.trim()
        if (reason.length < 3) {
          return yield* Effect.fail(
            new ValidationError({
              message: "Alasan revisi wajib diisi (minimal 3 karakter)"
            })
          )
        }

        const [existing] = yield* dbService.query(
          (db) => db.select().from(tradingPlans).where(eq(tradingPlans.id, params.id)).limit(1),
          "plansGetForRevise"
        )
        if (!existing) {
          return yield* Effect.fail(new NotFoundError({ resource: "TradingPlan", id: params.id }))
        }
        if (existing.userId !== ctx.user.id) {
          return yield* Effect.fail(new ForbiddenError({ message: "Not your trading plan" }))
        }

        const nextVersion = existing.version + 1
        const nextBias = parsed.bias as PlanBias
        const nextNarrative = parsed.narrative.trim()
        const nextKeyLevels = parsed.keyLevels?.trim() || null
        const nextInvalidation = parsed.invalidation?.trim() || null
        const nextTrigger = parsed.executionTrigger?.trim() || null
        const nextCharts =
          parsed.charts !== undefined
            ? normalizeCharts([...parsed.charts])
            : existing.charts

        const [revision] = yield* dbService.query(
          (db) =>
            db
              .insert(tradingPlanRevisions)
              .values({
                id: crypto.randomUUID(),
                planId: existing.id,
                version: nextVersion,
                reason,
                previousBias: existing.bias,
                nextBias,
                previousKeyLevels: existing.keyLevels,
                nextKeyLevels,
                previousTrigger: existing.executionTrigger,
                nextTrigger,
                snapshot: {
                  version: existing.version,
                  bias: existing.bias,
                  narrative: existing.narrative,
                  keyLevels: existing.keyLevels,
                  invalidation: existing.invalidation,
                  executionTrigger: existing.executionTrigger,
                  charts: existing.charts
                }
              })
              .returning(),
          "plansInsertRevision"
        )

        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(tradingPlans)
              .set({
                bias: nextBias,
                narrative: nextNarrative,
                keyLevels: nextKeyLevels,
                invalidation: nextInvalidation,
                executionTrigger: nextTrigger,
                charts: nextCharts,
                version: nextVersion,
                updatedAt: new Date()
              })
              .where(eq(tradingPlans.id, existing.id))
              .returning(),
          "plansUpdateRevise"
        )

        const allRevisions = yield* dbService.query(
          (db) =>
            db
              .select()
              .from(tradingPlanRevisions)
              .where(eq(tradingPlanRevisions.planId, existing.id))
              .orderBy(tradingPlanRevisions.version),
          "plansRevisionsAfterRevise"
        )

        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.ignore)

        return {
          plan: {
            ...updated,
            revisions: allRevisions
          },
          revision
        }
      }),
      set
    )
  )
  .post("/:id/review", ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* decodeBody(ReviewTradingPlanSchema, body)
        const dbService = yield* DbService

        const [existing] = yield* dbService.query(
          (db) => db.select().from(tradingPlans).where(eq(tradingPlans.id, params.id)).limit(1),
          "plansGetForReview"
        )
        if (!existing) {
          return yield* Effect.fail(new NotFoundError({ resource: "TradingPlan", id: params.id }))
        }
        if (existing.userId !== ctx.user.id) {
          return yield* Effect.fail(new ForbiddenError({ message: "Not your trading plan" }))
        }

        const nextBeforeCharts =
          parsed.beforeCharts !== undefined && existing.charts.length === 0
            ? normalizeCharts([...parsed.beforeCharts])
            : existing.charts

        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(tradingPlans)
              .set({
                reviewOutcome: parsed.reviewOutcome as PlanReviewOutcome,
                reviewNotes: parsed.reviewNotes?.trim() || null,
                charts: nextBeforeCharts,
                afterCharts: normalizeCharts(parsed.afterCharts ? [...parsed.afterCharts] : undefined),
                reviewedAt: new Date(),
                updatedAt: new Date()
              })
              .where(eq(tradingPlans.id, existing.id))
              .returning(),
          "plansUpdateReview"
        )

        const allRevisions = yield* dbService.query(
          (db) =>
            db
              .select()
              .from(tradingPlanRevisions)
              .where(eq(tradingPlanRevisions.planId, existing.id))
              .orderBy(tradingPlanRevisions.version),
          "plansRevisionsAfterReview"
        )

        yield* syncUserMilestonesEffect(ctx.user.id).pipe(Effect.ignore)

        return {
          plan: {
            ...updated,
            revisions: allRevisions
          }
        }
      }),
      set
    )
  )
  .delete("/:id", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService

        const [existing] = yield* dbService.query(
          (db) => db.select().from(tradingPlans).where(eq(tradingPlans.id, params.id)).limit(1),
          "plansGetForDelete"
        )
        if (!existing) {
          return yield* Effect.fail(new NotFoundError({ resource: "TradingPlan", id: params.id }))
        }
        if (existing.userId !== ctx.user.id && !ctx.isAdmin) {
          return yield* Effect.fail(new ForbiddenError({ message: "Not authorized to delete plan" }))
        }

        yield* dbService.query(
          (db) => db.delete(tradingPlans).where(eq(tradingPlans.id, existing.id)),
          "plansDelete"
        )
        return { deleted: true }
      }),
      set
    )
  )
