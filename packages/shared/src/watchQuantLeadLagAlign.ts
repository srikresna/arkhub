import type { SeriesPoint } from "./watchCalcEngine"
import { quantileSorted } from "./watchQuantMatrix"

export type LeadLagStepUnit = "trading_days" | "weeks" | "months" | "quarters" | "calendar_days"

const CRYPTO_SYMBOL_SET = new Set<string>([
  "BTC", "ETH", "SOL", "BTCUSD", "ETHUSD", "SOLUSD",
  "BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSD", "BNBUSD", "ADAUSD", "DOGEUSD"
])

export function isCryptoSeriesId(seriesId?: string): boolean {
  if (!seriesId) return false
  const upper = seriesId.trim().toUpperCase()
  if (upper.startsWith("CRYPTO:")) return true
  const stripped = upper.startsWith("PRICE:") ? upper.slice(6) : upper
  return CRYPTO_SYMBOL_SET.has(stripped)
}

export function isWeekendIsoDate(dateIso: string): boolean {
  const ms = Date.parse(`${dateIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ms)) return false
  const day = new Date(ms).getUTCDay()
  return day === 0 || day === 6
}

export function detectStepUnit(dates: readonly string[], bothCrypto: boolean): LeadLagStepUnit {
  if (dates.length < 2) return bothCrypto ? "calendar_days" : "trading_days"
  const gaps: number[] = []
  let hasWeekend = false
  for (let i = 0; i < dates.length; i += 1) {
    if (bothCrypto && isWeekendIsoDate(dates[i]!)) hasWeekend = true
    if (i > 0) {
      const prevMs = Date.parse(`${dates[i - 1]!.slice(0, 10)}T00:00:00Z`)
      const currMs = Date.parse(`${dates[i]!.slice(0, 10)}T00:00:00Z`)
      if (Number.isFinite(prevMs) && Number.isFinite(currMs) && currMs > prevMs) {
        gaps.push((currMs - prevMs) / 86_400_000)
      }
    }
  }
  gaps.sort((a, b) => a - b)
  const medianGap = quantileSorted(gaps, 0.5)
  if (medianGap !== null && medianGap >= 75) return "quarters"
  if (medianGap !== null && medianGap >= 22) return "months"
  if (medianGap !== null && medianGap >= 5) return "weeks"
  if (bothCrypto && hasWeekend) return "calendar_days"
  return "trading_days"
}

function toDateValueMap(points: readonly SeriesPoint[], dropWeekends: boolean): Map<string, number> {
  const map = new Map<string, number>()
  for (const [ts, v] of [...points].sort((x, y) => x[0].localeCompare(y[0]))) {
    const d = ts.slice(0, 10)
    if (!Number.isFinite(v)) continue
    if (dropWeekends && isWeekendIsoDate(d)) continue
    map.set(d, v)
  }
  return map
}

function medianDateGapDays(dates: readonly string[]): number | null {
  if (dates.length < 2) return null
  const gaps: number[] = []
  for (let i = 1; i < dates.length; i += 1) {
    const prev = Date.parse(`${dates[i - 1]!.slice(0, 10)}T00:00:00Z`)
    const curr = Date.parse(`${dates[i]!.slice(0, 10)}T00:00:00Z`)
    if (Number.isFinite(prev) && Number.isFinite(curr) && curr > prev) gaps.push((curr - prev) / 86_400_000)
  }
  gaps.sort((a, b) => a - b)
  return quantileSorted(gaps, 0.5)
}

function findNextTradingDate(sortedDates: readonly string[], targetIso: string, maxForwardDays: number): string | null {
  let lo = 0
  let hi = sortedDates.length - 1
  let best = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (sortedDates[mid]! >= targetIso) {
      best = mid
      hi = mid - 1
    } else {
      lo = mid + 1
    }
  }
  if (best < 0) return null
  const diffDays = (Date.parse(`${sortedDates[best]!}T00:00:00Z`) - Date.parse(`${targetIso}T00:00:00Z`)) / 86_400_000
  return diffDays >= 0 && diffDays <= maxForwardDays ? sortedDates[best]! : null
}

function projectSeriesForwardPit(
  srcMap: ReadonlyMap<string, number>,
  srcDates: readonly string[],
  targetMap: ReadonlyMap<string, number>,
  targetDates: readonly string[]
): { readonly alignedSrc: Map<string, number>; readonly alignedTarget: Map<string, number>; readonly dates: string[] } {
  const alignedSrc = new Map<string, number>()
  const alignedTarget = new Map<string, number>()
  for (const d of srcDates) {
    const matched = findNextTradingDate(targetDates, d, 4)
    if (!matched) continue
    alignedSrc.set(matched, srcMap.get(d)!)
    alignedTarget.set(matched, targetMap.get(matched)!)
  }
  return { alignedSrc, alignedTarget, dates: Array.from(alignedSrc.keys()).sort() }
}

export function alignLeadLagSeries(
  pointsA: readonly SeriesPoint[],
  pointsB: readonly SeriesPoint[],
  bothCrypto: boolean
): { readonly mapA: Map<string, number>; readonly mapB: Map<string, number>; readonly commonDates: string[] } {
  const rawA = toDateValueMap(pointsA, false)
  const rawB = toDateValueMap(pointsB, false)
  if (bothCrypto) {
    const commonDates = Array.from(rawA.keys()).filter((d) => rawB.has(d)).sort()
    return { mapA: rawA, mapB: rawB, commonDates }
  }
  const wkA = toDateValueMap(pointsA, true)
  const wkB = toDateValueMap(pointsB, true)
  const exactDates = Array.from(wkA.keys()).filter((d) => wkB.has(d)).sort()
  const rawDatesA = Array.from(rawA.keys()).sort()
  const rawDatesB = Array.from(rawB.keys()).sort()
  const gapA = medianDateGapDays(rawDatesA)
  const gapB = medianDateGapDays(rawDatesB)
  const lowFreqA = (gapA !== null && gapA >= 5) || (rawA.size > 0 && wkA.size * 2 < rawA.size)
  const lowFreqB = (gapB !== null && gapB >= 5) || (rawB.size > 0 && wkB.size * 2 < rawB.size)
  if (!lowFreqA && !lowFreqB) return { mapA: wkA, mapB: wkB, commonDates: exactDates }
  if (lowFreqA && !lowFreqB) {
    const proj = projectSeriesForwardPit(rawA, rawDatesA, wkB, Array.from(wkB.keys()).sort())
    return { mapA: proj.alignedSrc, mapB: proj.alignedTarget, commonDates: proj.dates }
  }
  if (lowFreqB && !lowFreqA) {
    const proj = projectSeriesForwardPit(rawB, rawDatesB, wkA, Array.from(wkA.keys()).sort())
    return { mapA: proj.alignedTarget, mapB: proj.alignedSrc, commonDates: proj.dates }
  }
  if (exactDates.length >= Math.min(rawA.size, rawB.size) * 0.5) return { mapA: wkA, mapB: wkB, commonDates: exactDates }
  const projAB = projectSeriesForwardPit(rawA, rawDatesA, rawB, rawDatesB)
  const projBA = projectSeriesForwardPit(rawB, rawDatesB, rawA, rawDatesA)
  return projAB.dates.length >= projBA.dates.length
    ? { mapA: projAB.alignedSrc, mapB: projAB.alignedTarget, commonDates: projAB.dates }
    : { mapA: projBA.alignedTarget, mapB: projBA.alignedSrc, commonDates: projBA.dates }
}
