import type { TracePillarId, WaveCIntelBundle } from "@phark/shared"
import type {
  AssetImpactItem,
  WatchDecisionSheetResponse,
  WatchGexCtaResponse,
  WatchMacroResponse,
  WatchQuantCorrelationResponse,
  WatchQuantWorkbenchResponse,
  WatchSeriesBundleEntry
} from "@/lib/api"
import type { PageId } from "@/lib/navigation"

export type TransmissionImpulseId = "l1_growth" | "l1_inflation" | "l1_policy" | "l1_fiscal"
export type TransmissionPipeId = "l2_rates" | "l2_liquidity" | "l2_credit" | "l2_fx"
export type TransmissionGateId = "r1_stock_bond" | "r2_gold_paradox" | "r3_reserve_knee" | "r4_gex_cta"
export type TransmissionCompactAssetId = "l4_xau" | "l4_eq" | "l4_btc" | "l4_g8fx" | "l4_comm"

export type TransmissionNodeId =
  | TransmissionImpulseId
  | TransmissionPipeId
  | TransmissionGateId
  | TransmissionCompactAssetId

export type TransmissionChannelFilter =
  | "all_active"
  | "rates"
  | "liquidity"
  | "credit"
  | "fx"
  | "regime_breaks"

export type TransmissionPolarity = "easing" | "tightening" | "regime_break" | "neutral"
export type TransmissionGateStatus = "BREAK" | "WATCH" | "NORMAL"
export type TransmissionSpilloverRole = "TX" | "RX" | "NEUTRAL" | "UNAVAILABLE"
export type TransmissionActionBucket = "TOP_LONGS" | "TOP_SHORTS" | "WAIT_PULLBACK" | "FLAT_VETOED"
export type TransmissionWeightSource = "shapley_r2" | "ridge_ols" | "pillar_z" | "gfevd" | "none"

export const TRANSMISSION_CHANNEL_FILTERS: readonly TransmissionChannelFilter[] = [
  "all_active",
  "rates",
  "liquidity",
  "credit",
  "fx",
  "regime_breaks"
]

export const TRANSMISSION_CORE_ASSETS = [
  "XAUUSD",
  "XAGUSD",
  "HG1",
  "CL1",
  "BZ1",
  "ES1",
  "NQ1",
  "YM1",
  "DXY",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "BTCUSD",
  "ETHUSD"
] as const

export const TRANSMISSION_PIPE_IDS: readonly TransmissionPipeId[] = [
  "l2_rates",
  "l2_liquidity",
  "l2_credit",
  "l2_fx"
]

export const TRANSMISSION_PIPE_CHANNELS: Readonly<
  Record<TransmissionPipeId, Exclude<TransmissionChannelFilter, "all_active" | "regime_breaks">>
> = {
  l2_rates: "rates",
  l2_liquidity: "liquidity",
  l2_credit: "credit",
  l2_fx: "fx"
}

export const TRANSMISSION_FILTER_TO_PIPE: Readonly<
  Partial<Record<TransmissionChannelFilter, TransmissionPipeId>>
> = {
  rates: "l2_rates",
  liquidity: "l2_liquidity",
  credit: "l2_credit",
  fx: "l2_fx"
}

export const TRANSMISSION_FACTOR_TO_PIPE: Readonly<Record<string, TransmissionPipeId>> = {
  real_yield_10y: "l2_rates",
  yield_2y: "l2_rates",
  breakeven_10y: "l2_rates",
  dfii10: "l2_rates",
  dgs2: "l2_rates",
  t10yie: "l2_rates",
  t5yifr: "l2_rates",
  acmtp10: "l2_rates",
  oil_cl1: "l2_rates",
  cl1: "l2_rates",
  "fred:dfii10": "l2_rates",
  "fred:dgs2": "l2_rates",
  "fred:t10yie": "l2_rates",
  "nyfed:acmtp10": "l2_rates",
  net_liq: "l2_liquidity",
  net_liquidity: "l2_liquidity",
  fed_net_liq: "l2_liquidity",
  sofr_iorb: "l2_liquidity",
  g3_liq: "l2_liquidity",
  bis_gli: "l2_liquidity",
  liq_cycle: "l2_liquidity",
  hy_oas: "l2_credit",
  vix_vol: "l2_credit",
  gvz_vol: "l2_credit",
  vix: "l2_credit",
  move: "l2_credit",
  ebp: "l2_credit",
  ofr_fsi: "l2_credit",
  vvix: "l2_credit",
  cor1m: "l2_credit",
  baa_aaa: "l2_credit",
  btc_dvol: "l2_credit",
  "fred:bamlh0a0hym2": "l2_credit",
  "fred:vixcls": "l2_credit",
  dxy_daily: "l2_fx",
  dxy: "l2_fx",
  broad_usd: "l2_fx",
  dtwexbgs: "l2_fx",
  "fred:dtwexbgs": "l2_fx",
  "price:dxy": "l2_fx"
}

