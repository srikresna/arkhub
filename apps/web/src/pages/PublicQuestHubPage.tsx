import { Link, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  CalendarBlank,
  CheckCircle,
  Clock,
  Crosshair,
  Flame,
  Sparkle,
  UsersThree
} from "@phosphor-icons/react"
import type { Locale, QuestDifficulty } from "@phark/shared"
import { questsApi, type QuestPublicSummaryItem } from "../lib/api/quests"
import { useApp } from "../lib/context"
import { BrandMark } from "../components/BrandMark"
import {
  AnimatedThemeToggler,
  BlurFade,
  MagicCard,
  ShimmerButton
} from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SegmentedTabs,
  SkeletonRows
} from "../components/ui/Primitives"
import { formatSignedR } from "../components/quest/questFlowState"
import { cn } from "../lib/cn"

function difficultyMeta(
  difficulty: QuestDifficulty,
  locale: Locale
): { label: string; tone: "neutral" | "phi" | "loss" } {
  if (difficulty === "trap") {
    return { label: locale === "id" ? "Perangkap" : "Trap", tone: "loss" }
  }
  if (difficulty === "advanced") {
    return { label: locale === "id" ? "Lanjutan" : "Advanced", tone: "phi" }
  }
  return { label: locale === "id" ? "Standar" : "Standard", tone: "neutral" }
}

function formatQuestNumber(item: QuestPublicSummaryItem, locale: Locale): string {
  if (typeof item.questNumber === "number" && item.questNumber > 0) {
    return `Quest #${String(Math.trunc(item.questNumber)).padStart(3, "0")}`
  }
  return item.kind === "campaign"
    ? locale === "id"
      ? "Kampanye"
      : "Campaign"
    : "Daily Quest"
}

