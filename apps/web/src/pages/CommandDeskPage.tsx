import { memo, useCallback, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Broadcast,
  ChartLineUp,
  Flame,
  ListChecks,
  PaperPlaneTilt,
  Plus,
  Scales,
  Target,
  Trophy
} from "@phosphor-icons/react"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import {
  AnimatedCircularProgressBar,
  BentoGrid,
  BlurFade,
  BorderBeam,
  MagicCard,
  MagicPageHeader,
  MagicStatCard,
  NumberTicker,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { Badge, EmptyState, ErrorState, SkeletonRows } from "../components/ui/Primitives"
import { KillzoneNewsStrip } from "../components/KillzoneNewsStrip"
import {
  PerformanceCardStudioModal,
  PerformanceCardTriggerButton
} from "../components/PerformanceCardStudioModal"
import { cn } from "../lib/cn"

const CHART_TICK_STYLE = { fill: "var(--ink-muted)", fontSize: 11 }
const CHART_CURSOR_STYLE = { stroke: "var(--border-strong)", strokeDasharray: "3 3" }
const CHART_TOOLTIP_CONTENT_STYLE = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border-strong)",
  borderRadius: "10px",
  fontSize: "12px",
  color: "var(--ink-primary)"
}
const CHART_TOOLTIP_LABEL_STYLE = { color: "var(--ink-primary)", fontWeight: 600 }
const CHART_TOOLTIP_ITEM_STYLE = { color: "var(--ink-primary)" }

const DeskEquityCurveChart = memo(function DeskEquityCurveChart({
  data
}: {
  data: { date: string; cumulativeR: number }[]
}) {
  return (
    <div className="mt-5 h-64 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="deskEquityGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ink-primary)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--ink-primary)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tick={CHART_TICK_STYLE} />
          <YAxis tick={CHART_TICK_STYLE} unit="R" width={48} />
          <Tooltip
            cursor={CHART_CURSOR_STYLE}
            contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
            labelStyle={CHART_TOOLTIP_LABEL_STYLE}
            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
          />
          <Area
            type="monotone"
            dataKey="cumulativeR"
            stroke="var(--ink-primary)"
            strokeWidth={2}
            dot={data.length <= 3 ? { r: 4, fill: "var(--accent-phi)", strokeWidth: 0 } : false}
            fill="url(#deskEquityGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
})

