import { Duration, Effect, Option, Schedule } from "effect"
import { and, asc, eq, inArray, isNull, lt, lte, sql } from "drizzle-orm"
import {
  DbService,
  botJobs,
  chartQuestScenarios,
  liveSessions,
  resources,
  roleSyncLogs,
  roles,
  telegramSchedulerSettings,
  users
} from "@phark/db"
import { BotConfigService } from "./config"
import { DiscordBotService } from "./discord"
import { TelegramBotService } from "./telegram"
import { buildTelegramQuestButtons, formatTelegramDailyQuestHtml } from "./telegram/commands"

export const STALE_PROCESSING_TIMEOUT_MS = 5 * 60_000
export const REAP_STALE_INTERVAL_SECONDS = 300
export const DEFAULT_ROLE_SYNC_MAX_ATTEMPTS = 5

export interface StaleProcessingCandidate {
  readonly id: string
  readonly source: "bot_jobs" | "role_sync_logs"
  readonly status: string
  readonly attempts: number
  readonly maxAttempts?: number | null
  readonly updatedAt: Date
}

export interface StaleJobReapUpdate {
  readonly id: string
  readonly source: "bot_jobs" | "role_sync_logs"
  readonly nextStatus: "pending" | "failed"
  readonly nextAttempts: number
  readonly reason: string
}

export interface StaleJobReapPlan {
  readonly updates: ReadonlyArray<StaleJobReapUpdate>
  readonly requeuedCount: number
  readonly failedCount: number
  readonly skippedCount: number
}

export function reapStaleProcessingJobs(
  jobs: ReadonlyArray<StaleProcessingCandidate>,
  nowMs: number = Date.now(),
  staleTimeoutMs: number = STALE_PROCESSING_TIMEOUT_MS
): StaleJobReapPlan {
  const safeTimeoutMs = Number.isFinite(staleTimeoutMs) && staleTimeoutMs > 0 ? staleTimeoutMs : STALE_PROCESSING_TIMEOUT_MS
  const cutoffMs = nowMs - safeTimeoutMs
  const updates: StaleJobReapUpdate[] = []
  let requeuedCount = 0
  let failedCount = 0
  let skippedCount = 0

  for (const job of jobs) {
    const updatedMs = job.updatedAt instanceof Date ? job.updatedAt.getTime() : Number.NaN
    if (job.status !== "processing" || !Number.isFinite(updatedMs) || updatedMs >= cutoffMs) {
      skippedCount += 1
      continue
    }
    const nextAttempts = (Number.isFinite(job.attempts) && job.attempts >= 0 ? Math.floor(job.attempts) : 0) + 1
    const maxAttempts =
      typeof job.maxAttempts === "number" && Number.isFinite(job.maxAttempts) && job.maxAttempts > 0
        ? Math.floor(job.maxAttempts)
        : DEFAULT_ROLE_SYNC_MAX_ATTEMPTS
    const exceeded = nextAttempts >= maxAttempts
    if (exceeded) failedCount += 1
    else requeuedCount += 1
    updates.push({
      id: job.id,
      source: job.source,
      nextStatus: exceeded ? "failed" : "pending",
      nextAttempts,
      reason: exceeded
        ? "Reaped stale processing job: max attempts exceeded"
        : "Reaped stale processing job back to pending after 5m timeout"
    })
  }
  return { updates, requeuedCount, failedCount, skippedCount }
}

type SyncLogAction = "assign_role" | "revoke_role" | "invite_group" | "kick_group" | "broadcast" | "dm_notify"

interface SyncLogInput {
  userId?: string | null
  roleId?: string | null
  platform: "discord" | "telegram"
  action: SyncLogAction
  status: "synced" | "failed"
  targetId?: string | null
  message: string
  errorDetail?: string | null
}

