import type {
  BestLagResult,
  CrossAssetQuantResult,
  FormulaDslResult,
  RegimeAnalogueMetric,
  RegimeAnalogueResult,
  RollingCorrPoint,
  WatchApiTokenItem
} from "@phark/shared"
import type { WatchSeriesMetaRow } from "./apiTypes"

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
  readonly effectiveIndependentBets?: number | null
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
    readonly sharpe5d?: number | null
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
  readonly excludedStale?: boolean
  readonly ageHours?: number | null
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
        readonly okxFunding?: QuantDivergenceComponentRecord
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
