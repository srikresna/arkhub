import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { eq } from "drizzle-orm"
import { DbService, watchAlertHistory } from "@phark/db"
import type {
  WatchAlertChannel,
  WatchAlertRuleConfig,
  WatchAlertSeverity,
  WatchInstitutionalTriggerKey
} from "@phark/shared"
import type { DeliverWatchAlertOptions } from "./watchAlertDelivery"
import { dispatchAlertSafely } from "./watchAlertsEvaluator"
import {
  extractComexDrains,
  extractDeribitShocks,
  extractEiaCushingShock,
  extractFxCarryCrashGate,
  extractFxCbVerbalIntervention,
  extractFxMofJpyIntervention,
  extractFxSnbSightDepSurge,
  extractRepoSpread,
  extractStableDepegs,
  extractXccyShortages,
  INSTITUTIONAL_ALERT_DEFAULTS,
  isBasisSqueezeActive,
  isQuarterEndOrTaxDate
} from "./watchAlertsInstitutionalExtractors"

export { INSTITUTIONAL_ALERT_DEFAULTS, isQuarterEndOrTaxDate }

export interface InstitutionalAlertRuleLike {
  readonly id: string
  readonly userId: string
  readonly name: string
  readonly ruleType: string
  readonly symbol: string | null
  readonly threshold: number | null
  readonly channel: WatchAlertChannel
  readonly enabled: boolean
  readonly configJson?: WatchAlertRuleConfig | null
}

export interface DetectedInstitutionalTrigger {
  readonly triggerKey: WatchInstitutionalTriggerKey
  readonly entityTag: string
  readonly symbol: string
  readonly asOf: string
  readonly severity: WatchAlertSeverity
  readonly title: string
  readonly detail: string
  readonly calendarFlagged?: boolean
}

export interface PendingInstitutionalAlert {
  readonly userId: string | null
  readonly triggerKey: WatchInstitutionalTriggerKey
  readonly eventType: string
  readonly severity: WatchAlertSeverity
  readonly symbol: string
  readonly title: string
  readonly detail: string
  readonly channel: WatchAlertChannel
  readonly dedupKey: string
}

