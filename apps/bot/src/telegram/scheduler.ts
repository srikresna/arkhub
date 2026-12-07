import { Duration, Effect, Schedule } from "effect"
import { and, eq, gte, inArray, isNull, lte, ne, or } from "drizzle-orm"
import {
  DbService,
  type PharkDatabase,
  botJobs,
  liveSessions,
  roles,
  telegramReminders,
  telegramSchedulerRuns,
  tradingPlans,
  userGamificationProfiles,
  userNotifications,
  userRoles,
  users,
  weeklyChallenges
} from "@phark/db"
import {
  fetchForexFactoryFeed,
  getCurrentPeriodKey,
  getKillzoneSnapshot,
  resolveReminderPrefs,
  type NotificationCategory
} from "@phark/shared"
import { TelegramBotService } from "../telegram"
import { formatNewsAlertMessage, formatWeeklyReportMessage } from "./formatters"
import {
  ensureWeekChallengesSeededDb,
  getSchedulerSettings,
  getWeeklyCommunityReport,
  resolveBroadcastTargetChats,
  syncUserGamificationFromBot
} from "./services"
import { escapeHtml, getWibParts } from "./utils"

async function hasSchedulerRun(db: PharkDatabase, runKey: string): Promise<boolean> {
  const [row] = await db
    .select({ runKey: telegramSchedulerRuns.runKey })
    .from(telegramSchedulerRuns)
    .where(eq(telegramSchedulerRuns.runKey, runKey))
    .limit(1)
  return Boolean(row)
}

async function markSchedulerRun(
  db: PharkDatabase,
  runKey: string,
  jobType: string,
  meta?: Record<string, unknown>
): Promise<void> {
  await db
    .insert(telegramSchedulerRuns)
    .values({
      runKey,
      jobType,
      meta: meta ?? null
    })
    .onConflictDoNothing()
}

export async function buildChallengeAnnouncementHtml(db: PharkDatabase): Promise<string> {
  const weekKey = getCurrentPeriodKey("weekly")
  await ensureWeekChallengesSeededDb(db, weekKey)
  const list = await db
    .select()
    .from(weeklyChallenges)
    .where(eq(weeklyChallenges.weekKey, weekKey))

  const lines = [
    "⚔️ <b>ΦARK Weekly Challenges</b>",
    `📅 Minggu <code>${weekKey}</code>`,
    ""
  ]
  for (const ch of list) {
    lines.push(
      `• <b>${escapeHtml(ch.titleId)}</b> (+${ch.rewardPoints} ΦP)\n  <i>${escapeHtml(ch.descriptionId)}</i>`
    )
  }
  lines.push("", "Ketik /challenge untuk ikut dan pantau klasemen minggu ini.")
  return lines.join("\n")
}

export async function buildUpcomingNewsAlertPreview(
  currencies: string[],
  minutesBefore: number
): Promise<string> {
  const feed = await fetchForexFactoryFeed("this")
  const nowMs = Date.now()
  const currencySet = new Set(currencies.map((c) => c.toUpperCase()))
  const nextHigh = feed.events.find(
    (ev) =>
      ev.impact === "High" &&
      ev.timestampMs > nowMs &&
      (currencySet.size === 0 || currencySet.has(ev.country.toUpperCase()))
  )
  if (!nextHigh) {
    return "📭 Tidak ada berita High-Impact mendatang minggu ini sesuai filter currency scheduler."
  }
  const minsUntil = Math.max(1, Math.round((nextHigh.timestampMs - nowMs) / 60_000))
  return formatNewsAlertMessage(nextHigh, Math.min(minutesBefore, minsUntil))
}

export interface PendingPersonalReminder {
  userId: string
  runKey: string
  category: NotificationCategory
  title: string
  body: string
  actionPath: string
  sendDiscord: boolean
  sendTelegram: boolean
  saveInApp: boolean
}

export interface SubscribedReminderUser {
  userId: string
  reminderPreferences: Parameters<typeof resolveReminderPrefs>[0]
  discordUserId: string | null
  telegramUserId: string | null
  locale: string | null
}

