export {
  createWatchAlertRule,
  deleteWatchAlertRule,
  ensureWatchAlertReadsTable,
  getWatchAlertHistory,
  isExternalAlertChannel,
  listWatchAlertRules,
  listWatchAlerts,
  markWatchAlertsRead,
  MAX_ALERT_RULES_PER_USER,
  resolveAlertReadAtForUser,
  updateWatchAlertRule
} from "./watchAlertsRules"

export {
  detectIngestAlertEvents,
  dispatchAlertSafely,
  evaluateAndLogIngestAlerts,
  evaluateWatchIngestAlerts,
  extractRegimeState,
  sendTestWatchAlert,
  type PendingAlertInsert
} from "./watchAlertsEvaluator"

export {
  buildCountdownDedupKey,
  evaluateUpcomingEventCountdownAlerts,
  selectCountdownAlertsToFire,
  type CalendarDomainRowLike,
  type CountdownHistoryRowLike,
  type PendingCountdownAlert
} from "./watchAlertsCountdown"

export {
  buildSeriesThresholdDedupKey,
  computeCausalZScoreAt,
  evaluateAndLogSeriesThresholdAlerts,
  evaluateSeriesThresholdRules,
  extractRuleIdFromSeriesDedupKey,
  type PendingSeriesAlert,
  type SeriesHistoryPoint,
  type SeriesThresholdRuleLike
} from "./watchAlertsSeriesEvaluator"

export {
  buildPendingInstitutionalAlerts,
  detectInstitutionalTriggerTransitions,
  evaluateAndLogInstitutionalTriggerAlerts,
  INSTITUTIONAL_ALERT_DEFAULTS,
  isQuarterEndOrTaxDate,
  type DetectedInstitutionalTrigger,
  type InstitutionalAlertRuleLike,
  type PendingInstitutionalAlert
} from "./watchAlertsInstitutionalEvaluator"

export {
  buildBookAwareDedupKey,
  detectBookAwareAlerts,
  evaluateAndLogBookAwareAlerts,
  extractSystemicDeltaArZ,
  matchesRecentBookAlertCooldown,
  type BookAwareAlertReason,
  type BookAwareOpenTradeRow,
  type PendingBookAwareAlert,
  type RecentBookAlertHistoryRow
} from "./watchAlertsBookAware"
