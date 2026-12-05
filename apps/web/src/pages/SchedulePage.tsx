import { memo, useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowUpRight,
  Broadcast,
  CalendarBlank,
  CalendarPlus,
  CaretLeft,
  CaretRight,
  Clock,
  DownloadSimple,
  LockSimple,
  VideoCamera
} from "@phosphor-icons/react"
import { api, type LiveSessionItem } from "../lib/api"
import { useApp } from "../lib/context"
import { BlurFade, MagicPageHeader } from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SegmentedTabs,
  SkeletonRows
} from "../components/ui/Primitives"
import { cn } from "../lib/cn"

const WEEKDAYS_ID = ["SEN", "SEL", "RAB", "KAM", "JUM", "SAB", "MIN"]
const WEEKDAYS_EN = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function formatTime24(iso: string): string {
  const d = new Date(iso)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

const DATE_FULL_ID = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
})

const DATE_FULL_EN = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
})

const DATE_SHORT_ID = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric"
})

const DATE_SHORT_EN = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric"
})

function formatDateFull(date: Date, locale: "id" | "en"): string {
  return (locale === "id" ? DATE_FULL_ID : DATE_FULL_EN).format(date)
}

function formatDateShort(iso: string, locale: "id" | "en"): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "-"
  return (locale === "id" ? DATE_SHORT_ID : DATE_SHORT_EN).format(d)
}

function formatPlatform(platform: LiveSessionItem["platform"]): string {
  if (platform === "discord_stage") return "Discord Stage"
  if (platform === "telegram") return "Telegram Live"
  if (platform === "google_meet") return "Google Meet"
  if (platform === "youtube_live") return "YouTube Live"
  return "Live Room"
}

function buildGoogleCalendarUrl(session: LiveSessionItem): string {
  const toGcalUtc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")
  const start = new Date(session.startsAt)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const details = [
    `Mentor: ${session.mentorName}`,
    `Platform: ${formatPlatform(session.platform)}`,
    session.description || "",
    session.hasAccess && session.joinUrl ? `Join: ${session.joinUrl}` : ""
  ]
    .filter(Boolean)
    .join("\n")
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `ΦARK Live: ${session.title}`,
    dates: `${toGcalUtc(start)}/${toGcalUtc(end)}`,
    details,
    location: session.hasAccess && session.joinUrl ? session.joinUrl : "ΦARK Live Room"
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function formatCountdown(targetIso: string, nowMs: number, locale: "id" | "en"): string {
  const targetMs = new Date(targetIso).getTime()
  if (!Number.isFinite(targetMs)) return ""
  const diffMin = Math.max(0, Math.floor((targetMs - nowMs) / 60000))
  const days = Math.floor(diffMin / 1440)
  const hours = Math.floor((diffMin % 1440) / 60)
  const mins = diffMin % 60
  if (locale === "id") {
    if (days > 0) return `Mulai dalam ${days}h ${hours}j`
    if (hours > 0) return `Mulai dalam ${hours}j ${mins}m`
    return `Mulai dalam ${mins} menit`
  }
  if (days > 0) return `Starts in ${days}d ${hours}h`
  if (hours > 0) return `Starts in ${hours}h ${mins}m`
  return `Starts in ${mins} min`
}

const SessionCountdown = memo(function SessionCountdown({
  targetIso,
  locale
}: {
  targetIso: string
  locale: "id" | "en"
}) {
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  return <>{formatCountdown(targetIso, nowMs, locale)}</>
})

function buildCalendarCells(year: number, month: number): { date: Date; key: string; inMonth: boolean }[] {
  const first = new Date(year, month, 1)
  const mondayStart = (first.getDay() + 6) % 7
  const start = new Date(year, month, 1 - mondayStart)
  return Array.from({ length: 42 }, (_, idx) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx)
    return {
      date,
      key: toDayKey(date),
      inMonth: date.getMonth() === month
    }
  })
}

