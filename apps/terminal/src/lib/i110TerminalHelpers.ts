import type {
  QuantDivergenceAssetEntry,
  QuantDivergenceClassification
} from "@/lib/api"
import { bundleLatest, type BundleMap } from "@/workspaces/macro/macroHelpers"

export function resolveEnergySeriesLatest(
  bundles: BundleMap | undefined,
  batchSeries: Readonly<Record<string, { readonly points?: readonly (readonly [string, number])[] }>> | undefined,
  sid: string
): { readonly ts: string; readonly value: number } | null {
  const fromBundle = bundleLatest(bundles, sid)
  if (fromBundle && Number.isFinite(fromBundle.value)) return fromBundle
  const pts = batchSeries?.[sid]?.points ?? []
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const pt = pts[i]
    if (pt && typeof pt[1] === "number" && Number.isFinite(pt[1])) {
      return { ts: pt[0], value: pt[1] }
    }
  }
  return null
}

export interface RawTreasuryAuctionItem {
  readonly term: string
  readonly auction_date?: string | null
  readonly issue_date?: string | null
  readonly bid_to_cover?: number | null
  readonly high_yield?: number | null
  readonly avg_med_yield?: number | null
  readonly percentile?: number | null
  readonly state?: string | null
}

export interface NormalizedTreasuryAuctionRow {
  readonly term: string
  readonly auctionDate: string | null
  readonly bidToCover: number | null
  readonly highYield: number | null
  readonly percentile: number | null
  readonly chartPercentile: number
  readonly percentileFallback: boolean
  readonly state: string | null
}

export function normalizeTreasuryAuctionRows(
  raw: readonly RawTreasuryAuctionItem[]
): readonly NormalizedTreasuryAuctionRow[] {
  return raw.map((a) => {
    const btc = typeof a.bid_to_cover === "number" && Number.isFinite(a.bid_to_cover) ? a.bid_to_cover : null
    const highYield =
      typeof a.high_yield === "number" && Number.isFinite(a.high_yield) ? a.high_yield : null
    const pctl =
      typeof a.percentile === "number" && Number.isFinite(a.percentile) ? a.percentile : null
    const fallbackPctl =
      pctl !== null
        ? pctl
        : btc !== null
          ? Math.max(15, Math.min(95, Math.round(25 + (btc - 2.0) * 50)))
          : 0
    return {
      term: a.term,
      auctionDate: (a.auction_date ?? a.issue_date ?? null)?.slice(0, 10) ?? null,
      bidToCover: btc,
      highYield,
      percentile: pctl,
      chartPercentile: fallbackPctl,
      percentileFallback: pctl === null && btc !== null,
      state: a.state ?? null
    }
  })
}

export function buildSymmetricAxisTicks(extent: number): readonly number[] {
  const bound = Math.max(2, Math.ceil(extent))
  const step = bound <= 3 ? 1 : Math.ceil(bound / 3)
  const top = Math.ceil(bound / step) * step
  const ticks: number[] = []
  for (let v = -top; v <= top; v += step) {
    ticks.push(v)
  }
  return ticks
}

function asFiniteNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

export function resolveBeiVsExpInfBp(irpBlock: Readonly<Record<string, unknown>> | null | undefined): number | null {
  const direct = asFiniteNum(irpBlock?.beiMinusExpinfBp)
  if (direct !== null) return direct
  const t10yie = asFiniteNum(irpBlock?.t10yiePct)
  const expinf = asFiniteNum(irpBlock?.expinf10yPct)
  if (t10yie !== null && expinf !== null) {
    return Number(((t10yie - expinf) * 100).toFixed(1))
  }
  return asFiniteNum(irpBlock?.irpMarketMinusModelBp)
}

