import { useMemo } from "react"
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
import { CalendarBlank, ChartLineUp } from "@phosphor-icons/react"
import type {
  QuantSeasonalityAssetEntry,
  QuantSeasonalityWindowKey,
  QuantSeasonalityWindowSlice
} from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatSignedPct } from "./quantUiHelpers"

export interface QuantSeasonalityChartsProps {
  readonly activeAsset: QuantSeasonalityAssetEntry
  readonly activeSlice: QuantSeasonalityWindowSlice
  readonly windowKey: QuantSeasonalityWindowKey
  readonly currentQuarter: number
  readonly monthHeaders: readonly string[]
  readonly theme: "dark" | "light"
  readonly isId: boolean
}

export function QuantSeasonalityCharts({
  activeAsset,
  activeSlice,
  windowKey,
  currentQuarter,
  monthHeaders,
  theme,
  isId
}: QuantSeasonalityChartsProps) {
  const palette = useChartPalette(theme)
  const gridStroke = theme === "light" ? "#e4e4e7" : "#27272a"
  const refStroke = theme === "light" ? "#71717a" : "#a1a1aa"

  const ytdChartData = useMemo(
    () =>
      activeSlice.ytdPath.map((pt) => ({
        day: pt.day,
        axisLabel: pt.monthLabel || `D${pt.day}`,
        ytdPct: pt.ytdPct,
        seasonalMedianPct: pt.seasonalMedianPct,
        seasonalMeanPct: pt.seasonalMeanPct,
        seasonalP25Pct: pt.seasonalP25Pct,
        seasonalP75Pct: pt.seasonalP75Pct,
        iqrBand:
          pt.seasonalP25Pct !== null && pt.seasonalP75Pct !== null
            ? ([pt.seasonalP25Pct, pt.seasonalP75Pct] as const)
            : undefined
      })),
    [activeSlice]
  )

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <Card className="xl:col-span-8">
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2 text-sm">
              <ChartLineUp size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? `Jalur YTD ${activeSlice.currentYear} vs Median Musiman & Rentang P25–P75 (${activeAsset.symbol})`
                  : `${activeSlice.currentYear} YTD Path vs Seasonal Median & P25–P75 Band (${activeAsset.symbol})`}
              </span>
            </CardTitle>
            <CardDescription>
              {isId
                ? "Garis tebal adalah kinerja aktual tahun berjalan; garis putus-putus adalah median musiman dan pita arsiran adalah rentang kuartil 25%–75%."
                : "Solid line shows actual current-year YTD return; dashed line tracks historical seasonal median inside the shaded P25–P75 interquartile range."}
            </CardDescription>
          </div>
          <Badge variant="phi">
            {windowKey} · n={activeSlice.nYears}Y
          </Badge>
        </CardHeader>
        <CardContent>
          {ytdChartData.length > 1 ? (
            <div className="h-72 min-w-0 w-full">
              <ResponsiveContainer
                key={`${activeAsset.symbol}-${windowKey}-${theme}`}
                width="100%"
                height={288}
                minWidth={0}
              >
                <ComposedChart
                  data={ytdChartData}
                  margin={{ top: 10, right: 12, left: -6, bottom: 2 }}
                >
                  <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: palette.slate, fontSize: 10 }}
                    tickFormatter={(d) => {
                      const idx = Math.max(0, Math.min(11, Math.floor(((Number(d) - 1) * 12) / 252)))
                      return monthHeaders[idx] ?? `D${d}`
                    }}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fill: palette.slate, fontSize: 10 }}
                    tickFormatter={(v) => `${v}%`}
                    width={46}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        labelFormatter={(d) => {
                          const dayNum = Number(d)
                          const found = ytdChartData.find((p) => p.day === dayNum)
                          return isId
                            ? `Hari ke-${dayNum} (${found?.axisLabel ?? ""})`
                            : `Day ${dayNum} (${found?.axisLabel ?? ""})`
                        }}
                        valueFormatter={(v) =>
                          typeof v === "number" ? formatSignedPct(v, 2) : String(v)
                        }
                      />
                    }
                    cursor={RECHARTS_LINE_CURSOR}
                  />
                  <ReferenceLine y={0} stroke={refStroke} strokeDasharray="4 4" />
                  <Area
                    type="monotone"
                    dataKey="iqrBand"
                    name="P25–P75"
                    stroke="none"
                    fill={palette.gold}
                    fillOpacity={theme === "light" ? 0.16 : 0.22}
                    tooltipType="none"
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="seasonalP75Pct"
                    name="P75"
                    stroke={palette.emerald}
                    strokeOpacity={0.6}
                    strokeDasharray="2 3"
                    strokeWidth={1.1}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="seasonalP25Pct"
                    name="P25"
                    stroke={palette.rose}
                    strokeOpacity={0.6}
                    strokeDasharray="2 3"
                    strokeWidth={1.1}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="seasonalMedianPct"
                    name={isId ? `Median Musiman (${windowKey})` : `Seasonal Median (${windowKey})`}
                    stroke={palette.gold}
                    strokeDasharray="5 4"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="ytdPct"
                    name={isId ? `YTD ${activeSlice.currentYear}` : `${activeSlice.currentYear} YTD`}
                    stroke={palette.blue}
                    strokeWidth={2.6}
                    dot={false}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-72 items-center justify-center rounded-[5px] border border-dashed border-border text-xs text-[var(--ink-muted)]">
              {isId ? "Jalur YTD belum tersedia." : "YTD seasonal path unavailable."}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="xl:col-span-4">
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-2 text-sm">
              <CalendarBlank size={16} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? `Rincian Kuartalan Q1–Q4 (${activeAsset.symbol})`
                  : `Quarterly Breakdown Q1–Q4 (${activeAsset.symbol})`}
              </span>
            </CardTitle>
            <CardDescription>
              {isId
                ? "Median, rata-rata, dan peluang naik (win rate) per kuartal."
                : "Median, mean return, and historical win rate by calendar quarter."}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2.5">
          {activeSlice.quarters.map((q) => {
            const isCurrentQ = q.quarter === currentQuarter
            return (
              <div
                key={q.quarter}
                className={cn(
                  "space-y-1.5 rounded-[6px] border p-3",
                  isCurrentQ
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/35"
                    : "border-border bg-secondary/25"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-xs font-bold text-foreground">{q.label}</span>
                  {isCurrentQ && (
                    <Badge variant="phi" className="text-[9px]">
                      {isId ? "Aktif" : "Now"}
                    </Badge>
                  )}
                </div>

                <div
                  className="font-mono-num text-lg font-semibold"
                  style={{
                    color:
                      q.medianPct === null
                        ? "var(--ink-muted)"
                        : q.medianPct > 0
                          ? "var(--semantic-profit)"
                          : q.medianPct < 0
                            ? "var(--semantic-loss)"
                            : "var(--ink-secondary)"
                  }}
                >
                  {formatSignedPct(q.medianPct, 2)}
                </div>

                <div className="font-mono-num space-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                  <div className="flex justify-between">
                    <span>{isId ? "Rata-rata" : "Mean"}</span>
                    <span className="text-foreground">
                      {formatSignedPct(q.meanPct, 2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Win Rate</span>
                    <span className="text-foreground">
                      {q.winRatePct !== null ? `${formatNumber(q.winRatePct, 0)}%` : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--ink-muted)]">
                    <span>{isId ? "Sampel" : "Sample"}</span>
                    <span>{q.nYears}Y</span>
                  </div>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
