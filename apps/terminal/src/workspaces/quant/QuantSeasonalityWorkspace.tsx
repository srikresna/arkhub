import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, ArrowSquareOut, Info, TrendDown, TrendUp } from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import {
  watchApi,
  type QuantSeasonalityAssetEntry,
  type QuantSeasonalityWindowKey,
  type QuantSeasonalityWindowSlice
} from "@/lib/api"
import { formatNumber, formatTimestamp } from "@/lib/format"
import { buildSeasonalityReceipt } from "@/lib/auditReceipts"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { AuditExportMenu, AuditMathButton } from "@/components/AuditExportMenu"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatSignedPct } from "./quantUiHelpers"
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

function formatSignedPp(val: number | null | undefined, digits = 2): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  const clean = Math.abs(val) < 0.005 ? 0 : val
  if (clean === 0) return `${(0).toFixed(digits)} pp`
  return `${clean > 0 ? "+" : ""}${clean.toFixed(digits)} pp`
}

export function resolveSeasonalitySampleYears(
  slice: QuantSeasonalityWindowSlice | null | undefined,
  asset: QuantSeasonalityAssetEntry | null | undefined,
  windowKey: QuantSeasonalityWindowKey
): number {
  if (!slice) return 0
  const base = typeof slice.nYears === "number" && Number.isFinite(slice.nYears) ? slice.nYears : 0
  if (windowKey === "ALL") {
    const maxMonthYears = slice.months.reduce(
      (acc, m) => Math.max(acc, typeof m.nYears === "number" && Number.isFinite(m.nYears) ? m.nYears : 0),
      0
    )
    const maxQuarterYears = slice.quarters.reduce(
      (acc, q) => Math.max(acc, typeof q.nYears === "number" && Number.isFinite(q.nYears) ? q.nYears : 0),
      0
    )
    const total = typeof asset?.nTotalYears === "number" && Number.isFinite(asset.nTotalYears) ? asset.nTotalYears : 0
    return Math.max(base, maxMonthYears, maxQuarterYears, total)
  }
  return base
}

