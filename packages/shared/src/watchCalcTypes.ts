import type { PillarId, PresetId } from "./watchPresets"

export type SeriesPoint = readonly [string, number]
export type SeriesMap = Readonly<Record<string, readonly SeriesPoint[]>>

export interface RollingBandPoint {
  readonly ts: string
  readonly value: number
  readonly mean: number | null
  readonly std: number | null
  readonly upper1Sigma: number | null
  readonly lower1Sigma: number | null
  readonly upper2Sigma: number | null
  readonly lower2Sigma: number | null
  readonly p20: number | null
  readonly p50: number | null
  readonly p80: number | null
}

export interface PillarComponentDetail {
  readonly seriesId: string
  readonly role: "z" | "state" | "display"
  readonly sign: 1 | -1
  readonly weight: number | null
  readonly z: number | null
  readonly window: number | null
  readonly nObs: number
  readonly ts: string | null
}

export interface RecomputedPillar {
  readonly id: PillarId
  readonly label: string
  readonly state: string
  readonly detail: string
  readonly z: number | null
  readonly heatZ?: number | null
  readonly parts: readonly string[]
  readonly denominatorW: number | null
  readonly partsDetail: readonly PillarComponentDetail[]
}

export interface MacroGhostBaseline {
  readonly regimeScore: number
  readonly regimeLabel: "RISK_ON" | "RISK_OFF" | "TRANSITION"
  readonly quadrant: string
  readonly pillarScores: Readonly<Record<PillarId, number | null>>
}

export interface RecomputedMacroResult {
  readonly presetId: PresetId
  readonly isModified: boolean
  readonly modifiedCount: number
  readonly regimeScore: number
  readonly regimeLabel: "RISK_ON" | "RISK_OFF" | "TRANSITION"
  readonly quadrant: string
  readonly pillars: Readonly<Record<PillarId, RecomputedPillar>>
  readonly ghostBaseline: MacroGhostBaseline
  readonly deltaFromBaseline: number
}

export interface CanonicalAssetDriver {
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
  readonly calibration_status?: string | null
}

export interface CanonicalFastDailyDriver {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly impact: number
  readonly weight: number
  readonly note_id: string
  readonly note_en: string
}

export interface CanonicalFastDailyBias {
  readonly horizon: string
  readonly score: number
  readonly verdict: "BULLISH_1_5D" | "BEARISH_1_5D" | "NEUTRAL_1_5D"
  readonly active_signals: number
  readonly drivers: readonly CanonicalFastDailyDriver[]
}

export interface CanonicalCryptoRiskContext {
  readonly veto_active: boolean
  readonly veto_reasons: readonly string[]
  readonly posture: string
  readonly pillar_f_z?: number | null
  readonly g3_delta_13w_b?: number | null
  readonly realized_vol_20d_pct?: number | null
  readonly vol_scale?: number | null
}

export interface CanonicalMetalsRegimeContext {
  readonly defensive_long_overlay_active: boolean
  readonly triggers: readonly string[]
  readonly quadrant?: string
  readonly ebp_pp?: number | null
}

export interface CanonicalAssetInput {
  readonly symbol: string
  readonly name: string
  readonly group: "METALS" | "ENERGY" | "INDICES" | "FX" | "FX_CROSS" | "CRYPTO"
  readonly score: number
  readonly verdict: "TAILWIND" | "MIXED" | "HEADWIND"
  readonly tailwind_count?: number
  readonly headwind_count?: number
  readonly drivers: readonly CanonicalAssetDriver[]
  readonly fast_daily_bias?: CanonicalFastDailyBias | null
  readonly crypto_risk_context?: CanonicalCryptoRiskContext | null
  readonly metals_regime_context?: CanonicalMetalsRegimeContext | null
}

export interface RecomputedAssetDriver {
  readonly id: string
  readonly domain: "MACRO" | "FLOW" | "INTEL"
  readonly label: string
  readonly reading: string
  readonly impact: -1 | 0 | 1
  readonly baseWeight: number
  readonly effectiveWeight: number
  readonly disabled: boolean
  readonly recomputedFromRaw: boolean
  readonly riskGateOverridden: boolean
  readonly reasonId: string
  readonly reasonEn: string
  readonly linkSeries: string | null
  readonly linkWorkspace: "MACRO" | "FLOW" | "INTEL" | null
  readonly calibrationStatus?: string | null
}

