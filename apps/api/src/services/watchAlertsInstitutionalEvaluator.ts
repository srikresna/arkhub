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
import { asAlertRecord, dispatchAlertSafely } from "./watchAlertsEvaluator"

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

export const INSTITUTIONAL_ALERT_DEFAULTS = {
  repoDvpSofrBp: 15,
  repoDvpSofrCriticalBp: 25,
  repoGcfTriBp: 15,
  xccyEurGbpShortageBp: -25,
  xccyJpyShortageBp: -45,
  xccyProxyShortageBp: -40,
  stableFiatDepegBp: 50,
  stableUsdeDepegBp: 100,
  deribitDvolShock: 75,
  deribitSlopeInvert: -5,
  deribitRr25Panic: -8,
  comexRegPctFloor: 25,
  comexDailyDrainPct: 5,
  cushingTankFloorMbbl: 22,
  cushingWowShockMbbl: 3,
  cushingZThreshold: 2.0
} as const

function toNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

function toStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

export function isQuarterEndOrTaxDate(isoDate: string): {
  readonly isWindowDressing: boolean
  readonly reason: string | null
} {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim())
  if (!m) return { isWindowDressing: false, reason: null }
  const month = Number(m[2])
  const day = Number(m[3])

  const isQeEnd =
    (month === 3 && day >= 29) ||
    (month === 6 && day >= 28) ||
    (month === 9 && day >= 28) ||
    (month === 12 && day >= 29)
  const isQeStart = (month === 1 || month === 4 || month === 7 || month === 10) && day <= 2
  if (isQeEnd || isQeStart) {
    return { isWindowDressing: true, reason: "Quarter-end balance-sheet window-dressing" }
  }

  const isTaxDate = (month === 4 || month === 6 || month === 9 || month === 12) && day >= 14 && day <= 16
  if (isTaxDate) {
    return { isWindowDressing: true, reason: "US Treasury tax-date settlement" }
  }
  return { isWindowDressing: false, reason: null }
}

function extractRepoSpread(bundle: Record<string, unknown> | null): {
  readonly ts: string
  readonly dvpSofrBp: number | null
  readonly gcfTriBp: number | null
} {
  const charts = asAlertRecord(bundle?.i096_plumbing_energy_charts)
  const hist = Array.isArray(charts?.ofr_repo_history) ? charts.ofr_repo_history : []
  const lastHist = hist.length > 0 ? asAlertRecord(hist[hist.length - 1]) : null
  if (lastHist) {
    const dvp = toNum(lastHist.dvp_rate)
    const sofr = toNum(lastHist.sofr_rate)
    const gcf = toNum(lastHist.gcf_rate)
    const tri = toNum(lastHist.tri_rate)
    return {
      ts: toStr(lastHist.ts) ?? toStr(charts?.as_of) ?? "unknown",
      dvpSofrBp: dvp !== null && sofr !== null ? Math.round((dvp - sofr) * 1000) / 10 : null,
      gcfTriBp: gcf !== null && tri !== null ? Math.round((gcf - tri) * 1000) / 10 : null
    }
  }

  const vol = asAlertRecord(bundle?.i095_vol_plumbing)
  const repoRows = Array.isArray(vol?.ofr_repo) ? vol.ofr_repo : []
  let dvp: number | null = null
  let gcf: number | null = null
  let tri: number | null = null
  let sofr: number | null = null
  let ts = toStr(vol?.as_of) ?? "unknown"
  for (const item of repoRows) {
    const rec = asAlertRecord(item)
    if (!rec) continue
    const sid = toStr(rec.series_id) ?? ""
    const val = toNum(rec.rate_or_val)
    if (toStr(rec.ts)) ts = toStr(rec.ts)!
    if (sid === "OFR:REPO_DVP_RATE") dvp = val
    else if (sid === "OFR:REPO_GCF_RATE") gcf = val
    else if (sid === "OFR:REPO_TRI_RATE") tri = val
    else if (sid === "FRED:SOFR") sofr = val
  }
  return {
    ts,
    dvpSofrBp: dvp !== null && sofr !== null ? Math.round((dvp - sofr) * 1000) / 10 : null,
    gcfTriBp: gcf !== null && tri !== null ? Math.round((gcf - tri) * 1000) / 10 : null
  }
}

