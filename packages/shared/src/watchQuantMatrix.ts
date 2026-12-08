import {
  buildNetLiquiditySeries,
  type SeriesMap,
  type SeriesPoint
} from "./watchCalcEngine"

export const QUANT_CORE_ASSETS = [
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

export const QUANT_MACRO_FACTORS = [
  "DXY",
  "DFII10",
  "DGS2",
  "T10YIE",
  "HY_OAS",
  "CL1",
  "VIX",
  "NET_LIQ"
] as const

export const QUANT_INST_STRESS_FACTORS = [
  "OFR_FSI",
  "VVIX",
  "COR1M",
  "MOVE",
  "BAA_AAA",
  "BTC_DVOL"
] as const

export const QUANT_SPILLOVER_HUBS = [
  "ES1",
  "DFII10",
  "DXY",
  "XAUUSD",
  "CL1",
  "HY_OAS",
  "BTCUSD",
  "VIX"
] as const

export type QuantCoreAsset = (typeof QUANT_CORE_ASSETS)[number]
export type QuantMacroFactor = (typeof QUANT_MACRO_FACTORS)[number]
export type QuantInstStressFactor = (typeof QUANT_INST_STRESS_FACTORS)[number]
export type QuantStressShockFactor = QuantMacroFactor | QuantInstStressFactor
export type QuantSpilloverHub = (typeof QUANT_SPILLOVER_HUBS)[number]

export interface MacroFactorBetaCell {
  readonly beta: number | null
  readonly r2: number | null
  readonly n: number
}

export function roundTo(v: number, digits = 4): number {
  if (!Number.isFinite(v)) return 0
  const f = 10 ** digits
  const r = Math.round(v * f) / f
  return Object.is(r, -0) ? 0 : r
}

export function meanOf(xs: readonly number[]): number {
  if (xs.length === 0) return 0
  let s = 0
  for (let i = 0; i < xs.length; i += 1) s += xs[i]!
  return s / xs.length
}

export function stdOf(xs: readonly number[], sample = true): number {
  const n = xs.length
  if (n < 2) return 0
  const m = meanOf(xs)
  let acc = 0
  for (let i = 0; i < n; i += 1) {
    const d = xs[i]! - m
    acc += d * d
  }
  const denom = sample ? n - 1 : n
  return denom > 0 ? Math.sqrt(acc / denom) : 0
}

export function quantileSorted(sorted: readonly number[], q: number): number | null {
  const n = sorted.length
  if (n === 0) return null
  if (n === 1) return sorted[0]!
  const clamped = Math.max(0, Math.min(1, q))
  const pos = clamped * (n - 1)
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  const frac = pos - lo
  return sorted[lo]! * (1 - frac) + sorted[hi]! * frac
}

export function pearsonCorr(a: readonly number[], b: readonly number[]): number | null {
  const n = Math.min(a.length, b.length)
  if (n < 3) return null
  let sa = 0
  let sb = 0
  for (let i = 0; i < n; i += 1) {
    sa += a[i]!
    sb += b[i]!
  }
  const ma = sa / n
  const mb = sb / n
  let num = 0
  let va = 0
  let vb = 0
  for (let i = 0; i < n; i += 1) {
    const da = a[i]! - ma
    const db = b[i]! - mb
    num += da * db
    va += da * da
    vb += db * db
  }
  if (va <= 1e-18 || vb <= 1e-18) return null
  const r = num / Math.sqrt(va * vb)
  return Number.isFinite(r) ? Math.max(-1, Math.min(1, r)) : null
}

export function olsBeta(y: readonly number[], x: readonly number[]): MacroFactorBetaCell {
  const n = Math.min(y.length, x.length)
  if (n < 10) return { beta: null, r2: null, n }
  let sx = 0
  let sy = 0
  for (let i = 0; i < n; i += 1) {
    sx += x[i]!
    sy += y[i]!
  }
  const mx = sx / n
  const my = sy / n
  let cov = 0
  let vx = 0
  let vy = 0
  for (let i = 0; i < n; i += 1) {
    const dx = x[i]! - mx
    const dy = y[i]! - my
    cov += dx * dy
    vx += dx * dx
    vy += dy * dy
  }
  if (vx <= 1e-18) return { beta: null, r2: null, n }
  const beta = cov / vx
  const r2 = vy > 1e-18 ? Math.max(0, Math.min(1, (cov * cov) / (vx * vy))) : 0
  return {
    beta: Number.isFinite(beta) ? roundTo(beta, 4) : null,
    r2: Number.isFinite(r2) ? roundTo(r2, 4) : null,
    n
  }
}

export function invertMatrix(matrix: readonly (readonly number[])[]): number[][] | null {
  const n = matrix.length
  if (n === 0) return null
  const a: number[][] = matrix.map((row, i) => {
    const out = new Array<number>(2 * n).fill(0)
    for (let j = 0; j < n; j += 1) out[j] = row[j]!
    out[n + i] = 1
    return out
  })

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col
    let pivotAbs = Math.abs(a[col]![col]!)
    for (let r = col + 1; r < n; r += 1) {
      const val = Math.abs(a[r]![col]!)
      if (val > pivotAbs) {
        pivotAbs = val
        pivotRow = r
      }
    }
    if (pivotAbs < 1e-12 || !Number.isFinite(pivotAbs)) {
      return null
    }
    if (pivotRow !== col) {
      const tmp = a[col]!
      a[col] = a[pivotRow]!
      a[pivotRow] = tmp
    }
    const pivot = a[col]![col]!
    for (let j = 0; j < 2 * n; j += 1) {
      a[col]![j] = a[col]![j]! / pivot
    }
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue
      const factor = a[r]![col]!
      if (factor === 0) continue
      for (let j = 0; j < 2 * n; j += 1) {
        a[r]![j] = a[r]![j]! - factor * a[col]![j]!
      }
    }
  }

  return a.map((row) => row.slice(n))
}

