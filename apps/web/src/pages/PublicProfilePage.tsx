import { useEffect, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowUpRight,
  CheckCircle,
  Clock,
  Compass,
  Copy,
  Crosshair,
  Flame,
  GlobeHemisphereWest,
  ListChecks,
  Medal,
  Target,
  TrendDown,
  TrendUp
} from "@phosphor-icons/react"
import { formatAssetClassLabel } from "@phark/shared"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import { BrandMark } from "../components/BrandMark"
import { Badge, Button, EmptyState, SkeletonRows } from "../components/ui/Primitives"
import { AnimatedThemeToggler, BlurFade, NumberTicker } from "../components/magic/MagicPrimitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"

const STYLE_LABELS: Record<string, { id: string; en: string }> = {
  scalper: { id: "Scalper", en: "Scalper" },
  intraday: { id: "Intraday", en: "Intraday" },
  swing: { id: "Swing", en: "Swing" },
  position: { id: "Position", en: "Position" }
}

const SESSION_LABELS: Record<string, { id: string; en: string }> = {
  asia: { id: "Sesi Asia", en: "Asia Session" },
  london: { id: "Sesi London", en: "London Session" },
  ny_am: { id: "NY AM Killzone", en: "NY AM Killzone" },
  ny_pm: { id: "NY PM Session", en: "NY PM Session" }
}

const RULE_CATEGORY_LABELS: Record<string, { id: string; en: string }> = {
  risk: { id: "Risiko", en: "Risk" },
  execution: { id: "Eksekusi", en: "Execution" },
  news: { id: "News", en: "News" },
  psychology: { id: "Psikologi", en: "Psychology" }
}

