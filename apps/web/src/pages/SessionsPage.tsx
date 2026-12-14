import { memo, useCallback, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  ArrowSquareOut,
  Bell,
  ChartBar,
  Clock,
  GlobeHemisphereWest,
  Newspaper,
  Notebook,
  TerminalWindow,
  WarningCircle
} from "@phosphor-icons/react"
import { formatMinutesDuration } from "@phark/shared"
import { api, type EconomicNewsEvent } from "../lib/api"
import { useApp } from "../lib/context"
import { getWatchUrl } from "../lib/watchUrl"
import { KillzoneChronometer } from "../components/KillzoneChronometer"
import { NewsDetailModal } from "../components/NewsDetailModal"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FilterPillGroup,
  SegmentedTabs,
  Select,
  SkeletonRows,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "../components/ui/Primitives"
import {
  BlurFade,
  MagicPageHeader,
  MagicStatCard
} from "../components/magic/MagicPrimitives"
import { cn } from "../lib/cn"

type TzViewMode = "both" | "wib" | "ny"

const WIB_HM_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

const NY_HM_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
})

const NY_CLOCK_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZoneName: "short"
})

const WIB_CLOCK_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
})

const DAY_HEADING_FMT_ID = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC"
})

const DAY_HEADING_FMT_EN = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC"
})

function formatEventTime(dateIso: string, timeZone: "Asia/Jakarta" | "America/New_York"): string {
  const d = new Date(dateIso)
  if (Number.isNaN(d.getTime())) return "--:--"
  const fmt = timeZone === "America/New_York" ? NY_HM_FMT : WIB_HM_FMT
  const raw = fmt.format(d)
  return raw.startsWith("24:") ? `00:${raw.slice(3)}` : raw
}

