import { Effect } from "effect"
import { and, asc, eq, sql } from "drizzle-orm"
import { DbService, chartQuestScenarios, type PharkDatabase } from "@phark/db"
import { DatabaseError } from "@phark/shared"
import { JobQueueService } from "./jobs"

export const QUEST_PROMOTION_ADVISORY_LOCK_ID = 884209

export interface QuestAdvisoryLockHandle {
  readonly release: () => Promise<void>
}

export interface PromotedDailyQuestSummary {
  readonly id: string
  readonly slug: string
  readonly questNumber: number
  readonly title: string
}

export interface BroadcastDailyQuestPayload {
  readonly scenarioId: string
  readonly slug: string
  readonly questNumber: number
  readonly title: string
}

export interface QuestPromotionStore {
  readonly tryAcquireLock: (lockId: number) => Promise<QuestAdvisoryLockHandle | null>
  readonly findPublishedDailyForDate: (
    utcDateKey: string
  ) => Promise<{ id: string; slug: string; questNumber: number | null; title: string } | null>
  readonly findNextPromotionCandidate: (utcDateKey: string) => Promise<{ id: string } | null>
  readonly promoteScenario: (
    scenarioId: string,
    utcDateKey: string,
    now: Date
  ) => Promise<PromotedDailyQuestSummary>
  readonly enqueueBroadcastJob: (payload: BroadcastDailyQuestPayload) => Promise<string>
}

export type PromoteDailyQuestResult =
  | {
      readonly promoted: true
      readonly scenarioId: string
      readonly slug: string
      readonly questNumber: number
      readonly title: string
      readonly utcDateKey: string
      readonly jobId: string
    }
  | {
      readonly promoted: false
      readonly reason: "lock_busy" | "already_published" | "no_candidate"
      readonly utcDateKey: string
    }

type PgReservedSql = {
  <T extends readonly Record<string, unknown>[] = readonly Record<string, unknown>[]>(
    template: TemplateStringsArray,
    ...parameters: readonly unknown[]
  ): Promise<T>
  readonly release: () => void
}

type PgPoolClient = {
  readonly reserve: () => Promise<PgReservedSql>
}

function resolvePgLockClient(db: PharkDatabase): PgPoolClient {
  const candidate = (db as unknown as { readonly $client?: PgPoolClient }).$client
  if (!candidate || typeof candidate.reserve !== "function") {
    throw new Error("PostgreSQL client reserve() is unavailable for advisory lock")
  }
  return candidate
}

export function createPgQuestPromotionStore(
  db: PharkDatabase,
  enqueueBroadcast: (payload: BroadcastDailyQuestPayload) => Promise<string>
): QuestPromotionStore {
  return {
    tryAcquireLock: async (lockId: number) => {
      const sqlClient = resolvePgLockClient(db)
      let reserved: PgReservedSql | null = null
      try {
        reserved = await sqlClient.reserve()
        const rows = await reserved<{ locked: boolean }[]>`
          SELECT pg_try_advisory_lock(${lockId}) AS locked
        `
        const locked = Boolean(rows[0]?.locked)
        if (!locked) {
          reserved.release()
          return null
        }
        const handle = reserved
        reserved = null
        return {
          release: async () => {
            try {
              await handle`SELECT pg_advisory_unlock(${lockId})`.catch(() => undefined)
            } finally {
              handle.release()
            }
          }
        }
      } catch (err) {
        if (reserved) {
          reserved.release()
        }
        throw err
      }
    },
    findPublishedDailyForDate: async (utcDateKey: string) => {
      const [row] = await db
        .select({
          id: chartQuestScenarios.id,
          slug: chartQuestScenarios.slug,
          questNumber: chartQuestScenarios.questNumber,
          title: chartQuestScenarios.title
        })
        .from(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.kind, "daily"),
            eq(chartQuestScenarios.status, "published"),
            eq(chartQuestScenarios.activeDateKey, utcDateKey)
          )
        )
        .limit(1)
      return row ?? null
    },
    findNextPromotionCandidate: async (utcDateKey: string) => {
      const [scheduled] = await db
        .select({ id: chartQuestScenarios.id })
        .from(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.kind, "daily"),
            eq(chartQuestScenarios.status, "scheduled"),
            eq(chartQuestScenarios.activeDateKey, utcDateKey)
          )
        )
        .orderBy(asc(chartQuestScenarios.createdAt), asc(chartQuestScenarios.id))
        .limit(1)
      if (scheduled) return scheduled

      const dateMatchOrder = sql`CASE WHEN ${chartQuestScenarios.activeDateKey} = ${utcDateKey} THEN 0 ELSE 1 END`

      const [approved] = await db
        .select({ id: chartQuestScenarios.id })
        .from(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.kind, "daily"),
            eq(chartQuestScenarios.status, "approved")
          )
        )
        .orderBy(dateMatchOrder, asc(chartQuestScenarios.createdAt), asc(chartQuestScenarios.id))
        .limit(1)
      if (approved) return approved

      const [draft] = await db
        .select({ id: chartQuestScenarios.id })
        .from(chartQuestScenarios)
        .where(
          and(
            eq(chartQuestScenarios.kind, "daily"),
            eq(chartQuestScenarios.status, "draft")
          )
        )
        .orderBy(dateMatchOrder, asc(chartQuestScenarios.createdAt), asc(chartQuestScenarios.id))
        .limit(1)
      return draft ?? null
    },
    promoteScenario: async (scenarioId: string, utcDateKey: string, now: Date) => {
      return db.transaction(async (tx) => {
        const [maxRow] = await tx
          .select({
            maxNum: sql<number>`COALESCE(MAX(${chartQuestScenarios.questNumber}), 0)::int`
          })
          .from(chartQuestScenarios)
        const [existing] = await tx
          .select({
            id: chartQuestScenarios.id,
            questNumber: chartQuestScenarios.questNumber
          })
          .from(chartQuestScenarios)
          .where(eq(chartQuestScenarios.id, scenarioId))
          .limit(1)
        if (!existing) {
          throw new Error(`Quest scenario ${scenarioId} not found for promotion`)
        }
        const nextQuestNumber = existing.questNumber ?? (maxRow?.maxNum ?? 0) + 1
        const [updated] = await tx
          .update(chartQuestScenarios)
          .set({
            questNumber: nextQuestNumber,
            status: "published",
            activeDateKey: utcDateKey,
            publishedAt: now,
            updatedAt: now
          })
          .where(eq(chartQuestScenarios.id, scenarioId))
          .returning({
            id: chartQuestScenarios.id,
            slug: chartQuestScenarios.slug,
            questNumber: chartQuestScenarios.questNumber,
            title: chartQuestScenarios.title
          })
        if (!updated || updated.questNumber === null) {
          throw new Error(`Failed to promote quest scenario ${scenarioId}`)
        }
        return {
          id: updated.id,
          slug: updated.slug,
          questNumber: updated.questNumber,
          title: updated.title
        }
      })
    },
    enqueueBroadcastJob: enqueueBroadcast
  }
}

