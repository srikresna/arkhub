import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import { normalizeCrmSymbolWithSign } from "./watchCanonicalSizing"
import type { MultivariateMacroBetasResult } from "./watchQuantRidge"
import {
  alignTwoReturnMaps,
  buildFactorReturnMaps,
  buildInstStressFactorReturnMaps,
  isWeekdayIsoDate,
  meanOf,
  olsBeta,
  quantileSorted,
  QUANT_INST_STRESS_FACTORS,
  QUANT_MACRO_FACTORS,
  resolveSeries,
  roundTo,
  stdOf,
  toReturnMap,
  type QuantStressShockFactor
} from "./watchQuantMatrix"

const SEVEN_DAY_CRYPTO_SYMBOLS = new Set<string>([
  "BTC",
  "ETH",
  "SOL",
  "BTCUSD",
  "ETHUSD",
  "SOLUSD",
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "XRPUSD",
  "BNBUSD",
  "ADAUSD",
  "DOGEUSD"
])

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
  readonly netInstStressBetas?: Readonly<Record<string, number>>
  readonly parametricShocks: readonly PortfolioShockScenario[]
  readonly historicalEpisodes: readonly PortfolioEpisodeReplay[]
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
  },
  {
    id: "2019_repo_spike",
    label: "2019 Repo Funding Spike",
    startDate: "2019-09-12",
    endDate: "2019-09-25",
    proxyReturns: {
      ES1: -0.8,
      NQ1: -1.5,
      YM1: -0.7,
      XAUUSD: 0.9,
      XAGUSD: -0.6,
      HG1: -1.8,
      CL1: 2.5,
      BZ1: 3.2,
      DXY: 0.6,
      EURUSD: -0.7,
      GBPUSD: 0.2,
      USDJPY: -0.4,
      BTCUSD: -18.5,
      ETHUSD: -6.5
    }
  },
  {
    id: "2025_tariff_basis_shock",
    label: "2025 Tariff & Basis Shock",
    startDate: "2025-04-02",
    endDate: "2025-04-11",
    proxyReturns: {
      ES1: -5.4,
      NQ1: -4.8,
      YM1: -4.9,
      XAUUSD: 3.2,
      XAGUSD: -4.6,
      HG1: -10.5,
      CL1: -14.2,
      BZ1: -13.5,
      DXY: -3.8,
      EURUSD: 4.8,
      GBPUSD: 0.9,
      USDJPY: -3.9,
      BTCUSD: -2.2,
      ETHUSD: -14.5
    }
  }
]

function isMultivariateMacroBetasResult(
  input: unknown
): input is MultivariateMacroBetasResult {
  return (
    Boolean(input) &&
    typeof input === "object" &&
    "matrix" in (input as Record<string, unknown>) &&
    Array.isArray((input as MultivariateMacroBetasResult).matrix) &&
    Array.isArray((input as MultivariateMacroBetasResult).assets) &&
    Array.isArray((input as MultivariateMacroBetasResult).factors)
  )
}

export function buildMacroBetaLookupFromMultivariate(
  mb: MultivariateMacroBetasResult
): Readonly<Record<string, Readonly<Record<string, number | null>>>> {
  const out: Record<string, Record<string, number | null>> = {}
  for (let r = 0; r < mb.assets.length; r += 1) {
    const mapped = normalizeCrmSymbolWithSign(mb.assets[r]!)
    const row = mb.matrix[r] ?? []
    const factorMap: Record<string, number | null> = {}
    for (let c = 0; c < mb.factors.length; c += 1) {
      const val = row[c]
      factorMap[mb.factors[c]!] =
        typeof val === "number" && Number.isFinite(val) ? val * mapped.sign : null
    }
    out[mapped.asset] = factorMap
  }
  return out
}

