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
  AssetClass,
  ChartPhase,
  ChartTimeframe,
  FavoriteSession,
  LivePlatform,
  Locale,
  NotificationCategory,
  PeriodReviewSummary,
  PlanBias,
  PlanChartItem,
  PlanPeriodType,
  PlanReviewOutcome,
  ReminderPreferences,
  ResourceType,
  ReviewRitualPeriodType,
  ReviewStatus,
  ThemeMode,
  TradeDirection,
  TradeMetadata,
  TradingRuleItem,
  TradingStyle
} from "@phark/shared"

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    locale: text("locale").$type<Locale>().notNull().default("id"),
    theme: text("theme").$type<ThemeMode>().notNull().default("light"),
    discordUserId: text("discord_user_id").unique(),
    discordUsername: text("discord_username"),
    telegramUserId: text("telegram_user_id").unique(),
    telegramUsername: text("telegram_username"),
    adminNote: text("admin_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("users_created_idx").on(table.createdAt.desc())]
)

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("sessions_user_idx").on(table.userId)]
)

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("accounts_user_idx").on(table.userId)]
)

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
})

export const telegramLinkCodes = pgTable(
  "telegram_link_codes",
  {
    code: text("code").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("telegram_link_codes_user_idx").on(table.userId)]
)

export const roles = pgTable("roles", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  priority: integer("priority").notNull().default(10),
  badgeTone: text("badge_tone")
    .$type<"neutral" | "ink" | "phi" | "profit">()
    .notNull()
    .default("neutral"),
  isDefault: boolean("is_default").notNull().default(false),
  isSystem: boolean("is_system").notNull().default(false),
  isMentor: boolean("is_mentor").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  discordRoleIds: text("discord_role_ids").array().notNull().default([]),
  telegramChatIds: text("telegram_chat_ids").array().notNull().default([]),
  broadcastDiscordChannelId: text("broadcast_discord_channel_id"),
  broadcastTelegramChatId: text("broadcast_telegram_chat_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
})

export const userRoles = pgTable(
  "user_roles",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedBy: text("assigned_by").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roleId] }),
    index("user_roles_user_idx").on(table.userId),
    index("user_roles_role_idx").on(table.roleId)
  ]
)

export const roleSyncLogs = pgTable(
  "role_sync_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    roleId: text("role_id").references(() => roles.id, { onDelete: "set null" }),
    platform: text("platform").$type<"discord" | "telegram">().notNull(),
    action: text("action")
      .$type<
        "assign_role" | "revoke_role" | "invite_group" | "kick_group" | "broadcast" | "dm_notify"
      >()
      .notNull(),
    status: text("status").$type<"pending" | "synced" | "failed">().notNull().default("pending"),
    targetId: text("target_id"),
    message: text("message").notNull(),
    errorDetail: text("error_detail"),
    attempts: integer("attempts").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true })
  },
  (table) => [
    index("role_sync_logs_status_idx").on(table.status, table.createdAt),
    index("role_sync_logs_user_created_idx").on(table.userId, table.createdAt.desc())
  ]
)

export const botJobs = pgTable(
  "bot_jobs",
  {
    id: text("id").primaryKey(),
    type: text("type")
      .$type<
        | "sync_user_roles"
        | "broadcast_resource"
        | "broadcast_daily_quest"
        | "remind_live"
        | "notify_review"
        | "notify_milestone"
        | "remind_personal"
      >()
      .notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: text("status")
      .$type<"pending" | "processing" | "done" | "failed">()
      .notNull()
      .default("pending"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("bot_jobs_queue_idx").on(table.status, table.runAt)]
)

export const userGamificationProfiles = pgTable(
  "user_gamification_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    leaderboardOptIn: boolean("leaderboard_opt_in").notNull().default(true),
    publicProfileOptIn: boolean("public_profile_opt_in").notNull().default(false),
    publicHandle: text("public_handle"),
    bio: text("bio"),
    tradingStyle: text("trading_style").$type<TradingStyle>(),
    primarySymbols: text("primary_symbols").array().notNull().default([]),
    favoriteSession: text("favorite_session").$type<FavoriteSession>(),
    timezone: text("timezone").notNull().default("Asia/Jakarta"),
    tradingRules: jsonb("trading_rules").$type<TradingRuleItem[]>().notNull().default([]),
    reminderPreferences: jsonb("reminder_preferences").$type<ReminderPreferences>(),
    lastNotifiedRankLevel: integer("last_notified_rank_level").notNull().default(1),
    notifiedBadgeIds: text("notified_badge_ids").array().notNull().default([]),
    readResourceIds: text("read_resource_ids").array().notNull().default([]),
    resourceReadDates: jsonb("resource_read_dates")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex("user_gamification_profiles_handle_uidx")
      .on(sql`lower(${table.publicHandle})`)
      .where(sql`${table.publicHandle} IS NOT NULL`)
  ]
)

