import { rollingBands } from "@phark/shared"

export type ChartRangeKey = "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "MAX"
export type ChartBandMode = "none" | "p20_p80" | "sigma1"
export type InferredSeriesFreq = "D" | "W" | "M" | "Q" | "A"

export const RANGE_DAYS: Readonly<Record<ChartRangeKey, number | null>> = {
  "1M": 32, "3M": 95, "6M": 185, YTD: null, "1Y": 370, "5Y": 1830, MAX: null
}

export const RANGE_KEYS: readonly ChartRangeKey[] = ["1M", "3M", "6M", "YTD", "1Y", "5Y", "MAX"]
export const OVERLAY_PALETTE_DARK = ["#60a5fa", "#34d399", "#a78bfa", "#f59e0b"] as const
export const OVERLAY_PALETTE_LIGHT = ["#1d4ed8", "#047857", "#6d28d9", "#b45309"] as const

export interface MetricSeriesPoint {
  readonly ts: string
  readonly value: number
}

export interface OverlaySeriesOption {
  readonly id: string
  readonly label: string
  readonly unit?: string
  readonly freq?: string
  readonly color?: string
  readonly points: readonly (readonly [string, number])[]
}

export interface RawFoundationCardItem {
  readonly id: string
  readonly seriesId?: string
  readonly label: string
  readonly valueText: string
  readonly deltaText?: string | null
  readonly deltaPositive?: boolean | null
  readonly ts?: string | null
  readonly overlayId?: string
}

export interface ChartReferenceLevel {
  readonly id: string
  readonly label: string
  readonly value: number
  readonly color: string
  readonly dashed?: boolean
}

export interface CausalBandEntry {
  readonly lo: number
  readonly hi: number
  readonly mid: number | null
}

export interface CausalBandResult {
  readonly byTs: ReadonlyMap<string, CausalBandEntry>
  readonly window: number
  readonly windowLabel: string
  readonly freq: InferredSeriesFreq
  readonly label: string
}

export interface DeltaResult {
  readonly abs: number
  readonly pct: number | null
  readonly label: string
  readonly actualDays: number
  readonly fromTs: string
}

export interface SmaMaps {
  readonly sma20: ReadonlyMap<string, number>
  readonly sma50: ReadonlyMap<string, number>
  readonly sma200: ReadonlyMap<string, number>
}

export interface KeyHighLowLevels {
  readonly hi20: number
  readonly lo20: number
  readonly hi52w: number
  readonly lo52w: number
}

export type ChartDataRow = Record<string, string | number | readonly [number, number] | undefined>

export interface BuildChartDataInput {
  readonly visiblePoints: readonly (readonly [string, number])[]
  readonly activeOverlays: readonly OverlaySeriesOption[]
  readonly isRebasedActive: boolean
  readonly basePrimary: number | null
  readonly decimals: number
  readonly enableTechnicalLevels?: boolean
  readonly showSma20?: boolean
  readonly showSma50?: boolean
  readonly showSma200?: boolean
  readonly smaMaps?: SmaMaps
  readonly bandMode?: ChartBandMode
  readonly causalBandByTs?: ReadonlyMap<string, CausalBandEntry>
}

export function cleanAndSortPoints(
  points: readonly (readonly [string, number])[]
): readonly (readonly [string, number])[] {
  return points
    .filter((p) => Number.isFinite(p[1]))
    .map(([ts, v]) => [ts.slice(0, 10), v] as const)
    .sort((a, b) => a[0].localeCompare(b[0]))
}

export function filterByRange(
  pts: readonly (readonly [string, number])[],
  range: ChartRangeKey
): readonly (readonly [string, number])[] {
  if (pts.length === 0) return pts
  if (range === "YTD") {
    const lastTs = pts[pts.length - 1][0]
    const ytdCutoff = `${lastTs.slice(0, 4)}-01-01`
    const filtered = pts.filter(([ts]) => ts.slice(0, 10) >= ytdCutoff)
    return filtered.length >= 2 ? filtered : pts.slice(-Math.min(pts.length, 30))
  }
  const days = RANGE_DAYS[range]
  if (!days) return pts
  const lastTs = pts[pts.length - 1][0]
  const lastMs = Date.parse(lastTs.slice(0, 10))
  if (Number.isNaN(lastMs)) return pts
  const cutoff = lastMs - days * 86_400_000
  const filtered = pts.filter(([ts]) => {
    const ms = Date.parse(ts.slice(0, 10))
    return Number.isNaN(ms) || ms >= cutoff
  })
  return filtered.length >= 2 ? filtered : pts.slice(-Math.min(pts.length, 30))
}

