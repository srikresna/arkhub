import { randomBytes } from "node:crypto"
import { Elysia } from "elysia"
import { Effect } from "effect"
import { and, eq, isNull, lt, or } from "drizzle-orm"
import { DbService, telegramLinkCodes, users } from "@phark/db"
import { DatabaseError, UpdatePreferencesSchema, ValidationError } from "@phark/shared"
import { invalidateAuthContextCache, resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"
import { AppConfigService } from "../services/config"

const LINK_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
const LINK_CODE_LENGTH = 6
const LINK_CODE_TTL_MS = 10 * 60 * 1000
const MAX_CODE_GEN_ATTEMPTS = 5

function generateTelegramLinkCode(): string {
  const bytes = randomBytes(LINK_CODE_LENGTH)
  let out = ""
  for (let i = 0; i < LINK_CODE_LENGTH; i += 1) {
    out += LINK_CODE_ALPHABET[bytes[i]! % LINK_CODE_ALPHABET.length]
  }
  return `PHK-${out}`
}

function serializeSelfUser(user: {
  readonly id: string
  readonly name: string
  readonly email: string
  readonly image: string | null
  readonly locale: typeof users.$inferSelect.locale
  readonly theme: typeof users.$inferSelect.theme
  readonly discordUserId: string | null
  readonly discordUsername: string | null
  readonly telegramUserId: string | null
  readonly telegramUsername: string | null
  readonly createdAt: Date
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    locale: user.locale,
    theme: user.theme,
    discordUserId: user.discordUserId,
    discordUsername: user.discordUsername,
    telegramUserId: user.telegramUserId,
    telegramUsername: user.telegramUsername,
    createdAt: user.createdAt
  }
}

export const profileRoutes = new Elysia({ name: "phark.routes.profile", prefix: "/api/me" })
  .get("/", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const config = yield* AppConfigService
        return {
          user: serializeSelfUser(ctx.user),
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
        const nextLocale = parsed.locale ?? ctx.user.locale
        const nextTheme = parsed.theme ?? ctx.user.theme
        const nextName = parsed.name !== undefined ? parsed.name.trim() : ctx.user.name
        if (nextName.length === 0) {
          return yield* Effect.fail(
            new ValidationError({ message: "Display name cannot be blank", field: "name" })
          )
        }

        if (
          nextLocale === ctx.user.locale &&
          nextTheme === ctx.user.theme &&
          nextName === ctx.user.name
        ) {
          return { user: serializeSelfUser(ctx.user) }
        }

        const dbService = yield* DbService
        const [updated] = yield* dbService.query(
          (db) =>
            db
              .update(users)
              .set({
                locale: nextLocale,
                theme: nextTheme,
                name: nextName,
                updatedAt: new Date()
              })
              .where(eq(users.id, ctx.user.id))
              .returning({
                id: users.id,
                name: users.name,
                email: users.email,
                image: users.image,
                locale: users.locale,
                theme: users.theme,
                discordUserId: users.discordUserId,
                discordUsername: users.discordUsername,
                telegramUserId: users.telegramUserId,
                telegramUsername: users.telegramUsername,
                createdAt: users.createdAt
              }),
          "updatePreferences"
        )
        invalidateAuthContextCache(ctx.user.id)
        return { user: updated ? serializeSelfUser(updated) : serializeSelfUser(ctx.user) }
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
        const now = new Date()
        const expiresAt = new Date(now.getTime() + LINK_CODE_TTL_MS)

        const createdCode = yield* dbService.query(
          (db) =>
            db.transaction(async (tx) => {
              await tx
                .delete(telegramLinkCodes)
                .where(
                  and(
                    eq(telegramLinkCodes.userId, ctx.user.id),
                    or(isNull(telegramLinkCodes.usedAt), lt(telegramLinkCodes.expiresAt, now))
                  )
                )

              for (let attempt = 0; attempt < MAX_CODE_GEN_ATTEMPTS; attempt += 1) {
                const candidate = generateTelegramLinkCode()
                const [inserted] = await tx
                  .insert(telegramLinkCodes)
                  .values({
                    code: candidate,
                    userId: ctx.user.id,
                    expiresAt
                  })
                  .onConflictDoNothing()
                  .returning({ code: telegramLinkCodes.code })
                if (inserted) {
                  return inserted.code
                }
              }

              return null
            }),
          "createTelegramCode"
        )

        if (!createdCode) {
          return yield* Effect.fail(
            new DatabaseError({ message: "Failed to allocate unique Telegram link code" })
          )
        }

        return {
          code: createdCode,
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
            db.transaction(async (tx) => {
              await tx
                .update(users)
                .set({ telegramUserId: null, telegramUsername: null, updatedAt: new Date() })
                .where(eq(users.id, ctx.user.id))
              await tx
                .delete(telegramLinkCodes)
                .where(
                  and(
                    eq(telegramLinkCodes.userId, ctx.user.id),
                    isNull(telegramLinkCodes.usedAt)
                  )
                )
            }),
          "unlinkTelegram"
        )
        invalidateAuthContextCache(ctx.user.id)
        return { unlinked: true }
      }),
      set
    )
  )
