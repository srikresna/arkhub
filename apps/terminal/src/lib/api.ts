export * from "./apiTypes"
export * from "./apiQuantTypes"
export * from "./apiI095Types"
export * from "./apiI096Types"
export * from "./apiI101"
export * from "./apiFxG8Types"
export * from "./apiClient"

import type { QuantEventDistStats, QuantEventPolarity, QuantEventStudiesBundle } from "./apiQuantTypes"
import type { QuantConditionalRegimeSlice, QuantEventIntelligenceBundle } from "./apiQuantExtendedTypes"

export interface QuantNowcastAnchoredBand {
  readonly point?: number | null
  readonly bandLow?: number | null
  readonly bandHigh?: number | null
  readonly halfWidth?: number | null
  readonly consensus?: number | null
  readonly modelEstimate?: number | null
}

export interface QuantNowcastValidation {
  readonly nOos: number
  readonly rmseModel: number | null
  readonly rmseConsensus: number | null
  readonly rmseNaive: number | null
  readonly rmseConsensusBlend?: number | null
  readonly blendWeight?: number | null
  readonly skillVsConsensusPct: number | null
  readonly directionHitRatePct: number | null
  readonly directionN?: number
  readonly dmStat?: number | null
  readonly dmPValue?: number | null
  readonly architectureMode?: string | null
  readonly consensusBlendEstimate?: number | null
  readonly consensusAnchoredEstimate?: number | QuantNowcastAnchoredBand | null
  readonly naturalFloorNote?: string | null
  readonly status: "VALIDATED" | "EXPERIMENTAL" | "LOW_SAMPLE" | string
}

export interface QuantNowcastCbWatch {
  readonly bank: string
  readonly currency?: string | null
  readonly asOf?: string | null
  readonly meetingDate?: string | null
  readonly currentRate?: number | null
  readonly impliedRate?: number | null
  readonly stepBp?: number | null
  readonly pricedBp12m?: number | null
  readonly probEase?: number | null
  readonly probHold?: number | null
  readonly probHike?: number | null
  readonly method?: string | null
}

export interface QuantGlobalEventBucketStats {
  readonly D0: QuantEventDistStats
  readonly "D+1": QuantEventDistStats
  readonly "D+5": QuantEventDistStats
}

export interface QuantGlobalEventAssetEntry {
  readonly byBucket: Readonly<Record<string, QuantGlobalEventBucketStats>>
  readonly pooled?: (QuantConditionalRegimeSlice & { readonly continuationRatePct?: number | null }) | null
  readonly byRegime?: Readonly<Record<string, QuantConditionalRegimeSlice>> | null
  readonly continuationRatePct?: number | null
}

export interface QuantGlobalEventRecentPrint {
  readonly date: string
  readonly indicatorKey: string
  readonly actual: number | null
  readonly consensus: number | null
  readonly surpriseZ: number
  readonly bucket: string
  readonly rhoRegime?: string | null
  readonly returns: Readonly<
    Record<string, { readonly d0: number | null; readonly d1: number | null; readonly d5: number | null }>
  >
}

export interface QuantGlobalEventStudyEntry {
  readonly family: string
  readonly label: string
  readonly country: string
  readonly polarity?: QuantEventPolarity | string
  readonly sigmaPit?: number | null
  readonly totalEvents: number
  readonly dateRange: readonly [string, string] | null
  readonly targetAssets: readonly string[]
  readonly assets: Readonly<Record<string, QuantGlobalEventAssetEntry>>
  readonly recentPrints: readonly QuantGlobalEventRecentPrint[]
}

export interface QuantGlobalEventStudiesBundle {
  readonly built_at_utc?: string | null
  readonly asOf?: string | null
  readonly displayOnly?: boolean
  readonly probabilisticBoundary?: string | null
  readonly economies: readonly string[]
  readonly families: readonly string[]
  readonly buckets?: readonly string[]
  readonly horizons?: readonly string[]
  readonly returnUnit?: string
  readonly approxBytes?: number
  readonly currentMacroRegime?: {
    readonly asOf?: string | null
    readonly rhoSB60d?: number | null
    readonly regime?: string | null
    readonly source?: string | null
  } | null
  readonly studies: Readonly<Record<string, QuantGlobalEventStudyEntry>>
}

