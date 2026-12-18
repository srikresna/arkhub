import { Context, Effect, Layer } from "effect"
import { DbService, botJobs, roleSyncLogs } from "@phark/db"
import { DatabaseError } from "@phark/shared"

export type BotJobType =
  | "sync_user_roles"
  | "broadcast_resource"
  | "broadcast_daily_quest"
  | "remind_live"
  | "notify_review"
  | "notify_milestone"

export class JobQueueService extends Context.Tag("@phark/JobQueueService")<
  JobQueueService,
  {
    readonly enqueue: (
      type: BotJobType,
      payload: Record<string, unknown>,
      runAt?: Date
    ) => Effect.Effect<string, DatabaseError>
    readonly recordSyncLog: (entry: {
      userId?: string | null
      roleId?: string | null
      platform: "discord" | "telegram"
      action:
        | "assign_role"
        | "revoke_role"
        | "invite_group"
        | "kick_group"
        | "broadcast"
        | "dm_notify"
      status: "pending" | "synced" | "failed"
      targetId?: string | null
      message: string
      errorDetail?: string | null
    }) => Effect.Effect<string, DatabaseError>
  }
>() {}

export const JobQueueServiceLive = Layer.effect(
  JobQueueService,
  Effect.gen(function* () {
    const dbService = yield* DbService

    return {
      enqueue: (type, payload, runAt) =>
        Effect.gen(function* () {
          const id = crypto.randomUUID()
          yield* dbService.query(
            (db) =>
              db.insert(botJobs).values({
                id,
                type,
                payload,
                status: "pending",
                runAt: runAt ?? new Date()
              }),
            `enqueue:${type}`
          )
          return id
        }),
      recordSyncLog: (entry) =>
        Effect.gen(function* () {
          const id = crypto.randomUUID()
          yield* dbService.query(
            (db) =>
              db.insert(roleSyncLogs).values({
                id,
                userId: entry.userId ?? null,
                roleId: entry.roleId ?? null,
                platform: entry.platform,
                action: entry.action,
                status: entry.status,
                targetId: entry.targetId ?? null,
                message: entry.message,
                errorDetail: entry.errorDetail ?? null,
                completedAt: entry.status === "synced" ? new Date() : null
              }),
            "recordSyncLog"
          )
          return id
        })
    }
  })
)
