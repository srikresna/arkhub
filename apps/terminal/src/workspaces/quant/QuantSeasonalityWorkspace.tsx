import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowSquareOut, TrendDown, TrendUp } from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type QuantSeasonalityAssetEntry,
  type QuantSeasonalityWindowKey
} from "@/lib/api"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { buildSeasonalityReceipt } from "@/lib/auditReceipts"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { QuantSeasonalityCharts } from "./QuantSeasonalityCharts"
import { QuantSeasonalityHeatmap } from "./QuantSeasonalityHeatmap"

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
          {activeAsset && <AuditMathButton receipt={buildSeasonalityReceipt(activeAsset, windowKey)} />}
          {activeAsset && activeSlice && (
            <AuditExportMenu
              title={`${activeAsset.symbol} Seasonality (${windowKey})`}
              formula="MonthlyReturn(y,m) = (Close(y,m)/Close(y,m-1) - 1) * 100"
              csvFilename={`arkwatch-seasonality-${activeAsset.symbol.toLowerCase()}-${windowKey}.csv`}
              csvHeaders={["symbol", "window", "month", "label", "n_years", "win_rate_pct", "median_pct", "mean_pct", "p25_pct", "p75_pct"]}
              csvRows={activeSlice.months.map((m) => [
                activeAsset.symbol,
                windowKey,
                m.month,
                m.label,
                m.nYears,
                m.winRatePct ?? "",
                m.medianPct ?? "",
                m.meanPct ?? "",
                m.p25Pct ?? "",
                m.p75Pct ?? ""
              ])}
              seriesIds={[`PRICE:${activeAsset.symbol}`]}
            />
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

          <QuantSeasonalityCharts
            activeAsset={activeAsset}
            activeSlice={activeSlice}
            windowKey={windowKey}
            currentQuarter={kpiStats.currentQuarter}
            monthHeaders={monthHeaders}
            theme={theme}
            isId={isId}
          />

          <QuantSeasonalityHeatmap
            bundle={bundle}
            assetSymbols={assetSymbols}
            activeSymbol={activeAsset.symbol}
            windowKey={windowKey}
            monthHeaders={monthHeaders}
            currentMonthIdx={currentMonthIdx}
            theme={theme}
            isId={isId}
            onSelectAsset={handleSelectAsset}
          />
        </>
      )}
    </div>
  )
}