async function runPromotionWithStore(
  store: QuestPromotionStore,
  utcDateKey: string,
  now: Date
): Promise<PromoteDailyQuestResult> {
  const lockHandle = await store.tryAcquireLock(QUEST_PROMOTION_ADVISORY_LOCK_ID)
  if (!lockHandle) {
    return {
      promoted: false,
      reason: "lock_busy",
      utcDateKey
    }
  }
  try {
    const existing = await store.findPublishedDailyForDate(utcDateKey)
    if (existing) {
      return {
        promoted: false,
        reason: "already_published",
        utcDateKey
      }
    }
    const candidate = await store.findNextPromotionCandidate(utcDateKey)
    if (!candidate) {
      return {
        promoted: false,
        reason: "no_candidate",
        utcDateKey
      }
    }
    const promoted = await store.promoteScenario(candidate.id, utcDateKey, now)
    const jobId = await store.enqueueBroadcastJob({
      scenarioId: promoted.id,
      slug: promoted.slug,
      questNumber: promoted.questNumber,
      title: promoted.title
    })
    return {
      promoted: true,
      scenarioId: promoted.id,
      slug: promoted.slug,
      questNumber: promoted.questNumber,
      title: promoted.title,
      utcDateKey,
      jobId
    }
  } finally {
    await lockHandle.release()
  }
}

export function promoteDailyQuestForDateEffect(
  utcDateKey: string
): Effect.Effect<PromoteDailyQuestResult, DatabaseError, DbService | JobQueueService>
export function promoteDailyQuestForDateEffect(
  utcDateKey: string,
  deps: { readonly store: QuestPromotionStore; readonly now?: () => Date }
): Effect.Effect<PromoteDailyQuestResult, DatabaseError, never>
export function promoteDailyQuestForDateEffect(
  utcDateKey: string,
  deps?: { readonly store: QuestPromotionStore; readonly now?: () => Date }
): Effect.Effect<PromoteDailyQuestResult, DatabaseError, DbService | JobQueueService> {
  if (deps?.store) {
    const store = deps.store
    const nowFn = deps.now ?? (() => new Date())
    return Effect.tryPromise({
      try: () => runPromotionWithStore(store, utcDateKey, nowFn()),
      catch: (cause) =>
        new DatabaseError({
          message: `Daily quest promotion failed for ${utcDateKey}`,
          cause
        })
    })
  }

  return Effect.gen(function* () {
    const dbService = yield* DbService
    const jobs = yield* JobQueueService
    const store = createPgQuestPromotionStore(dbService.db, (payload) =>
      Effect.runPromise(
        jobs.enqueue("broadcast_daily_quest", {
          scenarioId: payload.scenarioId,
          slug: payload.slug,
          questNumber: payload.questNumber,
          title: payload.title
        })
      )
    )
    return yield* Effect.tryPromise({
      try: () => runPromotionWithStore(store, utcDateKey, new Date()),
      catch: (cause) =>
        new DatabaseError({
          message: `Daily quest promotion failed for ${utcDateKey}`,
          cause
        })
    })
  }).pipe(Effect.withSpan("quest.promoteDailyForDate"))
}
