import type { TradeDirection, TradeWatchSnapshot } from "./schemas"
import { normalizeCrmSymbolWithSign } from "./watchCanonicalSizing"

export type WatchAlignmentTier = "ALIGNED" | "PULLBACK" | "DIVERGENT" | "OFF_SIGNAL"

export interface WatchAttributionBucketRow {
  readonly key: string
  readonly label: string
  readonly tradeCount: number
  readonly closedTrades: number
  readonly wins: number
  readonly losses: number
  readonly winRate: number
  readonly avgR: number
  readonly totalR: number
  readonly expectancyR: number
  readonly netPnl: number
}

export interface WatchAlphaDecomposition {
  readonly followingWatch: WatchAttributionBucketRow
  readonly offSignalOrVetoFighting: WatchAttributionBucketRow
  readonly alignedOnPlan: WatchAttributionBucketRow
  readonly alignedOffPlan: WatchAttributionBucketRow
  readonly signalAlphaR: number | null
  readonly executionAlphaR: number | null
  readonly vetoFightingTrades: number
  readonly vetoFightingTotalR: number
  readonly verdict: "WATCH_ALPHA_POSITIVE" | "WATCH_ALPHA_NEGATIVE" | "NEUTRAL" | "INSUFFICIENT_DATA"
}

export interface WatchSignalAttribution {
  readonly taggedTrades: number
  readonly untaggedTrades: number
  readonly coveragePct: number
  readonly byAlignmentTier: readonly WatchAttributionBucketRow[]
  readonly byQuadrant: readonly WatchAttributionBucketRow[]
  readonly alphaDecomposition: WatchAlphaDecomposition
}

export interface WatchAttributionTradeSample {
  readonly symbol: string
  readonly direction: TradeDirection
  readonly r: number | null
  readonly pnl: number
  readonly hasOutcome: boolean
  readonly isOnPlan: boolean
  readonly watchSnapshot?: TradeWatchSnapshot | null
}

interface MutableWatchBucket {
  readonly key: string
  readonly label: string
  tradeCount: number
  closedTrades: number
  wins: number
  losses: number
  totalR: number
  rCount: number
  netPnl: number
}

function roundAttr(v: number, decimals: number): number {
  if (!Number.isFinite(v)) return 0
  const rounded = Number(v.toFixed(decimals))
  return Object.is(rounded, -0) ? 0 : rounded
}

function makeBucket(key: string, label: string): MutableWatchBucket {
  return {
    key,
    label,
    tradeCount: 0,
    closedTrades: 0,
    wins: 0,
    losses: 0,
    totalR: 0,
    rCount: 0,
    netPnl: 0
  }
}

function recordTrade(
  bucket: MutableWatchBucket,
  r: number | null,
  pnl: number,
  hasOutcome: boolean
): void {
  bucket.tradeCount += 1
  if (hasOutcome) {
    bucket.closedTrades += 1
    const indicator = r !== null ? r : pnl
    if (indicator > 0) bucket.wins += 1
    else if (indicator < 0) bucket.losses += 1
  }
  if (r !== null) {
    bucket.totalR += r
    bucket.rCount += 1
  }
  bucket.netPnl += pnl
}

function finalizeWatchBucket(b: MutableWatchBucket): WatchAttributionBucketRow {
  const denom = b.closedTrades > 0 ? b.closedTrades : b.tradeCount
  const avgR = b.rCount > 0 ? roundAttr(b.totalR / b.rCount, 2) : 0
  return {
    key: b.key,
    label: b.label,
    tradeCount: b.tradeCount,
    closedTrades: b.closedTrades,
    wins: b.wins,
    losses: b.losses,
    winRate: denom > 0 ? roundAttr((b.wins / denom) * 100, 1) : 0,
    avgR,
    totalR: roundAttr(b.totalR, 2),
    expectancyR: avgR,
    netPnl: roundAttr(b.netPnl, 2)
  }
}

export function classifyWatchAlignmentTier(
  snapshot: TradeWatchSnapshot,
  symbol: string,
  direction: TradeDirection
): WatchAlignmentTier {
  if (snapshot.vetoActive === true) {
    return "OFF_SIGNAL"
  }
  const explicit = (snapshot.alignmentStatus ?? "").trim().toUpperCase()
  if (explicit) {
    if (
      explicit.includes("UNALIGN") ||
      explicit.includes("MISALIGN") ||
      explicit.includes("NON_ALIGN")
    ) {
      return "OFF_SIGNAL"
    }
    if (explicit === "ALIGNED" || explicit.includes("ALIGN")) return "ALIGNED"
    if (explicit === "PULLBACK" || explicit.includes("PULLBACK") || explicit.includes("WAIT")) {
      return "PULLBACK"
    }
    if (explicit === "DIVERGENT" || explicit.includes("DIVERG")) return "DIVERGENT"
    if (
      explicit === "OFF_SIGNAL" ||
      explicit.includes("OFF") ||
      explicit.includes("VETO") ||
      explicit.includes("CONFLICT") ||
      explicit.includes("HEADWIND")
    ) {
      return "OFF_SIGNAL"
    }
  }

  const score20 =
    typeof snapshot.score20d === "number" && Number.isFinite(snapshot.score20d)
      ? snapshot.score20d
      : null
  const scoreFast =
    typeof snapshot.score1_5d === "number" && Number.isFinite(snapshot.score1_5d)
      ? snapshot.score1_5d
      : null

  if (score20 !== null) {
    const mapping = normalizeCrmSymbolWithSign(symbol)
    const dirSign = (direction === "short" ? -1 : 1) * mapping.sign
    const aligned20 = dirSign * score20
    if (aligned20 >= 15) {
      if (scoreFast !== null && dirSign * scoreFast <= -15) {
        return "PULLBACK"
      }
      return "ALIGNED"
    }
    if (aligned20 <= -15) {
      return "OFF_SIGNAL"
    }
    return "DIVERGENT"
  }

  return "OFF_SIGNAL"
}

