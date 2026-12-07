import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, gte, isNull, lte } from "drizzle-orm"
import {
  DbService,
  liveSessions,
  tradingPlans,
  userGamificationProfiles,
  userNotifications
} from "@phark/db"
import {
  ReminderPreferencesSchema,
  fetchForexFactoryFeed,
  getCurrentPeriodKey,
  getKillzoneSnapshot,
  resolveReminderPrefs,
  type NotificationCategory
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { decodeBody, runEffect } from "../runtime"

const notifIdParamSchema = t.Object({
  id: t.String({ minLength: 1, maxLength: 128 })
})

const NEWS_WAIT_TIMEOUT_MS = 1_500

const WIB_WEEKDAY_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Jakarta",
  weekday: "short"
})

function isWibWeekday(date: Date): boolean {
  const wd = WIB_WEEKDAY_FMT.format(date)
  return wd !== "Sat" && wd !== "Sun"
}

interface NotificationItemDto {
  id: string
  category: NotificationCategory
  title: string
  body: string
  actionPath: string | null
  readAt: string | null
  createdAt: string
  ephemeral: boolean
}

export const notificationRoutes = new Elysia({
  name: "phark.routes.notifications",
  prefix: "/api/notifications"
})
  .get("/", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const isId = ctx.user.locale !== "en"
        const dbService = yield* DbService
        const now = new Date()
        const nowMs = now.getTime()
        const in35Min = new Date(nowMs + 35 * 60_000)
        const todayKey = getCurrentPeriodKey("daily", now)

        const [profileRows, storedRows, upcomingSessions, todayPlans] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .select({
                    reminderPreferences: userGamificationProfiles.reminderPreferences
                  })
                  .from(userGamificationProfiles)
                  .where(eq(userGamificationProfiles.userId, ctx.user.id))
                  .limit(1),
              "notifGetPrefs"
            ),
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(userNotifications)
                  .where(eq(userNotifications.userId, ctx.user.id))
                  .orderBy(desc(userNotifications.createdAt))
                  .limit(30),
              "notifListStored"
            ),
            dbService.query(
              (db) =>
                db
                  .select({
                    id: liveSessions.id,
                    title: liveSessions.title,
                    startsAt: liveSessions.startsAt,
                    allowedRoleIds: liveSessions.allowedRoleIds
                  })
                  .from(liveSessions)
                  .where(and(gte(liveSessions.startsAt, now), lte(liveSessions.startsAt, in35Min)))
                  .limit(20),
              "notifUpcomingSessions"
            ),
            dbService.query(
              (db) =>
                db
                  .select({ id: tradingPlans.id })
                  .from(tradingPlans)
                  .where(
                    and(
                      eq(tradingPlans.userId, ctx.user.id),
                      eq(tradingPlans.periodType, "daily"),
                      eq(tradingPlans.periodKey, todayKey)
                    )
                  )
                  .limit(1),
              "notifTodayDailyPlan"
            )
          ],
          { concurrency: "unbounded" }
        )

        const preferences = resolveReminderPrefs(profileRows[0]?.reminderPreferences)
        const dynamicAlerts: NotificationItemDto[] = []

        if (preferences.channels.inApp) {
          if (preferences.killzone30m) {
            const snap = getKillzoneSnapshot(now)
            if (
              !snap.isWeekendClosed &&
              snap.nextMacroOrSb &&
              snap.nextMacroOrSb.minutesUntilStart > 0 &&
              snap.nextMacroOrSb.minutesUntilStart <= 30
            ) {
              dynamicAlerts.push({
                id: `dyn-kz-${snap.nextMacroOrSb.id}-${todayKey}`,
                category: "killzone",
                title: isId
                  ? `Killzone dalam ${snap.nextMacroOrSb.minutesUntilStart} menit`
                  : `Killzone in ${snap.nextMacroOrSb.minutesUntilStart} min`,
                body: isId
                  ? `${snap.nextMacroOrSb.title} (${snap.nextMacroOrSb.wibRangeLabel} WIB). Pastikan level & invalidasi sudah siap.`
                  : `${snap.nextMacroOrSb.title} (${snap.nextMacroOrSb.wibRangeLabel} WIB). Verify your key levels and invalidation.`,
                actionPath: "/app/sessions",
                readAt: null,
                createdAt: now.toISOString(),
                ephemeral: true
              })
            }
          }

          if (preferences.liveSession30m) {
            const authorizedSessions = upcomingSessions
              .filter(
                (sess) =>
                  ctx.isAdmin ||
                  sess.allowedRoleIds.length === 0 ||
                  sess.allowedRoleIds.some((roleId) => ctx.roleIds.includes(roleId))
              )
              .slice(0, 3)

            for (const sess of authorizedSessions) {
              const mins = Math.max(1, Math.round((sess.startsAt.getTime() - nowMs) / 60_000))
              dynamicAlerts.push({
                id: `dyn-live-${sess.id}`,
                category: "live_session",
                title: isId ? `Live Session dalam ${mins} menit` : `Live Session in ${mins} min`,
                body: sess.title,
                actionPath: "/app/schedule",
                readAt: null,
                createdAt: now.toISOString(),
                ephemeral: true
              })
            }
          }

          if (preferences.redNews30m) {
            const feed = yield* Effect.promise(() =>
              Promise.race([
                fetchForexFactoryFeed("this").catch(() => ({
                  events: [],
                  cachedAt: now.toISOString(),
                  stale: true
                })),
                new Promise<{ events: []; cachedAt: string; stale: boolean }>((resolve) => {
                  setTimeout(
                    () => resolve({ events: [], cachedAt: now.toISOString(), stale: true }),
                    NEWS_WAIT_TIMEOUT_MS
                  )
                })
              ])
            )
            const soonRed = feed.events.find(
              (ev) =>
                ev.impact === "High" &&
                ev.timestampMs > nowMs &&
                ev.timestampMs <= nowMs + 35 * 60_000
            )
            if (soonRed) {
              const mins = Math.max(1, Math.round((soonRed.timestampMs - nowMs) / 60_000))
              dynamicAlerts.push({
                id: `dyn-news-${soonRed.id}`,
                category: "news",
                title: isId
                  ? `Red Folder News (${soonRed.country}) dalam ${mins} menit`
                  : `Red Folder News (${soonRed.country}) in ${mins} min`,
                body: isId
                  ? `${soonRed.title} — jaga eksposur dan hindari entry impulsif menjelang rilis.`
                  : `${soonRed.title} — manage exposure and avoid impulsive entries ahead of release.`,
                actionPath: "/app/sessions",
                readAt: null,
                createdAt: now.toISOString(),
                ephemeral: true
              })
            }
          }

          if (preferences.dailyPlanStreak && isWibWeekday(now) && todayPlans.length === 0) {
            dynamicAlerts.push({
              id: `dyn-plan-${todayKey}`,
              category: "daily_plan",
              title: isId ? "Daily Plan hari ini belum dibuat" : "Today's Daily Plan is missing",
              body: isId
                ? "Kunci bias & skenario harian sebelum eksekusi untuk menjaga Daily Discipline Streak."
                : "Lock in your daily bias and scenarios before execution to protect your Daily Discipline Streak.",
              actionPath: "/app/plans",
              readAt: null,
              createdAt: now.toISOString(),
              ephemeral: true
            })
          }
        }

        const persistedItems: NotificationItemDto[] = storedRows.map((row) => ({
          id: row.id,
          category: row.category,
          title: row.title,
          body: row.body,
          actionPath: row.actionPath,
          readAt: row.readAt ? row.readAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
          ephemeral: false
        }))

        const items = [...dynamicAlerts, ...persistedItems]
        const unreadCount =
          dynamicAlerts.length + persistedItems.filter((n) => n.readAt === null).length

        return {
          items,
          unreadCount,
          preferences
        }
      }),
      set
    )
  )
  .patch(
    "/:id/read",
    ({ request, params, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const dbService = yield* DbService
          yield* dbService.query(
            (db) =>
              db
                .update(userNotifications)
                .set({ readAt: new Date() })
                .where(
                  and(
                    eq(userNotifications.id, params.id),
                    eq(userNotifications.userId, ctx.user.id)
                  )
                ),
            "notifMarkRead"
          )
          return { read: true }
        }),
        set
      ),
    { params: notifIdParamSchema }
  )
  .post("/read-all", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const dbService = yield* DbService
        yield* dbService.query(
          (db) =>
            db
              .update(userNotifications)
              .set({ readAt: new Date() })
              .where(
                and(
                  eq(userNotifications.userId, ctx.user.id),
                  isNull(userNotifications.readAt)
                )
              ),
          "notifMarkAllRead"
        )
        return { readAll: true }
      }),
      set
    )
  )
  .patch("/preferences", ({ request, body, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        const parsed = yield* decodeBody(ReminderPreferencesSchema, body)
        const dbService = yield* DbService

        yield* dbService.query(
          (db) =>
            db
              .insert(userGamificationProfiles)
              .values({
                userId: ctx.user.id,
                reminderPreferences: parsed
              })
              .onConflictDoUpdate({
                target: userGamificationProfiles.userId,
                set: {
                  reminderPreferences: parsed,
                  updatedAt: new Date()
                }
              }),
          "notifSavePreferences"
        )

        return { preferences: parsed }
      }),
      set
    )
  )
