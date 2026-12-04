import type {
  AssetClass,
  BestLagResult,
  CalcParams,
  CrossAssetQuantResult,
  FormulaDslResult,
  LiveShapleyResult,
  PlanBias,
  PlanPeriodType,
  PortfolioPositionInput,
  PortfolioStressResult,
  RecomputedAssetImpact,
  RecomputedMacroResult,
  RegimeAnalogueMetric,
  RegimeAnalogueResult,
  RollingCorrPoint,
  TradeDirection,
  WatchApiTokenItem,
  WatchDomainName,
  WatchGlossaryEntry,
  WatchTimezone,
  WatchUiMode,
  WatchUserPreferencesDto
} from "@phark/shared"

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

type SignalArg = AbortSignal | { readonly signal?: AbortSignal }

function extractSignal(arg?: SignalArg): AbortSignal | undefined {
  if (!arg) return undefined
  if (arg instanceof AbortSignal) return arg
  return arg.signal
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    },
    ...init
  })
  if (!res.ok) {
    let code = "HttpError"
    let message = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { error?: string; code?: string }
      if (body.code) code = body.code
      if (body.error) message = body.error
    } catch {
      message = res.statusText || message
    }
    throw new ApiError(res.status, code, message)
  }
  return (await res.json()) as T
}

function getJson<T>(url: string, signal?: SignalArg): Promise<T> {
  const resolved = extractSignal(signal)
  return fetchJson<T>(url, resolved ? { signal: resolved } : undefined)
}

function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return fetchJson<T>(url, {
    method: "POST",
    body: JSON.stringify(body),
    ...(signal ? { signal } : {})
  })
}

export interface WatchSyncRow {
  readonly streamKey: string
  readonly lastSyncUtc: string
  readonly sourceTsUtc: string | null
  readonly rowsUpserted: number
  readonly status: string
  readonly detail: string | null
}

export interface AssetImpactDriver {
  readonly id: string
  readonly domain: "MACRO" | "FLOW" | "INTEL"
  readonly label: string
  readonly reading: string
  readonly impact: number
  readonly weight: number
  readonly reason_id: string
  readonly reason_en: string
  readonly link_series?: string | null
  readonly link_workspace?: "MACRO" | "FLOW" | "INTEL" | null
}

export interface CryptoRiskContext {
  readonly study_id: string
  readonly annualization_days: number
  readonly target_vol_pct: number
  readonly realized_vol_20d_pct: number | null
  readonly vol_scale: number | null
  readonly pillar_f_z: number | null
  readonly pillar_f_threshold: number
  readonly pillar_f_veto: boolean
  readonly g3_delta_13w_b: number | null
  readonly g3_threshold_b: number
  readonly g3_veto: boolean
  readonly veto_active: boolean
  readonly veto_reasons: readonly string[]
  readonly posture: string
  readonly effective_long_scale: number | null
  readonly headwind_policy: string
  readonly headwind_max_short_scale: number
  readonly headwind_vol_scaled_short_cap: number
  readonly summary_id: string
  readonly summary_en: string
  readonly headwind_note_id: string
  readonly headwind_note_en: string
}

export interface MetalsRegimeContext {
  readonly study_id: string
  readonly bias: string
  readonly defensive_long_overlay_active: boolean
  readonly quadrant: string
  readonly deflation_active: boolean
  readonly ebp_pp: number | null
  readonly ebp_threshold_pp: number
  readonly ebp_stress_active: boolean
  readonly triggers: readonly string[]
  readonly pillars_weights_modified: boolean
  readonly held_drivers: readonly string[]
  readonly sample_maturity_gate_months: number
  readonly summary_id: string
  readonly summary_en: string
  readonly hold_note_id: string
  readonly hold_note_en: string
}

export interface ActiveDriverFactor {
  readonly id: string
  readonly label: string
  readonly shapley_r2: number
  readonly shapley_r2_pct: number
  readonly share_pct: number
  readonly ewma_beta: number
  readonly ewma_corr: number
  readonly rank: "ACTIVE_DOMINANT" | "SECONDARY" | "DORMANT"
}

export interface ActiveDriversNow {
  readonly window_days: number
  readonly half_life_days: number
  readonly total_r2: number
  readonly total_r2_pct: number
  readonly as_of: string
  readonly excluded_own_vol: readonly string[]
  readonly dxy_source: string
  readonly factors: readonly ActiveDriverFactor[]
}

export interface FastDailyBiasDriver {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly impact: -1 | 0 | 1
  readonly weight: number
  readonly note_id: string
  readonly note_en: string
}

export interface FastDailyBias {
  readonly horizon: string
  readonly score: number
  readonly verdict: "BULLISH_1_5D" | "BEARISH_1_5D" | "NEUTRAL_1_5D"
  readonly active_signals: number
  readonly drivers: readonly FastDailyBiasDriver[]
}

export interface AssetImpactItem {
  readonly symbol: string
  readonly name: string
  readonly group: "METALS" | "ENERGY" | "INDICES" | "FX" | "CRYPTO"
  readonly score: number
  readonly verdict: "TAILWIND" | "MIXED" | "HEADWIND"
  readonly tailwind_count: number
  readonly headwind_count: number
  readonly verdict_id: string
  readonly verdict_en: string
  readonly price_eod?: {
    readonly source_symbol: string
    readonly as_of: string
    readonly close: number
    readonly chg_1d_pct: number | null
    readonly chg_5d_pct: number | null
    readonly chg_20d_pct: number | null
    readonly range_52w_pos_pct: number
    readonly sparkline_30d: readonly (readonly [string, number])[]
  } | null
  readonly crypto_risk_context?: CryptoRiskContext | null
  readonly metals_regime_context?: MetalsRegimeContext | null
  readonly active_drivers_now?: ActiveDriversNow | null
  readonly fast_daily_bias?: FastDailyBias | null
  readonly drivers: readonly AssetImpactDriver[]
}

