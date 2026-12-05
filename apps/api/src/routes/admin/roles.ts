import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, count, desc, eq, ne } from "drizzle-orm"
import { DbService, roles, userRoles } from "@phark/db"
import { CreateRoleSchema, ForbiddenError, NotFoundError, ValidationError } from "@phark/shared"
import { extractClientIp } from "../../middleware/rateLimit"
import { invalidateAuthContextCache, requireAdmin } from "../../middleware/session"
import { decodeBody, runEffect } from "../../runtime"
import { insertAdminAuditLog } from "../../services/adminAudit"

const roleIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

export const adminRolesRoutes = new Elysia({ name: "phark.routes.admin.roles" })
  .get("/roles", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const rows = yield* dbService.query(
          (db) => db.select().from(roles).orderBy(desc(roles.priority)),
          "adminListRoles"
        )
        return { roles: rows }
      }),
      set
    )
  )
  .post("/roles", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const parsed = yield* decodeBody(CreateRoleSchema, body)
        const dbService = yield* DbService
        const normalizedSlug = parsed.slug.toLowerCase().trim().replace(/\s+/g, "-")
        const ipAddress = extractClientIp(request)

        const txResult = yield* dbService.query(
          (db) =>
            db.transaction(async (tx) => {
              const [duplicate] = await tx
                .select({ id: roles.id })
                .from(roles)
                .where(eq(roles.slug, normalizedSlug))
                .limit(1)

              if (duplicate) {
                return { status: "duplicate_slug" as const }
              }

              if (parsed.isDefault) {
                await tx.update(roles).set({ isDefault: false }).where(eq(roles.isDefault, true))
              }

              const [created] = await tx
                .insert(roles)
                .values({
                  id: `role_${crypto.randomUUID().slice(0, 8)}`,
                  slug: normalizedSlug,
                  name: parsed.name.trim(),
                  description: parsed.description ?? null,
                  priority: parsed.priority,
                  badgeTone: parsed.badgeTone ?? "neutral",
                  isDefault: parsed.isDefault ?? false,
                  isSystem: false,
                  isMentor: parsed.isMentor ?? false,
                  isAdmin: parsed.isAdmin ?? false,
                  discordRoleIds: [...(parsed.discordRoleIds ?? [])],
                  telegramChatIds: [...(parsed.telegramChatIds ?? [])],
                  broadcastDiscordChannelId: parsed.broadcastDiscordChannelId ?? null,
                  broadcastTelegramChatId: parsed.broadcastTelegramChatId ?? null
                })
                .returning()

              if (created) {
                await insertAdminAuditLog(tx, {
                  actorUserId: adminCtx.user.id,
                  action: "role.create",
                  targetType: "role",
                  targetId: created.id,
                  metadata: {
                    slug: created.slug,
                    name: created.name,
                    isAdmin: created.isAdmin,
                    isMentor: created.isMentor,
                    isDefault: created.isDefault
                  },
                  ipAddress
                })
              }

              return { status: "ok" as const, role: created }
            }),
          "createRoleTx"
        )

        if (txResult.status === "duplicate_slug") {
          return yield* Effect.fail(
            new ValidationError({ message: "Role slug already exists.", field: "slug" })
          )
        }

        invalidateAuthContextCache()
        return { role: txResult.role }
      }),
      set
    )
  )
  .patch(
    "/roles/:id",
    ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const parsed = yield* decodeBody(CreateRoleSchema, body)
        const dbService = yield* DbService
        const normalizedSlug = parsed.slug.toLowerCase().trim().replace(/\s+/g, "-")
        const ipAddress = extractClientIp(request)

        const txResult = yield* dbService.query(
          (db) =>
            db.transaction(async (tx) => {
              const [existing] = await tx
                .select()
                .from(roles)
                .where(eq(roles.id, params.id))
                .for("update")
                .limit(1)

              if (!existing) {
                return { status: "not_found" as const }
              }

              if (existing.isSystem && normalizedSlug !== existing.slug) {
                return {
                  status: "forbidden" as const,
                  message: "System role slug cannot be changed."
                }
              }

              if (existing.isSystem && existing.slug === "admin" && !parsed.isAdmin) {
                return {
                  status: "forbidden" as const,
                  message: "System admin role must keep admin privileges."
                }
              }

              if (existing.isDefault && !parsed.isDefault) {
                return {
                  status: "forbidden" as const,
                  message: "Assign another default role before unsetting the current default role."
                }
              }

              const [duplicate] = await tx
                .select({ id: roles.id })
                .from(roles)
                .where(and(eq(roles.slug, normalizedSlug), ne(roles.id, params.id)))
                .limit(1)

              if (duplicate) {
                return { status: "duplicate_slug" as const }
              }

              if (parsed.isDefault) {
                await tx
                  .update(roles)
                  .set({ isDefault: false })
                  .where(and(eq(roles.isDefault, true), ne(roles.id, params.id)))
              }

              const [updated] = await tx
                .update(roles)
                .set({
                  slug: normalizedSlug,
                  name: parsed.name.trim(),
                  description: parsed.description ?? null,
                  priority: parsed.priority,
                  badgeTone: parsed.badgeTone ?? "neutral",
                  isDefault: parsed.isDefault ?? false,
                  isMentor: parsed.isMentor ?? false,
                  isAdmin: parsed.isAdmin ?? false,
                  discordRoleIds: [...(parsed.discordRoleIds ?? [])],
                  telegramChatIds: [...(parsed.telegramChatIds ?? [])],
                  broadcastDiscordChannelId: parsed.broadcastDiscordChannelId ?? null,
                  broadcastTelegramChatId: parsed.broadcastTelegramChatId ?? null,
                  updatedAt: new Date()
                })
                .where(eq(roles.id, params.id))
                .returning()

              if (!updated) {
                return { status: "not_found" as const }
              }

              await insertAdminAuditLog(tx, {
                actorUserId: adminCtx.user.id,
                action: "role.update",
                targetType: "role",
                targetId: updated.id,
                metadata: {
                  slug: updated.slug,
                  name: updated.name,
                  isAdmin: updated.isAdmin,
                  isMentor: updated.isMentor,
                  isDefault: updated.isDefault
                },
                ipAddress
              })

              return { status: "ok" as const, role: updated }
            }),
          "updateRoleTx"
        )

        if (txResult.status === "not_found") {
          return yield* Effect.fail(new NotFoundError({ resource: "Role", id: params.id }))
        }
        if (txResult.status === "forbidden") {
          return yield* Effect.fail(new ForbiddenError({ message: txResult.message }))
        }
        if (txResult.status === "duplicate_slug") {
          return yield* Effect.fail(
            new ValidationError({ message: "Role slug already exists.", field: "slug" })
          )
        }

        invalidateAuthContextCache()
        return { role: txResult.role }
      }),
      set
    ),
    { params: roleIdParamSchema }
  )
  .delete(
    "/roles/:id",
    ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const ipAddress = extractClientIp(request)

        const txResult = yield* dbService.query(
          (db) =>
            db.transaction(async (tx) => {
              const [existing] = await tx
                .select()
                .from(roles)
                .where(eq(roles.id, params.id))
                .for("update")
                .limit(1)

              if (!existing) {
                return { status: "not_found" as const }
              }
              if (existing.isSystem) {
                return {
                  status: "forbidden" as const,
                  message: "System roles cannot be deleted."
                }
              }
              if (existing.isDefault) {
                return {
                  status: "forbidden" as const,
                  message: "Default role cannot be deleted. Assign another default role first."
                }
              }

              const [memberCountRow] = await tx
                .select({ total: count() })
                .from(userRoles)
                .where(eq(userRoles.roleId, existing.id))

              await tx.delete(roles).where(eq(roles.id, existing.id))

              await insertAdminAuditLog(tx, {
                actorUserId: adminCtx.user.id,
                action: "role.delete",
                targetType: "role",
                targetId: existing.id,
                metadata: {
                  slug: existing.slug,
                  name: existing.name,
                  affectedUsersCount: Number(memberCountRow?.total ?? 0)
                },
                ipAddress
              })

              return { status: "ok" as const }
            }),
          "deleteRoleTx"
        )

        if (txResult.status === "not_found") {
          return yield* Effect.fail(new NotFoundError({ resource: "Role", id: params.id }))
        }
        if (txResult.status === "forbidden") {
          return yield* Effect.fail(new ForbiddenError({ message: txResult.message }))
        }

        invalidateAuthContextCache()
        return { deleted: true }
      }),
      set
    ),
    { params: roleIdParamSchema }
  )
