import {
  buildSimulationNote,
  checkMetricStaleness,
  fmtBandClause,
  fmtDeltaClause,
  fmtNum,
  fmtUnitValue,
  isMinObsInsufficient,
  joinParens,
  normalizeMetricKey,
  type LiveVerdict,
  type MetricPolarity,
  type TierARule,
  type VerdictInput,
  type VerdictLang,
  type VerdictSeverity
} from "./watchVerdictsTypes"
import { WATCH_VERDICT_MACRO_RULES } from "./watchVerdictsMacro"
import { WATCH_VERDICT_ASSET_RULES } from "./watchVerdictsAssets"
import { WATCH_VERDICT_FLOW_RULES } from "./watchVerdictsFlow"

export {
  checkMetricStaleness,
  FREQ_STALENESS_SLA_DAYS,
  type LiveVerdict,
  type MetricPolarity,
  type VerdictFreq,
  type VerdictInput,
  type VerdictLang,
  type VerdictSeverity,
  type VerdictSimulationMeta,
  type WatchVerdictOutput
} from "./watchVerdictsTypes"

const TIER_A_RULES: Readonly<Record<string, TierARule>> = {
  ...WATCH_VERDICT_MACRO_RULES,
  ...WATCH_VERDICT_ASSET_RULES,
  ...WATCH_VERDICT_FLOW_RULES
}

const EXPLICIT_HIGHER_TIGHTER_TOKENS: readonly string[] = [
  "SAHMREALTIME",
  "U6RATE",
  "JTSLDR",
  "DEBT_TOTAL",
  "TGA_DAILY",
  "RRPONTSYD",
  "SRF_TOTAL",
  "REPO_DVP_RATE",
  "AUCTION_10Y_DEALER_PCT",
  "FCIG_3YR",
  "HHDC_DQ90",
  "ANXIOUS",
  "VXNCLS",
  "GVZCLS",
  "OVXCLS",
  "MORTGAGE30US"
]

export function inferMetricPolarity(input: VerdictInput): MetricPolarity {
  if (input.polarity) return input.polarity
  const id = input.metricId.toUpperCase()
  const block = (input.block ?? "").toUpperCase()
  if (EXPLICIT_HIGHER_TIGHTER_TOKENS.some((token) => id.includes(token))) {
    return "higher_tighter"
  }
  if (
    id.includes("VIX") ||
    id.includes("OAS") ||
    id.includes("CDS") ||
    id.includes("GPR") ||
    id.includes("UNRATE") ||
    id.includes("ICSA") ||
    id.includes("CCSA") ||
    id.includes("ANFCI") ||
    id.includes("CMDI") ||
    id.includes("EBP") ||
    id.includes("DRTS") ||
    id.includes("MOVE") ||
    id.includes("DFII") ||
    id.includes("DGS")
  ) {
    return "higher_tighter"
  }
  if (
    id.includes("WALCL") ||
    id.includes("WRESBAL") ||
    id.includes("M2") ||
    id.includes("CFNAI") ||
    id.includes("INDPRO") ||
    id.includes("PAYEMS") ||
    id.includes("GDPNOW") ||
    id.includes("BREADTH")
  ) {
    return "higher_looser"
  }
  if (block === "F" || block === "STRESS" || block === "CREDIT") {
    return "higher_tighter"
  }
  if (block === "D" || block === "E" || block === "LIQUIDITY" || block === "GROWTH") {
    return "higher_looser"
  }
  return "neutral"
}

function isFractionBpsMetric(metricId: string, unit: string): boolean {
  const u = (unit || "").trim().toLowerCase()
  if (!u.startsWith("fraction")) return false
  const id = metricId.trim().toUpperCase()
  return id.includes("CDS") || id.includes("SPREAD") || u.includes("bps")
}

