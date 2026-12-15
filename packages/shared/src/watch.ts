export const DEFAULT_WATCHLIST = [
  "XAUUSD",
  "XAGUSD",
  "EURUSD",
  "BTCUSD",
  "ETHUSD",
  "CL1"
] as const

export const QUANT_API_ALLOWED_SCOPES = ["quant:read", "quant:export"] as const
export type QuantApiScope = (typeof QUANT_API_ALLOWED_SCOPES)[number]

export const WATCH_REALTIME_SYMBOLS = [
  "XAUUSD",
  "XAGUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "BTCUSD",
  "ETHUSD",
  "CL1",
  "BZ1",
  "HG1"
] as const

export type WatchRealtimeSymbol = (typeof WATCH_REALTIME_SYMBOLS)[number]

export type WatchUiMode = "beginner" | "quant"
export type WatchTimezone = "WIB" | "ET" | "UTC"
export type WatchCandleInterval = "1m" | "5m" | "15m" | "30m" | "1h" | "4h" | "1d" | "1w"
export type WatchSyncStatus = "ok" | "degraded" | "error"

export const WATCH_DOMAIN_NAMES = [
  "cot",
  "futures_flow",
  "finra",
  "etf_flows",
  "crypto_deriv",
  "insider",
  "fedsurvey",
  "calendar",
  "soma",
  "fiscal",
  "crypto_options",
  "stablecoins",
  "crypto_onchain",
  "comex_stocks",
  "eia_energy",
  "pd_positions",
  "cme_analytics",
  "fx_xccy",
  "cds_corporate",
  "sector_rotation",
  "corporate_macro",
  "hyperliquid_perps",
  "crypto_fundamentals",
  "prediction_markets",
  "equity_alt",
  "comex_deliveries",
  "fx_cb_comms",
  "g7_cb_watch",
  "multi_country_esi"
] as const

export type WatchDomainName = (typeof WATCH_DOMAIN_NAMES)[number]

export interface WatchSnapshotInput {
  readonly key: string
  readonly category: string
  readonly symbol?: string | null
  readonly asOfUtc?: string | null
  readonly sourceTsUtc?: string | null
  readonly payloadJson: Record<string, unknown>
  readonly payloadHash: string
}

export interface WatchSeriesMetaInput {
  readonly seriesId: string
  readonly name: string
  readonly block: string
  readonly tier: number
  readonly unit: string
  readonly valueFormat: string
  readonly freq: string
  readonly primarySource: string
  readonly expectedStart?: string | null
  readonly metaJson?: Record<string, unknown> | null
}

export interface WatchSeriesHistoryInput {
  readonly seriesId: string
  readonly ts: string
  readonly vintageTs: string
  readonly value: number
  readonly source: string
  readonly fetchedAt?: string | null
  readonly releaseTs?: string | null
  readonly release_ts?: string | null
}

export interface WatchDomainRawInput {
  readonly domain: WatchDomainName
  readonly entityKey: string
  readonly recordTs: string
  readonly subKey: string
  readonly source: string
  readonly fetchedAt?: string | null
  readonly payloadJson: Record<string, unknown>
}

export interface WatchCandleInput {
  readonly symbol: string
  readonly interval: WatchCandleInterval
  readonly barTsUtc: string
  readonly open: number
  readonly high: number
  readonly low: number
  readonly close: number
  readonly volume?: number | null
  readonly source: string
}

export interface WatchPlaybookSignalInput {
  readonly signalId: string
  readonly symbol: string
  readonly horizon: string
  readonly scenarioName: string
  readonly direction: string
  readonly status: string
  readonly entryPrice?: number | null
  readonly stopLoss?: number | null
  readonly tp1?: number | null
  readonly tp2?: number | null
  readonly mfeR?: number | null
  readonly maeR?: number | null
  readonly rMultiple?: number | null
  readonly asOfUtc?: string | null
  readonly payloadJson: Record<string, unknown>
}

