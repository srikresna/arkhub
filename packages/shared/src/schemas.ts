import { Schema } from "effect"

export const AssetClassSchema = Schema.Literal(
  "forex",
  "commodities",
  "indices",
  "crypto"
)
export type AssetClass = typeof AssetClassSchema.Type

export const ASSET_CLASSES: readonly AssetClass[] = [
  "forex",
  "commodities",
  "indices",
  "crypto"
] as const

export function formatAssetClassLabel(assetClass: string, locale: "id" | "en" = "en"): string {
  if (assetClass === "forex") return "Forex Futures"
  if (assetClass === "commodities") return "Commodities Futures"
  if (assetClass === "indices") return "Indices Futures"
  if (assetClass === "crypto") return "Crypto Futures"
  if (assetClass === "forex_commodities") {
    return locale === "id" ? "Forex & Commodities" : "Forex & Commodities"
  }
  return assetClass
}

export const TradeMarketSchema = Schema.Literal(
  "futures",
  "forex",
  "crypto",
  "commodities",
  "indices"
)
export type TradeMarket = typeof TradeMarketSchema.Type

export function resolveDefaultTradeMarket(assetClass: AssetClass | string): TradeMarket {
  const norm = String(assetClass ?? "").trim().toLowerCase()
  if (norm === "forex") return "forex"
  if (norm === "crypto") return "crypto"
  if (norm === "commodities") return "commodities"
  if (norm === "indices") return "indices"
  return "futures"
}

export const TradeDirectionSchema = Schema.Literal("long", "short")
export type TradeDirection = typeof TradeDirectionSchema.Type

export const ReviewStatusSchema = Schema.Literal("private", "submitted", "reviewed")
export type ReviewStatus = typeof ReviewStatusSchema.Type

export const ChartTimeframeSchema = Schema.Literal(
  "MN",
  "W1",
  "D1",
  "H4",
  "H1",
  "M30",
  "M15",
  "M5",
  "M1",
  "custom"
)
export type ChartTimeframe = typeof ChartTimeframeSchema.Type

export const ChartPhaseSchema = Schema.Literal("htf", "mtf", "ltf")
export type ChartPhase = typeof ChartPhaseSchema.Type

export const ResourceTypeSchema = Schema.Literal("article", "video", "pdf")
export type ResourceType = typeof ResourceTypeSchema.Type

export const LivePlatformSchema = Schema.Literal(
  "telegram",
  "discord_stage",
  "google_meet",
  "youtube_live",
  "zoom",
  "other"
)
export type LivePlatform = typeof LivePlatformSchema.Type

export const LocaleSchema = Schema.Literal("id", "en")
export type Locale = typeof LocaleSchema.Type

export const ThemeModeSchema = Schema.Literal("light", "dark")
export type ThemeMode = typeof ThemeModeSchema.Type

export const PlanPeriodTypeSchema = Schema.Literal("monthly", "weekly", "daily")
export type PlanPeriodType = typeof PlanPeriodTypeSchema.Type

export const PlanBiasSchema = Schema.Literal("bullish", "bearish", "neutral")
export type PlanBias = typeof PlanBiasSchema.Type

export const PlanReviewOutcomeSchema = Schema.Literal("pending", "valid", "invalidated", "no_trade")
export type PlanReviewOutcome = typeof PlanReviewOutcomeSchema.Type

export const PlanAdherenceSchema = Schema.Literal("aligned", "revised_plan", "off_plan", "no_plan")
export type PlanAdherence = typeof PlanAdherenceSchema.Type

export const TradingStyleSchema = Schema.Literal("scalper", "intraday", "swing", "position")
export type TradingStyle = typeof TradingStyleSchema.Type

export const FavoriteSessionSchema = Schema.Literal("asia", "london", "ny_am", "ny_pm")
export type FavoriteSession = typeof FavoriteSessionSchema.Type

