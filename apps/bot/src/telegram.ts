import { Bot, GrammyError } from "grammy"
import { Context, Duration, Effect, Layer, Option, Redacted, Schedule } from "effect"
import { DbService } from "@phark/db"
import { TelegramSyncError } from "@phark/shared"
import { BotConfigService } from "./config"
import {
  buildTelegramQuestInlineKeyboard,
  type TelegramQuestButton
} from "./telegram/commands"
import { registerTelegramHandlers, syncTelegramCommandMenus } from "./telegram/handlers"

const retryPolicy = Schedule.exponential("500 millis").pipe(Schedule.compose(Schedule.recurs(3)))
const TELEGRAM_OP_TIMEOUT = Duration.seconds(15)
const TELEGRAM_MAX_TEXT_LEN = 4096

function isRetryableTelegramError(cause: unknown): boolean {
  if (cause instanceof GrammyError) {
    if (cause.error_code === 429) return true
    if (cause.error_code >= 400 && cause.error_code < 500) return false
    return true
  }
  if (cause && typeof cause === "object" && "error_code" in cause) {
    const code = Number((cause as { error_code?: unknown }).error_code)
    if (code === 429) return true
    if (code >= 400 && code < 500) return false
  }
  return true
}

function truncateTelegramText(text: string): string {
  if (text.length <= TELEGRAM_MAX_TEXT_LEN) return text
  return `${text.slice(0, TELEGRAM_MAX_TEXT_LEN - 3)}...`
}

export function resolveSafeBotUsername(
  bot: Bot | null,
  fallbackUsername: string | null
): string | null {
  if (!bot) return fallbackUsername
  try {
    if (bot.isInited() && bot.botInfo.username) {
      return bot.botInfo.username
    }
  } catch {
    return fallbackUsername
  }
  return fallbackUsername
}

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
    readonly sendHtmlMessageWithButtons: (
      chatId: string,
      html: string,
      buttons: ReadonlyArray<TelegramQuestButton>,
      threadId?: number,
      userId?: string
    ) => Effect.Effect<void, TelegramSyncError>
    readonly getBotUsername: () => Effect.Effect<string | null>
  }
>() {}