export function detectInstitutionalTriggerTransitions(
  prevDeepBundles: Record<string, unknown> | null,
  nextDeepBundles: Record<string, unknown> | null
): DetectedInstitutionalTrigger[] {
  if (!nextDeepBundles) return []
  const detected: DetectedInstitutionalTrigger[] = []

  const prevBasis = isBasisSqueezeActive(prevDeepBundles)
  const nextBasis = isBasisSqueezeActive(nextDeepBundles)
  if (!prevBasis.active && nextBasis.active) {
    detected.push({
      triggerKey: "basis_trade_squeeze",
      entityTag: "UST_BASIS",
      symbol: "UST_BASIS",
      asOf: nextBasis.asOf,
      severity: "critical",
      title: "Treasury Cash-Futures Basis Trade Squeeze ACTIVATED",
      detail: `Crowded UST futures shorts (${nextBasis.crowdedCount} contracts <= -1.5σ) with DVP-SOFR spread ${nextBasis.dvpSofrBp !== null ? `${nextBasis.dvpSofrBp}bp` : "N/A"}.`
    })
  }

  const prevXccy = extractXccyShortages(prevDeepBundles)
  const nextXccy = extractXccyShortages(nextDeepBundles)
  for (const [pair, entry] of nextXccy.entries()) {
    if (prevXccy.has(pair)) continue
    const isProxy = entry.rateQuality === "sovereign_proxy" || pair === "AUDUSD"
    detected.push({
      triggerKey: "xccy_shortage",
      entityTag: pair,
      symbol: `XCCY:${pair}_3M`,
      asOf: entry.asOf,
      severity: isProxy ? "warn" : "critical",
      title: `FX XCCY USD Funding Shortage (${pair}: ${entry.frontBp.toFixed(1)}bp)`,
      detail: `${pair} 3M cross-currency basis widened to ${entry.frontBp.toFixed(1)}bp (curve quality: ${entry.rateQuality}).`
    })
  }

  const prevRepo = extractRepoSpread(prevDeepBundles)
  const nextRepo = extractRepoSpread(nextDeepBundles)
  const prevRepoActive =
    (prevRepo.dvpSofrBp !== null && prevRepo.dvpSofrBp >= INSTITUTIONAL_ALERT_DEFAULTS.repoDvpSofrBp) ||
    (prevRepo.gcfTriBp !== null && prevRepo.gcfTriBp >= INSTITUTIONAL_ALERT_DEFAULTS.repoGcfTriBp)
  const nextRepoActive =
    (nextRepo.dvpSofrBp !== null && nextRepo.dvpSofrBp >= INSTITUTIONAL_ALERT_DEFAULTS.repoDvpSofrBp) ||
    (nextRepo.gcfTriBp !== null && nextRepo.gcfTriBp >= INSTITUTIONAL_ALERT_DEFAULTS.repoGcfTriBp)
  if (!prevRepoActive && nextRepoActive) {
    const cal = isQuarterEndOrTaxDate(nextRepo.ts)
    const sev: WatchAlertSeverity = cal.isWindowDressing
      ? "warn"
      : nextRepo.dvpSofrBp !== null && nextRepo.dvpSofrBp >= INSTITUTIONAL_ALERT_DEFAULTS.repoDvpSofrCriticalBp
        ? "critical"
        : "warn"
    const calSuffix = cal.isWindowDressing ? ` [Calendar Flag: ${cal.reason}]` : ""
    detected.push({
      triggerKey: "repo_sofr_stress",
      entityTag: "OFR_REPO",
      symbol: "OFR:REPO_DVP_RATE",
      asOf: nextRepo.ts,
      severity: sev,
      title: `US Repo Funding Stress${cal.isWindowDressing ? " (Window-Dressing)" : ""}`,
      detail: `DVP-SOFR: ${nextRepo.dvpSofrBp !== null ? `${nextRepo.dvpSofrBp}bp` : "N/A"}, GCF-TriParty: ${nextRepo.gcfTriBp !== null ? `${nextRepo.gcfTriBp}bp` : "N/A"}.${calSuffix}`,
      calendarFlagged: cal.isWindowDressing
    })
  }

  const prevStable = extractStableDepegs(prevDeepBundles)
  const nextStable = extractStableDepegs(nextDeepBundles)
  for (const [sym, entry] of nextStable.entries()) {
    if (prevStable.has(sym)) continue
    const sev: WatchAlertSeverity = entry.isSynthetic
      ? Math.abs(entry.devBp) >= 250
        ? "critical"
        : "warn"
      : sym === "USDT" || sym === "USDC"
        ? "critical"
        : "warn"
    const tag = entry.isSynthetic ? " [Synthetic Yield / Basis Loop — excluded from Fiat Dry Powder]" : " [Fiat Dry Powder]"
    detected.push({
      triggerKey: "stablecoin_depeg",
      entityTag: sym,
      symbol: `STABLE:${sym}_PEG_DEV_BP`,
      asOf: entry.ts,
      severity: sev,
      title: `Stablecoin Peg Stress: ${sym} (${entry.devBp > 0 ? "+" : ""}${entry.devBp.toFixed(1)}bp)`,
      detail: `${sym} deviated ${entry.devBp.toFixed(1)}bp from $1.00 peg.${tag}`
    })
  }

  const prevDeribit = extractDeribitShocks(prevDeepBundles)
  const nextDeribit = extractDeribitShocks(nextDeepBundles)
  for (const [ccy, entry] of nextDeribit.entries()) {
    if (prevDeribit.has(ccy)) continue
    const sev: WatchAlertSeverity =
      (entry.dvol !== null && entry.dvol >= 85) ||
      (entry.slope !== null && entry.slope <= INSTITUTIONAL_ALERT_DEFAULTS.deribitSlopeInvert)
        ? "critical"
        : "warn"
    detected.push({
      triggerKey: "deribit_vol_shock",
      entityTag: ccy,
      symbol: `DERIBIT:${ccy}_DVOL`,
      asOf: entry.ts,
      severity: sev,
      title: `Deribit Options Vol Shock (${ccy} DVOL: ${entry.dvol !== null ? entry.dvol.toFixed(1) : "N/A"})`,
      detail: `${ccy} DVOL=${entry.dvol !== null ? entry.dvol.toFixed(1) : "N/A"}, 30D-7D slope=${entry.slope !== null ? entry.slope.toFixed(1) : "N/A"}, 7D RR25=${entry.rr25 !== null ? entry.rr25.toFixed(1) : "N/A"}.`
    })
  }

  const prevComex = extractComexDrains(prevDeepBundles)
  const nextComex = extractComexDrains(nextDeepBundles)
  for (const [metal, entry] of nextComex.entries()) {
    if (prevComex.has(metal)) continue
    const code = metal === "GOLD" ? "GC" : metal === "SILVER" ? "SI" : metal === "COPPER" ? "HG" : metal
    detected.push({
      triggerKey: "comex_reg_drain",
      entityTag: code,
      symbol: `COMEX:${code}_REG_PCT`,
      asOf: entry.ts,
      severity: entry.regPct !== null && entry.regPct <= 15 ? "critical" : "warn",
      title: `COMEX Registered Stock Drain (${metal})`,
      detail: `${metal} Registered share=${entry.regPct !== null ? `${entry.regPct.toFixed(1)}%` : "N/A"}, 1D drain=${entry.drainPct !== null ? `-${entry.drainPct.toFixed(1)}%` : "N/A"}.`
    })
  }

  const prevCushing = extractEiaCushingShock(prevDeepBundles)
  const nextCushing = extractEiaCushingShock(nextDeepBundles)
  if (!prevCushing.active && nextCushing.active) {
    const sev: WatchAlertSeverity =
      (nextCushing.valMbbl !== null && nextCushing.valMbbl <= 20) ||
      (nextCushing.z5y !== null && Math.abs(nextCushing.z5y) >= 2.5)
        ? "critical"
        : "warn"
    detected.push({
      triggerKey: "eia_cushing_shock",
      entityTag: "CUSHING",
      symbol: "EIA:CRUDE_CUSHING",
      asOf: nextCushing.ts,
      severity: sev,
      title: `EIA Cushing Inventory Shock (${nextCushing.valMbbl !== null ? `${nextCushing.valMbbl.toFixed(2)}M bbl` : "ALERT"})`,
      detail: `Cushing stock=${nextCushing.valMbbl !== null ? `${nextCushing.valMbbl.toFixed(2)}M bbl` : "N/A"}, WoW=${nextCushing.wowMbbl !== null ? `${nextCushing.wowMbbl > 0 ? "+" : ""}${nextCushing.wowMbbl.toFixed(2)}M bbl` : "N/A"}, 5Y seasonal Z=${nextCushing.z5y !== null ? nextCushing.z5y.toFixed(2) : "N/A"}.`
    })
  }

  const prevSnb = extractFxSnbSightDepSurge(prevDeepBundles)
  const nextSnb = extractFxSnbSightDepSurge(nextDeepBundles)
  if (!prevSnb.active && nextSnb.active) {
    detected.push({
      triggerKey: "fx_snb_sight_dep_surge",
      entityTag: "SNB_SIGHT",
      symbol: "SNB:SIGHT_DEPOSITS_TOTAL",
      asOf: nextSnb.asOf,
      severity: nextSnb.z4w !== null && nextSnb.z4w >= 2.5 ? "critical" : "warn",
      title: `SNB Sight Deposits Surge (${nextSnb.z4w !== null ? `Z +${nextSnb.z4w.toFixed(2)}σ` : "ALERT"})`,
      detail: `SNB 4W sight-deposit change=${nextSnb.delta4wChfM !== null ? `${nextSnb.delta4wChfM > 0 ? "+" : ""}${nextSnb.delta4wChfM.toFixed(1)}M CHF` : "N/A"}, total=${nextSnb.latestChfM !== null ? `${nextSnb.latestChfM.toFixed(1)}M CHF` : "N/A"}.`
    })
  }

  const prevMof = extractFxMofJpyIntervention(prevDeepBundles)
  const nextMof = extractFxMofJpyIntervention(nextDeepBundles)
  if (!prevMof.active && nextMof.active) {
    detected.push({
      triggerKey: "fx_mof_jpy_intervention",
      entityTag: "MOF_JPY",
      symbol: "MOF_BOJ:FX_INTERVENTION_JPY_100M",
      asOf: nextMof.asOf,
      severity: "critical",
      title: `MoF Japan Official JPY Intervention Detected`,
      detail: `Latest MoF FX intervention=${nextMof.amountJpy100m !== null ? `${nextMof.amountJpy100m.toFixed(1)} × 100M JPY` : "ACTIVE"} (${nextMof.eventCount} recent events).`
    })
  }

  const prevCarry = extractFxCarryCrashGate(prevDeepBundles)
  const nextCarry = extractFxCarryCrashGate(nextDeepBundles)
  if (!prevCarry.active && nextCarry.active) {
    detected.push({
      triggerKey: "fx_carry_crash_gate",
      entityTag: "FX_CARRY_VETO",
      symbol: "OFR:FSI_TOTAL",
      asOf: nextCarry.asOf,
      severity: nextCarry.reasons.length >= 2 ? "critical" : "warn",
      title: `FX Carry-Crash Gate ACTIVATED (RQ-09b)`,
      detail: `Global funding/vol stress gate triggered: ${nextCarry.reasons.join(", ")}.`
    })
  }

  const prevVerbal = extractFxCbVerbalIntervention(prevDeepBundles)
  const nextVerbal = extractFxCbVerbalIntervention(nextDeepBundles)
  for (const [bankCode, item] of nextVerbal.entries()) {
    if (prevVerbal.has(bankCode)) continue
    detected.push({
      triggerKey: "fx_cb_verbal_intervention",
      entityTag: bankCode,
      symbol: `CB_WIRE:${bankCode}`,
      asOf: item.publishedAtUtc,
      severity: "warn",
      title: `${bankCode} FX Verbal Intervention Flagged`,
      detail: `${item.title} (tone ${item.toneScore !== null ? item.toneScore.toFixed(2) : "N/A"}).`
    })
  }

  return detected
}