export function PublicProfilePage() {
  const { handle = "" } = useParams<{ handle: string }>()
  const { locale, me, theme, toggleTheme } = useApp()
  const { notify } = useToast()
  const isId = locale === "id"
  const [copied, setCopied] = useState(false)
  const [avatarError, setAvatarError] = useState(false)
  const copyTimerRef = useRef<number | null>(null)

  const query = useQuery({
    queryKey: ["public-profile", handle],
    queryFn: () => api.gamification.publicProfile(handle),
    enabled: Boolean(handle),
    retry: false
  })

  useEffect(() => {
    setAvatarError(false)
  }, [handle, query.data?.profile.image])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      notify(isId ? "Link profil publik disalin." : "Public profile link copied.", "success")
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      notify(isId ? "Gagal menyalin link." : "Failed to copy link.", "error")
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <BrandMark variant="wordmark" className="h-5 w-auto sm:h-6" />
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <AnimatedThemeToggler theme={theme} onToggle={toggleTheme} className="h-8 w-8" />
            {query.data ? (
              <Button variant="secondary" size="sm" onClick={copyShareUrl} className="gap-1.5">
                <Copy size={14} aria-hidden="true" />
                <span className="hidden sm:inline">
                  {copied ? (isId ? "Disalin" : "Copied") : isId ? "Salin Link" : "Copy Link"}
                </span>
              </Button>
            ) : null}
            <Button asChild variant="primary" size="sm" className="gap-1.5">
              <Link to={me ? "/app" : "/auth/login"}>
                <span>{me ? (isId ? "Buka Desk" : "Open Desk") : isId ? "Masuk ΦARK" : "Sign In"}</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        {query.isLoading ? (
          <SkeletonRows rows={6} label={isId ? "Memuat profil trader..." : "Loading trader profile..."} />
        ) : query.isError || !query.data ? (
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
            <EmptyState
              title={isId ? "Profil Publik Tidak Ditemukan" : "Public Profile Unavailable"}
              description={
                isId
                  ? "Profil trader ini bersifat privat atau handle tidak terdaftar di ΦARK."
                  : "This trader profile is private or the handle is not registered on ΦARK."
              }
              action={
                <Button asChild variant="secondary" size="sm">
                  <Link to="/">{isId ? "Kembali ke Beranda" : "Back to Home"}</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="space-y-8">
            <BlurFade delay={0.02}>
              <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:gap-5">
                    {query.data.profile.image && !avatarError ? (
                      <img
                        src={query.data.profile.image}
                        alt={`@${query.data.profile.handle}`}
                        onError={() => setAvatarError(true)}
                        className="h-16 w-16 shrink-0 rounded-md border border-[var(--border-strong)] object-cover sm:h-20 sm:w-20"
                      />
                    ) : (
                      <div className="font-editorial flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)] text-3xl font-semibold text-[var(--accent-phi)] sm:h-20 sm:w-20">
                        {query.data.summary.rank.roman}
                      </div>
                    )}

                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-editorial break-words text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                          @{query.data.profile.handle}
                        </h1>
                        <Badge tone={query.data.profile.roleBadgeTone}>
                          {query.data.profile.roleName}
                        </Badge>
                        <Badge tone="phi" className="font-mono-num">
                          Rank {query.data.summary.rank.roman} · {query.data.summary.rank.name}
                        </Badge>
                      </div>

                      <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {query.data.profile.bio ||
                          (isId
                            ? query.data.summary.rank.taglineId
                            : query.data.summary.rank.taglineEn)}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        {query.data.profile.tradingStyle ? (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[var(--ink-secondary)]">
                            <Compass size={13} className="text-[var(--accent-phi)]" aria-hidden="true" />
                            <span>
                              {STYLE_LABELS[query.data.profile.tradingStyle]?.[locale] ??
                                query.data.profile.tradingStyle}
                            </span>
                          </span>
                        ) : null}
                        {query.data.profile.favoriteSession ? (
                          <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[var(--ink-secondary)]">
                            <Clock size={13} className="text-[var(--accent-phi)]" aria-hidden="true" />
                            <span>
                              {SESSION_LABELS[query.data.profile.favoriteSession]?.[locale] ??
                                query.data.profile.favoriteSession}
                            </span>
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono-num text-[var(--ink-muted)]">
                          <GlobeHemisphereWest size={13} aria-hidden="true" />
                          <span>{query.data.profile.timezone}</span>
                        </span>
                        {query.data.profile.primarySymbols.map((sym) => (
                          <span
                            key={sym}
                            className="rounded-sm border border-[var(--border-strong)]/60 bg-[var(--bg-subtle)] px-2 py-0.5 font-mono-num text-[11px] font-medium text-[var(--ink-primary)]"
                          >
                            {sym}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-start border-t border-[var(--border-subtle)] pt-4 sm:items-end sm:border-t-0 sm:pt-0">
                    <span className="font-mono-num text-[11px] tracking-wider text-[var(--ink-muted)] uppercase">
                      {isId ? "Total Disiplin" : "Verified Points"}
                    </span>
                    <span className="font-mono-num mt-1 text-2xl font-semibold text-[var(--accent-phi)]">
                      <NumberTicker value={query.data.summary.phiPoints} decimals={0} suffix=" ΦP" />
                    </span>
                    <span className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      {isId ? "Bergabung" : "Member since"}{" "}
                      {new Date(query.data.profile.memberSince).toLocaleDateString(
                        isId ? "id-ID" : "en-US",
                        { month: "short", year: "numeric" }
                      )}
                    </span>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-6 lg:grid-cols-4">
                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                      <Flame size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
                      <span>{isId ? "Discipline Streak" : "Discipline Streak"}</span>
                    </div>
                    <p className="font-mono-num mt-2 text-2xl font-semibold text-[var(--ink-primary)]">
                      {query.data.summary.dailyStreak.current}
                      <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">
                        {isId ? "hari" : "days"}
                      </span>
                    </p>
                    <p className="font-mono-num mt-1 text-[11px] text-[var(--ink-muted)]">
                      {isId ? "Rekor" : "Best"}: {query.data.summary.dailyStreak.longest}d
                    </p>
                  </div>

                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                      <CheckCircle size={14} className="text-[var(--semantic-profit)]" aria-hidden="true" />
                      <span>{isId ? "Kepatuhan Plan" : "Plan Adherence"}</span>
                    </div>
                    <p className="font-mono-num mt-2 text-2xl font-semibold text-[var(--semantic-profit)]">
                      {query.data.summary.stats.planAdherencePct !== null
                        ? `${query.data.summary.stats.planAdherencePct}%`
                        : "—"}
                    </p>
                    <p className="font-mono-num mt-1 text-[11px] text-[var(--ink-muted)]">
                      {query.data.summary.stats.totalTrades} {isId ? "jurnal" : "trades"}
                    </p>
                  </div>

                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                      <Target size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
                      <span>{isId ? "Akurasi Plan" : "Plan Accuracy"}</span>
                    </div>
                    <p className="font-mono-num mt-2 text-2xl font-semibold text-[var(--ink-primary)]">
                      {query.data.summary.stats.planAccuracyPct !== null
                        ? `${query.data.summary.stats.planAccuracyPct}%`
                        : "—"}
                    </p>
                    <p className="font-mono-num mt-1 text-[11px] text-[var(--ink-muted)]">
                      {query.data.summary.stats.validPlans} Valid ·{" "}
                      <span className="whitespace-nowrap">
                        {query.data.summary.stats.noTradeDays} No-Trade
                      </span>
                    </p>
                  </div>

                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                      <Crosshair size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
                      <span>{isId ? "Best RR & Skor" : "Best RR & Score"}</span>
                    </div>
                    <p className="font-mono-num mt-2 text-2xl font-semibold text-[var(--ink-primary)]">
                      {query.data.summary.stats.bestRMultiple !== null
                        ? `${query.data.summary.stats.bestRMultiple > 0 ? "+" : ""}${query.data.summary.stats.bestRMultiple.toFixed(2)}R`
                        : "—"}
                    </p>
                    <p className="font-mono-num mt-1 text-[11px] text-[var(--ink-muted)]">
                      {query.data.summary.stats.avgDisciplineScore !== null
                        ? `${isId ? "Disiplin" : "Discipline"} ${query.data.summary.stats.avgDisciplineScore}/5`
                        : `${query.data.summary.stats.unlockedBadges}/${query.data.summary.stats.totalBadges} ${isId ? "medali" : "badges"}`}
                    </p>
                  </div>
                </div>
              </section>
            </BlurFade>

            {query.data.profile.tradingRules.length > 0 ? (
              <BlurFade delay={0.05}>
                <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                  <div className="flex items-center gap-2">
                    <ListChecks size={18} className="text-[var(--accent-phi)]" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                      {isId ? "Manifesto & Aturan Trading Pribadi" : "Personal Trading Rules & Manifesto"}
                    </h2>
                  </div>
                  <ol className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {query.data.profile.tradingRules.map((rule, idx) => (
                      <li
                        key={rule.id}
                        className="flex items-start gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3 text-xs"
                      >
                        <span className="font-mono-num mt-0.5 text-[11px] font-semibold text-[var(--accent-phi)]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="leading-relaxed text-[var(--ink-primary)]">{rule.text}</p>
                          {rule.category ? (
                            <span className="font-mono-num mt-1 inline-block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                              {RULE_CATEGORY_LABELS[rule.category]?.[locale] ?? rule.category}
                            </span>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              </BlurFade>
            ) : null}

            <div className="grid gap-6 lg:grid-cols-12">
              <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                    {isId ? "Public Trade Dossiers" : "Public Trade Dossiers"}
                  </h2>
                  <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {query.data.publicDossiers.length}
                  </span>
                </div>

                {query.data.publicDossiers.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--ink-muted)]">
                    {isId
                      ? "Belum ada dossier eksekusi yang dipublikasikan."
                      : "No public trade dossiers published yet."}
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {query.data.publicDossiers.map((item) => {
                      const positive = item.rMultiple !== null && item.rMultiple > 0
                      const negative = item.rMultiple !== null && item.rMultiple < 0
                      return (
                        <Link
                          key={item.id}
                          to={`/j/${item.slug}`}
                          className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 transition-colors hover:border-[var(--border-strong)]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {item.direction === "long" ? (
                              <TrendUp size={16} className="shrink-0 text-[var(--semantic-profit)]" />
                            ) : (
                              <TrendDown size={16} className="shrink-0 text-[var(--semantic-loss)]" />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                                  {item.symbol}
                                </span>
                                <span className="truncate text-[11px] text-[var(--ink-muted)]">
                                  {formatAssetClassLabel(item.assetClass, locale)}
                                </span>
                              </div>
                              <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                                {new Date(item.openedAt).toLocaleDateString(
                                  isId ? "id-ID" : "en-US",
                                  { day: "numeric", month: "short", year: "numeric" }
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "font-mono-num text-xs font-semibold",
                                positive
                                  ? "text-[var(--semantic-profit)]"
                                  : negative
                                    ? "text-[var(--semantic-loss)]"
                                    : "text-[var(--ink-muted)]"
                              )}
                            >
                              {item.rMultiple !== null
                                ? `${item.rMultiple > 0 ? "+" : ""}${item.rMultiple.toFixed(2)}R`
                                : "OPEN"}
                            </span>
                            <ArrowUpRight size={14} className="text-[var(--ink-muted)]" />
                          </div>
                        </Link>
                      )
                    })}
                  </div>
                )}
              </section>

              <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Medal size={16} className="text-[var(--accent-phi)]" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                      {isId ? "Medali Proses" : "Process Badges"}
                    </h2>
                  </div>
                  <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {query.data.unlockedBadges.length}/{query.data.summary.stats.totalBadges}
                  </span>
                </div>

                {query.data.unlockedBadges.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--ink-muted)]">
                    {isId ? "Belum ada medali terbuka." : "No badges unlocked yet."}
                  </p>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-2">
                    {query.data.unlockedBadges.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs"
                      >
                        <span className="font-medium text-[var(--ink-primary)]">
                          {isId ? b.titleId : b.titleEn}
                        </span>
                        <Badge tone="phi" className="font-mono-num shrink-0">
                          {b.currentTierRoman ? `Tier ${b.currentTierRoman}` : "Unlocked"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