export const TradingRuleItemSchema = Schema.Struct({
  id: Schema.String.pipe(Schema.minLength(1), Schema.maxLength(64)),
  text: Schema.String.pipe(Schema.minLength(2), Schema.maxLength(240)),
  category: Schema.optional(Schema.Literal("risk", "execution", "news", "psychology"))
})
export type TradingRuleItem = typeof TradingRuleItemSchema.Type

export const ReminderPreferencesSchema = Schema.Struct({
  killzone30m: Schema.Boolean,
  redNews30m: Schema.Boolean,
  liveSession30m: Schema.Boolean,
  mentorReview: Schema.Boolean,
  dailyPlanStreak: Schema.Boolean,
  channels: Schema.Struct({
    inApp: Schema.Boolean,
    telegram: Schema.Boolean,
    discord: Schema.Boolean
  }),
  dailyCheckInHourWib: Schema.Number.pipe(Schema.int(), Schema.between(0, 23))
})
export type ReminderPreferences = typeof ReminderPreferencesSchema.Type

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  killzone30m: true,
  redNews30m: true,
  liveSession30m: true,
  mentorReview: true,
  dailyPlanStreak: true,
  channels: {
    inApp: true,
    telegram: true,
    discord: true
  },
  dailyCheckInHourWib: 19
}

export const PUBLIC_HANDLE_RE = /^[a-z0-9][a-z0-9_-]{2,23}$/
export const MAX_BIO_LENGTH = 280
export const SAFE_CHART_URL_RE = /^\/media\/charts\/[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}\.webp$/

export const RESERVED_PUBLIC_HANDLES: ReadonlySet<string> = new Set([
  "admin",
  "administrator",
  "api",
  "app",
  "ark",
  "auth",
  "bot",
  "chart",
  "community",
  "desk",
  "docs",
  "help",
  "journal",
  "leaderboard",
  "login",
  "logout",
  "me",
  "mentor",
  "mentors",
  "mod",
  "moderator",
  "notifications",
  "official",
  "phark",
  "plan",
  "plans",
  "playbook",
  "playbooks",
  "profile",
  "public",
  "register",
  "root",
  "schedule",
  "sessions",
  "settings",
  "signin",
  "signup",
  "staff",
  "support",
  "system",
  "team",
  "watch"
])

export function resolveReminderPrefs(
  raw:
    | (Partial<Omit<ReminderPreferences, "channels">> & {
        readonly channels?: Partial<ReminderPreferences["channels"]>
      })
    | null
    | undefined
): ReminderPreferences {
  if (!raw) return DEFAULT_REMINDER_PREFERENCES
  return {
    killzone30m: raw.killzone30m ?? DEFAULT_REMINDER_PREFERENCES.killzone30m,
    redNews30m: raw.redNews30m ?? DEFAULT_REMINDER_PREFERENCES.redNews30m,
    liveSession30m: raw.liveSession30m ?? DEFAULT_REMINDER_PREFERENCES.liveSession30m,
    mentorReview: raw.mentorReview ?? DEFAULT_REMINDER_PREFERENCES.mentorReview,
    dailyPlanStreak: raw.dailyPlanStreak ?? DEFAULT_REMINDER_PREFERENCES.dailyPlanStreak,
    channels: {
      inApp: raw.channels?.inApp ?? DEFAULT_REMINDER_PREFERENCES.channels.inApp,
      telegram: raw.channels?.telegram ?? DEFAULT_REMINDER_PREFERENCES.channels.telegram,
      discord: raw.channels?.discord ?? DEFAULT_REMINDER_PREFERENCES.channels.discord
    },
    dailyCheckInHourWib:
      typeof raw.dailyCheckInHourWib === "number" && Number.isFinite(raw.dailyCheckInHourWib)
        ? Math.max(0, Math.min(23, Math.trunc(raw.dailyCheckInHourWib)))
        : DEFAULT_REMINDER_PREFERENCES.dailyCheckInHourWib
  }
}

