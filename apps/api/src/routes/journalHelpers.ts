import { Effect } from "effect"
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm"
import {
  DbService,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  tradingPlans,
  tradingPlaybooks,
  users
} from "@phark/db"
import {
  computeJournalAnalytics,
  ForbiddenError,
  NotFoundError,
  resolveDefaultTradeMarket,
  ValidationError,
  type AssetClass,
  type CreateTradeInput,
  type ReviewStatus,
  type TradeChartInput,
  type TradeMetadata,
  type TradeWatchSnapshot
} from "@phark/shared"

export function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&")
}

export function generateShareSlug(symbol: string): string {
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

export function mapTradeChartsForInsert(journalId: string, charts: readonly TradeChartInput[]) {
  return charts.map((c, idx) => ({
    id: crypto.randomUUID(),
    journalId,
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
}

export function buildUpdatedTradeMetadata(
  existing: { readonly assetClass: AssetClass; readonly metadata: TradeMetadata | null },
  parsed: CreateTradeInput,
  validatedMetadata: TradeMetadata
): TradeMetadata {
  return {
    market:
      parsed.metadata?.market ??
      (parsed.assetClass !== existing.assetClass
        ? resolveDefaultTradeMarket(parsed.assetClass)
        : (existing.metadata?.market ?? resolveDefaultTradeMarket(parsed.assetClass))),
    ...(existing.metadata?.share ? { share: existing.metadata.share } : {}),
    ...(existing.metadata?.watchSnapshot && validatedMetadata.watchSnapshot === undefined
      ? { watchSnapshot: existing.metadata.watchSnapshot }
      : {}),
    ...(existing.metadata?.deskSnapshot && validatedMetadata.deskSnapshot === undefined
      ? { deskSnapshot: existing.metadata.deskSnapshot }
      : {}),
    ...validatedMetadata
  }
}

export function listUserJournalTrades(
  userId: string,
  query: {
    readonly assetClass?: string
    readonly reviewStatus?: string
    readonly q?: string
  }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const conditions = [eq(tradeJournals.userId, userId)]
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
  })
}

export function getJournalTradeDetail(userId: string, isMentor: boolean, tradeId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [trade] = yield* dbService.query(
      (db) => db.select().from(tradeJournals).where(eq(tradeJournals.id, tradeId)),
      "getTrade"
    )
    if (!trade) {
      return yield* Effect.fail(new NotFoundError({ resource: "Trade journal", id: tradeId }))
    }
    if (trade.userId !== userId && !isMentor) {
      return yield* Effect.fail(new ForbiddenError({ message: "Trade journal is private" }))
    }

    const linkedPlanId = trade.metadata?.dailyPlanId?.trim() || null
    const linkedPlaybookId = trade.metadata?.playbookId?.trim() || null

    const [charts, reviews, linkedPlanRows, linkedPlaybookRows] = yield* Effect.all(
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
        ),
        linkedPlanId
          ? dbService.query(
              (db) =>
                db
                  .select({
                    id: tradingPlans.id,
                    periodKey: tradingPlans.periodKey,
                    symbol: tradingPlans.symbol,
                    bias: tradingPlans.bias,
                    version: tradingPlans.version,
                    narrative: tradingPlans.narrative,
                    charts: tradingPlans.charts,
                    afterCharts: tradingPlans.afterCharts
                  })
                  .from(tradingPlans)
                  .where(
                    and(
                      eq(tradingPlans.id, linkedPlanId),
                      eq(tradingPlans.userId, trade.userId)
                    )
                  )
                  .limit(1),
              "getTradeLinkedPlan"
            )
          : Effect.succeed([]),
        linkedPlaybookId
          ? dbService.query(
              (db) =>
                db
                  .select({
                    id: tradingPlaybooks.id,
                    name: tradingPlaybooks.name,
                    setupType: tradingPlaybooks.setupType,
                    entryCriteria: tradingPlaybooks.entryCriteria,
                    checklistItems: tradingPlaybooks.checklistItems
                  })
                  .from(tradingPlaybooks)
                  .where(
                    and(
                      eq(tradingPlaybooks.id, linkedPlaybookId),
                      eq(tradingPlaybooks.userId, trade.userId)
                    )
                  )
                  .limit(1),
              "getTradeLinkedPlaybook"
            )
          : Effect.succeed([])
      ],
      { concurrency: "unbounded" }
    )

    return {
      trade,
      charts,
      reviews,
      linkedPlan: linkedPlanRows[0] ?? null,
      linkedPlaybook: linkedPlaybookRows[0] ?? null
    }
  })
}

export function loadUserJournalAnalytics(userId: string, assetClass?: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const conditions = [eq(tradeJournals.userId, userId)]
    if (assetClass) {
      conditions.push(eq(tradeJournals.assetClass, assetClass as AssetClass))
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
                dailyPlanId: sql<string | null>`${tradeJournals.metadata}->>'dailyPlanId'`,
                watchSnapshot: sql<TradeWatchSnapshot | null>`${tradeJournals.metadata}->'watchSnapshot'`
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

    return computeJournalAnalytics(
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
        setupTags: r.setupTags,
        watchSnapshot: r.watchSnapshot ?? null
      }))
    )
  })
}

export function resolveValidatedPlanMetadata(userId: string, metadata: TradeMetadata) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const linkedPlaybookId = metadata.playbookId?.trim() || ""
    if (linkedPlaybookId) {
      const [playbook] = yield* dbService.query(
        (db) =>
          db
            .select({ id: tradingPlaybooks.id })
            .from(tradingPlaybooks)
            .where(
              and(
                eq(tradingPlaybooks.id, linkedPlaybookId),
                eq(tradingPlaybooks.userId, userId)
              )
            )
            .limit(1),
        "verifyLinkedPlaybook"
      )
      if (!playbook) {
        return yield* Effect.fail(
          new ValidationError({
            message: "Linked Playbook was not found or does not belong to you.",
            field: "playbookId"
          })
        )
      }
    }

    const sanitizedPlaybook = linkedPlaybookId
      ? {
          playbookId: linkedPlaybookId,
          playbookChecklistChecked: metadata.playbookChecklistChecked
        }
      : {
          playbookId: undefined,
          playbookChecklistChecked: undefined
        }

    const linkedPlanId = metadata.dailyPlanId?.trim() || ""
    if (!linkedPlanId) {
      return {
        ...metadata,
        ...sanitizedPlaybook,
        dailyPlanId: undefined,
        planAdherenceNote: undefined,
        planAdherence: metadata.planAdherence
      }
    }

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
          )
          .limit(1),
      "verifyLinkedDailyPlan"
    )

    if (!plan) {
      return yield* Effect.fail(
        new ValidationError({
          message: "Linked Daily Plan was not found or does not belong to you.",
          field: "dailyPlanId"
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
      ...sanitizedPlaybook,
      dailyPlanId: linkedPlanId,
      planAdherence: adherence
    }
  })
}
