import type { SeriesMap, SeriesPoint } from "./watchCalcEngine.ts"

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
export type QuantSpilloverHub = (typeof QUANT_SPILLOVER_HUBS)[number]
export type RegimeAnalogueMetric = "mahalanobis" | "cosine" | "rbp"

export interface PitArchivePoint {
  readonly ts: string
  readonly z: readonly (number | null)[]
  readonly dalioX?: number | null
  readonly dalioY?: number | null
  readonly quadrant?: string | null
  readonly ebp?: number | null
  readonly t10y3m?: number | null
  readonly vixRatio?: number | null
  readonly regimeLabel?: string | null
  readonly fwd5?: Readonly<Record<string, number | null>>
  readonly fwd20?: Readonly<Record<string, number | null>>
  readonly fwd60?: Readonly<Record<string, number | null>>
}

export interface RegimeAnalogueOptions {
  readonly topK?: number
  readonly minGapDays?: number
  readonly metric?: RegimeAnalogueMetric
  readonly assets?: readonly string[]
}

export interface ForwardHorizonStats {
  readonly n: number
  readonly median: number | null
  readonly iqr: number | null
  readonly hitRate: number | null
  readonly cvar5: number | null
  readonly mean: number | null
  readonly p10: number | null
  readonly p25: number | null
  readonly p75: number | null
  readonly p90: number | null
}

export interface ForwardFanPoint {
  readonly horizonDays: number
  readonly p10: number | null
  readonly p25: number | null
  readonly median: number | null
  readonly p75: number | null
  readonly p90: number | null
  readonly mean: number | null
}

export interface RegimeAnalogueMatch {
  readonly ts: string
  readonly regimeLabel: string | null
  readonly quadrant: string | null
  readonly score: number
  readonly distance: number
  readonly similarity: number
  readonly informativeness: number
  readonly relevance: number
  readonly cosine: number
  readonly z: readonly number[]
  readonly pillarDiffs: readonly number[]
  readonly fwd5: Readonly<Record<string, number | null>>
  readonly fwd20: Readonly<Record<string, number | null>>
  readonly fwd60: Readonly<Record<string, number | null>>
}

export interface AssetForwardSummary {
  readonly fwd5: ForwardHorizonStats
  readonly fwd20: ForwardHorizonStats
  readonly fwd60: ForwardHorizonStats
  readonly fan: readonly ForwardFanPoint[]
}

export interface RegimeAnalogueResult {
  readonly metric: RegimeAnalogueMetric
  readonly topK: number
  readonly minGapDays: number
  readonly archiveCount: number
  readonly targetVector: readonly number[]
  readonly targetInformativeness: number
  readonly analogues: readonly RegimeAnalogueMatch[]
  readonly forwardSummary: Readonly<Record<string, AssetForwardSummary>>
  readonly primaryAsset: string | null
  readonly primaryFan: readonly ForwardFanPoint[]
}

export interface CorrelationRegimeBreak {
  readonly assetA: string
  readonly assetB: string
  readonly corr20: number
  readonly corr60: number | null
  readonly corr252: number
  readonly delta: number
  readonly signFlip: boolean
}

export interface MacroFactorBetaCell {
  readonly beta: number | null
  readonly r2: number | null
  readonly n: number
}

export interface StockBondBetaResult {
  readonly beta60d: number | null
  readonly beta252d: number | null
  readonly realYieldBeta60d: number | null
  readonly breakevenCorr60d: number | null
  readonly regime: "INFLATION_SUPPLY" | "GROWTH_HEDGE" | "NEUTRAL"
  readonly summaryId: string
  readonly summaryEn: string
}

export interface GoldSafeHavenParadoxResult {
  readonly corrXauEs1_20d: number | null
  readonly corrXauEs1_60d: number | null
  readonly corrXauEs1_252d: number | null
  readonly paradoxActive: boolean
  readonly severity: "NORMAL" | "ELEVATED" | "PARADOX"
  readonly bsadfProxyXau: number | null
  readonly bsadfProxyEs1: number | null
  readonly bsadfXauStat?: number | null
  readonly bsadfXauCv95?: number | null
  readonly bsadfXauExplosive?: boolean
  readonly bsadfEs1Stat?: number | null
  readonly bsadfEs1Cv95?: number | null
  readonly bsadfEs1Explosive?: boolean
  readonly bsadfSource?: "psy_2015" | "proxy"
  readonly noteId: string
  readonly noteEn: string
}

export interface AbsorptionRatioResult {
  readonly current: number | null
  readonly mean15d: number | null
  readonly mean252d: number | null
  readonly std252d: number | null
  readonly deltaArZ: number | null
  readonly deltaAr60d: number | null
  readonly fragilityAlert: boolean
  readonly topK: number
  readonly nAssets: number
  readonly history: readonly { readonly ts: string; readonly value: number }[]
}

export interface TurbulenceResult {
  readonly current: number | null
  readonly normalizedDt: number | null
  readonly magnitudeSurprise: number | null
  readonly correlationSurprise: number | null
  readonly percentile: number | null
  readonly regimeShiftAlert: boolean
  readonly history: readonly {
    readonly ts: string
    readonly dt: number
    readonly corrSurprise: number
  }[]
}

export interface DieboldYilmazSpilloverResult {
  readonly hubs: readonly string[]
  readonly horizon: number
  readonly windowDays: number
  readonly tci: number | null
  readonly from: Readonly<Record<string, number>>
  readonly to: Readonly<Record<string, number>>
  readonly net: Readonly<Record<string, number>>
  readonly matrix: readonly (readonly number[])[]
  readonly topTransmitter: { readonly hub: string; readonly net: number } | null
  readonly topReceiver: { readonly hub: string; readonly net: number } | null
}

export interface CrossAssetQuantResult {
  readonly asOf: string | null
  readonly assets: readonly string[]
  readonly correlations: {
    readonly w20: readonly (readonly (number | null)[])[]
    readonly w60: readonly (readonly (number | null)[])[]
    readonly w252: readonly (readonly (number | null)[])[]
    readonly delta20vs252: readonly (readonly (number | null)[])[]
    readonly regimeBreaks: readonly CorrelationRegimeBreak[]
  }
  readonly macroBetas: {
    readonly factors: readonly string[]
    readonly windowDays: number
    readonly cells: readonly (readonly MacroFactorBetaCell[])[]
    readonly matrix: readonly (readonly (number | null)[])[]
  }
  readonly stockBondBeta: StockBondBetaResult
  readonly goldSafeHavenParadox: GoldSafeHavenParadoxResult
  readonly systemicRisk: {
    readonly absorptionRatio: AbsorptionRatioResult
    readonly turbulence: TurbulenceResult
  }
  readonly spillover: DieboldYilmazSpilloverResult
}

export interface PortfolioPositionInput {
  readonly symbol: string
  readonly weight: number
}

export interface PortfolioShockScenario {
  readonly id: string
  readonly label: string
  readonly shockDesc: string
  readonly portfolioPnlPct: number
  readonly assetContributions: Readonly<Record<string, number>>
}

export interface PortfolioEpisodeReplay {
  readonly id: string
  readonly label: string
  readonly startDate: string
  readonly endDate: string
  readonly source: "historical" | "proxy"
  readonly portfolioReturnPct: number
  readonly maxDrawdownPct: number
  readonly assetReturns: Readonly<Record<string, number>>
}

export interface PortfolioStressResult {
  readonly positions: readonly { readonly symbol: string; readonly weight: number }[]
  readonly grossExposure: number
  readonly netExposure: number
  readonly observationDays: number
  readonly annualizedVolPct: number | null
  readonly historicalVar95Pct: number | null
  readonly historicalVar99Pct: number | null
  readonly historicalEs95Pct: number | null
  readonly historicalEs99Pct: number | null
  readonly parametricVar95Pct: number | null
  readonly parametricVar99Pct: number | null
  readonly parametricEs95Pct: number | null
  readonly parametricEs99Pct: number | null
  readonly netMacroBetas: Readonly<Record<string, number>>
  readonly parametricShocks: readonly PortfolioShockScenario[]
  readonly historicalEpisodes: readonly PortfolioEpisodeReplay[]
}

export interface FormulaDslResult {
  readonly expression: string
  readonly referencedSeries: readonly string[]
  readonly points: readonly SeriesPoint[]
  readonly latest: { readonly ts: string; readonly value: number } | null
  readonly stats: {
    readonly count: number
    readonly min: number | null
    readonly max: number | null
    readonly mean: number | null
    readonly std: number | null
    readonly latestZ: number | null
  }
}

export interface RollingCorrPoint {
  readonly ts: string
  readonly value: number
}

export interface BestLagResult {
  readonly bestLag: number
  readonly bestCorr: number | null
  readonly lags: readonly { readonly lag: number; readonly corr: number | null; readonly n: number }[]
}

export type SeriesChangeMode = "pct" | "diff"

export interface LeadLagOptions {
  readonly maxLag?: number
  readonly rollWindowShort?: number
  readonly rollWindowLong?: number
  readonly modeA?: SeriesChangeMode
  readonly modeB?: SeriesChangeMode
  readonly seriesIdA?: string
  readonly seriesIdB?: string
}

export interface LeadLagPoint {
  readonly k: number
  readonly corr: number | null
  readonly n: number
}

export interface LeadLagBest {
  readonly k: number
  readonly corr: number | null
  readonly n: number
  readonly leader: "A" | "B" | "SYNC"
}

export interface LeadLagCrossCorrelationResult {
  readonly maxLag: number
  readonly modeA: SeriesChangeMode
  readonly modeB: SeriesChangeMode
  readonly alignedObs: number
  readonly syncCorr: number | null
  readonly bestLag: LeadLagBest
  readonly lags: readonly LeadLagPoint[]
  readonly rolling60: readonly SeriesPoint[]
  readonly rolling252: readonly SeriesPoint[]
}

function roundTo(v: number, digits = 4): number {
  const f = 10 ** digits
  return Math.round(v * f) / f
}

function meanOf(xs: readonly number[]): number {
  if (xs.length === 0) return 0
  let s = 0
  for (let i = 0; i < xs.length; i += 1) s += xs[i]!
  return s / xs.length
}

