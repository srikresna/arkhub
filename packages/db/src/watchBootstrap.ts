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
            CREATE TABLE IF NOT EXISTS watch_candles (
              symbol text NOT NULL,
              interval text NOT NULL,
              bar_ts_utc text NOT NULL,
              open double precision NOT NULL,
              high double precision NOT NULL,
              low double precision NOT NULL,
              close double precision NOT NULL,
              volume double precision,
              source text NOT NULL,
              updated_at timestamptz NOT NULL DEFAULT now(),
              PRIMARY KEY (symbol, interval, bar_ts_utc)
            )
          `),
        "bootstrapWatchCandles"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE TABLE IF NOT EXISTS watch_playbook_signals (
              signal_id text PRIMARY KEY,
              symbol text NOT NULL,
              horizon text NOT NULL,
              scenario_name text NOT NULL,
              direction text NOT NULL,
              status text NOT NULL,
              entry_price double precision,
              stop_loss double precision,
              tp1 double precision,
              tp2 double precision,
              mfe_r double precision,
              mae_r double precision,
              r_multiple double precision,
              as_of_utc text,
              payload_json jsonb NOT NULL,
              updated_at timestamptz NOT NULL DEFAULT now()
            )
          `),
        "bootstrapWatchPlaybookSignals"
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
            CREATE INDEX IF NOT EXISTS watch_domain_raw_lookup_idx
            ON watch_domain_raw (domain, entity_key, record_ts)
          `),
        "bootstrapWatchDomainRawIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_candles_sym_int_ts_idx
            ON watch_candles (symbol, interval, bar_ts_utc)
          `),
        "bootstrapWatchCandlesIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_playbook_signals_sym_status_idx
            ON watch_playbook_signals (symbol, status)
          `),
        "bootstrapWatchPlaybookSignalsIdx"
      ),
      dbService.query(
        (db) =>
          db.execute(sql`
            CREATE INDEX IF NOT EXISTS watch_news_intel_pub_idx
            ON watch_news_intel (published_at)
          `),
        "bootstrapWatchNewsIntelIdx"
      )
    ],
    { concurrency: "unbounded" }
  )

  yield* Effect.logInfo("Watch read-model tables verified")
}).pipe(Effect.withSpan("db.bootstrapWatchTables"))