function normalizeMacroBetasInput(
  input:
    | Readonly<Record<string, Readonly<Record<string, number | null>>>>
    | MultivariateMacroBetasResult
    | undefined
): Readonly<Record<string, Readonly<Record<string, number | null>>>> | undefined {
  if (!input) return undefined
  if (isMultivariateMacroBetasResult(input)) {
    return buildMacroBetaLookupFromMultivariate(input)
  }
  const out: Record<string, Record<string, number | null>> = {}
  for (const [rawSym, factorRow] of Object.entries(input)) {
    const mapped = normalizeCrmSymbolWithSign(rawSym)
    const normalizedRow: Record<string, number | null> = { ...(out[mapped.asset] ?? {}) }
    for (const [factor, val] of Object.entries(factorRow ?? {})) {
      normalizedRow[factor] =
        typeof val === "number" && Number.isFinite(val) ? val * mapped.sign : null
    }
    out[mapped.asset] = normalizedRow
  }
  return out
}

export function normalizeStressPositions(
  weightsInput: Readonly<Record<string, number>> | readonly PortfolioPositionInput[]
): readonly { readonly symbol: string; readonly weight: number }[] {
  const rawEntries: { readonly symbol: string; readonly weight: number }[] = Array.isArray(weightsInput)
    ? weightsInput.map((p) => ({
        symbol: String(p.symbol ?? "").trim().toUpperCase(),
        weight: Number(p.weight)
      }))
    : Object.entries(weightsInput).map(([symbol, weight]) => ({
        symbol: symbol.trim().toUpperCase(),
        weight: Number(weight)
      }))

  const aggregated = new Map<string, number>()
  for (const entry of rawEntries) {
    if (!entry.symbol || !Number.isFinite(entry.weight) || Math.abs(entry.weight) <= 1e-9) {
      continue
    }
    const mapped = normalizeCrmSymbolWithSign(entry.symbol)
    const prev = aggregated.get(mapped.asset) ?? 0
    aggregated.set(mapped.asset, prev + entry.weight * mapped.sign)
  }

  const out: { readonly symbol: string; readonly weight: number }[] = []
  for (const [symbol, weight] of aggregated.entries()) {
    if (Math.abs(weight) > 1e-9) {
      out.push({ symbol, weight: roundTo(weight, 6) })
    }
  }
  return out
}

