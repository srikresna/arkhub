import { useMemo, useState } from "react"
import {
  getDictionary,
  type Locale,
  type QuestOptimalRegime,
  type QuestOutcome
} from "@phark/shared"
import {
  BookmarkSimple,
  Check,
  Code,
  Copy,
  DownloadSimple,
  Image as ImageIcon,
  PaperPlaneTilt,
  Sparkle,
  Trophy,
  UsersThree
} from "@phosphor-icons/react"
import {
  Badge,
  Button,
  Field,
  Modal,
  Select,
  Textarea,
  UnderlineTabs
} from "@/components/ui/Primitives"
import type {
  PublicQuestDetail,
  QuestApiMode,
  QuestAttemptDto,
  QuestCohortStatsDto,
  QuestDebriefCommentDto,
  QuestLeaderboardEntryDto,
  QuestUnmaskDto
} from "@/lib/api/quests"
import { cn } from "@/lib/utils"
import {
  buildEmbedIframeSnippet,
  buildSpoilerFreeShareText,
  formatSignedR
} from "./questFlowState"

export interface PlaybookOptionItem {
  id: string
  title: string
}

export interface QuestScorecardHubProps {
  quest: PublicQuestDetail
  attempt: QuestAttemptDto
  unmask: QuestUnmaskDto
  cohortStats: QuestCohortStatsDto | null
  leaderboard: readonly QuestLeaderboardEntryDto[]
  callerRank?: number | null
  callerPercentile?: number | null
  debriefComments: readonly QuestDebriefCommentDto[]
  debriefLoading?: boolean
  isAuthenticated: boolean
  isCuratorSpoiled?: boolean
  questStreak?: number | null
  guestClaimToken?: string | null
  mode?: QuestApiMode
  locale?: Locale
  origin?: string
  playbooks?: readonly PlaybookOptionItem[]
  onPostDebrief?: (body: string) => Promise<void>
  onSaveToPlaybook?: (payload: { playbookId: string; lessonNote: string }) => Promise<void>
  onClaimGuest?: () => void
  onNotify?: (message: string, tone?: "success" | "error" | "info") => void
  className?: string
}

function resolveQuestLabel(quest: Pick<PublicQuestDetail, "questNumber" | "kind" | "title">): string {
  if (typeof quest.questNumber === "number" && Number.isFinite(quest.questNumber) && quest.questNumber > 0) {
    return `Quest #${String(Math.trunc(quest.questNumber)).padStart(3, "0")}`
  }
  return quest.kind === "daily" ? "Daily Quest" : quest.title
}

function resolveOutcomeMeta(
  outcome: QuestOutcome,
  dict: ReturnType<typeof getDictionary>["quest"]
): { label: string; tone: "profit" | "loss" | "phi" | "neutral" } {
  switch (outcome) {
    case "tp":
      return { label: dict.outcomeTp, tone: "profit" }
    case "sl":
      return { label: dict.outcomeSl, tone: "loss" }
    case "expired":
      return { label: dict.outcomeExpired, tone: "neutral" }
    case "unfilled":
      return { label: dict.outcomeUnfilled, tone: "neutral" }
    case "no_trade_good":
      return { label: dict.outcomeNoTradeGood, tone: "phi" }
    case "no_trade_missed":
      return { label: dict.outcomeNoTradeMissed, tone: "loss" }
  }
}

function formatOptimalRegime(regime: QuestOptimalRegime, locale: Locale): string {
  if (locale === "id") {
    if (regime === "directional_long") return "Arah Long"
    if (regime === "directional_short") return "Arah Short"
    return "Perangkap No-Trade"
  }
  if (regime === "directional_long") return "Directional Long"
  if (regime === "directional_short") return "Directional Short"
  return "No-Trade Trap"
}

function formatCutoffUtcDate(ts: number): string {
  const ms = ts > 1e12 ? ts : ts * 1000
  const date = new Date(ms)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toISOString().replace("T", " ").slice(0, 16) + " UTC"
}