export interface QuantNewsCatalystAssetImpact {
  readonly n: number
  readonly lowSample: boolean
  readonly medianD0Pct: number | null
  readonly iqrD0Pct?: number | null
  readonly hitRateD0Pct: number | null
  readonly medianD1Pct?: number | null
  readonly iqrD1Pct?: number | null
  readonly hitRateD1Pct?: number | null
  readonly medianD5Pct: number | null
  readonly iqrD5Pct?: number | null
  readonly hitRateD5Pct?: number | null
}

export interface QuantNewsCatalystEmpiricalEntry {
  readonly archetype: string
  readonly label: string
  readonly episodeCount: number
  readonly lowSample: boolean
  readonly recentEpisodeDates: readonly string[]
  readonly affectedAssets: readonly string[]
  readonly assets: Readonly<Record<string, QuantNewsCatalystAssetImpact>>
}

export interface QuantNewsCatalystActiveItem {
  readonly archetype: string
  readonly label: string
  readonly severity: "HIGH" | "ELEVATED" | string
  readonly affectedAssets: readonly string[]
  readonly headline: string
  readonly source: string
  readonly publishedAtUtc: string
  readonly velocityRatio: number
  readonly matchCount24h: number
  readonly cbTriggered: boolean
  readonly cbToneScore?: number | null
  readonly cbStance?: string | null
  readonly episodeCount: number
  readonly lowSample: boolean
  readonly empiricalSummary: Readonly<Record<string, QuantNewsCatalystAssetImpact>>
  readonly displayOnly?: boolean
}

export interface QuantNewsCatalystImpactBundle {
  readonly built_at_utc?: string | null
  readonly asOf?: string | null
  readonly displayOnly?: boolean
  readonly probabilisticBoundary?: string | null
  readonly velocityThreshold?: number
  readonly episodeWindowDays?: number
  readonly archetypes?: readonly string[]
  readonly approxBytes?: number
  readonly activeCatalysts: readonly QuantNewsCatalystActiveItem[]
  readonly empiricalImpactTable: Readonly<Record<string, QuantNewsCatalystEmpiricalEntry>>
  readonly methodology?: Readonly<Record<string, unknown>> | null
}

export interface WatchQuantEventsResponse {
  readonly eventStudies: QuantEventStudiesBundle | null
  readonly eventStudiesAsOfUtc: string | null
  readonly eventIntelligence?: QuantEventIntelligenceBundle | null
  readonly eventIntelligenceAsOfUtc?: string | null
  readonly globalEventStudies?: QuantGlobalEventStudiesBundle | null
  readonly globalEventStudiesAsOfUtc?: string | null
  readonly newsCatalystImpact?: QuantNewsCatalystImpactBundle | null
  readonly newsCatalystImpactAsOfUtc?: string | null
}

declare module "./apiQuantTypes" {
  interface WatchQuantWorkbenchResponse {
    readonly globalEventStudies?: QuantGlobalEventStudiesBundle | null
    readonly globalEventStudiesAsOfUtc?: string | null
    readonly newsCatalystImpact?: QuantNewsCatalystImpactBundle | null
    readonly newsCatalystImpactAsOfUtc?: string | null
  }
}

declare module "./apiQuantExtendedTypes" {
  interface QuantUpcomingNowcastItem {
    readonly country?: string | null
    readonly nowcastValidation?: QuantNowcastValidation | null
    readonly cbWatch?: QuantNowcastCbWatch | null
    readonly architectureMode?: string | null
    readonly consensusBlendEstimate?: number | null
    readonly consensusAnchoredEstimate?: number | QuantNowcastAnchoredBand | null
    readonly naturalFloorNote?: string | null
    readonly displayOnly?: boolean
  }

  interface QuantConditionalAssetEntry {
    readonly pooled?: QuantConditionalRegimeSlice | null
    readonly latestCotZ?: number | null
    readonly cotCrowdingState?: string | null
  }

  interface QuantEventIntelligenceBundle {
    readonly latestSpots?: Readonly<Record<string, number>> | null
  }

  interface QuantIntradayExtendedAsset {
    readonly car_120m_pct?: number | null
    readonly pre_drift_pct?: number | null
    readonly jump_15m_pct?: number | null
    readonly post_move_pct?: number | null
    readonly jump_share_pct?: number | null
    readonly fade_ratio?: number | null
    readonly post_behavior?: string | null
    readonly statement_30m_pct?: number | null
    readonly presser_30m_pct?: number | null
    readonly presser_60m_pct?: number | null
    readonly presser_reversal?: boolean | null
  }

  interface QuantIntradayExtendedEvent {
    readonly release_time_et?: string | null
    readonly presser_time_et?: string | null
  }
}
