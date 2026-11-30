import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { Context, Effect, Layer, Option, Redacted } from "effect"
import { count, eq } from "drizzle-orm"
import { DbService, accounts, roles, sessions, userRoles, users, verifications } from "@phark/db"
import { UnauthorizedError } from "@phark/shared"
import { AppConfigService } from "./config"

function buildAuthInstance(
  db: DbService["Type"]["db"],
  config: AppConfigService["Type"]
) {
  const discordConfig =
    Option.isSome(config.discordClientId) && Option.isSome(config.discordClientSecret)
      ? {
          discord: {
            clientId: config.discordClientId.value,
            clientSecret: Redacted.value(config.discordClientSecret.value),
            scope: ["identify", "email", "guilds.join"]
          }
        }
      : {}

  const adminEmail = Option.getOrUndefined(config.adminSeedEmail)
  const cookieDomain = Option.getOrUndefined(config.cookieDomain)

  return betterAuth({
    baseURL: config.betterAuthUrl,
    secret: Redacted.value(config.betterAuthSecret),
    trustedOrigins: [
      config.webUrl,
      config.terminalUrl,
      "https://ark.srikresna.tech",
      "https://watch.srikresna.tech",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:5174",
      "http://127.0.0.1:5174"
    ],
    ...(cookieDomain
      ? {
          advanced: {
            crossSubDomainCookies: {
              enabled: true,
              domain: cookieDomain
            }
          }
        }
      : {}),
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications
      }
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8
    },
    socialProviders: discordConfig,
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            const [{ total }] = await db.select({ total: count() }).from(users)
            const shouldPromoteAdmin =
              total <= 1 || (adminEmail !== undefined && user.email.toLowerCase() === adminEmail)

            const targetSlug = shouldPromoteAdmin ? "admin" : "free"
            const [roleRow] = await db.select().from(roles).where(eq(roles.slug, targetSlug))
            if (roleRow) {
              await db
                .insert(userRoles)
                .values({ userId: user.id, roleId: roleRow.id })
                .onConflictDoNothing()
            }
          }
        }
      },
      account: {
        create: {
          after: async (account) => {
            if (account.providerId === "discord" && account.accountId) {
              await db
                .update(users)
                .set({ discordUserId: account.accountId, updatedAt: new Date() })
                .where(eq(users.id, account.userId))
            }
          }
        }
      }
    }
  })
}

export type PharkAuthInstance = ReturnType<typeof buildAuthInstance>

export class AuthService extends Context.Tag("@phark/AuthService")<
  AuthService,
  {
    readonly instance: PharkAuthInstance
    readonly handleRequest: (request: Request) => Effect.Effect<Response, UnauthorizedError>
    readonly getSession: (
      headers: Headers
    ) => Effect.Effect<Awaited<ReturnType<PharkAuthInstance["api"]["getSession"]>>, UnauthorizedError>
  }
>() {}

export const AuthServiceLive = Layer.effect(
  AuthService,
  Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* AppConfigService
    const instance = buildAuthInstance(dbService.db, config)
    yield* Effect.logInfo("AuthService initialized with shared DbService pool")

    return {
      instance,
      handleRequest: (request: Request) =>
        Effect.tryPromise({
          try: () => instance.handler(request),
          catch: () => new UnauthorizedError({ message: "Authentication handler failed" })
        }).pipe(Effect.withSpan("auth.handleRequest")),
      getSession: (headers: Headers) =>
        Effect.tryPromise({
          try: () => instance.api.getSession({ headers }),
          catch: () => new UnauthorizedError({ message: "Invalid session" })
        }).pipe(Effect.withSpan("auth.getSession"))
    }
  })
)