export function inferSeriesFrequency(
  pts: readonly (readonly [string, number])[],
  explicitFreq?: string
): InferredSeriesFreq {
  const norm = (explicitFreq ?? "").trim().toUpperCase()
  if (norm === "D" || norm === "W" || norm === "M" || norm === "Q" || norm === "A") return norm
  if (norm === "Y" || norm === "ANNUAL") return "A"
  if (pts.length < 2) return "D"
  const start = Math.max(1, pts.length - 24)
  const diffs: number[] = []
  for (let i = start; i < pts.length; i += 1) {
    const prevMs = Date.parse(pts[i - 1][0].slice(0, 10))
    const curMs = Date.parse(pts[i][0].slice(0, 10))
    if (!Number.isNaN(prevMs) && !Number.isNaN(curMs) && curMs > prevMs) {
      diffs.push((curMs - prevMs) / 86_400_000)
    }
  }
  if (diffs.length === 0) return "D"
  diffs.sort((a, b) => a - b)
  const mid = diffs[Math.floor(diffs.length / 2)]
  if (mid <= 4) return "D"
  if (mid <= 14) return "W"
  if (mid <= 45) return "M"
  if (mid <= 140) return "Q"
  return "A"
}

const CARRY_DAYS_BY_FREQ: Readonly<Record<InferredSeriesFreq, number>> = {
  D: 45, W: 45, M: 120, Q: 210, A: 420
}

const DELTA_SPECS_BY_FREQ: Readonly<Record<InferredSeriesFreq, readonly [number, number, number, number]>> = {
  D: [7, 5, 28, 10], W: [7, 5, 28, 10], M: [30, 18, 91, 25], Q: [91, 35, 365, 45], A: [365, 60, 1095, 90]
}

const CORR_WINDOW_BY_FREQ: Readonly<Record<InferredSeriesFreq, number>> = {
  D: 60, W: 26, M: 12, Q: 8, A: 5
}

const RATE_SPREAD_UNITS = new Set(["%", "pct", "pp", "bp", "bps", "σ", "z", "score", "ratio", "x"])

export function formatObsWindowLabel(window: number, freq: InferredSeriesFreq): string {
  return `${window}${freq === "A" ? "Y" : freq}`
}

export function maxCarryForwardDays(freq: InferredSeriesFreq): number {
  return CARRY_DAYS_BY_FREQ[freq]
}

export function getOverlayLatestAsOf(overlay: OverlaySeriesOption): string | null {
  const sorted = cleanAndSortPoints(overlay.points)
  return sorted.length > 0 ? sorted[sorted.length - 1][0] : null
}

function formatDeltaNativeLabel(daysBack: number, actualDays: number, freq: InferredSeriesFreq): string {
  if (freq === "D") return daysBack <= 10 ? "5D" : daysBack <= 35 ? "20D" : `${Math.max(1, Math.round(daysBack))}D`
  if (freq === "W") return daysBack <= 10 ? "1W" : daysBack <= 35 ? "4W" : `${Math.max(1, Math.round(actualDays / 7))}W`
  if (freq === "M") return daysBack <= 45 ? "1M" : daysBack <= 110 ? "3M" : `${Math.max(1, Math.round(actualDays / 30))}M`
  if (freq === "Q") return daysBack <= 120 ? "1Q" : `${Math.max(1, Math.round(actualDays / 91))}Q`
  return `${Math.max(1, Math.round(actualDays / 365))}Y`
}

