import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { Effect, Layer } from "effect"
import { DbService } from "@phark/db"
import {
  DEFAULT_ROLE_SYNC_MAX_ATTEMPTS,
  STALE_PROCESSING_TIMEOUT_MS,
  reapStaleProcessingJobs,
  runStaleProcessingReaper
} from "./worker"

describe("reapStaleProcessingJobs", () => {
  const nowMs = Date.UTC(2026, 11, 16, 12, 0, 0)

  it("requeues stale processing bot_jobs older than 5m and marks exhausted ones failed", () => {
    const plan = reapStaleProcessingJobs(
      [
        {
          id: "job-stale-retry",
          source: "bot_jobs",
          status: "processing",
          attempts: 1,
          maxAttempts: 5,
          updatedAt: new Date(nowMs - STALE_PROCESSING_TIMEOUT_MS - 1_000)
        },
        {
          id: "job-stale-exhausted",
          source: "bot_jobs",
          status: "processing",
          attempts: 4,
          maxAttempts: 5,
          updatedAt: new Date(nowMs - 10 * 60_000)
        },
        {
          id: "job-fresh-processing",
          source: "bot_jobs",
          status: "processing",
          attempts: 1,
          maxAttempts: 5,
          updatedAt: new Date(nowMs - STALE_PROCESSING_TIMEOUT_MS + 1_000)
        },
        {
          id: "job-exact-boundary",
          source: "bot_jobs",
          status: "processing",
          attempts: 1,
          maxAttempts: 5,
          updatedAt: new Date(nowMs - STALE_PROCESSING_TIMEOUT_MS)
        },
        {
          id: "job-pending-ignored",
          source: "bot_jobs",
          status: "pending",
          attempts: 0,
          maxAttempts: 5,
          updatedAt: new Date(nowMs - 30 * 60_000)
        }
      ],
      nowMs
    )

    assert.equal(plan.requeuedCount, 1)
    assert.equal(plan.failedCount, 1)
    assert.equal(plan.skippedCount, 3)
    assert.equal(plan.updates.length, 2)

    const requeued = plan.updates.find((u) => u.id === "job-stale-retry")!
    assert.equal(requeued.source, "bot_jobs")
    assert.equal(requeued.nextStatus, "pending")
    assert.equal(requeued.nextAttempts, 2)

    const failed = plan.updates.find((u) => u.id === "job-stale-exhausted")!
    assert.equal(failed.source, "bot_jobs")
    assert.equal(failed.nextStatus, "failed")
    assert.equal(failed.nextAttempts, 5)
  })

  it("handles stale role_sync_logs with default maxAttempts fallback", () => {
    const plan = reapStaleProcessingJobs(
      [
        {
          id: "log-stale-retry",
          source: "role_sync_logs",
          status: "processing",
          attempts: 0,
          updatedAt: new Date(nowMs - 8 * 60_000)
        },
        {
          id: "log-stale-maxed",
          source: "role_sync_logs",
          status: "processing",
          attempts: DEFAULT_ROLE_SYNC_MAX_ATTEMPTS - 1,
          updatedAt: new Date(nowMs - 15 * 60_000)
        },
        {
          id: "log-synced-ignored",
          source: "role_sync_logs",
          status: "synced",
          attempts: 1,
          updatedAt: new Date(nowMs - 60 * 60_000)
        }
      ],
      nowMs
    )

    assert.equal(plan.requeuedCount, 1)
    assert.equal(plan.failedCount, 1)
    assert.equal(plan.skippedCount, 1)

    const retryLog = plan.updates.find((u) => u.id === "log-stale-retry")!
    assert.equal(retryLog.nextStatus, "pending")
    assert.equal(retryLog.nextAttempts, 1)

    const failedLog = plan.updates.find((u) => u.id === "log-stale-maxed")!
    assert.equal(failedLog.nextStatus, "failed")
    assert.equal(failedLog.nextAttempts, DEFAULT_ROLE_SYNC_MAX_ATTEMPTS)
  })
})

describe("runStaleProcessingReaper", () => {
  it("queries stale bot_jobs and role_sync_logs and applies status updates", async () => {
    const nowMs = Date.UTC(2026, 11, 16, 15, 0, 0)
    const appliedUpdates: Array<{ label: string; values: Record<string, unknown> }> = []

    const mockDbLayer = Layer.succeed(DbService, {
      db: {} as never,
      query: <A>(op: (db: unknown) => Promise<A>, label?: string) => {
        if (label === "findStaleBotJobs") {
          return Effect.succeed([
            {
              id: "bj-1",
              status: "processing",
              attempts: 2,
              maxAttempts: 5,
              updatedAt: new Date(nowMs - 7 * 60_000)
            },
            {
              id: "bj-2",
              status: "processing",
              attempts: 4,
              maxAttempts: 5,
              updatedAt: new Date(nowMs - 9 * 60_000)
            }
          ] as unknown as A)
        }
        if (label === "findStaleRoleSyncLogs") {
          return Effect.succeed([
            {
              id: "rsl-1",
              status: "processing",
              attempts: 1,
              createdAt: new Date(nowMs - 6 * 60_000)
            }
          ] as unknown as A)
        }
        if (label === "reapStaleBotJob" || label === "reapStaleRoleSyncLog") {
          const fakeDb = {
            update: () => ({
              set: (values: Record<string, unknown>) => ({
                where: () => {
                  appliedUpdates.push({ label, values })
                  return Promise.resolve()
                }
              })
            })
          }
          return Effect.tryPromise(() => op(fakeDb)) as Effect.Effect<A, never>
        }
        return Effect.succeed([] as unknown as A)
      }
    } as never)

    const plan = await Effect.runPromise(runStaleProcessingReaper(nowMs).pipe(Effect.provide(mockDbLayer)))

    assert.equal(plan.requeuedCount, 2)
    assert.equal(plan.failedCount, 1)
    assert.equal(appliedUpdates.length, 3)

    const botRequeue = appliedUpdates.find((u) => u.label === "reapStaleBotJob" && u.values.status === "pending")
    const botFail = appliedUpdates.find((u) => u.label === "reapStaleBotJob" && u.values.status === "failed")
    const logRequeue = appliedUpdates.find((u) => u.label === "reapStaleRoleSyncLog")

    assert.ok(botRequeue)
    assert.equal(botRequeue.values.attempts, 3)
    assert.ok(botFail)
    assert.equal(botFail.values.attempts, 5)
    assert.ok(logRequeue)
    assert.equal(logRequeue.values.status, "pending")
    assert.equal(logRequeue.values.attempts, 2)
    assert.equal(logRequeue.values.completedAt, null)
  })
})
