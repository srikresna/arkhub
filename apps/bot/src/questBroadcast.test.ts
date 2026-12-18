import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { ButtonStyle } from "discord.js"
import { Effect, Layer, Option } from "effect"
import { Bot } from "grammy"
import { DbService } from "@phark/db"
import { DiscordSyncError } from "@phark/shared"
import { BotConfigService } from "./config"
import {
  DiscordBotService,
  buildDiscordQuestMessage,
  type DiscordQuestAnnouncementInput
} from "./discord"
import { TelegramBotService, resolveSafeBotUsername } from "./telegram"
import {
  buildTelegramQuestButtons,
  formatTelegramDailyQuestHtml,
  type TelegramQuestButton
} from "./telegram/commands"
import { mapCompactQuestAttemptToGamificationInput } from "./telegram/services"
import { handleBroadcastDailyQuest } from "./worker"

describe("buildTelegramQuestButtons", () => {
  it("returns BotFather Direct Link and zero web_app buttons in group chats when tmaShortName is configured", () => {
    const buttons = buildTelegramQuestButtons({
      isGroupChat: true,
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech/",
      botUsername: "@PharkCommunityBot",
      tmaShortName: "quest"
    })

    assert.equal(buttons.some((b) => "web_app" in b && Boolean(b.web_app)), false)
    const directLinkBtn = buttons.find(
      (b) => b.url === "https://t.me/PharkCommunityBot/quest?startapp=daily-042"
    )
    assert.ok(directLinkBtn)

    for (const chatType of ["group", "supergroup", "channel"] as const) {
      const chatButtons = buildTelegramQuestButtons({
        chatType,
        slug: "daily-042",
        webUrl: "https://ark.srikresna.tech",
        botUsername: "PharkCommunityBot",
        tmaShortName: "quest"
      })
      assert.equal(chatButtons.some((b) => "web_app" in b && Boolean(b.web_app)), false)
      assert.ok(
        chatButtons.some(
          (b) => b.url === "https://t.me/PharkCommunityBot/quest?startapp=daily-042"
        )
      )
    }
  })

  it("falls back cleanly to public web quest URL with zero web_app buttons when tmaShortName is null", () => {
    const buttons = buildTelegramQuestButtons({
      isGroupChat: true,
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech",
      botUsername: "PharkCommunityBot",
      tmaShortName: null
    })

    assert.equal(buttons.length, 1)
    assert.equal(buttons.some((b) => "web_app" in b && Boolean(b.web_app)), false)
    assert.equal(buttons[0]?.url, "https://ark.srikresna.tech/q/daily-042")

    const noUsernameButtons = buildTelegramQuestButtons({
      chatType: "supergroup",
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech/",
      botUsername: "",
      tmaShortName: "quest"
    })
    assert.equal(noUsernameButtons.length, 1)
    assert.equal(noUsernameButtons.some((b) => "web_app" in b && Boolean(b.web_app)), false)
    assert.equal(noUsernameButtons[0]?.url, "https://ark.srikresna.tech/q/daily-042")
  })

  it("returns native web_app button targeting /tma/quest/:slug and web link in private chat", () => {
    const buttons = buildTelegramQuestButtons({
      isGroupChat: false,
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech/",
      botUsername: "PharkCommunityBot",
      tmaShortName: "quest"
    })

    const webAppBtn = buttons.find((b) => Boolean(b.web_app))
    assert.ok(webAppBtn)
    assert.equal(webAppBtn.web_app?.url, "https://ark.srikresna.tech/tma/quest/daily-042")
    const webBtn = buttons.find((b) => b.url === "https://ark.srikresna.tech/q/daily-042")
    assert.ok(webBtn)

    const privateByType = buildTelegramQuestButtons({
      chatType: "private",
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech",
      botUsername: "PharkCommunityBot",
      tmaShortName: null
    })
    assert.equal(
      privateByType.find((b) => Boolean(b.web_app))?.web_app?.url,
      "https://ark.srikresna.tech/tma/quest/daily-042"
    )
    assert.ok(privateByType.some((b) => b.url === "https://ark.srikresna.tech/q/daily-042"))
  })

  it("fails closed to group-safe buttons when conflicting isGroupChat and chatType are provided", () => {
    const conflictingSupergroup = buildTelegramQuestButtons({
      isGroupChat: false,
      chatType: "supergroup",
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech",
      botUsername: "PharkCommunityBot",
      tmaShortName: "quest"
    })
    assert.equal(conflictingSupergroup.some((b) => "web_app" in b && Boolean(b.web_app)), false)
    assert.ok(
      conflictingSupergroup.some(
        (b) => b.url === "https://t.me/PharkCommunityBot/quest?startapp=daily-042"
      )
    )

    const conflictingPrivate = buildTelegramQuestButtons({
      isGroupChat: true,
      chatType: "private",
      slug: "daily-042",
      webUrl: "https://ark.srikresna.tech",
      botUsername: "PharkCommunityBot",
      tmaShortName: "quest"
    })
    assert.equal(conflictingPrivate.some((b) => "web_app" in b && Boolean(b.web_app)), false)
  })
})