export function invertRegularizedCovariance(cov: readonly (readonly number[])[]): number[][] {
  const n = cov.length
  let trace = 0
  for (let i = 0; i < n; i += 1) trace += Math.max(0, cov[i]![i]!)
  const avgVar = n > 0 ? trace / n : 1
  const scales = [1e-5, 1e-3, 1e-2, 0.05, 0.2, 1.0]
  for (const s of scales) {
    const ridge = Math.max(1e-6, avgVar * s)
    const reg = cov.map((row, i) =>
      row.map((val, j) => (i === j ? val + ridge : val))
    )
    const inv = invertMatrix(reg)
    if (inv) return inv
  }
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  )
}

export function symmetricEigenvalues(matrix: readonly (readonly number[])[]): number[] {
  const n = matrix.length
  if (n === 0) return []
  if (n === 1) return [matrix[0]![0]!]
  const a: number[][] = matrix.map((r) => [...r])
  const maxIter = Math.max(100, n * n * 12)

  for (let iter = 0; iter < maxIter; iter += 1) {
    let p = 0
    let q = 1
    let maxOff = 0
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const v = Math.abs(a[i]![j]!)
        if (v > maxOff) {
          maxOff = v
          p = i
          q = j
        }
      }
    }
    if (maxOff < 1e-10) break

    const app = a[p]![p]!
    const aqq = a[q]![q]!
    const apq = a[p]![q]!
    const tau = (aqq - app) / (2 * apq)
    const t =
      tau >= 0
        ? 1 / (tau + Math.sqrt(1 + tau * tau))
        : -1 / (-tau + Math.sqrt(1 + tau * tau))
    const c = 1 / Math.sqrt(1 + t * t)
    const s = t * c

    a[p]![p] = app - t * apq
    a[q]![q] = aqq + t * apq
    a[p]![q] = 0
    a[q]![p] = 0

    for (let k = 0; k < n; k += 1) {
      if (k === p || k === q) continue
      const akp = a[k]![p]!
      const akq = a[k]![q]!
      a[k]![p] = c * akp - s * akq
      a[p]![k] = a[k]![p]!
      a[k]![q] = s * akp + c * akq
      a[q]![k] = a[k]![q]!
    }
  }

  return Array.from({ length: n }, (_, i) => a[i]![i]!).sort((x, y) => y - x)
}

export function quadForm(diff: readonly number[], inv: readonly (readonly number[])[]): number {
  const n = diff.length
  let total = 0
  for (let i = 0; i < n; i += 1) {
    let rowSum = 0
    const row = inv[i]!
    for (let j = 0; j < n; j += 1) {
      rowSum += row[j]! * diff[j]!
    }
    total += diff[i]! * rowSum
  }
  return Math.max(0, total)
}

export function resolveSeries(seriesMap: SeriesMap, keys: readonly string[]): readonly SeriesPoint[] {
  for (const k of keys) {
    const pts = seriesMap[k]
    if (pts && pts.length > 0) return pts
  }
  return []
}

