import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, gte, lt, lte, or } from "drizzle-orm"
import {
  DbService,
  periodReviews,
  tradeJournals,
  tradingPlans,
  tradingPlaybooks
} from "@phark/db"
import {
  CreatePeriodReviewSchema,
  ValidationError,
  getCurrentPeriodKey,
  toDayKey,
  toWeekKey,
  type PeriodReviewSummary,
  type ReviewRitualPeriodType
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"

const MONTH_KEY_RE = /^(\d{4})-(0[1-9]|1[0-2])$/
const ISO_DAY_KEY_RE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const ISO_WEEK_KEY_RE = /^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/

function parseIsoWeekStartUtc(weekKey: string): Date | null {
  const dayMatch = ISO_DAY_KEY_RE.exec(weekKey)
  if (dayMatch) {
    const year = Number(dayMatch[1])
    const month = Number(dayMatch[2])
    const day = Number(dayMatch[3])
    const candidate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
    if (
      Number.isNaN(candidate.getTime()) ||
      candidate.getUTCFullYear() !== year ||
      candidate.getUTCMonth() !== month - 1 ||
      candidate.getUTCDate() !== day
    ) {
      return null
    }
    const normalizedMonday = toWeekKey(candidate)
    const [my, mm, md] = normalizedMonday.split("-").map(Number)
    return new Date(Date.UTC(my!, mm! - 1, md!, 0, 0, 0, 0))
  }

  const weekMatch = ISO_WEEK_KEY_RE.exec(weekKey)
  if (!weekMatch) return null
  const year = Number(weekMatch[1])
  const week = Number(weekMatch[2])
  if (!Number.isInteger(year) || !Number.isInteger(week) || week < 1 || week > 53) return null
  const jan4 = new Date(Date.UTC(year, 0, 4, 0, 0, 0, 0))
  const jan4Day = jan4.getUTCDay() || 7
  const week1Monday = new Date(jan4.getTime() - (jan4Day - 1) * 86_400_000)
  return new Date(week1Monday.getTime() + (week - 1) * 7 * 86_400_000)
}

export function resolvePeriodBounds(
  periodType: ReviewRitualPeriodType,
  rawPeriodKey: string
): { start: Date; end: Date; canonicalKey: string } | null {
  if (periodType === "monthly") {
    const match = MONTH_KEY_RE.exec(rawPeriodKey)
    if (!match) return null
    const year = Number(match[1])
    const month = Number(match[2])
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0))
    const end = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0))
    return { start, end, canonicalKey: rawPeriodKey }
  }

  const start = parseIsoWeekStartUtc(rawPeriodKey)
  if (!start) return null
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000)
  return { start, end, canonicalKey: toWeekKey(start) }
}

