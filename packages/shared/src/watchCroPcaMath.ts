import type { SeriesMap } from "./watchCalcEngine"
import {
  isWeekdayIsoDate,
  meanOf,
  pearsonCorr,
  resolveSeries,
  roundTo,
  toReturnMap
} from "./watchQuantMatrix"

export interface SymmetricEigenResult {
  readonly eigenvalues: readonly number[]
  readonly eigenvectors: readonly (readonly number[])[]
  readonly maxOffDiagonalResidual: number
  readonly iterations: number
}

export interface LedoitWolfShrinkageResult {
  readonly covariance: readonly (readonly number[])[]
  readonly shrinkageApplied: boolean
  readonly shrinkageAlpha: number
  readonly conditionNumber: number
}

export interface CroPcaAnchorCorrelation {
  readonly anchor: string
  readonly themeLabel: string
  readonly corr: number
}

export interface CroPcaFactorItem {
  readonly pcIndex: number
  readonly id: string
  readonly eigenvalue: number
  readonly eigenvalueSharePct: number
  readonly varianceContribution: number
  readonly portfolioRiskShare: number
  readonly portfolioRiskSharePct: number
  readonly volWeightedExposure: number
  readonly label: string
  readonly primaryAnchor: string | null
  readonly primaryAnchorCorr: number | null
  readonly anchorCorrelations: readonly CroPcaAnchorCorrelation[]
  readonly topLoadings: readonly { readonly symbol: string; readonly loading: number }[]
}

export interface CroMeucciPcaResult {
  readonly assetCount: number
  readonly observationDays: number
  readonly windowTargetDays: number
  readonly shrinkageApplied: boolean
  readonly shrinkageAlpha: number
  readonly conditionNumber: number
  readonly portfolioDailyVol: number
  readonly portfolioAnnualizedVolPct: number
  readonly nEffShannon: number
  readonly nEffHhi: number
  readonly nEffThreshold: number
  readonly pc1RiskSharePct: number
  readonly concentrationAlert: boolean
  readonly concentrationReasons: readonly string[]
  readonly factors: readonly CroPcaFactorItem[]
  readonly correlationMatrix: readonly (readonly number[])[]
  readonly symbols: readonly string[]
}

const PCA_MACRO_ANCHORS: readonly {
  readonly id: string
  readonly theme: string
  readonly keys: readonly string[]
  readonly mode: "pct" | "diff"
}[] = [
  { id: "US500", theme: "Global Risk-On", keys: ["PRICE:ES1", "PRICE:US500", "ES1", "US500"], mode: "pct" },
  { id: "DXY", theme: "USD", keys: ["PRICE:DXY", "FRED:DTWEXBGS", "DXY"], mode: "pct" },
  { id: "DGS10", theme: "Rates", keys: ["FRED:DGS10", "DGS10"], mode: "diff" },
  { id: "XAUUSD", theme: "Real Assets / Gold", keys: ["PRICE:XAUUSD", "XAUUSD"], mode: "pct" },
  { id: "CL1", theme: "Energy", keys: ["PRICE:CL1", "FRED:DCOILWTICO", "CL1"], mode: "pct" }
]

