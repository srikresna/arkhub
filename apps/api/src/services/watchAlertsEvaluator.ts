import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { eq } from "drizzle-orm"
import { DbService, watchAlertHistory, watchAlertRules } from "@phark/db"
import {
  ValidationError,
  type WatchAlertChannel,
  type WatchAlertDirection,
  type WatchAlertRuleConfig,
  type WatchAlertRuleType,
  type WatchAlertSeverity,
  type WatchAlertTestResult
} from "@phark/shared"
import {
  deliverWatchAlert,
  getAlertDeliveryStatus,
  type DeliverWatchAlertOptions
} from "./watchAlertDelivery"
import { evaluateAndLogInstitutionalTriggerAlerts } from "./watchAlertsInstitutionalEvaluator"
import { evaluateAndLogSeriesThresholdAlerts } from "./watchAlertsSeriesEvaluator"

export interface AlertRuleRowLike {
  readonly id: string
  readonly userId: string
  readonly name: string
  readonly ruleType: WatchAlertRuleType
  readonly symbol: string | null
  readonly direction: WatchAlertDirection
  readonly threshold: number | null
  readonly channel: WatchAlertChannel
  readonly enabled: boolean
  readonly configJson?: WatchAlertRuleConfig | null
  readonly createdAt?: Date
  readonly updatedAt?: Date
}

export function asAlertRecord(v: unknown): Record<string, unknown> | null {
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
  const dalio = asAlertRecord(payload.dalio)
  const plumbing = asAlertRecord(payload.liquidity_plumbing) ?? asAlertRecord(payload.daily_liquidity_pulse)
  const riskGates = asAlertRecord(payload.risk_gates)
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
    const rec = asAlertRecord(item)
    if (!rec || typeof rec.symbol !== "string") continue
    const sym = rec.symbol.trim().toUpperCase()
    const score = typeof rec.score === "number" && Number.isFinite(rec.score) ? rec.score : 0
    const verdict = typeof rec.verdict === "string" ? rec.verdict : null
    const cryptoCtx = asAlertRecord(rec.crypto_risk_context)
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
  readonly activeRules: readonly AlertRuleRowLike[]
}): PendingAlertInsert[] {
  const alerts: PendingAlertInsert[] = []

  const prevRegime = extractRegimeState(input.previousSnapshots["regime"] ?? null)
  const nextRegime = extractRegimeState(input.nextSnapshots["regime"] ?? null)
  const prevLiq = asAlertRecord(input.previousSnapshots["macro:liquidity_pulse"])
  const nextLiq = asAlertRecord(input.nextSnapshots["macro:liquidity_pulse"])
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

export function dispatchAlertSafely(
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
    readonly updatedSeriesIds?: readonly string[]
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

    const broadcastChannel = resolveConfiguredBroadcastChannel(deliveryOptions?.env)
    let insertedCount = 0

    if (pending.length > 0) {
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
      insertedCount += resolvedAlerts.length
    }

    const nextDeep = input.nextSnapshots["macro:deep_bundles"] ?? null
    if (nextDeep) {
      const instCount = yield* evaluateAndLogInstitutionalTriggerAlerts(
        {
          prevDeepBundles: input.previousSnapshots["macro:deep_bundles"] ?? null,
          nextDeepBundles: nextDeep,
          activeRules,
          broadcastChannel
        },
        deliveryOptions
      )
      insertedCount += instCount
    }

    const touchedSeriesIds = input.updatedSeriesIds ?? []
    if (touchedSeriesIds.length > 0) {
      const seriesCount = yield* evaluateAndLogSeriesThresholdAlerts(
        {
          activeRules,
          touchedSeriesIds
        },
        deliveryOptions
      )
      insertedCount += seriesCount
    }

    return insertedCount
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
