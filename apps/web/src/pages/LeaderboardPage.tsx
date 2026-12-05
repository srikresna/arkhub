import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowRight,
  Award,
  Crosshair,
  Eye,
  Flame,
  Sparkles,
  Trophy,
  User
} from "lucide-react"
import { api, type LeaderboardCategory, type LeaderboardEntry } from "../lib/api"
import { useApp } from "../lib/context"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SegmentedTabs,
  SkeletonRows,
  Switch,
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
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"

function renderPrimaryMetric(
  entry: LeaderboardEntry,
  category: LeaderboardCategory,
  isId: boolean
) {
  if (category === "accuracy") {
    return (
      <div>
        <span className="font-mono-num text-sm font-semibold text-[var(--semantic-profit)]">
          {entry.planAccuracyPct !== null ? `${entry.planAccuracyPct}%` : "—"}
        </span>
        <span className="ml-1.5 font-mono-num text-[11px] text-[var(--ink-muted)]">
          ({entry.validPlans}/{entry.reviewedPlans})
        </span>
      </div>
    )
  }
  if (category === "best_rr") {
    return (
      <span
        className={cn(
          "font-mono-num text-sm font-semibold",
          (entry.bestRMultiple ?? 0) >= 3
            ? "text-[var(--accent-phi)]"
            : (entry.bestRMultiple ?? 0) > 0
              ? "text-[var(--semantic-profit)]"
              : "text-[var(--ink-muted)]"
        )}
      >
        {entry.bestRMultiple !== null
          ? `${entry.bestRMultiple > 0 ? "+" : ""}${entry.bestRMultiple.toFixed(2)}R`
          : "—"}
      </span>
    )
  }
  if (category === "streak") {
    return (
      <div className="inline-flex items-center gap-1 font-mono-num text-sm font-semibold text-[var(--accent-phi)]">
        <Flame className="h-3.5 w-3.5" />
        <span>
          {entry.dailyStreak} {isId ? "hari" : "days"}
        </span>
      </div>
    )
  }
  return (
    <span className="font-mono-num text-sm font-semibold text-[var(--accent-phi)]">
      {entry.points.toLocaleString()} ΦP
    </span>
  )
}