function isBasisSqueezeActive(bundle: Record<string, unknown> | null): {
  readonly active: boolean
  readonly asOf: string
  readonly crowdedCount: number
  readonly dvpSofrBp: number | null
} {
  const cot = asAlertRecord(bundle?.i096_cot_matrix_30)
  const asOf = toStr(cot?.as_of) ?? "unknown"
  const groups = asAlertRecord(cot?.groups)
  const rates = Array.isArray(groups?.rates) ? groups.rates : []
  const ustCodes = new Set(["ZT", "ZF", "ZN", "ZB", "UB"])
  let crowdedCount = 0
  for (const row of rates) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const code = (toStr(rec.code) ?? "").toUpperCase()
    const z3y = toNum(rec.z_3y)
    if (ustCodes.has(code) && z3y !== null && z3y <= -1.5) {
      crowdedCount += 1
    }
  }
  const repo = extractRepoSpread(bundle)
  const flag = cot?.basis_trade_squeeze === true
  const derived =
    crowdedCount >= 2 && repo.dvpSofrBp !== null && repo.dvpSofrBp >= INSTITUTIONAL_ALERT_DEFAULTS.repoDvpSofrBp
  return {
    active: flag || derived,
    asOf,
    crowdedCount,
    dvpSofrBp: repo.dvpSofrBp
  }
}

function extractXccyShortages(bundle: Record<string, unknown> | null): Map<
  string,
  { readonly pair: string; readonly frontBp: number; readonly rateQuality: string; readonly asOf: string }
> {
  const out = new Map<
    string,
    { readonly pair: string; readonly frontBp: number; readonly rateQuality: string; readonly asOf: string }
  >()
  const gfx = asAlertRecord(bundle?.i095_global_fx_flows)
  const xccy = asAlertRecord(gfx?.fx_xccy_term_structure)
  const asOf = toStr(xccy?.as_of) ?? toStr(gfx?.as_of) ?? "unknown"
  const pairs = Array.isArray(xccy?.pairs) ? xccy.pairs : []
  for (const row of pairs) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const pair = (toStr(rec.pair) ?? "").toUpperCase()
    const frontBp = toNum(rec.front_3m_bp)
    const state = (toStr(rec.state) ?? "").toUpperCase()
    const rateQuality = toStr(rec.rate_quality) ?? "unknown"
    if (!pair || frontBp === null) continue
    const isProxy = rateQuality === "sovereign_proxy" || pair === "AUDUSD"
    const thresh = isProxy
      ? INSTITUTIONAL_ALERT_DEFAULTS.xccyProxyShortageBp
      : pair === "USDJPY"
        ? INSTITUTIONAL_ALERT_DEFAULTS.xccyJpyShortageBp
        : INSTITUTIONAL_ALERT_DEFAULTS.xccyEurGbpShortageBp
    const triggered = frontBp <= thresh || (!isProxy && (state === "SHORTAGE" || state === "USD_SHORTAGE"))
    if (triggered) {
      out.set(pair, { pair, frontBp, rateQuality, asOf })
    }
  }
  return out
}

function extractStableDepegs(bundle: Record<string, unknown> | null): Map<
  string,
  { readonly symbol: string; readonly devBp: number; readonly isSynthetic: boolean; readonly ts: string }
> {
  const out = new Map<
    string,
    { readonly symbol: string; readonly devBp: number; readonly isSynthetic: boolean; readonly ts: string }
  >()
  const crypto = asAlertRecord(bundle?.i095_crypto_inst)
  const rows = Array.isArray(crypto?.stablecoins) ? crypto.stablecoins : []
  const fallbackTs = toStr(crypto?.as_of) ?? "unknown"
  for (const row of rows) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const sym = (toStr(rec.symbol) ?? "").toUpperCase()
    const devBp = toNum(rec.peg_dev_bp)
    if (!sym || devBp === null) continue
    const isSynthetic = sym === "USDE"
    const thresh = isSynthetic
      ? INSTITUTIONAL_ALERT_DEFAULTS.stableUsdeDepegBp
      : INSTITUTIONAL_ALERT_DEFAULTS.stableFiatDepegBp
    if (Math.abs(devBp) >= thresh) {
      out.set(sym, { symbol: sym, devBp, isSynthetic, ts: toStr(rec.ts) ?? fallbackTs })
    }
  }
  return out
}

function extractDeribitShocks(bundle: Record<string, unknown> | null): Map<
  string,
  { readonly ccy: string; readonly dvol: number | null; readonly slope: number | null; readonly rr25: number | null; readonly ts: string }
