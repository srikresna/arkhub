import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowSquareOut,
  ChartBar,
  Clock,
  Info,
  Pulse,
  Scales
} from "@phosphor-icons/react"
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { api, type EconomicNewsEvent, type EconomicNewsHistoryPoint } from "../lib/api"
import { cn } from "../lib/cn"
import { getWatchUrl } from "../lib/watchUrl"
import {
  Badge,
  Modal,
  SkeletonRows,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "./ui/Primitives"

const WIB_STAMP_FMT = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "short",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

const NY_TIME_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

function formatWibStamp(dateIso: string): string {
  return WIB_STAMP_FMT.format(new Date(dateIso))
}

function formatNyClock(dateIso: string): string {
  return NY_TIME_FMT.format(new Date(dateIso))
}

function statusTextClass(status: "better" | "worse" | "inline" | null | undefined): string {
  if (status === "better") return "text-[var(--semantic-profit)]"
  if (status === "worse") return "text-[var(--semantic-loss)]"
  return "text-[var(--ink-primary)]"
}

function HistoryChartTooltip({
  active,
  payload,
  isId
}: {
  active?: boolean
  payload?: Array<{ payload: EconomicNewsHistoryPoint }>
  isId: boolean
}) {
  if (!active || !payload || payload.length === 0) return null
  const pt = payload[0]?.payload
  if (!pt) return null

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs shadow-lg">
      <p className="font-mono-num font-semibold text-[var(--ink-primary)]">
        {pt.dateLabel}
        {pt.period ? ` · ${pt.period}` : ""}
      </p>
      {pt.isUpcoming ? (
        <p className="mt-1 text-[11px] font-medium text-[var(--accent-phi)]">
          {isId ? "Jadwal Berikutnya (Konsensus)" : "Upcoming Release (Consensus)"}
        </p>
      ) : null}
      <div className="mt-1.5 space-y-1 font-mono-num text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--ink-muted)]">Actual</span>
          <span className={cn("font-semibold", statusTextClass(pt.status))}>
            {pt.actualFormatted ?? "-"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--ink-muted)]">Forecast</span>
          <span className="text-[var(--ink-primary)]">{pt.forecastFormatted ?? "-"}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--ink-muted)]">Previous</span>
          <span className="text-[var(--ink-secondary)]">{pt.previousFormatted ?? "-"}</span>
        </div>
        {pt.surpriseFormatted ? (
          <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-1">
            <span className="text-[var(--ink-muted)]">Surprise</span>
            <span className={cn("font-semibold", statusTextClass(pt.status))}>
              {pt.surpriseFormatted}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function NewsDetailModal({
  event,
  onClose,
  isId
}: {
  event: EconomicNewsEvent | null
  onClose: () => void
  isId: boolean
}) {
  const historyQuery = useQuery({
    queryKey: [
      "market",
      "news",
      "history",
      event?.country ?? "",
      event?.title ?? "",
      event?.timestampMs ?? 0
    ],
    queryFn: () =>
      api.market.newsHistory({
        title: event!.title,
        country: event!.country,
        timestampMs: event!.timestampMs,
        forecast: event!.forecast,
        previous: event!.previous
      }),
    enabled: Boolean(event),
    staleTime: 15 * 60_000
  })

  const data = historyQuery.data
  const history = data?.history
  const points = useMemo(() => history?.points ?? [], [history?.points])
  const reversedReleases = useMemo(
    () => [...points].filter((p) => !p.isUpcoming).reverse(),
    [points]
  )

  const crossesZero = useMemo(() => {
    let hasNeg = false
    let hasPos = false
    for (const pt of points) {
      for (const v of [pt.actual, pt.forecast]) {
        if (typeof v !== "number") continue
        if (v < 0) hasNeg = true
        if (v > 0) hasPos = true
      }
    }
    return hasNeg && hasPos
  }, [points])

  const impactTone =
    event?.impact === "High" ? "loss" : event?.impact === "Medium" ? "phi" : "neutral"

  return (
    <Modal
      open={Boolean(event)}
      onClose={onClose}
      title={event ? `${event.country} · ${event.title}` : ""}
      maxWidth="sm:max-w-3xl"
    >
      {event ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={impactTone} className="font-mono-num">
                {event.impact.toUpperCase()} IMPACT
              </Badge>
              <Badge tone="neutral" className="font-mono-num">
                {event.country}
              </Badge>
              {history?.category ? (
                <Badge tone="neutral">{history.category}</Badge>
              ) : null}
            </div>
            <div className="font-mono-num flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
              <Clock size={14} aria-hidden="true" />
              <span>{formatWibStamp(event.dateIso)} WIB</span>
              <span className="text-[var(--ink-muted)]">·</span>
              <span className="text-[var(--ink-muted)]">{formatNyClock(event.dateIso)} NY</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
              <p className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                Actual
              </p>
              <p
                className={cn(
                  "font-mono-num mt-1 text-lg font-semibold",
                  event.actual ? statusTextClass(event.actualStatus) : "text-[var(--ink-muted)]"
                )}
              >
                {event.actual ?? "-"}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
              <p className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                Forecast
              </p>
              <p className="font-mono-num mt-1 text-lg font-semibold text-[var(--ink-primary)]">
                {event.forecast ?? "-"}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
              <p className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                Previous
              </p>
              <p className="font-mono-num mt-1 text-lg font-semibold text-[var(--ink-secondary)]">
                {event.previous ?? "-"}
              </p>
            </div>
          </div>

          {historyQuery.isLoading ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <SkeletonRows
                rows={4}
                label={
                  isId
                    ? "Memuat riwayat chart 12 bulan & analisis dampak..."
                    : "Loading 12-month release chart & impact analysis..."
                }
              />
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <Scales
                      size={16}
                      className="mt-0.5 shrink-0 text-[var(--accent-phi)]"
                      aria-hidden="true"
                    />
                    <div className="space-y-0.5">
                      <p className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                        {isId ? "Arah Dampak ke Mata Uang" : "Currency Impact Rule"}
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--ink-primary)]">
                        {isId
                          ? history?.impactRuleId ??
                            `Actual > Forecast umumnya bullish untuk ${event.country}.`
                          : history?.impactRuleEn ??
                            `Actual > Forecast is typically bullish for ${event.country}.`}
                      </p>
                    </div>
                  </div>
                  {history?.source ? (
                    history.sourceUrl ? (
                      <a
                        href={history.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-phi)] hover:underline"
                      >
                        <span>{history.source}</span>
                        <ArrowSquareOut size={12} aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-[var(--ink-muted)]">{history.source}</span>
                    )
                  ) : null}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ChartBar
                      size={16}
                      className="text-[var(--accent-phi)]"
                      aria-hidden="true"
                    />
                    <h3 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-primary)] uppercase">
                      {isId
                        ? "Riwayat Aktual vs Forecast (12 Bulan)"
                        : "Historical Actual vs Forecast (12M)"}
                    </h3>
                  </div>
                  <div className="font-mono-num flex flex-wrap items-center gap-3 text-[10px] text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[var(--semantic-profit)]" />
                      Beat
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[var(--semantic-loss)]" />
                      Miss
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[var(--accent-phi)]" />
                      In-Line
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-0.5 w-3 bg-[var(--ink-primary)]" />
                      Forecast
                    </span>
                  </div>
                </div>

                {points.length > 0 ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={points}
                        margin={{ top: 10, right: 12, left: -8, bottom: 4 }}
                      >
                        <CartesianGrid
                          stroke="var(--border-subtle)"
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="dateLabel"
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          tickLine={false}
                          axisLine={{ stroke: "var(--border-subtle)" }}
                          minTickGap={16}
                        />
                        <YAxis
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          tickLine={false}
                          axisLine={false}
                          width={48}
                        />
                        {crossesZero ? (
                          <ReferenceLine y={0} stroke="var(--border-strong)" strokeWidth={1} />
                        ) : null}
                        <Tooltip content={<HistoryChartTooltip isId={isId} />} />
                        <Bar
                          dataKey="actual"
                          maxBarSize={24}
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        >
                          {points.map((pt, idx) => (
                            <Cell
                              key={`${pt.dateIso}_${idx}`}
                              fill={
                                pt.status === "better"
                                  ? "var(--semantic-profit)"
                                  : pt.status === "worse"
                                    ? "var(--semantic-loss)"
                                    : "var(--accent-phi)"
                              }
                              fillOpacity={0.85}
                            />
                          ))}
                        </Bar>
                        <Line
                          type="monotone"
                          dataKey="forecast"
                          stroke="var(--ink-primary)"
                          strokeWidth={1.75}
                          strokeDasharray="4 3"
                          connectNulls
                          dot={{
                            r: 3,
                            fill: "var(--bg-surface)",
                            stroke: "var(--ink-primary)",
                            strokeWidth: 1.5
                          }}
                          activeDot={{
                            r: 4.5,
                            fill: "var(--accent-phi)",
                            stroke: "var(--bg-surface)",
                            strokeWidth: 1.5
                          }}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-[var(--border-subtle)] px-4 py-8 text-center text-xs text-[var(--ink-muted)]">
                    {isId
                      ? "Event ini (seperti pidato, hari libur, atau rilis non-numerik) tidak memiliki seri chart historis numerik."
                      : "This event (such as speeches, bank holidays, or qualitative releases) does not have a numeric historical series."}
                  </div>
                )}

                {history && history.stats.releaseCount > 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--border-subtle)] pt-3.5 sm:grid-cols-4">
                    <div>
                      <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        Beat / Miss / Line
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs font-semibold">
                        <span className="text-[var(--semantic-profit)]">
                          {history.stats.beatCount}
                        </span>
                        <span className="text-[var(--ink-muted)]"> / </span>
                        <span className="text-[var(--semantic-loss)]">
                          {history.stats.missCount}
                        </span>
                        <span className="text-[var(--ink-muted)]"> / </span>
                        <span className="text-[var(--ink-secondary)]">
                          {history.stats.inlineCount}
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        Avg Surprise
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                        {history.stats.avgSurpriseFormatted ?? "-"}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Rentang 1Y" : "1Y Range"}
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                        {history.stats.minActualFormatted && history.stats.maxActualFormatted
                          ? `${history.stats.minActualFormatted} → ${history.stats.maxActualFormatted}`
                          : "-"}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Rilis Terakhir" : "Latest Print"}
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                        {history.stats.latestActualFormatted ?? "-"}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              {data && (data.watchImpactAssets.length > 0 || data.affectedSymbols.length > 0) ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Pulse size={15} className="text-[var(--accent-phi)]" aria-hidden="true" />
                      <h3 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-primary)] uppercase">
                        {data.watchImpactAssets.length > 0
                          ? isId
                            ? "Aset Terdampak · ΦARK Watch Impact"
                            : "Affected Assets · ΦARK Watch Impact"
                          : isId
                            ? "Pair & Aset Terdampak"
                            : "Affected Pairs & Assets"}
                      </h3>
                    </div>
                    <a
                      href={getWatchUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[var(--accent-phi)] hover:underline"
                    >
                      <span>{isId ? "Buka ΦARK Watch" : "Open ΦARK Watch"}</span>
                      <ArrowSquareOut size={12} aria-hidden="true" />
                    </a>
                  </div>

                  {data.watchImpactAssets.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-3">
                      {data.watchImpactAssets.map((asset) => {
                        const tone =
                          asset.verdict === "TAILWIND"
                            ? "profit"
                            : asset.verdict === "HEADWIND"
                              ? "loss"
                              : "neutral"
                        return (
                          <a
                            key={asset.symbol}
                            href={getWatchUrl(`/?page=impact&symbol=${encodeURIComponent(asset.symbol)}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 transition-colors hover:border-[var(--accent-phi)]/60"
                          >
                            <div className="min-w-0">
                              <p className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                                {asset.symbol}
                              </p>
                              <p className="truncate text-[10px] text-[var(--ink-muted)]">
                                {asset.name}
                              </p>
                            </div>
                            <div className="text-right">
                              <Badge tone={tone} className="font-mono-num text-[10px]">
                                {asset.score > 0 ? `+${asset.score.toFixed(2)}` : asset.score.toFixed(2)}
                              </Badge>
                              {asset.chg1dPct !== null ? (
                                <p
                                  className={cn(
                                    "font-mono-num mt-0.5 text-[10px]",
                                    asset.chg1dPct >= 0
                                      ? "text-[var(--semantic-profit)]"
                                      : "text-[var(--semantic-loss)]"
                                  )}
                                >
                                  {asset.chg1dPct >= 0 ? "+" : ""}
                                  {asset.chg1dPct.toFixed(2)}%
                                </p>
                              ) : null}
                            </div>
                          </a>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {data.affectedSymbols.map((sym) => (
                        <Badge key={sym} tone="neutral" className="font-mono-num">
                          {sym}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {history?.description ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <div className="mb-1.5 flex items-center gap-2">
                    <Info size={15} className="text-[var(--ink-muted)]" aria-hidden="true" />
                    <h3 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      {isId ? "Tentang Indikator Ini" : "About This Indicator"}
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {history.description}
                  </p>
                </div>
              ) : null}

              {reversedReleases.length > 0 ? (
                <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                  <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
                    <h3 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-primary)] uppercase">
                      {isId
                        ? `Riwayat Rilis (${reversedReleases.length} terakhir)`
                        : `Release History (Last ${reversedReleases.length})`}
                    </h3>
                  </div>
                  <div className="max-h-60 overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-[var(--border-subtle)] hover:bg-transparent">
                          <TableHead className="px-3.5 py-2 text-[11px]">
                            {isId ? "Tanggal" : "Date"}
                          </TableHead>
                          <TableHead className="px-3.5 py-2 text-[11px]">
                            {isId ? "Periode" : "Period"}
                          </TableHead>
                          <TableHead className="px-3.5 py-2 text-right text-[11px]">Actual</TableHead>
                          <TableHead className="px-3.5 py-2 text-right text-[11px]">
                            Forecast
                          </TableHead>
                          <TableHead className="px-3.5 py-2 text-right text-[11px]">
                            Previous
                          </TableHead>
                          <TableHead className="px-3.5 py-2 text-right text-[11px]">
                            Surprise
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reversedReleases.map((pt, idx) => (
                          <TableRow
                            key={`${pt.dateIso}_${idx}`}
                            className="border-[var(--border-subtle)]"
                          >
                            <TableCell className="px-3.5 py-2 font-mono-num text-xs text-[var(--ink-primary)]">
                              {pt.dateLabel}
                            </TableCell>
                            <TableCell className="px-3.5 py-2 text-xs text-[var(--ink-muted)]">
                              {pt.period ?? "-"}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "px-3.5 py-2 text-right font-mono-num text-xs font-semibold",
                                statusTextClass(pt.status)
                              )}
                            >
                              {pt.actualFormatted ?? "-"}
                            </TableCell>
                            <TableCell className="px-3.5 py-2 text-right font-mono-num text-xs text-[var(--ink-primary)]">
                              {pt.forecastFormatted ?? "-"}
                            </TableCell>
                            <TableCell className="px-3.5 py-2 text-right font-mono-num text-xs text-[var(--ink-muted)]">
                              {pt.previousFormatted ?? "-"}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "px-3.5 py-2 text-right font-mono-num text-xs font-medium",
                                pt.surpriseFormatted
                                  ? statusTextClass(pt.status)
                                  : "text-[var(--ink-muted)]"
                              )}
                            >
                              {pt.surpriseFormatted ?? "-"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </Modal>
  )
}
