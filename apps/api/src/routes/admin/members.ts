import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm"
import { DbService, roleSyncLogs, roles, userRoles, users } from "@phark/db"
import { NotFoundError, ValidationError } from "@phark/shared"
import { extractClientIp } from "../../middleware/rateLimit"
import { invalidateAuthContextCache, requireAdmin } from "../../middleware/session"
import { runEffect } from "../../runtime"
import { insertAdminAuditLog } from "../../services/adminAudit"
import { invalidateGamificationCaches } from "../../services/gamification"
import { JobQueueService } from "../../services/jobs"

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&")
}

const memberIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export const adminMembersRoutes = new Elysia({ name: "phark.routes.admin.members" })
  .get(
    "/members",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* requireAdmin(request.headers)
          const dbService = yield* DbService

          const conditions = []
          const search = query.q?.trim()
          if (search) {
            const pattern = `%${escapeLikePattern(search)}%`
            conditions.push(
              or(
                ilike(users.name, pattern),
                ilike(users.email, pattern),
                ilike(users.discordUsername, pattern),
                ilike(users.telegramUsername, pattern)
              )!
            )
          }

          if (query.roleId) {
            conditions.push(
              sql`EXISTS (SELECT 1 FROM ${userRoles} WHERE ${userRoles.userId} = ${users.id} AND ${userRoles.roleId} = ${query.roleId})`
            )
          }

          if (query.syncStatus) {
            conditions.push(
              sql`COALESCE(
                (SELECT ${roleSyncLogs.status} FROM ${roleSyncLogs} WHERE ${roleSyncLogs.userId} = ${users.id} ORDER BY ${roleSyncLogs.createdAt} DESC LIMIT 1),
                CASE WHEN NULLIF(${users.discordUserId}, '') IS NOT NULL OR NULLIF(${users.telegramUserId}, '') IS NOT NULL THEN 'synced' ELSE 'unlinked' END
              ) = ${query.syncStatus}`
            )
          }

          const hasFilters = conditions.length > 0
          const whereClause = hasFilters ? and(...conditions) : undefined

          const [matchedUsers, totalCountRows] = yield* Effect.all(
            [
              dbService.query(
                (db) => {
                  const base = db
                    .select({
                      id: users.id,
                      name: users.name,
                      email: users.email,
                      discordUserId: users.discordUserId,
                      discordUsername: users.discordUsername,
                      telegramUserId: users.telegramUserId,
                      telegramUsername: users.telegramUsername,
                      adminNote: users.adminNote,
                      createdAt: users.createdAt
                    })
                    .from(users)
                  return (whereClause ? base.where(whereClause) : base).orderBy(
                    desc(users.createdAt)
                  )
                },
                "listUsers"
              ),
              hasFilters
                ? dbService.query(
                    (db) => db.select({ count: sql<number>`count(*)::int` }).from(users),
                    "countAllUsers"
                  )
                : Effect.succeed([] as { count: number }[])
            ],
            { concurrency: "unbounded" }
          )

          const total = hasFilters ? (totalCountRows[0]?.count ?? 0) : matchedUsers.length
          if (matchedUsers.length === 0) {
            return { members: [], total }
          }

          const userIds = matchedUsers.map((u) => u.id)
          const [assignedRoleRows, latestSyncRows] = yield* Effect.all(
            [
              dbService.query(
                (db) =>
                  db
                    .select({ userId: userRoles.userId, role: roles })
                    .from(userRoles)
                    .innerJoin(roles, eq(userRoles.roleId, roles.id))
                    .where(inArray(userRoles.userId, userIds))
                    .orderBy(desc(roles.priority)),
                "listUserRolesForMembers"
              ),
              dbService.query(
                (db) =>
                  db
                    .selectDistinctOn([roleSyncLogs.userId], {
                      userId: roleSyncLogs.userId,
                      status: roleSyncLogs.status,
                      message: roleSyncLogs.message
                    })
                    .from(roleSyncLogs)
                    .where(inArray(roleSyncLogs.userId, userIds))
                    .orderBy(roleSyncLogs.userId, desc(roleSyncLogs.createdAt)),
                "listLatestSyncLogsForMembers"
              )
            ],
            { concurrency: "unbounded" }
          )

          const userRoleMap = new Map<string, (typeof roles.$inferSelect)[]>()
          for (const row of assignedRoleRows) {
            const arr = userRoleMap.get(row.userId) ?? []
            arr.push(row.role)
            userRoleMap.set(row.userId, arr)
          }

          const latestSyncMap = new Map<
            string,
            { status: "pending" | "synced" | "failed"; message: string }
          >()
          for (const log of latestSyncRows) {
            if (log.userId) {
              latestSyncMap.set(log.userId, { status: log.status, message: log.message })
            }
          }

          const members = matchedUsers.map((u) => {
            const assignedRoles = userRoleMap.get(u.id) ?? []
            const latestSync = latestSyncMap.get(u.id)
            const syncStatus = latestSync
              ? latestSync.status
              : u.discordUserId || u.telegramUserId
                ? "synced"
                : "unlinked"

            return {
              id: u.id,
              name: u.name,
              email: u.email,
              discordUserId: u.discordUserId,
              discordUsername: u.discordUsername,
              telegramUserId: u.telegramUserId,
              telegramUsername: u.telegramUsername,
              adminNote: u.adminNote,
              createdAt: u.createdAt,
              roles: assignedRoles,
              syncStatus,
              lastSyncMessage: latestSync?.message ?? null
            }
          })

          return { members, total }
        }),
        set
      ),
    {
      query: t.Object({
        q: t.Optional(t.String()),
        roleId: t.Optional(t.String()),
        syncStatus: t.Optional(t.String())
      })
    }
  )
  .get(
    "/members/:id",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService

        const [member] = yield* dbService.query(
          (db) => db.select().from(users).where(eq(users.id, params.id)),
          "getMemberDetail"
        )
        if (!member) {
          return yield* Effect.fail(new NotFoundError({ resource: "Member", id: params.id }))
        }

        const [assigned, logs] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .select({ role: roles, assignedAt: userRoles.assignedAt, note: userRoles.note })
                  .from(userRoles)
                  .innerJoin(roles, eq(userRoles.roleId, roles.id))
                  .where(eq(userRoles.userId, member.id)),
              "getMemberRoles"
            ),
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(roleSyncLogs)
                  .where(eq(roleSyncLogs.userId, member.id))
                  .orderBy(desc(roleSyncLogs.createdAt))
                  .limit(30),
              "getMemberSyncLogs"
            )
          ],
          { concurrency: "unbounded" }
        )

        return {
          member,
          roles: assigned.map((r) => r.role),
          syncLogs: logs
        }
      }),
      set
    ),
    { params: memberIdParamSchema }
  )
  .post(
    "/members/:id/roles",
    ({ request, params, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const adminCtx = yield* requireAdmin(request.headers)
          const dbService = yield* DbService
          const jobs = yield* JobQueueService

          const [member] = yield* dbService.query(
            (db) => db.select({ id: users.id }).from(users).where(eq(users.id, params.id)).limit(1),
            "findMemberForRoleUpdate"
          )
          if (!member) {
            return yield* Effect.fail(new NotFoundError({ resource: "Member", id: params.id }))
          }

          const ipAddress = extractClientIp(request)
          const previousRoleIds = yield* dbService.query(
            async (db) =>
              db.transaction(async (tx) => {
                const previousAssignments = await tx
                  .select({ roleId: userRoles.roleId })
                  .from(userRoles)
                  .where(eq(userRoles.userId, member.id))
                const prevIds = previousAssignments.map((a) => a.roleId)

                await tx.delete(userRoles).where(eq(userRoles.userId, member.id))

                if (body.roleIds.length > 0) {
                  await tx.insert(userRoles).values(
                    body.roleIds.map((roleId) => ({
                      userId: member.id,
                      roleId,
                      assignedBy: adminCtx.user.id,
                      note: body.note ?? null
                    }))
                  )
                }

                if (body.adminNote !== undefined) {
                  await tx
                    .update(users)
                    .set({ adminNote: body.adminNote, updatedAt: new Date() })
                    .where(eq(users.id, member.id))
                }

                await insertAdminAuditLog(tx, {
                  actorUserId: adminCtx.user.id,
                  action: "member.roles.update",
                  targetType: "user",
                  targetId: member.id,
                  metadata: {
                    previousRoleIds: prevIds,
                    nextRoleIds: body.roleIds,
                    note: body.note ?? null,
                    adminNoteUpdated: body.adminNote !== undefined
                  },
                  ipAddress
                })

                return prevIds
              }),
            "updateMemberRolesTx"
          )

          invalidateAuthContextCache(params.id)

          const jobId = yield* jobs.enqueue("sync_user_roles", {
            userId: member.id,
            previousRoleIds,
            nextRoleIds: body.roleIds,
            triggeredBy: adminCtx.user.id
          })

          return { updated: true, jobId }
        }),
        set
      ),
    {
      params: memberIdParamSchema,
      body: t.Object({
        roleIds: t.Array(t.String()),
        note: t.Optional(t.String()),
        adminNote: t.Optional(t.String())
      })
    }
  )
  .post(
    "/members/:id/resync",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const jobs = yield* JobQueueService

        const currentRoles = yield* dbService.query(
          (db) =>
            db
              .select({ roleId: userRoles.roleId })
              .from(userRoles)
              .where(eq(userRoles.userId, params.id)),
          "getRolesForResync"
        )
        const roleIds = currentRoles.map((r) => r.roleId)
        const jobId = yield* jobs.enqueue("sync_user_roles", {
          userId: params.id,
          previousRoleIds: [],
          nextRoleIds: roleIds,
          force: true,
          triggeredBy: adminCtx.user.id
        })
        return { queued: true, jobId }
      }),
      set
    ),
    { params: memberIdParamSchema }
  )
  .delete(
    "/members/:id",
    ({ request, params, set }) =>
      runEffect(
        Effect.gen(function* () {
          const adminCtx = yield* requireAdmin(request.headers)
          if (params.id === adminCtx.user.id) {
            return yield* Effect.fail(
              new ValidationError({
                message: "Cannot delete your own admin account"
              })
            )
          }

          const dbService = yield* DbService
          const ipAddress = extractClientIp(request)

          const outcome = yield* dbService.query(
            async (db) =>
              db.transaction(async (tx) => {
                const [target] = await tx
                  .select({
                    id: users.id,
                    name: users.name,
                    email: users.email
                  })
                  .from(users)
                  .where(eq(users.id, params.id))
                  .limit(1)

                if (!target) {
                  return { status: "not_found" as const }
                }

                const [targetAdminRow] = await tx
                  .select({ id: roles.id })
                  .from(userRoles)
                  .innerJoin(roles, eq(userRoles.roleId, roles.id))
                  .where(and(eq(userRoles.userId, target.id), eq(roles.isAdmin, true)))
                  .limit(1)

                if (targetAdminRow) {
                  const [otherAdminCount] = await tx
                    .select({ total: sql<number>`count(distinct ${userRoles.userId})::int` })
                    .from(userRoles)
                    .innerJoin(roles, eq(userRoles.roleId, roles.id))
                    .where(and(eq(roles.isAdmin, true), ne(userRoles.userId, target.id)))

                  if ((otherAdminCount?.total ?? 0) === 0) {
                    return { status: "last_admin" as const }
                  }
                }

                await tx.delete(users).where(eq(users.id, target.id))

                await insertAdminAuditLog(tx, {
                  actorUserId: adminCtx.user.id,
                  action: "member.delete",
                  targetType: "user",
                  targetId: target.id,
                  metadata: {
                    name: target.name,
                    email: target.email
                  },
                  ipAddress
                })

                return { status: "deleted" as const, target }
              }),
            "deleteMemberTx"
          )

          if (outcome.status === "not_found") {
            return yield* Effect.fail(new NotFoundError({ resource: "Member", id: params.id }))
          }
          if (outcome.status === "last_admin") {
            return yield* Effect.fail(
              new ValidationError({
                message: "Cannot delete the last remaining admin"
              })
            )
          }

          invalidateAuthContextCache(params.id)
          invalidateGamificationCaches()

          return { deleted: true, id: params.id }
        }),
        set
      ),
    { params: memberIdParamSchema }
  )
