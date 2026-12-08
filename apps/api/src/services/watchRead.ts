import { clearWatchCatalogCache } from "./watchReadCatalog"
import { clearWatchFlowCache } from "./watchReadFlow"
import { clearWatchMacroCache } from "./watchReadMacro"

export {
  clampSafeLimit,
  computeSeriesRangeStart,
  MAX_PREFERENCES_LAYOUT_BYTES,
  MAX_PREFERENCES_WATCHLIST_LENGTH,
  MAX_SERIES_BATCH_IDS,
  MAX_SERIES_BATCH_POINTS,
  nextIsoDate,
  normalizeSeriesRange,
  parseBatchSeriesIds,
  parseIsoDateParam,
  roundPrice,
  validateWatchPreferencesPatch,
  WATCH_SERIES_RANGES,
  type WatchCatalogAssetItem,
  type WatchCatalogDomainSummary,
  type WatchCatalogGroup,
  type WatchCatalogResponse,
  type WatchCatalogSeriesItem,
  type WatchFinraDailyRollupPoint,
  type WatchSeriesBatchItem,
  type WatchSeriesBatchResponse,
  type WatchSeriesRange
} from "./watchReadHelpers"

export {
  getUserWatchPreferences,
  getWatchAudit,
  getWatchBootstrap,
  getWatchImpact,
  getWatchResearch,
  upsertUserWatchPreferences
} from "./watchReadBootstrap"

export { getWatchMacro, getWatchPillarLineage } from "./watchReadMacro"

export {
  buildFinraDailyRollup,
  getWatchFlowDomain,
  getWatchNewsIntel,
  getWatchSeriesBatch,
  getWatchSeriesHistory
} from "./watchReadFlow"

export { assembleWatchCatalog, getWatchCatalog } from "./watchReadCatalog"

export {
  getWatchDecisionSheet,
  getWatchFairValue,
  getWatchGexCta,
  getWatchMacroExpansion,
  postWatchCroPortfolioRisk,
  type OpenCrmTradeLike,
  type PostCroPortfolioRiskRequest
} from "./watchQuantCro"

export function clearWatchReadCache(): void {
  clearWatchMacroCache()
  clearWatchCatalogCache()
  clearWatchFlowCache()
}
