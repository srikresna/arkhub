import { Duration, Effect, Schedule } from "effect"
import { and, asc, eq, inArray, lte } from "drizzle-orm"
import {
  DbService,
  botJobs,
  liveSessions,
  resources,
  roleSyncLogs,
  roles,
  users
} from "@phark/db"
import { BotConfigService } from "./config"
import { DiscordBotService } from "./discord"
import { TelegramBotService } from "./telegram"

function recordLog(entry: {
  userId?: string | null
  roleId?: string | null
  platform: "discord" | "telegram"
  action:
    | "assign_role"
    | "revoke_role"
    | "invite_group"
    | "kick_group"
    | "broadcast"
    | "dm_notify"
  status: "synced" | "failed"
  targetId?: string | null
  message: string
  errorDetail?: string | null
}) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    yield* dbService.query(
      (db) =>
        db.insert(roleSyncLogs).values({
          id: crypto.randomUUID(),
          userId: entry.userId ?? null,
          roleId: entry.roleId ?? null,
          platform: entry.platform,
          action: entry.action,
          status: entry.status,
          targetId: entry.targetId ?? null,
          message: entry.message,
          errorDetail: entry.errorDetail ?? null,
          completedAt: entry.status === "synced" ? new Date() : null
        }),
      "botRecordLog"
    )
  })
}

function handleSyncUserRoles(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService
    const userId = String(payload.userId ?? "")
    const prevIds = (payload.previousRoleIds as string[] | undefined) ?? []
    const nextIds = (payload.nextRoleIds as string[] | undefined) ?? []

    const allRoleIds = Array.from(new Set([...prevIds, ...nextIds]))
    const [[user], roleRows] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(users).where(eq(users.id, userId)),
          "workerGetUser"
        ),
        allRoleIds.length > 0
          ? dbService.query(
              (db) => db.select().from(roles).where(inArray(roles.id, allRoleIds)),
              "workerGetRoles"
            )
          : Effect.succeed([])
      ],
      { concurrency: "unbounded" }
    )
    if (!user) return

    const roleMap = new Map(roleRows.map((r) => [r.id, r]))
    const nextSet = new Set(nextIds)
    const prevSet = new Set(prevIds)

    const nextDiscordRoles = new Set<string>()
    const prevDiscordRoles = new Set<string>()
    const nextTelegramChats = new Map<string, string>()
    const prevTelegramChats = new Set<string>()

    for (const rid of nextSet) {
      const r = roleMap.get(rid)
      if (!r) continue
      for (const dc of r.discordRoleIds) nextDiscordRoles.add(dc)
      for (const tg of r.telegramChatIds) nextTelegramChats.set(tg, r.name)
    }

    for (const rid of prevSet) {
      const r = roleMap.get(rid)
      if (!r) continue
      for (const dc of r.discordRoleIds) prevDiscordRoles.add(dc)
      for (const tg of r.telegramChatIds) prevTelegramChats.add(tg)
    }

    const discordToAdd = Array.from(nextDiscordRoles)
    const discordToRemove = Array.from(prevDiscordRoles).filter((id) => !nextDiscordRoles.has(id))

    if (user.discordUserId && (discordToAdd.length > 0 || discordToRemove.length > 0)) {
      yield* discord
        .syncMemberRoles(user.id, user.discordUserId, discordToAdd, discordToRemove)
        .pipe(
          Effect.tap(() =>
            recordLog({
              userId: user.id,
              platform: "discord",
              action: "assign_role",
              status: "synced",
              message: `Synced Discord roles (+${discordToAdd.length} / -${discordToRemove.length}) for ${user.name}`
            })
          ),
          Effect.catchAll((err) =>
            recordLog({
              userId: user.id,
              platform: "discord",
              action: "assign_role",
              status: "failed",
              message: `Discord role sync failed for ${user.name}`,
              errorDetail: err.message
            }).pipe(Effect.zipRight(Effect.fail(err)))
          )
        )
    }

    if (user.telegramUserId) {
      const chatsToInvite = Array.from(nextTelegramChats.entries())
      const chatsToKick = Array.from(prevTelegramChats).filter((id) => !nextTelegramChats.has(id))

      yield* Effect.all(
        [
          ...chatsToInvite.map(([chatId, roleName]) =>
            telegram
              .createSingleUseInviteAndDm(user.id, user.telegramUserId!, chatId, roleName)
              .pipe(
                Effect.tap(() =>
                  recordLog({
                    userId: user.id,
                    platform: "telegram",
                    action: "invite_group",
                    status: "synced",
                    targetId: chatId,
                    message: `Sent single-use Telegram invite (${roleName}) to ${user.name}`
                  })
                ),
                Effect.catchAll((err) =>
                  recordLog({
                    userId: user.id,
                    platform: "telegram",
                    action: "invite_group",
                    status: "failed",
                    targetId: chatId,
                    message: `Telegram invite failed for ${user.name}`,
                    errorDetail: err.message
                  })
                )
              )
          ),
          ...chatsToKick.map((chatId) =>
            telegram.kickFromGroup(user.id, user.telegramUserId!, chatId).pipe(
              Effect.tap(() =>
                recordLog({
                  userId: user.id,
                  platform: "telegram",
                  action: "kick_group",
                  status: "synced",
                  targetId: chatId,
                  message: `Removed ${user.name} from revoked Telegram group ${chatId}`
                })
              ),
              Effect.catchAll((err) =>
                recordLog({
                  userId: user.id,
                  platform: "telegram",
                  action: "kick_group",
                  status: "failed",
                  targetId: chatId,
                  message: `Telegram kick failed for ${user.name}`,
                  errorDetail: err.message
                })
              )
            )
          )
        ],
        { concurrency: 3 }
      )
    }
  }).pipe(Effect.withSpan("worker.syncUserRoles"))
}

