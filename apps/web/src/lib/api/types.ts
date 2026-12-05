import type {
  AssetClass,
  ChartPhase,
  ChartTimeframe,
  GamificationSummary,
  LivePlatform,
  Locale,
  PlanBias,
  PlanChartItem,
  PlanPeriodType,
  PlanReviewOutcome,
  ResourceType,
  ReviewStatus,
  ThemeMode,
  TradeDirection,
  TradeMetadata,
  WeeklyChallengeDifficulty,
  WeeklyChallengeEvaluation,
  WeeklyChallengeRuleType
} from "@phark/shared"

export interface RoleRecord {
  id: string
  slug: string
  name: string
  description: string | null
  priority: number
  badgeTone: "neutral" | "ink" | "phi" | "profit"
  isDefault: boolean
  isSystem: boolean
  isMentor: boolean
  isAdmin: boolean
  discordRoleIds: string[]
  telegramChatIds: string[]
  broadcastDiscordChannelId: string | null
  broadcastTelegramChatId: string | null
}

export interface MeResponse {
  user: {
    id: string
    name: string
    email: string
    image: string | null
    locale: Locale
    theme: ThemeMode
    discordUserId: string | null
    discordUsername: string | null
    telegramUserId: string | null
    telegramUsername: string | null
    createdAt: string
  }
  roles: RoleRecord[]
  isAdmin: boolean
  isMentor: boolean
  discordOAuthEnabled: boolean
  telegramBotUsername: string
}

export interface TradeChartRecord {
  id: string
  journalId: string
  timeframe: ChartTimeframe
  customTimeframe: string | null
  phase: ChartPhase
  imageUrl: string
  thumbUrl: string
  width: number
  height: number
  sizeBytes: number
  caption: string | null
  sortOrder: number
}

export interface TradeRecord {
  id: string
  userId: string
  assetClass: AssetClass
  symbol: string
  direction: TradeDirection
  entryPrice: number
  stopLoss: number | null
  takeProfit: number | null
  exitPrice: number | null
  riskAmount: number | null
  netPnl: number | null
  fees: number | null
  rMultiple: number | null
  positionSize?: number | null
  sizeUnit?: string | null
  contractMultiplier?: number | null
  notionalValue?: number | null
  riskPercent?: number | null
  accountEquityAtEntry?: number | null
  initialStopLoss?: number | null
  currency: "USD" | "IDR"
  openedAt: string
  closedAt: string | null
  setupTags: string[]
  emotion: string | null
  notes: string | null
  metadata: TradeMetadata
  reviewStatus: ReviewStatus
  submittedAt: string | null
  chartCount?: number
  timeframes?: string[]
}

export interface TradeReviewRecord {
  id: string
  feedbackMarkdown: string
  disciplineScore: number
  createdAt: string
  mentorName: string | null
}

export interface PublicJournalResponse {
  trade: {
    id: string
    assetClass: AssetClass
    symbol: string
    direction: TradeDirection
    rMultiple: number | null
    netPnl: number | null
    openedAt: string
    setupTags: string[]
    reviewStatus: ReviewStatus
    thesis: {
      bias: string | null
      narrative: string | null
      confluence: string | null
      executionPsychology: string | null
      postExecutionNotes: string | null
    }
  }
  author: {
    handle: string
    image: string | null
    roleName: string
    roleBadgeTone: "neutral" | "ink" | "phi" | "profit"
  }
  charts: TradeChartRecord[]
  reviews: TradeReviewRecord[]
  share: {
    slug: string
    showPnl: boolean
    showPsychology: boolean
    showMentorReview: boolean
  }
}

export type LeaderboardCategory = "points" | "accuracy" | "best_rr" | "streak"

export interface LeaderboardEntry {
  position: number
  userId: string
  handle: string
  roleName: string
  roleBadgeTone: "neutral" | "ink" | "phi" | "profit"
  rankRoman: string
  rankName: string
  rankLevel: number
  points: number
  totalPhiPoints: number
  avgDisciplineScore: number | null
  dailyStreak: number
  longestDailyStreak: number
  weeklyStreak: number
  bestRMultiple: number | null
  planAccuracyPct: number | null
  validPlans: number
  reviewedPlans: number
  planAdherencePct: number | null
  unlockedBadges: number
  totalBadgeTiersUnlocked?: number
  maxTotalBadgeTiers?: number
  totalTrades: number
  isCurrentUser: boolean
}

export interface WeeklyChallengeParticipant {
  userId: string
  handle: string
  roleName: string
  roleBadgeTone: "neutral" | "ink" | "phi" | "profit"
  progress: number
  target: number
  completed: boolean
  disqualified: boolean
  joinedAt: string
  completedAt: string | null
  isCurrentUser: boolean
}

export interface WeeklyChallengeRecord {
  id: string
  weekKey: string
  slug: string
  titleId: string
  titleEn: string
  descriptionId: string
  descriptionEn: string
  ruleType: WeeklyChallengeRuleType
  target: number
  difficulty: WeeklyChallengeDifficulty
  rewardPoints: number
  isSystem: boolean
  joined: boolean
  joinedAt: string | null
  completedAt: string | null
  evaluation: WeeklyChallengeEvaluation
  participantCount: number
  finisherCount: number
  participants: WeeklyChallengeParticipant[]
}

