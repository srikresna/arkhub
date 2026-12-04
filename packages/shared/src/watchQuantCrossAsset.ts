import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import {
  alignTwoReturnMaps,
  buildFactorReturnMaps,
  invertRegularizedCovariance,
  meanOf,
  olsBeta,
  pearsonCorr,
  quadForm,
  QUANT_CORE_ASSETS,
  QUANT_MACRO_FACTORS,
  QUANT_SPILLOVER_HUBS,
  resolveSeries,
  roundTo,
  stdOf,
  symmetricEigenvalues,
  toReturnMap,
  type MacroFactorBetaCell
} from "./watchQuantMatrix"

export interface CorrelationRegimeBreak {
  readonly assetA: string
  readonly assetB: string
  readonly corr20: number
  readonly corr60: number | null
  readonly corr252: number
  readonly delta: number
  readonly signFlip: boolean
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

export type GoldParadoxStatus = "EXPLOSIVE_PARADOX" | "CO_MOVING" | "NORMAL"
export type GoldParadoxSeverity = "PARADOX" | "WATCH" | "NORMAL"

export interface GoldSafeHavenParadoxResult {
  readonly corrXauEs1_20d: number | null
  readonly corrXauEs1_60d: number | null
  readonly corrXauEs1_252d: number | null
  readonly status: GoldParadoxStatus
  readonly paradoxActive: boolean
  readonly severity: GoldParadoxSeverity
  readonly etfVsCotDiverging?: boolean
  readonly bsadfProxyXau: number | null
  readonly bsadfProxyEs1: number | null
  readonly bsadfXauStat?: number | null
  readonly bsadfXauCv95?: number | null
  readonly bsadfXauGsadfStat?: number | null
  readonly bsadfXauGsadfCv95?: number | null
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

export function classifyGoldSafeHavenParadox(input: {
  readonly corr: number | null
  readonly bsadfExplosive: boolean
  readonly etfVsCotDiverging?: boolean
}): {
  readonly status: GoldParadoxStatus
  readonly paradoxActive: boolean
  readonly severity: GoldParadoxSeverity
  readonly noteId: string
  readonly noteEn: string
} {
  const corr = input.corr
  const explosiveOrDiverging = input.bsadfExplosive || Boolean(input.etfVsCotDiverging)

  if (corr !== null && corr >= 0.25 && explosiveOrDiverging) {
    return {
      status: "EXPLOSIVE_PARADOX",
      paradoxActive: true,
      severity: "PARADOX",
      noteId:
        "Paradoks Safe-Haven Eksplosif aktif: korelasi 60H Emas–S&P 500 >= +0.25 disertai sinyal eksplosif BSADF atau divergensi arus ETF–COT; risiko koreksi serentak tinggi.",
      noteEn:
        "Explosive Safe-Haven Paradox active: 60D Gold–S&P 500 correlation >= +0.25 with BSADF explosiveness or ETF-vs-COT divergence, signaling elevated co-movement drawdown risk."
    }
  }

  if (corr !== null && corr >= 0.3) {
    return {
      status: "CO_MOVING",
      paradoxActive: false,
      severity: "WATCH",
      noteId:
        "Emas dan S&P 500 bergerak searah (korelasi 60H >= +0.30) tanpa sinyal eksplosif BSADF; pantau risiko konsentrasi likuiditas.",
      noteEn:
        "Gold and S&P 500 are co-moving (60D correlation >= +0.30) without BSADF explosiveness; monitor liquidity crowding risk."
    }
  }

  return {
    status: "NORMAL",
    paradoxActive: false,
    severity: "NORMAL",
    noteId: "Emas mempertahankan profil diversifikasi normal terhadap ekuitas AS.",
    noteEn: "Gold maintains normal diversification behavior relative to US equities."
  }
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
  const proxyXauExplosive = bsadfProxyXau !== null && bsadfProxyXau > 2.0
  const proxyEs1Explosive = bsadfProxyEs1 !== null && bsadfProxyEs1 > 2.0
  const paradoxClass = classifyGoldSafeHavenParadox({
    corr: corrXauEs60,
    bsadfExplosive: proxyXauExplosive,
    etfVsCotDiverging: false
  })

  const goldSafeHavenParadox: GoldSafeHavenParadoxResult = {
    corrXauEs1_20d: corrXauEs20,
    corrXauEs1_60d: corrXauEs60,
    corrXauEs1_252d: corrXauEs252,
    status: paradoxClass.status,
    paradoxActive: paradoxClass.paradoxActive,
    severity: paradoxClass.severity,
    etfVsCotDiverging: false,
    bsadfProxyXau,
    bsadfProxyEs1,
    bsadfXauStat: null,
    bsadfXauCv95: null,
    bsadfXauGsadfStat: null,
    bsadfXauGsadfCv95: null,
    bsadfXauExplosive: proxyXauExplosive,
    bsadfEs1Stat: null,
    bsadfEs1Cv95: null,
    bsadfEs1Explosive: proxyEs1Explosive,
    bsadfSource: "proxy",
    noteId: paradoxClass.noteId,
    noteEn: paradoxClass.noteEn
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