function buildPeriodSummary(
  trades: readonly {
    id: string
    symbol: string
    direction: string
    assetClass: string
    rMultiple: number | null
    netPnl: number | null
    currency?: string | null
    openedAt: Date
    metadata: {
      planAdherence?: string
      planAdherenceNote?: string
      playbookId?: string
    } | null
  }[],
  plans: readonly {
    id: string
    periodType: string
    periodKey: string
    reviewOutcome: string
  }[],
  playbookNameMap: ReadonlyMap<string, string>
): PeriodReviewSummary {
  let wins = 0
  let losses = 0
  let netR = 0
  const pnlByCurrency = new Map<string, number>()
  let onPlanTrades = 0
  let onPlanWins = 0
  let onPlanR = 0
  let offPlanTrades = 0
  let offPlanWins = 0
  let offPlanR = 0

  let bestTrade: PeriodReviewSummary["bestTrade"] = null
  let worstTrade: PeriodReviewSummary["worstTrade"] = null
  let biggestOffPlan: PeriodReviewSummary["biggestOffPlan"] = null

  const playbookAgg = new Map<
    string,
    { id: string; name: string; trades: number; wins: number; totalR: number }
  >()

  for (const tr of trades) {
    const r = tr.rMultiple !== null && Number.isFinite(tr.rMultiple) ? tr.rMultiple : null
    const pnl = tr.netPnl !== null && Number.isFinite(tr.netPnl) ? tr.netPnl : null
    if (r !== null) {
      netR += r
      if (r > 0) wins += 1
      else if (r < 0) losses += 1

      if (!bestTrade || r > bestTrade.rMultiple) {
        bestTrade = {
          id: tr.id,
          symbol: tr.symbol,
          direction: tr.direction,
          rMultiple: Number(r.toFixed(2)),
          netPnl: pnl,
          openedAt: tr.openedAt.toISOString()
        }
      }
      if (!worstTrade || r < worstTrade.rMultiple) {
        worstTrade = {
          id: tr.id,
          symbol: tr.symbol,
          direction: tr.direction,
          rMultiple: Number(r.toFixed(2)),
          netPnl: pnl,
          openedAt: tr.openedAt.toISOString()
        }
      }
    }
    if (pnl !== null) {
      const ccy = (tr.currency ?? "USD").trim().toUpperCase() || "USD"
      pnlByCurrency.set(ccy, (pnlByCurrency.get(ccy) ?? 0) + pnl)
    }

    const adherence = tr.metadata?.planAdherence
    if (adherence === "aligned" || adherence === "revised_plan") {
      onPlanTrades += 1
      if (r !== null) {
        if (r > 0) onPlanWins += 1
        onPlanR += r
      }
    } else if (adherence === "off_plan" || adherence === "no_plan") {
      offPlanTrades += 1
      if (r !== null) {
        if (r > 0) offPlanWins += 1
        offPlanR += r
      }
      if (adherence === "off_plan") {
        if (!biggestOffPlan || (r ?? 0) < (biggestOffPlan.rMultiple ?? 0)) {
          biggestOffPlan = {
            id: tr.id,
            symbol: tr.symbol,
            direction: tr.direction,
            rMultiple: r !== null ? Number(r.toFixed(2)) : null,
            netPnl: pnl,
            note: tr.metadata?.planAdherenceNote ?? null,
            openedAt: tr.openedAt.toISOString()
          }
        }
      }
    }

    const pbId = tr.metadata?.playbookId
    if (pbId && playbookNameMap.has(pbId)) {
      const existing = playbookAgg.get(pbId) ?? {
        id: pbId,
        name: playbookNameMap.get(pbId)!,
        trades: 0,
        wins: 0,
        totalR: 0
      }
      existing.trades += 1
      if (r !== null) {
        if (r > 0) existing.wins += 1
        existing.totalR += r
      }
      playbookAgg.set(pbId, existing)
    }
  }

  const validPlans = plans.filter((p) => p.reviewOutcome === "valid").length
  const invalidatedPlans = plans.filter((p) => p.reviewOutcome === "invalidated").length
  const noTradeDays = new Set(
    plans.filter((p) => p.reviewOutcome === "no_trade").map((p) => p.periodKey)
  ).size
  const decided = wins + losses
  const adherenceTotal = onPlanTrades + offPlanTrades

  const netPnlByCurrency: Record<string, number> = {}
  for (const [ccy, val] of pnlByCurrency.entries()) {
    netPnlByCurrency[ccy] = Number(val.toFixed(2))
  }
  const currencyKeys = Object.keys(netPnlByCurrency)
  const netPnl =
    currencyKeys.length === 1
      ? netPnlByCurrency[currencyKeys[0]!]!
      : (netPnlByCurrency.USD ?? 0)

  return {
    totalTrades: trades.length,
    wins,
    losses,
    winrate: decided > 0 ? Number(((wins / decided) * 100).toFixed(1)) : 0,
    netR: Number(netR.toFixed(2)),
    netPnl,
    netPnlByCurrency,
    planAdherencePct:
      adherenceTotal > 0 ? Math.round((onPlanTrades / adherenceTotal) * 100) : null,
    planAccuracyPct:
      validPlans + invalidatedPlans > 0
        ? Math.round((validPlans / (validPlans + invalidatedPlans)) * 100)
        : null,
    noTradeDays,
    onPlanStats: {
      trades: onPlanTrades,
      winrate: onPlanTrades > 0 ? Math.round((onPlanWins / onPlanTrades) * 100) : null,
      totalR: Number(onPlanR.toFixed(2))
    },
    offPlanStats: {
      trades: offPlanTrades,
      winrate: offPlanTrades > 0 ? Math.round((offPlanWins / offPlanTrades) * 100) : null,
      totalR: Number(offPlanR.toFixed(2))
    },
    bestTrade,
    worstTrade,
    biggestOffPlan,
    playbookBreakdown: Array.from(playbookAgg.values())
      .map((pb) => ({
        ...pb,
        winrate: pb.trades > 0 ? Math.round((pb.wins / pb.trades) * 100) : 0,
        totalR: Number(pb.totalR.toFixed(2))
      }))
      .sort((a, b) => b.totalR - a.totalR)
  }
}