export function LeaderboardPage() {
  const { locale, t } = useApp()
  const isId = locale === "id"
  const { notify } = useToast()
  const queryClient = useQueryClient()

  const [category, setCategory] = useState<LeaderboardCategory>("points")
  const [period, setPeriod] = useState<"monthly" | "all">("monthly")

  const leaderboardQuery = useQuery({
    queryKey: ["gamification", "leaderboard", category, period],
    queryFn: () => api.gamification.leaderboard({ category, period }),
    placeholderData: keepPreviousData,
    staleTime: 30_000
  })

  const optInMutation = useMutation({
    mutationFn: (next: boolean) => api.gamification.updatePreferences({ leaderboardOptIn: next }),
    onSuccess: (_res, next) => {
      queryClient.invalidateQueries({ queryKey: ["gamification"] })
      notify(
        next
          ? isId
            ? "Profil ditampilkan di Leaderboard."
            : "Profile visible on Leaderboard."
          : isId
            ? "Profil disembunyikan dari Leaderboard."
            : "Profile hidden from Leaderboard.",
        "info"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const data = leaderboardQuery.data
  const entries = data?.entries ?? []
  const topThree = useMemo(() => entries.slice(0, 3), [entries])

  return (
    <div className="space-y-6">
      <BlurFade delay={0.02}>
        <MagicPageHeader
          eyebrow="HALL OF DISCIPLINE & PRECISION"
          title={isId ? "Leaderboard Komunitas" : "Community Leaderboard"}
          description={
            isId
              ? "Peringkat transparan berbasis proses disiplin ΦP, akurasi Trading Plan, Best RR Sniper, dan konsistensi Daily Streak. Klik nama member untuk melihat profil lengkap."
              : "Transparent rankings by ΦP discipline, Trading Plan accuracy, Best RR Sniper, and Daily Streak consistency. Click any trader to inspect their profile."
          }
          actions={
            <Link to="/app/profile">
              <Button variant="secondary" size="sm" className="gap-1.5">
                <User className="h-3.5 w-3.5" />
                {isId ? "Profil & Rank Saya" : "My Profile & Rank"}
              </Button>
            </Link>
          }
        />
      </BlurFade>

      <BlurFade delay={0.05}>
        <MagicCard className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs<LeaderboardCategory>
              layoutId="lb-category-tabs"
              value={category}
              onChange={setCategory}
              ariaLabel="Leaderboard category"
              options={[
                { value: "points", label: isId ? "Disiplin ΦP" : "Discipline ΦP" },
                { value: "accuracy", label: isId ? "Akurasi Plan %" : "Plan Accuracy %" },
                { value: "best_rr", label: "Best RR Sniper" },
                { value: "streak", label: "Daily Streak" }
              ]}
            />

            <div
              aria-hidden={category !== "points"}
              className={cn("min-h-[34px] transition-opacity duration-150", category === "points" ? "opacity-100" : "pointer-events-none opacity-0")}
            >
              <SegmentedTabs<"monthly" | "all">
                layoutId="lb-period-tabs"
                compact
                value={period}
                onChange={setPeriod}
                options={[
                  { value: "monthly", label: isId ? "Bulan Ini" : "This Month" },
                  { value: "all", label: isId ? "Sepanjang Masa" : "All-Time" }
                ]}
              />
            </div>
          </div>
        </MagicCard>
      </BlurFade>

      {data?.communityQuests && data.communityQuests.length > 0 ? (
        <BlurFade delay={0.08}>
          <ShineBorder tone="phi" innerClassName="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--accent-phi)]" />
                <div>
                  <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                    LIVE COMMUNITY COLLECTIVE QUESTS
                  </p>
                  <h2 className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)]">
                    {isId ? "Misi Bersama Desk ΦARK" : "ΦARK Collective Desk Quests"}
                  </h2>
                </div>
              </div>
              <Link to="/app/plans">
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <span>{isId ? "Kontribusi Plan Sekarang" : "Contribute a Plan"}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              {data.communityQuests.map((quest) => {
                const pct = Math.min(
                  100,
                  Math.round((quest.progress / Math.max(1, quest.target)) * 100)
                )
                return (
                  <div
                    key={quest.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[var(--ink-primary)]">
                          {isId ? quest.titleId : quest.titleEn}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          {isId ? quest.descriptionId : quest.descriptionEn}
                        </p>
                      </div>
                      <Badge tone={quest.completed ? "profit" : "phi"} className="font-mono-num shrink-0">
                        +{quest.rewardPoints} ΦP
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center gap-2.5">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500",
                            quest.completed ? "bg-[var(--semantic-profit)]" : "bg-[var(--accent-phi)]"
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                        {quest.progress}/{quest.target}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </ShineBorder>
        </BlurFade>
      ) : null}

      {leaderboardQuery.isLoading ? (
        <SkeletonRows rows={5} label="Loading leaderboard" />
      ) : leaderboardQuery.isError ? (
        <ErrorState
          message={(leaderboardQuery.error as Error).message}
          onRetry={() => leaderboardQuery.refetch()}
          retryLabel={isId ? "Coba Lagi" : "Retry"}
        />
      ) : entries.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            title={isId ? "Belum ada member yang tampil di leaderboard" : "No members on leaderboard yet"}
            description={
              isId
                ? "Aktifkan opsi Tampilkan di Leaderboard di bawah untuk ikut berpartisipasi."
                : "Enable Leaderboard visibility below to participate."
            }
          />
          <MagicCard className="p-4 sm:px-6">
            <Switch
              checked={data?.leaderboardOptIn ?? true}
              disabled={optInMutation.isPending}
              onChange={(next) => optInMutation.mutate(next)}
              label={
                isId
                  ? "Tampilkan profil saya di Leaderboard Komunitas"
                  : "Display my profile on the Community Leaderboard"
              }
              description={
                isId
                  ? "Hanya menampilkan handle, Φ Rank, akurasi plan, Best RR, dan streak. Nominal $ P&L tidak pernah dibagikan."
                  : "Only shows handle, Φ Rank, plan accuracy, Best RR, and streak. Dollar P&L is never exposed."
              }
            />
          </MagicCard>
        </div>
      ) : (
        <>
          <BlurFade delay={0.12}>
            <div className="grid gap-4 lg:grid-cols-3">
              {topThree.map((entry, idx) => {
                const tone = idx === 0 ? "phi" : idx === 1 ? "profit" : "ink"
                return (
                  <Link key={entry.userId} to={`/app/profile/${entry.userId}`} className="block min-w-0">
                    <MagicCard
                      gradientTone={tone}
                      className="p-5 transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "font-mono-num flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm font-bold",
                              idx === 0
                                ? "border-[var(--accent-phi)] bg-[var(--accent-phi)] text-white"
                                : "border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
                            )}
                          >
                            #{entry.position}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                              φ {entry.handle}
                            </p>
                            <p className="font-mono-num truncate text-[11px] text-[var(--ink-muted)]">
                              Rank {entry.rankRoman} · {entry.rankName}
                            </p>
                          </div>
                        </div>
                        <Badge tone={entry.roleBadgeTone} className="shrink-0">
                          {entry.roleName}
                        </Badge>
                      </div>

                      <div className="mt-4 flex items-end justify-between border-t border-[var(--border-subtle)] pt-3">
                        <div>
                          <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                            {category === "points"
                              ? period === "monthly"
                                ? isId
                                  ? "ΦP Bulan Ini"
                                  : "Monthly ΦP"
                                : "Total ΦP"
                              : category === "accuracy"
                                ? isId
                                  ? "Akurasi Plan"
                                  : "Plan Accuracy"
                                : category === "best_rr"
                                  ? "Best RR"
                                  : "Daily Streak"}
                          </p>
                          <div className="mt-0.5">
                            {renderPrimaryMetric(entry, category, isId)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <Award className="h-3 w-3 text-[var(--accent-phi)]" />
                            {entry.unlockedBadges}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <Flame className="h-3 w-3 text-[var(--accent-phi)]" />
                            {entry.dailyStreak}d
                          </span>
                        </div>
                      </div>
                    </MagicCard>
                  </Link>
                )
              })}
            </div>
          </BlurFade>

          <BlurFade delay={0.15}>
            <MagicCard className="overflow-hidden p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)]/70">
                      <TableHead className="w-16 px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">
                        #
                      </TableHead>
                      <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">
                        Trader
                      </TableHead>
                      <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">
                        Rank
                      </TableHead>
                      <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <Trophy className="h-3.5 w-3.5" />
                          {period === "monthly" && category === "points" ? "ΦP (M)" : "ΦP"}
                        </span>
                      </TableHead>
                      <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5" />
                          {isId ? "Akurasi" : "Accuracy"}
                        </span>
                      </TableHead>
                      <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <Crosshair className="h-3.5 w-3.5" />
                          Best RR
                        </span>
                      </TableHead>
                      <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3.5 w-3.5" />
                          Streak
                        </span>
                      </TableHead>
                      <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">
                        Badges
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entries.map((entry) => (
                      <TableRow
                        key={entry.userId}
                        className={cn(
                          "border-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle)]/55",
                          entry.isCurrentUser && "bg-[var(--accent-phi-soft)]/35"
                        )}
                      >
                        <TableCell className="px-4 py-3.5 font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                          #{entry.position}
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <Link
                            to={`/app/profile/${entry.userId}`}
                            className="inline-flex items-center gap-2 font-medium text-[var(--ink-primary)] hover:text-[var(--accent-phi)]"
                          >
                            <span>φ {entry.handle}</span>
                            <Badge tone={entry.roleBadgeTone}>{entry.roleName}</Badge>
                            {entry.isCurrentUser ? (
                              <Badge tone="ink">{isId ? "Kamu" : "You"}</Badge>
                            ) : null}
                          </Link>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 font-mono-num text-xs text-[var(--ink-secondary)]">
                          {entry.rankRoman} · {entry.rankName}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-right font-mono-num text-xs font-semibold text-[var(--accent-phi)]">
                          {entry.points.toLocaleString()} ΦP
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-right font-mono-num text-xs">
                          {entry.planAccuracyPct !== null ? (
                            <span className="font-semibold text-[var(--semantic-profit)]">
                              {entry.planAccuracyPct}%
                            </span>
                          ) : (
                            <span className="text-[var(--ink-muted)]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-right font-mono-num text-xs">
                          {entry.bestRMultiple !== null ? (
                            <span
                              className={cn(
                                "font-semibold",
                                entry.bestRMultiple >= 3
                                  ? "text-[var(--accent-phi)]"
                                  : entry.bestRMultiple > 0
                                    ? "text-[var(--semantic-profit)]"
                                    : "text-[var(--semantic-loss)]"
                              )}
                            >
                              {entry.bestRMultiple > 0 ? "+" : ""}
                              {entry.bestRMultiple.toFixed(2)}R
                            </span>
                          ) : (
                            <span className="text-[var(--ink-muted)]">—</span>
                          )}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-right font-mono-num text-xs font-medium text-[var(--ink-primary)]">
                          {entry.dailyStreak}d
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-right font-mono-num text-xs text-[var(--ink-secondary)]">
                          {entry.totalBadgeTiersUnlocked !== undefined
                            ? `${entry.totalBadgeTiersUnlocked}/${entry.maxTotalBadgeTiers ?? 80}T`
                            : `${entry.unlockedBadges}/16`}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4 sm:px-6">
                <Switch
                  checked={data?.leaderboardOptIn ?? true}
                  disabled={optInMutation.isPending}
                  onChange={(next) => optInMutation.mutate(next)}
                  label={
                    isId
                      ? "Tampilkan profil saya di Leaderboard Komunitas"
                      : "Display my profile on the Community Leaderboard"
                  }
                  description={
                    isId
                      ? "Hanya menampilkan handle, Φ Rank, akurasi plan, Best RR, dan streak. Nominal $ P&L tidak pernah dibagikan."
                      : "Only shows handle, Φ Rank, plan accuracy, Best RR, and streak. Dollar P&L is never exposed."
                  }
                />
              </div>
            </MagicCard>
          </BlurFade>
        </>
      )}
    </div>
  )
}