export function symmetricEigenDecomp(matrix: readonly (readonly number[])[]): SymmetricEigenResult {
  const n = matrix.length
  if (n === 0) {
    return { eigenvalues: [], eigenvectors: [], maxOffDiagonalResidual: 0, iterations: 0 }
  }
  if (n === 1) {
    return {
      eigenvalues: [Math.max(0, matrix[0]![0]!)],
      eigenvectors: [[1]],
      maxOffDiagonalResidual: 0,
      iterations: 0
    }
  }

  const a: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => 0.5 * (matrix[i]![j]! + matrix[j]![i]!))
  )
  const v: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  )

  const maxIter = Math.max(200, n * n * 30)
  let iterations = 0
  let maxOff = 0

  for (let iter = 0; iter < maxIter; iter += 1) {
    iterations = iter + 1
    let p = 0
    let q = 1
    maxOff = 0
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const val = Math.abs(a[i]![j]!)
        if (val > maxOff) {
          maxOff = val
          p = i
          q = j
        }
      }
    }
    if (maxOff < 1e-12) break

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
      if (k !== p && k !== q) {
        const akp = a[k]![p]!
        const akq = a[k]![q]!
        a[k]![p] = c * akp - s * akq
        a[p]![k] = a[k]![p]!
        a[k]![q] = s * akp + c * akq
        a[q]![k] = a[k]![q]!
      }
      const vkp = v[k]![p]!
      const vkq = v[k]![q]!
      v[k]![p] = c * vkp - s * vkq
      v[k]![q] = s * vkp + c * vkq
    }
  }

  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[j]![j]! - a[i]![i]!)
  const eigenvalues = order.map((idx) => Math.max(0, a[idx]![idx]!))
  const eigenvectors = Array.from({ length: n }, (_, row) =>
    order.map((colIdx) => v[row]![colIdx]!)
  )

  return {
    eigenvalues,
    eigenvectors,
    maxOffDiagonalResidual: maxOff,
    iterations
  }
}

export function computeSampleCovariance(
  panel: readonly (readonly number[])[]
): { readonly covariance: number[][]; readonly means: number[] } {
  const w = panel.length
  const n = w > 0 ? panel[0]!.length : 0
  if (w === 0 || n === 0) return { covariance: [], means: [] }

  const means = new Array<number>(n).fill(0)
  for (let t = 0; t < w; t += 1) {
    const row = panel[t]!
    for (let i = 0; i < n; i += 1) means[i] = means[i]! + row[i]!
  }
  for (let i = 0; i < n; i += 1) means[i] = means[i]! / w

  const denom = Math.max(1, w - 1)
  const cov: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let t = 0; t < w; t += 1) {
    const row = panel[t]!
    for (let i = 0; i < n; i += 1) {
      const di = row[i]! - means[i]!
      for (let j = i; j < n; j += 1) {
        const dj = row[j]! - means[j]!
        cov[i]![j] = cov[i]![j]! + di * dj
      }
    }
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = i; j < n; j += 1) {
      const val = cov[i]![j]! / denom
      cov[i]![j] = val
      cov[j]![i] = val
    }
  }
  return { covariance: cov, means }
}

export function applyLedoitWolfDiagonalShrinkage(
  panel: readonly (readonly number[])[],
  sampleCov: readonly (readonly number[])[],
  means: readonly number[]
): LedoitWolfShrinkageResult {
  const w = panel.length
  const n = sampleCov.length
  if (n <= 1 || w < 2) {
    return {
      covariance: sampleCov.map((r) => [...r]),
      shrinkageApplied: false,
      shrinkageAlpha: 0,
      conditionNumber: 1
    }
  }

  const eig = symmetricEigenDecomp(sampleCov)
  const maxEig = eig.eigenvalues[0] ?? 0
  const minEig = eig.eigenvalues[n - 1] ?? 0
  const cond = minEig > 1e-14 ? maxEig / minEig : Number.POSITIVE_INFINITY
  const needsShrinkage = w < 3 * n || cond > 1_000

  if (!needsShrinkage) {
    return {
      covariance: sampleCov.map((r) => [...r]),
      shrinkageApplied: false,
      shrinkageAlpha: 0,
      conditionNumber: Number.isFinite(cond) ? roundTo(cond, 2) : 999_999
    }
  }

  let piSum = 0
  let gammaSum = 0
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue
      const sij = sampleCov[i]![j]!
      gammaSum += sij * sij
      let acc = 0
      for (let t = 0; t < w; t += 1) {
        const xti = panel[t]![i]! - means[i]!
        const xtj = panel[t]![j]! - means[j]!
        const diff = xti * xtj - sij
        acc += diff * diff
      }
      piSum += acc / w
    }
  }

  let alpha = gammaSum > 1e-18 ? Math.max(0, Math.min(1, piSum / (w * gammaSum))) : 1
  if (cond > 1_000 && alpha < 0.05) {
    alpha = 0.05
  }

  const shrunk: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) =>
      i === j ? sampleCov[i]![i]! : (1 - alpha) * sampleCov[i]![j]!
    )
  )

  const shrunkEig = symmetricEigenDecomp(shrunk)
  const sMax = shrunkEig.eigenvalues[0] ?? 0
  const sMin = shrunkEig.eigenvalues[n - 1] ?? 0
  const postCond = sMin > 1e-14 ? sMax / sMin : 999_999

  return {
    covariance: shrunk,
    shrinkageApplied: true,
    shrinkageAlpha: roundTo(alpha, 4),
    conditionNumber: Number.isFinite(postCond) ? roundTo(postCond, 2) : 999_999
  }
}