export interface AssetImpactPayload {
  readonly ok: boolean
  readonly built_at_utc: string
  readonly macro_backdrop: {
    readonly regime_score: number | null
    readonly quadrant: string
    readonly real_yield_10y: number | null
    readonly broad_usd: number | null
    readonly hy_oas: number | null
    readonly vix_state: string
  }
  readonly summary: {
    readonly total: number
    readonly tailwind: number
    readonly mixed: number
    readonly headwind: number
  }
  readonly assets: readonly AssetImpactItem[]
}

export interface MorningDigestMaterialChange {
  readonly id: string
  readonly severity: "HIGH" | "MEDIUM" | "INFO" | string
  readonly title_id: string
  readonly title_en: string
  readonly detail_id: string
  readonly detail_en: string
  readonly metric: string
  readonly as_of: string | null
}

export interface MorningDigestAssetItem {
  readonly symbol: string
  readonly name: string
  readonly group: string
  readonly direction: string
  readonly score_20d: number
  readonly score_1_5d: number
  readonly combined_conviction: number
  readonly top_driver_label: string | null
  readonly top_driver_share_pct: number | null
  readonly top_fast_trigger: string | null
}

export interface MorningDigestCalendarEvent {
  readonly event_uid: string
  readonly name: string
  readonly country: string
  readonly importance: "HIGH" | "MEDIUM" | "LOW" | string | null
  readonly time_wib: string
  readonly date_wib: string
  readonly ts_utc: string
  readonly consensus: number | null
  readonly previous: number | null
  readonly actual: number | null
  readonly is_curated: boolean
}

export interface MorningDigestAuctionItem {
  readonly auction_date: string | null
  readonly issue_date: string | null
  readonly cusip: string | null
  readonly security_type: string | null
  readonly security_term: string | null
  readonly offering_amt_b: number | null
  readonly bid_to_cover: number | null
}

export interface MorningDigestPayload {
  readonly ok: boolean
  readonly built_at_utc: string
  readonly as_of_wib: string
  readonly date_wib: string
  readonly headline_id: string
  readonly headline_en: string
  readonly summary: {
    readonly material_changes_count: number
    readonly high_severity_count: number
    readonly aligned_count: number
    readonly divergent_count: number
    readonly today_events_count: number
    readonly upcoming_auctions_count: number
    readonly upcoming_auctions_total_b: number | null
    readonly dalio_quadrant: string | null
    readonly daily_liquidity_status: string | null
    readonly jk_regime: string | null
  }
  readonly material_changes: readonly MorningDigestMaterialChange[]
  readonly aligned_assets: readonly MorningDigestAssetItem[]
  readonly divergent_assets: readonly MorningDigestAssetItem[]
  readonly today_events_wib: {
    readonly window_start_utc: string
    readonly window_end_utc: string
    readonly events: readonly MorningDigestCalendarEvent[]
    readonly upcoming_auctions: readonly MorningDigestAuctionItem[]
    readonly upcoming_auctions_total_b: number | null
  }
}

export interface WatchBootstrapResponse {
  readonly preferences: WatchUserPreferencesDto
  readonly regime: Record<string, unknown> | null
  readonly regimeAsOfUtc: string | null
  readonly systemStatus: Record<string, unknown> | null
  readonly sentimentRadars: Record<string, unknown> | null
  readonly impact: AssetImpactPayload | null
  readonly impactAsOfUtc: string | null
  readonly morningDigest?: MorningDigestPayload | null
  readonly morningDigestAsOfUtc?: string | null
  readonly syncStates: readonly WatchSyncRow[]
  readonly glossary: Readonly<Record<string, WatchGlossaryEntry>>
}

export interface WatchImpactResponse {
  readonly impact: AssetImpactPayload | null
  readonly asOfUtc: string | null
  readonly regime: Record<string, unknown> | null
  readonly sentimentRadars: Record<string, unknown> | null
  readonly morningDigest?: MorningDigestPayload | null
}

export interface WatchSeriesMetaRow {
  readonly seriesId: string
  readonly name: string
  readonly block: string
  readonly tier: number
  readonly unit: string
  readonly valueFormat: string
  readonly freq: string
  readonly primarySource: string
  readonly expectedStart: string | null
  readonly metaJson: Record<string, unknown> | null
}

export interface WatchDomainRawRow {
  readonly domain: WatchDomainName
  readonly entityKey: string
  readonly recordTs: string
  readonly subKey: string
  readonly source: string
  readonly fetchedAt: string | null
  readonly payloadJson: Record<string, unknown>
}

export interface WatchSeriesBundleEntry {
  readonly latest: { readonly ts: string; readonly value: number } | null
  readonly points: readonly (readonly [string, number])[]
}

export interface WatchMacroResponse {
  readonly regime: Record<string, unknown> | null
  readonly curve: Record<string, unknown> | null
  readonly liquidity: Record<string, unknown> | null
  readonly volterm: Record<string, unknown> | null
  readonly fedwatch: Record<string, unknown> | null
  readonly deepBundles?: Record<string, unknown> | null
  readonly seriesBundles?: Readonly<Record<string, WatchSeriesBundleEntry>>
  readonly calendar: Record<string, unknown> | null
  readonly morningDigest?: MorningDigestPayload | null
  readonly pillarLineage: Readonly<Record<string, Record<string, unknown> | null>>
  readonly seriesMeta: readonly WatchSeriesMetaRow[]
  readonly raw: {
    readonly soma: readonly WatchDomainRawRow[]
    readonly fiscal: readonly WatchDomainRawRow[]
    readonly calendar: readonly WatchDomainRawRow[]
  }
  readonly asOfUtc: string | null
}

export interface WatchPillarLineageResponse {
  readonly block: string
  readonly asOfUtc: string | null
  readonly lineage: Record<string, unknown> | null
  readonly blockSeries: readonly WatchSeriesMetaRow[]
}

export interface WatchSeriesHistoryResponse {
  readonly seriesId: string
  readonly vintage: string
  readonly availableVintages: readonly string[]
  readonly meta: WatchSeriesMetaRow | null
  readonly points: readonly {
    readonly seriesId: string
    readonly ts: string
    readonly vintageTs: string
    readonly value: number
    readonly source: string
    readonly fetchedAt: string | null
  }[]
}

