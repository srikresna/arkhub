import type { QuantNowcastAnchoredBand, QuantUpcomingNowcastItem } from "@/lib/api"

export interface NowcastSourceBadge {
  readonly label: string
  readonly formatted: string
}

export interface NormalizedNowcastTelemetry {
  readonly dmStat: number | null
  readonly dmPValue: number | null
  readonly architectureMode: string | null
  readonly consensusBlendEstimate: number | null
  readonly consensusAnchoredPoint: number | null
  readonly consensusAnchoredHalfWidth: number | null
  readonly naturalFloorNote: string | null
}

function asFinite(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

function fmtVal(v: number | null | undefined, d = 2, s = ""): string {
  return typeof v === "number" && Number.isFinite(v) ? `${v.toFixed(d)}${s}` : "—"
}

function fmtSigned(v: number | null | undefined, d = 2, s = ""): string {
  return typeof v === "number" && Number.isFinite(v) ? `${v > 0 ? "+" : ""}${v.toFixed(d)}${s}` : "—"
}

function formatPmUnit(rawUnit: unknown, fallbackUnit: unknown): string {
  const u =
    typeof rawUnit === "string" && rawUnit.trim()
      ? rawUnit.trim()
      : typeof fallbackUnit === "string" && fallbackUnit.trim()
        ? fallbackUnit.trim()
        : ""
  if (!u) return ""
  const lower = u.toLowerCase()
  if (lower === "pct" || lower === "%" || lower === "percent") return "%"
  if (lower === "k" || lower === "thousands") return "K"
  if (lower === "bp" || lower === "bps") return "bp"
  return ` ${u}`
}

export function resolveNowcastItemUnit(item: QuantUpcomingNowcastItem): string {
  const topUnit = formatPmUnit(item.unit, null)
  if (topUnit) return topUnit
  if (Array.isArray(item.sources)) {
    for (const s of item.sources) {
      const srcUnit = formatPmUnit(s?.unit, null)
      if (srcUnit) return srcUnit
    }
  }
  return ""
}

export function pickNowcastSources(item: QuantUpcomingNowcastItem): readonly NowcastSourceBadge[] {
  const out: NowcastSourceBadge[] = []
  const fallbackUnit = resolveNowcastItemUnit(item)
  if (Array.isArray(item.sources)) {
    for (const s of item.sources) {
      const val = asFinite(s?.value)
      if (val !== null) {
        const srcUnit = formatPmUnit(s?.unit, item.unit) || fallbackUnit
        out.push({ label: s.label || s.source, formatted: `${fmtVal(val, 2)}${srcUnit}` })
      }
    }
  } else if (item.sources && typeof item.sources === "object") {
    for (const [k, v] of Object.entries(item.sources)) {
      const val = asFinite(v)
      if (val !== null) {
        out.push({ label: k, formatted: `${fmtVal(val, 2)}${fallbackUnit}` })
      }
    }
  }
  const pm = item.predictionMarkets
  if (pm && typeof pm === "object") {
    const pmUnit = formatPmUnit(pm.unit, item.unit) || fallbackUnit
    const impliedMean = asFinite(pm.impliedMean ?? pm.implied_mean)
    if (impliedMean !== null) {
      out.push({ label: "Kalshi/Poly Mean", formatted: `${fmtVal(impliedMean, 2)}${pmUnit}` })
    }
    const topContracts = Array.isArray(pm.topContracts)
      ? pm.topContracts
      : Array.isArray(pm.contracts)
        ? pm.contracts
        : []
    const firstContract =
      topContracts[0] && typeof topContracts[0] === "object"
        ? (topContracts[0] as Record<string, unknown>)
        : null
    const rawProb = asFinite(
      pm.topProb ??
        pm.top_prob ??
        pm.probYes ??
        pm.prob_yes ??
        firstContract?.probYes ??
        firstContract?.prob_yes
    )
    if (rawProb !== null) {
      const probPct = rawProb <= 1 ? rawProb * 100 : rawProb
      out.push({ label: "PM Odds", formatted: `${probPct.toFixed(0)}%` })
    }
  }
  return out
}

export function formatRegimeSensitivityCell(
  entry:
    | { readonly reactionSlope?: number | null; readonly medianD0Pct?: number | null; readonly n?: number | null }
    | null
    | undefined
): string {
  if (!entry) return "—"
  const slope = asFinite(entry.reactionSlope)
  const med = asFinite(entry.medianD0Pct)
  const parts: string[] = []
  if (slope !== null) parts.push(`β ${fmtSigned(slope, 2, "%/σ")}`)
  if (med !== null) parts.push(`Med ${fmtSigned(med, 2, "%")}`)
  if (parts.length === 0) return `— (n=${entry.n ?? 0})`
  return `${parts.join(" · ")} (n=${entry.n ?? 0})`
}

export function humanizeNowcastArchMode(
  mode: string | null | undefined,
  isId: boolean
): string | null {
  const norm = (mode ?? "").trim().toUpperCase()
  if (!norm) return null
  if (norm === "CARTS_ENHANCED_NOWCAST") return isId ? "CARTS Diperkaya" : "CARTS Enhanced"
  if (norm === "CONSENSUS_ANCHORED") return isId ? "Berjangkar Konsensus" : "Consensus-Anchored"
  if (norm === "TOKYO_SPREAD_EWMA") return isId ? "Spread Tokyo EWMA" : "Tokyo Spread EWMA"
  if (norm === "ARX_DELTA_CONSENSUS_BLEND") return isId ? "Blend ARX ΔISM" : "ARX ΔISM Blend"
  if (norm === "RSAFS_FUNDAMENTAL_NOWCAST") return isId ? "Fundamental RSAFS" : "RSAFS Fundamental"
  if (norm === "PIT_RIDGE") return "PIT Ridge"
  return norm
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

export function formatDmPValue(p: number | null | undefined): string | null {
  const v = asFinite(p)
  if (v === null) return null
  if (v < 0.001) return "p < 0.001"
  return `p=${v.toFixed(3)}`
}

function parseAnchoredEstimate(
  raw: number | QuantNowcastAnchoredBand | null | undefined
): { readonly point: number | null; readonly halfWidth: number | null } {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return { point: raw, halfWidth: null }
  }
  if (raw && typeof raw === "object") {
    return {
      point: asFinite(raw.point),
      halfWidth: asFinite(raw.halfWidth)
    }
  }
  return { point: null, halfWidth: null }
}

export function resolveNowcastTelemetry(
  item: QuantUpcomingNowcastItem
): NormalizedNowcastTelemetry {
  const val = item.nowcastValidation
  const archRaw = item.architectureMode ?? val?.architectureMode ?? null
  const archTrim = typeof archRaw === "string" && archRaw.trim() ? archRaw.trim() : null
  const noteRaw = item.naturalFloorNote ?? val?.naturalFloorNote ?? null
  const noteTrim = typeof noteRaw === "string" && noteRaw.trim() ? noteRaw.trim() : null
  const anchored = parseAnchoredEstimate(
    item.consensusAnchoredEstimate ?? val?.consensusAnchoredEstimate
  )
  return {
    dmStat: asFinite(val?.dmStat),
    dmPValue: asFinite(val?.dmPValue),
    architectureMode: archTrim,
    consensusBlendEstimate: asFinite(item.consensusBlendEstimate ?? val?.consensusBlendEstimate),
    consensusAnchoredPoint: anchored.point,
    consensusAnchoredHalfWidth: anchored.halfWidth,
    naturalFloorNote: noteTrim
  }
}
