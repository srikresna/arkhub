import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm"
import {
  DbService,
  watchAlertHistory,
  watchAlertReads,
  watchAlertRules
} from "@phark/db"
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type WatchAlertChannel,
  type WatchAlertDirection,
  type WatchAlertHistoryItem,
  type WatchAlertRuleConfig,
  type WatchAlertRuleItem,
  type WatchAlertRuleType
} from "@phark/shared"
import {
  ALLOWED_ALERT_CHANNELS,
  ALLOWED_ALERT_DIRECTIONS,
  ALLOWED_ALERT_RULE_TYPES,
  ALLOWED_SERIES_DIRECTIONS,
  normalizeAlertRuleSymbol,
  sanitizeAlertRuleConfig
} from "./watchAlertsValidation"

export const MAX_ALERT_RULES_PER_USER = 50
const EXTERNAL_ALERT_CHANNELS = new Set<WatchAlertChannel>(["telegram", "discord", "all"])

export const ensureWatchAlertReadsTable = Effect.gen(function* () {
  const dbService = yield* DbService
  yield* dbService.query(
    (db) =>
      db.execute(sql`
        CREATE TABLE IF NOT EXISTS watch_alert_reads (
          user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          alert_id text NOT NULL REFERENCES watch_alert_history(id) ON DELETE CASCADE,
          read_at timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, alert_id)
        )
      `),
    "ensureWatchAlertReadsTable"
  )
  yield* dbService.query(
    (db) =>
      db.execute(sql`
        CREATE INDEX IF NOT EXISTS watch_alert_reads_alert_idx
        ON watch_alert_reads (alert_id)
      `),
    "ensureWatchAlertReadsAlertIdx"
  )
}).pipe(Effect.withSpan("watch.alerts.ensureReadsTable"))

export function isExternalAlertChannel(channel: WatchAlertChannel): boolean {
  return EXTERNAL_ALERT_CHANNELS.has(channel)
}

export function resolveAlertReadAtForUser(
  row: { readonly userId: string | null; readonly readAt: Date | null },
  userReadAt: Date | null
): Date | null {
  if (row.userId === null) {
    return userReadAt
  }
  return row.readAt ?? userReadAt
}

function toRuleDto(row: typeof watchAlertRules.$inferSelect): WatchAlertRuleItem {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    ruleType: row.ruleType,
    symbol: row.symbol ?? null,
    direction: row.direction,
    threshold: row.threshold ?? null,
    channel: row.channel,
    enabled: row.enabled,
    configJson: row.configJson ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

function toHistoryDto(
  row: typeof watchAlertHistory.$inferSelect,
  userReadAt: Date | null = null
): WatchAlertHistoryItem {
  const effectiveReadAt = resolveAlertReadAtForUser(row, userReadAt)
  return {
    id: row.id,
    userId: row.userId ?? null,
    eventType: row.eventType,
    severity: row.severity,
    symbol: row.symbol ?? null,
    title: row.title,
    detail: row.detail,
    deliveredChannels: Array.isArray(row.deliveredChannels) ? row.deliveredChannels : ["in_app"],
    readAt: effectiveReadAt ? effectiveReadAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}

export function getWatchAlertHistory(
  userId: string,
  options: { readonly limit?: number; readonly type?: string | null } = {}
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const rawLimit =
      typeof options.limit === "number" && Number.isFinite(options.limit)
        ? Math.floor(options.limit)
        : 50
    const limit = Math.max(1, Math.min(200, rawLimit))
    const typeFilter = options.type?.trim()
    const normalizedType =
      typeFilter && typeFilter.toLowerCase() !== "all" ? typeFilter.toUpperCase() : null

    const visibilityCond = or(isNull(watchAlertHistory.userId), eq(watchAlertHistory.userId, userId))
    const listCond = normalizedType
      ? and(visibilityCond, eq(watchAlertHistory.eventType, normalizedType))
      : visibilityCond
    const unreadCond = or(
      and(isNull(watchAlertHistory.userId), isNull(watchAlertReads.readAt)),
      and(
        eq(watchAlertHistory.userId, userId),
        isNull(watchAlertHistory.readAt),
        isNull(watchAlertReads.readAt)
      )
    )

    const [rows, unreadRows] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select({
                alert: watchAlertHistory,
                userReadAt: watchAlertReads.readAt
              })
              .from(watchAlertHistory)
              .leftJoin(
                watchAlertReads,
                and(
                  eq(watchAlertReads.alertId, watchAlertHistory.id),
                  eq(watchAlertReads.userId, userId)
                )
              )
              .where(listCond)
              .orderBy(desc(watchAlertHistory.createdAt))
              .limit(limit),
          "listWatchAlertHistory"
        ),
        dbService.query(
          (db) =>
            db
              .select({ id: watchAlertHistory.id })
              .from(watchAlertHistory)
              .leftJoin(
                watchAlertReads,
                and(
                  eq(watchAlertReads.alertId, watchAlertHistory.id),
                  eq(watchAlertReads.userId, userId)
                )
              )
              .where(unreadCond),
          "countUnreadWatchAlerts"
        )
      ],
      { concurrency: "unbounded" }
    )

    return {
      items: rows.map((r) => toHistoryDto(r.alert, r.userReadAt ?? null)),
      unreadCount: unreadRows.length
    }
  }).pipe(Effect.withSpan("watch.alerts.history"))
}

