import { memo, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, Clock, Flame, Newspaper } from "lucide-react"
import { formatMinutesDuration, getKillzoneSnapshot } from "@phark/shared"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import { Badge } from "./ui/Primitives"
import { MagicCard } from "./magic/MagicPrimitives"

const NEWS_WIB_FMT = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

function formatNewsTimeWib(dateIso: string): string {
  return NEWS_WIB_FMT.format(new Date(dateIso))
}

export const KillzoneNewsStrip = memo(function KillzoneNewsStrip() {
  const { locale } = useApp()
  const isId = locale === "id"
  const [minuteKey, setMinuteKey] = useState(() => Math.floor(Date.now() / 60_000))

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMinuteKey(Math.floor(Date.now() / 60_000))
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const newsQuery = useQuery({
    queryKey: ["market", "news", "this", "high", "ALL"],
    queryFn: () => api.market.news({ week: "this", impact: "high", country: "ALL" }),
    staleTime: 10 * 60_000
  })

  const snap = useMemo(() => getKillzoneSnapshot(new Date(minuteKey * 60_000)), [minuteKey])
  const primaryActive = useMemo(
    () =>
      snap.activeEvents.find((e) => e.category === "sb" || e.category === "macro") ??
      snap.activeEvents[0] ??
      null,
    [snap.activeEvents]
  )
  const highToday = newsQuery.data?.highImpactToday ?? []
  const nextHighNews = useMemo(
    () => highToday.find((ev) => !ev.isPast) ?? highToday[0] ?? null,
    [highToday]
  )

  return (
    <MagicCard gradientTone={highToday.length > 0 ? "loss" : "phi"} className="p-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                  NY {snap.nyTimeLabel.slice(0, 5)} {snap.nyTzShort}
                </span>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="font-mono-num text-xs font-medium text-[var(--ink-secondary)]">
                  WIB {snap.wibTimeLabel.slice(0, 5)}
                </span>
                <Badge tone={snap.isWeekendClosed ? "neutral" : "phi"} className="font-mono-num">
                  {snap.isWeekendClosed
                    ? isId
                      ? "Market Tutup"
                      : "Weekend Closed"
                    : snap.activeSessionLabel}
                </Badge>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                {primaryActive ? (
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--semantic-profit)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--semantic-profit)]" />
                    LIVE: {primaryActive.title} ({formatMinutesDuration(primaryActive.minutesRemaining, locale)}{" "}
                    {isId ? "lagi" : "left"})
                  </span>
                ) : snap.nextMacroOrSb ? (
                  <span className="inline-flex items-center gap-1">
                    <Flame className="h-3 w-3 text-[var(--accent-phi)]" />
                    {isId ? "Berikutnya:" : "Next:"}{" "}
                    <strong className="text-[var(--ink-primary)]">
                      {snap.nextMacroOrSb.title}
                    </strong>{" "}
                    ({snap.nextMacroOrSb.wibRangeLabel} WIB ·{" "}
                    {formatMinutesDuration(snap.nextMacroOrSb.minutesUntilStart, locale)})
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="hidden h-8 w-px bg-[var(--border-subtle)] lg:block" />

          <div className="flex items-center gap-2 text-xs">
            <Newspaper className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-loss)]" />
            {nextHighNews ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="loss" className="font-mono-num">
                  {highToday.length} RED NEWS
                </Badge>
                <span className="max-w-[260px] truncate font-medium text-[var(--ink-primary)]">
                  {nextHighNews.country} · {nextHighNews.title}
                </span>
                <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                  {formatNewsTimeWib(nextHighNews.dateIso)} WIB
                </span>
                {nextHighNews.actual ? (
                  <Badge
                    tone={
                      nextHighNews.actualStatus === "better"
                        ? "profit"
                        : nextHighNews.actualStatus === "worse"
                          ? "loss"
                          : "neutral"
                    }
                    className="font-mono-num"
                  >
                    Act {nextHighNews.actual}
                  </Badge>
                ) : null}
              </div>
            ) : (
              <span className="text-xs text-[var(--ink-muted)]">
                {isId
                  ? "Tidak ada rilis High-Impact hari ini"
                  : "No High-Impact releases today"}
              </span>
            )}
          </div>
        </div>

        <Link
          to="/app/sessions"
          className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
        >
          <span>{isId ? "Killzone & News" : "Killzones & News"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </MagicCard>
  )
})
