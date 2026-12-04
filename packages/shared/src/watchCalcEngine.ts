import type { CalcParams, PillarId, PresetId } from "./watchPresets.ts"
import {
  DAILY_1_5D_PARAMS,
  PILLAR_IDS,
  RESET_TO_DEFAULT,
  countModifiedParams,
  isModifiedFromDefault,
  normalizePillarWeights,
  sanitizeCalcParams
} from "./watchPresets.ts"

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
  readonly group: "METALS" | "ENERGY" | "INDICES" | "FX" | "CRYPTO"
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
}

export interface RecomputedAssetImpact {
  readonly symbol: string
  readonly name: string
  readonly group: "METALS" | "ENERGY" | "INDICES" | "FX" | "CRYPTO"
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
  readonly totalR2: number
  readonly totalR2Pct: number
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

const RRP_BILLIONS_TO_MILLIONS = 1000.0
const REACCEL_LOW_PCT = 3.0
const CONFIRM_PCT = 5.0
const COOLING_PCT = 1.0
const REGIME_RISK_ON = 0.3
const REGIME_RISK_OFF = -0.3
const SHAPLEY_DEFAULT_MIN_OBS = 25
const SHAPLEY_MAX_FACTORS = 7
const SHAPLEY_DEFAULT_RIDGE = 1e-6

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

const DEFAULT_PCT_FACTORS = new Set<string>([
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

function roundN(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals)
  return Math.round(value * factor) / factor
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function toCleanPairs(pts: readonly SeriesPoint[] | undefined): SeriesPoint[] {
  if (!pts || pts.length === 0) return []
  const out: SeriesPoint[] = []
  for (const pt of pts) {
    if (!pt || pt.length < 2) continue
    const ts = String(pt[0])
    const val = Number(pt[1])
    if (ts && Number.isFinite(val)) {
      out.push([ts, val])
    }
  }
  return out
}

function toValues(pts: readonly SeriesPoint[] | undefined): number[] {
  if (!pts || pts.length === 0) return []
  const out: number[] = []
  for (const pt of pts) {
    const val = Number(pt[1])
    if (Number.isFinite(val)) {
      out.push(val)
    }
  }
  return out
}

function latestTs(pts: readonly SeriesPoint[] | undefined): string | null {
  if (!pts || pts.length === 0) return null
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const pt = pts[i]
    if (pt && Number.isFinite(Number(pt[1]))) {
      return String(pt[0])
    }
  }
  return null
}

function alignFfill(
  basePairs: readonly SeriesPoint[],
  refPairs: readonly SeriesPoint[]
): Array<readonly [string, number, number]> {
  const out: Array<readonly [string, number, number]> = []
  let j = 0
  const nRef = refPairs.length
  let cur: number | null = null
  for (const [ts, val] of basePairs) {
    while (j < nRef && refPairs[j]![0] <= ts) {
      cur = refPairs[j]![1]
      j += 1
    }
    if (cur !== null) {
      out.push([ts, val, cur])
    }
  }
  return out
}

function diffSeries(values: readonly number[], step: number): number[] {
  if (step <= 0 || values.length <= step) return []
  const out: number[] = []
  for (let i = step; i < values.length; i += 1) {
    out.push(values[i]! - values[i - step]!)
  }
  return out
}

function yoyPct(values: readonly number[]): number[] {
  if (values.length <= 12) return []
  const out: number[] = []
  for (let i = 12; i < values.length; i += 1) {
    const prev = values[i - 12]!
    if (prev !== 0) {
      out.push(((values[i]! / prev) - 1.0) * 100.0)
    }
  }
  return out
}

export function computeNetLiquidityMillions(
  walclM: number,
  tgaM: number,
  rrpB: number
): number {
  return walclM - tgaM - rrpB * RRP_BILLIONS_TO_MILLIONS
}

export interface BuildNetLiquidityOptions {
  readonly align?: "walcl" | "union"
  readonly requireRrp?: boolean
  readonly fallbackToWalcl?: boolean
}

export function buildNetLiquiditySeries(
  seriesMap: SeriesMap,
  options: BuildNetLiquidityOptions = {}
): SeriesPoint[] {
  const walclPairs = toCleanPairs(seriesMap["FRED:WALCL"]).sort((a, b) => a[0].localeCompare(b[0]))
  const tgaPairs = toCleanPairs(seriesMap["FISCAL:TGA_DAILY"]).sort((a, b) => a[0].localeCompare(b[0]))
  const rrpPairs = toCleanPairs(seriesMap["FRED:RRPONTSYD"]).sort((a, b) => a[0].localeCompare(b[0]))
  const align = options.align ?? "walcl"
  const requireRrp = options.requireRrp ?? false
  const fallbackToWalcl = options.fallbackToWalcl ?? false

  if (walclPairs.length === 0) return []
  if (tgaPairs.length === 0 || (requireRrp && rrpPairs.length === 0)) {
    return fallbackToWalcl ? walclPairs : []
  }

  const dates =
    align === "union"
      ? Array.from(
          new Set([
            ...walclPairs.map((p) => p[0].slice(0, 10)),
            ...tgaPairs.map((p) => p[0].slice(0, 10)),
            ...rrpPairs.map((p) => p[0].slice(0, 10))
          ])
        ).sort()
      : walclPairs.map((p) => p[0].slice(0, 10))

  let wi = 0
  let ti = 0
  let ri = 0
  let lastWalcl: number | null = null
  let lastTga: number | null = null
  let lastRrp: number | null = null
  const out: SeriesPoint[] = []

  for (const d of dates) {
    while (wi < walclPairs.length && walclPairs[wi]![0].slice(0, 10) <= d) {
      lastWalcl = walclPairs[wi]![1]
      wi += 1
    }
    while (ti < tgaPairs.length && tgaPairs[ti]![0].slice(0, 10) <= d) {
      lastTga = tgaPairs[ti]![1]
      ti += 1
    }
    while (ri < rrpPairs.length && rrpPairs[ri]![0].slice(0, 10) <= d) {
      lastRrp = rrpPairs[ri]![1]
      ri += 1
    }
    if (lastWalcl === null || lastTga === null) continue
    if (requireRrp && lastRrp === null) continue
    const net = computeNetLiquidityMillions(lastWalcl, lastTga, lastRrp ?? 0)
    if (Number.isFinite(net) && net > 0) {
      out.push([d, net] as const)
    }
  }
  return out
}

function buildNetLiquidityPairs(seriesMap: SeriesMap): SeriesPoint[] {
  return buildNetLiquiditySeries(seriesMap, { align: "walcl", requireRrp: true })
}

export function populationZScore(
  values: readonly number[],
  window = 1260,
  minFrac = 0.8,
  minObsCapWindow?: number
): number | null {
  if (values.length === 0 || window <= 0) return null
  const recent = values.slice(-window)
  const effectiveWindow = minObsCapWindow !== undefined ? Math.min(window, minObsCapWindow) : window
  const minObs = Math.floor(effectiveWindow * minFrac)
  if (recent.length < minObs || recent.length === 0) return null
  let sum = 0
  for (let i = 0; i < recent.length; i += 1) {
    sum += recent[i]!
  }
  const mean = sum / recent.length
  let sqSum = 0
  for (let i = 0; i < recent.length; i += 1) {
    const diff = recent[i]! - mean
    sqSum += diff * diff
  }
  const variance = sqSum / recent.length
  const std = variance > 0 ? Math.sqrt(variance) : 0
  if (std === 0) return null
  const latest = recent[recent.length - 1]!
  return (latest - mean) / std
}

export function percentileRank(
  values: readonly number[],
  window = 1260,
  minFrac = 0.8,
  minObsCapWindow?: number
): number | null {
  if (values.length === 0 || window <= 0) return null
  const recent = values.slice(-window)
  const effectiveWindow = minObsCapWindow !== undefined ? Math.min(window, minObsCapWindow) : window
  const minObs = Math.floor(effectiveWindow * minFrac)
  if (recent.length < minObs || recent.length === 0) return null
  const latest = recent[recent.length - 1]!
  let below = 0
  for (let i = 0; i < recent.length; i += 1) {
    if (recent[i]! <= latest) {
      below += 1
    }
  }
  return (below / recent.length) * 100.0
}

export function deltaOverWindow(
  values: readonly number[],
  lookback = 20
): number | null {
  if (lookback <= 0 || values.length <= lookback) return null
  return values[values.length - 1]! - values[values.length - 1 - lookback]!
}

export function pctChangeOverWindow(
  values: readonly number[],
  lookback = 20
): number | null {
  if (lookback <= 0 || values.length <= lookback) return null
  const prev = values[values.length - 1 - lookback]!
  if (!Number.isFinite(prev) || prev === 0) return null
  const cur = values[values.length - 1]!
  return ((cur / prev) - 1.0) * 100.0
}

export function annualize3m(m1: number, m2: number, m3: number): number {
  return Math.pow((1 + m1) * (1 + m2) * (1 + m3), 4) - 1
}

function quantileSorted(sorted: readonly number[], q: number): number {
  const n = sorted.length
  if (n === 0) return 0
  if (n === 1) return sorted[0]!
  const pos = clamp(q, 0, 1) * (n - 1)
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  if (lo === hi) return sorted[lo]!
  const frac = pos - lo
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * frac
}

export function rollingBands(
  points: readonly SeriesPoint[],
  window = 252,
  minFrac = 0.8
): RollingBandPoint[] {
  const clean = toCleanPairs(points)
  if (clean.length === 0) return []
  const w = Math.max(2, Math.round(window))
  const minObs = Math.max(2, Math.floor(w * minFrac))
  const out: RollingBandPoint[] = []

  for (let i = 0; i < clean.length; i += 1) {
    const [ts, value] = clean[i]!
    const start = Math.max(0, i - w + 1)
    const count = i - start + 1
    if (count < minObs) {
      out.push({
        ts,
        value,
        mean: null,
        std: null,
        upper1Sigma: null,
        lower1Sigma: null,
        upper2Sigma: null,
        lower2Sigma: null,
        p20: null,
        p50: null,
        p80: null
      })
      continue
    }
    const slice: number[] = new Array(count)
    let sum = 0
    for (let k = 0; k < count; k += 1) {
      const v = clean[start + k]![1]
      slice[k] = v
      sum += v
    }
    const mean = sum / count
    let sqSum = 0
    for (let k = 0; k < count; k += 1) {
      const d = slice[k]! - mean
      sqSum += d * d
    }
    const std = Math.sqrt(Math.max(0, sqSum / count))
    slice.sort((a, b) => a - b)
    out.push({
      ts,
      value,
      mean: roundN(mean, 6),
      std: roundN(std, 6),
      upper1Sigma: roundN(mean + std, 6),
      lower1Sigma: roundN(mean - std, 6),
      upper2Sigma: roundN(mean + 2 * std, 6),
      lower2Sigma: roundN(mean - 2 * std, 6),
      p20: roundN(quantileSorted(slice, 0.2), 6),
      p50: roundN(quantileSorted(slice, 0.5), 6),
      p80: roundN(quantileSorted(slice, 0.8), 6)
    })
  }
  return out
}

export function rebaseBase100(points: readonly SeriesPoint[]): SeriesPoint[] {
  const clean = toCleanPairs(points)
  if (clean.length === 0) return []
  let base: number | null = null
  for (const [, v] of clean) {
    if (Number.isFinite(v) && v !== 0) {
      base = v
      break
    }
  }
  if (base === null) return []
  const denom = Math.abs(base)
  return clean.map(([ts, v]) => [ts, roundN((v / denom) * 100.0, 4)] as const)
}

export function rollingCorrelation(
  a: readonly SeriesPoint[],
  b: readonly SeriesPoint[],
  window = 60
): SeriesPoint[] {
  const cleanA = toCleanPairs(a)
  const cleanB = toCleanPairs(b)
  if (cleanA.length === 0 || cleanB.length === 0) return []
  const w = Math.max(3, Math.round(window))
  const mapB = new Map<string, number>()
  for (const [ts, v] of cleanB) {
    mapB.set(ts.slice(0, 10), v)
  }
  const aligned: Array<readonly [string, number, number]> = []
  for (const [ts, va] of cleanA) {
    const key = ts.slice(0, 10)
    const vb = mapB.get(key)
    if (vb !== undefined) {
      aligned.push([key, va, vb])
    }
  }
  if (aligned.length < w) return []
  const out: SeriesPoint[] = []
  for (let i = w - 1; i < aligned.length; i += 1) {
    let sumX = 0
    let sumY = 0
    for (let k = i - w + 1; k <= i; k += 1) {
      sumX += aligned[k]![1]
      sumY += aligned[k]![2]
    }
    const meanX = sumX / w
    const meanY = sumY / w
    let cov = 0
    let varX = 0
    let varY = 0
    for (let k = i - w + 1; k <= i; k += 1) {
      const dx = aligned[k]![1] - meanX
      const dy = aligned[k]![2] - meanY
      cov += dx * dy
      varX += dx * dx
      varY += dy * dy
    }
    const denom = Math.sqrt(varX * varY)
    const corr = denom > 1e-12 ? clamp(cov / denom, -1, 1) : 0
    out.push([aligned[i]![0], roundN(corr, 4)] as const)
  }
  return out
}

function stateDirection(m: number | null, threshold = 0.0): string {
  if (m === null) return "INSUFFICIENT"
  if (m > threshold) return "RISING"
  if (m < -threshold) return "FALLING"
  return "FLAT"
}

function weightedZ(
  items: readonly (readonly [number, 1 | -1, number | null])[],
  clip: number
): { readonly z: number | null; readonly denom: number | null } {
  let total = 0
  let denom = 0
  for (const [weight, sign, zVal] of items) {
    if (zVal === null || !Number.isFinite(zVal)) continue
    total += weight * sign * clamp(zVal, -clip, clip)
    denom += weight
  }
  if (denom <= 0) {
    return { z: null, denom: null }
  }
  return {
    z: roundN(total / denom, 4),
    denom: roundN(denom, 4)
  }
}

function scaledWindows(params: CalcParams): {
  readonly dailyZ: number
  readonly weeklyZ: number
  readonly weeklyLongZ: number
  readonly monthlyZ: number
  readonly monthlyCpiZ: number
  readonly hyZ: number
  readonly dailyRoc: number
  readonly weeklyRoc: number
} {
  const zScale = params.zBaselineDays / 1260.0
  const dScale = params.deltaLookbackDays / 20.0
  return {
    dailyZ: Math.max(20, Math.round(1260 * zScale)),
    weeklyZ: Math.max(12, Math.round(260 * zScale)),
    weeklyLongZ: Math.max(24, Math.round(520 * zScale)),
    monthlyZ: Math.max(12, Math.round(60 * zScale)),
    monthlyCpiZ: Math.max(12, Math.round(48 * zScale)),
    hyZ: Math.min(756, Math.max(30, Math.round(756 * zScale))),
    dailyRoc: Math.max(5, Math.round(60 * dScale)),
    weeklyRoc: Math.max(4, Math.round(13 * dScale))
  }
}

function fmtSigned(v: number, digits: number): string {
  const s = v.toFixed(digits)
  return v >= 0 ? `+${s}` : s
}

function computePillarsCore(
  seriesMap: SeriesMap,
  params: CalcParams
): {
  readonly pillars: Record<PillarId, RecomputedPillar>
  readonly regimeScore: number
  readonly regimeLabel: "RISK_ON" | "RISK_OFF" | "TRANSITION"
  readonly quadrant: string
} {
  const w = scaledWindows(params)
  const clip = params.zClip

  const dffPairs = toCleanPairs(seriesMap["FRED:DFF"])
  const dgs2Vals = toValues(seriesMap["FRED:DGS2"])
  const curveVals = toValues(seriesMap["FRED:T10Y3M"])
  const exp1yPairs = toCleanPairs(seriesMap["CLEVE:EXPINF_1Y"])
  const rstarPairs = toCleanPairs(seriesMap["NYFED:HLW_RSTAR"])

  const dffVals = dffPairs.map(([, v]) => v)
  const dffM = deltaOverWindow(dffVals, params.deltaLookbackDays)

  let gapSeries: number[] = []
  if (dffPairs.length > 0 && exp1yPairs.length > 0 && rstarPairs.length > 0) {
    const realShort: SeriesPoint[] = alignFfill(dffPairs, exp1yPairs).map(
      ([ts, d, e]) => [ts, d - e] as const
    )
    gapSeries = alignFfill(realShort, rstarPairs).map(([, rp, rs]) => rp - rs)
  }

  const zGap = gapSeries.length > 0 ? populationZScore(gapSeries, w.dailyZ, 0.8, 1260) : null
  const d2yDiff = diffSeries(dgs2Vals, w.dailyRoc)
  const zD2y = d2yDiff.length > 0 ? populationZScore(d2yDiff, w.dailyZ, 0.8, 1260) : null
  const zCurve = curveVals.length > 0 ? populationZScore(curveVals, w.dailyZ, 0.8, 1260) : null

  const aRes = weightedZ(
    [
      [0.45, -1, zGap],
      [0.35, -1, zD2y],
      [0.2, 1, zCurve]
    ],
    clip
  )

  let aState: string
  if (gapSeries.length > 0) {
    const latestGap = gapSeries[gapSeries.length - 1]!
    aState =
      latestGap > 0.5 ? "RESTRICTIVE" : latestGap < -0.5 ? "ACCOMMODATIVE" : "NEUTRAL"
  } else {
    aState = stateDirection(dffM, 0.05)
  }

  const aDetailParts: string[] = [
    `DFF ${dffVals.length > 0 ? dffVals[dffVals.length - 1]!.toFixed(2) : "N/A"}%`
  ]
  if (gapSeries.length > 0) {
    aDetailParts.push(`r−r* ${fmtSigned(gapSeries[gapSeries.length - 1]!, 2)}%`)
  }
  if (d2yDiff.length > 0) {
    aDetailParts.push(`Δ${w.dailyRoc}d 2Y ${fmtSigned(d2yDiff[d2yDiff.length - 1]! * 100, 0)}bp`)
  }
  if (curveVals.length > 0) {
    aDetailParts.push(`10Y-3M ${fmtSigned(curveVals[curveVals.length - 1]!, 2)}%`)
  }

  const pillarA: RecomputedPillar = {
    id: "A",
    label: "Policy",
    state: aState,
    detail: aDetailParts.join(" · "),
    z: aRes.z,
    parts: [
      "FRED:DFF",
      "FRED:DGS2",
      "FRED:T10Y3M",
      ...(exp1yPairs.length > 0 ? ["CLEVE:EXPINF_1Y"] : []),
      ...(rstarPairs.length > 0 ? ["NYFED:HLW_RSTAR"] : [])
    ],
    denominatorW: aRes.denom,
    partsDetail: [
      {
        seriesId: "FRED:DFF",
        role: zGap !== null ? "z" : "state",
        sign: zGap !== null ? -1 : 1,
        weight: zGap !== null ? 0.45 : null,
        z: zGap !== null ? roundN(clamp(zGap, -clip, clip), 4) : null,
        window: zGap !== null ? w.dailyZ : null,
        nObs: gapSeries.length > 0 ? gapSeries.length : dffVals.length,
        ts: latestTs(seriesMap["FRED:DFF"])
      },
      {
        seriesId: "FRED:DGS2",
        role: zD2y !== null ? "z" : "display",
        sign: -1,
        weight: zD2y !== null ? 0.35 : null,
        z: zD2y !== null ? roundN(clamp(zD2y, -clip, clip), 4) : null,
        window: zD2y !== null ? w.dailyZ : null,
        nObs: d2yDiff.length > 0 ? d2yDiff.length : dgs2Vals.length,
        ts: latestTs(seriesMap["FRED:DGS2"])
      },
      {
        seriesId: "FRED:T10Y3M",
        role: "z",
        sign: 1,
        weight: zCurve !== null ? 0.2 : null,
        z: zCurve !== null ? roundN(clamp(zCurve, -clip, clip), 4) : null,
        window: w.dailyZ,
        nObs: curveVals.length,
        ts: latestTs(seriesMap["FRED:T10Y3M"])
      }
    ]
  }

  const dfiiVals = toValues(seriesMap["FRED:DFII10"])
  const acmVals = toValues(seriesMap["NYFED:ACMTP10"])
  const ryM = deltaOverWindow(dfiiVals, params.deltaLookbackDays)
  const ryDiff = diffSeries(dfiiVals, w.dailyRoc)
  const acmDiff = diffSeries(acmVals, w.dailyRoc)

  const zRyRoc = ryDiff.length > 0 ? populationZScore(ryDiff, w.dailyZ, 0.8, 1260) : null
  const zRyLvl = dfiiVals.length > 0 ? populationZScore(dfiiVals, w.dailyZ, 0.8, 1260) : null
  const zAcmRoc = acmDiff.length > 0 ? populationZScore(acmDiff, w.dailyZ, 0.8, 1260) : null

  const bRes = weightedZ(
    [
      [0.4, -1, zRyRoc],
      [0.3, -1, zRyLvl],
      [0.3, -1, zAcmRoc]
    ],
    clip
  )

  const ryState =
    ryM === null ? "INSUFFICIENT" : ryM < -0.05 ? "FALLING" : ryM > 0.05 ? "RISING" : "FLAT"

  const bDetailParts: string[] = []
  if (dfiiVals.length > 0) {
    const lastRy = dfiiVals[dfiiVals.length - 1]!
    if (ryDiff.length > 0) {
      bDetailParts.push(
        `DFII10 ${lastRy.toFixed(2)}% (${fmtSigned(ryDiff[ryDiff.length - 1]! * 100, 0)}bp/${w.dailyRoc}d)`
      )
    } else if (ryM !== null) {
      bDetailParts.push(
        `DFII10 ${lastRy.toFixed(2)}% (${fmtSigned(ryM * 100, 0)}bp/${params.deltaLookbackDays}d)`
      )
    } else {
      bDetailParts.push(`DFII10 ${lastRy.toFixed(2)}%`)
    }
  }
  if (acmVals.length > 0) {
    bDetailParts.push(`ACM10Y ${fmtSigned(acmVals[acmVals.length - 1]!, 2)}%`)
  }

  const dfiiEff = weightedZ(
    [
      [0.4, 1, zRyRoc],
      [0.3, 1, zRyLvl]
    ],
    clip
  )

  const pillarB: RecomputedPillar = {
    id: "B",
    label: "RealYield",
    state: ryState,
    detail: bDetailParts.length > 0 ? bDetailParts.join(" · ") : "N/A",
    z: bRes.z,
    parts: acmVals.length > 0 ? ["FRED:DFII10", "NYFED:ACMTP10"] : ["FRED:DFII10"],
    denominatorW: bRes.denom,
    partsDetail: [
      {
        seriesId: "FRED:DFII10",
        role: "z",
        sign: -1,
        weight: dfiiEff.denom,
        z: dfiiEff.z,
        window: w.dailyZ,
        nObs: dfiiVals.length,
        ts: latestTs(seriesMap["FRED:DFII10"])
      },
      ...(acmVals.length > 0
        ? [
            {
              seriesId: "NYFED:ACMTP10",
              role: (zAcmRoc !== null ? "z" : "display") as "z" | "display",
              sign: -1 as const,
              weight: zAcmRoc !== null ? 0.3 : null,
              z: zAcmRoc !== null ? roundN(clamp(zAcmRoc, -clip, clip), 4) : null,
              window: zAcmRoc !== null ? w.dailyZ : null,
              nObs: acmDiff.length > 0 ? acmDiff.length : acmVals.length,
              ts: latestTs(seriesMap["NYFED:ACMTP10"])
            }
          ]
        : [])
    ]
  }

  const pceVals = toValues(seriesMap["FRED:PCEPILFE"])
  const mctVals = toValues(seriesMap["NYFED:MCT"])
  const trimVals = toValues(seriesMap["FRED:DALLAS_TRIM_12M"])
  const cpiVals = toValues(seriesMap["FRED:CPIAUCSL"])

  const pceYoy = yoyPct(pceVals)
  const cpiYoy = yoyPct(cpiVals)

  const zPce =
    pceYoy.length > 0
      ? populationZScore(
          pceYoy.map((v) => Math.abs(v - 2.0)),
          w.monthlyZ,
          0.8,
          60
        )
      : null
  const zMct =
    mctVals.length > 0
      ? populationZScore(
          mctVals.map((v) => Math.abs(v - 2.0)),
          w.monthlyZ,
          0.8,
          60
        )
      : null
  const zTrim =
    trimVals.length > 0
      ? populationZScore(
          trimVals.map((v) => Math.abs(v - 2.0)),
          w.monthlyZ,
          0.8,
          60
        )
      : null

  const hPce =
    pceYoy.length > 0
      ? populationZScore(
          pceYoy.map((v) => v - 2.0),
          w.monthlyZ,
          0.8,
          60
        )
      : null
  const hMct =
    mctVals.length > 0
      ? populationZScore(
          mctVals.map((v) => v - 2.0),
          w.monthlyZ,
          0.8,
          60
        )
      : null
  const hTrim =
    trimVals.length > 0
      ? populationZScore(
          trimVals.map((v) => v - 2.0),
          w.monthlyZ,
          0.8,
          60
        )
      : null

  const hasCoreSuite = zPce !== null || zMct !== null || zTrim !== null
  let cRes: { readonly z: number | null; readonly denom: number | null }
  let heatZ: number | null
  let zCpiFallback: number | null = null

  if (hasCoreSuite) {
    cRes = weightedZ(
      [
        [0.4, -1, zPce],
        [0.35, -1, zMct],
        [0.25, -1, zTrim]
      ],
      clip
    )
    heatZ = weightedZ(
      [
        [0.4, 1, hPce],
        [0.35, 1, hMct],
        [0.25, 1, hTrim]
      ],
      clip
    ).z
  } else {
    const minCpiObs = Math.min(w.monthlyCpiZ, 48)
    zCpiFallback =
      cpiYoy.length >= minCpiObs
        ? populationZScore(
            cpiYoy.map((v) => Math.abs(v - 2.0)),
            w.monthlyCpiZ,
            0.8,
            48
          )
        : null
    cRes = weightedZ([[1.0, -1, zCpiFallback]], clip)
    const hCpi =
      cpiYoy.length >= minCpiObs
        ? populationZScore(
            cpiYoy.map((v) => v - 2.0),
            w.monthlyCpiZ,
            0.8,
            48
          )
        : null
    heatZ = weightedZ([[1.0, 1, hCpi]], clip).z
  }

  let cState = "INSUFFICIENT"
  const cDetailParts: string[] = []
  if (pceYoy.length > 0) cDetailParts.push(`CorePCE ${pceYoy[pceYoy.length - 1]!.toFixed(1)}%`)
  if (mctVals.length > 0) cDetailParts.push(`MCT ${mctVals[mctVals.length - 1]!.toFixed(1)}%`)
  if (trimVals.length > 0) cDetailParts.push(`Trim ${trimVals[trimVals.length - 1]!.toFixed(1)}%`)

  if (cpiVals.length >= 4) {
    const n = cpiVals.length
    const p1 = cpiVals[n - 2]!
    const p2 = cpiVals[n - 3]!
    const p3 = cpiVals[n - 4]!
    if (p1 !== 0 && p2 !== 0 && p3 !== 0) {
      const m1 = cpiVals[n - 1]! / p1 - 1.0
      const m2 = p1 / p2 - 1.0
      const m3 = p2 / p3 - 1.0
      const ann3m = annualize3m(m1, m2, m3) * 100.0
      const yoy = cpiYoy.length > 0 ? cpiYoy[cpiYoy.length - 1]! : null
      if (ann3m >= CONFIRM_PCT) {
        cState = "REACCEL(high)"
      } else if (ann3m >= REACCEL_LOW_PCT) {
        cState = "REACCEL(low)"
      } else if (ann3m < COOLING_PCT) {
        cState = "COOLING"
      } else {
        cState = "STABLE"
      }
      let cpiStr = `CPI 3m-ann ${ann3m.toFixed(1)}%`
      if (yoy !== null) {
        cpiStr += ` · YoY ${yoy.toFixed(1)}%`
      }
      cDetailParts.push(cpiStr)
    }
  } else if (heatZ !== null) {
    cState = heatZ > 0.5 ? "REACCEL(low)" : heatZ < -0.5 ? "COOLING" : "STABLE"
  }

  const pillarC: RecomputedPillar = {
    id: "C",
    label: "Inflation",
    state: cState,
    detail: cDetailParts.length > 0 ? cDetailParts.join(" · ") : "N/A",
    z: cRes.z,
    heatZ,
    parts: hasCoreSuite
      ? [
          ...(pceVals.length > 0 ? ["FRED:PCEPILFE"] : []),
          ...(mctVals.length > 0 ? ["NYFED:MCT"] : []),
          ...(trimVals.length > 0 ? ["FRED:DALLAS_TRIM_12M"] : []),
          ...(cpiVals.length > 0 ? ["FRED:CPIAUCSL"] : [])
        ]
      : ["FRED:CPIAUCSL"],
    denominatorW: cRes.denom,
    partsDetail: hasCoreSuite
      ? [
          ...(pceVals.length > 0
            ? [
                {
                  seriesId: "FRED:PCEPILFE",
                  role: (zPce !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zPce !== null ? 0.4 : null,
                  z: zPce !== null ? roundN(clamp(zPce, -clip, clip), 4) : null,
                  window: zPce !== null ? w.monthlyZ : null,
                  nObs: pceYoy.length > 0 ? pceYoy.length : pceVals.length,
                  ts: latestTs(seriesMap["FRED:PCEPILFE"])
                }
              ]
            : []),
          ...(mctVals.length > 0
            ? [
                {
                  seriesId: "NYFED:MCT",
                  role: (zMct !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zMct !== null ? 0.35 : null,
                  z: zMct !== null ? roundN(clamp(zMct, -clip, clip), 4) : null,
                  window: zMct !== null ? w.monthlyZ : null,
                  nObs: mctVals.length,
                  ts: latestTs(seriesMap["NYFED:MCT"])
                }
              ]
            : []),
          ...(trimVals.length > 0
            ? [
                {
                  seriesId: "FRED:DALLAS_TRIM_12M",
                  role: (zTrim !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zTrim !== null ? 0.25 : null,
                  z: zTrim !== null ? roundN(clamp(zTrim, -clip, clip), 4) : null,
                  window: zTrim !== null ? w.monthlyZ : null,
                  nObs: trimVals.length,
                  ts: latestTs(seriesMap["FRED:DALLAS_TRIM_12M"])
                }
              ]
            : [])
        ]
      : [
          {
            seriesId: "FRED:CPIAUCSL",
            role: "z",
            sign: -1,
            weight: zCpiFallback !== null ? 1.0 : null,
            z: zCpiFallback !== null ? roundN(clamp(zCpiFallback, -clip, clip), 4) : null,
            window: w.monthlyCpiZ,
            nObs: cpiYoy.length,
            ts: latestTs(seriesMap["FRED:CPIAUCSL"])
          }
        ]
  }

  const cfnaiVals = toValues(seriesMap["FRED:CFNAIMA3"])
  const sahmVals = toValues(seriesMap["FRED:SAHMREALTIME"])
  const icsaVals = toValues(seriesMap["FRED:ICSA"])
  const ccsaVals = toValues(seriesMap["FRED:CCSA"])
  const gdpnowVals = toValues(seriesMap["FRED:GDPNOW"])

  const zCfnai = cfnaiVals.length > 0 ? populationZScore(cfnaiVals, w.monthlyZ, 0.8, 60) : null
  const zSahm = sahmVals.length > 0 ? populationZScore(sahmVals, w.monthlyZ, 0.8, 60) : null
  const zIcsa = icsaVals.length > 0 ? populationZScore(icsaVals, w.weeklyZ, 0.8, 260) : null
  const zCcsa = ccsaVals.length > 0 ? populationZScore(ccsaVals, w.weeklyZ, 0.8, 260) : null

  const dRes = weightedZ(
    [
      [0.45, 1, zCfnai],
      [0.2, -1, zSahm],
      [0.2, -1, zIcsa],
      [0.15, -1, zCcsa]
    ],
    clip
  )

  let dState: string
  if (sahmVals.length > 0 && sahmVals[sahmVals.length - 1]! >= 0.5) {
    dState = "RECESSION_WARN"
  } else if (dRes.z !== null) {
    dState = dRes.z > 0.25 ? "ACCELERATING" : dRes.z < -0.25 ? "DECELERATING" : "STEADY"
  } else if (icsaVals.length > 0) {
    const rawDir = stateDirection(deltaOverWindow(icsaVals, 4), 2000)
    dState = rawDir === "FALLING" ? "ACCELERATING" : rawDir === "RISING" ? "DECELERATING" : rawDir
  } else {
    dState = "INSUFFICIENT"
  }

  const dDetailParts: string[] = []
  if (cfnaiVals.length > 0) dDetailParts.push(`CFNAI-MA3 ${fmtSigned(cfnaiVals[cfnaiVals.length - 1]!, 2)}`)
  if (sahmVals.length > 0) dDetailParts.push(`Sahm ${fmtSigned(sahmVals[sahmVals.length - 1]!, 2)}`)
  if (icsaVals.length > 0) dDetailParts.push(`ICSA ${(icsaVals[icsaVals.length - 1]! / 1000).toFixed(0)}K`)
  if (ccsaVals.length > 0) dDetailParts.push(`CCSA ${(ccsaVals[ccsaVals.length - 1]! / 1000).toFixed(0)}K`)
  if (gdpnowVals.length > 0) dDetailParts.push(`GDPNow ${gdpnowVals[gdpnowVals.length - 1]!.toFixed(1)}%`)

  const pillarD: RecomputedPillar = {
    id: "D",
    label: "Growth",
    state: dState,
    detail: dDetailParts.length > 0 ? dDetailParts.join(" · ") : "N/A",
    z: dRes.z,
    parts: [
      ...(cfnaiVals.length > 0 ? ["FRED:CFNAIMA3"] : []),
      ...(sahmVals.length > 0 ? ["FRED:SAHMREALTIME"] : []),
      "FRED:ICSA",
      ...(ccsaVals.length > 0 ? ["FRED:CCSA"] : []),
      ...(gdpnowVals.length > 0 ? ["FRED:GDPNOW"] : [])
    ],
    denominatorW: dRes.denom,
    partsDetail: [
      ...(cfnaiVals.length > 0
        ? [
            {
              seriesId: "FRED:CFNAIMA3",
              role: (zCfnai !== null ? "z" : "display") as "z" | "display",
              sign: 1 as const,
              weight: zCfnai !== null ? 0.45 : null,
              z: zCfnai !== null ? roundN(clamp(zCfnai, -clip, clip), 4) : null,
              window: zCfnai !== null ? w.monthlyZ : null,
              nObs: cfnaiVals.length,
              ts: latestTs(seriesMap["FRED:CFNAIMA3"])
            }
          ]
        : []),
      ...(sahmVals.length > 0
        ? [
            {
              seriesId: "FRED:SAHMREALTIME",
              role: (zSahm !== null ? "z" : "display") as "z" | "display",
              sign: -1 as const,
              weight: zSahm !== null ? 0.2 : null,
              z: zSahm !== null ? roundN(clamp(zSahm, -clip, clip), 4) : null,
              window: zSahm !== null ? w.monthlyZ : null,
              nObs: sahmVals.length,
              ts: latestTs(seriesMap["FRED:SAHMREALTIME"])
            }
          ]
        : []),
      {
        seriesId: "FRED:ICSA",
        role: "z",
        sign: -1,
        weight: zIcsa !== null ? 0.2 : null,
        z: zIcsa !== null ? roundN(clamp(zIcsa, -clip, clip), 4) : null,
        window: w.weeklyZ,
        nObs: icsaVals.length,
        ts: latestTs(seriesMap["FRED:ICSA"])
      },
      ...(ccsaVals.length > 0
        ? [
            {
              seriesId: "FRED:CCSA",
              role: "z" as const,
              sign: -1 as const,
              weight: zCcsa !== null ? 0.15 : null,
              z: zCcsa !== null ? roundN(clamp(zCcsa, -clip, clip), 4) : null,
              window: w.weeklyZ,
              nObs: ccsaVals.length,
              ts: latestTs(seriesMap["FRED:CCSA"])
            }
          ]
        : [])
    ]
  }

  const walclPairs = toCleanPairs(seriesMap["FRED:WALCL"])
  const tgaPairs = toCleanPairs(seriesMap["FISCAL:TGA_DAILY"])
  const rrpPairs = toCleanPairs(seriesMap["FRED:RRPONTSYD"])
  const wresVals = toValues(seriesMap["FRED:WRESBAL"])
  const dcpf3mVals = toValues(seriesMap["FRED:DCPF3M"])
  const walclVals = walclPairs.map(([, v]) => v)

  const netliqSeries: number[] = buildNetLiquidityPairs(seriesMap).map(([, v]) => v)

  const nlDiff = diffSeries(netliqSeries, w.weeklyRoc)
  const wresDiff = diffSeries(wresVals, w.weeklyRoc)
  const walclDiff4 = diffSeries(walclVals, 4)

  const zNl = nlDiff.length > 0 ? populationZScore(nlDiff, w.weeklyZ, 0.8, 260) : null
  const zWres = wresDiff.length > 0 ? populationZScore(wresDiff, w.weeklyZ, 0.8, 260) : null

  let eRes: { readonly z: number | null; readonly denom: number | null }
  let usedFallbackWalcl = false
  if (zNl !== null || zWres !== null) {
    eRes = weightedZ(
      [
        [0.6, 1, zNl],
        [0.4, 1, zWres]
      ],
      clip
    )
  } else {
    const zWalcl = walclDiff4.length > 0 ? populationZScore(walclDiff4, w.weeklyZ, 0.8, 260) : null
    eRes = weightedZ([[1.0, 1, zWalcl]], clip)
    usedFallbackWalcl = true
  }

  let eState: string
  if (nlDiff.length > 0) {
    eState = nlDiff[nlDiff.length - 1]! > 0 ? "EXPANDING" : "CONTRACTING"
  } else if (walclDiff4.length > 0) {
    eState = walclDiff4[walclDiff4.length - 1]! > 0 ? "EXPANDING" : "CONTRACTING"
  } else {
    eState = "INSUFFICIENT"
  }

  const eDetailParts: string[] = []
  if (netliqSeries.length > 0) {
    eDetailParts.push(`NetLiq $${(netliqSeries[netliqSeries.length - 1]! / 1_000_000).toFixed(2)}T`)
    if (nlDiff.length > 0) {
      eDetailParts.push(`Δ${w.weeklyRoc}w ${fmtSigned(nlDiff[nlDiff.length - 1]! / 1000, 0)}B`)
    }
  } else if (walclVals.length > 0) {
    eDetailParts.push(`BS $${(walclVals[walclVals.length - 1]! / 1_000_000).toFixed(2)}T`)
  }
  if (wresVals.length > 0) {
    eDetailParts.push(`Reserves $${(wresVals[wresVals.length - 1]! / 1_000_000).toFixed(2)}T`)
  }
  if (dcpf3mVals.length > 0) {
    eDetailParts.push(`CP ${dcpf3mVals[dcpf3mVals.length - 1]!.toFixed(2)}%`)
  }

  const pillarE: RecomputedPillar = {
    id: "E",
    label: "Liquidity",
    state: eState,
    detail: eDetailParts.length > 0 ? eDetailParts.join(" · ") : "N/A",
    z: eRes.z,
    parts: [
      "FRED:WALCL",
      ...(tgaPairs.length > 0 ? ["FISCAL:TGA_DAILY"] : []),
      ...(rrpPairs.length > 0 ? ["FRED:RRPONTSYD"] : []),
      ...(wresVals.length > 0 ? ["FRED:WRESBAL"] : [])
    ],
    denominatorW: eRes.denom,
    partsDetail: [
      {
        seriesId: "FRED:WALCL",
        role: "z",
        sign: 1,
        weight: !usedFallbackWalcl ? (zNl !== null ? 0.6 : null) : eRes.z !== null ? 1.0 : null,
        z: !usedFallbackWalcl ? (zNl !== null ? roundN(clamp(zNl, -clip, clip), 4) : null) : eRes.z,
        window: w.weeklyZ,
        nObs: nlDiff.length > 0 ? nlDiff.length : walclDiff4.length,
        ts: latestTs(seriesMap["FRED:WALCL"])
      },
      ...(wresVals.length > 0
        ? [
            {
              seriesId: "FRED:WRESBAL",
              role: (zWres !== null ? "z" : "display") as "z" | "display",
              sign: 1 as const,
              weight: zWres !== null ? 0.4 : null,
              z: zWres !== null ? roundN(clamp(zWres, -clip, clip), 4) : null,
              window: zWres !== null ? w.weeklyZ : null,
              nObs: wresDiff.length > 0 ? wresDiff.length : wresVals.length,
              ts: latestTs(seriesMap["FRED:WRESBAL"])
            }
          ]
        : [])
    ]
  }

  const anfciVals = toValues(seriesMap["FRED:ANFCI"])
  const cmdiVals = toValues(seriesMap["EODHD:CMDI"])
  const vixPairs = toCleanPairs(seriesMap["FRED:VIXCLS"])
  const vxvPairs = toCleanPairs(seriesMap["FRED:VXVCLS"])
  const hyVals = toValues(seriesMap["FRED:BAMLH0A0HYM2"])

  const vratio = alignFfill(vixPairs, vxvPairs)
    .filter(([, , vx]) => vx > 0)
    .map(([, vi, vx]) => vi / vx)

  const zAnfci = anfciVals.length > 0 ? populationZScore(anfciVals, w.weeklyLongZ, 0.8, 520) : null
  const zCmdi = cmdiVals.length > 0 ? populationZScore(cmdiVals, w.weeklyLongZ, 0.8, 520) : null
  const zVratio = vratio.length > 0 ? populationZScore(vratio, w.dailyZ, 0.8, 1260) : null

  const hasLongSuite = zAnfci !== null || zCmdi !== null || zVratio !== null
  let fRes: { readonly z: number | null; readonly denom: number | null }
  let zHyFallback: number | null = null
  if (hasLongSuite) {
    fRes = weightedZ(
      [
        [0.45, -1, zAnfci],
        [0.35, -1, zCmdi],
        [0.2, -1, zVratio]
      ],
      clip
    )
  } else {
    zHyFallback = hyVals.length > 0 ? populationZScore(hyVals, w.hyZ, 0.8, 756) : null
    fRes = weightedZ([[1.0, -1, zHyFallback]], clip)
  }

  const hyPct = hyVals.length > 0 ? percentileRank(hyVals, w.hyZ, 0.8, 756) : null
  let fState: string
  if (fRes.z !== null) {
    fState = fRes.z > 0.25 ? "CALM" : fRes.z < -0.75 ? "STRESSED" : "ELEVATED"
  } else if (hyPct !== null) {
    fState = hyPct < 30 ? "CALM" : hyPct < 70 ? "ELEVATED" : "STRESSED"
  } else {
    fState = "INSUFFICIENT"
  }

  const fDetailParts: string[] = []
  if (anfciVals.length > 0) fDetailParts.push(`ANFCI ${fmtSigned(anfciVals[anfciVals.length - 1]!, 2)}`)
  if (cmdiVals.length > 0) fDetailParts.push(`CMDI ${cmdiVals[cmdiVals.length - 1]!.toFixed(2)}`)
  if (vratio.length > 0) fDetailParts.push(`VIX/3M ${vratio[vratio.length - 1]!.toFixed(2)}`)
  if (hyPct !== null) fDetailParts.push(`HY p${hyPct.toFixed(0)}`)

  const pillarF: RecomputedPillar = {
    id: "F",
    label: "Stress",
    state: fState,
    detail: fDetailParts.length > 0 ? fDetailParts.join(" · ") : "N/A",
    z: fRes.z,
    parts: hasLongSuite
      ? [
          ...(anfciVals.length > 0 ? ["FRED:ANFCI"] : []),
          ...(cmdiVals.length > 0 ? ["EODHD:CMDI"] : []),
          ...(vixPairs.length > 0 ? ["FRED:VIXCLS"] : []),
          ...(hyVals.length > 0 ? ["FRED:BAMLH0A0HYM2"] : [])
        ]
      : ["FRED:BAMLH0A0HYM2"],
    denominatorW: fRes.denom,
    partsDetail: hasLongSuite
      ? [
          ...(anfciVals.length > 0
            ? [
                {
                  seriesId: "FRED:ANFCI",
                  role: (zAnfci !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zAnfci !== null ? 0.45 : null,
                  z: zAnfci !== null ? roundN(clamp(zAnfci, -clip, clip), 4) : null,
                  window: zAnfci !== null ? w.weeklyLongZ : null,
                  nObs: anfciVals.length,
                  ts: latestTs(seriesMap["FRED:ANFCI"])
                }
              ]
            : []),
          ...(cmdiVals.length > 0
            ? [
                {
                  seriesId: "EODHD:CMDI",
                  role: (zCmdi !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zCmdi !== null ? 0.35 : null,
                  z: zCmdi !== null ? roundN(clamp(zCmdi, -clip, clip), 4) : null,
                  window: zCmdi !== null ? w.weeklyLongZ : null,
                  nObs: cmdiVals.length,
                  ts: latestTs(seriesMap["EODHD:CMDI"])
                }
              ]
            : []),
          ...(vixPairs.length > 0
            ? [
                {
                  seriesId: "FRED:VIXCLS",
                  role: (zVratio !== null ? "z" : "display") as "z" | "display",
                  sign: -1 as const,
                  weight: zVratio !== null ? 0.2 : null,
                  z: zVratio !== null ? roundN(clamp(zVratio, -clip, clip), 4) : null,
                  window: zVratio !== null ? w.dailyZ : null,
                  nObs: vratio.length > 0 ? vratio.length : vixPairs.length,
                  ts: latestTs(seriesMap["FRED:VIXCLS"])
                }
              ]
            : [])
        ]
      : [
          {
            seriesId: "FRED:BAMLH0A0HYM2",
            role: "z",
            sign: -1,
            weight: zHyFallback !== null ? 1.0 : null,
            z: zHyFallback !== null ? roundN(clamp(zHyFallback, -clip, clip), 4) : null,
            window: w.hyZ,
            nObs: hyVals.length,
            ts: latestTs(seriesMap["FRED:BAMLH0A0HYM2"])
          }
        ]
  }

  const pillars: Record<PillarId, RecomputedPillar> = {
    A: pillarA,
    B: pillarB,
    C: pillarC,
    D: pillarD,
    E: pillarE,
    F: pillarF
  }

  const normWeights = normalizePillarWeights(params.pillarWeights)
  let totalZ = 0
  let totalW = 0
  for (const id of PILLAR_IDS) {
    const zVal = pillars[id].z
    if (zVal !== null && Number.isFinite(zVal)) {
      totalZ += zVal * normWeights[id]
      totalW += normWeights[id]
    }
  }
  const regimeScore = totalW > 0 ? roundN(clamp(totalZ / totalW, -2.0, 2.0), 4) : 0.0
  const regimeLabel: "RISK_ON" | "RISK_OFF" | "TRANSITION" =
    regimeScore >= REGIME_RISK_ON
      ? "RISK_ON"
      : regimeScore <= REGIME_RISK_OFF
        ? "RISK_OFF"
        : "TRANSITION"

  const quadrant = computeDalioQuadrant(pillars.D, pillars.C)
  return { pillars, regimeScore, regimeLabel, quadrant }
}

export function computeDalioQuadrant(
  pillarD: Pick<RecomputedPillar, "z" | "state">,
  pillarC: Pick<RecomputedPillar, "heatZ" | "state">
): string {
  const growthZ = pillarD.z
  const heatZ = pillarC.heatZ ?? null

  if (growthZ !== null && Number.isFinite(growthZ) && heatZ !== null && Number.isFinite(heatZ)) {
    const g = growthZ >= 0 ? "+" : "-"
    const i = heatZ > 0 ? "+" : "-"
    if (g === "+" && i === "+") return "Reflation (growth↑ inflation↑)"
    if (g === "+" && i === "-") return "Disinflationary Growth (growth↑ inflation↓)"
    if (g === "-" && i === "+") return "Stagflation (growth↓ inflation↑)"
    return "Deflationary Contraction (growth↓ inflation↓)"
  }

  const growth = pillarD.state || "?"
  const inflation = pillarC.state || "?"
  if (growth.includes("INSUFFICIENT") || inflation.includes("INSUFFICIENT")) {
    return "N/A (insufficient data)"
  }
  let g: "+" | "-"
  if (
    growth.includes("ACCELERATING") ||
    growth.includes("STEADY") ||
    growth.includes("NEUTRAL") ||
    growth.includes("LOW")
  ) {
    g = "+"
  } else if (growth.includes("FLAT")) {
    return "N/A (growth flat)"
  } else {
    g = "-"
  }
  const i = inflation.includes("REACCEL") || inflation.includes("HIGH") ? "+" : "-"
  if (g === "+" && i === "+") return "Reflation (growth↑ inflation↑)"
  if (g === "+" && i === "-") return "Disinflationary Growth (growth↑ inflation↓)"
  if (g === "-" && i === "+") return "Stagflation (growth↓ inflation↑)"
  return "Deflationary Contraction (growth↓ inflation↓)"
}

export function recomputeMacroPillars(
  seriesMap: SeriesMap,
  params: CalcParams = RESET_TO_DEFAULT
): RecomputedMacroResult {
  const cleanParams = sanitizeCalcParams(params)
  const modified = isModifiedFromDefault(cleanParams)
  const modifiedCount = countModifiedParams(cleanParams)
  const active = computePillarsCore(seriesMap, cleanParams)
  const baseline = modified ? computePillarsCore(seriesMap, RESET_TO_DEFAULT) : active

  const ghostBaseline: MacroGhostBaseline = {
    regimeScore: baseline.regimeScore,
    regimeLabel: baseline.regimeLabel,
    quadrant: baseline.quadrant,
    pillarScores: {
      A: baseline.pillars.A.z,
      B: baseline.pillars.B.z,
      C: baseline.pillars.C.z,
      D: baseline.pillars.D.z,
      E: baseline.pillars.E.z,
      F: baseline.pillars.F.z
    }
  }

  return {
    presetId: cleanParams.presetId,
    isModified: modified,
    modifiedCount,
    regimeScore: active.regimeScore,
    regimeLabel: active.regimeLabel,
    quadrant: active.quadrant,
    pillars: active.pillars,
    ghostBaseline,
    deltaFromBaseline: roundN(active.regimeScore - ghostBaseline.regimeScore, 4)
  }
}

function deltaFromPairs(
  pairs: readonly SeriesPoint[],
  lookback: number
): { readonly latest: number; readonly chg: number } | null {
  if (pairs.length === 0) return null
  const last = pairs[pairs.length - 1]![1]
  if (pairs.length <= lookback) {
    return { latest: last, chg: last - pairs[0]![1] }
  }
  return { latest: last, chg: last - pairs[pairs.length - 1 - lookback]![1] }
}

function clampImpact(v: number): -1 | 0 | 1 {
  if (v > 0) return 1
  if (v < 0) return -1
  return 0
}

function recomputeMacroDriverFromSeries(
  driver: CanonicalAssetDriver,
  symbol: string,
  group: CanonicalAssetInput["group"],
  seriesMap: SeriesMap,
  lookback: number,
  macroContext?: RecomputedMacroResult | null
): { readonly impact: -1 | 0 | 1; readonly reading: string } | null {
  const scale = Math.sqrt(Math.max(1, lookback) / 20.0)

  if (driver.id === "real_yield") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:DFII10"]), lookback)
    if (!d) return null
    const ryBp = Math.round(d.chg * 100.0)
    const thr = Math.max(4, Math.round(8 * scale))
    const raw = ryBp <= -thr ? 1 : ryBp >= thr ? -1 : 0
    const imp: -1 | 0 | 1 = symbol === "USDJPY" ? clampImpact(-raw) : clampImpact(raw)
    return {
      impact: imp,
      reading: `${d.latest.toFixed(2)}% (${fmtSigned(ryBp, 0)} bp/${lookback}d)`
    }
  }

  if (driver.id === "broad_usd") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:DTWEXBGS"]), lookback)
    if (!d) return null
    const base = Math.max(1.0, d.latest - d.chg)
    const pct = roundN((d.chg / base) * 100.0, 2)
    const thr = roundN(0.6 * scale, 2)
    const rawDir = pct <= -thr ? 1 : pct >= thr ? -1 : 0
    const imp: -1 | 0 | 1 = symbol === "USDJPY" ? clampImpact(-rawDir) : clampImpact(rawDir)
    return {
      impact: imp,
      reading: `${d.latest.toFixed(2)} (${fmtSigned(pct, 2)}%/${lookback}d)`
    }
  }

  if (driver.id === "fed_liquidity") {
    const wkStep = Math.max(1, Math.round((4 * lookback) / 20.0))
    const netliqPairs = buildNetLiquidityPairs(seriesMap)
    const useNetLiq = netliqPairs.length >= 2
    const d = deltaFromPairs(useNetLiq ? netliqPairs : toCleanPairs(seriesMap["FRED:WALCL"]), wkStep)
    if (!d) return null
    const chgB = roundN(d.chg / 1000.0, 1)
    const imp: -1 | 0 | 1 = chgB > 15 ? 1 : chgB < -25 ? -1 : 0
    const prefixLabel = useNetLiq ? "NetLiq " : ""
    return {
      impact: imp,
      reading: `${prefixLabel}$${(d.latest / 1e6).toFixed(2)}T (${fmtSigned(chgB, 1)}B/${wkStep}w)`
    }
  }

  if (driver.id === "macro_regime" && macroContext) {
    const s = macroContext.regimeScore
    const imp: -1 | 0 | 1 = s >= 0.4 ? 1 : s <= -0.4 ? -1 : 0
    return {
      impact: imp,
      reading: `${fmtSigned(s, 2)} · ${macroContext.quadrant}`
    }
  }

  if (driver.id === "credit_oas") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:BAMLH0A0HYM2"]), lookback)
    if (!d) return null
    const hyBp = Math.round(d.chg * 100.0)
    const negThr = Math.max(8, Math.round(15 * scale))
    const posThr = Math.max(12, Math.round(25 * scale))
    const imp: -1 | 0 | 1 = hyBp <= -negThr ? 1 : hyBp >= posThr ? -1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(2)}% (${fmtSigned(hyBp, 0)} bp/${lookback}d)`
    }
  }

  if (driver.id === "geo_risk") {
    const gStep = Math.max(5, Math.round((10 * lookback) / 20.0))
    const d = deltaFromPairs(toCleanPairs(seriesMap["GEO:GPRD"]), gStep)
    if (!d) return null
    const imp: -1 | 0 | 1 = d.latest >= 140 || d.chg >= 35 ? 1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(1)} (${fmtSigned(d.chg, 1)}/${gStep}d)`
    }
  }

  if (driver.id === "move_vol") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["YAHOO:MOVE"]), lookback)
    if (!d) return null
    const imp: -1 | 0 | 1 = d.latest >= 115.0 || d.chg >= 15.0 ? -1 : d.latest <= 85.0 ? 1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(1)} (${fmtSigned(d.chg, 1)}/${lookback}d)`
    }
  }

  if (driver.id === "gvz_vol") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:GVZCLS"]), lookback)
    if (!d) return null
    const imp: -1 | 0 | 1 = d.latest >= 26.0 && d.chg >= 4.0 ? -1 : d.latest <= 15.0 ? 1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(1)} (${fmtSigned(d.chg, 1)}/${lookback}d)`
    }
  }

  if (driver.id === "ovx_vol") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:OVXCLS"]), lookback)
    if (!d) return null
    const imp: -1 | 0 | 1 = d.latest >= 45.0 && d.chg >= 6.0 ? -1 : d.latest <= 28.0 ? 1 : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(1)} (${fmtSigned(d.chg, 1)}/${lookback}d)`
    }
  }

  if (driver.id === "china_fx_cny") {
    const d = deltaFromPairs(toCleanPairs(seriesMap["FRED:DEXCHUS"]), lookback)
    if (!d) return null
    const pct = roundN((d.chg / Math.max(1.0, d.latest - d.chg)) * 100.0, 2)
    const imp: -1 | 0 | 1 =
      symbol === "HG1"
        ? pct <= -0.8
          ? 1
          : pct >= 0.8
            ? -1
            : 0
        : pct >= 1.0
          ? 1
          : 0
    return {
      impact: imp,
      reading: `${d.latest.toFixed(3)} (${fmtSigned(pct, 2)}%/${lookback}d)`
    }
  }

  if (driver.id === "yield_curve_2s10s_impulse") {
    const dgs10 = toCleanPairs(seriesMap["FRED:DGS10"])
    const dgs2 = toCleanPairs(seriesMap["FRED:DGS2"])
    if (dgs10.length === 0 || dgs2.length === 0) return null
    const spreads: SeriesPoint[] = alignFfill(dgs10, dgs2).map(([ts, y10, y2]) => [ts, y10 - y2] as const)
    if (spreads.length <= lookback) return null
    const d = deltaFromPairs(spreads, lookback)
    if (!d) return null
    const thr = roundN(0.15 * scale, 3)
    const rawImp = d.chg >= thr ? 1 : d.chg <= -thr ? -1 : 0
    const imp: -1 | 0 | 1 = symbol === "DXY" ? clampImpact(-rawImp) : clampImpact(rawImp)
    return {
      impact: imp,
      reading: `${fmtSigned(d.latest, 2)}% (${fmtSigned(Math.round(d.chg * 100), 0)} bp/${lookback}d)`
    }
  }

  if (driver.id === "copper_gold_ratio") {
    const hg = toCleanPairs(seriesMap["PRICE:HG1"])
    const xau = toCleanPairs(seriesMap["PRICE:XAUUSD"])
    if (hg.length === 0 || xau.length === 0) return null
    const ratios: SeriesPoint[] = alignFfill(hg, xau)
      .filter(([, , g]) => g > 0)
      .map(([ts, c, g]) => [ts, (c / g) * 1000.0] as const)
    if (ratios.length <= lookback) return null
    const last = ratios[ratios.length - 1]![1]
    const prev = ratios[ratios.length - 1 - lookback]![1]
    if (prev <= 0) return null
    const pct = roundN(((last / prev) - 1.0) * 100.0, 1)
    const thr = roundN(3.0 * scale, 1)
    const imp: -1 | 0 | 1 =
      symbol === "XAUUSD"
        ? pct <= -thr
          ? 1
          : pct >= thr
            ? -1
            : 0
        : pct >= thr
          ? 1
          : pct <= -thr
            ? -1
            : 0
    return {
      impact: imp,
      reading: `${last.toFixed(3)} (${fmtSigned(pct, 1)}%/${lookback}d)`
    }
  }

  if (driver.id.startsWith("yield_diff_2y_")) {
    const foreignMap: Record<string, { readonly sid: string; readonly usdSign: 1 | -1 }> = {
      EURUSD: { sid: "GLOBAL:YIELD_2Y_DE", usdSign: -1 },
      USDJPY: { sid: "GLOBAL:YIELD_2Y_JP", usdSign: 1 },
      GBPUSD: { sid: "GLOBAL:YIELD_2Y_UK", usdSign: -1 }
    }
    const cfg = foreignMap[symbol]
    if (!cfg) return null
    const us2y = toCleanPairs(seriesMap["FRED:DGS2"])
    const f2y = toCleanPairs(seriesMap[cfg.sid])
    if (us2y.length === 0 || f2y.length === 0) return null
    const spreads: SeriesPoint[] = alignFfill(us2y, f2y).map(([ts, u, f]) => [ts, (u - f) * 100.0] as const)
    if (spreads.length <= lookback) return null
    const d = deltaFromPairs(spreads, lookback)
    if (!d) return null
    const thr = roundN(12.0 * scale, 1)
    const rawImp = d.chg >= thr ? 1 : d.chg <= -thr ? -1 : 0
    const imp = clampImpact(rawImp * cfg.usdSign)
    return {
      impact: imp,
      reading: `${fmtSigned(d.latest, 0)} bp (${fmtSigned(d.chg, 0)} bp/${lookback}d)`
    }
  }

  if (driver.id === "fed_ebp" && (group === "INDICES" || group === "CRYPTO" || symbol === "XAUUSD")) {
    const ebpPairs = toCleanPairs(seriesMap["FEDBOARD:EBP"])
    if (ebpPairs.length === 0) return null
    const latest = ebpPairs[ebpPairs.length - 1]![1]
    const imp: -1 | 0 | 1 =
      symbol === "XAUUSD" ? (latest >= 0.5 ? 1 : 0) : latest >= 0.5 ? -1 : 0
    return {
      impact: imp,
      reading: `${fmtSigned(latest, 2)} pp${Math.abs(imp) > 0 ? " · STRESS" : ""}`
    }
  }

  return null
}

export function recomputeAssetImpact(
  canonicalAsset: CanonicalAssetInput,
  seriesMap: SeriesMap = {},
  params: CalcParams = RESET_TO_DEFAULT,
  macroContext?: RecomputedMacroResult | null
): RecomputedAssetImpact {
  const cleanParams = sanitizeCalcParams(params)
  const modified = isModifiedFromDefault(cleanParams)
  const modifiedCount = countModifiedParams(cleanParams)
  const disabledSet = new Set(cleanParams.disabledDrivers)

  const overriddenGates: string[] = []
  let baselineRiskGateActive = false

  if (canonicalAsset.crypto_risk_context?.veto_active) {
    baselineRiskGateActive = true
    if (!cleanParams.riskGatesEnabled) {
      for (const reason of canonicalAsset.crypto_risk_context.veto_reasons) {
        overriddenGates.push(`CRYPTO_VETO:${reason}`)
      }
      if (canonicalAsset.crypto_risk_context.veto_reasons.length === 0) {
        overriddenGates.push("CRYPTO_VETO")
      }
    }
  }

  if (canonicalAsset.metals_regime_context?.defensive_long_overlay_active) {
    baselineRiskGateActive = true
    if (!cleanParams.riskGatesEnabled) {
      overriddenGates.push("METALS_DEFENSIVE_OVERLAY")
    }
  }

  const fastDriversList = canonicalAsset.fast_daily_bias?.drivers ?? []
  const fastDriverIds = new Set(fastDriversList.map((d) => d.id))
  const canonicalDriverIds = new Set(canonicalAsset.drivers.map((d) => d.id))
  const touchedDriverIds = [
    ...cleanParams.disabledDrivers,
    ...Object.keys(cleanParams.driverWeightOverrides)
  ]
  const touchesFastOnlyDriver = touchedDriverIds.some(
    (id) => fastDriverIds.has(id) && !canonicalDriverIds.has(id)
  )
  const touchesCanonicalOnlyDriver = touchedDriverIds.some(
    (id) => canonicalDriverIds.has(id) && !fastDriverIds.has(id)
  )
  const matchesDailyWindowSignature =
    cleanParams.deltaLookbackDays === DAILY_1_5D_PARAMS.deltaLookbackDays &&
    cleanParams.zBaselineDays === DAILY_1_5D_PARAMS.zBaselineDays &&
    cleanParams.shapleyWindowDays === DAILY_1_5D_PARAMS.shapleyWindowDays &&
    cleanParams.shapleyHalfLifeDays === DAILY_1_5D_PARAMS.shapleyHalfLifeDays

  const useFastDaily =
    fastDriversList.length > 0 &&
    (cleanParams.presetId === "daily_1_5d" ||
      (cleanParams.presetId === "custom" &&
        (touchesFastOnlyDriver ||
          (matchesDailyWindowSignature && !touchesCanonicalOnlyDriver))))

  const recomputedDrivers: RecomputedAssetDriver[] = []

  if (useFastDaily && canonicalAsset.fast_daily_bias) {
    for (const fd of canonicalAsset.fast_daily_bias.drivers) {
      let impact = clampImpact(fd.impact)
      const isFundingStressGate =
        fd.id === "sofr_iorb_scarcity" &&
        (canonicalAsset.group === "INDICES" || canonicalAsset.group === "CRYPTO") &&
        impact < 0
      const isEbpTailGate =
        fd.id === "fed_ebp" &&
        (canonicalAsset.group === "INDICES" || canonicalAsset.group === "CRYPTO") &&
        impact < 0
      const isBisGoldVetoGate =
        fd.id === "geo_energy_gold_bis1380" &&
        (canonicalAsset.symbol === "XAUUSD" || canonicalAsset.symbol === "XAGUSD") &&
        impact === 0 &&
        fd.value.toLowerCase().includes("vetoed")

      if (isFundingStressGate || isEbpTailGate || isBisGoldVetoGate) {
        baselineRiskGateActive = true
      }

      const isDisabledByList = disabledSet.has(fd.id)
      const isFundingGateLoosened =
        isFundingStressGate && (!cleanParams.riskGatesEnabled || isDisabledByList)
      const isEbpGateLoosened =
        isEbpTailGate && (!cleanParams.riskGatesEnabled || isDisabledByList)
      const isBisVetoLoosened = isBisGoldVetoGate && !cleanParams.riskGatesEnabled

      if (isFundingGateLoosened && !overriddenGates.includes("SOFR_SCARCITY_RISK_GATE")) {
        overriddenGates.push("SOFR_SCARCITY_RISK_GATE")
      }
      if (isEbpGateLoosened && !overriddenGates.includes("EBP_TAIL_RISK_GUARD")) {
        overriddenGates.push("EBP_TAIL_RISK_GUARD")
      }
      if (isBisVetoLoosened) {
        if (!overriddenGates.includes("BIS1380_CREDIT_LIQ_VETO")) {
          overriddenGates.push("BIS1380_CREDIT_LIQ_VETO")
        }
        impact = 1
      }

      const disabled = isDisabledByList || isFundingGateLoosened || isEbpGateLoosened
      const overrideW = cleanParams.driverWeightOverrides[fd.id]
      const effW = disabled ? 0 : overrideW !== undefined ? overrideW : fd.weight

      recomputedDrivers.push({
        id: fd.id,
        domain: "MACRO",
        label: fd.label,
        reading: fd.value,
        impact,
        baseWeight: fd.weight,
        effectiveWeight: effW,
        disabled,
        recomputedFromRaw: false,
        riskGateOverridden: isFundingGateLoosened || isEbpGateLoosened || isBisVetoLoosened,
        reasonId: fd.note_id,
        reasonEn: fd.note_en,
        linkSeries: null,
        linkWorkspace: "MACRO"
      })
    }
  } else {
    const shouldRecomputeFromSeries =
      cleanParams.deltaLookbackDays !== RESET_TO_DEFAULT.deltaLookbackDays ||
      macroContext != null

    for (const drv of canonicalAsset.drivers) {
      let impact = clampImpact(drv.impact)
      let reading = drv.reading
      let recomputedFromRaw = false

      if (shouldRecomputeFromSeries) {
        const updated = recomputeMacroDriverFromSeries(
          drv,
          canonicalAsset.symbol,
          canonicalAsset.group,
          seriesMap,
          cleanParams.deltaLookbackDays,
          macroContext
        )
        if (updated) {
          impact = updated.impact
          reading = updated.reading
          recomputedFromRaw = true
        }
      }

      const isEbpTailGate =
        drv.id === "fed_ebp" &&
        (canonicalAsset.group === "INDICES" || canonicalAsset.group === "CRYPTO") &&
        impact < 0

      if (isEbpTailGate) {
        baselineRiskGateActive = true
      }

      const isDisabledByList = disabledSet.has(drv.id)
      const isGateLoosened =
        isEbpTailGate && (!cleanParams.riskGatesEnabled || isDisabledByList)

      if (isGateLoosened && !overriddenGates.includes("EBP_TAIL_RISK_GUARD")) {
        overriddenGates.push("EBP_TAIL_RISK_GUARD")
      }

      const disabled = isDisabledByList || isGateLoosened
      const overrideW = cleanParams.driverWeightOverrides[drv.id]
      const effectiveWeight = disabled
        ? 0
        : overrideW !== undefined
          ? overrideW
          : drv.weight

      recomputedDrivers.push({
        id: drv.id,
        domain: drv.domain,
        label: drv.label,
        reading,
        impact,
        baseWeight: drv.weight,
        effectiveWeight,
        disabled,
        recomputedFromRaw,
        riskGateOverridden: isGateLoosened,
        reasonId: drv.reason_id,
        reasonEn: drv.reason_en,
        linkSeries: drv.link_series ?? null,
        linkWorkspace: drv.link_workspace ?? null
      })
    }
  }

  let totalWeight = 0
  let weightedSum = 0
  let tailwindCount = 0
  let headwindCount = 0

  for (const d of recomputedDrivers) {
    if (d.disabled || d.effectiveWeight <= 0) continue
    totalWeight += d.effectiveWeight
    weightedSum += d.impact * d.effectiveWeight
    if (d.impact > 0) tailwindCount += 1
    if (d.impact < 0) headwindCount += 1
  }

  const score = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100.0) : 0
  const band = cleanParams.verdictBand
  const verdict: "TAILWIND" | "MIXED" | "HEADWIND" =
    score >= band ? "TAILWIND" : score <= -band ? "HEADWIND" : "MIXED"

  const verdictId =
    verdict === "TAILWIND"
      ? `Kondisi saat ini cenderung POSITIF (${tailwindCount} faktor penopang vs ${headwindCount} penghambat).`
      : verdict === "HEADWIND"
        ? `Kondisi saat ini cenderung NEGATIF (${headwindCount} faktor penghambat vs ${tailwindCount} penopang).`
        : `Sinyal masih CAMPURAN (${tailwindCount} penopang vs ${headwindCount} penghambat), butuh konfirmasi selektif.`

  const verdictEn =
    verdict === "TAILWIND"
      ? `Current backdrop is SUPPORTIVE (${tailwindCount} tailwinds vs ${headwindCount} headwinds).`
      : verdict === "HEADWIND"
        ? `Current backdrop is ADVERSE (${headwindCount} headwinds vs ${tailwindCount} tailwinds).`
        : `Backdrop is MIXED (${tailwindCount} tailwinds vs ${headwindCount} headwinds).`

  return {
    symbol: canonicalAsset.symbol,
    name: canonicalAsset.name,
    group: canonicalAsset.group,
    presetId: cleanParams.presetId,
    isModified: modified,
    modifiedCount,
    score,
    verdict,
    baselineScore: canonicalAsset.score,
    baselineVerdict: canonicalAsset.verdict,
    deltaFromBaseline: score - canonicalAsset.score,
    tailwindCount,
    headwindCount,
    verdictId,
    verdictEn,
    riskGateOverridden: overriddenGates.length > 0,
    baselineRiskGateActive,
    overriddenGates,
    drivers: recomputedDrivers
  }
}

function solveLinearSystem(aMatrix: readonly (readonly number[])[], bVec: readonly number[]): number[] | null {
  const n = bVec.length
  if (n === 0) return []
  const aug: number[][] = new Array(n)
  for (let i = 0; i < n; i += 1) {
    const row = new Array<number>(n + 1)
    for (let j = 0; j < n; j += 1) {
      row[j] = aMatrix[i]![j]!
    }
    row[n] = bVec[i]!
    aug[i] = row
  }

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col
    let maxAbs = Math.abs(aug[col]![col]!)
    for (let r = col + 1; r < n; r += 1) {
      const cand = Math.abs(aug[r]![col]!)
      if (cand > maxAbs) {
        maxAbs = cand
        pivotRow = r
      }
    }
    if (maxAbs < 1e-14 || !Number.isFinite(maxAbs)) {
      return null
    }
    if (pivotRow !== col) {
      const tmp = aug[col]!
      aug[col] = aug[pivotRow]!
      aug[pivotRow] = tmp
    }
    const pivotVal = aug[col]![col]!
    for (let r = col + 1; r < n; r += 1) {
      const factor = aug[r]![col]! / pivotVal
      aug[r]![col] = 0
      for (let c = col + 1; c <= n; c += 1) {
        aug[r]![c] = aug[r]![c]! - factor * aug[col]![c]!
      }
    }
  }

  const sol = new Array<number>(n).fill(0)
  for (let i = n - 1; i >= 0; i -= 1) {
    let sum = aug[i]![n]!
    for (let j = i + 1; j < n; j += 1) {
      sum -= aug[i]![j]! * sol[j]!
    }
    const diag = aug[i]![i]!
    if (Math.abs(diag) < 1e-14) return null
    sol[i] = sum / diag
  }
  return sol
}

function weightedSubsetR2(
  xCols: readonly (readonly number[])[],
  yStd: readonly number[],
  weights: readonly number[],
  subsetMask: number,
  kEff: number,
  ridge: number
): number {
  const cols: number[] = []
  for (let j = 0; j < kEff; j += 1) {
    if ((subsetMask & (1 << j)) !== 0) {
      cols.push(j)
    }
  }
  const m = cols.length
  if (m === 0) return 0
  const n = yStd.length

  const xtx: number[][] = Array.from({ length: m }, () => new Array<number>(m).fill(0))
  const xty = new Array<number>(m).fill(0)

  for (let r = 0; r < n; r += 1) {
    const wr = weights[r]!
    const yr = yStd[r]!
    for (let a = 0; a < m; a += 1) {
      const xra = xCols[cols[a]!]![r]!
      const wxra = wr * xra
      xty[a] = xty[a]! + wxra * yr
      for (let b = a; b < m; b += 1) {
        xtx[a]![b] = xtx[a]![b]! + wxra * xCols[cols[b]!]![r]!
      }
    }
  }
  for (let a = 0; a < m; a += 1) {
    xtx[a]![a] = xtx[a]![a]! + ridge
    for (let b = 0; b < a; b += 1) {
      xtx[a]![b] = xtx[b]![a]!
    }
  }

  const beta = solveLinearSystem(xtx, xty)
  if (!beta) return 0

  let ssRes = 0
  let ssTot = 0
  for (let r = 0; r < n; r += 1) {
    const wr = weights[r]!
    const yr = yStd[r]!
    let pred = 0
    for (let a = 0; a < m; a += 1) {
      pred += xCols[cols[a]!]![r]! * beta[a]!
    }
    const diff = yr - pred
    ssRes += wr * diff * diff
    ssTot += wr * yr * yr
  }
  if (ssTot <= 1e-12) return 0
  return clamp(1.0 - ssRes / ssTot, 0.0, 1.0)
}

function factorial(n: number): number {
  let out = 1
  for (let i = 2; i <= n; i += 1) {
    out *= i
  }
  return out
}

function popcount(mask: number): number {
  let c = 0
  let v = mask
  while (v > 0) {
    c += v & 1
    v >>= 1
  }
  return c
}

function roundSharesTo100(rawShares: readonly number[]): number[] {
  if (rawShares.length === 0) return []
  const sumRaw = rawShares.reduce((acc, v) => acc + v, 0)
  if (sumRaw <= 1e-12) return rawShares.map(() => 0)
  const scaled = rawShares.map((v) => (v / sumRaw) * 1000)
  const floors = scaled.map((v) => Math.floor(v))
  let remainder = 1000 - floors.reduce((acc, v) => acc + v, 0)
  const order = scaled
    .map((v, idx) => ({ idx, frac: v - floors[idx]! }))
    .sort((a, b) => b.frac - a.frac)
  for (let i = 0; i < order.length && remainder > 0; i += 1) {
    floors[order[i]!.idx] = floors[order[i]!.idx]! + 1
    remainder -= 1
  }
  return floors.map((v) => v / 10)
}

export function computeExactShapleyFromMatrix(
  yRaw: readonly number[],
  xRows: readonly (readonly number[])[],
  factorIds: readonly string[],
  halfLifeDays = 18,
  options?: {
    readonly minObs?: number
    readonly ridge?: number
    readonly factorLabels?: Readonly<Record<string, string>>
    readonly asOf?: string | null
    readonly excludedOwnVol?: readonly string[]
  }
): LiveShapleyResult | null {
  const nObs = yRaw.length
  const kRaw = Math.min(factorIds.length, SHAPLEY_MAX_FACTORS)
  const minObs = options?.minObs ?? SHAPLEY_DEFAULT_MIN_OBS
  const ridge = options?.ridge ?? SHAPLEY_DEFAULT_RIDGE

  if (nObs < minObs || kRaw === 0 || xRows.length !== nObs) {
    return null
  }

  const hl = Math.max(halfLifeDays, 1.0)
  const w = new Array<number>(nObs)
  let wSum = 0
  for (let i = 0; i < nObs; i += 1) {
    const age = nObs - 1 - i
    const wi = Math.pow(0.5, age / hl)
    w[i] = wi
    wSum += wi
  }
  if (wSum <= 0) return null
  for (let i = 0; i < nObs; i += 1) {
    w[i] = w[i]! / wSum
  }

  let yMean = 0
  for (let i = 0; i < nObs; i += 1) {
    yMean += w[i]! * yRaw[i]!
  }
  let yVar = 0
  for (let i = 0; i < nObs; i += 1) {
    const d = yRaw[i]! - yMean
    yVar += w[i]! * d * d
  }
  const yStdVal = Math.sqrt(Math.max(yVar, 0))
  if (yStdVal <= 1e-12) return null
  const yStd = yRaw.map((v) => (v - yMean) / yStdVal)

  const validIds: string[] = []
  const xStdCols: number[][] = []

  for (let j = 0; j < kRaw; j += 1) {
    let cMean = 0
    for (let i = 0; i < nObs; i += 1) {
      cMean += w[i]! * xRows[i]![j]!
    }
    let cVar = 0
    for (let i = 0; i < nObs; i += 1) {
      const d = xRows[i]![j]! - cMean
      cVar += w[i]! * d * d
    }
    const cStd = Math.sqrt(Math.max(cVar, 0))
    if (cStd <= 1e-12) continue
    validIds.push(factorIds[j]!)
    const col = new Array<number>(nObs)
    for (let i = 0; i < nObs; i += 1) {
      col[i] = (xRows[i]![j]! - cMean) / cStd
    }
    xStdCols.push(col)
  }

  const kEff = xStdCols.length
  if (kEff === 0) return null

  const totalMasks = 1 << kEff
  const r2Cache = new Float64Array(totalMasks)
  r2Cache[0] = 0
  for (let mask = 1; mask < totalMasks; mask += 1) {
    r2Cache[mask] = weightedSubsetR2(xStdCols, yStd, w, mask, kEff, ridge)
  }

  const totalR2 = r2Cache[totalMasks - 1]!
  const factK = factorial(kEff)
  const shapleyVals = new Array<number>(kEff).fill(0)

  for (let i = 0; i < kEff; i += 1) {
    const bit = 1 << i
    let acc = 0
    for (let mask = 0; mask < totalMasks; mask += 1) {
      if ((mask & bit) !== 0) continue
      const size = popcount(mask)
      const weightComb = (factorial(size) * factorial(kEff - size - 1)) / factK
      const marginal = Math.max(0.0, r2Cache[mask | bit]! - r2Cache[mask]!)
      acc += weightComb * marginal
    }
    shapleyVals[i] = acc
  }

  const xtxFull: number[][] = Array.from({ length: kEff }, () => new Array<number>(kEff).fill(0))
  const xtyFull = new Array<number>(kEff).fill(0)
  for (let r = 0; r < nObs; r += 1) {
    const wr = w[r]!
    const yr = yStd[r]!
    for (let a = 0; a < kEff; a += 1) {
      const wx = wr * xStdCols[a]![r]!
      xtyFull[a] = xtyFull[a]! + wx * yr
      for (let b = a; b < kEff; b += 1) {
        xtxFull[a]![b] = xtxFull[a]![b]! + wx * xStdCols[b]![r]!
      }
    }
  }
  for (let a = 0; a < kEff; a += 1) {
    xtxFull[a]![a] = xtxFull[a]![a]! + ridge
    for (let b = 0; b < a; b += 1) {
      xtxFull[a]![b] = xtxFull[b]![a]!
    }
  }
  const betas = solveLinearSystem(xtxFull, xtyFull) ?? new Array<number>(kEff).fill(0)

  const shapSum = shapleyVals.reduce((acc, v) => acc + v, 0)
  const rawShares = shapleyVals.map((phi) => (shapSum > 1e-12 ? (phi / shapSum) * 100.0 : 0.0))
  const roundedShares = roundSharesTo100(rawShares)

  const labels = options?.factorLabels ?? SHAPLEY_FACTOR_LABELS
  const factorsOut: LiveShapleyFactor[] = validIds.map((fid, i) => {
    const phi = shapleyVals[i]!
    const share = roundedShares[i]!
    let corr = 0
    for (let r = 0; r < nObs; r += 1) {
      corr += w[r]! * xStdCols[i]![r]! * yStd[r]!
    }
    const betaV = betas[i]!
    const rank: LiveShapleyFactor["rank"] =
      (rawShares[i]! >= 30.0 && phi >= 0.08) || phi >= 0.14
        ? "ACTIVE_DOMINANT"
        : phi >= 0.04 || (rawShares[i]! >= 15.0 && phi >= 0.025)
          ? "SECONDARY"
          : "DORMANT"
    return {
      id: fid,
      label: labels[fid] ?? SHAPLEY_FACTOR_LABELS[fid] ?? fid,
      shapleyR2: roundN(phi, 4),
      shapleyR2Pct: roundN(phi * 100.0, 1),
      sharePct: share,
      ewmaBeta: roundN(betaV, 3),
      ewmaCorr: roundN(corr, 3),
      rank
    }
  })

  factorsOut.sort((a, b) => b.shapleyR2 - a.shapleyR2)

  return {
    windowDays: nObs,
    halfLifeDays: hl,
    totalR2: roundN(totalR2, 4),
    totalR2Pct: roundN(totalR2 * 100.0, 1),
    asOf: options?.asOf ?? null,
    excludedOwnVol: options?.excludedOwnVol ?? [],
    factors: factorsOut
  }
}

function buildReturnsMap(pts: readonly SeriesPoint[], mode: "pct" | "diff"): Map<string, number> {
  const clean = toCleanPairs(pts)
  const out = new Map<string, number>()
  for (let i = 1; i < clean.length; i += 1) {
    const p0 = clean[i - 1]![1]
    const p1 = clean[i]![1]
    const day = clean[i]![0].slice(0, 10)
    if (mode === "pct") {
      if (p0 > 0) {
        out.set(day, p1 / p0 - 1.0)
      }
    } else {
      out.set(day, p1 - p0)
    }
  }
  return out
}

export function computeLiveExactShapleyR2(
  targetPts: readonly SeriesPoint[],
  factorPtsMap: Readonly<Record<string, readonly SeriesPoint[]>>,
  windowDays = 90,
  halfLifeDays = 18,
  options?: ShapleyOptions
): LiveShapleyResult | null {
  const minObs = options?.minObs ?? SHAPLEY_DEFAULT_MIN_OBS
  const maxObs = Math.max(minObs, Math.round(windowDays))
  const targetRet = buildReturnsMap(targetPts, "pct")
  if (targetRet.size < minObs) return null

  const excluded = new Set<string>(options?.symbol ? (OWN_VOL_EXCLUSIONS[options.symbol] ?? []) : [])
  const includedFilter = options?.includedFactors ? new Set(options.includedFactors) : null
  const rawKeys = Object.keys(factorPtsMap)
  const orderedKeys = [
    ...SHAPLEY_BASE_CANDIDATES.filter((fid) => fid in factorPtsMap),
    ...rawKeys.filter((fid) => !SHAPLEY_BASE_CANDIDATES.includes(fid))
  ]

  const candidateIds = orderedKeys.filter((fid) => {
    if (excluded.has(fid)) return false
    if (includedFilter) {
      return includedFilter.has(fid)
    }
    if (fid === "gvz_vol") return false
    return true
  })

  const factorReturnMaps = new Map<string, Map<string, number>>()
  const selectedIds: string[] = []

  for (const fid of candidateIds) {
    if (selectedIds.length >= SHAPLEY_MAX_FACTORS) break
    const mode: "pct" | "diff" =
      options?.factorReturnModes?.[fid] ??
      (DEFAULT_PCT_FACTORS.has(fid) || fid.startsWith("PRICE:") ? "pct" : "diff")
    const rmap = buildReturnsMap(factorPtsMap[fid] ?? [], mode)
    if (rmap.size >= minObs) {
      factorReturnMaps.set(fid, rmap)
      selectedIds.push(fid)
    }
  }

  if (selectedIds.length === 0) return null

  const commonDates: string[] = []
  for (const day of targetRet.keys()) {
    let allPresent = true
    for (const fid of selectedIds) {
      if (!factorReturnMaps.get(fid)!.has(day)) {
        allPresent = false
        break
      }
    }
    if (allPresent) {
      commonDates.push(day)
    }
  }

  commonDates.sort()
  const ordered = commonDates.slice(-maxObs)
  if (ordered.length < minObs) return null

  const yVec = ordered.map((d) => targetRet.get(d)!)
  const xRows = ordered.map((d) => selectedIds.map((fid) => factorReturnMaps.get(fid)!.get(d)!))

  return computeExactShapleyFromMatrix(yVec, xRows, selectedIds, halfLifeDays, {
    minObs,
    ridge: options?.ridge,
    factorLabels: options?.factorLabels,
    asOf: ordered[ordered.length - 1] ?? null,
    excludedOwnVol: Array.from(excluded).sort()
  })
}
