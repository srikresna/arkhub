import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import {
  alignTwoReturnMaps,
  olsBeta,
  pearsonCorr,
  QUANT_INST_STRESS_FACTORS,
  QUANT_MACRO_FACTORS,
  resolveSeries,
  roundTo,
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

export function computeBsadfProxy(points: readonly SeriesPoint[]): number | null {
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

export function computeCorrelationMatrices(
  assets: readonly string[],
  assetReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>
) {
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

  return { w20, w60, w252, delta20vs252, regimeBreaks }
}

export function computeFactorBetas(
  assets: readonly string[],
  assetReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>,
  factorReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>,
  factors: readonly string[],
  betaWindow = 60
) {
  const betaCells: MacroFactorBetaCell[][] = []
  const betaMatrix: (number | null)[][] = []
  const emptyMap = new Map<string, number>()

  for (let i = 0; i < assets.length; i += 1) {
    const aMap = assetReturnMaps.get(assets[i]!)!
    const rowCells: MacroFactorBetaCell[] = []
    const rowNums: (number | null)[] = []
    for (let j = 0; j < factors.length; j += 1) {
      const fMap = factorReturnMaps.get(factors[j]!) ?? emptyMap
      const aligned = alignTwoReturnMaps(aMap, fMap, betaWindow)
      const cell = olsBeta(aligned.xs, aligned.ys)
      rowCells.push(cell)
      rowNums.push(cell.beta)
    }
    betaCells.push(rowCells)
    betaMatrix.push(rowNums)
  }

  return {
    factors: [...factors],
    windowDays: betaWindow,
    cells: betaCells,
    matrix: betaMatrix
  }
}

export function computeMacroBetas(
  assets: readonly string[],
  assetReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>,
  factorReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>,
  betaWindow = 60
) {
  return computeFactorBetas(
    assets,
    assetReturnMaps,
    factorReturnMaps,
    QUANT_MACRO_FACTORS,
    betaWindow
  )
}

export function computeInstStressBetas(
  assets: readonly string[],
  assetReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>,
  instStressReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>,
  betaWindow = 60
) {
  return computeFactorBetas(
    assets,
    assetReturnMaps,
    instStressReturnMaps,
    QUANT_INST_STRESS_FACTORS,
    betaWindow
  )
}

export function computeStockBondBeta(
  seriesMap: SeriesMap,
  es1Map: ReadonlyMap<string, number>,
  factorReturnMaps: ReadonlyMap<string, ReadonlyMap<string, number>>
): StockBondBetaResult {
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

  return {
    beta60d,
    beta252d,
    realYieldBeta60d,
    breakevenCorr60d,
    regime: sbRegime,
    summaryId:
      sbRegime === "INFLATION_SUPPLY"
        ? "Obligasi bergerak searah saham (β > 0): rezim inflasi atau kejutan pasokan membuat obligasi kehilangan fungsi pelindung."
        : sbRegime === "GROWTH_HEDGE"
          ? "Obligasi bergerak berlawanan arah saham (β < 0): rezim pertumbuhan atau kejutan permintaan membuat obligasi berfungsi sebagai lindung nilai."
          : "Korelasi saham-obligasi netral; sensitivitas durasi terhadap ekuitas sedang transisi.",
    summaryEn:
      sbRegime === "INFLATION_SUPPLY"
        ? "Bonds sell off alongside equities (β > 0): inflation or supply regime where duration loses hedge efficacy."
        : sbRegime === "GROWTH_HEDGE"
          ? "Bonds rally when equities drop (β < 0): demand or growth regime where duration acts as a portfolio hedge."
          : "Stock-bond beta is near neutral; cross-asset duration hedging regime is in transition."
  }
}

export function computeGoldSafeHavenParadox(
  seriesMap: SeriesMap,
  assets: readonly string[],
  w20: readonly (readonly (number | null)[])[],
  w60: readonly (readonly (number | null)[])[],
  w252: readonly (readonly (number | null)[])[]
): GoldSafeHavenParadoxResult {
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

  return {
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
}