export function computePortfolioStress(
  weightsInput: Readonly<Record<string, number>> | readonly PortfolioPositionInput[],
  seriesMap: SeriesMap,
  macroBetasInput?:
    | Readonly<Record<string, Readonly<Record<string, number | null>>>>
    | MultivariateMacroBetasResult
): PortfolioStressResult {
  const posList = normalizeStressPositions(weightsInput)
  const resolvedMacroBetas = normalizeMacroBetasInput(macroBetasInput)

  const grossExposure = roundTo(
    posList.reduce((acc, p) => acc + Math.abs(p.weight), 0),
    4
  )
  const netExposure = roundTo(
    posList.reduce((acc, p) => acc + p.weight, 0),
    4
  )

  const assetPriceMaps = new Map<string, readonly SeriesPoint[]>()
  for (const p of posList) {
    const pts = resolveSeries(seriesMap, [`PRICE:${p.symbol}`, p.symbol])
    assetPriceMaps.set(p.symbol, pts)
  }

  const allPositionsCrypto =
    posList.length > 0 && posList.every((p) => SEVEN_DAY_CRYPTO_SYMBOLS.has(p.symbol))
  const hasWeekendCryptoBars =
    allPositionsCrypto &&
    posList.some((p) => (assetPriceMaps.get(p.symbol) ?? []).some((pt) => !isWeekdayIsoDate(pt[0])))
  const isSevenDayCryptoPortfolio = allPositionsCrypto && hasWeekendCryptoBars

  const portRetMaps = new Map<string, Map<string, number>>()
  const weekdayAssetRetMaps = new Map<string, Map<string, number>>()
  for (const p of posList) {
    const pts = assetPriceMaps.get(p.symbol) ?? []
    const wdMap = toReturnMap(pts, "pct", { weekdaysOnly: true })
    weekdayAssetRetMaps.set(p.symbol, wdMap)
    portRetMaps.set(p.symbol, isSevenDayCryptoPortfolio ? toReturnMap(pts, "pct") : wdMap)
  }

  const allDates = new Set<string>()
  for (const rMap of portRetMaps.values()) {
    for (const d of rMap.keys()) allDates.add(d)
  }
  const sortedDates = Array.from(allDates).sort()

  const strictReturns: number[] = []
  const fallbackReturns: number[] = []
  for (const d of sortedDates) {
    let dayRet = 0
    let matchedWeight = 0
    for (const p of posList) {
      const r = portRetMaps.get(p.symbol)?.get(d)
      if (r !== undefined) {
        dayRet += p.weight * r
        matchedWeight += Math.abs(p.weight)
      }
    }
    if (grossExposure > 0 && matchedWeight >= grossExposure - 1e-9) {
      strictReturns.push(dayRet)
    }
    if (grossExposure > 0 && matchedWeight >= grossExposure * 0.5) {
      fallbackReturns.push(dayRet)
    }
  }
  const portReturns = strictReturns.length >= 20 ? strictReturns : fallbackReturns

  const annualizationDays = isSevenDayCryptoPortfolio ? 365 : 252
  const recentPort = portReturns.slice(-annualizationDays)
  const dailyStd = recentPort.length >= 10 ? stdOf(recentPort, true) : null
  const dailyMean = recentPort.length >= 10 ? meanOf(recentPort) : null
  const annualizedVolPct =
    dailyStd !== null ? roundTo(dailyStd * Math.sqrt(annualizationDays), 2) : null

  const unleveredLongOnlySpot =
    posList.length > 0 &&
    posList.every((p) => p.weight >= -1e-9) &&
    grossExposure > 0 &&
    grossExposure <= 1 + 1e-9
  const boundLossPct = (rawLoss: number): number => {
    const nonNeg = Math.max(0, rawLoss)
    return roundTo(unleveredLongOnlySpot ? Math.min(99.9, nonNeg) : nonNeg, 3)
  }

  const sortedRet = [...recentPort].sort((a, b) => a - b)
  const q05 = quantileSorted(sortedRet, 0.05)
  const q01 = quantileSorted(sortedRet, 0.01)
  const historicalVar95Pct = sortedRet.length >= 10 && q05 !== null ? boundLossPct(-q05) : null
  const historicalVar99Pct = sortedRet.length >= 10 && q01 !== null ? boundLossPct(-q01) : null

  const tail95 = sortedRet.slice(0, Math.max(1, Math.ceil(sortedRet.length * 0.05)))
  const tail99 = sortedRet.slice(0, Math.max(1, Math.ceil(sortedRet.length * 0.01)))
  const historicalEs95Pct = sortedRet.length >= 10 ? boundLossPct(-meanOf(tail95)) : null
  const historicalEs99Pct = sortedRet.length >= 10 ? boundLossPct(-meanOf(tail99)) : null

  const z95 = 1.6448536
  const z99 = 2.3263479
  const esFactor95 = 2.0627128
  const esFactor99 = 2.6652142
  const parametricVar95Pct =
    dailyStd !== null && dailyMean !== null ? boundLossPct(-(dailyMean - z95 * dailyStd)) : null
  const parametricVar99Pct =
    dailyStd !== null && dailyMean !== null ? boundLossPct(-(dailyMean - z99 * dailyStd)) : null
  const parametricEs95Pct =
    dailyStd !== null && dailyMean !== null ? boundLossPct(-(dailyMean - esFactor95 * dailyStd)) : null
  const parametricEs99Pct =
    dailyStd !== null && dailyMean !== null ? boundLossPct(-(dailyMean - esFactor99 * dailyStd)) : null

  const factorMaps = buildFactorReturnMaps(seriesMap)
  const instStressFactorMaps = buildInstStressFactorReturnMaps(seriesMap)
  const perAssetFactorBeta: Record<string, Record<string, number>> = {}
  const netMacroBetas: Record<string, number> = {}
  const netInstStressBetas: Record<string, number> = {}
  for (const f of QUANT_MACRO_FACTORS) netMacroBetas[f] = 0
  for (const f of QUANT_INST_STRESS_FACTORS) netInstStressBetas[f] = 0

  for (const p of posList) {
    perAssetFactorBeta[p.symbol] = {}
    const aMap = weekdayAssetRetMaps.get(p.symbol)!
    for (const f of QUANT_MACRO_FACTORS) {
      const provided = resolvedMacroBetas?.[p.symbol]?.[f]
      let betaVal = typeof provided === "number" && Number.isFinite(provided) ? provided : null
      if (betaVal === null) {
        const fMap = factorMaps.get(f)!
        const aligned = alignTwoReturnMaps(aMap, fMap, 120)
        betaVal = olsBeta(aligned.xs, aligned.ys).beta ?? 0
      }
      perAssetFactorBeta[p.symbol]![f] = betaVal
      netMacroBetas[f] = roundTo(netMacroBetas[f]! + p.weight * betaVal, 4)
    }
    for (const f of QUANT_INST_STRESS_FACTORS) {
      const provided = resolvedMacroBetas?.[p.symbol]?.[f]
      let betaVal = typeof provided === "number" && Number.isFinite(provided) ? provided : null
      if (betaVal === null) {
        const fMap = instStressFactorMaps.get(f) ?? new Map<string, number>()
        const aligned = alignTwoReturnMaps(aMap, fMap, 120)
        betaVal = olsBeta(aligned.xs, aligned.ys).beta ?? 0
      }
      perAssetFactorBeta[p.symbol]![f] = betaVal
      netInstStressBetas[f] = roundTo(netInstStressBetas[f]! + p.weight * betaVal, 4)
    }
  }

  const vixSeries = resolveSeries(seriesMap, ["FRED:VIXCLS"])
  const currentVix = vixSeries.length > 0 ? vixSeries[vixSeries.length - 1]![1] : 20
  const vixShockDelta = Math.max(2, 35 - currentVix)

  const moveSeries = resolveSeries(seriesMap, ["YAHOO:MOVE"])
  const currentMove = moveSeries.length > 0 ? moveSeries[moveSeries.length - 1]![1] : 100
  const moveShockDelta = Math.max(10, 140 - currentMove)

  const cor1mSeries = resolveSeries(seriesMap, ["CBOE:COR1M"])
  const currentCor1m = cor1mSeries.length > 0 ? cor1mSeries[cor1mSeries.length - 1]![1] : 25
  const cor1mShockDelta = Math.max(10, 70 - currentCor1m)

  const shockDefs: readonly {
    readonly id: string
    readonly label: string
    readonly shockDesc: string
    readonly factor: QuantStressShockFactor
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
    },
    {
      id: "ofr_fsi_plus_2",
      label: "OFR FSI +2.0",
      shockDesc: "OFR Financial Stress Index jumps +2.0 stress units",
      factor: "OFR_FSI",
      delta: 2.0
    },
    {
      id: "move_to_140",
      label: "MOVE -> 140",
      shockDesc: `Bond implied volatility (MOVE) spikes to 140 (+${roundTo(moveShockDelta, 1)} pts)`,
      factor: "MOVE",
      delta: moveShockDelta
    },
    {
      id: "cor1m_spike_70",
      label: "COR1M -> 70",
      shockDesc: `S&P 500 1M implied correlation spikes to 70 (+${roundTo(cor1mShockDelta, 1)} pts)`,
      factor: "COR1M",
      delta: cor1mShockDelta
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
        const rMap = toReturnMap(pts, "pct", { weekdaysOnly: !isSevenDayCryptoPortfolio })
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
        equity = Math.max(0, equity * (1 + dr / 100))
        if (equity > peak) peak = equity
        const dd = peak > 0 ? ((equity - peak) / peak) * 100 : -100
        if (dd < maxDd) maxDd = dd
        if (equity <= 0) break
      }
    } else {
      maxDd = Math.max(-100, Math.min(0, portRet * 1.15))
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
    netInstStressBetas,
    parametricShocks,
    historicalEpisodes
  }
}