> {
  const out = new Map<
    string,
    { readonly ccy: string; readonly dvol: number | null; readonly slope: number | null; readonly rr25: number | null; readonly ts: string }
  >()
  const crypto = asAlertRecord(bundle?.i095_crypto_inst)
  const rows = Array.isArray(crypto?.deribit) ? crypto.deribit : []
  const fallbackTs = toStr(crypto?.as_of) ?? "unknown"
  for (const row of rows) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const ccy = (toStr(rec.currency) ?? "").toUpperCase()
    if (!ccy) continue
    const dvol = toNum(rec.dvol_close)
    const slope = toNum(rec.iv_term_slope_30_7)
    const rr25 = toNum(rec.rr25_7d)
    const dvolHigh = dvol !== null && dvol >= INSTITUTIONAL_ALERT_DEFAULTS.deribitDvolShock
    const backwardPanic =
      slope !== null &&
      slope <= INSTITUTIONAL_ALERT_DEFAULTS.deribitSlopeInvert &&
      rr25 !== null &&
      rr25 <= INSTITUTIONAL_ALERT_DEFAULTS.deribitRr25Panic
    if (dvolHigh || backwardPanic) {
      out.set(ccy, { ccy, dvol, slope, rr25, ts: toStr(rec.ts) ?? fallbackTs })
    }
  }
  return out
}

function extractComexDrains(bundle: Record<string, unknown> | null): Map<
  string,
  { readonly metal: string; readonly regPct: number | null; readonly drainPct: number | null; readonly ts: string }
> {
  const out = new Map<
    string,
    { readonly metal: string; readonly regPct: number | null; readonly drainPct: number | null; readonly ts: string }
  >()
  const me = asAlertRecord(bundle?.i095_metals_energy)
  const rows = Array.isArray(me?.comex_stocks) ? me.comex_stocks : []
  const fallbackTs = toStr(me?.as_of) ?? "unknown"
  for (const row of rows) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const metal = (toStr(rec.metal) ?? "").toUpperCase()
    if (!metal) continue
    const regPct = toNum(rec.registered_pct)
    const reg = toNum(rec.registered)
    const dailyChg = toNum(rec.daily_change)
    const drainPct =
      reg !== null && reg > 0 && dailyChg !== null && dailyChg < 0
        ? Math.round((Math.abs(dailyChg) / reg) * 1000) / 10
        : null
    const lowShare = regPct !== null && regPct <= INSTITUTIONAL_ALERT_DEFAULTS.comexRegPctFloor
    const sharpDrain = drainPct !== null && drainPct >= INSTITUTIONAL_ALERT_DEFAULTS.comexDailyDrainPct
    if (lowShare || sharpDrain) {
      out.set(metal, { metal, regPct, drainPct, ts: toStr(rec.ts) ?? fallbackTs })
    }
  }
  return out
}

function extractEiaCushingShock(bundle: Record<string, unknown> | null): {
  readonly active: boolean
  readonly valMbbl: number | null
  readonly wowMbbl: number | null
  readonly z5y: number | null
  readonly pctile5y: number | null
  readonly ts: string
} {
  const me = asAlertRecord(bundle?.i095_metals_energy)
  const eia = asAlertRecord(me?.eia_weekly)
  const rows = Array.isArray(eia?.rows) ? eia.rows : []
  const fallbackTs = toStr(eia?.as_of) ?? toStr(me?.as_of) ?? "unknown"
  for (const row of rows) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const sid = (toStr(rec.series_id) ?? "").toUpperCase()
    const name = (toStr(rec.name) ?? "").toLowerCase()
    if (!sid.includes("CUSHING") && !sid.includes("YCUOK") && !name.includes("cushing")) continue
    const rawVal = toNum(rec.value)
    const rawWow = toNum(rec.wow_change)
    const unit = (toStr(rec.unit) ?? "").toUpperCase()
    const scale = unit === "MBBL" ? 1 / 1000 : 1
    const valMbbl = rawVal !== null ? Math.round(rawVal * scale * 100) / 100 : null
    const wowMbbl = rawWow !== null ? Math.round(rawWow * scale * 100) / 100 : null
    const z5y = toNum(rec.z_seasonal_5y)
    const pctile5y = toNum(rec.pctile_5y)
    const active =
      (z5y !== null && Math.abs(z5y) >= INSTITUTIONAL_ALERT_DEFAULTS.cushingZThreshold) ||
      (pctile5y !== null && pctile5y <= 10) ||
      (valMbbl !== null && valMbbl <= INSTITUTIONAL_ALERT_DEFAULTS.cushingTankFloorMbbl) ||
      (wowMbbl !== null && Math.abs(wowMbbl) >= INSTITUTIONAL_ALERT_DEFAULTS.cushingWowShockMbbl)
    return { active, valMbbl, wowMbbl, z5y, pctile5y, ts: toStr(rec.ts) ?? fallbackTs }
  }
  return { active: false, valMbbl: null, wowMbbl: null, z5y: null, pctile5y: null, ts: fallbackTs }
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