const ALIGNMENT_TIER_DEFS: readonly { readonly key: WatchAlignmentTier; readonly label: string }[] = [
  { key: "ALIGNED", label: "Watch Aligned" },
  { key: "PULLBACK", label: "Watch Pullback" },
  { key: "DIVERGENT", label: "Watch Divergent" },
  { key: "OFF_SIGNAL", label: "Off-Signal / Veto-Fighting" }
]

export function computeWatchSignalAttribution(
  samples: readonly WatchAttributionTradeSample[],
  _overallExpectancyR?: number
): WatchSignalAttribution {
  const tierMap = new Map<WatchAlignmentTier, MutableWatchBucket>(
    ALIGNMENT_TIER_DEFS.map((t) => [t.key, makeBucket(t.key, t.label)])
  )
  const quadrantMap = new Map<string, MutableWatchBucket>()
  const followingBucket = makeBucket("following_watch", "Following Watch Signal")
  const fightingBucket = makeBucket("off_signal_or_veto", "Off-Signal / Veto-Fighting")
  const alignedOnPlanBucket = makeBucket("aligned_on_plan", "Watch Aligned + On-Plan")
  const alignedOffPlanBucket = makeBucket("aligned_off_plan", "Watch Aligned + Off-Plan")

  let taggedTrades = 0
  let untaggedTrades = 0
  let vetoFightingTrades = 0
  let vetoFightingTotalR = 0

  for (const s of samples) {
    const snap = s.watchSnapshot ?? null
    if (!snap) {
      untaggedTrades += 1
      continue
    }

    taggedTrades += 1
    const tier = classifyWatchAlignmentTier(snap, s.symbol, s.direction)
    recordTrade(tierMap.get(tier)!, s.r, s.pnl, s.hasOutcome)

    const quadRaw = snap.quadrant?.trim() || "Unknown"
    const quadKey = quadRaw.toLowerCase().replace(/[^a-z0-9]+/g, "_")
    const quadBucket = quadrantMap.get(quadKey) ?? makeBucket(quadKey, quadRaw)
    recordTrade(quadBucket, s.r, s.pnl, s.hasOutcome)
    quadrantMap.set(quadKey, quadBucket)

    const isVetoFighting = snap.vetoActive === true
    if (isVetoFighting) {
      vetoFightingTrades += 1
      vetoFightingTotalR += s.r ?? 0
    }

    const isFollowing = !isVetoFighting && (tier === "ALIGNED" || tier === "PULLBACK")
    if (isFollowing) {
      recordTrade(followingBucket, s.r, s.pnl, s.hasOutcome)
      if (s.isOnPlan) {
        recordTrade(alignedOnPlanBucket, s.r, s.pnl, s.hasOutcome)
      } else {
        recordTrade(alignedOffPlanBucket, s.r, s.pnl, s.hasOutcome)
      }
    } else {
      recordTrade(fightingBucket, s.r, s.pnl, s.hasOutcome)
    }
  }

  const totalCount = taggedTrades + untaggedTrades
  const coveragePct = totalCount > 0 ? roundAttr((taggedTrades / totalCount) * 100, 1) : 0

  const byAlignmentTier = ALIGNMENT_TIER_DEFS.map((t) =>
    finalizeWatchBucket(tierMap.get(t.key)!)
  )
  const byQuadrant = Array.from(quadrantMap.values())
    .map(finalizeWatchBucket)
    .sort((a, b) => b.tradeCount - a.tradeCount || b.totalR - a.totalR)

  const followingWatch = finalizeWatchBucket(followingBucket)
  const offSignalOrVetoFighting = finalizeWatchBucket(fightingBucket)
  const alignedOnPlan = finalizeWatchBucket(alignedOnPlanBucket)
  const alignedOffPlan = finalizeWatchBucket(alignedOffPlanBucket)

  const signalAlphaR =
    followingWatch.closedTrades > 0 && offSignalOrVetoFighting.closedTrades > 0
      ? roundAttr(followingWatch.expectancyR - offSignalOrVetoFighting.expectancyR, 2)
      : null

  const executionAlphaR =
    alignedOnPlan.closedTrades > 0 && alignedOffPlan.closedTrades > 0
      ? roundAttr(alignedOnPlan.expectancyR - alignedOffPlan.expectancyR, 2)
      : null

  const verdict: WatchAlphaDecomposition["verdict"] =
    signalAlphaR === null
      ? "INSUFFICIENT_DATA"
      : signalAlphaR > 0
        ? "WATCH_ALPHA_POSITIVE"
        : signalAlphaR < 0
          ? "WATCH_ALPHA_NEGATIVE"
          : "NEUTRAL"

  return {
    taggedTrades,
    untaggedTrades,
    coveragePct,
    byAlignmentTier,
    byQuadrant,
    alphaDecomposition: {
      followingWatch,
      offSignalOrVetoFighting,
      alignedOnPlan,
      alignedOffPlan,
      signalAlphaR,
      executionAlphaR,
      vetoFightingTrades,
      vetoFightingTotalR: roundAttr(vetoFightingTotalR, 2),
      verdict
    }
  }
}