export const TRANSMISSION_DEFAULT_ASSET_META: Readonly<
  Record<string, readonly [string, AssetImpactItem["group"]]>
> = {
  XAUUSD: ["Gold", "METALS"],
  XAGUSD: ["Silver", "METALS"],
  HG1: ["Copper", "METALS"],
  CL1: ["WTI Crude", "ENERGY"],
  BZ1: ["Brent Crude", "ENERGY"],
  ES1: ["S&P 500", "INDICES"],
  NQ1: ["Nasdaq 100", "INDICES"],
  YM1: ["Dow Jones", "INDICES"],
  DXY: ["US Dollar Index", "FX"],
  EURUSD: ["Euro / USD", "FX"],
  GBPUSD: ["Pound / USD", "FX"],
  USDJPY: ["USD / Yen", "FX"],
  BTCUSD: ["Bitcoin", "CRYPTO"],
  ETHUSD: ["Ethereum", "CRYPTO"]
}

export interface TransmissionDagInput {
  readonly macro?: WatchMacroResponse | null
  readonly seriesBundles?: Readonly<Record<string, WatchSeriesBundleEntry>> | null
  readonly assets?: readonly AssetImpactItem[] | null
  readonly workbench?: WatchQuantWorkbenchResponse | null
  readonly correlations?: WatchQuantCorrelationResponse | Record<string, unknown> | null
  readonly gexCta?: WatchGexCtaResponse | null
  readonly decisionSheet?: WatchDecisionSheetResponse | null
  readonly waveC?: WaveCIntelBundle | null
}

export interface TransmissionProMetric {
  readonly labelId: string
  readonly labelEn: string
  readonly value: string
}

export interface TransmissionInspectorMemberAsset {
  readonly symbol: string
  readonly verdict: "TAILWIND" | "MIXED" | "HEADWIND" | "UNKNOWN"
  readonly score: number | null
  readonly isDisplayOnly: boolean
}

export interface TransmissionInspectorCopy {
  readonly id: string
  readonly kind: "impulse" | "pipe" | "gate" | "asset" | "edge"
  readonly titleId: string
  readonly titleEn: string
  readonly beginnerId: string
  readonly beginnerEn: string
  readonly proMetrics: readonly TransmissionProMetric[]
  readonly memberAssets?: readonly TransmissionInspectorMemberAsset[]
  readonly jumpPageId?: PageId | null
  readonly jumpSymbol?: string | null
  readonly seriesId?: string | null
}

export interface TransmissionImpulseNode {
  readonly id: TransmissionImpulseId
  readonly layer: 1
  readonly labelId: string
  readonly labelEn: string
  readonly shortLabel: string
  readonly primaryValue: number | null
  readonly primaryFormatted: string
  readonly delta20d: number | null
  readonly deltaFormatted: string
  readonly pillarId: "A" | "B" | "C" | "E" | null
  readonly pillarZ: number | null
  readonly subMetricId: string
  readonly subMetricEn: string
  readonly shockTag: string | null
  readonly polarity: TransmissionPolarity
  readonly sparkline20d: readonly number[]
  readonly seriesId: string | null
  readonly jumpPageId: PageId
  readonly inspector: TransmissionInspectorCopy
}

