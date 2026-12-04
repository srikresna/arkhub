import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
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
import {
  ArrowSquareOut,
  CalendarBlank,
  ChartLineUp,
  GridFour,
  TrendDown,
  TrendUp
} from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type QuantSeasonalityAssetEntry,
  type QuantSeasonalityWindowKey
} from "@/lib/api"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ASSET_SHORT_NAMES, getHeatmapCellStyle } from "./quantUiHelpers"

const WINDOW_OPTIONS: readonly {
  readonly id: QuantSeasonalityWindowKey
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "10Y", labelId: "10 Tahun", labelEn: "10Y" },
  { id: "15Y", labelId: "15 Tahun", labelEn: "15Y" },
  { id: "ALL", labelId: "Semua Tahun", labelEn: "ALL" }
]

const MONTH_LABELS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des"
] as const

const MONTH_LABELS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec"
] as const

export function QuantSeasonalityWorkspace() {
  const { locale, timezone, theme, activeSymbol, setActiveSymbol } = useTerminal()
  const isId = locale === "id"

  const [selectedSymbol, setSelectedSymbol] = useState<string>(activeSymbol || "XAUUSD")
  const [windowKey, setWindowKey] = useState<QuantSeasonalityWindowKey>("15Y")

  useEffect(() => {
    if (activeSymbol) {
      setSelectedSymbol(activeSymbol)
    }
  }, [activeSymbol])

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const bundle = workbenchQuery.data?.seasonality ?? null

  const assetSymbols = useMemo(() => {
    if (!bundle) return [...QUANT_CORE_ASSETS]
    const available = Object.keys(bundle.assets)
    const ordered = QUANT_CORE_ASSETS.filter((s) => available.includes(s))
    const extras = available.filter((s) => !(QUANT_CORE_ASSETS as readonly string[]).includes(s))
    return [...ordered, ...extras]
  }, [bundle])

  const activeAsset: QuantSeasonalityAssetEntry | null = useMemo(() => {
    if (!bundle) return null
    return bundle.assets[selectedSymbol] ?? bundle.assets[assetSymbols[0] ?? "XAUUSD"] ?? null
  }, [bundle, selectedSymbol, assetSymbols])

  const activeSlice = activeAsset?.windows[windowKey] ?? null

  const handleSelectAsset = (sym: string) => {
    setSelectedSymbol(sym)
    setActiveSymbol(sym)
  }

  const kpiStats = useMemo(() => {
    if (!activeSlice) return null
    const validMonths = activeSlice.months.filter((m) => m.medianPct !== null)
    const bestMonth =
      validMonths.length > 0
        ? [...validMonths].sort((a, b) => (b.medianPct ?? -999) - (a.medianPct ?? -999))[0]
        : null
    const worstMonth =
      validMonths.length > 0
        ? [...validMonths].sort((a, b) => (a.medianPct ?? 999) - (b.medianPct ?? 999))[0]
        : null
    const currentMonthObj =
      activeSlice.months.find((m) => m.month === activeSlice.currentMonth) ?? null
    const deltaVsSeasonal =
      activeSlice.ytdCurrentPct !== null && activeSlice.seasonalYtdMedianPct !== null
        ? Number((activeSlice.ytdCurrentPct - activeSlice.seasonalYtdMedianPct).toFixed(2))
        : null
    const currentQuarter = Math.ceil((activeSlice.currentMonth || 1) / 3)

    return {
      bestMonth,
      worstMonth,
      currentMonthObj,
      deltaVsSeasonal,
      currentQuarter
    }
  }, [activeSlice])

  const ytdChartData = useMemo(() => {
    if (!activeSlice) return []
    return activeSlice.ytdPath.map((pt) => ({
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
    }))
  }, [activeSlice])

  const monthHeaders = isId ? MONTH_LABELS_ID : MONTH_LABELS_EN
  const currentMonthIdx = activeSlice?.currentMonth ?? new Date().getUTCMonth() + 1

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {isId ? "Mesin Musiman Pasar (10–30 Tahun)" : "Market Seasonality Engine (10Y / 15Y / ALL)"}
            </h2>
            <Badge variant="phi">{windowKey}</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Bandingkan pola musiman bulanan & kuartalan lintas 14 aset serta pantau posisi YTD tahun berjalan terhadap median musiman dan rentang P25–P75."
              : "Compare historical monthly and quarterly seasonality across all 14 markets and track current-year YTD trajectory against seasonal medians and P25–P75 bands."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {workbenchQuery.data?.seasonalityAsOfUtc && (
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {isId ? "Pembaruan" : "Updated"}{" "}
              {formatTimestamp(workbenchQuery.data.seasonalityAsOfUtc, timezone)}
            </span>
          )}
          <a
            href={buildWikiUrl("/quant/seasonality-gli-divergence/", locale)}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
          >
            <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
            <ArrowSquareOut size={12} aria-hidden="true" />
          </a>
        </div>
      </div>

      <Card className="space-y-3 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {assetSymbols.map((sym) => {
              const isSelected = activeAsset?.symbol === sym
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => handleSelectAsset(sym)}
                  className={cn(
                    "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px] transition-colors",
                    isSelected
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
                  )}
                >
                  {sym}
                </button>
              )
            })}
          </div>

          <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWindowKey(opt.id)}
                className={cn(
                  "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                  windowKey === opt.id
                    ? "bg-card text-[var(--accent-phi)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {isId ? opt.labelId : opt.labelEn}
              </button>
            ))}
          </div>
        </div>

        {activeAsset && activeSlice && (
          <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-[11px] text-[var(--ink-muted)]">
            <span>
              <strong className="text-foreground">
                {activeAsset.symbol} · {activeAsset.name}
              </strong>{" "}
              ({activeSlice.nYears} {isId ? "tahun sampel" : "sample years"}
              {activeSlice.yearRange ? ` · ${activeSlice.yearRange[0]}–${activeSlice.yearRange[1]}` : ""})
            </span>
            <span>
              {isId ? "Data sejak" : "History from"} {activeAsset.firstDate} · {isId ? "Per" : "As of"}{" "}
              {activeAsset.asOf}
            </span>
          </div>
        )}
      </Card>

      {workbenchQuery.isPending ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : !bundle || !activeAsset || !activeSlice || !kpiStats ? (
        <Card>
          <CardContent className="p-6 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Data musiman pasar belum tersedia."
              : "Market seasonality data is not available yet."}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Card className="p-3">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? `YTD ${activeSlice.currentYear}` : `${activeSlice.currentYear} YTD`}
              </div>
              <div
                className="font-mono-num mt-1 text-xl font-semibold"
                style={{
                  color:
                    activeSlice.ytdCurrentPct === null
                      ? "var(--ink-muted)"
                      : activeSlice.ytdCurrentPct >= 0
                        ? "var(--semantic-profit)"
                        : "var(--semantic-loss)"
                }}
              >
                {activeSlice.ytdCurrentPct !== null
                  ? `${formatSigned(activeSlice.ytdCurrentPct, 2)}%`
                  : "—"}
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {activeAsset.symbol}
              </div>
            </Card>

            <Card className="p-3">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? `Median Musiman (${windowKey})` : `Seasonal Median (${windowKey})`}
              </div>
              <div
                className="font-mono-num mt-1 text-xl font-semibold"
                style={{
                  color:
                    activeSlice.seasonalYtdMedianPct === null
                      ? "var(--ink-muted)"
                      : activeSlice.seasonalYtdMedianPct >= 0
                        ? "var(--semantic-profit)"
                        : "var(--semantic-loss)"
                }}
              >
                {activeSlice.seasonalYtdMedianPct !== null
                  ? `${formatSigned(activeSlice.seasonalYtdMedianPct, 2)}%`
                  : "—"}
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {isId ? "Posisi tanggal YTD setara" : "Matched YTD calendar point"}
              </div>
            </Card>

            <Card className="p-3">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "Selisih vs Musiman" : "Delta vs Seasonal"}
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <span
                  className="font-mono-num text-xl font-semibold"
                  style={{
                    color:
                      kpiStats.deltaVsSeasonal === null
                        ? "var(--ink-muted)"
                        : kpiStats.deltaVsSeasonal >= 0
                          ? "var(--semantic-profit)"
                          : "var(--semantic-loss)"
                  }}
                >
                  {kpiStats.deltaVsSeasonal !== null
                    ? `${formatSigned(kpiStats.deltaVsSeasonal, 2)}%`
                    : "—"}
                </span>
              </div>
              <div className="mt-0.5">
                {kpiStats.deltaVsSeasonal !== null && (
                  <Badge
                    variant={kpiStats.deltaVsSeasonal >= 0 ? "profit" : "loss"}
                    className="text-[9px]"
                  >
                    {kpiStats.deltaVsSeasonal >= 0
                      ? isId
                        ? "Unggul Musiman"
                        : "Ahead of Seasonal"
                      : isId
                        ? "Tertinggal Musiman"
                        : "Behind Seasonal"}
                  </Badge>
                )}
              </div>
            </Card>

            <Card className="p-3">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? "Bulan Terbaik / Terlemah" : "Best / Worst Month"}
              </div>
              <div className="font-mono-num mt-1 space-y-0.5 text-xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[var(--semantic-profit)]">
                    <TrendUp size={11} />
                    <strong>
                      {kpiStats.bestMonth
                        ? monthHeaders[kpiStats.bestMonth.month - 1] ?? kpiStats.bestMonth.label
                        : "—"}
                    </strong>
                  </span>
                  <span className="font-semibold text-[var(--semantic-profit)]">
                    {kpiStats.bestMonth?.medianPct !== null && kpiStats.bestMonth?.medianPct !== undefined
                      ? `${formatSigned(kpiStats.bestMonth.medianPct, 2)}%`
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[var(--semantic-loss)]">
                    <TrendDown size={11} />
                    <strong>
                      {kpiStats.worstMonth
                        ? monthHeaders[kpiStats.worstMonth.month - 1] ?? kpiStats.worstMonth.label
                        : "—"}
                    </strong>
                  </span>
                  <span className="font-semibold text-[var(--semantic-loss)]">
                    {kpiStats.worstMonth?.medianPct !== null &&
                    kpiStats.worstMonth?.medianPct !== undefined
                      ? `${formatSigned(kpiStats.worstMonth.medianPct, 2)}%`
                      : "—"}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="col-span-2 p-3 lg:col-span-1">
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId
                  ? `Bulan Berjalan (${monthHeaders[currentMonthIdx - 1] ?? "—"})`
                  : `Current Month (${monthHeaders[currentMonthIdx - 1] ?? "—"})`}
              </div>
              <div className="font-mono-num mt-1 flex items-baseline justify-between gap-2">
                <span className="text-xl font-semibold text-foreground">
                  {kpiStats.currentMonthObj?.winRatePct !== null &&
                  kpiStats.currentMonthObj?.winRatePct !== undefined
                    ? `${formatNumber(kpiStats.currentMonthObj.winRatePct, 0)}%`
                    : "—"}
                </span>
                <span
                  className="text-xs font-semibold"
                  style={{
                    color:
                      (kpiStats.currentMonthObj?.medianPct ?? 0) >= 0
                        ? "var(--semantic-profit)"
                        : "var(--semantic-loss)"
                  }}
                >
                  {kpiStats.currentMonthObj?.medianPct !== null &&
                  kpiStats.currentMonthObj?.medianPct !== undefined
                    ? `${formatSigned(kpiStats.currentMonthObj.medianPct, 2)}%`
                    : "—"}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {isId ? "Win Rate · Median Historis" : "Win Rate · Historical Median"}
              </div>
            </Card>
          </div>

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
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={ytdChartData}
                        margin={{ top: 10, right: 12, left: -6, bottom: 2 }}
                      >
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="day"
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          tickFormatter={(d) => {
                            const idx = Math.max(0, Math.min(11, Math.floor((Number(d) - 1) / 30.4)))
                            return monthHeaders[idx] ?? `D${d}`
                          }}
                          minTickGap={24}
                        />
                        <YAxis
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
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
                                typeof v === "number" ? `${formatSigned(v, 2)}%` : String(v)
                              }
                            />
                          }
                          cursor={RECHARTS_LINE_CURSOR}
                        />
                        <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="4 4" />
                        <Area
                          type="monotone"
                          dataKey="iqrBand"
                          name="P25–P75"
                          stroke="none"
                          fill="var(--accent-phi)"
                          fillOpacity={0.22}
                          tooltipType="none"
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="seasonalP75Pct"
                          name="P75"
                          stroke="var(--semantic-profit)"
                          strokeOpacity={0.5}
                          strokeDasharray="2 3"
                          strokeWidth={1.1}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="seasonalP25Pct"
                          name="P25"
                          stroke="var(--semantic-loss)"
                          strokeOpacity={0.5}
                          strokeDasharray="2 3"
                          strokeWidth={1.1}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="seasonalMedianPct"
                          name={isId ? `Median Musiman (${windowKey})` : `Seasonal Median (${windowKey})`}
                          stroke="var(--accent-phi)"
                          strokeDasharray="5 4"
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="ytdPct"
                          name={isId ? `YTD ${activeSlice.currentYear}` : `${activeSlice.currentYear} YTD`}
                          stroke={theme === "dark" ? "#60a5fa" : "#1d4ed8"}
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
                  const isCurrentQ = q.quarter === kpiStats.currentQuarter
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
                        <span className="font-mono-num text-xs font-bold text-foreground">
                          {q.label}
                        </span>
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
                              : q.medianPct >= 0
                                ? "var(--semantic-profit)"
                                : "var(--semantic-loss)"
                        }}
                      >
                        {q.medianPct !== null ? `${formatSigned(q.medianPct, 2)}%` : "—"}
                      </div>

                      <div className="font-mono-num space-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                        <div className="flex justify-between">
                          <span>{isId ? "Rata-rata" : "Mean"}</span>
                          <span className="text-foreground">
                            {q.meanPct !== null ? `${formatSigned(q.meanPct, 2)}%` : "—"}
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

          <Card>
            <CardHeader>
              <div className="space-y-0.5">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <GridFour size={16} className="text-[var(--accent-phi)]" />
                  <span>
                    {isId
                      ? `Peta Panas Musiman 12 Bulan × 14 Aset (${windowKey})`
                      : `12-Month × 14-Asset Seasonality Heatmap (${windowKey})`}
                  </span>
                </CardTitle>
                <CardDescription>
                  {isId
                    ? "Klik baris aset mana saja untuk menyorot grafik jalur YTD dan kuartalan. Kolom berbingkai emas menunjukkan bulan berjalan."
                    : "Click any asset row to focus its YTD trajectory and quarterly breakdown. Gold-highlighted column marks the current calendar month."}
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-mono-num text-[10px]">
                {isId ? "Median % · Win Rate %" : "Median % · Win Rate %"}
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-separate border-spacing-0.5 text-[10px]">
                  <thead>
                    <tr className="font-mono-num text-[var(--ink-muted)]">
                      <th className="sticky left-0 z-10 bg-card px-2 py-1.5 text-left font-semibold">
                        {isId ? "Aset" : "Asset"}
                      </th>
                      {monthHeaders.map((mLabel, idx) => {
                        const isCurr = idx + 1 === currentMonthIdx
                        return (
                          <th
                            key={mLabel}
                            className={cn(
                              "rounded-[3px] px-1.5 py-1.5 text-center font-semibold",
                              isCurr &&
                                "bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                            )}
                          >
                            {mLabel}
                          </th>
                        )
                      })}
                      <th className="px-2 py-1.5 text-right font-semibold">YTD</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num">
                    {assetSymbols.map((sym) => {
                      const entry = bundle.assets[sym]
                      if (!entry) return null
                      const slice = entry.windows[windowKey]
                      const isActiveRow = activeAsset.symbol === sym
                      return (
                        <tr
                          key={sym}
                          onClick={() => handleSelectAsset(sym)}
                          className={cn(
                            "cursor-pointer transition-colors",
                            isActiveRow && "bg-[var(--accent-phi-soft)]/25"
                          )}
                        >
                          <td
                            className={cn(
                              "sticky left-0 z-10 bg-card px-2 py-1.5 font-semibold whitespace-nowrap",
                              isActiveRow
                                ? "text-[var(--accent-phi)]"
                                : "text-foreground hover:text-[var(--accent-phi)]"
                            )}
                          >
                            <div>{sym}</div>
                            <div className="text-[9px] font-normal text-[var(--ink-muted)]">
                              {ASSET_SHORT_NAMES[sym] ?? entry.name}
                            </div>
                          </td>
                          {monthHeaders.map((mLabel, idx) => {
                            const mObj = slice?.months.find((m) => m.month === idx + 1)
                            const med = mObj?.medianPct ?? null
                            const wr = mObj?.winRatePct ?? null
                            const isCurr = idx + 1 === currentMonthIdx
                            const style = getHeatmapCellStyle(med, theme, 4.5)
                            return (
                              <td
                                key={`${sym}-${mLabel}`}
                                title={`${sym} ${mLabel}: Median ${med !== null ? `${formatSigned(med, 2)}%` : "—"}, Win Rate ${wr !== null ? `${formatNumber(wr, 0)}%` : "—"} (n=${mObj?.nYears ?? 0})`}
                                className={cn(
                                  "rounded-[3px] px-1 py-1 text-center",
                                  isCurr && "ring-1 ring-[var(--accent-phi)]"
                                )}
                                style={style}
                              >
                                <div className="font-semibold">
                                  {med !== null ? `${formatSigned(med, 1)}%` : "—"}
                                </div>
                                <div className="text-[9px] opacity-80">
                                  {wr !== null ? `${formatNumber(wr, 0)}%` : ""}
                                </div>
                              </td>
                            )
                          })}
                          <td
                            className="px-2 py-1.5 text-right font-semibold whitespace-nowrap"
                            style={{
                              color:
                                entry.ytdCurrentPct === null
                                  ? "var(--ink-muted)"
                                  : entry.ytdCurrentPct >= 0
                                    ? "var(--semantic-profit)"
                                    : "var(--semantic-loss)"
                            }}
                          >
                            {entry.ytdCurrentPct !== null
                              ? `${formatSigned(entry.ytdCurrentPct, 1)}%`
                              : "—"}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
