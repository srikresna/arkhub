import { Effect } from "effect"
import { and, eq } from "drizzle-orm"
import { DbService, tradingPlans } from "@phark/db"
import { ValidationError, type TradeMetadata } from "@phark/shared"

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

export function resolveValidatedPlanMetadata(userId: string, metadata: TradeMetadata) {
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
