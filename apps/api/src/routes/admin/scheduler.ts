import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { desc, eq } from "drizzle-orm"
import { DbService, telegramSchedulerRuns, telegramSchedulerSettings } from "@phark/db"
import { extractClientIp } from "../../middleware/rateLimit"
import { requireAdmin } from "../../middleware/session"
import { runEffect } from "../../runtime"
import { recordAdminAuditLog } from "../../services/adminAudit"

const DEFAULT_SCHEDULER_VALUES = {
  id: "default",
  targetChatId: null as string | null,
  targetThreadId: null as number | null,
  weeklyReportEnabled: true,
  weeklyReportDay: 0,
  weeklyReportHourWib: 20,
  challengeAnnounceEnabled: true,
  challengeAnnounceHourWib: 8,
  newsAlertEnabled: true,
  newsAlertMinutesBefore: 30,
  newsAlertCurrencies: ["USD", "EUR", "GBP", "JPY", "AUD", "CAD"],
  dailyReminderEnabled: true
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.max(min, Math.min(max, Math.round(value)))
}

export const adminSchedulerRoutes = new Elysia({ name: "phark.routes.admin.scheduler" })
  .get("/telegram-scheduler", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService

        const [settingsRows, recentRuns] = yield* Effect.all(
          [
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(telegramSchedulerSettings)
                  .where(eq(telegramSchedulerSettings.id, "default"))
                  .limit(1),
              "getTelegramSchedulerSettings"
            ),
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(telegramSchedulerRuns)
                  .orderBy(desc(telegramSchedulerRuns.sentAt))
                  .limit(20),
              "listTelegramSchedulerRuns"
            )
          ],
          { concurrency: "unbounded" }
        )

        let settings = settingsRows[0]
        if (!settings) {
          const [created] = yield* dbService.query(
            (db) =>
              db
                .insert(telegramSchedulerSettings)
                .values(DEFAULT_SCHEDULER_VALUES)
                .onConflictDoNothing()
                .returning(),
            "initTelegramSchedulerSettings"
          )
          if (created) {
            settings = created
          } else {
            const [refetched] = yield* dbService.query(
              (db) =>
                db
                  .select()
                  .from(telegramSchedulerSettings)
                  .where(eq(telegramSchedulerSettings.id, "default"))
                  .limit(1),
              "refetchTelegramSchedulerSettings"
            )
            settings = refetched
          }
        }

        return { settings, recentRuns }
      }),
      set
    )
  )
  .patch(
    "/telegram-scheduler",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* requireAdmin(request.headers)
          const dbService = yield* DbService
          const now = new Date()

          const patch: Partial<typeof telegramSchedulerSettings.$inferInsert> = {
            updatedBy: ctx.user.id,
            updatedAt: now
          }
          if (body.targetChatId !== undefined) {
            patch.targetChatId = body.targetChatId?.trim() || null
          }
          if (body.targetThreadId !== undefined) {
            patch.targetThreadId =
              body.targetThreadId !== null && Number.isFinite(body.targetThreadId)
                ? Math.trunc(body.targetThreadId)
                : null
          }
          if (body.weeklyReportEnabled !== undefined) {
            patch.weeklyReportEnabled = body.weeklyReportEnabled
          }
          if (body.weeklyReportDay !== undefined) {
            patch.weeklyReportDay = clampInt(
              body.weeklyReportDay,
              0,
              6,
              DEFAULT_SCHEDULER_VALUES.weeklyReportDay
            )
          }
          if (body.weeklyReportHourWib !== undefined) {
            patch.weeklyReportHourWib = clampInt(
              body.weeklyReportHourWib,
              0,
              23,
              DEFAULT_SCHEDULER_VALUES.weeklyReportHourWib
            )
          }
          if (body.challengeAnnounceEnabled !== undefined) {
            patch.challengeAnnounceEnabled = body.challengeAnnounceEnabled
          }
          if (body.challengeAnnounceHourWib !== undefined) {
            patch.challengeAnnounceHourWib = clampInt(
              body.challengeAnnounceHourWib,
              0,
              23,
              DEFAULT_SCHEDULER_VALUES.challengeAnnounceHourWib
            )
          }
          if (body.newsAlertEnabled !== undefined) {
            patch.newsAlertEnabled = body.newsAlertEnabled
          }
          if (body.newsAlertMinutesBefore !== undefined) {
            patch.newsAlertMinutesBefore = clampInt(
              body.newsAlertMinutesBefore,
              5,
              180,
              DEFAULT_SCHEDULER_VALUES.newsAlertMinutesBefore
            )
          }
          if (body.newsAlertCurrencies !== undefined) {
            patch.newsAlertCurrencies = Array.from(
              new Set(
                body.newsAlertCurrencies
                  .map((c) => c.trim().toUpperCase())
                  .filter((c) => c.length > 0 && c.length <= 8)
              )
            )
          }
          if (body.dailyReminderEnabled !== undefined) {
            patch.dailyReminderEnabled = body.dailyReminderEnabled
          }

          const [updated] = yield* dbService.query(
            (db) =>
              db
                .insert(telegramSchedulerSettings)
                .values({
                  ...DEFAULT_SCHEDULER_VALUES,
                  ...patch,
                  id: "default"
                })
                .onConflictDoUpdate({
                  target: telegramSchedulerSettings.id,
                  set: patch
                })
                .returning(),
            "upsertTelegramSchedulerSettings"
          )

          yield* recordAdminAuditLog({
            actorUserId: ctx.user.id,
            action: "telegram_scheduler.update",
            targetType: "telegram_scheduler",
            targetId: "default",
            metadata: {
              targetChatId: updated?.targetChatId ?? null,
              weeklyReportEnabled: updated?.weeklyReportEnabled ?? null,
              newsAlertEnabled: updated?.newsAlertEnabled ?? null,
              dailyReminderEnabled: updated?.dailyReminderEnabled ?? null
            },
            ipAddress: extractClientIp(request)
          }).pipe(Effect.catchAll(() => Effect.void))

          return { settings: updated }
        }),
        set
      ),
    {
      body: t.Object({
        targetChatId: t.Optional(t.Nullable(t.String())),
        targetThreadId: t.Optional(t.Nullable(t.Number())),
        weeklyReportEnabled: t.Optional(t.Boolean()),
        weeklyReportDay: t.Optional(t.Number()),
        weeklyReportHourWib: t.Optional(t.Number()),
        challengeAnnounceEnabled: t.Optional(t.Boolean()),
        challengeAnnounceHourWib: t.Optional(t.Number()),
        newsAlertEnabled: t.Optional(t.Boolean()),
        newsAlertMinutesBefore: t.Optional(t.Number()),
        newsAlertCurrencies: t.Optional(t.Array(t.String())),
        dailyReminderEnabled: t.Optional(t.Boolean())
      })
    }
  )