export interface WatchFinraDailyRollupRow {
  readonly tradeDate: string
  readonly shortVolume: number
  readonly shortExemptVolume: number
  readonly totalVolume: number
  readonly shortRatio: number
  readonly shortExemptRatio: number
  readonly venueCount: number
  readonly venues: readonly string[]
}

export interface WatchFlowDomainResponse {
  readonly domain: WatchDomainName
  readonly entityKey: string | null
  readonly from?: string | null
  readonly to?: string | null
  readonly availableEntities: readonly string[]
  readonly summary: Record<string, unknown> | null
  readonly summaryAsOfUtc: string | null
  readonly rawCount: number
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly dailyRollup?: readonly WatchFinraDailyRollupRow[]
}

export type WatchSeriesRange = "1M" | "3M" | "1Y" | "5Y" | "MAX"

export interface WatchSeriesBatchItem {
  readonly meta: (WatchSeriesMetaRow & { readonly updatedAt?: string }) | null
  readonly latest: { readonly ts: string; readonly value: number } | null
  readonly points: readonly (readonly [string, number])[]
}

export interface WatchSeriesBatchResponse {
  readonly range: WatchSeriesRange
  readonly from: string | null
  readonly to: string | null
  readonly vintage: string
  readonly series: Readonly<Record<string, WatchSeriesBatchItem>>
}

export interface WatchCatalogSeriesItem {
  readonly seriesId: string
  readonly name: string
  readonly block: string
  readonly tier: number
  readonly unit: string
  readonly valueFormat: string
  readonly freq: string
  readonly primarySource: string
  readonly expectedStart: string | null
  readonly firstTs: string | null
  readonly latestTs: string | null
  readonly latestValue: number | null
  readonly obsCount: number
  readonly active: boolean
}

export interface WatchCatalogGroup {
  readonly id: string
  readonly block: string
  readonly labelId: string
  readonly labelEn: string
  readonly category: "MACRO" | "LIQUIDITY" | "RISK" | "PRICE" | "BREADTH" | "OTHER"
  readonly count: number
  readonly activeCount: number
  readonly withDataCount: number
  readonly frequencies: readonly string[]
  readonly sources: readonly string[]
  readonly items: readonly WatchCatalogSeriesItem[]
}

export interface WatchCatalogDomainItem {
  readonly domain: string
  readonly labelId: string
  readonly labelEn: string
  readonly category: "FLOW" | "MACRO_RAW" | "INTEL"
  readonly rowCount: number
  readonly entityCount: number
  readonly latestTs: string | null
}

export interface WatchCatalogAssetItem {
  readonly symbol: string
  readonly name: string
  readonly group: string
  readonly priceSeriesId: string
  readonly close: number | null
  readonly chg1dPct: number | null
  readonly chg20dPct: number | null
  readonly asOf: string | null
  readonly score: number | null
  readonly verdict: string | null
}

export interface WatchCatalogResponse {
  readonly asOfUtc: string
  readonly totalSeries: number
  readonly totalWithData: number
  readonly totalAssets: number
  readonly totalDomains: number
  readonly groups: readonly WatchCatalogGroup[]
  readonly domains: readonly WatchCatalogDomainItem[]
  readonly assets: readonly WatchCatalogAssetItem[]
  readonly syncStates: readonly WatchSyncRow[]
}

export interface WatchNewsArticleRow {
  readonly newsId: string
  readonly publishedAt: string
  readonly source: string
  readonly title: string
  readonly url: string | null
  readonly assetsJson: readonly string[]
  readonly sentimentScore: number | null
  readonly impactLevel: string | null
  readonly summary: string | null
  readonly dimensionsJson: {
    readonly perAsset?: readonly {
      readonly asset: string
      readonly stance: string
      readonly macroChannel: string
      readonly rationale: string
      readonly evidenceQuote: string
      readonly evidenceLevel: string
    }[]
  } | null
}

export interface WatchNewsResponse {
  readonly radars: Record<string, unknown> | null
  readonly velocity: Record<string, unknown> | null
  readonly asOfUtc: string | null
  readonly articles: readonly WatchNewsArticleRow[]
}

export interface WatchAuditResponse {
  readonly systemStatus: Record<string, unknown> | null
  readonly alerts: Record<string, unknown> | null
  readonly syncStates: readonly WatchSyncRow[]
}

export interface WatchComputeResponse {
  readonly computedAtUtc: string
  readonly cached: boolean
  readonly params: CalcParams
  readonly macro: RecomputedMacroResult
  readonly assets: readonly RecomputedAssetImpact[]
  readonly shapley: {
    readonly symbol: string
    readonly result: LiveShapleyResult | null
  } | null
}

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

export interface WatchAlertRuleItem {
  readonly id: string
  readonly userId?: string
  readonly name: string
  readonly ruleType: string
  readonly symbol?: string | null
  readonly direction: string
  readonly threshold?: number | null
  readonly channel: string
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
  readonly setupTags?: readonly string[]
  readonly metadata: {
    readonly market?: "futures"
    readonly bias?: string
    readonly narrative?: string
    readonly confluence?: string
  }
  readonly submitForReview?: boolean
}

export interface WatchQuantAnaloguesRequest {
  readonly vector?: readonly number[]
  readonly topK?: number
  readonly minGapDays?: number
  readonly metric?: RegimeAnalogueMetric
  readonly asset?: string | null
}

export interface WatchQuantAnaloguesResponse extends RegimeAnalogueResult {
  readonly archiveAvailable: boolean
  readonly archiveAsOfUtc: string | null
}