export function collectPersonalReminderCandidates(input: {
  subscribedUsers: readonly SubscribedReminderUser[]
  soonKillzone: { id: string; title: string; wibRangeLabel: string; minutesUntilStart: number } | null
  soonRedNews: { title: string; country: string; timestampMs: number } | null
  upcomingSessions: readonly { id: string; title: string; startsAt: Date; allowedRoleIds: string[] }[]
  usersWithDailyPlan: ReadonlySet<string>
  roleIdsByUser: ReadonlyMap<string, ReadonlySet<string>>
  adminUserIds: ReadonlySet<string>
  todayDailyKey: string
  wibHour: number
  isWeekday: boolean
  nowMs: number
}): PendingPersonalReminder[] {
  const candidates: PendingPersonalReminder[] = []

  for (const sub of input.subscribedUsers) {
    const prefs = resolveReminderPrefs(sub.reminderPreferences)
    const sendDiscord = Boolean(sub.discordUserId && prefs.channels.discord)
    const sendTelegram = Boolean(sub.telegramUserId && prefs.channels.telegram)
    const saveInApp = Boolean(prefs.channels.inApp)
    if (!sendDiscord && !sendTelegram && !saveInApp) continue
    const isId = sub.locale !== "en"

    if (prefs.killzone30m && input.soonKillzone) {
      candidates.push({
        userId: sub.userId,
        runKey: `pkz:${sub.userId}:${input.todayDailyKey}:${input.soonKillzone.id}`,
        category: "killzone",
        title: isId
          ? `Killzone dalam ${input.soonKillzone.minutesUntilStart} menit`
          : `Killzone in ${input.soonKillzone.minutesUntilStart} min`,
        body: isId
          ? `${input.soonKillzone.title} (${input.soonKillzone.wibRangeLabel} WIB). Pastikan Daily Plan & level invalidasi sudah terkunci.`
          : `${input.soonKillzone.title} (${input.soonKillzone.wibRangeLabel} WIB). Ensure your Daily Plan and invalidation levels are set.`,
        actionPath: "/app/sessions",
        sendDiscord,
        sendTelegram,
        saveInApp
      })
    }

    if (prefs.redNews30m && input.soonRedNews) {
      const minsLeft = Math.max(1, Math.round((input.soonRedNews.timestampMs - input.nowMs) / 60_000))
      candidates.push({
        userId: sub.userId,
        runKey: `pnews:${sub.userId}:${input.soonRedNews.timestampMs}:${input.soonRedNews.country}`,
        category: "news",
        title: isId
          ? `Red Folder News (${input.soonRedNews.country}) dalam ${minsLeft} menit`
          : `Red Folder News (${input.soonRedNews.country}) in ${minsLeft} min`,
        body: isId
          ? `${input.soonRedNews.title} — jaga eksposur dan hindari entry impulsif menjelang rilis.`
          : `${input.soonRedNews.title} — manage exposure and avoid impulsive entries ahead of release.`,
        actionPath: "/app/sessions",
        sendDiscord,
        sendTelegram,
        saveInApp
      })
    }

    if (prefs.liveSession30m && input.upcomingSessions.length > 0) {
      const uRoles = input.roleIdsByUser.get(sub.userId) ?? new Set<string>()
      const isAdmin = input.adminUserIds.has(sub.userId)
      for (const sess of input.upcomingSessions) {
        const allowed =
          isAdmin ||
          sess.allowedRoleIds.length === 0 ||
          sess.allowedRoleIds.some((rid) => uRoles.has(rid))
        if (!allowed) continue
        const minsLeft = Math.max(1, Math.round((sess.startsAt.getTime() - input.nowMs) / 60_000))
        candidates.push({
          userId: sub.userId,
          runKey: `plive:${sub.userId}:${sess.id}`,
          category: "live_session",
          title: isId ? `Live Session dalam ${minsLeft} menit` : `Live Session in ${minsLeft} min`,
          body: isId
            ? `${sess.title} segera dimulai. Buka halaman Jadwal Live untuk bergabung.`
            : `${sess.title} starts soon. Open Live Schedule to join.`,
          actionPath: "/app/schedule",
          sendDiscord,
          sendTelegram,
          saveInApp
        })
      }
    }

    if (
      prefs.dailyPlanStreak &&
      input.isWeekday &&
      input.wibHour === prefs.dailyCheckInHourWib &&
      !input.usersWithDailyPlan.has(sub.userId)
    ) {
      candidates.push({
        userId: sub.userId,
        runKey: `pplan:${sub.userId}:${input.todayDailyKey}`,
        category: "daily_plan",
        title: isId ? "Daily Plan hari ini belum dibuat" : "Today's Daily Plan is missing",
        body: isId
          ? "Buat Daily Plan sebelum sesi utama atau tandai No-Trade Discipline Day agar Daily Discipline Streak tetap aman."
          : "Create your Daily Plan before the session or log a No-Trade Discipline Day to keep your streak alive.",
        actionPath: "/app/plans",
        sendDiscord,
        sendTelegram,
        saveInApp
      })
    }
  }

  return candidates
}