export interface PeriodReviewSummary {
  totalTrades: number
  wins: number
  losses: number
  winrate: number
  netR: number
  netPnl: number
  netPnlByCurrency?: Record<string, number>
  planAdherencePct: number | null
  planAccuracyPct: number | null
  noTradeDays: number
  onPlanStats: {
    trades: number
    winrate: number | null
    totalR: number
  }
  offPlanStats: {
    trades: number
    winrate: number | null
    totalR: number
  }
  bestTrade: {
    id: string
    symbol: string
    direction: string
    rMultiple: number
    netPnl: number | null
    openedAt: string
  } | null
  worstTrade: {
    id: string
    symbol: string
    direction: string
    rMultiple: number
    netPnl: number | null
    openedAt: string
  } | null
  biggestOffPlan: {
    id: string
    symbol: string
    direction: string
    rMultiple: number | null
    netPnl: number | null
    note: string | null
    openedAt: string
  } | null
  playbookBreakdown: {
    id: string
    name: string
    trades: number
    wins: number
    winrate: number
    totalR: number
  }[]
}

export const NotificationCategorySchema = Schema.Literal(
  "mentor_review",
  "killzone",
  "news",
  "live_session",
  "daily_plan",
  "streak",
  "badge_unlock",
  "rank_up",
  "system"
)
export type NotificationCategory = typeof NotificationCategorySchema.Type

export const ReviewRitualPeriodTypeSchema = Schema.Literal("weekly", "monthly")
export type ReviewRitualPeriodType = typeof ReviewRitualPeriodTypeSchema.Type

export const PlanChartItemSchema = Schema.Struct({
  imageUrl: Schema.String.pipe(Schema.pattern(SAFE_CHART_URL_RE)),
  thumbUrl: Schema.String.pipe(Schema.pattern(SAFE_CHART_URL_RE)),
  timeframe: Schema.optional(Schema.String.pipe(Schema.maxLength(32))),
  caption: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(240)))),
  width: Schema.optional(Schema.Number.pipe(Schema.finite())),
  height: Schema.optional(Schema.Number.pipe(Schema.finite()))
})
export type PlanChartItem = typeof PlanChartItemSchema.Type

export const TradeShareConfigSchema = Schema.Struct({
  enabled: Schema.Boolean,
  slug: Schema.String,
  showPnl: Schema.optional(Schema.Boolean),
  showPsychology: Schema.optional(Schema.Boolean),
  showMentorReview: Schema.optional(Schema.Boolean),
  displayHandle: Schema.optional(Schema.String)
})
export type TradeShareConfig = typeof TradeShareConfigSchema.Type

export const TradeWatchSnapshotSchema = Schema.Struct({
  score20d: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  score1_5d: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  regimeScore: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  quadrant: Schema.optional(Schema.NullOr(Schema.String)),
  alignmentStatus: Schema.optional(Schema.NullOr(Schema.String)),
  divergenceClass: Schema.optional(Schema.NullOr(Schema.String)),
  walkforwardStatus: Schema.optional(Schema.NullOr(Schema.String)),
  vetoActive: Schema.optional(Schema.NullOr(Schema.Boolean)),
  recommendedScale: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  fairValueZ: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  stretch20Atr: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  capturedAt: Schema.optional(Schema.NullOr(Schema.String))
})
export type TradeWatchSnapshot = typeof TradeWatchSnapshotSchema.Type

const FiniteOrNull = Schema.NullOr(Schema.Number.pipe(Schema.finite()))

