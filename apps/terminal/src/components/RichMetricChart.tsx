import { useEffect, useId, useMemo, useState } from "react"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { useTerminal } from "@/context/TerminalContext"
import { formatCompactTick, formatMetricValue, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"
import { getSeriesBeginnerGuide } from "@/components/funnel/seriesEducation"
import {
  OVERLAY_PALETTE_DARK,
  OVERLAY_PALETTE_LIGHT,
  buildChartData,
  cleanAndSortPoints,
  computeCausalBands,
  computeCorrPaneData,
  computeFrequencyAwareDeltas,
  computeKeyHighLow,
  computeSmaMaps,
  countLeadingBandWarmup,
  exportCsv,
  filterByRange,
  getOverlayLatestAsOf,
  haveMismatchedOverlayScales,
  type ChartBandMode,
  type ChartRangeKey,
  type ChartReferenceLevel,
  type InferredSeriesFreq,
  type MetricSeriesPoint,
  type OverlaySeriesOption,
  type RawFoundationCardItem
} from "./richChartMath"
import { RichChartHeader, RichChartToolbar } from "./RichChartToolbar"
import {
  RECHARTS_LINE_CURSOR,
  RichChartCorrPane,
  RichChartFoundationGrid,
  RichChartMobileOverlayLegend,
  RichChartTooltip,
  renderSigmaNormalCase
} from "./RichChartTooltip"

export type {
  ChartRangeKey,
  MetricSeriesPoint,
  OverlaySeriesOption,
  RawFoundationCardItem,
  ChartReferenceLevel
}

const OBS_UNIT_BY_FREQ: Readonly<Record<InferredSeriesFreq, { readonly id: string; readonly en: string }>> = {
  D: { id: "hari", en: "daily" },
  W: { id: "minggu", en: "weekly" },
  M: { id: "bulan", en: "monthly" },
  Q: { id: "kuartal", en: "quarterly" },
  A: { id: "tahun", en: "annual" }
}

interface RichMetricChartProps {
  readonly title: string
  readonly subtitle?: string
  readonly seriesId?: string
  readonly unit?: string
  readonly decimals?: number
  readonly points: readonly (readonly [string, number])[]
  readonly defaultRange?: ChartRangeKey
  readonly bandMode?: ChartBandMode
  readonly overlayOptions?: readonly OverlaySeriesOption[]
  readonly defaultOverlayIds?: readonly string[]
  readonly foundationCards?: readonly RawFoundationCardItem[]
  readonly referenceZero?: boolean
  readonly enableTechnicalLevels?: boolean
  readonly referenceLevels?: readonly ChartReferenceLevel[]
  readonly wikiHref?: string
  readonly height?: number
  readonly headerBadge?: {
    readonly label: string
    readonly variant: "profit" | "loss" | "warn" | "phi" | "secondary"
  } | null
  readonly className?: string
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
  const [bandMode, setBandMode] = useState<ChartBandMode>(initialBandMode)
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

  const cleanPoints = useMemo(() => cleanAndSortPoints(points), [points])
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
  const canRebase = basePrimary !== null && Math.abs(basePrimary) > 1e-9
  const isRebasedActive = Boolean(rebased && activeOverlays.length > 0 && canRebase)

  const latestPoint = cleanPoints.length > 0 ? cleanPoints[cleanPoints.length - 1] : null
  const freqDeltas = useMemo(() => computeFrequencyAwareDeltas(cleanPoints), [cleanPoints])
  const delta5d = freqDeltas.short
  const delta20d = freqDeltas.long
  const obsUnit = OBS_UNIT_BY_FREQ[freqDeltas.freq]

  const causalBandData = useMemo(
    () => computeCausalBands(cleanPoints, bandMode, isRebasedActive, basePrimary, decimals),
    [bandMode, cleanPoints, isRebasedActive, basePrimary, decimals]
  )

  const latestBand = useMemo(() => {
    if (bandMode === "none" || causalBandData.byTs.size === 0) return null
    for (let i = visiblePoints.length - 1; i >= 0; i -= 1) {
      const hit = causalBandData.byTs.get(visiblePoints[i][0])
      if (hit) {
        return {
          ...hit,
          label: causalBandData.label,
          windowLabel: causalBandData.windowLabel
        }
      }
    }
    return null
  }, [bandMode, causalBandData, visiblePoints])

  const warmupSkippedCount = useMemo(
    () => (bandMode === "none" ? 0 : countLeadingBandWarmup(visiblePoints, causalBandData.byTs)),
    [bandMode, visiblePoints, causalBandData.byTs]
  )

  const smaMaps = useMemo(
    () => computeSmaMaps(cleanPoints, enableTechnicalLevels),
    [enableTechnicalLevels, cleanPoints]
  )
  const keyHighLowLevels = useMemo(
    () => computeKeyHighLow(cleanPoints, enableTechnicalLevels),
    [enableTechnicalLevels, cleanPoints]
  )

  const chartData = useMemo(
    () =>
      buildChartData({
        visiblePoints, activeOverlays, isRebasedActive, basePrimary, decimals,
        enableTechnicalLevels, showSma20, showSma50, showSma200, smaMaps, bandMode,
        causalBandByTs: causalBandData.byTs
      }),
    [visiblePoints, activeOverlays, isRebasedActive, basePrimary, decimals, enableTechnicalLevels, showSma20, showSma50, showSma200, smaMaps, bandMode, causalBandData]
  )

  const corrPaneData = useMemo(
    () => computeCorrPaneData(cleanPoints, visiblePoints, activeOverlays, unit),
    [activeOverlays, cleanPoints, visiblePoints, unit]
  )
  const corrWindowLabel = corrPaneData.windowLabel

  const overlayAsOfInfo = useMemo(() => {
    const asOfById = new Map<string, string>()
    const latestByLabel = new Map<string, string>()
    const obsDateByTs = new Map<string, Record<string, string>>()
    for (const ov of activeOverlays) {
      const latestTs = getOverlayLatestAsOf(ov)
      if (latestTs) {
        asOfById.set(ov.id, latestTs)
        latestByLabel.set(ov.label, latestTs)
        latestByLabel.set(`${ov.label} (Base 100)`, latestTs)
      }
    }
    for (const row of chartData) {
      const ts = typeof row.ts === "string" ? row.ts : null
      if (!ts) continue
      const rowMap: Record<string, string> = {}
      activeOverlays.forEach((ov, idx) => {
        const obsTs = row[`overlay${idx}AsOf`]
        if (typeof obsTs === "string") {
          rowMap[ov.label] = obsTs
          rowMap[`${ov.label} (Base 100)`] = obsTs
        }
      })
      if (Object.keys(rowMap).length > 0) obsDateByTs.set(ts, rowMap)
    }
    return { asOfById, latestByLabel, obsDateByTs }
  }, [activeOverlays, chartData])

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
  const primaryOverlay = activeOverlays[0] ?? null
  const formatPrimaryAxisTick = (v: number) =>
    isRebasedActive ? String(Math.round(v)) : formatCompactTick(v, unit, seriesId)
  const formatOverlayAxisTick = (v: number) =>
    formatCompactTick(v, primaryOverlay?.unit, primaryOverlay?.id)
  const formatTooltipValue = (value: number | string, name: string) => {
    if (typeof value !== "number" || !Number.isFinite(value)) return String(value)
    if (isRebasedActive) return formatNumber(value, 2)
    const matchedOverlay = activeOverlays.find((ov) => ov.label === name)
    if (matchedOverlay) {
      return formatMetricValue(value, { unit: matchedOverlay.unit, decimals: 2, seriesId: matchedOverlay.id })
    }
    return formatMetricValue(value, { unit, decimals, seriesId })
  }
  const hi20Color = theme === "light" ? "#146c43" : "#34d399"
  const lo20Color = theme === "light" ? "#b42318" : "#f87171"
  const hi52Color = theme === "light" ? "#785616" : "#d4b26a"
  const lo52Color = theme === "light" ? "#6d28d9" : "#a78bfa"
  const sma20Color = theme === "light" ? "#0284c7" : "#38bdf8"
  const sma50Color = theme === "light" ? "#b45309" : "#f59e0b"
  const sma200Color = theme === "light" ? "#7e22ce" : "#c084fc"

  return (
    <div className={cn("space-y-3 rounded-[6px] border border-border bg-card p-4", className)}>
      <RichChartHeader
        title={title}
        subtitle={subtitle}
        seriesId={seriesId}
        unit={unit}
        decimals={decimals}
        isId={isId}
        uiMode={uiMode}
        headerBadge={headerBadge}
        seriesGuide={seriesGuide}
        latestPoint={latestPoint}
        delta5d={delta5d}
        delta20d={delta20d}
        deltaShortLabel={delta5d?.label}
        deltaLongLabel={delta20d?.label}
        onOpenSeriesProvenance={openSeriesProvenance}
      />

      <RichChartToolbar
        isId={isId}
        range={range}
        onRangeChange={setRange}
        bandMode={bandMode}
        onCycleBandMode={() =>
          setBandMode((prev) =>
            prev === "p20_p80" ? "sigma1" : prev === "sigma1" ? "none" : "p20_p80"
          )
        }
        enableTechnicalLevels={enableTechnicalLevels}
        showSma20={showSma20}
        onToggleSma20={() => setShowSma20((v) => !v)}
        showSma50={showSma50}
        onToggleSma50={() => setShowSma50((v) => !v)}
        showSma200={showSma200}
        onToggleSma200={() => setShowSma200((v) => !v)}
        showKeyHighLow={showKeyHighLow}
        onToggleKeyHighLow={() => setShowKeyHighLow((v) => !v)}
        referenceLevelsCount={referenceLevels.length}
        showRefLevels={showRefLevels}
        onToggleRefLevels={() => setShowRefLevels((v) => !v)}
        overlayOptions={overlayOptions}
        activeOverlays={activeOverlays}
        availableOverlayOptions={availableOverlayOptions}
        overlayAsOfById={overlayAsOfInfo.asOfById}
        corrWindowLabel={corrWindowLabel}
        getOverlayColor={getOverlayColor}
        onAddOverlay={addOverlayById}
        onRemoveOverlay={removeOverlayById}
        showCorrPane={showCorrPane}
        onToggleCorrPane={() => setShowCorrPane((c) => !c)}
        canRebase={canRebase}
        onToggleRebased={() => {
          if (!canRebase) return
          setRebased((r) => !r)
          setAutoRebasedNotice(false)
        }}
        autoRebasedNotice={autoRebasedNotice}
        isRebasedActive={isRebasedActive}
        hasChartData={chartData.length > 0}
        onExportCsv={() => exportCsv(seriesId ?? title, chartData)}
        wikiHref={wikiHref}
      />

      {isMobile && activeOverlays.length > 0 && (
        <RichChartMobileOverlayLegend
          isId={isId}
          activeOverlays={activeOverlays}
          overlayAsOfById={overlayAsOfInfo.asOfById}
          latestRow={latestRow}
          isRebasedActive={isRebasedActive}
          getOverlayColor={getOverlayColor}
        />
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
                <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={28} />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  tickFormatter={formatPrimaryAxisTick}
                  width={isMobile ? 54 : 64}
                  padding={{ top: 10, bottom: 14 }}
                  domain={["auto", "auto"]}
                />
                {activeOverlays.length > 0 && !isRebasedActive && (
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    hide={isMobile}
                    tick={{ fill: getOverlayColor(activeOverlays[0], 0), fontSize: 10 }}
                    tickFormatter={formatOverlayAxisTick}
                    width={isMobile ? 0 : 60}
                    padding={{ top: 10, bottom: 14 }}
                    domain={["auto", "auto"]}
                  />
                )}
                <Tooltip
                  content={
                    <RichChartTooltip
                      valueFormatter={formatTooltipValue}
                      isId={isId}
                      overlayObsDateByTs={overlayAsOfInfo.obsDateByTs}
                      overlayLatestAsOfByLabel={overlayAsOfInfo.latestByLabel}
                    />
                  }
                  cursor={RECHARTS_LINE_CURSOR}
                />
                {bandMode !== "none" && latestBand && (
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
                )}
                {bandMode !== "none" && latestBand && (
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
                )}
                {bandMode !== "none" && latestBand && (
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
                )}
                {referenceZero && !isRebasedActive && (
                  <ReferenceLine yAxisId="left" y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
                )}
                {enableTechnicalLevels && showKeyHighLow && keyHighLowLevels && !isRebasedActive && (
                  <ReferenceLine
                    yAxisId="left"
                    y={keyHighLowLevels.hi20}
                    stroke={hi20Color}
                    strokeDasharray="3 3"
                    label={{ value: `20D H ${formatMetricValue(keyHighLowLevels.hi20, { unit, decimals, seriesId })}`, position: "insideTopRight", fill: hi20Color, fontSize: 9 }}
                  />
                )}
                {enableTechnicalLevels && showKeyHighLow && keyHighLowLevels && !isRebasedActive && (
                  <ReferenceLine
                    yAxisId="left"
                    y={keyHighLowLevels.lo20}
                    stroke={lo20Color}
                    strokeDasharray="3 3"
                    label={{ value: `20D L ${formatMetricValue(keyHighLowLevels.lo20, { unit, decimals, seriesId })}`, position: "insideBottomRight", fill: lo20Color, fontSize: 9 }}
                  />
                )}
                {enableTechnicalLevels && showKeyHighLow && keyHighLowLevels && !isRebasedActive && (
                  <ReferenceLine
                    yAxisId="left"
                    y={keyHighLowLevels.hi52w}
                    stroke={hi52Color}
                    strokeDasharray="6 3"
                    label={{ value: `52W H ${formatMetricValue(keyHighLowLevels.hi52w, { unit, decimals, seriesId })}`, position: "insideTopLeft", fill: hi52Color, fontSize: 9 }}
                  />
                )}
                {enableTechnicalLevels && showKeyHighLow && keyHighLowLevels && !isRebasedActive && (
                  <ReferenceLine
                    yAxisId="left"
                    y={keyHighLowLevels.lo52w}
                    stroke={lo52Color}
                    strokeDasharray="6 3"
                    label={{ value: `52W L ${formatMetricValue(keyHighLowLevels.lo52w, { unit, decimals, seriesId })}`, position: "insideBottomLeft", fill: lo52Color, fontSize: 9 }}
                  />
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
                        value: `${lvl.label} ${formatMetricValue(lvl.value, { unit, decimals, seriesId })}`,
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
                  stroke="var(--accent-phi)"
                  fill="var(--accent-phi-soft)"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                {enableTechnicalLevels && showSma20 && (
                  <Line yAxisId="left" type="monotone" dataKey="sma20" name="SMA 20" stroke={sma20Color} strokeWidth={1.4} dot={false} connectNulls isAnimationActive={false} />
                )}
                {enableTechnicalLevels && showSma50 && (
                  <Line yAxisId="left" type="monotone" dataKey="sma50" name="SMA 50" stroke={sma50Color} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
                )}
                {enableTechnicalLevels && showSma200 && (
                  <Line yAxisId="left" type="monotone" dataKey="sma200" name="SMA 200" stroke={sma200Color} strokeWidth={1.6} dot={false} connectNulls isAnimationActive={false} />
                )}
                {activeOverlays.map((ov, idx) => (
                  <Line
                    key={ov.id}
                    yAxisId={isRebasedActive ? "left" : "right"}
                    type="monotone"
                    dataKey={`overlay${idx}`}
                    name={isRebasedActive ? `${ov.label} (Base 100)` : ov.label}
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
            <RichChartCorrPane
              chartSyncId={chartSyncId}
              isId={isId}
              isMobile={isMobile}
              isRebasedActive={isRebasedActive}
              activeOverlays={activeOverlays}
              corrWindowLabel={corrWindowLabel}
              corrWindowCount={corrPaneData.window}
              corrObsUnitId={obsUnit.id}
              corrObsUnitEn={obsUnit.en}
              corrPaneData={corrPaneData}
              getOverlayColor={getOverlayColor}
            />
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
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>
              {isId ? "Rentang Kausal" : "Causal Band"} ({renderSigmaNormalCase(latestBand.label)} · {latestBand.windowLabel}):{" "}
              <strong className="text-foreground">
                {isRebasedActive
                  ? `${formatNumber(latestBand.lo, decimals)} – ${formatNumber(latestBand.hi, decimals)}`
                  : `${formatMetricValue(latestBand.lo, { unit, decimals, seriesId })} – ${formatMetricValue(latestBand.hi, { unit, decimals, seriesId })}`}
              </strong>
            </span>
            {warmupSkippedCount > 0 && (
              <span className="text-[var(--ink-muted)]/85">
                ·{" "}
                {isId
                  ? `warmup kausal ${warmupSkippedCount} obs awal`
                  : `${warmupSkippedCount} initial causal warmup obs`}
              </span>
            )}
          </span>
          <span>
            {chartData.length} {isId ? "observasi ditampilkan" : "observations shown"}
          </span>
        </div>
      )}

      {foundationCards.length > 0 && (
        <RichChartFoundationGrid
          foundationCards={foundationCards}
          activeOverlayIds={activeOverlayIds}
          overlayOptions={overlayOptions}
          onToggleOverlay={toggleOverlayById}
          onOpenSeriesProvenance={openSeriesProvenance}
        />
      )}
    </div>
  )
}