describe("resolveSafeBotUsername", () => {
  it("safely returns fallback username without throwing when grammY Bot is uninitialized", () => {
    const uninitializedBot = new Bot("123456:TEST_TOKEN")
    assert.equal(uninitializedBot.isInited(), false)
    assert.equal(resolveSafeBotUsername(uninitializedBot, "FallbackBot"), "FallbackBot")
    assert.equal(resolveSafeBotUsername(uninitializedBot, null), null)
    assert.equal(resolveSafeBotUsername(null, "FallbackBot"), "FallbackBot")

    const initializedBot = new Bot("123456:TEST_TOKEN")
    initializedBot.botInfo = {
      id: 123456,
      is_bot: true,
      first_name: "Phark",
      username: "LivePharkBot",
      can_join_groups: true,
      can_read_all_group_messages: false,
      supports_inline_queries: false,
      can_connect_to_business: false,
      has_main_web_app: false
    } as never
    assert.equal(resolveSafeBotUsername(initializedBot, "FallbackBot"), "LivePharkBot")
  })
})

describe("quest teaser formatters (spoiler-free)", () => {
  it("builds calm Telegram HTML and Discord Embed with OG teaser image and Link button without spoilers", () => {
    const html = formatTelegramDailyQuestHtml({
      questNumber: 42,
      slug: "daily-042",
      title: "London Sweep Reclaim",
      difficulty: "trap",
      sessionLabel: "London Open",
      webUrl: "https://ark.srikresna.tech"
    })

    assert.ok(html.includes("#042"))
    assert.ok(html.includes("London Sweep Reclaim"))
    assert.ok(html.includes("https://ark.srikresna.tech/q/daily-042"))
    assert.equal(/\b(XAUUSD|NQ1!|BTCUSDT|LONG|SHORT)\b/i.test(html), false)

    const discordPayload = buildDiscordQuestMessage({
      questNumber: 42,
      slug: "daily-042",
      title: "London Sweep Reclaim",
      difficulty: "trap",
      sessionLabel: "London Open",
      webUrl: "https://ark.srikresna.tech/"
    })

    assert.equal(discordPayload.embeds.length, 1)
    assert.equal(discordPayload.components.length, 1)
    const embedJson = discordPayload.embeds[0]!.toJSON()
    assert.ok(embedJson.title?.includes("#042"))
    assert.ok(embedJson.title?.includes("London Sweep Reclaim"))
    assert.equal(embedJson.image?.url, "https://ark.srikresna.tech/api/og/quest/daily-042.png")
    assert.equal(embedJson.url, "https://ark.srikresna.tech/q/daily-042")

    const rowJson = discordPayload.components[0]!.toJSON()
    assert.equal(rowJson.components.length, 1)
    const btnJson = rowJson.components[0] as { style?: number; url?: string }
    assert.equal(btnJson.style, ButtonStyle.Link)
    assert.equal(btnJson.url, "https://ark.srikresna.tech/q/daily-042")
  })
})

