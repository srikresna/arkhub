import type { WatchIntradayBar1m } from "./watch"

export type SpreadRegime = "NORMAL" | "ELEVATED" | "LIQUIDITY_VACUUM"

export interface WatchIntradayBarPoint {
  readonly bucketUtc: string
  readonly open: number
  readonly high: number
  readonly low: number
  readonly close: number
  readonly volume: number
}

export interface AbdiRanaldoSpreadOptions {
  readonly recentWindow?: number
  readonly minPairs?: number
  readonly elevatedRatio?: number
  readonly vacuumRatio?: number
  readonly elevatedBps?: number
  readonly vacuumBps?: number
}

export interface AbdiRanaldoSpreadResult {
  readonly effectiveSpreadBps: number | null
  readonly baselineSpreadBps: number | null
  readonly spreadRatio: number | null
  readonly regime: SpreadRegime
  readonly riskScalar: 1 | 0.5 | 0
  readonly sampleBars: number
  readonly insufficientData: boolean
}

export interface WatchIntradayBarsResponse {
  readonly symbol: string
  readonly asOfUtc: string
  readonly source: "MEMORY_RING" | "PG_FALLBACK" | "EMPTY"
  readonly bars: readonly WatchIntradayBarPoint[]
  readonly spread: AbdiRanaldoSpreadResult
}

export interface WaveCHarRsvCjmAsset {
  readonly symbol: string
  readonly rv_ann_pct: number | null
  readonly rsv_down_ann_pct: number | null
  readonly rsv_up_ann_pct: number | null
  readonly downside_share_pct: number | null
  readonly har_rsv_forecast_1d_pct: number | null
  readonly har_rsv_forecast_5d_pct: number | null
  readonly vol_regime: "CALM" | "ELEVATED" | "STRESS" | string
  readonly cjm_state: "RISK_ON" | "STRESS_JUMP" | string
  readonly cjm_jump_prob: number | null
  readonly cjm_run_length_days: number | null
  readonly cjm_jump_penalty: number | null
  readonly n_obs: number
}

export interface WaveCHarRsvCjmBundle {
  readonly as_of: string | null
  readonly model: string
  readonly assets: readonly WaveCHarRsvCjmAsset[]
}

export interface WaveCLast30mMomentumSignal {
  readonly state: "PIN_MEAN_REVERT" | "MOMENTUM_AMPLIFY" | "NEUTRAL" | string
  readonly rest_of_day_ret_pct: number | null
  readonly gex_conditioned: boolean
  readonly rationale_id: string
  readonly rationale_en: string
}

export interface WaveCCharmVannaHourPoint {
  readonly hour_et: string
  readonly charm_delta_m: number
  readonly vanna_delta_m: number
  readonly inherited_oi_m: number
  readonly intraday_flow_m: number
  readonly net_hedge_m: number
}

export interface WaveCVoiDealerFlowRow {
  readonly symbol: string
  readonly volume_oi_ratio: number | null
  readonly oi_change: number | null
  readonly flow_type: "OPENING_BUILD" | "CLOSING_UNWIND" | "CHURN" | string
  readonly as_of: string | null
}

export interface WaveCCharmVannaTimeline {
  readonly as_of_utc: string | null
  readonly symbol: string
  readonly spot: number | null
  readonly net_gex_regime: string | null
  readonly inherited_oi_share_pct: number | null
  readonly intraday_flow_share_pct: number | null
  readonly last_30m_momentum_signal: WaveCLast30mMomentumSignal | null
  readonly hourly_rth_curve: readonly WaveCCharmVannaHourPoint[]
  readonly voi_dealer_flows: readonly WaveCVoiDealerFlowRow[]
}

export interface WaveCOilPhysicalBalance {
  readonly as_of: string | null
  readonly composite_score: number | null
  readonly regime: "TIGHT_PHYSICAL" | "BALANCED" | "LOOSE_OVERSUPPLY" | string
  readonly cushing_seasonal_z: number | null
  readonly wti_brent_spread: number | null
  readonly prompt_backwardation: number | null
  readonly crack_321_usd: number | null
  readonly refinery_util_pct: number | null
  readonly opec_spare_mbd: number | null
  readonly shadow_fleet_count: number | null
  readonly shadow_fleet_delta_4w: number | null
  readonly summary_id: string
  readonly summary_en: string
}

export interface WaveCBojWatch {
  readonly usdjpy_spot: number | null
  readonly usdjpy_20d_chg_pct: number | null
  readonly intervention_risk: "LOW" | "ELEVATED" | "HIGH_ALERT" | string
  readonly intervention_score: number | null
  readonly last_mof_intervention_100m_jpy: number | null
  readonly ois_priced_12m_bp: number | null
  readonly cb_tone_score: number | null
  readonly summary_id: string
  readonly summary_en: string
}

