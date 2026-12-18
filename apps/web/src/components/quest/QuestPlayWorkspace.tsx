import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  getDictionary,
  validateSniperTicket,
  type Locale,
  type QuestDifficulty,
  type QuestSourceSurface,
  type ThemeMode
} from "@phark/shared"
import { Clock, LockSimple, Sparkle, UsersThree } from "@phosphor-icons/react"
import { Badge, ErrorState, SkeletonRows } from "@/components/ui/Primitives"
import { ApiError } from "@/lib/api/http"
import type {
  QuestApiMode,
  QuestSubmitResponse,
  QuestsApiClient
} from "@/lib/api/quests"
import { cn } from "@/lib/utils"
import { BlindMtfChart, type InteractiveLevelTarget } from "./BlindMtfChart"
import {
  createInitialTfDwellState,
  finalizeTfDwell,
  recordTfDwell,
  type QuestTfKey,
  type TfDwellState
} from "./questFlowState"
import {
  QuestScorecardHub,
  type PlaybookOptionItem
} from "./QuestScorecardHub"
import { ReplayRevealControls } from "./ReplayRevealControls"
import {
  SniperTicketPanel,
  buildDefaultTicketLevels,
  type SniperTicketDraft
} from "./SniperTicketPanel"
import { TurnstileChallenge } from "./TurnstileChallenge"

export interface QuestPlayWorkspaceProps {
  slug: string
  apiClient: QuestsApiClient
  mode: QuestApiMode
  sourceSurface: QuestSourceSurface
  theme: ThemeMode
  locale: Locale
  isAuthenticated: boolean
  compact?: boolean
  embedHost?: string | null
  utmSource?: string | null
  questStreak?: number | null
  playbooks?: readonly PlaybookOptionItem[]
  onClaimGuest?: (guestClaimToken: string | null) => void
  onSubmitted?: (res: QuestSubmitResponse) => void
  onNotify?: (message: string, tone?: "success" | "error" | "info") => void
  headerExtra?: ReactNode
  memberOnlyFallback?: ReactNode
  className?: string
}

