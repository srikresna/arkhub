import { Config, Context, Effect, Layer, Option, Redacted } from "effect"

export interface BotConfigShape {
  readonly webUrl: string
  readonly mediaStorageDir: string
  readonly discordBotToken: Option.Option<Redacted.Redacted<string>>
  readonly discordGuildId: Option.Option<string>
  readonly discordClientId: Option.Option<string>
  readonly telegramBotToken: Option.Option<Redacted.Redacted<string>>
  readonly telegramBotUsername: Option.Option<string>
  readonly telegramTmaShortName: Option.Option<string>
  readonly pollIntervalSeconds: number
  readonly jobConcurrency: number
}

export class BotConfigService extends Context.Tag("@phark/BotConfigService")<
  BotConfigService,
  BotConfigShape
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

export const BotConfigServiceLive = Layer.effect(
  BotConfigService,
  Effect.gen(function* () {
    const webUrl = yield* Config.string("WEB_URL").pipe(Config.withDefault("http://localhost:5173"))
    const mediaStorageDir = yield* Config.string("MEDIA_STORAGE_DIR").pipe(
      Config.withDefault("./data/uploads")
    )
    const discordBotToken = yield* optionalRedacted("DISCORD_BOT_TOKEN")
    const discordGuildId = yield* optionalString("DISCORD_GUILD_ID")
    const discordClientId = yield* optionalString("DISCORD_CLIENT_ID")
    const telegramBotToken = yield* optionalRedacted("TELEGRAM_BOT_TOKEN")
    const telegramBotUsername = yield* optionalString("TELEGRAM_BOT_USERNAME")
    const telegramTmaShortName = yield* optionalString("TELEGRAM_TMA_SHORT_NAME")
    const pollIntervalSeconds = yield* Config.number("BOT_POLL_INTERVAL_SECONDS").pipe(
      Config.withDefault(5)
    )
    const jobConcurrency = yield* Config.number("BOT_JOB_CONCURRENCY").pipe(
      Config.withDefault(4)
    )

    return {
      webUrl,
      mediaStorageDir,
      discordBotToken,
      discordGuildId,
      discordClientId,
      telegramBotToken,
      telegramBotUsername,
      telegramTmaShortName,
      pollIntervalSeconds: Math.max(1, Math.round(pollIntervalSeconds)),
      jobConcurrency: Math.max(1, Math.min(16, Math.round(jobConcurrency)))
    }
  })
)
