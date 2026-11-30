import { Elysia } from "elysia"
import { Effect } from "effect"
import { desc, eq } from "drizzle-orm"
import { DbService, botJobs, roleSyncLogs, users } from "@phark/db"
import { NotFoundError } from "@phark/shared"
import { AppConfigService } from "../../services/config"
import { requireAdmin } from "../../middleware/session"
import { runEffect } from "../../runtime"

export const adminSyncLogsRoutes = new Elysia()
  .get("/sync-logs", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const config = yield* AppConfigService
        const dbService = yield* DbService

        const [logs, failedJobs, pendingJobs] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .select({
                    log: roleSyncLogs,
                    userName: users.name
                  })
                  .from(roleSyncLogs)
                  .leftJoin(users, eq(roleSyncLogs.userId, users.id))
                  .orderBy(desc(roleSyncLogs.createdAt))
                  .limit(100),
              "listSyncAudit"
            ),
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(botJobs)
                  .where(eq(botJobs.status, "failed"))
                  .orderBy(desc(botJobs.updatedAt))
                  .limit(50),
              "listFailedJobs"
            ),
            dbService.query(
              (db) => db.select().from(botJobs).where(eq(botJobs.status, "pending")),
              "countPendingJobs"
            )
          ],
          { concurrency: "unbounded" }
        )

        return {
          discordConfigured: config.discordBotConfigured,
          telegramConfigured: config.telegramBotConfigured,
          pendingJobCount: pendingJobs.length,
          failedJobs,
          logs: logs.map((row) => ({
            ...row.log,
            userName: row.userName
          }))
        }
      }),
      set
    )
  )
  .post("/sync-logs/:jobId/retry", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(botJobs)
              .set({
                status: "pending",
                attempts: 0,
                runAt: new Date(),
                lastError: null,
                updatedAt: new Date()
              })
              .where(eq(botJobs.id, params.jobId))
              .returning(),
          "retryBotJob"
        )
        if (!updated) {
          return yield* Effect.fail(new NotFoundError({ resource: "Bot job", id: params.jobId }))
        }
        return { job: updated }
      }),
      set
    )
  )
