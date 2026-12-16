import { useMemo, useState } from "react"
import { ArrowUpRight, CalendarBlank, Compass } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { WatchMacroResponse } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

export type RegimePhaseId = "EXPANSION" | "GOLDILOCKS" | "TIGHTENING" | "STRESS"

export interface RegimePhaseSegment {
  readonly id: string
  readonly phase: RegimePhaseId
  readonly startDate: string
  readonly endDate: string
  readonly pointCount: number
  readonly widthPct: number
  readonly avgScore: number
  readonly minScore: number
  readonly maxScore: number
  readonly endScore: number
}

export interface RegimeTimelineModel {
  readonly points: readonly (readonly [string, number])[]
  readonly segments: readonly RegimePhaseSegment[]
  readonly currentScore: number | null
  readonly currentDate: string | null
  readonly currentPhase: RegimePhaseId | null
  readonly dateSpan: readonly [string, string] | null
  readonly hasMoreThan5Y: boolean
  readonly source: "live_series" | "current_only" | "empty"
}

export function classifyRegimePhase(score: number): RegimePhaseId {
  if (score >= 0.75) return "EXPANSION"
  if (score >= 0) return "GOLDILOCKS"
  if (score >= -0.75) return "TIGHTENING"
  return "STRESS"
}

function phaseBadgeVariant(phase: RegimePhaseId): "profit" | "phi" | "warn" | "loss" {
  if (phase === "EXPANSION") return "profit"
  if (phase === "GOLDILOCKS") return "phi"
  if (phase === "TIGHTENING") return "warn"
  return "loss"
}

function phaseBarTone(phase: RegimePhaseId): string {
  if (phase === "EXPANSION") return "bg-[var(--semantic-profit)]/75 text-white"
  if (phase === "GOLDILOCKS") return "bg-[var(--accent-phi)]/70 text-white"
  if (phase === "TIGHTENING") return "bg-[var(--semantic-warn)]/75 text-[var(--ink-primary)]"
  return "bg-[var(--semantic-loss)]/75 text-white"
}

function phaseLabel(phase: RegimePhaseId, isId: boolean): string {
  if (phase === "EXPANSION") return isId ? "EXPANSION · Ekspansi" : "EXPANSION"
  if (phase === "GOLDILOCKS") return "GOLDILOCKS"
  if (phase === "TIGHTENING") return isId ? "TIGHTENING · Pengetatan" : "TIGHTENING"
  return isId ? "STRESS · Tekanan" : "STRESS"
}

function formatMonthTag(iso: string): string {
  return iso.length >= 7 ? iso.slice(0, 7) : iso
}

function extractRegimePoints(
  macroData: WatchMacroResponse | null | undefined
): readonly (readonly [string, number])[] {
  const bundle = macroData?.seriesBundles
  const candidates = [
    bundle?.["SIGNAL:REGIME_SCORE"]?.points,
    bundle?.["REGIME_SCORE"]?.points
  ]
  for (const raw of candidates) {
    if (!Array.isArray(raw) || raw.length === 0) continue
    const clean: (readonly [string, number])[] = []
    for (const entry of raw) {
      const ts = typeof entry?.[0] === "string" ? entry[0].trim() : ""
      const val = typeof entry?.[1] === "number" && Number.isFinite(entry[1]) ? entry[1] : null
      if (ts && val !== null) clean.push([ts, val])
    }
    if (clean.length > 0) {
      return clean.sort((a, b) => a[0].localeCompare(b[0]))
    }
  }
  return []
}

