import {
  pgTable,
  text,
  timestamp,
  integer,
  doublePrecision,
  jsonb,
  primaryKey,
  index
} from "drizzle-orm/pg-core"
import type {
  WatchCandleInterval,
  WatchDomainName,
  WatchSyncStatus,
  WatchTimezone,
  WatchUiMode
} from "@phark/shared"
import { users } from "./schema"

export const watchSnapshots = pgTable(
  "watch_snapshots",
  {
    key: text("key").primaryKey(),
    category: text("category").notNull(),
    symbol: text("symbol"),
    asOfUtc: text("as_of_utc"),
    sourceTsUtc: text("source_ts_utc"),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
    payloadHash: text("payload_hash").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("watch_snapshots_cat_sym_idx").on(table.category, table.symbol)]
)

export const watchSeriesMeta = pgTable(
  "watch_series_meta",
  {
    seriesId: text("series_id").primaryKey(),
    name: text("name").notNull(),
    block: text("block").notNull(),
    tier: integer("tier").notNull().default(2),
    unit: text("unit").notNull(),
    valueFormat: text("value_format").notNull(),
    freq: text("freq").notNull(),
    primarySource: text("primary_source").notNull(),
    expectedStart: text("expected_start"),
    metaJson: jsonb("meta_json").$type<Record<string, unknown>>(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("watch_series_meta_block_idx").on(table.block, table.tier)]
)

export const watchSeriesHistory = pgTable(
  "watch_series_history",
  {
    seriesId: text("series_id").notNull(),
    ts: text("ts").notNull(),
    vintageTs: text("vintage_ts").notNull().default("realtime"),
    value: doublePrecision("value").notNull(),
    source: text("source").notNull(),
    fetchedAt: text("fetched_at"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.seriesId, table.ts, table.vintageTs] }),
    index("watch_series_history_sid_ts_idx").on(table.seriesId, table.ts)
  ]
)

export const watchDomainRaw = pgTable(
  "watch_domain_raw",
  {
    domain: text("domain").$type<WatchDomainName>().notNull(),
    entityKey: text("entity_key").notNull(),
    recordTs: text("record_ts").notNull(),
    subKey: text("sub_key").notNull().default(""),
    source: text("source").notNull(),
    fetchedAt: text("fetched_at"),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.domain, table.entityKey, table.recordTs, table.subKey] }),
    index("watch_domain_raw_lookup_idx").on(table.domain, table.entityKey, table.recordTs)
  ]
)

export const watchCandles = pgTable(
  "watch_candles",
  {
    symbol: text("symbol").notNull(),
    interval: text("interval").$type<WatchCandleInterval>().notNull(),
    barTsUtc: text("bar_ts_utc").notNull(),
    open: doublePrecision("open").notNull(),
    high: doublePrecision("high").notNull(),
    low: doublePrecision("low").notNull(),
    close: doublePrecision("close").notNull(),
    volume: doublePrecision("volume"),
    source: text("source").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.symbol, table.interval, table.barTsUtc] }),
    index("watch_candles_sym_int_ts_idx").on(table.symbol, table.interval, table.barTsUtc)
  ]
)

export const watchPlaybookSignals = pgTable(
  "watch_playbook_signals",
  {
    signalId: text("signal_id").primaryKey(),
    symbol: text("symbol").notNull(),
    horizon: text("horizon").notNull(),
    scenarioName: text("scenario_name").notNull(),
    direction: text("direction").notNull(),
    status: text("status").notNull(),
    entryPrice: doublePrecision("entry_price"),
    stopLoss: doublePrecision("stop_loss"),
    tp1: doublePrecision("tp1"),
    tp2: doublePrecision("tp2"),
    mfeR: doublePrecision("mfe_r"),
    maeR: doublePrecision("mae_r"),
    rMultiple: doublePrecision("r_multiple"),
    asOfUtc: text("as_of_utc"),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("watch_playbook_signals_sym_status_idx").on(table.symbol, table.status)]
)

export const watchNewsIntel = pgTable(
  "watch_news_intel",
  {
    newsId: text("news_id").primaryKey(),
    publishedAt: text("published_at").notNull(),
    source: text("source").notNull(),
    title: text("title").notNull(),
    url: text("url"),
    assetsJson: jsonb("assets_json").$type<string[]>().notNull().default([]),
    sentimentScore: doublePrecision("sentiment_score"),
    impactLevel: text("impact_level"),
    summary: text("summary"),
    dimensionsJson: jsonb("dimensions_json").$type<Record<string, unknown>>(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("watch_news_intel_pub_idx").on(table.publishedAt)]
)

export const watchSyncState = pgTable("watch_sync_state", {
  streamKey: text("stream_key").primaryKey(),
  lastSyncUtc: text("last_sync_utc").notNull(),
  sourceTsUtc: text("source_ts_utc"),
  rowsUpserted: integer("rows_upserted").notNull().default(0),
  status: text("status").$type<WatchSyncStatus>().notNull().default("ok"),
  detail: text("detail"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
})

export const watchUserPreferences = pgTable("watch_user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  watchlistJson: jsonb("watchlist_json")
    .$type<string[]>()
    .notNull()
    .default(["XAUUSD", "XAGUSD", "EURUSD", "BTCUSD", "ETHUSD", "CL1"]),
  cfdOffsetsJson: jsonb("cfd_offsets_json").$type<Record<string, number>>().notNull().default({}),
  uiMode: text("ui_mode").$type<WatchUiMode>().notNull().default("beginner"),
  timezone: text("timezone").$type<WatchTimezone>().notNull().default("WIB"),
  layoutJson: jsonb("layout_json").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
})