export interface WaveCBoeWatch {
  readonly uk_services_cpi_yoy: number | null
  readonly uk_wage_yoy: number | null
  readonly sonia_priced_12m_bp: number | null
  readonly mpc_stance: "HAWKISH_HOLD" | "SPLIT_EASING" | "DOVISH_CUT" | string
  readonly cb_tone_score: number | null
  readonly summary_id: string
  readonly summary_en: string
}

export interface WaveCBojBoeWatch {
  readonly as_of: string | null
  readonly boj: WaveCBojWatch | null
  readonly boe: WaveCBoeWatch | null
}

export interface WaveCNowcastResidualRow {
  readonly indicator: string
  readonly label: string
  readonly consensus: number | null
  readonly residual_est: number | null
  readonly model_est: number | null
  readonly residual_z: number | null
  readonly kalshi_aligned: boolean | null
  readonly conviction_gate: "GATED_SIGNAL" | "NEUTRAL_LOW_CONVICTION" | "EXPERIMENTAL" | string
  readonly direction: string | null
  readonly oos_skill_pct: number | null
  readonly hit_rate_pct: number | null
}

export interface WaveCStraddleMispricingRow {
  readonly event_family: string
  readonly symbol: string
  readonly implied_move_pct: number | null
  readonly realized_median_pct: number | null
  readonly realized_p75_pct: number | null
  readonly iv_rv_ratio: number | null
  readonly verdict: "IV_CRUSH_RICH" | "FAIR_VOL" | "UNDERPRICED_VOL" | string
  readonly sample_n: number
}

export interface WaveCNowcastResidualStraddle {
  readonly as_of: string | null
  readonly nowcasts: readonly WaveCNowcastResidualRow[]
  readonly straddles: readonly WaveCStraddleMispricingRow[]
}

export interface WaveCIntelBundle {
  readonly as_of_utc: string | null
  readonly display_only: true
  readonly har_rsv_cjm?: WaveCHarRsvCjmBundle | null
  readonly charm_vanna_timeline?: WaveCCharmVannaTimeline | null
  readonly oil_physical_balance?: WaveCOilPhysicalBalance | null
  readonly boj_boe_watch?: WaveCBojBoeWatch | null
  readonly nowcast_residual_straddle?: WaveCNowcastResidualStraddle | null
}

export const EMPTY_WAVE_C_INTEL_BUNDLE: WaveCIntelBundle = {
  as_of_utc: null,
  display_only: true,
  har_rsv_cjm: null,
  charm_vanna_timeline: null,
  oil_physical_balance: null,
  boj_boe_watch: null,
  nowcast_residual_straddle: null
}

const DEFAULT_RECENT_WINDOW = 20
const DEFAULT_MIN_PAIRS = 5
const DEFAULT_ELEVATED_RATIO = 1.6
const DEFAULT_VACUUM_RATIO = 2.5
const DEFAULT_ELEVATED_BPS = 15
const DEFAULT_VACUUM_BPS = 35
const EPSILON_BPS = 1e-6