export function buildPendingInstitutionalAlerts(input: {
  readonly prevDeepBundles: Record<string, unknown> | null
  readonly nextDeepBundles: Record<string, unknown> | null
  readonly activeRules: readonly InstitutionalAlertRuleLike[]
  readonly broadcastChannel: WatchAlertChannel
}): PendingInstitutionalAlert[] {
  const transitions = detectInstitutionalTriggerTransitions(
    input.prevDeepBundles,
    input.nextDeepBundles
  )
  if (transitions.length === 0) return []

  const out: PendingInstitutionalAlert[] = []
  const instRules = input.activeRules.filter(
    (r) => r.enabled && r.ruleType === "INSTITUTIONAL_TRIGGER"
  )

  for (const tr of transitions) {
    const dayBucket = tr.asOf.slice(0, 10)
    out.push({
      userId: null,
      triggerKey: tr.triggerKey,
      eventType: "INSTITUTIONAL_TRIGGER",
      severity: tr.severity,
      symbol: tr.symbol,
      title: tr.title,
      detail: `${tr.detail} [trigger:${tr.triggerKey}]`,
      channel: tr.severity === "critical" || tr.severity === "warn" ? input.broadcastChannel : "in_app",
      dedupKey: `inst_trigger:broadcast:${tr.triggerKey}:${tr.entityTag}:${dayBucket}`
    })

    for (const rule of instRules) {
      const ruleTarget = rule.symbol?.trim().toLowerCase() ?? null
      if (ruleTarget && ruleTarget !== tr.triggerKey) continue
      out.push({
        userId: rule.userId,
        triggerKey: tr.triggerKey,
        eventType: "INSTITUTIONAL_TRIGGER",
        severity: rule.configJson?.severity ?? tr.severity,
        symbol: tr.symbol,
        title: `${rule.name}: ${tr.title}`,
        detail: `${tr.detail} [trigger:${tr.triggerKey}]`,
        channel: rule.channel,
        dedupKey: `inst_trigger:${rule.id}:${tr.triggerKey}:${tr.entityTag}:${dayBucket}`
      })
    }
  }

  return out
}

