export {
  invertMatrix,
  QUANT_CORE_ASSETS,
  QUANT_MACRO_FACTORS,
  QUANT_SPILLOVER_HUBS,
  symmetricEigenvalues,
  type MacroFactorBetaCell,
  type QuantCoreAsset,
  type QuantMacroFactor,
  type QuantSpilloverHub
} from "./watchQuantMatrix"

export {
  computeRegimeAnalogues,
  REGIME_ANALOGUE_VECTOR_DIM,
  type AssetForwardSummary,
  type ForwardFanPoint,
  type ForwardHorizonStats,
  type PitArchivePoint,
  type RegimeAnalogueMatch,
  type RegimeAnalogueMetric,
  type RegimeAnalogueOptions,
  type RegimeAnalogueResult
} from "./watchQuantAnalogues"

export {
  classifyGoldSafeHavenParadox,
  computeCrossAssetQuant,
  type AbsorptionRatioResult,
  type CorrelationRegimeBreak,
  type CrossAssetQuantResult,
  type DieboldYilmazSpilloverResult,
  type GoldParadoxSeverity,
  type GoldParadoxStatus,
  type GoldSafeHavenParadoxResult,
  type StockBondBetaResult,
  type TurbulenceResult
} from "./watchQuantCrossAsset"

export {
  computePortfolioStress,
  type PortfolioEpisodeReplay,
  type PortfolioPositionInput,
  type PortfolioShockScenario,
  type PortfolioStressResult
} from "./watchQuantStress"

export {
  computeBestLagCorrelation,
  computeLeadLagCrossCorrelation,
  computeRollingCorrelation,
  detectSeriesChangeMode,
  inverseNormalCdf,
  normalCdf,
  type BestLagResult,
  type LeadLagBest,
  type LeadLagCrossCorrelationResult,
  type LeadLagOptions,
  type LeadLagPoint,
  type LeadLagStepUnit,
  type RollingCorrPoint,
  type SeriesChangeMode
} from "./watchQuantLeadLag"

export {
  evaluateFormulaDsl,
  extractFormulaSeriesIds,
  MAX_FORMULA_AST_NODES,
  MAX_FORMULA_WINDOW_CALLS,
  MAX_FORMULA_WINDOW_SIZE,
  type FormulaDslResult
} from "./watchQuantFormula"
