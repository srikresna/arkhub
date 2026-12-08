import {
  deltaOverWindow,
  isModifiedFromDefault,
  percentileRank,
  populationZScore,
  WATCH_PRESETS,
  type CalcParams,
  type SeriesMap,
  type SeriesPoint,
  type VerdictFreq,
  type VerdictInput,
  type VerdictLang
} from "@phark/shared"
import type { WatchSeriesBundleEntry } from "@/lib/api"
import { findDelta } from "@/components/richChartMath"

export function normalizeVerdictFreq(freq: string | null | undefined): VerdictFreq {
  const f = (freq ?? "D").trim().toUpperCase()
  if (f === "W" || f === "M" || f === "Q") return f
  if (f === "A" || f === "Y" || f === "ANNUAL" || f === "E" || f === "EVENT") return "Q"
  return "D"
}

export function bundlesToSeriesMap(
  bundles: Readonly<Record<string, WatchSeriesBundleEntry>> | undefined
): SeriesMap {
  if (!bundles) return {}
  const out: Record<string, readonly SeriesPoint[]> = {}
  for (const [sid, entry] of Object.entries(bundles)) {
    if (entry?.points && entry.points.length > 0) {
      out[sid] = entry.points
    }
  }
  return out
}

export function buildSeriesVerdictInput(opts: {
  readonly metricId: string
  readonly label?: string
  readonly unit?: string
  readonly freq?: string
  readonly block?: string
  readonly points: readonly SeriesPoint[]
  readonly lang: VerdictLang
  readonly params: CalcParams
}): VerdictInput {
  const clean = opts.points
    .filter((p) => Number.isFinite(p[1]))
    .sort((a, b) => a[0].localeCompare(b[0]))
  const latest = clean.length > 0 ? clean[clean.length - 1] : null
  const rawFreq = (opts.freq ?? "D").trim().toUpperCase()
  const freq = normalizeVerdictFreq(opts.freq)

  const lookbackObs =
    freq === "D"
      ? opts.params.deltaLookbackDays
      : freq === "W"
        ? Math.max(1, Math.round(opts.params.deltaLookbackDays / 5))
        : freq === "M"
          ? Math.max(1, Math.round(opts.params.deltaLookbackDays / 21))
          : 1

  const baselineObs =
    freq === "D"
      ? opts.params.zBaselineDays
      : freq === "W"
        ? Math.max(26, Math.round(opts.params.zBaselineDays / 5))
        : freq === "M"
          ? Math.max(12, Math.round(opts.params.zBaselineDays / 21))
          : 12

  const values = clean.map((p) => p[1])
  const calendarDelta =
    freq === "D"
      ? lookbackObs === 20
        ? findDelta(clean, 28, { freq: "D", maxGapDays: 10 })?.abs ?? null
        : lookbackObs === 5
          ? findDelta(clean, 7, { freq: "D", maxGapDays: 5 })?.abs ?? null
          : null
      : null
  const delta = calendarDelta ?? deltaOverWindow(values, lookbackObs)
  const zScore = populationZScore(values, Math.min(baselineObs, Math.max(10, values.length)))
  const pct = percentileRank(values, Math.min(baselineObs, Math.max(10, values.length)))

  const deltaWindowLabel =
    rawFreq === "A" || rawFreq === "Y" || rawFreq === "ANNUAL"
      ? opts.lang === "id"
        ? "1th"
        : "1y"
      : rawFreq === "E" || rawFreq === "EVENT"
        ? opts.lang === "id"
          ? "1 rilis"
          : "1 ev"
        : freq === "D"
          ? opts.lang === "id"
            ? `${opts.params.deltaLookbackDays}h`
            : `${opts.params.deltaLookbackDays}d`
          : freq === "W"
            ? `${lookbackObs}w`
            : freq === "M"
              ? `${lookbackObs}m`
              : `${lookbackObs}q`

  const modified = isModifiedFromDefault(opts.params)

  return {
    metricId: opts.metricId,
    label: opts.label ?? opts.metricId,
    lang: opts.lang,
    value: latest ? latest[1] : null,
    unit: opts.unit ?? "",
    asOf: latest ? latest[0] : null,
    freq,
    delta,
    deltaWindowLabel,
    zScore,
    percentile: pct,
    nObs: clean.length,
    minObsWindow: Math.min(baselineObs, 60),
    block: opts.block ?? null,
    simulationMeta: modified
      ? {
          isCustom: true,
          presetLabel: WATCH_PRESETS[opts.params.presetId].shortLabel
        }
      : null
  }
}
