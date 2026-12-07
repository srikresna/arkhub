import { Effect } from "effect"
import { and, eq, sql } from "drizzle-orm"
import { DbService, tradeJournals, tradeReviews, tradingPlans, tradingPlaybooks } from "@phark/db"
import {
  computeJournalAnalytics,
  ValidationError,
  type AssetClass,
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
