import { ValidationError } from "./errors"
import {
  invertRegularizedCovariance,
  meanOf,
  quadForm,
  quantileSorted,
  roundTo
} from "./watchQuantMatrix"

export type RegimeAnalogueMetric = "mahalanobis" | "cosine" | "rbp"

export const REGIME_ANALOGUE_VECTOR_DIM = 6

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
  readonly lowSample: boolean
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
  readonly lowSample: boolean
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

function daysBetweenIso(a: string, b: string): number {
  const ta = Date.parse(`${a.slice(0, 10)}T00:00:00Z`)
  const tb = Date.parse(`${b.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 999999
  return Math.abs(ta - tb) / 86_400_000
}

function hasFiniteForwardValue(record: Readonly<Record<string, number | null>> | undefined): boolean {
  if (!record) return false
  for (const v of Object.values(record)) {
    if (typeof v === "number" && Number.isFinite(v)) return true
  }
  return false
}

function hasAnyForwardReturn(row: PitArchivePoint): boolean {
  return (
    hasFiniteForwardValue(row.fwd5) ||
    hasFiniteForwardValue(row.fwd20) ||
    hasFiniteForwardValue(row.fwd60)
  )
}

function computeForwardStats(values: readonly number[]): ForwardHorizonStats {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b)
  const n = clean.length
  const lowSample = n < 5
  if (n === 0) {
    return {
      n: 0,
      lowSample: true,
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
  const cvar5 = Math.max(-99.9, meanOf(clean.slice(0, tailCount)))
  return {
    n,
    lowSample,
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

  if (
    dim !== REGIME_ANALOGUE_VECTOR_DIM ||
    !targetVector.every((v) => typeof v === "number" && Number.isFinite(v))
  ) {
    throw new ValidationError({
      message: `Regime analogue target vector must contain exactly ${REGIME_ANALOGUE_VECTOR_DIM} finite numbers`,
      field: "vector"
    })
  }

  if (archive.length === 0) {
    return {
      metric,
      topK,
      minGapDays,
      archiveCount: 0,
      targetVector: targetVector.map((v) => roundTo(v, 3)),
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

  const cleanTarget = targetVector.map((v) => v)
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

  let latestArchiveMs = Number.NEGATIVE_INFINITY
  for (const row of archive) {
    const ms = Date.parse(`${row.ts.slice(0, 10)}T00:00:00Z`)
    if (Number.isFinite(ms) && ms > latestArchiveMs) {
      latestArchiveMs = ms
    }
  }
  const maxEligibleMs =
    minGapDays > 0 && Number.isFinite(latestArchiveMs)
      ? latestArchiveMs - minGapDays * 86_400_000
      : Number.POSITIVE_INFINITY

  const eligible = scored.filter((cand) => {
    if (!hasAnyForwardReturn(cand.row)) return false
    if (Number.isFinite(maxEligibleMs)) {
      const candMs = Date.parse(`${cand.row.ts.slice(0, 10)}T00:00:00Z`)
      if (Number.isFinite(candMs) && candMs > maxEligibleMs) return false
    }
    return true
  })
  const selected: RegimeAnalogueMatch[] = []
  for (const cand of eligible) {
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
    forwardSummary[sym] = {
      fwd5,
      fwd20,
      fwd60,
      lowSample: fwd5.lowSample || fwd20.lowSample || fwd60.lowSample,
      fan
    }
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
