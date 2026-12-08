import type { CalcParams } from "./watchPresets"
import {
  RRP_BILLIONS_TO_MILLIONS,
  type BuildNetLiquidityOptions,
  type RollingBandPoint,
  type ScaledWindows,
  type SeriesMap,
  type SeriesPoint
} from "./watchCalcTypes"

export function roundN(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0
  const factor = Math.pow(10, decimals)
  const rounded = Math.round(value * factor) / factor
  return Object.is(rounded, -0) ? 0 : rounded
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

export function toCleanPairs(pts: readonly SeriesPoint[] | undefined): SeriesPoint[] {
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

export function toValues(pts: readonly SeriesPoint[] | undefined): number[] {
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

export function latestTs(pts: readonly SeriesPoint[] | undefined): string | null {
  if (!pts || pts.length === 0) return null
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const pt = pts[i]
    if (pt && Number.isFinite(Number(pt[1]))) {
      return String(pt[0])
    }
  }
  return null
}

export function alignFfill(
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

export function diffSeries(values: readonly number[], step: number): number[] {
  if (step <= 0 || values.length <= step) return []
  const out: number[] = []
  for (let i = step; i < values.length; i += 1) {
    out.push(values[i]! - values[i - step]!)
  }
  return out
}

export function yoyPct(values: readonly number[]): number[] {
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

export function yoyPctPairs(
  pairs: readonly SeriesPoint[],
  tolDays = 15
): { readonly values: number[]; readonly latest: number | null } {
  if (pairs.length === 0) return { values: [], latest: null }
  const parsed: Array<readonly [number, number]> = []
  for (const [ts, val] of pairs) {
    const ms = Date.parse(`${String(ts).slice(0, 10)}T00:00:00Z`)
    if (!Number.isFinite(ms)) {
      const pos = yoyPct(pairs.map(([, v]) => Number(v)))
      return { values: pos, latest: pos.length > 0 ? pos[pos.length - 1]! : null }
    }
    parsed.push([ms, Number(val)] as const)
  }
  const out: number[] = []
  let latest: number | null = null
  const lastIdx = parsed.length - 1
  const dayMs = 86_400_000
  for (let i = 0; i < parsed.length; i += 1) {
    const [curMs, curVal] = parsed[i]!
    const targetMs = curMs - 365 * dayMs
    let bestGap: number | null = null
    let bestPrev: number | null = null
    for (let j = i - 1; j >= 0; j -= 1) {
      const [prevMs, prevVal] = parsed[j]!
      const diffDays = Math.round((prevMs - targetMs) / dayMs)
      if (diffDays < -tolDays) break
      const gap = Math.abs(diffDays)
      if (gap <= tolDays && prevVal !== 0 && (bestGap === null || gap < bestGap)) {
        bestGap = gap
        bestPrev = prevVal
      }
    }
    if (bestPrev !== null) {
      const yoyVal = ((curVal / bestPrev) - 1.0) * 100.0
      out.push(yoyVal)
      if (i === lastIdx) latest = yoyVal
    }
  }
  return { values: out, latest }
}

export function computeNetLiquidityMillions(
  walclM: number,
  tgaM: number,
  rrpB: number
): number {
  return walclM - tgaM - rrpB * RRP_BILLIONS_TO_MILLIONS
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

export function buildNetLiquidityPairs(seriesMap: SeriesMap): SeriesPoint[] {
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

export interface RollingCorrelationOptions {
  readonly stationary?: boolean
  readonly modeA?: "pct" | "diff"
  readonly modeB?: "pct" | "diff"
}

function inferAutoChangeMode(values: readonly number[]): "pct" | "diff" {
  let minVal = Infinity
  let hasFinite = false
  for (const v of values) {
    if (!Number.isFinite(v)) continue
    hasFinite = true
    if (v < minVal) minVal = v
  }
  return hasFinite && minVal > 0 ? "pct" : "diff"
}

export function rollingCorrelation(
  a: readonly SeriesPoint[],
  b: readonly SeriesPoint[],
  window = 60,
  options?: RollingCorrelationOptions
): SeriesPoint[] {
  const cleanA = toCleanPairs(a).sort((x, y) => x[0].localeCompare(y[0]))
  const cleanB = toCleanPairs(b).sort((x, y) => x[0].localeCompare(y[0]))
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

  const stationary = options?.stationary ?? true
  let working: Array<readonly [string, number, number]> = aligned
  if (stationary) {
    if (aligned.length < w + 1) return []
    const modeA = options?.modeA ?? inferAutoChangeMode(aligned.map((row) => row[1]))
    const modeB = options?.modeB ?? inferAutoChangeMode(aligned.map((row) => row[2]))
    const transformed: Array<readonly [string, number, number]> = []
    for (let i = 1; i < aligned.length; i += 1) {
      const prevA = aligned[i - 1]![1]
      const currA = aligned[i]![1]
      const prevB = aligned[i - 1]![2]
      const currB = aligned[i]![2]
      const da =
        modeA === "pct"
          ? Math.abs(prevA) > 1e-12
            ? (currA - prevA) / Math.abs(prevA)
            : Number.NaN
          : currA - prevA
      const db =
        modeB === "pct"
          ? Math.abs(prevB) > 1e-12
            ? (currB - prevB) / Math.abs(prevB)
            : Number.NaN
          : currB - prevB
      if (Number.isFinite(da) && Number.isFinite(db)) {
        transformed.push([aligned[i]![0], da, db])
      }
    }
    working = transformed
  }

  if (working.length < w) return []
  const out: SeriesPoint[] = []
  for (let i = w - 1; i < working.length; i += 1) {
    let sumX = 0
    let sumY = 0
    for (let k = i - w + 1; k <= i; k += 1) {
      sumX += working[k]![1]
      sumY += working[k]![2]
    }
    const meanX = sumX / w
    const meanY = sumY / w
    let cov = 0
    let varX = 0
    let varY = 0
    for (let k = i - w + 1; k <= i; k += 1) {
      const dx = working[k]![1] - meanX
      const dy = working[k]![2] - meanY
      cov += dx * dy
      varX += dx * dx
      varY += dy * dy
    }
    const denom = Math.sqrt(varX * varY)
    const corr = denom > 1e-12 ? clamp(cov / denom, -1, 1) : 0
    out.push([working[i]![0], roundN(corr, 4)] as const)
  }
  return out
}

export function stateDirection(m: number | null, threshold = 0.0): string {
  if (m === null) return "INSUFFICIENT"
  if (m > threshold) return "RISING"
  if (m < -threshold) return "FALLING"
  return "FLAT"
}

export function weightedZ(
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

export function scaledWindows(params: CalcParams): ScaledWindows {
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

export const SPOT_RETURN_FLOOR_PCT = -99.9

export function clampSpotReturnPct(pct: number): number {
  if (!Number.isFinite(pct)) return 0
  return Math.max(SPOT_RETURN_FLOOR_PCT, pct)
}

export function logReturnToBoundedSpotPct(logReturn: number): number {
  if (!Number.isFinite(logReturn)) return 0
  return Math.max(SPOT_RETURN_FLOOR_PCT, Math.expm1(logReturn) * 100.0)
}

export function fmtSigned(v: number, digits: number): string {
  const s = v.toFixed(digits)
  return v >= 0 ? `+${s}` : s
}
