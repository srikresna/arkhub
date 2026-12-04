import { useEffect, useId, useMemo, useState } from "react"
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from "recharts"
import { rollingBands, rollingCorrelation } from "@phark/shared"
import {
  ArrowSquareOut,
  DownloadSimple,
  GitBranch,
  Info,
  Plus,
  X
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatNumber, formatSigned } from "@/lib/format"
import { getDeltaToneColor } from "@/lib/seriesPolarity"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { getSeriesBeginnerGuide } from "@/components/funnel/seriesEducation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export type ChartRangeKey = "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "MAX"

const RANGE_DAYS: Readonly<Record<ChartRangeKey, number | null>> = {
  "1M": 32,
  "3M": 95,
  "6M": 185,
  YTD: null,
  "1Y": 370,
  "5Y": 1830,
  MAX: null
}

const RANGE_KEYS: readonly ChartRangeKey[] = ["1M", "3M", "6M", "YTD", "1Y", "5Y", "MAX"]

export interface MetricSeriesPoint {
  readonly ts: string
  readonly value: number
}

export interface OverlaySeriesOption {
  readonly id: string
  readonly label: string
  readonly unit?: string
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

interface RichMetricChartProps {
  readonly title: string
  readonly subtitle?: string
  readonly seriesId?: string
  readonly unit?: string
  readonly decimals?: number
  readonly points: readonly (readonly [string, number])[]
  readonly defaultRange?: ChartRangeKey
  readonly bandMode?: "none" | "p20_p80" | "sigma1"
  readonly overlayOptions?: readonly OverlaySeriesOption[]
  readonly defaultOverlayIds?: readonly string[]
  readonly foundationCards?: readonly RawFoundationCardItem[]
  readonly referenceZero?: boolean
  readonly enableTechnicalLevels?: boolean
  readonly referenceLevels?: readonly ChartReferenceLevel[]
  readonly wikiHref?: string
  readonly height?: number
  readonly headerBadge?: { readonly label: string; readonly variant: "profit" | "loss" | "warn" | "phi" | "secondary" } | null
  readonly className?: string
}

const OVERLAY_PALETTE_DARK = ["#60a5fa", "#34d399", "#a78bfa", "#f59e0b"]
const OVERLAY_PALETTE_LIGHT = ["#1d4ed8", "#047857", "#6d28d9", "#b45309"]

function filterByRange(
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

function findDelta(
  pts: readonly (readonly [string, number])[],
  daysBack: number
): { readonly abs: number; readonly pct: number | null } | null {
  if (pts.length < 2) return null
  const last = pts[pts.length - 1]
  const lastMs = Date.parse(last[0].slice(0, 10))
  if (Number.isNaN(lastMs)) return null
  const targetMs = lastMs - daysBack * 86_400_000
  let bestVal: number | null = null
  let bestDiff = Number.POSITIVE_INFINITY
  for (let i = pts.length - 2; i >= 0; i -= 1) {
    const ms = Date.parse(pts[i][0].slice(0, 10))
    if (Number.isNaN(ms)) continue
    const diff = Math.abs(ms - targetMs)
    if (diff < bestDiff) {
      bestDiff = diff
      bestVal = pts[i][1]
    }
    if (ms < targetMs - 30 * 86_400_000) break
  }
  if (bestVal === null || !Number.isFinite(bestVal)) return null
  const abs = last[1] - bestVal
  const pct = Math.abs(bestVal) > 1e-9 ? (abs / Math.abs(bestVal)) * 100 : null
  return { abs, pct }
}

function haveMismatchedOverlayScales(a: OverlaySeriesOption, b: OverlaySeriesOption): boolean {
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

function exportPointsCsv(
  filename: string,
  rows: readonly Record<string, string | number | readonly [number, number] | undefined>[]
) {
  if (rows.length === 0) return
  const keys = Array.from(
    rows.reduce((acc, r) => {
      for (const k of Object.keys(r)) {
        if (k !== "bandRange") acc.add(k)
      }
      return acc
    }, new Set<string>())
  )
  const lines = [
    keys.join(","),
    ...rows.map((r) => keys.map((k) => (r[k] === undefined ? "" : String(r[k]))).join(","))
  ]
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${filename.replace(/[^a-zA-Z0-9_-]+/g, "_")}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function RichMetricChart({
  title,
  subtitle,
  seriesId,
  unit = "",
  decimals = 2,
  points,
  defaultRange = "1Y",
  bandMode: initialBandMode = "p20_p80",
  overlayOptions = [],
  defaultOverlayIds = [],
  foundationCards = [],
  referenceZero = false,
  enableTechnicalLevels = false,
  referenceLevels = [],
  wikiHref,
  height = 290,
  headerBadge = null,
  className
}: RichMetricChartProps) {
  const { locale, uiMode, openSeriesProvenance, theme } = useTerminal()
  const isId = locale === "id"
  const chartSyncId = useId()
  const [range, setRange] = useState<ChartRangeKey>(defaultRange)
  const [bandMode, setBandMode] = useState<"none" | "p20_p80" | "sigma1">(initialBandMode)
  const [activeOverlayIds, setActiveOverlayIds] = useState<string[]>(() =>
    defaultOverlayIds.slice(0, 2)
  )
  const [rebased, setRebased] = useState(false)
  const [autoRebasedNotice, setAutoRebasedNotice] = useState(false)
  const [showCorrPane, setShowCorrPane] = useState(true)
  const [showSma20, setShowSma20] = useState(false)
  const [showSma50, setShowSma50] = useState(false)
  const [showSma200, setShowSma200] = useState(false)
  const [showKeyHighLow, setShowKeyHighLow] = useState(false)
  const [showRefLevels, setShowRefLevels] = useState(true)
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  )

  useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(max-width: 639px)")
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])

  const overlayPalette = theme === "light" ? OVERLAY_PALETTE_LIGHT : OVERLAY_PALETTE_DARK

  const seriesGuide = useMemo(
    () => (seriesId ? getSeriesBeginnerGuide(seriesId, { name: title, unit }) : null),
    [seriesId, title, unit]
  )

  const cleanPoints = useMemo(
    () =>
      points
        .filter((p) => Number.isFinite(p[1]))
        .map(([ts, v]) => [ts.slice(0, 10), v] as const)
        .sort((a, b) => a[0].localeCompare(b[0])),
    [points]
  )

  const visiblePoints = useMemo(() => filterByRange(cleanPoints, range), [cleanPoints, range])

  const activeOverlays = useMemo(
    () =>
      activeOverlayIds
        .map((id) => overlayOptions.find((o) => o.id === id))
        .filter((o): o is OverlaySeriesOption => Boolean(o))
        .slice(0, 2),
    [overlayOptions, activeOverlayIds]
  )

  const basePrimary = visiblePoints[0]?.[1] ?? null
  const isRebasedActive = Boolean(
    rebased && activeOverlays.length > 0 && basePrimary !== null && Math.abs(basePrimary) > 1e-9
  )

  const latestPoint = cleanPoints.length > 0 ? cleanPoints[cleanPoints.length - 1] : null
  const delta5d = useMemo(() => findDelta(cleanPoints, 7), [cleanPoints])
  const delta20d = useMemo(() => findDelta(cleanPoints, 28), [cleanPoints])

  const causalBandData = useMemo(() => {
    if (bandMode === "none" || cleanPoints.length < 4) {
      return {
        byTs: new Map<string, { readonly lo: number; readonly hi: number; readonly mid: number | null }>(),
        window: 0,
        label: bandMode === "sigma1" ? "±1σ" : "P20–P80"
      }
    }
    const adaptiveWindow =
      cleanPoints.length >= 252
        ? 252
        : cleanPoints.length >= 60
          ? 60
          : Math.max(4, Math.floor(cleanPoints.length * 0.6))
    const adaptiveMinFrac = cleanPoints.length >= 252 ? 0.25 : 0.4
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

    const byTs = new Map<string, { readonly lo: number; readonly hi: number; readonly mid: number | null }>()
    for (const pt of raw) {
      const loRaw = bandMode === "p20_p80" ? pt.p20 : pt.lower1Sigma
      const hiRaw = bandMode === "p20_p80" ? pt.p80 : pt.upper1Sigma
      const midRaw = bandMode === "p20_p80" ? pt.p50 : pt.mean
      if (loRaw === null || hiRaw === null || !Number.isFinite(loRaw) || !Number.isFinite(hiRaw)) {
        continue
      }
      if (isRebasedActive && basePrimary !== null && Math.abs(basePrimary) > 1e-9) {
        const lo = Number(((loRaw / basePrimary) * 100).toFixed(2))
        const hi = Number(((hiRaw / basePrimary) * 100).toFixed(2))
        byTs.set(pt.ts.slice(0, 10), {
          lo: Math.min(lo, hi),
          hi: Math.max(lo, hi),
          mid: midRaw !== null ? Number(((midRaw / basePrimary) * 100).toFixed(2)) : null
        })
      } else {
        byTs.set(pt.ts.slice(0, 10), {
          lo: Number(Math.min(loRaw, hiRaw).toFixed(Math.max(decimals, 2))),
          hi: Number(Math.max(loRaw, hiRaw).toFixed(Math.max(decimals, 2))),
          mid: midRaw !== null ? Number(midRaw.toFixed(Math.max(decimals, 2))) : null
        })
      }
    }
    return {
      byTs,
      window: usedWindow,
      label: bandMode === "sigma1" ? "±1σ" : "P20–P80"
    }
  }, [bandMode, cleanPoints, isRebasedActive, basePrimary, decimals])

  const latestBand = useMemo(() => {
    if (bandMode === "none" || causalBandData.byTs.size === 0) return null
    for (let i = visiblePoints.length - 1; i >= 0; i -= 1) {
      const hit = causalBandData.byTs.get(visiblePoints[i][0])
      if (hit) {
        return {
          ...hit,
          label: causalBandData.label,
          window: causalBandData.window
        }
      }
    }
    return null
  }, [bandMode, causalBandData, visiblePoints])

  const smaMaps = useMemo(() => {
    if (!enableTechnicalLevels || cleanPoints.length < 20) {
      return {
        sma20: new Map<string, number>(),
        sma50: new Map<string, number>(),
        sma200: new Map<string, number>()
      }
    }
    const computeSmaMap = (period: number) => {
      const map = new Map<string, number>()
      if (cleanPoints.length < period) return map
      let sum = 0
      for (let i = 0; i < cleanPoints.length; i += 1) {
        sum += cleanPoints[i][1]
        if (i >= period) sum -= cleanPoints[i - period][1]
        if (i >= period - 1) {
          map.set(cleanPoints[i][0], sum / period)
        }
      }
      return map
    }
    return {
      sma20: computeSmaMap(20),
      sma50: computeSmaMap(50),
      sma200: computeSmaMap(200)
    }
  }, [enableTechnicalLevels, cleanPoints])

  const keyHighLowLevels = useMemo(() => {
    if (!enableTechnicalLevels || cleanPoints.length < 5) return null
    const tail20 = cleanPoints.slice(-20).map((p) => p[1])
    const tail252 = cleanPoints.slice(-252).map((p) => p[1])
    return {
      hi20: Math.max(...tail20),
      lo20: Math.min(...tail20),
      hi52w: Math.max(...tail252),
      lo52w: Math.min(...tail252)
    }
  }, [enableTechnicalLevels, cleanPoints])

  const chartData = useMemo(() => {
    const overlayMeta = activeOverlays.map((ov) => {
      const map = new Map<string, number>()
      for (const [ts, val] of ov.points) {
        if (Number.isFinite(val)) map.set(ts.slice(0, 10), val)
      }
      let baseOv: number | null = null
      for (const [ts] of visiblePoints) {
        const val = map.get(ts)
        if (val !== undefined && Math.abs(val) > 1e-9) {
          baseOv = val
          break
        }
      }
      return { map, baseOv, lastOv: undefined as number | undefined }
    })

    const mapSmaVal = (raw: number | undefined) => {
      if (raw === undefined) return undefined
      if (isRebasedActive && basePrimary !== null && Math.abs(basePrimary) > 1e-9) {
        return Number(((raw / basePrimary) * 100).toFixed(2))
      }
      return Number(raw.toFixed(Math.max(decimals, 2)))
    }

    return visiblePoints.map(([ts, val]) => {
      const primaryVal =
        isRebasedActive && basePrimary !== null && Math.abs(basePrimary) > 1e-9
          ? Number(((val / basePrimary) * 100).toFixed(2))
          : Number(val.toFixed(Math.max(decimals, 2)))

      const row: Record<string, string | number | readonly [number, number] | undefined> = {
        ts,
        primary: primaryVal
      }

      if (bandMode !== "none") {
        const b = causalBandData.byTs.get(ts)
        if (b) {
          row.bandLo = b.lo
          row.bandHi = b.hi
          row.bandRange = [b.lo, b.hi] as const
        }
      }

      if (enableTechnicalLevels) {
        if (showSma20) row.sma20 = mapSmaVal(smaMaps.sma20.get(ts))
        if (showSma50) row.sma50 = mapSmaVal(smaMaps.sma50.get(ts))
        if (showSma200) row.sma200 = mapSmaVal(smaMaps.sma200.get(ts))
      }

      overlayMeta.forEach((meta, idx) => {
        const rawOv = meta.map.get(ts)
        if (rawOv !== undefined) meta.lastOv = rawOv
        if (meta.lastOv !== undefined) {
          row[`overlay${idx}`] =
            isRebasedActive && meta.baseOv !== null
              ? Number(((meta.lastOv / meta.baseOv) * 100).toFixed(2))
              : Number(meta.lastOv.toFixed(3))
        }
      })

      return row
    })
  }, [
    visiblePoints,
    activeOverlays,
    isRebasedActive,
    basePrimary,
    decimals,
    enableTechnicalLevels,
    showSma20,
    showSma50,
    showSma200,
    smaMaps,
    bandMode,
    causalBandData
  ])

  const corrPaneData = useMemo(() => {
    if (activeOverlays.length === 0 || visiblePoints.length < 2) {
      return { rows: [] as Record<string, string | number | undefined>[], latest: [] as (number | null)[], hasAny: false }
    }
    const corrMaps = activeOverlays.map((ov) => {
      const pts = rollingCorrelation(cleanPoints, ov.points, 60)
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
    return { rows, latest, hasAny }
  }, [activeOverlays, cleanPoints, visiblePoints])

  const applyOverlayUpdate = (nextIds: string[]) => {
    setActiveOverlayIds(nextIds)
    const nextOverlays = nextIds
      .map((id) => overlayOptions.find((o) => o.id === id))
      .filter((o): o is OverlaySeriesOption => Boolean(o))
      .slice(0, 2)
    if (
      nextOverlays.length === 2 &&
      !rebased &&
      basePrimary !== null &&
      Math.abs(basePrimary) > 1e-9 &&
      haveMismatchedOverlayScales(nextOverlays[0], nextOverlays[1])
    ) {
      setRebased(true)
      setAutoRebasedNotice(true)
    } else if (nextOverlays.length < 2) {
      setAutoRebasedNotice(false)
    }
  }

  const toggleOverlayById = (ovId: string) => {
    const next = activeOverlayIds.includes(ovId)
      ? activeOverlayIds.filter((id) => id !== ovId)
      : activeOverlayIds.length >= 2
        ? [activeOverlayIds[1], ovId]
        : [...activeOverlayIds, ovId]
    applyOverlayUpdate(next)
  }

  const addOverlayById = (ovId: string) => {
    if (!ovId || activeOverlayIds.includes(ovId) || activeOverlayIds.length >= 2) return
    applyOverlayUpdate([...activeOverlayIds, ovId])
  }

  const removeOverlayById = (ovId: string) => {
    applyOverlayUpdate(activeOverlayIds.filter((id) => id !== ovId))
  }

  const getOverlayColor = (ov: OverlaySeriesOption, idx: number) =>
    ov.color ?? overlayPalette[idx % overlayPalette.length]

  const availableOverlayOptions = overlayOptions.filter((o) => !activeOverlayIds.includes(o.id))
  const latestRow = chartData.length > 0 ? chartData[chartData.length - 1] : null

  return (
    <div className={cn("space-y-3 rounded-[6px] border border-border bg-card p-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground sm:text-base">{title}</h2>
            {headerBadge && <Badge variant={headerBadge.variant}>{headerBadge.label}</Badge>}
            {seriesId && (
              <button
                type="button"
                onClick={() => openSeriesProvenance(seriesId)}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-border bg-secondary px-1.5 py-0.5 text-[10px] text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
              >
                <GitBranch size={10} />
                <span>{seriesId}</span>
              </button>
            )}
            {seriesGuide && (
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={isId ? `Panduan seri ${title}` : `Series guide for ${title}`}
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary/70 text-[var(--ink-muted)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
                  >
                    <Info size={12} />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80 space-y-2 text-xs leading-relaxed">
                  <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                    {isId ? "Apa yang Diukur" : "What It Measures"}
                  </div>
                  <p className="text-foreground">
                    {isId ? seriesGuide.explainsId : seriesGuide.explainsEn}
                  </p>
                  <div className="font-mono-num pt-1 text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
                    {isId ? "Cara Membaca" : "How to Read"}
                  </div>
                  <p className="text-[var(--ink-secondary)]">
                    {isId ? seriesGuide.readId : seriesGuide.readEn}
                  </p>
                </PopoverContent>
              </Popover>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{subtitle}</p>
          )}
          {uiMode === "beginner" && seriesGuide && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
              <span className="font-mono-num mr-1.5 font-semibold text-[var(--accent-phi)] uppercase">
                {isId ? "Cara Baca:" : "Guide:"}
              </span>
              {isId ? seriesGuide.readId : seriesGuide.readEn}
            </p>
          )}
        </div>

        <div className="text-right">
          <div className="font-mono-num text-xl font-semibold text-foreground sm:text-2xl">
            {latestPoint ? `${formatNumber(latestPoint[1], decimals)}${unit ? ` ${unit}` : ""}` : "—"}
          </div>
          <div className="font-mono-num mt-0.5 flex flex-wrap items-center justify-end gap-2 text-[11px] text-[var(--ink-muted)]">
            {delta5d && (
              <span>
                5D{" "}
                <strong
                  style={{
                    color: getDeltaToneColor(seriesId, delta5d.abs)
                  }}
                >
                  {formatSigned(delta5d.abs, decimals)}
                </strong>
              </span>
            )}
            {delta20d && (
              <span>
                20D{" "}
                <strong
                  style={{
                    color: getDeltaToneColor(seriesId, delta20d.abs)
                  }}
                >
                  {formatSigned(delta20d.abs, decimals)}
                </strong>
              </span>
            )}
            {latestPoint && (
              <span>
                {isId ? "per" : "as of"} {latestPoint[0]}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border/80 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {RANGE_KEYS.map((rk) => (
            <button
              key={rk}
              type="button"
              onClick={() => setRange(rk)}
              className={cn(
                "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[11px] font-medium transition-colors",
                range === rk
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-transparent bg-secondary/50 text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {rk}
            </button>
          ))}

          <button
            type="button"
            onClick={() =>
              setBandMode((prev) =>
                prev === "p20_p80" ? "sigma1" : prev === "sigma1" ? "none" : "p20_p80"
              )
            }
            className={cn(
              "font-mono-num ml-1 min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
              bandMode !== "none"
                ? "border-[var(--border-strong)] bg-secondary text-foreground"
                : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
            )}
          >
            {bandMode === "p20_p80"
              ? "Band: P20–P80"
              : bandMode === "sigma1"
                ? "Band: ±1σ"
                : "Band: Off"}
          </button>

          {enableTechnicalLevels && (
            <>
              <button
                type="button"
                onClick={() => setShowSma20((v) => !v)}
                className={cn(
                  "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                  showSma20
                    ? "border-[#38bdf8] bg-[#38bdf8]/15 font-semibold text-[#38bdf8]"
                    : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
                )}
              >
                SMA20
              </button>
              <button
                type="button"
                onClick={() => setShowSma50((v) => !v)}
                className={cn(
                  "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                  showSma50
                    ? "border-[#f59e0b] bg-[#f59e0b]/15 font-semibold text-[#f59e0b]"
                    : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
                )}
              >
                SMA50
              </button>
              <button
                type="button"
                onClick={() => setShowSma200((v) => !v)}
                className={cn(
                  "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                  showSma200
                    ? "border-[#c084fc] bg-[#c084fc]/15 font-semibold text-[#c084fc]"
                    : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
                )}
              >
                SMA200
              </button>
              <button
                type="button"
                onClick={() => setShowKeyHighLow((v) => !v)}
                className={cn(
                  "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                  showKeyHighLow
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
                )}
              >
                20D/52W H-L
              </button>
            </>
          )}

          {referenceLevels.length > 0 && (
            <button
              type="button"
              onClick={() => setShowRefLevels((v) => !v)}
              className={cn(
                "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
                showRefLevels
                  ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] font-semibold text-[var(--semantic-profit)]"
                  : "border-border bg-transparent text-[var(--ink-muted)] hover:text-foreground"
              )}
            >
              CME OI Walls ({referenceLevels.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {overlayOptions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <Plus size={12} className="text-[var(--ink-muted)]" />
              <select
                value=""
                disabled={activeOverlays.length >= 2}
                onChange={(e) => addOverlayById(e.target.value)}
                aria-label={isId ? "Bandingkan overlay" : "Compare overlay"}
                className="font-mono-num min-h-9 sm:min-h-7 rounded-[4px] border border-border bg-secondary px-2 text-[11px] text-foreground disabled:opacity-50"
              >
                <option value="">
                  {activeOverlays.length >= 2
                    ? isId
                      ? "Maks 2 Overlay"
                      : "Max 2 Overlays"
                    : isId
                      ? "+ Bandingkan Overlay"
                      : "+ Compare Overlay"}
                </option>
                {availableOverlayOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>

              {activeOverlays.map((ov, idx) => {
                const color = getOverlayColor(ov, idx)
                return (
                  <span
                    key={ov.id}
                    className="font-mono-num inline-flex min-h-9 sm:min-h-7 items-center gap-1.5 rounded-[4px] border border-border bg-secondary/80 pl-2 pr-1 text-[10px] text-foreground"
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="max-w-[120px] truncate">{ov.label}</span>
                    <button
                      type="button"
                      onClick={() => removeOverlayById(ov.id)}
                      className="inline-flex size-7 sm:size-5 cursor-pointer items-center justify-center rounded-[3px] text-[var(--ink-muted)] hover:bg-muted hover:text-foreground"
                      aria-label={`Remove ${ov.label}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                )
              })}

              {activeOverlays.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowCorrPane((c) => !c)}
                    className={cn(
                      "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px]",
                      showCorrPane
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                        : "border-border bg-secondary text-[var(--ink-secondary)]"
                    )}
                  >
                    Corr 60D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRebased((r) => !r)
                      setAutoRebasedNotice(false)
                    }}
                    className={cn(
                      "font-mono-num min-h-9 sm:min-h-7 cursor-pointer rounded-[4px] border px-2 text-[10px]",
                      rebased
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : "border-border bg-secondary text-[var(--ink-secondary)]"
                    )}
                  >
                    {rebased ? "Base 100" : "Dual Axis"}
                  </button>
                  {autoRebasedNotice && isRebasedActive && (
                    <span className="font-mono-num rounded-[3px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/50 px-1.5 py-0.5 text-[9px] text-[var(--accent-phi)]">
                      {isId ? "Auto Base 100 · beda unit" : "Auto Base 100 · mixed units"}
                    </span>
                  )}
                </>
              )}
            </div>
          )}

          {chartData.length > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => exportPointsCsv(seriesId ?? title, chartData)}
              className="font-mono-num min-h-9 sm:min-h-7 text-[10px]"
            >
              <DownloadSimple size={12} />
              CSV
            </Button>
          )}

          {wikiHref && (
            <Button variant="ghost" size="xs" asChild className="min-h-9 sm:min-h-7 text-[11px] text-[var(--accent-phi)]">
              <a href={wikiHref} target="_blank" rel="noreferrer">
                <span>Wiki</span>
                <ArrowSquareOut size={11} />
              </a>
            </Button>
          )}
        </div>
      </div>

      {isMobile && activeOverlays.length > 0 && (
        <div className="font-mono-num flex flex-wrap items-center gap-2 rounded-[4px] border border-border/70 bg-secondary/45 px-2.5 py-1.5 text-[10px]">
          {activeOverlays.map((ov, idx) => {
            const color = getOverlayColor(ov, idx)
            const plottedVal = latestRow?.[`overlay${idx}`]
            const rawVal = ov.points[ov.points.length - 1]?.[1]
            const displayVal = isRebasedActive
              ? typeof plottedVal === "number"
                ? `${formatNumber(plottedVal, 1)} (idx)`
                : "—"
              : typeof rawVal === "number"
                ? `${formatNumber(rawVal, 2)}${ov.unit ? ` ${ov.unit}` : ""}`
                : "—"
            return (
              <span key={ov.id} className="inline-flex items-center gap-1.5 text-foreground">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="max-w-[110px] truncate text-[var(--ink-secondary)]">{ov.label}:</span>
                <strong style={{ color }}>{displayVal}</strong>
              </span>
            )
          })}
        </div>
      )}

      {chartData.length > 1 ? (
        <div className="space-y-2">
          <div style={{ height }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                syncId={chartSyncId}
                data={chartData}
                margin={{
                  top: 8,
                  right: activeOverlays.length > 0 && !isRebasedActive && !isMobile ? 14 : 8,
                  left: 0,
                  bottom: 2
                }}
              >
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="ts"
                  tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  minTickGap={28}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  width={isMobile ? 42 : 52}
                  domain={["auto", "auto"]}
                />
                {activeOverlays.length > 0 && !isRebasedActive && (
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    hide={isMobile}
                    tick={{ fill: getOverlayColor(activeOverlays[0], 0), fontSize: 10 }}
                    width={isMobile ? 0 : 48}
                    domain={["auto", "auto"]}
                  />
                )}
                <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                {bandMode !== "none" && latestBand && (
                  <>
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="bandRange"
                      stroke="none"
                      fill="var(--accent-phi)"
                      fillOpacity={0.11}
                      tooltipType="none"
                      connectNulls
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="bandHi"
                      stroke="var(--accent-phi)"
                      strokeOpacity={0.35}
                      strokeDasharray="2 3"
                      strokeWidth={1}
                      dot={false}
                      tooltipType="none"
                      connectNulls
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="bandLo"
                      stroke="var(--accent-phi)"
                      strokeOpacity={0.35}
                      strokeDasharray="2 3"
                      strokeWidth={1}
                      dot={false}
                      tooltipType="none"
                      connectNulls
                      isAnimationActive={false}
                    />
                  </>
                )}
              {referenceZero && !isRebasedActive && (
                <ReferenceLine yAxisId="left" y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
              )}
              {enableTechnicalLevels && showKeyHighLow && keyHighLowLevels && !isRebasedActive && (
                <>
                  <ReferenceLine
                    yAxisId="left"
                    y={keyHighLowLevels.hi20}
                    stroke="#34d399"
                    strokeDasharray="3 3"
                    label={{ value: `20D H ${formatNumber(keyHighLowLevels.hi20, decimals)}`, position: "insideTopRight", fill: "#34d399", fontSize: 9 }}
                  />
                  <ReferenceLine
                    yAxisId="left"
                    y={keyHighLowLevels.lo20}
                    stroke="#f87171"
                    strokeDasharray="3 3"
                    label={{ value: `20D L ${formatNumber(keyHighLowLevels.lo20, decimals)}`, position: "insideBottomRight", fill: "#f87171", fontSize: 9 }}
                  />
                  <ReferenceLine
                    yAxisId="left"
                    y={keyHighLowLevels.hi52w}
                    stroke="#d4b26a"
                    strokeDasharray="6 3"
                    label={{ value: `52W H ${formatNumber(keyHighLowLevels.hi52w, decimals)}`, position: "insideTopLeft", fill: "#d4b26a", fontSize: 9 }}
                  />
                  <ReferenceLine
                    yAxisId="left"
                    y={keyHighLowLevels.lo52w}
                    stroke="#a78bfa"
                    strokeDasharray="6 3"
                    label={{ value: `52W L ${formatNumber(keyHighLowLevels.lo52w, decimals)}`, position: "insideBottomLeft", fill: "#a78bfa", fontSize: 9 }}
                  />
                </>
              )}
              {showRefLevels &&
                !isRebasedActive &&
                referenceLevels.map((lvl) => (
                  <ReferenceLine
                    key={lvl.id}
                    yAxisId="left"
                    y={lvl.value}
                    stroke={lvl.color}
                    strokeDasharray={lvl.dashed === false ? undefined : "4 2"}
                    strokeWidth={1.5}
                    label={{
                      value: `${lvl.label} ${formatNumber(lvl.value, decimals)}`,
                      position: "insideTopRight",
                      fill: lvl.color,
                      fontSize: 10
                    }}
                  />
                ))}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="primary"
                name={isRebasedActive ? `${title} (Base 100)` : title}
                unit={isRebasedActive ? "" : unit}
                stroke="var(--accent-phi)"
                fill="var(--accent-phi-soft)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              {enableTechnicalLevels && showSma20 && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="sma20"
                  name="SMA 20"
                  stroke="#38bdf8"
                  strokeWidth={1.4}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
              {enableTechnicalLevels && showSma50 && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="sma50"
                  name="SMA 50"
                  stroke="#f59e0b"
                  strokeWidth={1.5}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
              {enableTechnicalLevels && showSma200 && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="sma200"
                  name="SMA 200"
                  stroke="#c084fc"
                  strokeWidth={1.6}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
              {activeOverlays.map((ov, idx) => (
                <Line
                  key={ov.id}
                  yAxisId={isRebasedActive ? "left" : "right"}
                  type="monotone"
                  dataKey={`overlay${idx}`}
                  name={isRebasedActive ? `${ov.label} (Base 100)` : ov.label}
                  unit={isRebasedActive ? "" : ov.unit}
                  stroke={getOverlayColor(ov, idx)}
                  strokeWidth={1.75}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
          </div>

          {activeOverlays.length > 0 && showCorrPane && (
            <div className="rounded-[5px] border border-border/80 bg-secondary/25 px-2.5 py-2">
              <div className="font-mono-num mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <span className="font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Korelasi Bergulir 60D" : "60D Rolling Correlation"}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  {activeOverlays.map((ov, idx) => {
                    const latestCorr = corrPaneData.latest[idx]
                    const color = getOverlayColor(ov, idx)
                    return (
                      <span key={ov.id} className="inline-flex items-center gap-1.5 text-foreground">
                        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                        <span className="max-w-[110px] truncate text-[var(--ink-secondary)]">
                          {ov.label}
                        </span>
                        <strong style={{ color }}>
                          {latestCorr !== null ? formatSigned(latestCorr, 2) : "—"}
                        </strong>
                      </span>
                    )
                  })}
                </div>
              </div>
              {corrPaneData.hasAny ? (
                <div className="h-24 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      syncId={chartSyncId}
                      data={corrPaneData.rows}
                      margin={{
                        top: 4,
                        right: activeOverlays.length > 0 && !isRebasedActive && !isMobile ? 14 : 8,
                        left: 0,
                        bottom: 0
                      }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="2 3" />
                      <XAxis dataKey="ts" hide />
                      <YAxis
                        domain={[-1, 1]}
                        ticks={[-1, 0, 1]}
                        tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                        width={isMobile ? 42 : 52}
                      />
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(v) =>
                              typeof v === "number" ? formatSigned(v, 2) : String(v)
                            }
                          />
                        }
                        cursor={RECHARTS_LINE_CURSOR}
                      />
                      <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                      <ReferenceLine y={0.5} stroke="var(--border-subtle)" strokeDasharray="2 4" />
                      <ReferenceLine y={-0.5} stroke="var(--border-subtle)" strokeDasharray="2 4" />
                      {activeOverlays.map((ov, idx) => (
                        <Line
                          key={ov.id}
                          type="monotone"
                          dataKey={`corr${idx}`}
                          name={`Corr 60D · ${ov.label}`}
                          stroke={getOverlayColor(ov, idx)}
                          strokeWidth={1.6}
                          dot={false}
                          connectNulls
                          isAnimationActive={false}
                        />
                      ))}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="font-mono-num py-3 text-center text-[10px] text-[var(--ink-muted)]">
                  {isId
                    ? "Butuh minimal 60 hari observasi yang tumpang tindih untuk korelasi 60D."
                    : "Requires at least 60 overlapping daily observations for 60D correlation."}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div
          style={{ height: Math.min(height, 180) }}
          className="flex items-center justify-center rounded-[4px] border border-dashed border-border bg-secondary/35 text-xs text-[var(--ink-muted)]"
        >
          {isId
            ? "Belum tersedia cukup titik observasi historis untuk menampilkan grafik."
            : "Insufficient historical observations to render chart."}
        </div>
      )}

      {latestBand && (
        <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
          <span>
            {isId ? "Rentang Kausal" : "Causal Band"} ({latestBand.label} · {latestBand.window}D):{" "}
            <strong className="text-foreground">
              {formatNumber(latestBand.lo, decimals)} – {formatNumber(latestBand.hi, decimals)}
              {!isRebasedActive && unit ? ` ${unit}` : ""}
            </strong>
          </span>
          <span>
            {chartData.length} {isId ? "observasi ditampilkan" : "observations shown"}
          </span>
        </div>
      )}

      {foundationCards.length > 0 && (
        <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
          {foundationCards.map((fc) => {
            const isOverlayActive = Boolean(fc.overlayId && activeOverlayIds.includes(fc.overlayId))
            const canToggle = Boolean(
              fc.overlayId && overlayOptions.some((o) => o.id === fc.overlayId)
            )
            return (
              <button
                key={fc.id}
                type="button"
                onClick={() => {
                  if (canToggle && fc.overlayId) toggleOverlayById(fc.overlayId)
                  else if (fc.seriesId) openSeriesProvenance(fc.seriesId)
                }}
                className={cn(
                  "cursor-pointer rounded-[5px] border p-2.5 text-left transition-colors",
                  isOverlayActive
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50"
                    : "border-border bg-secondary/40 hover:border-[var(--border-strong)]"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num truncate text-[10px] text-[var(--ink-muted)] uppercase">
                    {fc.label}
                  </span>
                  {canToggle && (
                    <span className="font-mono-num shrink-0 text-[9px] text-[var(--accent-phi)]">
                      {isOverlayActive ? "OVERLAY ON" : "+OVERLAY"}
                    </span>
                  )}
                </div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                  {fc.valueText}
                </div>
                <div className="font-mono-num mt-0.5 flex items-center justify-between gap-1 text-[10px]">
                  {fc.deltaText ? (
                    <span
                      style={{
                        color:
                          fc.deltaPositive === true
                            ? "var(--semantic-profit)"
                            : fc.deltaPositive === false
                              ? "var(--semantic-loss)"
                              : "var(--ink-secondary)"
                      }}
                    >
                      {fc.deltaText}
                    </span>
                  ) : (
                    <span className="text-[var(--ink-muted)]">—</span>
                  )}
                  {fc.ts && <span className="text-[var(--ink-muted)]">{fc.ts}</span>}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