export function SchedulePage() {
  const { t, locale } = useApp()
  const isId = locale === "id"
  const [tab, setTab] = useState<"calendar" | "recordings">("calendar")

  const today = useMemo(() => new Date(), [])
  const todayKey = useMemo(() => toDayKey(today), [today])

  const [viewYear, setViewYear] = useState(() => today.getFullYear())
  const [viewMonth, setViewMonth] = useState(() => today.getMonth())
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => todayKey)
  const [initializedAnchor, setInitializedAnchor] = useState(false)

  const scheduleQuery = useQuery({
    queryKey: ["schedule"],
    queryFn: () => api.library.schedule(),
    staleTime: 60_000
  })

  const upcoming = scheduleQuery.data?.upcoming ?? []
  const recordings = scheduleQuery.data?.recordings ?? []
  const allSessions = useMemo<LiveSessionItem[]>(() => {
    if (scheduleQuery.data?.sessions) return scheduleQuery.data.sessions
    const map = new Map<string, LiveSessionItem>()
    for (const s of [...upcoming, ...recordings]) {
      map.set(s.id, s)
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
    )
  }, [scheduleQuery.data?.sessions, upcoming, recordings])

  const featured = upcoming[0] ?? null

  useEffect(() => {
    if (initializedAnchor || scheduleQuery.isLoading) return
    if (featured) {
      const d = new Date(featured.startsAt)
      setViewYear(d.getFullYear())
      setViewMonth(d.getMonth())
      setSelectedDayKey(toDayKey(d))
    }
    setInitializedAnchor(true)
  }, [featured, initializedAnchor, scheduleQuery.isLoading])

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, LiveSessionItem[]>()
    for (const s of allSessions) {
      const key = toDayKey(new Date(s.startsAt))
      const list = map.get(key) ?? []
      list.push(s)
      map.set(key, list)
    }
    return map
  }, [allSessions])

  const cells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth])

  const monthHeading = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString(isId ? "id-ID" : "en-US", {
      month: "long",
      year: "numeric"
    })
  }, [viewYear, viewMonth, isId])

  const monthSessionCount = useMemo(() => {
    return allSessions.filter((s) => {
      const d = new Date(s.startsAt)
      return d.getFullYear() === viewYear && d.getMonth() === viewMonth
    }).length
  }, [allSessions, viewYear, viewMonth])

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedDayKey.split("-").map(Number)
    return new Date(y, (m ?? 1) - 1, d ?? 1)
  }, [selectedDayKey])

  const selectedDaySessions = sessionsByDay.get(selectedDayKey) ?? []

  const jumpToSession = (session: LiveSessionItem) => {
    const d = new Date(session.startsAt)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
    setSelectedDayKey(toDayKey(d))
    setTab("calendar")
  }

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handleToday = () => {
    const now = new Date()
    setViewYear(now.getFullYear())
    setViewMonth(now.getMonth())
    setSelectedDayKey(toDayKey(now))
  }

  const weekdays = isId ? WEEKDAYS_ID : WEEKDAYS_EN

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="LIVE ROOMS · SCHEDULE & ARCHIVE"
        title={t.schedule.title}
        description={
          isId
            ? "Kalender jadwal sesi live bersama mentor berdasarkan jam mulai serta arsip rekaman."
            : "Monthly live session calendar by start time with mentor rooms and recording archives."
        }
        actions={
          <SegmentedTabs<"calendar" | "recordings">
            value={tab}
            onChange={setTab}
            ariaLabel="Schedule view"
            options={[
              {
                value: "calendar",
                label: isId
                  ? `Kalender (${upcoming.length})`
                  : `Calendar (${upcoming.length})`
              },
              {
                value: "recordings",
                label: `${t.schedule.recordingsTab} (${recordings.length})`
              }
            ]}
          />
        }
      />

      {scheduleQuery.isLoading ? (
        <SkeletonRows rows={5} label={t.common.loading} />
      ) : scheduleQuery.isError ? (
        <ErrorState
          message={t.common.errorGeneric}
          onRetry={() => scheduleQuery.refetch()}
          retryLabel={t.common.retry}
        />
      ) : tab === "calendar" ? (
        <div className="space-y-5">
          {featured ? (
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 sm:px-6">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  {featured.status === "live" ? (
                    <span className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold tracking-[0.16em] text-[var(--semantic-loss)] uppercase">
                      <Broadcast size={13} weight="fill" aria-hidden="true" />
                      {t.desk.liveNow}
                    </span>
                  ) : (
                    <span className="font-mono-num text-[10px] font-semibold tracking-[0.16em] text-[var(--accent-phi)] uppercase">
                      {isId ? "SESI BERIKUTNYA" : "NEXT LIVE"} ·{" "}
                      <SessionCountdown targetIso={featured.startsAt} locale={locale} />
                    </span>
                  )}
                  <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    {formatDateShort(featured.startsAt, locale)} ·{" "}
                    {isId ? "Mulai" : "Starts"} {formatTime24(featured.startsAt)}
                  </span>
                </div>
                <h2 className="font-editorial text-2xl font-normal text-[var(--ink-primary)]">
                  {featured.title}
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  {featured.mentorName} · {formatPlatform(featured.platform)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => jumpToSession(featured)}>
                  <CalendarBlank size={14} aria-hidden="true" />
                  <span>{isId ? "Lihat Tanggal" : "Jump to Date"}</span>
                </Button>
                {featured.hasAccess && featured.joinUrl ? (
                  <a href={featured.joinUrl} target="_blank" rel="noreferrer">
                    <Button variant="primary" size="sm" className="gap-1.5">
                      <span>{t.schedule.joinNow}</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Button>
                  </a>
                ) : (
                  <Badge tone="neutral">
                    <LockSimple size={12} aria-hidden="true" />
                    <span>{t.schedule.lockedRole}</span>
                  </Badge>
                )}
              </div>
            </section>
          ) : null}

          <section className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="grid lg:grid-cols-12 lg:divide-x lg:divide-[var(--border-subtle)]">
              <div className="lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
                  <div className="flex items-baseline gap-3">
                    <h2 className="font-editorial text-2xl font-normal capitalize text-[var(--ink-primary)]">
                      {monthHeading}
                    </h2>
                    <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {monthSessionCount} {isId ? "sesi" : "sessions"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToday}
                      className="h-8 cursor-pointer rounded-sm border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    >
                      {isId ? "Hari Ini" : "Today"}
                    </button>
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={handlePrevMonth}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    >
                      <CaretLeft size={15} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={handleNextMonth}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    >
                      <CaretRight size={15} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70">
                  {weekdays.map((wd) => (
                    <div
                      key={wd}
                      className="px-2 py-2.5 text-center font-mono-num text-[10px] font-medium tracking-[0.14em] text-[var(--ink-muted)]"
                    >
                      {wd}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-subtle)]/80">
                  {cells.map((cell) => {
                    const daySessions = sessionsByDay.get(cell.key) ?? []
                    const isSelected = selectedDayKey === cell.key
                    const isToday = cell.key === todayKey
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        onClick={() => {
                          setSelectedDayKey(cell.key)
                          if (!cell.inMonth) {
                            setViewYear(cell.date.getFullYear())
                            setViewMonth(cell.date.getMonth())
                          }
                        }}
                        className={cn(
                          "group relative flex min-h-[82px] cursor-pointer flex-col items-stretch p-1.5 text-left transition-colors sm:min-h-[104px] sm:p-2",
                          isSelected
                            ? "bg-[var(--bg-canvas)]"
                            : cell.inMonth
                              ? "bg-[var(--bg-surface)] hover:bg-[var(--bg-canvas)]/55"
                              : "bg-[var(--bg-canvas)]/35 hover:bg-[var(--bg-canvas)]/60"
                        )}
                      >
                        {isSelected ? (
                          <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--ink-primary)]" />
                        ) : null}

                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={cn(
                              "inline-flex h-6 min-w-6 items-center justify-center rounded-sm px-1 font-mono-num text-xs",
                              isToday
                                ? "bg-[var(--accent-phi)] font-semibold text-[var(--bg-surface)]"
                                : isSelected
                                  ? "font-semibold text-[var(--ink-primary)]"
                                  : cell.inMonth
                                    ? "text-[var(--ink-primary)]"
                                    : "text-[var(--ink-muted)]/55"
                            )}
                          >
                            {cell.date.getDate()}
                          </span>
                          {daySessions.length > 0 ? (
                            <span className="font-mono-num text-[9px] text-[var(--ink-muted)] sm:hidden">
                              {daySessions.length}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1.5 hidden space-y-1 sm:block">
                          {daySessions.slice(0, 2).map((s) => (
                            <div
                              key={s.id}
                              className={cn(
                                "truncate rounded-[2px] border-l-2 px-1.5 py-0.5 text-[10.5px] leading-tight",
                                s.status === "live"
                                  ? "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)]/70 font-medium text-[var(--semantic-loss)]"
                                  : s.status === "upcoming"
                                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/80 font-medium text-[var(--ink-primary)]"
                                    : "border-[var(--border-strong)] bg-[var(--bg-subtle)]/80 text-[var(--ink-secondary)]"
                              )}
                            >
                              <span className="font-mono-num mr-1 text-[9.5px] opacity-80">
                                {formatTime24(s.startsAt)}
                              </span>
                              <span>{s.title}</span>
                            </div>
                          ))}
                          {daySessions.length > 2 ? (
                            <p className="px-1 font-mono-num text-[9.5px] text-[var(--ink-muted)]">
                              +{daySessions.length - 2} {isId ? "lainnya" : "more"}
                            </p>
                          ) : null}
                        </div>

                        {daySessions.length > 0 ? (
                          <div className="mt-auto flex items-center gap-1 pt-1 sm:hidden">
                            {daySessions.slice(0, 3).map((s) => (
                              <span
                                key={s.id}
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  s.status === "live"
                                    ? "bg-[var(--semantic-loss)]"
                                    : s.status === "upcoming"
                                      ? "bg-[var(--accent-phi)]"
                                      : "bg-[var(--border-strong)]"
                                )}
                              />
                            ))}
                          </div>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              </div>

              <aside className="flex flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-4 lg:border-t-0">
                <div className="border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
                  <p className="font-mono-num text-[10px] tracking-[0.16em] text-[var(--accent-phi)] uppercase">
                    {selectedDayKey === todayKey
                      ? isId
                        ? "AGENDA HARI INI"
                        : "TODAY'S SCHEDULE"
                      : isId
                        ? "DETAIL TANGGAL"
                        : "SELECTED DATE"}
                  </p>
                  <h3 className="font-editorial mt-1 text-xl font-normal capitalize text-[var(--ink-primary)]">
                    {formatDateFull(selectedDateObj, locale)}
                  </h3>
                </div>

                {selectedDaySessions.length > 0 ? (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {selectedDaySessions.map((session) => (
                      <div key={session.id} className="space-y-3 p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                            <Clock size={13} className="text-[var(--accent-phi)]" />
                            <span>
                              {isId ? "Mulai" : "Starts"} {formatTime24(session.startsAt)}
                            </span>
                          </span>
                          {session.status === "live" ? (
                            <Badge tone="loss" className="font-mono-num gap-1">
                              <Broadcast size={11} weight="fill" aria-hidden="true" />
                              {t.desk.liveNow}
                            </Badge>
                          ) : session.status === "upcoming" ? (
                            <span className="font-mono-num text-[10.5px] font-medium text-[var(--accent-phi)]">
                              <SessionCountdown targetIso={session.startsAt} locale={locale} />
                            </span>
                          ) : (
                            <span className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                              {isId ? "Selesai" : "Completed"}
                            </span>
                          )}
                        </div>

                        <div>
                          <h4 className="text-base font-semibold text-[var(--ink-primary)]">
                            {session.title}
                          </h4>
                          <p className="mt-1 text-xs text-[var(--ink-muted)]">
                            {session.mentorName} · {formatPlatform(session.platform)}
                          </p>
                          {session.description ? (
                            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                              {session.description}
                            </p>
                          ) : null}
                        </div>

                        {session.allowedRoles.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {session.allowedRoles.map((r) => (
                              <Badge key={r.id} tone="neutral">
                                {r.name}
                              </Badge>
                            ))}
                          </div>
                        ) : null}

                        <div className="space-y-2 pt-1">
                          {session.status === "past" ? (
                            session.hasAccess && session.recordingUrl ? (
                              <a href={session.recordingUrl} target="_blank" rel="noreferrer">
                                <Button variant="secondary" size="sm" className="w-full gap-1.5">
                                  <VideoCamera size={14} aria-hidden="true" />
                                  <span>{t.schedule.watchRecording}</span>
                                </Button>
                              </a>
                            ) : (
                              <p className="text-xs text-[var(--ink-muted)]">
                                {session.hasAccess
                                  ? isId
                                    ? "Rekaman belum diunggah."
                                    : "Recording not uploaded yet."
                                  : t.schedule.lockedRole}
                              </p>
                            )
                          ) : (
                            <>
                              {session.hasAccess && session.joinUrl ? (
                                <a href={session.joinUrl} target="_blank" rel="noreferrer">
                                  <Button
                                    variant={session.status === "live" ? "primary" : "secondary"}
                                    size="sm"
                                    className="w-full gap-1.5"
                                  >
                                    <span>{t.schedule.joinNow}</span>
                                    <ArrowUpRight size={14} aria-hidden="true" />
                                  </Button>
                                </a>
                              ) : (
                                <Badge tone="neutral">
                                  <LockSimple size={12} aria-hidden="true" />
                                  <span>{t.schedule.lockedRole}</span>
                                </Badge>
                              )}
                              <div className="grid grid-cols-2 gap-1.5">
                                <a
                                  href={buildGoogleCalendarUrl(session)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                                >
                                  <CalendarPlus size={13} aria-hidden="true" />
                                  <span>Google Cal</span>
                                </a>
                                <a
                                  href={`/api/schedule/${encodeURIComponent(session.id)}/ics`}
                                  download
                                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                                >
                                  <DownloadSimple size={13} aria-hidden="true" />
                                  <span>.ICS</span>
                                </a>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <div className="space-y-1.5 py-4">
                      <p className="text-sm font-medium text-[var(--ink-primary)]">
                        {isId ? "Tidak ada sesi live pada tanggal ini." : "No live sessions on this date."}
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                        {isId
                          ? "Pilih tanggal bertanda pada kalender untuk melihat jam mulai dan tautan ruang live."
                          : "Select any marked date on the calendar to inspect start time and room access."}
                      </p>
                    </div>

                    {upcoming.length > 0 ? (
                      <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                        <p className="font-mono-num text-[10px] tracking-[0.16em] text-[var(--ink-muted)] uppercase">
                          {isId ? "JADWAL MENDATANG" : "UPCOMING SESSIONS"}
                        </p>
                        <div className="space-y-2">
                          {upcoming.slice(0, 4).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => jumpToSession(s)}
                              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)]"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium text-[var(--ink-primary)]">
                                  {s.title}
                                </p>
                                <p className="font-mono-num mt-0.5 text-[10.5px] text-[var(--ink-muted)]">
                                  {formatDateShort(s.startsAt, locale)} · {formatTime24(s.startsAt)}
                                </p>
                              </div>
                              <CaretRight size={13} className="shrink-0 text-[var(--ink-muted)]" />
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </aside>
            </div>
          </section>
        </div>
      ) : recordings.length === 0 ? (
        <EmptyState title={t.schedule.recordingsTab} description={t.schedule.emptyRecordings} />
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {recordings.map((session) => (
            <div
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6"
            >
              <div className="min-w-0">
                <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                  {formatDateShort(session.startsAt, locale)} · {formatTime24(session.startsAt)} ·{" "}
                  {session.mentorName} · {formatPlatform(session.platform)}
                </p>
                <h3 className="mt-1 text-base font-medium text-[var(--ink-primary)]">
                  {session.title}
                </h3>
              </div>
              <div className="shrink-0">
                {session.hasAccess && session.recordingUrl ? (
                  <a href={session.recordingUrl} target="_blank" rel="noreferrer">
                    <Button variant="secondary" size="sm" className="gap-1.5">
                      <VideoCamera size={15} aria-hidden="true" />
                      <span>{t.schedule.watchRecording}</span>
                    </Button>
                  </a>
                ) : (
                  <Badge tone="neutral">
                    <LockSimple size={12} aria-hidden="true" />
                    <span>
                      {session.hasAccess
                        ? isId
                          ? "Rekaman belum diunggah"
                          : "Recording pending"
                        : t.schedule.lockedRole}
                    </span>
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </BlurFade>
  )
}