export interface WatchNewsIntelInput {
  readonly newsId: string
  readonly publishedAt: string
  readonly source: string
  readonly title: string
  readonly url?: string | null
  readonly assetsJson: readonly string[]
  readonly sentimentScore?: number | null
  readonly impactLevel?: string | null
  readonly summary?: string | null
  readonly dimensionsJson?: Record<string, unknown> | null
}

export interface WatchSyncStateInput {
  readonly streamKey: string
  readonly lastSyncUtc: string
  readonly sourceTsUtc?: string | null
  readonly rowsUpserted: number
  readonly status: WatchSyncStatus
  readonly detail?: string | null
}

export interface WatchDeletedHistoryKey {
  readonly seriesId: string
  readonly ts: string
  readonly vintageTs?: string
}

export interface WatchIngestBatch {
  readonly scope: string
  readonly publishedAtUtc: string
  readonly snapshots?: readonly WatchSnapshotInput[]
  readonly seriesMeta?: readonly WatchSeriesMetaInput[]
  readonly seriesHistory?: readonly WatchSeriesHistoryInput[]
  readonly domainRaw?: readonly WatchDomainRawInput[]
  readonly candles?: readonly WatchCandleInput[]
  readonly playbookSignals?: readonly WatchPlaybookSignalInput[]
  readonly newsIntel?: readonly WatchNewsIntelInput[]
  readonly syncStates?: readonly WatchSyncStateInput[]
  readonly deletedHistoryKeys?: readonly WatchDeletedHistoryKey[]
  readonly inactiveSeriesIds?: readonly string[]
}

export interface WatchIngestResult {
  readonly ok: true
  readonly scope: string
  readonly counts: {
    readonly snapshots: number
    readonly seriesMeta: number
    readonly seriesHistory: number
    readonly domainRaw: number
    readonly candles: number
    readonly playbookSignals: number
    readonly newsIntel: number
    readonly syncStates: number
  }
  readonly durationMs: number
}

export interface WatchUserPreferencesDto {
  readonly watchlist: readonly string[]
  readonly cfdOffsets: Readonly<Record<string, number>>
  readonly uiMode: WatchUiMode
  readonly timezone: WatchTimezone
  readonly layout: Record<string, unknown>
}

export interface WatchLiveQuote {
  readonly symbol: string
  readonly price: number
  readonly open?: number | null
  readonly high?: number | null
  readonly low?: number | null
  readonly volume?: number | null
  readonly tsUtc: string
  readonly source: string
}

export type WatchIntradayFeedStatus =
  | "LIVE"
  | "STALE"
  | "CLOSED"
  | "DEGRADED"
  | "NETWORK_BLOCKED"
  | "TRIPPED"
  | "IDLE"

export interface WatchIntradayFeedHealth {
  readonly feedId: string
  readonly status: WatchIntradayFeedStatus
  readonly lastMsgUtc: string | null
  readonly lastMsgAgeSec: number | null
  readonly reconnects1h: number
  readonly symbolsCount: number
  readonly detail?: string | null
}

export interface WatchIntradayBar1m {
  readonly bucketUtc: string
  readonly open: number
  readonly high: number
  readonly low: number
  readonly close: number
  readonly volume: number
}

