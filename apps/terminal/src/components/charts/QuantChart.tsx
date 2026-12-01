import { useEffect, useRef } from "react"
import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineStyle,
  TickMarkType,
  type ISeriesApi,
  type Time,
  type UTCTimestamp
} from "lightweight-charts"
import type { WatchCandleInterval, WatchLiveQuote, WatchTimezone } from "@phark/shared"
import type { WatchCandleRow } from "@/lib/api"

export interface ChartPriceOverlay {
  readonly label: string
  readonly price: number
  readonly color: string
  readonly dashed?: boolean
}

interface QuantChartProps {
  readonly candles: readonly WatchCandleRow[]
  readonly overlays: readonly ChartPriceOverlay[]
  readonly theme: "dark" | "light"
  readonly timezone?: WatchTimezone
  readonly interval?: WatchCandleInterval
  readonly liveTick?: WatchLiveQuote | null
  readonly height?: number
}

interface BarState {
  time: number
  open: number
  high: number
  low: number
  close: number
}

function tzIana(tz: WatchTimezone): string {
  if (tz === "WIB") return "Asia/Jakarta"
  if (tz === "ET") return "America/New_York"
  return "UTC"
}

function formatChartEpoch(time: Time, tz: WatchTimezone, tickType?: TickMarkType): string {
  const sec = typeof time === "number" ? time : null
  if (sec === null) return String(time)
  const d = new Date(sec * 1000)
  const zone = tzIana(tz)
  if (tickType === TickMarkType.Year) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric" }).format(d)
  }
  if (tickType === TickMarkType.Month) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: zone, month: "short", year: "2-digit" }).format(d)
  }
  if (tickType === TickMarkType.DayOfMonth) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: zone, day: "2-digit", month: "short" }).format(d)
  }
  if (tickType === TickMarkType.Time || tickType === TickMarkType.TimeWithSeconds) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(d)
  }
  const str = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(d)
  return `${str} ${tz}`
}

const INTERVAL_SECONDS: Readonly<Record<WatchCandleInterval, number>> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "30m": 1800,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
  "1w": 604800
}

function bucketSec(tsUtc: string, interval: WatchCandleInterval): number | null {
  const ms = new Date(tsUtc).getTime()
  if (!Number.isFinite(ms)) return null
  if (interval === "1w") {
    const d = new Date(ms)
    const day = d.getUTCDay()
    const diffToMon = day === 0 ? 6 : day - 1
    return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diffToMon) / 1000)
  }
  const sec = Math.floor(ms / 1000)
  const step = INTERVAL_SECONDS[interval] ?? 300
  return sec - (sec % step)
}

