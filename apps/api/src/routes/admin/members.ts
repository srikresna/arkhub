import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { desc, eq } from "drizzle-orm"
import { DbService, roleSyncLogs, roles, userRoles, users } from "@phark/db"
import { NotFoundError } from "@phark/shared"
import { extractClientIp } from "../../middleware/rateLimit"
import { requireAdmin } from "../../middleware/session"
import { runEffect } from "../../runtime"
import { insertAdminAuditLog } from "../../services/adminAudit"
import { JobQueueService } from "../../services/jobs"

export const adminMembersRoutes = new Elysia()
  .get(
    "/members",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* requireAdmin(request.headers)
          const dbService = yield* DbService

          const [allUsers, allAssignments, allRoles, recentLogs] = yield* Effect.all(
            [
              dbService.query((db) => db.select().from(users).orderBy(desc(users.createdAt)), "listUsers"),
              dbService.query((db) => db.select().from(userRoles), "listUserRoles"),
              dbService.query((db) => db.select().from(roles), "listAllRoles"),
              dbService.query(
                (db) => db.select().from(roleSyncLogs).orderBy(desc(roleSyncLogs.createdAt)).limit(200),
                "listSyncLogsForMembers"
              )
            ],
            { concurrency: "unbounded" }
          )

          const roleMap = new Map(allRoles.map((r) => [r.id, r]))
          const userRoleMap = new Map<string, (typeof roles.$inferSelect)[]>()
          for (const a of allAssignments) {
            const role = roleMap.get(a.roleId)
            if (!role) continue
            const arr = userRoleMap.get(a.userId) ?? []
            arr.push(role)
            userRoleMap.set(a.userId, arr)
          }

          const latestSyncMap = new Map<string, typeof roleSyncLogs.$inferSelect>()
          for (const log of recentLogs) {
            if (log.userId && !latestSyncMap.has(log.userId)) {
              latestSyncMap.set(log.userId, log)
            }
          }

          let members = allUsers.map((u) => {
            const assignedRoles = (userRoleMap.get(u.id) ?? []).sort((a, b) => b.priority - a.priority)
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

          if (query.q) {
            const q = query.q.toLowerCase()
            members = members.filter(
              (m) =>
                m.name.toLowerCase().includes(q) ||
                m.email.toLowerCase().includes(q) ||
                (m.discordUsername ?? "").toLowerCase().includes(q) ||
                (m.telegramUsername ?? "").toLowerCase().includes(q)
            )
          }

          if (query.roleId) {
            members = members.filter((m) => m.roles.some((r) => r.id === query.roleId))
          }

          if (query.syncStatus) {
            members = members.filter((m) => m.syncStatus === query.syncStatus)
          }

          return { members, total: allUsers.length }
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
  .get("/members/:id", ({ request, params, set }) =>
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
    )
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
            (db) => db.select().from(users).where(eq(users.id, params.id)),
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
                  .select()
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
      body: t.Object({
        roleIds: t.Array(t.String()),
        note: t.Optional(t.String()),
        adminNote: t.Optional(t.String())
      })
    }
  )
  .post("/members/:id/resync", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const jobs = yield* JobQueueService

        const currentRoles = yield* dbService.query(
          (db) => db.select().from(userRoles).where(eq(userRoles.userId, params.id)),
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
    )
  )
