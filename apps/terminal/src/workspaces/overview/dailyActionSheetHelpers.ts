import {
  computeCanonicalPositionSizing,
  resolveWatchDecisionConflict,
  type DailyActionSheetCrmConflict,
  type DecisionActionBucket,
  type DecisionDirection,
  type DecisionHorizonCap,
  type TradeDirection,
  type TradeWatchSnapshot
} from "@phark/shared"
import type { AssetImpactItem, WatchDecisionSheetResponse } from "@/lib/api"

type Rec = Record<string, unknown>

export interface NormalizedExpectancyCell {
  readonly scoreBucket: string
  readonly quadrant: string | null
  readonly usedFallback: boolean
  readonly sampleN: number
  readonly hitRate20dPct: number | null
  readonly median20dPct: number | null
  readonly directionalMedian20dPct: number | null
  readonly cvar5_20dPct: number | null
  readonly confidenceTier: string
}

export interface NormalizedUpcomingEvent {
  readonly active: boolean
  readonly title: string | null
  readonly hoursUntil: number | null
  readonly scheduledAtUtc: string | null
  readonly impact: string | null
  readonly highImpactFlag: boolean
}

export interface NormalizedActionSheetRow {
  readonly rank: number
  readonly symbol: string
  readonly name: string
  readonly group: AssetImpactItem["group"]
  readonly bucket: DecisionActionBucket
  readonly direction: DecisionDirection
  readonly vetoActive: boolean
  readonly maxRiskScalar: number
  readonly ruleFired: string
  readonly rulesApplied: readonly string[]
  readonly horizon: DecisionHorizonCap
  readonly convictionRankScore: number | null
  readonly score20d: number
  readonly verdict20d: "TAILWIND" | "MIXED" | "HEADWIND"
  readonly scoreFast1_5d: number | null
  readonly verdictFast1_5d: string | null
  readonly divergenceClass: string | null
  readonly walkforwardStatus: string | null
  readonly spotPrice: number | null
  readonly entryTrigger: number | null
  readonly invalidationLevel: number | null
  readonly invalidationReason: string | null
  readonly fairValueZ: number | null
  readonly fairValueRegimeDecoupled: boolean
  readonly stretch20Atr: number | null
  readonly impliedEventMovePct: number | null
  readonly impliedEventVolSource: string | null
  readonly upcomingEvent48h: NormalizedUpcomingEvent | null
  readonly ctaCompositeScore: number | null
  readonly gexRegime: string | null
  readonly zeroGammaFlip: number | null
  readonly conditionalExpectancy: NormalizedExpectancyCell | null
  readonly crmConflict: DailyActionSheetCrmConflict
}

export interface NormalizedDecisionSheetData {
  readonly available: boolean
  readonly isFallbackSynthesis: boolean
  readonly asOf: string | null
  readonly asOfUtc: string | null
  readonly regimeScore: number | null
  readonly dalioQuadrant: string | null
  readonly deltaArZ: number | null
  readonly systemicElevated: boolean
  readonly systemicStatus: string | null
  readonly nearestEvent48h: NormalizedUpcomingEvent | null
  readonly summary: {
    readonly totalAssets: number
    readonly topLongsCount: number
    readonly topShortsCount: number
    readonly waitPullbackCount: number
    readonly flatVetoedCount: number
    readonly avgRiskScalar: number
  }
  readonly openBookSummary: {
    readonly totalOpenTrades: number
    readonly openAssetCount: number
    readonly alignedCount: number
    readonly conflictCount: number
    readonly vetoConflictCount: number
  }
  readonly items: readonly NormalizedActionSheetRow[]
}

function asRec(v: unknown): Rec | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null
}

function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

function asStr(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) return v.trim()
  return null
}

function asBool(v: unknown): boolean {
  return v === true
}

