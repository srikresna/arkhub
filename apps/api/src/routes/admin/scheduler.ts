import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { desc, eq } from "drizzle-orm"
import { DbService, telegramSchedulerRuns, telegramSchedulerSettings } from "@phark/db"
import { requireAdmin } from "../../middleware/session"
import { runEffect } from "../../runtime"

export const adminSchedulerRoutes = new Elysia()
  .get("/telegram-scheduler", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* requireAdmin(request.headers)
        const dbService = yield* DbService

        let [settings] = yield* dbService.query(
          (db) =>
            db
              .select()
              .from(telegramSchedulerSettings)
              .where(eq(telegramSchedulerSettings.id, "default"))
              .limit(1),
          "getTelegramSchedulerSettings"
        )

        if (!settings) {
          const [created] = yield* dbService.query(
            (db) =>
              db
                .insert(telegramSchedulerSettings)
                .values({
                  id: "default",
                  targetChatId: null,
                  targetThreadId: null,
                  weeklyReportEnabled: true,
                  weeklyReportDay: 0,
                  weeklyReportHourWib: 20,
                  challengeAnnounceEnabled: true,
                  challengeAnnounceHourWib: 8,
                  newsAlertEnabled: true,
                  newsAlertMinutesBefore: 30,
                  newsAlertCurrencies: ["USD", "EUR", "GBP", "JPY", "AUD", "CAD"],
                  dailyReminderEnabled: true
                })
                .onConflictDoNothing()
                .returning(),
            "initTelegramSchedulerSettings"
          )
          settings = created
        }

        const recentRuns = yield* dbService.query(
          (db) =>
            db
              .select()
              .from(telegramSchedulerRuns)
              .orderBy(desc(telegramSchedulerRuns.sentAt))
              .limit(20),
          "listTelegramSchedulerRuns"
        )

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

          yield* dbService.query(
            (db) =>
              db
                .insert(telegramSchedulerSettings)
                .values({
                  id: "default",
                  weeklyReportEnabled: true,
                  weeklyReportDay: 0,
                  weeklyReportHourWib: 20,
                  challengeAnnounceEnabled: true,
                  challengeAnnounceHourWib: 8,
                  newsAlertEnabled: true,
                  newsAlertMinutesBefore: 30,
                  newsAlertCurrencies: ["USD", "EUR", "GBP", "JPY", "AUD", "CAD"],
                  dailyReminderEnabled: true
                })
                .onConflictDoNothing(),
            "ensureTelegramSchedulerSettings"
          )

          const patch: Partial<typeof telegramSchedulerSettings.$inferInsert> = {
            updatedBy: ctx.user.id,
            updatedAt: new Date()
          }
          if (body.targetChatId !== undefined) {
            patch.targetChatId = body.targetChatId?.trim() || null
          }
          if (body.targetThreadId !== undefined) {
            patch.targetThreadId = body.targetThreadId
          }
          if (body.weeklyReportEnabled !== undefined) {
            patch.weeklyReportEnabled = body.weeklyReportEnabled
          }
          if (body.weeklyReportDay !== undefined) {
            patch.weeklyReportDay = Math.max(0, Math.min(6, Math.round(body.weeklyReportDay)))
          }
          if (body.weeklyReportHourWib !== undefined) {
            patch.weeklyReportHourWib = Math.max(
              0,
              Math.min(23, Math.round(body.weeklyReportHourWib))
            )
          }
          if (body.challengeAnnounceEnabled !== undefined) {
            patch.challengeAnnounceEnabled = body.challengeAnnounceEnabled
          }
          if (body.challengeAnnounceHourWib !== undefined) {
            patch.challengeAnnounceHourWib = Math.max(
              0,
              Math.min(23, Math.round(body.challengeAnnounceHourWib))
            )
          }
          if (body.newsAlertEnabled !== undefined) {
            patch.newsAlertEnabled = body.newsAlertEnabled
          }
          if (body.newsAlertMinutesBefore !== undefined) {
            patch.newsAlertMinutesBefore = Math.max(
              5,
              Math.min(180, Math.round(body.newsAlertMinutesBefore))
            )
          }
          if (body.newsAlertCurrencies !== undefined) {
            patch.newsAlertCurrencies = body.newsAlertCurrencies
              .map((c) => c.trim().toUpperCase())
              .filter(Boolean)
          }
          if (body.dailyReminderEnabled !== undefined) {
            patch.dailyReminderEnabled = body.dailyReminderEnabled
          }

          const [updated] = yield* dbService.query(
            (db) =>
              db
                .update(telegramSchedulerSettings)
                .set(patch)
                .where(eq(telegramSchedulerSettings.id, "default"))
                .returning(),
            "updateTelegramSchedulerSettings"
          )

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