export function CommandDeskPage() {
  const { me, t, locale } = useApp()
  const [perfCardOpen, setPerfCardOpen] = useState(false)
  const handleClosePerfCard = useCallback(() => setPerfCardOpen(false), [])

  const scheduleQuery = useQuery({
    queryKey: ["schedule"],
    queryFn: () => api.library.schedule(),
    staleTime: 60_000
  })

  const journalQuery = useQuery({
    queryKey: ["journal", "recent"],
    queryFn: () => api.journal.list(),
    staleTime: 30_000
  })

  const analyticsQuery = useQuery({
    queryKey: ["journal", "analytics", "all"],
    queryFn: () => api.journal.analytics(),
    staleTime: 30_000
  })

  const gamificationQuery = useQuery({
    queryKey: ["gamification", "me"],
    queryFn: () => api.gamification.me(),
    staleTime: 30_000
  })

  const nextLive = scheduleQuery.data?.upcoming[0]
  const analytics = analyticsQuery.data?.analytics
  const gamification = gamificationQuery.data?.gamification
  const recentTrades = useMemo(
    () => (journalQuery.data?.trades ?? []).slice(0, 6),
    [journalQuery.data?.trades]
  )
  const completedDailyQuests = useMemo(
    () => (gamification ? gamification.dailyQuests.filter((q) => q.completed).length : 0),
    [gamification]
  )
  const totalR = analytics?.totalR ?? 0
  const winrate = analytics?.winrate ?? 0
  const totalTrades = analytics?.totalTrades ?? 0
  const pf = analytics?.profitFactor

  return (
    <div className="space-y-6">
      <BlurFade>
        <MagicPageHeader
          eyebrow="ΦARK · COMMAND DESK"
          title={
            me?.user.name
              ? locale === "id"
                ? `Halo, ${me.user.name}`
                : `Welcome back, ${me.user.name}`
              : t.desk.title
          }
          description={
            locale === "id"
              ? "Ritme eksekusi, kurva R, dan agenda desk hari ini."
              : "Execution rhythm, R curve, and today's desk agenda."
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {me?.user.id ? (
                <PerformanceCardTriggerButton
                  locale={locale}
                  onClick={() => setPerfCardOpen(true)}
                />
              ) : null}
              <Link
                to="/app/journal/new"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--ink-primary)] px-4 text-sm font-medium text-[var(--bg-canvas)] shadow-xs transition-all duration-150 hover:opacity-92 active:scale-[0.985]"
              >
                <Plus size={16} aria-hidden="true" />
                <span>{t.desk.logNewTrade}</span>
              </Link>
            </div>
          }
        />
      </BlurFade>

      {me && !me.user.telegramUserId ? (
        <BlurFade delay={0.04}>
          <ShineBorder tone="phi">
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]">
                  <PaperPlaneTilt size={18} aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-[var(--ink-primary)]">
                  {t.desk.linkBannerTitle}
                </p>
              </div>
              <Link
                to="/app/settings"
                className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
              >
                <span>{t.desk.linkBannerAction}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </ShineBorder>
        </BlurFade>
      ) : null}

      <BlurFade delay={0.05}>
        <KillzoneNewsStrip />
      </BlurFade>

      <BlurFade delay={0.07}>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MagicStatCard
            tone={totalR >= 0 ? "profit" : "loss"}
            icon={<ChartLineUp size={15} aria-hidden="true" />}
            label={t.desk.netR}
            value={
              <span
                className={cn(
                  totalR >= 0 ? "text-[var(--semantic-profit)]" : "text-[var(--semantic-loss)]"
                )}
              >
                <NumberTicker value={totalR} prefix={totalR > 0 ? "+" : ""} suffix="R" />
              </span>
            }
            sublabel={
              analytics?.netPnl !== undefined
                ? `Net P&L ${analytics.netPnl >= 0 ? "+" : "-"}$${Math.abs(analytics.netPnl).toFixed(2)}`
                : undefined
            }
          />

          <MagicStatCard
            tone="phi"
            icon={<Target size={15} aria-hidden="true" />}
            label={t.desk.winrate}
            value={<NumberTicker value={winrate} decimals={1} suffix="%" />}
            sublabel={
              locale === "id" ? "Konsistensi eksekusi" : "Execution consistency"
            }
            trailing={
              <AnimatedCircularProgressBar
                value={winrate}
                max={100}
                size={52}
                strokeWidth={5}
                tone="phi"
                label={`${Math.round(winrate)}%`}
              />
            }
          />

          <MagicStatCard
            tone="ink"
            icon={<Scales size={15} aria-hidden="true" />}
            label="Profit Factor"
            value={
              <span className="font-mono-num">
                {pf === null || pf === undefined ? (totalTrades > 0 ? "∞" : "0.00") : pf.toFixed(2)}
              </span>
            }
            sublabel={
              locale === "id" ? "Rasio gross win / loss" : "Gross profit to loss ratio"
            }
          />

          <MagicStatCard
            tone="ink"
            icon={<ListChecks size={15} aria-hidden="true" />}
            label={t.desk.loggedTrades}
            value={<NumberTicker value={totalTrades} decimals={0} />}
            sublabel={
              locale === "id" ? "Total eksekusi tercatat" : "Total logged executions"
            }
          />
        </section>
      </BlurFade>

      {analytics && analytics.insights.length > 0 ? (
        <BlurFade delay={0.08}>
          <section className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-3">
              <span className="font-mono-num text-[10px] font-medium tracking-[0.18em] text-[var(--accent-phi)] uppercase">
                EDGE &amp; LEAK RADAR
              </span>
              <Link
                to="/app/journal"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
              >
                <span>{locale === "id" ? "Buka Analitik Penuh" : "Full Analytics"}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
            <div
              className={cn(
                "grid divide-y divide-[var(--border-subtle)] md:divide-x md:divide-y-0",
                analytics.insights.length === 1
                  ? "md:grid-cols-1"
                  : analytics.insights.length === 2
                    ? "md:grid-cols-2"
                    : "md:grid-cols-3"
              )}
            >
              {analytics.insights.map((ins, idx) => (
                <div key={idx} className="space-y-1 px-5 py-3.5">
                  <p
                    className={cn(
                      "font-mono-num text-[10px] font-semibold tracking-[0.12em] uppercase",
                      ins.kind === "edge"
                        ? "text-[var(--semantic-profit)]"
                        : ins.kind === "leak"
                          ? "text-[var(--semantic-loss)]"
                          : "text-[var(--accent-phi)]"
                    )}
                  >
                    {locale === "id" ? ins.titleId : ins.titleEn}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {locale === "id" ? ins.detailId : ins.detailEn}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </BlurFade>
      ) : null}

      {me?.user.id ? (
        <PerformanceCardStudioModal
          open={perfCardOpen}
          onClose={handleClosePerfCard}
          userId={me.user.id}
          handle={me.user.discordUsername || me.user.telegramUsername || me.user.name}
          locale={locale}
        />
      ) : null}

      {gamification ? (
        <BlurFade delay={0.09}>
          <ShineBorder tone="phi" innerClassName="px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] text-xl text-[var(--accent-phi)]"
                  style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                >
                  {gamification.rank.roman}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--ink-primary)]">
                      {gamification.rank.roman} · {gamification.rank.name}
                    </span>
                    <Badge tone="phi" className="font-mono-num">
                      <NumberTicker value={gamification.phiPoints} decimals={0} suffix=" ΦP" />
                    </Badge>
                    <Badge
                      tone={gamification.dailyStreak.activeToday ? "profit" : "neutral"}
                      className="font-mono-num"
                    >
                      <Flame size={12} weight="fill" aria-hidden="true" />
                      <span>
                        {gamification.dailyStreak.current}{" "}
                        {locale === "id" ? "hari streak" : "day streak"}
                      </span>
                    </Badge>
                    {gamification.stats.planAccuracyPct !== null ? (
                      <Badge tone="profit" className="font-mono-num">
                        {gamification.stats.planAccuracyPct}%{" "}
                        {locale === "id" ? "akurasi plan" : "plan accuracy"}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <div className="h-1.5 w-40 overflow-hidden rounded-full bg-[var(--bg-subtle)] sm:w-56">
                      <div
                        className="h-full rounded-full bg-[var(--accent-phi)] transition-all duration-500"
                        style={{ width: `${gamification.progressPercent}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {completedDailyQuests}/{gamification.dailyQuests.length}{" "}
                      {locale === "id" ? "misi harian" : "daily quests"} ·{" "}
                      {gamification.stats.unlockedBadges}/{gamification.stats.totalBadges} badges
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/app/plans"
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
                >
                  <span>{locale === "id" ? "Daily Plan" : "Daily Plan"}</span>
                </Link>
                <Link
                  to="/app/challenges"
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
                >
                  <span>{locale === "id" ? "Tantangan" : "Challenges"}</span>
                </Link>
                <Link
                  to="/app/leaderboard"
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
                >
                  <Trophy size={14} aria-hidden="true" />
                  <span>Leaderboard</span>
                </Link>
                <Link
                  to="/app/profile"
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
                >
                  <span>{locale === "id" ? "Profil & Rank" : "Profile & Rank"}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </ShineBorder>
        </BlurFade>
      ) : null}

      <BlurFade delay={0.11}>
        <BentoGrid>
          <div className="space-y-5 lg:col-span-7">
            {nextLive?.status === "live" ? (
              <BorderBeam active tone="live">
                <div className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      {t.desk.nextLive}
                    </span>
                    <Badge tone="loss">
                      <Broadcast size={12} weight="fill" aria-hidden="true" />
                      <span>{t.desk.liveNow}</span>
                    </Badge>
                  </div>
                  <h2 className="font-editorial mt-3 text-3xl font-semibold text-[var(--ink-primary)]">
                    {nextLive.title}
                  </h2>
                  <p className="mt-2 font-mono-num text-xs text-[var(--ink-secondary)]">
                    {new Date(nextLive.startsAt).toLocaleString()} · {nextLive.mentorName} ·{" "}
                    {nextLive.platform.replace("_", " ").toUpperCase()}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {nextLive.hasAccess && nextLive.joinUrl ? (
                      <a
                        href={nextLive.joinUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg bg-[var(--ink-primary)] px-3 text-xs font-medium text-[var(--bg-canvas)] shadow-xs transition-all duration-150 hover:opacity-92"
                      >
                        {t.desk.joinSession}
                      </a>
                    ) : (
                      <Badge tone="neutral">{t.schedule.lockedRole}</Badge>
                    )}
                    <Link
                      to="/app/schedule"
                      className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
                    >
                      {t.desk.viewSchedule}
                    </Link>
                  </div>
                </div>
              </BorderBeam>
            ) : (
              <ShineBorder tone="monochrome">
                <div className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                      {t.desk.nextLive}
                    </span>
                    <Link
                      to="/app/schedule"
                      className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      {t.desk.viewSchedule} →
                    </Link>
                  </div>

                  {scheduleQuery.isLoading ? (
                    <div className="mt-4">
                      <SkeletonRows rows={2} label={t.common.loading} />
                    </div>
                  ) : scheduleQuery.isError ? (
                    <div className="mt-4">
                      <ErrorState
                        message={t.common.errorGeneric}
                        onRetry={() => scheduleQuery.refetch()}
                        retryLabel={t.common.retry}
                      />
                    </div>
                  ) : nextLive ? (
                    <div className="mt-3">
                      <h2 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
                        {nextLive.title}
                      </h2>
                      <p className="mt-2 font-mono-num text-xs text-[var(--ink-secondary)]">
                        {new Date(nextLive.startsAt).toLocaleString()} · {nextLive.mentorName} ·{" "}
                        {nextLive.platform.replace("_", " ").toUpperCase()}
                      </p>
                      <div className="mt-5 flex flex-wrap items-center gap-2.5">
                        {nextLive.hasAccess && nextLive.joinUrl ? (
                          <a
                            href={nextLive.joinUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg bg-[var(--ink-primary)] px-3 text-xs font-medium text-[var(--bg-canvas)] shadow-xs transition-all duration-150 hover:opacity-92"
                          >
                            {t.desk.joinSession}
                          </a>
                        ) : (
                          <Badge tone="neutral">{t.schedule.lockedRole}</Badge>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-[var(--ink-secondary)]">
                      {t.desk.noUpcomingLive}
                    </p>
                  )}
                </div>
              </ShineBorder>
            )}

            <MagicCard className="p-6">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono-num text-[11px] tracking-wider text-[var(--accent-phi)] uppercase">
                    EQUITY CURVE
                  </p>
                  <h2 className="phark-heading-sans mt-0.5 text-lg font-semibold text-[var(--ink-primary)]">
                    {t.desk.equityCurveTitle}
                  </h2>
                </div>
                <Badge tone="neutral" className="font-mono-num">
                  R-Multiple
                </Badge>
              </div>
              {analyticsQuery.isLoading ? (
                <div className="mt-5">
                  <SkeletonRows rows={3} label={t.common.loading} />
                </div>
              ) : analyticsQuery.isError ? (
                <div className="mt-4">
                  <ErrorState
                    message={t.common.errorGeneric}
                    onRetry={() => analyticsQuery.refetch()}
                    retryLabel={t.common.retry}
                  />
                </div>
              ) : analytics && analytics.equityCurve.length > 0 ? (
                <DeskEquityCurveChart data={analytics.equityCurve} />
              ) : (
                <div className="mt-4">
                  <EmptyState
                    title={t.desk.emptyTradesTitle}
                    description={t.desk.emptyTradesDesc}
                    action={
                      <Link
                        to="/app/journal/new"
                        className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg bg-[var(--ink-primary)] px-3 text-xs font-medium text-[var(--bg-canvas)] shadow-xs transition-all duration-150 hover:opacity-92"
                      >
                        {t.desk.logNewTrade}
                      </Link>
                    }
                  />
                </div>
              )}
            </MagicCard>
          </div>

          <MagicCard className="p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <p className="font-mono-num text-[11px] tracking-wider text-[var(--accent-phi)] uppercase">
                  EXECUTION STREAM
                </p>
                <h2 className="phark-heading-sans mt-0.5 text-lg font-semibold text-[var(--ink-primary)]">
                  {t.desk.recentTradesTitle}
                </h2>
              </div>
              <Link
                to="/app/journal"
                className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {t.desk.openLedger} →
              </Link>
            </div>

            {journalQuery.isLoading ? (
              <div className="mt-4">
                <SkeletonRows rows={4} label={t.common.loading} />
              </div>
            ) : journalQuery.isError ? (
              <div className="mt-4">
                <ErrorState
                  message={t.common.errorGeneric}
                  onRetry={() => journalQuery.refetch()}
                  retryLabel={t.common.retry}
                />
              </div>
            ) : recentTrades.length === 0 ? (
              <p className="mt-5 text-sm text-[var(--ink-muted)]">{t.desk.emptyTradesDesc}</p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                {recentTrades.map((trade) => {
                  const isLong = trade.direction === "long"
                  return (
                    <li key={trade.id}>
                      <Link
                        to={`/app/journal/${trade.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-3 transition-colors hover:bg-[var(--bg-subtle)]/60"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                              isLong
                                ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                                : "border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                            )}
                          >
                            {isLong ? (
                              <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
                            ) : (
                              <ArrowDownRight size={15} weight="bold" aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-num text-sm font-semibold text-[var(--ink-primary)]">
                                {trade.symbol}
                              </span>
                              {trade.chartCount ? (
                                <Badge tone="neutral" className="font-mono-num">
                                  {trade.chartCount} TF
                                </Badge>
                              ) : null}
                            </div>
                            <p className="mt-0.5 font-mono-num text-[11px] text-[var(--ink-muted)]">
                              {new Date(trade.openedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="text-right font-mono-num text-sm font-semibold">
                          {trade.rMultiple !== null ? (
                            <span
                              className={
                                trade.rMultiple >= 0
                                  ? "text-[var(--semantic-profit)]"
                                  : "text-[var(--semantic-loss)]"
                              }
                            >
                              {trade.rMultiple > 0 ? "+" : ""}
                              {trade.rMultiple.toFixed(2)}R
                            </span>
                          ) : (
                            <span className="text-[var(--ink-muted)]">Open</span>
                          )}
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </MagicCard>
        </BentoGrid>
      </BlurFade>
    </div>
  )
}
