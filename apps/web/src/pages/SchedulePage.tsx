import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Broadcast, LockSimple, VideoCamera } from "@phosphor-icons/react"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import {
  BlurFade,
  BorderBeam,
  MagicCard,
  MagicPageHeader,
  ShimmerButton,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SegmentedTabs,
  SkeletonRows
} from "../components/ui/Primitives"

function formatCountdown(targetIso: string, nowMs: number, locale: "id" | "en"): string {
  const diffMin = Math.max(0, Math.floor((new Date(targetIso).getTime() - nowMs) / 60000))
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

export function SchedulePage() {
  const { t, locale } = useApp()
  const [tab, setTab] = useState<"upcoming" | "recordings">("upcoming")
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const scheduleQuery = useQuery({
    queryKey: ["schedule"],
    queryFn: () => api.library.schedule()
  })

  const upcoming = scheduleQuery.data?.upcoming ?? []
  const recordings = scheduleQuery.data?.recordings ?? []
  const featured = upcoming[0]
  const restUpcoming = upcoming.slice(1)

  const renderFeaturedBody = () => {
    if (!featured) return null
    return (
      <div className="p-6">
        <div className="flex flex-wrap items-center gap-2">
          {featured.status === "live" ? (
            <Badge tone="loss">
              <Broadcast size={12} weight="fill" aria-hidden="true" />
              <span>{t.desk.liveNow}</span>
            </Badge>
          ) : (
            <Badge tone="ink" className="font-mono-num">
              {formatCountdown(featured.startsAt, nowMs, locale)}
            </Badge>
          )}
          {featured.allowedRoles.map((r) => (
            <Badge key={r.id} tone="neutral">
              {r.name}
            </Badge>
          ))}
        </div>
        <h2 className="font-editorial mt-3 text-3xl font-semibold text-[var(--ink-primary)]">
          {featured.title}
        </h2>
        {featured.description ? (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            {featured.description}
          </p>
        ) : null}
        <p className="mt-3 font-mono-num text-xs text-[var(--ink-muted)]">
          {new Date(featured.startsAt).toLocaleString()} · {featured.mentorName} ·{" "}
          {featured.platform.replace("_", " ").toUpperCase()}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {featured.hasAccess && featured.joinUrl ? (
            <a href={featured.joinUrl} target="_blank" rel="noreferrer">
              <ShimmerButton size="sm">{t.schedule.joinNow}</ShimmerButton>
            </a>
          ) : (
            <Badge tone="neutral">
              <LockSimple size={12} aria-hidden="true" />
              <span>{t.schedule.lockedRole}</span>
            </Badge>
          )}
        </div>
      </div>
    )
  }

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="LIVE ROOMS · TELEGRAM · DISCORD · MEET"
        title={t.schedule.title}
        description={
          locale === "id"
            ? "Jadwal bedah chart live bersama mentor serta arsip rekaman sesi."
            : "Live chart breakdown schedule with mentors and recorded session archives."
        }
        actions={
          <SegmentedTabs
            layoutId="schedule-view-tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: "upcoming", label: `${t.schedule.upcomingTab} (${upcoming.length})` },
              { value: "recordings", label: `${t.schedule.recordingsTab} (${recordings.length})` }
            ]}
          />
        }
      />

      {scheduleQuery.isLoading ? (
        <SkeletonRows rows={4} label={t.common.loading} />
      ) : scheduleQuery.isError ? (
        <ErrorState
          message={t.common.errorGeneric}
          onRetry={() => scheduleQuery.refetch()}
          retryLabel={t.common.retry}
        />
      ) : tab === "upcoming" ? (
        upcoming.length === 0 ? (
          <EmptyState title={t.schedule.upcomingTab} description={t.schedule.emptyUpcoming} />
        ) : (
          <div className="space-y-5">
            {featured ? (
              featured.status === "live" ? (
                <BorderBeam active tone="live">
                  {renderFeaturedBody()}
                </BorderBeam>
              ) : (
                <ShineBorder tone="phi">{renderFeaturedBody()}</ShineBorder>
              )
            ) : null}

            {restUpcoming.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {restUpcoming.map((session) => (
                  <MagicCard key={session.id} className="p-5">
                    <div className="flex h-full flex-col justify-between gap-4">
                      <div>
                        <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                          {new Date(session.startsAt).toLocaleString()} · {session.mentorName}
                        </p>
                        <h3 className="mt-1.5 text-base font-semibold text-[var(--ink-primary)]">
                          {session.title}
                        </h3>
                        <p className="mt-1 font-mono-num text-[11px] text-[var(--accent-phi)]">
                          {formatCountdown(session.startsAt, nowMs, locale)}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {session.allowedRoles.map((r) => (
                            <Badge key={r.id} tone="neutral">
                              {r.name}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-end border-t border-[var(--border-subtle)] pt-3">
                        {session.hasAccess && session.joinUrl ? (
                          <a href={session.joinUrl} target="_blank" rel="noreferrer">
                            <Button variant="secondary" size="sm">
                              {t.schedule.joinNow}
                            </Button>
                          </a>
                        ) : (
                          <Badge tone="neutral">
                            <LockSimple size={12} aria-hidden="true" />
                            <span>{t.schedule.lockedRole}</span>
                          </Badge>
                        )}
                      </div>
                    </div>
                  </MagicCard>
                ))}
              </div>
            ) : null}
          </div>
        )
      ) : recordings.length === 0 ? (
        <EmptyState title={t.schedule.recordingsTab} description={t.schedule.emptyRecordings} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {recordings.map((session) => (
            <MagicCard key={session.id} className="p-5">
              <div className="flex h-full flex-col justify-between gap-4">
                <div>
                  <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {new Date(session.startsAt).toLocaleDateString()} · {session.mentorName}
                  </p>
                  <h3 className="mt-1.5 text-base font-semibold text-[var(--ink-primary)]">
                    {session.title}
                  </h3>
                </div>
                <div className="flex items-center justify-end border-t border-[var(--border-subtle)] pt-3">
                  {session.hasAccess && session.recordingUrl ? (
                    <a href={session.recordingUrl} target="_blank" rel="noreferrer">
                      <Button variant="secondary" size="sm">
                        <VideoCamera size={15} aria-hidden="true" />
                        <span>{t.schedule.watchRecording}</span>
                      </Button>
                    </a>
                  ) : (
                    <Badge tone="neutral">
                      <LockSimple size={12} aria-hidden="true" />
                      <span>
                        {session.hasAccess
                          ? locale === "id"
                            ? "Rekaman belum diunggah"
                            : "Recording pending"
                          : t.schedule.lockedRole}
                      </span>
                    </Badge>
                  )}
                </div>
              </div>
            </MagicCard>
          ))}
        </div>
      )}
    </BlurFade>
  )
}