export const TradeDeskSnapshotSchema = Schema.Struct({
  v: Schema.Literal(1),
  deskId: Schema.String.pipe(Schema.maxLength(16)),
  capturedAt: Schema.String,
  source: Schema.Literal("TERMINAL_DESK", "SERVER_TAPE"),
  tone: Schema.NullOr(Schema.Literal("GO", "CAUTION", "STOP", "OFF")),
  reasonCodes: Schema.Array(Schema.String.pipe(Schema.maxLength(64))).pipe(Schema.maxItems(24)),
  sizeScalar: FiniteOrNull,
  swingBucket: Schema.NullOr(Schema.String.pipe(Schema.maxLength(32))),
  swingDirection: Schema.NullOr(Schema.Literal("LONG", "SHORT", "FLAT")),
  riskGate: Schema.NullOr(Schema.String.pipe(Schema.maxLength(32))),
  minutesToNextEvent: FiniteOrNull,
  price: FiniteOrNull,
  priceSource: Schema.NullOr(Schema.String.pipe(Schema.maxLength(32))),
  changeSigma: FiniteOrNull,
  rangeUsedPct: FiniteOrNull,
  rangeBucket: Schema.NullOr(Schema.String.pipe(Schema.maxLength(16))),
  openLocation: Schema.NullOr(Schema.String.pipe(Schema.maxLength(16))),
  liveStatus: Schema.Array(Schema.String.pipe(Schema.maxLength(32))).pipe(Schema.maxItems(16))
})
export type TradeDeskSnapshot = typeof TradeDeskSnapshotSchema.Type

export const TradeMetadataSchema = Schema.Struct({
  market: Schema.optional(TradeMarketSchema),
  bias: Schema.optional(Schema.String),
  narrative: Schema.optional(Schema.String),
  confluence: Schema.optional(Schema.String),
  executionPsychology: Schema.optional(Schema.String),
  postExecutionNotes: Schema.optional(Schema.String),
  dailyPlanId: Schema.optional(Schema.String),
  planAdherence: Schema.optional(PlanAdherenceSchema),
  planAdherenceNote: Schema.optional(Schema.String),
  playbookId: Schema.optional(Schema.String),
  playbookChecklistChecked: Schema.optional(Schema.Array(Schema.String)),
  tradingRulesChecked: Schema.optional(Schema.Array(Schema.String)),
  share: Schema.optional(TradeShareConfigSchema),
  watchSnapshot: Schema.optional(Schema.NullOr(TradeWatchSnapshotSchema)),
  deskSnapshot: Schema.optional(Schema.NullOr(TradeDeskSnapshotSchema))
}).pipe(
  Schema.filter((meta) => {
    const hasDailyPlan = Boolean(meta.dailyPlanId?.trim())
    if (
      !hasDailyPlan &&
      (meta.planAdherence === "aligned" ||
        meta.planAdherence === "revised_plan" ||
        meta.planAdherence === "off_plan")
    ) {
      return "A linked Daily Plan is required before selecting plan adherence."
    }
    if (hasDailyPlan && meta.planAdherence === "no_plan") {
      return "Cannot mark plan adherence as no_plan when a Daily Plan is linked."
    }
    return true
  })
)
export type TradeMetadata = typeof TradeMetadataSchema.Type

export const TradeChartInputSchema = Schema.Struct({
  id: Schema.optional(Schema.String),
  timeframe: ChartTimeframeSchema,
  customTimeframe: Schema.optional(Schema.String.pipe(Schema.maxLength(32))),
  phase: ChartPhaseSchema,
  imageUrl: Schema.String.pipe(Schema.pattern(SAFE_CHART_URL_RE)),
  thumbUrl: Schema.String.pipe(Schema.pattern(SAFE_CHART_URL_RE)),
  width: Schema.Number.pipe(Schema.finite()),
  height: Schema.Number.pipe(Schema.finite()),
  sizeBytes: Schema.Number.pipe(Schema.finite()),
  caption: Schema.optional(Schema.String.pipe(Schema.maxLength(240))),
  sortOrder: Schema.Number.pipe(Schema.finite())
})
export type TradeChartInput = typeof TradeChartInputSchema.Type

