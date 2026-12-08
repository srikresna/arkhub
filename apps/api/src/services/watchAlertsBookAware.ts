import { randomUUID } from "node:crypto"
import { Effect } from "effect"
import { and, eq, gte, inArray, isNull } from "drizzle-orm"
import { DbService, roles, tradeJournals, userRoles, watchAlertHistory, watchAlertRules, watchUserPreferences } from "@phark/db"
import {
  extractUpcoming72hEvents,
  normalizeCrmSymbolWithSign,
  WATCH_RISK_ON_ASSETS,
  type WatchAlertChannel,
  type WatchAlertSeverity
} from "@phark/shared"
import type { DeliverWatchAlertOptions } from "./watchAlertDelivery"
import { dispatchAlertSafely, extractRegimeState } from "./watchAlertsEvaluator"

export type BookAwareAlertReason =
  | "BOOK_HEADWIND_FLIP"
  | "BOOK_HARD_VETO"
  | "BOOK_SYSTEMIC_RISK"
  | "BOOK_EVENT_RISK_12H"
  | "BREAKING_CATALYST_SPIKE"

export const BOOK_AWARE_OPT_IN_PRESETS = ["BREAKING_CATALYST_SPIKE"] as const
export type BookAwareOptInPreset = (typeof BOOK_AWARE_OPT_IN_PRESETS)[number]

export interface BookAwareOpenTradeRow {
  readonly id: string
  readonly userId: string
  readonly symbol: string
  readonly direction: "long" | "short"
  readonly notionalValue: number | null
  readonly riskAmount: number | null
}

export interface RecentBookAlertHistoryRow {
  readonly userId: string | null
  readonly dedupKey: string | null
  readonly createdAt: Date
}

export interface PendingBookAwareAlert {
  readonly userId: string
  readonly tradeId: string
  readonly rawSymbol: string
  readonly canonicalSymbol: string
  readonly effectiveDirection: "LONG" | "SHORT"
  readonly eventType: BookAwareAlertReason
  readonly severity: WatchAlertSeverity
  readonly title: string
  readonly detail: string
  readonly dedupKey: string
  readonly cooldownHours: number
}

const DEFAULT_BOOK_ALERT_COOLDOWN_HOURS = 12
const RISK_ON_ASSETS = WATCH_RISK_ON_ASSETS
const METALS_ASSETS = new Set(["XAUUSD", "XAGUSD"])
const CRYPTO_ASSETS = new Set(["BTCUSD", "ETHUSD", "SOLUSD"])

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function asNum(...vals: readonly unknown[]): number | null {
  for (const v of vals) {
    if (typeof v === "number" && Number.isFinite(v)) return v
  }
  return null
}

function asBool(...vals: readonly unknown[]): boolean {
  for (const v of vals) {
    if (typeof v === "boolean") return v
  }
  return false
}

export function buildBookAwareDedupKey(
  userId: string,
  tradeId: string,
  reason: BookAwareAlertReason,
  bucketKey: string
): string {
  return `book_risk:${userId}:${tradeId}:${reason}:${bucketKey}`
}

export function matchesRecentBookAlertCooldown(
  recentHistory: readonly RecentBookAlertHistoryRow[],
  userId: string,
  tradeId: string,
  reason: BookAwareAlertReason,
  cutoffMs: number
): boolean {
  const prefix = `book_risk:${userId}:${tradeId}:${reason}:`
  return recentHistory.some(
    (row) =>
      row.userId === userId &&
      typeof row.dedupKey === "string" &&
      row.dedupKey.startsWith(prefix) &&
      row.createdAt.getTime() >= cutoffMs
  )
}

interface ParsedAssetImpactState {
  readonly score: number
  readonly verdict: string
  readonly cryptoVeto: boolean
  readonly metalsDefensive: boolean
  readonly bis1380DashForCash: boolean
}

function hasBis1380DriverVeto(rawDrivers: unknown): boolean {
  if (!Array.isArray(rawDrivers)) return false
  for (const drv of rawDrivers) {
    const d = asRecord(drv)
    if (!d || String(d.id ?? "").trim().toLowerCase() !== "geo_energy_gold_bis1380") continue
    const val = String(d.value ?? "").toLowerCase()
    const reading = String(d.reading ?? d.reason_en ?? "").toLowerCase()
    if (val.includes("veto") || reading.includes("veto")) return true
  }
  return false
}