const schedulerTick = Effect.gen(function* () {
  const dbService = yield* DbService
  const telegram = yield* TelegramBotService
  const db = dbService.db

  const now = new Date()
  const wib = getWibParts(now)
  const settings = yield* Effect.promise(() => getSchedulerSettings(db))
  const weeklyReportDue =
    settings.weeklyReportEnabled &&
    wib.weekdayIndex === settings.weeklyReportDay &&
    wib.hour === settings.weeklyReportHourWib
  const challengeAnnounceDue =
    settings.challengeAnnounceEnabled &&
    wib.weekdayIndex === 1 &&
    wib.hour === settings.challengeAnnounceHourWib
  const needsBroadcastTargets =
    weeklyReportDue || challengeAnnounceDue || settings.newsAlertEnabled
  const targets = needsBroadcastTargets
    ? yield* Effect.promise(() => resolveBroadcastTargetChats(db, settings))
    : []

  if (settings.dailyReminderEnabled) {
    const dueReminders = yield* Effect.promise(() =>
      db
        .select()
        .from(telegramReminders)
        .where(
          and(
            eq(telegramReminders.enabled, true),
            eq(telegramReminders.hourWib, wib.hour),
            or(
              isNull(telegramReminders.lastSentDayKey),
              ne(telegramReminders.lastSentDayKey, wib.dayKey)
            )
          )
        )
    )

    const skippedActiveIds: string[] = []
    for (const rem of dueReminders) {
      let text =
        "📝 <b>ΦARK Daily Check-In</b>\n\nKunci bias lewat /plan, catat eksekusi via /journal atau <code>#journal</code>, dan tutup hari dengan /review."

      if (!rem.isCommunity && rem.userId) {
        const gam = yield* Effect.promise(() => syncUserGamificationFromBot(db, rem.userId!)).pipe(
          Effect.catchAll(() => Effect.succeed(null))
        )
        const streak = gam?.summary.dailyStreak.current ?? 0
        const activeToday = gam?.summary.dailyStreak.activeToday ?? false
        if (activeToday) {
          skippedActiveIds.push(rem.id)
          continue
        }
        text = [
          "📝 <b>ΦARK Daily Check-In</b>",
          "",
          streak > 0
            ? `🔥 Daily Discipline Streak kamu: <b>${streak} hari</b>. Jaga ritme hari ini.`
            : "Mulai Daily Discipline Streak kamu hari ini.",
          "",
          "Gunakan /plan, /journal, atau /review (No-Trade tetap menjaga streak)."
        ].join("\n")
      }

      const sent = yield* telegram
        .sendHtmlMessage(rem.chatId, text, rem.threadId ?? undefined)
        .pipe(
          Effect.as(true),
          Effect.catchAll(() => Effect.succeed(false))
        )
      if (sent) {
        yield* Effect.promise(() =>
          db
            .update(telegramReminders)
            .set({ lastSentDayKey: wib.dayKey, updatedAt: new Date() })
            .where(eq(telegramReminders.id, rem.id))
        )
      }
    }

    if (skippedActiveIds.length > 0) {
      yield* Effect.promise(() =>
        db
          .update(telegramReminders)
          .set({ lastSentDayKey: wib.dayKey, updatedAt: new Date() })
          .where(inArray(telegramReminders.id, skippedActiveIds))
      )
    }
  }

  if (weeklyReportDue && targets.length > 0) {
    const weekKey = getCurrentPeriodKey("weekly", now)
    const runKey = `weekly_report:${weekKey}`
    const alreadySent = yield* Effect.promise(() => hasSchedulerRun(db, runKey))
    if (!alreadySent) {
      const report = yield* Effect.promise(() => getWeeklyCommunityReport(db, now))
      const html = formatWeeklyReportMessage(report)
      let delivered = 0
      for (const target of targets) {
        const ok = yield* telegram
          .sendHtmlMessage(target.chatId, html, target.threadId)
          .pipe(
            Effect.as(true),
            Effect.catchAll(() => Effect.succeed(false))
          )
        if (ok) delivered += 1
      }
      if (delivered > 0) {
        yield* Effect.promise(() =>
          markSchedulerRun(db, runKey, "weekly_report", { delivered })
        )
      }
    }
  }

  if (challengeAnnounceDue && targets.length > 0) {
    const weekKey = getCurrentPeriodKey("weekly", now)
    const runKey = `challenge_announce:${weekKey}`
    const alreadySent = yield* Effect.promise(() => hasSchedulerRun(db, runKey))
    if (!alreadySent) {
      const html = yield* Effect.promise(() => buildChallengeAnnouncementHtml(db))
      let delivered = 0
      for (const target of targets) {
        const ok = yield* telegram
          .sendHtmlMessage(target.chatId, html, target.threadId)
          .pipe(
            Effect.as(true),
            Effect.catchAll(() => Effect.succeed(false))
          )
        if (ok) delivered += 1
      }
      if (delivered > 0) {
        yield* Effect.promise(() =>
          markSchedulerRun(db, runKey, "challenge_announce", { delivered, weekKey })
        )
      }
    }
  }

  if (settings.newsAlertEnabled && targets.length > 0) {
    const feed = yield* Effect.promise(() => fetchForexFactoryFeed("this")).pipe(
      Effect.catchAll(() => Effect.succeed({ events: [], cachedAt: now.toISOString(), stale: true }))
    )
    const nowMs = now.getTime()
    const leadMs = Math.max(5, settings.newsAlertMinutesBefore) * 60_000
    const currencySet = new Set(settings.newsAlertCurrencies.map((c) => c.toUpperCase()))

    const candidates = feed.events
      .filter((ev) => {
        if (ev.impact !== "High") return false
        if (currencySet.size > 0 && !currencySet.has(ev.country.toUpperCase())) return false
        const diffMs = ev.timestampMs - nowMs
        return diffMs > 0 && diffMs <= leadMs
      })
      .map((ev) => ({
        ev,
        diffMs: ev.timestampMs - nowMs,
        runKey: `news_alert:${ev.timestampMs}:${ev.country}:${ev.title.slice(0, 40)}`
      }))

    const sentRunKeys =
      candidates.length > 0
        ? new Set(
            (
              yield* Effect.promise(() =>
                db
                  .select({ runKey: telegramSchedulerRuns.runKey })
                  .from(telegramSchedulerRuns)
                  .where(
                    inArray(
                      telegramSchedulerRuns.runKey,
                      candidates.map((c) => c.runKey)
                    )
                  )
              )
            ).map((r) => r.runKey)
          )
        : new Set<string>()

    for (const { ev, diffMs, runKey } of candidates) {
      if (sentRunKeys.has(runKey)) continue

      const minsLeft = Math.max(1, Math.round(diffMs / 60_000))
      const html = formatNewsAlertMessage(ev, minsLeft)
      let delivered = 0
      for (const target of targets) {
        const ok = yield* telegram
          .sendHtmlMessage(target.chatId, html, target.threadId)
          .pipe(
            Effect.as(true),
            Effect.catchAll(() => Effect.succeed(false))
          )
        if (ok) delivered += 1
      }
      if (delivered > 0) {
        sentRunKeys.add(runKey)
        yield* Effect.promise(() =>
          markSchedulerRun(db, runKey, "news_alert", {
            title: ev.title,
            country: ev.country,
            delivered
          })
        )
      }
    }
  }

  const subscribedUsers = yield* dbService
    .query(
      (dbConn) =>
        dbConn
          .select({
            userId: userGamificationProfiles.userId,
            reminderPreferences: userGamificationProfiles.reminderPreferences,
            discordUserId: users.discordUserId,
            telegramUserId: users.telegramUserId,
            locale: users.locale
          })
          .from(userGamificationProfiles)
          .innerJoin(users, eq(userGamificationProfiles.userId, users.id))
          .limit(500),
      "schedulerLoadSubscribedUsers"
    )
    .pipe(Effect.catchAll(() => Effect.succeed([])))

  if (subscribedUsers.length > 0) {
    const kzSnap = getKillzoneSnapshot(now)
    const soonKillzone =
      !kzSnap.isWeekendClosed &&
      kzSnap.nextMacroOrSb &&
      kzSnap.nextMacroOrSb.minutesUntilStart > 0 &&
      kzSnap.nextMacroOrSb.minutesUntilStart <= 30
        ? kzSnap.nextMacroOrSb
        : null

    const todayDailyKey = getCurrentPeriodKey("daily", now)
    const nowMs = now.getTime()
    const in35Min = new Date(nowMs + 35 * 60_000)
    const subscribedIds = subscribedUsers.map((s) => s.userId)

    const [todayPlanRows, upcomingSessions, userRoleRows, newsFeed] = yield* Effect.all(
      [
        dbService
          .query(
            (dbConn) =>
              dbConn
                .select({ userId: tradingPlans.userId })
                .from(tradingPlans)
                .where(
                  and(
                    eq(tradingPlans.periodType, "daily"),
                    eq(tradingPlans.periodKey, todayDailyKey),
                    inArray(tradingPlans.userId, subscribedIds)
                  )
                ),
            "schedulerTodayPlans"
          )
          .pipe(Effect.catchAll(() => Effect.succeed([]))),
        dbService
          .query(
            (dbConn) =>
              dbConn
                .select({
                  id: liveSessions.id,
                  title: liveSessions.title,
                  startsAt: liveSessions.startsAt,
                  allowedRoleIds: liveSessions.allowedRoleIds
                })
                .from(liveSessions)
                .where(and(gte(liveSessions.startsAt, now), lte(liveSessions.startsAt, in35Min)))
                .limit(20),
            "schedulerUpcomingSessions"
          )
          .pipe(Effect.catchAll(() => Effect.succeed([]))),
        dbService
          .query(
            (dbConn) =>
              dbConn
                .select({
                  userId: userRoles.userId,
                  roleId: userRoles.roleId,
                  isAdmin: roles.isAdmin
                })
                .from(userRoles)
                .innerJoin(roles, eq(userRoles.roleId, roles.id))
                .where(inArray(userRoles.userId, subscribedIds)),
            "schedulerUserRoles"
          )
          .pipe(Effect.catchAll(() => Effect.succeed([]))),
        Effect.tryPromise(() => fetchForexFactoryFeed("this")).pipe(
          Effect.catchAll(() =>
            Effect.succeed({ events: [], cachedAt: now.toISOString(), stale: true })
          )
        )
      ],
      { concurrency: "unbounded" }
    )

    const usersWithDailyPlan = new Set(todayPlanRows.map((r) => r.userId))
    const roleIdsByUser = new Map<string, Set<string>>()
    const adminUserIds = new Set<string>()
    for (const row of userRoleRows) {
      const set = roleIdsByUser.get(row.userId) ?? new Set<string>()
      set.add(row.roleId)
      roleIdsByUser.set(row.userId, set)
      if (row.isAdmin) adminUserIds.add(row.userId)
    }

    const soonRedNews = newsFeed.events.find(
      (ev) => ev.impact === "High" && ev.timestampMs > nowMs && ev.timestampMs <= nowMs + 35 * 60_000
    )

    const isWeekday = wib.weekdayIndex >= 1 && wib.weekdayIndex <= 5
    const candidates = collectPersonalReminderCandidates({
      subscribedUsers,
      soonKillzone,
      soonRedNews: soonRedNews ?? null,
      upcomingSessions,
      usersWithDailyPlan,
      roleIdsByUser,
      adminUserIds,
      todayDailyKey,
      wibHour: wib.hour,
      isWeekday,
      nowMs
    })

    if (candidates.length > 0) {
      const existingKeys = new Set(
        (
          yield* dbService
            .query(
              (dbConn) =>
                dbConn
                  .select({ runKey: telegramSchedulerRuns.runKey })
                  .from(telegramSchedulerRuns)
                  .where(
                    inArray(
                      telegramSchedulerRuns.runKey,
                      candidates.map((c) => c.runKey)
                    )
                  ),
              "schedulerCheckPersonalRunKeys"
            )
            .pipe(Effect.catchAll(() => Effect.succeed([])))
        ).map((r) => r.runKey)
      )

      const fresh = candidates.filter((c) => !existingKeys.has(c.runKey))
      if (fresh.length > 0) {
        const claimedRows = yield* dbService
          .query(
            (dbConn) =>
              dbConn
                .insert(telegramSchedulerRuns)
                .values(
                  fresh.map((c) => ({
                    runKey: c.runKey,
                    jobType: `personal_${c.category}`,
                    meta: { userId: c.userId }
                  }))
                )
                .onConflictDoNothing()
                .returning({ runKey: telegramSchedulerRuns.runKey }),
            "schedulerClaimPersonalRunKeys"
          )
          .pipe(Effect.catchAll(() => Effect.succeed([])))

        const claimedSet = new Set(claimedRows.map((r) => r.runKey))
        const claimedItems = fresh.filter((c) => claimedSet.has(c.runKey))

        const inAppValues = claimedItems
          .filter((c) => c.saveInApp)
          .map((c) => ({
            id: crypto.randomUUID(),
            userId: c.userId,
            category: c.category,
            title: c.title,
            body: c.body,
            actionPath: c.actionPath,
            dedupeKey: c.runKey
          }))

        const dmJobValues = claimedItems
          .filter((c) => c.sendDiscord || c.sendTelegram)
          .map((c) => ({
            id: crypto.randomUUID(),
            type: "remind_personal" as const,
            payload: {
              userId: c.userId,
              title: c.title,
              body: c.body,
              sendDiscord: c.sendDiscord,
              sendTelegram: c.sendTelegram
            }
          }))

        yield* Effect.all(
          [
            inAppValues.length > 0
              ? dbService
                  .query(
                    (dbConn) =>
                      dbConn.insert(userNotifications).values(inAppValues).onConflictDoNothing(),
                    "schedulerBulkInsertNotifications"
                  )
                  .pipe(Effect.catchAll(() => Effect.void))
              : Effect.void,
            dmJobValues.length > 0
              ? dbService
                  .query(
                    (dbConn) => dbConn.insert(botJobs).values(dmJobValues),
                    "schedulerBulkInsertPersonalBotJobs"
                  )
                  .pipe(Effect.catchAll(() => Effect.void))
              : Effect.void
          ],
          { concurrency: "unbounded" }
        )
      }
    }
  }
}).pipe(Effect.withSpan("scheduler.tick"))

export const botSchedulerProgram = Effect.gen(function* () {
  yield* Effect.logInfo("ΦARK Telegram Auto-Scheduler active (60s tick, WIB)")
  yield* schedulerTick.pipe(
    Effect.catchAllCause((cause) =>
      Effect.logWarning("Telegram scheduler tick error", {
        error: String(cause)
      })
    ),
    Effect.repeat(Schedule.spaced(Duration.seconds(60)))
  )
})