function stdOf(xs: readonly number[], sample = true): number {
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

function quantileSorted(sorted: readonly number[], q: number): number | null {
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

function pearsonCorr(a: readonly number[], b: readonly number[]): number | null {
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

function olsBeta(y: readonly number[], x: readonly number[]): MacroFactorBetaCell {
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

function invertRegularizedCovariance(cov: readonly (readonly number[])[]): number[][] {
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

function quadForm(diff: readonly number[], inv: readonly (readonly number[])[]): number {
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

function daysBetweenIso(a: string, b: string): number {
  const ta = Date.parse(`${a.slice(0, 10)}T00:00:00Z`)
  const tb = Date.parse(`${b.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 999999
  return Math.abs(ta - tb) / 86_400_000
}

function computeForwardStats(values: readonly number[]): ForwardHorizonStats {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b)
  const n = clean.length
  if (n === 0) {
    return {
      n: 0,
      median: null,
      iqr: null,
      hitRate: null,
      cvar5: null,
      mean: null,
      p10: null,
      p25: null,
      p75: null,
      p90: null
    }
  }
  const p10 = quantileSorted(clean, 0.1)!
  const p25 = quantileSorted(clean, 0.25)!
  const median = quantileSorted(clean, 0.5)!
  const p75 = quantileSorted(clean, 0.75)!
  const p90 = quantileSorted(clean, 0.9)!
  const iqr = p75 - p25
  const mean = meanOf(clean)
  const positive = clean.filter((v) => v > 0).length
  const hitRate = (positive / n) * 100
  const tailCount = Math.max(1, Math.ceil(n * 0.05))
  const cvar5 = meanOf(clean.slice(0, tailCount))
  return {
    n,
    median: roundTo(median, 3),
    iqr: roundTo(iqr, 3),
    hitRate: roundTo(hitRate, 2),
    cvar5: roundTo(cvar5, 3),
    mean: roundTo(mean, 3),
    p10: roundTo(p10, 3),
    p25: roundTo(p25, 3),
    p75: roundTo(p75, 3),
    p90: roundTo(p90, 3)
  }
}

export function computeRegimeAnalogues(
  archive: readonly PitArchivePoint[],
  targetVector: readonly number[],
  options: RegimeAnalogueOptions = {}
): RegimeAnalogueResult {
  const topK = Math.max(1, Math.min(50, Math.floor(options.topK ?? 10)))
  const minGapDays = Math.max(0, Math.floor(options.minGapDays ?? 60))
  const metric: RegimeAnalogueMetric = options.metric ?? "rbp"
  const dim = targetVector.length

  if (archive.length === 0 || dim === 0) {
    return {
      metric,
      topK,
      minGapDays,
      archiveCount: archive.length,
      targetVector: [...targetVector],
      targetInformativeness: 0,
      analogues: [],
      forwardSummary: {},
      primaryAsset: options.assets?.[0] ?? null,
      primaryFan: []
    }
  }

  const colSums = new Array<number>(dim).fill(0)
  const colCounts = new Array<number>(dim).fill(0)
  for (const row of archive) {
    for (let j = 0; j < dim; j += 1) {
      const v = row.z[j]
      if (typeof v === "number" && Number.isFinite(v)) {
        colSums[j] = colSums[j]! + v
        colCounts[j] = colCounts[j]! + 1
      }
    }
  }
  const means = colSums.map((s, j) => (colCounts[j]! > 0 ? s / colCounts[j]! : 0))

  const cleanVectors: number[][] = archive.map((row) =>
    Array.from({ length: dim }, (_, j) => {
      const v = row.z[j]
      return typeof v === "number" && Number.isFinite(v) ? v : means[j]!
    })
  )

  const cov: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0))
  const denom = Math.max(1, cleanVectors.length - 1)
  for (let i = 0; i < cleanVectors.length; i += 1) {
    const vec = cleanVectors[i]!
    for (let r = 0; r < dim; r += 1) {
      const dr = vec[r]! - means[r]!
      for (let c = r; c < dim; c += 1) {
        cov[r]![c] = cov[r]![c]! + dr * (vec[c]! - means[c]!)
      }
    }
  }
  for (let r = 0; r < dim; r += 1) {
    for (let c = r; c < dim; c += 1) {
      const val = cov[r]![c]! / denom
      cov[r]![c] = val
      cov[c]![r] = val
    }
  }
  const invCov = invertRegularizedCovariance(cov)

  const cleanTarget = targetVector.map((v, j) => (Number.isFinite(v) ? v : means[j]!))
  const targetDiffMean = cleanTarget.map((v, j) => v - means[j]!)
  const targetInfo = quadForm(targetDiffMean, invCov)
  let targetNormSq = 0
  for (let j = 0; j < dim; j += 1) targetNormSq += cleanTarget[j]! * cleanTarget[j]!
  const targetNorm = Math.sqrt(targetNormSq)

  const scored = archive.map((row, idx) => {
    const vec = cleanVectors[idx]!
    const diff = vec.map((v, j) => v - cleanTarget[j]!)
    const diffMean = vec.map((v, j) => v - means[j]!)
    const mahaSq = quadForm(diff, invCov)
    const distance = Math.sqrt(mahaSq)
    const similarity = -0.5 * mahaSq
    const informativeness = quadForm(diffMean, invCov)
    const relevance = similarity + 0.5 * (informativeness + targetInfo)

    let dot = 0
    let normSq = 0
    for (let j = 0; j < dim; j += 1) {
      dot += vec[j]! * cleanTarget[j]!
      normSq += vec[j]! * vec[j]!
    }
    const denomNorm = Math.sqrt(normSq) * targetNorm
    const cosine = denomNorm > 1e-12 ? Math.max(-1, Math.min(1, dot / denomNorm)) : 0

    const rankScore =
      metric === "rbp" ? relevance : metric === "cosine" ? cosine : -distance

    return {
      row,
      vec,
      pillarDiffs: vec.map((v, j) => roundTo(cleanTarget[j]! - v, 3)),
      distance,
      similarity,
      informativeness,
      relevance,
      cosine,
      rankScore
    }
  })

  scored.sort((a, b) => b.rankScore - a.rankScore)

  const selected: RegimeAnalogueMatch[] = []
  for (const cand of scored) {
    if (selected.length >= topK) break
    const tooClose = selected.some((s) => daysBetweenIso(s.ts, cand.row.ts) < minGapDays)
    if (tooClose) continue
    selected.push({
      ts: cand.row.ts,
      regimeLabel: cand.row.regimeLabel ?? null,
      quadrant: cand.row.quadrant ?? null,
      score: roundTo(cand.rankScore, 4),
      distance: roundTo(cand.distance, 4),
      similarity: roundTo(cand.similarity, 4),
      informativeness: roundTo(cand.informativeness, 4),
      relevance: roundTo(cand.relevance, 4),
      cosine: roundTo(cand.cosine, 4),
      z: cand.vec.map((v) => roundTo(v, 3)),
      pillarDiffs: cand.pillarDiffs,
      fwd5: cand.row.fwd5 ?? {},
      fwd20: cand.row.fwd20 ?? {},
      fwd60: cand.row.fwd60 ?? {}
    })
  }

  const assetSet = new Set<string>(options.assets ?? [])
  if (assetSet.size === 0) {
    for (const m of selected) {
      for (const k of Object.keys(m.fwd5)) assetSet.add(k)
      for (const k of Object.keys(m.fwd20)) assetSet.add(k)
      for (const k of Object.keys(m.fwd60)) assetSet.add(k)
    }
  }
  const assets = Array.from(assetSet)
  const forwardSummary: Record<string, AssetForwardSummary> = {}

  for (const sym of assets) {
    const v5: number[] = []
    const v20: number[] = []
    const v60: number[] = []
    for (const m of selected) {
      const a5 = m.fwd5[sym]
      const a20 = m.fwd20[sym]
      const a60 = m.fwd60[sym]
      if (typeof a5 === "number" && Number.isFinite(a5)) v5.push(a5)
      if (typeof a20 === "number" && Number.isFinite(a20)) v20.push(a20)
      if (typeof a60 === "number" && Number.isFinite(a60)) v60.push(a60)
    }
    const fwd5 = computeForwardStats(v5)
    const fwd20 = computeForwardStats(v20)
    const fwd60 = computeForwardStats(v60)
    const fan: ForwardFanPoint[] = [
      { horizonDays: 0, p10: 0, p25: 0, median: 0, p75: 0, p90: 0, mean: 0 },
      {
        horizonDays: 5,
        p10: fwd5.p10,
        p25: fwd5.p25,
        median: fwd5.median,
        p75: fwd5.p75,
        p90: fwd5.p90,
        mean: fwd5.mean
      },
      {
        horizonDays: 20,
        p10: fwd20.p10,
        p25: fwd20.p25,
        median: fwd20.median,
        p75: fwd20.p75,
        p90: fwd20.p90,
        mean: fwd20.mean
      },
      {
        horizonDays: 60,
        p10: fwd60.p10,
        p25: fwd60.p25,
        median: fwd60.median,
        p75: fwd60.p75,
        p90: fwd60.p90,
        mean: fwd60.mean
      }
    ]
    forwardSummary[sym] = { fwd5, fwd20, fwd60, fan }
  }

  const primaryAsset = options.assets?.[0] ?? assets[0] ?? null
  const primaryFan = primaryAsset ? (forwardSummary[primaryAsset]?.fan ?? []) : []

  return {
    metric,
    topK,
    minGapDays,
    archiveCount: archive.length,
    targetVector: cleanTarget.map((v) => roundTo(v, 3)),
    targetInformativeness: roundTo(targetInfo, 4),
    analogues: selected,
    forwardSummary,
    primaryAsset,
    primaryFan
  }
}

function resolveSeries(seriesMap: SeriesMap, keys: readonly string[]): readonly SeriesPoint[] {
  for (const k of keys) {
    const pts = seriesMap[k]
    if (pts && pts.length > 0) return pts
  }
  return []
}

function toReturnMap(points: readonly SeriesPoint[], mode: "pct" | "diff"): Map<string, number> {
  const out = new Map<string, number>()
  const sorted = [...points].sort((a, b) => a[0].localeCompare(b[0]))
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

function buildNetLiqSeries(seriesMap: SeriesMap): readonly SeriesPoint[] {
  const walcl = seriesMap["FRED:WALCL"] ?? []
  const tga = seriesMap["FISCAL:TGA_DAILY"] ?? []
  const rrp = seriesMap["FRED:RRPONTSYD"] ?? []
  if (walcl.length === 0) return []
  if (tga.length === 0 || rrp.length === 0) return walcl
  const wSorted = [...walcl].sort((a, b) => a[0].localeCompare(b[0]))
  const tSorted = [...tga].sort((a, b) => a[0].localeCompare(b[0]))
  const rSorted = [...rrp].sort((a, b) => a[0].localeCompare(b[0]))
  const allDates = Array.from(
    new Set([
      ...wSorted.map((p) => p[0].slice(0, 10)),
      ...tSorted.map((p) => p[0].slice(0, 10)),
      ...rSorted.map((p) => p[0].slice(0, 10))
    ])
  ).sort()
  let wi = 0
  let ti = 0
  let ri = 0
  let lw: number | null = null
  let lt: number | null = null
  let lr: number | null = null
  const out: SeriesPoint[] = []
  for (const d of allDates) {
    while (wi < wSorted.length && wSorted[wi]![0].slice(0, 10) <= d) {
      lw = wSorted[wi]![1]
      wi += 1
    }
    while (ti < tSorted.length && tSorted[ti]![0].slice(0, 10) <= d) {
      lt = tSorted[ti]![1]
      ti += 1
    }
    while (ri < rSorted.length && rSorted[ri]![0].slice(0, 10) <= d) {
      lr = rSorted[ri]![1]
      ri += 1
    }
    if (lw !== null && lt !== null && lr !== null) {
      out.push([d, lw - lt - 1000 * lr] as const)
    }
  }
  return out
}

function alignTwoReturnMaps(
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

function computeBsadfProxy(points: readonly SeriesPoint[]): number | null {
  const sorted = [...points]
    .filter((p) => Number.isFinite(p[1]) && p[1] > 0)
    .sort((a, b) => a[0].localeCompare(b[0]))
  const tail = sorted.slice(-140)
  if (tail.length < 40) return null
  const logP = tail.map((p) => Math.log(p[1]))
  const r2 = logP.length
  const minWin = 30
  let supT = -Infinity

  for (let r1 = 0; r1 <= r2 - minWin; r1 += 2) {
    const sub = logP.slice(r1, r2)
    const m = sub.length - 1
    if (m < 20) continue
    let sx = 0
    let sy = 0
    for (let i = 0; i < m; i += 1) {
      const x = sub[i]!
      const y = sub[i + 1]! - sub[i]!
      sx += x
      sy += y
    }
    const mx = sx / m
    const my = sy / m
    let cov = 0
    let vx = 0
    for (let i = 0; i < m; i += 1) {
      const dx = sub[i]! - mx
      const dy = sub[i + 1]! - sub[i]! - my
      cov += dx * dy
      vx += dx * dx
    }
    if (vx <= 1e-18) continue
    const beta = cov / vx
    const alpha = my - beta * mx
    let sse = 0
    for (let i = 0; i < m; i += 1) {
      const resid = sub[i + 1]! - sub[i]! - (alpha + beta * sub[i]!)
      sse += resid * resid
    }
    const s2 = sse / Math.max(1, m - 2)
    const se = Math.sqrt(s2 / vx)
    if (se > 1e-12 && Number.isFinite(beta / se)) {
      const tStat = beta / se
      if (tStat > supT) supT = tStat
    }
  }

  return Number.isFinite(supT) ? roundTo(supT, 3) : null
}

function computeDieboldYilmaz(
  hubReturns: ReadonlyMap<string, ReadonlyMap<string, number>>,
  hubOrder: readonly string[],
  horizon = 10,
  windowDays = 200
): DieboldYilmazSpilloverResult {
  const activeHubs = hubOrder.filter((h) => (hubReturns.get(h)?.size ?? 0) >= 35)
  const n = activeHubs.length
  if (n < 2) {
    return {
      hubs: activeHubs,
      horizon,
      windowDays: 0,
      tci: null,
      from: {},
      to: {},
      net: {},
      matrix: [],
      topTransmitter: null,
      topReceiver: null
    }
  }

  const firstMap = hubReturns.get(activeHubs[0]!)!
  const commonDates: string[] = []
  for (const d of firstMap.keys()) {
    let ok = true
    for (let i = 1; i < n; i += 1) {
      if (!hubReturns.get(activeHubs[i]!)!.has(d)) {
        ok = false
        break
      }
    }
    if (ok) commonDates.push(d)
  }
  commonDates.sort()
  const dates = commonDates.length > windowDays ? commonDates.slice(-windowDays) : commonDates
  const T = dates.length
  if (T < 30) {
    return {
      hubs: activeHubs,
      horizon,
      windowDays: T,
      tci: null,
      from: {},
      to: {},
      net: {},
      matrix: [],
      topTransmitter: null,
      topReceiver: null
    }
  }

  const rawCols: number[][] = activeHubs.map((h) => {
    const mp = hubReturns.get(h)!
    return dates.map((d) => mp.get(d)!)
  })

  const stdCols: number[][] = rawCols.map((col) => {
    const m = meanOf(col)
    const s = stdOf(col, true)
    const denom = s > 1e-12 ? s : 1
    return col.map((v) => (v - m) / denom)
  })

  const mObs = T - 1
  const xtx: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  const xty: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let t = 0; t < mObs; t += 1) {
    for (let i = 0; i < n; i += 1) {
      const xi = stdCols[i]![t]!
      for (let j = 0; j < n; j += 1) {
        xtx[i]![j] = xtx[i]![j]! + xi * stdCols[j]![t]!
        xty[i]![j] = xty[i]![j]! + xi * stdCols[j]![t + 1]!
      }
    }
  }
  for (let i = 0; i < n; i += 1) xtx[i]![i] = xtx[i]![i]! + 1e-2
  const invXtx = invertRegularizedCovariance(xtx)

  const phi: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let target = 0; target < n; target += 1) {
    for (let lag = 0; lag < n; lag += 1) {
      let acc = 0
      for (let k = 0; k < n; k += 1) {
        acc += invXtx[lag]![k]! * xty[k]![target]!
      }
      phi[target]![lag] = acc
    }
  }

  let maxRowSum = 0
  for (let i = 0; i < n; i += 1) {
    let rs = 0
    for (let j = 0; j < n; j += 1) rs += Math.abs(phi[i]![j]!)
    if (rs > maxRowSum) maxRowSum = rs
  }
  if (maxRowSum >= 0.98) {
    const damp = 0.92 / maxRowSum
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) phi[i]![j] = phi[i]![j]! * damp
    }
  }

  const sigma: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  const dof = Math.max(1, mObs - n - 1)
  for (let t = 0; t < mObs; t += 1) {
    const resid = new Array<number>(n).fill(0)
    for (let i = 0; i < n; i += 1) {
      let pred = 0
      for (let j = 0; j < n; j += 1) pred += phi[i]![j]! * stdCols[j]![t]!
      resid[i] = stdCols[i]![t + 1]! - pred
    }
    for (let i = 0; i < n; i += 1) {
      for (let j = i; j < n; j += 1) {
        sigma[i]![j] = sigma[i]![j]! + resid[i]! * resid[j]!
      }
    }
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = i; j < n; j += 1) {
      const v = sigma[i]![j]! / dof
      sigma[i]![j] = v
      sigma[j]![i] = v
    }
    if (sigma[i]![i]! < 1e-6) sigma[i]![i] = 1e-6
  }

  const matMul = (a: readonly (readonly number[])[], b: readonly (readonly number[])[]): number[][] =>
    Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => {
        let s = 0
        for (let k = 0; k < n; k += 1) s += a[i]![k]! * b[k]![j]!
        return s
      })
    )

  const aList: number[][][] = [
    Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
    )
  ]
  for (let h = 1; h < horizon; h += 1) {
    aList.push(matMul(aList[h - 1]!, phi))
  }

  const rawTheta: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let i = 0; i < n; i += 1) {
    let denomVal = 0
    for (let h = 0; h < horizon; h += 1) {
      const ah = aList[h]!
      const rowI = ah[i]!
      let quad = 0
      for (let a = 0; a < n; a += 1) {
        let s = 0
        for (let b = 0; b < n; b += 1) s += sigma[a]![b]! * rowI[b]!
        quad += rowI[a]! * s
      }
      denomVal += quad
    }
    if (denomVal <= 1e-12) denomVal = 1
    for (let j = 0; j < n; j += 1) {
      let numVal = 0
      for (let h = 0; h < horizon; h += 1) {
        const rowI = aList[h]![i]!
        let dot = 0
        for (let k = 0; k < n; k += 1) dot += rowI[k]! * sigma[k]![j]!
        numVal += dot * dot
      }
      rawTheta[i]![j] = numVal / (sigma[j]![j]! * denomVal)
    }
  }

  const normMatrix: number[][] = rawTheta.map((row) => {
    const rs = row.reduce((acc, v) => acc + v, 0)
    const scale = rs > 1e-12 ? 100 / rs : 0
    return row.map((v) => roundTo(v * scale, 2))
  })

  const from: Record<string, number> = {}
  const to: Record<string, number> = {}
  const net: Record<string, number> = {}
  let sumFrom = 0

  for (let i = 0; i < n; i += 1) {
    let f = 0
    let tVal = 0
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue
      f += normMatrix[i]![j]!
      tVal += normMatrix[j]![i]!
    }
    const h = activeHubs[i]!
    from[h] = roundTo(f, 2)
    to[h] = roundTo(tVal, 2)
    net[h] = roundTo(tVal - f, 2)
    sumFrom += f
  }

  let topTransmitter: { readonly hub: string; readonly net: number } | null = null
  let topReceiver: { readonly hub: string; readonly net: number } | null = null
  for (const h of activeHubs) {
    const nv = net[h]!
    if (!topTransmitter || nv > topTransmitter.net) topTransmitter = { hub: h, net: nv }
    if (!topReceiver || nv < topReceiver.net) topReceiver = { hub: h, net: nv }
  }

  return {
    hubs: activeHubs,
    horizon,
    windowDays: T,
    tci: roundTo(sumFrom / n, 2),
    from,
    to,
    net,
    matrix: normMatrix,
    topTransmitter,
    topReceiver
  }
}

function buildFactorReturnMaps(seriesMap: SeriesMap): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>()
  out.set("DXY", toReturnMap(resolveSeries(seriesMap, ["PRICE:DXY", "FRED:DTWEXBGS"]), "pct"))
  out.set("DFII10", toReturnMap(resolveSeries(seriesMap, ["FRED:DFII10"]), "diff"))
  out.set("DGS2", toReturnMap(resolveSeries(seriesMap, ["FRED:DGS2"]), "diff"))
  out.set("T10YIE", toReturnMap(resolveSeries(seriesMap, ["FRED:T10YIE"]), "diff"))
  out.set("HY_OAS", toReturnMap(resolveSeries(seriesMap, ["FRED:BAMLH0A0HYM2"]), "diff"))
  out.set("CL1", toReturnMap(resolveSeries(seriesMap, ["PRICE:CL1", "FRED:DCOILWTICO"]), "pct"))
  out.set("VIX", toReturnMap(resolveSeries(seriesMap, ["FRED:VIXCLS"]), "diff"))
  out.set("NET_LIQ", toReturnMap(buildNetLiqSeries(seriesMap), "pct"))
  return out
}

export function computeCrossAssetQuant(seriesMap: SeriesMap): CrossAssetQuantResult {
  const assets = [...QUANT_CORE_ASSETS]
  const assetReturnMaps = new Map<string, Map<string, number>>()
  let latestAsOf: string | null = null

  for (const sym of assets) {
    const pts = resolveSeries(seriesMap, [`PRICE:${sym}`, sym])
    const rMap = toReturnMap(pts, "pct")
    assetReturnMaps.set(sym, rMap)
    for (const d of rMap.keys()) {
      if (!latestAsOf || d > latestAsOf) latestAsOf = d
    }
  }

  const nAssets = assets.length
  const w20: (number | null)[][] = Array.from({ length: nAssets }, () => new Array<number | null>(nAssets).fill(null))
  const w60: (number | null)[][] = Array.from({ length: nAssets }, () => new Array<number | null>(nAssets).fill(null))
  const w252: (number | null)[][] = Array.from({ length: nAssets }, () => new Array<number | null>(nAssets).fill(null))
  const delta20vs252: (number | null)[][] = Array.from({ length: nAssets }, () => new Array<number | null>(nAssets).fill(null))
  const regimeBreaks: CorrelationRegimeBreak[] = []

  for (let i = 0; i < nAssets; i += 1) {
    w20[i]![i] = 1
    w60[i]![i] = 1
    w252[i]![i] = 1
    delta20vs252[i]![i] = 0
    const mapI = assetReturnMaps.get(assets[i]!)!
    for (let j = i + 1; j < nAssets; j += 1) {
      const mapJ = assetReturnMaps.get(assets[j]!)!
      const aligned = alignTwoReturnMaps(mapI, mapJ)
      const c20 = aligned.xs.length >= 15 ? pearsonCorr(aligned.xs.slice(-20), aligned.ys.slice(-20)) : null
      const c60 = aligned.xs.length >= 30 ? pearsonCorr(aligned.xs.slice(-60), aligned.ys.slice(-60)) : null
      const c252 = aligned.xs.length >= 60 ? pearsonCorr(aligned.xs.slice(-252), aligned.ys.slice(-252)) : null
      const r20 = c20 !== null ? roundTo(c20, 4) : null
      const r60 = c60 !== null ? roundTo(c60, 4) : null
      const r252 = c252 !== null ? roundTo(c252, 4) : null
      w20[i]![j] = r20
      w20[j]![i] = r20
      w60[i]![j] = r60
      w60[j]![i] = r60
      w252[i]![j] = r252
      w252[j]![i] = r252
      if (r20 !== null && r252 !== null) {
        const d = roundTo(r20 - r252, 4)
        delta20vs252[i]![j] = d
        delta20vs252[j]![i] = d
        if (Math.abs(d) >= 0.4) {
          regimeBreaks.push({
            assetA: assets[i]!,
            assetB: assets[j]!,
            corr20: r20,
            corr60: r60,
            corr252: r252,
            delta: d,
            signFlip: (r20 > 0 && r252 < 0) || (r20 < 0 && r252 > 0)
          })
        }
      }
    }
  }
  regimeBreaks.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))

  const factors = [...QUANT_MACRO_FACTORS]
  const factorReturnMaps = buildFactorReturnMaps(seriesMap)
  const betaWindow = 60
  const betaCells: MacroFactorBetaCell[][] = []
  const betaMatrix: (number | null)[][] = []

  for (let i = 0; i < nAssets; i += 1) {
    const aMap = assetReturnMaps.get(assets[i]!)!
    const rowCells: MacroFactorBetaCell[] = []
    const rowNums: (number | null)[] = []
    for (let j = 0; j < factors.length; j += 1) {
      const fMap = factorReturnMaps.get(factors[j]!)!
      const aligned = alignTwoReturnMaps(aMap, fMap, betaWindow)
      const cell = olsBeta(aligned.xs, aligned.ys)
      rowCells.push(cell)
      rowNums.push(cell.beta)
    }
    betaCells.push(rowCells)
    betaMatrix.push(rowNums)
  }

  const es1Map = assetReturnMaps.get("ES1")!
  const dgs10Diff = toReturnMap(resolveSeries(seriesMap, ["FRED:DGS10"]), "diff")
  const dfii10Diff = factorReturnMaps.get("DFII10")!
  const t10yieDiff = factorReturnMaps.get("T10YIE")!
  const bondProxy10y = new Map<string, number>()
  for (const [ts, dy] of dgs10Diff.entries()) bondProxy10y.set(ts, -8.0 * dy)
  const tipsProxy10y = new Map<string, number>()
  for (const [ts, dy] of dfii10Diff.entries()) tipsProxy10y.set(ts, -8.0 * dy)

  const sb60 = alignTwoReturnMaps(bondProxy10y, es1Map, 60)
  const sb252 = alignTwoReturnMaps(bondProxy10y, es1Map, 252)
  const sbTips60 = alignTwoReturnMaps(tipsProxy10y, es1Map, 60)
  const beiEs60 = alignTwoReturnMaps(t10yieDiff, es1Map, 60)

  const beta60d = olsBeta(sb60.xs, sb60.ys).beta
  const beta252d = olsBeta(sb252.xs, sb252.ys).beta
  const realYieldBeta60d = olsBeta(sbTips60.xs, sbTips60.ys).beta
  const breakevenCorr60dRaw = beiEs60.xs.length >= 15 ? pearsonCorr(beiEs60.xs, beiEs60.ys) : null
  const breakevenCorr60d = breakevenCorr60dRaw !== null ? roundTo(breakevenCorr60dRaw, 4) : null

  const sbRegime: StockBondBetaResult["regime"] =
    beta60d !== null && beta60d > 0.05
      ? "INFLATION_SUPPLY"
      : beta60d !== null && beta60d < -0.05
        ? "GROWTH_HEDGE"
        : "NEUTRAL"

  const stockBondBeta: StockBondBetaResult = {
    beta60d,
    beta252d,
    realYieldBeta60d,
    breakevenCorr60d,
    regime: sbRegime,
    summaryId:
      sbRegime === "INFLATION_SUPPLY"
        ? "Obligasi bergerak searah saham (β > 0) — rezim inflasi/supply shock; obligasi kehilangan fungsi pelindung."
        : sbRegime === "GROWTH_HEDGE"
          ? "Obligasi bergerak berlawanan arah saham (β < 0) — rezim pertumbuhan/demand shock; obligasi berfungsi sebagai hedge."
          : "Korelasi saham-obligasi netral; sensitivitas durasi terhadap ekuitas sedang transisi.",
    summaryEn:
      sbRegime === "INFLATION_SUPPLY"
        ? "Bonds sell off alongside equities (β > 0) — inflation/supply regime where duration loses hedge efficacy."
        : sbRegime === "GROWTH_HEDGE"
          ? "Bonds rally when equities drop (β < 0) — demand/growth regime where duration acts as a portfolio hedge."
          : "Stock-bond beta is near neutral; cross-asset duration hedging regime is in transition."
  }

  const xauIdx = assets.indexOf("XAUUSD")
  const esIdx = assets.indexOf("ES1")
  const corrXauEs20 = xauIdx >= 0 && esIdx >= 0 ? w20[xauIdx]![esIdx]! : null
  const corrXauEs60 = xauIdx >= 0 && esIdx >= 0 ? w60[xauIdx]![esIdx]! : null
  const corrXauEs252 = xauIdx >= 0 && esIdx >= 0 ? w252[xauIdx]![esIdx]! : null
  const bsadfProxyXau = computeBsadfProxy(resolveSeries(seriesMap, ["PRICE:XAUUSD", "XAUUSD"]))
  const bsadfProxyEs1 = computeBsadfProxy(resolveSeries(seriesMap, ["PRICE:ES1", "ES1"]))
  const paradoxActive = corrXauEs60 !== null && corrXauEs60 > 0.3
  const paradoxSeverity: GoldSafeHavenParadoxResult["severity"] = paradoxActive
    ? "PARADOX"
    : corrXauEs60 !== null && corrXauEs60 > 0.15
      ? "ELEVATED"
      : "NORMAL"

  const goldSafeHavenParadox: GoldSafeHavenParadoxResult = {
    corrXauEs1_20d: corrXauEs20,
    corrXauEs1_60d: corrXauEs60,
    corrXauEs1_252d: corrXauEs252,
    paradoxActive,
    severity: paradoxSeverity,
    bsadfProxyXau,
    bsadfProxyEs1,
    noteId: paradoxActive
      ? "Paradoks Safe-Haven aktif: korelasi 60H Emas–S&P 500 di atas +0.30, risiko koreksi bersamaan meningkat."
      : paradoxSeverity === "ELEVATED"
        ? "Korelasi Emas–S&P 500 mulai meningkat (+0.15..+0.30); pantau crowding momentum."
        : "Emas mempertahankan profil diversifikasi normal terhadap ekuitas AS.",
    noteEn: paradoxActive
      ? "Safe-Haven Paradox active: 60D Gold–S&P 500 correlation exceeds +0.30, signaling co-movement drawdown risk."
      : paradoxSeverity === "ELEVATED"
        ? "Gold–S&P 500 correlation is elevated (+0.15..+0.30); monitor momentum crowding."
        : "Gold maintains normal diversification behavior relative to US equities."
  }

  const activeAssets = assets.filter((sym) => (assetReturnMaps.get(sym)?.size ?? 0) >= 60)
  const panelDates: string[] = []
  if (activeAssets.length >= 3) {
    const baseMap = assetReturnMaps.get(activeAssets[0]!)!
    for (const d of baseMap.keys()) {
      let ok = true
      for (let i = 1; i < activeAssets.length; i += 1) {
        if (!assetReturnMaps.get(activeAssets[i]!)!.has(d)) {
          ok = false
          break
        }
      }
      if (ok) panelDates.push(d)
    }
    panelDates.sort()
  }

  const panelRows: number[][] = panelDates.map((d) =>
    activeAssets.map((sym) => assetReturnMaps.get(sym)!.get(d)!)
  )
  const pDim = activeAssets.length
  const arTopK = Math.max(1, Math.ceil(0.2 * pDim))
  const arHistory: { readonly ts: string; readonly value: number }[] = []
  const arWin = 60

  if (pDim >= 3 && panelRows.length >= arWin) {
    const startIdx = Math.max(arWin - 1, panelRows.length - 280)
    for (let end = startIdx; end < panelRows.length; end += 1) {
      const slice = panelRows.slice(end - arWin + 1, end + 1)
      const colMeans = new Array<number>(pDim).fill(0)
      const colStds = new Array<number>(pDim).fill(0)
      for (let c = 0; c < pDim; c += 1) {
        let s = 0
        for (let r = 0; r < arWin; r += 1) s += slice[r]![c]!
        colMeans[c] = s / arWin
        let v = 0
        for (let r = 0; r < arWin; r += 1) {
          const d = slice[r]![c]! - colMeans[c]!
          v += d * d
        }
        colStds[c] = Math.sqrt(v / Math.max(1, arWin - 1))
      }
      const corrMat: number[][] = Array.from({ length: pDim }, () => new Array<number>(pDim).fill(0))
      for (let i = 0; i < pDim; i += 1) {
        corrMat[i]![i] = 1
        for (let j = i + 1; j < pDim; j += 1) {
          const denom = colStds[i]! * colStds[j]! * (arWin - 1)
          let cov = 0
          for (let r = 0; r < arWin; r += 1) {
            cov += (slice[r]![i]! - colMeans[i]!) * (slice[r]![j]! - colMeans[j]!)
          }
          const cVal = denom > 1e-12 ? Math.max(-1, Math.min(1, cov / denom)) : 0
          corrMat[i]![j] = cVal
          corrMat[j]![i] = cVal
        }
      }
      const eig = symmetricEigenvalues(corrMat)
      const sumAll = eig.reduce((a, b) => a + Math.max(0, b), 0)
      const sumTop = eig.slice(0, arTopK).reduce((a, b) => a + Math.max(0, b), 0)
      if (sumAll > 1e-12) {
        arHistory.push({ ts: panelDates[end]!, value: roundTo(sumTop / sumAll, 4) })
      }
    }
  }

  const arValues = arHistory.map((h) => h.value)
  const arCurrent = arValues.length > 0 ? arValues[arValues.length - 1]! : null
  const arMean15 = arValues.length >= 15 ? roundTo(meanOf(arValues.slice(-15)), 4) : arCurrent
  const arBase = arValues.slice(-252)
  const arMean252 = arBase.length >= 20 ? roundTo(meanOf(arBase), 4) : null
  const arStd252 = arBase.length >= 20 ? roundTo(stdOf(arBase, true), 4) : null
  const deltaArZ =
    arMean15 !== null && arMean252 !== null && arStd252 !== null && arStd252 > 1e-6
      ? roundTo((arMean15 - arMean252) / arStd252, 3)
      : null
  const deltaAr60d =
    arCurrent !== null && arValues.length >= 61
      ? roundTo(arCurrent - arValues[arValues.length - 61]!, 4)
      : null

  const absorptionRatio: AbsorptionRatioResult = {
    current: arCurrent,
    mean15d: arMean15,
    mean252d: arMean252,
    std252d: arStd252,
    deltaArZ,
    deltaAr60d,
    fragilityAlert: deltaArZ !== null && deltaArZ > 1.0,
    topK: arTopK,
    nAssets: pDim,
    history: arHistory.slice(-120)
  }

  const turbHistory: { readonly ts: string; readonly dt: number; readonly corrSurprise: number }[] = []
  let latestTurb: number | null = null
  let latestDt: number | null = null
  let latestMag: number | null = null
  let latestCorrSurp: number | null = null

  if (pDim >= 3 && panelRows.length >= 50) {
    const baseWindow = Math.min(252, panelRows.length - 1)
    const histSlice = panelRows.slice(-Math.min(panelRows.length, baseWindow + 120))
    const histDates = panelDates.slice(-histSlice.length)
    const refRows = histSlice.slice(0, Math.min(baseWindow, histSlice.length - 1))
    const mu = new Array<number>(pDim).fill(0)
    for (let c = 0; c < pDim; c += 1) {
      let s = 0
      for (let r = 0; r < refRows.length; r += 1) s += refRows[r]![c]!
      mu[c] = s / refRows.length
    }
    const covMat: number[][] = Array.from({ length: pDim }, () => new Array<number>(pDim).fill(0))
    const denom = Math.max(1, refRows.length - 1)
    for (let r = 0; r < refRows.length; r += 1) {
      for (let i = 0; i < pDim; i += 1) {
        const di = refRows[r]![i]! - mu[i]!
        for (let j = i; j < pDim; j += 1) {
          covMat[i]![j] = covMat[i]![j]! + di * (refRows[r]![j]! - mu[j]!)
        }
      }
    }
    for (let i = 0; i < pDim; i += 1) {
      for (let j = i; j < pDim; j += 1) {
        const v = covMat[i]![j]! / denom
        covMat[i]![j] = v
        covMat[j]![i] = v
      }
    }
    const invSigma = invertRegularizedCovariance(covMat)
    const diagVar = Array.from({ length: pDim }, (_, i) => Math.max(1e-6, covMat[i]![i]!))

    for (let r = 0; r < histSlice.length; r += 1) {
      const diff = histSlice[r]!.map((v, i) => v - mu[i]!)
      const tVal = quadForm(diff, invSigma)
      const dt = tVal / pDim
      let mag = 0
      for (let i = 0; i < pDim; i += 1) mag += (diff[i]! * diff[i]!) / diagVar[i]!
      const cSurp = mag > 1e-12 ? tVal / mag : 1
      turbHistory.push({
        ts: histDates[r]!,
        dt: roundTo(dt, 4),
        corrSurprise: roundTo(cSurp, 4)
      })
      if (r === histSlice.length - 1) {
        latestTurb = roundTo(tVal, 4)
        latestDt = roundTo(dt, 4)
        latestMag = roundTo(mag, 4)
        latestCorrSurp = roundTo(cSurp, 4)
      }
    }
  }

  let turbPct: number | null = null
  if (latestDt !== null && turbHistory.length > 1) {
    const below = turbHistory.filter((h) => h.dt <= latestDt!).length
    turbPct = roundTo((below / turbHistory.length) * 100, 1)
  }

  const turbulence: TurbulenceResult = {
    current: latestTurb,
    normalizedDt: latestDt,
    magnitudeSurprise: latestMag,
    correlationSurprise: latestCorrSurp,
    percentile: turbPct,
    regimeShiftAlert:
      (latestCorrSurp !== null && latestCorrSurp > 1.25) ||
      (turbPct !== null && turbPct >= 90),
    history: turbHistory.slice(-120)
  }

  const hubReturns = new Map<string, ReadonlyMap<string, number>>()
  hubReturns.set("ES1", assetReturnMaps.get("ES1")!)
  hubReturns.set("DFII10", factorReturnMaps.get("DFII10")!)
  hubReturns.set("DXY", factorReturnMaps.get("DXY")!)
  hubReturns.set("XAUUSD", assetReturnMaps.get("XAUUSD")!)
  hubReturns.set("CL1", assetReturnMaps.get("CL1")!)
  hubReturns.set("HY_OAS", factorReturnMaps.get("HY_OAS")!)
  hubReturns.set("BTCUSD", assetReturnMaps.get("BTCUSD")!)
  hubReturns.set("VIX", factorReturnMaps.get("VIX")!)

  const spillover = computeDieboldYilmaz(hubReturns, QUANT_SPILLOVER_HUBS, 10, 200)

  return {
    asOf: latestAsOf,
    assets,
    correlations: {
      w20,
      w60,
      w252,
      delta20vs252,
      regimeBreaks
    },
    macroBetas: {
      factors,
      windowDays: betaWindow,
      cells: betaCells,
      matrix: betaMatrix
    },
    stockBondBeta,
    goldSafeHavenParadox,
    systemicRisk: {
      absorptionRatio,
      turbulence
    },
    spillover
  }
}

const EPISODE_SPECS: readonly {
  readonly id: string
  readonly label: string
  readonly startDate: string
  readonly endDate: string
  readonly proxyReturns: Readonly<Record<string, number>>
}[] = [
  {
    id: "2022_qt",
    label: "2022 QT Rate Shock",
    startDate: "2022-01-03",
    endDate: "2022-10-21",
    proxyReturns: {
      ES1: -22.8,
      NQ1: -32.4,
      YM1: -15.6,
      XAUUSD: -9.5,
      XAGUSD: -17.2,
      HG1: -22.5,
      CL1: 11.4,
      BZ1: 18.2,
      DXY: 16.5,
      EURUSD: -13.1,
      GBPUSD: -16.8,
      USDJPY: 28.4,
      BTCUSD: -58.5,
      ETHUSD: -65.2
    }
  },
  {
    id: "2020_dash_for_cash",
    label: "2020 Dash-for-Cash",
    startDate: "2020-02-19",
    endDate: "2020-03-23",
    proxyReturns: {
      ES1: -33.9,
      NQ1: -28.0,
      YM1: -36.5,
      XAUUSD: -3.2,
      XAGUSD: -28.4,
      HG1: -19.8,
      CL1: -56.4,
      BZ1: -53.2,
      DXY: 3.1,
      EURUSD: -0.9,
      GBPUSD: -10.8,
      USDJPY: 0.4,
      BTCUSD: -38.5,
      ETHUSD: -51.0
    }
  },
  {
    id: "2023_svb",
    label: "2023 SVB Banking Stress",
    startDate: "2023-03-08",
    endDate: "2023-03-24",
    proxyReturns: {
      ES1: -0.6,
      NQ1: 4.5,
      YM1: -1.8,
      XAUUSD: 9.2,
      XAGUSD: 15.8,
      HG1: 0.5,
      CL1: -9.8,
      BZ1: -9.4,
      DXY: -2.4,
      EURUSD: 2.1,
      GBPUSD: 3.2,
      USDJPY: -4.8,
      BTCUSD: 26.5,
      ETHUSD: 14.8
    }
  },
  {
    id: "2024_yen_carry",
    label: "2024 Yen Carry Unwind",
    startDate: "2024-07-16",
    endDate: "2024-08-05",
    proxyReturns: {
      ES1: -8.4,
      NQ1: -12.8,
      YM1: -5.4,
      XAUUSD: -1.5,
      XAGUSD: -12.1,
      HG1: -10.8,
      CL1: -9.6,
      BZ1: -8.9,
      DXY: -1.4,
      EURUSD: 0.5,
      GBPUSD: -1.5,
      USDJPY: -9.0,
      BTCUSD: -16.8,
      ETHUSD: -28.5
    }
  }
]

export function computePortfolioStress(
  weightsInput: Readonly<Record<string, number>> | readonly PortfolioPositionInput[],
  seriesMap: SeriesMap,
  macroBetasInput?: Readonly<Record<string, Readonly<Record<string, number | null>>>>
): PortfolioStressResult {
  const posList: { readonly symbol: string; readonly weight: number }[] = Array.isArray(weightsInput)
    ? weightsInput
        .map((p) => ({
          symbol: String(p.symbol).trim().toUpperCase(),
          weight: Number(p.weight)
        }))
        .filter((p) => p.symbol.length > 0 && Number.isFinite(p.weight) && Math.abs(p.weight) > 1e-9)
    : Object.entries(weightsInput)
        .map(([symbol, weight]) => ({
          symbol: symbol.trim().toUpperCase(),
          weight: Number(weight)
        }))
        .filter((p) => p.symbol.length > 0 && Number.isFinite(p.weight) && Math.abs(p.weight) > 1e-9)

  const grossExposure = roundTo(
    posList.reduce((acc, p) => acc + Math.abs(p.weight), 0),
    4
  )
  const netExposure = roundTo(
    posList.reduce((acc, p) => acc + p.weight, 0),
    4
  )

  const assetRetMaps = new Map<string, Map<string, number>>()
  const assetPriceMaps = new Map<string, readonly SeriesPoint[]>()
  for (const p of posList) {
    const pts = resolveSeries(seriesMap, [`PRICE:${p.symbol}`, p.symbol])
    assetPriceMaps.set(p.symbol, pts)
    assetRetMaps.set(p.symbol, toReturnMap(pts, "pct"))
  }

  const allDates = new Set<string>()
  for (const rMap of assetRetMaps.values()) {
    for (const d of rMap.keys()) allDates.add(d)
  }
  const sortedDates = Array.from(allDates).sort()

  const portReturns: number[] = []
  for (const d of sortedDates) {
    let dayRet = 0
    let matchedWeight = 0
    for (const p of posList) {
      const r = assetRetMaps.get(p.symbol)?.get(d)
      if (r !== undefined) {
        dayRet += p.weight * r
        matchedWeight += Math.abs(p.weight)
      }
    }
    if (matchedWeight >= grossExposure * 0.5 && grossExposure > 0) {
      portReturns.push(dayRet)
    }
  }

  const recentPort = portReturns.slice(-252)
  const dailyStd = recentPort.length >= 10 ? stdOf(recentPort, true) : null
  const dailyMean = recentPort.length >= 10 ? meanOf(recentPort) : null
  const annualizedVolPct = dailyStd !== null ? roundTo(dailyStd * Math.sqrt(252), 2) : null

  const sortedRet = [...recentPort].sort((a, b) => a - b)
  const q05 = quantileSorted(sortedRet, 0.05)
  const q01 = quantileSorted(sortedRet, 0.01)
  const historicalVar95Pct = q05 !== null ? roundTo(-q05, 3) : null
  const historicalVar99Pct = q01 !== null ? roundTo(-q01, 3) : null

  const tail95 = sortedRet.slice(0, Math.max(1, Math.ceil(sortedRet.length * 0.05)))
  const tail99 = sortedRet.slice(0, Math.max(1, Math.ceil(sortedRet.length * 0.01)))
  const historicalEs95Pct = sortedRet.length >= 10 ? roundTo(-meanOf(tail95), 3) : null
  const historicalEs99Pct = sortedRet.length >= 10 ? roundTo(-meanOf(tail99), 3) : null

  const z95 = 1.6448536
  const z99 = 2.3263479
  const esFactor95 = 2.0627128
  const esFactor99 = 2.6652142
  const parametricVar95Pct =
    dailyStd !== null && dailyMean !== null ? roundTo(Math.max(0, -(dailyMean - z95 * dailyStd)), 3) : null
  const parametricVar99Pct =
    dailyStd !== null && dailyMean !== null ? roundTo(Math.max(0, -(dailyMean - z99 * dailyStd)), 3) : null
  const parametricEs95Pct =
    dailyStd !== null && dailyMean !== null ? roundTo(Math.max(0, -(dailyMean - esFactor95 * dailyStd)), 3) : null
  const parametricEs99Pct =
    dailyStd !== null && dailyMean !== null ? roundTo(Math.max(0, -(dailyMean - esFactor99 * dailyStd)), 3) : null

  const factorMaps = buildFactorReturnMaps(seriesMap)
  const perAssetFactorBeta: Record<string, Record<string, number>> = {}
  const netMacroBetas: Record<string, number> = {}
  for (const f of QUANT_MACRO_FACTORS) netMacroBetas[f] = 0

  for (const p of posList) {
    perAssetFactorBeta[p.symbol] = {}
    const aMap = assetRetMaps.get(p.symbol)!
    for (const f of QUANT_MACRO_FACTORS) {
      const provided = macroBetasInput?.[p.symbol]?.[f]
      let betaVal = typeof provided === "number" && Number.isFinite(provided) ? provided : null
      if (betaVal === null) {
        const fMap = factorMaps.get(f)!
        const aligned = alignTwoReturnMaps(aMap, fMap, 120)
        betaVal = olsBeta(aligned.xs, aligned.ys).beta ?? 0
      }
      perAssetFactorBeta[p.symbol]![f] = betaVal
      netMacroBetas[f] = roundTo(netMacroBetas[f]! + p.weight * betaVal, 4)
    }
  }

  const vixSeries = resolveSeries(seriesMap, ["FRED:VIXCLS"])
  const currentVix = vixSeries.length > 0 ? vixSeries[vixSeries.length - 1]![1] : 20
  const vixShockDelta = Math.max(2, 35 - currentVix)

  const shockDefs: readonly {
    readonly id: string
    readonly label: string
    readonly shockDesc: string
    readonly factor: QuantMacroFactor
    readonly delta: number
  }[] = [
    {
      id: "ebp_plus_50bp",
      label: "EBP +50bp",
      shockDesc: "Credit Excess Bond Premium / HY OAS widens +50bp",
      factor: "HY_OAS",
      delta: 0.5
    },
    {
      id: "dfii10_plus_50bp",
      label: "DFII10 +50bp",
      shockDesc: "10Y US Real Yield (TIPS) jumps +50bp",
      factor: "DFII10",
      delta: 0.5
    },
    {
      id: "vix_to_35",
      label: "VIX -> 35",
      shockDesc: `Equity implied volatility spikes to 35 (+${roundTo(vixShockDelta, 1)} pts)`,
      factor: "VIX",
      delta: vixShockDelta
    },
    {
      id: "dxy_plus_3pct",
      label: "DXY +3%",
      shockDesc: "US Dollar Index rallies +3.0%",
      factor: "DXY",
      delta: 3.0
    }
  ]

  const parametricShocks: PortfolioShockScenario[] = shockDefs.map((s) => {
    const contribs: Record<string, number> = {}
    let total = 0
    for (const p of posList) {
      const beta = perAssetFactorBeta[p.symbol]?.[s.factor] ?? 0
      const pnl = roundTo(p.weight * beta * s.delta, 3)
      contribs[p.symbol] = pnl
      total += pnl
    }
    return {
      id: s.id,
      label: s.label,
      shockDesc: s.shockDesc,
      portfolioPnlPct: roundTo(total, 3),
      assetContributions: contribs
    }
  })

  const historicalEpisodes: PortfolioEpisodeReplay[] = EPISODE_SPECS.map((ep) => {
    const assetReturns: Record<string, number> = {}
    let usedHistoricalCount = 0
    const epDailyDates = new Set<string>()
    const epDailyRets = new Map<string, Map<string, number>>()

    for (const p of posList) {
      const pts = (assetPriceMaps.get(p.symbol) ?? [])
        .filter((pt) => {
          const d = pt[0].slice(0, 10)
          return d >= ep.startDate && d <= ep.endDate
        })
        .sort((a, b) => a[0].localeCompare(b[0]))

      if (pts.length >= 4 && Math.abs(pts[0]![1]) > 1e-12) {
        usedHistoricalCount += 1
        const retPct = ((pts[pts.length - 1]![1] - pts[0]![1]) / Math.abs(pts[0]![1])) * 100
        assetReturns[p.symbol] = roundTo(retPct, 2)
        const rMap = toReturnMap(pts, "pct")
        epDailyRets.set(p.symbol, rMap)
        for (const d of rMap.keys()) epDailyDates.add(d)
      } else {
        assetReturns[p.symbol] = ep.proxyReturns[p.symbol] ?? 0
      }
    }

    let portRet = 0
    for (const p of posList) {
      portRet += p.weight * (assetReturns[p.symbol] ?? 0)
    }

    let maxDd = 0
    if (epDailyDates.size >= 3 && usedHistoricalCount === posList.length) {
      let equity = 100
      let peak = 100
      const ordered = Array.from(epDailyDates).sort()
      for (const d of ordered) {
        let dr = 0
        for (const p of posList) {
          dr += p.weight * (epDailyRets.get(p.symbol)?.get(d) ?? 0)
        }
        equity *= 1 + dr / 100
        if (equity > peak) peak = equity
        const dd = ((equity - peak) / peak) * 100
        if (dd < maxDd) maxDd = dd
      }
    } else {
      maxDd = Math.min(0, portRet * 1.15)
    }

    return {
      id: ep.id,
      label: ep.label,
      startDate: ep.startDate,
      endDate: ep.endDate,
      source: usedHistoricalCount === posList.length && posList.length > 0 ? "historical" : "proxy",
      portfolioReturnPct: roundTo(portRet, 2),
      maxDrawdownPct: roundTo(maxDd, 2),
      assetReturns
    }
  })

  return {
    positions: posList,
    grossExposure,
    netExposure,
    observationDays: recentPort.length,
    annualizedVolPct,
    historicalVar95Pct,
    historicalVar99Pct,
    historicalEs95Pct,
    historicalEs99Pct,
    parametricVar95Pct,
    parametricVar99Pct,
    parametricEs95Pct,
    parametricEs99Pct,
    netMacroBetas,
    parametricShocks,
    historicalEpisodes
  }
}

export function computeRollingCorrelation(
  seriesA: readonly SeriesPoint[],
  seriesB: readonly SeriesPoint[],
  window = 60
): RollingCorrPoint[] {
  const w = Math.max(5, Math.min(504, Math.floor(window)))
  const mapA = new Map<string, number>()
  for (const [ts, v] of seriesA) if (Number.isFinite(v)) mapA.set(ts.slice(0, 10), v)
  const mapB = new Map<string, number>()
  for (const [ts, v] of seriesB) if (Number.isFinite(v)) mapB.set(ts.slice(0, 10), v)
  const dates: string[] = []
  for (const d of mapA.keys()) if (mapB.has(d)) dates.push(d)
  dates.sort()
  if (dates.length < w) return []
  const xs = dates.map((d) => mapA.get(d)!)
  const ys = dates.map((d) => mapB.get(d)!)
  const out: RollingCorrPoint[] = []
  for (let i = w - 1; i < dates.length; i += 1) {
    const r = pearsonCorr(xs.slice(i - w + 1, i + 1), ys.slice(i - w + 1, i + 1))
    if (r !== null) out.push({ ts: dates[i]!, value: roundTo(r, 4) })
  }
  return out
}

export function computeBestLagCorrelation(
  seriesA: readonly SeriesPoint[],
  seriesB: readonly SeriesPoint[],
  maxLag = 20
): BestLagResult {
  const m = Math.max(1, Math.min(60, Math.floor(maxLag)))
  const mapA = new Map<string, number>()
  for (const [ts, v] of seriesA) if (Number.isFinite(v)) mapA.set(ts.slice(0, 10), v)
  const mapB = new Map<string, number>()
  for (const [ts, v] of seriesB) if (Number.isFinite(v)) mapB.set(ts.slice(0, 10), v)
  const dates: string[] = []
  for (const d of mapA.keys()) if (mapB.has(d)) dates.push(d)
  dates.sort()
  const xs = dates.map((d) => mapA.get(d)!)
  const ys = dates.map((d) => mapB.get(d)!)

  const lags: { readonly lag: number; readonly corr: number | null; readonly n: number }[] = []
  let bestLag = 0
  let bestCorr: number | null = null
  let bestAbs = -1

  for (let lag = -m; lag <= m; lag += 1) {
    const xa: number[] = []
    const yb: number[] = []
    for (let i = 0; i < dates.length; i += 1) {
      const j = i + lag
      if (j >= 0 && j < dates.length) {
        xa.push(xs[i]!)
        yb.push(ys[j]!)
      }
    }
    const r = xa.length >= 10 ? pearsonCorr(xa, yb) : null
    const rounded = r !== null ? roundTo(r, 4) : null
    lags.push({ lag, corr: rounded, n: xa.length })
    if (rounded !== null && Math.abs(rounded) > bestAbs) {
      bestAbs = Math.abs(rounded)
      bestLag = lag
      bestCorr = rounded
    }
  }

  return { bestLag, bestCorr, lags }
}

const LEAD_LAG_PCT_SERIES_IDS = new Set<string>([
  "FRED:DTWEXBGS",
  "FRED:DCOILWTICO",
  "FRED:WALCL",
  "NET_LIQ",
  "DXY_DAILY",
  "OIL_CL1"
])

export function detectSeriesChangeMode(
  points: readonly SeriesPoint[],
  seriesId?: string
): SeriesChangeMode {
  if (seriesId) {
    const trimmed = seriesId.trim().toUpperCase()
    if (trimmed.startsWith("PRICE:")) return "pct"
    if (LEAD_LAG_PCT_SERIES_IDS.has(trimmed)) return "pct"
    if ((QUANT_CORE_ASSETS as readonly string[]).includes(trimmed)) return "pct"
    if (trimmed.includes(":")) return "diff"
  }
  let minVal = Infinity
  let hasFinite = false
  for (const [, v] of points) {
    if (!Number.isFinite(v)) continue
    hasFinite = true
    if (v < minVal) minVal = v
  }
  if (!hasFinite || minVal <= 0) return "diff"
  return "pct"
}

export function computeLeadLagCrossCorrelation(
  pointsA: readonly SeriesPoint[],
  pointsB: readonly SeriesPoint[],
  options: LeadLagOptions = {}
): LeadLagCrossCorrelationResult {
  const maxLag = Math.max(1, Math.min(60, Math.floor(options.maxLag ?? 20)))
  const rollWindowShort = Math.max(5, Math.min(504, Math.floor(options.rollWindowShort ?? 60)))
  const rollWindowLong = Math.max(10, Math.min(1008, Math.floor(options.rollWindowLong ?? 252)))
  const modeA: SeriesChangeMode = options.modeA ?? detectSeriesChangeMode(pointsA, options.seriesIdA)
  const modeB: SeriesChangeMode = options.modeB ?? detectSeriesChangeMode(pointsB, options.seriesIdB)

  const mapA = new Map<string, number>()
  for (const [ts, v] of [...pointsA].sort((x, y) => x[0].localeCompare(y[0]))) {
    if (Number.isFinite(v)) mapA.set(ts.slice(0, 10), v)
  }
  const mapB = new Map<string, number>()
  for (const [ts, v] of [...pointsB].sort((x, y) => x[0].localeCompare(y[0]))) {
    if (Number.isFinite(v)) mapB.set(ts.slice(0, 10), v)
  }

  const commonDates: string[] = []
  for (const d of mapA.keys()) {
    if (mapB.has(d)) commonDates.push(d)
  }
  commonDates.sort()

  const retDates: string[] = []
  const retA: number[] = []
  const retB: number[] = []

  for (let i = 1; i < commonDates.length; i += 1) {
    const prevDate = commonDates[i - 1]!
    const currDate = commonDates[i]!
    const prevA = mapA.get(prevDate)!
    const currA = mapA.get(currDate)!
    const prevB = mapB.get(prevDate)!
    const currB = mapB.get(currDate)!

    let da: number
    if (modeA === "pct") {
      if (Math.abs(prevA) <= 1e-12) continue
      da = ((currA - prevA) / Math.abs(prevA)) * 100
    } else {
      da = currA - prevA
    }

    let db: number
    if (modeB === "pct") {
      if (Math.abs(prevB) <= 1e-12) continue
      db = ((currB - prevB) / Math.abs(prevB)) * 100
    } else {
      db = currB - prevB
    }

    if (Number.isFinite(da) && Number.isFinite(db)) {
      retDates.push(currDate)
      retA.push(da)
      retB.push(db)
    }
  }

  const nObs = retDates.length
  const lags: LeadLagPoint[] = []
  let syncCorr: number | null = null
  let syncN = 0

  let bestK = 0
  let bestCorr: number | null = null
  let bestN = 0
  let bestAbs = -1

  for (let k = -maxLag; k <= maxLag; k += 1) {
    const xs: number[] = []
    const ys: number[] = []
    for (let i = 0; i < nObs; i += 1) {
      const j = i + k
      if (j >= 0 && j < nObs) {
        xs.push(retA[i]!)
        ys.push(retB[j]!)
      }
    }
    const r = xs.length >= 10 ? pearsonCorr(xs, ys) : null
    const rounded = r !== null ? roundTo(r, 4) : null
    lags.push({ k, corr: rounded, n: xs.length })

    if (k === 0) {
      syncCorr = rounded
      syncN = xs.length
    }

    if (rounded !== null && xs.length >= 30) {
      const absR = Math.abs(rounded)
      const isBetter =
        absR > bestAbs + 1e-9 || (Math.abs(absR - bestAbs) <= 1e-9 && Math.abs(k) < Math.abs(bestK))
      if (isBetter) {
        bestAbs = absR
        bestK = k
        bestCorr = rounded
        bestN = xs.length
      }
    }
  }

  const finalBestK = bestCorr !== null ? bestK : 0
  const finalBestCorr = bestCorr !== null ? bestCorr : syncCorr
  const finalBestN = bestCorr !== null ? bestN : syncN
  const leader: LeadLagBest["leader"] =
    finalBestCorr === null || finalBestK === 0 ? "SYNC" : finalBestK > 0 ? "A" : "B"

  const computeRolling = (w: number): SeriesPoint[] => {
    if (nObs < w) return []
    const out: SeriesPoint[] = []
    for (let i = w - 1; i < nObs; i += 1) {
      const r = pearsonCorr(retA.slice(i - w + 1, i + 1), retB.slice(i - w + 1, i + 1))
      if (r !== null) out.push([retDates[i]!, roundTo(r, 4)] as const)
    }
    return out
  }

  return {
    maxLag,
    modeA,
    modeB,
    alignedObs: nObs,
    syncCorr,
    bestLag: {
      k: finalBestK,
      corr: finalBestCorr,
      n: finalBestN,
      leader
    },
    lags,
    rolling60: computeRolling(rollWindowShort),
    rolling252: computeRolling(rollWindowLong)
  }
}

type TokenType = "NUMBER" | "IDENT" | "OP" | "LPAREN" | "RPAREN" | "COMMA" | "EOF"

interface Token {
  readonly type: TokenType
  readonly value: string
  readonly pos: number
}

const DSL_FUNCTIONS = new Set(["zscore", "roc", "diff", "ma", "pctrank", "corr"])

function tokenizeFormula(expr: string): Token[] {
  if (expr.length === 0 || expr.length > 500) {
    throw new Error("Formula expression must be between 1 and 500 characters")
  }
  const tokens: Token[] = []
  let i = 0
  while (i < expr.length) {
    const ch = expr[i]!
    if (/\s/.test(ch)) {
      i += 1
      continue
    }
    if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
      tokens.push({ type: "OP", value: ch, pos: i })
      i += 1
      continue
    }
    if (ch === "(") {
      tokens.push({ type: "LPAREN", value: ch, pos: i })
      i += 1
      continue
    }
    if (ch === ")") {
      tokens.push({ type: "RPAREN", value: ch, pos: i })
      i += 1
      continue
    }
    if (ch === ",") {
      tokens.push({ type: "COMMA", value: ch, pos: i })
      i += 1
      continue
    }
    if (/[0-9.]/.test(ch)) {
      const start = i
      let seenDot = false
      while (i < expr.length && /[0-9.]/.test(expr[i]!)) {
        if (expr[i] === ".") {
          if (seenDot) throw new Error(`Invalid number near position ${i}`)
          seenDot = true
        }
        i += 1
      }
      const raw = expr.slice(start, i)
      if (raw === "." || !Number.isFinite(Number(raw))) {
        throw new Error(`Invalid numeric literal '${raw}' at position ${start}`)
      }
      tokens.push({ type: "NUMBER", value: raw, pos: start })
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i
      while (i < expr.length && /[A-Za-z0-9_.:]/.test(expr[i]!)) {
        i += 1
      }
      tokens.push({ type: "IDENT", value: expr.slice(start, i), pos: start })
      continue
    }
    throw new Error(`Unexpected character '${ch}' at position ${i}`)
  }
  tokens.push({ type: "EOF", value: "", pos: expr.length })
  return tokens
}

type DslAst =
  | { readonly kind: "number"; readonly value: number }
  | { readonly kind: "series"; readonly id: string }
  | { readonly kind: "unary"; readonly op: "+" | "-"; readonly operand: DslAst }
  | { readonly kind: "binary"; readonly op: "+" | "-" | "*" | "/"; readonly left: DslAst; readonly right: DslAst }
  | { readonly kind: "call"; readonly name: string; readonly args: readonly DslAst[] }

class FormulaParser {
  private idx = 0
  private depth = 0
  private readonly tokens: readonly Token[]

  constructor(tokens: readonly Token[]) {
    this.tokens = tokens
  }

  private peek(): Token {
    return this.tokens[this.idx] ?? { type: "EOF", value: "", pos: -1 }
  }

  private consume(): Token {
    const tok = this.peek()
    this.idx += 1
    return tok
  }

  parse(): DslAst {
    const node = this.parseExpr()
    const next = this.peek()
    if (next.type !== "EOF") {
      throw new Error(`Unexpected token '${next.value}' at position ${next.pos}`)
    }
    return node
  }

  private parseExpr(): DslAst {
    let left = this.parseTerm()
    while (this.peek().type === "OP" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.consume().value as "+" | "-"
      const right = this.parseTerm()
      left = { kind: "binary", op, left, right }
    }
    return left
  }

  private parseTerm(): DslAst {
    let left = this.parseUnary()
    while (this.peek().type === "OP" && (this.peek().value === "*" || this.peek().value === "/")) {
      const op = this.consume().value as "*" | "/"
      const right = this.parseUnary()
      left = { kind: "binary", op, left, right }
    }
    return left
  }

  private parseUnary(): DslAst {
    if (this.peek().type === "OP" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.consume().value as "+" | "-"
      return { kind: "unary", op, operand: this.parseUnary() }
    }
    return this.parsePrimary()
  }

  private parsePrimary(): DslAst {
    this.depth += 1
    if (this.depth > 32) {
      throw new Error("Formula nesting depth limit exceeded")
    }
    try {
      const tok = this.peek()
      if (tok.type === "NUMBER") {
        this.consume()
        return { kind: "number", value: Number(tok.value) }
      }
      if (tok.type === "LPAREN") {
        this.consume()
        const inner = this.parseExpr()
        const close = this.consume()
        if (close.type !== "RPAREN") {
          throw new Error(`Expected ')' at position ${close.pos}`)
        }
        return inner
      }
      if (tok.type === "IDENT") {
        this.consume()
        if (this.peek().type === "LPAREN") {
          const fnName = tok.value.toLowerCase()
          if (!DSL_FUNCTIONS.has(fnName)) {
            throw new Error(`Unsupported transform function '${tok.value}'`)
          }
          this.consume()
          const args: DslAst[] = []
          if (this.peek().type !== "RPAREN") {
            args.push(this.parseExpr())
            while (this.peek().type === "COMMA") {
              this.consume()
              args.push(this.parseExpr())
            }
          }
          const close = this.consume()
          if (close.type !== "RPAREN") {
            throw new Error(`Expected ')' after arguments of '${tok.value}'`)
          }
          return { kind: "call", name: fnName, args }
        }
        return { kind: "series", id: tok.value }
      }
      throw new Error(`Unexpected token '${tok.value || "EOF"}' at position ${tok.pos}`)
    } finally {
      this.depth -= 1
    }
  }
}

function collectAstSeriesIds(node: DslAst, out: Set<string>): void {
  if (node.kind === "series") {
    out.add(node.id)
  } else if (node.kind === "unary") {
    collectAstSeriesIds(node.operand, out)
  } else if (node.kind === "binary") {
    collectAstSeriesIds(node.left, out)
    collectAstSeriesIds(node.right, out)
  } else if (node.kind === "call") {
    for (const arg of node.args) collectAstSeriesIds(arg, out)
  }
}

export function extractFormulaSeriesIds(expr: string): string[] {
  const tokens = tokenizeFormula(expr.trim())
  const ast = new FormulaParser(tokens).parse()
  const ids = new Set<string>()
  collectAstSeriesIds(ast, ids)
  return Array.from(ids)
}

type EvalValue =
  | { readonly kind: "scalar"; readonly value: number }
  | { readonly kind: "series"; readonly points: readonly SeriesPoint[] }

function alignTwoSeriesCausal(
  left: readonly SeriesPoint[],
  right: readonly SeriesPoint[]
): readonly { readonly ts: string; readonly a: number; readonly b: number }[] {
  if (left.length === 0 || right.length === 0) return []
  const lSorted = [...left].sort((x, y) => x[0].localeCompare(y[0]))
  const rSorted = [...right].sort((x, y) => x[0].localeCompare(y[0]))
  const startDate =
    lSorted[0]![0].slice(0, 10) > rSorted[0]![0].slice(0, 10)
      ? lSorted[0]![0].slice(0, 10)
      : rSorted[0]![0].slice(0, 10)

  const dates = Array.from(
    new Set([
      ...lSorted.map((p) => p[0].slice(0, 10)),
      ...rSorted.map((p) => p[0].slice(0, 10))
    ])
  )
    .filter((d) => d >= startDate)
    .sort()

  let li = 0
  let ri = 0
  let lv: number | null = null
  let rv: number | null = null
  const out: { readonly ts: string; readonly a: number; readonly b: number }[] = []

  for (const d of dates) {
    while (li < lSorted.length && lSorted[li]![0].slice(0, 10) <= d) {
      lv = lSorted[li]![1]
      li += 1
    }
    while (ri < rSorted.length && rSorted[ri]![0].slice(0, 10) <= d) {
      rv = rSorted[ri]![1]
      ri += 1
    }
    if (lv !== null && rv !== null && Number.isFinite(lv) && Number.isFinite(rv)) {
      out.push({ ts: d, a: lv, b: rv })
    }
  }
  return out
}

function applyBinOp(op: "+" | "-" | "*" | "/", a: number, b: number): number | null {
  if (op === "+") return a + b
  if (op === "-") return a - b
  if (op === "*") return a * b
  if (Math.abs(b) <= 1e-12) return null
  return a / b
}

function expectWindowArg(arg: EvalValue, fnName: string): number {
  if (arg.kind !== "scalar" || !Number.isFinite(arg.value)) {
    throw new Error(`Function '${fnName}' requires a numeric window argument`)
  }
  const w = Math.floor(arg.value)
  if (w < 2 || w > 2520) {
    throw new Error(`Function '${fnName}' window must be between 2 and 2520`)
  }
  return w
}

function expectSeriesArg(arg: EvalValue, fnName: string): readonly SeriesPoint[] {
  if (arg.kind !== "series") {
    throw new Error(`Function '${fnName}' requires a time-series argument`)
  }
  return arg.points
}

function evalAstNode(node: DslAst, seriesMap: SeriesMap): EvalValue {
  if (node.kind === "number") {
    return { kind: "scalar", value: node.value }
  }
  if (node.kind === "series") {
    const pts = seriesMap[node.id] ?? seriesMap[node.id.toUpperCase()]
    if (!pts) {
      throw new Error(`Series '${node.id}' not found`)
    }
    const clean = [...pts]
      .filter((p) => Number.isFinite(p[1]))
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([ts, v]) => [ts.slice(0, 10), v] as const)
    return { kind: "series", points: clean }
  }
  if (node.kind === "unary") {
    const val = evalAstNode(node.operand, seriesMap)
    const sign = node.op === "-" ? -1 : 1
    if (val.kind === "scalar") {
      return { kind: "scalar", value: sign * val.value }
    }
    return {
      kind: "series",
      points: val.points.map(([ts, v]) => [ts, sign * v] as const)
    }
  }
  if (node.kind === "binary") {
    const left = evalAstNode(node.left, seriesMap)
    const right = evalAstNode(node.right, seriesMap)
    if (left.kind === "scalar" && right.kind === "scalar") {
      const r = applyBinOp(node.op, left.value, right.value)
      if (r === null) throw new Error("Division by zero in scalar expression")
      return { kind: "scalar", value: r }
    }
    if (left.kind === "series" && right.kind === "scalar") {
      const out: SeriesPoint[] = []
      for (const [ts, v] of left.points) {
        const r = applyBinOp(node.op, v, right.value)
        if (r !== null && Number.isFinite(r)) out.push([ts, r] as const)
      }
      return { kind: "series", points: out }
    }
    if (left.kind === "scalar" && right.kind === "series") {
      const out: SeriesPoint[] = []
      for (const [ts, v] of right.points) {
        const r = applyBinOp(node.op, left.value, v)
        if (r !== null && Number.isFinite(r)) out.push([ts, r] as const)
      }
      return { kind: "series", points: out }
    }
    const aligned = alignTwoSeriesCausal(
      (left as { readonly kind: "series"; readonly points: readonly SeriesPoint[] }).points,
      (right as { readonly kind: "series"; readonly points: readonly SeriesPoint[] }).points
    )
    const out: SeriesPoint[] = []
    for (const row of aligned) {
      const r = applyBinOp(node.op, row.a, row.b)
      if (r !== null && Number.isFinite(r)) out.push([row.ts, r] as const)
    }
    return { kind: "series", points: out }
  }

  const fn = node.name
  if (fn === "corr") {
    if (node.args.length !== 3) {
      throw new Error("Function 'corr(x, y, w)' requires exactly 3 arguments")
    }
    const sx = expectSeriesArg(evalAstNode(node.args[0]!, seriesMap), fn)
    const sy = expectSeriesArg(evalAstNode(node.args[1]!, seriesMap), fn)
    const w = expectWindowArg(evalAstNode(node.args[2]!, seriesMap), fn)
    const aligned = alignTwoSeriesCausal(sx, sy)
    const out: SeriesPoint[] = []
    for (let i = w - 1; i < aligned.length; i += 1) {
      const xs: number[] = []
      const ys: number[] = []
      for (let k = i - w + 1; k <= i; k += 1) {
        xs.push(aligned[k]!.a)
        ys.push(aligned[k]!.b)
      }
      const r = pearsonCorr(xs, ys)
      if (r !== null) out.push([aligned[i]!.ts, r] as const)
    }
    return { kind: "series", points: out }
  }

  if (node.args.length !== 2) {
    throw new Error(`Function '${fn}(x, w)' requires exactly 2 arguments`)
  }
  const s = expectSeriesArg(evalAstNode(node.args[0]!, seriesMap), fn)
  const w = expectWindowArg(evalAstNode(node.args[1]!, seriesMap), fn)
  const out: SeriesPoint[] = []

  if (fn === "ma") {
    let sum = 0
    for (let i = 0; i < s.length; i += 1) {
      sum += s[i]![1]
      if (i >= w) sum -= s[i - w]![1]
      if (i >= w - 1) out.push([s[i]![0], sum / w] as const)
    }
    return { kind: "series", points: out }
  }

  if (fn === "diff") {
    for (let i = w; i < s.length; i += 1) {
      out.push([s[i]![0], s[i]![1] - s[i - w]![1]] as const)
    }
    return { kind: "series", points: out }
  }

  if (fn === "roc") {
    for (let i = w; i < s.length; i += 1) {
      const prev = s[i - w]![1]
      if (Math.abs(prev) <= 1e-12) continue
      out.push([s[i]![0], ((s[i]![1] - prev) / Math.abs(prev)) * 100] as const)
    }
    return { kind: "series", points: out }
  }

  if (fn === "zscore") {
    for (let i = w - 1; i < s.length; i += 1) {
      const slice: number[] = []
      for (let k = i - w + 1; k <= i; k += 1) slice.push(s[k]![1])
      const m = meanOf(slice)
      const sd = stdOf(slice, true)
      if (sd > 1e-12) out.push([s[i]![0], (s[i]![1] - m) / sd] as const)
    }
    return { kind: "series", points: out }
  }

  if (fn === "pctrank") {
    for (let i = w - 1; i < s.length; i += 1) {
      const curr = s[i]![1]
      let lessOrEq = 0
      for (let k = i - w + 1; k <= i; k += 1) {
        if (s[k]![1] <= curr) lessOrEq += 1
      }
      out.push([s[i]![0], (lessOrEq / w) * 100] as const)
    }
    return { kind: "series", points: out }
  }

  throw new Error(`Unsupported transform function '${fn}'`)
}

export function evaluateFormulaDsl(expr: string, seriesMap: SeriesMap): FormulaDslResult {
  const trimmed = expr.trim()
  const tokens = tokenizeFormula(trimmed)
  const ast = new FormulaParser(tokens).parse()
  const referenced = new Set<string>()
  collectAstSeriesIds(ast, referenced)

  const evaluated = evalAstNode(ast, seriesMap)
  let points: SeriesPoint[] = []
  if (evaluated.kind === "series") {
    points = evaluated.points.map(([ts, v]) => [ts, roundTo(v, 6)] as const)
  } else {
    const anySeries = Object.values(seriesMap).find((pts) => pts.length > 0)
    if (anySeries) {
      points = anySeries.map(([ts]) => [ts.slice(0, 10), roundTo(evaluated.value, 6)] as const)
    }
  }

  const values = points.map((p) => p[1])
  const count = values.length
  const latestPoint = count > 0 ? points[count - 1]! : null
  const minVal = count > 0 ? Math.min(...values) : null
  const maxVal = count > 0 ? Math.max(...values) : null
  const meanVal = count > 0 ? meanOf(values) : null
  const stdVal = count >= 2 ? stdOf(values, true) : null
  const latestZ =
    latestPoint && meanVal !== null && stdVal !== null && stdVal > 1e-12
      ? roundTo((latestPoint[1] - meanVal) / stdVal, 3)
      : null

  return {
    expression: trimmed,
    referencedSeries: Array.from(referenced),
    points,
    latest: latestPoint ? { ts: latestPoint[0], value: latestPoint[1] } : null,
    stats: {
      count,
      min: minVal !== null ? roundTo(minVal, 4) : null,
      max: maxVal !== null ? roundTo(maxVal, 4) : null,
      mean: meanVal !== null ? roundTo(meanVal, 4) : null,
      std: stdVal !== null ? roundTo(stdVal, 4) : null,
      latestZ
    }
  }
}