function formatShortTimestamp(raw: string): string {
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  })
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    return false
  }
  return false
}

export function QuestScorecardHub({
  quest,
  attempt,
  unmask,
  cohortStats,
  leaderboard,
  callerRank = null,
  callerPercentile = null,
  debriefComments,
  debriefLoading = false,
  isAuthenticated,
  isCuratorSpoiled = false,
  questStreak = null,
  guestClaimToken = null,
  mode = "default",
  locale = "id",
  origin,
  playbooks = [],
  onPostDebrief,
  onSaveToPlaybook,
  onClaimGuest,
  onNotify,
  className
}: QuestScorecardHubProps) {
  const dict = getDictionary(locale).quest
  const resolvedOrigin =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "https://ark.srikresna.tech")

  const [hubTab, setHubTab] = useState<"cohort" | "debrief">("cohort")
  const [shareCopied, setShareCopied] = useState(false)
  const [ogModalOpen, setOgModalOpen] = useState(false)
  const [embedModalOpen, setEmbedModalOpen] = useState(false)
  const [embedTheme, setEmbedTheme] = useState<"dark" | "light">("dark")
  const [embedCopied, setEmbedCopied] = useState(false)

  const [playbookModalOpen, setPlaybookModalOpen] = useState(false)
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string>(playbooks[0]?.id ?? "")
  const [lessonNote, setLessonNote] = useState("")
  const [savingPlaybook, setSavingPlaybook] = useState(false)
  const [playbookError, setPlaybookError] = useState<string | null>(null)

  const [debriefDraft, setDebriefDraft] = useState("")
  const [postingDebrief, setPostingDebrief] = useState(false)
  const [debriefError, setDebriefError] = useState<string | null>(null)

  const questLabel = useMemo(() => resolveQuestLabel(quest), [quest])
  const outcomeMeta = useMemo(() => resolveOutcomeMeta(attempt.outcome, dict), [attempt.outcome, dict])
  const processAndCalibration = attempt.processScore + attempt.calibrationScore
  const ogCardUrl = `/api/og/quest-result/${encodeURIComponent(attempt.id)}.png`
  const embedSnippet = useMemo(
    () => buildEmbedIframeSnippet(resolvedOrigin, quest.slug, embedTheme),
    [resolvedOrigin, quest.slug, embedTheme]
  )

  const claimHref = useMemo(() => {
    const cleanOrigin = resolvedOrigin.replace(/\/+$/, "")
    const safeSlug = encodeURIComponent(quest.slug)
    if (mode === "embed") {
      if (guestClaimToken) {
        return `${cleanOrigin}/q/${safeSlug}?claim=${encodeURIComponent(guestClaimToken)}`
      }
      return `${cleanOrigin}/q/${safeSlug}`
    }
    if (guestClaimToken) {
      return `${cleanOrigin}/q/${safeSlug}?claim=${encodeURIComponent(guestClaimToken)}`
    }
    return `${cleanOrigin}/auth/login?returnTo=${encodeURIComponent(`/q/${quest.slug}`)}`
  }, [resolvedOrigin, guestClaimToken, quest.slug, mode])

  const signInHref = useMemo(() => {
    const cleanOrigin = resolvedOrigin.replace(/\/+$/, "")
    const safeSlug = encodeURIComponent(quest.slug)
    if (mode === "embed") {
      if (guestClaimToken) {
        return `${cleanOrigin}/q/${safeSlug}?claim=${encodeURIComponent(guestClaimToken)}`
      }
      return `${cleanOrigin}/q/${safeSlug}`
    }
    return `${cleanOrigin}/auth/login?returnTo=${encodeURIComponent(`/q/${quest.slug}`)}`
  }, [resolvedOrigin, quest.slug, mode, guestClaimToken])

  const handleCopyShare = async () => {
    const shareText = buildSpoilerFreeShareText({
      questLabel,
      slug: quest.slug,
      attemptId: attempt.id,
      simulatedR: attempt.simulatedR,
      processScore: attempt.processScore,
      timeframesCount: attempt.timeframesViewed.length,
      questStreak,
      origin: resolvedOrigin
    })
    const ok = await copyTextToClipboard(shareText)
    if (ok) {
      setShareCopied(true)
      onNotify?.(dict.actionShareCopied, "success")
      window.setTimeout(() => setShareCopied(false), 2400)
    }
  }

  const handleCopyEmbed = async () => {
    const ok = await copyTextToClipboard(embedSnippet)
    if (ok) {
      setEmbedCopied(true)
      onNotify?.(dict.actionEmbedCopied, "success")
      window.setTimeout(() => setEmbedCopied(false), 2400)
    }
  }

  const handleDebriefSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onPostDebrief) return
    const trimmed = debriefDraft.trim()
    if (!trimmed) return
    setPostingDebrief(true)
    setDebriefError(null)
    try {
      await onPostDebrief(trimmed)
      setDebriefDraft("")
    } catch (err) {
      setDebriefError(err instanceof Error ? err.message : "Failed to post debrief comment")
    } finally {
      setPostingDebrief(false)
    }
  }

  const handleSavePlaybookSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onSaveToPlaybook) return
    const chosenId = selectedPlaybookId || playbooks[0]?.id || ""
    const trimmed = lessonNote.trim()
    if (!chosenId || !trimmed) return
    setSavingPlaybook(true)
    setPlaybookError(null)
    try {
      await onSaveToPlaybook({ playbookId: chosenId, lessonNote: trimmed })
      setLessonNote("")
      setPlaybookModalOpen(false)
      onNotify?.(dict.playbookSavedToast, "success")
    } catch (err) {
      setPlaybookError(err instanceof Error ? err.message : "Failed to save study case")
    } finally {
      setSavingPlaybook(false)
    }
  }

  const externalLinkProps =
    mode === "embed"
      ? ({ target: "_blank", rel: "noopener noreferrer" } as const)
      : ({} as const)

  return (
    <div className={cn("space-y-5", className)}>
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div className="space-y-1.5">
            <p className="font-mono-num text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent-phi)]">
              {dict.scorecardEyebrow}
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono-num text-4xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                {processAndCalibration}
                <span className="text-xl text-[var(--ink-muted)]">/75</span>
              </span>
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                {dict.processCalibrationTitle}
              </span>
            </div>
            <div className="font-mono-num flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
              <span>
                {dict.processLabel}: {attempt.processScore}/50
              </span>
              <span>·</span>
              <span>
                {dict.calibrationLabel}: {attempt.calibrationScore}/25
              </span>
              <span>·</span>
              <span>
                {dict.outcomeLabel}: {attempt.outcomeScore}/25
              </span>
              <span>·</span>
              <span className="font-semibold text-[var(--ink-primary)]">
                {dict.compositeLabel}: {attempt.compositeScore}/100
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={outcomeMeta.tone}>{outcomeMeta.label}</Badge>
            <div className="font-mono-num inline-flex items-center gap-1.5 rounded-xl border border-[#C8A24A]/50 bg-[#C8A24A]/14 px-3 py-1.5 text-sm font-semibold text-[var(--accent-phi)]">
              <Sparkle size={15} weight="fill" aria-hidden="true" />
              <span>+{attempt.questPhiPoints} ΦP</span>
            </div>
          </div>
        </div>

        {isCuratorSpoiled ? (
          <div className="mt-4 rounded-xl border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)] px-3.5 py-2.5 text-xs text-[var(--accent-phi)]">
            {dict.curatorSpoiledNotice}
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
              {dict.simulatedRLabel}
            </span>
            <span
              className={cn(
                "font-mono-num mt-1 block text-xl font-semibold",
                attempt.simulatedR > 0
                  ? "text-[var(--semantic-profit)]"
                  : attempt.simulatedR < 0
                    ? "text-[var(--semantic-loss)]"
                    : "text-[var(--ink-primary)]"
              )}
            >
              {formatSignedR(attempt.simulatedR)}
            </span>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
              {dict.maeLabel}
            </span>
            <span className="font-mono-num mt-1 block text-xl font-semibold text-[var(--semantic-loss)]">
              {attempt.maeR > 0 ? `-${attempt.maeR.toFixed(2)}R` : "0.00R"}
            </span>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
              {dict.mfeLabel}
            </span>
            <span className="font-mono-num mt-1 block text-xl font-semibold text-[var(--semantic-profit)]">
              {attempt.mfeR > 0 ? `+${attempt.mfeR.toFixed(2)}R` : "0.00R"}
            </span>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
            <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
              {dict.brierLabel}
            </span>
            <span className="font-mono-num mt-1 block text-xl font-semibold text-[var(--ink-primary)]">
              {attempt.brierScore !== null ? attempt.brierScore.toFixed(3) : "—"}
            </span>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <h3 className="phark-heading-sans text-sm font-semibold text-[var(--ink-primary)]">
              {dict.unmaskTitle}
            </h3>
            <Badge tone="phi">{unmask.assetClass.toUpperCase()}</Badge>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="block text-[11px] text-[var(--ink-muted)]">
                {dict.realTickerLabel}
              </span>
              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-[var(--ink-primary)]">
                {unmask.symbol}
              </span>
            </div>

            <div>
              <span className="block text-[11px] text-[var(--ink-muted)]">
                {dict.realDateLabel}
              </span>
              <span className="font-mono-num mt-0.5 block text-xs font-medium text-[var(--ink-primary)]">
                {formatCutoffUtcDate(unmask.realCutoffTs)}
              </span>
            </div>

            <div>
              <span className="block text-[11px] text-[var(--ink-muted)]">
                {dict.regimeLabel}
              </span>
              <span className="mt-0.5 block text-xs font-medium text-[var(--ink-primary)]">
                {unmask.regimeTag}
              </span>
            </div>

            <div>
              <span className="block text-[11px] text-[var(--ink-muted)]">
                {dict.optimalRegimeLabel}
              </span>
              <span className="mt-0.5 block text-xs font-medium text-[var(--accent-phi)]">
                {formatOptimalRegime(unmask.optimalRegime, locale)}
              </span>
            </div>
          </div>

          {unmask.macroEvent ? (
            <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  {dict.macroCatalystLabel}
                </span>
                {unmask.macroEvent.impact ? (
                  <Badge tone="neutral">{unmask.macroEvent.impact}</Badge>
                ) : null}
              </div>
              <p className="mt-1 text-xs font-semibold text-[var(--ink-primary)]">
                {unmask.macroEvent.title}
              </p>
              {unmask.macroEvent.actual || unmask.macroEvent.forecast || unmask.macroEvent.previous ? (
                <div className="font-mono-num mt-1 flex flex-wrap gap-3 text-[11px] text-[var(--ink-muted)]">
                  {unmask.macroEvent.actual ? <span>Act: {unmask.macroEvent.actual}</span> : null}
                  {unmask.macroEvent.forecast ? <span>Fcst: {unmask.macroEvent.forecast}</span> : null}
                  {unmask.macroEvent.previous ? <span>Prev: {unmask.macroEvent.previous}</span> : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {unmask.mentorNote ? (
            <div className="mt-3 rounded-lg border border-[var(--accent-phi)]/30 bg-[var(--accent-phi-soft)] px-3.5 py-2.5">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-phi)]">
                {dict.mentorDebriefLabel}
              </span>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-primary)]">
                {unmask.mentorNote}
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleCopyShare}
            className="gap-1.5"
          >
            {shareCopied ? (
              <Check size={14} weight="bold" aria-hidden="true" />
            ) : (
              <Copy size={14} aria-hidden="true" />
            )}
            <span>{shareCopied ? dict.actionShareCopied : dict.actionCopyShare}</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setOgModalOpen(true)}
            className="gap-1.5"
          >
            <ImageIcon size={14} aria-hidden="true" />
            <span>{dict.actionOgCard}</span>
          </Button>

          {quest.embedEnabled ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setEmbedModalOpen(true)}
              className="gap-1.5"
            >
              <Code size={14} aria-hidden="true" />
              <span>{dict.actionEmbedCode}</span>
            </Button>
          ) : null}

          {isAuthenticated && onSaveToPlaybook ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                if (!selectedPlaybookId && playbooks[0]) {
                  setSelectedPlaybookId(playbooks[0].id)
                }
                setPlaybookModalOpen(true)
              }}
              className="gap-1.5"
            >
              <BookmarkSimple size={14} aria-hidden="true" />
              <span>{dict.actionSavePlaybook}</span>
            </Button>
          ) : null}

          {!isAuthenticated ? (
            onClaimGuest && mode !== "embed" ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={onClaimGuest}
                className="gap-1.5 bg-[#C8A24A] text-[#0A0A0B] hover:bg-[#B8923E]"
              >
                <Sparkle size={14} weight="fill" aria-hidden="true" />
                <span>{dict.actionClaimGuest}</span>
              </Button>
            ) : (
              <Button
                asChild
                variant="primary"
                size="sm"
                className="gap-1.5 bg-[#C8A24A] text-[#0A0A0B] hover:bg-[#B8923E]"
              >
                <a href={claimHref} {...externalLinkProps}>
                  <Sparkle size={14} weight="fill" aria-hidden="true" />
                  <span>{dict.actionClaimGuest}</span>
                </a>
              </Button>
            )
          ) : null}
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <UnderlineTabs
            value={hubTab}
            onChange={setHubTab}
            ariaLabel="Quest hub tabs"
            silent={mode === "embed"}
            options={[
              { value: "cohort", label: dict.tabCohort },
              {
                value: "debrief",
                label: `${dict.tabDebrief} (${debriefComments.length})`
              }
            ]}
          />

          {callerPercentile !== null ? (
            <Badge tone="phi" className="font-mono-num">
              {dict.callerPercentileBadge}: P{callerPercentile}
              {callerRank !== null ? ` · #${callerRank}` : ""}
            </Badge>
          ) : null}
        </div>

        {hubTab === "cohort" ? (
          <div className="mt-4 space-y-5">
            {cohortStats ? (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--ink-secondary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <UsersThree size={15} aria-hidden="true" />
                      <span>{dict.cohortDistribution}</span>
                    </span>
                    <span className="font-mono-num text-[var(--ink-muted)]">
                      {cohortStats.participantCount} {dict.participantsLabel}
                    </span>
                  </div>
                  <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    {cohortStats.longPct > 0 ? (
                      <div
                        style={{ width: `${cohortStats.longPct}%` }}
                        className="h-full bg-[var(--semantic-profit)]"
                      />
                    ) : null}
                    {cohortStats.shortPct > 0 ? (
                      <div
                        style={{ width: `${cohortStats.shortPct}%` }}
                        className="h-full bg-[var(--semantic-loss)]"
                      />
                    ) : null}
                    {cohortStats.noTradePct > 0 ? (
                      <div
                        style={{ width: `${cohortStats.noTradePct}%` }}
                        className="h-full bg-[#C8A24A]"
                      />
                    ) : null}
                  </div>
                  <div className="font-mono-num mt-2 flex flex-wrap gap-4 text-[11px] text-[var(--ink-secondary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--semantic-profit)]" />
                      <span>Long {cohortStats.longPct.toFixed(1)}%</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[var(--semantic-loss)]" />
                      <span>Short {cohortStats.shortPct.toFixed(1)}%</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#C8A24A]" />
                      <span>No-Trade {cohortStats.noTradePct.toFixed(1)}%</span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                    <span className="block text-[11px] text-[var(--ink-muted)]">
                      {dict.deskAvgR}
                    </span>
                    <span className="font-mono-num mt-0.5 block text-base font-semibold text-[var(--ink-primary)]">
                      {cohortStats.avgR !== null ? formatSignedR(cohortStats.avgR) : "—"}
                    </span>
                  </div>

                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                    <span className="block text-[11px] text-[var(--ink-muted)]">
                      {dict.medianRr}
                    </span>
                    <span className="font-mono-num mt-0.5 block text-base font-semibold text-[var(--ink-primary)]">
                      {cohortStats.medianPlannedRr !== null
                        ? `${cohortStats.medianPlannedRr.toFixed(2)}R`
                        : "—"}
                    </span>
                  </div>

                  <div className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:col-span-1">
                    <span className="block text-[11px] text-[var(--ink-muted)]">
                      {dict.topSetupTags}
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {cohortStats.topSetupTags.length > 0 ? (
                        cohortStats.topSetupTags.map((item) => (
                          <span
                            key={item.tag}
                            className="font-mono-num rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]"
                          >
                            {item.tag} ({item.count})
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[var(--ink-muted)]">—</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)]">
                <Trophy size={15} className="text-[var(--accent-phi)]" aria-hidden="true" />
                <span>{dict.leaderboardTitle}</span>
              </div>

              {leaderboard.length === 0 ? (
                <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--ink-muted)]">
                  {dict.leaderboardEmpty}
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full min-w-[480px] text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] text-[var(--ink-muted)]">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">{dict.leaderboardRank}</th>
                        <th className="px-3 py-2.5 font-medium">{dict.leaderboardTrader}</th>
                        <th className="px-3 py-2.5 font-medium">{dict.leaderboardScore}</th>
                        <th className="px-3 py-2.5 font-medium">{dict.leaderboardR}</th>
                        <th className="px-3 py-2.5 font-medium">{dict.leaderboardBrier}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {leaderboard.map((row) => {
                        const isCaller = row.attemptId === attempt.id
                        return (
                          <tr
                            key={row.attemptId}
                            className={cn(
                              "transition-colors",
                              isCaller ? "bg-[var(--accent-phi-soft)]/70" : "bg-[var(--bg-surface)]"
                            )}
                          >
                            <td className="font-mono-num px-3 py-2.5 font-semibold text-[var(--ink-primary)]">
                              #{row.rank}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium text-[var(--ink-primary)]">
                                  @{row.handle}
                                </span>
                                {row.isArchiveEntry ? (
                                  <Badge tone="neutral">{dict.archiveBadge}</Badge>
                                ) : null}
                              </div>
                            </td>
                            <td className="font-mono-num px-3 py-2.5 font-semibold text-[var(--ink-primary)]">
                              {row.compositeScore}
                              <span className="ml-1 text-[10px] font-normal text-[var(--ink-muted)]">
                                ({row.processScore + row.calibrationScore}/75)
                              </span>
                            </td>
                            <td
                              className={cn(
                                "font-mono-num px-3 py-2.5 font-semibold",
                                row.simulatedR > 0
                                  ? "text-[var(--semantic-profit)]"
                                  : row.simulatedR < 0
                                    ? "text-[var(--semantic-loss)]"
                                    : "text-[var(--ink-secondary)]"
                              )}
                            >
                              {formatSignedR(row.simulatedR)}
                            </td>
                            <td className="font-mono-num px-3 py-2.5 text-[var(--ink-muted)]">
                              {row.brierScore !== null ? row.brierScore.toFixed(3) : "—"}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {isAuthenticated && onPostDebrief ? (
              <form onSubmit={handleDebriefSubmit} className="space-y-2.5">
                <Textarea
                  value={debriefDraft}
                  onChange={(e) => setDebriefDraft(e.target.value)}
                  maxLength={600}
                  placeholder={dict.debriefPlaceholder}
                />
                {debriefError ? (
                  <p className="text-xs text-[var(--semantic-loss)]">{debriefError}</p>
                ) : null}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    {debriefDraft.length}/600
                  </span>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={postingDebrief || debriefDraft.trim().length === 0}
                    className="gap-1.5"
                  >
                    <PaperPlaneTilt size={14} weight="fill" aria-hidden="true" />
                    <span>{postingDebrief ? dict.debriefPosting : dict.debriefPostCta}</span>
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <p className="text-xs text-[var(--ink-secondary)]">{dict.debriefGuestPrompt}</p>
                {onClaimGuest && mode !== "embed" && guestClaimToken ? (
                  <Button type="button" size="sm" variant="secondary" onClick={onClaimGuest}>
                    {dict.debriefSignInCta}
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="secondary">
                    <a href={signInHref} {...externalLinkProps}>
                      {dict.debriefSignInCta}
                    </a>
                  </Button>
                )}
              </div>
            )}

            {debriefLoading ? (
              <p className="text-xs text-[var(--ink-muted)]">...</p>
            ) : debriefComments.length === 0 ? (
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--ink-muted)]">
                {dict.debriefEmpty}
              </p>
            ) : (
              <div className="space-y-2.5">
                {debriefComments.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-primary)]">
                          @{item.handle}
                        </span>
                        <Badge
                          tone={
                            item.simulatedR > 0
                              ? "profit"
                              : item.simulatedR < 0
                                ? "loss"
                                : "neutral"
                          }
                          className="font-mono-num"
                        >
                          {formatSignedR(item.simulatedR)}
                        </Badge>
                        <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {item.compositeScore}/100
                        </span>
                      </div>
                      <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                        {formatShortTimestamp(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {item.body}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <Modal open={ogModalOpen} onClose={() => setOgModalOpen(false)} title={dict.ogModalTitle}>
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{dict.ogModalHint}</p>
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <img
              src={ogCardUrl}
              alt={dict.ogModalTitle}
              className="block h-auto w-full object-contain"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button asChild variant="primary" size="sm" className="gap-1.5">
              <a href={ogCardUrl} download={`phark-quest-${quest.slug}.png`}>
                <DownloadSimple size={14} weight="bold" aria-hidden="true" />
                <span>{dict.actionDownloadOg}</span>
              </a>
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={embedModalOpen}
        onClose={() => setEmbedModalOpen(false)}
        title={dict.embedModalTitle}
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{dict.embedModalHint}</p>
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
            {(["dark", "light"] as const).map((tMode) => (
              <button
                key={tMode}
                type="button"
                onClick={() => setEmbedTheme(tMode)}
                className={cn(
                  "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors",
                  embedTheme === tMode
                    ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                )}
              >
                {tMode === "dark" ? dict.embedThemeDark : dict.embedThemeLight}
              </button>
            ))}
          </div>
          <pre className="font-mono-num overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-[11px] leading-relaxed text-[var(--ink-primary)]">
            <code>{embedSnippet}</code>
          </pre>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleCopyEmbed}
              className="gap-1.5"
            >
              {embedCopied ? (
                <Check size={14} weight="bold" aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{embedCopied ? dict.actionEmbedCopied : dict.actionCopyEmbed}</span>
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={playbookModalOpen}
        onClose={() => setPlaybookModalOpen(false)}
        title={dict.playbookModalTitle}
      >
        {playbooks.length === 0 ? (
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{dict.playbookEmptyHint}</p>
        ) : (
          <form onSubmit={handleSavePlaybookSubmit} className="space-y-4">
            <Field label={dict.playbookSelectLabel} htmlFor="quest-playbook-select" required>
              <Select
                id="quest-playbook-select"
                value={selectedPlaybookId || playbooks[0]?.id || ""}
                onChange={setSelectedPlaybookId}
                options={playbooks.map((p) => ({ value: p.id, label: p.title }))}
              />
            </Field>

            <Field
              label={dict.playbookLessonLabel}
              htmlFor="quest-playbook-lesson"
              meta={`${lessonNote.length}/1000`}
              required
            >
              <Textarea
                id="quest-playbook-lesson"
                maxLength={1000}
                value={lessonNote}
                onChange={(e) => setLessonNote(e.target.value)}
                placeholder={dict.playbookLessonPlaceholder}
              />
            </Field>

            {playbookError ? (
              <p className="text-xs text-[var(--semantic-loss)]">{playbookError}</p>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={savingPlaybook || lessonNote.trim().length === 0}
              >
                {dict.playbookSaveCta}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
