import { Effect } from "effect"
import {
  ValidationError,
  WATCH_INSTITUTIONAL_TRIGGER_KEYS,
  type WatchAlertChannel,
  type WatchAlertDirection,
  type WatchAlertRuleConfig,
  type WatchAlertRuleType,
  type WatchAlertSeverity
} from "@phark/shared"

export const ALLOWED_ALERT_RULE_TYPES = new Set<WatchAlertRuleType>([
  "ASSET_SCORE_CROSS",
  "REGIME_SHIFT",
  "RISK_GATE_FLIP",
  "EVENT_COUNTDOWN",
  "CUSTOM_THRESHOLD",
  "SERIES_THRESHOLD",
  "INSTITUTIONAL_TRIGGER"
])

export const ALLOWED_ALERT_DIRECTIONS = new Set<WatchAlertDirection>([
  "above",
  "below",
  "change",
  "gt",
  "lt",
  "z_gt",
  "z_lt",
  "pct_change_gt"
])

export const ALLOWED_SERIES_DIRECTIONS = new Set<WatchAlertDirection>([
  "above",
  "below",
  "gt",
  "lt",
  "z_gt",
  "z_lt",
  "pct_change_gt"
])

export const ALLOWED_ALERT_CHANNELS = new Set<WatchAlertChannel>([
  "in_app",
  "telegram",
  "discord",
  "all"
])

const ALLOWED_TRIGGER_KEYS = new Set<string>(WATCH_INSTITUTIONAL_TRIGGER_KEYS)
const ALLOWED_SEVERITIES = new Set<WatchAlertSeverity>(["info", "warn", "critical"])
const SERIES_ID_RE = /^[A-Z][A-Z0-9_]*:[A-Z0-9_.-]+$/

export function normalizeAlertRuleSymbol(
  ruleType: WatchAlertRuleType,
  rawSymbol: string | null | undefined
): Effect.Effect<string | null, ValidationError> {
  return Effect.gen(function* () {
    const trimmed = rawSymbol?.trim() ?? ""
    if (!trimmed) {
      if (ruleType === "SERIES_THRESHOLD") {
        return yield* Effect.fail(
          new ValidationError({
            message: "seriesId (symbol) is required for SERIES_THRESHOLD rules",
            field: "symbol"
          })
        )
      }
      return null
    }
    if (trimmed.length > 80) {
      return yield* Effect.fail(
        new ValidationError({ message: "Symbol must be <= 80 characters", field: "symbol" })
      )
    }
    if (ruleType === "INSTITUTIONAL_TRIGGER") {
      const lower = trimmed.toLowerCase()
      if (!ALLOWED_TRIGGER_KEYS.has(lower)) {
        return yield* Effect.fail(
          new ValidationError({
            message: `Unsupported institutional trigger key: ${rawSymbol}`,
            field: "symbol"
          })
        )
      }
      return lower
    }
    const upper = trimmed.toUpperCase()
    if (ruleType === "SERIES_THRESHOLD" && !SERIES_ID_RE.test(upper)) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Invalid seriesId format for SERIES_THRESHOLD: ${rawSymbol}`,
          field: "symbol"
        })
      )
    }
    return upper
  })
}

export function sanitizeAlertRuleConfig(
  raw: unknown
): Effect.Effect<WatchAlertRuleConfig | null, ValidationError> {
  return Effect.gen(function* () {
    if (raw === undefined || raw === null) return null
    if (typeof raw !== "object" || Array.isArray(raw)) {
      return yield* Effect.fail(
        new ValidationError({ message: "configJson must be an object", field: "configJson" })
      )
    }
    const rec = raw as Record<string, unknown>
    const out: {
      window?: number
      lookback?: number
      cooldownHours?: number
      severity?: WatchAlertSeverity
    } = {}

    if (rec.window !== undefined && rec.window !== null) {
      if (typeof rec.window !== "number" || !Number.isFinite(rec.window) || rec.window < 10 || rec.window > 1000) {
        return yield* Effect.fail(
          new ValidationError({ message: "configJson.window must be between 10 and 1000", field: "configJson" })
        )
      }
      out.window = Math.floor(rec.window)
    }

    if (rec.lookback !== undefined && rec.lookback !== null) {
      if (typeof rec.lookback !== "number" || !Number.isFinite(rec.lookback) || rec.lookback < 1 || rec.lookback > 252) {
        return yield* Effect.fail(
          new ValidationError({ message: "configJson.lookback must be between 1 and 252", field: "configJson" })
        )
      }
      out.lookback = Math.floor(rec.lookback)
    }

    if (rec.cooldownHours !== undefined && rec.cooldownHours !== null) {
      if (
        typeof rec.cooldownHours !== "number" ||
        !Number.isFinite(rec.cooldownHours) ||
        rec.cooldownHours < 0 ||
        rec.cooldownHours > 720
      ) {
        return yield* Effect.fail(
          new ValidationError({
            message: "configJson.cooldownHours must be between 0 and 720",
            field: "configJson"
          })
        )
      }
      out.cooldownHours = rec.cooldownHours
    }

    if (rec.severity !== undefined && rec.severity !== null) {
      const sev = typeof rec.severity === "string" ? (rec.severity.trim().toLowerCase() as WatchAlertSeverity) : null
      if (!sev || !ALLOWED_SEVERITIES.has(sev)) {
        return yield* Effect.fail(
          new ValidationError({
            message: "configJson.severity must be 'info', 'warn', or 'critical'",
            field: "configJson"
          })
        )
      }
      out.severity = sev
    }

    return Object.keys(out).length > 0 ? out : null
  })
}