function handleBroadcastResource(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService
    const resourceId = String(payload.resourceId ?? "")
    const [item] = yield* dbService.query(
      (db) => db.select().from(resources).where(eq(resources.id, resourceId)),
      "workerGetResource"
    )
    if (!item) return

    const targetRoles =
      item.allowedRoleIds.length > 0
        ? yield* dbService.query(
            (db) => db.select().from(roles).where(inArray(roles.id, item.allowedRoleIds)),
            "workerResourceRoles"
          )
        : yield* dbService.query((db) => db.select().from(roles), "workerAllRoles")

    const text = `ΦARK Library · ${item.type.toUpperCase()}\n${item.title} (${item.category})\n${config.webUrl}/app/library/${item.id}`

    const dcChannels = Array.from(
      new Set(targetRoles.map((r) => r.broadcastDiscordChannelId).filter(Boolean) as string[])
    )
    const tgChats = Array.from(
      new Set(targetRoles.map((r) => r.broadcastTelegramChatId).filter(Boolean) as string[])
    )

    yield* Effect.all(
      [
        ...dcChannels.map((ch) =>
          discord.postChannelMessage(ch, text).pipe(
            Effect.tap(() =>
              recordLog({
                platform: "discord",
                action: "broadcast",
                status: "synced",
                targetId: ch,
                message: `Broadcasted resource "${item.title}" to Discord`
              })
            ),
            Effect.catchAll((err) =>
              recordLog({
                platform: "discord",
                action: "broadcast",
                status: "failed",
                targetId: ch,
                message: `Broadcast resource "${item.title}" to Discord failed`,
                errorDetail: err.message
              }).pipe(Effect.catchAll(() => Effect.void))
            )
          )
        ),
        ...tgChats.map((ch) =>
          telegram.sendMessage(ch, text).pipe(
            Effect.tap(() =>
              recordLog({
                platform: "telegram",
                action: "broadcast",
                status: "synced",
                targetId: ch,
                message: `Broadcasted resource "${item.title}" to Telegram`
              })
            ),
            Effect.catchAll((err) =>
              recordLog({
                platform: "telegram",
                action: "broadcast",
                status: "failed",
                targetId: ch,
                message: `Broadcast resource "${item.title}" to Telegram failed`,
                errorDetail: err.message
              }).pipe(Effect.catchAll(() => Effect.void))
            )
          )
        )
      ],
      { concurrency: 4 }
    )

    yield* dbService.query(
      (db) => db.update(resources).set({ announcedAt: new Date() }).where(eq(resources.id, item.id)),
      "markResourceAnnounced"
    )
  }).pipe(Effect.withSpan("worker.broadcastResource"))
}