function recordLog(entry: SyncLogInput) {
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

function withSyncLog<A, E extends { readonly message: string }, R>(
  effect: Effect.Effect<A, E, R>,
  base: Omit<SyncLogInput, "status" | "message" | "errorDetail">,
  okMessage: string,
  failMessage: string,
  opts?: { readonly rethrow?: boolean; readonly swallowLogError?: boolean }
) {
  return effect.pipe(
    Effect.tap(() => recordLog({ ...base, status: "synced", message: okMessage })),
    Effect.catchAll((err) => {
      const logEff = recordLog({ ...base, status: "failed", message: failMessage, errorDetail: err.message })
      if (opts?.rethrow) return logEff.pipe(Effect.zipRight(Effect.fail(err)))
      return opts?.swallowLogError ? logEff.pipe(Effect.catchAll(() => Effect.void)) : logEff
    })
  )
}

function loadTargetRoles(allowedRoleIds: string[], filteredLabel: string, allLabel: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    return allowedRoleIds.length > 0
      ? yield* dbService.query((db) => db.select().from(roles).where(inArray(roles.id, allowedRoleIds)), filteredLabel)
      : yield* dbService.query((db) => db.select().from(roles), allLabel)
  })
}

function collectBroadcastTargets(targetRoles: ReadonlyArray<typeof roles.$inferSelect>) {
  return {
    dcChannels: Array.from(new Set(targetRoles.map((r) => r.broadcastDiscordChannelId).filter(Boolean) as string[])),
    tgChats: Array.from(new Set(targetRoles.map((r) => r.broadcastTelegramChatId).filter(Boolean) as string[]))
  }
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
      yield* withSyncLog(
        discord.syncMemberRoles(user.id, user.discordUserId, discordToAdd, discordToRemove),
        { userId: user.id, platform: "discord", action: "assign_role" },
        `Synced Discord roles (+${discordToAdd.length} / -${discordToRemove.length}) for ${user.name}`,
        `Discord role sync failed for ${user.name}`,
        { rethrow: true }
      )
    }

    if (user.telegramUserId) {
      const chatsToInvite = Array.from(nextTelegramChats.entries())
      const chatsToKick = Array.from(prevTelegramChats).filter((id) => !nextTelegramChats.has(id))

      yield* Effect.all(
        [
          ...chatsToInvite.map(([chatId, roleName]) =>
            withSyncLog(
              telegram.createSingleUseInviteAndDm(user.id, user.telegramUserId!, chatId, roleName),
              { userId: user.id, platform: "telegram", action: "invite_group", targetId: chatId },
              `Sent single-use Telegram invite (${roleName}) to ${user.name}`,
              `Telegram invite failed for ${user.name}`
            )
          ),
          ...chatsToKick.map((chatId) =>
            withSyncLog(
              telegram.kickFromGroup(user.id, user.telegramUserId!, chatId),
              { userId: user.id, platform: "telegram", action: "kick_group", targetId: chatId },
              `Removed ${user.name} from revoked Telegram group ${chatId}`,
              `Telegram kick failed for ${user.name}`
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
    const [item] = yield* dbService.query((db) => db.select().from(resources).where(eq(resources.id, resourceId)), "workerGetResource")
    if (!item) return

    const targetRoles = yield* loadTargetRoles(item.allowedRoleIds, "workerResourceRoles", "workerAllRoles")
    const text = `ΦARK Library · ${item.type.toUpperCase()}\n${item.title} (${item.category})\n${config.webUrl}/app/library/${item.id}`
    const { dcChannels, tgChats } = collectBroadcastTargets(targetRoles)

    yield* Effect.all(
      [
        ...dcChannels.map((ch) =>
          withSyncLog(
            discord.postChannelMessage(ch, text),
            { platform: "discord", action: "broadcast", targetId: ch },
            `Broadcasted resource "${item.title}" to Discord`,
            `Broadcast resource "${item.title}" to Discord failed`,
            { swallowLogError: true }
          )
        ),
        ...tgChats.map((ch) =>
          withSyncLog(
            telegram.sendMessage(ch, text),
            { platform: "telegram", action: "broadcast", targetId: ch },
            `Broadcasted resource "${item.title}" to Telegram`,
            `Broadcast resource "${item.title}" to Telegram failed`,
            { swallowLogError: true }
          )
        )
      ],
      { concurrency: 4 }
    )

    yield* dbService.query((db) => db.update(resources).set({ announcedAt: new Date() }).where(eq(resources.id, item.id)), "markResourceAnnounced")
  }).pipe(Effect.withSpan("worker.broadcastResource"))
}

export function handleBroadcastDailyQuest(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService

    const scenarioId = String(payload.scenarioId ?? "").trim()
    const payloadSlug = String(payload.slug ?? "").trim()
    const payloadTitle = String(payload.title ?? "").trim()
    const payloadQuestNumber =
      typeof payload.questNumber === "number" && Number.isFinite(payload.questNumber)
        ? Math.floor(payload.questNumber)
        : null

    const [scenarioRows, allRoles, schedulerRows, liveBotUsername] = yield* Effect.all(
      [
        scenarioId
          ? dbService.query(
              (db) =>
                db
                  .select({
                    id: chartQuestScenarios.id,
                    slug: chartQuestScenarios.slug,
                    questNumber: chartQuestScenarios.questNumber,
                    title: chartQuestScenarios.title,
                    difficulty: chartQuestScenarios.difficulty,
                    sessionLabel: sql<string | null>`${chartQuestScenarios.blindPayload}->>'sessionLabel'`
                  })
                  .from(chartQuestScenarios)
                  .where(eq(chartQuestScenarios.id, scenarioId))
                  .limit(1),
              "workerGetDailyQuestScenario"
            )
          : Effect.succeed([]),
        dbService.query((db) => db.select().from(roles), "workerDailyQuestRoles"),
        dbService.query(
          (db) =>
            db
              .select({
                targetChatId: telegramSchedulerSettings.targetChatId,
                targetThreadId: telegramSchedulerSettings.targetThreadId
              })
              .from(telegramSchedulerSettings)
              .where(eq(telegramSchedulerSettings.id, "default"))
              .limit(1),
          "workerDailyQuestSchedulerSettings"
        ),
        telegram.getBotUsername().pipe(Effect.catchAll(() => Effect.succeed(null)))
      ],
      { concurrency: "unbounded" }
    )

    const scenario = scenarioRows[0]
    const slug = (scenario?.slug ?? payloadSlug).trim()
    const title = (scenario?.title ?? payloadTitle).trim()
    const questNumber = scenario?.questNumber ?? payloadQuestNumber
    const difficulty = scenario?.difficulty ?? null
    const sessionLabel = scenario?.sessionLabel ?? null

    if (!slug || !title) return

    const { dcChannels, tgChats } = collectBroadcastTargets(allRoles)
    const schedulerTarget = schedulerRows[0]
    const trimmedTargetChatId = schedulerTarget?.targetChatId?.trim() ?? ""
    const tgTargets: Array<{ readonly chatId: string; readonly threadId?: number }> =
      trimmedTargetChatId.length > 0
        ? [
            {
              chatId: trimmedTargetChatId,
              threadId: schedulerTarget?.targetThreadId ?? undefined
            }
          ]
        : tgChats.map((chatId) => ({ chatId }))

    const resolvedBotUsername =
      liveBotUsername ?? Option.getOrNull(config.telegramBotUsername) ?? ""
    const tmaShortName = Option.getOrNull(config.telegramTmaShortName)

    const telegramButtons = buildTelegramQuestButtons({
      isGroupChat: true,
      chatType: "supergroup",
      slug,
      webUrl: config.webUrl,
      botUsername: resolvedBotUsername,
      tmaShortName
    })
    const telegramHtml = formatTelegramDailyQuestHtml({
      questNumber,
      slug,
      title,
      difficulty,
      sessionLabel,
      webUrl: config.webUrl
    })

    const questLabel = questNumber ? `#${String(questNumber).padStart(3, "0")}` : slug

    yield* Effect.all(
      [
        ...dcChannels.map((ch) =>
          withSyncLog(
            discord.sendDailyQuestAnnouncement(ch, {
              questNumber,
              slug,
              title,
              difficulty,
              sessionLabel,
              webUrl: config.webUrl
            }),
            { platform: "discord", action: "broadcast", targetId: ch },
            `Broadcasted daily quest ${questLabel} ("${title}") to Discord`,
            `Broadcast daily quest ${questLabel} to Discord failed`,
            { swallowLogError: true }
          )
        ),
        ...tgTargets.map((target) =>
          withSyncLog(
            telegram.sendHtmlMessageWithButtons(
              target.chatId,
              telegramHtml,
              telegramButtons,
              target.threadId,
              "broadcast"
            ),
            { platform: "telegram", action: "broadcast", targetId: target.chatId },
            `Broadcasted daily quest ${questLabel} ("${title}") to Telegram`,
            `Broadcast daily quest ${questLabel} to Telegram failed`,
            { swallowLogError: true }
          )
        )
      ],
      { concurrency: 4 }
    )
  }).pipe(Effect.withSpan("worker.broadcastDailyQuest"))
}

