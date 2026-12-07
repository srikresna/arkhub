import { useCallback, useMemo, useState, type FormEvent } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { WarningCircle } from "@phosphor-icons/react"
import { MENTOR_MISTAKE_TAGS, formatAssetClassLabel } from "@phark/shared"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import {
  AnimatedCircularProgressBar,
  BlurFade,
  MagicCard,
  MagicPageHeader,
  ShimmerButton
} from "../components/magic/MagicPrimitives"
import { MtfChartViewer } from "../components/MtfChartViewer"
import { MarkdownView } from "../components/MarkdownView"
import {
  PlanBeforeAfterGallery,
  PlanChartLightbox,
  type PlanLightboxState
} from "../components/PlanBeforeAfterGallery"
import {
  Badge,
  EmptyState,
  ErrorState,
  Field,
  SegmentedTabs,
  SkeletonRows,
  Switch,
  Textarea
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"

const MISTAKE_LABEL_MAP = new Map<string, { labelId: string; labelEn: string }>(
  MENTOR_MISTAKE_TAGS.map((item) => [item.id, { labelId: item.labelId, labelEn: item.labelEn }])
)

const QUICK_TEMPLATES = [
  {
    id: "disciplined",
    labelId: "Eksekusi Disiplin",
    labelEn: "Disciplined Execution",
    textId:
      "Struktur HTF selaras dengan Daily Plan dan konfirmasi LTF sudah rapi. Pertahankan kesabaran menunggu POI dan manajemen risiko seperti ini.",
    textEn:
      "HTF structure aligns cleanly with the Daily Plan and LTF confirmation is patient. Keep this risk discipline consistent."
  },
  {
    id: "wait_ltf",
    labelId: "Tunggu Konfirmasi LTF",
    labelEn: "Wait for LTF Confirmation",
    textId:
      "Area HTF sudah tepat, tetapi entry terlalu dini sebelum struktur LTF (CISD/MSS) terkonfirmasi. Tunggu penutupan candle valid pada sesi berikutnya.",
    textEn:
      "HTF area is valid, but entry triggered before LTF confirmation (CISD/MSS). Wait for a clean structural close next session."
  },
  {
    id: "off_plan",
    labelId: "Hindari Off-Plan / FOMO",
    labelEn: "Avoid Off-Plan / FOMO",
    textId:
      "Eksekusi ini tidak selaras dengan skenario Daily Plan hari ini. Jika setup utama tidak muncul di POI, lebih baik memilih No Trade daripada mengejar harga.",
    textEn:
      "This trade deviated from today's Daily Plan. When price does not reach your mapped POI, choosing No Trade protects both capital and consistency."
  }
]

function formatSignedUsd(value: number): string {
  const abs = Math.abs(value).toFixed(2)
  if (value < 0) return `-$${abs}`
  return `${value > 0 ? "+" : ""}$${abs}`
}

function formatPriceMetric(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-"
  return value.toLocaleString(undefined, { maximumFractionDigits: 5 })
}

export function AdminReviewsPage() {
  const { t, locale } = useApp()
  const isId = locale === "id"
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<"submitted" | "reviewed">("submitted")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [score, setScore] = useState(4)
  const [mistakeTags, setMistakeTags] = useState<string[]>([])
  const [feedback, setFeedback] = useState("")
  const [notifyMember, setNotifyMember] = useState(true)
  const [lightboxState, setLightboxState] = useState<PlanLightboxState | null>(null)

  const queueQuery = useQuery({
    queryKey: ["admin", "reviews", status],
    queryFn: () => api.admin.listReviews(status),
    placeholderData: keepPreviousData,
    staleTime: 30_000
  })

  const items = queueQuery.data?.items ?? []
  const activeItem = items.find((i) => i.id === selectedId) ?? items[0] ?? null

  const activeThesis = useMemo(() => {
    if (!activeItem) return []
    const m = activeItem.metadata ?? {}
    const entries: { label: string; value: string | undefined }[] = [
      { label: t.journal.biasLabel, value: m.bias },
      { label: t.journal.narrativeLabel, value: m.narrative },
      { label: t.journal.confluenceLabel, value: m.confluence },
      { label: t.journal.executionPsychologyLabel, value: m.executionPsychology },
      {
        label: t.journal.postExecutionNotesLabel,
        value: m.postExecutionNotes ?? activeItem.notes ?? undefined
      }
    ]
    return entries.filter((item): item is { label: string; value: string } => Boolean(item.value))
  }, [activeItem, t.journal])

  const handleCloseLightbox = useCallback(() => setLightboxState(null), [])

  const publishMutation = useMutation({
    mutationFn: (vars: {
      tradeId: string
      feedbackMarkdown: string
      disciplineScore: number
      mistakeTags: string[]
      notifyMember: boolean
    }) =>
      api.admin.publishReview(vars.tradeId, {
        feedbackMarkdown: vars.feedbackMarkdown,
        disciplineScore: vars.disciplineScore,
        mistakeTags: vars.mistakeTags,
        notifyMember: vars.notifyMember
      }),
    onSuccess: () => {
      setFeedback("")
      setMistakeTags([])
      setScore(4)
      queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] })
      notify(
        isId
          ? "Ulasan mentor dipublikasikan & notifikasi dikirim."
          : "Mentor review published and notification queued.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const toggleMistakeTag = (tagId: string) => {
    setMistakeTags((prev) =>
      prev.includes(tagId) ? prev.filter((item) => item !== tagId) : [...prev, tagId]
    )
  }

  const handlePublish = (e: FormEvent) => {
    e.preventDefault()
    if (!activeItem || feedback.trim().length < 4 || publishMutation.isPending) return
    publishMutation.mutate({
      tradeId: activeItem.id,
      feedbackMarkdown: feedback.trim(),
      disciplineScore: score,
      mistakeTags,
      notifyMember
    })
  }

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="MENTOR DESK · REVIEW QUEUE"
        title={t.admin.reviewsTitle}
        description={
          isId
            ? "Antrean evaluasi eksekusi terhadap Daily Plan dan skor disiplin."
            : "Execution review queue against each trader's Daily Plan and discipline score."
        }
        actions={
          <SegmentedTabs
            value={status}
            onChange={(next) => {
              setStatus(next)
              setSelectedId(null)
              setMistakeTags([])
              setFeedback("")
              setScore(4)
            }}
            options={[
              { value: "submitted", label: t.admin.pendingQueue },
              { value: "reviewed", label: t.admin.reviewedQueue }
            ]}
          />
        }
      />

      {queueQuery.isLoading ? (
        <SkeletonRows rows={4} label={t.common.loading} />
      ) : queueQuery.isError ? (
        <ErrorState
          message={t.common.errorGeneric}
          onRetry={() => queueQuery.refetch()}
          retryLabel={t.common.retry}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={isId ? "Antrean review kosong" : "Review queue is clear"}
          description={
            isId
              ? "Eksekusi yang diajukan untuk evaluasi mentor akan masuk ke antrean ini."
              : "Trades submitted for mentor evaluation appear in this queue."
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-4">
            {items.map((item) => {
              const selected = activeItem?.id === item.id
              const hasPlan = Boolean(item.linkedDailyPlan)
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id)
                    setMistakeTags([])
                    setFeedback("")
                    setScore(4)
                  }}
                  className={cn(
                    "relative block w-full cursor-pointer p-4 text-left transition-colors duration-150",
                    selected ? "bg-[var(--bg-subtle)]" : "hover:bg-[var(--bg-subtle)]/50"
                  )}
                >
                  {selected ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 left-0 w-[2px] bg-[var(--accent-phi)]"
                    />
                  ) : null}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-sm font-semibold text-[var(--ink-primary)]">
                        {item.symbol}
                      </span>
                      <Badge tone={item.direction === "long" ? "profit" : "loss"}>
                        {item.direction.toUpperCase()}
                      </Badge>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                      {item.rMultiple !== null
                        ? `${item.rMultiple > 0 ? "+" : ""}${item.rMultiple.toFixed(2)}R`
                        : "Open"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                    {item.traderName} · {item.charts.length} TF ·{" "}
                    <span className={hasPlan ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)]"}>
                      {hasPlan ? "Daily Plan" : isId ? "Tanpa Plan" : "No Plan"}
                    </span>
                  </p>
                </button>
              )
            })}
          </div>

          {activeItem ? (
            <MagicCard className="space-y-6 p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <h2 className="font-mono-num text-xl font-semibold text-[var(--ink-primary)]">
                    {activeItem.symbol} · {activeItem.direction.toUpperCase()}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    Trader: {activeItem.traderName} ({activeItem.traderEmail})
                  </p>
                </div>
                <div className="font-mono-num text-xs text-[var(--ink-secondary)]">
                  {formatAssetClassLabel(activeItem.assetClass, locale)} ·{" "}
                  {activeItem.rMultiple !== null
                    ? `${activeItem.rMultiple > 0 ? "+" : ""}${activeItem.rMultiple.toFixed(2)}R`
                    : "-"}{" "}
                  ·{" "}
                  {activeItem.netPnl !== null ? formatSignedUsd(activeItem.netPnl) : "-"}
                </div>
              </div>

              <div className="grid gap-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3.5 sm:grid-cols-4">
                <div>
                  <p className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Entry / Exit" : "Entry / Exit"}
                  </p>
                  <p className="mt-0.5 font-mono-num text-xs font-medium text-[var(--ink-primary)]">
                    {formatPriceMetric(activeItem.entryPrice)} → {formatPriceMetric(activeItem.exitPrice)}
                  </p>
                </div>
                <div>
                  <p className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">SL / TP</p>
                  <p className="mt-0.5 font-mono-num text-xs font-medium text-[var(--ink-primary)]">
                    {formatPriceMetric(activeItem.stopLoss)} / {formatPriceMetric(activeItem.takeProfit)}
                  </p>
                </div>
                <div>
                  <p className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Ukuran / Notional" : "Size / Notional"}
                  </p>
                  <p className="mt-0.5 font-mono-num text-xs font-medium text-[var(--ink-primary)]">
                    {[
                      activeItem.positionSize !== null && activeItem.positionSize !== undefined
                        ? `${activeItem.positionSize}${activeItem.sizeUnit ? ` ${activeItem.sizeUnit}` : ""}`
                        : null,
                      activeItem.notionalValue !== null && activeItem.notionalValue !== undefined
                        ? `$${Math.abs(activeItem.notionalValue).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
                        : null
                    ]
                      .filter(Boolean)
                      .join(" · ") || "-"}
                  </p>
                </div>
                <div>
                  <p className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                    {isId ? "Risiko" : "Risk"}
                  </p>
                  <p className="mt-0.5 font-mono-num text-xs font-medium text-[var(--ink-primary)]">
                    {[
                      activeItem.riskPercent !== null && activeItem.riskPercent !== undefined
                        ? `${activeItem.riskPercent.toFixed(2)}%`
                        : null,
                      activeItem.riskAmount !== null && activeItem.riskAmount !== undefined
                        ? `$${Math.abs(activeItem.riskAmount).toFixed(2)}`
                        : null
                    ]
                      .filter(Boolean)
                      .join(" · ") || "-"}
                  </p>
                </div>
              </div>

              {activeItem.metadata?.watchSnapshot ? (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5">
                  <span className="font-mono-num text-[10px] font-semibold tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                    ΦARK WATCH SNAPSHOT
                  </span>
                  {activeItem.metadata.watchSnapshot.alignmentStatus ? (
                    <Badge
                      tone={
                        activeItem.metadata.watchSnapshot.alignmentStatus === "ALIGNED"
                          ? "profit"
                          : activeItem.metadata.watchSnapshot.alignmentStatus === "OFF_SIGNAL"
                            ? "loss"
                            : "phi"
                      }
                      className="font-mono-num"
                    >
                      {activeItem.metadata.watchSnapshot.alignmentStatus}
                    </Badge>
                  ) : null}
                  {typeof activeItem.metadata.watchSnapshot.score20d === "number" ? (
                    <Badge tone="neutral" className="font-mono-num">
                      20D {activeItem.metadata.watchSnapshot.score20d > 0 ? "+" : ""}
                      {activeItem.metadata.watchSnapshot.score20d}
                    </Badge>
                  ) : null}
                  {activeItem.metadata.watchSnapshot.quadrant ? (
                    <Badge tone="neutral">{activeItem.metadata.watchSnapshot.quadrant}</Badge>
                  ) : null}
                  {activeItem.metadata.watchSnapshot.vetoActive ? (
                    <Badge tone="loss" className="font-mono-num">
                      VETO ACTIVE
                    </Badge>
                  ) : null}
                </div>
              ) : null}

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-[10px] font-semibold tracking-[0.16em] text-[var(--accent-phi)] uppercase">
                    DAILY PLAN CONTEXT
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeItem.metadata?.planAdherence ? (
                      <Badge
                        tone={
                          activeItem.metadata.planAdherence === "off_plan" ||
                          activeItem.metadata.planAdherence === "no_plan"
                            ? "loss"
                            : "profit"
                        }
                      >
                        {activeItem.metadata.planAdherence.replace("_", " ").toUpperCase()}
                      </Badge>
                    ) : null}
                    {activeItem.linkedDailyPlan ? (
                      <Badge tone="neutral" className="font-mono-num">
                        {activeItem.linkedDailyPlan.periodKey} · v{activeItem.linkedDailyPlan.version} ·{" "}
                        {activeItem.linkedDailyPlan.bias.toUpperCase()}
                      </Badge>
                    ) : null}
                  </div>
                </div>

                {activeItem.linkedDailyPlan ? (
                  <div className="mt-3 space-y-3">
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--ink-primary)]">
                      {activeItem.linkedDailyPlan.narrative}
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                        <p className="font-mono-num text-[9.5px] text-[var(--ink-muted)] uppercase">
                          Key Levels
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--ink-primary)]">
                          {activeItem.linkedDailyPlan.keyLevels || "-"}
                        </p>
                      </div>
                      <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                        <p className="font-mono-num text-[9.5px] text-[var(--semantic-loss)] uppercase">
                          Invalidation
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--ink-primary)]">
                          {activeItem.linkedDailyPlan.invalidation || "-"}
                        </p>
                      </div>
                      <div className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                        <p className="font-mono-num text-[9.5px] text-[var(--accent-phi)] uppercase">
                          Trigger
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--ink-primary)]">
                          {activeItem.linkedDailyPlan.executionTrigger || "-"}
                        </p>
                      </div>
                    </div>
                    {activeItem.linkedDailyPlan.charts.length > 0 ||
                    activeItem.linkedDailyPlan.afterCharts.length > 0 ? (
                      <PlanBeforeAfterGallery
                        compact
                        symbol={activeItem.linkedDailyPlan.symbol}
                        beforeCharts={activeItem.linkedDailyPlan.charts}
                        afterCharts={activeItem.linkedDailyPlan.afterCharts}
                        isReviewed={activeItem.linkedDailyPlan.reviewOutcome !== "pending"}
                        isId={isId}
                        onOpenLightbox={setLightboxState}
                      />
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    {isId
                      ? "Tidak ada Daily Plan tertaut untuk simbol dan tanggal eksekusi ini."
                      : "No Daily Plan linked for this symbol on the trade date."}
                  </p>
                )}
              </div>

              <MtfChartViewer charts={activeItem.charts} defaultLayout="grid2" />

              {activeThesis.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {activeThesis.map((entry) => (
                    <div
                      key={entry.label}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                    >
                      <p className="mb-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
                        {entry.label}
                      </p>
                      <MarkdownView content={entry.value} />
                    </div>
                  ))}
                </div>
              ) : null}

              {activeItem.reviews.length > 0 ? (
                <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                  <p className="text-xs font-semibold text-[var(--ink-muted)] uppercase">
                    Previous Feedback
                  </p>
                  {activeItem.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="space-y-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge tone="phi" className="font-mono-num">
                          Score {rev.disciplineScore}/5
                        </Badge>
                        <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {new Date(rev.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {rev.mistakeTags && rev.mistakeTags.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {rev.mistakeTags.map((tagId) => {
                            const meta = MISTAKE_LABEL_MAP.get(tagId)
                            return (
                              <span
                                key={tagId}
                                className="inline-flex items-center gap-1 rounded-sm border border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--semantic-loss)]"
                              >
                                <WarningCircle size={11} />
                                {meta ? (isId ? meta.labelId : meta.labelEn) : tagId}
                              </span>
                            )
                          })}
                        </div>
                      ) : null}
                      <MarkdownView content={rev.feedbackMarkdown} />
                    </div>
                  ))}
                </div>
              ) : null}

              <form
                onSubmit={handlePublish}
                className="space-y-4 border-t border-[var(--border-subtle)] pt-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="block text-xs font-medium text-[var(--ink-secondary)]">
                      {t.journal.disciplineScore} (1-5)
                    </span>
                    <div className="mt-2 flex gap-2">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setScore(n)}
                          className={cn(
                            "h-10 w-10 cursor-pointer rounded-sm border font-mono-num text-sm font-semibold transition-colors",
                            score === n
                              ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <AnimatedCircularProgressBar
                    value={score}
                    max={5}
                    size={54}
                    strokeWidth={5}
                    tone="phi"
                    label={`${score}/5`}
                  />
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[var(--ink-secondary)]">
                    {isId ? "Tag Kesalahan (opsional)" : "Mistake Tags (optional)"}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {MENTOR_MISTAKE_TAGS.map((tag) => {
                      const active = mistakeTags.includes(tag.id)
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => toggleMistakeTag(tag.id)}
                          className={cn(
                            "cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                            active
                              ? "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                          )}
                        >
                          {isId ? tag.labelId : tag.labelEn}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">
                      {isId ? "Template Cepat:" : "Quick Templates:"}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() =>
                            setFeedback((prev) =>
                              prev.trim()
                                ? `${prev.trim()}\n\n${isId ? tpl.textId : tpl.textEn}`
                                : isId
                                  ? tpl.textId
                                  : tpl.textEn
                            )
                          }
                          className="cursor-pointer rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
                        >
                          + {isId ? tpl.labelId : tpl.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Field
                    label={isId ? "Ulasan & Feedback Mentor" : "Mentor Feedback"}
                    htmlFor="mentor-fb"
                  >
                    <Textarea
                      id="mentor-fb"
                      required
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder={
                        isId
                          ? "Evaluasi struktur, kualitas entry, dan catatan perbaikan..."
                          : "Structure evaluation, entry quality, and corrective notes..."
                      }
                      className="min-h-[120px]"
                    />
                  </Field>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <Switch
                    checked={notifyMember}
                    onChange={setNotifyMember}
                    label={isId ? "Kirim notifikasi DM ke member" : "Notify member via DM"}
                  />
                  <ShimmerButton
                    type="submit"
                    disabled={publishMutation.isPending || feedback.trim().length < 4}
                  >
                    {publishMutation.isPending
                      ? t.common.loading
                      : isId
                        ? "Publikasikan Ulasan"
                        : "Publish Review"}
                  </ShimmerButton>
                </div>
              </form>
            </MagicCard>
          ) : null}
        </div>
      )}

      <PlanChartLightbox
        state={lightboxState}
        isId={isId}
        onClose={handleCloseLightbox}
      />
    </BlurFade>
  )
}
