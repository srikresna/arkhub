import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { DbService } from "./client"
import { ensureWatchTables } from "./watchBootstrap"

export const ensureCoreExtensionTables = Effect.gen(function* () {
  const dbService = yield* DbService

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        CREATE TABLE IF NOT EXISTS user_gamification_profiles (
          user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          leaderboard_opt_in boolean NOT NULL DEFAULT true,
          bio text,
          last_notified_rank_level integer NOT NULL DEFAULT 1,
          notified_badge_ids text[] NOT NULL DEFAULT '{}'::text[],
          read_resource_ids text[] NOT NULL DEFAULT '{}'::text[],
          resource_read_dates jsonb NOT NULL DEFAULT '{}'::jsonb,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `),
    "bootstrapGamificationProfiles"
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE user_gamification_profiles
            ADD COLUMN IF NOT EXISTS bio text
          `),
        "bootstrapGamificationBio"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE user_gamification_profiles
            ADD COLUMN IF NOT EXISTS resource_read_dates jsonb NOT NULL DEFAULT '{}'::jsonb
          `),
        "bootstrapGamificationReadDates"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE trade_reviews
            ADD COLUMN IF NOT EXISTS mistake_tags text[] NOT NULL DEFAULT '{}'::text[]
          `),
        "bootstrapTradeReviewMistakeTags"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS trading_plans (
              id text PRIMARY KEY,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              period_type text NOT NULL,
              period_key text NOT NULL,
              asset_class text NOT NULL,
              symbol text NOT NULL,
              bias text NOT NULL,
              narrative text NOT NULL,
              key_levels text,
              invalidation text,
              execution_trigger text,
              charts jsonb NOT NULL DEFAULT '[]'::jsonb,
              parent_plan_id text,
              version integer NOT NULL DEFAULT 1,
              review_outcome text NOT NULL DEFAULT 'pending',
              review_notes text,
              after_charts jsonb NOT NULL DEFAULT '[]'::jsonb,
              reviewed_at timestamptz,
              created_at timestamptz NOT NULL DEFAULT now(),
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapTradingPlans"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS weekly_challenges (
              id text PRIMARY KEY,
              week_key text NOT NULL,
              slug text NOT NULL,
              title_id text NOT NULL,
              title_en text NOT NULL,
              description_id text NOT NULL,
              description_en text NOT NULL,
              rule_type text NOT NULL,
              target integer NOT NULL,
              difficulty text NOT NULL DEFAULT 'standard',
              reward_points integer NOT NULL DEFAULT 120,
              is_system boolean NOT NULL DEFAULT true,
              created_by text REFERENCES users(id) ON DELETE SET NULL,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWeeklyChallenges"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trading_plans_user_period_idx
            ON trading_plans (user_id, period_type, period_key)
          `),
        "bootstrapTradingPlansUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trading_plans_period_symbol_idx
            ON trading_plans (period_type, period_key, symbol)
          `),
        "bootstrapTradingPlansPeriodIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS trading_plan_revisions (
              id text PRIMARY KEY,
              plan_id text NOT NULL REFERENCES trading_plans(id) ON DELETE CASCADE,
              version integer NOT NULL,
              reason text NOT NULL,
              previous_bias text NOT NULL,
              next_bias text NOT NULL,
              previous_key_levels text,
              next_key_levels text,
              previous_trigger text,
              next_trigger text,
              snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapTradingPlanRevisions"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS weekly_challenges_week_idx
            ON weekly_challenges (week_key, created_at)
          `),
        "bootstrapWeeklyChallengesIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS weekly_challenge_participants (
              challenge_id text NOT NULL REFERENCES weekly_challenges(id) ON DELETE CASCADE,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              joined_at timestamptz NOT NULL DEFAULT now(),
              completed_at timestamptz,
              PRIMARY KEY (challenge_id, user_id)
            )
          `),
        "bootstrapWeeklyChallengeParticipants"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        CREATE INDEX IF NOT EXISTS trading_plan_revisions_plan_idx
        ON trading_plan_revisions (plan_id, version)
      `),
    "bootstrapTradingPlanRevisionsIdx"
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS telegram_reminders (
              id text PRIMARY KEY,
              user_id text REFERENCES users(id) ON DELETE CASCADE,
              chat_id text NOT NULL,
              thread_id integer,
              is_community boolean NOT NULL DEFAULT false,
              enabled boolean NOT NULL DEFAULT true,
              hour_wib integer NOT NULL DEFAULT 20,
              last_sent_day_key text,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapTelegramReminders"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS telegram_scheduler_settings (
              id text PRIMARY KEY,
              target_chat_id text,
              target_thread_id integer,
              weekly_report_enabled boolean NOT NULL DEFAULT true,
              weekly_report_day integer NOT NULL DEFAULT 0,
              weekly_report_hour_wib integer NOT NULL DEFAULT 20,
              challenge_announce_enabled boolean NOT NULL DEFAULT true,
              challenge_announce_hour_wib integer NOT NULL DEFAULT 8,
              news_alert_enabled boolean NOT NULL DEFAULT true,
              news_alert_minutes_before integer NOT NULL DEFAULT 30,
              news_alert_currencies text[] NOT NULL DEFAULT ARRAY['USD','EUR','GBP','JPY','AUD','CAD']::text[],
              daily_reminder_enabled boolean NOT NULL DEFAULT true,
              updated_by text REFERENCES users(id) ON DELETE SET NULL,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapTelegramSchedulerSettings"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS telegram_scheduler_runs (
              run_key text PRIMARY KEY,
              job_type text NOT NULL,
              sent_at timestamptz NOT NULL DEFAULT now(),
              meta jsonb
            )
          `),
        "bootstrapTelegramSchedulerRuns"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        CREATE INDEX IF NOT EXISTS telegram_reminders_hour_idx
        ON telegram_reminders (enabled, hour_wib)
      `),
    "bootstrapTelegramRemindersIdx"
  )

  yield* ensureWatchTables
  yield* Effect.logInfo("Core extension tables verified")
}).pipe(Effect.withSpan("db.bootstrapCoreExtensionTables"))