export const tradingPlaybooks = pgTable(
  "trading_playbooks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    summary: text("summary"),
    assetClass: text("asset_class").$type<AssetClass>(),
    setupType: text("setup_type"),
    entryCriteria: text("entry_criteria").notNull(),
    invalidationRules: text("invalidation_rules"),
    checklistItems: jsonb("checklist_items").$type<string[]>().notNull().default([]),
    exampleCharts: jsonb("example_charts").$type<PlanChartItem[]>().notNull().default([]),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("trading_playbooks_user_idx").on(table.userId, table.updatedAt.desc())
  ]
)

export const periodReviews = pgTable(
  "period_reviews",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    periodType: text("period_type").$type<ReviewRitualPeriodType>().notNull(),
    periodKey: text("period_key").notNull(),
    summaryJson: jsonb("summary_json").$type<PeriodReviewSummary>().notNull(),
    bestTradeId: text("best_trade_id"),
    worstTradeId: text("worst_trade_id"),
    biggestLesson: text("biggest_lesson").notNull(),
    keepDoing: text("keep_doing"),
    stopDoing: text("stop_doing"),
    nextFocus: text("next_focus"),
    submittedToMentor: boolean("submitted_to_mentor").notNull().default(false),
    mentorFeedback: text("mentor_feedback"),
    mentorReviewedAt: timestamp("mentor_reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex("period_reviews_user_period_uidx").on(
      table.userId,
      table.periodType,
      table.periodKey
    )
  ]
)

export const userNotifications = pgTable(
  "user_notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text("category").$type<NotificationCategory>().notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    actionPath: text("action_path"),
    dedupeKey: text("dedupe_key"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("user_notifications_user_created_idx").on(table.userId, table.createdAt.desc()),
    uniqueIndex("user_notifications_dedupe_uidx")
      .on(table.userId, table.dedupeKey)
      .where(sql`${table.dedupeKey} IS NOT NULL`),
    index("user_notifications_unread_idx")
      .on(table.userId)
      .where(sql`${table.readAt} IS NULL`)
  ]
)

export const tradingPlans = pgTable(
  "trading_plans",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    periodType: text("period_type").$type<PlanPeriodType>().notNull(),
    periodKey: text("period_key").notNull(),
    assetClass: text("asset_class").$type<AssetClass>().notNull(),
    symbol: text("symbol").notNull(),
    bias: text("bias").$type<PlanBias>().notNull(),
    narrative: text("narrative").notNull(),
    keyLevels: text("key_levels"),
    invalidation: text("invalidation"),
    executionTrigger: text("execution_trigger"),
    charts: jsonb("charts").$type<PlanChartItem[]>().notNull().default([]),
    parentPlanId: text("parent_plan_id"),
    version: integer("version").notNull().default(1),
    reviewOutcome: text("review_outcome").$type<PlanReviewOutcome>().notNull().default("pending"),
    reviewNotes: text("review_notes"),
    afterCharts: jsonb("after_charts").$type<PlanChartItem[]>().notNull().default([]),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("trading_plans_user_period_idx").on(table.userId, table.periodType, table.periodKey),
    index("trading_plans_period_symbol_idx").on(table.periodType, table.periodKey, table.symbol),
    index("trading_plans_period_outcome_idx").on(
      table.periodType,
      table.periodKey,
      table.reviewOutcome
    ),
    index("trading_plans_user_updated_idx").on(
      table.userId,
      table.periodKey.desc(),
      table.updatedAt.desc()
    ),
    index("trading_plans_period_updated_idx").on(
      table.periodType,
      table.periodKey,
      table.updatedAt.desc()
    )
  ]
)