describe("handleBroadcastDailyQuest worker", () => {
  it("broadcasts daily quest to Discord channels and Telegram groups using Direct Link without web_app buttons", async () => {
    const insertedLogs: Record<string, unknown>[] = []
    const discordAnnouncements: Array<{ channelId: string; quest: DiscordQuestAnnouncementInput }> = []
    const telegramBroadcasts: Array<{
      chatId: string
      html: string
      buttons: ReadonlyArray<TelegramQuestButton>
      threadId?: number
    }> = []

    const mockDbLayer = Layer.succeed(DbService, {
      db: {} as never,
      query: <A>(op: (db: unknown) => Promise<A>, label?: string) => {
        if (label === "workerGetDailyQuestScenario") {
          return Effect.succeed([
            {
              id: "scen-42",
              slug: "daily-042",
              questNumber: 42,
              title: "London Sweep Reclaim",
              difficulty: "hard",
              sessionLabel: "London Open"
            }
          ] as unknown as A)
        }
        if (label === "workerDailyQuestRoles") {
          return Effect.succeed([
            {
              id: "role-1",
              broadcastDiscordChannelId: "dc-ch-1",
              broadcastTelegramChatId: "-100111222"
            },
            {
              id: "role-2",
              broadcastDiscordChannelId: "dc-ch-2",
              broadcastTelegramChatId: "-100111222"
            }
          ] as unknown as A)
        }
        if (label === "workerDailyQuestSchedulerSettings") {
          return Effect.succeed([
            {
              targetChatId: "-100999888",
              targetThreadId: 77
            }
          ] as unknown as A)
        }
        if (label === "botRecordLog") {
          const fakeDb = {
            insert: () => ({
              values: (val: Record<string, unknown>) => {
                insertedLogs.push(val)
                return Promise.resolve()
              }
            })
          }
          return Effect.tryPromise(() => op(fakeDb)) as Effect.Effect<A, never>
        }
        return Effect.succeed([] as unknown as A)
      }
    } as never)

    const mockConfigLayer = Layer.succeed(BotConfigService, {
      webUrl: "https://ark.srikresna.tech",
      mediaStorageDir: "./data/uploads",
      discordBotToken: Option.none(),
      discordGuildId: Option.none(),
      discordClientId: Option.none(),
      telegramBotToken: Option.none(),
      telegramBotUsername: Option.some("PharkCommunityBot"),
      telegramTmaShortName: Option.some("quest"),
      pollIntervalSeconds: 5,
      jobConcurrency: 4
    })

    const mockDiscordLayer = Layer.succeed(DiscordBotService, {
      sendDailyQuestAnnouncement: (channelId: string, quest: DiscordQuestAnnouncementInput) => {
        discordAnnouncements.push({ channelId, quest })
        if (channelId === "dc-ch-2") {
          return Effect.fail(
            new DiscordSyncError({
              userId: "broadcast",
              message: "Missing access",
              retryable: false
            })
          )
        }
        return Effect.void
      }
    } as never)

    const mockTelegramLayer = Layer.succeed(TelegramBotService, {
      getBotUsername: () => Effect.succeed("PharkCommunityBot"),
      sendHtmlMessageWithButtons: (
        chatId: string,
        html: string,
        buttons: ReadonlyArray<TelegramQuestButton>,
        threadId?: number
      ) => {
        telegramBroadcasts.push({ chatId, html, buttons, threadId })
        return Effect.void
      }
    } as never)

    const fullLayer = Layer.mergeAll(
      mockDbLayer,
      mockConfigLayer,
      mockDiscordLayer,
      mockTelegramLayer
    )

    await Effect.runPromise(
      handleBroadcastDailyQuest({
        scenarioId: "scen-42",
        slug: "daily-042",
        questNumber: 42,
        title: "London Sweep Reclaim"
      }).pipe(Effect.provide(fullLayer))
    )

    assert.equal(discordAnnouncements.length, 2)
    assert.equal(discordAnnouncements[0]?.quest.slug, "daily-042")
    assert.equal(discordAnnouncements[0]?.quest.questNumber, 42)
    assert.equal(telegramBroadcasts.length, 1)
    assert.equal(telegramBroadcasts[0]?.chatId, "-100999888")
    assert.equal(telegramBroadcasts[0]?.threadId, 77)
    assert.equal(
      telegramBroadcasts[0]?.buttons.some((b) => "web_app" in b && Boolean(b.web_app)),
      false
    )
    assert.ok(
      telegramBroadcasts[0]?.buttons.some(
        (b) => b.url === "https://t.me/PharkCommunityBot/quest?startapp=daily-042"
      )
    )

    assert.equal(insertedLogs.length, 3)
    assert.equal(
      insertedLogs.filter((l) => l.platform === "discord" && l.status === "synced").length,
      1
    )
    assert.equal(
      insertedLogs.filter((l) => l.platform === "discord" && l.status === "failed").length,
      1
    )
    assert.equal(
      insertedLogs.filter((l) => l.platform === "telegram" && l.status === "synced").length,
      1
    )
  })

  it("falls back to role broadcastTelegramChatId and web URL button when scheduler target and tmaShortName are unset", async () => {
    const telegramBroadcasts: Array<{
      chatId: string
      buttons: ReadonlyArray<TelegramQuestButton>
      threadId?: number
    }> = []

    const mockDbLayer = Layer.succeed(DbService, {
      db: {} as never,
      query: <A>(op: (db: unknown) => Promise<A>, label?: string) => {
        if (label === "workerGetDailyQuestScenario") {
          return Effect.succeed([] as unknown as A)
        }
        if (label === "workerDailyQuestRoles") {
          return Effect.succeed([
            {
              id: "role-1",
              broadcastDiscordChannelId: null,
              broadcastTelegramChatId: "-100555666"
            }
          ] as unknown as A)
        }
        if (label === "workerDailyQuestSchedulerSettings") {
          return Effect.succeed([
            {
              targetChatId: "   ",
              targetThreadId: 12
            }
          ] as unknown as A)
        }
        if (label === "botRecordLog") {
          const fakeDb = {
            insert: () => ({
              values: () => Promise.resolve()
            })
          }
          return Effect.tryPromise(() => op(fakeDb)) as Effect.Effect<A, never>
        }
        return Effect.succeed([] as unknown as A)
      }
    } as never)

    const mockConfigLayer = Layer.succeed(BotConfigService, {
      webUrl: "https://ark.srikresna.tech",
      mediaStorageDir: "./data/uploads",
      discordBotToken: Option.none(),
      discordGuildId: Option.none(),
      discordClientId: Option.none(),
      telegramBotToken: Option.none(),
      telegramBotUsername: Option.none(),
      telegramTmaShortName: Option.none(),
      pollIntervalSeconds: 5,
      jobConcurrency: 4
    })

    const mockDiscordLayer = Layer.succeed(DiscordBotService, {
      sendDailyQuestAnnouncement: () => Effect.void
    } as never)

    const mockTelegramLayer = Layer.succeed(TelegramBotService, {
      getBotUsername: () => Effect.succeed(null),
      sendHtmlMessageWithButtons: (
        chatId: string,
        _html: string,
        buttons: ReadonlyArray<TelegramQuestButton>,
        threadId?: number
      ) => {
        telegramBroadcasts.push({ chatId, buttons, threadId })
        return Effect.void
      }
    } as never)

    const fullLayer = Layer.mergeAll(
      mockDbLayer,
      mockConfigLayer,
      mockDiscordLayer,
      mockTelegramLayer
    )

    await Effect.runPromise(
      handleBroadcastDailyQuest({
        scenarioId: "scen-99",
        slug: "daily-099",
        questNumber: 99,
        title: "NY Open Trap"
      }).pipe(Effect.provide(fullLayer))
    )

    assert.equal(telegramBroadcasts.length, 1)
    assert.equal(telegramBroadcasts[0]?.chatId, "-100555666")
    assert.equal(telegramBroadcasts[0]?.threadId, undefined)
    assert.equal(telegramBroadcasts[0]?.buttons.length, 1)
    assert.equal(
      telegramBroadcasts[0]?.buttons.some((b) => "web_app" in b && Boolean(b.web_app)),
      false
    )
    assert.equal(telegramBroadcasts[0]?.buttons[0]?.url, "https://ark.srikresna.tech/q/daily-099")
  })
})