export interface TradingPlanRevisionRecord {
  id: string
  planId: string
  version: number
  reason: string
  previousBias: PlanBias
  nextBias: PlanBias
  previousKeyLevels: string | null
  nextKeyLevels: string | null
  previousTrigger: string | null
  nextTrigger: string | null
  snapshot: Record<string, unknown>
  createdAt: string
}

export interface TradingPlanRecord {
  id: string
  userId: string
  periodType: PlanPeriodType
  periodKey: string
  assetClass: AssetClass
  symbol: string
  bias: PlanBias
  narrative: string
  keyLevels: string | null
  invalidation: string | null
  executionTrigger: string | null
  charts: PlanChartItem[]
  parentPlanId: string | null
  version: number
  reviewOutcome: PlanReviewOutcome
  reviewNotes: string | null
  afterCharts: PlanChartItem[]
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
  revisions: TradingPlanRevisionRecord[]
  linkedTradeCount?: number
}

export interface CommunityConsensusItem {
  symbol: string
  assetClass: AssetClass
  totalPlans: number
  participantCount: number
  bullishCount: number
  bearishCount: number
  neutralCount: number
  bullishPct: number
  bearishPct: number
  neutralPct: number
  validCount: number
  invalidatedCount: number
  noTradeCount: number
  historicalAccuracyPct: number | null
}

export interface CommunityPlanItem extends TradingPlanRecord {
  isMine: boolean
  author: {
    userId: string
    handle: string
    roleName: string
    roleBadgeTone: "neutral" | "ink" | "phi" | "profit"
    rankRoman: string
    rankName: string
    planAccuracyPct: number | null
  }
}

export interface MemberProfileResponse {
  profile: {
    userId: string
    handle: string
    bio: string | null
    image: string | null
    roleName: string
    roleBadgeTone: "neutral" | "ink" | "phi" | "profit"
    memberSince: string
    isOwnProfile: boolean
    leaderboardOptIn: boolean
    hasDiscord: boolean
    hasTelegram: boolean
  }
  gamification: GamificationSummary
  recentPlans: {
    id: string
    periodType: PlanPeriodType
    periodKey: string
    assetClass: AssetClass
    symbol: string
    bias: PlanBias
    narrative: string
    version: number
    reviewOutcome: PlanReviewOutcome
    reviewedAt: string | null
  }[]
  publicDossiers: {
    id: string
    symbol: string
    assetClass: AssetClass
    direction: TradeDirection
    rMultiple: number | null
    openedAt: string
    slug: string
  }[]
}

export interface EconomicNewsEvent {
  id: string
  title: string
  country: string
  dateIso: string
  timestampMs: number
  impact: "High" | "Medium" | "Low" | "Holiday"
  forecast: string | null
  previous: string | null
  wibDayKey: string
  nyDayKey: string
  isPast: boolean
  isTodayWib: boolean
  isTodayNy: boolean
  minutesUntil: number
}

export interface EconomicNewsResponse {
  source: string
  week: "this" | "next"
  cachedAt: string
  stale: boolean
  highImpactTodayCount: number
  highImpactToday: EconomicNewsEvent[]
  availableCountries: string[]
  events: EconomicNewsEvent[]
}

export interface ResourceListItem {
  id: string
  title: string
  summary: string | null
  type: ResourceType
  category: string
  assetClass: AssetClass | null
  allowedRoles: { id: string; name: string; badgeTone: string }[]
  hasAccess: boolean
  createdAt: string
  externalUrl: string | null
  fileUrl: string | null
}

export interface LiveSessionItem {
  id: string
  title: string
  description: string | null
  mentorName: string
  assetClass: AssetClass | null
  startsAt: string
  endsAt?: string | null
  platform: LivePlatform
  status: "live" | "upcoming" | "past"
  hasAccess: boolean
  joinUrl: string | null
  recordingUrl: string | null
  allowedRoles: { id: string; name: string; badgeTone: string }[]
}

export interface AdminMemberItem {
  id: string
  name: string
  email: string
  discordUserId: string | null
  discordUsername: string | null
  telegramUserId: string | null
  telegramUsername: string | null
  adminNote: string | null
  createdAt: string
  roles: RoleRecord[]
  syncStatus: string
  lastSyncMessage: string | null
}

export interface SyncLogItem {
  id: string
  userId: string | null
  userName?: string | null
  platform: "discord" | "telegram"
  action: string
  status: "pending" | "synced" | "failed"
  message: string
  errorDetail: string | null
  createdAt: string
}

export interface BotJobItem {
  id: string
  type: string
  payload: Record<string, unknown>
  status: string
  attempts: number
  lastError: string | null
  updatedAt: string
}

export interface TelegramSchedulerSettings {
  id: string
  targetChatId: string | null
  targetThreadId: number | null
  weeklyReportEnabled: boolean
  weeklyReportDay: number
  weeklyReportHourWib: number
  challengeAnnounceEnabled: boolean
  challengeAnnounceHourWib: number
  newsAlertEnabled: boolean
  newsAlertMinutesBefore: number
  newsAlertCurrencies: string[]
  dailyReminderEnabled: boolean
  updatedBy: string | null
  updatedAt: string
}

export interface TelegramSchedulerRunItem {
  runKey: string
  jobType: string
  sentAt: string
  meta: Record<string, unknown> | null
}
