import { useEffect, useRef } from "react"
import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineStyle,
  type UTCTimestamp
} from "lightweight-charts"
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
  readonly height?: number
}

export function QuantChart({ candles, overlays, theme, height = 430 }: QuantChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)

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
      timeScale: {
        borderColor: borderSubtle,
        timeVisible: true,
        secondsVisible: false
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
      chart.remove()
    }
  }, [candles, overlays, theme, height])

  return (
    <div className="flex flex-col">
      <div ref={containerRef} className="w-full" style={{ height }} />
      <div className="mt-1.5 flex items-center justify-between text-[10px]" style={{ color: "var(--ink-muted)" }}>
        <span>OHLCV · FMP / Yahoo deduplicated</span>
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