export interface WatchIntradayDailyState {
  readonly asOfUtc: string
  readonly sessionState: "ASIA_LONDON_24H" | "US_EXTENDED_HYBRID" | "US_RTH_T0"
  readonly sessionConfidence: number
  readonly activeShock: string
  readonly shockScores: Readonly<Record<string, number>>
  readonly playabilityRegime: "TREND_PLAYABLE" | "MEAN_REVERT_PIN" | "NO_TRADE_EVENT" | "MIXED_CAUTION"
  readonly dispersionRegime: string
  readonly hiddenTailBid: boolean
  readonly syntheticDxy?: {
    readonly price: number | null
    readonly changePct: number | null
    readonly status: string
    readonly staleLegs: readonly string[]
  } | null
  readonly currencyStrength?: Readonly<Record<string, number>> | null
  readonly indexQuad?: {
    readonly regime: string
    readonly nqToRtyPct: number | null
    readonly rspToSpyPct: number | null
    readonly rvxToVix: number | null
    readonly assets: Readonly<Record<string, { readonly price: number; readonly changePct: number | null; readonly stretchSigma: number | null }>>
  } | null
  readonly letfEodFlow?: {
    readonly totalFlowUsdB: number | null
    readonly direction: "BUY" | "SELL" | "NEUTRAL"
    readonly cascadeActive: boolean
  } | null
  readonly cboe0dte?: {
    readonly status: string
    readonly badge: string
    readonly expiry?: string | null
    readonly underlyingSpot?: number | null
    readonly gex0dteOiProxyUsdM?: number | null
    readonly unsignedGammaMagnetUsdM?: number | null
    readonly unsignedVannaHotspotUsdM?: number | null
    readonly unsignedCharmHotspotUsdM?: number | null
    readonly skew25dPutMinusCallIvPct?: number | null
    readonly topGammaMagnets?: readonly { readonly strike: number; readonly exposureUsdM: number }[]
    readonly charmUnit?: "DELTA_USD_PER_HOUR" | null
    readonly isCurrentSession?: boolean | null
    readonly asOfUtc?: string | null
  } | null
  readonly priceFirstShock?: {
    readonly active: boolean
    readonly direction: string
    readonly maxZ: number
    readonly badge: string
    readonly tsUtc: string
    readonly sampleN?: number | null
  } | null
  readonly forcedFlows?: readonly {
    readonly id: string
    readonly label: string
    readonly windowUtc: string
    readonly windowWib: string
    readonly minutesAway: number
    readonly assetScope: string
  }[]
  readonly desk?: WatchDeskLive | null
  readonly deskContextAsOfUtc?: string | null
  readonly displayOnly: true
}

export type WatchDeskGroup = "METALS" | "ENERGY" | "INDICES" | "CRYPTO" | "FX" | "FX_CROSS"

export interface WatchDeskLedgerCell {
  readonly key: string
  readonly n: number
  readonly wins: number
  readonly winRate: number | null
  readonly winRateLo: number | null
  readonly winRateHi: number | null
  readonly avgR: number | null
  readonly avgRLo: number | null
  readonly avgRHi: number | null
  readonly sumR: number
}

export interface WatchDeskLedgerResponse {
  readonly asOfUtc: string
  readonly totalClosed: number
  readonly withSnapshot: number
  readonly byTone: readonly WatchDeskLedgerCell[]
  readonly byStretch: readonly WatchDeskLedgerCell[]
  readonly byRangeBucket: readonly WatchDeskLedgerCell[]
  readonly byEventProximity: readonly WatchDeskLedgerCell[]
  readonly minNForInference: number
}
export type WatchDeskDayBoundary = "NY17" | "NY16" | "UTC0"
export type WatchDeskSessionId = "asia" | "london" | "nyAm" | "nyPm"
export type WatchDeskOpenLocation = "ABOVE_PDH" | "UPPER_HALF" | "LOWER_HALF" | "BELOW_PDL"
export type WatchDeskRangeBucket = "<p20" | "p20-50" | "p50-80" | "p80-95" | ">p95"
export type WatchDeskLevelId =
  | "PDH"
  | "PDL"
  | "PDC"
  | "DAY_OPEN"
  | "WEEK_OPEN"
  | "PWH"
  | "PWL"
  | "ASIA_H"
  | "ASIA_L"
  | "LONDON_H"
  | "LONDON_L"
export type WatchDeskLiveStatusCode =
  | "MARKET_CLOSED"
  | "STALE"
  | "NO_ANCHOR"
  | "STRETCHED_UP"
  | "STRETCHED_DOWN"
  | "RANGE_EXTENDED"
  | "RANGE_EXHAUSTED"

export interface WatchDeskProbability {
  readonly p: number
  readonly lo: number
  readonly hi: number
}

