import { useState, type FormEvent } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { formatAssetClassLabel } from "@phark/shared"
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

export function AdminReviewsPage() {
  const { t, locale } = useApp()
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<"submitted" | "reviewed">("submitted")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [score, setScore] = useState(4)
  const [feedback, setFeedback] = useState("")
  const [notifyMember, setNotifyMember] = useState(true)

  const queueQuery = useQuery({
    queryKey: ["admin", "reviews", status],
    queryFn: () => api.admin.listReviews(status),
    placeholderData: keepPreviousData
  })

  const items = queueQuery.data?.items ?? []
  const activeItem = items.find((i) => i.id === selectedId) ?? items[0] ?? null

  const publishMutation = useMutation({
    mutationFn: () =>
      api.admin.publishReview(activeItem!.id, {
        feedbackMarkdown: feedback.trim(),
        disciplineScore: score,
        notifyMember
      }),
    onSuccess: () => {
      setFeedback("")
      queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] })
      notify(
        locale === "id"
          ? "Ulasan mentor dipublikasikan & notifikasi dikirim."
          : "Mentor review published and notification queued.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const handlePublish = (e: FormEvent) => {
    e.preventDefault()
    if (!activeItem || feedback.trim().length < 4) return
    publishMutation.mutate()
  }

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="MENTOR DESK · REVIEW QUEUE"
        title={t.admin.reviewsTitle}
        description={
          locale === "id"
            ? "Evaluasi struktur HTF/MTF/LTF, skor disiplin, dan kirim ulasan langsung ke DM member."
            : "Evaluate HTF/MTF/LTF structure, discipline score, and send feedback directly to member DM."
        }
        actions={
          <SegmentedTabs
            layoutId="reviews-status-tab"
            value={status}
            onChange={(next) => {
              setStatus(next)
              setSelectedId(null)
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
          title={locale === "id" ? "Antrean review kosong" : "Review queue is clear"}
          description={
            locale === "id"
              ? "Jurnal member yang diajukan beserta lampiran chart HTF/MTF/LTF akan tampil di sini untuk dievaluasi mentor."
              : "Submitted member trades with HTF/MTF/LTF charts will appear here for mentor evaluation."
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-4">
            {items.map((item) => {
              const selected = activeItem?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    "relative block w-full p-4 text-left transition-colors duration-150",
                    selected ? "bg-[var(--bg-subtle)]" : "hover:bg-[var(--bg-subtle)]/50"
                  )}
                >
                  {selected ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-[var(--ink-primary)]"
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
                    {item.traderName} · {item.charts.length} TF charts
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
                  {activeItem.netPnl !== null
                    ? `${activeItem.netPnl > 0 ? "+" : ""}$${activeItem.netPnl.toFixed(2)}`
                    : "-"}
                </div>
              </div>

              <MtfChartViewer charts={activeItem.charts} defaultLayout="grid2" />

              {(() => {
                const m = activeItem.metadata ?? {}
                const thesis = [
                  { label: t.journal.biasLabel, value: m.bias },
                  { label: t.journal.narrativeLabel, value: m.narrative },
                  { label: t.journal.confluenceLabel, value: m.confluence },
                  { label: t.journal.executionPsychologyLabel, value: m.executionPsychology },
                  { label: t.journal.postExecutionNotesLabel, value: m.postExecutionNotes ?? activeItem.notes ?? undefined }
                ].filter((item) => Boolean(item.value))
                if (thesis.length === 0) return null
                return (
                  <div className="grid gap-3 md:grid-cols-2">
                    {thesis.map((entry) => (
                      <div
                        key={entry.label}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                      >
                        <p className="mb-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase">
                          {entry.label}
                        </p>
                        <MarkdownView content={entry.value!} />
                      </div>
                    ))}
                  </div>
                )
              })()}

              {activeItem.reviews.length > 0 ? (
                <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                  <p className="text-xs font-semibold text-[var(--ink-muted)] uppercase">
                    Previous Feedback
                  </p>
                  {activeItem.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <Badge tone="phi" className="font-mono-num">
                          Score {rev.disciplineScore}/5
                        </Badge>
                        <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {new Date(rev.createdAt).toLocaleString()}
                        </span>
                      </div>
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
                            "h-10 w-10 rounded-lg border font-mono-num text-sm font-semibold transition-colors",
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

                <Field label="Mentor Feedback (Markdown supported)" htmlFor="mentor-feedback">
                  <Textarea
                    id="mentor-feedback"
                    required
                    minLength={4}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Evaluate HTF alignment, risk sizing, and execution timing..."
                  />
                </Field>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                  <div className="max-w-sm flex-1">
                    <Switch
                      checked={notifyMember}
                      onChange={setNotifyMember}
                      label={t.admin.notifyMemberDm}
                    />
                  </div>

                  <ShimmerButton type="submit" disabled={publishMutation.isPending}>
                    {publishMutation.isPending ? t.common.loading : t.admin.publishFeedback}
                  </ShimmerButton>
                </div>
              </form>
            </MagicCard>
          ) : null}
        </div>
      )}
    </BlurFade>
  )
}
