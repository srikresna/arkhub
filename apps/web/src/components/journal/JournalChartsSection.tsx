import { useState, type DragEvent } from "react"
import {
  ArrowDown,
  ArrowUp,
  ClipboardText,
  Images,
  PencilSimple,
  Trash,
  UploadSimple
} from "@phosphor-icons/react"
import type { ChartPhase, ChartTimeframe, Locale, TradeChartInput } from "@phark/shared"
import { api, ApiError } from "../../lib/api"
import { cn } from "../../lib/cn"
import { Badge, Card, CardHeader, Input, Select, type SelectOption } from "../ui/Primitives"
import { useToast } from "../ui/Toast"
import { ChartAnnotatorModal } from "./ChartAnnotatorModal"

export interface JournalTierConfig {
  readonly tier: ChartPhase
  readonly code: string
  readonly defaultTf: ChartTimeframe
  readonly tfOptions: SelectOption[]
}

export const JOURNAL_TIER_CONFIG: readonly JournalTierConfig[] = [
  {
    tier: "htf",
    code: "HTF",
    defaultTf: "D1",
    tfOptions: [
      { value: "MN", label: "MN · Monthly" },
      { value: "W1", label: "W1 · Weekly" },
      { value: "D1", label: "D1 · Daily" },
      { value: "H4", label: "4H · 4 Hour" },
      { value: "custom", label: "Custom TF" }
    ]
  },
  {
    tier: "mtf",
    code: "MTF",
    defaultTf: "H1",
    tfOptions: [
      { value: "H4", label: "4H · 4 Hour" },
      { value: "H1", label: "1H · 1 Hour" },
      { value: "M30", label: "30M · 30 Min" },
      { value: "M15", label: "15M · 15 Min" },
      { value: "custom", label: "Custom TF" }
    ]
  },
  {
    tier: "ltf",
    code: "LTF",
    defaultTf: "M5",
    tfOptions: [
      { value: "M15", label: "15M · 15 Min" },
      { value: "M5", label: "5M · 5 Min" },
      { value: "M1", label: "1M · 1 Min" },
      { value: "custom", label: "Custom TF" }
    ]
  }
]

export interface JournalChartsSectionProps {
  readonly locale: Locale
  readonly chartsTitle: string
  readonly uploadHint: string
  readonly charts: readonly TradeChartInput[]
  readonly activePasteTier: ChartPhase
  readonly draggingTier: ChartPhase | null
  readonly uploadingTier: ChartPhase | null
  readonly onSelectPasteTier: (tier: ChartPhase) => void
  readonly onSetDraggingTier: (tier: ChartPhase | null) => void
  readonly onFilesForTier: (tier: ChartPhase, files: FileList | File[]) => void
  readonly onUpdateChart: (idx: number, patch: Partial<TradeChartInput>) => void
  readonly onMoveChart: (tier: ChartPhase, globalIdx: number, delta: -1 | 1) => void
  readonly onRemoveChart: (idx: number) => void
}

