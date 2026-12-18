import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type LineData,
  type SeriesMarker,
  type Time,
  type UTCTimestamp
} from "lightweight-charts"
import {
  getDictionary,
  type Locale,
  type QuestAction,
  type QuestBlindPayload,
  type QuestCandle,
  type QuestOrderType,
  type QuestOutcome,
  type ThemeMode
} from "@phark/shared"
import {
  ChartBar,
  CheckCircle,
  Crosshair,
  Minus,
  Plus,
  TrendUp
} from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import type { QuestTfKey } from "./questFlowState"

export type InteractiveLevelTarget = "entry" | "sl" | "tp"

export interface BlindMtfChartProps {
  blind: QuestBlindPayload
  theme?: ThemeMode
  locale?: Locale
  activeTf: QuestTfKey
  viewedTfs: readonly QuestTfKey[]
  onSelectTf: (tf: QuestTfKey) => void
  action?: QuestAction
  orderType?: QuestOrderType
  entryPrice?: number | null
  slPrice?: number | null
  tpPrice?: number | null
  plannedRr?: number | null
  interactiveLevels?: boolean
  onPriceChange?: (target: InteractiveLevelTarget, price: number) => void
  replayBars?: readonly QuestCandle[]
  replayIndex?: number
  fillBarTs?: number | null
  exitBarTs?: number | null
  fillPriceRebased?: number | null
  exitPriceRebased?: number | null
  maeR?: number | null
  outcome?: QuestOutcome | null
  compact?: boolean
  className?: string
}

interface BandRect {
  top: number
  height: number
}

interface OverlayBands {
  profit: BandRect | null
  risk: BandRect | null
  chartHeight: number
}

function roundPrice(value: number): number {
  return Number(value.toFixed(4))
}

function computeEmaSeries(
  bars: readonly QuestCandle[],
  times: readonly UTCTimestamp[],
  period: number
): LineData<Time>[] {
  if (bars.length < period) return []
  const k = 2 / (period + 1)
  let sum = 0
  for (let i = 0; i < period; i++) {
    sum += bars[i]!.c
  }
  let ema = sum / period
  const result: LineData<Time>[] = [
    {
      time: times[period - 1]!,
      value: roundPrice(ema)
    }
  ]
  for (let i = period; i < bars.length; i++) {
    ema = bars[i]!.c * k + ema * (1 - k)
    result.push({
      time: times[i]!,
      value: roundPrice(ema)
    })
  }
  return result
}

function resolveNearestBarIndex(bars: readonly QuestCandle[], targetTs: number): number {
  if (bars.length === 0) return -1
  let best = -1
  for (let i = 0; i < bars.length; i++) {
    if (bars[i]!.t <= targetTs) {
      best = i
    } else {
      break
    }
  }
  return best === -1 ? 0 : best
}

function getChartPalette(theme: ThemeMode) {
  if (theme === "dark") {
    return {
      bg: "#0D0D10",
      text: "#9898A2",
      grid: "rgba(255, 255, 255, 0.05)",
      border: "#27272C",
      crosshair: "rgba(200, 162, 74, 0.5)",
      labelBg: "#1C1C20",
      up: "#34D399",
      down: "#F87171",
      volUp: "rgba(52, 211, 153, 0.24)",
      volDown: "rgba(248, 113, 113, 0.24)",
      ema20: "#D4B26A",
      ema50: "#7E8394",
      entry: "#C8A24A",
      sl: "#F87171",
      tp: "#34D399",
      profitBand: "rgba(52, 211, 153, 0.11)",
      riskBand: "rgba(248, 113, 113, 0.11)"
    }
  }
  return {
    bg: "#FFFFFF",
    text: "#595960",
    grid: "rgba(11, 11, 12, 0.05)",
    border: "#DFDDD7",
    crosshair: "rgba(120, 86, 22, 0.45)",
    labelBg: "#EFECE6",
    up: "#146C43",
    down: "#B42318",
    volUp: "rgba(20, 108, 67, 0.2)",
    volDown: "rgba(180, 35, 24, 0.2)",
    ema20: "#9A7426",
    ema50: "#6B6B73",
    entry: "#9A7426",
    sl: "#B42318",
    tp: "#146C43",
    profitBand: "rgba(20, 108, 67, 0.09)",
    riskBand: "rgba(180, 35, 24, 0.09)"
  }
}