export function QuantSeasonalityWorkspace() {
  const {
    locale,
    timezone,
    theme,
    uiMode,
    activeSymbol,
    setActiveSymbol,
    openAssetDeepDive,
    openSeriesProvenance
  } = useTerminal()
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

  const rawActiveSlice = activeAsset?.windows[windowKey] ?? null
  const displayYears = useMemo(
    () => resolveSeasonalitySampleYears(rawActiveSlice, activeAsset, windowKey),
    [rawActiveSlice, activeAsset, windowKey]
  )
  const activeSlice = useMemo(
    () => (rawActiveSlice ? { ...rawActiveSlice, nYears: displayYears } : null),
    [rawActiveSlice, displayYears]
  )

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
            <Badge variant="phi">
              {activeSlice ? `${windowKey} · ${displayYears}Y` : windowKey}
            </Badge>
            <GlossaryTerm
              termKey="market_seasonality"
              label={isId ? "Definisi Musiman" : "Seasonality Guide"}
              className="text-xs"
            />
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId ? (
              <>
                Bandingkan pola{" "}
                <GlossaryTerm termKey="market_seasonality" label="musiman bulanan & kuartalan" />{" "}
                lintas {assetSymbols.length} aset serta pantau posisi YTD tahun berjalan terhadap
                median musiman dan rentang P25–P75.
              </>
            ) : (
              <>
                Compare historical{" "}
                <GlossaryTerm termKey="market_seasonality" label="monthly and quarterly seasonality" />{" "}
                across all {assetSymbols.length} markets and track current-year YTD trajectory
                against seasonal medians and P25–P75 bands.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {workbenchQuery.data?.seasonalityAsOfUtc && (
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {isId ? "Pembaruan" : "Updated"}{" "}
              {formatTimestamp(workbenchQuery.data.seasonalityAsOfUtc, timezone)}
            </span>
          )}
          {activeAsset && (
            <button
              type="button"
              onClick={() => openAssetDeepDive(activeAsset.symbol)}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/35 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
            >
              <span>
                {isId ? `Analisis ${activeAsset.symbol} →` : `Analyze ${activeAsset.symbol} →`}
              </span>
              <ArrowRight size={11} aria-hidden="true" />
            </button>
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

      {uiMode === "beginner" && (
        <div className="flex items-start gap-2.5 rounded-[6px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/35 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          <Info size={16} className="mt-0.5 shrink-0 text-[var(--accent-phi)]" />
          <div className="space-y-0.5">
            <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {isId ? "Panduan Mode Pemula · Musiman Pasar" : "Beginner Guide · Market Seasonality"}
            </div>
            <p>
              {isId
                ? "Musiman menunjukkan kecenderungan historis pergerakan aset pada bulan dan kuartal tertentu, bukan jaminan arah. Bandingkan garis YTD aktual terhadap pita median musiman (P25–P75), cek jumlah tahun sampel (nY) per aset, dan klik kartu KPI untuk melihat sumber seri harga."
                : "Seasonality summarizes recurring calendar tendencies by month and quarter, not guaranteed outcomes. Compare the live YTD path against the historical median and P25–P75 band, check sample depth (nY) per asset, and click any KPI card to inspect the underlying price series provenance."}
            </p>
          </div>
        </div>
      )}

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
            <button
              type="button"
              onClick={() => openSeriesProvenance(`PRICE:${activeAsset.symbol}`)}
              className="cursor-pointer rounded-[6px] border border-border bg-card p-3 text-left transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? `YTD ${activeSlice.currentYear}` : `${activeSlice.currentYear} YTD`}
              </div>
              <div
                className="font-mono-num mt-1 text-xl font-semibold"
                style={{
                  color:
                    activeSlice.ytdCurrentPct === null
                      ? "var(--ink-muted)"
                      : activeSlice.ytdCurrentPct > 0
                        ? "var(--semantic-profit)"
                        : activeSlice.ytdCurrentPct < 0
                          ? "var(--semantic-loss)"
                          : "var(--ink-secondary)"
                }}
              >
                {formatSignedPct(activeSlice.ytdCurrentPct, 2)}
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {activeAsset.symbol} · {activeSlice.nYears}Y
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance(`PRICE:${activeAsset.symbol}`)}
              className="cursor-pointer rounded-[6px] border border-border bg-card p-3 text-left transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                {isId ? `Median Musiman (${windowKey})` : `Seasonal Median (${windowKey})`}
              </div>
              <div
                className="font-mono-num mt-1 text-xl font-semibold"
                style={{
                  color:
                    activeSlice.seasonalYtdMedianPct === null
                      ? "var(--ink-muted)"
                      : activeSlice.seasonalYtdMedianPct > 0
                        ? "var(--semantic-profit)"
                        : activeSlice.seasonalYtdMedianPct < 0
                          ? "var(--semantic-loss)"
                          : "var(--ink-secondary)"
                }}
              >
                {formatSignedPct(activeSlice.seasonalYtdMedianPct, 2)}
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {isId ? "Posisi tanggal YTD setara" : "Matched YTD calendar point"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance(`PRICE:${activeAsset.symbol}`)}
              className="cursor-pointer rounded-[6px] border border-border bg-card p-3 text-left transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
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
                        : Math.abs(kpiStats.deltaVsSeasonal) < 0.005
                          ? "var(--ink-secondary)"
                          : kpiStats.deltaVsSeasonal > 0
                            ? "var(--semantic-profit)"
                            : "var(--semantic-loss)"
                  }}
                >
                  {formatSignedPp(kpiStats.deltaVsSeasonal, 2)}
                </span>
              </div>
              <div className="mt-0.5">
                {kpiStats.deltaVsSeasonal !== null && (
                  <Badge
                    variant={
                      Math.abs(kpiStats.deltaVsSeasonal) < 0.005
                        ? "secondary"
                        : kpiStats.deltaVsSeasonal > 0
                          ? "profit"
                          : "loss"
                    }
                    className="text-[9px]"
                  >
                    {Math.abs(kpiStats.deltaVsSeasonal) < 0.005
                      ? isId
                        ? "Sejalan Musiman"
                        : "In-Line with Seasonal"
                      : kpiStats.deltaVsSeasonal > 0
                        ? isId
                          ? "Unggul Musiman"
                          : "Ahead of Seasonal"
                        : isId
                          ? "Tertinggal Musiman"
                          : "Behind Seasonal"}
                  </Badge>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance(`PRICE:${activeAsset.symbol}`)}
              className="cursor-pointer rounded-[6px] border border-border bg-card p-3 text-left transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]"
            >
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
                    {formatSignedPct(kpiStats.bestMonth?.medianPct, 2)}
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
                    {formatSignedPct(kpiStats.worstMonth?.medianPct, 2)}
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openSeriesProvenance(`PRICE:${activeAsset.symbol}`)}
              className="col-span-2 cursor-pointer rounded-[6px] border border-border bg-card p-3 text-left transition-colors hover:border-[var(--accent-phi)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)] lg:col-span-1"
            >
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
                      kpiStats.currentMonthObj?.medianPct === null ||
                      kpiStats.currentMonthObj?.medianPct === undefined
                        ? "var(--ink-muted)"
                        : kpiStats.currentMonthObj.medianPct > 0
                          ? "var(--semantic-profit)"
                          : kpiStats.currentMonthObj.medianPct < 0
                            ? "var(--semantic-loss)"
                            : "var(--ink-secondary)"
                  }}
                >
                  {formatSignedPct(kpiStats.currentMonthObj?.medianPct, 2)}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">
                {isId ? "Win Rate · Median Historis" : "Win Rate · Historical Median"}
              </div>
            </button>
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