function round2(value: number): number {
  if (!Number.isFinite(value)) return 0
  const rounded = Math.round(value * 100) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

function pooledAbdiRanaldoBps(pairVars: readonly number[]): number {
  if (pairVars.length === 0) return 0
  let sum = 0
  for (let i = 0; i < pairVars.length; i += 1) {
    sum += pairVars[i]!
  }
  const meanVar = sum / pairVars.length
  if (!Number.isFinite(meanVar) || meanVar <= 0) return 0
  return Math.sqrt(meanVar) * 10_000
}

export function classifySpreadRegime(
  effectiveSpreadBps: number | null,
  baselineSpreadBps: number | null,
  options?: AbdiRanaldoSpreadOptions
): {
  readonly regime: SpreadRegime
  readonly riskScalar: 1 | 0.5 | 0
  readonly spreadRatio: number | null
} {
  const elevatedRatio = options?.elevatedRatio ?? DEFAULT_ELEVATED_RATIO
  const vacuumRatio = options?.vacuumRatio ?? DEFAULT_VACUUM_RATIO
  const elevatedBps = options?.elevatedBps ?? DEFAULT_ELEVATED_BPS
  const vacuumBps = options?.vacuumBps ?? DEFAULT_VACUUM_BPS

  if (effectiveSpreadBps === null || !Number.isFinite(effectiveSpreadBps)) {
    return { regime: "NORMAL", riskScalar: 1, spreadRatio: null }
  }

  let spreadRatio: number | null = null
  if (
    baselineSpreadBps !== null &&
    Number.isFinite(baselineSpreadBps) &&
    baselineSpreadBps > EPSILON_BPS
  ) {
    spreadRatio = round2(effectiveSpreadBps / baselineSpreadBps)
  } else if (baselineSpreadBps !== null && Number.isFinite(baselineSpreadBps)) {
    spreadRatio = effectiveSpreadBps <= EPSILON_BPS ? 1 : null
  }

  if (
    (spreadRatio !== null && spreadRatio >= vacuumRatio) ||
    effectiveSpreadBps >= vacuumBps
  ) {
    return { regime: "LIQUIDITY_VACUUM", riskScalar: 0, spreadRatio }
  }

  if (
    (spreadRatio !== null && spreadRatio >= elevatedRatio) ||
    effectiveSpreadBps >= elevatedBps
  ) {
    return { regime: "ELEVATED", riskScalar: 0.5, spreadRatio }
  }

  return { regime: "NORMAL", riskScalar: 1, spreadRatio }
}

export function computeAbdiRanaldoSpread(
  bars: readonly (WatchIntradayBarPoint | WatchIntradayBar1m)[],
  options?: AbdiRanaldoSpreadOptions
): AbdiRanaldoSpreadResult {
  const recentWindow = Math.max(2, Math.floor(options?.recentWindow ?? DEFAULT_RECENT_WINDOW))
  const minPairs = Math.max(2, Math.floor(options?.minPairs ?? DEFAULT_MIN_PAIRS))

  const validBars: { readonly logClose: number; readonly logMid: number }[] = []
  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i]
    if (
      !b ||
      !Number.isFinite(b.high) ||
      !Number.isFinite(b.low) ||
      !Number.isFinite(b.close) ||
      b.high <= 0 ||
      b.low <= 0 ||
      b.close <= 0 ||
      b.high < b.low
    ) {
      continue
    }
    validBars.push({
      logClose: Math.log(b.close),
      logMid: 0.5 * (Math.log(b.high) + Math.log(b.low))
    })
  }

  if (validBars.length < 2) {
    return {
      effectiveSpreadBps: null,
      baselineSpreadBps: null,
      spreadRatio: null,
      regime: "NORMAL",
      riskScalar: 1,
      sampleBars: validBars.length,
      insufficientData: true
    }
  }

  const pairVars: number[] = []
  for (let t = 0; t < validBars.length - 1; t += 1) {
    const cur = validBars[t]!
    const next = validBars[t + 1]!
    const s2 = 4 * (cur.logClose - cur.logMid) * (cur.logClose - next.logMid)
    if (Number.isFinite(s2)) {
      pairVars.push(s2)
    }
  }

  if (pairVars.length === 0) {
    return {
      effectiveSpreadBps: null,
      baselineSpreadBps: null,
      spreadRatio: null,
      regime: "NORMAL",
      riskScalar: 1,
      sampleBars: validBars.length,
      insufficientData: true
    }
  }

  const recentPairs =
    pairVars.length > recentWindow ? pairVars.slice(pairVars.length - recentWindow) : pairVars
  const effectiveRaw = pooledAbdiRanaldoBps(recentPairs)
  const hasSeparateBaseline = pairVars.length >= recentWindow + minPairs
  const baselinePairs = hasSeparateBaseline
    ? pairVars.slice(0, pairVars.length - recentPairs.length)
    : pairVars
  const baselineRaw = pooledAbdiRanaldoBps(baselinePairs)

  const effectiveSpreadBps = round2(effectiveRaw)
  const baselineSpreadBps = round2(baselineRaw)
  const classification = classifySpreadRegime(effectiveRaw, baselineRaw, options)

  return {
    effectiveSpreadBps,
    baselineSpreadBps,
    spreadRatio: classification.spreadRatio,
    regime: classification.regime,
    riskScalar: classification.riskScalar,
    sampleBars: validBars.length,
    insufficientData: pairVars.length < minPairs
  }
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

export function normalizeWaveCIntelBundle(
  raw: unknown,
  fallbackAsOfUtc: string | null = null
): WaveCIntelBundle {
  const rec = asObject(raw)
  if (!rec) {
    return {
      ...EMPTY_WAVE_C_INTEL_BUNDLE,
      as_of_utc: fallbackAsOfUtc
    }
  }
  const asOfRaw = typeof rec.as_of_utc === "string" && rec.as_of_utc.trim() ? rec.as_of_utc : fallbackAsOfUtc
  return {
    as_of_utc: asOfRaw ?? null,
    display_only: true,
    har_rsv_cjm: (asObject(rec.har_rsv_cjm) as WaveCHarRsvCjmBundle | null) ?? null,
    charm_vanna_timeline:
      (asObject(rec.charm_vanna_timeline) as WaveCCharmVannaTimeline | null) ?? null,
    oil_physical_balance:
      (asObject(rec.oil_physical_balance) as WaveCOilPhysicalBalance | null) ?? null,
    boj_boe_watch: (asObject(rec.boj_boe_watch) as WaveCBojBoeWatch | null) ?? null,
    nowcast_residual_straddle:
      (asObject(rec.nowcast_residual_straddle) as WaveCNowcastResidualStraddle | null) ?? null
  }
}
