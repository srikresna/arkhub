import { useMemo, useState } from "react"
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  ReferenceLine
} from "recharts"
import {
  ArrowSquareOut,
  DownloadSimple,
  GitBranch,
  Plus,
  X
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatNumber, formatSigned } from "@/lib/format"
import { getDeltaToneColor } from "@/lib/seriesPolarity"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export type ChartRangeKey = "1M" | "3M" | "1Y" | "5Y" | "MAX"

const RANGE_DAYS: Readonly<Record<ChartRangeKey, number | null>> = {
  "1M": 32,
  "3M": 95,
  "1Y": 370,
  "5Y": 1830,
  MAX: null
}

const RANGE_KEYS: readonly ChartRangeKey[] = ["1M", "3M", "1Y", "5Y", "MAX"]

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
  readonly foundationCards?: readonly RawFoundationCardItem[]
  readonly referenceZero?: boolean
  readonly wikiHref?: string
  readonly height?: number
  readonly headerBadge?: { readonly label: string; readonly variant: "profit" | "loss" | "warn" | "phi" | "secondary" } | null
  readonly className?: string
}

const OVERLAY_PALETTE = ["#60a5fa", "#34d399", "#a78bfa", "#f59e0b"]

function percentile(sorted: readonly number[], p: number): number | null {
  if (sorted.length === 0) return null
  const idx = (sorted.length - 1) * p
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  if (lo === hi) return sorted[lo]
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}

