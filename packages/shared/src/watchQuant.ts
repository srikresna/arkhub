export {
  buildFactorReturnMaps,
  buildInstStressFactorReturnMaps,
  buildSpreadSeries,
  computeMultivariateRidgeMacroBetas,
  invertMatrix,
  isWeekdayIsoDate,
  QUANT_CORE_ASSETS,
  QUANT_INST_STRESS_FACTORS,
  QUANT_MACRO_FACTORS,
  QUANT_SPILLOVER_HUBS,
  simulateWhatIfMacroShock,
  solveLinearSystem,
  symmetricEigenvalues,
  toReturnMap,
  WHAT_IF_SHOCK_PRESETS,
  ZERO_WHAT_IF_SHOCKS,
  type MacroFactorBetaCell,
  type MultivariateMacroBetasResult,
  type QuantCoreAsset,
  type QuantInstStressFactor,
  type QuantMacroFactor,
  type QuantSpilloverHub,
  type QuantStressShockFactor,
  type WhatIfAssetBaseline,
  type WhatIfAssetSimulationRow,
  type WhatIfBaselineContext,
  type WhatIfMappingKind,
  type WhatIfPillarDelta,
  type WhatIfQuadrantCode,
  type WhatIfShockPreset,
  type WhatIfShockSimulationResult,
  type WhatIfShockVector,
  type WhatIfVerdict,
  type WhatIfVetoSwitchState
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

export {
  QUANT_EVENT_STUDY_V2_BUCKET_LABELS,
  QUANT_EVENT_STUDY_V2_TYPES,
  type QuantDivergenceV2Extensions,
  type QuantEventBucketLabelSet,
  type QuantEventStudyV2Type,
  type QuantGliV2Bundle,
  type QuantGliV2SubPillars,
  type QuantInstitutionalStressDiagnostics,
  type QuantInstStressRegimeEntry
} from "./watchQuantWorkbench"
