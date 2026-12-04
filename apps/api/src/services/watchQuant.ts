import { clearWatchQuantCorrelationCache } from "./watchQuantAnalytics"
import { clearWatchQuantWorkbenchCache } from "./watchQuantWorkbench"

export {
  getWatchQuantRevisions,
  getWatchQuantWorkbench,
  loadRealtimeSeriesMap,
  postWatchQuantFormula,
  postWatchQuantPortfolioStress
} from "./watchQuantWorkbench"

export {
  enrichCorrelationWithDiagnostics2025,
  getWatchQuantCorrelation,
  getWatchQuantLeadLag,
  postWatchQuantAnalogues,
  resolveLeadLagSeriesCandidates,
  type EnrichedCrossAssetQuantResult,
  type WatchQuantLeadLagResponse
} from "./watchQuantAnalytics"

export {
  assertQuantApiScope,
  createWatchApiToken,
  listWatchApiTokens,
  MAX_ACTIVE_API_TOKENS_PER_USER,
  resolveQuantApiAuth,
  revokeWatchApiToken,
  validateQuantApiScopes,
  type QuantApiAuthContext
} from "./watchQuantTokens"

export {
  getQuantV1Export,
  getQuantV1Pit,
  getQuantV1Series,
  MAX_EXPORT_ROWS,
  parseQuantV1Ids
} from "./watchQuantV1"

export function clearWatchQuantCache(): void {
  clearWatchQuantCorrelationCache()
  clearWatchQuantWorkbenchCache()
}