function loadPeriodContext(
  userId: string,
  periodType: ReviewRitualPeriodType,
  bounds: { start: Date; end: Date; canonicalKey: string }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const startDay = toDayKey(bounds.start)
    const endDay = toDayKey(new Date(bounds.end.getTime() - 1))

    const [trades, plans, playbooks, existingRows] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select({
                id: tradeJournals.id,
                symbol: tradeJournals.symbol,
                direction: tradeJournals.direction,
                assetClass: tradeJournals.assetClass,
                rMultiple: tradeJournals.rMultiple,
                netPnl: tradeJournals.netPnl,
                currency: tradeJournals.currency,
                openedAt: tradeJournals.openedAt,
                metadata: tradeJournals.metadata
              })
              .from(tradeJournals)
              .where(
                and(
                  eq(tradeJournals.userId, userId),
                  gte(tradeJournals.openedAt, bounds.start),
                  lt(tradeJournals.openedAt, bounds.end)
                )
              )
              .orderBy(desc(tradeJournals.openedAt)),
          "periodContextTrades"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                id: tradingPlans.id,
                periodType: tradingPlans.periodType,
                periodKey: tradingPlans.periodKey,
                reviewOutcome: tradingPlans.reviewOutcome
              })
              .from(tradingPlans)
              .where(
                and(
                  eq(tradingPlans.userId, userId),
                  or(
                    and(
                      eq(tradingPlans.periodType, "daily"),
                      gte(tradingPlans.periodKey, startDay),
                      lte(tradingPlans.periodKey, endDay)
                    ),
                    and(
                      eq(tradingPlans.periodType, periodType),
                      eq(tradingPlans.periodKey, bounds.canonicalKey)
                    )
                  )
                )
              ),
          "periodContextPlans"
        ),
        dbService.query(
          (db) =>
            db
              .select({ id: tradingPlaybooks.id, name: tradingPlaybooks.name })
              .from(tradingPlaybooks)
              .where(eq(tradingPlaybooks.userId, userId)),
          "periodContextPlaybooks"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(periodReviews)
              .where(
                and(
                  eq(periodReviews.userId, userId),
                  eq(periodReviews.periodType, periodType),
                  eq(periodReviews.periodKey, bounds.canonicalKey)
                )
              )
              .limit(1),
          "periodContextExisting"
        )
      ],
      { concurrency: "unbounded" }
    )

    const summary = buildPeriodSummary(
      trades,
      plans,
      new Map(playbooks.map((p) => [p.id, p.name]))
    )

    return {
      trades,
      summary,
      existingReview: existingRows[0] ?? null
    }
  })
}

