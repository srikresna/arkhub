import { Elysia } from "elysia"
import { Effect } from "effect"
import { eq } from "drizzle-orm"
import { DbService, telegramLinkCodes, users } from "@phark/db"
import { UpdatePreferencesSchema } from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"
import { AppConfigService } from "../services/config"

export const profileRoutes = new Elysia({ prefix: "/api/me" })
  .get("/", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const config = yield* AppConfigService
        return {
          user: {
            id: ctx.user.id,
            name: ctx.user.name,
            email: ctx.user.email,
            image: ctx.user.image,
            locale: ctx.user.locale,
            theme: ctx.user.theme,
            discordUserId: ctx.user.discordUserId,
            discordUsername: ctx.user.discordUsername,
            telegramUserId: ctx.user.telegramUserId,
            telegramUsername: ctx.user.telegramUsername,
            createdAt: ctx.user.createdAt
          },
          roles: ctx.roles,
          isAdmin: ctx.isAdmin,
          isMentor: ctx.isMentor,
          discordOAuthEnabled: config.discordOAuthEnabled,
          telegramBotUsername: config.telegramBotUsername
        }
      }),
      set
    )
  )
  .patch("/preferences", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* decodeBody(UpdatePreferencesSchema, body)
        const dbService = yield* DbService
        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(users)
              .set({
                locale: parsed.locale ?? ctx.user.locale,
                theme: parsed.theme ?? ctx.user.theme,
                name: parsed.name ?? ctx.user.name,
                updatedAt: new Date()
              })
              .where(eq(users.id, ctx.user.id))
              .returning(),
          "updatePreferences"
        )
        return { user: updated }
      }),
      set
    )
  )
  .post("/telegram-code", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const config = yield* AppConfigService
        const dbService = yield* DbService
        const raw = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()
        const code = `PHK-${raw}`
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

        yield* dbService.query(
          (db) =>
            db.insert(telegramLinkCodes).values({
              code,
              userId: ctx.user.id,
              expiresAt
            }),
          "createTelegramCode"
        )

        return {
          code,
          expiresAt: expiresAt.toISOString(),
          botUsername: config.telegramBotUsername
        }
      }),
      set
    )
  )
  .delete("/telegram", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService
        yield* dbService.query(
          (db) =>
            db
              .update(users)
              .set({ telegramUserId: null, telegramUsername: null, updatedAt: new Date() })
              .where(eq(users.id, ctx.user.id)),
          "unlinkTelegram"
        )
        return { unlinked: true }
      }),
      set
    )
  )
