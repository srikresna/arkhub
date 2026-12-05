import { Duration, Effect, Schedule } from "effect"
import { and, eq, inArray, isNull, ne, or } from "drizzle-orm"
import {
  DbService,
  type PharkDatabase,
  telegramReminders,
  telegramSchedulerRuns,
  weeklyChallenges
} from "@phark/db"
import { fetchForexFactoryFeed, getCurrentPeriodKey } from "@phark/shared"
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
    "⚔️ <b>New Weekly Challenges Active!</b>",
    `📅 Minggu <code>${weekKey}</code>`,
    ""
  ]
  for (const ch of list) {
    lines.push(
      `• <b>${escapeHtml(ch.titleId)}</b> (+${ch.rewardPoints} ΦP)\n  <i>${escapeHtml(ch.descriptionId)}</i>`
    )
  }
  lines.push("", "Gunakan /challenge untuk join &amp; cek klasemen minggu ini!")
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
        "📝 <b>Community Reminder: Jangan lupa Trading Plan &amp; Jurnal hari ini!</b>\n\nSudah catat setup, eksekusi, atau After-Day Review hari ini?\nGunakan /plan, /journal, atau <code>#journal</code> untuk jaga disiplin bersama."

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
          "📝 <b>Reminder ΦARK: Jangan lupa Plan / Jurnal hari ini!</b>",
          "",
          streak > 0
            ? `🔥 Daily Discipline Streak kamu: <b>${streak} hari</b>. Jangan sampai putus!`
            : "Mulai Daily Discipline Streak kamu hari ini.",
          "",
          "Gunakan /plan, /journal, atau /review (No-Trade juga menjaga streak!)."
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