export function findDelta(
  pts: readonly (readonly [string, number])[],
  daysBack: number,
  opts?: { readonly freq?: string; readonly maxGapDays?: number }
): DeltaResult | null {
  if (pts.length < 2) return null
  const last = pts[pts.length - 1]
  const lastMs = Date.parse(last[0].slice(0, 10))
  if (Number.isNaN(lastMs)) return null
  const targetMs = lastMs - daysBack * 86_400_000
  const maxGapDays = opts?.maxGapDays ?? Math.max(5, Math.round(daysBack * 0.6))
  let bestVal: number | null = null
  let bestMs = 0
  let bestTs = ""
  let bestDiff = Number.POSITIVE_INFINITY
  for (let i = pts.length - 2; i >= 0; i -= 1) {
    const ts = pts[i][0].slice(0, 10)
    const ms = Date.parse(ts)
    if (Number.isNaN(ms)) continue
    const diff = Math.abs(ms - targetMs)
    if (diff < bestDiff) {
      bestDiff = diff
      bestVal = pts[i][1]
      bestMs = ms
      bestTs = ts
    }
    if (ms < targetMs - Math.max(30, maxGapDays) * 86_400_000) break
  }
  if (bestVal === null || !Number.isFinite(bestVal) || bestDiff > maxGapDays * 86_400_000) return null
  const abs = last[1] - bestVal
  const pct = Math.abs(bestVal) > 1e-9 ? (abs / Math.abs(bestVal)) * 100 : null
  const actualDays = Math.max(1, Math.round((lastMs - bestMs) / 86_400_000))
  const freq = inferSeriesFrequency(pts, opts?.freq)
  return { abs, pct, label: formatDeltaNativeLabel(daysBack, actualDays, freq), actualDays, fromTs: bestTs }
}

export function computeFrequencyAwareDeltas(
  pts: readonly (readonly [string, number])[],
  explicitFreq?: string
): { readonly freq: InferredSeriesFreq; readonly short: DeltaResult | null; readonly long: DeltaResult | null } {
  const freq = inferSeriesFrequency(pts, explicitFreq)
  const [shortDays, shortGap, longDays, longGap] = DELTA_SPECS_BY_FREQ[freq]
  return {
    freq,
    short: findDelta(pts, shortDays, { freq, maxGapDays: shortGap }),
    long: findDelta(pts, longDays, { freq, maxGapDays: longGap })
  }
}

export function haveMismatchedOverlayScales(a: OverlaySeriesOption, b: OverlaySeriesOption): boolean {
  const uA = (a.unit ?? "").trim().toLowerCase()
  const uB = (b.unit ?? "").trim().toLowerCase()
  if (uA !== uB) return true
  const latestA = a.points[a.points.length - 1]?.[1]
  const latestB = b.points[b.points.length - 1]?.[1]
  if (
    typeof latestA === "number" &&
    typeof latestB === "number" &&
    Number.isFinite(latestA) &&
    Number.isFinite(latestB)
  ) {
    const absA = Math.abs(latestA)
    const absB = Math.abs(latestB)
    if (absA > 1e-6 && absB > 1e-6 && Math.max(absA / absB, absB / absA) >= 3) {
      return true
    }
  }
  return false
}

export function rebaseTo100(val: number, base: number): number {
  const scaled = 100 + ((val - base) / Math.abs(base)) * 100
  return Number(scaled.toFixed(2))
}