export interface WatchGoldSafeHavenParadox
  extends Omit<CrossAssetQuantResult["goldSafeHavenParadox"], "status" | "severity"> {
  readonly status?: "EXPLOSIVE_PARADOX" | "CO_MOVING" | "NORMAL"
  readonly severity: "PARADOX" | "WATCH" | "NORMAL" | "ELEVATED"
  readonly etfVsCotDiverging?: boolean
  readonly bsadfXauGsadfStat?: number | null
  readonly bsadfXauGsadfCv95?: number | null
  readonly bsadfSource?: "psy_2015" | "proxy"
}

export interface WatchQuantCorrelationResponse
  extends Omit<CrossAssetQuantResult, "goldSafeHavenParadox"> {
  readonly goldSafeHavenParadox: WatchGoldSafeHavenParadox
  readonly cached: boolean
  readonly computedAtUtc: string
  readonly bsadf?: Readonly<Record<string, QuantBsadfAssetEntry>> | null
  readonly fxHedgeRebalancing?: QuantFxHedgeRebalancing | null
  readonly diagnostics2025AsOfUtc?: string | null
}

export type WatchLeadLagStepUnit = "trading_days" | "weeks" | "calendar_days"

export interface WatchQuantLeadLagPoint {
  readonly k: number
  readonly corr: number | null
  readonly n: number
  readonly se?: number | null
  readonly crit95?: number | null
  readonly critBonf95?: number | null
  readonly pValue?: number | null
  readonly bonfPValue?: number | null
  readonly significant?: boolean
}

export interface WatchQuantLeadLagBest {
  readonly k: number
  readonly corr: number | null
  readonly n: number
  readonly leader: "A" | "B" | "SYNC" | "NONE"
  readonly se?: number | null
  readonly crit95?: number | null
  readonly critBonf95?: number | null
  readonly pValue?: number | null
  readonly bonfPValue?: number | null
  readonly significant?: boolean
}

export interface WatchQuantLeadLagResponse {
  readonly seriesA: string
  readonly seriesB: string
  readonly resolvedSeriesA: string
  readonly resolvedSeriesB: string
  readonly maxLag: number
  readonly modeA: "pct" | "diff"
  readonly modeB: "pct" | "diff"
  readonly stepUnit?: WatchLeadLagStepUnit
  readonly alignedObs: number
  readonly syncCorr: number | null
  readonly se?: number | null
  readonly crit95?: number | null
  readonly critBonf95?: number | null
  readonly bestLag: WatchQuantLeadLagBest | null
  readonly lags: readonly WatchQuantLeadLagPoint[]
  readonly rolling60: readonly (readonly [string, number])[]
  readonly rolling252: readonly (readonly [string, number])[]
}

export interface WatchQuantFormulaTargetCorrelation {
  readonly targetSeriesId: string
  readonly window: number
  readonly rolling: readonly RollingCorrPoint[]
  readonly bestLag: BestLagResult
}

export interface WatchQuantFormulaResponse extends FormulaDslResult {
  readonly targetCorrelation: WatchQuantFormulaTargetCorrelation | null
}

export interface WatchQuantRevisionPoint {
  readonly ts: string
  readonly first: number | null
  readonly realtime: number | null
  readonly revision: number | null
  readonly releaseTs: string | null
}

export interface WatchQuantRevisionsResponse {
  readonly seriesId: string
  readonly meta: WatchSeriesMetaRow | null
  readonly stats: {
    readonly pairedCount: number
    readonly firstOnlyCount: number
    readonly realtimeOnlyCount: number
    readonly meanBias: number | null
    readonly mae: number | null
    readonly rmse: number | null
    readonly maxAbsRevision: number | null
    readonly latestRevision: number | null
    readonly latestPairedTs: string | null
  }
  readonly points: readonly WatchQuantRevisionPoint[]
}

export interface QuantRollingShapleyPoint {
  readonly ts: string
  readonly totalR2: number
  readonly topFactor: string | null
  readonly shapleyR2: Readonly<Record<string, number>>
  readonly ewmaBeta: Readonly<Record<string, number>>
}

export interface QuantRollingShapleyAssetEntry {
  readonly symbol: string
  readonly group: string
  readonly excluded_own_vol: readonly string[]
  readonly n_points: number
  readonly latest: QuantRollingShapleyPoint | null
  readonly points: readonly QuantRollingShapleyPoint[]
}

export interface QuantRollingShapleyBundle {
  readonly as_of: string | null
  readonly built_at_utc: string
  readonly half_life_days: number
  readonly window_days: number
  readonly step_trading_days: number
  readonly lookback_weeks: number
  readonly factor_labels: Readonly<Record<string, string>>
  readonly assets: Readonly<Record<string, QuantRollingShapleyAssetEntry>>
}

export interface QuantEventDistStats {
  readonly n: number
  readonly median: number | null
  readonly iqr: number | null
  readonly hitRate: number | null
  readonly mean: number | null
  readonly lowSample?: boolean
}

export interface QuantEventCarPoint {
  readonly t: number
  readonly n: number
  readonly median: number | null
  readonly p25: number | null
  readonly p75: number | null
  readonly mean: number | null
  readonly lowSample?: boolean
}

export interface QuantEventAssetHorizons {
  readonly D0: QuantEventDistStats
  readonly "D+1": QuantEventDistStats
  readonly "D+5": QuantEventDistStats
  readonly carCurve?: readonly QuantEventCarPoint[]
}

export interface QuantEventBucketSlice {
  readonly nEvents: number
  readonly lowSample?: boolean
  readonly assets: Readonly<Record<string, QuantEventAssetHorizons>>
}

export interface QuantEventRecentPrint {
  readonly date: string
  readonly indicatorKey: string
  readonly actual: number | null
  readonly consensus: number | null
  readonly surpriseZ: number
  readonly bucket: string
  readonly quadrant: string
  readonly mpPmBp: number
  readonly cbiPmBp: number
  readonly jkGroup: string
  readonly jkLabel: string
  readonly returns: Readonly<
    Record<string, { readonly d0: number | null; readonly d1: number | null; readonly d5: number | null }>
  >
}

export type QuantEventPolarity = "HAWKISH_ON_BEAT" | "DOVISH_ON_BEAT"