function handleRemindLive(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService
    const sessionId = String(payload.sessionId ?? "")
    const stage = String(payload.stage ?? "1h_before")

    const [session] = yield* dbService.query(
      (db) => db.select().from(liveSessions).where(eq(liveSessions.id, sessionId)),
      "workerGetSession"
    )
    if (!session) return

    const targetRoles =
      session.allowedRoleIds.length > 0
        ? yield* dbService.query(
            (db) => db.select().from(roles).where(inArray(roles.id, session.allowedRoleIds)),
            "workerLiveRoles"
          )
        : yield* dbService.query((db) => db.select().from(roles), "workerAllLiveRoles")

    const prefix =
      stage === "live_now"
        ? "ΦARK LIVE NOW"
        : stage === "15m_before"
          ? "ΦARK Live · 15 Menit Lagi"
          : "ΦARK Live · 1 Jam Lagi"
    const text = `${prefix}: ${session.title}\nHost: ${session.mentorName}\nJoin: ${session.joinUrl}`

    const dcChannels = Array.from(
      new Set(targetRoles.map((r) => r.broadcastDiscordChannelId).filter(Boolean) as string[])
    )
    const tgChats = Array.from(
      new Set(targetRoles.map((r) => r.broadcastTelegramChatId).filter(Boolean) as string[])
    )

    yield* Effect.all(
      [
        ...dcChannels.map((ch) =>
          discord.postChannelMessage(ch, text).pipe(
            Effect.catchAll((err) =>
              Effect.logWarning("Discord live reminder failed", {
                sessionId: session.id,
                channelId: ch,
                error: err.message
              })
            )
          )
        ),
        ...tgChats.map((ch) =>
          telegram.sendMessage(ch, text).pipe(
            Effect.catchAll((err) =>
              Effect.logWarning("Telegram live reminder failed", {
                sessionId: session.id,
                chatId: ch,
                error: err.message
              })
            )
          )
        )
      ],
      { concurrency: 4 }
    )

    yield* dbService.query(
      (db) =>
        db
          .update(liveSessions)
          .set(
            stage === "live_now"
              ? { reminderStartSentAt: new Date() }
              : { reminder1hSentAt: new Date() }
          )
          .where(eq(liveSessions.id, session.id)),
      "markLiveReminded"
    )
  }).pipe(Effect.withSpan("worker.remindLive"))
}

function handleNotifyReview(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService
    const userId = String(payload.userId ?? "")
    const symbol = String(payload.symbol ?? "")
    const mentorName = String(payload.mentorName ?? "Mentor")
    const score = Number(payload.disciplineScore ?? 0)
    const journalId = String(payload.journalId ?? "")

    const [user] = yield* dbService.query(
      (db) => db.select().from(users).where(eq(users.id, userId)),
      "workerGetReviewUser"
    )
    if (!user) return

    const text = `ΦARK Mentor Review · ${symbol}\nMentor: ${mentorName} · Skor Disiplin: ${score}/5\n${config.webUrl}/app/journal/${journalId}`

    yield* Effect.all(
      [
        user.discordUserId
          ? discord.sendDm(user.id, user.discordUserId, text).pipe(
              Effect.tap(() =>
                recordLog({
                  userId: user.id,
                  platform: "discord",
                  action: "dm_notify",
                  status: "synced",
                  message: `Notified ${user.name} about mentor review on ${symbol}`
                })
              ),
              Effect.catchAll(() => Effect.void)
            )
          : Effect.void,
        user.telegramUserId
          ? telegram.sendMessage(user.telegramUserId, text, user.id).pipe(
              Effect.tap(() =>
                recordLog({
                  userId: user.id,
                  platform: "telegram",
                  action: "dm_notify",
                  status: "synced",
                  message: `Sent Telegram review notification to ${user.name} (${symbol})`
                })
              ),
              Effect.catchAll(() => Effect.void)
            )
          : Effect.void
      ],
      { concurrency: "unbounded" }
    )
  }).pipe(Effect.withSpan("worker.notifyReview"))
}