function normalizeGroup(raw: unknown): AssetImpactItem["group"] {
  const up = String(raw ?? "").trim().toUpperCase()
  if (
    up === "METALS" ||
    up === "ENERGY" ||
    up === "INDICES" ||
    up === "FX" ||
    up === "FX_CROSS" ||
    up === "CRYPTO"
  ) {
    return up
  }
  return "FX"
}

function normalizeBucket(raw: unknown): DecisionActionBucket | null {
  const up = String(raw ?? "").trim().toUpperCase()
  if (up === "TOP_LONGS" || up === "TOP_SHORTS" || up === "WAIT_PULLBACK" || up === "FLAT_VETOED") {
    return up
  }
  return null
}

function normalizeDirection(raw: unknown): DecisionDirection | null {
  const up = String(raw ?? "").trim().toUpperCase()
  if (up === "LONG" || up === "SHORT" || up === "FLAT") return up
  return null
}

function normalizeHorizon(raw: unknown): DecisionHorizonCap {
  const up = String(raw ?? "").trim().toUpperCase()
  if (up === "20-60D" || up === "5-20D" || up === "1-5D" || up === "FLAT") return up
  return "5-20D"
}

function normalizeVerdict20d(raw: unknown, score20d: number): "TAILWIND" | "MIXED" | "HEADWIND" {
  const up = String(raw ?? "").trim().toUpperCase()
  if (up === "TAILWIND" || up === "MIXED" || up === "HEADWIND") return up
  if (score20d >= 15) return "TAILWIND"
  if (score20d <= -15) return "HEADWIND"
  return "MIXED"
}

function parseUpcomingEvent(raw: unknown): NormalizedUpcomingEvent | null {
  const rec = asRec(raw)
  if (!rec) return null
  const title = asStr(rec.title) ?? asStr(rec.name) ?? asStr(rec.event)
  const hoursUntil = asNum(rec.hoursUntil ?? rec.hours_until)
  const active = Boolean(rec.active) || (title !== null && hoursUntil !== null && hoursUntil <= 48)
  if (!active && !title) return null
  return {
    active,
    title,
    hoursUntil,
    scheduledAtUtc: asStr(rec.scheduledAtUtc ?? rec.scheduled_at_utc ?? rec.ts_utc),
    impact: asStr(rec.impact ?? rec.importance),
    highImpactFlag: asBool(rec.highImpactFlag ?? rec.high_impact_flag)
  }
}

function parseExpectancy(raw: unknown): NormalizedExpectancyCell | null {
  const rec = asRec(raw)
  if (!rec) return null
  const sampleN = Math.max(0, Math.round(asNum(rec.sampleN ?? rec.sample_n) ?? 0))
  return {
    scoreBucket: asStr(rec.scoreBucket ?? rec.bucket) ?? "NEUTRAL",
    quadrant: asStr(rec.quadrantUsed ?? rec.quadrant_used ?? rec.quadrant ?? rec.dalioQuadrant),
    usedFallback: asBool(
      rec.fallbackUsed ?? rec.fallback_used ?? rec.usedFallback ?? rec.fallbackToUnconditional
    ),
    sampleN,
    hitRate20dPct: asNum(rec.hitRate20dPct ?? rec.hit_rate_20d_pct),
    median20dPct: asNum(rec.median20dPct ?? rec.median_20d_pct),
    directionalMedian20dPct: asNum(rec.directionalMedian20dPct ?? rec.directional_median_20d_pct),
    cvar5_20dPct: asNum(rec.cvar5_20dPct ?? rec.cvar5_20d_pct),
    confidenceTier: asStr(rec.confidenceTier ?? rec.confidence_tier) ?? "INSUFFICIENT"
  }
}

