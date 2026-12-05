import {
  meanOf,
  QUANT_MACRO_FACTORS,
  roundTo,
  type MacroFactorBetaCell
} from "./watchQuantMatrix"

export interface MultivariateMacroBetasResult {
  readonly method: "multivariate_ridge_ols"
  readonly lambda: number
  readonly windowDays: number
  readonly assets: readonly string[]
  readonly factors: readonly string[]
  readonly cells: readonly (readonly MacroFactorBetaCell[])[]
  readonly matrix: readonly (readonly (number | null)[])[]
  readonly r2ByAsset: Readonly<Record<string, number | null>>
  readonly nByAsset: Readonly<Record<string, number>>
}

export function solveLinearSystem(
  matrix: readonly (readonly number[])[],
  rhs: readonly number[]
): number[] | null {
  const n = matrix.length
  if (n === 0 || rhs.length !== n) return null
  const a: number[][] = matrix.map((row, i) => [...row, rhs[i]!])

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
    if (pivotAbs < 1e-12 || !Number.isFinite(pivotAbs)) return null
    if (pivotRow !== col) {
      const tmp = a[col]!
      a[col] = a[pivotRow]!
      a[pivotRow] = tmp
    }
    const pivot = a[col]![col]!
    for (let r = col + 1; r < n; r += 1) {
      const mult = a[r]![col]! / pivot
      if (mult === 0) continue
      a[r]![col] = 0
      for (let j = col + 1; j <= n; j += 1) {
        a[r]![j] = a[r]![j]! - mult * a[col]![j]!
      }
    }
  }

  const x = new Array<number>(n).fill(0)
  for (let i = n - 1; i >= 0; i -= 1) {
    let sum = a[i]![n]!
    for (let j = i + 1; j < n; j += 1) {
      sum -= a[i]![j]! * x[j]!
    }
    const diag = a[i]![i]!
    if (Math.abs(diag) < 1e-12 || !Number.isFinite(sum / diag)) return null
    x[i] = sum / diag
  }
  return x
}

function intersectAlignedDates(
  assetMap: ReadonlyMap<string, number>,
  factorMaps: readonly ReadonlyMap<string, number>[],
  activeIndices: readonly number[],
  windowDays: number
): string[] {
  const dates: string[] = []
  for (const d of assetMap.keys()) {
    let ok = true
    for (let i = 0; i < activeIndices.length; i += 1) {
      if (!factorMaps[activeIndices[i]!]!.has(d)) {
        ok = false
        break
      }
    }
    if (ok) dates.push(d)
  }
  dates.sort()
  return dates.length > windowDays ? dates.slice(-windowDays) : dates
}