function handleRemindLive(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService
    const sessionId = String(payload.sessionId ?? "")
    const stage = String(payload.stage ?? "1h_before")

    const [session] = yield* dbService.query((db) => db.select().from(liveSessions).where(eq(liveSessions.id, sessionId)), "workerGetSession")
    if (!session) return

    const targetRoles = yield* loadTargetRoles(session.allowedRoleIds, "workerLiveRoles", "workerAllLiveRoles")
    const prefix = stage === "live_now" ? "ΦARK LIVE NOW" : stage === "15m_before" ? "ΦARK Live · 15 Menit Lagi" : "ΦARK Live · 1 Jam Lagi"
    const text = `${prefix}: ${session.title}\nHost: ${session.mentorName}\nJoin: ${session.joinUrl}`
    const { dcChannels, tgChats } = collectBroadcastTargets(targetRoles)

    yield* Effect.all(
      [
        ...dcChannels.map((ch) =>
          discord
            .postChannelMessage(ch, text)
            .pipe(Effect.catchAll((err) => Effect.logWarning("Discord live reminder failed", { sessionId: session.id, channelId: ch, error: err.message })))
        ),
        ...tgChats.map((ch) =>
          telegram
            .sendMessage(ch, text)
            .pipe(Effect.catchAll((err) => Effect.logWarning("Telegram live reminder failed", { sessionId: session.id, chatId: ch, error: err.message })))
        )
      ],
      { concurrency: 4 }
    )

    yield* dbService.query(
      (db) => db.update(liveSessions).set(stage === "live_now" ? { reminderStartSentAt: new Date() } : { reminder1hSentAt: new Date() }).where(eq(liveSessions.id, session.id)),
      "markLiveReminded"
    )
  }).pipe(Effect.withSpan("worker.remindLive"))
}

