import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { Effect, Layer } from "effect"
import { DbService } from "@phark/db"
import { DiscordSyncError, TelegramSyncError } from "@phark/shared"
import { DiscordBotService } from "./discord"
import { TelegramBotService } from "./telegram"
import { collectPersonalReminderCandidates } from "./telegram/scheduler"
import { handleRemindPersonal } from "./worker"

describe("collectPersonalReminderCandidates", () => {
  const nowMs = Date.UTC(2026, 11, 7, 12, 0, 0)

  it("enforces role-gated live session BOLA and supports admin bypass + open sessions", () => {
    const candidates = collectPersonalReminderCandidates({
      subscribedUsers: [
        {
          userId: "u-regular",
          reminderPreferences: null,
          discordUserId: "dc-1",
          telegramUserId: null,
          locale: "id"
        },
        {
          userId: "u-vip",
          reminderPreferences: null,
          discordUserId: null,
          telegramUserId: "tg-2",
          locale: "en"
        },
        {
          userId: "u-admin",
          reminderPreferences: null,
          discordUserId: null,
          telegramUserId: null,
          locale: "id"
        }
      ],
      soonKillzone: null,
      soonRedNews: null,
      upcomingSessions: [
        {
          id: "sess-vip",
          title: "VIP Desk Review",
          startsAt: new Date(nowMs + 20 * 60_000),
          allowedRoleIds: ["role-vip"]
        },
        {
          id: "sess-open",
          title: "Open Q&A",
          startsAt: new Date(nowMs + 15 * 60_000),
          allowedRoleIds: []
        }
      ],
      usersWithDailyPlan: new Set(["u-regular", "u-vip", "u-admin"]),
      roleIdsByUser: new Map([["u-vip", new Set(["role-vip"])]]),
      adminUserIds: new Set(["u-admin"]),
      todayDailyKey: "2026-12-07",
      wibHour: 19,
      isWeekday: true,
      nowMs
    })

    const keys = candidates.map((c) => c.runKey)
    assert.equal(keys.includes("plive:u-regular:sess-vip"), false)
    assert.equal(keys.includes("plive:u-regular:sess-open"), true)
    assert.equal(keys.includes("plive:u-vip:sess-vip"), true)
    assert.equal(keys.includes("plive:u-vip:sess-open"), true)
    assert.equal(keys.includes("plive:u-admin:sess-vip"), true)
    assert.equal(keys.includes("plive:u-admin:sess-open"), true)

    const adminItem = candidates.find((c) => c.runKey === "plive:u-admin:sess-vip")!
    assert.equal(adminItem.saveInApp, true)
    assert.equal(adminItem.sendDiscord, false)
    assert.equal(adminItem.sendTelegram, false)
  })

  it("skips users with all channels disabled and respects weekday + daily plan presence", () => {
    const candidates = collectPersonalReminderCandidates({
      subscribedUsers: [
        {
          userId: "u-muted",
          reminderPreferences: {
            killzone30m: true,
            redNews30m: true,
            liveSession30m: true,
            mentorReview: true,
            dailyPlanStreak: true,
            channels: { inApp: false, discord: false, telegram: false },
            dailyCheckInHourWib: 19
          },
          discordUserId: "dc-muted",
          telegramUserId: "tg-muted",
          locale: "id"
        },
        {
          userId: "u-missing-plan",
          reminderPreferences: {
            killzone30m: false,
            redNews30m: false,
            liveSession30m: false,
            mentorReview: false,
            dailyPlanStreak: true,
            channels: { inApp: true, discord: false, telegram: true },
            dailyCheckInHourWib: 19
          },
          discordUserId: "dc-x",
          telegramUserId: "tg-x",
          locale: "en"
        }
      ],
      soonKillzone: {
        id: "ny-am",
        title: "NY AM Macro",
        wibRangeLabel: "20:50-21:10",
        minutesUntilStart: 20
      },
      soonRedNews: null,
      upcomingSessions: [],
      usersWithDailyPlan: new Set(),
      roleIdsByUser: new Map(),
      adminUserIds: new Set(),
      todayDailyKey: "2026-12-07",
      wibHour: 19,
      isWeekday: true,
      nowMs
    })

    assert.equal(candidates.length, 1)
    assert.equal(candidates[0]!.runKey, "pplan:u-missing-plan:2026-12-07")
    assert.equal(candidates[0]!.sendDiscord, false)
    assert.equal(candidates[0]!.sendTelegram, true)
    assert.equal(candidates[0]!.saveInApp, true)
    assert.equal(candidates[0]!.title, "Today's Daily Plan is missing")
  })
})

