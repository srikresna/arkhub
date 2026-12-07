import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowUpRight,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  PauseCircle,
  TrendDown,
  TrendUp
} from "@phosphor-icons/react"
import { getCurrentPeriodKey, type Locale } from "@phark/shared"
import { api, type CalendarDayBucket } from "../../lib/api"
import { Badge, Button, ErrorState, SkeletonRows } from "../ui/Primitives"
import { MagicCard } from "../magic/MagicPrimitives"
import { cn } from "../../lib/cn"

function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split("-")
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1))
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, "0")
  return `${y}-${m}`
}

function formatMonthLabel(monthKey: string, locale: Locale): string {
  const [yStr, mStr] = monthKey.split("-")
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, 15))
  return d.toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  })
}

function formatSignedUsd(pnl: number): string {
  const abs = Math.abs(pnl).toFixed(0)
  if (pnl > 0) return `+$${abs}`
  if (pnl < 0) return `-$${abs}`
  return `$${abs}`
}

export function TradingCalendarHeatmap({ locale }: { locale: Locale }) {
  const isId = locale === "id"
  const currentMonth = getCurrentPeriodKey("monthly")
  const [monthKey, setMonthKey] = useState(currentMonth)
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null)

  const calendarQuery = useQuery({
    queryKey: ["reviews-ritual", "calendar", monthKey],
    queryFn: () => api.reviewsRitual.calendar(monthKey),
    staleTime: 30_000
  })

  const dayMap = useMemo(() => {
    const map = new Map<string, CalendarDayBucket>()
    for (const d of calendarQuery.data?.days ?? []) {
      map.set(d.dayKey, d)
    }
    return map
  }, [calendarQuery.data?.days])

  const weeks = useMemo(() => {
    const [yStr, mStr] = monthKey.split("-")
    const year = Number(yStr)
    const monthIdx = Number(mStr) - 1
    const firstDay = new Date(Date.UTC(year, monthIdx, 1))
    const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate()
    const firstWeekdayMon = (firstDay.getUTCDay() + 6) % 7

    const cells: (string | null)[] = []
    for (let i = 0; i < firstWeekdayMon; i += 1) cells.push(null)
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(`${monthKey}-${String(day).padStart(2, "0")}`)
    }
    while (cells.length % 7 !== 0) cells.push(null)

    const grouped: (string | null)[][] = []
    for (let i = 0; i < cells.length; i += 7) {
      grouped.push(cells.slice(i, i + 7))
    }
    return grouped
  }, [monthKey])

  const selectedDay = selectedDayKey ? dayMap.get(selectedDayKey) ?? null : null
  const summary = calendarQuery.data?.summary
  const weekdayLabels = isId
    ? ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

  return (
    <div className="space-y-4">
      <MagicCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarBlank size={18} className="text-[var(--accent-phi)]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                {formatMonthLabel(monthKey, locale)}
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                {isId
                  ? "Heatmap R-Multiple, P&L harian, dan hari disiplin No-Trade."
                  : "Daily R-Multiple, Net P&L, and No-Trade discipline heatmap."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-label={isId ? "Bulan sebelumnya" : "Previous month"}
              onClick={() => {
                setMonthKey((m) => shiftMonthKey(m, -1))
                setSelectedDayKey(null)
              }}
            >
              <CaretLeft size={14} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setMonthKey(currentMonth)
                setSelectedDayKey(null)
              }}
              className="font-mono-num text-xs"
            >
              {isId ? "Bulan Ini" : "This Month"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-label={isId ? "Bulan berikutnya" : "Next month"}
              onClick={() => {
                setMonthKey((m) => shiftMonthKey(m, 1))
                setSelectedDayKey(null)
              }}
            >
              <CaretRight size={14} />
            </Button>
          </div>
        </div>

        {summary ? (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                Net R
              </span>
              <span
                className={cn(
                  "font-mono-num mt-0.5 block text-sm font-semibold",
                  summary.netR > 0
                    ? "text-[var(--semantic-profit)]"
                    : summary.netR < 0
                      ? "text-[var(--semantic-loss)]"
                      : "text-[var(--ink-primary)]"
                )}
              >
                {summary.netR > 0 ? "+" : ""}
                {summary.netR.toFixed(2)}R
              </span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                Net P&L
              </span>
              <span
                className={cn(
                  "font-mono-num mt-0.5 block text-sm font-semibold",
                  summary.netPnl > 0
                    ? "text-[var(--semantic-profit)]"
                    : summary.netPnl < 0
                      ? "text-[var(--semantic-loss)]"
                      : "text-[var(--ink-primary)]"
                )}
              >
                {formatSignedUsd(summary.netPnl)}
              </span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                Winrate
              </span>
              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-[var(--ink-primary)]">
                {summary.winrate}%
              </span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                Trades
              </span>
              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-[var(--ink-primary)]">
                {summary.totalTrades} ({summary.wins}W/{summary.losses}L)
              </span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                On-Plan
              </span>
              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-[var(--accent-phi)]">
                {summary.onPlanPct !== null ? `${summary.onPlanPct}%` : "—"}
              </span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5">
              <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                No-Trade
              </span>
              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-[var(--semantic-profit)]">
                {summary.noTradeDays} {isId ? "hari" : "days"}
              </span>
            </div>
          </div>
        ) : null}

        {calendarQuery.isLoading ? (
          <div className="mt-5">
            <SkeletonRows rows={4} label={isId ? "Memuat kalender..." : "Loading calendar..."} />
          </div>
        ) : calendarQuery.isError ? (
          <div className="mt-5">
            <ErrorState
              message={isId ? "Gagal memuat data kalender." : "Failed to load calendar."}
              onRetry={() => calendarQuery.refetch()}
              retryLabel={isId ? "Coba Lagi" : "Retry"}
            />
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-8 gap-2 pb-2">
                {weekdayLabels.map((lbl) => (
                  <div
                    key={lbl}
                    className="font-mono-num text-center text-[10px] font-medium tracking-wider text-[var(--ink-muted)] uppercase"
                  >
                    {lbl}
                  </div>
                ))}
                <div className="font-mono-num text-center text-[10px] font-medium tracking-wider text-[var(--accent-phi)] uppercase">
                  {isId ? "Minggu" : "Week"}
                </div>
              </div>

              <div className="space-y-2">
                {weeks.map((week, wIdx) => {
                  let weekR = 0
                  let weekTrades = 0
                  let weekNoTrade = 0
                  for (const dk of week) {
                    if (!dk) continue
                    const b = dayMap.get(dk)
                    if (!b) continue
                    weekR += b.netR
                    weekTrades += b.tradeCount
                    if (b.noTradePlanCount > 0 && b.tradeCount === 0) weekNoTrade += 1
                  }

                  return (
                    <div key={wIdx} className="grid grid-cols-8 gap-2">
                      {week.map((dk, dIdx) => {
                        if (!dk) {
                          return (
                            <div
                              key={`empty-${wIdx}-${dIdx}`}
                              className="h-20 rounded-md border border-transparent bg-[var(--bg-canvas)]/30"
                            />
                          )
                        }

                        const bucket = dayMap.get(dk)
                        const dayNum = Number(dk.slice(-2))
                        const isSelected = selectedDayKey === dk
                        const hasTrades = Boolean(bucket && bucket.tradeCount > 0)
                        const isNoTradeDiscipline = Boolean(
                          bucket && bucket.noTradePlanCount > 0 && bucket.tradeCount === 0
                        )
                        const isWin = hasTrades && (bucket!.netR > 0 || (bucket!.netR === 0 && bucket!.netPnl > 0))
                        const isLoss = hasTrades && (bucket!.netR < 0 || (bucket!.netR === 0 && bucket!.netPnl < 0))

                        const hasActivity = hasTrades || isNoTradeDiscipline

                        return (
                          <button
                            key={dk}
                            type="button"
                            disabled={!hasActivity}
                            aria-pressed={hasActivity ? isSelected : undefined}
                            aria-label={dk}
                            onClick={() => hasActivity && setSelectedDayKey(isSelected ? null : dk)}
                            className={cn(
                              "flex h-20 flex-col justify-between rounded-md border p-2 text-left transition-colors",
                              !hasActivity
                                ? "cursor-default border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70"
                                : isSelected
                                  ? "border-[var(--accent-phi)] ring-1 ring-[var(--accent-phi)]"
                                  : isWin
                                    ? "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)]/55 hover:border-[var(--semantic-profit)]"
                                    : isLoss
                                      ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/55 hover:border-[var(--semantic-loss)]"
                                      : "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)]/30 hover:border-[var(--semantic-profit)]/70"
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono-num text-[11px] font-medium text-[var(--ink-secondary)]">
                                {dayNum}
                              </span>
                              {hasTrades ? (
                                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                                  {bucket!.tradeCount}T
                                </span>
                              ) : isNoTradeDiscipline ? (
                                <PauseCircle size={12} className="text-[var(--semantic-profit)]" />
                              ) : null}
                            </div>

                            {hasTrades ? (
                              <div>
                                <p
                                  className={cn(
                                    "font-mono-num text-xs font-semibold",
                                    isWin
                                      ? "text-[var(--semantic-profit)]"
                                      : isLoss
                                        ? "text-[var(--semantic-loss)]"
                                        : "text-[var(--ink-primary)]"
                                  )}
                                >
                                  {bucket!.netR > 0 ? "+" : ""}
                                  {bucket!.netR.toFixed(2)}R
                                </p>
                                {bucket!.netPnl !== 0 ? (
                                  <p className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                                    {formatSignedUsd(bucket!.netPnl)}
                                  </p>
                                ) : null}
                              </div>
                            ) : isNoTradeDiscipline ? (
                              <span className="font-mono-num text-[9.5px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
                                NO-TRADE
                              </span>
                            ) : (
                              <span className="text-[10px] text-[var(--ink-muted)]/40">—</span>
                            )}
                          </button>
                        )
                      })}

                      <div className="flex h-20 flex-col justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-2">
                        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          W{wIdx + 1}
                        </span>
                        <div>
                          <p
                            className={cn(
                              "font-mono-num text-xs font-semibold",
                              weekR > 0
                                ? "text-[var(--semantic-profit)]"
                                : weekR < 0
                                  ? "text-[var(--semantic-loss)]"
                                  : "text-[var(--ink-muted)]"
                            )}
                          >
                            {weekTrades > 0
                              ? `${weekR > 0 ? "+" : ""}${weekR.toFixed(2)}R`
                              : weekNoTrade > 0
                                ? `${weekNoTrade} NT`
                                : "—"}
                          </p>
                          {weekTrades > 0 ? (
                            <p className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                              {weekTrades}T
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </MagicCard>

      {selectedDay ? (
        <MagicCard className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="font-mono-num text-sm font-semibold text-[var(--ink-primary)]">
                {selectedDay.dayKey}
              </h3>
              {selectedDay.noTradePlanCount > 0 && selectedDay.tradeCount === 0 ? (
                <Badge tone="profit">
                  {isId ? "Hari Disiplin No-Trade" : "Disciplined No-Trade Day"}
                </Badge>
              ) : null}
            </div>
            <span className="font-mono-num text-xs text-[var(--ink-muted)]">
              {selectedDay.tradeCount} {isId ? "eksekusi" : "trades"} ·{" "}
              {selectedDay.netR > 0 ? "+" : ""}
              {selectedDay.netR.toFixed(2)}R
            </span>
          </div>

          {selectedDay.trades.length === 0 ? (
            <p className="mt-3 text-xs text-[var(--ink-secondary)]">
              {isId
                ? "Tidak ada eksekusi pada hari ini. Daily Plan tercatat selesai sebagai No-Trade Discipline Day."
                : "No executions taken on this date. Daily Plan closed cleanly as a Disciplined No-Trade Day."}
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {selectedDay.trades.map((tr) => (
                <Link
                  key={tr.id}
                  to={`/app/journal/${tr.id}`}
                  className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex items-center gap-2.5">
                    {tr.direction === "long" ? (
                      <TrendUp size={14} className="text-[var(--semantic-profit)]" />
                    ) : (
                      <TrendDown size={14} className="text-[var(--semantic-loss)]" />
                    )}
                    <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                      {tr.symbol}
                    </span>
                    {tr.planAdherence ? (
                      <Badge
                        tone={
                          tr.planAdherence === "aligned" || tr.planAdherence === "revised_plan"
                            ? "profit"
                            : tr.planAdherence === "off_plan"
                              ? "loss"
                              : "neutral"
                        }
                      >
                        {tr.planAdherence.replace("_", " ")}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "font-mono-num font-semibold",
                        (tr.rMultiple ?? 0) > 0
                          ? "text-[var(--semantic-profit)]"
                          : (tr.rMultiple ?? 0) < 0
                            ? "text-[var(--semantic-loss)]"
                            : "text-[var(--ink-muted)]"
                      )}
                    >
                      {tr.rMultiple !== null
                        ? `${tr.rMultiple > 0 ? "+" : ""}${tr.rMultiple.toFixed(2)}R`
                        : "OPEN"}
                    </span>
                    <ArrowUpRight size={13} className="text-[var(--ink-muted)]" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </MagicCard>
      ) : null}
    </div>
  )
}