export function QuantChart({
  candles,
  overlays,
  theme,
  timezone = "WIB",
  interval = "5m",
  liveTick = null,
  height = 430
}: QuantChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null)
  const lastBarRef = useRef<BarState | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const style = getComputedStyle(document.documentElement)
    const bgSurface = style.getPropertyValue("--bg-surface").trim() || (theme === "dark" ? "#121214" : "#ffffff")
    const inkSecondary = style.getPropertyValue("--ink-secondary").trim() || (theme === "dark" ? "#b8b8c0" : "#4a4a4f")
    const borderSubtle = style.getPropertyValue("--border-subtle").trim() || (theme === "dark" ? "#27272c" : "#dfddd7")
    const profit = style.getPropertyValue("--semantic-profit").trim() || "#34d399"
    const loss = style.getPropertyValue("--semantic-loss").trim() || "#f87171"

    const chart = createChart(el, {
      width: el.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: bgSurface },
        textColor: inkSecondary,
        fontFamily: '"IBM Plex Mono", monospace',
        fontSize: 11
      },
      grid: {
        vertLines: { color: borderSubtle },
        horzLines: { color: borderSubtle }
      },
      rightPriceScale: {
        borderColor: borderSubtle
      },
      localization: {
        timeFormatter: (time: Time) => formatChartEpoch(time, timezone)
      },
      timeScale: {
        borderColor: borderSubtle,
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: Time, tickType: TickMarkType) =>
          formatChartEpoch(time, timezone, tickType)
      },
      crosshair: {
        vertLine: { color: borderSubtle, style: LineStyle.Dashed },
        horzLine: { color: borderSubtle, style: LineStyle.Dashed }
      }
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: profit,
      downColor: loss,
      borderUpColor: profit,
      borderDownColor: loss,
      wickUpColor: profit,
      wickDownColor: loss
    })
    candleSeriesRef.current = candleSeries

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: ""
    })
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 }
    })

    const dedup = new Map<number, WatchCandleRow>()
    for (const c of candles) {
      const sec = Math.floor(new Date(c.barTsUtc).getTime() / 1000)
      if (Number.isFinite(sec)) dedup.set(sec, c)
    }
    const sorted = Array.from(dedup.entries()).sort((a, b) => a[0] - b[0])

    candleSeries.setData(
      sorted.map(([sec, c]) => ({
        time: sec as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close
      }))
    )

    if (sorted.length > 0) {
      const [lastSec, lastC] = sorted[sorted.length - 1]
      lastBarRef.current = {
        time: lastSec,
        open: lastC.open,
        high: lastC.high,
        low: lastC.low,
        close: lastC.close
      }
    } else {
      lastBarRef.current = null
    }

    volumeSeries.setData(
      sorted.map(([sec, c]) => ({
        time: sec as UTCTimestamp,
        value: c.volume ?? 0,
        color: c.close >= c.open ? "rgba(52, 211, 153, 0.25)" : "rgba(248, 113, 113, 0.25)"
      }))
    )

    for (const ov of overlays) {
      if (!Number.isFinite(ov.price)) continue
      candleSeries.createPriceLine({
        price: ov.price,
        color: ov.color,
        lineWidth: 1,
        lineStyle: ov.dashed ? LineStyle.Dashed : LineStyle.Solid,
        axisLabelVisible: true,
        title: ov.label
      })
    }

    chart.timeScale().fitContent()

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width && width > 0) {
        chart.applyOptions({ width })
      }
    })
    observer.observe(el)

    return () => {
      observer.disconnect()
      candleSeriesRef.current = null
      chart.remove()
    }
  }, [candles, overlays, theme, timezone, height])

  useEffect(() => {
    const series = candleSeriesRef.current
    const prev = lastBarRef.current
    if (!series || !prev || !liveTick) return
    const tickPrice = liveTick.price
    if (!Number.isFinite(tickPrice)) return
    const barTime = bucketSec(liveTick.tsUtc, interval)
    if (barTime === null || barTime < prev.time) return

    const isBinanceKline = liveTick.source === "BINANCE_WS"
    let nextBar: BarState
    if (barTime === prev.time) {
      nextBar = {
        time: prev.time,
        open: isBinanceKline && typeof liveTick.open === "number" ? liveTick.open : prev.open,
        high:
          isBinanceKline && typeof liveTick.high === "number"
            ? Math.max(prev.high, liveTick.high, tickPrice)
            : Math.max(prev.high, tickPrice),
        low:
          isBinanceKline && typeof liveTick.low === "number"
            ? Math.min(prev.low, liveTick.low, tickPrice)
            : Math.min(prev.low, tickPrice),
        close: tickPrice
      }
    } else {
      const openVal =
        isBinanceKline && typeof liveTick.open === "number" ? liveTick.open : prev.close
      nextBar = {
        time: barTime,
        open: openVal,
        high:
          isBinanceKline && typeof liveTick.high === "number"
            ? Math.max(openVal, liveTick.high, tickPrice)
            : Math.max(openVal, tickPrice),
        low:
          isBinanceKline && typeof liveTick.low === "number"
            ? Math.min(openVal, liveTick.low, tickPrice)
            : Math.min(openVal, tickPrice),
        close: tickPrice
      }
    }
    lastBarRef.current = nextBar
    series.update({
      time: nextBar.time as UTCTimestamp,
      open: nextBar.open,
      high: nextBar.high,
      low: nextBar.low,
      close: nextBar.close
    })
  }, [liveTick, interval])

  return (
    <div className="flex flex-col">
      <div ref={containerRef} className="w-full" style={{ height }} />
      <div className="mt-1.5 flex items-center justify-between text-[10px]" style={{ color: "var(--ink-muted)" }}>
        <span>
          OHLCV · FMP / Yahoo deduplicated · Axis {timezone}
          {liveTick ? ` · Live: ${liveTick.source === "BINANCE_WS" ? "Binance WS" : "FMP Stream"}` : ""}
        </span>
        <a
          href="https://www.tradingview.com/"
          target="_blank"
          rel="noreferrer"
          className="underline hover:opacity-80"
        >
          Charts by TradingView Lightweight Charts
        </a>
      </div>
    </div>
  )
}