export interface RecomputedAssetImpact {
  readonly symbol: string
  readonly name: string
  readonly group: "METALS" | "ENERGY" | "INDICES" | "FX" | "FX_CROSS" | "CRYPTO"
  readonly presetId: PresetId
  readonly isModified: boolean
  readonly modifiedCount: number
  readonly score: number
  readonly verdict: "TAILWIND" | "MIXED" | "HEADWIND"
  readonly baselineScore: number
  readonly baselineVerdict: "TAILWIND" | "MIXED" | "HEADWIND"
  readonly deltaFromBaseline: number
  readonly tailwindCount: number
  readonly headwindCount: number
  readonly verdictId: string
  readonly verdictEn: string
  readonly riskGateOverridden: boolean
  readonly baselineRiskGateActive: boolean
  readonly overriddenGates: readonly string[]
  readonly drivers: readonly RecomputedAssetDriver[]
}

export interface LiveShapleyFactor {
  readonly id: string
  readonly label: string
  readonly shapleyR2: number
  readonly shapleyR2Pct: number
  readonly sharePct: number
  readonly ewmaBeta: number
  readonly ewmaCorr: number
  readonly rank: "ACTIVE_DOMINANT" | "SECONDARY" | "DORMANT"
}

export interface LiveShapleyResult {
  readonly windowDays: number
  readonly halfLifeDays: number
  readonly nEff: number
  readonly totalR2: number
  readonly totalR2Pct: number
  readonly adjR2: number | null
  readonly asOf: string | null
  readonly excludedOwnVol: readonly string[]
  readonly factors: readonly LiveShapleyFactor[]
}

export interface ShapleyOptions {
  readonly symbol?: string
  readonly minObs?: number
  readonly ridge?: number
  readonly factorReturnModes?: Readonly<Record<string, "pct" | "diff">>
  readonly factorLabels?: Readonly<Record<string, string>>
  readonly includedFactors?: readonly string[]
}

export const RRP_BILLIONS_TO_MILLIONS = 1000.0
export const REACCEL_LOW_PCT = 3.0
export const CONFIRM_PCT = 5.0
export const COOLING_PCT = 1.0
export const REGIME_RISK_ON = 0.3
export const REGIME_RISK_OFF = -0.3
export const SHAPLEY_DEFAULT_MIN_OBS = 25
export const SHAPLEY_MAX_FACTORS = 7
export const SHAPLEY_DEFAULT_RIDGE = 1e-6

export const SHAPLEY_BASE_CANDIDATES: readonly string[] = [
  "dxy_daily",
  "real_yield_10y",
  "yield_2y",
  "breakeven_10y",
  "hy_oas",
  "oil_cl1",
  "vix_vol"
]

export const OWN_VOL_EXCLUSIONS: Readonly<Record<string, readonly string[]>> = {
  ES1: ["vix_vol"],
  US500: ["vix_vol"],
  NQ1: ["vix_vol"],
  YM1: ["vix_vol"],
  XAUUSD: ["gvz_vol"],
  XAGUSD: ["gvz_vol"],
  CL1: ["oil_cl1"],
  BZ1: ["oil_cl1"],
  DXY: ["dxy_daily"]
}

export const SHAPLEY_FACTOR_LABELS: Readonly<Record<string, string>> = {
  dxy_daily: "Daily DXY (Lag-0)",
  real_yield_10y: "10Y Real Yield (DFII10)",
  yield_2y: "2Y Policy Yield (DGS2)",
  breakeven_10y: "10Y Breakeven (T10YIE)",
  hy_oas: "HY Credit OAS",
  oil_cl1: "WTI Crude (CL1)",
  vix_vol: "Equity Vol (VIX)",
  gvz_vol: "Gold Vol (GVZ)"
}

export const DEFAULT_PCT_FACTORS = new Set<string>([
  "dxy_daily",
  "oil_cl1",
  "PRICE:DXY",
  "PRICE:CL1",
  "PRICE:BZ1",
  "PRICE:XAUUSD",
  "PRICE:XAGUSD",
  "PRICE:HG1",
  "PRICE:ES1",
  "PRICE:NQ1",
  "PRICE:YM1",
  "PRICE:EURUSD",
  "PRICE:GBPUSD",
  "PRICE:USDJPY",
  "PRICE:BTCUSD",
  "PRICE:ETHUSD"
])

export interface BuildNetLiquidityOptions {
  readonly align?: "walcl" | "union"
  readonly requireRrp?: boolean
  readonly fallbackToWalcl?: boolean
}

export interface ScaledWindows {
  readonly dailyZ: number
  readonly weeklyZ: number
  readonly weeklyLongZ: number
  readonly monthlyZ: number
  readonly monthlyCpiZ: number
  readonly hyZ: number
  readonly dailyRoc: number
  readonly weeklyRoc: number
}