export function buildLogReturnMap(
  points: readonly (readonly [string, number])[],
  weekdaysOnly = true
): Map<string, number> {
  const out = new Map<string, number>()
  const filtered = weekdaysOnly ? points.filter((pt) => isWeekdayIsoDate(pt[0])) : points
  const sorted = [...filtered].sort((a, b) => a[0].localeCompare(b[0]))
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1]![1]
    const curr = sorted[i]![1]
    if (!Number.isFinite(prev) || !Number.isFinite(curr) || prev <= 0 || curr <= 0) continue
    const lr = Math.log(curr / prev)
    if (Number.isFinite(lr) && Math.abs(lr) < 1.5) {
      out.set(sorted[i]![0].slice(0, 10), lr)
    }
  }
  return out
}

function buildMacroAnchorReturnMaps(seriesMap: SeriesMap): Map<string, { readonly theme: string; readonly map: Map<string, number> }> {
  const out = new Map<string, { readonly theme: string; readonly map: Map<string, number> }>()
  for (const anchor of PCA_MACRO_ANCHORS) {
    const pts = resolveSeries(seriesMap, anchor.keys)
    if (pts.length < 5) continue
    const rMap =
      anchor.mode === "pct"
        ? buildLogReturnMap(pts, true)
        : toReturnMap(pts, "diff", { weekdaysOnly: true })
    if (rMap.size >= 5) {
      out.set(anchor.id, { theme: anchor.theme, map: rMap })
    }
  }
  return out
}

function formatSignedRho(rho: number): string {
  const rounded = roundTo(rho, 2)
  return `${rounded >= 0 ? "+" : ""}${rounded.toFixed(2)}`
}