export const TelegramBotServiceLive = Layer.scoped(
  TelegramBotService,
  Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
    const db = dbService.db

    let activeBot: Bot | null = null
    let resolvedBotUsername: string | null = Option.getOrNull(config.telegramBotUsername)

    if (Option.isNone(config.telegramBotToken)) {
      yield* Effect.logInfo("TelegramBotService skipped (TELEGRAM_BOT_TOKEN not set)")
    } else {
      const botToken = Redacted.value(config.telegramBotToken.value)
      const bot = new Bot(botToken)

      yield* Effect.tryPromise({
        try: async () => {
          const me = await bot.api.getMe()
          bot.botInfo = me
          if (me.username) {
            resolvedBotUsername = me.username
          }
        },
        catch: () => undefined
      }).pipe(Effect.timeout(Duration.seconds(10)), Effect.ignore)

      const registry = registerTelegramHandlers({
        bot,
        botToken,
        db,
        webUrl: config.webUrl,
        mediaStorageDir: config.mediaStorageDir,
        botUsername: resolvedBotUsername,
        tmaShortName: Option.getOrNull(config.telegramTmaShortName)
      })

      yield* Effect.promise(() => syncTelegramCommandMenus(bot, db)).pipe(
        Effect.timeout(Duration.seconds(10)),
        Effect.ignore
      )

      void bot.start().catch((err) => {
        console.error("TelegramBotService polling stopped:", err)
      })
      activeBot = bot
      yield* Effect.logInfo("TelegramBotService polling started (Full Control Center)")

      yield* Effect.addFinalizer(() =>
        Effect.gen(function* () {
          yield* Effect.logInfo("TelegramBotService shutting down")
          activeBot = null
          registry.stop()
          yield* Effect.promise(() => bot.stop()).pipe(
            Effect.timeout(Duration.seconds(5)),
            Effect.ignore
          )
        })
      )
    }

    return {
      createSingleUseInviteAndDm: (userId, telegramUserId, chatId, roleName) => {
        if (!activeBot) {
          return Effect.fail(
            new TelegramSyncError({
              message: "Telegram bot offline",
              userId,
              retryable: false
            })
          )
        }
        const bot = activeBot
        return Effect.tryPromise({
          try: async () => {
            const invite = await bot.api.createChatInviteLink(chatId, {
              member_limit: 1,
              expire_date: Math.floor(Date.now() / 1000) + 24 * 3600
            })
            await bot.api.sendMessage(
              telegramUserId,
              `Akses ΦARK untuk role ${roleName} sudah aktif. Tautan undangan sekali pakai (berlaku 24 jam):\n${invite.invite_link}`
            )
          },
          catch: (cause) =>
            new TelegramSyncError({
              message: cause instanceof Error ? cause.message : "Telegram invite failed",
              userId,
              retryable: isRetryableTelegramError(cause),
              cause
            })
        }).pipe(
          Effect.timeoutFail({
            duration: TELEGRAM_OP_TIMEOUT,
            onTimeout: () =>
              new TelegramSyncError({
                message: "Telegram invite timed out",
                userId,
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("telegram.createSingleUseInviteAndDm")
        )
      },
      kickFromGroup: (userId, telegramUserId, chatId) => {
        if (!activeBot) {
          return Effect.fail(
            new TelegramSyncError({
              message: "Telegram bot offline",
              userId,
              retryable: false
            })
          )
        }
        const numericId = Number(telegramUserId)
        if (!Number.isFinite(numericId)) {
          return Effect.fail(
            new TelegramSyncError({
              message: `Invalid Telegram user id: ${telegramUserId}`,
              userId,
              retryable: false
            })
          )
        }
        const bot = activeBot
        return Effect.tryPromise({
          try: async () => {
            await bot.api.banChatMember(chatId, numericId)
            await bot.api.unbanChatMember(chatId, numericId, { only_if_banned: true })
          },
          catch: (cause) =>
            new TelegramSyncError({
              message: cause instanceof Error ? cause.message : "Telegram kick failed",
              userId,
              retryable: isRetryableTelegramError(cause),
              cause
            })
        }).pipe(
          Effect.timeoutFail({
            duration: TELEGRAM_OP_TIMEOUT,
            onTimeout: () =>
              new TelegramSyncError({
                message: "Telegram kick timed out",
                userId,
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("telegram.kickFromGroup")
        )
      },
      sendMessage: (chatId, text, userId = "broadcast") => {
        if (!activeBot) {
          return Effect.fail(
            new TelegramSyncError({
              message: "Telegram bot offline",
              userId,
              retryable: false
            })
          )
        }
        const bot = activeBot
        const safeText = truncateTelegramText(text)
        return Effect.tryPromise({
          try: async () => {
            await bot.api.sendMessage(chatId, safeText)
          },
          catch: (cause) =>
            new TelegramSyncError({
              message: cause instanceof Error ? cause.message : "Telegram message failed",
              userId,
              retryable: isRetryableTelegramError(cause),
              cause
            })
        }).pipe(
          Effect.timeoutFail({
            duration: TELEGRAM_OP_TIMEOUT,
            onTimeout: () =>
              new TelegramSyncError({
                message: "Telegram message timed out",
                userId,
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("telegram.sendMessage")
        )
      },
      sendHtmlMessage: (chatId, html, threadId, userId = "scheduler") => {
        if (!activeBot) {
          return Effect.fail(
            new TelegramSyncError({
              message: "Telegram bot offline",
              userId,
              retryable: false
            })
          )
        }
        const bot = activeBot
        return Effect.tryPromise({
          try: async () => {
            await bot.api.sendMessage(chatId, html, {
              parse_mode: "HTML",
              message_thread_id: threadId
            })
          },
          catch: (cause) =>
            new TelegramSyncError({
              message: cause instanceof Error ? cause.message : "Telegram HTML message failed",
              userId,
              retryable: isRetryableTelegramError(cause),
              cause
            })
        }).pipe(
          Effect.timeoutFail({
            duration: TELEGRAM_OP_TIMEOUT,
            onTimeout: () =>
              new TelegramSyncError({
                message: "Telegram HTML message timed out",
                userId,
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("telegram.sendHtmlMessage")
        )
      },
      sendHtmlMessageWithButtons: (chatId, html, buttons, threadId, userId = "broadcast") => {
        if (!activeBot) {
          return Effect.fail(
            new TelegramSyncError({
              message: "Telegram bot offline",
              userId,
              retryable: false
            })
          )
        }
        const bot = activeBot
        const replyMarkup =
          buttons.length > 0 ? buildTelegramQuestInlineKeyboard(buttons) : undefined
        return Effect.tryPromise({
          try: async () => {
            await bot.api.sendMessage(chatId, html, {
              parse_mode: "HTML",
              message_thread_id: threadId,
              reply_markup: replyMarkup
            })
          },
          catch: (cause) =>
            new TelegramSyncError({
              message:
                cause instanceof Error ? cause.message : "Telegram HTML button message failed",
              userId,
              retryable: isRetryableTelegramError(cause),
              cause
            })
        }).pipe(
          Effect.timeoutFail({
            duration: TELEGRAM_OP_TIMEOUT,
            onTimeout: () =>
              new TelegramSyncError({
                message: "Telegram HTML button message timed out",
                userId,
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("telegram.sendHtmlMessageWithButtons")
        )
      },
      getBotUsername: () => Effect.sync(() => resolveSafeBotUsername(activeBot, resolvedBotUsername))
    }
  })
)
