import { memo, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Users
} from "lucide-react"
import {
  formatPeriodKeyLabel,
  getCurrentPeriodKey,
  type WeeklyChallengeDifficulty,
  type WeeklyChallengeRuleType
} from "@phark/shared"
import { api, type WeeklyChallengeRecord } from "../lib/api"
import { useApp } from "../lib/context"
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Select,
  SkeletonRows,
  Textarea
} from "../components/ui/Primitives"
import {
  BlurFade,
  MagicCard,
  MagicPageHeader,
  MagicStatCard,
  NumberTicker,
  ShimmerButton,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"

function formatCountdown(targetIso: string, isId: boolean): string {
  const targetMs = new Date(targetIso).getTime()
  if (!Number.isFinite(targetMs)) return "—"
  const diff = targetMs - Date.now()
  if (diff <= 0) return isId ? "Minggu berakhir" : "Week ended"
  const totalMinutes = Math.floor(diff / 60_000)
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const mins = totalMinutes % 60
  return isId ? `${days}h ${hours}j ${mins}m` : `${days}d ${hours}h ${mins}m`
}

const WeekCountdown = memo(function WeekCountdown({
  targetIso,
  isId
}: {
  targetIso: string
  isId: boolean
}) {
  const [text, setText] = useState(() => formatCountdown(targetIso, isId))

  useEffect(() => {
    const update = () => setText(formatCountdown(targetIso, isId))
    update()
    const timer = window.setInterval(update, 30_000)
    return () => window.clearInterval(timer)
  }, [targetIso, isId])

  return <>{text}</>
})

function getActionPath(ruleType: WeeklyChallengeRuleType): string {
  if (
    ruleType === "no_off_plan_week" ||
    ruleType === "top_down_week" ||
    ruleType === "sniper_rr_week" ||
    ruleType === "mentor_submit_week"
  ) {
    return "/app/journal/new"
  }
  return "/app/plans"
}

export function ChallengesPage() {
  const { me, locale, t } = useApp()
  const isId = locale === "id"
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const canManage = Boolean(me?.isAdmin || me?.isMentor)

  const currentWeekKey = useMemo(() => getCurrentPeriodKey("weekly"), [])
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(currentWeekKey)

  const [createOpen, setCreateOpen] = useState(false)
  const [titleId, setTitleId] = useState("")
  const [descriptionId, setDescriptionId] = useState("")
  const [ruleType, setRuleType] = useState<WeeklyChallengeRuleType>("no_off_plan_week")
  const [target, setTarget] = useState("3")
  const [difficulty, setDifficulty] = useState<WeeklyChallengeDifficulty>("hard")
  const [rewardPoints, setRewardPoints] = useState("220")
  const [createError, setCreateError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<WeeklyChallengeRecord | null>(null)

  const challengesQuery = useQuery({
    queryKey: ["challenges", selectedWeekKey],
    queryFn: () => api.challenges.list(selectedWeekKey),
    placeholderData: keepPreviousData,
    staleTime: 30_000
  })

  const data = challengesQuery.data

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["challenges"] })
    queryClient.invalidateQueries({ queryKey: ["gamification"] })
  }

  const joinMutation = useMutation({
    mutationFn: (id: string) => api.challenges.join(id),
    onSuccess: () => {
      invalidateAll()
      notify(isId ? "Tantangan berhasil diambil." : "Challenge joined.", "success")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const createMutation = useMutation({
    mutationFn: () =>
      api.challenges.create({
        weekKey: selectedWeekKey,
        titleId: titleId.trim(),
        titleEn: titleId.trim(),
        descriptionId: descriptionId.trim(),
        descriptionEn: descriptionId.trim(),
        ruleType,
        target: Math.max(1, Math.min(30, Math.round(Number(target) || 1))),
        difficulty,
        rewardPoints: Math.max(50, Math.min(1000, Math.round(Number(rewardPoints) || 150)))
      }),
    onSuccess: () => {
      invalidateAll()
      setCreateOpen(false)
      setTitleId("")
      setDescriptionId("")
      setCreateError(null)
      notify(isId ? "Tantangan mingguan diterbitkan." : "Weekly challenge published.", "success")
    },
    onError: (err: Error) => setCreateError(err.message)
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.challenges.delete(id),
    onSuccess: () => {
      invalidateAll()
      setDeleteTarget(null)
      notify(isId ? "Tantangan dihapus." : "Challenge removed.", "info")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const challenges = data?.challenges ?? []

  const weekOptions = useMemo(
    () =>
      (data?.availableWeeks ?? [selectedWeekKey]).map((wk) => ({
        value: wk,
        label: formatPeriodKeyLabel("weekly", wk, locale),
        badge:
          wk === currentWeekKey
            ? isId
              ? "Minggu Ini"
              : "Active"
            : undefined
      })),
    [data?.availableWeeks, selectedWeekKey, locale, currentWeekKey, isId]
  )

  const summary = useMemo(() => {
    const joinedCount = challenges.filter((c) => c.joined).length
    const completedJoined = challenges.filter((c) => c.joined && c.evaluation.completed)
    const earnedPts = completedJoined.reduce((acc, c) => acc + c.rewardPoints, 0)
    const totalFinishers = challenges.reduce((acc, c) => acc + c.finisherCount, 0)
    return {
      total: challenges.length,
      joinedCount,
      completedCount: completedJoined.length,
      earnedPts,
      totalFinishers
    }
  }, [challenges])

  return (
    <div className="space-y-6">
      <BlurFade delay={0.02}>
        <MagicPageHeader
          eyebrow="WEEKLY ARENA · AUTO-VERIFIED CHALLENGES"
          title={isId ? "Tantangan Mingguan" : "Weekly Challenges"}
          description={
            isId
              ? "Ambil tantangan mingguan bertingkat (Standard, Hard, Sovereign Φ) yang terverifikasi otomatis dari Trading Plan, After-Day Review, dan Jurnalmu."
              : "Commit to tiered weekly challenges (Standard, Hard, Sovereign Φ) auto-verified directly from your Trading Plans, After-Day Reviews, and Journal."
          }
          actions={
            <>
              <Link to="/app/profile">
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <Trophy className="h-3.5 w-3.5" />
                  {isId ? "Profil & Medali" : "Profile & Badges"}
                </Button>
              </Link>
              {canManage ? (
                <ShimmerButton
                  type="button"
                  size="sm"
                  onClick={() => {
                    setCreateError(null)
                    setCreateOpen(true)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isId ? "Buat Tantangan Custom" : "Create Challenge"}
                </ShimmerButton>
              ) : null}
            </>
          }
        />
      </BlurFade>

      <BlurFade delay={0.05}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MagicStatCard
            tone="phi"
            icon={<Clock className="h-4 w-4 text-[var(--accent-phi)]" />}
            label={data?.isCurrentWeek ? (isId ? "Sisa Waktu Minggu Ini" : "Time Left This Week") : (isId ? "Status Periode" : "Period Status")}
            value={
              <span className="font-mono-num text-xl">
                {data?.isCurrentWeek && data?.weekEndsAtIso ? (
                  <WeekCountdown targetIso={data.weekEndsAtIso} isId={isId} />
                ) : data?.isCurrentWeek ? (
                  "—"
                ) : isId ? (
                  "Arsip"
                ) : (
                  "Archived"
                )}
              </span>
            }
            sublabel={formatPeriodKeyLabel("weekly", selectedWeekKey, locale)}
          />
          <MagicStatCard
            tone="ink"
            icon={<Swords className="h-4 w-4" />}
            label={isId ? "Tantangan Diikuti" : "Challenges Joined"}
            value={
              <span className="font-mono-num">
                {summary.joinedCount}/{summary.total}
              </span>
            }
            sublabel={isId ? "Ambil tantangan untuk klaim ΦP" : "Join challenges to earn ΦP"}
          />
          <MagicStatCard
            tone="profit"
            icon={<CheckCircle2 className="h-4 w-4 text-[var(--semantic-profit)]" />}
            label={isId ? "Bonus ΦP Diraih" : "Bonus ΦP Earned"}
            value={<NumberTicker value={summary.earnedPts} decimals={0} prefix="+" suffix=" ΦP" />}
            sublabel={`${summary.completedCount} ${isId ? "tantangan tuntas" : "completed"}`}
          />
          <MagicStatCard
            tone="phi"
            icon={<Users className="h-4 w-4 text-[var(--accent-phi)]" />}
            label={isId ? "Finisher Komunitas" : "Community Finishers"}
            value={<NumberTicker value={summary.totalFinishers} decimals={0} />}
            sublabel={isId ? "Total penyelesaian seluruh desk" : "Total completions across the desk"}
          />
        </div>
      </BlurFade>

      <BlurFade delay={0.08}>
        <MagicCard className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
              <Calendar className="h-4 w-4 text-[var(--accent-phi)]" />
              <span className="font-medium">
                {isId ? "Periode Tantangan Mingguan:" : "Challenge Week:"}
              </span>
            </div>
            <div className="w-64">
              <Select
                size="sm"
                value={selectedWeekKey}
                onChange={setSelectedWeekKey}
                options={weekOptions}
              />
            </div>
          </div>
        </MagicCard>
      </BlurFade>

      {challengesQuery.isLoading ? (
        <SkeletonRows rows={3} label="Loading weekly challenges" />
      ) : challengesQuery.isError ? (
        <ErrorState
          message={(challengesQuery.error as Error).message}
          onRetry={() => challengesQuery.refetch()}
          retryLabel={isId ? "Coba Lagi" : "Retry"}
        />
      ) : challenges.length === 0 ? (
        <EmptyState
          title={isId ? "Belum ada tantangan untuk minggu ini" : "No challenges for this week"}
          description={
            isId
              ? "Tantangan mingguan otomatis dirotasi setiap minggu baru."
              : "Weekly challenges automatically rotate every new week."
          }
        />
      ) : (
        <div className="space-y-4">
          {challenges.map((ch, idx) => {
            const ev = ch.evaluation
            const pct = Math.min(100, Math.round((ev.progress / Math.max(1, ev.target)) * 100))
            const isSovereign = ch.difficulty === "sovereign"
            const diffBadgeTone =
              ch.difficulty === "sovereign"
                ? "phi"
                : ch.difficulty === "hard"
                  ? "loss"
                  : "neutral"
            const diffLabel =
              ch.difficulty === "sovereign"
                ? "SOVEREIGN Φ"
                : ch.difficulty === "hard"
                  ? "HARD"
                  : "STANDARD"

            const content = (
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={diffBadgeTone} className="font-mono-num gap-1">
                        {isSovereign ? (
                          <Sparkles className="h-3 w-3" />
                        ) : ch.difficulty === "hard" ? (
                          <Flame className="h-3 w-3" />
                        ) : (
                          <Shield className="h-3 w-3" />
                        )}
                        {diffLabel}
                      </Badge>
                      <Badge tone="phi" className="font-mono-num">
                        +{ch.rewardPoints} ΦP
                      </Badge>
                      {!ch.isSystem ? (
                        <Badge tone="ink">{isId ? "Custom Event" : "Custom Event"}</Badge>
                      ) : null}
                      {ch.joined && ev.completed ? (
                        <Badge tone="profit" className="gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          {isId ? "Selesai" : "Completed"}
                        </Badge>
                      ) : ch.joined && ev.disqualified ? (
                        <Badge tone="loss" className="gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          {isId ? "Diskualifikasi" : "Disqualified"}
                        </Badge>
                      ) : ch.joined ? (
                        <Badge tone="neutral">{isId ? "Sedang Diikuti" : "In Progress"}</Badge>
                      ) : null}
                    </div>
                    <h2 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)]">
                      {isId ? ch.titleId : ch.titleEn}
                    </h2>
                    <p className="max-w-2xl text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {isId ? ch.descriptionId : ch.descriptionEn}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {!ch.joined && data?.isCurrentWeek ? (
                      <ShimmerButton
                        type="button"
                        size="sm"
                        disabled={joinMutation.isPending}
                        onClick={() => joinMutation.mutate(ch.id)}
                      >
                        <Swords className="h-3.5 w-3.5" />
                        {isId ? "Ambil Tantangan" : "Join Challenge"}
                      </ShimmerButton>
                    ) : ch.joined && !ev.completed && !ev.disqualified && data?.isCurrentWeek ? (
                      <Link to={getActionPath(ch.ruleType)}>
                        <Button variant="secondary" size="sm" className="gap-1.5">
                          <span>{isId ? "Kejar Progres" : "Push Progress"}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    ) : null}

                    {canManage && !ch.isSystem ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="px-2 text-[var(--ink-muted)] hover:text-[var(--semantic-loss)]"
                        aria-label="Delete challenge"
                        onClick={() => setDeleteTarget(ch)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-12">
                  <div className="space-y-2.5 lg:col-span-7">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={cn(
                          "font-medium",
                          ev.disqualified
                            ? "text-[var(--semantic-loss)]"
                            : ev.completed
                              ? "text-[var(--semantic-profit)]"
                              : "text-[var(--ink-primary)]"
                        )}
                      >
                        {isId ? ev.statusDetailId : ev.statusDetailEn}
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                        {ev.progress}/{ev.target}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          ev.disqualified
                            ? "bg-[var(--semantic-loss)]"
                            : ev.completed
                              ? "bg-[var(--semantic-profit)]"
                              : "bg-[var(--accent-phi)]"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {!ch.joined && data?.isCurrentWeek ? (
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        {isId
                          ? "Klik 'Ambil Tantangan' agar bonus ΦP masuk otomatis ke Rank saat syarat terpenuhi."
                          : "Click 'Join Challenge' to lock in the ΦP bonus automatically when completed."}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 lg:col-span-5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono-num font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                        {isId ? "Peserta Minggu Ini" : "This Week's Participants"}
                      </span>
                      <span className="font-mono-num text-[var(--accent-phi)]">
                        {ch.finisherCount}/{ch.participantCount}{" "}
                        {isId ? "selesai" : "finished"}
                      </span>
                    </div>
                    {ch.participants.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--ink-muted)]">
                        {isId
                          ? "Jadilah yang pertama mengambil tantangan ini!"
                          : "Be the first member to join this challenge!"}
                      </p>
                    ) : (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {ch.participants.map((p) => (
                          <Link
                            key={p.userId}
                            to={`/app/profile/${p.userId}`}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors hover:border-[var(--accent-phi)]",
                              p.completed
                                ? "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                                : p.disqualified
                                  ? "border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                            )}
                          >
                            <span>φ {p.handle}</span>
                            <span className="font-mono-num opacity-80">
                              {p.completed ? "✓" : `${p.progress}/${p.target}`}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )

            return (
              <BlurFade key={ch.id} delay={0.1 + idx * 0.04}>
                {isSovereign ? (
                  <ShineBorder tone="phi">{content}</ShineBorder>
                ) : (
                  <MagicCard
                    gradientTone={ev.completed ? "profit" : ev.disqualified ? "loss" : "ink"}
                    className="p-0"
                  >
                    {content}
                  </MagicCard>
                )}
              </BlurFade>
            )
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={isId ? "Buat Tantangan Mingguan Custom" : "Create Custom Weekly Challenge"}
        maxWidth="sm:max-w-xl"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            createMutation.mutate()
          }}
        >
          {createError ? (
            <div className="rounded-xl border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] p-3 text-xs text-[var(--semantic-loss)]">
              {createError}
            </div>
          ) : null}

          <Field label={isId ? "Judul Tantangan" : "Challenge Title"} required>
            <Input
              value={titleId}
              onChange={(e) => setTitleId(e.target.value)}
              placeholder={
                isId
                  ? "Contoh: NY Session Zero Off-Plan Sprint"
                  : "Example: NY Session Zero Off-Plan Sprint"
              }
              required
            />
          </Field>

          <Field label={isId ? "Deskripsi & Aturan" : "Description & Rules"} required>
            <Textarea
              value={descriptionId}
              onChange={(e) => setDescriptionId(e.target.value)}
              placeholder={
                isId
                  ? "Jelaskan objektif disiplin yang harus dicapai member minggu ini..."
                  : "Describe the discipline goal members must hit this week..."
              }
              required
            />
          </Field>

          <Field label={isId ? "Aturan Verifikasi Otomatis" : "Auto-Verification Rule"} required>
            <Select
              value={ruleType}
              onChange={(v) => setRuleType(v as WeeklyChallengeRuleType)}
              options={[
                {
                  value: "no_off_plan_week",
                  label: isId
                    ? "Zero Off-Plan (X Trade On-Plan, 0 Impulsif)"
                    : "Zero Off-Plan (X On-Plan, 0 Impulsive)"
                },
                {
                  value: "disciplined_days_week",
                  label: isId ? "Hari Disiplin Aktif (Plan/No-Trade/Jurnal)" : "Disciplined Active Days"
                },
                {
                  value: "valid_plans_week",
                  label: isId ? "Trading Plan Terverifikasi Valid" : "Valid Verified Plans"
                },
                {
                  value: "top_down_week",
                  label: isId ? "Jurnal Top-Down Lengkap (HTF+MTF+LTF)" : "Full Top-Down Journals"
                },
                {
                  value: "sniper_rr_week",
                  label: isId ? "Eksekusi Sniper RR >= 3.0R (On-Plan)" : "Sniper RR >= 3.0R (On-Plan)"
                },
                {
                  value: "no_trade_patience_week",
                  label: isId ? "Evaluasi No Trade Disiplin" : "Disciplined No-Trade Reviews"
                },
                {
                  value: "mentor_submit_week",
                  label: isId ? "Ajukan Setup ke Review Mentor" : "Mentor Review Submissions"
                },
                {
                  value: "structured_plans_week",
                  label: isId
                    ? "Trading Plan Terstruktur (Levels + Invalidation + Trigger)"
                    : "Fully Structured Trading Plans"
                }
              ]}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={isId ? "Target Angka" : "Target Count"} required>
              <Input
                type="number"
                min={1}
                max={30}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                required
              />
            </Field>
            <Field label={isId ? "Kesulitan" : "Difficulty"} required>
              <Select
                value={difficulty}
                onChange={(v) => setDifficulty(v as WeeklyChallengeDifficulty)}
                options={[
                  { value: "standard", label: "Standard" },
                  { value: "hard", label: "Hard" },
                  { value: "sovereign", label: "Sovereign Φ" }
                ]}
              />
            </Field>
            <Field label="Reward (ΦP)" required>
              <Input
                type="number"
                min={50}
                max={1000}
                step={10}
                value={rewardPoints}
                onChange={(e) => setRewardPoints(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {isId ? "Batal" : "Cancel"}
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending
                ? isId
                  ? "Menyimpan..."
                  : "Saving..."
                : isId
                  ? "Terbitkan Tantangan"
                  : "Publish Challenge"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={isId ? "Hapus Tantangan Custom?" : "Delete Custom Challenge?"}
        description={
          isId
            ? `Tantangan "${deleteTarget?.titleId}" akan dihapus dari periode minggu ini.`
            : `Challenge "${deleteTarget?.titleEn}" will be removed from this week.`
        }
        confirmLabel={isId ? "Hapus" : "Delete"}
        cancelLabel={isId ? "Batal" : "Cancel"}
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
