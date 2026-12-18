import type {
  AssetClass,
  BadgeCategory,
  BadgeIconKey,
  ChartPhase,
  ChartTimeframe,
  FavoriteSession,
  GamificationSummary,
  LivePlatform,
  Locale,
  NotificationCategory,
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
  TradingStyle,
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
    publicHandle: string | null
    publicProfileOptIn: boolean
    bio: string | null
    image: string | null
    tradingStyle: TradingStyle | null
    primarySymbols: string[]
    favoriteSession: FavoriteSession | null
    timezone: string
    tradingRules: TradingRuleItem[]
    reminderPreferences?: ReminderPreferences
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

export interface PublicProfileResponse {
  profile: {
    handle: string
    displayHandle: string
    bio: string | null
    image: string | null
    roleName: string
    roleBadgeTone: "neutral" | "ink" | "phi" | "profit"
    memberSince: string
    tradingStyle: TradingStyle | null
    primarySymbols: string[]
    favoriteSession: FavoriteSession | null
    timezone: string
    tradingRules: TradingRuleItem[]
  }
  summary: {
    phiPoints: number
    monthlyPhiPoints: number
    rank: {
      level: number
      roman: string
      key: string
      name: string
      minPoints: number
      taglineId: string
      taglineEn: string
    }
    progressPercent: number
    dailyStreak: {
      current: number
      longest: number
      activeToday: boolean
    }
    weeklyStreak: {
      current: number
      longest: number
    }
    stats: {
      totalTrades: number
      reviewedTrades: number
      avgDisciplineScore: number | null
      bestRMultiple: number | null
      planAccuracyPct: number | null
      planAdherencePct: number | null
      validPlans: number
      noTradeDays: number
      unlockedBadges: number
      totalBadges: number
    }
  }
  unlockedBadges: {
    id: string
    titleId: string
    titleEn: string
    icon: BadgeIconKey
    category: BadgeCategory
    currentTier: number
    currentTierName: string | null
    currentTierRoman: string | null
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

export interface PlaybookStats {
  totalTrades: number
  wins: number
  losses: number
  winrate: number | null
  totalR: number
  avgR: number | null
  expectancy: number | null
  onPlanPct: number | null
}

export interface PlaybookQuestStudyCaseRecord {
  id: string
  playbookId: string
  attemptId: string
  lessonNote: string
  createdAt: string
  scenarioSlug: string
  scenarioTitle: string
  symbol: string | null
  regimeTag: string | null
  action: string
  outcome: string
  simulatedR: number
  compositeScore: number
}

export interface PlaybookRecord {
  id: string
  userId: string
  name: string
  slug: string
  summary: string | null
  assetClass: AssetClass | null
  setupType: string | null
  entryCriteria: string
  invalidationRules: string | null
  checklistItems: string[]
  exampleCharts: PlanChartItem[]
  isArchived: boolean
  createdAt: string
  updatedAt: string
  stats: PlaybookStats
  questStudyCases?: PlaybookQuestStudyCaseRecord[]
}

export interface JournalLinkedPlan {
  id: string
  periodKey: string
  symbol: string
  bias: PlanBias
  version: number
  narrative: string
  charts: PlanChartItem[]
  afterCharts: PlanChartItem[]
}

export interface JournalLinkedPlaybook {
  id: string
  name: string
  setupType: string | null
  entryCriteria: string
  checklistItems: string[]
}

export interface CalendarDayBucket {
  dayKey: string
  tradeCount: number
  wins: number
  losses: number
  netR: number
  netPnl: number
  onPlanCount: number
  offPlanCount: number
  noTradePlanCount: number
  trades: {
    id: string
    symbol: string
    direction: string
    rMultiple: number | null
    netPnl: number | null
    planAdherence: string | null
  }[]
}

export interface CalendarResponse {
  monthKey: string
  days: CalendarDayBucket[]
  summary: {
    totalTrades: number
    wins: number
    losses: number
    winrate: number
    netR: number
    netPnl: number
    noTradeDays: number
    activeDays: number
    onPlanPct: number | null
  }
}

export interface PeriodReviewSummary {
  totalTrades: number
  wins: number
  losses: number
  winrate: number
  netR: number
  netPnl: number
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

export interface PeriodReviewRecord {
  id: string
  userId: string
  periodType: ReviewRitualPeriodType
  periodKey: string
  summaryJson: PeriodReviewSummary
  bestTradeId: string | null
  worstTradeId: string | null
  biggestLesson: string
  keepDoing: string | null
  stopDoing: string | null
  nextFocus: string | null
  submittedToMentor: boolean
  mentorFeedback: string | null
  mentorReviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface NotificationItem {
  id: string
  category: NotificationCategory
  title: string
  body: string
  actionPath: string | null
  readAt: string | null
  createdAt: string
  ephemeral: boolean
}

export interface NotificationsResponse {
  items: NotificationItem[]
  unreadCount: number
  preferences: ReminderPreferences
}

export interface EconomicNewsEvent {
  id: string
  title: string
  country: string
  dateIso: string
  timestampMs: number
  impact: "High" | "Medium" | "Low" | "Holiday"
  actual: string | null
  actualStatus: "better" | "worse" | "inline" | null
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
  actualCount?: number
  highImpactTodayCount: number
  highImpactToday: EconomicNewsEvent[]
  availableCountries: string[]
  events: EconomicNewsEvent[]
}

export interface EconomicNewsHistoryPoint {
  dateIso: string
  dateLabel: string
  period: string | null
  actual: number | null
  forecast: number | null
  previous: number | null
  actualFormatted: string | null
  forecastFormatted: string | null
  previousFormatted: string | null
  surprise: number | null
  surpriseFormatted: string | null
  status: "better" | "worse" | "inline" | null
  isUpcoming: boolean
}

export interface WatchImpactAssetSummary {
  symbol: string
  name: string
  group: string
  score: number
  verdict: "TAILWIND" | "MIXED" | "HEADWIND"
  close: number | null
  chg1dPct: number | null
}

export interface EconomicNewsHistoryResponse {
  title: string
  country: string
  history: {
    matchedTitle: string | null
    category: string | null
    description: string | null
    source: string | null
    sourceUrl: string | null
    unit: string | null
    scale: string | null
    invertedPolarity: boolean
    impactRuleEn: string
    impactRuleId: string
    stats: {
      releaseCount: number
      beatCount: number
      missCount: number
      inlineCount: number
      avgSurprise: number | null
      avgSurpriseFormatted: string | null
      minActual: number | null
      maxActual: number | null
      minActualFormatted: string | null
      maxActualFormatted: string | null
      latestActualFormatted: string | null
    }
    points: EconomicNewsHistoryPoint[]
  }
  affectedSymbols: string[]
  watchImpactAsOfUtc: string | null
  watchImpactAssets: WatchImpactAssetSummary[]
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