function parseCrmConflict(raw: unknown): DailyActionSheetCrmConflict {
  const rec = asRec(raw)
  if (!rec) {
    return {
      openDirection: "FLAT",
      conflictStatus: "FLAT",
      openNotionalUsd: 0,
      openRiskUsd: 0,
      openTradeCount: 0,
      openTradeIds: []
    }
  }
  const openDirRaw = String(rec.openDirection ?? "FLAT").toUpperCase()
  const openDirection: DailyActionSheetCrmConflict["openDirection"] =
    openDirRaw === "LONG" || openDirRaw === "SHORT" || openDirRaw === "MIXED"
      ? openDirRaw
      : "FLAT"
  const statusRaw = String(rec.conflictStatus ?? "FLAT").toUpperCase()
  const conflictStatus: DailyActionSheetCrmConflict["conflictStatus"] =
    statusRaw === "ALIGNED" || statusRaw === "CONFLICT_HEADWIND" || statusRaw === "CONFLICT_VETO"
      ? statusRaw
      : "FLAT"
  const ids = Array.isArray(rec.openTradeIds)
    ? rec.openTradeIds.filter((x): x is string => typeof x === "string")
    : []
  return {
    openDirection,
    conflictStatus,
    openNotionalUsd: asNum(rec.openNotionalUsd) ?? 0,
    openRiskUsd: asNum(rec.openRiskUsd) ?? 0,
    openTradeCount: Math.max(0, Math.round(asNum(rec.openTradeCount) ?? ids.length)),
    openTradeIds: ids
  }
}

function parseRulesApplied(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry) => {
      if (typeof entry === "string") return entry.trim()
      const rec = asRec(entry)
      if (!rec) return ""
      return asStr(rec.ruleId ?? rec.id ?? rec.rule) ?? ""
    })
    .filter(Boolean)
}

const BUCKET_ORDER: Readonly<Record<DecisionActionBucket, number>> = {
  TOP_LONGS: 0,
  TOP_SHORTS: 1,
  WAIT_PULLBACK: 2,
  FLAT_VETOED: 3
}

