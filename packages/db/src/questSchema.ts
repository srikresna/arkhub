import { sql } from "drizzle-orm"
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
import type {
  QuestAction,
  QuestBlindPayload,
  QuestDifficulty,
  QuestKind,
  QuestOrderType,
  QuestOutcome,
  QuestSealedPayload,
  QuestSourceSurface,
  QuestStatus,
  QuestVisibility
} from "@phark/shared"
import { tradingPlaybooks, users } from "./schema"

export const chartQuestScenarios = pgTable(
  "chart_quest_scenarios",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    questNumber: integer("quest_number").unique(),
    kind: text("kind").$type<QuestKind>().notNull(),
    status: text("status").$type<QuestStatus>().notNull().default("draft"),
    visibility: text("visibility").$type<QuestVisibility>().notNull().default("public"),
    embedEnabled: boolean("embed_enabled").notNull().default(true),
    embedAllowedOrigins: jsonb("embed_allowed_origins").$type<string[] | null>(),
    title: text("title").notNull(),
    difficulty: text("difficulty").$type<QuestDifficulty>().notNull().default("standard"),
    activeDateKey: text("active_date_key"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    closesAt: timestamp("closes_at", { withTimezone: true }),
    blindPayload: jsonb("blind_payload").$type<QuestBlindPayload>().notNull(),
    sealedPayload: jsonb("sealed_payload").$type<QuestSealedPayload>().notNull(),
    createdByUserId: text("created_by_user_id").references(() => users.id, {
      onDelete: "set null"
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("chart_quest_scenarios_status_published_idx").on(
      table.status,
      table.publishedAt.desc()
    ),
    index("chart_quest_scenarios_kind_active_date_idx").on(table.kind, table.activeDateKey),
    uniqueIndex("chart_quest_scenarios_daily_date_uq")
      .on(table.activeDateKey)
      .where(sql`${table.kind} = 'daily' AND ${table.activeDateKey} IS NOT NULL`)
  ]
)

export const chartQuestAttempts = pgTable(
  "chart_quest_attempts",
  {
    id: text("id").primaryKey(),
    scenarioId: text("scenario_id")
      .notNull()
      .references(() => chartQuestScenarios.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    ipHash: text("ip_hash").notNull(),
    guestClaimTokenHash: text("guest_claim_token_hash").unique(),
    guestClaimExpiresAt: timestamp("guest_claim_expires_at", { withTimezone: true }),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    isVerifiedOfficial: boolean("is_verified_official").notNull().default(false),
    sourceSurface: text("source_surface").$type<QuestSourceSurface>().notNull(),
    embedHost: text("embed_host"),
    action: text("action").$type<QuestAction>().notNull(),
    orderType: text("order_type").$type<QuestOrderType | null>(),
    entryPriceRebased: doublePrecision("entry_price_rebased"),
    slPriceRebased: doublePrecision("sl_price_rebased"),
    tpPriceRebased: doublePrecision("tp_price_rebased"),
    plannedRr: doublePrecision("planned_rr"),
    confidencePct: integer("confidence_pct").notNull(),
    playbookTag: text("playbook_tag"),
    invalidationNote: text("invalidation_note"),
    timeframesViewed: jsonb("timeframes_viewed").$type<string[]>().notNull(),
    outcome: text("outcome").$type<QuestOutcome>().notNull(),
    simulatedR: doublePrecision("simulated_r").notNull(),
    maeR: doublePrecision("mae_r").notNull().default(0),
    mfeR: doublePrecision("mfe_r").notNull().default(0),
    brierScore: doublePrecision("brier_score"),
    processScore: integer("process_score").notNull(),
    calibrationScore: integer("calibration_score").notNull(),
    outcomeScore: integer("outcome_score").notNull(),
    compositeScore: integer("composite_score").notNull(),
    questPhiPoints: integer("quest_phi_points").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex("chart_quest_attempts_scenario_user_uq")
      .on(table.scenarioId, table.userId)
      .where(sql`${table.userId} IS NOT NULL`),
    index("chart_quest_attempts_leaderboard_idx").on(
      table.scenarioId,
      table.isVerifiedOfficial,
      table.compositeScore.desc(),
      table.brierScore.asc(),
      table.createdAt.asc()
    ),
    index("chart_quest_attempts_user_created_idx").on(table.userId, table.createdAt.desc()),
    index("chart_quest_attempts_scenario_ip_created_idx").on(
      table.scenarioId,
      table.ipHash,
      table.createdAt.desc()
    )
  ]
)

export const chartQuestDebriefComments = pgTable("chart_quest_debrief_comments", {
  id: text("id").primaryKey(),
  scenarioId: text("scenario_id")
    .notNull()
    .references(() => chartQuestScenarios.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  attemptId: text("attempt_id")
    .notNull()
    .references(() => chartQuestAttempts.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
})

export const chartQuestFunnelEvents = pgTable("chart_quest_funnel_events", {
  id: text("id").primaryKey(),
  scenarioId: text("scenario_id")
    .notNull()
    .references(() => chartQuestScenarios.id, { onDelete: "cascade" }),
  eventType: text("event_type")
    .$type<"view" | "start" | "submit" | "claim" | "register_converted">()
    .notNull(),
  sourceSurface: text("source_surface").notNull(),
  embedHost: text("embed_host"),
  utmSource: text("utm_source"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
})

export const playbookQuestStudyCases = pgTable(
  "playbook_quest_study_cases",
  {
    id: text("id").primaryKey(),
    playbookId: text("playbook_id")
      .notNull()
      .references(() => tradingPlaybooks.id, { onDelete: "cascade" }),
    attemptId: text("attempt_id")
      .notNull()
      .references(() => chartQuestAttempts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonNote: text("lesson_note").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex("playbook_quest_study_cases_playbook_attempt_uq").on(
      table.playbookId,
      table.attemptId
    )
  ]
)

export const chartQuestBuildRequests = pgTable("chart_quest_build_requests", {
  id: text("id").primaryKey(),
  requestedByUserId: text("requested_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  symbol: text("symbol").notNull(),
  cutoffUtc: timestamp("cutoff_utc", { withTimezone: true }).notNull(),
  horizonMinutes: integer("horizon_minutes").notNull().default(240),
  title: text("title").notNull(),
  slug: text("slug").notNull(),
  kind: text("kind").$type<QuestKind>().notNull().default("campaign"),
  mentorNote: text("mentor_note"),
  status: text("status")
    .$type<"pending" | "processing" | "completed" | "failed">()
    .notNull()
    .default("pending"),
  scenarioId: text("scenario_id").references(() => chartQuestScenarios.id, {
    onDelete: "set null"
  }),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
})

export const chartQuestCuratorViews = pgTable(
  "chart_quest_curator_views",
  {
    scenarioId: text("scenario_id")
      .notNull()
      .references(() => chartQuestScenarios.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.scenarioId, table.userId] })]
)