function parseImpactAssetStates(
  payload: Record<string, unknown> | null | undefined
): Map<string, ParsedAssetImpactState> {
  const out = new Map<string, ParsedAssetImpactState>()
  if (!payload || !Array.isArray(payload.assets)) return out
  for (const item of payload.assets) {
    const rec = asRecord(item)
    if (!rec || typeof rec.symbol !== "string") continue
    const sym = normalizeCrmSymbolWithSign(rec.symbol).asset
    const score = asNum(rec.score, rec.score20d, rec.score_20d) ?? 0
    const verdict = typeof rec.verdict === "string" ? rec.verdict.trim().toUpperCase() : "MIXED"
    const cryptoCtx = asRecord(rec.crypto_risk_context ?? rec.cryptoRiskContext)
    const metalsCtx = asRecord(rec.metals_regime_context ?? rec.metalsRegimeContext)
    const metalsOv = asRecord(rec.metals_defensive_overlay ?? rec.metalsDefensiveOverlay)
    const fastBias = asRecord(rec.fast_daily_bias ?? rec.fastDailyBias)
    out.set(sym, {
      score,
      verdict,
      cryptoVeto: asBool(cryptoCtx?.veto_active, cryptoCtx?.vetoActive, rec.veto_active, rec.vetoActive),
      metalsDefensive: asBool(
        metalsCtx?.defensive_long_overlay_active,
        metalsCtx?.defensiveLongOverlayActive,
        metalsOv?.active,
        rec.defensive_overlay_active,
        rec.defensiveOverlayActive
      ),
      bis1380DashForCash:
        asBool(
          rec.bis_1380_veto,
          rec.bis1380Veto,
          rec.gold_dash_for_cash,
          fastBias?.bis_1380_dash_for_cash,
          fastBias?.dash_for_cash_veto
        ) ||
        hasBis1380DriverVeto(fastBias?.drivers) ||
        hasBis1380DriverVeto(rec.drivers)
    })
  }
  return out
}

export function extractSystemicDeltaArZ(
  snapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
): number | null {
  const candidates = [
    snapshots["quant:daily_action_sheet"],
    snapshots["quant:systemic_risk"],
    snapshots["quant:cross_asset"],
    snapshots["regime"]
  ]
  for (const snap of candidates) {
    const rec = asRecord(snap)
    if (!rec) continue
    const regimeCtx = asRecord(rec.regimeContext ?? rec.regime_context)
    const sysRisk = asRecord(regimeCtx?.systemicRisk ?? regimeCtx?.systemic_risk ?? rec.systemicRisk ?? rec.systemic_risk)
    const ar = asRecord(rec.absorptionRatio ?? rec.absorption_ratio ?? sysRisk?.absorptionRatio ?? sysRisk?.absorption_ratio)
    const val = asNum(
      sysRisk?.deltaArZ, sysRisk?.delta_ar_z, sysRisk?.arDeltaZ, sysRisk?.ar_delta_z,
      ar?.deltaArZ, ar?.delta_ar_z, ar?.arDeltaZ, ar?.ar_delta_z,
      rec.deltaArZ, rec.delta_ar_z, rec.arDeltaZ, rec.ar_delta_z
    )
    if (val !== null) return val
  }
  return null
}

function isOpposingImpact(effectiveDirection: "LONG" | "SHORT", state: ParsedAssetImpactState): boolean {
  return effectiveDirection === "LONG"
    ? state.verdict === "HEADWIND" || state.score <= -20
    : state.verdict === "TAILWIND" || state.score >= 20
}

export interface ParsedBreakingCatalyst {
  readonly archetype: string
  readonly label: string
  readonly headline: string | null
  readonly velocityRatio: number | null
  readonly affectedAssets: readonly string[]
  readonly empiricalByAsset: Readonly<
    Record<string, { readonly medianD0Pct: number | null; readonly n: number; readonly lowSample: boolean }>
  >
}