export function computeCausalBands(
  cleanPoints: readonly (readonly [string, number])[],
  bandMode: ChartBandMode,
  isRebasedActive: boolean,
  basePrimary: number | null,
  decimals: number,
  explicitFreq?: string
): CausalBandResult {
  const label = bandMode === "sigma1" ? "±1σ" : "P20–P80"
  const freq = inferSeriesFrequency(cleanPoints, explicitFreq)
  if (bandMode === "none" || cleanPoints.length < 4) {
    return {
      byTs: new Map<string, CausalBandEntry>(),
      window: 0,
      windowLabel: formatObsWindowLabel(0, freq),
      freq,
      label
    }
  }
  const adaptiveWindow =
    cleanPoints.length >= 252
      ? 252
      : cleanPoints.length >= 60
        ? 60
        : Math.max(4, Math.floor(cleanPoints.length * 0.6))
  const shortMinObs = Math.min(
    adaptiveWindow,
    Math.max(4, Math.min(8, Math.floor(cleanPoints.length * 0.12)))
  )
  const adaptiveMinFrac =
    cleanPoints.length >= 252
      ? 0.25
      : Math.min(1, Math.max(0.01, (shortMinObs + 1e-6) / adaptiveWindow))
  let raw = rollingBands(cleanPoints, adaptiveWindow, adaptiveMinFrac)
  const hasAny = raw.some((pt) =>
    bandMode === "p20_p80"
      ? pt.p20 !== null && pt.p80 !== null
      : pt.lower1Sigma !== null && pt.upper1Sigma !== null
  )
  let usedWindow = adaptiveWindow
  if (!hasAny) {
    usedWindow = Math.max(4, Math.min(cleanPoints.length, 20))
    raw = rollingBands(cleanPoints, usedWindow, 0.3)
  }

  const byTs = new Map<string, CausalBandEntry>()
  const prec = Math.max(decimals, 6)
  for (const pt of raw) {
    const loRaw = bandMode === "p20_p80" ? pt.p20 : pt.lower1Sigma
    const hiRaw = bandMode === "p20_p80" ? pt.p80 : pt.upper1Sigma
    const midRaw = bandMode === "p20_p80" ? pt.p50 : pt.mean
    if (loRaw === null || hiRaw === null || !Number.isFinite(loRaw) || !Number.isFinite(hiRaw)) {
      continue
    }
    if (isRebasedActive && basePrimary !== null && Math.abs(basePrimary) > 1e-9) {
      const lo = rebaseTo100(loRaw, basePrimary)
      const hi = rebaseTo100(hiRaw, basePrimary)
      byTs.set(pt.ts.slice(0, 10), {
        lo: Math.min(lo, hi),
        hi: Math.max(lo, hi),
        mid: midRaw !== null ? rebaseTo100(midRaw, basePrimary) : null
      })
    } else {
      byTs.set(pt.ts.slice(0, 10), {
        lo: Number(Math.min(loRaw, hiRaw).toFixed(prec)),
        hi: Number(Math.max(loRaw, hiRaw).toFixed(prec)),
        mid: midRaw !== null ? Number(midRaw.toFixed(prec)) : null
      })
    }
  }
  return { byTs, window: usedWindow, windowLabel: formatObsWindowLabel(usedWindow, freq), freq, label }
}

export function countLeadingBandWarmup(
  visiblePoints: readonly (readonly [string, number])[],
  causalBandByTs: ReadonlyMap<string, CausalBandEntry>
): number {
  if (causalBandByTs.size === 0 || visiblePoints.length === 0) return 0
  let skipped = 0
  for (const [ts] of visiblePoints) {
    if (causalBandByTs.has(ts.slice(0, 10))) return skipped
    skipped += 1
  }
  return 0
}

export function computeSmaMaps(
  cleanPoints: readonly (readonly [string, number])[],
  enabled: boolean
): SmaMaps {
  if (!enabled || cleanPoints.length < 20) {
    return { sma20: new Map(), sma50: new Map(), sma200: new Map() }
  }
  const computeSma = (period: number) => {
    const map = new Map<string, number>()
    if (cleanPoints.length < period) return map
    let sum = 0
    for (let i = 0; i < cleanPoints.length; i += 1) {
      sum += cleanPoints[i][1]
      if (i >= period) sum -= cleanPoints[i - period][1]
      if (i >= period - 1) map.set(cleanPoints[i][0], sum / period)
    }
    return map
  }
  return { sma20: computeSma(20), sma50: computeSma(50), sma200: computeSma(200) }
}

export function computeKeyHighLow(
  cleanPoints: readonly (readonly [string, number])[],
  enabled: boolean
): KeyHighLowLevels | null {
  if (!enabled || cleanPoints.length < 5) return null
  const tail20 = cleanPoints.slice(-20).map((p) => p[1])
  const tail252 = cleanPoints.slice(-252).map((p) => p[1])
  return { hi20: Math.max(...tail20), lo20: Math.min(...tail20), hi52w: Math.max(...tail252), lo52w: Math.min(...tail252) }
}

function isWithinCarryLimit(tsMs: number, carryMs: number | undefined, maxCarryMs: number): boolean {
  return carryMs !== undefined && !Number.isNaN(tsMs) && !Number.isNaN(carryMs) && tsMs - carryMs <= maxCarryMs
}