export function JournalChartsSection({
  locale,
  chartsTitle,
  uploadHint,
  charts,
  activePasteTier,
  draggingTier,
  uploadingTier,
  onSelectPasteTier,
  onSetDraggingTier,
  onFilesForTier,
  onUpdateChart,
  onMoveChart,
  onRemoveChart
}: JournalChartsSectionProps) {
  const { notify } = useToast()
  const [annotatingIdx, setAnnotatingIdx] = useState<number | null>(null)
  const [savingAnnotation, setSavingAnnotation] = useState(false)

  const annotatingChart = annotatingIdx !== null ? charts[annotatingIdx] ?? null : null

  const handleSaveAnnotation = async (file: File) => {
    const targetIdx = annotatingIdx
    if (targetIdx === null) return
    setSavingAnnotation(true)
    try {
      const res = await api.media.uploadCharts([file])
      const updated = res.charts[0]
      if (!updated) {
        throw new Error(
          locale === "id"
            ? "Server tidak mengembalikan gambar anotasi."
            : "Server did not return an annotated chart."
        )
      }
      onUpdateChart(targetIdx, {
        imageUrl: updated.imageUrl,
        thumbUrl: updated.thumbUrl,
        width: updated.width,
        height: updated.height,
        sizeBytes: updated.sizeBytes
      })
      setAnnotatingIdx(null)
      notify(
        locale === "id" ? "Chart anotasi tersimpan." : "Annotated chart saved.",
        "success"
      )
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : locale === "id"
              ? "Gagal menyimpan chart anotasi."
              : "Failed to save annotated chart."
      notify(msg, "error")
      throw err
    } finally {
      setSavingAnnotation(false)
    }
  }

  const tierDescriptions: Record<ChartPhase, { title: string; subtitle: string }> = {
    htf: {
      title: "HTF · Higher Timeframe",
      subtitle:
        locale === "id"
          ? "Bias arah utama, struktur mingguan/harian, dan draw on liquidity."
          : "Primary directional bias, weekly/daily structure, and draw on liquidity."
    },
    mtf: {
      title: "MTF · Medium Timeframe",
      subtitle:
        locale === "id"
          ? "Narrative Time & Price, jendela sesi, dan area confluence."
          : "Time & Price narrative, session windows, and confluence zones."
    },
    ltf: {
      title: "LTF · Lower Timeframe",
      subtitle:
        locale === "id"
          ? "Konfirmasi eksekusi, sweep likuiditas, dan hasil akhir trade."
          : "Execution trigger, liquidity sweep, and post-trade outcome."
    }
  }

  const handleDragOver = (tier: ChartPhase) => (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (draggingTier !== tier) onSetDraggingTier(tier)
  }

  const handleDrop = (tier: ChartPhase) => (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    onSetDraggingTier(null)
    if (e.dataTransfer.files?.length) {
      onFilesForTier(tier, e.dataTransfer.files)
    }
  }

  return (
    <Card magic>
      <CardHeader
        eyebrow="04 · CHART ATTACHMENTS"
        title={chartsTitle}
        description={uploadHint}
        action={
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)]">
            <ClipboardText size={14} className="text-[var(--accent-phi)]" aria-hidden="true" />
            <span>Ctrl+V →</span>
            <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
              {activePasteTier.toUpperCase()}
            </span>
          </div>
        }
      />

      <div className="mt-5 space-y-5">
        {JOURNAL_TIER_CONFIG.map((cfg) => {
          const tierCharts = charts
            .map((chart, globalIdx) => ({ chart, globalIdx }))
            .filter((item) => item.chart.phase === cfg.tier)
          const isPasteTarget = activePasteTier === cfg.tier
          const isDragging = draggingTier === cfg.tier
          const isUploading = uploadingTier === cfg.tier

          return (
            <div
              key={cfg.tier}
              onClick={() => onSelectPasteTier(cfg.tier)}
              className={cn(
                "rounded-xl border p-4 transition-colors",
                isPasteTarget
                  ? "border-[var(--border-strong)] bg-[var(--bg-canvas)]/70"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/35"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge tone={isPasteTarget ? "ink" : "neutral"} className="font-mono-num">
                      {cfg.code}
                    </Badge>
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                      {tierDescriptions[cfg.tier].title}
                    </h3>
                    <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      ({tierCharts.length})
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    {tierDescriptions[cfg.tier].subtitle}
                  </p>
                </div>

                <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]">
                  <UploadSimple size={14} aria-hidden="true" />
                  <span>{isUploading ? "Optimizing..." : `Upload ${cfg.code}`}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      if (e.target.files) {
                        onFilesForTier(cfg.tier, e.target.files)
                        e.target.value = ""
                      }
                    }}
                  />
                </label>
              </div>

              <div
                onDragOver={handleDragOver(cfg.tier)}
                onDragLeave={() => onSetDraggingTier(null)}
                onDrop={handleDrop(cfg.tier)}
                className={cn(
                  "mt-3 flex items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-4 text-center text-xs transition-colors",
                  isDragging
                    ? "border-[var(--ink-primary)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 text-[var(--ink-muted)]"
                )}
              >
                <Images size={15} aria-hidden="true" />
                <span>
                  {locale === "id"
                    ? `Tarik gambar ke sini atau klik lalu Ctrl+V untuk ${cfg.code}`
                    : `Drop screenshots here or click and press Ctrl+V for ${cfg.code}`}
                </span>
              </div>

              {tierCharts.length > 0 ? (
                <div className="mt-3 space-y-2.5">
                  {tierCharts.map(({ chart, globalIdx }, localIdx) => (
                    <div
                      key={`${chart.imageUrl}-${globalIdx}`}
                      className="grid items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:grid-cols-12"
                    >
                      <img
                        src={chart.thumbUrl}
                        alt={`${cfg.code} chart ${localIdx + 1}`}
                        width={160}
                        height={100}
                        className="aspect-[16/10] w-full rounded-lg border border-[var(--border-subtle)] object-cover sm:col-span-3"
                      />
                      <div className="grid gap-2.5 sm:col-span-6 sm:grid-cols-2">
                        <Select
                          size="sm"
                          ariaLabel={`Timeframe for ${cfg.code} chart ${localIdx + 1}`}
                          value={chart.timeframe}
                          onChange={(val) =>
                            onUpdateChart(globalIdx, { timeframe: val as ChartTimeframe })
                          }
                          options={cfg.tfOptions}
                        />
                        <Input
                          aria-label={`Caption for ${cfg.code} chart ${localIdx + 1}`}
                          placeholder={
                            locale === "id"
                              ? `Catatan ${cfg.code} (opsional)`
                              : `${cfg.code} caption (optional)`
                          }
                          value={chart.caption ?? ""}
                          onChange={(e) => onUpdateChart(globalIdx, { caption: e.target.value })}
                          className="h-9 text-xs"
                        />
                        {chart.timeframe === "custom" ? (
                          <Input
                            aria-label={`Custom timeframe for ${cfg.code} chart ${localIdx + 1}`}
                            placeholder="Custom TF (e.g. 2H, 3M, 15S)"
                            value={chart.customTimeframe ?? ""}
                            onChange={(e) =>
                              onUpdateChart(globalIdx, { customTimeframe: e.target.value })
                            }
                            className="h-9 font-mono-num text-xs sm:col-span-2"
                          />
                        ) : null}
                        <p className="font-mono-num text-[11px] text-[var(--ink-muted)] sm:col-span-2">
                          WebP · {chart.width}x{chart.height} · {Math.round(chart.sizeBytes / 1024)} KB
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1 sm:col-span-3">
                        <button
                          type="button"
                          onClick={() => setAnnotatingIdx(globalIdx)}
                          aria-label={locale === "id" ? "Markup chart" : "Annotate chart"}
                          title={locale === "id" ? "Quick Markup (Entry/SL/TP/Zona)" : "Quick Markup (Entry/SL/TP/Zone)"}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)] hover:bg-[var(--accent-phi-soft)]/50"
                        >
                          <PencilSimple size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={localIdx === 0}
                          onClick={() => onMoveChart(cfg.tier, globalIdx, -1)}
                          aria-label="Move chart up"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-35"
                        >
                          <ArrowUp size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={localIdx === tierCharts.length - 1}
                          onClick={() => onMoveChart(cfg.tier, globalIdx, 1)}
                          aria-label="Move chart down"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-35"
                        >
                          <ArrowDown size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveChart(globalIdx)}
                          aria-label="Remove chart"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--semantic-loss)] transition-colors hover:border-[var(--semantic-loss)]/50 hover:bg-[var(--semantic-loss-soft)]"
                        >
                          <Trash size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>

      <ChartAnnotatorModal
        open={annotatingIdx !== null}
        imageUrl={annotatingChart?.imageUrl ?? null}
        locale={locale}
        saving={savingAnnotation}
        onClose={() => setAnnotatingIdx(null)}
        onSaveBlob={handleSaveAnnotation}
      />
    </Card>
  )
}
