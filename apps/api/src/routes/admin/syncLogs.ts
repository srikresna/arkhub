import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { count, desc, eq } from "drizzle-orm"
import { DbService, adminAuditLogs, botJobs, roleSyncLogs, users } from "@phark/db"
import { NotFoundError } from "@phark/shared"
import { AppConfigService } from "../../services/config"
import { requireAdmin } from "../../middleware/session"
import { runEffect } from "../../runtime"

const syncJobIdParamSchema = t.Object({
  jobId: t.String({ minLength: 1, maxLength: 128 })
})

export const adminSyncLogsRoutes = new Elysia({ name: "phark.routes.admin.syncLogs" })
  .get("/sync-logs", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const config = yield* AppConfigService
        const dbService = yield* DbService

        const [logs, failedJobs, pendingCountRows] = yield* Effect.all(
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
              (db) =>
                db
                  .select({ total: count() })
                  .from(botJobs)
                  .where(eq(botJobs.status, "pending")),
              "countPendingJobs"
            )
          ],
          { concurrency: "unbounded" }
        )

        return {
          discordConfigured: config.discordBotConfigured,
          telegramConfigured: config.telegramBotConfigured,
          pendingJobCount: Number(pendingCountRows[0]?.total ?? 0),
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
  .post(
    "/sync-logs/:jobId/retry",
    ({ request, params, set }) =>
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
    ),
    { params: syncJobIdParamSchema }
  )
  .get("/audit-logs", ({ request, query, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const rawLimit = Number(query.limit)
        const limit =
          Number.isFinite(rawLimit) && rawLimit > 0
            ? Math.min(100, Math.floor(rawLimit))
            : 50

        const rows = yield* dbService.query(
          (db) =>
            db
              .select({
                log: adminAuditLogs,
                actorName: users.name,
                actorEmail: users.email
              })
              .from(adminAuditLogs)
              .leftJoin(users, eq(adminAuditLogs.actorUserId, users.id))
              .orderBy(desc(adminAuditLogs.createdAt))
              .limit(limit),
          "listAdminAuditLogs"
        )

        return {
          auditLogs: rows.map((row) => ({
            ...row.log,
            actorName: row.actorName,
            actorEmail: row.actorEmail
          }))
        }
      }),
      set
    )
  )