export interface TransmissionPipeNode {
  readonly id: TransmissionPipeId
  readonly layer: 2
  readonly labelId: string
  readonly labelEn: string
  readonly shortLabel: string
  readonly seriesId: string
  readonly primaryValue: number | null
  readonly primaryFormatted: string
  readonly delta20d: number | null
  readonly deltaFormatted: string
  readonly subMetricId: string
  readonly subMetricEn: string
  readonly polarity: TransmissionPolarity
  readonly sparkline20d: readonly number[]
  readonly gfevdTo: number | null
  readonly gfevdFrom: number | null
  readonly gfevdNet: number | null
  readonly gfevdRole: TransmissionSpilloverRole
  readonly avgShapleySharePct: number | null
  readonly jumpPageId: PageId
  readonly inspector: TransmissionInspectorCopy
}

export interface TransmissionGateNode {
  readonly id: TransmissionGateId
  readonly layer: 3
  readonly labelId: string
  readonly labelEn: string
  readonly shortLabel: string
  readonly status: TransmissionGateStatus
  readonly isActive: boolean
  readonly isAmplifier: boolean
  readonly metricFormatted: string
  readonly summaryId: string
  readonly summaryEn: string
  readonly jumpPageId: PageId
  readonly jumpSymbol?: string | null
  readonly inspector: TransmissionInspectorCopy
}

export interface TransmissionCompactAssetNode {
  readonly id: TransmissionCompactAssetId
  readonly layer: 4
  readonly leadSymbol: string
  readonly labelId: string
  readonly labelEn: string
  readonly subTag: string | null
  readonly members: readonly string[]
  readonly score: number | null
  readonly verdict: "TAILWIND" | "MIXED" | "HEADWIND" | "UNKNOWN"
  readonly actionBucket: TransmissionActionBucket | null
  readonly macroR2Pct: number | null
  readonly topPipeId: TransmissionPipeId | null
  readonly topPipeSharePct: number | null
  readonly pipeShares: Readonly<Record<TransmissionPipeId, number>>
  readonly chg20dPct: number | null
  readonly vetoActive: boolean
  readonly sparkline30d: readonly number[]
  readonly jumpSymbol: string
  readonly inspector: TransmissionInspectorCopy
}

export interface TransmissionCoreAssetRow {
  readonly symbol: string
  readonly name: string
  readonly group: AssetImpactItem["group"] | "UNKNOWN"
  readonly isCore: boolean
  readonly isDisplayOnly: boolean
  readonly score: number | null
  readonly verdict: "TAILWIND" | "MIXED" | "HEADWIND" | "UNKNOWN"
  readonly actionBucket: TransmissionActionBucket | null
  readonly maxRiskScalar: number | null
  readonly macroR2Pct: number | null
  readonly topPipeId: TransmissionPipeId | null
  readonly pipeShares: Readonly<Record<TransmissionPipeId, number>>
  readonly pipeBetas: Readonly<Record<TransmissionPipeId, number | null>>
  readonly ridgeBetas: Readonly<Record<string, number | null>>
  readonly beta60Vs252Flip: boolean
  readonly gfevdNet: number | null
  readonly chg20dPct: number | null
  readonly sparkline30d: readonly number[]
  readonly vetoActive: boolean
}

export interface TransmissionEdge {
  readonly id: string
  readonly source: TransmissionImpulseId | TransmissionPipeId
  readonly target: TransmissionPipeId | TransmissionCompactAssetId
  readonly stage: "L1_L2" | "L2_L2" | "L2_L4"
  readonly channel: Exclude<TransmissionChannelFilter, "all_active" | "regime_breaks">
  readonly weightScore: number | null
  readonly shapleySharePct: number | null
  readonly beta: number | null
  readonly weightSource: TransmissionWeightSource
  readonly polarity: TransmissionPolarity
  readonly isRegimeBreak: boolean
  readonly isAmplified: boolean
  readonly isDominant: boolean
  readonly strokeWidth: number
  readonly gateIds: readonly TransmissionGateId[]
  readonly inspector: TransmissionInspectorCopy
}