export const listWatchAlerts = getWatchAlertHistory

export function markWatchAlertsRead(
  userId: string,
  input: { readonly ids?: readonly string[]; readonly all?: boolean }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const now = new Date()

    if (input.all) {
      yield* Effect.all(
        [
          dbService.query(
            (db) =>
              db
                .update(watchAlertHistory)
                .set({ readAt: now })
                .where(and(eq(watchAlertHistory.userId, userId), isNull(watchAlertHistory.readAt))),
            "markAllOwnedWatchAlertsRead"
          ),
          dbService.query(
            (db) =>
              db.execute(sql`
                INSERT INTO watch_alert_reads (user_id, alert_id, read_at)
                SELECT ${userId}, h.id, ${now}
                FROM watch_alert_history h
                LEFT JOIN watch_alert_reads r
                  ON r.alert_id = h.id AND r.user_id = ${userId}
                WHERE h.user_id IS NULL AND r.alert_id IS NULL
                ON CONFLICT (user_id, alert_id) DO NOTHING
              `),
            "markAllBroadcastWatchAlertsRead"
          )
        ],
        { concurrency: "unbounded" }
      )
      return { ok: true as const }
    }

    const ids = Array.from(new Set((input.ids ?? []).map((id) => id.trim()).filter(Boolean)))
    if (ids.length === 0) {
      return { ok: true as const }
    }

    const broadcastRows = yield* dbService.query(
      (db) =>
        db
          .select({ id: watchAlertHistory.id })
          .from(watchAlertHistory)
          .where(and(isNull(watchAlertHistory.userId), inArray(watchAlertHistory.id, ids))),
      "selectBroadcastAlertIdsForRead"
    )

    yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .update(watchAlertHistory)
              .set({ readAt: now })
              .where(and(eq(watchAlertHistory.userId, userId), inArray(watchAlertHistory.id, ids))),
          "markSelectedOwnedWatchAlertsRead"
        ),
        broadcastRows.length > 0
          ? dbService.query(
              (db) =>
                db
                  .insert(watchAlertReads)
                  .values(
                    broadcastRows.map((row) => ({
                      userId,
                      alertId: row.id,
                      readAt: now
                    }))
                  )
                  .onConflictDoNothing(),
              "markSelectedBroadcastWatchAlertsRead"
            )
          : Effect.void
      ],
      { concurrency: "unbounded" }
    )
    return { ok: true as const }
  }).pipe(Effect.withSpan("watch.alerts.markRead"))
}

export function listWatchAlertRules(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const rows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchAlertRules)
          .where(eq(watchAlertRules.userId, userId))
          .orderBy(desc(watchAlertRules.createdAt)),
      "listWatchAlertRules"
    )
    return { rules: rows.map(toRuleDto) }
  }).pipe(Effect.withSpan("watch.alerts.listRules"))
}