function handleNotifyMilestone(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService
    const userId = String(payload.userId ?? "")
    const rankRoman = payload.rankRoman ? String(payload.rankRoman) : null
    const rankName = payload.rankName ? String(payload.rankName) : null
    const phiPoints = Number(payload.phiPoints ?? 0)
    const newBadges = Array.isArray(payload.newBadges) ? (payload.newBadges as string[]) : []

    if (!userId || (!rankName && newBadges.length === 0)) return

    const [user] = yield* dbService.query(
      (db) => db.select().from(users).where(eq(users.id, userId)),
      "workerGetMilestoneUser"
    )
    if (!user) return

    const lines: string[] = ["ΦARK Discipline Milestone"]
    if (rankName && rankRoman) {
      lines.push(`Rank Up: ${rankRoman} · ${rankName} (${phiPoints} ΦP)`)
    }
    if (newBadges.length > 0) {
      lines.push(`Medali: ${newBadges.join(", ")}`)
    }
    lines.push(`${config.webUrl}/app/profile`)
    const text = lines.join("\n")

    yield* Effect.all(
      [
        user.discordUserId
          ? discord.sendDm(user.id, user.discordUserId, text).pipe(
              Effect.tap(() =>
                recordLog({
                  userId: user.id,
                  platform: "discord",
                  action: "dm_notify",
                  status: "synced",
                  message: `Sent Discord milestone notification to ${user.name}`
                })
              ),
              Effect.catchAll(() => Effect.void)
            )
          : Effect.void,
        user.telegramUserId
          ? telegram.sendMessage(user.telegramUserId, text, user.id).pipe(
              Effect.tap(() =>
                recordLog({
                  userId: user.id,
                  platform: "telegram",
                  action: "dm_notify",
                  status: "synced",
                  message: `Sent Telegram milestone notification to ${user.name}`
                })
              ),
              Effect.catchAll(() => Effect.void)
            )
          : Effect.void
      ],
      { concurrency: "unbounded" }
    )
  }).pipe(Effect.withSpan("worker.notifyMilestone"))
}

export function handleRemindPersonal(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService
    const userId = String(payload.userId ?? "")
    const title = String(payload.title ?? "ΦARK Reminder")
    const body = String(payload.body ?? "")
    const sendDiscord = payload.sendDiscord !== false
    const sendTelegram = payload.sendTelegram !== false

    const [user] = yield* dbService.query(
      (db) => db.select().from(users).where(eq(users.id, userId)),
      "workerGetUserPersonalReminder"
    )
    if (!user) return

    const messageText = `ΦARK · ${title}\n\n${body}`

    yield* Effect.all(
      [
        sendDiscord && user.discordUserId
          ? discord.sendDm(user.id, user.discordUserId, messageText).pipe(
              Effect.tap(() =>
                recordLog({
                  userId: user.id,
                  platform: "discord",
                  action: "dm_notify",
                  status: "synced",
                  message: `Sent Discord personal reminder (${title}) to ${user.name}`
                })
              ),
              Effect.catchAll((err) =>
                recordLog({
                  userId: user.id,
                  platform: "discord",
                  action: "dm_notify",
                  status: "failed",
                  message: `Discord personal reminder (${title}) failed for ${user.name}`,
                  errorDetail: err instanceof Error ? err.message : String(err)
                }).pipe(Effect.catchAll(() => Effect.void))
              )
            )
          : Effect.void,
        sendTelegram && user.telegramUserId
          ? telegram.sendMessage(user.telegramUserId, messageText, user.id).pipe(
              Effect.tap(() =>
                recordLog({
                  userId: user.id,
                  platform: "telegram",
                  action: "dm_notify",
                  status: "synced",
                  message: `Sent Telegram personal reminder (${title}) to ${user.name}`
                })
              ),
              Effect.catchAll((err) =>
                recordLog({
                  userId: user.id,
                  platform: "telegram",
                  action: "dm_notify",
                  status: "failed",
                  message: `Telegram personal reminder (${title}) failed for ${user.name}`,
                  errorDetail: err instanceof Error ? err.message : String(err)
                }).pipe(Effect.catchAll(() => Effect.void))
              )
            )
          : Effect.void
      ],
      { concurrency: "unbounded" }
    )
  }).pipe(Effect.withSpan("worker.remindPersonal"))
}