export interface QuantEventStudyEntry {
  readonly totalEvents: number
  readonly polarity?: QuantEventPolarity
  readonly dateRange: readonly [string, string] | null
  readonly byBucket: Readonly<Record<string, QuantEventBucketSlice>>
  readonly byQuadrant: Readonly<Record<string, Readonly<Record<string, QuantEventBucketSlice>>>>
  readonly byJkShock: Readonly<Record<string, Readonly<Record<string, QuantEventBucketSlice>>>>
  readonly recentPrints: readonly QuantEventRecentPrint[]
}

export interface QuantJkCumulativePoint {
  readonly ts: string
  readonly mpPmBp: number
  readonly cbiPmBp: number
  readonly cumMpPmBp: number
  readonly cumCbiPmBp: number
  readonly jkLabel: string
}

export interface QuantEventStudiesBundle {
  readonly built_at_utc: string
  readonly eventTypes: readonly string[]
  readonly buckets: readonly string[]
  readonly horizons: readonly string[]
  readonly return_unit: string
  readonly jkCumulativeFomc: readonly QuantJkCumulativePoint[]
  readonly studies: Readonly<Record<string, QuantEventStudyEntry>>
}

export interface QuantWalkforwardHorizonMetrics {
  readonly nObs: number
  readonly nSignals: number
  readonly ic: number | null
  readonly hitRate: number | null
  readonly meanRetPct: number | null
  readonly sharpe?: number | null
  readonly lowSample?: boolean
  readonly hacAdjusted?: boolean
  readonly grossSharpe: number | null
  readonly netSharpe5bp: number | null
  readonly netSharpe10bp: number | null
  readonly netSharpe25bp: number | null
}

export type QuantWalkforwardWindowMap = Readonly<
  Record<"30D" | "90D" | "252D", Readonly<Record<"5D" | "20D", QuantWalkforwardHorizonMetrics>>>
>

export interface QuantWalkforwardRegimeEntry {
  readonly windows: QuantWalkforwardWindowMap
  readonly baseline1973_2026: {
    readonly sharpe20d?: number | null
    readonly winRate?: number | null
    readonly meanRet20d?: number | null
  }
  readonly vsBaseline: {
    readonly deltaSharpe20d: number | null
    readonly status: string
  }
}

export interface QuantWalkforwardAssetEntry {
  readonly symbol: string
  readonly group: string
  readonly windows: QuantWalkforwardWindowMap
  readonly baseline1973_2026: {
    readonly sharpe5d?: number | null
    readonly sharpe20d?: number | null
    readonly ic20d?: number | null
    readonly winRate?: number | null
    readonly status?: string | null
  }
  readonly vsBaseline: {
    readonly deltaSharpe20d: number | null
    readonly deltaIc20d: number | null
    readonly status: string
  }
}

export interface QuantWalkforwardAuditBundle {
  readonly built_at_utc: string
  readonly as_of: string | null
  readonly costModel: string
  readonly costBpsTiers: readonly number[]
  readonly windows: readonly ("30D" | "90D" | "252D")[]
  readonly horizons: readonly ("5D" | "20D")[]
  readonly ledger: {
    readonly totalRows: number
    readonly liveEmitRows: number
    readonly pitBackfillRows: number
    readonly backfilledThisRun: number
    readonly dateRange: readonly [string, string] | null
  }
  readonly regime: Readonly<Record<string, QuantWalkforwardRegimeEntry>>
  readonly assets: Readonly<Record<string, QuantWalkforwardAssetEntry>>
}

export interface QuantAlfredSeriesSummary {
  readonly seriesId: string
  readonly name: string
  readonly nPaired: number
  readonly nRevised: number
  readonly revisionRatePct: number
  readonly meanBias: number | null
  readonly mae: number | null
  readonly stdRevision: number | null
  readonly maxAbsRevision: number | null
  readonly maxRevisionSigned: number | null
  readonly maxRevisionTs: string | null
  readonly latestTs: string | null
  readonly latestReleaseTs: string | null
  readonly latestFirst: number | null
  readonly latestRealtime: number | null
  readonly latestDelta: number | null
  readonly latestPctDelta: number | null
  readonly recentRevisions: readonly {
    readonly ts: string
    readonly releaseTs: string | null
    readonly first: number
    readonly realtime: number
    readonly delta: number
  }[]
}

export interface QuantAlfredRevisionsBundle {
  readonly built_at_utc: string
  readonly seriesCount: number
  readonly series: readonly QuantAlfredSeriesSummary[]
}

export type QuantSeasonalityWindowKey = "10Y" | "15Y" | "ALL"

export interface QuantSeasonalityMonthStats {
  readonly month: number
  readonly label: string
  readonly nYears: number
  readonly winRatePct: number | null
  readonly medianPct: number | null
  readonly meanPct: number | null
  readonly p25Pct?: number | null
  readonly p75Pct?: number | null
}

export interface QuantSeasonalityQuarterStats {
  readonly quarter: number
  readonly label: string
  readonly nYears: number
  readonly winRatePct: number | null
  readonly medianPct: number | null
  readonly meanPct: number | null
}

export interface QuantSeasonalityYtdPoint {
  readonly day: number
  readonly monthLabel: string
  readonly ytdPct: number | null
  readonly seasonalMedianPct: number | null
  readonly seasonalMeanPct: number | null
  readonly seasonalP25Pct: number | null
  readonly seasonalP75Pct: number | null
}

export interface QuantSeasonalityWindowSlice {
  readonly nYears: number
  readonly yearRange: readonly [number, number] | null
  readonly currentYear: number
  readonly currentMonth: number
  readonly ytdCurrentPct: number | null
  readonly seasonalYtdMedianPct: number | null
  readonly months: readonly QuantSeasonalityMonthStats[]
  readonly quarters: readonly QuantSeasonalityQuarterStats[]
  readonly ytdPath: readonly QuantSeasonalityYtdPoint[]
}