function formatVerdictVal(
  value: number,
  unit: string,
  metricId: string,
  lang: VerdictLang
): string {
  if (isFractionBpsMetric(metricId, unit)) {
    return `${fmtNum(value * 10_000, 1, lang)} bps`
  }
  return fmtUnitValue(value, unit, lang)
}

function isPercentagePointDeltaMetric(metricId: string, unit: string): boolean {
  const u = (unit || "").trim().toLowerCase()
  if (u !== "%" && u !== "pct" && u !== "percent") return false
  const id = metricId.trim().toUpperCase()
  return id.startsWith("BREADTH:") || id.includes("PCT_ADVANCING")
}

function buildTierBFallback(
  inp: VerdictInput,
  allowStats: boolean
): {
  readonly headline: string
  readonly severity: VerdictSeverity
  readonly watchNextId: string
  readonly watchNextEn: string
} {
  const isId = inp.lang === "id"
  const name = inp.label ?? inp.metricId
  if (inp.value === null || !Number.isFinite(inp.value)) {
    return {
      headline: isId
        ? `Observasi terbaru untuk ${name} belum tersedia.`
        : `Latest observation for ${name} is unavailable.`,
      severity: "watch",
      watchNextId: `Pantau sinkronisasi observasi terbaru ${name} dan bandingkan terhadap norma historis saat data tersedia.`,
      watchNextEn: `Watch for the next ${name} observation sync and evaluate against historical norms once available.`
    }
  }

  const fractionBps = isFractionBpsMetric(inp.metricId, inp.unit)
  const ppDelta = !fractionBps && isPercentagePointDeltaMetric(inp.metricId, inp.unit)
  const valStr = formatVerdictVal(inp.value, inp.unit, inp.metricId, inp.lang)
  const band = fmtBandClause(inp.percentile, inp.zScore, allowStats, inp.lang)
  const dir = fmtDeltaClause(
    fractionBps && inp.delta !== null ? inp.delta * 10_000 : inp.delta,
    fractionBps ? "bps" : ppDelta ? "pp" : inp.unit,
    inp.deltaWindowLabel,
    inp.lang
  )
  const polarity = inferMetricPolarity(inp)

  const highZone =
    allowStats &&
    ((inp.percentile !== null && inp.percentile !== undefined && inp.percentile >= 80) ||
      (inp.zScore !== null && inp.zScore !== undefined && inp.zScore >= 1.0))
  const lowZone =
    allowStats &&
    ((inp.percentile !== null && inp.percentile !== undefined && inp.percentile <= 20) ||
      (inp.zScore !== null && inp.zScore !== undefined && inp.zScore <= -1.0))

  let severity: VerdictSeverity = "calm"
  let implication: string

  if (polarity === "higher_tighter") {
    if (highZone) {
      severity = "stress"
      implication = isId
        ? "Pembacaan berada di zona atas historis, mengindikasikan tekanan kondisi keuangan lebih ketat bagi aset berisiko."
        : "Reading sits in the upper historical band, indicating tighter financial conditions for risk assets."
    } else if (lowZone) {
      severity = "opportunity"
      implication = isId
        ? "Pembacaan berada di zona bawah historis, mencerminkan tekanan rendah yang mendukung selera risiko."
        : "Reading sits in the lower historical band, reflecting subdued pressure supportive of risk appetite."
    } else {
      implication = isId
        ? "Pembacaan berada di rentang historis normal tanpa sinyal tekanan ekstrem."
        : "Reading remains within its normal historical range without extreme stress signals."
    }
  } else if (polarity === "higher_looser") {
    if (highZone) {
      severity = "opportunity"
      implication = isId
        ? "Pembacaan berada di zona atas historis, mencerminkan dukungan ekspansi bagi aset siklikal dan risiko."
        : "Reading sits in the upper historical band, reflecting expansionary support for cyclical and risk assets."
    } else if (lowZone) {
      severity = "stress"
      implication = isId
        ? "Pembacaan berada di zona bawah historis, menandakan pelemahan momentum yang menuntut kewaspadaan defensif."
        : "Reading sits in the lower historical band, signaling weakened momentum that warrants defensive caution."
    } else {
      implication = isId
        ? "Pembacaan berada di rentang historis normal tanpa perubahan tren struktural."
        : "Reading sits within its normal historical range without a structural trend break."
    }
  } else {
    severity = highZone || lowZone ? "watch" : "calm"
    implication = highZone
      ? isId
        ? "Pembacaan berada di kuartil atas rentang historis sehingga layak dipantau terhadap konfirmasi perubahan rezim."
        : "Reading sits in the upper historical quartile and warrants monitoring for regime confirmation."
      : lowZone
        ? isId
          ? "Pembacaan berada di kuartil bawah rentang historis sehingga layak dipantau terhadap potensi pembalikan."
          : "Reading sits in the lower historical quartile and warrants monitoring for mean-reversion risk."
        : isId
          ? "Pembacaan berada di rentang historis normal dengan arah pergerakan moderat."
          : "Reading remains within its normal historical band with moderate directional velocity."
  }

  const headline = isId
    ? `${name} berada di ${valStr}${joinParens([band, dir])}. ${implication}`
    : `${name} stands at ${valStr}${joinParens([band, dir])}. ${implication}`
  const watchNextId = highZone
    ? "Pantau apakah pembacaan bertahan di persentil ≥ 80 (z ≥ +1,00σ) atau mulai turun kembali ke rentang normal."
    : lowZone
      ? "Pantau apakah pembacaan bertahan di persentil ≤ 20 (z ≤ −1,00σ) atau memantul kembali ke rentang tengah."
      : "Pantau penembusan batas atas persentil ≥ 80 (z ≥ +1,00σ) atau batas bawah ≤ 20 (z ≤ −1,00σ)."
  const watchNextEn = highZone
    ? "Watch whether readings hold at ≥ 80th percentile (z ≥ +1.00σ) or mean-revert toward normal bands."
    : lowZone
      ? "Watch whether readings hold at ≤ 20th percentile (z ≤ −1.00σ) or rebound toward the mid-range."
      : "Watch for a breakout above the 80th percentile (z ≥ +1.00σ) or below the 20th percentile (z ≤ −1.00σ)."
  return { headline, severity, watchNextId, watchNextEn }
}