export function extractBreakingCatalysts(
  payload: Record<string, unknown> | null | undefined
): ParsedBreakingCatalyst[] {
  const rec = asRecord(payload)
  const rawActive = rec?.activeCatalysts ?? rec?.active_catalysts
  if (!rec || !Array.isArray(rawActive) || rawActive.length === 0) return []
  const table = asRecord(rec.empiricalImpactTable ?? rec.empirical_impact_table)
  const out: ParsedBreakingCatalyst[] = []

  for (const item of rawActive) {
    const c = asRecord(item)
    const archetype = String(c?.archetype ?? c?.code ?? c?.id ?? "").trim().toUpperCase()
    if (!c || !archetype) continue
    const label = String(c.label ?? c.title ?? archetype).trim()
    const hRaw = c.headline ?? c.latestHeadline ?? c.sampleHeadline ?? c.topHeadline
    const headline = typeof hRaw === "string" && hRaw.trim() ? hRaw.trim() : null
    const velocityRatio = asNum(c.velocityRatio, c.velocity_ratio)
    const assetSet = new Set<string>()
    const rawAssets = c.affectedAssets ?? c.affected_assets ?? c.assets
    if (Array.isArray(rawAssets)) {
      for (const a of rawAssets) {
        if (typeof a === "string" && a.trim()) assetSet.add(normalizeCrmSymbolWithSign(a).asset)
      }
    }
    const tableAssets = asRecord(asRecord(table?.[archetype])?.assets)
    const empiricalByAsset: Record<string, { readonly medianD0Pct: number | null; readonly n: number; readonly lowSample: boolean }> = {}
    if (tableAssets) {
      for (const [k, v] of Object.entries(tableAssets)) {
        const aRec = asRecord(v)
        if (!aRec) continue
        const canon = normalizeCrmSymbolWithSign(k).asset
        const nVal = Math.max(0, Math.floor(asNum(aRec.n) ?? 0))
        empiricalByAsset[canon] = {
          medianD0Pct: asNum(aRec.medianD0Pct, aRec.median_d0_pct),
          n: nVal,
          lowSample: typeof aRec.lowSample === "boolean" ? aRec.lowSample : nVal < 5
        }
        if (assetSet.size === 0) assetSet.add(canon)
      }
    }
    if (assetSet.size === 0) continue
    out.push({ archetype, label, headline, velocityRatio, affectedAssets: Array.from(assetSet), empiricalByAsset })
  }
  return out
}

export function extractOptedInCatalystUserIds(
  prefRows: readonly { readonly userId: string; readonly layoutJson: Record<string, unknown> | null }[],
  ruleRows: readonly { readonly userId: string; readonly name: string; readonly symbol: string | null; readonly enabled: boolean }[] = []
): Set<string> {
  const opted = new Set<string>()
  for (const row of prefRows) {
    const layout = asRecord(row.layoutJson)
    if (!layout) continue
    const presets = layout.bookAwareAlertPresets ?? layout.alertPresets
    if (
      layout.breakingCatalystSpike === true ||
      layout.enableBreakingCatalystAlert === true ||
      (Array.isArray(presets) && presets.some((p) => typeof p === "string" && p.trim().toUpperCase() === "BREAKING_CATALYST_SPIKE"))
    ) {
      opted.add(row.userId)
    }
  }
  for (const rule of ruleRows) {
    if (!rule.enabled) continue
    if (
      (rule.symbol ?? "").trim().toUpperCase() === "BREAKING_CATALYST_SPIKE" ||
      rule.name.trim().toUpperCase().includes("BREAKING_CATALYST_SPIKE")
    ) {
      opted.add(rule.userId)
    }
  }
  return opted
}

function isUserOptedInCatalyst(
  userId: string,
  optedInUserIds?: ReadonlySet<string> | readonly string[],
  enabledPresetsByUser?: Readonly<Record<string, readonly string[]>>
): boolean {
  if (optedInUserIds instanceof Set && optedInUserIds.has(userId)) return true
  if (Array.isArray(optedInUserIds) && optedInUserIds.includes(userId)) return true
  const presets = enabledPresetsByUser?.[userId]
  return Boolean(presets && presets.some((p) => p.trim().toUpperCase() === "BREAKING_CATALYST_SPIKE"))
}