export interface QuantSeasonalityAssetEntry {
  readonly symbol: string
  readonly name: string
  readonly group: string
  readonly asOf: string
  readonly firstDate: string
  readonly nTotalYears: number
  readonly currentYear: number
  readonly currentMonth: number
  readonly ytdCurrentPct: number | null
  readonly windows: Readonly<Record<QuantSeasonalityWindowKey, QuantSeasonalityWindowSlice>>
}

export interface QuantSeasonalityBundle {
  readonly asOf: string | null
  readonly startDate: string
  readonly windows: readonly QuantSeasonalityWindowKey[]
  readonly ytdDayStep: number
  readonly assets: Readonly<Record<string, QuantSeasonalityAssetEntry>>
}

export type QuantLiquidityCyclePhase = "REBOUND" | "CALM" | "SPECULATION" | "TURBULENCE"

export interface QuantLiquidityCyclePoint {
  readonly ts: string
  readonly index: number
  readonly momentum13w: number
  readonly phase: string
  readonly cb: number | null
  readonly plumbing: number | null
  readonly credit: number | null
}

export interface QuantLiquidityCycleBundle {
  readonly asOf: string | null
  readonly index: number | null
  readonly momentum13w: number | null
  readonly phase: QuantLiquidityCyclePhase
  readonly subPillars: {
    readonly cbBalanceSheet: number | null
    readonly repoPlumbing: number | null
    readonly privateCredit: number | null
  }
  readonly weights: {
    readonly cbBalanceSheet: number
    readonly repoPlumbing: number
    readonly privateCredit: number
  }
  readonly history: readonly QuantLiquidityCyclePoint[]
}

export type QuantDivergenceClassification =
  | "CONTRARIAN_BULLISH"
  | "CONTRARIAN_BEARISH"
  | "ALIGNED_BULLISH"
  | "ALIGNED_BEARISH"
  | "NEUTRAL"

export interface QuantDivergenceComponentRecord extends Record<string, unknown> {
  readonly score?: number | null
  readonly asOf?: string | null
  readonly skewZ?: number | null
  readonly baselineMean?: number | null
  readonly commercialNet?: number | null
  readonly swapNet?: number | null
}

export interface QuantDivergenceAssetEntry {
  readonly symbol: string
  readonly name: string
  readonly group: string
  readonly asOf: string | null
  readonly instScore: number | null
  readonly retailScore: number | null
  readonly divergenceScore: number | null
  readonly classification: QuantDivergenceClassification
  readonly retailSource?: string
  readonly dataNotes?: readonly string[]
  readonly staleWarning?: string | null
  readonly components: {
    readonly institutional: Readonly<Record<string, QuantDivergenceComponentRecord>>
    readonly retail: Readonly<
      Record<string, QuantDivergenceComponentRecord> & {
        readonly cotLeveragedSpeculators?: QuantDivergenceComponentRecord
      }
    >
  }
  readonly summaryEn: string
  readonly summaryId: string
}

export interface QuantInstRetailDivergenceBundle {
  readonly asOf: string | null
  readonly symbols: readonly string[]
  readonly summary: {
    readonly contrarianBullish: readonly string[]
    readonly contrarianBearish: readonly string[]
    readonly alignedBullish: readonly string[]
    readonly alignedBearish: readonly string[]
    readonly neutral: readonly string[]
  }
  readonly assets: Readonly<Record<string, QuantDivergenceAssetEntry>>
}

export interface QuantBsadfHistoryPoint {
  readonly ts: string
  readonly stat: number
  readonly cv95: number
  readonly price?: number | null
}

export interface QuantBsadfAssetEntry {
  readonly symbol: string
  readonly asOf: string | null
  readonly bsadfStat: number | null
  readonly criticalValue95: number | null
  readonly explosive: boolean
  readonly gsadfStat?: number | null
  readonly gsadfCv95?: number | null
  readonly gsadfExplosive?: boolean
  readonly peakDate: string | null
  readonly peakStat: number | null
  readonly nWeeks?: number
  readonly r0?: number
  readonly history: readonly QuantBsadfHistoryPoint[]
}

export interface QuantFxHedgeHistoryPoint {
  readonly ts: string
  readonly dxy: number | null
  readonly dxyRet20dPct: number | null
  readonly spread2yBp: number | null
  readonly spread2yChg20dBp: number | null
  readonly vix: number | null
  readonly state: string
}

export interface QuantFxHedgeRebalancing {
  readonly asOf: string | null
  readonly state: "HEDGE_REBALANCING" | "RATE_DRIVEN" | "NEUTRAL" | string
  readonly dxyClose: number | null
  readonly dxyRet20dPct: number | null
  readonly dxyRet60dPct: number | null
  readonly spread2yBp: number | null
  readonly spread2yChg20dBp: number | null
  readonly spread2yChg60dBp: number | null
  readonly vixLevel: number | null
  readonly vixChg20d: number | null
  readonly xccyEurUsdBp: number | null
  readonly weights?: Readonly<Record<string, number>>
  readonly history: readonly QuantFxHedgeHistoryPoint[]
  readonly summaryEn: string
  readonly summaryId: string
}

export interface QuantDiagnostics2025Bundle {
  readonly asOf: string | null
  readonly bsadf: Readonly<Record<string, QuantBsadfAssetEntry>>
  readonly goldEquityParadox: Record<string, unknown> | null
  readonly fxHedgeRebalancing: QuantFxHedgeRebalancing | null
}