export function createWatchAlertRule(
  userId: string,
  input: {
    readonly name: string
    readonly ruleType: string
    readonly symbol?: string | null
    readonly direction?: string | null
    readonly threshold?: number | null
    readonly channel?: string | null
    readonly configJson?: WatchAlertRuleConfig | null
  },
  options: { readonly isAdmin?: boolean } = {}
) {
  return Effect.gen(function* () {
    const name = input.name.trim()
    if (!name || name.length > 120) {
      return yield* Effect.fail(
        new ValidationError({ message: "Rule name must be 1 to 120 characters", field: "name" })
      )
    }

    const ruleType = input.ruleType.trim().toUpperCase() as WatchAlertRuleType
    if (!ALLOWED_ALERT_RULE_TYPES.has(ruleType)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported ruleType: ${input.ruleType}`, field: "ruleType" })
      )
    }

    const defaultDirection: WatchAlertDirection =
      ruleType === "INSTITUTIONAL_TRIGGER" ? "change" : ruleType === "SERIES_THRESHOLD" ? "gt" : "above"
    const direction = (input.direction?.trim().toLowerCase() || defaultDirection) as WatchAlertDirection
    if (!ALLOWED_ALERT_DIRECTIONS.has(direction)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported direction: ${input.direction}`, field: "direction" })
      )
    }
    if (ruleType === "SERIES_THRESHOLD" && !ALLOWED_SERIES_DIRECTIONS.has(direction)) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Unsupported direction for SERIES_THRESHOLD: ${direction}`,
          field: "direction"
        })
      )
    }

    const channel = (input.channel?.trim().toLowerCase() || "in_app") as WatchAlertChannel
    if (!ALLOWED_ALERT_CHANNELS.has(channel)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported channel: ${input.channel}`, field: "channel" })
      )
    }

    if (isExternalAlertChannel(channel) && !options.isAdmin) {
      return yield* Effect.fail(
        new ForbiddenError({ message: "Admin permission required for external alert channels" })
      )
    }

    const symbol = yield* normalizeAlertRuleSymbol(ruleType, input.symbol)
    const configJson = yield* sanitizeAlertRuleConfig(input.configJson)
    const threshold =
      typeof input.threshold === "number" && Number.isFinite(input.threshold)
        ? input.threshold
        : null

    if (
      (ruleType === "ASSET_SCORE_CROSS" ||
        ruleType === "CUSTOM_THRESHOLD" ||
        ruleType === "SERIES_THRESHOLD") &&
      threshold === null
    ) {
      return yield* Effect.fail(
        new ValidationError({
          message: "Numeric threshold is required for threshold rules",
          field: "threshold"
        })
      )
    }

    const dbService = yield* DbService
    const existingActive = yield* dbService.query(
      (db) =>
        db
          .select({ id: watchAlertRules.id })
          .from(watchAlertRules)
          .where(and(eq(watchAlertRules.userId, userId), eq(watchAlertRules.enabled, true))),
      "countActiveWatchAlertRules"
    )
    if (existingActive.length >= MAX_ALERT_RULES_PER_USER) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Maximum ${MAX_ALERT_RULES_PER_USER} active alert rules allowed per user`,
          field: "rules"
        })
      )
    }

    const id = randomUUID()
    const now = new Date()

    const [inserted] = yield* dbService.query(
      (db) =>
        db
          .insert(watchAlertRules)
          .values({
            id,
            userId,
            name,
            ruleType,
            symbol,
            direction,
            threshold,
            channel,
            enabled: true,
            configJson,
            createdAt: now,
            updatedAt: now
          })
          .returning(),
      "createWatchAlertRule"
    )

    return { rule: toRuleDto(inserted!) }
  }).pipe(Effect.withSpan("watch.alerts.createRule"))
}

export function updateWatchAlertRule(
  userId: string,
  ruleId: string,
  input: {
    readonly name?: string
    readonly symbol?: string | null
    readonly direction?: string | null
    readonly threshold?: number | null
    readonly channel?: string | null
    readonly enabled?: boolean
    readonly configJson?: WatchAlertRuleConfig | null
  },
  options: { readonly isAdmin?: boolean } = {}
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [existing] = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchAlertRules)
          .where(and(eq(watchAlertRules.id, ruleId), eq(watchAlertRules.userId, userId))),
      "getWatchAlertRuleForUpdate"
    )

    if (!existing) {
      return yield* Effect.fail(new NotFoundError({ resource: "WatchAlertRule", id: ruleId }))
    }

    const nextName = input.name !== undefined ? input.name.trim() : existing.name
    if (!nextName || nextName.length > 120) {
      return yield* Effect.fail(
        new ValidationError({ message: "Rule name must be 1 to 120 characters", field: "name" })
      )
    }

    const nextDirection =
      input.direction !== undefined
        ? ((input.direction?.trim().toLowerCase() || "above") as WatchAlertDirection)
        : existing.direction
    if (!ALLOWED_ALERT_DIRECTIONS.has(nextDirection)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported direction: ${input.direction}`, field: "direction" })
      )
    }
    if (existing.ruleType === "SERIES_THRESHOLD" && !ALLOWED_SERIES_DIRECTIONS.has(nextDirection)) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Unsupported direction for SERIES_THRESHOLD: ${nextDirection}`,
          field: "direction"
        })
      )
    }

    const nextChannel =
      input.channel !== undefined
        ? ((input.channel?.trim().toLowerCase() || "in_app") as WatchAlertChannel)
        : existing.channel
    if (!ALLOWED_ALERT_CHANNELS.has(nextChannel)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported channel: ${input.channel}`, field: "channel" })
      )
    }

    if (isExternalAlertChannel(nextChannel) && !options.isAdmin) {
      return yield* Effect.fail(
        new ForbiddenError({ message: "Admin permission required for external alert channels" })
      )
    }

    const nextSymbol =
      input.symbol !== undefined
        ? yield* normalizeAlertRuleSymbol(existing.ruleType, input.symbol)
        : existing.symbol

    const nextConfigJson =
      input.configJson !== undefined
        ? yield* sanitizeAlertRuleConfig(input.configJson)
        : (existing.configJson ?? null)

    const nextThreshold =
      input.threshold !== undefined
        ? typeof input.threshold === "number" && Number.isFinite(input.threshold)
          ? input.threshold
          : null
        : existing.threshold

    if (
      (existing.ruleType === "ASSET_SCORE_CROSS" ||
        existing.ruleType === "CUSTOM_THRESHOLD" ||
        existing.ruleType === "SERIES_THRESHOLD") &&
      nextThreshold === null
    ) {
      return yield* Effect.fail(
        new ValidationError({
          message: "Numeric threshold is required for threshold rules",
          field: "threshold"
        })
      )
    }

    const nextEnabled = input.enabled !== undefined ? Boolean(input.enabled) : existing.enabled

    if (!existing.enabled && nextEnabled) {
      const existingActive = yield* dbService.query(
        (db) =>
          db
            .select({ id: watchAlertRules.id })
            .from(watchAlertRules)
            .where(and(eq(watchAlertRules.userId, userId), eq(watchAlertRules.enabled, true))),
        "countActiveWatchAlertRulesOnUpdate"
      )
      if (existingActive.length >= MAX_ALERT_RULES_PER_USER) {
        return yield* Effect.fail(
          new ValidationError({
            message: `Maximum ${MAX_ALERT_RULES_PER_USER} active alert rules allowed per user`,
            field: "rules"
          })
        )
      }
    }

    const now = new Date()
    const [updated] = yield* dbService.query(
      (db) =>
        db
          .update(watchAlertRules)
          .set({
            name: nextName,
            symbol: nextSymbol,
            direction: nextDirection,
            threshold: nextThreshold,
            channel: nextChannel,
            enabled: nextEnabled,
            configJson: nextConfigJson,
            updatedAt: now
          })
          .where(and(eq(watchAlertRules.id, ruleId), eq(watchAlertRules.userId, userId)))
          .returning(),
      "updateWatchAlertRule"
    )

    return { rule: toRuleDto(updated!) }
  }).pipe(Effect.withSpan("watch.alerts.updateRule"))
}

export function deleteWatchAlertRule(userId: string, ruleId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const deleted = yield* dbService.query(
      (db) =>
        db
          .delete(watchAlertRules)
          .where(and(eq(watchAlertRules.id, ruleId), eq(watchAlertRules.userId, userId)))
          .returning({ id: watchAlertRules.id }),
      "deleteWatchAlertRule"
    )

    if (deleted.length === 0) {
      return yield* Effect.fail(new NotFoundError({ resource: "WatchAlertRule", id: ruleId }))
    }
    return { ok: true as const }
  }).pipe(Effect.withSpan("watch.alerts.deleteRule"))
}