export function detectBookAwareAlerts(input: {
  readonly openTrades: readonly BookAwareOpenTradeRow[]
  readonly previousSnapshots?: Readonly<Record<string, Record<string, unknown> | undefined>>
  readonly nextSnapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
  readonly recentHistory?: readonly RecentBookAlertHistoryRow[]
  readonly optedInCatalystUserIds?: ReadonlySet<string> | readonly string[]
  readonly enabledPresetsByUser?: Readonly<Record<string, readonly string[]>>
  readonly nowMs?: number
  readonly cooldownHours?: number
}): PendingBookAwareAlert[] {
  if (input.openTrades.length === 0) return []
  const nowMs = input.nowMs ?? Date.now()
  const cooldownHours = Math.max(1, input.cooldownHours ?? DEFAULT_BOOK_ALERT_COOLDOWN_HOURS)
  const cutoffMs = nowMs - cooldownHours * 3_600_000
  const bucketKey = String(Math.floor(nowMs / (cooldownHours * 3_600_000)))
  const recent = input.recentHistory ?? []
  const prevAssets = parseImpactAssetStates(input.previousSnapshots?.["assets:impact"] ?? null)
  const nextAssets = parseImpactAssetStates(input.nextSnapshots["assets:impact"] ?? null)
  const nextRegime = extractRegimeState(input.nextSnapshots["regime"] ?? null)
  const deltaArZ = extractSystemicDeltaArZ(input.nextSnapshots)
  const upcoming12hEvents = input.nextSnapshots["quant:event_intelligence"]
    ? extractUpcoming72hEvents(input.nextSnapshots["quant:event_intelligence"], nowMs, 12)
    : []
  const activeCatalysts = extractBreakingCatalysts(input.nextSnapshots["quant:news_catalyst_impact"] ?? null)
  const compoundDashForCash = nextRegime.ebpGuard && (nextRegime.cashDrain || nextRegime.sofrGate)
  const alerts: PendingBookAwareAlert[] = []

  for (const tr of input.openTrades) {
    const mapping = normalizeCrmSymbolWithSign(tr.symbol)
    const effSign = (tr.direction === "short" ? -1 : 1) * mapping.sign
    const effectiveDirection: "LONG" | "SHORT" = effSign < 0 ? "SHORT" : "LONG"
    const sym = mapping.asset
    const rawSym = tr.symbol.trim().toUpperCase()
    const aliasNote = rawSym !== sym ? ` (${rawSym} mapped ${mapping.sign < 0 ? "inversely " : ""}-> ${effectiveDirection} ${sym})` : ""
    const nextAsset = nextAssets.get(sym)
    const prevAsset = prevAssets.get(sym)

    if (nextAsset) {
      const opposingNow = isOpposingImpact(effectiveDirection, nextAsset)
      const opposingPrev = prevAsset ? isOpposingImpact(effectiveDirection, prevAsset) : false
      if (
        opposingNow &&
        (!opposingPrev || !prevAsset) &&
        !matchesRecentBookAlertCooldown(recent, tr.userId, tr.id, "BOOK_HEADWIND_FLIP", cutoffMs)
      ) {
        alerts.push({
          userId: tr.userId, tradeId: tr.id, rawSymbol: rawSym, canonicalSymbol: sym, effectiveDirection,
          eventType: "BOOK_HEADWIND_FLIP", severity: "critical",
          title: `Book Risk: ${effectiveDirection} ${sym} flipped into ${nextAsset.verdict} (${nextAsset.score.toFixed(0)})`,
          detail: `Open position ${tr.direction.toUpperCase()} ${rawSym}${aliasNote} now opposes 20D IMPACT (${nextAsset.verdict}, score ${nextAsset.score.toFixed(0)}). Review stop or trim exposure.`,
          dedupKey: buildBookAwareDedupKey(tr.userId, tr.id, "BOOK_HEADWIND_FLIP", bucketKey), cooldownHours
        })
      }
    }

    const vetoReasons: string[] = []
    if (CRYPTO_ASSETS.has(sym) && effectiveDirection === "LONG" && nextAsset?.cryptoVeto) vetoReasons.push("RQ-03 Crypto Hard Veto (0.00x)")
    if (METALS_ASSETS.has(sym) && effectiveDirection === "LONG" && (nextAsset?.bis1380DashForCash || compoundDashForCash)) {
      vetoReasons.push("BIS-1380 Gold Dash-for-Cash Veto")
    }
    if (METALS_ASSETS.has(sym) && effectiveDirection === "SHORT" && nextAsset?.metalsDefensive) {
      vetoReasons.push("RQ-02 Metals Defensive Overlay (Short Veto)")
    }
    if (RISK_ON_ASSETS.has(sym) && effectiveDirection === "LONG" && nextRegime.ebpGuard) vetoReasons.push("EBP Tail-Risk Guard Active")

    if (vetoReasons.length > 0 && !matchesRecentBookAlertCooldown(recent, tr.userId, tr.id, "BOOK_HARD_VETO", cutoffMs)) {
      alerts.push({
        userId: tr.userId, tradeId: tr.id, rawSymbol: rawSym, canonicalSymbol: sym, effectiveDirection,
        eventType: "BOOK_HARD_VETO", severity: "critical",
        title: `Hard Veto on Open Position: ${effectiveDirection} ${sym}`,
        detail: `Open trade ${tr.direction.toUpperCase()} ${rawSym}${aliasNote} breached active veto guardrail: ${vetoReasons.join("; ")}.`,
        dedupKey: buildBookAwareDedupKey(tr.userId, tr.id, "BOOK_HARD_VETO", bucketKey), cooldownHours
      })
    }

    if (deltaArZ !== null && deltaArZ > 1.0 && !matchesRecentBookAlertCooldown(recent, tr.userId, tr.id, "BOOK_SYSTEMIC_RISK", cutoffMs)) {
      alerts.push({
        userId: tr.userId, tradeId: tr.id, rawSymbol: rawSym, canonicalSymbol: sym, effectiveDirection,
        eventType: "BOOK_SYSTEMIC_RISK", severity: "critical",
        title: `Systemic Coupling Spike (ΔAR Z = ${deltaArZ.toFixed(2)}) on ${sym}`,
        detail: `Absorption Ratio shift ΔAR Z (${deltaArZ.toFixed(2)} > 1.0) indicates tight systemic correlation risk across open trade ${tr.direction.toUpperCase()} ${rawSym}${aliasNote}.`,
        dedupKey: buildBookAwareDedupKey(tr.userId, tr.id, "BOOK_SYSTEMIC_RISK", bucketKey), cooldownHours
      })
    }

    for (const ev of upcoming12hEvents) {
      if (ev.hoursUntil < 0 || ev.hoursUntil > 12) continue
      const sigma = ev.sigmaJByAssetPct[sym] ?? ev.sigmaJByAssetPct["*"] ?? 0
      if (!Number.isFinite(sigma) || sigma < 0.75) continue
      const evBucket = (ev.id ?? ev.eventType ?? "event").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 48)
      const dedupKey = buildBookAwareDedupKey(tr.userId, tr.id, "BOOK_EVENT_RISK_12H", evBucket)
      if (recent.some((row) => row.userId === tr.userId && row.dedupKey === dedupKey)) continue
      alerts.push({
        userId: tr.userId, tradeId: tr.id, rawSymbol: rawSym, canonicalSymbol: sym, effectiveDirection,
        eventType: "BOOK_EVENT_RISK_12H", severity: sigma >= 1.5 ? "critical" : "warn",
        title: `Event Risk (<12h): ${ev.title} impacts open ${sym} (σ_J ≈ ${sigma.toFixed(2)}%)`,
        detail: `High-impact release ${ev.title} occurs in ${ev.hoursUntil.toFixed(1)}h with implied move σ_J=${sigma.toFixed(2)}% on ${sym} (open ${tr.direction.toUpperCase()} ${rawSym}${aliasNote}).`,
        dedupKey, cooldownHours
      })
    }

    if (activeCatalysts.length > 0 && isUserOptedInCatalyst(tr.userId, input.optedInCatalystUserIds, input.enabledPresetsByUser)) {
      for (const cat of activeCatalysts) {
        if (!cat.affectedAssets.includes(sym)) continue
        const archSafe = cat.archetype.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 36)
        const dedupPrefix = `book_risk:${tr.userId}:${tr.id}:BREAKING_CATALYST_SPIKE:${archSafe}_`
        if (recent.some((r) => r.userId === tr.userId && typeof r.dedupKey === "string" && r.dedupKey.startsWith(dedupPrefix) && r.createdAt.getTime() >= cutoffMs)) {
          continue
        }
        const emp = cat.empiricalByAsset[sym]
        const empNote = emp && emp.medianD0Pct !== null
          ? ` Historical median D0 ${emp.medianD0Pct >= 0 ? "+" : ""}${emp.medianD0Pct.toFixed(2)}% (n=${emp.n}${emp.lowSample ? ", LOW_SAMPLE" : ""}).`
          : ""
        const velNote = cat.velocityRatio !== null ? ` (${cat.velocityRatio.toFixed(1)}x news velocity)` : ""
        const headlineNote = cat.headline ? ` Headline: ${cat.headline}.` : ""
        alerts.push({
          userId: tr.userId, tradeId: tr.id, rawSymbol: rawSym, canonicalSymbol: sym, effectiveDirection,
          eventType: "BREAKING_CATALYST_SPIKE",
          severity: cat.velocityRatio !== null && cat.velocityRatio >= 2.5 ? "critical" : "warn",
          title: `Breaking Catalyst (${cat.archetype}): impacts open ${effectiveDirection} ${sym}`,
          detail: `Active catalyst ${cat.label}${velNote} touches open trade ${tr.direction.toUpperCase()} ${rawSym}${aliasNote}.${empNote}${headlineNote}`,
          dedupKey: buildBookAwareDedupKey(tr.userId, tr.id, "BREAKING_CATALYST_SPIKE", `${archSafe}_${bucketKey}`),
          cooldownHours
        })
      }
    }
  }
  return alerts
}

