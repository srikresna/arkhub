import { useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowSquareOut,
  ArrowUpRight,
  BookOpen,
  CheckCircle,
  Compass,
  GlobeHemisphereWest,
  PaperPlaneTilt,
  PencilSimple,
  ShareNetwork,
  Trash
} from "@phosphor-icons/react"
import { formatAssetClassLabel } from "@phark/shared"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import {
  AnimatedCircularProgressBar,
  BlurFade,
  MagicCard,
  NumberTicker,
  ShimmerButton,
  ShineBorder
} from "../components/magic/MagicPrimitives"
import { MtfChartViewer } from "../components/MtfChartViewer"
import { BeforeAfterSlider } from "../components/journal/BeforeAfterSlider"
import { MarkdownView } from "../components/MarkdownView"
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  ErrorState,
  SkeletonRows
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"
import { getWatchUrl } from "../lib/watchUrl"

export function JournalDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t, locale, me } = useApp()
  const { notify } = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const detailQuery = useQuery({
    queryKey: ["journal", "detail", id],
    queryFn: () => api.journal.get(id!),
    enabled: Boolean(id),
    staleTime: 30_000
  })

  const submitReview = useMutation({
    mutationFn: () => api.journal.submitReview(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journal"] })
      queryClient.invalidateQueries({ queryKey: ["gamification"] })
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
      notify(
        locale === "id"
          ? "Jurnal dikirim ke antrean review mentor."
          : "Trade submitted to mentor review queue.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const deleteTrade = useMutation({
    mutationFn: () => api.journal.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journal"] })
      queryClient.invalidateQueries({ queryKey: ["gamification"] })
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
      queryClient.invalidateQueries({ queryKey: ["playbooks"] })
      queryClient.invalidateQueries({ queryKey: ["reviews-ritual"] })
      notify(locale === "id" ? "Jurnal dihapus." : "Trade deleted.", "info")
      navigate("/app/journal")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const trade = detailQuery.data?.trade
  const thesisBlocks = useMemo(() => {
    if (!trade) return []
    const m = trade.metadata ?? {}
    return [
      { key: "bias", index: "01", label: t.journal.biasLabel, value: m.bias },
      { key: "narrative", index: "02", label: t.journal.narrativeLabel, value: m.narrative },
      { key: "confluence", index: "03", label: t.journal.confluenceLabel, value: m.confluence },
      {
        key: "executionPsychology",
        index: "04",
        label: t.journal.executionPsychologyLabel,
        value: m.executionPsychology
      },
      {
        key: "postExecutionNotes",
        index: "05",
        label: t.journal.postExecutionNotesLabel,
        value: m.postExecutionNotes ?? trade.notes ?? undefined
      }
    ]
  }, [trade, t.journal])

  if (detailQuery.isLoading) {
    return <SkeletonRows rows={5} label={t.common.loading} />
  }

  if (detailQuery.isError || !detailQuery.data || !trade) {
    return (
      <ErrorState
        message={t.common.errorGeneric}
        onRetry={() => detailQuery.refetch()}
        retryLabel={t.common.retry}
      />
    )
  }

  const { charts, reviews, linkedPlan, linkedPlaybook } = detailQuery.data
  const isOwner = me?.user.id === trade.userId
  const meta = trade.metadata ?? {}
  const watchSnapshot = meta.watchSnapshot ?? null
  const watchUrl = getWatchUrl()
  const beforeSliderCharts = (linkedPlan?.charts ?? []).map((c, idx) => ({
    url: c.imageUrl,
    label: c.timeframe || `Plan #${idx + 1}`
  }))
  const afterSliderCharts = charts.map((c, idx) => ({
    url: c.imageUrl,
    label: `${c.phase.toUpperCase()} ${c.timeframe === "custom" ? c.customTimeframe ?? "TF" : c.timeframe}` || `After #${idx + 1}`
  }))

  return (
    <BlurFade className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/app/journal"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>{t.common.back}</span>
          </Link>
          <h1 className="font-mono-num text-2xl font-semibold text-[var(--ink-primary)]">
            {trade.symbol}
          </h1>
          <span
            title={trade.direction.toUpperCase()}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg border",
              trade.direction === "long"
                ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                : "border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
            )}
          >
            {trade.direction === "long" ? (
              <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
            ) : (
              <ArrowDownRight size={16} weight="bold" aria-hidden="true" />
            )}
          </span>
          <Badge tone="neutral" className="font-mono-num">
            {formatAssetClassLabel(trade.assetClass, locale)}
          </Badge>
          {meta.planAdherence ? (
            <Badge
              tone={
                meta.planAdherence === "aligned"
                  ? "profit"
                  : meta.planAdherence === "revised_plan"
                    ? "phi"
                    : meta.planAdherence === "off_plan"
                      ? "loss"
                      : "neutral"
              }
            >
              {meta.planAdherence === "aligned"
                ? locale === "id"
                  ? "Sesuai Plan"
                  : "On Plan"
                : meta.planAdherence === "revised_plan"
                  ? locale === "id"
                    ? "Sesuai Revisi Plan"
                    : "Revised Plan"
                  : meta.planAdherence === "off_plan"
                    ? locale === "id"
                      ? "Di Luar Plan"
                      : "Off Plan"
                    : locale === "id"
                      ? "Tanpa Plan"
                      : "No Plan"}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {meta.share?.enabled && meta.share.slug ? (
            <a
              href={`/j/${meta.share.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)] px-3 text-xs font-medium text-[var(--semantic-profit)] transition-opacity hover:opacity-90"
            >
              <GlobeHemisphereWest size={14} aria-hidden="true" />
              <span>{locale === "id" ? "Link Publik" : "Public Link"}</span>
            </a>
          ) : null}

          <Button asChild variant="secondary" size="sm">
            <Link to={`/app/journal/${trade.id}/share`}>
              <ShareNetwork size={14} aria-hidden="true" />
              <span>{locale === "id" ? "Share & Link" : "Share & Link"}</span>
            </Link>
          </Button>

          {isOwner ? (
            <Button asChild variant="secondary" size="sm">
              <Link to={`/app/journal/${trade.id}/edit`}>
                <PencilSimple size={14} aria-hidden="true" />
                <span>{t.common.edit}</span>
              </Link>
            </Button>
          ) : null}

          {isOwner && trade.reviewStatus === "private" ? (
            <ShimmerButton
              size="sm"
              disabled={submitReview.isPending}
              onClick={() => submitReview.mutate()}
            >
              <PaperPlaneTilt size={15} aria-hidden="true" />
              <span>{t.journal.submitForReview}</span>
            </ShimmerButton>
          ) : trade.reviewStatus === "reviewed" || trade.reviewStatus === "submitted" ? (
            <Badge tone={trade.reviewStatus === "reviewed" ? "profit" : "phi"}>
              {trade.reviewStatus === "reviewed"
                ? t.journal.statusReviewed
                : t.journal.statusSubmitted}
            </Badge>
          ) : null}

          {isOwner ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete trade"
            >
              <Trash size={16} aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <MagicCard className="p-4">
          <p className="text-xs text-[var(--ink-muted)]">
            {locale === "id" ? "Kelas Aset" : "Asset Class"}
          </p>
          <p className="mt-1.5 text-sm font-semibold text-[var(--ink-primary)]">
            {formatAssetClassLabel(trade.assetClass, locale)}
          </p>
        </MagicCard>
        <MagicCard
          gradientTone={
            trade.rMultiple === null ? "ink" : trade.rMultiple >= 0 ? "profit" : "loss"
          }
          className="p-4"
        >
          <p className="text-xs text-[var(--ink-muted)]">R-Multiple (RR)</p>
          <p
            className={cn(
              "font-mono-num mt-1 text-xl font-semibold",
              trade.rMultiple === null
                ? "text-[var(--ink-muted)]"
                : trade.rMultiple >= 0
                  ? "text-[var(--semantic-profit)]"
                  : "text-[var(--semantic-loss)]"
            )}
          >
            {trade.rMultiple !== null ? (
              <NumberTicker
                value={trade.rMultiple}
                prefix={trade.rMultiple > 0 ? "+" : ""}
                suffix="R"
              />
            ) : (
              "-"
            )}
          </p>
        </MagicCard>
        <MagicCard
          gradientTone={trade.netPnl === null ? "ink" : trade.netPnl >= 0 ? "profit" : "loss"}
          className="p-4"
        >
          <p className="text-xs text-[var(--ink-muted)]">Net P&L</p>
          <p
            className={cn(
              "font-mono-num mt-1 text-xl font-semibold",
              trade.netPnl === null
                ? "text-[var(--ink-muted)]"
                : trade.netPnl >= 0
                  ? "text-[var(--semantic-profit)]"
                  : "text-[var(--semantic-loss)]"
            )}
          >
            {trade.netPnl !== null ? (
              <NumberTicker
                value={Math.abs(trade.netPnl)}
                prefix={trade.netPnl > 0 ? "+$" : trade.netPnl < 0 ? "-$" : "$"}
              />
            ) : (
              "-"
            )}
          </p>
        </MagicCard>
        <MagicCard className="p-4">
          <p className="text-xs text-[var(--ink-muted)]">{locale === "id" ? "Dicatat" : "Logged"}</p>
          <p className="font-mono-num mt-1.5 text-sm font-medium text-[var(--ink-primary)]">
            {new Date(trade.openedAt).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
              day: "2-digit",
              month: "short",
              year: "numeric"
            })}
          </p>
        </MagicCard>
      </div>

      {watchSnapshot ? (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Compass size={15} className="text-[var(--accent-phi)]" aria-hidden="true" />
              <span className="font-mono-num text-[10.5px] font-semibold tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                ΦARK WATCH MACRO SNAPSHOT
              </span>
              {watchSnapshot.alignmentStatus ? (
                <Badge
                  tone={
                    watchSnapshot.alignmentStatus === "ALIGNED"
                      ? "profit"
                      : watchSnapshot.alignmentStatus === "OFF_SIGNAL"
                        ? "loss"
                        : "phi"
                  }
                  className="font-mono-num"
                >
                  {watchSnapshot.alignmentStatus}
                </Badge>
              ) : null}
              {watchSnapshot.quadrant ? (
                <Badge tone="neutral">{watchSnapshot.quadrant}</Badge>
              ) : null}
              {watchSnapshot.vetoActive ? (
                <Badge tone="loss" className="font-mono-num">
                  VETO ACTIVE
                </Badge>
              ) : null}
            </div>
            <div className="flex items-center gap-3">
              {watchSnapshot.capturedAt ? (
                <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                  {new Date(watchSnapshot.capturedAt).toLocaleString(locale === "id" ? "id-ID" : "en-US", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit"
                  })}
                </span>
              ) : null}
              <a
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono-num inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-phi)] hover:underline"
              >
                <span>Watch</span>
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <div>
              <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">20D Score</p>
              <p className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                {typeof watchSnapshot.score20d === "number"
                  ? `${watchSnapshot.score20d > 0 ? "+" : ""}${watchSnapshot.score20d}`
                  : "-"}
              </p>
            </div>
            <div>
              <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">1–5D Bias</p>
              <p className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                {typeof watchSnapshot.score1_5d === "number"
                  ? `${watchSnapshot.score1_5d > 0 ? "+" : ""}${watchSnapshot.score1_5d}`
                  : "-"}
              </p>
            </div>
            <div>
              <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Regime</p>
              <p className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                {typeof watchSnapshot.regimeScore === "number"
                  ? `${watchSnapshot.regimeScore > 0 ? "+" : ""}${watchSnapshot.regimeScore.toFixed(2)}`
                  : "-"}
              </p>
            </div>
            <div>
              <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Risk Scale</p>
              <p className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                {typeof watchSnapshot.recommendedScale === "number"
                  ? `${watchSnapshot.recommendedScale.toFixed(2)}x`
                  : "-"}
              </p>
            </div>
            <div>
              <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Fair Value Z</p>
              <p className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                {typeof watchSnapshot.fairValueZ === "number"
                  ? `${watchSnapshot.fairValueZ > 0 ? "+" : ""}${watchSnapshot.fairValueZ.toFixed(2)}`
                  : "-"}
              </p>
            </div>
            <div>
              <p className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">Walk-Forward</p>
              <p className="font-mono-num mt-0.5 truncate text-xs font-medium text-[var(--ink-primary)]">
                {watchSnapshot.walkforwardStatus || watchSnapshot.divergenceClass || "-"}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {beforeSliderCharts.length > 0 && afterSliderCharts.length > 0 ? (
        <Card magic>
          <CardHeader
            eyebrow="BEFORE VS AFTER · PLAN TO EXECUTION"
            title={
              locale === "id"
                ? "Perbandingan Chart Daily Plan vs Eksekusi"
                : "Daily Plan vs Execution Comparison Slider"
            }
            description={
              locale === "id"
                ? "Geser handle untuk membandingkan skenario sebelum sesi (Daily Plan) dengan hasil eksekusi aktual."
                : "Drag the divider to compare your pre-session Daily Plan projection against actual execution."
            }
            className="mb-4"
          />
          <BeforeAfterSlider
            locale={locale}
            beforeCharts={beforeSliderCharts}
            afterCharts={afterSliderCharts}
          />
        </Card>
      ) : null}

      <Card magic>
        <CardHeader title={t.journal.chartsTitle} className="mb-4" />
        <MtfChartViewer charts={charts} defaultLayout={charts.length >= 3 ? "grid3" : "grid2"} />
      </Card>

      <section className="grid gap-6 lg:grid-cols-12">
        <Card magic className="lg:col-span-7">
          <CardHeader
            eyebrow="SETUP THESIS"
            title={locale === "id" ? "Rincian Setup & Psikologi" : "Setup Breakdown & Psychology"}
          />
          {meta.planAdherence ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs">
              <div>
                <p className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  {locale === "id" ? "Konfirmasi Daily Plan" : "Daily Plan Adherence"}
                </p>
                <p className="mt-0.5 text-[var(--ink-primary)]">
                  {meta.planAdherenceNote ||
                    (meta.planAdherence === "aligned"
                      ? locale === "id"
                        ? "Eksekusi dijalankan sesuai skenario Daily Plan awal."
                        : "Execution followed the initial Daily Plan."
                      : meta.planAdherence === "revised_plan"
                        ? locale === "id"
                          ? "Eksekusi mengikuti revisi Daily Plan yang terdokumentasi."
                          : "Execution followed a documented Daily Plan revision."
                        : meta.planAdherence === "off_plan"
                          ? locale === "id"
                            ? "Eksekusi dilakukan di luar Daily Plan."
                            : "Execution taken outside the Daily Plan."
                          : locale === "id"
                            ? "Trade dicatat tanpa Daily Plan aktif."
                            : "Trade logged without an active Daily Plan.")}
                </p>
              </div>
              <Link
                to="/app/plans"
                className="font-medium text-[var(--accent-phi)] hover:underline"
              >
                {locale === "id" ? "Lihat Trading Plan →" : "View Plans →"}
              </Link>
            </div>
          ) : null}
          {linkedPlaybook ? (
            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {linkedPlaybook.name}
                  </span>
                  {linkedPlaybook.setupType ? (
                    <Badge tone="phi" className="font-mono-num">
                      {linkedPlaybook.setupType}
                    </Badge>
                  ) : null}
                </div>
                {linkedPlaybook.checklistItems.length > 0 ? (
                  <Badge tone="profit" className="font-mono-num">
                    {
                      linkedPlaybook.checklistItems.filter((item) =>
                        (meta.playbookChecklistChecked ?? []).includes(item)
                      ).length
                    }
                    /{linkedPlaybook.checklistItems.length} Checklist
                  </Badge>
                ) : null}
              </div>
              {linkedPlaybook.checklistItems.length > 0 ? (
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {linkedPlaybook.checklistItems.map((item) => {
                    const checked = (meta.playbookChecklistChecked ?? []).includes(item)
                    return (
                      <li
                        key={item}
                        className={cn(
                          "flex items-center gap-1.5 text-[11px]",
                          checked ? "text-[var(--semantic-profit)]" : "text-[var(--ink-muted)]"
                        )}
                      >
                        <CheckCircle size={12} weight={checked ? "fill" : "regular"} />
                        <span>{item}</span>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
            </div>
          ) : null}
          <div className="mt-4 space-y-4">
            {thesisBlocks.map((block) => (
              <div
                key={block.key}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-phi)]">
                    {block.index}
                  </span>
                  <h3 className="text-xs font-semibold tracking-wide text-[var(--ink-primary)] uppercase">
                    {block.label}
                  </h3>
                </div>
                {block.value ? (
                  <div className="mt-2">
                    <MarkdownView content={block.value} />
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">
                    {locale === "id" ? "Belum diisi." : "Not filled."}
                  </p>
                )}
              </div>
            ))}
          </div>
        </Card>

        <div className="lg:col-span-5">
          <ShineBorder active={reviews.length > 0} tone="phi" innerClassName="p-5 sm:p-6">
            <CardHeader eyebrow="MENTOR FEEDBACK" title={t.journal.mentorReviewTitle} />
            {reviews.length === 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {trade.reviewStatus === "submitted"
                  ? t.journal.submittedWaiting
                  : t.journal.noReviewYet}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-[var(--ink-primary)]">
                          {review.mentorName ?? "Mentor"}
                        </span>
                        <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {new Date(review.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <AnimatedCircularProgressBar
                        value={review.disciplineScore}
                        max={5}
                        size={46}
                        strokeWidth={4}
                        tone="phi"
                        label={`${review.disciplineScore}/5`}
                      />
                    </div>
                    <div className="mt-3">
                      <MarkdownView content={review.feedbackMarkdown} />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </ShineBorder>
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title={locale === "id" ? `Hapus jurnal ${trade.symbol}?` : `Delete ${trade.symbol} trade?`}
        description={
          locale === "id"
            ? "Seluruh catatan setup dan lampiran chart HTF/MTF/LTF pada jurnal ini akan dihapus permanen."
            : "All setup notes and HTF/MTF/LTF chart attachments for this entry will be permanently removed."
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={deleteTrade.isPending}
        onConfirm={() => deleteTrade.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </BlurFade>
  )
}
