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
