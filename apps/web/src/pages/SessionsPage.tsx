import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  AlertTriangle,
  Clock,
  Flame,
  Globe,
  Newspaper,
  Notebook,
  Radio,
  Sparkles,
  Timer
} from "lucide-react"
import {
  KILLZONE_SESSIONS,
  formatMinutesDuration,
  getKillzoneSnapshot,
  type KillzoneEventCategory,
  type KillzoneSessionId
} from "@phark/shared"
import { api, type EconomicNewsEvent } from "../lib/api"
import { useApp } from "../lib/context"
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
  MagicCard,
  MagicPageHeader,
  MagicStatCard,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { cn } from "../lib/cn"

type TzViewMode = "both" | "wib" | "ny"

function formatEventTime(dateIso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(dateIso))
}

function formatDayHeading(dayKey: string, locale: "id" | "en"): string {
  const d = new Date(`${dayKey}T12:00:00Z`)
  return d.toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  })
}

function CategoryBadge({ category }: { category: KillzoneEventCategory }) {
  if (category === "sb") {
    return (
      <Badge tone="phi" className="font-mono-num">
        SILVER BULLET
      </Badge>
    )
  }
  if (category === "macro") {
    return (
      <Badge tone="ink" className="font-mono-num">
        MACRO
      </Badge>
    )
  }
  if (category === "open") {
    return (
      <Badge tone="profit" className="font-mono-num">
        KEY OPEN
      </Badge>
    )
  }
  if (category === "session") {
    return (
      <Badge tone="phi" className="font-mono-num">
        SESSION
      </Badge>
    )
  }
  return (
    <Badge tone="neutral" className="font-mono-num">
      WINDOW
    </Badge>
  )
}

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
  const [now, setNow] = useState(() => new Date())
  const [mainTab, setMainTab] = useState<"killzones" | "news">("killzones")
  const [tzMode, setTzMode] = useState<TzViewMode>("both")

  const [sessionFilter, setSessionFilter] = useState<"all" | KillzoneSessionId>("all")
  const [categoryFilter, setCategoryFilter] = useState<"all" | KillzoneEventCategory>("all")

  const [newsWeek, setNewsWeek] = useState<"this" | "next">("this")
  const [newsImpact, setNewsImpact] = useState<"all" | "high" | "high_medium">("high_medium")
  const [newsCountry, setNewsCountry] = useState<string>("ALL")

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const snap = useMemo(() => getKillzoneSnapshot(now), [now])

  const newsQuery = useQuery({
    queryKey: ["market", "news", newsWeek, newsImpact, newsCountry],
    queryFn: () =>
      api.market.news({
        week: newsWeek,
        impact: newsImpact,
        country: newsCountry
      }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000
  })

  const newsData = newsQuery.data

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

  const visibleSessions = useMemo(
    () =>
      KILLZONE_SESSIONS.filter((s) => sessionFilter === "all" || s.id === sessionFilter).map(
        (s) => ({
          ...s,
          items: snap.events.filter(
            (ev) =>
              ev.session === s.id &&
              (categoryFilter === "all" || ev.category === categoryFilter)
          )
        })
      ),
    [snap.events, sessionFilter, categoryFilter]
  )

  return (
    <div className="space-y-6">
      <BlurFade delay={0.02}>
        <MagicPageHeader
          eyebrow="TIME & PRICE · LIVE KILLZONES & ECONOMIC CALENDAR"
          title={isId ? "Killzone, Macros & News" : "Killzones, Macros & News"}
          description={
            isId
              ? "Peta lengkap waktu penting Asian, London, NY AM, dan NY PM (auto-DST New York ↔ WIB) disertai jadwal rilis berita Forex Factory secara real-time."
              : "Complete Asian, London, NY AM, and NY PM timing map (auto-DST New York ↔ WIB) paired with live Forex Factory economic releases."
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
              <Link to="/app/plans">
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <Notebook className="h-3.5 w-3.5" />
                  {isId ? "Buat Daily Plan" : "Daily Plan"}
                </Button>
              </Link>
            </>
          }
        />
      </BlurFade>

      <BlurFade delay={0.04}>
        <MagicCard className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs<"killzones" | "news">
              value={mainTab}
              onChange={setMainTab}
              ariaLabel="Killzone or News tab"
              options={[
                { value: "killzones", label: isId ? "Peta Killzone & Macros" : "Killzones & Macros" },
                {
                  value: "news",
                  label: isId
                    ? `Kalender Forex Factory${newsData?.highImpactTodayCount ? ` (${newsData.highImpactTodayCount} Red)` : ""}`
                    : `Forex Factory Calendar${newsData?.highImpactTodayCount ? ` (${newsData.highImpactTodayCount} Red)` : ""}`
                }
              ]}
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge tone="phi" className="font-mono-num">
                NY {snap.nyTimeLabel} {snap.nyTzShort}
              </Badge>
              <Badge tone="neutral" className="font-mono-num">
                WIB {snap.wibTimeLabel}
              </Badge>
            </div>
          </div>
        </MagicCard>
      </BlurFade>

      <BlurFade delay={0.06}>
        <ShineBorder tone="phi" innerClassName="p-5 sm:p-6">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] px-2.5 py-0.5 font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  <Radio className="h-3 w-3" />
                  {snap.isWeekendClosed
                    ? isId
                      ? "WEEKEND · MARKET FUTURES TUTUP"
                      : "WEEKEND · FUTURES CLOSED"
                    : `${snap.activeSessionLabel.toUpperCase()} ACTIVE`}
                </span>
                <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                  {snap.nyDateLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-4">
                <div>
                  <p className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                    NEW YORK ({snap.nyTzShort})
                  </p>
                  <p className="font-mono-num text-3xl font-semibold tracking-tight text-[var(--ink-primary)]">
                    {snap.nyTimeLabel}
                  </p>
                </div>
                <div className="h-9 w-px bg-[var(--border-subtle)]" />
                <div>
                  <p className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                    JAKARTA (WIB)
                  </p>
                  <p className="font-mono-num text-3xl font-semibold tracking-tight text-[var(--accent-phi)]">
                    {snap.wibTimeLabel}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[var(--ink-muted)]">
                {isId
                  ? `Konversi DST otomatis aktif: selisih NY (${snap.nyTzShort}) → WIB saat ini +${Math.round(snap.nyOffsetToWibMinutes / 60)} jam.`
                  : `Auto-DST conversion active: current NY (${snap.nyTzShort}) → WIB offset is +${Math.round(snap.nyOffsetToWibMinutes / 60)}h.`}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <p className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
                  <Sparkles className="h-3 w-3" />
                  {isId ? "Sedang Berjalan Sekarang" : "Live Windows Right Now"}
                </p>
                {snap.activeEvents.length === 0 ? (
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    {snap.isWeekendClosed
                      ? isId
                        ? "Market Futures/Forex sedang libur akhir pekan. Gunakan waktu ini untuk Weekly Plan & review jurnal."
                        : "Futures/Forex markets are closed for the weekend. Great time for Weekly Plans & journal review."
                      : isId
                        ? "Sedang di luar jendela macro aktif — tunggu konfirmasi waktu berikutnya."
                        : "Between active windows — wait patiently for the next timing trigger."}
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {snap.activeEvents.slice(0, 4).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-[var(--ink-primary)]">
                          {ev.title}
                        </span>
                        <Badge tone="profit" className="font-mono-num shrink-0">
                          {formatMinutesDuration(ev.minutesRemaining, locale)}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <p className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  <Timer className="h-3 w-3" />
                  {isId ? "Waktu Penting Berikutnya" : "Next Key Timing"}
                </p>
                {snap.nextKeyEvent ? (
                  <div className="mt-2 space-y-2">
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {snap.nextKeyEvent.title}
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs text-[var(--accent-phi)]">
                        {isId ? "Dalam" : "In"}{" "}
                        {formatMinutesDuration(snap.nextKeyEvent.minutesUntilStart, locale)} ·{" "}
                        {snap.nextKeyEvent.wibRangeLabel} WIB ({snap.nextKeyEvent.nyRangeLabel} NY)
                      </p>
                    </div>
                    {snap.nextMacroOrSb && snap.nextMacroOrSb.id !== snap.nextKeyEvent.id ? (
                      <div className="border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {snap.nextMacroOrSb.title}
                        </span>{" "}
                        · {snap.nextMacroOrSb.wibRangeLabel} WIB (
                        {formatMinutesDuration(snap.nextMacroOrSb.minutesUntilStart, locale)})
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {newsData && newsData.highImpactToday.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--semantic-loss)]" />
                <span className="font-semibold text-[var(--semantic-loss)]">
                  {isId ? "High-Impact News Hari Ini:" : "Today's High-Impact News:"}
                </span>
                {newsData.highImpactToday.slice(0, 3).map((ev) => (
                  <span
                    key={ev.id}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--semantic-loss)]/30 bg-[var(--bg-surface)] px-2 py-0.5 font-mono-num text-[11px] text-[var(--ink-primary)]"
                  >
                    <strong>{ev.country}</strong> {ev.title} ({formatEventTime(ev.dateIso, "Asia/Jakarta")} WIB)
                  </span>
                ))}
              </div>
              {mainTab !== "news" ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setMainTab("news")}
                >
                  {isId ? "Lihat Kalender News" : "Open Calendar"}
                </Button>
              ) : null}
            </div>
          ) : null}
        </ShineBorder>
      </BlurFade>

      {mainTab === "killzones" ? (
        <div className="space-y-4">
          <MagicCard className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <FilterPillGroup<"all" | KillzoneSessionId>
                value={sessionFilter}
                onChange={setSessionFilter}
                options={[
                  { value: "all", label: isId ? "Semua Sesi (4)" : "All Sessions (4)" },
                  { value: "asian", label: "Asian" },
                  { value: "london", label: "London" },
                  { value: "ny_am", label: "AM Session" },
                  { value: "ny_pm", label: "PM Session" }
                ]}
              />
              <FilterPillGroup<"all" | KillzoneEventCategory>
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={[
                  { value: "all", label: isId ? "Semua Jenis" : "All Types" },
                  { value: "open", label: "Opens & Po3" },
                  { value: "sb", label: "Silver Bullet" },
                  { value: "macro", label: "Macros" },
                  { value: "window", label: "Windows" },
                  { value: "session", label: "Sessions" }
                ]}
              />
            </div>
          </MagicCard>

          <div className="grid gap-5 lg:grid-cols-2">
            {visibleSessions.map((sec) => {
              const isCurrentSession = !snap.isWeekendClosed && snap.activeSession === sec.id
              return (
                <MagicCard
                  key={sec.id}
                  gradientTone={isCurrentSession ? "phi" : "ink"}
                  className="p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)]">
                          {sec.label}
                        </h2>
                        {isCurrentSession ? (
                          <Badge tone="profit" className="font-mono-num gap-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--semantic-profit)]" />
                            LIVE SESSION
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        {isId ? sec.descId : sec.descEn}
                      </p>
                    </div>
                    <Badge tone="neutral" className="font-mono-num">
                      {sec.nySpan}
                    </Badge>
                  </div>

                  {sec.items.length === 0 ? (
                    <p className="mt-4 text-xs text-[var(--ink-muted)]">
                      {isId
                        ? "Tidak ada item untuk filter jenis ini."
                        : "No items match this category filter."}
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-[var(--border-subtle)]">
                      {sec.items.map((ev) => {
                        const isActive = ev.status === "active"
                        return (
                          <div
                            key={ev.id}
                            className={cn(
                              "flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-2.5 text-xs transition-colors",
                              isActive && "bg-[var(--semantic-profit-soft)]/55"
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {isActive ? (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--semantic-profit)]" />
                                ) : null}
                                <span
                                  className={cn(
                                    "font-medium",
                                    isActive
                                      ? "font-semibold text-[var(--semantic-profit)]"
                                      : "text-[var(--ink-primary)]"
                                  )}
                                >
                                  {ev.title}
                                </span>
                                <CategoryBadge category={ev.category} />
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 text-right font-mono-num">
                              {tzMode === "both" || tzMode === "ny" ? (
                                <span className="rounded bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]">
                                  {ev.nyRangeLabel} NY
                                </span>
                              ) : null}
                              {tzMode === "both" || tzMode === "wib" ? (
                                <span className="rounded bg-[var(--accent-phi-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-phi)]">
                                  {ev.wibRangeLabel} WIB
                                </span>
                              ) : null}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </MagicCard>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <MagicStatCard
              tone="loss"
              icon={<AlertTriangle className="h-4 w-4 text-[var(--semantic-loss)]" />}
              label={isId ? "High-Impact Hari Ini" : "High-Impact Today"}
              value={<span className="font-mono-num">{newsData?.highImpactTodayCount ?? 0}</span>}
              sublabel="Forex Factory Red Folder"
            />
            <MagicStatCard
              tone="phi"
              icon={<Newspaper className="h-4 w-4 text-[var(--accent-phi)]" />}
              label={isId ? "Total Event Terfilter" : "Filtered Events"}
              value={<span className="font-mono-num">{newsData?.events.length ?? 0}</span>}
              sublabel={newsWeek === "this" ? (isId ? "Minggu Ini" : "This Week") : (isId ? "Minggu Depan" : "Next Week")}
            />
            <MagicStatCard
              tone="ink"
              icon={<Globe className="h-4 w-4" />}
              label={isId ? "Sumber Data Live" : "Live Data Source"}
              value={<span className="text-base font-semibold">Forex Factory</span>}
              sublabel={
                newsData?.cachedAt
                  ? `${isId ? "Sinkron:" : "Synced:"} ${formatEventTime(newsData.cachedAt, "Asia/Jakarta")} WIB`
                  : "Auto-refresh 15m"
              }
            />
          </div>

          <MagicCard className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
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
          </MagicCard>

          {newsQuery.isLoading ? (
            <SkeletonRows rows={5} label="Loading Forex Factory calendar" />
          ) : newsQuery.isError ? (
            <ErrorState
              message={(newsQuery.error as Error).message}
              onRetry={() => newsQuery.refetch()}
              retryLabel={isId ? "Coba Lagi" : "Retry"}
            />
          ) : groupedNews.length === 0 ? (
            <EmptyState
              title={isId ? "Tidak ada jadwal news untuk filter ini" : "No events match these filters"}
              description={
                isId
                  ? "Coba pilih 'High + Medium' atau 'Semua Mata Uang' untuk melihat jadwal berita ekonomi lainnya."
                  : "Try selecting 'High + Medium' or 'All Currencies' to view additional economic releases."
              }
            />
          ) : (
            <div className="space-y-4">
              {groupedNews.map(([dayKey, dayEvents]) => (
                <MagicCard key={dayKey} className="overflow-hidden p-0">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-[var(--accent-phi)]" />
                      <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                        {formatDayHeading(dayKey, locale)}
                      </h3>
                    </div>
                    <Badge tone="neutral" className="font-mono-num">
                      {dayEvents.length} {isId ? "rilis" : "events"}
                    </Badge>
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
                          <TableHead className="w-24 px-4 py-2.5 text-right text-xs">Forecast</TableHead>
                          <TableHead className="w-24 px-4 py-2.5 text-right text-xs">Previous</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dayEvents.map((ev) => (
                          <TableRow
                            key={ev.id}
                            className={cn(
                              "border-[var(--border-subtle)]",
                              ev.isPast && "opacity-60",
                              !ev.isPast &&
                                ev.impact === "High" &&
                                "bg-[var(--semantic-loss-soft)]/25"
                            )}
                          >
                            <TableCell className="px-4 py-3 font-mono-num text-xs">
                              {tzMode === "both" ? (
                                <div className="flex flex-col">
                                  <span className="font-semibold text-[var(--accent-phi)]">
                                    {formatEventTime(ev.dateIso, "Asia/Jakarta")} WIB
                                  </span>
                                  <span className="text-[10px] text-[var(--ink-muted)]">
                                    {formatEventTime(ev.dateIso, "America/New_York")} NY
                                  </span>
                                </div>
                              ) : tzMode === "ny" ? (
                                <span className="font-semibold text-[var(--ink-primary)]">
                                  {formatEventTime(ev.dateIso, "America/New_York")} NY
                                </span>
                              ) : (
                                <span className="font-semibold text-[var(--accent-phi)]">
                                  {formatEventTime(ev.dateIso, "Asia/Jakarta")} WIB
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="px-4 py-3 font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                              {ev.country}
                            </TableCell>
                            <TableCell className="px-4 py-3">
                              <ImpactBadge impact={ev.impact} />
                            </TableCell>
                            <TableCell className="px-4 py-3 text-xs font-medium text-[var(--ink-primary)]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span>{ev.title}</span>
                                {!ev.isPast && ev.minutesUntil >= 0 && ev.minutesUntil <= 180 ? (
                                  <Badge tone="phi" className="font-mono-num">
                                    <Flame className="mr-0.5 h-3 w-3" />
                                    {formatMinutesDuration(ev.minutesUntil, locale)}
                                  </Badge>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell className="px-4 py-3 text-right font-mono-num text-xs text-[var(--ink-primary)]">
                              {ev.forecast || "—"}
                            </TableCell>
                            <TableCell className="px-4 py-3 text-right font-mono-num text-xs text-[var(--ink-muted)]">
                              {ev.previous || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </MagicCard>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