function sendSilentDmBoth(
  user: { readonly id: string; readonly discordUserId: string | null; readonly telegramUserId: string | null },
  text: string,
  discordMsg: string,
  telegramMsg: string
) {
  return Effect.gen(function* () {
    const discord = yield* DiscordBotService
    const telegram = yield* TelegramBotService
    yield* Effect.all(
      [
        user.discordUserId
          ? discord.sendDm(user.id, user.discordUserId, text).pipe(
              Effect.tap(() =>
                recordLog({ userId: user.id, platform: "discord", action: "dm_notify", status: "synced", message: discordMsg })
              ),
              Effect.catchAll(() => Effect.void)
            )
          : Effect.void,
        user.telegramUserId
          ? telegram.sendMessage(user.telegramUserId, text, user.id).pipe(
              Effect.tap(() =>
                recordLog({ userId: user.id, platform: "telegram", action: "dm_notify", status: "synced", message: telegramMsg })
              ),
              Effect.catchAll(() => Effect.void)
            )
          : Effect.void
      ],
      { concurrency: "unbounded" }
    )
  })
}

function handleNotifyReview(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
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
    yield* sendSilentDmBoth(
      user,
      text,
      `Notified ${user.name} about mentor review on ${symbol}`,
      `Sent Telegram review notification to ${user.name} (${symbol})`
    )
  }).pipe(Effect.withSpan("worker.notifyReview"))
}

