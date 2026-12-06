import type { SeriesMap } from "./watchCalcEngine"
import {
  buildFactorReturnMaps,
  buildInstStressFactorReturnMaps,
  computeMultivariateRidgeMacroBetas,
  QUANT_CORE_ASSETS,
  QUANT_SPILLOVER_HUBS,
  resolveSeries,
  toReturnMap,
  type MacroFactorBetaCell,
  type MultivariateMacroBetasResult
} from "./watchQuantMatrix"
import {
  computeCorrelationMatrices,
  computeGoldSafeHavenParadox,
  computeInstStressBetas,
  computeMacroBetas,
  computeStockBondBeta,
  type CorrelationRegimeBreak,
  type GoldSafeHavenParadoxResult,
  type StockBondBetaResult
} from "./watchQuantCorrelation"
import {
  computeDieboldYilmaz,
  computeSystemicRisk,
  type AbsorptionRatioResult,
  type DieboldYilmazSpilloverResult,
  type TurbulenceResult
} from "./watchQuantSystemic"

export {
  classifyGoldSafeHavenParadox,
  type CorrelationRegimeBreak,
  type GoldParadoxSeverity,
  type GoldParadoxStatus,
  type GoldSafeHavenParadoxResult,
  type StockBondBetaResult
} from "./watchQuantCorrelation"

export {
  type AbsorptionRatioResult,
  type DieboldYilmazSpilloverResult,
  type TurbulenceResult
} from "./watchQuantSystemic"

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
  readonly multivariateMacroBetas: MultivariateMacroBetasResult
  readonly instStressBetas?: {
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

export function computeCrossAssetQuant(seriesMap: SeriesMap): CrossAssetQuantResult {
  const assets = [...QUANT_CORE_ASSETS]
  const assetReturnMaps = new Map<string, Map<string, number>>()
  let latestAsOf: string | null = null

  for (const sym of assets) {
    const pts = resolveSeries(seriesMap, [`PRICE:${sym}`, sym])
    const rMap = toReturnMap(pts, "pct", { weekdaysOnly: true })
    assetReturnMaps.set(sym, rMap)
    for (const d of rMap.keys()) {
      if (!latestAsOf || d > latestAsOf) latestAsOf = d
    }
  }

  const correlations = computeCorrelationMatrices(assets, assetReturnMaps)
  const factorReturnMaps = buildFactorReturnMaps(seriesMap)
  const instStressReturnMaps = buildInstStressFactorReturnMaps(seriesMap)
  const macroBetas = computeMacroBetas(assets, assetReturnMaps, factorReturnMaps, 60)
  const multivariateMacroBetas = computeMultivariateRidgeMacroBetas(
    assets,
    assetReturnMaps,
    factorReturnMaps,
    { windowDays: 60, lambda: 1e-6 }
  )
  const instStressBetas = computeInstStressBetas(assets, assetReturnMaps, instStressReturnMaps, 60)
  const stockBondBeta = computeStockBondBeta(seriesMap, assetReturnMaps.get("ES1")!, factorReturnMaps)
  const goldSafeHavenParadox = computeGoldSafeHavenParadox(
    seriesMap,
    assets,
    correlations.w20,
    correlations.w60,
    correlations.w252
  )
  const systemicRisk = computeSystemicRisk(assets, assetReturnMaps)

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
    correlations,
    macroBetas,
    multivariateMacroBetas,
    instStressBetas,
    stockBondBeta,
    goldSafeHavenParadox,
    systemicRisk,
    spillover
  }
}