function formatDayHeading(dayKey: string, locale: "id" | "en"): string {
  const d = new Date(`${dayKey}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return dayKey
  return (locale === "id" ? DAY_HEADING_FMT_ID : DAY_HEADING_FMT_EN).format(d)
}

function readDualClock(now: Date) {
  const parts = NY_CLOCK_FMT.formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  const hRaw = Number(get("hour"))
  const h = hRaw === 24 ? "00" : String(hRaw).padStart(2, "0")
  const m = get("minute").padStart(2, "0")
  const s = get("second").padStart(2, "0")
  const wibRaw = WIB_CLOCK_FMT.format(now)
  return {
    nyTime: `${h}:${m}:${s}`,
    nyTzShort: get("timeZoneName") || "ET",
    wibTime: wibRaw.startsWith("24:") ? `00:${wibRaw.slice(3)}` : wibRaw
  }
}

const LiveDualClock = memo(function LiveDualClock() {
  const [clock, setClock] = useState(() => readDualClock(new Date()))

  useEffect(() => {
    const timer = window.setInterval(() => setClock(readDualClock(new Date())), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-4 font-mono-num text-xs text-[var(--ink-secondary)]">
      <span>
        NY <strong className="font-medium text-[var(--ink-primary)]">{clock.nyTime}</strong>{" "}
        <span className="text-[var(--ink-muted)]">{clock.nyTzShort}</span>
      </span>
      <span className="text-[var(--border-strong)]">/</span>
      <span>
        WIB <strong className="font-medium text-[var(--ink-primary)]">{clock.wibTime}</strong>
      </span>
    </div>
  )
})

const NewsDayTable = memo(function NewsDayTable({
  dayKey,
  dayEvents,
  tzMode,
  locale,
  isId,
  onSelectEvent
}: {
  dayKey: string
  dayEvents: EconomicNewsEvent[]
  tzMode: TzViewMode
  locale: "id" | "en"
  isId: boolean
  onSelectEvent: (ev: EconomicNewsEvent) => void
}) {
  return (
    <div className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 px-5 py-3">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-[var(--accent-phi)]" />
          <h3 className="text-xs font-medium text-[var(--ink-primary)]">
            {formatDayHeading(dayKey, locale)}
          </h3>
        </div>
        <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
          {dayEvents.length} {isId ? "rilis" : "events"}
        </span>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-[var(--border-subtle)] hover:bg-transparent">
              <TableHead className="w-36 px-4 py-2.5 text-xs">
                {isId ? "Waktu" : "Time"}
              </TableHead>
              <TableHead className="w-20 px-4 py-2.5 text-xs">Pair</TableHead>
              <TableHead className="w-24 px-4 py-2.5 text-xs">Impact</TableHead>
              <TableHead className="px-4 py-2.5 text-xs">Event</TableHead>
              <TableHead className="w-24 px-4 py-2.5 text-right text-xs">Actual</TableHead>
              <TableHead className="w-24 px-4 py-2.5 text-right text-xs">Forecast</TableHead>
              <TableHead className="w-24 px-4 py-2.5 text-right text-xs">Previous</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dayEvents.map((ev) => (
              <TableRow
                key={ev.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectEvent(ev)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onSelectEvent(ev)
                  }
                }}
                className={cn(
                  "group cursor-pointer border-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-canvas)]/70 focus-visible:outline-2 focus-visible:outline-[var(--accent-phi)]",
                  ev.isPast && !ev.actual && "opacity-60",
                  !ev.isPast &&
                    ev.impact === "High" &&
                    "bg-[var(--semantic-loss-soft)]/20"
                )}
              >
                <TableCell className="px-4 py-3 font-mono-num text-xs">
                  {tzMode === "both" ? (
                    <div className="flex flex-col">
                      <span className="font-medium text-[var(--ink-primary)]">
                        {formatEventTime(ev.dateIso, "Asia/Jakarta")} WIB
                      </span>
                      <span className="text-[10px] text-[var(--ink-muted)]">
                        {formatEventTime(ev.dateIso, "America/New_York")} NY
                      </span>
                    </div>
                  ) : tzMode === "ny" ? (
                    <span className="font-medium text-[var(--ink-primary)]">
                      {formatEventTime(ev.dateIso, "America/New_York")} NY
                    </span>
                  ) : (
                    <span className="font-medium text-[var(--ink-primary)]">
                      {formatEventTime(ev.dateIso, "Asia/Jakarta")} WIB
                    </span>
                  )}
                </TableCell>
                <TableCell className="px-4 py-3 font-mono-num text-xs font-medium text-[var(--ink-primary)]">
                  {ev.country}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <ImpactBadge impact={ev.impact} />
                </TableCell>
                <TableCell className="px-4 py-3 text-xs font-medium text-[var(--ink-primary)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="group-hover:text-[var(--accent-phi)] transition-colors">
                      {ev.title}
                    </span>
                    <ChartBar
                      size={13}
                      className="shrink-0 text-[var(--ink-muted)] opacity-45 transition-opacity group-hover:text-[var(--accent-phi)] group-hover:opacity-100"
                      aria-hidden="true"
                    />
                    {!ev.isPast && ev.minutesUntil >= 0 && ev.minutesUntil <= 180 ? (
                      <span className="font-mono-num text-[10px] font-medium text-[var(--accent-phi)]">
                        {formatMinutesDuration(ev.minutesUntil, locale)}
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell
                  className={cn(
                    "px-4 py-3 text-right font-mono-num text-xs",
                    ev.actual
                      ? ev.actualStatus === "better"
                        ? "font-semibold text-[var(--semantic-profit)]"
                        : ev.actualStatus === "worse"
                          ? "font-semibold text-[var(--semantic-loss)]"
                          : "font-semibold text-[var(--ink-primary)]"
                      : "text-[var(--ink-muted)]"
                  )}
                  title={
                    ev.actual
                      ? ev.actualStatus === "better"
                        ? isId
                          ? "Aktual lebih kuat dari forecast"
                          : "Actual beat forecast"
                        : ev.actualStatus === "worse"
                          ? isId
                            ? "Aktual lebih lemah dari forecast"
                            : "Actual missed forecast"
                          : ev.actualStatus === "inline"
                            ? isId
                              ? "Aktual sesuai forecast"
                              : "Actual in-line with forecast"
                            : undefined
                      : undefined
                  }
                >
                  {ev.actual || "-"}
                </TableCell>
                <TableCell className="px-4 py-3 text-right font-mono-num text-xs text-[var(--ink-primary)]">
                  {ev.forecast || "-"}
                </TableCell>
                <TableCell className="px-4 py-3 text-right font-mono-num text-xs text-[var(--ink-muted)]">
                  {ev.previous || "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
})

function ImpactBadge({ impact }: { impact: EconomicNewsEvent["impact"] }) {
  if (impact === "High") {
    return (
      <Badge tone="loss" className="font-mono-num gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--semantic-loss)]" />
        HIGH
      </Badge>
    )
  }
  if (impact === "Medium") {
    return (
      <Badge tone="phi" className="font-mono-num gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-phi)]" />
        MED
      </Badge>
    )
  }
  if (impact === "Holiday") {
    return (
      <Badge tone="neutral" className="font-mono-num">
        HOLIDAY
      </Badge>
    )
  }
  return (
    <Badge tone="neutral" className="font-mono-num">
      LOW
    </Badge>
  )
}

export function SessionsPage() {
  const { locale } = useApp()
  const isId = locale === "id"
  const [mainTab, setMainTab] = useState<"killzones" | "news">("killzones")
  const [tzMode, setTzMode] = useState<TzViewMode>("both")

  const [newsWeek, setNewsWeek] = useState<"this" | "next">("this")
  const [newsImpact, setNewsImpact] = useState<"all" | "high" | "high_medium">("high_medium")
  const [newsCountry, setNewsCountry] = useState<string>("ALL")
  const [selectedNews, setSelectedNews] = useState<EconomicNewsEvent | null>(null)

  const handleOpenNewsTab = useCallback(() => setMainTab("news"), [])

  const newsQuery = useQuery({
    queryKey: ["market", "news", newsWeek, newsImpact, newsCountry],
    queryFn: () =>
      api.market.news({
        week: newsWeek,
        impact: newsImpact,
        country: newsCountry
      }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    refetchInterval: newsWeek === "this" ? 2 * 60_000 : false
  })

  const newsData = newsQuery.data
  const highImpactToday = useMemo(() => newsData?.highImpactToday ?? [], [newsData?.highImpactToday])

  const groupedNews = useMemo(() => {
    const events = newsData?.events ?? []
    const map = new Map<string, EconomicNewsEvent[]>()
    for (const ev of events) {
      const key = tzMode === "ny" ? ev.nyDayKey : ev.wibDayKey
      const arr = map.get(key) ?? []
      arr.push(ev)
      map.set(key, arr)
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [newsData?.events, tzMode])

  return (
    <div className="space-y-6">
      <BlurFade delay={0.02}>
        <MagicPageHeader
          eyebrow="HOROLOGIUM · TIME & PRICE"
          title={isId ? "Killzones, Macros & News" : "Killzones, Macros & News"}
          description={
            isId
              ? "Jendela waktu Asian, London, dan New York (WIB/NY) beserta jadwal rilis makro."
              : "Asian, London, and New York session windows (WIB/NY) alongside macro release times."
          }
          actions={
            <>
              <SegmentedTabs<TzViewMode>
                compact
                value={tzMode}
                onChange={setTzMode}
                ariaLabel="Timezone display mode"
                options={[
                  { value: "both", label: "WIB + NY" },
                  { value: "wib", label: "WIB" },
                  { value: "ny", label: "NY" }
                ]}
              />
              <Button asChild variant="secondary" size="sm" className="gap-1.5">
                <Link to="/app/settings">
                  <Bell size={14} aria-hidden="true" />
                  <span>{isId ? "Pengingat 30m" : "30m Alerts"}</span>
                </Link>
              </Button>
              <Button asChild variant="secondary" size="sm" className="gap-1.5">
                <Link to="/app/plans">
                  <Notebook className="h-3.5 w-3.5" />
                  <span>{isId ? "Daily Plan" : "Daily Plan"}</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="secondary"
                size="sm"
                className="gap-1.5 border-[var(--accent-phi)]/40 text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
              >
                <a
                  href={getWatchUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <TerminalWindow size={14} aria-hidden="true" />
                  <span>ΦARK Watch</span>
                  <ArrowSquareOut size={12} aria-hidden="true" />
                </a>
              </Button>
            </>
          }
        />
      </BlurFade>

      <BlurFade delay={0.04}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="max-w-full overflow-x-auto">
            <SegmentedTabs<"killzones" | "news">
              value={mainTab}
              onChange={setMainTab}
              ariaLabel="Killzone or News tab"
              options={[
                {
                  value: "killzones",
                  label: isId ? "Kronometer & Sesi" : "Chronometer & Sessions"
                },
                {
                  value: "news",
                  label: isId
                    ? `Kalender News${newsData?.highImpactTodayCount ? ` (${newsData.highImpactTodayCount} Red)` : ""}`
                    : `News Calendar${newsData?.highImpactTodayCount ? ` (${newsData.highImpactTodayCount} Red)` : ""}`
                }
              ]}
            />
          </div>
          <LiveDualClock />
        </div>
      </BlurFade>

      {mainTab === "killzones" ? (
        <BlurFade delay={0.06}>
          <KillzoneChronometer
            tzMode={tzMode}
            isId={isId}
            locale={locale}
            highImpactToday={highImpactToday}
            onOpenNewsTab={handleOpenNewsTab}
          />
        </BlurFade>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <MagicStatCard
              tone="loss"
              icon={<WarningCircle className="h-4 w-4 text-[var(--semantic-loss)]" />}
              label={isId ? "High-Impact Hari Ini" : "High-Impact Today"}
              value={<span className="font-mono-num">{newsData?.highImpactTodayCount ?? 0}</span>}
              sublabel="Forex Factory Red Folder"
            />
            <MagicStatCard
              tone="phi"
              icon={<Newspaper className="h-4 w-4 text-[var(--accent-phi)]" />}
              label={isId ? "Event Terfilter" : "Filtered Events"}
              value={<span className="font-mono-num">{newsData?.events.length ?? 0}</span>}
              sublabel={
                newsWeek === "this"
                  ? isId
                    ? "Minggu Ini"
                    : "This Week"
                  : isId
                    ? "Minggu Depan"
                    : "Next Week"
              }
            />
            <MagicStatCard
              tone="ink"
              icon={<GlobeHemisphereWest className="h-4 w-4" />}
              label={isId ? "Sumber Data" : "Data Source"}
              value={
                <span className="text-base font-medium">
                  {newsData?.source ?? "Forex Factory + Live Actuals"}
                </span>
              }
              sublabel={
                newsData?.cachedAt
                  ? `${isId ? "Sinkron:" : "Synced:"} ${formatEventTime(newsData.cachedAt, "Asia/Jakarta")} WIB${newsData.actualCount ? ` · ${newsData.actualCount} ${isId ? "rilis aktual" : "actual prints"}` : ""}`
                  : isId
                    ? "Auto-refresh aktual 2m"
                    : "Live actuals refresh 2m"
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <SegmentedTabs<"this" | "next">
                compact
                value={newsWeek}
                onChange={setNewsWeek}
                options={[
                  { value: "this", label: isId ? "Minggu Ini" : "This Week" },
                  { value: "next", label: isId ? "Minggu Depan" : "Next Week" }
                ]}
              />
              <FilterPillGroup<"all" | "high" | "high_medium">
                value={newsImpact}
                onChange={setNewsImpact}
                options={[
                  { value: "high", label: isId ? "High Only (Red)" : "High Only" },
                  { value: "high_medium", label: "High + Medium" },
                  { value: "all", label: isId ? "Semua Impact" : "All Impacts" }
                ]}
              />
            </div>

            <div className="w-40">
              <Select
                size="sm"
                value={newsCountry}
                onChange={setNewsCountry}
                options={[
                  { value: "ALL", label: isId ? "Semua Mata Uang" : "All Currencies" },
                  ...(newsData?.availableCountries ?? ["USD", "EUR", "GBP", "JPY", "CAD", "AUD"])
                    .filter((c) => c !== "ALL")
                    .map((c) => ({ value: c, label: c }))
                ]}
              />
            </div>
          </div>

          {newsQuery.isLoading ? (
            <SkeletonRows rows={5} label={isId ? "Memuat kalender makro" : "Loading macro calendar"} />
          ) : newsQuery.isError ? (
            <ErrorState
              message={(newsQuery.error as Error).message}
              onRetry={() => newsQuery.refetch()}
              retryLabel={isId ? "Coba Lagi" : "Retry"}
            />
          ) : groupedNews.length === 0 ? (
            <EmptyState
              title={isId ? "Tidak ada rilis pada filter ini" : "No releases match these filters"}
              description={
                isId
                  ? "Ubah filter dampak atau mata uang untuk menampilkan jadwal makro lainnya."
                  : "Adjust impact or currency filters to view other macro releases."
              }
            />
          ) : (
            <div className="space-y-4">
              {groupedNews.map(([dayKey, dayEvents]) => (
                <NewsDayTable
                  key={dayKey}
                  dayKey={dayKey}
                  dayEvents={dayEvents}
                  tzMode={tzMode}
                  locale={locale}
                  isId={isId}
                  onSelectEvent={setSelectedNews}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <NewsDetailModal
        event={selectedNews}
        onClose={() => setSelectedNews(null)}
        isId={isId}
      />
    </div>
  )
}