function bucketMonthlyPoints(
  points: readonly (readonly [string, number])[]
): readonly {
  readonly ym: string
  readonly startDate: string
  readonly endDate: string
  readonly count: number
  readonly avgScore: number
  readonly minScore: number
  readonly maxScore: number
  readonly endScore: number
  readonly phase: RegimePhaseId
}[] {
  const buckets = new Map<
    string,
    {
      startDate: string
      endDate: string
      count: number
      sum: number
      min: number
      max: number
      endScore: number
    }
  >()
  for (const [ts, val] of points) {
    const ym = formatMonthTag(ts)
    const cur = buckets.get(ym)
    if (!cur) {
      buckets.set(ym, {
        startDate: ts,
        endDate: ts,
        count: 1,
        sum: val,
        min: val,
        max: val,
        endScore: val
      })
    } else {
      cur.endDate = ts
      cur.count += 1
      cur.sum += val
      if (val < cur.min) cur.min = val
      if (val > cur.max) cur.max = val
      cur.endScore = val
    }
  }
  return Array.from(buckets.entries()).map(([ym, b]) => {
    const avgScore = b.sum / b.count
    return {
      ym,
      startDate: b.startDate,
      endDate: b.endDate,
      count: b.count,
      avgScore,
      minScore: b.min,
      maxScore: b.max,
      endScore: b.endScore,
      phase: classifyRegimePhase(avgScore)
    }
  })
}

export function buildRegimeTimelineModel(input: {
  readonly macroData?: WatchMacroResponse | null
  readonly activeRegimeScore?: number | null
  readonly windowMode?: "5Y" | "ALL"
}): RegimeTimelineModel {
  const allPoints = extractRegimePoints(input.macroData)
  const fallbackScore =
    typeof input.activeRegimeScore === "number" && Number.isFinite(input.activeRegimeScore)
      ? input.activeRegimeScore
      : null

  if (allPoints.length === 0) {
    return {
      points: [],
      segments: [],
      currentScore: fallbackScore,
      currentDate: null,
      currentPhase: fallbackScore !== null ? classifyRegimePhase(fallbackScore) : null,
      dateSpan: null,
      hasMoreThan5Y: false,
      source: fallbackScore !== null ? "current_only" : "empty"
    }
  }

  const latestTs = allPoints[allPoints.length - 1]![0]
  const earliestTs = allPoints[0]![0]
  const latestMs = Date.parse(latestTs)
  const earliestMs = Date.parse(earliestTs)
  const fiveYearMs = 5 * 365.25 * 24 * 60 * 60 * 1000
  const hasMoreThan5Y =
    Number.isFinite(latestMs) && Number.isFinite(earliestMs) && latestMs - earliestMs > fiveYearMs

  const cutoffMs = Number.isFinite(latestMs) ? latestMs - fiveYearMs : Number.NEGATIVE_INFINITY
  const visiblePoints =
    input.windowMode === "5Y" && hasMoreThan5Y
      ? allPoints.filter(([ts]) => {
          const parsed = Date.parse(ts)
          return !Number.isFinite(parsed) || parsed >= cutoffMs
        })
      : allPoints

  const effectivePoints = visiblePoints.length >= 2 ? visiblePoints : allPoints
  const monthly = bucketMonthlyPoints(effectivePoints)
  const grouped: {
    phase: RegimePhaseId
    startDate: string
    endDate: string
    pointCount: number
    sumScore: number
    minScore: number
    maxScore: number
    endScore: number
  }[] = []

  for (const m of monthly) {
    const prev = grouped[grouped.length - 1]
    if (prev && prev.phase === m.phase) {
      prev.endDate = m.endDate
      prev.pointCount += m.count
      prev.sumScore += m.avgScore * m.count
      if (m.minScore < prev.minScore) prev.minScore = m.minScore
      if (m.maxScore > prev.maxScore) prev.maxScore = m.maxScore
      prev.endScore = m.endScore
    } else {
      grouped.push({
        phase: m.phase,
        startDate: m.startDate,
        endDate: m.endDate,
        pointCount: m.count,
        sumScore: m.avgScore * m.count,
        minScore: m.minScore,
        maxScore: m.maxScore,
        endScore: m.endScore
      })
    }
  }

  const totalCount = grouped.reduce((acc, g) => acc + g.pointCount, 0) || 1
  const segments: RegimePhaseSegment[] = grouped.map((g, idx) => ({
    id: `${g.phase.toLowerCase()}_${g.startDate}_${idx}`,
    phase: g.phase,
    startDate: g.startDate,
    endDate: g.endDate,
    pointCount: g.pointCount,
    widthPct: Math.max(2, Number(((g.pointCount / totalCount) * 100).toFixed(2))),
    avgScore: Number((g.sumScore / Math.max(1, g.pointCount)).toFixed(2)),
    minScore: Number(g.minScore.toFixed(2)),
    maxScore: Number(g.maxScore.toFixed(2)),
    endScore: Number(g.endScore.toFixed(2))
  }))

  const lastPt = effectivePoints[effectivePoints.length - 1]!
  const currentScore = fallbackScore ?? lastPt[1]

  return {
    points: effectivePoints,
    segments,
    currentScore,
    currentDate: lastPt[0],
    currentPhase: classifyRegimePhase(currentScore),
    dateSpan: [effectivePoints[0]![0], lastPt[0]],
    hasMoreThan5Y,
    source: "live_series"
  }
}