export function BlindMtfChart({
  blind,
  theme = "dark",
  locale = "id",
  activeTf,
  viewedTfs,
  onSelectTf,
  action = "no_trade",
  orderType = "market",
  entryPrice = null,
  slPrice = null,
  tpPrice = null,
  plannedRr = null,
  interactiveLevels = true,
  onPriceChange,
  replayBars = [],
  replayIndex = 0,
  fillBarTs = null,
  exitBarTs = null,
  fillPriceRebased = null,
  exitPriceRebased = null,
  maeR = null,
  outcome = null,
  compact = false,
  className
}: BlindMtfChartProps) {
  const dict = getDictionary(locale).quest
  const [showVolume, setShowVolume] = useState(true)
  const [showEma, setShowEma] = useState(false)
  const [activeTarget, setActiveTarget] = useState<InteractiveLevelTarget>("sl")
  const [bands, setBands] = useState<OverlayBands>({ profit: null, risk: null, chartHeight: 0 })

  const containerRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick", Time> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram", Time> | null>(null)
  const ema20SeriesRef = useRef<ISeriesApi<"Line", Time> | null>(null)
  const ema50SeriesRef = useRef<ISeriesApi<"Line", Time> | null>(null)
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null)
  const priceLinesRef = useRef<IPriceLine[]>([])
  const labelMapRef = useRef<Map<number, string>>(new Map())
  const dragTargetRef = useRef<InteractiveLevelTarget | null>(null)
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null)
  const pointerMovedRef = useRef<boolean>(false)
  const didDragLineRef = useRef<boolean>(false)
  const syncOverlayBandsRef = useRef<() => void>(() => {})
  const prevSeriesKeyRef = useRef<string>("")

  const palette = useMemo(() => getChartPalette(theme), [theme])
  const isReplayPhase = replayBars.length > 0 && replayIndex > 0
  const cutoffClose = blind.ltfBars[blind.ltfBars.length - 1]?.c ?? 100
  const effectiveEntry =
    action === "no_trade"
      ? null
      : orderType === "limit" && entryPrice !== null
        ? entryPrice
        : cutoffClose

  const canEditLevels =
    interactiveLevels &&
    !isReplayPhase &&
    activeTf === "ltf" &&
    (action === "long" || action === "short") &&
    Boolean(onPriceChange)

  useEffect(() => {
    if (orderType === "market" && activeTarget === "entry") {
      setActiveTarget("sl")
    }
  }, [orderType, activeTarget])

  const { visibleBars, baseCount, syntheticTimes, labelMap } = useMemo(() => {
    const base =
      activeTf === "htf"
        ? blind.htfBars
        : activeTf === "mtf"
          ? blind.mtfBars
          : blind.ltfBars

    const clampedReplay =
      activeTf === "ltf" && replayBars.length > 0
        ? replayBars.slice(0, Math.max(0, Math.min(replayIndex, replayBars.length)))
        : []

    const combined = clampedReplay.length > 0 ? [...base, ...clampedReplay] : base
    const times: UTCTimestamp[] = []
    const labels = new Map<number, string>()
    const cutoffIdx = Math.max(0, base.length - 1)

    for (let i = 0; i < combined.length; i++) {
      const syntheticTime = (i + 1) as UTCTimestamp
      times.push(syntheticTime)
      const rel = i - cutoffIdx
      if (rel === 0) {
        labels.set(syntheticTime, "0")
      } else if (rel < 0) {
        labels.set(syntheticTime, `${rel}`)
      } else {
        labels.set(syntheticTime, `+${rel}`)
      }
    }

    return {
      visibleBars: combined,
      baseCount: base.length,
      syntheticTimes: times,
      labelMap: labels
    }
  }, [activeTf, blind.htfBars, blind.mtfBars, blind.ltfBars, replayBars, replayIndex])

  useEffect(() => {
    labelMapRef.current = labelMap
  }, [labelMap])

  const syncOverlayBands = useCallback(() => {
    const series = candleSeriesRef.current
    const el = containerRef.current
    if (!series || !el || activeTf !== "ltf" || action === "no_trade" || effectiveEntry === null) {
      setBands({ profit: null, risk: null, chartHeight: el?.clientHeight ?? 0 })
      return
    }
    const chartHeight = el.clientHeight
    const entryY = series.priceToCoordinate(effectiveEntry)
    const slY = slPrice !== null ? series.priceToCoordinate(slPrice) : null
    const tpY = tpPrice !== null ? series.priceToCoordinate(tpPrice) : null

    const clampRect = (y1: number | null, y2: number | null): BandRect | null => {
      if (y1 === null || y2 === null) return null
      const top = Math.max(0, Math.min(chartHeight, Math.min(y1, y2)))
      const bottom = Math.max(0, Math.min(chartHeight, Math.max(y1, y2)))
      const height = Math.max(0, bottom - top)
      if (height < 1) return null
      return { top, height }
    }

    setBands({
      profit: clampRect(entryY, tpY),
      risk: clampRect(entryY, slY),
      chartHeight
    })
  }, [activeTf, action, effectiveEntry, slPrice, tpPrice])

  useEffect(() => {
    syncOverlayBandsRef.current = syncOverlayBands
  }, [syncOverlayBands])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const initialHeight = compact ? 320 : 410
    const chart = createChart(container, {
      width: container.clientWidth || 640,
      height: initialHeight,
      layout: {
        background: { type: ColorType.Solid, color: palette.bg },
        textColor: palette.text,
        fontFamily: '"Geist Mono", ui-monospace, monospace',
        fontSize: 11,
        attributionLogo: false
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid }
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: palette.crosshair,
          labelBackgroundColor: palette.labelBg
        },
        horzLine: {
          color: palette.crosshair,
          labelBackgroundColor: palette.labelBg
        }
      },
      rightPriceScale: {
        borderColor: palette.border,
        scaleMargins: { top: 0.1, bottom: 0.2 }
      },
      timeScale: {
        borderColor: palette.border,
        timeVisible: false,
        secondsVisible: false,
        rightOffset: 8,
        barSpacing: 8,
        tickMarkFormatter: (time: Time) => {
          const num = typeof time === "number" ? time : Number(time)
          const rel = labelMapRef.current.get(num)
          if (!rel) return ""
          return rel === "0" ? "CUTOFF" : `B${rel}`
        }
      },
      localization: {
        timeFormatter: (time: Time) => {
          const num = typeof time === "number" ? time : Number(time)
          const rel = labelMapRef.current.get(num)
          if (!rel) return "Bar"
          return rel === "0" ? "Bar 0 (Cutoff)" : `Bar ${rel}`
        }
      }
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: palette.up,
      downColor: palette.down,
      borderVisible: false,
      wickUpColor: palette.up,
      wickDownColor: palette.down,
      priceFormat: {
        type: "price",
        precision: 2,
        minMove: 0.01
      }
    })

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
      lastValueVisible: false,
      priceLineVisible: false
    })
    chart.priceScale("volume").applyOptions({
      scaleMargins: { top: 0.84, bottom: 0 }
    })

    const ema20Series = chart.addSeries(LineSeries, {
      color: palette.ema20,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false
    })

    const ema50Series = chart.addSeries(LineSeries, {
      color: palette.ema50,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false
    })

    const markersPlugin = createSeriesMarkers(candleSeries, [])

    chartRef.current = chart
    candleSeriesRef.current = candleSeries
    volumeSeriesRef.current = volumeSeries
    ema20SeriesRef.current = ema20Series
    ema50SeriesRef.current = ema50Series
    markersPluginRef.current = markersPlugin

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (!rect || rect.width <= 0) return
      chart.applyOptions({
        width: Math.floor(rect.width),
        height: compact ? 320 : Math.max(360, Math.min(460, Math.floor(rect.width * 0.56)))
      })
      syncOverlayBandsRef.current()
    })
    resizeObserver.observe(container)

    const onRangeChange = () => {
      syncOverlayBandsRef.current()
    }
    chart.timeScale().subscribeVisibleLogicalRangeChange(onRangeChange)

    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRangeChange)
      resizeObserver.disconnect()
      markersPlugin.detach()
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
      ema20SeriesRef.current = null
      ema50SeriesRef.current = null
      markersPluginRef.current = null
      priceLinesRef.current = []
      prevSeriesKeyRef.current = ""
    }
  }, [compact])

  useEffect(() => {
    const chart = chartRef.current
    const candleSeries = candleSeriesRef.current
    const ema20Series = ema20SeriesRef.current
    const ema50Series = ema50SeriesRef.current
    if (!chart || !candleSeries || !ema20Series || !ema50Series) return

    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: palette.bg },
        textColor: palette.text
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid }
      },
      crosshair: {
        vertLine: { color: palette.crosshair, labelBackgroundColor: palette.labelBg },
        horzLine: { color: palette.crosshair, labelBackgroundColor: palette.labelBg }
      },
      rightPriceScale: { borderColor: palette.border },
      timeScale: { borderColor: palette.border }
    })
    candleSeries.applyOptions({
      upColor: palette.up,
      downColor: palette.down,
      wickUpColor: palette.up,
      wickDownColor: palette.down
    })
    ema20Series.applyOptions({ color: palette.ema20 })
    ema50Series.applyOptions({ color: palette.ema50 })
  }, [palette])

  useEffect(() => {
    const chart = chartRef.current
    const candleSeries = candleSeriesRef.current
    const volumeSeries = volumeSeriesRef.current
    const ema20Series = ema20SeriesRef.current
    const ema50Series = ema50SeriesRef.current
    const markersPlugin = markersPluginRef.current
    if (!chart || !candleSeries || !volumeSeries || !ema20Series || !ema50Series || !markersPlugin) {
      return
    }

    const candleData: CandlestickData<Time>[] = visibleBars.map((bar, idx) => ({
      time: syntheticTimes[idx]!,
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c
    }))
    candleSeries.setData(candleData)

    const volumeData: HistogramData<Time>[] = showVolume
      ? visibleBars.map((bar, idx) => ({
          time: syntheticTimes[idx]!,
          value: bar.v,
          color: bar.c >= bar.o ? palette.volUp : palette.volDown
        }))
      : []
    volumeSeries.setData(volumeData)

    ema20Series.setData(showEma ? computeEmaSeries(visibleBars, syntheticTimes, 20) : [])
    ema50Series.setData(showEma ? computeEmaSeries(visibleBars, syntheticTimes, 50) : [])

    const markers: SeriesMarker<Time>[] = []
    if (baseCount > 0 && activeTf === "ltf") {
      markers.push({
        time: syntheticTimes[baseCount - 1]!,
        position: "aboveBar",
        shape: "circle",
        color: palette.entry,
        text: dict.cutoffLabel
      })
    }

    if (activeTf === "ltf" && replayIndex > 0 && visibleBars.length > baseCount) {
      const revealedFuture = visibleBars.slice(baseCount)
      if (fillBarTs !== null) {
        const fillIdx = resolveNearestBarIndex(replayBars, fillBarTs)
        if (fillIdx >= 0 && fillIdx < revealedFuture.length) {
          const absIdx = baseCount + fillIdx
          if (absIdx < syntheticTimes.length) {
            markers.push({
              time: syntheticTimes[absIdx]!,
              position: action === "short" ? "aboveBar" : "belowBar",
              shape: action === "short" ? "arrowDown" : "arrowUp",
              color: palette.entry,
              text:
                fillPriceRebased !== null
                  ? `${dict.replayFillLabel} ${fillPriceRebased.toFixed(2)}`
                  : dict.replayFillLabel
            })
          }
        }
      }

      if (exitBarTs !== null) {
        const exitIdx = resolveNearestBarIndex(replayBars, exitBarTs)
        if (exitIdx >= 0 && exitIdx < revealedFuture.length) {
          const absIdx = baseCount + exitIdx
          if (absIdx >= baseCount && absIdx < syntheticTimes.length) {
            const isWin = outcome === "tp"
            const isLoss = outcome === "sl"
            markers.push({
              time: syntheticTimes[absIdx]!,
              position: isWin ? "aboveBar" : "belowBar",
              shape: "square",
              color: isWin ? palette.tp : isLoss ? palette.sl : palette.entry,
              text:
                exitPriceRebased !== null
                  ? `${dict.replayExitLabel} ${exitPriceRebased.toFixed(2)}`
                  : dict.replayExitLabel
            })
          }
        }
      }
    }

    markers.sort((a, b) => Number(a.time) - Number(b.time))
    markersPlugin.setMarkers(markers)

    const seriesKey = `${blind.cutoffSyntheticTs}:${activeTf}`
    if (prevSeriesKeyRef.current !== seriesKey) {
      prevSeriesKeyRef.current = seriesKey
      chart.timeScale().fitContent()
    } else if (activeTf === "ltf" && replayIndex > 0) {
      chart.timeScale().scrollToRealTime()
    }

    syncOverlayBands()
  }, [
    visibleBars,
    syntheticTimes,
    baseCount,
    showVolume,
    showEma,
    palette,
    activeTf,
    replayIndex,
    replayBars,
    fillBarTs,
    exitBarTs,
    fillPriceRebased,
    exitPriceRebased,
    action,
    outcome,
    blind.cutoffSyntheticTs,
    dict.cutoffLabel,
    dict.replayFillLabel,
    dict.replayExitLabel,
    syncOverlayBands
  ])

  useEffect(() => {
    const candleSeries = candleSeriesRef.current
    if (!candleSeries) return

    for (const line of priceLinesRef.current) {
      candleSeries.removePriceLine(line)
    }
    priceLinesRef.current = []

    if (activeTf === "ltf" && action !== "no_trade") {
      if (effectiveEntry !== null && Number.isFinite(effectiveEntry)) {
        priceLinesRef.current.push(
          candleSeries.createPriceLine({
            price: effectiveEntry,
            color: palette.entry,
            lineWidth: 2,
            lineStyle: orderType === "limit" ? LineStyle.Solid : LineStyle.Dotted,
            axisLabelVisible: true,
            title: orderType === "limit" ? `${dict.entryPrice} (LMT)` : `${dict.entryPrice} (MKT)`
          })
        )
      }

      if (slPrice !== null && Number.isFinite(slPrice)) {
        priceLinesRef.current.push(
          candleSeries.createPriceLine({
            price: slPrice,
            color: palette.sl,
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            axisLabelVisible: true,
            title: `${dict.stopLoss} (-1R)`
          })
        )
      }

      if (tpPrice !== null && Number.isFinite(tpPrice)) {
        const rrText =
          plannedRr !== null && Number.isFinite(plannedRr) ? ` (+${plannedRr.toFixed(2)}R)` : ""
        priceLinesRef.current.push(
          candleSeries.createPriceLine({
            price: tpPrice,
            color: palette.tp,
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            axisLabelVisible: true,
            title: `${dict.takeProfit}${rrText}`
          })
        )
      }
    }

    syncOverlayBands()
  }, [
    activeTf,
    action,
    orderType,
    effectiveEntry,
    slPrice,
    tpPrice,
    plannedRr,
    palette,
    dict.entryPrice,
    dict.stopLoss,
    dict.takeProfit,
    syncOverlayBands
  ])

  const emitPriceFromClientY = useCallback(
    (clientY: number, target: InteractiveLevelTarget) => {
      if (!canEditLevels || !onPriceChange) return
      const container = containerRef.current
      const series = candleSeriesRef.current
      if (!container || !series) return
      const rect = container.getBoundingClientRect()
      const localY = clientY - rect.top
      const rawPrice = series.coordinateToPrice(localY)
      if (rawPrice === null || !Number.isFinite(rawPrice)) return
      onPriceChange(target, roundPrice(rawPrice))
    },
    [canEditLevels, onPriceChange]
  )

  const isInsidePlotArea = useCallback((clientX: number, clientY: number): boolean => {
    const container = containerRef.current
    const chart = chartRef.current
    if (!container) return false
    const rect = container.getBoundingClientRect()
    const localX = clientX - rect.left
    const localY = clientY - rect.top
    const rightGutter = chart ? chart.priceScale("right").width() : 62
    const bottomGutter = chart ? chart.timeScale().height() : 28
    return (
      localX >= 0 &&
      localY >= 0 &&
      localX < rect.width - rightGutter &&
      localY < rect.height - bottomGutter
    )
  }, [])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY }
    pointerMovedRef.current = false
    didDragLineRef.current = false

    if (!canEditLevels || !isInsidePlotArea(e.clientX, e.clientY)) return
    const container = containerRef.current
    const series = candleSeriesRef.current
    if (!container || !series) return
    const rect = container.getBoundingClientRect()
    const localY = e.clientY - rect.top

    const candidates: { key: InteractiveLevelTarget; price: number | null }[] = [
      ...(orderType === "limit" ? [{ key: "entry" as const, price: effectiveEntry }] : []),
      { key: "sl", price: slPrice },
      { key: "tp", price: tpPrice }
    ]

    let closest: InteractiveLevelTarget | null = null
    let bestDist = 14
    for (const c of candidates) {
      if (c.price === null) continue
      const y = series.priceToCoordinate(c.price)
      if (y === null) continue
      const dist = Math.abs(y - localY)
      if (dist <= bestDist) {
        bestDist = dist
        closest = c.key
      }
    }

    if (closest) {
      setActiveTarget(closest)
      dragTargetRef.current = closest
      didDragLineRef.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      emitPriceFromClientY(e.clientY, closest)
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerDownPosRef.current) {
      const dx = e.clientX - pointerDownPosRef.current.x
      const dy = e.clientY - pointerDownPosRef.current.y
      if (Math.hypot(dx, dy) > 4) {
        pointerMovedRef.current = true
      }
    }
    if (!dragTargetRef.current) return
    emitPriceFromClientY(e.clientY, dragTargetRef.current)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = null
    if (!dragTargetRef.current) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    dragTargetRef.current = null
  }

  const handleChartClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const moved = pointerMovedRef.current
    const draggedLine = didDragLineRef.current
    pointerMovedRef.current = false
    didDragLineRef.current = false

    if (
      !canEditLevels ||
      dragTargetRef.current ||
      moved ||
      draggedLine ||
      !isInsidePlotArea(e.clientX, e.clientY)
    ) {
      return
    }
    const target =
      activeTarget === "entry" && orderType !== "limit" ? "sl" : activeTarget
    emitPriceFromClientY(e.clientY, target)
  }

  const stepAmount = useMemo(() => {
    const base = blind.atrLtfRebased > 0 ? blind.atrLtfRebased * 0.1 : 0.1
    return Number(Math.max(0.05, base).toFixed(2))
  }, [blind.atrLtfRebased])

  const nudgeLevel = (target: InteractiveLevelTarget, direction: 1 | -1) => {
    if (!onPriceChange) return
    const current =
      target === "entry"
        ? effectiveEntry ?? cutoffClose
        : target === "sl"
          ? slPrice ?? cutoffClose
          : tpPrice ?? cutoffClose
    onPriceChange(target, roundPrice(current + direction * stepAmount))
  }

  const tfTabs: { key: QuestTfKey; label: string; tfCode: string }[] = [
    { key: "htf", label: dict.tfHtf, tfCode: blind.htfTf },
    { key: "mtf", label: dict.tfMtf, tfCode: blind.mtfTf },
    { key: "ltf", label: dict.tfLtf, tfCode: blind.ltfTf }
  ]

  const viewedSet = useMemo(() => new Set(viewedTfs), [viewedTfs])

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] px-3.5 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Multi-timeframe switcher"
            className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
          >
            {tfTabs.map((tab) => {
              const isActive = activeTf === tab.key
              const isViewed = viewedSet.has(tab.key)
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectTf(tab.key)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-[6px] px-2.5 text-xs font-medium transition-colors sm:px-3",
                    isActive
                      ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  <span className="font-mono-num font-semibold">{tab.label}</span>
                  <span
                    className={cn(
                      "font-mono-num text-[11px]",
                      isActive ? "opacity-80" : "text-[var(--ink-muted)]"
                    )}
                  >
                    {tab.tfCode}
                  </span>
                  {isViewed ? (
                    <CheckCircle
                      size={13}
                      weight="fill"
                      aria-hidden="true"
                      className={cn(
                        isActive ? "text-[#C8A24A]" : "text-[var(--accent-phi)]"
                      )}
                    />
                  ) : null}
                </button>
              )
            })}
          </div>

          <span className="font-mono-num inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent-phi)]">
            <span>{dict.tfProgressLabel}</span>
            <span>{Math.min(3, viewedSet.size)}/3</span>
          </span>

          {blind.sessionLabel ? (
            <span className="font-mono-num rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)]">
              {blind.sessionLabel}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {plannedRr !== null && Number.isFinite(plannedRr) && action !== "no_trade" ? (
            <span className="font-mono-num rounded-md border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--accent-phi)]">
              {dict.plannedRr}: {plannedRr.toFixed(2)}R
            </span>
          ) : null}

          <button
            type="button"
            aria-pressed={showVolume}
            onClick={() => setShowVolume((prev) => !prev)}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors",
              showVolume
                ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            )}
          >
            <ChartBar size={12} aria-hidden="true" />
            <span>{dict.indicatorVolume}</span>
          </button>

          <button
            type="button"
            aria-pressed={showEma}
            onClick={() => setShowEma((prev) => !prev)}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors",
              showEma
                ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            )}
          >
            <TrendUp size={12} aria-hidden="true" />
            <span>{dict.indicatorEma}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-1.5 text-[11px] text-[var(--ink-muted)] sm:px-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono-num uppercase tracking-[0.08em] text-[var(--accent-phi)]">
            {isReplayPhase ? dict.badgeReplay : dict.badgeBlind}
          </span>
          <span>{dict.blindAxisLabel}</span>
        </div>
        <div className="font-mono-num flex items-center gap-3">
          <span>
            {dict.atrLabel}: {blind.atrLtfRebased.toFixed(2)}
          </span>
          <span>
            {dict.spreadLabel}: {blind.spreadBps} bps
          </span>
        </div>
      </div>

      <div
        className={cn(
          "relative w-full select-none",
          canEditLevels ? "cursor-crosshair" : "cursor-default"
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={handleChartClick}
      >
        <div ref={containerRef} className="w-full" />

        {bands.profit ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[62px] left-0"
            style={{
              top: `${bands.profit.top}px`,
              height: `${bands.profit.height}px`,
              backgroundColor: palette.profitBand
            }}
          />
        ) : null}

        {bands.risk ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[62px] left-0"
            style={{
              top: `${bands.risk.top}px`,
              height: `${bands.risk.height}px`,
              backgroundColor: palette.riskBand
            }}
          />
        ) : null}

        {isReplayPhase && maeR !== null && maeR > 0 ? (
          <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-lg border border-[var(--semantic-loss)]/40 bg-[var(--bg-surface)]/92 px-2.5 py-1.5 backdrop-blur-xs">
            <span className="block text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              {dict.replayMaeDrawdown}
            </span>
            <span className="font-mono-num text-xs font-semibold text-[var(--semantic-loss)]">
              -{maeR.toFixed(2)}R
            </span>
          </div>
        ) : null}
      </div>

      {canEditLevels ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
              <Crosshair size={13} aria-hidden="true" />
              <span className="hidden sm:inline">{dict.interactiveHint}</span>
            </span>
            <div className="flex items-center gap-1">
              {orderType === "limit" ? (
                <button
                  type="button"
                  onClick={() => setActiveTarget("entry")}
                  className={cn(
                    "h-7 rounded-md border px-2 text-[11px] font-medium transition-colors",
                    activeTarget === "entry"
                      ? "border-[#C8A24A] bg-[#C8A24A]/18 text-[var(--accent-phi)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                  )}
                >
                  {dict.activeTargetEntry}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setActiveTarget("sl")}
                className={cn(
                  "h-7 rounded-md border px-2 text-[11px] font-medium transition-colors",
                  activeTarget === "sl"
                    ? "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                )}
              >
                {dict.activeTargetSl}
              </button>
              <button
                type="button"
                onClick={() => setActiveTarget("tp")}
                className={cn(
                  "h-7 rounded-md border px-2 text-[11px] font-medium transition-colors",
                  activeTarget === "tp"
                    ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                )}
              >
                {dict.activeTargetTp}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={`Decrease ${activeTarget}`}
              onClick={() =>
                nudgeLevel(
                  activeTarget === "entry" && orderType !== "limit" ? "sl" : activeTarget,
                  -1
                )
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <Minus size={12} aria-hidden="true" />
            </button>
            <span className="font-mono-num min-w-[68px] text-center text-xs font-medium text-[var(--ink-primary)]">
              {(activeTarget === "entry" && orderType === "limit"
                ? effectiveEntry
                : activeTarget === "tp"
                  ? tpPrice
                  : slPrice
              )?.toFixed(2) ?? "—"}
            </span>
            <button
              type="button"
              aria-label={`Increase ${activeTarget}`}
              onClick={() =>
                nudgeLevel(
                  activeTarget === "entry" && orderType !== "limit" ? "sl" : activeTarget,
                  1
                )
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <Plus size={12} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3.5 py-2 text-[11px] text-[var(--ink-muted)] sm:px-4">
          {dict.tfViewedHint}
        </div>
      )}
    </div>
  )
}