export interface WatchQuantWorkbenchResponse {
  readonly rollingShapley: QuantRollingShapleyBundle | null
  readonly rollingShapleyAsOfUtc: string | null
  readonly eventStudies: QuantEventStudiesBundle | null
  readonly eventStudiesAsOfUtc: string | null
  readonly walkforwardAudit: QuantWalkforwardAuditBundle | null
  readonly walkforwardAuditAsOfUtc: string | null
  readonly alfredRevisions: QuantAlfredRevisionsBundle | null
  readonly alfredRevisionsAsOfUtc: string | null
  readonly seasonality?: QuantSeasonalityBundle | null
  readonly seasonalityAsOfUtc?: string | null
  readonly liquidityCycle?: QuantLiquidityCycleBundle | null
  readonly liquidityCycleAsOfUtc?: string | null
  readonly instRetailDivergence?: QuantInstRetailDivergenceBundle | null
  readonly instRetailDivergenceAsOfUtc?: string | null
  readonly diagnostics2025?: QuantDiagnostics2025Bundle | null
  readonly diagnostics2025AsOfUtc?: string | null
  readonly pitArchiveAvailable: boolean
  readonly pitArchiveAsOfUtc: string | null
  readonly signalSeriesIds: readonly string[]
  readonly signalSeriesMeta: readonly {
    readonly seriesId: string
    readonly name: string
    readonly freq: string
  }[]
}

export interface WatchQuantTokensResponse {
  readonly tokens: readonly WatchApiTokenItem[]
}

export interface WatchQuantCreateTokenResponse {
  readonly token: string
  readonly item: WatchApiTokenItem
}

export interface QuantV1SeriesResponse {
  readonly vintage: "realtime" | "first"
  readonly from: string | null
  readonly to: string | null
  readonly totalRows: number
  readonly truncated?: boolean
  readonly maxRows?: number
  readonly series: Readonly<
    Record<
      string,
      {
        readonly meta: WatchSeriesMetaRow | null
        readonly count: number
        readonly points: readonly {
          readonly ts: string
          readonly value: number
          readonly releaseTs: string | null
          readonly source: string
        }[]
      }
    >
  >
}

export interface QuantV1PitPoint {
  readonly ts: string
  readonly value: number
  readonly vintage: string
  readonly releaseTs: string | null
  readonly source: string
}

export interface QuantV1PitResponse {
  readonly asOf: string
  readonly truncated?: boolean
  readonly maxRows?: number
  readonly series: Readonly<
    Record<
      string,
      {
        readonly meta: WatchSeriesMetaRow | null
        readonly publicationLagDays: number
        readonly count: number
        readonly latest: QuantV1PitPoint | null
        readonly points: readonly QuantV1PitPoint[]
      }
    >
  >
}