export const CreateTradeSchema = Schema.Struct({
  assetClass: AssetClassSchema,
  symbol: Schema.String.pipe(Schema.minLength(1), Schema.maxLength(32)),
  direction: TradeDirectionSchema,
  entryPrice: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  stopLoss: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  takeProfit: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  exitPrice: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  riskAmount: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  fees: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  currency: Schema.optional(Schema.NullOr(Schema.Literal("USD", "IDR"))),
  openedAt: Schema.optional(Schema.NullOr(Schema.String)),
  closedAt: Schema.optional(Schema.NullOr(Schema.String)),
  positionSize: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  sizeUnit: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(32)))),
  contractMultiplier: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  notionalValue: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  riskPercent: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  accountEquityAtEntry: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  initialStopLoss: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  rMultiple: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  netPnl: Schema.optional(Schema.NullOr(Schema.Number.pipe(Schema.finite()))),
  setupTags: Schema.optional(Schema.Array(Schema.String)),
  metadata: TradeMetadataSchema,
  submitForReview: Schema.optional(Schema.Boolean),
  charts: Schema.optional(Schema.Array(TradeChartInputSchema))
})
export type CreateTradeInput = typeof CreateTradeSchema.Type

export const CreateRoleSchema = Schema.Struct({
  slug: Schema.String.pipe(Schema.minLength(2), Schema.maxLength(40)),
  name: Schema.String.pipe(Schema.minLength(2), Schema.maxLength(64)),
  description: Schema.optional(Schema.NullOr(Schema.String)),
  priority: Schema.Number.pipe(Schema.finite(), Schema.int()),
  badgeTone: Schema.optional(Schema.Literal("neutral", "ink", "phi", "profit")),
  isDefault: Schema.optional(Schema.Boolean),
  isSystem: Schema.optional(Schema.Boolean),
  isMentor: Schema.optional(Schema.Boolean),
  isAdmin: Schema.optional(Schema.Boolean),
  discordRoleIds: Schema.optional(Schema.Array(Schema.String)),
  telegramChatIds: Schema.optional(Schema.Array(Schema.String)),
  broadcastDiscordChannelId: Schema.optional(Schema.NullOr(Schema.String)),
  broadcastTelegramChatId: Schema.optional(Schema.NullOr(Schema.String))
})
export type CreateRoleInput = typeof CreateRoleSchema.Type

export const CreateResourceSchema = Schema.Struct({
  title: Schema.String.pipe(Schema.minLength(2), Schema.maxLength(160)),
  summary: Schema.optional(Schema.NullOr(Schema.String)),
  type: ResourceTypeSchema,
  category: Schema.String.pipe(Schema.minLength(1), Schema.maxLength(64)),
  assetClass: Schema.optional(Schema.NullOr(AssetClassSchema)),
  contentMarkdown: Schema.optional(Schema.NullOr(Schema.String)),
  externalUrl: Schema.optional(Schema.NullOr(Schema.String)),
  fileUrl: Schema.optional(Schema.NullOr(Schema.String)),
  allowedRoleIds: Schema.Array(Schema.String),
  announceOnPublish: Schema.optional(Schema.Boolean),
  isPublished: Schema.optional(Schema.Boolean)
})
export type CreateResourceInput = typeof CreateResourceSchema.Type

export const CreateLiveSessionSchema = Schema.Struct({
  title: Schema.String.pipe(Schema.minLength(2), Schema.maxLength(160)),
  description: Schema.optional(Schema.NullOr(Schema.String)),
  mentorName: Schema.String.pipe(Schema.minLength(1), Schema.maxLength(80)),
  assetClass: Schema.optional(Schema.NullOr(AssetClassSchema)),
  startsAt: Schema.String,
  endsAt: Schema.optional(Schema.NullOr(Schema.String)),
  platform: LivePlatformSchema,
  joinUrl: Schema.String.pipe(Schema.minLength(4)),
  recordingUrl: Schema.optional(Schema.NullOr(Schema.String)),
  allowedRoleIds: Schema.Array(Schema.String)
})
export type CreateLiveSessionInput = typeof CreateLiveSessionSchema.Type