function processJob(job: typeof botJobs.$inferSelect) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [claimed] = yield* dbService.query(
      (db) =>
        db
          .update(botJobs)
          .set({ status: "processing", attempts: job.attempts + 1, updatedAt: new Date() })
          .where(and(eq(botJobs.id, job.id), eq(botJobs.status, "pending")))
          .returning({ id: botJobs.id }),
      "lockBotJob"
    )
    if (!claimed) return

    const runner =
      job.type === "sync_user_roles"
        ? handleSyncUserRoles(job.payload)
        : job.type === "broadcast_resource"
          ? handleBroadcastResource(job.payload)
          : job.type === "remind_live"
            ? handleRemindLive(job.payload)
            : job.type === "notify_milestone"
              ? handleNotifyMilestone(job.payload)
              : job.type === "notify_review"
                ? handleNotifyReview(job.payload)
                : job.type === "remind_personal"
                  ? handleRemindPersonal(job.payload)
                  : Effect.logWarning("Unknown bot job type", { jobId: job.id, type: job.type })

    yield* runner.pipe(
      Effect.tap(() =>
        dbService.query(
          (db) =>
            db
              .update(botJobs)
              .set({ status: "done", lastError: null, updatedAt: new Date() })
              .where(eq(botJobs.id, job.id)),
          "completeBotJob"
        )
      ),
      Effect.catchAll((err) =>
        Effect.logWarning("Bot job failed", {
          jobId: job.id,
          type: job.type,
          error: err instanceof Error ? err.message : String(err)
        }).pipe(
          Effect.zipRight(
            dbService.query(
              (db) =>
                db
                  .update(botJobs)
                  .set({
                    status: job.attempts + 1 >= job.maxAttempts ? "failed" : "pending",
                    runAt: new Date(Date.now() + 30_000),
                    lastError: err instanceof Error ? err.message : String(err),
                    updatedAt: new Date()
                  })
                  .where(eq(botJobs.id, job.id)),
              "failBotJob"
            )
          )
        )
      )
    )
  }).pipe(Effect.withSpan(`worker.job.${job.type}`))
}

const pollOnce = Effect.gen(function* () {
  const dbService = yield* DbService
  const config = yield* BotConfigService
  const dueJobs = yield* dbService.query(
    (db) =>
      db
        .select()
        .from(botJobs)
        .where(and(eq(botJobs.status, "pending"), lte(botJobs.runAt, new Date())))
        .orderBy(asc(botJobs.runAt))
        .limit(10),
    "pollBotJobs"
  )

  if (dueJobs.length === 0) return

  yield* Effect.forEach(dueJobs, processJob, {
    concurrency: config.jobConcurrency,
    discard: true
  })
}).pipe(Effect.withSpan("worker.pollOnce"))

export const botWorkerProgram = Effect.gen(function* () {
  const config = yield* BotConfigService
  yield* Effect.logInfo("Bot worker loop active", {
    pollIntervalSeconds: config.pollIntervalSeconds,
    jobConcurrency: config.jobConcurrency
  })
  yield* pollOnce.pipe(
    Effect.catchAll((err) => Effect.logError("Bot worker poll error", { message: err.message })),
    Effect.repeat(Schedule.spaced(Duration.seconds(config.pollIntervalSeconds)))
  )
})