export function buildChartData(input: BuildChartDataInput): ChartDataRow[] {
  const {
    visiblePoints, activeOverlays, isRebasedActive, basePrimary, decimals,
    enableTechnicalLevels = false, showSma20 = false, showSma50 = false, showSma200 = false,
    smaMaps, bandMode = "none", causalBandByTs
  } = input

  const overlayMeta = activeOverlays.map((ov) => {
    const sorted = cleanAndSortPoints(ov.points)
    const maxCarryMs = maxCarryForwardDays(inferSeriesFrequency(sorted, ov.freq)) * 86_400_000
    let baseOv: number | null = null
    let scanIdx = 0
    let carry: number | undefined
    let carryMs: number | undefined
    for (const [ts] of visiblePoints) {
      const tsMs = Date.parse(ts)
      while (scanIdx < sorted.length && sorted[scanIdx][0] <= ts) {
        carry = sorted[scanIdx][1]
        carryMs = Date.parse(sorted[scanIdx][0])
        scanIdx += 1
      }
      if (carry !== undefined && isWithinCarryLimit(tsMs, carryMs, maxCarryMs) && Math.abs(carry) > 1e-9) {
        baseOv = carry
        break
      }
    }
    return {
      sorted, ptr: 0, baseOv, maxCarryMs,
      lastOv: undefined as number | undefined,
      lastOvTs: undefined as string | undefined,
      lastOvMs: undefined as number | undefined
    }
  })

  const prec = Math.max(decimals, 6)
  const mapSmaVal = (raw: number | undefined) => {
    if (raw === undefined) return undefined
    if (isRebasedActive && basePrimary !== null && Math.abs(basePrimary) > 1e-9) return rebaseTo100(raw, basePrimary)
    return Number(raw.toFixed(prec))
  }

  return visiblePoints.map(([ts, val]) => {
    const tsMs = Date.parse(ts)
    const primaryVal =
      isRebasedActive && basePrimary !== null && Math.abs(basePrimary) > 1e-9
        ? rebaseTo100(val, basePrimary)
        : Number(val.toFixed(prec))
    const row: ChartDataRow = { ts, primary: primaryVal }

    if (bandMode !== "none" && causalBandByTs) {
      const b = causalBandByTs.get(ts)
      if (b) {
        row.bandLo = b.lo
        row.bandHi = b.hi
        row.bandRange = [b.lo, b.hi] as const
      }
    }
    if (enableTechnicalLevels && smaMaps) {
      if (showSma20) row.sma20 = mapSmaVal(smaMaps.sma20.get(ts))
      if (showSma50) row.sma50 = mapSmaVal(smaMaps.sma50.get(ts))
      if (showSma200) row.sma200 = mapSmaVal(smaMaps.sma200.get(ts))
    }

    overlayMeta.forEach((meta, idx) => {
      while (meta.ptr < meta.sorted.length && meta.sorted[meta.ptr][0] <= ts) {
        meta.lastOv = meta.sorted[meta.ptr][1]
        meta.lastOvTs = meta.sorted[meta.ptr][0]
        meta.lastOvMs = Date.parse(meta.lastOvTs)
        meta.ptr += 1
      }
      if (meta.lastOv !== undefined && meta.lastOvTs !== undefined && isWithinCarryLimit(tsMs, meta.lastOvMs, meta.maxCarryMs)) {
        row[`overlay${idx}`] =
          isRebasedActive && meta.baseOv !== null
            ? rebaseTo100(meta.lastOv, meta.baseOv)
            : Number(meta.lastOv.toFixed(prec))
        row[`overlay${idx}AsOf`] = meta.lastOvTs
      }
    })
    return row
  })
}

function isRateOrSpreadUnit(unit?: string): boolean {
  return RATE_SPREAD_UNITS.has((unit ?? "").trim().toLowerCase())
}

function dedupeSortedDaily(
  points: readonly (readonly [string, number])[]
): readonly (readonly [string, number])[] {
  const byDay = new Map<string, number>()
  for (const [ts, val] of points) {
    if (!Number.isFinite(val)) continue
    byDay.set(ts.slice(0, 10), val)
  }
  return Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0]))
}