export function computeMeucciCorrelationPca(input: {
  readonly symbols: readonly string[]
  readonly equityWeights: readonly number[]
  readonly alignedDates: readonly string[]
  readonly returnPanel: readonly (readonly number[])[]
  readonly seriesMap: SeriesMap
  readonly windowTargetDays?: number
  readonly annualizationDays?: number
}): CroMeucciPcaResult {
  const n = input.symbols.length
  const w = input.returnPanel.length
  const annDays = input.annualizationDays ?? 252
  const windowTargetDays = input.windowTargetDays ?? 252

  if (n === 0) {
    return {
      assetCount: 0,
      observationDays: 0,
      windowTargetDays,
      shrinkageApplied: false,
      shrinkageAlpha: 0,
      conditionNumber: 1,
      portfolioDailyVol: 0,
      portfolioAnnualizedVolPct: 0,
      nEffShannon: 0,
      nEffHhi: 0,
      nEffThreshold: 1.5,
      pc1RiskSharePct: 0,
      concentrationAlert: false,
      concentrationReasons: [],
      factors: [],
      correlationMatrix: [],
      symbols: []
    }
  }

  const { covariance: sampleCov, means } =
    w >= 2
      ? computeSampleCovariance(input.returnPanel)
      : {
          covariance: Array.from({ length: n }, (_, i) =>
            Array.from({ length: n }, (_, j) => (i === j ? 0.0001 : 0))
          ),
          means: new Array<number>(n).fill(0)
        }

  const lw = applyLedoitWolfDiagonalShrinkage(input.returnPanel, sampleCov, means)
  const cov = lw.covariance

  const vols = Array.from({ length: n }, (_, i) => Math.sqrt(Math.max(cov[i]![i]!, 1e-16)))
  const corrMatrix: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      if (i === j) return 1
      const c = cov[i]![j]! / (vols[i]! * vols[j]!)
      return Number.isFinite(c) ? Math.max(-1, Math.min(1, c)) : 0
    })
  )

  const wVol = Array.from({ length: n }, (_, i) => vols[i]! * input.equityWeights[i]!)
  const eig = symmetricEigenDecomp(corrMatrix)
  const eigenSum = eig.eigenvalues.reduce((acc, v) => acc + v, 0)

  const wTilde = new Array<number>(n).fill(0)
  const varContrib = new Array<number>(n).fill(0)
  let totalVar = 0
  for (let k = 0; k < n; k += 1) {
    let wt = 0
    for (let i = 0; i < n; i += 1) {
      wt += eig.eigenvectors[i]![k]! * wVol[i]!
    }
    wTilde[k] = wt
    const vk = wt * wt * eig.eigenvalues[k]!
    varContrib[k] = vk
    totalVar += vk
  }

  const probs = varContrib.map((vk) => (totalVar > 1e-18 ? vk / totalVar : kUniform(n)))
  let entropy = 0
  let hhiSum = 0
  for (let k = 0; k < n; k += 1) {
    const pk = probs[k]!
    if (pk > 1e-15) {
      entropy -= pk * Math.log(pk)
    }
    hhiSum += pk * pk
  }
  const nEffShannon = totalVar > 1e-18 ? Math.exp(entropy) : n === 1 ? 1 : 0
  const nEffHhi = hhiSum > 1e-18 ? 1 / hhiSum : n === 1 ? 1 : 0

  const anchorMaps = buildMacroAnchorReturnMaps(input.seriesMap)
  const stdPanel: number[][] = input.returnPanel.map((row) =>
    row.map((val, i) => (val - means[i]!) / vols[i]!)
  )

  const factors: CroPcaFactorItem[] = []
  for (let k = 0; k < n; k += 1) {
    const rawVec = Array.from({ length: n }, (_, i) => eig.eigenvectors[i]![k]!)
    const factorSeries = new Map<string, number>()
    for (let t = 0; t < stdPanel.length; t += 1) {
      let fk = 0
      for (let i = 0; i < n; i += 1) {
        fk += stdPanel[t]![i]! * rawVec[i]!
      }
      const dt = input.alignedDates[t]
      if (dt) factorSeries.set(dt, fk)
    }

    const rawAnchorCorrs: { readonly anchor: string; readonly themeLabel: string; readonly corr: number }[] = []
    for (const [anchorId, anchorObj] of anchorMaps.entries()) {
      const fx: number[] = []
      const ax: number[] = []
      for (const [dt, fv] of factorSeries.entries()) {
        const av = anchorObj.map.get(dt)
        if (av !== undefined) {
          fx.push(fv)
          ax.push(av)
        }
      }
      const rho = pearsonCorr(fx, ax)
      if (rho !== null) {
        rawAnchorCorrs.push({ anchor: anchorId, themeLabel: anchorObj.theme, corr: rho })
      }
    }

    rawAnchorCorrs.sort((a, b) => Math.abs(b.corr) - Math.abs(a.corr))
    const signFlip =
      rawAnchorCorrs.length > 0 && rawAnchorCorrs[0]!.corr < 0 ? -1 : 1
    const orientedVec = rawVec.map((x) => x * signFlip)
    const orientedAnchorCorrs: CroPcaAnchorCorrelation[] = rawAnchorCorrs.map((item) => ({
      anchor: item.anchor,
      themeLabel: item.themeLabel,
      corr: roundTo(item.corr * signFlip, 4)
    }))

    const topLoadings = input.symbols
      .map((sym, i) => ({ symbol: sym, loading: roundTo(orientedVec[i]!, 4) }))
      .sort((a, b) => Math.abs(b.loading) - Math.abs(a.loading))
      .slice(0, 5)

    const pcId = `PC${k + 1}`
    let label = `${pcId}: ${topLoadings.slice(0, 2).map((l) => l.symbol).join(" / ")}`
    let primaryAnchor: string | null = null
    let primaryAnchorCorr: number | null = null

    if (orientedAnchorCorrs.length > 0) {
      const top1 = orientedAnchorCorrs[0]!
      primaryAnchor = top1.anchor
      primaryAnchorCorr = top1.corr
      const top2 = orientedAnchorCorrs[1]
      if (top2 && Math.abs(top2.corr) >= 0.45) {
        label = `${pcId}: ${top1.themeLabel} / ${top2.themeLabel} (ρ=${formatSignedRho(top1.corr)} ${top1.anchor}, ρ=${formatSignedRho(top2.corr)} ${top2.anchor})`
      } else {
        label = `${pcId}: ${top1.themeLabel} (ρ=${formatSignedRho(top1.corr)} ${top1.anchor})`
      }
    }

    factors.push({
      pcIndex: k + 1,
      id: pcId,
      eigenvalue: roundTo(eig.eigenvalues[k]!, 6),
      eigenvalueSharePct: eigenSum > 1e-18 ? roundTo((eig.eigenvalues[k]! / eigenSum) * 100, 2) : 0,
      varianceContribution: roundTo(varContrib[k]!, 8),
      portfolioRiskShare: roundTo(probs[k]!, 4),
      portfolioRiskSharePct: roundTo(probs[k]! * 100, 2),
      volWeightedExposure: roundTo(wTilde[k]! * signFlip, 6),
      label,
      primaryAnchor,
      primaryAnchorCorr,
      anchorCorrelations: orientedAnchorCorrs,
      topLoadings
    })
  }

  const nEffThreshold = roundTo(Math.max(1.5, 0.45 * n), 3)
  const pc1RiskShare = probs[0] ?? 0
  const pc1RiskSharePct = roundTo(pc1RiskShare * 100, 2)
  const concentrationReasons: string[] = []
  if (n === 1) {
    concentrationReasons.push("Single-position book has 1.00 effective independent bet (100% single-factor risk).")
  } else {
    if (nEffShannon < nEffThreshold) {
      concentrationReasons.push(
        `Shannon N_eff (${roundTo(nEffShannon, 2)}) is below diversification floor ${nEffThreshold.toFixed(2)} for ${n} assets.`
      )
    }
    if (pc1RiskShare >= 0.65) {
      concentrationReasons.push(
        `PC1 accounts for ${pc1RiskSharePct.toFixed(1)}% of total portfolio variance (>= 65% cap).`
      )
    }
  }

  const portfolioDailyVol = Math.sqrt(Math.max(0, totalVar))
  const portfolioAnnualizedVolPct = roundTo(portfolioDailyVol * Math.sqrt(annDays) * 100, 2)
  const avgReturnCheck = meanOf(probs)
  const safeAlert = avgReturnCheck >= 0 && concentrationReasons.length > 0

  return {
    assetCount: n,
    observationDays: w,
    windowTargetDays,
    shrinkageApplied: lw.shrinkageApplied,
    shrinkageAlpha: lw.shrinkageAlpha,
    conditionNumber: lw.conditionNumber,
    portfolioDailyVol: roundTo(portfolioDailyVol, 6),
    portfolioAnnualizedVolPct,
    nEffShannon: roundTo(nEffShannon, 3),
    nEffHhi: roundTo(nEffHhi, 3),
    nEffThreshold,
    pc1RiskSharePct,
    concentrationAlert: safeAlert,
    concentrationReasons,
    factors,
    correlationMatrix: corrMatrix.map((row) => row.map((v) => roundTo(v, 4))),
    symbols: [...input.symbols]
  }
}

function kUniform(n: number): number {
  return n > 0 ? 1 / n : 0
}
