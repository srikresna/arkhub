import { Elysia } from "elysia"
import { Effect } from "effect"
import { desc, eq } from "drizzle-orm"
import { DbService, roles } from "@phark/db"
import { CreateRoleSchema, ForbiddenError, NotFoundError } from "@phark/shared"
import { extractClientIp } from "../../middleware/rateLimit"
import { requireAdmin } from "../../middleware/session"
import { decodeBody, runEffect } from "../../runtime"
import { recordAdminAuditLog } from "../../services/adminAudit"

export const adminRolesRoutes = new Elysia()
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

        if (parsed.isDefault) {
          yield* dbService.query(
            (db) => db.update(roles).set({ isDefault: false }),
            "unsetOldDefaultRole"
          )
        }

        const [created] = yield* dbService.query(
          (db) =>
            db
              .insert(roles)
              .values({
                id: `role_${crypto.randomUUID().slice(0, 8)}`,
                slug: parsed.slug.toLowerCase().trim().replace(/\s+/g, "-"),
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
              .returning(),
          "createRole"
        )
        if (created) {
          yield* recordAdminAuditLog({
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
            ipAddress: extractClientIp(request)
          })
        }
        return { role: created }
      }),
      set
    )
  )
  .patch("/roles/:id", ({ request, params, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const parsed = yield* decodeBody(CreateRoleSchema, body)
        const dbService = yield* DbService

        if (parsed.isDefault) {
          yield* dbService.query(
            (db) => db.update(roles).set({ isDefault: false }),
            "unsetOldDefaultRole"
          )
        }

        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(roles)
              .set({
                slug: parsed.slug.toLowerCase().trim().replace(/\s+/g, "-"),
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
              .returning(),
          "updateRole"
        )
        if (!updated) {
          return yield* Effect.fail(new NotFoundError({ resource: "Role", id: params.id }))
        }
        yield* recordAdminAuditLog({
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
          ipAddress: extractClientIp(request)
        })
        return { role: updated }
      }),
      set
    )
  )
  .delete("/roles/:id", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const adminCtx = yield* requireAdmin(request.headers)
        const dbService = yield* DbService
        const [existing] = yield* dbService.query(
          (db) => db.select().from(roles).where(eq(roles.id, params.id)),
          "checkRoleDelete"
        )
        if (!existing) {
          return yield* Effect.fail(new NotFoundError({ resource: "Role", id: params.id }))
        }
        if (existing.isSystem) {
          return yield* Effect.fail(
            new ForbiddenError({ message: "System roles cannot be deleted." })
          )
        }
        yield* dbService.query((db) => db.delete(roles).where(eq(roles.id, params.id)), "deleteRole")
        yield* recordAdminAuditLog({
          actorUserId: adminCtx.user.id,
          action: "role.delete",
          targetType: "role",
          targetId: existing.id,
          metadata: {
            slug: existing.slug,
            name: existing.name
          },
          ipAddress: extractClientIp(request)
        })
        return { deleted: true }
      }),
      set
    )
  )
