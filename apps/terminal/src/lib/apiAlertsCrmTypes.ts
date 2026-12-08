import type { AssetClass, PlanBias, PlanPeriodType, TradeDirection, TradeMarket } from "@phark/shared"

export interface WatchAlertHistoryItem {
  readonly id: string
  readonly userId?: string | null
  readonly eventType: string
  readonly severity?: string | null
  readonly symbol?: string | null
  readonly title: string
  readonly detail: string
  readonly deliveredChannels?: readonly string[]
  readonly readAt: string | null
  readonly createdAt: string
}

export interface WatchAlertHistoryResponse {
  readonly items: readonly WatchAlertHistoryItem[]
  readonly unreadCount: number
}

export interface WatchAlertDeliveryStatusResponse {
  readonly telegramConfigured: boolean
  readonly discordConfigured: boolean
  readonly channels: readonly string[]
}

export interface WatchAlertTestErrorItem {
  readonly channel: string
  readonly message: string
}

export interface WatchAlertTestResponse {
  readonly ok: boolean
  readonly deliveredChannels: readonly string[]
  readonly errors: readonly WatchAlertTestErrorItem[]
}

export interface WatchAlertRuleConfig {
  readonly window?: number
  readonly lookback?: number
  readonly cooldownHours?: number
  readonly severity?: string
}

export interface WatchAlertRuleItem {
  readonly id: string
  readonly userId?: string
  readonly name: string
  readonly ruleType: string
  readonly symbol?: string | null
  readonly direction: string
  readonly threshold?: number | null
  readonly channel: string
  readonly configJson?: WatchAlertRuleConfig | null
  readonly enabled?: boolean
  readonly createdAt?: string
  readonly updatedAt?: string
}

export interface WatchAlertRulesResponse {
  readonly rules: readonly WatchAlertRuleItem[]
}

export interface CreateWatchAlertRulePayload {
  readonly name: string
  readonly ruleType: string
  readonly symbol?: string | null
  readonly direction?: string | null
  readonly threshold?: number | null
  readonly channel: string
  readonly configJson?: WatchAlertRuleConfig | null
}

export interface UpdateWatchAlertRulePayload {
  readonly name?: string
  readonly symbol?: string | null
  readonly direction?: string | null
  readonly threshold?: number | null
  readonly channel?: string
  readonly enabled?: boolean
  readonly configJson?: WatchAlertRuleConfig | null
}

export interface CrmTradingPlanItem {
  readonly id: string
  readonly periodType: PlanPeriodType
  readonly periodKey: string
  readonly assetClass: AssetClass
  readonly symbol: string
  readonly bias: PlanBias
  readonly narrative: string
  readonly keyLevels: string | null
  readonly invalidation: string | null
  readonly executionTrigger: string | null
  readonly version: number
  readonly reviewOutcome: string
  readonly updatedAt?: string
}

export interface CrmPlansMineResponse {
  readonly currentPeriods: {
    readonly daily: string
    readonly weekly: string
    readonly monthly: string
  }
  readonly plans: readonly CrmTradingPlanItem[]
}

export interface CreateCrmPlanPayload {
  readonly periodType: PlanPeriodType
  readonly periodKey?: string
  readonly assetClass: AssetClass
  readonly symbol: string
  readonly bias: PlanBias
  readonly narrative: string
  readonly keyLevels?: string | null
  readonly invalidation?: string | null
  readonly executionTrigger?: string | null
}

export interface CrmTradeJournalItem {
  readonly id: string
  readonly assetClass: AssetClass
  readonly symbol: string
  readonly direction: TradeDirection
  readonly entryPrice?: number | null
  readonly stopLoss?: number | null
  readonly takeProfit?: number | null
  readonly exitPrice?: number | null
  readonly riskAmount?: number | null
  readonly fees?: number | null
  readonly currency?: "USD" | "IDR" | null
  readonly positionSize?: number | null
  readonly sizeUnit?: string | null
  readonly contractMultiplier?: number | null
  readonly notionalValue?: number | null
  readonly riskPercent?: number | null
  readonly accountEquityAtEntry?: number | null
  readonly initialStopLoss?: number | null
  readonly rMultiple: number | null
  readonly netPnl: number | null
  readonly openedAt: string
  readonly closedAt: string | null
  readonly setupTags: readonly string[]
  readonly reviewStatus: string
  readonly metadata?: {
    readonly bias?: string
    readonly narrative?: string
    readonly confluence?: string
    readonly dailyPlanId?: string
    readonly planAdherence?: string
  } | null
}

export interface CrmJournalListResponse {
  readonly trades: readonly CrmTradeJournalItem[]
}

export interface CreateCrmTradePayload {
  readonly assetClass: AssetClass
  readonly symbol: string
  readonly direction: TradeDirection
  readonly entryPrice?: number | null
  readonly stopLoss?: number | null
  readonly takeProfit?: number | null
  readonly exitPrice?: number | null
  readonly riskAmount?: number | null
  readonly fees?: number | null
  readonly currency?: "USD" | "IDR" | null
  readonly openedAt?: string | null
  readonly closedAt?: string | null
  readonly positionSize?: number | null
  readonly sizeUnit?: string | null
  readonly contractMultiplier?: number | null
  readonly notionalValue?: number | null
  readonly riskPercent?: number | null
  readonly accountEquityAtEntry?: number | null
  readonly initialStopLoss?: number | null
  readonly rMultiple?: number | null
  readonly netPnl?: number | null
  readonly setupTags?: readonly string[]
  readonly metadata: {
    readonly market?: TradeMarket
    readonly bias?: string
    readonly narrative?: string
    readonly confluence?: string
  }
  readonly submitForReview?: boolean
}