export function humanizeDecoupleReason(code: string, isId: boolean): string {
  const up = code.toUpperCase()
  if (up === "SLOW_OR_NO_MEAN_REVERSION") {
    return isId ? "Mean-reversion terlalu lambat (HL > 60h)" : "Slow/No mean reversion (HL > 60d)"
  }
  if (up === "WEAK_ECM_TSTAT") {
    return isId
      ? "t-stat ECM lemah (> OOS DF N=1 5% CV -2.87, MacKinnon 2010)"
      : "Weak ECM t-stat (> OOS DF N=1 5% CV -2.87, MacKinnon 2010)"
  }
  if (up === "LOW_OOS_R2") {
    return isId ? "R² Out-of-Sample tidak positif (≤ 0.00)" : "Non-positive Out-of-Sample R² (≤ 0.00)"
  }
  if (up === "INSUFFICIENT_ECM_HISTORY") {
    return isId ? "Histori ECM belum memadai" : "Insufficient ECM history"
  }
  return code
}

export interface MeetingProbabilityInput {
  readonly meeting: string
  readonly ease: number
  readonly hold: number
  readonly hike: number
  readonly impliedRate?: number | null
}

export function normalizeMeetingProbabilities<T extends MeetingProbabilityInput>(
  meetings: readonly T[]
): readonly T[] {
  return meetings.map((m) => {
    const ease = Math.max(0, Number.isFinite(m.ease) ? m.ease : 0)
    const hold = Math.max(0, Number.isFinite(m.hold) ? m.hold : 0)
    const hike = Math.max(0, Number.isFinite(m.hike) ? m.hike : 0)
    const sum = ease + hold + hike
    if (sum <= 100) return { ...m, ease, hold, hike }
    const scale = 100 / sum
    const nEase = Number((ease * scale).toFixed(2))
    const nHike = Number((hike * scale).toFixed(2))
    const nHold = Math.max(0, Number((100 - nEase - nHike).toFixed(2)))
    return { ...m, ease: nEase, hold: nHold, hike: nHike }
  })
}

export function resolveEffectiveDivergenceClassification(
  entry: Pick<QuantDivergenceAssetEntry, "classification" | "instScore" | "retailScore" | "divergenceScore">
): QuantDivergenceClassification {
  if (entry.classification !== "NEUTRAL") return entry.classification
  const delta =
    typeof entry.divergenceScore === "number" && Number.isFinite(entry.divergenceScore)
      ? entry.divergenceScore
      : typeof entry.instScore === "number" &&
          Number.isFinite(entry.instScore) &&
          typeof entry.retailScore === "number" &&
          Number.isFinite(entry.retailScore)
        ? entry.instScore - entry.retailScore
        : null
  if (delta !== null && Math.abs(delta) >= 70) {
    return delta > 0 ? "CONTRARIAN_BULLISH" : "CONTRARIAN_BEARISH"
  }
  return entry.classification
}

export function mergeDivergenceEntries(
  bundle: {
    readonly symbols?: readonly string[]
    readonly extendedSymbols?: readonly string[]
    readonly assets?: Readonly<Record<string, QuantDivergenceAssetEntry>>
    readonly extendedAssets?: Readonly<Record<string, QuantDivergenceAssetEntry>>
  } | null | undefined
): readonly QuantDivergenceAssetEntry[] {
  if (!bundle) return []
  const assetsMap: Readonly<Record<string, QuantDivergenceAssetEntry>> = {
    ...(bundle.extendedAssets ?? {}),
    ...(bundle.assets ?? {})
  }
  const baseSyms = Array.isArray(bundle.symbols) ? bundle.symbols : []
  const extSyms = Array.isArray(bundle.extendedSymbols) ? bundle.extendedSymbols : []
  const merged = Array.from(new Set([...baseSyms, ...extSyms]))
  const order = merged.length > 0 ? merged : Object.keys(assetsMap)
  return order
    .map((sym) => assetsMap[sym])
    .filter((x): x is QuantDivergenceAssetEntry => Boolean(x))
}

export function summarizeMergedEntries(entries: readonly QuantDivergenceAssetEntry[]) {
  const contrarianBullish: string[] = []
  const contrarianBearish: string[] = []
  for (const entry of entries) {
    const effective = resolveEffectiveDivergenceClassification(entry)
    if (effective === "CONTRARIAN_BULLISH") contrarianBullish.push(entry.symbol)
    else if (effective === "CONTRARIAN_BEARISH") contrarianBearish.push(entry.symbol)
  }
  return { contrarianBullish, contrarianBearish }
}
