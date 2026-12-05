import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { DbService, ensureWatchTables as ensureWatchTablesBase } from "@phark/db"
import { ensureWatchAlertReadsTable } from "./watchAlerts"

export const ensureWatchTables = Effect.gen(function* () {
  yield* ensureWatchTablesBase
  const dbService = yield* DbService

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        ALTER TABLE watch_series_history
        ADD COLUMN IF NOT EXISTS release_ts text
      `),
    "watchSchemaInitReleaseTs"
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_alert_rules (
              id text PRIMARY KEY,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              name text NOT NULL,
              rule_type text NOT NULL,
              symbol text,
              direction text NOT NULL DEFAULT 'above',
              threshold double precision,
              channel text NOT NULL DEFAULT 'in_app',
              enabled boolean NOT NULL DEFAULT true,
              config_json jsonb,
              created_at timestamptz NOT NULL DEFAULT now(),
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "watchSchemaInitAlertRules"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_alert_history (
              id text PRIMARY KEY,
              user_id text REFERENCES users(id) ON DELETE CASCADE,
              event_type text NOT NULL,
              severity text NOT NULL DEFAULT 'info',
              symbol text,
              title text NOT NULL,
              detail text NOT NULL,
              delivered_channels jsonb NOT NULL DEFAULT '["in_app"]'::jsonb,
              read_at timestamptz,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "watchSchemaInitAlertHistory"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_api_tokens (
              id text PRIMARY KEY,
              user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              name text NOT NULL,
              token_hash text NOT NULL UNIQUE,
              prefix text NOT NULL,
              scopes jsonb NOT NULL DEFAULT '["quant:read"]'::jsonb,
              last_used_at timestamptz,
              revoked_at timestamptz,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "watchSchemaInitApiTokens"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        ALTER TABLE watch_alert_rules
        ADD COLUMN IF NOT EXISTS config_json jsonb
      `),
    "watchSchemaInitAlertRulesConfigJson"
  )

  yield* ensureWatchAlertReadsTable

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_domain_raw_domain_ts_idx
            ON watch_domain_raw (domain, record_ts)
          `),
        "watchSchemaInitDomainRawDomainTsIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_news_intel_assets_gin_idx
            ON watch_news_intel USING gin (assets_json)
          `),
        "watchSchemaInitNewsIntelAssetsGinIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_alert_rules_user_idx
            ON watch_alert_rules (user_id, enabled)
          `),
        "watchSchemaInitAlertRulesIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_alert_history_user_created_idx
            ON watch_alert_history (user_id, created_at)
          `),
        "watchSchemaInitAlertHistoryUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_alert_history_type_created_idx
            ON watch_alert_history (event_type, created_at)
          `),
        "watchSchemaInitAlertHistoryTypeIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_api_tokens_user_idx
            ON watch_api_tokens (user_id, created_at)
          `),
        "watchSchemaInitApiTokensIdx"
      )
    ],
    { concurrency: "unbounded" }
  )
}).pipe(Effect.withSpan("watch.ensureSchemaInit"))