export const MENTOR_MISTAKE_TAGS = [
  { id: "early_entry", labelId: "Entry Terlalu Cepat", labelEn: "Early Entry" },
  { id: "chasing_fomo", labelId: "Chasing / FOMO", labelEn: "Chasing / FOMO" },
  { id: "counter_htf", labelId: "Melawan HTF Bias", labelEn: "Counter-HTF" },
  { id: "moved_sl", labelId: "Geser Stop Loss", labelEn: "Moved SL" },
  { id: "news_gamble", labelId: "Trade Saat Red News", labelEn: "News Gamble" },
  { id: "over_risk", labelId: "Over-Risk / Over-Size", labelEn: "Over-Risk" },
  { id: "no_confirmation", labelId: "Tanpa Konfirmasi LTF", labelEn: "No Confirmation" },
  { id: "early_exit", labelId: "Close Terlalu Cepat", labelEn: "Early Exit" }
] as const

export const CreateReviewSchema = Schema.Struct({
  feedbackMarkdown: Schema.String.pipe(Schema.minLength(4)),
  disciplineScore: Schema.Number.pipe(Schema.int(), Schema.between(1, 5)),
  mistakeTags: Schema.optional(Schema.Array(Schema.String)),
  notifyMember: Schema.optional(Schema.Boolean)
})
export type CreateReviewInput = typeof CreateReviewSchema.Type


export const UpdatePreferencesSchema = Schema.Struct({
  locale: Schema.optional(LocaleSchema),
  theme: Schema.optional(ThemeModeSchema),
  name: Schema.optional(Schema.String.pipe(Schema.minLength(1), Schema.maxLength(80)))
})
export type UpdatePreferencesInput = typeof UpdatePreferencesSchema.Type

export const CreateTradingPlanSchema = Schema.Struct({
  periodType: PlanPeriodTypeSchema,
  periodKey: Schema.optional(Schema.String),
  assetClass: AssetClassSchema,
  symbol: Schema.String.pipe(Schema.minLength(1), Schema.maxLength(32)),
  bias: PlanBiasSchema,
  narrative: Schema.String.pipe(Schema.minLength(5)),
  keyLevels: Schema.optional(Schema.NullOr(Schema.String)),
  invalidation: Schema.optional(Schema.NullOr(Schema.String)),
  executionTrigger: Schema.optional(Schema.NullOr(Schema.String)),
  charts: Schema.optional(Schema.Array(PlanChartItemSchema)),
  parentPlanId: Schema.optional(Schema.NullOr(Schema.String))
})
export type CreateTradingPlanInput = typeof CreateTradingPlanSchema.Type

export const ReviseTradingPlanSchema = Schema.Struct({
  reason: Schema.String.pipe(Schema.minLength(3)),
  bias: PlanBiasSchema,
  narrative: Schema.String.pipe(Schema.minLength(1)),
  keyLevels: Schema.optional(Schema.NullOr(Schema.String)),
  invalidation: Schema.optional(Schema.NullOr(Schema.String)),
  executionTrigger: Schema.optional(Schema.NullOr(Schema.String)),
  charts: Schema.optional(Schema.Array(PlanChartItemSchema))
})
export type ReviseTradingPlanInput = typeof ReviseTradingPlanSchema.Type

export const ReviewTradingPlanSchema = Schema.Struct({
  reviewOutcome: Schema.Literal("valid", "invalidated", "no_trade"),
  reviewNotes: Schema.optional(Schema.NullOr(Schema.String)),
  beforeCharts: Schema.optional(Schema.Array(PlanChartItemSchema)),
  afterCharts: Schema.optional(Schema.Array(PlanChartItemSchema))
})
export type ReviewTradingPlanInput = typeof ReviewTradingPlanSchema.Type