export function computeStationaryRollingCorrelation(
  seriesA: readonly (readonly [string, number])[],
  seriesB: readonly (readonly [string, number])[],
  window = 60,
  unitA?: string,
  unitB?: string
): readonly (readonly [string, number])[] {
  const cleanA = dedupeSortedDaily(seriesA)
  const cleanB = dedupeSortedDaily(seriesB)
  if (cleanA.length < 4 || cleanB.length < 4) return []

  const mapB = new Map<string, number>()
  for (const [ts, v] of cleanB) mapB.set(ts, v)

  const aligned: (readonly [string, number, number])[] = []
  for (const [ts, va] of cleanA) {
    const vb = mapB.get(ts)
    if (vb !== undefined) aligned.push([ts, va, vb])
  }
  const w = Math.max(3, Math.round(window))
  if (aligned.length < w + 1) return []

  const allPositiveA = aligned.every((p) => p[1] > 0)
  const allPositiveB = aligned.every((p) => p[2] > 0)
  const usePctA = allPositiveA && !isRateOrSpreadUnit(unitA)
  const usePctB = allPositiveB && !isRateOrSpreadUnit(unitB)

  const changes: (readonly [string, number, number])[] = []
  for (let i = 1; i < aligned.length; i += 1) {
    const [ts, curA, curB] = aligned[i]
    const prevA = aligned[i - 1][1]
    const prevB = aligned[i - 1][2]
    const dA = usePctA ? (curA - prevA) / prevA : curA - prevA
    const dB = usePctB ? (curB - prevB) / prevB : curB - prevB
    if (Number.isFinite(dA) && Number.isFinite(dB)) {
      changes.push([ts, dA, dB])
    }
  }
  if (changes.length < w) return []

  const out: (readonly [string, number])[] = []
  for (let i = w - 1; i < changes.length; i += 1) {
    let sumX = 0
    let sumY = 0
    for (let k = i - w + 1; k <= i; k += 1) {
      sumX += changes[k][1]
      sumY += changes[k][2]
    }
    const meanX = sumX / w
    const meanY = sumY / w
    let cov = 0
    let varX = 0
    let varY = 0
    for (let k = i - w + 1; k <= i; k += 1) {
      const dx = changes[k][1] - meanX
      const dy = changes[k][2] - meanY
      cov += dx * dy
      varX += dx * dx
      varY += dy * dy
    }
    const denom = Math.sqrt(varX * varY)
    if (denom > 1e-12) {
      const r = Math.max(-1, Math.min(1, cov / denom))
      if (Number.isFinite(r)) out.push([changes[i][0], r])
    }
  }
  return out
}

export function computeCorrPaneData(
  cleanPoints: readonly (readonly [string, number])[],
  visiblePoints: readonly (readonly [string, number])[],
  activeOverlays: readonly OverlaySeriesOption[],
  primaryUnit?: string,
  explicitFreq?: string
) {
  const freq = inferSeriesFrequency(cleanPoints, explicitFreq)
  const window = CORR_WINDOW_BY_FREQ[freq]
  const windowLabel = formatObsWindowLabel(window, freq)
  if (activeOverlays.length === 0 || visiblePoints.length < 2) {
    return {
      rows: [] as Record<string, string | number | undefined>[],
      latest: [] as (number | null)[],
      hasAny: false,
      window,
      windowLabel,
      freq
    }
  }
  const corrMaps = activeOverlays.map((ov) => {
    const pts = computeStationaryRollingCorrelation(cleanPoints, ov.points, window, primaryUnit, ov.unit)
    const map = new Map<string, number>()
    for (const [ts, v] of pts) {
      if (Number.isFinite(v)) map.set(ts.slice(0, 10), Number(v.toFixed(3)))
    }
    return map
  })
  let hasAny = false
  const latest: (number | null)[] = activeOverlays.map(() => null)
  const rows = visiblePoints.map(([ts]) => {
    const row: Record<string, string | number | undefined> = { ts }
    corrMaps.forEach((m, idx) => {
      const val = m.get(ts)
      if (val !== undefined) {
        row[`corr${idx}`] = val
        latest[idx] = val
        hasAny = true
      }
    })
    return row
  })
  return { rows, latest, hasAny, window, windowLabel, freq }
}

export function formatCsvLines(rows: readonly ChartDataRow[]): string {
  if (rows.length === 0) return ""
  const keys = Array.from(
    rows.reduce((acc, r) => {
      for (const k of Object.keys(r)) {
        if (k !== "bandRange" && !/^overlay\d+AsOf$/.test(k)) acc.add(k)
      }
      return acc
    }, new Set<string>())
  )
  return [
    keys.join(","),
    ...rows.map((r) => keys.map((k) => (r[k] === undefined ? "" : String(r[k]))).join(","))
  ].join("\n")
}

export function exportCsv(filename: string, rows: readonly ChartDataRow[]): void {
  if (rows.length === 0 || typeof document === "undefined") return
  const csv = formatCsvLines(rows)
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${filename.replace(/[^a-zA-Z0-9_-]+/g, "_")}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