function buildSparklineGeometry(points: readonly (readonly [string, number])[]) {
  if (points.length < 2) return null
  const stride = Math.max(1, Math.ceil(points.length / 180))
  const sampled: (readonly [string, number])[] = []
  for (let i = 0; i < points.length; i += stride) {
    sampled.push(points[i]!)
  }
  const last = points[points.length - 1]!
  if (sampled[sampled.length - 1] !== last) sampled.push(last)

  const width = 600
  const height = 64
  const padY = 8
  const vals = sampled.map((p) => p[1])
  const minVal = Math.min(-1.25, ...vals)
  const maxVal = Math.max(1.25, ...vals)
  const span = Math.max(0.5, maxVal - minVal)

  const toX = (idx: number) => (idx / Math.max(1, sampled.length - 1)) * width
  const toY = (v: number) => padY + ((maxVal - v) / span) * (height - padY * 2)

  const path = sampled
    .map((p, idx) => `${idx === 0 ? "M" : "L"}${toX(idx).toFixed(1)},${toY(p[1]).toFixed(1)}`)
    .join(" ")
  const zeroY = toY(0)
  const lastX = toX(sampled.length - 1)
  const lastY = toY(last[1])

  return { width, height, path, zeroY, lastX, lastY }
}

export function RegimeTimelineRibbonView({
  isId,
  activeQuadrant,
  activeRegimeScore,
  macroData,
  onNavigatePage
}: {
  readonly isId: boolean
  readonly activeQuadrant?: string | null
  readonly activeRegimeScore?: number | null
  readonly macroData?: WatchMacroResponse | null
  readonly onNavigatePage?: (page: PageId) => void
}) {
  const [windowMode, setWindowMode] = useState<"5Y" | "ALL">("5Y")
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const model = useMemo(
    () =>
      buildRegimeTimelineModel({
        macroData,
        activeRegimeScore,
        windowMode
      }),
    [macroData, activeRegimeScore, windowMode]
  )

  const spark = useMemo(() => buildSparklineGeometry(model.points), [model.points])
  const recentSegments = useMemo(() => model.segments.slice(-6), [model.segments])
  const selectedSegment =
    model.segments.find((s) => s.id === selectedId) ??
    model.segments[model.segments.length - 1] ??
    null

  const handleSelectEra = (segmentId: string) => {
    setSelectedId(segmentId)
    onNavigatePage?.("quant_analogues")
  }

  return (
    <Card className="space-y-3 overflow-x-clip p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <CalendarBlank size={16} className="shrink-0 text-[var(--accent-phi)]" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-foreground sm:text-sm">
              {isId ? "Pita Skor Rezim Empiris" : "Empirical Regime Score Ribbon"}
            </h3>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {model.dateSpan
                ? isId
                  ? `SIGNAL:REGIME_SCORE (${formatMonthTag(model.dateSpan[0])} – ${formatMonthTag(model.dateSpan[1])}) · Klik era historis untuk membuka Regime Analogues.`
                  : `SIGNAL:REGIME_SCORE (${formatMonthTag(model.dateSpan[0])} – ${formatMonthTag(model.dateSpan[1])}) · Click any historical era to inspect Regime Analogues.`
                : isId
                  ? "Riwayat empiris SIGNAL:REGIME_SCORE dengan fase EXPANSION / GOLDILOCKS / TIGHTENING / STRESS."
                  : "Live empirical SIGNAL:REGIME_SCORE phases across EXPANSION / GOLDILOCKS / TIGHTENING / STRESS."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {model.hasMoreThan5Y ? (
            <div className="inline-flex items-center rounded-[4px] border border-border bg-secondary/40 p-0.5">
              {(["5Y", "ALL"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWindowMode(mode)}
                  className={cn(
                    "font-mono-num cursor-pointer rounded-[3px] px-2 py-0.5 text-[10px] transition-colors",
                    windowMode === mode
                      ? "bg-card font-semibold text-foreground"
                      : "text-[var(--ink-muted)] hover:text-foreground"
                  )}
                >
                  {mode === "5Y" ? "5Y" : isId ? "SEMUA" : "FULL"}
                </button>
              ))}
            </div>
          ) : null}

          {model.currentScore !== null && model.currentPhase ? (
            <Badge variant={phaseBadgeVariant(model.currentPhase)} className="gap-1 font-mono-num">
              <Compass size={11} />
              <span>
                {isId ? "Live:" : "Live:"} {model.currentPhase} ({formatSigned(model.currentScore, 2)})
                {activeQuadrant ? ` · ${activeQuadrant}` : ""}
              </span>
            </Badge>
          ) : activeQuadrant ? (
            <Badge variant="phi" className="gap-1">
              <Compass size={11} />
              <span>
                {isId ? "Sekarang:" : "Now:"} {activeQuadrant}
              </span>
            </Badge>
          ) : null}
        </div>
      </div>

      {model.source === "live_series" && model.segments.length > 0 ? (
        <>
          <div className="space-y-2">
            <div
              className="flex h-7 w-full overflow-hidden rounded-[4px] border border-border bg-secondary/35"
              role="group"
              aria-label={isId ? "Segmen fase rezim historis" : "Historical regime phase segments"}
            >
              {model.segments.map((seg) => {
                const isSelected = selectedSegment?.id === seg.id
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => handleSelectEra(seg.id)}
                    style={{ width: `${seg.widthPct}%` }}
                    title={`${formatMonthTag(seg.startDate)} → ${formatMonthTag(seg.endDate)} · ${seg.phase} (${formatSigned(seg.avgScore, 2)})`}
                    className={cn(
                      "flex h-full min-w-[6px] cursor-pointer items-center justify-center truncate border-r border-background/40 px-1 font-mono-num text-[9px] font-semibold transition-opacity last:border-r-0 hover:opacity-100",
                      phaseBarTone(seg.phase),
                      isSelected ? "opacity-100 ring-1 ring-inset ring-foreground" : "opacity-85"
                    )}
                  >
                    {seg.widthPct >= 14 ? seg.phase : ""}
                  </button>
                )
              })}
            </div>

            {spark ? (
              <div className="rounded-[4px] border border-border/80 bg-secondary/25 px-2 py-1.5">
                <svg
                  viewBox={`0 0 ${spark.width} ${spark.height}`}
                  className="h-14 w-full overflow-visible"
                  role="img"
                  aria-label={isId ? "Kurva empiris skor rezim" : "Empirical regime score curve"}
                >
                  <line
                    x1={0}
                    y1={spark.zeroY}
                    x2={spark.width}
                    y2={spark.zeroY}
                    stroke="var(--border-strong)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <path
                    d={spark.path}
                    fill="none"
                    stroke="var(--accent-phi)"
                    strokeWidth="1.75"
                    vectorEffect="non-scaling-stroke"
                  />
                  <circle
                    cx={spark.lastX}
                    cy={spark.lastY}
                    r="3.5"
                    fill="var(--ink-primary)"
                    stroke="var(--accent-phi)"
                    strokeWidth="1.5"
                  />
                </svg>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 font-mono-num text-[10px] text-[var(--ink-muted)]">
                  <span>{model.dateSpan ? formatMonthTag(model.dateSpan[0]) : "—"}</span>
                  <span>
                    {isId ? "Titik live:" : "Live marker:"}{" "}
                    <strong className="text-foreground">
                      {model.currentScore !== null ? formatSigned(model.currentScore, 2) : "—"}
                    </strong>{" "}
                    ({model.currentDate ?? "—"})
                  </span>
                  <span>{model.dateSpan ? formatMonthTag(model.dateSpan[1]) : "—"}</span>
                </div>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
            {recentSegments.map((seg) => {
              const isSelected = selectedSegment?.id === seg.id
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => handleSelectEra(seg.id)}
                  className={cn(
                    "flex cursor-pointer flex-col items-start rounded-[5px] border p-2 text-left transition-colors",
                    isSelected
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50"
                      : "border-border bg-secondary/35 hover:border-[var(--border-strong)]"
                  )}
                >
                  <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)]">
                    {formatMonthTag(seg.startDate)} → {formatMonthTag(seg.endDate)}
                  </span>
                  <span className="font-mono-num mt-0.5 text-[11px] font-semibold text-foreground">
                    {isId ? "Rata2" : "Avg"} {formatSigned(seg.avgScore, 2)}
                  </span>
                  <div className="mt-1.5 flex w-full items-center justify-between gap-1">
                    <Badge variant={phaseBadgeVariant(seg.phase)} className="text-[9px]">
                      {seg.phase}
                    </Badge>
                    <ArrowUpRight size={11} className="shrink-0 text-[var(--ink-muted)]" />
                  </div>
                </button>
              )
            })}
          </div>

          {selectedSegment ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={phaseBadgeVariant(selectedSegment.phase)} className="text-[10px]">
                  {phaseLabel(selectedSegment.phase, isId)}
                </Badge>
                <span className="font-mono-num text-[11px] font-semibold text-foreground">
                  {selectedSegment.startDate} → {selectedSegment.endDate}
                </span>
                <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                  {isId ? "Rentang skor:" : "Score range:"} {formatSigned(selectedSegment.minScore, 2)} ..{" "}
                  {formatSigned(selectedSegment.maxScore, 2)} · n={selectedSegment.pointCount}
                </span>
              </div>
              {onNavigatePage ? (
                <button
                  type="button"
                  onClick={() => onNavigatePage("quant_analogues")}
                  className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--accent-phi)] hover:underline"
                >
                  <span>{isId ? "Buka Regime Analogues" : "Open Regime Analogues"}</span>
                  <ArrowUpRight size={12} />
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-dashed border-border bg-secondary/25 px-3 py-2.5 text-xs text-[var(--ink-secondary)]">
          <div className="space-y-0.5">
            <div className="font-mono-num font-semibold text-foreground">
              {model.currentScore !== null && model.currentPhase
                ? `${model.currentPhase} · ${formatSigned(model.currentScore, 2)}`
                : isId
                  ? "Riwayat SIGNAL:REGIME_SCORE belum tersedia"
                  : "SIGNAL:REGIME_SCORE history not loaded yet"}
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? "Menunggu seri empiris SIGNAL:REGIME_SCORE untuk menampilkan pita fase historis."
                : "Waiting for empirical SIGNAL:REGIME_SCORE observations to render historical phase segments."}
            </p>
          </div>
          {onNavigatePage ? (
            <button
              type="button"
              onClick={() => onNavigatePage("quant_analogues")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--accent-phi)] hover:underline"
            >
              <span>{isId ? "Buka Regime Analogues" : "Open Regime Analogues"}</span>
              <ArrowUpRight size={12} />
            </button>
          ) : null}
        </div>
      )}
    </Card>
  )
}

export function RegimeTimelineRibbon({
  activeQuadrant,
  activeRegimeScore,
  macroData,
  onNavigatePage
}: {
  readonly activeQuadrant?: string | null
  readonly activeRegimeScore?: number | null
  readonly macroData?: WatchMacroResponse | null
  readonly onNavigatePage?: (page: PageId) => void
}) {
  const { locale, setPage } = useTerminal()
  return (
    <RegimeTimelineRibbonView
      isId={locale === "id"}
      activeQuadrant={activeQuadrant}
      activeRegimeScore={activeRegimeScore}
      macroData={macroData}
      onNavigatePage={onNavigatePage ?? setPage}
    />
  )
}