export function evaluateAndLogInstitutionalTriggerAlerts(
  input: {
    readonly prevDeepBundles: Record<string, unknown> | null
    readonly nextDeepBundles: Record<string, unknown> | null
    readonly activeRules: readonly InstitutionalAlertRuleLike[]
    readonly broadcastChannel: WatchAlertChannel
  },
  deliveryOptions?: DeliverWatchAlertOptions
) {
  return Effect.gen(function* () {
    const pending = buildPendingInstitutionalAlerts(input)
    if (pending.length === 0) return 0

    const dbService = yield* DbService
    const now = new Date()

    const results = yield* Effect.forEach(
      pending,
      (item) =>
        Effect.gen(function* () {
          const claimed = yield* dbService.query(
            (db) =>
              db
                .insert(watchAlertHistory)
                .values({
                  id: randomUUID(),
                  userId: item.userId,
                  eventType: item.eventType,
                  severity: item.severity,
                  symbol: item.symbol,
                  title: item.title,
                  detail: item.detail,
                  deliveredChannels: ["in_app"],
                  dedupKey: item.dedupKey,
                  readAt: null,
                  createdAt: now
                })
                .onConflictDoNothing({ target: watchAlertHistory.dedupKey })
                .returning({ id: watchAlertHistory.id }),
            "claimInstitutionalTriggerAlertHistory"
          )
          const claimedRow = claimed[0]
          if (!claimedRow) return false

          const delivery = yield* dispatchAlertSafely(
            {
              channel: item.channel,
              title: item.title,
              detail: item.detail,
              severity: item.severity,
              symbol: item.symbol,
              eventType: item.eventType
            },
            deliveryOptions
          )

          if (
            delivery.deliveredChannels.length > 1 ||
            delivery.deliveredChannels[0] !== "in_app"
          ) {
            yield* dbService.query(
              (db) =>
                db
                  .update(watchAlertHistory)
                  .set({ deliveredChannels: [...delivery.deliveredChannels] })
                  .where(eq(watchAlertHistory.id, claimedRow.id)),
              "updateInstitutionalDeliveredChannels"
            )
          }
          return true
        }),
      { concurrency: 5 }
    )

    return results.filter(Boolean).length
  }).pipe(Effect.withSpan("watch.alerts.evaluateInstitutionalTriggers"))
}