export const tradingPlanRevisions = pgTable(
  "trading_plan_revisions",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id")
      .notNull()
      .references(() => tradingPlans.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    reason: text("reason").notNull(),
    previousBias: text("previous_bias").$type<PlanBias>().notNull(),
    nextBias: text("next_bias").$type<PlanBias>().notNull(),
    previousKeyLevels: text("previous_key_levels"),
    nextKeyLevels: text("next_key_levels"),
    previousTrigger: text("previous_trigger"),
    nextTrigger: text("next_trigger"),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("trading_plan_revisions_plan_idx").on(table.planId, table.version),
    index("trading_plan_revisions_plan_version_desc_idx").on(table.planId, table.version.desc())
  ]
)

export const weeklyChallenges = pgTable(
  "weekly_challenges",
  {
    id: text("id").primaryKey(),
    weekKey: text("week_key").notNull(),
    slug: text("slug").notNull(),
    titleId: text("title_id").notNull(),
    titleEn: text("title_en").notNull(),
    descriptionId: text("description_id").notNull(),
    descriptionEn: text("description_en").notNull(),
    ruleType: text("rule_type").notNull(),
    target: integer("target").notNull(),
    difficulty: text("difficulty").$type<"standard" | "hard" | "sovereign">().notNull().default("standard"),
    rewardPoints: integer("reward_points").notNull().default(120),
    isSystem: boolean("is_system").notNull().default(true),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("weekly_challenges_week_idx").on(table.weekKey, table.createdAt)]
)

export const weeklyChallengeParticipants = pgTable(
  "weekly_challenge_participants",
  {
    challengeId: text("challenge_id")
      .notNull()
      .references(() => weeklyChallenges.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true })
  },
  (table) => [
    primaryKey({ columns: [table.challengeId, table.userId] }),
    index("weekly_challenge_participants_user_idx").on(table.userId, table.challengeId)
  ]
)

export const tradeJournals = pgTable(
  "trade_journals",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assetClass: text("asset_class").$type<AssetClass>().notNull(),
    symbol: text("symbol").notNull(),
    direction: text("direction").$type<TradeDirection>().notNull(),
    entryPrice: doublePrecision("entry_price").notNull(),
    stopLoss: doublePrecision("stop_loss"),
    takeProfit: doublePrecision("take_profit"),
    exitPrice: doublePrecision("exit_price"),
    riskAmount: doublePrecision("risk_amount"),
    netPnl: doublePrecision("net_pnl"),
    fees: doublePrecision("fees"),
    rMultiple: doublePrecision("r_multiple"),
    positionSize: doublePrecision("position_size"),
    sizeUnit: text("size_unit"),
    contractMultiplier: doublePrecision("contract_multiplier"),
    notionalValue: doublePrecision("notional_value"),
    riskPercent: doublePrecision("risk_percent"),
    accountEquityAtEntry: doublePrecision("account_equity_at_entry"),
    initialStopLoss: doublePrecision("initial_stop_loss"),
    currency: text("currency").$type<"USD" | "IDR">().notNull().default("USD"),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    setupTags: text("setup_tags").array().notNull().default([]),
    emotion: text("emotion"),
    notes: text("notes"),
    metadata: jsonb("metadata").$type<TradeMetadata>().notNull(),
    reviewStatus: text("review_status").$type<ReviewStatus>().notNull().default("private"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("trade_journals_user_idx").on(table.userId, table.openedAt),
    index("trade_journals_user_opened_desc_idx").on(table.userId, table.openedAt.desc()),
    index("trade_journals_user_asset_opened_idx").on(
      table.userId,
      table.assetClass,
      table.openedAt.desc()
    ),
    index("trade_journals_review_idx").on(table.reviewStatus, table.submittedAt),
    index("trade_journals_review_submitted_desc_idx").on(
      table.reviewStatus,
      table.submittedAt.desc()
    )
  ]
)