export function isWeekdayIsoDate(dateIso: string): boolean {
  const ms = Date.parse(`${dateIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ms)) return true
  const day = new Date(ms).getUTCDay()
  return day !== 0 && day !== 6
}

export function toReturnMap(
  points: readonly SeriesPoint[],
  mode: "pct" | "diff",
  options?: { readonly weekdaysOnly?: boolean }
): Map<string, number> {
  const out = new Map<string, number>()
  const weekdaysOnly = options?.weekdaysOnly === true
  const filtered = weekdaysOnly ? points.filter((pt) => isWeekdayIsoDate(pt[0])) : points
  const sorted = [...filtered].sort((a, b) => a[0].localeCompare(b[0]))
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1]![1]
    const curr = sorted[i]![1]
    const ts = sorted[i]![0].slice(0, 10)
    if (!Number.isFinite(prev) || !Number.isFinite(curr)) continue
    if (mode === "pct") {
      if (Math.abs(prev) <= 1e-12) continue
      const r = ((curr - prev) / Math.abs(prev)) * 100
      if (Number.isFinite(r) && Math.abs(r) < 100) out.set(ts, r)
    } else {
      const d = curr - prev
      if (Number.isFinite(d)) out.set(ts, d)
    }
  }
  return out
}

export function alignTwoReturnMaps(
  a: ReadonlyMap<string, number>,
  b: ReadonlyMap<string, number>,
  tailWindow?: number
): { readonly dates: string[]; readonly xs: number[]; readonly ys: number[] } {
  const dates: string[] = []
  for (const d of a.keys()) {
    if (b.has(d)) dates.push(d)
  }
  dates.sort()
  const sliced = tailWindow && dates.length > tailWindow ? dates.slice(-tailWindow) : dates
  const xs: number[] = []
  const ys: number[] = []
  for (const d of sliced) {
    xs.push(a.get(d)!)
    ys.push(b.get(d)!)
  }
  return { dates: sliced, xs, ys }
}

export function buildSpreadSeries(
  a: readonly SeriesPoint[],
  b: readonly SeriesPoint[]
): SeriesPoint[] {
  if (a.length === 0 || b.length === 0) return []
  const bMap = new Map<string, number>()
  for (const pt of b) {
    if (Number.isFinite(pt[1])) bMap.set(pt[0].slice(0, 10), pt[1])
  }
  const out: SeriesPoint[] = []
  const sortedA = [...a].sort((x, y) => x[0].localeCompare(y[0]))
  for (const pt of sortedA) {
    const d = pt[0].slice(0, 10)
    const bv = bMap.get(d)
    if (bv !== undefined && Number.isFinite(pt[1])) {
      out.push([d, roundTo(pt[1] - bv, 6)] as const)
    }
  }
  return out
}

export function buildFactorReturnMaps(seriesMap: SeriesMap): Map<string, Map<string, number>> {
  const opts = { weekdaysOnly: true } as const
  const out = new Map<string, Map<string, number>>()
  out.set("DXY", toReturnMap(resolveSeries(seriesMap, ["PRICE:DXY", "FRED:DTWEXBGS"]), "pct", opts))
  out.set("DFII10", toReturnMap(resolveSeries(seriesMap, ["FRED:DFII10"]), "diff", opts))
  out.set("DGS2", toReturnMap(resolveSeries(seriesMap, ["FRED:DGS2"]), "diff", opts))
  out.set("T10YIE", toReturnMap(resolveSeries(seriesMap, ["FRED:T10YIE"]), "diff", opts))
  out.set("HY_OAS", toReturnMap(resolveSeries(seriesMap, ["FRED:BAMLH0A0HYM2"]), "diff", opts))
  out.set("CL1", toReturnMap(resolveSeries(seriesMap, ["PRICE:CL1", "FRED:DCOILWTICO"]), "pct", opts))
  out.set("VIX", toReturnMap(resolveSeries(seriesMap, ["FRED:VIXCLS"]), "diff", opts))
  out.set(
    "NET_LIQ",
    toReturnMap(
      buildNetLiquiditySeries(seriesMap, { align: "union", requireRrp: true, fallbackToWalcl: true }),
      "pct",
      opts
    )
  )
  return out
}

export function buildInstStressFactorReturnMaps(
  seriesMap: SeriesMap
): Map<string, Map<string, number>> {
  const opts = { weekdaysOnly: true } as const
  const out = new Map<string, Map<string, number>>()
  out.set("OFR_FSI", toReturnMap(resolveSeries(seriesMap, ["OFR:FSI_TOTAL"]), "diff", opts))
  out.set("VVIX", toReturnMap(resolveSeries(seriesMap, ["CBOE:VVIX"]), "diff", opts))
  out.set("COR1M", toReturnMap(resolveSeries(seriesMap, ["CBOE:COR1M"]), "diff", opts))
  out.set("MOVE", toReturnMap(resolveSeries(seriesMap, ["YAHOO:MOVE"]), "diff", opts))
  const baaAaaSpread = buildSpreadSeries(
    resolveSeries(seriesMap, ["FRED:DBAA"]),
    resolveSeries(seriesMap, ["FRED:DAAA"])
  )
  out.set(
    "BAA_AAA",
    toReturnMap(
      baaAaaSpread.length > 0 ? baaAaaSpread : resolveSeries(seriesMap, ["FRED:BAA10Y"]),
      "diff",
      opts
    )
  )
  out.set("BTC_DVOL", toReturnMap(resolveSeries(seriesMap, ["DERIBIT:BTC_DVOL"]), "diff", opts))
  return out
}

export {
  computeMultivariateRidgeMacroBetas,
  simulateWhatIfMacroShock,
  solveLinearSystem,
  WHAT_IF_SHOCK_PRESETS,
  ZERO_WHAT_IF_SHOCKS,
  type MultivariateMacroBetasResult,
  type WhatIfAssetBaseline,
  type WhatIfAssetSimulationRow,
  type WhatIfBaselineContext,
  type WhatIfMappingKind,
  type WhatIfPillarDelta,
  type WhatIfQuadrantCode,
  type WhatIfShockPreset,
  type WhatIfShockSimulationResult,
  type WhatIfShockVector,
  type WhatIfVerdict,
  type WhatIfVetoSwitchState
} from "./watchQuantShockLab"