function QuestSummaryCard({
  item,
  locale
}: {
  item: QuestPublicSummaryItem
  locale: Locale
}) {
  const isId = locale === "id"
  const diff = difficultyMeta(item.difficulty, locale)
  return (
    <MagicCard className="flex flex-col justify-between gap-4 p-5">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={item.kind === "campaign" ? "phi" : "neutral"} className="font-mono-num">
              {formatQuestNumber(item, locale)}
            </Badge>
            <Badge tone={diff.tone}>{diff.label}</Badge>
            {item.status === "archived" ? (
              <Badge tone="neutral">{isId ? "Arsip" : "Archive"}</Badge>
            ) : null}
          </div>
          {item.userCompleted ? (
            <Badge tone="profit" className="gap-1">
              <CheckCircle size={12} weight="fill" aria-hidden="true" />
              <span>{isId ? "Selesai" : "Done"}</span>
            </Badge>
          ) : null}
        </div>

        <h3 className="phark-heading-sans text-base font-semibold text-[var(--ink-primary)]">
          {item.title}
        </h3>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
          {item.activeDateKey ? (
            <span className="font-mono-num inline-flex items-center gap-1">
              <CalendarBlank size={13} aria-hidden="true" />
              <span>{item.activeDateKey}</span>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <Clock size={13} aria-hidden="true" />
            <span>{item.sessionLabel}</span>
          </span>
          <span className="font-mono-num">
            {item.htfTf} / {item.mtfTf} / {item.ltfTf}
          </span>
        </div>

        {item.userAttempt ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
            <span
              className={cn(
                "font-mono-num font-semibold",
                item.userAttempt.simulatedR > 0
                  ? "text-[var(--semantic-profit)]"
                  : item.userAttempt.simulatedR < 0
                    ? "text-[var(--semantic-loss)]"
                    : "text-[var(--ink-primary)]"
              )}
            >
              {formatSignedR(item.userAttempt.simulatedR)}
            </span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span className="font-mono-num text-[var(--ink-secondary)]">
              {item.userAttempt.compositeScore}/100
            </span>
            {item.userAttempt.questPhiPoints > 0 ? (
              <>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="font-mono-num font-semibold text-[var(--accent-phi)]">
                  +{item.userAttempt.questPhiPoints} ΦP
                </span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
        <span className="font-mono-num inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
          <UsersThree size={14} aria-hidden="true" />
          <span>
            {item.participantCount} {isId ? "partisipan" : "participants"}
          </span>
        </span>
        <Button asChild size="sm" variant={item.userCompleted ? "secondary" : "primary"}>
          <Link to={`/q/${encodeURIComponent(item.slug)}`}>
            <span>
              {item.userCompleted
                ? isId
                  ? "Lihat Debrief"
                  : "View Debrief"
                : isId
                  ? "Baca Chart"
                  : "Read Chart"}
            </span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </MagicCard>
  )
}

export function PublicQuestHubPage() {
  const navigate = useNavigate()
  const { me, locale, setLocale, theme, toggleTheme, t } = useApp()
  const isId = locale === "id"

  const listQuery = useQuery({
    queryKey: ["quests-public", Boolean(me)],
    queryFn: () => questsApi.listPublic(),
    staleTime: 30_000
  })

  const data = listQuery.data

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <Link to="/" aria-label="ΦARK Home" className="flex shrink-0 items-center gap-2">
              <BrandMark variant="wordmark" className="h-4.5 w-auto shrink-0 sm:h-6" />
            </Link>
            <span className="hidden h-4 w-px bg-[var(--border-subtle)] sm:inline-block" />
            <span className="font-mono-num hidden text-xs font-medium tracking-[0.1em] text-[var(--accent-phi)] uppercase sm:inline">
              Daily Chart Quest
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SegmentedTabs
              layoutId="public-quest-hub-lang"
              ariaLabel="Language switcher"
              compact
              value={locale}
              onChange={setLocale}
              options={[
                { value: "id", label: "ID" },
                { value: "en", label: "EN" }
              ]}
            />
            <AnimatedThemeToggler
              theme={theme}
              onToggle={toggleTheme}
              className="h-8 w-8 sm:h-9 sm:w-9"
            />
            {me ? (
              <Button asChild size="sm" className="shrink-0 px-3">
                <Link to="/app/quest">
                  <span>{isId ? "Buka Desk" : "Open Desk"}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="secondary" size="sm" className="hidden sm:inline-flex">
                  <Link to="/auth/login?returnTo=%2Fq">
                    {isId ? "Masuk" : "Sign In"}
                  </Link>
                </Button>
                <Button asChild size="sm" className="shrink-0 px-3">
                  <Link to="/auth/register?returnTo=%2Fq">
                    <span>{isId ? "Gabung" : "Join"}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        <BlurFade>
          <section className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-4 select-none text-[180px] leading-none text-[var(--ink-primary)]/[0.04] sm:text-[220px]"
              style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
            >
              Φ
            </span>

            <div className="relative space-y-3">
              <p className="font-mono-num inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                <Crosshair size={14} weight="bold" aria-hidden="true" />
                <span>ΦARK · BLIND MTF CALIBRATION ARENA</span>
              </p>
              <h1 className="phark-heading-sans max-w-2xl text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                {isId
                  ? "Uji Pembacaan Time & Price Tanpa Spoiler Ticker"
                  : "Test Your Time & Price Read Without Ticker Spoilers"}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                {isId
                  ? "Baca struktur HTF/MTF/LTF yang di-rebase ke 100.00, kunci tiket Long/Short/No-Trade beserta kalibrasi probabilitas, lalu buka replay pasar nyata."
                  : "Read rebased HTF/MTF/LTF market structure, lock in your Long/Short/No-Trade ticket with calibrated probability, then unlock the real post-cutoff replay."}
              </p>
            </div>
          </section>
        </BlurFade>

        {listQuery.isLoading ? (
          <SkeletonRows rows={5} label={t.common.loading} />
        ) : listQuery.isError || !data ? (
          <ErrorState
            message={t.common.errorGeneric}
            onRetry={() => listQuery.refetch()}
            retryLabel={t.common.retry}
          />
        ) : (
          <div className="space-y-8">
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="phark-heading-sans flex items-center gap-2 text-lg font-semibold text-[var(--ink-primary)]">
                  <Flame size={18} weight="fill" className="text-[var(--accent-phi)]" aria-hidden="true" />
                  <span>{isId ? "Daily Quest Hari Ini" : "Today's Daily Quest"}</span>
                </h2>
                <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                  {data.todayDateKey}
                </span>
              </div>

              {data.daily ? (
                <div className="relative overflow-hidden rounded-2xl border border-[var(--accent-phi)]/45 bg-[var(--bg-surface)] p-6 sm:p-7">
                  <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="phi" className="font-mono-num">
                          <Sparkle size={11} weight="fill" aria-hidden="true" />
                          <span>{formatQuestNumber(data.daily, locale)}</span>
                        </Badge>
                        <Badge tone={difficultyMeta(data.daily.difficulty, locale).tone}>
                          {difficultyMeta(data.daily.difficulty, locale).label}
                        </Badge>
                        {data.daily.userCompleted ? (
                          <Badge tone="profit" className="gap-1">
                            <CheckCircle size={12} weight="fill" aria-hidden="true" />
                            <span>{isId ? "Sudah Diselesaikan" : "Completed"}</span>
                          </Badge>
                        ) : null}
                      </div>

                      <h3 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)] sm:text-2xl">
                        {data.daily.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--ink-secondary)]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={14} aria-hidden="true" />
                          <span>{data.daily.sessionLabel}</span>
                        </span>
                        <span className="font-mono-num">
                          {data.daily.htfTf} · {data.daily.mtfTf} · {data.daily.ltfTf}
                        </span>
                        <span className="font-mono-num inline-flex items-center gap-1.5">
                          <UsersThree size={14} aria-hidden="true" />
                          <span>
                            {data.daily.participantCount}{" "}
                            {isId ? "partisipan" : "participants"}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
                      {data.daily.userAttempt ? (
                        <div className="font-mono-num flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {formatSignedR(data.daily.userAttempt.simulatedR)}
                          </span>
                          <span className="text-[var(--ink-muted)]">·</span>
                          <span>{data.daily.userAttempt.compositeScore}/100</span>
                          <span className="text-[var(--ink-muted)]">·</span>
                          <span className="font-semibold text-[var(--accent-phi)]">
                            +{data.daily.userAttempt.questPhiPoints} ΦP
                          </span>
                        </div>
                      ) : null}
                      <ShimmerButton
                        type="button"
                        size="lg"
                        onClick={() => navigate(`/q/${encodeURIComponent(data.daily!.slug)}`)}
                        className="w-full sm:w-auto"
                      >
                        <span>
                          {data.daily.userCompleted
                            ? isId
                              ? "Buka Scorecard & Debrief"
                              : "Open Scorecard & Debrief"
                            : isId
                              ? "Mulai Daily Quest"
                              : "Play Today's Quest"}
                        </span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </ShimmerButton>
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title={isId ? "Belum Ada Daily Quest Aktif" : "No Active Daily Quest Yet"}
                  description={
                    isId
                      ? "Daily Quest baru akan segera dipublikasikan. Coba skenario kampanye atau arsip di bawah."
                      : "Today's Daily Quest has not been published yet. Explore active campaigns or recent archive scenarios below."
                  }
                />
              )}
            </section>

            {data.campaigns.length > 0 ? (
              <section className="space-y-3">
                <h2 className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)]">
                  {isId ? "Kampanye Quest Publik" : "Active Campaign Quests"}
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {data.campaigns.map((item) => (
                    <QuestSummaryCard key={item.id} item={item} locale={locale} />
                  ))}
                </div>
              </section>
            ) : null}

            {data.pastDailies.length > 0 ? (
              <section className="space-y-3">
                <h2 className="phark-heading-sans text-lg font-semibold text-[var(--ink-primary)]">
                  {isId ? "Arsip Daily Quest Terbaru" : "Recent Archive Quests"}
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {data.pastDailies.map((item) => (
                    <QuestSummaryCard key={item.id} item={item} locale={locale} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </main>
    </div>
  )
}
