import type {
  AssetClass,
  CalcParams,
  LiveShapleyResult,
  PlanBias,
  PlanPeriodType,
  RecomputedAssetImpact,
  RecomputedMacroResult,
  TradeDirection,
  WatchDomainName,
  WatchGlossaryEntry,
  WatchUserPreferencesDto
} from "@phark/shared"

export interface WatchDataDisclosures {
  readonly pillarEQtBaseline?: string
  readonly d032HyOas3yWindow?: string
  readonly [k: string]: string | undefined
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
  readonly disclosures?: WatchDataDisclosures | null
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
  readonly disclosures?: WatchDataDisclosures | null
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
  readonly regime: (Record<string, unknown> & { readonly disclosures?: WatchDataDisclosures | null }) | null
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
  readonly regime: (Record<string, unknown> & { readonly disclosures?: WatchDataDisclosures | null }) | null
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
  readonly regime: (Record<string, unknown> & { readonly disclosures?: WatchDataDisclosures | null }) | null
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