export const WeeklyChallengeRuleTypeSchema = Schema.Literal(
  "no_off_plan_week",
  "disciplined_days_week",
  "valid_plans_week",
  "top_down_week",
  "sniper_rr_week",
  "no_trade_patience_week",
  "mentor_submit_week",
  "structured_plans_week",
  "chart_quest_week"
)

export const WeeklyChallengeDifficultySchema = Schema.Literal("standard", "hard", "sovereign")

export const CreateWeeklyChallengeSchema = Schema.Struct({
  weekKey: Schema.optional(Schema.String),
  titleId: Schema.String.pipe(Schema.minLength(3), Schema.maxLength(160)),
  titleEn: Schema.optional(Schema.String),
  descriptionId: Schema.String.pipe(Schema.minLength(5)),
  descriptionEn: Schema.optional(Schema.String),
  ruleType: WeeklyChallengeRuleTypeSchema,
  target: Schema.Number.pipe(Schema.finite()),
  difficulty: WeeklyChallengeDifficultySchema,
  rewardPoints: Schema.Number.pipe(Schema.finite())
})
export type CreateWeeklyChallengeInput = typeof CreateWeeklyChallengeSchema.Type

export const UpdateTraderProfileSchema = Schema.Struct({
  leaderboardOptIn: Schema.optional(Schema.Boolean),
  publicProfileOptIn: Schema.optional(Schema.Boolean),
  publicHandle: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(32)))),
  bio: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(280)))),
  tradingStyle: Schema.optional(Schema.NullOr(TradingStyleSchema)),
  primarySymbols: Schema.optional(
    Schema.Array(Schema.String.pipe(Schema.minLength(1), Schema.maxLength(24)))
  ),
  favoriteSession: Schema.optional(Schema.NullOr(FavoriteSessionSchema)),
  timezone: Schema.optional(Schema.String.pipe(Schema.minLength(2), Schema.maxLength(64))),
  tradingRules: Schema.optional(Schema.Array(TradingRuleItemSchema)),
  reminderPreferences: Schema.optional(ReminderPreferencesSchema)
})
export type UpdateTraderProfileInput = typeof UpdateTraderProfileSchema.Type

export const CreatePlaybookSchema = Schema.Struct({
  name: Schema.String.pipe(Schema.minLength(2), Schema.maxLength(120)),
  summary: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(500)))),
  assetClass: Schema.optional(Schema.NullOr(AssetClassSchema)),
  setupType: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(64)))),
  entryCriteria: Schema.String.pipe(Schema.minLength(3), Schema.maxLength(2000)),
  invalidationRules: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(1200)))),
  checklistItems: Schema.optional(
    Schema.Array(Schema.String.pipe(Schema.minLength(1), Schema.maxLength(220)))
  ),
  exampleCharts: Schema.optional(Schema.Array(PlanChartItemSchema)),
  isArchived: Schema.optional(Schema.Boolean)
})
export type CreatePlaybookInput = typeof CreatePlaybookSchema.Type

export const CreatePeriodReviewSchema = Schema.Struct({
  periodType: ReviewRitualPeriodTypeSchema,
  periodKey: Schema.String.pipe(Schema.minLength(6), Schema.maxLength(20)),
  bestTradeId: Schema.optional(Schema.NullOr(Schema.String)),
  worstTradeId: Schema.optional(Schema.NullOr(Schema.String)),
  biggestLesson: Schema.String.pipe(Schema.minLength(3), Schema.maxLength(2000)),
  keepDoing: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(1500)))),
  stopDoing: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(1500)))),
  nextFocus: Schema.optional(Schema.NullOr(Schema.String.pipe(Schema.maxLength(1500)))),
  submittedToMentor: Schema.optional(Schema.Boolean)
})
export type CreatePeriodReviewInput = typeof CreatePeriodReviewSchema.Type
