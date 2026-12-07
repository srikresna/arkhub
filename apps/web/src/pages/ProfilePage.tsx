import { memo, useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  Camera,
  CheckCircle2,
  Compass,
  Copy,
  Crosshair,
  Crown,
  Edit3,
  ExternalLink,
  Eye,
  Flame,
  Globe,
  Layers,
  MessageSquare,
  PauseCircle,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users
} from "lucide-react"
import {
  MAX_BIO_LENGTH,
  PHI_RANKS,
  type BadgeCategory,
  type BadgeIconKey,
  type GamificationBadgeResult,
  type GamificationQuestResult,
  type TradingRuleItem,
  type UpdateTraderProfileInput
} from "@phark/shared"
import { api, ApiError } from "../lib/api"
import { useApp } from "../lib/context"
import { TradingRulesCard } from "../components/profile/TradingRulesCard"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  FilterPillGroup,
  Modal,
  SkeletonRows,
  Switch,
  Textarea
} from "../components/ui/Primitives"
import {
  AnimatedCircularProgressBar,
  BlurFade,
  MagicCard,
  MagicPageHeader,
  MagicStatCard,
  NumberTicker,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"

function BadgeIcon({ icon, className }: { icon: BadgeIconKey; className?: string }) {
  const props = { className: cn("h-4 w-4", className) }
  switch (icon) {
    case "book":
      return <BookOpen {...props} />
    case "stack":
      return <Layers {...props} />
    case "shield":
      return <Shield {...props} />
    case "crown":
      return <Crown {...props} />
    case "brain":
      return <Brain {...props} />
    case "globe":
      return <Globe {...props} />
    case "compass":
      return <Compass {...props} />
    case "chat":
      return <MessageSquare {...props} />
    case "target":
      return <Target {...props} />
    case "flame":
      return <Flame {...props} />
    case "check":
      return <CheckCircle2 {...props} />
    case "pause":
      return <PauseCircle {...props} />
    case "refresh":
      return <RefreshCw {...props} />
    case "eye":
      return <Eye {...props} />
    case "crosshair":
      return <Crosshair {...props} />
    case "users":
      return <Users {...props} />
    default:
      return <Award {...props} />
  }
}

const QuestRow = memo(function QuestRow({
  quest,
  isId
}: {
  quest: GamificationQuestResult
  isId: boolean
}) {
  const pct = Math.min(100, Math.round((quest.progress / Math.max(1, quest.target)) * 100))
  return (
    <div
      className={cn(
        "rounded-xl border p-3.5 transition-colors",
        quest.completed
          ? "border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)]/50"
          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-xs font-semibold text-[var(--ink-primary)]">
              {isId ? quest.titleId : quest.titleEn}
            </p>
            {quest.dynamicSwap ? (
              <Badge tone="phi" className="text-[10px]">
                {isId ? "Auto-Swap" : "Dynamic"}
              </Badge>
            ) : null}
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
            {isId ? quest.descriptionId : quest.descriptionEn}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge tone={quest.completed ? "profit" : "phi"} className="font-mono-num">
            +{quest.rewardPoints} ΦP
          </Badge>
          {!quest.completed ? (
            <Link
              to={quest.actionPath}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <span>{isId ? "Buka" : "Go"}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : null}
        </div>
      </div>
      <div className="mt-2.5 flex items-center gap-2.5">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              quest.completed ? "bg-[var(--semantic-profit)]" : "bg-[var(--accent-phi)]"
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="font-mono-num text-[11px] font-medium text-[var(--ink-secondary)]">
          {quest.progress}/{quest.target}
        </span>
      </div>
    </div>
  )
})

export function ProfilePage() {
  const { userId } = useParams<{ userId?: string }>()
  const targetId = userId ?? "me"
  const { locale, t, refreshMe } = useApp()
  const isId = locale === "id"
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const avatarInputRef = useRef<HTMLInputElement | null>(null)

  const [badgeCategory, setBadgeCategory] = useState<"all" | BadgeCategory>("all")
  const [inspectBadge, setInspectBadge] = useState<GamificationBadgeResult | null>(null)
  const [editBioOpen, setEditBioOpen] = useState(false)
  const [bioDraft, setBioDraft] = useState("")
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

  useEffect(() => {
    setInspectBadge(null)
    setEditBioOpen(false)
  }, [targetId])

  const profileQuery = useQuery({
    queryKey: ["gamification", "profile", targetId],
    queryFn: () => api.gamification.profile(targetId),
    staleTime: 30_000
  })

  const prefMutation = useMutation({
    mutationFn: (payload: UpdateTraderProfileInput) =>
      api.gamification.updatePreferences(payload),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["gamification"] })
      if (vars.bio !== undefined) {
        setEditBioOpen(false)
        notify(isId ? "Bio profil diperbarui." : "Profile bio updated.", "success")
      } else if (vars.tradingRules !== undefined) {
        notify(isId ? "Aturan trading pribadi diperbarui." : "Personal trading rules updated.", "success")
      } else if (vars.publicProfileOptIn !== undefined) {
        notify(
          vars.publicProfileOptIn
            ? isId
              ? "Profil publik diaktifkan."
              : "Public profile enabled."
            : isId
              ? "Profil publik dinonaktifkan."
              : "Public profile disabled.",
          "info"
        )
      } else if (vars.leaderboardOptIn !== undefined) {
        notify(
          vars.leaderboardOptIn
            ? isId
              ? "Profil ditampilkan di Leaderboard."
              : "Profile visible on Leaderboard."
            : isId
              ? "Profil disembunyikan dari Leaderboard."
              : "Profile hidden from Leaderboard.",
          "info"
        )
      }
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : t.common.errorGeneric
      notify(msg, "error")
    }
  })

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"]
    if (!allowed.includes(file.type)) {
      notify(
        isId ? "Format gambar harus PNG, JPG, WebP, atau GIF." : "Avatar must be PNG, JPG, WebP, or GIF.",
        "error"
      )
      if (avatarInputRef.current) avatarInputRef.current.value = ""
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      notify(isId ? "Ukuran avatar maksimal 8 MB." : "Avatar file must be 8 MB or smaller.", "error")
      if (avatarInputRef.current) avatarInputRef.current.value = ""
      return
    }
    setUploadingAvatar(true)
    try {
      await api.media.uploadAvatar(file)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["gamification"] }),
        refreshMe()
      ])
      notify(isId ? "Foto profil diperbarui." : "Profile avatar updated.", "success")
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : isId
            ? "Gagal mengunggah avatar."
            : "Failed to upload avatar."
      notify(msg, "error")
    } finally {
      setUploadingAvatar(false)
      if (avatarInputRef.current) avatarInputRef.current.value = ""
    }
  }

  const gamificationData = profileQuery.data?.gamification

  const filteredBadges = useMemo(() => {
    if (!gamificationData) return []
    return badgeCategory === "all"
      ? gamificationData.badges
      : gamificationData.badges.filter((b) => b.category === badgeCategory)
  }, [gamificationData, badgeCategory])

  const completedDailyCount = useMemo(
    () => (gamificationData ? gamificationData.dailyQuests.filter((q) => q.completed).length : 0),
    [gamificationData]
  )

  const completedWeeklyCount = useMemo(
    () => (gamificationData ? gamificationData.weeklyQuests.filter((q) => q.completed).length : 0),
    [gamificationData]
  )

  if (profileQuery.isLoading) {
    return <SkeletonRows rows={6} label="Loading profile" />
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <ErrorState
        message={(profileQuery.error as Error)?.message ?? "Failed to load profile"}
        onRetry={() => profileQuery.refetch()}
        retryLabel={isId ? "Coba Lagi" : "Retry"}
      />
    )
  }

  const { profile, gamification, recentPlans, publicDossiers } = profileQuery.data

  return (
    <div className="space-y-6">
      <BlurFade delay={0.02}>
        <MagicPageHeader
          eyebrow={profile.isOwnProfile ? "ΦARK · TRADER PROFILE" : "ΦARK · MEMBER DOSSIER"}
          title={`φ ${profile.handle}`}
          description={
            profile.bio ||
            (isId
              ? "Rekam jejak disiplin, rank Φ, akurasi plan, dan medali proses."
              : "Discipline record, Φ rank, plan accuracy, and process medals.")
          }
          actions={
            <>
              {!profile.isOwnProfile ? (
                <Button asChild variant="secondary" size="sm" className="gap-1.5">
                  <Link to="/app/leaderboard">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{isId ? "Kembali ke Leaderboard" : "Back to Leaderboard"}</span>
                  </Link>
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => {
                      setBioDraft(profile.bio ?? "")
                      setEditBioOpen(true)
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {isId ? "Edit Bio" : "Edit Bio"}
                  </Button>
                  <Button asChild variant="secondary" size="sm" className="gap-1.5">
                    <Link to="/app/challenges">
                      <Swords className="h-3.5 w-3.5" />
                      <span>{isId ? "Tantangan" : "Challenges"}</span>
                    </Link>
                  </Button>
                  <Button asChild variant="secondary" size="sm" className="gap-1.5">
                    <Link to="/app/leaderboard">
                      <Trophy className="h-3.5 w-3.5" />
                      <span>Leaderboard</span>
                    </Link>
                  </Button>
                </>
              )}
            </>
          }
        />
      </BlurFade>

      <BlurFade delay={0.05}>
        <ShineBorder tone="phi" innerClassName="p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative">
                {profile.image ? (
                  <img
                    src={profile.image}
                    alt={profile.handle}
                    className="h-16 w-16 shrink-0 rounded-2xl border border-[var(--accent-phi)]/50 object-cover"
                  />
                ) : (
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[var(--accent-phi)]/50 bg-[var(--accent-phi-soft)] text-3xl font-semibold text-[var(--accent-phi)]"
                    style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                  >
                    {gamification.rank.roman}
                  </div>
                )}
                {profile.isOwnProfile ? (
                  <>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      aria-label={isId ? "Ubah foto profil" : "Change profile avatar"}
                      className="absolute -right-1.5 -bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-sm transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : null}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="phark-heading-sans text-2xl font-semibold text-[var(--ink-primary)]">
                    Rank {gamification.rank.roman} · {gamification.rank.name}
                  </h2>
                  <Badge tone={profile.roleBadgeTone}>{profile.roleName}</Badge>
                  {profile.tradingStyle ? (
                    <Badge tone="neutral" className="uppercase">
                      {profile.tradingStyle}
                    </Badge>
                  ) : null}
                  {profile.favoriteSession ? (
                    <Badge tone="neutral" className="font-mono-num uppercase">
                      {profile.favoriteSession.replace("_", " ")}
                    </Badge>
                  ) : null}
                  {profile.hasDiscord ? <Badge tone="neutral">Discord</Badge> : null}
                  {profile.hasTelegram ? <Badge tone="neutral">Telegram</Badge> : null}
                </div>
                {profile.primarySymbols.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {profile.primarySymbols.map((sym) => (
                      <span
                        key={sym}
                        className="font-mono-num rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                ) : null}
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {isId ? gamification.rank.taglineId : gamification.rank.taglineEn}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                  <span className="font-mono-num font-semibold text-[var(--accent-phi)]">
                    <NumberTicker value={gamification.phiPoints} decimals={0} suffix=" ΦP" />{" "}
                    {isId ? "Total" : "Total"}
                  </span>
                  <span className="font-mono-num text-[var(--ink-muted)]">
                    <NumberTicker value={gamification.monthlyPhiPoints} decimals={0} suffix=" ΦP" />{" "}
                    {isId ? "Bulan Ini" : "This Month"}
                  </span>
                  {gamification.nextRank ? (
                    <span className="font-mono-num text-[var(--ink-muted)]">
                      {isId ? "Menuju" : "Next:"} {gamification.nextRank.roman} ·{" "}
                      {gamification.nextRank.name} (-{gamification.pointsToNextRank.toLocaleString()}{" "}
                      ΦP)
                    </span>
                  ) : (
                    <Badge tone="phi">{isId ? "Tier Puncak Tercapai" : "Max Tier Reached"}</Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <AnimatedCircularProgressBar
                value={gamification.progressPercent}
                max={100}
                size={68}
                tone="phi"
                label={`${gamification.progressPercent}%`}
              />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3 lg:grid-cols-6">
            {PHI_RANKS.map((tier) => {
              const reached = gamification.phiPoints >= tier.minPoints
              const current = gamification.rank.level === tier.level
              return (
                <div
                  key={tier.key}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left transition-colors",
                    current
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]"
                      : reached
                        ? "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 opacity-60"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-sm font-semibold text-[var(--ink-primary)]"
                      style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                    >
                      {tier.roman}
                    </span>
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {tier.minPoints.toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--ink-primary)]">
                    {tier.name}
                  </p>
                </div>
              )
            })}
          </div>
        </ShineBorder>
      </BlurFade>

      {profile.isOwnProfile ? (
        <BlurFade delay={0.06}>
          <MagicCard className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {isId ? "True Public Trader Profile" : "True Public Trader Profile"}
                </span>
                <Badge tone={profile.publicProfileOptIn ? "profit" : "neutral"}>
                  {profile.publicProfileOptIn
                    ? isId
                      ? "Publik Aktif"
                      : "Public Live"
                    : isId
                      ? "Privat"
                      : "Private"}
                </Badge>
              </div>
              <p className="font-mono-num truncate text-[11px] text-[var(--ink-muted)]">
                {`${window.location.origin}/p/${encodeURIComponent(profile.publicHandle ?? profile.userId)}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Switch
                inline
                checked={profile.publicProfileOptIn}
                disabled={prefMutation.isPending}
                onChange={(next) => prefMutation.mutate({ publicProfileOptIn: next })}
                label={isId ? "Publik" : "Public"}
              />
              {profile.publicProfileOptIn ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => {
                      const slug = profile.publicHandle ?? profile.userId
                      navigator.clipboard
                        .writeText(`${window.location.origin}/p/${encodeURIComponent(slug)}`)
                        .then(() =>
                          notify(
                            isId ? "Link profil publik disalin." : "Public profile link copied.",
                            "success"
                          )
                        )
                        .catch(() => undefined)
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{isId ? "Salin" : "Copy"}</span>
                  </Button>
                  <Button asChild variant="secondary" size="sm" className="gap-1.5">
                    <Link
                      to={`/p/${encodeURIComponent(profile.publicHandle ?? profile.userId)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{isId ? "Buka" : "Open"}</span>
                    </Link>
                  </Button>
                </>
              ) : null}
              <Button asChild variant="ghost" size="sm">
                <Link to="/app/settings">
                  {isId ? "Atur @handle & Identitas" : "Edit @handle & Identity"}
                </Link>
              </Button>
            </div>
          </MagicCard>
        </BlurFade>
      ) : null}

      <BlurFade delay={0.07}>
        <TradingRulesCard
          rules={profile.tradingRules}
          isOwnProfile={profile.isOwnProfile}
          isId={isId}
          saving={prefMutation.isPending}
          onSaveRules={(next: TradingRuleItem[]) =>
            prefMutation.mutateAsync({ tradingRules: next }).then(() => undefined)
          }
        />
      </BlurFade>

      <BlurFade delay={0.08}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MagicStatCard
            tone={gamification.dailyStreak.activeToday ? "profit" : "phi"}
            icon={<Flame className="h-4 w-4 text-[var(--accent-phi)]" />}
            label={isId ? "Daily Discipline Streak" : "Daily Discipline Streak"}
            value={
              <NumberTicker
                value={gamification.dailyStreak.current}
                decimals={0}
                suffix={isId ? " hari" : " days"}
              />
            }
            sublabel={`${isId ? "Rekor" : "Best"}: ${gamification.dailyStreak.longest}d · ${gamification.weeklyStreak.current}w ${isId ? "mingguan" : "weekly"}`}
          />
          <MagicStatCard
            tone="profit"
            icon={<Eye className="h-4 w-4 text-[var(--semantic-profit)]" />}
            label={isId ? "Akurasi Trading Plan" : "Trading Plan Accuracy"}
            value={
              gamification.stats.planAccuracyPct !== null ? (
                <NumberTicker value={gamification.stats.planAccuracyPct} decimals={0} suffix="%" />
              ) : (
                <span className="font-mono-num text-[var(--ink-muted)]">-</span>
              )
            }
            sublabel={`${gamification.stats.validPlans} Valid · ${gamification.stats.noTradeDays} No Trade`}
          />
          <MagicStatCard
            tone="phi"
            icon={<Crosshair className="h-4 w-4 text-[var(--accent-phi)]" />}
            label={isId ? "Best RR (Sniper)" : "Best RR (Sniper)"}
            value={
              gamification.stats.bestRMultiple !== null ? (
                <NumberTicker
                  value={gamification.stats.bestRMultiple}
                  decimals={2}
                  prefix={gamification.stats.bestRMultiple > 0 ? "+" : ""}
                  suffix="R"
                />
              ) : (
                <span className="font-mono-num text-[var(--ink-muted)]">-</span>
              )
            }
            sublabel={
              gamification.stats.planAdherencePct !== null
                ? `${isId ? "Kepatuhan Plan" : "Plan Adherence"}: ${gamification.stats.planAdherencePct}%`
                : `${gamification.stats.totalTrades} ${isId ? "total jurnal" : "total trades"}`
            }
          />
          <MagicStatCard
            tone="ink"
            icon={<Award className="h-4 w-4" />}
            label={isId ? "Tier Medali Diraih" : "Badge Tiers Earned"}
            value={
              <span className="font-mono-num">
                {gamification.stats.totalBadgeTiersUnlocked}/{gamification.stats.maxTotalBadgeTiers}
              </span>
            }
            sublabel={
              gamification.stats.avgDisciplineScore !== null
                ? `${gamification.stats.unlockedBadges}/${gamification.stats.totalBadges} ${isId ? "medali aktif" : "active badges"} · ${gamification.stats.avgDisciplineScore}/5`
                : `${gamification.stats.unlockedBadges}/${gamification.stats.totalBadges} ${isId ? "medali aktif" : "active badges"}`
            }
          />
        </div>
      </BlurFade>

      <BlurFade delay={0.1}>
        <div className="grid gap-5 lg:grid-cols-12">
          <MagicCard className="p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                  14-DAY CONSISTENCY STRIP
                </p>
                <h3 className="phark-heading-sans mt-0.5 text-lg font-semibold text-[var(--ink-primary)]">
                  {isId ? "Disiplin Harian (Trade & No-Trade)" : "Daily Discipline (Trade & No-Trade)"}
                </h3>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  {isId
                    ? "Weekend-Safe: libur akhir pekan tidak memutus streak harianmu."
                    : "Weekend-Safe: Saturday and Sunday closures preserve your streak."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--ink-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[var(--semantic-profit)]" />
                  Trade
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[var(--accent-phi)]" />
                  No Trade
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[var(--ink-primary)]" />
                  Plan
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {gamification.dailyStreak.history.map((day) => (
                <div
                  key={day.dayKey}
                  title={`${day.dayKey} · ${day.mode}`}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-xl border py-2.5 text-center transition-colors",
                    day.mode === "trade"
                      ? "border-[var(--semantic-profit)]/50 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                      : day.mode === "no_trade"
                        ? "border-[var(--accent-phi)]/55 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                        : day.mode === "plan"
                          ? "border-[var(--ink-primary)]/40 bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-muted)]"
                  )}
                >
                  <span className="font-mono-num text-[10px] font-semibold">
                    {day.dayKey.slice(8)}
                  </span>
                  <span className="mt-0.5 text-[9px] uppercase opacity-80">
                    {day.mode === "none" ? "·" : day.mode === "no_trade" ? "NT" : day.mode.slice(0, 1)}
                  </span>
                </div>
              ))}
            </div>
          </MagicCard>

          <MagicCard className="p-5 sm:p-6 lg:col-span-5">
            <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-phi)] uppercase">
              PLAN ADHERENCE EDGE
            </p>
            <h3 className="phark-heading-sans mt-0.5 text-lg font-semibold text-[var(--ink-primary)]">
              {isId ? "On-Plan vs Off-Plan" : "On-Plan vs Off-Plan"}
            </h3>
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--semantic-profit)] uppercase">
                    {isId ? "Sesuai Plan" : "On-Plan"}
                  </span>
                  <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                    {gamification.stats.onPlanStats.trades} trades · WR{" "}
                    {gamification.stats.onPlanStats.winrate !== null
                      ? `${gamification.stats.onPlanStats.winrate}%`
                      : "-"}
                  </span>
                </div>
                <p className="font-mono-num mt-1 text-xl font-semibold text-[var(--semantic-profit)]">
                  {gamification.stats.onPlanStats.totalR > 0 ? "+" : ""}
                  {gamification.stats.onPlanStats.totalR.toFixed(2)}R
                </p>
              </div>
              <div className="rounded-xl border border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--semantic-loss)] uppercase">
                    {isId ? "Di Luar Plan" : "Off-Plan"}
                  </span>
                  <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                    {gamification.stats.offPlanStats.trades} trades · WR{" "}
                    {gamification.stats.offPlanStats.winrate !== null
                      ? `${gamification.stats.offPlanStats.winrate}%`
                      : "-"}
                  </span>
                </div>
                <p className="font-mono-num mt-1 text-xl font-semibold text-[var(--semantic-loss)]">
                  {gamification.stats.offPlanStats.totalR > 0 ? "+" : ""}
                  {gamification.stats.offPlanStats.totalR.toFixed(2)}R
                </p>
              </div>
            </div>
          </MagicCard>
        </div>
      </BlurFade>

      {profile.isOwnProfile ? (
        <BlurFade delay={0.12}>
          <div className="grid gap-5 lg:grid-cols-12">
            <MagicCard className="p-5 sm:p-6 lg:col-span-6">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                    DAILY QUESTS
                  </p>
                  <h3 className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)]">
                    {isId ? "Misi Harian Pribadi" : "Daily Personal Quests"}
                  </h3>
                </div>
                <Badge tone="phi" className="font-mono-num">
                  {completedDailyCount}/{gamification.dailyQuests.length}
                </Badge>
              </div>
              <div className="mt-4 space-y-2.5">
                {gamification.dailyQuests.map((q) => (
                  <QuestRow key={q.id} quest={q} isId={isId} />
                ))}
              </div>
            </MagicCard>

            <MagicCard className="p-5 sm:p-6 lg:col-span-6">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                    WEEKLY QUESTS
                  </p>
                  <h3 className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)]">
                    {isId ? "Misi Mingguan Pribadi" : "Weekly Personal Quests"}
                  </h3>
                </div>
                <Badge tone="phi" className="font-mono-num">
                  {completedWeeklyCount}/{gamification.weeklyQuests.length}
                </Badge>
              </div>
              <div className="mt-4 space-y-2.5">
                {gamification.weeklyQuests.map((q) => (
                  <QuestRow key={q.id} quest={q} isId={isId} />
                ))}
              </div>
            </MagicCard>

            <div className="lg:col-span-12">
              <ShineBorder tone="phi" innerClassName="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[var(--accent-phi)]" />
                    <div>
                      <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                        COMMUNITY COLLECTIVE QUESTS
                      </p>
                      <h3 className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)]">
                        {isId
                          ? "Misi Kolektif Komunitas (Harian & Mingguan)"
                          : "Collective Community Quests (Daily & Weekly)"}
                      </h3>
                    </div>
                  </div>
                  <Button asChild variant="secondary" size="sm">
                    <Link to="/app/community-plans">
                      {isId ? "Ikut Berkontribusi →" : "Contribute Now →"}
                    </Link>
                  </Button>
                </div>
                <div className="mt-4 grid gap-3.5 md:grid-cols-2">
                  {gamification.communityQuests.map((q) => (
                    <div key={q.id} className="space-y-1.5">
                      <QuestRow quest={q} isId={isId} />
                      <p className="px-1 text-[11px] text-[var(--ink-muted)]">
                        {q.userParticipated
                          ? isId
                            ? "Tercatat berkontribusi pada misi kolektif ini."
                            : "Recorded as a contributor on this collective goal."
                          : isId
                            ? "Belum berkontribusi. Terbitkan plan atau review agar bonus masuk saat target tercapai."
                            : "Not yet contributed. Log a plan or review to qualify when the desk hits target."}
                      </p>
                    </div>
                  ))}
                </div>
              </ShineBorder>
            </div>
          </div>
        </BlurFade>
      ) : null}

      <BlurFade delay={0.15}>
        <MagicCard className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-phi)] uppercase">
                PROGRESSIVE TIERED MEDALS · I-V
              </p>
              <h3 className="phark-heading-sans mt-0.5 text-lg font-semibold text-[var(--ink-primary)]">
                {isId
                  ? `Medali Bertier (${gamification.stats.totalBadgeTiersUnlocked}/${gamification.stats.maxTotalBadgeTiers} Tier)`
                  : `Tiered Medals (${gamification.stats.totalBadgeTiersUnlocked}/${gamification.stats.maxTotalBadgeTiers} Tiers)`}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {isId
                  ? "Lima jenjang progres dari Tier I (Bronze) hingga Tier V (Sovereign Φ)."
                  : "Five progression tiers from Tier I (Bronze) to Tier V (Sovereign Φ)."}
              </p>
            </div>
            <FilterPillGroup<"all" | BadgeCategory>
              layoutId="profile-badge-cat"
              value={badgeCategory}
              onChange={setBadgeCategory}
              options={[
                {
                  value: "all",
                  label: isId
                    ? `Semua (${gamification.stats.totalBadges})`
                    : `All (${gamification.stats.totalBadges})`
                },
                { value: "process", label: isId ? "Proses & Risiko" : "Process" },
                { value: "plan", label: "Trading Plan" },
                { value: "sniper", label: "Sniper RR" },
                { value: "community", label: isId ? "Komunitas" : "Community" }
              ]}
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filteredBadges.map((badge) => {
              const pct = Math.min(100, Math.round((badge.progress / Math.max(1, badge.target)) * 100))
              const tierTone =
                badge.currentTier >= 5
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/70"
                  : badge.currentTier >= 3
                    ? "border-[var(--accent-phi)]/60 bg-[var(--accent-phi-soft)]/45"
                    : badge.currentTier >= 1
                      ? "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 opacity-80"

              return (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => setInspectBadge(badge)}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border p-4 text-left transition-all hover:border-[var(--accent-phi)]",
                    tierTone
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-xl border",
                          badge.unlocked
                            ? "border-[var(--accent-phi)]/50 bg-[var(--accent-phi)] text-[var(--bg-canvas)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-muted)]"
                        )}
                      >
                        <BadgeIcon icon={badge.icon} />
                      </span>
                      <Badge
                        tone={badge.isMaxed ? "profit" : badge.unlocked ? "phi" : "neutral"}
                        className="font-mono-num"
                      >
                        {badge.currentTierRoman
                          ? `Tier ${badge.currentTierRoman} · ${badge.currentTierName}`
                          : isId
                            ? "Terkunci"
                            : "Locked"}
                      </Badge>
                    </div>
                    <h4 className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
                      {isId ? badge.titleId : badge.titleEn}
                    </h4>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                      {isId ? badge.descriptionId : badge.descriptionEn}
                    </p>
                  </div>

                  <div className="mt-3 space-y-2 pt-2">
                    <div className="grid grid-cols-5 gap-1">
                      {badge.tiers.map((tier) => (
                        <span
                          key={tier.level}
                          title={`Tier ${tier.roman} (${tier.name}): ${tier.target}`}
                          className={cn(
                            "font-mono-num flex h-5 items-center justify-center rounded border text-[9px] font-semibold",
                            tier.completed
                              ? "border-[var(--accent-phi)] bg-[var(--accent-phi)] text-[var(--bg-canvas)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-muted)]"
                          )}
                        >
                          {tier.roman}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            badge.isMaxed
                              ? "bg-[var(--semantic-profit)]"
                              : badge.unlocked
                                ? "bg-[var(--accent-phi)]"
                                : "bg-[var(--ink-muted)]/50"
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-[10px] font-medium text-[var(--ink-muted)]">
                        {badge.progress}/{badge.target}
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-mono-num text-[10px] text-[var(--ink-muted)]">
                      <span>
                        {badge.earnedPoints > 0 ? `+${badge.earnedPoints} ΦP` : "0 ΦP"}
                      </span>
                      <span className="text-[var(--accent-phi)]">
                        {badge.isMaxed
                          ? "MAX TIER"
                          : `Next +${badge.nextRewardPoints} ΦP`}
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </MagicCard>
      </BlurFade>

      <BlurFade delay={0.18}>
        <div className="grid gap-5 lg:grid-cols-12">
          <MagicCard className="p-5 sm:p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <h3 className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)]">
                {isId ? "Riwayat Trading Plan" : "Recent Trading Plans"}
              </h3>
              <Link to="/app/community-plans" className="text-xs font-medium text-[var(--accent-phi)] hover:underline">
                {isId ? "Plan Komunitas →" : "Community Plans →"}
              </Link>
            </div>
            {recentPlans.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title={isId ? "Belum ada Trading Plan terbuka" : "No visible trading plans yet"}
                  description={
                    isId
                      ? "Plan periode aktif member lain terbuka setelah plan milikmu terbit."
                      : "Active-period member plans open once yours is published."
                  }
                />
              </div>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border-subtle)]">
                {recentPlans.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                          {p.symbol}
                        </span>
                        <Badge tone="neutral">{p.periodType.toUpperCase()}</Badge>
                        <Badge
                          tone={
                            p.bias === "bullish"
                              ? "profit"
                              : p.bias === "bearish"
                                ? "loss"
                                : "neutral"
                          }
                        >
                          {p.bias}
                        </Badge>
                        <Badge tone="neutral" className="font-mono-num">
                          v{p.version}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[var(--ink-secondary)]">{p.narrative}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                        {p.periodKey}
                      </span>
                      <Badge
                        tone={
                          p.reviewOutcome === "valid"
                            ? "profit"
                            : p.reviewOutcome === "invalidated"
                              ? "loss"
                              : p.reviewOutcome === "no_trade"
                                ? "phi"
                                : "neutral"
                        }
                      >
                        {p.reviewOutcome}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </MagicCard>

          <MagicCard className="p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <h3 className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)]">
                {isId ? "Dossier Jurnal Publik" : "Public Trade Dossiers"}
              </h3>
              <Badge tone="neutral" className="font-mono-num">
                {publicDossiers.length}
              </Badge>
            </div>
            {publicDossiers.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--ink-muted)]">
                {isId
                  ? "Belum ada studi kasus jurnal yang dipublikasikan."
                  : "No public trade dossiers published yet."}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border-subtle)]">
                {publicDossiers.map((d) => (
                  <a
                    key={d.id}
                    href={`/j/${d.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 py-3 text-xs hover:text-[var(--accent-phi)]"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                        {d.symbol}
                      </span>
                      <Badge tone={d.direction === "long" ? "profit" : "loss"}>
                        {d.direction.toUpperCase()}
                      </Badge>
                    </div>
                    <span
                      className={cn(
                        "font-mono-num font-semibold",
                        (d.rMultiple ?? 0) >= 0
                          ? "text-[var(--semantic-profit)]"
                          : "text-[var(--semantic-loss)]"
                      )}
                    >
                      {d.rMultiple !== null
                        ? `${d.rMultiple > 0 ? "+" : ""}${d.rMultiple.toFixed(2)}R`
                        : "-"}
                    </span>
                  </a>
                ))}
              </div>
            )}

            {profile.isOwnProfile ? (
              <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                <Switch
                  checked={profile.leaderboardOptIn}
                  disabled={prefMutation.isPending}
                  onChange={(next) => prefMutation.mutate({ leaderboardOptIn: next })}
                  label={isId ? "Tampilkan di Leaderboard Komunitas" : "Show on Community Leaderboard"}
                  description={
                    isId
                      ? "Menampilkan handle, rank, akurasi plan, dan RR. Nominal $ P&L tetap privat."
                      : "Shows handle, rank, plan accuracy, and RR. Dollar P&L stays private."
                  }
                />
              </div>
            ) : null}
          </MagicCard>
        </div>
      </BlurFade>

      <Modal
        open={Boolean(inspectBadge)}
        onClose={() => setInspectBadge(null)}
        title={
          inspectBadge
            ? `${isId ? inspectBadge.titleId : inspectBadge.titleEn} · Tier ${inspectBadge.currentTier}/${inspectBadge.maxTier}`
            : ""
        }
        maxWidth="sm:max-w-lg"
      >
        {inspectBadge ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-phi)]/50 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]">
                <BadgeIcon icon={inspectBadge.icon} className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {isId ? inspectBadge.descriptionId : inspectBadge.descriptionEn}
                </p>
                <p className="font-mono-num mt-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                  {isId ? "Total Progres Saat Ini:" : "Current Lifetime Total:"}{" "}
                  <span className="text-[var(--accent-phi)]">{inspectBadge.metricValue}</span> ·{" "}
                  {isId ? "Total Diraih:" : "Earned:"}{" "}
                  <span className="text-[var(--semantic-profit)]">
                    +{inspectBadge.earnedPoints} ΦP
                  </span>
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {inspectBadge.tiers.map((tier) => {
                const isNext = !tier.completed && tier.level === inspectBadge.currentTier + 1
                return (
                  <div
                    key={tier.level}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-xs",
                      tier.completed
                        ? "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)]/50"
                        : isNext
                          ? "border-[var(--accent-phi)]/55 bg-[var(--accent-phi-soft)]/40"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] opacity-70"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "font-mono-num flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-bold",
                          tier.completed
                            ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit)] text-[var(--bg-canvas)]"
                            : isNext
                              ? "border-[var(--accent-phi)] bg-[var(--accent-phi)] text-[var(--bg-canvas)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-muted)]"
                        )}
                      >
                        {tier.roman}
                      </span>
                      <div>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          Tier {tier.roman} · {tier.name}
                        </p>
                        <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          Target: {Math.min(inspectBadge.metricValue, tier.target)}/{tier.target}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={tier.completed ? "profit" : isNext ? "phi" : "neutral"}
                        className="font-mono-num"
                      >
                        +{tier.rewardPoints} ΦP
                      </Badge>
                      {tier.completed ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--semantic-profit)]" />
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={editBioOpen}
        onClose={() => setEditBioOpen(false)}
        title={isId ? "Edit Bio Profil Trader" : "Edit Trader Bio"}
        maxWidth="sm:max-w-md"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            prefMutation.mutate({ bio: bioDraft })
          }}
        >
          <Field
            label={isId ? "Bio Singkat & Gaya Trading" : "Short Bio & Trading Style"}
            hint={
              isId
                ? `Maksimal ${MAX_BIO_LENGTH} karakter. Terlihat di profil komunitas.`
                : `Max ${MAX_BIO_LENGTH} characters. Visible on your community profile.`
            }
          >
            <Textarea
              value={bioDraft}
              maxLength={MAX_BIO_LENGTH}
              onChange={(e) => setBioDraft(e.target.value)}
              placeholder={
                isId
                  ? "Contoh: NY Session NQ1! Futures Trader · Fokus HTF PO3 & disiplin No-Trade saat choppy."
                  : "Example: NY Session NQ1! Futures Trader · Focused on HTF PO3 and disciplined No-Trade days."
              }
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditBioOpen(false)}>
              {isId ? "Batal" : "Cancel"}
            </Button>
            <Button type="submit" disabled={prefMutation.isPending}>
              {prefMutation.isPending
                ? isId
                  ? "Menyimpan..."
                  : "Saving..."
                : isId
                  ? "Simpan Bio"
                  : "Save Bio"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
