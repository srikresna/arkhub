import { clamp, roundN, toCleanPairs } from "./watchCalcMath"
import {
  DEFAULT_PCT_FACTORS,
  OWN_VOL_EXCLUSIONS,
  SHAPLEY_BASE_CANDIDATES,
  SHAPLEY_DEFAULT_MIN_OBS,
  SHAPLEY_DEFAULT_RIDGE,
  SHAPLEY_FACTOR_LABELS,
  SHAPLEY_MAX_FACTORS,
  type LiveShapleyFactor,
  type LiveShapleyResult,
  type SeriesPoint,
  type ShapleyOptions
} from "./watchCalcTypes"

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
  for (let i = 0; i < nObs; i += 1) {
    if (!Number.isFinite(yRaw[i])) return null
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
  if (!Number.isFinite(wSum) || wSum <= 0) return null
  let wSqSum = 0
  for (let i = 0; i < nObs; i += 1) {
    const wi = w[i]! / wSum
    w[i] = wi
    wSqSum += wi * wi
  }
  const nEff = wSqSum > 1e-18 ? 1.0 / wSqSum : nObs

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
  if (!Number.isFinite(yStdVal) || yStdVal <= 1e-12) return null
  const yStd = yRaw.map((v) => (v - yMean) / yStdVal)

  const validIds: string[] = []
  const xStdCols: number[][] = []

  for (let j = 0; j < kRaw; j += 1) {
    let colFinite = true
    let cMean = 0
    for (let i = 0; i < nObs; i += 1) {
      const xij = xRows[i]?.[j]
      if (typeof xij !== "number" || !Number.isFinite(xij)) {
        colFinite = false
        break
      }
      cMean += w[i]! * xij
    }
    if (!colFinite || !Number.isFinite(cMean)) continue
    let cVar = 0
    for (let i = 0; i < nObs; i += 1) {
      const d = xRows[i]![j]! - cMean
      cVar += w[i]! * d * d
    }
    const cStd = Math.sqrt(Math.max(cVar, 0))
    if (!Number.isFinite(cStd) || cStd <= 1e-12) continue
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

  const adjR2 =
    nEff > kEff + 1.0 ? 1.0 - (1.0 - totalR2) * ((nEff - 1.0) / (nEff - kEff - 1.0)) : null

  return {
    windowDays: nObs,
    halfLifeDays: hl,
    nEff: roundN(nEff, 2),
    totalR2: roundN(totalR2, 4),
    totalR2Pct: roundN(totalR2 * 100.0, 1),
    adjR2: adjR2 !== null ? roundN(adjR2, 4) : null,
    asOf: options?.asOf ?? null,
    excludedOwnVol: options?.excludedOwnVol ?? [],
    factors: factorsOut
  }
}

function isWeekdayTs(ts: string): boolean {
  const ms = Date.parse(`${ts.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ms)) return true
  const day = new Date(ms).getUTCDay()
  return day !== 0 && day !== 6
}

function buildReturnsMap(pts: readonly SeriesPoint[], mode: "pct" | "diff"): Map<string, number> {
  const clean = toCleanPairs(pts)
    .filter(([ts]) => isWeekdayTs(ts))
    .sort((a, b) => a[0].localeCompare(b[0]))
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

  const normSym = options?.symbol ? options.symbol.trim().toUpperCase() : ""
  const ownVolAlias: Readonly<Record<string, string>> = {
    "ES1!": "ES1", "MES1!": "ES1", SPY: "ES1", SPX: "ES1",
    "NQ1!": "NQ1", "MNQ1!": "NQ1", QQQ: "NQ1", NDX: "NQ1",
    "YM1!": "YM1", "MYM1!": "YM1",
    "GC1!": "XAUUSD", GC1: "XAUUSD", "MGC1!": "XAUUSD", GOLD: "XAUUSD",
    "SI1!": "XAGUSD", SI1: "XAGUSD", SILVER: "XAGUSD",
    "CL1!": "CL1", WTI: "CL1", "BZ1!": "BZ1", BRENT: "BZ1",
    "DX1!": "DXY", DX1: "DXY"
  }
  const canonicalSym = ownVolAlias[normSym] ?? normSym
  const excluded = new Set<string>(
    canonicalSym ? (OWN_VOL_EXCLUSIONS[canonicalSym] ?? OWN_VOL_EXCLUSIONS[normSym] ?? []) : []
  )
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
