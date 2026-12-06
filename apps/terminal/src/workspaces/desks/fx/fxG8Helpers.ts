import type {
  FxG8CrossAssetSpillover,
  FxG8HeatmapMatrix,
  FxG8PairMatrixEntry,
  FxG8RegimeShiftAlert
} from "@/lib/apiFxG8Types"
import type { FlagCurrencyCode } from "@/components/CurrencyFlagBadge"

export const G8_HEATMAP_CURRENCIES: readonly FlagCurrencyCode[] = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "AUD",
  "CAD",
  "CHF",
  "NZD"
]

export type HeatmapLayerMode = "macro" | "yield2y" | "momentum" | "carryVol" | "corr60d"
export type MomentumSubWindow = "today" | "4h" | "1d" | "5d" | "20d"

export interface ResolvedHeatmapCell {
  readonly rowCcy: FlagCurrencyCode
  readonly colCcy: FlagCurrencyCode
  readonly canonicalPair: string
  readonly inverted: boolean
  readonly entry: FxG8PairMatrixEntry | null
  readonly value: number | null
  readonly displayText: string
  readonly normalizedTone: number
  readonly hasHighCorrOverlap: boolean
}

export function resolveCanonicalPairEntry(
  matrix: Readonly<Record<string, FxG8PairMatrixEntry>> | undefined,
  rowCcy: FlagCurrencyCode,
  colCcy: FlagCurrencyCode
): { readonly canonicalPair: string; readonly inverted: boolean; readonly entry: FxG8PairMatrixEntry | null } {
  const direct = `${rowCcy}${colCcy}`
  if (matrix?.[direct]) {
    return { canonicalPair: direct, inverted: false, entry: matrix[direct] }
  }
  const reverse = `${colCcy}${rowCcy}`
  if (matrix?.[reverse]) {
    return { canonicalPair: reverse, inverted: true, entry: matrix[reverse] }
  }
  return { canonicalPair: direct, inverted: false, entry: null }
}

export function resolveHeatmapCellValue(
  heatmap: FxG8HeatmapMatrix | null | undefined,
  rowCcy: FlagCurrencyCode,
  colCcy: FlagCurrencyCode,
  mode: HeatmapLayerMode,
  momentumWindow: MomentumSubWindow,
  corrAnchorPair?: string | null
): ResolvedHeatmapCell {
  const { canonicalPair, inverted, entry } = resolveCanonicalPairEntry(
    heatmap?.matrix_28_pairs,
    rowCcy,
    colCcy
  )
  const sign = inverted ? -1 : 1
  let value: number | null = null
  let displayText = "—"
  let normalizedTone = 0

  const corrAnchor =
    corrAnchorPair && heatmap?.corr_60d_matrix?.[corrAnchorPair]
      ? corrAnchorPair
      : "EURUSD"

  if (entry) {
    if (mode === "macro") {
      value = Math.round(entry.macro_score * sign * 10) / 10
      displayText = `${value > 0 ? "+" : ""}${value.toFixed(0)}`
      normalizedTone = Math.max(-1, Math.min(1, value / 75))
    } else if (mode === "yield2y") {
      if (typeof entry.yield_2y_spread_bp === "number" && Number.isFinite(entry.yield_2y_spread_bp)) {
        value = Math.round(entry.yield_2y_spread_bp * sign * 10) / 10
        displayText = `${value > 0 ? "+" : ""}${value.toFixed(0)}`
        normalizedTone = Math.max(-1, Math.min(1, value / 250))
      }
    } else if (mode === "momentum") {
      const raw =
        momentumWindow === "today"
          ? entry.ret_today_live_pct
          : momentumWindow === "4h"
            ? entry.ret_4h_pct
            : momentumWindow === "1d"
              ? entry.ret_1d_pct
              : momentumWindow === "5d"
                ? entry.ret_5d_pct
                : entry.ret_20d_pct
      if (typeof raw === "number" && Number.isFinite(raw)) {
        value = Math.round(raw * sign * 100) / 100
        displayText = `${value > 0 ? "+" : ""}${value.toFixed(2)}%`
        const denom = momentumWindow === "20d" ? 3.5 : momentumWindow === "5d" ? 1.8 : 0.9
        normalizedTone = Math.max(-1, Math.min(1, value / denom))
      }
    } else if (mode === "carryVol") {
      if (typeof entry.carry_to_vol === "number" && Number.isFinite(entry.carry_to_vol)) {
        value = Math.round(entry.carry_to_vol * sign * 100) / 100
        displayText = `${value > 0 ? "+" : ""}${value.toFixed(2)}`
        normalizedTone = Math.max(-1, Math.min(1, value / 0.6))
      }
    } else if (mode === "corr60d") {
      const rawCorr = heatmap?.corr_60d_matrix?.[corrAnchor]?.[canonicalPair]
      if (typeof rawCorr === "number" && Number.isFinite(rawCorr)) {
        value = Math.round(rawCorr * sign * 100) / 100
        displayText = `${value > 0 ? "+" : ""}${value.toFixed(2)}`
        normalizedTone = Math.max(-1, Math.min(1, value))
      }
    }
  }

  const hasHighCorrOverlap =
    mode === "corr60d"
      ? canonicalPair !== corrAnchor && value !== null && Math.abs(value) >= 0.75
      : (entry?.high_corr_peers?.length ?? 0) > 0

  return {
    rowCcy,
    colCcy,
    canonicalPair,
    inverted,
    entry,
    value,
    displayText,
    normalizedTone,
    hasHighCorrOverlap
  }
}

export function heatmapToneStyle(normalizedTone: number): {
  readonly backgroundColor: string
  readonly color: string
} {
  if (!Number.isFinite(normalizedTone) || Math.abs(normalizedTone) < 0.05) {
    return {
      backgroundColor: "transparent",
      color: "var(--ink-secondary)"
    }
  }
  const alpha = Math.min(0.24, 0.06 + Math.abs(normalizedTone) * 0.18)
  if (normalizedTone > 0) {
    return {
      backgroundColor: `rgba(16, 185, 129, ${alpha.toFixed(2)})`,
      color: "var(--semantic-profit)"
    }
  }
  return {
    backgroundColor: `rgba(239, 68, 68, ${alpha.toFixed(2)})`,
    color: "var(--semantic-loss)"
  }
}

export function filterHighCorrOverlaps(
  heatmap: FxG8HeatmapMatrix | null | undefined,
  minAbsCorr = 0.75
) {
  return (heatmap?.high_corr_overlaps ?? []).filter(
    (row) => typeof row.abs_corr === "number" && row.abs_corr >= minAbsCorr
  )
}

export function filterCrossAssetRegimeShifts(
  spillover: FxG8CrossAssetSpillover | null | undefined,
  minAbsShift = 0.35
): readonly FxG8RegimeShiftAlert[] {
  return (spillover?.regime_shifts ?? []).filter(
    (row) => typeof row.shift_delta === "number" && Math.abs(row.shift_delta) >= minAbsShift
  )
}
