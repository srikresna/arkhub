import { Config, ConfigError, Context, Effect, Layer, Option, Redacted } from "effect"

const DEV_FALLBACK_AUTH_SECRET = "phark-local-dev-secret-change-in-production-32ch"

export interface AppConfigShape {
  readonly nodeEnv: string
  readonly isProduction: boolean
  readonly apiPort: number
  readonly webUrl: string
  readonly terminalUrl: string
  readonly cookieDomain: Option.Option<string>
  readonly betterAuthUrl: string
  readonly betterAuthSecret: Redacted.Redacted<string>
  readonly mediaStorageDir: string
  readonly telegramBotUsername: string
  readonly discordClientId: Option.Option<string>
  readonly discordClientSecret: Option.Option<Redacted.Redacted<string>>
  readonly discordBotToken: Option.Option<Redacted.Redacted<string>>
  readonly discordGuildId: Option.Option<string>
  readonly telegramBotToken: Option.Option<Redacted.Redacted<string>>
  readonly telegramChatId: Option.Option<string>
  readonly watchTelegramBotToken: Option.Option<Redacted.Redacted<string>>
  readonly watchTelegramChatId: Option.Option<string>
  readonly discordWebhookUrl: Option.Option<Redacted.Redacted<string>>
  readonly watchDiscordWebhookUrl: Option.Option<Redacted.Redacted<string>>
  readonly adminSeedEmail: Option.Option<string>
  readonly resendApiKey: Option.Option<Redacted.Redacted<string>>
  readonly emailFrom: string
  readonly authDisablePassword: boolean
  readonly discordOAuthEnabled: boolean
  readonly emailOtpEnabled: boolean
  readonly passwordAuthEnabled: boolean
  readonly discordBotConfigured: boolean
  readonly telegramBotConfigured: boolean
  readonly authRateLimitMax: number
  readonly mediaRateLimitMax: number
  readonly rateLimitWindowMs: number
  readonly arkIngestSecret: Option.Option<Redacted.Redacted<string>>
  readonly arkIngestSkewSeconds: number
  readonly turnstileSecretKey: Option.Option<Redacted.Redacted<string>>
  readonly telegramTmaShortName: Option.Option<string>
}

export class AppConfigService extends Context.Tag("@phark/AppConfigService")<
  AppConfigService,
  AppConfigShape
>() {}

const optionalString = (key: string) =>
  Config.option(Config.string(key)).pipe(
    Config.map((opt) =>
      Option.flatMap(opt, (val) => {
        const trimmed = val.trim()
        return trimmed.length > 0 ? Option.some(trimmed) : Option.none()
      })
    )
  )

const optionalRedacted = (key: string) =>
  Config.option(Config.redacted(key)).pipe(
    Config.map((opt) =>
      Option.flatMap(opt, (val) =>
        Redacted.value(val).trim().length > 0 ? Option.some(val) : Option.none()
      )
    )
  )

export function computePasswordAuthEnabled(flags: {
  readonly authDisablePassword: boolean
  readonly discordOAuthEnabled: boolean
  readonly emailOtpEnabled: boolean
}): boolean {
  return !flags.authDisablePassword && !(flags.discordOAuthEnabled || flags.emailOtpEnabled)
}