export interface WatchDeskLevelTakeCell {
  readonly n: number
  readonly takePdh: WatchDeskProbability | null
  readonly takePdl: WatchDeskProbability | null
  readonly takeBoth: WatchDeskProbability | null
  readonly closeAbovePdc: WatchDeskProbability | null
}

export interface WatchDeskContextInstrument {
  readonly deskId: string
  readonly group: WatchDeskGroup
  readonly nameId: string
  readonly nameEn: string
  readonly swingSymbol: string | null
  readonly boundary: WatchDeskDayBoundary
  readonly priceDecimals: number
  readonly eodSymbol: string
  readonly eodSource: string | null
  readonly eodLastDate: string | null
  readonly nDays: number
  readonly lastClose: number | null
  readonly lastHigh: number | null
  readonly lastLow: number | null
  readonly atr14: number | null
  readonly atr14Pct: number | null
  readonly adr20Pct: number | null
  readonly sigma1dPct: number | null
  readonly expectedRangePct: number | null
  readonly sigmaSource: string | null
  readonly rangeVsAtrQuantiles: {
    readonly p20: number
    readonly p50: number
    readonly p80: number
    readonly p95: number
  } | null
  readonly rangeVsAtrN: number
  readonly priorWeek: {
    readonly weekStart: string
    readonly high: number
    readonly low: number
    readonly close: number
  } | null
  readonly levelTakeStats: {
    readonly basis: "EOD_DAILY"
    readonly n: number
    readonly byOpenLocation: Readonly<Partial<Record<WatchDeskOpenLocation, WatchDeskLevelTakeCell>>>
  } | null
}

export interface WatchDeskContext {
  readonly asOfUtc: string
  readonly schemaVersion: 1
  readonly instruments: Readonly<Record<string, WatchDeskContextInstrument>>
  readonly highImpactEventsUtc: readonly {
    readonly tsUtc: string
    readonly country: string
    readonly name: string
  }[]
}

export interface WatchDeskSessionRange {
  readonly startUtc: string
  readonly endUtc: string
  readonly high: number | null
  readonly low: number | null
  readonly complete: boolean
}

export interface WatchDeskLevel {
  readonly id: WatchDeskLevelId
  readonly price: number
  readonly distPct: number | null
  readonly distSigma: number | null
  readonly taken: boolean | null
}

export interface WatchDeskLiveInstrument {
  readonly deskId: string
  readonly price: number | null
  readonly priceSource: string | null
  readonly priceTsUtc: string | null
  readonly priceAgeSec: number | null
  readonly marketOpen: boolean
  readonly tradingDay: string
  readonly dayStartUtc: string
  readonly prevClose: number | null
  readonly anchorSource: "LIVE_ROLL" | "PG_SEED" | "EOD_FALLBACK" | null
  readonly changePct: number | null
  readonly changeSigma: number | null
  readonly dayOpen: number | null
  readonly dayHigh: number | null
  readonly dayLow: number | null
  readonly rangePct: number | null
  readonly rangeUsedPct: number | null
  readonly rangeBucket: WatchDeskRangeBucket | null
  readonly remaining1SigmaPct: number | null
  readonly openLocation: WatchDeskOpenLocation | null
  readonly levels: readonly WatchDeskLevel[]
  readonly sessions: Readonly<Partial<Record<WatchDeskSessionId, WatchDeskSessionRange>>>
  readonly status: readonly WatchDeskLiveStatusCode[]
}

export interface WatchDeskLive {
  readonly asOfUtc: string
  readonly instruments: Readonly<Record<string, WatchDeskLiveInstrument>>
}

export interface WatchIntradayDeskContextResponse {
  readonly asOfUtc: string | null
  readonly context: WatchDeskContext | null
}

export interface WatchIntradayHealthResponse {
  readonly asOfUtc: string
  readonly hubSymbolsCount: number
  readonly maxSymbols: number
  readonly ringCapacityPerSymbol: number
  readonly lastTapePushUtc: string | null
  readonly feeds: readonly WatchIntradayFeedHealth[]
}