export const tradeJournalCharts = pgTable(
  "trade_journal_charts",
  {
    id: text("id").primaryKey(),
    journalId: text("journal_id")
      .notNull()
      .references(() => tradeJournals.id, { onDelete: "cascade" }),
    timeframe: text("timeframe").$type<ChartTimeframe>().notNull(),
    customTimeframe: text("custom_timeframe"),
    phase: text("phase").$type<ChartPhase>().notNull().default("htf"),
    imageUrl: text("image_url").notNull(),
    thumbUrl: text("thumb_url").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    caption: text("caption"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("trade_journal_charts_journal_idx").on(table.journalId, table.sortOrder)]
)

export const tradeReviews = pgTable(
  "trade_reviews",
  {
    id: text("id").primaryKey(),
    journalId: text("journal_id")
      .notNull()
      .references(() => tradeJournals.id, { onDelete: "cascade" }),
    mentorId: text("mentor_id").references(() => users.id, { onDelete: "set null" }),
    feedbackMarkdown: text("feedback_markdown").notNull(),
    disciplineScore: integer("discipline_score").notNull(),
    mistakeTags: text("mistake_tags").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("trade_reviews_journal_created_idx").on(table.journalId, table.createdAt.desc()),
    index("trade_reviews_mentor_idx").on(table.mentorId, table.createdAt.desc())
  ]
)

export const resources = pgTable(
  "resources",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    summary: text("summary"),
    type: text("type").$type<ResourceType>().notNull(),
    category: text("category").notNull(),
    assetClass: text("asset_class").$type<AssetClass>(),
    contentMarkdown: text("content_markdown"),
    externalUrl: text("external_url"),
    fileUrl: text("file_url"),
    allowedRoleIds: text("allowed_role_ids").array().notNull().default([]),
    isPublished: boolean("is_published").notNull().default(true),
    announcedAt: timestamp("announced_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("resources_published_created_idx").on(table.isPublished, table.createdAt.desc())]
)

export const liveSessions = pgTable(
  "live_sessions",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    mentorName: text("mentor_name").notNull(),
    assetClass: text("asset_class").$type<AssetClass>(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    platform: text("platform").$type<LivePlatform>().notNull().default("discord_stage"),
    joinUrl: text("join_url").notNull(),
    recordingUrl: text("recording_url"),
    allowedRoleIds: text("allowed_role_ids").array().notNull().default([]),
    reminder1hSentAt: timestamp("reminder_1h_sent_at", { withTimezone: true }),
    reminderStartSentAt: timestamp("reminder_start_sent_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("live_sessions_starts_idx").on(table.startsAt)]
)

export const telegramReminders = pgTable(
  "telegram_reminders",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    chatId: text("chat_id").notNull(),
    threadId: integer("thread_id"),
    isCommunity: boolean("is_community").notNull().default(false),
    enabled: boolean("enabled").notNull().default(true),
    hourWib: integer("hour_wib").notNull().default(20),
    lastSentDayKey: text("last_sent_day_key"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("telegram_reminders_hour_idx").on(table.enabled, table.hourWib)]
)

export const telegramSchedulerSettings = pgTable("telegram_scheduler_settings", {
  id: text("id").primaryKey(),
  targetChatId: text("target_chat_id"),
  targetThreadId: integer("target_thread_id"),
  weeklyReportEnabled: boolean("weekly_report_enabled").notNull().default(true),
  weeklyReportDay: integer("weekly_report_day").notNull().default(0),
  weeklyReportHourWib: integer("weekly_report_hour_wib").notNull().default(20),
  challengeAnnounceEnabled: boolean("challenge_announce_enabled").notNull().default(true),
  challengeAnnounceHourWib: integer("challenge_announce_hour_wib").notNull().default(8),
  newsAlertEnabled: boolean("news_alert_enabled").notNull().default(true),
  newsAlertMinutesBefore: integer("news_alert_minutes_before").notNull().default(30),
  newsAlertCurrencies: text("news_alert_currencies")
    .array()
    .notNull()
    .default(["USD", "EUR", "GBP", "JPY", "AUD", "CAD"]),
  dailyReminderEnabled: boolean("daily_reminder_enabled").notNull().default(true),
  updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
})

export const telegramSchedulerRuns = pgTable("telegram_scheduler_runs", {
  runKey: text("run_key").primaryKey(),
  jobType: text("job_type").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  meta: jsonb("meta").$type<Record<string, unknown>>()
})

export const adminAuditLogs = pgTable(
  "admin_audit_logs",
  {
    id: text("id").primaryKey(),
    actorUserId: text("actor_user_id").notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("admin_audit_logs_created_idx").on(table.createdAt),
    index("admin_audit_logs_created_desc_idx").on(table.createdAt.desc()),
    index("admin_audit_logs_actor_idx").on(table.actorUserId)
  ]
)

export * from "./passkeySchema"
export * from "./watchSchema"
export * from "./questSchema"
