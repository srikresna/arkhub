import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm"
import {
  DbService,
  watchAlertHistory,
  watchAlertRules
} from "@phark/db"
import {
  NotFoundError,
  ValidationError,
  type WatchAlertChannel,
  type WatchAlertDirection,
  type WatchAlertHistoryItem,
  type WatchAlertRuleItem,
  type WatchAlertRuleType,
  type WatchAlertSeverity
} from "@phark/shared"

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

function toHistoryDto(row: typeof watchAlertHistory.$inferSelect): WatchAlertHistoryItem {
  return {
    id: row.id,
    userId: row.userId ?? null,
    eventType: row.eventType,
    severity: row.severity,
    symbol: row.symbol ?? null,
    title: row.title,
    detail: row.detail,
    deliveredChannels: Array.isArray(row.deliveredChannels) ? row.deliveredChannels : ["in_app"],
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}

export function getWatchAlertHistory(
  userId: string,
  options: { readonly limit?: number; readonly type?: string | null } = {}
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const limit = Math.max(1, Math.min(200, Math.floor(options.limit ?? 50)))
    const typeFilter = options.type?.trim()
    const normalizedType =
      typeFilter && typeFilter.toLowerCase() !== "all" ? typeFilter.toUpperCase() : null

    const visibilityCond = or(isNull(watchAlertHistory.userId), eq(watchAlertHistory.userId, userId))
    const listCond = normalizedType
      ? and(visibilityCond, eq(watchAlertHistory.eventType, normalizedType))
      : visibilityCond

    const [rows, unreadRows] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchAlertHistory)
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
              .where(and(visibilityCond, isNull(watchAlertHistory.readAt))),
          "countUnreadWatchAlerts"
        )
      ],
      { concurrency: "unbounded" }
    )

    return {
      items: rows.map(toHistoryDto),
      unreadCount: unreadRows.length
    }
  }).pipe(Effect.withSpan("watch.alerts.history"))
}

export function markWatchAlertsRead(
  userId: string,
  input: { readonly ids?: readonly string[]; readonly all?: boolean }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const visibilityCond = or(isNull(watchAlertHistory.userId), eq(watchAlertHistory.userId, userId))
    const now = new Date()

    if (input.all) {
      yield* dbService.query(
        (db) =>
          db
            .update(watchAlertHistory)
            .set({ readAt: now })
            .where(and(visibilityCond, isNull(watchAlertHistory.readAt))),
        "markAllWatchAlertsRead"
      )
      return { ok: true as const }
    }

    const ids = (input.ids ?? []).map((id) => id.trim()).filter(Boolean)
    if (ids.length === 0) {
      return { ok: true as const }
    }

    yield* dbService.query(
      (db) =>
        db
          .update(watchAlertHistory)
          .set({ readAt: now })
          .where(and(visibilityCond, inArray(watchAlertHistory.id, ids))),
      "markSelectedWatchAlertsRead"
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
  }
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
        deliveredChannels: channels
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
        deliveredChannels: channels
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
          deliveredChannels: channels
        })
      }
    }
  }

  return alerts
}

export function evaluateAndLogIngestAlerts(input: {
  readonly previousSnapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
  readonly nextSnapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
}) {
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

    const now = new Date()
    yield* dbService.query(
      (db) =>
        db.insert(watchAlertHistory).values(
          pending.map((item) => ({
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
    return pending.length
  }).pipe(Effect.withSpan("watch.alerts.evaluateIngest"))
}