export function evaluateAndLogBookAwareAlerts(
  input: {
    readonly previousSnapshots?: Readonly<Record<string, Record<string, unknown> | undefined>>
    readonly nextSnapshots: Readonly<Record<string, Record<string, unknown> | undefined>>
    readonly broadcastChannel?: WatchAlertChannel
    readonly adminUserIds?: ReadonlySet<string> | readonly string[]
    readonly optedInCatalystUserIds?: ReadonlySet<string> | readonly string[]
    readonly nowMs?: number
    readonly cooldownHours?: number
  },
  deliveryOptions?: DeliverWatchAlertOptions
) {
  return Effect.gen(function* () {
    const hasCatalystSnap = Boolean(input.nextSnapshots["quant:news_catalyst_impact"])
    const relevant =
      Boolean(input.nextSnapshots["assets:impact"]) ||
      Boolean(input.nextSnapshots["regime"]) ||
      Boolean(input.nextSnapshots["quant:daily_action_sheet"]) ||
      Boolean(input.nextSnapshots["quant:systemic_risk"]) ||
      Boolean(input.nextSnapshots["quant:cross_asset"]) ||
      Boolean(input.nextSnapshots["quant:event_intelligence"]) ||
      hasCatalystSnap
    if (!relevant) return 0

    const dbService = yield* DbService
    const nowMs = input.nowMs ?? Date.now()
    const cooldownHours = Math.max(1, input.cooldownHours ?? DEFAULT_BOOK_ALERT_COOLDOWN_HOURS)
    const [openTrades, recentRows] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select({
                id: tradeJournals.id, userId: tradeJournals.userId, symbol: tradeJournals.symbol,
                direction: tradeJournals.direction, notionalValue: tradeJournals.notionalValue, riskAmount: tradeJournals.riskAmount
              })
              .from(tradeJournals)
              .where(isNull(tradeJournals.closedAt)),
          "loadAllOpenTradesForBookAlerts"
        ),
        dbService.query(
          (db) =>
            db
              .select({ userId: watchAlertHistory.userId, dedupKey: watchAlertHistory.dedupKey, createdAt: watchAlertHistory.createdAt })
              .from(watchAlertHistory)
              .where(
                and(
                  inArray(watchAlertHistory.eventType, [
                    "BOOK_HEADWIND_FLIP", "BOOK_HARD_VETO", "BOOK_SYSTEMIC_RISK",
                    "BOOK_EVENT_RISK_12H", "BREAKING_CATALYST_SPIKE"
                  ]),
                  gte(watchAlertHistory.createdAt, new Date(nowMs - cooldownHours * 3_600_000))
                )
              ),
          "loadRecentBookAlertHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    let optedInCatalystUserIds: ReadonlySet<string> | readonly string[] | undefined = input.optedInCatalystUserIds
    if (!optedInCatalystUserIds && hasCatalystSnap && openTrades.length > 0) {
      const userIds = Array.from(new Set(openTrades.map((t) => t.userId)))
      const [prefRows, ruleRows] = yield* Effect.all(
        [
          dbService.query(
            (db) =>
              db
                .select({ userId: watchUserPreferences.userId, layoutJson: watchUserPreferences.layoutJson })
                .from(watchUserPreferences)
                .where(inArray(watchUserPreferences.userId, userIds)),
            "loadBookCatalystOptInPrefs"
          ),
          dbService.query(
            (db) =>
              db
                .select({
                  userId: watchAlertRules.userId, name: watchAlertRules.name,
                  symbol: watchAlertRules.symbol, enabled: watchAlertRules.enabled
                })
                .from(watchAlertRules)
                .where(and(inArray(watchAlertRules.userId, userIds), eq(watchAlertRules.enabled, true))),
            "loadBookCatalystOptInRules"
          )
        ],
        { concurrency: "unbounded" }
      )
      optedInCatalystUserIds = extractOptedInCatalystUserIds(prefRows, ruleRows)
    }

    const pending = detectBookAwareAlerts({
      openTrades, previousSnapshots: input.previousSnapshots, nextSnapshots: input.nextSnapshots,
      recentHistory: recentRows, optedInCatalystUserIds, nowMs, cooldownHours
    })
    if (pending.length === 0) return 0

    const now = new Date(nowMs)
    const configuredBroadcast: WatchAlertChannel = input.broadcastChannel ?? "in_app"
    let adminUserIdSet = new Set<string>()
    if (configuredBroadcast !== "in_app") {
      if (input.adminUserIds) {
        adminUserIdSet = new Set(input.adminUserIds)
      } else {
        const pendingUserIds = Array.from(new Set(pending.map((p) => p.userId)))
        const adminRows = yield* dbService.query(
          (db) =>
            db
              .select({ userId: userRoles.userId })
              .from(userRoles)
              .innerJoin(roles, eq(userRoles.roleId, roles.id))
              .where(and(inArray(userRoles.userId, pendingUserIds), eq(roles.isAdmin, true))),
          "loadAdminUserIdsForBookAlerts"
        )
        adminUserIdSet = new Set(adminRows.map((r) => r.userId))
      }
    }
    const flags = yield* Effect.forEach(
      pending,
      (item) =>
        Effect.gen(function* () {
          const itemChannel: WatchAlertChannel =
            configuredBroadcast !== "in_app" && adminUserIdSet.has(item.userId)
              ? configuredBroadcast
              : "in_app"
          const claimed = yield* dbService.query(
            (db) =>
              db
                .insert(watchAlertHistory)
                .values({
                  id: randomUUID(), userId: item.userId, eventType: item.eventType, severity: item.severity,
                  symbol: item.canonicalSymbol, title: item.title, detail: item.detail,
                  deliveredChannels: ["in_app"], dedupKey: item.dedupKey, readAt: null, createdAt: now
                })
                .onConflictDoNothing({ target: watchAlertHistory.dedupKey })
                .returning({ id: watchAlertHistory.id }),
            "claimBookAwareAlertHistory"
          )
          const claimedRow = claimed[0]
          if (!claimedRow) return false
          const delivery = yield* dispatchAlertSafely(
            {
              channel: itemChannel, title: item.title, detail: item.detail,
              severity: item.severity, symbol: item.canonicalSymbol, eventType: item.eventType
            },
            deliveryOptions
          )
          if (delivery.deliveredChannels.length > 1 || delivery.deliveredChannels[0] !== "in_app") {
            yield* dbService.query(
              (db) =>
                db
                  .update(watchAlertHistory)
                  .set({ deliveredChannels: [...delivery.deliveredChannels] })
                  .where(eq(watchAlertHistory.id, claimedRow.id)),
              "updateBookAwareAlertDeliveredChannels"
            )
          }
          return true
        }),
      { concurrency: 5 }
    )
    return flags.filter(Boolean).length
  }).pipe(Effect.withSpan("watch.alerts.evaluateBookAware"))
}