describe("handleRemindPersonal worker delivery and failure logging", () => {
  it("logs synced and failed channel deliveries independently without aborting sibling channels", async () => {
    const insertedLogs: Record<string, unknown>[] = []
    const discordSent: string[] = []
    const telegramSent: string[] = []

    const mockDbLayer = Layer.succeed(DbService, {
      db: {} as never,
      query: <A>(_op: unknown, label?: string) => {
        if (label === "workerGetUserPersonalReminder") {
          return Effect.succeed([
            {
              id: "u-1",
              name: "Trader One",
              discordUserId: "dc-111",
              telegramUserId: "tg-222"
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
          return Effect.tryPromise(() => (_op as (db: unknown) => Promise<A>)(fakeDb)) as Effect.Effect<A, never>
        }
        return Effect.succeed([] as unknown as A)
      }
    } as never)

    const mockDiscordLayer = Layer.succeed(DiscordBotService, {
      sendDm: (_uid: string, discordId: string, text: string) => {
        discordSent.push(`${discordId}:${text}`)
        return Effect.fail(
          new DiscordSyncError({ userId: _uid, message: "DM closed by user", retryable: false })
        )
      }
    } as never)

    const mockTelegramLayer = Layer.succeed(TelegramBotService, {
      sendMessage: (chatId: string, text: string) => {
        telegramSent.push(`${chatId}:${text}`)
        return Effect.void
      }
    } as never)

    const fullLayer = Layer.mergeAll(mockDbLayer, mockDiscordLayer, mockTelegramLayer)

    await Effect.runPromise(
      handleRemindPersonal({
        userId: "u-1",
        title: "NY AM Killzone",
        body: "Starts in 20m",
        sendDiscord: true,
        sendTelegram: true
      }).pipe(Effect.provide(fullLayer))
    )

    assert.equal(discordSent.length, 1)
    assert.equal(telegramSent.length, 1)
    assert.equal(insertedLogs.length, 2)

    const dcLog = insertedLogs.find((l) => l.platform === "discord")
    const tgLog = insertedLogs.find((l) => l.platform === "telegram")
    assert.equal(dcLog?.status, "failed")
    assert.equal(dcLog?.errorDetail, "DM closed by user")
    assert.equal(tgLog?.status, "synced")

    const telegramFailLayer = Layer.mergeAll(
      mockDbLayer,
      Layer.succeed(DiscordBotService, {
        sendDm: () => Effect.void
      } as never),
      Layer.succeed(TelegramBotService, {
        sendMessage: () =>
          Effect.fail(
            new TelegramSyncError({ userId: "u-1", message: "Bot blocked", retryable: false })
          )
      } as never)
    )

    insertedLogs.length = 0
    await Effect.runPromise(
      handleRemindPersonal({
        userId: "u-1",
        title: "Red Folder News",
        body: "CPI in 25m",
        sendDiscord: false,
        sendTelegram: true
      }).pipe(Effect.provide(telegramFailLayer))
    )

    assert.equal(insertedLogs.length, 1)
    assert.equal(insertedLogs[0]?.platform, "telegram")
    assert.equal(insertedLogs[0]?.status, "failed")
    assert.equal(insertedLogs[0]?.errorDetail, "Bot blocked")
  })
})
