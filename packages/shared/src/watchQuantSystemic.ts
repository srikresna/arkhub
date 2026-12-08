import {
  invertRegularizedCovariance,
  meanOf,
  quadForm,
  roundTo,
  stdOf,
  symmetricEigenvalues
} from "./watchQuantMatrix"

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

export function computeDieboldYilmaz(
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

export function computeSystemicRisk(
  assets: readonly string[],
  assetReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>
): {
  readonly absorptionRatio: AbsorptionRatioResult
  readonly turbulence: TurbulenceResult
} {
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
  const arBase =
    arValues.length >= 35
      ? arValues.slice(Math.max(0, arValues.length - 15 - 252), arValues.length - 15)
      : arValues.length >= 21
        ? arValues.slice(0, -1)
        : arValues.slice(-252)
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
    const baseWindow =
      panelRows.length >= 280
        ? 252
        : Math.max(
            30,
            Math.min(
              252,
              panelRows.length - Math.min(60, Math.max(20, Math.floor(panelRows.length * 0.25)))
            )
          )
    const evalStart = Math.max(baseWindow, panelRows.length - 120)
    const denom = Math.max(1, baseWindow - 1)

    for (let r = evalStart; r < panelRows.length; r += 1) {
      const refStart = r - baseWindow
      const mu = new Array<number>(pDim).fill(0)
      for (let c = 0; c < pDim; c += 1) {
        let s = 0
        for (let k = refStart; k < r; k += 1) s += panelRows[k]![c]!
        mu[c] = s / baseWindow
      }
      const covMat: number[][] = Array.from({ length: pDim }, () => new Array<number>(pDim).fill(0))
      for (let k = refStart; k < r; k += 1) {
        const row = panelRows[k]!
        for (let i = 0; i < pDim; i += 1) {
          const di = row[i]! - mu[i]!
          for (let j = i; j < pDim; j += 1) {
            covMat[i]![j] = covMat[i]![j]! + di * (row[j]! - mu[j]!)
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
      const diff = panelRows[r]!.map((v, i) => v - mu[i]!)
      const tVal = quadForm(diff, invSigma)
      const dt = tVal / pDim
      let mag = 0
      for (let i = 0; i < pDim; i += 1) mag += (diff[i]! * diff[i]!) / diagVar[i]!
      const cSurp = mag > 1e-12 ? tVal / mag : 1
      turbHistory.push({
        ts: panelDates[r]!,
        dt: roundTo(dt, 4),
        corrSurprise: roundTo(cSurp, 4)
      })
      if (r === panelRows.length - 1) {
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

  return { absorptionRatio, turbulence }
}