function difficultyBadge(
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

function formatQuestBadge(questNumber: number | null, kind: "daily" | "campaign", locale: Locale): string {
  if (typeof questNumber === "number" && Number.isFinite(questNumber) && questNumber > 0) {
    return `Quest #${String(Math.trunc(questNumber)).padStart(3, "0")}`
  }
  if (kind === "campaign") {
    return locale === "id" ? "Kampanye" : "Campaign"
  }
  return "Daily Quest"
}

export function QuestPlayWorkspace({
  slug,
  apiClient,
  mode,
  sourceSurface,
  theme,
  locale,
  isAuthenticated,
  compact = false,
  embedHost = null,
  utmSource = null,
  questStreak = null,
  playbooks = [],
  onClaimGuest,
  onSubmitted,
  onNotify,
  headerExtra,
  memberOnlyFallback,
  className
}: QuestPlayWorkspaceProps) {
  const queryClient = useQueryClient()
  const dict = getDictionary(locale)
  const isId = locale === "id"

  const [tfState, setTfState] = useState<TfDwellState>(() =>
    createInitialTfDwellState("htf", Date.now())
  )
  const [draft, setDraft] = useState<SniperTicketDraft | null>(null)
  const [localSubmit, setLocalSubmit] = useState<QuestSubmitResponse | null>(null)
  const [justSubmitted, setJustSubmitted] = useState(false)
  const [replayIndex, setReplayIndex] = useState(0)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)

  const turnstileSiteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "").trim()
  const requiresTurnstile = Boolean(turnstileSiteKey) && !isAuthenticated && mode !== "tma"

  const viewedSlugRef = useRef<string | null>(null)
  const startedSlugRef = useRef<string | null>(null)
  const initializedScenarioIdRef = useRef<string | null>(null)
  const revealedAttemptIdRef = useRef<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ["quest-detail", mode, slug, isAuthenticated],
    queryFn: () => apiClient.getBySlug(slug, { embed: mode === "embed" }),
    enabled: Boolean(slug),
    retry: false,
    staleTime: 20_000
  })

  useEffect(() => {
    setLocalSubmit(null)
    setJustSubmitted(false)
    setReplayIndex(0)
    setSubmitError(null)
    setTurnstileToken(null)
    setDraft(null)
    initializedScenarioIdRef.current = null
    revealedAttemptIdRef.current = null
    setTfState(createInitialTfDwellState("htf", Date.now()))
  }, [slug])

  useEffect(() => {
    if (!requiresTurnstile) {
      setTurnstileToken(null)
    }
  }, [requiresTurnstile])

  useEffect(() => {
    if (!slug || viewedSlugRef.current === slug) return
    viewedSlugRef.current = slug
    apiClient
      .recordFunnel(slug, {
        eventType: "view",
        sourceSurface,
        embedHost,
        utmSource
      })
      .catch(() => undefined)
  }, [slug, apiClient, sourceSurface, embedHost, utmSource])

  const detail = detailQuery.data ?? null
  const activeAttempt = localSubmit?.attempt ?? detail?.attempt ?? null
  const activeReveal = localSubmit?.reveal ?? detail?.reveal ?? null
  const activeAttemptViewToken = localSubmit?.attemptViewToken ?? null
  const hasAttempt = Boolean(activeAttempt && activeReveal)

  useEffect(() => {
    if (!detail) return
    if (initializedScenarioIdRef.current === detail.quest.id) return
    initializedScenarioIdRef.current = detail.quest.id
    const defaults = buildDefaultTicketLevels("long", detail.quest.blindPayload)
    setDraft({
      action: "long",
      orderType: "market",
      ...defaults,
      confidencePct: 65,
      playbookTag: "",
      invalidationNote: ""
    })
  }, [detail])

  useEffect(() => {
    if (!detail?.hasAttempted || !detail.attempt || !detail.reveal || localSubmit) return
    if (revealedAttemptIdRef.current === detail.attempt.id) return
    revealedAttemptIdRef.current = detail.attempt.id
    setTfState((prev) => ({ ...prev, activeTf: "ltf" }))
    setReplayIndex(detail.reveal.futureLtfBars.length)
    setJustSubmitted(false)
  }, [detail, localSubmit])

  useEffect(() => {
    if (hasAttempt || !detail) return
    if (tfState.viewed.includes(tfState.activeTf)) return
    const timer = window.setInterval(() => {
      setTfState((prev) => recordTfDwell(prev, prev.activeTf, Date.now()))
    }, 500)
    return () => window.clearInterval(timer)
  }, [hasAttempt, detail, tfState.activeTf, tfState.viewed])

  const markStarted = useCallback(() => {
    if (!slug || startedSlugRef.current === slug || hasAttempt) return
    startedSlugRef.current = slug
    apiClient
      .recordFunnel(slug, {
        eventType: "start",
        sourceSurface,
        embedHost,
        utmSource
      })
      .catch(() => undefined)
  }, [slug, hasAttempt, apiClient, sourceSurface, embedHost, utmSource])

  const handleSelectTf = useCallback(
    (nextTf: QuestTfKey) => {
      markStarted()
      setTfState((prev) => recordTfDwell(prev, nextTf, Date.now()))
    },
    [markStarted]
  )

  const handleDraftChange = useCallback(
    (next: SniperTicketDraft) => {
      markStarted()
      setSubmitError(null)
      setDraft(next)
    },
    [markStarted]
  )

  const handlePriceChange = useCallback(
    (target: InteractiveLevelTarget, price: number) => {
      markStarted()
      setSubmitError(null)
      setDraft((prev) => {
        if (!prev) return prev
        if (target === "entry") {
          return { ...prev, entryPriceRebased: price }
        }
        if (target === "sl") {
          return { ...prev, slPriceRebased: price }
        }
        return { ...prev, tpPriceRebased: price }
      })
    },
    [markStarted]
  )

  const statsQuery = useQuery({
    queryKey: ["quest-stats", mode, slug, activeAttempt?.id ?? null, activeAttemptViewToken],
    queryFn: () =>
      apiClient.getStats(
        slug,
        activeAttemptViewToken
          ? { attemptToken: activeAttemptViewToken }
          : activeAttempt
            ? { attemptId: activeAttempt.id }
            : undefined
      ),
    enabled: Boolean(slug && hasAttempt),
    staleTime: 15_000
  })

  const debriefQuery = useQuery({
    queryKey: ["quest-debrief", mode, slug, activeAttempt?.id ?? null, activeAttemptViewToken],
    queryFn: () =>
      apiClient.listDebrief(
        slug,
        activeAttemptViewToken
          ? { attemptToken: activeAttemptViewToken }
          : activeAttempt
            ? { attemptId: activeAttempt.id }
            : undefined
      ),
    enabled: Boolean(slug && hasAttempt),
    staleTime: 15_000
  })

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!detail || !draft) {
        throw new Error(isId ? "Data quest belum siap." : "Quest data is not ready.")
      }
      const cutoffClose =
        detail.quest.blindPayload.ltfBars[detail.quest.blindPayload.ltfBars.length - 1]?.c ?? 100
      const viewed = finalizeTfDwell(tfState, Date.now())
      const isDirectional = draft.action === "long" || draft.action === "short"
      return apiClient.submit(slug, {
        action: draft.action,
        orderType: isDirectional ? draft.orderType : null,
        entryPriceRebased: isDirectional
          ? draft.orderType === "limit"
            ? draft.entryPriceRebased
            : cutoffClose
          : null,
        slPriceRebased: isDirectional ? draft.slPriceRebased : null,
        tpPriceRebased: isDirectional ? draft.tpPriceRebased : null,
        confidencePct: draft.confidencePct,
        playbookTag: draft.playbookTag.trim() || null,
        invalidationNote: draft.invalidationNote.trim() || null,
        timeframesViewed: viewed,
        sourceSurface,
        embedHost,
        utmSource,
        turnstileToken: requiresTurnstile ? turnstileToken : null
      })
    },
    onSuccess: (res) => {
      setSubmitError(null)
      setTurnstileToken(null)
      revealedAttemptIdRef.current = res.attempt.id
      setLocalSubmit(res)
      setJustSubmitted(true)
      setReplayIndex(0)
      setTfState((prev) => ({ ...prev, activeTf: "ltf" }))
      if (isAuthenticated || mode === "tma") {
        queryClient.invalidateQueries({ queryKey: ["quest-detail", mode, slug] })
      }
      queryClient.invalidateQueries({ queryKey: ["quest-stats", mode, slug] })
      queryClient.invalidateQueries({ queryKey: ["quest-debrief", mode, slug] })
      onSubmitted?.(res)
    },
    onError: (err) => {
      if (requiresTurnstile) {
        setTurnstileToken(null)
        setTurnstileResetKey((prev) => prev + 1)
      }
      const msg = err instanceof ApiError ? err.message : dict.common.errorGeneric
      setSubmitError(msg)
      onNotify?.(msg, "error")
    }
  })

  const plannedRr = useMemo(() => {
    if (!detail || !draft || draft.action === "no_trade") return null
    const cutoffClose =
      detail.quest.blindPayload.ltfBars[detail.quest.blindPayload.ltfBars.length - 1]?.c ?? 100
    const res = validateSniperTicket(
      {
        action: draft.action,
        orderType: draft.orderType,
        entryPriceRebased:
          draft.orderType === "limit" ? draft.entryPriceRebased : cutoffClose,
        slPriceRebased: draft.slPriceRebased,
        tpPriceRebased: draft.tpPriceRebased,
        confidencePct: draft.confidencePct,
        playbookTag: draft.playbookTag.trim() || null,
        invalidationNote: draft.invalidationNote.trim() || null,
        timeframesViewed: tfState.viewed
      },
      detail.quest.blindPayload
    )
    return res.ok ? res.plannedRr : null
  }, [detail, draft, tfState.viewed])

  const handlePostDebrief = useCallback(
    async (body: string) => {
      await apiClient.postDebrief(slug, body)
      await debriefQuery.refetch()
      onNotify?.(isId ? "Catatan debrief dikirim." : "Debrief comment posted.", "success")
    },
    [apiClient, slug, debriefQuery, onNotify, isId]
  )

  const handleSaveToPlaybook = useCallback(
    async (payload: { playbookId: string; lessonNote: string }) => {
      if (!activeAttempt) return
      await apiClient.saveToPlaybook(activeAttempt.id, payload)
      queryClient.invalidateQueries({ queryKey: ["playbooks"] })
    },
    [apiClient, activeAttempt, queryClient]
  )

  if (detailQuery.isLoading) {
    return (
      <div className={cn("space-y-4", className)}>
        <SkeletonRows rows={compact ? 4 : 6} label={dict.common.loading} />
      </div>
    )
  }

  if (detailQuery.isError || !detail) {
    const err = detailQuery.error
    const isAuthRequired = err instanceof ApiError && err.status === 401
    const isEmbedForbidden = err instanceof ApiError && err.status === 403
    const isNotFound = err instanceof ApiError && err.status === 404

    if (isAuthRequired && memberOnlyFallback) {
      return <div className={className}>{memberOnlyFallback}</div>
    }

    if (isAuthRequired || isEmbedForbidden || isNotFound) {
      return (
        <div
          className={cn(
            "flex flex-col items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center",
            className
          )}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
            <LockSimple size={20} aria-hidden="true" />
          </div>
          <h2 className="phark-heading-sans mt-4 text-lg font-semibold text-[var(--ink-primary)]">
            {isAuthRequired
              ? isId
                ? "Khusus Member ΦARK"
                : "ΦARK Members Only"
              : isEmbedForbidden
                ? isId
                  ? "Embed Dinonaktifkan"
                  : "Embed Disabled"
                : isId
                  ? "Quest Tidak Ditemukan"
                  : "Quest Not Found"}
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
            {err instanceof ApiError
              ? err.message
              : isId
                ? "Skenario chart quest ini tidak tersedia."
                : "This chart quest scenario is unavailable."}
          </p>
        </div>
      )
    }

    return (
      <div className={className}>
        <ErrorState
          message={err instanceof ApiError ? err.message : dict.common.errorGeneric}
          onRetry={() => detailQuery.refetch()}
          retryLabel={dict.common.retry}
        />
      </div>
    )
  }

  const quest = detail.quest
  const diffMeta = difficultyBadge(quest.difficulty, locale)
  const activeCohort = statsQuery.data?.cohortStats ?? localSubmit?.cohortStats ?? detail.cohortStats
  const activePercentile =
    statsQuery.data?.callerPercentile ?? localSubmit?.percentile ?? detail.percentile
  const activeRank = statsQuery.data?.callerRank ?? null
  const isCuratorSpoiled = localSubmit?.isCuratorSpoiled ?? false
  const guestClaimToken = localSubmit?.guestClaimToken ?? null
  const participantCount = Math.max(detail.participantCount, activeCohort?.participantCount ?? 0)
  const effectiveIsAuthenticated =
    isAuthenticated || (mode === "tma" && Boolean(activeAttempt?.userId))

  const chartAction = hasAttempt && activeAttempt ? activeAttempt.action : (draft?.action ?? "long")
  const chartOrderType =
    hasAttempt && activeAttempt
      ? (activeAttempt.orderType ?? "market")
      : (draft?.orderType ?? "market")
  const chartEntry =
    hasAttempt && activeAttempt ? activeAttempt.entryPriceRebased : (draft?.entryPriceRebased ?? null)
  const chartSl =
    hasAttempt && activeAttempt ? activeAttempt.slPriceRebased : (draft?.slPriceRebased ?? null)
  const chartTp =
    hasAttempt && activeAttempt ? activeAttempt.tpPriceRebased : (draft?.tpPriceRebased ?? null)
  const chartPlannedRr =
    hasAttempt && activeAttempt ? activeAttempt.plannedRr : plannedRr

  return (
    <div className={cn("space-y-4 sm:space-y-5", className)}>
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="phi" className="font-mono-num">
                <Sparkle size={11} weight="fill" aria-hidden="true" />
                <span>{formatQuestBadge(quest.questNumber, quest.kind, locale)}</span>
              </Badge>
              <Badge tone={diffMeta.tone}>{diffMeta.label}</Badge>
              {quest.activeDateKey ? (
                <Badge tone="neutral" className="font-mono-num">
                  {quest.activeDateKey}
                </Badge>
              ) : null}
              {quest.status === "archived" ? (
                <Badge tone="neutral">{dict.quest.archiveBadge}</Badge>
              ) : null}
            </div>
            <h1
              className={cn(
                "phark-heading-sans font-semibold text-[var(--ink-primary)]",
                compact ? "text-base sm:text-lg" : "text-xl sm:text-2xl"
              )}
            >
              {quest.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <Clock size={13} aria-hidden="true" />
                <span>{quest.blindPayload.sessionLabel}</span>
              </span>
              <span className="font-mono-num">
                {quest.blindPayload.htfTf} / {quest.blindPayload.mtfTf} / {quest.blindPayload.ltfTf}
              </span>
              <span className="font-mono-num inline-flex items-center gap-1">
                <UsersThree size={13} aria-hidden="true" />
                <span>
                  {participantCount} {dict.quest.participantsLabel}
                </span>
              </span>
            </div>
          </div>
          {headerExtra ? <div className="shrink-0">{headerExtra}</div> : null}
        </div>
      </section>

      {!hasAttempt && draft ? (
        <div className={cn("grid gap-4 sm:gap-5", compact ? "grid-cols-1" : "lg:grid-cols-12")}>
          <div className={cn(compact ? "w-full" : "lg:col-span-7 xl:col-span-8")}>
            <BlindMtfChart
              blind={quest.blindPayload}
              theme={theme}
              locale={locale}
              activeTf={tfState.activeTf}
              viewedTfs={tfState.viewed}
              onSelectTf={handleSelectTf}
              action={chartAction}
              orderType={chartOrderType}
              entryPrice={chartEntry}
              slPrice={chartSl}
              tpPrice={chartTp}
              plannedRr={chartPlannedRr}
              interactiveLevels
              onPriceChange={handlePriceChange}
              compact={compact}
            />
          </div>
          <div className={cn(compact ? "w-full" : "lg:col-span-5 xl:col-span-4")}>
            <SniperTicketPanel
              blind={quest.blindPayload}
              draft={draft}
              onChange={handleDraftChange}
              timeframesViewed={tfState.viewed}
              customPlaybookTitles={playbooks.map((p) => p.title)}
              submitting={submitMutation.isPending}
              submitDisabled={requiresTurnstile && !turnstileToken}
              errorMessage={submitError}
              locale={locale}
              footerSlot={
                requiresTurnstile ? (
                  <TurnstileChallenge
                    siteKey={turnstileSiteKey}
                    theme={theme}
                    locale={locale}
                    resetKey={turnstileResetKey}
                    onToken={setTurnstileToken}
                  />
                ) : undefined
              }
              onSubmit={() => submitMutation.mutate()}
            />
          </div>
        </div>
      ) : activeAttempt && activeReveal ? (
        <div className="space-y-4 sm:space-y-5">
          <BlindMtfChart
            blind={quest.blindPayload}
            theme={theme}
            locale={locale}
            activeTf={tfState.activeTf}
            viewedTfs={activeAttempt.timeframesViewed as QuestTfKey[]}
            onSelectTf={(nextTf) => setTfState((prev) => ({ ...prev, activeTf: nextTf }))}
            action={chartAction}
            orderType={chartOrderType}
            entryPrice={chartEntry}
            slPrice={chartSl}
            tpPrice={chartTp}
            plannedRr={chartPlannedRr}
            interactiveLevels={false}
            replayBars={activeReveal.futureLtfBars}
            replayIndex={replayIndex}
            fillBarTs={activeReveal.fillBarTs}
            exitBarTs={activeReveal.exitBarTs}
            fillPriceRebased={activeReveal.fillPriceRebased}
            exitPriceRebased={activeReveal.exitPriceRebased}
            maeR={activeAttempt.maeR}
            outcome={activeAttempt.outcome}
            compact={compact}
          />

          <ReplayRevealControls
            key={activeAttempt.id}
            futureLtfBars={activeReveal.futureLtfBars}
            replayIndex={replayIndex}
            onReplayIndexChange={setReplayIndex}
            action={activeAttempt.action}
            fillPriceRebased={activeReveal.fillPriceRebased}
            slPriceRebased={activeAttempt.slPriceRebased}
            finalMaeR={activeAttempt.maeR}
            autoStart={justSubmitted}
            locale={locale}
          />

          <QuestScorecardHub
            key={activeAttempt.id}
            quest={quest}
            attempt={activeAttempt}
            unmask={activeReveal.unmask}
            cohortStats={activeCohort}
            leaderboard={statsQuery.data?.leaderboard ?? []}
            callerRank={activeRank}
            callerPercentile={activePercentile}
            debriefComments={debriefQuery.data?.comments ?? []}
            debriefLoading={debriefQuery.isLoading}
            isAuthenticated={effectiveIsAuthenticated}
            isCuratorSpoiled={isCuratorSpoiled}
            questStreak={questStreak}
            guestClaimToken={guestClaimToken}
            mode={mode}
            locale={locale}
            playbooks={playbooks}
            onPostDebrief={effectiveIsAuthenticated ? handlePostDebrief : undefined}
            onSaveToPlaybook={effectiveIsAuthenticated ? handleSaveToPlaybook : undefined}
            onClaimGuest={
              onClaimGuest && !effectiveIsAuthenticated
                ? () => onClaimGuest(guestClaimToken)
                : undefined
            }
            onNotify={onNotify}
          />
        </div>
      ) : null}
    </div>
  )
}