export const reviewsRitualRoutes = new Elysia({
  name: "phark.routes.reviewsRitual",
  prefix: "/api/reviews-ritual"
})
  .get(
    "/calendar",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const monthKey = query.month?.trim() || getCurrentPeriodKey("monthly")
          const bounds = resolvePeriodBounds("monthly", monthKey)
          if (!bounds) {
            return yield* Effect.fail(
              new ValidationError({
                message: "Invalid month format. Expected YYYY-MM.",
                field: "month"
              })
            )
          }

          const startDay = toDayKey(bounds.start)
          const endDay = toDayKey(new Date(bounds.end.getTime() - 1))
          const dbService = yield* DbService
          const [trades, monthPlans] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select({
                      id: tradeJournals.id,
                      symbol: tradeJournals.symbol,
                      assetClass: tradeJournals.assetClass,
                      direction: tradeJournals.direction,
                      rMultiple: tradeJournals.rMultiple,
                      netPnl: tradeJournals.netPnl,
                      currency: tradeJournals.currency,
                      openedAt: tradeJournals.openedAt,
                      metadata: tradeJournals.metadata
                    })
                    .from(tradeJournals)
                    .where(
                      and(
                        eq(tradeJournals.userId, ctx.user.id),
                        gte(tradeJournals.openedAt, bounds.start),
                        lt(tradeJournals.openedAt, bounds.end)
                      )
                    )
                    .orderBy(tradeJournals.openedAt),
                "calendarTrades"
              ),
              dbService.query(
                (db) =>
                  db
                    .select({
                      id: tradingPlans.id,
                      periodKey: tradingPlans.periodKey,
                      symbol: tradingPlans.symbol,
                      reviewOutcome: tradingPlans.reviewOutcome
                    })
                    .from(tradingPlans)
                    .where(
                      and(
                        eq(tradingPlans.userId, ctx.user.id),
                        eq(tradingPlans.periodType, "daily"),
                        gte(tradingPlans.periodKey, startDay),
                        lte(tradingPlans.periodKey, endDay)
                      )
                    ),
                "calendarPlans"
              )
            ],
            { concurrency: "unbounded" }
          )

          interface DayBucket {
            dayKey: string
            tradeCount: number
            wins: number
            losses: number
            netR: number
            netPnl: number
            netPnlByCurrency: Record<string, number>
            onPlanCount: number
            offPlanCount: number
            noTradePlanCount: number
            trades: {
              id: string
              symbol: string
              direction: string
              rMultiple: number | null
              netPnl: number | null
              planAdherence: string | null
            }[]
          }

          const dayMap = new Map<string, DayBucket>()
          const ensureDay = (dayKey: string): DayBucket => {
            const existing = dayMap.get(dayKey)
            if (existing) return existing
            const next: DayBucket = {
              dayKey,
              tradeCount: 0,
              wins: 0,
              losses: 0,
              netR: 0,
              netPnl: 0,
              netPnlByCurrency: {},
              onPlanCount: 0,
              offPlanCount: 0,
              noTradePlanCount: 0,
              trades: []
            }
            dayMap.set(dayKey, next)
            return next
          }

          let totalWins = 0
          let totalLosses = 0
          let totalR = 0
          const totalPnlByCurrency = new Map<string, number>()
          let totalOnPlan = 0
          let totalAdherenceChecked = 0

          for (const tr of trades) {
            const dayKey = toDayKey(tr.openedAt)
            const bucket = ensureDay(dayKey)
            bucket.tradeCount += 1
            if (tr.rMultiple !== null && Number.isFinite(tr.rMultiple)) {
              bucket.netR += tr.rMultiple
              totalR += tr.rMultiple
              if (tr.rMultiple > 0) {
                bucket.wins += 1
                totalWins += 1
              } else if (tr.rMultiple < 0) {
                bucket.losses += 1
                totalLosses += 1
              }
            }
            if (tr.netPnl !== null && Number.isFinite(tr.netPnl)) {
              const ccy = (tr.currency ?? "USD").trim().toUpperCase() || "USD"
              bucket.netPnlByCurrency[ccy] = (bucket.netPnlByCurrency[ccy] ?? 0) + tr.netPnl
              totalPnlByCurrency.set(ccy, (totalPnlByCurrency.get(ccy) ?? 0) + tr.netPnl)
            }
            const adherence = tr.metadata?.planAdherence ?? null
            if (adherence === "aligned" || adherence === "revised_plan") {
              bucket.onPlanCount += 1
              totalOnPlan += 1
              totalAdherenceChecked += 1
            } else if (adherence === "off_plan" || adherence === "no_plan") {
              bucket.offPlanCount += 1
              totalAdherenceChecked += 1
            }
            bucket.trades.push({
              id: tr.id,
              symbol: tr.symbol,
              direction: tr.direction,
              rMultiple: tr.rMultiple,
              netPnl: tr.netPnl,
              planAdherence: adherence
            })
          }

          for (const pl of monthPlans) {
            if (pl.reviewOutcome === "no_trade") {
              const bucket = ensureDay(pl.periodKey)
              bucket.noTradePlanCount += 1
            }
          }

          const days = Array.from(dayMap.values())
            .map((d) => {
              const roundedByCcy: Record<string, number> = {}
              for (const [ccy, val] of Object.entries(d.netPnlByCurrency)) {
                roundedByCcy[ccy] = Number(val.toFixed(2))
              }
              const keys = Object.keys(roundedByCcy)
              const dayNetPnl = keys.length === 1 ? roundedByCcy[keys[0]!]! : (roundedByCcy.USD ?? 0)
              return {
                ...d,
                netR: Number(d.netR.toFixed(2)),
                netPnl: dayNetPnl,
                netPnlByCurrency: roundedByCcy
              }
            })
            .sort((a, b) => a.dayKey.localeCompare(b.dayKey))

          const decided = totalWins + totalLosses
          const noTradeDays = days.filter((d) => d.noTradePlanCount > 0 && d.tradeCount === 0).length
          const summaryPnlByCurrency: Record<string, number> = {}
          for (const [ccy, val] of totalPnlByCurrency.entries()) {
            summaryPnlByCurrency[ccy] = Number(val.toFixed(2))
          }
          const summaryCcyKeys = Object.keys(summaryPnlByCurrency)
          const totalNetPnl =
            summaryCcyKeys.length === 1
              ? summaryPnlByCurrency[summaryCcyKeys[0]!]!
              : (summaryPnlByCurrency.USD ?? 0)

          return {
            monthKey: bounds.canonicalKey,
            days,
            summary: {
              totalTrades: trades.length,
              wins: totalWins,
              losses: totalLosses,
              winrate: decided > 0 ? Number(((totalWins / decided) * 100).toFixed(1)) : 0,
              netR: Number(totalR.toFixed(2)),
              netPnl: totalNetPnl,
              netPnlByCurrency: summaryPnlByCurrency,
              noTradeDays,
              activeDays: days.filter((d) => d.tradeCount > 0).length,
              onPlanPct:
                totalAdherenceChecked > 0
                  ? Math.round((totalOnPlan / totalAdherenceChecked) * 100)
                  : null
            }
          }
        }),
        set
      ),
    {
      query: t.Object({
        month: t.Optional(t.String())
      })
    }
  )
  .get(
    "/preview",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const periodType: ReviewRitualPeriodType =
            query.periodType === "monthly" ? "monthly" : "weekly"
          const rawKey = query.periodKey?.trim() || getCurrentPeriodKey(periodType)
          const bounds = resolvePeriodBounds(periodType, rawKey)
          if (!bounds) {
            return yield* Effect.fail(
              new ValidationError({
                message: "Invalid periodKey for selected periodType.",
                field: "periodKey"
              })
            )
          }

          const { summary, existingReview } = yield* loadPeriodContext(
            ctx.user.id,
            periodType,
            bounds
          )

          return {
            periodType,
            periodKey: bounds.canonicalKey,
            summary,
            existingReview
          }
        }),
        set
      ),
    {
      query: t.Object({
        periodType: t.Optional(t.String()),
        periodKey: t.Optional(t.String())
      })
    }
  )
  .get("/", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService
        const reviews = yield* dbService.query(
          (db) =>
            db
              .select()
              .from(periodReviews)
              .where(eq(periodReviews.userId, ctx.user.id))
              .orderBy(desc(periodReviews.periodKey), desc(periodReviews.updatedAt))
              .limit(36),
          "listPeriodReviews"
        )
        return { reviews }
      }),
      set
    )
  )
  .post("/", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* decodeBody(CreatePeriodReviewSchema, body)
        const bounds = resolvePeriodBounds(parsed.periodType, parsed.periodKey.trim())
        if (!bounds) {
          return yield* Effect.fail(
            new ValidationError({ message: "Invalid periodKey format.", field: "periodKey" })
          )
        }

        const { trades, summary } = yield* loadPeriodContext(
          ctx.user.id,
          parsed.periodType,
          bounds
        )
        const ownedTradeIds = new Set(trades.map((tr) => tr.id))

        if (parsed.bestTradeId && !ownedTradeIds.has(parsed.bestTradeId)) {
          return yield* Effect.fail(
            new ValidationError({
              message: "Selected bestTradeId does not belong to your trades in this period.",
              field: "bestTradeId"
            })
          )
        }
        if (parsed.worstTradeId && !ownedTradeIds.has(parsed.worstTradeId)) {
          return yield* Effect.fail(
            new ValidationError({
              message: "Selected worstTradeId does not belong to your trades in this period.",
              field: "worstTradeId"
            })
          )
        }

        const now = new Date()
        const dbService = yield* DbService
        const [saved] = yield* dbService.query(
          (db) =>
            db
              .insert(periodReviews)
              .values({
                id: crypto.randomUUID(),
                userId: ctx.user.id,
                periodType: parsed.periodType,
                periodKey: bounds.canonicalKey,
                summaryJson: summary,
                bestTradeId: parsed.bestTradeId ?? summary.bestTrade?.id ?? null,
                worstTradeId: parsed.worstTradeId ?? summary.worstTrade?.id ?? null,
                biggestLesson: parsed.biggestLesson.trim(),
                keepDoing: parsed.keepDoing?.trim() || null,
                stopDoing: parsed.stopDoing?.trim() || null,
                nextFocus: parsed.nextFocus?.trim() || null,
                submittedToMentor: parsed.submittedToMentor ?? false,
                createdAt: now,
                updatedAt: now
              })
              .onConflictDoUpdate({
                target: [
                  periodReviews.userId,
                  periodReviews.periodType,
                  periodReviews.periodKey
                ],
                set: {
                  summaryJson: summary,
                  bestTradeId: parsed.bestTradeId ?? summary.bestTrade?.id ?? null,
                  worstTradeId: parsed.worstTradeId ?? summary.worstTrade?.id ?? null,
                  biggestLesson: parsed.biggestLesson.trim(),
                  keepDoing: parsed.keepDoing?.trim() || null,
                  stopDoing: parsed.stopDoing?.trim() || null,
                  nextFocus: parsed.nextFocus?.trim() || null,
                  submittedToMentor: parsed.submittedToMentor ?? false,
                  updatedAt: now
                }
              })
              .returning(),
          "upsertPeriodReview"
        )
        return { review: saved! }
      }),
      set
    )
  )
