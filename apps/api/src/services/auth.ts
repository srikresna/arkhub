import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { emailOTP } from "better-auth/plugins"
import { passkey } from "@better-auth/passkey"
import { Context, Effect, Layer, Option, Redacted } from "effect"
import { count, eq } from "drizzle-orm"
import {
  DbService,
  accounts,
  passkeys,
  roles,
  sessions,
  userRoles,
  users,
  verifications
} from "@phark/db"
import { UnauthorizedError } from "@phark/shared"
import { AppConfigService, type AppConfigShape } from "./config"
import { sendOtpEmail } from "./emailDelivery"

async function fetchDiscordUsername(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(4000)
    })
    if (!res.ok) return null
    const data = (await res.json()) as { username?: string; global_name?: string | null }
    const handle = data.username?.trim() || data.global_name?.trim() || ""
    return handle.length > 0 ? handle : null
  } catch {
    return null
  }
}

async function syncDiscordIdentity(
  db: DbService["Type"]["db"],
  account: {
    providerId?: string | null
    accountId?: string | null
    userId?: string | null
    accessToken?: string | null
  },
  refreshExisting: boolean
): Promise<void> {
  if (account.providerId !== "discord" || !account.accountId || !account.userId) return
  try {
    const [existing] = await db
      .select({
        discordUserId: users.discordUserId,
        discordUsername: users.discordUsername
      })
      .from(users)
      .where(eq(users.id, account.userId))
      .limit(1)

    const needsIdUpdate = existing?.discordUserId !== account.accountId
    const needsUsername =
      Boolean(account.accessToken) &&
      (refreshExisting || !existing?.discordUsername || needsIdUpdate)

    const fetchedUsername =
      needsUsername && account.accessToken
        ? await fetchDiscordUsername(account.accessToken)
        : null

    if (!needsIdUpdate && (!fetchedUsername || fetchedUsername === existing?.discordUsername)) {
      return
    }

    await db
      .update(users)
      .set({
        discordUserId: account.accountId,
        ...(fetchedUsername ? { discordUsername: fetchedUsername } : {}),
        updatedAt: new Date()
      })
      .where(eq(users.id, account.userId))
  } catch {}
}

const LOCAL_DEV_TRUSTED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174"
] as const

export function buildAuthTrustedOrigins(
  config: Pick<AppConfigService["Type"], "webUrl" | "terminalUrl">,
  nodeEnv = process.env.NODE_ENV
): string[] {
  const origins = [
    config.webUrl,
    config.terminalUrl,
    "https://ark.srikresna.tech",
    "https://watch.srikresna.tech"
  ]
  if (nodeEnv !== "production") {
    origins.push(...LOCAL_DEV_TRUSTED_ORIGINS)
  }
  return Array.from(new Set(origins))
}

export function resolvePasskeyRpId(cookieDomain: Option.Option<string>, webUrl: string): string {
  if (Option.isSome(cookieDomain)) {
    const cleaned = cookieDomain.value.trim().replace(/^\.+/, "")
    if (cleaned.length > 0) return cleaned
  }
  try {
    const hostname = new URL(webUrl).hostname.trim()
    if (hostname.length > 0) return hostname
  } catch {}
  return "localhost"
}

export interface AuthCapabilities {
  readonly discord: boolean
  readonly emailOtp: boolean
  readonly passkey: boolean
  readonly password: boolean
}