export function normalizeDecisionSheetResponse(
  response: WatchDecisionSheetResponse | null | undefined,
  fallbackContext?: {
    readonly regimeScore?: number | null
    readonly quadrant?: string | null
    readonly deltaArZ?: number | null
  }
): NormalizedDecisionSheetData {
  const sheet = asRec(response?.decisionSheet)
  const regimeCtx = asRec(sheet?.regimeContext)
  const systemic = asRec(regimeCtx?.systemicRisk)
  const summaryRec = asRec(sheet?.summary)
  const openSummaryRec = asRec(response?.openBookSummary)

  const regimeScore = asNum(regimeCtx?.regimeScore ?? sheet?.regimeScore) ?? fallbackContext?.regimeScore ?? null
  const dalioQuadrant =
    asStr(regimeCtx?.dalioQuadrant ?? sheet?.dalioQuadrant) ?? fallbackContext?.quadrant ?? null
  const deltaArZ = asNum(systemic?.deltaArZ) ?? fallbackContext?.deltaArZ ?? null
  const systemicElevated = asBool(systemic?.elevated) || (deltaArZ !== null && deltaArZ > 1.0)
  const systemicStatus = asStr(systemic?.status)
  const nearestEvent48h = parseUpcomingEvent(regimeCtx?.nearestEvent48h)

  const rawItems = Array.isArray(response?.items) ? response.items : []
  const isFallbackSynthesis = !response?.available

  const rows: NormalizedActionSheetRow[] = []
  for (let i = 0; i < rawItems.length; i += 1) {
    const rec = asRec(rawItems[i])
    if (!rec) continue
    const symbol = asStr(rec.symbol ?? rec.asset)?.toUpperCase()
    if (!symbol) continue

    const name = asStr(rec.name) ?? symbol
    const group = normalizeGroup(rec.group)
    const score20d = asNum(rec.score20d ?? rec.score_20d ?? rec.score) ?? 0
    const verdict20d = normalizeVerdict20d(rec.verdict20d ?? rec.verdict, score20d)
    const fastObj = asRec(rec.fast_daily_bias)
    const scoreFast1_5d = asNum(rec.scoreFast1_5d ?? rec.score1_5d ?? fastObj?.score)
    const verdictFast1_5d = asStr(rec.verdictFast1_5d ?? fastObj?.verdict)
    const divergenceClass = asStr(rec.divergenceClass ?? rec.divergence_class)
    const walkforwardStatus = asStr(rec.walkforwardStatus ?? rec.walkforward_status)
    const priceEod = asRec(rec.price_eod)
    const spotPrice = asNum(rec.spotPrice ?? rec.spot_price ?? priceEod?.close)
    const stretch20Atr = asNum(rec.stretch20Atr ?? rec.stretch_20_atr)
    const fairValueZ = asNum(rec.fairValueZ ?? rec.fair_value_z)
    const fairValueRegimeDecoupled = asBool(
      rec.fairValueRegimeDecoupled ?? rec.fair_value_regime_decoupled
    )
    const impliedEventMovePct = asNum(rec.impliedEventMovePct ?? rec.implied_event_move_pct)
    const impliedEventVolSource = asStr(rec.impliedEventVolSource ?? rec.implied_event_vol_source)
    const upcomingEvent48h = parseUpcomingEvent(rec.upcomingEvent48h) ?? nearestEvent48h

    const explicitBucket = normalizeBucket(rec.bucket)
    const explicitDirection = normalizeDirection(rec.direction)
    const explicitScalar = asNum(rec.maxRiskScalar ?? rec.max_risk_scalar)

    let bucket: DecisionActionBucket
    let direction: DecisionDirection
    let maxRiskScalar: number
    let ruleFired: string
    let rulesApplied: string[]
    let horizon: DecisionHorizonCap
    let vetoActive: boolean

    if (explicitBucket && explicitDirection && explicitScalar !== null) {
      bucket = explicitBucket
      direction = explicitDirection
      maxRiskScalar = explicitScalar
      ruleFired = asStr(rec.ruleFired ?? rec.rule_fired) ?? "FULL_CONFLUENCE_ALIGNED"
      rulesApplied = parseRulesApplied(rec.rulesApplied ?? rec.rules_applied)
      horizon = normalizeHorizon(rec.horizon)
      vetoActive = asBool(rec.vetoActive ?? rec.veto_active)
    } else {
      const cryptoCtx = asRec(rec.crypto_risk_context)
      const metalsCtx = asRec(rec.metals_regime_context)
      const synthesized = resolveWatchDecisionConflict({
        symbol,
        assetGroup: group,
        regimeScore,
        quadrant: dalioQuadrant,
        score20d,
        verdict20d,
        score1_5d: scoreFast1_5d,
        verdict1_5d: verdictFast1_5d,
        divergenceClass,
        systemicDeltaArZ: deltaArZ,
        walkforwardStatus,
        stretch20Atr,
        eventWithin48hHighSigma: Boolean(upcomingEvent48h?.highImpactFlag),
        hardVetos: {
          rq03CryptoVeto: asBool(cryptoCtx?.veto_active),
          metalsDefensiveOverlay: asBool(metalsCtx?.defensive_long_overlay_active),
          ebpTailGuard: asBool(metalsCtx?.ebp_stress_active)
        }
      })
      bucket = synthesized.bucket
      direction = synthesized.direction
      maxRiskScalar = synthesized.scalar
      ruleFired = synthesized.primaryRuleId
      rulesApplied = synthesized.appliedRules.map((r) => r.ruleId)
      horizon = synthesized.horizonCap
      vetoActive = synthesized.vetoActive
    }

    const isFlatOrVetoed = direction === "FLAT" || vetoActive || maxRiskScalar <= 0
    const atr14Fallback = asNum(priceEod?.atr_14)
    const fallbackInvalidation =
      spotPrice !== null && atr14Fallback !== null && atr14Fallback > 0 && !isFlatOrVetoed
        ? Number((direction === "LONG" ? spotPrice - atr14Fallback * 1.5 : spotPrice + atr14Fallback * 1.5).toFixed(4))
        : null
    const rawEntryTrigger = asNum(rec.entryTrigger ?? rec.entry_trigger)
    const rawInvalidationLevel = asNum(rec.invalidationLevel ?? rec.invalidation_level)

    rows.push({
      rank: Math.max(1, Math.round(asNum(rec.rank) ?? i + 1)),
      symbol,
      name,
      group,
      bucket,
      direction,
      vetoActive,
      maxRiskScalar,
      ruleFired,
      rulesApplied: rulesApplied.length > 0 ? rulesApplied : [ruleFired],
      horizon,
      convictionRankScore: asNum(rec.convictionRankScore),
      score20d,
      verdict20d,
      scoreFast1_5d,
      verdictFast1_5d,
      divergenceClass,
      walkforwardStatus,
      spotPrice,
      entryTrigger: isFlatOrVetoed ? null : (rawEntryTrigger ?? spotPrice),
      invalidationLevel: isFlatOrVetoed ? null : (rawInvalidationLevel ?? fallbackInvalidation),
      invalidationReason: isFlatOrVetoed
        ? null
        : (asStr(rec.invalidationReason ?? rec.invalidation_reason) ??
          (fallbackInvalidation !== null ? "1.5x ATR(14)" : null)),
      fairValueZ,
      fairValueRegimeDecoupled,
      stretch20Atr,
      impliedEventMovePct,
      impliedEventVolSource,
      upcomingEvent48h,
      ctaCompositeScore: asNum(rec.ctaCompositeScore),
      gexRegime: asStr(rec.gexRegime),
      zeroGammaFlip: asNum(rec.zeroGammaFlip),
      conditionalExpectancy: parseExpectancy(rec.conditionalExpectancy),
      crmConflict: parseCrmConflict(rec.crmConflict)
    })
  }

  rows.sort((a, b) => {
    const ba = BUCKET_ORDER[a.bucket] ?? 9
    const bb = BUCKET_ORDER[b.bucket] ?? 9
    if (ba !== bb) return ba - bb
    const ca = a.convictionRankScore ?? Math.abs(a.score20d) * a.maxRiskScalar
    const cb = b.convictionRankScore ?? Math.abs(b.score20d) * b.maxRiskScalar
    if (cb !== ca) return cb - ca
    return a.rank - b.rank || a.symbol.localeCompare(b.symbol)
  })

  const rankedRows = rows.map((row, idx) => ({ ...row, rank: idx + 1 }))
  const topLongsCount = rankedRows.filter((r) => r.bucket === "TOP_LONGS").length
  const topShortsCount = rankedRows.filter((r) => r.bucket === "TOP_SHORTS").length
  const waitPullbackCount = rankedRows.filter((r) => r.bucket === "WAIT_PULLBACK").length
  const flatVetoedCount = rankedRows.filter((r) => r.bucket === "FLAT_VETOED").length
  const computedAvgScalar =
    rankedRows.length > 0
      ? Number(
          (rankedRows.reduce((acc, r) => acc + r.maxRiskScalar, 0) / rankedRows.length).toFixed(3)
        )
      : 0

  return {
    available: Boolean(response?.available),
    isFallbackSynthesis,
    asOf: asStr(sheet?.asOf) ?? response?.asOfUtc?.slice(0, 10) ?? null,
    asOfUtc: response?.asOfUtc ?? null,
    regimeScore,
    dalioQuadrant,
    deltaArZ,
    systemicElevated,
    systemicStatus,
    nearestEvent48h,
    summary: {
      totalAssets: Math.round(asNum(summaryRec?.totalAssets) ?? rankedRows.length),
      topLongsCount: Math.round(asNum(summaryRec?.topLongsCount) ?? topLongsCount),
      topShortsCount: Math.round(asNum(summaryRec?.topShortsCount) ?? topShortsCount),
      waitPullbackCount: Math.round(asNum(summaryRec?.waitPullbackCount) ?? waitPullbackCount),
      flatVetoedCount: Math.round(asNum(summaryRec?.flatVetoedCount) ?? flatVetoedCount),
      avgRiskScalar: asNum(summaryRec?.avgRiskScalar) ?? computedAvgScalar
    },
    openBookSummary: {
      totalOpenTrades: Math.round(asNum(openSummaryRec?.totalOpenTrades) ?? 0),
      openAssetCount: Math.round(asNum(openSummaryRec?.openAssetCount) ?? 0),
      alignedCount: Math.round(asNum(openSummaryRec?.alignedCount) ?? 0),
      conflictCount: Math.round(asNum(openSummaryRec?.conflictCount) ?? 0),
      vetoConflictCount: Math.round(asNum(openSummaryRec?.vetoConflictCount) ?? 0)
    },
    items: rankedRows
  }
}