function handleNotifyMilestone(payload: Record<string, unknown>) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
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
    if (rankName && rankRoman) lines.push(`Rank Up: ${rankRoman} · ${rankName} (${phiPoints} ΦP)`)
    if (newBadges.length > 0) lines.push(`Medali: ${newBadges.join(", ")}`)
    lines.push(`${config.webUrl}/app/profile`)

    yield* sendSilentDmBoth(
      user,
      lines.join("\n"),
      `Sent Discord milestone notification to ${user.name}`,
      `Sent Telegram milestone notification to ${user.name}`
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
    const logPersonal = (platform: "discord" | "telegram", ok: boolean, err?: unknown) =>
      recordLog({
        userId: user.id,
        platform,
        action: "dm_notify",
        status: ok ? "synced" : "failed",
        message: ok
          ? `Sent ${platform === "discord" ? "Discord" : "Telegram"} personal reminder (${title}) to ${user.name}`
          : `${platform === "discord" ? "Discord" : "Telegram"} personal reminder (${title}) failed for ${user.name}`,
        ...(ok ? {} : { errorDetail: err instanceof Error ? err.message : String(err) })
      }).pipe(Effect.catchAll(() => Effect.void))

    yield* Effect.all(
      [
        sendDiscord && user.discordUserId
          ? discord
              .sendDm(user.id, user.discordUserId, messageText)
              .pipe(
                Effect.tap(() => logPersonal("discord", true)),
                Effect.catchAll((err) => logPersonal("discord", false, err))
              )
          : Effect.void,
        sendTelegram && user.telegramUserId
          ? telegram
              .sendMessage(user.telegramUserId, messageText, user.id)
              .pipe(
                Effect.tap(() => logPersonal("telegram", true)),
                Effect.catchAll((err) => logPersonal("telegram", false, err))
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
          : job.type === "broadcast_daily_quest"
            ? handleBroadcastDailyQuest(job.payload)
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
          (db) => db.update(botJobs).set({ status: "done", lastError: null, updatedAt: new Date() }).where(eq(botJobs.id, job.id)),
          "completeBotJob"
        )
      ),
      Effect.catchAll((err) => {
        const errorMsg = err instanceof Error ? err.message : String(err)
        return Effect.logWarning("Bot job failed", { jobId: job.id, type: job.type, error: errorMsg }).pipe(
          Effect.zipRight(
            dbService.query(
              (db) =>
                db
                  .update(botJobs)
                  .set({
                    status: job.attempts + 1 >= job.maxAttempts ? "failed" : "pending",
                    runAt: new Date(Date.now() + 30_000),
                    lastError: errorMsg,
                    updatedAt: new Date()
                  })
                  .where(eq(botJobs.id, job.id)),
              "failBotJob"
            )
          )
        )
      })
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
  yield* Effect.forEach(dueJobs, processJob, { concurrency: config.jobConcurrency, discard: true })
}).pipe(Effect.withSpan("worker.pollOnce"))