export const watchApi = {
  bootstrap: (signal?: SignalArg) => getJson<WatchBootstrapResponse>("/api/watch/bootstrap", signal),
  impact: (signal?: SignalArg) => getJson<WatchImpactResponse>("/api/watch/impact", signal),
  macro: (signal?: SignalArg) => getJson<WatchMacroResponse>("/api/watch/macro", signal),
  pillarLineage: (block: string, signal?: AbortSignal) =>
    getJson<WatchPillarLineageResponse>(
      `/api/watch/lineage/pillar/${encodeURIComponent(block)}`,
      signal
    ),
  seriesHistory: (seriesId: string, limit = 400, vintage = "realtime", signal?: AbortSignal) =>
    getJson<WatchSeriesHistoryResponse>(
      `/api/watch/series/${encodeURIComponent(seriesId)}?limit=${limit}&vintage=${encodeURIComponent(vintage)}`,
      signal
    ),
  seriesBatch: (
    ids: readonly string[],
    range: WatchSeriesRange = "1Y",
    opts?: {
      readonly from?: string
      readonly to?: string
      readonly vintage?: string
      readonly signal?: AbortSignal
    }
  ) => {
    const sp = new URLSearchParams()
    sp.set("ids", ids.join(","))
    sp.set("range", range)
    if (opts?.from) sp.set("from", opts.from)
    if (opts?.to) sp.set("to", opts.to)
    if (opts?.vintage) sp.set("vintage", opts.vintage)
    return getJson<WatchSeriesBatchResponse>(`/api/watch/series/batch?${sp.toString()}`, opts?.signal)
  },
  catalog: (signal?: SignalArg) => getJson<WatchCatalogResponse>("/api/watch/catalog", signal),
  flowDomain: (
    domain: WatchDomainName,
    entity?: string,
    limit = 400,
    opts?: { readonly from?: string; readonly to?: string; readonly signal?: AbortSignal }
  ) => {
    const sp = new URLSearchParams()
    sp.set("limit", String(limit))
    if (entity) sp.set("entity", entity)
    if (opts?.from) sp.set("from", opts.from)
    if (opts?.to) sp.set("to", opts.to)
    return getJson<WatchFlowDomainResponse>(
      `/api/watch/flow/${encodeURIComponent(domain)}?${sp.toString()}`,
      opts?.signal
    )
  },
  news: (asset?: string, limit = 80, signal?: AbortSignal) =>
    getJson<WatchNewsResponse>(
      `/api/watch/news?limit=${limit}${asset ? `&asset=${encodeURIComponent(asset)}` : ""}`,
      signal
    ),
  audit: (signal?: SignalArg) => getJson<WatchAuditResponse>("/api/watch/audit", signal),
  compute: (
    payload: { readonly params?: Partial<CalcParams>; readonly symbol?: string | null },
    signal?: AbortSignal
  ) => postJson<WatchComputeResponse>("/api/watch/compute", payload, signal),
  updatePreferences: (patch: {
    readonly watchlist?: readonly string[]
    readonly uiMode?: WatchUiMode
    readonly timezone?: WatchTimezone
    readonly layout?: Record<string, unknown>
  }) =>
    fetchJson<WatchUserPreferencesDto>("/api/watch/preferences", {
      method: "PUT",
      body: JSON.stringify(patch)
    }),
  alertsHistory: (
    opts?: { readonly limit?: number; readonly type?: string },
    signal?: AbortSignal
  ) => {
    const sp = new URLSearchParams()
    sp.set("limit", String(opts?.limit ?? 50))
    if (opts?.type && opts.type !== "ALL") sp.set("type", opts.type)
    return getJson<WatchAlertHistoryResponse>(`/api/watch/alerts/history?${sp.toString()}`, signal)
  },
  markAlertsRead: (payload: { readonly ids?: readonly string[]; readonly all?: boolean }) =>
    postJson<{ readonly ok: boolean }>("/api/watch/alerts/read", payload),
  alertRules: (signal?: SignalArg) => getJson<WatchAlertRulesResponse>("/api/watch/alerts/rules", signal),
  createAlertRule: (payload: CreateWatchAlertRulePayload) =>
    postJson<{ readonly rule: WatchAlertRuleItem }>("/api/watch/alerts/rules", payload),
  deleteAlertRule: (id: string) =>
    fetchJson<{ readonly ok: boolean }>(`/api/watch/alerts/rules/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }),
  alertDeliveryStatus: (signal?: SignalArg) =>
    getJson<WatchAlertDeliveryStatusResponse>("/api/watch/alerts/status", signal),
  testAlertDelivery: (channel: "telegram" | "discord" | "all") =>
    postJson<WatchAlertTestResponse>("/api/watch/alerts/test", { channel }),
  quantWorkbench: (signal?: SignalArg) =>
    getJson<WatchQuantWorkbenchResponse>("/api/watch/quant/workbench", signal),
  quantAnalogues: (payload: WatchQuantAnaloguesRequest, signal?: AbortSignal) =>
    postJson<WatchQuantAnaloguesResponse>("/api/watch/quant/analogues", payload, signal),
  quantCorrelation: (signal?: SignalArg) =>
    getJson<WatchQuantCorrelationResponse>("/api/watch/quant/correlation", signal),
  quantLeadLag: (seriesA: string, seriesB: string, maxLag = 20, signal?: AbortSignal) => {
    const sp = new URLSearchParams()
    sp.set("seriesA", seriesA)
    sp.set("seriesB", seriesB)
    sp.set("maxLag", String(maxLag))
    return getJson<WatchQuantLeadLagResponse>(`/api/watch/quant/lead-lag?${sp.toString()}`, signal)
  },
  quantPortfolioStress: (positions: readonly PortfolioPositionInput[], signal?: AbortSignal) =>
    postJson<PortfolioStressResult>("/api/watch/quant/portfolio-stress", { positions }, signal),
  quantFormula: (
    payload: {
      readonly expression: string
      readonly targetSymbol?: string | null
      readonly corrWindow?: number
    },
    signal?: AbortSignal
  ) => postJson<WatchQuantFormulaResponse>("/api/watch/quant/formula", payload, signal),
  quantRevisions: (seriesId: string, signal?: AbortSignal) =>
    getJson<WatchQuantRevisionsResponse>(
      `/api/watch/quant/revisions/${encodeURIComponent(seriesId)}`,
      signal
    ),
  quantTokens: (signal?: SignalArg) => getJson<WatchQuantTokensResponse>("/api/watch/quant/tokens", signal),
  createQuantToken: (payload: { readonly name: string; readonly scopes?: readonly string[] }) =>
    postJson<WatchQuantCreateTokenResponse>("/api/watch/quant/tokens", payload),
  revokeQuantToken: (id: string) =>
    fetchJson<{ readonly ok: true }>(`/api/watch/quant/tokens/${encodeURIComponent(id)}`, {
      method: "DELETE"
    }),
  quantV1Series: (
    opts: {
      readonly ids: readonly string[]
      readonly from?: string
      readonly to?: string
      readonly vintage?: "realtime" | "first"
    },
    signal?: AbortSignal
  ) => {
    const sp = new URLSearchParams()
    sp.set("ids", opts.ids.join(","))
    if (opts.from) sp.set("from", opts.from)
    if (opts.to) sp.set("to", opts.to)
    if (opts.vintage) sp.set("vintage", opts.vintage)
    return getJson<QuantV1SeriesResponse>(`/api/quant/v1/series?${sp.toString()}`, signal)
  },
  quantV1Pit: (
    opts: { readonly asOf: string; readonly ids: readonly string[] },
    signal?: AbortSignal
  ) => {
    const sp = new URLSearchParams()
    sp.set("as_of", opts.asOf)
    sp.set("ids", opts.ids.join(","))
    return getJson<QuantV1PitResponse>(`/api/quant/v1/pit?${sp.toString()}`, signal)
  },
  buildQuantExportUrl: (opts: {
    readonly ids: readonly string[]
    readonly format: "csv" | "jsonl" | "parquet"
    readonly from?: string
    readonly to?: string
    readonly vintage?: "realtime" | "first"
  }) => {
    const sp = new URLSearchParams()
    sp.set("ids", opts.ids.join(","))
    sp.set("format", opts.format)
    if (opts.from) sp.set("from", opts.from)
    if (opts.to) sp.set("to", opts.to)
    if (opts.vintage) sp.set("vintage", opts.vintage)
    return `/api/quant/v1/export?${sp.toString()}`
  }
}

export const getWatchAlertDeliveryStatus = watchApi.alertDeliveryStatus
export const testWatchAlertDelivery = watchApi.testAlertDelivery
export const getWatchQuantLeadLag = watchApi.quantLeadLag

export const crmApi = {
  listMyPlans: (opts?: { readonly periodType?: string; readonly symbol?: string }) => {
    const sp = new URLSearchParams()
    if (opts?.periodType) sp.set("periodType", opts.periodType)
    if (opts?.symbol) sp.set("symbol", opts.symbol)
    const qs = sp.toString()
    return fetchJson<CrmPlansMineResponse>(`/api/plans/mine${qs ? `?${qs}` : ""}`)
  },
  createPlan: (payload: CreateCrmPlanPayload) =>
    fetchJson<{ readonly plan: CrmTradingPlanItem }>("/api/plans", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  listJournal: (opts?: { readonly q?: string }) => {
    const sp = new URLSearchParams()
    if (opts?.q) sp.set("q", opts.q)
    const qs = sp.toString()
    return fetchJson<CrmJournalListResponse>(`/api/journal${qs ? `?${qs}` : ""}`)
  },
  createTrade: (payload: CreateCrmTradePayload) =>
    fetchJson<{ readonly trade: CrmTradeJournalItem }>("/api/journal", {
      method: "POST",
      body: JSON.stringify(payload)
    })
}
