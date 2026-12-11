import {
  pgTable,
  text,
  boolean,
  timestamp,
  integer,
  doublePrecision,
  jsonb,
  primaryKey,
  index,
  uniqueIndex
} from "drizzle-orm/pg-core"
import {
  DEFAULT_WATCHLIST,
  type WatchAlertChannel,
  type WatchAlertDirection,
  type WatchAlertRuleConfig,
  type WatchAlertRuleType,
  type WatchAlertSeverity,
  type WatchDomainName,
  type WatchSyncStatus,
  type WatchTimezone,
  type WatchUiMode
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

export const watchPreviewSnapshots = pgTable("watch_preview_snapshots", {
  key: text("key").primaryKey(),
  payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
  frozenAsOf: text("frozen_as_of").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
})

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
    releaseTs: text("release_ts"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.seriesId, table.ts, table.vintageTs] }),
    index("watch_series_history_sid_ts_idx").on(table.seriesId, table.ts),
    index("watch_series_history_vintage_sid_ts_desc_idx").on(
      table.vintageTs,
      table.seriesId,
      table.ts.desc()
    )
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
    index("watch_domain_raw_lookup_idx").on(table.domain, table.entityKey, table.recordTs),
    index("watch_domain_raw_domain_ts_idx").on(table.domain, table.recordTs),
    index("watch_domain_raw_domain_entity_ts_desc_idx").on(
      table.domain,
      table.entityKey,
      table.recordTs.desc()
    ),
    index("watch_domain_raw_domain_ts_desc_idx").on(table.domain, table.recordTs.desc())
  ]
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
  (table) => [
    index("watch_news_intel_pub_idx").on(table.publishedAt),
    index("watch_news_intel_assets_gin_idx").using("gin", table.assetsJson)
  ]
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
    .default([...DEFAULT_WATCHLIST]),
  cfdOffsetsJson: jsonb("cfd_offsets_json").$type<Record<string, number>>().notNull().default({}),
  uiMode: text("ui_mode").$type<WatchUiMode>().notNull().default("beginner"),
  timezone: text("timezone").$type<WatchTimezone>().notNull().default("WIB"),
  layoutJson: jsonb("layout_json").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
})

export const watchAlertRules = pgTable(
  "watch_alert_rules",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ruleType: text("rule_type").$type<WatchAlertRuleType>().notNull(),
    symbol: text("symbol"),
    direction: text("direction").$type<WatchAlertDirection>().notNull().default("above"),
    threshold: doublePrecision("threshold"),
    channel: text("channel").$type<WatchAlertChannel>().notNull().default("in_app"),
    enabled: boolean("enabled").notNull().default(true),
    configJson: jsonb("config_json").$type<WatchAlertRuleConfig | null>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("watch_alert_rules_user_idx").on(table.userId, table.enabled)]
)

export const watchAlertHistory = pgTable(
  "watch_alert_history",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    severity: text("severity").$type<WatchAlertSeverity>().notNull().default("info"),
    symbol: text("symbol"),
    title: text("title").notNull(),
    detail: text("detail").notNull(),
    deliveredChannels: jsonb("delivered_channels").$type<string[]>().notNull().default(["in_app"]),
    dedupKey: text("dedup_key"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("watch_alert_history_user_created_idx").on(table.userId, table.createdAt),
    index("watch_alert_history_type_created_idx").on(table.eventType, table.createdAt),
    uniqueIndex("watch_alert_history_dedup_key_idx").on(table.dedupKey)
  ]
)

export const watchAlertReads = pgTable(
  "watch_alert_reads",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    alertId: text("alert_id")
      .notNull()
      .references(() => watchAlertHistory.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.alertId] }),
    index("watch_alert_reads_alert_idx").on(table.alertId)
  ]
)

export const watchApiTokens = pgTable(
  "watch_api_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    prefix: text("prefix").notNull(),
    scopes: jsonb("scopes").$type<string[]>().notNull().default(["quant:read"]),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("watch_api_tokens_user_idx").on(table.userId, table.createdAt)]
)