export function formatRuleToken(ruleId: string, isId: boolean): string {
  const norm = ruleId.trim().toUpperCase()
  const map: Readonly<Record<string, readonly [string, string]>> = {
    FULL_CONFLUENCE_ALIGNED: ["Konfluensi Penuh", "Full Confluence"],
    FULL_ALIGNMENT_COMPASS_IMPACT_FAST: ["Konfluensi Penuh", "Full Alignment"],
    NEUTRAL_20D_BAND: ["Zona Netral 20D", "Neutral 20D Band"],
    HARD_VETO_RQ03_CRYPTO: ["Veto RQ-03 Kripto", "RQ-03 Crypto Veto"],
    HARD_VETO_BIS1380_DASH_FOR_CASH: ["Veto BIS-1380 Cash", "BIS-1380 Cash Veto"],
    HARD_VETO_RQ02_METALS_DEFENSIVE: ["Veto RQ-02 Logam", "RQ-02 Metals Veto"],
    HARD_VETO_EBP_TAIL_RISK: ["Veto Risiko EBP", "EBP Tail Veto"],
    HARD_VETO_COMPOUND_PLUMBING_CREDIT: ["Veto Kredit+Repo", "Compound Risk Veto"],
    RISK_GATE_SINGLE_CAP: ["Cap Gerbang Risiko", "Risk Gate 0.25x"],
    COMPASS_VS_IMPACT_CONFLICT: ["Konflik Kompas", "Compass Conflict"],
    COMPASS_REGIME_CONFLICT_CAP_0_50: ["Kompas 0.5×", "Compass 0.5×"],
    FAST_1_5D_CONFLICT_CAP_0_50: ["1–5D 0.5×", "1–5D 0.5×"],
    DUAL_COMPASS_FAST_CONFLICT_CAP_0_25: ["Kompas+1–5D 0.25×", "Dual Conflict 0.25×"],
    INST_DIVERGENCE_CONFLICT_CAP_0_50: ["Div. Inst 0.5×", "Inst Div 0.5×"],
    HORIZON_20D_VS_FAST_1_5D_DIVERGENCE: ["Divergensi 1–5D", "1–5D Divergence"],
    FAST_1_5D_NEUTRAL_CONFIRMATION: ["1–5D Netral", "1–5D Neutral"],
    INST_RETAIL_DIVERGENCE_PENALTY: ["Divergensi Inst/Ritel", "Inst/Retail Div"],
    SYSTEMIC_ABSORPTION_SPIKE: ["Lonjakan ΔAR Z", "Systemic ΔAR Z"],
    SYSTEMIC_DELTA_AR_SEVERE_0_5X: ["ΔAR 0.5×", "Systemic ΔAR 0.5×"],
    SYSTEMIC_DELTA_AR_ELEVATED_0_75X: ["ΔAR Sistemik 0.75×", "Systemic ΔAR 0.75×"],
    WALKFORWARD_DECAY_HAIRCUT: ["Decay WF 0.5×", "WF Decay 0.5×"],
    WALKFORWARD_DECAY_0_5X: ["WF 0.5×", "WF 0.5×"],
    EXECUTION_STRETCH_WAIT_PULLBACK: ["Overextended ≥2 ATR", "Overextended ≥2 ATR"],
    STRETCH_20DMA_GE_2ATR_WAIT_PULLBACK: ["Tunggu Pullback ≥2 ATR", "Wait Pullback ≥2 ATR"],
    IMPACT_20D_MIXED_NO_EDGE: ["20D Campuran (Tanpa Edge)", "20D Mixed (No Edge)"],
    HIGH_SIGMA_EVENT_48H_CAP: ["Event <48j σ_J", "<48h Event Cap"],
    UPCOMING_48H_HIGH_SIGMA_J_EVENT: ["Event <48j 0.5×", "<48h Event 0.5×"],
    EBP_TAIL_RISK_CAP_0_50: ["EBP 0.5×", "EBP Tail 0.5×"],
    LIQUIDITY_GATE_CAUTION_CAP_0_50: ["Likuiditas 0.5×", "Liquidity 0.5×"],
    RQ03_CRYPTO_HEADWIND_SHORT_CAP_0_25: ["Short Kripto 0.25×", "Crypto Short 0.25×"],
    RQ02_METALS_DEFENSIVE_SHORT_CAP_0_25: ["Short Logam 0.25×", "Metals Short 0.25×"],
    RQ03_CRYPTO_SHORT_MAX_0_25X: ["Cap Short Kripto", "Crypto Short 0.25x"],
    "RQ03_CRYPTO_SHORT_MAX_0.25X": ["Cap Short Kripto", "Crypto Short 0.25x"]
  }
  const hit = map[norm]
  if (hit) return isId ? hit[0] : hit[1]
  return norm
    .split("_")
    .filter(Boolean)
    .map((p) => `${p.charAt(0)}${p.slice(1).toLowerCase()}`)
    .join(" ")
}

