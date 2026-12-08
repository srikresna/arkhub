import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, inArray, sql } from "drizzle-orm"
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
  toDayKey,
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
import {
  invalidateGamificationCaches,
  syncUserMilestonesEffect
} from "../services/gamification"

function normalizePlanPeriodKey(periodType: PlanPeriodType, raw?: string): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return getCurrentPeriodKey(periodType)
  if (periodType === "monthly") {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed) ? trimmed : null
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null
  const parsed = new Date(`${trimmed}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || toDayKey(parsed) !== trimmed) return null
  return periodType === "weekly" ? toWeekKey(parsed) : trimmed
}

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

const planIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export const planRoutes = new Elysia({ name: "phark.routes.plans", prefix: "/api/plans" })
  .get(
    "/mine",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService

          const periodTypeFilter = query.periodType?.trim() || undefined
          const periodKeyFilter = query.periodKey?.trim() || undefined
          const symbolFilter = query.symbol?.trim().toUpperCase() || undefined
          const hasFilter = Boolean(periodTypeFilter || periodKeyFilter || symbolFilter)

          const conditions = [eq(tradingPlans.userId, ctx.user.id)]
          if (periodTypeFilter) {
            conditions.push(eq(tradingPlans.periodType, periodTypeFilter as PlanPeriodType))
          }
          if (periodKeyFilter) {
            conditions.push(eq(tradingPlans.periodKey, periodKeyFilter))
          }
          if (symbolFilter) {
            conditions.push(sql`upper(${tradingPlans.symbol}) = ${symbolFilter}`)
          }

          const [filtered, parentRows] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select()
                    .from(tradingPlans)
                    .where(and(...conditions))
                    .orderBy(desc(tradingPlans.periodKey), desc(tradingPlans.updatedAt)),
                "plansListMine"
              ),
              hasFilter
                ? dbService.query(
                    (db) =>
                      db
                        .select({
                          id: tradingPlans.id,
                          periodType: tradingPlans.periodType,
                          periodKey: tradingPlans.periodKey,
                          symbol: tradingPlans.symbol,
                          bias: tradingPlans.bias
                        })
                        .from(tradingPlans)
                        .where(
                          and(
                            eq(tradingPlans.userId, ctx.user.id),
                            inArray(tradingPlans.periodType, ["monthly", "weekly"])
                          )
                        )
                        .orderBy(desc(tradingPlans.periodKey), desc(tradingPlans.updatedAt))
                        .limit(30),
                    "plansMineParentOptions"
                  )
                : Effect.succeed(
                    [] as {
                      id: string
                      periodType: PlanPeriodType
                      periodKey: string
                      symbol: string
                      bias: PlanBias
                    }[]
                  )
            ],
            { concurrency: "unbounded" }
          )

          const planIds = filtered.map((p) => p.id)
          const [allRevisions, linkedCountRows] =
            planIds.length > 0
              ? yield* Effect.all(
                  [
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
                          .select({
                            planId: sql<string>`${tradeJournals.metadata}->>'dailyPlanId'`,
                            count: sql<number>`count(*)::int`
                          })
                          .from(tradeJournals)
                          .where(
                            and(
                              eq(tradeJournals.userId, ctx.user.id),
                              inArray(
                                sql<string>`${tradeJournals.metadata}->>'dailyPlanId'`,
                                planIds
                              )
                            )
                          )
                          .groupBy(sql`${tradeJournals.metadata}->>'dailyPlanId'`),
                      "plansMineLinkedTradeCounts"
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
          for (const row of linkedCountRows) {
            if (row.planId) {
              linkedCountMap.set(row.planId, row.count)
            }
          }

          const parentOptions = hasFilter
            ? parentRows
            : filtered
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

          const [periodPlans, distinctPeriodRows] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select()
                    .from(tradingPlans)
                    .where(
                      and(
                        eq(tradingPlans.periodType, periodType),
                        eq(tradingPlans.periodKey, periodKey)
                      )
                    )
                    .orderBy(desc(tradingPlans.updatedAt)),
                "plansCommunityByPeriod"
              ),
              dbService.query(
                (db) =>
                  db
                    .selectDistinct({ periodKey: tradingPlans.periodKey })
                    .from(tradingPlans)
                    .where(eq(tradingPlans.periodType, periodType))
                    .orderBy(desc(tradingPlans.periodKey))
                    .limit(30),
                "plansCommunityAvailablePeriods"
              )
            ],
            { concurrency: "unbounded" }
          )

          const periodSet = new Set<string>([currentKey])
          for (const row of distinctPeriodRows) {
            periodSet.add(row.periodKey)
          }
          const availablePeriods = Array.from(periodSet)
            .sort((a, b) => b.localeCompare(a))
            .slice(0, 30)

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

          const symbolFilter = query.symbol?.trim().toUpperCase()
          const biasFilter = query.bias?.trim().toLowerCase()
          const outcomeFilter = query.outcome?.trim().toLowerCase()

          const matchingPlans = periodPlans.filter((p) => {
            if (symbolFilter && p.symbol.toUpperCase() !== symbolFilter) return false
            if (biasFilter && p.bias !== biasFilter) return false
            if (outcomeFilter && p.reviewOutcome !== outcomeFilter) return false
            return true
          })

          const matchingPlanIds = matchingPlans.map((p) => p.id)
          const matchingAuthorIds = Array.from(new Set(matchingPlans.map((p) => p.userId)))
          const consensusSymbols = Array.from(symbolSet)

          const [revisions, authorRows, authorRoleRows, symbolHistoryRows, userAccuracyRows] =
            yield* Effect.all(
              [
                matchingPlanIds.length > 0
                  ? dbService.query(
                      (db) =>
                        db
                          .select()
                          .from(tradingPlanRevisions)
                          .where(inArray(tradingPlanRevisions.planId, matchingPlanIds))
                          .orderBy(tradingPlanRevisions.version),
                      "plansCommunityRevisions"
                    )
                  : Effect.succeed([] as (typeof tradingPlanRevisions.$inferSelect)[]),
                matchingAuthorIds.length > 0
                  ? dbService.query(
                      (db) =>
                        db
                          .select({
                            id: users.id,
                            name: users.name,
                            discordUsername: users.discordUsername,
                            telegramUsername: users.telegramUsername
                          })
                          .from(users)
                          .where(inArray(users.id, matchingAuthorIds)),
                      "plansCommunityUsers"
                    )
                  : Effect.succeed(
                      [] as {
                        id: string
                        name: string
                        discordUsername: string | null
                        telegramUsername: string | null
                      }[]
                    ),
                matchingAuthorIds.length > 0
                  ? dbService.query(
                      (db) =>
                        db
                          .select({
                            userId: userRoles.userId,
                            name: roles.name,
                            badgeTone: roles.badgeTone,
                            priority: roles.priority
                          })
                          .from(userRoles)
                          .innerJoin(roles, eq(userRoles.roleId, roles.id))
                          .where(inArray(userRoles.userId, matchingAuthorIds))
                          .orderBy(desc(roles.priority)),
                      "plansCommunityUserRoles"
                    )
                  : Effect.succeed(
                      [] as {
                        userId: string
                        name: string
                        badgeTone: "neutral" | "ink" | "phi" | "profit"
                        priority: number
                      }[]
                    ),
                consensusSymbols.length > 0
                  ? dbService.query(
                      (db) =>
                        db
                          .select({
                            symbol: sql<string>`upper(${tradingPlans.symbol})`,
                            valid: sql<number>`count(*) filter (where ${tradingPlans.reviewOutcome} = 'valid')::int`,
                            invalidated: sql<number>`count(*) filter (where ${tradingPlans.reviewOutcome} = 'invalidated')::int`
                          })
                          .from(tradingPlans)
                          .where(inArray(sql<string>`upper(${tradingPlans.symbol})`, consensusSymbols))
                          .groupBy(sql`upper(${tradingPlans.symbol})`),
                      "plansCommunitySymbolAccuracy"
                    )
                  : Effect.succeed([] as { symbol: string; valid: number; invalidated: number }[]),
                matchingAuthorIds.length > 0
                  ? dbService.query(
                      (db) =>
                        db
                          .select({
                            userId: tradingPlans.userId,
                            total: sql<number>`count(*)::int`,
                            valid: sql<number>`count(*) filter (where ${tradingPlans.reviewOutcome} = 'valid')::int`,
                            invalidated: sql<number>`count(*) filter (where ${tradingPlans.reviewOutcome} = 'invalidated')::int`
                          })
                          .from(tradingPlans)
                          .where(inArray(tradingPlans.userId, matchingAuthorIds))
                          .groupBy(tradingPlans.userId),
                      "plansCommunityUserAccuracy"
                    )
                  : Effect.succeed(
                      [] as { userId: string; total: number; valid: number; invalidated: number }[]
                    )
              ],
              { concurrency: "unbounded" }
            )

          const revMap = new Map<string, (typeof tradingPlanRevisions.$inferSelect)[]>()
          for (const r of revisions) {
            const arr = revMap.get(r.planId) ?? []
            arr.push(r)
            revMap.set(r.planId, arr)
          }

          const userMap = new Map(authorRows.map((u) => [u.id, u]))
          const topRoleMap = new Map<
            string,
            { name: string; badgeTone: "neutral" | "ink" | "phi" | "profit" }
          >()
          for (const row of authorRoleRows) {
            if (!topRoleMap.has(row.userId)) {
              topRoleMap.set(row.userId, { name: row.name, badgeTone: row.badgeTone })
            }
          }

          const symbolHistoryMap = new Map<string, { valid: number; invalidated: number }>()
          for (const row of symbolHistoryRows) {
            symbolHistoryMap.set(row.symbol, { valid: row.valid, invalidated: row.invalidated })
          }

          const userAccuracyMap = new Map<
            string,
            { valid: number; invalidated: number; total: number }
          >()
          for (const row of userAccuracyRows) {
            userAccuracyMap.set(row.userId, {
              valid: row.valid,
              invalidated: row.invalidated,
              total: row.total
            })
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

          const filteredPlans = matchingPlans.map((p) => {
            const u = userMap.get(p.userId)
            const topRole = topRoleMap.get(p.userId)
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
        const periodKey = normalizePlanPeriodKey(periodType, parsed.periodKey)
        if (!periodKey) {
          return yield* Effect.fail(new ValidationError({ message: "Invalid periodKey format" }))
        }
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
        if (resolvedParentId) {
          const [ownedParent] = yield* dbService.query(
            (db) =>
              db
                .select({ id: tradingPlans.id })
                .from(tradingPlans)
                .where(
                  and(
                    eq(tradingPlans.id, resolvedParentId!),
                    eq(tradingPlans.userId, ctx.user.id)
                  )
                )
                .limit(1),
            "plansVerifyParent"
          )
          if (!ownedParent) {
            return yield* Effect.fail(
              new ValidationError({
                message: "Parent trading plan not found or does not belong to current user",
                field: "parentPlanId"
              })
            )
          }
        }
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
  .patch(
    "/:id/revise",
    ({ request, params, body, set }) =>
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

        const { revision, updated, allRevisions } = yield* dbService.query(
          async (db) =>
            db.transaction(async (tx) => {
              const [rev] = await tx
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
                .returning()

              const [upd] = await tx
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
                .returning()

              const revs = await tx
                .select()
                .from(tradingPlanRevisions)
                .where(eq(tradingPlanRevisions.planId, existing.id))
                .orderBy(tradingPlanRevisions.version)

              return { revision: rev, updated: upd, allRevisions: revs }
            }),
          "plansReviseTx"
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
    ),
    { params: planIdParamSchema }
  )
  .post(
    "/:id/review",
    ({ request, params, body, set }) =>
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

        const [[updated], allRevisions] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .update(tradingPlans)
                  .set({
                    reviewOutcome: parsed.reviewOutcome as PlanReviewOutcome,
                    reviewNotes: parsed.reviewNotes?.trim() || null,
                    charts: nextBeforeCharts,
                    afterCharts: normalizeCharts(
                      parsed.afterCharts ? [...parsed.afterCharts] : undefined
                    ),
                    reviewedAt: new Date(),
                    updatedAt: new Date()
                  })
                  .where(eq(tradingPlans.id, existing.id))
                  .returning(),
              "plansUpdateReview"
            ),
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(tradingPlanRevisions)
                  .where(eq(tradingPlanRevisions.planId, existing.id))
                  .orderBy(tradingPlanRevisions.version),
              "plansRevisionsAfterReview"
            )
          ],
          { concurrency: "unbounded" }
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
    ),
    { params: planIdParamSchema }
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
              .select({ id: tradingPlans.id, userId: tradingPlans.userId })
              .from(tradingPlans)
              .where(eq(tradingPlans.id, params.id))
              .limit(1),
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
        invalidateGamificationCaches()
        return { deleted: true }
      }),
      set
    ),
    { params: planIdParamSchema }
  )