export function computeMultivariateRidgeMacroBetas(
  assets: readonly string[],
  assetReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>,
  factorReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>,
  options?: {
    readonly factors?: readonly string[]
    readonly windowDays?: number
    readonly lambda?: number
    readonly minObs?: number
  }
): MultivariateMacroBetasResult {
  const factors = options?.factors ? [...options.factors] : [...QUANT_MACRO_FACTORS]
  const windowDays = options?.windowDays ?? 60
  const lambda = options?.lambda ?? 1e-6
  const minObs = options?.minObs ?? 12
  const emptyMap = new Map<string, number>()
  const factorListMaps = factors.map((f) => factorReturnMaps.get(f) ?? emptyMap)

  const cells: MacroFactorBetaCell[][] = []
  const matrix: (number | null)[][] = []
  const r2ByAsset: Record<string, number | null> = {}
  const nByAsset: Record<string, number> = {}

  for (let i = 0; i < assets.length; i += 1) {
    const sym = assets[i]!
    const aMap = assetReturnMaps.get(sym) ?? emptyMap
    const overlapCounts = factorListMaps.map((fMap) => {
      let c = 0
      for (const d of aMap.keys()) {
        if (fMap.has(d)) c += 1
      }
      return c
    })

    let activeIndices: number[] = []
    for (let f = 0; f < factors.length; f += 1) {
      if (overlapCounts[f]! >= minObs) activeIndices.push(f)
    }

    let alignedDates =
      activeIndices.length > 0
        ? intersectAlignedDates(aMap, factorListMaps, activeIndices, windowDays)
        : []

    while (alignedDates.length < minObs && activeIndices.length > 1) {
      let dropPos = 0
      let minCount = overlapCounts[activeIndices[0]!]!
      for (let idx = 1; idx < activeIndices.length; idx += 1) {
        const c = overlapCounts[activeIndices[idx]!]!
        if (c < minCount) {
          minCount = c
          dropPos = idx
        }
      }
      activeIndices = activeIndices.filter((_, idx) => idx !== dropPos)
      alignedDates = intersectAlignedDates(aMap, factorListMaps, activeIndices, windowDays)
    }

    const n = alignedDates.length
    const k = activeIndices.length

    if (n < minObs || k === 0) {
      cells.push(factors.map(() => ({ beta: null, r2: null, n })))
      matrix.push(factors.map(() => null))
      r2ByAsset[sym] = null
      nByAsset[sym] = n
      continue
    }

    const dim = k + 1
    const xtx: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0))
    const xty: number[] = new Array<number>(dim).fill(0)
    const yVals: number[] = new Array<number>(n)
    const xRows: number[][] = new Array<number[]>(n)

    for (let t = 0; t < n; t += 1) {
      const d = alignedDates[t]!
      const y = aMap.get(d)!
      yVals[t] = y
      const row = new Array<number>(dim)
      row[0] = 1
      for (let c = 0; c < k; c += 1) {
        row[c + 1] = factorListMaps[activeIndices[c]!]!.get(d)!
      }
      xRows[t] = row
      for (let r = 0; r < dim; r += 1) {
        const xr = row[r]!
        xty[r] = xty[r]! + xr * y
        for (let c = r; c < dim; c += 1) {
          xtx[r]![c] = xtx[r]![c]! + xr * row[c]!
        }
      }
    }

    for (let r = 0; r < dim; r += 1) {
      for (let c = 0; c < r; c += 1) {
        xtx[r]![c] = xtx[c]![r]!
      }
      if (r > 0) xtx[r]![r] = xtx[r]![r]! + lambda
    }

    const coef = solveLinearSystem(xtx, xty)
    if (!coef) {
      cells.push(factors.map(() => ({ beta: null, r2: null, n })))
      matrix.push(factors.map(() => null))
      r2ByAsset[sym] = null
      nByAsset[sym] = n
      continue
    }

    const yMean = meanOf(yVals)
    let sse = 0
    let sst = 0
    for (let t = 0; t < n; t += 1) {
      const row = xRows[t]!
      let yHat = 0
      for (let r = 0; r < dim; r += 1) yHat += coef[r]! * row[r]!
      const resid = yVals[t]! - yHat
      const dev = yVals[t]! - yMean
      sse += resid * resid
      sst += dev * dev
    }
    const r2Val = sst > 1e-18 ? roundTo(Math.max(0, Math.min(1, 1 - sse / sst)), 4) : 0

    const rowBetas: (number | null)[] = new Array<number | null>(factors.length).fill(null)
    for (let c = 0; c < k; c += 1) {
      const rawBeta = coef[c + 1]!
      rowBetas[activeIndices[c]!] = Number.isFinite(rawBeta) ? roundTo(rawBeta, 4) : null
    }

    matrix.push(rowBetas)
    cells.push(
      rowBetas.map((beta) => ({
        beta,
        r2: beta !== null ? r2Val : null,
        n: beta !== null ? n : 0
      }))
    )
    r2ByAsset[sym] = r2Val
    nByAsset[sym] = n
  }

  return {
    method: "multivariate_ridge_ols",
    lambda,
    windowDays,
    assets: [...assets],
    factors,
    cells,
    matrix,
    r2ByAsset,
    nByAsset
  }
}
