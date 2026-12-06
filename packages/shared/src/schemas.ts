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

export const PlanChartItemSchema = Schema.Struct({
  imageUrl: Schema.String,
  thumbUrl: Schema.String,
  timeframe: Schema.optional(Schema.String),
  caption: Schema.optional(Schema.NullOr(Schema.String)),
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

export const TradeMetadataSchema = Schema.Struct({
  market: Schema.optional(Schema.Literal("futures")),
  bias: Schema.optional(Schema.String),
  narrative: Schema.optional(Schema.String),
  confluence: Schema.optional(Schema.String),
  executionPsychology: Schema.optional(Schema.String),
  postExecutionNotes: Schema.optional(Schema.String),
  dailyPlanId: Schema.optional(Schema.String),
  planAdherence: Schema.optional(PlanAdherenceSchema),
  planAdherenceNote: Schema.optional(Schema.String),
  share: Schema.optional(TradeShareConfigSchema),
  watchSnapshot: Schema.optional(Schema.NullOr(TradeWatchSnapshotSchema))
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
  customTimeframe: Schema.optional(Schema.String),
  phase: ChartPhaseSchema,
  imageUrl: Schema.String,
  thumbUrl: Schema.String,
  width: Schema.Number.pipe(Schema.finite()),
  height: Schema.Number.pipe(Schema.finite()),
  sizeBytes: Schema.Number.pipe(Schema.finite()),
  caption: Schema.optional(Schema.String),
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
  "structured_plans_week"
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
