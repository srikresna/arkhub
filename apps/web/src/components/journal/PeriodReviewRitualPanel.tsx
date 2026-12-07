import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowUpRight,
  CheckCircle,
  Compass,
  Notebook,
  Warning
} from "@phosphor-icons/react"
import {
  getCurrentPeriodKey,
  type Locale,
  type ReviewRitualPeriodType
} from "@phark/shared"
import { api, ApiError } from "../../lib/api"
import {
  Badge,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SegmentedTabs,
  SkeletonRows,
  Switch,
  Textarea
} from "../ui/Primitives"
import { MagicCard, ShimmerButton } from "../magic/MagicPrimitives"
import { useToast } from "../ui/Toast"
import { cn } from "../../lib/cn"

const VALID_WEEK_RE = /^(\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])|\d{4}-W(0[1-9]|[1-4]\d|5[0-3]))$/
const VALID_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

function formatSignedR(r: number): string {
  return `${r > 0 ? "+" : ""}${r.toFixed(2)}R`
}

export function PeriodReviewRitualPanel({ locale }: { locale: Locale }) {
  const isId = locale === "id"
  const { notify } = useToast()
  const queryClient = useQueryClient()

  const [periodType, setPeriodType] = useState<ReviewRitualPeriodType>("weekly")
  const [periodKey, setPeriodKey] = useState(() => getCurrentPeriodKey("weekly"))
  const [biggestLesson, setBiggestLesson] = useState("")
  const [keepDoing, setKeepDoing] = useState("")
  const [stopDoing, setStopDoing] = useState("")
  const [nextFocus, setNextFocus] = useState("")
  const [submittedToMentor, setSubmittedToMentor] = useState(false)
  const [dirty, setDirty] = useState(false)

  const trimmedKey = periodKey.trim()
  const isValidKey =
    periodType === "monthly" ? VALID_MONTH_RE.test(trimmedKey) : VALID_WEEK_RE.test(trimmedKey)

  const handlePeriodTypeChange = (nextType: ReviewRitualPeriodType) => {
    setPeriodType(nextType)
    setPeriodKey(getCurrentPeriodKey(nextType))
    setDirty(false)
  }

  const previewQuery = useQuery({
    queryKey: ["reviews-ritual", "preview", periodType, trimmedKey],
    queryFn: () => api.reviewsRitual.preview({ periodType, periodKey: trimmedKey }),
    enabled: isValidKey,
    staleTime: 20_000
  })

  const archiveQuery = useQuery({
    queryKey: ["reviews-ritual", "archive"],
    queryFn: () => api.reviewsRitual.list(),
    staleTime: 30_000
  })

  useEffect(() => {
    if (!previewQuery.isSuccess || dirty) return
    const existing = previewQuery.data?.existingReview
    if (existing) {
      setBiggestLesson(existing.biggestLesson)
      setKeepDoing(existing.keepDoing ?? "")
      setStopDoing(existing.stopDoing ?? "")
      setNextFocus(existing.nextFocus ?? "")
      setSubmittedToMentor(existing.submittedToMentor)
    } else {
      setBiggestLesson("")
      setKeepDoing("")
      setStopDoing("")
      setNextFocus("")
      setSubmittedToMentor(false)
    }
  }, [previewQuery.isSuccess, previewQuery.dataUpdatedAt, dirty])

  const saveMutation = useMutation({
    mutationFn: (payload: { submittedToMentor: boolean }) =>
      api.reviewsRitual.save({
        periodType,
        periodKey: trimmedKey,
        bestTradeId: previewQuery.data?.summary.bestTrade?.id ?? null,
        worstTradeId: previewQuery.data?.summary.worstTrade?.id ?? null,
        biggestLesson: biggestLesson.trim(),
        keepDoing: keepDoing.trim() || null,
        stopDoing: stopDoing.trim() || null,
        nextFocus: nextFocus.trim() || null,
        submittedToMentor: payload.submittedToMentor
      }),
    onSuccess: (_res, vars) => {
      setDirty(false)
      queryClient.invalidateQueries({ queryKey: ["reviews-ritual"] })
      notify(
        vars.submittedToMentor
          ? isId
            ? "Evaluasi disimpan & ditandai untuk tinjauan mentor."
            : "Review saved and flagged for mentor review."
          : isId
            ? "Evaluasi periode tersimpan ke arsip."
            : "Period review saved to archive.",
        "success"
      )
    },
    onError: (err) => {
      notify(
        err instanceof ApiError
          ? err.message
          : isId
            ? "Gagal menyimpan evaluasi."
            : "Failed to save review.",
        "error"
      )
    }
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!isValidKey || biggestLesson.trim().length < 3) return
    saveMutation.mutate({ submittedToMentor })
  }

  const summary = previewQuery.data?.summary
  const reviews = archiveQuery.data?.reviews ?? []

  return (
    <div className="space-y-6">
      <MagicCard className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Notebook size={18} className="text-[var(--accent-phi)]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                {isId ? "Ritual Evaluasi Mingguan & Bulanan" : "Guided Weekly & Monthly Review Ritual"}
              </h2>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              {isId
                ? "Ringkasan otomatis performa On-Plan vs Off-Plan, trade terbaik, pelanggaran terbesar, dan rencana perbaikan periode berikutnya."
                : "Auto-summarized On-Plan vs Off-Plan delta, best/worst trades, off-plan audit, and structured focus for the next period."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs
              layoutId="review-ritual-period-tab"
              value={periodType}
              onChange={(val) => handlePeriodTypeChange(val as ReviewRitualPeriodType)}
              options={[
                { value: "weekly", label: isId ? "Mingguan" : "Weekly" },
                { value: "monthly", label: isId ? "Bulanan" : "Monthly" }
              ]}
            />
            <div className="w-36">
              <Input
                value={periodKey}
                onChange={(e) => {
                  setPeriodKey(e.target.value)
                  setDirty(false)
                }}
                placeholder={periodType === "weekly" ? "YYYY-MM-DD" : "YYYY-MM"}
                className="font-mono-num text-xs"
                aria-label="Period key"
              />
            </div>
          </div>
        </div>

        {!isValidKey ? (
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs text-[var(--ink-secondary)]">
            {periodType === "weekly"
              ? isId
                ? "Masukkan tanggal awal minggu (YYYY-MM-DD) atau format minggu ISO (YYYY-Www)."
                : "Enter week start date (YYYY-MM-DD) or ISO week format (YYYY-Www)."
              : isId
                ? "Masukkan format bulan YYYY-MM (contoh: 2026-12)."
                : "Enter month format YYYY-MM (e.g. 2026-12)."}
          </div>
        ) : previewQuery.isLoading ? (
          <SkeletonRows rows={3} label={isId ? "Menghitung ringkasan periode..." : "Computing period summary..."} />
        ) : previewQuery.isError || !summary ? (
          <ErrorState
            message={
              previewQuery.error instanceof ApiError
                ? previewQuery.error.message
                : isId
                  ? "Gagal memuat ringkasan periode."
                  : "Failed to load period summary."
            }
            onRetry={() => previewQuery.refetch()}
            retryLabel={isId ? "Coba Lagi" : "Retry"}
          />
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  Trades
                </span>
                <span className="font-mono-num mt-1 block text-base font-semibold text-[var(--ink-primary)]">
                  {summary.totalTrades}
                </span>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  Net R
                </span>
                <span
                  className={cn(
                    "font-mono-num mt-1 block text-base font-semibold",
                    summary.netR > 0
                      ? "text-[var(--semantic-profit)]"
                      : summary.netR < 0
                        ? "text-[var(--semantic-loss)]"
                        : "text-[var(--ink-primary)]"
                  )}
                >
                  {summary.netR > 0 ? "+" : ""}
                  {summary.netR.toFixed(2)}R
                </span>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  Winrate
                </span>
                <span className="font-mono-num mt-1 block text-base font-semibold text-[var(--ink-primary)]">
                  {summary.winrate}%
                </span>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  On-Plan
                </span>
                <span className="font-mono-num mt-1 block text-base font-semibold text-[var(--semantic-profit)]">
                  {summary.planAdherencePct !== null ? `${summary.planAdherencePct}%` : "—"}
                </span>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  Plan Acc
                </span>
                <span className="font-mono-num mt-1 block text-base font-semibold text-[var(--accent-phi)]">
                  {summary.planAccuracyPct !== null ? `${summary.planAccuracyPct}%` : "—"}
                </span>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <span className="block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  No-Trade
                </span>
                <span className="font-mono-num mt-1 block text-base font-semibold text-[var(--ink-primary)]">
                  {summary.noTradeDays}d
                </span>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-md border border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)]/35 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--semantic-profit)]">
                    <CheckCircle size={14} />
                    {isId ? "Performa On-Plan" : "On-Plan Performance"}
                  </span>
                  <span className="font-mono-num text-[var(--ink-secondary)]">
                    {summary.onPlanStats.trades}T
                  </span>
                </div>
                <p className="font-mono-num mt-2 text-lg font-semibold text-[var(--ink-primary)]">
                  {summary.onPlanStats.totalR > 0 ? "+" : ""}
                  {summary.onPlanStats.totalR.toFixed(2)}R
                  <span className="ml-2 text-xs font-normal text-[var(--ink-secondary)]">
                    {summary.onPlanStats.winrate !== null ? `${summary.onPlanStats.winrate}% WR` : ""}
                  </span>
                </p>
              </div>

              <div className="rounded-md border border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)]/35 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--semantic-loss)]">
                    <Warning size={14} />
                    {isId ? "Performa Off-Plan / Tanpa Plan" : "Off-Plan / Unplanned"}
                  </span>
                  <span className="font-mono-num text-[var(--ink-secondary)]">
                    {summary.offPlanStats.trades}T
                  </span>
                </div>
                <p className="font-mono-num mt-2 text-lg font-semibold text-[var(--ink-primary)]">
                  {summary.offPlanStats.totalR > 0 ? "+" : ""}
                  {summary.offPlanStats.totalR.toFixed(2)}R
                  <span className="ml-2 text-xs font-normal text-[var(--ink-secondary)]">
                    {summary.offPlanStats.winrate !== null ? `${summary.offPlanStats.winrate}% WR` : ""}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {summary.bestTrade ? (
                <Link
                  to={`/app/journal/${summary.bestTrade.id}`}
                  className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs transition-colors hover:border-[var(--border-strong)]"
                >
                  <div>
                    <span className="font-mono-num text-[10px] tracking-wider text-[var(--semantic-profit)] uppercase">
                      {isId ? "Trade Terbaik" : "Best Execution"}
                    </span>
                    <p className="font-mono-num mt-1 font-semibold text-[var(--ink-primary)]">
                      {summary.bestTrade.symbol} · {formatSignedR(summary.bestTrade.rMultiple)}
                    </p>
                  </div>
                  <ArrowUpRight size={14} className="text-[var(--ink-muted)]" />
                </Link>
              ) : null}

              {summary.worstTrade ? (
                <Link
                  to={`/app/journal/${summary.worstTrade.id}`}
                  className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs transition-colors hover:border-[var(--border-strong)]"
                >
                  <div>
                    <span className="font-mono-num text-[10px] tracking-wider text-[var(--semantic-loss)] uppercase">
                      {isId ? "Trade Terburuk" : "Worst Execution"}
                    </span>
                    <p className="font-mono-num mt-1 font-semibold text-[var(--ink-primary)]">
                      {summary.worstTrade.symbol} · {formatSignedR(summary.worstTrade.rMultiple)}
                    </p>
                  </div>
                  <ArrowUpRight size={14} className="text-[var(--ink-muted)]" />
                </Link>
              ) : null}

              {summary.biggestOffPlan ? (
                <Link
                  to={`/app/journal/${summary.biggestOffPlan.id}`}
                  className="flex items-center justify-between rounded-md border border-[var(--semantic-loss)]/40 bg-[var(--bg-canvas)] p-3.5 text-xs transition-colors hover:border-[var(--semantic-loss)]"
                >
                  <div className="min-w-0">
                    <span className="font-mono-num text-[10px] tracking-wider text-[var(--semantic-loss)] uppercase">
                      {isId ? "Pelanggaran Off-Plan Terbesar" : "Biggest Off-Plan Audit"}
                    </span>
                    <p className="font-mono-num mt-1 truncate font-semibold text-[var(--ink-primary)]">
                      {summary.biggestOffPlan.symbol}
                      {summary.biggestOffPlan.rMultiple !== null
                        ? ` · ${formatSignedR(summary.biggestOffPlan.rMultiple)}`
                        : ""}
                    </p>
                  </div>
                  <ArrowUpRight size={14} className="shrink-0 text-[var(--ink-muted)]" />
                </Link>
              ) : null}
            </div>

            {summary.playbookBreakdown.length > 0 ? (
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                <p className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Performa per Playbook Periode Ini" : "Playbook Performance This Period"}
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {summary.playbookBreakdown.map((pb) => (
                    <div
                      key={pb.id}
                      className="flex items-center justify-between rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-[var(--ink-primary)]">
                        {pb.name}
                      </span>
                      <span className="font-mono-num shrink-0 text-[11px] text-[var(--accent-phi)]">
                        {pb.totalR > 0 ? "+" : ""}
                        {pb.totalR.toFixed(2)}R · {pb.winrate}% ({pb.trades}T)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <form
              onSubmit={handleSubmit}
              className="space-y-4 border-t border-[var(--border-subtle)] pt-5"
            >
              <Field
                label={isId ? "Pelajaran Terbesar Periode Ini" : "Biggest Lesson This Period"}
                required
              >
                <Textarea
                  required
                  rows={3}
                  value={biggestLesson}
                  onChange={(e) => {
                    setBiggestLesson(e.target.value)
                    setDirty(true)
                  }}
                  placeholder={
                    isId
                      ? "Apa pola perilaku atau struktur market yang paling menentukan hasil periode ini?"
                      : "What behavioral or structural pattern drove your results this period?"
                  }
                />
              </Field>

              <div className="grid gap-4 md:grid-cols-2">
                <Field label={isId ? "Pertahankan (Keep Doing)" : "Keep Doing"}>
                  <Textarea
                    rows={2}
                    value={keepDoing}
                    onChange={(e) => {
                      setKeepDoing(e.target.value)
                      setDirty(true)
                    }}
                    placeholder={
                      isId
                        ? "Contoh: Menunggu konfirmasi M5 CISD & berani No-Trade saat market choppy..."
                        : "Example: Waiting for M5 CISD confirmation & sitting out choppy sessions..."
                    }
                  />
                </Field>
                <Field label={isId ? "Hentikan (Stop Doing)" : "Stop Doing"}>
                  <Textarea
                    rows={2}
                    value={stopDoing}
                    onChange={(e) => {
                      setStopDoing(e.target.value)
                      setDirty(true)
                    }}
                    placeholder={
                      isId
                        ? "Contoh: Chasing candle 5 menit sebelum CPI atau revenge trade setelah -1R..."
                        : "Example: Chasing entries before Red News or taking revenge trades after -1R..."
                    }
                  />
                </Field>
              </div>

              <Field label={isId ? "Fokus Utama Periode Berikutnya" : "Next Period Focus"}>
                <Input
                  value={nextFocus}
                  onChange={(e) => {
                    setNextFocus(e.target.value)
                    setDirty(true)
                  }}
                  placeholder={
                    isId
                      ? "1 prioritas utama disiplin untuk minggu/bulan depan..."
                      : "One discipline priority to execute next week/month..."
                  }
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Switch
                  inline
                  checked={submittedToMentor}
                  onChange={(next) => {
                    setSubmittedToMentor(next)
                    setDirty(true)
                  }}
                  label={
                    isId
                      ? "Tandai untuk evaluasi Mentor"
                      : "Flag for Mentor Review"
                  }
                />
                <ShimmerButton
                  type="submit"
                  disabled={saveMutation.isPending || biggestLesson.trim().length < 3}
                >
                  {saveMutation.isPending
                    ? isId
                      ? "Menyimpan..."
                      : "Saving..."
                    : isId
                      ? "Simpan Evaluasi ke Arsip"
                      : "Save Review to Archive"}
                </ShimmerButton>
              </div>
            </form>
          </div>
        )}
      </MagicCard>

      <MagicCard className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass size={16} className="text-[var(--accent-phi)]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              {isId ? "Arsip Evaluasi Mingguan & Bulanan" : "Saved Review Ritual Archive"}
            </h3>
          </div>
          <span className="font-mono-num text-xs text-[var(--ink-muted)]">{reviews.length}</span>
        </div>

        {archiveQuery.isLoading ? (
          <div className="mt-4">
            <SkeletonRows rows={3} label="Loading archive" />
          </div>
        ) : archiveQuery.isError ? (
          <div className="mt-4">
            <ErrorState
              message={isId ? "Gagal memuat arsip evaluasi." : "Failed to load review archive."}
              onRetry={() => archiveQuery.refetch()}
              retryLabel={isId ? "Coba Lagi" : "Retry"}
            />
          </div>
        ) : reviews.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title={isId ? "Belum ada arsip evaluasi" : "No archived reviews yet"}
              description={
                isId
                  ? "Simpan evaluasi mingguan atau bulanan pertamamu di atas untuk membangun catatan progres jangka panjang."
                  : "Save your first weekly or monthly reflection above to build a durable review archive."
              }
            />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {reviews.map((rev) => {
              const s = rev.summaryJson
              return (
                <div
                  key={rev.id}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="phi" className="font-mono-num uppercase">
                        {rev.periodType} · {rev.periodKey}
                      </Badge>
                      {rev.submittedToMentor ? (
                        <Badge tone="profit">
                          {isId ? "Siap Review Mentor" : "Mentor Flagged"}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3 font-mono-num text-[11px]">
                      <span
                        className={cn(
                          "font-semibold",
                          (s?.netR ?? 0) > 0
                            ? "text-[var(--semantic-profit)]"
                            : (s?.netR ?? 0) < 0
                              ? "text-[var(--semantic-loss)]"
                              : "text-[var(--ink-primary)]"
                        )}
                      >
                        {(s?.netR ?? 0) > 0 ? "+" : ""}
                        {(s?.netR ?? 0).toFixed(2)}R
                      </span>
                      <span className="text-[var(--ink-muted)]">
                        {s?.totalTrades ?? 0}T · {s?.winrate ?? 0}% WR
                      </span>
                      {s?.planAdherencePct !== null && s?.planAdherencePct !== undefined ? (
                        <span className="text-[var(--accent-phi)]">{s.planAdherencePct}% On-Plan</span>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-2.5 leading-relaxed text-[var(--ink-primary)]">
                    {rev.biggestLesson}
                  </p>
                  {rev.nextFocus ? (
                    <p className="mt-1.5 text-[11px] text-[var(--accent-phi)]">
                      {isId ? "Fokus berikutnya: " : "Next focus: "}
                      {rev.nextFocus}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </MagicCard>
    </div>
  )
}
