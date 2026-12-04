import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import {
  alignTwoReturnMaps,
  buildFactorReturnMaps,
  meanOf,
  olsBeta,
  quantileSorted,
  QUANT_MACRO_FACTORS,
  resolveSeries,
  roundTo,
  stdOf,
  toReturnMap,
  type QuantMacroFactor
} from "./watchQuantMatrix"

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
