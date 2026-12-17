import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { DbService } from "./client"

export const ensureWatchTables = Effect.gen(function* () {
  const dbService = yield* DbService

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_snapshots (
              key text PRIMARY KEY,
              category text NOT NULL,
              symbol text,
              as_of_utc text,
              source_ts_utc text,
              payload_json jsonb NOT NULL,
              payload_hash text NOT NULL,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWatchSnapshots"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_preview_snapshots (
              key text PRIMARY KEY,
              payload_json jsonb NOT NULL,
              frozen_as_of text NOT NULL,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWatchPreviewSnapshots"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_series_meta (
              series_id text PRIMARY KEY,
              name text NOT NULL,
              block text NOT NULL,
              tier integer NOT NULL DEFAULT 2,
              unit text NOT NULL,
              value_format text NOT NULL,
              freq text NOT NULL,
              primary_source text NOT NULL,
              expected_start text,
              meta_json jsonb,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWatchSeriesMeta"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_series_history (
              series_id text NOT NULL,
              ts text NOT NULL,
              vintage_ts text NOT NULL DEFAULT 'realtime',
              value double precision NOT NULL,
              source text NOT NULL,
              fetched_at text,
              release_ts text,
              updated_at timestamptz NOT NULL DEFAULT now(),
              PRIMARY KEY (series_id, ts, vintage_ts)
            )
          `),
        "bootstrapWatchSeriesHistory"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_domain_raw (
              domain text NOT NULL,
              entity_key text NOT NULL,
              record_ts text NOT NULL,
              sub_key text NOT NULL DEFAULT '',
              source text NOT NULL,
              fetched_at text,
              payload_json jsonb NOT NULL,
              updated_at timestamptz NOT NULL DEFAULT now(),
              PRIMARY KEY (domain, entity_key, record_ts, sub_key)
            )
          `),
        "bootstrapWatchDomainRaw"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_news_intel (
              news_id text PRIMARY KEY,
              published_at text NOT NULL,
              source text NOT NULL,
              title text NOT NULL,
              url text,
              assets_json jsonb NOT NULL DEFAULT '[]'::jsonb,
              sentiment_score double precision,
              impact_level text,
              summary text,
              dimensions_json jsonb,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWatchNewsIntel"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_sync_state (
              stream_key text PRIMARY KEY,
              last_sync_utc text NOT NULL,
              source_ts_utc text,
              rows_upserted integer NOT NULL DEFAULT 0,
              status text NOT NULL DEFAULT 'ok',
              detail text,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWatchSyncState"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_user_preferences (
              user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
              watchlist_json jsonb NOT NULL DEFAULT '["XAUUSD","XAGUSD","EURUSD","BTCUSD","ETHUSD","CL1"]'::jsonb,
              cfd_offsets_json jsonb NOT NULL DEFAULT '{}'::jsonb,
              ui_mode text NOT NULL DEFAULT 'beginner',
              timezone text NOT NULL DEFAULT 'WIB',
              layout_json jsonb NOT NULL DEFAULT '{}'::jsonb,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWatchUserPreferences"
      ),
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
        "bootstrapWatchAlertRules"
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
              dedup_key text,
              read_at timestamptz,
              created_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWatchAlertHistory"
      ),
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
        "bootstrapWatchApiTokens"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        CREATE TABLE IF NOT EXISTS watch_alert_reads (
          user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          alert_id text NOT NULL REFERENCES watch_alert_history(id) ON DELETE CASCADE,
          read_at timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, alert_id)
        )
      `),
    "bootstrapWatchAlertReads"
  )

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        ALTER TABLE watch_series_history
        ADD COLUMN IF NOT EXISTS release_ts text
      `),
    "bootstrapWatchSeriesHistoryReleaseTs"
  )

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        ALTER TABLE watch_alert_history
        ADD COLUMN IF NOT EXISTS dedup_key text
      `),
    "bootstrapWatchAlertHistoryDedupKey"
  )

  yield* dbService.query(
    (db) =>
      db.execute(sql`
        ALTER TABLE watch_alert_rules
        ADD COLUMN IF NOT EXISTS config_json jsonb
      `),
    "bootstrapWatchAlertRulesConfigJson"
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE IF EXISTS trade_journals
            ADD COLUMN IF NOT EXISTS position_size double precision
          `),
        "bootstrapTradeJournalsPositionSize"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE IF EXISTS trade_journals
            ADD COLUMN IF NOT EXISTS size_unit text
          `),
        "bootstrapTradeJournalsSizeUnit"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE IF EXISTS trade_journals
            ADD COLUMN IF NOT EXISTS contract_multiplier double precision
          `),
        "bootstrapTradeJournalsContractMultiplier"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE IF EXISTS trade_journals
            ADD COLUMN IF NOT EXISTS notional_value double precision
          `),
        "bootstrapTradeJournalsNotionalValue"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE IF EXISTS trade_journals
            ADD COLUMN IF NOT EXISTS risk_percent double precision
          `),
        "bootstrapTradeJournalsRiskPercent"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE IF EXISTS trade_journals
            ADD COLUMN IF NOT EXISTS account_equity_at_entry double precision
          `),
        "bootstrapTradeJournalsAccountEquityAtEntry"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            ALTER TABLE IF EXISTS trade_journals
            ADD COLUMN IF NOT EXISTS initial_stop_loss double precision
          `),
        "bootstrapTradeJournalsInitialStopLoss"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_snapshots_cat_sym_idx
            ON watch_snapshots (category, symbol)
          `),
        "bootstrapWatchSnapshotsIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_series_meta_block_idx
            ON watch_series_meta (block, tier)
          `),
        "bootstrapWatchSeriesMetaIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_series_history_sid_ts_idx
            ON watch_series_history (series_id, ts)
          `),
        "bootstrapWatchSeriesHistoryIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_series_history_vintage_sid_ts_desc_idx
            ON watch_series_history (vintage_ts, series_id, ts DESC)
          `),
        "bootstrapWatchSeriesHistoryVintageSidTsDescIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_series_history_vintage_sid_ts_val_idx
            ON watch_series_history (vintage_ts, series_id, ts DESC) INCLUDE (value)
          `),
        "bootstrapWatchSeriesHistoryVintageSidTsValIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_domain_raw_lookup_idx
            ON watch_domain_raw (domain, entity_key, record_ts)
          `),
        "bootstrapWatchDomainRawIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_domain_raw_domain_ts_idx
            ON watch_domain_raw (domain, record_ts)
          `),
        "bootstrapWatchDomainRawDomainTsIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_domain_raw_domain_src_sub_ts_desc_idx
            ON watch_domain_raw (domain, source, sub_key, record_ts DESC)
          `),
        "bootstrapWatchDomainRawDomainSrcSubTsDescIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_domain_raw_domain_entity_ts_desc_idx
            ON watch_domain_raw (domain, entity_key, record_ts DESC)
          `),
        "bootstrapWatchDomainRawDomainEntityTsDescIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_domain_raw_domain_ts_desc_idx
            ON watch_domain_raw (domain, record_ts DESC)
          `),
        "bootstrapWatchDomainRawDomainTsDescIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_news_intel_pub_idx
            ON watch_news_intel (published_at)
          `),
        "bootstrapWatchNewsIntelIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_news_intel_assets_gin_idx
            ON watch_news_intel USING gin (assets_json)
          `),
        "bootstrapWatchNewsIntelAssetsGinIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_alert_reads_alert_idx
            ON watch_alert_reads (alert_id)
          `),
        "bootstrapWatchAlertReadsIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_alert_rules_user_idx
            ON watch_alert_rules (user_id, enabled)
          `),
        "bootstrapWatchAlertRulesIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_alert_history_user_created_idx
            ON watch_alert_history (user_id, created_at)
          `),
        "bootstrapWatchAlertHistoryUserIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_alert_history_type_created_idx
            ON watch_alert_history (event_type, created_at)
          `),
        "bootstrapWatchAlertHistoryTypeIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_api_tokens_user_idx
            ON watch_api_tokens (user_id, created_at)
          `),
        "bootstrapWatchApiTokensIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE UNIQUE INDEX IF NOT EXISTS watch_alert_history_dedup_key_idx
            ON watch_alert_history (dedup_key)
          `),
        "bootstrapWatchAlertHistoryDedupKeyIdx"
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
            CREATE INDEX IF NOT EXISTS admin_audit_logs_actor_idx
            ON admin_audit_logs (actor_user_id)
          `),
        "bootstrapAdminAuditLogsActorIdx"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_intraday_bars_1m (
              symbol text NOT NULL,
              bucket_utc timestamptz NOT NULL,
              open double precision NOT NULL,
              high double precision NOT NULL,
              low double precision NOT NULL,
              close double precision NOT NULL,
              volume double precision NOT NULL DEFAULT 0,
              source text NOT NULL DEFAULT 'EODHD_WS',
              ingested_at timestamptz NOT NULL DEFAULT now(),
              PRIMARY KEY (symbol, bucket_utc, source)
            ) PARTITION BY RANGE (bucket_utc)
          `),
        "bootstrapWatchIntradayBars1m"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_intraday_snapshots (
              snapshot_key text NOT NULL,
              observed_utc timestamptz NOT NULL,
              payload_json jsonb NOT NULL,
              source text NOT NULL DEFAULT 'INTRADAY_DAEMON',
              PRIMARY KEY (snapshot_key, observed_utc)
            ) PARTITION BY RANGE (observed_utc)
          `),
        "bootstrapWatchIntradaySnapshots"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.all(
    [
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_intraday_bars_1m_default
            PARTITION OF watch_intraday_bars_1m DEFAULT
          `),
        "bootstrapWatchIntradayBars1mDefault"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_intraday_snapshots_default
            PARTITION OF watch_intraday_snapshots DEFAULT
          `),
        "bootstrapWatchIntradaySnapshotsDefault"
      )
    ],
    { concurrency: "unbounded" }
  )

  const nowDate = new Date()
  const mondayUtc = new Date(
    Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate())
  )
  const dayOfWeek = mondayUtc.getUTCDay()
  const shiftDays = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  mondayUtc.setUTCDate(mondayUtc.getUTCDate() + shiftDays)

  for (let w = 0; w < 5; w++) {
    const startDt = new Date(mondayUtc.getTime() + w * 7 * 86_400_000)
    const endDt = new Date(startDt.getTime() + 7 * 86_400_000)
    const startIso = startDt.toISOString().slice(0, 10)
    const endIso = endDt.toISOString().slice(0, 10)
    const tag = startIso.replace(/-/g, "")
    const barsPart = `watch_intraday_bars_1m_${tag}`
    const snapsPart = `watch_intraday_snapshots_${tag}`
    yield* dbService.query(
      (db) =>
        db.execute(
          sql.raw(
            `CREATE TABLE IF NOT EXISTS ${barsPart} PARTITION OF watch_intraday_bars_1m FOR VALUES FROM ('${startIso} 00:00:00+00') TO ('${endIso} 00:00:00+00')`
          )
        ),
      `bootstrap_${barsPart}`
    )
    yield* dbService.query(
      (db) =>
        db.execute(
          sql.raw(
            `CREATE TABLE IF NOT EXISTS ${snapsPart} PARTITION OF watch_intraday_snapshots FOR VALUES FROM ('${startIso} 00:00:00+00') TO ('${endIso} 00:00:00+00')`
          )
        ),
      `bootstrap_${snapsPart}`
    )
  }

  yield* Effect.logInfo("Watch read-model tables verified")
}).pipe(Effect.withSpan("db.bootstrapWatchTables"))
