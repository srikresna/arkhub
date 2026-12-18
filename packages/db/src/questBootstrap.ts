import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { DbService } from "./client"

export const ensureQuestTables = Effect.gen(function* () {
  const dbService = yield* DbService

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        CREATE TABLE IF NOT EXISTS chart_quest_scenarios (
          id text PRIMARY KEY,
          slug text NOT NULL UNIQUE,
          quest_number integer UNIQUE,
          kind text NOT NULL,
          status text NOT NULL DEFAULT 'draft',
          visibility text NOT NULL DEFAULT 'public',
          embed_enabled boolean NOT NULL DEFAULT true,
          embed_allowed_origins jsonb,
          title text NOT NULL,
          difficulty text NOT NULL DEFAULT 'standard',
          active_date_key text,
          published_at timestamptz,
          closes_at timestamptz,
          blind_payload jsonb NOT NULL,
          sealed_payload jsonb NOT NULL,
          created_by_user_id text REFERENCES users(id) ON DELETE SET NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `),
    "bootstrapChartQuestScenarios"
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS chart_quest_attempts (
              id text PRIMARY KEY,
              scenario_id text NOT NULL REFERENCES chart_quest_scenarios(id) ON DELETE CASCADE,
              user_id text REFERENCES users(id) ON DELETE SET NULL,
              ip_hash text NOT NULL,
              guest_claim_token_hash text UNIQUE,
              guest_claim_expires_at timestamptz,
              claimed_at timestamptz,
              is_verified_official boolean NOT NULL DEFAULT false,
              source_surface text NOT NULL,
              embed_host text,
              action text NOT NULL,
              order_type text,
              entry_price_rebased double precision,
              sl_price_rebased double precision,
              tp_price_rebased double precision,
              planned_rr double precision,
              confidence_pct integer NOT NULL,
              playbook_tag text,
              invalidation_note text,
              timeframes_viewed jsonb NOT NULL,
              outcome text NOT NULL,
              simulated_r double precision NOT NULL,
              mae_r double precision NOT NULL DEFAULT 0,
              mfe_r double precision NOT NULL DEFAULT 0,
              brier_score double precision,
              process_score integer NOT NULL,
              calibration_score integer NOT NULL,
              outcome_score integer NOT NULL,
              composite_score integer NOT NULL,
              quest_phi_points integer NOT NULL,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapChartQuestAttempts"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS chart_quest_funnel_events (
              id text PRIMARY KEY,
              scenario_id text NOT NULL REFERENCES chart_quest_scenarios(id) ON DELETE CASCADE,
              event_type text NOT NULL,
              source_surface text NOT NULL,
              embed_host text,
              utm_source text,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapChartQuestFunnelEvents"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS chart_quest_build_requests (
              id text PRIMARY KEY,
              requested_by_user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              symbol text NOT NULL,
              cutoff_utc timestamptz NOT NULL,
              horizon_minutes integer NOT NULL DEFAULT 240,
              title text NOT NULL,
              slug text NOT NULL,
              kind text NOT NULL DEFAULT 'campaign',
              mentor_note text,
              status text NOT NULL DEFAULT 'pending',
              scenario_id text REFERENCES chart_quest_scenarios(id) ON DELETE SET NULL,
              error_message text,
              created_at timestamptz NOT NULL DEFAULT now(),
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapChartQuestBuildRequests"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS chart_quest_curator_views (
              scenario_id text NOT NULL REFERENCES chart_quest_scenarios(id) ON DELETE CASCADE,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              viewed_at timestamptz NOT NULL DEFAULT now(),
              PRIMARY KEY (scenario_id, user_id)
            )
          `),
        "bootstrapChartQuestCuratorViews"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS chart_quest_debrief_comments (
              id text PRIMARY KEY,
              scenario_id text NOT NULL REFERENCES chart_quest_scenarios(id) ON DELETE CASCADE,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              attempt_id text NOT NULL REFERENCES chart_quest_attempts(id) ON DELETE CASCADE,
              body text NOT NULL,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapChartQuestDebriefComments"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS playbook_quest_study_cases (
              id text PRIMARY KEY,
              playbook_id text NOT NULL REFERENCES trading_playbooks(id) ON DELETE CASCADE,
              attempt_id text NOT NULL REFERENCES chart_quest_attempts(id) ON DELETE CASCADE,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              lesson_note text NOT NULL,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapPlaybookQuestStudyCases"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS chart_quest_scenarios_status_published_idx
            ON chart_quest_scenarios (status, published_at DESC)
          `),
        "bootstrapChartQuestScenariosStatusPublishedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS chart_quest_scenarios_kind_active_date_idx
            ON chart_quest_scenarios (kind, active_date_key)
          `),
        "bootstrapChartQuestScenariosKindActiveDateIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE UNIQUE INDEX IF NOT EXISTS chart_quest_scenarios_daily_date_uq
            ON chart_quest_scenarios (active_date_key)
            WHERE kind = 'daily' AND active_date_key IS NOT NULL
          `),
        "bootstrapChartQuestScenariosDailyDateUq"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE UNIQUE INDEX IF NOT EXISTS chart_quest_attempts_scenario_user_uq
            ON chart_quest_attempts (scenario_id, user_id)
            WHERE user_id IS NOT NULL
          `),
        "bootstrapChartQuestAttemptsScenarioUserUq"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS chart_quest_attempts_leaderboard_idx
            ON chart_quest_attempts (
              scenario_id,
              is_verified_official,
              composite_score DESC,
              brier_score ASC,
              created_at ASC
            )
          `),
        "bootstrapChartQuestAttemptsLeaderboardIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS chart_quest_attempts_user_created_idx
            ON chart_quest_attempts (user_id, created_at DESC)
          `),
        "bootstrapChartQuestAttemptsUserCreatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS chart_quest_attempts_scenario_ip_created_idx
            ON chart_quest_attempts (scenario_id, ip_hash, created_at DESC)
          `),
        "bootstrapChartQuestAttemptsScenarioIpCreatedIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE UNIQUE INDEX IF NOT EXISTS playbook_quest_study_cases_playbook_attempt_uq
            ON playbook_quest_study_cases (playbook_id, attempt_id)
          `),
        "bootstrapPlaybookQuestStudyCasesPlaybookAttemptUq"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.logInfo("Chart quest tables verified")
}).pipe(Effect.withSpan("db.bootstrapQuestTables"))