export type WatchStreamEvent =
  | {
      readonly type: "ingest"
      readonly scope: string
      readonly publishedAtUtc: string
      readonly updatedSnapshotKeys: readonly string[]
      readonly updatedSymbols: readonly string[]
      readonly signalCount: number
      readonly newsCount: number
    }
  | {
      readonly type: "quotes"
      readonly publishedAtUtc: string
      readonly quotes: readonly WatchLiveQuote[]
    }
  | {
      readonly type: "tape"
      readonly publishedAtUtc: string
      readonly ticks: readonly WatchLiveQuote[]
      readonly dailyState?: WatchIntradayDailyState | null
    }
  | {
      readonly type: "heartbeat"
      readonly tsUtc: string
    }

export type WatchAlertRuleType =
  | "ASSET_SCORE_CROSS"
  | "REGIME_SHIFT"
  | "RISK_GATE_FLIP"
  | "EVENT_COUNTDOWN"
  | "CUSTOM_THRESHOLD"
  | "SERIES_THRESHOLD"
  | "INSTITUTIONAL_TRIGGER"

export type WatchAlertDirection =
  | "above"
  | "below"
  | "change"
  | "gt"
  | "lt"
  | "z_gt"
  | "z_lt"
  | "pct_change_gt"

export type WatchAlertChannel = "in_app" | "telegram" | "discord" | "all"
export type WatchAlertSeverity = "info" | "warn" | "critical"

export const WATCH_INSTITUTIONAL_TRIGGER_KEYS = [
  "basis_trade_squeeze",
  "xccy_shortage",
  "repo_sofr_stress",
  "stablecoin_depeg",
  "deribit_vol_shock",
  "comex_reg_drain",
  "eia_cushing_shock",
  "fx_snb_sight_dep_surge",
  "fx_mof_jpy_intervention",
  "fx_carry_crash_gate",
  "fx_cb_verbal_intervention"
] as const

export type WatchInstitutionalTriggerKey = (typeof WATCH_INSTITUTIONAL_TRIGGER_KEYS)[number]

export interface WatchAlertRuleConfig {
  readonly window?: number
  readonly lookback?: number
  readonly cooldownHours?: number
  readonly severity?: WatchAlertSeverity
}

export interface WatchAlertRuleItem {
  readonly id: string
  readonly userId: string
  readonly name: string
  readonly ruleType: WatchAlertRuleType
  readonly symbol: string | null
  readonly direction: WatchAlertDirection
  readonly threshold: number | null
  readonly channel: WatchAlertChannel
  readonly enabled: boolean
  readonly configJson?: WatchAlertRuleConfig | null
  readonly createdAt: string
  readonly updatedAt: string
}

export interface WatchAlertHistoryItem {
  readonly id: string
  readonly userId: string | null
  readonly eventType: string
  readonly severity: WatchAlertSeverity
  readonly symbol: string | null
  readonly title: string
  readonly detail: string
  readonly deliveredChannels: readonly string[]
  readonly readAt: string | null
  readonly createdAt: string
}

export interface WatchAlertDeliveryError {
  readonly channel: string
  readonly message: string
}

export interface WatchAlertDeliveryStatus {
  readonly telegramConfigured: boolean
  readonly discordConfigured: boolean
  readonly channels: readonly string[]
}

export interface WatchAlertDeliveryResult {
  readonly deliveredChannels: readonly string[]
  readonly errors: readonly WatchAlertDeliveryError[]
}

export interface WatchAlertTestResult extends WatchAlertDeliveryResult {
  readonly ok: boolean
}

export interface WatchApiTokenItem {
  readonly id: string
  readonly userId: string
  readonly name: string
  readonly prefix: string
  readonly scopes: readonly string[]
  readonly lastUsedAt: string | null
  readonly revokedAt: string | null
  readonly createdAt: string
}