export interface TransmissionSynthesisHeaderModel {
  readonly dominantPipe: {
    readonly pipeId: TransmissionPipeId
    readonly labelId: string
    readonly labelEn: string
    readonly gfevdNetTx: number | null
    readonly avgShapleySharePct: number | null
    readonly topShapleySharePct: number | null
    readonly tci: number | null
    readonly summaryId: string
    readonly summaryEn: string
  }
  readonly regimeLens: {
    readonly dalioQuadrant: string
    readonly stockBondBeta60d: number | null
    readonly stockBondRegime: "INFLATION_SUPPLY" | "GROWTH_HEDGE" | "NEUTRAL" | "UNKNOWN"
    readonly reserveStatus: "Ample" | "Watch" | "Scarce" | "Unknown"
    readonly sofrIorbBp: number | null
    readonly summaryId: string
    readonly summaryEn: string
  }
  readonly regimeBreaks: {
    readonly activeCount: number
    readonly watchCount: number
    readonly items: readonly {
      readonly id: TransmissionGateId
      readonly labelId: string
      readonly labelEn: string
      readonly status: "BREAK" | "WATCH"
      readonly detailId: string
      readonly detailEn: string
    }[]
    readonly summaryId: string
    readonly summaryEn: string
  }
  readonly macroR2Confidence: {
    readonly avgR2Pct: number | null
    readonly medianR2Pct: number | null
    readonly sampleCount: number
    readonly regime: "MACRO_DRIVEN" | "BALANCED" | "IDIOSYNCRATIC" | "UNAVAILABLE"
    readonly summaryId: string
    readonly summaryEn: string
  }
}

export interface TransmissionCatalystPill {
  readonly archetype: string
  readonly label: string
  readonly headline: string
  readonly severity: string | null
}

export interface TransmissionCatalystSummary {
  readonly oilPhysicalRegime: string | null
  readonly bojRisk: string | null
  readonly boeStance: string | null
  readonly maxJumpProbPct: number | null
  readonly maxJumpSymbol: string | null
  readonly topStraddleLabel: string | null
  readonly topStraddleIvRv: number | null
  readonly activeCatalysts: readonly TransmissionCatalystPill[]
}

export interface TransmissionPillarSummary {
  readonly pillarId: TracePillarId
  readonly shortLabelId: string
  readonly shortLabelEn: string
  readonly value: number | null
  readonly weight: number | null
  readonly state: string
  readonly zFormula: string | null
  readonly partsCount: number
  readonly primarySeriesId: string | null
  readonly jumpPageId: PageId
}

export interface TransmissionFlowGateAsset {
  readonly symbol: string
  readonly instScore: number
  readonly retailScore: number
  readonly gap: number
}

export interface TransmissionFlowGateSummary {
  readonly status: TransmissionGateStatus
  readonly trackedCount: number
  readonly extremeCount: number
  readonly topDivergence: TransmissionFlowGateAsset | null
  readonly divergentAssets: readonly TransmissionFlowGateAsset[]
  readonly summaryId: string
  readonly summaryEn: string
}

export interface TransmissionEcosystemOverlay {
  readonly catalysts: TransmissionCatalystSummary
  readonly sixPillars: readonly TransmissionPillarSummary[]
  readonly flowGate: TransmissionFlowGateSummary
}

export interface TransmissionDagModel {
  readonly asOfUtc: string | null
  readonly synthesis: TransmissionSynthesisHeaderModel
  readonly impulses: readonly TransmissionImpulseNode[]
  readonly pipes: readonly TransmissionPipeNode[]
  readonly gates: readonly TransmissionGateNode[]
  readonly compactAssets: readonly TransmissionCompactAssetNode[]
  readonly fullCoreAssets: readonly TransmissionCoreAssetRow[]
  readonly edges: readonly TransmissionEdge[]
  readonly inspectorById: Readonly<Record<string, TransmissionInspectorCopy>>
  readonly ecosystem: TransmissionEcosystemOverlay
}

export interface VisibleGraphState {
  readonly filter: TransmissionChannelFilter
  readonly focusedNodeId: string | null
  readonly nodeOpacity: Readonly<Record<string, number>>
  readonly edgeOpacity: Readonly<Record<string, number>>
  readonly highlightedNodeIds: readonly string[]
  readonly highlightedEdgeIds: readonly string[]
}
