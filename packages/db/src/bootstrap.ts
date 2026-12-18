import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { DbService } from "./client"
import { ensureAuthExtensionTables } from "./authBootstrap"
import { ensureWatchTables } from "./watchBootstrap"
import { ensureQuestTables } from "./questBootstrap"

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

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS admin_audit_logs (
              id text PRIMARY KEY,
              actor_user_id text NOT NULL,
              action text NOT NULL,
              target_type text NOT NULL,
              target_id text,
              metadata_json jsonb,
              ip_address text,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapAdminAuditLogs"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS telegram_reminders_hour_idx
            ON telegram_reminders (enabled, hour_wib)
          `),
        "bootstrapTelegramRemindersIdx"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS users_created_idx
            ON users (created_at DESC)
          `),
        "bootstrapUsersCreatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS sessions_user_idx
            ON sessions (user_id)
          `),
        "bootstrapSessionsUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS accounts_user_idx
            ON accounts (user_id)
          `),
        "bootstrapAccountsUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS telegram_link_codes_user_idx
            ON telegram_link_codes (user_id)
          `),
        "bootstrapTelegramLinkCodesUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS user_roles_user_idx
            ON user_roles (user_id)
          `),
        "bootstrapUserRolesUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS user_roles_role_idx
            ON user_roles (role_id)
          `),
        "bootstrapUserRolesRoleIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS role_sync_logs_status_idx
            ON role_sync_logs (status, created_at)
          `),
        "bootstrapRoleSyncLogsStatusIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS role_sync_logs_user_created_idx
            ON role_sync_logs (user_id, created_at DESC)
          `),
        "bootstrapRoleSyncLogsUserCreatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS bot_jobs_queue_idx
            ON bot_jobs (status, run_at)
          `),
        "bootstrapBotJobsQueueIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trading_plans_period_outcome_idx
            ON trading_plans (period_type, period_key, review_outcome)
          `),
        "bootstrapTradingPlansPeriodOutcomeIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trading_plans_user_updated_idx
            ON trading_plans (user_id, period_key DESC, updated_at DESC)
          `),
        "bootstrapTradingPlansUserUpdatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trading_plans_period_updated_idx
            ON trading_plans (period_type, period_key, updated_at DESC)
          `),
        "bootstrapTradingPlansPeriodUpdatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trading_plan_revisions_plan_version_desc_idx
            ON trading_plan_revisions (plan_id, version DESC)
          `),
        "bootstrapTradingPlanRevisionsDescIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS weekly_challenge_participants_user_idx
            ON weekly_challenge_participants (user_id, challenge_id)
          `),
        "bootstrapWeeklyChallengeParticipantsUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_journals_user_idx
            ON trade_journals (user_id, opened_at)
          `),
        "bootstrapTradeJournalsUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_journals_user_opened_desc_idx
            ON trade_journals (user_id, opened_at DESC)
          `),
        "bootstrapTradeJournalsUserOpenedDescIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_journals_user_asset_opened_idx
            ON trade_journals (user_id, asset_class, opened_at DESC)
          `),
        "bootstrapTradeJournalsUserAssetOpenedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_journals_review_idx
            ON trade_journals (review_status, submitted_at)
          `),
        "bootstrapTradeJournalsReviewIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_journals_review_submitted_desc_idx
            ON trade_journals (review_status, submitted_at DESC)
          `),
        "bootstrapTradeJournalsReviewSubmittedDescIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_journals_share_slug_idx
            ON trade_journals ((metadata->'share'->>'slug'))
            WHERE (metadata->'share'->>'enabled') = 'true'
          `),
        "bootstrapTradeJournalsShareSlugIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_journal_charts_journal_idx
            ON trade_journal_charts (journal_id, sort_order)
          `),
        "bootstrapTradeJournalChartsIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_reviews_journal_created_idx
            ON trade_reviews (journal_id, created_at DESC)
          `),
        "bootstrapTradeReviewsJournalCreatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_reviews_mentor_idx
            ON trade_reviews (mentor_id, created_at DESC)
          `),
        "bootstrapTradeReviewsMentorIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS resources_published_created_idx
            ON resources (is_published, created_at DESC)
          `),
        "bootstrapResourcesPublishedCreatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS live_sessions_starts_idx
            ON live_sessions (starts_at)
          `),
        "bootstrapLiveSessionsStartsIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS admin_audit_logs_created_idx
            ON admin_audit_logs (created_at)
          `),
        "bootstrapAdminAuditLogsCreatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS admin_audit_logs_created_desc_idx
            ON admin_audit_logs (created_at DESC)
          `),
        "bootstrapAdminAuditLogsCreatedDescIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS admin_audit_logs_actor_idx
            ON admin_audit_logs (actor_user_id)
          `),
        "bootstrapAdminAuditLogsActorIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE user_gamification_profiles
            ADD COLUMN IF NOT EXISTS public_profile_opt_in boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS public_handle text,
            ADD COLUMN IF NOT EXISTS trading_style text,
            ADD COLUMN IF NOT EXISTS primary_symbols text[] NOT NULL DEFAULT '{}'::text[],
            ADD COLUMN IF NOT EXISTS favorite_session text,
            ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Asia/Jakarta',
            ADD COLUMN IF NOT EXISTS trading_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS reminder_preferences jsonb
          `),
        "bootstrapProfileIdentityColumns"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS trading_playbooks (
              id text PRIMARY KEY,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              name text NOT NULL,
              slug text NOT NULL,
              summary text,
              asset_class text,
              setup_type text,
              entry_criteria text NOT NULL,
              invalidation_rules text,
              checklist_items jsonb NOT NULL DEFAULT '[]'::jsonb,
              example_charts jsonb NOT NULL DEFAULT '[]'::jsonb,
              is_archived boolean NOT NULL DEFAULT false,
              created_at timestamptz NOT NULL DEFAULT now(),
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapTradingPlaybooks"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS period_reviews (
              id text PRIMARY KEY,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              period_type text NOT NULL,
              period_key text NOT NULL,
              summary_json jsonb NOT NULL DEFAULT '{}'::jsonb,
              best_trade_id text,
              worst_trade_id text,
              biggest_lesson text NOT NULL,
              keep_doing text,
              stop_doing text,
              next_focus text,
              submitted_to_mentor boolean NOT NULL DEFAULT false,
              mentor_feedback text,
              mentor_reviewed_at timestamptz,
              created_at timestamptz NOT NULL DEFAULT now(),
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapPeriodReviews"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS user_notifications (
              id text PRIMARY KEY,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              category text NOT NULL,
              title text NOT NULL,
              body text NOT NULL,
              action_path text,
              dedupe_key text,
              read_at timestamptz,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapUserNotifications"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE UNIQUE INDEX IF NOT EXISTS user_gamification_profiles_handle_uidx
            ON user_gamification_profiles (lower(public_handle))
            WHERE public_handle IS NOT NULL
          `),
        "bootstrapProfileHandleUidx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trading_playbooks_user_idx
            ON trading_playbooks (user_id, updated_at DESC)
          `),
        "bootstrapTradingPlaybooksIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE UNIQUE INDEX IF NOT EXISTS period_reviews_user_period_uidx
            ON period_reviews (user_id, period_type, period_key)
          `),
        "bootstrapPeriodReviewsUidx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS user_notifications_user_created_idx
            ON user_notifications (user_id, created_at DESC)
          `),
        "bootstrapUserNotificationsIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE UNIQUE INDEX IF NOT EXISTS user_notifications_dedupe_uidx
            ON user_notifications (user_id, dedupe_key)
            WHERE dedupe_key IS NOT NULL
          `),
        "bootstrapUserNotificationsDedupeUidx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS user_notifications_unread_idx
            ON user_notifications (user_id)
            WHERE read_at IS NULL
          `),
        "bootstrapUserNotificationsUnreadIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS trade_journals_user_playbook_idx
            ON trade_journals (user_id, (metadata->>'playbookId'))
            WHERE (metadata->>'playbookId') IS NOT NULL
          `),
        "bootstrapTradeJournalsPlaybookIdx"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* ensureAuthExtensionTables
  yield* ensureWatchTables
  yield* ensureQuestTables
  yield* Effect.logInfo("Core extension tables verified")
}).pipe(Effect.withSpan("db.bootstrapCoreExtensionTables"))