function filterByRange(
  pts: readonly (readonly [string, number])[],
  range: ChartRangeKey
): readonly (readonly [string, number])[] {
  const days = RANGE_DAYS[range]
  if (!days || pts.length === 0) return pts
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

function exportPointsCsv(
  filename: string,
  rows: readonly Record<string, string | number | undefined>[]
) {
  if (rows.length === 0) return
  const keys = Array.from(
    rows.reduce((acc, r) => {
      for (const k of Object.keys(r)) acc.add(k)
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
  foundationCards = [],
  referenceZero = false,
  wikiHref,
  height = 290,
  headerBadge = null,
  className
}: RichMetricChartProps) {
  const { locale, openSeriesProvenance } = useTerminal()
  const isId = locale === "id"
  const [range, setRange] = useState<ChartRangeKey>(defaultRange)
  const [bandMode, setBandMode] = useState<"none" | "p20_p80" | "sigma1">(initialBandMode)
  const [activeOverlayId, setActiveOverlayId] = useState<string>("")
  const [rebased, setRebased] = useState(false)

  const cleanPoints = useMemo(
    () =>
      points
        .filter((p) => Number.isFinite(p[1]))
        .map(([ts, v]) => [ts.slice(0, 10), v] as const)
        .sort((a, b) => a[0].localeCompare(b[0])),
    [points]
  )

  const visiblePoints = useMemo(() => filterByRange(cleanPoints, range), [cleanPoints, range])

  const activeOverlay = useMemo(
    () => overlayOptions.find((o) => o.id === activeOverlayId) ?? null,
    [overlayOptions, activeOverlayId]
  )

  const latestPoint = cleanPoints.length > 0 ? cleanPoints[cleanPoints.length - 1] : null
  const delta5d = useMemo(() => findDelta(cleanPoints, 7), [cleanPoints])
  const delta20d = useMemo(() => findDelta(cleanPoints, 28), [cleanPoints])

  const bands = useMemo(() => {
    if (bandMode === "none" || visiblePoints.length < 10) return null
    const vals = visiblePoints.map((p) => p[1])
    if (bandMode === "p20_p80") {
      const sorted = [...vals].sort((a, b) => a - b)
      const lo = percentile(sorted, 0.2)
      const hi = percentile(sorted, 0.8)
      const mid = percentile(sorted, 0.5)
      if (lo === null || hi === null) return null
      return { lo, hi, mid, label: "P20–P80" }
    }
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length
    const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length
    const sd = Math.sqrt(variance)
    return { lo: mean - sd, hi: mean + sd, mid: mean, label: "±1σ" }
  }, [bandMode, visiblePoints])

  const chartData = useMemo(() => {
    const overlayMap = new Map<string, number>()
    if (activeOverlay) {
      for (const [ts, val] of activeOverlay.points) {
        if (Number.isFinite(val)) overlayMap.set(ts.slice(0, 10), val)
      }
    }

    const basePrimary = visiblePoints[0]?.[1]
    let baseOverlay: number | null = null
    if (activeOverlay) {
      for (const [ts] of visiblePoints) {
        const ov = overlayMap.get(ts)
        if (ov !== undefined && Math.abs(ov) > 1e-9) {
          baseOverlay = ov
          break
        }
      }
    }

    let lastOv: number | undefined
    return visiblePoints.map(([ts, val]) => {
      const rawOv = overlayMap.get(ts)
      if (rawOv !== undefined) lastOv = rawOv
      const primaryVal =
        rebased && activeOverlay && basePrimary && Math.abs(basePrimary) > 1e-9
          ? Number(((val / basePrimary) * 100).toFixed(2))
          : Number(val.toFixed(Math.max(decimals, 2)))
      const overlayVal =
        lastOv !== undefined
          ? rebased && baseOverlay
            ? Number(((lastOv / baseOverlay) * 100).toFixed(2))
            : Number(lastOv.toFixed(3))
          : undefined
      return {
        ts,
        primary: primaryVal,
        ...(overlayVal !== undefined ? { overlay: overlayVal } : {})
      }
    })
  }, [visiblePoints, activeOverlay, rebased, decimals])

  const toggleOverlayById = (ovId: string) => {
    setActiveOverlayId((prev) => (prev === ovId ? "" : ovId))
  }

  return (
    <div className={cn("space-y-3 rounded-[6px] border border-border bg-card p-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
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
          </div>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{subtitle}</p>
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
                "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px] font-medium transition-colors",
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
              "font-mono-num ml-1 h-7 cursor-pointer rounded-[4px] border px-2 text-[10px] transition-colors",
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
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {overlayOptions.length > 0 && (
            <div className="flex items-center gap-1">
              <Plus size={12} className="text-[var(--ink-muted)]" />
              <select
                value={activeOverlayId}
                onChange={(e) => setActiveOverlayId(e.target.value)}
                aria-label={isId ? "Bandingkan overlay" : "Compare overlay"}
                className="font-mono-num h-7 rounded-[4px] border border-border bg-secondary px-2 text-[11px] text-foreground"
              >
                <option value="">
                  {isId ? "+ Bandingkan Overlay" : "+ Compare Overlay"}
                </option>
                {overlayOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              {activeOverlay && (
                <>
                  <button
                    type="button"
                    onClick={() => setRebased((r) => !r)}
                    className={cn(
                      "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[10px]",
                      rebased
                        ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : "border-border bg-secondary text-[var(--ink-secondary)]"
                    )}
                  >
                    {rebased ? "Base 100" : "Dual Axis"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveOverlayId("")}
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary text-[var(--ink-muted)] hover:text-foreground"
                    aria-label="Clear overlay"
                  >
                    <X size={12} />
                  </button>
                </>
              )}
            </div>
          )}

          {chartData.length > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => exportPointsCsv(seriesId ?? title, chartData)}
              className="font-mono-num h-7 text-[10px]"
            >
              <DownloadSimple size={12} />
              CSV
            </Button>
          )}

          {wikiHref && (
            <Button variant="ghost" size="xs" asChild className="h-7 text-[11px] text-[var(--accent-phi)]">
              <a href={wikiHref} target="_blank" rel="noreferrer">
                <span>Wiki</span>
                <ArrowSquareOut size={11} />
              </a>
            </Button>
          )}
        </div>
      </div>

      {chartData.length > 1 ? (
        <div style={{ height }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: activeOverlay && !rebased ? 14 : 8, left: 0, bottom: 2 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <XAxis
                dataKey="ts"
                tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                minTickGap={28}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                width={52}
                domain={["auto", "auto"]}
              />
              {activeOverlay && !rebased && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: OVERLAY_PALETTE[0], fontSize: 10 }}
                  width={48}
                  domain={["auto", "auto"]}
                />
              )}
              <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
              {bands && !rebased && (
                <ReferenceArea
                  yAxisId="left"
                  y1={bands.lo}
                  y2={bands.hi}
                  fill="var(--accent-phi)"
                  fillOpacity={0.08}
                  strokeOpacity={0}
                />
              )}
              {referenceZero && !rebased && (
                <ReferenceLine yAxisId="left" y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
              )}
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="primary"
                name={rebased ? `${title} (Base 100)` : title}
                unit={rebased ? "" : unit}
                stroke="var(--accent-phi)"
                fill="var(--accent-phi-soft)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              {activeOverlay && (
                <Line
                  yAxisId={rebased ? "left" : "right"}
                  type="monotone"
                  dataKey="overlay"
                  name={rebased ? `${activeOverlay.label} (Base 100)` : activeOverlay.label}
                  unit={rebased ? "" : activeOverlay.unit}
                  stroke={activeOverlay.color ?? OVERLAY_PALETTE[0]}
                  strokeWidth={1.75}
                  dot={false}
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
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

      {bands && !rebased && (
        <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
          <span>
            {isId ? "Rentang Normal" : "Normal Band"} ({bands.label}):{" "}
            <strong className="text-foreground">
              {formatNumber(bands.lo, decimals)} – {formatNumber(bands.hi, decimals)}
              {unit ? ` ${unit}` : ""}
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
            const isOverlayActive = Boolean(fc.overlayId && activeOverlayId === fc.overlayId)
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