export function getAuthCapabilities(
  config: Pick<AppConfigShape, "discordOAuthEnabled" | "emailOtpEnabled" | "passwordAuthEnabled">
): AuthCapabilities {
  return {
    discord: config.discordOAuthEnabled,
    emailOtp: config.emailOtpEnabled,
    passkey: true,
    password: config.passwordAuthEnabled
  }
}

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
            scope: ["identify", "email", "guilds.join"],
            mapProfileToUser: (profile: {
              id: string
              username?: string | null
              global_name?: string | null
            }) => ({
              discordUserId: profile.id,
              discordUsername: profile.username?.trim() || profile.global_name?.trim() || null
            })
          }
        }
      : {}

  const adminEmail = Option.getOrUndefined(config.adminSeedEmail)
  const cookieDomain = Option.getOrUndefined(config.cookieDomain)
  const trustedOrigins = buildAuthTrustedOrigins(config)
  const rpID = resolvePasskeyRpId(config.cookieDomain, config.webUrl)

  return betterAuth({
    baseURL: config.betterAuthUrl,
    secret: Redacted.value(config.betterAuthSecret),
    trustedOrigins,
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
        verification: verifications,
        passkey: passkeys
      }
    }),
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["discord"]
      }
    },
    user: {
      additionalFields: {
        discordUserId: {
          type: "string",
          required: false,
          input: false
        },
        discordUsername: {
          type: "string",
          required: false,
          input: false
        }
      }
    },
    emailAndPassword: {
      enabled: config.passwordAuthEnabled,
      minPasswordLength: 8
    },
    socialProviders: discordConfig,
    plugins: [
      passkey({
        rpID,
        rpName: "ARK HUB",
        origin: trustedOrigins
      }),
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (Option.isNone(config.resendApiKey)) {
            throw new Error("Email OTP delivery is not configured")
          }
          const result = await sendOtpEmail({
            apiKey: Redacted.value(config.resendApiKey.value),
            from: config.emailFrom,
            to: email,
            otp,
            type
          })
          if (!result.ok) {
            throw new Error("Failed to send verification code")
          }
        }
      })
    ],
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
            await syncDiscordIdentity(db, account, false)
          }
        },
        update: {
          after: async (account) => {
            await syncDiscordIdentity(db, account, true)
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

const SESSION_COOKIE_NAMES = new Set([
  "__Secure-better-auth.session_token",
  "better-auth.session_token"
])

function extractDuplicateSessionCookies(cookieHeader: string): readonly {
  readonly name: string
  readonly value: string
}[] {
  const matches: { readonly name: string; readonly value: string }[] = []
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=")
    if (eqIdx <= 0) continue
    const name = part.slice(0, eqIdx).trim()
    const value = part.slice(eqIdx + 1).trim()
    if (SESSION_COOKIE_NAMES.has(name) && value.length > 0) {
      matches.push({ name, value })
    }
  }
  return matches
}

function appendLegacyHostCookieClear(response: Response, cookieDomain: string | undefined): Response {
  if (!cookieDomain) return response
  const getSetCookie = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie
  const setCookies = typeof getSetCookie === "function" ? getSetCookie.call(response.headers) : []
  if (setCookies.length === 0) return response

  const toExpire: string[] = []
  for (const raw of setCookies) {
    const lower = raw.toLowerCase()
    if (!lower.includes("domain=")) continue
    for (const name of SESSION_COOKIE_NAMES) {
      if (raw.startsWith(`${name}=`)) {
        const secureAttr = name.startsWith("__Secure-") ? "; Secure" : ""
        toExpire.push(`${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secureAttr}`)
      }
    }
  }
  if (toExpire.length === 0) return response

  const nextHeaders = new Headers(response.headers)
  for (const clearCookie of toExpire) {
    nextHeaders.append("set-cookie", clearCookie)
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders
  })
}

export const AuthServiceLive = Layer.effect(
  AuthService,
  Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* AppConfigService
    const cookieDomain = Option.getOrUndefined(config.cookieDomain)
    const instance = buildAuthInstance(dbService.db, config)
    yield* Effect.logInfo("AuthService initialized with shared DbService pool")

    return {
      instance,
      handleRequest: (request: Request) =>
        Effect.tryPromise({
          try: async () => {
            const res = await instance.handler(request)
            return appendLegacyHostCookieClear(res, cookieDomain)
          },
          catch: () => new UnauthorizedError({ message: "Authentication handler failed" })
        }).pipe(Effect.withSpan("auth.handleRequest")),
      getSession: (headers: Headers) =>
        Effect.tryPromise({
          try: async () => {
            const direct = await instance.api.getSession({ headers })
            if (direct?.user) return direct
            const rawCookie = headers.get("cookie")
            if (!rawCookie) return direct
            const candidates = extractDuplicateSessionCookies(rawCookie)
            if (candidates.length <= 1) return direct
            for (let i = 1; i < candidates.length; i += 1) {
              const cand = candidates[i]
              const retryHeaders = new Headers(headers)
              retryHeaders.set("cookie", `${cand.name}=${cand.value}`)
              const res = await instance.api.getSession({ headers: retryHeaders })
              if (res?.user) return res
            }
            return direct
          },
          catch: () => new UnauthorizedError({ message: "Invalid session" })
        }).pipe(Effect.withSpan("auth.getSession"))
    }
  })
)