describe("mapCompactQuestAttemptToGamificationInput", () => {
  it("maps verified quest attempt rows identically to apps/api GamificationChartQuestInput", () => {
    const createdAt = new Date("2026-12-10T08:00:00.000Z")
    const claimedAt = new Date("2026-12-11T09:30:00.000Z")

    const mapped = mapCompactQuestAttemptToGamificationInput({
      id: "att-1",
      scenarioId: "scen-1",
      scenarioKind: "daily",
      activeDateKey: "2026-12-10",
      createdAt,
      claimedAt,
      processScore: 36,
      calibrationScore: 22,
      outcomeScore: 25,
      simulatedR: 2.4,
      outcome: "tp",
      brierScore: 0.09,
      timeframesViewed: ["HTF", "mtf", "ltf", "mtf", "invalid"]
    })

    assert.deepEqual(mapped, {
      id: "att-1",
      scenarioId: "scen-1",
      scenarioKind: "daily",
      activeDateKey: "2026-12-10",
      effectiveAt: claimedAt,
      processScore: 36,
      calibrationScore: 22,
      outcomeScore: 25,
      simulatedR: 2.4,
      outcome: "tp",
      brierScore: 0.09,
      timeframesCount: 3
    })

    const unclaimed = mapCompactQuestAttemptToGamificationInput({
      id: "att-2",
      scenarioId: "scen-2",
      scenarioKind: "campaign",
      activeDateKey: null,
      createdAt,
      claimedAt: null,
      processScore: 30,
      calibrationScore: 20,
      outcomeScore: 0,
      simulatedR: -1,
      outcome: "sl",
      brierScore: 0.36,
      timeframesViewed: ["htf"]
    })

    assert.equal(unclaimed.effectiveAt, createdAt)
    assert.equal(unclaimed.timeframesCount, 1)
  })
})