const ALIGNMENT_RULE_IDS = new Set([
  "FULL_CONFLUENCE_ALIGNED",
  "FULL_ALIGNMENT_COMPASS_IMPACT_FAST"
])

export function formatActionRuleSummary(
  row: Pick<NormalizedActionSheetRow, "maxRiskScalar" | "vetoActive" | "ruleFired" | "rulesApplied">,
  isId: boolean
): string {
  const haircutRules = row.rulesApplied.filter((r) => !ALIGNMENT_RULE_IDS.has(r.trim().toUpperCase()))
  if (row.maxRiskScalar <= 0 && !row.vetoActive && haircutRules.length >= 2) {
    const chain = haircutRules.map((r) => formatRuleToken(r, isId)).join(" × ")
    return `${chain} < 0.25× → 0`
  }
  return formatRuleToken(row.ruleFired, isId)
}

export function mapBucketToAlignmentStatus(bucket: DecisionActionBucket): string {
  if (bucket === "TOP_LONGS" || bucket === "TOP_SHORTS") return "ALIGNED"
  if (bucket === "WAIT_PULLBACK") return "PULLBACK"
  return "OFF_SIGNAL"
}

export function buildWatchSnapshotPayload(input: {
  readonly asset: AssetImpactItem
  readonly direction: TradeDirection
  readonly liveScore: number
  readonly regimeScore: number | null
  readonly quadrant: string | null
  readonly actionRow?: NormalizedActionSheetRow | null
  readonly capturedAt?: string
}): TradeWatchSnapshot {
  const row = input.actionRow ?? null
  const score20d = row?.score20d ?? input.liveScore
  const score1_5d = row?.scoreFast1_5d ?? input.asset.fast_daily_bias?.score ?? null
  const vetoActive = Boolean(row?.vetoActive || input.asset.crypto_risk_context?.veto_active)

  let alignmentStatus = "DIVERGENT"
  if (vetoActive) {
    alignmentStatus = "OFF_SIGNAL"
  } else if (row) {
    const dirUpper = input.direction === "short" ? "SHORT" : "LONG"
    if (row.bucket === "FLAT_VETOED" || row.direction === "FLAT") {
      alignmentStatus = "OFF_SIGNAL"
    } else if (row.direction === dirUpper) {
      alignmentStatus = row.bucket === "WAIT_PULLBACK" ? "PULLBACK" : "ALIGNED"
    } else {
      alignmentStatus = "OFF_SIGNAL"
    }
  } else {
    const dirSign = input.direction === "short" ? -1 : 1
    const aligned20 = dirSign * score20d
    if (aligned20 >= 15) {
      alignmentStatus = score1_5d !== null && dirSign * score1_5d <= -15 ? "PULLBACK" : "ALIGNED"
    } else if (aligned20 <= -15) {
      alignmentStatus = "OFF_SIGNAL"
    }
  }

  return {
    score20d,
    score1_5d,
    regimeScore: input.regimeScore,
    quadrant: input.quadrant,
    alignmentStatus,
    divergenceClass: row?.divergenceClass ?? null,
    walkforwardStatus: row?.walkforwardStatus ?? null,
    vetoActive,
    recommendedScale: row?.maxRiskScalar ?? input.asset.crypto_risk_context?.effective_long_scale ?? null,
    fairValueZ: row?.fairValueZ ?? null,
    stretch20Atr: row?.stretch20Atr ?? null,
    capturedAt: input.capturedAt ?? new Date().toISOString()
  }
}