export function generateLiveVerdict(input: VerdictInput): LiveVerdict {
  const staleness = checkMetricStaleness(input.asOf, input.freq, input.lang, input.nowUtc)
  const minObsInsufficient = isMinObsInsufficient(input.nObs, input.minObsWindow)
  const allowStats = !minObsInsufficient

  const minObsNote = minObsInsufficient
    ? input.lang === "id"
      ? `Riwayat observasi (${input.nObs}/${input.minObsWindow}) di bawah batas minimum 80%; statistik Z-score dan persentil disembunyikan.`
      : `Observation depth (${input.nObs}/${input.minObsWindow}) is below the 80% minimum threshold; Z-score and percentile clauses omitted.`
    : null

  const simulationNote = buildSimulationNote(input.simulationMeta, input.lang)
  const key = normalizeMetricKey(input.metricId)
  const rule: TierARule | undefined = TIER_A_RULES[key]
  const isTierA = rule !== undefined

  const core = isTierA
    ? rule(input, { allowStats, isStale: staleness.isStale })
    : buildTierBFallback(input, allowStats)

  const severity: VerdictSeverity =
    staleness.isStale && core.severity === "opportunity" ? "watch" : core.severity

  return {
    headline: core.headline,
    severity,
    staleWarning: staleness.warning,
    simulationNote,
    minObsNote,
    tier: isTierA ? "A" : "B",
    watchNextId: core.watchNextId,
    watchNextEn: core.watchNextEn
  }
}

export const TIER_A_METRIC_KEYS: readonly string[] = Object.keys(TIER_A_RULES)

