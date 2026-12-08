import { useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { ClockCountdown, WarningCircle } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type {
  QuantIntradayExtendedAsset,
  QuantIntradayExtendedBundle,
  QuantIntradayExtendedEvent
} from "@/lib/api"
import { useChartPalette } from "@/lib/chartPalette"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ChartTooltip, RECHARTS_BAR_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"

const ASSET_ORDER = ["SPY", "QQQ", "GLD", "TLT", "UUP", "FXE", "FXY", "SLV"] as const

function signedCarColor(v: number | null | undefined): string {
  if (!isFiniteNum(v)) return "var(--ink-muted)"
  if (v > 0) return "var(--semantic-profit)"
  if (v < 0) return "var(--semantic-loss)"
  return "var(--ink-secondary)"
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

function inferEventUnit(eventType: string | null | undefined, sampleVal: number | null | undefined): string {
  const up = (eventType ?? "").toUpperCase()
  if (up.includes("CPI") || up.includes("PCE") || up.includes("GDP") || up.includes("RETAIL") || up.includes("UNEMP")) {
    return "%"
  }
  if (up.includes("NFP") || up.includes("PAYROLL") || up.includes("CLAIMS")) {
    return typeof sampleVal === "number" && Math.abs(sampleVal) >= 10 ? "K" : "K"
  }
  if (up.includes("FOMC") || up.includes("RATE") || up.includes("YIELD")) {
    return "bp"
  }
  return ""
}

function formatPctSigned(v: number | null | undefined, digits = 2): string {
  if (!isFiniteNum(v)) return "—"
  return `${formatSigned(v, digits)}%`
}

function statusBadgeVariant(status: string | null | undefined): "profit" | "warn" | "loss" | "secondary" {
  const s = (status ?? "").toUpperCase()
  if (s === "OK" || s === "FRESH" || s === "COMPLETE") return "profit"
  if (s === "PARTIAL" || s === "DEGRADED" || s === "LIMITED") return "warn"
  if (s === "ERROR" || s === "UNAVAILABLE" || s === "EMPTY") return "loss"
  return "secondary"
}

export function resolveIntradayReleaseWindow(eventType: string | null | undefined): {
  readonly timeEt: "08:30 ET" | "14:00 ET"
  readonly sessionId: string
  readonly sessionEn: string
  readonly shortLabel: string
} {
  const up = (eventType ?? "").trim().toUpperCase()
  if (up.includes("FOMC") || up.includes("FED")) {
    return {
      timeEt: "14:00 ET",
      sessionId: "14:00 ET (FOMC · Sesi Reguler)",
      sessionEn: "14:00 ET (FOMC · Regular Session)",
      shortLabel: "14:00 ET"
    }
  }
  return {
    timeEt: "08:30 ET",
    sessionId: "08:30 ET (CPI/NFP · Pra-Pasar)",
    sessionEn: "08:30 ET (CPI/NFP · Extended-Hours)",
    shortLabel: "08:30 ET"
  }
}

export interface QuantIntradayEventDrawerProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly intradayExtended: QuantIntradayExtendedBundle | null | undefined
}

export function QuantIntradayEventDrawer({
  open,
  onOpenChange,
  intradayExtended
}: QuantIntradayEventDrawerProps) {
  const { locale, timezone, theme } = useTerminal()
  const isId = locale === "id"
  const palette = useChartPalette(theme)

  const [eventTypeFilter, setEventTypeFilter] = useState<string>("ALL")
  const [selectedReleaseKey, setSelectedReleaseKey] = useState<string | null>(null)

  const events = useMemo<readonly QuantIntradayExtendedEvent[]>(() => {
    const raw = intradayExtended?.events
    if (!Array.isArray(raw)) return []
    return [...raw].sort((a, b) => b.release_date.localeCompare(a.release_date))
  }, [intradayExtended?.events])

  const availableTypes = useMemo(() => {
    const types = new Set<string>(["CPI", "NFP"])
    for (const ev of events) {
      if (ev.event_type) types.add(ev.event_type.toUpperCase())
    }
    return ["ALL", ...Array.from(types)]
  }, [events])

  const filteredEvents = useMemo(() => {
    if (eventTypeFilter === "ALL") return events
    return events.filter((e) => e.event_type.toUpperCase() === eventTypeFilter)
  }, [events, eventTypeFilter])

  const activeEvent = useMemo(() => {
    if (filteredEvents.length === 0) return null
    if (selectedReleaseKey) {
      const found = filteredEvents.find(
        (e) => `${e.event_type}:${e.release_date}` === selectedReleaseKey
      )
      if (found) return found
    }
    return filteredEvents[0] ?? null
  }, [filteredEvents, selectedReleaseKey])

  const orderedAssets = useMemo<readonly QuantIntradayExtendedAsset[]>(() => {
    const raw = activeEvent?.assets ?? []
    if (raw.length === 0) return []
    const bySym = new Map(raw.map((a) => [a.symbol.toUpperCase(), a]))
    const primary: QuantIntradayExtendedAsset[] = ASSET_ORDER.map(
      (sym) =>
        bySym.get(sym) ?? {
          symbol: sym,
          pre_price: null,
          car_5m_pct: null,
          car_15m_pct: null,
          car_30m_pct: null,
          car_60m_pct: null,
          max_up_pct: null,
          max_down_pct: null,
          bars_count: 0,
          status: "UNAVAILABLE"
        }
    )
    const rest = raw.filter(
      (a) => !ASSET_ORDER.includes(a.symbol.toUpperCase() as (typeof ASSET_ORDER)[number])
    )
    return [...primary, ...rest]
  }, [activeEvent])

  const barChartData = useMemo(() => {
    return orderedAssets
      .filter((a) => a.bars_count > 0 || isFiniteNum(a.car_5m_pct) || isFiniteNum(a.car_60m_pct))
      .map((asset) => ({
        symbol: asset.symbol,
        car5m: asset.car_5m_pct,
        car15m: asset.car_15m_pct,
        car30m: asset.car_30m_pct,
        car60m: asset.car_60m_pct
      }))
  }, [orderedAssets])

  const fomcSplitRows = useMemo(() => {
    if (!activeEvent || !activeEvent.event_type.toUpperCase().includes("FOMC")) return []
    return orderedAssets.filter(
      (a) => isFiniteNum(a.statement_30m_pct) || isFiniteNum(a.presser_30m_pct) || isFiniteNum(a.presser_60m_pct)
    )
  }, [activeEvent, orderedAssets])

  const bundleStatus = intradayExtended?.status ?? "UNAVAILABLE"
  const hasFomcEvents = useMemo(
    () => events.some((ev) => ev.event_type.toUpperCase().includes("FOMC")),
    [events]
  )
  const activeWindow = resolveIntradayReleaseWindow(activeEvent?.event_type)
  const releaseUnit = inferEventUnit(
    activeEvent?.event_type,
    activeEvent?.actual ?? activeEvent?.consensus
  )

  const headerEyebrow =
    eventTypeFilter === "FOMC" || (activeEvent && activeWindow.timeEt === "14:00 ET")
      ? isId
        ? "STUDI EVENT SESI REGULER 14:00 ET (FOMC)"
        : "14:00 ET REGULAR-SESSION EVENT STUDY (FOMC)"
      : hasFomcEvents && eventTypeFilter === "ALL"
        ? isId
          ? "STUDI EVENT INTRADAY · 08:30 ET (CPI/NFP) & 14:00 ET (FOMC)"
          : "INTRADAY EVENT STUDY · 08:30 ET (CPI/NFP) & 14:00 ET (FOMC)"
        : isId
          ? "STUDI EVENT EXTENDED-HOURS 08:30 ET (CPI/NFP)"
          : "08:30 ET EXTENDED-HOURS EVENT STUDY (CPI/NFP)"

  const headerTitle =
    eventTypeFilter === "FOMC" || (activeEvent && activeWindow.timeEt === "14:00 ET")
      ? isId
        ? "Reaksi Intraday 14:00 ET (FOMC)"
        : "14:00 ET Intraday Reactions (FOMC)"
      : hasFomcEvents && eventTypeFilter === "ALL"
        ? isId
          ? "Reaksi Intraday 08:30 ET (CPI/NFP) vs 14:00 ET (FOMC)"
          : "Intraday Reactions: 08:30 ET (CPI/NFP) vs 14:00 ET (FOMC)"
        : isId
          ? "Reaksi Intraday 08:30 ET (CPI & NFP)"
          : "08:30 ET Intraday Reactions (CPI & NFP)"

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="h-dvh max-h-dvh w-full max-w-full overflow-hidden p-0 sm:max-w-3xl">
        <SheetHeader className="sticky top-0 shrink-0 border-b border-border bg-card py-3.5 pl-4 pr-14 sm:py-4 sm:pl-5 sm:pr-14">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="font-mono-num flex items-center gap-1.5 text-[10px] tracking-wider text-[var(--accent-phi)] uppercase">
                <ClockCountdown size={12} className="shrink-0" />
                <span className="truncate">{headerEyebrow}</span>
              </div>
              <SheetTitle className="mt-0.5 text-base font-semibold">
                {headerTitle}
              </SheetTitle>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              <Badge variant={statusBadgeVariant(bundleStatus)}>{bundleStatus.toUpperCase()}</Badge>
              {intradayExtended?.as_of_utc && (
                <span className="font-mono-num text-[10px] whitespace-nowrap text-[var(--ink-muted)]">
                  {formatTimestamp(intradayExtended.as_of_utc, timezone)}
                </span>
              )}
            </div>
          </div>
        </SheetHeader>

        <div className="min-w-0 flex-1 space-y-4 overflow-y-auto p-4 text-xs sm:p-5">
          {!intradayExtended || events.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-[6px] border border-border bg-secondary/30 p-8 text-center">
              <WarningCircle size={24} className="text-[var(--semantic-warn)]" />
              <div className="text-sm font-semibold text-foreground">
                {isId
                  ? "Data reaksi intraday 08:30 ET (CPI/NFP) & 14:00 ET (FOMC) belum tersedia"
                  : "Intraday reaction data for 08:30 ET (CPI/NFP) & 14:00 ET (FOMC) unavailable"}
              </div>
              <p className="max-w-md text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {isId
                  ? "Penyebab: arsip bar intraday 5m/15m/30m/60m untuk jendela 08:30 ET (CPI/NFP pra-pasar) dan 14:00 ET (FOMC sesi reguler) pada 8 ETF (SPY, QQQ, GLD, TLT, UUP, FXE, FXY, SLV) belum terisi. Langkah lanjut: gunakan grafik CAR harian (D0/D+1/D+5) pada panel Studi Event Makro."
                  : "Cause: 5m/15m/30m/60m intraday bars for 08:30 ET (CPI/NFP extended-hours) and 14:00 ET (FOMC regular session) across 8 ETFs (SPY, QQQ, GLD, TLT, UUP, FXE, FXY, SLV) are not populated yet. Next step: use the daily CAR chart (D0/D+1/D+5) in the Macro Event-Study panel."}
              </p>
              <Badge variant="outline" className="font-mono-num text-[10px]">
                {isId ? "Status" : "Status"}: {bundleStatus}
              </Badge>
            </div>
          ) : (
            <>
              <div className="space-y-2.5 rounded-[6px] border border-border bg-secondary/25 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId
                      ? "Pilih Rilis Makro (08:30 ET CPI/NFP · 14:00 ET FOMC)"
                      : "Select Macro Release (08:30 ET CPI/NFP · 14:00 ET FOMC)"}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {availableTypes.map((typeKey) => (
                      <button
                        key={typeKey}
                        type="button"
                        onClick={() => {
                          setEventTypeFilter(typeKey)
                          setSelectedReleaseKey(null)
                        }}
                        className={cn(
                          "font-mono-num min-h-[36px] cursor-pointer rounded-[4px] border px-2.5 py-1 text-[10px] font-semibold transition-colors sm:min-h-0 sm:py-0.5",
                          eventTypeFilter === typeKey
                            ? "border-[var(--accent-phi)] bg-[var(--accent-phi)] text-[var(--accent-phi-ink)]"
                            : "border-border bg-card text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        {typeKey === "ALL" ? (isId ? "SEMUA" : "ALL") : typeKey}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredEvents.length === 0 ? (
                  <div className="py-2 text-[11px] text-[var(--ink-muted)]">
                    {isId
                      ? "Belum ada rilis untuk kategori event terpilih."
                      : "No releases recorded for the selected event type."}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {filteredEvents.map((ev) => {
                      const key = `${ev.event_type}:${ev.release_date}`
                      const isSelected =
                        activeEvent !== null &&
                        `${activeEvent.event_type}:${activeEvent.release_date}` === key
                      const winMeta = resolveIntradayReleaseWindow(ev.event_type)
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSelectedReleaseKey(key)}
                          className={cn(
                            "font-mono-num flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11px] transition-colors sm:min-h-0",
                            isSelected
                              ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/45 font-semibold text-foreground"
                              : "border-border bg-card text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                          )}
                        >
                          <Badge variant={winMeta.timeEt === "14:00 ET" ? "warn" : "phi"} className="text-[9px]">
                            {ev.event_type} · {winMeta.shortLabel}
                          </Badge>
                          <span>{ev.release_date}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {activeEvent && (
                <>
                  <div className="font-mono-num grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Rilis" : "Release"}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {activeEvent.event_type} · {activeEvent.release_date}
                      </div>
                      <div className="text-[9px] text-[var(--accent-phi)]">
                        {isId ? activeWindow.sessionId : activeWindow.sessionEn}
                      </div>
                    </div>
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Aktual" : "Actual"}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {isFiniteNum(activeEvent.actual)
                          ? `${formatNumber(activeEvent.actual, 2)}${releaseUnit}`
                          : "—"}
                      </div>
                    </div>
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Konsensus" : "Consensus"}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {isFiniteNum(activeEvent.consensus)
                          ? `${formatNumber(activeEvent.consensus, 2)}${releaseUnit}`
                          : "—"}
                      </div>
                    </div>
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Kejutan (Surprise)" : "Surprise"}
                      </div>
                      <div
                        className="mt-0.5 text-sm font-semibold"
                        style={{
                          color: isFiniteNum(activeEvent.surprise)
                            ? activeEvent.surprise !== 0
                              ? "var(--accent-phi)"
                              : "var(--ink-secondary)"
                            : "var(--ink-muted)"
                        }}
                      >
                        {isFiniteNum(activeEvent.surprise)
                          ? `${formatSigned(activeEvent.surprise, 2)}${releaseUnit}`
                          : "—"}
                      </div>
                      <div className="text-[9px] text-[var(--ink-muted)]">
                        {isId ? "+ = di atas konsensus" : "+ = above consensus"}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-[6px] border border-border bg-card p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-foreground">
                        {isId
                          ? "CAR Intraday 5m / 15m / 30m / 60m Pasca-Rilis (%)"
                          : "Post-Release Intraday CAR: 5m / 15m / 30m / 60m (%)"}
                      </div>
                      <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        SPY · QQQ · GLD · TLT · UUP · FXE · FXY · SLV
                      </span>
                    </div>

                    {barChartData.length > 0 ? (
                      <div className="w-full overflow-x-auto pb-1">
                        <div className="h-60" style={{ minWidth: Math.max(460, barChartData.length * 64) }}>
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={barChartData}
                              margin={{ top: 8, right: 12, left: -6, bottom: 2 }}
                            >
                              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                              <XAxis
                                dataKey="symbol"
                                tick={{ fill: "var(--ink-secondary)", fontSize: 11 }}
                              />
                              <YAxis
                                tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                                tickFormatter={(v) => `${v}%`}
                                width={46}
                              />
                              <Tooltip
                                content={
                                  <ChartTooltip
                                    valueFormatter={(v) =>
                                      typeof v === "number" ? `${formatSigned(v, 2)}%` : String(v)
                                    }
                                  />
                                }
                                cursor={RECHARTS_BAR_CURSOR}
                              />
                              <Legend wrapperStyle={{ fontSize: 11 }} />
                              <ReferenceLine y={0} stroke="var(--border-strong)" />
                              <Bar dataKey="car5m" name="5m (%)" fill={palette.blue} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                              <Bar dataKey="car15m" name="15m (%)" fill={palette.cyan} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                              <Bar dataKey="car30m" name="30m (%)" fill={palette.gold} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                              <Bar dataKey="car60m" name="60m (%)" fill={palette.violet} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-44 items-center justify-center text-xs text-[var(--ink-muted)]">
                        {isId
                          ? "Tidak ada data aset intraday untuk rilis ini."
                          : "No intraday asset data available for this release."}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      {isId
                        ? "Baseline Pra-Rilis, CAR & Ekskursi Max Up / Max Down"
                        : "Pre-Release Baseline, CAR & Max Up / Max Down Excursions"}
                    </div>

                    <div className="overflow-x-auto rounded-[6px] border border-border">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-border bg-secondary/60 text-[10px] text-[var(--ink-muted)] uppercase">
                            <th className="px-2.5 py-2">{isId ? "Aset" : "Asset"}</th>
                            <th className="px-2.5 py-2 text-right">
                              {isId ? "Pra-Rilis ($)" : "Pre-Price ($)"}
                            </th>
                            <th className="px-2.5 py-2 text-right">5m (%)</th>
                            <th className="px-2.5 py-2 text-right">15m (%)</th>
                            <th className="px-2.5 py-2 text-right">30m (%)</th>
                            <th className="px-2.5 py-2 text-right">60m (%)</th>
                            <th className="px-2.5 py-2 text-right">Max Up (%)</th>
                            <th className="px-2.5 py-2 text-right">Max Down (%)</th>
                            <th className="px-2.5 py-2 text-right">Bars</th>
                          </tr>
                        </thead>
                        <tbody className="font-mono-num divide-y divide-border/60">
                          {orderedAssets.map((asset) => (
                            <tr key={asset.symbol} className="hover:bg-secondary/20">
                              <td className="px-2.5 py-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-foreground">{asset.symbol}</span>
                                  {asset.status && asset.status.toUpperCase() !== "OK" && (
                                    <Badge variant={statusBadgeVariant(asset.status)} className="text-[9px]">
                                      {asset.status}
                                    </Badge>
                                  )}
                                </div>
                              </td>
                              <td className="px-2.5 py-2 text-right text-foreground">
                                {isFiniteNum(asset.pre_price) ? `$${formatNumber(asset.pre_price, 2)}` : "—"}
                              </td>
                              <td className="px-2.5 py-2 text-right" style={{ color: signedCarColor(asset.car_5m_pct) }}>
                                {formatPctSigned(asset.car_5m_pct)}
                              </td>
                              <td className="px-2.5 py-2 text-right" style={{ color: signedCarColor(asset.car_15m_pct) }}>
                                {formatPctSigned(asset.car_15m_pct)}
                              </td>
                              <td className="px-2.5 py-2 text-right" style={{ color: signedCarColor(asset.car_30m_pct) }}>
                                {formatPctSigned(asset.car_30m_pct)}
                              </td>
                              <td className="px-2.5 py-2 text-right font-semibold" style={{ color: signedCarColor(asset.car_60m_pct) }}>
                                {formatPctSigned(asset.car_60m_pct)}
                              </td>
                              <td className="px-2.5 py-2 text-right font-semibold" style={{ color: isFiniteNum(asset.max_up_pct) && asset.max_up_pct > 0 ? "var(--semantic-profit)" : "var(--ink-muted)" }}>
                                {formatPctSigned(asset.max_up_pct)}
                              </td>
                              <td className="px-2.5 py-2 text-right font-semibold" style={{ color: isFiniteNum(asset.max_down_pct) && asset.max_down_pct < 0 ? "var(--semantic-loss)" : "var(--ink-muted)" }}>
                                {formatPctSigned(asset.max_down_pct)}
                              </td>
                              <td className="px-2.5 py-2 text-right text-[var(--ink-secondary)]">
                                {asset.bars_count}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {fomcSplitRows.length > 0 && (
                    <div className="space-y-2">
                      <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                        <span>{isId ? "Dekomposisi FOMC: Statement (14:00 ET) vs Presser (14:30 ET)" : "FOMC Split: Statement (14:00 ET) vs Presser (14:30 ET)"}</span>
                        <span>{activeEvent.presser_time_et ?? "14:30 ET"}</span>
                      </div>
                      <div className="overflow-x-auto rounded-[6px] border border-border">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-border bg-secondary/60 text-[10px] text-[var(--ink-muted)] uppercase">
                              <th className="px-2.5 py-2">{isId ? "ETF" : "ETF"}</th>
                              <th className="px-2.5 py-2 text-right">Statement 30m (14:00)</th>
                              <th className="px-2.5 py-2 text-right">Presser 30m (14:30)</th>
                              <th className="px-2.5 py-2 text-right">Presser 60m</th>
                              <th className="px-2.5 py-2 text-right">{isId ? "Pembalikan" : "Reversal"}</th>
                            </tr>
                          </thead>
                          <tbody className="font-mono-num divide-y divide-border/60">
                            {fomcSplitRows.map((a) => (
                              <tr key={`fomc-${a.symbol}`} className="hover:bg-secondary/20">
                                <td className="px-2.5 py-1.5 font-semibold text-foreground">{a.symbol}</td>
                                <td className="px-2.5 py-1.5 text-right" style={{ color: signedCarColor(a.statement_30m_pct) }}>
                                  {formatPctSigned(a.statement_30m_pct)}
                                </td>
                                <td className="px-2.5 py-1.5 text-right" style={{ color: signedCarColor(a.presser_30m_pct) }}>
                                  {formatPctSigned(a.presser_30m_pct)}
                                </td>
                                <td className="px-2.5 py-1.5 text-right font-semibold" style={{ color: signedCarColor(a.presser_60m_pct) }}>
                                  {formatPctSigned(a.presser_60m_pct)}
                                </td>
                                <td className="px-2.5 py-1.5 text-right">
                                  {a.presser_reversal === true ? (
                                    <Badge variant="warn" className="text-[9px]">{isId ? "REVERSAL" : "REVERSAL"}</Badge>
                                  ) : a.presser_reversal === false ? (
                                    <Badge variant="outline" className="text-[9px]">{isId ? "SEARAH" : "ALIGNED"}</Badge>
                                  ) : "-"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
