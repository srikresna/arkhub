import { Bot } from "grammy"
import { Context, Effect, Layer, Option, Redacted, Schedule } from "effect"
import { DbService } from "@phark/db"
import { TelegramSyncError } from "@phark/shared"
import { BotConfigService } from "./config"
import { registerTelegramHandlers, syncTelegramCommandMenus } from "./telegram/handlers"

const retryPolicy = Schedule.exponential("500 millis").pipe(Schedule.compose(Schedule.recurs(3)))

export class TelegramBotService extends Context.Tag("@phark/TelegramBotService")<
  TelegramBotService,
  {
    readonly createSingleUseInviteAndDm: (
      userId: string,
      telegramUserId: string,
      chatId: string,
      roleName: string
    ) => Effect.Effect<void, TelegramSyncError>
    readonly kickFromGroup: (
      userId: string,
      telegramUserId: string,
      chatId: string
    ) => Effect.Effect<void, TelegramSyncError>
    readonly sendMessage: (
      chatId: string,
      text: string,
      userId?: string
    ) => Effect.Effect<void, TelegramSyncError>
    readonly sendHtmlMessage: (
      chatId: string,
      html: string,
      threadId?: number,
      userId?: string
    ) => Effect.Effect<void, TelegramSyncError>
  }
>() {}

export const TelegramBotServiceLive = Layer.scoped(
  TelegramBotService,
  Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
    const db = dbService.db

    let activeBot: Bot | null = null

    if (Option.isNone(config.telegramBotToken)) {
      yield* Effect.logInfo("TelegramBotService skipped (TELEGRAM_BOT_TOKEN not set)")
    } else {
      const botToken = Redacted.value(config.telegramBotToken.value)
      const bot = new Bot(botToken)

      const registry = registerTelegramHandlers({
        bot,
        botToken,
        db,
        webUrl: config.webUrl,
        mediaStorageDir: config.mediaStorageDir
      })

      yield* Effect.promise(() => syncTelegramCommandMenus(bot, db)).pipe(Effect.ignore)

      bot.start()
      activeBot = bot
      yield* Effect.logInfo("TelegramBotService polling started (Full Control Center)")

      yield* Effect.addFinalizer(() =>
        Effect.gen(function* () {
          yield* Effect.logInfo("TelegramBotService shutting down")
          registry.stop()
          yield* Effect.promise(() => bot.stop()).pipe(Effect.ignore)
        })
      )
    }

    return {
      createSingleUseInviteAndDm: (userId, telegramUserId, chatId, roleName) =>
        Effect.tryPromise({
          try: async () => {
            if (!activeBot) throw new Error("Telegram bot offline")
            const invite = await activeBot.api.createChatInviteLink(chatId, {
              member_limit: 1,
              expire_date: Math.floor(Date.now() / 1000) + 24 * 3600
            })
            await activeBot.api.sendMessage(
              telegramUserId,
              `Akses ΦARK untuk role ${roleName} sudah aktif. Tautan undangan sekali pakai (berlaku 24 jam):\n${invite.invite_link}`
            )
          },
          catch: (cause) =>
            new TelegramSyncError({
              message: cause instanceof Error ? cause.message : "Telegram invite failed",
              userId,
              retryable: true,
              cause
            })
        }).pipe(Effect.retry(retryPolicy), Effect.withSpan("telegram.createSingleUseInviteAndDm")),
      kickFromGroup: (userId, telegramUserId, chatId) =>
        Effect.tryPromise({
          try: async () => {
            if (!activeBot) throw new Error("Telegram bot offline")
            const numericId = Number(telegramUserId)
            await activeBot.api.banChatMember(chatId, numericId)
            await activeBot.api.unbanChatMember(chatId, numericId, { only_if_banned: true })
          },
          catch: (cause) =>
            new TelegramSyncError({
              message: cause instanceof Error ? cause.message : "Telegram kick failed",
              userId,
              retryable: true,
              cause
            })
        }).pipe(Effect.retry(retryPolicy), Effect.withSpan("telegram.kickFromGroup")),
      sendMessage: (chatId, text, userId = "broadcast") =>
        Effect.tryPromise({
          try: async () => {
            if (!activeBot) throw new Error("Telegram bot offline")
            await activeBot.api.sendMessage(chatId, text)
          },
          catch: (cause) =>
            new TelegramSyncError({
              message: cause instanceof Error ? cause.message : "Telegram message failed",
              userId,
              retryable: true,
              cause
            })
        }).pipe(Effect.retry(retryPolicy), Effect.withSpan("telegram.sendMessage")),
      sendHtmlMessage: (chatId, html, threadId, userId = "scheduler") =>
        Effect.tryPromise({
          try: async () => {
            if (!activeBot) throw new Error("Telegram bot offline")
            await activeBot.api.sendMessage(chatId, html, {
              parse_mode: "HTML",
              message_thread_id: threadId
            })
          },
          catch: (cause) =>
            new TelegramSyncError({
              message: cause instanceof Error ? cause.message : "Telegram HTML message failed",
              userId,
              retryable: true,
              cause
            })
        }).pipe(Effect.retry(retryPolicy), Effect.withSpan("telegram.sendHtmlMessage"))
    }
  })
)