export const loadAppConfig = Effect.gen(function* () {
  const nodeEnv = yield* Config.string("NODE_ENV").pipe(Config.withDefault("development"))
  const isProduction = nodeEnv === "production"
  const apiPort = yield* Config.number("API_PORT").pipe(Config.withDefault(3001))
  const webUrl = yield* Config.string("WEB_URL").pipe(Config.withDefault("http://localhost:5173"))
  const terminalUrl = yield* Config.string("TERMINAL_URL").pipe(
    Config.withDefault("http://localhost:5174")
  )
  const cookieDomain = yield* optionalString("COOKIE_DOMAIN")
  const betterAuthUrl = yield* Config.string("BETTER_AUTH_URL").pipe(
    Config.withDefault("http://localhost:3001")
  )
  const rawSecret = yield* optionalRedacted("BETTER_AUTH_SECRET")
  const betterAuthSecret = Option.isSome(rawSecret)
    ? rawSecret.value
    : isProduction
      ? yield* Effect.fail(
          ConfigError.MissingData(["BETTER_AUTH_SECRET"], "BETTER_AUTH_SECRET is required in production")
        )
      : Redacted.make(DEV_FALLBACK_AUTH_SECRET)

  if (isProduction && Redacted.value(betterAuthSecret).length < 32) {
    return yield* Effect.fail(
      ConfigError.InvalidData(
        ["BETTER_AUTH_SECRET"],
        "BETTER_AUTH_SECRET must be at least 32 characters in production"
      )
    )
  }

  const mediaStorageDir = yield* Config.string("MEDIA_STORAGE_DIR").pipe(
    Config.withDefault("./uploads")
  )
  const telegramBotUsername = yield* Config.string("TELEGRAM_BOT_USERNAME").pipe(
    Config.withDefault("PharkCommunityBot")
  )
  const discordClientId = yield* optionalString("DISCORD_CLIENT_ID")
  const discordClientSecret = yield* optionalRedacted("DISCORD_CLIENT_SECRET")
  const discordBotToken = yield* optionalRedacted("DISCORD_BOT_TOKEN")
  const discordGuildId = yield* optionalString("DISCORD_GUILD_ID")
  const telegramBotToken = yield* optionalRedacted("TELEGRAM_BOT_TOKEN")
  const telegramChatId = yield* optionalString("TELEGRAM_CHAT_ID")
  const watchTelegramBotToken = yield* optionalRedacted("WATCH_TELEGRAM_BOT_TOKEN")
  const watchTelegramChatId = yield* optionalString("WATCH_TELEGRAM_CHAT_ID")
  const discordWebhookUrl = yield* optionalRedacted("DISCORD_WEBHOOK_URL")
  const watchDiscordWebhookUrl = yield* optionalRedacted("WATCH_DISCORD_WEBHOOK_URL")
  const adminSeedEmail = yield* optionalString("ADMIN_SEED_EMAIL").pipe(
    Config.map((opt) => Option.map(opt, (e) => e.toLowerCase()))
  )
  const resendApiKey = yield* optionalRedacted("RESEND_API_KEY")
  const emailFrom = yield* Config.string("EMAIL_FROM").pipe(
    Config.withDefault("ARK HUB <no-reply@srikresna.tech>")
  )
  const authDisablePassword = yield* Config.boolean("AUTH_DISABLE_PASSWORD").pipe(
    Config.withDefault(false)
  )
  const discordOAuthEnabled = Option.isSome(discordClientId) && Option.isSome(discordClientSecret)
  const emailOtpEnabled = Option.isSome(resendApiKey)
  const passwordAuthEnabled = computePasswordAuthEnabled({
    authDisablePassword,
    discordOAuthEnabled,
    emailOtpEnabled
  })
  const authRateLimitMax = yield* Config.number("AUTH_RATE_LIMIT_MAX").pipe(Config.withDefault(40))
  const mediaRateLimitMax = yield* Config.number("MEDIA_RATE_LIMIT_MAX").pipe(Config.withDefault(30))
  const rateLimitWindowMs = yield* Config.number("RATE_LIMIT_WINDOW_MS").pipe(
    Config.withDefault(60_000)
  )
  const arkIngestSecret = yield* optionalRedacted("ARK_INGEST_SECRET")
  const arkIngestSkewSeconds = yield* Config.number("ARK_INGEST_SKEW_SECONDS").pipe(
    Config.withDefault(300)
  )
  const turnstileSecretKey = yield* optionalRedacted("TURNSTILE_SECRET_KEY")
  const telegramTmaShortName = yield* optionalString("TELEGRAM_TMA_SHORT_NAME")

  return {
    nodeEnv,
    isProduction,
    apiPort,
    webUrl,
    terminalUrl,
    cookieDomain,
    betterAuthUrl,
    betterAuthSecret,
    mediaStorageDir,
    telegramBotUsername,
    discordClientId,
    discordClientSecret,
    discordBotToken,
    discordGuildId,
    telegramBotToken,
    telegramChatId,
    watchTelegramBotToken,
    watchTelegramChatId,
    discordWebhookUrl,
    watchDiscordWebhookUrl,
    adminSeedEmail,
    resendApiKey,
    emailFrom,
    authDisablePassword,
    discordOAuthEnabled,
    emailOtpEnabled,
    passwordAuthEnabled,
    discordBotConfigured: Option.isSome(discordBotToken) && Option.isSome(discordGuildId),
    telegramBotConfigured: Option.isSome(telegramBotToken),
    authRateLimitMax: Math.max(5, Math.round(authRateLimitMax)),
    mediaRateLimitMax: Math.max(5, Math.round(mediaRateLimitMax)),
    rateLimitWindowMs: Math.max(5_000, Math.round(rateLimitWindowMs)),
    arkIngestSecret,
    arkIngestSkewSeconds: Math.max(30, Math.round(arkIngestSkewSeconds)),
    turnstileSecretKey,
    telegramTmaShortName
  } satisfies AppConfigShape
})

export const AppConfigServiceLive = Layer.effect(AppConfigService, loadAppConfig)