export function runStaleProcessingReaper(nowMs: number = Date.now()) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const cutoffDate = new Date(nowMs - STALE_PROCESSING_TIMEOUT_MS)
    const [staleBotRows, staleRoleLogRows] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select({ id: botJobs.id, status: botJobs.status, attempts: botJobs.attempts, maxAttempts: botJobs.maxAttempts, updatedAt: botJobs.updatedAt })
              .from(botJobs)
              .where(and(eq(botJobs.status, "processing"), lt(botJobs.updatedAt, cutoffDate))),
          "findStaleBotJobs"
        ),
        dbService.query(
          (db) =>
            db
              .select({ id: roleSyncLogs.id, status: roleSyncLogs.status, attempts: roleSyncLogs.attempts, createdAt: roleSyncLogs.createdAt })
              .from(roleSyncLogs)
              .where(and(sql`${roleSyncLogs.status} = 'processing'`, isNull(roleSyncLogs.completedAt), lt(roleSyncLogs.createdAt, cutoffDate))),
          "findStaleRoleSyncLogs"
        )
      ],
      { concurrency: "unbounded" }
    )

    const candidates: StaleProcessingCandidate[] = [
      ...staleBotRows.map((row) => ({ id: row.id, source: "bot_jobs" as const, status: row.status, attempts: row.attempts, maxAttempts: row.maxAttempts, updatedAt: row.updatedAt })),
      ...staleRoleLogRows.map((row) => ({ id: row.id, source: "role_sync_logs" as const, status: row.status, attempts: row.attempts, maxAttempts: DEFAULT_ROLE_SYNC_MAX_ATTEMPTS, updatedAt: row.createdAt }))
    ]
    const plan = reapStaleProcessingJobs(candidates, nowMs, STALE_PROCESSING_TIMEOUT_MS)
    if (plan.updates.length === 0) return plan

    const nowDate = new Date(nowMs)
    yield* Effect.forEach(
      plan.updates,
      (item) =>
        item.source === "bot_jobs"
          ? dbService.query(
              (db) =>
                db
                  .update(botJobs)
                  .set({ status: item.nextStatus, attempts: item.nextAttempts, runAt: nowDate, lastError: item.reason, updatedAt: nowDate })
                  .where(and(eq(botJobs.id, item.id), eq(botJobs.status, "processing"))),
              "reapStaleBotJob"
            )
          : dbService.query(
              (db) =>
                db
                  .update(roleSyncLogs)
                  .set({ status: item.nextStatus, attempts: item.nextAttempts, errorDetail: item.reason, completedAt: item.nextStatus === "failed" ? nowDate : null })
                  .where(and(eq(roleSyncLogs.id, item.id), sql`${roleSyncLogs.status} = 'processing'`)),
              "reapStaleRoleSyncLog"
            ),
      { concurrency: 4, discard: true }
    )
    yield* Effect.logWarning("Reaped stale processing jobs", { requeuedCount: plan.requeuedCount, failedCount: plan.failedCount })
    return plan
  }).pipe(Effect.withSpan("worker.reapStaleProcessingJobs"))
}

export const botWorkerProgram = Effect.gen(function* () {
  const config = yield* BotConfigService
  yield* Effect.logInfo("Bot worker loop active", {
    pollIntervalSeconds: config.pollIntervalSeconds,
    jobConcurrency: config.jobConcurrency,
    reapIntervalSeconds: REAP_STALE_INTERVAL_SECONDS
  })
  const reapSafe = Effect.suspend(() => runStaleProcessingReaper(Date.now())).pipe(
    Effect.catchAll((err) => Effect.logError("Bot stale job reaper error", { message: err.message }))
  )
  yield* reapSafe
  const pollLoop = pollOnce.pipe(
    Effect.catchAll((err) => Effect.logError("Bot worker poll error", { message: err.message })),
    Effect.repeat(Schedule.spaced(Duration.seconds(config.pollIntervalSeconds)))
  )
  const reapLoop = Effect.sleep(Duration.seconds(REAP_STALE_INTERVAL_SECONDS)).pipe(
    Effect.zipRight(reapSafe.pipe(Effect.repeat(Schedule.spaced(Duration.seconds(REAP_STALE_INTERVAL_SECONDS)))))
  )
  yield* Effect.all([pollLoop, reapLoop], { concurrency: "unbounded" })
})
