import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { and, desc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm"
import {
  DbService,
  watchAlertHistory,
  watchAlertReads,
  watchAlertRules,
  watchDomainRaw
} from "@phark/db"
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type WatchAlertChannel,
  type WatchAlertDirection,
  type WatchAlertHistoryItem,
  type WatchAlertRuleItem,
  type WatchAlertRuleType,
  type WatchAlertSeverity,
  type WatchAlertTestResult
} from "@phark/shared"
import {
  deliverWatchAlert,
  getAlertDeliveryStatus,
  type DeliverWatchAlertOptions
} from "./watchAlertDelivery"

export const MAX_ALERT_RULES_PER_USER = 25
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

const ALLOWED_RULE_TYPES = new Set<WatchAlertRuleType>([
  "ASSET_SCORE_CROSS",
  "REGIME_SHIFT",
  "RISK_GATE_FLIP",
  "EVENT_COUNTDOWN",
  "CUSTOM_THRESHOLD"
])

const ALLOWED_DIRECTIONS = new Set<WatchAlertDirection>(["above", "below", "change"])
const ALLOWED_CHANNELS = new Set<WatchAlertChannel>(["in_app", "telegram", "discord", "all"])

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
    if (!ALLOWED_RULE_TYPES.has(ruleType)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported ruleType: ${input.ruleType}`, field: "ruleType" })
      )
    }

    const direction = (input.direction?.trim().toLowerCase() || "above") as WatchAlertDirection
    if (!ALLOWED_DIRECTIONS.has(direction)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported direction: ${input.direction}`, field: "direction" })
      )
    }

    const channel = (input.channel?.trim().toLowerCase() || "in_app") as WatchAlertChannel
    if (!ALLOWED_CHANNELS.has(channel)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported channel: ${input.channel}`, field: "channel" })
      )
    }

    if (isExternalAlertChannel(channel) && !options.isAdmin) {
      return yield* Effect.fail(
        new ForbiddenError({ message: "Admin permission required for external alert channels" })
      )
    }

    const symbol = input.symbol?.trim() ? input.symbol.trim().toUpperCase() : null
    const threshold =
      typeof input.threshold === "number" && Number.isFinite(input.threshold)
        ? input.threshold
        : null

    if (
      (ruleType === "ASSET_SCORE_CROSS" || ruleType === "CUSTOM_THRESHOLD") &&
      threshold === null
    ) {
      return yield* Effect.fail(
        new ValidationError({ message: "Numeric threshold is required for threshold rules", field: "threshold" })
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
    if (!ALLOWED_DIRECTIONS.has(nextDirection)) {
      return yield* Effect.fail(
        new ValidationError({ message: `Unsupported direction: ${input.direction}`, field: "direction" })
      )
    }

    const nextChannel =
      input.channel !== undefined
        ? ((input.channel?.trim().toLowerCase() || "in_app") as WatchAlertChannel)
        : existing.channel
    if (!ALLOWED_CHANNELS.has(nextChannel)) {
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
        ? input.symbol?.trim()
          ? input.symbol.trim().toUpperCase()
          : null
        : existing.symbol

    const nextThreshold =
      input.threshold !== undefined
        ? typeof input.threshold === "number" && Number.isFinite(input.threshold)
          ? input.threshold
          : null
        : existing.threshold

    if (
      (existing.ruleType === "ASSET_SCORE_CROSS" || existing.ruleType === "CUSTOM_THRESHOLD") &&
      nextThreshold === null
    ) {
      return yield* Effect.fail(
        new ValidationError({ message: "Numeric threshold is required for threshold rules", field: "threshold" })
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

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function extractRegimeState(payload: Record<string, unknown> | null): {
  readonly label: string | null
  readonly quadrant: string | null
  readonly score: number | null
  readonly cashDrain: boolean
  readonly ebpGuard: boolean
  readonly sofrGate: boolean
} {
  if (!payload) {
    return {
      label: null,
      quadrant: null,
      score: null,
      cashDrain: false,
      ebpGuard: false,
      sofrGate: false
    }
  }
  const dalio = asRecord(payload.dalio)
  const plumbing = asRecord(payload.liquidity_plumbing) ?? asRecord(payload.daily_liquidity_pulse)
  const riskGates = asRecord(payload.risk_gates)
  const labelRaw = payload.regime_label ?? payload.label ?? payload.regime
  const quadRaw = dalio?.quadrant ?? payload.quadrant
  const scoreRaw = payload.regime_score ?? payload.score
  const cashDrain = Boolean(
    plumbing?.cash_drain_alert ??
      plumbing?.cash_drain_active ??
      payload.cash_drain_alert ??
      riskGates?.cash_drain_active
  )
  const ebpGuard = Boolean(
    riskGates?.ebp_tail_risk_guard ??
      riskGates?.ebp_guard_active ??
      payload.ebp_tail_risk_guard
  )
  const sofrGate = Boolean(
    riskGates?.sofr_scarcity_risk_gate ??
      riskGates?.sofr_gate_active ??
      payload.sofr_scarcity_risk_gate
  )

  return {
    label: typeof labelRaw === "string" && labelRaw.trim() ? labelRaw.trim() : null,
    quadrant: typeof quadRaw === "string" && quadRaw.trim() ? quadRaw.trim() : null,
    score: typeof scoreRaw === "number" && Number.isFinite(scoreRaw) ? scoreRaw : null,
    cashDrain,
    ebpGuard,
    sofrGate
  }
}

function extractAssetMap(
  impactPayload: Record<string, unknown> | null
): Map<string, { readonly score: number; readonly verdict: string | null; readonly cryptoVeto: boolean }> {
  const out = new Map<
    string,
    { readonly score: number; readonly verdict: string | null; readonly cryptoVeto: boolean }
  >()
  if (!impactPayload || !Array.isArray(impactPayload.assets)) return out
  for (const item of impactPayload.assets) {
    const rec = asRecord(item)
    if (!rec || typeof rec.symbol !== "string") continue
    const sym = rec.symbol.trim().toUpperCase()
    const score = typeof rec.score === "number" && Number.isFinite(rec.score) ? rec.score : 0
    const verdict = typeof rec.verdict === "string" ? rec.verdict : null
    const cryptoCtx = asRecord(rec.crypto_risk_context)
    const cryptoVeto = Boolean(cryptoCtx?.veto_active)
    out.set(sym, { score, verdict, cryptoVeto })
  }
  return out
}

function channelsForRule(channel: WatchAlertChannel): string[] {
  if (channel === "all") return ["in_app", "telegram", "discord"]
  return [channel]
}

export interface PendingAlertInsert {
  readonly userId: string | null
  readonly eventType: string
  readonly severity: WatchAlertSeverity
  readonly symbol: string | null
  readonly title: string
  readonly detail: string
  readonly deliveredChannels: readonly string[]
  readonly channel?: WatchAlertChannel
}

export function detectIngestAlertEvents(input: {
  readonly previousSnapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
  readonly nextSnapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
  readonly activeRules: readonly (typeof watchAlertRules.$inferSelect)[]
}): PendingAlertInsert[] {
  const alerts: PendingAlertInsert[] = []

  const prevRegime = extractRegimeState(input.previousSnapshots["regime"] ?? null)
  const nextRegime = extractRegimeState(input.nextSnapshots["regime"] ?? null)
  const prevLiq = asRecord(input.previousSnapshots["macro:liquidity_pulse"])
  const nextLiq = asRecord(input.nextSnapshots["macro:liquidity_pulse"])
  const prevCashDrain = prevRegime.cashDrain || Boolean(prevLiq?.cash_drain_alert)
  const nextCashDrain = nextRegime.cashDrain || Boolean(nextLiq?.cash_drain_alert)

  const prevAssets = extractAssetMap(input.previousSnapshots["assets:impact"] ?? null)
  const nextAssets = extractAssetMap(input.nextSnapshots["assets:impact"] ?? null)

  const regimeChanged =
    (prevRegime.label !== null && nextRegime.label !== null && prevRegime.label !== nextRegime.label) ||
    (prevRegime.quadrant !== null &&
      nextRegime.quadrant !== null &&
      prevRegime.quadrant !== nextRegime.quadrant)

  if (regimeChanged) {
    alerts.push({
      userId: null,
      eventType: "REGIME_SHIFT",
      severity: "warn",
      symbol: null,
      title: `Regime shift: ${nextRegime.label ?? "UPDATED"} (${nextRegime.quadrant ?? "N/A"})`,
      detail: `Macro regime moved from ${prevRegime.label ?? "N/A"} / ${prevRegime.quadrant ?? "N/A"} to ${nextRegime.label ?? "N/A"} / ${nextRegime.quadrant ?? "N/A"}.`,
      deliveredChannels: ["in_app"]
    })
  }

  let anyRiskGateFlipped = false

  if (input.previousSnapshots["regime"] && prevRegime.ebpGuard !== nextRegime.ebpGuard) {
    anyRiskGateFlipped = true
    alerts.push({
      userId: null,
      eventType: "RISK_GATE_FLIP",
      severity: nextRegime.ebpGuard ? "critical" : "info",
      symbol: null,
      title: nextRegime.ebpGuard ? "EBP Tail Risk Guard ACTIVATED" : "EBP Tail Risk Guard Cleared",
      detail: nextRegime.ebpGuard
        ? "Credit Excess Bond Premium crossed tail-risk threshold; defensive sizing posture enforced."
        : "Credit Excess Bond Premium normalized below tail-risk guard level.",
      deliveredChannels: ["in_app"]
    })
  }

  if (input.previousSnapshots["regime"] && prevRegime.sofrGate !== nextRegime.sofrGate) {
    anyRiskGateFlipped = true
    alerts.push({
      userId: null,
      eventType: "RISK_GATE_FLIP",
      severity: nextRegime.sofrGate ? "critical" : "info",
      symbol: null,
      title: nextRegime.sofrGate ? "SOFR Scarcity Risk Gate ACTIVATED" : "SOFR Scarcity Risk Gate Cleared",
      detail: nextRegime.sofrGate
        ? "Repo plumbing funding spread signaled reserve scarcity stress."
        : "SOFR–IORB funding spread normalized.",
      deliveredChannels: ["in_app"]
    })
  }

  if ((input.previousSnapshots["regime"] || prevLiq) && prevCashDrain !== nextCashDrain) {
    anyRiskGateFlipped = true
    alerts.push({
      userId: null,
      eventType: "RISK_GATE_FLIP",
      severity: nextCashDrain ? "critical" : "info",
      symbol: null,
      title: nextCashDrain ? "Treasury Cash-Drain Alert ACTIVE" : "Treasury Cash-Drain Alert Cleared",
      detail: nextCashDrain
        ? "Elevated TGA rebuild / net liquidity withdrawal detected across Fed plumbing."
        : "Net liquidity cash-drain pressure subsided.",
      deliveredChannels: ["in_app"]
    })
  }

  for (const [sym, nextAsset] of nextAssets.entries()) {
    const prevAsset = prevAssets.get(sym)
    if (prevAsset && prevAsset.cryptoVeto !== nextAsset.cryptoVeto) {
      anyRiskGateFlipped = true
      alerts.push({
        userId: null,
        eventType: "RISK_GATE_FLIP",
        severity: nextAsset.cryptoVeto ? "critical" : "info",
        symbol: sym,
        title: nextAsset.cryptoVeto
          ? `RQ-03 Crypto Veto ACTIVATED (${sym})`
          : `RQ-03 Crypto Veto Cleared (${sym})`,
        detail: nextAsset.cryptoVeto
          ? `${sym} entered strict RQ-03 macro risk veto; long bias capped.`
          : `${sym} exited RQ-03 macro risk veto.`,
        deliveredChannels: ["in_app"]
      })
    }
  }

  for (const rule of input.activeRules) {
    if (!rule.enabled) continue
    const channels = channelsForRule(rule.channel)

    if (rule.ruleType === "REGIME_SHIFT" && regimeChanged) {
      alerts.push({
        userId: rule.userId,
        eventType: "REGIME_SHIFT",
        severity: "warn",
        symbol: null,
        title: `${rule.name}: Regime shifted to ${nextRegime.label ?? nextRegime.quadrant ?? "NEW"}`,
        detail: `Custom rule triggered on regime change (${prevRegime.quadrant ?? "N/A"} -> ${nextRegime.quadrant ?? "N/A"}).`,
        deliveredChannels: channels,
        channel: rule.channel
      })
      continue
    }

    if (rule.ruleType === "RISK_GATE_FLIP" && anyRiskGateFlipped) {
      alerts.push({
        userId: rule.userId,
        eventType: "RISK_GATE_FLIP",
        severity: "critical",
        symbol: rule.symbol ?? null,
        title: `${rule.name}: Macro Risk Gate state changed`,
        detail: "One or more macro risk gates (EBP / SOFR / Cash-Drain / RQ-03) flipped on latest ingest.",
        deliveredChannels: channels,
        channel: rule.channel
      })
      continue
    }

    if (
      (rule.ruleType === "ASSET_SCORE_CROSS" || rule.ruleType === "CUSTOM_THRESHOLD") &&
      rule.threshold !== null
    ) {
      const sym = rule.symbol?.trim().toUpperCase() ?? null
      const prevVal = sym ? (prevAssets.get(sym)?.score ?? null) : prevRegime.score
      const nextVal = sym ? (nextAssets.get(sym)?.score ?? null) : nextRegime.score
      if (nextVal === null) continue

      let triggered = false
      if (rule.direction === "above") {
        triggered = prevVal !== null ? prevVal < rule.threshold && nextVal >= rule.threshold : nextVal >= rule.threshold
      } else if (rule.direction === "below") {
        triggered = prevVal !== null ? prevVal > rule.threshold && nextVal <= rule.threshold : nextVal <= rule.threshold
      } else if (rule.direction === "change") {
        triggered = prevVal !== null && Math.abs(nextVal - prevVal) >= Math.abs(rule.threshold)
      }

      if (triggered) {
        alerts.push({
          userId: rule.userId,
          eventType: rule.ruleType,
          severity: "warn",
          symbol: sym,
          title: `${rule.name} (${sym ?? "REGIME"}: ${nextVal.toFixed(1)})`,
          detail: `Threshold ${rule.direction} ${rule.threshold} crossed (prev: ${prevVal !== null ? prevVal.toFixed(1) : "N/A"}, now: ${nextVal.toFixed(1)}).`,
          deliveredChannels: channels,
          channel: rule.channel
        })
      }
    }
  }

  return alerts
}

function resolveConfiguredBroadcastChannel(
  env?: Readonly<Record<string, string | undefined>>
): WatchAlertChannel {
  const status = getAlertDeliveryStatus(env)
  if (status.telegramConfigured && status.discordConfigured) return "all"
  if (status.telegramConfigured) return "telegram"
  if (status.discordConfigured) return "discord"
  return "in_app"
}

function dispatchAlertSafely(
  input: {
    readonly channel: WatchAlertChannel
    readonly title: string
    readonly detail: string
    readonly severity: WatchAlertSeverity
    readonly symbol: string | null
    readonly eventType: string
  },
  deliveryOptions?: DeliverWatchAlertOptions
) {
  if (input.channel === "in_app") {
    return Effect.succeed({ deliveredChannels: ["in_app"] as readonly string[], errors: [] })
  }
  return Effect.tryPromise({
    try: () => deliverWatchAlert(input, deliveryOptions),
    catch: (err) => err
  }).pipe(
    Effect.catchAll((err) =>
      Effect.logWarning("Watch alert external delivery failed", {
        eventType: input.eventType,
        channel: input.channel,
        error: String(err)
      }).pipe(Effect.as({ deliveredChannels: ["in_app"] as readonly string[], errors: [] }))
    )
  )
}

export function evaluateAndLogIngestAlerts(
  input: {
    readonly previousSnapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
    readonly nextSnapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
  },
  deliveryOptions?: DeliverWatchAlertOptions
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const activeRules = yield* dbService.query(
      (db) => db.select().from(watchAlertRules).where(eq(watchAlertRules.enabled, true)),
      "loadActiveWatchAlertRules"
    )
    const pending = detectIngestAlertEvents({
      previousSnapshots: input.previousSnapshots,
      nextSnapshots: input.nextSnapshots,
      activeRules
    })
    if (pending.length === 0) return 0

    const broadcastChannel = resolveConfiguredBroadcastChannel(deliveryOptions?.env)

    const resolvedAlerts = yield* Effect.forEach(
      pending,
      (item) =>
        Effect.gen(function* () {
          const targetChannel: WatchAlertChannel =
            item.channel ??
            (item.userId === null && (item.severity === "critical" || item.severity === "warn")
              ? broadcastChannel
              : "in_app")
          const delivery = yield* dispatchAlertSafely(
            {
              channel: targetChannel,
              title: item.title,
              detail: item.detail,
              severity: item.severity,
              symbol: item.symbol,
              eventType: item.eventType
            },
            deliveryOptions
          )
          return {
            ...item,
            deliveredChannels: delivery.deliveredChannels
          }
        }),
      { concurrency: 5 }
    )

    const now = new Date()
    yield* dbService.query(
      (db) =>
        db.insert(watchAlertHistory).values(
          resolvedAlerts.map((item) => ({
            id: randomUUID(),
            userId: item.userId,
            eventType: item.eventType,
            severity: item.severity,
            symbol: item.symbol,
            title: item.title,
            detail: item.detail,
            deliveredChannels: [...item.deliveredChannels],
            readAt: null,
            createdAt: now
          }))
        ),
      "insertWatchAlertHistory"
    )
    return resolvedAlerts.length
  }).pipe(Effect.withSpan("watch.alerts.evaluateIngest"))
}

export const evaluateWatchIngestAlerts = evaluateAndLogIngestAlerts

export function sendTestWatchAlert(
  userId: string,
  rawChannel: string,
  deliveryOptions?: DeliverWatchAlertOptions
) {
  return Effect.gen(function* () {
    const normalized = rawChannel.trim().toLowerCase()
    if (normalized !== "telegram" && normalized !== "discord" && normalized !== "all") {
      return yield* Effect.fail(
        new ValidationError({
          message: "Test channel must be 'telegram', 'discord', or 'all'",
          field: "channel"
        })
      )
    }

    const channel = normalized as "telegram" | "discord" | "all"
    const now = new Date()
    const title = "ΦARK Watch Alert Test Delivery"
    const detail = `Verification ping dispatched via ${channel.toUpperCase()} at ${now.toISOString()}.`

    const delivery = yield* Effect.promise(() =>
      deliverWatchAlert(
        {
          channel,
          title,
          detail,
          severity: "info",
          symbol: null,
          eventType: "TEST_DELIVERY"
        },
        deliveryOptions
      )
    )

    const dbService = yield* DbService
    yield* dbService.query(
      (db) =>
        db.insert(watchAlertHistory).values({
          id: randomUUID(),
          userId,
          eventType: "TEST_DELIVERY",
          severity: "info",
          symbol: null,
          title,
          detail,
          deliveredChannels: [...delivery.deliveredChannels],
          readAt: null,
          createdAt: now
        }),
      "insertWatchTestAlertHistory"
    )

    const requestedExternal = channel === "all" ? ["telegram", "discord"] : [channel]
    const ok =
      delivery.errors.length === 0 &&
      requestedExternal.every((ch) => delivery.deliveredChannels.includes(ch))

    return {
      ok,
      deliveredChannels: delivery.deliveredChannels,
      errors: delivery.errors
    } satisfies WatchAlertTestResult
  }).pipe(Effect.withSpan("watch.alerts.sendTest"))
}

export interface CalendarDomainRowLike {
  readonly entityKey: string
  readonly recordTs: string
  readonly subKey: string
  readonly payloadJson: Record<string, unknown>
}

export interface CountdownHistoryRowLike {
  readonly userId: string | null
  readonly eventType: string
  readonly detail: string
  readonly createdAt: Date
}

export interface PendingCountdownAlert {
  readonly userId: string
  readonly eventKey: string
  readonly eventName: string
  readonly eventTsUtc: string
  readonly hoursUntil: number
  readonly symbol: string | null
  readonly channel: WatchAlertChannel
  readonly title: string
  readonly detail: string
  readonly severity: WatchAlertSeverity
}

const COUNTDOWN_DEDUP_WINDOW_MS = 18 * 3_600_000

function parseUpcomingHighImpactUsEvent(row: CalendarDomainRowLike): {
  readonly eventKey: string
  readonly name: string
  readonly tsUtc: string
  readonly tsMs: number
  readonly consensus: string | null
  readonly previous: string | null
} | null {
  const payload = asRecord(row.payloadJson)
  if (!payload) return null

  const impRaw = String(payload.importance ?? payload.impact ?? "").trim().toUpperCase()
  if (impRaw !== "HIGH" && impRaw !== "3") return null

  const countryRaw = String(payload.country ?? "").trim().toUpperCase()
  if (countryRaw && countryRaw !== "US" && countryRaw !== "USD" && countryRaw !== "USA") {
    return null
  }

  const tsCandidate =
    typeof payload.ts_utc === "string" && payload.ts_utc.trim()
      ? payload.ts_utc.trim()
      : typeof payload.release_ts === "string" && payload.release_ts.trim()
        ? payload.release_ts.trim()
        : typeof payload.event_ts === "string" && payload.event_ts.trim()
          ? payload.event_ts.trim()
          : row.recordTs.trim()

  const tsMs = Date.parse(tsCandidate)
  if (!Number.isFinite(tsMs)) return null

  const nameRaw = payload.name ?? payload.title ?? payload.indicator_key ?? row.entityKey
  const name = typeof nameRaw === "string" && nameRaw.trim() ? nameRaw.trim() : row.entityKey
  const uidRaw = payload.event_uid
  const eventKey =
    typeof uidRaw === "string" && uidRaw.trim()
      ? uidRaw.trim()
      : `${row.entityKey}|${tsCandidate}|${row.subKey}`

  const consensusRaw = payload.consensus ?? payload.forecast
  const previousRaw = payload.previous
  const consensus =
    consensusRaw !== null && consensusRaw !== undefined && String(consensusRaw).trim()
      ? String(consensusRaw).trim()
      : null
  const previous =
    previousRaw !== null && previousRaw !== undefined && String(previousRaw).trim()
      ? String(previousRaw).trim()
      : null

  return {
    eventKey,
    name,
    tsUtc: new Date(tsMs).toISOString(),
    tsMs,
    consensus,
    previous
  }
}

export function selectCountdownAlertsToFire(input: {
  readonly calendarRows: readonly CalendarDomainRowLike[]
  readonly rules: readonly (typeof watchAlertRules.$inferSelect)[]
  readonly recentHistory: readonly CountdownHistoryRowLike[]
  readonly nowMs?: number
}): PendingCountdownAlert[] {
  const nowMs = input.nowMs ?? Date.now()
  const cutoffMs = nowMs - COUNTDOWN_DEDUP_WINDOW_MS

  const dedupedEvents = new Map<
    string,
    NonNullable<ReturnType<typeof parseUpcomingHighImpactUsEvent>>
  >()
  for (const row of input.calendarRows) {
    const parsed = parseUpcomingHighImpactUsEvent(row)
    if (!parsed) continue
    if (parsed.tsMs <= nowMs) continue
    if (!dedupedEvents.has(parsed.eventKey)) {
      dedupedEvents.set(parsed.eventKey, parsed)
    }
  }

  const upcomingEvents = Array.from(dedupedEvents.values()).sort((a, b) => a.tsMs - b.tsMs)
  if (upcomingEvents.length === 0) return []

  const recentByUser = new Map<string, string[]>()
  for (const h of input.recentHistory) {
    if (h.eventType !== "EVENT_COUNTDOWN" || !h.userId) continue
    if (h.createdAt.getTime() < cutoffMs) continue
    const arr = recentByUser.get(h.userId) ?? []
    arr.push(h.detail)
    recentByUser.set(h.userId, arr)
  }

  const out: PendingCountdownAlert[] = []
  const batchSeen = new Set<string>()

  for (const rule of input.rules) {
    if (!rule.enabled || rule.ruleType !== "EVENT_COUNTDOWN") continue
    const thresholdHours =
      typeof rule.threshold === "number" && Number.isFinite(rule.threshold) && rule.threshold > 0
        ? rule.threshold
        : 2
    const windowMs = thresholdHours * 3_600_000
    const userHistoryDetails = recentByUser.get(rule.userId) ?? []

    for (const ev of upcomingEvents) {
      const msUntil = ev.tsMs - nowMs
      if (msUntil <= 0 || msUntil > windowMs) continue

      const dedupToken = `[event:${ev.eventKey}]`
      const pairKey = `${rule.userId}::${ev.eventKey}`
      if (batchSeen.has(pairKey)) continue
      if (userHistoryDetails.some((d) => d.includes(dedupToken) || d.includes(ev.eventKey))) {
        continue
      }

      batchSeen.add(pairKey)
      const minsUntil = Math.max(1, Math.round(msUntil / 60_000))
      const hoursPart = Math.floor(minsUntil / 60)
      const remMins = minsUntil % 60
      const etaLabel = hoursPart > 0 ? `${hoursPart}h ${remMins}m` : `${remMins}m`
      const extraStats: string[] = []
      if (ev.consensus) extraStats.push(`Consensus: ${ev.consensus}`)
      if (ev.previous) extraStats.push(`Prev: ${ev.previous}`)
      const statsSuffix = extraStats.length > 0 ? ` (${extraStats.join(", ")})` : ""

      out.push({
        userId: rule.userId,
        eventKey: ev.eventKey,
        eventName: ev.name,
        eventTsUtc: ev.tsUtc,
        hoursUntil: Math.round((msUntil / 3_600_000) * 100) / 100,
        symbol: rule.symbol ?? null,
        channel: rule.channel,
        severity: msUntil <= 3_600_000 ? "critical" : "warn",
        title: `${rule.name}: ${ev.name} in ${etaLabel}`,
        detail: `Upcoming HIGH-impact US event "${ev.name}" scheduled at ${ev.tsUtc}${statsSuffix}. ${dedupToken}`
      })
    }
  }

  return out
}

export function evaluateUpcomingEventCountdownAlerts(
  options: { readonly nowMs?: number; readonly deliveryOptions?: DeliverWatchAlertOptions } = {}
) {
  return Effect.gen(function* () {
    const nowMs = options.nowMs ?? Date.now()
    const dbService = yield* DbService

    const rules = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchAlertRules)
          .where(
            and(eq(watchAlertRules.enabled, true), eq(watchAlertRules.ruleType, "EVENT_COUNTDOWN"))
          ),
      "loadCountdownWatchAlertRules"
    )
    if (rules.length === 0) return 0

    const calendarFloorIso = new Date(nowMs - 24 * 3_600_000).toISOString().slice(0, 10)
    const dedupFloorDate = new Date(nowMs - COUNTDOWN_DEDUP_WINDOW_MS)

    const [calendarRows, recentHistory] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select({
                entityKey: watchDomainRaw.entityKey,
                recordTs: watchDomainRaw.recordTs,
                subKey: watchDomainRaw.subKey,
                payloadJson: watchDomainRaw.payloadJson
              })
              .from(watchDomainRaw)
              .where(
                and(
                  eq(watchDomainRaw.domain, "calendar"),
                  gte(watchDomainRaw.recordTs, calendarFloorIso)
                )
              )
              .limit(400),
          "loadUpcomingCalendarDomainRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                userId: watchAlertHistory.userId,
                eventType: watchAlertHistory.eventType,
                detail: watchAlertHistory.detail,
                createdAt: watchAlertHistory.createdAt
              })
              .from(watchAlertHistory)
              .where(
                and(
                  eq(watchAlertHistory.eventType, "EVENT_COUNTDOWN"),
                  gte(watchAlertHistory.createdAt, dedupFloorDate)
                )
              ),
          "loadRecentCountdownAlertHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const toFire = selectCountdownAlertsToFire({
      calendarRows,
      rules,
      recentHistory,
      nowMs
    })
    if (toFire.length === 0) return 0

    const deliveredRows = yield* Effect.forEach(
      toFire,
      (item) =>
        Effect.gen(function* () {
          const delivery = yield* dispatchAlertSafely(
            {
              channel: item.channel,
              title: item.title,
              detail: item.detail,
              severity: item.severity,
              symbol: item.symbol,
              eventType: "EVENT_COUNTDOWN"
            },
            options.deliveryOptions
          )
          return {
            ...item,
            deliveredChannels: delivery.deliveredChannels
          }
        }),
      { concurrency: 5 }
    )

    const now = new Date(nowMs)
    yield* dbService.query(
      (db) =>
        db.insert(watchAlertHistory).values(
          deliveredRows.map((item) => ({
            id: randomUUID(),
            userId: item.userId,
            eventType: "EVENT_COUNTDOWN",
            severity: item.severity,
            symbol: item.symbol,
            title: item.title,
            detail: item.detail,
            deliveredChannels: [...item.deliveredChannels],
            readAt: null,
            createdAt: now
          }))
        ),
      "insertCountdownWatchAlertHistory"
    )

    return deliveredRows.length
  }).pipe(Effect.withSpan("watch.alerts.evaluateEventCountdown"))
}