export function resolveBridgeStopPrefill(input: {
  readonly asset: AssetImpactItem
  readonly direction: TradeDirection
  readonly entryPrice: number | null
  readonly liveVerdict: AssetImpactItem["verdict"]
  readonly actionRow?: NormalizedActionSheetRow | null
}): {
  readonly stopLoss: number | null
  readonly hint: string | null
  readonly recommendedScale: number | null
} {
  const entry = input.entryPrice ?? input.asset.price_eod?.close ?? null
  const row = input.actionRow ?? null
  const dirUpper = input.direction === "short" ? "SHORT" : "LONG"

  if (
    row &&
    typeof row.invalidationLevel === "number" &&
    Number.isFinite(row.invalidationLevel) &&
    row.invalidationLevel > 0 &&
    entry !== null &&
    entry > 0 &&
    ((dirUpper === "LONG" && row.invalidationLevel < entry) ||
      (dirUpper === "SHORT" && row.invalidationLevel > entry))
  ) {
    return {
      stopLoss: row.invalidationLevel,
      hint: `Action Sheet · ${row.invalidationReason ?? "Invalidation"}`,
      recommendedScale: row.maxRiskScalar
    }
  }

  if (entry === null || entry <= 0) {
    return { stopLoss: null, hint: null, recommendedScale: row?.maxRiskScalar ?? null }
  }

  const canonical = computeCanonicalPositionSizing({
    accountEquityUsd: 25_000,
    riskBudgetPct: 1,
    entryPrice: entry,
    direction: dirUpper,
    assetSymbol: input.asset.symbol,
    assetGroup: input.asset.group,
    ohlcBars: input.asset.price_eod?.ohlc_30d ?? null,
    pricePoints: input.asset.price_eod?.sparkline_30d ?? null,
    canonicalAtr14: input.asset.price_eod?.atr_14 ?? null,
    verdict: input.liveVerdict,
    cryptoRiskContext: input.asset.crypto_risk_context ?? null,
    metalsDefensiveOverlay: input.asset.metals_regime_context
      ? { active: input.asset.metals_regime_context.defensive_long_overlay_active }
      : null,
    walkforwardStatus: row?.walkforwardStatus ?? null,
    conflictScalar: row?.maxRiskScalar ?? null
  })

  if (canonical.stopPrice > 0 && Math.abs(canonical.stopPrice - entry) > 1e-12) {
    const digits = Math.abs(entry) < 20 ? 5 : Math.abs(entry) < 500 ? 3 : 2
    return {
      stopLoss: Number(canonical.stopPrice.toFixed(digits)),
      hint: canonical.isCloseOnlyFallback ? "1.5× Close-Only Est." : "1.5× Wilder True-ATR",
      recommendedScale: canonical.effectiveRiskScalar
    }
  }

  return { stopLoss: null, hint: null, recommendedScale: row?.maxRiskScalar ?? null }
}
